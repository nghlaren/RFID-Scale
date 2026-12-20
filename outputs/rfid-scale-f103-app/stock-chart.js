import {masterbatchSamples} from './materials.js';
import {tr,locale,isEnglish} from './i18n.js';
const COLORS=['#5148ed','#119c87','#e8aa32','#3f8dcc','#d66f89','#8c939f'];
const number=value=>value.toLocaleString(locale(),{maximumFractionDigits:2});
const percent=value=>value<0.1?(isEnglish()?'<0.1%':'<0,1%'):value.toLocaleString(locale(),{maximumFractionDigits:1})+'%';

// Accept only the current stock index, never inbound history (which includes exports).
export function stockComposition(rows){
 const grouped=new Map();
 for(const row of rows){
  if(!Number.isFinite(row.weight)||row.weight<=0)continue;
  const name=String(row.productName||tr('Chưa đặt tên')).trim().normalize('NFC')||tr('Chưa đặt tên');
  const key=name.toLocaleLowerCase('vi-VN'),item=grouped.get(key)||{name,weight:0};
  item.weight+=row.weight;grouped.set(key,item);
 }
 const products=[...grouped.values()].sort((a,b)=>b.weight-a.weight||a.name.localeCompare(b.name,'vi'));
 const total=products.reduce((sum,item)=>sum+item.weight,0);
 const segments=products.length>6?[...products.slice(0,5),{name:`${tr('Khác')} (${products.length-5})`,weight:products.slice(5).reduce((sum,item)=>sum+item.weight,0),members:products.slice(5).map(item=>item.name)}]:products;
 // Keep the two material colours stable when the stock ranking changes.
 const samples=new Map(masterbatchSamples.map(s=>[s.productName.toLowerCase(),s.color]));
 const fixed=segments.map(item=>samples.get(item.name.toLowerCase()));
 const palette=COLORS.filter(color=>!fixed.includes(color));
 return {total,productCount:products.length,segments:segments.map((item,i)=>({
   ...item,share:item.weight/total,color:fixed[i]??palette.shift()
 }))};
}

export function renderStockComposition(rows){
 const {total,productCount,segments}=stockComposition(rows);
 const chart=document.getElementById('stockPie'),legend=document.getElementById('stockPieLegend');
 chart.replaceChildren();legend.replaceChildren();
 document.getElementById('stockPieEmpty').hidden=total>0;
 document.getElementById('stockPieBody').hidden=!total;
 document.getElementById('stockPieCount').textContent=total?(isEnglish()?productCount+(productCount===1?' material':' materials'):`${productCount} loại vật tư`):'';
 if(!total){chart.setAttribute('aria-label',tr('Chưa có dữ liệu biểu đồ'));document.getElementById('stockPieTotal').textContent='';document.getElementById('stockPieUnit').textContent='';return;}
 document.getElementById('stockPieTotal').textContent=number(total>=1000?total/1000:total);
 document.getElementById('stockPieUnit').textContent=total>=1000?tr('kg tồn kho'):tr('g tồn kho');
 chart.setAttribute('aria-label',isEnglish()?`Stock weight by material, ${number(total)} g in total. See legend for details.`:`Tỷ trọng khối lượng tồn kho: ${productCount} loại vật tư, tổng ${number(total)} g. Chi tiết trong chú thích bên cạnh.`);
 let offset=0;
 for(const item of segments){
  const arc=document.createElementNS('http://www.w3.org/2000/svg','circle');
  for(const [key,value] of Object.entries({cx:100,cy:100,r:76,fill:'none',stroke:item.color,'stroke-width':30,pathLength:100,'stroke-dasharray':`${item.share*100} ${100-item.share*100}`,'stroke-dashoffset':-offset,transform:'rotate(-90 100 100)'}))arc.setAttribute(key,value);
  offset+=item.share*100;
  const title=document.createElementNS('http://www.w3.org/2000/svg','title');
  title.textContent=`${item.name}: ${number(item.weight)} g (${percent(item.share*100)})`;arc.append(title);chart.append(arc);
  const li=document.createElement('li'),dot=document.createElement('span'),name=document.createElement('span'),amount=document.createElement('span'),ratio=document.createElement('strong');
  dot.className='pie-dot';dot.style.backgroundColor=item.color;dot.setAttribute('aria-hidden','true');
  name.className='pie-name';name.textContent=item.name;name.title=item.members?.join(', ')||item.name;
  amount.className='pie-amount';amount.textContent=number(item.weight)+' g';
  ratio.className='pie-ratio';ratio.textContent=percent(item.share*100);
  li.append(dot,name,ratio,amount);legend.append(li);
 }
}
