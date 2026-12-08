"""CubeIDE External Tool: build Debug, then flash and verify over USB-C."""
import argparse
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import hashlib
from update_usb import update, validate

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--build-only',action='store_true')
    args=parser.parse_args()
    project=Path(__file__).resolve().parent.parent
    configured=os.environ.get('STM32CUBEIDE_EXE')
    candidates=[Path(configured)] if configured else sorted(
        Path('C:/ST').glob('STM32CubeIDE_*/STM32CubeIDE/stm32cubeidec.exe'),
        key=lambda p:p.stat().st_mtime,reverse=True)
    ide=next((p for p in candidates if p.is_file()),None)
    if ide is None:
        raise RuntimeError('Set STM32CUBEIDE_EXE to the installed stm32cubeidec.exe.')
    project_id=hashlib.sha256(str(project).encode('utf-8')).hexdigest()[:12]
    workspace=Path(tempfile.gettempdir())/('rfid-usb-build-'+project_id)
    firmware=project/'Debug/can_da2.bin'
    if not ide.is_file():
        raise RuntimeError('STM32CubeIDE not found: '+str(ide))
    print('=== RFID Scale: BUILD + USB-C FLASH ===',flush=True)
    print('Save source changes before launch. Disconnect Nextwaves before flashing.',flush=True)
    print('Building can_da2/Debug...',flush=True)
    # Remove the generated output so a failed build can never flash an older BIN.
    firmware.unlink(missing_ok=True)
    command=[str(ide),'--launcher.suppressErrors','-nosplash','-application',
             'org.eclipse.cdt.managedbuilder.core.headlessbuild','-data',str(workspace),
             '-import',str(project),'-build','can_da2/Debug','-no-indexer']
    result=subprocess.run(command,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
                          cwd=project,creationflags=subprocess.CREATE_NO_WINDOW)
    output=result.stdout.decode('utf-8',errors='replace')
    (project/'USB_Update/last_build.log').write_text(output,encoding='utf-8')
    print('\n'.join(output.splitlines()[-22:]),flush=True)
    if (result.returncode or not firmware.is_file() or
        re.search(r'Build Finished\.\s*[1-9]\d* errors?',output) or
        re.search(r'(^|\n).*?(?:fatal error:|error:|make: \*\*\*)',output)):
        raise RuntimeError('BUILD FAILED. Nothing flashed. See USB_Update/last_build.log.')
    validate(firmware.read_bytes())
    print('Build OK: '+str(firmware),flush=True)
    if args.build_only:
        return
    update(firmware)
    print('USB update complete. Reconnect Nextwaves: NRN / 115200 / ANT3.',flush=True)

if __name__=='__main__':
    try:
        main()
    except Exception as exc:
        print('ERROR: '+str(exc),file=sys.stderr,flush=True)
        print('If COM is busy, Disconnect Nextwaves and run this External Tool again.',file=sys.stderr)
        sys.exit(1)
