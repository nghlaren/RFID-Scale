# 01 — Kiến trúc tích hợp

> Phương án hiện hành ngày 20/11/2026 dùng một cổng USB-C, STM32 và module Nation ở 15 dBm. Kiến trúc và ngân sách dòng sau khi bỏ hub nằm trong [thiết kế tích hợp Nation](03b_tich_hop_Nation_15dBm.md).

> Cập nhật phạm vi 18/11/2026: người dùng yêu cầu chọn linh kiện PCB, không yêu cầu tính độ nhạy/sai số cân. Các mục đo lường trong bản cũ không còn là điều kiện chặn chọn nguồn. Lựa chọn nguồn mới và budget USB xem [03a_power_selection.md](03a_power_selection.md).
Version 0.1 — 2026-11-18. Bản tái lập, CHƯA phê duyệt gate. Cơ sở: [00](00_requirements.md).

## 1. Tóm tắt

Giữ nguyên reader và anten có sẵn. Hub xử lý phân nhánh USB; MCU không phải làm USB host cho reader. Nguồn nhánh cân lấy từ cổng downstream được quản lý của hub; không tự lấy VBUS upstream rồi khai báo sai self-powered. Dòng phân bổ hub và enumeration phải kiểm tra trước phát hành.

## 2. Sơ đồ khối

```mermaid
flowchart LR
  PC[Laptop USB-C: host + source] -->|một cáp dữ liệu + nguồn| H[Module hub USB với quản lý nguồn]
  H -->|USB data + 5 V, nhánh tối đa 1 A| R[Reader RFID nguyên cụm + anten]
  H -->|USB data| U[USB của MCU hoặc USB-UART]
  H -->|5 V downstream được bảo vệ| P[Nguồn nhánh cân]
  P --> B[Buck 3V3_D]
  P --> L[LDO 3V3_A]
  B --> M[MCU]
  B --> D[Màn hình khối lượng, nút, LED]
  L --> A[ADC cầu đo]
  L --> C[Cầu từ 4 half-bridge]
  C -->|A+ A-, vi sai mV| A
  A -->|DOUT / SCK, logic 3V3_D| M
  U <--> M
```

USB-UART là phương án giữ firmware UART, USB native là phương án giảm IC/công suất. Chỉ lắp một tuyến dữ liệu chính sau khi chốt firmware. Nhánh analog nối trực tiếp 5 V qua LDO; không đặt sau buck 3,3 V rồi yêu cầu tạo tiếp 3,3 V vì mất headroom.

## 3. Giao diện và truy vết

| Giao diện | Loại/chiều | Điện áp, dòng, tốc độ | Trở kháng/điều kiện | REQ |
|---|---|---|---|---|
| Laptop → hub | USB hai chiều; nguồn một chiều | 5 V, mức dòng phải đọc đúng qua CC/PD của hub | USB D+/D− vi sai theo chuẩn, cáp dữ liệu | 009–011 |
| Hub ↔ reader | USB data, nguồn hub → reader | 5 V, tối đa 1 A theo U1 | Vmin reader CHƯA XÁC MINH | 007–011 |
| Hub ↔ cân | USB data + nguồn | Budget nguồn xem 02; USB FS nếu native | Kiểm tra descriptor, suspend và soft-start | 006,009 |
| LDO → cầu/ADC | Analog power | 3,3 V dự kiến; budget 10 mA gồm LDO | Cầu nominal 1.986 Ω theo suy ra từ U2 | 003,005–006 |
| Cầu → ADC | Analog vi sai | Biên độ CHƯA XÁC MINH | Rth giữa A+ A− xấp xỉ 1.986 Ω khi nguồn kích AC-ground | 003,017 |
| ADC ↔ MCU | Digital | 3,3 V; 10 SPS mặc định, clock đọc GPIO | SCK có giới hạn thời gian high | 004,006 |
| MCU → OLED | I2C | Logic 3,3 V, 100 kHz giả định | Tổng Cbus ≤100 pF theo A10 | 012 |
| MCU ↔ USB-UART (tùy chọn) | UART | Logic 3,3 V; baud chốt theo firmware | Không nối tín hiệu 5 V trực tiếp vào chân chưa kiểm tra | 006,009 |
| SWD → MCU | Debug | VTref 3,3 V; SWDIO/SWCLK/NRST/GND | Không backfeed từ debugger | 006 |

## 4. Phân vùng

- Vùng nguồn và hub: sát đầu vào, đường dòng RFID lớn không dùng chung đoạn hẹp với ground ADC.
- Vùng analog: đầu dây loadcell → lọc → ADC; đường vi sai ngắn, xa SW buck, OLED và cáp reader.
- Vùng digital: MCU, clock, USB; giữ mặt phẳng GND liên tục dưới đường dữ liệu. Không cắt ground plane tùy tiện để gọi là “tách mass”.
- Vùng reader: giữ phần RF trong cụm hãng; cơ khí không truyền lực qua reader/anten. Vị trí anten cuối cần xác nhận; không coi bản concept cũ là cơ khí đã duyệt.

## 5. So sánh kiến trúc

| Phương án | Quyết định và lý do |
|---|---|
| Module hub, một dây | Hướng được người dùng chấp thuận; điều kiện nguồn từng cổng chưa đóng |
| Tự thiết kế IC hub | Không chọn ở giai đoạn này; tăng việc USB/clock/nguồn/configuration |
| Hai dây USB | Phương án kiểm tra đối chứng hoặc dự phòng nếu hub không đạt |
| Nguồn 12 V ngoài | Không yêu cầu cho công suất RF đang dùng; chưa đưa vào BOM |
| Một LDO chung digital/analog | Không ưu tiên: dòng digital tạo nhiệt và ghép nhiễu |
| Buck digital + LDO analog | Hướng tính ở Gate 2; không tự xem là đã xác minh EMC |

## 6. Tự rà soát

- [x] Có đường nguồn/dữ liệu, giao diện, truy vết và phương án thay thế.
- [x] Không tự thiết kế lại RF khi chỉ tích hợp reader.
- [ ] Chưa đủ dòng hub/descriptor/cáp để đóng kiến trúc USB.
- [ ] Chưa khóa native USB hay USB-UART, cơ khí và stackup.

## 7. Rủi ro còn mở

1. Dòng port reader bị giới hạn dù tổng nguồn laptop còn dư → thử hub đúng cấu hình một dây.
2. Backfeed hoặc sai mô hình bus-powered/self-powered → kiểm tra schematic hub, không đấu tắt nguồn.
3. RF và buck ghép vào ADC → đo noise với reader off/on và từng mức RF, không quy kết trước khi đo.

Gate này chưa duyệt; bản tính tiếp theo là tiến độ được yêu cầu trực tiếp, không phải nghiệm thu kiến trúc.
