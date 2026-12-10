#include "ui.h"
#include "scale.h"
#include "calibration.h"
#include "board_buttons.h"
#include "ssd1306.h"
#include <stdio.h>
#include <math.h>

#define SHOW_01G  SCALE_FINE_DISPLAY
#define D_STEP    5          // d = e = 5 g
#define MAX_G     10000.0f   // qua tai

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
  uint8_t calState=Cal_State();
  if(calState!=CAL_IDLE){
    unsigned long dg=Cal_ReferenceDG();
    snprintf(buf,sizeof(buf),"CAL %lu.%lu g",dg/10,dg%10);
    SSD1306_DrawString(0,0,buf,&Font_7x11);
    const char *line="",*action="";
    switch(calState){
      case CAL_ZERO_READY:line="De can trong";action="TARE: lay ZERO";break;
      case CAL_ZERO_SAMPLE:line="Dang lay ZERO";action="Giu can dung yen";break;
      case CAL_LOAD_READY:line="Dat qua can chuan";action="TARE: lay tai";break;
      case CAL_LOAD_SAMPLE:line="Dang lay tai";action="Giu can dung yen";break;
      case CAL_REVIEW:line="Kiem tra he so";action="TARE:luu MODE:huy";break;
      case CAL_SAVED:line="Da luu he so";action="Lay qua can ra";break;
      default:line="Cal chua hoan tat";action="Giu TARE 3s: lai";break;
    }
#if !BOARD_MODE_ENABLED
    if(calState==CAL_ZERO_READY)action="Giu TARE 2s: ZERO";
    if(calState==CAL_LOAD_READY)action="Giu2s: lay tai";
    if(calState==CAL_REVIEW)action="Giu2s:luu 6s:huy";
#endif
    SSD1306_DrawString(0,16,line,&Font_7x11);
    if(calState==CAL_REVIEW){
      long v=lroundf(Cal_Candidate()*1000);unsigned long a=v<0?(unsigned long)-v:(unsigned long)v;
      snprintf(buf,sizeof(buf),"%s%lu.%03lu c/g",v<0?"-":"",a/1000,a%1000);
    }else if(calState==CAL_ERROR)snprintf(buf,sizeof(buf),"Loi: %u",Cal_Error());
    else if(calState==CAL_ZERO_READY)snprintf(buf,sizeof(buf),"Nhan TARE: doi tai");
    else snprintf(buf,sizeof(buf),"Mau: %lu/32",(unsigned long)Cal_Progress());
    SSD1306_DrawString(0,32,buf,&Font_7x11);
    SSD1306_DrawString(0,51,action,&Font_7x11);
    SSD1306_Update();return;
  }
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
  char pp[16], tl[16];
  fmtTenth(pp, sizeof pp, Scale_GetPP(), "");
  fmtTenth(tl, sizeof tl, Scale_GetTlockMs() / 1000.0f, "");
  snprintf(buf, sizeof buf, "pp:%.7s t:%.7ss f:%u", pp, tl, (unsigned)Scale_GetFs());
  SSD1306_DrawString(0, 53, buf, &Font_7x11);

  SSD1306_Update();
}
