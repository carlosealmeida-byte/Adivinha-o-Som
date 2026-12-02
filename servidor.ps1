# Adivinha o Som - servidor local (Windows PowerShell 5.1+)
# Serve o jogo, a pasta "musicas" e a sala compartilhada para quem estiver na mesma rede (Wi-Fi, cabo ou Radmin VPN).
param([int]$Port = 8080, [switch]$NoBrowser)

$ErrorActionPreference = 'Stop'
$Root = [IO.Path]::GetFullPath($PSScriptRoot)
$MusicDir = Join-Path $Root 'musicas'
if (-not (Test-Path $MusicDir)) { New-Item -ItemType Directory -Path $MusicDir | Out-Null }

$Version = '?'
try { $Version = (Get-Content (Join-Path $Root 'VERSION') -Raw).Trim() } catch {}

$Mime = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'
  '.svg' = 'image/svg+xml'; '.ico' = 'image/x-icon'; '.webp' = 'image/webp'; '.gif' = 'image/gif'
  '.mp3' = 'audio/mpeg'; '.m4a' = 'audio/mp4'; '.aac' = 'audio/aac'; '.ogg' = 'audio/ogg'; '.opus' = 'audio/ogg'
  '.wav' = 'audio/wav'; '.flac' = 'audio/flac'; '.webm' = 'audio/webm'; '.txt' = 'text/plain; charset=utf-8'; '.md' = 'text/plain; charset=utf-8'
}
$AudioExt = @('.mp3', '.m4a', '.aac', '.ogg', '.opus', '.wav', '.flac', '.webm')

$script:StateVer = 0
$script:StateData = 'null'
# Pedidos dos convidados (chute, voto, a propria linha...). So o host le e aplica.
$script:ActNext = 0
$script:Actions = New-Object System.Collections.ArrayList

function NowMs { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }

