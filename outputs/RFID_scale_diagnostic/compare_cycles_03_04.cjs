const fs=require('fs'),path=require('path');
const dir=__dirname;
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
const results=['03','04'].map(id=>{
 const x=JSON.parse(fs.readFileSync(path.join(dir,`zero_cycles_${id}_analysis.json`),'utf8'));
 const ev=fs.readFileSync(path.join(dir,`zero_cycles_${id}_events.jsonl`),'utf8').trim().split(/\r?\n/).map(JSON.parse);
 const c=x.cycles;
 return {id,audit:x.audit,baseline_uptime_min:ev[0].nearest_prior_sample_ms/60000,
  mean_filtered_sd:mean(c.map(z=>z.common_20s.filtered.sd)),mean_raw_sd:mean(c.map(z=>z.common_20s.raw.sd)),
  common_stable_pct:100*c.reduce((s,z)=>s+z.common_20s.stable_pct/100*z.common_20s.filtered.n,0)/c.reduce((s,z)=>s+z.common_20s.filtered.n,0),
  local5s_filtered_residual_median:median(c.flatMap(z=>z.blocks.map(b=>b.trend.residual_sd))),
  recovery60_mean_abs_delta:mean(c.map(z=>Math.abs(z.recovery[2].delta_from_pre))),
  recovery60_max_abs_delta:Math.max(...c.map(z=>Math.abs(z.recovery[2].delta_from_pre))),
  final_zero_minus_first_pre:c.at(-1).recovery[2].filtered.mean-c[0].pre.filtered.mean,
  display_repeat:x.repeatability_common_20s,net_repeat:x.repeatability_common_20s_local_zero,
  cycles:c.map(z=>({cycle:z.cycle,pre:z.pre.filtered.mean,z10:z.recovery[0].filtered.mean,z30:z.recovery[1].filtered.mean,z60:z.recovery[2].filtered.mean,delta60:z.recovery[2].delta_from_pre,load:z.common_20s.filtered.mean,net_load:z.net_common_mean,sd:z.common_20s.filtered.sd,pp:z.common_20s.filtered.max-z.common_20s.filtered.min}))};
});
fs.writeFileSync(path.join(dir,'zero_cycles_03_04_comparison.json'),JSON.stringify({method:'Same extraction windows for both sessions. No firmware modification. Causal comparison limited by possible different load/sensitivity and firmware uptime.',results},null,2));
console.log(JSON.stringify(results.map(({cycles,...x})=>x),null,2));
