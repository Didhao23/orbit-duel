import test from 'node:test';
import assert from 'node:assert/strict';
import { relay } from '../relay.js';
import { archive } from '../chain.js';
import { Match } from '../referee.js';
import { seal, random } from '../public/engine.js';
import { league, identity, elo } from '../league.js';
import { puzzles } from '../sprint.js';
import { checkCredits, coaching } from '../coach.js';

function fixture() {
  let now = Date.UTC(2026, 11, 19, 9);
  const store = relay().accounts,
    players = [random(24), random(24)];
  const games = [];
  async function build() {
    const game = await new Match({ block: archive, source: 'archive' }, false).init();
    games.push(game);
    return game;
  }
  const service = league(store, build, () => now);
  const api = (seat, op = 'status', choices) => service.handle({ profile: players[seat], op, choices });
  async function pair() {
    assert.equal((await api(0, 'join')).matched, false);
    const b = await api(1, 'join'),
      a = await api(0, 'join');
    assert.equal(a.id, b.id);
    assert.notEqual(a.key, b.key);
    const game = games.at(-1);
    assert.deepEqual(game.keys, [a.key, b.key]);
    return game;
  }
  return { store, players, api, play: service.play, pair, advance: (ms) => (now += ms) };
}

async function duel(game, play) {
  for (let round = 0; round < 3; round++) {
    const actions = [
      [5, 7, 0],
      [4, 2, 6],
    ].map((move, i) => ({ move, key: game.keys[i], salt: random(16), round }));
    for (const [i, m] of actions.entries())
      await play(game, { key: m.key, round, action: 'commit', commit: await seal(game, round, i, m) });
    for (const m of actions) await play(game, { ...m, action: 'reveal' });
  }
}

test('Queue cancels or expires, rejects self-pairing and widens Elo range after 10s', async () => {
  const { api, advance, store, players } = fixture();
  const key = identity(players[1]);
  store.update({ [key]: { ...store.get(key), stats: { rating: 1150 } } });
  await api(0, 'join');
  assert.equal((await api(0, 'join')).matched, false);
  await api(0, 'cancel');
  assert.equal((await api(1)).waiting, 0);
  await api(1, 'join');
  advance(12001);
  assert.equal((await api(0)).waiting, 0);
  assert.equal((await api(0, 'join')).matched, false);
  assert.equal((await api(1, 'join')).matched, false);
  advance(10000);
  assert.equal((await api(1, 'join')).matched, true);
  assert.equal((await api(0, 'join')).matched, true);
});

test('Ranked settlement is idempotent, the board is sorted and daily awards do not repeat', async () => {
  const { api, pair, play, players } = fixture();
  const game = await pair();
  await assert.rejects(play(game, { key: random(24), action: 'resign' }));
  await duel(game, play);
  const winner = await api(0),
    loser = await api(1);
  assert.equal(winner.mine.rating, 1016);
  assert.equal(loser.mine.rating, 984);
  assert.deepEqual(
    winner.board.map((x) => x.rating),
    [1016, 984],
  );
  assert.equal(winner.position, 1);
  assert.equal(winner.mine.coins + loser.mine.coins, 50);
  assert.ok(!JSON.stringify(winner.board).includes(players[0]));
  await Promise.all(game.keys.map((key) => play(game, { action: 'state', key })));
  assert.deepEqual(await api(0), winner);
  await duel(await pair(), play);
  assert.equal((await api(0)).mine.coins, winner.mine.coins);
  assert.equal((await api(1)).mine.coins, loser.mine.coins);
  assert.equal((await api(0)).mine.streak, 2);
  assert.equal(elo(1000, 1000, 0.5), 0);
});

test('Inactivity is void for two idle pilots, single timeout and resignation cost Elo only once', async () => {
  const { api, pair, play, advance } = fixture();
  let g = await pair();
  advance(120001);
  assert.equal((await api(0)).mine.games, 0);
  assert.equal(g.closed, 'cancelled');
  g = await pair();
  await play(g, { key: g.keys[0], round: 0, action: 'commit', commit: random(32) });
  advance(120001);
  assert.equal((await api(0)).mine.w, 1);
  assert.equal((await api(1)).mine.l, 1);
  g = await pair();
  await Promise.all(g.keys.map((key) => play(g, { action: 'resign', key })));
  assert.equal((await api(0)).mine.games, 2);
  assert.equal((await api(0)).mine.l, 1);
  assert.equal((await api(1)).mine.coins, 0);
});

