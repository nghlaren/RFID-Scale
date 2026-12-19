#include "main.h"
#include "calib_store.h"
#include <string.h>
/* Two independent 1-KiB pages. Linker and USB updater stop before this region. */
static const uint32_t pages[2]={0x0800f800U,0x0800fc00U};
void CalFlash_Read(uint8_t page,void *out,uint32_t size){if(page<2&&size<=1024)memcpy(out,(const void*)pages[page],size);}
uint8_t CalFlash_Write(uint8_t page,const void *data,uint32_t size){
 if(page>1||size>1024||(size&1))return 0;
 FLASH_EraseInitTypeDef erase={0};uint32_t err=0;uint8_t ok=0;
 if(HAL_FLASH_Unlock()!=HAL_OK)return 0;
 erase.TypeErase=FLASH_TYPEERASE_PAGES;erase.PageAddress=pages[page];erase.NbPages=1;
 if(HAL_FLASHEx_Erase(&erase,&err)==HAL_OK){
  ok=1;const uint8_t *p=data;
  /* Commit is the final word; interrupted writes leave the old page intact. */
  for(uint32_t i=0;i<size;i+=2){uint16_t value=(uint16_t)p[i]|((uint16_t)p[i+1]<<8);
   if(HAL_FLASH_Program(FLASH_TYPEPROGRAM_HALFWORD,pages[page]+i,value)!=HAL_OK){ok=0;break;}}
 }
 HAL_FLASH_Lock();return ok;
}
