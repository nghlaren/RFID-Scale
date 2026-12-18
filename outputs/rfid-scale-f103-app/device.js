import {SerialLink, NRNReader, NRNDecoder, frame} from './nrn.js';
import {parseScale} from './core.js';
import {parseCalibration,calibrationErrors} from './calibration.js';

// 115201 is a USB CDC mode selector, not the Nation UART baud (always 115200).
export class F103Device {
 constructor(port,onScale,onTag,onLog,onEnd,onCalibration=()=>{}){
  this.port=port;this.onScale=onScale;this.log=onLog;this.ready=false;
  this.reader=new NRNReader(port,onTag,onLog,onEnd);
  this.decoder=new NRNDecoder(f=>{
   if(f.category!==15)return;
   if(f.mid===1){try{const x=parseScale(new TextDecoder().decode(f.data));if(x.protocol!==1)throw Error('Sai phiên bản giao thức');this.ready=true;onScale(x);}catch(e){onLog(e.message);}}
   if(f.mid===16)this.reader.decoder.push(f.data);
   if(f.mid===3){try{const c=parseCalibration(new TextDecoder().decode(f.data));this.calibration=c;onCalibration(c);if(this.calPending&&c.request===this.calPending.id){const p=this.calPending;this.calPending=null;clearTimeout(p.timer);if(c.result)p.reject(Error(calibrationErrors[c.result]));else p.resolve(c);}}catch(e){onLog(e.message);}}
  },onLog);
  this.link=new SerialLink(port,b=>this.decoder.push(b),e=>{this.ready=false;this.reader.running=false;this.reader.reject(e);this.rejectCalibration(e);onEnd(e);});
  this.reader.link={open:async()=>{},write:b=>this.link.write(frame(15,16,[...b])),close:async()=>{}};
 }
 get running(){return this.reader.running;}
 async open(antennas=[4],settings){
  await this.link.open(115201);await this.port.setSignals({dataTerminalReady:true});
  const deadline=Date.now()+3500;
  while(!this.ready&&Date.now()<deadline)await new Promise(r=>setTimeout(r,50));
  if(!this.ready)throw Error('Firmware hiện tại chưa hỗ trợ cân và RFID đồng thời. Nạp bản firmware đi kèm bằng USB-C rồi kết nối lại');
  await this.reader.connect(antennas,settings);
 }
 async write(){if(!this.ready)throw Error('Thiết bị chưa sẵn sàng');await this.link.write(frame(15,2));}
 rejectCalibration(e){if(this.calPending){clearTimeout(this.calPending.timer);this.calPending.reject(e);this.calPending=null;}}
 calibrate(op,reference=0){
  if(!this.ready||!this.calibration)return Promise.reject(Error('Firmware chưa hỗ trợ hiệu chuẩn hoặc chưa nhận trạng thái.'));
  if(this.calPending)return Promise.reject(Error('Đang chờ board xác nhận.'));
  const id=((this.calibration.request+1)>>>0)||1,data=new Uint8Array(9),v=new DataView(data.buffer);data[0]=op;v.setUint32(1,reference,true);v.setUint32(5,id,true);
  return new Promise((resolve,reject)=>{this.calPending={id,resolve,reject,timer:setTimeout(()=>this.rejectCalibration(Error('Board chưa xác nhận lệnh hiệu chuẩn. Kiểm tra kết nối; app không tự gửi lại lệnh.')),3500)};this.link.write(frame(15,3,[...data])).catch(e=>this.rejectCalibration(e));});
 }
 async close(){this.rejectCalibration(Error('Đã ngắt kết nối trước khi xác nhận hiệu chuẩn.'));await this.reader.close();this.ready=false;await this.link.close();}
}

