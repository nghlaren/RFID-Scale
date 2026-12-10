export const CAL={BEGIN:1,CONFIRM:2,SAVE:3,CANCEL:4,SET_MASS:5};
export const calBusyState=state=>Number.isInteger(state)&&state>=1&&state<=5;
export const calibrationErrors=['','Thao tác không phù hợp với bước hiện tại.','Khối lượng chuẩn phải từ 100 đến 10.000 g.','Thả nút trên cân và chờ trừ bì hoàn tất.','Cân chưa ổn định.','Không lưu được Flash. Hệ số cũ được giữ lại.','Đã hết thời gian. Bắt đầu lại và giữ cân đứng yên.','Chênh lệch quá nhỏ hoặc không hợp lệ. Kiểm tra quả cân chuẩn.','ADC bão hòa. Kiểm tra loadcell và dây nối.'];
export function referenceDG(value){const n=Number(value);if(!Number.isFinite(n)||n<100||n>10000||Math.abs(n*10-Math.round(n*10))>1e-6)throw Error(calibrationErrors[2]+' Tối đa một chữ số thập phân.');return Math.round(n*10);}
export function parseCalibration(x){
 if(typeof x==='string')x=JSON.parse(x);
 for(const key of ['state','error','saved','reference_dg','factor_milli','candidate_milli','progress','revision','request','result','buttons'])if(!Number.isInteger(x?.[key]))throw Error('Bản tin hiệu chuẩn thiếu '+key);
 if(x.state<0||x.state>7||x.error<0||x.error>8||x.result<0||x.result>8||![0,1].includes(x.saved)||x.reference_dg<1000||x.reference_dg>100000||Math.abs(x.factor_milli)>100000000||Math.abs(x.candidate_milli)>100000000||x.progress<0||x.progress>32||x.revision<0||x.revision>0xffffffff||x.request<0||x.request>0xffffffff||![0,1].includes(x.buttons))throw Error('Bản tin hiệu chuẩn không hợp lệ.');
 return x;
}
export function calibrationStep(state){return [
 ['Hiệu chuẩn hai điểm','Dùng quả cân có khối lượng đã biết. Để thiết bị ổn định nhiệt trước khi bắt đầu.'],
 ['Lấy mốc không tải','Lấy toàn bộ vật ra khỏi mặt cân, thả tay rồi bấm Lấy mốc không tải.'],
 ['Đang lấy mốc không tải','Giữ mặt cân trống và đứng yên. Board tự thu ít nhất 32 mẫu, tối thiểu 2,5 giây.'],
 ['Đặt quả cân chuẩn','Đặt đúng quả cân đã khai báo ở giữa mặt cân, thả tay rồi bấm Lấy mốc có tải.'],
 ['Đang lấy mốc có tải','Không chạm vào cân. Nếu có rung, board sẽ lấy lại cửa sổ mẫu.'],
 ['Kiểm tra trước khi lưu','Xác nhận đã dùng đúng quả cân khai báo. Chỉ nút Lưu hệ số mới ghi vào bộ nhớ board.'],
 ['Đã lưu hệ số trên board','Lấy quả cân ra rồi kiểm tra lại bằng quả cân khác. Hệ số vẫn còn sau khi mất nguồn.'],
 ['Chưa hoàn tất hiệu chuẩn','Hệ số đang dùng chưa bị thay đổi. Kiểm tra nguyên nhân rồi bắt đầu lại.']
 ][state]??['Chưa kết nối','Kết nối board để đọc trạng thái hiệu chuẩn.'];}
