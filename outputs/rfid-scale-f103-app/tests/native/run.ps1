$ErrorActionPreference='Stop'
$appRoot=Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Push-Location $appRoot
try {
 $sources=@('calibration','calib_store','scale','scale_buttons') | ForEach-Object {"firmware/Core/Src/$_.c"}
 & gcc -std=c11 -Wall -Wextra -Werror -static -Itests/native -Ifirmware/Core/Inc tests/native/calibration_test.c @sources -lm -o firmware/build/calibration-test.exe
 if($LASTEXITCODE -ne 0){throw 'Native compile failed'}
 & ./firmware/build/calibration-test.exe
 if($LASTEXITCODE -ne 0){throw 'Native calibration tests failed'}
 & gcc -std=c11 -Wall -Wextra -Werror -static -Itests/native -Ifirmware/Core/Inc tests/native/tag_led_test.c firmware/Core/Src/tag_led.c -o firmware/build/tag-led-test.exe
 if($LASTEXITCODE -ne 0){throw 'LED compile failed'}
 & ./firmware/build/tag-led-test.exe
 if($LASTEXITCODE -ne 0){throw 'LED tests failed'}
 & gcc -std=c11 -Wall -Wextra -Werror -static -Ifirmware/Core/Inc tests/native/oled_test.c firmware/Core/Src/fonts.c -lm -o firmware/build/oled-test.exe
 if($LASTEXITCODE -ne 0){throw 'OLED compile failed'}
 & ./firmware/build/oled-test.exe
 if($LASTEXITCODE -ne 0){throw 'OLED tests failed'}
} finally {Pop-Location}
