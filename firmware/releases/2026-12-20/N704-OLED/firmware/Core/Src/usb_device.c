/* Native USB CDC for STM32F103C8, using the ST USB Device middleware.
 * All TX storage remains valid until the IN transfer completes. No blocking TX.
 * First host OUT packet switches to a transparent Nation UART bridge.
 */
#include "main.h"
#include "usb_device.h"
#include "nation_bridge.h"
#include "usbd_core.h"
#include "usbd_desc.h"
#include "usbd_cdc.h"
#include <stdio.h>
#include <math.h>
#include "scale.h"
#include "app_protocol.h"

USBD_HandleTypeDef hUsbDeviceFS;
static uint8_t rx[CDC_DATA_FS_MAX_PACKET_SIZE];
static uint8_t tx[384];
static uint8_t lineCoding[7] = {0x00, 0xC2, 0x01, 0x00, 0, 0, 8}; /* 115200 8N1 */
static volatile uint8_t portOpen;
static volatile uint8_t bootRequested;

static int8_t CDC_Init(void)
{
  portOpen = 0;
  Nation_Reset();
  App_Reset();
  USBD_CDC_SetTxBuffer(&hUsbDeviceFS, tx, 0);
  USBD_CDC_SetRxBuffer(&hUsbDeviceFS, rx);
  return USBD_OK;
}
static int8_t CDC_DeInit(void) { portOpen = 0; Nation_Reset();
  App_Reset(); return USBD_OK; }
static int8_t CDC_Control(uint8_t cmd, uint8_t *buf, uint16_t len)
{
  if (cmd == CDC_SET_LINE_CODING && len == sizeof(lineCoding)) {
    memcpy(lineCoding, buf, sizeof(lineCoding));
    uint32_t baud = (uint32_t)buf[0] | ((uint32_t)buf[1] << 8) | ((uint32_t)buf[2] << 16) | ((uint32_t)buf[3] << 24);
    App_SetMode(baud);
    Nation_SetBaud(baud == 115201U ? 115200U : baud);
  } else if (cmd == CDC_GET_LINE_CODING && len == sizeof(lineCoding)) {
    memcpy(buf, lineCoding, sizeof(lineCoding));
  } else if (cmd == CDC_SET_CONTROL_LINE_STATE) {
    /* ST passes the SETUP request here for control requests without payload. */
    uint8_t nextOpen = (((USBD_SetupReqTypedef *)buf)->wValue & 1U) != 0;
    uint32_t baud = (uint32_t)lineCoding[0] | ((uint32_t)lineCoding[1] << 8) |
                    ((uint32_t)lineCoding[2] << 16) | ((uint32_t)lineCoding[3] << 24);
    /* 1200-baud DTR falling edge is a control-only boot request.
     * Nation traffic (115200) and all binary payloads remain untouched. */
    if (portOpen && !nextOpen && baud == 1200) bootRequested = 1;
    portOpen = nextOpen;
  }
  return USBD_OK;
}
static int8_t CDC_Receive(uint8_t *buf, uint32_t *len)
{
  if (*len && App_Active()) App_Receive(buf, (uint16_t)*len);
  else if (*len) Nation_ReceiveUSB(buf, (uint16_t)*len);
  else USB_ResumeReceive();
  return USBD_OK;
}
static USBD_CDC_ItfTypeDef cdcInterface = {
  .Init = CDC_Init, .DeInit = CDC_DeInit, .Control = CDC_Control,
  .Receive = CDC_Receive, .TransmitCplt = NULL
};

