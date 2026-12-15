param(
  [Parameter(Mandatory)] [string]$Installer,      # version N's signed installer
  [Parameter(Mandatory)] [string]$Release,        # N+1's release folder (zrelease.py make)
  [Parameter(Mandatory)] [string]$ExpectVersion,  # what N must become, or stay, after the update
  [string]$InstallDir = "$env:LOCALAPPDATA\Tranduil-rehearsal",
  [int]$Port = 8765
)
# Z1 Task 8: one rehearsed update. Installs version N per-user into its own folder, serves N+1's
# release folder on 127.0.0.1, has N check, download and stage the update headless (Marionette,
# a throwaway profile on E:), restarts it to apply, and reports the version it ends on. Run again
# with a release signed by another key: N must stay N. Uninstalls when done. Touches no other
# browser install or profile. Run from the Terminal panel, only with Tom's go-ahead.
$ErrorActionPreference = "Stop"
if (Test-Path $InstallDir) { throw "$InstallDir exists: remove the last rehearsal first" }

Write-Output "== install N into $InstallDir"
Start-Process $Installer -ArgumentList "/S", "/InstallDirectoryPath=$InstallDir" -Wait
$exe = Join-Path $InstallDir "tranduil.exe"
if (-not (Test-Path $exe)) { throw "no tranduil.exe after install" }
$before = (Get-Item $exe).VersionInfo.ProductVersion

# Updates from 127.0.0.1 for this install only, through Firefox's enterprise policies.
$dist = Join-Path $InstallDir "distribution"
New-Item -ItemType Directory -Force $dist | Out-Null
@{ policies = @{ AppUpdateURL = "http://127.0.0.1:$Port/update/tranduil/update.xml" } } |
  ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $dist "policies.json")

Write-Output "== serve $Release on 127.0.0.1:$Port"
$server = Start-Process python -ArgumentList "-m", "http.server", "$Port", "--bind", "127.0.0.1", "--directory", $Release -PassThru -WindowStyle Hidden
try {
  Write-Output "== check, download and stage"
  python (Join-Path $PSScriptRoot "..\zrehearse.py") $exe
  Write-Output "== restart to apply"
  python (Join-Path $PSScriptRoot "..\zrehearse.py") $exe --version-only | Tee-Object -Variable after | Out-Null
} finally {
  Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
}
$now = (Get-Content (Join-Path $InstallDir "application.ini") | Select-String "^Version=").ToString().Split("=")[1]
Write-Output "before: $before   after: $now   expected: $ExpectVersion"

Write-Output "== uninstall"
$uninstaller = Join-Path $InstallDir "uninstall\helper.exe"
if (Test-Path $uninstaller) { Start-Process $uninstaller -ArgumentList "/S" -Wait }
if ($now -ne $ExpectVersion) { throw "ended on $now, expected $ExpectVersion" }
Write-Output "REHEARSAL OK"
