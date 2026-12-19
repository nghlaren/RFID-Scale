# RFID Scale

[Firmware thử nghiệm E4 cho STM32F103](firmware/releases/2026-12-20/E4/) · OLED 0,1 g, K cố định, giới hạn thử 8,6 kg. Bản này được lưu riêng với firmware mặc định của app.

Tôi thiết kế cân điện tử kết hợp đọc tag UHF RFID, dùng **STM32F103C8T6**, ADC **HX711**, module **Nation N704**, OLED và cổng **USB-C**. Mục tiêu thiết kế là tải tối đa **10 kg**, bước hiển thị vận hành **5 g**. 

## Quá trình phát triển

Các mốc dưới đây là trạng thái kỹ thuật của từng phiên bản. 

| Mốc | Thiết kế và chức năng | Cải tiến / giới hạn ở thời điểm đó |
| --- | --- | --- |
| [27/11/2026 — nền tảng F407 và PCB F103](https://github.com/nghlaren/RFID-Scale/tree/488eb4b) | Firmware chẩn đoán STM32F407VE dùng IAR; PCB Nation chọn STM32F103C8T6, HX711, OLED và USB-C | Lưu thuật toán và công cụ chẩn đoán để chuyển nền tảng. Chưa có firmware F103 trong repo; firmware F407 không nạp trực tiếp lên F103. |
| [08/12/2026 — F103 chạy trên board](https://github.com/nghlaren/RFID-Scale/tree/dcaa4cf) | Firmware CubeIDE cho F103; USB CDC, cầu nối USART2 tới Nation và bootloader USB-C | Nạp và đọc lại Flash thành công; đọc EPC trên Nextwaves. Khi chuyển sang RFID, bản tin cân text dừng dù HX711/OLED vẫn chạy. |
| [10/12/2026 — app trạm cân và hiệu chuẩn](https://github.com/nghlaren/RFID-Scale/tree/e7aec92) | Giao thức dùng chung cân/RFID, trừ bì và hiệu chuẩn qua app/PB12; lưu hệ số; kho theo EPC | Giải quyết việc không nhận cân và RFID cùng lúc của bản 08/12. Mặc định anten 4; 53 kiểm thử phần mềm đạt. Chưa kiểm chứng độ chính xác bằng tải chuẩn. |
| 10/12/2026 — giao diện, dữ liệu và cơ khí | Thiết kế lại giao diện app đẹp hơn, bổ sung các tính năng mới; file STEP đáy vỏ cân và hộp OLED + nút nhấn| Hoàn thiện thao tác và khả năng khôi phục dữ liệu; bổ sung CAD phục vụ in thử. Cơ khí vẫn cần đo, in và lắp kiểm tra. |
| [12/12/2026 — giao diện sáng/tối và VN/EN](https://github.com/nghlaren/RFID-Scale/tree/3ba7d81934c56bbddf63b09b0cad9e01c3d10768/outputs/rfid-scale-f103-app) | Đổi giao diện và ngôn ngữ ngay trong phiên cân. Trình duyệt ghi nhớ từng lựa chọn. | Giữ nguyên số cân, EPC và bước hiệu chuẩn khi đổi ngôn ngữ trong mô phỏng. Firmware giữ nguyên từ bản 10/12. |
| [18/12/2026 — điều khiển RFID](https://github.com/nghlaren/RFID-Scale/tree/b04e849eda35212addb6f78948a68a9efdccda63/outputs/rfid-scale-f103-app) | Chọn nhiều anten, chỉnh công suất từng cổng và Baseband. LED xanh báo EPC hợp lệ. | Giới hạn 15 dBm mỗi cổng. PB12 chỉ trừ bì khi thả nút. Hiệu chuẩn chuyển hoàn toàn sang app. |
| [18/12/2026 — theo dõi hiệu chuẩn](https://github.com/nghlaren/RFID-Scale/tree/a1b69d9df53aac3df67d2079b65b976620fe16f2/outputs/rfid-scale-f103-app) | STM32 gửi thêm pp, t và f qua USB-C. | Theo dõi độ dao động, thời gian ổn định và tốc độ lấy mẫu ngay trong lúc lấy mốc. |
| [18/12/2026 — OLED ba dòng](https://github.com/nghlaren/RFID-Scale/tree/3c13e2492c10a60f5876ce77579aa92782672bcd/outputs/rfid-scale-f103-app) | Bỏ tiêu đề, tăng cỡ chữ và căn giữa số cân. | Hiển thị đủ 10.000,0 g và giữ ba chỉ số trong giai đoạn hiệu chuẩn. |

Nguồn và README của từng mốc vẫn xem được qua các liên kết phiên bản trên. Kết quả đo của từng mốc được giữ riêng ở mục **Kết quả kiểm chứng** bên dưới.

<details>
<summary>Chi tiết bản 08/12/2026: chức năng và hướng dẫn build/nạp</summary>

Phần này mô tả bản lịch sử. Với bản hiện tại, dùng hướng dẫn **Cài đặt và vận hành** phía dưới. Bản 08/12 dùng tối đa 56 KiB ứng dụng; bản 10/12 giảm còn 54 KiB để dành vùng hiệu chuẩn, vì vậy không dùng hướng dẫn nạp bản cũ để cập nhật bản mới.

**Cập nhật 08/12/2026:** thay firmware chẩn đoán **STM32F407VE** bằng [project STM32F103C8T6 trên STM32CubeIDE](firmware/stm32f103/can_da2/). Đã bổ sung USB CDC, chuyển tiếp hai chiều USB ↔ USART2 tới Nation qua J6, đọc EPC trên Nextwaves và cài bootloader để nạp firmware qua USB-C. Cấu hình **Build and Flash** trong CubeIDE tự build, nạp và đọc lại Flash để kiểm tra; giữ phần đọc HX711, lọc cân và hiển thị OLED. Xem [thay đổi, hướng dẫn và kết quả kiểm chứng ngày 08/12/2026](docs/updates/2026-12-08-stm32f103-usb.md).

### Chức năng ở mốc 08/12/2026

- Đọc HX711 kênh A, gain 128; tự zero khi khởi động và đủ điều kiện ổn định.
- Lọc trên cửa sổ 8 mẫu, chốt khối lượng khi ổn định và cập nhật OLED mỗi 200 ms.
- USB CDC xuất `weight_g`, `raw`, `stable`, `tare` trước khi chuyển sang chế độ RFID.
- Chuyển tiếp giao thức nhị phân Nation qua USART2 với DMA, dùng được trên [Nextwaves Reader](https://app.nextwaves.com/reader): **NRN → cổng COM của board → 115200 → ANT3 → Start**.
- Nạp ứng dụng qua USB-C và kiểm tra toàn bộ dữ liệu đọc lại. Sau lần cài bootloader đầu tiên, cập nhật thông thường không cần ST-Link.

Gói OUT đầu tiên từ máy tính chuyển CDC sang chế độ RFID và ngừng bản tin cân text. HX711 và OLED vẫn chạy. Bản này chưa đóng gói khối lượng và EPC thành một bản ghi chung gửi lên app.

### Build và nạp bản 08/12/2026

1. Clone repo, thêm submodule nếu cần build lại bootloader:

   ```sh
   git clone --recurse-submodules https://github.com/nghlaren/RFID-Scale.git
   ```

2. Trong STM32CubeIDE, import **Existing Projects into Workspace**, chọn `firmware/stm32f103/can_da2`. Build cấu hình **Debug** để tạo `Debug/can_da2.bin`. Đã kiểm chứng với **STM32CubeIDE 2.2.0**, GNU Arm **14.3.rel1**.
3. Board chưa có bootloader: dùng ST-Link và STM32CubeProgrammer nạp [`bootloader_and_app.bin`](firmware/releases/2026-12-08/bootloader_and_app.bin) tại **`0x08000000`**, Verify rồi Reset/Run.
4. Board đã có bootloader: [thiết lập công cụ USB trong CubeIDE](docs/updates/2026-12-08-stm32f103-usb.md#nap-trong-cubeide), rồi **Save All → Disconnect Nextwaves → Run → External Tools → can_da2 USB - Build and Flash**. Chờ `SUCCESS` trong Console rồi kết nối lại app.

Bootloader dùng vùng 8 KiB đầu Flash; project đã đặt ứng dụng tại **`0x08002000`**, tối đa 56 KiB. Chỉ nạp qua USB file ứng dụng build từ cấu hình này. Hệ số `CAL_FACTOR = -243.08` thuộc bộ cân đã thử, cần hiệu chuẩn lại khi thay load cell hoặc cơ khí.

</details>

## Chức năng chính

- Đọc loadcell và RFID đồng thời qua một USB-C, hiển thị cân trên OLED và app.
- Trừ bì từ app hoặc nút TARE PB12. Hiệu chuẩn hai điểm và lưu hệ số vào Flash qua app. NRST dùng để reset.
- App có năm mục: cân, hiệu chuẩn, sản phẩm, xuất hàng và cài đặt. Thanh bên ghim/tự thu, giao diện co giãn theo cửa sổ.
- Chốt EPC + khối lượng khi cân ổn định, đọc lại một thẻ; ngăn nhiều thẻ và nhập trùng. Mặc định là anten **4**. Trong **Cài đặt**, chọn các cổng đã gắn anten. Trình duyệt ghi nhớ tổ hợp đã chọn.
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

### Ba lần cập nhật ngày 18/12/2026

| Bản nạp USB-C | Kết quả trên STM32F103C8T6 |
| --- | --- |
| [Điều khiển RFID · 39.596 byte](https://github.com/nghlaren/RFID-Scale/blob/b04e849eda35212addb6f78948a68a9efdccda63/outputs/rfid-scale-f103-app/firmware/build/rfid-f103-app.bin) | Trong 3,5 giây, nhận 19 bản tin cân và 1.047 lượt đọc từ 11 EPC, gồm 512 lượt ở ANT 3 và 535 lượt ở ANT 4. Không có lỗi CRC. |
| [Chỉ số hiệu chuẩn · 39.788 byte](https://github.com/nghlaren/RFID-Scale/blob/a1b69d9df53aac3df67d2079b65b976620fe16f2/outputs/rfid-scale-f103-app/firmware/build/rfid-f103-app.bin) | Chrome hiển thị pp, t và f khi chuẩn bị lấy mốc không tải. Đã hủy trước khi lưu hệ số. |
| [OLED ba dòng · 41.744 byte](outputs/rfid-scale-f103-app/firmware/build/rfid-f103-app.bin) | Đọc lại Flash khớp toàn bộ 41.744 byte. Bản build lại từ mã nguồn có cùng SHA-256. App đạt 69/69 kiểm thử Node. |

[Biên bản thử trên board](outputs/rfid-scale-f103-app/HARDWARE_TEST.md) · [Thông tin bản build](outputs/rfid-scale-f103-app/firmware/build/manifest.json) · [Hướng dẫn hiệu chuẩn](outputs/rfid-scale-f103-app/CALIBRATION.md)

![OLED khi cân ổn định, đạt 10 kg, cân động và quá tải](docs/images/oled-128x64.png)

*Ảnh dựng từ bộ đệm 128 × 64 pixel của firmware. Số liệu minh họa. Độ chia 0,1 g dùng để hiệu chỉnh. Độ chính xác toàn dải vẫn cần kiểm tra với tải chuẩn.*

### Các lần kiểm tra trước

**App ngày 12/12/2026** đạt 56/56 ca kiểm thử phần mềm. [Ba ca mới](outputs/rfid-scale-f103-app/tests/preferences.test.mjs) kiểm tra việc khôi phục tùy chọn, dịch thông báo và tiêu đề CSV, hiển thị lịch sử nhập và xuất ở cả hai ngôn ngữ. Mình đã thử chuyển VN/EN trong lúc cân và hiệu chuẩn bằng mô phỏng.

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

Chọn **VN** hoặc **EN** ở đầu trang và nhấn biểu tượng mặt trăng hoặc mặt trời để đổi giao diện. [Hướng dẫn sử dụng](outputs/rfid-scale-f103-app/README.md#giao-diện-và-ngôn-ngữ).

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

Tài liệu thiết kế có cả yêu cầu dự kiến và phương án trước đây. App và firmware hiện tại được cập nhật ngày 18/12/2026. Ghi chú 08/12 lưu cấu hình của mốc trước.
