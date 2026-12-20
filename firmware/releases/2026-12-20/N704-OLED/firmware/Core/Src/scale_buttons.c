#include "scale_buttons.h"
#include "calibration.h"

/* PB12 is a debounced, release-only tare input. Never reuse a press that
 * overlapped calibration, including a remote cancel or timeout. */
static uint8_t last, stable, blocked;
static uint32_t changed;

void ScaleButtons_Reset(void)
{
  last = stable = blocked = 0;
  changed = 0;
}

void ScaleButtons_Update(uint8_t raw, uint32_t now)
{
  raw &= 1U;
  if (raw != last) { last = raw; changed = now; }
  if ((raw || stable) && Cal_Busy()) blocked = 1;
  /* Mechanical button force would contaminate calibration samples. */
  Cal_SetButtons(raw || stable);
  if (now - changed < 40U) return;
  if (stable && !raw) {
    Cal_SetButtons(0);
    if (!blocked && !Cal_Busy()) App_RequestTare();
  }
  stable = raw;
  if (!stable) blocked = 0;
}
