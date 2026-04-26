@echo off
echo.
echo  ================================
echo   Isha Dental Diaries - Backend
echo  ================================
echo.

:: Kill any old process on port 3000
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 2^>nul') do (
  taskkill /F /PID %%a >nul 2>&1
)

cd /d "%~dp0backend"
echo  Starting server...
echo  Website :  http://localhost:3000
echo  Admin   :  http://localhost:3000/admin.html
echo.
node server.js
pause
