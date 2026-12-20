import {mountTests} from './test-panel.js';
let tests;
import {renderMetrics,readMetrics} from './cal-metrics.js';
import {initPreferences, tr, locale, isEnglish, itemCount, expiryLabel} from './i18n.js';
import {renderStockComposition} from './stock-chart.js';
import {CAL,calBusyState,calibrationStep,calibrationErrors,referenceDG} from './calibration.js';
import {F103Device} from './device.js';
import {TareRequest,supportsTare,TARE_COMMAND} from './tare.js';
import {WeighSession,LineDecoder,parseScale,scaleIndicator,formatReferenceWeight,csv,SAMPLE_EPC,SCALE_TTL,validateMetadata,inventoryIndex,inventoryMessage} from './core.js';
import {warehouseKey,readWarehouse,stockIndex,addStock,dispatchStock,transactWarehouse} from './warehouse.js';
import {radioControls} from './radio-panel.js';
const $=id=>document.getElementById(id),model=new WeighSession();
let mode='real',scale=null,rfid=null,scalePort=null,rfidPort=null,busyScale=false,busyRFID=false,received=0,trace=[],logs=[],records=[],storageBroken=false;
let sim=null,demoTarget=0,demoWeight=0,demoSample=0,demoTicks=0,demoStable=false,demoTags=[],demoPaused=false;
let ledger={version:2,revision:0,records:[],shipments:[]},stock=new Map(),pendingDispatch=null,shownReceipt=null,saving=false;
let pendingEntry=null,storedEPCs=new Map(),recentRFID=new Map(),lastInventoryNotice="";
const tareRequest=new TareRequest();let latestScale=null,latestScaleAt=-Infinity,demoZero=0,demoTareUntil=0,demoTareSeq=0;
let calibration=null,calAt=-Infinity,calPending=false,calMessage='',demoCalTimer=null;
const displayDate=s=>s?s.split('-').reverse().join('/'):'—';
const now=()=>performance.now(),fmt=n=>n.toLocaleString(locale(),{minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
function setText(id,value){if($(id).textContent!==value)$(id).textContent=value;}
let currentNotice = '', lastBackup = null;
const messageText = value => typeof value === 'function' ? value() : tr(value);
function notice(s,type=''){currentNotice=s;$('notice').textContent=messageText(s);$('notice').className='notice '+type;}
function log(message){
 logs.unshift({at:new Date(),message});
 logs.length=Math.min(logs.length,35);
 renderLog();
}
function renderLog(){
 $('log').textContent=logs.length?logs.map(entry=>entry.at.toLocaleTimeString(locale())+' / '+messageText(entry.message)).join('\n'):tr('Sẵn sàng.');
}
function key(){return warehouseKey(mode);}
function acceptLedger(value){ledger=value;records=ledger.records;storedEPCs=inventoryIndex(records,mode);stock=stockIndex(ledger,mode);renderHistory();renderShipments();renderStock();}
function loadRecords(){storageBroken=false;try{acceptLedger(readWarehouse(localStorage,mode));}catch(error){storageBroken=true;records=[];storedEPCs=new Map();stock=new Map();ledger={version:2,revision:0,records:[],shipments:[]};renderHistory();renderShipments();renderStock();notice(()=>tr('Không đọc được dữ liệu kho. Nhập/xuất đã khóa để bảo vệ lịch sử.'),'error');log(error.message);}}
function recordStatus(r){const latest=storedEPCs.get(r.epc);if(ledger.shipments.some(b=>b.items.some(i=>i.id===r.id)))return tr('Đã xuất');return latest?.id===r.id?tr('Trong kho'):tr('Bản ghi cũ');}
function renderHistory(){const query=$('search').value.toUpperCase();const shown=records.map((r,i)=>({...r,index:records.length-i})).filter(r=>r.epc.includes(query)||String(r.batch??'').toUpperCase().includes(query)||String(r.productName??'').toUpperCase().includes(query));const body=$('records');body.replaceChildren();for(const r of shown.slice(0,200)){const row=document.createElement('tr');const cells=[r.productName||'—',fmt(r.weight),new Date(r.time).toLocaleString(locale()),r.epc,r.batch||'—',recordStatus(r),displayDate(r.harvestDate),displayDate(r.expiryDate),r.mode==='demo'?tr('Mô phỏng'):tr('Thiết bị thật'),r.index];cells.forEach((s,i)=>{const td=document.createElement('td');td.textContent=s;if(i===3)td.className='epc-cell';if(i===1)td.className='number';if(i===8)td.className='row-source';row.append(td);});body.append(row);} $('recordCount').textContent=records.length;$('emptyHistory').hidden=shown.length>0;$('emptyHistory').querySelector('p').textContent=records.length?tr('Không có EPC, tên sản phẩm hoặc số lô phù hợp'):tr('Chưa có bản ghi');$('export').disabled=records.length===0;$('totalWeight').textContent=tr('Tổng nhập (lịch sử) ')+fmt(records.reduce((s,r)=>s+r.weight,0))+' g';$('storageInfo').textContent=(mode==='demo'?tr('Lịch sử mô phỏng riêng'):tr('Lưu cục bộ trên trình duyệt'))+(shown.length>200?tr(' / 200 dòng gần nhất, CSV có đầy đủ'):'');}
function observeRFID(epc,antenna){
 epc=String(epc??'').trim().toUpperCase();if(!/^(?:[0-9A-F]{2}){4,64}$/.test(epc))return;
 const t=now();for(const [key,value] of recentRFID)if(t-value.at>2000)recentRFID.delete(key);
 recentRFID.set(epc,{at:t,antenna});if(recentRFID.size>256)recentRFID.delete(recentRFID.keys().next().value);
 model.tag(epc,t,antenna);tests?.tag(epc,antenna);
}
function renderInventory(t){
 const matches=rfidOnline()&&!storageBroken?[...recentRFID].filter(([epc,v])=>t-v.at<=2000&&storedEPCs.has(epc)).map(([epc])=>stock.has(epc)?inventoryMessage(epc,stock.get(epc),tr):'EPC '+epc+' — '+(storedEPCs.get(epc).productName||tr('Chưa có tên sản phẩm'))+tr(' đã xuất khỏi kho')):[];
 const text=matches.join('\n');$('inventoryAlert').hidden=matches.length===0;
 if(text!==lastInventoryNotice){$('inventoryMatches').textContent=text;lastInventoryNotice=text;}
}
window.addEventListener('storage',e=>{if(e.key===key()||e.key==='rfid-scale-records-v1-'+mode||e.key===null){loadRecords();render();}});
let metricSampleAt=-Infinity;
function ingest(x){if(x.sample!==latestScale?.sample || now()-latestScaleAt>SCALE_TTL)metricSampleAt=now();if(x.cal_revision!==undefined&&latestScale?.cal_revision!==undefined&&x.cal_revision!==latestScale.cal_revision){model.reset();recentRFID.clear();trace=[];}latestScale=x;latestScaleAt=now();const wasPending=tareRequest.pending;tareRequest.observe(x,now());if(wasPending&&!tareRequest.pending){model.reset();notice(tareRequest.message,tareRequest.result==='success'?'success':'error');}model.ingest(tareRequest.pending?{...x,valid:0,stable:0}:x,now());tests?.sample(x);received++;if(x.valid&&x.weight_g!==null){trace.push(x.weight_g);if(trace.length>90)trace.shift();}render();}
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
 $('tare').disabled=busyRFID||calBusy()||calPending||tareRequest.pending||busyScale||!!pendingEntry||!!pendingDispatch||saving||$('receiptDialog').open||!tareFresh||(mode==='real'&&(!scale||!supportsTare(latestScale)));
 setText('demoDrop',demoPaused?tr('Tiếp tục'):tr('Mất dữ liệu'));
 $('tare').textContent=tareRequest.pending?tr('Đang trừ bì…'):tr('Trừ bì');
 setText('tareStatus',tr(tareRequest.message)||(mode==='real'&&scale&&tareFresh&&!supportsTare(latestScale)?tr('Cần nạp firmware hỗ trợ trừ bì từ app.'):''));renderInventory(t);renderDispatch(t);const s=model.state(t,rfidOnline()),x=model.scale,fresh=x&&t-model.at<=SCALE_TTL&&t-model.advancedAt<=SCALE_TTL;const weight=fresh&&x.valid&&x.weight_g!==null?x.weight_g:null;
 const indicator=scaleIndicator(fresh?x:null,locale());
 setText('weight',indicator.text);
 $('weightUnit').hidden=!indicator.unit;
 $('weight').classList.toggle('oled-alert',!indicator.unit&&indicator.text!=='...');
 $('weightState').textContent=weight===null?tr('Chưa kết nối'):s.ok?tr('Đã ổn định'):x.stable?tr('Ổn định'):tr('Đang cân');$('weightState').hidden=weight===null;$('weightState').className='weight-state '+(s.ok?'good':'');
 $('liveStatus').textContent=mode==='demo'?tr('Mô phỏng'):indicator.mirror?'OLED · R2':fresh?tr('Trực tiếp'):tr('Ngoại tuyến');$('liveStatus').classList.toggle('online',!!fresh);$('lastUpdate').textContent=fresh?tr('Cập nhật ')+Math.round(t-model.at)+tr(' ms trước'):tr('Không có dữ liệu mới');$('sampleInfo').textContent=received.toLocaleString(locale())+(isEnglish()&&received===1?' message':tr(' bản tin'));
 const gateText=calBusy()?tr('Đang hiệu chuẩn / chưa thể nhập hoặc xuất hàng'):storageBroken?tr('Không thể lưu: lỗi bộ nhớ trình duyệt'):pendingEntry?tr('Đã chốt / chờ hoàn tất thông tin lô'):s.ok&&stock.has(s.epc)?tr('EPC đã có trong kho / có thể xuất hàng'):!radio.enabled()&&s.reason==='Chưa kết nối đầu đọc RFID'?tr('Anten đã tắt'):tr(s.reason);if($('gate').textContent!==gateText)$('gate').textContent=gateText;$('gate').className='gate '+s.tone;$('gate').hidden=!fresh&&!storageBroken&&!calBusy()&&!pendingEntry;$('save').disabled=calBusy()||calPending||tareRequest.pending||!s.ok||storageBroken||!!pendingEntry||!!pendingDispatch||saving||stock.has(s.epc);
 const preview=!model.active;const tags=preview?(rfidOnline()?[...recentRFID].filter(([,v])=>t-v.at<=2000).map(([epc,v])=>({epc,last:v.at,antenna:v.antenna})):[]):[...model.tags.values()];$('epc').textContent=tags.length===1?tags[0].epc:tags.length>1?tags.length+tr(' thẻ trong vùng đọc'):tr(!radio.enabled()?'Chỉ cân qua USB':'Chờ đọc thẻ');$('tagInfo').textContent=tags.length===1&&preview?tr('Anten ')+tags[0].antenna+tr('. Lấy vật ra rồi đặt lại để bắt đầu lượt cân.'):tags.length===1?tr('Anten ')+tags[0].antenna+'. '+(t-tags[0].last>2000?tr('Không còn thấy thẻ.'):tr('Đã nhận thẻ của lượt cân.')):tags.length>1?tags.map(v=>v.epc).join(' / '):tr('Đặt thẻ gần anten');
 $('tagInfo').hidden=!rfidOnline();$('scaleDot').className='connection-state '+(fresh?'on':'');$('scaleDot').textContent=fresh?tr('Đang nhận dữ liệu'):tr('Chưa có dữ liệu');$('rfidDot').className='connection-state '+(rfidOnline()?'on':'');$('rfidDot').textContent=busyRFID?tr('Đang cấu hình RFID…'):rfidOnline()?tr('Đang quét thẻ'):!radio.enabled()&&(scale?.ready||mode==='demo')?tr('Anten đã tắt'):scale?.ready&&!busyScale?tr('RFID đã dừng'):tr('Chưa kết nối');$('scaleConnect').disabled=busyScale||busyRFID||mode==='demo';$('rfidConnect').disabled=busyRFID||mode==='demo';$('demoToggle').disabled=calBusy()||calPending||tareRequest.pending||busyScale||busyRFID||!!pendingEntry||!!pendingDispatch||saving||$('receiptDialog').open;$('scaleConnect').textContent=busyScale?tr('Đang mở…'):scale?tr('Ngắt kết nối'):tr('Kết nối');$('scaleConnect').setAttribute('aria-busy',String(busyScale));$('rfidConnect').textContent=busyRFID?tr('Đang mở…'):rfid?tr('Ngắt kết nối'):tr('Kết nối RFID');radio.sync();
 const visibleTrace=fresh&&weight!==null&&trace.length>1;
 $('traceEmpty').hidden=visibleTrace;
 $('signalStatus').textContent=visibleTrace?tr('Đang cập nhật'):fresh?(weight===null?tr('Chờ số đo hợp lệ'):tr('Đang lấy mẫu')):tr('Chờ dữ liệu');
 if(visibleTrace){let low=Math.min(...trace),high=Math.max(...trace);if(high-low<10){low-=5;high+=5;}$('plot').setAttribute('points',trace.map((v,i)=>`${i*650/(trace.length-1)},${56-(v-low)/(high-low)*48}`).join(' '));$('traceChart').setAttribute('aria-label',isEnglish()?`Last ${trace.length} readings. Current weight ${weight.toLocaleString(locale(),{maximumFractionDigits:1})} g. Range ${low.toLocaleString(locale(),{maximumFractionDigits:1})} to ${high.toLocaleString(locale(),{maximumFractionDigits:1})} g.`:`Biểu đồ ${trace.length} mẫu cân gần nhất. Hiện tại ${weight.toLocaleString(locale(),{maximumFractionDigits:1})} g. Thang đo từ ${low.toLocaleString(locale(),{maximumFractionDigits:1})} đến ${high.toLocaleString(locale(),{maximumFractionDigits:1})} g.`);$('traceHigh').textContent=high.toLocaleString(locale(),{maximumFractionDigits:1});$('traceLow').textContent=low.toLocaleString(locale(),{maximumFractionDigits:1});}else{$('traceChart').setAttribute('aria-label',tr('Biểu đồ cân: chưa có dữ liệu hợp lệ.'));$('plot').setAttribute('points','');$('traceHigh').textContent='…';$('traceLow').textContent='…';}

 renderCalibration();
 if(tests?.active)for(const id of ['tare','save','dispatch','demoToggle','scaleConnect','rfidConnect','calBegin','calConfirm','calSave','calCancel'])$(id).disabled=true;
 $('clock').textContent=new Date().toLocaleString(locale(),{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
}
function supported(){if(!window.isSecureContext||!navigator.serial){notice(()=>tr('Kết nối USB cần Chrome hoặc Edge trên Windows và địa chỉ http://127.0.0.1:8766. Bạn vẫn có thể thử mô phỏng.'),'error');return false;}return true;}
function connectionError(e,device){const message=()=>e.name==='NotFoundError'?tr('Bạn chưa chọn cổng kết nối.'):tr(device)+': '+tr(e.message)+'. '+tr('Đóng chương trình khác đang giữ cổng, kiểm tra nguồn và dây USB.');notice(message,'error');log(message);}
async function closeScale(){
 tests?.disconnect();
 if(tareRequest.pending)tareRequest.fail('Đã ngắt cân trước khi xác nhận trừ bì.');
 const device=scale;calibration=null;calAt=-Infinity;scale=rfid=null;scalePort=rfidPort=null;latestScale=null;latestScaleAt=-Infinity;recentRFID.clear();model.reset();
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
  notice(()=>!document.querySelector('[data-view="test"]').hidden?tr('Đã kết nối USB-C. Làm theo hướng dẫn kiểm thử bên dưới.'):!radio.enabled()?tr('Chỉ cân qua USB'):tr('Đã kết nối cân và RFID. Để cân trống 1 giây, sau đó đặt một vật có thẻ.'),'success');log(radio.enabled()?'Đã xác nhận giao thức F103 v1, cân và RFID trên một USB-C.':'Chỉ cân qua USB');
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
$('save').addEventListener('click',()=>{
 const s=model.state(now(),rfidOnline());if(calBusy()||calPending||!s.ok||storageBroken||pendingEntry||pendingDispatch||saving||stock.has(s.epc)){render();return;}
 if(records.length>=5000){notice(()=>tr('Đã đạt 5.000 bản ghi. Xuất CSV trước khi tiếp tục.'),'error');return;}
 pendingEntry={id:crypto.randomUUID(),time:new Date().toISOString(),epc:s.epc,weight:s.weight,usbWeight:s.usbWeight,weightSource:s.weightSource,mode,seq:model.seq};
 model.saved=true;$('entryForm').reset();$('expiryDate').removeAttribute('min');$('entryError').textContent='';
 $('entryEpc').textContent=pendingEntry.epc;$('entryWeight').textContent=(s.weightSource==='oled'?String(s.weight):fmt(s.weight))+' g';
 $('entrySource').hidden=s.weightSource!=='oled';
 $('entrySource').textContent=s.weightSource==='oled'?tr('Nhập theo OLED · Số đo USB gốc')+' '+s.usbWeight.toLocaleString(locale(),{minimumFractionDigits:1,maximumFractionDigits:1})+' g':'';
 $('productName').value=storedEPCs.get(s.epc)?.productName??'';$('entryDialog').showModal();$('productName').focus();render();
});
function cancelEntry(){if(saving)return;if(pendingEntry&&pendingEntry.mode===mode&&pendingEntry.seq===model.seq&&model.active)model.saved=false;pendingEntry=null;$('entryDialog').close();render();}
$('cancelEntry').onclick=cancelEntry;
$('entryDialog').addEventListener('cancel',e=>{e.preventDefault();cancelEntry();});
$('harvestDate').addEventListener('input',()=>{$('expiryDate').min=$('harvestDate').value;});
$('entryForm').addEventListener('submit',async e=>{
 e.preventDefault();if(calBusy()||calPending||!pendingEntry||storageBroken||saving)return;
 let fields;try{fields=validateMetadata({productName:$('productName').value,batch:$('batch').value,harvestDate:$('harvestDate').value,expiryDate:$('expiryDate').value});}catch(error){$('entryError').textContent=tr(error.message);return;}
 const {seq,...snapshot}=pendingEntry,r={...snapshot,...fields};saving=true;$('confirmEntry').disabled=true;$('cancelEntry').disabled=true;
 try{const next=await transactWarehouse(localStorage,navigator.locks,mode,current=>addStock(current,r));acceptLedger(next);pendingEntry=null;$('entryDialog').close();renderHistory();render();notice(()=>tr('Đã lưu ')+r.productName+tr(' / lô ')+r.batch+' / '+r.epc+' / '+fmt(r.weight)+' g'+(mode==='demo'?tr(' (mô phỏng)'):''),'success');}
 catch(error){$('entryError').textContent=tr('Chưa lưu: ')+tr(error.message);log(error.message);}finally{saving=false;$('confirmEntry').disabled=false;$('cancelEntry').disabled=false;render();}
});
window.addEventListener('beforeunload',e=>{if(pendingEntry||pendingDispatch||saving){e.preventDefault();e.returnValue='';}});
$('search').addEventListener('input',renderHistory);
$('export').addEventListener('click',()=>{const blob=new Blob([csv(records,tr)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='can-rfid-'+mode+'-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
function simulate(){if(demoPaused)return;if(!calibration)receiveCalibration({state:0,error:0,saved:0,reference_dg:10000,factor_milli:-243080,candidate_milli:0,progress:0,revision:0,request:0,result:0,buttons:0});calAt=now();demoTicks++;const delta=demoTarget-demoWeight;demoWeight+=delta*.34;if(Math.abs(delta)<.5)demoWeight=demoTarget;const shake=!demoStable&&demoTarget>0?Math.sin(demoTicks)*8:0;const taring=now()<demoTareUntil;if(demoTareUntil&&!taring){demoZero=demoWeight;demoTareUntil=0;}ingest({weight_g:taring?null:demoWeight+shake-demoZero,cal_supported:1,cal_state:calibration?.state??0,cal_revision:calibration?.revision??0,stable:!taring&&Math.abs(delta)<1&&demoStable?1:0,valid:taring||calBusy()?0:1,tare_done:taring?0:1,status:0,sample:++demoSample,ms:demoTicks*100,tare_supported:1,tare_seq:demoTareSeq});radio.demoTick(demoTags);render();}
$('demoToggle').addEventListener('click',async()=>{if(mode==='real'){await closeScale();mode='demo';radio.simulate();model.reset();received=0;trace=[];demoTarget=demoWeight=demoSample=demoTicks=demoZero=demoTareSeq=demoTareUntil=0;tareRequest.message='';latestScale=null;demoTags=[];demoStable=true;demoPaused=false;sim=setInterval(simulate,100);$('demoToggle').textContent=tr('Quay về thiết bị thật');notice(()=>tr('Đang dùng dữ liệu mô phỏng. Chờ cân trống được xác nhận rồi bấm “Đặt vật 2 kg + thẻ”.'));}else{clearInterval(sim);sim=null;radio.detach();recentRFID.clear();mode='real';tareRequest.message='';latestScale=null;latestScaleAt=-Infinity;model.reset();trace=[];received=0;$('demoToggle').textContent=tr('Thử mô phỏng');notice(()=>tr('Đã về chế độ thiết bị thật. Bấm Kết nối USB-C để dùng board.'));}calibration=null;calAt=-Infinity;calMessage='';clearTimeout(demoCalTimer);demoCalTimer=null;$('demoPanel').hidden=mode!=='demo';$('modeBadge').textContent=mode==='demo'?tr('Mô phỏng'):tr('Thiết bị thật');$('modeBadge').hidden=mode!=='demo';$('modeBadge').className='badge '+(mode==='demo'?'demo':'');loadRecords();render();});
$('demoLoad').onclick=()=>{demoTarget=1997.34;demoStable=true;demoTags=[SAMPLE_EPC];demoPaused=false;};
$('demoEmpty').onclick=()=>{demoTarget=0;demoStable=true;demoTags=[];demoPaused=false;};
$('demoShake').onclick=()=>{demoStable=false;notice(()=>tr('Mô phỏng rung cân. Bấm “Đặt vật 2 kg + thẻ” để cân ổn định lại.'));};
$('demoConflict').onclick=()=>{demoTags=[SAMPLE_EPC,'E28278840000000000901DB8'];};
$('demoDrop').onclick=()=>{demoPaused=!demoPaused;const paused=demoPaused;notice(()=>paused?tr('Đã tạm dừng bản tin mô phỏng. Sau 500 ms app khóa lưu.'):tr('Đã tiếp tục bản tin mô phỏng.'));};
function freshScanned(t){return rfidOnline()?[...recentRFID].filter(([,v])=>t-v.at<=2000).map(([epc])=>epc):[];}
function renderDispatch(t){
 const scanned=freshScanned(t),item=scanned.length===1?stock.get(scanned[0]):null;
 $('stockSummary').textContent=tr('Trong kho: ')+itemCount(stock.size)+' / '+fmt([...stock.values()].reduce((s,r)=>s+r.weight,0))+' g';
 $('dispatchState').textContent=storageBroken?tr('Dữ liệu kho lỗi, chưa thể xuất.'):scanned.length>1?tr('Có nhiều thẻ trong vùng đọc / chỉ để một vật cần xuất.'):item?(item.productName||tr('Chưa có tên sản phẩm'))+' / '+item.epc:scanned.length?tr('EPC này không còn trong kho hoặc chưa được nhập.'):tr('Quét một EPC đang có trong kho để xuất hàng.');
 $('dispatch').disabled=calBusy()||calPending||tareRequest.pending||!item||storageBroken||saving||!!pendingEntry||!!pendingDispatch;
}
function addDetail(parent,label,value){const span=document.createElement('span'),strong=document.createElement('strong');span.textContent=label;strong.textContent=value||'—';parent.append(span,strong);}
$('dispatch').onclick=()=>{const scanned=freshScanned(now());if(calBusy()||calPending||tareRequest.pending||scanned.length!==1||storageBroken||saving||pendingEntry||pendingDispatch)return;const item=stock.get(scanned[0]);if(!item)return;pendingDispatch={...item};$('dispatchForm').reset();$('dispatchError').textContent='';$('dispatchItem').replaceChildren();addDetail($('dispatchItem'),(isEnglish()?'Product':'Sản phẩm'),item.productName);addDetail($('dispatchItem'),'EPC',item.epc);addDetail($('dispatchItem'),tr('Khối lượng đã nhập'),fmt(item.weight)+' g');addDetail($('dispatchItem'),tr('Số lô'),item.batch);$('dispatchDialog').showModal();render();};
function cancelDispatch(){if(saving)return;pendingDispatch=null;$('dispatchDialog').close();render();}
$('cancelDispatch').onclick=cancelDispatch;$('dispatchDialog').addEventListener('cancel',e=>{e.preventDefault();cancelDispatch();});
$('dispatchForm').addEventListener('submit',async e=>{
 e.preventDefault();if(calBusy()||calPending||!pendingDispatch||storageBroken||saving)return;
 const item=pendingDispatch,id=crypto.randomUUID(),time=new Date().toISOString();
 const bill={epc:item.epc,recordId:item.id,mode,id,number:'PX-'+time.replace(/\D/g,'').slice(0,14)+'-'+id.slice(0,6).toUpperCase(),time,recipient:$('recipient').value,note:$('dispatchNote').value};
 const autoPrint=$('autoPrint').checked;saving=true;$('confirmDispatch').disabled=true;$('cancelDispatch').disabled=true;
 try{const next=await transactWarehouse(localStorage,navigator.locks,mode,current=>dispatchStock(current,bill));acceptLedger(next);if(model.active&&model.tags.has(item.epc))model.saved=true;pendingDispatch=null;$('dispatchDialog').close();notice(()=>tr('Đã xuất ')+(item.productName||item.epc)+tr(' / phiếu ')+bill.number+tr('. Tồn kho đã cập nhật.'),'success');showReceipt(next.shipments.find(b=>b.id===id));if(autoPrint)requestAnimationFrame(()=>{try{window.print();}catch(error){notice(()=>tr('Phiếu đã lưu. Bấm In bill để mở lại hộp thoại in.'),'error');}});}
 catch(error){$('dispatchError').textContent=tr('Chưa xuất: ')+tr(error.message);log(error.message);}
 finally{saving=false;$('confirmDispatch').disabled=false;$('cancelDispatch').disabled=false;render();}
});
function renderShipments(){const body=$('shipments');body.replaceChildren();for(const bill of ledger.shipments){const row=document.createElement('tr');for(const value of [bill.number,new Date(bill.time).toLocaleString(locale()),bill.items.map(i=>(i.productName||tr('Chưa có tên'))+' / '+i.epc).join('; '),fmt(bill.items.reduce((s,i)=>s+i.weight,0)),bill.recipient||'—']){const td=document.createElement('td');td.textContent=value;row.append(td);}const td=document.createElement('td'),button=document.createElement('button');button.type='button';button.className='button small secondary';button.textContent=tr('Xem / In lại');button.onclick=()=>showReceipt(bill);td.append(button);row.append(td);body.append(row);}$('shipmentCount').textContent=ledger.shipments.length;$('noShipments').hidden=ledger.shipments.length>0;}
function showReceipt(bill){shownReceipt=bill;const paper=$('receiptContent');paper.replaceChildren();const summary=document.createElement('div');summary.className='receipt-summary';addDetail(summary,tr('Số phiếu'),bill.number);addDetail(summary,tr('Thời gian xuất'),new Date(bill.time).toLocaleString(locale()));addDetail(summary,tr('Nguồn'),bill.mode==='demo'?tr('MÔ PHỎNG — KHÔNG PHẢI XUẤT HÀNG THẬT'):tr('Thiết bị thật'));addDetail(summary,tr('Người nhận'),bill.recipient);paper.append(summary);for(const item of bill.items){const box=document.createElement('div');box.className='receipt-item';for(const [label,value] of [[(isEnglish()?'Product':'Sản phẩm'),item.productName],['EPC',item.epc],[tr('Số lượng'),tr('1 vật')],[tr('Khối lượng'),fmt(item.weight)+' g'],[tr('Số lô'),item.batch],[tr('Ngày thu hoạch'),displayDate(item.harvestDate)],[tr('Hạn sử dụng'),displayDate(item.expiryDate)]])addDetail(box,label,value);paper.append(box);}const total=document.createElement('p');total.className='receipt-total';total.textContent=tr('Tổng: ')+itemCount(bill.items.length)+' / '+fmt(bill.items.reduce((s,i)=>s+i.weight,0))+' g';paper.append(total);if(bill.note){const note=document.createElement('p');note.textContent=tr('Ghi chú: ')+bill.note;paper.append(note);}const sign=document.createElement('p');sign.className='receipt-sign';sign.textContent=tr('Người giao                              Người nhận');paper.append(sign);if(!$('receiptDialog').open)$('receiptDialog').showModal();render();}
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
loadRecords();render();setInterval(render,100);if(!navigator.serial)notice(()=>tr('Trình duyệt này chưa hỗ trợ Web Serial. Dùng Chrome/Edge để kết nối USB, hoặc thử chế độ mô phỏng.'));

import {makeBackup,parseBackup,expiryState,warehouseSnapshot,restoreBackup} from './backup.js';
function downloadFile(content,name,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function showPage(name,focus=false){
 if(tests?.active&&name!=='test'){name='test';history.replaceState(null,'','#test');}
 const buttons=[...document.querySelectorAll('[data-page]')];
 const selected=buttons.find(b=>b.dataset.page===name)||buttons[0];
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
function renderStock(){
 if(!$('stockRows'))return;const rows=[...stock.values()],q=$('stockSearch').value.toLocaleLowerCase('vi-VN');
 renderStockComposition(storageBroken?[]:rows);
 $('stockPieEmpty').querySelector('p').textContent=storageBroken?tr('Không đọc được dữ liệu kho'):tr('Chưa có hàng trong kho');
 $('stockEmpty').querySelector('small').textContent=storageBroken?tr('Vào Cài đặt để khôi phục bản sao lưu.'):tr('Lưu một lượt cân nhập để bắt đầu.');
 if(storageBroken){
  for(const id of ['stockCount','stockMass','expiringCount','expiredCount'])$(id).textContent='—';
  $('stockRows').replaceChildren();$('stockEmpty').hidden=false;$('stockEmpty').querySelector('p').textContent=tr('Không đọc được dữ liệu kho');$('stockCsv').disabled=true;return;
 }
 $('stockCount').textContent=itemCount(rows.length);$('stockMass').textContent=fmt(rows.reduce((s,r)=>s+r.weight,0))+' g';
 $('expiringCount').textContent=itemCount(rows.filter(r=>expiryState(r.expiryDate).className==='soon').length);$('expiredCount').textContent=itemCount(rows.filter(r=>expiryState(r.expiryDate).className==='expired').length);
 const filtered=rows.filter(r=>[r.productName,r.epc,r.batch].some(v=>String(v??'').toLocaleLowerCase('vi-VN').includes(q)));$('stockRows').replaceChildren();
 for(const r of filtered){const row=document.createElement('tr'),state=expiryState(r.expiryDate);for(const [i,value] of [r.productName||'—',r.epc,r.batch||'—',fmt(r.weight),displayDate(r.expiryDate),expiryLabel(state)].entries()){const td=document.createElement('td');if(i===3)td.className='number';if(i===5){const tag=document.createElement('span');tag.className='status-pill '+state.className;tag.textContent=value;td.append(tag);}else td.textContent=value;row.append(td);}$('stockRows').append(row);}
 $('stockEmpty').hidden=filtered.length>0;$('stockEmpty').querySelector('p').textContent=rows.length?tr('Không có hàng phù hợp'):tr('Kho chưa có hàng');$('stockCsv').disabled=!rows.length;
}
$('stockSearch').oninput=renderStock;
$('stockCsv').onclick=()=>{if(storageBroken)return;downloadFile(csv([...stock.values()],tr),'ton-kho-'+mode+'.csv','text/csv;charset=utf-8');};
$('backup').onclick=()=>{if(storageBroken)return notice(()=>tr('Dữ liệu kho đang lỗi; chưa tạo được bản sao hợp lệ.'),'error');downloadFile(makeBackup(ledger,mode),'rfid-backup-'+mode+'-'+new Date().toISOString().slice(0,10)+'.json','application/json');lastBackup=new Date();renderBackupInfo();};
$('restore').onclick=()=>{$('restoreFile').value='';$('restoreFile').click();};
$('restoreFile').onchange=async()=>{
 const file=$('restoreFile').files[0];if(!file)return;
 if(file.size>20*1024*1024)return notice(()=>tr('Tệp vượt quá 20 MB.'),'error');
 if(pendingEntry||pendingDispatch||saving||tareRequest.pending)return notice(()=>tr('Hoàn tất hoặc hủy thao tác đang mở trước khi khôi phục.'),'error');
 const restoreMode=mode;
 try{const expected=warehouseSnapshot(localStorage,restoreMode),text=await file.text(),candidate=parseBackup(text,restoreMode);
 if(pendingEntry||pendingDispatch||saving||tareRequest.pending||calBusy()||calPending)throw Error(tr('Hoàn tất thao tác đang mở trước khi khôi phục.'));if(mode!==restoreMode)throw Error(tr('Chế độ đã thay đổi. Chọn lại tệp.'));
 if(!window.confirm(tr('Khôi phục ')+candidate.records.length+tr(' lượt nhập và ')+candidate.shipments.length+tr(' phiếu xuất từ ')+file.name+tr('? Dữ liệu ')+(mode==='demo'?tr('mô phỏng'):tr('thiết bị thật'))+tr(' hiện tại sẽ được thay thế. Hãy tải bản sao lưu trước khi tiếp tục.')))return;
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
 if(busy||calPending){$('confirmEntry').disabled=true;$('confirmDispatch').disabled=true;}else if(!saving){$('confirmEntry').disabled=false;$('confirmDispatch').disabled=false;}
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



