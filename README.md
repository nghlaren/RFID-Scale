# RFID Scale

Cân dùng **STM32F103C8T6**, HX711, OLED và đầu đọc UHF RFID **Nation N704**. Một cáp USB-C truyền cả khối lượng và mã thẻ EPC tới ứng dụng chạy cục bộ trên máy tính.

[Ứng dụng Windows](outputs/rfid-scale-f103-app/) · [Firmware N704-OLED](firmware/releases/2026-12-20/N704-OLED/) · [Tệp BIN](firmware/releases/2026-12-20/N704-OLED/firmware/build/rfid-f103-app.bin) · [Thông số và SHA-256](firmware/releases/2026-12-20/N704-OLED/firmware/build/manifest.json)

**Nếu chỉ chuyển cân sang máy tính khác, bạn không cần nạp lại firmware.** Chương trình của cân nằm trên bo. Máy mới cần ứng dụng, quyền truy cập USB và bản sao lưu nếu muốn chuyển dữ liệu kho.

| Bạn đang dùng thiết bị nào? | Các bước cần làm |
| --- | --- |
| Cân đã chạy N704-OLED có đồng bộ màn hình | [Tải dự án](#tai-du-an) → [Chạy app](#chay-app) → [Chuyển kho nếu cần](#chuyen-kho) |
| Cân đang chạy bản cũ và đã có bootloader USB | [Tải dự án](#tai-du-an) → [Nạp qua USB-C](#nap-usb) → [Chạy app](#chay-app) |
| Bo STM32F103C8T6 mới, chưa có bootloader | [Tải dự án](#tai-du-an) → [Cài bootloader bằng ST-Link](#bo-moi) → [Nạp qua USB-C](#nap-usb) → [Chạy app](#chay-app) |

## Bản hiện tại

| Thành phần | Cách hoạt động |
| --- | --- |
| OLED | Hiển thị theo bước **5 g**. Dòng trạng thái hiện `ZERO`, `DANG CAN`, `ON DINH`, `NGOAI DAI` hoặc `QUA TAI`. Đã bỏ nhãn E4. |
| Cân điện tử trên app | Khi hiện **OLED · R2**, ô **Khối lượng** lấy đúng dòng chính từ OLED (**d = 5 g**) trong từng bản tin, gồm cả cảnh báo ngoài dải và quá tải. App chốt bì và khối lượng từng lượt theo OLED, lưu riêng số USB gốc. |
| [Quản lý vật tư](outputs/rfid-scale-f103-app/README.md) | Cân từng hộp theo EPC, theo dõi tồn tịnh và đối soát tiêu hao theo lệnh sản xuất. Kiểm kê RFID đếm nhiều EPC và không ghi khối lượng. |
| Khối lượng qua USB | Trường `weight_g` có một chữ số thập phân. K cố định **−241,400 count/g** cho cân thử. Có thể trừ bì bằng app hoặc nút TARE (PB12). Bản này không ghi K mới qua mục Hiệu chuẩn. |
| Dải tải | Mục tiêu thiết kế 10 kg. Dải đã thử tới **8,6 kg**. Chưa xác nhận độ chính xác đến 10 kg. |
| RFID | Bật hoặc tắt toàn bộ đầu đọc từ app, giữ lựa chọn cổng. Khi tắt, cân vẫn gửi dữ liệu qua USB. Khi bật, app giới hạn công suất tối đa 15 dBm mỗi cổng. |
| App | Sáu mục gồm Cân điện tử, Hiệu chuẩn, Kiểm thử, Sản phẩm, Xuất hàng và Cài đặt. Hỗ trợ giao diện sáng/tối và tiếng Việt/Anh. |

> **Khi đánh giá sai số, hãy dùng số đo USB.** N704-OLED kế thừa [quy tắc nhận diện bộ tạ thử R2](firmware/releases/2026-12-20/N704-OLED/firmware/Core/Src/check_display.c). Chẳng hạn, khi nhận diện mốc 6 kg, OLED có thể hiện 6.000 g cho số đo từ 5.940 đến 6.030 g. Khi đó, app ghi vào kho 6.000 g. **Hiệu chuẩn → Đối chiếu** hiển thị số đo USB làm tròn đến 1 g. Dữ liệu kiểm thử vẫn giữ độ phân giải gốc. Bước hiển thị 5 g không bảo đảm sai số ±5 g.

<a id="tai-du-an"></a>

## 1. Tải dự án trên Windows

Cài [Google Chrome](https://www.google.com/chrome/) và [Node.js](https://nodejs.org/en/download) phiên bản 20 trở lên. Chỉ cần Python khi nạp firmware. Chạy app với các tệp có sẵn, không cần cài gói npm hay STM32CubeIDE.

- **Tải ZIP** trên GitHub bằng **Code → Download ZIP**, rồi giải nén toàn bộ. Giữ cả hai thư mục `outputs` và `firmware` cùng cấp để bộ nạp tìm đúng bản BIN.
- **Nếu dùng Git**, mở PowerShell trong thư mục muốn lưu dự án và chạy

```powershell
git clone https://github.com/nghlaren/RFID-Scale.git
Set-Location .\RFID-Scale
```

Các lệnh bên dưới đều bắt đầu ở **thư mục gốc** chứa README này. Nếu tải ZIP, mở PowerShell trong thư mục đã giải nén có cả `firmware` và `outputs`. Chạy `node --version` để kiểm tra cài đặt.

<a id="chay-app"></a>

## 2. Chạy app và kết nối cân

1. Nếu dùng RFID, gắn anten vào đúng cổng trước khi cấp nguồn. Để mâm trống, cắm cáp USB-C có truyền dữ liệu và đóng các chương trình đang giữ cổng COM, kể cả Nextwaves và Hercules.
2. Nhấp đúp [START_APP.cmd](outputs/rfid-scale-f103-app/START_APP.cmd) trong `outputs\rfid-scale-f103-app`. App mở Chrome tại [http://127.0.0.1:8766](http://127.0.0.1:8766). Nếu muốn tự chạy máy chủ, dùng lệnh sau, giữ cửa sổ PowerShell mở rồi truy cập địa chỉ trên.

   ```powershell
   node .\outputs\rfid-scale-f103-app\server.mjs
   ```

3. Trong **Cài đặt → Đầu đọc N704**, chọn **Tắt anten** nếu chỉ cần cân. Nếu cần đọc thẻ, chọn các cổng đã gắn anten trong tab **Anten**. Mặc định là cổng 4. Có thể chọn trước khi kết nối.
4. Nhấn **Kết nối**, chọn cổng USB của STM32F103 trong hộp thoại Chrome và cho phép kết nối. Số COM tùy máy. Đợi trạng thái **Đang nhận dữ liệu** và số cân ổn định khi mâm trống.
5. Đặt một vật lên cân và kiểm tra số đo thay đổi. Khi cần RFID, nhấn **Bật anten** nếu đang tắt. Chờ **Đang quét thẻ**, đưa một thẻ vào vùng đọc và kiểm tra EPC. Khi đổi cổng đang quét, nhấn **Áp dụng anten**.

**Kiểm tra đồng bộ OLED.** Sau khi nâng cấp, nhấn **Ctrl + F5** và kết nối lại. Khi thấy **OLED · R2**, app đang dùng dòng hiển thị do cân gửi. Nếu chỉ thấy **Trực tiếp**, kiểm tra phiên bản firmware. Bản cũ không có trường `oled` và chế độ mô phỏng đều dùng số đo làm tròn theo bước 5 g. Nếu mất tín hiệu, app bỏ số cũ.

App ghi nhớ lựa chọn anten trong trình duyệt. Khi đã kết nối, app đợi bo xác nhận lệnh tắt. Trong lúc tắt anten, các thao tác cần EPC sẽ bị chặn. Để thử giao diện trước khi có cân, chọn **Cài đặt → Thử mô phỏng**.

### Quản lý vật tư trên app

Ví dụ mô phỏng với hai hộp Green và Red Masterbatch. Sau khi hoàn trả hộp A, app ghi nhận tiêu hao **330 g** và tồn kho **1.870 g**.

![Tổng quan vật tư và tồn kho sau khi hoàn trả hộp A](docs/images/app/ton-kho.png)

[Xem ảnh từng bước](docs/images/README.md) · [Thử kịch bản hai hộp](outputs/rfid-scale-f103-app/README.md#demo-hai-hộp)

### Kiểm thử và vận hành

- Mở **Kiểm thử** để chọn một trong 10 bài đã có dữ liệu lịch sử. Chọn **Tập bằng mô phỏng** để xem trình tự. Đổi **VN / EN** ngay trong phiên để dịch hướng dẫn, trạng thái và bảng kết quả. Dữ liệu đã lưu và nội dung tệp Excel giữ nguyên.
- Bài **QT-01** yêu cầu ghi K nên chỉ chạy mô phỏng với N704-OLED. Bài **GĐ2-04** cần bật quét RFID trước khi bắt đầu.
- Khi nhập bằng cân, app yêu cầu cân ổn định và đúng một EPC. Với lô chưa chia vào hộp, chọn **Vật tư → Nhập kho → Nhập số liệu** để nhập theo kg hoặc g.

<a id="chuyen-kho"></a>

### Chuyển dữ liệu kho sang máy mới

Trên máy cũ, mở **Cài đặt → Dữ liệu trên máy → Tải bản sao lưu**. Chuyển tệp JSON sang máy mới, mở app ở cùng chế độ **Thiết bị thật** hoặc **Mô phỏng** rồi chọn **Khôi phục JSON**. Sao lưu dữ liệu hiện có trên máy mới trước khi xác nhận thay thế. Kiểm tra lại số lượt nhập và phiếu xuất.

Bản sao lưu kho không chứa lịch sử kiểm thử. Nếu cần giữ kết quả đo, hãy xuất Excel trên máy cũ. Dùng cùng hồ sơ Chrome và địa chỉ `http://127.0.0.1:8766` trong các lần chạy sau để truy cập đúng dữ liệu đã lưu.

<a id="nap-usb"></a>

## 3. Nạp N704-OLED qua USB-C

Dùng cho bo **STM32F103C8T6 đã có bootloader RFID Scale**. Chỉ kết nối một bo cần nạp. Quy trình sẽ ghi đè ứng dụng đang có và khởi động lại cân.

### Chuẩn bị bộ nạp trên máy mới

Cài [Python cho Windows](https://www.python.org/downloads/windows/) kèm pip và bật tùy chọn thêm Python vào PATH. Đã thử với Python 3.11 x64. Mở lại PowerShell ở thư mục gốc dự án rồi chạy

```powershell
python --version
python -m pip install --no-user --target .\outputs\rfid-scale-f103-app\firmware\USB_Update\deps -r .\outputs\rfid-scale-f103-app\firmware\USB_Update\requirements.txt
```

Chỉ cần cài một lần cho mỗi thư mục dự án. Tùy chọn `--no-user` tránh xung đột với `--target` khi pip mặc định cài theo tài khoản Windows.

### Chọn đúng tệp và nạp

1. Trong app, nhấn **Ngắt kết nối**. Đóng các chương trình khác đang giữ COM. Để mâm trống và giữ cáp USB-C kết nối suốt quá trình nạp.
2. Nhấp đúp [NAP_FIRMWARE.cmd](outputs/rfid-scale-f103-app/NAP_FIRMWARE.cmd) trong `outputs\rfid-scale-f103-app`. Hộp chọn tệp sẽ mở thư mục build của N704-OLED nếu bạn đã tải đủ repo.
3. Kiểm tra đường dẫn trước khi nhấn **OK**. Chọn đúng [tệp ứng dụng N704-OLED](firmware/releases/2026-12-20/N704-OLED/firmware/build/rfid-f103-app.bin) dưới đây.

   ```text
   firmware\releases\2026-12-20\N704-OLED\firmware\build\rfid-f103-app.bin
   ```

   **Có nhiều tệp trùng tên.** Bản cần nạp dài **44.536 byte**. Tệp trong `outputs\rfid-scale-f103-app\firmware\build` thuộc bản cũ. Không chọn `bootloader.bin` hoặc `bootloader_and_app.bin` trong bộ nạp USB.

4. Cổng COM sẽ tạm biến mất khi bo vào chế độ nạp DFU. Bộ nạp ghi ứng dụng, khởi động lại, vào DFU lần nữa và đọc lại Flash. Chờ đến khi thấy dòng sau, với số COM thực tế của máy.

   ```text
   SUCCESS: all 44536 bytes verified over USB. Board ready on COM…
   ```

5. [Kết nối lại app](#chay-app). Kiểm tra số cân cập nhật khi chọn **Tắt anten**, sau đó bật lại nếu cần đọc thẻ.

<details>
<summary>Kiểm tra SHA-256 hoặc nạp trực tiếp bằng PowerShell</summary>

Từ thư mục gốc, kiểm tra tệp trước khi nạp.

```powershell
$bin = '.\firmware\releases\2026-12-20\N704-OLED\firmware\build\rfid-f103-app.bin'
(Get-Item -LiteralPath $bin).Length
(Get-FileHash -LiteralPath $bin -Algorithm SHA256).Hash
```

Giá trị SHA-256 phải khớp `ce387ab13d648a462a83b88a9cd2ba22e54ba3ed70930cc6257eb2e68a619ead`. Nếu tệp khác, dừng lại và kiểm tra bản tải.

Nếu không dùng hộp chọn tệp, chạy hai lệnh sau trong cùng cửa sổ sau khi kiểm tra tệp và ngắt COM. Lệnh cuối **bắt đầu nạp ngay**.

```powershell
$env:PYTHONPATH = (Resolve-Path .\outputs\rfid-scale-f103-app\firmware\USB_Update\deps).Path
python .\outputs\rfid-scale-f103-app\firmware\USB_Update\update_usb.py $bin
```

</details>

<a id="bo-moi"></a>

## 4. Bo mới chưa có bootloader

Chỉ thực hiện một lần cho **bo trống đúng thiết kế RFID Scale**. Nếu cân đã cập nhật được qua USB-C, bỏ qua phần này.

1. Dùng ST-Link qua SWD và [STM32CubeProgrammer](https://www.st.com/en/development-tools/stm32cubeprog.html). Kiểm tra đúng MCU STM32F103C8T6 trước khi ghi.
2. Nạp [bootloader_and_app.bin](firmware/releases/2026-12-08/bootloader_and_app.bin) tại **`0x08000000`**, chọn **Verify** rồi **Reset/Run**. Đây là ảnh khởi tạo có bootloader và ứng dụng cũ. [Xem cấu hình bootloader](firmware/bootloader/README.md).
3. Sau khi bo xuất hiện trên USB, làm theo [bước 3](#nap-usb) để cập nhật lên N704-OLED. Ứng dụng mới bắt đầu tại **`0x08002000`**. Vùng bootloader chiếm 8 KiB đầu, ứng dụng tối đa 54 KiB, hai trang cuối 2 KiB được dành riêng.

## Xử lý sự cố

| Hiện tượng | Cách kiểm tra |
| --- | --- |
| App không mở | Kiểm tra `node --version` và Chrome. Thử chạy `node .\outputs\rfid-scale-f103-app\server.mjs` để xem lỗi. Nếu cổng 8766 đã có bản app cũ, dừng đúng tiến trình máy chủ cũ rồi mở lại bản mới. |
| Chrome không thấy cân hoặc COM đang bận | Dùng cáp truyền dữ liệu. Kiểm tra thiết bị USB Serial `0483:5740` trong Device Manager. Đóng tab hoặc phần mềm đang giữ COM rồi thử lại. Không cố định COM9. |
| Không thấy công tắc anten hoặc bo không xác nhận | Kiểm tra đúng app và firmware N704-OLED. Tải lại trang bằng **Ctrl + F5** và kết nối lại. |
| Bộ nạp báo thiếu thư viện Python | Chạy lại lệnh pip ở bước 3 từ thư mục gốc. Nếu máy có nhiều bản Python, dùng cách nạp trực tiếp bằng PowerShell với bản Python đã cài thư viện. |
| Không vào được DFU, mất COM sau khi nạp hoặc bước xác minh bị gián đoạn | Giữ **TARE**, nhấn rồi thả **RESET**, sau đó thả **TARE**. Kiểm tra `RFID Scale USB Bootloader` với mã `1209:DB42` và driver WinUSB rồi chạy lại bộ nạp. Giữ driver USB Serial của cổng cân `0483:5740`. |

## Kiểm chứng bản hiện tại

- [Firmware N704-OLED](firmware/releases/2026-12-20/N704-OLED/) đã nạp và đọc lại khớp đủ 44.536 byte. Phát lại 9.192 mẫu ADC cho cùng kết quả ở 31 mốc sau khi thêm trường `oled`.
- [App trạm cân](outputs/rfid-scale-f103-app/) đạt 172/172 kiểm thử Node.js. Cả 10 bài mô phỏng đã chạy đến cuối trên Chrome ở chế độ EN. Các phép thử này kiểm tra phần mềm, chưa xác nhận độ chính xác của cân.

<details>
<summary>Chạy kiểm thử và biên dịch lại firmware</summary>

Từ thư mục gốc, dùng PowerShell để chạy các bài kiểm thử app.

```powershell
node --test (Get-ChildItem .\outputs\rfid-scale-f103-app\tests\*.test.mjs).FullName
```

Để tự biên dịch, dùng GNU Arm GCC và đặt `ARM_GCC_BIN` tới thư mục chứa `arm-none-eabi-gcc` nếu cần. Bài kiểm tra OLED trên máy tính dùng GCC cho Windows. Hai lệnh dưới đây không nạp bo.

```powershell
python .\firmware\releases\2026-12-20\N704-OLED\firmware\build.py
python .\firmware\releases\2026-12-20\N704-OLED\tests\test_display.py
```

</details>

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

## Thiết kế cơ khí

[Thư mục mechanical](mechanical/README.md) gồm đáy cân chia bốn phần (STEP lắp ráp và từng phần), cùng hộp OLED/nút nhấn V7 (OpenSCAD, STL và ảnh dựng). Hộp V7 rộng 104 mm, sâu 33 mm, nghiêng 35°. Các kích thước lỗ OLED và khoảng dành dây còn cần kiểm tra mẫu thật; chưa xác nhận độ khớp sau in hoặc ghép hai bộ thành assembly chung.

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
| [20/12/2026 — E4](firmware/releases/2026-12-20/E4/) | K cố định −241,400 count/g, OLED 0,1 g | Bản dùng khi hiệu chỉnh. |
| [20/12/2026 — N704-OLED](https://github.com/nghlaren/RFID-Scale/commit/8f89e21200bc59bc82a38c460abdaa9858036b6d) | Điều khiển đầu đọc, OLED 5 g, bỏ chữ E4 trên màn hình | Giữ quy tắc hiển thị bộ tạ R2 và số đo gốc qua USB. |
| [20/12/2026 — app và kiểm thử](https://github.com/nghlaren/RFID-Scale/commit/8e19995bdb7ce6417414043813305175f18ebb8e) | Tắt anten khi chỉ cần cân và chuyển ngôn ngữ trong phiên kiểm thử | Giữ lại 10 bài đã chạy và lịch sử các phiên cũ. |

Xem [cách biên dịch và kết quả thử bản ngày 08/12](docs/updates/2026-12-08-stm32f103-usb.md). Dùng [hướng dẫn nạp N704-OLED](#nap-usb) để cập nhật cân hiện tại.

<details>
<summary>Kết quả kiểm chứng các phiên bản cũ, từ 08/12 đến 18/12/2026</summary>

### Ba lần cập nhật ngày 18/12/2026

| Bản nạp USB-C | Kết quả trên STM32F103C8T6 |
| --- | --- |
| [Điều khiển RFID · 39.596 byte](https://github.com/nghlaren/RFID-Scale/blob/b04e849eda35212addb6f78948a68a9efdccda63/outputs/rfid-scale-f103-app/firmware/build/rfid-f103-app.bin) | Trong 3,5 giây, nhận 19 bản tin cân và 1.047 lượt đọc từ 11 EPC, gồm 512 lượt ở ANT 3 và 535 lượt ở ANT 4. Không có lỗi CRC. |
| [Chỉ số hiệu chuẩn · 39.788 byte](https://github.com/nghlaren/RFID-Scale/blob/a1b69d9df53aac3df67d2079b65b976620fe16f2/outputs/rfid-scale-f103-app/firmware/build/rfid-f103-app.bin) | Chrome hiển thị pp, t và f khi chuẩn bị lấy mốc không tải. Đã hủy trước khi lưu hệ số. |
| [OLED ba dòng · 41.744 byte](outputs/rfid-scale-f103-app/firmware/build/rfid-f103-app.bin) | Đọc lại Flash khớp toàn bộ 41.744 byte. Bản build lại từ mã nguồn có cùng SHA-256. App đạt 69/69 kiểm thử Node. |

[Biên bản thử trên board](outputs/rfid-scale-f103-app/HARDWARE_TEST.md) · [Thông tin bản build](outputs/rfid-scale-f103-app/firmware/build/manifest.json) · [Hướng dẫn hiệu chuẩn](outputs/rfid-scale-f103-app/CALIBRATION.md)

![OLED khi cân ổn định, đạt 10 kg, cân động và quá tải](docs/images/oled-128x64.png)

*Ảnh dựng từ bộ đệm 128 × 64 pixel của bản 18/12. Số liệu minh họa. Độ chia 0,1 g dùng để hiệu chỉnh. Độ chính xác toàn dải vẫn cần kiểm tra với tải chuẩn.*

### Các lần kiểm tra trước

**App ngày 12/12/2026** đạt 56/56 ca kiểm thử phần mềm. [Ba ca mới](outputs/rfid-scale-f103-app/tests/preferences.test.mjs) kiểm tra việc khôi phục tùy chọn, dịch thông báo và tiêu đề CSV, hiển thị lịch sử nhập và xuất ở cả hai ngôn ngữ. Mình đã thử chuyển VN/EN trong lúc cân và hiệu chuẩn bằng mô phỏng.

#### Bản 10/12/2026

| Kiểm tra | Kết quả |
| --- | --- |
| Nạp qua USB-C và đọc lại Flash | Khớp 39.272/39.272 byte; board trở lại CDC trên COM9 |
| Một lượt probe anten 4 | 80 báo thẻ và 95 bản tin cân đồng thời; 0 lỗi CRC, STOP phản hồi 00 |
| Trừ bì | App báo hoàn tất, số cân quan sát quanh 0 g |
| Bộ kiểm thử phần mềm | 53/53 ca đạt, gồm giao thức, chốt cân, hiệu chuẩn giả lập, nhập/xuất, backup và phục hồi dữ liệu lỗi |

Tại mốc 10/12, bước hiển thị là 0,1 g và độ chính xác toàn dải chưa được kiểm chứng. Firmware BIN có SHA-256 `f6c85eeb57ed95034b0423072f7eb065d8c8e354d2c4c79ce6926fb8cba398a8`.

Thử trên board ngày **08/12/2026**, sau khi cài bootloader và nạp lại ứng dụng qua USB-C.

| Kiểm tra | Kết quả |
| --- | --- |
| Build Debug, tối ưu `-Os` | 0 lỗi, 0 cảnh báo; ảnh Flash 32.628 byte |
| Nạp USB và đọc lại | Khớp toàn bộ 32.628 byte; ứng dụng trở lại COM9 trên máy thử |
| Nation: một lượt inventory 5 giây, công suất thử 15 dBm | 37 báo thẻ, 3 EPC phân biệt; tất cả báo thẻ thu được qua ANT3 |
| Khung giao thức thu trong lượt thử và dừng | 40 khung, 0 lỗi CRC; có phản hồi STOP |
| Cân và app sau cập nhật | Có dữ liệu HX711; đã xác nhận OLED cập nhật và Nextwaves hiển thị EPC |

[Dữ liệu kiểm chứng](docs/validation/2026-12-08/results.json) và [khung RFID](docs/validation/2026-12-08/inventory_result.json) đi cùng source. Đây là kiểm tra chức năng của một cấu hình thử, chưa phải thử độ chính xác toàn dải tải, khoảng cách đọc hoặc độ bền chạy dài hạn.

</details>

## Cấu trúc mã nguồn

| Đường dẫn | Nội dung |
| --- | --- |
| [`outputs/rfid-scale-f103-app/`](outputs/rfid-scale-f103-app/) | App, bộ nạp USB, kiểm thử và firmware cũ của app |
| [`firmware/releases/2026-12-20/N704-OLED/`](firmware/releases/2026-12-20/N704-OLED/) | Firmware hiện tại, BIN, thông số build và kiểm thử OLED |
| [`mechanical/`](mechanical/README.md) | Đáy cân và hộp OLED/nút V7 |
| [`firmware/stm32f103/can_da2/`](firmware/stm32f103/can_da2/) | Project CubeIDE ngày 08/12 cho cân, OLED, USB CDC và Nation |
| [`firmware/stm32f103/can_da2/USB_Update/`](firmware/stm32f103/can_da2/USB_Update/) | Công cụ USB của bản 08/12 |
| [`firmware/bootloader/`](firmware/bootloader/) | Dapboot cấu hình cho board và submodule libopencm3 |
| [`firmware/releases/2026-12-08/`](firmware/releases/2026-12-08/) | Ảnh cài bootloader ban đầu và SHA-256 |
| [`docs/updates/`](docs/updates/) | Thay đổi và hướng dẫn vận hành |
| [`docs/validation/2026-12-08/`](docs/validation/2026-12-08/) | Kết quả thử trên board |
| [`outputs/nation_n704/pcb_RFID_scale/`](outputs/nation_n704/pcb_RFID_scale/) | PCB STM32F103C8T6 hiện tại |

Firmware STM32F407VE trước đây còn trong [lịch sử Git trước lần chuyển đổi](https://github.com/nghlaren/RFID-Scale/tree/488eb4b0796f4c77fd3d0bea56440f20c4e0ee74/outputs/RFID_scale_diagnostic). Thư viện ST, CMSIS, USB Device, dapboot và libopencm3 giữ thông tin bản quyền và giấy phép trong từng thư mục.

## Cấu trúc tài liệu

- [`docs/00_requirements.md`](docs/00_requirements.md): mục tiêu và yêu cầu thiết kế.
- [`docs/01_block_diagram.md`](docs/01_block_diagram.md): sơ đồ khối.
- [`docs/03b_tich_hop_Nation_15dBm.md`](docs/03b_tich_hop_Nation_15dBm.md): giao tiếp Nation và thiết kế nguồn ở 15 dBm.
- [`docs/images/`](docs/images/): ảnh giao diện quản lý vật tư, kiểm kê RFID và màn hình OLED.
