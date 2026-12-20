/* J6.6 -> PA3 USART2_RX, J6.7 <- PA2 USART2_TX.
 * PB13 low turns Q4 OFF, releasing the Nation EN pin HIGH.
 * Host packets are held in the CDC OUT buffer until UART DMA completes.
 * Circular RX DMA keeps receiving during HX711's interrupt-masked clock pulses.
 */
#include "main.h"
#include "nation_bridge.h"
#include "tag_led.h"
#include "usb_device.h"
#include "app_protocol.h"

#define RX_SIZE 2048U
UART_HandleTypeDef huart2;
static DMA_HandleTypeDef dmaRx, dmaTx;
static uint8_t uartRx[RX_SIZE];
static volatile uint32_t rxWraps;
static uint32_t rxConsumed, bootTick, baudApplied;
static volatile uint32_t baudRequested = 115200U;
static uint8_t uartStarted, powered, txStarted;
static volatile uint8_t rfAllowed = 1;
static volatile uint8_t active, resetRequested, rxError;
static uint8_t *volatile hostBuffer;
static volatile uint16_t hostLength;
/* Inspectable diagnostics, never mixed into the reader protocol. */
volatile uint32_t nationRxBytes, nationTxBytes, nationOverruns, nationUartErrors;

uint8_t Nation_HostBusy(void) { return hostLength || txStarted; }
uint8_t Nation_Active(void) { return active; }
void Nation_SetBaud(uint32_t baud)
{
  switch (baud) {
    case 9600: case 19200: case 38400: case 57600: case 115200:
    case 230400: case 460800: baudRequested = baud; break;
    default: break;
  }
}
void Nation_Reset(void)
{
  /* Called from USB ISR: no blocking HAL calls here. */
  HAL_GPIO_WritePin(GPIOB, GPIO_PIN_13, GPIO_PIN_SET);
  active = 0;
  resetRequested = 1;
}
/* Persist across USB mode changes, never write calibration flash. Granting
 * permission alone does not start the reader. Only a host command can. */
