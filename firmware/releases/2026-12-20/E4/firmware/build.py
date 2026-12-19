"""Reproducible GCC build of the app-compatible F103 firmware. Does NOT flash."""
from pathlib import Path
import os, subprocess, sys, glob, json, hashlib
root=Path(__file__).resolve().parent
tool=os.environ.get('ARM_GCC_BIN')
if not tool:
    candidates=glob.glob('C:/ST/STM32CubeIDE*/STM32CubeIDE/plugins/*gnu-tools*/tools/bin/arm-none-eabi-gcc.exe')
    if not candidates: raise SystemExit('Set ARM_GCC_BIN to the GNU Arm bin directory.')
    tool=str(Path(candidates[0]).parent)
exe='.exe' if os.name=='nt' else ''
def run(name,args):
    result=subprocess.run([str(Path(tool)/(name+exe)),*args],cwd=root,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    if result.stdout: print(result.stdout,end='')
    if result.returncode: raise SystemExit(result.returncode)
    return result.stdout
out=root/'build';out.mkdir(exist_ok=True)
inc=['Core/Inc','Drivers/STM32_USB_Device_Library/Core/Inc','Drivers/STM32_USB_Device_Library/Class/CDC/Inc','Drivers/STM32F1xx_HAL_Driver/Inc','Drivers/STM32F1xx_HAL_Driver/Inc/Legacy','Drivers/CMSIS/Device/ST/STM32F1xx/Include','Drivers/CMSIS/Include']
flags=['-mcpu=cortex-m3','-mthumb','-mfloat-abi=soft','-Os','-g','-ffunction-sections','-fdata-sections','-DUSE_HAL_DRIVER','-DSTM32F103xB','--specs=nano.specs',*['-I'+v for v in inc]]
hal=['stm32f1xx_hal','stm32f1xx_hal_cortex','stm32f1xx_hal_dma','stm32f1xx_hal_exti','stm32f1xx_hal_flash','stm32f1xx_hal_flash_ex','stm32f1xx_hal_gpio','stm32f1xx_hal_i2c','stm32f1xx_hal_pcd','stm32f1xx_hal_pcd_ex','stm32f1xx_hal_pwr','stm32f1xx_hal_rcc','stm32f1xx_hal_rcc_ex','stm32f1xx_hal_uart','stm32f1xx_ll_usb']
sources=list((root/'Core/Src').glob('*.c'))+list((root/'Core/Startup').glob('*.s'))
sources += [root/'Drivers/STM32F1xx_HAL_Driver/Src'/(v+'.c') for v in hal]
sources += list((root/'Drivers/STM32_USB_Device_Library/Core/Src').glob('*.c'))+list((root/'Drivers/STM32_USB_Device_Library/Class/CDC/Src').glob('*.c'))
objects=[]
for source in sources:
    obj='build/'+source.stem+'.o';objects.append(obj)
    run('arm-none-eabi-gcc',[*flags,*(['-std=gnu11','-Wall','-Werror'] if source.suffix=='.c' and source.parent==root/'Core/Src' else []),'-c',str(source.relative_to(root)),'-o',obj])
run('arm-none-eabi-gcc',[*flags,*objects,'-TSTM32F103C8TX_FLASH.ld','--specs=nosys.specs','-Wl,--gc-sections','-Wl,-Map=build/rfid-f103-app.map','-static','-Wl,--start-group','-lc','-lm','-Wl,--end-group','-o','build/rfid-f103-app.elf'])
run('arm-none-eabi-objcopy',['-O','binary','build/rfid-f103-app.elf','build/rfid-f103-app.bin'])
size=run('arm-none-eabi-size',['build/rfid-f103-app.elf']).splitlines()[-1].split()
image=out/'rfid-f103-app.bin'
if image.stat().st_size>54*1024: raise SystemExit('Firmware exceeds the 54 KiB application region.')
(out/'build-info.json').write_text(json.dumps({'text':int(size[0]),'data':int(size[1]),'bss':int(size[2]),'flash_limit_bytes':54*1024},indent=2)+'\n',encoding='utf-8')
manifest=json.loads((root/'manifest-template.json').read_text(encoding='utf-8'))
manifest.update(firmware=r'firmware\build\rfid-f103-app.bin',bytes=image.stat().st_size,
                sha256=hashlib.sha256(image.read_bytes()).hexdigest(),
                build=json.loads((out/'build-info.json').read_text(encoding='utf-8')),
                hardware_tested=False)
(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
print('BUILD OK. No device was flashed.')

