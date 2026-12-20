# STM32F103 · OLED 5 g và đầu đọc N704

[Ứng dụng cho bootloader USB](firmware/build/rfid-f103-app.bin) · [Thông số](firmware/build/manifest.json) · [Mã OLED](firmware/Core/Src/ui.c)

Bản này kế thừa **E4-CHECK-5g R2 có công tắc N704** trên cân. Dòng trạng thái đã bỏ nhãn E4 và hiển thị `ZERO`, `DANG CAN`, `ON DINH` và `NGOAI DAI`. Cảnh báo `QUA TAI` giữ nguyên.

**Lưu ý khi đọc số**. Bản R2 vẫn nhận diện bộ tạ thử và có thể hiển thị giá trị danh định. Ví dụ, khi nhận diện mốc 6 kg, OLED có thể hiện 6.000 g cho số đo từ 5.940 đến 6.030 g. Ô Khối lượng của app hiện đúng số trên OLED. Mục **Hiệu chuẩn → Đối chiếu** hiển thị số đo USB trước quy tắc R2, làm tròn đến 1 g. Xem [quy tắc nhận diện tạ](firmware/Core/Src/check_display.c).

- Hệ số K cố định −241,400 count/g. Dải thử tới 8.600 g.
- Flash ứng dụng bắt đầu ở `0x08002000`. BIN cần bootloader phù hợp.
- Công tắc N704 dùng MID 5, xác nhận qua MID 3. Giao thức đo giữ nguyên.
- Đã nạp và đọc lại khớp 44.536 byte qua USB. Phát lại 9.192 mẫu ADC cho kết quả giống bản trước tại 31 mốc.
- SHA-256 `ce387ab13d648a462a83b88a9cd2ba22e54ba3ed70930cc6257eb2e68a619ead`

## Đồng bộ màn hình

Mỗi lần làm mới, F103 gọi `UI_Draw()` một lần. Cùng bản tin USB MID 1 chứa hai trường độc lập.

- `oled` chứa chuỗi vừa dùng để vẽ dòng chính, ví dụ `"6000 g"`, `"..."`, `"NGOAI DAI"` hoặc `"QUA TAI"`. Chuỗi rỗng khi không có màn hình khả dụng. Đây là nội dung gửi tới bộ điều khiển màn hình.
- `weight_g` giữ số đo USB có một chữ số thập phân. App dùng số đo này để kiểm tra điều kiện ổn định và lưu dữ liệu kiểm thử. Khi bấm **Lưu lượt cân**, app lấy khối lượng nhập kho từ `oled` và lưu riêng số đo `weight_g` trong cùng bản tin.

Bộ giải mã bên ngoài cần hỗ trợ tải tin tối đa 360 byte cộng 9 byte đóng khung. Giao thức điều khiển anten và thuật toán cân giữ nguyên.

## Biên dịch và kiểm tra

Chạy `python firmware/build.py` với GNU Arm Embedded. Có thể đặt `ARM_GCC_BIN` trỏ tới thư mục chứa trình biên dịch. Trên Windows có GCC, chạy `python tests/test_display.py` để kiểm tra chuỗi trạng thái, vị trí căn giữa, số hiển thị và cảnh báo.
