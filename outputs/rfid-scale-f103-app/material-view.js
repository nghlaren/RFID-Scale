import {tr,locale} from './i18n.js';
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
  if(reading.weightSource==='oled'){
    const diff=Math.abs(reading.usbWeight-reading.weight)>2.5;
    const note=tr('Nhập theo OLED · Số đo USB gốc')+' '+grams(reading.usbWeight)+
      (diff?' · '+tr(reading.result?'OLED lệch hơn 2,5 g.':'OLED lệch hơn 2,5 g. Kiểm tra lại trước khi lưu.'):'');
    parent.append(element('p',note,'entry-note'+(diff?' weigh-warning':'')));
  }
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

export function appendStock(body,r,net){
  appendRow(body,[r.boxName,r.productName,r.materialCode,r.colorCode,r.batch,net??tr('Chưa có bì'),r.tareG,r.epc]);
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

export function appendBox(body,box,info){
  appendRow(body,[box.boxName,box.epc,box.tareG,boxStatus(info),new Date(box.time).toLocaleString(locale())]);
}

export function renderTags(epcs,directory,broken){
  const body=document.getElementById('scanRows');
  const summary=document.getElementById('scanSummary');
  body.replaceChildren();
  let known=0;
  for(const epc of epcs){
    const info=directory.get(epc);
    const item=info?.item??info?.bill?.items[0];
    if(info?.box || item)known++;
    appendRow(body,[info?.box?.boxName,item?.productName,item?.materialCode,item?.colorCode,item?.batch,
      broken?'—':boxStatus(info),epc]);
  }
  document.getElementById('scanCount').textContent=epcs.size.toLocaleString(locale());
  document.getElementById('scanUnit').textContent=tr(epcs.size===1?'thẻ nhận dạng được':'thẻ nhận dạng');
  document.getElementById('scanEmpty').hidden=!!epcs.size;
  summary.textContent=broken?tr('Không đọc được dữ liệu kho'):
    join([known+' '+tr('đã đăng ký'),(epcs.size-known)+' '+tr('chưa đăng ký')]);
}

export function matchesRecord(r,q){
  return [r.epc,r.batch,r.productName,r.materialCode,r.boxName,r.colorCode,r.result?.order]
    .some(v=>String(v??'').toLocaleLowerCase('vi-VN').includes(q));
}
