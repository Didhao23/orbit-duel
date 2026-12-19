import test from 'node:test';
import assert from 'node:assert/strict';
import { archive } from '../chain.js';
import { makeServer } from '../server.js';
import { relay } from '../relay.js';
import { funded } from '../support/pilot.js';
import { points, random, seal } from '../public/engine.js';
import { identity } from '../league.js';
import { reward } from '../economy.js';

async function harness(t) {
  const service = relay(),
    server = makeServer(async () => archive, service).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  t.after(() => server.close());
  const post = async (path, body, status = 200) => {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, status, path + ' ' + (body.op ?? body.action ?? ''));
    return res.json();
  };
  const coins = ({ profile }) => service.accounts.get(identity(profile)).coins;
  return { post, coins, player: (n) => funded(service, n) };
}
test('Every mode needs a valid and affordable zecOrbit tier. Training works from zero once per puzzle', async (t) => {
  const { post, coins, player } = await harness(t),
    p = player(0);
  for (const bot of [true, false]) await post('create', { ...p, bot }, 400);
  await post('voyage', { ...p, op: 'start' }, 400);
  await post('league', { ...p, op: 'join' }, 400);
  const drill = async () => post('deck', { ...p, op: 'drill' });
  for (const correct of [false, true]) {
    const { values, rival, key, options, answer } = await drill();
    assert.equal(answer, undefined);
    const scores = options.map((f) => {
      const [a, b] = points(values, f, rival);
      return a - b;
    });
    const index = scores.indexOf(correct ? Math.max(...scores) : Math.min(...scores));
    const move = { ...p, op: 'answer', index, code: key };
    await post('deck', { ...player(0), op: 'answer', index, code: key }, 400);
    const receipt = await post('deck', move);
    assert.equal(receipt.award, correct ? 3 : 0);
    await post('deck', move, 400);
  }
  assert.equal(coins(p), 3);
  for (const fee of [undefined, null, -1, 0, 1, 2, 4, 5, 3.5, '3']) {
    await post('voyage', { profile: p.profile, op: 'start', fee }, 400);
  }
  const start = await post('voyage', { ...p, op: 'start' });
  assert.equal(start.state.fee, 3);
  assert.equal(coins(p), 0);
});
test('Tiers depend on balance only. Aborted requests recover a single seat', async (t) => {
  const { post, coins, player } = await harness(t);
  for (const fee of [3, 5, 10, 20, 50]) {
    assert.deepEqual(
      [-2, 0, 2].map((m) => reward(fee, m)),
      [0, fee, fee * 2],
    );
    const p = player(fee),
      ticket = random(24),
      req = { ...p, fee, ticket, op: 'start' };
    const [a, b] = await Promise.all([post('voyage', req), post('voyage', req)]);
    assert.equal(a.key, b.key);
    assert.equal(coins(p), 0);
    assert.deepEqual(await post('entry', { ...p, ticket }), { id: a.state.id, key: a.key });
    assert.equal(await post('entry', { ...player(0), ticket }), null);
    await post('create', { ...p, fee, ticket, bot: true }, 400);
    const state = await post('voyage', { ...p, id: a.state.id, key: a.key, op: 'state' });
    assert.equal(state.fee, fee);
    assert.equal(coins(p), 0);
  }
});
test('Concurrent starts cannot overdraw the same profile', async (t) => {
  const { post, coins, player } = await harness(t);
  const p = player(3);
  const results = await Promise.allSettled(
    [1, 2].map(() => post('create', { ...p, bot: true, ticket: random(24) })),
  );
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1);
  assert.equal(results.find((x) => x.status === 'rejected').reason.actual, 400);
  assert.equal(coins(p), 0);
});
test('A withdrawn invitation cannot charge either profile', async (t) => {
  const { post, coins, player } = await harness(t);
  const a = player(3),
    b = player(3);
  const {
    key,
    invite,
    state: { id },
  } = await post('create', { ...a, bot: false });
  await post('play', { id, key, action: 'withdraw' });
  await post('play', { ...b, id, invite, key: random(24), action: 'join' }, 400);
  assert.equal(coins(a), 3);
  assert.equal(coins(b), 3);
});
test('Friend invitation charges distinct profiles together, draws return each own tier, result is idempotent', async (t) => {
  const { post, coins, player } = await harness(t);
  const host = player(3),
    guest = { ...player(10), fee: 10 };
  const a = await post('create', { ...host, bot: false, ticket: random(24) });
  const id = a.state.id,
    bkey = random(24),
    join = { id, key: bkey, invite: a.invite, action: 'join' };
  await post('play', { ...join, ...host }, 400);
  await post('play', { ...join, ...player(1) }, 400);
  await post('play', { ...join, ...guest, invite: random(24) }, 400);
  assert.equal(coins(host), 3);
  assert.equal(coins(guest), 10);
  const req = { ...join, ...guest, ticket: random(24) };
  await post('play', req);
  await post('play', req);
  assert.equal(coins(host), 0);
  assert.equal(coins(guest), 0);
  const keys = [a.key, bkey];
  for (let round = 0; round < 3; round++) {
    const orders = [];
    for (const [i, key] of keys.entries()) {
      const order = { id, key, round, move: [4, 4, 4], salt: random(16) };
      orders.push(order);
      await post('play', {
        id,
        key,
        round,
        action: 'commit',
        commit: await seal(a.state, round, i, order),
      });
    }
    for (const order of orders) await post('play', { ...order, action: 'reveal' });
  }
  for (const [i, key] of keys.entries()) {
    const p = [host, guest][i],
      req = { id, key, action: 'state' };
    for (let j = 0; j < 3; j++) {
      const s = await post('play', req);
      assert.equal(s.reward.payout, p.fee);
      assert.equal(coins(p), p.fee + 5);
    }
  }
});
test('Ranked queue cancellation is free, recovery is free, surrender awards the winner once', async (t) => {
  const { post, coins, player } = await harness(t);
  const a = player(3),
    b = { ...player(50), fee: 50 };
  const q = (p, op = 'join') => post('league', { ...p, op });
  assert.equal((await q(a)).matched, false);
  await q(a, 'cancel');
  assert.equal(coins(a), 3);
  await q(a);
  const second = await q(b);
  const first = await q(a);
  assert.equal(first.id, second.id);
  assert.equal((await q(a, 'status')).resume, true);
  assert.equal(coins(b), 0);
  assert.equal(coins(a), 0);
  const req = { id: first.id, key: first.key, action: 'resign' };
  await post('play', req);
  await post('play', req);
  assert.equal(coins(a), 0);
  assert.equal(coins(b), 100);
  assert.equal((await q(a, 'status')).resume, false);
  assert.equal((await q(b, 'status')).mine.games, 1);
});
test('Repeated purchases equip without another debit. An unaffordable purchase leaves inventory untouched', async (t) => {
  const { post, coins, player } = await harness(t),
    p = player(25);
  const buy = (skin, status = 200) => post('deck', { ...p, op: 'skin', skin }, status);
  await buy('void', 400);
  await buy('solar');
  await buy('ice');
  await buy('solar');
  assert.equal(coins(p), 15);
  for (let j = 0; j < 2; j++) await post('deck', { ...p, op: 'flare' });
  const u = await post('deck', { ...p, op: 'wallet' });
  assert.equal(u.coins, 0);
  assert.equal(u.skin, 'solar');
  assert.equal(u.flare, true);
  assert.deepEqual(u.skins, ['ice', 'solar']);
  await post('create', { ...p, bot: true }, 400);
});

