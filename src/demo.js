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

  const cache = {};
  Sources.demo = {
    id: 'demo',
    async getTracks(player) {
      return SONGS.map((s, i) => {
        if (!cache[i]) cache[i] = synth(s, i + 1);
        return { key: 'demo:' + i, source: 'demo', title: s.title, artist: player.artist + ' (demo)', url: cache[i], cover: '' };
      });
    },
  };
})();
