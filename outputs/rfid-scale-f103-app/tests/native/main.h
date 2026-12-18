#ifndef TEST_MAIN_H
#define TEST_MAIN_H
#include <stdint.h>
uint32_t HAL_GetTick(void);
#define TAG_LED_N_Pin 8
#define TAG_LED_N_GPIO_Port 2
#define GPIO_PIN_RESET 0
#define GPIO_PIN_SET 1
void HAL_GPIO_WritePin(unsigned port, unsigned pin, unsigned level);
#endif
