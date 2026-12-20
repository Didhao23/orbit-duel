import earn from './entry-helper.cjs';
import { makeServer } from '../server.js';
import { archive } from '../chain.js';
import { coaching } from '../coach.js';
import { manualWallet } from '../merchant.js';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const provider = manualWallet('utest1' + 'q'.repeat(140), () => {});
let calls = 0;
const service = coaching({ ORBIT_TESTNET: '1', OVERPAY_TOKEN: 'fixture' }, provider, async () => {
  calls++;
  return '1432112';
});
const server = makeServer(async () => archive, undefined, service).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const url = 'http://127.0.0.1:' + server.address().port;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1360, height: 850 } }),
  q = await b.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
for (const a of [p, q]) {
  a.on('pageerror', (e) => {
    console.log('Error', e);
    errors.push(e.message);
  });
  a.setDefaultTimeout(4800);
  a.on('response', (r) => {
    if (!r.ok()) console.log('Error', r.url(), r.status());
  });
}
try {
  await p.goto(url);
  await p.waitForSelector('#train');
  await p.click('#lang');
  await p.waitForSelector('html[lang=ru] #train');
  const shot = async (name) => {
    await p.waitForTimeout(300);
    await p.screenshot({ path: name + '.png', fullPage: true });
  };
  await shot('v4gate');
  await p.setViewportSize({ width: 390, height: 844 });
  await shot('v4zero');
  await earn(p);
  await p.setViewportSize({ width: 1360, height: 850 });
  await p.click('#joinGame');
  await p.waitForSelector('.planet');
  await shot('v4');
  await p.click('#chain');
  await p.click('#ping');
  await p.waitForSelector('#readings table', { timeout: 9000 });
  await shot('network');
  await p.click('#close');
  await p.setViewportSize({ width: 390, height: 844 });
  await shot('v4m');
  await p.click('#react');
  await shot('moods');
  await p.click('[data-mood="1"]');
  await p.waitForSelector('.enemy .shout');
  await shot('shout');
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.click('#suggest');
  await p.click('#launch');
  await p.waitForSelector('.pair');
  await shot('v4out');
  await p.reload();
  await p.waitForSelector('.pair');
  await p.click('#launch');
  await p.click('#radar');
  await p.click('#invoice');
  await p.waitForSelector('#qrpay');
  const memo = await p.textContent('#paymentMemo');
  await p.click('#checkPay');
  await p.waitForSelector('#copyMemo');
  assert.equal(calls, 0);
  assert.ok(provider.approve('approve ' + memo + ' ' + 'c'.repeat(64)));
  await p.click('#checkPay');
  await p.waitForSelector('#autopilot');
  assert.equal(calls, 1);
  await p.click('#close');
  await p.locator('[data-probe]').first().click();
  await p.waitForSelector('[data-probe]', { state: 'detached' });
  await p.click('#radar');
  await p.click('#autopilot');
  await p.waitForSelector('.pair');
  await p.click('#launch');
  await p.click('#radar');
  await p.click('#autopilot');
  await p.getByText('Новая экспедиция', { exact: true }).waitFor({ timeout: 34000 });
  assert.equal(calls, 1);
  await shot('v4end');
  console.log(await p.textContent('#result'));
  await p.click('#history');
  await p.waitForSelector('#proof6', { state: 'attached' });
  assert.match(await p.textContent('#proof6'), /Проверено/);
  await p.click('#close');
  await p.goto(url + '/index.html');
  await p.waitForSelector('#train');
  await p.click('#friend');
  await p.waitForSelector('#entry h1:text("Позвать друга")');
  await earn(p);
  await p.click('#joinGame');
  await p.waitForSelector('#copyLink:visible');
  await p.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (invitation) => {
          window.testInvite = invitation;
        },
      },
    });
  });
  await p.click('#copyLink');
  const invite = await p.evaluate(() => window.testInvite);
  assert.ok(invite.startsWith(url + '/index.html#'));
  await q.goto(invite);
  await earn(q);
  await q.click('#joinGame');
  await q.waitForSelector('#shuffle:enabled');
  await p.waitForSelector('#invite', { state: 'hidden' });
  await p.click('#react');
  await p.waitForSelector('[data-mood="4"]:not(.sealed)');
  await p.click('[data-mood="4"]');
  await q.waitForSelector('.enemy .shout');
  console.log('Cross-browser emote received');
  await q.screenshot({ path: 'emob.png', fullPage: true });
  await shot('ev4');
  assert.equal(errors.length, 0);
} catch (e) {
  console.log(e);
  await p.screenshot({ path: 'errv4.png' });
  process.exitCode = 1;
} finally {
  await b.close();
  server.closeAllConnections();
  server.close();
}
