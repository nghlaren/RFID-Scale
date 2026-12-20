import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TestRun} from '../test-engine.js';
import {WarmClock,warmRows,WARM_MS} from '../test-warmup.js';

const k={factor_milli:-243080,revision:0,state:0};
function send(r,t,ms,opts={}){
  r.frame({ms,sample:Math.floor(ms/100),tare_seq:0,valid:1,stable:1,status:0,
    tare_done:1,cal_state:0,cal_revision:0,raw:120000,weight_g:0,...opts},t,k);
}

test('late TARE keeps warm-up and accepts a fresh tare sequence',()=>{
  const r=new TestRun('drift3',false);
  for(let t=200;t<=25000;t+=200)send(r,t,1660000+t);
  for(let t=25200;t<=27200;t+=200)send(r,t,1660000+t,{valid:0,tare_done:0,tare_seq:1});
  send(r,27400,1687400,{tare_seq:1});
  assert.equal(r.preparing,true);
  assert.equal(r.warm.remaining,112600);
  assert.match(r.data.warm.events[0][1],/TARE/);
});

test('RESET after USB interruption offers previous time but requires confirmation',()=>{
  const r=new TestRun('drift3',false);
  send(r,200,1660000);
  r.tick(1200,false);
  assert.ok(r.preparing&&r.ctx.paused);
  assert.equal(r.chooseWarm('skip',1200),false);
  send(r,2000,200);
  assert.equal(r.warm.remaining,WARM_MS-200);
  const prior=r.warm.offer;
  assert.equal(prior.age,1660000);
  assert.equal(r.chooseWarm('resume',2000),true);
  const restored=r.warm.remaining;
  assert.ok(restored<=140000);
  send(r,2200,400);
  assert.equal(r.warm.remaining,restored-200);
  assert.equal(r.data.warm.source,'resume');
  assert.match(warmRows(r.data)[0][1],/xác nhận/);
  const again=new TestRun('drift3',false,{},new Date(),r.warm.record);
  send(again,200,300);
  assert.equal(again.warm.offer.age,WARM_MS-restored+200);
  assert.equal(again.chooseWarm('restart',200),true);
  assert.equal(again.warm.remaining,WARM_MS-300);
  assert.equal(again.warm.offer,null);
});

test('resume counts the disconnected interval once, then uses only board time',()=>{
  const clock=new WarmClock({at:5000,age:1700000});
  clock.observe(3000,100,10000);
  assert.equal(clock.choose('resume',300,10200),true);
  clock.observe(4000,2100,900000);
  assert.equal(clock.remaining,94000);
  assert.equal(clock.choose('resume',2100,900000),false);
  clock.observe(98000,96100,994000);
  assert.equal(clock.remaining,0);
});

test('manual skip still waits for valid stable zero and does not credit any skipped time',()=>{
  const r=new TestRun('drift3',false);
  assert.equal(r.chooseWarm('skip',0),false);
  send(r,200,200);
  assert.equal(r.chooseWarm('skip',200),true);
  for(let t=400;t<=1600;t+=200)send(r,t,t,{weight_g:3000});
  for(let t=1800;t<=3000;t+=200)send(r,t,t,{stable:0});
  for(let t=3200;t<=4400;t+=200)send(r,t,t,{valid:0,tare_done:0});
  assert.ok(r.preparing);
  for(let t=4600;t<=5600;t+=200)send(r,t,t);
  assert.equal(r.data.index,1);
  assert.equal(r.warm.record.age,5600);
  assert.equal(r.chooseWarm('skip',5600),false);
  assert.match(r.data.results[0].note,/bỏ qua/);
  assert.match(warmRows(r.data)[0][1],/Bỏ qua/);
  assert.equal(warmRows(r.data)[2][1],5.6);
  const again=new WarmClock(r.warm.record);
  again.observe(5800,100);
  assert.equal(again.remaining,WARM_MS-5800);
  r.tick(6600);
  assert.equal(r.data.status,'stopped');
});

test('continuing board uptime works without manual recovery; stale data cannot authorize a skip',()=>{
  const r=new TestRun('drift3',false);
  send(r,200,WARM_MS-2000);
  assert.equal(r.chooseWarm('skip',1200),false);
  r.tick(1200);
  send(r,2200,WARM_MS);
  assert.equal(r.warm.offer,null);
  assert.ok(r.preparing);
  for(let t=2400;t<=3200;t+=200)send(r,t,WARM_MS+t-2200);
  assert.equal(r.data.index,1);
  assert.equal(r.data.warm.source,'board');
  assert.deepEqual(warmRows({}),[]);
});
