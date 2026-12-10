# Thiết kế vỏ cân

## Đáy cân

[scale-bottom](scale-bottom/) chứa file STEP lắp ráp `scale_bottom_4parts_assembly.step` và bốn chi tiết `scale_bottom_q1.step` đến `scale_bottom_q4.step`, lấy từ gói scale_bottom.zip. Mở file assembly bằng phần mềm CAD hỗ trợ STEP để kiểm tra bố trí trước khi xuất STL và cắt lớp. Chưa xác minh độ khớp với thân cân bằng mẫu in.

![Phối cảnh đáy cân](scale-bottom/preview.png)

Ảnh dựng từ [nguồn OpenSCAD đáy cân](scale-bottom/scale_bottom_shell.scad), chế độ `assembled`. Nguồn này được bổ sung sau gói STEP ở trên; các file STEP cũ được giữ nguyên.

## Hộp OLED và nút nhấn V7

[oled-enclosure-v7](oled-enclosure-v7/) có nguồn OpenSCAD, STL từng chi tiết và ảnh dựng. Thân rộng 104 mm, sâu 33 mm, mặt nghiêng 35°, tổng rộng gồm tai khoảng 128 mm. Cao lớn nhất sau bo khoảng 29,26 mm.

![Hộp OLED V7](oled-enclosure-v7/preview_v7.png)

- In một thân, một nắp, hai chụp nút và một thanh chặn nút. File print_layout dùng để xem bố trí các chi tiết.
- Mở `OLED_Enclosure_A_v7.scad` bằng OpenSCAD; chọn `part` là body/lid/button_cap/button_retainer, F6 rồi xuất STL nếu cần chỉnh kích thước.
- OLED SSD1306 0,96 inch, hai nút B3F-4055. Chức năng điện hiện tại: TARE PB12 và RESET NRST.
- Tâm lỗ OLED 20,8 × 22,9 mm và chiều dày module 3 mm vẫn là giả định. Khoảng dành OLED/dây 9 mm chỉ còn khoảng hở 0,26 mm ở góc thấp; cần đo lại và thử lắp trước khi in bản cuối.

Hai bộ CAD được lưu cùng dự án; chưa ghép thành assembly CAD chung hoặc xác nhận lắp vừa nhau. Ảnh trong thư mục là ảnh dựng, không phải ảnh mẫu đã in.
