# Ảnh dự án

## Ứng dụng RFID Scale

Các ảnh dưới đây chụp trên Chrome ở chế độ **Mô phỏng**. EPC và số cân là dữ liệu minh họa. Bạn có thể [thử lại kịch bản hai hộp](../../outputs/rfid-scale-f103-app/README.md#demo-hai-hộp) mà không cần kết nối thiết bị.

### Cân và nhận dạng hộp

Thẻ UHF nhận dạng hộp A chứa Green Masterbatch. Cân báo 1.350 g cả hộp. Trừ bì 150 g, lượng vật tư tịnh là 1.200 g.

![Cân ổn định và nhận dạng một EPC của hộp A](app/can-rfid.png)

### Cấp phát và hoàn trả

| Cấp hộp A cho lệnh LSX-001 | Đối soát khi trả hộp A |
| --- | --- |
| ![Phiếu cấp phát với định mức 300 g](app/cap-phat.png) | ![Hộp còn 870 g, vượt định mức 30 g](app/doi-soat.png) |

Khối lượng cả hộp giảm từ 1.350 g xuống 1.020 g. Lệnh sản xuất đã dùng **330 g**, vượt định mức 300 g là **30 g (+10%)**.

### Tồn kho và biến động

Kho còn **1.870 g** gồm 870 g Green Masterbatch và 1.000 g Red Masterbatch.

![Tổng quan kho sau khi hoàn trả và bảng tổng hợp theo mã vật tư](app/ton-kho.png)

Bảng hiển thị giao dịch mới nhất ở trên. Khi cấp cả hộp A, tồn kho giảm từ 2.200 g xuống 1.000 g. Khi nhận lại hộp, kho tăng thêm 870 g.

![Biến động sau hai lần nhập, một lần cấp và một lần hoàn trả](app/bien-dong.png)

### Nhập số liệu theo lô

Phiếu dưới đây minh họa nhập thêm 500 kg Green Masterbatch mà không cần cân từng hộp. Con số 501,87 kg là tồn dự kiến trước khi xác nhận. Phiếu này chưa được lưu.

![Nhập thủ công 500 kg cho lô LOT-003](app/nhap-so-lieu.png)

### Kiểm kê RFID

Đầu phiên, app đã đọc được thẻ A. Trạng thái **Chưa tìm thấy** của hộp B chỉ cho biết EPC chưa xuất hiện trong phiên quét.

![Chế độ sáng với một hộp khớp và một hộp chưa tìm thấy](app/kiem-ke.png)

Khi thẻ B vào vùng đọc, cả hai EPC đều khớp với danh sách trong kho. Mỗi EPC chỉ được đếm một lần. Kiểm kê không thay đổi khối lượng tồn.

![Chế độ tối khi hai hộp đều khớp và phiên quét đã tạm dừng](app/kiem-ke-du.png)

## Màn hình OLED

![Các trạng thái cân ổn định, đạt 10 kg, cân động và quá tải](oled-128x64.png)
