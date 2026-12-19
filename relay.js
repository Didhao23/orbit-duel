import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { check, isHex } from './public/engine.js';

// The server verifies independently using Node buffers, not the browser's result.
export function computeRoot(ids) {
  check(Array.isArray(ids) && ids.length > 0 && ids.length <= 16384 && ids.every((id) => isHex(id, 32)));
  check(new Set(ids).size === ids.length);
  const sha = (b) => createHash('sha256').update(b).digest();
  let layer = ids.map((x) => Buffer.from(x, 'hex').reverse());
  while (layer.length > 1) {
    const next = [];
    for (let i = 0; i < layer.length; i += 2) {
      const bytes = Buffer.concat([layer[i], layer[i + 1] ?? layer[i]]);
      next.push(sha(sha(bytes)));
    }
    layer = next;
  }
  return layer[0].reverse().toString('hex');
}
export async function getDataset(height) {
  const url = 'https://api.blockchair.com/zcash/dashboards/block/' + height;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  check(res.ok);
  const { block, transactions } = (await res.json()).data[height];
  check(block.id === height && isHex(block.hash, 32) && isHex(block.merkle_root, 32));
  check(transactions.length === block.transaction_count);
  return { height, hash: block.hash, expected: block.merkle_root, ids: transactions };
}
export function relay({ file, load = getDataset } = {}) {
  let db = { users: {}, reports: [] };
  if (file) {
    try {
      db = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
  }
  function commit(next) {
    if (file) {
      writeFileSync(file + '.tmp', JSON.stringify(next), { mode: 0o600 });
      renameSync(file + '.tmp', file);
    }
    db = next;
  }
  const issued = new WeakMap();
  let cursor = 0;
  function reports() {
    return {
      source: 'Blockchair / Zcash mainnet',
      scope: 'Explorer consistency only',
      reports: db.reports,
    };
  }
  async function run(game, seat, { profile, op, root, skin }) {
    check(isHex(profile, 24));
    const who = createHash('sha256').update(profile).digest('hex');
    const current = () => db.users[who] ?? { coins: 0, skins: ['ice'], skin: 'ice', count: 0 };
    const tasks = issued.get(game) ?? [];
    issued.set(game, tasks);
    function view() {
      const t = tasks[seat];
      return { ...current(), report: t?.report ?? null, latest: db.reports[0] ?? null };
    }
    const save = (entry, reports = db.reports) =>
      commit({ users: { ...db.users, [who]: entry }, reports });
    if (op === 'wallet') return view();
    if (op === 'skin') {
      const price = { ice: 0, solar: 10, orchid: 20, aurora: 30 };
      check(Object.hasOwn(price, skin));
      const user = current(),
        owned = user.skins.includes(skin);
      const cost = owned ? 0 : price[skin];
      check(user.coins >= cost);
      save({
        ...user,
        skin,
        skins: owned ? user.skins : [...user.skins, skin],
        coins: user.coins - cost,
      });
      return view();
    }
    check(game.source === 'api', 'Live block required');
    if (op === 'task') {
      if (!tasks[seat]) {
        // Stay a few blocks behind the tip and spread volunteers across recent heights.
        const tip = game.block.height - 8;
        let height = cursor && cursor <= tip && cursor > tip - 4096 ? cursor : tip;
        while (db.reports.some((r) => r.height === height)) height--;
        cursor = height - 1;
        const t = { who };
        tasks[seat] = t;
        t.job = (async () => {
          const h = height;
          const data = await load(h);
          check(data.height === h);
          return data;
        })().catch((e) => {
          tasks[seat] = null;
          throw e;
        });
      }
      const t = tasks[seat];
      check(t.who === who && !t.report);
      const { height, ids, hash } = await t.job;
      return { height, ids, hash };
    }
    const t = tasks[seat];
    check(op === 'submit' && t?.who === who && isHex(root, 32));
    const data = await t.job;
    if (t.report) return view();
    const actual = computeRoot(data.ids);
    check(root === actual, 'Calculation mismatch');
    const verified = actual === data.expected;
    const fresh = !db.reports.some((r) => r.height === data.height && r.hash === data.hash);
    const award = fresh && verified ? 10 : 0;
    const report = {
      height: data.height,
      hash: data.hash,
      transactions: data.ids.length,
      root: actual,
      expected: data.expected,
      verified,
      checkedAt: new Date().toISOString(),
    };
    const user = current();
    save(
      { ...user, coins: user.coins + award, count: user.count + (award ? 1 : 0) },
      fresh ? [report, ...db.reports].slice(0, 4096) : db.reports,
    );
    t.report = { ...report, award };
    return view();
  }
  const accounts = {
    get: (id) => db.users[id] ?? { coins: 0, skins: ['ice'], skin: 'ice', count: 0 },
    ids: () => Object.keys(db.users),
    update: (entries) => commit({ ...db, users: { ...db.users, ...entries } }),
  };
  return { reports, run, accounts };
}
