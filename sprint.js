import { createHash } from 'node:crypto';
import { points } from './public/engine.js';

const fleets = [];
for (let a = 0; a <= 12; a++) for (let b = 0; b <= 12 - a; b++) fleets.push([a, b, 12 - a - b]);
const maps = [
  [2, 3, 4],
  [2, 4, 3],
  [3, 2, 4],
  [3, 4, 2],
  [4, 2, 3],
  [4, 3, 2],
];

// Same three tactical puzzles for all pilots that day. No wallet or stake.
export function puzzles(day) {
  let offset = 0;
  function pick(pool) {
    const bytes = createHash('sha256')
      .update('orbit-sprint/' + day + '/' + offset++)
      .digest();
    return pool[bytes.readUInt32BE() % pool.length];
  }
  return Array.from({ length: 3 }, () => {
    const values = pick(maps),
      rival = pick(fleets.filter((m) => m.every((v) => v > 0)));
    const options = [],
      scores = [];
    for (let j = 0; j < 3; j++) {
      const eligible = fleets.filter((m) => {
        const [a, b] = points(values, m, rival);
        return !scores.includes(a - b);
      });
      const move = pick(eligible),
        [a, b] = points(values, move, rival);
      options.push(move);
      scores.push(a - b);
    }
    return { values, rival, options, scores, answer: scores.indexOf(Math.max(...scores)) };
  });
}
