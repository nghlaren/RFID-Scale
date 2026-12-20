import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formatScaleWeight,parseScale,scaleIndicator} from '../core.js';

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

const sample={protocol:1,valid:1,stable:1,tare_done:1,status:0,sample:17,ms:3400,weight_g:5942.6};
test('mirror the actual OLED line from the same packet, independently of locale and stability',()=>{
  for(const locale of ['vi-VN','en-GB'])for(const stable of [0,1]){
    for(const [weight_g,oled] of [[5942.6,'6000 g'],[8450,'8490 g'],[14,'0 g'],[14,'10 g'],[-14,'-10 g'],[2.5,'0 g'],[2.5,'5 g']]){
      const x=parseScale(JSON.stringify({...sample,stable,weight_g,oled}));
      assert.deepEqual(scaleIndicator(x,locale),{text:oled.slice(0,-2),unit:true,mirror:true});
      assert.equal(x.weight_g,weight_g);
    }
  }
});
test('OLED warning and startup lines replace the whole number and unit, stale numbers never show',()=>{
  for(const oled of ['NGOAI DAI','QUA TAI','...'])
    assert.deepEqual(scaleIndicator({...sample,valid:0,oled},'vi-VN'),{text:oled,unit:false,mirror:true});
  for(const x of [null,{...sample,valid:0},{...sample,tare_done:0},{...sample,status:-1}])
    assert.equal(scaleIndicator(x&&{...x,oled:'6000 g'},'en-GB').text,'—');
});
test('older firmware and malformed mirror fields fall back to live 5 g display',()=>{
  for(const oled of [undefined,null,'','9999 g','9995 g','-8650 g','100.0 g','abc',[]])
    assert.deepEqual(scaleIndicator({...sample,oled},'en-GB'),{text:'5,945',unit:true,mirror:false});
});
