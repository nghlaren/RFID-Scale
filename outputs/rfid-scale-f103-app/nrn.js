/* NRN wire adapter based on the public Nextwaves NRN SDK v1.0.0 protocol.
 * Reference: github.com/Nextwaves-Industries/nextwaves-sdk/sdk/nation/webserial/src/index.ts
 * Read inventory only: no tag writes, RF power or frequency configuration.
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
export class NRNReader{
 constructor(port,onTag,onLog,onEnd){this.onTag=onTag;this.log=onLog;this.pending=null;this.running=false;
  this.decoder=new NRNDecoder(f=>this.receive(f),m=>onLog(m));
  this.link=new SerialLink(port,b=>this.decoder.push(b),e=>{this.running=false;this.reject(e);onEnd(e);});}
 reject(e){if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(e);this.pending=null;}}
 receive(f){
  if(this.pending&&!f.notify&&f.category===2&&f.mid===this.pending.mid){const p=this.pending;this.pending=null;clearTimeout(p.timer);if(f.data.length&&f.data[0]===0)p.resolve();else p.reject(Error('Reader trả lỗi '+(f.data[0]??'không có mã')));}
  const tag=parseTag(f);if(tag&&this.running){
   // A CRC-checked inventory notification also confirms a successful start.
   if(this.pending?.mid===0x10){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.resolve();}
   this.onTag(tag);
  }
  if(f.notify&&f.category===2&&[1,0x21,0x31].includes(f.mid)){this.running=false;this.log('Reader kết thúc lượt đọc, mã '+(f.data[0]??'?'));}
 }
 async command(mid,data=[]){if(this.pending)throw Error('Reader đang xử lý lệnh');
  return new Promise((resolve,reject)=>{this.pending={mid,resolve,reject,timer:setTimeout(()=>this.reject(Error('Reader không phản hồi NRN. Kiểm tra đúng COM, loại đầu đọc và đóng web Nextwaves.')),2500)};this.link.write(frame(2,mid,data)).catch(e=>this.reject(e));});}
 async connect(antennas){const mask=antennaMask(antennas);await this.link.open();try{await this.command(0xff);this.log('Bắt đầu quét anten '+(Array.isArray(antennas)?antennas.join(' + '):antennas)+' · mask 0x'+mask.toString(16).padStart(2,'0'));this.running=true;await this.command(0x10,[mask>>>24,(mask>>>16)&255,(mask>>>8)&255,mask&255,1]);}catch(e){this.running=false;await this.link.close();throw e;}}
 async close(){try{if(this.running)await this.command(0xff);}catch{}this.running=false;this.reject(Error('Đã đóng kết nối'));await this.link.close();}
}
