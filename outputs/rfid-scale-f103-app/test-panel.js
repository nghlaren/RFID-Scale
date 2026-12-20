import {localizeTests,confirmTest,setTestText} from './test-i18n.js';
import {controls,renderReplay} from './trace-view.js';
import {centerStats} from './test-center.js';
import {readWarmRecord,saveWarmRecord,duration as warmDuration} from './test-warmup.js';
import {diagnosticPreview,drawZone,displayResult} from './test-display.js';
import {plans,recordedPlans,needsRF,isTrace} from './test-plans.js';
import {TestRun,canResumeRest,fmt,statusText,summary,isCal} from './test-engine.js';
import {Practice} from './test-demo.js';
import {openCache} from './test-cache.js';
import {CAL,calBusyState} from './calibration.js';

const $=id=>document.getElementById('qa'+id);
const set=(id,text)=>setTestText($(id),text);
const downloadIcon='<svg class="icon" aria-hidden="true"><use href="#i-download"/></svg>';
const time=t=>Math.floor(t/60000)+':'+String(Math.floor(t/1000)%60).padStart(2,'0');
const plate=`<svg class="qa-plate" viewBox="0 0 240 150" aria-label="Sơ đồ vị trí trên mâm, màn hình ở phía trước" role="img">
  <rect x="27" y="6" width="186" height="129" rx="14" fill="var(--subtle)" stroke="var(--control-line)"/>
  <rect x="31" y="2" width="178" height="118" rx="11" fill="var(--surface)" stroke="var(--control-line)"/>
  <path d="M90 6v110M150 6v110M35 41h170M35 81h170" stroke="var(--control-line)" stroke-dasharray="3 4" opacity=".54"/>
  <rect x="90" y="124" width="60" height="14" rx="3" fill="var(--ink)"/><text x="120" y="134" text-anchor="middle" fill="var(--surface)" font-size="9">OLED</text>
  <circle id="qaSpot" cx="120" cy="61" r="14" fill="var(--selection)" stroke="var(--blue)" stroke-width="2"/>
  <circle id="qaDot" cx="120" cy="61" r="5" fill="var(--blue)"/>
</svg>`;

