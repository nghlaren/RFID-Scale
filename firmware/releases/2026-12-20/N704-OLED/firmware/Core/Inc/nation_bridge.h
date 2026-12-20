#ifndef NATION_BRIDGE_H
#define NATION_BRIDGE_H
#include <stdint.h>
void Nation_Init(void);
void Nation_Task(void);
void Nation_Reset(void);
void Nation_SetAllowed(uint8_t enabled);
uint8_t Nation_Allowed(void);
void Nation_SetBaud(uint32_t baud);
void Nation_ReceiveUSB(uint8_t *data, uint16_t length);
uint8_t Nation_Active(void);
#endif
