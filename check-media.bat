@echo off
TITLE CIP Spin and Throw - check offline media
cd /d "%~dp0"
set "PATH=%~dp0nodejs;%PATH%"

echo Checks public\media against the media the booth uses now:
echo what is downloaded, what is missing, and what is not used any more.
echo Questions edited in Game Admin: export the bank and drag the file onto this .bat.
echo.
call npm run --silent check-media -- %*
echo.
set /p TIDY="Move the unused files to public\media\_unused? (Y/N) "
if /i "%TIDY%"=="Y" call npm run --silent check-media -- --tidy %*
echo.
pause
