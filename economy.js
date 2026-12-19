import { check, random } from './public/engine.js';
import { puzzles } from './sprint.js';

import { tiers as levels } from './public/items.js';
export function eligible(store, id, fee) {
  check(levels.includes(fee) && store.get(id).coins >= fee, 'Insufficient zecOrbit');
}
export function charge(store, game, ids, fees) {
  check(!game.fees && new Set(ids).size === ids.length && ids.length === fees.length);
  const updates = {};
  for (const [i, id] of ids.entries()) {
    eligible(store, id, fees[i]);
    const u = store.get(id);
    updates[id] = { ...u, coins: u.coins - fees[i] };
  }
  store.update(updates);
  game.fees = fees.slice();
}
export function reward(fee, margin) {
  return fee * (margin === 0 ? 1 : margin > 0 ? 2 : 0);
}

export function workshop(service, seed) {
  const store = service.accounts,
    tasks = new Map(),
    drills = new Map();
  return async function run(id, args) {
    const { op, index, code } = args;
    if (tasks.size > 2000) tasks.clear();
    if (drills.size > 2000) drills.clear();
    const u = store.get(id);
    if (op === 'wallet') return u;
    if (op === 'skin') return service.run({}, 0, args);
    if (op === 'flare') {
      if (!u.flare) {
        check(u.coins >= 15);
        store.update({ [id]: { ...u, coins: u.coins - 15, flare: true } });
      }
      return store.get(id);
    }
    if (op === 'drill') {
      const exercise = puzzles(random(12))[0];
      const key = random(12);
      drills.set(id, { ...exercise, key });
      const { values, rival, options } = exercise;
      return { values, rival, options, key };
    }
    if (op === 'answer') {
      const row = drills.get(id);
      check(row && code === row.key && [0, 1, 2].includes(index));
      drills.delete(id);
      const award = row.answer === index ? 3 : 0;
      if (award) store.update({ [id]: { ...u, coins: u.coins + award } });
      return { award, answer: row.answer, scores: row.scores, coins: u.coins + award };
    }
    if (op === 'task') {
      const game = await seed();
      check(game.source === 'api');
      tasks.set(id, game);
      return service.run(game, 0, args);
    }
    check(op === 'submit' && tasks.has(id));
    return service.run(tasks.get(id), 0, args);
  };
}
