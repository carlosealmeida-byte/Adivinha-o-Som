@echo off
title Adivinha o Som
cd /d "%~dp0"
REM Na primeira vez, libera o jogo para a rede (pede administrador uma unica vez)
netsh http show urlacl url=http://+:8080/ | find "+:8080" >nul
if errorlevel 1 (
  echo Liberando o jogo para os amigos na rede. Aceite o pedido de administrador...
  powershell -NoProfile -Command "Start-Process -FilePath '%~dp0Liberar-rede.bat' -ArgumentList 'auto' -Verb RunAs -Wait"
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0servidor.ps1" %*
echo.
pause
