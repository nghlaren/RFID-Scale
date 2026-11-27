# Cấp nguồn và giao tiếp cho cân RFID ở 15 dBm

Bo dùng J6 PicoBlade 15 chân và cấp +5V trực tiếp cho reader. PB13 điều khiển EN qua Q4. Xem [sơ đồ và phép tính EN](../outputs/nation_n704/Thiet_ke_giao_tiep_N704.md).
 
## Kiến trúc được chọn

Tại 15 dBm, ghi chú dự án cho 0,60 A ở 5 V. Cộng ngân sách cân 0,13 A được 0,73 A, hoặc 0,876 A khi tính thêm 20%. Chỉ bật reader khi nguồn USB cho phép. EN thấp vẫn có dòng chờ, tối đa 40 mA theo bảng nguồn module. Cần kiểm tra dòng cắm cáp kể cả khi EN thấp.

Một cáp USB-C từ laptop vào J5 của bo cân cung cấp nguồn và USB 2.0 FS. D+/D− đi qua bảo vệ ESD hiện có đến PA12/PA11 của STM32F103C8T6. STM32 nhận dữ liệu thẻ qua USART2 và đọc HX711 độc lập qua PB1/PB0. Máy tính nhận hai loại dữ liệu từ cùng thiết bị USB CDC. Bốn đầu SMA và phần RF nằm trên module Nation.

| Sheet của bo cân | Thay đổi cần thiết |
|---|---|
| Schematic tổng | Thêm sheet giao tiếp Nation, nối USART2 và nhánh nguồn RFID. |
| USB / phân phối nguồn | J5 cấp trực tiếp đường +5V của cân và VCC của reader. Bố trí mass liên tục và đường cấp/hồi dòng reader ngắn, xa đầu vào vi sai HX711. Giữ một bộ bảo vệ D+/D− và một cặp Rd. |
| Nation | Dùng Molex 53261-1571, PicoBlade 1,25 mm, 15 chân, cắm ngang. Đưa +5V tới 12 và 13, GND tới 14 và 15. Tai giữ nối GND như Altium. Đo điện áp giữa chân 12/13 và 14/15 khi thử. |
| MCU | PA2/TX đến J6.7, PA3/RX từ J6.6. PB13 điều khiển J6.2 (EN chân 14 module) qua Q4. Kiểm tra chiều cáp trước khi cấp điện. |
| Power 3,3 V | Kiểm tra dòng và nhiệt của MCP1700 theo cấu hình MCU/OLED. Reader lấy điện từ nhánh VBUS, không qua LDO. |
| HX711 và OLED | Giữ mạch và chân như schematic J5. Khi thử, ghi đồng thời khối lượng thô, thời điểm phát và điện áp AVDD_HX để kiểm tra nhiễu. |

Trên bo công ty, đường cấp từ USB là J2.VBUS → SB1 → D5 SS34A → rail +5V → chân 12/13 đầu reader. J1, TPS5430 và cuộn cảm chỉ phục vụ đường cấp từ jack 12 V. Trên bo cân, bỏ jack, buck 12 V, CP2102N, ESP32, AMS1117 của ESP32, buzzer, LED báo TX và cổng GPIO mở rộng. Mạch có một nguồn VBUS. Đánh giá D5 theo yêu cầu chặn dòng ngược thực tế trước khi thêm sụt áp nối tiếp. Không dùng đồng thời nguồn ngoài tại đầu reader và VBUS khi hai nhánh còn nối với nhau.

## Ngân sách tham chiếu của phiên bản F407 trước khi đổi MCU

Người dùng đã chạy bo công ty bằng một cáp USB-C với dữ liệu và RF ở 15 dBm. Đó là bằng chứng hoạt động ở cấu hình đã thử. 15 dBm là 31,6 mW ra anten. Ghi chú 5 V/2,1 A trên bản vẽ là mục tiêu cấp tải của bo tham chiếu. Cả hai thông số đều không biểu thị dòng thực của riêng module ở 15 dBm.

| Tải tại J5 | Cách tính | Giá trị thiết kế sơ bộ |
|---|---|---|
| Cầu loadcell | HX711 dùng R1 = 22 kΩ và R2 = 10 kΩ. Khi nguồn analog còn đủ áp điều chỉnh, AVDD ≈ 1,25 × (1 + 22/10) = 4,00 V. Cầu tương đương 1 986 Ω theo cấu hình đã suy ra từ các nhánh đo 993 Ω | 2,01 mA |
| HX711 | Dòng hoạt động điển hình gồm analog 1,4 mA và digital 0,1 mA. DVDD qua LDO tuyến tính nên dòng này vẫn được tính ở đầu USB | 1,50 mA điển hình |
| Mạng hồi tiếp AVDD | 4 V / (22 kΩ + 10 kΩ) | 0,125 mA |
| Toàn nhánh đo | Tổng ba dòng trên ≈ 3,64 mA, trước sai số và dòng base Q1. Chọn mức dự trù cho nhánh này | 10 mA |
| MCU, OLED và phụ trợ | Dùng ngân sách hiện có 150 + 50 + 10 mA. Với MCP1700 tuyến tính, dòng vào gần bằng dòng ra | 210 mA dự trù |
| Bo cân ngoài reader | 210 + 10 mA | **220 mA dự trù**, chưa đo |
| Cả hệ | Dòng reader lấy tại nhánh 5 V + dòng bo cân | **I_USB ≈ I_reader + 0,220 A** |

