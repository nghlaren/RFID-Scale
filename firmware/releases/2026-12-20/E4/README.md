# E4 · STM32F103C8T6 · 20/12/2026

Bản thử nghiệm cho cân RFID dùng HX711 và OLED SSD1306. E4 hiển thị khối lượng đang cập nhật với một chữ số thập phân để tiện hiệu chỉnh. Bước hiển thị 0,1 g không xác nhận độ chính xác 0,1 g.

- [BIN ứng dụng](firmware/build/rfid-f103-app.bin) · [Thông số build](firmware/build/manifest.json) · [Thuật toán](firmware/Core/Src/e4.c) · [Hệ số](firmware/Core/Inc/e4.h)
- Dung lượng 43.624 byte, địa chỉ ứng dụng 0x08002000. Cần bootloader tương thích có sẵn. Không dùng BIN này làm ảnh toàn bộ Flash.
- SHA-256 `028252ff1f87b5d1910110a4bf250440d92b56c4efdac01ec96f395359846a3c`

## Phạm vi thử nghiệm

K cố định −241,400 count/g được chọn cho cân thử. Không lưu hiệu chuẩn qua app. Nút TARE đặt lại nền và trạng thái bộ lọc. Giới hạn thử 8,6 kg, chưa xác nhận đến 10 kg. Trình nạp mặc định tại thư mục app vẫn dùng firmware của app.

Cửa sổ trung bình phủ 600 ms. Khi giảm hơn 50 g so với tải đã xác lập, trừ 0,125% khối lượng, tối đa 2,4 g. Khi tăng hơn 50 g hoặc trở về trống, bỏ bù. Mốc tải tham chiếu cập nhật sau 3 giây yên.

MID 01 giữ trường `weight_g` theo g và đánh dấu `e3=4`. Khi `valid=1` và `stable=1`, `tg` là giá trị khóa theo mg và `tm` là thời điểm khóa theo ms của vi điều khiển. Trường `b_dg` ghi phần bù theo 0,1 g. Cần kiểm tra điều kiện giao dịch RFID riêng vì cân có thể khóa trung gian khi dỡ nhiều vật.

## Biên dịch và kiểm tra ngoại tuyến

Chạy từ thư mục E4 bằng Python 3.11 trên Windows. Cần GNU Arm GCC của STM32CubeIDE hoặc đặt ARM_GCC_BIN trỏ tới thư mục bin. Bài thử ngoại tuyến dùng GCC trên máy tính.

```powershell
python firmware/build.py
Get-FileHash firmware/build/rfid-f103-app.bin -Algorithm SHA256
python tests/check.py
```

Build và bài thử không truy cập USB. Cờ `hardware_tested` mặc định của script build chỉ phản ánh việc build không nạp bo. BIN công bố đã được đọc lại khớp từng byte trên bo thử và kiểm tra không tải. Lượt thử có tải trước đó dùng E4 hiển thị 5 g, cùng thuật toán. Cờ [SCALE_FINE_DISPLAY](firmware/Core/Inc/scale.h) hiện đặt bằng 1.

[Tiện ích cập nhật USB](firmware/USB_Update/update_usb.py) và [danh sách phụ thuộc](firmware/USB_Update/requirements.txt) đi kèm cho bo tương thích. Hai trang hiệu chuẩn cuối nằm ngoài vùng ứng dụng 54 KiB.
