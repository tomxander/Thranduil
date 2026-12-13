# Window helpers for tests/ext/window.test.js: bring a browser window to the front, send it keys,
# or capture it to a PNG. Windows only; called with -Pid of the browser process.
param(
  [Parameter(Mandatory = $true)][int]$BrowserPid,
  [ValidateSet('front', 'keys', 'shot')][string]$Action = 'shot',
  [string]$Keys = '',
  [string]$Path = ''
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class TranduilWin {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
'@
[void][TranduilWin]::SetProcessDPIAware()

$proc = Get-Process -Id $BrowserPid
$h = $proc.MainWindowHandle
if ($h -eq [IntPtr]::Zero) { throw "process $BrowserPid has no main window" }
[void][TranduilWin]::ShowWindow($h, 9)  # restore
[void][TranduilWin]::SetForegroundWindow($h)
Start-Sleep -Milliseconds 400

if ($Action -eq 'keys') {
  [System.Windows.Forms.SendKeys]::SendWait($Keys)
  Start-Sleep -Milliseconds 800
} elseif ($Action -eq 'shot') {
  $r = New-Object TranduilWin+RECT
  [void][TranduilWin]::GetWindowRect($h, [ref]$r)
  $w = $r.Right - $r.Left
  $hgt = $r.Bottom - $r.Top
  $bmp = New-Object System.Drawing.Bitmap $w, $hgt
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($r.Left, $r.Top, 0, 0, $bmp.Size)
  $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  "$w x $hgt"
}
