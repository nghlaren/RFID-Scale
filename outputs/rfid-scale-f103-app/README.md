# App trạm cân STM32F103

[Cài trên máy mới](../../README.md#tai-du-an) · [Nạp firmware N704-OLED qua USB-C](../../README.md#nap-usb) · [Tệp BIN hiện tại](../../firmware/releases/2026-12-20/N704-OLED/firmware/build/rfid-f103-app.bin)

## Đối soát vật tư tiêu hao

Trạm cân quản lý hạt nhựa màu công nghiệp (Color Masterbatch) theo hộp và lệnh sản xuất. Mỗi hộp có một thẻ UHF. EPC liên kết với bì của hộp, còn thông tin vật tư và lô được lưu theo lần nhập. Ứng dụng chạy cục bộ trên Chrome, hỗ trợ tiếng Việt và tiếng Anh.

[Xem bộ ảnh mô phỏng trên Chrome](../../docs/images/README.md)

### Demo hai hộp

Mở [START_APP.cmd](START_APP.cmd). Nếu app đã mở, tải lại trang trước khi kết nối. Chỉ mở một tab kết nối cân. Để trống mâm khi bật cân và chọn **Kết nối**. Nếu đã có dữ liệu, vào **Cài đặt → Tải bản sao lưu**. Dùng hai EPC khác nhau chưa đăng ký nếu muốn trình diễn từ đầu.

**Giữa hai lượt, nhấc cả hộp ra và đợi app báo sẵn sàng.** Khi cân từng hộp, cất hộp còn lại ngoài vùng đọc. Giữ hộp trên mâm đến khi lưu xong. Chỉ lấy điểm 0 khi mâm trống.

| Bước | Thao tác | Kết quả cần kiểm tra |
| --- | --- | --- |
| 1 | Vào **Cân điện tử**, đặt hộp A rỗng gồm nắp, nhãn và thẻ. Chọn **Đăng ký hộp** và kiểm tra tên. Lặp lại với hộp B. | Mỗi EPC có bì riêng. Chưa có vật tư trong kho. |
| 2 | Cho đậu xanh vào A, đậu đỏ vào B để mô phỏng. Cân từng hộp và chọn **Nhập kho**. Dùng nút điền nhanh Green Masterbatch cho A và Red Masterbatch cho B. | Kiểm tra mã vật tư, mã màu, lô và tịnh trước khi lưu. Các trường điền nhanh đều sửa được. |
| 3 | Cân lại A, chọn **Cấp phát hộp**, nhập `LSX-001` và định mức `300` g. Xác nhận rồi nhấc hộp ra. | Phiếu lưu số cân lúc cấp. Hộp A tạm rời tồn kho khả dụng. |
| 4 | Lấy bớt đậu ở ngoài mâm, đậy lại đúng nắp và cân lại A. Chọn **Hoàn trả và đối soát** rồi xác nhận. | App tìm đúng lệnh theo EPC, lưu kết quả và trả lượng còn lại vào kho. Vào **Vật tư**, chọn mã lệnh để xem lại. |
| 5 | Đặt A lên cân trong một lượt mới rồi đưa thẻ B vào vùng đọc. | Khi nhận cả hai EPC, app khóa giao dịch. Dỡ tải để mở lượt mới. |
| 6 | Vào **Kiểm kê RFID** và để cả hai thẻ trong vùng đọc. | Hai EPC được đếm một lần mỗi thẻ. Danh sách không dùng khối lượng trên mâm. **Quét lại** bắt đầu phiên đếm mới. |

Còn vật tư thì có thể cấp tiếp hộp A cho lệnh khác. Khi trả hết, hộp vẫn giữ bì để nhập lô mới. Giao dịch cũ thiếu bì vẫn có trong lịch sử và không dùng để tính tiêu hao.

![Mô phỏng cân hộp A trước cấp phát, bì 150 g và tịnh 1.200 g](../../docs/images/app/can-rfid.png)

### Theo dõi vật tư và kiểm kê

- **Vật tư → Nhập kho → Cân với RFID** mở màn hình cân hoặc mở thẳng phiếu nhập khi đã nhận đúng một hộp đủ điều kiện.
- **Vật tư → Nhập kho → Nhập số liệu** dùng cho vật tư chưa chia vào hộp RFID. Nhập tên, mã vật tư và khối lượng tịnh. Mã màu và số lô có thể bổ sung khi đưa vật tư vào hộp. Chọn kg hoặc g, dùng dấu phẩy hoặc dấu chấm cho phần thập phân và không dùng dấu phân cách hàng nghìn. Khối lượng được lưu đến 1 g. Lô này có trong tồn kho nhưng không làm tăng số EPC cần kiểm kê.
- Khi cân hộp chứa vật tư lấy từ lô đã nhập, chọn **Nguồn vật tư → Lấy từ lô đã nhập** rồi chọn đúng lô. Ví dụ, từ 500 kg chuyển 1,2 kg vào hộp A thì lô còn 498,8 kg và tổng kho vẫn là 500 kg. Chỉ chọn **Nhập mới từ bên ngoài** khi vật tư đó chưa được tính vào tồn kho.
- Trong **Tra cứu vật tư và đối soát**, chọn **Sửa** hoặc **Xóa** ở dòng nhập thủ công. Nếu đã chuyển vật tư vào hộp, chỉ có thể sửa tổng lượng nhập từ mức đã chuyển trở lên. Xóa lô sẽ trừ phần chưa chuyển. Lịch sử nhập và các thay đổi vẫn xem được trong **Biến động kho**.
- **Nhập – xuất – tồn** tổng hợp theo mã vật tư qua tất cả các lô. Chọn tên vật tư để lọc chi tiết. **Biến động kho** hiển thị tồn toàn kho trước và sau từng giao dịch, kể cả khi lọc theo hộp hoặc lệnh.
- Khi cấp, app trừ toàn bộ tồn đã lưu của hộp và ghi khối lượng tịnh cân lại vào **Đang cấp phát**. Nếu hai số khác nhau, kiểm tra đúng hộp, nắp và số cân rồi xác nhận hoặc hủy để cân lại. Phần lệch được ghi riêng. Khi trả, app cộng lượng còn lại vào tồn và chỉ tính lượng đã dùng trong lần cấp đó. Hoàn trả không làm tăng tổng nhập.
- **Kiểm kê RFID** đối chiếu với các hộp đang trong kho. Chọn **Quét lại** khi chỉ có A trong vùng đọc, sau đó đưa thêm B vào. **Chưa tìm thấy** nghĩa là chưa đọc được EPC trong phiên này. **Ngoài tồn kho** gồm hộp đã đăng ký còn rỗng hoặc đang cấp phát. **Thẻ lạ** là EPC không khớp hồ sơ hiện hành. Kiểm kê không ghi giao dịch hay cập nhật khối lượng.

[Phiếu nhập thủ công 500 kg](../../docs/images/app/nhap-so-lieu.png) · [Lịch sử biến động kho](../../docs/images/app/bien-dong.png) · [Đối chiếu hai thẻ RFID](../../docs/images/app/kiem-ke-du.png)

### Đọc kết quả

Ví dụ giả định với bì 150 g, cả hộp trước cấp 1.350 g và sau trả 1.020 g. Tiêu hao bằng 1.350 − 1.020 = **330 g**. Tồn tịnh bằng 1.020 − 150 = **870 g**. Với định mức 300 g, phần vượt là **30 g (+10%)**. Nếu số trả thấp hơn bì hoặc cao hơn số lúc cấp, kiểm tra lại hộp và nắp rồi cân lại.

Trên bản R2 có nhận dạng tạ, [quy tắc hiển thị OLED](../../firmware/releases/2026-12-20/N704-OLED/firmware/Core/Src/check_display.c) có thể đưa 1.020 g về 1.000 g. App ghi theo OLED và lưu riêng số USB. Có thể thử quanh 1.380 g trước cấp và 1.050 g sau trả để tránh vùng này. Khi trình diễn, dùng kết quả thực tế.

![Mô phỏng kết quả LSX-001 vượt định mức 30 g, tương đương 10%](../../docs/images/app/doi-soat.png)

### Tập bằng mô phỏng

Vào **Cài đặt → Thử ứng dụng bằng mô phỏng → Thử mô phỏng** rồi quay lại **Cân điện tử**. Với kho mô phỏng trống, lần lượt chọn **A rỗng**, **B rỗng**, **Cân A**, **Cân B**, **Cân A**, **Trả A** và xác nhận từng giao dịch. Sau mỗi lần lưu, chọn **Lấy vật ra** và chờ sẵn sàng. Để thử khóa, chọn **Cân A** rồi **Hai thẻ A và B**. Chuyển sang **Kiểm kê RFID** để đếm thẻ.

## Tắt anten và kiểm thử

- Dùng [firmware hỗ trợ N704](../../firmware/releases/2026-12-20/N704-OLED/) để điều khiển đầu đọc. Mở **Cài đặt → Đầu đọc N704 → Tắt anten** để cân qua USB. Có thể chọn trước khi kết nối. Khi đã kết nối, app đợi F103 xác nhận. **Bật anten** khôi phục quét trên các cổng đã chọn. Trình duyệt lưu lựa chọn cho lần sau.
- Mục **Kiểm thử** hiển thị 10 bài có dữ liệu lịch sử. Chuyển **VI / EN** để đổi ngôn ngữ hướng dẫn, trạng thái và kết quả ngay trong phiên. Dữ liệu đã lưu và tệp Excel giữ nguyên. Dùng **Tập bằng mô phỏng** để xem quy trình mà không cần cân.
- Bản N704-OLED dùng K cố định và giữ chế độ hiển thị thử tạ R2, bước 5 g. Dùng số đo USB để đánh giá sai số. QT-01 cần ghi K nên chỉ chạy mô phỏng trên bản này. Hộp chọn tệp nạp mở thư mục N704-OLED nếu có trong repo.

## Chạy app

Cài Node.js 20 trở lên, nhấp `START_APP.cmd` hoặc chạy `node server.mjs` trong thư mục này. Mở http://127.0.0.1:8766. Trong **Cài đặt → Anten**, chọn các cổng đã gắn anten rồi nhấn **Kết nối**. Mặc định là cổng 4. Bản thử dùng cổng 3 và 4. Để cân trống ít nhất một giây rồi đặt một vật có thẻ.

Khi hiện **OLED · R2**, ô **Khối lượng** lấy trực tiếp nội dung dòng chính OLED từ trường `oled` của firmware. App chốt riêng số OLED cho từng lần nhập, cấp phát và hoàn trả. Nếu OLED báo lỗi, đang chờ hoặc gửi số không hợp lệ, app sẽ chặn lưu. Với firmware cũ không gửi trường `oled` hoặc khi mô phỏng, app dùng số hiển thị làm tròn theo bước 5 g.

Ví dụ, nếu USB đo 5.942,6 g và OLED hiện 6.000 g theo quy tắc nhận diện tạ R2, kho ghi 6.000 g. **Hiệu chuẩn → Đối chiếu** hiển thị 5.943 g (độ chia 1 g). Dữ liệu kiểm thử giữ độ phân giải gốc. Bản ghi mới và bản sao lưu JSON giữ cả số đo USB (`usbWeight`) và nguồn khối lượng nhập (`weightSource`). Các lượt cũ giữ nguyên khối lượng đã lưu.

Tải thiết kế 10 kg, đã thử tới 8,6 kg. Nhấn rồi thả PB12 để trừ bì.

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

- Cân và đọc RFID đồng thời, trừ bì có xác nhận. [Hiệu chuẩn hai điểm](CALIBRATION.md) chỉ dùng với firmware cho phép lưu hệ số.
- Đăng ký bì theo EPC, nhập vật tư theo mã, màu và lô. Mỗi giao dịch cân chỉ nhận một EPC.
- Tồn tịnh, kiểm kê RFID nhiều thẻ, đối soát theo lệnh, xuất CSV và in lại phiếu.
- Sao lưu JSON gồm hồ sơ hộp, lịch sử nhập, cấp phát và hoàn trả. Hỗ trợ lịch sử cũ thiếu metadata; khi kho hỏng, giữ bản thô tại khóa localStorage có hậu tố `-recovery-<uuid>` trước khi phục hồi. Nếu không đủ bộ nhớ, dừng và giữ kho hiện tại.
- Kho mô phỏng tách khỏi kho thật. Dữ liệu gắn với trình duyệt và origin; không đồng bộ nhiều máy.
- Thanh bên ghim/tự thu, giao diện co giãn theo cửa sổ.

## Firmware và kiểm thử

Chạy `NAP_FIRMWARE.cmd` sau khi [cài thư viện và ngắt COM](../../README.md#nap-usb). Chọn BIN từ thư mục `firmware/releases/2026-12-20/N704-OLED/firmware/build` ở gốc repo. Tệp trùng tên trong `firmware/build` của app là bản cũ ngày 18/12. Xem [cách biên dịch N704-OLED](../../firmware/releases/2026-12-20/N704-OLED/README.md).

Từ thư mục app, chạy kiểm thử bằng PowerShell.

```powershell
node --test (Get-ChildItem .\tests\*.test.mjs).FullName
```

Bản quản lý vật tư đạt 184/184 ca kiểm thử Node, gồm 12 ca cho nghiệp vụ vật tư và kiểm kê. Cần kiểm tra riêng với cân và hai hộp gắn thẻ thật. Các kết quả dưới đây thuộc những phiên bản trước.

Bản 18/12/2026 đạt 69/69 ca Node. Chạy thêm `./tests/native/run.ps1` trên Windows có GCC để kiểm tra hiệu chuẩn, nút TARE, LED và bố cục OLED. [Kết quả trên board theo phiên bản](HARDWARE_TEST.md).

Bản 12/12/2026 đạt 56/56 ca kiểm thử phần mềm, gồm [3 ca về giao diện và ngôn ngữ](tests/preferences.test.mjs) bổ sung cho 53 ca của bản 10/12. Bộ kiểm thử giao thức dùng file BIN đi kèm. Độ chính xác của cân và độ bền phần cứng cần được kiểm tra riêng trên thiết bị.
