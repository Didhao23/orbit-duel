@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 22 or newer from https://nodejs.org/ and try again.
 pause
 exit /b 1
)
set HOST=127.0.0.1
set PORT=3030
echo Orbit Duel - Keep this window open while playing.
start "" "http://127.0.0.1:3030/"
node server.js
if errorlevel 1 pause
