import { chromium } from 'playwright-core';
import { makeServer } from '../server.js';
import { archive } from '../chain.js';
import earn from './entry-helper.cjs';
import assert from 'node:assert/strict';
const server = makeServer(async () => archive).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const b = await chromium.launch({ channel: 'chrome' }),
  errors = [];
const p = await b.newPage({ viewport: { width: 945, height: 810 }, reducedMotion: 'reduce' });
const shot = async (n) => p.screenshot({ path: n + '.png', fullPage: true });
p.on('pageerror', (e) => errors.push(e.message));
p.setDefaultTimeout(6300);
try {
  const base = 'http://127.0.0.1:' + server.address().port;
  await p.goto(base);
  await p.click('#lang');
  await p.waitForSelector('html[lang=ru] #train');
  await earn(p);
  await p.click('#joinGame');
  await p.waitForSelector('.planet');
  let prev = [0, 0];
  for (let i = 0; i < 7; i++) {
    await p.click('#suggest');
    await p.click('#launch');
    await p.waitForSelector('#roundStars:visible');
    const score = await p.locator('#myScore,#theirScore').allTextContents();
    assert.equal(await p.isVisible('#pace'), false);
    await p.click('#roundStars');
    await p.waitForSelector('.starReceipt');
    assert.equal(await p.locator('#content .bad').count(), 0);
    const parse = async (sel) =>
      (await p.locator('.starReceipt tbody ' + sel + ' td').allTextContents()).map(Number);
    assert.deepEqual(await parse('tr:first-child'), prev);
    assert.deepEqual(await parse('tr:last-child'), score.map(Number));
    const earned = await parse('tr:nth-last-child(2)');
    assert.deepEqual(
      earned.map((n, j) => n + prev[j]),
      score.map(Number),
    );
    prev = score.map(Number);
    if (i === 6) await shot('round-stars');
    await p.click('#close');
    if (i < 6) {
      await p.click('#launch');
      await p.waitForSelector('#pace:visible');
    }
  }
  await p.waitForSelector('#voyagePay:visible');
  await p.waitForTimeout(1350);
  await shot('star-total');
  await p.reload();
  await p.waitForSelector('#voyagePay:visible');
  assert.match(await p.textContent('#voyagePay'), /zecOrbit/);
  await p.click('#history');
  assert.equal(await p.locator('[data-stars]').count(), 7);
  await p.click('[data-stars="0"]');
  await p.waitForSelector('.starReceipt');
  await p.click('#close');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click('#roundStars');
  await shot('round-stars-mobile');
  await p.click('#close');
  await p.click('#launch');
  await p.click('#confirm');
  await p.waitForSelector('#train');
  await p.click('#eloBadge');
  await p.waitForSelector('.rankcard');
  await p.click('#close');
  assert.deepEqual(errors, []);
  console.log('All seven scores reconcile, Elo badge and restart passed.');
} catch (e) {
  console.log(e, errors);
  await shot('badScore');
  process.exitCode = 1;
} finally {
  await b.close();
  server.closeAllConnections();
  server.close();
}
