@echo off
title Book Character Map

:: %~dp0 expands to the project folder (handles Chinese paths from filesystem, not from file content)
set ROOT=%~dp0

echo ====================================
echo   Book Character Map Launcher
echo ====================================
echo.

echo [1/4] Checking Node.js...
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js not found. Please install Node.js first.
    echo        https://nodejs.org/
    pause
    exit /b 1
)

echo [2/4] Stopping old processes on ports 3001, 5173, 5174...
powershell -NoProfile -Command "& {Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue | ForEach-Object {Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue}}"
powershell -NoProfile -Command "& {Get-NetTCPConnection -LocalPort 5173 -ErrorAction SilentlyContinue | ForEach-Object {Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue}}"
powershell -NoProfile -Command "& {Get-NetTCPConnection -LocalPort 5174 -ErrorAction SilentlyContinue | ForEach-Object {Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue}}"
timeout /t 2 /nobreak >nul

echo [3/4] Starting backend (port 3001)...
start "BookMap-Backend" cmd /k "cd /d "%ROOT%backend" && npm run dev"
if errorlevel 1 (
    echo [WARNING] Backend may not have started correctly.
)
timeout /t 5 /nobreak >nul

echo [4/4] Starting frontend (port 5173)...
start "BookMap-Frontend" cmd /k "cd /d "%ROOT%frontend" && npm run dev"
if errorlevel 1 (
    echo [WARNING] Frontend may not have started correctly.
)
timeout /t 5 /nobreak >nul

:: Open browser
start http://localhost:5173

echo.
echo ====================================
echo   All services started!
echo.
echo   - Backend:  http://localhost:3001
echo   - Frontend: http://localhost:5173
echo.
echo   Close the "BookMap-Backend" and
echo   "BookMap-Frontend" windows to stop.
echo ====================================
echo.
pause
