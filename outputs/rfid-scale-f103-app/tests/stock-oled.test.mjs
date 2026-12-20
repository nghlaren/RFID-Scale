import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WeighSession,SAMPLE_EPC,formatReferenceWeight,csv} from '../core.js';
import {stockIndex,addStock,dispatchStock} from '../warehouse.js';
import {makeBackup,parseBackup} from '../backup.js';

function ready(extra,grams=5942.6){
  const m=new WeighSession();
  for(let t=0;t<=2200;t+=100){
    const loaded=t>1000;
    m.ingest({sample:t/100,ms:t,status:0,valid:1,tare_done:1,stable:1,
      weight_g:loaded?grams:0,...(loaded?extra:{})},t);
    if(loaded)m.tag(SAMPLE_EPC,t);
  }
  return m;
}

test('new receipt and dispatch use the frozen OLED weight, USB value survives JSON restore',()=>{
  const model=ready({oled:'6000 g'});
  const s=model.state(2200,true);
  assert.equal(s.ok,true);
  assert.equal(s.weight,6000);
  assert.equal(s.usbWeight,5942.6);
  assert.equal(s.weightSource,'oled');
  model.ingest({...model.scale,weight_g:0,oled:'0 g',sample:23,ms:2300},2300);
  const base={mode:'real',time:'2026-12-21T01:00:00Z',productName:'Rice',batch:'L1',harvestDate:'2026-12-20',expiryDate:'2027-12-20'};
  const old={...base,id:'old',epc:'AABBCCDD',weight:1997.34};
  const entry={...base,id:'new',epc:s.epc,weight:s.weight,usbWeight:s.usbWeight,weightSource:s.weightSource};
  const ledger=addStock({version:2,revision:0,records:[old],shipments:[]},entry);
  assert.equal(stockIndex(ledger,'real').get(s.epc).weight,6000);
  assert.match(csv(ledger.records),/"6000.00"/);
  const sent=dispatchStock(ledger,{epc:s.epc,recordId:'new',mode:'real',id:'ship',number:'S1',time:base.time});
  const restored=parseBackup(makeBackup(sent,'real'),'real');
  assert.deepEqual(restored.shipments[0].items[0],entry);
  assert.equal(restored.records[1].weight,1997.34);
});

test('no stock entry for OLED warnings, missing digits, nonpositive weights or invalid steps',()=>{
  for(const oled of ['...', 'QUA TAI','NGOAI DAI','',null,'0 g','-10 g','5943 g','9000 g','6,000 g']){
    assert.equal(ready({oled}).state(2200,true).ok,false,String(oled));
  }
  assert.equal(ready({oled:'6000 g'}).state(3000,true).ok,false);
  assert.equal(ready({oled:'6000 g'}).state(2200,false).ok,false);
  assert.equal(ready({oled:'6000 g'},10001).state(2200,true).ok,false);
});

test('legacy and simulated stock entries match the displayed five-gram step',()=>{
  const s=ready({},1997.34).state(2200,true);
  assert.equal(s.weight,1995);
  assert.equal(s.weightSource,'display-5g');
});

test('reference rounds original USB grams to a signed integer, with no negative zero',()=>{
  for(const [v,text] of [[-6.6,'-7'],[-6.5,'-7'],[-6.4,'-6'],[-0.4,'0'],[0.5,'1'],[null,'—'],[NaN,'—']])
    assert.equal(formatReferenceWeight(v,'vi-VN'),text);
  assert.equal(formatReferenceWeight(5942.6,'vi-VN'),'5.943');
  assert.equal(formatReferenceWeight(5942.6,'en-GB'),'5,943');
});
