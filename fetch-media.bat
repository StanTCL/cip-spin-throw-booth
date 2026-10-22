@echo off
TITLE CIP Spin and Throw - download media for offline use
cd /d "%~dp0"
set "PATH=%~dp0nodejs;%PATH%"

echo Downloads question images, theme song, background video, logo and the hand model
echo so the booth works with Wi-Fi off. Needs internet. Safe to run again.
echo.
rem Any exported bank/settings JSON files dragged onto this .bat are included too.
call npm run fetch-media -- %*
echo.
pause
