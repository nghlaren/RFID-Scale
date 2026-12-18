import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {F103Device} from '../device.js';
import {frame,NRNDecoder} from '../nrn.js';
import {SAMPLE_EPC,WeighSession} from '../core.js';
import {makeBackup,parseBackup,expiryState} from '../backup.js';
import {dispatchStock,stockIndex} from '../warehouse.js';
const sample=n=>({protocol:1,weight_g:1997.3,raw:33,stable:1,valid:1,tare_done:1,status:0,sample:n,ms:n*200,tare_supported:1,tare_seq:0});
const telemetry=x=>frame(15,1,[...new TextEncoder().encode(JSON.stringify(x))]);
test('F103 one-port handshake, fragmented telemetry and nested NRN, tare and stop',async()=>{
 let controller,options,signals,closed=false;const writes=[],scales=[],tags=[];
 const push=bytes=>{for(let i=0;i<bytes.length;i+=7)controller.enqueue(bytes.slice(i,i+7));};
 const decoder=new NRNDecoder(f=>{
  writes.push(f);
  if(f.mid===16){const mid=f.data[4];push(frame(15,16,[...frame(2,mid,mid===2?[1,15,2,15,3,15,4,15]:mid===12?[3,4,0,2]:[0])]));if(mid===16){const epc=Uint8Array.from(SAMPLE_EPC.match(/../g).map(v=>parseInt(v,16)));const nrn=frame(2,0,[0,epc.length,...epc,0x30,0,3],true);push(frame(15,16,[...nrn.slice(0,11)]));push(telemetry(sample(2)));push(frame(15,16,[...nrn.slice(11)]));}}
  else if(f.mid===2)push(telemetry({...sample(3),tare_seq:1,tare_done:0,valid:0,weight_g:null,stable:0}));
 });
 const port={readable:new ReadableStream({start(c){controller=c;}}),writable:new WritableStream({write:b=>decoder.push(b)}),open:async o=>{options=o;push(telemetry(sample(1)));},setSignals:async s=>{signals=s;},close:async()=>{closed=true;}};
 const device=new F103Device(port,x=>scales.push(x),t=>tags.push(t),()=>{},()=>{});
 await device.open([3]);await new Promise(r=>setTimeout(r,5));assert.equal(options.baudRate,115201);assert.equal(signals.dataTerminalReady,true);assert.equal(device.running,true);assert.equal(tags[0].epc,SAMPLE_EPC);assert.equal(tags[0].antenna,3);assert.equal(scales.length,2);
 await device.write();await new Promise(r=>setTimeout(r,5));assert.equal(scales.at(-1).tare_seq,1);assert.equal(scales.at(-1).valid,0);assert.equal(writes.at(-1).mid,2);
 await device.close();assert.equal(closed,true);assert.equal(writes.at(-1).data[4],255);
});
test('CRC-corrupt scale frame never updates a device reading',()=>{const scales=[];const d=new F103Device(null,x=>scales.push(x),()=>{},()=>{},()=>{});const bad=telemetry(sample(1));bad[bad.length-1]^=1;d.decoder.push(bad);assert.equal(scales.length,0);d.decoder.push(telemetry(sample(2)));assert.equal(scales.length,1);});
test('overload blocks an otherwise stable tagged session',()=>{const m=new WeighSession();for(let t=0;t<=1000;t+=100)m.ingest({...sample(t),weight_g:0},t);for(let t=1100;t<=2200;t+=100){m.ingest({...sample(t),weight_g:10005},t);m.tag(SAMPLE_EPC,t);}assert.match(m.state(2200,true).reason,/Quá tải/);assert.equal(m.state(2200,true).ok,false);});
const record={id:'r1',time:'2026-12-10T09:00:00Z',epc:SAMPLE_EPC,weight:1997.3,mode:'demo',productName:'Gạo',batch:'L1',harvestDate:'2026-12-01',expiryDate:'2026-12-16'};
const ledger={version:2,revision:1,records:[record],shipments:[]};
test('backup round-trip preserves both stock and dispatched history',()=>{let l=dispatchStock(ledger,{epc:SAMPLE_EPC,recordId:'r1',mode:'demo',id:'p1',number:'PX-1',time:'2026-12-10T10:00:00Z'});const restored=parseBackup(makeBackup(l,'demo'),'demo');assert.deepEqual(restored,l);assert.equal(stockIndex(restored,'demo').size,0);assert.throws(()=>parseBackup(makeBackup(l,'demo'),'real'));});
test('restore rejects malformed, contradictory and oversized ledgers',()=>{assert.throws(()=>parseBackup('bad','demo'));assert.throws(()=>parseBackup(makeBackup({...ledger,records:[{...record,weight:NaN}]},'demo'),'demo'));assert.throws(()=>parseBackup(makeBackup({...ledger,records:[{...record,expiryDate:'invalid'}]},'demo'),'demo'));let l=dispatchStock(ledger,{epc:SAMPLE_EPC,recordId:'r1',mode:'demo',id:'p1',number:'PX-1',time:'2026-12-10T10:00:00Z'});l.shipments[0].items[0].productName='Tampered';assert.throws(()=>parseBackup(makeBackup(l,'demo'),'demo'));});
test('expiry uses calendar dates including today and seven-day boundary',()=>{const d=new Date(2026,11,10,23,50);assert.equal(expiryState('2026-12-09',d).className,'expired');assert.equal(expiryState('2026-12-10',d).days,0);assert.equal(expiryState('2026-12-17',d).className,'soon');assert.equal(expiryState('2026-12-18',d).className,'');assert.equal(expiryState(null,d).days,null);});
test('compiled firmware fits F103 application and all exception vectors target relocated flash',()=>{const data=readFileSync(new URL('../firmware/build/rfid-f103-app.bin',import.meta.url));assert.ok(data.length>=268&&data.length<=54*1024);const sp=data.readUInt32LE(0);assert.ok(sp>0x20000000&&sp<=0x20005000&&sp%8===0);for(let i=1;i<66;i++){const v=data.readUInt32LE(i*4);if(!v)continue;assert.equal(v&1,1);assert.ok((v&~1)>=0x08002000&&(v&~1)<0x08002000+data.length);}});
