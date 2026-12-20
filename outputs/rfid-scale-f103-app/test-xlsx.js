import {comparisonSheets} from './compare-report.js';
import {traceSheets} from './trace-export.js';
import {warmRows} from './test-warmup.js';
import parts from './test-layout.js';
import {plans,isTrace} from './test-plans.js';
import {verdict,statusText,summary} from './test-engine.js';

const enc=new TextEncoder();
const crcTable=Uint32Array.from({length:256},(_,i)=>{
  for(let bit=0;bit<8;bit++)i=(i>>>1)^((i&1)?0xedb88320:0);
  return i;
});
const u16=n=>[n&255,(n>>>8)&255],u32=n=>[...u16(n),...u16(n>>>16)];

// ZIP32. Emit rows in blocks so long sessions do not require one giant UTF-16 string.
async function archive(files){
  const out=[],dir=[];
  let offset=0,length=0;
  for(const [name,chunks] of files){
    const path=enc.encode(name);
    let crc=-1,size=0;
    const raw=[];
    for(const chunk of chunks){
      const bytes=enc.encode(chunk);
      for(let j=0;j<bytes.length;j++)crc=crcTable[(crc^bytes[j])&255]^(crc>>>8);
      size+=bytes.length;raw.push(bytes);
    }
    let blob=new Blob(raw),method=0;
    try{
      const stream=blob.stream().pipeThrough(new CompressionStream('deflate-raw'));
      blob=await new Response(stream).blob();method=8;
    }catch{/* ZIP STORE works on browsers without raw Deflate. */}
    const header=[...u16(20),0,0,...u16(method),0,0,33,0,...u32(~crc),...u32(blob.size),...u32(size),...u16(path.length),0,0];
    const local=Uint8Array.of(80,75,3,4,...header,...path);
    const central=Uint8Array.of(80,75,1,2,20,0,...header,...new Uint8Array(10),...u32(offset),...path);
    out.push(local,blob);dir.push(central);offset+=local.length+blob.size;length+=central.length;
  }
  return new Blob([...out,...dir,Uint8Array.of(80,75,5,6,0,0,0,0,...u16(dir.length),...u16(dir.length),...u32(length),...u32(offset),0,0)],
    {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const xml=v=>String(v).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').slice(0,32767).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function col(n){
  let s='';
  while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}
  return s;
}
function traceLayout(template,labels){
  const header=labels.map((name,i)=>'<x:c r="'+col(i+2)+'5" s="8" t="str"><x:v>'+xml(name)+'</x:v></x:c>').join('');
  const widths=labels.map((name,i)=>{
    const w=name==='Thao tác'?48:/Sự kiện|Đối chiếu/.test(name)?36:Math.max(16,name.length+7);
    return '<x:col min="'+(i+2)+'" max="'+(i+2)+'" width="'+w+'" customWidth="1"/>';
  });
  return template.replace(/(<x:row r="5"[^>]*>).*?<\/x:row>/,'$1'+header+'</x:row>')
    .replace(/<x:cols>.*?<\/x:cols>/,'<x:cols><x:col min="1" max="1" width="3" customWidth="1"/>'+widths.join('')+'</x:cols>');
}
function* fill(layout,rows,title,filterEnd){
  const [head,tail]=layout.replace('>RFID Scale<','>'+xml(title)+'<').split('@ROWS@');
  yield head;
  let buf='',i=5;
  for(const row of rows){
    i++;
    buf+='<x:row r="'+i+'" ht="14" customHeight="1">';
    row.forEach((v,j)=>{
      if(v==null||v==='')return;
      const r=col(j+2)+i;
      const inner=Number.isFinite(v)?'><x:v>'+v+'</x:v>':' t="inlineStr"><x:is><x:t>'+xml(v)+'</x:t></x:is>';
      buf+='<x:c r="'+r+'" s="2"'+inner+'</x:c>';
    });
    buf+='</x:row>';
    if(i%500===0){yield buf;buf='';}
  }
  yield buf;
  yield filterEnd&&i>5?tail.replace('</x:sheetData>','</x:sheetData><x:autoFilter ref="B5:'+filterEnd+i+'"/>'):tail;
}
const sec=t=>t==null?null:t/1000;
// The same four-sheet workbook is retained for saved sessions. Only new
// diagnostic sessions get ADC columns, percentages expressed in percentage points.
const diagColumns=[
  ['Bước',11,r=>r.step],['Nhóm',20,r=>r.group],['Thao tác',48,r=>r.title],
  ['Kết quả',20,r=>statusText[r.state]],['Diễn giải',78,r=>r.note],['Vòng',11,r=>r.round],
  ['Hướng',14,r=>r.direction],['Vị trí',26,r=>r.pos],['Cách tâm (mm)',19,r=>r.mm],
  ['Nền (ADC)',16,r=>r.zero],['Trung vị (ADC)',20,r=>r.raw],['Biên độ (ADC)',19,r=>r.signal],
  ['Mốc tâm (ADC)',20,r=>r.reference],['Lệch (%)',16,r=>r.shift],
  ['Δ 5 s cuối (%)',19,r=>r.tailChange],['Tâm cuối/đầu (%)',22,r=>r.closure],
  ['Nền sau dỡ (%)',20,r=>r.residual],['Từ (s)',15,r=>sec(r.start)],['Đến (s)',15,r=>sec(r.end)],
  ['Xác nhận (s)',18,r=>sec(r.confirmedAt)],['Bắt đầu đo (s)',20,r=>sec(r.measuredAt)],
  ['Bản tin đo',16,r=>r.n],['Δ 11–13 s (%)',19,r=>r.earlyShift],
  ['Sau hiệu chuẩn (g)',23,r=>r.kind==='point'?r.w:null],['Sai số sau HC (g)',22,r=>r.error]
];
const centerColumns=[
  ['Bước',10,r=>r.step],['Thao tác',37,r=>r.title],['Kết quả bước',19,r=>statusText[r.state]],
  ['Diễn giải',61,r=>r.note],['Lượt',10,r=>r.round],['Vào bước (s)',17,r=>sec(r.start)],
  ['Bắt đầu đo (s)',18,r=>sec(r.measuredAt)],['Kết thúc (s)',17,r=>sec(r.end)],
  ['Nền trước (ADC)',20,r=>r.zero],['ADC cuối kỳ',18,r=>r.raw],
  ...[3,5,10,30].map(n=>['Biên độ '+n+' s (ADC)',24,r=>r.marks?.[n].signal]),
  ...[3,5,10].map(n=>['Δ '+n+' so với 30 s (%)',24,r=>r.marks?.[n].delta]),
  ['Trôi cuối (%)',19,r=>r.tailChange],['Ổn định đầu (s)',22,r=>sec(r.firstStable)],
  ['Ổn định ở 3/5/10/30 s',28,r=>r.marks?[3,5,10,30].map(n=>Number(r.marks[n].stable)).join(' / '):null],
  ['Dư nền 30 s (%)',21,r=>r.residual30],['Dư nền 60 s (%)',21,r=>r.residual],
  ['So nền đầu (%)',21,r=>r.originShift],['Lần đo lại',16,r=>r.retries],['F103 đầu đo (ms)',23,r=>r.boardAt]
];
const surveyColumns=[
  ['Bước',9,r=>r.step],['Thao tác',35,r=>r.title],['Kết quả',18,r=>statusText[r.state]],
  ['Diễn giải',65,r=>r.note],['Tải (g)',12,r=>r.g],['Chiều',14,r=>r.direction],
  ['Từ (s)',13,r=>sec(r.start)],['Xác nhận (s)',18,r=>sec(r.confirmedAt)],
  ['Bắt đầu đo (s)',19,r=>sec(r.measuredAt)],['Đến (s)',14,r=>sec(r.end)],
  ['F103 đầu đo (ms)',23,r=>r.boardAt],['Số mẫu',14,r=>r.n],['Đo lại',11,r=>r.retries]
];
const sweepColumns=[...surveyColumns,
  ['Nền đầu (ADC)',22,r=>r.zero],['ADC cuối',18,r=>r.raw],['Biên độ (ADC)',20,r=>r.signal],
  ['Lệch (% dải)',18,r=>r.shift],['Trễ (% dải)',18,r=>r.h],['Ngưỡng (% dải)',21,r=>r.limit],
  ['ADC tại 5 s',18,r=>r.early],['ADC tại 30 s',18,r=>r.mid],['ADC tại 60 s',18,r=>r.drift==null?null:r.raw],
  ['Trôi ngắn (%)',20,r=>r.drift],['Trôi cho phép (%)',24,r=>r.drift==null?null:250/r.g],
  ['Thời gian ghi (s)',21,r=>r.n?sec(r.end-r.measuredAt):null]
];
const rfColumns=[...surveyColumns,
  ['Chế độ',13,r=>r.scan],['Thứ tự',12,r=>r.round],['TB (ADC)',17,r=>r.raw],['SD (ADC)',17,r=>r.sd],
  ['Đỉnh–đỉnh (ADC)',21,r=>r.pp],['Đỉnh–đỉnh (%)',20,r=>r.noise],['Mốc B (ADC)',21,r=>r.reference],
  ['Dịch TB (%)',18,r=>r.shift],['EPC',36,r=>r.epc],['Số báo thẻ',15,r=>r.hits],
  ['Chênh TB (ADC)',21,r=>r.shift==null?null:r.raw-r.reference],['Thời gian ghi (s)',21,r=>r.n?sec(r.end-r.measuredAt):null]
];
function diagnosticLayout(layout,columns){
  if(columns.length!==25)throw Error('Trang Từng bước cần đúng 25 cột từ B đến Z.');
  const header=columns.map(([name],i)=>'<x:c r="'+String.fromCharCode(66+i)+'5" s="8" t="str"><x:v>'+xml(name)+'</x:v></x:c>').join('');
  return layout.replace(/(<x:row r="5"[^>]*>).*?<\/x:row>/,'$1'+header+'</x:row>')
    .replace(/(<x:col min="(\d+)" max="\d+" width=")[^"]+"/g,(all,prefix,n)=>n>1?prefix+columns[n-2][1]+'"':all);
}
const decimal=n=>Number.isFinite(n)?Math.round(n*1e6)/1e6:n;
function diagnosticNotes(d){
  const z=d.diagnostic;
  if(d.plan==='gd2_02')return [
    ['GĐ2-02','Một vòng 0–8,6 kg','Các chỉ tiêu tính từ ADC. Chỉ thị gam dùng để kiểm tra sơ bộ bố trí tải.'],
    ['ADC cuối','Trung vị 5 giây cuối','Lấy đường thẳng nối nền đầu và 8,6 kg làm mốc.'],
    ['Lệch (% dải)','Dải tham chiếu 8,6 kg','100 × [(ADC − nền) / (ADC đỉnh − nền) − tải / 8600].'],
    ['Trễ (% dải)','Giảm trừ tăng','Cùng mốc tải, chia cho tín hiệu có dấu của 8,6 kg, nhân 100.'],
    ['Giới hạn nội bộ','Lệch và trễ','Trị tuyệt đối tối đa 100 × 2,5 / 8600 đến 2,5 kg, trên đó 100 × 5 / 8600.'],
    ['Trôi 1 và 5 kg','So 60 s với 5 s','Trung vị 5 s cuối trừ 5 s đầu, chia cho tín hiệu đầu đã trừ nền, nhân 100.'],
    ['Trôi cho phép (%)','100 × 2,5 / tải (g)','Chỉ khảo sát ngắn. Chưa xác minh độ chính xác tuyệt đối.']
  ];
  if(d.plan==='gd2_04')return [
    ['GĐ2-04','B, A, B, C, B','A dừng quét, B quét trống, C quét thẻ A. Mỗi lần chờ 5 s rồi ghi 60 s.'],
    ['Mốc so sánh','Nội suy theo thời gian','Lấy trung bình ADC của hai lần B kề, nội suy tại lúc bắt đầu A hoặc C.'],
    ['Dịch TB (%)','So với quét trống','100 × (TB cửa sổ − mốc B) / chênh TB 5 kg với 0 g khi quét trống.'],
    ['Dao động (%)','Đỉnh–đỉnh','100 × (ADC lớn nhất − nhỏ nhất) / biên độ 5 kg. SD là độ lệch chuẩn mẫu.'],
    ['Ngưỡng nội bộ (%)',0.05,'Áp dụng cho |dịch TB| và dao động. Có thể gồm ảnh hưởng trôi theo thời gian.'],
    ['Kiểm tra EPC','Cần cùng thẻ A','C có ít nhất 2 báo cùng EPC mỗi cửa sổ. A và B không có báo thẻ.']
  ];
  if(d.plan==='gd2_03')return [
    ['GĐ2-03','Một lần bật nguội','F103 tính từ khởi động. Thời điểm hoàn tất TARE và sẵn sàng là lần đầu app thấy.'],
    ['Mốc tải','Cụm 3 kg tại tâm','Dải nhận tải 2700–3300 g. Nhận sau mốc trên 2 giây thì cần kiểm tra lại thao tác.'],
    ['Nền đầu','Trung vị ADC','Mẫu trống ổn định trong 1 giây trước lệnh đặt. Tối thiểu 2 mẫu.'],
    ['Thời gian','Theo F103','Ổn định đầu tính từ lúc nhận tải. Từ, đến và bắt đầu đo tính từ đầu phiên app.'],
    ['Đáp ứng','Trừ nền, lấy trị tuyệt đối','Trung vị 1 s tại các mốc. Cờ ổn định 1 là có, 0 là chưa.'],
    ['So khi ấm','Tham khảo','Dùng TB của GĐ2-01 thật gần nhất đủ 10 lượt nếu có. Cần cùng cân, bố trí và tải.'],
    ['Trôi và hồi nền (%)',decimal(250/3000),'Trôi giữa hai khoảng 5 s cuối và dư nền 5 s cuối sau dỡ so với biên độ ở 30 s.']
  ];
  if(d.plan==='gd2_01')return [
    ['GĐ2-01','ADC tương đối','Đặt cùng cụm 3 kg tại tâm. Không dùng K để đánh giá độ chính xác theo gam.'],
    ['Nhận tải','2.700 đến 3.300 g','Chỉ thị dùng để phát hiện tải. Mốc 0 là mẫu đầu trong dải được duy trì.'],
    ['Đồng hồ','F103 (ms)','Cột F103 đầu đo là mốc 0. Các cột thời gian phiên tính từ lúc bắt đầu trên máy tính.'],
    ['Biên độ từng mốc','Số đếm ADC','Trị tuyệt đối của chênh trung vị 1 giây kết thúc tại mốc và nền trước tải.'],
    ['Nền trước tải','ADC cục bộ','Nền cuối bước trống, cập nhật bằng mẫu trống ổn định khi chờ đặt tải.'],
    ['ADC cuối kỳ','Trung vị','10 giây cuối nền đầu phiên, 5 giây cuối mỗi lần giữ tải hoặc dỡ.'],
    ['Ổn định','1 có, 0 chưa','Cờ F103 tại từng mốc. Thời gian ổn định đầu tính từ nhận tải, trống nếu chưa có.'],
    ['Độ lặp 30 s (%)',decimal(100*5/3000),'(Max − min) / TB × 100 trên 10 lượt. Mốc sớm chỉ để so sánh.'],
    ['Trôi cuối (%)',decimal(100*2.5/3000),'Biên độ 25–30 s trừ 20–25 s, chia cho biên độ mốc 30 s. Xét trị tuyệt đối.'],
    ['Hồi nền (%)',decimal(100*2.5/3000),'Xét |dư nền 60 s|. Trừ nền trước tải, chia cho tín hiệu tải có dấu tại 30 s.'],
    ['So nền đầu (%)','Theo dõi tích lũy','Trung vị 5 giây cuối hồi nền so với nền đầu phiên, cùng mẫu số với dư nền.'],
    ['Đơn vị tỷ lệ','Điểm phần trăm','0,1 trong cột (%) nghĩa là 0,1%. So ngưỡng nội bộ trước làm tròn.'],
    ['Phạm vi','Sàng lọc nội bộ','Đạt khi đủ 10 lượt, đạt độ lặp, mọi lượt đạt trôi cuối và hồi nền.']
  ];
  return [
    ['Phương pháp',z.absolute?'ADC và kiểm chứng gam':'ADC tương đối','K lưu để truy vết. Cột cân của bản tin gốc chỉ là chỉ thị của thiết bị.'],
    ['Đơn vị tỷ lệ','Điểm phần trăm','Ví dụ 0,1 trong cột (%) tương ứng 0,1 %. Ngưỡng xét trên dữ liệu chưa làm tròn.'],
    ...(d.plan==='drift3'?[
      ['Giữ 3 kg','30 phút','Trung vị trượt 1 s. Mốc đầu lấy trong giây đầu tiên sau ổn định.'],
      ['Trôi cho phép (%)',decimal(100*2.5/3000),'Trị tuyệt đối lớn nhất. Thay đổi từ phút 15 đến 30 tối đa 0,03333 %.'],
      ['Hồi zero','10 phút','So với nền đầu. Xét ±0,08333 % liên tục trong 10 giây cuối.'],
      ['Thời điểm dỡ tải (s)',sec(z.unload),'Từ đầu phiên đến khi tín hiệu trở lại gần nền.']
    ]:[
      ['Cụm 3 × 1 kg','30 giây mỗi vị trí','Lấy trung vị 5 giây cuối, trừ nền cục bộ. Mốc là trung bình hai tâm cùng vòng.'],
      ['Ngưỡng vị trí (%)',decimal(100*5/3000),'Cả độ lệch vị trí và độ thay đổi tâm đầu–cuối.'],
      ['Trôi cuối lượt (%)',decimal(100*2.5/3000),'So hai khoảng 5 giây cuối. Vượt ngưỡng thì cần đo lại.'],
      ['So sánh sớm','11–13 giây','Tính từ lần cuối vượt 90 % tín hiệu. Chỉ để đối chiếu, không dùng xét đạt.'],
      ['Đối chiếu gam',z.absolute?'Đã bật, ±5 g':'Đã tắt','Chỉ bật sau khi người thử xác nhận đã hiệu chuẩn.']
    ]),
    ['Phạm vi','Sàng lọc nội bộ','Tải và tọa độ do người thử xác nhận. Chỉ kết luận tại các điểm đã đo.']
  ];
}
export function workbook(d,mask){
  const trace=d.plan==='gd3_all'?comparisonSheets(d):isTrace(d.plan)?traceSheets(d,mask??d.info.mask):null;
  const source=d.demo?'MÔ PHỎNG':'THIẾT BỊ THẬT';
  const overview=[
    ['Nguồn',source,d.demo?'Dữ liệu sinh tự động. Không dùng để đánh giá mẫu thật.':'USB-C · F103 v1 · thời gian tính từ khi bắt đầu phiên'],
    ['Kết luận',statusText[verdict(d)],d.reason|| (d.status==='running'?'Phiên chưa kết thúc.':'Chỉ trong phạm vi các bước đã thử. Chưa phê duyệt xuất xưởng.')],
    ['Bài thử',plans[d.plan][0]],['Mã phiên',d.id],['Bắt đầu (UTC)',d.start],['Thời lượng (s)',sec(d.elapsed),d.demo?'Thời gian mô phỏng':''],
    ['Trạng thái phiên',statusText[d.status],d.status==='running'||d.status==='stopped'?d.current:''],
    ['Bước đã đạt',d.results.filter(r=>r.state==='pass').length,'Tổng '+d.total+' bước, gồm cả các bước chuẩn bị.'],
    ['Bản tin cân',d.frames.length,trace?'Một hàng mỗi lần đọc HX711, gồm cả khi đổi tải.':'Tính cả bản tin lặp. Mỗi mẫu ADC chỉ được dùng tối đa một lần.'],
    ['Báo thẻ',d.tags.length],['Anten',d.info.ports,d.info.power],['EPC A',d.A],['EPC B',d.B],
    ['K ban đầu (count/g)',d.k0==null?null:d.k0/1000],['K đề xuất (count/g)',d.candidate==null?null:d.candidate/1000],
    ['K đã lưu (count/g)',d.k1==null?null:d.k1/1000,'Chỉ ghi khi có xác nhận lưu trong phiên.'],
    ...warmRows(d),
    ...(d.resumptions??[]).map(a=>['Tiếp tục bước '+a.step,a.id,'Gián đoạn '+sec(a.gap)+' s sau khi chờ dỡ tải quá hạn. Đo lại nền 30 s.']),
    ...summary(d).map(row=>row.map(decimal)),
    ...(trace?trace.notes:d.diagnostic?diagnosticNotes(d):[
    ['Đối chiếu','Khối lượng danh nghĩa','±2,5 g đến 2.500 g, ±5 g trên 2.500 g. Giới hạn thử nội bộ.'],
    ['Lệch góc','Δ so với tâm đầu vòng','Trước hiệu chuẩn chỉ xét Δ. Sau hiệu chuẩn xét cả sai số.'],
    ['Trễ và độ trôi','Trễ = giảm − tăng','Giữ tải 30 phút xét Δ cuối − đầu và 15 phút cuối.'],
    ['Thời gian khóa','Chỉ ghi sau khi thấy mất ổn định','Giá trị từ F103. Ô trống khi chưa xác nhận được chuyển trạng thái.'],
    ['Đơn vị','1 dg = 0,1 g · 1 ds = 0,1 s','SD là độ lệch chuẩn mẫu. P–P là khoảng lớn nhất trừ nhỏ nhất.'],
    ['RFID','Đúng riêng trong 3 giây','Ít nhất 2 báo A, không có EPC khác. P95 tính trên các lượt có báo A thứ hai.'],
    ['Phạm vi','Thử nghiệm nội bộ','Vị trí và quả cân do người thử xác nhận. Chưa xác minh chứng chỉ quả cân.']])
  ];
  const columns=({gd2_01:centerColumns,gd2_02:sweepColumns,gd2_03:centerColumns,gd2_04:rfColumns})[d.plan]??diagColumns;
  const results=trace?trace.rows:d.diagnostic?d.results.map(r=>columns.map(([, ,get])=>decimal(get(r)))):d.results.map(r=>[r.step,r.group,r.title,statusText[r.state],r.note,r.round,r.direction,r.pos,r.g,r.w,r.error,r.limit,r.delta,r.h,r.lock,r.hits,r.epc,sec(r.start),sec(r.end),sec(r.confirmedAt),r.n,r.mean,r.sd,r.range,r.late]);
  const sheets=[overview,results,trace?trace.records:d.frames.slice(),d.tags.slice()];
  const title='RFID Scale · '+source+' · '+d.id;
  return archive(Object.entries(parts).map(([name,layout])=>{
    const id=name.match(/worksheets\/sheet(\d+)\.xml/);
    if(trace&&(id?.[1]==='2'||id?.[1]==='3')){
      const labels=id[1]==='2'?trace.steps:trace.frames;
      return [name,fill(traceLayout(layout,labels),sheets[Number(id[1])-1],title,col(labels.length+1))];
    }
    if(id?.[1]==='2'&&d.diagnostic)layout=diagnosticLayout(layout,columns);
    return [name,id?fill(layout,sheets[Number(id[1])-1],title,[null,null,'Z','S','E'][Number(id[1])]):[layout]];
  }));
}
export async function download(d,mask){
  const blob=await workbook(d,mask);
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download='RFID_'+d.plan+'_'+d.id+(mask==null?'':'_B'+mask)+'.xlsx';
  a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
