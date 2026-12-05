/* NA MOSCA (antigo Adivinha o Som): jogo de festa para adivinhar músicas, num celular só ou em vários aparelhos na mesma rede. */
(function () {
  'use strict';

  const $app = document.getElementById('app');
  const $ytHolder = document.getElementById('yt-holder');
  const VERSION = window.APP_VERSION || '';
  const GENRES = window.GENRES || {};
  const norm = Sources.norm;

  // ---------- Persistência ----------
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* modo anônimo: segue sem salvar */ }
    },
  };

  // ---------- Tema claro / escuro ----------
  // Ícones desenhados (no lugar de emojis e símbolos de texto)
  const ICONS = {
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor" stroke="none"/>',
    back: '<path d="M14.5 6 8.5 12l6 6"/>',
    up: '<path d="m6 14.5 6-6 6 6"/>',
    down: '<path d="m6 9.5 6 6 6-6"/>',
    close: '<path d="M7 7l10 10M17 7 7 17"/>',
    check: '<path d="m5.5 12.5 4 4 9-9"/>',
    lock: '<rect x="5.5" y="10.5" width="13" height="9" rx="1.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    reroll: '<path d="M19 12a7 7 0 1 1-2.05-4.95"/><path d="M19 5v4h-4"/>',
    download: '<path d="M12 4.5v10M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
    note: '<path d="M9.5 17.5V6l9-2v11.5"/><circle cx="7" cy="17.5" r="2.5"/><circle cx="16" cy="15.5" r="2.5"/>',
  };
  function icon(n) { return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`; }

  const Theme = {
    pref() { const t = store.get('ados.theme', 'dark'); return t === 'light' || t === 'auto' ? t : 'dark'; }, // escuro é o padrão desde a v1.12
    effective() { const p = Theme.pref(); return p !== 'auto' ? p : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); },
    set(t) {
      store.set('ados.theme', t);
      document.documentElement.dataset.theme = t;
      Theme.paint();
    },
    toggle() { Theme.set(Theme.effective() === 'dark' ? 'light' : 'dark'); },
    paint() {
      const b = document.getElementById('theme-btn');
      if (!b) return;
      const dark = Theme.effective() === 'dark';
      b.title = dark ? 'Mudar para o tema claro' : 'Mudar para o tema escuro';
      b.innerHTML = dark
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z"/></svg>';
    },
  };
  if (window.matchMedia) { try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => Theme.paint()); } catch (e) { /* navegador antigo */ } }

  // ---------- Volume (barra no topo, vale para todos os tocadores deste aparelho) ----------
  const Volume = {
    get() { const v = Number(settings.volume); return isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 100; },
    apply() { Players.setVolume(Volume.get() / 100); Volume.paint(); },
    paint() {
      const b = document.getElementById('vol-btn');
      if (!b) return;
      const v = Volume.get();
      const waves = v === 0 ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : (v < 50 ? '<path d="M15.5 9.5a3.5 3.5 0 0 1 0 5"/>' : '<path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>');
      b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3l4.5-4v13L7 14.5H4z"/>${waves}</svg>`;
      b.title = `Volume: ${v}%`;
      const pop = document.getElementById('vol-pop');
      const r = pop && pop.querySelector('input');
      if (r && document.activeElement !== r) r.value = v;
      const t = document.getElementById('vol-val'); if (t) t.textContent = v + '%';
    },
    toggle(open) {
      const pop = document.getElementById('vol-pop');
      const b = document.getElementById('vol-btn');
      if (!pop) return;
      pop.hidden = open == null ? !pop.hidden : !open;
      if (b) b.setAttribute('aria-expanded', String(!pop.hidden));
      Volume.paint();
    },
  };
  document.addEventListener('click', (e) => { if (!e.target.closest('#vol-pop, #vol-btn')) Volume.toggle(false); });

  const MODES = {
    '30s': {
      name: 'Primeiros 30 segundos',
      desc: 'Toca 30 segundos e para sozinho.',
    },
    cover: {
      name: 'Capa do álbum',
      desc: 'A capa aparece pixelada e vai ficando nítida, com a música mais tocada do álbum de fundo. Adivinhe o nome do álbum.',
    },
    artist: {
      name: 'Foto do artista',
      desc: 'Sem som. A foto de um artista sorteado do gênero aparece pixelada. Adivinhe quem é.',
    },
    video: {
      name: 'Videoclipe sem som',
      desc: 'O clipe toca mudo e sem o título. Adivinhe a música. Precisa da chave do YouTube.',
    },
    full: {
      name: 'Música toda, com censura',
      desc: 'Toca a música inteira. O DJ segura o botão de abafar quando cantam o nome da música e pode pular partes.',
    },
  };

  const ROOMS = {
    solo: { name: 'Sozinho', desc: 'Só você. O app escolhe e toca a música, você chuta.' },
    local1: { name: 'Juntos num aparelho', desc: 'Todo mundo na mesma tela. Passe o celular ou o PC para o DJ da vez.' },
    online: { name: 'Online', desc: 'Cada um na sua casa, ouvindo no próprio aparelho, tudo sincronizado. O DJ da vez escolhe e toca; quem hospeda administra.', net: true },
  };

  const SOURCES = {
    deezer: 'Deezer (prévias de 30s, sem cadastro)',
    youtube: 'YouTube (música inteira, precisa de chave)',
    local: 'Pasta de músicas (funciona offline)',
  };
  if (Sources.demo) SOURCES.demo = 'Músicas de demonstração (prévia)';

  const defaultSettings = { ytKey: '', introMax: 20, sound: true, me: '', volume: 100, token: '' };
  const savedSettings = store.get('ados.settings', {});
  let settings = Object.assign({}, defaultSettings, savedSettings);
  settings.sound = true; // "Tocar o som neste aparelho" saiu na v1.26: o som sempre toca
  let marks = store.get('ados.marks', {}); // { trackKey: { vocal: segundos, mutes: [[ini, fim], ...] } }

  function blankPlayer(name) { return { name: name || '', artist: '', score: 0 }; }

  function newGame() {
    return {
      screen: 'setup',
      players: [blankPlayer(), blankPlayer()],
      mode: '30s',
      source: savedSettings.source || 'deezer',
      room: 'local1', // 'solo' | 'local1' (um aparelho) | 'localDevices' (PC na caixinha + celulares) | 'online' (cada um no seu)
      artistMode: 'choose', // 'choose' = cada um escolhe | 'random' = sorteado por gênero
      genre: '__all',
      goal: 'rounds', // 'rounds' = número de rodadas | 'points' = primeiro a chegar na pontuação
      rounds: 3,
      target: 5,
      turn: 0,
      played: [],
      current: null,
      playback: null,
      history: [],
      kind: 'guess', // 'guess' = adivinhar música | 'battle' = batalha de capas
      bcfg: { by: 'genre', genre: 'Trap Internacional', artists: '', size: 16, source: 'deezer', voters: 1, format: 'double', kinds: 'album' },
      battle: null,
    };
  }

  let game = Object.assign(newGame(), store.get('ados.game', {}) || {});
  if (!Array.isArray(game.players) || game.players.length < 1) game.players = newGame().players;
  if (['pick', 'play', 'result'].includes(game.screen)) game.screen = 'turn';
  if (game.battle && !game.battle.done) game.battle = null; // batalha salva no formato antigo
  if ((game.screen === 'battle' && !(game.battle && game.battle.stage)) || (game.screen === 'battle-end' && !game.battle)) game.screen = 'setup';
  game.bcfg = Object.assign(newGame().bcfg, game.bcfg || {});
  if (game.source === 'spotify') game.source = 'deezer'; // Spotify saiu na v1.13 (regras do Spotify)
  if (game.bcfg.source === 'spotify') game.bcfg.source = 'deezer';
  if (game.room === 'localDevices') game.room = 'online'; // "Mesma sala, com celulares" saiu na v1.23
  if (!MODES[game.mode]) game.mode = '30s'; // o modo instrumental saiu na v1.23
  if (!game.room || !ROOMS[game.room]) game.room = game.players.length === 1 ? 'solo' : 'local1';
  game.playback = null;

  const DEVICE_ID = store.get('ados.device', null) || (() => { const id = Math.random().toString(36).slice(2, 10); store.set('ados.device', id); return id; })();
  const albumTracks = {}; // capa -> música mais famosa (cache local)
  let ui = { loading: false, error: '', tracks: null, filter: '', settingsOpen: false, needUnlock: false };
  if (game.screen === 'setup') ui.page = 'home'; // NA MOSCA: abre no Início (partida em andamento continua abrindo na partida)
  const trackCache = {};

  function saveSettings() { store.set('ados.settings', settings); }
  function saveMarks() { store.set('ados.marks', marks); }
  function saveGame() {
    store.set('ados.game', game);
    Net.push();
  }

  // ---------- Sala na rede (quando aberto pelo Jogar.bat / servidor.py) ----------
  const Net = {
    online: false,
    info: null,
    ver: -1,
    offset: 0,
    inflight: false,
    pending: false,
    timer: null,
    actSince: 0,
    actBusy: false,
    holdUntil: 0,
    async pollActions() {
      if (Net.actBusy) return;
      Net.actBusy = true;
      try {
        const j = await (await fetch('api/actions?since=' + Net.actSince, { cache: 'no-store' })).json();
        (j.list || []).forEach((a) => {
          Net.actSince = Math.max(Net.actSince, a.id || 0);
          try { applyAction(a); } catch (e) { console.warn('pedido ignorado', a && a.kind, e); }
        });
        if (j.last != null && j.last < Net.actSince) Net.actSince = j.last; // servidor reiniciou
      } catch (e) { /* tenta de novo */ }
      Net.actBusy = false;
    },
    async init() {
      if (location.protocol === 'file:') return;
      try {
        const res = await fetch('api/info', { cache: 'no-store' });
        if (!res.ok) return;
        Net.info = await res.json();
        if (!Net.info || !Net.info.server) return;
      } catch (e) { return; }
      Net.online = true;
      try { await Sources.local.loadFromServer(); } catch (e) { /* sem pasta, tudo bem */ }
      const first = await Net.fetchState(true);
      if (first && first.data) applyRemote(first.data, true);
      else if (isHost()) Net.push(true);
      Accounts.load();
      setInterval(() => { if (Accounts.on()) Accounts.load(); }, 8000); // contas novas de outros aparelhos
      setInterval(() => Lobby.tick(), 5000); // quem está conectado na sala
      if (isHost()) {
        Backup.restore();
        try { const a = await (await fetch('api/actions?since=0', { cache: 'no-store' })).json(); Net.actSince = a.last || 0; } catch (e) { Net.actSince = 0; }
        setInterval(() => Net.pollActions(), 300);
      }
      setInterval(() => Net.poll(), 450);
      setInterval(() => Net.checkVersion(), 15000); // o anfitrião atualizou o jogo: recarrega sozinho
      render();
    },
    // O jogo roda no PC do anfitrião: se ele atualizou (e a sala reabriu com a versão nova), esta página recarrega
    async checkVersion() {
      if (Net.reloading) return;
      try {
        const info = await (await fetch('api/info', { cache: 'no-store' })).json();
        if (!info || !info.version || !VERSION || info.version === VERSION) return;
        try { if (sessionStorage.getItem('ados.recarregou') === info.version) return; sessionStorage.setItem('ados.recarregou', info.version); } catch (e) { /* sem sessionStorage */ }
        Net.reloading = true;
        let box = document.getElementById('reload-note');
        if (!box) { box = document.createElement('div'); box.id = 'reload-note'; box.className = 'reload-note'; document.body.appendChild(box); }
        box.textContent = `O jogo foi atualizado para a v${info.version}. Recarregando…`;
        setTimeout(() => location.reload(), 1800);
      } catch (e) { /* a sala pode estar reabrindo depois de atualizar: tenta de novo */ }
    },
    serverNow() { return Date.now() + Net.offset; },
    async fetchState(full) {
      const t0 = Date.now();
      const res = await fetch('api/state' + (full ? '' : '?since=' + Net.ver), { cache: 'no-store' });
      const j = await res.json();
      const t1 = Date.now();
      Net.offset = j.now - (t0 + t1) / 2;
      return j;
    },
    async poll() {
      if (Net.inflight || Net.pending) return;
      try {
        const sentVer = Net.ver;
        const j = await Net.fetchState(false);
        if (Net.inflight || Net.pending || Net.ver !== sentVer) return; // mudamos algo enquanto isso
        if (Date.now() < Net.holdUntil) return; // o DJ acabou de mandar uma mudança: espera ela voltar do host
        if (j.ver !== Net.ver) {
          Net.ver = j.ver;
          if (j.data) applyRemote(j.data);
        }
      } catch (e) { /* rede oscilou, tenta de novo */ }
    },
    push(now) {
      if (!Net.online && !now) return;
      Net.pending = true;
      clearTimeout(Net.timer);
      Net.timer = setTimeout(Net.flush, now ? 0 : 60);
    },
    async flush() {
      if (Net.inflight) { Net.timer = setTimeout(Net.flush, 60); return; }
      Net.pending = false;
      if (!isHost()) { guestSync(); return; } // convidado não grava a sala: manda pedidos que o host confere
      Net.inflight = true;
      try {
        const res = await fetch('api/state', { method: 'POST', body: JSON.stringify(publicState()), headers: { 'Content-Type': 'application/json' } });
        const j = await res.json();
        if (j.ver) Net.ver = j.ver;
      } catch (e) { /* tenta de novo na próxima mudança */ }
      Net.inflight = false;
    },
  };

  function applyRemote(data, initial) {
    const before = game.screen;
    const beforeKey = game.current && game.current.key;
    if ((data.profVer || 0) < PROFILE_VER) data.profiles = {}; // sala de uma versão antiga: ignora o ranking de teste
    game = Object.assign(newGame(), data);
    mergeSecret();
    if (before === 'battle' && game.screen === 'battle-end') recordBattleEnd();
    if (ui.page === 'home' && before === 'setup' && game.screen !== 'setup') ui.page = null; // a partida começou: sai do Início e vai para ela
    if (ui.sentGuess && (!game.current || game.screen !== 'play')) ui.sentGuess = '';
    if (Net.online && (game.devices || {})[DEVICE_ID] !== (settings.me || undefined)) setTimeout(claimDevice, 0);
    if (autoLobby()) setTimeout(ensureJoined, 0);
    store.set('ados.game', game);
    saveProfiles();
    if (ui.settingsOpen) return;
    const focused = document.activeElement && $app.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName);
    const sameScreen = before === game.screen && beforeKey === (game.current && game.current.key);
    if (initial || !(focused && sameScreen)) render();
    else updateLive();
  }

  // ---------- Resposta escondida ----------
  // Enquanto a música toca, o nome dela não vai para a sala. Só o aparelho que escolheu guarda.
  const SECRET = ['title', 'album', 'cover', 'coverBig', 'artist', 'url', 'videoId', 'uri', 'src', 'path', 'image', 'song', 'dzId', 'dzArtist', 'demoAlbum'];
  function hideKey(k) { let h = 5381; String(k).split('').forEach((ch) => { h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; }); return 'h:' + h.toString(36); }
  function hiddenFields() {
    if (game.mode === 'cover') return ['title', 'album', 'artist', 'song', 'dzId', 'dzArtist', 'demoAlbum'];
    if (game.mode === 'artist') return ['title', 'artist', 'cover', 'coverBig', 'album'];
    const f = ['title', 'album', 'cover', 'coverBig'];
    if (room() === 'localDevices') f.push('url', 'videoId', 'uri', 'src', 'path'); // celular não toca, então nem recebe o áudio
    return f;
  }
  function secretOn() { return Net.online && game.kind !== 'battle' && game.current && game.screen !== 'result' && game.screen !== 'end'; }
  function publicState() {
    if (!secretOn()) return game;
    const g = Object.assign({}, game);
    const c = Object.assign({}, game.current);
    hiddenFields().forEach((k) => { delete c[k]; });
    if (room() === 'localDevices') {
      c.key = hideKey(game.current.key);
      if (g.playback && g.playback.key === game.current.key) g.playback = Object.assign({}, g.playback, { key: c.key });
    }
    c.hidden = true;
    g.current = c;
    return g;
  }
  function keepSecret(c) {
    if (!c) return;
    ui.secret = { key: c.key, hk: hideKey(c.key), data: Object.assign({}, c) };
    store.set('ados.secret', ui.secret);
  }
  function mergeSecret() {
    const c = game.current;
    if (!c || !c.hidden) return;
    const s = ui.secret || store.get('ados.secret', null);
    if (!s || (c.key !== s.key && c.key !== s.hk)) return;
    SECRET.forEach((k) => { if (c[k] == null && s.data[k] != null) c[k] = s.data[k]; });
    if (c.key === s.hk) {
      c.key = s.key;
      if (game.playback && game.playback.key === s.hk) game.playback.key = s.key;
    }
    delete c.hidden;
  }

  // ---------- Pedidos dos convidados (o host confere e aplica) ----------
  const actTimers = {};
  function act(kind, data, soon) {
    if (!Net.online) return;
    const send = () => fetch('api/action', { method: 'POST', body: JSON.stringify(Object.assign({}, data, { kind, device: DEVICE_ID })), headers: Accounts.headers() }).catch(() => {});
    if (!soon) return send();
    clearTimeout(actTimers[soon]);
    actTimers[soon] = setTimeout(send, 250);
  }
  let lastSync = { dj: '', prof: '' };
  function ownedProfiles() {
    const ids = new Set();
    if (settings.myUser) ids.add(settings.myUser);
    game.players.forEach((pl) => { if (pl.owner === DEVICE_ID) { const u = effUser(pl); if (u) ids.add(u); } });
    const out = {};
    ids.forEach((id) => { const p = getProfile(id); if (p) out[id] = p; });
    return out;
  }
  function guestSync() {
    if (room() === 'online' && game.kind !== 'battle' && isDriver() && settings.me === dj().name) {
      const patch = { current: game.current, playback: game.playback, screen: game.screen };
      const j = JSON.stringify(patch);
      if (j !== lastSync.dj) { lastSync.dj = j; Net.holdUntil = Date.now() + 1500; act('dj', patch); }
    }
    const prof = ownedProfiles();
    const pj = JSON.stringify(prof);
    if (Object.keys(prof).length && pj !== lastSync.prof) { lastSync.prof = pj; act('profile', { profiles: prof }, 'prof'); }
  }
  // Ações que mexem no placar ou na vez: o convidado pede, quem hospeda executa
  const HOST_CMDS = { answer: 'both', 'skip-turn': 'dj', reveal: 'guesser', rematch: 'player', 'to-menu': 'player', 'end-game': 'dj', 'reroll-guesser': 'dj', 'save-artist': 'guesser' };
  function applyAction(a) {
    const dev = a.device;
    if (!dev || typeof dev !== 'string' || dev === DEVICE_ID) return;
    game.devices = game.devices || {};
    const who = game.devices[dev] || '';
    const r = room();
    let changed = false;
    if (a.kind === 'device') {
      const me = String(a.me || '').trim().slice(0, 40);
      if (me && game.players.some((p) => p.name === me && p.owner && p.owner !== dev)) return; // linha de outro aparelho
      if (me) game.devices[dev] = me; else delete game.devices[dev];
      game.players.forEach((p) => { if (p.owner === dev && p.name !== me) delete p.owner; });
      changed = true;
    } else if (a.kind === 'ping') {
      Lobby.seen[dev] = Date.now();
      Lobby.refresh();
      return;
    } else if (a.kind === 'join') {
      if (!autoLobby() || !a.account) return;
      if (!Accounts.has(a.account)) { Accounts.load(); return; } // conta recém-criada: entra na próxima tentativa
      game.kicked = game.kicked || {};
      if (game.kicked[a.account]) { if (!a.again) return; delete game.kicked[a.account]; }
      if (game.screen !== 'setup' && !game.players.some((p) => p.user === a.account)) return;
      if (!joinRow(dev, a.account)) return;
      changed = true;
    } else if (a.kind === 'row') {
      const pl = game.players[a.i | 0];
      if (!pl) return;
      if (a.claim) {
        if (autoLobby()) return; // com login cada um entra pela própria conta
        if (pl.owner && pl.owner !== dev) return;
        game.players.forEach((p) => { if (p.owner === dev) delete p.owner; });
        pl.owner = dev;
        if (pl.name) game.devices[dev] = pl.name;
        changed = true;
      } else {
        if (pl.owner !== dev || game.screen !== 'setup') return;
        if (autoLobby()) { delete a.name; delete a.user; } // nome e conta vêm do login
        if (typeof a.name === 'string') { pl.name = a.name.slice(0, 40); if (pl.name.trim()) game.devices[dev] = pl.name.trim(); }
        if (typeof a.artist === 'string' && game.artistMode !== 'random') pl.artist = a.artist.slice(0, 80);
        if (typeof a.user === 'string') {
          if (Accounts.on() && a.user && a.user !== a.account) return; // só liga a linha à própria conta
          pl.user = a.user.slice(0, 40); const pr = getProfile(pl.user); if (pr) pl.name = pr.name;
          if (pl.name.trim()) game.devices[dev] = pl.name.trim();
        }
        changed = true;
      }
    } else if (a.kind === 'guess') {
      if (r === 'solo' || r === 'local1' || game.screen !== 'play' || !game.current) return;
      if (!who || who !== guesser().name) return;
      const c = game.current;
      if (a.key && a.key !== c.key && a.key !== hideKey(c.key)) return;
      if (!c.title) return; // o host ainda não recebeu o nome (DJ online acabou de escolher)
      judgeGuess(String(a.text || '').slice(0, 120));
      return;
    } else if (a.kind === 'vote') {
      const b = game.battle;
      if (game.screen !== 'battle' || !b || !b.stage || b.stage.m !== a.m) return;
      castVote(dev, a.side ? 1 : 0);
      return;
    } else if (a.kind === 'cmd') {
      const need = HOST_CMDS[a.name];
      if (!need || !actions[a.name]) return;
      const ok = need === 'player' ? game.screen === 'end' && game.players.some((pl) => pl.name === who)
        : (need !== 'guesser' && who === dj().name) || (need !== 'dj' && who === guesser().name);
      if (!ok) return;
      if (a.name === 'save-artist') {
        const v = String(a.value || '').trim().slice(0, 80);
        if (!v || game.artistMode === 'random') return;
        game.players[guesserIndex()].artist = v; changed = true;
      } else { actions[a.name]({ dataset: a.data || {} }); return; }
    } else if (a.kind === 'dj') {
      if (r !== 'online' || game.kind === 'battle' || !who || who !== dj().name) return;
      if (!['turn', 'pick', 'play'].includes(a.screen) || !['turn', 'pick', 'play'].includes(game.screen)) return;
      const cur = a.current && typeof a.current === 'object' ? a.current : null;
      if (cur) {
        const same = game.current && game.current.key === cur.key;
        const keep = same ? { guesses: game.current.guesses, verdict: game.current.verdict } : {};
        game.current = Object.assign({}, cur, keep);
        delete game.current.verdict;
        if (keep.verdict) game.current.verdict = keep.verdict;
        if (!same) { delete game.current.guesses; delete game.current.verdict; }
        if (game.current.title) keepSecret(game.current);
        else mergeSecret();
      } else if (a.screen !== 'play') game.current = null;
      game.playback = a.playback && typeof a.playback === 'object' ? a.playback : null;
      game.screen = a.screen;
      changed = true;
    } else if (a.kind === 'profile') {
      const all = a.profiles && typeof a.profiles === 'object' ? a.profiles : {};
      game.profiles = game.profiles || {};
      Object.entries(all).slice(0, 4).forEach(([id, p]) => {
        if (!p || typeof p !== 'object' || p.id !== id) return;
        if (Accounts.on() && a.account !== id) return; // com contas: só quem entrou na conta mexe nela
        if (Accounts.on() && !Accounts.has(id)) Accounts.list.push({ id, name: p.name }); // conta criada agora há pouco
        const mine = game.profiles[id];
        const rowOwner = game.players.some((pl) => pl.owner === dev && effUser(pl) === id);
        if (!Accounts.on() && mine && mine.dev && mine.dev !== dev && !rowOwner) return; // sem contas: perfil de outro aparelho
        if (mine && (p.xp || 0) < (mine.xp || 0)) return; // não volta XP para trás
        game.profiles[id] = Object.assign({}, p, { dev: (mine && mine.dev) || dev });
      });
      changed = true;
    }
    if (changed) { saveGame(); render(); }
  }

  function roomPicker() {
    const r = room();
    const opts = Object.entries(ROOMS).map(([k, v]) => {
      const off = v.net && !Net.online;
      return `<label class="room-opt ${r === k ? 'on' : ''} ${off ? 'off' : ''}">
        <input type="radio" name="room" value="${k}" ${r === k ? 'checked' : ''} ${off || !isHost() ? 'disabled' : ''}>
        <b>${v.name}</b><small>${v.desc}${off ? ' Abra pelo Adivinha o Som.exe para usar.' : ''}</small></label>`;
    }).join('');
    return `<section class="card"><h2>Como vocês vão jogar?</h2><div class="room-grid">${opts}</div></section>`;
  }

  // ---------- Utilidades ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function djIndex() { return game.turn % game.players.length; }
  function guesserIndex() { return (game.turn + 1) % game.players.length; }
  function isSolo() { return game.players.length === 1; }
  function genreOnly() { return game.mode === 'cover' || game.mode === 'artist'; } // capa e foto: sorteia pelo gênero, sem artista por jogador
  function genreLabel() { return GENRES[game.genre] ? game.genre : 'todos os gêneros'; }
  function dj() { return game.players[djIndex()]; }
  function guesser() { return game.players[guesserIndex()]; }
  function isDuel() { return game.goal === 'duel' && game.players.length === 2; }
  // Por rodadas (ou duelo): cada um adivinha X vezes. Empate no topo no fim = morte súbita (mais uma volta, até 5)
  function totalTurns() { return (game.goal === 'rounds' || game.goal === 'duel') && game.rounds > 0 ? (game.rounds + (game.extra || 0)) * game.players.length : Infinity; }
  const SUDDEN_MAX = 5;
  function topTied() { const sc = game.players.map((p) => p.score); const top = Math.max(...sc); return sc.filter((x) => x === top).length > 1; }
  // Duelo decidido antes do fim: depois de uma volta completa, quem está atrás não alcança mais
  function duelDecided() {
    if (!isDuel() || game.extra || game.turn % 2) return false;
    const left = (totalTurns() - game.turn) / 2;
    const [a, b] = game.players.map((p) => p.score);
    return Math.abs(a - b) > left;
  }
  function markFor(key) { return marks[key] || (marks[key] = { vocal: null, mutes: [] }); }
  // Neste aparelho quem manda é o DJ da vez (ou todo mundo, se o aparelho não escolheu quem é)
  // Quem toca, pausa e escolhe a música: o aparelho do DJ. Aparelho sem nome escolhido só controla se for o de quem
  // hospeda, e só quando nenhum aparelho disse ser o DJ. Assim o adversário não mexe na música de ninguém.
  function claimed(name) { return Object.entries(game.devices || {}).some(([id, me]) => id !== DEVICE_ID && me === name); }
  function room() { return ROOMS[game.room] ? game.room : 'local1'; }
  function isDriver() {
    if (!Net.online) return true;
    const r = room();
    if (r !== 'online' || game.kind === 'battle') return isHost(); // sozinho, um aparelho ou PC na caixinha: quem controla é o computador do host
    if (settings.me) return settings.me === dj().name || (isHost() && settings.me !== guesser().name && !claimed(dj().name));
    return isHost() && !claimed(dj().name);
  }
  function claimDevice() {
    if (!Net.online) return;
    game.devices = game.devices || {};
    if ((game.devices[DEVICE_ID] || '') === (settings.me || '')) return;
    if (!isHost()) {
      if (Date.now() - (ui.deviceSent || 0) < 2000) return;
      ui.deviceSent = Date.now();
      return act('device', { me: settings.me || '' });
    }
    if (settings.me) game.devices[DEVICE_ID] = settings.me; else delete game.devices[DEVICE_ID];
    saveGame();
  }
  function inRanges(t, ranges) { return (ranges || []).some(([a, b]) => t >= a && t < b); }

  // ---------- Tocador ----------
  const audioPlayer = new Players.AudioFilePlayer();
  const ytPlayer = new Players.YouTubePlayer();
  const spPlayer = new Players.SpotifyPlayer();
  let player = audioPlayer;
  let playState = null; // estado do DJ
  let follow = { key: null, loading: false }; // estado de quem só escuta

  function playerFor(track) {
    if (track && track.source === 'youtube') return ytPlayer;
    if (track && track.source === 'spotify') return spPlayer;
    return audioPlayer;
  }
  function anyPlaying() { return audioPlayer.isPlaying() || ytPlayer.isPlaying() || spPlayer.isPlaying(); }

  function stopAudio() {
    audioPlayer.stop();
    ytPlayer.stop();
    spPlayer.stop();
    if (playState) { playState.playing = false; playState.holding = false; }
  }

  // ---------- Telas ----------
  // O render troca o HTML inteiro; sem isso o campo em que a pessoa está digitando perde o foco
  // a cada atualização (relógio, sala na rede, nitidez da capa...).
  function focusSnapshot() {
    const el = document.activeElement;
    if (!el || !el.id || !(el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') || /^(checkbox|radio|range|file|button|submit)$/.test(el.type)) return null;
    let s = null, e = null;
    try { s = el.selectionStart; e = el.selectionEnd; } catch (x) { /* tipo sem seleção */ }
    return { id: el.id, s, e, sugg: !!(Suggest.box && Suggest.box.parentElement && Suggest.input === el) };
  }
  function focusRestore(keep) {
    let el = keep && document.getElementById(keep.id);
    if (el && !el.disabled) {
      el.focus({ preventScroll: true });
      if (keep.s != null) { const n = el.value.length; try { el.setSelectionRange(Math.min(keep.s, n), Math.min(keep.e, n)); } catch (x) { /* sem seleção */ } }
      if (keep.sugg) Suggest.update(el);
      return;
    }
    // Na hora de chutar, o campo do chute fica sempre pronto para digitar (no computador; no celular abriria o teclado sozinho)
    const a = document.activeElement;
    if (a && a !== document.body) return;
    if (ui.settingsOpen || ui.avatarId || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) return;
    el = document.getElementById('guess') || document.getElementById('inf-guess');
    if (el && !el.disabled) el.focus({ preventScroll: true });
  }

  // Blocos com data-keep (login e senha) continuam os mesmos elementos entre um desenho e outro:
  // o que a pessoa digitou não some quando a tela se atualiza sozinha.
  function liveBlocks() { const m = new Map(); $app.querySelectorAll('[data-keep]').forEach((n) => m.set(n.dataset.keep, n)); return m; }
  function keepLive(live) {
    if (!live.size) return;
    $app.querySelectorAll('[data-keep]').forEach((n) => { const o = live.get(n.dataset.keep); if (o && o !== n) n.replaceWith(o); });
  }

  // ---------- NA MOSCA: menu lateral, barra de baixo, topo e tela Início ----------
  let lastView = '';
  function navKey() {
    if (ui.settingsOpen) return 'settings';
    if (ui.avatarId) return 'chars';
    if (ui.page) return ui.page;
    return game.kind === 'battle' ? 'battle' : 'guess';
  }
  function xpInfo(p) {
    const lv = levelOf(p.xp);
    const top = lv >= MAX_LEVEL;
    return { lv, tier: tierOf(lv), pct: Math.round(levelProgress(p.xp) * 100), have: top ? 0 : p.xp - LEVELS[lv - 1], need: top ? 0 : LEVELS[lv] - LEVELS[lv - 1], top };
  }
  function xpBar(p) { const x = xpInfo(p); return `<span class="xp-bar" role="progressbar" aria-label="XP do nível" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${x.pct}"><i style="width:${x.pct}%"></i></span>`; }
  function paintShell() {
    const key = navKey();
    document.querySelectorAll('[data-nav]').forEach((b) => { const on = b.dataset.nav === key; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const view = $app.dataset.view || '';
    if (view !== lastView) {
      if (lastView) { $app.classList.add('view-enter'); clearTimeout(paintShell.t); paintShell.t = setTimeout(() => $app.classList.remove('view-enter'), 320); }
      lastView = view;
    }
    const badge = document.getElementById('net-badge');
    if (badge) badge.innerHTML = Net.online ? `<b>${isHost() ? 'Sua sala' : 'Na sala'}</b><span class="nb-more">${(game.online || []).length > 1 ? ` · ${(game.online || []).length} conectados` : ''}${settings.me ? ' · ' + esc(settings.me) : ''}</span>` : '';
    const ver = document.getElementById('version');
    if (ver) ver.textContent = VERSION ? 'v' + VERSION : '';
    const p = myProfile();
    const side = document.getElementById('side-me');
    const chip = document.getElementById('me-chip');
    const sig = p ? [p.id, p.name, p.xp, JSON.stringify(p.char), p.title].join('|') : '';
    if (side && side.dataset.sig !== sig) {
      side.dataset.sig = sig; side.hidden = !p;
      if (p) {
        const x = xpInfo(p);
        side.innerHTML = `<span class="me-row">${avatar(p, 'md')}<span class="me-txt"><b>${esc(p.name)}</b><small>Nível ${x.lv} · ${x.tier[2]}</small></span></span>${xpBar(p)}<span class="xp-line"><span>${x.top ? 'Nível máximo' : 'XP do nível'}</span><b>${x.top ? p.xp : `${x.have} / ${x.need}`}</b></span>`;
        side.setAttribute('aria-label', `Seu perfil: ${p.name}, nível ${x.lv}`);
      }
    }
    if (chip && chip.dataset.sig !== sig) {
      chip.dataset.sig = sig; chip.hidden = !p;
      if (p) { const x = xpInfo(p); chip.innerHTML = `${avatar(p, 'sm')}<span>Nv <em>${x.lv}</em></span>`; chip.setAttribute('aria-label', `Seu perfil: nível ${x.lv}`); }
    }
  }

  const HOME_ICONS = {
    guess: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
    battle: '<rect x="3" y="6" width="8" height="12" rx="1.5"/><rect x="13" y="6" width="8" height="12" rx="1.5"/>',
    inf: '<path d="M6.5 9C4.6 9 3 10.3 3 12s1.6 3 3.5 3c3.5 0 7.5-6 11-6 1.9 0 3.5 1.3 3.5 3s-1.6 3-3.5 3c-3.5 0-7.5-6-11-6z"/>',
    chars: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1-4 3.8-6 7-6s6 2 7 6"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
    room: '<path d="M5 12.5a10 10 0 0 1 14 0M8 15.5a6 6 0 0 1 8 0"/><circle cx="12" cy="18.5" r="1" fill="currentColor"/>',
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  };
  function hIco(n) { return `<svg class="h-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HOME_ICONS[n] || ''}</svg>`; }
  const BRAND_SYM = '<svg class="brand-sym" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#C6F16D"/><circle cx="32" cy="32" r="24" fill="none" stroke="#0B0D0B" stroke-opacity=".22" stroke-width="1.5"/><circle cx="32" cy="32" r="18.5" fill="none" stroke="#0B0D0B" stroke-opacity=".22" stroke-width="1.5"/><path d="M44 13.5a24 24 0 0 1 8.5 10" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/><circle cx="32" cy="32" r="11" fill="#0B0D0B"/><path d="M5 32h5l3-7 4 14 4-11 3 6 3-2h5" fill="none" stroke="#0B0D0B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="32" r="4" fill="#C6F16D"/></svg>';
  function eqBars(n) { return `<span class="eq" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span>`; }
  function lastSetupLabel() {
    const n = game.players.filter((pl) => pl.name || pl.user || pl.owner).length || game.players.length;
    if (game.kind === 'battle') return `Batalha de capas · ${game.bcfg.size} ${kindWord(game.bcfg.kinds || 'album')} · ${game.bcfg.by === 'artist' ? 'por artista' : esc(game.bcfg.genre || '')}`;
    return `${(ROOMS[room()] || {}).name || ''} · ${(MODES[game.mode] || {}).name || ''} · ${n} ${n === 1 ? 'jogador' : 'jogadores'}`;
  }
  function renderHome() {
    const p = myProfile();
    const playing = game.screen !== 'setup';
    const h = history();
    const recent = h.slice(0, 5);
    const x = p ? xpInfo(p) : null;
    const st = p ? p.stats : {};
    const roomCard = Net.online ? (() => {
      const on = game.online || [];
      const names = game.players.filter((pl) => !vacant(pl)).slice(0, 8);
      return `<section class="home-room" aria-label="Sala">
        <div class="hr-head"><span class="live-dot" aria-hidden="true"></span><div><p class="eyebrow">${isHost() ? 'Você é o anfitrião' : 'Você está na sala'}</p><h3>${playing ? 'Partida em andamento' : 'Sala aberta, esperando a partida'}</h3></div></div>
        <div class="hr-people">${names.map((pl) => `<span class="hr-person${isOnline(pl) ? '' : ' off'}" title="${esc(pl.name || '')}">${avatar(pl, 'sm')}</span>`).join('')}<span class="muted small">${on.length || 1} conectado${(on.length || 1) === 1 ? '' : 's'}</span></div>
        <button class="btn primary small" data-action="nav" data-to="${playing ? 'game' : (game.kind === 'battle' ? 'battle' : 'guess')}">${playing ? 'Voltar para a partida' : 'Ir para a sala'}</button>
      </section>`;
    })() : '';
    const tiles = [
      ['guess', 'Adivinhar', 'O DJ da vez toca, você descobre a música. Sozinho, juntos ou online.', ['5 modos', 'Deezer, YouTube ou pasta'], `<span class="art-rings" aria-hidden="true"><i></i><i></i><i></i></span>${eqBars(18)}`],
      ['battle', 'Batalha de capas', 'Duas capas por vez, vocês votam em qual segue até sobrar o campeão.', ['4 a 256 álbuns', 'Repescagem'], '<span class="art-covers" aria-hidden="true"><i></i><b>VS</b><i></i></span>'],
      ['inf', 'Modo infinito', 'Um segundo de música. Errou? Ganha mais um. Não acaba nunca.', ['Trechos de 1 a 5s', 'Desafio do dia'], `<span class="art-steps" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => `<i style="--h:${n * 18}%"><small>${n}s</small></i>`).join('')}</span>`],
      ['chars', 'Personagens', 'Monte o seu boneco, suba de nível e libere roupas, molduras e títulos.', ['Até o nível 100', 'Ligas e títulos'], `<span class="art-char" aria-hidden="true">${avatar(p || { name: 'NA' }, 'lg')}</span>`],
    ];
    return `
      <section class="home-hero">
        <div class="hh-copy">
          <p class="eyebrow">NA MOSCA</p>
          <h1>Acertou a música. <em>Na Mosca.</em></h1>
          <p class="hh-sub">Adivinhe com os amigos, vote nas capas, encare o modo infinito e suba de nível.</p>
          <div class="hh-btns">
            <button class="btn primary big" data-action="nav" data-to="${playing ? 'game' : 'guess'}">${hIco('play')}${playing ? 'Voltar para a partida' : 'Jogar agora'}</button>
            ${playing ? '' : `<button class="btn ghost big hh-last" data-action="nav" data-to="${game.kind === 'battle' ? 'battle' : 'guess'}"><span><small>Última configuração</small>${lastSetupLabel()}</span>${hIco('arrow')}</button>`}
          </div>
        </div>
        <div class="hh-art" aria-hidden="true"><span class="hh-ring r1"></span><span class="hh-ring r2"></span><span class="hh-ring r3"></span>${BRAND_SYM}</div>
      </section>
      ${roomCard}
      <section class="home-modes" aria-label="Modos de jogo">
        ${tiles.map(([k, t, d, chips, art]) => `<button class="mode-tile t-${k}" data-action="nav" data-to="${k}">
          <span class="mt-art">${art}</span>
          <span class="mt-body"><span class="mt-title">${hIco(k)}<b>${t}</b></span><span class="mt-desc">${d}</span><span class="mt-chips">${chips.map((c) => `<span>${c}</span>`).join('')}</span></span>
        </button>`).join('')}
      </section>
      <div class="home-cols">
        <section class="home-panel home-prog" aria-label="Sua progressão">
          <h2>Sua progressão</h2>
          ${p ? `<div class="hp-me">${avatar(p, 'lg')}<div class="me-txt"><b>${esc(p.name)}</b><small>@${esc(p.id)} · ${esc(titleName(p))}</small><span class="tier" data-tier="${x.tier[1]}">Liga ${x.tier[2]} · Nível ${x.lv}</span></div></div>
            ${xpBar(p)}<span class="xp-line"><span>${x.top ? 'Nível máximo alcançado' : `Faltam ${x.need - x.have} XP para o nível ${x.lv + 1}`}</span><b>${x.top ? p.xp : `${x.have} / ${x.need}`}</b></span>
            <div class="hp-stats">${[['Partidas', st.games], ['Vitórias', st.wins], ['Acertos', st.hits], ['Melhor sequência', st.bestStreak]].map(([l, v]) => `<span><b>${v || 0}</b><small>${l}</small></span>`).join('')}</div>`
          : `<p class="muted">Crie o seu personagem para ganhar XP, subir de liga e liberar itens.</p><button class="btn small" data-action="nav" data-to="chars">${hIco('chars')}Criar personagem</button>`}
        </section>
        <section class="home-panel home-recent" aria-label="Atividades recentes">
          <h2>Atividades recentes</h2>
          ${recent.length ? `<ul class="hr-list">${recent.map((it) => { const [d, k, a, b] = historyLine(it); return `<li><span class="hr-ico">${hIco(it.kind === 'battle' ? 'battle' : it.kind === 'game' ? 'guess' : 'inf')}</span><span class="hr-txt"><b>${k}</b><small>${a}${b ? ' · ' + b : ''}</small></span><span class="muted small">${d}</span></li>`; }).join('')}</ul>`
          : '<p class="muted">Suas partidas, batalhas e sessões do infinito aparecem aqui.</p>'}
        </section>
      </div>`;
  }

  function render() {
    const keep = focusSnapshot();
    if (Suggest.box) Suggest.close();
    $app.dataset.view = ui.settingsOpen ? 'settings' : ui.avatarId ? 'avatar' : ui.page ? ui.page : (game.screen || 'setup');
    const live = liveBlocks();
    if (loginGate()) {
      // Tela de entrada: só redesenha se mudou algo (aba ou erro). Redesenhar apagava o que estava sendo digitado
      // e fazia o navegador achar que o login tinha sido enviado (o "Salvar senha?" do nada).
      const html = renderLoginGate();
      const sig = (html.match(/data-keep="([^"]*)"/) || [])[1];
      $app.dataset.view = 'login';
      if (!$app.querySelector('section.gate') || !sig || !live.has(sig)) { $app.innerHTML = html; keepLive(live); }
      paintShell(); Theme.paint(); Volume.paint(); focusRestore(keep); return;
    }
    $app.innerHTML = ui.settingsOpen ? renderSettings() : ui.avatarId ? renderAvatarEditor() : ui.page === 'home' ? renderHome() : ui.page === 'chars' ? renderChars() : ui.page === 'inf' ? renderInf() : ({ setup: renderSetup, turn: renderTurn, pick: renderPick, play: renderPlay, result: renderResult, end: renderEnd, battle: renderBattle, 'battle-end': renderBattleEnd }[game.screen] || renderSetup)();
    // O iframe do YouTube nunca muda de lugar no DOM (mover recarrega o vídeo); só aparece ou some.
    keepLive(live);
    $ytHolder.classList.toggle('show', !ui.settingsOpen && game.screen === 'play' && !!game.current && game.current.source === 'youtube' && (isDriver() || settings.sound || game.mode === 'video'));
    placeVideo();
    if (game.screen === 'play' && isImageMode()) drawPixel();
    paintShell();
    Theme.paint();
    Volume.paint();
    updateLive();
    paintFrames();
    focusRestore(keep);
  }

  function scoreboard(highlight) {
    return `<ol class="scoreboard">${game.players.map((p, i) => `
      <li class="${highlight && highlight.includes(i) ? 'hl' : ''}">
        ${avatar(p, 'sm')}<span class="sb-name">${esc(p.name)}${highlight && highlight[0] === i ? ' <em class="sb-tag">DJ</em>' : highlight && highlight[1] === i ? ' <em class="sb-tag go">Adivinha</em>' : ''}<small class="sb-title">${esc(plTitle(p))}</small></span>
        <span class="sb-artist">${esc(p.artist)}</span>
        <span class="sb-score">${p.score}</span>
      </li>`).join('')}</ol>`;
  }

  function netCard() {
    if (!Net.online) return '';
    const host = isHost();
    const addrs = (Net.info.addresses || []).map((a) => `<li><code>${esc(location.protocol + '//' + a.ip + ':' + location.port + '/')}</code> <small>${esc(a.name || '')}</small></li>`).join('');
    return `
      <section class="card net">
        <h2>Sala na rede</h2>
        ${host ? `
          <p class="muted small">Mande para os amigos só o arquivo <b>Entrar no Adivinha o Som.cmd</b> (está na pasta do jogo). Ele confere a versão, acha esta sala sozinho pelo Radmin VPN e abre. Deixe o jogo aberto enquanto jogam. Se não achar, eles abrem um dos endereços abaixo no navegador.</p>` : ''}
        <details class="help"><summary>Endereços da sala</summary>
          <ul class="addr">${addrs || '<li class="muted">(nenhum endereço de rede encontrado)</li>'}</ul>
        </details>
        ${meFields()}
      </section>`;
  }

  function meFields() {
    const sound = '';
    if (Accounts.on() && Accounts.me) return `<p class="muted small">Este aparelho é de <b>@${esc(Accounts.me)}</b> (${esc(Accounts.name(Accounts.me))}).</p>${sound}`;
    return `
      <label class="field">Este aparelho é de
        <select data-field="me">
          <option value="" ${!settings.me ? 'selected' : ''}>Ninguém em especial (controla tudo)</option>
          ${game.players.filter((p) => p.name.trim()).map((p) => `<option value="${esc(p.name)}" ${settings.me === p.name ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
        </select>
      </label>
`;
  }

  function genreOptions() {
    if (game.source === 'local') {
      const gs = Sources.local.genres();
      return `<option value="" ${!game.genre ? 'selected' : ''}>Todos os artistas da pasta</option>` +
        gs.map((g) => `<option value="${esc(g)}" ${game.genre === g ? 'selected' : ''}>${esc(g)}</option>`).join('');
    }
    return `<option value="__all" ${game.genre === '__all' ? 'selected' : ''}>Misturado (todos os gêneros)</option>` +
      Object.keys(GENRES).map((g) => `<option value="${esc(g)}" ${game.genre === g ? 'selected' : ''}>${esc(g)}</option>`).join('');
  }

  function localStatus() {
    const n = Sources.local.tracks.length;
    if (!n) {
      return `<p class="warn">Nenhuma música encontrada. ${Net.online
        ? 'Coloque arquivos na pasta <b>musicas</b> do jogo (ex.: <code>musicas/Funk/Anitta/Envolver.mp3</code>) e toque em <button class="link" data-action="reload-library">Atualizar</button>.'
        : 'Escolha a pasta em <button class="link" data-action="settings">Ajustes</button>.'}</p>`;
    }
    return `<p class="muted small">${n} música(s) de ${Sources.local.artists().length} artista(s). <button class="link" data-action="reload-library">Atualizar</button></p>`;
  }

  // Cada aparelho edita só a linha do seu jogador; linha sem dono quem edita é quem hospeda
  function ownsRow(p) { return !Net.online || p.owner === DEVICE_ID || (!p.owner && isHost()); }
  function takeRow(i) {
    if (!isHost()) {
      const pl = game.players[i];
      if (pl) { settings.me = pl.name; saveSettings(); }
      return act('row', { i, claim: true });
    }
    game.players.forEach((p) => { if (p.owner === DEVICE_ID) delete p.owner; });
    const pl = game.players[i];
    if (!pl) return;
    pl.owner = DEVICE_ID;
    settings.me = pl.name; saveSettings();
    game.devices = game.devices || {};
    if (pl.name) game.devices[DEVICE_ID] = pl.name; else delete game.devices[DEVICE_ID];
  }

  // Quem está com o jogo aberto agora: cada aparelho avisa a cada 5s enquanto está no menu; o host publica a lista
  var Lobby = {
    seen: {},
    refresh() {
      if (!isHost() || !Net.online) return;
      const now = Date.now();
      Lobby.seen[DEVICE_ID] = now;
      const on = Object.keys(Lobby.seen).filter((d) => now - Lobby.seen[d] < 12000).sort();
      if ((game.online || []).join() !== on.join()) { game.online = on; saveGame(); if (game.screen === 'setup') render(); }
    },
    tick() {
      if (!Net.online || !autoLobby() || game.screen !== 'setup') return;
      if (isHost()) Lobby.refresh(); else act('ping', {});
    },
  };
  function isOnline(p) { return !Net.online || p.owner === DEVICE_ID || (game.online || []).includes(p.owner); }

  // Sala com login (rede ou celulares): cada aparelho entra sozinho com a própria conta, ninguém escolhe por ninguém
  function autoLobby() { return Accounts.on() && game.kind !== 'battle' && (room() === 'online' || room() === 'localDevices'); }
  function vacant(p) { return !p.user && !p.owner; }
  function joinRow(dev, id) {
    if (!id) return false;
    const name = Accounts.name(id) || (getProfile(id) || {}).name || id;
    let changed = false;
    for (let k = game.players.length - 1; k >= 0; k--) { // o aparelho trocou de conta: sai a linha antiga
      const o = game.players[k];
      if (o.owner === dev && o.user !== id) { if (game.players.length > 1) game.players.splice(k, 1); else Object.assign(o, blankPlayer()); changed = true; }
    }
    let pl = game.players.find((o) => o.user === id);
    if (!pl) {
      if (game.screen !== 'setup') return changed;
      pl = game.players.find(vacant);
      if (!pl) { pl = blankPlayer(); game.players.push(pl); }
    }
    if (pl.user !== id || pl.owner !== dev || pl.name !== name) { pl.user = id; pl.owner = dev; pl.name = name; changed = true; }
    game.devices = game.devices || {};
    if (game.devices[dev] !== name) { game.devices[dev] = name; changed = true; }
    if (changed && game.screen === 'setup' && game.artistMode === 'random' && !pl.artist && !genreOnly()) rollArtist(game.players.indexOf(pl));
    return changed;
  }
  function ensureJoined() {
    if (!autoLobby() || !Accounts.me || game.screen !== 'setup') return;
    const me = Accounts.me;
    const pl = game.players.find((o) => o.user === me);
    if (pl && pl.owner === DEVICE_ID) return;
    if (!pl && (game.kicked || {})[me]) return;
    if (isHost()) { if (room() === 'online' && joinRow(DEVICE_ID, me)) { saveGame(); render(); } return; }
    if (Date.now() - (ui.joinSent || 0) < 2000) return;
    ui.joinSent = Date.now();
    act('join', {});
  }

  // Na sala em rede, quem hospeda (o PC do Jogar.bat) escolhe os modos e as regras
  function isHost() {
    if (!Net.online) return true;
    if (Net.info && typeof Net.info.host === 'boolean') return Net.info.host; // o servidor confirma pelo endereço
    return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  }
  function hostLock(html) {
    if (isHost()) return html;
    return `<p class="note host-note">Quem hospeda a sala escolhe o modo e as regras. ${Accounts.on() ? 'Aqui você muda só as suas escolhas.' : 'Aqui você acompanha e escolhe só o seu nome em "Este aparelho é de".'}</p><fieldset class="locked-set" disabled>${html}</fieldset>`;
  }

  function kindSwitch() {
    return `<div class="kind-switch" role="tablist">
      <button class="${!ui.page && game.kind !== 'battle' ? 'on' : ''}" data-action="kind" data-kind="guess" role="tab">Adivinhar</button>
      <button class="${!ui.page && game.kind === 'battle' ? 'on' : ''}" data-action="kind" data-kind="battle" role="tab">Batalha</button>
      <button class="${ui.page === 'inf' ? 'on' : ''}" data-action="kind" data-kind="inf" role="tab">Infinito</button>
      <button class="${ui.page === 'chars' ? 'on' : ''}" data-action="kind" data-kind="chars" role="tab">Personagens</button>
    </div>`;
  }

  function updateCard() {
    const u = ui.update;
    if (!u) return '';
    const win = /Windows/i.test(navigator.userAgent);
    return `
      <section class="card update-card">
        <span class="eyebrow">Versão nova: ${esc(u.tag)}</span>
        <p>${win ? 'Feche o jogo e abra o <b>Adivinha o Som</b> de novo: ele se atualiza sozinho e mantém suas músicas e configurações.' : 'Baixe a versão nova e extraia por cima da pasta do jogo. Suas músicas e configurações continuam.'}</p>
        <a class="btn small" href="${esc(u.url)}" target="_blank" rel="noopener">Ver o que mudou</a>
      </section>`;
  }

  // Confere no GitHub se saiu versão nova (o Jogar.bat atualiza sozinho; aqui só avisa)
  function verNum(v) { return String(v || '').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0); }
  function isNewer(a, b) {
    const x = verNum(a), y = verNum(b);
    for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
    return false;
  }
  async function checkUpdate() {
    if (window.ADOS_PREVIEW || !VERSION) return;
    try {
      // Lê o VERSION do GitHub (raw), e não a API: a API aceita só 60 consultas por hora por internet,
      // e cada aparelho aberto na mesma casa gastava uma, deixando o Jogar.bat sem conseguir atualizar.
      const r = await fetch('https://raw.githubusercontent.com/carlosealmeida-byte/Adivinha-o-Som/main/VERSION', { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.text()).trim();
      if (/^\d+\.\d+\.\d+$/.test(v) && isNewer(v, VERSION)) { ui.update = { tag: 'v' + v, url: 'https://github.com/carlosealmeida-byte/Adivinha-o-Som/releases/latest' }; render(); }
    } catch (e) { /* sem internet: segue a versão atual */ }
  }

  // Linha de quem entrou na sala pela conta: nome e personagem vêm da conta, o artista só o dono muda
  function lobbyRow(p, i, random) {
    const host = isHost();
    const btns = `<div class="row-btns" ${host ? '' : 'hidden'}>
        <button class="mini" data-action="up" data-i="${i}" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button>
        <button class="mini" data-action="down" data-i="${i}" aria-label="Descer" ${i === game.players.length - 1 ? 'disabled' : ''}>${icon('down')}</button>
        <button class="mini danger" data-action="remove" data-i="${i}" aria-label="Tirar da sala" title="Tirar da sala" ${game.players.length <= 1 ? 'disabled' : ''}>${icon('close')}</button>
      </div>`;
    if (vacant(p)) return `<div class="player-row vacant"><span class="av-btn ghost-av">${avatar({ name: '?' }, 'md')}<span class="order">${i + 1}</span></span><div class="player-fields"><p class="muted">Vaga livre: esperando alguém entrar com a conta</p></div>${btns}</div>`;
    const own = p.owner === DEVICE_ID && p.user === Accounts.me;
    const pr = getProfile(p.user);
    return `
      <div class="player-row lobby ${own ? 'is-me' : 'not-mine'}">
        <button class="av-btn" data-action="edit-avatar" data-i="${i}" ${own ? '' : 'disabled'} aria-label="Personagem de ${esc(p.name)}">${avatar(p, 'md')}<span class="order">${i + 1}</span></button>
        <div class="player-fields">
          <div class="name-line"><b class="row-name">${esc(p.name)}</b><small class="muted">@${esc(p.user)}${pr ? ' · Nv ' + levelOf(pr.xp) : ''}${own ? ' · você' : ''}</small><span class="conn ${isOnline(p) ? 'on' : ''}">${isOnline(p) ? 'conectado' : 'fora da sala'}</span></div>
          ${genreOnly() ? '' : `<div class="artist-line">
            ${own ? `<input type="text" placeholder="${random ? 'Sorteie ou digite' : 'Seu artista'}" value="${esc(p.artist)}" data-field="artist" data-i="${i}" maxlength="60" autocomplete="off" ${game.source === 'local' ? 'data-sugg="artist"' : ''}>
            ${random ? `<button class="mini dice" data-action="roll" data-i="${i}" aria-label="Sortear artista">${icon('reroll')}</button>` : ''}` : `<span class="row-artist ${p.artist ? '' : 'muted'}">${p.artist ? esc(p.artist) : 'Escolhendo o artista…'}</span>`}
          </div>`}
        </div>
        ${btns}
      </div>`;
  }
  function joinNote() {
    if (!Accounts.me || game.players.some((p) => p.user === Accounts.me)) return '';
    if (isHost() && room() === 'localDevices') return `<p class="muted small">Este computador é a central e não entra na roda. <button class="link" data-action="join-room">Quero jogar também</button></p>`;
    return `<p class="note">Você não está na roda. <button class="btn small" data-action="join-room">Entrar na sala</button></p>`;
  }

  // Quem está logado joga como ele mesmo: no modo Sozinho a linha é a da conta, sem nome nem seletor.
  // Só em "Juntos num aparelho" dá para colocar outras pessoas (com conta ou de convidado) no mesmo aparelho.
  function selfId() {
    if (Accounts.on()) return Accounts.me || '';
    return settings.myUser && getProfile(settings.myUser) ? settings.myUser : '';
  }
  function syncSelf() {
    const id = selfId();
    if (!id || room() !== 'solo' || !isHost()) return false;
    const p = game.players[0] || (game.players[0] = blankPlayer());
    const name = Accounts.name(id) || (getProfile(id) || {}).name || id;
    if (game.players.length !== 1 || p.user !== id || p.name !== name) {
      game.players.length = 1; p.user = id; p.name = name; saveGame();
    }
    return true;
  }
  function selfRow(p, i, random, localArtists) {
    const pr = getProfile(p.user);
    return `
      <div class="player-row self">
        <button class="av-btn" data-action="edit-avatar" data-i="${i}" aria-label="Editar o seu personagem">${avatar(p, 'md')}</button>
        <div class="player-fields">
          <div class="name-line"><b class="row-name">${esc(p.name)}</b><small class="muted">@${esc(p.user)}${pr ? ' · Nv ' + levelOf(pr.xp) : ''}</small></div>
          ${genreOnly() ? '' : `<div class="artist-line">
            <input type="text" placeholder="${random ? 'Sorteie ou digite o artista' : 'Qual artista você quer?'}" value="${esc(p.artist)}" data-field="artist" data-i="${i}" maxlength="60" autocomplete="off" aria-label="Artista" ${localArtists.length ? 'data-sugg="artist"' : ''}>
            ${random ? `<button class="mini dice" data-action="roll" data-i="${i}" aria-label="Sortear artista">${icon('reroll')}</button>` : ''}
          </div>`}
        </div>
      </div>`;
  }

  function renderSetup() {
    if (game.kind === 'battle') return updateCard() + kindSwitch() + netCard() + hostLock(renderBattleSetup());
    const self = syncSelf();
    const ps = game.players;
    const random = game.artistMode === 'random';
    const localArtists = game.source === 'local' ? Sources.local.artists() : [];
    const lobby = autoLobby();
    return `
      ${updateCard()}
      ${kindSwitch()}
      ${netCard()}
      ${roomPicker()}
      <section class="card">
        <h1>Quem vai jogar?</h1>
        ${lobby ? `<p class="muted">${room() === 'localDevices' ? 'O computador do host é a central: ele escolhe e toca as músicas.' : 'Na sua vez você é o DJ e escolhe a música de quem vem depois.'} Cada um abre o jogo no próprio aparelho, entra na conta e aparece aqui sozinho. Cada um escolhe só o próprio artista e o próprio personagem; quem hospeda cuida do modo, das regras e da ordem.</p>${joinNote()}` : `
        ${Net.online && !isHost() ? '<p class="note host-note">Quem hospeda escolhe quantas pessoas, o modo e as regras. Aqui você preenche só a sua linha: toque em "Sou eu" e coloque seu nome e seu artista.</p>' : ''}
        <p class="muted">${room() === 'localDevices' ? 'O computador do host é a central: ele escolhe e toca as músicas. Cada um entra pelo celular, toca em "Sou eu" e chuta por lá.' : room() === 'online' ? 'Cada um entra pelo próprio aparelho e toca em "Sou eu". Na sua vez você é o DJ e escolhe a música de quem vem depois.' : ps.length === 1 ? 'Jogando sozinho: o app escolhe e toca as músicas, e você tenta adivinhar.' : 'Coloque na ordem da roda. Na sua vez você é o DJ e toca uma música do artista de quem vem <b>depois</b> de você, que tenta adivinhar.'}</p>`}
        <fieldset class="plain-set" ${isHost() ? '' : 'disabled'}>
        <div class="two">
          ${lobby ? `<p class="field lobby-count"><b>${ps.filter((o) => !vacant(o)).length}</b> na sala</p>` : self ? '' : `<label class="field">Quantas pessoas
            <select data-field="count" ${room() === 'solo' ? 'disabled' : ''}>
              ${Array.from({ length: 12 }, (_, k) => k + 1).filter((n) => room() === 'solo' ? n === 1 : n > 1).map((n) => `<option value="${n}" ${ps.length === n ? 'selected' : ''}>${n === 1 ? '1 (sozinho)' : n}</option>`).join('')}
            </select>
          </label>`}
          ${genreOnly() ? `<label class="field">Gênero sorteado
            <select data-field="genre">${genreOptions()}</select>
          </label>` : `<label class="field">Artistas
            <select data-field="artistMode">
              <option value="choose" ${!random ? 'selected' : ''}>Cada um escolhe</option>
              <option value="random" ${random ? 'selected' : ''}>Sorteados por gênero</option>
            </select>
          </label>`}
        </div>
        ${genreOnly() ? `<p class="note">${game.mode === 'cover' ? 'No modo capa os álbuns são sorteados do gênero escolhido, não precisa escolher artista. Vale acertar o nome do álbum.' : 'No modo foto os artistas são sorteados do gênero escolhido.'}</p>` : ''}
        ${random && !genreOnly() ? `
          <div class="random-box">
            <label class="field">Gênero
              <select data-field="genre">${genreOptions()}</select>
            </label>
            <button class="btn" data-action="roll-all">Sortear artistas</button>
          </div>` : ''}
        </fieldset>
        ${lobby && ps.some((p) => !vacant(p)) ? `<div class="lobby-hero">${ps.filter((p) => !vacant(p)).map((p) => `<div class="lh ${isOnline(p) ? 'on' : ''}">${avatar(p, 'lg')}<b>${esc(p.name)}</b><small>${esc(plTitle(p))}</small></div>`).join('')}</div>` : ''}
        <div class="players">
          ${ps.map((p, i) => { if (lobby) return lobbyRow(p, i, random); if (self) return selfRow(p, i, random, localArtists); const own = ownsRow(p); return `
            <div class="player-row ${own ? '' : 'not-mine'}">
              <button class="av-btn" data-action="edit-avatar" data-i="${i}" ${own ? '' : 'disabled'} aria-label="Personagem de ${esc(p.name || 'jogador ' + (i + 1))}">${avatar(p, 'md')}<span class="order">${i + 1}</span></button>
              <div class="player-fields">
                <div class="name-line">
                  <input type="text" placeholder="Nome" value="${esc(p.name)}" data-field="name" data-i="${i}" maxlength="24" autocomplete="off" ${own ? '' : 'disabled'}>
                  ${own ? userSelect(p, i) + (Net.online && !p.owner && !Accounts.on() ? `<button class="btn small ghost" data-action="claim-row" data-i="${i}">Sou eu</button>` : '') : Net.online && !p.owner && !Accounts.on() ? `<button class="btn small" data-action="claim-row" data-i="${i}">Sou eu</button>` : `<span class="row-owner">${p.owner && p.owner !== DEVICE_ID ? 'outro aparelho' : ''}</span>`}
                </div>
                ${genreOnly() ? '' : `<div class="artist-line">
                  <input type="text" placeholder="${random ? 'Sorteie ou digite' : 'Artista escolhido'}" value="${esc(p.artist)}"  data-field="artist" data-i="${i}" maxlength="60" autocomplete="off" ${own ? '' : 'disabled'} ${localArtists.length ? 'data-sugg="artist"' : ''}>
                  ${random && own ? `<button class="mini dice" data-action="roll" data-i="${i}" aria-label="Sortear artista">${icon('reroll')}</button>` : ''}
                </div>`}
              </div>
              <div class="row-btns" ${isHost() ? '' : 'hidden'}>
                <button class="mini" data-action="up" data-i="${i}" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button>
                <button class="mini" data-action="down" data-i="${i}" aria-label="Descer" ${i === ps.length - 1 ? 'disabled' : ''}>${icon('down')}</button>
                <button class="mini danger" data-action="remove" data-i="${i}" aria-label="Remover" ${ps.length <= 1 ? 'disabled' : ''}>${icon('close')}</button>
              </div>
            </div>`; }).join('')}
        </div>
        ${ps.filter((p) => !vacant(p)).length > 1 ? `<p class="order-preview">${ps.filter((p) => !vacant(p)).map((p) => esc(p.name || '?')).join(' → ')} → ${esc((ps.find((p) => !vacant(p)) || {}).name || '?')}</p>` : ''}
      </section>

      ${hostLock(`
      <section class="card">
        <h2>Modo de jogo</h2>
        <div class="modes">
          ${Object.entries(MODES).map(([id, m]) => `
            <label class="mode ${game.mode === id ? 'on' : ''}">
              <input type="radio" name="mode" value="${id}" ${game.mode === id ? 'checked' : ''}>
                            <span><b>${m.name}</b><small>${m.desc}</small></span>
            </label>`).join('')}
        </div>
        ${sourceNote()}
      </section>

      <section class="card">
        <h2>Partida</h2>
        <label class="field">Quem ganha
          <select data-field="goal">
            <option value="rounds" ${game.goal === 'rounds' ? 'selected' : ''}>Mais pontos depois de X rodadas</option>
            <option value="points" ${game.goal === 'points' ? 'selected' : ''}>Primeiro a chegar em X pontos</option>
            ${duelOk() ? `<option value="duel" ${game.goal === 'duel' ? 'selected' : ''}>Duelo 1x1: melhor de X</option>` : ''}
          </select>
        </label>
        ${game.goal === 'duel' ? `
          <label class="field">Cada um adivinha
            <select data-field="rounds">
              ${[3, 5, 7, 9].map((n) => `<option value="${n}" ${game.rounds === n ? 'selected' : ''}>${n} vezes (melhor de ${n})</option>`).join('')}
            </select>
          </label>
          <p class="muted small">Os dois adivinham o mesmo número de vezes. Se um abrir vantagem que o outro não alcança mais, o duelo acaba antes. Empatou no fim: morte súbita.</p>` : game.goal === 'rounds' ? `
          <label class="field">Cada um adivinha
            <select data-field="rounds">
              ${[1, 2, 3, 5, 8, 10, 15, 20, 30].map((n) => `<option value="${n}" ${game.rounds === n ? 'selected' : ''}>${n + (n === 1 ? ' vez' : ' vezes')}</option>`).join('')}
            </select>
          </label>` : `
          <label class="field">Pontos para ganhar
            <select data-field="target">
              ${[3, 5, 7, 10, 15, 20, 30].map((n) => `<option value="${n}" ${game.target === n ? 'selected' : ''}>${n} pontos</option>`).join('')}
            </select>
          </label>`}
        <label class="field">Músicas vêm do
          <select data-field="source">
            ${Object.entries(SOURCES).map(([id, label]) => `<option value="${id}" ${game.source === id ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
        </label>
        ${game.source === 'youtube' && !settings.ytKey ? `<p class="warn">Falta a chave do YouTube neste aparelho. <button class="link" data-action="settings">Colocar agora</button></p>` : ''}
        ${game.source === 'local' ? localStatus() : ''}
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        <button class="btn primary big" data-action="start">Começar</button>
      </section>`)}`;
  }

  function duelOk() { return (autoLobby() ? game.players.filter((p) => !vacant(p)).length : game.players.length) === 2; }

  function sourceNote() {
    if (game.source !== 'deezer') return '';
    if (game.mode === 'intro') return `<p class="note">No Deezer só existe uma prévia de 30s, e ela nem sempre é o começo da música. Para o instrumental de verdade, use o YouTube ou a pasta de músicas.</p>`;
    if (game.mode === '30s') return `<p class="note">No Deezer toca a prévia oficial de 30s, que costuma ser um trecho do meio. Para os primeiros 30s exatos, use o YouTube ou a pasta de músicas.</p>`;
    return `<p class="note">No Deezer só existe a prévia de 30s. Para a música inteira, use o YouTube ou a pasta de músicas.</p>`;
  }

  function goalLabel() {
    const n = totalTurns();
    if (game.sudden) return `Morte súbita · volta extra ${game.extra}`;
    if (isDuel()) return `Duelo · rodada ${Math.floor(game.turn / 2) + 1} de ${game.rounds}`;
    return game.goal === 'points'
      ? `Rodada ${game.turn + 1} · primeiro a ${game.target} pontos`
      : `Rodada ${game.turn + 1}${n !== Infinity ? ' de ' + n : ''}`;
  }

  function renderTurn() {
    const d = dj();
    const g = guesser();
    const driver = isDriver();
    const r = room();
    const me = settings.me;
    const hint = isSolo() ? (game.mode === 'cover' ? 'O app sorteia um álbum. Tente adivinhar o nome dele!' : game.mode === 'artist' ? 'O app sorteia um artista. Tente adivinhar quem é!' : 'O app sorteia a música e toca. Tente adivinhar!')
      // só no "Juntos num aparelho" o aparelho passa de mão em mão
      : !Net.online || r === 'local1' ? `Passe o celular para <b>${esc(d.name)}</b>. ${esc(g.name)}, não olhe a tela.`
      : r === 'localDevices' && isHost() ? `<b>${esc(d.name)}</b> escolhe a música aqui no computador. ${esc(g.name)} chuta pelo próprio celular.`
      : r === 'localDevices' ? (me === g.name ? `É a sua vez de adivinhar! Quando a música tocar na caixinha, chute aqui.` : me === d.name ? 'Você é o DJ! Escolha a música no computador da sala.' : `${esc(d.name)} está escolhendo a música no computador.`)
      : me === d.name ? 'Você é o DJ! Escolha a música.'
      : me === g.name ? `É a sua vez de adivinhar! Aguarde ${esc(d.name)} escolher.`
      : driver ? `${esc(d.name)} ainda não entrou na sala, então este computador escolhe a música por ele.`
      : me ? `Aguarde ${esc(d.name)} escolher a música.`
      : 'Escolha em "Este aparelho é de" quem você é. Só o aparelho do DJ toca, pausa e escolhe a música.';
    return `
      <section class="card turn">
        <p class="eyebrow">${goalLabel()} · ${MODES[game.mode].name}</p>
        ${isSolo() ? `<div class="versus solo"><div>${avatar(g, 'lg')}<b>${esc(g.name)}</b><small>${esc(plTitle(g))}</small></div></div>` : `<div class="versus">
          <div>${avatar(d, 'md')}<small>DJ</small><b>${esc(d.name)}</b></div>
          <span class="arrow">→</span>
          <div>${avatar(g, 'md')}<small>Adivinha</small><b>${esc(g.name)}</b></div>
        </div>`}
        ${isDuel() || game.sudden ? `<p class="duel-score">${game.players.map((p) => `<span>${esc(p.name)} <b>${p.score}</b></span>`).join('<i>×</i>')}</p>` : ''}
        ${game.sudden ? '<p class="note sudden">Empate no fim! Morte súbita: mais uma volta para cada um até alguém passar na frente.</p>' : ''}
        <p class="big-artist">${game.mode === 'artist' ? `Artista sorteado de <b>${esc(genreLabel())}</b>` : game.mode === 'cover' ? `Álbum sorteado de <b>${esc(genreLabel())}</b>` : `Artista: <b>${esc(g.artist)}</b>`}</p>
        <p class="muted">${hint}</p>
        ${Net.online && !settings.me && !isHost() ? `<div class="me-inline">${meFields()}</div>` : ''}
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        ${driver ? `
          <button class="btn primary big" data-action="open-pick" ${ui.loading ? 'disabled' : ''}>${ui.loading ? (game.mode === 'cover' ? 'Sorteando um álbum…' : 'Buscando músicas…') : autoPick() ? (game.mode === 'cover' ? 'Sortear um álbum' : game.mode === 'artist' ? 'Sortear o artista' : 'Tocar uma música') : 'Escolher a música'}</button>
          <div class="btn-row">
            ${game.artistMode === 'random' && !genreOnly() ? `<button class="btn ghost" data-action="reroll-guesser">Outro artista</button>` : ''}
            ${genreOnly() ? '' : '<button class="btn ghost" data-action="change-artist">Trocar artista</button>'}
            <button class="btn ghost" data-action="skip-turn">Pular vez</button>
          </div>
          ${ui.editArtist ? `<div class="paste"><input id="new-artist" type="text" placeholder="Novo artista para ${esc(g.name)}" value="${esc(g.artist)}" autocomplete="off"><button class="btn small" data-action="save-artist">Salvar</button></div>` : ''}` : ''}
      </section>
      <section class="card">
        <h2>Placar</h2>
        ${scoreboard([djIndex(), guesserIndex()])}
        ${driver ? `<button class="btn ${ui.confirmEnd ? 'no' : 'ghost'} small" data-action="end-game">${ui.confirmEnd ? 'Toque de novo para encerrar' : 'Encerrar partida'}</button>` : ''}
      </section>`;
  }

  // Palco da música: disco com a capa escondida e uma onda que dança enquanto toca (só CSS, sem ler o áudio)
  const WAVE_N = 32;
  function waveHtml(on) {
    return `<div class="wave ${on ? 'on' : ''}" aria-hidden="true">${Array.from({ length: WAVE_N }, (_, i) => {
      const h = 18 + Math.round(Math.abs(Math.sin(i * 1.7) * 0.6 + Math.sin(i * 0.45) * 0.4) * 70);
      return `<i style="--h:${h}%;--d:${(0.55 + ((i * 37) % 9) / 20).toFixed(2)}s;--o:${(-((i * 13) % 10) / 10).toFixed(1)}s"></i>`;
    }).join('')}</div>`;
  }
  function stageHtml(on, who) {
    return `<div class="stage">
      <div class="disc ${on ? 'on' : ''}" aria-label="Capa escondida"><span>?</span></div>
      <div class="stage-side">${who ? `<p class="stage-who">${who}</p>` : ''}${waveHtml(on)}</div>
    </div>`;
  }

  function waitingCard(text) {
    return `<section class="card center"><p class="eyebrow">${goalLabel()}</p><div class="pulse"><i></i><i></i><i></i><i></i></div><h1>${text}</h1>
      <p class="muted">${genreOnly() ? `Gênero: <b>${esc(genreLabel())}</b>` : `Artista: <b>${esc(guesser().artist)}</b>`}</p></section>`;
  }

  function renderPick() {
    if (!isDriver()) return waitingCard(`${esc(dj().name)} está escolhendo a música…`);
    if (!ui.tracks || ui.tracksTurn !== game.turn) {
      // chegou na tela de escolha sem a lista deste artista (veio de outro aparelho ou da vez anterior)
      if (!ui.loading && !ui.error) {
        ui.loading = true;
        loadTracks().then((ts) => { ui.tracks = ts; ui.tracksTurn = game.turn; ui.filter = ''; }, (e) => { ui.error = e.message || String(e); }).then(() => { ui.loading = false; render(); });
      }
      return ui.error ? `<section class="card"><p class="error">${esc(ui.error)}</p><button class="btn" data-action="back-turn">${icon('back')} Voltar</button></section>` : waitingCard('Buscando as músicas…');
    }
    const g = guesser();
    const tracks = ui.tracks || [];
    const f = norm(ui.filter);
    const list = tracks.filter((t) => !f || norm(t.title).includes(f));
    const ranked = game.source !== 'local' && !window.ADOS_PREVIEW; // Deezer e YouTube vêm das mais ouvidas para as menos
    return `
      <section class="card">
        <div class="head-row">
          <button class="btn ghost small" data-action="back-turn">${icon('back')} Voltar</button>
          <p class="eyebrow">Só o DJ olha</p>
        </div>
        <h1>${esc(g.artist)}</h1>
        <button class="btn primary big" data-action="random-track" ${tracks.length ? '' : 'disabled'}>Sortear uma música</button>
        <input type="search" class="search" placeholder="Procurar na lista…" value="${esc(ui.filter)}" data-field="filter" autocomplete="off">
        ${ranked ? '<p class="muted small">Das mais ouvidas para as menos ouvidas.</p>' : ''}
        ${game.source === 'youtube' ? `
          <div class="paste">
            <input type="url" placeholder="…ou cole um link do YouTube" data-field="yt-link" autocomplete="off">
            <button class="btn small" data-action="use-link">Usar</button>
          </div>` : ''}
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        <ul class="tracks">
          ${list.map((t) => {
            const played = game.played.includes(t.key);
            const pos = tracks.indexOf(t) + 1;
            const m = marks[t.key];
            return `<li><button class="track ${played ? 'played' : ''}" data-action="choose" data-key="${esc(t.key)}">
              ${t.cover ? `<img src="${esc(t.cover)}" alt="" loading="lazy">` : `<span class="noimg">${icon('note')}</span>`}
              <span class="t-title">${ranked ? `<small class="t-pos">${pos}º</small>` : ''}${esc(t.title)}${played ? ' <em>(já tocou)</em>' : ''}</span>
              ${m && (m.vocal != null || m.mutes.length) ? '<span class="t-mark" title="Tem marcações salvas">•</span>' : ''}
            </button></li>`;
          }).join('')}
        </ul>
        ${!list.length ? '<p class="muted">Nada encontrado.</p>' : ''}
      </section>`;
  }

  function renderPlay() {
    if (isImageMode()) return renderImagePlay(isDriver());
    if (!isDriver()) return renderListen();
    ensurePlayState();
    const c = game.current;
    const s = playState;
    const mark = markFor(c.key);
    let controls = '';
    if (game.mode === 'intro') {
      controls = `
        <button class="btn hit big" data-action="vocal" ${s.playing ? '' : 'disabled'}>Começou a cantar</button>
        <p class="muted small">${mark.vocal != null
          ? `Para sozinho em ${mark.vocal.toFixed(1)}s (marcado antes). <button class="link" data-action="clear-vocal">Apagar marca</button>`
          : `Sem marca ainda: para sozinho em ${settings.introMax}s se ninguém apertar.`}</p>`;
    } else if (game.mode === 'full') {
      controls = `
        <button class="btn hold big ${s.holding ? 'down' : ''}" data-hold="mute">Segure para abafar</button>
        <div class="btn-row">
          <button class="btn" data-action="seek" data-d="-10">−10s</button>
          <button class="btn" data-action="seek" data-d="10">+10s</button>
          <button class="btn" data-action="seek" data-d="30">+30s</button>
        </div>
        <p class="muted small">${mark.mutes.length
          ? `${mark.mutes.length} trecho(s) abafado(s) automaticamente. <button class="link" data-action="clear-mutes">Apagar</button>`
          : 'Os trechos que você abafar ficam salvos e são abafados sozinhos na próxima vez.'}</p>`;
    }
    return `
      <section class="card play">
        <p class="eyebrow">${MODES[game.mode].name}</p>
        <h1>${isSolo() ? 'Que música é essa?' : esc(guesser().name) + ', que música é essa?'}</h1>
        ${isSolo() ? '' : `<div class="dj-secret"><small>Só o DJ vê:</small> ${esc(c.title)}</div>`}
        ${game.mode === 'video' ? '<div id="video-slot" class="video-slot"></div>' : stageHtml(s.playing, isSolo() ? '' : `DJ <b>${esc(dj().name)}</b> tocando para <b>${esc(guesser().name)}</b>`)}
        <div class="meter"><div class="meter-fill" id="meter-fill"></div></div>
        <p class="clock"><span id="clock">0:00</span> <span id="state-label" class="muted">${esc(s.label || '')}</span></p>
        <div class="btn-row">
          <button class="btn primary" data-action="toggle-play">${s.playing ? 'Pausar' : (s.started ? 'Continuar' : 'Tocar')}</button>
          <button class="btn" data-action="restart">Do começo</button>
        </div>
        ${controls}
        ${s.error ? `<p class="error">${esc(s.error)} <button class="link" data-action="back-pick">Escolher outra</button></p>` : ''}
        ${s.started ? soundHint() : ''}
        ${guessBox()}
        ${canGuess() ? '<button class="btn ghost" data-action="reveal">Desistir e ver a resposta</button>' : ''}
      </section>`;
  }

  // Quem adivinha digita o nome da música (ou do artista, no modo foto) e o app confere. 3 chances.
  const MAX_TRIES = 3;
  function canGuess() {
    if (!Net.online) return true;
    const r = room();
    if (r === 'solo' || r === 'local1') return isHost();
    if (settings.me && settings.me === guesser().name) return true;
    return isHost() && !claimed(guesser().name) && (r === 'localDevices' || !isDriver() || !claimed(dj().name));
  }
  // Sem som? Volume do jogo em 0% é a causa mais comum (fica salvo neste aparelho)
  function soundHint() {
    if (Volume.get() === 0) return `<p class="note warn-note">O volume do jogo está em 0%. <button class="link" data-action="vol-max">Subir para 100%</button></p>`;
    return '<p class="muted small sound-help">Sem som? Confira o volume do jogo (alto-falante no topo), o do Windows e se a aba do navegador não está silenciada.</p>';
  }
  function guessBox() {
    const c = game.current;
    if (!c) return '';
    const tries = c.guesses || [];
    const left = MAX_TRIES - tries.length;
    const waiting = ui.sentGuess && !tries.includes(ui.sentGuess) ? `<p class="muted small">Chute enviado: "${esc(ui.sentGuess)}". Conferindo…</p>` : '';
    const sugg = ui.tracks && ui.tracksTurn === game.turn && game.mode !== 'artist' ? ui.tracks.map((t) => t.title) : [];
    const what = game.mode === 'artist' ? 'Nome do artista' : game.mode === 'cover' ? 'Nome do álbum' : 'Nome da música';
    const list = tries.length ? `<ul class="tries">${tries.map((t) => `<li>${icon('close')} ${esc(t)}</li>`).join('')}</ul>` : '';
    if (!canGuess()) return list ? `<p class="muted small">${esc(guesser().name)} já chutou:</p>${list}` : '';
    return `
      <div class="guess-box">
        <div class="inf-guess">
          <input type="text" id="guess" data-field="guess" data-sugg="guess" placeholder="${what}" autocomplete="off" value="${esc(ui.guess || '')}">
          <button class="btn primary" data-action="guess">Chutar</button>
        </div>
        ${waiting}
        <p class="muted small">${left} chance${left > 1 ? 's' : ''}. O app confere o nome, pode errar acento e letra pequena.</p>
        ${list}
      </div>`;
  }
  function checkGuess(text) {
    const c = game.current;
    if (game.mode === 'artist') return artistMatch(text, c.title);
    return sameName(text, c.title);
  }
  function submitGuess() {
    const c = game.current;
    const text = (ui.guess || '').trim();
    if (!c || !text) return;
    ui.guess = '';
    if (Net.online && !isHost()) { ui.sentGuess = text; act('guess', { text, key: c.key }); return render(); }
    judgeGuess(text);
  }
  // Só quem tem o nome da música confere (o host); o nome não vai para os outros aparelhos
  function judgeGuess(text) {
    const c = game.current;
    if (!c || game.screen !== 'play' || !c.title) return;
    c.guesses = c.guesses || [];
    if (checkGuess(text)) {
      c.verdict = { ok: true, text, tries: c.guesses.length + 1 };
      if (isImageMode()) { c.verdict.level = c.level || 0; c.verdict.pts = imagePoints(c.level); } // capa/foto: quanto menos nítida, mais pontos
      return finishGuess();
    }
    c.guesses.push(text);
    if (c.guesses.length >= MAX_TRIES) { c.verdict = { ok: false, text }; return finishGuess(); }
    saveGame(); render();
    const f = document.getElementById('guess'); if (f) f.focus();
  }
  function finishGuess() {
    stopAudio();
    game.playback = null;
    go('result');
  }

  function renderListen() {
    const pb = game.playback;
    return `
      <section class="card play center">
        <p class="eyebrow">${MODES[game.mode].name} · DJ: ${esc(dj().name)}</p>
        ${game.mode === 'video' ? '' : stageHtml(!!pb && pb.status === 'playing', `DJ <b>${esc(dj().name)}</b>`)}
        <h1>${esc(guesser().name)}, que música é essa?</h1>
        <p class="muted">Artista: <b>${esc(guesser().artist)}</b></p>
        ${game.mode === 'video' ? '<div id="video-slot" class="video-slot"></div>' : ''}
        <div class="meter"><div class="meter-fill" id="meter-fill"></div></div>
        <p class="clock"><span id="clock">0:00</span> <span id="state-label" class="muted"></span></p>
        ${guessBox()}
        ${canGuess() ? '<button class="btn ghost" data-action="reveal">Desistir e ver a resposta</button>' : ''}
      </section>`;
  }

  function renderResult() {
    const c = game.current;
    const g = guesser();
    return `
      <section class="card result">
        <p class="eyebrow">${game.mode === 'cover' ? 'O álbum era…' : game.mode === 'artist' ? 'O artista era…' : 'A música era…'}</p>
        ${c.cover ? framed(c.coverBig || c.cover, 'cover-frame') + '</span>' : ''}
        <h1>${esc(c.title)}</h1>
        <p class="muted">${esc(c.artist || g.artist)}${game.mode === 'cover' && c.year ? ' · ' + esc(c.year) : ''}</p>
        ${game.mode === 'cover' && c.song ? `<p class="muted small">Tocando: ${esc(c.song)}</p>` : ''}
        ${(() => {
          const v = c.verdict || { ok: false, text: '' };
          const who = isSolo() ? 'Você' : esc(g.name);
          return `<div class="verdict ${v.ok ? 'ok' : 'no'}">${v.ok
            ? `<b>${who} acertou! +${v.pts || 1}</b><small>Chutou "${esc(v.text)}"${v.tries > 1 ? ` na ${v.tries}ª tentativa` : ' de primeira'}${v.level != null ? ` com a nitidez ${v.level + 1} de ${PIX.length}` : ''}</small>`
            : `<b>${v.text ? `${who} errou` : `${who} desistiu`}</b>${(c.guesses || []).length ? `<small>Chutes: ${(c.guesses || []).map(esc).join(', ')}</small>` : ''}`}</div>`;
        })()}
        ${isDriver() || canGuess() ? `<button class="btn primary big" data-action="answer" data-ok="${c.verdict && c.verdict.ok ? 1 : 0}">${game.goal !== 'points' && game.turn + 1 >= totalTurns() ? 'Ver o resultado' : 'Próxima vez'}</button>` : `<p class="muted">Aguardando a próxima vez…</p>`}
      </section>`;
  }

  // MVP: quem mais acertou; desempata quem acertou mais de primeira e depois quem fez mais pontos
  function mvpOf() {
    const h = game.history || [];
    if (game.players.length < 2 || !h.length) return null;
    const rows = game.players.map((p) => {
      const mine = h.filter((x) => x.guesser === p.name);
      return { p, hits: mine.filter((x) => x.ok).length, first: mine.filter((x) => x.ok && x.tries === 1).length, plays: mine.length };
    }).sort((a, b) => b.hits - a.hits || b.first - a.first || b.p.score - a.p.score);
    if (!rows[0].hits) return null;
    if (rows[1] && rows[1].hits === rows[0].hits && rows[1].first === rows[0].first && rows[1].p.score === rows[0].p.score) return null;
    return rows[0];
  }
  function podiumHtml(ranking) {
    if (ranking.length < 2) return '';
    const top = ranking.slice(0, 3);
    const order = top.length === 3 ? [top[1], top[0], top[2]] : [top[1], top[0]];
    const place = (p) => ranking.filter((x) => x.score > p.score).length + 1;
    return `<div class="podium" style="--n:${order.length}">${order.map((p) => { const pl = place(p); return `
      <div class="pod pod-${pl}">
        ${pl === 1 ? `<span class="crown">${icon('crown')}</span>` : ''}
        ${avatar(p, pl === 1 ? 'xl' : 'lg')}
        <b>${esc(p.name)}</b>
        <div class="pod-step"><span>${pl}º</span><small>${p.score} pt${p.score === 1 ? '' : 's'}</small></div>
      </div>`; }).join('')}</div>`;
  }

  function endButtons() {
    const can = !Net.online || isHost() || game.players.some((p) => p.name === settings.me);
    if (!can) return '<p class="muted">Quem hospeda escolhe se vai ter revanche.</p>';
    return `<div class="end-btns">
      <button class="btn primary big" data-action="rematch">${icon('reroll')} Jogar de novo</button>
      <button class="btn big" data-action="to-menu">${icon('back')} Voltar ao menu</button>
    </div>
    <p class="muted small">Jogar de novo usa a mesma turma e as mesmas regras. No menu dá para trocar o modo, as regras e quem joga.</p>`;
  }
  // Prêmios da partida, um bloco por jogador: XP ganho, nível, liga, itens e títulos novos
  function rewardsCard(ranking) {
    const rw = game.rewards || {};
    const rows = ranking.map((pl) => {
      const id = effUser(pl);
      const r = id && rw[id];
      const pr = id && getProfile(id);
      if (!r || !pr) return '';
      const lvFrom = levelOf(r.from), lv = levelOf(pr.xp);
      const pct = Math.round(levelProgress(pr.xp) * 100);
      const chips = [];
      if (lv > lvFrom) chips.push(`<span class="rw-chip up">${icon('up')} Nível ${lv}</span>`);
      if (r.league) chips.push(`<span class="rw-chip league">Liga ${esc(r.league)}</span>`);
      r.titles.forEach((t) => chips.push(`<span class="rw-chip title">Título: ${esc(t)}</span>`));
      if (r.items.length) chips.push(`<span class="rw-chip item">Liberou: ${esc(r.items.join(', '))}</span>`);
      if (r.daily) chips.push('<span class="rw-chip">Bônus do dia</span>');
      if (r.cap) chips.push('<span class="rw-chip muted">Limite de XP de hoje</span>');
      return `<li class="rw">
        ${avatar(pl, 'md')}
        <div class="rw-body">
          <div class="rw-head"><b>${esc(pl.name)}</b><span class="rw-xp">+${r.xp} XP</span></div>
          <div class="rw-bar" title="${pct}% para o próximo nível"><i style="width:${pct}%"></i></div>
          <small class="muted">Nível ${lv}${lv > lvFrom ? ` (era ${lvFrom})` : ''} · ${esc(plTitle(pl))}</small>
          ${chips.length ? `<div class="rw-chips">${chips.join('')}</div>` : ''}
        </div>
      </li>`;
    }).join('');
    return rows ? `<div class="rewards"><h2>Prêmios da partida</h2><ul>${rows}</ul></div>` : '';
  }

  function renderEnd() {
    const ranking = game.players.map((p, i) => ({ ...p, i })).sort((a, b) => b.score - a.score);
    const top = ranking[0] ? ranking[0].score : 0;
    const winners = ranking.filter((p) => p.score === top);
    return `
      <section class="card end">
        <p class="eyebrow">Fim de jogo</p>
        <h1>${isSolo() ? `${top} acerto${top === 1 ? '' : 's'}` : winners.map((w) => esc(w.name)).join(' e ')}</h1>
        <p class="muted">${isSolo() ? `${esc(ranking[0].name)} acertou ${top} de ${game.history.length || game.turn} música${(game.history.length || game.turn) === 1 ? '' : 's'}.` : `${winners.length > 1 ? 'Empate' : 'Venceu'} com ${top} ponto${top === 1 ? '' : 's'}.`}</p>
        ${podiumHtml(ranking)}
        ${(() => { const m = mvpOf(); return m ? `<div class="mvp">${avatar(m.p, 'md')}<div><small>MVP da partida</small><b>${esc(m.p.name)}</b><span class="muted">${m.hits} acerto${m.hits === 1 ? '' : 's'} em ${m.plays} música${m.plays === 1 ? '' : 's'}${m.first ? `, ${m.first} de primeira` : ''}</span></div></div>` : ''; })()}
        <ol class="scoreboard final">${ranking.map((p) => `
          <li>${avatar(p, 'sm')}<span class="sb-name">${esc(p.name)}<small class="sb-title">${esc(plTitle(p))}</small></span><span class="sb-artist">${esc(p.artist)}</span><span class="sb-score">${p.score}</span></li>`).join('')}</ol>
        ${rewardsCard(ranking)}
        ${(game.history || []).length ? `<details class="end-replay"><summary>Replay da partida (${game.history.length} rodada${game.history.length === 1 ? '' : 's'})</summary>${replayList(game.history)}</details>` : ''}
        ${endButtons()}
      </section>`;
  }

  // O Spotify proíbe jogos e quizzes com o conteúdo dele (Spotify Developer Policy, seção III, item 2).
  // Por isso ele saiu das fontes na v1.13. Fica só o aviso com as alternativas.
  function spotifySettings() {
    return `<p class="muted small">O Spotify não pode mais ser usado como fonte. As regras dele para desenvolvedores proíbem criar jogos e quizzes com as músicas de lá, e o jogo não tenta contornar isso.</p>
      <p class="muted small">Para ouvir a música inteira, use o <b>YouTube</b> (com chave) ou a <b>pasta de músicas</b> (offline). Para jogar rápido, sem cadastro, use o <b>Deezer</b>.</p>`;
  }

  function renderSettings() {
    const markCount = Object.values(marks).filter((m) => m.vocal != null || (m.mutes && m.mutes.length)).length;
    return `
      <section class="card">
        <div class="head-row"><button class="btn ghost small" data-action="close-settings">${icon('back')} Voltar</button><span class="muted small">Versão ${esc(VERSION)}</span></div>
        <h1>Ajustes</h1>
        <p class="muted small">Estas configurações valem só para este aparelho.</p>
        ${Net.online ? meFields() : ''}
        <h2>YouTube</h2>
        <label class="field">Chave da API do YouTube
          <input type="text" data-field="ytKey" value="${esc(settings.ytKey)}" placeholder="AIza…" autocomplete="off" spellcheck="false">
        </label>
        <details class="help">
          <summary>Como pegar a chave (grátis, uns 3 minutos)</summary>
          <ol>
            <li>Entre em <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener">console.cloud.google.com</a> com sua conta Google.</li>
            <li>Crie um projeto (qualquer nome) e clique em <b>Ativar</b> na "YouTube Data API v3".</li>
            <li>Vá em <b>Credenciais → Criar credenciais → Chave de API</b> e copie a chave.</li>
            <li>Cole aqui. Ela fica salva só neste aparelho.</li>
          </ol>
          <p class="muted small">A cota grátis dá umas 100 buscas por dia (uma por artista por partida), mais que suficiente para uma noite.</p>
        </details>
        <h2>Pasta de músicas (offline)</h2>
        ${Net.online
          ? `<p class="muted small">Usando a pasta <b>musicas</b> do computador que abriu o jogo. Organize como <code>musicas/Gênero/Artista/música.mp3</code> (o gênero é opcional).</p>${localStatus()}`
          : `<p class="muted small">Escolha uma pasta com suas músicas (organizada como <code>Gênero/Artista/música.mp3</code> ou <code>Artista/música.mp3</code>). Elas tocam só neste aparelho e não saem dele.</p>
             <label class="btn"><input type="file" data-field="folder" webkitdirectory directory multiple hidden>Escolher pasta</label>
             <label class="btn ghost"><input type="file" data-field="files" accept="audio/*" multiple hidden>Escolher arquivos</label>
             ${Sources.local.tracks.length ? localStatus() : ''}`}
        <h2>Spotify</h2>
        ${spotifySettings()}
        <h2>Aparência</h2>
        <label class="field">Tema
          <select data-field="theme">
            ${[['dark', 'Escuro'], ['light', 'Claro'], ['auto', 'Automático (igual ao sistema)']].map(([v, l]) => `<option value="${v}" ${Theme.pref() === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
        <h2>Jogo</h2>
        <p class="muted small">Trechos abafados salvos: ${markCount} música(s).
          ${markCount ? `<button class="link" data-action="clear-all-marks">${ui.confirmClear ? 'Toque de novo para apagar' : 'Apagar todas'}</button>` : ''}</p>
      </section>`;
  }

  // ---------- Batalha de capas ----------
  const SIZES = [4, 8, 16, 32, 64, 128, 256];

  function renderBattleSetup() {
    const c = game.bcfg;
    const genres = `<option value="__all" ${c.genre === '__all' ? 'selected' : ''}>Misturado (todos os gêneros)</option>` +
      Object.keys(GENRES).map((g) => `<option value="${esc(g)}" ${c.genre === g ? 'selected' : ''}>${esc(g)}</option>`).join('');
    return `
      <section class="card">
        <h1>Batalha de capas</h1>
        <p class="muted">Aparecem duas capas de álbum por vez, com a música mais famosa de cada uma. Vocês escolhem qual segue. Com repescagem, quem perde na chave principal ganha outra chance, e a campeã da repescagem enfrenta a da chave principal na grande final. No fim sai o ranking completo.</p>
        <label class="field">Escolher os álbuns por
          <select data-field="b-by">
            <option value="genre" ${c.by === 'genre' ? 'selected' : ''}>Gênero</option>
            <option value="artist" ${c.by === 'artist' ? 'selected' : ''}>Artista (um ou vários)</option>
          </select>
        </label>
        ${c.by === 'genre'
          ? `<label class="field">Gênero<select data-field="b-genre">${genres}</select></label>`
          : `<label class="field">Artistas (separe com vírgula)<input type="text" data-field="b-artists" value="${esc(c.artists)}" placeholder="Ex.: Travis Scott, Matuê, Kanye West" autocomplete="off"></label>
             <p class="muted small">Um artista: qual o melhor lançamento dele. Dois ou mais: <b>discografia contra discografia</b>, com placar por artista no fim.</p>`}
        <label class="field">O que entra na disputa
          <select data-field="b-kinds">
            <option value="album" ${(c.kinds || 'album') === 'album' ? 'selected' : ''}>Só álbuns (e EPs)</option>
            <option value="single" ${c.kinds === 'single' ? 'selected' : ''}>Só singles</option>
            <option value="all" ${c.kinds === 'all' ? 'selected' : ''}>Álbuns e singles misturados</option>
          </select>
        </label>
        <label class="field">Quantos na disputa
          <select data-field="b-size">${SIZES.map((n) => `<option value="${n}" ${c.size === n ? 'selected' : ''}>${n} ${kindWord(c.kinds)} (${c.format === 'single' ? n - 1 : 2 * n - 2} confrontos)</option>`).join('')}</select>
        </label>
        <label class="field">Chaveamento
          <select data-field="b-format">
            <option value="double" ${c.format !== 'single' ? 'selected' : ''}>Com repescagem (só sai quem perder duas vezes)</option>
            <option value="single" ${c.format === 'single' ? 'selected' : ''}>Mata-mata simples (perdeu, saiu)</option>
          </select>
        </label>
        <label class="field">Capas e músicas vêm do
          <select data-field="b-source">
            <option value="deezer" ${c.source === 'deezer' ? 'selected' : ''}>Deezer (precisa de internet)</option>
            ${Sources.demo ? `<option value="demo" ${c.source === 'demo' ? 'selected' : ''}>Álbuns de demonstração</option>` : ''}
          </select>
        </label>
        ${c.source !== 'demo' ? `<label class="field">A música de cada capa toca pelo
          <select data-field="b-audio">
            <option value="deezer" ${c.audio !== 'youtube' ? 'selected' : ''}>Deezer (prévia de 30s)</option>
            <option value="youtube" ${c.audio === 'youtube' ? 'selected' : ''} ${settings.ytKey ? '' : 'disabled'}>YouTube (música inteira)${settings.ytKey ? '' : ': coloque a chave em Ajustes'}</option>
          </select>
        </label>` : ''}
        ${Net.online ? `
          <label class="field">Quantas pessoas votam em cada confronto
            <select data-field="b-voters">${Array.from({ length: 12 }, (_, k) => k + 1).map((n) => `<option value="${n}" ${c.voters === n ? 'selected' : ''}>${n === 1 ? '1 (quem tocar primeiro decide)' : n + ' pessoas (ganha a maioria)'}</option>`).join('')}</select>
          </label>` : ''}
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        <button class="btn primary big" data-action="battle-start" ${ui.bLoading ? 'disabled' : ''}><span id="b-loading">${ui.bLoading ? esc(ui.bLoading) : 'Montar a batalha'}</span></button>
      </section>`;
  }

  function roundName(n) {
    return n === 2 ? 'Final' : n === 4 ? 'Semifinal' : n === 8 ? 'Quartas de final' : n === 16 ? 'Oitavas de final' : `Rodada de ${n}`;
  }

  // ---------- Cores da capa para a moldura ----------
  const frameColors = {}; // url -> ['rgb()', 'rgb()', 'rgb()'] ou 'none'
  const frameWait = {};
  function frameVars(url) {
    const c = frameColors[url];
    return c && c !== 'none' ? `--f1:${c[0]};--f2:${c[1]};--f3:${c[2]}` : '';
  }
  function framed(url, cls, tag, attrs) {
    tag = tag || 'span';
    return `<${tag} class="framed ${cls || ''}" data-fsrc="${esc(url || '')}" style="${frameVars(url)}" ${attrs || ''}>${url ? `<img src="${esc(url)}" alt="" loading="lazy">` : '<span class="noimg"></span>'}`;
  }
  function rgb(c) { return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; }
  function extractColors(img) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 36;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, 36, 36);
    const d = ctx.getImageData(0, 0, 36, 36).data; // lança erro se a imagem não liberar CORS
    const buckets = {};
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const k = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
      const o = buckets[k] || (buckets[k] = { n: 0, r: 0, g: 0, b: 0 });
      o.n += 1; o.r += r; o.g += g; o.b += b;
    }
    const list = Object.values(buckets).map((o) => {
      const c = [o.r / o.n, o.g / o.n, o.b / o.n];
      const mx = Math.max(...c), mn = Math.min(...c);
      const sat = mx ? (mx - mn) / mx : 0;
      const lum = (mx + mn) / 510;
      return { c, score: o.n * (0.35 + sat) * (lum < 0.08 || lum > 0.94 ? 0.35 : 1) };
    }).sort((a, b) => b.score - a.score);
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const pick = [];
    for (const it of list) {
      if (pick.every((p) => dist(p, it.c) > 70)) pick.push(it.c);
      if (pick.length === 3) break;
    }
    if (!pick.length) return null;
    while (pick.length < 3) {
      const base = pick[0];
      const f = pick.length === 1 ? 0.55 : 1.35;
      pick.push(base.map((v) => Math.max(0, Math.min(255, v * f))));
    }
    return pick.map(rgb);
  }
  function loadColors(url) {
    if (frameColors[url]) return Promise.resolve(frameColors[url]);
    if (frameWait[url]) return frameWait[url];
    frameWait[url] = new Promise((resolve) => {
      const img = new Image();
      if (!/^data:/.test(url)) img.crossOrigin = 'anonymous';
      img.onload = () => {
        let c = null;
        try { c = extractColors(img); } catch (e) { /* imagem sem liberação de cores: fica a moldura neutra */ }
        frameColors[url] = c || 'none';
        resolve(frameColors[url]);
      };
      img.onerror = () => { frameColors[url] = 'none'; resolve('none'); };
      img.src = url;
    });
    return frameWait[url];
  }
  function paintFrames() {
    document.querySelectorAll('[data-fsrc]').forEach((el) => {
      const url = el.getAttribute('data-fsrc');
      if (!url) return;
      loadColors(url).then((c) => {
        if (c === 'none' || !el.isConnected) return;
        el.style.setProperty('--f1', c[0]);
        el.style.setProperty('--f2', c[1]);
        el.style.setProperty('--f3', c[2]);
      });
    });
  }

  // ---------- Chaveamento: eliminação simples ou com repescagem (dupla eliminação) ----------
  function pairsOf(list) {
    const p = [];
    for (let i = 0; i + 1 < list.length; i += 2) p.push([list[i], list[i + 1]]);
    return p;
  }
  function newStage(b, tag, kind, name, pairs) {
    return { tag, kind, name, pairs, m: 0, wins: [], loses: [], elim: 0, alive: b.alive };
  }
  function wbStage(b) {
    b.wbNo += 1;
    return newStage(b, 'wb', 'wb', b.double && b.wb.length === 2 ? 'Final da chave principal' : roundName(b.wb.length), pairsOf(b.wb));
  }
  function lbStage(b, kind, pairs) {
    b.lbNo += 1;
    const last = kind === 'drop' && pairs.length === 1 && b.wb.length === 1;
    return newStage(b, 'lb', kind, last ? 'Final da repescagem' : `Repescagem · rodada ${b.lbNo}`, pairs);
  }
  function gfStage(b, reset) {
    const s = newStage(b, 'gf', 'gf', reset ? 'Grande final · desempate' : 'Grande final', [[b.wbChamp, b.lb[0]]]);
    s.reset = !!reset;
    return s;
  }

  function pair() {
    const s = game.battle.stage;
    return s.pairs[s.m];
  }

  function totalMatches(b) {
    const n = b.albums.length;
    return b.double ? 2 * n - 2 + (b.stage && b.stage.reset ? 1 : 0) : n - 1;
  }
  function doneMatches(b) {
    return b.done.reduce((t, s) => t + s.pairs.length, 0) + (b.stage ? b.stage.m : 0);
  }

  function votersNeeded() { return Net.online ? Math.max(1, game.bcfg.voters) : 1; }

  function stageTag(s) {
    if (!s) return '';
    if (s.tag === 'gf') return '<span class="tag gf">Decisão</span>';
    if (s.tag === 'lb') return /Repescagem/.test(s.name) ? '' : '<span class="tag lb">Repescagem</span>';
    return game.battle.double ? '<span class="tag">Chave principal</span>' : '';
  }

  function fateLabel(f) {
    return { up: 'avançou', lbup: 'segue viva na repescagem', down: 'foi pra repescagem', reset: 'perdeu, vai ter desempate', force: 'forçou o desempate' }[f] || '';
  }

  function renderFate(b) {
    const l = b.last;
    if (!l) return '';
    const row = (idx, cls, text) => {
      const al = b.albums[idx];
      return `<div class="fate-row ${cls}">${framed(al.cover, 'sm')}</span><span><b>${esc(al.title)}</b> <span class="muted">· ${esc(al.artist)}</span></span><em>${esc(text)}</em></div>`;
    };
    const loseCls = l.lose.fate === 'out' ? 'out' : 'down';
    const loseText = l.lose.fate === 'out' ? `eliminada · ${placeLabel(b.out[l.lose.i])}` : fateLabel(l.lose.fate);
    return `<div class="fate" aria-live="polite">${row(l.win.i, 'up', fateLabel(l.win.fate))}${row(l.lose.i, loseCls, loseText)}</div>`;
  }

  function renderBattle() {
    const b = game.battle;
    const s = b.stage;
    const [ia, ib] = pair();
    const voters = votersNeeded();
    const votes = b.votes || {};
    const tally = [0, 0];
    Object.values(votes).forEach((v) => { tally[v] += 1; });
    const mine = votes[DEVICE_ID];
    const pb = game.playback;
    const playingSide = pb && pb.status === 'playing' && game.current && game.current.album != null ? [ia, ib].indexOf(game.current.album) : -1;
    const done = doneMatches(b);
    const total = totalMatches(b);
    const card = (side, idx) => {
      const al = b.albums[idx];
      const tr = albumTracks[al.id];
      return `
        <div class="bcard ${mine === side ? 'voted' : ''} ${playingSide === side ? 'playing' : ''}">
          ${framed(al.cover, 'bcover', 'button', `data-action="vote" data-side="${side}" aria-label="Votar em ${esc(al.title)}"`)}
            ${voters > 1 ? `<span class="vcount">${tally[side]}</span>` : ''}
          </button>
          <b class="btitle">${esc(al.title)}</b>
          <span class="bartist">${esc(al.artist)}${al.year ? ' · ' + esc(al.year) : ''}${al.kind ? ' · ' + KIND_NAME[al.kind] : ''}</span>
          <button class="btn small bplay" data-action="album-play" data-side="${side}">${playingSide === side ? 'Pausar' : 'Ouvir'}</button>
          ${tr ? `<span class="btrack">${esc(tr.title)}</span>` : ''}
        </div>`;
    };
    return `
      <section class="card battle">
        ${renderFate(b)}
        <div class="tags"><span class="eyebrow">${esc(s.name)} · ${s.m + 1} de ${s.pairs.length}</span>${stageTag(s)}</div>
        <h1>Qual capa <em>segue</em>?</h1>
        <p class="muted small">Toque na capa para votar.${s.tag === 'lb' ? ' Quem perder aqui está fora.' : b.double && s.tag === 'wb' ? ' Quem perder vai pra repescagem.' : ''}${voters > 1 ? ` Votos: ${Object.keys(votes).length} de ${voters}.` : ''}</p>
        <div class="vs-grid">${card(0, ia)}<span class="vs">vs</span>${card(1, ib)}</div>
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        ${voters > 1 && Object.keys(votes).length ? '<button class="btn ghost small" data-action="close-vote">Fechar votação agora</button>' : ''}
        <div class="meter"><div class="meter-fill" style="width:${Math.round((done / total) * 100)}%"></div></div>
        <p class="muted small">${done} de ${total} confrontos · ${b.albums.length} ${kindWord(game.bcfg.kinds)} · ${b.alive} ainda na disputa${ui.bNote ? ' · ' + esc(ui.bNote) : ''}</p>
      </section>
      <section class="card">
        <details class="bracket-box" ${ui.showBracket ? 'open' : ''} data-toggle="bracket"><summary>Chaveamento</summary>${renderBracket(b)}</details>
      </section>
      <section class="card">
        <button class="btn ${ui.confirmEnd ? 'no' : 'ghost'} small" data-action="battle-quit">${ui.confirmEnd ? 'Toque de novo para sair' : 'Sair da batalha'}</button>
      </section>`;
  }

  const COL_MAX = 16;
  function renderBracket(b) {
    const stages = b.done.concat(b.stage ? [b.stage] : []);
    const slot = (idx, cls) => {
      const al = b.albums[idx];
      return `<div class="b-slot ${cls}">${al.cover ? `<img src="${esc(al.cover)}" alt="" loading="lazy">` : '<span class="noimg"></span>'}<span>${esc(al.title)}</span></div>`;
    };
    const col = (s) => {
      const now = s === b.stage;
      let from = 0;
      if (s.pairs.length > COL_MAX) from = Math.max(0, Math.min(s.pairs.length - COL_MAX, (now ? s.m : 0) - 2));
      const shown = s.pairs.slice(from, from + COL_MAX).map((p, k) => {
        const j = from + k;
        const w = s.wins[j];
        const cur = now && j === s.m;
        const st = (i) => (w == null ? '' : w === i ? 'win' : 'lose');
        return `<div class="b-match ${cur ? 'now' : ''}">${slot(p[0], st(p[0]))}${slot(p[1], st(p[1]))}</div>`;
      }).join('');
      const hidden = s.pairs.length - Math.min(COL_MAX, s.pairs.length);
      return `<div class="b-col ${now ? 'now' : ''}"><h4>${esc(s.name)}${now ? ' · agora' : ''}</h4>${from ? `<div class="b-more">+ ${from} confrontos antes</div>` : ''}${shown}${hidden - from > 0 ? `<div class="b-more">+ ${hidden - from} confrontos</div>` : ''}</div>`;
    };
    const sec = (title, list) => (list.length ? `<div class="bracket-sec"><h3>${title}</h3><div class="bracket-wrap"><div class="bracket">${list.map(col).join('')}</div></div></div>` : '');
    if (!b.double) return sec('Chave', stages);
    return sec('Chave principal', stages.filter((s) => s.tag === 'wb')) +
      sec('Repescagem', stages.filter((s) => s.tag === 'lb')) +
      sec('Grande final', stages.filter((s) => s.tag === 'gf'));
  }

  function placeLabel(out) {
    if (!out) return '';
    return out[0] === out[1] ? `${out[0]}º lugar` : `${out[0]}º a ${out[1]}º`;
  }

  function renderBattleEnd() {
    const b = game.battle;
    const ranked = b.albums.map((al, i) => ({ al, out: i === b.champion ? [1, 1] : b.out[i] || [b.albums.length, b.albums.length] })).sort((x, y) => x.out[0] - y.out[0]);
    const champ = b.albums[b.champion];
    let last = '';
    return `
      <section class="card end">
        <span class="eyebrow">Campeã da batalha</span>
        ${framed(champ.cover, 'cover-frame')}</span>
        <h1>${esc(champ.title)}</h1>
        <p class="muted">${esc(champ.artist)}${champ.year ? ' · ' + esc(champ.year) : ''}</p>
        <button class="btn primary big" data-action="battle-again">Revanche com os mesmos álbuns</button>
        <button class="btn ghost" data-action="battle-new">Nova batalha</button>
      </section>
      <section class="card">
        <details class="bracket-box" ${ui.showBracket ? 'open' : ''} data-toggle="bracket"><summary>Chaveamento completo</summary>${renderBracket(b)}</details>
      </section>
      ${discoScore(ranked)}
      <section class="card">
        <h2>Ranking</h2>
        <ol class="ranking">${ranked.map(({ al, out }) => {
          const lab = placeLabel(out);
          const head = lab !== last ? `<li class="rk-head">${lab}</li>` : '';
          last = lab;
          return `${head}<li class="rk">${framed(al.cover, 'sm')}</span><span><b>${esc(al.title)}</b><small>${esc(al.artist)}${al.kind ? ' · ' + KIND_NAME[al.kind] : ''}</small></span></li>`;
        }).join('')}</ol>
      </section>`;
  }

  // Batalha com 2 ou mais artistas = discografia contra discografia: pontos pela colocação de cada lançamento
  function discoScore(ranked) {
    const n = ranked.length;
    const by = {};
    ranked.forEach(({ al, out }, i) => {
      const k = al.artist || '?';
      const r = by[k] = by[k] || { artist: k, pts: 0, count: 0, best: n };
      r.pts += n - out[0] + 1; r.count += 1; r.best = Math.min(r.best, out[0]);
    });
    const rows = Object.values(by).sort((a, b) => b.pts / b.count - a.pts / a.count || a.best - b.best);
    if (rows.length < 2) return '';
    return `<section class="card">
      <h2>Discografia contra discografia</h2>
      <p class="muted small">Cada lançamento vale mais quanto mais longe chegou. A nota é a média por lançamento, para quem tem mais álbuns não sair na frente só por isso.</p>
      <ol class="disco">${rows.map((r, i) => `<li class="${i === 0 ? 'win' : ''}"><b>${esc(r.artist)}</b><span class="muted">${r.count} lançamento${r.count === 1 ? '' : 's'} · melhor: ${r.best}º</span><span class="disco-pts">${(r.pts / r.count).toFixed(1).replace('.', ',')}</span></li>`).join('')}</ol>
    </section>`;
  }

  const KIND_NAME = { album: 'Álbum', ep: 'EP', single: 'Single' };
  function kindWord(want) { return want === 'single' ? 'singles' : want === 'all' ? 'lançamentos' : 'álbuns'; }
  function kindMatches(kind, want) { return want === 'all' || (want === 'single' ? kind === 'single' : kind !== 'single'); }

  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

  // Confere um lançamento (no Deezer abre a ficha dele) e diz se ele entra na disputa.
  async function acceptRelease(al, want, genre) {
    if (al.source === 'deezer') {
      await Sources.deezer.checkRelease(al);
      if (al.ownRelease === false) return false; // é de outro artista, ele só participa
      const rule = genre && (window.GENRE_CHECK || {})[genre];
      const gs = (al.genres || []).join(' / ');
      if (rule && gs && rule.bad.test(gs) && !rule.ok.test(gs)) return false; // ex.: álbum de funk numa batalha de trap
    }
    return kindMatches(al.kind || 'album', want);
  }

  async function buildBattle() {
    const c = game.bcfg;
    const want = c.kinds || 'album';
    const word = kindWord(want);
    ui.error = '';
    ui.bNote = '';
    ui.bLoading = `Buscando ${word}…`;
    render();
    const say = (t) => { const el = document.getElementById('b-loading'); if (el) el.textContent = t; };
    try {
      let albums = [];
      let total = 0;
      if (c.source === 'spotify' && !Sources.spotify.connected()) throw new Error('Conecte o Spotify em Ajustes primeiro.');
      if (c.source === 'demo') {
        albums = Sources.demo.albums(c.size, want);
        total = albums.length;
      } else {
        const artists = c.by === 'artist'
          ? c.artists.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean)
          : shuffle(c.genre === '__all' ? [].concat(...Object.values(GENRES)) : (GENRES[c.genre] || []));
        if (!artists.length) throw new Error('Escreva pelo menos um artista.');
        // 1) lista de lançamentos de cada artista
        const pools = [];
        for (let i = 0; i < artists.length; i += 5) {
          const res = await Promise.all(artists.slice(i, i + 5).map((a) => Sources[c.source].artistAlbums(a).catch(() => [])));
          res.forEach((list) => { if (list.length) pools.push(shuffle(list)); });
          say(`Procurando artistas… ${Math.min(i + 5, artists.length)} de ${artists.length}`);
        }
        // 2) um de cada artista por vez (para não lotar de um só), conferindo tipo e dono de cada lançamento
        const seen = new Set();
        const limit = c.by === 'artist' ? Infinity : c.size;
        while (albums.length < limit && pools.some((p) => p.length)) {
          const batch = pools.filter((p) => p.length).map((p) => p.shift());
          for (let i = 0; i < batch.length && albums.length < limit; i += 8) {
            const part = batch.slice(i, i + 8);
            const ok = await Promise.all(part.map((al) => acceptRelease(al, want, c.by === 'genre' ? c.genre : '').catch(() => false)));
            part.forEach((al, k) => {
              const key = Sources.norm(al.title) + '|' + Sources.norm(al.artist);
              if (ok[k] && !seen.has(key) && albums.length < limit) { seen.add(key); albums.push(al); }
            });
            say(`Conferindo ${word}… ${albums.length}${limit !== Infinity ? ' de ' + limit : ''}`);
            if (part.some((al) => al.source === 'deezer')) await sleep(120);
          }
        }
        total = albums.length;
      }
      albums = shuffle(albums);
      let n = 1;
      while (n * 2 <= Math.min(c.size, albums.length)) n *= 2;
      if (n < 2) throw new Error(window.ADOS_PREVIEW && c.source !== 'demo' ? 'A prévia não acessa a internet. Escolha "Álbuns de demonstração".' : `Não achei ${word}. Confira a internet e o nome dos artistas.`);
      if (n < c.size) ui.bNote = `achei ${total} ${word}; o chaveamento usa 4, 8, 16, 32, 64, 128 ou 256, então ficaram ${n}. Para mais, use Misturado, outro gênero ou mais artistas`;
      ui.bLoading = '';
      startBracket(albums.slice(0, n));
      return;
    } catch (e) {
      ui.error = e.message || String(e);
    }
    ui.bLoading = '';
    render();
  }

  function startBracket(albums) {
    stopAudio();
    const double = game.bcfg.format !== 'single' && albums.length >= 4;
    const b = { albums, double, alive: albums.length, wb: albums.map((_, i) => i), lb: [], wbNo: 0, lbNo: 0, wbChamp: null, stage: null, done: [], last: null, out: {}, votes: {}, champion: null };
    b.stage = wbStage(b);
    game.battle = b;
    game.current = null;
    game.playback = null;
    go('battle');
    prefetchPair();
  }

  async function albumTrack(al) {
    if (albumTracks[al.id]) return albumTracks[al.id];
    const t = al.source === 'demo' ? Sources.demo.albumTopTrack(al)
      : al.source === 'spotify' ? await Sources.spotify.albumTopTrack(al.spId)
        : await Sources.deezer.albumTopTrack(al.dzId, al.dzArtist, al.title);
    // Com a chave do YouTube, a mesma música toca inteira pelo YouTube (a capa e o nome continuam do Deezer)
    if (t && al.source !== 'demo' && game.bcfg.audio === 'youtube' && settings.ytKey) {
      try {
        const yt = (await Sources.youtube.getTracks({ artist: `${al.artist} ${t.title}` }, settings.ytKey))[0];
        if (yt) { albumTracks[al.id] = Object.assign({}, yt, { title: t.title, artist: al.artist, cover: t.cover || al.cover }); return albumTracks[al.id]; }
      } catch (e) { /* sem YouTube agora: usa a prévia do Deezer */ }
    }
    if (t) albumTracks[al.id] = t;
    return t;
  }

  function prefetchPair() {
    if (game.screen !== 'battle') return;
    const b = game.battle;
    pair().forEach((i) => {
      const al = b.albums[i];
      if (!albumTracks[al.id]) albumTrack(al).then(() => { if (game.screen === 'battle') render(); }, () => {});
    });
  }

  async function albumPlay(side) {
    const b = game.battle;
    const idx = pair()[side];
    const pb = game.playback;
    if (pb && pb.status === 'playing' && game.current && game.current.album === idx) {
      const cur = playerFor(game.current);
      cur.pause();
      game.playback = { key: pb.key, status: 'paused', pos: cur.time(), at: Net.serverNow(), muted: false, by: DEVICE_ID };
      saveGame(); render();
      return;
    }
    let t = null;
    try { t = await albumTrack(b.albums[idx]); } catch (e) { /* sem prévia */ }
    if (!t) { ui.error = 'Esse álbum não tem prévia para tocar.'; render(); return; }
    ui.error = '';
    stopAudio();
    const ap = playerFor(t);
    player = ap;
    ap.onEnded = () => {
      if (game.playback && game.playback.by === DEVICE_ID) { game.playback.status = 'paused'; saveGame(); render(); }
    };
    game.current = Object.assign({}, t, { album: idx });
    try {
      await ap.load(game.current);
      ap.setMuted(false); // quem apertou Ouvir sempre ouve
      await ap.play();
    } catch (e) { ui.error = e && e.message && t.source === 'spotify' ? e.message : 'O navegador bloqueou o som. Toque em Ouvir de novo.'; }
    game.playback = { key: t.key, status: 'playing', pos: 0, at: Net.serverNow(), muted: false, by: DEVICE_ID };
    saveGame(); render();
  }

  function vote(side) {
    const b = game.battle;
    recordVote();
    if (Net.online && !isHost()) { ui.myVote = { key: pair().join('-') + ':' + b.stage.m, side }; act('vote', { side, m: b.stage.m }); return render(); }
    castVote(DEVICE_ID, side);
  }
  function castVote(dev, side) {
    const b = game.battle;
    if (votersNeeded() <= 1) return decide(side);
    b.votes = b.votes || {};
    b.votes[dev] = side;
    if (Object.keys(b.votes).length >= votersNeeded()) return closeVote();
    saveGame(); render();
  }

  function closeVote() {
    const t = [0, 0];
    Object.values(game.battle.votes || {}).forEach((v) => { t[v] += 1; });
    decide(t[0] === t[1] ? (Math.random() < 0.5 ? 0 : 1) : (t[0] > t[1] ? 0 : 1));
  }

  function decide(side) {
    const b = game.battle;
    const s = b.stage;
    const [ia, ib] = pair();
    const win = side === 0 ? ia : ib;
    const lose = side === 0 ? ib : ia;
    let winFate = 'up';
    let loseFate = 'out';
    if (s.tag === 'wb') loseFate = b.double ? 'down' : 'out';
    else if (s.tag === 'lb') winFate = 'lbup';
    else if (!s.reset && lose === b.wbChamp) { loseFate = 'reset'; winFate = 'force'; }
    if (loseFate === 'out') {
      b.out[lose] = s.tag === 'gf' ? [2, 2] : [s.alive - s.pairs.length + 1, s.alive];
      s.elim += 1;
      b.alive -= 1;
    }
    s.wins.push(win);
    s.loses.push(lose);
    s.m += 1;
    b.last = { win: { i: win, fate: winFate }, lose: { i: lose, fate: loseFate } };
    b.votes = {};
    stopAudio();
    game.playback = null;
    game.current = null;
    ui.error = '';
    if (s.m >= s.pairs.length && nextStage(b)) { recordBattleEnd(); return go('battle-end'); }
    saveGame(); render();
    window.scrollTo(0, 0);
    prefetchPair();
  }

  // Fecha a fase atual e monta a próxima. Devolve true quando saiu a campeã.
  function nextStage(b) {
    const s = b.stage;
    b.done.push(s);
    const finish = (i) => { b.champion = i; b.stage = null; return true; };
    if (s.tag === 'wb') {
      b.wb = s.wins;
      if (!b.double) {
        if (b.wb.length === 1) return finish(b.wb[0]);
        b.stage = wbStage(b);
        return false;
      }
      if (b.wb.length === 1) b.wbChamp = b.wb[0];
      if (b.wbNo === 1) { b.stage = lbStage(b, 'first', pairsOf(s.loses)); return false; }
      // quem caiu agora enfrenta quem sobreviveu na repescagem (ordem invertida para evitar revanche cedo)
      const drop = s.loses.slice().reverse();
      b.stage = lbStage(b, 'drop', b.lb.map((x, i) => [x, drop[i]]));
      return false;
    }
    if (s.tag === 'lb') {
      b.lb = s.wins;
      if (s.kind === 'drop' && b.lb.length > 1) b.stage = lbStage(b, 'inner', pairsOf(b.lb));
      else if (b.wb.length > 1) b.stage = wbStage(b);
      else b.stage = gfStage(b, false);
      return false;
    }
    const w = s.wins[0];
    if (w === b.wbChamp || s.reset) {
      b.out[s.loses[0]] = [2, 2];
      return finish(w);
    }
    b.stage = gfStage(b, true);
    return false;
  }

  function battleAudioLoop() {
    const pb = game.playback;
    if (!pb) { if (anyPlaying()) stopAudio(); return; }
    if (pb.by === DEVICE_ID) return;
    if (Net.online) followerSync();
  }

  // ---------- Personagens: @usuário, criador, níveis, títulos e estatísticas ----------
  const CH = window.Character;
  const MAX_LEVEL = 100;
  // XP para subir do nível L para o L+1: rápido no começo, mais longo depois
  function xpStep(l) { const k = l - 1; return Math.round(30 + 6 * k + 0.12 * k * k); }
  const LEVELS = [0]; // LEVELS[L - 1] = XP total para chegar no nível L
  for (let l = 1; l < MAX_LEVEL; l++) LEVELS.push(LEVELS[l - 1] + xpStep(l));
  const TIERS = [[100, 'lendario', 'Lendário'], [75, 'diamante', 'Diamante'], [50, 'ouro', 'Ouro'], [25, 'prata', 'Prata'], [10, 'bronze', 'Bronze'], [1, '', 'Iniciante']];
  function tierOf(lv) { return TIERS.find((t) => lv >= t[0]); }

  const XP = {
    play: 3, hit: 12, streak: 2, streakMax: 10, // adivinhar: tentar, acertar e bônus de sequência
    dj: 4, game: 10, win: 40, daily: 25, // ser DJ, terminar partida, vencer, primeira do dia
    vote: 2, battle: 15, // batalha: cada voto e batalha até o fim
    inf: [25, 20, 15, 11, 8], infArtist: 3, infPlay: 2, // modo infinito: acerto por trecho (1s a 5s)
    dailyDone: 30, // terminar o desafio do dia (uma vez por dia)
    weeklyDone: 80, // terminar o desafio da semana (uma vez por semana)
    surv: 15, // Sobrevive ao Som: cada música acertada (vezes a dificuldade)
  };
  // Contra abuso: no máximo isso de XP por dia (fora o bônus do dia), e música repetida em 24h não dá XP de acerto
  const XP_DAY_CAP = 1500;
  function freshHit(p, key) {
    if (!p || !key) return true;
    p.recent = p.recent || {};
    const now = Date.now();
    const last = p.recent[key];
    p.recent[key] = now;
    const ks = Object.keys(p.recent);
    if (ks.length > 300) ks.sort((a, b) => p.recent[a] - p.recent[b]).slice(0, ks.length - 300).forEach((k) => delete p.recent[k]);
    return !last || now - last > 864e5;
  }
  const TITLES = [
    ['novato', 'Novato do Som', 'Começo de carreira', () => true],
    ['primeiro', 'Primeiro Acerto', 'Acertar a primeira música', (s) => s.hits >= 1],
    ['quente', 'Sequência Quente', '3 acertos seguidos', (s) => s.bestStreak >= 3],
    ['afiado', 'Ouvido Afiado', '10 acertos', (s) => s.hits >= 10],
    ['campeao', 'Campeão da Noite', 'Ganhar uma partida', (s) => s.wins >= 1],
    ['pefrio', 'Pé Frio', 'Errar 5 seguidas', (s) => s.worstMiss >= 5],
    ['intro', 'Mestre do Instrumental', '10 acertos no antigo modo instrumental', (s) => s.introHits >= 10, true],
    ['digitador', 'Dedo Rápido', 'Acertar 10 digitando de primeira', (s) => s.firstTry >= 10],
    ['relampago', 'Relâmpago', '10 acertos nos 30 segundos', (s) => s.s30Hits >= 10],
    ['censura', 'Detetive da Censura', '10 acertos no modo música toda', (s) => s.fullHits >= 10],
    ['olho', 'Olho de Águia', '10 acertos no modo capa', (s) => s.coverHits >= 10],
    ['fisionomista', 'Fisionomista', '10 acertos no modo foto do artista', (s) => s.artistHits >= 10],
    ['cinefilo', 'Cinéfilo', '10 acertos no videoclipe', (s) => s.videoHits >= 10],
    ['dj', 'DJ da Galera', 'Ser DJ 20 vezes', (s) => s.djs >= 20],
    ['jurado', 'Jurado das Capas', 'Votar 50 vezes na batalha', (s) => s.votes >= 50],
    ['imparavel', 'Imparável', '6 acertos seguidos', (s) => s.bestStreak >= 6],
    ['absoluto', 'Ouvido Absoluto', '10 acertos com 1 segundo no modo infinito', (s) => s.oneSec >= 10],
    ['semfim', 'Sem Fim', 'Sequência de 10 no modo infinito', (s) => s.infBest >= 10],
    ['invicto', 'Dono da Pista', 'Ganhar 3 partidas', (s) => s.wins >= 3],
    ['assiduo', 'Frequentador', 'Jogar em 7 dias diferentes', (s) => s.days >= 7],
    ['veterano', 'Veterano', 'Jogar 10 partidas', (s) => s.games >= 10],
    ['maratona', 'Maratonista', '100 tentativas', (s) => s.plays >= 100],
    ['enciclo', 'Enciclopédia Musical', '50 acertos', (s) => s.hits >= 50],
    ['lenda', 'Lenda da Festa', 'Ganhar 10 partidas', (s) => s.wins >= 10],
    ['mestre', 'Mestre do Som', 'Chegar no nível 25', (s, p) => levelOf(p.xp) >= 25],
    ['centenario', 'Lenda Viva', 'Chegar no nível 100', (s, p) => levelOf(p.xp) >= 100],
  ];
  const STAT_KEYS = { hits: 0, plays: 0, djs: 0, wins: 0, games: 0, streak: 0, bestStreak: 0, miss: 0, worstMiss: 0, introHits: 0, fullHits: 0, s30Hits: 0, coverHits: 0, artistHits: 0, videoHits: 0, votes: 0, battles: 0, firstTry: 0, infPlays: 0, infHits: 0, infStreak: 0, infBest: 0, oneSec: 0, survBest: 0, survGames: 0, days: 0, lastDay: '' };

  // v1.10: perfis passam a ter @usuário próprio. Os da fase de teste são apagados uma vez.
  const PROFILE_VER = 2;
  if (store.get('ados.profilesVer', 0) < PROFILE_VER) {
    store.set('ados.profiles', {});
    store.set('ados.profilesVer', PROFILE_VER);
    game.profiles = {};
    game.players.forEach((p) => { delete p.user; });
    if (settings.myUser) { settings.myUser = ''; saveSettings(); }
    store.set('ados.game', game);
  }
  game.profVer = PROFILE_VER;

  function levelOf(xp) {
    let l = 1;
    while (l < MAX_LEVEL && xp >= LEVELS[l]) l += 1;
    return l;
  }
  function levelProgress(xp) {
    const l = levelOf(xp);
    if (l >= MAX_LEVEL) return 1;
    return (xp - LEVELS[l - 1]) / (LEVELS[l] - LEVELS[l - 1]);
  }

  function slugUser(s) { return norm(s).replace(/[^a-z0-9_]+/g, '').slice(0, 16); }
  function savedProfiles() { return store.get('ados.profiles', {}); }
  function idTaken(id) { return !!((game.profiles && game.profiles[id]) || savedProfiles()[id]); }
  function uniqueId(base) {
    const b = slugUser(base) || 'jogador';
    if (!idTaken(b)) return b;
    for (let n = 2; ; n++) if (!idTaken(b + n)) return b + n;
  }

  function newProfile(name, id) {
    return { id, name: String(name || '').trim() || id, char: CH.random(id || norm(name) || 'x', { level: 1, titles: ['novato'] }), title: 'novato', xp: 0, stats: Object.assign({}, STAT_KEYS), created: Date.now() };
  }

  // Perfil salvo pelo @usuário (null se não existe)
  function getProfile(id) {
    if (!id) return null;
    game.profiles = game.profiles || {};
    if (!game.profiles[id]) {
      const local = savedProfiles()[id];
      if (!local) return null;
      game.profiles[id] = JSON.parse(JSON.stringify(local));
    }
    const p = game.profiles[id];
    p.id = id;
    p.stats = Object.assign({}, STAT_KEYS, p.stats || {});
    if (!p.char) p.char = CH.random(id, { level: 1, titles: ['novato'] });
    return p;
  }
  function createProfile(name, id) {
    const p = newProfile(name, id || uniqueId(name));
    p.dev = DEVICE_ID;
    game.profiles = game.profiles || {};
    game.profiles[p.id] = p;
    return p;
  }

  // @usuário que um jogador vai usar: o escolhido, ou o de mesmo nome se ninguém mais da roda está com ele
  function effUser(pl) {
    if (pl.user && getProfile(pl.user)) return pl.user;
    const id = slugUser(pl.name);
    if (id && getProfile(id) && !game.players.some((o) => o !== pl && (o.user === id || (!o.user && slugUser(o.name) === id && game.players.indexOf(o) < game.players.indexOf(pl))))) return id;
    return '';
  }
  function profileFor(pl) {
    return getProfile(effUser(pl)) || newProfile(pl.name, slugUser(pl.name) || 'jogador');
  }
  // Liga o jogador a um perfil de verdade (cria se for novo)
  function linkPlayer(pl) {
    if (Accounts.on()) {
      // com contas: só ganha XP quem está ligado a uma conta. Nada de criar @ novo sozinho.
      if (!pl.user || !Accounts.has(pl.user)) return null;
      return getProfile(pl.user) || createProfile(Accounts.name(pl.user) || pl.name, pl.user);
    }
    const id = effUser(pl);
    pl.user = id || createProfile(pl.name).id;
    return getProfile(pl.user);
  }

  function saveProfiles() {
    const all = savedProfiles();
    Object.entries(game.profiles || {}).forEach(([k, p]) => { if (!all[k] || (all[k].xp || 0) <= p.xp) all[k] = p; });
    store.set('ados.profiles', all);
    if (Backup) Backup.soon();
  }

  // Backup dos personagens: no PC de quem hospeda vai também para dados/personagens.json, na pasta do jogo.
  // Assim trocar de navegador ou limpar o histórico não apaga o XP. Fora do servidor, dá para baixar um arquivo.
  var Backup = { // var: saveProfiles pode rodar antes desta linha na abertura
    timer: null,
    soon() {
      if (!Net.online || !isHost()) return;
      clearTimeout(Backup.timer);
      Backup.timer = setTimeout(Backup.save, 1500);
    },
    save() {
      const data = { app: 'adivinha-o-som', ver: VERSION, at: Date.now(), profiles: savedProfiles() };
      fetch('api/backup', { method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } }).catch(() => {});
    },
    // junta perfis de um backup: entra quem não existe aqui e quem tem mais XP lá
    merge(profiles) {
      if (!profiles || typeof profiles !== 'object') return 0;
      const all = savedProfiles();
      let n = 0;
      Object.entries(profiles).forEach(([id, p]) => {
        if (!p || typeof p !== 'object' || p.id !== id || typeof p.name !== 'string') return;
        if (!all[id] || (all[id].xp || 0) < (p.xp || 0)) { all[id] = p; n += 1; }
      });
      if (n) store.set('ados.profiles', all);
      return n;
    },
    async restore() {
      try {
        const d = await (await fetch('api/backup', { cache: 'no-store' })).json();
        if (d && d.profiles && Backup.merge(d.profiles)) render();
      } catch (e) { /* sem backup ainda */ }
      Backup.soon();
    },
    download() {
      const data = { app: 'adivinha-o-som', ver: VERSION, at: Date.now(), profiles: savedProfiles() };
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
      a.download = 'adivinha-o-som-personagens.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
  };

  function allProfiles() {
    let ids = new Set(Object.keys(savedProfiles()).concat(Object.keys(game.profiles || {})));
    if (Accounts.on()) ids = new Set(Accounts.list.map((a) => a.id)); // ranking só com contas de verdade
    return [...ids].map((id) => getProfile(id) || (Accounts.on() ? Object.assign(newProfile(Accounts.name(id) || id, id), { ghost: true }) : null))
      .filter(Boolean).sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name));
  }
  function myProfile() {
    if (Accounts.on()) return Accounts.me && settings.myUser === Accounts.me ? (getProfile(Accounts.me) || createProfile(Accounts.name(Accounts.me) || Accounts.me, Accounts.me)) : null;
    return getProfile(settings.myUser);
  }

  // ---------- Contas: usuário e senha, salvos no PC de quem hospeda (dados/contas.json) ----------
  // Só valem com o jogo aberto pelo Jogar.bat (servidor). Abrindo o index.html direto, os personagens continuam locais.
  var Accounts = { // var: usado na abertura antes desta linha
    list: [],
    me: null,
    loaded: false,
    on() { return !!(Net.online && Net.info && Net.info.accounts); },
    has(id) { return Accounts.list.some((a) => a.id === id); },
    name(id) { const a = Accounts.list.find((x) => x.id === id); return a ? a.name : ''; },
    headers() { return Object.assign({ 'Content-Type': 'application/json' }, settings.token ? { 'X-Conta': settings.token } : {}); },
    async load() {
      if (!Accounts.on()) return;
      try {
        const j = await (await fetch('api/contas', { cache: 'no-store', headers: Accounts.headers() })).json();
        const before = JSON.stringify([Accounts.list, Accounts.me, Accounts.loaded]);
        Accounts.list = j.list || [];
        Accounts.me = j.me || null;
        Accounts.loaded = true;
        if (settings.token && !Accounts.me) { settings.token = ''; settings.myUser = ''; saveSettings(); } // conta apagada ou sessão velha
        if (Accounts.me && settings.myUser !== Accounts.me) { settings.myUser = Accounts.me; saveSettings(); }
        if (Accounts.me && Accounts.name(Accounts.me) && settings.me !== Accounts.name(Accounts.me)) { settings.me = Accounts.name(Accounts.me); saveSettings(); claimDevice(); }
        if (isHost()) {
          let made = false;
          Accounts.list.forEach((a) => { if (!getProfile(a.id)) { createProfile(a.name, a.id); made = true; } });
          if (made) { saveProfiles(); saveGame(); }
        }
        if (JSON.stringify([Accounts.list, Accounts.me, Accounts.loaded]) !== before) render(); // a cada 8s: só redesenha se mudou
        ensureJoined();
      } catch (e) { /* servidor antigo ou fora do ar */ }
    },
    async post(path, body) {
      const res = await fetch('api/contas/' + path, { method: 'POST', body: JSON.stringify(body), headers: Accounts.headers() });
      let j = {};
      try { j = await res.json(); } catch (e) { /* vazio */ }
      if (!res.ok) throw new Error(j.error || 'Não deu certo. Tente de novo.');
      return j;
    },
    async enter(j) {
      ui.accMode = 'login'; ui.accError = '';
      settings.token = j.token; settings.myUser = j.id; saveSettings();
      await Accounts.load();
      const p = getProfile(j.id) || createProfile(j.name || j.id, j.id);
      saveProfiles();
      if (!isHost()) act('profile', { profiles: { [p.id]: p } });
      else saveGame();
      render();
    },
    async logout() {
      try { await Accounts.post('sair', {}); } catch (e) { /* tanto faz */ }
      settings.token = ''; settings.myUser = ''; saveSettings();
      Accounts.me = null; ui.accMode = 'login'; ui.accError = '';
      render();
    },
  };
  // Primeira vez no jogo pela sala: entra ou cria a conta antes de tudo (dá para pular e jogar sem XP)
  function loginGate() {
    return Accounts.on() && Accounts.loaded && !Accounts.me;
  }
  function renderLoginGate() {
    if (!ui.accMode) ui.accMode = Accounts.list.length ? 'login' : 'create';
    return `
      <section class="card gate">
        <h1>Bem-vindo ao <em>NA MOSCA</em></h1>
        <p class="muted">Para jogar, entre na sua conta ou crie uma agora. Ela fica salva no PC de quem hospeda e este aparelho continua conectado nas próximas vezes. É com ela que você entra na sala, ganha XP e aparece no ranking.</p>
        ${loginPanel()}
      </section>`;
  }
  function canEditChar(id) { return !Accounts.on() || id === Accounts.me || (isHost() && !Accounts.has(id)); }

  function loginPanel() {
    if (!Accounts.on()) return '';
    if (Accounts.me) {
      const p = myProfile();
      return `<div class="login-on"><span>Você entrou como <b>@${esc(Accounts.me)}</b>${p ? ` · Nível ${levelOf(p.xp)}` : ''}</span>
        <button class="btn ghost small" data-action="acc-logout">Sair</button></div>`;
    }
    const mode = ui.accMode || 'login';
    return `
      <div class="login" data-keep="login:${mode}:${esc(ui.accError || '')}">
        <div class="seg">
          <button class="${mode === 'login' ? 'on' : ''}" data-action="acc-mode" data-mode="login">Entrar</button>
          <button class="${mode === 'create' ? 'on' : ''}" data-action="acc-mode" data-mode="create">Criar conta</button>
        </div>
        ${mode === 'create' ? '<input type="text" id="acc-name" data-field="acc-name" placeholder="Seu nome" maxlength="24" autocomplete="name">' : ''}
        <input type="text" id="acc-id" data-field="acc-id" placeholder="@usuário" maxlength="18" autocapitalize="none" autocomplete="username" spellcheck="false">
        <input type="password" id="acc-pw" data-field="acc-pw" placeholder="Senha" maxlength="100" autocomplete="${mode === 'create' ? 'new-password' : 'current-password'}">
        <button class="btn primary" data-action="acc-go">${mode === 'create' ? 'Criar conta' : 'Entrar'}</button>
        ${ui.accError ? `<p class="error">${esc(ui.accError)}</p>` : ''}
        <p class="muted small">A conta fica salva no PC de quem hospeda (pasta dados). Só aparece no ranking quem tem conta, e só você ganha XP com ela.</p>
      </div>`;
  }

  function unlockedTitles(p) { return TITLES.filter((t) => t[3](p.stats, p)); }
  function titleName(p) {
    const t = TITLES.find((x) => x[0] === p.title && x[3](p.stats, p));
    return t ? t[1] : TITLES[0][1];
  }
  function ctxOf(p) { return { level: levelOf(p.xp), titles: unlockedTitles(p).map((t) => t[0]) }; }
  function reqLabel(req) {
    if (typeof req === 'number') return `Nível ${req}`;
    const t = TITLES.find((x) => x[0] === req);
    return t ? `Título "${t[1]}"` : req;
  }

  // avatar(perfil) ou avatar(jogador)
  function avatar(who, size) {
    const p = who && who.char ? who : profileFor(who || { name: '?' });
    const lv = levelOf(p.xp);
    const tier = tierOf(lv);
    return `<span class="av av-${size || 'md'}" data-frame="${esc(p.char.frame || '')}" aria-hidden="true">${CH.render(p.char)}${size === 'lg' || size === 'xl' ? `<span class="av-lvl" data-tier="${tier[1]}">${lv}</span>` : ''}</span>`;
  }
  function plTitle(pl) { const p = getProfile(effUser(pl)); return p ? titleName(p) : ''; }

  // Itens que liberam entre dois níveis
  function itemsBetween(a, b) {
    const out = [];
    Object.values(CH.PARTS).forEach((items) => items.forEach(([, name, req]) => { if (typeof req === 'number' && req > a && req <= b) out.push(name); }));
    return out;
  }

  // Dá XP e atualiza estatísticas; avisa nível, itens e títulos novos
  let rewardGame = false; // true enquanto a partida dá XP: vai para a tela final, não para avisos
  function inGame(fn) { rewardGame = true; try { return fn(); } finally { rewardGame = false; } }
  function award(p, fn) {
    if (!p) return;
    const sink = rewardGame && game.rewards ? (game.rewards[p.id] = game.rewards[p.id] || { xp: 0, from: p.xp, items: [], titles: [] }) : null;
    const say = (t) => { if (!sink) toast(t); };
    const lvBefore = levelOf(p.xp);
    const titlesBefore = new Set(unlockedTitles(p).map((t) => t[0]));
    const today = new Date().toDateString();
    if (p.stats.lastDay !== today) {
      p.stats.lastDay = today; p.stats.days += 1; p.xp += XP.daily;
      if (sink) { sink.xp += XP.daily; sink.daily = true; }
      say(`@${p.id}: bônus do dia +${XP.daily} XP`);
    }
    let gain = 0;
    fn(p.stats, (n) => { gain += n; });
    if (p.stats.capDay !== today) { p.stats.capDay = today; p.stats.dayXp = 0; }
    const got = Math.max(0, Math.min(gain, XP_DAY_CAP - (p.stats.dayXp || 0)));
    p.xp += got;
    p.stats.dayXp = (p.stats.dayXp || 0) + got;
    if (sink) { sink.xp += got; if (got < gain) sink.cap = true; }
    if (got < gain && p.stats.capWarn !== today) { p.stats.capWarn = today; say(`@${p.id} chegou no limite de ${XP_DAY_CAP} XP de hoje. Amanhã tem mais.`); }
    const lv = levelOf(p.xp);
    if (lv > lvBefore) {
      const items = itemsBetween(lvBefore, lv);
      say(`@${p.id} subiu para o nível ${lv}!${items.length ? ' Liberou: ' + items.join(', ') + '.' : ''}`);
      const t = tierOf(lv);
      if (t[0] > lvBefore && t[1]) { say(`@${p.id} chegou na liga ${t[2]}!`); if (sink) sink.league = t[2]; }
      if (sink) sink.items = sink.items.concat(items);
    }
    unlockedTitles(p).filter((t) => !titlesBefore.has(t[0])).forEach((t) => { say(`@${p.id} ganhou o título "${t[1]}"`); if (sink) sink.titles.push(t[1]); });
  }

  const MODE_STAT = { intro: 'introHits', '30s': 's30Hits', full: 'fullHits', cover: 'coverHits', artist: 'artistHits', video: 'videoHits' };
  function recordAnswer(gPl, djPl, ok) {
    const gp = linkPlayer(gPl);
    const fresh = !ok || freshHit(gp, game.current && game.current.key);
    award(gp, (s, xp) => {
      s.plays += 1; xp(XP.play);
      if (ok) {
        s.hits += 1;
        s.streak += 1; s.bestStreak = Math.max(s.bestStreak, s.streak); s.miss = 0;
        if (fresh) xp(XP.hit + Math.min(XP.streakMax, XP.streak * (s.streak - 1))); // música repetida não dá XP de acerto
        if (MODE_STAT[game.mode]) s[MODE_STAT[game.mode]] += 1;
      } else {
        s.streak = 0; s.miss += 1; s.worstMiss = Math.max(s.worstMiss, s.miss);
      }
      countGenre(s, (game.current && game.current.artist) || gPl.artist, ok, game.genre);
    });
    if (djPl !== gPl) award(linkPlayer(djPl), (s, xp) => { s.djs += 1; xp(XP.dj); });
    saveProfiles();
  }

  function recordGameEnd() {
    if (game.recorded) return;
    game.recorded = true;
    const top = Math.max(...game.players.map((p) => p.score));
    const solo = game.players.length === 1;
    inGame(() => game.players.forEach((pl) => award(linkPlayer(pl), (s, xp) => {
      s.games += 1; xp(XP.game);
      if (!solo && pl.score === top && top > 0) { s.wins += 1; xp(XP.win); }
    })));
    recordH2H();
    saveProfiles();
    const winners = game.players.filter((p) => p.score === top && top > 0).map((p) => p.name);
    addHistory({ kind: 'game', mode: game.mode, room: room(), players: game.players.map((p) => ({ name: p.name, score: p.score })), winner: solo ? '' : winners.join(' e '), rounds: (game.history || []).slice(-60) });
  }

  // Confrontos: para cada par de contas na mesma partida, quem fez mais pontos (vitória, derrota ou empate)
  function recordH2H() {
    const ps = game.players.map((pl) => ({ pl, pr: effUser(pl) && getProfile(effUser(pl)) })).filter((x) => x.pr);
    ps.forEach((a) => ps.forEach((b) => {
      if (a === b) return;
      const h = a.pr.h2h = a.pr.h2h || {};
      const r = h[b.pr.id] = h[b.pr.id] || { w: 0, l: 0, d: 0, last: 0 };
      if (a.pl.score > b.pl.score) r.w += 1; else if (a.pl.score < b.pl.score) r.l += 1; else r.d += 1;
      r.last = Date.now();
    }));
    if (ps.length > 1) saveProfiles();
  }
  // Maior rival: com quem mais jogou; empate de jogos fica com o mais equilibrado
  function rivals(p) {
    return Object.entries(p.h2h || {}).map(([id, r]) => ({ id, ...r, n: r.w + r.l + r.d, pr: getProfile(id) })).filter((x) => x.pr && x.n)
      .sort((a, b) => b.n - a.n || Math.abs(a.w - a.l) - Math.abs(b.w - b.l) || b.last - a.last);
  }
  function h2hCard(p) {
    const rs = rivals(p);
    if (!rs.length) return '';
    const top = rs[0];
    return `<section class="card">
      <h2>Confrontos</h2>
      <p class="rival">Maior rival: ${avatar(top.pr, 'sm')} <b>${esc(top.pr.name)}</b> <span class="muted">@${esc(top.id)}</span> · ${top.w}V ${top.l}D${top.d ? ` ${top.d}E` : ''}</p>
      <table class="h2h"><thead><tr><th>Contra</th><th>Vitórias</th><th>Derrotas</th><th>Empates</th></tr></thead><tbody>
      ${rs.slice(0, 10).map((r) => `<tr><td>${esc(r.pr.name)} <small class="muted">@${esc(r.id)}</small></td><td>${r.w}</td><td>${r.l}</td><td>${r.d}</td></tr>`).join('')}
      </tbody></table>
    </section>`;
  }

  // ---------- Estatísticas por gênero ----------
  let genreIndex = null;
  function genreOf(artist) {
    if (!genreIndex) { genreIndex = {}; Object.entries(GENRES).forEach(([g, list]) => list.forEach((a) => { const k = norm(a); if (!genreIndex[k]) genreIndex[k] = g; })); }
    if (!artist) return '';
    const k = norm(String(artist).replace(/\s*\(demo\)$/i, ''));
    if (genreIndex[k]) return genreIndex[k];
    const main = norm(String(artist).split(/\s*(?:&|,| e | x | feat\.? )\s*/i)[0]);
    return genreIndex[main] || '';
  }
  function countGenre(s, artist, ok, fallback) {
    const g = genreOf(artist) || (GENRES[fallback] ? fallback : '');
    if (!g) return;
    s.genres = s.genres || {};
    const r = s.genres[g] = s.genres[g] || [0, 0]; // [acertos, tentativas]
    r[1] += 1; if (ok) r[0] += 1;
  }
  function genreCard(p) {
    const gs = Object.entries((p.stats && p.stats.genres) || {}).filter(([, r]) => r[1]).sort((a, b) => b[1][1] - a[1][1]);
    if (!gs.length) return '';
    const best = gs.filter(([, r]) => r[1] >= 5).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1])[0];
    return `<section class="card">
      <h2>Por gênero</h2>
      ${best ? `<p class="small">Mais forte em <b>${esc(best[0])}</b>: ${Math.round((best[1][0] / best[1][1]) * 100)}% de acerto.</p>` : '<p class="muted small">Com 5 músicas de um gênero aparece o seu ponto forte.</p>'}
      <ul class="gstats">${gs.slice(0, 10).map(([g, r]) => { const pct = Math.round((r[0] / r[1]) * 100); return `<li><span>${esc(g)}</span><span class="gbar"><i style="width:${pct}%"></i></span><b>${pct}%</b><small class="muted">${r[0]}/${r[1]}</small></li>`; }).join('')}</ul>
    </section>`;
  }

  // Batalha: o XP vai para o personagem deste aparelho
  function recordVote() { const p = myProfile(); if (!p) return; award(p, (s, xp) => { s.votes += 1; xp(XP.vote); }); saveProfiles(); }
  function recordBattleEnd() {
    const b = game.battle;
    const champ = b && b.albums && b.albums[b.champion];
    if (champ) addHistory({ kind: 'battle', size: b.albums.length, champ: `${champ.title} (${champ.artist})` });
    const p = myProfile(); if (!p) return; award(p, (s, xp) => { s.battles += 1; xp(XP.battle); }); saveProfiles();
  }

  // Avisos aparecem um de cada vez, para não cobrir a tela
  function toast(text) {
    ui.toastQ = (ui.toastQ || []).concat([text]);
    if (!ui.toastBusy) nextToast();
  }
  function nextToast() {
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    const t = (ui.toastQ || []).shift();
    if (!t) { ui.toastBusy = false; box.innerHTML = ''; return; }
    ui.toastBusy = true;
    const more = ui.toastQ.length;
    box.innerHTML = `<div class="toast">${esc(t)}${more ? `<small> +${more}</small>` : ''}</div>`;
    setTimeout(nextToast, 2400);
  }

  // Seletor "personagem deste aparelho" (batalha e modo infinito)
  function myUserField(label) {
    if (Accounts.on()) return `<p class="small">${label}: ${Accounts.me ? `<b>@${esc(Accounts.me)}</b>` : 'ninguém. <button class="link" data-action="kind" data-kind="chars">Entre na sua conta</button> para ganhar XP.'}</p>`;
    const list = allProfiles();
    return `<label class="field">${label}
      <select data-field="myUser">
        <option value="" ${!myProfile() ? 'selected' : ''}>${list.length ? 'Ninguém (não ganha XP)' : 'Crie um personagem na aba Personagens'}</option>
        ${list.map((p) => `<option value="${esc(p.id)}" ${settings.myUser === p.id ? 'selected' : ''}>@${esc(p.id)} · ${esc(p.name)} · Nv ${levelOf(p.xp)}</option>`).join('')}
        <option value="__new">+ Criar personagem novo</option>
      </select>
    </label>`;
  }

  // Seletor de @usuário na linha de cada jogador
  function userSelect(pl, i) {
    if (Accounts.on()) {
      const used = new Set(game.players.filter((o) => o !== pl).map((o) => o.user).filter(Boolean));
      const host = isHost();
      const auth = ui.rowAuth && ui.rowAuth.i === i ? ui.rowAuth : null;
      return `<select class="user-sel" data-field="user" data-i="${i}" aria-label="Conta de ${esc(pl.name || 'jogador ' + (i + 1))}">
        <option value="" ${!pl.user ? 'selected' : ''}>Sem conta (não ganha XP)</option>
        ${Accounts.list.map((a) => `<option value="${esc(a.id)}" ${pl.user === a.id ? 'selected' : ''} ${used.has(a.id) || (!host && a.id !== Accounts.me) ? 'disabled' : ''}>@${esc(a.id)} · ${esc(a.name)}</option>`).join('')}
      </select>${auth ? `<span class="row-auth" data-keep="rowpw:${i}:${esc(auth.id)}:${esc(auth.err || '')}"><input type="password" id="row-pw-${i}" data-field="row-pw" placeholder="Senha de @${esc(auth.id)}" autocomplete="off"><button class="btn small" data-action="row-auth">OK</button>${auth.err ? `<small class="error">${esc(auth.err)}</small>` : ''}</span>` : ''}`;
    }
    const eff = effUser(pl);
    const used = new Set(game.players.filter((o) => o !== pl).map(effUser).filter(Boolean));
    const fresh = uniqueId(pl.name || 'jogador');
    return `<select class="user-sel" data-field="user" data-i="${i}" aria-label="Personagem de ${esc(pl.name || 'jogador ' + (i + 1))}">
      <option value="" ${!eff ? 'selected' : ''}>${pl.name.trim() ? `Novo: @${esc(fresh)}` : 'Novo personagem'}</option>
      ${allProfiles().map((p) => `<option value="${esc(p.id)}" ${eff === p.id ? 'selected' : ''} ${used.has(p.id) ? 'disabled' : ''}>@${esc(p.id)} · ${esc(p.name)} · Nv ${levelOf(p.xp)}</option>`).join('')}
    </select>`;
  }

  function renderChars() {
    const list = allProfiles();
    const me = myProfile();
    const statTiles = (p) => { const st = p.stats; const acc = st.plays ? Math.round((st.hits / st.plays) * 100) : 0; return [['Partidas', st.games], ['Vitórias', st.wins], ['Acertos', st.hits], ['Precisão', acc + '%']].map(([l, v]) => `<span><b>${v || 0}</b><small>${l}</small></span>`).join(''); };
    const card = (p, i, big) => { const lv = levelOf(p.xp); const t = tierOf(lv); return `
            <button class="char-card${big ? ' podium p' + (i + 1) : ''}" data-tier="${t[1]}" data-action="open-char" data-id="${esc(p.id)}">
              <span class="char-rank">${i + 1}º</span>
              ${t[1] ? `<span class="char-tier">${t[2]}</span>` : ''}
              <span class="char-stage">${avatar(p, big && i === 0 ? 'xl' : 'lg')}</span>
              <b>${esc(p.name)}</b>
              <small class="char-user">@${esc(p.id)}</small>
              <small>${esc(titleName(p))}</small>
              <span class="meter thin"><span class="meter-fill" style="width:${Math.round(levelProgress(p.xp) * 100)}%"></span></span>
              <small class="muted">Nível ${lv} · ${p.xp} XP</small>
            </button>`; };
    const top = list.slice(0, 3);
    const podiumOrder = top.length === 3 ? [top[1], top[0], top[2]] : top;
    return `
      ${kindSwitch()}
      ${me ? (() => { const x = xpInfo(me); return `
      <section class="ch-hero">
        <div class="ch-stage" aria-hidden="true"><span class="ch-spot"></span>${avatar(me, 'xl')}<span class="ch-floor"></span></div>
        <div class="ch-info">
          <p class="eyebrow">Seu perfil</p>
          <h1>${esc(me.name)}</h1>
          <p class="ch-sub">@${esc(me.id)} · <span class="av-title">${esc(titleName(me))}</span></p>
          <p class="ch-tier"><span class="tier-chip" data-tier="${x.tier[1]}">Liga ${x.tier[2]}</span><span>Nível <b>${x.lv}</b> de ${MAX_LEVEL}</span></p>
          ${xpBar(me)}<span class="xp-line"><span>${x.top ? 'Nível máximo' : `Faltam ${x.need - x.have} XP para o nível ${x.lv + 1}`}</span><b>${x.top ? me.xp : `${x.have} / ${x.need}`}</b></span>
          <div class="ch-stats">${statTiles(me)}</div>
          <div class="ch-btns"><button class="btn primary" data-action="open-char" data-id="${esc(me.id)}">Personalizar personagem</button></div>
        </div>
      </section>`; })() : ''}
      <section class="card ch-account">
        <h1>${me ? 'Conta e personagens' : 'Personagens'}</h1>
        <p class="muted">Cada personagem tem um <b>@usuário</b> só dele, então dois "Lucas" não se misturam. Jogando você ganha XP, sobe até o <b>nível 100</b> e libera roupas, cabelos, chapéus, fundos, efeitos e molduras.</p>
        ${Accounts.on() ? loginPanel() : `<div class="paste char-new">
          <input type="text" placeholder="Nome" data-field="newchar" maxlength="24" autocomplete="off" value="${esc(ui.newChar || '')}">
          <input type="text" placeholder="@usuário (opcional)" data-field="newuser" maxlength="17" autocomplete="off" autocapitalize="none" value="${esc(ui.newUser || '')}">
          <button class="btn small" data-action="char-new">Criar</button>
        </div>`}
        <div class="row-actions">
          <button class="btn ghost small" data-action="backup-down">${icon('download')} Baixar backup</button>
          <label class="btn ghost small">Restaurar backup<input type="file" accept=".json,application/json" data-field="backup-file" hidden></label>
        </div>
        ${ui.backupNote ? `<p class="muted small">${esc(ui.backupNote)}</p>` : ''}
        ${Net.online && isHost() ? '<p class="muted small">Neste PC os personagens também ficam salvos na pasta do jogo (dados/personagens.json).</p>' : ''}
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        ${list.length && !Accounts.on() ? myUserField('Personagem deste aparelho (ganha XP na batalha e no modo infinito)') : ''}
      </section>
      ${list.length ? `
      <section class="card ch-rank">
        <h2>Ranking de XP</h2>
        ${list.length >= 3 ? `<div class="ch-podium">${podiumOrder.map((p) => card(p, list.indexOf(p), true)).join('')}</div>` : ''}
        <div class="char-grid">
          ${(list.length >= 3 ? list.slice(3) : list).map((p) => card(p, list.indexOf(p), false)).join('')}
        </div>
      </section>` : `<section class="card"><p class="muted">Ainda não tem ninguém no ranking. Crie um personagem acima, ou comece uma partida: cada jogador ganha o seu @usuário na primeira vez que joga.</p></section>`}
      ${renderHistory()}
      <details class="card xp-how">
        <summary><h2>Como ganhar XP</h2></summary>
        <ul class="xp-list">
          <li>Tentar adivinhar <b>+${XP.play}</b>, acertar <b>+${XP.hit}</b>, e mais <b>+${XP.streak}</b> por acerto seguido (até +${XP.streakMax})</li>
          <li>Ser DJ <b>+${XP.dj}</b>, terminar a partida <b>+${XP.game}</b>, vencer <b>+${XP.win}</b></li>
          <li>Modo infinito: acertar com 1s <b>+${XP.inf[0]}</b> até 5s <b>+${XP.inf[4]}</b>, acertar o artista <b>+${XP.infArtist}</b>. No médio o acerto vale ×1,5 e no difícil ×2</li>
          <li>Batalha de capas: cada voto <b>+${XP.vote}</b>, batalha até o fim <b>+${XP.battle}</b></li>
          <li>Primeira jogada do dia <b>+${XP.daily}</b>, desafio do dia <b>+${XP.dailyDone}</b></li>
        </ul>
        <p class="muted small">Para ser justo: só pular até o fim no infinito não dá XP, acertar uma música que já saiu nas últimas 24 horas não dá XP de acerto, e cada personagem ganha no máximo ${XP_DAY_CAP} XP por dia (fora os bônus do dia).</p>
        <p class="muted small">Ligas pelo nível: Bronze (10), Prata (25), Ouro (50), Diamante (75) e Lendário (100). Do nível 1 ao 100 são ${LEVELS[MAX_LEVEL - 1].toLocaleString('pt-BR')} XP.</p>
      </details>`;
  }

  const AV_TABS = [
    ['rosto', 'Rosto', [['skin', 'Pele', 'color'], ['eyes', 'Olhos'], ['mouth', 'Boca']]],
    ['cabelo', 'Cabelo', [['hair', 'Estilo'], ['hairColor', 'Cor', 'color']]],
    ['barba', 'Barba', [['beard', 'Estilo'], ['beardColor', 'Cor da barba', 'color']]],
    ['roupa', 'Roupa', [['top', 'Peça'], ['topColor', 'Cor', 'color'], ['jewel', 'Joias']]],
    ['cabeca', 'Chapéu e óculos', [['hat', 'Chapéu'], ['hatColor', 'Cor do chapéu', 'color'], ['glasses', 'Óculos']]],
    ['fundo', 'Fundo', [['bg', 'Fundo'], ['bgPerso', 'Fundo personalizado', 'perso'], ['bgColor', 'Cor do fundo', 'color']]],
    ['efeitos', 'Efeitos e moldura', [['aura', 'Efeito'], ['auraColor', 'Cor do efeito', 'color'], ['frame', 'Moldura']]],
  ];

  function renderAvatarEditor() {
    const p = getProfile(ui.avatarId);
    if (!p) { ui.avatarId = null; return renderChars(); }
    const ctx = ctxOf(p);
    const lv = ctx.level;
    const tier = tierOf(lv);
    const c = p.char;
    const tab = AV_TABS.find((t) => t[0] === ui.avTab) || AV_TABS[0];
    const s = p.stats;
    const acc = s.plays ? Math.round((s.hits / s.plays) * 100) : 0;
    const freeOk = lv >= CH.FREE_COLOR_LEVEL;
    // Cor livre: seletor com qualquer cor (libera no nível FREE_COLOR_LEVEL)
    const freeSw = (part, fallback) => {
      const cur = CH.HEX.test(c[part] || '') ? c[part] : fallback;
      const custom = CH.HEX.test(c[part] || '') && !(CH.COLOR_PARTS[part] || []).includes(c[part]);
      if (!freeOk) return `<button class="sw sw-free" data-action="av-locked" data-req="${esc(reqLabel(CH.FREE_COLOR_LEVEL))}" aria-disabled="true" title="Cor livre: ${esc(reqLabel(CH.FREE_COLOR_LEVEL))}">${icon('lock')}</button>`;
      return `<label class="sw sw-free ${custom ? 'on' : ''}" style="${custom ? `--sw:${cur}` : ''}" title="Cor livre: escolha qualquer cor"><input type="color" data-field="av-color" data-part="${part}" value="${cur}" aria-label="Cor livre"></label>`;
    };
    const partRow = ([part, label, type]) => {
      if (type === 'perso') {
        if (c.bg !== 'perso') return '';
        const a = CH.HEX.test(c.bgA || '') ? c.bgA : CH.DEFAULT.bgA, b = CH.HEX.test(c.bgB || '') ? c.bgB : CH.DEFAULT.bgB;
        return `<h2>${label}</h2><div class="av-perso">
          <label class="av-pick"><input type="color" data-field="av-color" data-part="bgA" value="${a}"><span>Cor 1</span></label>
          <label class="av-pick"><input type="color" data-field="av-color" data-part="bgB" value="${b}"><span>Cor 2</span></label>
          <button class="btn ghost small" data-action="av-swap-bg" title="Trocar as cores">${icon('reroll')} Inverter</button>
        </div>
        <div class="chips av-styles">${CH.BG_STYLES.map(([sid, sname]) => `<button class="chip ${(c.bgStyle || CH.DEFAULT.bgStyle) === sid ? 'on' : ''}" data-action="av-set" data-part="bgStyle" data-value="${sid}">${esc(sname)}</button>`).join('')}</div>`;
      }
      if (part === 'bgColor' && c.bg === 'perso') return ''; // o personalizado usa as duas cores acima
      if (type === 'color') {
        return `<h2>${label}</h2><div class="swatches">${part === 'beardColor' ? `<button class="sw sw-same ${!c.beardColor ? 'on' : ''}" style="--sw:${c.hairColor}" data-action="av-set" data-part="beardColor" data-value="" title="Igual ao cabelo">=</button>` : ''}${part === 'auraColor' ? `<button class="sw sw-same ${!c.auraColor ? 'on' : ''}" data-action="av-set" data-part="auraColor" data-value="" title="Cor original do efeito">✦</button>` : ''}${CH.COLOR_PARTS[part].map((col) => {
          const req = (CH.COLOR_REQ[part] || {})[col] || 1;
          const ok = CH.unlocked(req, ctx);
          return `<button class="sw ${c[part] === col ? 'on' : ''}" style="--sw:${col}" data-action="${ok ? 'av-set' : 'av-locked'}" data-part="${part}" data-value="${col}" ${ok ? '' : `aria-disabled="true" data-req="${esc(reqLabel(req))}"`} title="${ok ? '' : esc(reqLabel(req))}">${ok ? '' : icon('lock')}</button>`;
        }).join('')}${freeSw(part, CH.COLOR_PARTS[part][0])}</div>`;
      }
      return `<h2>${label}</h2><div class="parts">${CH.PARTS[part].map(([id, name, req]) => {
        const ok = CH.unlocked(req, ctx);
        const preview = Object.assign({}, c, { [part]: id });
        const thumb = part === 'frame'
          ? `<span class="av av-md" data-frame="${esc(id)}">${CH.render(c)}</span>`
          : CH.render(preview);
        return `<button class="part ${c[part] === id ? 'on' : ''} ${ok ? '' : 'locked'}" data-action="${ok ? 'av-set' : 'av-locked'}" data-part="${part}" data-value="${esc(id)}" ${ok ? '' : `aria-disabled="true" data-req="${esc(reqLabel(req))}"`}>
          <span class="part-art">${thumb}</span><span class="part-name">${esc(name)}</span>${ok ? '' : `<span class="part-lock">${icon('lock')} ${esc(reqLabel(req))}</span>`}</button>`;
      }).join('')}</div>`;
    };
    // Próximos itens que o nível libera
    const next = [];
    Object.values(CH.PARTS).forEach((items) => items.forEach(([, name, req]) => { if (typeof req === 'number' && req > lv) next.push([req, name]); }));
    next.sort((a, b) => a[0] - b[0]);
    const nextLv = next.length ? next[0][0] : null;
    const nextTier = TIERS.slice().reverse().find((t) => t[0] > lv);
    return `
      <div class="av-layout">
      <aside class="av-side">
      <section class="card av-editor">
        <div class="head-row"><button class="btn ghost small" data-action="close-avatar">${icon('back')} Voltar</button><button class="btn small" data-action="av-random">${icon('reroll')} Aleatório</button></div>
        <div class="av-hero">
          <div class="ch-stage" aria-hidden="true"><span class="ch-spot"></span>${avatar(p, 'xl')}<span class="ch-floor"></span></div>
          <div>
            <input class="av-name" type="text" value="${esc(p.name)}" data-field="charname" maxlength="24" aria-label="Nome do personagem">
            <p class="char-user">@${esc(p.id)}${tier[1] ? ` · <span class="tier-chip" data-tier="${tier[1]}">Liga ${tier[2]}</span>` : ''}</p>
            <p class="av-title">${esc(titleName(p))}</p>
            ${xpBar(p)}
            <p class="muted small">Nível ${lv} de ${MAX_LEVEL} · ${p.xp} XP${lv < MAX_LEVEL ? ` · faltam ${LEVELS[lv] - p.xp} XP para o nível ${lv + 1}` : ' · nível máximo'}</p>
            ${nextLv ? `<p class="small">No nível ${nextLv} libera: <b>${esc(next.filter((x) => x[0] === nextLv).map((x) => x[1]).join(', '))}</b></p>` : ''}
            ${nextTier ? `<p class="muted small">Próxima liga: ${nextTier[2]} no nível ${nextTier[0]}</p>` : ''}
          </div>
        </div>
      </section>
      </aside>
      <div class="av-main">
      <section class="card av-custom">
        <h2>Personalizar</h2>
        <div class="av-tabs" role="tablist">${AV_TABS.map(([id, label]) => `<button class="${tab[0] === id && ui.avTab !== 'titulos' ? 'on' : ''}" data-action="av-tab" data-tab="${id}" role="tab">${label}</button>`).join('')}<button class="${ui.avTab === 'titulos' ? 'on' : ''}" data-action="av-tab" data-tab="titulos" role="tab">Títulos</button></div>
        ${ui.avTab === 'titulos' ? `
          <div class="titles">
            ${TITLES.map((t) => {
              const has = ctx.titles.includes(t[0]);
              if (t[4] && !has) return ''; // título de modo que saiu do jogo: só aparece para quem já tinha
              return `<button class="title-opt ${p.title === t[0] ? 'on' : ''}" data-action="${has ? 'av-title' : 'noop'}" data-value="${t[0]}" ${has ? '' : 'aria-disabled="true"'}><b>${has ? '' : icon('lock') + ' '}${esc(t[1])}</b><small>${esc(t[2])}</small></button>`;
            }).join('')}
          </div>
          <p class="muted small">Alguns títulos também liberam itens: Fone (DJ da Galera), Coroa e fundo Ouro (Lenda da Festa), Grillz e Camisa 10 (Campeão da Noite) e outros.</p>` : tab[2].map(partRow).join('')}
        ${ui.avNote ? `<p class="note">${esc(ui.avNote)}</p>` : ''}
      </section>
      <section class="card av-stats">
        <h2>Estatísticas</h2>
        <div class="stats">
          <div><b>${s.hits}</b><small>acertos</small></div>
          <div><b>${acc}%</b><small>precisão</small></div>
          <div><b>${s.wins}</b><small>vitórias</small></div>
          <div><b>${s.games}</b><small>partidas</small></div>
          <div><b>${s.bestStreak}</b><small>melhor sequência</small></div>
          <div><b>${s.djs}</b><small>vezes de DJ</small></div>
          <div><b>${s.infHits}</b><small>acertos no infinito</small></div>
          <div><b>${s.infBest}</b><small>recorde no infinito</small></div>
          <div><b>${s.votes}</b><small>votos na batalha</small></div>
        </div>
        <p class="muted small">Acertos por modo: 30s ${s.s30Hits} · música toda ${s.fullHits} · capa ${s.coverHits} · foto ${s.artistHits} · clipe ${s.videoHits} · com 1 segundo ${s.oneSec}</p>
      </section>
      ${genreCard(p)}
      ${h2hCard(p)}
      <section class="card">
        <button class="btn ghost small danger-text" data-action="char-delete">${ui.confirmDel ? 'Toque de novo para apagar @' + esc(p.id) : 'Apagar personagem'}</button>
      </section>
      </div>
      </div>`;
  }


  // ---------- Modo infinito: trechos de 1s, 2s, 3s, 4s e 5s (individual, só neste aparelho) ----------
  const STAGES = [1, 2, 3, 4, 5];
  let infCfg = Object.assign({ genres: [], source: 'deezer', level: 'medio' }, store.get('ados.inf', {}));
  // Dificuldade do infinito: pelo ranking de popularidade do Deezer (o "top" do artista vem do mais ouvido ao menos)
  const INF_LEVELS = {
    facil: { name: 'Fácil', desc: 'Só as mais famosas dos artistas mais conhecidos', xp: 1, from: 0, to: 8, famous: 8 },
    medio: { name: 'Médio', desc: 'Mistura sucessos com músicas menos tocadas', xp: 1.5, from: 0, to: 35 },
    dificil: { name: 'Difícil', desc: 'Só as que pouca gente ouviu', xp: 2, from: 30, to: 100 },
  };
  function infLevel() { const l = (ui.inf && ui.inf.level) || infCfg.level; return INF_LEVELS[l] ? l : 'medio'; }

  // ---------- Eventos (src/eventos.js): conteúdo novo sem mexer no código ----------
  const EVENTS_URL = 'https://raw.githubusercontent.com/carlosealmeida-byte/Adivinha-o-Som/main/src/eventos.js';
  function cleanEvent(e) {
    if (!e || typeof e !== 'object' || !e.id || !e.nome || !/^\d{4}-\d{2}-\d{2}$/.test(e.inicio || '') || !/^\d{4}-\d{2}-\d{2}$/.test(e.fim || '')) return null;
    const list = (x) => (Array.isArray(x) ? x : []).filter((v) => typeof v === 'string' && v.trim()).map((v) => v.trim().slice(0, 60)).slice(0, 200);
    return {
      id: String(e.id).slice(0, 40), nome: String(e.nome).slice(0, 60), desc: String(e.desc || '').slice(0, 200),
      inicio: e.inicio, fim: e.fim, modo: e.modo === 'sobrevive' ? 'sobrevive' : 'infinito',
      generos: list(e.generos).filter((g) => GENRES[g]), artistas: list(e.artistas),
      nivel: INF_LEVELS[e.nivel] ? e.nivel : 'medio', xp: Math.min(3, Math.max(1, +e.xp || 1)),
    };
  }
  var Events = { // var: a busca pode terminar antes de tudo carregar
    data: window.ADOS_EVENTS || { versao: 0, eventos: [] },
    all() { return (Events.data.eventos || []).map(cleanEvent).filter(Boolean); },
    active() { const d = dayKey(); return Events.all().filter((e) => e.inicio <= d && d <= e.fim); },
    get(id) { return Events.active().find((e) => e.id === id) || null; },
    // versão nova no GitHub: entra sem precisar atualizar o jogo (sem internet, fica a cópia do zip)
    async refresh() {
      if (window.ADOS_PREVIEW) return;
      try {
        const r = await fetch(EVENTS_URL, { cache: 'no-store' });
        if (!r.ok) return;
        const t = await r.text();
        const a = t.indexOf('{', t.indexOf('ADOS_EVENTS'));
        const j = JSON.parse(t.slice(a, t.lastIndexOf('}') + 1));
        if (j && Array.isArray(j.eventos) && (+j.versao || 0) >= (+Events.data.versao || 0)) {
          Events.data = j;
          if (ui.page === 'inf' && !ui.inf) render();
        }
      } catch (e) { /* sem internet ou arquivo com erro: fica a cópia local */ }
    },
  };
  function eventCards() {
    const evs = Events.active();
    if (!evs.length) return '';
    const fmtD = (d) => d.slice(8, 10) + '/' + d.slice(5, 7);
    return evs.map((e) => `
      <section class="card event">
        <p class="eyebrow">Evento · até ${fmtD(e.fim)}</p>
        <h2>${esc(e.nome)}</h2>
        ${e.desc ? `<p class="muted">${esc(e.desc)}</p>` : ''}
        <p class="small">${e.modo === 'sobrevive' ? 'Sobrevive ao Som' : 'Infinito'} · ${INF_LEVELS[e.nivel].name} · <b>XP ×${String(e.xp).replace('.', ',')}</b>${e.generos.length ? ' · ' + e.generos.map(esc).join(', ') : ''}</p>
        <button class="btn primary big" data-action="event-start" data-id="${esc(e.id)}">Jogar o evento</button>
      </section>`).join('');
  }
  function saveInfCfg() { store.set('ados.inf', infCfg); }
  function vsPair() { const ks = Object.keys(GENRES); const a = GENRES[infCfg['vs-a']] ? infCfg['vs-a'] : ks[1] || ks[0]; const b = GENRES[infCfg['vs-b']] ? infCfg['vs-b'] : ks[5] || ks[0]; return [a, b]; }
  const infTracks = {}; // artista -> músicas
  let infTimer = null;
  let survTimer = null;
  // Sobrevive ao Som: 3 vidas, tempo para responder diminui a cada 3 acertos, +1 vida a cada 10 (até 5)
  const SURV = { lives: 3, maxLives: 5, start: 20, min: 8, lifeEvery: 10 };
  function survLimit(hits) { return Math.max(SURV.min, SURV.start - Math.floor(hits / 3)); }
  function survStop() { if (survTimer) { clearInterval(survTimer); survTimer = null; } }
  function survArm() {
    const st = ui.inf;
    if (!st || !st.surv || st.status !== 'play' || st.surv.ends) return;
    st.surv.limit = survLimit(st.hits);
    st.surv.ends = Date.now() + st.surv.limit * 1000;
    survStop();
    survTimer = setInterval(() => {
      if (ui.inf !== st || st.status !== 'play') return survStop();
      const left = Math.max(0, st.surv.ends - Date.now());
      const bar = document.getElementById('surv-bar');
      if (bar) { bar.style.width = (left / (st.surv.limit * 1000)) * 100 + '%'; bar.classList.toggle('low', left < 5000); }
      const t = document.getElementById('surv-left');
      if (t) t.textContent = Math.ceil(left / 1000) + 's';
      if (!left) survMiss('Tempo esgotado', 'time');
    }, 100);
  }
  function survMiss(text, kind) {
    const st = ui.inf;
    if (!st || !st.surv || st.status !== 'play') return;
    st.guesses.push({ text, kind, stage: 0 });
    st.surv.lives -= 1;
    infFinish(false);
  }
  const infAudio = new Players.AudioFilePlayer(); // tocador só do modo infinito, separado do jogo da sala

  function infSource() {
    if (ui.inf && ui.inf.daily) return window.ADOS_PREVIEW ? 'demo' : 'deezer'; // desafio do dia: igual para todos
    if (window.ADOS_PREVIEW) return Sources.local.tracks.length && infCfg.source === 'local' ? 'local' : 'demo';
    return infCfg.source === 'local' && Sources.local.tracks.length ? 'local' : 'deezer';
  }
  function infGenres() { return infSource() === 'local' ? Sources.local.genres() : Object.keys(GENRES); }
  function infArtists() {
    const src = infSource();
    const ev = ui.inf && ui.inf.event;
    if (ev && src !== 'local') {
      if (ev.artistas.length) return ev.artistas.slice();
      const lv0 = INF_LEVELS[infLevel()];
      return [].concat(...(ev.generos.length ? ev.generos : Object.keys(GENRES)).map((g) => (GENRES[g] || []).slice(0, lv0.famous || 99)));
    }
    const gs = infCfg.genres.filter((g) => infGenres().includes(g));
    if (src === 'local') return gs.length ? [].concat(...gs.map((g) => Sources.local.artists(g))) : Sources.local.artists('');
    const lv = INF_LEVELS[infLevel()];
    return [].concat(...(gs.length ? gs : Object.keys(GENRES)).map((g) => (GENRES[g] || []).slice(0, lv.famous || 99))); // a lista de cada gênero começa pelos mais conhecidos
  }
  // Faixa da lista de populares que vale para a dificuldade escolhida
  function infBand(ts) {
    if (infSource() === 'local' || infSource() === 'demo') return ts;
    const lv = INF_LEVELS[infLevel()];
    let band = ts.slice(lv.from, lv.to);
    if (!band.length && lv.from) band = ts.slice(Math.floor(ts.length / 2)); // artista com poucas músicas: usa a metade de baixo
    return band.length ? band : ts;
  }
  async function infArtistTracks(a) {
    if (!infTracks[a]) {
      const src = infSource();
      let ts = (await Sources[src].getTracks({ artist: a }, settings.ytKey)).filter((t) => t.url);
      if (src === 'deezer') ts = ts.filter((t) => norm(t.artist) === norm(a) || norm(t.artist).includes(norm(a).split(' ')[0])); // em ordem de popularidade
      infTracks[a] = ts;
    }
    return infTracks[a];
  }
  // Sorteia a próxima música que ainda não saiu
  async function infPickSong() {
    const st = ui.inf;
    if (st.daily) {
      const all = [...new Set([].concat(...Object.values(GENRES)))];
      for (let tries = 0; tries < 10; tries++) {
        const a = all[Math.floor(st.daily.rng() * all.length)];
        const pick = st.daily.rng();
        try {
          const ts = (await infArtistTracks(a)).slice(0, 10).filter((t) => !st.played.includes(t.key));
          if (ts.length) return ts[Math.floor(pick * ts.length)];
        } catch (e) { /* tenta outro */ }
      }
      throw new Error(`Não consegui montar o desafio ${st.daily.week ? 'da semana' : 'de hoje'}. Confira a internet.`);
    }
    if (st.decade) return infPickDecade(st);
    if (st.feat) return infPickFeat(st);
    const vg = st.versus ? (st.played.length % 2 ? st.versus.b : st.versus.a) : '';
    const lvv = INF_LEVELS[infLevel()];
    const pool = shuffle(vg ? (GENRES[vg] || []).slice(0, lvv.famous || 99) : infArtists().slice());
    for (const a of pool.slice(0, 8)) {
      try {
        const ts = infBand(await infArtistTracks(a)).filter((t) => !st.played.includes(t.key));
        if (ts.length) { const pick = shuffle(ts.slice())[0]; return vg ? Object.assign({}, pick, { vg }) : pick; }
      } catch (e) { /* tenta outro artista */ }
    }
    throw new Error(window.ADOS_PREVIEW && infSource() !== 'demo' ? 'A prévia não acessa a internet.' : 'Não consegui pegar músicas desses gêneros. Confira a internet.');
  }
  // Nostalgia: um lançamento do artista naquela década, com a faixa mais tocada dele
  const DECADES = ['1970', '1980', '1990', '2000', '2010', '2020'];
  const albumsCache = {};
  async function infPickDecade(st) {
    const y0 = +st.decade;
    const pool = shuffle([...new Set(infArtists())]);
    for (const a of pool.slice(0, 14)) {
      try {
        if (!albumsCache[a]) albumsCache[a] = await Sources.deezer.artistAlbums(a);
        const als = shuffle(albumsCache[a].filter((al) => +al.year >= y0 && +al.year < y0 + 10));
        for (const al of als.slice(0, 2)) {
          const t = await Sources.deezer.albumTopTrack(al.dzId, al.dzArtist, al.title);
          if (t && t.url && !st.played.includes(t.key)) return Object.assign({}, t, { artist: al.artist, cover: al.cover, coverBig: al.cover, year: al.year });
        }
      } catch (e) { /* tenta outro artista */ }
    }
    throw new Error(`Não achei músicas dos anos ${st.decade.slice(2)} desses gêneros. Tente outros gêneros ou outra década.`);
  }
  // Feat: faixa com participação; quem joga tem que dizer quem participa
  async function infPickFeat(st) {
    const pool = shuffle([...new Set(infArtists())]);
    for (const a of pool.slice(0, 12)) {
      try {
        const ts = infBand(await infArtistTracks(a)).filter((t) => t.feats && t.feats.length && !st.played.includes(t.key));
        if (ts.length) return shuffle(ts.slice())[0];
      } catch (e) { /* tenta outro artista */ }
    }
    throw new Error('Não achei músicas com participação desses gêneros. Tente outros gêneros.');
  }

  // Busca mais artistas em segundo plano para a lista de sugestões ficar variada
  function infWarmup(n) {
    shuffle(infArtists().slice()).slice(0, n).forEach((a) => { infArtistTracks(a).then(() => { if (ui.page === 'inf') updateInfList(); }, () => {}); });
  }
  function infSuggestions() {
    const seen = new Set();
    const out = [];
    Object.values(infTracks).forEach((ts) => ts.forEach((t) => {
      const k = norm(t.title) + '|' + norm(t.artist);
      if (!seen.has(k)) { seen.add(k); out.push(`${t.title} — ${t.artist}`); }
    }));
    return out.sort((a, b) => a.localeCompare(b));
  }
  function updateInfList() { /* as sugestões agora aparecem só enquanto digita (Suggest) */ }

  // ---------- Sugestões enquanto digita: só aparecem depois de 2 letras, filtradas, no máximo 8 ----------
  const Suggest = {
    box: null, input: null, items: [], active: -1,
    source(kind) {
      if (kind === 'inf') return infSuggestions();
      if (kind === 'artist') return game.source === 'local' ? Sources.local.artists() : [];
      if (kind === 'guess') return ui.tracks && ui.tracksTurn === game.turn && game.mode !== 'artist' ? [...new Set(ui.tracks.map((t) => t.title))] : [];
      return [];
    },
    update(input) {
      const q = cleanName(input.value || '');
      Suggest.input = input;
      if (q.length < 2) return Suggest.close();
      const words = q.split(' ');
      const list = Suggest.source(input.dataset.sugg)
        .map((x) => ({ x, n: cleanName(x.replace(/ — .*$/, '')) + ' ' + cleanName(x) }))
        .filter((o) => words.every((w) => o.n.includes(w)))
        .sort((a, b) => (a.n.startsWith(q) ? 0 : 1) - (b.n.startsWith(q) ? 0 : 1) || a.x.localeCompare(b.x))
        .slice(0, 8).map((o) => o.x);
      if (!list.length) return Suggest.close();
      Suggest.items = list; Suggest.active = -1;
      if (!Suggest.box) { Suggest.box = document.createElement('ul'); Suggest.box.className = 'sugg'; Suggest.box.setAttribute('role', 'listbox'); }
      const wrap = input.parentElement;
      if (Suggest.box.parentElement !== wrap) wrap.appendChild(Suggest.box);
      Suggest.paint();
    },
    paint() {
      Suggest.box.innerHTML = Suggest.items.map((x, i) => {
        const [t, a] = x.split(' — ');
        return `<li role="option" data-sugg-i="${i}" class="${i === Suggest.active ? 'on' : ''}"><b>${esc(t)}</b>${a ? `<span>${esc(a)}</span>` : ''}</li>`;
      }).join('');
    },
    pick(i) {
      const v = Suggest.items[i];
      if (v == null || !Suggest.input) return;
      Suggest.input.value = v;
      Suggest.input.dispatchEvent(new Event('input', { bubbles: true }));
      Suggest.close();
      Suggest.input.focus();
    },
    move(d) {
      if (!Suggest.box || !Suggest.box.parentElement) return false;
      Suggest.active = (Suggest.active + d + Suggest.items.length) % Suggest.items.length;
      Suggest.paint();
      return true;
    },
    open() { return !!(Suggest.box && Suggest.box.parentElement && Suggest.items.length); },
    close() { if (Suggest.box) Suggest.box.remove(); Suggest.items = []; Suggest.active = -1; },
  };

  // Compara chute com a resposta, aceitando erro pequeno de digitação
  function cleanName(t) {
    return norm(t).replace(/\s*[([].*?[)\]]/g, '').replace(/\s+-\s+.*$/, '').replace(/\b(feat|ft)\b\.?.*$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function lev(a, b) {
    const d = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = d[0]; d[0] = i;
      for (let j = 1; j <= b.length; j++) { const tmp = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = tmp; }
    }
    return d[b.length];
  }
  function sameName(a, b) {
    a = cleanName(a); b = cleanName(b);
    if (!a || !b) return false;
    if (a === b || a.replace(/ /g, '') === b.replace(/ /g, '')) return true;
    return lev(a, b) <= Math.max(1, Math.floor(Math.max(a.length, b.length) * 0.18));
  }
  function artistMatch(guess, artist) {
    if (sameName(guess, artist)) return true;
    return artist.split(/\s*(?:&|,| e | x | feat\.? )\s*/i).some((part) => part.trim().length > 2 && sameName(guess, part));
  }

  function infStart(daily, surv, opts) {
    opts = opts || {};
    infLog();
    survStop();
    ui.inf = { status: 'loading', song: null, next: null, stage: 0, guesses: [], artistShown: false, score: 0, streak: 0, songs: 0, hits: 0, played: [], bestRun: 0 };
    if (surv) ui.inf.surv = { lives: SURV.lives, limit: SURV.start, ends: 0, log: [], over: false };
    if (opts.event) { ui.inf.event = opts.event; ui.inf.level = opts.event.nivel; }
    if (opts.decade) ui.inf.decade = opts.decade;
    if (opts.feat) ui.inf.feat = true;
    if (opts.versus) ui.inf.versus = { a: opts.versus[0], b: opts.versus[1], n: VERSUS_N, tally: { [opts.versus[0]]: [0, 0], [opts.versus[1]]: [0, 0] }, done: false };
    if (daily) {
      const week = daily === 'week';
      const key = week ? weekKey() : dayKey();
      ui.inf.daily = { day: key, log: [], rng: seeded((week ? 'semana:' : '') + key), n: week ? WEEKLY_N : DAILY_N, week };
    } else if (!opts.event) ui.inf.level = infSource() !== 'local' ? infLevel() : 'medio';
    ui.infGuess = ''; ui.error = '';
    if (!daily) infWarmup(4);
    infNext();
  }
  // Guarda a sessão do infinito no histórico quando ela acaba
  function infLog() {
    const st = ui.inf;
    if (!st || st.logged || !st.songs || st.daily) return;
    st.logged = true;
    if (st.surv) {
      const p = myProfile();
      if (p) { p.stats.survGames = (p.stats.survGames || 0) + 1; p.stats.survBest = Math.max(p.stats.survBest || 0, st.hits); saveProfiles(); }
      return addHistory({ kind: 'surv', score: st.score, hits: st.hits, songs: st.songs, rounds: st.surv.log.slice(0, 60), user: settings.myUser || '' });
    }
    addHistory({ kind: 'inf', score: st.score, hits: st.hits, songs: st.songs, run: st.bestRun || 0, user: settings.myUser || '' });
  }

  // ---------- Desafio do dia: as mesmas 5 músicas para todo mundo no mesmo dia ----------
  const DAILY_N = 5;
  const WEEKLY_N = 10;
  const VERSUS_N = 10;
  // Semana ISO (segunda a domingo): 2026-S49
  function weekKey(d) {
    d = d ? new Date(d) : new Date();
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + '-S' + String(Math.ceil(((t - y0) / 864e5 + 1) / 7)).padStart(2, '0');
  }
  function weeklyDone() { const d = store.get('ados.weekly', null); return d && d.day === weekKey() ? d : null; }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function seeded(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    let a = h >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function dailyDone() { const d = store.get('ados.daily', null); return d && d.day === dayKey() ? d : null; }
  function finishDaily(st) {
    const week = !!st.daily.week;
    const hits = st.daily.log.filter((x) => x.ok).length;
    const res = { day: st.daily.day, score: st.score, hits, log: st.daily.log };
    const before = week ? weeklyDone() : dailyDone();
    if (!before || before.score < res.score) store.set(week ? 'ados.weekly' : 'ados.daily', res);
    if (!before) {
      const p = myProfile();
      award(p, (s, xp) => { if (week) s.weeklies = (s.weeklies || 0) + 1; else s.dailies = (s.dailies || 0) + 1; xp(week ? XP.weeklyDone : XP.dailyDone); });
      if (p) saveProfiles();
      addHistory({ kind: week ? 'weekly' : 'daily', score: st.score, hits, n: st.daily.n, user: settings.myUser || '' });
    }
    st.daily.finished = true;
  }

  // ---------- Histórico e recordes (ficam neste aparelho) ----------
  function history() { return store.get('ados.history', []); }
  function addHistory(e) {
    const h = history();
    h.unshift(Object.assign({ at: Date.now() }, e));
    store.set('ados.history', h.slice(0, 60));
  }
  function records() {
    const ps = allProfiles();
    const best = (f) => ps.reduce((b, p) => ((p.stats[f] || 0) > (b ? b.stats[f] || 0 : 0) ? p : b), null);
    const out = [];
    const add = (label, p, f, unit) => { if (p && p.stats[f]) out.push([label, `${p.stats[f]}${unit}`, '@' + p.id]); };
    add('Maior sequência nas partidas', best('bestStreak'), 'bestStreak', ' seguidas');
    add('Maior sequência no infinito', best('infBest'), 'infBest', ' seguidas');
    add('Mais músicas no Sobrevive ao Som', best('survBest'), 'survBest', ' músicas');
    add('Mais acertos com 1 segundo', best('oneSec'), 'oneSec', '');
    add('Mais vitórias', best('wins'), 'wins', '');
    const h = history();
    const g = h.filter((x) => x.kind === 'game').map((x) => ({ x, top: x.players.slice().sort((a, b) => b.score - a.score)[0] })).filter((y) => y.top).sort((a, b) => b.top.score - a.top.score)[0];
    if (g && g.top.score) out.push(['Maior placar numa partida', `${g.top.score} pontos`, g.top.name]);
    const inf = h.filter((x) => x.kind === 'inf').sort((a, b) => b.score - a.score)[0];
    if (inf && inf.score) out.push(['Melhor sessão no infinito', `${inf.score} pontos`, `${inf.hits} de ${inf.songs} músicas`]);
    const dl = h.filter((x) => x.kind === 'daily').sort((a, b) => b.score - a.score)[0];
    if (dl) out.push(['Melhor desafio do dia', `${dl.score} pontos`, `${dl.hits} de ${DAILY_N}`]);
    const wk = h.filter((x) => x.kind === 'weekly').sort((a, b) => b.score - a.score)[0];
    if (wk) out.push(['Melhor desafio da semana', `${wk.score} pontos`, `${wk.hits} de ${WEEKLY_N}`]);
    return out;
  }
  function historyLine(x) {
    const when = new Date(x.at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    if (x.kind === 'game') {
      const ps = x.players.slice().sort((a, b) => b.score - a.score);
      return [when, `Partida · ${esc((MODES[x.mode] || {}).name || x.mode)}`, ps.map((p) => `${esc(p.name)} ${p.score}`).join(' · '), x.winner ? `Venceu: ${esc(x.winner)}` : ''];
    }
    if (x.kind === 'battle') return [when, 'Batalha de capas', `${x.size} capas`, `Campeão: ${esc(x.champ)}`];
    if (x.kind === 'daily') return [when, 'Desafio do dia', `${x.hits} de ${DAILY_N} músicas`, `${x.score} pontos`];
    if (x.kind === 'weekly') return [when, 'Desafio da semana', `${x.hits} de ${WEEKLY_N} músicas`, `${x.score} pontos`];
    if (x.kind === 'versus') return [when, `${esc(x.a)} × ${esc(x.b)}`, `${x.ha}/${x.pa} contra ${x.hb}/${x.pb}`, `${x.score} pontos`];
    if (x.kind === 'surv') return [when, 'Sobrevive ao Som', `${x.hits} música${x.hits === 1 ? '' : 's'}`, `${x.score} pontos`];
    return [when, 'Infinito', `${x.hits} de ${x.songs} músicas`, `${x.score} pontos`];
  }
  function renderHistory() {
    const rec = records();
    const h = history().slice(0, 12);
    if (!rec.length && !h.length) return '';
    return `
      <section class="card">
        <h2>Recordes</h2>
        ${rec.length ? `<div class="records">${rec.map(([l, v, w]) => `<div class="record"><small>${l}</small><b>${v}</b><span>${esc(w)}</span></div>`).join('')}</div>` : '<p class="muted small">Jogue uma partida para aparecer aqui.</p>'}
        <h2>Últimas partidas</h2>
        ${h.length ? `<ul class="hist">${h.map((x) => { const [d, k, a, b] = historyLine(x); return `<li><span class="muted">${d}</span><b>${k}</b><span>${a}</span><span class="muted">${b}</span>${x.rounds && x.rounds.length ? `<details class="hist-replay"><summary>Ver replay (${x.rounds.length} música${x.rounds.length === 1 ? '' : 's'})</summary>${replayList(x.rounds)}</details>` : ''}</li>`; }).join('')}</ul>` : '<p class="muted small">Nada ainda.</p>'}
        <p class="muted small">O histórico fica salvo neste aparelho.</p>
      </section>`;
  }
  async function infNext() {
    const st = ui.inf;
    if (st.daily && st.daily.finished) return;
    if (st.versus && st.versus.done) return;
    infStop();
    survStop();
    if (st.surv && st.surv.over) return;
    survStop();
    st.status = 'loading'; st.stage = 0; st.guesses = []; st.artistShown = false; st.result = null;
    if (st.surv) st.surv.ends = 0;
    ui.infGuess = '';
    render();
    try {
      const song = st.next || await infPickSong();
      st.next = null;
      if (ui.inf !== st) return;
      st.song = song;
      st.played.push(song.key);
      st.status = 'play';
      render();
      const f = document.getElementById('inf-guess'); if (f) f.focus();
      if (!st.daily && !st.versus && !st.decade) infPickSong().then((n) => { if (ui.inf === st && !st.next && !st.played.includes(n.key)) st.next = n; }, () => {});
      infPlay(!!st.surv);
    } catch (e) {
      st.status = 'error'; ui.error = e.message || String(e); render();
    }
  }

  // Toca o trecho liberado (ou a prévia toda depois da resposta)
  async function infPlay(full) {
    const st = ui.inf;
    if (!st || !st.song) return;
    infStop();
    const limit = full ? Infinity : STAGES[st.stage];
    try {
      if (infAudio.el.src !== st.song.url) await infAudio.load(st.song);
      infAudio.seek(0);
      await infAudio.play();
    } catch (e) { ui.error = 'Toque em "Tocar" para ouvir (o navegador bloqueou o som automático).'; st.playing = false; return render(); }
    ui.error = '';
    st.playing = true;
    if (st.surv && st.status === 'play') survArm();
    infTimer = setInterval(() => {
      const t = infAudio.time();
      const head = document.getElementById('snip-play');
      if (head) head.style.width = Math.min(100, (t / (full ? infAudio.duration() : STAGES[STAGES.length - 1])) * 100) + '%';
      if (t >= limit || !infAudio.isPlaying()) infStop();
    }, 40);
    updateInfButtons();
  }
  function infStop() {
    if (infTimer) { clearInterval(infTimer); infTimer = null; }
    if (infAudio.isPlaying()) infAudio.pause();
    if (ui.inf) ui.inf.playing = false;
    updateInfButtons();
  }
  function playLabel(st) {
    if (st.playing) return `${icon('stop')} Parar`;
    if (st.status === 'reveal') return `${icon('play')} Ouvir a prévia`;
    if (st.surv) return `${icon('play')} ${st.surv.ends ? 'Tocar de novo' : 'Tocar'}`;
    return `${icon('play')} Tocar ${STAGES[st.stage]}s`;
  }
  function updateInfButtons() {
    const b = document.getElementById('inf-play');
    if (!b || !ui.inf) return;
    const st = ui.inf;
    b.innerHTML = playLabel(st);
  }

  function infGuess() {
    const st = ui.inf;
    if (!st || st.status !== 'play') return;
    const text = (ui.infGuess || '').trim();
    if (!text) return;
    const [tPart, aPart] = text.split(/\s+—\s+/);
    const song = st.song;
    ui.infGuess = '';
    if (st.feat) {
      if ((song.feats || []).some((f) => artistMatch(tPart, f) || artistMatch(text, f))) return infFinish(true);
      st.guesses.push({ text, kind: 'wrong', stage: st.stage });
      return infAdvance();
    }
    if (sameName(tPart, song.title) && (!aPart || artistMatch(aPart, song.artist) || sameName(tPart, text))) return infFinish(true);
    if (!aPart && artistMatch(text, song.artist)) {
      if (!st.artistShown) {
        st.artistShown = true;
        st.guesses.push({ text, kind: 'artist', stage: st.stage });
        award(myProfile(), (s, xp) => xp(XP.infArtist)); saveProfiles();
      }
      return render();
    }
    if (st.surv) { if (aPart && artistMatch(aPart, song.artist)) st.artistShown = true; return survMiss(text, 'wrong'); }
    if (aPart && artistMatch(aPart, song.artist) && !st.artistShown) { st.artistShown = true; st.guesses.push({ text, kind: 'wrong-artist', stage: st.stage }); }
    else st.guesses.push({ text, kind: 'wrong', stage: st.stage });
    infAdvance();
  }
  function infSkip() {
    const st = ui.inf;
    if (!st || st.status !== 'play') return;
    if (st.surv) return survMiss('Pulou', 'skip');
    st.guesses.push({ text: 'Pulou', kind: 'skip', stage: st.stage });
    infAdvance();
  }
  function infAdvance() {
    const st = ui.inf;
    if (st.stage >= STAGES.length - 1) return infFinish(false);
    st.stage += 1;
    render();
    infPlay();
    const f = document.getElementById('inf-guess'); if (f) f.focus();
  }
  function infFinish(ok) {
    const st = ui.inf;
    infStop();
    const left = st.surv ? Math.max(0, st.surv.ends ? st.surv.ends - Date.now() : st.surv.limit * 1000) : 0;
    survStop();
    st.songs += 1;
    const stage = st.stage;
    const p = myProfile();
    const typed = st.guesses.some((g) => g.kind !== 'skip');
    const fresh = !ok || freshHit(p, st.song && st.song.key);
    if (ok) {
      st.hits += 1; st.streak += 1;
      const pts = st.surv ? 1 + Math.floor((left / (st.surv.limit * 1000)) * 4) : STAGES.length - stage; // na sobrevivência: mais rápido, mais pontos (1 a 5)
      st.score += pts;
      const bonus = Math.min(XP.streakMax, XP.streak * (st.streak - 1));
      const mult = st.daily ? 1 : INF_LEVELS[st.level || 'medio'].xp * (st.event ? st.event.xp : 1);
      st.result = { ok, pts, xp: XP.infPlay + (fresh ? Math.round(((st.surv ? XP.surv : XP.inf[stage]) + bonus) * mult) : 0), repeat: !fresh, secs: st.surv ? Math.round((st.surv.limit * 1000 - left) / 100) / 10 : 0 };
    } else {
      st.streak = 0;
      st.result = { ok, pts: 0, xp: typed ? XP.infPlay : 0 }; // só pular até o fim não dá XP
    }
    if (st.daily) st.daily.log.push({ ok, stage, title: st.song.title });
    award(p, (s, xp) => {
      countGenre(s, st.song && st.song.artist, ok, st.song && st.song.genre);
      s.infPlays += 1; s.plays += 1;
      if (ok || typed) xp(XP.infPlay);
      if (ok) {
        s.infHits += 1; s.hits += 1;
        s.infStreak += 1; s.infBest = Math.max(s.infBest, s.infStreak);
        if (stage === 0 && !st.surv) s.oneSec += 1;
        xp(st.result.xp - XP.infPlay);
      } else s.infStreak = 0;
    });
    if (p) { st.best = p.stats.infBest; saveProfiles(); }
    st.best = Math.max(st.best || 0, st.streak);
    st.bestRun = Math.max(st.bestRun || 0, st.streak);
    if (st.daily && st.daily.log.length >= st.daily.n) finishDaily(st);
    if (st.versus && st.song.vg && st.versus.tally[st.song.vg]) {
      const t = st.versus.tally[st.song.vg]; t[1] += 1; if (ok) t[0] += 1;
      if (st.songs >= st.versus.n) {
        st.versus.done = true;
        const [a, b] = [st.versus.tally[st.versus.a], st.versus.tally[st.versus.b]];
        addHistory({ kind: 'versus', a: st.versus.a, b: st.versus.b, ha: a[0], pa: a[1], hb: b[0], pb: b[1], score: st.score, user: settings.myUser || '' });
        st.logged = true;
      }
    }
    if (st.surv) {
      const last = st.guesses[st.guesses.length - 1];
      st.surv.log.push({ title: st.song.title, artist: st.song.artist, cover: st.song.cover || '', ok, how: ok ? `${String(st.result.secs).replace('.', ',')}s` : last ? last.text : '' });
      if (ok && st.hits % SURV.lifeEvery === 0 && st.surv.lives < SURV.maxLives) { st.surv.lives += 1; st.result.life = true; }
      if (st.surv.lives <= 0) { st.surv.over = true; infLog(); }
    }
    st.status = 'reveal';
    render();
    infPlay(true);
  }

  function renderInf() {
    const st = ui.inf;
    if (!st) return renderInfSetup();
    const me = myProfile();
    const song = st.song;
    const head = st.surv ? `
      <div class="inf-top">
        <div><small>Vidas</small><b class="lives" aria-label="${st.surv.lives} vidas">${'♥'.repeat(Math.max(0, st.surv.lives))}<span>${'♥'.repeat(Math.max(0, SURV.lives - st.surv.lives))}</span></b></div>
        <div><small>Sobreviveu</small><b>${st.hits}</b></div>
        <div><small>Pontos</small><b>${st.score}</b></div>
        <div><small>Recorde</small><b>${Math.max(st.hits, me ? me.stats.survBest || 0 : 0)}</b></div>
        <div><small>Nível</small><b>${INF_LEVELS[st.level || 'medio'].name}</b></div>
      </div>` : `
      <div class="inf-top">
        <div><small>Pontos</small><b>${st.score}</b></div>
        <div><small>Sequência</small><b>${st.streak}</b></div>
        <div><small>${st.daily ? 'Desafio' : st.versus ? 'Duelo de gêneros' : 'Músicas'}</small><b>${st.hits}/${st.daily ? st.daily.n : st.versus ? st.versus.n : st.songs}</b></div>
        <div><small>Recorde</small><b>${Math.max(st.best || 0, me ? me.stats.infBest : 0)}</b></div>
        <div><small>${st.event ? 'Evento' : st.decade ? 'Nostalgia' : st.feat ? 'Feat' : 'Nível'}</small><b>${st.daily ? (st.daily.week ? 'Semana' : 'Dia') : st.event ? esc(st.event.nome) : st.decade ? 'Anos ' + esc(st.decade.slice(2)) : INF_LEVELS[st.level || 'medio'].name}</b></div>
      </div>
      ${st.versus ? versusBar(st) : ''}`;
    if (st.status === 'loading' || st.status === 'error') {
      return `${kindSwitch()}<section class="card inf">${head}${st.status === 'loading' ? '<p class="muted center">Sorteando a próxima música…</p>' : `<p class="error">${esc(ui.error)}</p><div class="inf-actions"><button class="btn primary" data-action="inf-next">Tentar de novo</button><button class="btn ghost" data-action="inf-quit">Voltar</button></div>`}</section>`;
    }
    const max = STAGES[STAGES.length - 1];
    const reveal = st.status === 'reveal';
    const rows = STAGES.map((sec, i) => {
      const g = st.guesses.find((x) => x.stage === i && x.kind !== 'artist');
      const hit = reveal && st.result.ok && i === st.stage;
      const cls = hit ? 'hit' : g ? g.kind : i === st.stage && !reveal ? 'now' : '';
      const label = hit ? `${icon('check')} ${esc(song.title)}` : esc(g ? g.text : '');
      return `<li class="${cls}"><span class="inf-sec">${sec}s</span><span>${label}</span></li>`;
    }).join('');
    const extra = '';
    if (st.surv) return renderSurv(st, head, song, reveal, me);
    return `
      ${kindSwitch()}
      <section class="card inf">
        ${head}
        <div class="snip" aria-hidden="true">
          <div class="snip-open" style="width:${reveal ? 100 : (STAGES[st.stage] / max) * 100}%"></div>
          <div class="snip-play" id="snip-play"></div>
          ${STAGES.slice(0, -1).map((sec) => `<i style="left:${(sec / max) * 100}%"></i>`).join('')}
        </div>
        <div class="inf-hint">
          ${reveal ? `
            <div class="inf-reveal">
              ${song.cover || song.coverBig ? framed(song.coverBig || song.cover, 'inf-cover') + '</span>' : ''}
              <div>
                <p class="eyebrow">${st.result.ok ? `Acertou com ${STAGES[st.stage]}s! +${st.result.pts} ponto${st.result.pts > 1 ? 's' : ''}` : 'Não foi dessa vez'}</p>
                <p class="inf-song">${esc(song.title)}</p>
                <p class="muted">${esc(song.artist)}${song.feats && song.feats.length && st.feat ? ' feat. ' + song.feats.map(esc).join(', ') : ''}${song.year ? ' · ' + esc(song.year) : ''}</p>
                ${me ? `<p class="small">@${esc(me.id)} +${st.result.xp} XP${st.result.repeat ? ' (música repetida hoje: sem XP de acerto)' : ''}</p>` : ''}
              </div>
            </div>` : `
            ${st.feat ? `<p class="inf-artist on"><b>${esc(song.title)}</b>, de ${esc(song.artist)}. Quem faz o feat?</p>` : `<p class="inf-artist ${st.artistShown ? 'on' : ''}">Artista: <b>${st.artistShown ? esc(song.artist) : '???'}</b>${st.decade ? ` · anos ${esc(st.decade.slice(2))}` : ''}</p>`}`}
        </div>
        <button class="btn big ${reveal ? '' : 'primary'}" id="inf-play" data-action="inf-play">${st.playing ? `${icon('stop')} Parar` : reveal ? `${icon('play')} Ouvir a prévia` : `${icon('play')} Tocar ${STAGES[st.stage]}s`}</button>
        ${reveal ? (st.daily && st.daily.finished ? `
          <div class="daily-end"><b>Desafio ${st.daily.week ? 'da semana' : 'do dia'} concluído: ${st.daily.log.filter((x) => x.ok).length} de ${st.daily.n}, ${st.score} pontos</b>
            <p class="muted small">${st.daily.week ? 'Segunda-feira tem outro. Dá para jogar de novo para treinar, mas o XP do desafio vale uma vez por semana.' : 'Amanhã tem outro. Você pode jogar de novo hoje para treinar, mas o XP do desafio vale uma vez por dia.'}</p></div>
          <div class="inf-actions"><button class="btn primary big" data-action="inf-quit">Voltar</button></div>` : `
          ${st.versus && st.versus.done ? versusEnd(st) : `<div class="inf-actions"><button class="btn primary big" data-action="inf-next">${st.daily ? `Próxima (${st.daily.log.length + 1} de ${st.daily.n})` : st.versus ? `Próxima (${st.songs + 1} de ${st.versus.n})` : 'Próxima música'}</button></div>`}`) : `
          <div class="inf-guess">
            <input type="text" id="inf-guess" data-field="inf-guess" data-sugg="inf" placeholder="${st.feat ? 'Quem participa da música?' : 'Nome da música (ou do artista)'}" autocomplete="off" value="${esc(ui.infGuess || '')}">
            <button class="btn primary" data-action="inf-guess">Chutar</button>
          </div>
          <div class="inf-actions">
            <button class="btn ghost" data-action="inf-skip">${st.stage < STAGES.length - 1 ? `Pular (+1s)` : 'Desistir'}</button>
          </div>`}
        <ol class="inf-tries">${rows}${extra}</ol>
        ${ui.error && st.status !== 'error' ? `<p class="note">${esc(ui.error)}</p>` : ''}
        <p class="muted small center"><button class="link" data-action="inf-quit">${st.daily ? 'Sair do desafio' : 'Trocar gêneros'}</button></p>
      </section>`;
  }

  function replayList(rounds) {
    if (!rounds || !rounds.length) return '';
    return `<ol class="replay">${rounds.map((r, i) => `
      <li class="${r.ok ? 'ok' : 'no'}">
        ${r.cover ? `<img src="${esc(r.cover)}" alt="" loading="lazy">` : `<span class="rp-n">${i + 1}</span>`}
        <span class="rp-song"><b>${esc(r.title || '?')}</b><small>${esc(r.artist || '')}${r.dj ? ` · DJ ${esc(r.dj)} → ${esc(r.guesser)}` : ''}</small></span>
        <span class="rp-res">${r.ok ? icon('check') : icon('close')}<small>${esc(r.how || '')}</small></span>
      </li>`).join('')}</ol>`;
  }
  function renderSurv(st, head, song, reveal, me) {
    const sv = st.surv;
    const limit = sv.limit || survLimit(st.hits);
    const left = sv.ends ? Math.max(0, sv.ends - Date.now()) : limit * 1000;
    return `
      ${kindSwitch()}
      <section class="card inf surv">
        <p class="eyebrow">Sobrevive ao Som</p>
        ${head}
        ${sv.over && reveal ? `
          <div class="surv-over">
            <h1>Fim! Você sobreviveu a ${st.hits} música${st.hits === 1 ? '' : 's'}</h1>
            <p class="muted">${st.score} pontos.${me && st.hits >= (me.stats.survBest || 0) && st.hits ? ' Novo recorde!' : ''} A última era <b>${esc(song.title)}</b>, de ${esc(song.artist)}.</p>
          </div>
          <div class="inf-actions"><button class="btn primary big" data-action="surv-start">Jogar de novo</button><button class="btn ghost" data-action="inf-quit">Voltar</button></div>
          <h2>Replay</h2>
          ${replayList(sv.log)}` : `
        ${reveal ? '' : `<div class="surv-time" aria-hidden="true"><div id="surv-bar" style="width:${(left / (limit * 1000)) * 100}%"></div></div>
        <p class="clock"><span>Tempo para responder</span><b id="surv-left">${Math.ceil(left / 1000)}s</b></p>`}
        <div class="inf-hint">
          ${reveal ? `
            <div class="inf-reveal">
              ${song.cover || song.coverBig ? framed(song.coverBig || song.cover, 'inf-cover') + '</span>' : ''}
              <div>
                <p class="eyebrow">${st.result.ok ? `Acertou em ${String(st.result.secs).replace('.', ',')}s! +${st.result.pts} ponto${st.result.pts > 1 ? 's' : ''}` : `Perdeu uma vida${st.guesses.length && st.guesses[st.guesses.length - 1].kind === 'time' ? ': o tempo acabou' : ''}`}</p>
                <p class="inf-song">${esc(song.title)}</p>
                <p class="muted">${esc(song.artist)}</p>
                ${st.result.life ? `<p class="small good">+1 vida por ${SURV.lifeEvery} acertos!</p>` : ''}
                ${me ? `<p class="small">@${esc(me.id)} +${st.result.xp} XP${st.result.repeat ? ' (música repetida hoje: sem XP de acerto)' : ''}</p>` : ''}
              </div>
            </div>` : `
            ${st.feat ? `<p class="inf-artist on"><b>${esc(song.title)}</b>, de ${esc(song.artist)}. Quem faz o feat?</p>` : `<p class="inf-artist ${st.artistShown ? 'on' : ''}">Artista: <b>${st.artistShown ? esc(song.artist) : '???'}</b>${st.decade ? ` · anos ${esc(st.decade.slice(2))}` : ''}</p>`}`}
        </div>
        <button class="btn big ${reveal ? '' : 'primary'}" id="inf-play" data-action="inf-play">${playLabel(st)}</button>
        ${reveal ? `<div class="inf-actions"><button class="btn primary big" data-action="inf-next">Próxima música</button></div>` : `
          <div class="inf-guess">
            <input type="text" id="inf-guess" data-field="inf-guess" data-sugg="inf" placeholder="Nome da música (ou do artista, para ver a dica)" autocomplete="off" value="${esc(ui.infGuess || '')}">
            <button class="btn primary" data-action="inf-guess">Chutar</button>
          </div>
          <div class="inf-actions"><button class="btn ghost" data-action="inf-skip">Pular (perde 1 vida)</button></div>
          <p class="muted small center">Uma chance por música. Errou, pulou ou o tempo acabou: perde uma vida. Acertar o artista só mostra a dica.</p>`}`}
        ${ui.error && st.status !== 'error' ? `<p class="note">${esc(ui.error)}</p>` : ''}
        ${sv.over ? '' : `<p class="muted small center"><button class="link" data-action="inf-quit">Parar e voltar</button></p>`}
      </section>`;
  }

  function versusBar(st) {
    const v = st.versus;
    const cell = (g) => { const t = v.tally[g]; return `<div class="vs-side ${st.song && st.song.vg === g && st.status !== 'reveal' ? 'now' : ''}"><small>${esc(g)}</small><b>${t[0]}/${t[1]}</b></div>`; };
    return `<div class="vs-bar">${cell(v.a)}<span>×</span>${cell(v.b)}</div>`;
  }
  function versusEnd(st) {
    const v = st.versus;
    const pct = (g) => { const t = v.tally[g]; return t[1] ? t[0] / t[1] : 0; };
    const win = pct(v.a) === pct(v.b) ? '' : pct(v.a) > pct(v.b) ? v.a : v.b;
    return `<div class="daily-end"><b>${win ? `Você mandou melhor em ${esc(win)}!` : 'Empate entre os gêneros!'}</b>
      <p class="muted small">${esc(v.a)}: ${v.tally[v.a][0]} de ${v.tally[v.a][1]} · ${esc(v.b)}: ${v.tally[v.b][0]} de ${v.tally[v.b][1]} · ${st.score} pontos</p></div>
      <div class="inf-actions"><button class="btn primary big" data-action="versus-start">Jogar de novo</button><button class="btn ghost" data-action="inf-quit">Voltar</button></div>`;
  }

  function renderInfSetup() {
    const gs = infGenres();
    const on = new Set(infCfg.genres.filter((g) => gs.includes(g)));
    return `
      ${kindSwitch()}
      ${eventCards()}
      <section class="card">
        <h1>Modo infinito</h1>
        <p class="muted">Só você, no seu aparelho. Toca <b>1 segundo</b> da música. Não sabe? Pule para 2s, 3s, 4s e 5s. Você tem que acertar o <b>nome da música</b>; se acertar o <b>artista</b>, ele aparece como dica. As músicas não acabam: quanto mais rápido acertar, mais pontos e XP.</p>
        ${myUserField('Jogando como')}
        ${infSource() !== 'local' ? `<h2>Dificuldade</h2>
        <div class="levels">${Object.entries(INF_LEVELS).map(([k, v]) => `<label class="level-opt ${infLevel() === k ? 'on' : ''}"><input type="radio" name="inf-level" value="${k}" ${infLevel() === k ? 'checked' : ''}><b>${v.name}</b><small>${v.desc}</small><em>XP ×${String(v.xp).replace('.', ',')}</em></label>`).join('')}</div>` : ''}
        <h2>Gêneros</h2>
        <div class="chips">${gs.map((g) => `<label class="chip ${on.has(g) ? 'on' : ''}"><input type="checkbox" data-field="inf-genre" value="${esc(g)}" ${on.has(g) ? 'checked' : ''}>${esc(g)}</label>`).join('')}</div>
        <p class="muted small">${on.size ? `${on.size} gênero${on.size > 1 ? 's' : ''} escolhido${on.size > 1 ? 's' : ''}.` : 'Nenhum marcado: mistura todos.'}</p>
        ${Sources.local.tracks.length ? `<label class="field">Músicas vêm do
          <select data-field="inf-source">
            <option value="deezer" ${infCfg.source !== 'local' ? 'selected' : ''}>${window.ADOS_PREVIEW ? 'Demonstração' : 'Deezer'}</option>
            <option value="local" ${infCfg.source === 'local' ? 'selected' : ''}>Pasta de músicas</option>
          </select></label>` : ''}
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        <button class="btn primary big" data-action="inf-start">Começar</button>
      </section>
      <div class="mode-grid">
      <section class="card inf-mode">
        <h2>Sobrevive ao Som</h2>
        <p class="muted">Músicas sem fim e <b>3 vidas</b>. Uma chance por música: errou, pulou ou demorou demais, perde uma vida. O tempo começa em ${SURV.start}s e encurta a cada 3 acertos (até ${SURV.min}s). A cada ${SURV.lifeEvery} acertos você ganha uma vida. Usa os gêneros e a dificuldade de cima.</p>
        ${(() => { const p = myProfile(); return p && p.stats.survBest ? `<p class="small">Seu recorde: <b>${p.stats.survBest} músicas</b>.</p>` : ''; })()}
        <button class="btn big" data-action="surv-start">Jogar Sobrevive ao Som</button>
      </section>
      <section class="card inf-mode">
        <h2>Desafio do dia</h2>
        <p class="muted">As mesmas ${DAILY_N} músicas para todo mundo hoje, de todos os gêneros. Uma tentativa por música. Terminar dá <b>+${XP.dailyDone} XP</b> uma vez por dia.</p>
        ${(() => { const d = dailyDone(); return d ? `<p class="small">Você já fez hoje: <b>${d.hits} de ${DAILY_N}</b>, ${d.score} pontos.</p>` : ''; })()}
        <button class="btn big" data-action="inf-daily">${dailyDone() ? 'Jogar de novo (treino)' : 'Jogar o desafio de hoje'}</button>
      </section>
      <section class="card inf-mode">
        <h2>Desafio da semana</h2>
        <p class="muted">${WEEKLY_N} músicas, as mesmas para todo mundo de segunda a domingo. Uma tentativa por música. Terminar dá <b>+${XP.weeklyDone} XP</b> uma vez por semana.</p>
        ${(() => { const d = weeklyDone(); return d ? `<p class="small">Você já fez esta semana: <b>${d.hits} de ${WEEKLY_N}</b>, ${d.score} pontos.</p>` : ''; })()}
        <button class="btn big" data-action="inf-weekly">${weeklyDone() ? 'Jogar de novo (treino)' : 'Jogar o desafio da semana'}</button>
      </section>
      ${infSource() === 'deezer' ? `<section class="card inf-mode">
        <h2>Nostalgia</h2>
        <p class="muted">Só músicas lançadas na década que você escolher, dos gêneros marcados lá em cima. Na revelação aparece o ano.</p>
        <div class="chips">${DECADES.map((d) => `<button class="chip ${infCfg.decade === d ? 'on' : ''}" data-action="pick-decade" data-d="${d}">Anos ${d.slice(2)}</button>`).join('')}</div>
        <button class="btn big" data-action="decade-start">Jogar Nostalgia (anos ${esc((infCfg.decade || '1990').slice(2))})</button>
      </section>
      <section class="card inf-mode">
        <h2>Quem faz o feat?</h2>
        <p class="muted">Toca uma música com participação. Você vê o nome dela e o artista principal, e tem que dizer quem participa. Mesmos trechos de 1 a 5 segundos do Infinito.</p>
        <button class="btn big" data-action="feat-start">Jogar Quem faz o feat?</button>
      </section>` : ''}
      ${infSource() !== 'local' ? `<section class="card inf-mode">
        <h2>Gênero contra gênero</h2>
        <p class="muted">${VERSUS_N} músicas, alternando entre dois gêneros. No fim, você descobre em qual manda melhor. Usa a dificuldade de cima.</p>
        <div class="two">
          <label class="field">Gênero 1<select data-field="vs-a">${Object.keys(GENRES).map((g) => `<option ${vsPair()[0] === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
          <label class="field">Gênero 2<select data-field="vs-b">${Object.keys(GENRES).map((g) => `<option ${vsPair()[1] === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
        </div>
        <button class="btn big" data-action="versus-start" ${vsPair()[0] === vsPair()[1] ? 'disabled' : ''}>Começar o duelo de gêneros</button>
      </section>` : ''}
      </div>`;
  }

  // ---------- Modos visuais: capa, foto do artista e videoclipe sem som ----------
  const PIX = [5, 8, 12, 18, 28, 44, 70, 0]; // tamanho do pixel em blocos (0 = imagem nítida)
  const imgCache = {};
  function isImageMode() { return game.mode === 'cover' || game.mode === 'artist'; }
  // No modo capa a música toca junto (prévia do Deezer, YouTube etc.); a foto do artista continua sem som
  function coverAudio(c) { c = c || game.current; return game.mode === 'cover' && !!c && !!(c.url || c.videoId || c.path); }
  function isVisualMode() { return isImageMode() || game.mode === 'video'; }

  function drawPixel() {
    const cv = document.getElementById('pix');
    const c = game.current;
    if (!cv || !c || !c.image) return;
    let img = imgCache[c.image];
    if (!img) {
      img = new Image();
      img.onload = () => drawPixel();
      img.onerror = () => { const e = document.getElementById('pix-err'); if (e) e.hidden = false; };
      img.src = c.image;
      imgCache[c.image] = img;
    }
    if (!img.complete || !img.naturalWidth) return;
    const ctx = cv.getContext('2d');
    const W = cv.width;
    const blocks = PIX[Math.min(c.level || 0, PIX.length - 1)];
    ctx.imageSmoothingEnabled = !blocks;
    ctx.clearRect(0, 0, W, W);
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - s) / 2;
    const sy = (img.naturalHeight - s) / 2;
    if (!blocks) { ctx.drawImage(img, sx, sy, s, s, 0, 0, W, W); return; }
    const tmp = drawPixel.tmp || (drawPixel.tmp = document.createElement('canvas'));
    tmp.width = tmp.height = blocks;
    const t = tmp.getContext('2d');
    t.imageSmoothingEnabled = true;
    t.drawImage(img, sx, sy, s, s, 0, 0, blocks, blocks);
    ctx.drawImage(tmp, 0, 0, blocks, blocks, 0, 0, W, W);
  }

  function renderImagePlay(driver) {
    const c = game.current;
    if (driver && coverAudio(c)) ensurePlayState();
    const lv = c.level || 0;
    const ask = game.mode === 'artist' ? 'quem é?' : 'que álbum é esse?';
    return `
      <section class="card play">
        <p class="eyebrow">${MODES[game.mode].name}${driver ? '' : ' · DJ: ' + esc(dj().name)}</p>
        <h1>${isSolo() ? ask[0].toUpperCase() + ask.slice(1) : esc(guesser().name) + ', ' + ask}</h1>
        ${driver && !isSolo() ? `<div class="dj-secret"><small>Só o DJ vê:</small> ${esc(c.title)}</div>` : ''}
        <div class="pix-wrap"><canvas id="pix" width="480" height="480" aria-label="Imagem pixelada"></canvas></div>
        <p id="pix-err" class="error" hidden>Não consegui carregar a imagem.</p>
        <div class="meter"><div class="meter-fill" style="width:${Math.round((lv / (PIX.length - 1)) * 100)}%"></div></div>
        <p class="clock"><span>Nitidez ${lv + 1} de ${PIX.length} · vale ${imagePoints(lv)} ${imagePoints(lv) === 1 ? 'ponto' : 'pontos'}</span><span class="muted">${c.auto && lv < PIX.length - 1 ? (pixHeld(c) ? 'pausado com a música' : 'clareando sozinho') : ''}</span></p>
        ${driver && coverAudio(c) && playState ? `
          <div class="cover-audio">
            <button class="btn small" data-action="toggle-play">${playState.playing ? 'Pausar a música' : (playState.started ? 'Continuar a música' : 'Tocar a música')}</button>
            <span class="muted small"><span id="clock">0:00</span> <span id="state-label">${esc(playState.label || '')}</span></span>
          </div>
          ${playState.error ? `<p class="error">${esc(playState.error)}</p>` : ''}
          ${playState.started ? soundHint() : ''}` : ''}
        ${driver ? `
          <div class="btn-row">
            <button class="btn primary" data-action="pix-more" ${lv >= PIX.length - 1 ? 'disabled' : ''}>Mais nítido</button>
            <button class="btn" data-action="pix-auto">${c.auto ? 'Parar' : 'Clarear sozinho'}</button>
          </div>
          ` : ''}
        ${guessBox()}
        ${canGuess() ? '<button class="btn ghost" data-action="reveal">Desistir e ver a resposta</button>' : ''}
      </section>`;
  }

  // Pontos na capa/foto: quanto menos nítida no acerto, mais pontos (5 bem pixelada, 1 já nítida)
  function imagePoints(level) { return Math.max(1, 5 - Math.floor(((level || 0) * 5) / PIX.length)); }
  // Com a música da capa, a nitidez anda junto: pausou a música (ou ela ainda não começou), a nitidez espera
  function pixHeld(c) {
    return !!(coverAudio(c) && playState && playState.key === c.key && !playState.playing && !playState.ended && !playState.error);
  }
  function imageLoop() {
    const c = game.current;
    if (!c || !c.auto || (c.level || 0) >= PIX.length - 1) return;
    const now = Date.now();
    if (!c.stepAt) c.stepAt = now;
    if (pixHeld(c)) {
      if (!c.heldAt) { c.heldAt = now; render(); }
      return;
    }
    if (c.heldAt) { c.stepAt += now - c.heldAt; c.heldAt = null; render(); }
    if (now - c.stepAt >= 4000) {
      c.level = (c.level || 0) + 1;
      c.stepAt = now;
      saveGame(); render();
    }
  }

  function placeVideo() {
    const slot = document.getElementById('video-slot');
    if (slot && !ui.settingsOpen) {
      const r = slot.getBoundingClientRect();
      $ytHolder.classList.add('big');
      $ytHolder.style.left = (r.left + window.scrollX) + 'px';
      $ytHolder.style.top = (r.top + window.scrollY) + 'px';
      $ytHolder.style.width = r.width + 'px';
      $ytHolder.style.height = r.height + 'px';
    } else if ($ytHolder.classList.contains('big')) {
      $ytHolder.classList.remove('big');
      $ytHolder.removeAttribute('style');
    }
  }
  window.addEventListener('resize', () => placeVideo());
  document.addEventListener('toggle', (e) => { if (e.target && e.target.dataset && e.target.dataset.toggle === 'bracket') ui.showBracket = e.target.open; }, true);

  async function prepareVisual(track) {
    if (game.mode === 'artist') {
      const found = await Sources.deezer.searchArtist(track.title);
      const a = found[0];
      if (!a || !a.pictureXl) throw new Error(`Não achei foto de "${track.title}".`);
      return Object.assign({}, track, { title: a.name, artist: a.name, image: a.pictureXl, cover: a.picture, level: 0, auto: true });
    }
    const image = track.coverBig || track.cover;
    if (!image) throw new Error('Esse álbum não tem capa. Escolha outro.');
    // Música de fundo: a faixa mais tocada do álbum (se não achar, a capa aparece sem som)
    let song = null;
    try { song = track.demoAlbum ? Sources.demo.albumTopTrack(track.demoAlbum) : track.dzId ? await Sources.deezer.albumTopTrack(track.dzId, track.dzArtist, track.title) : null; } catch (e) { song = null; }
    return Object.assign({}, track, { image, level: 0, auto: true, demoAlbum: null }, song && song.url ? { url: song.url, song: song.title } : {});
  }

  // ---------- Ações ----------
  function go(screen) { if (screen === 'end') recordGameEnd(); game.screen = screen; saveGame(); render(); window.scrollTo(0, 0); }

  function validatePlayers() {
    if (autoLobby()) {
      const inRoom = game.players.filter((p) => !vacant(p));
      if (!inRoom.length) return 'Ninguém entrou na sala ainda. Cada um abre o jogo no aparelho e entra na conta.';
      game.players = inRoom;
    }
    if (game.artistMode === 'random' && !genreOnly()) game.players.forEach((p, i) => { if (!p.artist.trim()) rollArtist(i); });
    const ps = game.players.map((p) => ({ ...p, name: p.name.trim(), artist: p.artist.trim() }));
    if (ps.length < 1) return 'Precisa de pelo menos 1 jogador.';
    const noName = ps.findIndex((p) => !p.name);
    if (noName >= 0) return `Falta o nome do jogador ${noName + 1}.`;
    const names = ps.map((p) => norm(p.name));
    if (new Set(names).size !== names.length) return 'Tem dois jogadores com o mesmo nome.';
    const users = game.players.map(effUser).filter(Boolean);
    if (new Set(users).size !== users.length) return 'Dois jogadores estão com o mesmo @usuário. Troque em um deles.';
    const noArtist = ps.find((p) => !p.artist);
    if (noArtist && !genreOnly()) return `${noArtist.name} ainda não tem artista.`;
    if (game.goal === 'duel' && ps.length !== 2) return 'O duelo é só para 2 jogadores. Troque "Quem ganha" ou ajuste a turma.';
    if (game.goal === 'duel' && ![3, 5, 7, 9].includes(game.rounds)) game.rounds = 3;
    if (game.mode === 'video' && !settings.ytKey) return 'O modo videoclipe usa o YouTube. Coloque a chave do YouTube em Ajustes.';
    if (game.mode === 'cover' && game.source === 'local') return 'A pasta de músicas não tem capas. Para o modo capa, use Deezer, YouTube ou Spotify.';
    if (game.source === 'spotify' && !Sources.spotify.connected()) return 'Conecte o Spotify em Ajustes primeiro.';
    if (game.source === 'youtube' && !settings.ytKey) return 'Para usar o YouTube, coloque a chave nas Ajustes ou troque a fonte das músicas.';
    if (game.source === 'local' && !Sources.local.tracks.length) return 'A pasta de músicas está vazia. Veja as Ajustes.';
    ps.forEach((p, i) => { p.user = effUser(game.players[i]); });
    game.players = ps;
    game.players.forEach(linkPlayer);
    saveProfiles();
    return '';
  }

  function artistPool() {
    if (game.source === 'local') return Sources.local.artists(Sources.local.genres().includes(game.genre) ? game.genre : '');
    if (game.genre && GENRES[game.genre]) return GENRES[game.genre];
    return [].concat(...Object.values(GENRES));
  }

  function rollArtist(i) {
    const used = new Set(game.players.filter((_, j) => j !== i).map((p) => norm(p.artist)));
    const options = shuffle(artistPool()).filter((a) => !used.has(norm(a)) && norm(a) !== norm(game.players[i].artist));
    if (options.length) game.players[i].artist = options[0];
    else ui.error = 'Acabaram os artistas desse gênero. Escolha outro gênero.';
  }

  function setCount(n) {
    while (game.players.length < n) game.players.push(blankPlayer('Jogador ' + (game.players.length + 1)));
    game.players.length = n;
    if (game.artistMode === 'random') game.players.forEach((p, i) => { if (!p.artist) rollArtist(i); });
  }

  // Capa, foto e jogo sozinho: o app sorteia, ninguém escolhe numa lista
  function autoPick() { return isSolo() || game.mode === 'cover'; }

  async function loadTracks() {
    const g = guesser();
    if (game.mode === 'cover') {
      // Os álbuns (capa e nome) vêm do Deezer; a música de fundo é a mais tocada do álbum
      const asTrack = (al) => ({ key: 'alb:' + al.id, source: al.source, title: al.title, artist: al.artist, cover: al.cover, coverBig: al.cover, year: al.year, dzId: al.dzId, dzArtist: al.dzArtist, demoAlbum: al.source === 'demo' ? al : null });
      if (game.source === 'demo') return Sources.demo.albums(40, 'album').map(asTrack);
      for (const a of shuffle(artistPool()).slice(0, 6)) {
        try {
          const als = (await Sources.deezer.artistAlbums(a)).filter((al) => al.cover && al.recordType !== 'single');
          if (als.length) return als.map(asTrack);
        } catch (e) { /* tenta outro artista */ }
      }
      throw new Error(window.ADOS_PREVIEW ? 'A prévia não acessa a internet. Use "Músicas de demonstração".' : 'Não achei álbuns nesse gênero. Confira a internet ou escolha outro gênero.');
    }
    if (game.mode === 'artist') {
      const pool = GENRES[game.genre] || [].concat(...Object.values(GENRES));
      return shuffle(pool).map((n) => ({ key: 'art:' + norm(n), source: 'image', title: n, artist: n, cover: '' }));
    }
    const src = game.mode === 'video' ? 'youtube' : game.source;
    const cacheKey = src + '|' + game.mode + '|' + norm(g.artist);
    if (trackCache[cacheKey]) return trackCache[cacheKey];
    const tracks = game.mode === 'video'
      ? await Sources.youtube.getTracks({ artist: g.artist + ' clipe oficial' }, settings.ytKey)
      : await Sources[src].getTracks(g, settings.ytKey);
    if (!tracks.length) throw new Error(`Não achei músicas de "${g.artist}". Confira o nome do artista.`);
    trackCache[cacheKey] = tracks;
    return tracks;
  }

  async function openPick() {
    ui.loading = true; ui.error = ''; render();
    try {
      ui.tracks = await loadTracks();
      ui.tracksTurn = game.turn;
      ui.filter = '';
      ui.loading = false;
      if (autoPick()) {
        const fresh = ui.tracks.filter((t) => !game.played.includes(t.key));
        return chooseTrack(shuffle(fresh.length ? fresh : ui.tracks)[0]);
      }
      go('pick');
    } catch (e) {
      ui.loading = false;
      ui.error = e.message || String(e);
      render();
    }
  }

  function newPlayState() {
    return { playing: false, started: false, holding: false, holdStart: 0, label: 'Pronto', error: '', muted: false, key: game.current && game.current.key };
  }

  function bindPlayer(p) {
    p.onEnded = () => { if (isDriver()) endPlayback('Acabou'); };
    p.onError = (msg) => {
      if (isDriver() && playState) { playState.error = msg; playState.playing = false; render(); }
    };
  }

  function ensurePlayState() {
    if (playState && playState.key === game.current.key) return;
    playState = newPlayState();
    player = playerFor(game.current);
    bindPlayer(player);
    player.load(game.current).catch((e) => { playState.error = e.message || String(e); render(); });
  }

  async function chooseTrack(track) {
    stopAudio();
    if (isImageMode()) {
      ui.error = '';
      try { game.current = await prepareVisual(track); } catch (e) { ui.error = e.message || String(e); return render(); }
      keepSecret(game.current);
      game.playback = null;
      go('play');
      if (coverAudio()) {
        playState = newPlayState();
        player = playerFor(game.current);
        bindPlayer(player);
        try { await player.load(game.current); startPlayback(true); } catch (e) { playState.error = e.message || String(e); render(); }
      }
      return;
    }
    const m = markFor(track.key);
    game.current = Object.assign({}, track, { mutes: m.mutes.slice(), vocal: m.vocal });
    keepSecret(game.current);
    game.playback = null;
    playState = newPlayState();
    player = playerFor(track);
    bindPlayer(player);
    go('play');
    try {
      await player.load(track);
      if (isSolo() && game.current && game.current.key === track.key && !playState.started) startPlayback(true); // sozinho: toca na hora
    } catch (e) {
      playState.error = e.message || String(e);
      render();
    }
  }

  function limitFor() {
    const c = game.current;
    if (game.mode === 'intro') {
      const m = markFor(c.key);
      return m.vocal != null ? m.vocal : settings.introMax;
    }
    if (game.mode === '30s' && c.source !== 'deezer') return 30;
    return null;
  }

  function publish(status) {
    if (!Net.online || !game.current) return;
    game.playback = { key: game.current.key, status, pos: player.time(), at: Net.serverNow(), muted: !!(playState && playState.muted) };
    saveGame();
  }

  async function startPlayback(fromStart) {
    const s = playState;
    s.error = '';
    try {
      if (fromStart) player.seek(0);
      applyDriverMute();
      await player.play();
      s.playing = true;
      s.started = true;
      s.ended = false;
      s.label = 'Tocando';
    } catch (e) {
      s.error = 'O navegador bloqueou o som. Toque em Tocar de novo.';
      s.playing = false;
    }
    publish(s.playing ? 'playing' : 'paused');
    render();
  }

  function pausePlayback(label) {
    player.pause();
    playState.playing = false;
    playState.label = label || 'Pausado';
    publish('paused');
    render();
  }

  function endPlayback(label) {
    player.pause();
    playState.playing = false;
    playState.holding = false;
    playState.ended = true;
    playState.label = label;
    publish('paused');
    if (game.screen === 'play') render();
  }

  function applyDriverMute() {
    const s = playState;
    if (!s || !game.current) return false;
    const muted = s.holding || (game.mode === 'full' && inRanges(player.time(), game.current.mutes));
    player.setMuted(muted || game.mode === 'video');
    if (muted !== s.muted) {
      s.muted = muted;
      if (s.playing) publish('playing');
    }
    return muted;
  }

  // Quem só escuta acompanha o que o DJ está tocando
  function followerSync() {
    if (room() === 'localDevices' && !isHost()) { if (anyPlaying()) stopAudio(); return; } // celular é só controle: o som sai do PC
    const pb = game.playback;
    const c = game.current;
    const canPlay = c && (c.source !== 'spotify' || Sources.spotify.connected());
    const active = (game.screen === 'play' || game.screen === 'battle') && canPlay && pb && pb.key === c.key && (settings.sound || game.mode === 'video');
    if (!active) {
      if (anyPlaying()) stopAudio();
      return;
    }
    const p = playerFor(c);
    if (follow.key !== c.key) {
      if (follow.loading) return;
      follow.loading = true;
      stopAudio();
      bindPlayer(p);
      p.load(c).then(() => { follow.key = c.key; follow.loading = false; }, () => { follow.loading = false; });
      return;
    }
    if (pb.status === 'playing') {
      const target = pb.pos + (Net.serverNow() - pb.at) / 1000;
      if (!p.isPlaying()) {
        p.seek(target);
        p.play().then(() => { if (ui.needUnlock) { ui.needUnlock = false; updateUnlock(); } }, () => { ui.needUnlock = true; updateUnlock(); });
      } else if (Math.abs(p.time() - target) > 1.2) {
        p.seek(target);
      }
    } else {
      if (p.isPlaying()) p.pause();
      if (Math.abs(p.time() - pb.pos) > 0.6) p.seek(pb.pos);
    }
    p.setMuted(!!pb.muted || game.mode === 'video' || (game.mode === 'full' && inRanges(p.time(), c.mutes)));
  }

  function updateUnlock() {
    let b = document.getElementById('unlock');
    if (ui.needUnlock && !b) {
      b = document.createElement('button');
      b.id = 'unlock';
      b.className = 'unlock';
      b.dataset.action = 'unlock';
      b.textContent = 'Toque aqui para ativar o som';
      document.body.appendChild(b);
    } else if (!ui.needUnlock && b) b.remove();
  }

  // Atualiza relógio e barra sem redesenhar a tela
  function updateLive() {
    if (game.screen !== 'play' || ui.settingsOpen || !game.current) return;
    let t;
    let label;
    let dur;
    if (isDriver() && playState) {
      t = player.time();
      const limit = limitFor();
      dur = limit || player.duration() || 30;
    } else {
      const pb = game.playback;
      const p = playerFor(game.current);
      t = follow.key === game.current.key && settings.sound ? p.time() : (pb ? pb.pos + (pb.status === 'playing' ? (Net.serverNow() - pb.at) / 1000 : 0) : 0);
      dur = (settings.sound && p.duration()) || 0;
      label = !pb ? 'Aguardando o DJ dar play…' : pb.status === 'playing' ? (pb.muted ? 'Abafado' : 'Tocando') : 'Pausado';
      const on = !!pb && pb.status === 'playing' && !pb.muted;
      document.querySelectorAll('.wave, .disc').forEach((el) => el.classList.toggle('on', on));
    }
    if (isDriver() && playState) { const on = !!playState.playing && !playState.holding; document.querySelectorAll('.wave, .disc').forEach((el) => el.classList.toggle('on', on)); }
    const fill = document.getElementById('meter-fill');
    const clock = document.getElementById('clock');
    if (fill) fill.style.width = dur ? Math.min(100, (t / dur) * 100) + '%' : '0%';
    if (clock) clock.textContent = fmt(t) + (dur ? ' / ' + fmt(dur) : '');
    if (label != null) { const l = document.getElementById('state-label'); if (l) l.textContent = label; }
  }

  function loop() {
    if (game.screen === 'battle') { battleAudioLoop(); return; }
    if (game.screen === 'play' && isImageMode()) { if (isDriver()) imageLoop(); if (!coverAudio()) return; }
    if (isDriver()) {
      if (game.screen === 'play' && playState && playState.playing) {
        const t = player.time();
        const limit = limitFor();
        if (limit != null && t >= limit) {
          endPlayback(game.mode === 'intro' ? 'Parou antes da voz' : '30 segundos');
          return;
        }
        const muted = applyDriverMute();
        const l = document.getElementById('state-label');
        if (l) l.textContent = muted ? 'Abafado' : 'Tocando';
      } else if (game.screen !== 'play' && anyPlaying()) {
        stopAudio();
      }
    } else if (Net.online) {
      followerSync();
    }
    updateLive();
  }
  setInterval(loop, 150);

  function holdStart() {
    if (!playState || !playState.playing) return;
    playState.holding = true;
    playState.holdStart = player.time();
    applyDriverMute();
    const b = document.querySelector('[data-hold]');
    if (b) b.classList.add('down');
  }

  function holdEnd() {
    if (!playState || !playState.holding) return;
    playState.holding = false;
    const a = playState.holdStart;
    const b = player.time();
    if (b - a >= 0.3) {
      const m = markFor(game.current.key);
      m.mutes = mergeRanges(m.mutes.concat([[Math.max(0, a - 0.2), b + 0.2]]));
      game.current.mutes = m.mutes.slice();
      saveMarks();
    }
    applyDriverMute();
    publish(playState.playing ? 'playing' : 'paused');
    render();
  }

  function mergeRanges(r) {
    const s = r.slice().sort((x, y) => x[0] - y[0]);
    const out = [];
    for (const [a, b] of s) {
      const last = out[out.length - 1];
      if (last && a <= last[1]) last[1] = Math.max(last[1], b);
      else out.push([a, b]);
    }
    return out;
  }

  function nextTurn() {
    stopAudio();
    ui.editArtist = false;
    game.turn += 1;
    if (isSolo() && game.artistMode === 'random' && !genreOnly()) rollArtist(0);
    game.current = null;
    game.playback = null;
    ui.error = '';
    if (duelDecided()) return go('end');
    if (game.turn >= totalTurns()) {
      if (game.players.length > 1 && topTied() && (game.extra || 0) < SUDDEN_MAX) {
        game.extra = (game.extra || 0) + 1; game.sudden = true;
        return go('turn');
      }
      return go('end');
    }
    go('turn');
  }

  const actions = {
    home() {
      ui.settingsOpen = false; ui.avatarId = null; ui.error = '';
      if (ui.page === 'inf') infStop();
      ui.page = 'home'; render(); window.scrollTo(0, 0);
    },
    // Menu lateral e barra de baixo: Início, Adivinhar, Batalha, Infinito, Personagens (e "voltar para a partida")
    nav(el) {
      const to = el.dataset.to;
      if (to === 'home') return actions.home();
      ui.settingsOpen = false; ui.avatarId = null;
      if (to === 'game') { if (ui.page === 'inf') infStop(); ui.page = null; render(); return window.scrollTo(0, 0); }
      actions.kind({ dataset: { kind: to } });
      window.scrollTo(0, 0);
    },
    settings() { ui.settingsOpen = true; render(); window.scrollTo(0, 0); },
    theme() { Theme.toggle(); },
    'close-settings'() { ui.settingsOpen = false; render(); },
    'add-player'() { setCount(game.players.length + 1); saveGame(); render(); },
    remove(el) {
      const p = game.players[+el.dataset.i];
      if (autoLobby() && p && p.user) { game.kicked = game.kicked || {}; game.kicked[p.user] = true; }
      game.players.splice(+el.dataset.i, 1); saveGame(); render();
    },
    'join-room'() {
      if (!Accounts.me) return;
      if (!isHost()) { ui.joinSent = Date.now(); act('join', { again: true }); return; }
      if (game.kicked) delete game.kicked[Accounts.me];
      if (joinRow(DEVICE_ID, Accounts.me)) saveGame();
      render();
    },
    up(el) { const i = +el.dataset.i; [game.players[i - 1], game.players[i]] = [game.players[i], game.players[i - 1]]; saveGame(); render(); },
    down(el) { const i = +el.dataset.i; [game.players[i + 1], game.players[i]] = [game.players[i], game.players[i + 1]]; saveGame(); render(); },
    roll(el) { ui.error = ''; rollArtist(+el.dataset.i); saveGame(); render(); },
    'roll-all'() {
      ui.error = '';
      game.players.forEach((p) => { p.artist = ''; });
      game.players.forEach((_, i) => rollArtist(i));
      saveGame(); render();
    },
    'reload-library'() {
      const p = Net.online ? Sources.local.loadFromServer() : Promise.resolve();
      p.then(() => render(), (e) => { ui.error = e.message; render(); });
    },
    start() {
      const err = validatePlayers();
      ui.error = err;
      if (err) return render();
      game.players.forEach((p) => { p.score = 0; });
      game.turn = 0;
      game.played = [];
      game.history = [];
      game.recorded = false;
      game.rewards = {};
      game.extra = 0; game.sudden = false;
      go('turn');
    },
    'open-pick'() { openPick(); },
    'back-turn'() { ui.error = ''; go('turn'); },
    'back-pick'() { stopAudio(); game.playback = null; if (autoPick()) { ui.error = ''; return openPick(); } go('pick'); },
    'skip-turn'() { nextTurn(); },
    'reroll-guesser'() { ui.error = ''; rollArtist(guesserIndex()); saveGame(); render(); },
    'change-artist'() { ui.editArtist = !ui.editArtist; render(); const i = document.getElementById('new-artist'); if (i) i.focus(); },
    'save-artist'() {
      const v = (document.getElementById('new-artist') || {}).value || '';
      if (v.trim()) { guesser().artist = v.trim(); ui.error = ''; ui.editArtist = false; saveGame(); render(); }
    },
    'end-game'() {
      if (!ui.confirmEnd) { ui.confirmEnd = true; render(); setTimeout(() => { ui.confirmEnd = false; }, 4000); return; }
      ui.confirmEnd = false; stopAudio(); go('end');
    },
    'random-track'() {
      const fresh = ui.tracks.filter((t) => !game.played.includes(t.key));
      chooseTrack(shuffle(fresh.length ? fresh : ui.tracks)[0]);
    },
    choose(el) { const t = ui.tracks.find((x) => x.key === el.dataset.key); if (t) chooseTrack(t); },
    'use-link'() {
      const input = document.querySelector('[data-field="yt-link"]');
      const id = Sources.youtube.parseLink(input && input.value);
      if (!id) { ui.error = 'Não reconheci esse link do YouTube.'; return render(); }
      ui.error = '';
      chooseTrack({ key: 'yt:' + id, source: 'youtube', videoId: id, title: 'Música do link colado', artist: guesser().artist, cover: `https://i.ytimg.com/vi/${id}/mqdefault.jpg` });
    },
    'toggle-play'() {
      const s = playState;
      if (s.playing) return pausePlayback();
      const limit = limitFor();
      const atLimit = limit != null && player.time() >= limit - 0.05;
      startPlayback(!s.started || atLimit);
    },
    restart() { startPlayback(true); },
    'vol-max'() { settings.volume = 100; saveSettings(); Volume.apply(); render(); },
    seek(el) {
      player.seek(player.time() + Number(el.dataset.d));
      setTimeout(() => publish(playState.playing ? 'playing' : 'paused'), 250);
    },
    vocal() {
      const t = Math.max(0.5, player.time() - 0.3); // desconta o tempo de reação
      const m = markFor(game.current.key);
      m.vocal = Math.round(t * 10) / 10;
      game.current.vocal = m.vocal;
      saveMarks();
      endPlayback('Parou antes da voz');
    },
    'clear-vocal'() { markFor(game.current.key).vocal = null; game.current.vocal = null; saveMarks(); render(); },
    'clear-mutes'() { markFor(game.current.key).mutes = []; game.current.mutes = []; saveMarks(); saveGame(); render(); },
    'clear-all-marks'() {
      if (!ui.confirmClear) { ui.confirmClear = true; return render(); }
      ui.confirmClear = false; marks = {}; saveMarks(); render();
    },
    reveal() { if (game.current && !game.current.verdict) game.current.verdict = { ok: false, text: '' }; stopAudio(); game.playback = null; go('result'); },
    guess() { const f = document.getElementById('guess'); if (f) ui.guess = f.value; submitGuess(); },
    'back-play'() { playState = null; go('play'); },
    answer(el) {
      if (!game.current || game.screen !== 'result') return;
      const ok = !!(game.current.verdict && game.current.verdict.ok);
      const g = guesser();
      inGame(() => {
        if (ok && game.current.verdict.tries === 1) award(linkPlayer(g), (s) => { s.firstTry += 1; });
        recordAnswer(g, dj(), ok);
      });
      const cv = game.current.verdict || {};
      if (ok) g.score += cv.pts || 1;
      if (!game.played.includes(game.current.key)) game.played.push(game.current.key);
      game.history.push({ turn: game.turn, dj: dj().name, guesser: g.name, title: game.current.title, artist: game.current.artist || g.artist, cover: game.current.cover || '', ok, tries: ok ? cv.tries || 1 : 0, how: ok ? `${cv.tries || 1}º chute${cv.pts ? ` · +${cv.pts}` : ''}` : 'não acertou' });
      if (game.goal === 'points' && g.score >= game.target) { stopAudio(); game.current = null; return go('end'); }
      nextTurn();
    },
    rematch() { stopAudio(); game.players.forEach((p) => { p.score = 0; }); game.turn = 0; game.recorded = false; game.history = []; game.played = []; game.rewards = {}; game.current = null; game.extra = 0; game.sudden = false; go('turn'); },
    'to-menu'() { stopAudio(); game.players.forEach((p) => { p.score = 0; }); game.turn = 0; game.recorded = false; game.history = []; game.rewards = {}; game.current = null; game.extra = 0; game.sudden = false; ui.page = null; go('setup'); },
    'new-game'() {
      const old = game;
      game = newGame();
      Object.assign(game, { mode: old.mode, rounds: old.rounds, target: old.target, goal: old.goal, source: old.source, artistMode: old.artistMode, genre: old.genre, bcfg: old.bcfg, profiles: old.profiles });
      go('setup');
    },
    'edit-avatar'(el) {
      const pl = game.players[+el.dataset.i];
      if (!pl.name.trim()) { ui.error = 'Escreva o nome antes de montar o personagem.'; return render(); }
      pl.name = pl.name.trim();
      const p = linkPlayer(pl);
      saveProfiles(); saveGame();
      ui.error = ''; ui.avNote = ''; ui.confirmDel = false; ui.avatarId = p.id; render(); window.scrollTo(0, 0);
    },
    'open-char'(el) { if (!getProfile(el.dataset.id)) return; ui.error = ''; ui.avNote = ''; ui.confirmDel = false; ui.avatarId = el.dataset.id; render(); window.scrollTo(0, 0); },
    'char-new'() {
      const v = (ui.newChar || '').trim();
      const want = slugUser((ui.newUser || '').replace(/^@/, ''));
      if (!v) { ui.error = 'Escreva um nome.'; return render(); }
      if (ui.newUser && ui.newUser.replace(/^@/, '').trim() && !want) { ui.error = 'O @usuário só pode ter letras, números e _.'; return render(); }
      if (want && idTaken(want)) { ui.error = `O @${want} já existe. Escolha outro.`; return render(); }
      ui.error = ''; ui.newChar = ''; ui.newUser = '';
      const p = createProfile(v, want || uniqueId(v));
      if (!settings.myUser) { settings.myUser = p.id; saveSettings(); }
      saveProfiles(); saveGame();
      ui.avatarId = p.id; ui.avNote = ''; ui.confirmDel = false; render(); window.scrollTo(0, 0);
    },
    'char-delete'() {
      const id = ui.avatarId;
      if (Accounts.on()) {
        if (!isHost()) { ui.avNote = 'Só quem hospeda apaga contas.'; return render(); }
        if (!ui.confirmDel) { ui.confirmDel = true; render(); setTimeout(() => { ui.confirmDel = false; }, 5000); return; }
        Accounts.post('apagar', { id }).then(() => Accounts.load()).catch((e) => { ui.avNote = e.message; render(); });
        // segue para apagar o personagem daqui também (ui.confirmDel continua true)
      }
      if (!ui.confirmDel) { ui.confirmDel = true; render(); setTimeout(() => { ui.confirmDel = false; }, 5000); return; }
      ui.confirmDel = false;
      const all = savedProfiles(); delete all[id]; store.set('ados.profiles', all);
      if (game.profiles) delete game.profiles[id];
      game.players.forEach((pl) => { if (pl.user === id) pl.user = ''; });
      if (settings.myUser === id) { settings.myUser = ''; saveSettings(); }
      ui.avatarId = null; saveGame(); toast(`@${id} foi apagado`); render();
    },
    'close-avatar'() { ui.avatarId = null; ui.avNote = ''; ui.confirmDel = false; render(); },
    'av-tab'(el) { ui.avTab = el.dataset.tab; ui.avNote = ''; render(); },
    'av-locked'(el) { ui.avNote = `Esse item libera com: ${el.dataset.req}.`; render(); },
    'av-set'(el) {
      if (!canEditChar(ui.avatarId)) { ui.avNote = 'Só o dono da conta muda o personagem.'; return render(); }
      const p = getProfile(ui.avatarId);
      p.char = Object.assign({}, p.char, { [el.dataset.part]: el.dataset.value });
      ui.avNote = ''; saveProfiles(); saveGame(); render();
    },
    'av-random'() {
      if (!canEditChar(ui.avatarId)) { ui.avNote = 'Só o dono da conta muda o personagem.'; return render(); }
      const p = getProfile(ui.avatarId);
      const old = p.char || {};
      // Mantém as cores do fundo personalizado de quem já montou um
      p.char = Object.assign({ bgA: old.bgA, bgB: old.bgB, bgStyle: old.bgStyle }, CH.random(null, ctxOf(p)));
      saveProfiles(); saveGame(); render();
    },
    'av-swap-bg'() {
      if (!canEditChar(ui.avatarId)) { ui.avNote = 'Só o dono da conta muda o personagem.'; return render(); }
      const p = getProfile(ui.avatarId);
      p.char = Object.assign({}, p.char, { bgA: p.char.bgB || CH.DEFAULT.bgB, bgB: p.char.bgA || CH.DEFAULT.bgA });
      saveProfiles(); saveGame(); render();
    },
    'av-title'(el) { if (!canEditChar(ui.avatarId)) return; getProfile(ui.avatarId).title = el.dataset.value; saveProfiles(); saveGame(); render(); },
    noop() {},
    'pix-more'() { const c = game.current; c.level = Math.min(PIX.length - 1, (c.level || 0) + 1); c.stepAt = Date.now(); if (c.heldAt) c.heldAt = c.stepAt; saveGame(); render(); },
    'pix-auto'() { const c = game.current; c.auto = !c.auto; c.stepAt = Date.now(); if (c.heldAt) c.heldAt = c.stepAt; saveGame(); render(); },
    'sp-login'() { Sources.spotify.login().catch((e) => { ui.error = e.message; render(); }); },
    'sp-logout'() { Sources.spotify.logout(); render(); },
    kind(el) {
      ui.error = ''; ui.avatarId = null;
      if (ui.page === 'inf' && el.dataset.kind !== 'inf') infStop();
      if (!isHost() && (el.dataset.kind === 'guess' || el.dataset.kind === 'battle') && el.dataset.kind !== game.kind) {
        toast('Quem hospeda a sala é quem escolhe o modo.');
        ui.page = null; return render();
      }
      if (el.dataset.kind === 'chars' || el.dataset.kind === 'inf') { ui.page = el.dataset.kind; if (el.dataset.kind === 'chars') Accounts.load(); return render(); }
      // Com uma partida (ou batalha) em andamento, o menu leva de volta para ela em vez de trocar o modo no meio
      if (game.screen !== 'setup' && el.dataset.kind !== game.kind) {
        toast(game.kind === 'battle' ? 'Tem uma batalha em andamento. Termine ou saia dela para começar outro modo.' : 'Tem uma partida em andamento. Termine ou saia dela para começar outro modo.');
        ui.page = null; return render();
      }
      ui.page = null; game.kind = el.dataset.kind; saveGame(); render();
    },
    'battle-start'() { buildBattle(); },
    'backup-down'() { Backup.download(); },
    'acc-mode'(el) { ui.accMode = el.dataset.mode; ui.accError = ''; render(); },
    'acc-logout'() { Accounts.logout(); },
    async 'acc-go'() {
      const v = (k) => ((document.querySelector(`[data-field="${k}"]`) || {}).value || '').trim();
      const id = v('acc-id').toLowerCase().replace(/^@/, '');
      const senha = (document.querySelector('[data-field="acc-pw"]') || {}).value || '';
      ui.accError = '';
      try {
        const j = ui.accMode === 'create'
          ? await Accounts.post('criar', { id, name: v('acc-name') || id, senha })
          : await Accounts.post('entrar', { id, senha });
        await Accounts.enter(j);
      } catch (e) { ui.accError = e.message; render(); }
    },
    async 'row-auth'() {
      const a = ui.rowAuth;
      if (!a) return;
      const senha = (document.querySelector('[data-field="row-pw"]') || {}).value || '';
      try {
        await Accounts.post('entrar', { id: a.id, senha });
        const pl = game.players[a.i];
        if (pl) { pl.user = a.id; pl.name = Accounts.name(a.id) || pl.name; }
        ui.rowAuth = null; saveGame(); render();
      } catch (e) { a.err = e.message; render(); }
    },
    volume() { Volume.toggle(); },
    'claim-row'(el) { takeRow(+el.dataset.i); saveGame(); render(); },
    'inf-start'() { infStart(); },
    'inf-daily'() { infStart(true); },
    'surv-start'() { infStart(false, true); },
    'inf-weekly'() { infStart('week'); },
    'pick-decade'(el) { infCfg.decade = el.dataset.d; saveInfCfg(); render(); },
    'decade-start'() { infStart(false, false, { decade: DECADES.includes(infCfg.decade) ? infCfg.decade : '1990' }); },
    'feat-start'() { infStart(false, false, { feat: true }); },
    'versus-start'() { const [a, b] = vsPair(); if (a === b) return; infStart(false, false, { versus: [a, b] }); },
    'event-start'(el) { const ev = Events.get(el.dataset.id); if (!ev) { ui.error = 'Esse evento já acabou.'; return render(); } infStart(false, ev.modo === 'sobrevive', { event: ev }); },
    'inf-next'() { if (!ui.inf) return infStart(); infNext(); },
    'inf-play'() { if (ui.inf && ui.inf.playing) return infStop(); infPlay(ui.inf && ui.inf.status === 'reveal'); },
    'inf-guess'() { const f = document.getElementById('inf-guess'); if (f) ui.infGuess = f.value; infGuess(); },
    'inf-skip'() { infSkip(); },
    'inf-quit'() { infStop(); survStop(); infLog(); ui.inf = null; ui.error = ''; render(); },
    vote(el) { vote(+el.dataset.side); },
    'album-play'(el) { albumPlay(+el.dataset.side); },
    'close-vote'() { closeVote(); },
    'battle-quit'() {
      if (!ui.confirmEnd) { ui.confirmEnd = true; render(); setTimeout(() => { ui.confirmEnd = false; }, 4000); return; }
      ui.confirmEnd = false; stopAudio(); game.playback = null; game.current = null; go('setup');
    },
    'battle-again'() { startBracket(shuffle(game.battle.albums)); },
    'battle-new'() { stopAudio(); game.kind = 'battle'; go('setup'); },
    unlock() {
      const p = playerFor(game.current);
      p.play().then(() => { ui.needUnlock = false; updateUnlock(); }, () => {});
    },
  };

  // ---------- Eventos ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const name = el.dataset.action;
    const fn = actions[name];
    if (!fn) return;
    e.preventDefault();
    if (Net.online && !isHost() && HOST_CMDS[name]) {
      const data = Object.assign({}, el.dataset);
      const extra = name === 'save-artist' ? { value: (document.getElementById('new-artist') || {}).value || '' } : {};
      if (name === 'reveal' || name === 'answer') stopAudio();
      act('cmd', Object.assign({ name, data }, extra));
      if (name === 'save-artist') { ui.editArtist = false; render(); }
      return;
    }
    fn(el);
  });

  document.addEventListener('input', (e) => {
    const el = e.target;
    const f = el.dataset.field;
    if (!f) return;
    if (f === 'name' || f === 'artist') {
      const pl = game.players[+el.dataset.i];
      if (!ownsRow(pl)) return;
      pl[f] = el.value;
      if (Net.online && !isHost()) {
        if (f === 'name') { settings.me = el.value.trim(); saveSettings(); }
        act('row', { i: +el.dataset.i, [f]: el.value }, 'row' + f);
        return;
      }
      if (f === 'name' && Net.online && pl.owner === DEVICE_ID) { settings.me = el.value.trim(); saveSettings(); game.devices = game.devices || {}; game.devices[DEVICE_ID] = settings.me; }
      // trocou o nome por outra pessoa: solta o @usuário escolhido
      if (f === 'name' && pl.user) { const pr = getProfile(pl.user); if (!pr || slugUser(pr.name).slice(0, 3) !== slugUser(el.value).slice(0, 3)) pl.user = ''; }
      saveGame();
      if (f === 'name') {
        const prev = document.querySelector('.order-preview');
        if (prev) prev.textContent = game.players.map((x) => x.name || '?').join(' → ') + ' → ' + (game.players[0].name || '?');
      }
    } else if (f === 'filter') {
      ui.filter = el.value;
      const pos = el.selectionStart;
      render();
      const again = document.querySelector('[data-field="filter"]');
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    } else if (f === 'newchar') {
      ui.newChar = el.value;
    } else if (f === 'newuser') {
      ui.newUser = el.value;
    } else if (f === 'charname') {
      const p = getProfile(ui.avatarId);
      if (p && el.value.trim()) { p.name = el.value.trim(); saveProfiles(); saveGame(); }
    } else if (f === 'guess') {
      ui.guess = el.value;
    } else if (f === 'inf-guess') {
      ui.infGuess = el.value;
    } else if (f === 'b-artists') {
      game.bcfg.artists = el.value;
      saveGame();
    } else if (f === 'volume') {
      settings.volume = +el.value; Volume.apply();
    } else if (f === 'spClient') {
      Sources.spotify.setClientId(el.value);
    } else if (f === 'ytKey') {
      settings.ytKey = el.value.trim();
      saveSettings();
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.field === 'av-color') {
      // Cor livre e fundo personalizado: aceita só #rrggbb
      const part = el.dataset.part, val = String(el.value || '').toLowerCase();
      const p = getProfile(ui.avatarId);
      if (!p || !canEditChar(ui.avatarId)) { ui.avNote = 'Só o dono da conta muda o personagem.'; return render(); }
      const allowed = ['bgA', 'bgB'].includes(part) || (CH.COLOR_PARTS[part] && ctxOf(p).level >= CH.FREE_COLOR_LEVEL);
      if (!allowed || !CH.HEX.test(val)) return render();
      p.char = Object.assign({}, p.char, { [part]: val });
      ui.avNote = ''; saveProfiles(); saveGame(); render(); return;
    }
    if (el.name === 'mode') { game.mode = el.value; saveGame(); render(); return; }
    if (el.name === 'inf-level') { infCfg.level = el.value; saveInfCfg(); render(); return; }
    if (el.name === 'room') {
      if (!isHost()) return render();
      game.room = el.value;
      if (game.room === 'solo') setCount(1);
      else if (game.players.length < 2) setCount(2);
      ui.error = ''; saveGame(); render(); ensureJoined(); return;
    }
    const f = el.dataset.field;
    if (f === 'rounds' || f === 'target') { game[f] = +el.value; saveGame(); }
    else if (f === 'goal' || f === 'artistMode') {
      game[f] = el.value;
      if (f === 'artistMode' && el.value === 'random') {
        if (game.source === 'local' ? !Sources.local.genres().includes(game.genre) && game.genre !== '' : game.genre !== '__all' && !GENRES[game.genre]) game.genre = game.source === 'local' ? '' : '__all';
        game.players.forEach((p, i) => { if (!p.artist) rollArtist(i); });
      }
      saveGame(); render();
    } else if (f === 'genre') { game.genre = el.value; saveGame(); render(); }
    else if (f === 'count') { setCount(+el.value); saveGame(); render(); }
    else if (f === 'source') {
      game.source = el.value;
      game.genre = el.value === 'local' ? '' : '__all';
      ui.error = '';
      saveGame(); render();
    } else if (f && f.startsWith('b-') && f !== 'b-artists') {
      const k = f.slice(2);
      game.bcfg[k] = (k === 'size' || k === 'voters') ? +el.value : el.value;
      ui.error = '';
      saveGame(); render();
    } else if (f === 'introMax') { settings.introMax = +el.value; saveSettings(); }
    else if (f === 'volume') { settings.volume = +el.value; saveSettings(); Volume.apply(); }
    else if (f === 'theme') { Theme.set(el.value); }
    else if (f === 'me') {
      const i = game.players.findIndex((p) => p.name === el.value);
      if (i >= 0 && (!game.players[i].owner || game.players[i].owner === DEVICE_ID)) takeRow(i);
      else { game.players.forEach((p) => { if (p.owner === DEVICE_ID) delete p.owner; }); settings.me = el.value; saveSettings(); }
      claimDevice(); saveGame(); render();
    }
    else if (f === 'user' && Accounts.on()) {
      const i = +el.dataset.i;
      const pl = game.players[i];
      const id = el.value;
      ui.rowAuth = null;
      if (id && id !== Accounts.me) {
        if (isHost()) { ui.rowAuth = { i, id }; return render(); } // pede a senha da conta antes de ligar
        return render();
      }
      if (!isHost()) {
        if (id && pl.owner === DEVICE_ID) { settings.me = Accounts.name(id) || settings.me; saveSettings(); }
        act('row', { i, user: id, name: id ? Accounts.name(id) : pl.name }); return render();
      }
      pl.user = id; if (id) pl.name = Accounts.name(id) || pl.name;
      saveGame(); render();
    }
    else if (f === 'user') {
      const pl = game.players[+el.dataset.i];
      if (el.value) {
        const p = getProfile(el.value);
        pl.user = el.value;
        if (p) pl.name = p.name;
      } else {
        pl.user = createProfile(pl.name.trim() || 'Jogador').id;
        saveProfiles();
      }
      if (Net.online && !isHost()) {
        const p = getProfile(pl.user);
        if (p) act('profile', { profiles: { [p.id]: p } });
        act('row', { i: +el.dataset.i, user: pl.user, name: pl.name });
        if (pl.owner === DEVICE_ID) { settings.me = pl.name; saveSettings(); }
        return render();
      }
      saveGame(); render();
    } else if (f === 'myUser') {
      if (el.value === '__new') { settings.myUser = ''; saveSettings(); ui.page = 'chars'; ui.avatarId = null; render(); const i = document.querySelector('[data-field="newchar"]'); if (i) i.focus(); return; }
      settings.myUser = el.value; saveSettings(); render();
    } else if (f === 'vs-a' || f === 'vs-b') { infCfg[f] = el.value; saveInfCfg(); render(); }
    else if (f === 'inf-source') { infCfg.source = el.value; infCfg.genres = []; saveInfCfg(); render(); }
    else if (f === 'inf-genre') {
      const set = new Set(infCfg.genres);
      if (el.checked) set.add(el.value); else set.delete(el.value);
      infCfg.genres = [...set]; saveInfCfg(); render();
    }
    else if (f === 'sound') {
      settings.sound = el.checked; saveSettings();
      if (!settings.sound && !isDriver()) stopAudio();
      if (isDriver() && playState) applyDriverMute();
    } else if (f === 'backup-file') {
      const file = el.files && el.files[0];
      if (!file) return;
      file.text().then((txt) => {
        let d = null;
        try { d = JSON.parse(txt); } catch (e) { /* inválido */ }
        if (!d || d.app !== 'adivinha-o-som' || !d.profiles) { ui.backupNote = 'Esse arquivo não é um backup do NA MOSCA (Adivinha o Som).'; return render(); }
        const n = Backup.merge(d.profiles);
        ui.backupNote = n ? `${n} personagem(ns) restaurado(s). Quem já tinha mais XP aqui ficou como estava.` : 'Nada novo nesse backup: aqui já está tudo igual ou com mais XP.';
        Backup.soon(); render();
      });
    } else if (f === 'folder' || f === 'files') {
      Sources.local.setFiles(el.files);
      Object.keys(trackCache).forEach((k) => { if (k.startsWith('local|')) delete trackCache[k]; });
      if (Sources.local.tracks.length) { game.source = 'local'; game.genre = ''; saveGame(); }
      render();
    }
  });

  document.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.sugg) Suggest.update(e.target); });
  document.addEventListener('mousedown', (e) => {
    const li = e.target.closest && e.target.closest('[data-sugg-i]');
    if (li) { e.preventDefault(); Suggest.pick(+li.dataset.suggI); }
    else if (!(e.target.dataset && e.target.dataset.sugg)) Suggest.close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.dataset && e.target.dataset.sugg && Suggest.open()) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); Suggest.move(e.key === 'ArrowDown' ? 1 : -1); return; }
      if (e.key === 'Escape') { Suggest.close(); return; }
      if (e.key === 'Enter' && Suggest.active >= 0) { e.preventDefault(); e.stopImmediatePropagation(); Suggest.pick(Suggest.active); return; }
      if (e.key === 'Enter') Suggest.close();
    }
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.field === 'inf-guess') { e.preventDefault(); actions['inf-guess'](); }
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.field === 'guess') { e.preventDefault(); actions.guess(); }
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.field === 'acc-pw') { e.preventDefault(); actions['acc-go'](); }
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.field === 'row-pw') { e.preventDefault(); actions['row-auth'](); }
  });

  // Botão de segurar para abafar (funciona com dedo e mouse)
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-hold]');
    if (!el) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignora */ }
    holdStart();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => document.addEventListener(ev, () => holdEnd()));
  document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-hold]')) e.preventDefault(); });

  // Ganchos para testes automatizados
  Events.refresh();
  window.__adivinha = { get game() { return game; }, get ui() { return ui; }, get marks() { return marks; }, get settings() { return settings; }, Net, actions, render, Events, weekKey };

  Volume.apply();
  render();
  Net.init();
  checkUpdate();
  if (window.ADOS_PREVIEW) {
    if (game.bcfg.source !== 'demo') game.bcfg.source = 'demo';
    if (!['demo', 'local'].includes(game.source)) game.source = 'demo';
    render();
  }
  if (Sources.spotify.available()) {
    Sources.spotify.handleRedirect().then((ok) => {
      if (ok) { ui.settingsOpen = true; render(); toast('Spotify conectado'); }
    }, (e) => { ui.settingsOpen = true; ui.error = e.message; render(); toast(e.message); });
  }
})();
