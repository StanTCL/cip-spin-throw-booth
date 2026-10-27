@echo off
TITLE Build the card website
cd /d "%~dp0"
set "PATH=%~dp0nodejs;%PATH%"
call npm run build:site
if errorlevel 1 (
  echo [ERROR] The build failed. Run run.bat once first so everything is installed.
  pause
  exit /b
)
explorer card-site
pause
