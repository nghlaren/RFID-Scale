import {TraceRun,traceSummary} from './test-trace.js';
import {WarmClock,WARM_MS,duration as warmDuration} from './test-warmup.js';
import {WeighSession,SCALE_TTL} from './core.js';
import {addStock,dispatchStock,stockIndex} from './warehouse.js';
import {calibrationErrors} from './calibration.js';
import {isTrace,makePlan,positions,needsRF,isDiagnostic} from './test-plans.js';
import {phaseTwo,observeSurvey,observeCold,finishSurvey,surveySummary} from './test-phase2.js';
import {observeCenter,centerSummary,centerConclusion} from './test-center.js';
import {observeDiagnostic,diagnosticSummary} from './test-diagnostics.js';

const round=n=>Math.round(n*1000)/1000;
export const fmt=n=>n==null?'—':n.toLocaleString('vi-VN',{maximumFractionDigits:3});
export const stats=values=>{
  if(!values.length)return {};
  const mean=values.reduce((a,b)=>a+b,0)/values.length;
  return {mean:round(mean),range:round(Math.max(...values)-Math.min(...values)),
    sd:values.length>1?round(Math.sqrt(values.reduce((sum,w)=>sum+(w-mean)**2,0)/(values.length-1))):null};
};
export const isCal=s=>['zero','span','save'].includes(s?.kind);
export const statusText={recorded:'Đã ghi',running:'Đang đo',stopped:'Chưa hoàn tất',fail:'Không đạt',pass:'Đạt'};
export function verdict(d){
  if(d.results.some(r=>r.state==='fail'))return 'fail';
  return d.status;
}
export function summary(d,compact=false){
  if(isTrace(d.plan))return traceSummary(d,compact);
  if(phaseTwo(d.plan))return surveySummary(d,compact);
  if(d.plan==='gd2_01')return centerSummary(d,compact);
  if(d.diagnostic)return diagnosticSummary(d,compact);
  const lines=[], rows=d.results.filter(r=>r.state!=='stopped');
  const mass=rows.filter(r=>r.kind==='mass');
  const max=(arr,key)=>Math.max(...arr.map(r=>Math.abs(r[key])));
  if(mass.length)lines.push(['Sai số tuyệt đối lớn nhất (g)',max(mass,'error'),'Các mốc kiểm chứng đã đo']);
  const hysteresis=mass.filter(r=>r.h!=null);
  if(hysteresis.length)lines.push(['Độ trễ lớn nhất (g)',max(hysteresis,'h'),'Cùng mốc, cùng vòng']);
  if(d.points)for(const [g,sec,w,delta] of d.points)lines.push([(g?'Giữ tải':'Sau dỡ')+' · '+sec+' s',w,'g · Δ = '+fmt(delta)+' g']);
  if(d.recovery!=null)lines.push(['Hồi zero (s)',d.recovery,'Bắt đầu khoảng liên tục 10 giây trong ±2,5 g']);
  if(d.z0!=null)lines.push(['Zero nền (g)',d.z0,'Trung bình 10 giây cuối']);
  for(const h of rows.filter(r=>r.kind==='hold'&&r.g))lines.push(['Độ trôi lớn nhất (g)',h.maxDrift,'So với chỉ thị đầu']);
  const corners=rows.filter(r=>r.kind==='corner'&&r.delta!=null);
  if(corners.length)lines.push(['Lệch tâm lớn nhất (g)',max(corners,'delta'),'Giới hạn 5 g']);
  const times=mass.map(r=>r.lock).filter(x=>x!=null);
  if(times.length){
    lines.push(['Thời gian khóa OLED tối đa (s)',Math.max(...times),times.length+' lượt thấy chuyển trạng thái'],
      ['Khóa OLED ≤ 3 giây',times.filter(x=>x<=3).length,'Số lượt đạt theo mốc báo cáo 14/12'],
      ['Khóa OLED ≤ 2 giây',times.filter(x=>x<=2).length,'Mốc tham khảo riêng, không phải thời gian tính từ lúc thả tay']);
  }
  if(d.plan==='repeat')for(const g of [1000,3000,5000]){
    const v=mass.filter(r=>r.g===g).map(r=>r.w);
    if(v.length){const s=stats(v);lines.push([g+' g · trung bình (g)',s.mean,v.length+'/10 lượt'],[g+' g · độ lệch chuẩn (g)',s.sd,'Độ lệch chuẩn mẫu'],[g+' g · khoảng biến thiên (g)',s.range,'Lớn nhất trừ nhỏ nhất']);}
  }
  const grid=rows.filter(r=>r.kind==='grid');
  if(grid.length)for(const pos of [null,...new Set(grid.map(r=>r.pos))]){
    const a=grid.filter(r=>pos==null||r.pos===pos),n=a.filter(r=>r.state==='pass').length;
    const times=a.map(r=>r.secondA).filter(Number.isFinite).sort((x,y)=>x-y);
    const quantile=p=>{
      const index=(times.length-1)*p,lo=Math.floor(index);
      return round(times[lo]+(times[Math.ceil(index)]-times[lo])*(index-lo));
    };
    const timing=times.length?' · Báo A lần 2, trung vị '+quantile(.5)+' ms, P95 '+quantile(.95)+' ms':'';
    if(a.length)lines.push(['Đúng riêng (%) · '+(pos??'chung'),round(n*100/a.length),n+'/'+a.length+' · Bỏ sót '+a.filter(r=>r.firstA==null).length+' · Có lạ '+a.filter(r=>r.foreign).length+timing]);
  }
  if(d.bill)lines.push(['Phiếu thử',rows.filter(r=>r.kind==='pair'&&r.state==='pass').length,'Mỗi phiếu thử nhập 1, xuất 1, tồn 0.']);
  for(const r of rows.filter(r=>r.kind==='rfWindow'&&r.scan==='C')){
    const a=rows.find(b=>b.g===r.g&&b.round===r.round&&b.scan==='A');
    if(a?.mean!=null&&r.mean!=null)lines.push(['Nhiễu '+r.g+' g · vòng '+r.round,round(r.mean-a.mean),'Trung bình quét thẻ trừ trung bình dừng quét (g)']);
  }
  return lines;
}

