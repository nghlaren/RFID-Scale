import {test} from 'node:test';
import assert from 'node:assert/strict';
import {materialFields,issueFields,reconcile,openIssue,net} from '../materials.js';
import {csv,SAMPLE_EPC} from '../core.js';
import {addStock,dispatchStock,stockIndex} from '../warehouse.js';
import {makeBackup,parseBackup} from '../backup.js';

const epc=SAMPLE_EPC,mode='demo',time='2026-12-20T10:00:00Z';
const fields=materialFields({productName:'Hạt màu',batch:'L01',tareG:320},5500);
const entry={id:'in',epc,mode,time,...fields,weight:5500};
const stock=addStock({version:2,revision:0,records:[],shipments:[]},entry);
const issue=issueFields(entry,{ok:true,epc,weight:5320,usbWeight:5320.4,weightSource:'oled'},'LSX-01',1200);
const out=dispatchStock(stock,{recordId:entry.id,epc,mode,time,id:'out',number:'PX01',issue});
const bill=openIssue(out,epc),reading={id:'ret',epc,mode,time,weight:4070};
const incoming={...reading,...fields,result:reconcile(bill,reading)};
const returned=addStock(out,incoming);

test('issue uses a new measurement and return updates net stock without editing receipts',()=>{
 assert.equal(bill.items[0].weight,5500);
 assert.equal(stockIndex(out,mode).size,0);
 assert.deepEqual(incoming.result,{issueId:'out',order:'LSX-01',grossG:5320,targetG:1200,usedG:1250,remainingG:3750,varianceG:50});
 assert.equal(net(stockIndex(returned,mode).get(epc)),3750);
 assert.equal(openIssue(returned,epc),undefined);
 assert.match(csv(returned.records),/"5320","1250","1200","50"/);
 assert.deepEqual(parseBackup(makeBackup(returned,mode),mode),returned);
});
test('reject ambiguous or invalid issue and return, extra stock and duplicate submissions',()=>{
 for(const r of [{ok:false,epc,weight:5320},{ok:true,epc:'11223344',weight:5320},{ok:true,epc,weight:320}])
   assert.throws(()=>issueFields(entry,r,'LSX',10));
 for(const altered of [{epc:'11223344'},{mode:'real'},{weight:319},{weight:5325}])
   assert.throws(()=>reconcile(bill,{...reading,...altered}));
 for(const altered of [{batch:'L02'},{tareG:300},{result:null},{result:{...incoming.result,issueId:'other'}}])
   assert.throws(()=>addStock(out,{...incoming,...altered}));
 assert.throws(()=>addStock(returned,{...incoming,id:'again'}));
 assert.throws(()=>materialFields({...fields,tareG:0},5000));
});
test('a second cycle links only to its own issue and permits empty container with no target',()=>{
 const next=dispatchStock(returned,{epc,mode,time,recordId:'ret',id:'out2',number:'PX02',issue:{...issue,order:'LSX-02',grossG:4070,targetG:null}});
 const empty={...reading,weight:320,id:'ret2'};
 const result=reconcile(openIssue(next,epc),empty);
 assert.equal(result.varianceG,null);assert.equal(result.usedG,3750);assert.equal(result.remainingG,0);
 assert.throws(()=>addStock(next,{...incoming,id:'stale'}));
 const done=addStock(next,{...fields,...empty,result});
 assert.deepEqual(parseBackup(makeBackup(done,mode),mode),done);
 assert.equal(stockIndex(done,mode).size,0);
 const refilled=addStock(done,{...entry,id:'new',batch:'L02'});
 assert.equal(stockIndex(refilled,mode).get(epc).batch,'L02');
 assert.equal(openIssue(refilled,epc),undefined);
 assert.deepEqual(parseBackup(makeBackup(refilled,mode),mode),refilled);
});
test('restoration rejects inconsistent return totals and tampered tare',()=>{
 for(const tamper of [l=>l.records[0].result.usedG++,l=>l.shipments[0].items[0].tareG++]){
  const l=structuredClone(returned);tamper(l);
  assert.throws(()=>parseBackup(makeBackup(l,mode),mode));
 }
});
