#ifndef UI_H
#define UI_H
void UI_Init(void);
void UI_Draw(void);   // goi khoang 5 lan/giay
/* Main OLED line from the last UI_Draw, empty when unavailable. */
const char *UI_MainText(void);
#endif
