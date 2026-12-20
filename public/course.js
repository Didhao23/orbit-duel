import { check, validBlock } from './engine.js';

// The same block produces the same sequence on the server, in the game and in verify.js.
export async function course(block, mode) {
  check(validBlock(block) && ['ring', 'race'].includes(mode));
  const bytes = new TextEncoder().encode(
    ['orbit/arcade/1', mode, block.height, block.hash, block.equihash].join('/'),
  );
  const data = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const steps = [];
  for (let i = 0; i < (mode === 'ring' ? 5 : 12); i++) {
    let target = data[i] % 3;
    if (
      i > 0 &&
      target === steps[i - 1].target &&
      (mode === 'ring' || (i > 1 && target === steps[i - 2].target))
    )
      target = (target + 1 + (data[12 + i] % 2)) % 3;
    steps.push({
      target,
      feint: mode === 'ring' && (i === 2 || i === 4) ? (target + 1 + (data[i + 12] % 2)) % 3 : null,
    });
  }
  return steps;
}

export function progress(mode, steps, moves) {
  check(Array.isArray(moves) && moves.length <= steps.length);
  let hits = 0,
    misses = 0,
    combo = 0,
    best = 0,
    done = false;
  const rows = moves.map((move, i) => {
    check(!done && [0, 1, 2].includes(move));
    const ok = move === steps[i].target;
    if (ok) {
      hits++;
      combo++;
    } else {
      misses++;
      combo = 0;
    }
    best = Math.max(best, combo);
    done = misses === 3 || (mode === 'ring' ? hits === 3 : i + 1 === steps.length);
    return { turn: i + 1, target: steps[i].target, move, ok };
  });
  return { hits, misses, combo, best, done, won: done && misses < 3, rows };
}

// A public, unsigned challenge record. A receipt never contains a profile or room key.
export function record(mode, block, moves, score) {
  check(score.done);
  return [
    'OA1',
    mode,
    block.height,
    block.hash,
    block.equihash,
    moves.join(''),
    score.hits,
    score.misses,
  ].join('.');
}

export async function readRecord(text) {
  check(typeof text === 'string' && text.length <= 160);
  const [header, mode, height, hash, equihash, actions] = text.split('.');
  const block = { height: Number(height), hash, equihash };
  check(header === 'OA1' && /^[012]{3,12}$/.test(actions));
  const moves = Array.from(actions, Number);
  const steps = await course(block, mode);
  const score = progress(mode, steps, moves);
  check(text === record(mode, block, moves, score), 'Score or encoding mismatch');
  return { block, mode, score, steps };
}
