import { reward } from './economy.js';
import { randomInt, createHash } from 'node:crypto';
import { check, random } from './public/engine.js';
import { events, planets, count, resolve, sum, plot } from './public/sectors.js';
import { identity } from './league.js';

export function route(block) {
  const bytes = createHash('sha256')
    .update('expedition/v1/' + block.hash + '/' + block.equihash)
    .digest();
  const schedule = [
    [0, 3, 4, 2],
    [7, 1, 9, 5],
    [2, 6, 8, 10],
    [4, 3, 11, 0],
    [10, 7, 2, 9],
    [5, 3, 4, 8],
    [11, 6, 1, 3],
  ];
  return schedule.map((worlds, r) => {
    const ids = [...worlds];
    for (let i = 3; i > 0; i--) {
      const j = bytes[4 * r + i] % (i + 1);
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    if (ids[0] === 8) [ids[0], ids[1]] = [ids[1], ids[0]];
    const double = r === 2 ? bytes[30] % 4 : -1;
    const values = ids.map((_, i) => (2 + ((i + bytes[4 * r]) % 4)) * (r === 6 || i === double ? 2 : 1));
    return { r, ids, values, double, energy: events[r][4] };
  });
}
function enemy(map, budget, style) {
  // The rival plans before seeing the player's move, and has no access to the client draft.
  const weight = map.ids.map((id, i) =>
    Math.max(1, map.values[i] + (i === style ? 3 : 0) + ([4, 5].includes(id) ? 2 : 0) - randomInt(3)),
  );
  const move = [0, 0, 0, 0];
  for (let n = 0; n < budget; n++) {
    const priorities = weight.map((w, i) => {
      const id = map.ids[i],
        v = move[i];
      if (([2, 7].includes(id) && v >= 4) || (id === 3 && v >= 2)) return 0;
      return (
        w / (v + 1) +
        (id === 9 && v > 0 && v < 4 ? 2 : 0) +
        (id === 6 && v % 2 === 0 ? 1 : 0) +
        randomInt(11) / 10
      );
    });
    move[priorities.indexOf(Math.max(...priorities))]++;
  }
  return move;
}
function prepare(g) {
  const map = g.route[g.log.length];
  const budget = g.boost.map((v) => map.energy + v);
  const rival = enemy(map, budget[1], g.style);
  const exposed = map.r === 1 ? 0 : map.r === 5 ? 2 : 1;
  const start = randomInt(4);
  const hints = rival.map((x, i) => {
    if ((i + 4 - start) % 4 < exposed) return [x, x];
    const low = Math.max(0, x - randomInt(4));
    return [low, Math.min(low + 3, budget[1])];
  });
  const salt = random(16);
  const commit = createHash('sha256')
    .update(JSON.stringify([g.id, map.r, rival, salt]))
    .digest('hex');
  g.current = { map, budget, rival, hints, salt, commit, probe: null };
}
export function expedition(seed, profile) {
  const g = {
    ...seed,
    id: random(16),
    keys: [random(24)],
    pilots: [identity(profile)],
    voyage: true,
    bot: true,
    expires: Date.now() + 3600000,
    route: route(seed.block),
    log: [],
    score: [0, 0],
    boost: [0, 0],
    style: randomInt(4),
  };
  g.brief = g.route.map(({ r, ids, values, energy }) => ({
    event: events[r][2],
    energy,
    planets: ids.map((id, i) => [planets[id][0], planets[id][2], values[i]]),
  }));
  prepare(g);
  return g;
}
export function pilotPlan(text) {
  const codes = String(text).match(/[1-4]/g);
  if (!codes || codes.length !== count) return null;
  return codes.map((n) => Number(n) - 1);
}
export function view(g) {
  const c = g.current;
  return {
    id: g.id,
    source: g.source,
    block: g.block,
    score: g.score,
    boost: g.boost,
    style: g.style,
    route: g.route,
    expires: g.expires,
    pass: !!g.pass,
    plan: g.plan ?? null,
    award: g.award,
    fee: g.fees?.[0],
    payout: g.payout,
    current: c
      ? { map: c.map, budget: c.budget, hints: c.hints, commit: c.commit, probe: c.probe }
      : null,
    log: g.log.map(({ map, mine, rival, hints, salt, commit, scores, outcomes, boost }) => ({
      map,
      mine,
      hints,
      scores,
      outcomes,
      boost,
      commit,
      rival: rival.map((v, i) => (g.pass || hints[i][0] === hints[i][1] ? v : null)),
      ...(g.pass ? { salt } : {}),
    })),
  };
}
export function passReward(g, store) {
  if (g.pass) return;
  const id = g.pilots[0],
    user = store.get(id);
  store.update({ [id]: { ...user, premium: true } });
  g.pass = true;
}
function settle(g, store) {
  const id = g.pilots[0],
    user = store.get(id);
  const day = Math.floor((Date.now() + 18000000) / 86400000);
  const won = g.score[0] > g.score[1];
  const progress = user.tour?.day === day ? user.tour : { day };
  g.payout = reward(g.fees?.[0] ?? 0, g.score[0] - g.score[1]);
  const award = g.payout + (progress.finish ? 0 : 5) + (won && !progress.victory ? 10 : 0);
  store.update({
    [id]: {
      ...user,
      coins: user.coins + award,
      tour: { day, finish: true, victory: progress.victory || won },
    },
  });
  g.award = award;
}
export function fly(g, { op, round, move, index }, store) {
  if (op === 'state') return view(g);
  const c = g.current;
  check(c && round === c.map.r);
  if (op === 'probe') {
    check(
      g.pass &&
        c.probe === null &&
        Number.isInteger(index) &&
        index >= 0 &&
        index < 4 &&
        c.hints[index][0] !== c.hints[index][1],
    );
    c.probe = index;
    c.hints[index] = [c.rival[index], c.rival[index]];
    return view(g);
  }
  check(op === 'fly' || op === 'auto');
  if (op === 'auto') {
    check(g.pass && g.plan);
    move = plot(c.map, c.hints, c.budget[0], g.plan[round]);
  }
  check(
    Array.isArray(move) &&
      move.length === 4 &&
      move.every((n) => Number.isInteger(n) && n >= 0) &&
      sum(move) === c.budget[0],
  );
  const result = resolve(c.map, move, c.rival);
  g.log.push({ ...c, mine: move, ...result });
  g.boost = result.boost;
  g.score = g.score.map((n, i) => n + result.scores[i]);
  if (g.log.length === count) {
    g.current = null;
    settle(g, store);
  } else prepare(g);
  return view(g);
}
