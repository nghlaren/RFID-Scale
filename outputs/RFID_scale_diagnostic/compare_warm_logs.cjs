const fs=require('fs'),path=require('path');
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const stats=a=>{const m=mean(a);return {n:a.length,mean:m,sd:Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1)),min:Math.min(...a),max:Math.max(...a)}};
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
function fit(r,key){let mt=mean(r.map(x=>x.t)),my=mean(r.map(x=>x[key])),xx=0,xy=0;for(const x of r){xx+=(x.t-mt)**2;xy+=(x.t-mt)*(x[key]-my)}let b=xy/xx;return {g_min:b*60,residual_sd:stats(r.map(x=>x[key]-my-b*(x.t-mt))).sd};}
function analyze(name){
 let bad=0,dup=0,reset=0,last=null;const all=[];
 for(const line of fs.readFileSync(path.join(__dirname,name),'utf8').split(/\r?\n/)){
  if(!line.trim())continue;let x;try{x=JSON.parse(line)}catch{bad++;continue}
  if(last&&x.sample===last.sample){dup++;continue}
  if(last&&(x.sample<last.sample||x.sample_ms<last.sample_ms))reset++;
  all.push(x);last=x;
 }
 const valid=all.filter(x=>x.valid===1&&x.status===0&&Number.isFinite(x.weight_g));
 const origin=valid[0].sample_ms;
 valid.forEach(x=>{x.t=(x.sample_ms-origin)/1000;x.raw_g=(x.zero_offset_counts-x.adc_raw)/235.8});
 const r=valid.filter(x=>x.t>=0&&x.t<1200);
 if(valid.at(-1).t<1199)throw Error('Not enough duration');
 const minute=Array.from({length:20},(_,i)=>{const a=r.filter(x=>x.t>=i*60&&x.t<(i+1)*60);return {minute:i,...stats(a.map(x=>x.weight_g)),raw_mean:mean(a.map(x=>x.raw_g)),stable_pct:mean(a.map(x=>x.stable))*100}});
 const blocks=Array.from({length:120},(_,i)=>r.filter(x=>x.t>=i*10&&x.t<(i+1)*10));
 const local={raw_sd_median:median(blocks.map(x=>fit(x,'raw_g').residual_sd)),filtered_sd_median:median(blocks.map(x=>fit(x,'weight_g').residual_sd))};
 const d=r.slice(1).map((x,i)=>x.sample_ms-r[i].sample_ms);
 const missing=r.slice(1).reduce((s,x,i)=>s+x.sample-r[i].sample-1,0);
 const first=mean(r.filter(x=>x.t<300).map(x=>x.weight_g)),end=mean(r.filter(x=>x.t>=900).map(x=>x.weight_g));
 return {file:name,bad,dup,reset,all_records:all.length,invalid:all.length-valid.length,statuses:[...new Set(all.map(x=>x.status))],fw:[...new Set(all.map(x=>x.fw))],tare_seq:[...new Set(all.map(x=>x.tare_seq))],zero_valid:[...new Set(valid.map(x=>x.zero_offset_counts))],first_record_ms:all[0].sample_ms,first_valid_ms:origin,full_valid_seconds:valid.at(-1).t,selected_n:r.length,selected_end_s:r.at(-1).t,filtered:stats(r.map(x=>x.weight_g)),raw:stats(r.map(x=>x.raw_g)),local,linear:fit(r,'weight_g'),first_min:minute[0].mean,last_min:minute[19].mean,drift_1min:minute[19].mean-minute[0].mean,first_5min:first,last_5min:end,drift_5min:end-first,stable_pct:mean(r.map(x=>x.stable))*100,missing_adc_samples:missing,adc_hz:(r.at(-1).sample-r[0].sample)/(r.at(-1).t-r[0].t),gaps_ms:stats(d),minute};
}
const result={method:'First 1200 seconds after first valid sample; original touch event excluded. Raw g uses retained 235.8 counts/g. Local noise: median residual SD after linear detrending in each 10-second bin.',runs:['empty.jsonl','empty_warm_20min_02.jsonl'].map(analyze)};
fs.writeFileSync(path.join(__dirname,'warm_comparison.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify(result,null,2));
