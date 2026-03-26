@echo off
REM Frontend and Backend Startup Script for Windows

echo.
echo ======================================
echo Waste Zero - Integrated Start Script
echo ======================================
echo.

REM Check if running as administrator
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Administrative privileges recommended for terminal management.
    echo.
)

REM Get the script directory
set SCRIPT_DIR=%~dp0

REM Define paths
set BACKEND_DIR=%SCRIPT_DIR%backend
set FRONTEND_DIR=%SCRIPT_DIR%frontend

echo Starting Backend Server...
echo ├─ Location: %BACKEND_DIR%
echo ├─ Port: 5000
echo └─ Command: npm start
echo.

REM Start Backend in new window
start "Waste Zero Backend" cmd /k "cd /d %BACKEND_DIR% && npm start"

timeout /t 3 /nobreak

echo Starting Frontend Dev Server...
echo ├─ Location: %FRONTEND_DIR%
echo ├─ Port: 5173
echo └─ Command: npm run dev
echo.

REM Start Frontend in new window
start "Waste Zero Frontend" cmd /k "cd /d %FRONTEND_DIR% && npm run dev"

echo.
echo ======================================
echo ✅ Both servers starting!
echo ======================================
echo.
echo Frontend:  http://localhost:5173
echo Backend:   http://localhost:5000
echo API:       http://localhost:5000/api
echo.
echo Press Ctrl+C in either window to stop the server.
echo Close the windows when done.
echo.

REM Keep this window open
cmd /k
