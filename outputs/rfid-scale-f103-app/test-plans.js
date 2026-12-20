// Test definitions are data. The same steps drive the operator view, acquisition and export.
// IDs with archived test workbooks. Other definitions remain readable for old sessions.
export const recordedPlans = Object.freeze([
  'gd3_all','qt','gd3_00','gd2_01','gd2_02','gd2_04','drift3','reverse','zone','corner'
]);
export const plans = {
  gd3_all: ['GĐ3 · So sánh V0–V5 trong một phiên','1 quả 5 kg, 3 quả 1 kg, 1 quả 500 g và 1 quả 100 g. Giữ mâm trống, dây chùng và cất thẻ.','27 bước trong một phiên, khoảng 10–12 phút. F103 chạy lần lượt cả 6 phiên bản trên từng mẫu. Bảng V5 lấy từ GĐ2-02. Không thay K.'],
  qt: ['QT-01 · Kiểm tra sau lắp ráp', 'Quả 5 kg, ba quả 1 kg, quả 100 g, rổ gắn thẻ A, thẻ B và thước 30 cm.', 'Nhiễu nền, lệch góc, hiệu chuẩn 5 kg, kiểm chứng và thử nhập xuất bằng RFID.'],
  gd3_01: ['GĐ3-01 · V1 lọc nhiễu so với V0','Ba quả 1 kg, đặt cân đối quanh tâm. Cất thẻ, cố định dây. Giữ nguyên K và không TARE, RESET.','Một vòng 7 bước, 115 giây giữ tải và mâm trống, khoảng 3 phút cả thao tác. F103 chạy V1 song song. Số cân chính vẫn là V0.'],
  gd3_00: ['GĐ3-00 · Đối chứng V0 và phát lại ADC','Ba quả 1 kg và dấu tâm mâm. Cất thẻ, cố định dây. Không TARE, RESET hoặc chỉnh K trong phiên.','Kiểm tra từng mẫu F103 và phát lại trên cùng ADC. Khoảng 4 phút. Chỉ đánh giá dữ liệu chẩn đoán, chưa xét sai số gam.'],
  gd2_01: ['GĐ2-01 · Lặp tại tâm · 3 kg', 'Ba quả 1 kg, dấu tâm mâm. Cố định đường dây và để dây chùng. Giữ nguyên cách xếp quả, không chạm bàn.', '10 lượt tự động, khoảng 16 phút sau ổn nhiệt cộng thời gian thao tác. App ghi ADC ở giây 3, 5, 10 và 30, sau đó đo hồi nền 60 giây.'],
  gd2_02: ['GĐ2-02 · Tăng giảm tải · 0–8,6 kg','Toàn bộ 6 quả cân. Chỉ đặt khi bố trí chắc chắn, cân đối quanh tâm.','Một vòng tăng rồi giảm, 29 lần ghi. Giữ 30 giây mỗi mốc, riêng 1 và 5 kg giữ 60 giây. Khoảng 20–30 phút.'],
  gd2_03: ['GĐ2-03 · Khởi động nguội · 3 hoặc 5 s','Cụm 3 × 1 kg. Dùng Chrome đã cấp quyền USB cho cân. Để cân nguội về nhiệt độ môi trường.','Mỗi phiên đo một lần bật nguồn. Tắt nguồn cân, chọn mốc và bật chế độ chờ trước khi cấp nguồn. Không dùng RESET thay bật nguội.'],
  gd2_04: ['GĐ2-04 · Ảnh hưởng RFID lên ADC','Quả 5 kg, một thẻ A và cữ giữ thẻ độc lập, không chạm mâm.','10 cửa sổ × 60 giây, khoảng 11–15 phút. App đổi chế độ quét khi bạn xác nhận bố trí.'],
  drift3: ['Độ trôi và hồi zero · 3 kg', 'Ba quả 1 kg. Giữ máy tính thức và không chạm bàn khi đang đo.', 'Ghi nền 1 phút, giữ tải 30 phút, dỡ tải và theo dõi hồi zero 10 phút. Dùng ADC thô.'],
  reverse: ['Lệch góc ngược · 3 kg', 'Ba quả 1 kg. Đánh dấu tâm và tâm bốn phần tư như bài thuận.', 'Đi ngược từ góc trước trái. So sánh tín hiệu đã trừ nền với hai lần đặt ở tâm.'],
  zone: ['Vùng cân tại tâm · 3 kg', 'Ba quả 1 kg và thước. Đánh dấu các mốc cách tâm 10, 20, 30 mm theo bốn hướng.', 'Dịch tâm cụm quả theo từng mốc. App tìm khoảng dịch chuyển liên tiếp đạt ở cả bốn hướng.'],
  verify: ['Kiểm chứng nhanh · Giữ nguyên hệ số', 'Quả 100 g, ba quả 1 kg và quả 5 kg.', 'Đối chiếu tại tâm từ 0 đến 5 kg, không ghi Flash.'],
  corner: ['Lệch góc · 3 vòng', 'Ba quả 1 kg. Đánh dấu tâm và bốn vị trí đối xứng trên mâm.', 'Đi thuận từ góc sau trái. So sánh tín hiệu đã trừ nền với hai lần đặt ở tâm.'],
  ramp: ['Tăng và giảm tải · 3 vòng', 'Toàn bộ 6 quả cân. Chỉ thử khi mâm cho phép tải 8,6 kg và đặt được chắc chắn.', '15 mốc tới 8,6 kg. So sánh cả hai chiều tại cùng khối lượng.'],
  cumulative: ['Cộng dồn tải · 3 vòng', 'Toàn bộ 6 quả cân. Cần bố trí chắc chắn đến 8,6 kg.', 'Giữ nguyên cụm, lần lượt thêm rồi bớt quả. Không đổi quả giữa các mốc.'],
  repeat: ['Độ lặp lại · 30 lượt', 'Ba quả 1 kg và quả 5 kg.', 'Đặt lại độc lập 10 lần mỗi mức 1, 3 và 5 kg.'],
  creep: ['Độ trôi và hồi zero · 40 phút', 'Một quả 5 kg. Giữ bàn cân yên, tắt chế độ ngủ của máy tính.', 'Giữ tải 30 phút rồi theo dõi mâm trống 10 phút.'],
  height: ['RFID · Độ cao thẻ', 'Thẻ A và cữ phi kim từ 0 đến 50 cm.', 'Đặt thẻ ở tâm, đo 10 lượt mỗi độ cao. Giữ nguyên hướng và vật liệu.'],
  angle: ['RFID · Hướng thẻ', 'Thẻ A, cữ cố định và thước đo góc.', 'So sánh bốn hướng thẻ tại tâm. Đo 10 lượt mỗi hướng.'],
  tare: ['Trừ bì · Nút cân và app', 'Một rổ rỗng trên 20 g và một quả 1 kg. Cất hết các thẻ khác.', 'Mỗi cách trừ bì thử 3 lần mâm trống và 3 lần có rổ, kèm kiểm tra tải tịnh.'],
  cycles: ['Nhập xuất thử · 30 chu trình', 'Rổ gắn A trên 20 g, ba quả 1 kg và một quả 5 kg.', 'Thử chốt cân, nhập và xuất trong kho tạm. 10 lượt mỗi mức tải tịnh.'],
  interference: ['Ảnh hưởng RFID lên số cân · 18 lần', 'Quả 5 kg, thẻ A gắn trên cữ độc lập, không chạm mâm.', 'So sánh dừng quét, quét trống và quét có thẻ trong từng khoảng 60 giây.'],
  outside: ['RFID · Nhiễu từ bốn phía', 'Thẻ A ở tâm mâm, thẻ B và thước đo từ mép mâm.', '10 lần mỗi cạnh ở 10, 30, 50 và 100 cm. Chỉ được nhận A.'],
  rfid: ['RFID · Vùng đọc trên mâm', 'Thẻ A. Đánh dấu lưới 3 × 3, giữ nguyên hướng và độ cao thẻ.', '10 lần mỗi điểm, 3 giây mỗi lần. Ghi cả những lần không đọc được.']
};
export const needsRF=key=>['qt','rfid','height','angle','cycles','outside','interference','gd2_04'].includes(key);
export const positions=['góc sau trái','giữa cạnh sau','góc sau phải','giữa cạnh trái','tâm','giữa cạnh phải','góc trước trái','giữa cạnh trước','góc trước phải'];
export const tol=g=>g<=2500?2.5:5;
export function weights(g){
  const a=[];
  for(const n of [5000,1000,500,100]){
    const k=Math.floor(g/n);
    if(k)a.push((k>1?k+' × ':'')+(n<1000?n+' g':n/1000+' kg'));
    g%=n;
  }
  return a.join(' + ')||'Mâm trống';
}
export const isDiagnostic=key=>['corner','reverse','zone','drift3','gd2_01','gd2_02','gd2_03','gd2_04'].includes(key);
export const isTrace=key=>key==='gd3_00'||key==='gd3_01'||key==='gd3_all';
export function comparisonPlan(){
  // Each change uses only available weights. No rearrangement of the previous load.
  const masses=[0,3000,0,1000,3000,1000,0,100,600,1600,2600,3600,8600,3600,2600,1600,600,100,0,2500,2600,2500,0,5000,6000,5000,0];
  return masses.map((g,i)=>{
    const before=masses[i-1]??0;
    const title=!i?'Để mâm trống':!g?'Dỡ hết tải':(before===0?'Đặt ':g>before?'Thêm ':'Bớt ')+weights(Math.abs(g-before));
    const seconds=i<7?V1_SECONDS[i]:i===26?30:g===0?20:g===8600?20:15;
    const section=i<7?'Đặt trực tiếp và đổi tải':i<19?'Tăng và giảm đến 8,6 kg':i<23?'Hai bên mốc 2,5 kg':'Tải 5 và 6 kg';
    return {kind:'trace',g,title,group:section+' · '+seconds+' s',duration:seconds*1000,pos:g?4:null,
      action:i?'Đã thả tay':null,
      hint:i&&!g?'Dỡ hết các quả. Bấm “Đã thả tay” ngay khi tay rời mâm.':i?'Sau thao tác · '+weights(g)+' ('+g.toLocaleString('vi-VN')+' g). Giữ cân đối ở tâm, bấm ngay khi tay rời mâm.':'App tự ghi nền. Các bước sau chỉ thêm hoặc bớt theo hướng dẫn.'};
  });
}
// Short screening only. The original 30 s holds remain available as GĐ3-00.
export const V1_SECONDS=[10,10,17,11,30,15,22];
export function makePlan(key,options={}){
  if(key==='gd3_all')return comparisonPlan();
  if(isTrace(key))return [
    [0,'Để mâm trống'],[3000,'Đặt cả 3 quả vào tâm'],[0,'Dỡ cả 3 quả'],
    [1000,'Đặt 1 quả vào tâm'],[3000,'Thêm 2 quả, giữ quả đang trên mâm'],
    [1000,'Bớt 2 quả, giữ lại 1 quả ở tâm'],[0,'Dỡ quả cuối cùng']
  ].map(([g,title],i)=>({g,title,group:(key==='gd3_01'?'GĐ3-01 · ':'GĐ3-00 · ')+g/1000+' kg',kind:'trace',pos:g?4:null,
    duration:key==='gd3_01'?1000*V1_SECONDS[i]:i?30000:10000,action:i?'Đã thả tay':null,
    hint:i?'Bố trí cân đối quanh tâm. Bấm ngay khi đã rời tay, không cần chờ báo ổn định.':'Chờ ghi nền 10 giây. Không chạm mâm hoặc dây.'}));
  const list=[];
  let group='Chuẩn bị';
  const add=(kind,title,hint,opt={})=>list.push({kind,title,hint,group,...opt});
  const empty=(quiet=false)=>add('empty','Dỡ hết tải'+(quiet?' và cất thẻ':''),'Giữ mâm trống ít nhất 1 giây. Không trừ bì.'+(quiet?' Đặt các thẻ ngoài vùng đọc hơn 2 giây.':''),{quiet});
  const clear=()=>add('clear','Đưa thẻ ra xa anten','Chờ hết EPC cũ trong hơn 2 giây.');
  const tag=id=>add('tag','Đưa riêng thẻ '+id+' vào vùng đọc',id==='A'?'Dùng thẻ A gắn trên rổ. Cất các thẻ khác.':'B phải khác A. Giữ thẻ đứng yên.',{id});
  const mass=(g,meta={})=>add('mass',g?'Đặt '+weights(g)+' tại tâm':'Để mâm trống', (meta.direction?'Điều chỉnh tổng tải theo chiều '+meta.direction+'. ':'')+'Thả tay và chờ số ổn định. Không trừ bì.',{g,pos:g?4:null,limit:tol(g),...meta});
  if(key==='gd2_03'){
    const target=options.target===5?5:3;
    group='GĐ2-03';
    add('cold','Giữ mâm trống, chờ tín hiệu','Chỉ đặt tải sau khi app yêu cầu. Không nhấn TARE hoặc RESET.',{duration:target*1000});
    add('centerLoad','Đặt ngay 3 × 1 kg tại tâm','Thả tay ngay, giữ nguyên 30 giây. App ghi riêng thời điểm đủ tải và ổn định.',{pos:4,g:3000,duration:30000});
    add('centerRest','Dỡ hết tải, để trống 60 giây','Không chạm cân, không trừ bì.',{duration:60000});
    return list;
  }
  add('warm','Để mâm trống, cất các thẻ','App tính 30 phút từ lúc cấp nguồn. Nếu cân đã đủ ấm từ trước, bạn có thể bỏ qua thời gian chờ còn lại.');
  if(key==='qt')add('noise','Giữ mâm trống trong 60 giây','Không trừ bì, không tỳ tay lên bàn. App đo độ dao động đỉnh–đỉnh, giới hạn 1 g.',{duration:60000});
  if(key==='gd2_02'){
    group='GĐ2-02';
    const up=[0,100,500,1000,2000,2500,2600,3000,3600,5000,6000,7000,8000,8500,8600];
    for(const direction of ['tăng','giảm']){
      for(const g of direction==='tăng'?up:up.slice(0,-1).reverse()){
        const duration=[1000,5000].includes(g)?60000:30000;
        add('sweep',g?'Tổng tải '+g.toLocaleString('vi-VN')+' g':'Để mâm trống',
          (g?'Dùng '+weights(g)+'. Đặt đúng tổng tải tại tâm rồi xác nhận. ':'Dỡ tất cả quả cân. ')+
          'Giữ yên '+duration/1000+' giây, không TARE.',{g,direction,pos:g?4:null,duration,action:g?'Đã đặt đúng tổng tải':null});
      }
    }
    return list;
  }
  if(key==='gd2_04'){
    group='GĐ2-04';
    for(const g of [0,5000])for(const [i,scan] of [...'BABCB'].entries()){
      const label={A:'Dừng quét',B:'Quét trống',C:'Quét thẻ A'}[scan];
      add('rfWindow',label+' · '+weights(g),(g?(i?'Giữ nguyên 5 kg. ':'Đặt 5 kg tại tâm. '):'Để trống mâm. ')+
        (scan==='C'?'Đưa riêng thẻ A vào cữ. ':'Cất mọi thẻ xa anten. ')+'Xác nhận để app chuyển chế độ, chờ 5 giây rồi ghi 60 giây.',
        {g,pos:g?4:null,scan,round:i+1,duration:60000,action:'Đã bố trí · '+label});
    }
    return list;
  }
  if(isDiagnostic(key)){
    const drift=key==='drift3',zone=key==='zone';
    group=key==='gd2_01'?'GĐ2-01':drift?'Độ trôi · 3 kg':zone?'Vùng tâm':'Lệch góc';
    add('baseline','Để mâm trống 60 giây','Chờ app ghi nền. Không trừ bì trong suốt bài đo.',{duration:60000});
    if(key==='gd2_01'){
      for(let round=1;round<=10;round++){
        add('centerLoad','Đặt 3 × 1 kg đúng tâm','Đặt nhẹ cả cụm, thả tay ngay. App tự nhận tải. Chờ thông báo dỡ, không bấm TARE.',
          {round,pos:4,g:3000,duration:30000});
        add('centerRest','Dỡ hết tải, chờ 60 giây','Nhấc cả ba quả khỏi mâm. Không chạm cân, không trừ bì. App tự nhận mâm trống.',
          {round,duration:60000});
      }
    }else if(drift){
      add('drift','Đặt 3 × 1 kg tại tâm','Thả tay và xác nhận. Giữ nguyên tải suốt 30 phút, kể cả khi số cân thay đổi.',{pos:4,g:3000,action:'Đã đặt đủ 3 kg',duration:1800000});
      add('recover','Dỡ hết 3 kg, để mâm trống','App tự nhận lúc dỡ và ghi liên tục 10 phút. Không bấm TARE.',{duration:600000});
    }else{
      const rounds=key==='corner'||options.rounds===3?3:1;
      for(let round=1;round<=rounds;round++){
        const center={pos:4,mm:zone?0:null,condition:'Tâm'};
        const offsets=zone?[10,20,30].flatMap(mm=>[1,5,7,3].map((pos,i)=>{
          const direction=['sau','phải','trước','trái'][i];
          return {pos,mm,direction,condition:mm+' mm về '+direction};
        })):(key==='reverse'?[6,8,2,0]:[0,2,8,6]).map(pos=>({pos,condition:positions[pos]}));
        const points=[center,...offsets,center];
        points.forEach((point,i)=>{
          const last=i===points.length-1;
          const target=point.mm?'lệch tâm '+point.condition:'tại '+positions[point.pos];
          add('point','Đặt 3 × 1 kg '+target,
            (zone?'Căn tâm cụm theo dấu, giữ nguyên cách xếp quả. ':'Đặt cụm gọn tại tâm mâm hoặc tâm phần tư đã đánh dấu. ')+
            'Thả tay, bấm xác nhận và giữ yên 30 giây.',
            {...point,round,g:3000,base:i===0,last,duration:30000,action:'Đã đặt đúng vị trí'});
          add('rest','Dỡ hết tải, chờ 30 giây','Đợi tín hiệu về gần nền. Không trừ bì, không đặt tải mới khi đang đếm.',{round,duration:30000});
        });
      }
    }
    return list;
  }
  if(key==='qt'){
    group='Lệch góc';
    const round=1;
    [4,0,2,8,6,4].forEach((pos,i)=>{
        add('corner','Đặt 3 × 1 kg tại '+positions[pos], 'Đặt cụm gọn tại '+(pos===4?'tâm mâm':'tâm phần tư đã đánh dấu')+'. '+(i?'So với tâm đầu vòng, cho phép lệch 5 g.':'Lấy mốc so sánh cho vòng này.'),{pos,round,base:!i,g:3000,limit:5,action:'Đã đặt đúng vị trí'});
        empty();
    });
    group='Hiệu chuẩn';
    add('zero','Kiểm tra lại mâm trống','Bốn chân vững, dây không kéo, vỏ không cạ. Thả tay. App sẽ bắt đầu hiệu chuẩn 5 kg và lấy mốc 0.',{action:'Lấy mốc không tải'});
    add('span','Đặt duy nhất quả 5 kg tại tâm','Chờ hết rung rồi xác nhận. Giữ nguyên tải khi bo mạch thu 32 mẫu.',{action:'Lấy mốc 5 kg',pos:4,g:5000});
    add('save','Xác nhận đúng quả 5 kg','Kiểm tra lại khối lượng. Nút này ghi hệ số mới vào Flash của cân. Nếu đặt sai, hãy dừng phiên.',{action:'Lưu hệ số vào cân',pos:4,g:5000});
  }
  if(key==='qt'||key==='verify'){
    group='Kiểm chứng';
    mass(0);
    for(const g of [100,1000,3000,5000]){mass(g);if(g!==5000)empty();}
    mass(0);
  }
  if(key==='qt'){
    group='RFID và kho';
    clear();tag('A');clear();tag('B');
    for(const outside of [false,true]){
      empty(true);
      add('negative',outside?'Đặt B cách mép trước 30 cm, đặt 1 kg ở tâm':'Đặt 1 kg không gắn thẻ tại tâm','Cất '+(outside?'A':'cả A và B')+'. Giữ yên. Trong 3 giây sau ổn định, không được đọc EPC hoặc mở khóa lưu.',{outside,g:1000,pos:4,limit:2.5,action:'Đã bố trí đúng'});
    }
    empty(true);
    add('tare','Đặt rổ A rỗng tại tâm','Khi rổ ổn định, nhấn ngắn rồi thả nút TARE trên cân. Không giữ quá 3 giây. Để nguyên rổ.',{basket:true,pos:4,g:0,limit:2.5});
    add('pair','Thêm 1 kg vào rổ A','Giữ rổ trên mâm. App kiểm tra đúng một EPC A và tự thử nhập, xuất trong kho tạm.',{g:1000,limit:2.5,pos:4});
    add('tare','Nhấc cả rổ, cất hết thẻ','Đợi mâm trống, nhấn ngắn rồi thả TARE trên cân để trả về 0 g.',{g:0,limit:2.5});
  }
  if(key==='cycles'){
    group='Kho thử';
    clear();tag('A');empty(true);
    add('tare','Đặt rổ A rỗng ở tâm','Khi ổn định, nhấn ngắn rồi thả TARE trên cân. Giữ nguyên rổ.',{basket:true,pos:4,g:0,limit:2.5});
    for(const g of [1000,3000,5000])for(let round=1;round<=10;round++){
      add('pair','Thêm '+weights(g)+' vào rổ A','Giữ rổ tại tâm. App tự kiểm tra A, số tịnh và giao dịch thử.',{round,g,limit:tol(g),pos:4});
      add('empty','Nhấc quả cân ra, giữ lại rổ','Đợi số tịnh về gần 0 g.',{round});
    }
    add('tare','Nhấc rổ và cất thẻ','Đợi mâm trống ổn định, nhấn ngắn rồi thả TARE trên cân.',{g:0,limit:2.5});
  }
  if(key==='tare'){
    group='Thử trừ bì';
    for(const app of [false,true])for(const basket of [false,true])for(let round=1;round<=3;round++){
      const method=app?'App':'Nút TARE',action=app?'Gửi lệnh trừ bì':null;
      const hint=app?'Khi ổn định, bấm nút trong app một lần.':'Khi ổn định, giữ TARE khoảng '+['0,3','1','2'][round-1]+' giây rồi thả. Không giữ tới 3 giây.';
      add('tare',method+' · '+(basket?'Đặt rổ rỗng ở tâm':'Giữ mâm trống'),hint,{round,app,basket,blank:!basket,action,g:0,limit:2.5,pos:basket?4:null});
      mass(1000,{round,title:basket?'Thêm 1 kg vào rổ':'Đặt 1 kg tại tâm'});
      mass(0,{round,title:basket?'Bỏ quả cân, giữ rổ':'Nhấc quả cân ra'});
      if(basket)add('tare',method+' · Nhấc rổ khỏi mâm',hint,{round,app,action,g:0,limit:2.5,reset:true});
    }
  }
  if(key==='interference'){
    group='Nhiễu RFID';
    clear();tag('A');clear();
    for(const g of [0,5000])for(const [i,order] of ['ABC','BCA','CAB'].entries())for(const scan of order){
      const label={A:'Dừng quét',B:'Quét trống',C:'Quét thẻ A'}[scan];
      const hint=scan==='B'?'Cất mọi thẻ.':'Giữ A trên cữ độc lập, cất thẻ khác.';
      add('rfWindow',label+' · '+weights(g),hint+' Bấm khi bố trí xong. Đợi ổn định 10 giây rồi ghi 60 giây.',{g,scan,round:i+1,action:label,duration:60000,pos:g?4:null});
    }
  }
  if(key==='outside'){
    group='Nhiễu thẻ ngoài';
    clear();tag('A');clear();tag('B');
    for(const cm of [10,30,50,100])for(const side of ['trước','sau','trái','phải'])for(let round=1;round<=10;round++){
      const condition=side+' '+cm+' cm';
      clear();add('grid','A ở tâm, B cách mép '+condition,'Tính từ mép mâm đến tâm B. Giữ yên cả hai thẻ trong 3 giây.',{pos:4,round,condition,action:'Đo 3 giây'});
    }
  }
  if(key==='repeat'){
    group='Độ lặp lại';
    for(const g of [1000,3000,5000])for(let round=1;round<=10;round++){mass(g,{round});empty();}
  }
  if(key==='ramp'||key==='cumulative'){
    group='Tăng giảm tải';
    const up=key==='cumulative'?[0,5000,6000,7000,8000,8500,8600]:[0,100,500,1000,2000,2500,2600,3000,3600,5000,6000,7000,8000,8500,8600];
    for(let round=1;round<=3;round++)for(const direction of ['tăng','giảm'])
      for(const g of direction==='tăng'?up:up.slice(0,-1).reverse())mass(g,{round,direction,action:g?'Đã đặt đúng tổng tải':null});
  }
  if(key==='creep'){
    group='Độ trôi';
    add('noise','Giữ mâm trống 60 giây','Lấy trung bình 10 giây cuối làm mốc zero.',{duration:60000});
    add('hold','Đặt quả 5 kg ở tâm','Giữ nguyên trong 30 phút. App tự ghi các mốc theo thời gian.',{duration:1800000,g:5000,pos:4,limit:2.5});
    add('hold','Dỡ hết tải','Để mâm trống 10 phút, không trừ bì.',{duration:600000,g:0,limit:2.5});
  }
  if(['rfid','height','angle'].includes(key)){
    group='Vùng đọc';
    add('background','Cất tất cả các thẻ','Quét nền 60 giây. Nếu có EPC, hãy tìm nguồn nhiễu.',{duration:60000});
    tag('A');
    const conditions=key==='height'?[0,5,10,20,30,50].map(z=>z+' cm trên mâm'):
      key==='angle'?['0°','45°','90°','dựng đứng']:positions;
    for(let round=1;round<=10;round++)for(const condition of round%2?conditions:[...conditions].reverse()){
      const pos=key==='rfid'?positions.indexOf(condition):4;
      clear();add('grid','Đặt A tại '+(key==='rfid'?'':'tâm, ')+condition,'Giữ thẻ đúng vị trí trong 3 giây kể từ khi bấm. Cần ít nhất hai báo A và không có mã khác.',{pos,condition,round,action:'Đo 3 giây'});
    }
  }
  return list;
}
