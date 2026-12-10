# Hiệu chuẩn cân F103 — bản một nút TARE

## Phần cứng và hiển thị

- Nút TARE nối PB12, nhấn kéo xuống GND.
- Nút còn lại nối NRST (chân 7), chỉ reset vi điều khiển. Giữ nguyên dây hiện tại;
  firmware này không dùng PB14 làm nút thứ hai.
- OLED và app hiển thị một chữ số thập phân: ví dụ `1000.2 g` / `1.000,2 g`.
  Lưu hiệu chuẩn không tự chuyển về bước 5 g. Độ chia 0,1 g phục vụ quan sát,
  không chứng minh cân chính xác đến 0,1 g.

## Chuẩn bị

1. Đặt cân trên mặt bàn vững, cấp nguồn ổn định và chờ số đo ổn định nhiệt.
2. Lấy vật ra khỏi cân khi bật nguồn vì firmware tự lấy zero lúc khởi động.
3. Chuẩn bị quả cân có khối lượng đã biết. Chọn tải phù hợp trong 100–10.000 g;
   không vượt tải định mức của loadcell và kết cấu cân. Khối lượng nhập phải là
   giá trị của quả cân chuẩn, không phải số đang hiển thị trên cân cần hiệu chỉnh.
4. Cố định dây để dây không kéo bàn cân; đặt tải ở giữa, không chạm tay khi lấy mẫu.

## Cách 1: thực hiện trên app

1. Kết nối USB-C và vào **Hiệu chuẩn cân**. Chờ cân lấy zero xong.
2. Nhập khối lượng chuẩn theo gram, tối đa một chữ số thập phân. Bấm **Bắt đầu hiệu chuẩn**.
3. Để cân trống, thả tay, bấm **Lấy mốc không tải**. Chờ chuyển sang bước đặt quả cân.
4. Đặt đúng quả cân đã khai báo, thả tay, bấm **Lấy mốc có tải**.
5. Khi xuất hiện **Kiểm tra trước khi lưu**, xác nhận đúng quả cân rồi bấm **Lưu hệ số vào board**.
   App chỉ báo lưu thành công sau khi nhận xác nhận từ board; không tự gửi lại lệnh khi timeout.
6. Lấy quả cân ra, kiểm tra số zero rồi thử lại tải chuẩn và một khối lượng khác.

**Hủy hiệu chuẩn** trước khi lưu sẽ giữ nguyên hệ số đang dùng. Nếu bắt đầu
bằng nút vật lý, có thể tiếp tục/hủy bằng app vì cả hai dùng chung trạng thái.
Trong chế độ mô phỏng, thao tác chỉ diễn tập quy trình, không ghi hệ số vào board.

## Cách 2: chỉ dùng nút TARE PB12

Các thao tác được thực hiện **khi thả nút**, sau chống dội 40 ms. Không vừa giữ
nút vừa đặt tải; firmware loại mẫu có lực nhấn nút ra khỏi cửa sổ hiệu chuẩn.

| Trạng thái | Thao tác TARE | Kết quả |
| --- | --- | --- |
| Cân bình thường | Nhấn ngắn rồi thả | Trừ bì; đợi cân ổn định để lấy zero |
| Cân bình thường | Giữ 3 giây rồi thả | Vào hiệu chuẩn, OLED hiện CAL và tải chuẩn |
| Chờ mốc không tải | Nhấn ngắn rồi thả | Chọn lần lượt 500 / 1.000 / 2.000 / 5.000 / 10.000 g |
| Chờ mốc không tải | Để cân trống, giữ khoảng 2 giây rồi thả | Bắt đầu lấy mốc không tải |
| Chờ mốc có tải | Đặt quả cân, giữ khoảng 2 giây rồi thả | Bắt đầu lấy mốc có tải |
| Kiểm tra hệ số | Giữ khoảng 2 giây rồi thả | Lưu hệ số vào Flash |
| Đang hiệu chuẩn | Giữ 6 giây rồi thả | Hủy, giữ hệ số cũ |

