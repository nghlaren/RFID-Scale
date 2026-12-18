// Nation N704, NRN category 2. Host-side fast switching deliberately uses
// separate one-port inventory commands. It does not change the RF region.
export const POWER_LIMIT = 15;
export const DEFAULT_BASEBAND = Object.freeze({speed:3, q:4, session:0, flag:2});
export const DEFAULT_TIMING = Object.freeze({stay:1, interval:1, repeat:5});
export const MAX_TIMING = 100;
export const TICK_MS = 100;
export const defaultPower = () => Array(4).fill(POWER_LIMIT);
const integer = (n,min,max) => Number.isInteger(n) && n>=min && n<=max;

export function validatePower(values) {
  if (!Array.isArray(values) || values.length!==4 || [...values].some(n=>!integer(n,0,POWER_LIMIT)))
    throw Error('Công suất mỗi anten phải từ 0 đến 15 dBm.');
  return [...values];
}
export function powerPayload(values) {
  // 0xFF 0x00 applies to this power session without writing nonvolatile memory.
  return [...validatePower(values).flatMap((dbm,index)=>[index+1,dbm]),0xff,0];
}
export function readPower(bytes) {
  const result = [];
  if (bytes.length!==8) throw Error('Thiếu phản hồi công suất của bốn anten.');
  for (let i=0;i<8;i+=2) {
    const port=bytes[i], dbm=bytes[i+1];
    if (!integer(port,1,4) || !integer(dbm,0,33) || result[port-1]!==undefined)
      throw Error('Phản hồi công suất không hợp lệ.');
    result[port-1]=dbm;
  }
  return result;
}
export function basebandPayload({speed,q,session,flag}) {
  if (![0,1,2,3,4,255].includes(speed) || !integer(q,0,15) ||
      !integer(session,0,3) || !integer(flag,0,2))
    throw Error('Thông số Baseband không hợp lệ.');
  return [1,speed,2,q,3,session,4,flag];
}
export function readBaseband(bytes) {
  if (bytes.length!==4) throw Error('Phản hồi Baseband không hợp lệ.');
  const [speed,q,session,flag]=bytes;
  const settings={speed,q,session,flag};
  basebandPayload(settings);
  return settings;
}
export function timing({stay,interval,repeat}) {
  if (!integer(stay,1,MAX_TIMING) || !integer(interval,0,MAX_TIMING) || !integer(repeat,1,MAX_TIMING))
    throw Error('Kiểm tra thời gian và số vòng quét.');
  return {stay,interval,repeat};
}
function pause(ms, signal) {
  if (!ms || signal.aborted) return Promise.resolve();
  return new Promise(resolve=>{
    function done() {
      clearTimeout(timer);
      signal.removeEventListener('abort',done);
      resolve();
    }
    const timer=setTimeout(done,ms);
    signal.addEventListener('abort',done,{once:true});
  });
}

// Each pass covers every selected antenna once. The delay starts after ACK.
// On error the caller must keep the reader stopped until it is verified again.
export async function fastSwitch(reader,ports,settings,signal,progress,wait=pause) {
  const {stay,interval,repeat}=timing(settings);
  const counts=[0,0,0,0];
  for (let pass=1;pass<=repeat;pass++) {
    for (const port of ports) {
      if (signal.aborted) return counts;
      progress({port,pass,repeat,counts});
      await reader.start([port],tag=>{
        if (tag.antenna===port) counts[port-1]++;
      });
      try {
        await wait(stay*TICK_MS,signal);
        if (!reader.running && !signal.aborted) throw Error('Đầu đọc đã dừng khi thử anten.');
      } finally {
        await reader.stop();
      }
      if (signal.aborted) return counts;
      if (pass<repeat || port!==ports.at(-1)) await wait(interval*TICK_MS,signal);
    }
  }
  return counts;
}
