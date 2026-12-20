#ifndef SCALE_H
#define SCALE_H
#include <stdint.h>
#define SCALE_FINE_DISPLAY 0 /* OLED in 5 g steps; diagnostics retain the live value. */

void     Scale_Init(float cal_factor);   // he so hieu chuan (count/g)
void     Scale_RequestTare(void);        // xin zero: cho can dung yen roi moi zero
void     Scale_AddRaw(int32_t raw);      // goi moi khi doc duoc 1 mau HX711
void     Scale_ApplyCalibration(float factor,int32_t zero);

uint8_t  Scale_IsTaring(void);           // 1 = dang cho de zero
uint8_t  Scale_IsLocked(void);           // 1 = da chot (ON DINH)
uint8_t  Scale_WindowFull(void);         // 1 = cua so da du NWIN mau
float    Scale_GetGram(void);            // gia tri hien thi (g, chua lam tron)
float    Scale_GetPP(void);              // bien do dao dong max-min trong cua so (g)
uint32_t Scale_GetTlockMs(void);         // t_lock lan chot gan nhat (ms)
uint16_t Scale_GetFs(void);              // so mau/giay thuc te

#endif
