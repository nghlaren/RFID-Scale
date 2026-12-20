// Relative screening of the same 3 kg cluster. The bridge has one ADC stream.
// Grams are only a coarse placement guard unless the operator opts into verification.
export const POSITION_LIMIT=100*5/3000;
const DRIFT_LIMIT=100*2.5/3000,LATE_LIMIT=100/3000;
const pct=x=>(Math.abs(x)<.00005?0:x).toLocaleString('vi-VN',{maximumFractionDigits:4})+'%';
const abs=Math.abs;
function median(a){
  const v=[...a].sort((a,b)=>a-b),i=Math.floor(v.length/2);
  return (v[i]+v[v.length-1-i])/2;
}
function rolling(buffer,t,ms){
  while(buffer.length&&buffer[0].t<t-ms)buffer.shift();
}
const mid=(rows,key='raw')=>median(rows.map(p=>p[key]));
const span=(rows,zero)=>abs(mid(rows)-zero);
const relative=(x,base)=>100*(x-base)/base;
const drift=(raw,ref,zero)=>100*(raw-ref)/(ref-zero);
const count=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:1});

export function positionResult(d){
  const pts=d.results.filter(r=>r.kind==='point'&&r.shift!=null);
  const rounds=pts.filter(r=>r.last);
  if(!rounds.length)return null;
  const referenceOK=rounds.every(r=>r.state==='pass')&&pts.filter(r=>r.base).every(r=>r.state==='pass');
  const offsets=pts.filter(r=>!r.last&&!r.base);
  const max=offsets.reduce((a,b)=>abs(a.shift)>abs(b.shift)?a:b);
  const complete=rounds.length===d.diagnostic.rounds&&d.index===d.total;
  const out={referenceOK,max,complete,rounds:rounds.length,offsets};
  if(d.plan==='zone'&&complete&&referenceOK){
    out.distance=0;
    for(const mm of [10,20,30]){
      const a=offsets.filter(r=>r.mm===mm);
      if(a.length!==4*rounds.length||a.some(r=>r.state!=='pass'))break;
      out.distance=mm;
    }
  }
  return out;
}

// Secondary, earlier window for comparison with operator-paced sessions.
// Use monotonic arrival timestamps. Locate the final 90% crossing
// and keep that window separate from the fixed 30 s screening decision.
function earlyReading(c,signal){
  const i=c.samples.findLastIndex(p=>abs(p.raw-c.zero)<signal*.9);
  const start=c.samples[i+1]?.t;
  const rows=c.samples.filter(p=>p.t>=start+11000&&p.t<start+13000);
  return rows.length>=4?span(rows,c.zero):null;
}

function closeRound(d,s,last){
  const points=d.results.filter(r=>r.kind==='point'&&r.round===s.round);
  const first=points[0],ref=(first.signal+last.signal)/2;
  const closure=relative(last.signal,first.signal);
  for(const p of [...points,last]){
    p.reference=ref;
    if(first.early&&last.early&&p.early)p.earlyShift=relative(p.early,(first.early+last.early)/2);
    p.shift=relative(p.signal,ref);
    const bad=[];
    if(abs(p.shift)>POSITION_LIMIT)bad.push('lệch vị trí');
    if(p.last){
      p.closure=closure;
      if(abs(closure)>POSITION_LIMIT)bad.push('tâm cuối khác tâm đầu');
    }
    if(abs(p.tailChange)>DRIFT_LIMIT)bad.push('còn trôi');
    if(p.error!=null&&abs(p.error)>5)bad.push('sai số vượt 5 g');
    p.state=bad.length?'fail':'pass';
    p.note='Δ '+pct(p.shift)+(p.last?' · tâm cuối/đầu '+pct(closure):'')+
      (bad.length?' · '+bad.join(', '):'');
  }
}

