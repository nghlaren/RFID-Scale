import {ALL,knots,sourceId} from './compare-chain.js';
import {replayTrace,eventName} from './trace-v0.js';

export const versions=['V0 · Hiện tại','V1 · Lọc','V2 · Bù nền','V3 · Ổn định','V4 · Giữ số','V5 · Đa điểm'];
export const fmtValue=v=>v==null?'—':v.toLocaleString('vi-VN',{maximumFractionDigits:2});
function change(a,b,places=2){
  if(a==null||b==null)return 'chưa đủ dữ liệu';
  const f=x=>x.toLocaleString('vi-VN',{maximumFractionDigits:places});
  return f(a)+' → '+f(b);
}
const valid=a=>a.filter(Number.isFinite);
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
function median(a){
  if(!a.length)return null;
  const z=a.slice().sort((a,b)=>a-b);
  return (z[Math.floor((a.length-1)/2)]+z[Math.floor(a.length/2)])/2;
}
function sd(a){
  if(a.length<2)return null;
  const m=mean(a);
  return Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/(a.length-1));
}
function tolerance(g){return g<=2500?2.5:5;}
const untrained=g=>!knots.includes(g);

function observation(q,i){
  const {x,result:{a,b,extra:c}}=q;
  const value=[a.value,b.value,c.v2,c.v3,c.v4,c.outside?null:c.v5][i];
  const locked=[a.locked,b.locked,c.locks&1,c.locks&2,c.locks&4,c.locks&4][i];
  const event=[a.event,b.event,c.event2,c.event3,c.event4,c.event4][i];
  // Convert only the comparison column to the same two-point reference.
  // Actual live readings are retained separately and never drive target assignment.
  const normalized=i===5?value:value*Math.abs(x.factor)*8600/2048213;
  return {ms:x.ms,value,normalized,locked:!!locked,event};
}
function measure(r,hold,i){
  const seq=hold.map(q=>observation(q,i));
  const first=seq.find(p=>p.locked);
  const tail=seq.filter(p=>((r.endMs-p.ms)>>>0)<5000);
  const steady=seq.filter(p=>((p.ms-r.beginMs)>>>0)>=1000);
  const deltas=[];
  for(let j=1;j<steady.length;j++){
    const a=steady[j-1].normalized,b=steady[j].normalized;
    if(a!=null&&b!=null)deltas.push(b-a);
  }
  const end=tail.every(p=>p.normalized!=null)?median(tail.map(p=>p.normalized)):null;
  const err=first?.normalized!=null?first.normalized-r.g:null;
  const opened=seq.filter(p=>p.event&6);
  return {i,r,first:first?.value??null,output:first?.normalized??null,err,end,
    lastError:end==null?null:end-r.g,ok:err==null?null:Math.abs(err)<=tolerance(r.g),
    time:first?(r.step===1?0:((first.ms-r.beginMs)>>>0)):null,opens:opened.length,
    firstOpen:opened.length?((opened[0].ms-r.beginMs)>>>0):null,jitter:sd(deltas),
    direction:i===5&&first?(hold[seq.indexOf(first)].result.extra.down?'giảm':'tăng'):null,
    issue:first==null?'Chưa khóa':err==null?'Ngoài dải':null};
}

