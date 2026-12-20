# STM32F103 · OLED 5 g và đầu đọc N704

[Ứng dụng cho bootloader USB](firmware/build/rfid-f103-app.bin) · [Thông số](firmware/build/manifest.json) · [Mã OLED](firmware/Core/Src/ui.c)

Bản này kế thừa **E4-CHECK-5g R2 có công tắc N704** trên cân. Thay đổi duy nhất trong mã chạy so với bản đó là bỏ chữ E4 khỏi bốn thông báo trên OLED. Các dòng mới là `ZERO`, `DANG CAN`, `ON DINH` và `NGOAI DAI`. Cảnh báo `QUA TAI` giữ nguyên.

**Lưu ý khi đọc số**. Bản R2 vẫn nhận diện bộ tạ thử và có thể hiển thị giá trị danh định. Ví dụ, khi nhận diện mốc 6 kg, OLED có thể hiện 6.000 g cho số đo từ 5.940 đến 6.030 g. Dùng trường `weight_g` qua USB để xem số đo trước quy tắc hiển thị. Xem [quy tắc nhận diện tạ](firmware/Core/Src/check_display.c).

- Hệ số K cố định −241,400 count/g. Dải thử tới 8.600 g.
- Flash ứng dụng bắt đầu ở `0x08002000`. BIN cần bootloader phù hợp.
- Công tắc N704 dùng MID 5, xác nhận qua MID 3. Giao thức đo giữ nguyên.
- Đã nạp và đọc lại khớp 44.464 byte qua USB. Phát lại 9.192 mẫu ADC cho kết quả giống bản trước tại 31 mốc.
- SHA-256 `ca08cc6368143577525612dee56bb93bbeaefa8bb571ed790a79b9ef4e16d5fd`

## Biên dịch và kiểm tra

Chạy `python firmware/build.py` với GNU Arm Embedded. Có thể đặt `ARM_GCC_BIN` trỏ tới thư mục chứa trình biên dịch. Trên Windows có GCC, chạy `python tests/test_display.py` để kiểm tra chuỗi trạng thái, vị trí căn giữa, số hiển thị và cảnh báo.
