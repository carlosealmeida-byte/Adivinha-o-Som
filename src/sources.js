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
      return (data.data || []).map((a) => ({ id: a.id, name: a.name, picture: a.picture_medium || a.picture, pictureXl: a.picture_xl || a.picture_big || a.picture_medium }));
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
        .sort((a, b) => (b.rank || 0) - (a.rank || 0)) // mais ouvidas primeiro
        .map((t) => ({
          key: 'dz:' + t.id,
          source: 'deezer',
          title: t.title_short || t.title,
          artist: (t.artist && t.artist.name) || artistName,
          cover: t.album && (t.album.cover_medium || t.album.cover),
          coverBig: t.album && (t.album.cover_xl || t.album.cover_big),
          url: t.preview,
          rank: t.rank || 0,
          // quem participa da faixa além do artista principal (modo feat)
          feats: (t.contributors || []).map((c) => c && c.name).filter((n) => n && norm(n) !== norm((t.artist && t.artist.name) || artistName)),
        }))
        .filter((t) => {
          const k = t.title.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
    },
  };

  // ----- Álbuns (batalha de capas) -----
  function albumKey(title) { return title.replace(/\s*[([].*?[)\]]/g, '').toLowerCase().trim(); }
  // Single, EP ou álbum pelo número de faixas (o Deezer às vezes marca single como "album")
  function releaseKind(type, nb) {
    if (nb > 0) return nb <= 3 ? 'single' : nb <= 6 ? 'ep' : 'album';
    return type === 'single' ? 'single' : type === 'ep' ? 'ep' : 'album';
  }
  Deezer.artistAlbums = async function (name) {
    const found = await Deezer.searchArtist(name);
    if (!found.length) return [];
    const a = found[0];
    const d = await jsonp(`https://api.deezer.com/artist/${a.id}/albums?limit=100`);
    const seen = new Set();
    return (d.data || [])
      .filter((x) => ['album', 'ep', 'single'].includes(x.record_type))
      .filter((x) => { const k = albumKey(x.title); if (seen.has(k)) return false; seen.add(k); return true; })
      .map((x) => ({
        id: 'dz:' + x.id, dzId: x.id, dzArtist: a.id, source: 'deezer', title: x.title, artist: a.name,
        cover: x.cover_big || x.cover_medium || x.cover, year: (x.release_date || '').slice(0, 4),
        recordType: x.record_type, kind: null, checked: false,
      }));
  };
  // Abre o lançamento no Deezer para conferir: quantas faixas tem (single, EP ou álbum)
  // e se o artista é mesmo o dono (a lista do artista às vezes traz lançamento de outro em que ele só participa).
  const infoCache = {};
  Deezer.checkRelease = async function (al) {
    if (al.checked) return al;
    if (!infoCache[al.dzId]) {
      infoCache[al.dzId] = jsonp(`https://api.deezer.com/album/${al.dzId}`).catch(() => null);
    }
    const d = await infoCache[al.dzId];
    if (!d || d.error) { delete infoCache[al.dzId]; al.kind = al.kind || releaseKind(al.recordType, 0); al.checked = true; return al; }
    al.kind = releaseKind(d.record_type || al.recordType, d.nb_tracks || 0);
    const owner = d.artist && d.artist.id;
    const contributors = (d.contributors || []).filter((c) => c.role === 'Main').map((c) => c.id);
    al.ownRelease = !owner || owner === al.dzArtist || contributors.includes(al.dzArtist);
    if (d.artist && d.artist.name && !al.ownRelease) al.artist = d.artist.name;
    al.genres = ((d.genres && d.genres.data) || []).map((g) => g.name);
    if (d.cover_big) al.cover = d.cover_big;
    if (d.title) al.title = d.title;
    al.checked = true;
    return al;
  };
  // A música mais tocada do álbum: a que aparece primeiro na lista de mais tocadas do artista no Deezer.
  // Se nenhuma música do álbum estiver nessa lista, usa a de maior popularidade entre as faixas do álbum.
  const topCache = {};
  function artistTop(artistId) {
    if (!topCache[artistId]) topCache[artistId] = jsonp(`https://api.deezer.com/artist/${artistId}/top?limit=100`).then((d) => (d && d.data) || []).catch(() => { delete topCache[artistId]; return []; });
    return topCache[artistId];
  }
  const asTop = (t) => ({ key: 'dz:' + t.id, source: 'deezer', title: t.title_short || t.title, url: t.preview });
  Deezer.albumTopTrack = async function (dzId, artistId, albumTitle) {
    if (artistId) {
      const key = albumTitle ? albumKey(albumTitle) : null;
      const hit = (await artistTop(artistId)).find((t) => t.preview && t.album && (String(t.album.id) === String(dzId) || (key && albumKey(t.album.title || '') === key)));
      if (hit) return asTop(hit);
    }
    const d = await jsonp(`https://api.deezer.com/album/${dzId}/tracks?limit=100`);
    const ts = (d.data || []).filter((t) => t.preview).sort((a, b) => (b.rank || 0) - (a.rank || 0));
    return ts[0] ? asTop(ts[0]) : null;
  };

  const YouTube = {
    id: 'youtube',
    label: 'YouTube (música inteira)',
    async getTracks(player, apiKey) {
      if (!apiKey) throw new Error('Para usar o YouTube, coloque sua chave da API em Ajustes.');
      // Cada busca gasta 100 da cota grátis de 10.000 por dia: guarda o resultado por 7 dias neste aparelho
      const ck = 'ados.yt2.' + norm(player.artist); // yt2: lista ordenada por visualizações
      try {
        const hit = JSON.parse(localStorage.getItem(ck) || 'null');
        if (hit && Date.now() - hit.at < 7 * 864e5 && hit.list && hit.list.length) return hit.list;
      } catch (e) { /* sem cache */ }
      const params = new URLSearchParams({
        part: 'snippet',
        type: 'video',
        videoEmbeddable: 'true',
        videoCategoryId: '10', // Música
        maxResults: '40',
        order: 'viewCount', // mais vistos primeiro
        q: player.artist,
        key: apiKey,
      });
      const res = await fetch('https://www.googleapis.com/youtube/v3/search?' + params);
      const data = await res.json();
      if (data.error) throw new Error('YouTube: ' + (data.error.message || 'erro na busca'));
      const list = (data.items || []).map((it) => ({
        key: 'yt:' + it.id.videoId,
        source: 'youtube',
        videoId: it.id.videoId,
        title: decodeHtml(it.snippet.title),
        artist: decodeHtml(it.snippet.channelTitle),
        cover: it.snippet.thumbnails && (it.snippet.thumbnails.medium || it.snippet.thumbnails.default).url,
        coverBig: `https://i.ytimg.com/vi/${it.id.videoId}/hqdefault.jpg`,
      }));
      try {
        localStorage.setItem(ck, JSON.stringify({ at: Date.now(), list }));
        const keys = Object.keys(localStorage).filter((k) => k.startsWith('ados.yt'));
        if (keys.length > 80) keys.map((k) => [k, (JSON.parse(localStorage.getItem(k) || '{}').at || 0)]).sort((a, b) => a[1] - b[1]).slice(0, keys.length - 80).forEach(([k]) => localStorage.removeItem(k));
      } catch (e) { /* armazenamento cheio: segue sem cache */ }
      return list;
    },
    // Aceita links do tipo youtube.com/watch?v=, youtu.be/, music.youtube.com, shorts
    parseLink(text) {
      const s = (text || '').trim();
      const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/) || s.match(/^([A-Za-z0-9_-]{11})$/);
      return m ? m[1] : null;
    },
  };

  const AUDIO_RE = /\.(mp3|m4a|aac|ogg|opus|wav|flac|webm)$/i;
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }

  // Músicas do computador: pasta "musicas/<Gênero>/<Artista>/<faixa>.mp3" ou "musicas/<Artista>/<faixa>.mp3"
  const Local = {
    id: 'local',
    label: 'Pasta de músicas (offline)',
    tracks: [],
    origin: null, // 'server' (servidor local, compartilhado) ou 'picker' (pasta escolhida neste aparelho)
    parse(path, url) {
      const parts = path.split('/').filter(Boolean);
      const file = parts.pop() || '';
      let title = file.replace(/\.[^.]+$/, '').replace(/^\s*\d{1,3}\s*[-._)]\s*/, '').trim();
      let artist = '';
      let genre = '';
      if (parts.length >= 2) { genre = parts[0]; artist = parts[1]; }
      else if (parts.length === 1) { artist = parts[0]; }
      if (!artist) {
        const m = title.match(/^(.+?)\s+-\s+(.+)$/);
        if (m) { artist = m[1]; title = m[2]; } else artist = 'Sem artista';
      }
      return { key: 'lo:' + path, source: 'local', title, artist, genre, url, cover: '' };
    },
    async loadFromServer() {
      const res = await fetch('api/musicas', { cache: 'no-store' });
      if (!res.ok) throw new Error('Não consegui listar a pasta de músicas.');
      const paths = await res.json();
      Local.tracks = paths.map((p) => Local.parse(p, 'musicas/' + p.split('/').map(encodeURIComponent).join('/')));
      Local.origin = 'server';
      return Local.tracks;
    },
    setFiles(fileList) {
      const files = Array.from(fileList).filter((f) => AUDIO_RE.test(f.name));
      Local.tracks = files.map((f) => {
        const rel = (f.webkitRelativePath || f.name).split('/').slice(f.webkitRelativePath ? 1 : 0).join('/');
        return Local.parse(rel, URL.createObjectURL(f));
      });
      Local.origin = 'picker';
      return Local.tracks;
    },
    genres() { return [...new Set(Local.tracks.map((t) => t.genre).filter(Boolean))].sort(); },
    artists(genre) {
      return [...new Set(Local.tracks.filter((t) => !genre || t.genre === genre).map((t) => t.artist))].sort((a, b) => a.localeCompare(b));
    },
    async getTracks(player) {
      if (!Local.tracks.length) throw new Error('Nenhuma música na pasta. Coloque arquivos em "musicas/<Artista>/" ou escolha uma pasta nas configurações (⚙️).');
      const a = norm(player.artist);
      let list = Local.tracks.filter((t) => norm(t.artist) === a);
      if (!list.length) list = Local.tracks.filter((t) => norm(t.artist).includes(a) || a.includes(norm(t.artist)));
      if (!list.length) throw new Error(`Não achei músicas de "${player.artist}" na pasta.`);
      return list;
    },
  };

  window.Sources = { deezer: Deezer, youtube: YouTube, local: Local, jsonp, norm, releaseKind };
})();
