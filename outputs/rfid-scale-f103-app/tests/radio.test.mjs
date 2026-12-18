import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NRNReader,NRNDecoder,frame,antennaMask} from '../nrn.js';
import {basebandPayload,readBaseband,readPower,defaultPower,powerPayload,validatePower,fastSwitch,timing} from '../radio.js';

const initial=[3,4,0,2];
const equalPower=defaultPower();
const bytes=hex=>Uint8Array.from(Buffer.from(hex,'hex'));

// Use wire values and CRC captured in the connected reader's communication log.
test('N704 POWER and BASEBAND query vectors and direct data replies',()=>{
  assert.deepEqual(frame(2,2),bytes('5a0001020200002959'));
  assert.deepEqual(frame(2,12),bytes('5a0001020c00003258'));
  const frames=[];
  const d=new NRNDecoder(f=>frames.push(f));
  d.push(bytes('5a000102020008010f020f030f040f63805a0001020c000403040002d8b6'));
  assert.deepEqual(readPower(frames[0].data),equalPower);
  assert.deepEqual(readBaseband(frames[1].data),{speed:3,q:4,session:0,flag:2});
  assert.deepEqual(readPower([3,10,1,11,4,0,2,13]),[11,13,10,0]);
  assert.deepEqual(powerPayload([15,14,13,5]),[1,15,2,14,3,13,4,5,255,0]);
  for (const invalid of [[],[0],[1,5,2,5,3,5],[1,5,2,5,2,5,4,5],[5,5,2,5,3,5,4,5],[1,5,2,5,3,5,4,255]])
    assert.throws(()=>readPower(invalid));
});

function fixture({initialPower=equalPower,ignoreSet=false,invalid=false,badAck=false}={}) {
  const writes=[],tags=[];
  let power=[...initialPower], band=[...initial];
  const reader=new NRNReader(null,tag=>tags.push(tag),()=>{},()=>{});
  reader.link={open:async()=>{}, close:async()=>{},write:async bytes=>{
    const mid=bytes[4],data=[...bytes.slice(7,-2)];
    writes.push({mid,data});
    let reply=[0];
    if (mid===1 && !ignoreSet) power=[data[1],data[3],data[5],data[7]];
    if (mid===2) reply=invalid?[0]:power.flatMap((v,i)=>[i+1,v]);
    if (mid===11 && !ignoreSet) band=[data[1],data[3],data[5],data[7]];
    if (mid===12) reply=band;
    if (badAck && mid===1) reply=[2];
    if (mid===255) reader.decoder.push(frame(2,1,[0],true));
    reader.decoder.push(frame(2,mid,reply));
  }};
  return {reader,writes,tags};
}

test('all 15 non-empty four-port combinations are independent',async()=>{
  const {reader,writes}=fixture();
  await reader.connect([4]);
  for(let mask=1;mask<=15;mask++) {
    const ports=[1,2,3,4].filter(n=>mask & (1<<(n-1)));
    assert.equal(antennaMask(ports),mask);
    await reader.configure('applyPorts',{ports});
    assert.deepEqual(writes.at(-1),{mid:16,data:[0,0,0,mask,1]});
  }
  await assert.rejects(reader.configure('applyPorts',{ports:[]}));
  assert.equal(reader.running,true);
});