uint8_t Nation_Allowed(void) { return rfAllowed; }
void Nation_SetAllowed(uint8_t enabled)
{
  rfAllowed = !!enabled;
  if (!rfAllowed) Nation_Reset();
}
void Nation_Init(void)
{
  __HAL_RCC_GPIOB_CLK_ENABLE();
  GPIO_InitTypeDef gpio = {0};
  HAL_GPIO_WritePin(GPIOB, GPIO_PIN_13, GPIO_PIN_SET);
  gpio.Pin = GPIO_PIN_13; gpio.Mode = GPIO_MODE_OUTPUT_PP; /* Drive Q4 through R28 to force EN low. */
  gpio.Pull = GPIO_NOPULL; gpio.Speed = GPIO_SPEED_FREQ_LOW;
  HAL_GPIO_Init(GPIOB, &gpio);
}
void Nation_ReceiveUSB(uint8_t *data, uint16_t length)
{
  if (!rfAllowed) {
    if (!App_Active()) USB_ResumeReceive();
    return;
  }
  /* OUT stays NAK until main has transmitted this packet; no silent overwrite. */
  hostBuffer = data;
  hostLength = length;
  active = 1;
}
void HAL_UART_MspInit(UART_HandleTypeDef *uart)
{
  if (uart->Instance != USART2) return;
  __HAL_RCC_GPIOA_CLK_ENABLE();
  __HAL_RCC_USART2_CLK_ENABLE();
  __HAL_RCC_DMA1_CLK_ENABLE();
  GPIO_InitTypeDef gpio = {0};
  gpio.Pin = GPIO_PIN_2; gpio.Mode = GPIO_MODE_AF_PP;
  gpio.Speed = GPIO_SPEED_FREQ_HIGH;
  HAL_GPIO_Init(GPIOA, &gpio);
  gpio.Pin = GPIO_PIN_3; gpio.Mode = GPIO_MODE_INPUT; gpio.Pull = GPIO_NOPULL;
  HAL_GPIO_Init(GPIOA, &gpio);
  dmaRx.Instance = DMA1_Channel6;
  dmaRx.Init.Direction = DMA_PERIPH_TO_MEMORY;
  dmaRx.Init.PeriphInc = DMA_PINC_DISABLE; dmaRx.Init.MemInc = DMA_MINC_ENABLE;
  dmaRx.Init.PeriphDataAlignment = DMA_PDATAALIGN_BYTE;
  dmaRx.Init.MemDataAlignment = DMA_MDATAALIGN_BYTE;
  dmaRx.Init.Mode = DMA_CIRCULAR; dmaRx.Init.Priority = DMA_PRIORITY_HIGH;
  if (HAL_DMA_Init(&dmaRx) != HAL_OK) Error_Handler();
  __HAL_LINKDMA(uart,hdmarx,dmaRx);
  dmaTx.Instance = DMA1_Channel7;
  dmaTx.Init = dmaRx.Init;
  dmaTx.Init.Direction = DMA_MEMORY_TO_PERIPH;
  dmaTx.Init.Mode = DMA_NORMAL;
  if (HAL_DMA_Init(&dmaTx) != HAL_OK) Error_Handler();
  __HAL_LINKDMA(uart,hdmatx,dmaTx);
  HAL_NVIC_SetPriority(DMA1_Channel6_IRQn, 6, 0);
  HAL_NVIC_EnableIRQ(DMA1_Channel6_IRQn);
  HAL_NVIC_SetPriority(DMA1_Channel7_IRQn, 6, 0);
  HAL_NVIC_EnableIRQ(DMA1_Channel7_IRQn);
  HAL_NVIC_SetPriority(USART2_IRQn, 6, 0);
  HAL_NVIC_EnableIRQ(USART2_IRQn);
}
void HAL_UART_MspDeInit(UART_HandleTypeDef *uart)
{
  if (uart->Instance != USART2) return;
  HAL_NVIC_DisableIRQ(USART2_IRQn);
  HAL_NVIC_DisableIRQ(DMA1_Channel6_IRQn);
  HAL_NVIC_DisableIRQ(DMA1_Channel7_IRQn);
  HAL_DMA_DeInit(&dmaRx); HAL_DMA_DeInit(&dmaTx);
  HAL_GPIO_DeInit(GPIOA, GPIO_PIN_2 | GPIO_PIN_3);
  __HAL_RCC_USART2_CLK_DISABLE();
}
void DMA1_Channel6_IRQHandler(void) { HAL_DMA_IRQHandler(&dmaRx); }
void DMA1_Channel7_IRQHandler(void) { HAL_DMA_IRQHandler(&dmaTx); }
void USART2_IRQHandler(void) { HAL_UART_IRQHandler(&huart2); }
void HAL_UART_RxCpltCallback(UART_HandleTypeDef *uart)
{
  if (uart->Instance == USART2) rxWraps++;
}
void HAL_UART_ErrorCallback(UART_HandleTypeDef *uart)
{
  if (uart->Instance == USART2) { nationUartErrors++; rxError = 1; }
}
static void StartUART(void)
{
  if (uartStarted) { HAL_UART_Abort(&huart2); HAL_UART_DeInit(&huart2); }
  huart2.Instance = USART2;
  huart2.Init.BaudRate = baudRequested;
  huart2.Init.WordLength = UART_WORDLENGTH_8B;
  huart2.Init.StopBits = UART_STOPBITS_1;
  huart2.Init.Parity = UART_PARITY_NONE;
  huart2.Init.Mode = UART_MODE_TX_RX;
  huart2.Init.HwFlowCtl = UART_HWCONTROL_NONE;
  huart2.Init.OverSampling = UART_OVERSAMPLING_16;
  if (HAL_UART_Init(&huart2) != HAL_OK) Error_Handler();
  TagLed_Reset();
  rxWraps = rxConsumed = 0; rxError = 0;
  if (HAL_UART_Receive_DMA(&huart2, uartRx, RX_SIZE) != HAL_OK) Error_Handler();
  /* TC tracks complete ring wraps. Half-transfer callbacks are unnecessary. */
  __HAL_DMA_DISABLE_IT(&dmaRx, DMA_IT_HT);
  baudApplied = huart2.Init.BaudRate;
  uartStarted = 1;
}
void Nation_Task(void)
{
  TagLed_Tick(HAL_GetTick());
  if (resetRequested) {
    TagLed_Reset();
    /* USB reset has invalidated the previous transfer; discard it safely. */
    uint32_t key = __get_PRIMASK(); __disable_irq();
    if (uartStarted) { HAL_UART_Abort(&huart2); HAL_UART_DeInit(&huart2); }
    uartStarted = powered = txStarted = 0;
    /* A fresh OUT may already have arrived after USB reconfiguration. */
    if (!active) hostLength = 0;
    resetRequested = 0;
    __set_PRIMASK(key);
  }
  if (!active || !rfAllowed) return;
  if (!powered) {
    StartUART();
    HAL_GPIO_WritePin(GPIOB, GPIO_PIN_13, GPIO_PIN_RESET);
    bootTick = HAL_GetTick(); powered = 1;
  }
  if (txStarted && huart2.gState == HAL_UART_STATE_READY) {
    nationTxBytes += hostLength;
    txStarted = 0; hostLength = 0;
    if(!App_Active()) USB_ResumeReceive();
  }
  if (!txStarted && (baudRequested != baudApplied || rxError)) StartUART();
  if (!txStarted && hostLength && HAL_GetTick() - bootTick >= 1000U) {
    if (HAL_UART_Transmit_DMA(&huart2, hostBuffer, hostLength) == HAL_OK) txStarted = 1;
  }
  /* Snapshot count including a pending DMA wrap not yet serviced by the IRQ. */
  uint32_t key = __get_PRIMASK(); __disable_irq();
  uint32_t wraps = rxWraps;
  uint32_t remaining = __HAL_DMA_GET_COUNTER(&dmaRx);
  if (__HAL_DMA_GET_FLAG(&dmaRx, DMA_FLAG_TC6)) {
    wraps++; remaining = __HAL_DMA_GET_COUNTER(&dmaRx);
  }
  __set_PRIMASK(key);
  uint32_t produced = wraps * RX_SIZE + RX_SIZE - remaining;
  uint32_t available = produced - rxConsumed;
  if (available > RX_SIZE) {
    nationOverruns++;
    TagLed_Reset();
    rxConsumed = produced; /* Drop an invalid partial stream, don't fabricate frames. */
    return;
  }
  if (available) {
    uint32_t pos = rxConsumed % RX_SIZE;
    uint32_t n = available < 64U ? available : 64U;
    if (n > RX_SIZE - pos) n = RX_SIZE - pos;
    if ((App_Active() ? App_Send(16, uartRx + pos, (uint16_t)n) : USB_SendBytes(uartRx + pos, (uint16_t)n))) {
      TagLed_Receive(uartRx + pos, (uint16_t)n, HAL_GetTick());
      rxConsumed += n; nationRxBytes += n;
    }
  }
}
