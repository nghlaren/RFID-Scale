#include "hx711.h"

#define DT_PORT   HX_DOUT_GPIO_Port
#define DT_PIN    HX_DOUT_Pin
#define SCK_PORT  HX_SCK_GPIO_Port
#define SCK_PIN   HX_SCK_Pin

static void delay_us(uint32_t us)          // tre micro giay bang bo dem chu ky DWT
{
  uint32_t start = DWT->CYCCNT;
  uint32_t ticks = us * (SystemCoreClock / 1000000U);
  while ((DWT->CYCCNT - start) < ticks) {}
}

void HX711_Init(void)
{
  CoreDebug->DEMCR |= CoreDebug_DEMCR_TRCENA_Msk;   // bat bo dem DWT
  DWT->CYCCNT = 0;
  DWT->CTRL  |= DWT_CTRL_CYCCNTENA_Msk;
  HAL_GPIO_WritePin(SCK_PORT, SCK_PIN, GPIO_PIN_RESET);
}

uint8_t HX711_IsReady(void)
{
  return HAL_GPIO_ReadPin(DT_PORT, DT_PIN) == GPIO_PIN_RESET;  // DT xuong thap = co du lieu
}

int32_t HX711_Read(void)
{
  uint32_t v = 0;
  uint32_t primask = __get_PRIMASK();
  __disable_irq();                 // SCK o muc cao qua 60 us thi HX711 tat nguon -> khong cho ngat chen vao
  for (int i = 0; i < 24; i++) {
    HAL_GPIO_WritePin(SCK_PORT, SCK_PIN, GPIO_PIN_SET);
    delay_us(1);
    v = (v << 1) | (HAL_GPIO_ReadPin(DT_PORT, DT_PIN) == GPIO_PIN_SET);
    HAL_GPIO_WritePin(SCK_PORT, SCK_PIN, GPIO_PIN_RESET);
    delay_us(1);
  }
  HAL_GPIO_WritePin(SCK_PORT, SCK_PIN, GPIO_PIN_SET);   // xung thu 25: lan sau doc kenh A, do loi 128
  delay_us(1);
  HAL_GPIO_WritePin(SCK_PORT, SCK_PIN, GPIO_PIN_RESET);
  delay_us(1);
  __set_PRIMASK(primask);

  if (v & 0x800000) v |= 0xFF000000;   // mo rong dau 24 -> 32 bit
  return (int32_t)v;
}
