# OLED ba dòng — 18/12/2026

- Đã nạp và kiểm tra qua USB-C, khớp 41.744/41.744 byte trên COM9. SHA-256 `9627d38801f7d6030a74115e3f4310980529651708eb8f3556aaefabddb4e69f`.
- Board gửi 30 bản tin cân với pp, t, f. Quét anten 3 + 4 ở 15 dBm, chưa nhận EPC trong lần thử, 0 lỗi CRC. Người dùng đã xem và xác nhận bố cục mới.
- Mã vẽ được kiểm tra trên bộ đệm 128 × 64 pixel với tải âm, tải 10 kg, quá tải, trừ bì và các bước hiệu chuẩn.

# Đo tín hiệu hiệu chuẩn trên board — 18/12/2026

- Nạp USB-C, đọc lại Flash khớp 39.788/39.788 byte trên COM9. SHA-256 `25e37182d44634ac26f6c90954d70d11df9ce7517177a906330ed2c94f6bdc11`.
- 30 bản tin cân, không lỗi CRC USB hoặc NRN. Trong 15 bản tin cuối, pp từ 0,2 đến 0,6 g, f bằng 12 Hz và chưa có thời gian ổn định sau đổi tải. Công suất bốn cổng 15 dBm. Đầu đọc xác nhận quét 3 + 4, không có EPC trong lần thử này.
- Trên Chrome, t cập nhật từ 2,3 lên 2,5 rồi 6,4 giây. Sau khi kết nối lại, app hiển thị pp 0,7 g, t 1,1 giây và f 12 Hz. Đã kiểm tra pp, t, f trong bước chuẩn bị lấy mốc không tải. Hủy trước khi lấy mốc, không ghi hệ số. Chưa kiểm định độ chính xác bằng tải chuẩn.

# Kiểm tra trên board — 18/12/2026

## STM32F103C8T6 và USB-C

- Đã nạp [rfid-f103-app.bin](https://github.com/nghlaren/RFID-Scale/blob/b04e849eda35212addb6f78948a68a9efdccda63/outputs/rfid-scale-f103-app/firmware/build/rfid-f103-app.bin) tại 0x08002000. DFU đọc lại khớp toàn bộ 39.596 byte và thiết bị trở lại COM9.
- SHA-256 `6c422dd4e7b85a878a1383c8774a2ac513e7bfc7b885cd8c178c514195c2fb7e`.
- Kiểm tra nối tiếp ở chế độ 115201. Nhận 56 bản tin cân, không có lỗi CRC ở cả luồng USB lẫn NRN. Khi thử từng cấu hình 3+4, riêng 3, riêng 4, đầu đọc xác nhận START và STOP. Mỗi lượt quét khoảng 2,8 giây đều nhận 15 bản tin cân. Lần thử đầu chưa có EPC.

## App trên Chrome, thiết bị thật

- Web Serial kết nối RFID Scale USB CDC trên COM9. Đã chọn và lưu anten 3 và 4. Thử chuyển nhanh 5 vòng với Giữ 1, Nghỉ 1 và xác nhận app tự quét lại cả hai cổng.
- Đầu đọc báo 15 dBm trên cả bốn cổng. Giảm riêng ANT 3 xuống 14 dBm, đọc lại ANT 3 ở 14 và ANT 4 ở 15. Đồng bộ và ghi trả về 15 dBm, kiểm tra nút tăng bị khóa. Đây là mức cấu hình đầu đọc báo về.
- Đổi Q từ 4 sang 5 và đọc lại đúng 5. Đã khôi phục và đọc lại tốc độ 3, Q 4, Session 0, cờ 2 (A/B).
- Thử Bắt đầu hiệu chuẩn trên app, board chuyển sang Lấy mốc không tải. Đã hủy trước khi lấy mẫu, giữ hệ số mặc định. Chưa đo độ chính xác với quả cân chuẩn.
- Đổi sang riêng anten 3 rồi áp dụng lại 3+4 thành công. Đã dừng một lượt thử giữa chừng và xác nhận app quay lại quét thường.
- Thử chuyển nhanh với thẻ thật ở 15 dBm. Bảng đếm số bản tin lặp lại, mỗi bản tin tương ứng một lần đầu đọc nhận EPC.

| Giữ (ms) | Nghỉ (ms) | Số vòng | ANT 3 (lượt) | ANT 4 (lượt) |
| ---: | ---: | ---: | ---: | ---: |
| 1.000 | 100 | 5 | 830 | 894 |
| 100 | 100 | 5 | 119 | 128 |

- Sau khi trở lại quét thường, giao diện hiển thị đồng thời 11 mã EPC trong vùng đọc và số cân. App khóa lưu lượt. Không ghi hàng vào kho.
- Trừ bì từ app khi cân ổn định. Board báo đang trừ bì rồi hoàn tất. App hiển thị 0 g, tiếp theo −0,1 g. Thử nghiệm này không xác nhận độ chính xác của cân.
- Mở lại cổng COM9 và quét đồng thời hai anten trong khoảng 3,5 giây. Nhận 19 bản tin cân và 1.047 bản tin EPC của 11 mã khác nhau (512 lượt từ ANT 3 và 535 lượt từ ANT 4). Bộ giải mã USB và NRN đều ghi nhận 0 lỗi CRC. Đọc lại bốn cổng đều 15 dBm, Baseband 3/4/0/2, tare_seq 1, cal_state 0, cal_revision 0, saved 0.
- Tải lại trang, bật tự đọc công suất rồi đặt bản nháp 5 dBm trước khi kết nối. App nhận lại 15 dBm trên cả bốn cổng và quét đúng anten 3 + 4. Đã trả tùy chọn tự đọc về trạng thái tắt ban đầu.
- Trong phiên Chrome, bảng chẩn đoán đã nhận trên 1.360 bản tin cân. Nhật ký tại thời điểm kiểm tra không có lỗi CRC hoặc ngắt kết nối.
- Tại lần kiểm tra qua USB, bộ đếm trừ bì ghi nhận một lệnh từ app. Chưa có xác nhận thao tác giữ PB12 ngoài đời hoặc quan sát trực quan LED. Phần mềm kiểm thử đã kiểm tra bộ phân tích EPC và xử lý nút nhấn.
