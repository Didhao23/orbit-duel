import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { startMerchant } from './merchant.js';

async function settings() {
  const { stdin, stdout } = process;
  if (!stdin.isTTY || !stdout.isTTY) throw new Error('Open Start-Coach.cmd in an interactive terminal.');
  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, next) {
      if (hidden) next();
      else stdout.write(chunk, encoding, next);
    },
  });
  const reader = createInterface({ input: stdin, output, terminal: true, historySize: 0 });
  reader.on('SIGINT', () => process.exit(1));
  async function secret(prompt) {
    stdout.write(prompt);
    hidden = true;
    try {
      return (await reader.question('')).trim();
    } finally {
      hidden = false;
      stdout.write('\n');
    }
  }
  const env = { ORBIT_TESTNET: '1' };
  try {
    console.log('Orbit Duel | Zcash TESTNET only | no mainnet funds');
    console.log('1. Zingo PC / manual verification of a testnet receipt');
    console.log('2. Local zecd testnet RPC');
    const mode = (await reader.question('Choose 1 or 2: ')).trim();
    if (mode === '1') {
      const a = (await reader.question('Seller public address (utest1...): ')).trim();
      if (!/^utest1[023456789acdefghjklmnpqrstuvwxyz]{60,490}$/.test(a))
        throw new Error('Expected a testnet Unified Address (utest1...).');
      env.ORBIT_UTEST_ADDRESS = a;
    } else if (mode === '2') {
      env.ZECD_USER = (await reader.question('Local zecd username: ')).trim();
      env.ZECD_PASSWORD = await secret('Local zecd RPC password (hidden): ');
      env.ZECD_PORT = (await reader.question('Local zecd RPC port [18234]: ')).trim();
    } else throw new Error('Choose 1 or 2.');
    console.log('Each confirmed review can authorize up to $0.05 of Overpay credits.');
    console.log('Startup only checks your balance. Never enter a wallet seed or account number.');
    env.OVERPAY_TOKEN = await secret('Limited Overpay developer token (hidden, paste and press Enter): ');
    return env;
  } finally {
    reader.close();
  }
}
try {
  const env = await settings();
  console.log('Checking Overpay Core credits...');
  await startMerchant(env);
} catch (error) {
  console.error('Merchant stopped.', error.message);
  process.exitCode = 1;
}
