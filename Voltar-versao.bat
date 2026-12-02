@echo off
title Adivinha o Som - voltar para a versao anterior
cd /d "%~dp0"
REM Volta o jogo para a versao guardada antes da ultima atualizacao (pasta backup).
REM As musicas, os personagens salvos e as configuracoes nao sao mexidos.
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$r = '%~dp0'.TrimEnd('\'); $b = Join-Path $r 'backup';" ^
  "$v = Get-ChildItem -LiteralPath $b -Directory -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1;" ^
  "if (-not $v) { Write-Host 'Nao tem backup ainda. Ele e criado na proxima atualizacao.'; exit 1 }" ^
  "try { $null = Invoke-RestMethod -Uri 'http://127.0.0.1:8080/api/info' -TimeoutSec 2; Write-Host 'Feche a janela do Jogar.bat antes (a sala esta aberta).'; exit 1 } catch {}" ^
  "Write-Host ('Voltando para a ' + $v.Name + '...');" ^
  "& robocopy $v.FullName $r /E /R:2 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null;" ^
  "if ($LASTEXITCODE -ge 8) { Write-Host 'Nao deu para copiar. Feche o jogo e tente de novo.'; exit 1 }" ^
  "Set-Content -LiteralPath (Join-Path $r 'nao-atualizar.txt') -Value 'Criado pelo Voltar-versao.bat. Apague este arquivo para o Jogar.bat voltar a atualizar sozinho.';" ^
  "Write-Host ('Pronto: o jogo voltou para a ' + $v.Name + '. Ele nao vai se atualizar sozinho ate voce apagar o arquivo nao-atualizar.txt.')"
echo.
pause
