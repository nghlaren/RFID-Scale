# 03a — Chọn linh kiện khối nguồn

> Phương án hiện hành ngày 20/11/2026 dùng một cổng USB-C, STM32 và module Nation ở 15 dBm. Kiến trúc và ngân sách dòng sau khi bỏ hub nằm trong [thiết kế tích hợp Nation](03b_tich_hop_Nation_15dBm.md).

Version 0.2 — 18/11/2026. Phạm vi: chọn nguồn phục vụ schematic/PCB; không đánh giá độ nhạy hoặc sai số cân. Người dùng đã cho phép thực hiện bước này. Số liệu điện trở loadcell hiện có đủ để lập ngân sách nguồn; không yêu cầu đo lại làm điều kiện bắt đầu.

## 1. Quyết định thiết kế

- U1: chọn **TPS54331DR (TI), SOIC-8 loại D** làm phương án chính theo nguồn mua địa phương. Có listing 6.000đ tại IC Đây Rồi; trang cho đặt hàng nhưng không công bố số tồn, nên không khẳng định hàng đã được giữ tại quầy.
- U2: chọn **LP2985-33DBVR (TI), SOT-23-5 DBV** cho analog. IC Đây Rồi 2.000đ; Thegioiic 7.410đ, trang báo 500 con.
- Giữ **TLV62569DBVR** làm phương án buck gọn hơn khi có hàng; không thay thẳng vào footprint của TPS54331. **TLV62568DBVR** cũng đủ dòng, nhưng nguồn mua tìm được ngoài các shop ưu tiên phải chờ 2–3 tuần.
- Chọn giá trị linh kiện thụ động ở mục 6. IC và footprint chuẩn đã xác định; cuộn cảm và một số linh kiện OEM chưa đủ bản vẽ/thông số để phát hành BOM sản xuất. Việc này không ngăn chuẩn bị schematic.
- Đây là thiết kế nhánh 3,3 V phục vụ tải dự trù 273 mA. Rating IC 3 A không có nghĩa PCB đề xuất này được công bố cấp 3 A.

## 2. Đầu vào và giả định

| ID | Đầu vào | Giá trị / nguồn |
|---|---|---|
| P01 | Điện áp tại nhánh cân sau hub | 4,40–5,25 V: dải thiết kế giả định, cần kiểm tra cáp/hub thực |
| P02 | Digital | MCU 150 mA + OLED 50 mA + phụ trợ 10 mA = 210 mA; thêm 30% → 273 mA. Đây là budget, không phải Imax datasheet của mọi firmware |
| P03 | Analog | Cầu 1.986 Ω suy từ số đo; ở 3,3 V lấy 1,662 mA. Dành 10 mA cho ADC/cầu/nguồn, tính nhiệt bảo thủ với tải đầu ra 13 mA và cộng dòng ground riêng |
| P04 | Nhiệt | Ta trong hộp 50°C; mục tiêu Tj≤100°C. Cần kiểm tra PCB thật |
| P05 | Buck TPS54331 | Hiệu suất sàng lọc 80%; không phải hiệu suất min được TI bảo đảm. Vout dùng budget 3,50 V |
| P06 | Thụ động tính thử | R±1%; L±20%; diode dùng Vf≤0,55 V để sàng lọc, phải kiểm tra đúng linh kiện/nhiệt độ mua |
| P07 | Tụ và đáp ứng | Cout hiệu dụng mục tiêu 22–44 µF, ESR dùng tính vòng lặp 20 mΩ; ripple digital mục tiêu 30 mVpp, chưa là kết quả đo |
| P08 | Vòng điều khiển | fco mục tiêu 10 kHz, phase margin mục tiêu 70°; dùng mô hình và tham số typical của TI, cần kiểm tra transient/loop sau khi chốt tụ |
| P09 | Tổng hệ thống | Reader 1 A do người dùng xác nhận; hub 150 mA giả định; analog 10 mA và phụ trợ nguồn 10 mA. Không có adapter 12 V trong cấu hình này |

