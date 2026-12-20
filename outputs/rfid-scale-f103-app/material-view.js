import {tr,locale} from './i18n.js';
import {massLabel} from './receipt-view.js';
import {compareTags,stockReport,issueDifference} from './stock-report.js';
import {variancePercent} from './materials.js';

function element(tag,text='',className=''){
  const node=document.createElement(tag);
  node.textContent=text;
  if(className)node.className=className;
  return node;
}

const grams=g=>Number.isFinite(g)?g.toLocaleString(locale())+' g':'—';
const signed=value=>value.toLocaleString(locale(),{signDisplay:'exceptZero',maximumFractionDigits:2});
const join=values=>values.filter(Boolean).join(' · ');

export function boxStatus(info){
  if(info?.state==='issued')return tr('Đang cấp phát');
  if(info?.state==='stock')return tr('Trong kho');
  if(info?.state==='empty')return tr('Hộp rỗng');
  if(info?.state==='archived')return tr('Bản ghi cũ');
  return tr('Chưa đăng ký');
}

export function resultLabel(result){
  if(result?.varianceG==null)return tr('Chưa có định mức');
  return tr(result.varianceG>0?'Vượt định mức':result.varianceG<0?'Dưới định mức':'Đúng định mức');
}

export function resultText(result){
  const pct=variancePercent(result);
  return result.varianceG==null?'—':signed(result.varianceG)+' g'+(pct===null?'':' ('+signed(pct)+'%)');
}

function resultTone(result){
  return result.varianceG>0?'over':result.varianceG===0?'exact':'under';
}

function amounts(pairs){
  const group=element('div','','material-amounts');
  for(const [label,value] of pairs){
    const cell=element('div');
    cell.append(element('span',tr(label)),element('strong',grams(value)));
    group.append(cell);
  }
  return group;
}

export function describeWeight(parent,reading,item,register=false){
  parent.replaceChildren();
  const heading=join([item?.boxName,item?.productName]);
  if(heading)parent.append(element('h3',heading,'material-identity'));
  if(reading.result)parent.append(element('p',new Date(reading.time).toLocaleString(locale()),'muted'));
  const meta=join([item?.materialCode,item?.colorCode,item?.batch]);
  if(meta)parent.append(element('p',meta,'muted'));
  parent.append(element('p','EPC '+reading.epc,'muted'));
  const pairs=register?[['Bì tự động',reading.weight]]:[['Cả hộp',reading.weight]];
  if(item?.tareG!=null)pairs.push(['Bì',item.tareG],['Tịnh',reading.weight-item.tareG]);
  parent.append(amounts(pairs));
}

export function describeReturn(parent,result,append=false){
  if(!append)parent.replaceChildren();
  const title=join([result.order,tr('Trước cấp')+' '+grams(result.grossG)]);
  parent.append(element('h3',title,'material-identity'),
    amounts([['Tiêu hao',result.usedG],['Định mức',result.targetG],['Còn lại',result.remainingG]]));
  const line=element('div','','variance-line '+resultTone(result));
  line.append(element('strong',resultLabel(result)),element('strong',resultText(result)));
  parent.append(line);
}

function appendRow(body,values){
  const row=element('tr');
  for(const value of values){
    const cell=element('td');
    if(value instanceof HTMLElement)cell.append(value);
    else{
      if(typeof value==='number')cell.className='number';
      cell.textContent=typeof value==='number'?value.toLocaleString(locale()):value||'—';
      if(typeof value==='string')cell.title=value;
    }
    row.append(cell);
  }
  body.append(row);
}

export function appendStock(body,r,net,actions){
  const values=[r.boxName,r.productName,r.materialCode,r.colorCode,r.batch,net??tr('Chưa có bì'),r.tareG,r.epc];
  if(actions){
    const source=element('span',tr('Nhập số liệu'));
    source.append(element('small',new Date(r.time).toLocaleString(locale()),'lot-time'));
    values[0]=source;
    const buttons=element('div','','lot-actions');
    for(const [label,handler] of [['Sửa',actions.edit],['Xóa',actions.remove]]){
      const button=element('button',tr(label),'order-link');
      button.type='button';
      button.title=join([tr(label),r.productName,r.batch]);
      button.onclick=()=>handler(r);
      buttons.append(button);
    }
    values.push(buttons);
  }else if(actions===null)values.push('—');
  appendRow(body,values);
}

export function appendCycle(body,r,open){
  const x=r.result;
  const link=element('button',x.order,'order-link');
  link.type='button';
  link.title=tr('Xem kết quả đối soát');
  link.onclick=()=>open(r);
  const badge=element('span',resultLabel(x),'variance-label '+resultTone(x));
  appendRow(body,[link,r.productName,x.usedG,x.targetG,resultText(x),x.remainingG,badge]);
}

export function appendBox(body,box,info,remove){
  const button=element('button',tr('Xóa hộp'),'order-link');
  button.type='button';
  button.disabled=info?.state!=='empty';
  button.title=button.disabled?tr('Chỉ có thể xóa hộp rỗng.'):tr('Xóa hộp')+' · '+box.boxName;
  button.onclick=()=>remove(box);
  appendRow(body,[box.boxName,box.epc,box.tareG,boxStatus(info),new Date(box.time).toLocaleString(locale()),button]);
}

