#!/usr/bin/env python3
"""Adivinha o Som - servidor local para Mac/Linux (no Windows use o Jogar.bat).

Uso: python3 servidor.py [porta]
Serve o jogo, a pasta "musicas" e a sala compartilhada para a rede local / VPN.
"""
import base64
import hashlib
import hmac
import json
import re
import secrets
import mimetypes
import os
import socket
import sys
import threading
import time
import urllib.parse
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
MUSIC = os.path.join(ROOT, 'musicas')
DATA = os.path.join(ROOT, 'dados')  # backup dos personagens (só o host lê e grava)
BACKUP_FILE = os.path.join(DATA, 'personagens.json')
MAX_BACKUP = 4 * 1024 * 1024
AUDIO_EXT = {'.mp3', '.m4a', '.aac', '.ogg', '.opus', '.wav', '.flac', '.webm'}
CHUNK = 2 * 1024 * 1024
DISCOVERY_PORT = 47811
INVITE = 'Entrar no jogo (mande para os amigos).bat'

state = {'ver': 0, 'data': 'null'}
actions = {'next': 0, 'list': []}  # pedidos dos convidados; só o host lê e aplica
lock = threading.Lock()
MAX_ACTION = 256 * 1024

# ---------- Contas (usuário e senha), salvas no PC de quem hospeda ----------
ACCOUNTS_FILE = os.path.join(DATA, 'contas.json')
PBKDF2_ITER = 100000
USER_RE = re.compile(r'^[a-z0-9_.]{3,17}$')
fails = {}  # ip -> [horários de senhas erradas]


def load_accounts():
    try:
        with open(ACCOUNTS_FILE, encoding='utf-8') as f:
            d = json.load(f)
            return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def save_accounts(accs):
    os.makedirs(DATA, exist_ok=True)
    tmp = ACCOUNTS_FILE + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(accs, f, ensure_ascii=False)
    os.replace(tmp, ACCOUNTS_FILE)


def hash_pw(pw, salt_hex):
    return hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), bytes.fromhex(salt_hex), PBKDF2_ITER).hex()


def account_by_token(token):
    if not token or len(token) > 80:
        return None
    for uid, a in load_accounts().items():
        if any(hmac.compare_digest(token, t) for t in a.get('tokens', [])):
            return uid
    return None


def new_token(acc):
    t = secrets.token_hex(24)
    acc['tokens'] = (acc.get('tokens', []) + [t])[-8:]
    return t


def now_ms():
    return int(time.time() * 1000)


def version():
    try:
        with open(os.path.join(ROOT, 'VERSION'), encoding='utf-8') as f:
            return f.read().strip()
    except OSError:
        return '?'


def lan_addresses():
    ips = set()
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except OSError:
        pass
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('10.255.255.255', 1))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    return [{'name': '', 'ip': ip} for ip in sorted(ips) if not ip.startswith('127.')]


