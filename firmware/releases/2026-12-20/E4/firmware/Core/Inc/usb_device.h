#ifndef RFID_USB_DEVICE_H
#define RFID_USB_DEVICE_H
#include <stdint.h>
void MX_USB_DEVICE_Init(void);
void USB_BootloaderTask(void);
uint8_t USB_SendBytes(const uint8_t *data, uint16_t length);
void USB_ResumeReceive(void);
void USB_ScalePublish(int32_t raw, float grams, uint8_t stable, uint8_t taring);
#endif
