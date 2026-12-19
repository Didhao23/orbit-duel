import { check, validBlock } from './public/engine.js';

// Captured from /zcash/dashboards/block/3692595 during Build Weekend.
export const archive = {
  height: 3692595,
  hash: '0000000000ff069b41d690326a1ee6e9f82ba7fdb07a95154b7809ae788b6352',
  equihash: '017e14eaf70a8d21e0c606b69ce95235d80e1bf6a92840d3',
};
export function parseBlock(row, height) {
  check(typeof row?.solution === 'string' && /^[a-f0-9]{2688}$/.test(row.solution), 'Bad Equihash data');
  const block = { height: row.id, hash: row.hash, equihash: row.solution.slice(0, 48) };
  check(validBlock(block) && (height === undefined || block.height === height), 'Bad block');
  return block;
}
const cache = new Map();
export async function fetchBlock(height) {
  check(height === undefined || (Number.isInteger(height) && height > 0 && height <= 0xffffffff));
  const entry = cache.get(height);
  if (entry?.until > Date.now()) return entry.task;
  const task = (async () => {
    const endpoint = height ? 'dashboards/block/' + height : 'blocks?limit=1';
    const res = await fetch('https://api.blockchair.com/zcash/' + endpoint, {
      signal: AbortSignal.timeout(5500),
      headers: { Accept: 'application/json' },
    });
    check(res.ok, 'Block provider unavailable');
    const { data } = await res.json();
    return parseBlock(height ? data?.[height]?.block : data?.[0], height);
  })();
  if (cache.size >= 64) cache.delete(cache.keys().next().value);
  cache.set(height, { task, until: Date.now() + 30000 });
  return task;
}
export async function seed(get = fetchBlock) {
  try {
    return { block: await get(), source: 'api' };
  } catch {
    return { block: archive, source: 'archive' };
  }
}