export function diagnosticSummary(d,compact=false){
  const a=[],z=d.diagnostic;
  if(!z)return a;
  if(z.origin!=null)a.push(['Nền đầu phiên (ADC)',z.origin,'Trung vị 10 giây cuối khi mâm trống']);
  if(d.plan==='drift3'){
    if(z.max!=null)a.push(['Trôi lớn nhất (%)',z.max,'Giới hạn '+pct(DRIFT_LIMIT)+' so với tín hiệu tải ban đầu']);
    if(z.late!=null)a.push(['Thay đổi phút 15–30 (%)',z.late,'Giới hạn ±'+pct(LATE_LIMIT)]);
    if(z.unload!=null){
      a.push(['Về nền liên tục 10 giây',z.returnAt??(z.done?'Chưa hồi trong 600 s':'Đang theo dõi'),'Giây từ lúc dỡ · trong ±'+pct(DRIFT_LIMIT)]);
      if(z.done)a.push(['Sai lệch nền cuối (%)',z.residual,'Trung vị 5 giây cuối so với nền đầu, chia cho tín hiệu tải']);
    }
    if(!compact)for(const m of z.points)a.push([m.phase+' · '+m.sec+' s (%)',m.value,'ADC '+count(m.raw)+' · '+(m.phase==='Giữ tải'?'so với tải ban đầu':'so với nền đầu')]);
  }else{
    const result=positionResult(d);
    if(!result)return a;
    const {max,complete,referenceOK,distance,offsets}=result;
    if(d.plan==='zone'){
      const label=!complete?'Chưa đủ lượt':!referenceOK?'Cần đo lại tâm':distance?distance+' mm':'Chưa có mốc đạt';
      a.push(['Dịch chuyển liên tiếp đạt',label,'Chỉ 4 hướng đã đo với 3 kg. Chưa suy rộng ra cả hình tròn.']);
    }
    a.push(['Lệch lớn nhất theo trị tuyệt đối (%)',abs(max.shift),max.pos+' · vòng '+max.round]);
    if(!compact)for(const label of new Set(offsets.map(r=>r.pos))){
      const rr=offsets.filter(p=>p.pos===label);
      a.push([label+' (%)',rr.reduce((sum,r)=>sum+r.shift,0)/rr.length,
        'Trung bình · '+rr.filter(r=>r.state==='pass').length+'/'+rr.length+' lượt đạt']);
    }
    for(const r of d.results.filter(r=>r.closure!=null))a.push(['Tâm cuối so với đầu · vòng '+r.round+' (%)',r.closure,'Kiểm tra lại mốc tham chiếu nếu vượt ±'+pct(POSITION_LIMIT)]);
  }
  return a;
}

function waitFor(run,elapsed,ms,label){
  run.progress=Math.max(0,Math.min(1,elapsed/ms));
  const remain=Math.max(0,Math.ceil((ms-elapsed)/1000));
  run.message=label+' · còn '+(remain>=60?Math.floor(remain/60)+' phút ':'')+remain%60+' giây';
}
function measureDrift(run,t,elapsed,raw){
  const {data:d,step:s,ctx:c}=run,z=d.diagnostic,load=s.kind==='drift';
  const times=load?[0,10,30,60,300,600,900,1200,1800]:[0,10,30,60,120,300,600];
  c.mark??=0;
  // One-second rolling median. Fix the initial reference from the first second.
  if(load&&z.ref==null){
    if(elapsed<1000)return;
    z.ref=raw;
    z.full=abs(z.ref-z.origin);
    if(z.full<1000)return run.stop(t,'Biên độ ADC quá nhỏ để tính tỷ lệ.');
  }
  const value=load?drift(raw,z.ref,z.origin):100*(raw-z.origin)/(z.ref-z.origin);
  if(load)z.max=Math.max(z.max??0,abs(value));
  else {
    if(abs(value)<=DRIFT_LIMIT)c.near??=t;
    else c.near=null;
    if(c.near!=null&&t-c.near>=10000)z.returnAt??=(c.near-c.since)/1000;
  }
  if(elapsed>=1000*times[c.mark]){
    const sec=times[c.mark++];
    z.points.push({phase:load?'Giữ tải':'Sau dỡ',sec,value,raw});
    if(load&&sec===900)z.middle=value;
  }
  run.message+=' · Δ '+pct(value);
  if(elapsed<s.duration)return;
  const fields={n:c.n,raw:mid(c.window),zero:z.origin,signal:z.full,shift:value,measuredAt:c.since};
  if(load){
    z.late=value-z.middle;
    const ok=z.max<=DRIFT_LIMIT&&abs(z.late)<=LATE_LIMIT;
    run.finish(t,ok?'pass':'fail','Trôi lớn nhất '+pct(z.max)+' · 15 phút cuối '+pct(z.late),fields);
  }else{
    z.done=true;z.residual=100*(fields.raw-z.origin)/(z.ref-z.origin);
    const ok=c.near!=null&&t-c.near>=10000&&abs(z.residual)<=DRIFT_LIMIT;
    run.finish(t,ok?'pass':'fail',ok?'Đã hồi nền · cuối kỳ '+pct(z.residual):'Chưa giữ được nền trong 10 giây cuối.',{...fields,shift:z.residual});
  }
}

