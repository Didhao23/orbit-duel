import earn from './entry-helper.cjs';
import { chromium } from 'playwright-core';
import { makeServer } from '../server.js';
import { archive } from '../chain.js';
import assert from 'node:assert/strict';
const s = makeServer(async () => archive).listen(0, '127.0.0.1');
await new Promise((r) => s.once('listening', r));
const base = 'http://127.0.0.1:' + s.address().port;
const b = await chromium.launch({ channel: 'chrome' });
const a = await b.newPage({ viewport: { width: 1360, height: 850 } }),
  p = await b.newPage({ viewport: { width: 390, height: 844 } });
const both = [a, p];
try {
  for (const tab of both) {
    tab.setDefaultTimeout(8500);
    tab.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
    tab.on('response', (r) => {
      if (!r.ok()) console.log(r.status(), r.url());
    });
    await tab.addInitScript(() => {
      window.notes = 0;
      const original = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () {
        window.notes++;
        return original.call(this);
      };
    });
    await tab.goto(base + '/index.html');
    await earn(tab);
    assert.equal(await tab.textContent('#rating'), '1000 Elo');
    assert.ok(await tab.isVisible('#eloBadge'));
  }
  await p.click('#lang');
  await p.waitForSelector('html[lang=ru] #train');
  await a.screenshot({ path: 'v3.png' });
  await p.screenshot({ path: 'v3m.png' });
  for (const tab of both) {
    await tab.click('#ranked');
    await tab.click('#find');
  }
  for (const tab of both) await tab.waitForSelector('#ratedBar:visible');
  await a.screenshot({ path: 'match.png' });
  for (let r = 0; r < 3; r++) {
    if (r) for (const tab of both) await tab.click('#lock');
    for (const tab of both) {
      if (!r) {
        const ns = tab === a ? [5, 7, 0] : [4, 2, 6];
        for (let i = 0; i < 3; i++) for (let j = 0; j < ns[i]; j++) await tab.locator('.plus').nth(i).click();
      } else await tab.click('#shuffle');
      await tab.click('#lock');
    }
    for (const tab of both) await tab.waitForSelector('.pair:visible');
    console.log(await a.textContent('#summary'));
  }
  await a.waitForTimeout(1000);
  for (const tab of both) {
    const rating = await tab.textContent('#rating');
    assert.match(rating, /^(984|1000|1016) Elo$/);
    assert.ok((await tab.textContent('#ratedBar span')).includes('1000 → ' + rating));
  }
  await a.screenshot({ path: 'ratedfinish.png' });
  await a.click('#ladder');
  await a.waitForSelector('.board');
  assert.equal(await a.locator('.board tbody tr').count(), 2);
  await a.waitForTimeout(400);
  await a.screenshot({ path: 'ranks.png' });
  assert.ok(await a.evaluate(() => window.notes > 10));
  await a.click('#close');
  await a.click('#sound');
  assert.equal(await a.getAttribute('#sound', 'aria-pressed'), 'false');
  await p.click('#events');
  await p.waitForSelector('.quest');
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'goals.png' });
  await p.click('#close');
  await p.click('#sprint');
  await p.click('#runSprint');
  await p.waitForSelector('.option');
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'sprint.png' });
  for (let i = 0; i < 3; i++) await p.locator('.option').nth(i).click();
  await p.waitForSelector('dialog table');
  await p.screenshot({ path: 'sprints.png' });
  await a.reload();
  await a.waitForSelector('#ratedBar:visible');
  assert.equal(await a.getAttribute('#sound', 'aria-pressed'), 'false');
  await a.goto(base + '/guide.html');
  await a.screenshot({ path: 'guide.png' });
  console.log('Ranked 2p passed');
} catch (e) {
  console.log(e);
  await a.screenshot({ path: 'errA.png' });
  await p.screenshot({ path: 'errB.png' });
  process.exitCode = 1;
} finally {
  await b.close();
  s.closeAllConnections();
  s.close();
}
