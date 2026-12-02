/* Adivinha o Som: jogo de festa para adivinhar músicas, num celular só ou em vários aparelhos na mesma rede. */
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
  const Theme = {
    pref() { const t = store.get('ados.theme', 'auto'); return t === 'light' || t === 'dark' ? t : 'auto'; },
    effective() { const p = Theme.pref(); return p !== 'auto' ? p : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); },
    set(t) {
      store.set('ados.theme', t);
      if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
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

  const MODES = {
    intro: {
      name: 'Só o instrumental',
      desc: 'Toca do começo e para quando a voz entra. O DJ aperta "Começou a cantar!" e o app lembra o ponto para a próxima vez.',
    },
    '30s': {
      name: 'Primeiros 30 segundos',
      desc: 'Toca 30 segundos e para sozinho.',
    },
    cover: {
      name: 'Capa do álbum',
      desc: 'Sem som. A capa aparece pixelada e vai ficando nítida. Adivinhe a música.',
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

  const SOURCES = {
    deezer: 'Deezer (prévias de 30s, sem cadastro)',
    youtube: 'YouTube (música inteira, precisa de chave)',
    local: 'Pasta de músicas (funciona offline)',
    spotify: 'Spotify Premium (só no PC de quem hospeda)',
  };
  if (Sources.demo) SOURCES.demo = 'Músicas de demonstração (prévia)';

  const defaultSettings = { ytKey: '', introMax: 20, sound: true, me: '' };
  const savedSettings = store.get('ados.settings', {});
  let settings = Object.assign({}, defaultSettings, savedSettings);
  let marks = store.get('ados.marks', {}); // { trackKey: { vocal: segundos, mutes: [[ini, fim], ...] } }

  function blankPlayer(name) { return { name: name || '', artist: '', score: 0 }; }

  function newGame() {
    return {
      screen: 'setup',
      players: [blankPlayer(), blankPlayer()],
      mode: 'intro',
      source: savedSettings.source || 'deezer',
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
  game.playback = null;

  const DEVICE_ID = store.get('ados.device', null) || (() => { const id = Math.random().toString(36).slice(2, 10); store.set('ados.device', id); return id; })();
  const albumTracks = {}; // capa -> música mais famosa (cache local)
  let ui = { loading: false, error: '', tracks: null, filter: '', settingsOpen: false, needUnlock: false };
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
      else Net.push(true);
      setInterval(() => Net.poll(), 450);
      render();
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
      Net.inflight = true;
      try {
        const res = await fetch('api/state', { method: 'POST', body: JSON.stringify(game), headers: { 'Content-Type': 'application/json' } });
        const j = await res.json();
        if (j.ver) Net.ver = j.ver;
      } catch (e) { /* tenta de novo na próxima mudança */ }
      Net.inflight = false;
    },
  };

  function applyRemote(data, initial) {
    const before = game.screen;
    const beforeKey = game.current && game.current.key;
    game = Object.assign(newGame(), data);
    store.set('ados.game', game);
    saveProfiles();
    if (ui.settingsOpen) return;
    const focused = document.activeElement && $app.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName);
    const sameScreen = before === game.screen && beforeKey === (game.current && game.current.key);
    if (initial || !(focused && sameScreen)) render();
    else updateLive();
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
  function totalTurns() { return game.goal === 'rounds' && game.rounds > 0 ? game.rounds * game.players.length : Infinity; }
  function markFor(key) { return marks[key] || (marks[key] = { vocal: null, mutes: [] }); }
  // Neste aparelho quem manda é o DJ da vez (ou todo mundo, se o aparelho não escolheu quem é)
  function isDriver() { return !Net.online || !settings.me || settings.me === dj().name; }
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
  function render() {
    $app.innerHTML = ui.settingsOpen ? renderSettings() : ui.avatarName != null ? renderAvatarEditor() : ui.page === 'chars' ? renderChars() : ({ setup: renderSetup, turn: renderTurn, pick: renderPick, play: renderPlay, result: renderResult, end: renderEnd, battle: renderBattle, 'battle-end': renderBattleEnd }[game.screen] || renderSetup)();
    // O iframe do YouTube nunca muda de lugar no DOM (mover recarrega o vídeo); só aparece ou some.
    $ytHolder.classList.toggle('show', !ui.settingsOpen && game.screen === 'play' && !!game.current && game.current.source === 'youtube' && (isDriver() || settings.sound || game.mode === 'video'));
    placeVideo();
    if (game.screen === 'play' && isImageMode()) drawPixel();
    document.getElementById('net-badge').innerHTML = Net.online ? `Sala na rede${settings.me ? ' · ' + esc(settings.me) : ''}` : '';
    document.getElementById('version').textContent = VERSION ? 'v' + VERSION : '';
    Theme.paint();
    updateLive();
    paintFrames();
  }

  function scoreboard(highlight) {
    return `<ol class="scoreboard">${game.players.map((p, i) => `
      <li class="${highlight && highlight.includes(i) ? 'hl' : ''}">
        ${avatar(p.name, 'sm')}<span class="sb-name">${esc(p.name)}<small class="sb-title">${esc(titleName(profileOf(p.name)))}</small></span>
        <span class="sb-artist">${esc(p.artist)}</span>
        <span class="sb-score">${p.score}</span>
      </li>`).join('')}</ol>`;
  }

  function netCard() {
    if (!Net.online) return '';
    const isHost = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    const addrs = (Net.info.addresses || []).map((a) => `<li><code>${esc(location.protocol + '//' + a.ip + ':' + location.port + '/')}</code> <small>${esc(a.name || '')}</small></li>`).join('');
    return `
      <section class="card net">
        <h2>Sala na rede</h2>
        ${isHost ? `
          <p class="muted small">Para os amigos entrarem sem digitar nada, mande o convite para eles (WhatsApp, Discord…). Eles dão dois cliques e o jogo abre. Precisa estar na mesma rede: mesmo Wi-Fi ou mesma rede no Radmin VPN.</p>
          <a class="btn" href="api/convite" download="Entrar no jogo.bat">⬇️ Baixar convite (Entrar no jogo.bat)</a>` : ''}
        <details class="help"><summary>Endereços da sala</summary>
          <ul class="addr">${addrs || '<li class="muted">(nenhum endereço de rede encontrado)</li>'}</ul>
        </details>
        ${meFields()}
      </section>`;
  }

  function meFields() {
    return `
      <label class="field">Este aparelho é de
        <select data-field="me">
          <option value="" ${!settings.me ? 'selected' : ''}>Ninguém em especial (controla tudo)</option>
          ${game.players.filter((p) => p.name.trim()).map((p) => `<option value="${esc(p.name)}" ${settings.me === p.name ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
        </select>
      </label>
      <label class="check"><input type="checkbox" data-field="sound" ${settings.sound ? 'checked' : ''}> Tocar o som neste aparelho</label>
      <p class="muted small">Todo mundo na mesma sala com uma caixinha? Deixe o som ligado só no aparelho da caixinha. Cada um na sua casa? Deixe ligado em todos.</p>`;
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
        ? 'Coloque arquivos na pasta <b>musicas</b> ao lado do Jogar.bat (ex.: <code>musicas/Funk/Anitta/Envolver.mp3</code>) e toque em <button class="link" data-action="reload-library">Atualizar</button>.'
        : 'Escolha a pasta em <button class="link" data-action="settings">Ajustes</button>.'}</p>`;
    }
    return `<p class="muted small">${n} música(s) de ${Sources.local.artists().length} artista(s). <button class="link" data-action="reload-library">Atualizar</button></p>`;
  }

  function kindSwitch() {
    return `<div class="kind-switch" role="tablist">
      <button class="${ui.page !== 'chars' && game.kind !== 'battle' ? 'on' : ''}" data-action="kind" data-kind="guess" role="tab">Adivinhar música</button>
      <button class="${ui.page !== 'chars' && game.kind === 'battle' ? 'on' : ''}" data-action="kind" data-kind="battle" role="tab">Batalha de capas</button>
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
        <p>${win ? 'Feche o jogo e abra o <b>Jogar.bat</b> de novo: ele se atualiza sozinho e mantém suas músicas e configurações.' : 'Baixe a versão nova e extraia por cima da pasta do jogo. Suas músicas e configurações continuam.'}</p>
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
      const r = await fetch('https://api.github.com/repos/carlosealmeida-byte/Adivinha-o-Som/releases/latest', { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) return;
      const j = await r.json();
      if (j && j.tag_name && isNewer(j.tag_name, VERSION)) { ui.update = { tag: j.tag_name, url: j.html_url }; render(); }
    } catch (e) { /* sem internet: segue a versão atual */ }
  }

  function renderSetup() {
    if (game.kind === 'battle') return updateCard() + kindSwitch() + netCard() + renderBattleSetup();
    const ps = game.players;
    const random = game.artistMode === 'random';
    const localArtists = game.source === 'local' ? Sources.local.artists() : [];
    return `
      ${updateCard()}
      ${kindSwitch()}
      ${netCard()}
      <section class="card">
        <h1>Quem vai jogar?</h1>
        <p class="muted">${ps.length === 1 ? 'Jogando sozinho: o app escolhe e toca as músicas, e você tenta adivinhar.' : 'Coloque na ordem da roda. Na sua vez você é o DJ e toca uma música do artista de quem vem <b>depois</b> de você, que tenta adivinhar.'}</p>
        <div class="two">
          <label class="field">Quantas pessoas
            <select data-field="count">
              ${Array.from({ length: 12 }, (_, k) => k + 1).map((n) => `<option value="${n}" ${ps.length === n ? 'selected' : ''}>${n === 1 ? '1 (sozinho)' : n}</option>`).join('')}
            </select>
          </label>
          ${genreOnly() ? `<label class="field">Gênero sorteado
            <select data-field="genre">${genreOptions()}</select>
          </label>` : `<label class="field">Artistas
            <select data-field="artistMode">
              <option value="choose" ${!random ? 'selected' : ''}>Cada um escolhe</option>
              <option value="random" ${random ? 'selected' : ''}>Sorteados por gênero</option>
            </select>
          </label>`}
        </div>
        ${genreOnly() ? `<p class="note">${game.mode === 'cover' ? 'No modo capa as capas são sorteadas do gênero escolhido, não precisa escolher artista.' : 'No modo foto os artistas são sorteados do gênero escolhido.'}</p>` : ''}
        ${random && !genreOnly() ? `
          <div class="random-box">
            <label class="field">Gênero
              <select data-field="genre">${genreOptions()}</select>
            </label>
            <button class="btn" data-action="roll-all">Sortear artistas</button>
          </div>` : ''}
        <div class="players">
          ${ps.map((p, i) => `
            <div class="player-row">
              <button class="av-btn" data-action="edit-avatar" data-i="${i}" aria-label="Personagem de ${esc(p.name || 'jogador ' + (i + 1))}">${avatar(p.name || '?', 'md')}<span class="order">${i + 1}</span></button>
              <div class="player-fields">
                <input type="text" placeholder="Nome" value="${esc(p.name)}" data-field="name" data-i="${i}" maxlength="24" autocomplete="off">
                ${genreOnly() ? '' : `<div class="artist-line">
                  <input type="text" placeholder="${random ? 'Sorteie ou digite' : 'Artista escolhido'}" value="${esc(p.artist)}" data-field="artist" data-i="${i}" maxlength="60" autocomplete="off" ${localArtists.length ? 'list="artists-dl"' : ''}>
                  ${random ? `<button class="mini dice" data-action="roll" data-i="${i}" aria-label="Sortear artista">↻</button>` : ''}
                </div>`}
              </div>
              <div class="row-btns">
                <button class="mini" data-action="up" data-i="${i}" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>▲</button>
                <button class="mini" data-action="down" data-i="${i}" aria-label="Descer" ${i === ps.length - 1 ? 'disabled' : ''}>▼</button>
                <button class="mini danger" data-action="remove" data-i="${i}" aria-label="Remover" ${ps.length <= 1 ? 'disabled' : ''}>✕</button>
              </div>
            </div>`).join('')}
        </div>
        ${localArtists.length ? `<datalist id="artists-dl">${localArtists.map((a) => `<option value="${esc(a)}">`).join('')}</datalist>` : ''}
        ${ps.length > 1 ? `<p class="order-preview">${ps.map((p) => esc(p.name || '?')).join(' → ')} → ${esc(ps[0].name || '?')}</p>` : ''}
      </section>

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
          </select>
        </label>
        ${game.goal === 'rounds' ? `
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
      </section>`;
  }

  function sourceNote() {
    if (game.source !== 'deezer') return '';
    if (game.mode === 'intro') return `<p class="note">No Deezer só existe uma prévia de 30s, e ela nem sempre é o começo da música. Para o instrumental de verdade, use o YouTube ou a pasta de músicas.</p>`;
    if (game.mode === '30s') return `<p class="note">No Deezer toca a prévia oficial de 30s, que costuma ser um trecho do meio. Para os primeiros 30s exatos, use o YouTube ou a pasta de músicas.</p>`;
    return `<p class="note">No Deezer só existe a prévia de 30s. Para a música inteira, use o YouTube ou a pasta de músicas.</p>`;
  }

  function goalLabel() {
    const n = totalTurns();
    return game.goal === 'points'
      ? `Rodada ${game.turn + 1} · primeiro a ${game.target} pontos`
      : `Rodada ${game.turn + 1}${n !== Infinity ? ' de ' + n : ''}`;
  }

  function renderTurn() {
    const d = dj();
    const g = guesser();
    const driver = isDriver();
    const hint = isSolo() ? (game.mode === 'cover' ? 'O app sorteia uma capa. Tente adivinhar a música!' : game.mode === 'artist' ? 'O app sorteia um artista. Tente adivinhar quem é!' : 'O app sorteia a música e toca. Tente adivinhar!') : Net.online && settings.me
      ? (settings.me === d.name ? 'Você é o DJ! Escolha a música.' : settings.me === g.name ? `É a sua vez de adivinhar! Aguarde ${esc(d.name)} escolher.` : `Aguarde ${esc(d.name)} escolher a música.`)
      : `Passe o celular para <b>${esc(d.name)}</b>. ${esc(g.name)}, não olhe a tela.`;
    return `
      <section class="card turn">
        <p class="eyebrow">${goalLabel()} · ${MODES[game.mode].name}</p>
        ${isSolo() ? `<div class="versus solo"><div>${avatar(g.name, 'lg')}<b>${esc(g.name)}</b><small>${esc(titleName(profileOf(g.name)))}</small></div></div>` : `<div class="versus">
          <div>${avatar(d.name, 'md')}<small>DJ</small><b>${esc(d.name)}</b></div>
          <span class="arrow">→</span>
          <div>${avatar(g.name, 'md')}<small>Adivinha</small><b>${esc(g.name)}</b></div>
        </div>`}
        <p class="big-artist">${game.mode === 'artist' ? `Artista sorteado de <b>${esc(genreLabel())}</b>` : game.mode === 'cover' ? `Capa sorteada de <b>${esc(genreLabel())}</b>` : `Artista: <b>${esc(g.artist)}</b>`}</p>
        <p class="muted">${hint}</p>
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        ${driver ? `
          <button class="btn primary big" data-action="open-pick" ${ui.loading ? 'disabled' : ''}>${ui.loading ? (game.mode === 'cover' ? 'Sorteando a capa…' : 'Buscando músicas…') : autoPick() ? (game.mode === 'cover' ? 'Sortear a capa' : game.mode === 'artist' ? 'Sortear o artista' : 'Tocar uma música') : 'Escolher a música'}</button>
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

  function waitingCard(text) {
    return `<section class="card center"><p class="eyebrow">${goalLabel()}</p><div class="pulse"><i></i><i></i><i></i><i></i></div><h1>${text}</h1>
      <p class="muted">${genreOnly() ? `Gênero: <b>${esc(genreLabel())}</b>` : `Artista: <b>${esc(guesser().artist)}</b>`}</p></section>`;
  }

  function renderPick() {
    if (!isDriver()) return waitingCard(`${esc(dj().name)} está escolhendo a música…`);
    const g = guesser();
    const tracks = ui.tracks || [];
    const f = norm(ui.filter);
    const list = tracks.filter((t) => !f || norm(t.title).includes(f));
    return `
      <section class="card">
        <div class="head-row">
          <button class="btn ghost small" data-action="back-turn">← Voltar</button>
          <p class="eyebrow">Só o DJ olha</p>
        </div>
        <h1>${esc(g.artist)}</h1>
        <button class="btn primary big" data-action="random-track" ${tracks.length ? '' : 'disabled'}>Sortear uma música</button>
        <input type="search" class="search" placeholder="Procurar na lista…" value="${esc(ui.filter)}" data-field="filter" autocomplete="off">
        ${game.source === 'youtube' ? `
          <div class="paste">
            <input type="url" placeholder="…ou cole um link do YouTube" data-field="yt-link" autocomplete="off">
            <button class="btn small" data-action="use-link">Usar</button>
          </div>` : ''}
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        <ul class="tracks">
          ${list.map((t) => {
            const played = game.played.includes(t.key);
            const m = marks[t.key];
            return `<li><button class="track ${played ? 'played' : ''}" data-action="choose" data-key="${esc(t.key)}">
              ${t.cover ? `<img src="${esc(t.cover)}" alt="" loading="lazy">` : '<span class="noimg">♪</span>'}
              <span class="t-title">${esc(t.title)}${played ? ' <em>(já tocou)</em>' : ''}</span>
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
        ${game.mode === 'video' ? '<div id="video-slot" class="video-slot"></div>' : ''}
        <div class="meter"><div class="meter-fill" id="meter-fill"></div></div>
        <p class="clock"><span id="clock">0:00</span> <span id="state-label" class="muted">${esc(s.label || '')}</span></p>
        <div class="btn-row">
          <button class="btn primary" data-action="toggle-play">${s.playing ? 'Pausar' : (s.started ? 'Continuar' : 'Tocar')}</button>
          <button class="btn" data-action="restart">Do começo</button>
        </div>
        ${controls}
        ${s.error ? `<p class="error">${esc(s.error)} <button class="link" data-action="back-pick">Escolher outra</button></p>` : ''}
        <button class="btn reveal big" data-action="reveal">Revelar resposta</button>
      </section>`;
  }

  function renderListen() {
    const pb = game.playback;
    return `
      <section class="card play center">
        <p class="eyebrow">${MODES[game.mode].name} · DJ: ${esc(dj().name)}</p>
        ${game.mode === 'video' ? '' : `<div class="pulse ${pb && pb.status === 'playing' ? 'on' : ''}"><i></i><i></i><i></i><i></i></div>`}
        <h1>${esc(guesser().name)}, que música é essa?</h1>
        <p class="muted">Artista: <b>${esc(guesser().artist)}</b></p>
        ${game.mode === 'video' ? '<div id="video-slot" class="video-slot"></div>' : ''}
        <div class="meter"><div class="meter-fill" id="meter-fill"></div></div>
        <p class="clock"><span id="clock">0:00</span> <span id="state-label" class="muted"></span></p>
        ${!settings.sound ? '<p class="muted small">O som está desligado neste aparelho (veja em Ajustes).</p>' : ''}
      </section>`;
  }

  function renderResult() {
    const c = game.current;
    const g = guesser();
    return `
      <section class="card result">
        <p class="eyebrow">A música era…</p>
        ${c.cover ? framed(c.coverBig || c.cover, 'cover-frame') + '</span>' : ''}
        <h1>${esc(c.title)}</h1>
        <p class="muted">${esc(c.artist || g.artist)}</p>
        ${isDriver() ? `
          <p>${isSolo() ? 'Você acertou?' : esc(g.name) + ' acertou?'}</p>
          <div class="btn-row">
            <button class="btn yes big" data-action="answer" data-ok="1">Acertou +1</button>
            <button class="btn no big" data-action="answer" data-ok="0">Errou</button>
          </div>
          <button class="btn ghost small" data-action="back-play">Ouvir de novo</button>` : `<p class="muted">Aguardando ${esc(dj().name)} marcar se ${esc(g.name)} acertou…</p>`}
      </section>`;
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
        <ol class="scoreboard final">${ranking.map((p) => `
          <li>${avatar(p.name, 'sm')}<span class="sb-name">${esc(p.name)}<small class="sb-title">${esc(titleName(profileOf(p.name)))}</small></span><span class="sb-artist">${esc(p.artist)}</span><span class="sb-score">${p.score}</span></li>`).join('')}</ol>
        ${isDriver() ? `
          <button class="btn primary big" data-action="rematch">Jogar de novo (mesma turma)</button>
          <button class="btn ghost" data-action="new-game">Nova turma</button>` : ''}
      </section>`;
  }

  function spotifySettings() {
    const sp = Sources.spotify;
    if (!sp.available()) {
      return '<p class="muted small">Para usar o Spotify, abra o jogo pelo <b>Jogar.bat</b> neste PC. Ele não funciona abrindo o index.html direto nem na prévia.</p>';
    }
    if (sp.connected()) {
      return `<p class="small">Conectado. As músicas tocam neste navegador, com a sua conta.</p>
        <button class="btn ghost small" data-action="sp-logout">Desconectar</button>`;
    }
    return `
      <p class="muted small">Toca a música inteira pela sua conta Premium, só neste PC. O Spotify não permite apps de jogos nas regras de desenvolvedor, então ele pode desativar a sua chave; o resto do jogo continua funcionando.</p>
      <details class="help" open>
        <summary>Como conectar (uns 3 minutos, uma vez só)</summary>
        <ol>
          <li>Entre em <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">developer.spotify.com/dashboard</a> e clique em <b>Create app</b>.</li>
          <li>Em <b>Redirect URIs</b>, coloque exatamente: <code>${esc(sp.redirectUri())}</code></li>
          <li>Marque <b>Web API</b> e <b>Web Playback SDK</b> e salve.</li>
          <li>Copie o <b>Client ID</b> e cole aqui embaixo.</li>
          <li>Outra conta além da sua? Adicione o e-mail dela em <b>User Management</b> no app.</li>
        </ol>
      </details>
      <label class="field">Client ID do app<input type="text" data-field="spClient" value="${esc(sp.clientId)}" placeholder="ex.: 3f8a…" autocomplete="off" spellcheck="false"></label>
      <button class="btn primary" data-action="sp-login">Conectar Spotify</button>`;
  }

  function renderSettings() {
    const markCount = Object.values(marks).filter((m) => m.vocal != null || (m.mutes && m.mutes.length)).length;
    return `
      <section class="card">
        <div class="head-row"><button class="btn ghost small" data-action="close-settings">← Voltar</button><span class="muted small">Versão ${esc(VERSION)}</span></div>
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
          ? `<p class="muted small">Usando a pasta <b>musicas</b> do computador que abriu o Jogar.bat. Organize como <code>musicas/Gênero/Artista/música.mp3</code> (o gênero é opcional).</p>${localStatus()}`
          : `<p class="muted small">Escolha uma pasta com suas músicas (organizada como <code>Gênero/Artista/música.mp3</code> ou <code>Artista/música.mp3</code>). Elas tocam só neste aparelho e não saem dele.</p>
             <label class="btn"><input type="file" data-field="folder" webkitdirectory directory multiple hidden>Escolher pasta</label>
             <label class="btn ghost"><input type="file" data-field="files" accept="audio/*" multiple hidden>Escolher arquivos</label>
             ${Sources.local.tracks.length ? localStatus() : ''}`}
        <h2>Spotify Premium</h2>
        ${spotifySettings()}
        <h2>Aparência</h2>
        <label class="field">Tema
          <select data-field="theme">
            ${[['auto', 'Automático (igual ao sistema)'], ['light', 'Claro'], ['dark', 'Escuro']].map(([v, l]) => `<option value="${v}" ${Theme.pref() === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </label>
        <h2>Jogo</h2>
        <label class="field">Modo instrumental: parar sozinho depois de
          <select data-field="introMax">
            ${[8, 10, 15, 20, 30, 45].map((n) => `<option value="${n}" ${settings.introMax === n ? 'selected' : ''}>${n} segundos</option>`).join('')}
          </select>
        </label>
        <p class="muted small">Marcações salvas (início da voz e trechos abafados): ${markCount} música(s).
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
          : `<label class="field">Artistas (separe com vírgula)<input type="text" data-field="b-artists" value="${esc(c.artists)}" placeholder="Ex.: Travis Scott, Matuê, Kanye West" autocomplete="off"></label>`}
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
            <option value="spotify" ${c.source === 'spotify' ? 'selected' : ''}>Spotify Premium (só no PC de quem hospeda)</option>
            ${Sources.demo ? `<option value="demo" ${c.source === 'demo' ? 'selected' : ''}>Álbuns de demonstração</option>` : ''}
          </select>
        </label>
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

  const KIND_NAME = { album: 'Álbum', ep: 'EP', single: 'Single' };
  function kindWord(want) { return want === 'single' ? 'singles' : want === 'all' ? 'lançamentos' : 'álbuns'; }
  function kindMatches(kind, want) { return want === 'all' || (want === 'single' ? kind === 'single' : kind !== 'single'); }

  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

  // Confere um lançamento (no Deezer abre a ficha dele) e diz se ele entra na disputa.
  async function acceptRelease(al, want) {
    if (al.source === 'deezer') {
      await Sources.deezer.checkRelease(al);
      if (al.ownRelease === false) return false; // é de outro artista, ele só participa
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
            const ok = await Promise.all(part.map((al) => acceptRelease(al, want).catch(() => false)));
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
        : await Sources.deezer.albumTopTrack(al.dzId);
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
      ap.setMuted(!settings.sound);
      await ap.play();
    } catch (e) { ui.error = e && e.message && t.source === 'spotify' ? e.message : 'O navegador bloqueou o som. Toque em Ouvir de novo.'; }
    game.playback = { key: t.key, status: 'playing', pos: 0, at: Net.serverNow(), muted: false, by: DEVICE_ID };
    saveGame(); render();
  }

  function vote(side) {
    const b = game.battle;
    if (votersNeeded() <= 1) return decide(side);
    b.votes = b.votes || {};
    b.votes[DEVICE_ID] = side;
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
    if (s.m >= s.pairs.length && nextStage(b)) return go('battle-end');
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

  // ---------- Personagens: criador, níveis, títulos e estatísticas ----------
  const CH = window.Character;
  const TITLES = [
    ['novato', 'Novato do Som', 'Começo de carreira', () => true],
    ['primeiro', 'Primeiro Acerto', 'Acertar a primeira música', (s) => s.hits >= 1],
    ['quente', 'Sequência Quente', '3 acertos seguidos', (s) => s.bestStreak >= 3],
    ['afiado', 'Ouvido Afiado', '10 acertos', (s) => s.hits >= 10],
    ['campeao', 'Campeão da Noite', 'Ganhar uma partida', (s) => s.wins >= 1],
    ['pefrio', 'Pé Frio', 'Errar 5 seguidas', (s) => s.worstMiss >= 5],
    ['intro', 'Mestre do Instrumental', '10 acertos no modo instrumental', (s) => s.introHits >= 10],
    ['relampago', 'Relâmpago', '10 acertos nos 30 segundos', (s) => s.s30Hits >= 10],
    ['censura', 'Detetive da Censura', '10 acertos no modo música toda', (s) => s.fullHits >= 10],
    ['olho', 'Olho de Águia', '10 acertos no modo capa', (s) => s.coverHits >= 10],
    ['fisionomista', 'Fisionomista', '10 acertos no modo foto do artista', (s) => s.artistHits >= 10],
    ['cinefilo', 'Cinéfilo', '10 acertos no videoclipe', (s) => s.videoHits >= 10],
    ['dj', 'DJ da Galera', 'Ser DJ 20 vezes', (s) => s.djs >= 20],
    ['imparavel', 'Imparável', '6 acertos seguidos', (s) => s.bestStreak >= 6],
    ['invicto', 'Dono da Pista', 'Ganhar 3 partidas', (s) => s.wins >= 3],
    ['veterano', 'Veterano', 'Jogar 10 partidas', (s) => s.games >= 10],
    ['maratona', 'Maratonista', '100 tentativas', (s) => s.plays >= 100],
    ['enciclo', 'Enciclopédia Musical', '50 acertos', (s) => s.hits >= 50],
    ['lenda', 'Lenda da Festa', 'Ganhar 10 partidas', (s) => s.wins >= 10],
    ['mestre', 'Mestre do Som', 'Chegar no nível 12', (s, p) => levelOf(p.xp) >= 12],
  ];
  const LEVELS = [0, 40, 100, 180, 280, 400, 550, 730, 950, 1200, 1500, 1850, 2250, 2700, 3200];
  const XP = { hit: 10, play: 2, dj: 3, game: 5, win: 30 };
  const OLD_FRAMES = { neon: 'neon', gold: 'ouro', fire: 'fogo', rainbow: 'arco' };
  const STAT_KEYS = { hits: 0, plays: 0, djs: 0, wins: 0, games: 0, streak: 0, bestStreak: 0, miss: 0, worstMiss: 0, introHits: 0, fullHits: 0, s30Hits: 0, coverHits: 0, artistHits: 0, videoHits: 0 };

  function levelOf(xp) {
    let l = 1;
    while (l < LEVELS.length && xp >= LEVELS[l]) l += 1;
    return l;
  }
  function levelProgress(xp) {
    const l = levelOf(xp);
    if (l >= LEVELS.length) return 1;
    return (xp - LEVELS[l - 1]) / (LEVELS[l] - LEVELS[l - 1]);
  }

  function newProfile(name) {
    return { name: String(name || '').trim(), char: CH.random(norm(name) || 'x', { level: 1, titles: ['novato'] }), title: 'novato', xp: 0, stats: Object.assign({}, STAT_KEYS) };
  }

  function profileOf(name) {
    const k = norm(name);
    if (!k) return newProfile('');
    game.profiles = game.profiles || {};
    if (!game.profiles[k]) {
      const local = store.get('ados.profiles', {})[k];
      game.profiles[k] = local ? JSON.parse(JSON.stringify(local)) : newProfile(name);
    }
    const p = game.profiles[k];
    p.stats = Object.assign({}, STAT_KEYS, p.stats || {});
    if (!p.name) p.name = String(name).trim();
    if (!p.char) { // personagem antigo (emoji): ganha um boneco novo e mantém a moldura
      p.char = CH.random(k, { level: 1, titles: ['novato'] });
      if (p.avatar && OLD_FRAMES[p.avatar.frame]) p.char.frame = OLD_FRAMES[p.avatar.frame];
    }
    return p;
  }

  function saveProfiles() {
    const all = store.get('ados.profiles', {});
    Object.entries(game.profiles || {}).forEach(([k, p]) => { if (!all[k] || (all[k].xp || 0) <= p.xp) all[k] = p; });
    store.set('ados.profiles', all);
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

  function avatar(name, size) {
    const p = profileOf(name);
    return `<span class="av av-${size || 'md'}" data-frame="${esc(p.char.frame || '')}" aria-hidden="true">${CH.render(p.char)}${size === 'lg' || size === 'xl' ? `<span class="av-lvl">${levelOf(p.xp)}</span>` : ''}</span>`;
  }

  // Dá XP e atualiza estatísticas; avisa nível e títulos novos
  function award(name, fn) {
    const p = profileOf(name);
    const lvBefore = levelOf(p.xp);
    const titlesBefore = new Set(unlockedTitles(p).map((t) => t[0]));
    fn(p.stats, (n) => { p.xp += n; });
    const lv = levelOf(p.xp);
    if (lv > lvBefore) toast(`${name} subiu para o nível ${lv}! Tem item novo no personagem.`);
    unlockedTitles(p).filter((t) => !titlesBefore.has(t[0])).forEach((t) => toast(`${name} ganhou o título "${t[1]}"`));
  }

  const MODE_STAT = { intro: 'introHits', '30s': 's30Hits', full: 'fullHits', cover: 'coverHits', artist: 'artistHits', video: 'videoHits' };
  function recordAnswer(gName, djName, ok) {
    award(gName, (s, xp) => {
      s.plays += 1; xp(XP.play);
      if (ok) {
        s.hits += 1; xp(XP.hit);
        s.streak += 1; s.bestStreak = Math.max(s.bestStreak, s.streak); s.miss = 0;
        if (MODE_STAT[game.mode]) s[MODE_STAT[game.mode]] += 1;
      } else {
        s.streak = 0; s.miss += 1; s.worstMiss = Math.max(s.worstMiss, s.miss);
      }
    });
    if (norm(djName) !== norm(gName)) award(djName, (s, xp) => { s.djs += 1; xp(XP.dj); });
    saveProfiles();
  }

  function recordGameEnd() {
    if (game.recorded) return;
    game.recorded = true;
    const top = Math.max(...game.players.map((p) => p.score));
    const solo = game.players.length === 1;
    game.players.forEach((pl) => award(pl.name, (s, xp) => {
      s.games += 1; xp(XP.game);
      if (!solo && pl.score === top && top > 0) { s.wins += 1; xp(XP.win); }
    }));
    saveProfiles();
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
    setTimeout(nextToast, 2200);
  }

  // Todos os personagens conhecidos neste aparelho e na sala
  function allProfiles() {
    const map = {};
    const saved = store.get('ados.profiles', {});
    Object.keys(saved).forEach((k) => { map[k] = true; });
    Object.keys(game.profiles || {}).forEach((k) => { map[k] = true; });
    game.players.forEach((pl) => { if (norm(pl.name)) map[norm(pl.name)] = true; });
    return Object.keys(map).map((k) => {
      const pl = game.players.find((x) => norm(x.name) === k);
      const p = profileOf((game.profiles && game.profiles[k] && game.profiles[k].name) || (saved[k] && saved[k].name) || (pl && pl.name) || k);
      return p;
    }).sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name));
  }

  function renderChars() {
    const list = allProfiles();
    return `
      ${kindSwitch()}
      <section class="card">
        <h1>Personagens</h1>
        <p class="muted">Monte o seu boneco, escolha o título e veja suas estatísticas. Acertando músicas você ganha XP, sobe de nível e libera roupas, cabelos, chapéus, efeitos e molduras novas.</p>
        <div class="paste">
          <input type="text" placeholder="Nome do novo personagem" data-field="newchar" maxlength="24" autocomplete="off" value="${esc(ui.newChar || '')}">
          <button class="btn small" data-action="char-new">Criar</button>
        </div>
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
      </section>
      ${list.length ? `
      <section class="card">
        <h2>Ranking de XP</h2>
        <div class="char-grid">
          ${list.map((p, i) => `
            <button class="char-card" data-action="open-char" data-name="${esc(p.name)}">
              <span class="char-rank">${i + 1}º</span>
              ${avatar(p.name, 'lg')}
              <b>${esc(p.name)}</b>
              <small>${esc(titleName(p))}</small>
              <span class="meter thin"><span class="meter-fill" style="width:${Math.round(levelProgress(p.xp) * 100)}%"></span></span>
              <small class="muted">Nível ${levelOf(p.xp)} · ${p.xp} XP</small>
            </button>`).join('')}
        </div>
      </section>` : `<section class="card"><p class="muted">Ainda não tem ninguém. Crie um personagem acima ou coloque os nomes dos jogadores na aba Adivinhar música.</p></section>`}`;
  }

  const AV_TABS = [
    ['rosto', 'Rosto', [['skin', 'Pele', 'color'], ['eyes', 'Olhos'], ['mouth', 'Boca'], ['beard', 'Barba']]],
    ['cabelo', 'Cabelo', [['hair', 'Estilo'], ['hairColor', 'Cor', 'color']]],
    ['roupa', 'Roupa', [['top', 'Peça'], ['topColor', 'Cor', 'color'], ['jewel', 'Joias']]],
    ['cabeca', 'Chapéu e óculos', [['hat', 'Chapéu'], ['hatColor', 'Cor do chapéu', 'color'], ['glasses', 'Óculos']]],
    ['fundo', 'Fundo e efeitos', [['bg', 'Fundo'], ['bgColor', 'Cor do fundo', 'color'], ['aura', 'Efeito'], ['frame', 'Moldura']]],
  ];

  function renderAvatarEditor() {
    const p = profileOf(ui.avatarName);
    const ctx = ctxOf(p);
    const lv = ctx.level;
    const c = p.char;
    const tab = AV_TABS.find((t) => t[0] === ui.avTab) || AV_TABS[0];
    const s = p.stats;
    const acc = s.plays ? Math.round((s.hits / s.plays) * 100) : 0;
    const partRow = ([part, label, type]) => {
      if (type === 'color') {
        return `<h2>${label}</h2><div class="swatches">${CH.COLOR_PARTS[part].map((col) => {
          const req = (CH.COLOR_REQ[part] || {})[col] || 1;
          const ok = CH.unlocked(req, ctx);
          return `<button class="sw ${c[part] === col ? 'on' : ''}" style="--sw:${col}" data-action="${ok ? 'av-set' : 'av-locked'}" data-part="${part}" data-value="${col}" ${ok ? '' : `aria-disabled="true" data-req="${esc(reqLabel(req))}"`} title="${ok ? '' : esc(reqLabel(req))}">${ok ? '' : '🔒'}</button>`;
        }).join('')}</div>`;
      }
      return `<h2>${label}</h2><div class="parts">${CH.PARTS[part].map(([id, name, req]) => {
        const ok = CH.unlocked(req, ctx);
        const preview = Object.assign({}, c, { [part]: id });
        const thumb = part === 'frame'
          ? `<span class="av av-md" data-frame="${esc(id)}">${CH.render(c)}</span>`
          : CH.render(preview);
        return `<button class="part ${c[part] === id ? 'on' : ''} ${ok ? '' : 'locked'}" data-action="${ok ? 'av-set' : 'av-locked'}" data-part="${part}" data-value="${esc(id)}" ${ok ? '' : `aria-disabled="true" data-req="${esc(reqLabel(req))}"`}>
          <span class="part-art">${thumb}</span><span class="part-name">${esc(name)}</span>${ok ? '' : `<span class="part-lock">🔒 ${esc(reqLabel(req))}</span>`}</button>`;
      }).join('')}</div>`;
    };
    // Próximos itens que o nível libera
    const next = [];
    Object.entries(CH.PARTS).forEach(([part, items]) => items.forEach(([id, name, req]) => { if (typeof req === 'number' && req > lv) next.push([req, name]); }));
    next.sort((a, b) => a[0] - b[0]);
    const nextLv = next.length ? next[0][0] : null;
    return `
      <section class="card av-editor">
        <div class="head-row"><button class="btn ghost small" data-action="close-avatar">← Voltar</button><button class="btn small" data-action="av-random">Aleatório</button></div>
        <div class="av-hero">
          ${avatar(p.name, 'xl')}
          <div>
            <h1>${esc(p.name)}</h1>
            <p class="av-title">${esc(titleName(p))}</p>
            <div class="meter thin"><div class="meter-fill" style="width:${Math.round(levelProgress(p.xp) * 100)}%"></div></div>
            <p class="muted small">Nível ${lv} · ${p.xp} XP${lv < LEVELS.length ? ` · faltam ${LEVELS[lv] - p.xp} XP para o nível ${lv + 1}` : ' · nível máximo'}</p>
            ${nextLv ? `<p class="small">No nível ${nextLv} libera: <b>${esc(next.filter((x) => x[0] === nextLv).map((x) => x[1]).join(', '))}</b></p>` : ''}
          </div>
        </div>
        <div class="stats">
          <div><b>${s.hits}</b><small>acertos</small></div>
          <div><b>${acc}%</b><small>precisão</small></div>
          <div><b>${s.wins}</b><small>vitórias</small></div>
          <div><b>${s.games}</b><small>partidas</small></div>
          <div><b>${s.bestStreak}</b><small>melhor sequência</small></div>
          <div><b>${s.djs}</b><small>vezes de DJ</small></div>
        </div>
        <p class="muted small">Acertos por modo: instrumental ${s.introHits} · 30s ${s.s30Hits} · música toda ${s.fullHits} · capa ${s.coverHits} · foto ${s.artistHits} · clipe ${s.videoHits}</p>
      </section>

      <section class="card">
        <div class="av-tabs" role="tablist">${AV_TABS.map(([id, label]) => `<button class="${tab[0] === id ? 'on' : ''}" data-action="av-tab" data-tab="${id}" role="tab">${label}</button>`).join('')}<button class="${ui.avTab === 'titulos' ? 'on' : ''}" data-action="av-tab" data-tab="titulos" role="tab">Títulos</button></div>
        ${ui.avTab === 'titulos' ? `
          <div class="titles">
            ${TITLES.map((t) => {
              const has = ctx.titles.includes(t[0]);
              return `<button class="title-opt ${p.title === t[0] ? 'on' : ''}" data-action="${has ? 'av-title' : 'noop'}" data-value="${t[0]}" ${has ? '' : 'aria-disabled="true"'}><b>${has ? '' : '🔒 '}${esc(t[1])}</b><small>${esc(t[2])}</small></button>`;
            }).join('')}
          </div>
          <p class="muted small">Alguns títulos também liberam itens: Fone (DJ da Galera), Coroa (Lenda da Festa), Grillz e Camisa 10 (Campeão da Noite) e outros.</p>` : tab[2].map(partRow).join('')}
        ${ui.avNote ? `<p class="note">${esc(ui.avNote)}</p>` : ''}
        <p class="muted small">XP: acertar +${XP.hit}, tentar +${XP.play}, ser DJ +${XP.dj}, jogar uma partida +${XP.game}, vencer +${XP.win}.</p>
      </section>`;
  }

  // ---------- Modos visuais: capa, foto do artista e videoclipe sem som ----------
  const PIX = [5, 8, 12, 18, 28, 44, 70, 0]; // tamanho do pixel em blocos (0 = imagem nítida)
  const imgCache = {};
  function isImageMode() { return game.mode === 'cover' || game.mode === 'artist'; }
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
    const lv = c.level || 0;
    const ask = game.mode === 'artist' ? 'quem é?' : 'que música é essa?';
    return `
      <section class="card play">
        <p class="eyebrow">${MODES[game.mode].name}${driver ? '' : ' · DJ: ' + esc(dj().name)}</p>
        <h1>${isSolo() ? ask[0].toUpperCase() + ask.slice(1) : esc(guesser().name) + ', ' + ask}</h1>
        ${driver && !isSolo() ? `<div class="dj-secret"><small>Só o DJ vê:</small> ${esc(c.title)}</div>` : ''}
        <div class="pix-wrap"><canvas id="pix" width="480" height="480" aria-label="Imagem pixelada"></canvas></div>
        <p id="pix-err" class="error" hidden>Não consegui carregar a imagem.</p>
        <div class="meter"><div class="meter-fill" style="width:${Math.round((lv / (PIX.length - 1)) * 100)}%"></div></div>
        <p class="clock"><span>Nitidez ${lv + 1} de ${PIX.length}</span><span class="muted">${c.auto && lv < PIX.length - 1 ? 'clareando sozinho' : ''}</span></p>
        ${driver ? `
          <div class="btn-row">
            <button class="btn primary" data-action="pix-more" ${lv >= PIX.length - 1 ? 'disabled' : ''}>Mais nítido</button>
            <button class="btn" data-action="pix-auto">${c.auto ? 'Parar' : 'Clarear sozinho'}</button>
          </div>
          <button class="btn reveal big" data-action="reveal">Revelar resposta</button>` : ''}
      </section>`;
  }

  function imageLoop() {
    const c = game.current;
    if (!c || !c.auto || (c.level || 0) >= PIX.length - 1) return;
    const now = Date.now();
    if (!c.stepAt) c.stepAt = now;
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
    if (!image) throw new Error('Essa música não tem capa. Escolha outra.');
    return Object.assign({}, track, { image, level: 0, auto: true });
  }

  // ---------- Ações ----------
  function go(screen) { if (screen === 'end') recordGameEnd(); game.screen = screen; saveGame(); render(); window.scrollTo(0, 0); }

  function validatePlayers() {
    if (game.artistMode === 'random' && !genreOnly()) game.players.forEach((p, i) => { if (!p.artist.trim()) rollArtist(i); });
    const ps = game.players.map((p) => ({ ...p, name: p.name.trim(), artist: p.artist.trim() }));
    if (ps.length < 1) return 'Precisa de pelo menos 1 jogador.';
    const noName = ps.findIndex((p) => !p.name);
    if (noName >= 0) return `Falta o nome do jogador ${noName + 1}.`;
    const names = ps.map((p) => norm(p.name));
    if (new Set(names).size !== names.length) return 'Tem dois jogadores com o mesmo nome.';
    const noArtist = ps.find((p) => !p.artist);
    if (noArtist && !genreOnly()) return `${noArtist.name} ainda não tem artista.`;
    if (game.mode === 'video' && !settings.ytKey) return 'O modo videoclipe usa o YouTube. Coloque a chave do YouTube em Ajustes.';
    if (game.mode === 'cover' && game.source === 'local') return 'A pasta de músicas não tem capas. Para o modo capa, use Deezer, YouTube ou Spotify.';
    if (game.source === 'spotify' && !Sources.spotify.connected()) return 'Conecte o Spotify em Ajustes primeiro.';
    if (game.source === 'youtube' && !settings.ytKey) return 'Para usar o YouTube, coloque a chave nas Ajustes ou troque a fonte das músicas.';
    if (game.source === 'local' && !Sources.local.tracks.length) return 'A pasta de músicas está vazia. Veja as Ajustes.';
    game.players = ps;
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
      const src = game.source;
      for (const a of shuffle(artistPool()).slice(0, 5)) {
        try {
          const ts = (await Sources[src].getTracks({ artist: a }, settings.ytKey)).filter((t) => t.coverBig || t.cover);
          if (ts.length) return ts;
        } catch (e) { /* tenta outro artista */ }
      }
      throw new Error(window.ADOS_PREVIEW && src !== 'demo' ? 'A prévia não acessa a internet. Use "Músicas de demonstração".' : 'Não achei capas nesse gênero. Confira a internet ou escolha outro gênero.');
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
      game.playback = null;
      return go('play');
    }
    const m = markFor(track.key);
    game.current = Object.assign({}, track, { mutes: m.mutes.slice(), vocal: m.vocal });
    game.playback = null;
    playState = newPlayState();
    player = playerFor(track);
    bindPlayer(player);
    go('play');
    try {
      await player.load(track);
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
      s.label = 'Tocando';
    } catch (e) {
      s.error = 'O navegador bloqueou o som. Toque em ▶ de novo.';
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
    playState.label = label;
    publish('paused');
    if (game.screen === 'play') render();
  }

  function applyDriverMute() {
    const s = playState;
    if (!s || !game.current) return false;
    const muted = s.holding || (game.mode === 'full' && inRanges(player.time(), game.current.mutes));
    player.setMuted(muted || !settings.sound || game.mode === 'video');
    if (muted !== s.muted) {
      s.muted = muted;
      if (s.playing) publish('playing');
    }
    return muted;
  }

  // Quem só escuta acompanha o que o DJ está tocando
  function followerSync() {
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
      const pulse = document.querySelector('.pulse');
      if (pulse) pulse.classList.toggle('on', !!pb && pb.status === 'playing');
    }
    const fill = document.getElementById('meter-fill');
    const clock = document.getElementById('clock');
    if (fill) fill.style.width = dur ? Math.min(100, (t / dur) * 100) + '%' : '0%';
    if (clock) clock.textContent = fmt(t) + (dur ? ' / ' + fmt(dur) : '');
    if (label != null) { const l = document.getElementById('state-label'); if (l) l.textContent = label; }
  }

  function loop() {
    if (game.screen === 'battle') { battleAudioLoop(); return; }
    if (game.screen === 'play' && isImageMode()) { if (isDriver()) imageLoop(); return; }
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
    if (game.turn >= totalTurns()) go('end');
    else go('turn');
  }

  const actions = {
    home() { if (ui.settingsOpen) return actions['close-settings'](); if (ui.avatarName != null) return actions['close-avatar'](); window.scrollTo(0, 0); },
    settings() { ui.settingsOpen = true; render(); window.scrollTo(0, 0); },
    theme() { Theme.toggle(); },
    'close-settings'() { ui.settingsOpen = false; render(); },
    'add-player'() { setCount(game.players.length + 1); saveGame(); render(); },
    remove(el) { game.players.splice(+el.dataset.i, 1); saveGame(); render(); },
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
    reveal() { stopAudio(); game.playback = null; go('result'); },
    'back-play'() { playState = null; go('play'); },
    answer(el) {
      const ok = el.dataset.ok === '1';
      const g = guesser();
      if (ok) g.score += 1;
      recordAnswer(g.name, dj().name, ok);
      if (!game.played.includes(game.current.key)) game.played.push(game.current.key);
      game.history.push({ turn: game.turn, dj: dj().name, guesser: g.name, title: game.current.title, ok });
      if (game.goal === 'points' && g.score >= game.target) { stopAudio(); game.current = null; return go('end'); }
      nextTurn();
    },
    rematch() { game.players.forEach((p) => { p.score = 0; }); game.turn = 0; game.recorded = false; game.history = []; game.played = []; go('turn'); },
    'new-game'() {
      const old = game;
      game = newGame();
      Object.assign(game, { mode: old.mode, rounds: old.rounds, target: old.target, goal: old.goal, source: old.source, artistMode: old.artistMode, genre: old.genre, bcfg: old.bcfg, profiles: old.profiles });
      go('setup');
    },
    'edit-avatar'(el) {
      const pl = game.players[+el.dataset.i];
      if (!pl.name.trim()) { ui.error = 'Escreva o nome antes de montar o personagem.'; return render(); }
      ui.error = ''; ui.avNote = ''; ui.avatarName = pl.name.trim(); render(); window.scrollTo(0, 0);
    },
    'open-char'(el) { ui.error = ''; ui.avNote = ''; ui.avatarName = el.dataset.name; render(); window.scrollTo(0, 0); },
    'char-new'() {
      const v = (ui.newChar || '').trim();
      if (!v) { ui.error = 'Escreva um nome.'; return render(); }
      ui.error = ''; ui.newChar = '';
      profileOf(v); saveProfiles(); saveGame();
      ui.avatarName = v; ui.avNote = ''; render(); window.scrollTo(0, 0);
    },
    'close-avatar'() { ui.avatarName = null; ui.avNote = ''; render(); },
    'av-tab'(el) { ui.avTab = el.dataset.tab; ui.avNote = ''; render(); },
    'av-locked'(el) { ui.avNote = `Esse item libera com: ${el.dataset.req}.`; render(); },
    'av-set'(el) {
      const p = profileOf(ui.avatarName);
      p.char = Object.assign({}, p.char, { [el.dataset.part]: el.dataset.value });
      ui.avNote = ''; saveProfiles(); saveGame(); render();
    },
    'av-random'() {
      const p = profileOf(ui.avatarName);
      p.char = CH.random(null, ctxOf(p));
      saveProfiles(); saveGame(); render();
    },
    'av-title'(el) { profileOf(ui.avatarName).title = el.dataset.value; saveProfiles(); saveGame(); render(); },
    noop() {},
    'pix-more'() { const c = game.current; c.level = Math.min(PIX.length - 1, (c.level || 0) + 1); c.stepAt = Date.now(); saveGame(); render(); },
    'pix-auto'() { const c = game.current; c.auto = !c.auto; c.stepAt = Date.now(); saveGame(); render(); },
    'sp-login'() { Sources.spotify.login().catch((e) => { ui.error = e.message; render(); }); },
    'sp-logout'() { Sources.spotify.logout(); render(); },
    kind(el) {
      ui.error = ''; ui.avatarName = null;
      if (el.dataset.kind === 'chars') { ui.page = 'chars'; return render(); }
      ui.page = null; game.kind = el.dataset.kind; saveGame(); render();
    },
    'battle-start'() { buildBattle(); },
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
    const fn = actions[el.dataset.action];
    if (fn) { e.preventDefault(); fn(el); }
  });

  document.addEventListener('input', (e) => {
    const el = e.target;
    const f = el.dataset.field;
    if (!f) return;
    if (f === 'name' || f === 'artist') {
      game.players[+el.dataset.i][f] = el.value;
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
    } else if (f === 'b-artists') {
      game.bcfg.artists = el.value;
      saveGame();
    } else if (f === 'spClient') {
      Sources.spotify.setClientId(el.value);
    } else if (f === 'ytKey') {
      settings.ytKey = el.value.trim();
      saveSettings();
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.name === 'mode') { game.mode = el.value; saveGame(); render(); return; }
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
    else if (f === 'theme') { Theme.set(el.value); }
    else if (f === 'me') { settings.me = el.value; saveSettings(); render(); }
    else if (f === 'sound') {
      settings.sound = el.checked; saveSettings();
      if (!settings.sound && !isDriver()) stopAudio();
      if (isDriver() && playState) applyDriverMute();
    } else if (f === 'folder' || f === 'files') {
      Sources.local.setFiles(el.files);
      Object.keys(trackCache).forEach((k) => { if (k.startsWith('local|')) delete trackCache[k]; });
      if (Sources.local.tracks.length) { game.source = 'local'; game.genre = ''; saveGame(); }
      render();
    }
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
  window.__adivinha = { get game() { return game; }, get marks() { return marks; }, get settings() { return settings; }, Net, actions, render };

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
