@echo off
rem Starts the study app + neural voice for every device on this Wi-Fi.
cd /d "%~dp0"
if not exist dist\index.html (
  echo Building the app first...
  call npm run build
)
echo.
node server\server.mjs
pause
