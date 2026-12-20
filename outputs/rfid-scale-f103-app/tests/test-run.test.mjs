import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inflateRawSync} from 'node:zlib';
import {TestRun,stats,summary} from '../test-engine.js';
import {plans,makePlan,weights} from '../test-plans.js';
import {Practice} from '../test-demo.js';
import {workbook} from '../test-xlsx.js';

function drive(plan,until=()=>false){
  const r=new TestRun(plan,true),m=new Practice(r);
  for(let i=0;i<5000&&r.active&&!until(r);i++){
    if(r.step.app)r.ctx.placed=true;
    r.confirm(m.t);m.advance();
  }
  return {r,m};
}
for(const plan of Object.keys(plans))test('guided practice completes '+plan,()=>{
  const {r}=drive(plan),d=r.data;
  assert.equal(d.status,'pass',d.reason);
  assert.equal(d.results.length,d.total);
  assert.ok(d.results.every((r,i)=>r.step===i+1&&r.state==='pass'));
  assert.ok(!JSON.stringify(summary(d)).includes('NaN'));
  if(plan==='qt'){
    assert.equal(d.total,38);
    assert.ok(d.A&&d.B&&d.A!==d.B);
    assert.equal(d.k1,d.candidate);
    assert.equal(d.seq,2);
    assert.ok(d.bill.startsWith('THU-MP-'));
  }else assert.equal(d.k1,undefined);
  if(plan==='rfid')assert.equal(d.results.filter(a=>a.kind==='grid').length,90);
  if(plan==='cycles')assert.equal(new Set(d.results.filter(a=>a.kind==='pair').map(r=>r.note)).size,30);
  if(plan==='creep')assert.equal(d.points.length,16);
  if(plan==='interference')assert.equal(d.results.filter(r=>r.kind==='rfWindow'&&r.n>=300).length,18);
});
test('practice cannot drive the device source',()=>assert.throws(()=>new Practice(new TestRun('qt',false))));
test('three bidirectional series with the available test weights',()=>{
  assert.equal(makePlan('ramp').filter(s=>s.kind==='mass').length,87);
  assert.equal(weights(8600),'5 kg + 3 × 1 kg + 500 g + 100 g');
  assert.equal(weights(2600),'2 × 1 kg + 500 g + 100 g');
  assert.deepEqual(stats([1,2,3]),{mean:2,sd:1,range:2});
});
const k={factor_milli:-243080,revision:0,state:0};
function f(t,w=0,extra={}){
  return {ms:1800000+t,sample:t/100,weight_g:w,valid:1,stable:1,tare_done:1,tare_seq:0,status:0,cal_revision:0,cal_state:0,...extra};
}
function warm(plan='qt'){
  const r=new TestRun(plan,false);
  for(let t=200;t<=1200;t+=200)r.frame(f(t),t,k);
  return r;
}
test('late unload at step 26 waits, legacy timeout resumes a copy with a full new rest',()=>{
  const r=new TestRun('zone',true,{rounds:3}),m=new Practice(r);
  while(r.active&&r.data.index<25){r.confirm(m.t);m.advance();}
  assert.equal(r.step.kind,'rest');
  r.data.demo=false;
  for(let i=0;i<605;i++){
    m.t+=200;
    r.frame(f(m.t,3000,{raw:-609000}),m.t,k);
  }
  assert.equal(r.active,true);
  r.stop(m.t,'Chưa thấy mâm trống. Giữ nguyên dữ liệu và kiểm tra lại.');
  const saved=r.data;
  const x=f(m.t+60000,0,{raw:120000});
  for(const patch of [{tare_seq:1},{ms:200},{raw:-609000},{stable:0}]){
    assert.throws(()=>TestRun.resumeRest(saved,{...x,...patch},k));
  }
  const next=TestRun.resumeRest(saved,x,k);
  const t=next.data.elapsed;
  assert.equal(t,m.t+60000);
  assert.equal(next.data.results.length,25);
  assert.equal(saved.results.length,26);
  assert.equal(saved.status,'stopped');
  assert.notEqual(next.data.id,saved.id);
  for(let i=200;i<=30000;i+=200)next.frame(f(t+i,0,{raw:120000}),t+i,k);
  assert.equal(next.data.index,25);
  next.frame(f(t+30200,0,{raw:120000}),t+30200,k);
  assert.equal(next.data.index,26);
  assert.match(next.step.title,/30 mm về trái/);
});
test('uptime must reach 30 minutes; duplicate ADC frames never qualify',()=>{
  const r=new TestRun('qt',false);
  for(let t=200;t<=2000;t+=200)r.frame(f(t,0,{ms:t}),t,k);
  assert.equal(r.data.index,0);
  for(let t=2200;t<=2600;t+=200)r.frame(f(t,0,{ms:t,sample:20}),t,k);
  assert.equal(r.data.status,'stopped');
});
test('noise is measured over a continuous minute; invalid or disconnected windows are not accepted',()=>{
  let r=warm();
  for(let t=1400;t<61400;t+=200)r.frame(f(t,t===1800?1.1:0),t,k);
  assert.equal(r.data.index,1);r.frame(f(61400),61400,k);
  assert.equal(r.data.status,'fail');assert.equal(r.data.results.at(-1).range,1.1);
  for(const patch of [{valid:0},{cal_revision:1},{tare_seq:1},{ms:1},{status:-1}]){
    r=warm();r.frame(f(1400,0,patch),1400,k);assert.equal(r.data.status,'stopped');
  }
  r=warm();r.tick(1701);assert.equal(r.data.status,'stopped');
  r=warm();r.tick(1300,false);assert.equal(r.data.status,'stopped');
});
test('the tolerance is inclusive; the stable reading beyond it is retained',()=>{
  for(const [w,expected] of [[102.5,'running'],[102.6,'fail']]){
    const r=warm('verify');
    for(let t=1400;t<=3600;t+=200)r.frame(f(t,t<2600?0:w),t,k);
    assert.equal(r.data.status,expected);assert.equal(r.data.results.at(-1).w,w);
  }
});
test('poor corner performance prevents a calibration command',()=>{
  const {r,m}=drive('qt',r=>r.data.index===4);
  r.confirm(m.t);
  for(let i=0;i<6;i++){m.t+=200;r.frame(f(m.t,3005.1),m.t,k);}
  assert.equal(r.data.status,'fail');assert.equal(r.data.k1,undefined);
});
test('a save reply with wrong K, sequence, mass or saved flag is rejected',()=>{
  for(const patch of [{factor_milli:-200},{revision:0},{reference_dg:10000},{saved:0}]){
    const {r,m}=drive('qt',r=>r.step.kind==='save');r.confirm(m.t);
    r.ack(m.t,'save',{state:6,saved:1,reference_dg:50000,revision:1,factor_milli:r.data.candidate,...patch});
    assert.equal(r.data.status,'stopped');assert.equal(r.data.k1,undefined);
  }
});
test('settling frames while rebuilding the filter after calibration are not weighed',()=>{
  const {r,m}=drive('qt',r=>r.data.index===17);
  for(let i=0;i<4;i++){m.t+=200;r.frame(f(m.t,null,{valid:0,cal_revision:1}),m.t,m.k);}
  assert.equal(r.data.index,17);assert.equal(r.data.status,'running');
  for(let i=0;i<10;i++)m.step();
  assert.equal(r.data.index,18);
});
test('out-of-window and single EPC reports cannot count as successful RFID trials',()=>{
  for(const n of [0,1,2]){
    const {r,m}=drive('rfid',r=>r.step.kind==='grid');
    r.tag(r.data.A,4,m.t-1);r.confirm(m.t);
    for(let i=0;i<n;i++)r.tag(r.data.A,4,m.t+100+i);
    for(let i=1;i<=15;i++){
      m.t+=200;
      if(i===15)r.tag(r.data.A,4,m.t);
      r.frame(f(m.t),m.t,k);
    }
    assert.equal(r.data.results.at(-1).hits,n);
    assert.equal(r.data.results.at(-1).state,n===2?'pass':'fail');
  }
});
test('stray tags block negative tests and prevent wrong transactions',()=>{
  for(const kind of ['negative','pair']){
    const {r,m}=drive('qt',r=>r.step.kind===kind);
    if(kind==='negative')r.confirm(m.t);
    r.tag(r.data.B,4,m.t);assert.equal(r.data.status,'fail');assert.equal(r.data.bill,undefined);
  }
});
async function workbookParts(data){
  const bytes=Buffer.from(await (await workbook(data)).arrayBuffer());
  let i=0;const parts={};
  while(bytes.readUInt32LE(i)===0x04034b50){
    const size=bytes.readUInt32LE(i+18),len=bytes.readUInt16LE(i+26);
    const name=bytes.subarray(i+30,i+30+len).toString(),from=i+30+len;
    const data=bytes.subarray(from,from+size);
    parts[name]=(bytes[i+8]===8?inflateRawSync(data):data).toString();
    i=from+size;
  }
  assert.equal(bytes.readUInt32LE(i),0x02014b50);
  return parts;
}
test('XLSX distinguishes manual warm-up skip from 30 minutes measured by F103',async()=>{
  const r=new TestRun('drift3',false);
  r.frame(f(200,0,{ms:200}),200,k);
  assert.ok(r.chooseWarm('skip',200));
  for(let t=400;t<=1400;t+=200)r.frame(f(t,0,{ms:t}),t,k);
  const parts=await workbookParts(r.data);
  assert.match(parts['xl/worksheets/sheet1.xml'],/Bỏ qua theo xác nhận/);
  assert.match(parts['xl/worksheets/sheet1.xml'],/Chưa xác minh đủ 30 phút/);
  assert.match(parts['xl/worksheets/sheet2.xml'],/Người thử bỏ qua chờ/);
  assert.doesNotMatch(parts['xl/worksheets/sheet2.xml'],/Đủ 30 phút theo F103/);
});
test('GĐ2-01 XLSX contains 25 valid result columns, 40 numeric ADC marks and a traceable board time',async()=>{
  const {r}=drive('gd2_01');
  const parts=await workbookParts(r.data);
  const sheet=parts['xl/worksheets/sheet2.xml'];
  assert.match(parts['xl/worksheets/sheet1.xml'],/Khoảng biến thiên 30 s/);
  assert.match(sheet,/autoFilter ref="B5:Z27"/);
  assert.equal((sheet.match(/<x:c r="[B-Z]5"/g)??[]).length,25);
  assert.doesNotMatch(sheet,/r="\[/);
  for(const row of r.data.results.filter(r=>r.marks)){
    for(const [i,sec] of [3,5,10,30].entries()){
      const cell='LMNO'[i]+(5+row.step);
      assert.ok(sheet.includes('<x:c r="'+cell+'" s="2"><x:v>'+row.marks[sec].signal+'</x:v>'));
    }
    assert.ok(sheet.includes('<x:c r="Z'+(5+row.step)+'" s="2"><x:v>'+row.boardAt+'</x:v>'));
  }
});
test('phase 2 workbooks keep the right ADC fields and metadata for each plan',async()=>{
  for(const [key,header,metric] of [['gd2_02','Trễ (% dải)','Trôi 1000 g tăng'],['gd2_03','Biên độ 3 s','Sẵn sàng lần đầu'],['gd2_04','Đỉnh–đỉnh (ADC)','Quét có thẻ 5000 g']]){
    const {r}=drive(key),parts=await workbookParts(r.data);
    const sheet=parts['xl/worksheets/sheet2.xml'],overview=parts['xl/worksheets/sheet1.xml'];
    assert.equal((sheet.match(/<x:c r="[B-Z]5"/g)??[]).length,25);
    assert.ok(sheet.includes(header)&&overview.includes(metric));
    assert.equal(overview.includes('Cách tính ổn nhiệt'),key!=='gd2_03');
    assert.doesNotMatch(sheet+overview,/NaN|undefined|Infinity/);
  }
});
test('offline XLSX has typed numeric cells, exact EPC and source on every sheet',async()=>{
  const {r}=drive('qt');
  const parts=await workbookParts(r.data);
  for(let n=1;n<=4;n++)assert.match(parts['xl/worksheets/sheet'+n+'.xml'],/MÔ PHỎNG/);
  assert.match(parts['xl/worksheets/sheet3.xml'],/<x:autoFilter ref="B5:S\d+"/);
  assert.match(parts['xl/worksheets/sheet3.xml'],/<x:v>5000<\/x:v>/);
  assert.ok(parts['xl/worksheets/sheet4.xml'].includes('<x:t>'+r.data.A+'</x:t>'));
});
