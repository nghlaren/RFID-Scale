#ifndef HX711_H
#define HX711_H
#include "main.h"

void    HX711_Init(void);
uint8_t HX711_IsReady(void);
int32_t HX711_Read(void);   // 24 bit co dau, kenh A, do loi 128

#endif
