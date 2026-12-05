/* Criador de personagem: desenha o boneco em SVG a partir das escolhas (pele, cabelo, roupa, acessórios...).
   Cada item tem um requisito: um nível (número) ou um título conquistado (texto). */
(function () {
  'use strict';

  const SKINS = ['#fde0c8', '#f4c7a1', '#e3a97f', '#c98b5e', '#a86b42', '#8a5232', '#6b3d24', '#4a2a18', '#9ad48f', '#8fb4ff', '#c9a3ff', '#e9c25a'];
  const HAIR_COLORS = ['#1b1b1f', '#3b2618', '#6b4226', '#b07a3c', '#e3c07a', '#ecebe4', '#c43d2b', '#ff5fa8', '#3d7bff', '#ff9f1c', '#35c27a', '#8b5cf6', '#14e0c0', '#dfe7ff'];
  const CLOTH_COLORS = ['#18181b', '#f4f4f5', '#2f5bff', '#e5484d', '#30a46c', '#f5a524', '#8e4ec6', '#12a594', '#ff7ab6', '#7c6f64', '#0f2a5c', '#5b3a1e', '#b8bcc6', '#d4a017'];
  const BG_COLORS = ['#dfe6ff', '#ffe0e6', '#dff7e8', '#fff1cc', '#ece0ff', '#d9f4f7', '#2a2a33', '#e9e9ee', '#ffd6a5', '#0b0b10'];

  // [id, nome, requisito]. Requisito: nível (1 a 100) ou o id de um título.
  const PARTS = {
    hair: [['curto', 'Curto', 1], ['careca', 'Careca', 1], ['risquinho', 'Risquinho', 1], ['black', 'Black power', 1], ['cacheado', 'Cacheado', 3], ['trancas', 'Tranças', 5], ['topete', 'Topete', 8], ['coque', 'Coque', 10], ['longo', 'Longo', 13], ['moicano', 'Moicano', 16], ['rabo', 'Rabo de cavalo', 19], ['nago', 'Nagô', 22], ['puffs', 'Dois puffs', 26], ['dreads', 'Dreads', 30], ['franja', 'Franja', 34], ['espetado', 'Espetado', 43], ['chamas', 'Cabelo de fogo', 85]],
    eyes: [['normal', 'Normal', 1], ['feliz', 'Feliz', 1], ['sono', 'Sono', 1], ['piscada', 'Piscada', 2], ['bravo', 'Bravo', 4], ['cilios', 'Cílios', 7], ['brilho', 'Brilho', 11], ['coracao', 'Apaixonado', 18], ['estrela', 'Estrelinha', 'quente'], ['robo', 'Robô', 56], ['galaxia', 'Galáxia', 76]],
    mouth: [['sorriso', 'Sorriso', 1], ['serio', 'Sério', 1], ['risada', 'Risada', 1], ['deboche', 'Deboche', 3], ['cantando', 'Cantando', 6], ['lingua', 'Língua', 9], ['bico', 'Biquinho', 14], ['vampiro', 'Vampiro', 38], ['grillz', 'Grillz', 'campeao'], ['diamante', 'Grillz de diamante', 71]],
    beard: [['nada', 'Sem barba', 1], ['bigode', 'Bigode', 4], ['cavanhaque', 'Cavanhaque', 8], ['barbinha', 'Barba rala', 12], ['costeleta', 'Costeletas', 21], ['barba', 'Barba cheia', 27], ['viking', 'Barba viking', 48]],
    hat: [['nada', 'Nada', 1], ['bone', 'Boné', 1], ['touca', 'Touca', 4], ['aba', 'Aba reta', 7], ['bandana', 'Bandana', 11], ['durag', 'Durag', 15], ['fone', 'Fone', 'dj'], ['chapeu', 'Chapéu', 20], ['boina', 'Boina', 25], ['balde', 'Bucket', 31], ['viseira', 'Viseira', 36], ['cartola', 'Cartola', 42], ['gatinho', 'Orelhinhas', 50], ['tiara', 'Tiara', 58], ['chifres', 'Chifres', 'pefrio'], ['aureola', 'Auréola', 65], ['coroa', 'Coroa', 'lenda'], ['coroa100', 'Coroa do Nível 100', 100]],
    glasses: [['nada', 'Nada', 1], ['redondo', 'Redondo', 1], ['quadrado', 'Quadrado', 3], ['escuro', 'Escuro', 6], ['juliet', 'Juliet', 12], ['aviador', 'Aviador', 17], ['neon', 'Neon', 23], ['monoculo', 'Monóculo', 29], ['visor', 'Visor', 35], ['estrela', 'Estrela', 'afiado'], ['coracao', 'Coração', 47], ['cyber', 'Visor holográfico', 73], ['laser', 'Olhar laser', 90]],
    top: [['camiseta', 'Camiseta', 1], ['moletom', 'Moletom', 1], ['regata', 'Regata', 3], ['listrada', 'Listrada', 6], ['jaqueta', 'Jaqueta', 9], ['xadrez', 'Flanela', 14], ['puffer', 'Puffer', 19], ['colete', 'Colete', 24], ['camisa10', 'Camisa 10', 'campeao'], ['terno', 'Terno', 33], ['varsity', 'Jaqueta college', 39], ['couro', 'Jaqueta de couro', 46], ['armadura', 'Armadura de ouro', 88], ['manto', 'Manto real', 95]],
    jewel: [['nada', 'Nada', 1], ['corrente', 'Corrente', 5], ['brinco', 'Brinco', 8], ['pingente', 'Pingente', 13], ['piercing', 'Piercing', 16], ['perolas', 'Pérolas', 23], ['gelo', 'Corrente cravejada', 32], ['microfone', 'Pingente de microfone', 'digitador'], ['medalha', 'Medalha', 41], ['cubana', 'Cubana de ouro', 54], ['disco', 'Disco de ouro', 66], ['diamante', 'Diamante', 82]],
    bg: [['cor', 'Cor lisa', 1], ['degrade', 'Degradê', 2], ['listras', 'Listras', 4], ['alvo', 'Alvo', 5], ['bolinhas', 'Bolinhas', 7], ['perso', 'Personalizado', 8], ['xadrez', 'Xadrez', 10], ['palco', 'Palco', 12], ['vinil', 'Vinil', 15], ['estrelas', 'Céu estrelado', 20], ['grade', 'Synthwave', 24], ['equalizador', 'Equalizador', 28], ['praia', 'Praia', 31], ['pordosol', 'Pôr do sol', 36], ['cidade', 'Cidade à noite', 45], ['disco', 'Discoteca', 50], ['show', 'Show', 57], ['chuva', 'Chuva neon', 62], ['aurora', 'Aurora', 68], ['cosmos', 'Cosmos', 78], ['arena', 'Arena lotada', 88], ['ouro', 'Ouro', 'lenda'], ['lendario', 'Lendário', 100]],
    aura: [['nada', 'Nada', 1], ['brilho', 'Brilho', 3], ['pulso', 'Pulso', 6], ['notas', 'Notas musicais', 9], ['confete', 'Confete', 14], ['neon', 'Neon', 17], ['vinilgira', 'Vinil girando', 22], ['faiscas', 'Faíscas', 26], ['ondas', 'Ondas sonoras', 32], ['eqradial', 'Equalizador', 35], ['fogo', 'Fogo', 'quente'], ['coracoes', 'Corações', 40], ['fumaca', 'Fumaça de palco', 44], ['mosca', 'Na Mosca', 50], ['neve', 'Neve', 53], ['bolhas', 'Bolhas', 58], ['raio', 'Raios', 'imparavel'], ['asas', 'Asas', 62], ['laser', 'Laser', 66], ['holofote', 'Holofote', 70], ['orbita', 'Órbita', 74], ['cometas', 'Cometas', 84], ['fenix', 'Fênix', 92], ['halo', 'Halo divino', 96]],
    frame: [['', 'Simples', 1], ['neon', 'Neon', 10], ['ouro', 'Ouro', 20], ['vinil', 'Vinil', 25], ['fogo', 'Fogo', 30], ['mosca', 'Na Mosca', 40], ['diamante', 'Diamante', 45], ['pulsar', 'Pulsar', 55], ['galaxia', 'Galáxia', 65], ['eletrico', 'Elétrica', 70], ['holografico', 'Holográfico', 80], ['aurora', 'Aurora', 88], ['arco', 'Arco-íris', 'enciclo'], ['lendario', 'Lendária', 100]],
  };
  // Cor dos efeitos (vazio = cor original de cada efeito)
  const AURA_COLORS = ['#c6f16d', '#3df5ff', '#ff4fd8', '#ffd400', '#ff6a1f', '#8b5cf6', '#ffffff', '#35c27a', '#e5484d', '#3d7bff'];
  // Estilos do fundo personalizado (duas cores à escolha)
  const BG_STYLES = [['linear', 'Vertical'], ['diagonal', 'Diagonal'], ['radial', 'Radial'], ['conic', 'Giro'], ['listras', 'Listras'], ['metade', 'Metade']];
  // Nível que libera a "cor livre" (seletor com qualquer cor) nas linhas de cor
  const FREE_COLOR_LEVEL = 15;
  const COLOR_PARTS = { skin: SKINS, hairColor: HAIR_COLORS, beardColor: HAIR_COLORS, topColor: CLOTH_COLORS, hatColor: CLOTH_COLORS, bgColor: BG_COLORS, auraColor: AURA_COLORS };
  const HEX = /^#[0-9a-f]{6}$/i;
  // Cores que só liberam mais tarde (o resto é livre)
  const COLOR_REQ = {
    skin: { '#9ad48f': 52, '#8fb4ff': 64, '#c9a3ff': 77, '#e9c25a': 97 },
    beardColor: { '#c43d2b': 6, '#ff5fa8': 11, '#3d7bff': 18, '#ff9f1c': 24, '#35c27a': 30, '#8b5cf6': 37, '#14e0c0': 50, '#dfe7ff': 60 },
    hairColor: { '#c43d2b': 6, '#ff5fa8': 11, '#3d7bff': 18, '#ff9f1c': 24, '#35c27a': 30, '#8b5cf6': 37, '#14e0c0': 50, '#dfe7ff': 60 },
    topColor: { '#b8bcc6': 44, '#d4a017': 60 },
    hatColor: { '#b8bcc6': 44, '#d4a017': 60 },
    bgColor: { '#ffd6a5': 8, '#0b0b10': 40 },
    auraColor: { '#35c27a': 12, '#e5484d': 21, '#3d7bff': 29, '#ffffff': 42 },
  };

  const DEFAULT = { skin: SKINS[2], hair: 'curto', hairColor: HAIR_COLORS[0], beardColor: '', eyes: 'normal', mouth: 'sorriso', beard: 'nada', hat: 'nada', hatColor: CLOTH_COLORS[2], glasses: 'nada', top: 'camiseta', topColor: CLOTH_COLORS[2], jewel: 'nada', bg: 'cor', bgColor: BG_COLORS[0], aura: 'nada', auraColor: '', frame: '', bgA: '#c6f16d', bgB: '#0b0d0b', bgStyle: 'diagonal' };

  function isLight(hex) {
    const n = parseInt(hex.slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 170;
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * (amt < 0 ? v : 255 - v))));
    const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  let uid = 0;

  function render(input) {
    const c = Object.assign({}, DEFAULT, input || {});
    // Cores vindas de outros aparelhos ou de backup: só aceita #rrggbb (o resto volta ao padrão)
    ['skin', 'hairColor', 'topColor', 'hatColor', 'bgColor', 'bgA', 'bgB'].forEach((k) => { if (!HEX.test(c[k] || '')) c[k] = DEFAULT[k]; });
    ['beardColor', 'auraColor'].forEach((k) => { if (!HEX.test(c[k] || '')) c[k] = ''; });
    if (!BG_STYLES.some((x) => x[0] === c.bgStyle)) c.bgStyle = DEFAULT.bgStyle;
    const A = (orig) => c.auraColor || orig; // cor do efeito
    const id = 'ch' + (++uid);
    const skin = c.skin, skinD = shade(skin, -0.18);
    const hc = c.hairColor, hcD = shade(hc, -0.25);
    const bc = c.beardColor || hc;
    const tc = c.topColor, tcD = shade(tc, -0.22), tcL = shade(tc, 0.25);
    const hat = c.hatColor, hatD = shade(hat, -0.25);
    const ink = '#1d1a19';
    const gold = '#f2c14e', goldD = '#c8901c';
    const defs = [];
    const L = []; // camadas na ordem de desenho

    // Fundo
    if (c.bg === 'degrade') {
      defs.push(`<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.bgColor}"/><stop offset="1" stop-color="${shade(c.bgColor, -0.35)}"/></linearGradient>`);
      L.push(`<rect width="120" height="120" fill="url(#${id}g)"/>`);
    } else if (c.bg === 'listras') {
      defs.push(`<pattern id="${id}p" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="12" height="12" fill="${c.bgColor}"/><rect width="6" height="12" fill="${shade(c.bgColor, -0.12)}"/></pattern>`);
      L.push(`<rect width="120" height="120" fill="url(#${id}p)"/>`);
    } else if (c.bg === 'bolinhas') {
      defs.push(`<pattern id="${id}p" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="${c.bgColor}"/><circle cx="7" cy="7" r="2.4" fill="${shade(c.bgColor, -0.18)}"/></pattern>`);
      L.push(`<rect width="120" height="120" fill="url(#${id}p)"/>`);
    } else if (c.bg === 'palco') {
      defs.push(`<radialGradient id="${id}s" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset=".55" stop-color="${c.bgColor}" stop-opacity=".6"/><stop offset="1" stop-color="#141418"/></radialGradient>`);
      L.push(`<rect width="120" height="120" fill="#141418"/><path d="M42 0 L78 0 L112 120 L8 120 Z" fill="url(#${id}s)"/>`);
    } else if (c.bg === 'estrelas') {
      const st = [[14, 18], [30, 40], [98, 22], [104, 60], [20, 78], [88, 90], [62, 10], [8, 50], [112, 100], [44, 16]];
      L.push(`<rect width="120" height="120" fill="#141a3a"/>` + st.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 0.9 : 1.6}" fill="#fff" opacity="${i % 2 ? 0.6 : 0.95}"/>`).join(''));
    } else if (c.bg === 'ouro') {
      defs.push(`<linearGradient id="${id}o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".5" stop-color="${gold}"/><stop offset="1" stop-color="${goldD}"/></linearGradient>`);
      L.push(`<rect width="120" height="120" fill="url(#${id}o)"/>`);
    } else if (c.bg === 'xadrez') {
      defs.push(`<pattern id="${id}p" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="${c.bgColor}"/><rect width="10" height="10" fill="${shade(c.bgColor, -0.14)}"/><rect x="10" y="10" width="10" height="10" fill="${shade(c.bgColor, -0.14)}"/></pattern>`);
      L.push(`<rect width="120" height="120" fill="url(#${id}p)"/>`);
    } else if (c.bg === 'vinil') {
      L.push(`<rect width="120" height="120" fill="${c.bgColor}"/><circle cx="60" cy="60" r="54" fill="#141416"/>${[48, 42, 36, 30].map((r) => `<circle cx="60" cy="60" r="${r}" fill="none" stroke="#2c2c32" stroke-width=".9"/>`).join('')}<circle cx="60" cy="60" r="18" fill="${shade(c.bgColor, -0.15)}"/><path d="M22 28 A54 54 0 0 1 58 6" fill="none" stroke="#fff" stroke-width="3" opacity=".14"/>`);
    } else if (c.bg === 'equalizador') {
      defs.push(`<linearGradient id="${id}e" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3df5ff"/><stop offset=".55" stop-color="#7b5cff"/><stop offset="1" stop-color="#ff4fd8"/></linearGradient>`);
      const hs = [40, 70, 55, 90, 64, 100, 80, 96, 60, 84, 50, 74, 44, 66, 36];
      L.push(`<rect width="120" height="120" fill="#15151c"/>` + hs.map((h, i) => `<rect x="${2 + i * 8}" y="${120 - h}" width="5.5" height="${h}" rx="1.5" fill="url(#${id}e)" opacity=".85"/>`).join(''));
    } else if (c.bg === 'pordosol') {
      defs.push(`<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b3fa8"/><stop offset=".45" stop-color="#ff6f7d"/><stop offset="1" stop-color="#ffc27a"/></linearGradient>`);
      L.push(`<rect width="120" height="120" fill="url(#${id}s)"/><circle cx="60" cy="74" r="40" fill="#ffe08a" opacity=".9"/><g fill="#ff8f6b"><rect x="18" y="86" width="84" height="3"/><rect x="16" y="95" width="88" height="4"/><rect x="14" y="105" width="92" height="5"/></g>`);
    } else if (c.bg === 'cidade') {
      defs.push(`<linearGradient id="${id}n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1640"/><stop offset="1" stop-color="#4a2f7a"/></linearGradient>`);
      const bs = [[0, 15, 50], [15, 12, 66], [27, 14, 42], [80, 13, 58], [93, 12, 74], [105, 15, 46]];
      const win = bs.map(([x, w, h]) => Array.from({ length: Math.floor(h / 10) }, (_, k) => `<rect x="${x + 3}" y="${124 - h + k * 10}" width="2.5" height="3" fill="#ffd86b" opacity="${(x + k) % 3 ? 0.85 : 0.25}"/><rect x="${x + w - 6}" y="${124 - h + k * 10}" width="2.5" height="3" fill="#ffd86b" opacity="${(x + k) % 2 ? 0.8 : 0.3}"/>`).join('')).join('');
      L.push(`<rect width="120" height="120" fill="url(#${id}n)"/><circle cx="98" cy="20" r="8" fill="#fff3c4"/><circle cx="101" cy="18" r="7" fill="#1a2152"/>${[[12, 14], [30, 8], [70, 12], [84, 30], [50, 6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="#fff"/>`).join('')}${bs.map(([x, w, h]) => `<rect x="${x}" y="${120 - h}" width="${w}" height="${h}" fill="#0a0d24"/>`).join('')}${win}`);
    } else if (c.bg === 'show') {
      L.push(`<rect width="120" height="120" fill="#0d0d12"/><path d="M16 0 L26 0 L66 120 L0 120 Z" fill="#ff4fd8" opacity=".28"/><path d="M94 0 L104 0 L120 120 L54 120 Z" fill="#3df5ff" opacity=".28"/><path d="M55 0 L65 0 L92 120 L28 120 Z" fill="#ffd400" opacity=".16"/><g fill="#050507">${[6, 20, 100, 114].map((x, i) => `<circle cx="${x}" cy="${104 + (i % 2) * 4}" r="7"/><rect x="${x - 7}" y="${108 + (i % 2) * 4}" width="14" height="20" rx="6"/>`).join('')}<path d="M10 100 L4 84 M108 102 L116 86" stroke="#050507" stroke-width="3" stroke-linecap="round"/></g>`);
    } else if (c.bg === 'aurora') {
      L.push(`<rect width="120" height="120" fill="#0b1030"/><path d="M-10 46 C20 18 50 52 80 30 C100 16 116 28 130 22 L130 42 C110 48 92 36 72 50 C42 70 20 42 -10 62 Z" fill="#35f2a0" opacity=".45"/><path d="M-10 70 C24 50 46 80 78 60 C98 48 114 60 130 54 L130 66 C110 72 94 62 76 74 C46 92 22 66 -10 82 Z" fill="#a35bff" opacity=".4"/>${[[14, 12], [40, 8], [76, 14], [104, 8], [96, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#fff" opacity=".85"/>`).join('')}`);
    } else if (c.bg === 'cosmos') {
      defs.push(`<radialGradient id="${id}c1"><stop offset="0" stop-color="#ff4fd8" stop-opacity=".7"/><stop offset="1" stop-color="#ff4fd8" stop-opacity="0"/></radialGradient><radialGradient id="${id}c2"><stop offset="0" stop-color="#5b7bff" stop-opacity=".75"/><stop offset="1" stop-color="#5b7bff" stop-opacity="0"/></radialGradient>`);
      const st = [[12, 16, 0], [30, 44, 1], [98, 20, 2], [106, 62, 0], [18, 80, 1], [90, 92, 2], [64, 8, 1], [6, 50, 2], [112, 104, 0], [46, 18, 2], [80, 40, 0]];
      L.push(`<rect width="120" height="120" fill="#07071a"/><circle cx="28" cy="30" r="52" fill="url(#${id}c1)"/><circle cx="96" cy="86" r="58" fill="url(#${id}c2)"/>` + st.map(([x, y, k]) => `<circle cx="${x}" cy="${y}" r="${k ? 1 : 1.7}" fill="#fff"><animate attributeName="opacity" values="1;.2;1" dur="${2 + k}s" begin="${k * 0.6}s" repeatCount="indefinite"/></circle>`).join(''));
    } else if (c.bg === 'lendario') {
      defs.push(`<linearGradient id="${id}l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".3" stop-color="#f2c14e"/><stop offset=".5" stop-color="#ff7ab6"/><stop offset=".7" stop-color="#8b6cff"/><stop offset="1" stop-color="#3fb6ff"/><animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="9s" repeatCount="indefinite"/></linearGradient>`);
      const rays = Array.from({ length: 12 }, (_, k) => `<path d="M60 60 L${60 + 90 * Math.cos((k * 30 - 4) * Math.PI / 180)} ${60 + 90 * Math.sin((k * 30 - 4) * Math.PI / 180)} L${60 + 90 * Math.cos((k * 30 + 4) * Math.PI / 180)} ${60 + 90 * Math.sin((k * 30 + 4) * Math.PI / 180)} Z"/>`).join('');
      L.push(`<rect width="120" height="120" fill="url(#${id}l)"/><g fill="#fff" opacity=".28">${rays}<animateTransform attributeName="transform" type="rotate" from="0 60 60" to="360 60 60" dur="24s" repeatCount="indefinite"/></g>`);
    } else if (c.bg === 'perso') {
      const a = c.bgA, b = c.bgB;
      if (c.bgStyle === 'radial') defs.push(`<radialGradient id="${id}pg" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`);
      else if (c.bgStyle === 'listras') defs.push(`<pattern id="${id}pg" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="16" height="16" fill="${a}"/><rect width="8" height="16" fill="${b}"/></pattern>`);
      else if (c.bgStyle === 'metade') defs.push(`<linearGradient id="${id}pg" x1="0" y1="0" x2="1" y2="1"><stop offset=".5" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/></linearGradient>`);
      else if (c.bgStyle !== 'conic') defs.push(`<linearGradient id="${id}pg" x1="0" y1="0" x2="${c.bgStyle === 'linear' ? 0 : 1}" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`);
      if (c.bgStyle === 'conic') {
        const sl = Array.from({ length: 16 }, (_, k) => { const t0 = (k * 22.5) * Math.PI / 180, t1 = ((k + 1) * 22.5) * Math.PI / 180; return `<path d="M60 60 L${(60 + 100 * Math.cos(t0)).toFixed(1)} ${(60 + 100 * Math.sin(t0)).toFixed(1)} L${(60 + 100 * Math.cos(t1)).toFixed(1)} ${(60 + 100 * Math.sin(t1)).toFixed(1)} Z" fill="${k % 2 ? b : a}"/>`; }).join('');
        L.push(`<rect width="120" height="120" fill="${a}"/><g>${sl}<animateTransform attributeName="transform" type="rotate" from="0 60 60" to="360 60 60" dur="40s" repeatCount="indefinite"/></g>`);
      } else {
        L.push(`<rect width="120" height="120" fill="url(#${id}pg)"/>`);
      }
    } else if (c.bg === 'alvo') {
      const base = c.bgColor, dk = shade(base, isLight(base) ? -0.12 : 0.14);
      L.push(`<rect width="120" height="120" fill="${base}"/>` + [84, 66, 48, 30].map((r, i) => `<circle cx="60" cy="58" r="${r}" fill="${i % 2 ? base : dk}"/>`).join('') + `<g stroke="${dk}" stroke-width="1.5"><path d="M60 0 V18 M60 98 V120 M0 58 H18 M102 58 H120"/></g>`);
    } else if (c.bg === 'grade') {
      defs.push(`<linearGradient id="${id}sw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0b3a"/><stop offset=".55" stop-color="#7a1f7a"/><stop offset="1" stop-color="#ff5f8f"/></linearGradient><linearGradient id="${id}su" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#ff4f9a"/></linearGradient>`);
      const hz = 72;
      const stripes = [50, 56, 61, 65, 68].map((y, i) => `<rect x="30" y="${y}" width="60" height="${1.2 + i * 0.5}" fill="#3a0f4a"/>`).join('');
      const vl = Array.from({ length: 13 }, (_, k) => { const x = -60 + k * 20; return `<path d="M60 ${hz} L${x} 120"/>`; }).join('');
      const hl = [76, 81, 88, 97, 110].map((y) => `<path d="M0 ${y} H120"/>`).join('');
      L.push(`<rect width="120" height="120" fill="url(#${id}sw)"/><circle cx="60" cy="52" r="26" fill="url(#${id}su)"/>${stripes}<rect y="${hz}" width="120" height="48" fill="#120626"/><g stroke="#ff4fd8" stroke-width=".9" opacity=".85">${vl}${hl}</g><path d="M0 ${hz} H120" stroke="#3df5ff" stroke-width="1.4"/>`);
    } else if (c.bg === 'praia') {
      defs.push(`<linearGradient id="${id}pc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ec8ff"/><stop offset="1" stop-color="#c9f1ff"/></linearGradient>`);
      L.push(`<rect width="120" height="120" fill="url(#${id}pc)"/><circle cx="96" cy="22" r="11" fill="#ffe27a"/><path d="M0 74 Q30 70 60 74 T120 74 V120 H0 Z" fill="#1f8fd6"/><path d="M0 80 Q30 76 60 80 T120 80" fill="none" stroke="#bfe9ff" stroke-width="1.4" opacity=".8"/><path d="M0 96 Q40 86 80 94 T120 92 V120 H0 Z" fill="#f4d79a"/><g fill="#2f8a4a"><path d="M12 96 C14 80 16 66 20 54 L22 55 C19 68 18 82 17 96 Z" fill="#8a5a2b"/><path d="M21 54 C12 48 4 52 0 58 C8 52 14 54 21 56 Z M21 54 C26 44 36 44 40 50 C34 46 28 48 22 56 Z M21 54 C16 44 8 42 2 44 C10 46 16 50 21 56 Z M21 54 C30 52 38 58 40 64 C34 58 28 56 21 56 Z"/></g>`);
    } else if (c.bg === 'disco') {
      const spots = [[14, 30, '#ff4fd8'], [100, 24, '#3df5ff'], [24, 92, '#ffd400'], [96, 96, '#c6f16d'], [60, 108, '#8b5cf6'], [8, 64, '#3df5ff'], [112, 62, '#ff6a1f']];
      const tiles = [];
      for (let y = -12; y <= 12; y += 5) for (let x = -12; x <= 12; x += 5) if (x * x + y * y < 150) tiles.push(`<rect x="${60 + x - 2}" y="${14 + y - 2}" width="4.2" height="4.2" fill="${(x + y) % 10 ? '#c9d1dc' : '#ffffff'}" opacity="${(x * y) % 3 ? 0.9 : 0.6}"/>`);
      L.push(`<rect width="120" height="120" fill="#120d1f"/>${spots.map(([x, y, col], i) => `<circle cx="${x}" cy="${y}" r="${6 + (i % 3) * 3}" fill="${col}" opacity=".35"><animate attributeName="opacity" values=".15;.55;.15" dur="${1.6 + i * 0.3}s" repeatCount="indefinite"/></circle>`).join('')}<path d="M60 0 V2" stroke="#888" stroke-width="1"/><circle cx="60" cy="14" r="13" fill="#6b7280"/>${tiles.join('')}<circle cx="55" cy="9" r="3" fill="#fff" opacity=".9"/>`);
    } else if (c.bg === 'chuva') {
      defs.push(`<linearGradient id="${id}ch2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1030"/><stop offset="1" stop-color="#2a0f3f"/></linearGradient>`);
      const drops = Array.from({ length: 22 }, (_, k) => { const x = (k * 37) % 124, y = (k * 53) % 120, col = k % 3 ? '#3df5ff' : '#ff4fd8'; return `<path d="M${x} ${y} l-3 10" stroke="${col}" stroke-width="1.1" opacity=".7"/>`; }).join('');
      L.push(`<rect width="120" height="120" fill="url(#${id}ch2)"/><g>${drops}<animateTransform attributeName="transform" type="translate" values="0 -24;-6 0" dur=".9s" repeatCount="indefinite"/></g><g>${drops}<animateTransform attributeName="transform" type="translate" values="6 -144;0 -120" dur=".9s" repeatCount="indefinite"/></g><rect y="108" width="120" height="12" fill="#3df5ff" opacity=".12"/>`);
    } else if (c.bg === 'arena') {
      defs.push(`<linearGradient id="${id}ar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060a"/><stop offset="1" stop-color="#1b2030"/></linearGradient><linearGradient id="${id}bm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`);
      const crowd = Array.from({ length: 16 }, (_, k) => { const x = 4 + k * 7.6, y = 98 + (k % 3) * 2; return `<circle cx="${x}" cy="${y}" r="4"/><rect x="${x - 4.5}" y="${y + 3}" width="9" height="20" rx="4"/>`; }).join('');
      const arms = [[10, 92], [33, 90], [56, 93], [79, 89], [103, 92]].map(([x, y]) => `<path d="M${x} ${y + 6} L${x - 3} ${y - 8}" stroke="#0b0d14" stroke-width="2.6" stroke-linecap="round"/>`).join('');
      const lights = Array.from({ length: 24 }, (_, k) => `<circle cx="${(k * 29) % 118 + 1}" cy="${40 + (k * 17) % 46}" r=".9" fill="#fff" opacity=".7"><animate attributeName="opacity" values=".1;.9;.1" dur="${1.2 + (k % 5) * 0.4}s" begin="${(k % 7) * 0.2}s" repeatCount="indefinite"/></circle>`).join('');
      L.push(`<rect width="120" height="120" fill="url(#${id}ar)"/><path d="M8 0 L20 0 L70 110 L40 110 Z" fill="url(#${id}bm)"/><path d="M100 0 L112 0 L80 110 L50 110 Z" fill="url(#${id}bm)"/>${lights}<g fill="#0b0d14">${crowd}</g>${arms}`);
    } else {
      L.push(`<rect width="120" height="120" fill="${c.bgColor}"/>`);
    }

    // Efeito atrás do personagem
    if (c.aura === 'brilho') {
      defs.push(`<radialGradient id="${id}a"><stop offset="0" stop-color="${A('#ffffff')}" stop-opacity=".9"/><stop offset="1" stop-color="${A('#ffffff')}" stop-opacity="0"/></radialGradient>`);
      L.push(`<circle cx="60" cy="58" r="48" fill="url(#${id}a)"/>`);
    } else if (c.aura === 'fogo') {
      L.push(`<path d="M22 118 C10 90 26 76 24 56 C34 66 34 74 38 70 C34 50 46 34 44 14 C56 30 58 40 60 30 C64 40 70 26 76 14 C76 34 86 50 82 70 C86 74 88 64 96 56 C94 76 110 90 98 118 Z" fill="#ff6a1f" opacity=".9"/><path d="M34 118 C28 100 38 90 38 76 C46 86 48 78 52 70 C56 80 60 60 62 50 C66 62 72 74 72 82 C78 78 80 72 84 70 C86 88 94 100 86 118 Z" fill="#ffc53d"/>`);
    } else if (c.aura === 'neon') {
      L.push(`<circle cx="60" cy="58" r="44" fill="none" stroke="${A('#3df5ff')}" stroke-width="3" opacity=".9"/><circle cx="60" cy="58" r="49" fill="none" stroke="${c.auraColor ? shade(c.auraColor, 0.35) : '#ff4fd8'}" stroke-width="2" opacity=".7"/>`);
    } else if (c.aura === 'notas') {
      L.push(`<g fill="${ink}" opacity=".55" font-family="Segoe UI Symbol, Noto Sans Symbols, sans-serif" font-weight="700"><text x="14" y="34" font-size="16">♪</text><text x="94" y="30" font-size="18">♫</text><text x="100" y="74" font-size="13">♪</text><text x="8" y="80" font-size="14">♫</text></g>`);
    } else if (c.aura === 'raio') {
      const bolt = (x, s) => `<path transform="translate(${x} 18) scale(${s})" d="M10 0 L2 18 L9 18 L4 34 L18 12 L11 12 L16 0 Z" fill="#ffd400" stroke="#d19a00" stroke-width="1"/>`;
      L.push(bolt(8, 0.9) + bolt(94, 1));
    } else if (c.aura === 'faiscas') {
      const sp = (x, y, r) => `<path d="M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z" fill="#fff" opacity=".95"/>`;
      L.push(`<g>${sp(18, 26, 7)}${sp(100, 20, 5)}${sp(104, 70, 6)}${sp(14, 72, 4)}${sp(30, 12, 3)}${sp(90, 44, 3)}</g>`);
    } else if (c.aura === 'ondas') {
      const arcs = [[28, 40, 76, 18], [20, 32, 84, 6], [12, 24, 92, -6]];
      L.push(`<g fill="none" stroke="${A('#7b5cff')}" stroke-width="2.6" stroke-linecap="round" opacity=".75">${arcs.map(([x, y1, y2, q]) => `<path d="M${x} ${y1} Q${q} 58 ${x} ${y2}"/><path d="M${120 - x} ${y1} Q${120 - q} 58 ${120 - x} ${y2}"/>`).join('')}</g>`);
    } else if (c.aura === 'coracoes') {
      const heart = (x, y, s, o) => `<path d="M${x} ${y + s} C${x - s * 1.5} ${y} ${x - s * 0.9} ${y - s} ${x} ${y - s * 0.3} C${x + s * 0.9} ${y - s} ${x + s * 1.5} ${y} ${x} ${y + s} Z" fill="#ff5fa8" opacity="${o}"/>`;
      L.push(heart(16, 28, 7, 0.9) + heart(102, 24, 6, 0.8) + heart(106, 68, 8, 0.9) + heart(12, 74, 5, 0.7) + heart(30, 12, 4, 0.6) + heart(88, 44, 3.5, 0.6));
    } else if (c.aura === 'asas' || c.aura === 'fenix') {
      const wing = 'M44 88 C26 86 8 74 2 50 C12 58 20 60 26 58 C16 52 10 42 8 32 C18 42 28 46 34 46 C28 40 26 32 27 22 C36 36 44 46 48 62 Z';
      if (c.aura === 'fenix') {
        defs.push(`<linearGradient id="${id}w" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff1744"/><stop offset=".5" stop-color="#ff6d00"/><stop offset="1" stop-color="#ffd400"/></linearGradient>`);
        L.push(`<g fill="url(#${id}w)"><animate attributeName="opacity" values="1;.75;1" dur="1.3s" repeatCount="indefinite"/><path d="${wing}"/><path d="${wing}" transform="translate(120 0) scale(-1 1)"/></g>`);
      } else {
        L.push(`<g fill="#fafafa" stroke="#c9ced8" stroke-width="1"><path d="${wing}"/><path d="${wing}" transform="translate(120 0) scale(-1 1)"/></g>`);
      }
    } else if (c.aura === 'orbita') {
      const orbit = 'M8 58 A52 17 0 1 0 112 58 A52 17 0 1 0 8 58';
      L.push(`<g transform="rotate(-16 60 58)"><path d="${orbit}" fill="none" stroke="#9fb4ff" stroke-width="1.4" opacity=".8"/><circle r="4.5" fill="#ffc53d"><animateMotion dur="7s" repeatCount="indefinite" path="${orbit}"/></circle><circle r="3" fill="#ff5fa8"><animateMotion dur="7s" begin="-3.5s" repeatCount="indefinite" path="${orbit}"/></circle></g>`);
    } else if (c.aura === 'pulso') {
      const col = A('#c6f16d');
      L.push([0, 1, 2].map((k) => `<circle cx="60" cy="58" r="30" fill="none" stroke="${col}" stroke-width="2.4" opacity="0"><animate attributeName="r" values="30;58" dur="2.4s" begin="${k * 0.8}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".9;0" dur="2.4s" begin="${k * 0.8}s" repeatCount="indefinite"/></circle>`).join(''));
    } else if (c.aura === 'confete') {
      const cols = c.auraColor ? [c.auraColor, shade(c.auraColor, 0.4), shade(c.auraColor, -0.3)] : ['#ff4fd8', '#ffd400', '#3df5ff', '#c6f16d', '#ff6a1f'];
      const bits = [[12, 20, 20], [24, 44, -30], [8, 70, 50], [20, 96, 10], [102, 16, -20], [94, 40, 40], [110, 66, -50], [100, 94, 25], [34, 10, 60], [86, 8, -10], [16, 58, 0], [106, 82, 70]];
      L.push(`<g>${bits.map(([x, y, r], i) => i % 3 === 2 ? `<circle cx="${x}" cy="${y}" r="2" fill="${cols[i % cols.length]}"/>` : `<rect x="${x - 3}" y="${y - 1.5}" width="6" height="3" rx=".8" fill="${cols[i % cols.length]}" transform="rotate(${r} ${x} ${y})"/>`).join('')}<animateTransform attributeName="transform" type="translate" values="0 -2;0 3;0 -2" dur="3s" repeatCount="indefinite"/></g>`);
    } else if (c.aura === 'vinilgira') {
      const lab = A('#c6f16d');
      L.push(`<g><circle cx="60" cy="58" r="54" fill="#121214"/>${[50, 45, 40, 35, 30].map((r) => `<circle cx="60" cy="58" r="${r}" fill="none" stroke="#2a2a30" stroke-width="1"/>`).join('')}<path d="M60 8 A50 50 0 0 1 104 34" fill="none" stroke="#fff" stroke-width="3" opacity=".12"/><circle cx="60" cy="58" r="14" fill="${lab}"/><circle cx="60" cy="58" r="2" fill="#121214"/><animateTransform attributeName="transform" type="rotate" from="0 60 58" to="360 60 58" dur="6s" repeatCount="indefinite"/></g>`);
    } else if (c.aura === 'eqradial') {
      const col = A('#3df5ff');
      const bars = Array.from({ length: 28 }, (_, k) => { const t = k * (360 / 28) * Math.PI / 180, len = 6 + ((k * 7) % 11), x1 = 60 + 42 * Math.cos(t), y1 = 58 + 42 * Math.sin(t), x2 = 60 + (42 + len) * Math.cos(t), y2 = 58 + (42 + len) * Math.sin(t); return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}"><animate attributeName="opacity" values="1;.25;1" dur="${0.6 + (k % 4) * 0.2}s" repeatCount="indefinite"/></path>`; }).join('');
      L.push(`<g stroke="${col}" stroke-width="3" stroke-linecap="round">${bars}</g>`);
    } else if (c.aura === 'fumaca') {
      const col = A('#dfe3ea');
      defs.push(`<radialGradient id="${id}fm"><stop offset="0" stop-color="${col}" stop-opacity=".75"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`);
      L.push([[16, 104, 26], [46, 112, 24], [80, 110, 26], [106, 102, 24], [4, 84, 18], [116, 80, 18]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}fm)"><animate attributeName="cy" values="${y};${y - 8};${y}" dur="${4 + i * 0.6}s" repeatCount="indefinite"/></circle>`).join(''));
    } else if (c.aura === 'mosca') {
      const col = A('#c6f16d');
      L.push(`<g fill="none" stroke="${col}">${[52, 42, 32].map((r, i) => `<circle cx="60" cy="58" r="${r}" stroke-width="${3 - i * 0.6}" opacity="${0.95 - i * 0.2}"/>`).join('')}<path d="M60 0 V14 M60 102 V120 M2 58 H16 M104 58 H118" stroke-width="2.4" stroke-linecap="round"/></g><g><circle cx="60" cy="58" r="52" fill="none" stroke="${col}" stroke-width="5" stroke-dasharray="6 26" opacity=".7"/><animateTransform attributeName="transform" type="rotate" from="0 60 58" to="360 60 58" dur="10s" repeatCount="indefinite"/></g>`);
    } else if (c.aura === 'neve') {
      const col = A('#ffffff');
      const fl = [[10, 6, 2.2], [26, 30, 1.4], [100, 12, 2], [112, 44, 1.5], [16, 64, 1.8], [96, 70, 2.4], [40, 4, 1.2], [84, 26, 1.3], [6, 96, 1.6], [108, 100, 1.9]];
      const g = fl.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
      L.push(`<g fill="${col}" opacity=".9"><g>${g}<animateTransform attributeName="transform" type="translate" values="0 -120;3 0" dur="8s" repeatCount="indefinite"/></g><g>${g}<animateTransform attributeName="transform" type="translate" values="0 0;3 120" dur="8s" repeatCount="indefinite"/></g></g>`);
    } else if (c.aura === 'bolhas') {
      const col = A('#9fe8ff');
      L.push([[14, 3.5, 5], [26, 5, 7], [96, 4, 6], [108, 6, 8], [20, 2.5, 4.4], [102, 2.5, 5.2]].map(([x, r, d], i) => `<circle cx="${x}" cy="120" r="${r}" fill="${col}" fill-opacity=".18" stroke="${col}" stroke-width="1.2"><animate attributeName="cy" values="126;-8" dur="${d}s" begin="${i * 0.7}s" repeatCount="indefinite"/></circle>`).join(''));
    } else if (c.aura === 'laser') {
      const cols = c.auraColor ? [c.auraColor, c.auraColor] : ['#3df5ff', '#ff4fd8'];
      const beams = [[0, 120, 70, 0, cols[0]], [120, 120, 50, 0, cols[1]], [0, 120, 120, 30, cols[1]], [120, 120, 0, 24, cols[0]]];
      L.push(`<g stroke-linecap="round">${beams.map(([x1, y1, x2, y2, col], i) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${col}" stroke-width="5" opacity=".25"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${col}" stroke-width="1.6"><animate attributeName="opacity" values="1;.2;1" dur="${0.8 + i * 0.25}s" repeatCount="indefinite"/></path>`).join('')}</g>`);
    } else if (c.aura === 'holofote') {
      const col = A('#fff6c8');
      defs.push(`<linearGradient id="${id}hf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".85"/><stop offset="1" stop-color="${col}" stop-opacity=".1"/></linearGradient>`);
      L.push(`<path d="M50 -2 L70 -2 L104 120 L16 120 Z" fill="url(#${id}hf)"><animate attributeName="opacity" values=".8;1;.8" dur="3s" repeatCount="indefinite"/></path><ellipse cx="60" cy="116" rx="44" ry="6" fill="${col}" opacity=".45"/>`);
    } else if (c.aura === 'cometas') {
      const col = A('#ffd400');
      defs.push(`<linearGradient id="${id}cm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${col}" stop-opacity="0"/><stop offset="1" stop-color="${col}"/></linearGradient>`);
      const comet = (y, d, b) => `<g><path d="M-30 ${y} L0 ${y + 10}" stroke="url(#${id}cm)" stroke-width="2.4" stroke-linecap="round"/><circle cx="0" cy="${y + 10}" r="2.6" fill="#fff"/><animateTransform attributeName="transform" type="translate" values="-10 -20;150 30" dur="${d}s" begin="${b}s" repeatCount="indefinite"/></g>`;
      L.push(comet(10, 3.2, 0) + comet(40, 4, 1.4) + comet(70, 3.6, 2.4));
    } else if (c.aura === 'halo') {
      const col = A('#ffd76a');
      defs.push(`<radialGradient id="${id}hl2"><stop offset=".55" stop-color="${col}" stop-opacity="0"/><stop offset=".75" stop-color="${col}" stop-opacity=".75"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`);
      const rays = Array.from({ length: 16 }, (_, k) => { const t = k * 22.5 * Math.PI / 180; return `<path d="M${(60 + 30 * Math.cos(t)).toFixed(1)} ${(50 + 30 * Math.sin(t)).toFixed(1)} L${(60 + 70 * Math.cos(t)).toFixed(1)} ${(50 + 70 * Math.sin(t)).toFixed(1)}"/>`; }).join('');
      L.push(`<g stroke="${col}" stroke-width="2" opacity=".5">${rays}<animateTransform attributeName="transform" type="rotate" from="0 60 50" to="360 60 50" dur="30s" repeatCount="indefinite"/></g><circle cx="60" cy="50" r="46" fill="url(#${id}hl2)"><animate attributeName="r" values="44;50;44" dur="3s" repeatCount="indefinite"/></circle>`);
    }

    // NA MOSCA: tudo daqui para baixo é o boneco, desenhado dentro de um grupo com luz e sombra (efeito 3D)
    const charStart = L.length;

    // Cabelo de trás
    if (c.hair === 'black') L.push(`<circle cx="60" cy="44" r="32" fill="${hc}"/>`);
    if (c.hair === 'cacheado') L.push(`<g fill="${hc}"><circle cx="41" cy="42" r="12"/><circle cx="51" cy="31" r="13"/><circle cx="67" cy="30" r="13"/><circle cx="79" cy="41" r="12"/><circle cx="38" cy="56" r="9"/><circle cx="82" cy="56" r="9"/></g>`);
    if (c.hair === 'longo') L.push(`<path d="M36 50 C34 28 48 22 60 22 C74 22 86 28 84 50 L87 98 C80 102 74 100 72 96 L72 72 L48 72 L48 96 C46 100 40 102 33 98 Z" fill="${hc}"/>`);
    if (c.hair === 'rabo') L.push(`<path d="M74 30 C94 34 98 60 90 86 C88 70 84 58 76 48 Z" fill="${hc}"/>`);
    if (c.hair === 'puffs') L.push(`<circle cx="37" cy="29" r="12.5" fill="${hc}"/><circle cx="83" cy="29" r="12.5" fill="${hc}"/>`);
    if (c.hair === 'dreads') L.push(`<g stroke-linecap="round" fill="none">${[37, 42, 47, 73, 78, 83].map((x) => { const d = `M${x} 42 C${x + (x < 60 ? -3 : 3)} 62 ${x + (x < 60 ? -2 : 2)} 80 ${x + (x < 60 ? -4 : 4)} 94`; return `<path d="${d}" stroke="${hc}" stroke-width="5.5"/><path d="${d}" stroke="${hcD}" stroke-width="5.5" stroke-dasharray="1.5 5"/>`; }).join('')}</g>`);
    if (c.hair === 'chamas') {
      defs.push(`<linearGradient id="${id}h" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff1744"/><stop offset=".5" stop-color="#ff6d00"/><stop offset="1" stop-color="#ffd400"/></linearGradient>`);
      L.push(`<path d="M34 60 C26 44 30 30 36 22 C36 30 40 32 42 30 C40 20 46 10 54 4 C54 14 58 18 62 16 C64 10 72 6 78 8 C74 14 76 22 80 24 C82 20 86 18 90 20 C84 28 92 44 86 60 Z" fill="url(#${id}h)"><animate attributeName="opacity" values="1;.8;1" dur="1.1s" repeatCount="indefinite"/></path>`);
    }
    if (c.hair === 'trancas') L.push(`<g stroke="${hc}" stroke-width="4.2" stroke-linecap="round">${[38, 43, 48, 72, 77, 82].map((x) => `<path d="M${x} 44 C${x + (x < 60 ? -3 : 3)} 64 ${x + (x < 60 ? -2 : 2)} 82 ${x + (x < 60 ? -4 : 4)} 96" fill="none"/>`).join('')}</g>`);

    // Roupa
    const shoulders = 'M14 122 C14 98 34 86 60 86 C86 86 106 98 106 122 Z';
    if (c.top === 'moletom') L.push(`<ellipse cx="60" cy="90" rx="27" ry="10" fill="${tcD}"/>`);
    L.push(`<rect x="52" y="68" width="16" height="22" rx="6" fill="${skinD}"/>`);
    if (c.top === 'regata') {
      L.push(`<path d="${shoulders}" fill="${skin}"/><path d="M34 122 C34 104 41 93 47 88 L52 88 Q60 99 68 88 L73 88 C79 93 86 104 86 122 Z" fill="${tc}"/>`);
    } else {
      let base = tc;
      if (c.top === 'colete' || c.top === 'varsity') base = '#f4f4f5';
      if (c.top === 'couro') base = '#1f1f23';
      if (c.top === 'xadrez') {
        defs.push(`<pattern id="${id}x" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="${tc}"/><rect width="12" height="4.5" fill="${shade(tc, -0.35)}" opacity=".55"/><rect width="4.5" height="12" fill="${shade(tc, -0.35)}" opacity=".45"/><rect x="8" width="1" height="12" fill="${isLight(tc) ? '#18181b' : '#fff'}" opacity=".25"/></pattern>`);
        base = `url(#${id}x)`;
      }
      if (c.top === 'armadura') {
        defs.push(`<linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".45" stop-color="${gold}"/><stop offset="1" stop-color="${goldD}"/></linearGradient>`);
        base = `url(#${id}m)`;
      }
      L.push(`<path d="${shoulders}" fill="${base}"/>`);
      if (c.top === 'listrada') {
        defs.push(`<clipPath id="${id}k"><path d="${shoulders}"/></clipPath>`);
        L.push(`<g clip-path="url(#${id}k)" fill="${isLight(tc) ? shade(tc, -0.45) : shade(tc, 0.55)}"><rect y="95" width="120" height="4.5"/><rect y="105" width="120" height="4.5"/><rect y="115" width="120" height="4.5"/></g><path d="M50 86 Q60 97 70 86 Z" fill="${skinD}"/><path d="M49 86 Q60 99 71 86" fill="none" stroke="${tcD}" stroke-width="2"/>`);
      }
      if (c.top === 'xadrez') L.push(`<path d="M50 86 L60 102 L70 86 Z" fill="#f4f4f5"/><path d="M50 86 L57 98 L45 93 Z M70 86 L63 98 L75 93 Z" fill="${tcD}"/><circle cx="60" cy="108" r="1.2" fill="${tcD}"/><circle cx="60" cy="116" r="1.2" fill="${tcD}"/>`);
      if (c.top === 'colete') L.push(`<path d="M50 86 Q60 96 70 86 Z" fill="${skinD}"/><path d="M30 122 C29 104 38 92 47 88 L60 100 L73 88 C82 92 91 104 90 122 Z" fill="${tc}"/><path d="M33 108 Q60 113 87 108 M31 118 Q60 122 89 118" fill="none" stroke="${tcD}" stroke-width="2"/><path d="M60 100 L60 122" stroke="${tcL}" stroke-width="1.6"/>`);
      if (c.top === 'varsity') L.push(`<path d="M32 122 C32 102 40 91 50 87 L70 87 C80 91 88 102 88 122 Z" fill="${tc}"/><path d="M49 86 Q60 98 71 86" fill="none" stroke="#f4f4f5" stroke-width="4"/><path d="M49 86 Q60 98 71 86" fill="none" stroke="${tcD}" stroke-width="1.4"/><text x="45" y="112" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="13" fill="${gold}" stroke="#f4f4f5" stroke-width=".8">S</text><g fill="#f4f4f5"><circle cx="60" cy="103" r="1.3"/><circle cx="60" cy="111" r="1.3"/><circle cx="60" cy="119" r="1.3"/></g>`);
      if (c.top === 'couro') L.push(`<path d="M52 86 L60 97 L68 86 Z" fill="${tc}"/><path d="M50 86 L58 104 L43 97 Z" fill="#2e2e34"/><path d="M70 86 L65 100 L79 94 Z" fill="#2e2e34"/><path d="M58 104 L66 122" stroke="#c8c8d0" stroke-width="1.8" stroke-dasharray="1.5 1"/><g fill="#c8c8d0"><circle cx="28" cy="100" r="1.3"/><circle cx="33" cy="97" r="1.3"/><circle cx="92" cy="100" r="1.3"/><circle cx="87" cy="97" r="1.3"/></g>`);
      if (c.top === 'armadura') L.push(`<ellipse cx="24" cy="104" rx="14" ry="10" fill="url(#${id}m)" stroke="${goldD}" stroke-width="1.4"/><ellipse cx="96" cy="104" rx="14" ry="10" fill="url(#${id}m)" stroke="${goldD}" stroke-width="1.4"/><path d="M50 86 Q60 96 70 86" fill="none" stroke="${goldD}" stroke-width="3"/><path d="M44 100 Q60 108 76 100 M42 112 Q60 120 78 112" fill="none" stroke="${goldD}" stroke-width="1.4"/><circle cx="60" cy="104" r="4.2" fill="#e5484d" stroke="${goldD}" stroke-width="1.2"/><circle cx="58.6" cy="102.6" r="1.2" fill="#fff" opacity=".7"/>`);
      if (c.top === 'manto') L.push(`<path d="M24 102 C34 88 50 86 60 93 C70 86 86 88 96 102 C86 97 72 97 60 102 C48 97 34 97 24 102 Z" fill="#fafafa" stroke="#e0e0e6" stroke-width=".8"/><g fill="#18181b">${[32, 42, 52, 68, 78, 88].map((x, i) => `<ellipse cx="${x}" cy="${96 + (i % 2)}" rx=".9" ry="1.6"/>`).join('')}</g><path d="M46 104 L74 104" stroke="${gold}" stroke-width="1.6"/><circle cx="60" cy="104" r="4" fill="${gold}" stroke="${goldD}" stroke-width="1.2"/>`);
      if (c.top === 'camiseta') L.push(`<path d="M50 86 Q60 97 70 86 Z" fill="${skinD}"/><path d="M49 86 Q60 99 71 86" fill="none" stroke="${tcD}" stroke-width="2"/>`);
      if (c.top === 'moletom') L.push(`<path d="M50 86 Q60 96 70 86 Z" fill="${skinD}"/><path d="M55 93 L54 106 M65 93 L66 106" stroke="#f4f4f5" stroke-width="1.6" stroke-linecap="round"/><rect x="44" y="106" width="32" height="12" rx="4" fill="none" stroke="${tcD}" stroke-width="1.6"/>`);
      if (c.top === 'jaqueta') L.push(`<path d="M50 86 L60 112 L70 86 Z" fill="#f2f2f2"/><path d="M50 86 L58 110 L45 97 Z M70 86 L62 110 L75 97 Z" fill="${tcD}"/><path d="M60 112 L60 122" stroke="${tcD}" stroke-width="1.5"/>`);
      if (c.top === 'camisa10') L.push(`<path d="M50 86 L60 98 L70 86" fill="${skinD}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><text x="60" y="117" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="15" fill="#fff">10</text><path d="M20 108 L28 100 M100 108 L92 100" stroke="#fff" stroke-width="3"/>`);
      if (c.top === 'puffer') L.push(`<path d="M50 86 Q60 95 70 86 Z" fill="${skinD}"/><path d="M22 104 Q60 96 98 104 M17 115 Q60 106 103 115" fill="none" stroke="${tcD}" stroke-width="2.2"/><path d="M60 92 L60 122" stroke="${tcL}" stroke-width="1.6"/>`);
      if (c.top === 'terno') L.push(`<path d="M50 86 L60 114 L70 86 Z" fill="#fafafa"/><path d="M58 88 L62 88 L63.5 104 L60 109 L56.5 104 Z" fill="#d6283a"/><path d="M50 86 L59 112 L44 98 Z M70 86 L61 112 L76 98 Z" fill="${tcD}"/>`);
    }

    // Volume da roupa: luz de cima à esquerda, sombra embaixo e a sombra do queixo no peito
    defs.push(`<linearGradient id="${id}tb" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>`);
    defs.push(`<radialGradient id="${id}ch" cx=".5" cy=".2" r=".6"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`);
    L.push(`<path d="${shoulders}" fill="url(#${id}tb)"/><ellipse cx="60" cy="89" rx="12" ry="5" fill="url(#${id}ch)"/>`);

    // Joias no corpo
    if (c.jewel === 'corrente' || c.jewel === 'pingente' || c.jewel === 'microfone') L.push(`<path d="M47 88 Q60 104 73 88" fill="none" stroke="${gold}" stroke-width="2.6" stroke-dasharray="3 1.6"/>`);
    if (c.jewel === 'pingente') L.push(`<circle cx="60" cy="101" r="5" fill="${gold}" stroke="${goldD}" stroke-width="1.2"/><circle cx="60" cy="101" r="2" fill="${goldD}"/>`);
    if (c.jewel === 'microfone') L.push(`<rect x="57.5" y="101" width="5" height="9" rx="2" fill="${goldD}"/><circle cx="60" cy="100" r="4.4" fill="${gold}"/>`);
    if (c.jewel === 'perolas') {
      const pts = Array.from({ length: 11 }, (_, k) => { const t = k / 10; return [(1 - t) * (1 - t) * 46 + 2 * (1 - t) * t * 60 + t * t * 74, (1 - t) * (1 - t) * 88 + 2 * (1 - t) * t * 106 + t * t * 88]; });
      L.push(pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.9" fill="#fbf8f2" stroke="#d9d2c3" stroke-width=".5"/>`).join(''));
    }
    if (c.jewel === 'medalha') L.push(`<path d="M50 87 L57 100 L63 100 L70 87 L65 87 L60 96 L55 87 Z" fill="#2f5bff"/><circle cx="60" cy="106" r="6.5" fill="${gold}" stroke="${goldD}" stroke-width="1.3"/><path d="M60 102 L61.2 104.8 L64 105 L61.9 106.8 L62.5 109.6 L60 108.1 L57.5 109.6 L58.1 106.8 L56 105 L58.8 104.8 Z" fill="${goldD}"/>`);
    if (c.jewel === 'cubana') L.push(`<path d="M45 88 Q60 107 75 88" fill="none" stroke="${goldD}" stroke-width="5.6"/><path d="M45 88 Q60 107 75 88" fill="none" stroke="${gold}" stroke-width="4.2" stroke-dasharray="3.2 1.1"/>`);
    if (c.jewel === 'disco') L.push(`<path d="M47 88 Q60 100 73 88" fill="none" stroke="${gold}" stroke-width="2.2" stroke-dasharray="3 1.6"/><circle cx="60" cy="103" r="7.5" fill="${gold}" stroke="${goldD}" stroke-width="1"/><circle cx="60" cy="103" r="5.4" fill="none" stroke="${goldD}" stroke-width=".6"/><circle cx="60" cy="103" r="3.4" fill="none" stroke="${goldD}" stroke-width=".6"/><circle cx="60" cy="103" r="1.5" fill="#1d1a19"/>`);
    if (c.jewel === 'diamante') L.push(`<path d="M51 83 Q60 88 69 83" fill="none" stroke="#e8f8ff" stroke-width="2.6"/><path d="M60 88 L60 92" stroke="#9fdcff" stroke-width="1"/><path d="M60 92 L66.5 97.5 L60 107 L53.5 97.5 Z" fill="#d8f3ff" stroke="#7cc9f0" stroke-width="1.1"/><path d="M53.5 97.5 L66.5 97.5 M60 92 L57.5 97.5 L60 107 L62.5 97.5 Z" fill="none" stroke="#7cc9f0" stroke-width=".6"/><path d="M68 92 L69 94.5 L71.5 95.5 L69 96.5 L68 99 L67 96.5 L64.5 95.5 L67 94.5 Z" fill="#fff"><animate attributeName="opacity" values="1;0;1" dur="1.8s" repeatCount="indefinite"/></path>`);
    if (c.jewel === 'gelo') L.push(`<path d="M45 88 Q60 108 75 88" fill="none" stroke="#e8f8ff" stroke-width="3.6" stroke-dasharray="3 1.4"/><path d="M45 88 Q60 108 75 88" fill="none" stroke="#9fdcff" stroke-width="1" stroke-dasharray="1 3.4"/><circle cx="60" cy="103" r="5.5" fill="#e8f8ff" stroke="#9fdcff" stroke-width="1.4"/>`);

    // Cabeça
    L.push(`<circle cx="39" cy="57" r="5.5" fill="${skinD}"/><circle cx="81" cy="57" r="5.5" fill="${skinD}"/>`);
    L.push(`<ellipse cx="60" cy="54" rx="21.5" ry="24.5" fill="${skin}"/>`);
    // Volume do rosto: brilho na testa, sombra no queixo e nas laterais
    defs.push(`<radialGradient id="${id}hd" cx=".4" cy=".3" r=".78"><stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".78" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></radialGradient>`);
    L.push(`<ellipse cx="60" cy="54" rx="21.5" ry="24.5" fill="url(#${id}hd)"/><ellipse cx="53" cy="41" rx="6" ry="3.2" fill="#fff" opacity=".16" transform="rotate(-18 53 41)"/>`);
    L.push(`<ellipse cx="49" cy="63" rx="4" ry="2.2" fill="#ff7b7b" opacity=".22"/><ellipse cx="71" cy="63" rx="4" ry="2.2" fill="#ff7b7b" opacity=".22"/>`);
    if (c.jewel === 'piercing') L.push(`<circle cx="56.6" cy="60" r="1.1" fill="#d7dbe3"/><path d="M58 61.2 A2.2 2.2 0 0 0 62 61.2" fill="none" stroke="#c9ced6" stroke-width="1.3"/><circle cx="82" cy="61" r="1.6" fill="none" stroke="#c9ced6" stroke-width="1.1"/>`);
    if (c.jewel === 'diamante') L.push(`<path d="M38 60.5 L40 63 L38 65.5 L36 63 Z M82 60.5 L84 63 L82 65.5 L80 63 Z" fill="#e8f8ff" stroke="#7cc9f0" stroke-width=".8"/>`);
    if (c.jewel === 'brinco') L.push(`<circle cx="38" cy="63" r="2.4" fill="#e8f8ff" stroke="#9fdcff"/><circle cx="82" cy="63" r="2.4" fill="#e8f8ff" stroke="#9fdcff"/>`);

    // Barba
    if (c.beard === 'costeleta') L.push(`<path d="M38.6 44 L42.6 44 L43.2 60 Q41 62.5 39.2 59 Z M81.4 44 L77.4 44 L76.8 60 Q79 62.5 80.8 59 Z" fill="${bc}"/>`);
    if (c.beard === 'barba' || c.beard === 'viking') L.push(`<path d="M39 54 C40 72 50 80 60 80 C70 80 80 72 81 54 C78 66 72 70 60 70 C48 70 42 66 39 54 Z" fill="${bc}"/>`);
    if (c.beard === 'viking') L.push(`<path d="M55 76 C56 84 58 90 60 97 C62 90 64 84 65 76 Z" fill="${bc}"/><rect x="56.6" y="83" width="6.8" height="2.6" rx="1" fill="${gold}"/><rect x="57.8" y="90" width="4.4" height="2.4" rx="1" fill="${gold}"/>`);
    if (c.beard === 'barbinha') L.push(`<path d="M39 54 C40 72 50 80 60 80 C70 80 80 72 81 54 C78 66 72 70 60 70 C48 70 42 66 39 54 Z" fill="${bc}" opacity=".35"/>`);
    if (c.beard === 'cavanhaque') L.push(`<path d="M54 72 Q60 81 66 72 Q60 75 54 72 Z" fill="${bc}"/><path d="M52 63 Q60 59 68 63 Q60 61.5 52 63 Z" fill="${bc}"/>`);
    if (c.beard === 'bigode') L.push(`<path d="M51 63.5 Q56 59 60 61.5 Q64 59 69 63.5 Q64 62 60 63 Q56 62 51 63.5 Z" fill="${bc}"/>`);

    // Olhos e sobrancelhas
    const brow = (d) => `<path d="${d}" fill="none" stroke="${shade(hc, -0.1)}" stroke-width="1.8" stroke-linecap="round"/>`;
    const dot = (x) => `<circle cx="${x}" cy="53" r="2.7" fill="${ink}"/><circle cx="${x + 0.9}" cy="52" r=".85" fill="#fff"/>`;
    const arc = (x) => `<path d="M${x - 4} 54 Q${x} 49.5 ${x + 4} 54" fill="none" stroke="${ink}" stroke-width="2.1" stroke-linecap="round"/>`;
    if (c.eyes === 'normal') L.push(dot(51) + dot(69) + brow('M46 46.5 Q51 44.5 56 46.5') + brow('M64 46.5 Q69 44.5 74 46.5'));
    if (c.eyes === 'feliz') L.push(arc(51) + arc(69) + brow('M46 46 Q51 44 56 46') + brow('M64 46 Q69 44 74 46'));
    if (c.eyes === 'sono') L.push(`<path d="M47 54 Q51 56 55 54 M65 54 Q69 56 73 54" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>` + brow('M46 48 L56 48') + brow('M64 48 L74 48'));
    if (c.eyes === 'piscada') L.push(dot(51) + arc(69) + brow('M46 46.5 Q51 44.5 56 46.5') + brow('M64 45 Q69 43 74 45'));
    if (c.eyes === 'bravo') L.push(dot(51) + dot(69) + brow('M46 45 L56 48.5') + brow('M74 45 L64 48.5'));
    if (c.eyes === 'brilho') L.push(`<circle cx="51" cy="53" r="3.8" fill="${ink}"/><circle cx="69" cy="53" r="3.8" fill="${ink}"/><circle cx="52.3" cy="51.6" r="1.4" fill="#fff"/><circle cx="70.3" cy="51.6" r="1.4" fill="#fff"/><circle cx="49.8" cy="54.6" r=".7" fill="#fff"/><circle cx="67.8" cy="54.6" r=".7" fill="#fff"/>` + brow('M46 46 Q51 44 56 46') + brow('M64 46 Q69 44 74 46'));
    if (c.eyes === 'cilios') L.push(dot(51) + dot(69) + `<path d="M48 50.6 L45.6 49.2 M49 49.4 L47.6 47.4 M72 50.6 L74.4 49.2 M71 49.4 L72.4 47.4" stroke="${ink}" stroke-width="1.3" stroke-linecap="round"/>` + brow('M46 46 Q51 44 56 46') + brow('M64 46 Q69 44 74 46'));
    if (c.eyes === 'coracao') {
      const h = (x) => `<path d="M${x} 57.5 C${x - 6.5} 53 ${x - 4.6} 47.5 ${x} 50.6 C${x + 4.6} 47.5 ${x + 6.5} 53 ${x} 57.5 Z" fill="#e5484d"/>`;
      L.push(h(51) + h(69) + brow('M46 45.5 Q51 43.5 56 45.5') + brow('M64 45.5 Q69 43.5 74 45.5'));
    }
    if (c.eyes === 'robo') L.push(`<g fill="#3df5ff"><animate attributeName="opacity" values="1;.55;1" dur="2s" repeatCount="indefinite"/><rect x="46.5" y="51" width="9" height="4.4" rx="2"/><rect x="64.5" y="51" width="9" height="4.4" rx="2"/></g>` + brow('M46 47 L56 47') + brow('M64 47 L74 47'));
    if (c.eyes === 'galaxia') {
      defs.push(`<radialGradient id="${id}ey"><stop offset="0" stop-color="#ff4fd8"/><stop offset=".55" stop-color="#5b5bff"/><stop offset="1" stop-color="#141a3a"/></radialGradient>`);
      L.push(`<circle cx="51" cy="53" r="4.2" fill="url(#${id}ey)"/><circle cx="69" cy="53" r="4.2" fill="url(#${id}ey)"/><g fill="#fff"><circle cx="52.4" cy="51.6" r=".9"/><circle cx="49.6" cy="54.4" r=".5"/><circle cx="70.4" cy="51.6" r=".9"/><circle cx="67.6" cy="54.4" r=".5"/></g>` + brow('M46 45.5 Q51 43.5 56 45.5') + brow('M64 45.5 Q69 43.5 74 45.5'));
    }
    if (c.eyes === 'estrela') {
      const star = (x) => `<path d="M${x} 48.5 L${x + 1.4} 51.8 L${x + 4.6} 52.2 L${x + 2.2} 54.4 L${x + 2.9} 57.6 L${x} 56 L${x - 2.9} 57.6 L${x - 2.2} 54.4 L${x - 4.6} 52.2 L${x - 1.4} 51.8 Z" fill="#ffc53d" stroke="${ink}" stroke-width=".7"/>`;
      L.push(star(51) + star(69) + brow('M46 45.5 Q51 43.5 56 45.5') + brow('M64 45.5 Q69 43.5 74 45.5'));
    }

    // Boca
    if (c.mouth === 'sorriso') L.push(`<path d="M53 66 Q60 72 67 66" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`);
    if (c.mouth === 'serio') L.push(`<path d="M54 68 L66 68" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`);
    if (c.mouth === 'risada' || c.mouth === 'grillz' || c.mouth === 'diamante') {
      const tooth = c.mouth === 'grillz' ? gold : c.mouth === 'diamante' ? '#e8f8ff' : '#fff';
      const line = c.mouth === 'grillz' ? goldD : '#7cc9f0';
      L.push(`<path d="M52 65 Q60 76 68 65 Z" fill="#5a1d1d"/><path d="M53.3 65.6 L66.7 65.6 L66 67.8 L54 67.8 Z" fill="${tooth}"/>${c.mouth !== 'risada' ? `<path d="M56.5 65.6 L56.5 67.8 M60 65.6 L60 67.8 M63.5 65.6 L63.5 67.8" stroke="${line}" stroke-width=".7"/>` : ''}`);
    }
    if (c.mouth === 'bico') L.push(`<path d="M58 64.6 Q63.4 66.2 59.4 68 Q63.8 69.6 58.4 71.6" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`);
    if (c.mouth === 'vampiro') L.push(`<path d="M52 66 Q60 71 68 66" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/><path d="M55 67.6 L56.4 72 L57.8 68.6 Z M62.2 68.6 L63.6 72 L65 67.6 Z" fill="#fff" stroke="${ink}" stroke-width=".5" stroke-linejoin="round"/>`);
    if (c.mouth === 'deboche') L.push(`<path d="M54 68 Q62 70 67 64.5" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`);
    if (c.mouth === 'cantando') L.push(`<ellipse cx="60" cy="68" rx="3.6" ry="4.6" fill="#5a1d1d"/>`);
    if (c.mouth === 'lingua') L.push(`<path d="M53 66 Q60 72 67 66" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/><path d="M57 69 Q60 76 63 69 Z" fill="#ff6b81"/>`);

    // Cabelo da frente
    const cap = `M38 52 C37 33 48 26 60 26 C73 26 83 33 82 52 C79 42 71 37 60 37 C49 37 41 42 38 52 Z`;
    if (['curto', 'risquinho', 'cacheado', 'trancas', 'coque', 'longo', 'nago', 'rabo', 'puffs', 'dreads', 'franja'].includes(c.hair)) {
      defs.push(`<linearGradient id="${id}hl" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>`);
      L.push(`<path d="${cap}" fill="${hc}"/><path d="${cap}" fill="url(#${id}hl)"/>`);
    }
    if (c.hair === 'rabo') L.push(`<rect x="72" y="30" width="6" height="5" rx="2" transform="rotate(30 75 32)" fill="${c.hatColor}"/>`);
    if (c.hair === 'dreads') L.push(`<g stroke="${hc}" stroke-width="4.4" stroke-linecap="round"><path d="M47 34 L45 45"/><path d="M55 33 L54 43"/><path d="M73 34 L75 45"/></g><g stroke="${hcD}" stroke-width="4.4" stroke-dasharray="1.2 4" stroke-linecap="round"><path d="M47 34 L45 45"/><path d="M73 34 L75 45"/></g>`);
    if (c.hair === 'franja') L.push(`<path d="M82 47 C75 38 62 37 52 43 C47 46 44 53 42 61 C37 51 38 38 46 31 C57 24 76 27 82 47 Z" fill="${hc}"/><path d="M70 33 C62 34 54 40 48 50" fill="none" stroke="${hcD}" stroke-width="1.3"/>`);
    if (c.hair === 'espetado') L.push(`<path d="M37 51 L33 37 L43 39 L40 25 L51 31 L55 16 L62 28 L70 14 L72 30 L82 22 L80 36 L89 36 L83 51 C79 42 71 37 60 37 C49 37 41 42 37 51 Z" fill="${hc}"/>`);
    if (c.hair === 'chamas') L.push(`<path d="M38 52 C37 33 48 26 60 26 C73 26 83 33 82 52 C79 42 71 37 60 37 C49 37 41 42 38 52 Z" fill="#ff6d00"/><path d="M44 40 C48 30 54 34 56 28 C60 34 66 30 70 28 C72 34 76 34 78 40 C72 37 66 36 60 36 C54 36 48 37 44 40 Z" fill="#ffd400" opacity=".85"/>`);
    if (c.hair === 'black') L.push(`<path d="M39 48 C42 36 50 32 60 32 C70 32 78 36 81 48 C76 42 70 40 60 40 C50 40 44 42 39 48 Z" fill="${hc}"/>`);
    if (c.hair === 'risquinho') L.push(`<path d="M70 31 L77 37" stroke="${skin}" stroke-width="1.8" stroke-linecap="round"/>`);
    if (c.hair === 'coque') L.push(`<circle cx="60" cy="22" r="9" fill="${hc}"/><circle cx="57" cy="19" r="2.5" fill="${shade(hc, 0.2)}" opacity=".5"/>`);
    if (c.hair === 'longo') L.push(`<path d="M60 27 C56 34 50 40 40 46" fill="none" stroke="${hcD}" stroke-width="1.4"/>`);
    if (c.hair === 'nago') L.push(`<g stroke="${hcD}" stroke-width="1.5" fill="none">${[44, 52, 60, 68, 76].map((x) => `<path d="M${x} 28 L${x + (x - 60) * 0.25} 44"/>`).join('')}</g>`);
    if (c.hair === 'topete') L.push(`<path d="M38 52 C36 32 50 22 64 22 C76 22 86 30 82 50 C80 40 72 35 62 35 C52 35 44 40 38 52 Z" fill="${hc}"/><path d="M46 31 C50 14 72 10 82 26 C72 20 60 21 46 31 Z" fill="${hc}"/>`);
    if (c.hair === 'moicano') L.push(`<path d="M52 38 L53 17 L57.5 30 L60 11 L62.5 30 L67 17 L68 38 Q60 35 52 38 Z" fill="${hc}"/>`);
    if (c.hair === 'careca') L.push(`<ellipse cx="52" cy="36" rx="6" ry="3" fill="#fff" opacity=".18"/>`);

    // Óculos
    const bridge = `<path d="M56.5 53 Q60 50.5 63.5 53" fill="none" stroke="${ink}" stroke-width="1.6"/>`;
    if (c.glasses === 'redondo') L.push(`<circle cx="51" cy="53" r="6" fill="#fff" fill-opacity=".15" stroke="${ink}" stroke-width="1.8"/><circle cx="69" cy="53" r="6" fill="#fff" fill-opacity=".15" stroke="${ink}" stroke-width="1.8"/>${bridge}<path d="M45 52 L39.5 50 M75 52 L80.5 50" stroke="${ink}" stroke-width="1.6"/>`);
    if (c.glasses === 'quadrado') L.push(`<rect x="44" y="48" width="13" height="10" rx="2.5" fill="#fff" fill-opacity=".15" stroke="${ink}" stroke-width="1.9"/><rect x="63" y="48" width="13" height="10" rx="2.5" fill="#fff" fill-opacity=".15" stroke="${ink}" stroke-width="1.9"/>${bridge}<path d="M44 51 L39.5 50 M76 51 L80.5 50" stroke="${ink}" stroke-width="1.6"/>`);
    if (c.glasses === 'escuro') L.push(`<path d="M43 48 L57 48 L56 56 Q50 60 44 56 Z M63 48 L77 48 L76 56 Q70 60 64 56 Z" fill="#111"/><path d="M45 49.5 L49 49.5 M65 49.5 L69 49.5" stroke="#fff" stroke-width="1" opacity=".5"/>${bridge}<path d="M43 49 L39.5 50 M77 49 L80.5 50" stroke="#111" stroke-width="1.8"/>`);
    if (c.glasses === 'juliet') {
      defs.push(`<linearGradient id="${id}j" x1="0" x2="1"><stop offset="0" stop-color="#ff7a18"/><stop offset=".5" stop-color="#ff2bd6"/><stop offset="1" stop-color="#5b5bff"/></linearGradient>`);
      L.push(`<path d="M37 48 L83 48 L80.5 57.5 C72 60 66 58 60 54 C54 58 48 60 39.5 57.5 Z" fill="url(#${id}j)" stroke="#111" stroke-width="1.2"/>`);
    }
    if (c.glasses === 'neon') L.push(`<rect x="43" y="48" width="15" height="9" rx="4.5" fill="#3df5ff" opacity=".85" stroke="#0ab" stroke-width="1"/><rect x="62" y="48" width="15" height="9" rx="4.5" fill="#ff4fd8" opacity=".85" stroke="#b0a" stroke-width="1"/>${bridge}`);
    if (c.glasses === 'estrela') {
      const st = (x) => `<path d="M${x} 45 L${x + 2.4} 50.3 L${x + 8} 50.8 L${x + 3.8} 54.5 L${x + 5} 60 L${x} 57.1 L${x - 5} 60 L${x - 3.8} 54.5 L${x - 8} 50.8 L${x - 2.4} 50.3 Z" fill="#ff5fa8" fill-opacity=".85" stroke="#c2185b" stroke-width="1.1"/>`;
      L.push(st(51) + st(69) + bridge);
    }
    if (c.glasses === 'aviador') {
      defs.push(`<linearGradient id="${id}av" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2b30"/><stop offset="1" stop-color="#7a5a3a"/></linearGradient>`);
      L.push(`<path d="M43 49 L57 49 C57.5 56 55 60 50.5 60 C46 60 43 56 43 49 Z M63 49 L77 49 C77 56 74 60 69.5 60 C65 60 62.5 56 63 49 Z" fill="url(#${id}av)" opacity=".9" stroke="${gold}" stroke-width="1.2"/><path d="M57 49.5 L63 49.5 M56.5 52 Q60 50.4 63.5 52" fill="none" stroke="${gold}" stroke-width="1.1"/><path d="M43 49.5 L39.5 50 M77 49.5 L80.5 50" stroke="${gold}" stroke-width="1.3"/>`);
    }
    if (c.glasses === 'monoculo') L.push(`<circle cx="69" cy="53" r="6.5" fill="#fff" fill-opacity=".15" stroke="${gold}" stroke-width="1.9"/><path d="M75 56 Q83 70 77 88" fill="none" stroke="${gold}" stroke-width="1" stroke-dasharray="1.6 1"/>`);
    if (c.glasses === 'coracao') {
      const hg = (x) => `<path d="M${x} 61 C${x - 9.5} 55 ${x - 7.5} 45.5 ${x} 49.5 C${x + 7.5} 45.5 ${x + 9.5} 55 ${x} 61 Z" fill="#ff5fa8" fill-opacity=".85" stroke="#c2185b" stroke-width="1.2"/>`;
      L.push(hg(51) + hg(69) + bridge);
    }
    if (c.glasses === 'cyber') {
      defs.push(`<linearGradient id="${id}cy" x1="0" x2="1"><stop offset="0" stop-color="#3df5ff"/><stop offset=".5" stop-color="#8b6cff"/><stop offset="1" stop-color="#ff4fd8"/></linearGradient>`);
      L.push(`<rect x="36" y="46.5" width="48" height="11" rx="5.5" fill="url(#${id}cy)" opacity=".85" stroke="#4a3aa8" stroke-width="1"/><rect x="38" y="47.5" width="3" height="9" rx="1.5" fill="#fff" opacity=".8"><animate attributeName="x" values="38;79;38" dur="2.4s" repeatCount="indefinite"/></rect>`);
    }
    if (c.glasses === 'laser') L.push(`<g><animate attributeName="opacity" values="1;.55;1" dur=".9s" repeatCount="indefinite"/><path d="M51 53 L-4 64 M69 53 L124 64" stroke="#ff2a2a" stroke-width="2.6" stroke-linecap="round" opacity=".85"/><circle cx="51" cy="53" r="6" fill="#ff2a2a" opacity=".35"/><circle cx="69" cy="53" r="6" fill="#ff2a2a" opacity=".35"/></g><circle cx="51" cy="53" r="3.4" fill="#ff2a2a"/><circle cx="69" cy="53" r="3.4" fill="#ff2a2a"/><circle cx="51" cy="53" r="1.4" fill="#fff"/><circle cx="69" cy="53" r="1.4" fill="#fff"/>`);
    if (c.glasses === 'visor') L.push(`<rect x="36" y="46.5" width="48" height="11" rx="5.5" fill="#2ee6ff" opacity=".78" stroke="#0a8fa3" stroke-width="1.2"/><path d="M40 50 L58 50" stroke="#fff" stroke-width="1.4" opacity=".7"/>`);

    // Chapéus
    if (c.hat === 'bone') L.push(`<path d="M37 47 C37 28 48 22 60 22 C72 22 83 28 83 47 Z" fill="${hat}"/><path d="M60 45 C72 43 92 44 97 50 C88 51 72 49 60 49 Z" fill="${hatD}"/><circle cx="60" cy="23" r="2.2" fill="${hatD}"/>`);
    if (c.hat === 'aba') L.push(`<path d="M37 47 C37 28 48 21 60 21 C72 21 83 28 83 47 Z" fill="${hat}"/><path d="M31 45 L89 45 L92 51 L28 51 Z" fill="${hatD}"/><rect x="54" y="30" width="12" height="9" rx="2" fill="#fff" opacity=".9"/>`);
    if (c.hat === 'touca') L.push(`<path d="M36 49 C36 24 50 17 60 17 C70 17 84 24 84 49 Z" fill="${hat}"/><rect x="34.5" y="42" width="51" height="9" rx="4" fill="${hatD}"/><circle cx="60" cy="15" r="5.5" fill="${hatD}"/>`);
    if (c.hat === 'bandana') L.push(`<path d="M37 44 C39 30 50 25 60 25 C70 25 81 30 83 44 C76 40 68 38 60 38 C52 38 44 40 37 44 Z" fill="${hat}"/><path d="M81 41 L92 36 L89 46 Z M81 42 L93 48 L84 50 Z" fill="${hatD}"/><g fill="#fff" opacity=".7"><circle cx="50" cy="33" r="1.3"/><circle cx="60" cy="30" r="1.3"/><circle cx="70" cy="33" r="1.3"/></g>`);
    if (c.hat === 'durag') L.push(`<path d="M37 50 C36 28 48 22 60 22 C72 22 84 28 83 50 C78 42 70 38 60 38 C50 38 42 42 37 50 Z" fill="${hat}"/><path d="M50 25 C56 30 64 30 70 25" fill="none" stroke="#fff" stroke-width="1.2" opacity=".35"/><path d="M81 46 C93 54 95 70 89 86 C87 72 83 61 78 55 Z" fill="${hatD}"/>`);
    if (c.hat === 'chapeu') L.push(`<ellipse cx="60" cy="36" rx="30" ry="5.5" fill="${hatD}"/><path d="M42 36 C42 18 50 14 60 14 C70 14 78 18 78 36 Z" fill="${hat}"/><rect x="42" y="30" width="36" height="5" fill="${ink}" opacity=".75"/>`);
    if (c.hat === 'fone') L.push(`<path d="M36 54 C36 20 84 20 84 54" fill="none" stroke="#232326" stroke-width="5" stroke-linecap="round"/><rect x="30" y="46" width="11" height="19" rx="5" fill="${hat}" stroke="#232326" stroke-width="1.5"/><rect x="79" y="46" width="11" height="19" rx="5" fill="${hat}" stroke="#232326" stroke-width="1.5"/>`);
    if (c.hat === 'coroa') L.push(`<path d="M41 33 L44 15 L52 25 L60 10 L68 25 L76 15 L79 33 Z" fill="${gold}" stroke="${goldD}" stroke-width="1.4" stroke-linejoin="round"/><circle cx="60" cy="27" r="2.6" fill="#e5484d"/><circle cx="50" cy="29" r="1.8" fill="#2f5bff"/><circle cx="70" cy="29" r="1.8" fill="#30a46c"/>`);
    if (c.hat === 'boina') L.push(`<path d="M35 41 C31 27 46 19 62 19 C80 19 90 28 86 38 C72 33 50 33 35 41 Z" fill="${hat}"/><path d="M35 41 C50 34 72 33 86 38" fill="none" stroke="${hatD}" stroke-width="2.4"/><circle cx="62" cy="18" r="2.4" fill="${hatD}"/>`);
    if (c.hat === 'balde') L.push(`<path d="M41 42 C41 26 50 20 60 20 C70 20 79 26 79 42 Z" fill="${hat}"/><path d="M41 38 L79 38" stroke="${hatD}" stroke-width="2"/><path d="M29 50 C33 42 38 40 41 40 L79 40 C82 40 87 42 91 50 C78 46 42 46 29 50 Z" fill="${hatD}"/>`);
    if (c.hat === 'viseira') L.push(`<path d="M37 44 C42 39 78 39 83 44 L83 48 C78 43 42 43 37 48 Z" fill="${hat}"/><path d="M56 45 C68 43 90 44 95 50 C85 51 68 49 56 48 Z" fill="${hatD}"/>`);
    if (c.hat === 'cartola') L.push(`<ellipse cx="60" cy="35" rx="27" ry="5.5" fill="${hatD}"/><rect x="44" y="5" width="32" height="30" rx="2.5" fill="${hat}"/><rect x="44" y="26" width="32" height="5" fill="${gold}"/><rect x="47" y="8" width="4" height="16" rx="2" fill="#fff" opacity=".15"/>`);
    if (c.hat === 'gatinho') L.push(`<path d="M38 46 C38 26 82 26 82 46" fill="none" stroke="${hat}" stroke-width="3.6"/><path d="M39 35 L40 13 L55 26 Z M81 35 L80 13 L65 26 Z" fill="${hat}"/><path d="M42.5 30 L43 19 L50.5 26 Z M77.5 30 L77 19 L69.5 26 Z" fill="#ff9fc4"/>`);
    if (c.hat === 'tiara') L.push(`<path d="M42 34 Q60 23 78 34" fill="none" stroke="${gold}" stroke-width="2.6"/><path d="M56 27 L60 17 L64 27 Z M47 30.5 L50 23 L53 28.8 Z M67 28.8 L70 23 L73 30.5 Z" fill="${gold}" stroke="${goldD}" stroke-width=".8" stroke-linejoin="round"/><circle cx="60" cy="24.5" r="1.7" fill="#ff5fa8"/>`);
    if (c.hat === 'coroa100') {
      defs.push(`<linearGradient id="${id}cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".5" stop-color="${gold}"/><stop offset="1" stop-color="${goldD}"/></linearGradient>`);
      L.push(`<path d="M35 37 L38 10 L49 23 L60 3 L71 23 L82 10 L85 37 Z" fill="url(#${id}cr)" stroke="${goldD}" stroke-width="1.4" stroke-linejoin="round"/><rect x="35" y="31" width="50" height="7" rx="2" fill="${goldD}"/><circle cx="47" cy="34.5" r="2.2" fill="#2f5bff"/><circle cx="60" cy="34.5" r="2.8" fill="#e5484d"/><circle cx="73" cy="34.5" r="2.2" fill="#30a46c"/><g fill="#fff1b8"><circle cx="38" cy="10" r="2.4"/><circle cx="60" cy="3.5" r="2.6"/><circle cx="82" cy="10" r="2.4"/></g><path d="M92 6 L93.4 9.6 L97 11 L93.4 12.4 L92 16 L90.6 12.4 L87 11 L90.6 9.6 Z" fill="#fff"><animate attributeName="opacity" values="1;0;1" dur="1.6s" repeatCount="indefinite"/></path><path d="M26 18 L27 20.6 L29.6 21.6 L27 22.6 L26 25.2 L25 22.6 L22.4 21.6 L25 20.6 Z" fill="#fff"><animate attributeName="opacity" values="0;1;0" dur="1.6s" repeatCount="indefinite"/></path>`);
    }
    if (c.hat === 'aureola') L.push(`<ellipse cx="60" cy="17" rx="17" ry="4.5" fill="none" stroke="${gold}" stroke-width="3.2"/>`);
    if (c.hat === 'chifres') L.push(`<path d="M42 34 C36 26 36 16 40 10 C42 20 46 26 50 29 Z M78 34 C84 26 84 16 80 10 C78 20 74 26 70 29 Z" fill="#d6283a" stroke="#8f1222" stroke-width="1"/>`);

    // Luz e relevo do boneco inteiro (contorno com brilho e sombra projetada no fundo) e vinheta no fundo
    defs.push(`<filter id="${id}v" x="-15%" y="-15%" width="130%" height="135%" color-interpolation-filters="sRGB">`
      + '<feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="b"/>'
      + '<feSpecularLighting in="b" surfaceScale="2.4" specularConstant=".62" specularExponent="22" lighting-color="#ffffff" result="s"><fePointLight x="28" y="-6" z="70"/></feSpecularLighting>'
      + '<feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>'
      + '<feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".55" k4="0" result="lit"/>'
      + '<feOffset in="SourceAlpha" dx="2.5" dy="3.5" result="o"/><feGaussianBlur in="o" stdDeviation="3" result="ob"/>'
      + '<feFlood flood-color="#000" flood-opacity=".38"/><feComposite in2="ob" operator="in" result="sh"/>'
      + '<feMerge><feMergeNode in="sh"/><feMergeNode in="lit"/></feMerge></filter>');
    defs.push(`<radialGradient id="${id}vg" cx=".5" cy=".42" r=".72"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></radialGradient>`);
    L.splice(charStart, 0, `<g filter="url(#${id}v)">`);
    L.push('</g>');
    L.splice(charStart, 0, `<rect width="120" height="120" fill="url(#${id}vg)"/>`);
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${L.join('')}</svg>`;
  }

  // Requisito -> liberado?
  function unlocked(req, ctx) {
    if (typeof req === 'number') return ctx.level >= req;
    return ctx.titles.includes(req);
  }

  function hash(s) {
    let h = 2166136261;
    for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return h;
  }

  // Personagem aleatório só com o que está liberado
  function random(seed, ctx) {
    let h = seed == null ? Math.floor(Math.random() * 4294967296) : hash(seed);
    const pick = (list) => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; return list[(h >>> 0) % list.length]; };
    const ok = (part) => PARTS[part].filter((x) => unlocked(x[2], ctx)).map((x) => x[0]);
    const okColor = (part) => COLOR_PARTS[part].filter((col) => unlocked((COLOR_REQ[part] || {})[col] || 1, ctx));
    const c = {};
    Object.keys(PARTS).forEach((p) => { c[p] = pick(ok(p)); });
    Object.keys(COLOR_PARTS).forEach((p) => { c[p] = pick(okColor(p)); });
    if (seed != null) { c.eyes = pick(['normal', 'feliz']); c.mouth = pick(['sorriso', 'risada']); c.hat = 'nada'; c.glasses = 'nada'; c.beard = 'nada'; c.aura = 'nada'; c.auraColor = ''; c.frame = ''; c.bg = 'cor'; c.beardColor = c.hairColor; }
    return c;
  }

  window.Character = { PARTS, COLOR_PARTS, COLOR_REQ, DEFAULT, BG_STYLES, FREE_COLOR_LEVEL, HEX, render, random, unlocked };
})();
