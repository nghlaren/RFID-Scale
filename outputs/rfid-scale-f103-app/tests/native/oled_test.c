/* Run UI_Draw on a host framebuffer with the actual firmware fonts. */
#include <assert.h>
#include <string.h>
#include <stdio.h>
#include <stdint.h>
#define __MAIN_H
typedef int HAL_StatusTypeDef;
#define HAL_OK 0
#include "../../firmware/Core/Src/ui.c"
static unsigned char pixels[64][128];
static float grams, spread;
static uint32_t lockTime;
static uint8_t tare, locked, state;
static uint16_t rate;
HAL_StatusTypeDef SSD1306_Init(void){return 0;}
void SSD1306_Clear(void){memset(pixels,0,sizeof pixels);}
void SSD1306_DrawPixel(uint8_t x,uint8_t y,uint8_t on){
 assert(x<128 && y<64);
 pixels[y][x]=on;
}
uint8_t SSD1306_DrawString(uint8_t x,uint8_t y,const char *s,const Font_t *font){
 assert(x+strlen(s)*font->width<=128 && y+font->height<=64);
 for(;*s;s++,x+=font->width){
  for(int r=0;r<font->height;r++)
   for(int k=0;k<font->width;k++)
    if(font->data[(*s-32)*font->height+r] & (0x8000u>>k)) SSD1306_DrawPixel(x+k,y+r,1);
 }
 return x;
}
void SSD1306_Update(void){}
uint8_t Scale_IsTaring(void){return tare;}
uint8_t Scale_IsLocked(void){return locked;}
uint8_t Scale_WindowFull(void){return !tare;}
uint16_t Scale_GetFs(void){return rate;}
float Scale_GetGram(void){return grams;}
float Scale_GetPP(void){return spread;}
uint32_t Scale_GetTlockMs(void){return lockTime;}
uint8_t Cal_State(void){return state;}
uint32_t Cal_ReferenceDG(void){return 10000;}
uint32_t Cal_Progress(void){return 12;}
float Cal_Candidate(void){return -243.08f;}
uint8_t Cal_Error(void){return 2;}

static void check(float g,float pp,uint32_t ms,int save){
 grams=g;spread=pp;lockTime=ms;
 UI_Draw();
 if(!state) {
  for(int x=0;x<128;x++)assert(!pixels[17][x]&&!pixels[45][x]&&!pixels[49][x]);
 }
 if(save) {
  for(int y=0;y<64;y++){
   for(int x=0;x<128;x++)putchar(pixels[y][x]?'1':'0');
   putchar('\n');
  }
 }
}
int main(int argc,char **argv){
 (void)argv;
 int save=argc>1;
 UI_Init();rate=12;locked=1;
 check(1250.3,0.7,1100,save);
 check(10000,0.5,1800,save);
 locked=0;check(-10.2,14.6,10100,save);
 check(10001,10000,16200,save);
 tare=1;check(0,0,0,save);tare=0;
 for(state=1;state<=7;state++)check(0,0,0,0);
 state=0;
 for(int n=0;n<=10000;n+=37){
  rate=n%2?12:80;
  check(n,n,1000U*n,0);check(-n,n,1100,0);
 }
 rate=65535;check(-10000,999999,UINT32_MAX,0);
 if(!save)puts("PASS: OLED layout, signed masses, diagnostics, tare, overload and calibration");
 return 0;
}
