# RFID Scale

Tôi thiết kế cân điện tử kết hợp đọc tag UHF RFID, dùng **STM32F103C8T6**, ADC **HX711**, module **Nation N704**, OLED và cổng **USB-C**. Mục tiêu thiết kế là tải tối đa **10 kg**, bước hiển thị vận hành **5 g**. Firmware hiện tại hiển thị **0,1 g để kiểm tra**; đây không phải kết quả xác nhận độ chính xác của cân.

**Mốc trước — 08/12/2026:** thay firmware chẩn đoán **STM32F407VE** bằng [project STM32F103C8T6 trên STM32CubeIDE](firmware/stm32f103/can_da2/). Đã bổ sung USB CDC, chuyển tiếp hai chiều USB ↔ USART2 tới Nation qua J6, đọc EPC trên Nextwaves và cài bootloader để nạp firmware qua USB-C. Cấu hình **Build and Flash** trong CubeIDE tự build, nạp và đọc lại Flash để kiểm tra; giữ phần đọc HX711, lọc cân và hiển thị OLED. Xem [thay đổi, hướng dẫn và kết quả kiểm chứng ngày 08/12/2026](docs/updates/2026-12-08-stm32f103-usb.md).

## Chức năng chính — bản 10/12/2026

- Đọc loadcell và RFID đồng thời qua một USB-C, hiển thị cân trên OLED và app.
- Trừ bì từ app có xác nhận; hiệu chuẩn hai điểm trên app hoặc nút TARE PB12, lưu hệ số vào Flash. Nút còn lại là RESET NRST.
- App Chrome có năm mục: cân, hiệu chuẩn, sản phẩm, xuất hàng và cài đặt. Thanh bên ghim/tự thu, giao diện co giãn theo cửa sổ.
- Chốt EPC + khối lượng khi cân ổn định, đọc lại một thẻ; ngăn nhiều thẻ và nhập trùng. Anten mặc định **4**.
- Tồn kho theo tên/lô/EPC, hạn dùng, biểu đồ tỷ trọng khối lượng; xuất hàng, in phiếu, CSV và sao lưu/khôi phục JSON.
- Khôi phục hỗ trợ dữ liệu cũ thiếu thông tin; giữ bản dữ liệu lỗi trước khi thay thế và chặn ghi đè khi tab khác vừa cập nhật.

Bản hiện tại nằm trong [app trạm cân F103](outputs/rfid-scale-f103-app/), gồm source firmware và BIN tương ứng. Firmware trong `firmware/stm32f103/can_da2/` giữ nguyên mốc 08/12 để đối chiếu; bản mới thay chế độ cầu nối độc quyền bằng giao thức dùng chung cân/RFID. [Đặc tả giao thức](outputs/rfid-scale-f103-app/firmware/PROTOCOL.md).

## Thiết kế cơ khí

[Thư mục mechanical](mechanical/README.md) gồm đáy cân chia bốn phần (STEP lắp ráp và từng phần), cùng hộp OLED/nút nhấn V7 (OpenSCAD, STL và ảnh dựng). Hộp V7 rộng 104 mm, sâu 33 mm, nghiêng 35°. Các kích thước lỗ OLED và khoảng dành dây còn cần kiểm tra mẫu thật; chưa xác nhận độ khớp sau in hoặc ghép hai bộ thành assembly chung.

## Tổng quan

| Khối | Vai trò |
| --- | --- |
| Load cell và HX711 | Thu tín hiệu khối lượng |
| STM32F103C8T6 | Xử lý dữ liệu cân, giao tiếp với module RFID và máy tính |
| Module Nation UHF RFID | Đọc tag và gửi dữ liệu về STM32 qua USART2 |
| OLED | Hiển thị khối lượng tại cân |
| USB-C | Cấp nguồn và truyền dữ liệu USB CDC tới máy tính |

Sơ đồ kết nối và ngân sách nguồn của phương án hiện tại nằm trong [thiết kế tích hợp Nation](docs/03b_tich_hop_Nation_15dBm.md).

## Thiết kế phần cứng

- [Schematic và PCB KiCad](outputs/nation_n704/pcb_RFID_scale/pcb_RFID_scale.kicad_pro) gồm các trang nguồn, MCU, HX711, USB, OLED và RFID Nation.
- [Quy tắc DRC](outputs/nation_n704/pcb_RFID_scale/pcb_RFID_scale.kicad_dru) và [footprint USB-C riêng](outputs/nation_n704/pcb_RFID_scale/RFID_Scale.pretty/) đi cùng dự án PCB.
- [Bảng phân chân STM32F103C8T6](docs/04_phan_chan_STM32F103C8T6.md) ghi các đường USB, USART2, HX711, OLED và nút TARE.
- [Tính toán thiết kế](docs/02_calculations.md) và [khảo sát linh kiện](docs/03_component_selection.md) lưu giả thiết, ngân sách nguồn và lựa chọn phần cứng.

Mở file `pcb_RFID_scale.kicad_pro` bằng KiCad để xem toàn bộ thiết kế.

## Kết quả kiểm chứng

Bản **10/12/2026**:

| Kiểm tra | Kết quả |
| --- | --- |
| Nạp qua USB-C và đọc lại Flash | Khớp 39.272/39.272 byte; board trở lại CDC trên COM9 |
| Một lượt probe anten 4 | 80 báo thẻ và 95 bản tin cân đồng thời; 0 lỗi CRC, STOP phản hồi 00 |
| Trừ bì | App báo hoàn tất, số cân quan sát quanh 0 g |
| Bộ kiểm thử phần mềm | 53/53 ca đạt, gồm giao thức, chốt cân, hiệu chuẩn giả lập, nhập/xuất, backup và phục hồi dữ liệu lỗi |

