# RFID Scale

Tôi thiết kế cân điện tử tải tối đa **10 kg** với bước hiển thị **5 g**, kết hợp đọc tag UHF RFID để gửi khối lượng và mã hàng về máy tính. Thiết kế hiện tại dùng **STM32F103C8T6**, ADC **HX711**, module RFID **Nation** và một cổng **USB-C** cho nguồn cùng dữ liệu.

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

## Phiên bản PCB và firmware

| Thành phần trong repo | Vi điều khiển | Mục đích |
| --- | --- | --- |
| `outputs/nation_n704/pcb_RFID_scale/` | **STM32F103C8T6** | PCB hiện tại và nền tảng firmware tiếp theo |
| `outputs/RFID_scale_diagnostic/` | STM32F407VE | Firmware chẩn đoán của giai đoạn trước, dùng tham khảo thuật toán và dữ liệu thử nghiệm |

Tôi giữ firmware STM32F407VE trong repo để đối chiếu quá trình phát triển. Khi chuyển sang STM32F103C8T6, phần USB, chân ngoại vi và cấu hình bộ nhớ sẽ được triển khai theo PCB hiện tại. Dự án IAR của bản chẩn đoán nằm ở `outputs/RFID_scale_diagnostic/EWARM/Project.eww`.

## Cấu trúc tài liệu

- [`docs/00_requirements.md`](docs/00_requirements.md): mục tiêu và yêu cầu thiết kế.
- [`docs/01_block_diagram.md`](docs/01_block_diagram.md): sơ đồ khối.
- [`docs/03b_tich_hop_Nation_15dBm.md`](docs/03b_tich_hop_Nation_15dBm.md): giao tiếp Nation và thiết kế nguồn ở 15 dBm.
- [`docs/images/`](docs/images/): ảnh thực tế của cân, PCB và quá trình thử nghiệm.
