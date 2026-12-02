/* Criador de personagem: desenha o boneco em SVG a partir das escolhas (pele, cabelo, roupa, acessórios...).
   Cada item tem um requisito: um nível (número) ou um título conquistado (texto). */
(function () {
  'use strict';

  const SKINS = ['#fde0c8', '#f4c7a1', '#e3a97f', '#c98b5e', '#a86b42', '#8a5232', '#6b3d24', '#4a2a18'];
  const HAIR_COLORS = ['#1b1b1f', '#3b2618', '#6b4226', '#b07a3c', '#e3c07a', '#ecebe4', '#c43d2b', '#ff5fa8', '#3d7bff', '#35c27a', '#8b5cf6'];
  const CLOTH_COLORS = ['#18181b', '#f4f4f5', '#2f5bff', '#e5484d', '#30a46c', '#f5a524', '#8e4ec6', '#12a594', '#ff7ab6', '#7c6f64', '#0f2a5c', '#5b3a1e'];
  const BG_COLORS = ['#dfe6ff', '#ffe0e6', '#dff7e8', '#fff1cc', '#ece0ff', '#d9f4f7', '#2a2a33', '#e9e9ee'];

  // [id, nome, requisito]
  const PARTS = {
    hair: [['curto', 'Curto', 1], ['careca', 'Careca', 1], ['risquinho', 'Risquinho', 1], ['black', 'Black power', 1], ['cacheado', 'Cacheado', 2], ['trancas', 'Tranças', 2], ['topete', 'Topete', 3], ['coque', 'Coque', 3], ['longo', 'Longo', 4], ['moicano', 'Moicano', 5], ['nago', 'Nagô', 6]],
    eyes: [['normal', 'Normal', 1], ['feliz', 'Feliz', 1], ['sono', 'Sono', 1], ['piscada', 'Piscada', 2], ['bravo', 'Bravo', 3], ['brilho', 'Brilho', 4], ['estrela', 'Estrelinha', 'quente']],
    mouth: [['sorriso', 'Sorriso', 1], ['serio', 'Sério', 1], ['risada', 'Risada', 1], ['deboche', 'Deboche', 2], ['cantando', 'Cantando', 3], ['lingua', 'Língua', 4], ['grillz', 'Grillz', 'campeao']],
    beard: [['nada', 'Sem barba', 1], ['bigode', 'Bigode', 2], ['cavanhaque', 'Cavanhaque', 3], ['barbinha', 'Barba rala', 4], ['barba', 'Barba cheia', 6]],
    hat: [['nada', 'Nada', 1], ['bone', 'Boné', 1], ['touca', 'Touca', 2], ['aba', 'Aba reta', 3], ['fone', 'Fone', 'dj'], ['bandana', 'Bandana', 4], ['durag', 'Durag', 5], ['chapeu', 'Chapéu', 6], ['chifres', 'Chifres', 'pefrio'], ['aureola', 'Auréola', 8], ['coroa', 'Coroa', 'lenda']],
    glasses: [['nada', 'Nada', 1], ['redondo', 'Redondo', 1], ['quadrado', 'Quadrado', 2], ['escuro', 'Escuro', 3], ['juliet', 'Juliet', 5], ['neon', 'Neon', 7], ['estrela', 'Estrela', 'afiado'], ['visor', 'Visor', 9]],
    top: [['camiseta', 'Camiseta', 1], ['moletom', 'Moletom', 1], ['regata', 'Regata', 2], ['jaqueta', 'Jaqueta', 3], ['camisa10', 'Camisa 10', 'campeao'], ['puffer', 'Puffer', 5], ['terno', 'Terno', 8]],
    jewel: [['nada', 'Nada', 1], ['corrente', 'Corrente', 2], ['brinco', 'Brinco', 3], ['pingente', 'Pingente', 4], ['microfone', 'Pingente de microfone', 'intro'], ['gelo', 'Corrente cravejada', 7]],
    bg: [['cor', 'Cor lisa', 1], ['degrade', 'Degradê', 2], ['listras', 'Listras', 3], ['bolinhas', 'Bolinhas', 4], ['palco', 'Palco', 6], ['estrelas', 'Céu estrelado', 8], ['ouro', 'Ouro', 'lenda']],
    aura: [['nada', 'Nada', 1], ['brilho', 'Brilho', 3], ['notas', 'Notas musicais', 4], ['fogo', 'Fogo', 'quente'], ['neon', 'Neon', 6], ['raio', 'Raios', 'imparavel'], ['faiscas', 'Faíscas', 10]],
    frame: [['', 'Simples', 1], ['neon', 'Neon', 3], ['ouro', 'Ouro', 5], ['fogo', 'Fogo', 7], ['diamante', 'Diamante', 9], ['galaxia', 'Galáxia', 11], ['arco', 'Arco-íris', 'enciclo']],
  };
  const COLOR_PARTS = { skin: SKINS, hairColor: HAIR_COLORS, topColor: CLOTH_COLORS, hatColor: CLOTH_COLORS, bgColor: BG_COLORS };
  // Cores que só liberam mais tarde (o resto é livre)
  const COLOR_REQ = { hairColor: { '#c43d2b': 2, '#ff5fa8': 3, '#3d7bff': 4, '#35c27a': 5, '#8b5cf6': 6 } };

  const DEFAULT = { skin: SKINS[2], hair: 'curto', hairColor: HAIR_COLORS[0], eyes: 'normal', mouth: 'sorriso', beard: 'nada', hat: 'nada', hatColor: CLOTH_COLORS[2], glasses: 'nada', top: 'camiseta', topColor: CLOTH_COLORS[2], jewel: 'nada', bg: 'cor', bgColor: BG_COLORS[0], aura: 'nada', frame: '' };

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * (amt < 0 ? v : 255 - v))));
    const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }

  let uid = 0;

  function render(input) {
    const c = Object.assign({}, DEFAULT, input || {});
    const id = 'ch' + (++uid);
    const skin = c.skin, skinD = shade(skin, -0.18);
    const hc = c.hairColor, hcD = shade(hc, -0.25);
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
    } else {
      L.push(`<rect width="120" height="120" fill="${c.bgColor}"/>`);
    }

    // Efeito atrás do personagem
    if (c.aura === 'brilho') {
      defs.push(`<radialGradient id="${id}a"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`);
      L.push(`<circle cx="60" cy="58" r="48" fill="url(#${id}a)"/>`);
    } else if (c.aura === 'fogo') {
      L.push(`<path d="M22 118 C10 90 26 76 24 56 C34 66 34 74 38 70 C34 50 46 34 44 14 C56 30 58 40 60 30 C64 40 70 26 76 14 C76 34 86 50 82 70 C86 74 88 64 96 56 C94 76 110 90 98 118 Z" fill="#ff6a1f" opacity=".9"/><path d="M34 118 C28 100 38 90 38 76 C46 86 48 78 52 70 C56 80 60 60 62 50 C66 62 72 74 72 82 C78 78 80 72 84 70 C86 88 94 100 86 118 Z" fill="#ffc53d"/>`);
    } else if (c.aura === 'neon') {
      L.push(`<circle cx="60" cy="58" r="44" fill="none" stroke="#3df5ff" stroke-width="3" opacity=".9"/><circle cx="60" cy="58" r="49" fill="none" stroke="#ff4fd8" stroke-width="2" opacity=".7"/>`);
    } else if (c.aura === 'notas') {
      L.push(`<g fill="${ink}" opacity=".55" font-family="Segoe UI Symbol, Noto Sans Symbols, sans-serif" font-weight="700"><text x="14" y="34" font-size="16">♪</text><text x="94" y="30" font-size="18">♫</text><text x="100" y="74" font-size="13">♪</text><text x="8" y="80" font-size="14">♫</text></g>`);
    } else if (c.aura === 'raio') {
      const bolt = (x, s) => `<path transform="translate(${x} 18) scale(${s})" d="M10 0 L2 18 L9 18 L4 34 L18 12 L11 12 L16 0 Z" fill="#ffd400" stroke="#d19a00" stroke-width="1"/>`;
      L.push(bolt(8, 0.9) + bolt(94, 1));
    } else if (c.aura === 'faiscas') {
      const sp = (x, y, r) => `<path d="M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z" fill="#fff" opacity=".95"/>`;
      L.push(`<g>${sp(18, 26, 7)}${sp(100, 20, 5)}${sp(104, 70, 6)}${sp(14, 72, 4)}${sp(30, 12, 3)}${sp(90, 44, 3)}</g>`);
    }

    // Cabelo de trás
    if (c.hair === 'black') L.push(`<circle cx="60" cy="44" r="32" fill="${hc}"/>`);
    if (c.hair === 'cacheado') L.push(`<g fill="${hc}"><circle cx="41" cy="42" r="12"/><circle cx="51" cy="31" r="13"/><circle cx="67" cy="30" r="13"/><circle cx="79" cy="41" r="12"/><circle cx="38" cy="56" r="9"/><circle cx="82" cy="56" r="9"/></g>`);
    if (c.hair === 'longo') L.push(`<path d="M36 50 C34 28 48 22 60 22 C74 22 86 28 84 50 L87 98 C80 102 74 100 72 96 L72 72 L48 72 L48 96 C46 100 40 102 33 98 Z" fill="${hc}"/>`);
    if (c.hair === 'trancas') L.push(`<g stroke="${hc}" stroke-width="4.2" stroke-linecap="round">${[38, 43, 48, 72, 77, 82].map((x) => `<path d="M${x} 44 C${x + (x < 60 ? -3 : 3)} 64 ${x + (x < 60 ? -2 : 2)} 82 ${x + (x < 60 ? -4 : 4)} 96" fill="none"/>`).join('')}</g>`);

    // Roupa
    const shoulders = 'M14 122 C14 98 34 86 60 86 C86 86 106 98 106 122 Z';
    if (c.top === 'moletom') L.push(`<ellipse cx="60" cy="90" rx="27" ry="10" fill="${tcD}"/>`);
    L.push(`<rect x="52" y="68" width="16" height="22" rx="6" fill="${skinD}"/>`);
    if (c.top === 'regata') {
      L.push(`<path d="${shoulders}" fill="${skin}"/><path d="M34 122 C34 104 41 93 47 88 L52 88 Q60 99 68 88 L73 88 C79 93 86 104 86 122 Z" fill="${tc}"/>`);
    } else {
      L.push(`<path d="${shoulders}" fill="${tc}"/>`);
      if (c.top === 'camiseta') L.push(`<path d="M50 86 Q60 97 70 86 Z" fill="${skinD}"/><path d="M49 86 Q60 99 71 86" fill="none" stroke="${tcD}" stroke-width="2"/>`);
      if (c.top === 'moletom') L.push(`<path d="M50 86 Q60 96 70 86 Z" fill="${skinD}"/><path d="M55 93 L54 106 M65 93 L66 106" stroke="#f4f4f5" stroke-width="1.6" stroke-linecap="round"/><rect x="44" y="106" width="32" height="12" rx="4" fill="none" stroke="${tcD}" stroke-width="1.6"/>`);
      if (c.top === 'jaqueta') L.push(`<path d="M50 86 L60 112 L70 86 Z" fill="#f2f2f2"/><path d="M50 86 L58 110 L45 97 Z M70 86 L62 110 L75 97 Z" fill="${tcD}"/><path d="M60 112 L60 122" stroke="${tcD}" stroke-width="1.5"/>`);
      if (c.top === 'camisa10') L.push(`<path d="M50 86 L60 98 L70 86" fill="${skinD}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><text x="60" y="117" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="15" fill="#fff">10</text><path d="M20 108 L28 100 M100 108 L92 100" stroke="#fff" stroke-width="3"/>`);
      if (c.top === 'puffer') L.push(`<path d="M50 86 Q60 95 70 86 Z" fill="${skinD}"/><path d="M22 104 Q60 96 98 104 M17 115 Q60 106 103 115" fill="none" stroke="${tcD}" stroke-width="2.2"/><path d="M60 92 L60 122" stroke="${tcL}" stroke-width="1.6"/>`);
      if (c.top === 'terno') L.push(`<path d="M50 86 L60 114 L70 86 Z" fill="#fafafa"/><path d="M58 88 L62 88 L63.5 104 L60 109 L56.5 104 Z" fill="#d6283a"/><path d="M50 86 L59 112 L44 98 Z M70 86 L61 112 L76 98 Z" fill="${tcD}"/>`);
    }

    // Joias no corpo
    if (c.jewel === 'corrente' || c.jewel === 'pingente' || c.jewel === 'microfone') L.push(`<path d="M47 88 Q60 104 73 88" fill="none" stroke="${gold}" stroke-width="2.6" stroke-dasharray="3 1.6"/>`);
    if (c.jewel === 'pingente') L.push(`<circle cx="60" cy="101" r="5" fill="${gold}" stroke="${goldD}" stroke-width="1.2"/><circle cx="60" cy="101" r="2" fill="${goldD}"/>`);
    if (c.jewel === 'microfone') L.push(`<rect x="57.5" y="101" width="5" height="9" rx="2" fill="${goldD}"/><circle cx="60" cy="100" r="4.4" fill="${gold}"/>`);
    if (c.jewel === 'gelo') L.push(`<path d="M45 88 Q60 108 75 88" fill="none" stroke="#e8f8ff" stroke-width="3.6" stroke-dasharray="3 1.4"/><path d="M45 88 Q60 108 75 88" fill="none" stroke="#9fdcff" stroke-width="1" stroke-dasharray="1 3.4"/><circle cx="60" cy="103" r="5.5" fill="#e8f8ff" stroke="#9fdcff" stroke-width="1.4"/>`);

    // Cabeça
    L.push(`<circle cx="39" cy="57" r="5.5" fill="${skinD}"/><circle cx="81" cy="57" r="5.5" fill="${skinD}"/>`);
    L.push(`<ellipse cx="60" cy="54" rx="21.5" ry="24.5" fill="${skin}"/>`);
    L.push(`<ellipse cx="49" cy="63" rx="4" ry="2.2" fill="#ff7b7b" opacity=".22"/><ellipse cx="71" cy="63" rx="4" ry="2.2" fill="#ff7b7b" opacity=".22"/>`);
    if (c.jewel === 'brinco') L.push(`<circle cx="38" cy="63" r="2.4" fill="#e8f8ff" stroke="#9fdcff"/><circle cx="82" cy="63" r="2.4" fill="#e8f8ff" stroke="#9fdcff"/>`);

    // Barba
    if (c.beard === 'barba') L.push(`<path d="M39 54 C40 72 50 80 60 80 C70 80 80 72 81 54 C78 66 72 70 60 70 C48 70 42 66 39 54 Z" fill="${hc}"/>`);
    if (c.beard === 'barbinha') L.push(`<path d="M39 54 C40 72 50 80 60 80 C70 80 80 72 81 54 C78 66 72 70 60 70 C48 70 42 66 39 54 Z" fill="${hc}" opacity=".35"/>`);
    if (c.beard === 'cavanhaque') L.push(`<path d="M54 72 Q60 81 66 72 Q60 75 54 72 Z" fill="${hc}"/><path d="M52 63 Q60 59 68 63 Q60 61.5 52 63 Z" fill="${hc}"/>`);
    if (c.beard === 'bigode') L.push(`<path d="M51 63.5 Q56 59 60 61.5 Q64 59 69 63.5 Q64 62 60 63 Q56 62 51 63.5 Z" fill="${hc}"/>`);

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
    if (c.eyes === 'estrela') {
      const star = (x) => `<path d="M${x} 48.5 L${x + 1.4} 51.8 L${x + 4.6} 52.2 L${x + 2.2} 54.4 L${x + 2.9} 57.6 L${x} 56 L${x - 2.9} 57.6 L${x - 2.2} 54.4 L${x - 4.6} 52.2 L${x - 1.4} 51.8 Z" fill="#ffc53d" stroke="${ink}" stroke-width=".7"/>`;
      L.push(star(51) + star(69) + brow('M46 45.5 Q51 43.5 56 45.5') + brow('M64 45.5 Q69 43.5 74 45.5'));
    }

    // Boca
    if (c.mouth === 'sorriso') L.push(`<path d="M53 66 Q60 72 67 66" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`);
    if (c.mouth === 'serio') L.push(`<path d="M54 68 L66 68" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`);
    if (c.mouth === 'risada' || c.mouth === 'grillz') L.push(`<path d="M52 65 Q60 76 68 65 Z" fill="#5a1d1d"/><path d="M53.3 65.6 L66.7 65.6 L66 67.8 L54 67.8 Z" fill="${c.mouth === 'grillz' ? gold : '#fff'}"/>${c.mouth === 'grillz' ? `<path d="M56.5 65.6 L56.5 67.8 M60 65.6 L60 67.8 M63.5 65.6 L63.5 67.8" stroke="${goldD}" stroke-width=".7"/>` : ''}`);
    if (c.mouth === 'deboche') L.push(`<path d="M54 68 Q62 70 67 64.5" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`);
    if (c.mouth === 'cantando') L.push(`<ellipse cx="60" cy="68" rx="3.6" ry="4.6" fill="#5a1d1d"/>`);
    if (c.mouth === 'lingua') L.push(`<path d="M53 66 Q60 72 67 66" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/><path d="M57 69 Q60 76 63 69 Z" fill="#ff6b81"/>`);

    // Cabelo da frente
    const cap = `M38 52 C37 33 48 26 60 26 C73 26 83 33 82 52 C79 42 71 37 60 37 C49 37 41 42 38 52 Z`;
    if (['curto', 'risquinho', 'cacheado', 'trancas', 'coque', 'longo', 'nago'].includes(c.hair)) L.push(`<path d="${cap}" fill="${hc}"/>`);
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
    if (c.hat === 'aureola') L.push(`<ellipse cx="60" cy="17" rx="17" ry="4.5" fill="none" stroke="${gold}" stroke-width="3.2"/>`);
    if (c.hat === 'chifres') L.push(`<path d="M42 34 C36 26 36 16 40 10 C42 20 46 26 50 29 Z M78 34 C84 26 84 16 80 10 C78 20 74 26 70 29 Z" fill="#d6283a" stroke="#8f1222" stroke-width="1"/>`);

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
    if (seed != null) { c.eyes = pick(['normal', 'feliz']); c.mouth = pick(['sorriso', 'risada']); c.hat = 'nada'; c.glasses = 'nada'; c.beard = 'nada'; c.aura = 'nada'; c.frame = ''; c.bg = 'cor'; }
    return c;
  }

  window.Character = { PARTS, COLOR_PARTS, COLOR_REQ, DEFAULT, render, random, unlocked };
})();
