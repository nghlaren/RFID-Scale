import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateMetadata,csv,SAMPLE_EPC} from '../core.js';
test('lot fields are required, trimmed, and calendar dates checked',()=>{
 const good={productName:' Gạo ST25 ',batch:' LO-01 ',harvestDate:'2026-10-16',expiryDate:'2026-10-20'};
 assert.equal(validateMetadata(good).productName,'Gạo ST25');
 assert.equal(validateMetadata(good).batch,'LO-01');
 for(const bad of [{productName:''},{productName:'x'.repeat(121)},{productName:'x\ny'},{batch:' '},{harvestDate:''},{expiryDate:'2026-10-15'},{harvestDate:'2026-02-29'},{harvestDate:'2026-04-31'},{batch:'x'.repeat(81)}])assert.throws(()=>validateMetadata({...good,...bad}));
 assert.equal(validateMetadata({...good,harvestDate:'2024-02-29'}).harvestDate,'2024-02-29');
});
test('CSV preserves metadata and legacy records and neutralizes lot formulas',()=>{
 const old={epc:SAMPLE_EPC,weight:1997.34,time:'2026-10-16T10:00:00Z',mode:'real'};
 const text=csv([{...old,productName:'=SUM(1,2)',batch:'=1+1',harvestDate:'2026-10-16',expiryDate:'2026-11-16'},old]);
 assert.ok(text.includes('"\'=SUM(1,2)"'));assert.ok(text.includes('"Tên sản phẩm"'));
 assert.ok(text.includes('"Số lô","Ngày thu hoạch","Hạn sử dụng"'));
 assert.ok(text.includes('"\'=1+1","2026-10-16","2026-11-16"'));
 assert.ok(text.includes('"1997.34","","","","Thiết bị thật"'));
});
