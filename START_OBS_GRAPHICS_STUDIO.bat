@echo off
title OBS Graphics Studio Server
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
echo ===================================================
echo   OBS Graphics Studio
echo   Controller UI:   http://localhost:3000
echo   OBS Output URL:  http://localhost:3000/output
echo ===================================================
echo.
start "" "http://localhost:3000"
"C:\Program Files\nodejs\node.exe" "apps\server\dist\index.js"
pause