Khi bắt đầu từ dòng đo **cả bo công ty**, phải trừ dòng của ESP32, CP2102N, LED và các tải đã bỏ trước khi cộng dòng bo cân. Nếu chỉ có số đo tại cáp, cộng thẳng 220 mA cho một ước lượng thiên cao ở cùng điều kiện VBUS, cáp, anten và hoạt động RF. Nếu tiếp cận được dây reader, đo tổng dòng của cả hai chân VCC cùng lúc sẽ có số liệu trực tiếp hơn.

## Biên dòng và điện áp theo ngân sách F407 cũ

Chọn 20% dự phòng để so sánh phương án. Điều kiện tính là 1,2 × (I_reader + 0,220 A) ≤ I_cổng. Dùng dòng lớn nhất quan sát qua lúc bật, khởi tạo và đọc liên tục. Với xung rất ngắn, kiểm tra thêm sụt VBUS bằng oscilloscope vì đáp ứng tụ và giới hạn tức thời của cổng ảnh hưởng kết quả.

| Dòng USB thực sự khả dụng | Ngưỡng dòng riêng reader theo phép tính |
|---|---|
| 500 mA, ví dụ USB 2.0 sau cấu hình khi được phép | ≤ 197 mA |
| 1,5 A được cổng Type-C quảng bá | ≤ 1,03 A |
| 3 A được cổng Type-C quảng bá | ≤ 2,28 A theo ngân sách nguồn; dòng cho phép của dây, đầu cắm và công tắc có thể thấp hơn |

Nếu tạm dành 1 A cho nhánh reader theo ước lượng cũ của dự án, tổng là 1,22 A, hoặc 1,464 A khi cộng 20%. Ở cổng công bố 1,5 A, biên còn 36 mA sau dự phòng. Chưa đo được I_reader ở 15 dBm. Hai Rd 5,1 kΩ có sẵn tại J5 cho phép nhận diện thiết bị sink; muốn tận dụng dòng Type-C cao hơn mức mặc định, phải đọc mức quảng bá trên CC và quản lý tải theo mức đó. Ở trạng thái cắm ban đầu và suspend, quản lý riêng ngân sách của trạng thái USB tương ứng.

Phương án F407 cũ dùng nhánh có công tắc high-side bật bằng MCU, mặc định tắt, có kiểm soát sườn lên để tách thời điểm khởi động reader khỏi thời điểm cắm cáp. Định mức dòng liên tục, dòng đỉnh, R_ON và đặc tính nạp tải điện dung cần chốt theo số liệu thật. Trong khi reader tắt, đưa UART về trạng thái trở kháng cao để tránh nuôi ngược. Không lấy mức dòng ghi trên công tắc làm mức dòng USB cho phép.

Đặt Vmin_module theo tài liệu điện của module. Tại cùng thời điểm có tải, sụt áp cho phép từ J5 tới module bằng V_J5,min − Vmin_module. Với nhánh thuần trở, R_vòng,max bằng sụt áp cho phép chia dòng đỉnh. Nếu có diode, phải trừ V_F trước khi chia. Ví dụ mỗi 100 mΩ trên cả vòng làm mất 100 mV tại 1 A. Cần tính cả tiếp điểm, dây về GND, phần tử đóng cắt và đường đồng. Tụ xấp xỉ C ≥ ΔI × Δt / ΔV cho phần dòng mà nguồn chưa đáp ứng, đồng thời tính ESR và dòng nạp ban đầu. Không bê nguyên dàn tụ đầu ra của buck công ty sang VBUS.

U1 MCP1700 250 mA tiêu tán khoảng (5 − 3,3) × 0,210 = 0,357 W ở tải dự trù. Ở 5,25 V, ước tính là 0,410 W. Dự phòng 20% cho riêng tải 210 mA đã cần 252 mA, vượt định mức U1. Có thể giữ U1 để đối chiếu nguyên mẫu nếu dòng đo và biên nhiệt đạt; nếu thiết kế theo toàn bộ ngân sách cộng dự phòng, phải chọn lại ổn áp 3,3 V. Khi đổi sang buck, thay 210 mA trong phép tính phía USB bằng P_3V3 / (η × VBUS).

