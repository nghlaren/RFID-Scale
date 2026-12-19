#include "calib_store.h"
#include <string.h>
#include <math.h>
#include <stddef.h>
typedef struct {uint32_t magic,version,seq;CalData data;uint32_t crc,commit;} Record;
_Static_assert(sizeof(Record)==36,"Calibration record layout");
static uint32_t crc32(const void *ptr,uint32_t n){const uint8_t *p=ptr;uint32_t c=0xffffffff;while(n--){c^=*p++;for(unsigned i=0;i<8;i++)c=(c>>1)^((c&1)?0xedb88320:0);}return ~c;}
static uint8_t dataValid(const CalData *d){return isfinite(d->factor)&&fabsf(d->factor)>=0.01f&&fabsf(d->factor)<=100000 && d->reference_dg>=1000&&d->reference_dg<=100000&&d->zero>=-8388608&&d->zero<=8388607&&(d->span>=1000||d->span<=-1000)&&d->span>=-16777215&&d->span<=16777215;}
static uint8_t valid(const Record *r){return r->magic==0x314c4143&&r->version==1&&r->commit==0xa5c35a3c&&r->crc==crc32(r,offsetof(Record,crc))&&dataValid(&r->data);}
static int latest(Record *a,Record *b){CalFlash_Read(0,a,sizeof(*a));CalFlash_Read(1,b,sizeof(*b));uint8_t av=valid(a),bv=valid(b);if(!av&&!bv)return -1;if(!av)return 1;if(!bv)return 0;return (uint32_t)(b->seq-a->seq)<0x80000000U?1:0;}
uint8_t CalStore_Load(CalData *out){Record a,b;int i=latest(&a,&b);if(i<0)return 0;*out=(i?b:a).data;return 1;}
uint8_t CalStore_Save(const CalData *data){
 if(!dataValid(data))return 0;
 Record a,b;int old=latest(&a,&b);uint8_t page=old==0?1:0;
 Record next={0};next.magic=0x314c4143;next.version=1;next.seq=old<0?1:(old?b.seq:a.seq)+1;next.data=*data;
 next.crc=crc32(&next,offsetof(Record,crc));next.commit=0xa5c35a3c;
 if(!CalFlash_Write(page,&next,sizeof(next)))return 0;
 Record verify;CalFlash_Read(page,&verify,sizeof(verify));return valid(&verify)&&memcmp(&verify,&next,sizeof(next))==0;
}
