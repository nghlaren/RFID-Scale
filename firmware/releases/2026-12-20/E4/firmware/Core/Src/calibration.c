#include "calibration.h"
#include "calib_store.h"
#include "scale.h"
#include "main.h"
#include <math.h>
#define CAPTURE_N 32U
static uint8_t state,error,saved,buttons;
static uint32_t refDG=10000,revision,stageAt,count,firstAt,lastRawAt;
static int64_t sum;
static int32_t low,high,zeroRaw,spanRaw;
static float factor,candidate;
static void clearSamples(void){count=0;sum=0;firstAt=0;}
static void setState(uint8_t s){state=s;stageAt=HAL_GetTick();clearSamples();}
static void fail(uint8_t e){error=e;candidate=0;setState(CAL_ERROR);}
void Cal_Init(float fallback){state=CAL_IDLE;error=0;buttons=0;candidate=0;revision=0;refDG=10000;lastRawAt=0;clearSamples();saved=0;factor=fallback;Scale_Init(factor);}
uint8_t Cal_Busy(void){return state>=CAL_ZERO_READY&&state<=CAL_REVIEW;}
void Cal_SetButtons(uint8_t down){buttons=down;if(down)clearSamples();}
uint8_t Cal_Action(uint8_t op,uint32_t mass){
 /* E4: preserve calibration flash and use the trial K only. */
 if(op!=CAL_CANCEL)return CAL_BAD_STATE;
 if(op==CAL_CANCEL){candidate=0;error=0;setState(CAL_IDLE);return CAL_OK;}
 if(buttons)return CAL_BUSY;
 if(op==CAL_BEGIN){if(Cal_Busy()||Scale_IsTaring())return CAL_BUSY;if(mass<1000||mass>100000)return CAL_BAD_MASS;refDG=mass;error=0;candidate=0;setState(CAL_ZERO_READY);return CAL_OK;}
 if(op==CAL_SET_MASS){if(state!=CAL_ZERO_READY)return CAL_BAD_STATE;if(mass<1000||mass>100000)return CAL_BAD_MASS;refDG=mass;return CAL_OK;}
 if(op==CAL_CONFIRM){if(state==CAL_ZERO_READY)setState(CAL_ZERO_SAMPLE);else if(state==CAL_LOAD_READY)setState(CAL_LOAD_SAMPLE);else return CAL_BAD_STATE;return CAL_OK;}
 if(op==CAL_SAVE){
  if(state!=CAL_REVIEW)return CAL_BAD_STATE;
  CalData data={candidate,refDG,zeroRaw,spanRaw};
  if(!CalStore_Save(&data)){fail(CAL_FLASH_ERROR);return CAL_FLASH_ERROR;}
  factor=candidate;Scale_ApplyCalibration(factor,zeroRaw);saved=1;revision++;error=0;setState(CAL_SAVED);return CAL_OK;
 }
 return CAL_BAD_STATE;
}
void Cal_AddRaw(int32_t raw){
 uint32_t now=HAL_GetTick();
 if(now-lastRawAt>500)clearSamples();
 lastRawAt=now;
 if(state!=CAL_ZERO_SAMPLE&&state!=CAL_LOAD_SAMPLE)return;
 if(buttons){clearSamples();return;}
 if(raw<=-8388500||raw>=8388500){fail(CAL_ADC_ERROR);return;}
 if(!count){low=high=raw;firstAt=now;}
 if(raw<low)low=raw;
 if(raw>high)high=raw;
 /* Raw-domain stability, independent of display rounding/locked grams. */
 float tolerance=fmaxf(10.0f,fabsf(factor)*2.5f);
 if((float)(high-low)>tolerance){clearSamples();return;}
 sum+=raw;count++;
 if(count<CAPTURE_N||now-firstAt<2500)return;
 int32_t mean=(int32_t)(sum/(int64_t)count);
 if(state==CAL_ZERO_SAMPLE){zeroRaw=mean;setState(CAL_LOAD_READY);return;}
 spanRaw=mean-zeroRaw;candidate=(float)spanRaw/((float)refDG/10.0f);
 if(fabsf((float)spanRaw)<fmaxf(1000.0f,20.0f*(high-low))||!isfinite(candidate)||fabsf(candidate)<0.01f||fabsf(candidate)>100000){fail(CAL_BAD_SPAN);return;}
 setState(CAL_REVIEW);
}
void Cal_Tick(void){uint32_t elapsed=HAL_GetTick()-stageAt;if(state==CAL_SAVED&&elapsed>=3000){setState(CAL_IDLE);return;}if(!Cal_Busy())return;if(elapsed>((state==CAL_ZERO_SAMPLE||state==CAL_LOAD_SAMPLE)?30000U:180000U))fail(CAL_TIMEOUT);}
uint8_t Cal_State(void){return state;}
uint8_t Cal_Error(void){return error;}
uint8_t Cal_HasSaved(void){return saved;}
uint32_t Cal_ReferenceDG(void){return refDG;}
uint32_t Cal_Revision(void){return revision;}
uint32_t Cal_Progress(void){return count>CAPTURE_N?CAPTURE_N:count;}
float Cal_Factor(void){return factor;}
float Cal_Candidate(void){return candidate;}
