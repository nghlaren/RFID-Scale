// Additional phase 2 surveys. Use gram indications only as placement guards.
const abs=Math.abs;
const fmt=n=>(abs(n)<.00005?0:n).toLocaleString('vi-VN',{maximumFractionDigits:4});
const med=a=>{
  const v=a.slice().sort((x,y)=>x-y),i=Math.floor(v.length/2);
  return (v[i]+v[v.length-1-i])/2;
};
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const validRaw=x=>Number.isInteger(x.raw)&&abs(x.raw)<8388607;
const seconds=x=>x==null?null:x/1000;
export const phaseTwo=p=>['gd2_02','gd2_03','gd2_04'].includes(p);
export function observeCold(run,x,t,k){
  const {data:d,step:s,ctx:c}=run,z=d.diagnostic;
  z.first??=x.ms;
  if(z.first>s.duration)return run.stop(t,'USB nhận mẫu đầu quá muộn. Chưa đánh giá được mốc '+s.duration/1000+' giây. Thử lại khi cân nguội.');
  if(x.tare_done)z.tare??=x.ms;
  const ok=x.valid&&x.status===0&&x.tare_done&&validRaw(x)&&abs(x.weight_g)<50&&x.stable;
  if(ok){
    z.ready??=x.ms;
    c.readings.push({t,ms:x.ms,raw:x.raw});
    c.readings=c.readings.filter(v=>v.ms>=x.ms-1000);
  }else c.readings=[];
  run.progress=Math.min(1,x.ms/s.duration);
  run.message='F103 '+fmt(x.ms/1000)+' s / '+s.duration/1000+' s · '+(ok?'Đã ổn định, chờ lệnh đặt tải.':'Đang lấy nền, không đặt tải.');
  if(x.ms<s.duration)return;
  if(!ok||z.ready>s.duration||z.missed){
    if(z.first>s.duration-500)return run.stop(t,'Chưa đủ dữ liệu khởi động để xác minh. Không đặt tải.');
    z.missed=true;
    run.message='Chưa sẵn sàng đúng mốc. Tiếp tục để trống để ghi thời gian ổn định · '+fmt(x.ms/1000)+' s';
    if(!ok&&x.ms<15000)return;
    return run.fail(t,'Chưa sẵn sàng tại '+s.duration/1000+' giây. Không đặt tải.'+(ok?' Đã thấy ổn định lúc '+fmt(x.ms/1000)+' s.':''));
  }
  if(c.readings.length<2||x.ms>s.duration+500)return run.stop(t,'Thiếu mẫu nền ngay trước mốc thử. Không đặt tải.');
  z.origin=z.local=med(c.readings.map(v=>v.raw));
  run.emptyBuffer=c.readings;
  d.seq=x.tare_seq;d.rev=x.cal_revision;d.k0=k?.factor_milli;
  z.cue=x.ms;
  run.pass(t,'Đã quan sát nền ổn định lúc '+fmt(z.ready/1000)+' s. Đặt tải ngay.',{raw:z.origin,boardAt:z.first,n:c.readings.length});
}
function finishCold(d){
  const load=d.results.find(r=>r.kind==='centerLoad');
  const delay=load.boardAt-d.diagnostic.target;
  const reasons=[];
  if(delay>2000)reasons.push('nhận đủ tải muộn hơn mốc trên 2 giây');
  if(load.firstStable==null)reasons.push('chưa ổn định khi có tải');
  if(load.state==='fail')reasons.push('trôi cuối lượt');
  if(d.results.at(-1).state==='fail')reasons.push('hồi nền');
  if(reasons.length){d.status='fail';d.reason='Cần xem lại · '+reasons.join(', ')+'.';}
  else d.reason='Sẵn sàng tại mốc thử. Đã ghi đáp ứng tải đầu tiên và hồi nền.';
}
function finishSweep(d){
  const a=d.results.filter(r=>r.kind==='sweep'),zero=a[0].raw,full=a.find(r=>r.g===8600).raw-zero;
  if(abs(full)<1000){d.status='stopped';d.reason='Không đủ tín hiệu tham chiếu 8,6 kg.';return;}
  for(const row of a){
    row.zero=zero;row.signal=abs(row.raw-zero);
    row.shift=100*((row.raw-zero)/full-row.g/8600);
    row.limit=100*(row.g<=2500?2.5:5)/8600;
    if(row.direction==='giảm'){
      const up=a.find(v=>v.direction==='tăng'&&v.g===row.g);
      row.h=100*(row.raw-up.raw)/full;
    }
    const reasons=[];
    if(abs(row.shift)>row.limit)reasons.push('lệch đường chuẩn');
    if(abs(row.h??0)>row.limit)reasons.push('trễ');
    if(row.drift!=null&&abs(row.drift)>100*2.5/row.g)reasons.push('trôi ngắn');
    row.state=reasons.length?'fail':'pass';
    row.note='Δ '+fmt(row.shift)+' % toàn dải'+(reasons.length?' · '+reasons.join(', '):'');
  }
}
function finishRF(d){
  const a=d.results.filter(r=>r.kind==='rfWindow');
  const base=g=>mean(a.filter(r=>r.g===g&&r.scan==='B').map(r=>r.raw));
  const full=base(5000)-base(0);
  if(abs(full)<1000){d.status='stopped';d.reason='Thiếu tín hiệu tham chiếu 5 kg.';return;}
  d.diagnostic.full=abs(full);
  for(const [i,r] of a.entries()){
    r.noise=100*r.pp/abs(full);
    const bad=[];
    if(r.state==='fail')bad.push('EPC không đúng bố trí');
    if(r.scan!=='B'){
      const pre=a[i-1],post=a[i+1];
      const p=(r.boardAt-pre.boardAt)/(post.boardAt-pre.boardAt);
      r.reference=pre.raw+p*(post.raw-pre.raw);
      r.shift=100*(r.raw-r.reference)/full;
      if(abs(r.shift)>100*2.5/5000)bad.push('dịch nền');
    }
    if(r.noise>100*2.5/5000)bad.push('dao động');
    r.state=bad.length?'fail':'pass';
    r.note='P–P '+fmt(r.pp)+' ADC'+(r.shift==null?'':' · Δ '+fmt(r.shift)+' %')+(bad.length?' · '+bad.join(', '):'');
  }
}
export function finishSurvey(d){
  if(d.plan==='gd2_03')return finishCold(d);
  if(d.plan==='gd2_02')finishSweep(d);else finishRF(d);
  if(d.status==='stopped')return;
  const bad=d.results.filter(r=>r.state==='fail').length;
  d.status=bad?'fail':'pass';
  d.reason=bad?bad+' bước vượt ngưỡng hoặc sai bố trí. Xem Từng bước trong Excel.':'Đã đạt các ngưỡng sàng lọc ADC của bài thử.';
}
export function observeSurvey(run,x,t,online){
  const {data:d,step:s,ctx:c}=run,rf=s.kind==='rfWindow';
  if(!validRaw(x))return run.stop(t,'Thiếu dữ liệu ADC hoặc tín hiệu bão hòa.');
  if(s.action&&!c.confirmed)return;
  if(rf&&!c.acked)return;
  if(rf&&online!==(s.scan!=='A'))return run.stop(t,'Trạng thái quét đã thay đổi trong khi đo.');
  const near=abs(x.weight_g-s.g)<=(s.g?Math.max(40,.10*s.g):50);
  if(!near){
    c.first=null;
    if(c.recording){
      c.recording=false;c.readings=[];run.progress=0;
      c.retries=(c.retries??0)+1;
    }
    run.message='Kiểm tra lại tải. Đang chờ '+(s.g?s.g+' g tại tâm.':'mâm trống.');
    return;
  }
  if(!rf&&s.g&&d.results.at(-1)?.kind==='sweep'){
      // Neighbouring levels (e.g. 8500 and 8600) overlap in the broad gram guard.
      const prev=d.results.at(-1),origin=d.results[1].raw;
      if(prev.g){
        const ratio=(x.raw-prev.raw)/(prev.raw-origin);
        if(ratio*prev.g/(s.g-prev.g)<.35){
          if(c.recording){c.recording=false;c.readings=[];run.progress=0;c.retries=(c.retries??0)+1;}
          c.first=null;run.message='Chưa thấy thay đổi đủ tải theo chiều '+s.direction+'. Kiểm tra tổng tải và chờ ổn định.';return;
        }
      }
    }
  if(!c.recording){
    if(!rf&&!x.stable){c.first=null;run.message='Chờ tín hiệu ổn định…';return;}
    c.first??=x.ms;
    const wait=(rf?5000:1000)-(x.ms-c.first);
    if(wait>0){run.message='Để yên · bắt đầu ghi sau '+Math.ceil(wait/1000)+' giây';return;}
    c.recording=true;c.begin=x.ms;c.since=t;c.hits=0;c.tags.clear();
  }
  const dt=x.ms-c.begin;
  c.readings.push({dt,raw:x.raw});
  run.progress=Math.min(1,dt/s.duration);
  run.message='Đang ghi ADC · còn '+Math.max(0,Math.ceil((s.duration-dt)/1000))+' giây'+(rf?' · '+c.hits+' báo thẻ':'');
  if(dt<s.duration)return;
  const values=c.readings.map(v=>v.raw);
  const fields={measuredAt:c.since,boardAt:c.begin,n:values.length,retries:c.retries??0};
  if(rf){
    const avg=mean(values);
    const epc=[...c.tags][0];
    const ok=s.scan==='C'?c.hits>=2&&c.tags.size===1&&(!d.A||d.A===epc):!c.hits;
    if(s.scan==='C'&&ok)d.A=epc;
    const sd=Math.sqrt(values.reduce((v,n)=>v+(n-avg)**2,0)/(values.length-1));
    const pp=Math.max(...values)-Math.min(...values);
    run.finish(t,ok?'pass':'fail',ok?'Đã ghi · P–P '+fmt(pp)+' ADC':'EPC không đúng bố trí.',{...fields,raw:avg,sd,pp});
    return;
  }
  const at=until=>med(c.readings.filter(v=>v.dt>until-5000&&v.dt<=until).map(v=>v.raw));
  const raw=at(s.duration);
  if(s.duration===60000){
    const zero=d.results.find(r=>r.kind==='sweep').raw;
    fields.early=at(5000);fields.mid=at(30000);
    if(abs(fields.early-zero)<1000)return run.stop(t,'Không đủ biên độ để đánh giá trôi.');
    fields.drift=100*(raw-fields.early)/(fields.early-zero);
  }
  run.finish(t,'recorded','Đã ghi '+fmt(raw)+' ADC, đối chiếu cuối vòng.',{...fields,raw});
}

