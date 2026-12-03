# Adivinha o Som - atualizacao automatica (chamado pelo Jogar.bat)
# Confere a ultima versao no GitHub. Se tiver uma nova, baixa o .zip e troca os arquivos do jogo.
# A pasta "musicas" e as configuracoes (salvas no navegador) nao sao mexidas.
# Antes de trocar, guarda a versao atual em "backup\v<versao>". Se a troca falhar, volta sozinho.
# Com uma sala aberta (outra janela do jogo rodando), nao atualiza e avisa para fechar e abrir de novo.
# Codigos de saida: 0 = nada mudou, 10 = atualizou (o Jogar.bat reabre com a versao nova).
param([switch]$SoConferir)

$ErrorActionPreference = 'Stop'
$Repo = 'carlosealmeida-byte/Adivinha-o-Som'
$Root = [IO.Path]::GetFullPath($PSScriptRoot)

if (Test-Path (Join-Path $Root 'nao-atualizar.txt')) { exit 0 }

function Parse-Ver([string]$s) {
  $s = ($s -replace '^[vV]', '').Trim()
  try { return [version]$s } catch { return $null }
}

$local = $null
try { $local = Parse-Ver (Get-Content (Join-Path $Root 'VERSION') -Raw) } catch {}
if (-not $local) { Write-Host 'Nao achei o arquivo VERSION: pulando a atualizacao.'; exit 0 }
Write-Host "Conferindo se tem versao nova (voce tem a v$local)..."

