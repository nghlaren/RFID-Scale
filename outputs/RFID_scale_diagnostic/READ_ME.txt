RFID scale diagnostic firmware — 2026-11-05

LEGACY TARGET: STM32F407VE. The current PCB and future firmware target
STM32F103C8T6. This project is retained as a diagnostic reference only;
it cannot be built/flashed for the F103 PCB without porting and validation.

SOURCE / SCOPE
Copy of the user-supplied RFID_scale_UART project. Original project was not edited.
Open EWARM/Project.eww (RFID_scale.ewp, STM32F407VE).
Only Core/Src/main.c and Core/Inc/scale_uart.h changed.
No firmware has been flashed. No physical accuracy improvement is yet demonstrated.

IMPORTANT OPERATION CHANGE
Startup now waits for explicit tare. Keep platform empty, then use the app tare
button (existing single-byte ASCII T command). Waiting/collecting data is invalid.
Tare completes only on a stable 2-second window. Do not tare with fruit on the pan.
An ordinary tare command is a user confirmation, not automatic empty detection.
The calibration factor 235.8 counts/g is retained for comparison, not revalidated.

CHANGES
- No display hold, no zero tracking, no near-zero clamp.
- Moving average 10 samples retained so comparisons isolate stability/zero changes.
- Stable is recalculated every new sample using a 2-second RAW gram window:
  peak-to-peak <=5g and least-squares slope <=0.5g/s. Experimental thresholds.
- Tare uses >=2 seconds, raw range <=6g and half-window trend <=1g.
- Tare completion does not automatically assert stable.
- ADC saturation returns status 2; timeout status 1; invalid values not eligible to save.
- JSON preserves existing application fields. New fw tag: diag1.
- Added adc_raw, zero_offset_counts (rounded down to integer by C cast),
  unfiltered_cg, display_cg (centigrams, divide by 100), sample_ms, tare_state.
  tare_state: 0 waiting for command, 1 collecting, 2 ready.
  Only use gram fields when valid=1. Before tare use adc_raw and sample_ms.
- sample_ms is acquisition time; ms is transmission time. Deduplicate sample IDs.
- Telemetry remains 10Hz: at 80SPS it does NOT log all ADC samples. Use 10SPS
  for this diagnostic baseline; analyzer reports skipped samples.
- Firmware does not configure RATE pin. Confirm RATE LOW electrically (10SPS).
- No temperature sensor or RFID status integration exists in this firmware;
  mark experimental RFID on/off periods separately.

PROVISIONAL TARGETS FOR FRUIT WEIGHING (NOT VERIFIED SPECIFICATIONS)
Design range 0–10kg; proposed UI increment 2g (5000 increments).
Firmware keeps fine-resolution diagnostic values; application rounding not changed.
Initial target center-load error <=5g, settling 2–3s, detect a 5g addition/removal.
These require physical validation. If tests fail, fix causes before widening targets.
Four nominal 5kg elements do not guarantee a 20kg usable platform or corner safety:
pan dead load, unequal distribution and local overload must be considered.
Load-cell model, sensitivity, creep/temp data and wiring remain unknown.

MEASUREMENT PROCEDURE
1. Verify module supply voltage and logic levels from its wiring/specification.
   Identify whether USB-UART supplies 5V or its limited 3.3V regulator output.
2. Close other COM clients. Install pyserial in your Python environment.
   python capture_serial.py COM8 cold_start.jsonl
   COM8 is an example only. Record raw for 30 minutes from power-on.
3. Empty stable platform: python capture_serial.py COM8 empty.jsonl --tare-empty
   Capture 15–30 min with no further tare. No temperature/RFID state is invented.
4. Repeat with laptop charger disconnected/connected, RFID off/on,
   changing one factor at a time. Never tie independent supply outputs together.
5. With traceable/known reference masses, test 0, 0.5, 1, 2, 5, 10kg center loads
   only after confirming mechanical capacity. Repeat ascending/descending cycles.
   Do not place 10kg at a corner with a 5kg element below it.
6. Use a modest known load for center/corner comparison, respecting per-element load.
7. Repeat placing/removing one mass 10 times; add/remove 5g and add it slowly.
8. Hold load 15min, remove, record zero at 10s, 60s and 5min.
9. node analyze_log.cjs empty.jsonl
   Analyze constant-load segments separately. Keep exact measurement times equal.

BEFORE/AFTER TABLE (all physical measurements pending)
raw and filtered SD / peak-to-peak; difference of first/last full-minute means;
center and corner error; SD of 10 settled placement means; zero return;
time to enter and remain inside agreed tolerance; 5g step detection.
For offline filter comparisons use the same raw capture. Whole-run SD includes drift.
Do not infer improved hardware accuracy from a smoother display or successful build.

VERIFICATION
Host C regression tests: outputs/test_diagnostic.cjs extracts actual filter/tare code.
Tests cover static noise, 6g step, 1g/s drift, sample gap, ~77Hz, tick wrap,
stable tare, moving tare rejection and baseline preservation.
IAR project source references checked. Native IAR/ARM build not yet performed.
Python serial capture requires pyserial and has not been exercised on a COM device.

SOURCES
AVIA HX711 datasheet: https://e2e.ti.com/cfs-file/__key/communityserver-discussions-components-files/73/HX711.pdf
ADI bridge/supply design: https://www.analog.com/en/resources/app-notes/an-2506.html
