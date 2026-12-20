#include "tag_led.h"
#include "main.h"
#include <string.h>

/* Passive UART tap. D2 sinks current on PB8. A train of valid reports
 * produces distinct pulses, with no delays in the scale or UART tasks. */
#define PULSE_MS 80U
#define PERIOD_MS 210U
#define MAX_PAYLOAD 512U
static uint8_t frame[MAX_PAYLOAD + 10U];
static uint16_t used;
static uint32_t lastByte, pulseAt;
static uint8_t lit, cooldown;

void TagLed_Reset(void)
{
  used = lit = cooldown = 0;
  HAL_GPIO_WritePin(TAG_LED_N_GPIO_Port, TAG_LED_N_Pin, GPIO_PIN_SET);
}

void TagLed_Tick(uint32_t now)
{
  if (lit && now - pulseAt >= PULSE_MS) {
    lit = 0;
    HAL_GPIO_WritePin(TAG_LED_N_GPIO_Port, TAG_LED_N_Pin, GPIO_PIN_SET);
  }
  if (now - pulseAt >= PERIOD_MS) cooldown = 0;
  if (used && now - lastByte > 250U) used = 0;
}

static uint16_t be16(const uint8_t *data)
{
  return ((uint16_t)data[0] << 8) | data[1];
}

static uint16_t checksum(const uint8_t *data, uint16_t n)
{
  uint16_t crc = 0;
  while (n--) {
    crc ^= (uint16_t)*data++ << 8;
    for (unsigned i = 0; i < 8; i++)
      crc = (crc << 1) ^ ((crc & 0x8000U) ? 0x1021U : 0U);
  }
  return crc;
}

static void consume(uint16_t n)
{
  used -= n;
  if (used) memmove(frame, frame + n, used);
}

void TagLed_Receive(const uint8_t *bytes, uint16_t size, uint32_t now)
{
  TagLed_Tick(now);
  lastByte = now;
  while (size--) {
    frame[used++] = *bytes++;
    while (used) {
      if (frame[0] != 0x5A || (used >= 2 && frame[1] != 0) ||
          (used >= 3 && frame[2] != 1)) { consume(1); continue; }
      if (used < 7) break;
      uint16_t header = (frame[3] & 0x20U) ? 8U : 7U;
      if (used < header) break;
      uint16_t sizeData = be16(frame + header - 2);
      if (sizeData > MAX_PAYLOAD) { consume(1); continue; }
      uint16_t total = header + sizeData + 2;
      if (used < total) break;
      if (checksum(frame + 1, total - 3) != be16(frame + total - 2)) {
        consume(1);
        continue;
      }
      /* Inventory notification, not a command ACK, STOP or scan end.
       * Mandatory payload: EPC byte count, EPC, PC word, antenna. */
      if (!cooldown && (frame[3] & 0xDFU) == 0x12 && frame[4] == 0 && sizeData >= 9) {
        const uint8_t *data = frame + header;
        uint16_t epc = be16(data);
        if (epc >= 4 && epc <= 64 && !(epc & 1U) && epc + 5U <= sizeData &&
            data[epc + 4] >= 1 && data[epc + 4] <= 4) {
          pulseAt = now;
          lit = cooldown = 1;
          HAL_GPIO_WritePin(TAG_LED_N_GPIO_Port, TAG_LED_N_Pin, GPIO_PIN_RESET);
        }
      }
      consume(total);
    }
  }
}
