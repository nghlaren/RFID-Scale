import {variancePercent} from './materials.js';
export const SAMPLE_EPC='E28278840000000000901DB7';
export const SCALE_TTL=500,TAG_TTL=2000,STABLE_MS=800;
// Round ties away from zero, including negative values after taring.
function roundGrams(grams,step){
  const magnitude=Math.round(Math.abs(grams)/step)*step;
  return magnitude && grams<0 ? -magnitude : magnitude;
}
export function formatReferenceWeight(grams,locale){
  return Number.isFinite(grams)?roundGrams(grams,1).toLocaleString(locale):'—';
}
export function formatScaleWeight(grams,locale){
  return Number.isFinite(grams)?roundGrams(grams,5).toLocaleString(locale):'—';
}
// Read the ASCII firmware field, never parse the localised DOM. Only a
// missing field indicates legacy firmware or simulation.
function oledGrams(line){
  if(typeof line!=='string'||!/^-?(?:0|[1-9][0-9]{0,3}) g$/.test(line))return null;
  const value=Number(line.slice(0,-2));
  return Math.abs(value)<=8600 && value%5===0 ? value : null;
}
// Display and ledger use the same numeric rule. A malformed OLED field blocks capture.
export function indicatedGrams(frame){
  return Object.hasOwn(frame,'oled')?oledGrams(frame.oled):roundGrams(frame.weight_g,5);
}
export function scaleIndicator(frame,locale){
  const valid=frame?.valid===1 && frame.status===0 && frame.tare_done===1 && Number.isFinite(frame.weight_g);
  const line=frame?.oled;
  if(frame?.status===0 && typeof line==='string'){
    if(['...','QUA TAI','NGOAI DAI'].includes(line))
      return {text:line,unit:false,mirror:true};
    if(valid && oledGrams(line)!==null)
      return {text:line.slice(0,-2),unit:true,mirror:true};
  }
  return {text:formatScaleWeight(valid?frame.weight_g:null,locale),unit:true,mirror:false};
}
export function parseScale(line){
 const x=JSON.parse(line);
 if(!x||typeof x!=='object'||![0,1].includes(x.valid)||![0,1].includes(x.stable)||![0,1].includes(x.tare_done)||![-1,0,1].includes(x.status))throw Error('Trạng thái cân không đúng định dạng');
 for(const k of ['sample','ms'])if(!Number.isInteger(x[k])||x[k]<0||x[k]>0xffffffff)throw Error('Bản tin thiếu bộ đếm '+k);
 if(x.weight_g!==null && (typeof x.weight_g!=='number'||!Number.isFinite(x.weight_g)||Math.abs(x.weight_g)>1e6))throw Error('Khối lượng không hợp lệ');
 if(x.valid===1&&(x.weight_g===null||x.tare_done!==1||x.status!==0))throw Error('Bản tin cân mâu thuẫn trạng thái');
 return x;
}
export class LineDecoder{
 constructor(onLine,onError){this.buffer='';this.decoder=new TextDecoder();this.onLine=onLine;this.onError=onError;this.dropping=false;}
 push(bytes){const s=this.decoder.decode(bytes,{stream:true});for(const ch of s){if(ch==='\n'){if(!this.dropping&&this.buffer.trim())this.onLine(this.buffer.trim());this.buffer='';this.dropping=false;}else if(!this.dropping){this.buffer+=ch;if(this.buffer.length>4096){this.buffer='';this.dropping=true;this.onError?.('Bản tin cân quá dài');}}}}
}
export class WeighSession{
 constructor(threshold=20){this.threshold=threshold;this.reset();}
 reset(){this.scale=null;this.at=-Infinity;this.advancedAt=-Infinity;this.lastSample=null;this.lastMs=null;this.armed=false;this.active=false;this.saved=false;this.tags=new Map();this.emptyAt=null;this.startedAt=0;this.steadyAt=null;this.window=[];this.conflict=false;this.seq=0;}
 invalidate(){this.scale=null;this.at=-Infinity;this.steadyAt=null;this.window=[];this.active=false;this.armed=false;this.tags.clear();this.conflict=false;this.emptyAt=null;}
 ingest(x,now){
  if(this.scale&&(now-this.at>SCALE_TTL||now-this.advancedAt>SCALE_TTL))this.invalidate();
  if(this.lastMs!==null && x.ms<this.lastMs && this.lastMs-x.ms<0x80000000)this.invalidate();
  this.lastMs=x.ms;
  if(this.lastSample!==x.sample){this.advancedAt=now;this.lastSample=x.sample;}
  this.scale=x;this.at=now;
  const valid=x.valid===1&&x.tare_done===1&&x.status===0&&now-this.advancedAt<=SCALE_TTL;
  if(!valid){this.steadyAt=null;this.window=[];this.emptyAt=null;this.active=false;this.armed=false;this.tags.clear();return;}
  if(Math.abs(x.weight_g)<this.threshold){
   this.steadyAt=null;this.window=[];
   if(this.emptyAt===null)this.emptyAt=now;
   if(now-this.emptyAt>=800){this.armed=true;this.active=false;this.saved=false;this.tags.clear();this.conflict=false;}
   return;
  }
  this.emptyAt=null;
  if(x.weight_g<this.threshold){this.steadyAt=null;return;}
  if(!this.active && this.armed){this.active=true;this.armed=false;this.saved=false;this.startedAt=now;this.tags.clear();this.conflict=false;this.seq++;}
  if(!this.active)return;
  if(x.stable!==1){this.steadyAt=null;this.window=[];return;}
  if(this.steadyAt===null)this.steadyAt=now;
  this.window.push({t:now,w:x.weight_g});this.window=this.window.filter(v=>now-v.t<=STABLE_MS);
  const ws=this.window.map(v=>v.w);
  if(Math.max(...ws)-Math.min(...ws)>5){this.steadyAt=now;this.window=[{t:now,w:x.weight_g}];}
 }
 tag(epc,now,antenna=null){epc=String(epc??'').trim().toUpperCase();if(!/^(?:[0-9A-F]{2}){4,64}$/.test(epc)||!this.active||now-this.at>SCALE_TTL)return false;
  const old=this.tags.get(epc);this.tags.set(epc,{epc,first:old?.first??now,last:now,count:(old?.count??0)+1,antenna});if(this.tags.size>1)this.conflict=true;return true;
 }
 state(now,rfidOnline){
  const x=this.scale;
  if(!x||now-this.at>SCALE_TTL||now-this.advancedAt>SCALE_TTL)return {ok:false,reason:'Chưa có dữ liệu cân mới',tone:'muted'};
  if(!x.tare_done)return {ok:false,reason:'Đang trừ bì · để cân trống',tone:'warn'};
  if(!x.valid||x.status!==0||x.weight_g===null)return {ok:false,reason:'Dữ liệu cân không hợp lệ',tone:'warn'};
  if(x.weight_g>10000)return {ok:false,reason:'Quá tải 10 kg · lấy vật ra khỏi cân',tone:'warn'};
  if(!this.active)return {ok:false,reason:this.armed?'Sẵn sàng · đặt vật có thẻ lên cân':'Để cân trống ít nhất 1 giây trước lượt mới',tone:'muted'};
  if(this.saved)return {ok:false,reason:'Đã lưu · lấy vật ra để cân lượt tiếp theo',tone:'good'};
  if(!rfidOnline)return {ok:false,reason:'Chưa kết nối đầu đọc RFID',tone:'warn'};
  if(this.conflict)return {ok:false,reason:'Có nhiều EPC · lấy vật và các thẻ ra, cân lại',tone:'warn'};
  const tags=[...this.tags.values()].filter(t=>now-t.last<=TAG_TTL);
  if(tags.length!==1||tags[0].count<2)return {ok:false,reason:'Đang chờ một thẻ RFID được đọc lại',tone:'warn'};
  if(x.weight_g<this.threshold||!x.stable||this.steadyAt===null||now-this.steadyAt<STABLE_MS)return {ok:false,reason:'Đang chờ khối lượng ổn định',tone:'warn'};
  // Keep stability and overload checks on the original USB samples. Capture
  // the inventory amount and its source together from this same frame.
  const mirrored=Object.hasOwn(x,'oled');
  const weight=indicatedGrams(x);
  if(!Number.isFinite(weight)||weight<=0)return {ok:false,reason:'Chờ khối lượng OLED hợp lệ để nhập kho',tone:'warn'};
  return {ok:true,reason:'Ổn định · có thể lưu bản ghi',tone:'good',epc:tags[0].epc,
    weight,usbWeight:x.weight_g,weightSource:mirrored?'oled':'display-5g'};
 }
}
export function validateProductName(value){const name=String(value??'').trim();if(!name||name.length>120||/[\u0000-\u001f\u007f]/.test(name))throw Error('Nhập tên sản phẩm từ 1 đến 120 ký tự.');return name;}
export function inventoryIndex(records,mode){const index=new Map();for(const r of records){if(r.mode!==mode)continue;const epc=String(r.epc??'').trim().toUpperCase();if(/^(?:[0-9A-F]{2}){4,64}$/.test(epc)&&!index.has(epc))index.set(epc,r);}return index;}
export function inventoryMessage(epc,record,tr=s=>s){return 'EPC '+epc+' — '+(String(record.productName??'').trim()||tr('Chưa có tên sản phẩm'))+tr(' đã lưu trong kho');}
export function validateMetadata({productName,batch,harvestDate,expiryDate}){
 productName=validateProductName(productName);
 batch=String(batch??'').trim();
 if(!batch||batch.length>80||/[\u0000-\u001f\u007f]/.test(batch))throw Error('Nhập số lô từ 1 đến 80 ký tự, không chứa ký tự điều khiển.');
 const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s>='0001-01-01'&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
 if(!dateOK(harvestDate))throw Error('Nhập ngày thu hoạch hợp lệ.');
 if(!dateOK(expiryDate))throw Error('Nhập hạn sử dụng hợp lệ.');
 if(expiryDate<harvestDate)throw Error('Hạn sử dụng phải từ ngày thu hoạch trở đi.');
 return {productName,batch,harvestDate,expiryDate};
}
export function csv(records,tr=s=>s,materials=false){
 if(materials||records.some(r=>r.tareG!==undefined)){
  const quote=v=>{let s=String(v??'');if(typeof v==='string'&&/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  return '\uFEFF'+[['Thời gian cân ISO','EPC','Tên hộp','Tên vật tư','Mã vật tư','Số lô','Mã màu','Cả hộp (g)','Bì (g)','Tịnh (g)','USB (g)','Lệnh sản xuất','Mã giao dịch cấp','Cấp cả hộp (g)','Tiêu hao (g)','Định mức (g)','Chênh lệch (g)','Chênh lệch (%)','Nguồn'].map(tr),
    ...records.map(r=>[r.time,r.epc,r.boxName,r.productName,r.materialCode,r.batch,r.colorCode,r.weight,r.tareG,r.remainingG??(r.tareG==null?'':r.weight-r.tareG),r.usbWeight,r.result?.order,r.result?.issueId,r.result?.grossG,r.result?.usedG,r.result?.targetG,r.result?.varianceG,variancePercent(r.result)?.toFixed(2),tr(r.remainingG!=null?'Nhập số liệu':r.mode==='demo'?'Mô phỏng':'Thiết bị thật')])
  ].map(row=>row.map(quote).join(',')).join('\r\n');
 }
 const q=s=>'"'+String(s).replaceAll('"','""')+'"',safe=s=>/^[\s]*[=+\-@]/.test(s)?"'"+s:s;return '\uFEFF'+[['Thời gian cân ISO','EPC','Tên sản phẩm','Khối lượng (g)','Số lô','Ngày thu hoạch','Hạn sử dụng','Nguồn'].map(tr),...records.map(r=>[r.time,r.epc,safe(r.productName??''),r.weight.toFixed(2),safe(r.batch??''),r.harvestDate??'',r.expiryDate??'',tr(r.mode==='demo'?'Mô phỏng':'Thiết bị thật')])].map(r=>r.map(q).join(',')).join('\r\n')+'\r\n';}