Ở bước xác nhận/lưu, giữ từ 2 đến dưới 6 giây. Giữ từ 6 giây là hủy.
Trong lúc tự thu mẫu, thả tay và chờ OLED chuyển bước. Sau khi lưu, OLED báo
**Da luu he so** trong khoảng 3 giây rồi về màn hình cân. Nếu báo lỗi, giữ TARE
3 giây rồi thả để bắt đầu lại, hoặc xử lý qua app. Không cần bấm RESET để calib.

## Hệ số, trừ bì và bộ nhớ

Firmware tính `factor = (ADC có tải − ADC không tải) / khối lượng chuẩn (g)`.
Hệ số có thể âm tùy chiều đấu loadcell; không đổi dây chỉ vì hệ số âm.
TARE thay offset zero trong RAM, không thay factor và không ghi Flash.

Mỗi mốc cần ít nhất 32 mẫu mới và ít nhất 2,5 giây. Khi rung vượt ngưỡng,
nhấn nút hoặc mất mẫu trên 500 ms, cửa sổ được thu lại. Thời gian chờ thu mẫu
tối đa 30 giây; các bước chờ thao tác tối đa 180 giây. ADC bão hòa, chênh lệch
tải quá nhỏ hoặc lỗi ghi Flash đều không áp dụng hệ số mới.

Hệ số được lưu luân phiên hai trang 1 KiB tại **0x0800F800** và **0x0800FC00**,
có CRC, số thứ tự, dấu hoàn tất và đọc lại để kiểm tra. Khi ghi bản mới, trang
chứa bản hợp lệ cũ được giữ lại. Khi bật lại, firmware đọc factor đã lưu và
tự lấy zero mới; offset lúc hiệu chuẩn được lưu làm thông tin đối chiếu, không
được dùng để bỏ qua bước zero lúc khởi động. Nếu chưa có bản hợp lệ, dùng hệ
số mặc định của project `-243.08 count/g` và app hiển thị trạng thái mặc định.

Bản ứng dụng giới hạn **54 KiB**, bắt đầu tại **0x08002000**. Bộ nạp kèm app
kiểm giới hạn này; bootloader của project chỉ xóa các trang thuộc phần được
ghi. Nạp bằng bộ này giữ vùng hiệu chuẩn. Mass erase, bộ nạp khác hoặc firmware
cũ dùng cả 56 KiB có thể xóa hệ số; khi đó cần hiệu chuẩn lại.

## Kiểm tra trên board trước khi dùng cho đồ án

Chưa có phép đo độ chính xác sau hiệu chuẩn bằng tải chuẩn. Các bước cần kiểm tra:

1. Chạy đủ quy trình bằng app và bằng nút TARE; kiểm tra cả hủy trước khi lưu.
2. Đo tải chuẩn ít nhất 5 lần đặt/lấy; ghi từng kết quả, zero và thời gian ổn định.
3. Kiểm tra ở ít nhất một tải khác với tải dùng calib và các vị trí đặt tải.
4. Tắt nguồn, lấy vật ra, bật lại; kiểm tra app báo có hệ số đã lưu và đo lại.
5. Thử TARE bằng app/nút với khay rỗng, rồi cân vật trong khay; kiểm tra factor không đổi.
6. Chạy đầu đọc RFID liên tục khi cân và khi calib. Trong calib vẫn nhận RFID,
   nhưng app khóa chốt cân/nhập/xuất để không lưu số đo đang hiệu chỉnh.
7. Kiểm tra nạp USB-C lần tiếp theo giữ factor. Giữ bản BIN gốc để phục hồi.

Để chuyển về bước hiển thị 5 g ở giai đoạn vận hành, tắt
`SCALE_FINE_DISPLAY` trong `firmware/Core/Inc/scale.h` và đổi định dạng cân ở app,
rồi build lại. Phiên bản hiện tại vẫn giữ 0,1 g.
