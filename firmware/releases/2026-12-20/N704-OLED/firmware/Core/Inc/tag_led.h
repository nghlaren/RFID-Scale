#ifndef TAG_LED_H
#define TAG_LED_H
#include <stdint.h>
void TagLed_Reset(void);
void TagLed_Receive(const uint8_t *bytes, uint16_t size, uint32_t now);
void TagLed_Tick(uint32_t now);
#endif
