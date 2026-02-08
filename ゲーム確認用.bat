@echo off
setlocal

cd /d "%~dp0"

if not exist "node_modules" (
  echo [1/2] npm install (first time only)
  call npm install
)

echo [2/2] Starting dev server in another window...
start "Vite Dev Server" cmd /k "cd /d %~dp0 && npm run dev"

echo Waiting 8 seconds, then opening browser...
timeout /t 8 /nobreak >nul
start "" "http://localhost:5173/?dev=1"

echo Done. Keep the "Vite Dev Server" window open. Close it to stop the server.
endlocal
