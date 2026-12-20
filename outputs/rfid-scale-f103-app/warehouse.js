import {manualBalances} from './manual-stock.js';
import {checkEntry,openIssue,validateContainer,validateCycles} from './materials.js';
import {inventoryIndex} from './core.js';
export const warehouseKey=mode=>'rfid-scale-warehouse-v2-'+mode;
const validRecord=(r,mode)=>r&&typeof r.id==='string'&&r.id&&/^(?:[0-9A-F]{2}){4,64}$/.test(r.epc)&&Number.isFinite(r.weight)&&Number.isFinite(Date.parse(r.time))&&r.mode===mode;
export function readWarehouse(storage,mode){
 const saved=storage.getItem(warehouseKey(mode));
 let ledger;
 if(saved!==null)ledger=JSON.parse(saved);
 else{const old=JSON.parse(storage.getItem('rfid-scale-records-v1-'+mode)??'[]');if(!Array.isArray(old))throw Error('Lịch sử nhập không hợp lệ');ledger={version:2,revision:0,records:old.map((r,i)=>({...r,id:r.id||'legacy-'+i+'-'+r.epc})),shipments:[]};}
 if(!ledger||ledger.version!==2||!Number.isInteger(ledger.revision)||ledger.revision<0||!Array.isArray(ledger.records)||!Array.isArray(ledger.shipments)||ledger.records.some(r=>!validRecord(r,mode)))throw Error('Dữ liệu kho không hợp lệ');
 if(new Set(ledger.records.map(r=>r.id)).size!==ledger.records.length)throw Error('Trùng định danh nhập kho');
 const exported=new Set(),bills=new Set();
 for(const bill of ledger.shipments){if(!bill||typeof bill.id!=='string'||!bill.id||bills.has(bill.id)||typeof bill.number!=='string'||!bill.number||bill.mode!==mode||!Number.isFinite(Date.parse(bill.time))||!Array.isArray(bill.items)||!bill.items.length)throw Error('Phiếu xuất không hợp lệ');bills.add(bill.id);for(const item of bill.items){const original=ledger.records.find(r=>r.id===item.id);if(!validRecord(item,mode)||!original||original.epc!==item.epc||original.weight!==item.weight||['tareG','productName','materialCode','boxName','containerId','batch','colorCode','supplier','expiryDate'].some(k=>item[k]!==original[k])||exported.has(item.id))throw Error('Chi tiết xuất kho không hợp lệ');exported.add(item.id);}}
 validateCycles(ledger,mode);
 manualBalances(ledger,mode);
 return ledger;
}
export function stockIndex(ledger,mode){
 const exported=new Set(ledger.shipments.filter(b=>b.mode===mode).flatMap(b=>b.items.map(i=>i.id)));
 // Keep an empty return in the history. The same container can now take a new lot.
 return new Map([...inventoryIndex(ledger.records,mode)].filter(([,r])=>!exported.has(r.id)&&r.result?.remainingG!==0));
}
export function removeContainer(ledger,id){
  const box=ledger.containers?.find(b=>b.id===id);
  if(!box)throw Error('Dữ liệu kho đã thay đổi. Hủy và quét lại hộp.');
  if(openIssue(ledger,box.epc)||stockIndex(ledger,box.mode).has(box.epc))
    throw Error('Chỉ có thể xóa hộp rỗng.');
  const next={...ledger,containers:ledger.containers.filter(b=>b.id!==id)};
  if(ledger.records.some(r=>r.containerId===id))
    next.archivedContainers=[...(ledger.archivedContainers??[]),box];
  return next;
}
export function registerContainer(ledger,box){
  validateContainer(box,box.mode);
  const boxes=ledger.containers??[];
  if(ledger.archivedContainers?.some(b=>b.id===box.id) || boxes.some(b=>b.epc===box.epc||b.id===box.id) ||
     stockIndex(ledger,box.mode).has(box.epc) || openIssue(ledger,box.epc))
    throw Error('Hộp đã được đăng ký.');
  return {...ledger,containers:[...boxes,box]};
}
export function addStock(ledger,record){
 const box=ledger.containers?.find(b=>b.epc===record.epc);
 if((box || record.containerId!==undefined) && (!box || record.containerId!==box.id ||
    record.tareG!==box.tareG || record.boxName!==box.boxName || record.mode!==box.mode))
   throw Error('Bản ghi không khớp với hộp đã đăng ký.');
 checkEntry(record,openIssue(ledger,record.epc));if(!validRecord(record,record.mode))throw Error('Bản ghi nhập không hợp lệ');if(stockIndex(ledger,record.mode).has(record.epc))throw Error('EPC này đang có trong kho; không thể nhập trùng.');if(ledger.records.some(r=>r.id===record.id))throw Error('Bản ghi đã được lưu.');if(ledger.records.length>=5000)throw Error('Kho đã đạt giới hạn 5.000 bản ghi nhập.');return {...ledger,records:[record,...ledger.records]};}
export function dispatchStock(ledger,{epc,recordId,mode,id,number,time,recipient='',note='',issue}){
 const item=stockIndex(ledger,mode).get(epc);
 if(!item||item.id!==recordId)throw Error('Vật này đã xuất hoặc thông tin tồn kho đã thay đổi. Hãy quét lại.');
 if(!id||!number||!Number.isFinite(Date.parse(time))||ledger.shipments.some(b=>b.id===id||b.number===number))throw Error('Mã phiếu xuất không hợp lệ hoặc đã tồn tại.');
 recipient=String(recipient).trim();note=String(note).trim();if(recipient.length>120||note.length>300)throw Error('Người nhận tối đa 120 ký tự, ghi chú tối đa 300 ký tự.');
 if((item.tareG!==undefined)!==Boolean(issue))throw Error('Cân lại đúng hộp có vật tư trước khi cấp phát.');
 const receipt={id,number,time,mode,recipient,note,items:[{...item}],...(issue?{issue}:{})};
 return {...ledger,shipments:[receipt,...ledger.shipments]};
}
export async function transactWarehouse(storage,locks,mode,change){
 if(!locks?.request)throw Error('Cần Chrome/Edge hỗ trợ khóa ghi dữ liệu kho.');
 return locks.request(warehouseKey(mode),()=>{const current=readWarehouse(storage,mode);const changed=change(current);validateCycles(changed,mode);manualBalances(changed,mode);const next={...changed,version:2,revision:current.revision+1};storage.setItem(warehouseKey(mode),JSON.stringify(next));return next;});
}
