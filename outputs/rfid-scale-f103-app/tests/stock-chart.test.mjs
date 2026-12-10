import test from 'node:test';
import assert from 'node:assert/strict';
import {stockComposition} from '../stock-chart.js';
import {stockIndex} from '../warehouse.js';

test('stock composition handles empty, invalid and single-product stocks',()=>{
 assert.deepEqual(stockComposition([{weight:0},{weight:-1},{weight:NaN}]),{total:0,productCount:0,segments:[]});
 const c=stockComposition([{productName:' Gạo ',weight:500},{productName:'gạo',weight:1000}]);
 assert.equal(c.total,1500);assert.equal(c.productCount,1);assert.equal(c.segments[0].share,1);
});
test('stock composition retains the total and groups the small categories',()=>{
 const c=stockComposition(Array.from({length:9},(_,i)=>({productName:'Sản phẩm '+i,weight:(i+1)*100})));
 assert.equal(c.total,4500);assert.equal(c.productCount,9);assert.equal(c.segments.length,6);
 assert.equal(c.segments.at(-1).weight,1000);assert.equal(c.segments.at(-1).members.length,4);
 assert.ok(Math.abs(c.segments.reduce((sum,item)=>sum+item.share,0)-1)<1e-10);
});
test('composition from current stock excludes dispatched items and old EPC records',()=>{
 const old={id:'old',epc:'E28278840000000000901DB7',weight:500,mode:'demo',productName:'Gạo',time:'2026-12-09T00:00:00Z'};
 const current={...old,id:'current',weight:2000,time:'2026-12-10T00:00:00Z'};
 const other={...current,id:'other',epc:'E28278840000000000901DB8',weight:300,productName:'Đậu'};
 const ledger={records:[current,other,old],shipments:[{mode:'demo',items:[current]}]};
 const c=stockComposition([...stockIndex(ledger,'demo').values()]);
 assert.equal(c.total,300);assert.equal(c.segments[0].name,'Đậu');
});
