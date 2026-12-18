import {POWER_LIMIT, defaultPower, validatePower, powerPayload, readPower,
        basebandPayload, readBaseband, fastSwitch, timing} from './radio.js';
/* NRN wire adapter based on the public Nextwaves NRN SDK v1.0.0 protocol.
 * Reference: github.com/Nextwaves-Industries/nextwaves-sdk/tree/main/sdk/nation
 * Inventory, reader power and baseband only. No tag writes or RF region changes.
 */
export function crc16(bytes){let crc=0;for(const b of bytes){crc^=b<<8;for(let i=0;i<8;i++)crc=((crc<<1)^((crc&0x8000)?0x1021:0))&0xffff;}return crc;}
export function frame(category,mid,data=[],notify=false){const b=[0,1,category|(notify?0x10:0),mid,data.length>>8,data.length&255,...data],crc=crc16(b);return Uint8Array.from([0x5a,...b,crc>>8,crc&255]);}
export function antennaMask(antennas){const list=Array.isArray(antennas)?antennas:[antennas];if(!list.length||list.some(a=>!Number.isInteger(a)||a<1||a>4))throw Error('Chọn anten từ 1 đến 4');return list.reduce((mask,a)=>mask|(1<<(a-1)),0)>>>0;}
export class NRNDecoder{
 constructor(onFrame,onError=()=>{}){this.buffer=[];this.onFrame=onFrame;this.onError=onError;}
 push(bytes){this.buffer.push(...bytes);while(this.buffer.length){
  if(this.buffer[0]!==0x5a){this.buffer.shift();continue;}
  if(this.buffer.length<9)return;
  const rs=(this.buffer[3]&0x20)!==0, lenAt=rs?6:5;
  const len=(this.buffer[lenAt]<<8)|this.buffer[lenAt+1],total=lenAt+2+len+2;
  if(len>4096){this.buffer.shift();this.onError('Độ dài khung RFID không hợp lệ');continue;}
  if(this.buffer.length<total)return;
  const raw=this.buffer.slice(0,total),want=(raw[total-2]<<8)|raw[total-1];
  if(crc16(raw.slice(1,-2))!==want){this.buffer.shift();this.onError('CRC RFID không đúng');continue;}
  this.buffer.splice(0,total);
  // Actual COM6 packets use 0x12 here: notification 0x10 + RFID category 0x02.
  this.onFrame({category:raw[3]&0x0f,mid:raw[4],notify:!!(raw[3]&0x10),data:Uint8Array.from(raw.slice(lenAt+2,-2)),raw});
 }}
}
export function parseTag(f){
 if(!f.notify||!((f.category===2&&f.mid===0)||f.category===0x10))return null;
 const d=f.data;if(d.length<5)return null;const n=(d[0]<<8)|d[1];
 if(n<4||n>64||n%2||d.length<n+5)return null;
 return {epc:Array.from(d.slice(2,n+2),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase(),antenna:d[n+4]};
}
export class SerialLink{
 constructor(port,onBytes,onEnd){this.port=port;this.onBytes=onBytes;this.onEnd=onEnd;this.closing=false;this.queue=Promise.resolve();}
 async open(baudRate=115200){await this.port.open({baudRate,dataBits:8,stopBits:1,parity:'none',flowControl:'none',bufferSize:8192});this.reader=this.port.readable.getReader();this.writer=this.port.writable.getWriter();this.loop=this.read();}
 async read(){try{while(!this.closing){const {value,done}=await this.reader.read();if(done)break;if(value)this.onBytes(value);}}catch(e){if(!this.closing)this.onEnd(e);}finally{this.reader.releaseLock();this.reader=null;if(!this.closing)this.onEnd(Error('Thiết bị đã ngắt kết nối'));}}
 write(bytes){const task=this.queue.then(()=>{if(this.closing)throw Error('Đã đóng kết nối');return this.writer.write(bytes);});this.queue=task.catch(()=>{});return task;}
 async close(){this.closing=true;try{await this.reader?.cancel();await this.loop;}catch{}try{await this.queue;this.writer?.releaseLock();await this.port.close();}catch{}this.writer=null;}
}
export class NRNReader {
 constructor(port,onTag,onLog,onEnd) {
  this.onTag=onTag;
  this.log=onLog;
  this.pending=null;
  this.running=false;
  this.ports=[];
  this.power=null;
  this.baseband=null;
  this.decoder=new NRNDecoder(f=>this.receive(f),onLog);
  this.link=new SerialLink(port,b=>this.decoder.push(b),e=>{
    this.running=false;
    this.reject(e);
    onEnd(e);
  });
 }
 reject(e) {
  if (!this.pending) return;
  clearTimeout(this.pending.timer);
  this.pending.reject(e);
  this.pending=null;
 }
 receive(f) {
  if (f.category!==2) return;
  if (!f.notify && this.pending?.mid===f.mid) {
    const p=this.pending;
    this.pending=null;
    clearTimeout(p.timer);
    if (p.mid===2 || p.mid===12) p.resolve(f.data);
    else if (f.data.length===1 && f.data[0]===0) {
      if (p.mid===0x10) this.running=true;
      p.resolve();
    } else p.reject(Error('Reader trả lỗi '+(f.data[0]??'không có mã')));
    return;
  }
  const tag=parseTag(f);
  if (tag && this.running && (!this.scanMask || (tag.antenna>=1 && tag.antenna<=4 &&
      (this.scanMask & (1<<(tag.antenna-1))))))
    (this.sink || this.onTag)(tag);
  if (f.notify && [1,0x21,0x31].includes(f.mid)) {
    if (this.running) this.log('Reader kết thúc lượt đọc, mã '+(f.data[0]??'?'));
    this.running=false;
  }
 }
 async command(mid,data=[]) {
  if (this.pending) throw Error('Reader đang xử lý lệnh');
  if (this.closed && mid!==0xff) throw Error('Đã đóng kết nối');
  // Guard the actual writer too, including callers outside the settings panel.
  if (mid===1 && (data.length!==10 || data[8]!==255 || data[9]!==0 ||
      [0,2,4,6].some(i=>data[i]!==1+i/2 || !Number.isInteger(data[i+1]) ||
                          data[i+1]<0 || data[i+1]>POWER_LIMIT)))
    throw Error('Công suất mỗi anten phải từ 0 đến 15 dBm.');
  if (mid===0x10) validatePower(this.power);
  return new Promise((resolve,reject)=>{
    const pending={mid,resolve,reject,timer:setTimeout(()=>{
      if (this.pending===pending) this.reject(Error('Reader không phản hồi NRN. Kiểm tra đúng COM, loại đầu đọc và đóng web Nextwaves.'));
    },2500)};
    this.pending=pending;
    this.link.write(frame(2,mid,data)).catch(e=>{if(this.pending===pending)this.reject(e);});
  });
 }
 async stop() {
  this.running=false;
  this.sink=null;
  await this.command(0xff);
 }
 async start(ports,sink=this.onTag) {
  const mask=antennaMask(ports);
  this.scanMask=mask;
  this.sink=sink;
  await this.command(0x10,[0,0,0,mask,1]);
  if (!this.running) throw Error('Đầu đọc đã dừng quét.');
 }
 async verifyPower(desired=null,clamp=false) {
  this.power=null;
  const current=readPower(await this.command(0x02));
  const target=desired || (clamp ? current.map(n=>Math.min(POWER_LIMIT,n)) : current);
  if (target.some(n=>n>POWER_LIMIT)) throw Error('Công suất vượt 15 dBm. Đã dừng quét. Hãy đặt lại công suất.');
  if (target.some((n,i)=>n!==current[i])) {
    await this.command(0x01,powerPayload(target));
    const confirmed=readPower(await this.command(0x02));
    if (target.some((n,i)=>n!==confirmed[i])) throw Error('Công suất đọc lại không khớp. Đã dừng quét.');
  }
  this.power=validatePower(target);
  return [...this.power];
 }
 async getBaseband(desired=null) {
  this.baseband=null;
  if (desired) await this.command(0x0b,basebandPayload(desired));
  const confirmed=readBaseband(await this.command(0x0c));
  if (desired && Object.keys(confirmed).some(k=>confirmed[k]!==desired[k]))
    throw Error('Baseband đọc lại không khớp.');
  this.baseband=confirmed;
  return {...confirmed};
 }
 async connect(antennas,{power=defaultPower(),autoGet=false}={}) {
  const ports=Array.isArray(antennas)?[...antennas]:[antennas];
  antennaMask(ports);
  validatePower(power);
  this.closed=false;
  await this.link.open();
  this.opened=true;
  try {
    await this.stop();
    await this.verifyPower(autoGet?null:power,true);
    await this.getBaseband();
    this.ports=ports;
    await this.start(ports);
  } catch(e) {
    await this.close();
    throw e;
  }
 }
 async configure(action,options={}) {
  if (this.busy || this.pending) throw Error('Reader đang xử lý lệnh');
  if (this.closed) throw Error('Đã đóng kết nối');
  const {ports,signal,progress}=options;
  if (!['getPower','setPower','getBaseband','setBaseband','applyPorts','test'].includes(action))
    throw Error('Thao tác không phù hợp với bước hiện tại.');
  if (action==='setPower') validatePower(options.power);
  if (action==='setBaseband') basebandPayload(options.baseband);
  if (action==='applyPorts' || action==='test') antennaMask(ports);
  if (action==='test') timing(options.timing);
  this.busy=true;
  try {
    await this.stop();
    await this.verifyPower(action==='setPower'?options.power:null);
    if (action==='setBaseband' || action==='getBaseband')
      await this.getBaseband(action==='setBaseband'?options.baseband:null);
    const counts=action==='test' ? await fastSwitch(this,ports,options.timing,signal,progress) : null;
    const next=action==='applyPorts' ? [...ports] : this.ports;
    await this.start(next);
    this.ports=next;
    return counts;
  } catch(error) {
    this.running=false;
    if (!this.closed) { try {await this.stop();} catch {} }
    throw error;
  } finally { this.busy=false; }
 }
 async close() {
  if (this.closed) return;
  this.closed=true;
  this.reject(Error('Đã đóng kết nối'));
  if (this.opened) { try {await this.stop();} catch {} }
  this.opened=false;
  this.power=null;
  await this.link.close();
 }
}
