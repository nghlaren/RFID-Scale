import {compareAll,fmtValue} from './compare-report.js';
import {V1,filterSummary,switches,maskName,replayTrace,compareSteps} from './trace-v0.js';

const el=(tag,text)=>{
  const node=document.createElement(tag);
  node.textContent=text;return node;
};
const num=x=>x==null?'—':x.toLocaleString('vi-VN',{maximumFractionDigits:3});
export function controls(parent,initial,onChange){
  const choices=el('div','');
  choices.className='qa-trace-options';
  let mask=initial;
  switches.forEach((text,i)=>{
    const label=el('label',text);
    const box=document.createElement('input');
    box.type='checkbox';box.checked=!!(mask&(1<<i));
    box.onchange=()=>{mask^=1<<i;onChange?.(mask);};
    label.prepend(box);choices.append(label);
  });
  parent.append(choices);
  return ()=>mask;
}

function renderAll(node,d,save){
  const {summary,paired,targets,texts,full}=compareAll(d);
  const h=el('h3','So sánh V0–V5 · '+(d.demo?'Mô phỏng':'Cân thật')+' · '+d.id);
  const table=document.createElement('table'),top=table.createTHead().insertRow(),body=table.createTBody();
  for(const title of ['Phiên bản','MAE (g)','Δ MAE (g)','Trong ngưỡng','Dư nền (g)','Khóa (s)','Mở lại','Thiếu / ngoài dải'])top.append(el('th',title));
  for(const v of summary){
    const row=body.insertRow();
    for(const value of [v.name,v.mae,v.delta,paired?v.ok+'/'+paired:'—',v.zero,v.time==null?null:v.time/1000,v.opens,v.unscored]){
      row.append(el('td',typeof value==='string'?value:fmtValue(value)));
    }
  }
  const saveAll=el('button','Xuất lại Excel V0–V5');
  saveAll.className='button secondary';
  saveAll.onclick=()=>save(d);
  const result=el('p',texts[0]);result.className=full?'':'qa-bad';
  const details=el('ul','');
  details.hidden=texts.length<2;
  for(const t of texts.slice(1))details.append(el('li',t));
  node.hidden=false;
  node.replaceChildren(h,result,table,details,
    el('p','MAE là sai lệch tuyệt đối trung bình khi khóa trên '+paired+'/'+targets+' bước có tải đủ kết quả. Δ âm nghĩa là giảm so với bản trước. V0–V4 dùng chung mốc tuyến tính, V5 dùng bảng GĐ2-02. K trên cân giữ nguyên.'),
    el('p','Các mũi tên so từng bản với bản liền trước. Dư nền sau dỡ và thời gian khóa là trung vị. Thời gian 0 khi đã khóa lúc bấm. Số lần mở lại chỉ tính trong lúc giữ. Kết quả dùng để sàng lọc trong phiên.'),
    saveAll);
}
export function renderReplay(node,d,save){
  if(d.plan==='gd3_all')return renderAll(node,d,save);
  node.hidden=false;
  const label=el('h3','Phát lại ADC · '+(d.demo?'Mô phỏng':'Cân thật')+' · '+d.id);
  const settings=el('div',''),view=el('div','');
  const tools=el('div','');tools.className='qa-row';
  const button=el('button','Xuất Excel so sánh');
  button.className='button secondary';
  tools.append(button);
  node.replaceChildren(label,el('p',(d.demo?'Nhánh mô phỏng · ':'Nhánh đã chạy trên F103 · ')+maskName(d.info.mask)+'. Thay đổi bên dưới chỉ áp dụng khi phát lại trên máy tính.'),settings,view,tools);
  const toggle=el('label','So V1 với V0 trên cùng chuỗi ADC');
  toggle.className='qa-row';
  const v1=document.createElement('input');
  v1.type='checkbox';v1.checked=d.info.mask===V1;
  toggle.prepend(v1);settings.append(toggle);
  const other=el('div','');settings.append(other);other.hidden=v1.checked;
  const options=controls(other,d.info.mask===V1?0:d.info.mask,draw);
  const read=()=>v1.checked?V1:options();
  v1.onchange=()=>{other.hidden=v1.checked;draw(read());};
  button.onclick=()=>save(d,read());
  function draw(mask){
    const replay=replayTrace(d,mask);
    const rows=compareSteps(d,replay);
    const valid=d.status==='pass'&&!replay.error&&rows.length===d.total;
    const report=el('p',replay.error||((valid?'Khớp':'Dữ liệu một phần')+' · '+replay.verified+' mẫu đã so với '+(d.demo?'dữ liệu mô phỏng':'F103')+' sau 8 mẫu khởi tạo. '+(valid?'':'Chưa xác nhận đủ phiên.')));
    report.className=valid?'qa-ok':'qa-bad';
    view.replaceChildren(report);
    if(!rows.length)return;
    const table=document.createElement('table'),head=table.createTHead().insertRow(),body=table.createTBody();
    const filtered=mask===V1;
    if(filtered){
      const m=filterSummary(rows);
      if(valid&&m){
        const change=m.change==null?'':(m.change>=0?'giảm ':'tăng ')+num(Math.abs(m.change))+'%';
        view.append(el('h3','Dao động giữa các mẫu '+change),
          el('p','Trung vị '+num(m.a)+' → '+num(m.b)+' ADC · giảm ở '+m.better+'/'+rows.length+
          ' bước · mở khi giữ '+m.holdA+' / '+m.holdB+' lần · '+m.message));
      }
    }
    const columns=filtered?['Δ V0 (ADC)','Δ V1 (ADC)','Khóa V0 (s)','Khóa V1 (s)','Mở khi giữ V0 / V1']:['SD V0 (g)','SD B (g)','Khóa V0 (s)','Khóa B (s)','Mở V0 / B'];
    for(const title of ['Bước','Tải (kg)',...columns,'Mẫu khác cờ']){
      head.append(el('th',title));
    }
    const secs=n=>n==null?null:n/1000;
    for(const {r,a,b,diff} of rows){
      const tr=body.insertRow();
      for(const value of [r.step,r.g/1000,filtered?a.jitter:a.sd,filtered?b.jitter:b.sd,secs(a.locked),secs(b.locked),filtered?a.during+' / '+b.during:a.releases+' / '+b.releases,diff]){
        tr.append(el('td',typeof value==='string'?value:num(value)));
      }
    }
    view.append(table,el('p',filtered?'Δ là độ lệch chuẩn của chênh lệch hai mẫu liên tiếp sau giây đầu giữ tải. Khóa tính từ xác nhận, 0 nếu đã khóa. Chỉ đếm mở khi giữ. Mẫu khác cờ gồm cả đổi tải. Đạt chỉ xác nhận chuỗi dữ liệu và phát lại.':'B là nhánh thử đang chọn. SD là độ lệch chuẩn số đọc 5 giây cuối. Khóa tính từ mẫu đầu sau khi xác nhận, 0 nếu đã khóa, — nếu chưa khóa. Số lần mở và mẫu khác cờ tính cả lúc đổi tải. Số gam dùng K hiện tại để so sánh, chưa đánh giá độ chính xác.'));
  }
  draw(d.info.mask);
}
