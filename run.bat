@echo off
TITLE CIP Spin and Throw Launcher
cd /d "%~dp0"

set "PATH=%~dp0nodejs;%PATH%"

echo Checking Node...
node -v >nul 2>&1
if %errorlevel% neq 0 (
  echo [ERROR] Node.js not found. Ensure .\nodejs\node.exe exists.
  pause
  exit /b
)

rem Re-install when the dependency list changes (new packages were added in Phase 0).
set "DEPS_STAMP=node_modules\.cip-deps-1.2.0"
if exist "%DEPS_STAMP%" (
  echo Dependencies up to date.
) else (
  echo Installing dependencies. This needs internet the first time...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed. Connect to the internet and run this again.
    pause
    exit /b
  )
  type nul > "%DEPS_STAMP%"
)

echo Starting dev server...
call npm run dev
pause
