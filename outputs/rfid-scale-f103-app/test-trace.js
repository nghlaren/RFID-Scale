import {ALL} from './compare-chain.js';
import {makePlan} from './test-plans.js';
import {V1,Replay,instant,maskName,faultReason,replayTrace} from './trace-v0.js';

export class TraceRun {
  constructor(demo,info,start,plan='gd3_00'){
    this.steps=makePlan(plan);
    const mask=plan==='gd3_all'?ALL:plan==='gd3_01'?V1:(info.mask??0);
    this.data={id:(demo?'MP-':'RS-')+start.toISOString().replace(/\D/g,'').slice(0,17),
      plan,demo,info:{...info,mask},start:start.toISOString(),total:this.steps.length,
      status:'running',elapsed:0,index:0,results:[],frames:[],tags:[],diagnostic:{trace:1}};
    this.replay=new Replay(mask);
    this.next(0);
  }
  get active(){return this.data.status==='running';}
  get step(){return this.steps[this.data.index];}
  next(t){
    this.ctx={start:t,confirmed:!this.data.index};
    this.data.current=this.step?.title;
    this.progress=0;
    this.message=this.data.index?'Chờ thao tác tiếp theo.':'Đang mở luồng ADC gốc từ F103…';
  }
  // MID 1 must never be substituted for MID 4, even on legacy firmware.
  frame(){}
  tag(epc,ant,t){if(this.active)this.data.tags.push([this.data.index+1,t,epc,ant]);}
  stop(t,reason='Đã dừng. Giữ lại chuỗi ADC để kiểm tra.',status='stopped'){
    if(!this.active)return;
    Object.assign(this.data,{status,reason,elapsed:t});
  }
  tick(t){
    if(!this.active)return;
    this.data.elapsed=t;
    if(this.at==null&&t>3500)this.stop(t,this.data.info.mask===ALL?'Chưa nhận V0–V5. Kiểm tra kết nối và firmware GĐ3-ALL.':this.data.info.mask===V1?'Chưa nhận V1. Kiểm tra USB và firmware GĐ3-01. Không dùng bản GĐ3-00 để thu V1.':'Không nhận được MID 4. Kiểm tra USB và nạp firmware GĐ3-00 hoặc mới hơn.');
    else if(this.at!=null&&t-this.at>1200)this.stop(t,'Mất luồng mẫu F103. Giữ lại dữ liệu đến mẫu cuối.');
    else if(t>1800000)this.stop(t,'Đã đạt giới hạn ghi 30 phút của phiên chẩn đoán.');
  }
  near(x){
    // Coarse placement guard only. Never score accuracy with the installed K.
    if(this.data.plan==='gd3_all'){
      const approx=(x.raw-x.zero)*Math.sign(x.factor)*8600/2048213;
      return Math.abs(approx-this.step.g)<(this.step.g>3600?85:45);
    }
    return Math.abs(instant(x)-this.step.g)<=Math.max(100,this.step.g*.16);
  }
  confirm(t){
    if(!this.active||this.ctx.confirmed)return false;
    if(!this.prev||t-this.at>500||!this.near(this.prev)){
      this.message='Chưa nhận đúng mức tải. Kiểm tra số quả và bấm lại khi thả tay.';
      return false;
    }
    this.ctx.confirmed=true;this.ctx.confirmedAt=t;
    return true;
  }
  trace(x,t){
    if(!this.active)return;
    const d=this.data,c=this.ctx,s=this.step;
    x.step=d.index+1;x.t=t;x.hold=0;
    d.frames.push(x);d.elapsed=t;this.at=t;
    this.last={valid:1,raw:x.raw,ms:x.ms,weight_g:x.mean,stable:+!!(x.flags&4)};
    const error=faultReason(x,this.prev,d.info.mask);
    if(error)return this.stop(t,'Mẫu '+x.sample+' · '+error,'fail');
    if(!this.prev){
      d.k0=Math.round(x.factor*1000);
      d.info.firstMs=x.ms;
    }
    const pair=this.replay.push(x);
    if(pair?.fault)return this.stop(t,'Phát lại khác '+pair.fault+' ở mẫu '+x.sample+'. Giữ file để kiểm tra.','fail');
    this.prev=x;
    this.compare=pair?.extra;
    if(!c.confirmed){
      this.message=this.near(x)?'Đã nhận mức tải. Bấm “Đã thả tay” khi tay rời mâm.':'Chờ đúng mức '+s.g/1000+' kg.';
      return;
    }
    if(!this.near(x)){
      if(!d.index)return this.stop(t,'Mâm chưa trống khi ghi nền. Dỡ hết tải và bắt đầu lại.');
      this.ctx={start:c.start,confirmed:false};this.progress=0;
      this.message='Tải thay đổi trong lúc ghi. Đặt lại đúng mức rồi bấm “Đã thả tay”.';
      return;
    }
    if(c.first==null){c.first=x.ordinal;c.beginMs=x.ms;}
    x.hold=c.first;
    const dt=(x.ms-c.beginMs)>>>0;
    this.progress=Math.min(1,dt/s.duration);
    this.message='Giữ yên · còn '+Math.ceil((s.duration-dt)/1000)+' giây · '+d.frames.length+' mẫu ADC';
    if(dt<s.duration)return;
    const n=x.ordinal-c.first+1;
    d.results.push({step:x.step,title:s.title,g:s.g,state:'pass',first:c.first,last:x.ordinal,
      start:c.start,confirmedAt:c.confirmedAt,beginMs:c.beginMs,endMs:x.ms,end:t,n,
      note:n+' mẫu · '+(dt/1000).toFixed(2)+' s · khớp phát lại'});
    if(++d.index===d.total){
      d.status='pass';d.reason=d.demo?'Hoàn tất '+d.total+' bước mô phỏng. Chưa đo trên cân thật.':
        'Đủ '+d.total+' bước. Phát lại khớp F103. Chỉ xét thu dữ liệu, chưa xác nhận độ chính xác.';
    }else this.next(t);
  }
}