export function renderTags(epcs,directory,broken){
  const body=byId('scanRows');
  const summary=byId('scanSummary');
  body.replaceChildren();
  const audit=compareTags(epcs,directory);
  byId('scanAudit').hidden=broken;
  for(const key of ['Expected','Matched','Missing','Extra','Unknown']){
    byId('scan'+key).textContent=broken?'—':audit[key.toLowerCase()].toLocaleString(locale());
  }
  for(const {epc,info,status} of audit.rows){
    const item=info?.item??info?.bill?.items[0];
    const tone=status==='Khớp'?'exact':status==='Thẻ lạ'?'over':'pending';
    const badge=broken?'—':element('span',tr(status),'variance-label '+tone);
    appendRow(body,[info?.box?.boxName??item?.boxName,item?.productName,item?.materialCode,item?.colorCode,item?.batch,
      broken?'—':boxStatus(info),badge,epc]);
  }
  byId('scanCount').textContent=epcs.size.toLocaleString(locale());
  byId('scanUnit').textContent=tr(epcs.size===1?'thẻ nhận dạng được':'thẻ nhận dạng');
  byId('scanEmpty').hidden=!!epcs.size;
  summary.textContent=broken?tr('Không đọc được dữ liệu kho'):
    tr('Đối chiếu với các hộp trong kho. Quét lại khi thay đổi vùng đọc.');
}

export function matchesRecord(r,q){
  return [r.epc,r.batch,r.productName,r.materialCode,r.boxName,r.colorCode,r.result?.order]
    .some(v=>String(v??'').toLocaleLowerCase('vi-VN').includes(q));
}

const byId=id=>document.getElementById(id);
export function describeDifference(item,gross){
  const delta=issueDifference(item,gross);
  const warn=!!delta?.difference;
  byId('issueCheck').hidden=!warn;
  const confirm=byId('acceptDifference');
  confirm.required=warn;
  confirm.checked=false;
  byId('issueDifference').textContent=warn?join([
    tr('Tồn đã lưu')+' '+grams(delta.expected),tr('Tịnh thực tế')+' '+grams(delta.actual),
    tr('Lệch trước cấp')+' '+signed(delta.difference)+' g'+
      (delta.percent===null?'':' ('+signed(delta.percent)+'%)')
  ]):'';
}

const pageSize=10;
function movementPage(events,start){
  const body=byId('movementRows');
  body.replaceChildren();
  for(const e of events.slice(start,start+pageSize)){
    const r=e.record;
    const type=element('span',tr(e.type),'variance-label '+(e.delta<0?'under':'exact'));
    const change=element('span',signed(e.delta));
    if(r.manualId)change.append(element('small',grams(r.weight-r.tareG),'movement-diff'));
    if(e.difference){
      change.append(element('small',tr('Lệch trước cấp')+' '+signed(e.difference)+' g','movement-diff'));
    }
    appendRow(body,[new Date(e.time).toLocaleString(locale()),type,r.boxName,r.productName,
      e.order,e.before,change,e.after,r.batch,r.epc]);
  }
  byId('movementPages').hidden=events.length<=pageSize;
  byId('movementRange').textContent=(start+1)+'–'+Math.min(start+pageSize,events.length)+' / '+events.length;
  const prev=byId('movementPrev'),next=byId('movementNext');
  prev.disabled=start===0;
  next.disabled=start+pageSize>=events.length;
  prev.onclick=()=>movementPage(events,start-pageSize);
  next.onclick=()=>movementPage(events,start+pageSize);
}

let lastLedger,report;
export function renderReport(ledger,q){
  if(ledger!==lastLedger){
    report=stockReport(ledger);
    lastLedger=ledger;
  }
  const {groups,total,events,unknown}=report;
  for(const key of ['received','issued','used'])byId(key+'Mass').textContent=massLabel(total[key]);
  const adjusted=events.some(e=>e.difference);
  byId('adjustHead').hidden=!adjusted;
  const notes=[];
  if(unknown)notes.push(tr('Chỉ tính hộp có bì'));
  if(adjusted)notes.push(tr('Lệch trước cấp bằng tịnh thực tế trừ tồn đã lưu. Tiêu hao chỉ tính từ lúc cấp đến lúc trả.'));
  byId('balanceNote').hidden=!notes.length;
  byId('balanceNote').textContent=join(notes);
  const values=g=>[g.received,g.issued,g.used,...(adjusted?[signed(g.adjustment)]:[]),g.available];
  for(const g of groups){
    const link=element('button',g.name,'order-link');
    link.type='button';
    link.title=tr('Xem chi tiết vật tư');
    link.onclick=()=>{
      const input=byId('stockSearch');
      input.value=g.code||g.name;
      input.dispatchEvent(new Event('input'));
      input.focus();
      input.scrollIntoView({block:'center'});
    };
    appendRow(byId('balanceRows'),[link,g.code,...values(g)]);
  }
  if(groups.length)appendRow(byId('balanceTotal'),[tr('Tổng cộng'),' ',...values(total)]);
  byId('noBalance').hidden=!!groups.length;
  const shown=events.filter(e=>matchesRecord(e.record,q)||e.order?.toLocaleLowerCase('vi-VN').includes(q));
  byId('noMovements').hidden=!!shown.length;
  byId('noMovements').textContent=tr(q?'Không có kết quả phù hợp':'Chưa có giao dịch nhập kho.');
  movementPage(shown,0);
}
