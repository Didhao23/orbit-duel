import { randomUUID } from 'node:crypto';
import { audit, check, points } from './public/engine.js';

// Search all 91 legal fleets. Maximize margin, then minimize the energy moved.
export async function review(game, seat) {
  check(game.rounds.length === 3 && [0, 1].includes(seat));
  const rows = await audit(game);
  return rows.map(({ values, earned }, i) => {
    const mine = game.rounds[i][seat].move,
      rival = game.rounds[i][1 - seat].move;
    const actual = [earned[seat], earned[1 - seat]];
    let best = { fleet: mine, score: actual, gain: 0, moved: 0 };
    for (let a = 0; a <= 12; a++)
      for (let b = 0; b <= 12 - a; b++) {
        const fleet = [a, b, 12 - a - b];
        const score = points(values, fleet, rival);
        const gain = score[0] - score[1] - (actual[0] - actual[1]);
        const moved = fleet.reduce((n, x, j) => n + Math.abs(x - mine[j]), 0) / 2;
        if (gain > best.gain || (gain === best.gain && moved < best.moved))
          best = { fleet, score, gain, moved };
      }
    return { round: i + 1, values, mine, rival, actual, best };
  });
}

export const PRICE = 50000; // Testnet zatoshis
export const amount = (PRICE / 1e8).toFixed(8);
export function paid(entries, index) {
  return entries.find((tx) => {
    const value = String(tx.amount);
    if (!/^\d{1,8}(\.\d{1,8})?$/.test(value)) return false;
    const [whole, frac = ''] = value.split('.');
    return (
      tx.category === 'receive' &&
      String(tx.diversifier_index) === index &&
      ['orchard', 'sapling', 'ironwood'].includes(tx.pool) &&
      Number.isInteger(tx.confirmations) &&
      tx.confirmations >= 3 &&
      /^[a-f0-9]{64}$/.test(tx.txid) &&
      Number(whole) * 1e8 + Number(frac.padEnd(8, '0')) >= PRICE
    );
  });
}

export function wallet(env, transport = fetch) {
  const port = Number(env.ZECD_PORT || 18234);
  check(Number.isInteger(port) && port > 0 && port <= 65535);
  async function rpc(method, params = []) {
    const auth = Buffer.from(env.ZECD_USER + ':' + env.ZECD_PASSWORD).toString('base64');
    const res = await transport('http://127.0.0.1:' + port + '/', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
      headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '1.0', id: 'orbit', method, params }),
    });
    check(res.ok);
    // Diversifier indices can exceed the JS safe integer range.
    const msg = JSON.parse(await res.text(), (key, value, ctx) => {
      if (key === 'diversifier_index' && typeof value === 'number')
        return ctx?.source ?? (Number.isSafeInteger(value) ? String(value) : null);
      return value;
    });
    check(!msg.error && msg.result != null);
    return msg.result;
  }
  async function ready() {
    const info = await rpc('getblockchaininfo');
    check(info.chain === 'test' && info.initialblockdownload === false, 'Testnet only');
  }
  return {
    async issue() {
      await ready();
      const x = await rpc('z_getaddressforaccount', [0]);
      check(/^utest1[a-z0-9]{40,500}$/.test(x.address) && /^\d{1,27}$/.test(x.diversifier_index));
      return { address: x.address, index: String(x.diversifier_index) };
    },
    async receipt(index) {
      await ready();
      const data = await rpc('listsinceblock', []);
      return paid(data.transactions, index);
    },
  };
}

export const LISTING = '7d695e95-6c9c-5a26-a685-57fec7f8bfad';
export const MODEL = 'openai/gpt-5-mini';
export const MAX_CENTS = 5;

// Read-only check before the merchant accepts a test payment. Never return balances to players.
export async function checkCredits(token, transport = fetch) {
  check(typeof token === 'string' && token.trim().length > 0, 'Enter an Overpay developer key.');
  const result = await transport('https://overpay.com/api/v1/merchant_credits', {
    headers: { Authorization: 'Bearer ' + token },
    redirect: 'error',
    signal: AbortSignal.timeout(7500),
  });
  check(result.ok, result.status === 401 ? 'Overpay rejected this key.' : 'Overpay credit check failed.');
  const { data } = await result.json();
  check(
    Array.isArray(data) &&
      data.some(
        (c) => c.core === true && Number.isSafeInteger(c.balance_cents) && c.balance_cents >= MAX_CENTS,
      ),
    'At least $0.05 in Core credits is required.',
  );
  return true;
}

