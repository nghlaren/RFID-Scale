import {tr} from './i18n.js';
import {DEFAULT_BASEBAND, defaultPower, validatePower, timing, basebandPayload, POWER_LIMIT} from './radio.js';
import {NRNReader} from './nrn.js';

const $=id=>document.getElementById(id);
const all=selector=>[...document.querySelectorAll('#radioPanel '+selector)];
const pressed=(button,value)=>button.setAttribute('aria-pressed',String(value));
const put=(id,value)=>{if ($(id).textContent!==value) $(id).textContent=value;};
const saved=(key,fallback)=>{try{return localStorage.getItem(key)??fallback;}catch{return fallback;}};
const remember=(key,value)=>{try{localStorage.setItem(key,value);}catch{}};
const antennaKey='rfid-f103-antenna';
const selectedPorts=()=>all('[data-port][aria-pressed="true"]').map(b=>Number(b.dataset.port));
const powers=()=>[1,2,3,4].map(n=>$('dbm'+n).valueAsNumber);
const baseband=()=>({speed:+$('rfSpeed').value,q:$('rfQ').valueAsNumber,session:+$('rfSession').value,flag:+$('rfFlag').value});
function updatePower(values) {
  values.forEach((v,i)=>$('dbm'+(i+1)).value=v);
  if (new Set(values).size>1) $('rfSync').checked=false;
}
function updateBaseband({speed,q,session,flag}) {
  $('rfSpeed').value=speed;
  $('rfQ').value=q;
  $('rfSession').value=session;
  $('rfFlag').value=flag;
}
function readPorts() {
  const ports=saved(antennaKey,'4').split(',').map(Number);
  return ports.length && ports.every(n=>Number.isInteger(n)&&n>=1&&n<=4)?ports:[4];
}
function setPorts(ports) {
  for (const b of all('[data-port]')) pressed(b,ports.includes(Number(b.dataset.port)));
}
function step(input,delta) {
  const n=input.valueAsNumber;
  input.value=Math.min(+input.max,Math.max(+input.min,Number.isFinite(n)?Math.trunc(n)+delta:+input.defaultValue));
}
function describe(reader) {
  if (!reader?.power || !reader.running) return tr('RFID đã dừng');
  const {ports,power}=reader;
  const values=ports.map(n=>power[n-1]);
  if (new Set(values).size===1) return tr('Anten ')+ports.join(' + ')+' · '+values[0]+' dBm';
  return ports.map(n=>'A'+n+' '+power[n-1]).join(' / ')+' dBm';
}

// Same inventory controller as USB, with an isolated in-memory radio.
function demoRadio(ports,onTag) {
  const reader=new NRNReader(null,onTag,()=>{},()=>{});
  let power=defaultPower(),band={...DEFAULT_BASEBAND};
  Object.assign(reader,{ports,power:[...power],baseband:{...band},running:true});
  reader.command=async(mid,data)=>{
    if (mid===0x01) power=[data[1],data[3],data[5],data[7]];
    if (mid===0x02) return power.flatMap((v,i)=>[i+1,v]);
    if (mid===0x0b) band={speed:data[1],q:data[3],session:data[5],flag:data[7]};
    if (mid===0x0c) return [band.speed,band.q,band.session,band.flag];
    if (mid===0x10) reader.running=true;
  };
  return reader;
}

