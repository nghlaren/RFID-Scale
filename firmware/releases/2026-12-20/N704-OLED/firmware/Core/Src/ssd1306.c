#include "ssd1306.h"
#include <string.h>

extern I2C_HandleTypeDef hi2c1;

static uint8_t  buf[SSD1306_WIDTH * SSD1306_HEIGHT / 8];   // 1 KB bo dem man hinh
static uint16_t addr = (0x3C << 1);

static void cmd(uint8_t c)
{
  HAL_I2C_Mem_Write(&hi2c1, addr, 0x00, I2C_MEMADD_SIZE_8BIT, &c, 1, 10);
}

HAL_StatusTypeDef SSD1306_Init(void)
{
  HAL_Delay(100);                                    // cho OLED khoi dong
  if (HAL_I2C_IsDeviceReady(&hi2c1, (0x3C << 1), 2, 10) == HAL_OK)      addr = (0x3C << 1);
  else if (HAL_I2C_IsDeviceReady(&hi2c1, (0x3D << 1), 2, 10) == HAL_OK) addr = (0x3D << 1);
  else return HAL_ERROR;                             // khong thay OLED

  static const uint8_t init[] = {
    0xAE,             // tat man hinh
    0xD5, 0x80,       // tan so dao dong
    0xA8, 0x3F,       // 64 dong
    0xD3, 0x00,       // khong dich
    0x40,             // dong bat dau = 0
    0x8D, 0x14,       // bat bom dien ap (charge pump)
    0x20, 0x00,       // dia chi theo chieu ngang
    0xA1,             // lat trai-phai
    0xC8,             // lat tren-duoi
    0xDA, 0x12,       // cau hinh chan COM
    0x81, 0xCF,       // do tuong phan
    0xD9, 0xF1,       // pre-charge
    0xDB, 0x40,       // VCOMH
    0xA4,             // hien theo RAM
    0xA6,             // khong dao mau
    0x2E,             // tat cuon
    0xAF              // bat man hinh
  };
  for (unsigned i = 0; i < sizeof init; i++) cmd(init[i]);

  SSD1306_Clear();
  SSD1306_Update();
  return HAL_OK;
}

void SSD1306_Clear(void)
{
  memset(buf, 0, sizeof buf);
}

void SSD1306_DrawPixel(uint8_t x, uint8_t y, uint8_t on)
{
  if (x >= SSD1306_WIDTH || y >= SSD1306_HEIGHT) return;
  if (on) buf[x + (y / 8) * SSD1306_WIDTH] |=  (uint8_t)(1u << (y % 8));
  else    buf[x + (y / 8) * SSD1306_WIDTH] &= (uint8_t)~(1u << (y % 8));
}

static void drawChar(uint8_t x, uint8_t y, char c, const Font_t *f)
{
  if (c < 32 || c > 126) c = '?';
  const uint16_t *g = &f->data[(c - 32) * f->height];
  for (uint8_t r = 0; r < f->height; r++)
    for (uint8_t k = 0; k < f->width; k++)
      if (g[r] & (0x8000u >> k)) SSD1306_DrawPixel(x + k, y + r, 1);
}

uint8_t SSD1306_DrawString(uint8_t x, uint8_t y, const char *s, const Font_t *f)
{
  while (*s && x + f->width <= SSD1306_WIDTH) {
    drawChar(x, y, *s++, f);
    x += f->width;
  }
  return x;
}

void SSD1306_Update(void)
{
  cmd(0x21); cmd(0);  cmd(SSD1306_WIDTH - 1);        // cot 0..127
  cmd(0x22); cmd(0);  cmd(SSD1306_HEIGHT / 8 - 1);   // trang 0..7
  HAL_I2C_Mem_Write(&hi2c1, addr, 0x40, I2C_MEMADD_SIZE_8BIT, buf, sizeof buf, 100);
}
