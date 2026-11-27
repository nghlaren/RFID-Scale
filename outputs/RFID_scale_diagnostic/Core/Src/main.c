/* USER CODE BEGIN Header */
/**
  ******************************************************************************
  * @file           : main.c
  * @brief          : Main program body
  ******************************************************************************
  * @attention
  *
  * Copyright (c) 2026 STMicroelectronics.
  * All rights reserved.
  *
  * This software is licensed under terms that can be found in the LICENSE file
  * in the root directory of this software component.
  * If no LICENSE file comes with this software, it is provided AS-IS.
  *
  ******************************************************************************
  */
/* USER CODE END Header */
/* Includes ------------------------------------------------------------------*/
#include "main.h"
#include "gpio.h"


/* Private includes ----------------------------------------------------------*/
/* USER CODE BEGIN Includes */
#include <stdio.h>
#include <string.h>

/* USER CODE END Includes */
void SystemClock_Config(void);
static uint32_t cycles_per_us;
static void delay_us(uint32_t us)
{
    uint32_t start = DWT->CYCCNT;
    uint32_t ticks = us * cycles_per_us;

    while ((uint32_t)(DWT->CYCCNT - start) < ticks)
    {
        __NOP();
    }
}
static void HX711_Init(void)
{
    GPIO_InitTypeDef gpio = {0};

    __HAL_RCC_GPIOB_CLK_ENABLE();

    /* PB1: output, ban dau LOW */
    HAL_GPIO_WritePin(GPIOB, GPIO_PIN_1, GPIO_PIN_RESET);

    gpio.Pin   = GPIO_PIN_1;
    gpio.Mode  = GPIO_MODE_OUTPUT_PP;
    gpio.Pull  = GPIO_NOPULL;
    gpio.Speed = GPIO_SPEED_FREQ_LOW;
    HAL_GPIO_Init(GPIOB, &gpio);

    /* PB0: input */
    gpio.Pin  = GPIO_PIN_0;
    gpio.Mode = GPIO_MODE_INPUT;
    gpio.Pull = GPIO_PULLUP;
    HAL_GPIO_Init(GPIOB, &gpio);

    /* Bat bo dem chu ky CPU */
    SystemCoreClockUpdate();
    cycles_per_us = SystemCoreClock / 1000000U;

    CoreDebug->DEMCR |= CoreDebug_DEMCR_TRCENA_Msk;
    DWT->CYCCNT = 0U;
    DWT->CTRL |= DWT_CTRL_CYCCNTENA_Msk;

    /* Reset HX711: giu SCK HIGH > 60 us, sau do ve LOW */
    HAL_GPIO_WritePin(GPIOB, GPIO_PIN_1, GPIO_PIN_SET);
    HAL_Delay(1);
    HAL_GPIO_WritePin(GPIOB, GPIO_PIN_1, GPIO_PIN_RESET);

    HAL_Delay(500);
}

/* Tra ve 0 neu doc thanh cong, 1 neu timeout, 2 neu bao hoa */
static uint8_t HX711_ReadRaw(int32_t *value)
{
    uint32_t data = 0U;
    uint32_t start = HAL_GetTick();

    /* Cho DOUT xuong LOW: HX711 co du lieu moi */
    while ((GPIOB->IDR & GPIO_PIN_0) != 0U)
    {
        if ((uint32_t)(HAL_GetTick() - start) >= 1000U)
        {
            return 1U;
        }
    }

    /*
     * Tam chan ngat khi tao xung de tranh SCK bi giu HIGH
     * qua lau do chuong trinh ngat chen vao.
     */
    uint32_t saved_primask = __get_PRIMASK();
    __disable_irq();

    delay_us(2);

    /* Doc 24 bit, bit cao nhat truoc */
    for (uint32_t i = 0U; i < 24U; i++)
    {
        GPIOB->BSRR = GPIO_PIN_1;       /* SCK HIGH */
        delay_us(2);

        data <<= 1U;

        if ((GPIOB->IDR & GPIO_PIN_0) != 0U)
        {
            data |= 1U;
        }

        GPIOB->BSRR = (uint32_t)GPIO_PIN_1 << 16U; /* SCK LOW */
        delay_us(2);
    }

    /* Xung thu 25: chon kenh A, gain 128 */
    GPIOB->BSRR = GPIO_PIN_1;
    delay_us(2);

    GPIOB->BSRR = (uint32_t)GPIO_PIN_1 << 16U;
    delay_us(2);

    __set_PRIMASK(saved_primask);

    if (data == 0x800000U || data == 0x7fffffU) return 2U; /* Saturation */

    /* Chuyen so co dau 24 bit sang int32_t */
    if ((data & 0x00800000U) != 0U)
    {
        *value = (int32_t)data - 16777216;
    }
    else
    {
        *value = (int32_t)data;
    }

    return 0U;
}
/* Signed calibration: (raw_loaded - offset) / known_mass_g.
 * Negative assumes raw decreases under load, as in the old code.
 * Magnitude 104.86 is retained from supplied code, not verified. */
