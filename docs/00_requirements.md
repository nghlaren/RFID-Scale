# 00 — Yêu cầu và bối cảnh cân RFID

> Phương án hiện hành ngày 20/11/2026 dùng một cổng USB-C, STM32 và module Nation ở 15 dBm. Kiến trúc và ngân sách dòng sau khi bỏ hub nằm trong [thiết kế tích hợp Nation](03b_tich_hop_Nation_15dBm.md).

> Cập nhật phạm vi 18/11/2026: người dùng yêu cầu chọn linh kiện PCB, không yêu cầu tính độ nhạy/sai số cân. Các mục đo lường trong bản cũ không còn là điều kiện chặn chọn nguồn. Lựa chọn nguồn mới và budget USB xem [03a_power_selection.md](03a_power_selection.md).
Version: 0.1 — 2026-11-18. Trạng thái: tái lập bối cảnh để tính toán; CHƯA phê duyệt gate.

## 1. Tóm tắt

Thiết bị cân tĩnh tối đa 10 kg, đọc mã tag UHF RFID của vật trên cân, gửi khối lượng và mã đến ứng dụng laptop. Màn hình tại cân chỉ hiển thị khối lượng. Mục tiêu một dây USB-C nối laptop Lenovo IdeaPad Pro 5i 16IRH8, dùng module hub trong hộp cân, giữ nguyên reader thương mại.

Yêu cầu trực tiếp ngày 18/11/2026 cho phép đi vào tính toán và tra nguồn mua. Vì vậy tài liệu Gate 0–1 được tái lập, Gate 2 là bản tính có điều kiện; tài liệu 03 là khảo sát chuẩn bị, KHÔNG phải Gate 3 đã duyệt hoặc BOM phát hành. Không diễn giải việc cho phép tính toán thành phê duyệt yêu cầu còn trống. Không chuyển sang vẽ schematic/layout trong lượt này.

## 2. Nguồn và thứ tự ưu tiên

- U1: trao đổi trực tiếp: USB reader tối đa 5 V–1 A; hoạt động công suất RF thấp bằng USB; chấp nhận hub; một dây USB-C; màn hình chỉ khối lượng.
- U2: phép đo từng loadcell: đỏ–trắng 993 Ω, đỏ–đen 993 Ω, đen–trắng 1.980 Ω. Các cell còn lại tương tự. Ngày 18/11 người dùng xác nhận không có model, yêu cầu dùng số đo.
- X1: `C:/Users/Admin/OneDrive/Tài liệu/HK1 năm 4 (261)/DA2/yêu cầu RFID scale.xlsx`, Sheet1!A1:B11, đọc lại trong lượt này.
- X2: sheet `datasheet loadcell` của X1: tài liệu tham khảo không xác định model. Điện trở ghi 500 Ω không khớp U2. KHÔNG chuyển độ nhạy, sai số, hệ số nhiệt trong X2 thành thông số được bảo đảm cho cell thực.
- R1: [datasheet reader đang có](../outputs/pcb_datasheets_20261118/datasheets/RFID_RD-W-CFN2-302501.pdf), trang 1–2. Thông số nguồn 12 V/3,5 W trong PDF không mô tả đầy đủ chế độ USB được U1 xác nhận.
- Không kế thừa cấu hình ADS1232/loadcell thanh/độ chia 2 g từ các phương án cũ.

## 3. Bảng yêu cầu

