// Zcash txids arrive in display order. Reverse them for the binary tree.
import { check, isHex, hex } from './engine.js';
export async function merkleRoot(ids) {
  check(Array.isArray(ids) && ids.length > 0 && ids.length <= 16384 && ids.every((x) => isHex(x, 32)));
  check(new Set(ids).size === ids.length);
  let level = ids.map((id) => Uint8Array.from(id.match(/../g), (b) => parseInt(b, 16)).reverse());
  const digest = (bytes) => crypto.subtle.digest('SHA-256', bytes);
  while (level.length > 1) {
    if (level.length % 2) level.push(level.at(-1));
    const pairs = [];
    for (let i = 0; i < level.length; i += 2) {
      const pair = new Uint8Array(64);
      pair.set(level[i]);
      pair.set(level[i + 1], 32);
      pairs.push(
        digest(pair)
          .then(digest)
          .then((h) => new Uint8Array(h)),
      );
    }
    level = await Promise.all(pairs);
  }
  return hex(level[0].reverse());
}
