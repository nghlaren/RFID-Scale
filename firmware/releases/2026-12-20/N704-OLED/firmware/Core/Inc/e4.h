#ifndef E4_H
#define E4_H
#include <stdint.h>
#define E4_FACTOR (-241.400f)
/* The single scale is updated only from the foreground loop. */
void E4_Reset(void);
void E4_Prime(uint32_t ms, int32_t raw, int32_t zero);
void E4_Add(uint32_t ms, int32_t raw, int32_t zero);
float E4_Weight(void);
float E4_Range(void);
float E4_Correction(void);
uint8_t E4_Full(void);
uint8_t E4_Locked(void);
uint32_t E4_Delay(void);
float E4_Held(void);
uint32_t E4_HeldAt(void);
#endif
