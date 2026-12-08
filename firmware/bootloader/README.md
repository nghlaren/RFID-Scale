# USB DFU bootloader cho RFID Scale

Dựa trên [devanlai/dapboot](https://github.com/devanlai/dapboot), commit `8a1f099f6e43ce292eee3a326bd810b7e55f198f`. Thư viện [devanlai/libopencm3](https://github.com/devanlai/libopencm3) là submodule tại commit `2c89ba385cb9a9ccedfaa26d05da1680ec5de22a`.

## Cấu hình riêng cho board

- Target `STM32F103`, HSE 8 MHz, clock hệ thống 72 MHz.
- Giới hạn Flash đúng 64 KiB; bootloader bắt đầu `0x08000000`, ứng dụng `0x08002000`.
- SW2/TARE: PB12, active-low. D2: PB8, open-drain.
- Giữ PB13 cao để tắt Nation qua Q4 khi nạp.
- Bật clock BKP/PWR trước khi đọc magic yêu cầu DFU.
- Kiểm tra stack trong SRAM 20 KiB, reset vector thuộc vùng ứng dụng và có bit Thumb.
- Product string `RFID Scale USB Bootloader`; VID:PID `1209:DB42` của dapboot.

Thay đổi nằm trong `dapboot/src/stm32f103/generic/config.h`, `target_stm32f103.c`, `backup.c` và `dapboot/src/dapboot.c`. Mã nguồn và giấy phép gốc được giữ trong [dapboot](dapboot/).

## Build

Cần GNU Arm Embedded toolchain, GNU Make, Python và shell hỗ trợ Makefile. Đưa `arm-none-eabi-gcc` cùng các công cụ trong bộ vào PATH; trên Windows có thể dùng Git Bash cùng GNU Make.

Từ gốc repo:

```sh
git submodule update --init --recursive
cd firmware/bootloader/dapboot/src
make TARGET=STM32F103
```

Kết quả là `dapboot.bin` và `dapboot.elf`. Linker giới hạn bootloader trong 8 KiB. Mã upstream dùng hàm clock libopencm3 đã đánh dấu deprecated; build bootloader có cảnh báo này, ứng dụng CubeIDE không có cảnh báo.

Ảnh đã dùng trên board: [`../releases/2026-12-08/bootloader.bin`](../releases/2026-12-08/bootloader.bin). Source và submodule được cung cấp để build lại hoặc thay thư viện. Xem [LICENSE](dapboot/LICENSE) cùng giấy phép trong `dapboot/libopencm3`.
