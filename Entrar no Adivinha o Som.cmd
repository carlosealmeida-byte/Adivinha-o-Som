@echo off
REM Adivinha o Som - para os amigos (convidados). Mande so este arquivo para eles.
REM Dois cliques: confere a versao nova no GitHub, acha a sala do host pelo Radmin VPN e abre no navegador.
REM O jogo roda no computador do host. Sem o host com o jogo aberto, nao tem sala.
title Adivinha o Som - entrar
REM No computador do anfitriao (este .cmd dentro da pasta do jogo): abre o jogo direto, nesta mesma janela
if exist "%~dp0Adivinha o Som.exe" if exist "%~dp0index.html" ( "%~dp0Adivinha o Som.exe" & exit /b )
set "ADOS_DIR=%LOCALAPPDATA%\Adivinha o Som"
if not exist "%ADOS_DIR%" mkdir "%ADOS_DIR%"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$f = Join-Path $env:ADOS_DIR 'entrar.ps1'; $n = $f + '.novo'; try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -TimeoutSec 15 -Uri 'https://raw.githubusercontent.com/carlosealmeida-byte/Adivinha-o-Som/main/entrar.ps1' -OutFile $n; if ((Get-Content -Raw $n) -match 'ADIVINHA-O-SOM') { Move-Item -Force $n $f; Write-Host '  Versao conferida: voce esta com a ultima.' -ForegroundColor Green } else { throw 'arquivo estranho' } } catch { Remove-Item -Force $n -ErrorAction SilentlyContinue; Write-Host '  Nao deu para conferir a versao agora. Usando a que ja esta aqui.' -ForegroundColor Yellow }; if (-not (Test-Path $f)) { Write-Host '  Nao consegui baixar o jogo. Confira a internet e tente de novo.' -ForegroundColor Red; Read-Host '  Aperte Enter para fechar'; exit 1 }; & $f"