// Only the private gate and an ephemeral ledger are used, never production storage.
function checkStock(d,w){
  const mode='test',epc=d.A,id=d.id,time=d.start;
  const record={id,epc,mode,time,weight:w,productName:'THU',batch:id};
  const incoming=addStock({version:2,revision:0,records:[],shipments:[]},record);
  if(stockIndex(incoming,mode).size!==1)throw Error('Sai tồn kho sau nhập');
  const number='THU-'+id+'-'+(d.index+1);
  const out=dispatchStock(incoming,{epc,recordId:id,mode,id:number,number,time});
  if(stockIndex(out,mode).size||out.shipments.length!==1||out.shipments[0].items.length!==1||
    out.shipments[0].items[0].epc!==epc||out.shipments[0].items[0].weight!==w)throw Error('Sai phiếu hoặc tồn kho sau xuất');
  return number;
}

export function canResumeRest(d){
  return !d.demo&&['zone','corner','reverse'].includes(d.plan)&&d.status==='stopped'&&
    d.reason?.startsWith('Chưa thấy mâm trống.')&&d.results.length===d.index+1&&
    d.results.at(-1)?.kind==='rest'&&d.results.at(-1).state==='stopped';
}

export class TestRun {
  static resumeRest(saved,x,k){
    if(!canResumeRest(saved))throw Error('Phiên này không thể tiếp tục.');
    const r=new TestRun(saved.plan,false,saved.info);
    const last=saved.frames.at(-1);
    if(!last||last[0]!==saved.index+1||r.steps[saved.index]?.kind!=='rest'||r.steps.length!==saved.total)
      throw Error('Bản lưu thiếu dữ liệu hoặc quy trình đã thay đổi.');
    if(!x||!x.valid||!x.tare_done||x.status!==0||!x.stable||!Number.isFinite(x.weight_g)||
      Math.abs(x.weight_g)>100||!Number.isInteger(x.raw)||Math.abs(x.raw-saved.diagnostic.origin)>saved.diagnostic.full*.025)
      throw Error('Dỡ hết tải, đợi mâm trống ổn định rồi thử lại. Không nhấn TARE.');
    if(!(x.ms>last[2])||!(x.sample>last[3])||x.tare_seq!==saved.seq||x.cal_revision!==saved.rev||
       k?.revision!==saved.rev||k?.factor_milli!==saved.k0)
      throw Error('Bộ đếm, TARE hoặc hệ số K không khớp. Hãy đo phiên mới.');
    const gap=x.ms-last[2],elapsed=saved.elapsed+gap;
    const d=structuredClone(saved);
    d.results.pop();
    (d.resumptions??=[]).push({id:saved.id,step:d.index+1,gap});
    Object.assign(d,{id:r.data.id,status:'running',reason:'',elapsed});
    r.data=d;r.next(elapsed);r.at=elapsed;r.last=x;
    return r;
  }
  constructor(plan,demo,info={},start=new Date(),priorWarm=null){
    if(isTrace(plan))return new TraceRun(demo,info,start,plan);
    this.steps=makePlan(plan,info);
    this.data={id:(demo?'MP-':'RS-')+start.toISOString().replace(/\D/g,'').slice(0,17),start:start.toISOString(),demo,plan,info,
      status:'running',total:this.steps.length,results:[],frames:[],tags:[],index:0,elapsed:0};
    if(isDiagnostic(plan))this.data.diagnostic={
      points:[],absolute:!phaseTwo(plan)&&plan!=='gd2_01'&&plan!=='drift3'&&info.absolute===true,
      rounds:this.steps.filter(s=>s.kind==='centerLoad'||(s.last&&s.kind==='point')).length
    };
    this.warm=new WarmClock(demo?null:priorWarm);
    if(plan==='gd2_03')this.data.diagnostic.target=this.steps[0].duration;
    else this.data.warm=this.warm.report;
    this.gate=new WeighSession();
    this.tagAt=-Infinity;
    this.next(0);
  }
  get active(){return this.data.status==='running';}
  get step(){return this.steps[this.data.index];}
  next(t){
    this.data.current=this.step?.title;
    this.ctx={start:t,first:null,readings:[],tags:new Set(),hits:0,confirmed:false};
    this.message=this.step?.action?'Làm theo hướng dẫn rồi xác nhận.':'Đang chờ dữ liệu mới…';
    this.progress=0;
  }
  finish(t,state,note,fields={}){
    if(!this.active)return;
    const d=this.data,s=this.step,c=this.ctx;
    const row={step:d.index+1,group:s.group,kind:s.kind,title:s.title,round:s.round,direction:s.direction,
      pos:s.condition??positions[s.pos],g:s.g,limit:s.limit,start:c.start,end:t,state,note,hits:c.hits,epc:[...c.tags].join(' / '),
      confirmedAt:c.confirmedAt,scan:s.scan,...fields};
    d.results.push(row);
    d.elapsed=t;
    const keepSeries=(d.plan==='gd2_04'&&s.kind==='rfWindow')||s.kind==='centerLoad'||s.kind==='centerRest'||s.kind==='point'||s.kind==='drift'||s.kind==='grid'||(['corner','ramp','cumulative','repeat'].includes(d.plan)&&['mass','corner'].includes(s.kind));
    if(state==='stopped'||(state==='fail'&&!keepSeries)){
      d.status=state;d.reason=note;return;
    }
    if(++d.index===this.steps.length){
      d.status=d.results.some(r=>r.state==='fail')?'fail':'pass';
      d.reason=d.status==='fail'?'Có lượt không đạt. Xem chi tiết trong nhật ký.':'';
      if(d.plan==='gd2_01')centerConclusion(d);
      if(phaseTwo(d.plan))finishSurvey(d);
      return;
    }
    this.next(t);
  }
  pass(t,note,fields){this.finish(t,'pass',note,fields);}
  fail(t,note,fields){this.finish(t,'fail',note,fields);}
  stop(t,note='Người thử dừng phiên.'){this.finish(t,'stopped',note);}
  get preparing(){return this.active&&this.step?.kind==='warm';}
  pauseWarm(t){
    if(!this.preparing||this.ctx.paused)return;
    this.ctx.paused=true;this.ctx.first=null;this.ctx.warmedAt=null;
    this.ctx.invalidAt=null;this.ctx.missingAt=null;
    this.data.warm.events.push([t,'Tạm ngừng nhận dữ liệu']);
    this.message='Đã giữ thời gian chờ. Kết nối lại cân để tiếp tục.';
    this.gate.reset();
  }
  chooseWarm(choice,t,now=Date.now()){
    if(!this.preparing||this.data.demo||this.ctx.paused||this.at==null||t-this.at>SCALE_TTL)return false;
    if(!this.warm.choose(choice,t,now))return false;
    this.ctx.first=null;
    this.message='Đang kiểm tra mâm trống và dữ liệu mới…';
    return true;
  }
  tick(t,online=true){
    if(!this.active)return;
    const s=this.step,c=this.ctx;
    this.data.elapsed=t;
    if(s.kind==='cold'&&this.at==null)return;
    if(this.preparing){
      if(t-(this.at??0)>(this.at==null?2000:SCALE_TTL))this.pauseWarm(t);
      return;
    }
    if(!online&&needsRF(this.data.plan)&&s.kind!=='rfWindow')return this.stop(t,'Đầu đọc RFID đã ngừng quét.');
    if(t-(this.at??0)>(this.at==null?2000:SCALE_TTL))return this.stop(t,'Gián đoạn dữ liệu cân quá 500 ms. Kiểm tra USB và nguồn.');
    if(isCal(s)&&t-c.start>(c.confirmed?36000:175000))return this.stop(t,'Quá thời gian hiệu chuẩn. Kiểm tra lại trạng thái trên cân.');
    if(s.kind==='tare'&&c.commandAt==null&&t-c.start>120000)return this.stop(t,'Chưa nhận được TARE. Kiểm tra lại bố trí, nút và phản hồi từ cân.');
    if(s.kind==='tare'&&c.commandAt!=null&&t-c.commandAt>20000)return this.stop(t,'Chưa hoàn thành TARE sau 20 giây. Kiểm tra nút và độ ổn định.');
    if(s.kind==='tare'&&s.app&&c.confirmed&&this.last?.tare_seq===this.data.seq&&t-c.confirmedAt>3000)return this.stop(t,'F103 chưa xác nhận TARE trong 3 giây.');
    if(s.kind==='clear'&&t-c.start>60000)return this.stop(t,'Vẫn còn báo thẻ sau 60 giây. Cất thẻ ra xa anten và kiểm tra EPC.');
    if(s.kind==='tag'&&t-c.start>30000)return this.fail(t,'Không xác nhận được một thẻ duy nhất trong 30 giây.');
  }
  tag(epc,antenna,t){
    if(!this.active)return;
    const d=this.data,c=this.ctx;
    if(d.tags.length>=100000)return this.stop(t,'Đã đủ 100.000 báo thẻ. Xuất dữ liệu trước khi đo tiếp.');
    d.tags.push([d.index+1,t,epc,antenna]);
    this.tagAt=t;this.gate.tag(epc,t,antenna);
    if(this.step.kind==='negative'&&!c.confirmed)return;
    if(this.step.kind==='grid'&&(!c.confirmed||t-c.confirmedAt>=3000))return;
    if(this.step.kind==='rfWindow'&&(!c.recording||t-c.since>=60000))return;
    c.hits++;c.tags.add(epc);
    if(this.step.kind==='grid'&&epc===d.A){
      c.target??=[];
      if(c.target.length<2)c.target.push(t-c.confirmedAt);
    }
    if(this.step.kind==='background')this.fail(t,'Phát hiện thẻ trong lúc quét nền. Cất thẻ và đo lại.');
    else if(this.step.kind==='negative'&&c.confirmed)this.fail(t,'Đọc thấy EPC ở phép thử yêu cầu không có thẻ. Kiểm tra vùng quét.');
    else if(this.step.kind==='pair'&&epc!==d.A)this.fail(t,'Có mã khác A. Đã khóa giao dịch thử.');
  }
  confirm(t){
    const s=this.step,c=this.ctx;
    if(!this.active||!s.action||c.confirmed||this.at==null||t-this.at>SCALE_TTL)return false;
    if(!this.data.demo&&['point','drift'].includes(s.kind)&&
        (!this.last.valid||this.last.weight_g<2450||this.last.weight_g>3550))return false;
    if(s.kind==='tare'&&(!c.placed||!this.last.stable||!this.last.valid))return false;
    if(s.kind==='zero'&&(!this.last.stable||!this.last.valid||Math.abs(this.last.weight_g)>50))return false;
    c.confirmed=true;c.confirmedAt=t;c.first=null;
    if(s.kind==='tare')c.commandAt=t;
    this.message=isCal(s)?'Đang chờ xác nhận từ F103…':'Đang chờ số ổn định…';
    return true;
  }
  // The caller sends a command only after an explicit operator action, and checks its request ID.
  ack(t,key,reply){
    if(!this.active||key!==this.step.kind||!this.ctx.confirmed)return;
    const d=this.data;
    if(reply.reference_dg!==50000||reply.result)return this.stop(t,'F103 không xác nhận đúng lệnh 5 kg.');
    if(key==='save'){
      if(reply.state!==6||reply.saved!==1||reply.factor_milli!==d.candidate||reply.revision!==((d.rev+1)>>>0))
        return this.stop(t,'Chưa xác minh được hệ số đã lưu. Kiểm tra lại trước khi ghi tiếp.');
      d.rev=reply.revision;d.k1=reply.factor_milli;this.rebuildUntil=t+3000;
      this.pass(t,'Flash xác nhận K = '+fmt(d.k1/1000)+' count/g.');
    }else this.ctx.acked=true;
  }
  cal(t,k){
    const c=this.ctx,s=this.step,d=this.data;
    if(!k)return this.stop(t,'Thiếu bản tin hiệu chuẩn mới.');
    if(k.state===7)return this.fail(t,calibrationErrors[k.error]||'F103 báo lỗi hiệu chuẩn.');
    if(!c.confirmed||!c.acked)return;
    if(k.reference_dg!==50000||k.revision!==d.rev)return this.stop(t,'Mốc hoặc phiên bản hiệu chuẩn đã thay đổi.');
    if(s.kind==='zero'&&k.state===3)return this.pass(t,'F103 đã thu mốc 0 g.');
    if(s.kind==='span'&&k.state===5){
      if(Math.abs(k.candidate_milli)<10)return this.fail(t,'Hệ số đề xuất không hợp lệ.');
      d.candidate=k.candidate_milli;
      return this.pass(t,'K đề xuất = '+fmt(d.candidate/1000)+' count/g.');
    }
    this.message='Giữ yên · F103 đã thu '+k.progress+'/32 mẫu';
    this.progress=k.progress/32;
  }
  frame(x,t,k,online=true){
    if(!this.active)return;
    this.tick(t,online);
    if(!this.active)return;
    const d=this.data,s=this.step,c=this.ctx,w=x.weight_g;
    if(d.frames.length>=60000)return this.stop(t,'Đã đủ 60.000 bản tin cân. Xuất dữ liệu trước khi đo tiếp.');
    d.frames.push([d.index+1,t,x.ms,x.sample,w,x.raw,x.valid,x.stable,x.tare_done,x.tare_seq,x.status,x.cal_state,x.cal_revision,x.pp_dg,x.lock_ds,x.fs_hz,k?.factor_milli,k?.candidate_milli]);
    const reset=this.last&&(x.ms<this.last.ms||x.sample<this.last.sample);
    const gap=this.last&&x.ms-this.last.ms>SCALE_TTL;
    if(!this.preparing){
      if(reset)return this.stop(t,'Bộ đếm F103 quay về đầu. Có thể bo mạch đã khởi động lại.');
      if(gap)return this.stop(t,'Thiếu bản tin F103 quá 500 ms.');
    }
    if(!reset&&(this.last?.sample===x.sample||this.last?.ms===x.ms)){
      if(this.preparing&&t-this.at>SCALE_TTL&&x.valid&&x.tare_done)
        return this.stop(t,'Bộ đếm ADC không thay đổi. Kiểm tra HX711.');
      return;
    }
    if(this.preparing){
      if(reset||gap||c.paused){
        c.first=null;c.warmedAt=null;c.invalidAt=null;c.missingAt=null;
        if(c.paused)d.warm.events.push([t,'Đã nhận lại dữ liệu F103']);
        c.paused=false;
        this.gate.reset();
      }
      if(!reset&&this.last&&x.tare_seq!==this.last.tare_seq){
        c.first=null;c.warmedAt=null;
        d.warm.events.push([t,'TARE khi chuẩn bị · giữ thời gian chờ']);
      }
      this.warm.observe(x.ms,t);
      this.progress=1-this.warm.remaining/WARM_MS;
    }
    this.last=x;this.at=t;
    if(s.kind==='cold'){
      if(Math.abs(w)>10000||x.cal_state>=1&&x.cal_state<=5)return this.stop(t,'Kiểm tra tải và trạng thái hiệu chuẩn.');
      return observeCold(this,x,t,k);
    }
    if(x.status!==0&&!this.preparing)return this.stop(t,'Mất tín hiệu ADC. Kiểm tra HX711.');
    if(Math.abs(w)>10000)return this.stop(t,'Quá 10 kg. Dỡ tải ngay.');
    if(d.rev!=null&&x.cal_revision!==d.rev&&s.kind!=='save')return this.stop(t,'Hệ số bị thay đổi ngoài quy trình.');
    if(d.seq!=null&&x.tare_seq!==d.seq&&s.kind!=='tare')return this.stop(t,'Phát hiện trừ bì ngoài quy trình.');
    if(isCal(s))return this.cal(t,k);
    if(x.cal_state>=1&&x.cal_state<=5)return this.stop(t,'Bo mạch đang hiệu chuẩn ngoài quy trình.');
    this.gate.ingest(x,t);
    // Scale_ApplyCalibration resets the 8-point HX711 buffer. Wait for it to fill once.
    if(this.rebuildUntil){
      if(!x.valid&&t<=this.rebuildUntil){this.message='F103 đang thu lại mẫu sau khi lưu…';return;}
      this.rebuildUntil=0;
    }
    if(s.kind==='tare'&&x.tare_seq!==d.seq)c.commandAt??=t;
    if(!x.valid||!x.tare_done||!Number.isFinite(w)||x.status!==0){
      c.first=null;
      if(this.preparing){
        c.invalidAt??=t;
        if(t-c.invalidAt>20000)return this.stop(t,'Cân chưa trả dữ liệu hợp lệ sau 20 giây. Kiểm tra TARE và HX711.');
        this.message=x.tare_done?'Đang chờ F103 trả số hợp lệ…':'Đang trừ bì · giữ mâm trống. Thời gian chờ vẫn được tính.';
        return;
      }
      if(s.kind==='tare'){this.message='Đang chờ F103 trả số hợp lệ…';return;}
      return this.stop(t,'Có mẫu không hợp lệ trong lúc đo.');
    }
    if(s.kind==='warm'){
      c.invalidAt=null;
      if(!online&&needsRF(d.plan)){
        c.first=null;this.message='Chờ đầu đọc RFID hoạt động. Kiểm tra kết nối USB-C.';return;
      }
      const left=this.warm.remaining;
      this.message=left?'Còn '+warmDuration(left)+' ổn nhiệt':Math.abs(w)>=50?'Mâm trống lệch từ 50 g. Dỡ hết tải và kiểm tra mốc 0.':'Chờ mâm trống và ổn định…';
      if(!k||Math.abs(k.factor_milli)<10||x.cal_revision!==k.revision||!Number.isInteger(x.tare_seq)){
        this.message='Đợi firmware F103 hỗ trợ hệ số K và bộ đếm TARE.';
        c.first=null;c.missingAt??=t;
        if(t-c.missingAt>5000)this.stop(t,'Thiếu trạng thái hiệu chuẩn hoặc TARE từ F103. Kiểm tra firmware.');
        return;
      }
      c.missingAt=null;
      if(!left)c.warmedAt??=t;
      if(c.warmedAt!=null&&t-c.warmedAt>90000)return this.stop(t,'Chưa xác nhận được mâm trống sau ổn nhiệt. Kiểm tra tải, dây và độ ổn định.');
      if(!x.stable||Math.abs(w)>=50||left){c.first=null;return;}
      c.first??=t;
      if(t-c.first>=1000){
        d.k0=k.factor_milli;d.rev=k.revision;d.seq=x.tare_seq;
        const label=d.warm.source==='skip'?'Người thử bỏ qua chờ':d.warm.source==='resume'?'Đủ 30 phút theo xác nhận cấp nguồn':'Đủ 30 phút theo F103';
        this.pass(t,label+' · K = '+fmt(d.k0/1000)+' count/g.',{w});
      }
      return;
    }
    if(s.kind==='sweep'||d.plan==='gd2_04')return observeSurvey(this,x,t,online);
    if(s.kind==='centerLoad'||s.kind==='centerRest')return observeCenter(this,x,t);
    if(d.diagnostic)return observeDiagnostic(this,x,t);
    if(s.kind==='clear'||s.kind==='empty'){
      const quiet=t-Math.max(this.tagAt,c.start)>2000;
      if(s.kind==='clear'){this.message='Đang đợi vùng đọc trống…';if(quiet)this.pass(t,'Không có EPC mới hơn 2 giây.');return;}
      this.message='Đợi mâm trống ổn định'+(s.quiet?' và hết EPC':'')+'…';
      if(Math.abs(w)>=20||!x.stable){
        if(t-c.start>90000)return this.stop(t,'Không xác nhận được mâm trống ổn định trong 90 giây.');
        c.first=null;return;
      }
      c.first??=t;
      if(t-c.first>=1000&&(!s.quiet||quiet))this.pass(t,'Mâm trống ổn định.',{w});
      return;
    }
    if(s.kind==='tag'){
      this.message='Đã nhận '+c.hits+' báo thẻ · cần một EPC duy nhất';
      if(c.tags.size>1)return this.fail(t,'Phát hiện nhiều mã. Chỉ đưa một thẻ vào.');
      if(c.hits>=2&&t-this.tagAt<1000&&t-c.start>=1200){
        const epc=[...c.tags][0];
        if(s.id==='B'&&epc===d.A)return this.fail(t,'EPC B trùng A. Chọn hai thẻ khác nhau.');
        d[s.id]=epc;this.pass(t,'Đã nhận thẻ '+s.id+' · '+epc);
      }
      return;
    }
    if(!x.stable&&s.g>0)c.moved=true;
    if(s.kind==='mass'&&!x.stable&&Math.abs(w-s.g)<35)c.readyAt??=t;
    if(s.kind==='mass'&&c.readyAt!=null&&t-c.readyAt>10000&&!x.stable)c.slow=true;
    if(s.action&&!c.confirmed&&s.kind!=='tare')return;
    if(s.kind==='rfWindow'){
      if(!c.acked)return;
      if(online!==(s.scan!=='A'))return this.stop(t,'Trạng thái quét đã thay đổi khi đo nhiễu.');
      if(c.recording)return this.window(t,w);
      if(!x.stable||Math.abs(w-s.g)>30){c.first=null;this.message='Chờ đúng tải và ổn định…';return;}
      c.first??=t;
      this.message='Chờ ổn định thêm '+Math.max(0,Math.ceil((10000-t+c.first)/1000))+' giây';
      if(t-c.first<10000)return;
      c.recording=true;c.hits=0;c.tags.clear();
      return this.window(t,w);
    }
    if(s.kind==='grid'){
      this.progress=Math.min(1,(t-c.confirmedAt)/3000);
      this.message='Đã nhận '+c.hits+' báo thẻ trong cửa sổ 3 giây';
      if(t-c.confirmedAt>=3000){
        const ok=c.hits>=2&&c.tags.size===1&&c.tags.has(d.A);
        this.finish(t,ok?'pass':'fail',ok?'Chỉ đọc A.':!c.hits?'Không đọc được thẻ.':c.tags.size===1&&c.tags.has(d.A)?'Chỉ nhận A một lần.':'Có mã ngoài A.',{
          firstA:c.target?.[0],secondA:c.target?.[1],foreign:[...c.tags].some(epc=>epc!==d.A)
        });
      }
      return;
    }
    if(s.kind==='background'){
      this.progress=Math.min(1,(t-c.start)/60000);this.message='Còn '+Math.max(0,Math.ceil((60000-t+c.start)/1000))+' giây';
      if(t-c.start>=60000)this.pass(t,'Không có thẻ trong 60 giây.');return;
    }
    if(s.kind==='noise'||(s.kind==='hold'&&c.recording))return this.window(t,w);
    if(s.kind==='tare'){
      this.message='Chờ nhấn và thả TARE trên cân…';
      if(x.tare_seq===d.seq){
        const ready=x.stable&&(s.blank?Math.abs(w)<=2.5:s.basket?w>=20:w<=-20);
        if(ready){c.placed=true;c.bare=w;}
        if(!c.placed)this.message='Chờ tải đúng và ổn định trước khi trừ bì…';
        else if(s.app)this.message=c.confirmed?'Chờ F103 xác nhận TARE…':'Sẵn sàng gửi lệnh trừ bì.';
        else this.message='Sẵn sàng · nhấn rồi thả TARE trên cân.';
        if(s.app&&!c.confirmed&&!ready)c.placed=false;
        return;
      }
      if(!c.placed||(s.app&&!c.confirmed)||x.tare_seq!==((d.seq+1)>>>0)||k?.factor_milli!==(d.k1??d.k0))
        return this.fail(t,'Chưa thấy thay đổi tải ổn định trước TARE hoặc K đã đổi.');
      this.message='Đang kiểm tra mốc 0 g…';
    }else{
      const near=s.g?Math.abs(w-s.g)<=Math.max(35,s.g*(s.kind==='corner'?0.35:0.05)):Math.abs(w)<50;
      if(!near){
        c.first=null;
        this.message='Đợi '+(s.g?'đúng tải '+fmt(s.g)+' g':'dỡ hết tải')+'…';
        if(t-(c.confirmedAt??c.start)>90000)return this.stop(t,'Chưa nhận đúng mức tải. Kiểm tra quả cân và hệ số K.');
        return;
      }
    }
    if(!x.stable){c.first=null;this.message='Đợi cân báo ổn định…';return;}
    c.first??=t;
    const duration=['negative','pair'].includes(s.kind)?3000:
      ['corner','ramp','cumulative'].includes(d.plan)&&['mass','corner'].includes(s.kind)?10000:1000;
    this.progress=Math.min(1,(t-c.first)/duration);
    this.message='Giữ yên thêm '+Math.ceil((duration-t+c.first)/1000)+' giây';
    if(t-c.first<duration)return;
    if(s.kind==='hold'){c.recording=true;return this.window(t,w);}
    const error=round(w-s.g),fields={w,error,lock:c.moved&&x.lock_ds>0?x.lock_ds/10:null};
    if(c.slow)return this.fail(t,'Chưa ổn định sau 10 giây kể từ khi nhận đúng mức tải.',fields);
    if(s.kind==='corner'){
      if(s.base)this.center=w;
      fields.delta=round(w-this.center);
      if(Math.abs(fields.delta)>5)return this.fail(t,'Lệch tâm '+fmt(fields.delta)+' g. Kiểm tra chân, vỏ và dây.',fields);
      if(d.plan==='qt')return this.pass(t,s.base?'Mốc tâm '+fmt(w)+' g':'Lệch tâm '+fmt(fields.delta)+' g',fields);
    }
    if(s.direction==='giảm'){
      const up=d.results.find(r=>r.direction==='tăng'&&r.round===s.round&&r.g===s.g);
      fields.h=round(w-up.w);
    }
    if(Math.abs(error)>s.limit)return this.fail(t,'Sai số '+fmt(error)+' g vượt ±'+fmt(s.limit)+' g.',fields);
    if(d.plan==='repeat'&&s.kind==='mass'){
      const range=stats([...d.results.filter(r=>r.kind==='mass'&&r.g===s.g).map(r=>r.w),w]).range;
      if(range>s.limit)return this.fail(t,'Khoảng biến thiên '+fmt(range)+' g vượt '+fmt(s.limit)+' g.',fields);
    }
    if(s.kind==='negative'){
      if(this.gate.state(t,online).ok||!this.gate.active||c.hits)return this.fail(t,'Không xác minh được khóa lưu.',fields);
      return this.pass(t,'Không EPC · đã khóa lưu trong 3 giây.',fields);
    }
    if(s.kind==='tare'){
      d.seq=x.tare_seq;
      if(s.basket&&!this.gate.armed)return this.fail(t,'Chưa sẵn sàng sau trừ bì.',fields);
      return this.pass(t,'Trước trừ bì '+fmt(c.bare)+' g · TARE được xác nhận, K giữ nguyên.',fields);
    }
    if(s.kind==='pair'){
      const gate=this.gate.state(t,online);
      if(!gate.ok||gate.epc!==d.A||c.hits<2)return this.fail(t,gate.ok?'Không xác minh được đúng A.':gate.reason,fields);
      try{d.bill=checkStock(d,gate.weight);}catch(e){return this.fail(t,e.message,fields);}
      return this.pass(t,'Đúng A · nhập 1, xuất 1, tồn 0 · '+d.bill,fields);
    }
    this.pass(t,'Sai số '+fmt(error)+' g · giới hạn ±'+fmt(s.limit)+' g',fields);
  }
  window(t,w){
    const s=this.step,c=this.ctx,d=this.data;
    c.since??=t;c.readings.push(w);
    if(s.kind==='noise'&&d.plan==='creep'&&t-c.since>=50000)c.tailIndex??=c.readings.length-1;
    if(s.kind==='hold'){
      if(!s.g){
        if(Math.abs(w-d.z0)<=2.5)c.nearZero??=t;else c.nearZero=null;
        if(c.nearZero!=null&&t-c.nearZero>=10000)d.recovery??=(c.nearZero-c.since)/1000;
      }
      const milestones=s.g?[0,10,30,60,300,600,900,1200,1800]:[0,10,30,60,120,300,600];
      c.mark??=0;
      if(t-c.since>=milestones[c.mark]*1000){
        d.points??=[];d.points.push([s.g,milestones[c.mark++],w,round(w-(s.g?c.readings[0]:d.z0))]);
      }
    }
    const elapsed=t-c.since;
    this.progress=Math.min(1,elapsed/s.duration);
    this.message=c.readings.length+' mẫu · còn '+Math.max(0,Math.ceil((s.duration-elapsed)/1000))+' giây';
    if(elapsed>=900000)c.mid??=c.readings.length-1;
    if(elapsed<s.duration)return;
    const v=c.readings,a=stats(v);
    const fields={...a,w,n:v.length,seconds:round(elapsed/1000)};
    if(s.kind==='noise'||s.kind==='rfWindow'){
      if(s.kind==='rfWindow'){
        if(s.scan==='C'?(c.tags.size!==1||!c.tags.has(d.A)):c.hits>0)return this.fail(t,'EPC nhận trong cửa sổ không đúng bố trí.',fields);
      }
      if(d.plan==='creep')d.z0=stats(v.slice(c.tailIndex)).mean;
      if(a.range>1)return this.fail(t,'Dao động '+fmt(a.range)+' g vượt 1 g.',fields);
      return this.pass(t,'Đỉnh–đỉnh '+fmt(a.range)+' g · '+v.length+' mẫu.',fields);
    }
    fields.delta=round(w-v[0]);
    if(s.g){
      fields.maxDrift=round(Math.max(...v.map(n=>Math.abs(n-v[0]))));
      fields.late=round(w-v[c.mid]);
      if(fields.maxDrift>2.5||Math.abs(fields.late)>1)return this.fail(t,'Trôi quá 2,5 g hoặc quá 1 g trong 15 phút cuối.',fields);
    }else{
      fields.delta=round(w-d.z0);
      if(Math.abs(fields.delta)>2.5||d.recovery==null)return this.fail(t,'Chưa xác nhận hồi zero trong ±2,5 g liên tục 10 giây.',fields);
    }
    this.pass(t,s.g?'Trôi sau 30 phút '+fmt(fields.delta)+' g':'Hồi zero '+fmt(w)+' g',fields);
  }
}
