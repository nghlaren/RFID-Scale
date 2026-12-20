import {test} from 'node:test';
import assert from 'node:assert/strict';
import {F103Device} from '../device.js';
import {frame,NRNDecoder} from '../nrn.js';

function board(allowed=1){
  const events=[],weights=[];
  let stream,confirm=true,failStart=false;
  const msg=(mid,x)=>stream.enqueue(frame(15,mid,[...new TextEncoder().encode(JSON.stringify(x))]));
  const weight=n=>msg(1,{protocol:1,weight_g:0.1,raw:40,stable:1,valid:1,tare_done:1,status:0,sample:n,ms:n*200});
  const report=(id,state,active=0)=>msg(3,{state:0,error:0,saved:0,reference_dg:10000,factor_milli:-241400,candidate_milli:0,
    progress:0,revision:0,request:0,result:0,buttons:0,rf_allowed:state,rf_request:id,rf_active:active});
  const decoder=new NRNDecoder(f=>{
    if(f.mid===5){
      assert.equal(f.data.length,5);
      const id=new DataView(f.data.buffer,f.data.byteOffset).getUint32(1,true);
      assert.ok(id);
      events.push('gate '+f.data[0]);
      if(confirm)report(id,f.data[0]);
    } else if(f.mid===16){
      const mid=f.data[4];
      events.push('reader '+mid);
      const response=mid===2?[1,15,2,15,3,15,4,15]:mid===12?[3,4,0,2]:[Number(failStart&&mid===16)];
      stream.enqueue(frame(15,16,[...frame(2,mid,response)]));
    } else if(f.mid===2){events.push('tare');weight(2);}
  });
  const port={readable:new ReadableStream({start(c){stream=c;}}),
    writable:new WritableStream({write:b=>decoder.push(b)}),
    open:async()=>{weight(1);report(41,allowed);},setSignals:async()=>{},close:async()=>{}};
  const d=new F103Device(port,x=>weights.push(x),()=>{},()=>{},()=>{});
  return {d,events,weights,report,manual(){confirm=false;},fail(){failStart=true;}};
}
test('USB-only startup, tare, enable on the selected ports, stop and block subsequent reader traffic',async()=>{
  const {d,events,weights}=board();
  await d.open([2,4],{enabled:false});
  assert.deepEqual(events,['gate 0']);
  await d.write();
  await d.reader.setEnabled(true,[2,4],{});
  assert.equal(weights.length,2);
  assert.equal(d.running,true);
  assert.deepEqual(d.reader.ports,[2,4]);
  assert.deepEqual(events,['gate 0','tare','gate 1','reader 255','reader 2','reader 12','reader 16']);
  await d.reader.setEnabled(false);
  assert.deepEqual(events.slice(-2),['reader 255','gate 0']);
  assert.equal(d.ready,true);assert.equal(d.running,false);
  await assert.rejects(d.reader.link.write(new Uint8Array([0])),/Anten/);
  await d.close();
  assert.equal(events.at(-1),'gate 0');
});
test('ignore stale, contradictory and still active acknowledgements, reject on disconnect',async()=>{
  const {d,manual,report}=board();
  await d.open([4],{enabled:false});
  manual();
  let resolved=false;
  const p=d.gateRF(false).then(()=>resolved=true);
  report(42,0);report(43,1);report(43,0,1);
  await new Promise(r=>setTimeout(r,10));assert.equal(resolved,false);
  report(43,0);await p;
  const rejected=assert.rejects(d.gateRF(true),/USB/);
  await d.close();await rejected;
});
test('reconnect after blocked session, failed inventory restores gate off without closing scale',async()=>{
  const {d,fail,events}=board(0);
  await d.open([4],{enabled:true});
  assert.equal(events[0],'gate 1');
  await d.reader.setEnabled(false);fail();
  await assert.rejects(d.reader.setEnabled(true,[4],{}));
  assert.equal(events.at(-1),'gate 0');
  assert.equal(d.reader.rfOff,true);
  assert.equal(d.ready,true);
  await d.close();
});
