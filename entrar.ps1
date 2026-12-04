param([switch]$Rapido)
# Adivinha o Som - acha a sala do anfitrião na rede (Radmin VPN, Wi-Fi ou cabo) e abre no navegador.
# Marca usada pelo .cmd para conferir o download: ADIVINHA-O-SOM
#
# Roda de três jeitos:
#  - pelo "Entrar no Adivinha o Som.cmd" dos amigos, que baixa a última versão deste arquivo (ADOS_DIR definido).
#    Fica procurando até o anfitrião abrir o jogo. A = ser o anfitrião desta vez (baixa o jogo e abre a sala).
#  - pelo Adivinha o Som.exe da pasta do jogo com -Rapido: procura uns segundos; se ninguém abriu a sala,
#    sai com 30 e o .exe abre a sala neste computador (é assim que o dono vira o anfitrião sem perguntar nada).
#  - pelo Adivinha o Som.exe quando dados\papel.txt diz "convidado": igual ao .cmd; A sai com 20 e o .exe abre a sala.
# Saídas: 0 = achou e abriu o navegador, 20 = ser o anfitrião desta vez, 30 = não achou (modo -Rapido).
$ErrorActionPreference = 'SilentlyContinue'
$Root = $PSScriptRoot
$Host.UI.RawUI.WindowTitle = 'Adivinha o Som'
$dados = if ($env:ADOS_DIR) { $env:ADOS_DIR } else { Join-Path $Root 'dados' }
$hostFile = Join-Path $dados 'host.txt'

function Test-Game([string]$url) {
  try {
    $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -Uri ($url + 'api/info')
    return ($r.StatusCode -eq 200 -and $r.Content -match '"server"')
  } catch { return $false }
}

function To-Url([string]$t) {
  $t = $t.Trim()
  if (-not $t) { return $null }
  if ($t -notmatch '^https?://') { $t = 'http://' + $t }
  if ($t -notmatch '^https?://[^/]+:\d+') { $t = ($t.TrimEnd('/')) + ':8080' }
  return ($t.TrimEnd('/') + '/')
}

# Pergunta na rede quem está com a sala aberta (o servidor do anfitrião responde na porta 47811)
function Find-Broadcast([int]$tries) {
  $targets = New-Object System.Collections.ArrayList
  [void]$targets.Add('255.255.255.255')
  foreach ($nic in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
    if ($nic.OperationalStatus -ne 'Up') { continue }
    foreach ($ua in $nic.GetIPProperties().UnicastAddresses) {
      if ($ua.Address.AddressFamily -ne 'InterNetwork' -or -not $ua.IPv4Mask) { continue }
      $ip = $ua.Address.GetAddressBytes(); $mask = $ua.IPv4Mask.GetAddressBytes()
      $b = New-Object byte[] 4
      for ($i = 0; $i -lt 4; $i++) { $b[$i] = [byte]($ip[$i] -bor (255 -bxor $mask[$i])) }
      [void]$targets.Add(([System.Net.IPAddress]$b).ToString())
    }
  }
  $found = $null
  $udp = New-Object System.Net.Sockets.UdpClient
  $udp.EnableBroadcast = $true
  $udp.Client.ReceiveTimeout = 700
  $msg = [Text.Encoding]::ASCII.GetBytes('ADIVINHA-O-SOM?')
  for ($try = 0; $try -lt $tries -and -not $found; $try++) {
    foreach ($t in $targets) {
      try { [void]$udp.Send($msg, $msg.Length, (New-Object System.Net.IPEndPoint([System.Net.IPAddress]::Parse($t), 47811))) } catch {}
    }
    try {
      $ep = New-Object System.Net.IPEndPoint([System.Net.IPAddress]::Any, 0)
      $data = $udp.Receive([ref]$ep)
      $txt = [Text.Encoding]::ASCII.GetString($data)
      if ($txt -match '^ADIVINHA-O-SOM:(\d+)$') {
        $u = 'http://' + $ep.Address.ToString() + ':' + $Matches[1] + '/'
        if (Test-Game $u) { $found = $u }
      }
    } catch {}
  }
  $udp.Close()
  return $found
}

function Find-Game([int]$tries) {
  if (Test-Path $hostFile) {
    $u = To-Url ((Get-Content $hostFile -TotalCount 1) -as [string])
    if ($u -and (Test-Game $u)) { return $u }
  }
  return (Find-Broadcast $tries)
}

