# App trạm cân STM32F103

[Firmware thử nghiệm E4 cho STM32F103](../../firmware/releases/2026-12-20/E4/) · OLED 0,1 g, K cố định, giới hạn thử 8,6 kg. Bản này được lưu riêng với firmware mặc định của app.

Ứng dụng chạy cục bộ bằng Chrome, dùng một kết nối USB-C cho cân và RFID. Ưu tiên điều khiển/hiệu chuẩn cân; quản lý kho minh họa ứng dụng theo EPC.

## Tắt anten và kiểm thử

- Dùng [firmware hỗ trợ N704](../../firmware/releases/2026-12-20/N704-OLED/) để điều khiển đầu đọc. Mở **Cài đặt → Đầu đọc N704 → Tắt anten** để cân qua USB. Có thể chọn trước khi kết nối. Khi đã kết nối, app đợi F103 xác nhận. **Bật anten** khôi phục quét trên các cổng đã chọn. Trình duyệt lưu lựa chọn cho lần sau.
- Mục **Kiểm thử** hiển thị 10 bài có dữ liệu lịch sử. Chuyển **VI / EN** để đổi ngôn ngữ hướng dẫn, trạng thái và kết quả ngay trong phiên. Dữ liệu đã lưu và tệp Excel giữ nguyên. Dùng **Tập bằng mô phỏng** để xem quy trình mà không cần cân.
- Bản N704-OLED dùng K cố định và giữ chế độ hiển thị thử tạ R2, bước 5 g. Dùng số đo USB để đánh giá sai số. QT-01 cần ghi K nên chỉ chạy mô phỏng trên bản này. Hộp chọn tệp nạp mở thư mục N704-OLED nếu có trong repo.

## Chạy app

Cài Node.js 20 trở lên, nhấp `START_APP.cmd` hoặc chạy `node server.mjs` trong thư mục này. Mở http://127.0.0.1:8766. Trong **Cài đặt → Anten**, chọn các cổng đã gắn anten rồi nhấn **Kết nối**. Mặc định là cổng 4. Bản thử dùng cổng 3 và 4. Để cân trống ít nhất một giây rồi đặt một vật có thẻ.

Với firmware hiệu chuẩn cũ, cân và OLED giữ bước hiển thị 0,1 g để hiệu chỉnh. Tải thiết kế tối đa 10 kg; chưa kiểm chứng độ chính xác toàn dải. [Hiệu chuẩn](CALIBRATION.md) chỉ thực hiện trên app. Nhấn hoặc giữ PB12 rồi thả để trừ bì. NRST chỉ reset.

## Cập nhật ngày 18/12/2026

- **Anten** cho phép chọn một hoặc nhiều cổng 1–4. Nhấn **Áp dụng anten** để đổi cổng khi đang quét. **Thử chuyển nhanh** đếm riêng từng cổng, sau đó trở về quét thường. Giữ và Nghỉ tính theo đơn vị 100 ms do app điều phối, mặc định 1/1/5 cho Giữ, Nghỉ và Số vòng.
- **Công suất** cho phép đặt riêng hoặc đồng bộ các cổng từ 0 đến 15 dBm. App mặc định 15 dBm, kiểm tra lại trước khi quét. Bật tự đọc để giữ mức thấp hơn đang dùng trên đầu đọc.
- **Baseband** cho phép đọc và đặt tốc độ, Q, Session và cờ đích. Bộ thông số đã thử là 3, 4, Session 0 và luân phiên A/B.
- **Hiệu chuẩn** hiển thị pp, t và f trực tiếp từ firmware. Mở **Cách đọc các chỉ số** để xem mục tiêu tham khảo. [Quy trình lấy mốc](CALIBRATION.md).
- **OLED** hiển thị trạng thái, khối lượng lớn và dòng pp/t/f. LED xanh nháy khi nhận bản tin EPC hợp lệ. LED đỏ báo nguồn như cũ.

## Giao diện và ngôn ngữ

Lần đầu mở, app dùng nền sáng và tiếng Việt. Trên thanh đầu trang, chọn **VN** hoặc **EN** để đổi ngôn ngữ. Nhấn **mặt trăng** để dùng nền tối hoặc **mặt trời** để trở về nền sáng. Trên điện thoại, các nút này nằm cạnh **Menu**.

App lưu hai lựa chọn trong trình duyệt. Bạn có thể đổi trong lúc cân hoặc hiệu chuẩn mà không cần tải lại trang. Tiêu đề CSV và phiếu xuất dùng ngôn ngữ đang chọn. Tên hàng, số lô, EPC và nội dung đã nhập giữ nguyên. Phiếu in luôn dùng nền trắng.

## Chức năng

- Cân/RFID đồng thời; trừ bì có xác nhận; hiệu chuẩn hai điểm và lưu hệ số vào Flash.
- Nhập theo EPC, khối lượng, tên, lô, ngày thu hoạch và hạn dùng; chặn trùng và nhiều thẻ.
- Tồn kho, biểu đồ tỷ trọng khối lượng, xuất CSV; xuất nguyên vật và in lại phiếu.
- Sao lưu JSON gồm lịch sử nhập và phiếu xuất. Hỗ trợ lịch sử cũ thiếu metadata; khi kho hỏng, giữ bản thô tại khóa localStorage có hậu tố `-recovery-<uuid>` trước khi phục hồi. Nếu không đủ bộ nhớ, dừng và giữ kho hiện tại.
- Kho mô phỏng tách khỏi kho thật. Dữ liệu gắn với trình duyệt và origin; không đồng bộ nhiều máy.
- Thanh bên ghim/tự thu, giao diện co giãn theo cửa sổ.

## Firmware và kiểm thử

Bản ứng dụng đã kiểm tra nằm tại `firmware/build/rfid-f103-app.bin`. Giữ bootloader có sẵn; ứng dụng tại 0x08002000, vùng 54 KiB; 2 KiB cuối Flash dành cho hiệu chuẩn.

Cài Python 3 và phụ thuộc bộ nạp trước khi dùng `NAP_FIRMWARE.cmd`:

```sh
python -m pip install --target firmware/USB_Update/deps -r firmware/USB_Update/requirements.txt
```

Ngắt app/Nextwaves trước khi nạp. Chọn file BIN ở trên; chờ SUCCESS và kiểm tra đọc lại Flash. Nếu cần vào DFU: giữ TARE, nhấn/thả RESET rồi thả TARE. Máy cần driver WinUSB tương ứng.

Build source bằng GNU Arm GCC: đặt ARM_GCC_BIN tới thư mục chứa arm-none-eabi-gcc, rồi chạy `python firmware/build.py`. Build không tự nạp board. Bản này dùng build.py; các cấu hình IDE cũ cần đối chiếu linker trước khi dùng.

```sh
node --test tests/*.test.mjs
```

Bản 18/12/2026 đạt 69/69 ca Node. Chạy thêm `./tests/native/run.ps1` trên Windows có GCC để kiểm tra hiệu chuẩn, nút TARE, LED và bố cục OLED. [Kết quả trên board theo phiên bản](HARDWARE_TEST.md).

Bản 12/12/2026 đạt 56/56 ca kiểm thử phần mềm, gồm [3 ca về giao diện và ngôn ngữ](tests/preferences.test.mjs) bổ sung cho 53 ca của bản 10/12. Bộ kiểm thử giao thức dùng file BIN đi kèm. Độ chính xác của cân và độ bền phần cứng cần được kiểm tra riêng trên thiết bị.
