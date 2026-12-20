import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TestRun,summary} from '../test-engine.js';

const k={factor_milli:-243080,revision:2,state:0};
const epc='000000000000000000000012';
function drive(plan,{info={},start=plan==='gd2_03'?0:1800000,change=()=>{},tag=true}={}){
  const run=new TestRun(plan,false,info);
  run.tick(8000);
  // Only a cold run can wait for USB indefinitely. The first warm frame resumes a paused gate.
  for(let i=200;i<1600000&&run.active;i+=200){
    const s=run.step,c=run.ctx,t=8000+i,g=s.g??0;
    const x={ms:start+i,sample:i/100,valid:1,tare_done:1,tare_seq:0,cal_revision:2,
      status:0,stable:1,cal_state:0,weight_g:g*.97,raw:-119000-g*238};
    change(x,s,t-c.start,run);
    if(s.action&&!c.confirmed){run.confirm(t);c.acked=true;}
    if(tag&&s.scan==='C')run.tag(epc,4,t);
    run.frame(x,t,k,s.scan!=='A');
  }
  assert.equal(run.active,false,run.message);
  return run.data;
}
test('one uncalibrated ADC sweep includes ascending and descending short holds',()=>{
  const d=drive('gd2_02');
  assert.equal(d.status,'pass');assert.equal(d.results.length,30);
  const rows=d.results.slice(1);
  assert.deepEqual(rows.filter(r=>r.drift!=null).map(r=>r.g),[1000,5000,5000,1000]);
  assert.ok(rows.every(r=>Math.abs(r.shift)<1e-7&&r.end-r.measuredAt===(r.drift!=null?60000:30000)));
  assert.equal(rows.filter(r=>r.h!=null).length,14);
  assert.equal(d.k1,undefined);
});
test('wrong adjacent level waits; short drift and hysteresis are evaluated after full sweep',()=>{
  const d=drive('gd2_02',{change(x,s,t){
    if(s.g===8600&&t<4000)x.raw=-119000-8500*238;
    if(s.g===1000&&s.direction==='giảm'&&t>30000)x.raw-=2600;
  }});
  assert.equal(d.index,d.total);
  assert.equal(d.status,'fail');
  const top=d.results.find(r=>r.g===8600);
  assert.ok(top.measuredAt-top.start>=4000);
  const p=d.results.find(r=>r.g===1000&&r.direction==='giảm');
  assert.ok(p.h>p.limit&&p.drift>0.25);
});
test('cold start separates USB timing, TARE, first ready, load and first stable, without warm-up',()=>{
  const info={target:5,warmRef:{id:'prior',30:714000}};
  const d=drive('gd2_03',{info,change(x,s,t){
    if(x.ms<1600)Object.assign(x,{valid:0,tare_done:0,weight_g:null});
    if(x.ms<2400||s.kind==='centerLoad'&&t<1200)x.stable=0;
  }});
  assert.equal(d.status,'pass');assert.equal(d.warm,undefined);
  assert.equal(d.diagnostic.tare,1600);assert.equal(d.diagnostic.ready,2400);
  assert.equal(d.results[1].boardAt,5200);assert.equal(d.results[1].firstStable,1000);
  assert.equal(summary(d).find(r=>r[0]==='So với ấm 30 s (%)')[1],0);
});
test('missed USB is inconclusive; late readiness fails with observed time; delayed load is flagged',()=>{
  const late=drive('gd2_03',{start:3300});
  assert.equal(late.status,'stopped');assert.match(late.reason,/USB/);
  const slow=drive('gd2_03',{change(x){if(x.ms<4200)x.stable=0;}});
  assert.equal(slow.status,'fail');assert.equal(slow.diagnostic.ready,4200);
  assert.equal(slow.results.length,1);
  const placed=drive('gd2_03',{change(x,s,t){if(s.g&&t<3000){x.weight_g=0;x.raw=-119000;}}});
  assert.equal(placed.status,'fail');assert.match(placed.reason,/muộn/);
});
test('RFID ablation compares ten complete ADC windows and subtracts a linear background',()=>{
  const d=drive('gd2_04',{change(x,s,t){if(s.scan)x.raw+=Math.round(x.ms/1000)+(s.scan==='C'?119:0);}});
  assert.equal(d.status,'pass');assert.equal(d.A,epc);
  const a=d.results.slice(1);
  assert.equal(a.length,10);assert.ok(a.every(r=>r.n===301));
  for(const r of a.filter(r=>r.scan==='C'))assert.ok(Math.abs(r.shift+.01)<.0001);
});
test('missing tag, foreign reports or an excessive shift fail even though all windows finish',()=>{
  for(const options of [{tag:false},{change(x,s,t,r){if(s.scan==='B')r.tag(epc,4,t);}},
    {change(x,s){if(s.scan==='A')x.raw+=1400;}}]){
    const d=drive('gd2_04',options);
    assert.equal(d.status,'fail');assert.equal(d.index,d.total);
  }
});
