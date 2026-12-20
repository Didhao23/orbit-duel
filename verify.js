import { readFileSync } from 'node:fs';
import { audit, decode, sameBlock } from './public/engine.js';
import { readRecord } from './public/course.js';
import { fetchBlock } from './chain.js';

try {
  const arg = process.argv[2];
  const text = /^(OD1|OA1)\./.test(arg) ? arg : readFileSync(arg || 0, 'utf8').trim();
  const game = text.startsWith('OA1.') ? await readRecord(text) : await decode(text);
  if (game.mode) {
    console.log(game.mode, '· Block', game.block.height, '·', game.score.won ? 'Victory' : 'Defeat');
    console.table(game.score.rows);
    console.log('Hits / misses', game.score.hits, game.score.misses);
  } else {
    const rows = await audit(game);
    console.log('All six commitments and the score match. Block', game.block.height);
    console.table(
      rows.map(({ values, earned }, i) => ({
        round: i + 1,
        prices: values.join('/'),
        A: game.rounds[i][0].move.join('/'),
        B: game.rounds[i][1].move.join('/'),
        points: earned.join(' : '),
      })),
    );
    console.log('A vs B', game.score.join(' : '));
  }
  if (process.argv.includes('--network')) {
    if (!sameBlock(game.block, await fetchBlock(game.block.height))) throw Error('Block mismatch');
    console.log('Hash and Equihash prefix match Blockchair Zcash mainnet data.');
  } else console.log('Offline check only. Block origin and player identity were not checked.');
} catch (e) {
  console.error('Verification failed.', e.message);
  process.exitCode = 1;
}
