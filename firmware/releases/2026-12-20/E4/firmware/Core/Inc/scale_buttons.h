#ifndef SCALE_BUTTONS_H
#define SCALE_BUTTONS_H
#include <stdint.h>
void ScaleButtons_Update(uint8_t pressed_mask,uint32_t now);
void ScaleButtons_Reset(void);
void App_RequestTare(void);
#endif
