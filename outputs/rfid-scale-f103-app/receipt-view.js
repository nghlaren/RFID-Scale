import {tr,locale} from './i18n.js';
import {masterbatchSamples} from './materials.js';
import {parseMass} from './manual-stock.js';

const $=id=>document.getElementById(id);
const fields=['productName','materialCode','colorCode','batch'];
export function massLabel(g){
  return g>=10000?(g/1000).toLocaleString(locale(),{maximumFractionDigits:3})+' kg':g.toLocaleString(locale())+' g';
}

export function setupReceipts({weigh,save,balance,canOpen,revision}){
  const dialog=$('receiveDialog'),form=$('manualForm');
  const mass=()=>parseMass($('manualMass').value,$('manualUnit').value);
  let submitting=false,editing=null,openedAt;
  $('receiveStock').onclick=()=>{
    if(!canOpen())return;
    $('receiveMethods').hidden=false;
    form.hidden=true;
    $('receiveTitle').textContent=tr('Nhập kho');
    dialog.showModal();
  };
  $('weighReceipt').onclick=()=>{dialog.close();weigh();};
  $('closeReceive').onclick=$('cancelManual').onclick=()=>{if(!submitting)dialog.close();};
  dialog.addEventListener('cancel',e=>{if(submitting)e.preventDefault();});
  function openManual(lot){
    if(!canOpen())return;
    editing=lot;
    openedAt=revision();
    form.reset();
    const transferred=lot?lot.massG-lot.remainingG:0;
    $('manualPreview').textContent=$('manualError').textContent='';
    $('receiveTitle').textContent=tr(lot?'Sửa lô nhập thủ công':'Nhập số liệu');
    $('saveManual').textContent=tr(lot?'Lưu thay đổi':'Xác nhận nhập kho');
    $('manualMassLabel').textContent=tr(lot?'Tổng khối lượng nhập':'Khối lượng tịnh');
    $('manualGreen').closest('.quick-material').hidden=!!transferred;
    $('manualInfo').hidden=!lot;
    $('manualInfo').textContent=lot?[new Date(lot.time).toLocaleString(locale()),
      tr('Đã chuyển vào hộp')+' '+massLabel(transferred),
      transferred?tr('Lô đã chuyển vào hộp chỉ được sửa khối lượng.'):''].filter(Boolean).join(' · '):'';
    for(const key of fields){
      const input=form.elements.namedItem(key);
      input.readOnly=!!transferred;
      input.value=lot?.[key]??'';
    }
    if(lot){
      const kg=lot.massG>=1000;
      $('manualUnit').value=kg?'kg':'g';
      $('manualMass').value=kg?(lot.massG/1000).toLocaleString(locale(),{useGrouping:false,maximumFractionDigits:3}):String(lot.massG);
      form.oninput();
    }
    $('receiveMethods').hidden=true;
    form.hidden=false;
    if(!dialog.open)dialog.showModal();
    $(lot?'manualMass':'manualName').focus();
    if(lot)$('manualMass').select();
  }
  $('manualReceipt').onclick=()=>openManual(null);
  for(const [i,id] of ['manualGreen','manualRed'].entries()){
    $(id).onclick=()=>{
      for(const key of fields)form.elements.namedItem(key).value=masterbatchSamples[i][key];
      $('manualMass').focus();
    };
  }
  form.oninput=()=>{
    $('manualError').textContent='';
    try{
      const g=mass();
      if(editing){
        const remaining=g-editing.massG+editing.remainingG;
        if(remaining<0){
          $('manualError').textContent=tr('Khối lượng nhập không được nhỏ hơn lượng đã chuyển vào hộp.');
          $('manualPreview').textContent='';
          return;
        }
        $('manualPreview').textContent=tr('Còn trong lô')+' '+massLabel(remaining)+' · '+
          tr('Tồn toàn kho sau sửa')+' '+massLabel(balance()+g-editing.massG);
      }else $('manualPreview').textContent='+'+massLabel(g)+' · '+tr('Tồn toàn kho sau nhập')+' '+massLabel(balance()+g);
    }catch{$('manualPreview').textContent='';}
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(submitting)return;
    submitting=$('saveManual').disabled=$('cancelManual').disabled=true;
    try{
      const data=Object.fromEntries(fields.map(k=>[k,form.elements.namedItem(k).value.trim()]));
      await save({...data,massG:mass()},editing,openedAt);
      dialog.close();
    }catch(error){$('manualError').textContent=tr(error.message);}
    finally{submitting=$('saveManual').disabled=$('cancelManual').disabled=false;}
  };
  return {
    edit:openManual,
    async remove(lot){
      if(!canOpen())return;
      const rev=revision();
      const identity=[lot.productName,lot.materialCode,lot.colorCode,lot.batch,new Date(lot.time).toLocaleString(locale())].filter(Boolean).join(' · ');
      const message=[tr('Xóa lô nhập thủ công?'),identity,
        tr('Trừ khỏi kho')+' '+massLabel(lot.remainingG),
        tr('Tồn toàn kho sau xóa')+' '+massLabel(balance()-lot.remainingG),
        tr('Vật tư đã chuyển vào hộp và lịch sử giao dịch được giữ nguyên.')];
      if(!window.confirm(message.join('\n')))return;
      try{await save(null,lot,rev);}
      catch(error){window.alert(tr(error.message));}
    }
  };
}

// A weighed receipt can be a new delivery or a transfer from an existing lot.
export function prepareSource(lots,weight){
  const select=$('lotSource');
  select.replaceChildren(new Option(tr('Nhập mới từ bên ngoài'),''));
  $('sourceFields').hidden=!lots.length;
  for(const lot of lots){
    const text=[tr('Lấy từ lô đã nhập'),lot.materialCode,lot.batch,massLabel(lot.remainingG),
      lot.productName,new Date(lot.time).toLocaleString(locale())].filter(Boolean).join(' · ');
    select.add(new Option(text,lot.id));
  }
  const initial=Object.fromEntries(fields.map(k=>[k,$(k).value]));
  select.onchange=()=>{
    const lot=lots.find(l=>l.id===select.value);
    $('fillGreen').closest('.quick-material').hidden=!!lot;
    $('confirmEntry').textContent=tr(lot?'Chuyển vào hộp':'Nhập kho');
    for(const key of fields){
      $(key).value=(lot??initial)[key];
      $(key).readOnly=!!lot?.[key];
    }
    const left=lot?lot.remainingG-weight:0;
    $('lotHint').textContent=!lot?tr('Nếu đã nhập số liệu cho lô này, hãy chọn lô để tránh cộng hai lần.'):
      left<0?tr('Lô đã chọn không khớp hoặc không đủ vật tư.'):
      tr('Còn trong lô')+' '+massLabel(left)+' · '+tr('Tổng tồn không đổi');
  };
  select.onchange();
}
