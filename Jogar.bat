@echo off
title Adivinha o Som
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0servidor.ps1" %*
echo.
pause
