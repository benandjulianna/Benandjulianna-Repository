@echo off
title Ben & Julianna - Post Studio
cd /d "%~dp0"
echo Starting Post Studio...
echo Close this window when you're finished writing.
start "" cmd /c "timeout /t 1 /nobreak >nul & start http://localhost:8000/admin.html"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0preview.ps1"
