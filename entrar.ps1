param([string[]]$Hosts = @())
# Adivinha o Som - entrar no jogo de um amigo sem digitar IP.
# Tenta os enderecos conhecidos e, se nao achar, procura o jogo na rede (Wi-Fi, cabo ou Radmin VPN).
$ErrorActionPreference = 'SilentlyContinue'
$Host.UI.RawUI.WindowTitle = 'Adivinha o Som - procurando o jogo'
Write-Host ''
Write-Host '  ADIVINHA O SOM - procurando o jogo na rede...' -ForegroundColor Magenta
$found = $null

function Test-Game([string]$url) {
  try {
    $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -Uri ($url + 'api/info')
    return ($r.StatusCode -eq 200 -and $r.Content -match '"server"')
  } catch { return $false }
}

foreach ($u in $Hosts) {
  if (Test-Game $u) { $found = $u; break }
}

if (-not $found) {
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
}

if ($found) {
  Write-Host "  Achei! Abrindo $found" -ForegroundColor Green
  Start-Process $found
  Start-Sleep -Seconds 2
} else {
  Write-Host ''
  Write-Host '  Nao achei o jogo.' -ForegroundColor Yellow
  Write-Host '  Confira se quem esta hospedando abriu o Jogar.bat e se voces'
  Write-Host '  estao na mesma rede (mesmo Wi-Fi ou mesma rede no Radmin VPN).'
  Write-Host ''
  Read-Host '  Aperte Enter para fechar'
}
