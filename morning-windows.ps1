# Read existing evidence. No model, server or installation required.
param(
  [Parameter(Mandatory=$true)]
  [ValidatePattern('^[a-zA-Z0-9][a-zA-Z0-9_-]{0,30}$')]
  [string]$RunId
)
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
  $folder = & node.exe tools/morning.mjs $RunId --path
  if ($LASTEXITCODE -ne 0 -or !$folder) { throw 'Cannot build the report. Check the audit message above.' }
  $file = Join-Path $folder 'night-log.json'
  $log = Get-Content -LiteralPath $file -Raw | ConvertFrom-Json
  $longest = [TimeSpan]::FromMilliseconds($log.timing.longest.ms)
  Write-Host "Scout matched both seeds in $($log.rows.Count) saved batches. Baseline failures: $($log.baselineFailures)."
  Write-Host "Verified $($log.verified) batches, $($log.checks) checks."
  Write-Host "Longest stretch within local timing tolerance: $longest"
  Write-Host "Gaps longer than 17 minutes: $($log.timing.gaps.Count)"
  $window = $log.firstSixHours
  Write-Host "Original run, up to six hours: $($window.verified) verified, $($window.checks) checks. Reached cutoff: $($window.reachedCutoff)."
  Write-Host "Gaps overlapping this window: $($window.gapsOverThreshold). Recovery is excluded."
  Write-Host "Review before sharing: $((Resolve-Path -LiteralPath $file).Path)"
  Invoke-Item -LiteralPath (Join-Path $folder 'morning.html')
} finally {
  Pop-Location
}
