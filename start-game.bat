@echo off
REM Double-click to play locally. Installs dependencies on first run, starts the dev server and opens the browser.
cd /d "%~dp0"
if not exist node_modules (
  echo Installing dependencies, first run only...
  call npm install
)
echo.
echo Game: http://localhost:5173/
echo For the TV open the "Network" address printed below (same Wi-Fi).
echo Close this window to stop the game server.
echo.
start "" http://localhost:5173/
call npm run dev
