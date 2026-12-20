import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TestRun} from '../test-engine.js';
import {Practice} from '../test-demo.js';
import {ALL,knots,curves,convert} from '../compare-chain.js';
import {compareAll,comparisonSheets} from '../compare-report.js';
import {Replay,decodeTrace,traceCommand} from '../trace-v0.js';

function session(){
  const r=new TestRun('gd3_all',true),sim=new Practice(r);
  for(let i=0;i<5000&&r.active;i++){r.confirm(sim.t);sim.advance();}
  assert.equal(r.data.status,'pass');
  assert.equal(r.steps.reduce((t,s)=>t+s.duration,0),445000);
  return r.data;
}
test('one cumulative sweep produces six matched outputs and 162 step rows',()=>{
  const d=session(),report=compareAll(d);
  assert.equal(d.info.mask,ALL);
  assert.equal(report.full,true);
  assert.equal(report.replay.verified,d.frames.length-8);
  assert.equal(report.groups.length,27);
  assert.equal(report.paired,21);
  assert.equal(report.targets,21);
  assert.deepEqual(report.groups.map(g=>g[0].r.g),[0,3000,0,1000,3000,1000,0,100,600,1600,2600,3600,8600,3600,2600,1600,600,100,0,2500,2600,2500,0,5000,6000,5000,0]);
  assert.equal(report.groups[8][5].direction,'tăng');
  assert.equal(report.groups[16][5].direction,'giảm');
  for(const [i,v] of report.summary.entries()){
    assert.equal(v.unscored,0);
    assert.equal(v.delta,i?v.mae-report.summary[i-1].mae:null);
    const heldOut=report.groups.filter(g=>[600,1600].includes(g[0].r.g));
    assert.equal(heldOut.length,4);
    assert.equal(v.newMass,heldOut.reduce((s,g)=>s+Math.abs(g[i].err),0)/4);
  }
  const book=comparisonSheets(d);
  assert.equal(book.rows.length,162);
  assert.equal(book.records.length,d.frames.length);
  assert.ok(book.records.every(a=>a.length===book.frames.length));
  assert.ok(book.rows.every(a=>a.length===book.steps.length));
});
test('bad extra payload, dropped frames and early stops cannot yield a full comparison',()=>{
  const d=session();
  const x=d.frames[800];
  x.extra.v4+=1;
  const bad=compareAll(d);
  assert.equal(bad.full,false);
  assert.match(bad.replay.error,/v4/);
  d.frames.splice(800,1);
  assert.match(compareAll(d).replay.error,/Đứt chuỗi/);
  d.frames.length=750;
  d.status='stopped';
  d.results=d.results.filter(r=>r.last<=750);
  const partial=compareAll(d);
  assert.equal(partial.full,false);
  assert.equal(partial.groups.length,d.results.length);
  assert.ok(partial.groups.length>0);
  assert.equal(partial.texts.length,1);
});
test('an unstable step and a V5 overshoot are flagged and excluded for every version',()=>{
  const d=session(),replay=new Replay(ALL);
  for(const x of d.frames){
    if(x.step===13)x.raw-=3200; // within the placement guard, above the V5 table
    if(x.step===16)x.raw+=x.ordinal%2?1500:-1500;
    const q=replay.push(x);
    if(q)Object.assign(x,{mean:q.a.value,pp:q.pp,lockValue:q.a.held,trialValue:q.b.value,trialLock:q.b.held,
      flags:1+4*q.a.locked+8*q.b.locked,event:q.a.event,trialEvent:q.b.event,extra:q.extra});
  }
  const report=compareAll(d);
  assert.equal(report.full,true);
  assert.equal(report.targets,21);
  assert.equal(report.paired,19);
  assert.equal(report.groups[12][5].issue,'Ngoài dải');
  assert.equal(report.groups[12][5].output,null);
  assert.ok(report.groups[15].every(m=>m.issue==='Chưa khóa'));
  assert.deepEqual(report.summary.map(v=>v.unscored),[1,1,1,1,1,2]);
});
test('V5 uses frozen increasing/decreasing curves, no positive extrapolation or tare clipping',()=>{
  for(const down of [0,1]){
    const line=curves[down];
    knots.forEach((g,i)=>assert.equal(convert(line[i]-line[0],down),g));
    assert.equal(convert(line.at(-1)-line[0]+1,down),null);
    assert.ok(convert(-1,down)<0);
    assert.equal(convert(-4801,down),null);
  }
  assert.notEqual(convert(300000,0),convert(300000,1));
  assert.ok(!knots.includes(600)&&!knots.includes(1600));
});
test('all branches require extended frames and reject mixed masks',()=>{
  assert.equal(traceCommand(123,ALL,true)[2],32);
  assert.throws(()=>traceCommand(123,ALL+1,true));
  const frame=new Uint8Array(96);
  frame[56]=1;frame[57]=ALL;frame[95]=1;
  assert.equal(decodeTrace(frame).extra.down,0);
  assert.throws(()=>decodeTrace(frame.subarray(0,64)));
  frame[95]=2;
  assert.throws(()=>decodeTrace(frame));
});
test('the 100 g increment cannot be acknowledged at the previous load',()=>{
  const r=new TestRun('gd3_all',true),sim=new Practice(r);
  while(r.active&&r.data.index<20){r.confirm(sim.t);sim.advance();}
  assert.equal(r.step.g,2600);
  assert.equal(r.confirm(sim.t),false);
  sim.advance();
  assert.equal(r.confirm(sim.t),true);
});
