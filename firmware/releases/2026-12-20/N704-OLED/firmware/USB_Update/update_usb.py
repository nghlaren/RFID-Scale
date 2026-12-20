"""RFID Scale STM32F103C8 USB updater.

Close/Disconnect Nextwaves before updating. No ST-Link is used by this tool.
Usage: python update_usb.py firmware.bin [--port COM9]
With no filename, a file picker opens. Use ONLY an application built for
Flash 0x08002000, maximum 54 KiB (last 2 KiB reserved for calibration). Never select bootloader_and_app.bin.
Recovery: hold SW2/TARE, press/release SW1/RESET, then release TARE;
run this tool again. The updater also works if the board is already in DFU.
Dependencies: python -m pip install pyserial pyusb libusb-package
"""
import argparse
import hashlib
import struct
import sys
import time
from pathlib import Path

import serial
from serial.tools import list_ports
import usb.core
import usb.util
import libusb_package

VID, PID = 0x1209, 0xDB42
BASE, LIMIT, BLOCK = 0x08002000, 54 * 1024, 1024

def find_dfu():
    devices = list(libusb_package.find(find_all=True, idVendor=VID, idProduct=PID))
    if len(devices) > 1:
        raise RuntimeError('More than one DFU board connected; leave only the intended board connected.')
    return devices[0] if devices else None

def find_port(name=None):
    ports = [p for p in list_ports.comports() if p.vid == 0x0483 and p.pid == 0x5740]
    if name:
        ports = [p for p in ports if p.device.lower() == name.lower()]
    if len(ports) != 1:
        raise RuntimeError('Cannot select the RFID Scale COM port. Connect the board or specify --port COM9.')
    return ports[0].device

def enter_dfu(port=None):
    dev = find_dfu()
    if dev is not None:
        return dev
    port = find_port(port)
    print(f'Entering USB bootloader from {port}...', flush=True)
    with serial.Serial(port, 115200, timeout=0.2, write_timeout=1) as com:
        com.dtr = True
        com.baudrate = 1200
        time.sleep(0.1)
        com.dtr = False
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        dev = find_dfu()
        if dev is not None:
            return dev
        time.sleep(0.25)
    raise RuntimeError('DFU did not appear. Hold TARE while pressing RESET, then retry.')

def request(dev, command, value=0, data=b'', read=False):
    return dev.ctrl_transfer(0xA1 if read else 0x21, command, value, 0, data, timeout=5000)

def prepare(dev):
    cfg = dev.get_active_configuration()
    intf = cfg[(0, 0)]
    if (intf.bInterfaceClass, intf.bInterfaceSubClass, intf.bInterfaceProtocol) != (0xFE, 1, 2):
        raise RuntimeError('Selected device is not in DFU mode.')
    usb.util.claim_interface(dev, 0)
    s = request(dev, 3, data=6, read=True)
    if s[4] == 10:
        request(dev, 4)
    request(dev, 6)

def wait_state(dev, desired):
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        s = bytes(request(dev, 3, data=6, read=True))
        if s[0]:
            raise RuntimeError(f'DFU error {s[0]}, state {s[4]}')
        if s[4] == desired:
            return
        delay = int.from_bytes(s[1:4], 'little') / 1000
        time.sleep(max(0.005, min(delay, 1)))
    raise RuntimeError(f'Timed out waiting for DFU state {desired}')

def wait_app():
    deadline = time.monotonic() + 20
    while time.monotonic() < deadline:
        ports = [p for p in list_ports.comports() if p.vid == 0x0483 and p.pid == 0x5740]
        if len(ports) == 1:
            time.sleep(0.5)
            return ports[0].device
        time.sleep(0.25)
    raise RuntimeError('Application COM port did not return. Retry using TARE + RESET recovery.')

def validate(data):
    if not 0x10C <= len(data) <= LIMIT:
        raise ValueError(f'Application size must be between 268 and {LIMIT} bytes.')
    sp, entry = struct.unpack_from('<II', data)
    if not (0x20000000 < sp <= 0x20005000 and sp % 8 == 0):
        raise ValueError('Invalid initial stack pointer for STM32F103C8.')
    if not (entry & 1 and BASE <= (entry & ~1) < BASE + len(data)):
        raise ValueError('This is not an application linked at 0x08002000. Do not flash an old 0x08000000 image.')
    # Check all nonzero exception handlers, which distinguishes the old image
    # even if its reset vector happens to fall within the relocated address range.
    # F103 medium-density vectors end at USBWakeUp; 0x108 is BootRAM,
    # an instruction constant rather than an exception handler address.
    for vector in struct.unpack_from('<66I', data)[1:]:
        if vector == 0:
            continue
        if not (vector & 1 and BASE <= (vector & ~1) < BASE + len(data)):
            raise ValueError('Vector table contains an address outside the relocated application.')

def update(filename, port=None):
    data = Path(filename).read_bytes()
    validate(data)
    if len(data) % 2:
        data += b'\xff'
    print(f'Firmware: {filename}\nBytes: {len(data)}\nSHA256: {hashlib.sha256(data).hexdigest()}', flush=True)
    dev = enter_dfu(port)
    prepare(dev)
    print('Writing application over USB-C...', flush=True)
    for offset in range(0, len(data), BLOCK):
        request(dev, 1, offset // BLOCK, data[offset:offset+BLOCK])
        wait_state(dev, 5)
    request(dev, 1, (len(data) + BLOCK - 1) // BLOCK)
    # First status triggers manifestation; this bootloader then resets itself.
    request(dev, 3, data=6, read=True)
    usb.util.dispose_resources(dev)
    port = wait_app()
    print(f'Application returned on {port}. Reading Flash back over USB...', flush=True)
    dev = enter_dfu(port)
    prepare(dev)
    readback = bytearray()
    for offset in range(0, len(data), BLOCK):
        readback.extend(request(dev, 2, offset // BLOCK, min(BLOCK, len(data)-offset), read=True))
    if bytes(readback) != data:
        raise RuntimeError('Readback verification FAILED. Board left in DFU; retry the update.')
    request(dev, 6)
    request(dev, 0)
    usb.util.dispose_resources(dev)
    port = wait_app()
    print(f'SUCCESS: all {len(data)} bytes verified over USB. Board ready on {port}.', flush=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('firmware', nargs='?')
    parser.add_argument('--port')
    parser.add_argument('--enter-only', action='store_true', help='Enter DFU without writing firmware')
    args=parser.parse_args()
    if args.enter_only:
        dev=enter_dfu(args.port)
        print(f'DFU ready: {dev.idVendor:04X}:{dev.idProduct:04X}')
        return
    if not args.firmware:
        import tkinter as tk
        from tkinter.filedialog import askopenfilename
        root=tk.Tk(); root.withdraw()
        args.firmware=askopenfilename(title='Select RFID Scale application built at 0x08002000', filetypes=[('Application firmware','*.bin')], initialdir=str(Path(__file__).parent))
        root.destroy()
        if not args.firmware:
            return
    update(args.firmware, args.port)

if __name__=='__main__':
    try:
        main()
    except Exception as exc:
        print(f'ERROR: {exc}', file=sys.stderr)
        sys.exit(1)
