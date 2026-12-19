import { funded } from '../support/pilot.js';
import { relay } from '../relay.js';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { prices, points, seal, encode, decode, random, audit, validMove } from '../public/engine.js';
import { seed, parseBlock, archive } from '../chain.js';
import { Match } from '../referee.js';
import { makeServer } from '../server.js';

const local = { block: archive, source: 'archive' };
const fresh = async (bot = false) => new Match(local, bot).init();
const join = async (game) => game.handle({ action: 'join', key: random(24), invite: game.invite });
async function order(game, seat, move) {
  const p = { key: game.keys[seat], round: game.rounds.length, move, salt: random(16) };
  p.commit = await seal(game, p.round, seat, p);
  return p;
}
const commit = (g, p) => g.handle({ action: 'commit', key: p.key, round: p.round, commit: p.commit });
const reveal = (g, p) => g.handle({ action: 'reveal', ...p });

test('recorded demo replay independently reconstructs the advertised score', async () => {
  const text = (await readFile(new URL('../example.txt', import.meta.url), 'utf8')).trim();
  const match = await decode(text);
  assert.equal(match.block.height, 3692623);
  assert.deepEqual(match.score, [13, 14]);
  assert.equal(await encode(match), text);
});

test('only integral twelve-energy fleets are valid', () => {
  for (const m of [
    [12, 0, 0],
    [4, 4, 4],
    [1, 10, 1],
  ])
    assert.ok(validMove(m));
  for (const m of [
    [-1, 1, 12],
    [13, 0, 0],
    [0.1, 0.9, 11],
    [0, 0, 11],
    [12, 0],
    [0, 0, 12, 0],
    ['1', 1, 10],
    null,
  ])
    assert.ok(!validMove(m));
});
test('fixed block layout, ties and scoring', async () => {
  for (let r = 0; r < 3; r++) {
    const values = await prices(archive, r);
    assert.deepEqual(
      values,
      [
        [3, 2, 4],
        [4, 3, 2],
        [2, 4, 3],
      ][r],
    );
    assert.deepEqual(values, await prices({ ...archive }, r));
    assert.deepEqual(values.sort(), [2, 3, 4]);
  }
  assert.deepEqual(points([2, 3, 4], [5, 3, 4], [3, 5, 4]), [2, 3]);
  assert.deepEqual(points([2, 3, 4], [4, 4, 4], [4, 4, 4]), [0, 0]);
});
test('block parser checks solution, hash and requested height, failure uses explicit archive', async () => {
  const row = { id: archive.height, hash: archive.hash, solution: archive.equihash.padEnd(2688, '0') };
  assert.deepEqual(parseBlock(row), archive);
  assert.throws(() => parseBlock({ ...row, solution: 'bad' }));
  assert.throws(() => parseBlock({ ...row, hash: 'bad' }));
  assert.throws(() => parseBlock(row, 1));
  assert.deepEqual(
    await seed(async () => {
      throw Error('offline');
    }),
    local,
  );
  assert.equal((await seed(async () => archive)).source, 'api');
});
test('guest invitation is single use and cannot read orders', async () => {
  const g = await fresh(),
    invite = g.invite;
  await assert.rejects(g.handle({ action: 'state', key: invite }));
  const state = await join(g);
  assert.equal(state.seat, 1);
  await assert.rejects(g.handle({ action: 'join', key: random(24), invite }));
  assert.equal(JSON.stringify(state).includes(g.keys[0]), false);
  g.expires = 0;
  await assert.rejects(g.handle({ action: 'state', key: g.keys[0] }));
});
test('commitment binds block, round, seat, match and salt', async () => {
  const g = await fresh(),
    p = await order(g, 0, [0, 5, 7]);
  for (const [game, r, s, obj] of [
    [g, 1, 0, p],
    [g, 0, 1, p],
    [{ ...g, id: random(16) }, 0, 0, p],
    [{ ...g, block: { ...archive, height: 33 } }, 0, 0, p],
    [g, 0, 0, { ...p, salt: random(16) }],
  ]) {
    assert.notEqual(await seal(game, r, s, obj), p.commit);
  }
});
test('early reveal, duplicate commit, changed move and stale replay are rejected', async () => {
  const g = await fresh();
  await join(g);
  const a = await order(g, 0, [0, 5, 7]),
    b = await order(g, 1, [1, 6, 5]);
  await commit(g, a);
  await assert.rejects(reveal(g, a));
  await assert.rejects(commit(g, a));
  await commit(g, b);
  await assert.rejects(reveal(g, { ...a, move: [5, 0, 7] }), /mismatch/);
  await reveal(g, a);
  const state = await g.handle({ action: 'state', key: b.key });
  assert.equal(state.rounds.length, 0);
  assert.ok(!JSON.stringify(state).includes(a.salt));
  await reveal(g, b);
  await assert.rejects(commit(g, a));
  assert.deepEqual(g.rounds[0][0].move, a.move);
});
test('both seats can submit in parallel, all data fits one 500-byte memo, tampering fails', async () => {
  const g = await fresh();
  await join(g);
  await assert.rejects(encode(g));
  for (let r = 0; r < 3; r++) {
    const p = [await order(g, 0, [0, 12, 0]), await order(g, 1, [12, 0, 0])];
    await Promise.all(p.map((o) => commit(g, o)));
    await Promise.all(p.map((o) => reveal(g, o)));
  }
  const text = await encode(g);
  assert.equal(Buffer.byteLength(text), 500);
  const copy = await decode(text);
  assert.deepEqual(copy.rounds, g.rounds);
  assert.deepEqual(copy.score, g.score);
  for (const i of [0, 10, 89, 106, 160, 499]) {
    await assert.rejects(decode(text.slice(0, i) + (text[i] === 'A' ? 'B' : 'A') + text.slice(i + 1)));
  }
  copy.rounds[1][0].move = [1, 11, 0];
  await assert.rejects(audit(copy));
});
test('bot seals first and does not expose its move to the client', async () => {
  const g = await fresh(true);
  const msg = await g.handle({ action: 'state', key: g.keys[0] });
  assert.ok(msg.commits[1]);
  assert.ok(!JSON.stringify(msg).includes(g.secrets[1].salt));
  const p = await order(g, 0, [4, 4, 4]);
  await commit(g, p);
  await audit(await reveal(g, p));
});
test('HTTP server serves game, denies private files and foreign origins, and permits offline play', async (t) => {
  const service = relay(),
    entry = funded(service);
  const server = makeServer(async () => {
    throw Error('no network');
  }, service).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  assert.equal((await fetch(base)).status, 200);
  for (const path of ['/server.js', '/chain.js', '/.git/config', '/package.json'])
    assert.ok(!(await fetch(base + path)).ok);
  const headers = { 'content-type': 'application/json' };
  const options = { method: 'POST', headers, body: JSON.stringify({ bot: true, ...entry }) };
  const { state } = await (await fetch(base + '/create', options)).json();
  assert.equal(state.source, 'archive');
  assert.equal(
    (
      await fetch(base + '/create', {
        ...options,
        headers: { ...headers, origin: 'https://example.org' },
      })
    ).status,
    400,
  );
});
