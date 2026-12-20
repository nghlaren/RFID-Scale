import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recordedPlans,plans,makePlan} from '../test-plans.js';
import {Practice} from '../test-demo.js';
import {TestRun,summary} from '../test-engine.js';
import {testEnglish} from '../test-i18n.js';

test('only the ten recorded plans are offered and old definitions survive',()=>{
  assert.deepEqual(recordedPlans,['gd3_all','qt','gd3_00','gd2_01','gd2_02','gd2_04','drift3','reverse','zone','corner']);
  assert.ok(plans.gd3_01 && plans.gd2_03);
});
test('English test guidance preserves quantities and handles embedded phrases',()=>{
  assert.equal(testEnglish('Bước 3 / 10'),'Step 3 / 10');
  assert.equal(testEnglish('Giữ nguyên 2,5 kg tại tâm'),'Hold 2.5 kg at the centre');
  assert.equal(testEnglish('3.000,2 g'),'3,000.2 g');
  assert.equal(testEnglish('00001234567890123456789A'),'00001234567890123456789A');
});
for (const id of recordedPlans) test('English practice and results · '+id,()=>{
  const seen=new Set(plans[id]);
  const collect=o=>Object.values(o).forEach(x=>{if(typeof x==='string')seen.add(x);});
  makePlan(id).forEach(collect);
  const run=new TestRun(id,true),practice=new Practice(run);
  for(let i=0;i<5000 && run.active;i++){
    if(run.step.app)run.ctx.placed=true;
    run.confirm(practice.t);practice.advance();
    if(run.message)seen.add(run.message);
  }
  assert.equal(run.data.status,'pass');
  seen.add(run.data.reason||'');
  run.data.results.forEach(row=>collect([row.title,row.note]));
  summary(run.data,true).forEach(collect);
  const remaining=[...seen].map(testEnglish).filter(s=>/[À-ÖØ-öø-žẠ-ỹ]/.test(s));
  assert.deepEqual(remaining,[]);
});
