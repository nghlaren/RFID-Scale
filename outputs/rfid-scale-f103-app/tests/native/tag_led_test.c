#include <assert.h>
#include <stdio.h>
#include "main.h"
#include "tag_led.h"

static unsigned on, pulses;
void HAL_GPIO_WritePin(unsigned port, unsigned pin, unsigned level)
{
  assert(port == 2 && pin == 8);
  on = (level == GPIO_PIN_RESET);
  pulses += on;
}

int main(void)
{
  TagLed_Reset();
  /* Real GET POWER and STOP replies. */
  uint8_t status[]={0x5a,0,1,2,2,0,8,1,15,2,15,3,15,4,15,0x63,0x80,0x5a,0,1,2,255,0,1,0,0x79,0xb1};
  TagLed_Receive(status,sizeof(status),1);
  assert(!on && !pulses);
  FILE *input=fopen("tests/fixtures/com6-antenna34.bin","rb");
  assert(input);
  uint8_t byte;
  while (fread(&byte,1,1,input)) TagLed_Receive(&byte,1,10);
  fclose(input);
  assert(on && pulses==1);
  TagLed_Tick(89);assert(on);
  TagLed_Tick(90);assert(!on);
  /* Invalid antenna, corrupt CRC, then valid EPC report across tick wrap. */
  uint8_t bad[]={90,0,1,18,0,0,9,0,4,250,254,153,152,16,0,0,142,112};
  uint8_t good[]={90,0,1,18,0,0,9,0,4,250,254,153,152,16,0,4,206,244};
  TagLed_Receive(bad,sizeof(bad),300);
  good[8]^=1;
  TagLed_Receive(good,sizeof(good),301);
  assert(!on && pulses==1);
  good[8]^=1;
  TagLed_Receive(good,6,UINT32_MAX-30);
  TagLed_Receive(good+6,sizeof(good)-6,UINT32_MAX-30);
  assert(on && pulses==2);
  TagLed_Tick(50);assert(!on);
  TagLed_Receive(good,sizeof(good),51);assert(!on);
  TagLed_Receive(good,sizeof(good),220);assert(on && pulses==3);
  TagLed_Reset();assert(!on);
  puts("PASS: active-low PB8, captured EPC, CRC/port rejection, pulse spacing, tick wrap and reset");
  return 0;
}
