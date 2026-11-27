"""pip install pyserial; python capture_serial.py COM8 measurement.jsonl
Close the browser/app COM connection first. Send T only after empty confirmation.
Ctrl+C ends capture. All UART lines are retained; repeated sample IDs are not new ADC samples.
"""
import argparse
import time
import serial

p = argparse.ArgumentParser()
p.add_argument('port')
p.add_argument('output')
p.add_argument('--tare-empty', action='store_true', help='Confirm empty platform and send T')
a = p.parse_args()
with serial.Serial(a.port, 115200, timeout=1) as port, open(a.output, 'x', encoding='utf-8') as out:
    if a.tare_empty:
        port.write(b'T')
    print('Recording. Ctrl+C to stop. No automatic tare during recording.')
    try:
        while True:
            line = port.readline().decode('ascii', errors='replace')
            if line:
                out.write(line)
                out.flush()
    except KeyboardInterrupt:
        pass
