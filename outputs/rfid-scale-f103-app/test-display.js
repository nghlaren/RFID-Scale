import {centerStats} from './test-center.js';
import {positionResult} from './test-diagnostics.js';
import {isDiagnostic,isTrace,makePlan} from './test-plans.js';

const $=id=>document.getElementById('qa'+id);
const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
const fmt=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:4});
export function diagnosticPreview(key){
  const diagnostic=isDiagnostic(key),drift=key==='drift3',zone=key==='zone';
  $('Options').hidden=!diagnostic;
  const center=key.startsWith('gd2_');
  $('ColdBox').hidden=key!=='gd2_03';
  $('AbsoluteBox').hidden=drift||center;
  $('RepeatBox').hidden=key==='corner'||drift||center;
  $('Absolute').checked=false;$('Rounds').value='1';
  $('Foot').textContent=diagnostic?'Dùng ADC thô, không thay đổi hệ số K. Giới hạn sàng lọc nội bộ tính theo tỷ lệ tín hiệu của tải 3 kg.':
    'App ghi số cân và EPC, xét từng bước rồi tải Excel khi kết thúc. Giao dịch thử dùng kho tạm riêng.';
  if(key==='gd3_all'){
    $('Foot').textContent='Không cần chạy riêng GĐ3-00 hay GĐ3-01. Khi đổi tải, bấm “Đã thả tay” ngay lúc tay rời mâm. Không TARE, RESET hoặc hiệu chuẩn giữa phiên.';
    return ['Đo nền và đặt trực tiếp 1 kg, 3 kg','Tăng từng phần đến 8,6 kg rồi dỡ theo thứ tự ngược','Kiểm tra thay đổi 100 g quanh mốc 2,5 kg','Thử 5 → 6 → 5 kg và hồi nền','Đối chiếu V0–V5 trên cùng dữ liệu'];
  }
  if(key==='gd3_01'){
    $('Foot').textContent='Ghi đủ từng mẫu. Mỗi lần đổi tải bấm “Đã thả tay” ngay khi tay rời mâm. Đợi app chuyển bước.';
    return makePlan(key).map(s=>s.title+' · '+s.duration/1000+' giây');
  }
  if(key==='gd3_00'){
    $('Foot').textContent='Ghi đủ mẫu ngay cả khi thay tải. Kết quả V0 trên cân giữ nguyên. Xem lại mọi cấu hình sau khi đo.';
    return ['Ghi nền trống 10 giây khi F103 báo ổn định','Đặt 3 kg tại tâm rồi dỡ hết','Đặt 1 kg, thêm 2 kg, bớt 2 kg, dỡ quả cuối','Bấm “Đã thả tay” mỗi lần đổi tải, giữ 30 giây theo hướng dẫn','Đối chiếu từng mẫu với V0 và nhánh thử'];
  }
  if(!diagnostic)return;
  if(key==='gd2_02'){
    $('Rule').textContent='Mỗi lần thay tải, kiểm tra đúng tổng khối lượng rồi bấm xác nhận. Giữ nguyên chiều mâm và không TARE.';
    return ['Ổn nhiệt 30 phút, đo nền 0 g','Tăng từ 100 g đến 8,6 kg, theo đúng tổ hợp trên màn hình','Giảm theo thứ tự ngược về 0 g','Đối chiếu đường thẳng, trễ và trôi ngắn tại 1 và 5 kg'];
  }
  if(key==='gd2_03'){
    $('Rule').textContent='Đánh dấu xác nhận khi cân còn tắt. Bấm Chờ bật nguồn rồi mới cấp nguồn USB. Mỗi mốc cần một lần bật nguội riêng.';
    $('Foot').textContent='App dùng thời gian F103 từ khi khởi động. Nếu USB đến muộn, app sẽ báo thiếu dữ liệu. Không đặt tải khi chưa được yêu cầu.';
    return ['Tắt và để cân nguội, chuẩn bị sẵn cụm 3 kg','Bấm Chờ bật nguồn, sau đó cắm USB-C','Giữ mâm trống đến khi có lệnh đặt tải','Đặt ngay 3 kg tại tâm, giữ 30 giây','Dỡ hết tải, chờ 60 giây'];
  }
  if(key==='gd2_04'){
    $('Rule').textContent='Bật quét RFID trước khi bắt đầu. Không dịch chuyển cân, quả 5 kg hoặc dây khi đổi chế độ.';
    return ['Ổn nhiệt 30 phút, cất thẻ','Mâm trống · quét trống, dừng, quét trống, quét thẻ A, quét trống','Đặt 5 kg tại tâm rồi lặp lại 5 cửa sổ trên','So sánh ADC và kiểm tra mã thẻ từng cửa sổ'];
  }
  if(center){
    $('Rule').textContent='Không TARE trong phiên. App tự ghi 10 lượt và xuất Excel, kể cả khi có lượt vượt ngưỡng.';
    return ['Chờ đủ 30 phút ổn nhiệt và ghi nền trống 60 giây','Đặt nhẹ 3 × 1 kg đúng tâm, thả tay ngay. Không cần bấm xác nhận','Giữ nguyên đến khi app báo dỡ sau 30 giây','Dỡ hết tải, để trống 60 giây. Lặp lại theo hướng dẫn đến lượt 10'];
  }
  $('Rule').textContent=drift?'Theo dõi độ trôi và thời điểm trở về nền trong ±0,0833 % liên tục 10 giây.':
    'Mặc định chỉ so ADC với tâm cùng vòng. Giới hạn lệch ±0,1667 %. Chờ 30 giây có tải và 30 giây trống cho mỗi lượt.';
  return ['Ổn nhiệt 30 phút từ khi bật F103','Ghi nền trống 60 giây',...(drift?[
    'Giữ 3 kg tại tâm trong 30 phút','Dỡ tải, chờ 10 phút để đo hồi zero'
  ]:zone?['Đo tại tâm, sau đó dịch 10, 20 và 30 mm','Mỗi mức đo sau → phải → trước → trái','Đo lại tâm, tìm các mốc liên tiếp đạt']:
  ['Đo tại tâm',key==='reverse'?'Trước trái → trước phải → sau phải → sau trái':'Sau trái → sau phải → trước phải → trước trái','Đo lại tâm để đối chiếu'])];
}