| ID | Yêu cầu đo được | Nguồn / trạng thái | Cách kiểm tra |
|---|---|---|---|
| REQ-001 | Max tải hàng 10.000 g | X1 B2 | Quả cân chuẩn, có tính tải chết |
| REQ-002 | Bước hiển thị d = 5 g | X1 B2 | Kiểm tra firmware/UI |
| REQ-003 | Sai số ≤ ±2,5 g đến 2.500 g; ≤ ±5 g trên 2.500 đến 10.000 g | X1 B3, mục tiêu chưa chứng minh | Đo sai số tăng/giảm tải, lệch tâm, lặp lại |
| REQ-004 | Chốt kết quả ≤ 2 s sau đặt tải | X1 B4, mục tiêu | Log thời điểm đặt tải, valid, stable |
| REQ-005 | 4 loadcell nửa cầu, mỗi cái ghi nhận là 5 kg | X1 B5; không có model | Chụp nhãn nếu có; cân tải riêng/tổng; không mặc định chịu 20 kg mọi vị trí |
| REQ-006 | ADC HX711, MCU STM32F407VET6 | X1 B6:B7, phần cứng đã định hướng | Đối chiếu IC và pinout |
| REQ-007 | Giữ reader RD-W-CFN2-302501, UHF 866–928 MHz, EPC C1G2/ISO18000-6C | R1 trang 1 | Đọc cấu hình vùng thực; thử tag sử dụng |
| REQ-008 | Dùng mức RF người dùng đang vận hành 15 dBm | U1; không suy ra cự ly | Cấu hình reader, thử vùng đọc |
| REQ-009 | Một dây USB-C truyền dữ liệu/cấp nguồn từ laptop, không adapter ở cấu hình mục tiêu | U1 | Hub + reader + cân chạy cùng lúc, thử cắm/rút và trạng thái laptop |
| REQ-010 | Reader tối đa 1 A từ USB 5 V | U1; chưa có waveform dòng đỉnh | Đo dòng start/read/idle và sụt VBUS |
| REQ-011 | Hub dạng module, ≥2 cổng dữ liệu dùng đồng thời | U1 | Nhận cả thiết bị cân và RFID |
| REQ-012 | Màn hình chỉ hiển thị khối lượng; nút tare, LED trạng thái | U1/X1 B11; số nút/LED là đề xuất | Kiểm tra UI/nút |
| REQ-013 | Dự phòng nguồn ≥30% | Khung prompt được người dùng áp dụng | Tính I/P trên từng rail và đầu vào |
| REQ-014 | Chân MCU dự phòng ≥20% GPIO | Khung prompt | Pin/peripheral audit |
| REQ-015 | Ưu tiên mua tại TP.HCM, có MPN/package xác định | U1 hiện tại | Tra hãng và cửa hàng, kiểm tra hàng mẫu |
| REQ-016 | Cấp III, e=d=5 g, Min=100 g | SUY LUẬN/đề xuất, chưa xác nhận yêu cầu pháp lý | Xác nhận mục tiêu; không tuyên bố đã được kiểm định |
| REQ-017 | Nhiễu khối lượng peak-to-peak ≤1 g trên cửa sổ 60 s khi RFID đọc | ĐỀ XUẤT tiêu chí 0,2e, chưa duyệt | Raw/calibrated log, không dùng số đã làm tròn 5 g |
| REQ-018 | Nhiệt độ sản phẩm, warm-up, kích thước PCB, số lớp, ngân sách | CHƯA CHỐT | Quyết định người dùng trước đóng Gate 2 |
| REQ-019 | Cự ly đọc, tỷ lệ bỏ sót/đọc nhầm, số tag đồng thời, vị trí anten cuối | CHƯA CHỐT | Ma trận thử vị trí tag/vật liệu/mâm cân |
| REQ-020 | ESD/EMC cấp sản phẩm, độ ẩm, IP, tuổi thọ | CHƯA CHỐT | Chốt môi trường dùng và phép thử; không suy từ rating IC |

## 4. Giả định tính toán có điều kiện

| ID | Giá trị / giả định | Cách đóng giả định |
|---|---|---|
| A01 | PCB nhận 4,40–5,25 V tại nhánh cân sau hub | Đo ở tải lớn nhất, cáp thực; đây không phải cam kết USB cho mọi thiết bị |
| A02 | Nhiệt độ không khí trong hộp tối đa 50 °C, mục tiêu Tj ≤100 °C | Đo hộp đóng; dải môi trường tối thiểu chưa chốt |
| A03 | MCU dành ngân sách 150 mA, OLED 50 mA, LED/pull-up 10 mA tại rail digital | Đo firmware cuối, màn hình sáng toàn bộ và chuyển trang |
| A04 | Hub dành 150 mA từ 5 V; analog cả LDO dành 10 mA; phụ trợ nguồn 10 mA | Datasheet hub và đo dòng từng nhánh |
| A05 | Buck hiệu suất tối thiểu dùng tính thử 85% | Đo hiệu suất theo tải/nhiệt; datasheet typical không là bảo đảm này |
| A06 | Cầu tương đương 1.986 Ω; dùng thêm −5% điện trở làm biên thiết kế | Đo E+–E− cầu hoàn chỉnh, sai số đồng hồ và nhiệt độ; −5% không phải dung sai nhà sản xuất |
| A07 | Thử kích cầu 3,3 V; cho phép rail analog 3,168–3,432 V | Đo span và zero; chưa có dữ liệu nhà sản xuất của cell |
| A08 | Hiệu chỉnh e=5 g để đối chiếu OIML; không tự gán chứng nhận | Người dùng duyệt REQ-016 |
| A09 | Cáp/đầu nối/PCB chưa đo Rloop; reader chưa công bố Vmin ở USB | Đo sụt áp, hỏi hãng; không tự chốt reader vẫn chạy tại 4,4 V |
| A10 | Bus I2C 100 kHz, điện dung tổng ≤100 pF | Kiểm tra dây và dạng sóng; không dùng cho dây dài tùy ý |
| A11 | Bộ lọc dự kiến moving-average 5 mẫu tại 10 SPS | Kiểm tra độ trễ và nhiễu; không dùng để sửa phi tuyến/creep |

