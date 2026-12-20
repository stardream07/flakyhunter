# Run from a normal Windows PowerShell terminal at the root of this clone.
param([switch]$NoOpen, [ValidatePattern('^[a-zA-Z0-9][a-zA-Z0-9_-]{0,45}
  $ErrorActionPreference = 'Stop'
  $folder = (Get-Location).Path
  foreach ($name in @('package.json','src/hunt.mjs','omega.mjs','smoke.mjs')) {
    if (-not (Test-Path -LiteralPath (Join-Path $folder $name) -PathType Leaf)) { throw 'Open PowerShell in the flakyhunter checkout first.' }
  }
  Write-Host "Flakehunter setup in $folder" -ForegroundColor Cyan
  function Find-HuntProgram([string]$Name) {
    $item = Get-Command -Name $Name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($item) { return $item.Source }
  }
  function Add-HuntPath([string]$Path) {
    if (Test-Path -LiteralPath $Path -PathType Container) { $env:Path = "$Path;$env:Path" }
  }
  function Install-HuntProgram([string]$Id) {
    if (-not (Find-HuntProgram 'winget.exe')) { throw "WinGet missing. Install $Id manually, reopen PowerShell, then run this again." }
    & winget.exe install --exact --id $Id --source winget
    if ($LASTEXITCODE -ne 0) { Write-Warning "WinGet returned $LASTEXITCODE for $Id. Checking for an existing install." }
  }

  Write-Host 'Project ready. The offline hunt is index.html.'
  if (-not (Find-HuntProgram 'node.exe')) {
    Install-HuntProgram 'OpenJS.NodeJS.LTS'
    Add-HuntPath (Join-Path $env:ProgramFiles 'nodejs')
  }
  if (-not (Find-HuntProgram 'node.exe')) { throw 'Install Node.js LTS and reopen PowerShell.' }
  $nv = & node.exe -p 'process.versions.node'
  if ([version]$nv -lt [version]'22.18.0') { throw "Found Node $nv. Update your Node installation to a current LTS and rerun." }
  Write-Host "Node $nv"
  & node.exe smoke.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Local smoke checks failed.' }
  if (-not (Find-HuntProgram 'git.exe')) {
    Install-HuntProgram 'Git.Git'
    Add-HuntPath (Join-Path $env:ProgramFiles 'Git\cmd')
    Add-HuntPath (Join-Path $env:LOCALAPPDATA 'Programs\Git\cmd')
  }
  if (-not (Find-HuntProgram 'git.exe')) { throw 'Git missing. Reopen PowerShell after installing Git.' }
  if (-not (Find-HuntProgram 'npm.cmd')) { throw 'npm.cmd missing. Repair the Node installation.' }
  if (Test-Path -LiteralPath (Join-Path $folder 'package-lock.json')) {
    & npm.cmd ci --no-fund --no-audit
  } else {
    & npm.cmd install --no-fund --no-audit
  }
  if ($LASTEXITCODE -ne 0) { throw 'npm install failed. Check the first npm error above.' }
  & npm.cmd test
  if ($LASTEXITCODE -ne 0) { throw 'Vitest checks failed.' }
  $omega = Join-Path $folder 'node_modules\.bin\omega.cmd'
  if (-not (Test-Path -LiteralPath $omega)) { throw 'Omega CLI missing after installation.' }
  & $omega --version
  if ($LASTEXITCODE -ne 0) { throw 'Omega CLI check failed.' }
  Add-HuntPath (Join-Path $env:LOCALAPPDATA 'Programs\tirion')
  if (-not (Find-HuntProgram 'tirion.exe')) {
    $url = 'https://raw.githubusercontent.com/tirioncode/tirion/b946053fcb43271d49a7dc316d85addf8b53f1e5/install.ps1'
    $file = Join-Path ([IO.Path]::GetTempPath()) ('tirion-' + [guid]::NewGuid().ToString() + '.ps1')
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $file
    $blob = & git.exe hash-object --no-filters -- $file
    if ($LASTEXITCODE -ne 0 -or $blob -ne 'f913a5a927b3adda3bfc6e337f2eeeecfafba46a') { throw 'Unexpected Tirion installer content. Stopped.' }
    $installer = [IO.File]::ReadAllText($file)
    & ([scriptblock]::Create($installer)) -NoApp
    Add-HuntPath (Join-Path $env:LOCALAPPDATA 'Programs\tirion')
  }
  if (-not (Find-HuntProgram 'tirion.exe')) { throw 'Tirion CLI missing. Check the installer output.' }
  & tirion.exe --version
  if ($LASTEXITCODE -ne 0) { throw 'Tirion CLI check failed.' }
  Write-Host 'Starting a local Omega + Vitest hunt with a preset repair. No model call.'
  & npm.cmd run omega -- $RunId
  if ($LASTEXITCODE -ne 0) { throw 'Omega hunt stopped. Inspect the first error above. Do not delete the runs folder.' }
  $journal = Join-Path $folder "runs\$RunId\journal.html"
  if (-not (Test-Path -LiteralPath $journal)) { throw 'No journal was created.' }
  Write-Host "First journal: $journal" -ForegroundColor Green
  Write-Host 'Next: tirion.exe, then .\node_modules\.bin\omega.cmd setup, then npm.cmd run omega -- live1 --tirion'
  Write-Host 'SonarQube Cloud pending. Connect the GitHub project and run npm.cmd run gate -- YOUR_PROJECT_KEY.'
  if (-not $NoOpen) { Invoke-Item -LiteralPath $journal }
}
)][string]$RunId = ('setup-' + [guid]::NewGuid().ToString('N')))
Set-Location -LiteralPath $PSScriptRoot
& {
  $ErrorActionPreference = 'Stop'
  $folder = (Get-Location).Path
  foreach ($name in @('package.json','src/hunt.mjs','omega.mjs','smoke.mjs')) {
    if (-not (Test-Path -LiteralPath (Join-Path $folder $name) -PathType Leaf)) { throw 'Open PowerShell in the flakyhunter checkout first.' }
  }
  Write-Host "Flakehunter setup in $folder" -ForegroundColor Cyan
  function Find-HuntProgram([string]$Name) {
    $item = Get-Command -Name $Name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($item) { return $item.Source }
  }
  function Add-HuntPath([string]$Path) {
    if (Test-Path -LiteralPath $Path -PathType Container) { $env:Path = "$Path;$env:Path" }
  }
  function Install-HuntProgram([string]$Id) {
    if (-not (Find-HuntProgram 'winget.exe')) { throw "WinGet missing. Install $Id manually, reopen PowerShell, then run this again." }
    & winget.exe install --exact --id $Id --source winget
    if ($LASTEXITCODE -ne 0) { Write-Warning "WinGet returned $LASTEXITCODE for $Id. Checking for an existing install." }
  }

  Write-Host 'Project ready. The offline hunt is index.html.'
  if (-not (Find-HuntProgram 'node.exe')) {
    Install-HuntProgram 'OpenJS.NodeJS.LTS'
    Add-HuntPath (Join-Path $env:ProgramFiles 'nodejs')
  }
  if (-not (Find-HuntProgram 'node.exe')) { throw 'Install Node.js LTS and reopen PowerShell.' }
  $nv = & node.exe -p 'process.versions.node'
  if ([version]$nv -lt [version]'22.18.0') { throw "Found Node $nv. Update your Node installation to a current LTS and rerun." }
  Write-Host "Node $nv"
  & node.exe smoke.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Local smoke checks failed.' }
  if (-not (Find-HuntProgram 'git.exe')) {
    Install-HuntProgram 'Git.Git'
    Add-HuntPath (Join-Path $env:ProgramFiles 'Git\cmd')
    Add-HuntPath (Join-Path $env:LOCALAPPDATA 'Programs\Git\cmd')
  }
  if (-not (Find-HuntProgram 'git.exe')) { throw 'Git missing. Reopen PowerShell after installing Git.' }
  if (-not (Find-HuntProgram 'npm.cmd')) { throw 'npm.cmd missing. Repair the Node installation.' }
  if (Test-Path -LiteralPath (Join-Path $folder 'package-lock.json')) {
    & npm.cmd ci --no-fund --no-audit
  } else {
    & npm.cmd install --no-fund --no-audit
  }
  if ($LASTEXITCODE -ne 0) { throw 'npm install failed. Check the first npm error above.' }
  & npm.cmd test
  if ($LASTEXITCODE -ne 0) { throw 'Vitest checks failed.' }
  $omega = Join-Path $folder 'node_modules\.bin\omega.cmd'
  if (-not (Test-Path -LiteralPath $omega)) { throw 'Omega CLI missing after installation.' }
  & $omega --version
  if ($LASTEXITCODE -ne 0) { throw 'Omega CLI check failed.' }
  Add-HuntPath (Join-Path $env:LOCALAPPDATA 'Programs\tirion')
  if (-not (Find-HuntProgram 'tirion.exe')) {
    $url = 'https://raw.githubusercontent.com/tirioncode/tirion/b946053fcb43271d49a7dc316d85addf8b53f1e5/install.ps1'
    $file = Join-Path ([IO.Path]::GetTempPath()) ('tirion-' + [guid]::NewGuid().ToString() + '.ps1')
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $file
    $blob = & git.exe hash-object --no-filters -- $file
    if ($LASTEXITCODE -ne 0 -or $blob -ne 'f913a5a927b3adda3bfc6e337f2eeeecfafba46a') { throw 'Unexpected Tirion installer content. Stopped.' }
    $installer = [IO.File]::ReadAllText($file)
    & ([scriptblock]::Create($installer)) -NoApp
    Add-HuntPath (Join-Path $env:LOCALAPPDATA 'Programs\tirion')
  }
  if (-not (Find-HuntProgram 'tirion.exe')) { throw 'Tirion CLI missing. Check the installer output.' }
  & tirion.exe --version
  if ($LASTEXITCODE -ne 0) { throw 'Tirion CLI check failed.' }
  Write-Host 'Starting a local Omega + Vitest hunt with a preset repair. No model call.'
  & npm.cmd run omega -- first
  if ($LASTEXITCODE -ne 0) { throw 'Omega hunt stopped. Inspect the first error above. Do not delete the runs folder.' }
  $journal = Join-Path $folder 'runs\first\journal.html'
  if (-not (Test-Path -LiteralPath $journal)) { throw 'No journal was created.' }
  Write-Host "First journal: $journal" -ForegroundColor Green
  Write-Host 'Next: tirion.exe, then .\node_modules\.bin\omega.cmd setup, then npm.cmd run omega -- live1 --tirion'
  Write-Host 'SonarQube Cloud pending. Connect the GitHub project and run npm.cmd run gate -- YOUR_PROJECT_KEY.'
  Invoke-Item -LiteralPath $journal
}
