#include "ui.h"
#include "scale.h"
#include "ssd1306.h"
#include <stdio.h>
#include <math.h>

#define SHOW_01G  1          // 1 = hien 0,1 g (do kiem tra), 0 = lam tron theo d (van hanh)
#define D_STEP    5          // d = e = 5 g
#define MAX_G     15000.0f   // qua tai

// "-1234.5 g": doi so thuc ra chuoi bang so nguyen, khong dung %f (tiet kiem Flash)
static void fmtTenth(char *s, size_t n, float v, const char *unit)
{
  long x = lroundf(v * 10.0f);
  const char *sign = (x < 0) ? "-" : "";
  if (x < 0) x = -x;
  snprintf(s, n, "%s%ld.%ld%s", sign, x / 10, x % 10, unit);
}

#if !SHOW_01G
// lam tron theo buoc d: chi dung o buoc hien thi
static void fmtRoundD(char *s, size_t n, float g)
{
  long v = (long)(floorf(g / D_STEP + 0.5f) * D_STEP);
  snprintf(s, n, "%ld g", v);
}
#endif

static uint8_t oledOk = 0;

void UI_Init(void)
{
  oledOk = (SSD1306_Init() == HAL_OK);
}

void UI_Draw(void)
{
  if (!oledOk) return;                 // khong co OLED thi bo qua, chuong trinh can van chay
  char buf[32];

  SSD1306_Clear();
  SSD1306_DrawString(0, 0, "CAN DIEN TU", &Font_7x11);

  const char *st = Scale_IsTaring() ? "DANG ZERO" : (Scale_IsLocked() ? "ON DINH" : "DANG CAN");
  SSD1306_DrawString(0, 12, st, &Font_7x11);

  if (!Scale_WindowFull() || Scale_IsTaring()) {
    SSD1306_DrawString(0, 28, "...", &Font_11x18);
  } else {
    float g = Scale_GetGram();
    if (g > MAX_G) {
      SSD1306_DrawString(0, 28, "QUA TAI", &Font_11x18);
    } else {
#if SHOW_01G
      fmtTenth(buf, sizeof buf, g, " g");
#else
      fmtRoundD(buf, sizeof buf, g);
#endif
      SSD1306_DrawString(0, 28, buf, &Font_11x18);
    }
  }

  // dong duoi: dao dong (g) | t_lock (s) | so mau/giay
  char pp[8], tl[8];
  fmtTenth(pp, sizeof pp, Scale_GetPP(), "");
  fmtTenth(tl, sizeof tl, Scale_GetTlockMs() / 1000.0f, "");
  snprintf(buf, sizeof buf, "pp:%s t:%ss f:%u", pp, tl, (unsigned)Scale_GetFs());
  SSD1306_DrawString(0, 53, buf, &Font_7x11);

  SSD1306_Update();
}
