// GĐ3-00. Wire layout mirrors ScaleTrace. Direct comparisons are on float32
// results, never on the rounded OLED/5 Hz MID 1 values.
import {ALL,Chain,decodeExtra} from './compare-chain.js';
export const V1=16;
const supported=mask=>Number.isInteger(mask)&&((mask>=0&&mask<=7)||mask===V1||mask===ALL);
export const switches=['Bỏ trung bình 8 mẫu cho số đọc','Bỏ chờ ổn định 1 giây','Thu hẹp ngưỡng mở khóa P–P'];
export const maskName=m=>m===ALL?'V0 → V5 · cùng mẫu ADC':m===V1?'V1 · trung bình 3 số đọc V0 khi P–P nhỏ':switches.filter((_,i)=>m&(1<<i)).join(' + ')||'Giữ nguyên V0';
export const eventName=code=>({0:'',1:'Khóa',2:'Mở · lệch giá trị',4:'Mở · dao động',6:'Mở · cả hai'})[code];
export function traceCommand(token,mask,enable){
  if(!Number.isInteger(token)||token<=0||token>0xffffffff||!supported(mask))throw Error('Sai cấu hình GĐ3-00.');
  const a=Uint8Array.of(1,+enable,mask,0,0,0,0);
  new DataView(a.buffer).setUint32(3,token,true);
  return a;
}
export function decodeTrace(a){
  if(a.length!==(a[57]===ALL?96:64)||a[56]!==1||!supported(a[57])||a[58]>15||a[59]>7||a[63]||
     eventName(a[60])==null||eventName(a[61])==null)throw Error('Sai định dạng mẫu GĐ3-00. Kiểm tra phiên bản firmware.');
  const v=new DataView(a.buffer,a.byteOffset,a.byteLength);
  const u=i=>v.getUint32(i,true),f=i=>v.getFloat32(i,true);
  return {extra:a[57]===ALL?decodeExtra(v):undefined,token:u(0),ordinal:u(4),sample:u(8),ms:u(12),raw:v.getInt32(16,true),zero:v.getInt32(20,true),
    factor:f(24),mean:f(28),pp:f(32),lockValue:f(36),tare:u(40),revision:u(44),trialValue:f(48),
    trialLock:f(52),mask:a[57],flags:a[58],slot:a[59],event:a[60],trialEvent:a[61],calState:a[62]};
}
const F=Math.fround;
export const instant=x=>F(F(x.raw-x.zero)/x.factor);
const channel=()=>({locked:true,held:0,since:null});
// The first eight samples replace the unknown pre-session ring contents.
// Seed the lock anchor only once. Subsequent decisions use raw and ms only.
function advance(c,value,pp,ms,mask,allowed=true,wait=1000){
  let event=0;
  if(c.locked){
    if(Math.abs(F(value-c.held))>5)event|=2;
    if(mask&4?pp>=2.5:pp>7.5)event|=4;
    if(event){c.locked=false;c.since=null;}
  }else if(allowed&&pp<2.5){
    c.since??=ms;
    if((mask&2)||((ms-c.since)>>>0)>=wait){c.locked=true;c.held=value;event=1;}
  }else c.since=null;
  return {value,held:c.held,locked:c.locked,event};
}
// Mirrors filterV1 in scale_trace.c. Only calculated values enter the filter,
// not the reported means. V0 and the old 0..7 ablations remain unchanged.
class FilterV1 {
  history=[];
  next(mean,pp){
    if(pp>=2.5){this.history.length=0;return mean;}
    const h=this.history;
    h.push(mean);
    if(h.length<3)return mean;
    const value=F(F(F(h[0]+h[1])+h[2])/3);
    h.shift();
    return value;
  }
}
export class Replay {
  constructor(mask){
    if(!supported(mask))throw Error('Cấu hình thử chưa được hỗ trợ.');
    this.mask=mask;
    if(mask===V1||mask===ALL)this.filter=new FilterV1();
    if(mask===ALL)this.chain=new Chain();
    this.ring=new Float32Array(8);
    this.a=channel();this.b=channel();this.n=0;
  }
  push(x){
    const g=instant(x);
    this.ring[x.slot]=g;
    if(++this.n<=8){
      this.a.held=this.b.held=x.lockValue;
      this.chain?.seed(x.lockValue);
      return null;
    }
    // Match the F103's accumulation in physical slot order.
    const mean=F(this.ring.reduce((a,b)=>F(a+b),0)/8);
    const pp=F(Math.max(...this.ring)-Math.min(...this.ring));
    const a=advance(this.a,mean,pp,x.ms,0);
    const value=this.filter?this.filter.next(mean,pp):this.mask&1?g:mean;
    const b=advance(this.b,value,pp,x.ms,this.mask);
    const check=(name,v,y,hold,flag,event)=>{
      if(v.value!==y)return name+' · số đọc';
      if(v.locked!==!!flag)return name+' · trạng thái khóa';
      if(v.held!==hold)return name+' · giá trị lưu khi khóa';
      if(v.event!==event)return name+' · nguyên nhân chuyển trạng thái';
      return '';
    };
    const extra=this.chain?.step(x,value,g,pp,advance);
    let fault=pp!==x.pp?'P–P':check('V0',a,x.mean,x.lockValue,x.flags&4,x.event)||
      (this.mask===x.mask?check('nhánh thử',b,x.trialValue,x.trialLock,x.flags&8,x.trialEvent):'');
    if(!fault&&extra&&x.mask===ALL){
      const key=Object.keys(extra).find(k=>extra[k]!==x.extra?.[k]);
      if(key)fault='V2–V5 · '+key;
    }
    return {a,b,pp,fault,extra};
  }
}
export function faultReason(x,prev,mask){
  if(mask===ALL&&!x.extra)return 'Thiếu kết quả V2–V5.';
  if(x.mask!==mask)return 'Cấu hình nhánh thử đã đổi.';
  if(![x.factor,x.mean,x.pp,x.lockValue,x.trialValue,x.trialLock].every(Number.isFinite)||
    !x.factor||x.pp<0||x.raw<=-8388608||x.raw>=8388607)return 'ADC bão hòa hoặc dữ liệu không hợp lệ.';
  if((x.flags&3)!==1||x.calState!==0)return 'Cửa sổ chưa đủ mẫu hoặc đang TARE/CAL.';
  if(x.ordinal!==(prev?prev.ordinal+1:1)||prev&&x.sample!==((prev.sample+1)>>>0))
    return 'Đứt chuỗi ADC. Kiểm tra USB, mất hoặc lặp mẫu.';
  if(prev){
    const dt=(x.ms-prev.ms)>>>0;
    if(!dt||dt>300)return 'Khoảng cách mẫu bất thường hoặc F103 khởi động lại.';
    if(x.token!==prev.token||x.slot!==(prev.slot+1)%8)return 'Phiên hoặc vị trí cửa sổ ADC đã đổi.';
    if(x.tare!==prev.tare||x.revision!==prev.revision||x.factor!==prev.factor||x.zero!==prev.zero)
      return 'Nền, TARE hoặc hệ số đã thay đổi.';
  }
  if(x.ordinal<=8&&(!(x.flags&4)||Math.abs(x.mean)>100||Math.abs(instant(x))>100||
     (prev&&prev.lockValue!==x.lockValue)))return 'Cần mâm trống và cờ ổn định trong 8 mẫu đầu.';
  return '';
}
export function replayTrace(d,mask=d.info.mask){
  const engine=new Replay(mask),original=mask===d.info.mask?null:new Replay(d.info.mask);
  const rows=[];
  let prev,error='',verified=0;
  for(const x of d.frames){
    let fault=error?'Sau lỗi':faultReason(x,prev,d.info.mask);
    const result=fault?null:engine.push(x);
    if(!fault)fault=original?.push(x)?.fault||result?.fault||'';
    if(fault&&!error)error='Mẫu '+x.sample+' · '+fault;
    if(result&&!fault)verified++;
    rows.push({x,result,fault});
    prev=x;
  }
  return {rows,error,verified};
}
function spread(v){
  const mean=v.reduce((s,x)=>s+x,0)/v.length;
  return {mean,pp:Math.max(...v)-Math.min(...v),
    sd:Math.sqrt(v.reduce((s,x)=>s+(x-mean)**2,0)/(v.length-1))};
}
// V0 and B always use identical sample boundaries, including when B locks sooner.
export function compareSteps(d,replay){
  return d.results.filter(r=>r.state==='pass').map(r=>{
    const segment=replay.rows.slice(d.results[r.step-2]?.last??0,r.last).filter(q=>q.result&&!q.fault);
    const rows=segment.filter(q=>q.x.ordinal>=r.first);
    const tail=rows.filter(q=>((r.endMs-q.x.ms)>>>0)<5000);
    const quiet=rows.filter(q=>((q.x.ms-r.beginMs)>>>0)>=1000);
    const metrics=key=>{
      const first=rows.find(q=>q.result[key].locked);
      // First differences over the hold, without the initial second. Convert
      // back to ADC-equivalent counts, not an accuracy estimate using K.
      const delta=quiet.slice(1).map((q,i)=>(q.result[key].value-quiet[i].result[key].value)*q.x.factor);
      return {...spread(tail.map(q=>q.result[key].value)),
        jitter:delta.length>=2?spread(delta).sd:null,
        during:rows.filter(q=>q.result[key].event&6).length,
        locked:r.step===1?0:first?((first.x.ms-r.beginMs)>>>0):null,
        releases:segment.filter(q=>q.result[key].event&6).length};
    };
    if(tail.length<2)return null;
    return {r,a:metrics('a'),b:metrics('b'),raw:spread(tail.map(q=>q.x.raw)),
      diff:segment.filter(q=>q.result.a.locked!==q.result.b.locked).length};
  }).filter(Boolean);
}
export function filterSummary(rows){
  if(!rows.length||rows.some(r=>r.a.jitter==null||r.b.jitter==null))return null;
  const middle=key=>{
    const sorted=rows.map(r=>r[key].jitter).sort((a,b)=>a-b);
    return (sorted[Math.floor((rows.length-1)/2)]+sorted[Math.floor(rows.length/2)])/2;
  };
  const a=middle('a'),b=middle('b');
  const hold=key=>rows.reduce((n,r)=>n+r[key].during,0);
  const late=rows.filter(r=>r.a.locked!=null&&(r.b.locked==null||r.b.locked>r.a.locked)).length;
  const extra=rows.filter(r=>r.b.during>r.a.during).length;
  const missing=rows.some(r=>r.a.locked==null||r.b.locked==null);
  const change=a>0?(1-b/a)*100:null;
  return {a,b,change,late,extra,holdA:hold('a'),holdB:hold('b'),
    better:rows.filter(r=>r.b.jitter<r.a.jitter).length,
    message:change==null?'V0 không dao động, chưa tính tỷ lệ.':
      missing?'Có bước chưa khóa, cần xem lại.':
      late||extra?'Có bước khóa muộn hơn hoặc mở thêm, cần xem lại.':
      change>0?'Dao động ngắn giảm. Cần kiểm chứng trên phiên độc lập.':'Chưa thấy giảm dao động ngắn.'};
}
