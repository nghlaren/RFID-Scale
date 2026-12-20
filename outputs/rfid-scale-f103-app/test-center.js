// GĐ2-01 uses the indicated mass only as a coarse presence guard.
// All endpoints are fresh ADC samples timed by the F103, never UI callbacks.
const times=[3,5,10,30];
const repeatLimit=100*5/3000,driftLimit=100*2.5/3000;
const fmt=v=>v.toLocaleString('vi-VN',{maximumFractionDigits:4});
function median(rows){
  const values=rows.map(x=>x.raw).sort((a,b)=>a-b);
  const mid=Math.floor(values.length/2);
  return (values[mid]+values[values.length-1-mid])/2;
}
function windowAt(rows,end,width){
  return rows.filter(p=>p.dt>end-width&&p.dt<=end);
}
export function centerStats(d){
  const loads=d.results.filter(r=>r.kind==='centerLoad'&&r.marks);
  const n=loads.length;
  if(!n)return [];
  return times.map(sec=>{
    const values=loads.map(r=>r.marks[sec].signal);
    const mean=values.reduce((a,b)=>a+b,0)/n;
    const sd=n<2?null:Math.sqrt(values.reduce((a,b)=>a+(b-mean)**2,0)/(n-1));
    const range=n<2?null:100*(Math.max(...values)-Math.min(...values))/mean;
    const stable=loads.filter(r=>r.marks[sec].stable).length;
    return {sec,n,mean,sd,range,stable,ok:n===10&&range<=repeatLimit};
  });
}
export function centerSummary(d,compact){
  const stats=centerStats(d),rest=d.results.filter(r=>r.kind==='centerRest'&&r.residual!=null);
  const loads=d.results.filter(r=>r.kind==='centerLoad'&&r.marks);
  const out=[['Lượt đủ tải và hồi nền',rest.length,rest.length===10?'Đã thu đủ 10 lượt.':'Cần 10 lượt để kết luận.']];
  if(!stats.length)return out;
  const last=stats.at(-1);
  if(last.range!=null)out.push(['Khoảng biến thiên 30 s (%)',last.range,last.n<10?'Tạm tính':last.ok?'Đạt giới hạn 0,1667%':'Vượt giới hạn 0,1667%']);
  out.push(['Trôi cuối lượt đạt',loads.filter(r=>Math.abs(r.tailChange)<=driftLimit).length+'/'+loads.length,'So sánh hai khoảng 5 giây cuối.']);
  if(rest.length)out.push(['Hồi nền đạt',rest.filter(r=>r.state==='pass').length+'/'+rest.length,'So với nền trước khi đặt tải.']);
  if(compact)return out;
  out.push(['Nền đầu phiên (ADC)',d.diagnostic.origin,'Trung vị 10 giây cuối của 60 giây trống.']);
  for(const v of stats){
    const key=v.sec+' s';
    out.push(['Biên độ TB '+key+' (ADC)',v.mean,v.n+' lượt có tải'],
      ['Độ lệch chuẩn '+key+' (ADC)',v.sd,'Độ lệch chuẩn mẫu giữa các lượt.'],
      ['Ổn định tại '+key,v.stable+'/'+v.n,'Cờ ổn định F103 ở mẫu cuối của cửa sổ.']);
    if(v.sec!==30){
      out.push(['Khoảng biến thiên '+key+' (%)',v.range,'So sánh thời điểm chốt, không xét đạt.'],
        ['Lệch lớn nhất '+key+' (%)',Math.max(...loads.map(r=>Math.abs(r.marks[v.sec].delta))),'Trị tuyệt đối so với mốc 30 giây cùng lượt.']);
    }
  }
  for(const r of loads)if(r.releaseAt!=null){
    out.push(['Đánh dấu thả tay lượt '+r.round+' (s)',r.releaseAt/1000,'Thời điểm bấm tính từ đầu phiên, độc lập với mốc tự nhận tải.']);
  }
  if(rest.length)out.push(['Dư nền lớn nhất (%)',Math.max(...rest.map(r=>Math.abs(r.residual))),'Trị tuyệt đối sau dỡ, trung vị 5 giây cuối.']);
  return out;
}
export function centerConclusion(d){
  const end=centerStats(d).at(-1);
  const reasons=[];
  if(!end?.ok)reasons.push('độ lặp ở 30 giây');
  if(d.results.some(r=>r.kind==='centerLoad'&&r.state==='fail'))reasons.push('trôi cuối lượt');
  if(d.results.some(r=>r.kind==='centerRest'&&r.state==='fail'))reasons.push('hồi nền');
  if(reasons.length){
    d.status='fail';
    d.reason='Đã đo 10 lượt. Vượt ngưỡng về '+reasons.join(', ')+'.';
  }else d.reason='Đủ 10 lượt. Đạt sàng lọc ADC về độ lặp ở 30 giây, độ trôi cuối lượt và hồi nền.';
}
function retry(run){
  if(run.data.plan==='gd2_03')return run.stop(run.at,'Tải đầu bị thay đổi. Lặp lại trong lần bật nguội khác.');
  const c=run.ctx;
  c.retries=(c.retries??0)+1;
  c.retry=true;c.releaseAt=null;
  c.samples=[];c.since=null;c.ref=null;run.progress=0;
  run.message='Tải thay đổi. Dỡ hết tải để đo lại lượt này. Không TARE.';
}
function updateZero(run,x,t){
  const z=run.data.diagnostic;
  if(Math.abs(x.weight_g)>100||!x.stable||Math.abs(x.raw-z.local)>Math.abs(z.full??700000)*.02)return;
  run.emptyBuffer.push({t,raw:x.raw});
  run.emptyBuffer=run.emptyBuffer.filter(p=>t-p.t<=5000);
  if(run.emptyBuffer.length>=10)z.local=median(run.emptyBuffer);
}
export function observeCenter(run,x,t){
  const {data:d,ctx:c,step:s}=run,z=d.diagnostic;
  if(!Number.isInteger(x.raw)||Math.abs(x.raw)>=8388607)return run.stop(t,'ADC không hợp lệ. Kiểm tra F103.');
  const load=s.kind==='centerLoad'&&!c.retry;
  const empty=Math.abs(x.weight_g)<=100&&Math.abs(x.raw-z.origin)<(z.full??700000)*.05;
  const near=x.weight_g>=2700&&x.weight_g<=3300;
  const signed=x.raw-z.local;
  if(load&&empty&&c.releaseAt!=null&&t-c.releaseAt>2000)c.releaseAt=null;
  if(load&&(!near||Math.abs(signed)<1000||(c.ref!=null&&Math.abs(signed/c.ref-1)>.1))){
    if(d.plan==='gd2_03'&&x.ms-z.cue>15000&&c.since==null)return run.stop(t,'Đã lỡ lượt đặt tải đầu tiên. Thử lại từ lần bật nguội khác.');
    if(c.since!=null&&x.ms-c.since>=3000)return retry(run);
    c.since=null;c.samples=[];c.ref=null;run.progress=0;
    if(empty)updateZero(run,x,t);
    run.message=empty?'Chờ đặt đủ ba quả tại tâm.':'Đợi tín hiệu đủ tải 3 kg. Đặt xong hãy thả tay.';
    return;
  }
  if(!load&&!empty){
    if(c.since!=null)c.retries=(c.retries??0)+1;
    c.since=null;c.samples=[];run.progress=0;
    run.message=c.retry?'Dỡ tải để làm lại lượt này.':'Đợi dỡ hết ba quả. Mâm trống mới bắt đầu tính 60 giây.';
    return;
  }
  if(c.since==null){
    c.since=x.ms;c.measuredAt=t;c.samples=[];
  }
  const dt=x.ms-c.since,rows=c.samples;
  rows.push({dt,t,raw:x.raw,stable:!!x.stable});
  if(load&&dt>=1000&&c.ref==null){
    c.ref=median(rows)-z.local;
    if(Math.abs(c.ref)<1000||(z.polarity&&Math.sign(c.ref)!==z.polarity))return run.stop(t,'Tín hiệu tải không nhất quán. Kiểm tra lại cân.');
  }
  const duration=load?30000:60000;
  run.progress=Math.min(1,dt/duration);
  const left=Math.ceil((duration-dt)/1000);
  run.message=(load?'Giữ yên 3 kg':c.retry?'Đo lại nền trước khi đặt lại tải':'Để mâm trống')+' · còn '+left+' giây';
  if(dt<duration)return;
  const end=windowAt(rows,duration,5000),raw=median(end);
  if(c.retry){
    run.emptyBuffer=end;z.local=raw;
    c.since=null;c.retry=false;c.samples=[];run.progress=0;
    run.message='Đã có nền mới. Đặt lại ba quả tại tâm.';
    return;
  }
  const common={raw,n:rows.length,measuredAt:c.measuredAt,boardAt:c.since,retries:c.retries??0};
  if(load){
    const zero=z.local;
    const marks={};
    for(const sec of times){
      const group=windowAt(rows,sec*1000,1000);
      if(group.length<2)return retry(run);
      const signal=Math.abs(median(group)-zero);
      marks[sec]={signal,stable:group.at(-1).stable};
    }
    const signal=marks[30].signal;
    if(signal<1000||Math.abs(signal/Math.abs(c.ref)-1)>.1)return retry(run);
    for(const sec of times)marks[sec].delta=100*(marks[sec].signal-signal)/signal;
    const tailChange=100*(Math.abs(raw-zero)-Math.abs(median(windowAt(rows,25000,5000))-zero))/signal;
    const firstStable=rows.find(p=>p.stable)?.dt;
    z.polarity=Math.sign(c.ref);z.full=signal;
    const ok=Math.abs(tailChange)<=driftLimit;
    run.finish(t,ok?'pass':'fail','30 s · '+fmt(signal)+' ADC · trôi cuối '+fmt(tailChange)+' %',
      {...common,zero,signal,marks,tailChange,firstStable,releaseAt:c.releaseAt});
  }else{
    const last=d.results.at(-1),zero=last.zero;
    const residualOf=v=>100*(v-zero)/(z.polarity*last.signal);
    const residual=residualOf(raw),residual30=residualOf(median(windowAt(rows,30000,5000)));
    const originShift=100*(raw-z.origin)/(z.polarity*last.signal);
    const ok=Math.abs(residual)<=driftLimit;
    run.emptyBuffer=end;z.local=raw;
    run.finish(t,ok?'pass':'fail','Nền sau dỡ · '+fmt(raw)+' ADC · lệch '+fmt(residual)+' %',
      {...common,zero,residual,residual30,originShift,delay:c.measuredAt-c.start});
  }
}
