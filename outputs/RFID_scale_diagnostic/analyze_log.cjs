// Usage: node analyze_log.cjs measurement.jsonl
// Use only a constant-load segment; never interpret a load step as noise.
const fs=require('fs');
let bad=0,duplicate=0,missing=0,invalid=0,prev=null,rows=[];
for(const line of fs.readFileSync(process.argv[2],'utf8').split(/\r?\n/)) {
 if(!line.trim())continue;
 let x;try{x=JSON.parse(line)}catch{bad++;continue}
 if(x.sample===prev){duplicate++;continue}
 if(prev!==null) {
  const delta=(x.sample-prev)>>>0;
  if(delta>10000)throw Error('Reset/discontinuity: split log by boot');
  if(delta>1)missing+=delta-1;
 }
 prev=x.sample;
 if(!x.valid){invalid++;continue}
 rows.push(x);
}
if(rows.length<2)throw Error('Need at least two valid unique samples after tare');
if(new Set(rows.map(x=>x.tare_seq)).size!==1)throw Error('Split log at each tare');
const t0=rows[0].sample_ms;
const seconds=x=>((x.sample_ms-t0)>>>0)/1000;
function stats(a){const mean=a.reduce((s,v)=>s+v,0)/a.length; return {n:a.length,mean,sd:a.length>1?Math.sqrt(a.reduce((s,v)=>s+(v-mean)**2,0)/(a.length-1)):null,peak_to_peak:Math.max(...a)-Math.min(...a)}}
const duration=seconds(rows.at(-1));
const bins=new Map();
for(const x of rows){const k=Math.floor(seconds(x)/60);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(x)}
console.log(JSON.stringify({duration_s:duration,bad,duplicate,missing,invalid,
 effective_sample_hz:(rows.length-1)/duration,
 raw:stats(rows.map(x=>x.adc_raw)),
 unfiltered_g:stats(rows.map(x=>x.unfiltered_cg/100)),
 filtered_g:stats(rows.map(x=>x.weight_g)),
 minutes:[...bins].map(([minute,r])=>({minute,...stats(r.map(x=>x.weight_g))})),
 note:'Whole-run SD includes drift. Inspect minute windows and compare means. Partial minute bins are retained.'},null,2));
