import {SerialLink, NRNReader, NRNDecoder, frame} from './nrn.js';
import {parseScale} from './core.js';
import {decodeTrace,traceCommand} from './trace-v0.js';
import {parseCalibration,calibrationErrors} from './calibration.js';

// 115201 is a USB CDC mode selector, not the Nation UART baud (always 115200).
export class F103Device {
 constructor(port,onScale,onTag,onLog,onEnd,onCalibration=()=>{}){
  this.port=port;this.onScale=onScale;this.log=onLog;this.ready=false;
  this.reader=new NRNReader(port,onTag,onLog,onEnd);
  this.decoder=new NRNDecoder(f=>{
   if(f.category!==15)return;
   if(f.mid===1){try{const x=parseScale(new TextDecoder().decode(f.data));if(x.protocol!==1)throw Error('Sai phiên bản giao thức');this.ready=true;onScale(x);}catch(e){onLog(e.message);}}
   if(f.mid===16 && !this.reader.rfOff)this.reader.decoder.push(f.data);
   if(f.mid===4&&this.trace){
     const sub=this.trace;
     try{
       const x=decodeTrace(f.data);
       if(x.token===sub.token)sub.sample(x);
     }catch(e){sub.error(e);}
   }
   if(f.mid===3){try{const c=parseCalibration(new TextDecoder().decode(f.data));this.calibration=c;
     const rf=this.rfPending;
     if(rf && c.rf_request===rf.id && c.rf_allowed===Number(rf.enabled) && (rf.enabled||c.rf_active===0)){
       clearTimeout(rf.timer);this.rfPending=null;this.reader.rfOff=!rf.enabled;rf.resolve();
     }
     onCalibration(c);if(this.calPending&&c.request===this.calPending.id){const p=this.calPending;this.calPending=null;clearTimeout(p.timer);if(c.result)p.reject(Error(calibrationErrors[c.result]));else p.resolve(c);}}catch(e){onLog(e.message);}}
  },onLog);
  this.link=new SerialLink(port,b=>this.decoder.push(b),e=>{this.ready=false;this.reader.running=false;this.reader.reject(e);this.rejectCalibration(e);this.rejectRF(e);onEnd(e);});
  this.reader.setEnabled=(enabled,ports,settings)=>this.setRF(enabled,ports,settings);
  this.reader.link={open:async()=>{},write:b=>this.reader.rfOff?Promise.reject(Error('Anten đã tắt')):this.link.write(frame(15,16,[...b])),close:async()=>{}};
 }
 watchTrace(mask,sample,error){
  if(!this.ready||this.trace)throw Error('F103 chưa sẵn sàng ghi ADC.');
  const token=crypto.getRandomValues(new Uint32Array(1))[0]||1;
  const send=on=>this.link.write(frame(15,4,[...traceCommand(token,mask,on)]));
  const sub={token,sample,error};
  const renew=()=>send(true).catch(e=>{if(this.trace===sub)error(e);});
  const interval=setInterval(renew,2000);
  this.trace=sub;
  sub.stop=()=>{
   if(this.trace!==sub)return;
   this.trace=null;clearInterval(interval);
   if(this.ready)send(false).catch(e=>this.log(e.message));
  };
  renew();
  return sub.stop;
 }
 get running(){return this.reader.running;}
 async open(antennas=[4],settings){
  await this.link.open(115201);await this.port.setSignals({dataTerminalReady:true});
  const deadline=Date.now()+3500;
  while(!this.ready&&Date.now()<deadline)await new Promise(r=>setTimeout(r,50));
  if(!this.ready)throw Error('Firmware hiện tại chưa hỗ trợ cân và RFID đồng thời. Nạp bản firmware đi kèm bằng USB-C rồi kết nối lại');
  // Wait for the RF capability report before sending the first reader packet.
  while(!this.calibration&&this.ready&&Date.now()<deadline)await new Promise(r=>setTimeout(r,50));
  if(!this.ready)throw Error('USB-C bị ngắt');
  if(settings?.enabled===false || this.calibration?.rf_allowed===0)
    await this.setRF(settings?.enabled!==false,antennas,settings);
  else await this.reader.connect(antennas,settings);
 }
 rejectRF(e){
  if(!this.rfPending)return;
  clearTimeout(this.rfPending.timer);this.rfPending.reject(e);this.rfPending=null;
 }
 gateRF(enabled){
  if(!this.ready||this.rfPending)throw Error('Thiết bị chưa sẵn sàng');
  const id=((this.calibration?.rf_request+1)>>>0)||1;
  const data=new Uint8Array(5);
  data[0]=Number(enabled);
  new DataView(data.buffer).setUint32(1,id,true);
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>this.rejectRF(Error('Chưa có xác nhận anten. Kiểm tra USB và firmware E4 RF.')),3500);
   this.rfPending={id,enabled,timer,resolve,reject};
   this.link.write(frame(15,5,[...data])).catch(e=>this.rejectRF(e));
  });
 }
 async setRF(enabled,ports,settings){
  if(this.reader.busy||this.rfPending)throw Error('Reader đang xử lý lệnh');
  if(!enabled){
   // Stop inventory gracefully if possible. The hardware gate works even if the N704 times out.
   await this.reader.close();
   this.reader.decoder.buffer=[];
   await this.gateRF(false);
   return;
  }
  await this.gateRF(true);
  try {await this.reader.connect(ports,settings);}
  catch(e){await this.gateRF(false);throw e;}
 }
 async write(){if(!this.ready)throw Error('Thiết bị chưa sẵn sàng');await this.link.write(frame(15,2));}
 rejectCalibration(e){if(this.calPending){clearTimeout(this.calPending.timer);this.calPending.reject(e);this.calPending=null;}}
 calibrate(op,reference=0){
  if(!this.ready||!this.calibration)return Promise.reject(Error('Firmware chưa hỗ trợ hiệu chuẩn hoặc chưa nhận trạng thái.'));
  if(this.calPending)return Promise.reject(Error('Đang chờ board xác nhận.'));
  const id=((this.calibration.request+1)>>>0)||1,data=new Uint8Array(9),v=new DataView(data.buffer);data[0]=op;v.setUint32(1,reference,true);v.setUint32(5,id,true);
  return new Promise((resolve,reject)=>{this.calPending={id,resolve,reject,timer:setTimeout(()=>this.rejectCalibration(Error('Board chưa xác nhận lệnh hiệu chuẩn. Kiểm tra kết nối; app không tự gửi lại lệnh.')),3500)};this.link.write(frame(15,3,[...data])).catch(e=>this.rejectCalibration(e));});
 }
 async close(){this.trace?.stop();this.rejectRF(Error('USB-C bị ngắt'));this.rejectCalibration(Error('Đã ngắt kết nối trước khi xác nhận hiệu chuẩn.'));await this.reader.close();this.ready=false;await this.link.close();}
}

