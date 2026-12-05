@echo off
REM Fecha o Adivinha o Som que ficou aberto (inclusive minimizado ou aberto com o Windows).
REM Use se o instalador reclamar que o jogo esta aberto.
taskkill /F /T /IM "Adivinha o Som.exe"
echo.
echo Pronto. Agora pode abrir o Adivinha-o-Som.exe de novo.
pause
