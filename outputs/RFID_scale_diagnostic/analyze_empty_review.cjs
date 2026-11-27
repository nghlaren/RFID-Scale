const fs=require('fs'),path=require('path');
const root=__dirname;
const lines=fs.readFileSync(path.join(root,'empty.jsonl'),'utf8').split(/\r?\n/).filter(x=>x.trim());
const all=lines.map(JSON.parse), valid=all.filter(x=>x.valid===1 && x.status===0);
const origin=valid[0].sample_ms;
for(const x of all){x.t=(x.sample_ms-origin)/1000;x.raw_g=(x.zero_offset_counts-x.adc_raw)/235.8;}
const stats=a=>{const n=a.length,mean=a.reduce((s,x)=>s+x,0)/n;return {n,mean,sd:Math.sqrt(a.reduce((s,x)=>s+(x-mean)**2,0)/(n-1)),min:Math.min(...a),max:Math.max(...a),pp:Math.max(...a)-Math.min(...a)}};
const quant=(a,q)=>{const b=a.slice().sort((a,b)=>a-b);return b[Math.floor(q*(b.length-1))]};
const fit=(r,key)=>{const mt=r.reduce((s,x)=>s+x.t,0)/r.length,my=r.reduce((s,x)=>s+x[key],0)/r.length;let xy=0,xx=0;for(const x of r){xy+=(x.t-mt)*(x[key]-my);xx+=(x.t-mt)**2}const slope=xy/xx;return {slope_g_min:slope*60,residual_sd:stats(r.map(x=>x[key]-(my+slope*(x.t-mt)))).sd}};
function summary(r){return {n:r.length,start_s:r[0].t,end_s:r.at(-1).t,raw:stats(r.map(x=>x.raw_g)),filtered:stats(r.map(x=>x.weight_g)),stable_pct:100*r.filter(x=>x.stable).length/r.length,linear:fit(r,'weight_g')};}
// Conservative exclusion: remove the entire last partial minute, not only the spike.
const clean=valid.filter(x=>x.t<1380);
const minute=Array.from({length:23},(_,i)=>summary(clean.filter(x=>x.t>=i*60 && x.t<(i+1)*60)));
const windows=Array.from({length:138},(_,i)=>clean.filter(x=>x.t>=i*10 && x.t<(i+1)*10));
const rawSD=windows.map(r=>fit(r,'raw_g').residual_sd),filtSD=windows.map(r=>fit(r,'weight_g').residual_sd);
const diffs=clean.slice(1).map((x,i)=>x.sample_ms-clean[i].sample_ms);
const skipped=clean.slice(1).reduce((s,x,i)=>s+x.sample-clean[i].sample-1,0);
const anomaly=valid.find(x=>x.t>1200 && Math.abs(x.raw_g)>20);
const tail=valid.filter(x=>x.t>=1380);
const seconds=Array.from({length:Math.ceil(tail.at(-1).t-1380)},(_,i)=>{const r=tail.filter(x=>x.t>=1380+i&&x.t<1381+i);return r.length?{t:1380+i,raw_min:Math.min(...r.map(x=>x.raw_g)),raw_max:Math.max(...r.map(x=>x.raw_g)),filtered_mean:stats(r.map(x=>x.weight_g)).mean}:null}).filter(Boolean);
const result={source:'empty.jsonl',total_records:all.length,invalid:all.filter(x=>!x.valid).length,status_counts:all.reduce((o,x)=>(o[x.status]=(o[x.status]||0)+1,o),{}),tare_seq:[...new Set(all.map(x=>x.tare_seq))],zero_offsets_valid:[...new Set(valid.map(x=>x.zero_offset_counts))],first_sample_ms:all[0].sample_ms,first_valid_ms:origin,last_sample_ms:all.at(-1).sample_ms,cutoff_s:1380,first_large_tail_event:anomaly,clean:summary(clean),first_last_min_drift:minute.at(-1).filtered.mean-minute[0].filtered.mean,first_last_5min_drift:stats(clean.filter(x=>x.t>=1080).map(x=>x.weight_g)).mean-stats(clean.filter(x=>x.t<300).map(x=>x.weight_g)).mean,local_10s_detrended_sd:{raw_median:quant(rawSD,.5),filtered_median:quant(filtSD,.5),raw_p90:quant(rawSD,.9),filtered_p90:quant(filtSD,.9)},logging:{skipped_adc_samples:skipped,logged_hz:(clean.length-1)/(clean.at(-1).t-clean[0].t),adc_hz_from_counter:(clean.at(-1).sample-clean[0].sample)/(clean.at(-1).t-clean[0].t),sample_interval_ms:stats(diffs)},minute,tail_seconds:seconds};
fs.writeFileSync(path.join(root,'empty_analysis.json'),JSON.stringify(result,null,2));
fs.writeFileSync(path.join(root,'empty_minute_stats.csv'),'minute_start,n,raw_mean_g,raw_sd_g,filtered_mean_g,filtered_sd_g,filtered_min_g,filtered_max_g,stable_pct\n'+minute.map((x,i)=>[i,x.n,x.raw.mean,x.raw.sd,x.filtered.mean,x.filtered.sd,x.filtered.min,x.filtered.max,x.stable_pct].join(',')).join('\n'));
console.log(JSON.stringify({...result,minute:minute.map((x,i)=>({minute:i,mean:x.filtered.mean,sd:x.filtered.sd,stable:x.stable_pct})),tail_seconds:seconds.filter(x=>x.raw_max>10||x.raw_min< -10)},null,2));
