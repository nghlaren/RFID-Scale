#include "scale.h"
#include "e4.h"
#include "scale_trace.h"
#include "main.h"      // HAL_GetTick()
#include <math.h>

#define NWIN       8        // so mau trong cua so (~0,8 s o 10 mau/s)
#define EPS_G      2.5f     // max - min < EPS_G thi coi la dung yen (g)
#define T_HOLD_MS  1000u    // thoi gian giu dieu kien on dinh (ms)
#define RELEASE_G  5.0f     // lech so voi gia tri da chot > nguong nay thi mo khoa

static float    cal = 1.0f;
static int32_t  offset = 0;
/* Field zero: median of the most recent 25 ADC samples at the end of
 * auto-zero / TARE. No stored calibration is changed. */
static int32_t zeros[25];
static unsigned zeroCount, zeroNext;
static uint32_t zeroLastMs;
static int32_t medianZero(void)
{
  int32_t a[25];
  for (unsigned i=0; i<25; ++i) {
    int32_t v=zeros[i];
    unsigned j=i;
    while(j && a[j-1]>v) { a[j]=a[j-1]; --j; }
    a[j]=v;
  }
  return a[12];
}

static float    win[NWIN];
static int      wcount = 0, widx = 0;
static float    curMean = 0, curPP = 0;

static uint32_t traceMs;
static uint8_t traceEvent;
static uint8_t  locked = 0;
static float    lockedG = 0;
static uint8_t  stableCond = 0;
static uint32_t stableSince = 0;

static uint8_t  tareReq = 1;
static uint8_t  settling = 0;
static uint32_t settleStart = 0;
static uint32_t tLockMs = 0;

static uint32_t fsT0 = 0;
static uint16_t fsCnt = 0, fsHz = 0;

static void resetWindow(void)
{
  wcount = 0; widx = 0;
  locked = 0; stableCond = 0; settling = 0;
}

static void pushSample(float g)
{
  win[widx] = g;
  widx = (widx + 1) % NWIN;
  if (wcount < NWIN) wcount++;
}

static void stats(float *mean, float *pp)
{
  float s = 0, mn = win[0], mx = win[0];
  for (int i = 0; i < NWIN; i++) {
    s += win[i];
    if (win[i] < mn) mn = win[i];
    if (win[i] > mx) mx = win[i];
  }
  *mean = s / NWIN;
  *pp = mx - mn;
}

static void updateStability(void)
{
  traceEvent = 0;
  if (wcount < NWIN) { return; }
  stats(&curMean, &curPP);
  uint32_t now = traceMs;
  if (locked) {
    if (fabsf(curMean - lockedG) > RELEASE_G || curPP > 3 * EPS_G) {
      traceEvent = (fabsf(curMean-lockedG)>RELEASE_G ? TRACE_SHIFT : 0)
                 | (curPP>3*EPS_G ? TRACE_SPREAD : 0);
      locked = 0;
      stableCond = 0;
      settling = 1;                 // bat dau tinh t_lock tu luc phat hien tai thay doi
      settleStart = now;
    }
    return;
  }

  if (curPP < EPS_G) {
    if (!stableCond) { stableCond = 1; stableSince = now; }
    else if (now - stableSince >= T_HOLD_MS) {
      if (tareReq) {
        if(zeroCount<25) return;
        offset=medianZero();
        tareReq = 0;
        resetWindow();
        return;
      }
      traceEvent = TRACE_LOCK;
      locked = 1;
      lockedG = curMean;
      if (settling) { tLockMs = now - settleStart; settling = 0; }
    }
  } else {
    stableCond = 0;
  }
}

void Scale_Init(float cal_factor)
{
  E4_Reset(); zeroCount=zeroNext=0;
  cal = cal_factor;
  offset = 0;
  resetWindow();
  tareReq = 1;                      // zero khi can dung yen du T_HOLD_MS
  fsT0 = HAL_GetTick();
}

void Scale_RequestTare(void)
{
  E4_Reset(); zeroCount=zeroNext=0;
  resetWindow();
  tareReq = 1;
}

void Scale_ApplyCalibration(float factor,int32_t zero)
{
  E4_Reset(); zeroCount=zeroNext=0;
  cal=factor;offset=zero;curMean=lockedG=0;curPP=0;tareReq=0;resetWindow();
}

void Scale_AddRaw(int32_t raw)
{
  /* V0 remains independent in MID 04 for the legacy diagnostic application.
   * E4 supplies the OLED and MID 01, including its own stability flag. */
  uint32_t sampleMs=HAL_GetTick();
  if (tareReq) {
    if (zeroCount && sampleMs-zeroLastMs>500u) Scale_RequestTare();
    zeroLastMs=sampleMs;
    zeros[zeroNext]=raw;
    zeroNext=(zeroNext+1u)%25u;
    if (zeroCount<25u) ++zeroCount;
    E4_Prime(sampleMs,raw,offset);
  } else {
    E4_Add(sampleMs,raw,offset);
  }
  float g = (float)(raw - offset) / cal;   // gam, chua lam tron
  traceMs=sampleMs;
  pushSample(g);
  updateStability();

  uint32_t now = HAL_GetTick();
  fsCnt++;
  if (now - fsT0 >= 1000u) { fsHz = fsCnt; fsCnt = 0; fsT0 = now; }
}

/* Diagnostic MID 04 remains the original 8-point V0 shadow at trial K and Z. */
void Scale_ReadTrace(ScaleTrace *s)
{
  s->ms=traceMs;
  s->factor=cal;
  s->zero=offset;
  s->mean=curMean;
  s->pp=curPP;
  s->lockValue=lockedG;
  s->slot=(widx+NWIN-1)%NWIN;
  s->event=traceEvent;
  s->flags=(wcount>=NWIN ? TRACE_FULL : 0) | (tareReq ? TRACE_TARE : 0)
           | (locked ? TRACE_LOCKED : 0);
}

uint8_t  Scale_IsTaring(void)    { return tareReq; }
uint8_t  Scale_IsLocked(void)    { return E4_Locked(); }
uint8_t  Scale_WindowFull(void)  { return E4_Full(); }
float    Scale_GetGram(void)     {
  return E4_Weight();
}
float    Scale_GetPP(void)       { return E4_Range(); }
uint32_t Scale_GetTlockMs(void)  { return E4_Delay(); }
uint16_t Scale_GetFs(void)       { return fsHz; }
