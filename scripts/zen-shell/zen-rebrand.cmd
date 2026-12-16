@echo off
call "%~dp0zen-env.cmd"
call "%MOZILLABUILD%\start-shell.bat" %TRANDUIL_WORK:\=/%/zen-rebrand.sh
