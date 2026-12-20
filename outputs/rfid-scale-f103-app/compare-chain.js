// Exact float32 mirror of firmware/Core/Src/compare.c, schema 1.
// Deliberately no knowledge of current step or target mass.
export const ALL=32;
const F=Math.fround;
export const sourceId='RS-20261219062942399';
export const knots=[0,100,500,1000,2000,2500,2600,3000,3600,5000,6000,7000,8000,8500,8600];
export const curves=[
 [0,23168,117225,236799,474982,593971,618250,713676,857470,1191600,1428039,1666323,1905152,2024062,2048213],
 [3301,27851,123370,242396,481334,598939,623020,719728,862723,1196755,1434628,1672403,1909289,2027579,2048213]
];
export function convert(signal,down){
  const c=curves[down],x=F(signal+c[0]);
  if(x>c[14]||signal< -4800)return null;
  let i=1;
  while(i<14&&x>c[i])i++;
  const fraction=F(F(x-c[i-1])/(c[i]-c[i-1]));
  return F(knots[i-1]+F(fraction*(knots[i]-knots[i-1])));
}
export function decodeExtra(v){
  const f=i=>v.getFloat32(i,true),u=i=>v.getUint8(i);
  if(u(95)!==1||u(88)>7||u(92)>1||u(93)>1||u(94)>1)throw Error('Sai phiên bản hoặc trạng thái V0–V5.');
  return {correction:f(64),v2:f(68),v3:f(72),v4:f(76),v5:f(80),trend:f(84),locks:u(88),
    event2:u(89),event3:u(90),event4:u(91),down:u(92),tracking:u(93),outside:u(94)};
}
export class Chain {
  history=[];
  zero=0;
  since=null;
  shift=0;
  locked=true;
  down=0;
  anchor=0;
  seed(held){
    this.held=held;
    this.second={locked:true,held,since:null};
    this.third={locked:true,held,since:null};
  }
  step(x,value,raw,pp,advance){
    const h=this.history;
    h.push(value);
    if(h.length>6)h.shift();
    const trend=h.length===6?F(value-h[0]):0;
    let tracking=0;
    if(h.length===6&&Math.abs(raw)<20&&Math.abs(value)<20&&pp<2.5&&Math.abs(trend)<.5){
      this.since??=x.ms;
      if(((x.ms-this.since)>>>0)>=1000){
        this.zero=F(this.zero+Math.max(F(-.1),Math.min(F(.1),F(value-this.zero))));
        tracking=1;
      }
    }else this.since=null;
    const v2=F(value-this.zero),v3=v2;
    const two=advance(this.second,v2,pp,x.ms,0);
    const three=advance(this.third,v3,pp,x.ms,0,h.length===6&&Math.abs(trend)<=F(.8),600);
    let event4=0;
    if(this.locked){
      this.shift=Math.abs(F(v3-this.held))>5?this.shift+1:0;
      if(this.shift>=3)event4|=2;
      if(pp>7.5)event4|=4;
      if(event4){this.locked=false;this.shift=0;}
      else if(tracking)this.held=v3;
    }else if(three.locked){this.locked=true;this.held=v3;event4=1;}
    const v4=this.locked?this.held:v3;
    const change=F(v4-this.anchor);
    const down=change>50?0:change< -50?1:this.down;
    if(this.locked){this.down=down;this.anchor=v4;}
    const result=convert(F(v4*Math.abs(x.factor)),down);
    return {correction:this.zero,v2,v3,v4,v5:result??0,trend,locks:+two.locked+2*three.locked+4*this.locked,
      event2:two.event,event3:three.event,event4,down,tracking,outside:+(result==null)};
  }
}
