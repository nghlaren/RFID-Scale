# 02 — Tính toán thiết kế cân RFID

> Phương án hiện hành ngày 20/11/2026 dùng một cổng USB-C, STM32 và module Nation ở 15 dBm. Kiến trúc và ngân sách dòng sau khi bỏ hub nằm trong [thiết kế tích hợp Nation](03b_tich_hop_Nation_15dBm.md).

> Cập nhật phạm vi 18/11/2026: người dùng yêu cầu chọn linh kiện PCB, không yêu cầu tính độ nhạy/sai số cân. Các mục đo lường trong bản cũ không còn là điều kiện chặn chọn nguồn. Lựa chọn nguồn mới và budget USB xem [03a_power_selection.md](03a_power_selection.md).
Version 0.1 — 2026-11-18. Trạng thái: TÍNH CÓ ĐIỀU KIỆN, CHƯA ĐÓNG GATE 2.

## 1. Tóm tắt

1. Dùng điện trở người dùng đo; không dùng điện trở / độ nhạy/sai số bảng loadcell không rõ model.
2. Cầu tương đương suy ra 1.986 Ω, tiêu thụ 1,662 mA tại 3,3 V hoặc 2,518 mA tại 5 V.
3. Ngân sách đầu vào có điều kiện 1,363717 A; thêm 30% = 1,772832 A. Chọn yêu cầu đường cấp ≥1,78 A, hướng tới khả năng 5 V–3 A được host cho phép.
4. Đây là budget thiết kế, KHÔNG phải dòng worst-case đã được chứng minh. Hub, OLED, nhiệt độ, hiệu suất và sụt áp còn giả định.
5. Ưu tiên buck digital 3,3 V và LDO analog riêng. Nguồn không cần nâng lên 12 V ở chế độ RFID người dùng đang chạy.
6. Chưa thể tính sai số cân bằng gram hoặc chốt độ nhạy/gain headroom từ điện trở đơn thuần.

## 2. Quy ước bằng chứng và kết luận

- [ĐO/U]: số đo hoặc xác nhận trực tiếp của người dùng.
- [DS]: thông số datasheet hãng, phải đọc cột min/typ/max và điều kiện.
- [GĐ]: giả định / ngân sách trong bảng A01–A20 ở [00](00_requirements.md).
- [SL]: phép suy luận/ tính từ các đầu vào trên.
- ĐẠT-CĐ: đạt trong điều kiện ghi rõ, không tương đương đạt mọi worst-case sản phẩm.
- CHƯA XÁC MINH: không có đầu vào hợp lệ để kết luận; không tự đổi thành ĐẠT hay 0.
- Margin tuyệt đối = giới hạn cho phép − giá trị sử dụng; dự phòng nguồn 30% = 1,30 × nhu cầu, không có nghĩa chỉ dùng 70% định mức.