export function inference(token, transport = fetch) {
  return async function run(order) {
    const prompt = order.voyage
      ? 'Plan an automatic seven-round space strategy game. Pick one priority planet for each round in chronological order. Each round has four planets indexed from 1 to 4, with [name, rule, star reward]. Higher fleet wins unless noted, ties score zero. Prefer valuable worlds and energy bonuses, avoid penalties and account for the event. Your priority steers a local fleet optimizer. Return exactly seven digits 1 to 4, no spaces or explanation. ' +
        JSON.stringify(order.rows)
      : 'You coach Orbit Duel. Write in ' +
        (order.lang === 'ru' ? 'Russian' : 'English') +
        '. Give three short sentences under 85 words, plain text. Explain the largest missed opportunity, one tradeoff and one next-match habit. ' +
        'Each round splits 12 energy across Terra, Ignis, Vesper in this order. Larger allocation wins that planet’s stars, ties earn zero. ' +
        'Use only supplied calculations. Scores are [player,rival]. Gain is improvement in score margin. Alternatives assume unchanged rival moves, never promise a win. ' +
        JSON.stringify(order.rows);
    const body = {
      listing_id: LISTING,
      pay: 'merchant_credits',
      authorization_cents: MAX_CENTS,
      buyer_note: JSON.stringify({ model: MODEL, prompt, max_tokens: 900 }),
    };
    const res = await transport(
      'https://overpay.com/api/v1/orders' + (order.remote ? '/' + order.remote : ''),
      {
        method: order.remote ? 'GET' : 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          ...(!order.remote ? { 'Idempotency-Key': order.id } : {}),
        },
        ...(order.remote ? {} : { body: JSON.stringify(body) }),
      },
    );
    check(res.ok);
    const { data, payment } = await res.json();
    check(
      typeof data?.id === 'string' &&
        /^[a-zA-Z0-9_-]{1,100}$/.test(data.id) &&
        (!order.remote || data.id === order.remote),
    );
    order.remote = data.id;
    check(
      !['failed', 'partial'].includes(payment?.status) &&
        !['failed', 'cancelled', 'refunded'].includes(data.status),
    );
    if (!data.delivered_content) return null;
    const result = JSON.parse(data.delivered_content);
    check(!result.error && typeof result.description === 'string' && result.description.trim());
    const cost = result.usage?.cost;
    order.usage = {
      model: typeof result.model === 'string' ? result.model.slice(0, 100) : MODEL,
      usd: typeof cost === 'number' && Number.isFinite(cost) && cost >= 0 ? cost : null,
    };
    return result.description.slice(0, 2400);
  };
}

export function coaching(
  env = {},
  provider = wallet(env),
  ask = inference(env.OVERPAY_TOKEN),
  preflight = null,
) {
  const enabled = Boolean(
    env.ORBIT_TESTNET === '1' &&
    env.OVERPAY_TOKEN &&
    ((env.ZECD_USER && env.ZECD_PASSWORD) || provider.manual === true),
  );
  const orders = new WeakMap(),
    used = new Set();
  const pending = new WeakMap();
  async function processOrder(game, seat, op, lang) {
    const rows = game.voyage ? game.brief : await review(game, seat);
    const pair = orders.get(game) ?? [];
    orders.set(game, pair);
    let order = pair[seat];
    if (op !== 'preview') {
      check(enabled && ['invoice', 'check'].includes(op));
      if (op === 'invoice' && !order) {
        check(game.expires > Date.now() + 15 * 60000);
        if (preflight) await preflight();
        const invoice = await provider.issue();
        order = pair[seat] = { ...invoice, id: randomUUID(), lang, rows, voyage: !!game.voyage };
      }
      if (op === 'check') {
        check(order);
        if (!order.paid) {
          const tx = await provider.receipt(order.index);
          if (tx) {
            check(!used.has(tx.txid));
            used.add(tx.txid);
            order.paid = true;
          }
        }
        if (order.paid && !order.text) {
          try {
            order.text = await ask(order);
            order.retry = false;
          } catch (err) {
            if (!game.voyage) throw err;
            order.retry = true;
          }
        }
      }
    }
    const state = order?.text ? 'done' : order?.paid ? 'processing' : order ? 'waiting' : 'preview';
    return {
      rows,
      paid: !!order?.paid,
      retry: !!order?.retry,
      enabled,
      amount,
      state,
      text: order?.text || null,
      usage: order?.text ? (order.usage ?? null) : null,
      method: enabled ? (provider.manual ? 'manual' : 'zecd') : null,
      expires: game.expires,
      memo: state === 'waiting' ? order.memo : null,
      uri:
        state === 'waiting'
          ? 'zcash:' +
            order.address +
            '?amount=' +
            amount +
            (order.memo ? '&memo=' + Buffer.from(order.memo, 'utf8').toString('base64url') : '')
          : null,
    };
  }
  return async (game, seat, { op, lang }) => {
    const slots = pending.get(game) ?? [];
    pending.set(game, slots);
    if (slots[seat]) return slots[seat];
    const task = processOrder(game, seat, op, lang).finally(() => {
      slots[seat] = null;
    });
    slots[seat] = task;
    return task;
  };
}
