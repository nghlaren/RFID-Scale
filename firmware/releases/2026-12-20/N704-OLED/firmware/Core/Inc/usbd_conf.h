/* USB CDC configuration for the RFID Scale. ST middleware: see Drivers license. */
#ifndef __USBD_CONF_H
#define __USBD_CONF_H
#include "stm32f1xx_hal.h"
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#define USBD_MAX_NUM_INTERFACES 2U
#define USBD_MAX_NUM_CONFIGURATION 1U
#define USBD_MAX_SUPPORTED_CLASS 1U
#define USBD_MAX_STR_DESC_SIZ 128U
#define USBD_SUPPORT_USER_STRING_DESC 0U
#define USBD_SELF_POWERED 0U
#define USBD_MAX_POWER 100U /* descriptor units: 2 mA; 200 mA, Nation disabled */
#define USBD_DEBUG_LEVEL 0U
#define USBD_LPM_ENABLED 0U
void *USBD_static_malloc(uint32_t size);
void USBD_static_free(void *p);
#define USBD_malloc USBD_static_malloc
#define USBD_free USBD_static_free
#define USBD_memset memset
#define USBD_memcpy memcpy
#define USBD_Delay HAL_Delay
#define USBD_UsrLog(...)
#define USBD_ErrLog(...)
#define USBD_DbgLog(...)
#endif
