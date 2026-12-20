import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formatScaleWeight,parseScale} from '../core.js';

test('main weight display rounds to 5 g, including signed half steps and near zero',()=>{
  for(const [grams,expected] of [
    [-7.5,'-10'],[-2.5,'-5'],[-2.4,'0'],[-0,'0'],[0.1,'0'],[2.4,'0'],[2.5,'5'],
    [7.4,'5'],[7.5,'10'],[null,'—'],[NaN,'—'],[Infinity,'—']
  ])assert.equal(formatScaleWeight(grams,'vi-VN'),expected);
});

test('both languages show whole grams without changing the USB value or snapping to a test weight',()=>{
  const x=parseScale(JSON.stringify({valid:1,stable:1,tare_done:1,status:0,sample:17,ms:3400,weight_g:5942.6}));
  assert.equal(formatScaleWeight(x.weight_g,'vi-VN'),'5.945');
  assert.equal(formatScaleWeight(x.weight_g,'en-GB'),'5,945');
  assert.equal(x.weight_g,5942.6);
  assert.equal(formatScaleWeight(9999.9,'en-GB'),'10,000');
});
