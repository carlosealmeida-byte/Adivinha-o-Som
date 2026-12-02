# Adivinha o Som - atualizacao automatica (chamado pelo Jogar.bat)
# Confere a ultima versao no GitHub. Se tiver uma nova, baixa o .zip e troca os arquivos do jogo.
# A pasta "musicas" e as configuracoes (salvas no navegador) nao sao mexidas.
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
if (-not $local) { exit 0 }

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $headers = @{ 'User-Agent' = 'Adivinha-o-Som-atualizador'; 'Accept' = 'application/vnd.github+json' }
  $rel = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -Headers $headers -TimeoutSec 6
} catch {
  Write-Host 'Sem internet ou GitHub fora do ar: abrindo a versao que ja esta aqui.'
  exit 0
}

$remote = Parse-Ver $rel.tag_name
if (-not $remote -or $remote -le $local) { Write-Host "Voce esta na versao mais nova (v$local)."; exit 0 }

$asset = $rel.assets | Where-Object { $_.name -like 'Adivinha-o-Som-*.zip' } | Select-Object -First 1
if (-not $asset) { exit 0 }
Write-Host ''
Write-Host "Versao nova encontrada: v$local -> v$remote"
if ($SoConferir) { exit 10 }
Write-Host 'Baixando a atualizacao...'

$tmp = Join-Path ([IO.Path]::GetTempPath()) ("adivinha-o-som-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
  $zip = Join-Path $tmp 'jogo.zip'
  $ProgressPreference = 'SilentlyContinue'
  Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $zip -Headers @{ 'User-Agent' = 'Adivinha-o-Som-atualizador' } -UseBasicParsing -TimeoutSec 120

  # Confere o arquivo baixado com o SHA-256 que o GitHub publica, quando houver
  if ($asset.digest -and $asset.digest -like 'sha256:*') {
    $want = $asset.digest.Substring(7).ToLowerInvariant()
    $got = (Get-FileHash -Path $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($want -ne $got) { throw 'O arquivo baixado nao confere com o publicado. Atualizacao cancelada.' }
  }

  $out = Join-Path $tmp 'novo'
  Expand-Archive -Path $zip -DestinationPath $out -Force
  $src = Join-Path $out 'Adivinha-o-Som'
  if (-not (Test-Path (Join-Path $src 'index.html'))) { throw 'O .zip baixado nao tem o jogo dentro.' }

  # Copia tudo por cima, menos as musicas do jogador
  & robocopy $src $Root /E /R:2 /W:1 /NFL /NDL /NJH /NJS /NP /XD (Join-Path $src 'musicas') | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "falha ao copiar os arquivos (robocopy $LASTEXITCODE)" }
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
