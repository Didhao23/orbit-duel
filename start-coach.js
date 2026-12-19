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
    stdout.write(prompt + '[empty]');
    hidden = true;
    const redraw = () => {
      if (!hidden) return;
      const length = reader.line.trim().length;
      stdout.write(
        '\r' + prompt + (length ? '******** (' + length + ' characters)' : '[empty]') + '           ',
      );
    };
    stdin.on('data', redraw);
    try {
      return (await reader.question('')).trim();
    } finally {
      stdin.off('data', redraw);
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
      while (!env.ORBIT_UTEST_ADDRESS) {
        const a = await secret('Seller address (utest1...): ');
        if (/^utest1[023456789acdefghjklmnpqrstuvwxyz]{60,490}$/.test(a)) env.ORBIT_UTEST_ADDRESS = a;
        else
          console.log(
            'Expected a testnet Unified Address (utest1...). Paste with Shift+Insert or right-click.',
          );
      }
      console.log('Testnet address format accepted.');
    } else if (mode === '2') {
      env.ZECD_USER = (await reader.question('Local zecd username: ')).trim();
      env.ZECD_PASSWORD = await secret('Local zecd RPC password (hidden): ');
      env.ZECD_PORT = (await reader.question('Local zecd RPC port [18234]: ')).trim();
    } else throw new Error('Choose 1 or 2.');
    console.log('Each confirmed review can authorize up to $0.05 of Overpay credits.');
    console.log('Startup only checks your balance. Never enter a wallet seed or account number.');
    console.log('Paste using Shift+Insert or right-click. Look for stars, then press Enter.');
    while (true) {
      const token = await secret('Overpay developer key: ');
      if (!token || token.length <= 16 || /\s/.test(token) || token.startsWith('utest1')) {
        console.log(
          'No valid developer key pasted. Nothing sent. Copy the full key from Developer keys and retry.',
        );
        continue;
      }
      env.OVERPAY_TOKEN = token;
      console.log('Checking Overpay Core credits...');
      try {
        await startMerchant(env, () => reader.close());
        return;
      } catch (error) {
        console.error(error.message);
        console.log('No purchase made. Retry below or press Ctrl+C to quit.');
      }
    }
  } finally {
    reader.close();
  }
}
try {
  await settings();
} catch (error) {
  console.error('Merchant stopped.', error.message);
  process.exitCode = 1;
}
