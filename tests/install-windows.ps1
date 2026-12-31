# Installs the built installer silently into a folder of its own, starts the page, updates and uninstalls it.
# powershell -File tests\install-windows.ps1 [-Setup file]
param([string]$Setup = (Get-ChildItem "$PSScriptRoot\..\dist\SC-Ship-Page-Setup-*.exe").FullName)
$ErrorActionPreference = 'Stop'
$work = Join-Path $env:TEMP "ship page test $PID"; $dir = Join-Path $work "My 'apps'\Ship Page"; $game = Join-Path $work 'Games\StarCitizen'
function Assert($ok, $what) { if (-not $ok) { throw "FAILED: $what" }; "ok  $what" }
function Run($file, $list) { $p = Start-Process $file $list -PassThru -Wait; if ($p.ExitCode) { throw "$file ended with $($p.ExitCode)" } }
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{6E3A0B57-54B7-4D0A-9C55-2C1D8E0B7A41}_is1'
if (Test-Path $key) { throw 'SC Ship Page is already installed here; this test would replace it.' }
$page = $null
try {
  New-Item -ItemType Directory -Force "$game\LIVE\Bin64" | Out-Null; Set-Content "$game\LIVE\Bin64\StarCitizen.exe" ''
  $saved = { (Get-Content "$dir\data\settings.json" -Raw | ConvertFrom-Json).gameDir }
  # The LIVE folder was given; the folder that holds it is kept.
  Run $Setup @('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/TASKS=', "/DIR=`"$dir`"", "/GAMEDIR=`"$game\LIVE`"")
  Assert (Test-Path "$dir\server.mjs") 'installed to the chosen folder'
  Assert ((& $saved) -eq $game) "the game folder is kept: $(& $saved)"
  Assert (Test-Path "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\SC Ship Page.lnk") 'Start menu shortcut'
  $env:SHIP_PAGE_PORT = '4392'
  $page = Start-Process "$dir\node.exe" 'server.mjs' -WorkingDirectory $dir -WindowStyle Hidden -PassThru
  Start-Sleep 2
  Assert ((Invoke-WebRequest 'http://127.0.0.1:4392/test' -UseBasicParsing).StatusCode -eq 200) 'the installed page answers'
  # Update while the page runs: it is stopped, and the choices are kept without asking.
  Run $Setup @('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/TASKS=')
  Assert $page.HasExited 'an update stops the running page'
  Assert ((& $saved) -eq $game) 'an update keeps the folders'
  Set-Content "$dir\my notes.txt" 'mine'
  Run "$dir\unins000.exe" @('/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART')
  for ($i = 0; $i -lt 40 -and (Test-Path "$dir\unins000.exe"); $i++) { Start-Sleep -Milliseconds 250 }
  Assert (((Get-ChildItem $dir -Force).Name -join ',') -eq 'my notes.txt') 'uninstalled; other files in the folder stay'
  Assert (-not (Test-Path $key)) 'no longer listed in Windows Settings'
} finally {
  if ($page -and -not $page.HasExited) { $page.Kill() }
  if (Test-Path "$dir\unins000.exe") { Start-Process "$dir\unins000.exe" '/VERYSILENT' -Wait }
  Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
}
