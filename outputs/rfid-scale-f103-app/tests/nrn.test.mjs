import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {crc16,frame,NRNDecoder,parseTag,NRNReader,antennaMask} from '../nrn.js';
import {SAMPLE_EPC} from '../core.js';
const epc=Uint8Array.from(SAMPLE_EPC.match(/../g).map(x=>parseInt(x,16)));
const tagFrame=(antenna=1)=>frame(2,0,[0,epc.length,...epc,0x30,0,antenna],true);
test('antennas 3 and 4 share mask 0x0c and invalid selections are rejected',()=>{assert.equal(antennaMask([3,4]),12);assert.equal(antennaMask([3,4,3]),12);assert.equal(antennaMask(1),1);for(const bad of [[],[0],[5],['3'],[NaN]])assert.throws(()=>antennaMask(bad));});
test('CRC reference vector, outbound commands and bitmask',()=>{assert.equal(crc16(new TextEncoder().encode('123456789')),0x31c3);const stop=frame(2,0xff);assert.deepEqual([...stop.slice(0,7)],[0x5a,0,1,2,255,0,0]);const start=frame(2,0x10,[0,0,0,1,1]);assert.equal(start[6],5);});
test('fragmented/coalesced frames and bad CRC recovery',()=>{const frames=[];let errors=0;const d=new NRNDecoder(f=>frames.push(f),()=>errors++);const bad=tagFrame();bad[bad.length-1]^=1;d.push(Uint8Array.from([99,88,...bad]));const good=tagFrame();for(const b of good)d.push(Uint8Array.of(b));d.push(frame(2,0xff,[0]));assert.equal(frames.length,2);assert.ok(errors>0);assert.equal(parseTag(frames[0]).epc,SAMPLE_EPC);assert.equal(parseTag(frames[1]),null);});
test('malformed and non-notification EPC payloads ignored',()=>{assert.equal(parseTag({notify:false,category:2,mid:0,data:new Uint8Array(40)}),null);assert.equal(parseTag({notify:true,category:2,mid:0,data:Uint8Array.of(255,255,1,2,3)}),null);});
test('actual COM6 capture decodes notification flags and EPC from both antennas',()=>{
 const captured=readFileSync(new URL('./fixtures/com6-antenna34.bin',import.meta.url));
 const tags=[],logs=[],reader=new NRNReader(null,t=>tags.push(t),m=>logs.push(m),()=>{});reader.running=true;
 for(let i=0;i<captured.length;i+=7)reader.decoder.push(captured.subarray(i,i+7));
 assert.equal(tags.length,47);assert.ok(tags.every(t=>t.epc===SAMPLE_EPC));assert.deepEqual([...new Set(tags.map(t=>t.antenna))].sort(),[3,4]);
 assert.equal(reader.running,false);assert.equal(reader.decoder.buffer.length,0);assert.ok(!logs.some(m=>m.includes('CRC')));
});
test('real adapter handshakes and starts/stops over mock WebSerial byte stream',async()=>{
 let controller,closed=false,writes=[];const port={readable:new ReadableStream({start(c){controller=c;}}),writable:new WritableStream({write(b){writes.push(b);const mid=b[4];controller.enqueue(frame(2,mid,mid===2?[1,15,2,15,3,15,4,15]:mid===12?[3,4,0,2]:[0]));if(mid===0x10){controller.enqueue(tagFrame(3));controller.enqueue(tagFrame(4));}}}),open:async()=>{},close:async()=>{closed=true;}};
 const tags=[],r=new NRNReader(port,t=>tags.push(t),()=>{},()=>{});await r.connect([3,4]);await new Promise(resolve=>setTimeout(resolve,10));assert.equal(r.running,true);assert.deepEqual([...writes[3].slice(7,12)],[0,0,0,12,1]);assert.deepEqual(tags.map(t=>t.antenna),[3,4]);assert.ok(tags.every(t=>t.epc===SAMPLE_EPC));await r.close();assert.equal(closed,true);assert.deepEqual(writes.map(b=>b[4]),[255,2,12,16,255]);
});
