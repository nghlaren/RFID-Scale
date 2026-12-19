#include "main.h"
#include "app_protocol.h"
#include "calibration.h"
#include "scale_trace.h"
#include <string.h>
#include <math.h>

/* 0x10 is an exclusive V1 experiment, not a fourth ablation bit. */
#define FILTER_V1 0x10u
#define DEPTH 16u
#define LEASE_MS 6000u
static TraceAll fifo[DEPTH];
static uint8_t head, count, mask;
static volatile uint32_t token;
static uint32_t ordinal, renewed;
static struct {
  uint8_t locked, waiting;
  float value;
  uint32_t since;
} trial;

/* A USB reset/line coding change may cancel the stream from the ISR.
 * Only the main loop mutates queue indices and generates records. */
void Trace_Reset(void) { token=0; }
void Trace_Command(const uint8_t *data,uint16_t len)
{
  if(len!=7 || data[0]!=1 || (data[2]>7 && data[2]!=FILTER_V1 && data[2]!=TRACE_ALL))return;
  uint32_t id;
  memcpy(&id,data+3,sizeof(id));
  if(!id)return;
  if(data[1]==0){ if(id==token)Trace_Reset(); return; }
  if(data[1]!=1)return;
  if(id!=token){
    head=count=0;
    ordinal=0;
    mask=data[2];
    token=id;
  }else if(mask!=data[2])return;
  renewed=HAL_GetTick();
}

/* Causal three-point mean of the existing signal during quiet intervals.
 * Discard the history through transitions, and until three fresh V0 readings
 * are available. Raw eight-sample range and all V0 thresholds stay intact. */
static float filterV1(const ScaleTrace *s)
{
  static float older,previous;
  static uint8_t n;
  if(s->ordinal<=8 || s->pp>=2.5f){
    n=0;
    return s->mean;
  }
  float value=n==2 ? ((older+previous)+s->mean)/3.0f : s->mean;
  older=previous;
  previous=s->mean;
  if(n<2)++n;
  return value;
}

/* Diagnostic ablations only. Bit 0 bypasses the moving mean for the value,
 * bit 1 the hold, bit 2 the relaxed release band. P-P always uses 8 samples.
 * Warm start from the same locked, empty window for all variants. */
static void observe(ScaleTrace *s)
{
  s->trialValue=(mask&1) ? (float)(s->raw-s->zero)/s->factor : s->mean;
  if(mask==FILTER_V1 || mask==TRACE_ALL)s->trialValue=filterV1(s);
  if(s->ordinal<=8){
    trial.locked=(s->flags&TRACE_LOCKED)!=0;
    trial.value=s->lockValue;
    trial.waiting=0;
  }else if(trial.locked){
    float band=(mask&4) ? 2.5f : 7.5f;
    if(fabsf(s->trialValue-trial.value)>5.0f)s->trialEvent|=TRACE_SHIFT;
    if((mask&4) ? s->pp>=band : s->pp>band)s->trialEvent|=TRACE_SPREAD;
    if(s->trialEvent){ trial.locked=0;trial.waiting=0; }
  }else if(s->pp<2.5f){
    if(!trial.waiting){ trial.waiting=1;trial.since=s->ms; }
    if((mask&2) || s->ms-trial.since>=1000u){
      trial.locked=1;trial.value=s->trialValue;s->trialEvent=TRACE_LOCK;
    }
  }else trial.waiting=0;
  if(trial.locked)s->flags|=TRACE_TRIAL_LOCKED;
  s->trialLock=trial.value;
}

void Trace_Sample(int32_t raw,uint32_t sample,uint32_t tareSeq)
{
  uint32_t id=token;
  if(!id)return;
  ScaleTrace s={0};
  s.version=1;s.mask=mask;s.token=id;s.ordinal=++ordinal;
  s.sample=sample;s.raw=raw;s.tareSeq=tareSeq;
  s.calRevision=Cal_Revision();s.calState=Cal_State();
  Scale_ReadTrace(&s);
  observe(&s);
  /* A saturated USB link must not stall HX711. A gap is detectable by
   * both ordinal and sample, including loss before the first received row. */
  TraceAll record={.base=s};
  if(mask==TRACE_ALL)Compare_Sample(&record);
  if(count<DEPTH){
    fifo[(head+count)%DEPTH]=record;
    ++count;
  }
}
void Trace_Task(void)
{
  if(!token)return;
  if(HAL_GetTick()-renewed>=LEASE_MS){Trace_Reset();return;}
  if(count && App_Send(4,(const uint8_t *)&fifo[head],mask==TRACE_ALL?sizeof(TraceAll):sizeof(ScaleTrace))){
    head=(head+1)%DEPTH;
    --count;
  }
}
