// Optional shortcuts only. Container identity and all weights come from the current scan.
export const masterbatchSamples=[
  {productName:'Green Masterbatch',materialCode:'MB-GRN-01',colorCode:'GR-01',batch:'LOT-001',color:'#119c87'},
  {productName:'Red Masterbatch',materialCode:'MB-RED-01',colorCode:'RD-01',batch:'LOT-002',color:'#d44848'}
];

// weight is the original display reading (gross). Never edit an earlier receipt.
export const net = r => r.tareG==null ? null : r.weight-r.tareG;
const grams = g => Number.isInteger(g) && g >= 0 && g <= 10000;
const label = (v,n) => typeof v==='string' && v.trim() && v.length<=n && !/[\x00-\x1f\x7f]/.test(v);
// Percentages are derived from the two immutable amounts, including old returns.
export function variancePercent(result){
  return result?.targetG > 0 && Number.isFinite(result.varianceG)
    ? 100 * result.varianceG / result.targetG : null;
}

export function validateContainer(box,mode){
  if(!box || !['demo','real'].includes(mode) || typeof box.epc!=='string' || !label(box.id,100) || !/^(?:[0-9A-F]{2}){4,64}$/.test(box.epc) ||
     box.mode!==mode || !Number.isFinite(Date.parse(box.time)) ||
     !label(box.boxName,60) || !grams(box.tareG) || box.tareG<=0 ||
     !Number.isFinite(box.usbWeight) || !['oled','display-5g'].includes(box.weightSource))
    throw Error('Thông tin hộp hoặc khối lượng bì không hợp lệ.');
}

