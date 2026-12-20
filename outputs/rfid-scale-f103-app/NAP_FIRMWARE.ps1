$ErrorActionPreference = 'Stop'
$appRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$taskPython = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
if (-not (Test-Path -LiteralPath $taskPython -PathType Leaf)) {
    $runtime = Get-ChildItem -Path 'C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime*\dependencies\python\python.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
    $taskPython = if ($runtime) { $runtime.FullName } else { (Get-Command python -ErrorAction Stop).Source }
}
$env:PYTHONPATH = Join-Path $appRoot 'firmware\USB_Update\deps'
Write-Host 'Ngat USB-C trong app va Disconnect Nextwaves truoc khi nap.'
Write-Host 'Chi chon BIN link tai 0x08002000. Cong cu se kiem tra va verify.'
Add-Type -AssemblyName System.Windows.Forms
$picker = New-Object System.Windows.Forms.OpenFileDialog
$picker.Title = 'Chon firmware RFID F103 (.bin)'
$picker.Filter = 'Firmware (*.bin)|*.bin'
$latest = Join-Path $appRoot '..\..\firmware\releases\2026-12-20\N704-OLED\firmware\build'
$picker.InitialDirectory = if (Test-Path -LiteralPath $latest -PathType Container) {
    (Resolve-Path -LiteralPath $latest).Path
} else {
    Join-Path $appRoot 'firmware\build'
}
if ($picker.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
    $choice = [System.Windows.Forms.MessageBox]::Show("Nap firmware: $($picker.FileName)?`nGiu nguon USB-C trong suot qua trinh.", 'Xac nhan nap board', 'OKCancel', 'Warning')
    if ($choice -eq [System.Windows.Forms.DialogResult]::OK) {
        & $taskPython (Join-Path $appRoot 'firmware\USB_Update\update_usb.py') $picker.FileName
        if ($LASTEXITCODE -ne 0) { throw 'Nap chua thanh cong. Xem loi phia tren; co the phuc hoi bang TARE + RESET.' }
    }
}
