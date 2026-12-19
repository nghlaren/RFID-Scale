#ifndef SCALE_TRACE_H
#define SCALE_TRACE_H
#include <stdint.h>

/* MID 4, schema 1. Aligned little-endian words, no wire bitfields.
 * All trials observe V0. They never feed back into the production path. */
typedef struct {
  uint32_t token, ordinal, sample, ms;
  int32_t raw, zero;
  float factor, mean, pp, lockValue;
  uint32_t tareSeq, calRevision;
  float trialValue, trialLock;
  uint8_t version, mask, flags, slot;
  uint8_t event, trialEvent, calState, reserved;
} ScaleTrace;
_Static_assert(sizeof(ScaleTrace)==64,"MID 4 size");
enum { TRACE_LOCK=1, TRACE_SHIFT=2, TRACE_SPREAD=4 };
enum { TRACE_FULL=1, TRACE_TARE=2, TRACE_LOCKED=4, TRACE_TRIAL_LOCKED=8 };
/* The first 64 bytes remain the unchanged V0 and V1 telemetry. */
#define TRACE_ALL 32u
typedef struct {
  ScaleTrace base;
  float correction,v2,v3,v4,v5,trend;
  uint8_t locks,event2,event3,event4,down,tracking,outside,revision;
} TraceAll;
_Static_assert(sizeof(TraceAll)==96,"MID 4 comparison size");
void Compare_Sample(TraceAll *p);
void Scale_ReadTrace(ScaleTrace *s);
void Trace_Command(const uint8_t *data,uint16_t len);
void Trace_Reset(void);
void Trace_Task(void);
void Trace_Sample(int32_t raw,uint32_t sample,uint32_t tareSeq);
#endif
