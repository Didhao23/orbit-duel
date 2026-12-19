import { random } from '../public/engine.js';
import { identity } from '../league.js';
export function funded(service, coins = 3) {
  const profile = random(24),
    id = identity(profile),
    store = service.accounts;
  store.update({ [id]: { ...store.get(id), coins } });
  return { profile, fee: 3 };
}
