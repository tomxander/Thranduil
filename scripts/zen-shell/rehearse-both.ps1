# Z1 Task 8: both rehearsals, one after the other, logged to E:\tw\rehearsal.log.
#   1. N (1.26b-t1) updates to N+1 (1.26b-t2), signed with Tranduil's MAR key: must end on 1.26b-t2.
#   2. The same N+1 signed with a throwaway key: N must refuse it and stay on 1.26b-t1.
$ErrorActionPreference = "Continue"
$here = $PSScriptRoot
$installer = "E:\tw\release\n-1.26b-t1\tranduil-1.26b-t1.en-US.win64.installer.exe"
Start-Transcript -Path "E:\tw\rehearsal.log" -Force | Out-Null
try {
  Write-Output "######## 1. signed with Tranduil's key: expect 1.26b-t2"
  & (Join-Path $here "rehearse.ps1") -Installer $installer -Release "E:\tw\release\n1-1.26b-t2" -ExpectVersion "1.26b-t2"
  Write-Output "######## 2. signed with another key: expect to stay on 1.26b-t1"
  & (Join-Path $here "rehearse.ps1") -Installer $installer -Release "E:\tw\release\n1-1.26b-t2-wrong-key" -ExpectVersion "1.26b-t1"
} catch {
  Write-Output "REHEARSAL STOPPED: $_"
} finally {
  Write-Output "REHEARSALS-FINISHED"
  Stop-Transcript | Out-Null
}
