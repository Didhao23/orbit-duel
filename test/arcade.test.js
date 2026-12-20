import test from 'node:test';
import assert from 'node:assert/strict';
import { archive } from '../chain.js';
import { makeServer } from '../server.js';
import { relay } from '../relay.js';
import { funded } from '../support/pilot.js';
import { random } from '../public/engine.js';
import { course, progress, readRecord, record } from '../public/course.js';
import { arcade } from '../arcade.js';
import { identity } from '../league.js';

async function suite(t, n = 3) {
  const service = relay(),
    user = funded(service, n);
  const s = makeServer(async () => archive, service).listen(0, '127.0.0.1');
  await new Promise((resolve) => s.once('listening', resolve));
  t.after(() => s.close());
  const call = async (args, status = 200, endpoint = 'arcade') => {
    const r = await fetch('http://127.0.0.1:' + s.address().port + '/' + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...user, ...args }),
    });
    assert.equal(r.status, status);
    return r.json();
  };
  return { call, user, balance: () => service.accounts.get(identity(user.profile)).coins };
}

test('Both arcade courses are reproducible from the public inputs, feints differ from the final stance', async () => {
  const ring = await course(archive, 'ring'),
    race = await course(archive, 'race');
  assert.deepEqual(await course(archive, 'ring'), ring);
  assert.deepEqual(
    ring.map((s) => s.feint !== null),
    [false, false, true, false, true],
  );
  assert.ok(ring.every((s) => s.target !== s.feint));
  assert.equal(race.length, 12);
  assert.notDeepEqual(await course({ ...archive, height: archive.height + 1 }, 'race'), race);
  await assert.rejects(course(archive, 'bad'));
  await assert.rejects(course({ ...archive, hash: '' }, 'race'));
});

test('Ring finishes at three points even when a feint is taken, all five exchanges fit in the record', async () => {
  const steps = await course(archive, 'ring');
  const moves = steps.map((s, i) => (i === 0 ? (s.target + 1) % 3 : i === 2 ? s.feint : s.target));
  const score = progress('ring', steps, moves);
  assert.equal(score.hits, 3);
  assert.equal(score.misses, 2);
  assert.ok(score.done && score.won);
  const memo = record('ring', archive, moves, score);
  assert.deepEqual((await readRecord(memo)).score, score);
  await assert.rejects(readRecord(memo.slice(0, -1) + '1'));
  await assert.rejects(readRecord(memo.replace('OA1.ring', 'OA1.race')));
  await assert.rejects(readRecord(memo + '.'));
  assert.throws(() => progress('ring', steps, [...moves, 0]));
});

for (const mode of ['ring', 'race']) {
  test(mode + ' admits one ticket once, verifies profile, and pays a winning last move once', async (t) => {
    const { call, balance, user } = await suite(t);
    const start = { op: 'start', ticket: random(24), mode };
    await call({ ...start, fee: 5 }, 400);
    const [a, b] = await Promise.all([call(start), call(start)]);
    assert.deepEqual(a, b);
    assert.equal(balance(), 0);
    const seat = { id: a.state.id, key: a.key };
    assert.deepEqual(await call({ ticket: start.ticket }, 200, 'entry'), seat);
    await call({ ...start, mode: mode === 'race' ? 'ring' : 'race' }, 400);
    await call({ op: 'state', ...seat, profile: random(24) }, 400);
    await call({ op: 'state', ...seat, key: random(24) }, 400);
    await call({ op: 'move', turn: 1, move: 1, ...seat }, 400);
    await call({ op: 'move', turn: 0, move: -1, ...seat }, 400);
    const steps = await course(archive, mode);
    let result;
    for (let i = 0; i < (mode === 'ring' ? 3 : 12); i++) {
      const args = { ...seat, op: 'move', turn: i, move: steps[i].target, paid: 500, score: { done: true } };
      const [x, y] = await Promise.all([call(args), call(args)]);
      assert.deepEqual(x, y);
      result = x;
      await call({ ...args, move: (args.move + 1) % 3 }, 400);
    }
    assert.equal(balance(), 6);
    assert.equal(result.paid, 6);
    assert.ok(
      result.memo.length <= 160 && !result.memo.includes(user.profile) && !result.memo.includes(seat.key),
    );
    assert.deepEqual((await readRecord(result.memo)).score, result.score);
    assert.deepEqual(await call({ op: 'state', ...seat }), result);
    await call({ op: 'move', ...seat, turn: result.moves.length, move: 1 }, 400);
    assert.equal(balance(), 6);
  });
  test(mode + ' loses on the third miss, cannot reclaim a lost fee', async (t) => {
    const { call, balance } = await suite(t);
    const { state, key } = await call({ mode, op: 'start' });
    const steps = await course(state.block, mode);
    const seat = { key, id: state.id };
    let result;
    for (let i = 0; i < 3; i++)
      result = await call({ op: 'move', ...seat, turn: i, move: (steps[i].target + 1) % 3 });
    assert.equal(result.score.won, false);
    assert.equal(result.score.done, true);
    assert.equal(result.paid, 0);
    assert.equal(balance(), 0);
    await call({ op: 'move', ...seat, turn: 3, move: 1 }, 400);
    assert.equal((await readRecord(result.memo)).score.misses, 3);
  });
}

test('Arcade seat expires, wallet remains intact and play cannot mint additional rewards', async () => {
  const service = relay(),
    { profile } = funded(service, 10),
    id = identity(profile);
  let now = 0;
  const engine = arcade(
    service.accounts,
    async () => ({ block: archive, source: 'archive' }),
    () => now,
  );
  const { key, state } = await engine.start(id, { mode: 'race', fee: 5 });
  assert.equal(state.source, 'archive');
  now = 3600001;
  assert.throws(() => engine.run(id, { key, id: state.id, op: 'state' }), /Room unavailable/);
  assert.equal(service.accounts.get(id).coins, 5);
});
