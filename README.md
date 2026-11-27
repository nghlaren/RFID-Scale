# RFID Scale

Dự án cân 10 kg đọc thẻ UHF RFID, đang trong giai đoạn thiết kế và thử nghiệm. **STM32F103C8T6 là MCU đã chốt cho PCB và firmware tiếp theo.** Kho này lưu bản thiết kế KiCad hiện hành, mã nguồn firmware chẩn đoán từ giai đoạn trước và tài liệu tính toán. Các mục tiêu về độ chính xác, thời gian ổn định và tính tương thích nguồn USB chưa được xác nhận bằng thử nghiệm đầy đủ.

## Cấu trúc

- `outputs/nation_n704/pcb_RFID_scale/`: sơ đồ, PCB, thư viện footprint riêng và quy tắc DRC của thiết kế hiện hành.
- `outputs/nation_n704/Thiet_ke_giao_tiep_N704.md`: ghi chú giao tiếp module Nation.
- `outputs/RFID_scale_diagnostic/`: firmware chẩn đoán **cũ** cho STM32F407VE, dự án IAR EWARM và mã phân tích log. Lưu để tham khảo thuật toán và kết quả thử nghiệm; đọc `READ_ME.txt` trước khi sử dụng.
- `docs/`: yêu cầu, sơ đồ khối, tính toán và khảo sát linh kiện. Một số tài liệu ghi lại phương án cũ; xem ngày và trạng thái trong từng tệp.

## Lưu ý về phiên bản phần cứng và phần mềm

PCB Nation hiện hành dùng STM32F103C8T6 và đây là đích phát triển firmware từ nay. Mã nguồn STM32F103 cho PCB này **chưa có trong kho**. Firmware chẩn đoán đang lưu là dự án STM32F407VE từ giai đoạn trước; chỉ chuyển thuật toán sau khi rà lại pin, clock, USB, bộ nhớ và ngoại vi, rồi biên dịch và thử trên bo STM32F103. Không nạp trực tiếp firmware F407 lên PCB F103.

Chưa xác nhận DRC cuối cùng hoặc khả năng sản xuất của PCB. Tệp Gerber cũ không được đưa vào kho để tránh dùng nhầm cho chế tạo.

Mở `outputs/nation_n704/pcb_RFID_scale/pcb_RFID_scale.kicad_pro` bằng KiCad để xem thiết kế. Mở `outputs/RFID_scale_diagnostic/EWARM/Project.eww` bằng IAR Embedded Workbench để xem dự án firmware chẩn đoán. Firmware này chưa được xác nhận chạy trên phần cứng thực.

Các file báo cáo cá nhân, log đo thô, bản nháp thử nghiệm, bản xuất PDF/Gerber và sản phẩm biên dịch được giữ cục bộ. Thư viện STM32 HAL/CMSIS đi kèm giữ nguyên các thông báo giấy phép của nhà cung cấp.
