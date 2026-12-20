# From a clean checkout after setup-windows.ps1. Uses a local model only.
param(
  [ValidateSet('Rehearse','LiveRehearsal','Full','Develop','Overnight')][string]$Mode = 'Rehearse',
  [ValidatePattern('^[a-zA-Z0-9][a-zA-Z0-9_-]{0,30}$')][string]$RunId = ('night-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (!(Test-Path -LiteralPath 'node_modules\.bin\omega.cmd')) { throw 'Run .\setup-windows.ps1 first.' }
$dirty = & git.exe status --porcelain
if ($LASTEXITCODE -ne 0 -or $dirty) { throw 'Start from a clean Git checkout.' }
$originalPath = $env:Path
$originalOffline = $env:TIRION_OFFLINE
$originalSettings = $env:TIRION_SETTINGS_PATH
$originalHost = $env:OLLAMA_HOST
try {
  $flags = @()
  if ($Mode -notin @('Full','Overnight')) { $flags += '--rehearse' }
  if ($Mode -ne 'Rehearse') {
    $env:Path = "$env:LOCALAPPDATA\Programs\tirion;$env:LOCALAPPDATA\Programs\Ollama;$env:Path"
    $env:TIRION_OFFLINE = '1'
    $env:TIRION_SETTINGS_PATH = Join-Path $PSScriptRoot 'tools\local.toml'
    $env:OLLAMA_HOST = '127.0.0.1:11434'
    if (!(Get-Command ollama.exe -ErrorAction SilentlyContinue)) { throw 'Install Ollama for Windows from https://ollama.com/download/windows and start it.' }
    $models = Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 10
    if ($models.models.name -notcontains 'qwen2.5-coder:3b') {
      & ollama.exe pull qwen2.5-coder:3b
      if ($LASTEXITCODE -ne 0) { throw 'Local model download failed.' }
    }
    & tirion.exe doctor --only network
    if ($LASTEXITCODE -ne 0) { throw 'Check the local Tirion configuration.' }
    if ($Mode -eq 'Develop') {
      & tirion.exe
      if ($LASTEXITCODE -ne 0) { throw 'Tirion exited unsuccessfully.' }
      return
    }
    $flags += '--tirion'
  }
  if ($Mode -eq 'Overnight') {
    $pilot = 'pilot-' + [guid]::NewGuid().ToString('N').Substring(0,16)
    Write-Host "Testing two live batches in $pilot. Full starts only on success."
    & node.exe shift.mjs $pilot --rehearse --tirion
    if ($LASTEXITCODE -ne 0) { throw "Live rehearsal failed. Inspect runs\$pilot and its batches. Full shift not started." }
  }
  Write-Host "Starting $Mode for $RunId. Keep this terminal open and Windows awake."
  & node.exe shift.mjs $RunId @flags
  if ($LASTEXITCODE -ne 0) { throw "Shift stopped. Inspect runs\$RunId\handover and the latest batch before retrying." }
  Get-Content -LiteralPath "runs\$RunId\handover\morning.json"
} finally {
  $env:Path = $originalPath
  $env:TIRION_OFFLINE = $originalOffline
  $env:TIRION_SETTINGS_PATH = $originalSettings
  $env:OLLAMA_HOST = $originalHost
}
