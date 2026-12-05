@echo off
cd /d "%~dp0"
if not exist "%~dp0dist-electron\main\main.js" (
  echo Compilation de KeyBox...
  call npm.cmd run build
)
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0."