export function mountTests(api){
  const root=document.querySelector('[data-view="test"]');
  root.innerHTML=`
  <div id="qaSetup" class="qa-columns">
    <section class="qa-card qa-intro">
      <label for="qaPlan">Chọn bài thử</label>
      <select id="qaPlan"></select>
      <p id="qaDescription"></p>
      <h3>Dụng cụ cần có</h3><p id="qaKit"></p>
      <details id="qaTraceOptions" hidden>
        <summary>Nhánh thử trên F103 · tùy chọn</summary>
        <p class="qa-small">Lần đầu giữ nguyên cả ba ô trống để so V0 với V0. Có thể thử từng tùy chọn khi phát lại. Không thay đổi số cân thật.</p>
      </details>
      <div id="qaOptions" hidden>
        <label id="qaColdBox" hidden>Mốc đặt tải từ lúc bật nguồn<select id="qaTargetTime"><option value="3">3 giây</option><option value="5">5 giây</option></select></label>
        <label id="qaRepeatBox">Số vòng đo<select id="qaRounds"><option value="1">1 vòng</option><option value="3">3 vòng</option></select></label>
        <label id="qaAbsoluteBox"><input type="checkbox" id="qaAbsolute">Tôi đã hiệu chuẩn cân, kiểm tra thêm sai số ±5 g</label>
        <div class="qa-small" id="qaRule"></div>
      </div>
      <div class="qa-check"><input type="checkbox" id="qaReady"><label for="qaReady">Mâm trống, bốn chân vững, vỏ và dây không bị tỳ. Anten đã gắn đúng cổng trước khi cấp nguồn.</label></div>
      <div class="qa-row"><button class="button" id="qaStart"></button><button class="button secondary" id="qaPractice">Tập bằng mô phỏng</button></div>
      <p id="qaHint" class="qa-small"></p>
    </section>
    <section class="qa-card qa-preview"><h2>Trình tự thực hiện</h2><ol id="qaOutline"></ol>
      <p id="qaFoot" class="qa-small">App ghi số cân và EPC, xét từng bước rồi tải Excel khi kết thúc. Giao dịch thử dùng kho tạm riêng.</p>
    </section>
  </div>
  <div id="qaRunning" hidden>
    <div class="qa-row qa-tools"><b id="qaSource"></b><span id="qaName"></span><span id="qaTime"></span>
      <button class="button secondary" id="qaStop">Dừng phiên</button><button class="button secondary" id="qaNew" hidden>Phiên mới</button>
      <button class="button" id="qaExport">${downloadIcon} Xuất Excel</button>
    </div>
    <div class="qa-columns">
      <section class="qa-card qa-task">
        <div class="qa-row qa-top"><strong id="qaGroup"></strong><span id="qaCount"></span></div>
        <progress id="qaBar" max="1" value="0"></progress>
        <h2 id="qaTitle" aria-live="polite"></h2>
        <p id="qaText"></p>
        <div id="qaMessage"></div>
        <progress id="qaWait" max="1" value="0" hidden></progress>
        <div id="qaWarm" hidden>
          <div id="qaRecover" hidden>
            <p id="qaSaved"></p>
            <div class="qa-row">
              <button class="button" id="qaResume" type="button">Vẫn cấp nguồn · Tính tiếp</button>
              <button class="button secondary" id="qaRestart" type="button">Tính từ lần bật mới</button>
            </div>
          </div>
          <button class="button secondary" id="qaReconnect" type="button" hidden>Kết nối lại USB-C</button>
          <button class="button secondary" id="qaSkip" type="button" aria-controls="qaSkipCheck" aria-expanded="false">Bỏ qua chờ ổn nhiệt</button>
          <div id="qaSkipCheck" hidden>
            <p>Chỉ xác nhận khi cân đã đủ thời gian ổn nhiệt. Excel sẽ ghi bạn đã bỏ qua thời gian chờ còn lại.</p>
            <div class="qa-row">
              <button class="button" id="qaSkipYes" type="button">Cân đã đủ ấm · Tiếp tục</button>
              <button class="button secondary" id="qaSkipNo" type="button">Chờ tiếp</button>
            </div>
          </div>
        </div>
        <button class="button" id="qaAction" hidden></button>
        <div id="qaMarks" hidden></div>
        <button id="qaColdPort" type="button" class="button secondary" hidden>Chọn cổng USB-C nếu chưa tự kết nối</button>
        <button id="qaRelease" type="button" class="button secondary" hidden>Đánh dấu đã thả tay (tùy chọn)</button>
        <div class="qa-small" id="qaNext"></div>
        <div id="qaMetrics"></div>
      </section>
      <section class="qa-card qa-live">
        <div class="qa-row qa-top"><h3 id="qaReading">Số cân</h3><span id="qaStable"></span></div>
        <div class="qa-grams"><strong id="qaWeight">—</strong> <span id="qaUnit">g</span></div>
        <div id="qaPlate">${plate}</div>
        <div id="qaZoom" hidden>
          <svg viewBox="0 0 240 200" role="img" aria-label="Mốc trên hai trục qua tâm, mỗi vạch 10 mm">
            <rect x="27" y="3" width="186" height="178" rx="10" fill="var(--paper)" stroke="var(--line)"/>
            <g stroke="var(--control-line)" fill="none">
              <path d="M120 14v156M42 92h156"/>
              <path stroke-dasharray="2 4" d="M51 19v146M74 19v146M97 19v146M143 19v146M166 19v146M189 19v146M46 23h148M46 46h148M46 69h148M46 115h148M46 138h148M46 161h148" opacity=".5"/>
            </g>
            <g fill="var(--muted)">${[1,2,3].map(k=>[-1,1].map(sign=>'<circle r="3" cx="'+(120+23*k*sign)+'" cy="92"/><circle r="3" cx="120" cy="'+(92+23*k*sign)+'"/>').join('')).join('')}</g>
            <circle cx="120" cy="92" r="5" fill="var(--ink)"/>
            <g id="qaTarget"><circle r="10" stroke="var(--blue)" stroke-width="2" fill="var(--selection)"/><circle r="4" fill="var(--blue)"/></g>
            <text x="120" y="196" font-size="11" text-anchor="middle" fill="var(--muted)">PHÍA TRƯỚC · OLED</text>
          </svg>
        </div>
        <div class="qa-small" id="qaPosition">Màn hình ở phía trước</div>
        <div class="qa-row qa-top qa-epc"><b>EPC</b><span id="qaEpc"></span></div>
      </section>
    </div>
    <section id="qaMap" class="qa-card" hidden></section>
    <section class="qa-card qa-log">
      <div class="qa-row qa-top"><h3>Nhật ký phiên</h3><span class="qa-small" id="qaStats"></span></div>
      <div id="qaLog"></div>
    </section>
  </div>
  <section class="qa-card qa-trace-review" id="qaTraceReview" hidden></section>
  <p id="qaNotice" role="status"></p><p id="qaWarning" role="alert"></p>
  <details class="qa-card qa-history" id="qaHistory" hidden><summary>Phiên đã lưu trên máy</summary><div id="qaFiles"></div></details>`;
  localizeTests(root);
  let run,sim,started,closed,busy=false,cache,writing=false,lastSave=0,rows=-1,previous,exporting=false;
  let stopTrace;
  const getMask=controls($('TraceOptions'),0);
  let warmRef;
  let priorWarm=readWarmRecord(),lastWarmWrite=-Infinity;
  const active=()=>!!run?.active;
  const elapsed=()=>sim?sim.t:Math.round(performance.now()-started);
  const plan=()=>$('Plan').value;
  for(const key of recordedPlans)$('Plan').add(new Option(plans[key][0],key));
  function preview(){
    const p=plan();
    $('TraceOptions').hidden=p!=='gd3_00';
    $('TraceReview').hidden=true;
    set('Description',plans[p][2]);set('Kit',plans[p][1]);
    const stages=diagnosticPreview(p)??(p==='qt'?['Ổn nhiệt 30 phút, đo nền 60 giây','Đặt 3 kg ở tâm và bốn góc','Hiệu chuẩn 0 và 5 kg','Kiểm chứng 0 đến 5 kg','Thử hai thẻ, trừ bì và nhập xuất']:
      ['Ổn nhiệt 30 phút từ lúc cấp nguồn',plans[p][0]]);
    $('Outline').replaceChildren(...[...stages,'Xem kết quả và tải Excel'].map(text=>{
      const li=document.createElement('li');li.textContent=text;return li;
    }));
    $('Ready').checked=false;
  }
  $('Plan').onchange=()=>{preview();setup();};
  $('Ready').onchange=setup;
  preview();
  function cacheError(){
    cache=null;set('Warning','Không lưu được bản tạm trên trình duyệt. Hãy xuất Excel trước khi đóng trang.');
  }
  async function history(){
    if(!cache)return;
    try{
      const list=await cache.list();
      const warm=list.find(d=>d.plan==='gd2_01'&&!d.demo&&d.index===d.total&&['pass','fail'].includes(d.status));
      warmRef=warm?{id:warm.id,...Object.fromEntries(centerStats(warm).map(v=>[v.sec,v.mean]))}:null;
      $('History').hidden=!list.length||active();
      $('Files').replaceChildren(...list.map(d=>{
        const div=document.createElement('div');div.className='qa-row';
        const label=document.createElement('span');
        label.textContent=new Date(d.start).toLocaleString('vi-VN')+' · '+(d.demo?'Mô phỏng':'Cân thật')+' · '+plans[d.plan][0]+' · '+(d.status==='running'?'Bản tạm':statusText[d.status]);
        const load=document.createElement('button');load.className='button secondary';load.textContent='Tải Excel';
        load.onclick=async()=>{try{await saveFile(await cache.read(d.id));}catch(e){set('Notice',e.message);}};
        const del=document.createElement('button');del.className='button secondary';del.textContent='Xóa';
        del.onclick=async()=>{if(confirmTest('Xóa bản lưu cục bộ của phiên '+d.id+'?')){await cache.remove(d.id);await history();}};
        div.append(label);
        if(isTrace(d.plan)){
          const replay=document.createElement('button');replay.className='button secondary';replay.textContent='Phát lại';
          replay.onclick=async()=>{
            try{
              const saved=await cache.read(d.id);
              if(active())return;
              renderReplay($('TraceReview'),saved,saveFile);
              $('TraceReview').scrollIntoView({block:'start'});
            }catch(e){set('Notice',e.message);}
          };
          div.append(replay);
        }
        if(canResumeRest(d)){
          label.textContent+=' · '+d.id;
          const resume=document.createElement('button');resume.className='button';
          resume.textContent='Tiếp tục bước '+(d.index+1);
          resume.onclick=async()=>{
            if(active()||busy||exporting)return;
            if(!api.state().connected){api.connect();set('Notice','Kết nối USB-C xong, hãy bấm tiếp tục lần nữa.');return;}
            if(!confirmTest('Chỉ tiếp tục nếu vẫn là cùng cân, không RESET, không TARE và không đổi bố trí. Dỡ hết tải để đo lại nền 30 giây. Bản gốc được giữ riêng.'))return;
            try{
              const saved=await cache.read(d.id),a=api.state();
              if(active()||busy||exporting)return;
              if(a.mode!=='real'||a.busy||!a.fresh)throw Error('Chờ kết nối cân thật ổn định rồi thử lại.');
              const restored=TestRun.resumeRest(saved,a.sample,a.k);
              started=performance.now()-restored.data.elapsed;
              run=restored;
              showRun(false);
            }catch(e){set('Notice',e.message);}
          };
          div.append(resume);
        }
        div.append(load,del);return div;
      }));
    }catch{cacheError();}
  }
  openCache().then(c=>{cache=c;history();}).catch(cacheError);
  function checkpoint(force=false){
    if(!cache||!run||(!force&&performance.now()-lastSave<2000))return;
    lastSave=performance.now();
    try{cache.write(run.data).then(()=>{if(!active())history();}).catch(cacheError);}catch{cacheError();}
  }
  async function saveFile(d,mask){
    if(exporting)return;
    exporting=true;$('Export').disabled=true;
    try{
      set('Notice','Đang tạo Excel…');
      const {download}=await import('./test-xlsx.js');
      await download(d,mask);
      set('Notice','Đã yêu cầu tải Excel. Kiểm tra mục Tải xuống của trình duyệt.');
    }catch(e){set('Notice','Không tạo được Excel. '+e.message+' Hãy bấm Xuất Excel để thử lại.');}
    finally{exporting=false;$('Export').disabled=false;}
  }
  $('Export').onclick=()=>saveFile(run.data);
  function setup(){
    const a=api.state(),rf=needsRF(plan());
    if(plan()==='gd2_03'){
      const problem=a.mode!=='real'?'Thoát mô phỏng để dùng USB.':a.connected?'Ngắt kết nối, tắt nguồn và để cân nguội trước khi thử.':
        a.busy?'Chờ thao tác hiện tại kết thúc.':!navigator.serial?'Dùng Chrome có hỗ trợ USB nối tiếp.':
        !$('Ready').checked?'Xác nhận mâm trống trước khi chờ bật nguồn.':'';
      $('Start').disabled=!!problem;$('Practice').disabled=a.busy;
      set('Start','Chờ bật nguồn');
      set('Hint',problem||'Sẵn sàng chờ USB. '+(warmRef?'Đối chiếu với '+warmRef.id:'Chưa có phiên GĐ2-01 trên máy để so sánh.'));
      return;
    }
    const problem=a.mode!=='real'?'Thoát mô phỏng ở Cân điện tử để dùng USB.':
      a.busy?'Hoàn tất thao tác đang mở trên cân.':
      !a.connected?'Để trống mâm, cắm USB-C và chọn cổng F103 trong cửa sổ kết nối.':
      !a.fresh?'Chờ bản tin cân và hệ số K từ F103.':
      isTrace(plan())&&(!a.sample?.valid||!a.sample?.stable||Math.abs(a.sample.weight_g)>100||a.k?.state!==0)?'Chờ mâm trống ổn định, thoát hiệu chuẩn trước khi ghi V0.':
      plan()==='qt'&&a.sample?.cal_supported===0?'Firmware này dùng K cố định. QT-01 cần ghi hệ số mới nên chỉ có thể tập bằng mô phỏng.':
      rf&&!a.online?'Bật quét RFID trong Cài đặt rồi quay lại.':
      !$('Ready').checked?'Kiểm tra bố trí rồi đánh dấu xác nhận ở trên.':'';
    $('Start').disabled=!!problem&&(a.connected||a.busy||a.mode!=='real');
    set('Start',a.connected?'Bắt đầu đo':'Kết nối USB-C');
    $('Practice').disabled=a.busy;
    set('Hint',problem||('Sẵn sàng · '+(a.info.ports||'USB-C')+' · '+(plan()==='qt'?'App sẽ hỏi trước khi lưu hệ số.':'Giữ nguyên hệ số K.')));
  }
  function start(demo){
    const a=api.state();
    if(active()||a.busy)return;
    if(!demo){
      setup();if($('Start').disabled)return;
      if(!a.connected&&plan()!=='gd2_03'){api.connect();return;}
    }
    started=performance.now();
    const info=demo?{ports:'ANT4',power:'Giả lập'}:{...a.info};
    if(plan()==='gd3_00')info.mask=getMask();
    if(!$('Options').hidden){info.absolute=$('Absolute').checked;info.rounds=Number($('Rounds').value);}
    if(plan()==='gd2_03'){
      info.target=Number($('TargetTime').value);
      if(!demo&&warmRef)info.warmRef=warmRef;
    }
    run=new TestRun(plan(),demo,info,new Date(),priorWarm);
    if(run.step.kind==='cold'&&!demo)run.message='Cấp nguồn cho cân ngay. Đang chờ USB-C · mốc '+info.target+' giây.';
    showRun(demo);
    if(!demo&&isTrace(run.data.plan)){
      const session=run;
      const fail=e=>{if(run===session&&active()){session.stop(elapsed(),e.message);paint();}};
      try{
        stopTrace=api.watchTrace(session.data.info.mask,x=>{
          if(run===session&&active())session.trace(x,elapsed());
        },fail);
      }catch(e){fail(e);}
    }
  }
  function waitingCold(){
    return !sim&&active()&&run.step.kind==='cold'&&run.at==null&&!api.state().connected&&!api.state().opening;
  }
  // Only listen for a previously authorised F103 while explicitly armed.
  navigator.serial?.addEventListener?.('connect',e=>{
    if(!waitingCold())return;
    const port=e.port??e.target,info=port.getInfo?.();
    if(info?.usbVendorId===0x0483&&info.usbProductId===0x5740)api.openCold(port);
  });
  $('ColdPort').onclick=()=>{if(waitingCold())api.openCold();};
  function showRun(demo){
    $('TraceReview').hidden=true;
    $('History').open=false;
    askSkip(false);
    $('Map').hidden=true;
    sim=demo?new Practice(run):null;
    closed=false;previous=null;rows=-1;
    $('Running').hidden=false;$('Setup').hidden=true;$('History').hidden=true;
    set('Notice','');set('Name',plans[run.data.plan][0]);set('Source',demo?'MÔ PHỎNG':'CÂN THẬT');
    $('Source').className=demo?'qa-demo':'';
    $('Metrics').replaceChildren();api.lock();paint();
  }
  function rememberWarm(force=false){
    if(sim||!run?.warm?.record)return;
    priorWarm=run.warm.record;
    if(force||performance.now()-lastWarmWrite>=1000){
      saveWarmRecord(priorWarm);lastWarmWrite=performance.now();
    }
  }
  function askSkip(open){
    $('SkipCheck').hidden=!open;
    $('Skip').setAttribute('aria-expanded',String(open));
  }
  function warmChoice(choice){
    if(sim||!run?.preparing||api.state().opening)return;
    if(run.chooseWarm(choice,elapsed())){
      rememberWarm(true);checkpoint(true);
    }
    askSkip(false);paint();
  }
  $('Skip').onclick=()=>{askSkip(true);paint();$('SkipYes').focus();};
  $('SkipNo').onclick=()=>{askSkip(false);paint();$('Skip').focus();};
  $('SkipYes').onclick=()=>warmChoice('skip');
  $('Resume').onclick=()=>warmChoice('resume');
  $('Restart').onclick=()=>warmChoice('restart');
  $('Reconnect').onclick=async()=>{
    if(sim||!run?.preparing||!run.ctx.paused||busy)return;
    busy=true;paint();
    try{await api.reconnect();}
    finally{busy=false;paint();}
  };
  function paintWarm(){
    const visible=run.preparing&&!sim;
    $('Warm').hidden=!visible;
    if(!visible)return;
    const a=api.state(),paused=!!run.ctx.paused,clock=run.warm;
    if(paused||!clock.remaining)askSkip(false);
    $('Reconnect').hidden=!paused;
    $('Reconnect').disabled=busy||a.opening;
    set('Reconnect',a.opening?'Đang kết nối…':a.connected?'Đóng cổng USB bị gián đoạn':'Kết nối lại USB-C');
    const asking=!$('SkipCheck').hidden;
    $('Skip').hidden=paused||!clock.remaining||asking||clock.report.ms==null;
    $('Recover').hidden=paused||!clock.offer||asking;
    if(clock.offer&&!paused){
      const stamp=new Date(clock.offer.at).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
      set('Saved','Đã ghi nhận '+warmDuration(clock.offer.age)+' lúc '+stamp+
        '. Nếu vẫn là cân này và không mất nguồn, chọn tính tiếp để cộng cả thời gian ngắt kết nối.');
    }
  }
  $('Start').onclick=()=>start(false);$('Practice').onclick=()=>start(true);
  $('New').onclick=()=>{
    if(active()||busy||exporting)return;
    run=sim=null;$('Setup').hidden=false;$('Running').hidden=true;
    set('Notice','');preview();setup();history();
  };
  $('Stop').onclick=async()=>{
    if(!active()||busy)return;
    const cancel=!sim&&isCal(run.step)&&calBusyState(api.state().k?.state);
    if(!confirmTest(cancel?'Dừng phiên và gửi lệnh hủy hiệu chuẩn chưa lưu?':'Dừng đo và giữ lại các bước đã ghi?'))return;
    if(run.preparing)rememberWarm(true);
    run.stop(elapsed());
    if(cancel){
      busy=true;
      try{await api.command(CAL.CANCEL);}catch(e){run.data.reason+=' Chưa xác nhận hủy. Kiểm tra mục Hiệu chuẩn.';}
      finally{busy=false;}
    }
    paint();
  };
  $('Release').onclick=()=>{
    if(!sim&&active()&&run.step.kind==='centerLoad'&&!run.ctx.retry){
      run.ctx.releaseAt??=elapsed();
      paint();
    }
  };
  $('Action').onclick=async()=>{
    if(!active()||busy)return;
    const s=run.step;
    if(sim&&s.app)run.ctx.placed=true;
    if(s.kind==='trace'){run.confirm(elapsed());paint();return;}
    if(!run.confirm(elapsed())){
      run.message='Chờ số cân mới và ổn định trước khi xác nhận.';paint();return;
    }
    if(sim||(!isCal(s)&&s.kind!=='rfWindow'&&!s.app)){paint();return;}
    busy=true;paint();
    try{
      if(s.kind==='tare'){await api.sendTare();return;}
      if(s.kind==='rfWindow'){
        await api.scan(s.scan!=='A');
        if(active()&&s===run.step)run.ctx.acked=true;
        return;
      }
      const k=api.state().k;
      if(!k||k.revision!==run.data.rev)throw Error('Hệ số không còn khớp với đầu phiên.');
      if(s.kind==='zero'){
        const ready=await api.command(CAL.BEGIN,50000);
        if(!active())return;
        if(ready.state!==1||ready.reference_dg!==50000)throw Error('F103 chưa sẵn sàng lấy mốc 0.');
      }else if(k.reference_dg!==50000||k.state!==(s.kind==='span'?3:5)||
        (s.kind==='save'&&k.candidate_milli!==run.data.candidate))throw Error('Mốc hoặc hệ số đề xuất đã thay đổi.');
      const reply=await api.command(s.kind==='save'?CAL.SAVE:CAL.CONFIRM);
      run.ack(elapsed(),s.kind,reply);
    }catch(e){run.stop(elapsed(),e.message+(isCal(s)?' Kiểm tra trạng thái trong mục Hiệu chuẩn trước khi thử tiếp.':''));}
    finally{busy=false;paint();}
  };
  function paint(){
    if(!run)return;
    const d=run.data,s=run.step,live=active(),changed=previous!==s;
    const last=d.tags.at(-1);
    if(live){
      checkpoint(changed);
    }else if(!closed&&!busy){
      stopTrace?.();stopTrace=null;
      closed=true;checkpoint(true);api.lock();
      if(!sim&&d.plan==='gd2_04'&&api.state().connected&&!api.state().online){
        api.scan(true).catch(()=>set('Warning','Chưa bật lại được quét RFID. Kiểm tra Cài đặt.'));
      }
      if(d.status!=='stopped'||((d.plan==='gd2_03'||isTrace(d.plan))&&d.frames.length))saveFile(d);
      if(isTrace(d.plan)&&d.frames.length)renderReplay($('TraceReview'),d,saveFile);
      displayResult(d);
      const metrics=summary(d,true);
      if(d.k1!=null)metrics.push(['K đã lưu',d.k1/1000,'count/g']);
      $('Metrics').replaceChildren(...metrics.map(([name,value,note])=>{
        const p=document.createElement('p');p.textContent=name+' · '+(value==null?'—':typeof value==='number'?(d.diagnostic?(Math.abs(value)<.00005?0:value).toLocaleString('vi-VN',{maximumFractionDigits:4}):fmt(value)):value)+' · '+note;return p;
      }));
    }
    paintWarm();
    $('ColdPort').hidden=!waitingCold();
    $('Stop').hidden=!live;$('New').hidden=live;$('Stop').disabled=busy;
    set('Time',time(d.elapsed));
    const count=d.results.length;
    set('Stats',d.frames.length+' bản tin cân · '+d.tags.length+' báo thẻ');
    if(count!==rows){
      const items=d.results.slice().reverse().map(r=>{
        const el=document.createElement('div');
        for(const text of [r.step,r.title,r.note,statusText[r.state]]){
          const span=document.createElement('span');span.textContent=text;el.append(span);
        }
        el.className='qa-'+r.state;return el;
      });
      $('Log').replaceChildren(...items);rows=count;
    }
    const fresh=live&&run.last?.valid&&elapsed()-run.at<=500;
    const raw=d.diagnostic&&!d.diagnostic.absolute;
    set('Reading',raw?(live?'Tín hiệu ADC thô':'ADC cuối'):(live?'Số cân':'Số cân cuối'));
    set('Unit',raw?'ADC':'g');
    set('Weight',run.last?.valid?fmt(raw?run.last.raw:run.last.weight_g):'—');
    $('Weight').classList.toggle('qa-raw',!!raw);
    set('Stable',fresh?(run.last.stable?'Ổn định':'Chưa ổn định'):live?'Chờ dữ liệu':'Đã dừng');
    set('Epc',last&&(!live||d.elapsed-last[1]<=2000)?last[2]:'—');
    $('Bar').value=d.index/d.total;
    set('Count',!live&&d.plan==='gd2_01'?d.results.filter(r=>r.kind==='centerRest'&&r.residual!=null).length+' / 10 lượt hoàn tất':live?'Bước '+(d.index+1)+' / '+d.total:d.results.filter(r=>r.state==='pass').length+' / '+d.total+' đạt');
    set('Group',live?s.group+(s.round?' · Lượt '+s.round+(d.plan==='gd2_01'?'/10':''):'')+(s.direction?' · '+s.direction:''):'Kết quả phiên');
    const center=live&&s.kind==='centerLoad',c=run.ctx;
    const traceHold=live&&s.kind==='trace'&&c.confirmed;
    const centerTitle=c.retry?'Dỡ tải để đo lại lượt này':c.since!=null?'Giữ nguyên cụm quả tại tâm':s?.title;
    $('Release').hidden=!center||!!sim||!!c.retry||c.releaseAt!=null;
    $('Marks').hidden=!center||c.retry;
    if(center&&!c.retry){
      const dt=c.since==null?0:run.last.ms-c.since;
      const label=[3,5,10,30].map(n=>n+' s').join(' / ');
      if(!$('Marks').children.length){
        $('Marks').setAttribute('aria-label','Mốc ghi ADC '+label);
        for(const n of [3,5,10,30])$('Marks').append(document.createElement('span'));
      }
      [3,5,10,30].forEach((n,i)=>{
        const el=$('Marks').children[i],done=dt>=n*1000;
        el.classList.toggle('done',done);el.textContent=(done?'✓ ':'')+n+' s';
      });
    }
    $('Metrics').classList.toggle('qa-comparison',live&&d.plan==='gd3_all');
    if(live&&d.plan==='gd3_all'){
      const values=run.prev?.extra;
      const field=$('Metrics');
      if(values){
        const x=run.prev;
        const readings=[x.mean,x.trialValue,values.v2,values.v3,values.v4,values.outside?null:values.v5];
        if(!field.children.length)field.replaceChildren(...readings.map((_,i)=>{
          const cell=document.createElement('span'),label=document.createElement('b');
          label.textContent='V'+i;
          cell.append(label,document.createElement('span'));
          return cell;
        }));
        readings.forEach((v,i)=>{
          const out=field.children[i].lastChild;
          const label=v==null?'Ngoài dải':fmt(Math.round(v*10)/10)+' g';
          setTestText(out,label);
        });
      }
    }
    set('Title',live?(traceHold?(s.g?'Giữ nguyên '+(s.g/1000).toLocaleString('vi-VN')+' kg tại tâm':'Giữ mâm trống'):center?centerTitle:s.title):(d.demo?'Mô phỏng · ':'')+statusText[d.status]);
    const note=d.plan==='gd3_all'?'Đối chiếu kết quả sáu phiên bản bên dưới. Đạt chỉ xác nhận dữ liệu, chưa xác nhận độ chính xác cân.':isTrace(d.plan)?(d.frames.length?'Giữ file Excel và xem phần phát lại bên dưới.':'Chưa nhận mẫu ADC chẩn đoán.'):d.demo?'Dữ liệu giả lập, không dùng làm kết quả thực nghiệm.':raw?'Đánh giá tín hiệu tương đối của cụm 3 kg. Chưa đánh giá độ chính xác theo gam.':'Lưu tệp Excel cùng ảnh bố trí và hồ sơ mẫu. Kết luận chỉ áp dụng cho bài vừa đo.';
    set('Text',live?(d.demo?'Tập trên màn hình, không thao tác trên cân. '+(s.kind==='save'?'Nút bên dưới chỉ mô phỏng việc lưu hệ số.':s.hint):s.hint):note);
    let msg=run.message;
    if(live&&s.kind==='cold'&&run.at==null&&api.state().opening)msg='Đang mở USB-C. Giữ mâm trống.';
    if(live&&run.preparing&&run.ctx.paused&&api.state().opening)msg='Đang kết nối lại F103…';
    if(live&&s.kind==='save'&&!busy)msg='K cũ '+fmt(d.k0/1000)+' → K mới '+fmt(d.candidate/1000)+' count/g';
    set('Message',live?msg:d.reason||'Đã hoàn tất toàn bộ các bước.');
    if(traceHold&&!d.demo)set('Text','Không chạm mâm hoặc dây. Chỉ đổi tải khi có yêu cầu tiếp theo.');
    if(center&&c.retry)set('Text','App chờ 60 giây trống rồi mời đặt lại 3 kg. Các lượt đã hoàn thành được giữ nguyên.');
    else if(center&&c.since!=null)set('Text','Đã nhận tải. Không chạm quả cân, bàn hoặc dây. Chỉ dỡ khi app yêu cầu.');
    $('Message').className=live?'':d.status==='pass'?'qa-ok':'qa-bad';
    $('Stable').classList.toggle('qa-waiting',!fresh||!run.last.stable);
    $('Wait').hidden=!live||!run.progress;$('Wait').value=run.progress;
    $('Action').hidden=!live||!s?.action||run.ctx.confirmed;
    $('Action').disabled=busy||(!sim&&['point','drift'].includes(s?.kind)&&(!fresh||run.last.weight_g<2450||run.last.weight_g>3550))||!!(s?.app&&!run.ctx.placed&&!sim)||
      (s?.kind==='zero'&&(!fresh||!run.last.stable||Math.abs(run.last.weight_g)>50));
    set('Action',(d.demo?'Mô phỏng · ':'')+(s?.action??''));
    const upcoming=run.steps[d.index+1];
    if(live&&d.plan==='gd3_01')set('Group',s.group+' · '+s.duration/1000+' giây');
    const advice=isTrace(d.plan)?'Dỡ hết tải. Xem lý do dừng và lưu file nếu đã ghi mẫu.':d.plan==='gd2_03'?'Ghi riêng mỗi lần bật nguội. Không dùng RESET thay cho lần bật mới.':d.plan==='gd2_04'?'Xem trạng thái quét và EPC từng cửa sổ trong Excel.':d.plan==='gd2_02'?'Xem từng mốc tăng và giảm trong Excel. Không chỉnh K.':d.plan==='gd2_01'&&d.status==='stopped'?'Phiên chưa đủ 10 lượt. Xuất Excel để lưu phần đã đo.':d.plan==='gd2_01'?'Xem các mốc ở bảng dưới và xuất Excel để đối chiếu ADC. Không tự điều chỉnh K.':d.plan==='drift3'?'Xem các mốc giữ tải và sau dỡ ở trang Tổng hợp. Nếu chưa hồi nền, chờ cân ổn định trước khi hiệu chuẩn.':
      d.diagnostic?'Xem các điểm cần đo lại. Giữ nguyên cách xếp ba quả và hướng OLED khi so sánh.':isCal(s)?'Kiểm tra trạng thái ở mục Hiệu chuẩn. Hủy mốc chưa lưu trước khi bắt đầu lại.':
      s?.kind==='rfWindow'?'Kiểm tra và bật lại quét RFID nếu cần.':
      ['pair','tare'].includes(s?.kind)?'Dỡ hết tải và trừ bì lại khi mâm trống.':'Dỡ tải và kiểm tra nguyên nhân trước khi thử lại.';
    set('Next',live&&s.kind==='cold'?'Mốc thử '+s.duration/1000+' giây · đợi app báo trước khi đặt tải.':center&&c.retry?'Đang làm lại lượt '+s.round+'/10':live&&upcoming?'Tiếp theo · '+upcoming.title+(d.plan==='gd3_all'?' · tổng '+upcoming.g.toLocaleString('vi-VN')+' g':''):!live&&d.status!=='pass'?advice:'');
    if(changed||!live){
      drawZone(live?s:null);
      const pos=live?s.pos:null;
      for(const id of ['Spot','Dot']){
        $(id).setAttribute('visibility',pos==null?'hidden':'visible');
        if(pos!=null){
          const corner=['corner','point'].includes(s.kind);
          $(id).setAttribute('cx',120+(corner?45:60)*(pos%3-1));
          $(id).setAttribute('cy',61+(corner?30:40)*(Math.floor(pos/3)-1));
        }
      }
      const label=s?.kind==='point'&&s.mm!=null?'Phóng to · mỗi vạch 10 mm · '+s.condition:
        ['point','corner'].includes(s?.kind)?'Chấm tím ở tâm mâm hoặc tâm phần tư':'Màn hình ở phía trước';
      set('Position',live?label:d.id);previous=s;
    }
  }
  setInterval(()=>{
    if(!run){if(!root.hidden)setup();return;}
    if(closed)return;
    if(active()){
      if(sim)sim.advance();
      else run.tick(elapsed(),api.state().online);
    }
    paint();
  },100);
  window.addEventListener('pagehide',()=>{stopTrace?.();if(active()){if(run.preparing)rememberWarm(true);run.stop(elapsed(),'Đã rời trang.');checkpoint(true);}});
  window.addEventListener('beforeunload',e=>{if(active()){checkpoint(true);e.preventDefault();e.returnValue=true;}});
  return {
    get active(){return active()||busy;},
    sample(x){
      if(sim||!active())return;
      const a=api.state(),wasWarm=run.preparing;
      if(wasWarm&&a.opening)return;
      try{
        run.frame(x,elapsed(),a.k,a.online);
        if(wasWarm)rememberWarm(!run.preparing);
      }catch(e){run.stop(elapsed(),'Lỗi khi thu dữ liệu. '+e.message);}
    },
    tag(epc,antenna){if(!sim&&active())run.tag(epc,antenna,elapsed());},
    disconnect(){
      if(sim||!active())return;
      if(run.step.kind==='cold'&&run.at==null){
        run.message='Chưa nhận được dữ liệu. Kiểm tra USB-C và chọn cổng nếu cần.';
      }else if(run.preparing){
        rememberWarm(true);run.pauseWarm(elapsed());checkpoint(true);
      }else run.stop(elapsed(),'Ngắt USB-C. Dữ liệu còn lại chưa được đo.');
      paint();
    }
  };
}
