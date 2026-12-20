import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WeighSession,csv,inventoryIndex} from '../core.js';
import {TagSession,containerDirectory,holdReading,nextAction,weighGate} from '../station.js';
import {registerContainer,addStock,dispatchStock,stockIndex,transactWarehouse} from '../warehouse.js';
import {materialFields,issueFields,reconcile,openIssue,net,variancePercent} from '../materials.js';
import {makeBackup,parseBackup} from '../backup.js';

const A='AABBCCDD0000000000000001',B='AABBCCDD0000000000000002';
const mode='demo',time='2026-12-20T12:30:00Z';
const fresh=()=>({version:2,revision:0,records:[],shipments:[]});
const box=(epc,tareG=150)=>({epc,id:'box-'+epc,boxName:epc===A?'A':'B',mode,time,tareG,
  usbWeight:tareG+0.2,weightSource:'oled'});
const sample=(ms,weight,stable=1)=>({ms,sample:ms/100,valid:1,tare_done:1,tare_seq:1,
  status:0,stable,weight_g:weight,oled:weight+' g'});
function loaded(){
  const m=new WeighSession(),s=new TagSession();
  const tag=(epc,t,port=4)=>m.tag(s.observe(epc,t,port),t,port);
  const gate=(t,pending,rev=0)=>weighGate(m,s,t,true,pending,mode,rev);
  for(let t=0;t<=2200;t+=100){
    m.ingest(sample(t,t>1000?1350:0),t);
    if(t>1000)tag(A,t);
  }
  const pending=holdReading(m,gate(2200),mode,0);
  return {m,s,tag,gate,pending};
}

test('exactly one EPC at open and commit, even after the second tag leaves the live preview',()=>{
  const {m,s,tag,gate,pending}=loaded();
  tag(A.toLowerCase(),2201,3);
  assert.equal(gate(2202,pending).ok,true);
  tag(B,2203);
  assert.equal(gate(2204,pending).ok,false);
  for(let t=2300;t<=4800;t+=100){m.ingest(sample(t,1350),t);tag(A,t);}
  assert.deepEqual(s.visible(4800),[A]);
  assert.equal(gate(4800,pending).ok,false);
  for(let t=4900;t<=5900;t+=100)m.ingest(sample(t,0),t);
  for(let t=6000;t<=7100;t+=100){m.ingest(sample(t,1350),t);tag(A,t);}
  assert.equal(gate(7100,pending).ok,false);
  assert.equal(gate(7100).ok,true);
});

test('a stale preview, a new revision, a different weight, stale USB or movement cannot commit',()=>{
  const {m,s,tag,gate,pending}=loaded();
  assert.equal(gate(2201,pending,1).ok,false);
  assert.equal(gate(2701,pending).ok,false);
  assert.equal(weighGate(m,s,2201,false,pending,mode,0).ok,false);
  s.observe(B,1000,4);
  assert.equal(gate(2202,pending).ok,false);
  m.ingest(sample(2300,1350,0),2300);
  assert.equal(gate(2300,pending).ok,false);
  for(let t=2400;t<=3700;t+=100){m.ingest(sample(t,1340),t);tag(A,t);}
  assert.equal(gate(3700).ok,true);
  assert.equal(gate(3700,pending).ok,false);
  m.reset();
  for(let t=0;t<=2200;t+=100){m.ingest(sample(t,t>1000?1350:0),t);if(t>1000)tag(A,t);}
  assert.equal(gate(2200,pending).ok,false);
});

test('the same OLED indication cannot hide a changed load in an open transaction',()=>{
  const {m,gate,tag,pending}=loaded();
  for(let t=2300;t<=3700;t+=100){
    m.ingest({...sample(t,1350),weight_g:1365},t);
    tag(A,t);
  }
  assert.equal(gate(3700).ok,true);
  assert.equal(gate(3700,pending).ok,false);
});

test('a second EPC while waiting on the warehouse lock leaves storage unchanged',async()=>{
  const {tag,gate,pending}=loaded();
  let writes=0;
  const store={getItem:()=>null,setItem:()=>writes++};
  const locks={request:async(key,fn)=>{tag(B,2201);return fn();}};
  await assert.rejects(transactWarehouse(store,locks,mode,current=>{
    const live=gate(2202,pending,current.revision);
    if(!live.ok)throw Error(live.reason);
    return registerContainer(current,box(A));
  }),/nhiều EPC/);
  assert.equal(writes,0);
});

test('inventory counts unique full EPCs without a scale, ignores duplicates across antennas and isolates sessions',()=>{
  const s=new TagSession();
  s.observe('00112233',1,3);
  s.reset(true);
  for(let t=2;t<2000;t++){
    s.observe(A,t,3);s.observe(A.toLowerCase(),t,4);s.observe(B,t,4);
  }
  s.observe('invalid',9999,4);
  assert.deepEqual([...s.inventory],[A,B]);
  assert.deepEqual(s.visible(9999),[]);
  const {m,pending}=loaded();
  assert.equal(weighGate(m,s,2200,true,pending,mode,0).ok,false);
  s.paused=true;s.observe('FFEEDDCC',10000,3);
  assert.equal(s.inventory.size,2);
  s.reset();
  assert.equal(s.inventory.size,0);
  assert.deepEqual(s.visible(10001),[]);
});