// Called only for fresh, valid frames, after all connection, TARE and CAL guards.
export function observeDiagnostic(run,x,t){
  const {data:d,ctx:c,step:s}=run,z=d.diagnostic;
  if(!Number.isInteger(x.raw)||abs(x.raw)>=8388607)return run.stop(t,'Thiếu ADC thô hoặc ADC bão hòa. Kiểm tra F103.');
  const sample={t,raw:x.raw,w:x.weight_g};
  const blank=s.kind==='baseline'||s.kind==='rest'||s.kind==='recover';
  if(blank){
    const loaded=z.full&&abs(x.raw-z.origin)>z.full*.025;
    if(loaded||abs(x.weight_g)>100){
      if(c.since!=null&&s.kind==='recover')return run.stop(t,'Có tải trở lại khi đo hồi zero. Cần đo lại.');
      c.since=null;c.window=[];run.progress=0;
      run.message='Đợi dỡ hết tải. Không trừ bì.';
      if(t-c.start>120000){
        if(s.kind==='rest')run.message='Vẫn đang chờ dỡ hết tải. Khi mâm trống, app sẽ đếm lại đủ 30 giây.';
        else run.stop(t,'Chưa thấy mâm trống. Giữ nguyên dữ liệu và kiểm tra lại.');
      }
      return;
    }
    if(s.kind==='recover')z.unload??=t;
  }else{
    // The previous rest window provides a full baseline even if the operator
    // loads immediately. Refresh it while still empty, then freeze on loading.
    if(s.kind==='point'){
      c.samples??=[];
      c.samples.push(sample);
      if(c.since==null)rolling(c.samples,t,120000);
    }
    if(!c.confirmed&&abs(sample.w)<100&&x.stable&&abs(sample.raw-z.local)<(z.full??500000)*.01){
      run.emptyBuffer.push(sample);rolling(run.emptyBuffer,t,5000);
      if(run.emptyBuffer.length>=10)z.local=mid(run.emptyBuffer);
    }
    const near=sample.w>=2450&&sample.w<=3550;
    if(!c.confirmed){
      run.message=near?'Thả tay rồi xác nhận đúng vị trí.':'Đặt đủ ba quả 1 kg rồi xác nhận.';
      return;
    }
    if(c.since==null){
      if(!near||!x.stable){
        run.message=near?'Chờ cân ổn định để bắt đầu ghi…':'Đợi đủ ba quả 1 kg…';
        if(t-c.confirmedAt>90000)run.stop(t,'Chưa thấy tải ổn định. Kiểm tra lại cụm quả.');
        return;
      }
      c.zero=z.local;
      c.signed=x.raw-c.zero;
      if(abs(c.signed)<1000)return run.stop(t,'Không đủ tín hiệu ADC để phân tích.');
      if(z.polarity&&Math.sign(c.signed)!==z.polarity)return run.stop(t,'Chiều tín hiệu ADC đã thay đổi.');
      z.polarity=Math.sign(c.signed);
      z.full??=abs(c.signed);
    }
    if(!near||abs((x.raw-c.zero)/c.signed-1)>.10)return run.stop(t,'Tải thay đổi khi đang đo. Dỡ tải và thực hiện lại.');
  }
  c.since??=t;c.window??=[];c.n=(c.n??0)+1;
  const elapsed=t-c.since;
  c.window.push(sample);
  rolling(c.window,t,s.kind==='baseline'?10000:5000);
  waitFor(run,elapsed,s.duration,blank?'Để mâm trống':'Giữ yên 3 kg');
  if(s.kind==='drift'||s.kind==='recover'){
    const recent=c.window.filter(p=>p.t>=t-1000);
    return measureDrift(run,t,elapsed,mid(recent));
  }
  if(s.kind==='point'&&elapsed>=25000&&c.before==null)c.before=mid(c.window);
  if(elapsed<s.duration)return;
  const raw=mid(c.window);
  const fields={raw,n:c.n,measuredAt:c.since};
  if(blank){
    if(s.kind==='baseline')z.origin=raw;
    z.local=raw;run.emptyBuffer=[...c.window];
    if(z.full)fields.residual=100*(raw-z.origin)/(z.polarity*z.full);
    return run.pass(t,'Nền '+count(raw)+' ADC'+(fields.residual==null?'':' · lệch '+pct(fields.residual)+' biên độ tải'),fields);
  }
  const signal=span(c.window,c.zero);
  Object.assign(fields,{zero:c.zero,signal,early:earlyReading(c,signal),tailChange:100*(signal-abs(c.before-c.zero))/signal,
    base:s.base,last:s.last,mm:s.mm});
  if(z.absolute){
    fields.w=mid(c.window,'w');
    fields.error=Math.round((fields.w-3000)*1000)/1000;
  }
  if(!s.last)return run.finish(t,'recorded','Đã ghi '+count(signal)+' ADC · chờ tâm cuối',fields);
  closeRound(d,s,fields);
  run.finish(t,fields.state,fields.note,fields);
}
