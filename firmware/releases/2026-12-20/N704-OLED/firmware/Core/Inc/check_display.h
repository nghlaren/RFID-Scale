#ifndef CHECK_DISPLAY_H
#define CHECK_DISPLAY_H

/* E4-CHECK-5g only. Call from the OLED path, never from the weighing path. */
void CheckDisplay_Reset(void);
float CheckDisplay_Grams(float live_g, float span_g);

#endif
