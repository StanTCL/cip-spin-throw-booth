@echo off
TITLE CIP Spin and Throw Launcher
cd /d "%~dp0"

set "PATH=%~dp0nodejs;%PATH%"

rem Node must sit in its own "nodejs" folder. If node.exe and npm were copied loose into this
rem folder, "npm install" tidies node_modules and deletes npm itself halfway through.
if exist "%~dp0node.exe" (
  echo [ERROR] node.exe is loose in the booth folder.
  echo         Make a folder called "nodejs" here and move node.exe, npm, npm.cmd, npx, npx.cmd,
  echo         corepack files and the node_modules\npm folder into it. Then delete node_modules
  echo         from the booth folder and run this again. See README: "If npm install fails".
  pause
  exit /b
)

rem OneDrive keeps syncing (and locking) the thousands of files in node_modules, which breaks installs.
echo %~dp0 | find /i "OneDrive" >nul
if not errorlevel 1 (
  echo [WARNING] This booth folder is inside OneDrive:
  echo           "%~dp0"
  echo           OneDrive locks files while it syncs, so installing often fails with EPERM.
  echo           Best: move the whole folder to C:\cip-spin-throw and run it from there.
  echo           Press a key to try anyway, or close this window.
  pause >nul
)

echo Checking Node...
node -v >nul 2>&1
if %errorlevel% neq 0 (
  echo [ERROR] Node.js not found. Ensure .\nodejs\node.exe exists.
  pause
  exit /b
)

rem Re-install when the dependency list changes (Phase 0 added packages; 1.3.0 three.js; 1.4.0 QR codes and card pictures; 1.6.0 anime.js).
set "DEPS_STAMP=node_modules\.cip-deps-1.6.0"
if exist "%DEPS_STAMP%" (
  echo Dependencies up to date.
) else (
  echo Installing dependencies. This needs internet the first time...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed. Check the internet, move the folder out of OneDrive,
    echo         delete the node_modules folder, then run this again. See README: "If npm install fails".
    pause
    exit /b
  )
  type nul > "%DEPS_STAMP%"
)

echo Starting dev server...
call npm run dev
pause
