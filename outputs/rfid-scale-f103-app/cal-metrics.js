import {SCALE_TTL} from './core.js';
import {tr, locale} from './i18n.js';

// Firmware reports the same tenths as the display. During calibration the
// weight is not bookable (valid=0), but samples can still be current.
export function readMetrics(x, age, sampleAge, demo=false) {
  const empty = {pp:null,t:null,f:null};
  if (demo) return {...empty, note:'Chỉ hiển thị số đo từ cân thật.'};
  if (!x || age>SCALE_TTL) return {...empty, note:'Chờ tín hiệu từ cân.'};
  if (sampleAge>SCALE_TTL || x.status!==0) return {...empty, note:'Chưa có mẫu mới từ HX711.'};
  if (!['pp_dg','lock_ds','fs_hz'].every(k=>Object.hasOwn(x,k)))
    return {...empty, note:'Cập nhật firmware để xem pp, t và f.'};
  const valid=(n,max)=>Number.isInteger(n)&&n>0&&n<=max;
  return {
    pp:x.tare_done===1 && Number.isInteger(x.pp_dg) && x.pp_dg>=0 && x.pp_dg<1000000000 ? x.pp_dg/10 : null,
    t:valid(x.lock_ds,42949673) ? x.lock_ds/10 : null,
    f:valid(x.fs_hz,65535) ? x.fs_hz : null,
    note:''
  };
}

export function renderMetrics(data) {
  const put=(el,s)=>{if(el.textContent!==s) el.textContent=s;};
  const decimal=n=>n.toLocaleString(locale(),{minimumFractionDigits:1,maximumFractionDigits:1});
  function show(id,n,unit,hint,good) {
    const el=document.getElementById(id);
    put(el,n===null?'—':(unit==='Hz'?String(n):decimal(n))+' '+unit);
    const status=document.getElementById(id+'Status');
    const mode=n===null?'wait':good?'ok':'check';
    if(status.dataset.state!==mode)status.dataset.state=mode;
    put(status,tr(n===null?(data.note?'':hint):good?'Đạt mục tiêu':'Ngoài mục tiêu'));
  }
  show('metricPP',data.pp,'g','Chờ đủ mẫu',data.pp<=1);
  show('metricT',data.t,'s','Chờ đổi tải',data.t<=2);
  show('metricF',data.f,'Hz','Chờ đủ mẫu',data.f>=10&&data.f<=12);
  const note=document.getElementById('metricNote');
  put(note,tr(data.note));
  note.hidden=!data.note;
}
