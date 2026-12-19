import { funded } from '../support/pilot.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { merkleRoot } from '../public/merkle.js';
import { decode, random } from '../public/engine.js';
import { relay, computeRoot } from '../relay.js';
import { coaching, inference, review, wallet, paid } from '../coach.js';

const example = await decode((await readFile(new URL('../example.txt', import.meta.url), 'utf8')).trim());
const game = () => ({ ...example, source: 'api', expires: Date.now() + 3600000 });
const fixture = {
  // Public explorer data for Zcash mainnet 3692595
  hash: '0000000000ff069b41d690326a1ee6e9f82ba7fdb07a95154b7809ae788b6352',
  expected: 'ebe8a1d4f02655d0b520344438b3ebdce6bfc32b6de9dfa06bba29ad101a5da6',
  ids: [
    '4b1d9eadc2cade37089907ce45d61f468e707f33ba1ca920522c1a5eb51ac8d5',
    '5fbe2340aeb7c2fddfc4f66152baf11c4d17c988364709f30b6642bbd406ff06',
    '0e7333b03fc4ba9f318737b3e4eae7181febbaecfe7b93670a7c0c31a39256b1',
  ],
};
const load = async (height) => ({ ...fixture, height });

test('browser and server reproduce a real odd-sized Zcash tree', async () => {
  assert.equal(await merkleRoot(fixture.ids), fixture.expected);
  assert.equal(computeRoot(fixture.ids), fixture.expected);
  assert.equal(await merkleRoot([fixture.ids[0]]), fixture.ids[0]);
  assert.notEqual(computeRoot([...fixture.ids].reverse()), fixture.expected);
  await assert.rejects(merkleRoot([]));
  assert.throws(() => computeRoot([...fixture.ids, fixture.ids[2]]));
});

test('only the assigned player may report, concurrent repeats pay once and owned suits are free', async () => {
  const service = relay({ load }),
    g = game(),
    profile = random(24);
  const run = (op, extra = {}) => service.run(g, 0, { op, profile, ...extra });
  await assert.rejects(run('submit', { root: fixture.expected }));
  const task = await run('task');
  assert.ok(!task.expected);
  await assert.rejects(run('submit', { root: fixture.expected, profile: random(24) }));
  await assert.rejects(run('submit', { root: random(32) }));
  const [one, two] = await Promise.all([
    run('submit', { root: fixture.expected }),
    run('submit', { root: fixture.expected }),
  ]);
  assert.equal(one.coins, 10);
  assert.equal(two.coins, 10);
  assert.equal(service.reports().reports.length, 1);
  assert.ok(!JSON.stringify(service.reports()).includes(profile));
  await assert.rejects(run('skin', { skin: 'aurora' }));
  for (const skin of ['solar', 'ice', 'solar']) assert.equal((await run('skin', { skin })).coins, 0);
});
test('a mismatched explorer report earns zero and archive mode cannot claim', async () => {
  const service = relay({ load: async (height) => ({ ...fixture, height, expected: random(32) }) }),
    g = game(),
    profile = random(24);
  await assert.rejects(service.run({ ...g, source: 'archive' }, 0, { op: 'task', profile }));
  await service.run(g, 0, { op: 'task', profile });
  const result = await service.run(g, 0, { op: 'submit', profile, root: fixture.expected });
  assert.equal(result.coins, 0);
  assert.equal(result.report.verified, false);
});
const env = {
  ORBIT_TESTNET: '1',
  OVERPAY_TOKEN: 'fake-token',
  ZECD_USER: 'test',
  ZECD_PASSWORD: 'not-real',
};
const receive = {
  category: 'receive',
  confirmations: 3,
  amount: '0.00050000',
  txid: 'a'.repeat(64),
  pool: 'orchard',
  diversifier_index: '4321',
};
test('wrong recipient, insufficient value, wrong pool, non-receipts or pending payments do not unlock', () => {
  assert.ok(paid([receive], '4321'));
  for (const change of [
    { pool: 'transparent' },
    { category: 'send' },
    { confirmations: 2 },
    { amount: 0.00049999 },
    { diversifier_index: 2 },
    { amount: undefined },
  ]) {
    assert.ok(!paid([{ ...receive, ...change }], '4321'));
  }
});
test('zecd adapter refuses mainnet and preserves large numeric address indices', async () => {
  const main = wallet(env, async () =>
    Response.json({ result: { chain: 'main', initialblockdownload: false } }),
  );
  await assert.rejects(main.issue());
  const fake = wallet(env, async (url, opts) => {
    assert.ok(url.startsWith('http://127.0.0.1:'));
    const { method } = JSON.parse(opts.body);
    if (method === 'getblockchaininfo')
      return Response.json({ result: { chain: 'test', initialblockdownload: false } });
    assert.equal(method, 'z_getaddressforaccount');
    return new Response(
      '{"result":{"address":"utest1' + 'a'.repeat(90) + '","diversifier_index":9007199254740995}}',
    );
  });
  assert.equal((await fake.issue()).index, '9007199254740995');
});
test('local analysis works offline, requires a completed game and respects the seat', async () => {
  const coach = coaching({});
  await assert.rejects(coach({ ...game(), rounds: [] }, 0, { op: 'preview' }));
  const g = game(),
    data = await coach(g, 0, { op: 'preview' });
  assert.equal(data.enabled, false);
  assert.equal(data.rows.length, 3);
  assert.deepEqual((await review(g, 1))[0].mine, data.rows[0].rival);
  await assert.rejects(coach(g, 0, { op: 'invoice' }));
});
test('simulated zecd payment gates one idempotent Overpay order, polling and replay protections', async () => {
  let settled = false,
    issues = 0,
    posts = 0,
    reads = 0;
  const provider = {
    async issue() {
      issues++;
      return { address: 'utest1' + 'q'.repeat(80), index: '4321' };
    },
    async receipt() {
      return settled ? receive : null;
    },
  };
  const g = game();
  const ask = inference(env.OVERPAY_TOKEN, async (url, options) => {
    if (options.method === 'POST') {
      posts++;
      assert.match(url, /api\/v1\/orders$/);
      assert.ok(options.headers['Idempotency-Key']);
      const req = JSON.parse(options.body);
      assert.equal(req.authorization_cents, 5);
      assert.equal(req.pay, 'merchant_credits');
      for (const secret of [g.id, g.block.hash, g.rounds[0][0].salt, receive.txid, 'utest1'])
        assert.ok(!options.body.includes(secret));
      return Response.json({ data: { id: 'test-order' }, payment: { status: 'fully_paid' } });
    }
    reads++;
    assert.match(url, /orders\/test-order$/);
    return Response.json({
      data: {
        id: 'test-order',
        delivered_content: JSON.stringify({
          error: false,
          description: 'Simulated advice',
          usage: { cost: 0.0009 },
          model: 'fixture-model',
        }),
      },
    });
  });
  const coach = coaching(env, provider, ask);
  const run = (op, seat = 0) => coach(g, seat, { op, lang: 'en' });
  const invoice = await run('invoice');
  assert.match(invoice.uri, /^zcash:utest1.*amount=0.00050000$/);
  assert.equal((await run('invoice')).uri, invoice.uri);
  assert.equal(issues, 1);
  assert.equal((await run('check')).state, 'waiting');
  assert.equal(posts, 0);
  settled = true;
  await Promise.all([run('check'), run('check')]);
  assert.equal((await run('check')).state, 'done');
  assert.equal((await run('check')).text, 'Simulated advice');
  assert.deepEqual((await run('check')).usage, { usd: 0.0009, model: 'fixture-model' });
  assert.equal(posts, 1);
  assert.equal(reads, 1);
  await run('invoice', 1);
  await assert.rejects(run('check', 1));
});

