@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 22 or newer is required. Install Node.js, then run this launcher again.
  pause
  exit /b 1
)
if not exist "node_modules\three\build\three.module.js" (
  echo Installing project dependencies...
  call npm.cmd ci
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)
echo Starting Wander Studio. Keep this window open while using the studio.
node scripts\server.mjs --open
if errorlevel 1 (
  echo The studio server could not start.
  pause
)
