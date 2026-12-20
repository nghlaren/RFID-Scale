/* Host probe: run the production OLED code and capture the integer sent to
 * the large glyph renderer. Only the hardware and UI inputs are mocked. */
#include <assert.h>
#include <stdarg.h>
#include <stdio.h>
#include <string.h>
#include <limits.h>

static int result;
static int capture(char *s, size_t n, const char *format, ...)
{
    va_list args;
    va_start(args, format);
    int len = vsnprintf(s, n, format, args);
    va_end(args);
    if (!strcmp(format, "%ld g")) assert(sscanf(s, "%d", &result) == 1);
    return len;
}
#define __MAIN_H
typedef int HAL_StatusTypeDef;
enum { HAL_OK = 0 };
#define snprintf capture
#include "../firmware/Core/Src/ui.c"
#undef snprintf

static float mass, span;
static unsigned flags;
static int header;
uint8_t Scale_IsTaring(void) { return !!(flags & 1); }
uint8_t Scale_WindowFull(void) { return !(flags & 2); }
uint8_t Scale_IsLocked(void) { return !!(flags & 4); }
float Scale_GetGram(void) { return mass; }
float Scale_GetPP(void) { return span; }
uint16_t Scale_GetFs(void) { return 12; }
uint32_t Scale_GetTlockMs(void) { return 1750; }
uint8_t Cal_State(void) { return CAL_IDLE; }
uint32_t Cal_ReferenceDG(void) { return 10000; }
uint32_t Cal_Progress(void) { return 0; }
uint8_t Cal_Error(void) { return 0; }
float Cal_Candidate(void) { return 0; }
HAL_StatusTypeDef SSD1306_Init(void) { return HAL_OK; }
void SSD1306_Clear(void) { header = 0; }
void SSD1306_Update(void) { assert(header); }
void SSD1306_DrawPixel(uint8_t x, uint8_t y, uint8_t on)
{
    assert(x < 128 && y < 64 && on == 1);
}
uint8_t SSD1306_DrawString(uint8_t x, uint8_t y, const char *s, const Font_t *f)
{
    unsigned end = x + strlen(s) * f->width;
    assert(end <= 128 && y + f->height <= 64);
    if (!y) {
        const char *expected = Scale_IsTaring() ? "ZERO" :
                               Scale_IsLocked() ? "ON DINH" : "DANG CAN";
        assert(!strcmp(s, expected));
        assert(x == (128 - strlen(s) * f->width)/2);
        header = 1;
    } else if (!strcmp(s, "NGOAI DAI")) result = INT_MAX;
    else if (!strcmp(s, "QUA TAI")) result = INT_MAX - 1;
    return (uint8_t)end;
}

int probe(float g, float pp, unsigned state)
{
    mass = g;
    span = pp;
    flags = state;
    result = INT_MIN;
    UI_Draw();
    /* Verify the USB source against the independently intercepted rendering. */
    char expected[24];
    if (result == INT_MIN) strcpy(expected,"...");
    else if (result == INT_MAX) strcpy(expected,"NGOAI DAI");
    else if (result == INT_MAX-1) strcpy(expected,"QUA TAI");
    else snprintf(expected,sizeof expected,"%d g",result);
    assert(!strcmp(UI_MainText(),expected));
    return result;
}
