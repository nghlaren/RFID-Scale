#ifndef RFID_APP_PROTOCOL_H
#define RFID_APP_PROTOCOL_H
#include <stdint.h>
void App_Reset(void);
void App_SetMode(uint32_t baud);
uint8_t App_Active(void);
void App_Receive(const uint8_t *data, uint16_t size);
void App_Task(void);
void App_Sample(void);
void App_Trace(int32_t raw);
void App_RequestTare(void);
uint8_t App_Send(uint8_t mid, const uint8_t *data, uint16_t size);
void App_Publish(int32_t raw, float grams, uint8_t stable, uint8_t taring);
#endif
