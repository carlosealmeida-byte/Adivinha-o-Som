// Teste de fumaça do NA MOSCA: abre o app, entra na conta, navega por todas as telas e tira capturas.
const { chromium } = require('playwright');
require('fs').mkdirSync('/tmp/t', { recursive: true });
const URL = process.env.URL || 'http://127.0.0.1:8090/';
(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const [name, vp, theme] of [['pc', { width: 1440, height: 900 }, 'dark'], ['cel', { width: 390, height: 844 }, 'dark'], ['pc-claro', { width: 1440, height: 900 }, 'light'], ['tablet', { width: 820, height: 1180 }, 'dark']]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_|404/.test(m.text())) errs.push(name + ': ' + m.text()); });
    await p.addInitScript((t) => localStorage.setItem('ados.theme', JSON.stringify(t)), theme);
    await p.goto(URL); await p.waitForTimeout(1500);
    if (await p.$('section.gate')) {
      if (name === 'pc') await p.screenshot({ path: '/tmp/t/gate-pc.png' });
      await p.click('[data-action="acc-mode"][data-mode="create"]');
      await p.fill('#acc-name', 'Cadu ' + name); await p.fill('#acc-id', 'cadu' + name.replace('-', '')); await p.fill('#acc-pw', '1234');
      await p.click('[data-action="acc-go"]'); await p.waitForTimeout(1500);
    }
    console.log(name, 'start view', await p.$eval('#app', (e) => e.dataset.view));
    await p.screenshot({ path: `/tmp/t/home-${name}.png`, fullPage: true });
    for (const to of ['guess', 'battle', 'inf', 'chars']) {
      await p.click(`${vp.width < 980 ? '.tabbar' : '.sidebar'} [data-to="${to}"]`); await p.waitForTimeout(500);
      const v = await p.$eval('#app', (e) => e.dataset.view);
      console.log(name, to, '->', v, 'nav on:', await p.$eval(`${vp.width < 980 ? '.tabbar' : '.sidebar'} [data-nav].on`, (e) => e.dataset.nav).catch(() => '-'));
      if (name === 'pc' || name === 'cel') await p.screenshot({ path: `/tmp/t/${to}-${name}.png` });
    }
    await p.click(vp.width < 980 ? '.topbar .top-settings' : '.sidebar [data-action="settings"]'); await p.waitForTimeout(300);
    console.log(name, 'settings ->', await p.$eval('#app', (e) => e.dataset.view));
    await p.click(vp.width < 980 ? '.topbar .logo' : '.sidebar .brand'); await p.waitForTimeout(300);
    console.log(name, 'home ->', await p.$eval('#app', (e) => e.dataset.view));
    console.log(name, 'horizontal overflow:', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth));
    await ctx.close();
  }
  console.log('errors', errs);
  await b.close();
})();
