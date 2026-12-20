import {test} from 'node:test';
import assert from 'node:assert/strict';
import {V1,Replay,traceCommand,filterSummary,replayTrace,compareSteps} from '../trace-v0.js';
import {TestRun} from '../test-engine.js';
import {Practice} from '../test-demo.js';
import {traceSheets} from '../trace-export.js';
import {makePlan} from '../test-plans.js';

function demo(plan){
  const r=new TestRun(plan,true),p=new Practice(r);
  for(let i=0;i<500&&r.active;i++){r.confirm(p.t);p.advance();}
  assert.equal(r.data.status,'pass',r.data.reason);
  return r.data;
}
test('V1 is exclusive, bypasses transients and restarts after three quiet samples',()=>{
  assert.equal(traceCommand(5,V1,true)[2],16);
  assert.throws(()=>traceCommand(5,17,true));
  assert.throws(()=>new Replay(24));
  const replay=new Replay(V1);
  let n=0;
  function input(raw){
    const x={raw,slot:n%8,ms:86*n++,zero:0,factor:8,mask:0,lockValue:0};
    return replay.push(x);
  }
  for(let i=0;i<8;i++)assert.equal(input(0),null);
  input(8);input(8);
  const quiet=input(8);
  assert.equal(quiet.a.value,3/8);
  assert.equal(quiet.b.value,2/8);
  for(let i=0;i<9;i++){
    const q=input(28);
    if(i<7)assert.ok(q.pp>=2.5);
    assert.equal(q.a.value,q.b.value);
  }
  const q=input(36);
  assert.notEqual(q.a.value,q.b.value);
});
test('V1 screen retains all seven transitions and does not change V0 reference holds',()=>{
  const seconds=key=>makePlan(key).map(x=>x.duration/1000);
  assert.deepEqual(seconds('gd3_00'),[10,30,30,30,30,30,30]);
  assert.deepEqual(seconds('gd3_01'),[10,10,17,11,30,15,22]);
  const d=demo('gd3_01');
  assert.equal(d.info.mask,V1);
  assert.deepEqual(d.results.map(r=>r.g),[0,3000,0,1000,3000,1000,0]);
  const q=replayTrace(d);
  assert.equal(q.error,'');assert.equal(q.verified,d.frames.length-8);
  assert.ok(d.frames.every(x=>x.mask===V1));
  const rows=compareSteps(d,q);
  assert.ok(filterSummary(rows).better>0);
  const s=traceSheets(d,V1);
  assert.ok(s.rows.every(row=>row.length===s.steps.length&&Number.isFinite(row[24])));
  const v0=demo('gd3_00'),copy=JSON.stringify(v0);
  const offline=traceSheets(v0,V1);
  assert.ok(offline.rows.some(row=>row[23]!==row[24]));
  assert.equal(JSON.stringify(v0),copy);
  assert.equal(traceSheets(v0,0).steps.length,23);
  d.frames[24].trialValue+=1;
  assert.match(replayTrace(d,0).error,/nhánh thử/);
});
test('V1 does not report improvement when denominator is zero or data is missing',()=>{
  assert.equal(filterSummary([]),null);
  const a={jitter:0,during:0,locked:0};
  assert.equal(filterSummary([{a,b:a}]).change,null);
  assert.equal(filterSummary([{a:{...a,jitter:1},b:{...a,locked:8}}]).late,1);
  const r=new TestRun('gd3_01',false);
  r.tick(3600);assert.match(r.data.reason,/GĐ3-01/);
});
