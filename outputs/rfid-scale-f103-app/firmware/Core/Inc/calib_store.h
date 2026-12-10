#ifndef CALIB_STORE_H
#define CALIB_STORE_H
#include <stdint.h>
typedef struct {float factor;uint32_t reference_dg;int32_t zero,span;} CalData;
uint8_t CalStore_Load(CalData *out);
uint8_t CalStore_Save(const CalData *data);
/* Platform layer; the native test suite injects torn/failed flash writes. */
void CalFlash_Read(uint8_t page,void *out,uint32_t size);
uint8_t CalFlash_Write(uint8_t page,const void *data,uint32_t size);
#endif