```mermaid
flowchart LR
 H[Module hub, nhánh cân 5 V] --> B[TPS54331DR + L/C/diode]
 H --> A[LP2985-33DBVR]
 B --> D[3V3_D: MCU + OLED + digital]
 A --> S[3V3_A: HX711 analog + kích cầu]
```

Reader dùng nhánh 5 V riêng của hub, không đi qua bộ hạ áp 3,3 V này. LDO analog lấy trực tiếp từ 5 V; không lấy đầu vào 3,3 V rồi yêu cầu đầu ra cũng 3,3 V. Bảo vệ dòng cổng reader/hub thuộc thiết kế module hub, không đấu tắt power-switch của hub.

## 3. So sánh IC và nguồn mua

Giá/tồn kho dưới đây là nội dung web tra ngày 18/11/2026, có dữ liệu lập chỉ mục trước ngày tra. “Có nút đặt hàng” không được xem là xác nhận tồn kho. Chưa đặt mua hoặc liên hệ người bán.

| Mã | Thông số quyết định | Shop / giá | Tồn kho đọc được | Quyết định |
|---|---|---|---|---|
| TPS54331DR | 3,5–28 V; buck không đồng bộ; SOIC-8 D; cần diode và bù ngoài | [IC Đây Rồi](https://icdayroi.com/tps54331dr): 6.000đ | Listing cho đặt, không thấy số tồn | Chọn thiết kế chính theo nguồn mua; xác nhận hàng trước mua |
| TLV62569DBVR | 2,5–5,5 V; buck đồng bộ; SOT-23-5; ít linh kiện ngoài | [Thegioiic](https://www.thegioiic.com/tlv62569dbvr-ic-dieu-chinh-giam-ap-2a-sot-23-5): 2.166đ | Hết hàng | Dự phòng nếu nhập lại |
| TLV62568DBVR | 1 A, 2,5–5,5 V; SOT-23-5; đủ tải 273 mA | [JLC Việt Nam, ngoài shop ưu tiên](https://jlc.com.vn/linh-kien/dc-dc-converters/tlv62568dbvr-texas-instruments/): tham khảo 3.800đ | Hiển thị tồn, giao 2–3 tuần; không xem là hàng sẵn TP.HCM | Phương án gọn nếu chấp nhận chờ |
| LP2985-33DBVR | LDO 3,3 V/150 mA; DBV SOT-23-5 | [IC Đây Rồi](https://icdayroi.com/lp2985-33dbvr): 2.000đ; [Thegioiic](https://www.thegioiic.com/lp2985-33dbvr-lpfg-ic-on-ap-3-3v-150ma): 7.410đ | IC Đây Rồi không thấy số tồn trong bản đọc; Thegioiic báo 500 | Chọn analog; Thegioiic có thông tin tồn rõ hơn |
| MIC5205-3.3YM5-TR | LDO 150 mA, SOT-23-5; tụ/ESR khác LP2985 | [IC Đây Rồi](https://icdayroi.com/mic5205-3-3ym5-tr): 2.500đ | Listing, chưa xác nhận số tồn | Dự phòng; không thay mà giữ nguyên mạng tụ |

Không tìm được listing IC nguồn tương ứng tại website **Điện tử Tuyết Nga**; không ghi là hết hàng. Website tự lưu ý có sản phẩm chưa cập nhật tồn: [thông báo của cửa hàng](https://dientutuyetnga.com/pages/uu-dai-gia-cac-mat-hang-moi). Chưa xác định website linh kiện tên “Thúy Nga”; không đồng nhất hai tên.

Nguồn hãng: [TPS54331 Rev H](https://www.ti.com/lit/ds/symlink/tps54331.pdf), [trạng thái Active đúng TPS54331DR](https://www.ti.com/product/TPS54331/part-details/TPS54331DR); [LP2985 Rev S](https://www.ti.com/lit/ds/symlink/lp2985.pdf); [TLV62568 Rev B](https://www.ti.com/lit/ds/symlink/tlv62568.pdf); [TLV62569 Rev C](https://www.ti.com/lit/ds/symlink/tlv62569.pdf); [MIC5205 Rev C](https://ww1.microchip.com/downloads/aemDocuments/documents/APID/ProductDocuments/DataSheets/MIC5205-150mA-Low-Noise-LDO-Regulator-DS20005785C.pdf).

TPS54331 phức tạp hơn TLV62568/9 vì cần diode, soft-start và mạch bù. Ưu điểm thực tế là vỏ dễ hàn và có listing tại shop ưu tiên. Không đánh giá giá bộ nguồn chỉ bằng giá IC: TPS54331 cần nhiều linh kiện ngoài hơn.

## 4. Tính TPS54331DR

Dẫn chứng chính: Rev H trang 3 pinout; trang 4–6 dải hoạt động/thermal/điện; trang 10–12 UVLO/soft-start; trang 15–20 phương pháp chọn L/C và bù. Điện áp tham chiếu 0,772–0,828 V gồm dải nhiệt trong điều kiện bảng. f=456–684 kHz được ghi ở VIN=12 V, 25°C; không tự biến giới hạn này thành bảo đảm ở 5 V mọi nhiệt độ.

### 4.1. Dòng, đầu ra, nhiệt

Chọn Rtop=31,6 kΩ, Rbottom=10 kΩ, đều 1%:

- Vnom=0,8×(1+31,6/10)=**3,328 V**.
- Vmin=0,772×[1+(31,6×0,99)/(10×1,01)]=**3,163213 V**.
- Vmax=0,828×[1+(31,6×1,01)/(10×0,99)]=**3,497338 V**.
- So với trần MCU 3,6 V, dư **102,662 mV trước ripple/transient**. Không gọi đây là nguồn 3,3 V±5% được bảo đảm. Màn hình phải được chọn tương thích dải rail hoặc siết dung sai bằng nguồn khác.
- Tổn hao sàng lọc: Pout=3,50×0,273=0,9555 W; Ploss=Pout×(1/0,80−1)=**0,238875 W**.
- Với θJA=116,3°C/W cho package D: Tj_est=50+116,3×0,238875=**77,781°C**, margin **22,219°C** tới 100°C. Đưa cả tổn hao bộ buck vào IC là cách sàng lọc bảo thủ, nhưng η=80% và nhiệt trở PCB thực vẫn cần xác minh.

| Đại lượng | Giá trị | Giới hạn | Margin | Kết luận |
|---|---|---|---|---|
| Vin thấp | 4,40 V | ≥3,5 V | 0,90 V | Đạt dải IC; kiểm bootstrap/transient ở tải thực |
| Vin cao | 5,25 V | ≤28 V | 22,75 V | Đạt |
| Dòng tải có dự phòng | 0,273 A | IC rating 3 A | 2,727 A | Đạt chọn IC, không công bố PCB 3 A |
| Rail cao tính DC | 3,497338 V | MCU≤3,6 V | 0,102662 V | Đạt DC, cần kiểm overshoot |
| Tj sàng lọc | 77,781°C | ≤100°C | 22,219°C | Đạt theo P04/P05 |

Nếu muốn siết sai số bộ chia, dùng cặp 31,6 kΩ/10 kΩ 0,1%: Vout khoảng 3,207–3,450 V (vẫn có sai số Vref của IC). Không tự đổi BOM sang 0,1% khi chưa tìm nguồn mua.

### 4.2. Cuộn cảm và diode

Chọn **L=10 µH**, dung sai ±20%, Lmin=8 µH. Với diode Vf=0,55 V giả định và f=456 kHz dùng sàng lọc:

ΔIL=(Vout+Vf)(Vin−Vout)/[(Vin+Vf)Lf].

Tại 3,328 V/5,25 V: ΔIL=**0,352272 A**, Ipeak=0,273+ΔIL/2=**0,449136 A**, Irms=√(0,273²+ΔIL²/12)=**0,291325 A**.

Một bao bảo thủ cho mọi điểm chia áp của biểu thức trên là ΔIL≤(Vin+Vf)/(4Lf)=**0,397478 A**, Ipeak≤**0,471739 A**. Chọn yêu cầu chạy bình thường **Isat≥1 A, Irms≥0,5 A, DCR≤0,2 Ω**, loại có che chắn. Với Irms bao xấp xỉ 0,296 A, tổn hao đồng ở 0,2 Ω khoảng 17,5 mW.

Đây là điều kiện chạy tải 273 mA. Thiết kế chống ngắn mạch cần kiểm tra thêm dòng giới hạn IC, đường giảm L theo dòng và nhiệt; không coi nhãn “5,5 A DC” là Isat. Các shop chưa cung cấp đủ dữ liệu này cho cuộn cảm OEM. Không giả định toàn bộ fault được giải quyết bởi dòng định mức IC.

Diode chọn loại Schottky **40 V/3 A, SMA**, ứng viên mua **SS34 SMA**. Chuẩn tham khảo có dữ liệu hãng là **B340A-13-F** trong [datasheet Diodes](https://www.diodes.com/datasheet/download/B340A.pdf); không chuyển thông số B340A thành bảo đảm cho SS34 OEM.

Điện áp ngược DC dùng 5,25 V → dư 34,75 V với 40 V, vẫn phải tính ringing khi layout. Lấy D=Vout/Vin để ước lượng bảo thủ dòng diode ở 5,25 V: Iavg≈0,273×(1−3,328/5,25)=0,09994 A; P≈0,55×Iavg=0,05497 W. Dùng Vf=0,55 V là giả định sàng lọc; leakage/nhiệt của diode OEM còn cần đối chiếu. Cathode nối PH, anode nối GND.

### 4.3. Tụ đầu vào, đầu ra, soft-start và UVLO

- Cin buck: **4,7 µF/16 V X7R hoặc X5R + 100 nF**, đặt sát VIN–GND. Với cho phép ripple đầu vào 0,1 V và D(1−D)≤0,25: Ceff≥0,273/(4×456k×0,1)=**1,497 µF**; yêu cầu Ceff≥2,2 µF để có dự phòng. Dòng ripple RMS không quá Iout/2=136,5 mA theo mô hình CCM. Phải kiểm C(V,T) linh kiện mua.
- Cout buck: **2×22 µF/16 V**, mục tiêu tổng Ceff≥22 µF và ESR tổng≤20 mΩ. Nếu mỗi tụ sau tolerance/bias/temp chỉ còn 50% thì tổng đúng 22 µF; chưa có curve MPN shop để bảo đảm tỷ lệ này.
- Ripple sàng lọc với bao ΔIL=0,397478 A: ΔV≈ΔIL/(8fC)+ΔIL×ESR=**12,90 mVpp**, dưới mục tiêu 30 mVpp khoảng 17,10 mV. Không áp công thức CCM này làm bảo đảm ripple ở chế độ pulse-skipping/tải rất nhẹ.
- CBOOT=**100 nF X7R**, nối BOOT–PH, KHÔNG nối BOOT–GND.
- CSS=**10 nF**: tSS=C×0,8/(2 µA)=**4 ms typical**, trong vùng thiết kế 1–10 ms mà TI yêu cầu; dòng SS chưa có đủ min/max nên không gọi 4 ms là bảo đảm.
- UVLO: R từ VIN tới EN=**82 kΩ**, R từ EN tới GND=**37,4 kΩ**. Theo các dòng EN typical 1/4 µA: Vstart=1,25(1+82/37,4)−82k×1µA=**3,908642 V**; Vstop=**3,662642 V**. TI khuyến nghị thêm hysteresis khi Vin không lớn hơn Vout+2 V. Điện áp EN max 1,35 V và dung sai R đã cần xét, nhưng dòng pull-up không có đủ min/max nên chưa có biên UVLO bảo đảm; kiểm khởi động và sụt nguồn là bước kiểm nguồn thông thường.
- Không tự thêm tụ bulk 470–1000 µF lên USB. Tổng Cin trực tiếp của nhánh gồm 4,7+0,1+2,2 µF xấp xỉ 7 µF nominal; phải cộng phần khác, dung sai và kiểm điều kiện hub. CSS hạn chế nạp Cout, không hạn chế xung nạp Cin trực tiếp.

### 4.4. Bù vòng điều khiển: giá trị để vẽ schematic thử

Đây là điểm khác TLV62569; không được bỏ trống COMP hoặc sao chép mạng bù 12 V/3 A mà không tính lại.

Dùng phương pháp TPS54331 Eq.20–28: Co=22 µF, ESR=20 mΩ, Vo=3,328 V, Io=0,273 A, fco=10 kHz. Rload=12,1905 Ω; phase loss≈−85,02°; cần phase boost≈65,02° để đặt mục tiêu PM=70°. k=tan(PB/2+45°)=4,51448.

Rz=2πfcoVoCo×8M/(12×800×0,8)=**4,792 kΩ**; Cz≈**14,994 nF**; Cp≈**735,695 pF**.

Chọn giá trị chuẩn **Rz=4,7 kΩ, Cz=15 nF, Cp=750 pF**. Rz nối tiếp Cz từ COMP tới GND; Cp song song cả nhánh Rz–Cz, tức COMP–GND. Giá trị này dựa trên mô hình typical và Co hiệu dụng giả định. Kiểm lại vòng lặp/transient sau khi biết MPN tụ; chưa tuyên bố phase margin đo được 70°. Không cần phép đo độ nhạy cân để thực hiện việc này.

## 5. Tính nguồn analog LP2985-33DBVR

Rev S có legacy/new die; dùng bao thông số legacy bảo thủ thay vì chỉ dùng thông số nổi bật của die mới. Dẫn chứng trang 3 pinout; trang 4–7 điện/thermal; trang 20–21 tụ và ESR.

| Mục | Công thức | Kết quả / margin | Kết luận |
|---|---|---|---|
| Dòng thiết kế | 10 mA×1,3 | 13 mA; so với 150 mA dư 137 mA | Đạt |
| Điện áp đầu ra, dùng bao±4% | 3,3×(1±0,04) | 3,168–3,432 V | Đủ để chọn nguồn; không đánh giá sai số cân |
| Headroom | 4,40−3,432−0,575 | 0,393 V | Đạt với dropout max dùng bảo thủ tại tải lớn hơn |
| Nhiệt, cộng Iground 2 mA | (5,25−3,168)×0,013+5,25×0,002 | 37,566 mW | Đạt sàng lọc |
| Tj với θJA=205,4°C/W | 50+0,037566×205,4 | 57,716°C; dư 42,284°C tới 100°C | Đạt có điều kiện PCB |

Chọn **Cin=2,2 µF/16 V**, **Cout=4,7 µF/16 V**, **CBYP=10 nF**, tụ gốm X7R/X5R. Cin hiệu dụng≥1 µF, Cout hiệu dụng≥2,2 µF, ESR phải nằm trong vùng ổn định tương ứng die. Đặt footprint R nối tiếp riêng nhánh Cout, mặc định **0 Ω**, để có thể hiệu chỉnh ESR nếu cần; không đặt R này nối tiếp đường cấp tải. Không tự lắp 0,1 Ω rồi coi đã ổn định khi chưa kiểm.

LP2985 không cấp dòng digital 273 mA: định mức của nó là 150 mA. ON/OFF nối VIN để luôn bật trong cấu hình thử, BYPASS nối tụ về GND. Vấn đề VSUP/AVDD/DVDD của HX711 được xử lý khi vẽ trang ADC theo datasheet; không nối hai rail 3,3 V trực tiếp vào nhau.

MIC5205 là dự phòng analog đủ dòng/headroom: dùng dropout max 350 mV@150 mA để sàng lọc cho tải nhỏ. Nhưng tụ low-ESR tùy ý có thể gây mất ổn định; datasheet dùng CBYP 470 pF và Cout≥2,2 µF cho chế độ low-noise. Vì LP2985 có thêm nguồn mua với tồn rõ nên ưu tiên LP2985.

## 6. Danh sách cho schematic và footprint KiCad

Đã kiểm tra thư viện KiCad 10.0 cài trên máy: SOIC-8, SOT-23-5, D_SMA, C/R0805 tồn tại. LP2985-3.3 có symbol sẵn và đúng chân 1–5; không tìm thấy TPS54331 trong Regulator_Switching đang cài. Có thể tự tạo symbol theo bảng chân dưới đây; không lấy symbol 8 chân bất kỳ.

| Ref dự kiến | Giá trị / mã | Package / footprint | Trạng thái |
|---|---|---|---|
| U1 | TPS54331DR | Package_SO:SOIC-8_3.9x4.9mm_P1.27mm | Đã xác định; DR là loại D không pad nhiệt, khác DDAR |
| U2 | LP2985-33DBVR | Package_TO_SOT_SMD:SOT-23-5 | Symbol Regulator_Linear:LP2985-3.3 |
| D1 | SS34 SMA, shop IC2529; B340A-13-F là đối chiếu kỹ thuật | Diode_SMD:D_SMA | SS34 OEM cần đối chiếu hãng/lô; không nhầm SMB/SMC |
| L1 | 10 µH±20%, che chắn; shop IC3580 8D43-100 là ứng viên | Module 8×8×4,3 mm theo shop; CHƯA gán footprint chính thức | Thiếu land pattern, DCR/Isat. Không chọn footprint chỉ từ tên 8D43 |
| RFB1/RFB2 | 31,6 kΩ/10 kΩ, 1%, ≥0,125 W | Resistor_SMD:R_0805_2012Metric | Có thể chuẩn bị footprint; giá/lô cụ thể chưa chốt |
| REN1/REN2 | 82 kΩ/37,4 kΩ, 1%, ≥0,125 W | R_0805_2012Metric | Như trên |
| RCOMP | 4,7 kΩ, 1% | R_0805_2012Metric | Giá trị tính thử, cần kiểm vòng lặp |
| CIN_D | 4,7 µF/16 V X7R/X5R | Capacitor_SMD:C_0805_2012Metric | Ceff≥2,2 µF; đổi 1206 nếu MPN0805 không đạt |
| CBYP_D, CBOOT | 100 nF/16 V X7R, mỗi vị trí 1 | C_0805_2012Metric | CBOOT nối BOOT–PH |
| COUT_D1/D2 | 22 µF/16 V X5R/X7R, 2 con | C_0805_2012Metric | MPN/bias/ESR chưa đóng; để chỗ 1206 nếu cần |
| CSS | 10 nF/16 V X7R | C_0805_2012Metric | Soft-start typical 4 ms |
| CCOMP_Z/P | 15 nF/750 pF, ưu tiên C0G hoặc điện môi ổn định | C_0805_2012Metric | Chọn dung sai≤10%, kiểm vòng lặp |
| CIN_A / COUT_A | 2,2 µF / 4,7 µF, 16 V X7R/X5R | C_0805_2012Metric | Kiểm Ceff/ESR |
| CBYP_A | 10 nF/16 V X7R | C_0805_2012Metric | LP2985 BYPASS–GND |
| RESR_A | 0 Ω ban đầu, nhánh nối tiếp Cout_A | R_0805_2012Metric | Vị trí tùy chỉnh ESR, không mắc nối tiếp tải |

Pin TPS54331DR theo TI trang 3: **1 BOOT, 2 VIN, 3 EN, 4 SS, 5 VSENSE, 6 COMP, 7 GND, 8 PH**. Package DR không có chân 9.

Pin LP2985 theo TI trang 3: **1 IN, 2 GND, 3 ON/OFF, 4 BYPASS, 5 OUT**. Không dùng pinout của buck SOT-23-5 cho LDO.

Tụ rail 5 V: 5,25/16=32,81% điện áp định mức, đạt tiêu chí≤70%. Tụ rail digital: 3,50/16=21,88%. Việc chọn 16 V không thay thế kiểm DC-bias. Điện trở bộ chia chịu công suất dưới 1 mW trong điều kiện trên, nhỏ hơn nhiều mức 50% của 0,125 W; kiểm thêm TCR nếu cần siết sai số rail.

## 7. Giá linh kiện phụ đã tìm được

| Hạng mục | Nơi mua | Giá / tồn hiển thị | Điều còn thiếu |
|---|---|---|---|
| SS34 SMA IC2529 | [Thegioiic](https://www.thegioiic.com/ss34-sma-diode-schottky-3a) | 570đ/con; 4.325 con; mua tối thiểu 10 | Shop OEM, chưa xác định hãng để dùng datasheet đúng lô |
| SS34 SMB IC11422 | [Thegioiic](https://www.thegioiic.com/ss34-smb-schottky-barrier-diodes-40v-3a) | 912đ/con; 2.882 con; tối thiểu 5 | Khác footprint SMA, không mua nhầm |
| 8D43-100 10 µH IC3580 | [Thegioiic](https://www.thegioiic.com/cuon-cam-dan-smd-8d43-100-10uh-5-5a) | 3.990đ; 732 con | Shop ghi Yageo nhưng thiếu MPN đầy đủ/datasheet; dòng DC không xác nhận Isat |
| 0630-100 10 µH IC5504 | [Thegioiic](https://www.thegioiic.com/cuon-cam-dan-smd-0630-100-10uh-4a) | 2.280đ; hết hàng | Không chọn mua hiện tại |
| 10 µH CD104 | [IC Đây Rồi](https://icdayroi.com/cuon-cam-cd104) | 3.000đ, có nút mua | Thiếu Isat/DCR và drawing, chưa duyệt thay L1 |
| 22 µF/16 V 0805 | [Danh mục Thegioiic](https://www.thegioiic.com/san-pham/tu-gom-dan-smd) | Có listing 912đ, 9.255 con, tối thiểu 5; có listing khác cùng tên giá khác | Phải lấy đúng SKU/MPN, không ghép stock các listing |

Chi phí **riêng hai IC**: 6.000+2.000=8.000đ nếu mua cả hai tại IC Đây Rồi; 6.000+7.410=13.410đ nếu LP2985 mua Thegioiic. Đây không phải giá cả khối nguồn. Chưa cộng tổng BOM khi MPN và lượng mua tối thiểu của tụ/trở/cuộn cảm chưa thống nhất.

## 8. Cập nhật ngân sách USB và kiểm tra tiếp theo

Đổi sang buck không đồng bộ, dùng giả định hiệu suất 80% thay cho 85% ở bản trước:

I5_digital=3,50×0,210/(4,40×0,80)=**0,208807 A**.

I5_total=1+0,150+0,208807+0,010+0,010=**1,378807 A**.

Thêm 30%: **1,792449 A → chọn 1,80 A**. Đây là lý do con số mới nhỉnh hơn 1,78 A trước đó. Nếu lắp USB-UART và dành thêm 20 mA ở 5 V, thêm 26 mA sau dự phòng → **1,818449 A → 1,82 A**. Chưa cộng USB-UART vào cấu hình chính.

Nhánh cân riêng sau 30% là (0,208807+0,010+0,010)×1,3=**0,297449 A**. Dòng trước enumeration/suspend và khả năng cấp từng cổng phải được xử lý ở phần USB, không lấy 3 A cổng laptop làm quyền lấy dòng vô điều kiện.

Tự rà soát:

- [x] Có lựa chọn IC cụ thể, so sánh giá/tồn và package.
- [x] Tính theo dải tham chiếu của datasheet, không chỉ dùng giá trị nominal.
- [x] Tách giả định η, nhiệt, tụ, Vf, f dùng sàng lọc khỏi thông số hãng bảo đảm.
- [x] Đã kiểm thư viện footprint KiCad trên máy; có bảng pin cho IC chưa có symbol.
- [x] Không yêu cầu đo độ nhạy/sai số cân để chọn nguồn.
- [ ] Chưa đo nhiệt/ripple/transient, chưa xác minh đầy đủ ngắn mạch.
- [ ] Chưa đủ MPN/land pattern của L1 và curve tụ để phát hành layout/BOM sản xuất.

Ba việc cần hoàn tất khi vẽ trang nguồn: (1) lấy đúng L1 và dữ liệu Isat/DCR/kích thước pad; (2) chốt tụ và kiểm lại bù COMP; (3) kiểm khởi động ở 4,4 V, ripple/overshoot ở 3V3_D và 3V3_A cùng khả năng cấp nguồn của hub. Đây là kiểm nguồn PCB, không phải kiểm định độ chính xác cân.
