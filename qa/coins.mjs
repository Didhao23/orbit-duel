import { chromium } from 'playwright-core';
import { makeServer } from '../server.js';
import { archive } from '../chain.js';
import earn from './entry-helper.cjs';
import assert from 'node:assert/strict';
const server = makeServer(async () => archive).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = 'http://127.0.0.1:' + server.address().port;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 945, height: 815 } }),
  q = await b.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
const shot = async (a, name) => {
  await a.waitForTimeout(160);
  await a.screenshot({ path: name + '.png', fullPage: true });
};
const fee = async (a, n) => {
  await a.click('[data-tier="' + n + '"]');
  await a.waitForSelector('#totalPot:text-is("' + 2 * n + ' zecOrbit")');
};
try {
  for (const a of [p, q]) {
    a.setDefaultTimeout(6800);
    a.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    a.on('response', (r) => {
      if (!r.ok()) console.log(r.status(), r.url());
    });
    await a.goto(base);
    await a.click('#lang');
    await a.waitForSelector('html[lang=ru] #train');
    await a.click('.duelLink');
    await a.waitForSelector('#totalPot');
    await earn(a, 2);
    await fee(a, 5);
    await a.waitForSelector('#rating:text("1000 Elo")');
    await shot(a, a === p ? 'coins-p' : 'coins-q');
    await a.click('#eloBadge');
    await a.waitForSelector('.rankcard');
    await a.click('#close');
    await a.click('#joinGame');
  }
  for (const a of [p, q]) {
    await a.waitForSelector('#ratedBar span:text("Банк 10")');
    assert.equal(await a.textContent('#balance'), '1');
    assert.equal(await a.textContent('#rating'), '1000 Elo');
  }
  await shot(p, 'coins-game');
  for (let round = 0; round < 3; round++) {
    for (const a of [p, q]) {
      if (round) await a.click('#lock');
      const ns = a === p ? [5, 7, 0] : [4, 2, 6];
      for (let i = 0; i < 3; i++) for (let j = 0; j < ns[i]; j++) await a.locator('.plus').nth(i).click();
      await a.click('#lock');
    }
    for (const a of [p, q]) await a.waitForSelector('.pair:visible');
  }
  await p.waitForSelector('#payoutLine b:text("+5 zecOrbit")');
  await q.waitForSelector('#payoutLine b:text("-5 zecOrbit")');
  await p.waitForTimeout(1300);
  await shot(p, 'coins-win');
  await shot(q, 'coins-loss');
  const balances = [];
  for (const a of [p, q]) {
    assert.equal(await a.textContent('#rating'), '1000 Elo');
    const bonus = Number((await a.textContent('#payoutLine span')).match(/Задания \+(\d+)/)[1]);
    assert.ok([5, 15].includes(bonus));
    balances.push((a === p ? 11 : 1) + bonus);
    assert.equal(Number(await a.textContent('#balance')), balances.at(-1));
    await a.click('#lock');
    await a.waitForSelector('#totalPot');
  }
  await fee(p, 5);
  await p.click('#privateGame');
  await p.waitForSelector('#copyLink');
  await p.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (v) => {
          window.qaInvite = v;
        },
      },
    }),
  );
  await p.click('#copyLink');
  const url = await p.evaluate(() => window.qaInvite);
  await q.goto(url);
  await q.waitForSelector('#totalPot:text("10 zecOrbit")');
  assert.equal(await q.locator('[data-tier]:enabled').count(), 1);
  await shot(q, 'coins-invite');
  await q.click('#joinGame');
  await p.waitForSelector('#ratedBar span:text("Банк 10")');
  await q.click('#resign');
  await q.click('#yesQuit');
  await p.waitForSelector('#leaveRank');
  await p.click('#leaveRank');
  await p.waitForSelector('#totalPot');
  await p.waitForSelector('#bankTotal:text-is("' + (balances[0] + 5) + ' zecOrbit")');
  await q.click('#leaveRank');
  await q.waitForSelector('#totalPot');
  await q.waitForSelector('#bankTotal:text-is("' + (balances[1] - 5) + ' zecOrbit")');
  assert.equal(
    await q.locator('[data-tier]:enabled').count(),
    [3, 5, 10, 20, 50].filter((n) => n <= balances[1] - 5).length,
  );
  for (const width of [320, 375, 390, 540, 768, 900, 945, 1024, 1360]) {
    await q.setViewportSize({ width, height: 850 });
    const state = await q.evaluate(() => {
      const r = document.querySelector('#eloBadge').getBoundingClientRect();
      return [
        document.documentElement.scrollWidth - innerWidth,
        Math.round(r.width),
        Math.round(r.right - innerWidth),
      ];
    });
    assert.ok(state[0] <= 0 && state[1] > 0 && state[2] <= 0, 'Rating: ' + width + ' ' + state.join(' '));
  }
  assert.deepEqual(errors, []);
  console.log('Coin matchmaking and invited rematch passed on desktop & mobile. No rating change.');
} catch (e) {
  console.log(e);
  await shot(p, 'badCoins');
  await shot(q, 'badCoinsQ');
  process.exitCode = 1;
} finally {
  await b.close();
  server.closeAllConnections();
  server.close();
}
