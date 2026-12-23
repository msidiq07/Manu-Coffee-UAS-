@echo off
cd /d "%~dp0"
where npm >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 22 LTS terlebih dahulu.
 pause
 exit /b 1
)
call npm install
if errorlevel 1 (pause & exit /b 1)
echo Buka http://localhost:5180 setelah server berjalan.
call npm run dev
pause
