import {practiceTrace} from './test-trace.js';
// A virtual F103 clock and scripted inputs for practice. No reference to a serial port.
const A='00001234567890123456789A',B='00001234567890123456789B';
export class Practice {
  constructor(run){
    if(!run.data.demo)throw Error('Chỉ dùng nguồn giả lập cho phiên mô phỏng.');
    this.run=run;this.t=0;this.seq=0;
    this.k={factor_milli:-243080,candidate_milli:0,reference_dg:50000,revision:0,state:0,result:0};
  }
  step(){
    const r=this.run;
    if(!r.active)return;
    const {step:s,ctx:c}=r;
    if(s.kind==='trace'){practiceTrace(this);return;}
    if(s.action&&!c.confirmed)return;
    this.t+=200;
    const t=this.t,age=t-c.start;
    let w=s.g??0,stable=age>400;
    if(s.kind==='tare'&&age<=1600)w=s.blank?0:s.basket?350:-350;
    if(s.kind==='tare'&&age===1800)this.seq++;
    if(s.kind==='noise')w=0.1*Math.round(Math.sin(t/800));
    if(s.kind==='mass'&&w>0)w+=((s.round??1)%3-1)*0.2;
    if(s.kind==='rfWindow')c.acked=true;
    if(s.scan==='C'||s.kind==='tag'||s.kind==='grid'||s.kind==='pair'||(s.kind==='tare'&&s.basket))r.tag(s.id==='B'?B:A,4,t);
    if(c.confirmed&&!c.sent&&['zero','span','save'].includes(s.kind)){
      c.sent=true;
      if(s.kind==='zero')this.k.state=3;
      if(s.kind==='span'){this.k.state=5;this.k.candidate_milli=-243100;}
      if(s.kind==='save'){
        this.k.state=6;this.k.saved=1;this.k.revision++;this.k.factor_milli=this.k.candidate_milli;
      }
      r.ack(t,s.kind,this.k);
      if(s.kind==='save')return;
    }
    if(s.kind==='point')w+=s.mm?((s.pos-4)*s.mm*.03):(s.pos-4)*.6;
    if(s.kind==='sweep'&&w>0)w*=.975;
    if(s.kind==='centerLoad')w+=(s.round??1)*.12+.4*(1-Math.exp(-age/6000));
    if(s.kind==='centerRest')w=7*Math.exp(-age/10000);
    if(s.kind==='drift')w+=1-Math.exp(-age/300000);
    if(s.kind==='recover')w=16*Math.exp(-age/14000);
    r.frame({weight_g:w,sample:t/100,ms:r.data.plan==='gd2_03'?t:1800000+t,raw:Math.round(120000-w*243),stable:+stable,
      valid:+![3,5].includes(this.k.state),tare_done:1,status:0,cal_state:this.k.state,cal_revision:this.k.revision,
      tare_seq:this.seq,pp_dg:2,lock_ds:13,fs_hz:11},t,this.k,s.scan!=='A');
  }
  advance(){
    const s=this.run.step;
    const speed=s?.kind==='trace'?12:['drift','recover'].includes(s?.kind)?200:
      ['noise','hold','background','rfWindow','sweep','baseline','centerLoad','centerRest'].includes(s?.kind)?100:
      ['point','rest'].includes(s?.kind)?35:['cumulative','ramp'].includes(this.run.data.plan)?12:2;
    for(let i=0;i<speed&&this.run.active&&s===this.run.step;i++)this.step();
  }
}
