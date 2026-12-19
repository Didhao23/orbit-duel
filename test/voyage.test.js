import assert from 'node:assert/strict';
import { funded } from '../support/pilot.js';
import test from 'node:test';
import { archive } from '../chain.js';
import { identity } from '../league.js';
import { expedition, fly, view, route, passReward, pilotPlan } from '../voyage.js';
import { compare, resolve, plot, sum, scoreProgress } from '../public/sectors.js';
import { random } from '../public/engine.js';
import { beacon, height } from '../beacon.js';
import { relay } from '../relay.js';
import { signals } from '../signals.js';
import { makeServer } from '../server.js';
import { coaching, inference } from '../coach.js';
import { manualWallet } from '../merchant.js';

const init = () => {
  const profile = random(24);
  const g = expedition({ block: archive, source: 'archive' }, profile);
  return { g, profile, store: relay().accounts };
};

test('Thorn rewards a one-unit lead and reverses a larger one, symmetrically', () => {
  for (const [a, b, d] of [
    [4, 9, 1],
    [3, 2, 1],
    [3, 1, -1],
    [4, 4, 0],
    [1, 0, 1],
    [0, 2, 1],
  ]) {
    assert.equal(compare(3, a, b), d);
    assert.ok(compare(3, b, a) === -d);
  }
});

test('World powers, effects and events are applied exactly once, including a failed capture on tie', () => {
  assert.equal(compare(2, 4, 9), 1);
  assert.equal(compare(6, 3, 4), 1);
  assert.equal(compare(7, 8, 2), -1);
  assert.equal(compare(8, 1, 3, 6, 0), 1);
  assert.equal(compare(9, 3, 2), 0);
  const map = { ids: [4, 5, 10, 11], values: [2, 3, 4, 5], r: 4 };
  const r = resolve(map, [1, 2, 4, 0], [1, 3, 3, 0]);
  assert.deepEqual(r.boost, [-2, 0]);
  assert.deepEqual(r.scores, [7, 3]);
  const all = resolve({ ...map, r: 3 }, [2, 2, 2, 2], [0, 0, 0, 0]);
  assert.deepEqual(all.scores, [18, -2]);
});

test('Block seeded route contains all twelve worlds in seven playable sectors', () => {
  const maps = route(archive);
  assert.deepEqual(route(archive), maps);
  assert.equal(new Set(maps.flatMap((m) => m.ids)).size, 12);
  assert.deepEqual(
    maps.map((m) => m.energy),
    [12, 9, 16, 12, 10, 15, 14],
  );
  for (const m of maps) {
    assert.notEqual(m.ids[0], 8);
    assert.equal(new Set(m.ids).size, 4);
  }
});

test('No opponent plan or salt is sent until settled and paid. A probe works once per turn', () => {
  const { g, store } = init();
  const initial = view(g);
  assert.ok(!('rival' in initial.current));
  assert.ok(!('salt' in initial.current));
  assert.throws(() => fly(g, { round: 0, op: 'probe', index: 0 }, store));
  assert.throws(() => fly(g, { round: 0, op: 'auto' }, store));
  assert.throws(() => fly(g, { round: 0, op: 'fly', move: [13, -1, 0, 0] }, store));
  const commit = g.current.commit;
  const state = fly(g, { round: 0, op: 'fly', move: [1, 4, 4, 3] }, store);
  assert.equal(state.log[0].commit, commit);
  assert.equal(state.log[0].rival.filter((x) => x === null).length, 3);
  assert.ok(!state.log[0].salt);
  passReward(g, store);
  const next = fly(g, { round: 1, op: 'probe', index: 0 }, store);
  assert.deepEqual(next.log[0].rival, g.log[0].rival);
  assert.ok(next.log[0].salt);
  assert.equal(next.current.hints[0][0], next.current.hints[0][1]);
  assert.throws(() => fly(g, { round: 1, op: 'probe', index: 1 }, store));
});

test('Autopilot uses legal visible information, all seven turns, no double settlement or Elo', () => {
  const { g, store, profile } = init();
  passReward(g, store);
  g.plan = pilotPlan('1432213');
  assert.equal(pilotPlan('cannot comply'), null);
  for (let r = 0; r < 7; r++) {
    const { current: c } = view(g);
    const expected = plot(c.map, c.hints, c.budget[0], g.plan[r]);
    assert.equal(sum(expected), c.budget[0]);
    assert.equal(sum(g.current.rival), c.budget[1]);
    const d = fly(g, { op: 'auto', round: r }, store);
    assert.deepEqual(d.log[r].mine, expected);
    assert.throws(() => fly(g, { op: 'auto', round: r }, store));
  }
  assert.equal(g.current, null);
  const user = store.get(identity(profile));
  assert.ok(user.premium);
  assert.equal(user.coins, g.award);
  assert.equal(user.stats, undefined);
});

