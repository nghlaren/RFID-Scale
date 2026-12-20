#ifndef SSD1306_H
#define SSD1306_H
#include "main.h"
#include "fonts.h"

#define SSD1306_WIDTH   128
#define SSD1306_HEIGHT  64

HAL_StatusTypeDef SSD1306_Init(void);       // HAL_OK neu tim thay OLED (dia chi 0x3C hoac 0x3D)
void    SSD1306_Clear(void);                 // xoa bo dem (chua gui len man hinh)
void    SSD1306_DrawPixel(uint8_t x, uint8_t y, uint8_t on);
uint8_t SSD1306_DrawString(uint8_t x, uint8_t y, const char *s, const Font_t *f); // tra ve x ket thuc
void    SSD1306_Update(void);                // gui bo dem len man hinh (~25 ms o 400 kHz)

#endif
