/* Fontes de músicas: Deezer (prévias de 30s, sem cadastro) e YouTube (músicas inteiras, precisa de chave grátis). */
(function () {
  'use strict';

  let jsonpCounter = 0;

  // A API pública do Deezer não libera CORS, mas aceita JSONP (output=jsonp).
  function jsonp(url, timeoutMs = 12000) {
    return new Promise((resolve, reject) => {
      const cb = '__adivinhaCb' + (++jsonpCounter);
      const script = document.createElement('script');
      const timer = setTimeout(() => { cleanup(); reject(new Error('Tempo esgotado ao falar com o Deezer.')); }, timeoutMs);
      function cleanup() {
        clearTimeout(timer);
        delete window[cb];
        script.remove();
      }
      window[cb] = (data) => { cleanup(); resolve(data); };
      script.onerror = () => { cleanup(); reject(new Error('Não consegui falar com o Deezer. Verifique a internet.')); };
      script.src = url + (url.includes('?') ? '&' : '?') + 'output=jsonp&callback=' + cb;
      document.head.appendChild(script);
    });
  }

  function decodeHtml(s) {
    const t = document.createElement('textarea');
    t.innerHTML = s;
    return t.value;
  }

  const Deezer = {
    id: 'deezer',
    label: 'Deezer (prévias de 30s)',
    async searchArtist(name) {
      const data = await jsonp('https://api.deezer.com/search/artist?limit=5&q=' + encodeURIComponent(name));
      if (data.error) throw new Error(data.error.message || 'Erro no Deezer.');
      return (data.data || []).map((a) => ({ id: a.id, name: a.name, picture: a.picture_medium || a.picture }));
    },
    async getTracks(player) {
      let artistId = player.artistId;
      let artistName = player.artist;
      if (!artistId) {
        const found = await Deezer.searchArtist(player.artist);
        if (!found.length) throw new Error(`Não achei "${player.artist}" no Deezer.`);
        artistId = found[0].id;
        artistName = found[0].name;
      }
      const data = await jsonp(`https://api.deezer.com/artist/${artistId}/top?limit=100`);
      if (data.error) throw new Error(data.error.message || 'Erro no Deezer.');
      const seen = new Set();
      return (data.data || [])
        .filter((t) => t.preview)
        .map((t) => ({
          key: 'dz:' + t.id,
          source: 'deezer',
          title: t.title_short || t.title,
          artist: (t.artist && t.artist.name) || artistName,
          cover: t.album && (t.album.cover_medium || t.album.cover),
          url: t.preview,
        }))
        .filter((t) => {
          const k = t.title.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
    },
  };

  const YouTube = {
    id: 'youtube',
    label: 'YouTube (música inteira)',
    async getTracks(player, apiKey) {
      if (!apiKey) throw new Error('Para usar o YouTube, coloque sua chave da API nas configurações (⚙️).');
      const params = new URLSearchParams({
        part: 'snippet',
        type: 'video',
        videoEmbeddable: 'true',
        videoCategoryId: '10', // Música
        maxResults: '40',
        q: player.artist,
        key: apiKey,
      });
      const res = await fetch('https://www.googleapis.com/youtube/v3/search?' + params);
      const data = await res.json();
      if (data.error) throw new Error('YouTube: ' + (data.error.message || 'erro na busca'));
      return (data.items || []).map((it) => ({
        key: 'yt:' + it.id.videoId,
        source: 'youtube',
        videoId: it.id.videoId,
        title: decodeHtml(it.snippet.title),
        artist: decodeHtml(it.snippet.channelTitle),
        cover: it.snippet.thumbnails && (it.snippet.thumbnails.medium || it.snippet.thumbnails.default).url,
      }));
    },
    // Aceita links do tipo youtube.com/watch?v=, youtu.be/, music.youtube.com, shorts
    parseLink(text) {
      const s = (text || '').trim();
      const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/) || s.match(/^([A-Za-z0-9_-]{11})$/);
      return m ? m[1] : null;
    },
  };

  window.Sources = { deezer: Deezer, youtube: YouTube, jsonp };
})();
