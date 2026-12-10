#include "scale.h"
#include "main.h"      // HAL_GetTick()
#include <math.h>

#define NWIN       8        // so mau trong cua so (~0,8 s o 10 mau/s)
#define EPS_G      2.5f     // max - min < EPS_G thi coi la dung yen (g)
#define T_HOLD_MS  1000u    // thoi gian giu dieu kien on dinh (ms)
#define RELEASE_G  5.0f     // lech so voi gia tri da chot > nguong nay thi mo khoa

static float    cal = 1.0f;
static int32_t  offset = 0;

static float    win[NWIN];
static int      wcount = 0, widx = 0;
static float    curMean = 0, curPP = 0;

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
  if (wcount < NWIN) return;
  stats(&curMean, &curPP);
  uint32_t now = HAL_GetTick();

  if (locked) {
    if (fabsf(curMean - lockedG) > RELEASE_G || curPP > 3 * EPS_G) {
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
        // zero bang trung binh cua so luc can da dung yen
        offset += (int32_t)lroundf(curMean * cal);
        tareReq = 0;
        resetWindow();
        return;
      }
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
  cal = cal_factor;
  offset = 0;
  resetWindow();
  tareReq = 1;                      // zero khi can dung yen du T_HOLD_MS
  fsT0 = HAL_GetTick();
}

void Scale_RequestTare(void)
{
  resetWindow();
  tareReq = 1;
}

void Scale_ApplyCalibration(float factor,int32_t zero)
{
  cal=factor;offset=zero;curMean=lockedG=0;curPP=0;tareReq=0;resetWindow();
}

void Scale_AddRaw(int32_t raw)
{
  float g = (float)(raw - offset) / cal;   // gam, chua lam tron
  pushSample(g);
  updateStability();

  uint32_t now = HAL_GetTick();
  fsCnt++;
  if (now - fsT0 >= 1000u) { fsHz = fsCnt; fsCnt = 0; fsT0 = now; }
}

uint8_t  Scale_IsTaring(void)    { return tareReq; }
uint8_t  Scale_IsLocked(void)    { return locked; }
uint8_t  Scale_WindowFull(void)  { return wcount >= NWIN; }
float    Scale_GetGram(void)     {
#if SCALE_FINE_DISPLAY
  return curMean; /* show small changes during calibration; stability gate is separate */
#else
  return locked ? lockedG : curMean;
#endif
}
float    Scale_GetPP(void)       { return curPP; }
uint32_t Scale_GetTlockMs(void)  { return tLockMs; }
uint16_t Scale_GetFs(void)       { return fsHz; }
