# 03 — Khảo sát linh kiện, nguồn mua và package

> Phương án hiện hành ngày 20/11/2026 dùng một cổng USB-C, STM32 và module Nation ở 15 dBm. Kiến trúc và ngân sách dòng sau khi bỏ hub nằm trong [thiết kế tích hợp Nation](03b_tich_hop_Nation_15dBm.md).

> Cập nhật phạm vi 18/11/2026: người dùng yêu cầu chọn linh kiện PCB, không yêu cầu tính độ nhạy/sai số cân. Các mục đo lường trong bản cũ không còn là điều kiện chặn chọn nguồn. Lựa chọn nguồn mới và budget USB xem [03a_power_selection.md](03a_power_selection.md).
Version 0.1 — 2026-11-18. KHẢO SÁT CHUẨN BỊ; chưa duyệt Gate 3, chưa phải BOM đặt hàng /footprint phát hành.

## 1. Tóm tắt

Theo yêu cầu trực tiếp, đã tra Thegioiic, IC Đây Rồi và cửa hàng linh kiện tại TP.HCM. Không tìm được website linh kiện xác định là “Điện tử Thúy Nga”; có website **Điện tử Tuyết Nga**, được ghi đúng tên dưới đây, không khẳng định là cùng cửa hàng.

Giữ MCU và ADC mà người dùng đã nêu; không đổi sang linh kiện khác để che phần sai số loadcell chưa xác minh. Ưu tiên thử nguồn analog LP2985-33DBVR, nguồn digital buck; ứng viên buck TLV62569DBVR có datasheet rõ nhưng trang sản phẩm báo hết hàng nên chưa chốt mua. Hai IC Richtek giá rẻ bị loại do hãng ghi EOL.

Giá/tồn kho là dữ liệu niêm yết đọc qua web ngày 18/11/2026; có trang được lập chỉ mục từ trước và có mâu thuẫn giữa trang danh mục/sản phẩm. Không có xác nhận tồn kho vật lý, CO/CQ hoặc lô silicon. Mọi mức giá theo số lượng 1 nếu trang có công bố; không cộng thành tổng BOM vì chưa đủ linh kiện và phí.

## 2. Danh sách phục vụ tra symbol/package

