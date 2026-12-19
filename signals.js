import { check } from './public/engine.js';
import { identity } from './league.js';

export function signals(game, seat, args, store, now = Date.now()) {
  const id = game.pilots?.[seat];
  check(id && id === identity(args.profile));
  game.emotes ??= [null, null];
  const other = 1 - seat;
  const user = store.get(id);
  const unlocked = () => [0, 1, 2, ...(store.get(id).flare ? [3] : []), ...(user.premium ? [4, 5] : [])];
  if (args.op === 'unlock') {
    if (!user.flare) {
      check(user.coins >= 15);
      store.update({ [id]: { ...user, flare: true, coins: user.coins - 15 } });
    }
  } else if (args.op === 'send') {
    check(unlocked().includes(args.code));
    check(!game.emotes[seat] || now - game.emotes[seat].at >= 3500);
    game.emotes[seat] = { code: args.code, at: now };
    if (game.bot) game.emotes[other] = { code: [2, 0, 1, 3, 0, 2][args.code], at: now + 1100 };
  } else check(args.op === 'read');
  const e = game.emotes[other];
  return {
    unlocked: unlocked(),
    coins: store.get(id).coins,
    signal: e && e.at <= now && now - e.at < 4200 ? e : null,
  };
}
