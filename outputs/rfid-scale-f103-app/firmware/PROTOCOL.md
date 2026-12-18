# USB app protocol v1

USB CDC SET_LINE_CODING baud 115201 selects app framing. This is a control
selector only: USART2 remains 115200 8N1. Baud 115200 retains the existing raw
Nation bridge. 1200 baud + DTR falling edge retains DFU boot entry.

Envelope: `5A 00 01 0F MID LEN_H LEN_L PAYLOAD CRC_H CRC_L`.
CRC16-XMODEM over all bytes after 5A and before CRC. Maximum host payload 64.

| Direction | MID | Payload |
|---|---|---|
| MCU → app | 01 | UTF-8 JSON, protocol=1, weight_g/raw/stable/valid/tare_done/status/sample/ms/tare_supported/tare_seq/cal_supported/cal_state/cal_revision/pp_dg/lock_ds/fs_hz |
| Bidirectional | 10 | Opaque Nation NRN stream bytes; may split a Nation frame |
| app → MCU | 02 | Empty; request tare, acknowledged by new tare_seq |
| app → MCU | 03 | Calibration: opcode:u8, reference_dg:u32LE, request_id:u32LE |
| MCU → app | 03 | Calibration JSON status and latest command acknowledgement |

NRN gets a second decoder after unwrapping. This lets weight packets be sent
between arbitrary UART chunks without corrupting RFID CRC. Telemetry queued
every 200 ms has priority over the next UART-to-USB chunk. A sample counter
advances only when HX711 actually produces a sample. Samples older than 500 ms
are invalid; transmitting old values periodically cannot make them fresh.

RX queue is bounded at 512 bytes with full-packet backpressure. Nation host
payload storage remains alive through UART DMA. Only one command is processed
while DMA is busy. CRC-invalid host commands cannot trigger tare/inventory.
Scale_RequestTare clears the averaging window. The physical PB12 TARE button
is debounced 40 ms and requests tare only on release. Remote tare also waits
for button release. TARE is blocked during calibration and never writes Flash.

## Calibration

Additional scale fields: `cal_supported=1`, `cal_state`, `cal_revision`.
During calibration `valid=0` and `stable=0`; a fresh `weight_g` may still be shown
for comparison, never booked. Grams have one decimal place. The host resets its
weigh cycle after `cal_revision` changes. Calibration status is queued after scale
telemetry and before the next Nation chunk.

Host payload length is 9 bytes. `request_id` is nonzero; the latest ID is
idempotent. Host increments the last received ID, allows one pending command,
waits 3.5 seconds for matching `request` and never automatically retries.
Reference is in decigrams, 1000–100000 (100–10000 g), used by BEGIN/SET_MASS.

| Opcode | Name | Effect |
| --- | --- | --- |
| 1 | BEGIN | Begin with supplied reference; reject if busy/taring/button held |
| 2 | CONFIRM | Capture zero in state 1, capture load in state 3 |
| 3 | SAVE | In state 5, persist, verify, then apply candidate factor |
| 4 | CANCEL | Discard candidate; retain applied factor |
| 5 | SET_MASS | Change reference while in state 1 |

Status JSON: `state`, `error`, `saved`, `reference_dg`, `factor_milli`,
`candidate_milli`, `progress`, `revision`, `request`, `result`, `buttons`.
Factors are signed count/g multiplied by 1000. `progress` is capped at 32;
sampling also requires at least 2500 ms. `saved` indicates a valid saved factor,
not completion of the current session. `revision` increments after successful
SAVE and resets at reboot. `request/result` acknowledge the latest host command;
`error` describes the calibration state. `buttons=0` means one TARE button;
it describes the build configuration, not the instantaneous electrical state.

States: 0 IDLE, 1 ZERO_READY, 2 ZERO_SAMPLE, 3 LOAD_READY, 4 LOAD_SAMPLE,
5 REVIEW, 6 SAVED (3 seconds), 7 ERROR. Busy states are 1–5.

Errors/results: 0 OK, 1 BAD_STATE, 2 BAD_MASS, 3 BUSY, 4 UNSTABLE (reserved),
5 FLASH_ERROR, 6 TIMEOUT, 7 BAD_SPAN, 8 ADC_ERROR.

Only USB commands change calibration steps or save the factor. PB12 is a
release-only tare input. Discard presses overlapping calibration. NRST
remains reset and bootloader recovery is unchanged.

## Reader settings and tag indication

The web client uses category 2 commands inside MID 16. STOP (FF) precedes
reconfiguration. GET power (02) returns four port/value pairs, GET baseband
(0C) returns speed, Q, session and target. SET power (01) uses four port/value
pairs plus FF 00 for volatile settings. SET baseband (0B) uses parameter IDs
01 through 04. The app verifies values before restarting inventory (10).
The 15 dBm cap applies to the scale app. The raw 115200 USB bridge remains
transparent for external software.

D2 on PB8 is active low. Only valid CRC-checked NRN category 2 notifications
with MID 00 and a valid EPC length and antenna trigger a pulse. The UART
monitor observes data without changing the stream in either USB mode.

Calibration pages: 0x0800F800 and 0x0800FC00, 1 KiB each. A 36-byte record holds
magic/version/sequence, factor/reference/zero/span, CRC32 and final commit marker.
Write the alternate page; retain the old page; verify before applying.
Startup loads factor, then takes a new tare. Default factor is -243.08 only if
no valid saved record exists. Use the accompanying updater; mass erase or older
56 KiB firmware can overwrite the reserved region.

Source base: user's can_da2_project_clean/can_da2, USB update revision 08/12/2026.
Only the copy inside this app was changed. Tests with mock USB are not a
substitute for DMA scheduling, sustained RFID traffic, real DTR and board tests.

## Optional MID 01 calibration diagnostics

- `pp_dg` is the peak-to-peak spread over the last eight HX711 samples, rounded to tenths of a gram. A value of −1 marks an incomplete window or tare.
- `lock_ds` is the most recent completed settling duration in tenths of a second. Zero means no measured transition since boot. It remains unchanged until the next completed transition.
- `fs_hz` counts HX711 samples per firmware interval of approximately one second. Zero means the first interval is incomplete.
- Diagnostics remain available during calibration even when valid is 0. Ignore stale or stalled samples and nonzero status. Do not infer these metrics from downsampled USB weights. Older firmware can omit all three fields.