test('Emotes enforce identity, premium entitlement, single coin debit, rate limit and expiry', () => {
  const { g, store, profile } = init();
  const id = identity(profile),
    other = random(24);
  g.bot = false;
  g.pilots.push(identity(other));
  store.update({ [id]: { ...store.get(id), coins: 20 } });
  const action = (code, now = 5000) => signals(g, 0, { op: 'send', code, profile }, store, now);
  assert.throws(() => action(4));
  assert.throws(() => action(3));
  assert.throws(() => signals(g, 0, { op: 'read', profile: other }, store));
  for (let j = 0; j < 2; j++) assert.equal(signals(g, 0, { profile, op: 'unlock' }, store).coins, 5);
  action(3);
  assert.throws(() => action(0, 6000));
  const read = (at) => signals(g, 1, { profile: other, op: 'read' }, store, at).signal;
  assert.equal(read(6000).code, 3);
  assert.equal(read(10000), null);
  passReward(g, store);
  action(5, 11000);
  assert.equal(read(12000).code, 5);
});

test('Network probe parses bounded responses and shares one cached regional sample during outages', async () => {
  assert.equal(height(Buffer.from([0, 0, 0, 0, 3, 8, 150, 1])), 150);
  assert.throws(() => height(Buffer.from([0, 0, 0, 0, 4, 8, 1])));
  let count = 0,
    now = 100;
  const monitor = beacon(
    async (host) => {
      count++;
      if (host.startsWith('na.')) throw Error();
      return host.startsWith('ap.') ? 101 : 99;
    },
    () => now,
  );
  const [a, b] = await Promise.all([monitor.sample(), monitor.sample()]);
  assert.deepEqual(a, b);
  assert.deepEqual(
    a.results.map((x) => x.behind),
    [2, 0, null],
  );
  assert.equal(count, 3);
  await monitor.sample();
  assert.equal(count, 3);
  now += 120001;
  await monitor.sample();
  assert.equal(count, 6);
});

test('Testnet payment unlocks a single AI pilot order. Model sees only public sector rules', async (t) => {
  const wallet = manualWallet('utest1' + 'q'.repeat(120), () => {});
  let asks = 0;
  const bank = relay(),
    { profile, fee } = funded(bank);
  const ask = inference('fake', async (url, opts) => {
    asks++;
    const body = JSON.parse(opts.body),
      prompt = JSON.parse(body.buyer_note).prompt;
    assert.equal(body.authorization_cents, 5);
    assert.ok(!prompt.includes(profile) && !prompt.includes('utest1') && !prompt.includes('OD-'));
    assert.ok(prompt.includes('Thorn'));
    return Response.json({
      data: { id: 'test-1', delivered_content: JSON.stringify({ description: '1234321' }) },
    });
  });
  const service = coaching({ OVERPAY_TOKEN: 'fake', ORBIT_TESTNET: '1' }, wallet, ask);
  const server = makeServer(async () => archive, bank, service).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  t.after(() => server.close());
  const post = async (path, body) =>
    fetch('http://127.0.0.1:' + server.address().port + '/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, ...body }),
    });
  const { key, state } = await (await post('voyage', { op: 'start', fee })).json();
  const auth = { key, id: state.id };
  const send = async (op) => (await post('pass', { ...auth, op })).json();
  assert.equal((await post('play', { ...auth, action: 'state' })).status, 400);
  assert.equal((await post('coach', { ...auth, op: 'preview' })).status, 400);
  const invoice = await send('invoice');
  assert.equal((await send('check')).game.pass, false);
  assert.equal(asks, 0);
  assert.ok(wallet.approve('approve ' + invoice.memo + ' ' + 'f'.repeat(64)));
  const paid = await send('check');
  assert.ok(paid.game.pass);
  assert.deepEqual(paid.game.plan, [0, 1, 2, 3, 2, 1, 0]);
  await send('check');
  assert.equal(asks, 1);
});

test('Supernova scorecard counts Ignis, the Rift penalty and double base stars exactly once without hidden bids', () => {
  const map = { r: 6, ids: [6, 3, 1, 11], values: [6, 8, 10, 4] };
  const mine = [7, 3, 0, 4];
  // A compatible test fleet. The exact hidden bids of real players are unavailable.
  const { scores, outcomes } = resolve(map, mine, [4, 2, 6, 2]);
  const log = [{ scores: [41, 20] }, { map, mine, rival: [null, null, 6, null], scores, outcomes }];
  const receipt = scoreProgress(log, 1);
  assert.deepEqual(
    receipt.rows.map((x) => x.points),
    [
      [6, 0],
      [8, 0],
      [0, 12],
      [4, -2],
    ],
  );
  assert.deepEqual(
    receipt.rows.map((x) => x.base),
    [3, 4, 5, 2],
  );
  assert.equal(receipt.rows[2].bonus, 2);
  assert.deepEqual(receipt.scores, [18, 10]);
  assert.deepEqual(receipt.after, [59, 30]);
});
test('Tied Rift penalizes both players and a three-world sweep is separate from planet values', () => {
  const map = { r: 3, ids: [4, 3, 11, 0], values: [2, 3, 4, 5] };
  const result = resolve(map, [3, 4, 2, 3], [2, 3, 2, 1]);
  const r = scoreProgress([{ ...result, map }], 0);
  assert.deepEqual(r.rows[2].points, [-2, -2]);
  assert.deepEqual(r.sweep, [4, 0]);
  assert.deepEqual(r.after, [12, -2]);
});
