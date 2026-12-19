// Shared by both browsers, the referee and the standalone verification CLI.
export const ENERGY = 12;
export const NAMES = ['Terra', 'Ignis', 'Vesper'];
export const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
export const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
export function check(ok, why = 'Invalid record') {
  if (!ok) throw Error(why);
}
export function isHex(s, bytes) {
  return typeof s === 'string' && s.length === 2 * bytes && /^[0-9a-f]+$/.test(s);
}
async function digest(s) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
}
export function validBlock(b) {
  return (
    b &&
    Number.isInteger(b.height) &&
    b.height > 0 &&
    b.height <= 0xffffffff &&
    isHex(b.hash, 32) &&
    isHex(b.equihash, 24)
  );
}
export function sameBlock(a, b) {
  return a.height === b.height && a.hash === b.hash && a.equihash === b.equihash;
}
export function validMove(m) {
  return (
    Array.isArray(m) &&
    m.length === 3 &&
    m.every((x) => Number.isInteger(x) && x >= 0 && x <= ENERGY) &&
    m[0] + m[1] + m[2] === ENERGY
  );
}
const layouts = [
  [2, 3, 4],
  [2, 4, 3],
  [3, 2, 4],
  [3, 4, 2],
  [4, 2, 3],
  [4, 3, 2],
];
export async function prices(block, round) {
  check(validBlock(block) && [0, 1, 2].includes(round));
  const { hash, equihash, height } = block;
  const slice = equihash.slice(16 * round, 16 * (round + 1));
  const h = await digest(JSON.stringify(['orbit/map/1', height, hash, round, slice]));
  return layouts[parseInt(h.slice(0, 8), 16) % 6].slice();
}
export async function seal(game, round, seat, { move, salt }) {
  const { height, hash, equihash } = game.block;
  check(validMove(move) && isHex(salt, 16), 'Invalid fleet or salt');
  return digest(
    JSON.stringify(['orbit/order/1', height, hash, equihash, game.id, round, seat, move, salt]),
  );
}
export function points(values, a, b) {
  const scores = [0, 0];
  values.forEach((v, i) => {
    if (a[i] !== b[i]) scores[Number(b[i] > a[i])] += v;
  });
  return scores;
}
export async function audit(game) {
  check(
    validBlock(game.block) && isHex(game.id, 16) && Array.isArray(game.rounds) && game.rounds.length <= 3,
  );
  const score = [0, 0],
    rows = [];
  for (const [r, round] of game.rounds.entries()) {
    check(round.length === 2);
    for (const [seat, p] of round.entries()) {
      check((await seal(game, r, seat, p)) === p.commit, 'Commitment mismatch');
    }
    const values = await prices(game.block, r);
    const earned = points(values, round[0].move, round[1].move);
    score[0] += earned[0];
    score[1] += earned[1];
    rows.push({ values, earned });
  }
  check(JSON.stringify(score) === JSON.stringify(game.score), 'Score mismatch');
  return rows;
}

// OD1 fits in a single 512-byte text memo, including all six SHA-256 commitments.
// Integers are big-endian. One byte encodes two 4-bit allocations, the third is implied.
const byte = (n) => n.toString(16).padStart(2, '0');
export async function encode(game) {
  check(game.rounds.length === 3, 'Finish all three rounds');
  await audit(game);
  const { height, hash, equihash } = game.block;
  let packed = height.toString(16).padStart(8, '0') + hash + equihash + game.id;
  for (const { move, salt, commit } of game.rounds.flat())
    packed += byte(move[0] * 16 + move[1]) + salt + commit;
  packed += game.score.map(byte).join('');
  const raw = packed
    .match(/../g)
    .map((h) => String.fromCharCode(parseInt(h, 16)))
    .join('');
  return 'OD1.' + btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
export async function decode(text) {
  check(/^OD1\.[A-Za-z0-9_-]{496}$/.test(text), 'Expected a 500-byte OD1 memo');
  const data = hex(
    Uint8Array.from(atob(text.slice(4).replaceAll('-', '+').replaceAll('_', '/')), (c) =>
      c.charCodeAt(0),
    ),
  );
  let offset = 0;
  function take(bytes) {
    const at = offset;
    offset += bytes * 2;
    return data.slice(at, offset);
  }
  const block = { height: parseInt(take(4), 16), hash: take(32), equihash: take(24) };
  const id = take(16);
  const rounds = Array.from({ length: 3 }, () =>
    Array.from({ length: 2 }, () => {
      const n = parseInt(take(1), 16),
        a = n >> 4,
        b = n & 15;
      return { move: [a, b, ENERGY - a - b], salt: take(16), commit: take(32) };
    }),
  );
  const game = { block, id, rounds, score: [parseInt(take(1), 16), parseInt(take(1), 16)] };
  await audit(game);
  return game;
}
