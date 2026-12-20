import {manualBalances,receiveManual,changeManual} from './manual-stock.js';
import {setupReceipts,prepareSource,massLabel} from './receipt-view.js';
import {masterbatchSamples,materialFields,issueFields,reconcile,net} from './materials.js';
import {TagSession,containerDirectory,holdReading,nextAction,weighGate} from './station.js';
import {describeDifference,renderReport,appendBox,appendCycle,appendStock,boxStatus,describeReturn,describeWeight,matchesRecord,renderTags,resultLabel,resultText} from './material-view.js';
import {mountTests} from './test-panel.js';
let tests;
import {renderMetrics,readMetrics} from './cal-metrics.js';
import {initPreferences, tr, locale, isEnglish, itemCount} from './i18n.js';
import {renderStockComposition} from './stock-chart.js';
import {CAL,calBusyState,calibrationStep,calibrationErrors,referenceDG} from './calibration.js';
import {F103Device} from './device.js';
import {TareRequest,supportsTare,TARE_COMMAND} from './tare.js';
import {WeighSession,indicatedGrams,scaleIndicator,formatReferenceWeight,csv,SCALE_TTL,inventoryIndex} from './core.js';
import {warehouseKey,readWarehouse,stockIndex,removeContainer,registerContainer,addStock,dispatchStock,transactWarehouse} from './warehouse.js';
import {radioControls} from './radio-panel.js';
const $=id=>document.getElementById(id),model=new WeighSession();
let mode='real',scale=null,rfid=null,scalePort=null,rfidPort=null,busyScale=false,busyRFID=false,received=0,trace=[],logs=[],records=[],storageBroken=false;
let sim=null,demoTarget=0,demoWeight=0,demoSample=0,demoTicks=0,demoStable=false,demoTags=[],demoPaused=false;
let ledger={version:2,revision:0,records:[],shipments:[]},stock=new Map(),pendingDispatch=null,shownReceipt=null,saving=false;
let pendingEntry=null,storedEPCs=new Map(),directory=new Map(),lastCount=-1;
const session=new TagSession(),recentRFID=session.recent;
const actions={register:'Đăng ký hộp',receive:'Nhập kho',issue:'Cấp phát hộp',return:'Hoàn trả và đối soát',legacy:'Xuất bản ghi cũ'};
const demoEpcs=['AABBCCDD0000000000000001','AABBCCDD0000000000000002'];
const tareRequest=new TareRequest();let latestScale=null,latestScaleAt=-Infinity,demoZero=0,demoTareUntil=0,demoTareSeq=0;
let calibration=null,calAt=-Infinity,calPending=false,calMessage='',demoCalTimer=null;
const now=()=>performance.now(),fmt=n=>n.toLocaleString(locale(),{minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
function setText(id,value){if($(id).textContent!==value)$(id).textContent=value;}
let currentNotice = '', lastBackup = null, clearAtNextLoad=false;
const messageText = value => typeof value === 'function' ? value() : tr(value);
function notice(s,type='',temporary=false){clearAtNextLoad=temporary;currentNotice=s;$('notice').textContent=messageText(s);$('notice').className='notice '+type;}
function log(message){
 logs.unshift({at:new Date(),message});
 logs.length=Math.min(logs.length,35);
 renderLog();
}
function renderLog(){
 $('log').textContent=logs.length?logs.map(entry=>entry.at.toLocaleTimeString(locale())+' / '+messageText(entry.message)).join('\n'):tr('Sẵn sàng.');
}
function key(){return warehouseKey(mode);}
let lots=[],allLots=[];
function acceptLedger(value){allLots=manualBalances(value,mode,true);lots=allLots.filter(r=>r.remainingG>0);ledger=value;records=ledger.records;storedEPCs=inventoryIndex(records,mode);stock=stockIndex(ledger,mode);directory=containerDirectory(ledger,storedEPCs,stock);lastCount=-1;renderHistory();renderShipments();renderStock();}
function loadRecords(){storageBroken=false;try{acceptLedger(readWarehouse(localStorage,mode));}catch(error){storageBroken=true;lots=[];allLots=[];records=[];directory=new Map();lastCount=-1;storedEPCs=new Map();stock=new Map();ledger={version:2,revision:0,records:[],shipments:[]};renderHistory();renderShipments();renderStock();notice(()=>tr('Không đọc được dữ liệu kho. Nhập/xuất đã khóa để bảo vệ lịch sử.'),'error');log(error.message);}}
function recordStatus(r){const latest=storedEPCs.get(r.epc);if(r.result?.remainingG===0)return tr('Đã dùng hết');if(ledger.shipments.some(b=>b.items.some(i=>i.id===r.id)))return tr('Đã xuất');return latest?.id===r.id?tr('Trong kho'):tr('Bản ghi cũ');}
function renderHistory(){const query=$('search').value.trim().toUpperCase();const shown=records.map((r,i)=>({...r,index:records.length-i})).filter(r=>[r.epc,r.batch,r.productName,r.boxName,r.result?.order,r.materialCode,r.colorCode].some(v=>String(v??'').toUpperCase().includes(query)));const body=$('records');body.replaceChildren();for(const r of shown.slice(0,200)){const row=document.createElement('tr');const cells=[r.productName||'—',fmt(r.weight),new Date(r.time).toLocaleString(locale()),r.epc,r.batch||'—',recordStatus(r),r.tareG??'—',r.materialCode||'—',r.mode==='demo'?tr('Mô phỏng'):tr('Thiết bị thật'),r.index];cells.forEach((s,i)=>{const td=document.createElement('td');td.textContent=s;if(i===3)td.className='epc-cell';if(i===1)td.className='number';if(i===8)td.className='row-source';row.append(td);});body.append(row);} $('recordCount').textContent=records.length;$('emptyHistory').hidden=shown.length>0;$('emptyHistory').querySelector('p').textContent=records.length?tr('Không có EPC, tên sản phẩm hoặc số lô phù hợp'):tr('Chưa có bản ghi');$('export').disabled=records.length===0;$('totalWeight').textContent=tr('Lượt cân đã lưu')+' '+records.length;$('storageInfo').textContent=(mode==='demo'?tr('Lịch sử mô phỏng riêng'):tr('Lưu cục bộ trên trình duyệt'))+(shown.length>200?tr(' / 200 dòng gần nhất, CSV có đầy đủ'):'');}
function observeRFID(value,antenna){
  const t=now(),epc=session.observe(value,t,antenna);
  if(!epc)return;
  if(!session.counting)model.tag(epc,t,antenna);
  tests?.tag(epc,antenna);
}
function renderInventory(){
  if(!session.counting)return;
  const status=session.paused?'Đã tạm dừng':!radio.enabled()?'Anten đã tắt':
    rfidOnline()?'Đang quét thẻ':'Chưa kết nối đầu đọc RFID';
  setText('scanStatus',tr(status));
  setText('pauseScan',tr(session.paused?'Tiếp tục':'Tạm dừng'));
  if(lastCount!==session.inventory.size){
    renderTags(session.inventory,directory,storageBroken);
    lastCount=session.inventory.size;
  }
}
$('pauseScan').onclick=()=>{
  session.paused=!session.paused;
  renderInventory();
};
$('restartScan').onclick=()=>{
  if(!session.counting)return;
  session.reset(true);lastCount=-1;renderInventory();
};

function gate(pending=null,current=ledger){
  const msg=storageBroken?'Không thể lưu: lỗi bộ nhớ trình duyệt':
    tests?.active?'Đang kiểm thử':calBusy()||calPending?'Đang hiệu chuẩn / chưa thể nhập hoặc xuất hàng':
    tareRequest.pending?'Đang trừ bì · để cân trống':busyRFID||busyScale?'Đang kết nối thiết bị':
    !radio.enabled()?'Anten đã tắt':'';
  if(msg)return {ok:false,tone:'warn',reason:msg};
  return weighGate(model,session,now(),rfidOnline(),pending,mode,current.revision);
}

function transactionProblem(action,info,reading){
  if(!reading.ok)return reading.reason;
  if(action==='receive' && reading.weight<=info.box.tareG)return 'Hộp nhập mới cần có vật tư.';
  if(action==='issue' && reading.weight<=info.item.tareG)return 'Cân lại đúng hộp có vật tư trước khi cấp phát.';
  if(action==='return'){
    try{reconcile(info.bill,{...reading,mode});}catch(error){return error.message;}
  }
  return '';
}

function renderWeighing(t,s,fresh){
  const visible=rfidOnline()?session.visible(t):[];
  const active=model.active;
  const epcs=active?[...model.tags.keys()]:visible;
  const epc=epcs.length===1?epcs[0]:null;
  const seen=epc && visible.includes(epc);
  const info=seen?directory.get(epc):null;
  const item=info?.item??info?.bill?.items[0];
  const label=[info?.box?.boxName,item?.productName,info?boxStatus(info):''].filter(Boolean).join(' · ');
  const action=nextAction(info);
  const problem=transactionProblem(action,info,s);
  const tareG=item?.tareG??info?.box?.tareG;
  const measured=s.ok?s.weight:
    model.saved && fresh && seen && visible.length===1 && model.scale.valid && model.scale.stable?
      indicatedGrams(model.scale):null;
  const showWeights=tareG!=null && measured>0;
  $('scaleSpec').hidden=showWeights;
  $('liveNet').hidden=!showWeights;
  setText('weightTitle',tr(showWeights?'Cả hộp':'Khối lượng'));
  if(showWeights){
    setText('liveTare',fmt(tareG)+' g');
    setText('liveNetWeight',measured<tareG?'—':fmt(measured-tareG)+' g');
  }
  setText('epc',epc || (epcs.length>1?epcs.length+tr(' thẻ trong vùng đọc'):tr(!radio.enabled()?'Chỉ cân qua USB':'Chờ đọc thẻ')));
  const names=epcs.slice(0,3).map(key=>directory.get(key)?.box?.boxName||key);
  const details=epcs.length>1?names.join(' / '):!epc?tr('Đặt thẻ gần anten'):!seen?tr('Không còn thấy thẻ.'):
    label||tr('Chưa đăng ký');
  setText('tagInfo',details);
  $('tagInfo').title=item?[item.materialCode,item.colorCode,item.batch].filter(Boolean).join(' · '):'';
  const ready=s.ok && !problem;
  const message=problem || (action==='register'?'Đặt hộp rỗng có nắp và thẻ để đăng ký bì.':
    action==='return'?info.bill.issue.order:s.reason);
  setText('gate',ready&&action==='return'?message:tr(message));
  $('gate').className='gate '+(s.ok&&problem?'warn':s.tone);
  $('gate').hidden=!fresh&&!storageBroken&&!calBusy()&&!session.counting;
  setText('save',tr(ready?actions[action]:epcs.length>1?'Khóa giao dịch':model.saved?'Đã lưu':'Chờ cân và RFID'));
  $('save').disabled=!ready||!!pendingEntry||!!pendingDispatch||saving;
  $('save').classList.toggle('icon-plus',ready&&(action==='receive'||action==='register'));
}

function renderTransaction(){
  const pending=pendingEntry??pendingDispatch;
  if(!pending)return;
  const entry=!!pendingEntry,check=gate(pending);
  const message=$(entry?'entryGate':'dispatchGate');
  setText(message.id,tr(check.ok?'Giữ nguyên hộp trên cân đến khi lưu xong.':check.reason));
  message.classList.toggle('entry-error',!check.ok);
  $(entry?'confirmEntry':'confirmDispatch').disabled=saving||!check.ok;
  $(entry?'cancelEntry':'cancelDispatch').disabled=saving;
}
window.addEventListener('storage',e=>{if(e.key===key()||e.key==='rfid-scale-records-v1-'+mode||e.key===null){loadRecords();render();}});
let metricSampleAt=-Infinity;
function ingest(x){
  const t=now();
  if(x.sample!==latestScale?.sample || t-latestScaleAt>SCALE_TTL)metricSampleAt=t;
  if(x.cal_revision!==undefined && latestScale?.cal_revision!==undefined && x.cal_revision!==latestScale.cal_revision){
    model.reset();recentRFID.clear();trace=[];
  }
  latestScale=x;
  latestScaleAt=t;
  const wasPending=tareRequest.pending;
  tareRequest.observe(x,t);
  if(wasPending&&!tareRequest.pending){
    model.reset();
    notice(tareRequest.message,tareRequest.result==='success'?'success':'error');
  }
  const active=model.active;
  model.ingest(tareRequest.pending?{...x,valid:0,stable:0}:x,t);
  if(!active && model.active && clearAtNextLoad)notice('');
  const pending=pendingEntry??pendingDispatch;
  if(pending&&(!model.active||x.weight_g<model.threshold))pending.removed=true;
  tests?.sample(x);
  received++;
  if(x.valid&&x.weight_g!==null){
    trace.push(x.weight_g);
    if(trace.length>90)trace.shift();
  }
  render();
}
function radioBlocked() {
 if(tests?.active)return true;
 return busyScale || calBusy() || calPending || tareRequest.pending || saving ||
   !!pendingEntry || !!pendingDispatch || $('receiptDialog').open;
}
const radio=radioControls({
 blocked:radioBlocked,log,
 onSwitch:message=>notice(message,'success'),
 onTag:tag=>observeRFID(tag.epc,tag.antenna),
 onBusy:busy=>{
   busyRFID=busy;
   recentRFID.clear();
   model.reset();
   render();
 }
});
function rfidOnline(){return radio.online();}
function render(){const t=now();const wasPending=tareRequest.pending;tareRequest.tick(t);if(wasPending&&!tareRequest.pending){model.reset();notice(tareRequest.message,'error');}
 const tareFresh=t-latestScaleAt<=SCALE_TTL;
 $('tare').disabled=session.counting||model.active||busyRFID||calBusy()||calPending||tareRequest.pending||busyScale||!!pendingEntry||!!pendingDispatch||saving||$('receiptDialog').open||!tareFresh||(mode==='real'&&(!scale||!supportsTare(latestScale)));
 setText('demoShake',tr(demoStable?'Rung cân':'Ổn định lại'));
 setText('demoDrop',demoPaused?tr('Tiếp tục'):tr('Mất dữ liệu'));
 $('tare').textContent=tareRequest.pending?tr('Đang trừ bì…'):tr('Lấy điểm 0');
 setText('tareStatus',tr(tareRequest.message)||(mode==='real'&&scale&&tareFresh&&!supportsTare(latestScale)?tr('Cần nạp firmware hỗ trợ trừ bì từ app.'):''));renderInventory();const s=gate(),x=model.scale,fresh=x&&t-model.at<=SCALE_TTL&&t-model.advancedAt<=SCALE_TTL;const weight=fresh&&x.valid&&x.weight_g!==null?x.weight_g:null;
 const indicator=scaleIndicator(fresh?x:null,locale());
 setText('weight',indicator.text);
 $('weightUnit').hidden=!indicator.unit;
 $('weight').classList.toggle('oled-alert',!indicator.unit&&indicator.text!=='...');
 $('weightState').textContent=weight===null?tr('Chưa kết nối'):s.ok?tr('Đã ổn định'):x.stable?tr('Ổn định'):tr('Đang cân');$('weightState').hidden=weight===null;$('weightState').className='weight-state '+(s.ok?'good':'');
 $('liveStatus').textContent=mode==='demo'?tr('Mô phỏng'):indicator.mirror?'OLED · R2':fresh?tr('Trực tiếp'):tr('Ngoại tuyến');$('liveStatus').classList.toggle('online',!!fresh);$('lastUpdate').textContent=fresh?tr('Cập nhật ')+Math.round(t-model.at)+tr(' ms trước'):tr('Không có dữ liệu mới');$('sampleInfo').textContent=received.toLocaleString(locale())+(isEnglish()&&received===1?' message':tr(' bản tin'));
 renderWeighing(t,s,fresh);
 renderDispatch(s);
 $('tagInfo').hidden=!rfidOnline();$('scaleDot').className='connection-state '+(fresh?'on':'');$('scaleDot').textContent=fresh?tr('Đang nhận dữ liệu'):tr('Chưa có dữ liệu');$('rfidDot').className='connection-state '+(rfidOnline()?'on':'');$('rfidDot').textContent=busyRFID?tr('Đang cấu hình RFID…'):rfidOnline()?tr('Đang quét thẻ'):!radio.enabled()&&(scale?.ready||mode==='demo')?tr('Anten đã tắt'):scale?.ready&&!busyScale?tr('RFID đã dừng'):tr('Chưa kết nối');$('scaleConnect').disabled=busyScale||busyRFID||mode==='demo';$('rfidConnect').disabled=busyRFID||mode==='demo';$('demoToggle').disabled=calBusy()||calPending||tareRequest.pending||busyScale||busyRFID||!!pendingEntry||!!pendingDispatch||saving||$('receiptDialog').open;$('scaleConnect').textContent=busyScale?tr('Đang mở…'):scale?tr('Ngắt kết nối'):tr('Kết nối');$('scaleConnect').setAttribute('aria-busy',String(busyScale));$('rfidConnect').textContent=busyRFID?tr('Đang mở…'):rfid?tr('Ngắt kết nối'):tr('Kết nối RFID');radio.sync();
 const visibleTrace=fresh&&weight!==null&&trace.length>1;
 $('traceEmpty').hidden=visibleTrace;
 $('signalStatus').textContent=visibleTrace?tr('Đang cập nhật'):fresh?(weight===null?tr('Chờ số đo hợp lệ'):tr('Đang lấy mẫu')):tr('Chờ dữ liệu');
 if(visibleTrace){let low=Math.min(...trace),high=Math.max(...trace);if(high-low<10){low-=5;high+=5;}$('plot').setAttribute('points',trace.map((v,i)=>`${i*650/(trace.length-1)},${56-(v-low)/(high-low)*48}`).join(' '));$('traceChart').setAttribute('aria-label',isEnglish()?`Last ${trace.length} readings. Current weight ${weight.toLocaleString(locale(),{maximumFractionDigits:1})} g. Range ${low.toLocaleString(locale(),{maximumFractionDigits:1})} to ${high.toLocaleString(locale(),{maximumFractionDigits:1})} g.`:`Biểu đồ ${trace.length} mẫu cân gần nhất. Hiện tại ${weight.toLocaleString(locale(),{maximumFractionDigits:1})} g. Thang đo từ ${low.toLocaleString(locale(),{maximumFractionDigits:1})} đến ${high.toLocaleString(locale(),{maximumFractionDigits:1})} g.`);$('traceHigh').textContent=high.toLocaleString(locale(),{maximumFractionDigits:1});$('traceLow').textContent=low.toLocaleString(locale(),{maximumFractionDigits:1});}else{$('traceChart').setAttribute('aria-label',tr('Biểu đồ cân: chưa có dữ liệu hợp lệ.'));$('plot').setAttribute('points','');$('traceHigh').textContent='…';$('traceLow').textContent='…';}

 renderCalibration();
 renderTransaction();
 if(tests?.active)for(const id of ['tare','save','dispatch','demoToggle','scaleConnect','rfidConnect','calBegin','calConfirm','calSave','calCancel'])$(id).disabled=true;
 $('clock').textContent=new Date().toLocaleString(locale(),{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
}
function supported(){if(!window.isSecureContext||!navigator.serial){notice(()=>tr('Kết nối USB cần Chrome hoặc Edge trên Windows và địa chỉ http://127.0.0.1:8766. Bạn vẫn có thể thử mô phỏng.'),'error');return false;}return true;}
function connectionError(e,device){const message=()=>e.name==='NotFoundError'?tr('Bạn chưa chọn cổng kết nối.'):tr(device)+': '+tr(e.message)+'. '+tr('Đóng chương trình khác đang giữ cổng, kiểm tra nguồn và dây USB.');notice(message,'error');log(message);}
async function closeScale(){
 tests?.disconnect();
 if(tareRequest.pending)tareRequest.fail('Đã ngắt cân trước khi xác nhận trừ bì.');
 const device=scale;calibration=null;calAt=-Infinity;scale=rfid=null;scalePort=rfidPort=null;latestScale=null;latestScaleAt=-Infinity;session.reset(session.counting);lastCount=-1;model.reset();
 radio.detach();if(device)await device.close();$('scaleInfo').textContent='STM32F103C8T6 / USB-C';render();
}
$('scaleConnect').addEventListener('click',()=>toggleScaleConnection());
async function toggleScaleConnection(knownPort){
 if(busyRFID||busyScale)return;if(scale){busyScale=true;render();try{await closeScale();}finally{busyScale=false;render();}return;}if(!supported())return;
 busyScale=true;render();let device;
 try{
  const settings=radio.options();
  const port=knownPort??await navigator.serial.requestPort({filters:[{usbVendorId:0x0483,usbProductId:0x5740}]});
  model.reset();received=0;trace=[];
  device=new F103Device(port,ingest,tag=>{if(!busyRFID&&scale===device)observeRFID(tag.epc,tag.antenna);},log,e=>{if(scale===device){void closeScale();connectionError(e,'USB-C bị ngắt');}},receiveCalibration);
  scale=device;scalePort=port;await device.open(radio.ports(),settings);if(scale!==device)return;radio.attach(device.reader);rfid=device;rfidPort=port;
  $('scaleInfo').textContent=tr('USB-C đang kết nối');
  notice(()=>!document.querySelector('[data-view="test"]').hidden?tr('Đã kết nối USB-C. Làm theo hướng dẫn kiểm thử bên dưới.'):!radio.enabled()?tr('Chỉ cân qua USB'):tr('Đã kết nối cân và RFID. Để cân trống 1 giây, sau đó đặt một vật có thẻ.'),'success',true);log(radio.enabled()?'Đã xác nhận giao thức F103 v1, cân và RFID trên một USB-C.':'Chỉ cân qua USB');
 }catch(e){
   if(device && scale===device && device.ready && !device.reader.running) {
     radio.attach(device.reader);
     // Keep the independent scale and app calibration available if RF setup fails.
     $('scaleInfo').textContent=tr('USB-C đang kết nối');
     const reason=()=>tr('Đã kết nối cân. RFID đã dừng. ')+tr(e.message);
     notice(reason,'error');
     log(reason);
   } else {
     await closeScale();
     connectionError(e,'Chưa kết nối được board');
   }
 }finally{busyScale=false;render();}
}
function startAction(dispatchOnly=false){
  if(saving||pendingEntry||pendingDispatch)return;
  const reading=gate();
  if(!reading.ok){render();return;}
  const info=directory.get(reading.epc);
  const action=nextAction(info);
  if(transactionProblem(action,info,reading)){render();return;}
  const pending={...holdReading(model,reading,mode,ledger.revision),info,action};
  if(action==='issue'||action==='legacy'){openDispatch(pending);return;}
  if(dispatchOnly)return;
  if(action!=='register' && records.length>=5000){
    notice('Đã đạt 5.000 bản ghi. Xuất CSV trước khi tiếp tục.','error');return;
  }
  pendingEntry=pending;
  const register=action==='register',returning=action==='return';
  $('entryForm').reset();
  setText('entryError','');
  setText('entryTitle',tr(actions[action]));
  setText('confirmEntry',tr(returning?'Xác nhận hoàn trả':actions[action]));
  $('boxFields').disabled=$('boxFields').hidden=!register;
  $('materialFields').disabled=$('materialFields').hidden=action!=='receive';
  $('returnSummary').hidden=!returning;
  $('returnSummary').replaceChildren();
  describeWeight($('entrySnapshot'),reading,info?.bill?.items[0]??info?.box,register);
  if(register){
    const n=ledger.containers?.length??0;
    const suffix=mode==='demo' && demoEpcs.includes(reading.epc)?
      (reading.epc===demoEpcs[0]?'A':'B'):n<26?String.fromCharCode(65+n):String(n+1);
    $('boxName').value=tr('Hộp')+' '+suffix;
  }else if(returning){
    describeReturn($('returnSummary'),reconcile(info.bill,{...reading,mode}));
  }else if(info.last?.containerId===info.box.id){
    for(const field of ['productName','materialCode','colorCode'])$(field).value=info.last[field];
  }else if(mode==='demo' && demoEpcs.includes(reading.epc)){
    fillMaterial(reading.epc===demoEpcs[0]);
  }
  if(action==='receive')prepareSource(lots,reading.weight-info.box.tareG);
  render();
  $('entryDialog').showModal();
  $(register?'boxName':returning?'confirmEntry':lots.length?'lotSource':'productName').focus();
  if(register)$('boxName').select();
}
$('save').onclick=()=>startAction();
$('dispatch').onclick=()=>startAction(true);

function fillMaterial(green){
  const sample=masterbatchSamples[green?0:1];
  for(const field of ['productName','materialCode','colorCode','batch'])$(field).value=sample[field];
}
$('fillGreen').onclick=()=>fillMaterial(true);
$('fillRed').onclick=()=>fillMaterial(false);

// Recheck after waiting for other tabs. Never authorize a write from the frozen preview alone.
async function commitWeighing(pending,change){
  const check=gate(pending);
  if(!check.ok)throw Error(check.reason);
  saving=true;
  renderTransaction();
  const next=await transactWarehouse(localStorage,navigator.locks,pending.mode,current=>{
    const live=gate(pending,current);
    if(!live.ok)throw Error(live.reason);
    return change(current,live);
  });
  model.saved=true;
  acceptLedger(next);
  return next;
}

function cancelEntry(){
  if(saving)return;
  pendingEntry=null;
  $('entryDialog').close();
  render();
}
$('cancelEntry').onclick=cancelEntry;
$('entryDialog').addEventListener('cancel',e=>{e.preventDefault();cancelEntry();});
$('entryForm').addEventListener('submit',async e=>{
  e.preventDefault();
  if(!pendingEntry||saving)return;
  const pending=pendingEntry,{action,info}=pending;
  let record;
  try{
    await commitWeighing(pending,(current,live)=>{
      const {epc,weight,usbWeight,weightSource}=live;
      const base={id:crypto.randomUUID(),time:new Date().toISOString(),mode,epc,usbWeight,weightSource};
      if(action==='register'){
        record={...base,boxName:$('boxName').value.trim(),tareG:weight};
        return registerContainer(current,record);
      }
      if(action==='return'){
        const fields=materialFields(info.bill.items[0],weight);
        record={...base,...fields,weight,result:reconcile(info.bill,{...live,mode})};
      }else{
        const box=info.box;
        const fields=materialFields({
          containerId:box.id,boxName:box.boxName,tareG:box.tareG,
          productName:$('productName').value,materialCode:$('materialCode').value,
          batch:$('batch').value,colorCode:$('colorCode').value
        },weight);
        record={...base,...fields,weight};
        if($('lotSource').value)record.manualId=$('lotSource').value;
      }
      return addStock(current,record);
    });
    pendingEntry=null;
    $('entryDialog').close();
    const balance=stockBalance();
    if(record.result){
      const result=record.result;
      showReturn(record);
      notice(()=>[result.order,resultLabel(result),resultText(result),tr('Còn lại')+' '+fmt(result.remainingG)+' g',tr('Tồn hiện tại')+' '+massLabel(balance)].join(' · '),
        result.varianceG>0?'error':'success',true);
    }else if(action==='register'){
      notice(()=>record.boxName+' · '+tr('Đã lưu bì')+' '+fmt(record.tareG)+' g. '+tr('Nhấc hộp ra, đợi về 0 rồi đặt lại hộp có vật tư.'),'success',true);
    }else{
      notice(()=>tr(record.manualId?'Chuyển vào hộp':'Đã nhập kho')+' · '+record.productName+' · '+tr('Tịnh')+' '+fmt(net(record))+' g · '+tr('Tồn hiện tại')+' '+massLabel(balance),'success',true);
    }
  }catch(error){
    setText('entryError',tr('Chưa lưu: ')+tr(error.message));
    log(error.message);
  }finally{saving=false;render();}
});
window.addEventListener('beforeunload',e=>{if(pendingEntry||pendingDispatch||saving){e.preventDefault();e.returnValue='';}});
$('search').addEventListener('input',renderHistory);
$('export').addEventListener('click',()=>{const blob=new Blob([csv(records,tr,true)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='can-rfid-'+mode+'-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
function simulate(){if(demoPaused)return;if(!calibration)receiveCalibration({state:0,error:0,saved:0,reference_dg:10000,factor_milli:-243080,candidate_milli:0,progress:0,revision:0,request:0,result:0,buttons:0});calAt=now();demoTicks++;const delta=demoTarget-demoWeight;demoWeight+=delta*.34;if(Math.abs(delta)<.5)demoWeight=demoTarget;const shake=!demoStable&&demoTarget>0?Math.sin(demoTicks)*8:0;const taring=now()<demoTareUntil;if(demoTareUntil&&!taring){demoZero=demoWeight;demoTareUntil=0;}ingest({weight_g:taring?null:demoWeight+shake-demoZero,cal_supported:1,cal_state:calibration?.state??0,cal_revision:calibration?.revision??0,stable:!taring&&Math.abs(delta)<1&&demoStable?1:0,valid:taring||calBusy()?0:1,tare_done:taring?0:1,status:0,sample:++demoSample,ms:demoTicks*100,tare_supported:1,tare_seq:demoTareSeq});radio.demoTick(demoTags);render();}
$('demoToggle').addEventListener('click',async()=>{if(saving||pendingEntry||pendingDispatch||tests?.active)return;session.reset();lastCount=-1;if(mode==='real'){await closeScale();mode='demo';radio.simulate();model.reset();received=0;trace=[];demoTarget=demoWeight=demoSample=demoTicks=demoZero=demoTareSeq=demoTareUntil=0;tareRequest.message='';latestScale=null;demoTags=[];demoStable=true;demoPaused=false;sim=setInterval(simulate,100);$('demoToggle').textContent=tr('Quay về thiết bị thật');notice(()=>tr('Đang mô phỏng. Chọn A rỗng hoặc B rỗng để đăng ký hộp.'),'',true);}else{clearInterval(sim);sim=null;radio.detach();recentRFID.clear();mode='real';tareRequest.message='';latestScale=null;latestScaleAt=-Infinity;model.reset();trace=[];received=0;$('demoToggle').textContent=tr('Thử mô phỏng');notice(()=>tr('Đã về chế độ thiết bị thật. Bấm Kết nối USB-C để dùng board.'));}calibration=null;calAt=-Infinity;calMessage='';clearTimeout(demoCalTimer);demoCalTimer=null;$('demoPanel').hidden=mode!=='demo';$('modeBadge').textContent=mode==='demo'?tr('Mô phỏng'):tr('Thiết bị thật');$('modeBadge').hidden=mode!=='demo';$('modeBadge').className='badge '+(mode==='demo'?'demo':'');loadRecords();render();});
function demoSet(weight,epcs=[]){
  demoTarget=weight;demoTags=epcs;demoStable=true;demoPaused=false;
}
function demoBox(index,empty=false,returning=false){
  const epc=demoEpcs[index];
  const info=directory.get(epc);
  const tare=info?.box?.tareG??(index?180:150);
  const gross=info?.item?.weight??info?.bill?.issue.grossG??(index?1180:1350);
  demoSet(empty?tare:returning?Math.max(tare,gross-330):gross,[epc]);
}
$('demoAEmpty').onclick=()=>demoBox(0,true);
$('demoBEmpty').onclick=()=>demoBox(1,true);
$('demoLoad').onclick=()=>demoBox(0);
$('demoBLoad').onclick=()=>demoBox(1);
$('demoReturn').onclick=()=>demoBox(0,false,true);
$('demoEmpty').onclick=()=>demoSet(0);
$('demoShake').onclick=()=>{demoStable=!demoStable;};
$('demoConflict').onclick=()=>demoSet(demoTarget,demoEpcs);
$('demoDrop').onclick=()=>{demoPaused=!demoPaused;const paused=demoPaused;notice(()=>paused?tr('Đã tạm dừng bản tin mô phỏng. Sau 500 ms app khóa lưu.'):tr('Đã tiếp tục bản tin mô phỏng.'));};

function renderDispatch(reading){
  const info=reading.ok?directory.get(reading.epc):null;
  const item=info?.item;
  const rows=[...stock.values()];
  const total=massLabel(stockBalance());
  setText('stockSummary',tr('Trong kho: ')+itemCount(stock.size,true)+' / '+total+(rows.some(r=>net(r)===null)?' ('+tr('Chỉ tính hộp có bì')+')':''));
  const problem=transactionProblem(nextAction(info),info,reading);
  setText('dispatchState',problem?tr(problem):item?[item.boxName,item.productName,item.epc].filter(Boolean).join(' · '):
    tr(info?.bill?'Hộp đang được cấp phát. Mở Cân điện tử để hoàn trả.':'Đặt một hộp đã nhập lên cân.'));
  setText('dispatch',tr(item && !item.tareG?actions.legacy:actions.issue));
  $('dispatch').disabled=!!problem||!item||saving||!!pendingEntry||!!pendingDispatch;
}

function addDetail(parent,label,value){
  const span=document.createElement('span'),strong=document.createElement('strong');
  span.textContent=label;strong.textContent=value??'—';parent.append(span,strong);
}

function openDispatch(pending){
  const {action,reading,info:{item}}=pending;
  pendingDispatch=pending;
  const legacy=action==='legacy';
  $('dispatchForm').reset();
  $('dispatchOptions').open=false;
  $('jobFields').hidden=legacy;
  $('workOrder').disabled=$('targetG').disabled=legacy;
  setText('dispatchTitle',tr(legacy?actions.legacy:'Cấp phát vật tư'));
  setText('confirmDispatch',tr(legacy?'Xác nhận xuất kho':'Xác nhận cấp phát'));
  setText('dispatchError','');
  describeWeight($('dispatchItem'),reading,item);
  describeDifference(item,reading.weight);
  if(mode==='demo' && !legacy){
    $('workOrder').value='LSX-'+String(ledger.shipments.length+1).padStart(3,'0');
    $('targetG').value='300';
  }
  render();
  $('dispatchDialog').showModal();
  $(legacy?'confirmDispatch':'workOrder').focus();
}
function cancelDispatch(){
  if(saving)return;
  pendingDispatch=null;$('dispatchDialog').close();render();
}
$('cancelDispatch').onclick=cancelDispatch;
$('dispatchDialog').addEventListener('cancel',e=>{e.preventDefault();cancelDispatch();});
$('dispatchForm').addEventListener('submit',async e=>{
  e.preventDefault();
  if(!pendingDispatch||saving)return;
  if(!$('acceptDifference').reportValidity())return;
  const pending=pendingDispatch,item=pending.info.item;
  const autoPrint=$('autoPrint').checked,id=crypto.randomUUID();
  try{
    const next=await commitWeighing(pending,(current,live)=>{
      const time=new Date().toISOString();
      const bill={epc:item.epc,recordId:item.id,mode,id,
        number:'PX-'+time.replace(/\D/g,'').slice(0,14)+'-'+id.slice(0,6).toUpperCase(),
        time,recipient:$('recipient').value,note:$('dispatchNote').value};
      if(item.tareG){
        const target=$('targetG').valueAsNumber;
        if(!(target>0))throw Error('Định mức phải lớn hơn 0 g.');
        bill.issue=issueFields(item,live,$('workOrder').value,target);
      }
      return dispatchStock(current,bill);
    });
    const balance=stockBalance();
    const bill=next.shipments.find(b=>b.id===id);
    pendingDispatch=null;
    $('dispatchDialog').close();
    notice(()=>[tr(bill.issue?'Đã cấp phát':'Đã xuất'),item.productName||item.epc,bill.issue?.order??bill.number,
      bill.issue?fmt(bill.issue.grossG-item.tareG)+' g':'',tr('Tồn hiện tại')+' '+massLabel(balance)].filter(Boolean).join(' · '),'success',true);
    if(autoPrint){
      showReceipt(bill);
      requestAnimationFrame(()=>{try{window.print();}catch{notice('Phiếu đã lưu. Bấm In bill để mở lại hộp thoại in.','error');}});
    }
  }catch(error){
    setText('dispatchError',tr('Chưa xuất: ')+tr(error.message));log(error.message);
  }finally{saving=false;render();}
});
function renderShipments(){const body=$('shipments');body.replaceChildren();for(const bill of ledger.shipments){const row=document.createElement('tr');for(const value of [bill.number,new Date(bill.time).toLocaleString(locale()),bill.items.map(i=>(i.productName||tr('Chưa có tên'))+' / '+i.epc).join('; '),fmt(bill.issue?.grossG??bill.items.reduce((s,i)=>s+i.weight,0)),bill.issue?.order||'—']){const td=document.createElement('td');td.textContent=value;row.append(td);}const td=document.createElement('td'),button=document.createElement('button');button.type='button';button.className='button small secondary';button.textContent=tr('Xem / In lại');button.onclick=()=>showReceipt(bill);td.append(button);row.append(td);body.append(row);}$('shipmentCount').textContent=ledger.shipments.length;$('noShipments').hidden=ledger.shipments.length>0;}
function showReceipt(bill){shownReceipt=bill;const paper=$('receiptContent');paper.replaceChildren();const summary=document.createElement('div');summary.className='receipt-summary';addDetail(summary,tr('Số phiếu'),bill.number);addDetail(summary,tr('Thời gian xuất'),new Date(bill.time).toLocaleString(locale()));addDetail(summary,tr('Nguồn'),bill.mode==='demo'?tr('MÔ PHỎNG — KHÔNG PHẢI XUẤT HÀNG THẬT'):tr('Thiết bị thật'));addDetail(summary,tr('Người nhận'),bill.recipient);if(bill.issue)addDetail(summary,tr('Lệnh sản xuất'),bill.issue.order);paper.append(summary);for(const item of bill.items){const box=document.createElement('div');box.className='receipt-item';for(const [label,value] of [[tr('Vật tư'),item.productName],['EPC',item.epc],[tr('Tên hộp'),item.boxName],[tr('Mã vật tư'),item.materialCode],[tr('Mã màu'),item.colorCode],[tr('Số lô'),item.batch],[tr('Cả hộp (g)'),fmt(bill.issue?.grossG??item.weight)],[tr('Bì (g)'),item.tareG?fmt(item.tareG):'—'],[tr('Tịnh (g)'),bill.issue?fmt(bill.issue.grossG-item.tareG):'—'],[tr('Định mức (g)'),bill.issue?.targetG??'—']])addDetail(box,label,value);paper.append(box);}const total=document.createElement('p');total.className='receipt-total';total.textContent=tr('Tổng: ')+itemCount(bill.items.length,true)+' / '+fmt(bill.issue?.grossG??bill.items.reduce((s,i)=>s+i.weight,0))+' g';paper.append(total);if(bill.note){const note=document.createElement('p');note.textContent=tr('Ghi chú: ')+bill.note;paper.append(note);}const sign=document.createElement('p');sign.className='receipt-sign';sign.textContent=tr('Người giao                              Người nhận');paper.append(sign);if(!$('receiptDialog').open)$('receiptDialog').showModal();render();}
$('printReceipt').onclick=()=>{if(shownReceipt)window.print();};
$('closeReceipt').onclick=()=>{$('receiptDialog').close();shownReceipt=null;render();};
$('receiptDialog').addEventListener('close',()=>{shownReceipt=null;render();});

$('tare').onclick=async()=>{
 if($('tare').disabled)return;
 try{tareRequest.begin(latestScale,now());model.reset();recentRFID.clear();trace=[];render();
 if(mode==='demo'){demoTareSeq=(demoTareSeq+1)>>>0;demoTareUntil=now()+3000;}
 else await scale.write(TARE_COMMAND);
 }catch(error){tareRequest.fail('Không gửi được lệnh trừ bì: '+error.message);notice(tareRequest.message,'error');}render();
};
initPreferences(() => {
  lastCount=-1;
 $('modeBadge').textContent=mode==='demo'?tr('Mô phỏng'):tr('Thiết bị thật');
 $('demoToggle').textContent=mode==='demo'?tr('Quay về thiết bị thật'):tr('Thử mô phỏng');
 $('scaleInfo').textContent=scale?tr('USB-C đang kết nối'):tr('Board STM32F103C8T6 / USB-C');
 radio.refresh();
 $('notice').textContent=messageText(currentNotice);
 $('pageTitle').textContent=document.querySelector('[aria-current="page"]').dataset.title;
 renderSidebar();
 renderHistory();
 renderShipments();
 renderStock();
 renderLog();
 renderBackupInfo();
 render();
});
const lotActions=setupReceipts({revision:()=>ledger.revision,canOpen:canReceive,
  balance:stockBalance,weigh:openWeighedReceipt,save:saveManual});
loadRecords();render();setInterval(render,100);if(!navigator.serial)notice(()=>tr('Trình duyệt này chưa hỗ trợ Web Serial. Dùng Chrome/Edge để kết nối USB, hoặc thử chế độ mô phỏng.'));

import {makeBackup,parseBackup,warehouseSnapshot,restoreBackup} from './backup.js';
function downloadFile(content,name,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function showPage(name,focus=false){
 if(tests?.active&&name!=='test'){name='test';history.replaceState(null,'','#test');}
 const current=document.querySelector('[data-page][aria-current="page"]')?.dataset.page;
 if(current && (pendingEntry||pendingDispatch||saving||(name==='inventory'&&radioBlocked()))){
   history.replaceState(null,'','#'+current);
   return;
 }
 const buttons=[...document.querySelectorAll('[data-page]')];
 const selected=buttons.find(b=>b.dataset.page===name)||buttons[0];
 const counting=selected.dataset.page==='inventory';
 if(counting!==session.counting){
   // Never carry preview tags, a weighing turn or a combined load across modes.
   session.reset(counting);
   model.reset();
   trace=[];
   lastCount=-1;
   if(!storageBroken)notice('');
   render();
 }
 document.querySelectorAll('[data-view]').forEach(page=>page.hidden=page.dataset.view!==selected.dataset.page);
 for(const b of buttons){b.classList.toggle('active',b===selected);if(b===selected)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
 $('pageTitle').textContent=selected.dataset.title;$('pageDescription').textContent='';
 $('mainNav').classList.remove('menu-open');$('menuToggle').setAttribute('aria-expanded','false');
 $('notice').textContent=messageText(currentNotice);
 if(selected.dataset.page==='stock')renderStock();
 if(focus){$('pageTitle').focus({preventScroll:true});window.scrollTo(0,0);}
}
for(const button of document.querySelectorAll('[data-page]'))button.onclick=()=>{const next=button.dataset.page;if(location.hash.slice(1)!==next)location.hash=next;else showPage(next,true);};
const sidebarShell=document.querySelector('.app-shell'),sidebar=document.querySelector('.app-header');
let sidebarPinned=true,sidebarPointer=false,sidebarDismissed=false,sidebarKeyboard=false;
try{sidebarPinned=localStorage.getItem('rfid-sidebar-pinned')!=='false';}catch{}
function renderSidebar(){
 sidebarShell.dataset.sidebar=sidebarPinned?'pinned':'auto';
 const open=sidebarPinned||(!sidebarDismissed&&(sidebarPointer||(sidebarKeyboard&&sidebar.contains(document.activeElement))));
 sidebar.dataset.open=String(open);
 $('sidebarPin').setAttribute('aria-pressed',String(sidebarPinned));
 const label=sidebarPinned?tr('Tự thu gọn thanh bên'):tr('Ghim thanh bên');
 $('sidebarPin').setAttribute('aria-label',label);$('sidebarPin').title=label;
}
$('sidebarPin').onclick=()=>{
 sidebarPinned=!sidebarPinned;sidebarDismissed=!sidebarPinned;
 try{localStorage.setItem('rfid-sidebar-pinned',String(sidebarPinned));}catch{}
 renderSidebar();
};
document.addEventListener('keydown',e=>{if(e.key==='Tab')sidebarKeyboard=true;});
sidebar.addEventListener('pointerdown',()=>{sidebarKeyboard=false;});
sidebar.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){sidebarPointer=true;sidebarDismissed=false;renderSidebar();}});
sidebar.addEventListener('pointerleave',()=>{sidebarPointer=false;renderSidebar();});
sidebar.addEventListener('focusin',()=>{sidebarDismissed=false;renderSidebar();});
sidebar.addEventListener('focusout',()=>queueMicrotask(renderSidebar));
sidebar.addEventListener('keydown',e=>{if(e.key==='Escape'&&!sidebarPinned){sidebarDismissed=true;renderSidebar();$('pageTitle').focus({preventScroll:true});}});
renderSidebar();
$('menuToggle').onclick=()=>{const open=$('mainNav').classList.toggle('menu-open');$('menuToggle').setAttribute('aria-expanded',String(open));};
window.addEventListener('hashchange',()=>showPage(location.hash.slice(1),true));
document.querySelector('.skip-link').onclick=e=>{e.preventDefault();$('pageTitle').focus();};
document.querySelectorAll('.brand').forEach(link=>link.onclick=e=>{e.preventDefault();if(location.hash!=='#weigh')location.hash='weigh';else showPage('weigh',true);});
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{location.hash=b.dataset.go;});
showPage(location.hash.slice(1));
function showReturn(record){
  describeWeight($('savedResult'),record,record);
  describeReturn($('savedResult'),record.result,true);
  $('resultDialog').showModal();
}

async function deleteBox(box){
  const revision=ledger.revision;
  if(!window.confirm(tr('Xóa hộp')+' '+box.boxName+'?\nEPC '+box.epc+'\n'+tr('Lịch sử giao dịch vẫn được giữ lại.')))return;
  try{
    const next=await transactWarehouse(localStorage,navigator.locks,box.mode,current=>{
      if(mode!==box.mode||current.revision!==revision)throw Error('Dữ liệu kho đã thay đổi. Hủy và quét lại hộp.');
      return removeContainer(current,box.id);
    });
    if(mode===box.mode){acceptLedger(next);render();}
  }catch(error){window.alert(tr(error.message));}
}

function stockBalance(){
  return [...stock.values()].reduce((sum,r)=>sum+(net(r)??0),0)+lots.reduce((sum,r)=>sum+r.remainingG,0);
}

function canReceive(){
  return !storageBroken&&!saving&&!pendingEntry&&!pendingDispatch&&!session.counting;
}

async function saveManual(data,lot,revision){
  if(!canReceive())throw Error('Chưa thể nhập kho. Hãy hoàn tất thao tác đang mở.');
  const entry=lot??{...data,id:crypto.randomUUID(),time:new Date().toISOString(),mode};
  saving=true;
  try{
    const next=await transactWarehouse(localStorage,navigator.locks,mode,current=>{
      if(mode!==entry.mode||current.revision!==revision)throw Error('Dữ liệu kho đã thay đổi. Hãy kiểm tra lại phiếu nhập.');
      return lot?changeManual(current,mode,lot.id,data):receiveManual(current,entry,mode);
    });
    if(!lot)$('stockSearch').value='';
    acceptLedger(next);
    const balance=stockBalance();
    const label=!lot?'Đã nhập kho':data?'Đã sửa lô':'Đã xóa lô';
    const difference=data?data.massG-(lot?.massG??0):-lot.remainingG;
    notice(()=>[tr(label),data?.productName??entry.productName,
      difference?(difference>0?'+':'−')+massLabel(Math.abs(difference)):'',
      tr('Tồn hiện tại')+' '+massLabel(balance)].filter(Boolean).join(' · '),'success',true);
  }finally{saving=false;render();}
}

function openWeighedReceipt(){
  if(storageBroken||saving||pendingEntry||pendingDispatch)return;
  history.replaceState(null,'','#weigh');
  showPage('weigh',true);
  const reading=gate();
  if(reading.ok){
    const info=directory.get(reading.epc);
    if(nextAction(info)==='receive' && !transactionProblem('receive',info,reading)){
      startAction();
      return;
    }
  }
  notice(()=>tr('Đặt hộp đã đăng ký có vật tư lên cân. Nếu dùng thẻ mới, hãy đăng ký hộp rỗng trước.'),'',true);
};

function renderStock(){
  if(!$('stockRows'))return;
  const rows=[...stock.values()],q=$('stockSearch').value.trim().toLocaleLowerCase('vi-VN');
  const bulk=ledger.manualReceipts?.length?lots:[];
  const available=rows.map(r=>({...r,weight:net(r)})).concat(bulk.map(r=>({...r,weight:r.remainingG})));
  renderStockComposition(storageBroken?[]:available);
  $('cycles').replaceChildren();
  $('boxRows').replaceChildren();
  $('stockRows').replaceChildren();
  $('receiveStock').disabled=storageBroken;
  $('lotActions').hidden=true;
  for(const id of ['balanceRows','balanceTotal','movementRows'])$(id).replaceChildren();
  for(const id of ['receivedMass','issuedMass','usedMass'])$(id).textContent=storageBroken?'—':'0 g';
  for(const id of ['movementPages','balanceNote','adjustHead'])$(id).hidden=true;
  for(const id of ['noMovements','noBalance']){
    $(id).hidden=false;
    $(id).textContent=tr(storageBroken?'Không đọc được dữ liệu kho':'Chưa có giao dịch nhập kho.');
  }
  $('stockPieEmpty').querySelector('p').textContent=storageBroken?tr('Không đọc được dữ liệu kho'):tr('Chưa có hàng trong kho');
  $('stockEmpty').querySelector('small').textContent=storageBroken?tr('Vào Cài đặt để khôi phục bản sao lưu.'):
    tr('Đăng ký hộp rỗng rồi cân hộp có vật tư để nhập kho.');
  if(storageBroken){
    for(const id of ['stockCount','stockMass','expiringCount','expiredCount'])$(id).textContent='—';
    $('stockEmpty').hidden=false;
    $('stockEmpty').querySelector('p').textContent=tr('Không đọc được dữ liệu kho');
    $('stockCsv').disabled=true;
    $('noBoxes').hidden=$('noCycles').hidden=true;
    return;
  }
  if(records.length||ledger.manualReceipts?.length)renderReport(ledger,q);
  let over=0,issued=0;
  for(const r of records){
    if(r.result?.varianceG>0)over++;
    if(r.result && matchesRecord(r,q))appendCycle($('cycles'),r,showReturn);
  }
  for(const box of ledger.containers??[]){
    const info=directory.get(box.epc);
    if(matchesRecord(box,q)||info?.last&&matchesRecord(info.last,q))appendBox($('boxRows'),box,info,deleteBox);
  }
  for(const b of ledger.shipments){
    if(b.issue && directory.get(b.items[0].epc)?.bill?.id===b.id)issued++;
  }
  $('noCycles').hidden=!!$('cycles').children.length;
  $('noBoxes').hidden=!!$('boxRows').children.length;
  $('noCycles').textContent=tr(q?'Không có kết quả phù hợp':'Chưa có lượt hoàn trả.');
  $('noBoxes').textContent=tr(q?'Không có kết quả phù hợp':'Chưa đăng ký hộp nào.');
  $('stockCount').textContent=itemCount(rows.length,true);
  $('stockMass').textContent=available.length?massLabel(stockBalance()):'0 g';
  $('stockMassLabel').textContent=tr(rows.some(r=>net(r)===null)?'Chỉ tính hộp có bì':'Tồn hiện tại');
  $('expiringCount').textContent=issued?itemCount(issued,true):'';
  $('expiredCount').textContent=fmt(over);
  const filtered=rows.filter(r=>matchesRecord(r,q));
  const visibleLots=ledger.manualReceipts?.length?allLots.filter(r=>matchesRecord(r,q)):[];
  $('lotActions').hidden=!visibleLots.length;
  for(const r of filtered)appendStock($('stockRows'),r,net(r),visibleLots.length?null:undefined);
  for(const r of visibleLots)appendStock($('stockRows'),r,r.remainingG,lotActions);
  $('stockEmpty').hidden=filtered.length+visibleLots.length>0;
  $('stockEmpty').querySelector('p').textContent=available.length?tr('Không có hàng phù hợp'):tr('Kho chưa có hàng');
  $('stockCsv').disabled=!available.length;
}
$('stockSearch').oninput=renderStock;
$('stockCsv').onclick=()=>{if(storageBroken)return;downloadFile(csv([...stock.values(),...lots],tr,true),'ton-kho-'+mode+'.csv','text/csv;charset=utf-8');};
$('backup').onclick=()=>{if(storageBroken)return notice(()=>tr('Dữ liệu kho đang lỗi; chưa tạo được bản sao hợp lệ.'),'error');downloadFile(makeBackup(ledger,mode),'rfid-backup-'+mode+'-'+new Date().toISOString().slice(0,10)+'.json','application/json');lastBackup=new Date();renderBackupInfo();};
$('restore').onclick=()=>{$('restoreFile').value='';$('restoreFile').click();};
$('restoreFile').onchange=async()=>{
 const file=$('restoreFile').files[0];if(!file)return;
 if(file.size>20*1024*1024)return notice(()=>tr('Tệp vượt quá 20 MB.'),'error');
 if(pendingEntry||pendingDispatch||saving||tareRequest.pending)return notice(()=>tr('Hoàn tất hoặc hủy thao tác đang mở trước khi khôi phục.'),'error');
 const restoreMode=mode;
 try{const expected=warehouseSnapshot(localStorage,restoreMode),text=await file.text(),candidate=parseBackup(text,restoreMode);
 if(pendingEntry||pendingDispatch||saving||tareRequest.pending||calBusy()||calPending)throw Error(tr('Hoàn tất thao tác đang mở trước khi khôi phục.'));if(mode!==restoreMode)throw Error(tr('Chế độ đã thay đổi. Chọn lại tệp.'));
 if(!window.confirm(tr('Khôi phục ')+(candidate.containers?.length??0)+tr(' hộp, ')+(candidate.records.length+(candidate.manualReceipts?.length??0))+tr(' lượt nhập và ')+candidate.shipments.length+tr(' phiếu xuất từ ')+file.name+tr('? Dữ liệu ')+(mode==='demo'?tr('mô phỏng'):tr('thiết bị thật'))+tr(' hiện tại sẽ được thay thế. Hãy tải bản sao lưu trước khi tiếp tục.')))return;
 saving=true;render();const result=await restoreBackup(localStorage,navigator.locks,restoreMode,text,expected);loadRecords();model.reset();notice(()=>tr('Đã khôi phục kho và phiếu xuất.')+(result.recoveryKey?tr(' Đã giữ bản dữ liệu lỗi trên máy.'):'')+tr(' Để cân trống trước lượt tiếp theo.'),'success');
 }catch(e){notice(()=>tr('Chưa khôi phục: ')+tr(e.message),'error');}finally{saving=false;render();}
};
$('downloadLog').onclick=()=>downloadFile($('log').textContent.replaceAll('\n','\r\n'),'nhat-ky-rfid.txt','text/plain;charset=utf-8');
renderStock();


function renderBackupInfo(){
 if(lastBackup)$('backupInfo').textContent=tr('Đã tạo bản sao lúc ')+lastBackup.toLocaleString(locale())+tr('. Kiểm tra thư mục tải xuống.');
}
function calBusy(){return calBusyState(calibration?.state)||calBusyState(latestScale?.cal_state);}
function receiveCalibration(c){calibration=c;calAt=now();renderCalibration();}
function renderCalibration(){
 if(!$('calBegin'))return;
 renderMetrics(readMetrics(latestScale,now()-latestScaleAt,now()-metricSampleAt,mode==='demo'));
 const c=calibration,fresh=c&&now()-calAt<1200,state=c?.state??-1,busy=calBusyState(state),blocked=busyScale||busyRFID||calPending||tareRequest.pending||saving||!!pendingEntry||!!pendingDispatch||$('receiptDialog').open;
 let [title,instruction]=calibrationStep(fresh?state:-1).map(tr);
 if(mode==='demo'&&fresh&&state===6){title=tr('Đã lưu hệ số mô phỏng');instruction=tr('Lấy vật ra để thử lượt cân mới. Hệ số này chỉ phục vụ mô phỏng, không được ghi vào board.');}
 if(mode==='demo'&&fresh&&state===5)instruction=tr('Kiểm tra khối lượng chuẩn đã khai báo rồi lưu để hoàn tất lượt mô phỏng.');
 setText('calTitle',title);setText('calInstruction',mode==='demo'?tr('Mô phỏng quy trình; không ghi hệ số vào board. ')+instruction:instruction);
 setText('calError',tr(calMessage||(c?.error?calibrationErrors[c.error]:'')));
 $('calMass').disabled=busy||blocked;
 $('calBegin').hidden=busy;$('calBegin').disabled=!fresh||blocked||latestScale?.tare_done!==1;
 $('calConfirm').hidden=![1,3].includes(state);$('calConfirm').textContent=state===3?tr('Lấy mốc có tải'):tr('Lấy mốc không tải');$('calConfirm').disabled=!fresh||blocked;
 $('calSave').hidden=state!==5;$('calSave').disabled=!fresh||blocked;$('calSave').textContent=mode==='demo'?tr('Lưu hệ số mô phỏng'):tr('Lưu hệ số vào board');
 $('calCancel').disabled=!fresh||(!busy&&state!==7)||calPending;
 $('calProgress').hidden=![2,4].includes(state);$('calProgress').value=c?.progress??0;
 $('quickCalStatus').textContent=!fresh?'':busy?tr('Đang thực hiện hiệu chuẩn.'):mode==='demo'?tr('Hệ số mô phỏng'):c.saved?tr('Đã lưu hệ số'):tr('Chưa hiệu chuẩn');
 $('calSavedBadge').hidden=!fresh;$('calSavedBadge').textContent=!fresh?tr('Chưa kết nối'):mode==='demo'?tr('Bộ nhớ mô phỏng'):c.saved?tr('Đã có hệ số lưu trên board'):tr('Đang dùng hệ số mặc định');
 $('calFactor').textContent=fresh?(c.factor_milli/1000).toLocaleString(locale(),{minimumFractionDigits:3})+' count/g':'—';
 $('calCandidate').textContent=fresh&&c.candidate_milli?(c.candidate_milli/1000).toLocaleString(locale(),{minimumFractionDigits:3})+' count/g':'—';
 $('calReference').textContent=fresh?(c.reference_dg/10).toLocaleString(locale(),{minimumFractionDigits:1})+' g':'—';
 const weightFresh=now()-latestScaleAt<=SCALE_TTL&&latestScale?.status===0;
 $('calReading').textContent=formatReferenceWeight(weightFresh?latestScale?.weight_g:null,locale());
 $('calRaw').textContent=weightFresh&&Number.isFinite(latestScale?.raw)?latestScale.raw.toLocaleString(locale()):'—';
 for(const [id,active] of [['calStepZero',state===1||state===2],['calStepLoad',state===3||state===4],['calStepSave',state===5||state===6]]){$(id).classList.toggle('current',active);if(active)$(id).setAttribute('aria-current','step');else $(id).removeAttribute('aria-current');}
}
async function sendCalibration(op){
 if(busyRFID||busyScale||calPending||!calibration||now()-calAt>1200)return;
 if(op!==CAL.CANCEL&&(tareRequest.pending||pendingEntry||pendingDispatch||saving))return;
 calMessage='';calPending=true;render();
 try{
  const ref=op===CAL.BEGIN?referenceDG($('calMass').value):0;
  if(mode==='real')await scale.calibrate(op,ref);
  else {
   const c={...calibration,error:0,result:0};
   if(op===CAL.BEGIN){c.state=1;c.reference_dg=ref;c.candidate_milli=0;}
   if(op===CAL.CANCEL){clearTimeout(demoCalTimer);c.state=0;c.progress=0;c.candidate_milli=0;}
   if(op===CAL.CONFIRM){const zero=c.state===1;c.state=zero?2:4;c.progress=0;demoCalTimer=setTimeout(()=>{const valid=!demoPaused&&demoStable&&(zero?Math.abs(demoWeight-demoZero)<20:demoWeight-demoZero>20);receiveCalibration({...calibration,state:valid?(zero?3:5):7,error:valid?0:7,progress:valid?32:0,candidate_milli:valid&&!zero?-243080:0});render();},3000);}
   if(op===CAL.SAVE){c.state=6;c.saved=1;c.factor_milli=c.candidate_milli;c.revision++;model.reset();}
   receiveCalibration(c);
  }
  if(op===CAL.SAVE)notice(()=>mode==='demo'?tr('Đã lưu hệ số mô phỏng. Không thay đổi board.'):tr('Board đã xác nhận lưu hệ số. Lấy quả cân ra và kiểm tra lại với khối lượng khác.'),'success');
 }catch(e){calMessage=e.message;log(()=>tr('Hiệu chuẩn: ')+tr(e.message));}finally{calPending=false;render();}
}
$('calBegin').onclick=()=>sendCalibration(CAL.BEGIN);
$('calConfirm').onclick=()=>sendCalibration(CAL.CONFIRM);
$('calSave').onclick=()=>sendCalibration(CAL.SAVE);
$('calCancel').onclick=()=>sendCalibration(CAL.CANCEL);

tests=mountTests({
 state(){
   const reader=scale?.reader;
   const ports=reader?.ports??[];
   const k=now()-calAt<=1200?calibration:null;
   return {mode,connected:!!scale,opening:busyScale,sample:latestScale,online:rfidOnline(),k,
     busy:busyScale||busyRFID||calBusy()||calPending||tareRequest.pending||saving||!!pendingEntry||!!pendingDispatch||$('receiptDialog').open,
     fresh:!!(scale?.ready&&k&&now()-latestScaleAt<=SCALE_TTL&&now()-metricSampleAt<=SCALE_TTL),
     info:{ports:ports.map(p=>'ANT'+p).join(', '),power:ports.map(p=>'ANT'+p+' = '+(reader.power?.[p-1]??'?')+' dBm').join(' · ')}};
 },
 connect:()=>$('scaleConnect').click(),
 reconnect:()=>toggleScaleConnection(),
 watchTrace(mask,sample,error){
   if(mode!=='real'||!scale?.ready)throw Error('Kết nối cân thật trước khi ghi ADC.');
   return scale.watchTrace(mask,sample,error);
 },
 openCold:port=>{if(!scale&&!busyScale&&mode==='real')return toggleScaleConnection(port);},
 sendTare(){
   if(mode!=='real'||!scale?.ready||!supportsTare(latestScale)||busyScale||tareRequest.pending||calBusy())throw Error('Cân chưa sẵn sàng trừ bì.');
   return scale.write();
 },
 async scan(enabled){
   const reader=scale?.reader;
   if(mode!=='real'||!reader||reader.rfOff||busyRFID||!reader.power)throw Error('Đầu đọc chưa sẵn sàng.');
   if(!enabled)await reader.stop();
   else if(!reader.running)await reader.start(reader.ports);
   if(reader.running!==enabled)throw Error('Không xác nhận được chế độ quét.');
 },
 command(op,ref=0){
   if(mode!=='real'||!scale?.ready||calPending||busyScale||busyRFID||now()-calAt>1200)
     throw Error('F103 chưa sẵn sàng cho lệnh hiệu chuẩn.');
   return scale.calibrate(op,ref);
 },
 lock(){
   model.reset();recentRFID.clear();
   for(const b of document.querySelectorAll('[data-page]'))b.disabled=!!tests?.active&&b.dataset.page!=='test';
   render();
 }
});