[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$UA = @{ 'User-Agent' = 'Adivinha-o-Som-atualizador' }

# Ultima versao publicada. Primeiro pela API do GitHub (traz o SHA-256 do .zip).
# Se a API recusar (limite de 60 consultas por hora por internet) ou falhar, pergunta direto
# para a pagina de versoes do GitHub, que nao tem esse limite.
$tag = $null; $zipUrl = $null; $digest = $null; $motivo = ''
try {
  $rel = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers ($UA + @{ 'Accept' = 'application/vnd.github+json' }) -TimeoutSec 8
  $asset = $rel.assets | Where-Object { $_.name -like 'Adivinha-o-Som-*.zip' } | Select-Object -First 1
  if ($rel.tag_name -and $asset) { $tag = $rel.tag_name; $zipUrl = $asset.browser_download_url; $digest = $asset.digest }
} catch {
  $code = 0; try { $code = [int]$_.Exception.Response.StatusCode } catch {}
  $motivo = if ($code -eq 403 -or $code -eq 429) { 'limite de consultas do GitHub' } else { $_.Exception.Message }
}
if (-not $tag) {
  try {
    $r = Invoke-WebRequest -Uri "https://github.com/$Repo/releases/latest" -Headers $UA -UseBasicParsing -TimeoutSec 10
    $final = $null
    try { $final = $r.BaseResponse.ResponseUri.AbsoluteUri } catch {}
    if (-not $final) { try { $final = $r.BaseResponse.RequestMessage.RequestUri.AbsoluteUri } catch {} }
    if ($final -match '/releases/tag/(v[0-9][0-9.]*)$') {
      $tag = $Matches[1]
      $zipUrl = "https://github.com/$Repo/releases/download/$tag/Adivinha-o-Som-$tag.zip"
    }
  } catch { if (-not $motivo) { $motivo = $_.Exception.Message } }
}
if (-not $tag) {
  Write-Host "Nao consegui conferir a versao no GitHub ($motivo). Abrindo a v$local que ja esta aqui."
  exit 0
}

$remote = Parse-Ver $tag
if (-not $remote -or $remote -le $local) { Write-Host "Voce esta na versao mais nova (v$local)."; exit 0 }
Write-Host ''
Write-Host "Versao nova encontrada: v$local -> v$remote"

# Sala aberta neste PC (outra janela do Jogar.bat)? Pode ter partida rolando: nao troca nada agora
$aberta = $null
foreach ($porta in 8080..8089) {
  try {
    $info = Invoke-RestMethod -Uri "http://127.0.0.1:$porta/api/info" -TimeoutSec 1
    if ($info.server -and $info.version) { $aberta = $porta; break }
  } catch {}
}
if ($aberta) {
  Write-Host "Mas o jogo ja esta aberto em outra janela preta (sala na porta $aberta)." -ForegroundColor Yellow
  Write-Host 'Para nao atrapalhar uma partida, a atualizacao nao foi feita.' -ForegroundColor Yellow
  Write-Host 'Feche TODAS as janelas pretas do jogo e abra o Jogar.bat de novo para atualizar.' -ForegroundColor Yellow
  Write-Host ''
  exit 0
}
if ($SoConferir) { exit 10 }
Write-Host 'Baixando a atualizacao...'

$tmp = Join-Path ([IO.Path]::GetTempPath()) ("adivinha-o-som-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
  $zip = Join-Path $tmp 'jogo.zip'
  $ProgressPreference = 'SilentlyContinue'
  Invoke-WebRequest -Uri $zipUrl -OutFile $zip -Headers $UA -UseBasicParsing -TimeoutSec 120

  # Confere o arquivo baixado com o SHA-256 que o GitHub publica, quando houver
  if ($digest -and $digest -like 'sha256:*') {
    $want = $digest.Substring(7).ToLowerInvariant()
    $got = (Get-FileHash -Path $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($want -ne $got) { throw 'O arquivo baixado nao confere com o publicado. Atualizacao cancelada.' }
  }

  $out = Join-Path $tmp 'novo'
  Expand-Archive -Path $zip -DestinationPath $out -Force
  $src = Join-Path $out 'Adivinha-o-Som'
  if (-not (Test-Path (Join-Path $src 'index.html'))) { throw 'O .zip baixado nao tem o jogo dentro.' }

  # Backup da versao atual (sem musicas, backups e dados do jogador), guardando so os 2 ultimos
  $bkRoot = Join-Path $Root 'backup'
  $bk = Join-Path $bkRoot ("v$local")
  if (Test-Path $bk) { Remove-Item -LiteralPath $bk -Recurse -Force }
  New-Item -ItemType Directory -Path $bk -Force | Out-Null
  & robocopy $Root $bk /E /R:2 /W:1 /NFL /NDL /NJH /NJS /NP /XD (Join-Path $Root 'musicas') $bkRoot (Join-Path $Root 'dados') (Join-Path $Root '.git') /XF *.antigo | Out-Null
  if ($LASTEXITCODE -ge 8 -or -not (Test-Path (Join-Path $bk 'index.html'))) { throw "nao consegui fazer o backup (robocopy $LASTEXITCODE). Nada foi trocado." }
  Get-ChildItem -LiteralPath $bkRoot -Directory | Sort-Object LastWriteTime -Descending | Select-Object -Skip 2 | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
  Write-Host "Backup da v$local guardado em backup\v$local"

  # Copia tudo por cima, menos as musicas do jogador. Se falhar, volta o backup.
  # O "Adivinha o Som.exe" pode estar aberto (foi ele que chamou esta atualizacao). O Windows nao deixa
  # sobrescrever um .exe em uso, mas deixa renomear: o atual vira ".exe.antigo" e o novo entra no lugar.
  Get-ChildItem -LiteralPath $src -Filter '*.exe' -File | ForEach-Object {
    $alvo = Join-Path $Root $_.Name
    if (Test-Path -LiteralPath $alvo) {
      Remove-Item -LiteralPath ($alvo + '.antigo') -Force -ErrorAction SilentlyContinue
      Rename-Item -LiteralPath $alvo -NewName ($_.Name + '.antigo') -Force
    }
  }
  & robocopy $src $Root /E /R:2 /W:1 /NFL /NDL /NJH /NJS /NP /XD (Join-Path $src 'musicas') | Out-Null
  $copyCode = $LASTEXITCODE
  $novaVer = $null
  try { $novaVer = Parse-Ver (Get-Content (Join-Path $Root 'VERSION') -Raw) } catch {}
  if ($copyCode -ge 8 -or $novaVer -ne $remote -or -not (Test-Path (Join-Path $Root 'index.html'))) {
    Write-Host 'A troca deu errado. Voltando a versao anterior...'
    & robocopy $bk $Root /E /R:2 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "falhou e nao consegui voltar sozinho. Rode o Voltar-versao.bat. (robocopy $LASTEXITCODE)" }
    throw "falha ao copiar os arquivos (robocopy $copyCode). A v$local foi restaurada."
  }
  $leia = Join-Path $src 'musicas\LEIA-ME.txt'
  if (Test-Path $leia) {
    $md = Join-Path $Root 'musicas'
    if (-not (Test-Path $md)) { New-Item -ItemType Directory -Path $md | Out-Null }
    Copy-Item -LiteralPath $leia -Destination (Join-Path $md 'LEIA-ME.txt') -Force
  }
  Write-Host "Atualizado para a v$remote. Abrindo o jogo..."
  Write-Host ''
  exit 10
} catch {
  Write-Host ('Nao deu para atualizar agora: ' + $_.Exception.Message)
  Write-Host 'Abrindo a versao que ja esta aqui.'
  exit 0
} finally {
  try { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue } catch {}
}