## Căn cứ đối chiếu

### Phương án thay MCU và cập nhật U1

Đã chốt STM32F103C8T6 (LQFP48) và giữ U1 MCP1700T-3302E/MB cho phiên bản tích hợp. Các phép tính dùng 150 mA cho MCU và 210 mA cho rail 3,3 V ở trên thuộc cấu hình F407. Với F103 ở 72 MHz, bảng 13 DS5319 cho IDD tối đa 50,0 mA ở 85 °C trong điều kiện thử. Dành 60 mA cho MCU, 50 mA cho OLED và 10 mA cho tải phụ, gồm DVDD của HX711. Tổng tải rail dự trù 120 mA, hay 144 mA gồm 20% dự phòng. Giữ U1 MCP1700T-3302E/MB 250 mA. Ở 5,25 V và 120 mA, U1 tiêu tán khoảng 0,234 W; ở 144 mA là 0,281 W. Cần đối chiếu nhiệt trên PCB thực. Để tính USB, có thể lấy tròn 130 mA cho toàn bo cân ngoài reader với khoản 10 mA dành cho phần đo, có một phần nhỏ trùng trong dự phòng. Dòng reader vẫn tính riêng ở 5 V.

Phân chân dự kiến: USB FS PA11/PA12, USART2 PA2/PA3, HX711 PB0/PB1, OLED I2C1 PB6/PB7, TARE PB12, điều khiển EN reader bằng PB13, hai ADC cảm nhận CC tại PA0/PA1, SWD tại PA13/PA14. Giữ HSE 8 MHz, PLL ×9, chia 1,5 lấy 48 MHz cho USB. Bổ sung pull-up ngoài 1,5 kΩ từ D+ lên 3,3 V cho USB FS device F103, kiểm tra lại symbol, tụ nguồn và firmware theo STM32F1. Firmware cần chuyển từ USB OTG FS của F407 sang USB device của F103, đặc biệt cấu hình packet memory và kiểm tra dung lượng Flash/RAM khi đã có CDC, OLED và parser Nation.

IC dự phòng cho nhu cầu rail lớn hơn là SPX3819M5-L-3-3/TR, 3,3 V/500 mA, SOT-23-5. Khi đổi cần vẽ lại footprint, EN, BYP và tụ theo datasheet; kiểm tra nhiệt theo dòng thực. IC Đây Rồi có [trang bán SPX3819](https://icdayroi.com/spx3819m5-l-3-3-tr-sot23-5-3-3v-0-5a). [Datasheet MaxLinear](https://www.maxlinear.com/ds/spx3819.pdf)

IC Đây Rồi niêm yết [STM32F103C8T6 rời](https://icdayroi.com/stm32f103c8t6). Thế Giới IC liệt kê F103C8T6 trong [danh mục MCU](https://www.thegioiic.com/san-pham/ic-vi-dieu-khien) và có [đúng MCP1700T-3302E/MB](https://www.thegioiic.com/mcp1700t-3302e-mb-ic-on-ap-3-3v-250ma-sot-89). Chưa xác minh listing đúng MCP1700 /MB tại IC Đây Rồi, SPX3819 đúng hậu tố tại Thế Giới IC hoặc website chính thức của Điện tử Thúy Nga. [Datasheet STM32F103x8/xB](https://www.st.com/resource/en/datasheet/stm32f103c8.pdf)

### Tài liệu tham chiếu

- [Sheet nguồn và UART công ty, trang 1–2](<D:/Download/Power_COMM_PCBA/Power_COMM_PCBA/Power_COMM_PCBA.pdf>) và [BOM sản xuất](<D:/Download/Power_COMM_PCBA/Power_COMM_PCBA/New folder/Sent to Production/BOM.xlsx>). Đầu reader là J3 trong PDF, J1 trong bản KiCad của công ty. Footprint chuẩn KiCad dùng hai pad cùng số MP tương ứng với pad 16/17 của footprint Altium.
- [Bo cân hiện tại dùng J5](../outputs/usb_c_j5/pcb_RFID_scale/pcb_RFID_scale.kicad_sch), [giả thiết điện trở cầu](02_calculations.md) và [nguồn gốc ngân sách dòng MCU/OLED](03a_power_selection.md).
- [Datasheet HX711, bảng Electrical Characteristics](https://datasheet.lcsc.com/lcsc/Avia-Semicon-Xiamen-HX711_C43656.pdf), [MCP1700](https://www.microchip.com/en-us/product/mcp1700), [đầu nối Molex](https://www.molex.com/en-us/products/part-detail/532611571) và [USB-IF, mục 4.6.2.1](https://www.usb.org/sites/default/files/USB%20Type%20C%20Functional%20Test%20Specification%202021%2005%2020.pdf).