export function traceSummary(d,compact){
  const first=d.frames[0],last=d.frames.at(-1);
  const dt=last?((last.ms-first.ms)>>>0):0;
  const {error,verified}=replayTrace(d);
  const rows=[
    ['Tần số ghi (Hz)',dt?(d.frames.length-1)*1000/dt:null,'Tính theo thời gian F103'],
    ['Mẫu đối chiếu',verified,error||'Loại 8 mẫu khởi tạo cửa sổ'],
    [d.demo?'Nhánh mô phỏng':'Nhánh thử trên F103',d.info.mask,maskName(d.info.mask)]
  ];
  if(d.info.mask===ALL)return rows;
  if(!compact)rows.push(
    ['Giao thức','MID 4 · v1','Dữ liệu từng lần đọc HX711. Không nội suy khi thiếu mẫu.'],
    ['V0','Đối chứng','Trung bình 8 mẫu, P–P < 2,5 g trong 1 s. Mở khi lệch > 5 g hoặc P–P > 7,5 g.'],
    ['Nền (ADC)',first?.zero,'Nền đang dùng. Không bù trôi tự động, không đổi K.'],
    ['Hệ số',first?.factor,'K của F103 phục vụ phát lại. Số g chỉ dùng đối chiếu.'],
    ['Kết luận','Tính toàn vẹn','Không xác nhận sai số cân, độ lặp hay thời gian từ lúc đặt vật.'],
    ['Mốc giữ','F103 (ms)','Mẫu đầu tiên sau xác nhận. Mốc 0 nếu đã khóa khi bắt đầu giữ.'],
    ['Độ phân tán','5 giây cuối','Độ lệch chuẩn mẫu và đỉnh–đỉnh tính trên số đọc trước làm tròn.'],
    ['Mở và khác cờ','Cả bước','Tính cả lúc đổi tải trước khi xác nhận. SD và P–P chỉ xét 5 giây cuối.'],
    ['Nhánh B','Chỉ chẩn đoán','Chênh trạng thái giữa V0 và B là kết quả thử, không phải lỗi phát lại.'],
    ['Mốc trong dữ liệu','Số thứ tự','Cột Lượt giữ là thứ tự mẫu đầu đợt giữ. 0 khi chờ. Chỉ xét đợt hoàn tất.']);
  return rows;
}

// Virtual ADC for an isolated walkthrough. Real C parity is tested separately.
export function practiceTrace(sim){
  const r=sim.run,s=r.step,mask=r.data.info.mask;
  // Pause virtual time after detecting the new level until the user marks release.
  if(!r.ctx.confirmed&&r.prev?.step===r.data.index+1)return;
  sim.shadow??=new Replay(mask);
  const ordinal=r.data.frames.length+1;
  sim.t=Math.round(ordinal*1000/12);
  const raw=-118000-(mask===ALL?238:240)*s.g+Math.round(48*Math.sin(ordinal*.73));
  const x={token:1,ordinal,sample:ordinal,ms:1800000+sim.t,raw,zero:-118000,factor:-240,mean:0,
    pp:.4,lockValue:0,tare:0,revision:0,trialValue:0,trialLock:0,mask,flags:13,slot:(ordinal-1)%8,
    event:0,trialEvent:0,calState:0};
  const q=sim.shadow.push(x);
  if(q)Object.assign(x,{mean:q.a.value,pp:q.pp,lockValue:q.a.held,trialValue:q.b.value,trialLock:q.b.held,
    flags:1+4*q.a.locked+8*q.b.locked,event:q.a.event,trialEvent:q.b.event});
  if(mask===ALL)x.extra=q?.extra??{correction:0,v2:0,v3:0,v4:0,v5:0,trend:0,locks:7,event2:0,event3:0,event4:0,down:0,tracking:0,outside:0};
  r.trace(x,sim.t);
}
