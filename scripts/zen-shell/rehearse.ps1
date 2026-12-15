param(
  [Parameter(Mandatory)] [string]$Installer,      # version N's signed installer
  [Parameter(Mandatory)] [string]$Release,        # N+1's release folder (zrelease.py make)
  [Parameter(Mandatory)] [string]$ExpectVersion,  # what N must become, or stay, after the update
  [string]$InstallDir = "$env:LOCALAPPDATA\Tranduil-rehearsal",
  [switch]$KeepInstall,  # leave the install, to read the updater's logs; uninstall it by hand after
  [int]$Port = 8765  # the port the release's update.xml names for the MAR (zrelease.py make BASE_URL)
)
# Z1 Task 8: one rehearsed update. Installs version N per-user into its own folder, serves N+1's
# release folder on 127.0.0.1, has N check, download and stage the update headless (Marionette,
# a throwaway profile on E:), restarts it to apply, and reports the version it ends on. Run again
# with a release signed by another key: N must stay N. Uninstalls when done. Touches no other
# browser install or profile. Run from the Terminal panel, only with Tom's go-ahead.
$ErrorActionPreference = "Stop"
if (Test-Path $InstallDir) { throw "$InstallDir exists: remove the last rehearsal first" }
# The policy moves only the feed; the MAR's address is in update.xml, so the server must be on
# that port, and nothing else may be answering there.
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
  throw "something is already listening on 127.0.0.1:${Port}, stop it first"
}
$feed = "http://127.0.0.1:$Port/updates/browser/WINNT_x86_64-msvc-x64/tranduil/update.xml"

Write-Output "== serve $Release on 127.0.0.1:$Port"
# Every request the test server gets goes to E:\tw\rehearsal-http.log (unbuffered).
$server = Start-Process python -ArgumentList "-u", "-m", "http.server", "$Port", "--bind", "127.0.0.1", "--directory", $Release -PassThru -WindowStyle Hidden -RedirectStandardError "E:\tw\rehearsal-http.log"
$ok = $false
for ($i = 0; $i -lt 20 -and -not $ok; $i++) {
  Start-Sleep -Milliseconds 300
  try { $ok = (Invoke-WebRequest -UseBasicParsing $feed).StatusCode -eq 200 } catch {}
}
if (-not $ok) { Stop-Process -Id $server.Id -Force; throw "the test server doesn't serve $feed" }

try {
Write-Output "== install N into $InstallDir"
Start-Process $Installer -ArgumentList "/S", "/InstallDirectoryPath=$InstallDir" -Wait
$exe = Join-Path $InstallDir "tranduil.exe"
if (-not (Test-Path $exe)) { throw "no tranduil.exe after install" }
$before = (Get-Item $exe).VersionInfo.ProductVersion

# Updates from 127.0.0.1 for this install only, through Firefox's enterprise policies.
$dist = Join-Path $InstallDir "distribution"
New-Item -ItemType Directory -Force $dist | Out-Null
# Without a byte-order mark: Windows PowerShell 5.1's "utf8" writes one, and Firefox then ignores
# the policies, falling back to the built-in update address.
$json = @{ policies = @{ AppUpdateURL = $feed } } | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText((Join-Path $dist "policies.json"), $json, (New-Object System.Text.UTF8Encoding $false))

  Write-Output "== check, download and stage"
  python (Join-Path $PSScriptRoot "..\zrehearse.py") $exe
  # An ordinary start applies a staged update, as when a person next opens the app. (A start
  # driven through Marionette doesn't swap it in.)
  Write-Output "== start as a person would, which applies a staged update"
  $profile = "E:\tw\profiles\rehearse-apply-" + [DateTime]::Now.ToString("HHmmss")
  New-Item -ItemType Directory $profile | Out-Null
  $browser = Start-Process $exe -ArgumentList "--headless", "-no-remote", "-profile", $profile, "about:blank" -PassThru
  $ini = Join-Path $InstallDir "application.ini"
  for ($i = 0; $i -lt 90; $i++) {
    Start-Sleep -Seconds 1
    if ((Get-Content $ini -ErrorAction SilentlyContinue | Select-String "^Version=") -match "=$ExpectVersion$") { break }
  }
  Start-Sleep -Seconds 3
  Get-CimInstance Win32_Process -Filter "Name='tranduil.exe'" | Where-Object { $_.ExecutablePath -like "$InstallDir\*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
} finally {
  Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
}
$now = (Get-Content (Join-Path $InstallDir "application.ini") | Select-String "^Version=").ToString().Split("=")[1]
Write-Output "before: $before   after: $now   expected: $ExpectVersion"

if ($KeepInstall) { Write-Output "== kept the install at $InstallDir"; return }
Write-Output "== uninstall"
$uninstaller = Join-Path $InstallDir "uninstall\helper.exe"
if (Test-Path $uninstaller) { Start-Process $uninstaller -ArgumentList "/S" -Wait }
# The uninstaller hands off to a copy of itself and returns at once: wait for the folder to go.
for ($i = 0; $i -lt 60 -and (Test-Path $InstallDir); $i++) { Start-Sleep -Seconds 1 }
# What it doesn't remove is the rehearsal's own: the policy, and update_telemetry.json the
# updater writes after a swap (local only; telemetry is off).
if (Test-Path $InstallDir) { Remove-Item -LiteralPath $InstallDir -Recurse -Force }
if ($now -ne $ExpectVersion) { throw "ended on $now, expected $ExpectVersion" }
Write-Output "REHEARSAL OK"
