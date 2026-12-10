#ifndef FONTS_H
#define FONTS_H
#include <stdint.h>

typedef struct {
  uint8_t width;            // do rong ky tu (diem anh)
  uint8_t height;           // chieu cao ky tu (diem anh)
  const uint16_t *data;     // height dong cho moi ky tu, bit 15 = diem trai nhat
} Font_t;

extern const Font_t Font_7x11;    // chu nho
extern const Font_t Font_11x18;   // so lon

#endif
