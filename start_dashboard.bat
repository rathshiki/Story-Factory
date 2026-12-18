@echo off
setlocal
chcp 65001 >nul
title Story Video Factory - Dashboard Launcher

set "ROOT_DIR=%~dp0"
set "WEB_DIR=%ROOT_DIR%web-ui"

echo "%ROOT_DIR%" | findstr /I /C:"My Drive" /C:"GoogleDrive" >nul
if %errorlevel% equ 0 (
    echo [ERROR] Detected Google Drive virtual folder: "%ROOT_DIR%"
    echo Google Drive ^(K:\^) does not support "npm install" inside node_modules ^(causes TAR_ENTRY_ERROR^).
    echo.
    echo Please run from your local SSD instead, e.g.:
    echo   D:\Story-video-factory\start_dashboard.bat
    echo And use sync_gdrive.bat to sync data back and forth with Google Drive.
    pause
    exit /b 1
)

if not exist "%WEB_DIR%\package.json" (
    echo [ERROR] Cannot find web-ui\package.json in "%ROOT_DIR%"
    pause
    exit /b 1
)

if not exist "%WEB_DIR%\node_modules" (
    echo Installing web-ui dependencies...
    pushd "%WEB_DIR%"
    call npm install
    popd
)

powershell -NoProfile -Command "try { (New-Object Net.Sockets.TcpClient('127.0.0.1', 5173)).Close(); exit 0 } catch { exit 1 }"
if %errorlevel% neq 0 (
    echo Starting Story Video Factory Web Dashboard...
    start "Story Video Factory Server" /D "%WEB_DIR%" cmd /k "npm run dev"
    echo Waiting for http://localhost:5173/ to become ready...
    powershell -NoProfile -Command "for ($i=0; $i -lt 30; $i++) { try { (New-Object Net.Sockets.TcpClient('127.0.0.1', 5173)).Close(); exit 0 } catch { Start-Sleep -Milliseconds 500 } }; exit 1"
) else (
    echo Dashboard server is already running on http://localhost:5173/
)

echo Opening browser at http://localhost:5173/ ...
start "" "http://localhost:5173/"
endlocal