export function compareAll(d){
  const replay=replayTrace(d,ALL);
  const groups=[];
  for(const r of d.results){
    if(r.state!=='pass')continue;
    const hold=replay.rows.slice(r.first-1,r.last);
    if(hold.length!==r.n||hold.some(q=>q.fault||q.x.step!==r.step||q.x.hold!==r.first))continue;
    const usable=hold.filter(q=>q.result);
    if(!usable.length)continue;
    groups.push(versions.map((_,i)=>measure(r,usable,i)));
  }
  const full=d.status==='pass'&&!replay.error&&groups.length===d.total&&d.frames.length===d.results.at(-1)?.last;
  const paired=groups.filter(row=>row[0].r.g>0&&row.every(m=>m.err!=null));
  const targets=groups.filter(row=>row[0].r.g>0).length;
  const summary=versions.map((name,i)=>{
    const all=groups.map(row=>row[i]);
    const tested=paired.map(row=>row[i]);
    const errors=tested.map(m=>Math.abs(m.err));
    const times=valid(all.filter(m=>m.r.step>1).map(m=>m.time));
    const zero=valid(all.filter(m=>!m.r.g&&m.r.step>1).map(m=>m.lastError)).map(Math.abs);
    const mae=mean(errors);
    const previous=i?mean(paired.map(row=>Math.abs(row[i-1].err))):null;
    return {name,mae,delta:mae==null||previous==null?null:mae-previous,
      worst:errors.length?Math.max(...errors):null,ok:tested.filter(m=>m.ok).length,
      zero:median(zero),opens:all.reduce((s,m)=>s+m.opens,0),time:median(times),
      pre:times.filter(t=>t===0).length,late:times.filter(t=>t>2000).length,
      unscored:all.filter(m=>m.issue).length,jitter:median(valid(all.map(m=>m.jitter))),
      newMass:mean(tested.filter(m=>untrained(m.r.g)).map(m=>Math.abs(m.err)))};
  });
  const texts=[];
  if(!full)texts.push(replay.error||'Phiên chưa đủ dữ liệu. Chỉ hiển thị các bước trọn vẹn.');
  if(full&&paired.length){
    const best=summary.reduce((a,b)=>a.mae<=b.mae?a:b);
    texts.push('Sai lệch tuyệt đối trung bình nhỏ nhất ở '+best.name+' · '+fmtValue(best.mae)+' g trên '+paired.length+'/'+targets+' bước có tải so được.');
    const [a,b,c,d3,e,v]=summary;
    texts.push('V1 lọc nhiễu · Dao động giữa hai mẫu liên tiếp (SD, g) '+change(a.jitter,b.jitter,4)+'.');
    texts.push('V2 bù nền · Dư nền sau dỡ (g) '+change(b.zero,c.zero)+'.');
    texts.push('V3 ổn định · Thời gian khóa trung vị (ms) '+change(c.time,d3.time,0)+'. Số bước khóa sau 2 giây '+change(c.late,d3.late)+'.');
    texts.push('V4 giữ số · Số lần mở lại '+change(d3.opens,e.opens)+'. Dao động giữa hai mẫu (SD, g) '+change(d3.jitter,e.jitter,4)+'.');
    texts.push('V5 đa điểm · MAE (g) '+change(e.mae,v.mae)+'. Riêng 600 và 1.600 g, MAE (g) '+change(e.newMass,v.newMass)+'.');
    if(paired.length<targets)texts.push('Còn '+(targets-paired.length)+' bước không đủ 6 số chốt hợp lệ. Xem lý do ở Từng bước.');
  }else if(full)texts.push('Không có bước tải đủ 6 giá trị để đối chiếu.');
  return {replay,groups,summary,full,paired:paired.length,targets,texts};
}
export function comparisonSheets(d){
  const report=compareAll(d),{replay,groups,summary,full,paired,targets,texts}=report;
  const steps=['Bước','Tải (g)','Thao tác','Phiên bản','Thả tay PC (ms)','Bắt đầu F103 (ms)','Kết thúc (ms)','Từ mẫu','Đến mẫu','Mẫu giữ','Khóa (ms)','Số thực tế lúc khóa (g)','Quy đổi so sánh (g)','Lệch (g)','Ngưỡng ±g','Xét riêng','Đủ 6 nhánh','Trung vị cuối (g)','Lệch cuối (g)','Mở khi giữ','Mở đầu (ms)','SD chênh (g)','Chiều V5','Mốc ngoài bảng'];
  const rows=groups.flatMap(group=>group.map(m=>{
    const r=m.r;
    return [r.step,r.g,r.title,versions[m.i],r.confirmedAt,r.beginMs,r.endMs,r.first,r.last,r.n,
      m.time,m.first,m.output,m.err,tolerance(r.g),m.issue??(m.ok?'Trong ngưỡng':'Vượt ngưỡng'),
      group.every(v=>v.err!=null)?1:0,m.end,m.lastError,m.opens,m.firstOpen,m.jitter,m.direction,+untrained(r.g)];
  }));
  const frames=['Bước','PC (ms)','F103 (ms)','Mẫu ADC','Thứ tự','Lượt giữ','ADC thô','Nền (ADC)','K','P–P (g)','Ô vòng','Cờ gốc','TARE','Lần CAL','CAL','Mã luồng','Nhánh','Neo V0','Neo V1','Đối chiếu',
    'Bù nền (g)','Đang bù','Δ 5 khoảng (g)','V5 giảm tải','Ngoài dải V5',
    ...versions.flatMap((_,i)=>['V'+i+' (g)','Khóa V'+i,'Sự kiện V'+i])];
  const records=replay.rows.map(({x,result,fault})=>{
    const c=x.extra;
    const rec=[x.step,x.t,x.ms,x.sample,x.ordinal,x.hold,x.raw,x.zero,x.factor,x.pp,x.slot,x.flags,x.tare,x.revision,x.calState,x.token,x.mask,x.lockValue,x.trialLock,
      fault||(result?'Khớp':'Khởi tạo'),c?.correction,c?.tracking,c?.trend,c?.down,c?.outside];
    const vals=[x.mean,x.trialValue,c?.v2,c?.v3,c?.v4,c?.outside?null:c?.v5];
    const states=[x.flags&4,x.flags&8,c?.locks&1,c?.locks&2,c?.locks&4,c?.locks&4];
    const events=[x.event,x.trialEvent,c?.event2,c?.event3,c?.event4,c?.event4];
    vals.forEach((v,i)=>rec.push(v,+!!states[i],eventName(events[i])));
    return rec;
  });
  const notes=[
    ['Phạm vi',full?'Đủ phiên':'Một phần','Đạt chỉ xác nhận thu và phát lại dữ liệu. Không phê duyệt hệ số.'],
    ...texts.map(t=>['So sánh','Trong phiên',t]),
    ['Bước có tải ghép cặp',paired+'/'+targets,'MAE chỉ xét bước có tải đủ sáu số đầu tiên đã khóa trong dải.'],
    ['Tham chiếu',sourceId,'V0–V4 quy về đường 0–8,6 kg của GĐ2-02. V5 dùng nội suy theo chiều.'],
    ['Đơn vị','Gam danh định','Không dùng K cũ để kết luận độ chính xác tuyệt đối. SD chênh tính sau giây đầu.'],
    ['Mốc khóa','Sau xác nhận','0 nếu đã khóa. Trống nếu chưa khóa. Số thực tế là đầu ra gốc khi cờ khóa bật.'],
    ['Đánh giá','±2,5 g / ±5 g','Đến 2.500 g và trên 2.500 g. Mốc 600 và 1.600 g nằm ngoài bộ điểm dựng bảng.'],
    ['V5','Cờ theo V4','Bù phần tín hiệu theo chiều so với mốc đã khóa. Không ngoại suy trên đỉnh bảng.'],
    ['Trung vị cuối','5 giây cuối','Chỉ xét đợt giữ hoàn tất. Đếm số lần mở trong lúc giữ.']
  ];
  for(const v of summary)notes.push(
    [v.name+' · MAE (g)',v.mae,'Lớn nhất '+fmtValue(v.worst)+' g · trong ngưỡng '+v.ok+'/'+paired+' · Δ MAE so bản trước '+fmtValue(v.delta)+' g'],
    [v.name+' · 600 và 1.600 g',v.newMass,'MAE trên các mức tải không dùng làm điểm nội suy.'],
    [v.name+' · dư nền (g)',v.zero,'Trung vị trị tuyệt đối nền sau dỡ. SD chênh trung vị '+fmtValue(v.jitter)+' g.'],
    [v.name+' · khóa (ms)',v.time,'Trung vị · đã khóa '+v.pre+' · quá 2 s '+v.late+' · mở lại '+v.opens+' · thiếu/ngoài dải '+v.unscored]);
  return {steps,frames,rows,records,notes};
}
