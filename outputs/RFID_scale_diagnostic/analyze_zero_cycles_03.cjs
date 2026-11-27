const fs=require('fs'),path=require('path');
const dir=__dirname,session=process.argv[2]||'03';
if(!/^\d{2}$/.test(session))throw Error('Session must be two digits');
const source=`zero_cycles_${session}.jsonl`;
const events=fs.readFileSync(path.join(dir,`zero_cycles_${session}_events.jsonl`),'utf8').trim().split(/\r?\n/).map(JSON.parse);
let bad=[],dups=0,reset=0,previous=null,all=[];
fs.readFileSync(path.join(dir,source),'utf8').split(/\r?\n/).forEach((line,i)=>{if(!line.trim())return;let x;try{x=JSON.parse(line)}catch{bad.push(i+1);return}if(previous&&previous.sample===x.sample){dups++;return}if(previous&&(x.sample<previous.sample||x.sample_ms<previous.sample_ms))reset++;all.push(x);previous=x;});
const data=all.filter(x=>x.valid===1&&x.status===0&&Number.isFinite(x.weight_g)).map(x=>({...x,t:x.sample_ms/1000,raw_g:(x.zero_offset_counts-x.adc_raw)/235.8}));
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function stats(a){if(!a.length)return null;const m=mean(a),b=[...a].sort((a,b)=>a-b);return {n:a.length,mean:m,sd:Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1)),min:b[0],max:b.at(-1),p05:b[Math.floor(.05*(b.length-1))],p95:b[Math.floor(.95*(b.length-1))]};}
function range(start,end){return data.filter(x=>x.t>=start&&x.t<end);}
function fit(r,key){const mt=mean(r.map(x=>x.t)),my=mean(r.map(x=>x[key]));let xx=0,xy=0;for(const x of r){xx+=(x.t-mt)**2;xy+=(x.t-mt)*(x[key]-my)}const b=xy/xx;return {slope_g_s:b,residual_sd:stats(r.map(x=>x[key]-my-b*(x.t-mt))).sd};}
function summarize(r){return {start_ms:r[0]?.sample_ms,end_ms:r.at(-1)?.sample_ms,filtered:stats(r.map(x=>x.weight_g)),raw:stats(r.map(x=>x.raw_g)),stable_pct:100*mean(r.map(x=>x.stable)),trend:r.length>1?fit(r,'weight_g'):null};}
function event(c,name){return events.find(x=>x.cycle===c&&x.event===name).nearest_prior_sample_ms/1000;}
function crossing(t,loading){const r=range(t-20,t+10);for(let i=1;i<r.length-3;i++){if(loading?r[i-1].raw_g<100:r[i-1].raw_g>100){if(r.slice(i,i+3).every(x=>loading?x.raw_g>100:x.raw_g<100))return r[i].t;}}return null;}
const cycles=[];
for(let c=1;c<=5;c++){
 const p=event(c,'placed'),r=event(c,'removed'),end=event(c,'empty_recovery_end');
 const actualP=crossing(p,true),actualR=crossing(r,false);
 if(actualP===null||actualR===null)throw Error('Missing transition '+c);
 const pre=summarize(range(actualP-12,actualP-2));
 const hold=summarize(range(p+5,Math.min(r,actualR)-5));
 const recovery=[10,30,60].map(t=>({second:t,...summarize(range(r+t-4,r+t)),delta_from_pre:mean(range(r+t-4,r+t).map(x=>x.weight_g))-pre.filtered.mean}));
 const first=summarize(range(p+5,p+10)),last=summarize(range(actualR-10,actualR-5));
 const blocks=[];for(let a=p+5;a+5<=actualR-5;a+=5)blocks.push(summarize(range(a,a+5)));
 const common=summarize(range(p+5,p+25));
 cycles.push({cycle:c,placed_ms:p*1000,removed_ms:r*1000,hold_event_seconds:r-p,placement_detected_ms:actualP*1000,removal_detected_ms:actualR*1000,place_marker_lag_s:p-actualP,remove_marker_lag_s:r-actualR,pre,hold,common_20s:common,net_common_mean:common.filtered.mean-pre.filtered.mean,net_hold_mean:hold.filtered.mean-pre.filtered.mean,hold_first_5s:first,hold_last_5s:last,hold_change:last.filtered.mean-first.filtered.mean,recovery,blocks});
}
const baseline=summarize(range(event(0,'empty_baseline_start'),event(0,'empty_baseline_start')+60));
const result={source,method:{pre:'10 seconds ending 2 seconds before detected raw load transition >100g (3 samples)',hold:'from placed event +5s to earlier of removed event / raw removal transition -5s',recovery:'4-second average ending at event +10,+30,+60s',conversion:'Retained 235.8 counts/g; not independently calibrated'},audit:{records:all.length,bad_lines:bad,duplicates:dups,resets:reset,invalid:all.length-data.length,statuses:[...new Set(all.map(x=>x.status))],valid_zeros:[...new Set(data.map(x=>x.zero_offset_counts))],tare_seq:[...new Set(all.map(x=>x.tare_seq))],duration_s:(all.at(-1).sample_ms-all[0].sample_ms)/1000,event_sample_matches:events.every(e=>all.some(x=>x.sample===e.sample&&x.sample_ms===e.nearest_prior_sample_ms)),missing_samples:all.slice(1).reduce((s,x,i)=>s+x.sample-all[i].sample-1,0)},baseline,cycles,repeatability_display:stats(cycles.map(x=>x.hold.filtered.mean)),repeatability_local_zero:stats(cycles.map(x=>x.net_hold_mean))};
result.repeatability_common_20s=stats(cycles.map(x=>x.common_20s.filtered.mean));
result.repeatability_common_20s_local_zero=stats(cycles.map(x=>x.net_common_mean));
fs.writeFileSync(path.join(dir,`zero_cycles_${session}_analysis.json`),JSON.stringify(result,null,2));
console.log(JSON.stringify({audit:result.audit,baseline:baseline.filtered,cycles:cycles.map(x=>({cycle:x.cycle,pre:x.pre.filtered.mean,z:x.recovery.map(z=>z.filtered.mean),delta:x.recovery.map(z=>z.delta_from_pre),holdMean:x.hold.filtered.mean,common:x.common_20s.filtered.mean,netCommon:x.net_common_mean,commonSd:x.common_20s.filtered.sd,rawSd:x.common_20s.raw.sd,commonPp:x.common_20s.filtered.max-x.common_20s.filtered.min,commonStable:x.common_20s.stable_pct,holdChange:x.hold_change,holdSd:x.hold.filtered.sd,seconds:x.hold_event_seconds,blockMeans:x.blocks.map(b=>b.filtered.mean)})),repeat:result.repeatability_common_20s,netRepeat:result.repeatability_common_20s_local_zero},null,2));