export function surveySummary(d,compact){
  const rows=[],z=d.diagnostic;
  if(d.plan==='gd2_03'){
    const p=d.results.find(r=>r.marks),rest=d.results.find(r=>r.kind==='centerRest');
    rows.push(['Mốc thử (s)',seconds(z.target),'Tính theo bộ đếm F103, không theo thời điểm kết nối.'],
      ['USB nhận mẫu đầu (s)',seconds(z.first),'Không quan sát được khoảng trước mẫu này.'],
      ['Thấy TARE hoàn tất (s)',seconds(z.tare),'Quan sát đầu tiên.'],
      ['Sẵn sàng lần đầu (s)',seconds(z.ready),'Mâm trống, hợp lệ, ổn định và đã lấy zero.']);
    if(p){
      if(p.releaseAt!=null)rows.push(['Đánh dấu thả tay (s)',seconds(p.releaseAt),'Thời điểm bấm từ đầu phiên app, không dùng làm mốc bắt đầu đo.']);
      rows.push(['Nhận đủ 3 kg (s)',seconds(p.boardAt),'Từ lúc F103 khởi động.'],
        ['Ổn định sau đặt (s)',seconds(p.firstStable),'Từ lúc phát hiện đủ tải.'],
        ['Nền trước tải (ADC)',p.zero,'Mẫu trống trước tải.']);
      for(const n of [3,5,10,30]){
        rows.push(['Biên độ '+n+' s (ADC)',p.marks[n].signal,'Từ lúc nhận tải.']);
        const warm=d.info.warmRef?.[n];
        if(warm)rows.push(['So với ấm '+n+' s (%)',100*(p.marks[n].signal/warm-1),'So với GĐ2-01 · '+d.info.warmRef.id]);
      }
    }
    if(rest?.residual!=null)rows.push(['Dư nền 60 s (%)',rest.residual,'So với trước đặt.']);
    return rows;
  }
  const sweep=d.plan==='gd2_02';
  const a=d.results.filter(r=>r.raw!=null&&r.kind===(sweep?'sweep':'rfWindow'));
  rows.push([sweep?'Mốc đã ghi':'Cửa sổ đã ghi',a.length,sweep?'29 lần ghi trong một vòng.':'10 cửa sổ, mỗi cửa sổ 60 giây.']);
  const peak=(label,key,note)=>{
    const max=a.filter(r=>r[key]!=null).sort((x,y)=>abs(y[key])-abs(x[key]))[0];
    if(max)rows.push([label,abs(max[key]),note+' · '+max.g+' g '+(max.direction??max.scan)]);
  };
  if(sweep){
    peak('Lệch lớn nhất (% dải)','shift','Theo đường 0–8,6 kg');
    peak('Trễ lớn nhất (% dải)','h','Giảm trừ tăng');
    for(const r of a.filter(r=>r.drift!=null))rows.push(['Trôi '+r.g+' g '+r.direction+' (%)',r.drift,'Cuối 60 s so với 5 s đầu.']);
  }else{
    peak('Đỉnh–đỉnh lớn nhất (%)','noise','So với biên độ 5 kg');
    for(const r of a.filter(r=>r.shift!=null))rows.push([(r.scan==='A'?'Dừng quét':'Quét có thẻ')+' '+r.g+' g (%)',r.shift,'So với quét trống nội suy.']);
    if(!compact)rows.push(['Biên độ 5 kg (ADC)',z.full,'Chênh giữa hai nhóm quét trống.']);
  }
  return rows;
}
