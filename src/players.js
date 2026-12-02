/* Tocadores com a mesma interface: load, play, pause, seek, time, duration, setMuted. */
(function () {
  'use strict';

  // Volume geral do jogo (0 a 1), aplicado em todos os tocadores
  const instances = [];
  let volume = 1;
  function setVolume(v) { volume = Math.max(0, Math.min(1, v)); instances.forEach((p) => p.applyVolume()); }

  class AudioFilePlayer {
    constructor() {
      instances.push(this);
      this.el = new Audio();
      this.el.volume = volume;
      this.el.preload = 'auto';
      this.onEnded = null;
      this.onError = null;
      this.el.addEventListener('ended', () => this.onEnded && this.onEnded());
      this.el.addEventListener('error', () => this.onError && this.onError('Não consegui tocar essa prévia.'));
    }
    async load(track) {
      this.el.src = track.url;
      this.el.currentTime = 0;
      this.el.muted = false;
    }
    async play() { await this.el.play(); }
    pause() { this.el.pause(); }
    seek(s) { this.el.currentTime = Math.max(0, s); }
    time() { return this.el.currentTime || 0; }
    duration() { return isFinite(this.el.duration) ? this.el.duration : 30; }
    isPlaying() { return !this.el.paused && !this.el.ended; }
    setMuted(m) { this.el.muted = m; }
    applyVolume() { this.el.volume = volume; }
    stop() { this.el.pause(); }
  }

  let ytApiPromise = null;
  function loadYouTubeApi() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (!ytApiPromise) {
      ytApiPromise = new Promise((resolve, reject) => {
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(); };
        const s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.onerror = () => { ytApiPromise = null; reject(new Error('Não consegui carregar o YouTube.')); };
        document.head.appendChild(s);
      });
    }
    return ytApiPromise;
  }

  const YT_ERRORS = {
    2: 'Vídeo inválido.',
    5: 'Esse vídeo não toca no navegador.',
    100: 'Vídeo removido ou privado.',
    101: 'O dono do vídeo não deixa tocar fora do YouTube. Escolha outra.',
    150: 'O dono do vídeo não deixa tocar fora do YouTube. Escolha outra.',
  };

  class YouTubePlayer {
    constructor() {
      instances.push(this);
      this.player = null;
      this.ready = null;
      this.onEnded = null;
      this.onError = null;
      this.muted = false;
    }
    async ensure() {
      await loadYouTubeApi();
      if (!this.ready) {
        this.ready = new Promise((resolve) => {
          this.player = new YT.Player('yt-player', {
            width: '320',
            height: '180',
            playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0, modestbranding: 1 },
            events: {
              onReady: () => resolve(),
              onStateChange: (e) => { if (e.data === YT.PlayerState.ENDED && this.onEnded) this.onEnded(); },
              onError: (e) => this.onError && this.onError(YT_ERRORS[e.data] || 'Erro no YouTube.'),
            },
          });
        });
      }
      return this.ready;
    }
    async load(track) {
      await this.ensure();
      this.player.cueVideoById({ videoId: track.videoId, startSeconds: 0 });
      this.applyVolume();
      this.setMuted(false);
    }
    async play() { await this.ensure(); this.player.playVideo(); }
    pause() { if (this.player && this.player.pauseVideo) this.player.pauseVideo(); }
    seek(s) { if (this.player) this.player.seekTo(Math.max(0, s), true); }
    time() { return (this.player && this.player.getCurrentTime && this.player.getCurrentTime()) || 0; }
    duration() { return (this.player && this.player.getDuration && this.player.getDuration()) || 0; }
    isPlaying() { return !!(this.player && this.player.getPlayerState && this.player.getPlayerState() === 1); }
    setMuted(m) {
      this.muted = m;
      if (!this.player || !this.player.mute) return;
      if (m) this.player.mute(); else this.player.unMute();
    }
    stop() { this.pause(); }
    applyVolume() { if (this.player && this.player.setVolume) this.player.setVolume(Math.round(volume * 100)); }
  }

  window.Players = { AudioFilePlayer, YouTubePlayer, setVolume, volume: () => volume, register: (p) => instances.push(p) };
})();
