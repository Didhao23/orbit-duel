import { randomInt } from 'node:crypto';
import { random, check, isHex, prices, seal, points, ENERGY } from './public/engine.js';

// The bot chooses before receiving the player's digest. It sometimes sacrifices a planet.
function botMove(values) {
  const move = [0, 0, 0];
  const skip = randomInt(3) ? randomInt(3) : -1;
  const pool = values.flatMap((v, i) => Array(i === skip ? 0 : v).fill(i));
  for (let n = 0; n < ENERGY; n++) move[pool[randomInt(pool.length)]]++;
  return { move, salt: random(16) };
}

export class Match {
  constructor(seed, bot) {
    Object.assign(this, seed);
    this.id = random(16);
    this.keys = [random(24), null];
    this.invite = bot ? null : random(24);
    this.bot = bot;
    this.joined = bot;
    this.score = [0, 0];
    this.rounds = [];
    this.queue = Promise.resolve();
    this.expires = Date.now() + 3600000;
  }
  async prepare() {
    this.commits = [null, null];
    this.secrets = [null, null];
    this.values = await prices(this.block, this.rounds.length);
    if (this.bot) {
      this.secrets[1] = botMove(this.values);
      this.commits[1] = await seal(this, this.rounds.length, 1, this.secrets[1]);
    }
  }
  async init() {
    await this.prepare();
    return this;
  }
  // Serialize writes across async hashing. A rejected request must not break subsequent requests.
  handle(req) {
    const next = this.queue.then(() => this.update(req));
    this.queue = next.catch(() => {});
    return next;
  }
  async update({ key, action, round, commit, move, salt, invite }) {
    if (action === 'join') {
      check(
        !this.bot &&
          !this.joined &&
          isHex(key, 24) &&
          key !== this.keys[0] &&
          isHex(invite, 24) &&
          invite === this.invite,
        'Room unavailable',
      );
      this.keys[1] = key;
      this.invite = null;
      action = 'state';
    }
    const s = this.keys.indexOf(key);
    check(isHex(key, 24) && s >= 0 && Date.now() < this.expires, 'Room unavailable');
    if (s === 1) this.joined = true;
    if (action !== 'state') {
      check(round === this.rounds.length && round < 3, 'Round closed');
      if (action === 'commit') {
        check(isHex(commit, 32) && !this.commits[s], 'Invalid or duplicate seal');
        this.commits[s] = commit;
      } else {
        check(
          action === 'reveal' && this.commits.every(Boolean) && !this.secrets[s],
          'Reveal unavailable',
        );
        check((await seal(this, round, s, { move, salt })) === this.commits[s], 'Commitment mismatch');
        this.secrets[s] = { move, salt };
        if (this.secrets.every(Boolean)) {
          const earned = points(this.values, this.secrets[0].move, this.secrets[1].move);
          this.score = this.score.map((n, i) => n + earned[i]);
          this.rounds.push(this.secrets.map((p, i) => ({ ...p, commit: this.commits[i] })));
          if (round < 2) await this.prepare();
          else {
            this.commits = [null, null];
            this.secrets = [null, null];
          }
        }
      }
    }
    // Explicit allowlist. No private orders are included until both reveals pass.
    return structuredClone({
      id: this.id,
      block: this.block,
      source: this.source,
      bot: this.bot,
      joined: this.joined,
      seat: s,
      score: this.score,
      rounds: this.rounds,
      commits: this.commits,
      revealed: !!this.secrets[s],
    });
  }
}
