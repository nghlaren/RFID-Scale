export const TARE_COMMAND = Uint8Array.of(0x54);
export function supportsTare(x){return x?.tare_supported===1&&Number.isInteger(x.tare_seq)&&x.tare_seq>=0&&x.tare_seq<=0xffffffff;}
export class TareRequest{
 constructor(){this.pending=false;this.message='';this.result='';}
 begin(x,t){if(this.pending)throw Error('Đang trừ bì.');if(!supportsTare(x))throw Error('Firmware chưa hỗ trợ trừ bì từ app.');this.expected=(x.tare_seq+1)>>>0;this.started=t;this.acked=false;this.pending=true;this.result='';this.message='Đang gửi lệnh trừ bì…';}
 fail(message){this.pending=false;this.result='error';this.message=message;}
 observe(x,t){if(!this.pending)return;if(supportsTare(x)&&x.tare_seq===this.expected){this.acked=true;this.message='STM32 đang trừ bì · giữ mặt cân trống và đứng yên.';if(x.tare_done===1&&x.valid===1&&x.status===0){this.pending=false;this.result='success';this.message='Đã trừ bì xong · cân đã nhận mốc 0 g mới.';}}this.tick(t);}
 tick(t){if(!this.pending)return;if(!this.acked&&t-this.started>3000)this.fail('STM32 chưa xác nhận. Kiểm tra USB-C và phiên bản firmware, rồi thử lại.');else if(t-this.started>20000)this.fail('Chưa trừ bì xong. Giữ cân trống, kiểm tra HX711 và thử lại.');}
}