const directory=l=>containerDirectory(l,inventoryIndex(l.records,mode),stockIndex(l,mode));
const receipt=(container,weight,id='receipt')=>({
  id,mode,epc:container.epc,time,weight,weightSource:'oled',usbWeight:weight+0.3,
  ...materialFields({productName:'Green Masterbatch',batch:'LOT-001',materialCode:'MB-GRN-01',
    colorCode:'GR-01',boxName:container.boxName,containerId:container.id,tareG:container.tareG},weight)
});
const both=()=>registerContainer(registerContainer(fresh(),box(A)),box(B,180));

test('empty registration is separate from stock and binds each future receipt to its EPC and tare',()=>{
  const registered=both();
  assert.equal(registered.records.length,0);
  assert.equal(stockIndex(registered,mode).size,0);
  assert.equal(nextAction(directory(registered).get(A)),'receive');
  assert.equal(nextAction(directory(registered).get('11223344')),'register');
  assert.throws(()=>registerContainer(registered,box(A,130)));
  assert.throws(()=>registerContainer(fresh(),box(A,0)));
  assert.throws(()=>addStock(registered,receipt(box(A),150)));
  assert.throws(()=>addStock(registered,receipt(box(A,120),1300)));
  assert.throws(()=>addStock(registered,{...receipt(box(A),1300),materialCode:''}));
  assert.throws(()=>addStock(registered,{...receipt(box(A),1300),colorCode:''}));
  assert.deepEqual(parseBackup(makeBackup(registered,mode),mode),registered);
  assert.throws(()=>parseBackup(makeBackup(registered,'real'),'real'));
});

test('two boxes, an issue with its own weight, automatic return and a second cycle keep independent balances',()=>{
  const a=receipt(box(A),1360),b={...receipt(box(B,180),1180,'red'),productName:'Red Masterbatch',
    batch:'LOT-002',materialCode:'MB-RED-01',colorCode:'RD-01'};
  let l=addStock(addStock(both(),a),b);
  assert.equal(nextAction(directory(l).get(A)),'issue');
  const reading={ok:true,epc:A,weight:1350,usbWeight:1350.2,weightSource:'oled'};
  for(const target of [null,0,-1,Infinity])assert.throws(()=>issueFields(a,reading,'LSX-001',target));
  const run=(i,prior,gross,returned,target)=>{
    const order='LSX-00'+i;
    const issue=issueFields(prior,{...reading,weight:gross,usbWeight:gross+0.2},order,target);
    l=dispatchStock(l,{epc:A,mode,time,recordId:prior.id,id:'px'+i,number:'PX'+i,issue});
    const dir=directory(l);
    assert.equal(nextAction(dir.get(A)),'return');
    assert.equal(nextAction(dir.get(B)),'issue');
    assert.equal(dir.get(A).bill,openIssue(l,A));
    assert.equal(openIssue(l,B),undefined);
    const ret=receipt(box(A),returned,'ret'+i);
    ret.result=reconcile(dir.get(A).bill,ret);
    l=addStock(l,ret);
    assert.deepEqual(parseBackup(makeBackup(l,mode),mode),l);
    assert.equal(net(stockIndex(l,mode).get(B)),1000);
    return ret;
  };
  const first=run(1,a,1350,1020,300);
  assert.equal(first.result.usedG,330);
  assert.equal(net(stockIndex(l,mode).get(A)),870);
  assert.equal(variancePercent(first.result),10);
  assert.match(csv(l.records),/"MB-GRN-01".*"330","300","30","10.00"/);
  const second=run(2,first,1020,150,900);
  assert.equal(second.result.issueId,'px2');
  assert.equal(second.result.remainingG,0);
  assert.equal(nextAction(directory(l).get(A)),'receive');
  assert.equal(stockIndex(l,mode).has(A),false);
  l=addStock(l,{...a,id:'new',batch:'LOT-003'});
  assert.equal(stockIndex(l,mode).get(A).batch,'LOT-003');
  assert.equal(first.batch,'LOT-001');
  for(const change of [x=>x.containers[0].tareG++,x=>x.shipments[0].items[0].materialCode='wrong',
      x=>x.records[0].containerId='other',x=>x.containers.push(box(A))]){
    const copy=structuredClone(l);change(copy);
    assert.throws(()=>parseBackup(makeBackup(copy,mode),mode));
  }
});

test('zero or absent historical targets have no percentage, lower and equal actuals retain their sign',()=>{
  assert.equal(variancePercent({targetG:null,varianceG:null}),null);
  assert.equal(variancePercent({targetG:0,varianceG:300}),null);
  assert.equal(variancePercent({targetG:300,varianceG:0}),0);
  assert.equal(variancePercent({targetG:300,varianceG:-30}),-10);
});
