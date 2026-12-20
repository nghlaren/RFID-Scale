import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareTags,issueDifference,stockReport} from '../stock-report.js';
import {reconcile} from '../materials.js';

const time='2026-12-20T12:00:00Z';
const a={id:'a',mode:'demo',epc:'AAAAAAAA',productName:'Green',materialCode:'G',tareG:150,weight:1350,time};
const b={...a,id:'b',epc:'BBBBBBBB',productName:'Red',materialCode:'R',weight:1150};
const issue=(item,id,grossG=item.weight)=>({id,time,items:[item],issue:{grossG,targetG:300,order:id}});
function back(bill,id,weight){
  const r={...bill.items[0],id,weight};
  return {...r,result:reconcile(bill,r)};
}

test('warehouse balances for two boxes, open issue, return and reuse on tied timestamps',()=>{
  const l={records:[b,a],shipments:[]};
  assert.equal(stockReport(l).total.available,2200);
  const first=issue(a,'LSX-001');
  l.shipments.unshift(first);
  assert.deepEqual(stockReport(l).total,{received:2200,issued:1200,used:0,adjustment:0,available:1000});
  const ret=back(first,'r1',1020);
  l.records.unshift(ret);
  const report=stockReport(l);
  assert.deepEqual(report.total,{received:2200,issued:0,used:330,adjustment:0,available:1870});
  assert.deepEqual(report.events.map(e=>[e.before,e.delta,e.after]),[[1000,870,1870],[2200,-1200,1000],[1200,1000,2200],[0,1200,1200]]);
  const second=issue(ret,'LSX-002');
  l.shipments.unshift(second);
  l.records.unshift(back(second,'r2',150));
  assert.deepEqual(stockReport(l).total,{received:2200,issued:0,used:1200,adjustment:0,available:1000});
});

test('pre-issue discrepancies are accounted separately from usage, with no double-counted returns',()=>{
  for(const difference of [-50,50]){
    const bill=issue(a,'LSX',a.weight+difference);
    const delta=issueDifference(a,bill.issue.grossG);
    assert.equal(delta.difference,difference);
    assert.equal(delta.percent,100*difference/1200);
    const l={records:[a],shipments:[bill]};
    assert.equal(stockReport(l).total.issued,1200+difference);
    l.records.unshift(back(bill,'r',1020));
    const t=stockReport(l).total;
    assert.equal(t.used,330+difference);
    assert.equal(t.adjustment,difference);
    assert.equal(t.available,870);
    assert.equal(t.received+t.adjustment,t.available+t.used+t.issued);
  }
});
test('combine lots by code, exclude legacy records with no tare and preserve original data',()=>{
  const ledger={records:[a,{...b,materialCode:'G',batch:'02'},{id:'old',weight:750}],shipments:[]};
  const copy=structuredClone(ledger),report=stockReport(ledger);
  assert.equal(report.unknown,1);
  assert.equal(report.groups.length,1);
  assert.equal(report.groups[0].received,2200);
  assert.deepEqual(ledger,copy);
});
test('RFID compares unique full EPCs against available stock only, including missing and off-stock tags',()=>{
  const d=new Map([[a.epc,{item:a}],[b.epc,{item:b}],['C',{box:{}}],['D',{bill:{}}],['E',{state:'archived'}]]);
  const r=compareTags([a.epc,a.epc,'C','D','E','F'],d);
  assert.deepEqual([r.expected,r.matched,r.missing,r.extra,r.unknown],[2,1,1,2,2]);
  assert.equal(r.rows.at(-1).epc,b.epc);
  assert.equal(compareTags([],d).missing,2);
  assert.equal(compareTags([a.epc,b.epc],d).missing,0);
  assert.equal(d.get(a.epc).item.weight,1350);
});
