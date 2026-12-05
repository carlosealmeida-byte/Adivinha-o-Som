// Regressão: partida solo com as músicas de demonstração, batalha de 4 e infinito, no PC e no celular.
const { chromium } = require('playwright');
require('fs').mkdirSync('/tmp/t', { recursive: true });
const URL = process.env.URL || 'http://127.0.0.1:8090/';
(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const [name, vp] of [['pc', { width: 1440, height: 900 }], ['cel', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_|404|deezer|youtube/i.test(m.text())) errs.push(name + ': ' + m.text()); });
    await p.goto(URL); await p.waitForTimeout(1200);
    if (await p.$('section.gate')) {
      await p.fill('#acc-id', 'cadu' + name); await p.fill('#acc-pw', '1234');
      await p.click('[data-action="acc-go"]'); await p.waitForTimeout(1200);
    }
    const view = () => p.$eval('#app', (e) => e.dataset.view);
    const nav = vp.width < 980 ? '.tabbar' : '.sidebar';
    await p.click(`${nav} [data-to="guess"]`); await p.waitForTimeout(400);
    if ((await view()) !== 'setup') { console.log(name, 'room already in game:', await view()); } else {
    await p.click('label:has(input[name="room"][value="solo"])'); await p.waitForTimeout(300);
    await p.selectOption('[data-field="source"]', 'demo'); await p.waitForTimeout(300);
    const nm = await p.$('[data-field="name"]'); if (nm && !(await nm.inputValue())) await nm.fill('Cadu');
    const ar = await p.$('[data-field="artist"]'); if (ar) await ar.fill('Banda Teste');
    await p.click('[data-action="start"]'); await p.waitForTimeout(1500);
    console.log(name, 'after start:', await view(), (await p.$$eval('.error', (es) => es.map((e) => e.innerText))).join(' / '));
    for (let i = 0; i < 6 && (await view()) !== 'play'; i++) {
      const btn = await p.$('[data-action="random-track"], [data-action="open-pick"], [data-action="choose"]');
      if (!btn) break; await btn.click(); await p.waitForTimeout(1200);
      console.log(name, ' ->', await view());
    }
    if ((await view()) === 'play') {
      await p.screenshot({ path: `/tmp/t/play-${name}.png` });
      console.log(name, 'guess focused:', await p.evaluate(() => document.activeElement && document.activeElement.id));
      await p.fill('#guess', 'resposta errada'); await p.click('[data-action="guess"]'); await p.waitForTimeout(600);
      console.log(name, 'after wrong guess:', await view(), (await p.$eval('#app', (e) => e.innerText)).match(/tentativa[^\n]*/i)?.[0] || '');
      const rv = await p.$('[data-action="reveal"]'); if (rv) { await rv.click(); await p.waitForTimeout(800); }
      console.log(name, 'after reveal:', await view());
      await p.screenshot({ path: `/tmp/t/result-${name}.png` });
    }
    }
    // volta ao Início pelo menu: partida em andamento aparece lá
    await p.click(`${nav} [data-to="home"]`); await p.waitForTimeout(400);
    console.log(name, 'home shows resume:', !!(await p.$('[data-to="game"]')));
    if (await p.$('[data-to="game"]')) { await p.click('[data-to="game"]'); await p.waitForTimeout(400); }
    console.log(name, 'resume ->', await view());
    // infinito
    await p.click(`${nav} [data-to="inf"]`); await p.waitForTimeout(400);
    console.log(name, 'inf view:', await view(), 'buttons:', (await p.$$eval('#app [data-action]', (es) => [...new Set(es.map((e) => e.dataset.action))])).join(','));
    await ctx.close();
  }
  console.log('errors', errs);
  await b.close();
})();
