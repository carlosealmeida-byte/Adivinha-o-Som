param([string[]]$Hosts = @())
# Adivinha o Som - convidado: acha a sala do host na rede (Radmin VPN, Wi-Fi ou cabo) e abre no navegador.
# O convidado nunca abre uma sala propria. Se o host ainda nao abriu o jogo, espera e tenta de novo.
# Roda de dois jeitos:
#  - pelo "Entrar no Adivinha o Som.cmd" dos amigos, que baixa a ultima versao deste arquivo (ADOS_DIR definido)
#  - pelo Adivinha o Som.exe da pasta do jogo, quando dados\papel.txt diz "convidado"
#    (saida 20: a pessoa disse que este computador e o host, e o .exe abre a sala aqui)
$ErrorActionPreference = 'SilentlyContinue'
$Root = $PSScriptRoot
$Host.UI.RawUI.WindowTitle = 'Adivinha o Som - procurando a sala do host'
$dados = if ($env:ADOS_DIR) { $env:ADOS_DIR } else { Join-Path $Root 'dados' }
$podeHost = (-not $env:ADOS_DIR) -and (Test-Path (Join-Path $Root 'servidor.ps1'))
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

# Pergunta na rede quem esta com a sala aberta (o servidor do host responde na porta 47811)
function Find-Broadcast {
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
  for ($try = 0; $try -lt 4 -and -not $found; $try++) {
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

function Find-Game {
  $list = @($Hosts)
  if (Test-Path $hostFile) { $list = @((Get-Content $hostFile -TotalCount 1).Trim()) + $list }
  foreach ($u in $list) { $u = To-Url $u; if ($u -and (Test-Game $u)) { return $u } }
  return (Find-Broadcast)
}

while ($true) {
  Write-Host ''
  Write-Host '  ADIVINHA O SOM - procurando a sala do host...' -ForegroundColor Magenta
  $found = Find-Game
  if ($found) {
    if (-not (Test-Path $dados)) { New-Item -ItemType Directory -Path $dados | Out-Null }
    Set-Content -Path $hostFile -Value $found -Encoding ASCII
    Write-Host "  Achei! Abrindo $found" -ForegroundColor Green
    Start-Process $found
    Start-Sleep -Seconds 2
    exit 0
  }
  Write-Host ''
  Write-Host '  A sala do host ainda nao esta aberta.' -ForegroundColor Yellow
  Write-Host '  So da para jogar com o host com o Adivinha o Som aberto. Confira tambem'
  Write-Host '  se voces estao na mesma rede no Radmin VPN (o host aparece ligado la).'
  Write-Host ''
  Write-Host '  Enter ............ tentar de novo'
  Write-Host '  IP do host ....... digite o IP dele no Radmin (ex.: 26.12.34.56) e Enter'
  if ($podeHost) { Write-Host '  H ................ este computador e o do host (abre a sala aqui)' }
  $r = (Read-Host '  ').Trim()
  if ($podeHost -and $r -match '^[hH]$') {
    if (-not (Test-Path $dados)) { New-Item -ItemType Directory -Path $dados | Out-Null }
    Set-Content -Path (Join-Path $dados 'papel.txt') -Value @('host', 'Este computador abre o jogo como host. Apague este arquivo para escolher de novo.') -Encoding ASCII
    exit 20
  }
  if ($r) {
    $u = To-Url $r
    if ($u -and (Test-Game $u)) {
      if (-not (Test-Path $dados)) { New-Item -ItemType Directory -Path $dados | Out-Null }
      Set-Content -Path $hostFile -Value $u -Encoding ASCII
    } else {
      Write-Host "  Nao achei o jogo em $r." -ForegroundColor Yellow
    }
  }
}
