import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TestRun,summary} from '../test-engine.js';
import {centerStats} from '../test-center.js';

function drive(change=()=>{}){
  const r=new TestRun('gd2_01',false,{absolute:true,rounds:1});
  const k={factor_milli:-243080,revision:1,state:0};
  for(let t=200;t<1600000&&r.active;t+=200){
    const s=r.step,load=s.kind==='centerLoad',age=t-r.ctx.start;
    const x={sample:t/100,ms:t+1800000,valid:1,stable:+(age>4000||!load),tare_done:1,tare_seq:2,
      status:0,cal_revision:1,cal_state:0,weight_g:load?2923:12,raw:load?-832000:-120000};
    change(x,s,age,r);
    r.frame(x,t,k);
  }
  assert.ok(!r.active,r.message);
  return r.data;
}
test('GĐ2-01 measures from automatic detection with an uncalibrated indication, even before stable',()=>{
  const d=drive((x,s,t)=>{
    if(s.kind==='centerLoad'){
      if(t<=3000)x.raw+=900;
      else if(t<=5000)x.raw+=500;
      else if(t<=10000)x.raw+=300;
      x.raw-=s.round*10;
    }
  });
  assert.equal(d.status,'pass');
  assert.equal(d.total,22);
  assert.equal(d.diagnostic.absolute,false);
  assert.equal(d.results[1].end-d.results[1].measuredAt,60000);
  const loads=d.results.filter(r=>r.marks);
  assert.equal(loads.length,10);
  assert.ok(loads.every(r=>r.end-r.measuredAt===30000&&r.firstStable===4000));
  assert.deepEqual(Object.values(loads[0].marks).map(m=>m.signal),[711110,711510,711710,712010]);
  assert.equal(centerStats(d)[0].stable,0);
  assert.equal(centerStats(d)[1].stable,10);
  assert.equal(centerStats(d)[3].mean,712055);
  assert.ok(Math.abs(centerStats(d)[3].sd-30.2765)<.001);
  assert.ok(d.results.filter(r=>r.kind==='centerRest').every(r=>r.end-r.measuredAt===60000));
  assert.equal(d.k1,undefined);
});
test('local baseline follows the last unloaded interval and keeps the initial zero for audit',()=>{
  const d=drive((x,s)=>{
    if(s.round)x.raw-=400*(s.round-(s.kind==='centerLoad'?1:0));
  });
  assert.equal(d.status,'pass');
  assert.equal(d.results.at(-2).zero,-123600);
  assert.equal(d.results.at(-2).signal,712000);
  assert.equal(d.results.at(-1).residual,100*400/712000);
  assert.equal(d.results.at(-1).originShift,100*4000/712000);
});
test('failure of repeatability alone fails the run after all ten complete',()=>{
  const d=drive((x,s)=>{if(s.kind==='centerLoad'&&s.round===9)x.raw-=1800;});
  assert.equal(d.status,'fail');
  assert.equal(d.index,22);
  assert.match(d.reason,/độ lặp/);
  assert.ok(d.results.every(r=>r.state==='pass'));
});
test('drift and zero return failures do not abort later rounds',()=>{
  const d=drive((x,s,t)=>{
    if(s.kind==='centerLoad'&&s.round===3&&t>25200)x.raw-=850;
    if(s.kind==='centerRest'&&s.round===8)x.raw-=1000;
  });
  assert.equal(d.index,22);
  assert.equal(d.status,'fail');
  assert.match(d.reason,/trôi cuối lượt.*hồi nền/);
  assert.ok(d.results[6].tailChange>.08334);
  assert.ok(d.results[17].residual>.08334);
});
test('delayed unload, removal during hold, and interrupted blank restart full windows',()=>{
  const d=drive((x,s,t,r)=>{
    if(s.round!==2)return;
    if(s.kind==='centerLoad'&&(r.ctx.retry||t===5200)){
      x.weight_g=0;x.raw=-120000;
    }
    if(s.kind==='centerRest'&&(t<=125000||t===130000)){
      x.weight_g=2920;x.raw=-832000;
    }
  });
  assert.equal(d.status,'pass');
  assert.equal(d.results[4].retries,1);
  assert.equal(d.results[4].end-d.results[4].measuredAt,30000);
  assert.equal(d.results[5].retries,1);
  assert.ok(d.results[5].delay>130000);
  assert.equal(d.results[5].end-d.results[5].measuredAt,60000);
});
test('TARE, bad ADC, changes in K and gaps cannot generate a passing report',()=>{
  for(const patch of [{tare_seq:3},{raw:null},{cal_revision:2},{ms:0},{valid:0}]){
    const d=drive((x,s)=>{if(s.round===2)Object.assign(x,patch);});
    assert.equal(d.status,'stopped');
    assert.equal(centerStats(d)[0].n,1);
    assert.equal(centerStats(d)[0].range,null);
    assert.ok(!JSON.stringify(summary(d)).includes('NaN'));
  }
});