class Handler(BaseHTTPRequestHandler):
    server_version = 'AdivinhaOSom'

    def log_message(self, *args):
        pass

    def send_json(self, obj, status=200):
        body = (obj if isinstance(obj, str) else json.dumps(obj)).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def is_host(self):
        # Quem hospeda é o computador onde o servidor roda (abre pelo 127.0.0.1)
        return self.client_address[0] in ('127.0.0.1', '::1', '::ffff:127.0.0.1')

    def read_json(self, limit=64 * 1024):
        n = int(self.headers.get('Content-Length') or 0)
        if n > limit:
            return None
        try:
            d = json.loads(self.rfile.read(n).decode('utf-8'))
        except ValueError:
            return None
        return d if isinstance(d, dict) else None

    def accounts_post(self, path):
        d = self.read_json()
        if d is None:
            return self.send_json({'error': 'pedido invalido'}, 400)
        ip = self.client_address[0]
        uid = str(d.get('id', '')).strip().lower().lstrip('@')
        pw = str(d.get('senha', ''))
        with lock:
            accs = load_accounts()
            if path == '/api/contas/criar':
                name = str(d.get('name', '')).strip()[:24]
                if not USER_RE.match(uid):
                    return self.send_json({'error': 'O @usuário precisa ter de 3 a 17 letras minúsculas, números, ponto ou _.'}, 400)
                if len(pw) < 4 or len(pw) > 100:
                    return self.send_json({'error': 'A senha precisa ter pelo menos 4 caracteres.'}, 400)
                if uid in accs:
                    return self.send_json({'error': 'Esse @usuário já existe. Escolha outro ou entre com a senha dele.'}, 409)
                salt = secrets.token_hex(16)
                acc = {'id': uid, 'name': name or uid, 'salt': salt, 'iter': PBKDF2_ITER, 'hash': hash_pw(pw, salt), 'created': now_ms()}
                tok = new_token(acc)
                accs[uid] = acc
                save_accounts(accs)
                return self.send_json({'ok': True, 'id': uid, 'name': acc['name'], 'token': tok})
            if path == '/api/contas/entrar':
                recent = [t for t in fails.get(ip, []) if time.time() - t < 60]
                fails[ip] = recent
                if len(recent) >= 8:
                    return self.send_json({'error': 'Muitas senhas erradas. Espere um minuto.'}, 429)
                acc = accs.get(uid)
                if not acc or not hmac.compare_digest(acc['hash'], hash_pw(pw, acc['salt'])):
                    fails[ip].append(time.time())
                    return self.send_json({'error': 'Usuário ou senha errados.'}, 401)
                tok = new_token(acc)
                save_accounts(accs)
                return self.send_json({'ok': True, 'id': uid, 'name': acc.get('name', uid), 'token': tok})
            if path == '/api/contas/sair':
                tok = self.headers.get('X-Conta', '')
                for a in accs.values():
                    if tok in a.get('tokens', []):
                        a['tokens'].remove(tok)
                save_accounts(accs)
                return self.send_json({'ok': True})
            if path == '/api/contas/apagar':
                if not self.is_host():
                    return self.send_json({'error': 'so quem hospeda'}, 403)
                accs.pop(uid, None)
                save_accounts(accs)
                return self.send_json({'ok': True})
        return self.send_error(404)

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        if path.startswith('/api/contas/'):
            return self.accounts_post(path)
        if path == '/api/action':
            n = int(self.headers.get('Content-Length') or 0)
            if n > MAX_ACTION:
                return self.send_json({'error': 'pedido grande demais'}, 400)
            try:
                act = json.loads(self.rfile.read(n).decode('utf-8'))
            except ValueError:
                return self.send_json({'error': 'pedido invalido'}, 400)
            if not isinstance(act, dict):
                return self.send_json({'error': 'pedido invalido'}, 400)
            act['account'] = account_by_token(self.headers.get('X-Conta', ''))  # o servidor diz quem está logado
            with lock:
                actions['next'] += 1
                act['id'] = actions['next']
                act['host'] = self.is_host()
                actions['list'].append(act)
                del actions['list'][:-300]
            return self.send_json({'ok': True, 'id': act['id']})
        if path == '/api/backup':
            if not self.is_host():
                return self.send_json({'error': 'so quem hospeda'}, 403)
            n = int(self.headers.get('Content-Length') or 0)
            if n > MAX_BACKUP:
                return self.send_json({'error': 'backup grande demais'}, 400)
            try:
                data = json.loads(self.rfile.read(n).decode('utf-8'))
            except ValueError:
                return self.send_json({'error': 'backup invalido'}, 400)
            if not isinstance(data, dict):
                return self.send_json({'error': 'backup invalido'}, 400)
            os.makedirs(DATA, exist_ok=True)
            tmp = BACKUP_FILE + '.tmp'
            with open(tmp, 'w', encoding='utf-8') as f:
                json.dump(data, f, ensure_ascii=False)
            os.replace(tmp, BACKUP_FILE)
            return self.send_json({'ok': True})
        if path != '/api/state':
            return self.send_error(404)
        if not self.is_host():
            return self.send_json({'error': 'so quem hospeda altera a sala'}, 403)
        n = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(n).decode('utf-8').strip()
        if n > CHUNK or not (body.startswith('{') or body == 'null'):
            return self.send_json({'error': 'estado invalido'}, 400)
        with lock:
            state['ver'] += 1
            state['data'] = body
            ver = state['ver']
        self.send_json('{"ver":%d,"now":%d}' % (ver, now_ms()))

    def do_HEAD(self):
        self.do_GET(head=True)

    def do_GET(self, head=False):
        url = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(url.path)
        if path == '/api/info':
            return self.send_json({'server': 'python', 'version': version(), 'addresses': lan_addresses(), 'now': now_ms(), 'host': self.is_host(), 'proto': 3, 'accounts': True})
        if path == '/api/state':
            since = urllib.parse.parse_qs(url.query).get('since', [None])[0]
            with lock:
                ver, data = state['ver'], state['data']
            if since is not None and since == str(ver):
                return self.send_json('{"ver":%d,"now":%d}' % (ver, now_ms()))
            return self.send_json('{"ver":%d,"now":%d,"data":%s}' % (ver, now_ms(), data))
        if path == '/api/contas':
            accs = load_accounts()
            me = account_by_token(self.headers.get('X-Conta', ''))
            return self.send_json({'list': [{'id': k, 'name': a.get('name', k)} for k, a in accs.items()], 'me': me})
        if path == '/api/backup':
            if not self.is_host():
                return self.send_json({'error': 'so quem hospeda'}, 403)
            try:
                with open(BACKUP_FILE, encoding='utf-8') as f:
                    return self.send_json(f.read())
            except OSError:
                return self.send_json('null')
        if path == '/api/actions':
            if not self.is_host():
                return self.send_json({'error': 'so quem hospeda'}, 403)
            since = int(urllib.parse.parse_qs(url.query).get('since', ['0'])[0] or 0)
            with lock:
                out = [a for a in actions['list'] if a['id'] > since]
                last = actions['next']
            return self.send_json({'last': last, 'list': out})
        if path == '/api/musicas':
            files = []
            for base, _, names in os.walk(MUSIC):
                for name in names:
                    if os.path.splitext(name)[1].lower() in AUDIO_EXT:
                        files.append(os.path.relpath(os.path.join(base, name), MUSIC).replace(os.sep, '/'))
            return self.send_json(sorted(files))

        if path == '/api/convite':
            f = os.path.join(ROOT, INVITE)
            if not os.path.isfile(f):
                return self.send_error(404)
            data = open(f, 'rb').read()
            self.send_response(200)
            self.send_header('Content-Type', 'application/octet-stream')
            self.send_header('Content-Disposition', 'attachment; filename="Entrar no jogo.bat"')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if path in ('', '/'):
            path = '/index.html'
        full = os.path.realpath(os.path.join(ROOT, path.lstrip('/')))
        name = os.path.basename(full)
        if os.path.relpath(full, ROOT).split(os.sep)[0].lower() in ('dados', 'backup'):
            return self.send_error(403)
        if not (full == ROOT or full.startswith(ROOT + os.sep)) or name.startswith('.') or name.endswith(('.ps1', '.bat', '.py')):
            return self.send_error(403)
        if os.path.isdir(full):
            full = os.path.join(full, 'index.html')
        if not os.path.isfile(full):
            return self.send_error(404)
        self.send_file(full, head)

    def send_file(self, full, head):
        total = os.path.getsize(full)
        ctype = mimetypes.guess_type(full)[0] or 'application/octet-stream'
        if ctype.startswith('text/') or ctype.endswith('javascript'):
            ctype += '; charset=utf-8'
        start, end, status = 0, total - 1, 200
        rng = self.headers.get('Range')
        if rng and rng.startswith('bytes='):
            a, _, b = rng[6:].partition('-')
            if a:
                start = int(a)
                end = int(b) if b else min(total - 1, start + CHUNK - 1)
            elif b:
                start = max(0, total - int(b))
            end = min(end, total - 1)
            if start > end:
                self.send_response(416)
                self.send_header('Content-Range', 'bytes */%d' % total)
                self.end_headers()
                return
            status = 206
        self.send_response(status)
        self.send_header('Content-Type', ctype)
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('Content-Length', str(end - start + 1))
        if status == 206:
            self.send_header('Content-Range', 'bytes %d-%d/%d' % (start, end, total))
        self.end_headers()
        if head:
            return
        with open(full, 'rb') as f:
            f.seek(start)
            left = end - start + 1
            try:
                while left > 0:
                    buf = f.read(min(65536, left))
                    if not buf:
                        break
                    self.wfile.write(buf)
                    left -= len(buf)
            except (BrokenPipeError, ConnectionResetError):
                pass


