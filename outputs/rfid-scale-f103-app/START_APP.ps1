$ErrorActionPreference = 'Stop'
$appRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$nodePath = if ($nodeCommand) { $nodeCommand.Source } else { Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe' }
if (-not (Test-Path -LiteralPath $nodePath)) {
  $runtimeNode = Get-ChildItem -Path 'C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime*\dependencies\node\bin\node.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($runtimeNode) { $nodePath = $runtimeNode.FullName }
}
if (-not (Test-Path -LiteralPath $nodePath)) { throw 'Can cai Node.js 20+ de chay server. Sau do chay lai file nay.' }
& $nodePath (Join-Path $appRoot 'start.mjs')
