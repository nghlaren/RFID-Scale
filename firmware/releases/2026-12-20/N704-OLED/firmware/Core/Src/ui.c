#include "ui.h"
#include "scale.h"
#include "e4.h"
#include "check_display.h"
#include "calibration.h"
#include "ssd1306.h"
#include <stdio.h>
#include <string.h>
#include "oled_glyphs.h"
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
  long v = lroundf(g / D_STEP) * D_STEP;
  snprintf(s, n, "%ld g", v);
}
#endif


/* Proportional punctuation leaves room for all digits of 10000.0 g.
 * Glyphs are stored column zero first in the low bit of each row. */
#define GLYPH_HEIGHT(table) (sizeof (table)[0] / sizeof (table)[0][0])
static unsigned drawRun(const char *s, unsigned x, unsigned y, int mass, int draw)
{
  const char *keys = mass ? MassKeys : StatsKeys;
  while (*s) {
    const char *key = strchr(keys, *s++);
    if (!key) continue;
    unsigned i = (unsigned)(key - keys);
    unsigned advance = mass ? MassAdvance[i] : StatsAdvance[i];
    if (draw) {
      const uint16_t *rows = mass ? MassRows[i] : StatsRows[i];
      unsigned height = mass ? GLYPH_HEIGHT(MassRows) : GLYPH_HEIGHT(StatsRows);
      for (unsigned r = 0; r < height; ++r)
        for (unsigned b = rows[r], k = 0; b; b >>= 1, ++k)
          if (b & 1U) SSD1306_DrawPixel(x + k, y + r, 1);
    }
    x += advance;
  }
  return x;
}

static void centerText(unsigned y, const char *s)
{
  const Font_t *font = strlen(s)*Font_11x18.width <= SSD1306_WIDTH ? &Font_11x18 : &Font_7x11;
  unsigned w = strlen(s)*font->width;
  SSD1306_DrawString(w < SSD1306_WIDTH ? (SSD1306_WIDTH-w)/2 : 0, y, s, font);
}

static void drawStats(void)
{
  char pp[16], tl[16], line[48];
  fmtTenth(pp, sizeof pp, Scale_GetPP(), "");
  fmtTenth(tl, sizeof tl, Scale_GetTlockMs()/1000.0f, "");
  unsigned f = Scale_GetFs();
  snprintf(line, sizeof line, "pp:%s t:%ss f:%u", pp, tl, f);
  unsigned w = drawRun(line,0,0,0,0);
  if (w > SSD1306_WIDTH) {
    snprintf(line, sizeof line, "pp:%s t:%s f:%u", pp, tl, f);
    w = drawRun(line,0,0,0,0);
  }
  if (w > SSD1306_WIDTH) {
    snprintf(line, sizeof line, "pp%s t%s f%u", pp, tl, f);
    w = drawRun(line,0,0,0,0);
  }
  if (w <= SSD1306_WIDTH) {
    drawRun(line,(SSD1306_WIDTH-w)/2,50,0,1);
  } else {
    /* A large transient can otherwise push the sample rate off screen. */
    if (strlen(line) > SSD1306_WIDTH/Font_7x11.width) {
      if (strlen(pp)>4) pp[strcspn(pp,".")] = 0;
      if (strlen(tl)>4) tl[strcspn(tl,".")] = 0;
      snprintf(line, sizeof line, "pp%s t%s f%u", pp, tl, f);
    }
    if (strlen(line) > SSD1306_WIDTH/Font_7x11.width)
      snprintf(line, sizeof line, "pp%s t%s f%u", strlen(pp)>4 ? ">999" : pp,
               strlen(tl)>3 ? ">99" : tl, f);
    centerText(52, line);
  }
}

static uint8_t oledOk = 0;
/* The display filter is stateful. Format it once, then reuse the same
 * string for the screen and the following MID 1 packet. Only fixed ASCII
 * status labels and signed numbers with " g" can reach this buffer. */