# ---------- Contas (usuario e senha), salvas em dados\contas.json neste PC ----------
# Mesmo formato do servidor.py: PBKDF2-SHA256 com 100.000 rodadas e sal aleatorio.
$AccountsFile = Join-Path $Root 'dados\contas.json'
$script:Fails = @{}
function Load-Accounts {
  $h = @{}
  if (Test-Path $AccountsFile) {
    try {
      $o = [IO.File]::ReadAllText($AccountsFile, [Text.Encoding]::UTF8) | ConvertFrom-Json
      foreach ($p in $o.PSObject.Properties) { $h[$p.Name] = $p.Value }
    } catch {}
  }
  return $h
}
function Save-Accounts($h) {
  $dd = Join-Path $Root 'dados'
  if (-not (Test-Path $dd)) { New-Item -ItemType Directory -Path $dd | Out-Null }
  $obj = New-Object PSObject
  foreach ($k in $h.Keys) { $obj | Add-Member -NotePropertyName $k -NotePropertyValue $h[$k] }
  $json = ConvertTo-Json -InputObject $obj -Depth 6 -Compress
  [IO.File]::WriteAllText($AccountsFile + '.tmp', $json, (New-Object Text.UTF8Encoding($false)))
  Move-Item -LiteralPath ($AccountsFile + '.tmp') -Destination $AccountsFile -Force
}
function Hex([byte[]]$b) { return (($b | ForEach-Object { $_.ToString('x2') }) -join '') }
function Hash-Password([string]$pw, [string]$saltHex) {
  $salt = New-Object byte[] ($saltHex.Length / 2)
  for ($i = 0; $i -lt $salt.Length; $i++) { $salt[$i] = [Convert]::ToByte($saltHex.Substring($i * 2, 2), 16) }
  $kdf = New-Object Security.Cryptography.Rfc2898DeriveBytes($pw, $salt, 100000, [Security.Cryptography.HashAlgorithmName]::SHA256)
  $out = Hex $kdf.GetBytes(32); $kdf.Dispose(); return $out
}
function Random-Hex([int]$n) {
  $b = New-Object byte[] $n
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($b); $rng.Dispose()
  return Hex $b
}
function New-Token($acc) {
  $t = Random-Hex 24
  $list = @(@($acc.tokens) + @($t) | Where-Object { $_ })
  if ($list.Count -gt 8) { $list = $list[($list.Count - 8)..($list.Count - 1)] }
  $acc | Add-Member -NotePropertyName tokens -NotePropertyValue @($list) -Force
  return $t
}
function Account-ByToken([string]$tok) {
  if (-not $tok -or $tok.Length -gt 80) { return $null }
  $h = Load-Accounts
  foreach ($k in $h.Keys) { if (@($h[$k].tokens) -contains $tok) { return $k } }
  return $null
}
function Json-Str([string]$s) { return (ConvertTo-Json -InputObject $s -Compress) }
function Accounts-Post($ctx, [string]$path, [bool]$isHost) {
  $req = $ctx.Request
  $reader = New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)
  $body = $reader.ReadToEnd(); $reader.Dispose()
  if ($body.Length -gt 64KB) { Send-Text $ctx '{"error":"pedido invalido"}' -status 400; return }
  try { $d = $body | ConvertFrom-Json } catch { Send-Text $ctx '{"error":"pedido invalido"}' -status 400; return }
  $uid = ([string]$d.id).Trim().ToLowerInvariant().TrimStart('@')
  $pw = [string]$d.senha
  $accs = Load-Accounts
  $ip = $req.RemoteEndPoint.Address.ToString()
  switch ($path) {
    '/api/contas/criar' {
      $name = ([string]$d.name).Trim(); if ($name.Length -gt 24) { $name = $name.Substring(0, 24) }
      if ($uid -notmatch '^[a-z0-9_.]{3,17}$') { Send-Text $ctx (ConvertTo-Json @{ error = 'O @usuario precisa ter de 3 a 17 letras minusculas, numeros, ponto ou _.' } -Compress) -status 400; return }
      if ($pw.Length -lt 4 -or $pw.Length -gt 100) { Send-Text $ctx (ConvertTo-Json @{ error = 'A senha precisa ter pelo menos 4 caracteres.' } -Compress) -status 400; return }
      if ($accs.ContainsKey($uid)) { Send-Text $ctx (ConvertTo-Json @{ error = 'Esse @usuario ja existe. Escolha outro ou entre com a senha dele.' } -Compress) -status 409; return }
      if (-not $name) { $name = $uid }
      $salt = Random-Hex 16
      $acc = [pscustomobject]@{ id = $uid; name = $name; salt = $salt; iter = 100000; hash = (Hash-Password $pw $salt); created = (NowMs); tokens = @() }
      $tok = New-Token $acc
      $accs[$uid] = $acc; Save-Accounts $accs
      Send-Text $ctx ('{"ok":true,"id":' + (Json-Str $uid) + ',"name":' + (Json-Str $name) + ',"token":"' + $tok + '"}'); return
    }
    '/api/contas/entrar' {
      $now = NowMs
      $recent = @($script:Fails[$ip] | Where-Object { $_ -and ($now - $_) -lt 60000 })
      $script:Fails[$ip] = $recent
      if ($recent.Count -ge 8) { Send-Text $ctx (ConvertTo-Json @{ error = 'Muitas senhas erradas. Espere um minuto.' } -Compress) -status 429; return }
      $acc = $accs[$uid]
      if (-not $acc -or (Hash-Password $pw ([string]$acc.salt)) -ne [string]$acc.hash) {
        $script:Fails[$ip] = @($recent) + @($now)
        Send-Text $ctx (ConvertTo-Json @{ error = 'Usuario ou senha errados.' } -Compress) -status 401; return
      }
      $tok = New-Token $acc
      Save-Accounts $accs
      Send-Text $ctx ('{"ok":true,"id":' + (Json-Str $uid) + ',"name":' + (Json-Str ([string]$acc.name)) + ',"token":"' + $tok + '"}'); return
    }
    '/api/contas/sair' {
      $tok = [string]$req.Headers['X-Conta']
      foreach ($k in @($accs.Keys)) { if (@($accs[$k].tokens) -contains $tok) { $accs[$k] | Add-Member -NotePropertyName tokens -NotePropertyValue @(@($accs[$k].tokens) | Where-Object { $_ -ne $tok }) -Force } }
      Save-Accounts $accs
      Send-Text $ctx '{"ok":true}'; return
    }
    '/api/contas/apagar' {
      if (-not $isHost) { Send-Text $ctx '{"error":"so quem hospeda"}' -status 403; return }
      $accs.Remove($uid); Save-Accounts $accs
      Send-Text $ctx '{"ok":true}'; return
    }
  }
  Send-Text $ctx 'nao encontrado' 'text/plain; charset=utf-8' 404
}

