Start-Transcript -Path "E:\tw\rehearsal.log" -Force | Out-Null
try {
  & "E:\Claude\Thranduil\scripts\zen-shell\rehearse.ps1" -Installer "E:\tw\release\n-1.26b-t1\tranduil-1.26b-t1.en-US.win64.installer.exe" -Release "E:\tw\release\n1-1.26b-t2" -ExpectVersion "1.26b-t2" -KeepInstall
} catch { Write-Output "REHEARSAL STOPPED: $_" } finally { Write-Output "REHEARSALS-FINISHED"; Stop-Transcript | Out-Null }
