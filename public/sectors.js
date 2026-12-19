// Rules shared with the UI. The referee alone knows the sealed opponent fleet.
export const planets = [
  ['Terra', 'Терра', 'Higher fleet wins', 'Больше энергии побеждает', 0, 0, '#64ffd5'],
  ['Ignis', 'Игнис', 'Win by 3+ for +2 stars', 'Перевес от 3 даёт +2 ★', 1, 0, '#ff976c'],
  ['Vesper', 'Веспер', 'Closest to 4 wins', 'Кто ближе к 4, побеждает', 2, 0, '#dfa1ff'],
  ['Thorn', 'Шип', 'Lead by 1. At 2+ lose!', 'Перевес 1 — победа, 2+ — проигрыш', 1, 320, '#ff81b9'],
  [
    'Frost',
    'Иней',
    'Miss it and lose 2 energy next turn',
    'Не захватишь — минус 2 энергии',
    0,
    35,
    '#86dfff',
  ],
  [
    'Helios',
    'Гелиос',
    'Capture for +2 energy next turn',
    'Захват даёт +2 энергии на ход',
    1,
    36,
    '#ffdc69',
  ],
  ['Mantis', 'Мантис', 'Odd bids double power', 'Нечётные ставки дают ×2 к силе', 2, 185, '#99ff80'],
  [
    'Cipher',
    'Шифр',
    'Only 1–4 counts. Higher wins',
    'Считаются только ставки от 1 до 4',
    0,
    135,
    '#d99aff',
  ],
  [
    'Echo',
    'Эхо',
    'Your left neighbour adds half its fleet',
    '+½ ставки слева с округлением вниз',
    2,
    90,
    '#ff9b8e',
  ],
  ['Vault', 'Бастион', 'Need 4+ to capture', 'Захват только от 4 ⚡', 1, 140, '#5affba'],
  ['Pulse', 'Пульс', 'Win by exactly 1 for +3 stars', 'Перевес ровно 1 даёт +3 ★', 0, 260, '#ff98ae'],
  [
    'Rift',
    'Разлом',
    'Lose or tie and lose 2 stars',
    'Проигрыш или ничья отнимают 2 ★',
    2,
    320,
    '#96b6ff',
  ],
];
export const events = [
  [
    'First contact',
    'Первый контакт',
    'Read the signal. A pink number is an exact enemy bid.',
    'Розовое число — точная ставка врага. Диапазон — помехи.',
    12,
  ],
  [
    'Blackout',
    'Затмение',
    'Low power. All enemy signals are obscured.',
    'Мало энергии. Все сигналы противника зашумлены.',
    9,
  ],
  [
    'Solar flare',
    'Вспышка',
    'Extra energy. Capture twin stars on the marked world.',
    'Избыток энергии. На отмеченной планете двойные звёзды.',
    16,
  ],
  [
    'Crossfire',
    'Перекрёстный огонь',
    'Take 3 worlds for +4 stars.',
    'За захват трёх и более планет +4 ★.',
    12,
  ],
  [
    'Thin ice',
    'Тонкий лёд',
    'Every one-point lead that wins earns +2 stars.',
    'Каждая победа с перевесом в 1 даёт ещё +2 ★.',
    10,
  ],
  [
    'Open skies',
    'Чистое небо',
    'Two exact signals. Capture Helios before the finale.',
    'Два точных сигнала. Захватите Гелиос перед финалом.',
    15,
  ],
  [
    'Supernova',
    'Сверхновая',
    'The displayed star values already include the ×2 bonus.',
    'Цены на карточках уже учитывают удвоение звёзд.',
    14,
  ],
];
export const count = events.length;
export const sum = (m) => m.reduce((a, b) => a + b, 0);
export function compare(id, a, b, leftA = 0, leftB = 0) {
  const diff = a - b;
  if (id === 3) return Math.sign(diff) * (Math.abs(diff) > 1 ? -1 : 1);
  const power = (v, l) => {
    switch (id) {
      case 2:
        return -Math.abs(v - 4);
      case 6:
        return v % 2 ? v * 2 : v;
      case 7:
        return v > 4 ? 0 : v;
      case 8:
        return v + Math.floor(l / 2);
      case 9:
        return v < 4 ? 0 : v;
      default:
        return v;
    }
  };
  return Math.sign(power(a, leftA) - power(b, leftB));
}
export function resolve(map, a, b) {
  const boost = [0, 0];
  const outcomes = map.ids.map((id, i) => {
    const d = compare(id, a[i], b[i], a[i - 1], b[i - 1]);
    const winner = d > 0 ? 0 : d < 0 ? 1 : -1,
      margin = Math.abs(a[i] - b[i]);
    let stars = 0;
    if (winner >= 0) {
      stars =
        map.values[i] +
        (id === 1 && margin >= 3 ? 2 : 0) +
        (id === 10 && margin === 1 ? 3 : 0) +
        (map.r === 4 && margin === 1 ? 2 : 0);
      if (id === 5) boost[winner] += 2;
    }
    for (const seat of [0, 1])
      if (winner !== seat) {
        if (id === 4) boost[seat] -= 2;
      }
    return { winner, stars };
  });
  return { scores: scoreDetails(map, outcomes).scores, boost, outcomes };
}

