import {TAG_TTL} from './core.js';

// These two views of the same reader have deliberately different lifetimes.
// 'recent' is only a live preview. An inventory holds every distinct EPC until reset.
export class TagSession {
  constructor(){
    this.recent=new Map();
    this.inventory=new Set();
    this.counting=false;
    this.paused=false;
  }
  reset(counting=false){
    this.recent.clear();
    this.inventory.clear();
    this.counting=counting;
    this.paused=false;
  }
  observe(epc,at,antenna){
    epc=String(epc??'').trim().toUpperCase();
    if(!/^(?:[0-9A-F]{2}){4,64}$/.test(epc))return;
    if(this.counting){
      if(!this.paused)this.inventory.add(epc);
    }else{
      for(const [key,r] of this.recent)if(at-r.at>TAG_TTL)this.recent.delete(key);
      this.recent.set(epc,{at,antenna});
    }
    return epc;
  }
  visible(t){
    return [...this.recent].filter(([,r])=>t-r.at<=TAG_TTL).map(([epc])=>epc);
  }
}

export function holdReading(model,reading,mode,revision){
  if(!reading.ok)throw Error(reading.reason);
  return {reading,mode,revision,seq:model.seq,tags:model.tags,tareSeq:model.scale.tare_seq};
}

// Run the same gate for the action button, the open form AND inside the write lock.
// Model.tags retains a second tag even if that tag is no longer in the live preview.
export function weighGate(model,session,now,online,pending,mode,revision){
  const block=reason=>({ok:false,tone:'warn',reason});
  if(session.counting)return block('Đang kiểm kê RFID. Chuyển về Cân điện tử để giao dịch.');
  const visible=session.visible(now);
  if(model.active && model.conflict)return block('Có nhiều EPC · lấy vật và các thẻ ra, cân lại');
  if(pending){
    if(mode!==pending.mode || revision!==pending.revision)
      return block('Dữ liệu kho đã thay đổi. Hủy và quét lại hộp.');
    if(pending.removed || !model.active || pending.seq!==model.seq ||
       pending.tags!==model.tags || pending.tareSeq!==model.scale?.tare_seq)
      return block('Lượt cân đã thay đổi. Hủy và đặt lại hộp.');
  }
  const current=model.state(now,online);
  if(!current.ok)return current;
  if(visible.length!==1 || visible[0]!==current.epc)
    return block('Chỉ giữ một thẻ trong vùng đọc.');
  if(pending && (current.epc!==pending.reading.epc ||
      current.weight!==pending.reading.weight || current.weightSource!==pending.reading.weightSource ||
      Math.abs(current.usbWeight-pending.reading.usbWeight)>5))
    return block('Số cân hoặc EPC đã thay đổi. Hủy và kiểm tra lại.');
  return current;
}

// Build a single lookup per ledger revision. A returned record supersedes its issue.
export function containerDirectory(ledger,latest,stock){
  const directory=new Map();
  const issued=new Map();
  for(const bill of ledger.shipments)if(bill.issue)issued.set(bill.items[0].id,bill);
  for(const box of ledger.containers??[])directory.set(box.epc,{box,state:'empty'});
  for(const [epc,last] of latest){
    const box=directory.get(epc)?.box;
    const bill=issued.get(last.id);
    const item=stock.get(epc);
    const state=bill?'issued':item?'stock':box?'empty':'archived';
    directory.set(epc,{box,last,bill,item,state});
  }
  return directory;
}

export function nextAction(info){
  if(info?.bill)return 'return';
  if(info?.item)return info.item.tareG?'issue':'legacy';
  return info?.box?'receive':'register';
}
