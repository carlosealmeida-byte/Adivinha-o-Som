// Sala: o anfitrião começa a partida e o convidado que está no Início é levado para ela. Depois, batalha de 4 com a demonstração.
const { chromium } = require('playwright');
require('fs').mkdirSync('/tmp/t', { recursive: true });
const URL = process.env.URL || 'http://127.0.0.1:8090/';
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const open = async (who, vp) => {
    const ctx = await b.newContext({ viewport: vp });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(who + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/fonts|ERR_|404|deezer|youtube/i.test(m.text())) errs.push(who + ': ' + m.text()); });
    await p.goto(URL); await p.waitForTimeout(1500);
    await p.click('[data-action="acc-mode"][data-mode="create"]');
    await p.fill('#acc-name', who); await p.fill('#acc-id', who.toLowerCase().slice(0, 8) + (Date.now() % 100000)); await p.fill('#acc-pw', '1234');
    await p.click('[data-action="acc-go"]'); await p.waitForTimeout(1500);
    return p;
  };
  const view = (p) => p.$eval('#app', (e) => e.dataset.view);
  const host = await open('Anfitriao', { width: 1440, height: 900 });
  const guest = await open('Convidado', { width: 390, height: 844 });
  console.log('guest starts on', await view(guest));
  await host.click('.sidebar [data-to="guess"]'); await host.waitForTimeout(400);
  await host.click('label:has(input[name="room"][value="local1"])'); await host.waitForTimeout(300);
  await host.selectOption('[data-field="source"]', 'demo');
  const names = await host.$$('[data-field="name"]'); for (const [i, n] of names.entries()) await n.fill(['Ana', 'Bia'][i] || 'X' + i);
  const arts = await host.$$('[data-field="artist"]'); for (const a of arts) await a.fill('Banda');
  await host.click('[data-action="start"]'); await host.waitForTimeout(2500);
  console.log('host after start', await view(host), '| guest now', await view(guest));
  await guest.screenshot({ path: '/tmp/t/guest-pulled.png' });
  await host.click('.sidebar [data-to="battle"]'); await host.waitForTimeout(600);
  console.log('battle clicked mid-game ->', await view(host), 'kind still', await host.evaluate(() => window.__adivinha.game.kind));
  await host.evaluate(() => window.__adivinha.actions['to-menu']()); await host.waitForTimeout(800);
  // batalha de 4
  await host.click('.sidebar [data-to="battle"]'); await host.waitForTimeout(500);
  console.log('battle setup view', await view(host));
  await host.selectOption('[data-field="b-source"]', 'demo').catch((e) => console.log('b-source', e.message));
  await host.selectOption('[data-field="b-size"]', '4').catch((e) => console.log('b-size', e.message));
  await host.click('[data-action="battle-start"]'); await host.waitForTimeout(4000);
  console.log('battle view', await view(host));
  for (let i = 0; i < 12 && (await view(host)) === 'battle'; i++) {
    const v = await host.$('[data-action="vote"]'); if (!v) break; await v.click(); await host.waitForTimeout(1800);
  }
  console.log('after votes', await view(host));
  await host.screenshot({ path: '/tmp/t/battle-end.png' });
  await host.click('.sidebar [data-to="home"]'); await host.waitForTimeout(500);
  console.log('recent items on home:', await host.$$eval('.hr-list li', (l) => l.map((x) => x.innerText.replace(/\s+/g, ' '))));
  await host.screenshot({ path: '/tmp/t/home-after.png', fullPage: true });
  console.log('errors', errs);
  await b.close();
})();
