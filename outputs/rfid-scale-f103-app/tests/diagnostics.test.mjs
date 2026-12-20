import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TestRun,summary} from '../test-engine.js';
import {positionResult} from '../test-diagnostics.js';
import {makePlan} from '../test-plans.js';

function runTest(plan,options={},adjust=()=>{}){
  const r=new TestRun(plan,false,options),k={factor_milli:-243080,revision:0,state:0};
  for(let t=200;t<=7200000&&r.active;t+=200){
    const s=r.step,load=s.kind==='point'||s.kind==='drift',age=t-r.ctx.start;
    // Deliberately wrong indicated mass. Ratios must use channel G only.
    const sample={ms:t+1800000,sample:t/100,weight_g:load?2938:17,stable:1,valid:1,status:0,
      tare_done:1,tare_seq:2,cal_state:0,cal_revision:0,raw:-125000-(load?720000:0)};
    adjust(sample,s,age,r);
    if(!r.active)break;
    r.frame(sample,t,k);
    if(s===r.step&&load&&!r.ctx.confirmed)r.confirm(t);
  }
  assert.ok(!r.active,'the test must terminate');
  return r.data;
}
test('mirror the original route and include two center references',()=>{
  assert.deepEqual(makePlan('reverse').filter(s=>s.kind==='point').map(s=>s.pos),[4,6,8,2,0,4]);
  assert.deepEqual(makePlan('corner').filter(s=>s.kind==='point').map(s=>s.pos),Array(3).fill([4,0,2,8,6,4]).flat());
  assert.equal(makePlan('zone',{rounds:3}).filter(s=>s.kind==='point').length,42);
});
test('relative evaluation ignores the wrong absolute calibration and subtracts each local zero',()=>{
  const d=runTest('reverse',{},(x,s,t,r)=>{
    const i=Math.floor((r.data.index-1)/2);
    x.raw-=Math.max(0,i)*600;
  });
  const points=d.results.filter(r=>r.kind==='point');
  assert.equal(d.status,'pass');
  assert.ok(points.every(p=>p.shift===0&&p.signal===720000&&p.w==null&&p.error==null&&p.earlyShift===0));
  assert.equal(d.k1,undefined);
  assert.ok(!summary(d).some(([key])=>key.includes('Sai số tuyệt đối')));
  const calibrated=runTest('reverse',{absolute:true});
  assert.equal(calibrated.status,'fail');
  assert.equal(calibrated.results.find(p=>p.kind==='point').error,-62);
});
test('all corners recorded after an outlier and two-center normalization',()=>{
  const d=runTest('reverse',{},(x,s)=>{
    if(s.last)x.raw-=1000;
    if(s.pos===8)x.raw-=7700;
    if(s.pos===0)x.raw+=6500;
  });
  assert.equal(d.status,'fail');assert.equal(d.index,d.total);
  const result=positionResult(d);
  assert.equal(result.offsets.length,4);
  assert.equal(result.max.pos,'góc trước phải');
  assert.equal(result.max.reference,720500);
  assert.equal(result.offsets.filter(p=>p.state==='fail').length,2);
});
test('do not jump over a failed ring, even if the outer points pass',()=>{
  const d=runTest('zone',{rounds:3},(x,s)=>{
    if(s.round===2&&s.mm===20&&s.pos===3)x.raw-=1800;
  });
  assert.equal(d.index,d.total);
  assert.equal(d.status,'fail');
  assert.equal(positionResult(d).distance,10);
  assert.equal(positionResult(d).offsets.length,36);
});
test('changed reference or incomplete run must not return a usable distance',()=>{
  const d=runTest('zone',{},(x,s)=>{if(s.last)x.raw-=1800;});
  assert.equal(positionResult(d).referenceOK,false);
  assert.equal(positionResult(d).distance,undefined);
  const stop=runTest('zone',{rounds:3},(x,s,t,r)=>{if(s.round===2)r.stop(r.at);});
  assert.equal(stop.status,'stopped');
  assert.equal(positionResult(stop).distance,undefined);
});
test('continued motion during the end of a placement is flagged',()=>{
  const d=runTest('reverse',{},(x,s,t)=>{if(s.pos===8&&t>25000)x.raw-=900;});
  assert.match(positionResult(d).max.note,/còn trôi/);
});
test('drift failure still leads to a full recovery recording, without use of mass error',()=>{
  const d=runTest('drift3',{},(x,s,t)=>{
    if(s.kind==='drift'&&t>=1000000)x.raw-=720;
    if(s.kind==='recover'&&t<40000)x.raw-=2000;
  });
  assert.equal(d.status,'fail');assert.equal(d.index,d.total);
  assert.equal(d.diagnostic.points.length,16);
  assert.equal(d.diagnostic.max,.1);assert.equal(d.diagnostic.late,.1);
  assert.ok(d.diagnostic.returnAt>=39&&d.diagnostic.returnAt<=41);
  assert.equal(d.results.at(-1).state,'pass');
});
test('transient return cannot pass as stable final recovery',()=>{
  const d=runTest('drift3',{},(x,s,t)=>{if(s.kind==='recover'&&t>=595000)x.raw-=1000;});
  assert.equal(d.diagnostic.returnAt,0);assert.equal(d.status,'fail');
  assert.equal(d.results.at(-1).state,'fail');
});
test('premature removal, hardware tare or missing raw sample interrupt diagnostics',()=>{
  for(const patch of [{weight_g:0,raw:-125000},{tare_seq:3},{raw:undefined},{raw:8388607}]){
    const d=runTest('drift3',{},(x,s,t)=>{if(s.kind==='drift'&&t>5000)Object.assign(x,patch);});
    assert.equal(d.status,'stopped');assert.ok(!d.diagnostic.done);
  }
});
