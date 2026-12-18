import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readMetrics} from '../cal-metrics.js';
import {parseScale} from '../core.js';
const x=parseScale(JSON.stringify({protocol:1,valid:0,weight_g:null,status:0,stable:0,sample:44,ms:4123,tare_done:1,cal_state:2,pp_dg:8,lock_ds:17,fs_hz:12}));
test('metrics independent from inventory validity during calibration',()=>{
  assert.deepEqual(readMetrics(x,0,0),{pp:0.8,t:1.7,f:12,note:''});
  assert.equal(readMetrics({...x,pp_dg:0},0,0).pp,0);
});
test('no fake zero for unsampled metrics or missing transitions',()=>{
  assert.deepEqual(readMetrics({...x,pp_dg:-1,lock_ds:0,fs_hz:0},0,0),{pp:null,t:null,f:null,note:''});
  assert.equal(readMetrics({...x,tare_done:0},0,0).pp,null);
});
test('legacy, stale, frozen, simulated and missing data have no live metrics',()=>{
  for (const args of [[null,0,0],[x,501,0],[x,0,510],[x,0,0,true],[{status:0},0,0],[{...x,status:-1},0,0]]) {
    const {pp,t,f,note}=readMetrics(...args);
    assert.deepEqual([pp,t,f],[null,null,null]);assert.ok(note);
  }
});