static char mainText[16];
const char *UI_MainText(void) { return mainText; }

void UI_Init(void)
{
  CheckDisplay_Reset();
  oledOk = (SSD1306_Init() == HAL_OK);
}

void UI_Draw(void)
{
  mainText[0] = 0;
  if (!oledOk) return;                 // khong co OLED thi bo qua, chuong trinh can van chay
  char buf[32];

  SSD1306_Clear();
  uint8_t calState=Cal_State();
  if(calState!=CAL_IDLE){
    CheckDisplay_Reset();
    unsigned long dg=Cal_ReferenceDG();
    snprintf(buf,sizeof(buf),"CAL %lu.%lu g",dg/10,dg%10);
    SSD1306_DrawString(0,0,buf,&Font_7x11);
    const char *line="",*action="";
    switch(calState){
      case CAL_ZERO_READY:line="De can trong";action="App: lay ZERO";break;
      case CAL_ZERO_SAMPLE:line="Dang lay ZERO";action="Giu can dung yen";break;
      case CAL_LOAD_READY:line="Dat qua can chuan";action="App: lay tai";break;
      case CAL_LOAD_SAMPLE:line="Dang lay tai";action="Giu can dung yen";break;
      case CAL_REVIEW:line="Kiem tra he so";action="App: luu / huy";break;
      case CAL_SAVED:line="Da luu he so";action="Lay qua can ra";break;
      default:line="Cal chua hoan tat";action="Thu lai tren app";break;
    }
    SSD1306_DrawString(0,16,line,&Font_7x11);
    if(calState==CAL_REVIEW){
      long v=lroundf(Cal_Candidate()*1000);unsigned long a=v<0?(unsigned long)-v:(unsigned long)v;
      snprintf(buf,sizeof(buf),"%s%lu.%03lu c/g",v<0?"-":"",a/1000,a%1000);
    }else if(calState==CAL_ERROR)snprintf(buf,sizeof(buf),"Loi: %u",Cal_Error());
    else if(calState==CAL_ZERO_READY)snprintf(buf,sizeof(buf),"Cho xac nhan");
    else snprintf(buf,sizeof(buf),"Mau: %lu/32",(unsigned long)Cal_Progress());
    SSD1306_DrawString(0,32,buf,&Font_7x11);
    SSD1306_DrawString(0,51,action,&Font_7x11);
    SSD1306_Update();return;
  }
  const char *st = Scale_IsTaring() ? "ZERO" : (Scale_IsLocked() ? "ON DINH" : "DANG CAN");
  centerText(0, st);

  if (!Scale_WindowFull() || Scale_IsTaring()) {
    CheckDisplay_Reset();
    strcpy(mainText,"...");
    unsigned width = drawRun(mainText,0,0,1,0);
    drawRun(mainText,(SSD1306_WIDTH-width)/2,15,1,1);
  } else {
    float g = Scale_GetGram();
    if (g <= MAX_G && (fabsf(g)>8600.0f || fabsf(g-E4_Correction())>8600.0f)) {
      CheckDisplay_Reset();
      strcpy(mainText,"NGOAI DAI");
      centerText(23,mainText);
    } else if (g > MAX_G) {
      CheckDisplay_Reset();
      strcpy(mainText,"QUA TAI");
      centerText(23,mainText);
    } else {
#if SHOW_01G
      fmtTenth(mainText, sizeof mainText, g, " g");
#else
      fmtRoundD(mainText, sizeof mainText, CheckDisplay_Grams(g, Scale_GetPP()));
#endif
      unsigned width = drawRun(mainText,0,0,1,0);
      if (width <= SSD1306_WIDTH) drawRun(mainText,(SSD1306_WIDTH-width)/2,18,1,1);
      else centerText(23,mainText);
    }
  }
  for (unsigned x=0; x<SSD1306_WIDTH; ++x) SSD1306_DrawPixel(x,46,1);
  drawStats();
  SSD1306_Update();
}