test('default sets all four ports to 15 before scanning and confirms by readback',async()=>{
  const {reader,writes}=fixture({initialPower:[22,30,11,12]});
  await reader.connect([4]);
  assert.deepEqual(writes.map(x=>x.mid),[255,2,1,2,12,16]);
  assert.deepEqual(writes[2].data,powerPayload(equalPower));
  assert.deepEqual(reader.power,equalPower);
  assert.equal(reader.running,true);
});
test('auto-get preserves lower values and caps higher values; no redundant SET',async()=>{
  const {reader,writes}=fixture({initialPower:[9,15,30,33]});
  await reader.connect([4],{autoGet:true});
  assert.deepEqual(reader.power,[9,15,15,15]);
  await reader.configure('setPower',{power:[9,15,15,15]});
  assert.equal(writes.filter(f=>f.mid===1).length,1);
  await reader.configure('setPower',{power:[5,6,7,8]});
  assert.deepEqual(reader.power,[5,6,7,8]);
});
test('power limit is enforced on input, configuration, and raw writer',async()=>{
  const {reader,writes}=fixture();
  await reader.connect([4]);
  const before=writes.length;
  for (const bad of [16,-1,1.2,Infinity,NaN,'5',null,undefined]) {
    const values=[5,5,5,bad];
    assert.throws(()=>validatePower(values));
    await assert.rejects(reader.configure('setPower',{power:values}));
    await assert.rejects(reader.command(1,[1,5,2,5,3,5,4,bad,255,0]));
  }
  assert.equal(writes.length,before);
});
test('no inventory start for incomplete reply, unconfirmed excess power or rejected set',async()=>{
  for(const options of [{invalid:true},{initialPower:[33,15,5,0],ignoreSet:true},{initialPower:[21,15,15,15],badAck:true}]){
    const {reader,writes}=fixture(options);
    await assert.rejects(reader.connect([4]));
    assert.ok(!writes.some(w=>w.mid===16));
    assert.equal(reader.running,false);
  }
});
test('baseband validates all four controls and writes ordered parameter pairs',async()=>{
  const {reader,writes}=fixture();
  await reader.connect([1,4]);
  const b={speed:255,q:15,session:3,flag:1};
  for(const speed of [0,1,2,3,4,255]) assert.equal(basebandPayload({...b,speed})[1],speed);
  for(const invalid of [{q:16},{session:4},{flag:3},{speed:5},{q:-1},{q:2.1}])
    assert.throws(()=>basebandPayload({...b,...invalid}));
  await reader.configure('setBaseband',{baseband:b});
  assert.deepEqual(writes.slice(-5).map(x=>x.mid),[255,2,11,12,16]);
  assert.deepEqual(writes.at(-3).data,[1,255,2,15,3,3,4,1]);
  assert.deepEqual(reader.baseband,b);
  assert.deepEqual(writes.at(-1).data,[0,0,0,9,1]);
});
test('mismatched settings stop inventory, GET can recover, concurrent writes rejected',async()=>{
  const {reader,writes}=fixture({ignoreSet:true});
  await reader.connect([3]);
  const pending=reader.configure('setBaseband',{baseband:{speed:1,q:3,session:2,flag:0}});
  await assert.rejects(reader.configure('getPower'),/xử lý/);
  await assert.rejects(pending,/không khớp/);
  assert.equal(reader.running,false);
  assert.equal(writes.at(-1).mid,255);
  await reader.configure('getBaseband');
  assert.equal(reader.running,true);
});
test('fast switch uses per-port stay/interval delays, counts only the requested port',async()=>{
  const log=[],delays=[];
  const reader={start:async([n],sink)=>{log.push(n);reader.running=true;sink({antenna:n});sink({antenna:2});},stop:async()=>{reader.running=false;}};
  const counts=await fastSwitch(reader,[1,4],{stay:2,interval:1,repeat:2},new AbortController().signal,()=>{},async ms=>delays.push(ms));
  assert.deepEqual(counts,[2,0,0,2]);
  assert.deepEqual(log,[1,4,1,4]);
  assert.deepEqual(delays,[200,100,200,100,200,100,200]);
  for(const invalid of [{stay:0},{repeat:0},{interval:-1},{repeat:101}])
    assert.throws(()=>timing({stay:1,interval:1,repeat:5,...invalid}));
});
test('test-mode reports never enter stock; cancel stops and restores applied antenna',async()=>{
  const {reader,writes,tags}=fixture();
  await reader.connect([4]);
  const aborter=new AbortController();
  const test=reader.configure('test',{ports:[1,2],timing:{stay:5,interval:0,repeat:5},signal:aborter.signal,progress:()=>{
    setTimeout(()=>{
      reader.decoder.push(frame(2,0,[0,4,1,2,3,4,16,0,1],true));
      aborter.abort();
    },10);
  }});
  const counts=await test;
  assert.deepEqual(counts,[1,0,0,0]);
  assert.equal(tags.length,0);
  assert.deepEqual(writes.at(-1).data,[0,0,0,8,1]);
  assert.equal(reader.running,true);
});