void MX_USB_DEVICE_Init(void)
{
  RCC_PeriphCLKInitTypeDef clock = {0};
  clock.PeriphClockSelection = RCC_PERIPHCLK_USB;
  clock.UsbClockSelection = RCC_USBCLKSOURCE_PLL_DIV1_5; /* 72 / 1.5 = 48 MHz */
  if (HAL_RCCEx_PeriphCLKConfig(&clock) != HAL_OK) Error_Handler();

  /* Fixed 1.5k R21: force a detach so reset/reflash enumerates without replugging. */
  __HAL_RCC_GPIOA_CLK_ENABLE();
  GPIO_InitTypeDef gpio = {0};
  HAL_GPIO_WritePin(GPIOA, GPIO_PIN_12, GPIO_PIN_RESET);
  gpio.Pin = GPIO_PIN_12;
  gpio.Mode = GPIO_MODE_OUTPUT_OD;
  gpio.Pull = GPIO_NOPULL;
  gpio.Speed = GPIO_SPEED_FREQ_LOW;
  HAL_GPIO_Init(GPIOA, &gpio);
  HAL_Delay(100);
  if (USBD_Init(&hUsbDeviceFS, &VCP_Desc, 0) != USBD_OK) Error_Handler();
  if (USBD_RegisterClass(&hUsbDeviceFS, &USBD_CDC) != USBD_OK) Error_Handler();
  if (USBD_CDC_RegisterInterface(&hUsbDeviceFS, &cdcInterface) != USBD_OK) Error_Handler();
  if (USBD_Start(&hUsbDeviceFS) != USBD_OK) Error_Handler();
}

void USB_ResumeReceive(void)
{
  uint32_t key = __get_PRIMASK(); __disable_irq();
  if (hUsbDeviceFS.dev_state == USBD_STATE_CONFIGURED && hUsbDeviceFS.pClassData) {
    USBD_CDC_SetRxBuffer(&hUsbDeviceFS, rx);
    USBD_CDC_ReceivePacket(&hUsbDeviceFS);
  }
  __set_PRIMASK(key);
}
uint8_t USB_SendBytes(const uint8_t *data, uint16_t length)
{
  if (!length || length > sizeof(tx)) return 0;
  uint8_t sent = 0;
  uint32_t key = __get_PRIMASK(); __disable_irq();
  USBD_CDC_HandleTypeDef *cdc = hUsbDeviceFS.pClassData;
  if (hUsbDeviceFS.dev_state == USBD_STATE_CONFIGURED && cdc && !cdc->TxState) {
    memcpy(tx, data, length);
    USBD_CDC_SetTxBuffer(&hUsbDeviceFS, tx, length);
    sent = USBD_CDC_TransmitPacket(&hUsbDeviceFS) == USBD_OK;
  }
  __set_PRIMASK(key);
  return sent;
}
void USB_ScalePublish(int32_t raw, float grams, uint8_t stable, uint8_t taring)
{
  /* Never inject text into the binary RFID stream. OLED/HX711 remain active. */
  if (App_Active()) { App_Publish(raw, grams, stable, taring); return; }
  if (Nation_Active() || !portOpen || !isfinite(grams) ||
      grams < -100000.0f || grams > 100000.0f) return;
  int32_t dg = (int32_t)(grams * 10.0f);
  uint32_t mag = dg < 0 ? (uint32_t)-dg : (uint32_t)dg;
  uint8_t text[128];
  int n = snprintf((char *)text, sizeof(text),
      "weight_g=%s%lu.%lu,raw=%ld,stable=%u,tare=%u\r\n",
      dg < 0 ? "-" : "", (unsigned long)(mag / 10),
      (unsigned long)(mag % 10), (long)raw, stable, taring);
  uint32_t key = __get_PRIMASK(); __disable_irq();
  if (!Nation_Active() && n > 0 && (unsigned)n < sizeof(text)) USB_SendBytes(text, (uint16_t)n);
  __set_PRIMASK(key);
}

void USB_BootloaderTask(void)
{
  if (!bootRequested) return;
  /* Run outside the USB IRQ so the final control transfer can finish. */
  HAL_Delay(50);
  HAL_GPIO_WritePin(GPIOB, GPIO_PIN_13, GPIO_PIN_SET);
  USBD_Stop(&hUsbDeviceFS);
  __HAL_RCC_PWR_CLK_ENABLE();
  __HAL_RCC_BKP_CLK_ENABLE();
  SET_BIT(PWR->CR, PWR_CR_DBP);
  BKP->DR1 = 0x4F42;
  __DSB();
  NVIC_SystemReset();
}