function Get-LanAddresses {
  $list = New-Object System.Collections.ArrayList
  foreach ($nic in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
    if ($nic.OperationalStatus -ne 'Up') { continue }
    if ($nic.NetworkInterfaceType -eq 'Loopback') { continue }
    foreach ($ua in $nic.GetIPProperties().UnicastAddresses) {
      if ($ua.Address.AddressFamily -ne 'InterNetwork') { continue }
      $ip = $ua.Address.ToString()
      if ($ip.StartsWith('169.254.')) { continue }
      [void]$list.Add([pscustomobject]@{ name = $nic.Name; ip = $ip })
    }
  }
  return ,$list
}

function Send-Bytes($ctx, [byte[]]$bytes, [string]$type, [int]$status = 200) {
  $res = $ctx.Response
  $res.StatusCode = $status
  $res.ContentType = $type
  $res.Headers['Cache-Control'] = 'no-store'
  $res.ContentLength64 = $bytes.Length
  if ($ctx.Request.HttpMethod -ne 'HEAD' -and $bytes.Length -gt 0) { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
  $res.OutputStream.Close()
}

function Send-Text($ctx, [string]$text, [string]$type = 'application/json; charset=utf-8', [int]$status = 200) {
  Send-Bytes $ctx ([Text.Encoding]::UTF8.GetBytes($text)) $type $status
}

function Send-File($ctx, [string]$path) {
  $ext = [IO.Path]::GetExtension($path).ToLowerInvariant()
  $type = $Mime[$ext]; if (-not $type) { $type = 'application/octet-stream' }
  $res = $ctx.Response
  $fs = [IO.File]::Open($path, 'Open', 'Read', 'ReadWrite')
  try {
    $total = $fs.Length
    $start = 0L; $end = $total - 1
    $range = $ctx.Request.Headers['Range']
    $res.Headers['Accept-Ranges'] = 'bytes'
    $res.ContentType = $type
    $res.Headers['Cache-Control'] = 'no-cache'
    if ($range -and $range -match '^bytes=(\d*)-(\d*)$') {
      if ($Matches[1] -ne '') { $start = [int64]$Matches[1]; if ($Matches[2] -ne '') { $end = [int64]$Matches[2] } else { $end = [Math]::Min($total - 1, $start + 2MB - 1) } }
      elseif ($Matches[2] -ne '') { $start = [Math]::Max(0, $total - [int64]$Matches[2]) }
      if ($end -ge $total) { $end = $total - 1 }
      if ($start -gt $end) {
        $res.StatusCode = 416; $res.Headers['Content-Range'] = "bytes */$total"; $res.OutputStream.Close(); return
      }
      $res.StatusCode = 206
      $res.Headers['Content-Range'] = "bytes $start-$end/$total"
    } else { $res.StatusCode = 200 }
    $len = $end - $start + 1
    $res.ContentLength64 = $len
    if ($ctx.Request.HttpMethod -ne 'HEAD') {
      [void]$fs.Seek($start, 'Begin')
      $buf = New-Object byte[] 65536
      $left = $len
      while ($left -gt 0) {
        $n = $fs.Read($buf, 0, [int][Math]::Min($buf.Length, $left))
        if ($n -le 0) { break }
        $res.OutputStream.Write($buf, 0, $n)
        $left -= $n
      }
    }
    $res.OutputStream.Close()
  } finally { $fs.Dispose() }
}

function Get-MusicList {
  $items = New-Object System.Collections.ArrayList
  $prefix = $MusicDir.TrimEnd('\') + '\'
  foreach ($f in (Get-ChildItem -LiteralPath $MusicDir -Recurse -File -ErrorAction SilentlyContinue)) {
    if ($AudioExt -notcontains $f.Extension.ToLowerInvariant()) { continue }
    [void]$items.Add($f.FullName.Substring($prefix.Length).Replace('\', '/'))
  }
  return (ConvertTo-Json -InputObject @($items) -Compress)
}

function Handle($ctx) {
  $req = $ctx.Request
  $path = [Uri]::UnescapeDataString($req.Url.AbsolutePath)
  # Quem hospeda e o computador onde o servidor roda (abre pelo 127.0.0.1)
  $isHost = [System.Net.IPAddress]::IsLoopback($req.RemoteEndPoint.Address)

  if ($path.StartsWith('/api/contas/') -and $req.HttpMethod -eq 'POST') { Accounts-Post $ctx $path $isHost; return }
  if ($path -eq '/api/contas') {
    $accs = Load-Accounts
    $me = Account-ByToken ([string]$req.Headers['X-Conta'])
    $items = @($accs.Keys | ForEach-Object { '{"id":' + (Json-Str $_) + ',"name":' + (Json-Str ([string]$accs[$_].name)) + '}' }) -join ','
    $meJson = if ($me) { Json-Str $me } else { 'null' }
    Send-Text $ctx ('{"list":[' + $items + '],"me":' + $meJson + '}'); return
  }
  if ($path -eq '/api/action' -and $req.HttpMethod -eq 'POST') {
    $reader = New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)
    $body = $reader.ReadToEnd(); $reader.Dispose()
    $t = $body.Trim()
    if ($t.Length -gt 256KB -or -not $t.StartsWith('{') -or -not $t.EndsWith('}')) { Send-Text $ctx '{"error":"pedido invalido"}' -status 400; return }
    $script:ActNext++
    $hostFlag = if ($isHost) { 'true' } else { 'false' }
    $item = $t.Substring(0, $t.Length - 1).TrimEnd()
    if ($item -ne '{') { $item += ',' }
    $acct = Account-ByToken ([string]$req.Headers['X-Conta'])
    $acctJson = if ($acct) { Json-Str $acct } else { 'null' }
    $item += '"id":' + $script:ActNext + ',"host":' + $hostFlag + ',"account":' + $acctJson + '}'
    [void]$script:Actions.Add([pscustomobject]@{ id = $script:ActNext; json = $item })
    while ($script:Actions.Count -gt 300) { $script:Actions.RemoveAt(0) }
    Send-Text $ctx ('{"ok":true,"id":' + $script:ActNext + '}'); return
  }
  if ($path -eq '/api/actions') {
    if (-not $isHost) { Send-Text $ctx '{"error":"so quem hospeda"}' -status 403; return }
    $since = 0; [void][int]::TryParse([string]$req.QueryString['since'], [ref]$since)
    $list = @($script:Actions | Where-Object { $_.id -gt $since } | ForEach-Object { $_.json }) -join ','
    Send-Text $ctx ('{"last":' + $script:ActNext + ',"list":[' + $list + ']}'); return
  }

  # Backup dos personagens em dados\personagens.json (so o host le e grava)
  if ($path -eq '/api/backup') {
    if (-not $isHost) { Send-Text $ctx '{"error":"so quem hospeda"}' -status 403; return }
    $bf = Join-Path $Root 'dados\personagens.json'
    if ($req.HttpMethod -eq 'POST') {
      $reader = New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)
      $body = $reader.ReadToEnd(); $reader.Dispose()
      $t = $body.Trim()
      if ($t.Length -gt 4MB -or -not $t.StartsWith('{') -or -not $t.EndsWith('}')) { Send-Text $ctx '{"error":"backup invalido"}' -status 400; return }
      $dd = Join-Path $Root 'dados'
      if (-not (Test-Path $dd)) { New-Item -ItemType Directory -Path $dd | Out-Null }
      [IO.File]::WriteAllText($bf + '.tmp', $t, (New-Object Text.UTF8Encoding($false)))
      Move-Item -LiteralPath ($bf + '.tmp') -Destination $bf -Force
      Send-Text $ctx '{"ok":true}'; return
    }
    if (Test-Path $bf) { Send-Text $ctx ([IO.File]::ReadAllText($bf, [Text.Encoding]::UTF8)) } else { Send-Text $ctx 'null' }
    return
  }

  if ($path -eq '/api/info') {
    $info = [pscustomobject]@{ server = 'powershell'; version = $Version; port = $Port; addresses = @(Get-LanAddresses); now = (NowMs); host = $isHost; proto = 3; accounts = $true }
    Send-Text $ctx (ConvertTo-Json -InputObject $info -Compress -Depth 4); return
  }
  if ($path -eq '/api/state') {
    if ($req.HttpMethod -eq 'POST') {
      if (-not $isHost) { Send-Text $ctx '{"error":"so quem hospeda altera a sala"}' -status 403; return }
      $reader = New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)
      $body = $reader.ReadToEnd(); $reader.Dispose()
      $t = $body.Trim()
      if ($t.Length -gt 2MB -or -not ($t.StartsWith('{') -or $t -eq 'null')) { Send-Text $ctx '{"error":"estado invalido"}' -status 400; return }
      $script:StateVer++
      $script:StateData = $t
      Send-Text $ctx ('{"ver":' + $script:StateVer + ',"now":' + (NowMs) + '}'); return
    }
    $since = $req.QueryString['since']
    if ($since -ne $null -and $since -eq [string]$script:StateVer) {
      Send-Text $ctx ('{"ver":' + $script:StateVer + ',"now":' + (NowMs) + '}'); return
    }
    Send-Text $ctx ('{"ver":' + $script:StateVer + ',"now":' + (NowMs) + ',"data":' + $script:StateData + '}'); return
  }
  if ($path -eq '/api/musicas') { Send-Text $ctx (Get-MusicList); return }
  if ($path -eq '/api/convite') {
    $f = Join-Path $Root $inviteName
    if (-not [IO.File]::Exists($f)) { Send-Text $ctx 'sem convite' 'text/plain' 404; return }
    $ctx.Response.Headers['Content-Disposition'] = 'attachment; filename="Entrar no jogo.bat"'
    Send-Bytes $ctx ([IO.File]::ReadAllBytes($f)) 'application/octet-stream'; return
  }

  if ($path -eq '/' -or $path -eq '') { $path = '/index.html' }
  $full = [IO.Path]::GetFullPath((Join-Path $Root ($path.TrimStart('/').Replace('/', '\'))))
  if (-not ($full -eq $Root -or $full.StartsWith($Root.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase))) { Send-Text $ctx 'proibido' 'text/plain' 403; return }
  $name = [IO.Path]::GetFileName($full)
  $first = ($full.Substring($Root.TrimEnd('\').Length).TrimStart('\') -split '\\')[0]
  if ($first -eq 'dados' -or $first -eq 'backup') { Send-Text $ctx 'proibido' 'text/plain' 403; return }
  if ($name.StartsWith('.') -or $name -like '*.ps1' -or $name -like '*.bat') { Send-Text $ctx 'proibido' 'text/plain' 403; return }
  if ([IO.Directory]::Exists($full)) { $full = Join-Path $full 'index.html' }
  if (-not [IO.File]::Exists($full)) { Send-Text $ctx 'nao encontrado' 'text/plain; charset=utf-8' 404; return }
  Send-File $ctx $full
}

# --- Inicia o servidor ---
$listener = $null
$lanOk = $false
for ($p = $Port; $p -lt $Port + 10; $p++) {
  foreach ($prefix in @("http://+:$p/", "http://localhost:$p/")) {
    $l = New-Object System.Net.HttpListener
    $l.Prefixes.Add($prefix)
    if ($prefix -like 'http://localhost*') { $l.Prefixes.Add("http://127.0.0.1:$p/") }
    try { $l.Start(); $listener = $l; $Port = $p; $lanOk = $prefix -like 'http://+*'; break }
    catch { try { $l.Close() } catch {} }
  }
  if ($listener) { break }
}
if (-not $listener) { Write-Host 'Nao consegui abrir o servidor (portas 8080-8089 ocupadas?).' -ForegroundColor Red; exit 1 }

# Responde quem procura o jogo na rede (Entrar.bat), para ninguem precisar digitar IP
$udpJob = $null
if ($lanOk) {
  $udpJob = Start-Job -ArgumentList $Port -ScriptBlock {
    param($p)
    $u = New-Object System.Net.Sockets.UdpClient(47811)
    while ($true) {
      $ep = New-Object System.Net.IPEndPoint([System.Net.IPAddress]::Any, 0)
      $d = $u.Receive([ref]$ep)
      if ([Text.Encoding]::ASCII.GetString($d) -eq 'ADIVINHA-O-SOM?') {
        $r = [Text.Encoding]::ASCII.GetBytes("ADIVINHA-O-SOM:$p")
        [void]$u.Send($r, $r.Length, $ep)
      }
    }
  }
}

# Cria um .bat com o endereco deste computador ja dentro, para mandar aos amigos
$inviteName = 'Entrar no jogo (mande para os amigos).bat'
if ($lanOk) {
  try {
    $addrs = @(Get-LanAddresses)
    $ordered = @($addrs | Where-Object { $_.name -match 'Radmin' -or $_.ip.StartsWith('26.') }) + @($addrs | Where-Object { -not ($_.name -match 'Radmin' -or $_.ip.StartsWith('26.')) })
    $list = ($ordered | ForEach-Object { "'http://" + $_.ip + ":" + $Port + "/'" }) -join ','
    $body = (Get-Content (Join-Path $Root 'entrar.ps1') | Select-Object -Skip 1) -join "`n"
    $script = '$Hosts = @(' + $list + ")`n" + $body
    $enc = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($script))
    $bat = "@echo off`r`ntitle Adivinha o Som - entrar`r`npowershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand $enc`r`n"
    [IO.File]::WriteAllText((Join-Path $Root $inviteName), $bat, [Text.Encoding]::ASCII)
  } catch {}
}

Write-Host ''
Write-Host "  ADIVINHA O SOM  v$Version" -ForegroundColor Magenta
Write-Host '  ------------------------------------------------'
Write-Host "  Neste computador:  http://127.0.0.1:$Port/" -ForegroundColor Green
if ($lanOk) {
  Write-Host '  Para os amigos (mesma rede, Wi-Fi ou Radmin VPN):'
  foreach ($a in (Get-LanAddresses)) {
    $color = 'Gray'; if ($a.name -match 'Radmin') { $color = 'Yellow' }
    Write-Host ("     http://{0}:{1}/   ({2})" -f $a.ip, $Port, $a.name) -ForegroundColor $color
  }
  Write-Host ''
  Write-Host '  AMIGOS: mande para eles o arquivo' -ForegroundColor Cyan
  Write-Host "     $inviteName" -ForegroundColor Cyan
  Write-Host '  (esta nesta pasta). Eles so dao dois cliques e o jogo abre.'
  Write-Host '  Quem baixou o jogo inteiro pode usar o Entrar.bat, que acha o jogo sozinho.'
  Write-Host '  Se o Windows perguntar sobre o firewall, clique em Permitir.'
} else {
  Write-Host '  So este computador consegue abrir. Para liberar para os amigos,' -ForegroundColor Yellow
  Write-Host '  feche esta janela, abra o Jogar.bat de novo e aceite o pedido de administrador.' -ForegroundColor Yellow
}
Write-Host "  Musicas offline: coloque na pasta  $MusicDir"
Write-Host '  Para desligar, feche esta janela.'
Write-Host ''

if (-not $NoBrowser) { Start-Process "http://127.0.0.1:$Port/" }

if ($lanOk) { Start-Process explorer.exe -ArgumentList ('/select,"' + (Join-Path $Root $inviteName) + '"') }

try {
while ($listener.IsListening) {
  try {
    $ctx = $listener.GetContext()
    try { Handle $ctx }
    catch {
      try { $ctx.Response.StatusCode = 500; $ctx.Response.OutputStream.Close() } catch {}
    }
  } catch {
    if (-not $listener.IsListening) { break }
  }
}
} finally {
  if ($udpJob) { Stop-Job $udpJob -ErrorAction SilentlyContinue; Remove-Job $udpJob -Force -ErrorAction SilentlyContinue }
}