Các giả định phụ dưới đây chỉ dùng sàng lọc; chưa phải yêu cầu sản phẩm đã duyệt:

| ID | Giá trị / giả định | Cách đóng giả định |
|---|---|---|
| A12 | Bộ chia buck dùng 45,3 kΩ / 10,0 kΩ, dung sai 1%; cuộn cảm 2,2 µH ±20% | Đối chiếu MPN, nhiệt độ, Isat/DCR và đo nguồn thử |
| A13 | fmin dùng sàng lọc 1,2 MHz; datasheet buck chỉ cho 1,5 MHz typical | Xác minh giới hạn hãng hoặc đo và tăng biên, không xem đây là min được bảo đảm |
| A14 | Ví dụ tụ: sai số −20%, DC-bias giữ 60% hoặc 40%; xung thiếu 0,5 A trong 100 µs, cho sụt 0,1 V | Thay bằng curve đúng MPN và waveform RFID; các số này không phải đo thực |
| A15 | R LED 1 kΩ ±1%, LED Vf,min =1,6 V; R pull-up 4,7 kΩ ±1%; Cbus theo A10 | Chốt LED/module và đo bus |
| A16 | Dành tối đa 0,5 MPE cho điện tử; dùng 80% dải ADC; quy đổi noise Gaussian 6,6σ | Duyệt phân bổ, đo span/noise và kiểm tra phân bố; không coi là giới hạn nhiễu chắc chắn |
| A17 | Phân bổ sụt áp thử nhánh reader 0,20 V tại 1 A; nạp tụ minh họa trong 1 ms | Đo dây, đầu nối và inrush; xác nhận Vmin reader |
| A18 | Stable dự kiến 5 mẫu kế tiếp; I/O dự trù sử dụng tối đa 20 GPIO | Chốt firmware, pinmux và latency thực |
| A19 | Nếu dùng USB-UART, dự trù thêm 20 mA từ 5 V | Chốt IC, nguồn và đo; không coi là Imax datasheet |
| A20 | Derating tụ: dùng tối đa 70% điện áp định mức; trở tối đa 50% công suất | Tiêu chí thiết kế theo khung người dùng, kiểm thêm nhiệt/DC-bias |

## 5. Tự rà soát

- [x] Mọi dữ kiện đã biết được gán nguồn; các mục thiếu có ID.
- [x] Không lấy giá trị 500 Ω, mV/V hoặc sai số của cell không rõ model làm dữ kiện thực.
- [x] Giữ yêu cầu sai số, không nới để phù hợp linh kiện.
- [ ] Chưa đủ điều kiện đóng Gate 0: nhiệt độ, cơ khí, RF và xác nhận mục tiêu đo lường còn mở.

## 6. Rủi ro còn mở / quyết định cần duyệt

1. Cell không nhận dạng: cần đo span, zero, sai số thay vì suy từ điện trở.
2. Một dây USB: nguồn laptop đủ trên giấy chưa chứng minh hub cấp được 1 A/cổng reader.
3. Cơ khí/tải chết/lệch tâm: có thể quá tải một cell trước khi đạt Max tổng.

Bước tiếp theo hiện đã được yêu cầu trực tiếp: tính phần có dữ liệu ở 02, giữ các giả định mở. Chưa có phê duyệt phát hành thiết kế.