export function radioControls({blocked,onBusy,onTag,log,onSwitch=()=>{}}) {
  let enabled=saved('rfid-enabled','true')!=='false';
  const options=()=>({enabled,power:validatePower(powers()),autoGet:$('rfAuto').checked});
  let reader=null, demo=false, busy=false, aborter=null, message='', error=false;
  let progress=null, results=null, draft=null;
  const tabs=all('.rf-tabs button'), commands=all('[data-command]');
  const controls=all('.rf-page button, .rf-page input, .rf-page select');
  const steps=all('[data-step]');
  const presets=all('[data-dbm]');
  const portsButtons=all('[data-port]');
  setPorts(readPorts());
  $('rfAuto').checked=saved('rfid-auto-power','false')==='true';
  const display=(s,failed=false)=>{message=s;error=failed;refresh();};
  let stateKey;
  const key=()=>[blocked(),busy,reader?.running,progress?.port,progress?.pass].join(':');
  function refresh() {
    stateKey=key();
    const lock=busy||blocked()||!enabled;
    $('rfToggle').disabled=busy||blocked();
    put('rfToggle',tr(enabled?'Tắt anten':'Bật anten'));
    put('rfHint',tr(enabled?'Tắt tất cả anten để chỉ cân qua USB.':reader?'Chỉ cân qua USB. Đã giữ lựa chọn cổng.':'Sẽ tắt anten khi kết nối USB.'));
    for(const c of controls) c.disabled=lock;
    for(const c of commands) c.disabled=lock||(!reader&&c.dataset.command!=='applyPorts');
    for(const b of steps) {
      const field=$(b.getAttribute('aria-controls'));
      b.setAttribute('aria-label',(b.dataset.step==='1'?tr('Tăng '):tr('Giảm '))+field.labels[0].textContent);
      b.disabled=lock || (b.dataset.step==='1'?field.valueAsNumber>=+field.max:field.valueAsNumber<=+field.min);
    }
    const values=powers();
    for(const b of presets) pressed(b,values.every(v=>v===Number(b.dataset.dbm)));
    $('rfUp').disabled=lock||values.every(v=>v>=POWER_LIMIT);
    $('rfDown').disabled=lock||values.every(v=>v<=0);
    $('rfCancel').hidden=!aborter;
    $('rfCancel').disabled=!!aborter?.signal.aborted;
    const text=busy?tr('Đang cấu hình RFID…'):!enabled?tr(reader?'Anten đã tắt':'Chỉ cân qua USB'):reader?describe(reader):tr('Mặc định 15 dBm');
    put('radioSummary',text);
    put('rfidInfo',reader||busy||!enabled?text:'Nation / NRN');
    let feedback=tr(message);
    if(progress) feedback=tr('Vòng ')+progress.pass+'/'+progress.repeat+' · '+tr('Anten ')+progress.port;
    if (!feedback && !reader && enabled) feedback=tr('Kết nối cân để đọc hoặc ghi thông số.');
    put('rfFeedback',feedback);
    $('rfFeedback').classList.toggle('rf-error',error);
    const result=progress || results;
    $('rfResults').hidden=!result;
    if(result) put('rfResults',tr('Lượt đọc ')+result.ports.map(n=>'A'+n+' · '+result.counts[n-1]).join('   /   '));
  }
  function switchPage(tab) {
    if (!error && !busy) message='';
    for(const b of tabs) {
      pressed(b,b===tab);
      $(b.getAttribute('aria-controls')).hidden=b!==tab;
    }
    refresh();
  }
  for(const tab of tabs) tab.onclick=()=>switchPage(tab);
  $('radioSummary').addEventListener('click',()=>switchPage(tabs[0]));
  for(const b of portsButtons) b.onclick=()=>{
    const active=b.getAttribute('aria-pressed')==='true';
    if (active && selectedPorts().length===1) return display('Cần chọn ít nhất một anten.',true);
    pressed(b,!active);
    results=null;
    if(!reader) remember(antennaKey,selectedPorts().join(','));
    display(reader?'Chọn Áp dụng anten để đổi cổng quét.':'Đã lưu lựa chọn anten.');
  };
  for(const b of steps) b.onclick=()=>{
    step($(b.getAttribute('aria-controls')),+b.dataset.step);
    display('');
  };
  for(const field of all('select')) field.onchange=()=>display('');
  for(const b of presets) b.onclick=()=>{
    updatePower(defaultPower().fill(Number(b.dataset.dbm)));
    display('Nhấn Đặt công suất để ghi vào đầu đọc.');
  };
  for(const direction of [-1,1]) $(direction===1?'rfUp':'rfDown').onclick=()=>{
    for(let n=1;n<=4;n++)step($('dbm'+n),direction);
    display('');
  };
  for(const field of all('input[type=number]')) {
    field.oninput=()=>{
      if(field.validity.rangeOverflow) field.value=field.max;
      if(field.validity.rangeUnderflow) field.value=field.min;
      if(field.id.startsWith('dbm') && $('rfSync').checked && field.validity.valid)
        updatePower(defaultPower().fill(field.valueAsNumber));
      display('');
    };
    field.onchange=()=>{step(field,0);field.oninput();};
  }
  $('rfSync').onchange=()=>{
    if($('rfSync').checked) {
      step($('dbm1'),0);
      updatePower(defaultPower().fill($('dbm1').valueAsNumber));
    }
    display('');
  };
  $('rfAuto').onchange=()=>{
    if(!demo)remember('rfid-auto-power',String($('rfAuto').checked));
    display($('rfAuto').checked?'Lần kết nối sau sẽ giữ mức đầu đọc, tối đa 15 dBm.':'Lần kết nối sau sẽ áp dụng mức đã chọn.');
  };
  $('rfCancel').onclick=()=>{aborter?.abort();refresh();};
  for(const b of commands) b.onclick=()=>run(b.dataset.command);
  $('rfToggle').onclick=async()=>{
    if (busy||blocked()) return;
    const target=reader, next=!enabled, ports=selectedPorts();
    try {
      busy=true;results=null;onBusy(true);display('');
      if(demo) {
        target.running=next;
        target.ports=ports;
      } else if(target) {
        await target.setEnabled(next,ports,next?options():undefined);
        if(target!==reader)return;
        if(next){updatePower(target.power);updateBaseband(target.baseband);}
      }
      enabled=next;
      if(!demo){
        remember('rfid-enabled',String(enabled));
        remember(antennaKey,ports.join(','));
      }
      message=target?(next?'Đang quét thẻ':'Anten đã tắt'):'Đã lưu lựa chọn anten.';
      log(message);
      onSwitch(message);
    } catch(e) {
      if(target===reader){
        if(target?.rfOff===true)enabled=false;
        else if(target&&!target.running)enabled=true;
        error=true;message=e.message;log(message);
      }
    } finally {
      if(target===reader){busy=false;onBusy(false);refresh();}
    }
  };
  async function run(action) {
    if(!enabled || busy || blocked()) return;
    const ports=selectedPorts();
    if(!reader) {
      if(action==='applyPorts') {
        remember(antennaKey,ports.join(','));
        display('Đã lưu lựa chọn anten.');
      }
      return;
    }
    const target=reader;
    const opts={ports};
    try {
      if(action==='setPower')opts.power=validatePower(powers());
      if(action==='setBaseband') {
        opts.baseband=baseband();
        basebandPayload(opts.baseband);
      }
      if(action==='test') {
        opts.timing=timing({stay:$('rfStay').valueAsNumber,interval:$('rfInterval').valueAsNumber,repeat:$('rfRepeat').valueAsNumber});
        aborter=new AbortController();
        opts.signal=aborter.signal;
        opts.progress=s=>{if(target===reader){progress={...s,ports};refresh();}};
        results=null;
      }
      busy=true;
      onBusy(true);
      display('Đang cấu hình RFID…');
      const counts=await target.configure(action,opts);
      if (target!==reader) return;
      if (action.endsWith('Power')) updatePower(reader.power);
      if (action.endsWith('Baseband')) updateBaseband(reader.baseband);
      if (action==='applyPorts' && !demo) remember(antennaKey,ports.join(','));
      if (counts) results={ports,counts};
      message=counts?(opts.signal.aborted?'Đã dừng thử. Đã khôi phục quét thường.':'Đã thử xong. Đã khôi phục quét thường.'):
        ({applyPorts:'Đã áp dụng anten.',getPower:'Đã đọc công suất.',setPower:'Đã xác nhận công suất.',getBaseband:'Đã đọc Baseband.',setBaseband:'Đã xác nhận Baseband.'})[action];
      log(message);
    } catch(e) {
      if(target===reader) { message=e.message;error=true;log(message); }
    } finally {
      if(target===reader && busy) {
        progress=null;
        aborter=null;
        busy=false;
        onBusy(false);
      }
      refresh();
    }
  }
  return {
    options:()=>enabled?options():{enabled:false},
    enabled:()=>enabled,
    ports:selectedPorts,
    attach(next) {
      reader=next;
      if(!demo)enabled=!next.rfOff;
      if(next.power)updatePower(next.power);
      if(next.baseband)updateBaseband(next.baseband);
      if(next.ports.length)setPorts(next.ports);
      display('');
    },
    detach() {
      aborter?.abort();
      if (busy) {busy=false;onBusy(false);}
      reader=aborter=progress=results=null;
      if (demo) {
        updatePower(draft.power);
        $('rfAuto').checked=draft.autoGet;
        $('rfSync').checked=draft.sync;
        demo=false;
      }
      enabled=saved('rfid-enabled','true')!=='false';
      setPorts(readPorts());
      updateBaseband(DEFAULT_BASEBAND);
      display('');
    },
    simulate() {
      draft={power:powers(),autoGet:$('rfAuto').checked,sync:$('rfSync').checked};
      demo=true;
      const mock=demoRadio(selectedPorts(),onTag);
      mock.running=enabled;
      this.attach(mock);
    },
    demoTick(tags) {
      if(!demo || !reader?.running) return;
      const antenna=progress?.port??reader.ports[0];
      for (const epc of tags) (reader.sink || onTag)({epc,antenna});
    },
    online:()=>enabled&&!!reader?.running&&!busy,
    sync(){if(stateKey!==key() || progress) refresh();},
    refresh
  };
}
