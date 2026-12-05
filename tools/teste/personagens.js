// Personagens: cria 4 personagens (sem servidor, abrindo o index.html direto), mostra o ranking com pódio,
// abre o criador, troca peças e cores, e confere se tudo continua salvo depois de recarregar.
const { chromium } = require('playwright');
require('fs').mkdirSync('/tmp/t', { recursive: true });
const path = require('path');
const URL = process.env.URL || 'file://' + path.resolve(__dirname, '../../index.html');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const [name, vp, theme] of [['pc', { width: 1440, height: 900 }, 'dark'], ['cel', { width: 390, height: 844 }, 'dark'], ['pc-claro', { width: 1440, height: 900 }, 'light']]) {
    const ctx = await b.newContext({ viewport: vp });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_|404/.test(m.text())) errs.push(name + ': ' + m.text()); });
    await p.addInitScript((t) => localStorage.setItem('ados.theme', JSON.stringify(t)), theme);
    await p.goto(URL); await p.waitForTimeout(800);
    const nav = vp.width < 980 ? '.tabbar' : '.sidebar';
    await p.click(`${nav} [data-to="chars"]`); await p.waitForTimeout(300);
    for (const n of ['Cadu', 'Bia', 'Leo', 'Rafa']) {
      if (await p.$('[data-action="close-avatar"]')) { await p.click('[data-action="close-avatar"]'); await p.waitForTimeout(200); }
      await p.fill('[data-field="newchar"]', n); await p.click('[data-action="char-new"]'); await p.waitForTimeout(250);
    }
    if (await p.$('[data-action="close-avatar"]')) { await p.click('[data-action="close-avatar"]'); await p.waitForTimeout(200); }
    const sel = await p.$('[data-field="myUser"], select.user-sel');
    if (sel) { const opts = await sel.$$eval('option', (o) => o.map((x) => x.value).filter((v) => v && v !== '__new')); if (opts[0]) await sel.selectOption(opts[0]); await p.waitForTimeout(300); }
    console.log(name, 'cards:', await p.$$eval('.char-card', (c) => c.length), 'podium:', await p.$$eval('.ch-podium .char-card', (c) => c.length), 'hero:', !!(await p.$('.ch-hero')));
    await p.screenshot({ path: `/tmp/t/chars-${name}.png`, fullPage: true });
    await p.click('.char-card'); await p.waitForTimeout(400);
    console.log(name, 'editor view:', await p.$eval('#app', (e) => e.dataset.view));
    await p.click('[data-action="av-tab"][data-tab="cabelo"]'); await p.waitForTimeout(200);
    const part = await p.$('.part:not(.locked):not(.on)'); await part.click(); await p.waitForTimeout(200);
    const sw = await p.$('.sw:not([aria-disabled]):not(.on)'); await sw.click(); await p.waitForTimeout(200);
    await p.click('[data-action="av-tab"][data-tab="fundo"]'); await p.waitForTimeout(200);
    await p.waitForTimeout(500); await p.screenshot({ path: `/tmp/t/editor-${name}.png` });
    const before = await p.evaluate(() => JSON.stringify(Object.values(JSON.parse(localStorage.getItem('ados.profiles') || '{}')).map((x) => x.char)));
    await p.reload(); await p.waitForTimeout(1200);
    const after = await p.evaluate(() => JSON.stringify(Object.values(JSON.parse(localStorage.getItem('ados.profiles') || '{}')).map((x) => x.char)));
    console.log(name, 'saved after reload:', before === after && before.length > 10); if (before !== after) console.log(before.slice(0, 300), '\n', after.slice(0, 300));
    console.log(name, 'horizontal overflow:', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth));
    await ctx.close();
  }
  console.log('errors', errs);
  await b.close();
})();