// Both the referee and the public scorecard use only the visible outcomes.
// Do not expose hidden fleet sizes to explain a star bonus or a penalty.
export function scoreDetails(map, outcomes) {
  const scores = [0, 0],
    wins = [0, 0];
  const rows = map.ids.map((id, i) => {
    const { winner, stars } = outcomes[i];
    const points = [0, 0];
    if (winner >= 0) {
      wins[winner]++;
      points[winner] = stars;
    }
    for (const seat of [0, 1]) {
      if (id === 11 && winner !== seat) points[seat] -= 2;
      scores[seat] += points[seat];
    }
    const multiplier = map.r === 6 || map.double === i ? 2 : 1;
    const value = map.values[i];
    return {
      id,
      points,
      winner,
      value,
      base: value / multiplier,
      multiplier,
      bonus: winner < 0 ? 0 : stars - value,
    };
  });
  const sweep = wins.map((w, seat) => {
    const extra = map.r === 3 && w >= 3 ? 4 : 0;
    scores[seat] += extra;
    return extra;
  });
  return { rows, sweep, scores };
}
export function scoreProgress(log, index) {
  const before = [0, 0];
  for (const turn of log.slice(0, index)) for (const seat of [0, 1]) before[seat] += turn.scores[seat];
  const round = scoreDetails(log[index].map, log[index].outcomes);
  const after = before.map((n, i) => n + round.scores[i]);
  return { ...round, before, after };
}
// Approximate a good move from the visible intervals only. The four factors are
// separable except for Echo's left neighbour and the three-capture bonus.
export function plot(map, hints, budget, focus = -1) {
  let best = -Infinity,
    pick;
  const cache = new Map();
  const worlds = map.ids.map((id, i) => (bid, left) => {
    const key = i + '/' + bid + '/' + (id === 8 ? left : 0);
    if (cache.has(key)) return cache.get(key);
    const [lo, hi] = hints[i],
      neighbor = id === 8 ? hints[i - 1] : [0, 0];
    let expected = 0,
      n = 0;
    for (let b = lo; b <= hi; b++)
      for (let adj = neighbor[0]; adj <= neighbor[1]; adj++) {
        const d = compare(id, bid, b, left, adj),
          margin = Math.abs(bid - b);
        const extra =
          (id === 1 && margin >= 3 ? 2 : 0) +
          (id === 10 && margin === 1 ? 3 : 0) +
          (map.r === 4 && margin === 1 ? 2 : 0);
        expected +=
          d * (map.values[i] + extra + ([4, 5, 11].includes(id) ? 2 : 0) + (i === focus ? 2.7 : 0)) +
          (d > 0 && map.r === 3 ? 1 : 0);
        n++;
      }
    cache.set(key, expected / n);
    return expected / n;
  });
  for (let a = 0; a <= budget; a++)
    for (let b = 0; b <= budget - a; b++)
      for (let c = 0; c <= budget - a - b; c++) {
        const d = budget - a - b - c;
        const score = worlds[0](a, 0) + worlds[1](b, a) + worlds[2](c, b) + worlds[3](d, c);
        if (score > best) {
          best = score;
          pick = [a, b, c, d];
        }
      }
  return pick;
}