test('Coin queue isolates wagers by amount and mode. One pooled reward, no Elo change, safe retry', async (t) => {
  const { player, post, coins } = await harness(t);
  const a = { ...player(20), op: 'join', fee: 10, mode: 'coins', search: random(16) },
    b = { ...a, ...player(20), fee: 10, search: random(16) };
  const c = { ...player(20), op: 'join', mode: 'coins', fee: 5 };
  const d = { ...player(20), op: 'join', mode: 'ranked', fee: 10 };
  for (const p of [a, c, d]) {
    assert.equal((await post('league', p)).matched, false);
    assert.equal(coins(p), 20);
  }
  await post('league', { ...b, mode: 'unknown' }, 400);
  const second = await post('league', b);
  assert.equal(second.matched, true);
  assert.equal(coins(a), 10);
  assert.equal(coins(b), 10);
  assert.equal(coins(c), 20);
  assert.equal(coins(d), 20);
  const quit = { id: second.id, key: second.key, action: 'resign' };
  const lost = await post('play', quit);
  assert.equal(lost.ranking.mode, 'coins');
  assert.equal(lost.entry.pool, 20);
  assert.equal(lost.reward.net, -10);
  // First player did not receive their seat before the other resigned.
  const first = await post('league', a);
  assert.equal(first.id, second.id);
  const state = await post('play', { id: first.id, key: first.key, action: 'state' });
  assert.equal(state.reward.net, 10);
  assert.equal(state.reward.payout, 20);
  assert.equal(state.reward.change, 0);
  await post('play', quit);
  for (const p of [a, b]) {
    const { mine, board } = await post('league', { ...p, op: 'status' });
    assert.equal(mine.games, 0);
    assert.equal(mine.rating, 1000);
    assert.equal(board.length, 0);
  }
  assert.equal(coins(a), 30);
  assert.equal(coins(b), 10);
});
test('A private zecOrbit invitation fixes the amount and requires consent to the shared pot', async (t) => {
  const { player, post, coins } = await harness(t);
  const a = { ...player(20), mode: 'coins', fee: 20 },
    b = { ...player(20), mode: 'coins', fee: 20 };
  const room = await post('create', { ...a, bot: false });
  const {
    invite,
    state: { id },
  } = room;
  assert.deepEqual(await post('invite', { id, invite }), { mode: 'coins', fee: 20 });
  await post('invite', { id, invite: random(24) }, 400);
  const join = { ...b, invite, id, key: random(24), action: 'join' };
  await post('play', { ...join, mode: undefined }, 400);
  await post('play', { ...join, fee: 3 }, 400);
  await post('play', { ...join, profile: player(19).profile }, 400);
  assert.equal(coins(a), 20);
  assert.equal(coins(b), 20);
  const s = await post('play', join);
  assert.equal(s.entry.pool, 40);
  assert.equal(s.ranking.mode, 'coins');
  await post('play', join, 400);
  assert.equal(coins(a), 0);
  assert.equal(coins(b), 0);
  const won = await post('play', { id, key: room.key, action: 'resign' });
  assert.equal(won.ranking.winner, 1);
  assert.equal(coins(a), 0);
  assert.equal(coins(b), 40);
});
