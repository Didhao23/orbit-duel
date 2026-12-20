import { check, random } from './public/engine.js';
import { course, progress, record } from './public/course.js';
import { charge, eligible, reward } from './economy.js';

// Separate from multiplayer rooms. The browser supplies one choice, never a score or a payout.
export function arcade(store, seed, clock = Date.now) {
  const rooms = new Map();
  function state(g) {
    const score = progress(g.mode, g.steps, g.moves);
    const { id, mode, block, source, moves, paid, fee } = g;
    return {
      id,
      mode,
      block,
      source,
      moves: moves.slice(),
      score,
      fee,
      paid,
      coins: store.get(g.owner).coins,
      memo: score.done ? record(mode, block, moves, score) : null,
    };
  }
  async function start(owner, { mode, fee }) {
    check(mode === 'ring' || mode === 'race');
    eligible(store, owner, fee);
    const { block, source } = await seed(),
      steps = await course(block, mode);
    for (const [k, r] of rooms) if (r.expires <= clock()) rooms.delete(k);
    check(rooms.size < 500);
    const g = {
      owner,
      mode,
      fee,
      block,
      source,
      steps,
      moves: [],
      id: random(12),
      key: random(24),
      paid: 0,
      expires: clock() + 3600000,
    };
    charge(store, g, [owner], [fee]);
    rooms.set(g.id, g);
    return { key: g.key, state: state(g) };
  }
  function run(owner, { id, key, op, turn, move }) {
    const g = rooms.get(id);
    check(g && g.key === key && g.owner === owner && g.expires > clock(), 'Room unavailable');
    if (op === 'state') return state(g);
    check(op === 'move' && Number.isInteger(turn) && turn >= 0 && [0, 1, 2].includes(move));
    if (turn < g.moves.length) {
      check(move === g.moves[turn]);
      return state(g);
    }
    check(turn === g.moves.length);
    const moves = [...g.moves, move];
    const score = progress(g.mode, g.steps, moves);
    if (score.done) {
      const payout = reward(g.fee, score.won ? 1 : -1);
      const u = store.get(owner);
      if (payout) store.update({ [owner]: { ...u, coins: u.coins + payout } });
      g.paid = payout;
    }
    g.moves = moves;
    return state(g);
  }
  return { start, run };
}
