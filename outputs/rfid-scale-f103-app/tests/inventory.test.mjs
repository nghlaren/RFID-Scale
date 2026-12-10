import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inventoryIndex,inventoryMessage,SAMPLE_EPC} from '../core.js';
test('inventory lookup uses full EPC, latest record and current real/demo mode',()=>{
 const rows=[{epc:SAMPLE_EPC.toLowerCase(),productName:'Gạo ST25',mode:'real'},{epc:SAMPLE_EPC,productName:'Tên cũ',mode:'real'},{epc:SAMPLE_EPC,productName:'Mô phỏng',mode:'demo'}];
 assert.equal(inventoryIndex(rows,'real').get(SAMPLE_EPC).productName,'Gạo ST25');
 assert.equal(inventoryIndex(rows,'demo').get(SAMPLE_EPC).productName,'Mô phỏng');
 assert.equal(inventoryIndex(rows,'real').has(SAMPLE_EPC.slice(0,-2)),false);
 assert.equal(inventoryIndex(rows,'real').has('E28278840000000000901DB8'),false);
});
test('saved EPC message names the product and identifies legacy missing names',()=>{
 assert.equal(inventoryMessage(SAMPLE_EPC,{productName:'Gạo ST25'}),'EPC '+SAMPLE_EPC+' — Gạo ST25 đã lưu trong kho');
 assert.match(inventoryMessage(SAMPLE_EPC,{}),/Chưa có tên sản phẩm đã lưu trong kho/);
});
