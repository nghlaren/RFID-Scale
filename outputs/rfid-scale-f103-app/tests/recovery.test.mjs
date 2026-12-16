import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {makeBackup,parseBackup,warehouseSnapshot,restoreBackup} from '../backup.js';
import {readWarehouse,warehouseKey,dispatchStock} from '../warehouse.js';
const mode='demo',key=warehouseKey(mode),oldKey='rfid-scale-records-v1-demo';
const record={id:'old',epc:'E28278840000000000901DB7',weight:500,time:'2026-12-10T00:00:00Z',mode};
const ledger={version:2,revision:2,records:[record],shipments:[]};
const backup=makeBackup(ledger,mode);
function store(initial={}){const data=new Map(Object.entries(initial));return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};}
const locks={request:async(k,fn)=>fn()};

test('legacy metadata survives migration, backup and shipment restore without fabricated fields',()=>{
 const s=store({[oldKey]:JSON.stringify([record])});
 const migrated=readWarehouse(s,mode);
 const shipped=dispatchStock(migrated,{epc:record.epc,recordId:record.id,mode,id:'bill',number:'PX-1',time:record.time});
 assert.deepEqual(parseBackup(makeBackup(shipped,mode),mode),shipped);
 assert.equal(parseBackup(backup,mode).records[0].productName,undefined);
});
test('missing legacy fields are accepted but malformed present metadata is rejected',()=>{
 for(const fields of [{productName:'Gạo'},{batch:'L1',harvestDate:'2026-12-01'},{expiryDate:'2027-01-01'},{productName:null,batch:''}])assert.doesNotThrow(()=>parseBackup(makeBackup({...ledger,records:[{...record,...fields}]},mode),mode));
 for(const fields of [{productName:3},{batch:'a\u0001'},{expiryDate:'invalid'},{harvestDate:'2026-02-30'},{harvestDate:'2026-12-10',expiryDate:'2026-12-01'}])assert.throws(()=>parseBackup(makeBackup({...ledger,records:[{...record,...fields}]},mode),mode));
});
test('corrupt JSON and invalid structure are archived byte-for-byte before recovery',async()=>{
 for(const corrupt of ['{broken',JSON.stringify({version:999})]){
  const s=store({[key]:corrupt,[oldKey]:'old raw'}),result=await restoreBackup(s,locks,mode,backup,warehouseSnapshot(s,mode));
  assert.deepEqual(readWarehouse(s,mode),result.ledger);
  assert.equal(JSON.parse(s.getItem(result.recoveryKey)).current,corrupt);
  assert.equal(JSON.parse(s.getItem(result.recoveryKey)).legacy,'old raw');
 }
});
test('corrupt legacy-only store can be recovered and healthy revisions advance',async()=>{
 const s=store({[oldKey]:'{broken'}),r=await restoreBackup(s,locks,mode,backup,warehouseSnapshot(s,mode));
 assert.equal(JSON.parse(s.getItem(r.recoveryKey)).legacy,'{broken');
 const healthy=await restoreBackup(s,locks,mode,backup,warehouseSnapshot(s,mode));
 assert.equal(healthy.ledger.revision,r.ledger.revision+1);assert.equal(healthy.recoveryKey,null);
});
test('changed storage is rejected inside the lock even with the same revision',async()=>{
 for(const changedKey of [key,oldKey]){
  const s=store({[key]:JSON.stringify(ledger)}),expected=warehouseSnapshot(s,mode);
  const racingLock={request:async(k,fn)=>{s.setItem(changedKey,'changed');return fn();}};
  await assert.rejects(restoreBackup(s,racingLock,mode,backup,expected),/Kho đã thay đổi/);
  assert.equal(s.getItem(changedKey),'changed');assert.equal(s.data.size,changedKey===key?1:2);
 }
});
test('archive quota and restore write failure leave original data untouched',async()=>{
 for(const failArchive of [true,false]){
  const s=store({[key]:'{broken'}),write=s.setItem;
  s.setItem=(k,v)=>{if(failArchive||k===key)throw Error('Quota');return write(k,v);};
  await assert.rejects(restoreBackup(s,locks,mode,backup,warehouseSnapshot(s,mode)),/Quota/);
  assert.equal(s.getItem(key),'{broken');assert.equal(s.data.size,failArchive?1:2);
 }
});
test('invalid backup and wrong mode never replace or archive existing data',async()=>{
 for(const text of ['bad',makeBackup(ledger,'real')]){
  const s=store({[key]:'{broken'});
  await assert.rejects(restoreBackup(s,locks,mode,text,warehouseSnapshot(s,mode)));
  assert.deepEqual([...s.data],[[key,'{broken']]);
 }
});

test('load failure clears stale stock UI and disables export; recovery renders again',()=>{
 const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const load=source.match(/function loadRecords\(\)\{[^\n]+/)[0];
 const render=source.slice(source.indexOf('function renderStock(){'),source.indexOf("$('stockSearch').oninput"));
 const elements=new Map();
 function element(id){if(!elements.has(id))elements.set(id,{textContent:'stale',value:'',hidden:false,disabled:false,children:['old row'],replaceChildren(){this.children=[];},querySelector(s){return element(id+' '+s);}});return elements.get(id);}
 const chart=[];const ctx={tr:s=>s,itemCount:n=>n+" vật",$:element,readWarehouse:()=>{throw Error('corrupt');},acceptLedger:()=>{},localStorage:{},mode,renderHistory:()=>{},renderShipments:()=>{},notice:()=>{},log:()=>{},renderStockComposition:rows=>chart.push(rows),fmt:String,expiryState:()=>({className:''})};
 vm.runInNewContext(load+'\n'+render+'\nloadRecords();',ctx);
 for(const id of ['stockCount','stockMass','expiringCount','expiredCount'])assert.equal(element(id).textContent,'—');
 assert.equal(element('stockCsv').disabled,true);assert.equal(element('stockRows').children.length,0);
 assert.match(element('stockEmpty p').textContent,/Không đọc/);assert.match(element('stockPieEmpty p').textContent,/Không đọc/);assert.equal(chart.at(-1).length,0);
 vm.runInNewContext('storageBroken=false;renderStock();',ctx);
 assert.equal(element('stockCount').textContent,'0 vật');assert.equal(element('stockEmpty p').textContent,'Kho chưa có hàng');assert.equal(element('stockPieEmpty p').textContent,'Chưa có hàng trong kho');
});