def discovery_responder(port):
    """Responde ao Entrar.bat, que procura o jogo na rede sem precisar de IP."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        sock.bind(('', DISCOVERY_PORT))
    except OSError:
        return
    while True:
        data, addr = sock.recvfrom(256)
        if data == b'ADIVINHA-O-SOM?':
            sock.sendto(('ADIVINHA-O-SOM:%d' % port).encode(), addr)


def write_invite(port):
    """Cria um .bat para Windows com o endereço deste computador já dentro."""
    try:
        ips = [a['ip'] for a in lan_addresses()]
        ips.sort(key=lambda ip: not ip.startswith('26.'))  # Radmin VPN primeiro
        hosts = ','.join("'http://%s:%d/'" % (ip, port) for ip in ips)
        with open(os.path.join(ROOT, 'entrar.ps1'), encoding='utf-8') as f:
            body = '\n'.join(f.read().splitlines()[1:])
        script = '$Hosts = @(%s)\n%s' % (hosts, body)
        enc = base64.b64encode(script.encode('utf-16-le')).decode()
        bat = '@echo off\r\ntitle Adivinha o Som - entrar\r\npowershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand %s\r\n' % enc
        with open(os.path.join(ROOT, INVITE), 'w', newline='') as f:
            f.write(bat)
    except OSError:
        pass


def main():
    nums = [a for a in sys.argv[1:] if a.isdigit()]
    port = int(nums[0]) if nums else 8080
    os.makedirs(MUSIC, exist_ok=True)
    httpd = ThreadingHTTPServer(('0.0.0.0', port), Handler)
    threading.Thread(target=discovery_responder, args=(port,), daemon=True).start()
    write_invite(port)
    print('\n  ADIVINHA O SOM  v' + version())
    print('  Neste computador:  http://127.0.0.1:%d/' % port)
    print('  Amigos no Windows: mande o arquivo "%s" (nesta pasta).' % INVITE)
    print('  Ou eles abrem um destes endereços (mesma rede ou VPN):')
    for a in lan_addresses():
        print('     http://%s:%d/' % (a['ip'], port))
    print('  Musicas offline: coloque na pasta ' + MUSIC)
    print('  Ctrl+C para desligar.\n')
    if '--sem-navegador' not in sys.argv:
        threading.Timer(0.8, lambda: webbrowser.open('http://127.0.0.1:%d/' % port)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
