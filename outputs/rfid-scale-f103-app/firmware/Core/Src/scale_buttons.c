#include "scale_buttons.h"
#include "calibration.h"
#include "board_buttons.h"
#if BOARD_MODE_ENABLED
static uint8_t last,stable,hadCombo,longCombo,longMode,cycle;
static uint32_t changed,comboAt,modeAt;
void ScaleButtons_Reset(void){last=stable=hadCombo=longCombo=longMode=cycle=0;changed=comboAt=modeAt=0;}
void ScaleButtons_Update(uint8_t raw,uint32_t now){
 if(raw!=last){last=raw;changed=now;}
 Cal_SetButtons(raw||stable);
 if(now-changed>=40 && stable!=raw){
  uint8_t previous=stable;stable=raw;
  if(!previous && stable){cycle=stable;hadCombo=longCombo=longMode=0;}
  if(stable==3){hadCombo=1;comboAt=now;}
  if(stable==2 && previous!=2)modeAt=now;
  if(!stable){
   Cal_SetButtons(0);
   if(longCombo){if(Cal_Busy())Cal_Action(CAL_CANCEL,0);else Cal_Action(CAL_BEGIN,Cal_ReferenceDG());}
   else if(longMode){if(Cal_Busy())Cal_Action(CAL_CANCEL,0);}
   else if(!hadCombo && cycle==1){if(Cal_Busy())Cal_Action(Cal_State()==CAL_REVIEW?CAL_SAVE:CAL_CONFIRM,0);else App_RequestTare();}
   else if(!hadCombo && cycle==2){
    if(Cal_State()==CAL_ZERO_READY){const uint32_t masses[]={5000,10000,20000,50000,100000};uint32_t next=masses[0];for(unsigned i=0;i<5;i++)if(masses[i]>Cal_ReferenceDG()){next=masses[i];break;}Cal_Action(CAL_SET_MASS,next);}
    else if(Cal_State()==CAL_REVIEW)Cal_Action(CAL_CANCEL,0);
   }
  }
 }
 if(stable==3 && now-comboAt>=2000)longCombo=1;
 if(stable==2 && !hadCombo && now-modeAt>=2000)longMode=1;
}
#else
static uint8_t last,stable,pressedState;
static uint32_t changed,pressedAt;
void ScaleButtons_Reset(void){last=stable=pressedState=0;changed=pressedAt=0;}
void ScaleButtons_Update(uint8_t raw,uint32_t now){
 raw=raw&1;
 if(raw!=last){last=raw;changed=now;}
 Cal_SetButtons(raw||stable);
 if(now-changed<40||stable==raw)return;
 stable=raw;
 if(stable){pressedAt=now;pressedState=Cal_State();return;}
 Cal_SetButtons(0);
 /* A remote cancel or timeout during the hold must not trigger a new action. */
 if(Cal_State()!=pressedState)return;
 uint32_t held=now-pressedAt;
 if(Cal_Busy()){
  if(held>=6000){Cal_Action(CAL_CANCEL,0);return;}
  if(held>=2000){Cal_Action(Cal_State()==CAL_REVIEW?CAL_SAVE:CAL_CONFIRM,0);return;}
  if(Cal_State()==CAL_ZERO_READY){
   const uint32_t masses[]={5000,10000,20000,50000,100000};uint32_t next=masses[0];
   for(unsigned i=0;i<5;i++)if(masses[i]>Cal_ReferenceDG()){next=masses[i];break;}
   Cal_Action(CAL_SET_MASS,next);
  }
 }else if(held>=3000)Cal_Action(CAL_BEGIN,Cal_ReferenceDG());
 else {if(Cal_State()==CAL_ERROR)Cal_Action(CAL_CANCEL,0);App_RequestTare();}
}
#endif
