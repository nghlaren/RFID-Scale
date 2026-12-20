/* App transport v1. USB line coding 115201 selects framed mode; Nation stays
 * at 115200. Frames use NRN envelope/category 15 with CRC16-XMODEM.
 * mid 1: scale JSON; mid 16: opaque Nation bytes; host mid 2: request tare.
 * Legacy 115200 transparent bridge and 1200-baud DFU touch are preserved.
 */
#include "main.h"
#include "app_protocol.h"
#include "usb_device.h"
#include "nation_bridge.h"
#include "scale.h"
#include "ui.h"
#include "e4.h"
#include "scale_trace.h"
#include "calibration.h"
#include "scale_buttons.h"
#include "board_buttons.h"
#include <string.h>
#include <stdio.h>
#include <math.h>

extern uint8_t Nation_HostBusy(void);
static volatile uint8_t appMode, paused;
static uint8_t rxQueue[512], hostTx[64];
static volatile uint16_t rxLength;
static uint32_t sampleCount, sampleAt, tareSequence;
static uint8_t tareRequested;
/* Largest payload + 9 bytes of framing fits the 384-byte CDC TX buffer. */
#define APP_PAYLOAD_MAX 360U
static char pendingTelemetry[APP_PAYLOAD_MAX];
static uint16_t telemetrySize;
static char pendingCalibration[320];
static uint16_t calibrationSize;
static uint32_t calRequest;
static volatile uint32_t rfRequest;
static uint8_t calResult;
static uint16_t crc16(const uint8_t *p, uint16_t n)
{
  uint16_t crc = 0;
  while (n--) { crc ^= (uint16_t)*p++ << 8;
    for (uint8_t i=0;i<8;i++) crc=(crc<<1)^((crc&0x8000)?0x1021:0);
  }
  return crc;
}
void App_Reset(void) { Trace_Reset(); rfRequest=0; calibrationSize=0; appMode=0; rxLength=0; paused=0; telemetrySize=0; tareRequested=0;calRequest=0;calResult=0; }
void App_SetMode(uint32_t baud)
{
  uint8_t mode = baud == 115201U;
  if (mode != appMode) { Trace_Reset(); rfRequest=0; calibrationSize=0; Nation_Reset(); rxLength=0; paused=0; telemetrySize=0; tareRequested=0; }
  appMode=mode;
}
uint8_t App_Active(void) { return appMode; }
void App_Sample(void) { sampleCount++; sampleAt=HAL_GetTick(); }
void App_Trace(int32_t raw) { if(appMode)Trace_Sample(raw,sampleCount,tareSequence); }
void App_RequestTare(void) { if(!Cal_Busy()&&!Scale_IsTaring())tareRequested=1; }
void App_Receive(const uint8_t *data, uint16_t size)
{
  /* ISR producer. Reception is only rearmed with a full packet of free room. */
  if (size <= sizeof(rxQueue)-rxLength) {
    memcpy(rxQueue+rxLength,data,size); rxLength+=size;
  }
  paused=1;
  if (sizeof(rxQueue)-rxLength>=64) { paused=0; USB_ResumeReceive(); }
}
uint8_t App_Send(uint8_t mid, const uint8_t *data, uint16_t size)
{
  if(size>APP_PAYLOAD_MAX)return 0;
  uint8_t packet[APP_PAYLOAD_MAX+9U]={0x5a,0,1,15,0,0,0};
  packet[4]=mid;packet[5]=size>>8;packet[6]=size;
  memcpy(packet+7,data,size);
  uint16_t crc=crc16(packet+1,size+6);
  packet[size+7]=crc>>8;packet[size+8]=crc;
  return USB_SendBytes(packet,size+9);
}
static void buttonTask(void)
{
  static uint8_t initialized;
  if(!initialized){
    __HAL_RCC_GPIOB_CLK_ENABLE();
    GPIO_InitTypeDef g={0};g.Pin=BOARD_TARE_PIN;
    g.Mode=GPIO_MODE_INPUT;g.Pull=GPIO_PULLUP;
    HAL_GPIO_Init(GPIOB,&g);initialized=1;
  }
  uint8_t pressed=HAL_GPIO_ReadPin(GPIOB,BOARD_TARE_PIN)==GPIO_PIN_RESET;
  ScaleButtons_Update(pressed,HAL_GetTick());
  static uint32_t releasedAt;
  if(pressed)releasedAt=HAL_GetTick();
  if(tareRequested && !pressed && HAL_GetTick()-releasedAt>=40 && !Cal_Busy()){
    tareRequested=0;tareSequence++;Scale_RequestTare();
  }
}
void App_Task(void)
{
  buttonTask();
  Cal_Tick();
  if(appMode && telemetrySize && App_Send(1,(const uint8_t*)pendingTelemetry,telemetrySize))telemetrySize=0;
  if(appMode && calibrationSize && App_Send(3,(const uint8_t*)pendingCalibration,calibrationSize))calibrationSize=0;
  if(appMode)Trace_Task();
  if(!appMode || Nation_HostBusy())return;
  uint8_t packet[73];uint16_t total=0,remove=0;
  uint32_t key=__get_PRIMASK();__disable_irq();
  if(rxLength && rxQueue[0]!=0x5a)remove=1;
  else if(rxLength>=7){
    uint16_t n=((uint16_t)rxQueue[5]<<8)|rxQueue[6];
    if(n>64)remove=1;
    else if(rxLength>=n+9){total=n+9;memcpy(packet,rxQueue,total);remove=total;}
  }
  if(remove){rxLength-=remove;memmove(rxQueue,rxQueue+remove,rxLength);}
  if(paused && sizeof(rxQueue)-rxLength>=64){paused=0;USB_ResumeReceive();}
  __set_PRIMASK(key);
  if(!total || packet[1]!=0 || packet[2]!=1 || packet[3]!=15)return;
  if(crc16(packet+1,total-3)!=(((uint16_t)packet[total-2]<<8)|packet[total-1]))return;
  uint16_t size=total-9;
  if(packet[4]==2 && size==0){App_RequestTare();}
  else if(packet[4]==3 && size==9){
    uint32_t mass,request;memcpy(&mass,packet+8,4);memcpy(&request,packet+12,4);
    /* Idempotent for the latest ID; no automatic retries on the host. */
    if(request && request!=calRequest){calRequest=request;calResult=tareRequested?CAL_BUSY:Cal_Action(packet[7],mass);}
  }
  else if(packet[4]==4){Trace_Command(packet+7,size);}
  /* MID 5: allowed (0/1), nonzero LE request ID. Confirm via MID 3.
   * Busy UART transfers drain first. Off also blocks transparent USB. */
  else if(packet[4]==5 && size==5 && packet[7]<=1){
    uint32_t id;
    memcpy(&id,packet+8,4);
    if(id && id!=rfRequest){
      Nation_SetAllowed(packet[7]);
      rfRequest=id;
    }
  }
  else if(packet[4]==16 && size){
    memcpy(hostTx,packet+7,size);Nation_ReceiveUSB(hostTx,size);
  }
}
void App_Publish(int32_t raw,float grams,uint8_t stable,uint8_t taring)
{
  uint32_t tick=HAL_GetTick();
  uint8_t valid=sampleCount && tick-sampleAt<=500 && Scale_WindowFull() && !taring && !Cal_Busy() && isfinite(grams) && fabsf(grams)<100000 && fabsf(grams)<=8600.0f && fabsf(grams-E4_Correction())<=8600.0f;
  char weight[24]="null",json[APP_PAYLOAD_MAX];
  if(sampleCount && tick-sampleAt<=500 && Scale_WindowFull() && !taring && isfinite(grams) && fabsf(grams)<100000){int32_t dg=(int32_t)lroundf(grams*10);uint32_t mag=dg<0?(uint32_t)-dg:(uint32_t)dg;
    snprintf(weight,sizeof(weight),"%s%lu.%lu",dg<0?"-":"",(unsigned long)(mag/10),(unsigned long)(mag%10));}
  /* MID 1 live in tenths, OLED in 5 g. While stable and valid, tg is the held
   * mass in mg and tm is its ADC tick in ms. Zero placeholders otherwise.
   * A zero lock duration means no completed load transition since boot.
   * oled mirrors the main line drawn just before USB_ScalePublish. */
  float pp=Scale_GetPP();
  long ppDg=Scale_WindowFull() && !taring && isfinite(pp) && pp>=0 && pp<100000000.0f
      ? lroundf(pp*10.0f) : -1L;
  unsigned long lockDs=(unsigned long)lroundf((Scale_GetTlockMs()/1000.0f)*10.0f);
  int n=snprintf(json,sizeof(json),"{\"protocol\":1,\"weight_g\":%s,\"raw\":%ld,\"stable\":%u,\"valid\":%u,\"tare_done\":%u,\"status\":%d,\"sample\":%lu,\"ms\":%lu,\"tare_supported\":1,\"tare_seq\":%lu,\"cal_supported\":0,\"cal_state\":%u,\"cal_revision\":%lu,\"pp_dg\":%ld,\"lock_ds\":%lu,\"fs_hz\":%u,\"e3\":4,\"b_dg\":%ld,\"tg\":%ld,\"tm\":%lu,\"oled\":\"%s\"}",
    weight,(long)raw,valid?stable:0,valid,!taring,(sampleCount&&tick-sampleAt<=500)?0:-1,(unsigned long)sampleCount,(unsigned long)tick,(unsigned long)tareSequence,Cal_State(),(unsigned long)Cal_Revision(),ppDg,lockDs,(unsigned)Scale_GetFs(),(long)lroundf(E4_Correction()*10),
    valid && stable ? (long)lroundf(E4_Held()*1000.0f) : 0L,
    valid && stable ? (unsigned long)E4_HeldAt() : 0UL,UI_MainText());
  if(n>0 && (unsigned)n<sizeof(json)){memcpy(pendingTelemetry,json,n);telemetrySize=(uint16_t)n;}
  n=snprintf(pendingCalibration,sizeof(pendingCalibration),"{\"state\":%u,\"error\":%u,\"saved\":%u,\"reference_dg\":%lu,\"factor_milli\":%ld,\"candidate_milli\":%ld,\"progress\":%lu,\"revision\":%lu,\"request\":%lu,\"result\":%u,\"buttons\":%u,\"rf_allowed\":%u,\"rf_request\":%lu,\"rf_active\":%u}",
    Cal_State(),Cal_Error(),Cal_HasSaved(),(unsigned long)Cal_ReferenceDG(),(long)lroundf(Cal_Factor()*1000),(long)lroundf(Cal_Candidate()*1000),(unsigned long)Cal_Progress(),(unsigned long)Cal_Revision(),(unsigned long)calRequest,calResult,0U,(unsigned)Nation_Allowed(),(unsigned long)rfRequest,(unsigned)Nation_Active());
  if(n>0 && (unsigned)n<sizeof(pendingCalibration))calibrationSize=(uint16_t)n;
}
