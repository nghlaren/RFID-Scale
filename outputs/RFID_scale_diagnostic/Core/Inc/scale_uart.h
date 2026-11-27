/* USART2 telemetry + remote tare: PA2 TX / PA3 RX (AF7), 115200 baud, 8N1.
 * Included by main.c after the HX711 state declarations.
 * Uses CMSIS registers so no extra HAL UART source is required.
 */
#ifndef SCALE_UART_H
#define SCALE_UART_H

#define SCALE_UART_PERIOD_MS 100U
#define SCALE_UART_TIMEOUT_MS 60U
static uint32_t scale_uart_last_ms;
static volatile uint32_t scale_uart_tare_pending;
volatile uint32_t scale_uart_tare_seq = 0U;

/* Single byte 0x54 ('T') requests tare. Only set a flag in the ISR;
 * HX711 filter/tare state is owned by the main loop.
 * A single byte avoids overruns during the HX711 ~110 us IRQ-off read.
 */
void USART2_IRQHandler(void)
{
    uint32_t status = USART2->SR;
    if (status & (USART_SR_RXNE | USART_SR_ORE | USART_SR_FE | USART_SR_NE | USART_SR_PE))
    {
        uint32_t byte = USART2->DR; /* SR then DR clears RX/error flags. */
        if ((status & USART_SR_RXNE) &&
            !(status & (USART_SR_ORE | USART_SR_FE | USART_SR_NE | USART_SR_PE)) &&
            (byte & 0xffU) == 0x54U)
            scale_uart_tare_pending = 1U;
    }
}

volatile uint32_t scale_uart_sent = 0U;
volatile uint32_t scale_uart_errors = 0U;

static void Scale_UART_Init(void)
{
    GPIO_InitTypeDef gpio = {0};
    __HAL_RCC_GPIOA_CLK_ENABLE();
    __HAL_RCC_USART2_CLK_ENABLE();
    __HAL_RCC_USART2_FORCE_RESET();
    __HAL_RCC_USART2_RELEASE_RESET();
    gpio.Pin = GPIO_PIN_2 | GPIO_PIN_3;
    gpio.Mode = GPIO_MODE_AF_PP;
    gpio.Pull = GPIO_PULLUP;
    gpio.Speed = GPIO_SPEED_FREQ_HIGH;
    gpio.Alternate = GPIO_AF7_USART2;
    HAL_GPIO_Init(GPIOA, &gpio);

    /* Oversampling 16, 8 data bits, no parity, 1 stop bit, no flow control.
     * USART2 uses PCLK1 (not the doubled APB timer clock).
     */
    USART2->CR1 = 0U;
    USART2->CR2 = 0U;
    USART2->CR3 = 0U;
    USART2->BRR = (HAL_RCC_GetPCLK1Freq() + 57600U) / 115200U;
    scale_uart_tare_pending = 0U;
    scale_uart_tare_seq = 0U;
    HAL_NVIC_SetPriority(USART2_IRQn, 5U, 0U);
    HAL_NVIC_ClearPendingIRQ(USART2_IRQn);
    HAL_NVIC_EnableIRQ(USART2_IRQn);
    USART2->CR1 = USART_CR1_UE | USART_CR1_TE | USART_CR1_RE | USART_CR1_RXNEIE;
    scale_uart_last_ms = HAL_GetTick() - SCALE_UART_PERIOD_MS;
}

static uint32_t Scale_UART_Write(const char *data, uint32_t length)
{
    uint32_t start = HAL_GetTick();
    for (uint32_t i = 0U; i < length; ++i)
    {
        while ((USART2->SR & USART_SR_TXE) == 0U)
        {
            if ((uint32_t)(HAL_GetTick() - start) >= SCALE_UART_TIMEOUT_MS)
                return 0U;
        }
        USART2->DR = (uint8_t)data[i];
    }
    while ((USART2->SR & USART_SR_TC) == 0U)
    {
        if ((uint32_t)(HAL_GetTick() - start) >= SCALE_UART_TIMEOUT_MS)
            return 0U;
    }
    return 1U;
}

static void Scale_UART_Service(void)
{
    uint32_t now = HAL_GetTick();
    if (scale_uart_tare_pending)
    {
        scale_uart_tare_pending = 0U;
        HX_TareBegin();
        ++scale_uart_tare_seq;
        scale_uart_last_ms = now - SCALE_UART_PERIOD_MS;
    }
    if ((uint32_t)(now - scale_uart_last_ms) < SCALE_UART_PERIOD_MS) return;
    scale_uart_last_ms = now;

    /* All state is updated by the main loop, not by interrupts.
     * Never label startup, timeout or stale weight as valid.
     */
    uint32_t tare = hx_tare_done;
    uint32_t valid = hx_valid;
    int32_t status = hx_status;
    uint32_t count = hx_count;
    uint32_t stable = hx_stable;
    float weight = hx_weight_filtered_g;
    if (!tare || status != 0 ||
        (uint32_t)(now - hx_last_sample_ms) > HX_MAX_SAMPLE_GAP_MS ||
        !(weight >= -1000000.0f && weight <= 1000000.0f)) valid = 0U;
    /* Suppress save eligibility as soon as a release candidate is detected. */
    if (!valid) stable = 0U;

    char grams[24] = "null";
    if (valid)
    {
        /* Fixed two decimal places without requiring printf float support. */
        int32_t centigrams = (int32_t)(weight * 100.0f +
                                      (weight < 0.0f ? -0.5f : 0.5f));
        uint32_t magnitude = (uint32_t)(centigrams < 0 ? -centigrams : centigrams);
        (void)snprintf(grams, sizeof(grams), "%s%lu.%02lu",
                       centigrams < 0 ? "-" : "",
                       (unsigned long)(magnitude / 100U),
                       (unsigned long)(magnitude % 100U));
    }
    char line[512];
    int length = snprintf(line, sizeof(line),
        "{\"weight_g\":%s,\"stable\":%lu,\"valid\":%lu,\"tare_done\":%lu,"
        "\"status\":%ld,\"sample\":%lu,\"ms\":%lu,\"tare_supported\":1,\"tare_seq\":%lu,"
        "\"adc_raw\":%ld,\"zero_offset_counts\":%ld,\"unfiltered_cg\":%ld,"
        "\"display_cg\":%ld,\"sample_ms\":%lu,\"tare_state\":%lu,\"fw\":\"diag1\"}\r\n",
        grams, (unsigned long)stable, (unsigned long)valid, (unsigned long)tare,
        (long)status, (unsigned long)count, (unsigned long)now,
        (unsigned long)scale_uart_tare_seq,
        (long)hx_raw, (long)hx_zero, (long)(hx_weight_g*100.0f),
        (long)(hx_weight_display_g*100.0f), (unsigned long)hx_sample_ms,
        (unsigned long)(hx_tare_done ? 2U : (hx_tare_requested ? 1U : 0U)));
    if (length <= 0 || (uint32_t)length >= sizeof(line) ||
        !Scale_UART_Write(line, (uint32_t)length)) ++scale_uart_errors;
    else ++scale_uart_sent;
}
#endif
