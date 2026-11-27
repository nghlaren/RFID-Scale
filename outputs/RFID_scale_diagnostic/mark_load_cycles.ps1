param(
    [string]$LogFile = '.\zero_cycles_01.jsonl',
    [string]$EventFile = '.\zero_cycles_01_events.jsonl'
)
$ErrorActionPreference = 'Stop'
$stream = $null
$writer = $null
function Read-LatestSample {
    $lines = @(Get-Content -LiteralPath $LogFile -Tail 20)
    for ($i=$lines.Count-1; $i -ge 0; $i--) {
        try { $row = $lines[$i] | ConvertFrom-Json -ErrorAction Stop }
        catch { continue }
        if ($null -ne $row.sample_ms -and $null -ne $row.sample) { return $row }
    }
    throw 'No complete sample in log. Check capture window.'
}
function Save-Event([string]$Action, [int]$Cycle) {
    $hostTime = [DateTimeOffset]::Now.ToString('o')
    $row = Read-LatestSample
    $event = [ordered]@{
        event=$Action; cycle=$Cycle; host_time=$hostTime
        nearest_prior_sample_ms=$row.sample_ms; sample=$row.sample
        tare_seq=$row.tare_seq; valid=$row.valid; weight_g=$row.weight_g
    }
    $writer.WriteLine(($event | ConvertTo-Json -Compress))
    Write-Host "Saved $Action, cycle $Cycle, firmware ms=$($row.sample_ms)"
    if ($row.valid -ne 1) { Write-Warning 'Sample invalid: report this in the analysis.' }
}
try {
    $check = Read-LatestSample
    if ($check.valid -ne 1 -or $check.tare_done -ne 1) {
        throw 'Tare not complete / invalid measurement. Wait, then start this script again.'
    }
    Start-Sleep -Seconds 1
    $fresh = Read-LatestSample
    if ($fresh.sample -eq $check.sample) { throw 'Capture is not advancing. Start recording first.' }
    $fullPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($EventFile)
    $stream = [System.IO.File]::Open($fullPath,[System.IO.FileMode]::CreateNew,[System.IO.FileAccess]::Write,[System.IO.FileShare]::Read)
    $writer = [System.IO.StreamWriter]::new($stream,[System.Text.UTF8Encoding]::new($false))
    $writer.AutoFlush = $true
    Write-Host 'Keep platform empty. Record 60 seconds of baseline. Do NOT tare again.'
    Save-Event 'empty_baseline_start' 0
    Start-Sleep -Seconds 60
    for ($cycle=1; $cycle -le 5; $cycle++) {
        Write-Host "Cycle $cycle/5: gently PLACE the same object at the center, release your hand."
        $null = Read-Host 'Press Enter immediately AFTER placing'
        Save-Event 'placed' $cycle
        Write-Host 'Hold load unchanged for 30 seconds.'
        Start-Sleep -Seconds 30
        Write-Host "Cycle $cycle/5: gently REMOVE the object without pressing the platform."
        $null = Read-Host 'Press Enter immediately AFTER removing'
        Save-Event 'removed' $cycle
        Write-Host 'Keep empty for 60 seconds. Do not touch or tare.'
        Start-Sleep -Seconds 60
        Save-Event 'empty_recovery_end' $cycle
    }
    Save-Event 'test_complete' 5
    Write-Host 'DONE. Stop capture with Ctrl+C in the OTHER window. Keep both files.'
}
finally {
    if ($writer) { $writer.Dispose() }
    elseif ($stream) { $stream.Dispose() }
}
