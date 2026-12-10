#include <assert.h>
#include <stdio.h>
#include <string.h>
#include <math.h>
#include "calibration.h"
#include "calib_store.h"
#include "scale.h"
#include "scale_buttons.h"
#include "board_buttons.h"
static uint32_t tick;
static unsigned tareCalls,writes;
static int cut=-1;
static uint8_t flash[2][1024];
uint32_t HAL_GetTick(void){return tick;}
void App_RequestTare(void){tareCalls++;}
void CalFlash_Read(uint8_t page,void *p,uint32_t n){memcpy(p,flash[page],n);}
uint8_t CalFlash_Write(uint8_t page,const void *p,uint32_t n){writes++;memset(flash[page],255,1024);if(cut>=0){memcpy(flash[page],p,(unsigned)cut<n?(unsigned)cut:n);return 0;}memcpy(flash[page],p,n);return 1;}
static void feed(unsigned n,int32_t raw){for(unsigned i=0;i<n;i++){tick+=100;Cal_AddRaw(raw);Scale_AddRaw(raw);Cal_Tick();}}
static void fresh(void){memset(flash,255,sizeof(flash));cut=-1;tick=100;tareCalls=writes=0;Cal_Init(-243.08f);ScaleButtons_Reset();feed(45,100000);assert(!Scale_IsTaring());}
static void prepareReview(void){assert(Cal_Action(CAL_BEGIN,10000)==CAL_OK);assert(Cal_Action(CAL_CONFIRM,0)==CAL_OK);feed(32,100000);assert(Cal_State()==CAL_LOAD_READY);assert(Cal_Action(CAL_CONFIRM,0)==CAL_OK);feed(32,-143080);assert(Cal_State()==CAL_REVIEW);}
static void button(uint8_t mask,unsigned ms){for(unsigned i=0;i<ms;i+=10){tick+=10;ScaleButtons_Update(mask,tick);}}
int main(void){
 fresh();assert(!Cal_HasSaved());assert(Cal_Action(CAL_BEGIN,999)==CAL_BAD_MASS);assert(Cal_Action(CAL_BEGIN,100001)==CAL_BAD_MASS);assert(Cal_Action(CAL_SAVE,0)==CAL_BAD_STATE);
 prepareReview();assert(fabsf(Cal_Candidate()+243.08f)<0.001f);assert(writes==0);assert(Cal_Action(CAL_SAVE,0)==CAL_OK);assert(Cal_State()==CAL_SAVED&&Cal_HasSaved());feed(32,-143080);assert(fabsf(Scale_GetGram()-1000)<0.05f);Cal_Init(-1);assert(Cal_HasSaved()&&fabsf(Cal_Factor()+243.08f)<0.001f);
 puts("PASS: two-point negative-slope calibration, explicit save, persistence and loaded grams");
 fresh();assert(Cal_Action(CAL_BEGIN,10000)==0);assert(Cal_Action(CAL_CONFIRM,0)==0);feed(20,100000);Cal_SetButtons(1);feed(40,150000);assert(Cal_State()==CAL_ZERO_SAMPLE&&Cal_Progress()==0);Cal_SetButtons(0);feed(31,100000);assert(Cal_State()==CAL_ZERO_SAMPLE);feed(1,100000);assert(Cal_State()==CAL_LOAD_READY);assert(Cal_Action(CAL_CANCEL,0)==0);assert(writes==0&&Cal_Factor()==-243.08f);
 puts("PASS: button-force samples discarded; cancellation keeps old coefficient");
 fresh();Cal_Action(CAL_BEGIN,10000);Cal_Action(CAL_CONFIRM,0);feed(25,100000);tick+=600;feed(10,100000);assert(Cal_State()==CAL_ZERO_SAMPLE);for(unsigned i=0;i<400&&Cal_State()!=CAL_ERROR;i++)feed(1,i%2?100000:110000);assert(Cal_State()==CAL_ERROR&&Cal_Error()==CAL_TIMEOUT);assert(writes==0);
 fresh();Cal_Action(CAL_BEGIN,10000);Cal_Action(CAL_CONFIRM,0);feed(1,8388607);assert(Cal_Error()==CAL_ADC_ERROR);assert(writes==0);
 fresh();Cal_Action(CAL_BEGIN,10000);Cal_Action(CAL_CONFIRM,0);feed(32,100000);Cal_Action(CAL_CONFIRM,0);feed(32,100000);assert(Cal_Error()==CAL_BAD_SPAN);assert(writes==0);
 puts("PASS: gaps, unstable load, timeout, saturated ADC and absent reference rejected");
 fresh();CalData a={-243.08f,10000,100000,-243080},b={-250.0f,10000,100000,-250000},out;assert(CalStore_Save(&a));uint8_t base[2][1024];memcpy(base,flash,sizeof(base));for(int i=0;i<36;i++){memcpy(flash,base,sizeof(base));cut=i;assert(!CalStore_Save(&b));assert(CalStore_Load(&out));assert(out.factor==a.factor);}cut=-1;memcpy(flash,base,sizeof(base));assert(CalStore_Save(&b));assert(CalStore_Load(&out)&&out.factor==b.factor);flash[1][16]^=1;assert(CalStore_Load(&out)&&out.factor==a.factor);
 puts("PASS: every torn-write byte boundary and corrupt newest slot retain older calibration");
 fresh();prepareReview();cut=8;assert(Cal_Action(CAL_SAVE,0)==CAL_FLASH_ERROR);assert(!Cal_HasSaved()&&Cal_Factor()==-243.08f);cut=-1;
 fresh();button(1,20);button(0,80);assert(tareCalls==0);button(1,600);assert(tareCalls==0);button(0,60);assert(tareCalls==1);
#if BOARD_MODE_ENABLED
 button(3,2200);assert(Cal_State()==CAL_IDLE);button(0,60);assert(Cal_State()==CAL_ZERO_READY&&tareCalls==1);
 button(2,100);button(0,60);assert(Cal_ReferenceDG()==20000);button(1,100);button(0,60);assert(Cal_State()==CAL_ZERO_SAMPLE);feed(32,100000);assert(Cal_State()==CAL_LOAD_READY);button(2,2200);button(0,60);assert(Cal_State()==CAL_IDLE);
#else
 button(1,3200);assert(Cal_State()==CAL_IDLE);button(0,60);assert(Cal_State()==CAL_ZERO_READY&&tareCalls==1);
 button(1,100);button(0,60);assert(Cal_ReferenceDG()==20000);button(1,2200);assert(Cal_State()==CAL_ZERO_READY);button(0,60);assert(Cal_State()==CAL_ZERO_SAMPLE);feed(32,100000);assert(Cal_State()==CAL_LOAD_READY);button(1,6200);button(0,60);assert(Cal_State()==CAL_IDLE&&tareCalls==1);
 fresh();button(1,3200);button(0,60);button(1,2200);button(0,60);feed(32,100000);assert(Cal_State()==CAL_LOAD_READY);
 button(1,2200);button(0,60);feed(32,-143080);assert(Cal_State()==CAL_REVIEW&&writes==0);
 button(1,2200);assert(writes==0);button(0,60);assert(Cal_State()==CAL_SAVED&&writes==1&&tareCalls==0);
 feed(32,-143080);assert(Cal_State()==CAL_IDLE&&fabsf(Scale_GetGram()-1000)<0.05f);
 feed(8,-143323);assert(Scale_IsLocked()&&Scale_GetGram()>1000.9f); /* 1 g remains visible below 5 g unlock threshold. */
 fresh();Cal_Action(CAL_BEGIN,10000);button(1,3200);Cal_Action(CAL_CANCEL,0);button(0,60);assert(Cal_State()==CAL_IDLE&&tareCalls==0);
#endif
 puts("PASS: failed save, debounce, release-only tare, physical calibration entry, mass selection and hold-cancel");
 puts("ALL NATIVE CALIBRATION TESTS PASSED");return 0;
}
