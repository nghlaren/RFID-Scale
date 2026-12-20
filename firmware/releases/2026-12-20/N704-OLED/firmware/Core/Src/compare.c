/* Experimental only. One pass in order V0..V5 on each ADC conversion.
 * No operator target, reference mass, tare command or flash write enters here. */
#include "scale_trace.h"
#include <math.h>
#include <string.h>

typedef struct {float held; uint32_t since; uint8_t waiting,locked;} Gate;
static struct {
  Gate a,b;
  float recent[6],zero,held,anchor;
  uint32_t quietAt;
  uint8_t count,waiting,locked,shift,down;
} m;

/* GĐ2-02 RS-20261219062942399. Counts have increasing load polarity.
 * Subtract each sweep's unloaded reference (down zero = 3301).
 * The 8600 g sample is the common turning point. */
static const uint16_t loads[]={0,100,500,1000,2000,2500,2600,3000,3600,5000,6000,7000,8000,8500,8600};
static const int32_t curves[2][15]={
  {0,23168,117225,236799,474982,593971,618250,713676,857470,1191600,1428039,1666323,1905152,2024062,2048213},
  {3301,27851,123370,242396,481334,598939,623020,719728,862723,1196755,1434628,1672403,1909289,2027579,2048213}
};
static float convert(float signal,uint8_t down,uint8_t *outside)
{
  const int32_t *c=curves[down];
  float x=signal+c[0];
  if(x>c[14] || signal < -4800.0f){*outside=1;return 0;}
  int i=1;
  while(i<14 && x>c[i])++i;
  float fraction=(x-c[i-1])/(float)(c[i]-c[i-1]);
  return loads[i-1]+fraction*(loads[i]-loads[i-1]);
}

static uint8_t update(Gate *g,float v,const ScaleTrace *s,uint8_t allowed,uint32_t wait)
{
  if(g->locked){
    uint8_t why=(fabsf(v-g->held)>5.0f?TRACE_SHIFT:0)|(s->pp>7.5f?TRACE_SPREAD:0);
    if(why){g->locked=0;g->waiting=0;}
    return why;
  }
  if(allowed && s->pp<2.5f){
    if(!g->waiting){g->waiting=1;g->since=s->ms;}
    if(s->ms-g->since>=wait){g->held=v;g->locked=1;return TRACE_LOCK;}
  }else g->waiting=0;
  return 0;
}

void Compare_Sample(TraceAll *p)
{
  const ScaleTrace *s=&p->base;
  p->revision=1;
  float v=s->trialValue;
  if(s->ordinal<=8){
    memset(&m,0,sizeof(m));
    m.a.locked=m.b.locked=m.locked=1;
    m.held=m.a.held=m.b.held=s->lockValue;
  }else{
    /* V2. Only within the diagnostic run with an initially empty plate and
     * test masses >=100 g. Bound both the offset and the step per sample. */
    memmove(m.recent,m.recent+1,5*sizeof(float));
    m.recent[5]=v;
    if(m.count<6)++m.count;
    if(m.count==6)p->trend=v-m.recent[0];
    float raw=(float)(s->raw-s->zero)/s->factor;
    if(m.count==6 && fabsf(raw)<20 && fabsf(v)<20 && s->pp<2.5f && fabsf(p->trend)<0.5f){
      if(!m.waiting){m.waiting=1;m.quietAt=s->ms;}
      if(s->ms-m.quietAt>=1000u){
        float delta=v-m.zero;
        m.zero+=delta>0.10f?0.10f:delta< -0.10f?-0.10f:delta;
        p->tracking=1;
      }
    }else m.waiting=0;
  }
  p->correction=m.zero;
  p->v2=p->v3=v-m.zero;
  if(s->ordinal>8){
    p->event2=update(&m.a,p->v2,s,1,1000u);
    /* V3. Require a quiet range and a bounded change over five intervals. */
    p->event3=update(&m.b,p->v3,s,m.count==6 && fabsf(p->trend)<=0.80f,600u);
    /* V4. Keep the committed value. Release immediately on motion, or
     * after three consecutive excursions. Follow zero while unloaded. */
    if(m.locked){
      if(fabsf(p->v3-m.held)>5.0f)++m.shift;else m.shift=0;
      if(m.shift>=3)p->event4|=TRACE_SHIFT;
      if(s->pp>7.5f)p->event4|=TRACE_SPREAD;
      if(p->event4){m.locked=0;m.shift=0;}
      else if(p->tracking)m.held=p->v3;
    }else if(m.b.locked){
      m.locked=1;m.held=p->v3;p->event4=TRACE_LOCK;
    }
  }
  p->locks=m.a.locked|(m.b.locked<<1)|(m.locked<<2);
  p->v4=m.locked?m.held:p->v3;
  /* V5. Direction comes from the previous accepted plateau, never the plan. */
  uint8_t down=m.down;
  float change=p->v4-m.anchor;
  if(change>50.0f)down=0;
  if(change< -50.0f)down=1;
  if(m.locked){m.down=down;m.anchor=p->v4;}
  p->down=down;
  p->v5=convert(p->v4*fabsf(s->factor),down,&p->outside);
}
