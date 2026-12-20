import {net} from './materials.js';

const invalid='Kiểm tra tên, mã vật tư và khối lượng nhập.';
const badMass='Nhập khối lượng dương theo g hoặc kg, chính xác đến 1 g.';
const badSource='Lô đã chọn không khớp hoặc không đủ vật tư.';
const fields=['productName','materialCode','batch','colorCode'];

// Parse decimal kg as integer grams, without rounding fractions of a gram.
export function parseMass(value,unit){
  const text=String(value).trim();
  if(!['kg','g'].includes(unit)||!/^\d+(?:[.,]\d{1,3})?$/.test(text))throw Error(badMass);
  const [whole,fraction='']=text.split(/[.,]/);
  if(unit==='g' && Number(fraction))throw Error(badMass);
  const grams=Number(unit==='kg'?whole+fraction.padEnd(3,'0'):whole);
  if(!Number.isSafeInteger(grams)||grams<=0)throw Error(badMass);
  return grams;
}

const label=(v,max)=>typeof v==='string'&&v===v.trim()&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
const validDetails=r=>r&&label(r.productName,120)&&r.productName&&label(r.materialCode,60)&&
  r.materialCode&&label(r.batch,80)&&label(r.colorCode,60)&&Number.isSafeInteger(r.massG);
export function manualBalances(ledger,mode,includeEmpty=false){
  const entries=ledger.manualReceipts===undefined?[]:ledger.manualReceipts;
  if(!Array.isArray(entries)||entries.length>5000)throw Error(invalid);
  const lots=new Map();
  let sum=0;
  for(const r of entries){
    if(!r||!label(r.id,100)||!r.id||lots.has(r.id)||r.mode!==mode||
       !Number.isFinite(Date.parse(r.time))||!validDetails(r)||r.massG<0||(!r.deleted&&!r.massG)||
       (r.deleted!==undefined&&(r.deleted!==true||!r.edits?.length))||
       (r.edits!==undefined&&(!Array.isArray(r.edits)||r.edits.some(e=>
         !validDetails(e)||e.massG<=0||!Number.isFinite(Date.parse(e.changedAt)))))||
       r.epc!==undefined||r.tareG!==undefined||
       r.result!==undefined||r.weight!==undefined||r.usbWeight!==undefined)throw Error(invalid);
    sum+=r.massG;
    if(!Number.isSafeInteger(sum))throw Error(invalid);
    const {id,time,productName,materialCode,batch,colorCode,massG}=r;
    lots.set(id,{id,time,mode,productName,materialCode,batch,colorCode,massG,remainingG:massG});
  }
  for(const r of ledger.records){
    if(r.manualId===undefined)continue;
    const lot=lots.get(r.manualId),mass=net(r);
    if(!lot||r.result||!r.containerId||!Number.isInteger(mass)||mass<=0||mass>lot.remainingG||
        fields.some(field=>lot[field] && r[field]!==lot[field]))throw Error(badSource);
    lot.remainingG-=mass;
  }
  for(const r of entries){
    if(!r.deleted)continue;
    if(lots.get(r.id).remainingG!==0)throw Error(invalid);
    lots.delete(r.id);
  }
  return [...lots.values()].filter(r=>includeEmpty||r.remainingG>0);
}

export function receiveManual(ledger,entry,mode){
  const next={...ledger,manualReceipts:[entry,...(ledger.manualReceipts??[])]};
  manualBalances(next,mode);
  return next;
}

// Each edit keeps the previous receipt. A deletion cancels only unallocated grams.
export function changeManual(ledger,mode,id,data,changedAt=new Date().toISOString()){
  const lot=manualBalances(ledger,mode,true).find(r=>r.id===id);
  if(!lot)throw Error('Dữ liệu kho đã thay đổi. Hãy kiểm tra lại phiếu nhập.');
  const transferred=lot.massG-lot.remainingG;
  const deleting=data===null;
  const details=r=>Object.fromEntries([...fields,'massG'].map(k=>[k,r[k]]));
  if(!deleting){
    if(!validDetails(data)||data.massG<=0)throw Error(invalid);
    if(data.massG<transferred)throw Error('Khối lượng nhập không được nhỏ hơn lượng đã chuyển vào hộp.');
    if(transferred&&fields.some(k=>data[k]!==lot[k]))throw Error('Lô đã chuyển vào hộp chỉ được sửa khối lượng.');
  }
  const manualReceipts=ledger.manualReceipts.map(r=>{
    if(r.id!==id)return r;
    const edits=[...(r.edits??[]),{...details(r),changedAt}];
    return {...r,edits,...(deleting?{deleted:true,massG:transferred}:details(data))};
  });
  const next={...ledger,manualReceipts};
  manualBalances(next,mode);
  return next;
}