volatile float counts_per_g = -237.76417f;
#define FILTER_N 10U
#define ZERO_BAND_G 2.0f /* Loads within +/-2 g display as zero. */
volatile uint8_t status = 1U;
volatile int32_t raw = 0;
volatile float raw_fil = 0.0f, raw_offset = 0.0f, weight_g = 0.0f;
volatile float offset = 0.0f;
volatile int32_t gram = 0;
volatile uint8_t tare_acc = 0U;
volatile int8_t tare_sta = -1;
volatile uint8_t tare_done = 0U, weight_valid = 0U;
static int32_t arr[FILTER_N];
static uint8_t idx = 0U, count = 0U;

static float filter(int32_t sample)
{
    int64_t sum = 0;
    arr[idx] = sample;
    idx = (idx + 1U) % FILTER_N;
    if (count < FILTER_N) count++;
    for (uint32_t i = 0U; i < count; i++) sum += arr[i];
    return (float)sum / (float)count;
}

static void filter_reset(void)
{
    memset(arr, 0, sizeof(arr));
    idx = count = 0U;
}

/* Keep the platform empty and still during tare. */
static int8_t hx711_tare_filtered(void)
{
    int32_t sample;
    float average = 0.0f;
    tare_done = weight_valid = 0U;
    filter_reset();
    for (uint32_t i = 0U; i < FILTER_N; i++)
    {
        status = HX711_ReadRaw(&sample);
        if (status != 0U)
        {
            filter_reset();
            return -1;
        }
        raw = sample;
        average = filter(sample);
    }
    offset = raw_fil = average;
    raw_offset = weight_g = 0.0f;
    gram = 0;
    tare_done = 1U;
    return 0;
}
/* USER CODE END 0 */

/**
  * @brief  The application entry point.
  * @retval int
  */
int main(void)
{

  /* USER CODE BEGIN 1 */

  /* USER CODE END 1 */

  /* MCU Configuration--------------------------------------------------------*/

  /* Reset of all peripherals, Initializes the Flash interface and the Systick. */
  HAL_Init();

  /* USER CODE BEGIN Init */

  /* USER CODE END Init */

  /* Configure the system clock */
  SystemClock_Config();
 
  /* USER CODE BEGIN SysInit */
  /* USER CODE END SysInit */
  MX_GPIO_Init();
  /* USER CODE BEGIN 2 */
  HX711_Init();
  HAL_Delay(2000); /* Leave platform empty during startup. */
  tare_sta = hx711_tare_filtered();
  /* USER CODE END 2 */

  /* USER CODE BEGIN WHILE */
  while (1)
  {
    /* USER CODE END WHILE */
    /* USER CODE BEGIN 3 */
    if (tare_acc != 0U)
    {
        tare_acc = 0U;
        tare_sta = hx711_tare_filtered();
        continue;
    }
    int32_t sample;
    status = HX711_ReadRaw(&sample);
    if (status != 0U)
    {
        weight_valid = 0U;
        filter_reset();
        continue;
    }
    raw = sample;
    if (tare_done == 0U ||
        !(counts_per_g > 0.001f || counts_per_g < -0.001f))
    {
        weight_valid = 0U;
        continue;
    }
    raw_fil = filter(sample);
    raw_offset = raw_fil - offset;
    weight_g = raw_offset / counts_per_g;
    if (weight_g >= -ZERO_BAND_G && weight_g <= ZERO_BAND_G)
        gram = 0;
    else
        gram = (int32_t)(weight_g >= 0.0f ? weight_g + 0.5f : weight_g - 0.5f);
    weight_valid = 1U;
  }
  /* USER CODE END 3 */
}

