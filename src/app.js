/* Adivinha o Som: jogo de festa para adivinhar músicas num celular ligado na caixinha de som. */
(function () {
  'use strict';

  const $app = document.getElementById('app');
  const $ytHolder = document.getElementById('yt-holder');

  // ---------- Persistência ----------
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* modo anônimo: segue sem salvar */ }
    },
  };

  const MODES = {
    intro: {
      name: 'Só o instrumental',
      emoji: '🥁',
      desc: 'Toca do começo e para quando a voz entra. O DJ aperta "Começou a cantar!" e o app lembra o ponto para a próxima vez.',
    },
    '30s': {
      name: 'Primeiros 30 segundos',
      emoji: '⏱️',
      desc: 'Toca 30 segundos e para sozinho.',
    },
    full: {
      name: 'Música toda, com censura',
      emoji: '🤐',
      desc: 'Toca a música inteira. O DJ segura o botão de abafar quando cantam o nome da música e pode pular partes.',
    },
  };

  const defaultSettings = { source: 'deezer', ytKey: '', introMax: 20 };
  let settings = Object.assign({}, defaultSettings, store.get('ados.settings', {}));
  let marks = store.get('ados.marks', {}); // { trackKey: { vocal: segundos, mutes: [[ini, fim], ...] } }

  function newGame() {
    return {
      screen: 'setup',
      players: [
        { name: '', artist: '', score: 0 },
        { name: '', artist: '', score: 0 },
      ],
      mode: 'intro',
      rounds: 3, // vezes que cada um adivinha; 0 = sem fim
      turn: 0,
      played: [],
      current: null,
      history: [],
    };
  }

  let game = store.get('ados.game', null) || newGame();
  if (['pick', 'play', 'result'].includes(game.screen)) game.screen = 'turn';
  let ui = { loading: false, error: '', tracks: null, filter: '', prevScreen: null };
  const trackCache = {};

  function saveGame() { store.set('ados.game', game); }
  function saveSettings() { store.set('ados.settings', settings); }
  function saveMarks() { store.set('ados.marks', marks); }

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
  function activePlayers() { return game.players; }
  function djIndex() { return game.turn % game.players.length; }
  function guesserIndex() { return (game.turn + 1) % game.players.length; }
  function totalTurns() { return game.rounds > 0 ? game.rounds * game.players.length : Infinity; }
  function markFor(key) { return marks[key] || (marks[key] = { vocal: null, mutes: [] }); }

  // ---------- Tocador ----------
  const audioPlayer = new Players.AudioFilePlayer();
  const ytPlayer = new Players.YouTubePlayer();
  let player = null;
  let tick = null;
  let playState = null;

  function playerFor(track) { return track.source === 'youtube' ? ytPlayer : audioPlayer; }

  function stopAudio() {
    if (tick) { clearInterval(tick); tick = null; }
    audioPlayer.stop();
    ytPlayer.stop();
    if (playState) { playState.playing = false; playState.holding = false; }
  }

  // ---------- Telas ----------
  function render() {
    const screens = { setup: renderSetup, turn: renderTurn, pick: renderPick, play: renderPlay, result: renderResult, end: renderEnd, settings: renderSettings };
    $app.innerHTML = (screens[game.screen] || renderSetup)();
    // O iframe do YouTube nunca muda de lugar no DOM (mover recarrega o vídeo); só aparece ou some.
    $ytHolder.classList.toggle('show', game.screen === 'play' && !!game.current && game.current.source === 'youtube');
    afterRender();
  }

  function scoreboard(highlight) {
    const ps = game.players.map((p, i) => ({ p, i }));
    return `<ol class="scoreboard">${ps.map(({ p, i }) => `
      <li class="${highlight && highlight.includes(i) ? 'hl' : ''}">
        <span class="sb-name">${esc(p.name)}</span>
        <span class="sb-artist">${esc(p.artist)}</span>
        <span class="sb-score">${p.score}</span>
      </li>`).join('')}</ol>`;
  }

  function renderSetup() {
    const ps = game.players;
    return `
      <section class="card">
        <h1>Quem vai jogar?</h1>
        <p class="muted">Coloque na ordem da roda. Cada um escolhe um artista. Na sua vez você é o DJ e toca uma música do artista de quem vem <b>depois</b> de você, que tenta adivinhar.</p>
        <div class="players">
          ${ps.map((p, i) => `
            <div class="player-row">
              <span class="order">${i + 1}</span>
              <div class="player-fields">
                <input type="text" placeholder="Nome" value="${esc(p.name)}" data-field="name" data-i="${i}" maxlength="24" autocomplete="off">
                <input type="text" placeholder="Artista escolhido" value="${esc(p.artist)}" data-field="artist" data-i="${i}" maxlength="60" autocomplete="off">
              </div>
              <div class="row-btns">
                <button class="mini" data-action="up" data-i="${i}" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>▲</button>
                <button class="mini" data-action="down" data-i="${i}" aria-label="Descer" ${i === ps.length - 1 ? 'disabled' : ''}>▼</button>
                <button class="mini danger" data-action="remove" data-i="${i}" aria-label="Remover" ${ps.length <= 2 ? 'disabled' : ''}>✕</button>
              </div>
            </div>`).join('')}
        </div>
        <button class="btn ghost" data-action="add-player">+ Adicionar jogador</button>
        ${ps.length >= 2 ? `<p class="order-preview">${ps.map((p) => esc(p.name || '?')).join(' → ')} → ${esc(ps[0].name || '?')}</p>` : ''}
      </section>

      <section class="card">
        <h2>Modo de jogo</h2>
        <div class="modes">
          ${Object.entries(MODES).map(([id, m]) => `
            <label class="mode ${game.mode === id ? 'on' : ''}">
              <input type="radio" name="mode" value="${id}" ${game.mode === id ? 'checked' : ''}>
              <span class="mode-emoji">${m.emoji}</span>
              <span><b>${m.name}</b><small>${m.desc}</small></span>
            </label>`).join('')}
        </div>
        ${sourceNote()}
      </section>

      <section class="card">
        <h2>Partida</h2>
        <label class="field">Cada um adivinha
          <select data-field="rounds">
            ${[1, 2, 3, 5, 8, 10, 0].map((n) => `<option value="${n}" ${game.rounds === n ? 'selected' : ''}>${n === 0 ? 'sem limite' : n + (n === 1 ? ' vez' : ' vezes')}</option>`).join('')}
          </select>
        </label>
        <label class="field">Músicas vêm do
          <select data-field="source">
            <option value="deezer" ${settings.source === 'deezer' ? 'selected' : ''}>Deezer (prévias, sem cadastro)</option>
            <option value="youtube" ${settings.source === 'youtube' ? 'selected' : ''}>YouTube (música inteira)</option>
          </select>
        </label>
        ${settings.source === 'youtube' && !settings.ytKey ? `<p class="warn">Falta a chave do YouTube. <button class="link" data-action="settings">Colocar agora</button></p>` : ''}
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        <button class="btn primary big" data-action="start">Começar 🎉</button>
      </section>`;
  }

  function sourceNote() {
    if (settings.source === 'youtube') return '';
    if (game.mode === 'intro') return `<p class="note">ℹ️ No Deezer só existe uma prévia de 30s, e ela nem sempre é o começo da música. Para o instrumental de verdade, use o YouTube.</p>`;
    if (game.mode === '30s') return `<p class="note">ℹ️ No Deezer toca a prévia oficial de 30s, que costuma ser um trecho do meio. Para os primeiros 30s exatos, use o YouTube.</p>`;
    return `<p class="note">ℹ️ No Deezer só existe a prévia de 30s. Para a música inteira, use o YouTube.</p>`;
  }

  function renderTurn() {
    const dj = game.players[djIndex()];
    const g = game.players[guesserIndex()];
    const n = totalTurns();
    return `
      <section class="card turn">
        <p class="eyebrow">Rodada ${game.turn + 1}${n !== Infinity ? ' de ' + n : ''} · ${MODES[game.mode].emoji} ${MODES[game.mode].name}</p>
        <div class="versus">
          <div><small>DJ</small><b>${esc(dj.name)}</b></div>
          <span class="arrow">🎧 →</span>
          <div><small>Adivinha</small><b>${esc(g.name)}</b></div>
        </div>
        <p class="big-artist">Artista: <b>${esc(g.artist)}</b></p>
        <p class="muted">Passe o celular para <b>${esc(dj.name)}</b>. ${esc(g.name)}, não olhe a tela! 🙈</p>
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        <button class="btn primary big" data-action="open-pick" ${ui.loading ? 'disabled' : ''}>${ui.loading ? 'Buscando músicas…' : 'Escolher a música'}</button>
        <div class="btn-row">
          <button class="btn ghost" data-action="change-artist">Trocar artista de ${esc(g.name)}</button>
          <button class="btn ghost" data-action="skip-turn">Pular vez</button>
        </div>
      </section>
      <section class="card">
        <h2>Placar</h2>
        ${scoreboard([djIndex(), guesserIndex()])}
        <button class="btn ghost small" data-action="end-game">Encerrar partida</button>
      </section>`;
  }

  function renderPick() {
    const g = game.players[guesserIndex()];
    const tracks = ui.tracks || [];
    const f = ui.filter.trim().toLowerCase();
    const list = tracks.filter((t) => !f || t.title.toLowerCase().includes(f));
    const isYt = settings.source === 'youtube';
    return `
      <section class="card">
        <div class="head-row">
          <button class="btn ghost small" data-action="back-turn">← Voltar</button>
          <p class="eyebrow">Só o DJ olha 👀</p>
        </div>
        <h1>${esc(g.artist)}</h1>
        <button class="btn primary big" data-action="random-track" ${tracks.length ? '' : 'disabled'}>🎲 Sortear uma música</button>
        <input type="search" class="search" placeholder="Procurar na lista…" value="${esc(ui.filter)}" data-field="filter" autocomplete="off">
        ${isYt ? `
          <div class="paste">
            <input type="url" placeholder="…ou cole um link do YouTube" data-field="yt-link" autocomplete="off">
            <button class="btn small" data-action="use-link">Usar</button>
          </div>` : ''}
        ${ui.error ? `<p class="error">${esc(ui.error)}</p>` : ''}
        <ul class="tracks">
          ${list.map((t) => {
            const played = game.played.includes(t.key);
            return `<li><button class="track ${played ? 'played' : ''}" data-action="choose" data-key="${esc(t.key)}">
              ${t.cover ? `<img src="${esc(t.cover)}" alt="" loading="lazy">` : '<span class="noimg">♪</span>'}
              <span class="t-title">${esc(t.title)}${played ? ' <em>(já tocou)</em>' : ''}</span>
              ${marks[t.key] && (marks[t.key].vocal != null || marks[t.key].mutes.length) ? '<span class="t-mark" title="Tem marcações salvas">📍</span>' : ''}
            </button></li>`;
          }).join('')}
        </ul>
        ${!list.length ? '<p class="muted">Nada encontrado.</p>' : ''}
      </section>`;
  }

  function renderPlay() {
    const c = game.current;
    const s = playState;
    const mark = markFor(c.key);
    const mode = game.mode;
    let controls = '';
    if (mode === 'intro') {
      const auto = mark.vocal != null;
      controls = `
        <button class="btn hit big" data-action="vocal" ${s.playing ? '' : 'disabled'}>✋ Começou a cantar!</button>
        <p class="muted small">${auto
          ? `Para sozinho em ${mark.vocal.toFixed(1)}s (marcado antes). <button class="link" data-action="clear-vocal">Apagar marca</button>`
          : `Sem marca ainda: para sozinho em ${settings.introMax}s se ninguém apertar.`}</p>`;
    } else if (mode === 'full') {
      controls = `
        <button class="btn hold big ${s.holding ? 'down' : ''}" data-hold="mute">🤐 Segure para abafar</button>
        <div class="btn-row">
          <button class="btn" data-action="seek" data-d="-10">⏪ 10s</button>
          <button class="btn" data-action="seek" data-d="10">10s ⏩</button>
          <button class="btn" data-action="seek" data-d="30">30s ⏩</button>
        </div>
        <p class="muted small">${mark.mutes.length
          ? `${mark.mutes.length} trecho(s) abafado(s) automaticamente. <button class="link" data-action="clear-mutes">Apagar</button>`
          : 'Os trechos que você abafar ficam salvos e são abafados sozinhos na próxima vez.'}</p>`;
    }
    return `
      <section class="card play">
        <p class="eyebrow">${MODES[mode].emoji} ${MODES[mode].name}</p>
        <h1>${esc(game.players[guesserIndex()].name)}, que música é essa?</h1>
        <div class="dj-secret"><small>Só o DJ vê:</small> ${esc(c.title)}</div>
        <div class="meter"><div class="meter-fill" id="meter-fill"></div></div>
        <p class="clock"><span id="clock">0:00</span> <span id="state-label" class="muted">${esc(s.label || '')}</span></p>
        <div class="btn-row">
          <button class="btn primary" data-action="toggle-play">${s.playing ? '⏸ Pausar' : (s.started ? '▶ Continuar' : '▶ Tocar')}</button>
          <button class="btn" data-action="restart">↺ Do começo</button>
        </div>
        ${controls}
        ${s.error ? `<p class="error">${esc(s.error)} <button class="link" data-action="back-pick">Escolher outra</button></p>` : ''}
        <button class="btn reveal big" data-action="reveal">Revelar resposta</button>
      </section>`;
  }

  function renderResult() {
    const c = game.current;
    const g = game.players[guesserIndex()];
    return `
      <section class="card result">
        <p class="eyebrow">A música era…</p>
        ${c.cover ? `<img class="cover" src="${esc(c.cover)}" alt="">` : ''}
        <h1>${esc(c.title)}</h1>
        <p class="muted">${esc(c.artist || g.artist)}</p>
        <p>${esc(g.name)} acertou?</p>
        <div class="btn-row">
          <button class="btn yes big" data-action="answer" data-ok="1">✅ Acertou +1</button>
          <button class="btn no big" data-action="answer" data-ok="0">❌ Errou</button>
        </div>
        <button class="btn ghost small" data-action="back-play">Ouvir de novo</button>
      </section>`;
  }

  function renderEnd() {
    const ranking = game.players.map((p, i) => ({ ...p, i })).sort((a, b) => b.score - a.score);
    const top = ranking[0] ? ranking[0].score : 0;
    const winners = ranking.filter((p) => p.score === top);
    return `
      <section class="card end">
        <p class="eyebrow">Fim de jogo</p>
        <h1>🏆 ${winners.map((w) => esc(w.name)).join(' e ')}</h1>
        <p class="muted">${winners.length > 1 ? 'Empate' : 'Venceu'} com ${top} ponto${top === 1 ? '' : 's'}.</p>
        <ol class="scoreboard final">${ranking.map((p) => `
          <li><span class="sb-name">${esc(p.name)}</span><span class="sb-artist">${esc(p.artist)}</span><span class="sb-score">${p.score}</span></li>`).join('')}</ol>
        <button class="btn primary big" data-action="rematch">Jogar de novo (mesma turma)</button>
        <button class="btn ghost" data-action="new-game">Nova turma</button>
      </section>`;
  }

  function renderSettings() {
    const markCount = Object.values(marks).filter((m) => m.vocal != null || (m.mutes && m.mutes.length)).length;
    return `
      <section class="card">
        <div class="head-row"><button class="btn ghost small" data-action="close-settings">← Voltar</button></div>
        <h1>Configurações</h1>
        <label class="field">Músicas vêm do
          <select data-field="source">
            <option value="deezer" ${settings.source === 'deezer' ? 'selected' : ''}>Deezer (prévias de 30s, sem cadastro)</option>
            <option value="youtube" ${settings.source === 'youtube' ? 'selected' : ''}>YouTube (música inteira)</option>
          </select>
        </label>
        <label class="field">Chave da API do YouTube
          <input type="text" data-field="ytKey" value="${esc(settings.ytKey)}" placeholder="AIza…" autocomplete="off" spellcheck="false">
        </label>
        <details class="help">
          <summary>Como pegar a chave (grátis, uns 3 minutos)</summary>
          <ol>
            <li>Entre em <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener">console.cloud.google.com</a> com sua conta Google.</li>
            <li>Crie um projeto (qualquer nome) e clique em <b>Ativar</b> na "YouTube Data API v3".</li>
            <li>Vá em <b>Credenciais → Criar credenciais → Chave de API</b> e copie a chave.</li>
            <li>Cole aqui. Ela fica salva só neste celular.</li>
          </ol>
          <p class="muted small">A cota grátis dá umas 100 buscas por dia (uma por artista por partida), mais que suficiente para uma noite.</p>
        </details>
        <label class="field">Modo instrumental: parar sozinho depois de
          <select data-field="introMax">
            ${[8, 10, 15, 20, 30, 45].map((n) => `<option value="${n}" ${settings.introMax === n ? 'selected' : ''}>${n} segundos</option>`).join('')}
          </select>
        </label>
        <p class="muted small">Marcações salvas (início da voz e trechos abafados): ${markCount} música(s).
          ${markCount ? '<button class="link" data-action="clear-all-marks">Apagar todas</button>' : ''}</p>
      </section>`;
  }

  // ---------- Ações ----------
  function go(screen) { game.screen = screen; saveGame(); render(); window.scrollTo(0, 0); }

  function validatePlayers() {
    const ps = game.players.map((p) => ({ ...p, name: p.name.trim(), artist: p.artist.trim() }));
    if (ps.length < 2) return 'Precisa de pelo menos 2 jogadores.';
    const noName = ps.findIndex((p) => !p.name);
    if (noName >= 0) return `Falta o nome do jogador ${noName + 1}.`;
    const noArtist = ps.find((p) => !p.artist);
    if (noArtist) return `${noArtist.name} ainda não escolheu o artista.`;
    if (settings.source === 'youtube' && !settings.ytKey) return 'Para usar o YouTube, coloque a chave nas configurações (⚙️) ou troque para o Deezer.';
    game.players = ps;
    return '';
  }

  async function loadTracks() {
    const g = game.players[guesserIndex()];
    const cacheKey = settings.source + '|' + g.artist.toLowerCase();
    if (trackCache[cacheKey]) return trackCache[cacheKey];
    const src = Sources[settings.source];
    const tracks = await src.getTracks(g, settings.ytKey);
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
      go('pick');
    } catch (e) {
      ui.loading = false;
      ui.error = e.message || String(e);
      render();
    }
  }

  async function chooseTrack(track) {
    stopAudio();
    game.current = track;
    playState = { playing: false, started: false, holding: false, holdStart: 0, label: 'Pronto', error: '', stoppedAt: null };
    player = playerFor(track);
    player.onEnded = () => endPlayback('Acabou');
    player.onError = (msg) => { playState.error = msg; playState.playing = false; render(); };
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
    if (game.mode === '30s' && c.source === 'youtube') return 30;
    return null;
  }

  async function startPlayback(fromStart) {
    const s = playState;
    s.error = '';
    try {
      if (fromStart) player.seek(0);
      applyMute();
      await player.play();
      s.playing = true;
      s.started = true;
      s.label = 'Tocando';
    } catch (e) {
      s.error = 'O navegador bloqueou o som. Toque em ▶ de novo.';
      s.playing = false;
    }
    if (!tick) tick = setInterval(onTick, 120);
    render();
  }

  function pausePlayback(label) {
    player.pause();
    playState.playing = false;
    playState.label = label || 'Pausado';
    render();
  }

  function endPlayback(label) {
    player.pause();
    if (tick) { clearInterval(tick); tick = null; }
    playState.playing = false;
    playState.holding = false;
    playState.label = label;
    player.setMuted(false);
    if (game.screen === 'play') render();
  }

  function applyMute() {
    const s = playState;
    if (!s || !game.current) return;
    let muted = s.holding;
    if (game.mode === 'full') {
      const t = player.time();
      const m = markFor(game.current.key);
      if (m.mutes.some(([a, b]) => t >= a && t < b)) muted = true;
    }
    player.setMuted(muted);
    return muted;
  }

  function onTick() {
    if (!playState || !player || game.screen !== 'play') return;
    const t = player.time();
    const limit = limitFor();
    const dur = limit || player.duration() || 30;
    const fill = document.getElementById('meter-fill');
    const clock = document.getElementById('clock');
    if (fill) fill.style.width = Math.min(100, (t / dur) * 100) + '%';
    if (clock) clock.textContent = fmt(t) + (dur ? ' / ' + fmt(dur) : '');
    if (playState.playing && limit != null && t >= limit) {
      endPlayback(game.mode === 'intro' ? '✋ Parou antes da voz' : '⏱️ 30 segundos');
      return;
    }
    const muted = applyMute();
    const label = document.getElementById('state-label');
    if (label && playState.playing) label.textContent = muted ? '🤐 Abafado' : 'Tocando';
  }

  function holdStart() {
    if (!playState || !playState.playing) return;
    playState.holding = true;
    playState.holdStart = player.time();
    applyMute();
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
      m.mutes.push([Math.max(0, a - 0.2), b + 0.2]);
      m.mutes = mergeRanges(m.mutes);
      saveMarks();
    }
    applyMute();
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
    game.turn += 1;
    game.current = null;
    ui.error = '';
    if (game.turn >= totalTurns()) go('end');
    else go('turn');
  }

  const actions = {
    home() { stopAudio(); if (game.screen === 'settings') return actions['close-settings'](); go(game.screen === 'setup' || game.screen === 'end' ? game.screen : 'turn'); },
    settings() {
      if (game.screen === 'settings') return;
      stopAudio();
      ui.prevScreen = ['play', 'result', 'pick'].includes(game.screen) ? 'turn' : game.screen;
      go('settings');
    },
    'close-settings'() { go(ui.prevScreen || 'setup'); },
    'add-player'() { game.players.push({ name: '', artist: '', score: 0 }); saveGame(); render(); focusLast(); },
    remove(el) { game.players.splice(+el.dataset.i, 1); saveGame(); render(); },
    up(el) { const i = +el.dataset.i; [game.players[i - 1], game.players[i]] = [game.players[i], game.players[i - 1]]; saveGame(); render(); },
    down(el) { const i = +el.dataset.i; [game.players[i + 1], game.players[i]] = [game.players[i], game.players[i + 1]]; saveGame(); render(); },
    start() {
      const err = validatePlayers();
      ui.error = err;
      if (err) return render();
      game.players.forEach((p) => { p.score = 0; });
      game.turn = 0;
      game.played = [];
      game.history = [];
      go('turn');
    },
    'open-pick'() { openPick(); },
    'back-turn'() { ui.error = ''; go('turn'); },
    'back-pick'() { stopAudio(); go('pick'); },
    'skip-turn'() { nextTurn(); },
    'change-artist'() {
      const g = game.players[guesserIndex()];
      const v = window.prompt(`Novo artista para ${g.name}:`, g.artist);
      if (v && v.trim()) { g.artist = v.trim(); delete g.artistId; ui.error = ''; saveGame(); render(); }
    },
    'end-game'() { if (window.confirm('Encerrar a partida e ver o resultado?')) go('end'); },
    'random-track'() {
      const fresh = ui.tracks.filter((t) => !game.played.includes(t.key));
      const pool = fresh.length ? fresh : ui.tracks;
      chooseTrack(shuffle(pool)[0]);
    },
    choose(el) { const t = ui.tracks.find((x) => x.key === el.dataset.key); if (t) chooseTrack(t); },
    'use-link'() {
      const input = document.querySelector('[data-field="yt-link"]');
      const id = Sources.youtube.parseLink(input && input.value);
      if (!id) { ui.error = 'Não reconheci esse link do YouTube.'; return render(); }
      ui.error = '';
      chooseTrack({ key: 'yt:' + id, source: 'youtube', videoId: id, title: 'Música do link colado', artist: game.players[guesserIndex()].artist, cover: `https://i.ytimg.com/vi/${id}/mqdefault.jpg` });
    },
    'toggle-play'() {
      const s = playState;
      if (s.playing) return pausePlayback();
      const limit = limitFor();
      const atLimit = limit != null && player.time() >= limit - 0.05;
      startPlayback(!s.started || atLimit);
    },
    restart() { startPlayback(true); },
    seek(el) { player.seek(player.time() + Number(el.dataset.d)); onTick(); },
    vocal() {
      const t = Math.max(0.5, player.time() - 0.3); // desconta o tempo de reação
      const m = markFor(game.current.key);
      m.vocal = Math.round(t * 10) / 10;
      saveMarks();
      endPlayback('✋ Parou antes da voz');
    },
    'clear-vocal'() { markFor(game.current.key).vocal = null; saveMarks(); render(); },
    'clear-mutes'() { markFor(game.current.key).mutes = []; saveMarks(); render(); },
    'clear-all-marks'() { if (window.confirm('Apagar todas as marcações salvas?')) { marks = {}; saveMarks(); render(); } },
    reveal() { stopAudio(); go('result'); },
    'back-play'() { go('play'); },
    answer(el) {
      const ok = el.dataset.ok === '1';
      const g = game.players[guesserIndex()];
      if (ok) g.score += 1;
      if (!game.played.includes(game.current.key)) game.played.push(game.current.key);
      game.history.push({ turn: game.turn, dj: game.players[djIndex()].name, guesser: g.name, title: game.current.title, ok });
      nextTurn();
    },
    rematch() { game.players.forEach((p) => { p.score = 0; }); game.turn = 0; game.history = []; go('turn'); },
    'new-game'() { const old = game; game = newGame(); game.mode = old.mode; game.rounds = old.rounds; go('setup'); },
  };

  function focusLast() {
    const inputs = document.querySelectorAll('[data-field="name"]');
    if (inputs.length) inputs[inputs.length - 1].focus();
  }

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
      const p = game.players[+el.dataset.i];
      p[f] = el.value;
      if (f === 'artist') delete p.artistId;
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
    } else if (f === 'ytKey') {
      settings.ytKey = el.value.trim();
      saveSettings();
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.name === 'mode') { game.mode = el.value; saveGame(); render(); return; }
    const f = el.dataset.field;
    if (f === 'rounds') { game.rounds = +el.value; saveGame(); }
    else if (f === 'source') { settings.source = el.value; saveSettings(); render(); }
    else if (f === 'introMax') { settings.introMax = +el.value; saveSettings(); }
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

  function afterRender() {
    if (game.screen === 'play') onTick();
  }

  // Ganchos para testes automatizados
  window.__adivinha = { get game() { return game; }, get marks() { return marks; }, actions, render };

  render();
})();
