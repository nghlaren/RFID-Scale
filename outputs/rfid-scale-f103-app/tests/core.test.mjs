import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseScale,LineDecoder,WeighSession,csv,SAMPLE_EPC} from '../core.js';
const sample=(n,w=0,stable=1)=>({weight_g:w,stable,valid:1,tare_done:1,status:0,sample:n,ms:n*100});
function empty(m){for(let t=0;t<=1000;t+=100)m.ingest(sample(t/100),t);}
function loaded(m){for(let t=1100;t<=2200;t+=100){m.ingest(sample(t/100,1997.34),t);m.tag(SAMPLE_EPC,t);}}
test('fragmented CRLF JSON, startup null and invalid payloads',()=>{
 const lines=[],d=new LineDecoder(s=>lines.push(parseScale(s)),()=>{}),data=JSON.stringify(sample(1))+'\r\n'+JSON.stringify({...sample(2),weight_g:null,valid:0,tare_done:0})+'\n';
 for(const c of new TextEncoder().encode(data))d.push(Uint8Array.of(c));assert.equal(lines.length,2);assert.equal(lines[1].weight_g,null);
 for(const bad of [{...sample(1),weight_g:null},{...sample(1),weight_g:'2'},{...sample(1),stable:3},{...sample(1),sample:-1}])assert.throws(()=>parseScale(JSON.stringify(bad)));
});
test('oversize line is dropped and decoder recovers',()=>{let lines=[],errors=0;const d=new LineDecoder(x=>lines.push(x),()=>errors++);d.push(new TextEncoder().encode('x'.repeat(5000)+'\n'+JSON.stringify(sample(1))+'\n'));assert.equal(errors,1);assert.equal(lines.length,1);});
test('requires empty platform, fresh scale, repeat EPC and steady weight',()=>{const m=new WeighSession();m.ingest(sample(1,2000),0);m.tag(SAMPLE_EPC,0);assert.equal(m.state(0,true).ok,false);empty(m);loaded(m);assert.equal(m.state(2200,true).ok,true);assert.equal(m.state(2800,true).ok,false);assert.equal(m.state(2200,false).ok,false);});
test('duplicate save blocked until empty/new cycle',()=>{const m=new WeighSession();empty(m);loaded(m);m.saved=true;assert.equal(m.state(2200,true).ok,false);for(let t=2300;t<=3400;t+=100)m.ingest(sample(t/100),t);assert.equal(m.active,false);assert.equal(m.armed,true);assert.equal(m.saved,false);assert.equal(m.tags.size,0);});
test('two EPCs lock session even if one expires',()=>{const m=new WeighSession();empty(m);loaded(m);m.tag('E28278840000000000901DB8',2200);for(let t=2300;t<5000;t+=100){m.ingest(sample(t/100,1997.34),t);m.tag(SAMPLE_EPC,t);}assert.equal(m.state(4900,true).ok,false);assert.equal(m.conflict,true);});
test('same EPC on antennas 3 and 4 remains one item',()=>{const m=new WeighSession();empty(m);loaded(m);m.tag(SAMPLE_EPC,2200,3);m.tag(SAMPLE_EPC,2200,4);assert.equal(m.tags.size,1);assert.equal(m.conflict,false);assert.equal(m.state(2200,true).ok,true);});
test('expired EPC, invalid scale, restart and stale recovery cannot save',()=>{const m=new WeighSession();empty(m);loaded(m);for(let t=2300;t<=4400;t+=100)m.ingest(sample(t/100,1997.34),t);assert.equal(m.state(4400,true).ok,false);m.ingest({...sample(45),valid:0,weight_g:null},4500);assert.equal(m.active,false);empty(m);loaded(m);m.ingest(sample(0,1997.34),2300);assert.equal(m.state(2300,true).ok,false);empty(m);loaded(m);m.ingest(sample(33,1997.34),3300);assert.equal(m.active,false);});
test('frozen sample counter and drift prevent saving',()=>{const m=new WeighSession();empty(m);loaded(m);for(let t=2300;t<=3000;t+=100)m.ingest({...sample(22,1997.34),ms:t},t);assert.equal(m.state(3000,true).ok,false);const m2=new WeighSession();empty(m2);for(let t=1100;t<=2200;t+=100){m2.ingest(sample(t/100,2000+t/10),t);m2.tag(SAMPLE_EPC,t);}assert.equal(m2.state(2200,true).ok,false);});
test('CSV keeps full EPC, decimals, source and ISO time',()=>{const text=csv([{time:'2026-10-16T10:00:00.000Z',epc:SAMPLE_EPC,weight:1997.34,mode:'real'}]);assert.ok(text.startsWith('\uFEFF'));assert.ok(text.includes('"1997.34"'));assert.ok(text.includes(SAMPLE_EPC));assert.ok(text.includes('Thiết bị thật'));});