/**
  * @brief System Clock Configuration
  * @retval None
  */
void SystemClock_Config(void)
{
  RCC_OscInitTypeDef RCC_OscInitStruct = {0};
  RCC_ClkInitTypeDef RCC_ClkInitStruct = {0};

  /** Configure the main internal regulator output voltage
  */
  __HAL_RCC_PWR_CLK_ENABLE();
  __HAL_PWR_VOLTAGESCALING_CONFIG(PWR_REGULATOR_VOLTAGE_SCALE1);

  /** Initializes the RCC Oscillators according to the specified parameters
  * in the RCC_OscInitTypeDef structure.
  */
  RCC_OscInitStruct.OscillatorType = RCC_OSCILLATORTYPE_HSI;
  RCC_OscInitStruct.HSIState = RCC_HSI_ON;
  RCC_OscInitStruct.HSICalibrationValue = RCC_HSICALIBRATION_DEFAULT;
  RCC_OscInitStruct.PLL.PLLState = RCC_PLL_ON;
  RCC_OscInitStruct.PLL.PLLSource = RCC_PLLSOURCE_HSI;
  RCC_OscInitStruct.PLL.PLLM = 8;
  RCC_OscInitStruct.PLL.PLLN = 168;
  RCC_OscInitStruct.PLL.PLLP = RCC_PLLP_DIV2;
  RCC_OscInitStruct.PLL.PLLQ = 4;
  if (HAL_RCC_OscConfig(&RCC_OscInitStruct) != HAL_OK)
  {
    Error_Handler();
  }

  /** Initializes the CPU, AHB and APB buses clocks
  */
  RCC_ClkInitStruct.ClockType = RCC_CLOCKTYPE_HCLK|RCC_CLOCKTYPE_SYSCLK
                              |RCC_CLOCKTYPE_PCLK1|RCC_CLOCKTYPE_PCLK2;
  RCC_ClkInitStruct.SYSCLKSource = RCC_SYSCLKSOURCE_PLLCLK;
  RCC_ClkInitStruct.AHBCLKDivider = RCC_SYSCLK_DIV1;
  RCC_ClkInitStruct.APB1CLKDivider = RCC_HCLK_DIV4;
  RCC_ClkInitStruct.APB2CLKDivider = RCC_HCLK_DIV2;

  if (HAL_RCC_ClockConfig(&RCC_ClkInitStruct, FLASH_LATENCY_5) != HAL_OK)
  {
    Error_Handler();
  }
}

/* USER CODE BEGIN 4 */

/* USER CODE END 4 */

/**
  * @brief  This function is executed in case of error occurrence.
  * @retval None
  */
void Error_Handler(void)
{
  /* USER CODE BEGIN Error_Handler_Debug */
  /* User can add his own implementation to report the HAL error return state */
  __disable_irq();
  while (1)
  {
  }
  /* USER CODE END Error_Handler_Debug */
}
#ifdef USE_FULL_ASSERT
/**
  * @brief  Reports the name of the source file and the source line number
  *         where the assert_param error has occurred.
  * @param  file: pointer to the source file name
  * @param  line: assert_param error line source number
  * @retval None
  */
void assert_failed(uint8_t *file, uint32_t line)
{
  /* USER CODE BEGIN 6 */
  /* User can add his own implementation to report the file name and line number,
     ex: printf("Wrong parameters value: file %s on line %d\r\n", file, line) */
  /* USER CODE END 6 */
}
#endif /* USE_FULL_ASSERT */
