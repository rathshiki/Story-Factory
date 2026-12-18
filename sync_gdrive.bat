@echo off
setlocal
chcp 65001 >nul
title Story Video Factory - Google Drive Sync

set "ROOT_DIR=%~dp0"
cd /d "%ROOT_DIR%"

echo ==================================================
echo  Story Video Factory - Sync with Google Drive
echo ==================================================
python scripts\sync_gdrive.py --direction both --scope all
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Sync failed. Make sure Google Drive for Desktop is running at K:\My Drive\Story-video-factory
)
echo.
pause
endlocal
