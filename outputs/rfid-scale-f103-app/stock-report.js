import {net} from './materials.js';

export function issueDifference(item,gross){
  const expected=net(item);
  if(expected==null)return null;
  const actual=gross-item.tareG;
  const difference=actual-expected;
  return {expected,actual,difference,percent:expected>0?100*difference/expected:null};
}

function amounts(){
  return {received:0,issued:0,used:0,adjustment:0,available:0};
}

// A dispatch removes the recorded balance. The production order gets the
// measured mass. Their difference belongs to the warehouse, never to usage.
export function stockReport(ledger){
  const groups=new Map(),events=[],total=amounts();
  const closed=new Set(),outbound=new Map(),sequence=new Map();
  // Independent receipts come first on a tie. Keep each EPC's own cycle in order.
  function addEvent(event){
    const epc=event.record.epc;
    const rank=sequence.get(epc)??0;
    sequence.set(epc,rank+1);
    events.push({...event,rank,ms:Date.parse(event.time)});
  }
  let unknown=0;
  for(const bill of ledger.shipments){
    for(const item of bill.items)outbound.set(item.id,bill);
  }
  for(const record of ledger.records)if(record.result)closed.add(record.result.issueId);
  function groupFor(r){
    const code=r.materialCode?.trim()||'';
    const key=code?'code:'+code.toUpperCase():'name:'+r.productName;
    if(!groups.has(key))groups.set(key,{...amounts(),code,name:r.productName});
    return groups.get(key);
  }
  for(const lot of [...(ledger.manualReceipts??[])].reverse()){
    if(lot.massG){
      const group=groupFor(lot);
      group.received+=lot.massG;
      group.available+=lot.massG;
    }
    const versions=[...(lot.edits??[]),lot];
    addEvent({time:lot.time,type:'Nhập số liệu',record:versions[0],delta:versions[0].massG});
    for(let i=1;i<versions.length;i++){
      const previous=versions[i-1],record=versions[i];
      addEvent({time:previous.changedAt,type:record.deleted?'Xóa lô':'Sửa lô',
        record,delta:record.massG-previous.massG});
    }
  }
  for(let i=ledger.records.length-1;i>=0;i--){
    const r=ledger.records[i],mass=net(r);
    if(mass===null){unknown++;continue;}
    const group=groupFor(r);
    if(r.result)group.used+=r.result.usedG;
    else if(r.manualId)group.available-=mass;
    else group.received+=mass;
    addEvent({time:r.time,type:r.result?'Hoàn trả':r.manualId?'Chuyển vào hộp':'Nhập kho',
      record:r,order:r.result?.order,delta:r.manualId?0:mass});
    const bill=outbound.get(r.id);
    if(!bill){group.available+=mass;continue;}
    const {actual,difference}=issueDifference(r,bill.issue.grossG);
    group.adjustment+=difference;
    if(!closed.has(bill.id))group.issued+=actual;
    addEvent({time:bill.time,type:'Cấp phát',record:r,order:bill.issue.order,delta:-mass,difference,actual});
  }
  for(const group of groups.values()){
    for(const key of Object.keys(total))total[key]+=group[key];
  }
  // Keep receipt before issue and issue before return when timestamps coincide.
  events.sort((a,b)=>a.ms-b.ms||a.rank-b.rank);
  let balance=0;
  for(const event of events){
    event.before=balance;
    balance+=event.delta;
    event.after=balance;
  }
  return {groups:[...groups.values()],total,events:events.reverse(),unknown};
}

export function compareTags(epcs,directory){
  const seen=new Set(epcs),rows=[];
  let expected=0,matched=0,extra=0,unknown=0;
  for(const epc of seen){
    const info=directory.get(epc);
    if(info?.item){matched++;rows.push({epc,info,status:'Khớp'});}
    else if(info?.box||info?.bill){extra++;rows.push({epc,info,status:'Ngoài tồn kho'});}
    else{unknown++;rows.push({epc,info,status:'Thẻ lạ'});}
  }
  for(const [epc,info] of directory){
    if(!info.item)continue;
    expected++;
    if(!seen.has(epc))rows.push({epc,info,status:'Chưa tìm thấy'});
  }
  return {expected,matched,missing:expected-matched,extra,unknown,rows};
}
