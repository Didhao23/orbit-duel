import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { makeServer } from './server.js';
import { relay } from './relay.js';
import { amount, coaching, wallet, checkCredits } from './coach.js';
import { check, random } from './public/engine.js';
import { fetchBlock } from './chain.js';

// Testnet only. No web endpoint can authorize a payment. An operator must
// check a received shielded memo in their wallet and approve it in this terminal.
export function manualWallet(address, notify = console.log) {
  check(
    /^utest1[023456789acdefghjklmnpqrstuvwxyz]{60,490}$/.test(address),
    'Expected a testnet Unified Address (utest1…).',
  );
  const requests = new Map(),
    spent = new Set();
  return {
    manual: true,
    async issue() {
      const memo = 'OD-' + random(10);
      requests.set(memo, {});
      notify('Invoice ' + memo + ' | ' + amount + ' TAZ');
      return { address, memo, index: memo };
    },
    approve(line) {
      const [cmd, memo, txid, ...extra] = line.trim().split(/\s+/);
      const row = requests.get(memo);
      if (
        extra.length ||
        cmd !== 'approve' ||
        !row ||
        row.txid ||
        !/^[a-f0-9]{64}$/.test(txid) ||
        spent.has(txid)
      )
        return false;
      spent.add(txid);
      row.txid = txid;
      return true;
    },
    async receipt(code) {
      const row = requests.get(code);
      return row?.txid ? { txid: row.txid } : null;
    },
  };
}
export async function startMerchant(env, onReady = () => {}) {
  check(env.ORBIT_TESTNET === '1' && env.OVERPAY_TOKEN, 'Use Start-Coach.cmd or follow COACH.md');
  const provider = env.ORBIT_UTEST_ADDRESS ? manualWallet(env.ORBIT_UTEST_ADDRESS) : wallet(env);
  check(provider.manual || (env.ZECD_USER && env.ZECD_PASSWORD), 'Missing wallet settings');
  const ready = () => checkCredits(env.OVERPAY_TOKEN);
  await ready();
  onReady();
  console.log('Overpay key and minimum Core balance checked. No inference order has been created.');
  if (provider.manual) {
    console.log('Verify the exact memo, ' + amount + ' TAZ and at least 3 confirmations in your wallet.');
    console.log('Only then type: approve OD-… received_txid_in_lowercase_hex');
    createInterface({ input: process.stdin }).on('line', (line) =>
      console.log(provider.approve(line) ? 'Approved' : 'Ignored'),
    );
  }
  const paid = coaching(env, provider, undefined, ready),
    free = coaching();
  const server = makeServer(fetchBlock, relay({ file: 'merchant-ledger.local' }), (game, seat, args) =>
    game.voyage ? paid(game, seat, args) : free(game, seat, args),
  );
  server.on('error', () => {
    console.error('Could not bind port 3032. Check if the seller service is already running.');
    process.exit(1);
  });
  server.listen(3032, '127.0.0.1', () =>
    console.log('Testnet service http://127.0.0.1:3032 — keep this terminal open.'),
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await startMerchant(process.env);
  } catch (error) {
    console.error('Merchant stopped.', error.message);
    process.exitCode = 1;
  }
}