// Enlarged drawing of the central 80 mm. All offsets are relative to the
// centre of the cluster, viewed from the OLED side.
export function drawZone(s){
  const zone=s?.mm!=null&&s.kind==='point';
  $('Zoom').hidden=!zone;
  $('Plate').hidden=zone;
  if(!zone)return;
  const scale=2.3,dx=s.pos%3-1,dy=Math.floor(s.pos/3)-1;
  const x=120+scale*s.mm*dx,y=92+scale*s.mm*dy;
  $('Target').setAttribute('transform','translate('+x+' '+y+')');
}
export function displayResult(d){
  const node=$('Map');node.replaceChildren();node.hidden=true;
  if(!d.diagnostic||isTrace(d.plan))return;
  if(d.plan==='gd2_01'){
    const stats=centerStats(d);
    if(!stats.length)return;
    node.hidden=false;
    node.append(el('h3','Độ lặp lại theo thời điểm lấy mẫu'));
    const table=el('table',''),head=table.createTHead().insertRow(),body=table.createTBody();
    for(const name of ['Mốc','Biên độ TB (ADC)','Độ lệch chuẩn (ADC)','Khoảng biến thiên (%)','Đã ổn định tại mốc'])head.append(el('th',name));
    for(const v of stats){
      const row=body.insertRow();
      for(const name of [v.sec+' s',fmt(v.mean),v.sd==null?'—':fmt(v.sd),v.range==null?'—':fmt(v.range),v.stable+'/'+v.n])row.append(el('td',name));
      if(v.n===10&&v.sec===30)row.cells[3].className=v.ok?'qa-ok':'qa-bad';
    }
    node.append(table,el('p','Khoảng biến thiên = (lớn nhất − nhỏ nhất) / trung bình × 100%. Xét độ lặp tại 30 giây khi đủ 10 lượt. Các mốc sớm dùng để so sánh.'));
    return;
  }
  if(d.plan.startsWith('gd2_'))return;
  const result=positionResult(d);
  if(!result)return;
  node.hidden=false;
  const zone=d.plan==='zone';
  const actions=['Sau','Phải','Trước','Trái'];
  node.append(el('h3',zone?'Độ lệch tại các mốc quanh tâm':'Độ lệch ở bốn phần tư'));
  const table=document.createElement('table');
  const head=table.createTHead().insertRow();
  for(const h of [zone?'Mốc':'Vòng',...(zone?actions:['Sau trái','Sau phải','Trước phải','Trước trái'])])head.append(el('th',h));
  const body=table.createTBody();
  for(const n of zone?[10,20,30]:Array.from({length:result.rounds},(_,i)=>i+1)){
    const tr=body.insertRow();tr.append(el('th',zone?n+' mm':n));
    for(let i=0;i<4;i++){
      const batch=result.offsets.filter(p=>zone?p.mm===n&&p.direction===actions[i].toLowerCase():p.round===n);
      const p=zone?batch.reduce((a,b)=>Math.abs(b.shift)>Math.abs(a.shift)?b:a):batch[i];
      const cell=tr.insertCell();
      cell.textContent=fmt(p.shift)+' %';
      const ok=zone?batch.every(b=>b.state==='pass'):p.state==='pass';
      cell.className=ok?'qa-ok':'qa-bad';
      if(!ok)cell.append(el('small','Cần xem lại'));
    }
  }
  node.append(table);
  const hint=zone?'Mỗi ô ghi lượt có |Δ| lớn nhất. Chỉ tính các mốc liên tiếp đạt ở cả bốn hướng.':'Vị trí nhìn từ phía màn hình OLED.';
  node.append(el('p',!result.complete?'Chưa đủ số vòng. Chỉ hiển thị các vòng đã khép kín.':!result.referenceOK?'Mốc tâm chưa đạt. Đo lại tâm trước khi kết luận.':hint));
}
