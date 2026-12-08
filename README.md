# RFID Scale

Tôi thiết kế cân điện tử kết hợp đọc tag UHF RFID, dùng **STM32F103C8T6**, ADC **HX711**, module **Nation N704**, OLED và cổng **USB-C**. Mục tiêu thiết kế là tải tối đa **10 kg**, bước hiển thị vận hành **5 g**. Firmware hiện tại hiển thị **0,1 g để kiểm tra**; đây không phải kết quả xác nhận độ chính xác của cân.

**Cập nhật 08/12/2026:** thay firmware chẩn đoán **STM32F407VE** bằng [project STM32F103C8T6 trên STM32CubeIDE](firmware/stm32f103/can_da2/). Đã bổ sung USB CDC, chuyển tiếp hai chiều USB ↔ USART2 tới Nation qua J6, đọc EPC trên Nextwaves và cài bootloader để nạp firmware qua USB-C. Cấu hình **Build and Flash** trong CubeIDE tự build, nạp và đọc lại Flash để kiểm tra; giữ phần đọc HX711, lọc cân và hiển thị OLED. Xem [thay đổi, hướng dẫn và kết quả kiểm chứng ngày 08/12/2026](docs/updates/2026-12-08-stm32f103-usb.md).

## Chức năng chính

- Đọc HX711 kênh A, gain 128; tự zero khi khởi động và đủ điều kiện ổn định.
- Lọc trên cửa sổ 8 mẫu, chốt khối lượng khi ổn định và cập nhật OLED mỗi 200 ms.
- USB CDC xuất `weight_g`, `raw`, `stable`, `tare` trước khi chuyển sang chế độ RFID.
- Chuyển tiếp giao thức nhị phân Nation qua USART2 với DMA, dùng được trên [Nextwaves Reader](https://app.nextwaves.com/reader): **NRN → cổng COM của board → 115200 → ANT3 → Start**.
- Nạp ứng dụng qua USB-C và kiểm tra toàn bộ dữ liệu đọc lại. Sau lần cài bootloader đầu tiên, cập nhật thông thường không cần ST-Link.

Gói OUT đầu tiên từ máy tính chuyển CDC sang chế độ RFID và ngừng bản tin cân text. HX711 và OLED vẫn chạy. Bản này chưa đóng gói khối lượng và EPC thành một bản ghi chung gửi lên app.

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

1. Clone repo, thêm submodule nếu cần build lại bootloader:

   ```sh
   git clone --recurse-submodules https://github.com/nghlaren/RFID-Scale.git
   ```

2. Trong STM32CubeIDE, import **Existing Projects into Workspace**, chọn `firmware/stm32f103/can_da2`. Build cấu hình **Debug** để tạo `Debug/can_da2.bin`. Đã kiểm chứng với **STM32CubeIDE 2.2.0**, GNU Arm **14.3.rel1**.
3. Board chưa có bootloader: dùng ST-Link và STM32CubeProgrammer nạp [`bootloader_and_app.bin`](firmware/releases/2026-12-08/bootloader_and_app.bin) tại **`0x08000000`**, Verify rồi Reset/Run.
4. Board đã có bootloader: [thiết lập công cụ USB trong CubeIDE](docs/updates/2026-12-08-stm32f103-usb.md#nap-trong-cubeide), rồi **Save All → Disconnect Nextwaves → Run → External Tools → can_da2 USB - Build and Flash**. Chờ `SUCCESS` trong Console rồi kết nối lại app.

Bootloader dùng vùng 8 KiB đầu Flash; project đã đặt ứng dụng tại **`0x08002000`**, tối đa 56 KiB. Chỉ nạp qua USB file ứng dụng build từ cấu hình này. Hệ số `CAL_FACTOR = -243.08` thuộc bộ cân đã thử, cần hiệu chuẩn lại khi thay load cell hoặc cơ khí.

## Cấu trúc mã nguồn

| Đường dẫn | Nội dung |
| --- | --- |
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

Tài liệu thiết kế có cả yêu cầu dự kiến và phương án trước đây; trạng thái firmware hiện tại được mô tả trong ghi chú cập nhật ngày 08/12/2026 ở trên.
