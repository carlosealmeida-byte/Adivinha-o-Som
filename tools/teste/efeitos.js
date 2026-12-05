// Efeitos e personalização: galeria com todos os fundos, efeitos e molduras, e teste do fundo personalizado
// e da cor livre no criador (personagem com nível alto), conferindo se fica salvo depois de recarregar.
const { chromium } = require('playwright');
require('fs').mkdirSync('/tmp/t', { recursive: true });
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.URL || 'file://' + path.join(ROOT, 'index.html');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  // 1) Galeria
  const g = await b.newPage({ viewport: { width: 1300, height: 900 } });
  g.on('pageerror', (e) => errs.push('galeria: ' + e.message));
  await g.goto('file://' + path.join(ROOT, 'index.html'));
  await g.waitForTimeout(500);
  await g.evaluate(() => {
    const CH = window.Character;
    const base = Object.assign({}, CH.DEFAULT, { hair: 'black', top: 'jaqueta', topColor: '#30a46c' });
    const sec = (title, items) => `<h2 style="font:600 18px sans-serif;color:#C6F16D;margin:14px 0 6px">${title}</h2><div style="display:flex;flex-wrap:wrap;gap:10px">${items.join('')}</div>`;
    const cell = (svg, name, frame) => `<div style="width:112px;text-align:center;color:#ddd;font:12px sans-serif"><span class="av av-lg" data-frame="${frame || ''}" style="--size:96px">${svg}</span><div>${name}</div></div>`;
    const P = CH.PARTS;
    document.body.innerHTML = '<div style="padding:16px;background:#0B0D0B">'
      + sec('Fundos', P.bg.map(([id, n]) => cell(CH.render(Object.assign({}, base, { bg: id, bgA: '#ff4fd8', bgB: '#3d7bff' })), n)))
      + sec('Fundo personalizado (estilos)', CH.BG_STYLES.map(([id, n]) => cell(CH.render(Object.assign({}, base, { bg: 'perso', bgStyle: id, bgA: '#C6F16D', bgB: '#1b2030' })), n)))
      + sec('Efeitos', P.aura.map(([id, n]) => cell(CH.render(Object.assign({}, base, { bg: 'cor', bgColor: '#2a2a33', aura: id })), n)))
      + sec('Efeitos com cor escolhida', P.aura.slice(1, 13).map(([id, n]) => cell(CH.render(Object.assign({}, base, { bg: 'cor', bgColor: '#2a2a33', aura: id, auraColor: '#ff4fd8' })), n)))
      + sec('Molduras', P.frame.map(([id, n]) => cell(CH.render(base), n, id)))
      + '</div>';
  });
  await g.waitForTimeout(800);
  await g.screenshot({ path: '/tmp/t/galeria.png', fullPage: true });
  // Cor inválida vinda de fora não pode entrar no SVG
  const bad = await g.evaluate(() => window.Character.render({ bgColor: '"/><script>x</script>', bg: 'perso', bgA: 'red;x' }));
  console.log('cor inválida bloqueada:', !/script|red;x/.test(bad));

  // 2) Criador
  for (const [name, vp] of [['pc', { width: 1440, height: 900 }], ['cel', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.goto(URL); await p.waitForTimeout(700);
    await p.click(`${vp.width < 980 ? '.tabbar' : '.sidebar'} [data-to="chars"]`); await p.waitForTimeout(300);
    await p.fill('[data-field="newchar"]', 'Cadu'); await p.click('[data-action="char-new"]'); await p.waitForTimeout(300);
    // Sobe o personagem para um nível alto (só no teste)
    await p.evaluate(() => { const all = JSON.parse(localStorage.getItem('ados.profiles')); Object.values(all).forEach((x) => { x.xp = 999999; }); localStorage.setItem('ados.profiles', JSON.stringify(all)); const gm = JSON.parse(localStorage.getItem('ados.game') || '{}'); Object.values(gm.profiles || {}).forEach((x) => { x.xp = 999999; }); localStorage.setItem('ados.game', JSON.stringify(gm)); });
    await p.reload(); await p.waitForTimeout(600);
    if (!(await p.$('.av-layout'))) { await p.click(`${vp.width < 980 ? '.tabbar' : '.sidebar'} [data-to="chars"]`); await p.waitForTimeout(300); await p.click('[data-action="open-char"], .char-card'); await p.waitForTimeout(400); }
    await p.click('[data-action="av-tab"][data-tab="fundo"]'); await p.waitForTimeout(200);
    await p.click('.part[data-part="bg"][data-value="perso"]'); await p.waitForTimeout(200);
    await p.$eval('input[data-part="bgA"]', (el) => { el.value = '#ff4fd8'; el.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.$eval('input[data-part="bgB"]', (el) => { el.value = '#1b2030'; el.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.click('[data-action="av-set"][data-part="bgStyle"][data-value="radial"]'); await p.waitForTimeout(200);
    await p.click('[data-action="av-tab"][data-tab="efeitos"]'); await p.waitForTimeout(200);
    await p.click('.part[data-part="aura"][data-value="mosca"]'); await p.waitForTimeout(200);
    await p.$eval('input[data-part="auraColor"]', (el) => { el.value = '#3df5ff'; el.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.click('.part[data-part="frame"][data-value="eletrico"]'); await p.waitForTimeout(500);
    await p.screenshot({ path: `/tmp/t/efeitos-editor-${name}.png` });
    await p.click('[data-action="av-tab"][data-tab="fundo"]'); await p.waitForTimeout(500);
    await p.screenshot({ path: `/tmp/t/fundo-editor-${name}.png` });
    await p.reload(); await p.waitForTimeout(600);
    const ch = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ados.profiles')))[0].char);
    console.log(name, 'salvo:', ch.bg === 'perso' && ch.bgA === '#ff4fd8' && ch.bgB === '#1b2030' && ch.bgStyle === 'radial' && ch.aura === 'mosca' && ch.auraColor === '#3df5ff' && ch.frame === 'eletrico', JSON.stringify(ch));
    console.log(name, 'overflow:', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth));
    await ctx.close();
  }
  console.log('errors', errs);
  await b.close();
})();
