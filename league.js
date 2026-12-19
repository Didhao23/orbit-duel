import { charge, eligible, reward } from './economy.js';
import { puzzles } from './sprint.js';
import { createHash } from 'node:crypto';
import { check, isHex, random } from './public/engine.js';

export const identity = (token) => {
  check(isHex(token, 24), 'Missing player profile');
  return createHash('sha256').update(token).digest('hex');
};
const tag = (id) => 'P-' + id.slice(0, 6).toUpperCase();
const DAY = 86400000;
const OFFSET = 5 * 3600000;
const dayKey = (ms) => Math.floor((ms + OFFSET) / DAY);
const windowFor = (ms, start) => Math.min(1000, 100 + 50 * Math.floor((ms - start) / 10000));

export function elo(a, b, actual) {
  return Math.round(32 * (actual - 1 / (1 + 10 ** ((b - a) / 400))));
}

// One process owns the queue, rooms, account store and result settlement.
export function league(store, build, clock = Date.now, paidEntry = false) {
  const queue = new Map(),
    active = new Map(),
    runs = new Map();
  const searches = new Map();
  const timed = (g) => g.ranked || !!g.pool;
  const day = () => dayKey(clock());
  function stats(id) {
    const u = store.get(id);
    const s = u.stats ?? {};
    const daily = s.day === day() ? (s.daily ?? {}) : {};
    return {
      id: tag(id),
      rating: s.rating ?? 1000,
      w: s.w ?? 0,
      l: s.l ?? 0,
      d: s.d ?? 0,
      games: s.games ?? 0,
      streak: s.streak ?? 0,
      best: s.best ?? 0,
      played: s.played ?? 0,
      skin: u.skin,
      coins: u.coins,
      day: day(),
      daily,
    };
  }
  function publicPilot(id) {
    const { id: name, rating, w, l, d, games, skin } = stats(id);
    return { name, rating, w, l, d, games, skin };
  }
  function missions(s) {
    const target = s.day % 3;
    return [
      { code: 'launch', count: s.daily.launch || 0, goal: 1, reward: 5 },
      { code: 'orbit', target, count: s.daily.orbit || 0, goal: 3, reward: 10 },
      { code: 'league', count: s.daily.league || 0, goal: 1, reward: 15 },
    ];
  }
  function status(id) {
    const mine = stats(id);
    const board = store
      .ids()
      .map(publicPilot)
      .filter((x) => x.games)
      .sort((a, b) => b.rating - a.rating || b.w - a.w || a.name.localeCompare(b.name));
    return {
      mine,
      board: board.slice(0, 50),
      position: board.findIndex((x) => x.name === mine.id) + 1,
      missions: missions(mine),
      reset: (day() + 1) * DAY - OFFSET,
      waiting: queue.size,
      resume: active.has(id),
      mode: active.has(id) ? (active.get(id).pool ? 'coins' : 'ranked') : null,
    };
  }
  function finish(g, forfeit = null, voided = false) {
    if (g.settled) return;
    const updates = {},
      settlements = [];
    const ids = g.pilots ?? [];
    const winner =
      forfeit !== null ? 1 - forfeit : g.score[0] === g.score[1] ? -1 : Number(g.score[0] < g.score[1]);
    const delta =
      g.ranked && !voided
        ? elo(stats(ids[0]).rating, stats(ids[1]).rating, winner === -1 ? 0.5 : winner === 0 ? 1 : 0)
        : 0;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (!id || updates[id]) continue;
      const s = stats(id),
        u = store.get(id),
        before = missions(s);
      const change = i === 0 ? delta : -delta;
      if (!voided && g.ranked) {
        s.rating += change;
        s.games++;
        if (winner < 0) s.d++;
        else if (winner === i) s.w++;
        else s.l++;
        s.streak = winner === i ? s.streak + 1 : 0;
        s.best = Math.max(s.best, s.streak);
      }
      if (!voided && forfeit === null) {
        const target = s.day % 3;
        const taken = g.rounds.filter((r) => r[i].move[target] > r[1 - i].move[target]).length;
        s.played++;
        s.daily = {
          ...s.daily,
          launch: 1,
          orbit: Math.min(3, (s.daily.orbit || 0) + taken),
          league: g.ranked ? 1 : s.daily.league || 0,
        };
      }
      const fee = g.fees?.[i] ?? 0;
      const draw = voided || winner === -1;
      const payout = g.pool
        ? draw
          ? fee
          : winner === i
            ? g.pool
            : 0
        : reward(fee, draw ? 0 : winner === i ? 1 : -1);
      const award =
        payout +
        missions(s).reduce(
          (n, m, k) => n + (m.count >= m.goal && before[k].count < m.goal ? m.reward : 0),
          0,
        );
      const { rating, w, l, d, games, streak, best, played, day, daily } = s;
      updates[id] = {
        ...u,
        coins: u.coins + award,
        stats: { rating, w, l, d, games, streak, best, played, day, daily },
      };
      settlements[i] = { change, rating, award, payout, fee, net: payout - fee, coins: u.coins + award };
    }
    if (Object.keys(updates).length) store.update(updates);
    g.settled = true;
    g.payout = settlements;
    if (timed(g)) {
      g.closed = voided ? 'cancelled' : forfeit === null ? 'complete' : 'forfeit';
      g.winner = voided ? -1 : winner;
      for (const id of ids) if (active.get(id) === g) active.delete(id);
    }
  }
  function expire(g) {
    if (!timed(g) || g.settled || g.resolving || clock() < g.deadline) return;
    // A player who has already acted should never lose because the other stopped.
    const ready = g.commits.every(Boolean) ? g.secrets : g.commits;
    const a = !!ready[0],
      b = !!ready[1];
    if (a !== b) finish(g, a ? 1 : 0);
    else finish(g, null, true);
  }
  function clean() {
    for (const [key, g] of searches) if (g.expires < Date.now()) searches.delete(key);
    for (const [id, item] of queue) if (!item.job && clock() - item.ping > 12000) queue.delete(id);
    for (const g of new Set(active.values())) expire(g);
  }
  function seat(g, idx) {
    return { matched: true, id: g.id, key: g.keys[idx] };
  }
  function openPool(g) {
    check(g.fees?.length === 2 && g.fees[0] === g.fees[1]);
    g.pool = g.fees[0] + g.fees[1];
  }
  function startClock(g) {
    g.deadline = clock() + 120000;
    for (const id of g.pilots) active.set(id, g);
  }
  // Coin duels are matched by the exact entry amount only. Ranked play uses Elo.
  async function match(id, fee, mode = 'ranked', search) {
    check(mode === 'ranked' || (mode === 'coins' && paidEntry));
    check(search === undefined || isHex(search, 16));
    const now = clock();
    const reference = search ? id + search : null;
    const existing = (reference && searches.get(reference)) || active.get(id);
    if (existing) return seat(existing, existing.pilots.indexOf(id));
    const entry = queue.get(id) ?? { start: now, fee, mode, reference };
    check(entry.mode === mode && entry.fee === fee);
    if (entry.job) return entry.job;
    if (paidEntry) eligible(store, id, fee);
    entry.ping = now;
    entry.reference = reference;
    queue.set(id, entry);
    const coins = mode === 'coins';
    const mine = stats(id).rating;
    const range = windowFor(now, entry.start);
    const other = [...queue]
      .filter(
        ([k, x]) =>
          k !== id &&
          !x.job &&
          x.mode === mode &&
          (!coins || x.fee === fee) &&
          (!paidEntry || store.get(k).coins >= x.fee),
      )
      .map(([k, x]) => ({ k, x, diff: coins ? 0 : Math.abs(stats(k).rating - mine) }))
      .filter((o) => o.diff <= Math.max(range, windowFor(now, o.x.start)))
      .sort((a, b) => a.diff - b.diff || a.x.start - b.x.start)[0];
    if (!other)
      return {
        matched: false,
        mode,
        fee,
        seconds: Math.floor((now - entry.start) / 1000),
        ...(coins ? { pool: fee * 2 } : { range, rating: mine }),
      };
    const ids = [other.k, id];
    const work = (async () => {
      const g = await build();
      check(ids.every((k) => !active.has(k)));
      if (paidEntry) charge(store, g, ids, [other.x.fee, entry.fee]);
      if (coins) openPool(g);
      g.keys[1] = random(24);
      g.pilots = ids;
      g.ranked = !coins;
      g.joined = true;
      g.invite = null;
      startClock(g);
      for (const k of ids) {
        const ticket = queue.get(k)?.reference;
        if (ticket) searches.set(ticket, g);
        queue.delete(k);
      }
      return g;
    })().catch((e) => {
      for (const k of ids) queue.delete(k);
      throw e;
    });
    other.x.job = work.then(
      (g) => seat(g, 0),
      () => ({ matched: false, retry: true }),
    );
    entry.job = work.then((g) => seat(g, 1));
    return entry.job;
  }
  function sprint(id, op, choices) {
    const now = clock();
    for (const [uid, when] of runs) if (now - when > 35000) runs.delete(uid);
    if (op === 'sprint') {
      check(!active.has(id));
      runs.set(id, now);
      return {
        scenes: puzzles(day()).map(({ values, rival, options }) => ({ values, rival, options })),
        seconds: 30,
      };
    }
    check(
      runs.has(id) &&
        Array.isArray(choices) &&
        choices.length === 3 &&
        choices.every((i) => [0, 1, 2].includes(i)),
    );
    const start = runs.get(id);
    runs.delete(id);
    const scenes = puzzles(dayKey(start));
    const count = scenes.filter((row, i) => row.answer === choices[i]).length;
    const timely = now - start <= 31000 && dayKey(start) === day();
    const p = stats(id),
      u = store.get(id);
    const prize = count >= 2 && timely && !p.daily.sprint ? 10 : 0;
    if (prize)
      store.update({
        [id]: {
          ...u,
          coins: u.coins + prize,
          stats: { ...u.stats, day: p.day, daily: { ...p.daily, sprint: 1 } },
        },
      });
    return { count, prize, timely, scenes, coins: u.coins + prize };
  }
  async function handle({ profile, op, choices, fee, mode, search }) {
    const id = identity(profile);
    clean();
    if (op === 'status') return status(id);
    if (op === 'sprint' || op === 'answers') return sprint(id, op, choices);
    if (op === 'join') return match(id, fee, mode, search);
    check(op === 'cancel');
    if (search && isHex(search, 16) && searches.has(id + search)) {
      const assigned = searches.get(id + search);
      return seat(assigned, assigned.pilots.indexOf(id));
    }
    if (active.has(id)) return seat(active.get(id), active.get(id).pilots.indexOf(id));
    if (queue.get(id)?.job) return queue.get(id).job;
    queue.delete(id);
    return { matched: false };
  }
  function decorate(g, state) {
    const s = state.seat;
    if (g.pilots?.[s])
      state.entry = { fee: g.fees?.[s] ?? g.hostFee, coins: store.get(g.pilots[s]).coins };
    if (state.entry && (g.pool || g.poolInvite)) state.entry.pool = g.pool || g.hostFee * 2;
    if (timed(g))
      state.ranking = {
        mode: g.pool ? 'coins' : 'ranked',
        players: g.pilots.map(publicPilot),
        seconds: Math.max(0, Math.ceil((g.deadline - clock()) / 1000)),
        closed: g.closed ?? null,
        winner: g.winner ?? null,
      };
    if (g.payout?.[s]) state.reward = g.payout[s];
    return state;
  }
  async function serve(g, args) {
    check(isHex(args.key, 24) && ((!timed(g) && args.action === 'join') || g.keys.includes(args.key)));
    expire(g);
    if (timed(g) && g.closed) return decorate(g, await g.handle({ key: args.key, action: 'state' }));
    if (timed(g) && args.action === 'resign') {
      finish(g, g.keys.indexOf(args.key));
      return decorate(g, await g.handle({ key: args.key, action: 'state' }));
    }
    if (timed(g)) check(args.action !== 'join');
    if (args.action === 'withdraw') {
      check(!g.bot && !g.ranked && !g.joined && args.key === g.keys[0]);
      g.invite = null;
      return { withdrawn: true };
    }
    if (paidEntry && args.action === 'join') {
      check(
        !g.bot &&
          !g.joined &&
          isHex(args.invite, 24) &&
          g.invite === args.invite &&
          args.key !== g.keys[0] &&
          g.expires > Date.now(),
      );
      check(clock() - g.hostSeen < 20000, 'Room unavailable');
      const ids = [g.pilots[0], identity(args.profile)];
      if (g.poolInvite) {
        clean();
        check(
          args.mode === 'coins' &&
            g.hostFee === args.fee &&
            ids.every((k) => !active.has(k) && !queue.has(k)),
        );
      } else check(args.mode === undefined);
      charge(store, g, ids, [g.hostFee, args.fee]);
      if (g.poolInvite) {
        g.pilots = ids;
        openPool(g);
        startClock(g);
      }
    }
    if (
      args.profile &&
      args.action === 'join' &&
      !g.joined &&
      g.invite === args.invite &&
      args.key !== g.keys[0] &&
      isHex(args.key, 24)
    ) {
      g.pilots ??= [];
      g.pilots[1] = identity(args.profile);
    }
    const startRound = g.rounds.length;
    const state = await g.handle(args);
    if (!g.bot && !g.joined && state.seat === 0) g.hostSeen = clock();
    if (g.rounds.length === 3) finish(g);
    else if (timed(g) && g.rounds.length !== startRound) g.deadline = clock() + 120000;
    return decorate(g, state);
  }
  function play(g, args) {
    const job = (g.leagueQueue ?? Promise.resolve()).then(async () => {
      expire(g);
      g.resolving = true;
      try {
        return await serve(g, args);
      } finally {
        g.resolving = false;
      }
    });
    g.leagueQueue = job.catch(() => {});
    return job;
  }
  return { handle, play, clean };
}
