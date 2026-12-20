import {test} from 'node:test';
import assert from 'node:assert/strict';
import {changeManual,parseMass,manualBalances,receiveManual} from '../manual-stock.js';
import {makeBackup,parseBackup} from '../backup.js';
import {stockReport} from '../stock-report.js';
import {stockIndex,registerContainer,addStock,dispatchStock,transactWarehouse,warehouseKey} from '../warehouse.js';
import {csv} from '../core.js';
import {reconcile,issueFields} from '../materials.js';

const mode='demo',time='2026-12-21T01:00:00Z';
const fields={productName:'Green',materialCode:'G',colorCode:'GR',batch:'001'};
const lot={...fields,mode,time,id:'lot',massG:500000};
const empty={version:2,revision:0,records:[],shipments:[]};
const box={id:'A',boxName:'A',epc:'AABBCCDD',mode,time,weightSource:'oled',usbWeight:150,tareG:150};
const item={...box,...fields,containerId:box.id,id:'a1',manualId:lot.id,usbWeight:1350,weight:1350};
const restore=l=>parseBackup(makeBackup(l,mode),mode);

test('manual stock converts kg exactly to grams and rejects blanks, fractions of grams and invalid units',()=>{
  for(const s of ['500','500,000','500.0'])assert.equal(parseMass(s,'kg'),500000);
  assert.equal(parseMass('0,001','kg'),1);
  assert.equal(parseMass('1.025','kg'),1025);
  assert.equal(parseMass('123','g'),123);
  for(const s of ['0','-1','','1e5','1.0001','500 kg','1,2.3','9007199254740992'])assert.throws(()=>parseMass(s,'kg'));
  assert.throws(()=>parseMass('1.5','g'));
  assert.throws(()=>parseMass('1','lb'));
});
test('manual stock without RFID survives backups and is available in net stock CSV',()=>{
  const l=receiveManual(empty,lot,mode);
  assert.deepEqual(restore(l),l);
  assert.equal(stockIndex(l,mode).size,0);
  assert.equal(stockReport(l).total.available,500000);
  assert.match(csv(manualBalances(l,mode),s=>s,true),/"","","500000".*"Nhập số liệu"/);
  for(const bad of [{massG:0},{massG:1.1},{mode:'real'},{epc:box.epc},{materialCode:''},{productName:' '}])
    assert.throws(()=>restore({...l,manualReceipts:[{...lot,...bad}]}));
  assert.throws(()=>receiveManual(l,lot,mode));
});
test('transferring stock into a tagged container never duplicates a receipt or debits the batch again on return',()=>{
  let l=addStock(registerContainer(receiveManual(empty,lot,mode),box),item);
  assert.equal(manualBalances(l,mode)[0].remainingG,498800);
  assert.equal(stockReport(l).total.available,500000);
  const issue=issueFields(item,{...item,ok:true},'LSX-001',300);
  l=dispatchStock(l,{mode,time,number:'001',id:'bill',recordId:item.id,epc:box.epc,issue});
  assert.equal(stockReport(l).total.available,498800);
  const {manualId,...r}=item;
  const ret={...r,id:'r',weight:1020,usbWeight:1020};
  ret.result=reconcile(l.shipments[0],ret);
  l=restore(addStock(l,ret));
  assert.equal(manualBalances(l,mode)[0].remainingG,498800);
  const report=stockReport(l);
  assert.deepEqual(report.total,{received:500000,used:330,issued:0,adjustment:0,available:499670});
  assert.equal(report.events[0].after,499670);
  assert.throws(()=>restore({...l,records:[{...ret,manualId},item]}));
});
test('warehouse lock rejects mismatched, missing or depleted sources before writing',async()=>{
  const l=registerContainer(receiveManual(empty,{...lot,massG:1200},mode),box);
  let writes=0;
  const store={getItem:key=>key===warehouseKey(mode)?JSON.stringify(l):null,setItem:()=>writes++};
  const locks={request:(key,fn)=>fn()};
  const save=change=>transactWarehouse(store,locks,mode,current=>addStock(current,{...item,...change}));
  for(const change of [{manualId:'other'},{weight:1351},{batch:'x'},{materialCode:'R'}])
    await assert.rejects(save(change));
  assert.equal(writes,0);
  const next=await save({});
  assert.equal(writes,1);
  assert.equal(manualBalances(next,mode).length,0);
  assert.equal(stockReport(next).total.available,1200);
});

test('edit and cancel one manual receipt, retaining amounts and prior names through backup',()=>{
  const start=receiveManual(empty,lot,mode);
  const other=receiveManual(start,{...lot,id:'other'},mode);
  const changed=restore(changeManual(other,mode,lot.id,{...fields,productName:'Red',materialCode:'R',massG:250000},'2026-12-21T01:10:00Z'));
  assert.equal(stockReport(changed).total.available,750000);
  assert.equal(stockReport(changed).groups.length,2);
  assert.equal(manualBalances(changed,mode,true)[1].productName,'Red');
  const deleted=restore(changeManual(changed,mode,lot.id,null,'2026-12-21T01:11:00Z'));
  assert.deepEqual(manualBalances(deleted,mode).map(r=>r.id),['other']);
  const report=stockReport(deleted);
  assert.equal(report.total.available,500000);
  assert.equal(report.total.received,500000);
  assert.equal(report.events[0].after,500000);
  assert.equal(report.events[1].delta,-250000);
  assert.equal(report.events.at(-1).record.productName,'Green');
  assert.throws(()=>changeManual(deleted,mode,lot.id,null));
  assert.throws(()=>changeManual(start,'real',lot.id,null));
  assert.throws(()=>changeManual(start,mode,lot.id,{...fields,massG:-10}));
});

test('edits cannot invalidate RFID transfers and deletion only deducts remaining stock',()=>{
  const l=addStock(registerContainer(receiveManual(empty,lot,mode),box),item);
  assert.throws(()=>changeManual(l,mode,lot.id,{...fields,massG:1199}));
  assert.throws(()=>changeManual(l,mode,lot.id,{...fields,batch:'wrong',massG:1200}));
  const exact=changeManual(l,mode,lot.id,{...fields,massG:1200},'2026-12-21T01:10:00Z');
  assert.equal(manualBalances(exact,mode).length,0);
  assert.equal(manualBalances(exact,mode,true).length,1);
  const corrected=changeManual(exact,mode,lot.id,{...fields,massG:5000},'2026-12-21T01:12:00Z');
  const removed=restore(changeManual(corrected,mode,lot.id,null,'2026-12-21T01:13:00Z'));
  assert.equal(manualBalances(removed,mode,true).length,0);
  assert.deepEqual(stockIndex(removed,mode).get(box.epc),item);
  assert.equal(stockReport(removed).total.available,1200);
  assert.equal(stockReport(removed).events[0].delta,-3800);
  assert.throws(()=>restore({...removed,manualReceipts:[{...removed.manualReceipts[0],massG:2000}]}));
});