Chưa hiệu chuẩn bằng quả cân chuẩn trong buổi thử này, chưa kiểm chứng sai số toàn dải. Bước hiển thị vẫn **0,1 g**, chưa đổi về mục tiêu vận hành 5 g. Firmware BIN có SHA-256 `f6c85eeb57ed95034b0423072f7eb065d8c8e354d2c4c79ce6926fb8cba398a8`.

Các kết quả của mốc trước:


Thử trên board ngày **08/12/2026**, sau khi cài bootloader và nạp lại ứng dụng qua USB-C:

| Kiểm tra | Kết quả |
| --- | --- |
| Build Debug, tối ưu `-Os` | 0 lỗi, 0 cảnh báo; ảnh Flash 32.628 byte |
| Nạp USB và đọc lại | Khớp toàn bộ 32.628 byte; ứng dụng trở lại COM9 trên máy thử |
| Nation: một lượt inventory 5 giây, công suất thử 15 dBm | 37 báo thẻ, 3 EPC phân biệt; tất cả báo thẻ thu được qua ANT3 |
| Khung giao thức thu trong lượt thử và dừng | 40 khung, 0 lỗi CRC; có phản hồi STOP |
| Cân và app sau cập nhật | Có dữ liệu HX711; đã xác nhận OLED cập nhật và Nextwaves hiển thị EPC |

[Dữ liệu kiểm chứng](docs/validation/2026-12-08/results.json) và [khung RFID](docs/validation/2026-12-08/inventory_result.json) đi cùng source. Đây là kiểm tra chức năng của một cấu hình thử, chưa phải thử độ chính xác toàn dải tải, khoảng cách đọc hoặc độ bền chạy dài hạn.

## Cài đặt và vận hành

```sh
git clone --recurse-submodules https://github.com/nghlaren/RFID-Scale.git
cd RFID-Scale/outputs/rfid-scale-f103-app
node server.mjs
```

Cài Node.js 20 trở lên. Trên Windows có thể mở `START_APP.cmd` để khởi động bằng Chrome tại http://127.0.0.1:8766. [Hướng dẫn app, nạp firmware và chạy test](outputs/rfid-scale-f103-app/README.md).

Board đã có bootloader: dùng `NAP_FIRMWARE.cmd`, chọn `firmware/build/rfid-f103-app.bin` trong thư mục app. Ngắt các chương trình đang giữ COM trước khi nạp. Bản mới đặt ứng dụng ở **0x08002000**, giới hạn **54 KiB** và dành **2 KiB cuối Flash** cho hiệu chuẩn; giữ bootloader 8 KiB hiện có. Với board chưa có bootloader, xem [hướng dẫn bootloader](firmware/bootloader/README.md) trước khi nạp ứng dụng.

Build bản mới bằng GNU Arm GCC và `python firmware/build.py` từ thư mục app. Đặt `ARM_GCC_BIN` nếu bộ công cụ không được tìm thấy. Chạy `node --test tests/*.test.mjs` để kiểm phần mềm. [Hướng dẫn hiệu chuẩn](outputs/rfid-scale-f103-app/CALIBRATION.md).

## Cấu trúc mã nguồn

| Đường dẫn | Nội dung |
| --- | --- |
| [`outputs/rfid-scale-f103-app/`](outputs/rfid-scale-f103-app/) | App và firmware hiện tại, bộ nạp, kiểm thử |
| [`mechanical/`](mechanical/README.md) | Đáy cân và hộp OLED/nút V7 |
| [`firmware/stm32f103/can_da2/`](firmware/stm32f103/can_da2/) | Project CubeIDE: cân, OLED, USB CDC và Nation |
| [`firmware/stm32f103/can_da2/USB_Update/`](firmware/stm32f103/can_da2/USB_Update/) | Công cụ build, nạp và đọc lại firmware qua USB |
| [`firmware/bootloader/`](firmware/bootloader/) | Dapboot cấu hình cho board và submodule libopencm3 |
| [`firmware/releases/2026-12-08/`](firmware/releases/2026-12-08/) | File nạp đã kiểm chứng và SHA-256 |
| [`docs/updates/`](docs/updates/) | Thay đổi và hướng dẫn vận hành |
| [`docs/validation/2026-12-08/`](docs/validation/2026-12-08/) | Kết quả thử trên board |
| [`outputs/nation_n704/pcb_RFID_scale/`](outputs/nation_n704/pcb_RFID_scale/) | PCB STM32F103C8T6 hiện tại |

Firmware STM32F407VE trước đây còn trong [lịch sử Git trước lần chuyển đổi](https://github.com/nghlaren/RFID-Scale/tree/488eb4b0796f4c77fd3d0bea56440f20c4e0ee74/outputs/RFID_scale_diagnostic). Thư viện ST, CMSIS, USB Device, dapboot và libopencm3 giữ thông tin bản quyền và giấy phép trong từng thư mục.

## Cấu trúc tài liệu

- [`docs/00_requirements.md`](docs/00_requirements.md): mục tiêu và yêu cầu thiết kế.
- [`docs/01_block_diagram.md`](docs/01_block_diagram.md): sơ đồ khối.
- [`docs/03b_tich_hop_Nation_15dBm.md`](docs/03b_tich_hop_Nation_15dBm.md): giao tiếp Nation và thiết kế nguồn ở 15 dBm.
- [`docs/images/`](docs/images/): ảnh thực tế của cân, PCB và quá trình thử nghiệm.

Tài liệu thiết kế có cả yêu cầu dự kiến và phương án trước đây; trạng thái hiện tại là bản 10/12/2026 mô tả ở trên; ghi chú 08/12 lưu cấu hình của mốc trước.