function Save-Host([string]$u) {
  if (-not (Test-Path $dados)) { New-Item -ItemType Directory -Path $dados | Out-Null }
  Set-Content -Path $hostFile -Value $u -Encoding ASCII
}

function Open-Game([string]$u) {
  Save-Host $u
  Write-Host ''
  Write-Host "  Achei! Abrindo $u" -ForegroundColor Green
  Start-Process $u
  Start-Sleep -Seconds 2
  exit 0
}

# Ser o anfitrião desta vez pelo .cmd: baixa o jogo inteiro (só na primeira vez) e abre a sala
function Host-FromCmd {
  $jogo = Join-Path $dados 'jogo\Adivinha-o-Som'
  $exe = Join-Path $jogo 'Adivinha o Som.exe'
  if (-not (Test-Path $exe)) {
    Write-Host ''
    Write-Host '  Baixando o jogo para abrir a sala aqui (só na primeira vez)...' -ForegroundColor Cyan
    try {
      [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
      $rel = Invoke-RestMethod -UseBasicParsing -TimeoutSec 20 -Uri 'https://api.github.com/repos/carlosealmeida-byte/Adivinha-o-Som/releases/latest'
      $asset = @($rel.assets | Where-Object { $_.name -like '*.zip' })[0]
      if (-not $asset) { throw 'a versão nova não tem o .zip' }
      $zip = Join-Path $dados 'jogo.zip'
      Invoke-WebRequest -UseBasicParsing -TimeoutSec 120 -Uri $asset.browser_download_url -OutFile $zip
      Expand-Archive -Path $zip -DestinationPath (Join-Path $dados 'jogo') -Force -ErrorAction Stop
      Remove-Item -Force $zip
    } catch {
      Write-Host ('  Não deu para baixar o jogo: ' + $_.Exception.Message) -ForegroundColor Red
      return
    }
    if (-not (Test-Path $exe)) { Write-Host '  O jogo baixado veio incompleto.' -ForegroundColor Red; return }
  }
  $env:ADOS_HOSPEDAR = '1'
  & $exe
  exit 0
}

# Modo rápido (.exe da pasta do jogo): alguém já abriu a sala? Entra nela. Se não, este computador é o anfitrião.
if ($Rapido) {
  Write-Host ''
  Write-Host '  Conferindo se alguém já abriu a sala na rede...' -ForegroundColor DarkGray
  $found = Find-Game 3
  if ($found) { Open-Game $found }
  exit 30
}

Write-Host ''
Write-Host '  ADIVINHA O SOM - procurando o jogo do anfitrião na rede...' -ForegroundColor Magenta
$avisou = $false
while ($true) {
  $found = Find-Game 4
  if ($found) { Open-Game $found }
  if (-not $avisou) {
    $avisou = $true
    Write-Host ''
    Write-Host '  Ainda não achei. Esta janela fica procurando e o navegador abre sozinho'
    Write-Host '  assim que o anfitrião abrir o Adivinha o Som.'
    Write-Host ''
    Write-Host '  Confira: o Radmin VPN está ligado e você está na mesma rede que ele?' -ForegroundColor Yellow
    Write-Host ''
    Write-Host '  (Aperte A para ser você o anfitrião desta vez.)' -ForegroundColor DarkGray
    Write-Host '  (Aperte I para digitar o IP do anfitrião no Radmin.)' -ForegroundColor DarkGray
  }
  # Espera um pouco olhando o teclado
  for ($k = 0; $k -lt 20; $k++) {
    $key = $null
    try { if ([Console]::KeyAvailable) { $key = [Console]::ReadKey($true) } } catch {}
    if ($key) {
      $c = [string]$key.KeyChar
      if ($c -match '^[aA]$') {
        if ($env:ADOS_DIR) { Host-FromCmd } else { exit 20 }
      }
      if ($c -match '^[iI]$') {
        $r = (Read-Host '  IP do anfitrião no Radmin (ex.: 26.12.34.56)').Trim()
        $u = To-Url $r
        if ($u -and (Test-Game $u)) { Open-Game $u }
        if ($r) { Write-Host "  Não achei o jogo em $r. Continuo procurando..." -ForegroundColor Yellow }
      }
    }
    Start-Sleep -Milliseconds 100
  }
}
