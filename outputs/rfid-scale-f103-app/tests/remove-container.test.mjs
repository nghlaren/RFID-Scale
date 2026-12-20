import test from 'node:test';
import assert from 'node:assert/strict';
import {registerContainer,removeContainer,addStock,dispatchStock,stockIndex} from '../warehouse.js';
import {issueFields,reconcile} from '../materials.js';
import {makeBackup,parseBackup} from '../backup.js';

test('delete empty container, protect stock and issues, reuse EPC with new tare and retain history',()=>{
  const mode='demo',time=new Date().toISOString(),epc='ABCD1234';
  const box={id:'a',boxName:'A',mode,time,epc,tareG:150,usbWeight:150,weightSource:'oled'};
  let l=registerContainer({version:2,revision:0,records:[],shipments:[]},box);
  assert.deepEqual(removeContainer(l,'a').containers,[]);
  const item={...box,id:'in',containerId:'a',weight:1350,usbWeight:1350,productName:'Green',batch:'01',materialCode:'G',colorCode:'GN'};
  l=addStock(l,item);
  assert.throws(()=>removeContainer(l,'a'),/rỗng/);
  const issue=issueFields(item,{...item,ok:true},'LSX-001',300);
  l=dispatchStock(l,{epc,mode,time,recordId:item.id,id:'out',number:'01',issue});
  assert.throws(()=>removeContainer(l,'a'),/rỗng/);
  const ret={...item,id:'back',weight:150,usbWeight:150};
  ret.result=reconcile(l.shipments[0],ret);
  l=removeContainer(addStock(l,ret),'a');
  assert.equal(l.containers.length,0);
  l=registerContainer(l,{...box,id:'b',tareG:180,usbWeight:180});
  l=addStock(l,{...item,id:'new',containerId:'b',tareG:180});
  assert.equal(stockIndex(l,mode).get(epc).tareG,180);
  assert.deepEqual(parseBackup(makeBackup(l,mode),mode),l);
  assert.equal(l.records[1].result.usedG,1200);
});
