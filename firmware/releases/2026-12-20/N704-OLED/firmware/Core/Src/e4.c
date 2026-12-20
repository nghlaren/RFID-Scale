/* E4, EXP_00009 bounded.json. Raw window in ADC time, updated once per sample.
 * A transaction candidate is immutable until loss of lock. No RFID write here. */
#include "e4.h"
#include <math.h>
#include <string.h>
#define CAP 64u
typedef struct {uint32_t ms; int32_t raw;} Point;
static struct {
    Point win[CAP];
    unsigned head, count;
    float previous, held, anchor, value, pp, correction;
    uint32_t since, lastJump, release, duration;
    uint32_t heldAt;
    uint8_t down, quiet, locked, full, settling;
} s;

void E4_Reset(void) { memset(&s,0,sizeof s); }

static void append(uint32_t now, int32_t raw) {
    if (s.count == CAP) { s.head=(s.head+1)%CAP; --s.count; }
    s.win[(s.head+s.count)%CAP]=(Point){now,raw};
    ++s.count;
    while (s.count>2 && now-s.win[(s.head+1)%CAP].ms>=600u) {
        s.head=(s.head+1)%CAP;
        --s.count;
    }
}

void E4_Prime(uint32_t ms, int32_t raw, int32_t zero) {
    (void)zero;
    append(ms,raw);
    s.lastJump=ms;
}

void E4_Add(uint32_t ms, int32_t raw, int32_t zero) {
    if (s.count) {
        Point last=s.win[(s.head+s.count-1)%CAP];
        /* Do not interpret a missing ADC stream as stable time. */
        if (ms-last.ms>500u) E4_Reset();
        else if (fabsf((float)(raw-last.raw)/E4_FACTOR)>50.0f) s.lastJump=ms;
    }
    if (!s.count) s.lastJump=ms;
    append(ms,raw);
    int32_t low=raw,high=raw,sum=0;
    for(unsigned i=0;i<s.count;i++) {
        int32_t r=s.win[(s.head+i)%CAP].raw;
        if (r<low) low=r;
        if (r>high) high=r;
        sum+=r-zero; /* 64 * (2^24 - 1) fits int32_t */
    }
    float x=(float)sum/((float)s.count*E4_FACTOR);
    s.pp=(float)(low-high)/E4_FACTOR;
    s.full=(ms-s.win[s.head].ms>=600u);
    /* Never use a negative correction to hide an out-of-domain reading. */
    uint8_t empty=fabsf(x)<=30.0f;
    if (empty) s.down=0;
    else if (fabsf(x-s.previous)>50.0f) s.down=x<s.previous;
    s.correction=s.down ? -fminf(2.4f,fmaxf(0.0f,x*0.00125f)) : 0.0f;
    s.value=x+s.correction;
    uint8_t quiet=s.full && s.pp<2.5f && fabsf(x)<=8600.0f && fabsf(s.value)<=8600.0f;
    if (s.locked && (!quiet || fabsf(x-s.anchor)>5)) {
        s.locked=0;
        s.settling=1;
        s.release=ms;
    }
    if (quiet) {
        if (!s.quiet) s.since=ms;
        if (!s.locked && (ms-s.since>=1000u || ms-s.lastJump>=1750u)) {
            s.anchor=x;
            s.held=s.value;
            s.heldAt=ms;
            s.locked=1;
            if (s.settling) { s.duration=ms-s.release; s.settling=0; }
        }
        /* Keep direction until the next real change, even after updating the reference. */
        if (ms-s.since>=3000u) s.previous=empty ? 0.0f : x;
    }
    s.quiet=quiet;
}
float E4_Weight(void) { return s.value; }
float E4_Range(void) { return s.pp; }
float E4_Correction(void) { return s.correction; }
uint8_t E4_Full(void) { return s.full; }
uint8_t E4_Locked(void) { return s.locked; }
uint32_t E4_Delay(void) { return s.duration; }


float E4_Held(void) { return s.locked ? s.held : 0.0f; }
uint32_t E4_HeldAt(void) { return s.locked ? s.heldAt : 0u; }