export function materialFields({productName,batch,tareG,materialCode,boxName,containerId,supplier='',colorCode='',expiryDate=''},gross){
  productName=productName.trim(); batch=batch.trim(); supplier=supplier.trim(); colorCode=colorCode.trim();
  if(!label(productName,120)||!label(batch,80)||supplier&&!label(supplier,120)||colorCode&&!label(colorCode,60))
    throw Error('Kiểm tra tên vật tư, mã màu và số lô.');
  if(!grams(tareG)||tareG<=0||tareG>gross) throw Error('Bì phải là số gam nguyên dương và không vượt khối lượng cả hộp.');
  if(expiryDate && (!/^\d{4}-\d\d-\d\d$/.test(expiryDate)||!Number.isFinite(Date.parse(expiryDate))||new Date(expiryDate).toISOString().slice(0,10)!==expiryDate))
    throw Error('Nhập hạn sử dụng hợp lệ.');
  // Receipts from before container registration remain readable without new fields.
  if(containerId!==undefined || boxName!==undefined || materialCode!==undefined){
    if(!label(containerId,100)||!label(boxName,60)||!label(materialCode,60)||!colorCode)
      throw Error('Nhập mã vật tư, mã màu và kiểm tra hộp đã đăng ký.');
    return {productName,batch,tareG,colorCode,containerId,boxName,materialCode:materialCode.trim()};
  }
  return {productName,batch,tareG,supplier,colorCode,expiryDate};
}
export function issueFields(item,reading,order,targetG){
  if(!reading?.ok||reading.epc!==item.epc||!grams(reading.weight)||reading.weight<=item.tareG)
    throw Error('Cân lại đúng hộp có vật tư trước khi cấp phát.');
  if(item.containerId && (!grams(targetG)||targetG===0))throw Error('Định mức phải lớn hơn 0 g.');
  if(!label(order,80)||targetG!==null&&!grams(targetG))throw Error('Kiểm tra lệnh sản xuất và định mức.');
  return {order:order.trim(),targetG,grossG:reading.weight,usbWeight:reading.usbWeight,weightSource:reading.weightSource};
}
export function openIssue(ledger,epc){
  const last=ledger.records.find(r=>r.epc===epc);
  return last && ledger.shipments.find(b=>b.issue && b.items[0].id===last.id);
}
export function reconcile(bill,reading){
  const item=bill.items[0],{grossG,targetG,order}=bill.issue;
  if(reading.epc!==item.epc||reading.mode!==item.mode||!grams(reading.weight)||reading.weight<item.tareG)
    throw Error('Kiểm tra EPC, bì và khối lượng hoàn trả.');
  if(reading.weight>grossG)throw Error('Hộp nặng hơn lúc cấp phát. Kiểm tra nắp, lượng nạp thêm và cân lại.');
  const usedG=grossG-reading.weight;
  return {issueId:bill.id,order,grossG,targetG,usedG,remainingG:reading.weight-item.tareG,
    varianceG:targetG===null?null:usedG-targetG};
}
export function checkEntry(record,bill){
  if(Boolean(bill)!==Boolean(record.result))throw Error('Phiếu cấp phát đã thay đổi. Hãy cân lại.');
  if(record.tareG!==undefined||bill){
    if(!grams(record.weight))throw Error('Khối lượng cả hộp không hợp lệ.');
    const fields=materialFields(record,record.weight);
    if(!bill && !net(record))throw Error('Hộp nhập mới cần có vật tư.');
    if(bill){
      const expected=reconcile(bill,record);
      if(record.containerId!==bill.items[0].containerId ||
         Object.keys(fields).some(k=>record[k]!==bill.items[0][k])||
         Object.keys(expected).some(k=>record.result[k]!==expected[k]))
        throw Error('Thông tin hoàn trả không khớp phiếu cấp phát.');
    }
  }
}
export function validateCycles(ledger,mode){
  const boxes=new Map(),active=new Set();
  if(ledger.archivedContainers!==undefined && !Array.isArray(ledger.archivedContainers))
    throw Error('Danh sách hộp không hợp lệ.');
  for(const box of ledger.archivedContainers??[]){
    validateContainer(box,mode);
    if(boxes.has(box.id))throw Error('Hộp đã được đăng ký.');
    boxes.set(box.id,box);
  }
  if(ledger.containers!==undefined && !Array.isArray(ledger.containers))
    throw Error('Danh sách hộp không hợp lệ.');
  for(const box of ledger.containers??[]){
    validateContainer(box,mode);
    if(active.has(box.epc)||boxes.has(box.id))throw Error('Hộp đã được đăng ký.');
    boxes.set(box.id,box);
    active.add(box.epc);
  }
  for(const box of ledger.archivedContainers??[]){
    const last=ledger.records.find(r=>r.containerId===box.id);
    if(last?.result?.remainingG!==0)throw Error('Chỉ có thể xóa hộp rỗng.');
  }
  const issued=new Map();
  for(const bill of ledger.shipments){
    if(bill.items.some(item=>item.tareG!==undefined)!==Boolean(bill.issue))throw Error('Phiếu cấp phát không hợp lệ.');
    if(bill.issue){
      const item=bill.items[0],x=bill.issue;
      if(bill.items.length!==1||!item.tareG||!Number.isFinite(x.usbWeight))throw Error('Phiếu cấp phát không hợp lệ.');
      issueFields(item,{ok:true,epc:item.epc,weight:x.grossG},x.order,x.targetG);
      issued.set(item.id,bill);
    }
  }
  const last=new Map();
  for(let i=ledger.records.length-1;i>=0;i--){
    const r=ledger.records[i];
    if(r.containerId!==undefined){
      const box=boxes.get(r.containerId);
      if(!box || box.epc!==r.epc || box.tareG!==r.tareG || box.boxName!==r.boxName)
        throw Error('Bản ghi không khớp với hộp đã đăng ký.');
    }
    const previous=last.get(r.epc),bill=issued.get(previous?.id);
    if(previous?.tareG!==undefined&&!bill&&net(previous)>0)throw Error('Phiếu cấp phát không hợp lệ.');
    checkEntry(r,bill);
    last.set(r.epc,r);
  }
}