| Khối / MPN | Nơi mua và giá niêm yết | Package theo nguồn hãng | Trạng thái sử dụng |
|---|---|---|---|
| STM32F407VET6 | [Thegioiic](https://www.thegioiic.com/stm32f407vet6-32-bit-arm-cortex-m4-microcontroller-168mhz-512kb-flash-100-lqfp):160.000đ; trang sản phẩm hết hàng nhưng danh mục ghi96. [IC Đây Rồi](https://icdayroi.com/stm32f407vet6):199.000đ | LQFP100, thân14×14mm, pitch0,5mm, DS8626 mục7.4/trang 172–174 | Giữ theo yêu cầu; chuẩn bị symbol/package; xác nhận hàng trước mua |
| HX711, hãng AVIA | [IC Đây Rồi](https://icdayroi.com/hx711):12.000đ, trang báo còn hàng | SOP16L, thân nominal3,9×9,9mm, pitch1,27mm; DS trang 9 | Giữ theo yêu cầu; lifecycle/ chính hãng lô thực CHƯA XÁC MINH |
| LP2985-33DBVR, TI | [IC Đây Rồi](https://icdayroi.com/lp2985-33dbvr):2.000đ, trang báo còn hàng | DBV/SOT23-5 | Ưu tiên thử analog, không dùng cấp toàn bộ digital210mA vì định mức 150mA |
| MIC5205-3.3YM5-TR, Microchip | [IC Đây Rồi](https://icdayroi.com/mic5205-3-3ym5-tr):2.500đ | SOT23-5 M5 | Dự phòng analog; phải đổi / kiểm tra mạng tụ ESR theo datasheet, không drop-in toàn mạch |
| TPS7A2033PDBVR, TI | Chưa xác minh nguồn mua ở ba cửa hàng yêu cầu | SOT23-5 DBV; mã chính xác trong ordering info datasheet có sẵn | Dự phòng kỹ thuật analog; chưa dùng làm BOM mua địa phương |
| TLV62569DBVR, TI | [Thegioiic](https://www.thegioiic.com/tlv62569dbvr-ic-dieu-chinh-giam-ap-2a-sot-23-5):2.166đ; **báo hết hàng** | SOT23-5 DBV | Ứng viên buck đáp ứng tính thử ở02; chưa chốt vì tồn kho, LC/transient chưa đóng |
| USBLC6-2SC6, ST | [Danh mục TVS Thegioiic](https://www.thegioiic.com/san-pham/tvs-diodes-transient-voltage-suppressors?brand=17):5.040đ, ghi500con | SOT23-6L | Ứng viên ESD USB2.0; chọn đúng ST, không thay bằng cùng tên khác hãng mà giữ nguyên thông số |
| CH340C | [IC Đây Rồi](https://icdayroi.com/ch340c):14.000đ | SOP16 được dùng phổ biến nhưng bản vẽ hãng /pinout chính xác CHƯA đọc trong lượt này | Chỉ tùy chọn giữ UART; chưa cấp footprint-ready, không cần nếu MCU USB native |
| OLED0,96inch I2C1màu | [Điện tử Tuyết Nga](https://dientutuyetnga.com/products/man-hinh-oled-0-96-inch-giao-tiep-i2c-1-mau):55.000đ; trang ghi3,3–5V,128×64 | Module, không phải footprint IC màn hình | Cần đo dòng toàn sáng, pin order, pitch và lỗ; không giả định mọi module có cùng pinout |
| TDM2602 | [TDMAKER](https://maker.tdlogy.com/san-pham/usb-hub-4-cong-v2-tdm2602/):70.000đ, báo còn hàng | Module4cổng; chưa có bản vẽ cơ khí | Chưa đủ thông số để chốt nguồn /cổng USB-C |
| TDM2603 | [TDMAKER](https://maker.tdlogy.com/san-pham/usb-hub-7-cong-v2-tdm2603/):90.000đ, báo còn hàng | USB-C→7USB-A2.0, module | 5V5A chỉ khi cấp DC riêng; chưa chứng minh chế độ 1dây |

## 3. So sánh theo đặc tả Gate 2

### Analog3,3V, tải dự trù10mA, sau30%=13mA

| Ứng viên | Dòng/ điện áp | Đặc điểm cần kiểm tra | Kết luận sơ bộ |
|---|---|---|---|
| LP2985-33DBVR | 150mA, Vin tới16V; đủ headroom theo02 | Có legacy/new silicon trong cùng datasheet; dùng bao sai số /dropout bảo thủ. Tụ/ESR phải hợp cả phiên bản mua | Ưu tiên vì có listing địa phương và dữ liệu TI |
| MIC5205-3.3YM5-TR | 150mA, Vin2,5–16V | Ultra-low ESR có thể gây dao động; CBYP470pF đòi Cout≥2,2µF; không lấy tụ gốm tùy ý | Dự phòng có điều kiện |
| TPS7A2033PDBVR | 300mA, Vin1,6–6V; dropoutmax145mV bản DBV | Datasheet±1,5% toàn line/load/temp; tụceramic hiệu dụng ≥1µF; chưa có nguồn mua địa phương | Tốt về dữ liệu kỹ thuật, sourcing chưa đạt |
| RT9193-33GB | Shop 1.000đ,300mA | [Hãng Richtek ghi EOL](https://www.richtek.com/en/Products/Linear%20Regulator/Single%20Output%20Linear%20Regulator/RT9193.aspx), shop ghi Active không thắng nguồn hãng | Loại theo quy tắc không EOL trong prompt |

Primary datasheets: [LP2985 RevS](https://www.ti.com/lit/ds/symlink/lp2985.pdf), phần 5.4–5.5 và 7.1.2, pinout trang 3; [MIC5205 RevC](https://ww1.microchip.com/downloads/aemDocuments/documents/APID/ProductDocuments/DataSheets/MIC5205-150mA-Low-Noise-LDO-Regulator-DS20005785C.pdf), trang 3–4,9–10; [TPS7A20 RevH](https://www.ti.com/lit/ds/symlink/tps7a20.pdf), trang 3–8, phần application. [MIC5205 hãng ghi In Production](https://www.microchip.com/en-us/product/mic5205), [TPS7A20 Active](https://www.ti.com/product/TPS7A20); LP2985 ordering addendum ghi Active.

### Digital3,3V, tải 210mA, sau30%=273mA

| Ứng viên /kiến trúc | Kiểm tra theo02 | Sourcing/lifecycle | Kết luận |
|---|---|---|---|
| TLV62569DBVR, buck | Vin2,5–5,5V;2A; SOT23-5. Tính Vout/LC/ nhiệt ở02B4 có điều kiện | [TI Active](https://www.ti.com/product/TLV62569); shop hết hàng | Ưu tiên xác nhận nhập hàng hoặc tìm nguồn khác trước khóa PCB |
| TPS62160, buck | Vin3–17V;1A theo datasheet sẵn | Chưa xác minh giá /tồn kho địa phương; package WSON cần kiểm ordering | Dự phòng kiến trúc, không phát hành footprint |
| LDO đủ dòng vỏ có θJA≤87,968°C/W | Có thểđạt về nhiệt nếu PCB thực tế chứng minh; phải kiểm dropout | Chưa tìm được MPN cụ thể vừa đủ dữ liệu vừa sẵn hàng ở điều kiện này | Chưa chọn; không kết luận mọi LDO đều không đạt |
| RT9013-33GB, LDO500mA | Dòng định mức đủ không đồng nghĩa đạt nhiệt | Shop4.000đ nhưng [Richtek EOL](https://www.richtek.com/en/Products/Linear%20Regulator/Single%20Output%20Linear%20Regulator/RT9013.aspx) | Loại |
| AMS1117-3.3V generic | CầnVinmin−Voutmax≥Vdropmax và ổn định tụ; danh tính hãng / lô chưa biết | Có listing1.000đ tại IC Đây Rồi | Không chốt theo tên chung; không dùng rating“800mA” để bỏ qua nhiệt |

[TLV62569 RevC](https://www.ti.com/lit/ds/symlink/tlv62569.pdf): pinout trang 3, điều kiện /thermal/VFB trang 4–5, LC trang 9–10, land pattern DBV ở phụ lục. Điện trở chia45,3k/10k1% chỉ là kết quả tính thử; kiểm tra ripple/transient/ đầu ra cuối trước schematic.

### ADC/MCU/reader

Đây là phần cứng đã được nêu trong yêu cầu, nên không tự thay bằng “2–3 ứng viên” khi chuỗi cân chưa đủ span/sai số. So sánh thay ADC/loadcell chỉ mở khi Gate2 có kết quả đo cho thấy cần thay. USB native ưu điểm bỏ IC cầu UART; USB-UART ưu điểm giữ luồng UART đã có, nhưng thêm công suất /driver/footprint. Chưa chốt firmware trong lượt này.

Reader được giữ nguyên cụm; footprint trên PCB là đầu nối /cáp và lỗ gá, không phải footprint IC RF bên trong. Chưa có nguồn mua/model anten thay thế và không cần chọn lại khi giữ nguyên phần cứng.

## 4. Bảng symbol–footprint cần đối chiếu

Các tên KiCad dưới đây là **từ khóa footprint chuẩn để tìm**, không phải file thư viện đã tải / đối chiếu ERC/DRC. Nếu dùng Altium/EasyEDA, tìm theo kích thước cơ khí và pin number tương ứng. Symbol dùng cho schematic; footprint dùng cho PCB. Package đúng vẫn có thể pinout sai.

| MPN | Từ khóa footprint / hình học | Pinout cần đối chiếu trước vẽ |
|---|---|---|
| STM32F407VET6 | `Package_QFP:LQFP-100_14x14mm_P0.5mm` | Đúng VET6/LQFP100; toàn bộ VDD/VSS/VDDA/VSSA/VCAP/VBAT/BOOT/NRST, không lấy pinmap của LQFP144 |
| HX711 | `Package_SO:SOIC-16_3.9x9.9mm_P1.27mm` đối chiếu SOP16L AVIA | 1VSUP,2BASE,3AVDD,4VFB,5AGND,6VBG,7INA−,8INA+,9INB−,10INB+,11PD_SCK,12DOUT,13XO,14XI,15RATE,16DVDD |
| LP2985-33DBVR | `Package_TO_SOT_SMD:SOT-23-5`, TI DBV | 1IN,2GND,3ON/OFF,4BYPASS,5OUT; đúng fixed3,3V |
| MIC5205-3.3YM5-TR | SOT23-5 M5 | 1IN,2GND,3EN,4BYP,5OUT; giống vị trí chân LP2985 nhưng không bảo đảm thay nguyên mạch tụ |
| TLV62569DBVR | `Package_TO_SOT_SMD:SOT-23-5`, TI DBV | **1EN,2GND,3SW,4VIN,5FB**; khác pinout LDO dù cùng vỏ |
| USBLC6-2SC6, ST | `Package_TO_SOT_SMD:SOT-23-6` | 2GND,5VBUS; 1/6 cùng line I/O,3/4 cùng line I/O; kiểm tra hướng flow-through theo datasheet |
| Tụ/ điện trở 0805 | `C_0805_2012Metric` / `R_0805_2012Metric` | Đối chiếu đúng 0805inch=2012metric; không nhầm kích thước 0805 metric |
| Header OLED/SWD | Connector đúng số chân /pitch | Đo pinorder, chiều cắm, chiều cao; không gán pin1 theo ảnh chung |
| Module hub | Footprint module riêng hoặc gá độc lập +cáp ngắn | Chưa có kích thước/ lỗ / đầu C → chưa đủ footprint |

HX711 khi bỏ regulator nội: VSUP nối rail cao hơn giữa AVDD/DVDD; BASE để NC, VFB nối AGND, XI nối GND cho oscillator nội, XO để NC, RATE low cho 10 SPS. Tránh coi 3V3_A và 3V3_D luôn bằng nhau: cần kiểm tra tolerance/sequencing, hoặc chọn kiến trúc cấp VSUP phù hợp trước schematic. Không tự cắm VSUP vào rail thấp hơn mà bỏ qua hướng dẫn trang 4.

## 5. Linh kiện thụ động và kết nối: tính trước, chưa khóa MPN

| Hạng mục | Giá trị /đặc tả hiện có | Nguồn mua khảo sát | Lý do chưa footprint-ready |
|---|---|---|---|
| Lbuck | 2,2µH,±20%; Isat≥1A chỉ cho điều kiện chạy tính tại 02; cần biênfault | [0420-2R2, shop ghi3A](https://www.thegioiic.com/cuon-cam-dan-smd-0420-2r2-2-2uh-3a) | Thiếu hãng, DCR, Isat theo nhiệt độ, landpattern. Không lấy 0420 làm toàn bộ bản vẽ |
| Cin buck | Ceff≥4,7µF, rail5V≥10Vrating | Tìm10µF/16V X7R/X5R | Thiếu curve DC bias/MPN |
| Cout buck | Ceff10–47µF; ứng viên 22µF | [22µF16V0805](https://www.thegioiic.com/tu-gom-0805-22uf-16v) | Web không đọc rõ giá /stock/ điện môi; chưa duyệt thay tất cả tụ bằng mã này |
| LDO analog | Cin≥1µFeffective; Cout và ESR theo LP2985 phiên bản; BYP10nF theo application TI | Có thể dùng C0805 sau khi chọn MPN | Không chốt chỉ từ giá trị danh định; giữ phù hợp old/new die |
| VCAP MCU | 2×2,2µF, ESR<2Ω, theo DS | C0805 sau kiểm tra Ceff/ESR | Không thay bằng 100nF khi dùng internal regulator |
| Feedback buck | 45,3kΩ và 10,0kΩ1%,0805 | Thegioiic/IC Đây Rồi; giá MPN chưa xác minh | Cần chốt sai số / nhiệt; không đề xuất mã hãng bịa |
| I2C pull-up | 4,7kΩ1%0805 ở100kHz/A10 | Như trên | Kiểm tra module đã có pullup chưa |
| Điện trở LED | 1kΩ1%0805,0,125W cho Vf giả định 1,6V | Như trên | Chốt LED Vf/ cường độ mong muốn |
| Decoupling | 100nF sát các chân nguồn, giá trị lớn hơn theo mạch hãng | C0805 X7R≥10V | Số lượng chốt ở schematic, không bịa BOM đủ từ chưa đếm chân |
| Đầu nối loadcell | Đề xuất 4×3pin hoặc 1×4pin sau combiner | Chưa chốt mã | Cần biết combiner ở ngoài hay trên PCB, pitch/mating part |
| Đầu nối USB | Dùng đầu vào module hub ưu tiên | Chưa chốt mã | Không lắp USB-C 6 pin chỉ nguồn; USB data cần đúng D+/D−/CC |

Không đề xuất ferrite “600Ω@100MHz” như giá trị bảo đảm chặn UHF; chọn sau khi có curve Z(f), DCR, dòng DC, ảnh hưởng resonance. Không đặt TVS thông thường có leakage cao lên A+/A−.

## 6. Lifecycle / second source

- STM32F407VE: [ST hãng ghi Active](https://www.st.com.cn/zh/microcontrollers-microprocessors/stm32f407ve.html). Mua ở hai shop không phải second source  nhà sản xuất; không có second source MCU đã qualify.
- LP2985/MIC5205: hai hãng khác nhau là hai ứng viên, chưa qua qualify thay thế toàn mạch. Có thể phải sửa tụ.
- Buck: TPS62160 là phương án thiết kế khác, không pin-compatible với TLV62569DBVR.
- HX711: lifecycle hãng chưa xác minh; không tự xem IC ghi HX711 của hãng khác tương đương AVIA.
- TVS: nhiều hãng dùng cùng tên USBLC6-2SC6; ratings/pinout cần đọc lại. Tài liệu đang dùng là [ST](https://www.st.com/resource/en/datasheet/usblc6-2.pdf), trang 1–3 và phần package.

## 7. Tự rà soát

- [x] Đã tra linh kiện ở các kênh được yêu cầu, ghi giá /stock mâu thuẫn và EOL.
- [x] MPN và package tách khỏi thông số module; chưa giả định footprint từ tên shop.
- [x] Có so sánh ứng viên nguồn theo tính toán, vòng lặp Vout/ nhiệt ở02.
- [ ] Chưa đủ bảng 2–3 ứng viên có dữ liệu đầy đủ cho mọi linh kiện. Đây không phải Gate3 đã hoàn thành.
- [ ] Chưa xác minh đủ lifecycle HX711, current-limit max, passives, cơ khí module và genuineness.
- [ ] Chưa chạy ERC/DRC; chưa được lấy bảng này là BOM sản xuất.

## 8. Rủi ro còn mở / bước tiếp theo

1. Buck hết hàng và stock MCU mâu thuẫn → xác nhận lô trước khóa land pattern.
2. LDO cùng tên khác silicon, tụ khác ESR → giữ revision datasheet/ điều kiện ứng dụng, kiểm tra ổn định.
3. Hub/loadcell chưa chốt năng lực → hoàn thành test Gate 2, không khởi động layout để bù thiếu dữ liệu.

Có thể chuẩn bị symbol/package của MCU, HX711 và TVS đúng hãng; nguồn / đầu nối /module chỉ chuẩn bị thư viện ứng viên. Dừng ở bản khảo sát và tính toán, chờ duyệt hướng và đóng dữ liệu còn thiếu.
