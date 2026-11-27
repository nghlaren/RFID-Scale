# Phân chân U3 cho bo cân RFID

MCU đã chọn là STM32F103C8T6, LQFP48 7 × 7 mm, bước 0,5 mm. Symbol KiCad `MCU_ST_STM32F1:STM32F103C8Tx`. Bảng đánh số theo mặt trên của IC, đối chiếu hình 8 và bảng chân của ST. Tên net là đề xuất để vẽ. Dấu — là chân dự phòng có thể đánh no-connect sau khi rà soát. [Datasheet ST, hình 8](https://www.st.com/resource/en/datasheet/stm32f103c8.pdf)

| Chân U3 | Chức năng | Net | Đấu nối |
|---:|---|---|---|
| 1 | VBAT | +3V3 | Nối VDD khi bo dùng nguồn USB và không lắp pin RTC. |
| 2 | PC13 | — | Dự phòng. |
| 3 | PC14 / OSC32_IN | — | Dự phòng, không dùng thạch anh LSE. |
| 4 | PC15 / OSC32_OUT | — | Dự phòng. |
| 5 | PD0 / OSC_IN | HSE_IN | Thạch anh 8 MHz, đầu vào bộ dao động. |
| 6 | PD1 / OSC_OUT | HSE_OUT | Đầu còn lại của thạch anh 8 MHz. |
| 7 | NRST | NRST | Nút reset và đầu SWD J2.5. |
| 8 | VSSA | GND | Mass analog. |
| 9 | VDDA | +3V3 analog | Cấp VDDA từ rail 3,3 V, đặt tụ bypass sát chân. |
| 10 | PA0 | CC1_ADC | ADC1_IN0 từ mạch cảm nhận CC1. |
| 11 | PA1 | CC2_ADC | ADC1_IN1 từ mạch cảm nhận CC2. |
| 12 | PA2 | RFID_TX_MCU | USART2_TX → Molex chân 7 UART_RXD. |
| 13 | PA3 | RFID_RX_MCU | USART2_RX ← Molex chân 6 UART_TXD. |
| 14 | PA4 | — | Dự phòng. |
| 15 | PA5 | — | Dự phòng. |
| 16 | PA6 | — | Dự phòng. |
| 17 | PA7 | — | Dự phòng. |
| 18 | PB0 | HX_SCK | GPIO output → HX711 chân 11 PD_SCK, giữ thấp khi nghỉ. |
| 19 | PB1 | HX_DOUT | GPIO input ← HX711 chân 12 DOUT. |
| 20 | PB2 / BOOT1 | BOOT1 | Giữ kéo xuống như bo cân cũ. BOOT0 thấp để khởi động Flash. |
| 21 | PB10 | — | Dự phòng. |
| 22 | PB11 | — | Dự phòng. |
| 23 | VSS_1 | GND | Mass digital. |
| 24 | VDD_1 | +3V3 | Từ U1. |
| 25 | PB12 | BTN_TARE | GPIO input từ nút tare đang có. |
| 26 | PB13 | RF_EN_N | Cực máng hở. Kéo thấp để bật, nhả để Q4 kéo EN xuống tắt khi 3V3 đã lên. |
| 27 | PB14 | — | Dự phòng. |
| 28 | PB15 | — | Dự phòng. |
| 29 | PA8 | — | Dự phòng. |
| 30 | PA9 | Dự phòng | Để trống trên PCB. |
| 31 | PA10 | — | Dự phòng. |
| 32 | PA11 | USB_DM | USB D−, qua ESD tới J5 A7/B7. |
| 33 | PA12 | USB_DP | USB D+, qua ESD tới J5 A6/B6. Pull-up ngoài 1,5 kΩ lên 3,3 V cho full-speed device. |
| 34 | PA13 | SWDIO | SWD J2.2. |
| 35 | VSS_2 | GND | Mass digital. |
| 36 | VDD_2 | +3V3 | Từ U1. |
| 37 | PA14 | SWCLK | SWD J2.4. |
| 38 | PA15 | — | Dự phòng, chân JTAG khi reset. |
| 39 | PB3 | SWO | Trace tùy chọn, nối J2.6 để giữ đầu debug của bo cân. |
| 40 | PB4 | — | Dự phòng, chân JTAG khi reset. |
| 41 | PB5 | — | Dự phòng. |
| 42 | PB6 | OLED_SCL | I2C1_SCL open-drain, pull-up lên 3,3 V. |
| 43 | PB7 | OLED_SDA | I2C1_SDA open-drain, pull-up lên 3,3 V. |
| 44 | BOOT0 | BOOT0 | Kéo xuống để chạy Flash. Giữ jumper lên 3,3 V nếu muốn chọn bootloader. |
| 45 | PB8 | TAG_LED_N | GPIO cực máng hở. Kéo thấp để sáng D2 khi nhận EPC hợp lệ, nhả để tắt. |
| 46 | PB9 | — | Dự phòng. |
| 47 | VSS_3 | GND | Mass digital. |
| 48 | VDD_3 | +3V3 | Từ U1. |

## Ghi chú khi chuyển từ F407

- Đầu SWD J2 hiện có dùng J2.1 làm VTref 3,3 V, J2.2 SWDIO, J2.3 GND, J2.4 SWCLK, J2.5 NRST, J2.6 SWO. Giữ số chân phía J2.
- Nối đủ ba cặp VDD/VSS. Đặt 100 nF sát mỗi VDD và tụ tổng gần MCU. VDDA/VSSA có tụ bypass riêng theo sơ đồ nguồn của ST. Bỏ các tụ VCAP của F407 khi chuyển sang F103C8T6. Dùng footprint LQFP48 và kiểm tra hướng pin 1.
- HSE 8 MHz × 9 tạo 72 MHz, USB dùng 72/1,5 = 48 MHz. Chọn tụ tải thạch anh theo CL và điện dung ký sinh của layout mới. USB FS của F103 cần cấu hình ngoại vi và packet memory đúng họ F1.
- Hai đường CC đi qua mạch cảm nhận, giữ Rd đúng yêu cầu Type-C. Không đưa VBUS vào rail 3,3 V.
- J6 phía bo cân: chân 2 → EN module qua cáp đảo, 6 → PA3/RX, 7 ← PA2/TX, 12/13 cấp +5V, 14/15 và MP nối GND. VCC vẫn có điện khi EN thấp.
