import {readWarehouse,warehouseKey} from './warehouse.js';
import {validateMetadata} from './core.js';
export function makeBackup(ledger,mode){return JSON.stringify({format:'rfid-scale-backup',version:1,mode,createdAt:new Date().toISOString(),ledger},null,2);}
export function parseBackup(text,mode){
 if(text.length>20*1024*1024)throw Error('Tệp vượt quá 20 MB.');
 const data=JSON.parse(text);
 if(data.format!=='rfid-scale-backup'||data.version!==1||data.mode!==mode)throw Error('Sai định dạng hoặc chế độ dữ liệu. Không trộn mô phỏng với thiết bị thật.');
 const ledger=readWarehouse({getItem:key=>key===warehouseKey(mode)?JSON.stringify(data.ledger):null},mode);
 if(ledger.records.length>5000||ledger.shipments.length>5000)throw Error('Bản sao vượt quá giới hạn 5.000 giao dịch.');
 for(const r of ledger.records){
  if(r.weight<=0||r.weight>10000)throw Error('Khối lượng nằm ngoài phạm vi cân.');
  // Old records may lack metadata. Validate present fields without inventing stored values.
  const missing=v=>v==null||(typeof v==='string'&&!v.trim());
  for(const k of ['productName','batch','harvestDate','expiryDate'])if(!missing(r[k])&&typeof r[k]!=='string')throw Error('Thông tin lô không hợp lệ.');
  const harvest=missing(r.harvestDate)?null:r.harvestDate,expiry=missing(r.expiryDate)?null:r.expiryDate;
  validateMetadata({productName:missing(r.productName)?'Hàng cũ':r.productName,batch:missing(r.batch)?'Lô cũ':r.batch,harvestDate:harvest||expiry||'2000-01-01',expiryDate:expiry||harvest||'2000-01-01'});
 }
 for(const b of ledger.shipments){
  if(typeof b.recipient!=='string'||b.recipient.length>120||typeof b.note!=='string'||b.note.length>300)throw Error('Thông tin phiếu xuất không hợp lệ.');
  for(const item of b.items){const original=ledger.records.find(r=>r.id===item.id);for(const k of ['productName','batch','harvestDate','expiryDate','time'])if(item[k]!==original[k])throw Error('Phiếu xuất không khớp bản ghi nhập.');}
 }
 return ledger;
}
export function warehouseSnapshot(storage,mode){
 return {current:storage.getItem(warehouseKey(mode)),legacy:storage.getItem('rfid-scale-records-v1-'+mode)};
}
export async function restoreBackup(storage,locks,mode,text,expected){
 const candidate=parseBackup(text,mode);
 if(!locks?.request)throw Error('Cần Chrome/Edge hỗ trợ khóa ghi dữ liệu kho.');
 return locks.request(warehouseKey(mode),()=>{
  const snapshot=warehouseSnapshot(storage,mode);
  if(snapshot.current!==expected.current||snapshot.legacy!==expected.legacy)throw Error('Kho đã thay đổi ở tab khác. Chọn lại tệp để khôi phục.');
  let current=null,recoveryKey=null;
  try{current=readWarehouse(storage,mode);}catch{
   recoveryKey=warehouseKey(mode)+'-recovery-'+crypto.randomUUID();
   // Archive first. If storage is full, leave the original untouched.
   storage.setItem(recoveryKey,JSON.stringify({format:'rfid-scale-recovery',mode,createdAt:new Date().toISOString(),...snapshot}));
  }
  const ledger={...candidate,revision:(current?.revision??candidate.revision)+1};
  storage.setItem(warehouseKey(mode),JSON.stringify(ledger));
  return {ledger,recoveryKey};
 });
}
export function expiryState(date,today=new Date()){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date??''))return {text:'Chưa có hạn dùng',className:'',days:null};
 const localDay=Date.UTC(today.getFullYear(),today.getMonth(),today.getDate());
 const days=Math.round((Date.parse(date+'T00:00:00Z')-localDay)/86400000);
 return days<0?{text:'Đã hết hạn',className:'expired',days}:days<=7?{text:days===0?'Hết hạn hôm nay':'Còn '+days+' ngày',className:'soon',days}:{text:'Còn hạn',className:'',days};
}
