@echo off
cd /d "%~dp0"
where node.exe >nul 2>nul
if %errorlevel% equ 0 (
  node.exe serve.mjs 0 --open
  goto :finish
)
where py.exe >nul 2>nul
if %errorlevel% equ 0 (
  echo Open http://localhost:8080/ in the browser. Keep this window open.
  py.exe -3 -m http.server 8080 --bind localhost
  goto :finish
)
echo Install Node.js or Python 3, then run this file again.
:finish
pause
