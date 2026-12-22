# From a clean checkout after setup-windows.ps1. Uses a local model only.
param(
  [ValidateSet('Rehearse','LiveRehearsal','Full','Develop','Scout','ScoutDraft','ScoutRecover','Overnight')][string]$Mode = 'Rehearse',
  [ValidatePattern('^[a-zA-Z0-9][a-zA-Z0-9_-]{0,30}$')][string]$RunId = ('night-' + (Get-Date -Format 'yyyyMMdd-HHmmss')),
  [ValidatePattern('^[a-zA-Z0-9][a-zA-Z0-9_-]{0,30}-b[0-9]{2}$')][string]$VerifiedOrigin
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if ($VerifiedOrigin -and $Mode -notin @('LiveRehearsal','Overnight','Full')) {
  throw 'VerifiedOrigin requires LiveRehearsal, Overnight or Full.'
}
if (!(Test-Path -LiteralPath 'node_modules\.bin\omega.cmd')) { throw 'Run .\setup-windows.ps1 first.' }
$selector = 'src/select-replay.mjs'
function Test-HuntScoutScope {
  $changes = @(& git.exe status --porcelain --untracked-files=all)
  return ($LASTEXITCODE -eq 0 -and $changes.Count -eq 1 -and $changes[0] -ceq "?? $selector")
}
$dirty = & git.exe status --porcelain
if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect the Git checkout.' }
if ($dirty -and !($Mode -eq 'Scout' -and (Test-HuntScoutScope))) {
  if (@($dirty).Count -eq 1 -and $dirty -ceq ' M tools/local.toml') {
    throw 'Only tools/local.toml changed. Save it locally with git stash push -m "Local Tirion settings" -- tools/local.toml and retry.'
  }
  throw 'Start from a clean Git checkout. Check git status --short. Scout can resume with only its untracked selector.'
}
function Stop-HuntShift([string]$Id) {
  $statePath = Join-Path $PSScriptRoot "runs\$Id\handover\state.json"
  if (Test-Path -LiteralPath $statePath) {
    $state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
    if ($null -ne $state.active.index) {
      $batch = '{0}-b{1:D2}' -f $Id, [int]$state.active.index
      & node.exe tools/inspect.mjs $batch
      throw "Stopped at $batch. Review the summary above before retrying."
    }
  }
  $summaryPath = Join-Path $PSScriptRoot "runs\$Id\handover\morning.json"
  if (Test-Path -LiteralPath $summaryPath) {
    $summary = Get-Content -LiteralPath $summaryPath -Raw | ConvertFrom-Json
    if ($summary.completed -eq 28 -and $summary.eligibleForReview -eq $false) {
      Write-Host "All 28 slots recorded. Verified $($summary.verified), deferred $($summary.deferred)."
      throw "Review required. The run did not meet all local checks. See $summaryPath"
    }
    if ($summary.pilotPassed -eq $false) {
      throw "Pilot $Id ended with $($summary.verified) verified and $($summary.deferred) deferred. No full run started. Review $summaryPath"
    }
  }
  throw "Shift $Id stopped. Check the first error above."
}
# Ask Windows to stay awake on this PowerShell thread only. Leave display idle and power plan alone.
function Start-HuntSleepGuard {
  if (-not ('Flakehunter.SleepGuard' -as [type])) {
    Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
namespace Flakehunter {
  public static class SleepGuard {
    const uint Continuous = 0x80000000;
    const uint SystemRequired = 0x00000001;
    [DllImport("kernel32.dll")]
    static extern uint SetThreadExecutionState(uint flags);
    public static uint Start() { return SetThreadExecutionState(Continuous | SystemRequired); }
    public static bool Restore(uint previous) {
      return SetThreadExecutionState(Continuous | previous) != 0;
    }
  }
}
'@
  }
  return [Flakehunter.SleepGuard]::Start()
}
$previousSleepState = 0
$originalPath = $env:Path
$originalOffline = $env:TIRION_OFFLINE
$originalTelemetry = $env:TIRION_DISABLE_TELEMETRY
$originalSettings = $env:TIRION_SETTINGS_PATH
$originalHost = $env:OLLAMA_HOST
try {
  $flags = @()
  if ($Mode -notin @('Full','Overnight')) { $flags += '--rehearse' }
  if ($Mode -ne 'Rehearse') {
    $env:Path = "$env:LOCALAPPDATA\Programs\tirion;$env:LOCALAPPDATA\Programs\Ollama;$env:Path"
    $env:TIRION_OFFLINE = '1'
    $env:TIRION_DISABLE_TELEMETRY = '1'
    $env:OLLAMA_HOST = '127.0.0.1:11434'
    if ($Mode -ne 'ScoutRecover' -and !(Get-Command ollama.exe -ErrorAction SilentlyContinue)) { throw 'Install Ollama for Windows from https://ollama.com/download/windows and start it.' }
    if (!(Get-Command tirion.exe -CommandType Application -ErrorAction SilentlyContinue)) { throw 'Tirion CLI missing. Run .\setup-windows.ps1 first.' }
    # A Tirion session may write preferences. Keep its writable copy out of the tracked inputs.
    $template = Join-Path $PSScriptRoot 'tools\local.toml'
    if (!(Test-Path -LiteralPath $template -PathType Leaf)) { throw 'Missing tools\local.toml. Check your local checkout.' }
    $settingsDirectory = Join-Path $PSScriptRoot ('runs\.tirion-settings\' + [guid]::NewGuid().ToString('N'))
    [void][System.IO.Directory]::CreateDirectory($settingsDirectory)
    $settingsFile = Join-Path $settingsDirectory 'local.toml'
    [System.IO.File]::Copy($template, $settingsFile, $false)
    $env:TIRION_SETTINGS_PATH = $settingsFile

    # A telemetry sender failure can make doctor exit nonzero even when both network checks pass.
    # Check the loopback service directly. The actual Tirion request still has to succeed.
    function Test-HuntLocalModel {
      try {
        $catalog = Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 10 -MaximumRedirection 0
      } catch {
        throw 'Cannot reach Ollama on 127.0.0.1:11434. Start Ollama and retry.'
      }
      if ($null -eq $catalog.models) { throw 'Ollama returned an invalid model list.' }
      return ($catalog.models.name -contains 'qwen2.5-coder:3b')
    }
    if ($Mode -ne 'ScoutRecover' -and !(Test-HuntLocalModel)) {
      if ($Mode -eq 'ScoutDraft') { throw 'ScoutDraft needs the existing local qwen2.5-coder:3b model. No download started.' }
      & ollama.exe pull qwen2.5-coder:3b
      if ($LASTEXITCODE -ne 0) { throw 'Local model download failed.' }
      if (!(Test-HuntLocalModel)) { throw 'Ollama does not list qwen2.5-coder:3b after download.' }
    }
    if ($Mode -eq 'ScoutRecover') {
      Write-Host 'Looking for the latest saved Scout reply. No model request.'
    } else {
      Write-Host 'Local model found: qwen2.5-coder:3b. Tirion offline mode enabled.'
    }
    if ($Mode -in @('ScoutDraft','ScoutRecover')) {
      if (Test-Path -LiteralPath $selector) { throw 'Existing selector left untouched. Review it before continuing.' }
      if ($Mode -eq 'ScoutRecover') {
        & node.exe tools/draft-scout.mjs --recover
      } else {
        & node.exe tools/draft-scout.mjs
      }
      if ($LASTEXITCODE -eq 2) { return }
      if ($LASTEXITCODE -ne 0) { throw 'Scout draft failed. No automatic retry or commit.' }
    } elseif ($Mode -eq 'Scout') {
      $brief = (Get-Content -LiteralPath 'docs/scout-task.txt' -Raw) -replace '\s+', ' '
      if (Test-Path -LiteralPath $selector) {
        if (!(Test-HuntScoutScope)) { throw 'Scout is already tracked. Use Develop to review it.' }
        $brief = $brief.Replace('Create only', 'Review and fix only')
      }
      Write-Host 'Tirion will open in Build mode with the Scout task. Review the change before exiting Tirion.'
      Write-Host 'After exit, only a passing single-file Scout change will be committed locally. No push.'
      & tirion.exe --mode build $brief
      if ($LASTEXITCODE -ne 0) { throw 'Tirion stopped. Review the working tree before continuing.' }
    }
    if ($Mode -in @('Scout','ScoutDraft','ScoutRecover')) {
      if (!(Test-Path -LiteralPath $selector -PathType Leaf)) { throw 'No selector written. No commit made.' }
      if (!(Test-HuntScoutScope)) { throw 'Unexpected changes. Review git status. No commit made.' }
      & node.exe tools/check-scout.mjs
      if ($LASTEXITCODE -ne 0) { throw 'Scout checks failed. Keep the file for review. No commit made.' }
      & npm.cmd test
      if ($LASTEXITCODE -ne 0) { throw 'Regression tests failed. No commit made.' }
      if (!(Test-HuntScoutScope)) { throw 'Unexpected changes during tests. No commit made.' }
      & git.exe add -- $selector
      if ($LASTEXITCODE -ne 0) { throw 'Could not stage the selector.' }
      & git.exe commit --only -m 'Select replay orders from observed test outcomes [skip ci]' -- $selector
      if ($LASTEXITCODE -ne 0) { throw 'Local commit failed. Inspect git status.' }
      Write-Host 'Scout committed locally. Review the commit before publishing.'
      return
    }
    if ($Mode -eq 'Develop') {
      & tirion.exe
      if ($LASTEXITCODE -ne 0) { throw 'Tirion exited unsuccessfully.' }
      return
    }
    $repairFlag = '--tirion'
    if ($VerifiedOrigin) { $repairFlag = "--origin=$VerifiedOrigin" }
    $flags += $repairFlag
  }
  if ($Mode -in @('Full','Overnight')) {
    try {
      Add-Type -AssemblyName System.Windows.Forms
      $power = [System.Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus
      if ($power -eq 'Online') {
        Write-Host 'AC power detected. Leave the charger connected and the lid open.'
      } else {
        Write-Warning 'AC power not confirmed. Windows can suspend a long run on battery even with idle sleep protection.'
      }
    } catch { Write-Warning 'Could not check power. Use AC power for a long shift.' }
    try { $previousSleepState = Start-HuntSleepGuard }
    catch { $previousSleepState = 0 }
    if ($previousSleepState) {
      Write-Host 'Requested protection from idle sleep. The display can turn off. Keep the lid open and charger plugged in.'
    } else {
      Write-Warning 'Idle sleep protection unavailable. Keep Windows awake while plugged in for the full shift.'
    }
  }
  if ($Mode -eq 'Overnight') {
    $pilot = 'pilot-' + [guid]::NewGuid().ToString('N').Substring(0,16)
    Write-Host "Testing two approved batches in $pilot (up to four attempts). Full starts only after both verify."
    & node.exe shift.mjs $pilot --rehearse $repairFlag
    if ($LASTEXITCODE -ne 0) { Stop-HuntShift $pilot }
  }
  Write-Host "Starting $Mode for $RunId. Keep this terminal open and Windows awake."
  & node.exe shift.mjs $RunId @flags
  if ($LASTEXITCODE -ne 0) { Stop-HuntShift $RunId }
  Get-Content -LiteralPath "runs\$RunId\handover\morning.json"
} finally {
  $env:Path = $originalPath
  $env:TIRION_OFFLINE = $originalOffline
  $env:TIRION_DISABLE_TELEMETRY = $originalTelemetry
  $env:TIRION_SETTINGS_PATH = $originalSettings
  $env:OLLAMA_HOST = $originalHost
  if ($previousSleepState -and -not [Flakehunter.SleepGuard]::Restore($previousSleepState)) {
    Write-Warning 'Could not restore the sleep request. Close this PowerShell window to release it.'
  }
}