test('A friend can join using an invite and earn mission coins without a rating', async () => {
  const { api, play, players } = fixture();
  const g = await new Match({ block: archive, source: 'archive' }, false).init();
  g.pilots = [identity(players[0])];
  await play(g, { action: 'join', invite: g.invite, key: random(24), profile: players[1] });
  await duel(g, play);
  for (const i of [0, 1]) {
    const s = await api(i);
    assert.equal(s.mine.rating, 1000);
    assert.equal(s.board.length, 0);
    assert.ok(s.mine.coins >= 5);
  }
});

test('Sprint hides solutions, enforces a timer, awards once and rotates at midnight UTC+5', async () => {
  const { api, advance } = fixture();
  const state = await api(0),
    answers = puzzles(state.mine.day).map((x) => x.answer);
  assert.equal(state.reset, Date.UTC(2026, 11, 19, 19));
  const trial = await api(0, 'sprint');
  assert.ok(!('answer' in trial.scenes[0]));
  advance(32000);
  assert.equal((await api(0, 'answers', answers)).prize, 0);
  await api(0, 'sprint');
  assert.equal((await api(0, 'answers', answers)).prize, 10);
  await assert.rejects(api(0, 'answers', answers));
  await api(0, 'sprint');
  assert.equal((await api(0, 'answers', answers)).prize, 0);
  advance(10 * 3600000);
  assert.deepEqual((await api(0)).mine.daily, {});
  await api(0, 'sprint');
  assert.equal(
    (
      await api(
        0,
        'answers',
        puzzles(state.mine.day + 1).map((x) => x.answer),
      )
    ).prize,
    10,
  );
  assert.equal((await api(0)).mine.coins, 20);
});

test('Overpay credit check only reads balances and blocks underfunded invoices', async () => {
  const mock = (core, balance_cents) => async (url, options) => {
    assert.equal(url, 'https://overpay.com/api/v1/merchant_credits');
    assert.equal(options.method ?? 'GET', 'GET');
    assert.equal(options.headers.Authorization, 'Bearer fixture');
    return Response.json({ data: [{ core, balance_cents }] });
  };
  assert.equal(await checkCredits('fixture', mock(true, 5)), true);
  await assert.rejects(checkCredits('fixture', mock(false, 500)));
  await assert.rejects(checkCredits('fixture', mock(true, 4)));
  const { pair, play } = fixture();
  const g = await pair();
  await duel(g, play);
  let issued = 0;
  const coach = coaching(
    { ORBIT_TESTNET: '1', OVERPAY_TOKEN: 'fixture' },
    {
      manual: true,
      issue() {
        issued++;
      },
    },
    undefined,
    () => checkCredits('fixture', mock(true, 4)),
  );
  await assert.rejects(coach(g, 0, { op: 'invoice' }), /Core credits/);
  assert.equal(issued, 0);
});

test('Coin opponents can have different Elo. A voided match returns both entries and cancellation costs zero', async () => {
  const service = relay(),
    store = service.accounts;
  const profiles = [random(24), random(24)];
  let now = Date.now();
  const ratings = [1050, 1850];
  for (const [i, token] of profiles.entries()) {
    const id = identity(token);
    store.update({ [id]: { ...store.get(id), coins: 50, stats: { rating: ratings[i] } } });
  }
  const arena = league(
    store,
    () => new Match({ block: archive, source: 'archive' }, false).init(),
    () => now,
    true,
  );
  const run = (i, op) => arena.handle({ op, profile: profiles[i], mode: 'coins', fee: 50 });
  await run(0, 'join');
  await run(0, 'cancel');
  assert.equal((await run(0, 'status')).mine.coins, 50);
  assert.equal((await run(0, 'join')).matched, false);
  assert.equal((await run(1, 'join')).matched, true);
  assert.equal((await run(1, 'status')).mine.coins, 0);
  now += 120001;
  for (const i of [0, 1]) {
    const { mine, resume } = await run(i, 'status');
    assert.equal(resume, false);
    assert.equal(mine.coins, 50);
    assert.equal(mine.rating, ratings[i]);
    assert.equal(mine.games, 0);
  }
});