Nguồn chính: [HX711 AVIA bản đang có, trang 2–5,9](../outputs/pcb_datasheets_20261118/datasheets/HX711_AVIA_archive.pdf); [STM32 DS8626 Rev12](https://www.st.com/resource/en/datasheet/stm32f407ve.pdf); [OIML R76-1:2006](https://www.oiml.org/en/files/pdf_r/r076-1-e06.pdf); [Lenovo, Features and specifications](https://download.lenovo.com/pccbbs/pubs/ip5_pro/html_en/en/product_features_specs_slim7_pro.html).

## A. Chuỗi cân

### A1. Số vạch và MPE

X1: Max=10.000 g, d=5 g. Dùng e=5 g như giả định A08, n=Max/e=2.000. Theo OIML bảng 6, trang in 30:

| Điểm tải | Công thức | MPE kiểm định ban đầu nếu cấp III | Yêu cầu | Margin / kết luận |
|---|---|---|---|---|
| 2,5 g = 0,5e | 0,5×5 | ±2,5 g | X1 | Khớp số học; dưới Min không dùng để cân thương mại |
| 100 g đến 2.500 g | m≤500e, MPE=0,5e | ±2,5 g | ±2,5 g | 0 g giữa mục tiêu và bảng; CHƯA kiểm chứng cân |
| >2.500 g đến 10.000 g | 500e<m≤2.000e, MPE=e | ±5 g | ±5 g | 0 g giữa mục tiêu và bảng; CHƯA kiểm chứng cân |
| >10.000 g | m>Max | N/A | Không thuộc dải sản phẩm | Không dùng dải ±1,5e để hợp thức hóa quá tải |

Đề xuất Min=20e=100 g khi áp dụng cấp III; n=2.000 phù hợp khoảng số vạch loại này. Chưa có chứng nhận OIML. Độ chia hiển thị không chứng minh độ chính xác. Sai số làm tròn hiển thị có thể đến d/2=2,5 g; phép kiểm tra đo lường cần raw/ điểm chuyển chỉ thị thích hợp, không cộng lẫn cơ học và làm tròn thiếu định nghĩa.

### A2. Điện trở và tự nung

Mỗi cảm biến có hai nhánh xấp xỉ 993 Ω nối tại đỏ. Sai khác 2×993−1.980=6 Ω, tương đối 6/1.980=0,303%; chỉ là kiểm tra nhất quán số đo, KHÔNG suy ra cấp chính xác đồng hồ.

Với sơ đồ bốn cell đã gửi: mỗi cạnh cầu gồm hai nhánh 993 Ω nối tiếp. Hai đường từ E+ tới E−, mỗi đường 4×993 Ω, mắc song song:

`Rbridge = (4×993)||(4×993) = 1.986 Ω`.

| Đại lượng | Công thức và đầu vào | Kết quả | Yêu cầu / margin | Kết luận |
|---|---|---|---|---|
| Dòng cầu 3,3 V | I=3,3/1.986 | 1,661631 mA | Budget analog 10 mA còn 8,338369 mA trước ADC/LDO | ĐẠT-CĐ topology và số đo |
| Công suất cầu 3,3 V | P=3,3²/1.986 | 5,483384 mW | Giới hạn tự nung cell chưa biết | CHƯA XÁC MINH nhiệt cell |
| Dòng cầu 5 V | 5/1.986 | 2,517623 mA | Chỉ để so sánh, không nhân thêm 4 | ĐẠT số học |
| Công suất cầu 5 V | 25/1.986 | 12,588117 mW | 2,295684 lần công suất ở 3,3 V | Chưa có giới hạn cell |
| Dòng cầu biên giả định | 3,432/[1.986×0,95] | 1,819049 mA | Budget riêng cầu 2 mA, dư 0,180951 mA | ĐẠT-CĐ A06/A07 |
| Công suất mỗi cell cân bằng | Pbridge/4 tại 3,3 V | 1,370846 mW | Chưa có rating cell | Chưa kết luận độ trôi |

Cần đo E+–E− khi tháo khỏi mạch ADC để xác nhận mạng điện trở. Từ thông số đo hiện có KHÔNG suy ra mV/V, tải định mức, creep, hysteresis hoặc khả năng chịu điện áp.

### A3. Span, common-mode, gain và phân giải

Gọi `K` là độ nhạy cả cụm đã lắp, đơn vị V/g, đo bằng `K=(VA_diff(mref)−VA_diff(0))/mref`. Gọi `S_B` là mV/V của CẢ CẦU ở tải tham chiếu `M_B`. Khi đã biết: `Vspan=Vexc×S_B×10^-3×Max/M_B`. Không mặc định độ nhạy half-bridge bằng độ nhạy cầu hoàn chỉnh và không nhân số cell với mV/V.

Tạm giữ HX711 gain128, 10 SPS theo phần cứng hiện có. Tính được dải vào từ rail, nhưng chưa chứng minh tải thực nằm trong dải:

| Đại lượng | Công thức / nguồn | Giá trị | Yêu cầu / margin | Kết luận |
|---|---|---|---|---|
| Dải vi sai nhỏ nhất | ±0,5 AVDD/G, AVDDmin=3,168 V, G=128 | ±12,375 mV | Cần zero+span+transient nằm bên trong, đề xuất dùng ≤80%=9,9 mV | Chưa có span/zero để chốt |
| Common mode cầu cân bằng | Vcm=3,168/2=1,584 V | 1,584 V | HX711: 1,2…AVDD−1,3=1,868 V; margin 0,384/0,284 V | ĐẠT-CĐ cầu cân bằng, điện trở lọc nhỏ |
| Số bit biểu diễn 2.000 vạch | ceil(log2(2.000)) | 11 bit | Chỉ là mã hiển thị, không là noise-free bits ADC | ĐẠT số học |
| Noise-free toàn ADC, ước lượng typical | log2[(3,3/128)/(6,6×50 nV)] | 16,25 bit | HX711 trang 3: 50 nV RMS typical @10 SPS, gain128 | Không phải worst-case hoặc usable bits của tải |
| Nhiễu quy về gram | σm=σV/K; Vpp≈6,6σV nếu Gaussian | CHƯA XÁC MINH | Đề xuất peak-to-peak ≤1 g | K và phân bố nhiễu chưa đo |
| Độ nhạy tối thiểu theo ví dụ noise | Kreq=6,6×50 nV/1 g | 330 nV/g | Span 10 kg ≥3,30 mV nếu không lọc thêm | Chỉ đặc tả sơ bộ từ typical |

6,6σ là quy đổi xác suất để ước lượng, không giới hạn nhiễu đỉnh chắc chắn. Mức 80 SPS có noise typical 90 nV RMS, không mặc định nhanh hơn là tốt hơn.

### A4. Ngân sách sai số

Đề xuất chia riêng cho điện tử tối đa 0,5 MPE: 1,25 g ở dải thấp và 2,5 g ở dải cao; phần còn lại cho cell/cơ khí/ hiệu chuẩn. Đây là phân bổ thiết kế, không trích thành quy định OIML bắt buộc.

| Thành phần | Công thức quy về gram | Dữ kiện hiện có | Trạng thái |
|---|---|---|---|
| Nhiễu ADC + mạch | σV/K | Noise HX711 chỉ typical; K thiếu | Chưa tính được |
| Offset/trôi zero ADC | (Voff,residual+TCoff×ΔT)/K | Drift typical ±6 nV/°C; ΔT/K thiếu | Chưa tính worst-case |
| Trôi gain ADC | m×TCgain×ΔT | ±5 ppm/°C typical | Không dùng như max |
| Zero/span nhiệt cell | Hệ số thực ×ΔT× tải quy chiếu | Không có model | Chưa xác minh |
| Phi tuyến /hysteresis/creep/ lặp lại | Sai số thực ở từng tải theo log | Không lấy ±0,1%FS bảng không khớp | Chưa xác minh |
| Nguồn kích /tham chiếu | Sai số tỷ số Vsignal/Vref còn lại | Ratiometric chỉ khử biến thiên chung lý tưởng | Cần test ripple, dây và settling |
| Rò/bias qua R nguồn | ΔV≈ΔIleak×Rth; Em=ΔV/K | Rth xấp xỉ 1.986 Ω; Ileak/K thiếu | Chưa xác minh |
| Quả cân / hiệu chuẩn | u_ref và sai số fit quy về g | Chưa nhập chứng chỉ / cách hiệu chuẩn | Chưa xác minh |

`E_WC=Σ|Ei|max`; `u_RSS=sqrt(Σui²)` chỉ khi các ui là độ không đảm bảo chuẩn thích hợp và độc lập; nếu tương quan phải thêm covariance. KHÔNG lấy RSS của các sai số max rồi gọi là sai số bảo đảm. Không cộng “combined error” với từng phi tuyến /hysteresis thành double count. Hiện E_WC và u_RSS đều CHƯA XÁC MINH.

### A5. Ratiometric và cơ khí

HX711 AVDD đồng thời cấp E+, E− nối analog ground; DVDD dùng 3V3_D. Tỷ số tín hiệu /AVDD khử biến thiên DC chung bậc một; sụt áp dây, nhiệt, nhiễu khác băng tần và chỉnh lưu RF vẫn có thể tạo sai số. Không đưa dòng màn hình vào rail này.

Tải từng cell: `mi=αi×(m_hàng+m_mâm)`, tổng αi=1. Ở tải đều lý tưởng, m_hàng =10 kg, m_mâm =0 thì mi=2,5 kg. Nếu đặt góc αi tiến tới1, một cell có thể chịu 10 kg trước tải chết, vượt mức 5 kg người dùng nêu. Chưa biết αi và tải mâm → CHƯA ĐẠT KIỂM CHỨNG cơ khí; cần giới hạn lệch tâm/chặn quá tải, không tăng rating bằng tổng 4×5.

## B. Nguồn

### B1. Bảng dòng / công suất và 30% dự phòng

Imin/Ityp thực của reader, hub và màn hình chưa đo: ghi N/A dữ liệu, không dùng 0. MCU DS8626 trang 87–88 có IDD phụ thuộc clock/peripheral/ART, và ghi rõ dòng analog/clock cần cộng; ngân sách 150 mA không phải dòng max được hãng cam kết cho mọi firmware.

| Khối | Rail | Imin | Ityp | Imax/budget dùng tính | Công suất tại điện áp nominal | Cơ sở |
|---|---|---|---|---|---|---|
| Reader | 5 V | Chưa đo | Chưa đo | 1.000 mA | 5,000 W | [U] max tại USB5 V; hoạt động ở Vmin khác chưa xác minh |
| Hub | 5 V | Chưa biết | Chưa biết | 150 mA | 0,750 W | [GĐ] A04 |
| MCU + clock | 3V3_D | Chưa chốt mode | Phụ thuộc firmware | 150 mA | 0,495 W | [GĐ] A03 có tham chiếu DS8626 |
| OLED | 3V3_D | Chưa đo | Chưa đo | 50 mA | 0,165 W | [GĐ] A03; chưa chốt SKU |
| LED/pull-up/phụ tải digital | 3V3_D | Phụ thuộc trạng thái | Chưa đo | 10 mA | 0,033 W | [GĐ] A03 |
| HX711 | A/D 3,3 V | Chưa đo | Analog1,4 + digital0,1 mA theo DS trang 3 | Dành 2 mA | 0,0066 W ở budget | DS không cho đầy đủ Imax toàn nhiệt; budget cần đo |
| Cầu cân | 3V3_A | Theo R/V | 1,662 mA ở nominal | 1,819 mA theo A06/A07 | 0,005483 W nominal | [ĐO]+[SL] |
| Nhánh analog tổng, gồm ADC/ cầu /LDO | 5 V đầu LDO | Chưa đo | Chưa đo | 10 mA | 0,050 W đầu vào | [GĐ]; không cộng lần hai hai hàng ADC/ cầu |
| Phụ trợ nguồn ngoài hub | 5 V | Chưa biết | Chưa biết | 10 mA | 0,050 W | [GĐ]; không chứa USB-UART tùy chọn |

Tổng digital `ID=150+50+10=210 mA`. Cho phép VD≤3,45 V ở ngân sách sau xét bộ chia của ứng viên. Với A01/A05:

`I5_buck,max = VD,max×ID/(V5,min×ηmin) = 3,45×0,210/(4,40×0,85) = 0,193716578 A`.

`I5_total = 1 + 0,150 + 0,193716578 + 0,010 + 0,010 = 1,363716578 A`.

`I_design=1,30×I5_total=1,772831551 A`; làm tròn yêu cầu lên 1,78 A.

`P_envelope=5,25×I_design=9,307365642 W`; chọn envelope 9,35 W khi làm tròn I lên1,78 A. Đây là bao công suất bảo thủ dùng cực trị khác nhau, không phải công suất đo thực ở một điểm vận hành.

| Đại lượng | Giá trị tính | Giới hạn kiểm tra | Margin | Kết luận |
|---|---|---|---|---|
| Nguồn host | 1,772832 A | 3 A Lenovo công bố cho Type-C | 1,227168 A | ĐẠT-CĐ host thực cấp mức này và hub sử dụng đúng |
| Chỉ cấp được 1,5 A | 1,772832 A | 1,5 A | −0,272832 A | KHÔNG ĐẠT budget có 30% |
| Cổng ra reader0,9 A | 1 A | 0,9 A | −0,1 A | KHÔNG ĐẠT mức max người dùng |
| Nhánh cân trước 30% | 0,193717+0,010+0,010 | 0,213717 A | So với 500 mA:0,286283 A | ĐẠT-CĐ cổng được cấu hình / cấp dòng đúng |
| Rail digital | 0,210×1,3=0,273 A | Đặc tả regulator≥0,5 A | 0,227 A | ĐẠT đặc tả dòng, nhiệt tính riêng |
| Analog | 10×1,3=13 mA | Đặc tả regulator≥50 mA | ≥37 mA | ĐẠT đặc tả dòng |

Không dùng nguồn công suất phát 15 dBm để tính dòng DC. Không nối hai cổng hub song song. CC5,1 kΩ chỉ nhận vai trò sink, không tự cấp quyền lấy3 A; module phải xử lý quảng bá dòng /PD và giới hạn tổng. Không cần đàm phán9/12 V cho cấu hình này.

Nếu thêm USB-UART dành thêm20 mA từ 5 V [GĐ], budget có 30% thành 1,798832 A, làm tròn1,80 A. Đây là dự phòng bổ sung, không phải thông số dòng CH340C đã xác minh.

### B2. LDO hay buck cho digital

Với rail3,3 V và tải dự phòng 0,273 A, giả định Vout,min3,168 V, Vin,max5,25 V:

`P_LDO≥(5,25−3,168)×0,273=0,568386 W` chưa kể ground current.

Muốn Tj≤100 °C khi Ta=50 °C, cần `θJA≤(100−50)/0,568386=87,968 °C/W`. LDO vỏ nhỏ có θJA lớn hơn điều kiện này sẽ không đạt. Đây là tiêu chí nhiệt; không kết luận mọi LDO đều không dùng được. Buck ít nhiệt hơn nhưng thêm yêu cầu layout/EMI.

Với buck ηmin giả định 85%, VDmax3,45 V, IDdesign0,273 A:

`Pout=0,94185 W`; `Ploss=Pout(1/η−1)=0,166208824 W`.

Cho ứng viên có θJA=188,2 °C/W, `Tj_est=50+188,2×0,166208824=81,2805 °C`, margin18,7195 °C so với mục tiêu 100 °C. Tính dồn toàn bộ tổn hao vào IC để sàng lọc bảo thủ. θJA của PCB thực và ηmin chưa xác minh → ĐẠT-CĐ, không phải chứng nhận nhiệt.

### B3. LDO analog và headroom

Xét ứng viên analog có sai số rail bao±4%, Vout=3,168…3,432 V; Vdrop,max0,575 V được dùng bảo thủ; Iload_design13 mA; IGND,max2 mA bảo thủ:

- Headroom: `4,40−3,432−0,575=0,393 V` → ĐẠT-CĐ A01.
- `PD=(5,25−3,168)×0,013+5,25×0,002=0,037566 W`.
- Với θJA205,4 °C/W, `Tj=50+0,037566×205,4=57,7161 °C`, margin42,2839 °C tới100 °C → ĐẠT-CĐ PCB nhiệt tương đương.
- Không đặt LDO3,3 V sau rail3,3 V; cấp nó từ 5 V. Khi ghi BOM phải đối chiếu đúng revision/silicon và tụ ổn định.

### B4. Tính thử bộ chia và lọc buck, trước khi chốt MPN

Đặc tả ứng viên: VFBnom0,6 V, VFBmin0,588 V, VFBmax0,612 V; xem nguồn ứng viên ở03. Chọn thử Rtop45,3 kΩ/Rbottom10,0 kΩ, dung sai1%:

- `Vnom=0,6(1+45,3/10)=3,318 V`.
- `Vmin=0,588[1+(45,3×0,99)/(10×1,01)]=3,198895 V`.
- `Vmax=0,612[1+(45,3×1,01)/(10×0,99)]=3,440367 V`.
- Margin đến MCU max3,6 V:159,633 mV; điều kiện USB PHY min2,7 V:498,895 mV. Dùng3,45 V ở budget. Datasheet VFB theo điều kiện bảng chưa xác lập một bảo đảm mọi nhiệt độ, vì vậy còn kiểm tra drift/load/transient.

Với L=2,2 µH±20%, lấy Lmin1,76 µH, giả định sàng lọc fmin1,2 MHz ( không có fmin bảo đảm trong datasheet):

`ΔIL≈Vout(1−Vout/Vin)/(Lmin×fmin)`; tại Vout3,318 V, Vin5,25 V → ΔIL=0,578136 A; lấy 0,579 A khi làm tròn lên. `Ipeak≈0,273+0,579/2=0,5625 A`.

Đặc tả Isat chạy bình thường≥1,3×0,5625=0,73125 A; dùng yêu cầu ≥1 A cho tải này. Nhưng khi fault/ khởi động còn phải so với current-limit max của IC; datasheet chỉ typical không đóng được mục này. Không suy “cuộn cảm3 A” là Isat3 A nếu shop chỉ ghi dòng DC.

Cin hiệu dụng ≥4,7 µF; Cout hiệu dụng 10–47 µF theo hướng dẫn ứng viên. Ví dụ 22 µF, sai số −20%, DC-bias còn 60% [GĐ] → Ceff=10,56 µF, margin0,56 µF so với 10 µF. Nếu bias còn 40% →7,04 µF, KHÔNG ĐẠT. Cần curve C(V,T) đúng MPN trước khi mua; không chỉ đọc số 22 µF trên shop.

### B5. Sụt áp, tụ bulk và nhiễu

| Đại lượng | Công thức / ví dụ tính | Yêu cầu / margin | Kết luận |
|---|---|---|---|
| Vreader | Vhost−I_total Rshared−Ireader Rbranch−ΔVswitch−ΔVtransient | ≥Vreader,min; Vmin và R chưa biết | Chưa chốt cáp /hub |
| Budget trở nhánh | Nếu dành ΔVbranch=0,20 V tại 1 A: Rbranch≤0,20 Ω | 0,20 V là phân bổ thử, không thông số reader | Chưa xác minh |
| Tụ cho xung thiếu 0,5 A trong100 µs, cho sụt0,1 V | Ceff≥ΔIΔt/ΔV=500 µF | Chưa kể ESR, dây | Ví dụ chứng minh nhu cầu đo xung |
| Tụ 470 µF±20% | Cmin376 µF, ΔVcap=0,5×100µs/376µF=0,133 V | >0,1 V, chưa kểESR | KHÔNG ĐẠT ví dụ trên |
| Inrush tụ 500 µF nạp5 V/1 ms | I=CΔV/Δt=2,5 A | Chưa có ngân sách cắm nóng | Không tự gắn tụ lớn vào USB |
| PSRR cần có | 20log10(Vripple_in/Vripple_allowed) | Cần phổ ripple và hệ số nguồn →sai số Kps | Chưa tính được số dB hợp lệ |

ESR tạo bước sụt thêm `ΔV_ESR=ΔI×ESR`. LDO PSRR100 Hz/1 kHz không chứng minh chống nhiễu UHF; nhiễu RF có thể bị chỉnh lưu trước ADC. Tụ bulk chỉ chốt sau đo và kiểm tra giới hạn capacitance/inrush đúng cổng USB/hub. Bypass từng IC100 nF là điểm bắt đầu theo mạch khuyến nghị, không thay cho transient analysis.

## C. RFID

Nguồn: [R1 trang 1](../outputs/pcb_datasheets_20261118/datasheets/RFID_RD-W-CFN2-302501.pdf): dải phần cứng 866–928 MHz, EPC C1G2, công suất cấu hình bước 1 dBm. Người dùng chọn 15 dBm; `P_RF=10^(15/10) mW=31,6228 mW`. So với ngân sách điện DC5 W là hai đại lượng khác nhau; không suy hiệu suất vì chưa đo công suất DC tại 15 dBm.

| Đại lượng | Công thức / dữ liệu thiếu | Yêu cầu / margin | Kết luận |
|---|---|---|---|
| Link forward far-field | Ptag=Pt+Gt+Gr−Lpath−Lcable−Lpol−Lmatch | Tag sensitivity, gains, geometry thiếu | Chưa tính cự ly |
| Link backscatter | Cần modulated RCS/tag, đường về và sensitivity reader | Thiếu dữ liệu | Chưa xác minh |
| Near-field thực tế | Reader near-field, vật kim loại/nước/tag orientation ảnh hưởng | Cự ly và vùng đọc chưa chốt | Không áp Friis để bảo đảm khoảng cách gần |
| Matching PCB mới | N/A khi giữ reader/anten nguyên cụm | Không có trace RF trên PCB cân | Không tự thêm matching50 Ω |
| Nếu đổi anten/cáp / vỏ | S11 và hiệu năng cần đo/tune VNA + thử tag | Chưa có phép đo | Mở lại Gate1/2 |
| Nhiễu khi RF bật | Δσ, Δzero, Δspan với matched load/temperature | TheoREQ-017 và MPE | Chưa có kết quả |

Không dùng toàn bộ 866–928 MHz mặc nhiên ở mọi vùng; giữ cấu hình vùng được phép của thiết bị. Cách giảm ghép: tách đường dòng, dây cầu xoắn, giữ đối xứng lọc, không đi cặp analog cạnh cáp reader, ground plane liên tục. Không cam kết đạt EMC từ những quy tắc này.

## D. MCU/giao tiếp

MCU đã do X1 xác định; không thay part để giảm chi phí khi chưa được chọn lại. Pin plan dự kiến, chưa là pinout schematic cuối:

| Chức năng | Peripheral/ chân dự kiến | Clock/DMA | Điều cần kiểm tra |
|---|---|---|---|
| HX711 | PB0 DOUT, PB1 SCK | GPIO/EXTI, không bắt buộc DMA | Giữ high SCK0,2…50µs; tránh ngắt kéo dài gây power-down>60µs |
| OLED | PB8 SCL, PB9 SDA | I2C1 100kHz, polling/interrupt đủ | AF, pull-up module, điện dung dây |
| USB native | PA11 DM, PA12 DP; VBUS sense theo cấu hình | USB FS, clock48MHz | Native CDC cần firmware; chọn PLL và HSE theo DS |
| UART tùy chọn | PA2 TX, PA3 RX | USART2; DMA không bắt buộc ở tốc độthấp | Chốt baud; đối chiếu kênh DMA trước bật |
| Debug | PA13 SWDIO, PA14 SWCLK, NRST | SWD | Không tái sử dụng khi bring-up |
| Buttons/LED | Dành 4 GPIO; chưa chốt chân | Input/polling, output | Hạn dòng LED, tránh boot straps |
| HSE | OSC_IN/OSC_OUT | Ví dụ 8MHz→PLL48MHz/CPU84MHz hoặc 168MHz | Tụ CL cần datasheet crystal+Cstray; chưa tự đặt 22 pF |

Đếm sơ bộ GPIO có thể dùng 82 theo MCU; giữ ngân sách sử dụng tối đa 20 ( đã bao cả dự phòng giao diện), còn 62/82=75,61%, vượt yêu cầu 20% thêm55,61 điểm %. Đây là kiểm tra số lượng, chưa kiểm tra xung đột AF/package. VCAP1/2 yêu cầu 2,2µF, ESR<2Ω theo DS8626 trang84; không nối VCAP thành rail3,3V.

Mức logic: HX711 DVDD=3V3_D, AVDD=3V3_A theo DS trang 4. Điều kiện high SCK của HX chưa có đầy đủ VIH/VIL trong bản đang dùng → chưa bảo đảm timing/logic toàn corner chỉ bằng câu “ cùng 3,3V”; đo và hỏi spec nếu yêu cầu chứng nhận. Không kéo I2C lên5V qua module OLED chưa kiểm tra.

I2C: với Rpull4,7kΩ±1%, Cbus100pF[A10], `tr≈0,8473 Rmax C=402,213 ns`, so với Standard-mode1.000ns, margin597,787 ns. `Isink,max≤3,45/(4.700×0,99)=0,7415mA`; cần IOL thiết bị ≥ giá trị đó. Chưa xác minh module OLED nên ĐẠT-CĐ. Hai pull-up cùng giá trị song song làm R hiệu dụng /2, tính lại.

## E. Bảo vệ /derating

| Hạng mục | Đặc tả tính / tiêu chí | Kết luận |
|---|---|---|
| Đường 5 V tổng | Liên tục≥1,78A dưới điều kiện B1; hướng tới phần cứng 3A | Cáp /hub/connectors chưa chốt |
| Nhánh RFID | Ihold,min>1A; Ilimit,max≤rating dây/cổng, đồng thời nằm trong budget upstream | Chưa chọn IC/fuse vì thiếu hub |
| Nhánh cân | Liên tục≥1,3×0,213717=0,277832A; xem dòng khởi động | Có thể cần giới hạn riêng; tránh cầu chì làm sụt áp vượt budget |
| Reverse/backfeed | Không cấp ngược host từ debugger/ nguồn phụ | Dùng hub có thiết kế đúng; không bypass power-switch |
| USB ESD | TVS capacitance thấp, đúng điện áp VBUS, đường mass ngắn | Rating IC không chứng minh ESD toàn máy |
| Surge/OVP | Vclamp ở dòng xung+overshoot≤absolute max từng rail | Chưa chốt mức surge; TVS“5V” không chặn mọi xung ở 5 V |
| Tụ rail 5V | Vrating≥5,25/0,70=7,50V | Chọn≥10V; 6,3V dùng 83,33%, KHÔNG ĐẠT tiêu chí70% |
| Tụ rail 3V3_D | ≥3,45/0,70=4,929V | 6,3V đủ điện áp; ưu tiên10/16V để kiểm tra DC-bias |
| Điện trở LED1kΩ±1% | Với Vrail3,45V, Vf,min1,6V[GĐ], Imax=1,869mA, Pmax=3,457mW | R 0,125 W dùng 2,77%, dư với giới hạn 50%; cần Vf part thực |
| Điện trở pull-up4,7k | Pmax=3,45²/4.653=2,558mW | R 0,125 W đủ về công suất |

TVS data không chọn theo dòng DC1A: dòng DC đi qua VBUS/power-switch, TVS chịu dòng xung. Không đặt TVS rò cao trực tiếp lên bridge khi chưa tính ΔIleak×Rth/K. Điện trở /PTC phải tính hot resistance và derating tại Ta,max, không chỉ Ihold25°C.

## F. Thời gian, settling, bộ lọc

| Mục | Công thức / dữ liệu | Kết quả / margin | Kết luận |
|---|---|---|---|
| HX711 khởi động tại 10 SPS | DS trang 3:400ms typical | Không phải warm-up nhiệt | Chưa có max |
| MA5 @10SPS | τgroup=(N−1)/(2fs) | 0,2s | ĐẠT số học, cần fs thực |
| Thay toàn bộ 5mẫu | N/fs | ≤0,5s danh định | Không đồng nghĩa ổn định cơ khí |
| Cutoff MA5 | Giải đáp ứng sin; xấp xỉ 0,443fs/N | 0,886Hz | Chỉ xấp xỉ, không lọc sai số hệ thống |
| Dự trù stable 5 mẫu tiếp | 5/10 | 0,5s | Chính sách FW chưa duyệt |
| Budget chốt 2s | 2−0,5−0,5 | Còn 1 s cho cơ khí/truyền/UI | Chưa xác minh latency cơ khí và FW |
| Warm-up | Sai lệch zero vs thời gian/ nhiệt | Chưa có thời gian yêu cầu | Phải đo, không gán 400 ms |

MA5 có thể giảm nhiễu trắng RMS theo √5 chỉ khi mẫu độc lập; drift nhiệt, creep, RF burst và tương quan không tuân theo quy tắc này.

## 3. Đặc tả mức linh kiện đưa sang bước chọn

| Khối | Đặc tả từ tính toán | Điều kiện chưa đóng |
|---|---|---|
| Hub | USB-C data+power; tổng ≥1,78A budget; ≥2 data ports; một port reader≥1A | CC/PD, port current, inrush, bus configuration |
| Buck digital | Vin bao 4,4–5,25V; Vout mục tiêu 3,3V và không vượt 3,6V; Iout≥0,5A; Tj≤100°C theo A02 | MPN tồn kho thực; η, ripple, transient, LC/thermal |
| LDO analog | Vin bao 4,4–5,25V;3,3V;Iout≥50mA; dropout cho headroom; có thông số tụ ổn định | PSRR ở phổ thực; span loadcell; package và revision |
| ADC | HX711 hiện có, gain128/10SPS để thử; DVDD3V3_D, AVDD/E+3V3_A | Sensitivity/noise-free trên span thực chưa biết |
| MCU | Giữ MCU đã yêu cầu, rail≤3,6V, GPIO dự phòng ≥20% | Pinmux/clock/fw/nativeUSB |
| Display | Chỉ khối lượng;3,3Vlogic; budget≤50mA | SKU, Imax, thứ tự header/ lỗ bắt |
| Passives | Tụ≥10V trên 5V; R0805≥0,125W; Cout/Cin phải đạt Ceff | MPN, bias, ESR, DCR, Isat, landpattern |

## 4. Tự rà soát

- [x] Đã bao đủ A–F; N/A chỉ dùng cho thiết kế RF khi giữ nguyên reader.
- [x] Tách số đo, datasheet và giả định; đã bỏ thông số cell không đúng.
- [x] Tính lại điện trở cầu và dòng tổng bằng hai cách (Decimal và float/network/energy balance), kết quả PASS trong `sources/calculation_check.json`.
- [x] Sửa envelope rail digital lên3,45V sau khi tính dung sai bộ chia; không giữ con số sơ bộ 3,42V.
- [ ] Mọi corner worst-case được chứng minh: CHƯA. A01–A20, span, hub, nhiệt và RF vẫn mở.
- [ ] Error budget/MPE/noise-free/latency đáp ứng yêu cầu: CHƯA.
- [ ] Gate2 được người dùng duyệt: CHƯA.

## 5. Ba rủi ro lớn và việc cần làm

1. Cell không model: giữ sensor để thử; đo Vexc, raw0/rawm với quả cân biết khối lượng, noise và loading/unloading. Không hỏi lại model người dùng không có. Đủ dữ liệu mới so MPE/ chọn kích 3,3 hay 4,2 V.
2. Hub/cáp: đo VP_reader/Ipeak ở startup/read cùng màn hình; xác nhận port1A và tổng budget. Nếu không đạt, đổi hub hoặc quay lại kiến trúc; không giảm 30% dự phòng để qua gate.
3. Nguồn analog/buck: kiểm tra span/ nhiễu /ESR/thermal, đúng MPN và layout. Chưa được đặt PCB dựa trên package chung.

Đề xuất duyệt hướng tính: giữ 3,3 V analog để thử, buck digital, ngân sách nhánh 5V≥1,78A có điều kiện. Tài liệu 03 chỉ khảo sát ứng viên theo yêu cầu trực tiếp; không phát hành BOM hay chuyển Gate 4.
