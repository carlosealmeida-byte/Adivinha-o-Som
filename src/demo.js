/* Músicas de demonstração geradas no navegador (só para a prévia, sem internet nem arquivos). */
(function () {
  'use strict';
  const RATE = 16000;
  const SONGS = [
    { title: 'Noite de Neon', bpm: 112, root: 57, intro: 8, prog: [0, 5, 3, 4] },
    { title: 'Praia de Inverno', bpm: 96, root: 60, intro: 6, prog: [0, 3, 5, 4] },
    { title: 'Passinho Lunar', bpm: 128, root: 55, intro: 10, prog: [0, 0, 5, 3] },
    { title: 'Vento Sul', bpm: 84, root: 62, intro: 7, prog: [0, 4, 5, 3] },
    { title: 'Café às Três', bpm: 104, root: 58, intro: 9, prog: [5, 3, 0, 4] },
    { title: 'Rádio Pirata', bpm: 140, root: 53, intro: 5, prog: [0, 4, 3, 4] },
  ];
  const SCALE = [0, 2, 4, 5, 7, 9, 11, 12];
  const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function synth(song, seed) {
    const len = 40;
    const n = RATE * len;
    const out = new Float32Array(n);
    const beat = 60 / song.bpm;
    let rnd = seed * 9301 + 49297;
    const rand = () => ((rnd = (rnd * 9301 + 49297) % 233280) / 233280);
    const melody = Array.from({ length: 16 }, () => SCALE[Math.floor(rand() * SCALE.length)]);
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      const b = t / beat;
      const bar = Math.floor(b / 4) % 4;
      const chord = song.root - 12 + SCALE[song.prog[bar] % 7];
      const ph = b % 1;
      let v = 0;
      // bumbo
      v += Math.sin(2 * Math.PI * 55 * t * (1 + 2 * Math.exp(-ph * 30))) * Math.exp(-ph * 8) * 0.5;
      // baixo
      v += Math.sin(2 * Math.PI * freq(chord - 12) * t) * 0.18;
      // acorde
      v += (Math.sin(2 * Math.PI * freq(chord) * t) + Math.sin(2 * Math.PI * freq(chord + 4) * t) + Math.sin(2 * Math.PI * freq(chord + 7) * t)) * 0.05;
      // "voz": melodia que entra depois da intro
      if (t >= song.intro) {
        const step = Math.floor(b * 2) % 16;
        const f = freq(song.root + 12 + melody[step]);
        const env = Math.exp(-((b * 2) % 1) * 3);
        v += (Math.sin(2 * Math.PI * f * t) > 0 ? 1 : -1) * 0.07 * env;
      }
      out[i] = Math.max(-1, Math.min(1, v * 0.8));
    }
    return wav(out);
  }

  function wav(samples) {
    const buf = new ArrayBuffer(44 + samples.length * 2);
    const dv = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + samples.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, RATE, true); dv.setUint32(28, RATE * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    w(36, 'data'); dv.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) dv.setInt16(44 + i * 2, samples[i] * 32767, true);
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }

  const ADJ = ['Azul', 'Elétrico', 'Perdido', 'de Ouro', 'Noturno', 'Selvagem', 'Infinito', 'Quieto', 'Dourado', 'Distante', 'Veloz', 'Secreto'];
  const NOUN = ['Céu', 'Asfalto', 'Verão', 'Satélite', 'Bairro', 'Oceano', 'Deserto', 'Labirinto', 'Planeta', 'Viaduto', 'Jardim', 'Motor'];
  const BANDS = ['Os Ruídos', 'MC Demo', 'Lua Ácida', 'Trem Fantasma', 'Duo Sintético', 'Banda Exemplo', 'Rimas Falsas', 'Coral Binário'];
  function cover(i, title) {
    const c = document.createElement('canvas');
    c.width = c.height = 240;
    const g = c.getContext('2d');
    const h1 = (i * 47) % 360, h2 = (h1 + 60 + (i * 13) % 120) % 360;
    const grd = g.createLinearGradient(0, 0, 240, 240);
    grd.addColorStop(0, `hsl(${h1},70%,45%)`); grd.addColorStop(1, `hsl(${h2},70%,25%)`);
    g.fillStyle = grd; g.fillRect(0, 0, 240, 240);
    g.globalAlpha = 0.35; g.fillStyle = '#fff';
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(40 + ((i * 37 + k * 71) % 160), 40 + ((i * 53 + k * 29) % 160), 20 + ((i + k) * 17) % 60, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = '#fff'; g.font = 'bold 22px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(title.length > 18 ? title.slice(0, 17) + '…' : title, 120, 215);
    return c.toDataURL('image/jpeg', 0.7);
  }

  const cache = {};
  Sources.demo = {
    id: 'demo',
    albums(n, want) {
      const out = [];
      for (let i = 0; i < 144 && out.length < Math.min(n, 64); i++) {
        const kind = i % 3 === 0 ? 'single' : i % 5 === 0 ? 'ep' : 'album';
        if (want === 'album' && kind === 'single') continue;
        if (want === 'single' && kind !== 'single') continue;
        const title = NOUN[i % NOUN.length] + ' ' + ADJ[(i * 5 + Math.floor(i / NOUN.length)) % ADJ.length];
        out.push({ id: 'demoalb:' + i, source: 'demo', title, artist: BANDS[i % BANDS.length], cover: cover(i, title), song: i % SONGS.length, year: String(1990 + (i * 7) % 35), kind });
      }
      return out;
    },
    albumTopTrack(album) {
      const i = album.song;
      if (!cache[i]) cache[i] = synth(SONGS[i], i + 1);
      return { key: 'demo:' + i, source: 'demo', title: SONGS[i].title, url: cache[i] };
    },
    async getTracks(player) {
      return SONGS.map((s, i) => {
        if (!cache[i]) cache[i] = synth(s, i + 1);
        const art = cover(i * 3 + 1, s.title);
        return { key: 'demo:' + i, source: 'demo', title: s.title, artist: player.artist + ' (demo)', url: cache[i], cover: art, coverBig: art };
      });
    },
  };
})();
