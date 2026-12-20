import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TestRun,summary} from '../test-engine.js';
import {Practice} from '../test-demo.js';
import {F103Device} from '../device.js';
import {frame} from '../nrn.js';
import {replayTrace,compareSteps,decodeTrace,traceCommand} from '../trace-v0.js';
import {traceSheets} from '../trace-export.js';
import {workbook} from '../test-xlsx.js';

function complete(mask=0){
  const r=new TestRun('gd3_00',true,{mask}),sim=new Practice(r);
  for(let i=0;i<400&&r.active;i++){
    r.confirm(sim.t);sim.advance();
  }
  assert.equal(r.data.status,'pass',r.data.reason);
  return r.data;
}
test('MID 4 uses a scoped token, tolerates split USB chunks and stops cleanly',()=>{
  const device=new F103Device({},()=>{},()=>{},()=>{},()=>{});
  const writes=[],got=[];
  device.link.write=async bytes=>{writes.push(bytes);};
  device.ready=true;
  const stop=device.watchTrace(3,x=>got.push(x),err=>{throw err;});
  try{
    const token=device.trace.token;
    assert.deepEqual(writes[0],frame(15,4,[...traceCommand(token,3,true)]));
    const payload=new Uint8Array(64);
    payload[56]=1;payload[57]=3;
    const push=()=>{
      const packet=frame(15,4,[...payload]);
      for(let j=0;j<packet.length;j+=7)device.decoder.push(packet.slice(j,j+7));
    };
    push();assert.equal(got.length,0);
    new DataView(payload.buffer).setUint32(0,token,true);
    push();assert.equal(got[0].mask,3);
    stop();push();assert.equal(got.length,1);
    assert.deepEqual(writes[1],frame(15,4,[...traceCommand(token,3,false)]));
    assert.throws(()=>decodeTrace(payload.slice(1)));
    assert.throws(()=>traceCommand(token,8,true));
  }finally{stop();}
});
test('all 8 ablations share one raw record, preserving V0 and its original board branch',async()=>{
  const d=complete(),copy=JSON.stringify(d);
  for(let mask=0;mask<8;mask++){
    const a=replayTrace(d,mask),b=replayTrace(complete(mask));
    assert.equal(a.verified,d.frames.length-8);
    assert.equal(a.error,'');assert.equal(b.error,'');
    assert.deepEqual(a.rows.map(q=>q.result),b.rows.map(q=>q.result));
    const stats=compareSteps(d,a);assert.equal(stats.length,7);
    if(mask===0)assert.ok(stats.every(row=>row.diff===0&&row.a.sd===row.b.sd));
    if(mask===2)assert.ok(stats[1].b.locked<stats[1].a.locked&&stats[1].diff>0);
    const x=traceSheets(d,mask);
    assert.ok(x.rows.every(row=>row.length===x.steps.length));
    assert.ok(x.records.every(row=>row.length===x.frames.length));
  }
  assert.equal(copy,JSON.stringify(d));
  assert.ok((await workbook(d,1)).size>20000);
});
test('legacy MID 1 alone cannot pass GĐ3-00 and a silent board stops the run',()=>{
  const r=new TestRun('gd3_00',false);
  r.frame({raw:3,ms:1},200);r.tick(3600);
  assert.equal(r.data.status,'stopped');assert.match(r.data.reason,/MID 4/);
  assert.equal(r.data.frames.length,0);
  const partial=new TestRun('gd3_00',false);
  partial.trace(complete().frames[0],10);partial.tick(1300);
  assert.equal(partial.data.status,'stopped');
});
test('missing, repeated, changed, stale, saturated or mismatched samples invalidate capture and retain evidence',async()=>{
  const d=complete();
  for(const change of [{ordinal:40},{sample:18},{ms:0},{raw:8388607},{zero:0},{factor:-300},{tare:42},
    {revision:55},{calState:3},{slot:15},{flags:2},{mask:7},{token:0},{mean:0.123},{trialValue:0.4},{event:1}]){
    const r=new TestRun('gd3_00',false);
    d.frames.slice(0,19).forEach((x,i)=>r.trace({...x,...(i===18?change:{})},i*83));
    assert.equal(r.data.status,'fail',JSON.stringify(change));
    assert.equal(r.data.frames.length,19);
    assert.ok(r.data.reason.toLowerCase().includes('mẫu '+(change.sample??19)));
    assert.ok(replayTrace(r.data).error);
    assert.ok(summary(r.data).length);
  }
  const interrupted={...d,status:'stopped',results:[],frames:d.frames.slice(0,33)};
  assert.ok((await workbook(interrupted)).size>2000);
});
test('premature confirmation cannot skip a level and movement restarts only the current hold',()=>{
  const r=new TestRun('gd3_00',true),m=new Practice(r);
  while(!r.data.index)m.advance();
  assert.equal(r.confirm(m.t),false);
  m.step();assert.equal(r.confirm(m.t),true);m.advance();
  const prev=r.prev;
  // A new virtual measurement at the wrong level, still consistent with the replay engine.
  r.step.g=1000;m.step();r.step.g=3000;
  assert.ok(r.prev.ordinal>prev.ordinal);
  assert.equal(r.data.index,1);
  const actual=new TestRun('gd3_00',false);
  for(const x of r.data.frames){
    if(x.step===2&&x.hold&&!actual.ctx.confirmed)actual.confirm(x.t);
    actual.trace({...x},x.t);
  }
  assert.equal(actual.data.index,1);
  assert.equal(actual.ctx.confirmed,false);
  assert.match(actual.message,/Tải thay đổi/);
  assert.equal(actual.confirm(m.t),false);
});
