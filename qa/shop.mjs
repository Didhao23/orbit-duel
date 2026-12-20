import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { makeServer } from '../server.js';
import { archive } from '../chain.js';
import earn from './entry-helper.cjs';
const server = makeServer(async () => archive).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const url = 'http://127.0.0.1:' + server.address().port;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1360, height: 850 } });
p.setDefaultTimeout(4900);
const errors = [];
p.on('pageerror', (e) => {
  console.error(e);
  errors.push(e.message);
});
const shot = async (name) => {
  await p.waitForTimeout(340);
  await p.screenshot({ path: name + '.png', fullPage: true });
};
try {
  await p.goto(url);
  await p.click('#lang');
  await p.waitForSelector('html[lang=ru] #train');
  assert.equal(await p.locator('[data-tier]:disabled').count(), 5);
  await earn(p, 4);
  assert.equal(await p.locator('[data-tier]:disabled').count(), 2);
  await p.click('[data-tier="10"]');
  await p.waitForSelector('#joinGame:text("10 zecOrbit")');
  await shot('ready');
  await p.click('#shopLink');
  await p.waitForSelector('[data-item=solar]:enabled');
  assert.equal(await p.locator('#stock .goods').count(), 6);
  await shot('shop');
  await p.click('[data-item=solar]');
  await p.click('#confirmBuy');
  await p.waitForSelector('.selected [data-item=solar]');
  assert.equal(await p.textContent('#balance'), '2');
  await p.reload();
  await p.waitForSelector('.selected [data-item=solar]');
  assert.equal(await p.textContent('#balance'), '2');
  await p.click('[data-tab="1"]');
  assert.equal(await p.locator('[data-preview]').count(), 6);
  await p.click('[data-preview="4"]');
  await shot('emotes');
  await p.click('[data-item="4"]');
  await p.waitForSelector('dialog a[href="/guide.html"]');
  await p.click('#close');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click('[data-tab="2"]');
  await p.waitForSelector('[data-item="deep"]');
  assert.equal(await p.locator('#stock .goods').count(), 4);
  await shot('arenas');
  await p.click('[data-tab="0"]');
  await shot('shopm');
  await p.click('#sector');
  await p.waitForSelector('#bankTotal:text("2 zecOrbit")');
  assert.equal(await p.locator('[data-tier]:disabled').count(), 5);
  await earn(p);
  await p.click('[data-tier="5"]');
  await p.waitForSelector('#joinGame:text("5 zecOrbit")');
  await p.route(
    '**/voyage',
    async (route) => {
      await route.fetch();
      await route.abort();
    },
    { times: 1 },
  );
  await p.click('#joinGame');
  await p.waitForSelector('#reload');
  await p.click('#reload');
  await p.waitForSelector('.planet');
  assert.equal(await p.textContent('#balance'), '0');
  await p.reload();
  await p.waitForSelector('.planet');
  assert.equal(await p.textContent('#balance'), '0');
  assert.equal(await p.getAttribute('.avatar', 'data-skin'), 'solar');
  assert.deepEqual(errors, []);
  console.log('Shop, training, tier selection, cosmetics and re-entry passed');
} catch (e) {
  console.log(e);
  await shot('errShop');
  process.exitCode = 1;
} finally {
  await b.close();
  server.closeAllConnections();
  server.close();
}
