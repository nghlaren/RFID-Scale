#ifndef CALIBRATION_H
#define CALIBRATION_H
#include <stdint.h>
enum { CAL_IDLE, CAL_ZERO_READY, CAL_ZERO_SAMPLE, CAL_LOAD_READY, CAL_LOAD_SAMPLE, CAL_REVIEW, CAL_SAVED, CAL_ERROR };
enum { CAL_OK, CAL_BAD_STATE, CAL_BAD_MASS, CAL_BUSY, CAL_UNSTABLE, CAL_FLASH_ERROR, CAL_TIMEOUT, CAL_BAD_SPAN, CAL_ADC_ERROR };
enum { CAL_BEGIN=1, CAL_CONFIRM=2, CAL_SAVE=3, CAL_CANCEL=4, CAL_SET_MASS=5 };
void Cal_Init(float fallback);
uint8_t Cal_Action(uint8_t op,uint32_t reference_dg);
void Cal_AddRaw(int32_t raw);
void Cal_Tick(void);
void Cal_SetButtons(uint8_t down);
uint8_t Cal_State(void);
uint8_t Cal_Error(void);
uint8_t Cal_Busy(void);
uint8_t Cal_HasSaved(void);
uint32_t Cal_ReferenceDG(void);
uint32_t Cal_Revision(void);
uint32_t Cal_Progress(void);
float Cal_Factor(void);
float Cal_Candidate(void);
#endif
