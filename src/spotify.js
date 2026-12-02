/* Spotify Premium: login (PKCE), busca de músicas e tocador do Web Playback SDK.
   Só funciona aberto pelo Jogar.bat (http://127.0.0.1), porque o Spotify exige endereço seguro. */
(function () {
  'use strict';
  const LS = 'ados.spotify';
  const SCOPES = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state';
  const S = { clientId: '', token: null, refresh: null, exp: 0 };
  try { Object.assign(S, JSON.parse(localStorage.getItem(LS) || '{}')); } catch (e) { /* sem armazenamento */ }
  function save() {
    try { localStorage.setItem(LS, JSON.stringify({ clientId: S.clientId, token: S.token, refresh: S.refresh, exp: S.exp })); } catch (e) { /* ignora */ }
  }
  function redirectUri() { return location.origin + location.pathname; }
  function randomHex(n) {
    const a = new Uint8Array(n);
    crypto.getRandomValues(a);
    return Array.from(a, (b) => ('0' + b.toString(16)).slice(-2)).join('');
  }
  async function challenge(v) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
    return btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function setTokens(j) {
    S.token = j.access_token;
    if (j.refresh_token) S.refresh = j.refresh_token;
    S.exp = Date.now() + (j.expires_in || 3600) * 1000;
    save();
  }
  async function tokenRequest(params) {
    const r = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(params),
    });
    const j = await r.json().catch(() => ({}));
    if (!j.access_token) throw new Error('Spotify: ' + (j.error_description || j.error || 'não autorizou'));
    setTokens(j);
  }

  const Api = {
    id: 'spotify',
    get clientId() { return S.clientId; },
    setClientId(v) { S.clientId = (v || '').trim(); save(); },
    // O Spotify só aceita endereço seguro: http://127.0.0.1 (Jogar.bat) ou https
    available() { return location.protocol !== 'file:' && window.isSecureContext && !!(window.crypto && crypto.subtle); },
    connected() { return !!S.refresh; },
    redirectUri,
    deviceId: null,
    player: null,
    active: null, // SpotifyPlayer em uso
    async login() {
      if (!S.clientId) throw new Error('Cole o Client ID do seu app do Spotify primeiro.');
      const v = randomHex(48);
      sessionStorage.setItem('ados.pkce', v);
      const p = new URLSearchParams({
        client_id: S.clientId, response_type: 'code', redirect_uri: redirectUri(),
        code_challenge_method: 'S256', code_challenge: await challenge(v), scope: SCOPES,
      });
      location.href = 'https://accounts.spotify.com/authorize?' + p;
    },
    async handleRedirect() {
      const q = new URLSearchParams(location.search);
      if (!q.get('code') && !q.get('error')) return false;
      history.replaceState(null, '', redirectUri());
      if (q.get('error')) throw new Error('O Spotify não autorizou (' + q.get('error') + ').');
      await tokenRequest({
        grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri(),
        client_id: S.clientId, code_verifier: sessionStorage.getItem('ados.pkce') || '',
      });
      return true;
    },
    logout() {
      S.token = null; S.refresh = null; S.exp = 0; save();
      if (Api.player) { try { Api.player.disconnect(); } catch (e) { /* ignora */ } }
      Api.player = null; Api.deviceId = null; ready = null;
    },
    async token() {
      if (S.token && Date.now() < S.exp - 60000) return S.token;
      if (!S.refresh) throw new Error('Conecte o Spotify em Ajustes.');
      try {
        await tokenRequest({ grant_type: 'refresh_token', refresh_token: S.refresh, client_id: S.clientId });
      } catch (e) {
        Api.logout();
        throw new Error('A conexão com o Spotify expirou. Conecte de novo em Ajustes.');
      }
      return S.token;
    },
    async api(path, opt) {
      const t = await Api.token();
      const r = await fetch('https://api.spotify.com/v1' + path, Object.assign({}, opt, { headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' } }));
      if (r.status === 204 || r.status === 202) return null;
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error('Spotify: ' + ((j && j.error && (j.error.message || j.error)) || r.status));
      return j;
    },
    async getTracks(pl) {
      const q = encodeURIComponent(`artist:"${pl.artist}"`);
      const out = [];
      const seen = new Set();
      let offset = 0;
      for (let page = 0; page < 4; page++) {
        let j;
        try { j = await Api.api(`/search?type=track&market=from_token&limit=50&offset=${offset}&q=${q}`); }
        catch (e) {
          if (page > 0) break;
          j = await Api.api(`/search?type=track&market=from_token&limit=10&q=${q}`); // apps novos podem ter limite menor
        }
        const items = (j && j.tracks && j.tracks.items) || [];
        items.forEach((t) => {
          const k = t.name.toLowerCase().replace(/\s*[-(\[].*$/, '').trim();
          if (seen.has(k)) return;
          seen.add(k);
          const imgs = (t.album && t.album.images) || [];
          out.push({
            key: 'sp:' + t.id, source: 'spotify', uri: t.uri, title: t.name,
            artist: t.artists.map((a) => a.name).join(', '),
            cover: (imgs[1] || imgs[0] || {}).url || '', coverBig: (imgs[0] || {}).url || '',
            duration: (t.duration_ms || 0) / 1000,
          });
        });
        if (!j || !j.tracks || !j.tracks.next) break;
        offset += items.length;
      }
      if (!out.length) throw new Error(`Não achei "${pl.artist}" no Spotify.`);
      return out;
    },
    async artistAlbums(name) {
      const j = await Api.api(`/search?type=artist&limit=1&q=${encodeURIComponent(name)}`);
      const a = j && j.artists && j.artists.items[0];
      if (!a) return [];
      const seen = new Set();
      const out = [];
      let url = `/artists/${a.id}/albums?include_groups=album,single&market=from_token&limit=50`;
      for (let page = 0; page < 3 && url; page++) {
        let r;
        try { r = await Api.api(url); } catch (e) { if (page) break; r = await Api.api(`/artists/${a.id}/albums?include_groups=album&limit=10`); }
        (r.items || []).forEach((x) => {
          const k = x.name.replace(/\s*[([].*?[)\]]/g, '').toLowerCase().trim();
          if (seen.has(k)) return;
          seen.add(k);
          out.push({ id: 'sp:' + x.id, spId: x.id, source: 'spotify', title: x.name, artist: a.name, cover: ((x.images || [])[0] || {}).url || '', year: (x.release_date || '').slice(0, 4), kind: Sources.releaseKind(x.album_type, x.total_tracks || 0) });
        });
        url = r.next ? r.next.replace('https://api.spotify.com/v1', '') : null;
      }
      return out;
    },
    async albumTopTrack(spId) {
      const r = await Api.api(`/albums/${spId}/tracks?limit=50&market=from_token`);
      const items = (r && r.items) || [];
      if (!items.length) return null;
      let best = items[0];
      try {
        const full = await Api.api(`/tracks?market=from_token&ids=${items.slice(0, 50).map((t) => t.id).join(',')}`);
        const ranked = ((full && full.tracks) || []).filter(Boolean).sort((x, y) => (y.popularity || 0) - (x.popularity || 0));
        if (ranked[0] && ranked[0].popularity) best = ranked[0];
      } catch (e) { /* sem popularidade: usa a primeira faixa */ }
      return { key: 'sp:' + best.id, source: 'spotify', uri: best.uri, title: best.name, duration: (best.duration_ms || 0) / 1000 };
    },
    ensurePlayer() {
      if (ready) return ready;
      ready = new Promise((resolve, reject) => {
        const start = () => {
          const p = new window.Spotify.Player({ name: 'Adivinha o Som', getOAuthToken: (cb) => { Api.token().then(cb, () => {}); }, volume: window.Players.volume() });
          const fail = (msg) => ({ message }) => { ready = null; reject(new Error(msg + (message ? ' (' + message + ')' : ''))); };
          p.addListener('ready', ({ device_id: id }) => { Api.deviceId = id; Api.player = p; resolve(p); });
          p.addListener('not_ready', () => { Api.deviceId = null; });
          p.addListener('initialization_error', fail('Este navegador não consegue tocar o Spotify.'));
          p.addListener('authentication_error', fail('O Spotify recusou o login. Conecte de novo em Ajustes.'));
          p.addListener('account_error', fail('Precisa de Spotify Premium para tocar.'));
          p.addListener('player_state_changed', (st) => { if (Api.active) Api.active._onState(st); });
          p.connect();
          setTimeout(() => reject(new Error('O Spotify demorou para responder.')), 15000);
        };
        if (window.Spotify && window.Spotify.Player) return start();
        window.onSpotifyWebPlaybackSDKReady = start;
        const s = document.createElement('script');
        s.src = 'https://sdk.scdn.co/spotify-player.js';
        s.onerror = () => { ready = null; reject(new Error('Não consegui carregar o Spotify. Confira a internet.')); };
        document.head.appendChild(s);
      });
      return ready;
    },
  };
  let ready = null;

  // Tocador com a mesma interface dos outros (load, play, pause, seek, time...)
  class SpotifyPlayer {
    constructor() { if (window.Players.register) window.Players.register(this); this.uri = null; this.started = false; this.st = { paused: true, pos: 0 }; this.stamp = 0; this.dur = 0; this.pending = 0; this.muted = false; this.onEnded = null; this.onError = null; }
    _set(paused, pos) { this.st = { paused, pos }; this.stamp = performance.now(); }
    _onState(s) {
      if (!s || !s.track_window || !s.track_window.current_track || s.track_window.current_track.uri !== this.uri) return;
      const wasPlaying = !this.st.paused;
      this._set(s.paused, s.position / 1000);
      if (wasPlaying && s.paused && s.position === 0 && this.onEnded) this.onEnded();
    }
    async load(track) {
      Api.active = this;
      this.uri = track.uri; this.started = false; this.pending = 0; this.dur = track.duration || 0;
      this._set(true, 0);
      await Api.ensurePlayer();
    }
    async play() {
      await Api.ensurePlayer();
      try { if (Api.player.activateElement) await Api.player.activateElement(); } catch (e) { /* ignora */ }
      Api.active = this;
      if (!this.started) {
        await Api.api(`/me/player/play?device_id=${Api.deviceId}`, { method: 'PUT', body: JSON.stringify({ uris: [this.uri], position_ms: Math.round(this.pending * 1000) }) });
        this.started = true;
        this._set(false, this.pending);
      } else {
        await Api.player.resume();
        this._set(false, this.time());
      }
      if (this.muted) Api.player.setVolume(0).catch(() => {});
    }
    pause() {
      if (Api.player && this.started) Api.player.pause().catch(() => {});
      this._set(true, this.time());
    }
    seek(s) {
      s = Math.max(0, s);
      if (!this.started) { this.pending = s; this._set(true, s); return; }
      Api.player.seek(Math.round(s * 1000)).catch(() => {});
      this._set(this.st.paused, s);
    }
    time() { return this.st.paused ? this.st.pos : this.st.pos + (performance.now() - this.stamp) / 1000; }
    duration() { return this.dur; }
    isPlaying() { return !this.st.paused; }
    setMuted(m) {
      if (m === this.muted) return;
      this.muted = m;
      if (Api.player) Api.player.setVolume(m ? 0 : window.Players.volume()).catch(() => {});
    }
    applyVolume() { if (Api.player && !this.muted) Api.player.setVolume(window.Players.volume()).catch(() => {}); }
    stop() { if (this.isPlaying()) this.pause(); }
  }

  Sources.spotify = Api;
  window.Players.SpotifyPlayer = SpotifyPlayer;
})();
