// F103 uptime survives TARE, but is lost on RESET. The browser cannot
// distinguish a reset from a different scale or loss of power. A saved
// interval is only a proposal until the operator confirms continuity.
export const WARM_MS=30*60*1000;
const cacheKey='rfid-scale-warm-v1';
export const duration=ms=>{
  const s=Math.max(0,Math.ceil(ms/1000));
  return Math.floor(s/60)+' phút '+s%60+' giây';
};
export function readWarmRecord(){
  try{return JSON.parse(localStorage.getItem(cacheKey));}catch{return null;}
}
export function saveWarmRecord(record){
  if(!record)return;
  try{localStorage.setItem(cacheKey,JSON.stringify(record));}catch{/* The current tab still retains the record. */}
}
export class WarmClock {
  constructor(record){
    this.saved=Number.isSafeInteger(record?.at)&&record.at>0&&Number.isFinite(record.age)&&
      record.age>0&&record.age<=WARM_MS?record:null;
    this.report={source:'board',age:0,events:[]};
    this.offset=0;
  }
  get remaining(){
    return this.report.source==='skip'?0:Math.max(0,WARM_MS-this.report.age);
  }
  get record(){
    return this.offer??this.saved;
  }
  observe(ms,t,now=Date.now()){
    const r=this.report;
    const reset=r.ms!=null&&ms<r.ms;
    if(reset||r.ms==null){
      if(reset){
        this.offset=0;r.source='board';
        r.events.push([t,'Bộ đếm F103 về đầu',ms]);
      }
      this.offer=this.saved&&this.saved.at<=now&&this.saved.age>ms?this.saved:null;
    }
    this.observedAt=now;
    r.ms=ms;
    r.age=Math.min(WARM_MS,ms+this.offset);
    if(ms>=WARM_MS)this.offer=null;
    if(!this.offer)this.saved={at:now,age:r.age};
  }
  choose(choice,t,now=Date.now()){
    const r=this.report;
    if(!this.remaining||r.ms==null)return false;
    if(choice==='resume'&&this.offer&&this.offer.at<=now){
      // Only credit the extra interval before this boot. Subsequent progress
      // follows the board counter, never accumulated browser timer callbacks.
      // Anchor the elapsed interval to the sample, not the later button click.
      const age=Math.min(WARM_MS,this.offer.age+this.observedAt-this.offer.at);
      this.offset=Math.max(0,age-r.ms);
      r.age=Math.min(WARM_MS,r.ms+this.offset);
      r.source='resume';
      r.events.push([t,'Xác nhận cùng cân, cấp nguồn liên tục',r.age]);
    }else if(choice==='skip'){
      r.events.push([t,'Người thử bỏ qua thời gian còn lại',this.remaining]);
      r.source='skip';
    }else if(choice==='restart'&&this.offer){
      r.events.push([t,'Chỉ tính từ lần khởi động mới',r.ms]);
    }else return false;
    this.offer=null;
    // Never turn a manual skip into 30 minutes of measured uptime.
    this.saved={at:now,age:r.age};
    return true;
  }
}
export function warmRows(d){
  const r=d.warm;
  if(!r)return [];
  const label={board:'Bộ đếm F103',resume:'Cộng thời gian đã xác nhận',skip:'Bỏ qua theo xác nhận'}[r.source];
  return [
    ['Cách tính ổn nhiệt',label,r.source==='skip'?'Chưa xác minh đủ 30 phút bằng bộ đếm.':'Mục tiêu 30 phút trước khi đo.'],
    ['F103 từ khi khởi động (s)',r.ms==null?null:r.ms/1000,'Bản tin cuối ở bước chuẩn bị'],
    ['Thời gian được tính (s)',r.age/1000,'Tối đa 1.800 s, không cộng phần bỏ qua.'],
    ...r.events.map(([t,event,ms])=>['Chuẩn bị · '+t/1000+' s',ms==null?null:ms/1000,event+(ms==null?'':' (giây)')])
  ];
}
