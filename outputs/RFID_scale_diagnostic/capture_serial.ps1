param(
    [string]$Port = 'COM9',
    [string]$OutputFile = '.\empty_warm_20min_01.jsonl',
    [switch]$TareEmpty,
    [int]$Minutes = 20
)
$ErrorActionPreference = 'Stop'
$serialPort = $null
$writer = $null
$stream = $null
try {
    if ($Minutes -le 0) { throw 'Minutes must be positive.' }
    $fullPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputFile)
    $stream = [System.IO.File]::Open($fullPath, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::Read)
    $writer = [System.IO.StreamWriter]::new($stream, [System.Text.UTF8Encoding]::new($false))
    $writer.AutoFlush = $true
    $serialPort = [System.IO.Ports.SerialPort]::new($Port, 115200, [System.IO.Ports.Parity]::None, 8, [System.IO.Ports.StopBits]::One)
    $serialPort.Handshake = [System.IO.Ports.Handshake]::None
    $serialPort.DtrEnable = $false
    $serialPort.RtsEnable = $false
    $serialPort.ReadTimeout = 1000
    $serialPort.WriteTimeout = 1000
    $serialPort.Open()
    if ($TareEmpty) { $serialPort.Write('T') }
    Write-Host "Recording $Port for $Minutes minutes. Ctrl+C to stop early."
    Write-Host "File: $fullPath"
    $timer = [System.Diagnostics.Stopwatch]::StartNew()
    $count = 0
    while ($timer.Elapsed.TotalMinutes -lt $Minutes) {
        try { $line = $serialPort.ReadLine() }
        catch [System.TimeoutException] { continue }
        $writer.WriteLine($line.TrimEnd("`r"))
        $count++
        if ($count -le 3 -or $count % 100 -eq 0) { Write-Host $line }
    }
    Write-Host "Finished: $count lines saved."
}
finally {
    if ($serialPort) { $serialPort.Dispose() }
    if ($writer) { $writer.Dispose() }
    elseif ($stream) { $stream.Dispose() }
}