import { manualWallet } from '../merchant.js';
test('manual wallet accepts only testnet, requires exact approved memo and rejects repeated txid', async () => {
  assert.throws(() => manualWallet('u1' + 'q'.repeat(100)));
  const provider = manualWallet('utest1' + 'q'.repeat(100), () => {});
  const coach = coaching(
    { ORBIT_TESTNET: '1', OVERPAY_TOKEN: 'fixture' },
    provider,
    async () => 'test result',
  );
  const g = game();
  const { uri, memo } = await coach(g, 0, { op: 'invoice', lang: 'ru' });
  assert.equal(Buffer.from(uri.split('&memo=')[1], 'base64url').toString(), memo);
  assert.equal((await coach(g, 0, { op: 'check' })).state, 'waiting');
  assert.ok(!provider.approve('approve OD-false ' + receive.txid));
  assert.ok(provider.approve('approve ' + memo + ' ' + receive.txid));
  assert.equal((await coach(g, 0, { op: 'check' })).state, 'done');
  const second = await provider.issue();
  assert.ok(!provider.approve('approve ' + second.memo + ' ' + receive.txid));
});

test('HTTP services require a seat, restrict coach to finished games and isolate the ledger', async (t) => {
  const { makeServer } = await import('../server.js');
  const service = relay({ load }),
    entry = funded(service);
  const server = makeServer(async () => example.block, service).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (path, args) =>
    fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
  const { state, key } = await (await post('/create', { bot: true, ...entry })).json();
  const req = { id: state.id, key, profile: entry.profile };
  for (const path of ['/relay', '/coach']) {
    for (const invalid of [null, undefined, random(24)])
      assert.equal((await post(path, { ...req, key: invalid, op: 'wallet' })).status, 400);
  }
  assert.equal((await post('/coach', { ...req, op: 'preview' })).status, 400);
  const task = await (await post('/relay', { ...req, op: 'task' })).json();
  const root = await merkleRoot(task.ids);
  const reward = await (await post('/relay', { ...req, op: 'submit', root })).json();
  assert.equal(reward.coins, 10);
  const publicFeed = await (await fetch(base + '/reports')).text();
  assert.equal(JSON.parse(publicFeed).reports[0].root, root);
  for (const secret of [req.key, req.profile, state.id]) assert.ok(!publicFeed.includes(secret));
  assert.ok(!(await fetch(base + '/orbit-ledger.local')).ok);
});

test('Overpay timeout reuses the same idempotency key and missing order IDs fail closed', async () => {
  const requests = [];
  const order = { id: 'test-id', rows: [], lang: 'en' };
  const ask = inference('fixture', async (url, init) => {
    requests.push(init);
    if (requests.length === 1) throw Error('timeout');
    return Response.json({ data: {} });
  });
  await assert.rejects(ask(order));
  await assert.rejects(ask(order));
  assert.equal(order.remote, undefined);
  assert.equal(requests[0].headers['Idempotency-Key'], requests[1].headers['Idempotency-Key']);
  assert.equal(requests[0].body, requests[1].body);
});
