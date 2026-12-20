import { chromium } from 'playwright-core';
import { makeServer } from '../server.js';
import { archive } from '../chain.js';
import { course } from '../public/course.js';
import earn from './entry-helper.cjs';
import assert from 'node:assert/strict';
const server = makeServer(async () => archive).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const b = await chromium.launch({ channel: 'chrome' }),
  errors = [];
const p = await b.newPage({ viewport: { width: 1200, height: 830 } });
const shot = async (n) => p.screenshot({ path: n + '.png', fullPage: true });
p.on('pageerror', (e) => {
  errors.push(e.message);
  console.error(e.message);
});
p.setDefaultTimeout(5900);
try {
  const base = 'http://127.0.0.1:' + server.address().port;
  const size = async (width) => {
    await p.setViewportSize({ width, height: 830 });
    await p.waitForTimeout(70);
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      width + ' overflow',
    );
  };
  await p.goto(base);
  await p.click('#lang');
  await p.waitForSelector('html[lang=ru] #train');
  await p.click('#arcadeLink');
  await p.waitForSelector('.gameCards');
  await shot('initial5');
  await earn(p);
  for (const w of [320, 375, 420, 540, 768, 900, 945, 1024, 1113, 1160, 1200]) {
    await size(w);
    if (w === 375) await shot('arcM');
  }
  await shot('arc5');
  await p.click('#joinGame');
  await p.waitForSelector('.move:enabled');
  await shot('fight5');
  const steps = await course(archive, 'ring');
  for (let i = 0; i < 3; i++) {
    await p.waitForSelector('.move:enabled');
    const m = steps[i].target;
    await p.waitForSelector('#cue b:text("NOVA")');
    await p.locator('.move').nth(m).click();
    if (!i) {
      await p.waitForTimeout(500);
      await shot('throw5');
    }
    await p.waitForFunction(
      (i) =>
        document.querySelector('#sequence').textContent.includes(String(i + 2) + ' / 5') ||
        document.querySelector('#record').offsetHeight > 0,
      i,
    );
    if (!i) {
      await p.reload();
      await p.waitForSelector('.move');
      await size(375);
      await shot('ringM');
    }
  }
  await p.waitForSelector('#record:visible');
  await shot('winM');
  assert.equal(await p.textContent('#balance'), '6');
  await p.click('#record');
  await p.waitForSelector('#verdict b');
  await p.click('#checkCourse');
  await p.waitForSelector('#checkCourse:text("совпали")');
  const memo = await p.inputValue('#memo');
  assert.ok(memo.startsWith('OA1.ring.'));
  await p.fill('#memo', memo.slice(0, -1) + '2');
  await p.click('#readRecord');
  await p.waitForSelector('#verdict:text("Неверная")');
  await p.click('#close');
  await p.click('#rematch');
  await p.click('a[data-mode=race]');
  await p.waitForSelector('a[data-mode=race][aria-current]');
  await p.click('#joinGame');
  await p.waitForSelector('#raceStart');
  await shot('raceM');
  await size(1190);
  await p.click('#raceStart');
  await p.waitForTimeout(360);
  await p.keyboard.press('Space');
  await p.waitForSelector('#raceStart');
  await shot('race5');
  await p.click('#raceStart');
  const road = await course(archive, 'race');
  for (let i = 0; i < 12; i++) {
    await p.waitForFunction(
      (i) => document.querySelector('#sequence').textContent.startsWith('Ворота ' + (i + 1) + ' /'),
      i,
    );
    await p.keyboard.press(String(road[i].target + 1));
  }
  await p.waitForSelector('#record:visible');
  await shot('raceWin');
  assert.equal(await p.textContent('#balance'), '9');
  await p.click('#record');
  await p.waitForSelector('#verdict b');
  assert.ok((await p.inputValue('#memo')).startsWith('OA1.race.'));
  assert.deepEqual(errors, []);
  console.log(
    'Ring, slalom, balance, resume, pause, desktop and mobile, rejection and both verified replays passed.',
  );
} catch (e) {
  await shot('arcErr');
  throw e;
} finally {
  await b.close();
  server.closeAllConnections();
  server.close();
}
