import { icon, lang } from './ui.js';
import { space, worlds, portraits } from './art.js';
import { sfx, soundOn, toggle, battle, allocation, clearBattle } from './effects.js';
import { reactions } from './signals.js';
import { extras } from './extras.js';
import { planets, events, plot, sum, count, scoreProgress } from './sectors.js';
import { port } from './port.js';
import { showPass } from './pass.js';
if (/^#[a-f0-9]{32}\./.test(location.hash)) location.replace('/index.html' + location.hash);
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const ru = lang === 'ru',
  l = Number(ru),
  t = (a, b) => (ru ? b : a);
document.documentElement.lang = lang;
let g,
  access,
  busy = false,
  reveal = false,
  move = [0, 0, 0, 0],
  auto = false,
  deadline = 0,
  autoTimer,
  fast = localStorage.rush === '1',
  invoice = false;
const dialog = $('dialog');
function modal(title, html) {
  if (auto && g && !busy) stopPilot();
  $('h2').textContent = title;
  $('#content').innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function dismiss() {
  dialog.close();
}
$('#close').innerHTML = icon('close');
$('#close').onclick = dismiss;
dialog.addEventListener('close', () => {
  if (g) pace();
});
async function post(path, args) {
  const r = await fetch('/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(16000),
  });
  if (!r.ok) throw Error('Request failed');
  return r.json();
}
async function copy(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = t('Copied', 'Скопировано');
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true;
    button.after(area);
    area.select();
  }
}
const get = () => ({ g, access });
const farm = extras({
  modal,
  lang,
  get,
  post,
  copy,
  expedition: true,
  onFarm: (d) => {
    if (d.count && d.report?.verified) $('#decor').classList.add('ready');
  },
});
const profile = farm.profile;
const dock = port({ post, profile, modal });
reactions({ get, profile, lang, post });
const api = (op, more = {}) => post('voyage', { profile, op, ...access, ...more });
const price = (n) => (n > 0 ? '+' + n : String(n));
const text = (sel, txt) => ($(sel).textContent = txt);
const button = (sel, key, label) => ($(sel).innerHTML = icon(key) + '<span>' + label + '</span>');
button('#sector', 'star', t('Expedition', 'Экспедиция'));
button('#classic', 'swords', t('Duels · PvP', 'Дуэли · PvP'));
button('#rules', 'help', '');
button('#shopLink', 'gift', t('Shop', 'Магазин'));
text('#lang', t('RU', 'EN'));
$('#lang').onclick = () => {
  localStorage.lang = t('ru', 'en');
  location.reload();
};
function audio() {
  const b = $('#sound');
  b.innerHTML = icon(soundOn() ? 'sound' : 'mute');
  b.title = t('Sound', 'Звук');
  b.setAttribute('aria-pressed', String(soundOn()));
}
$('#sound').onclick = () => {
  toggle();
  audio();
};
audio();
space();
portraits();
addEventListener('resize', space);
text('#me', t('YOU', 'ВЫ'));
button('#history', 'play', t('Log', 'Журнал'));
button('#decor', 'gift', t('Hangar', 'Ангар'));
button('#newGame', 'reset', t('Restart', 'Заново'));
button('#suggest', 'bolt', t('Spread', 'Поровну'));
button('#reset', 'reset', '');
$('#reset').title = t('Clear', 'Сбросить');
$('#timeline').title = t('Star chart', 'Звёздная карта');
$('#suggest').title = t('Spread remaining energy equally', 'Распределить остаток поровну');
$('#rules').title = t('Rules', 'Правила');
$('#sector').onclick = () => $('#rules').click();
const pathName = (id) => planets[id][l];
const rule = (id) => planets[id][2 + l];
const active = () => (reveal ? g.log.at(-1) : g.current);
const done = () => !g.current;
function remember() {
  sessionStorage.voyage = JSON.stringify({ access, move, reveal, n: g.log.length, invoice });
}
function message(s) {
  text('#hint', s);
}
function controls() {
  if (!g) return;
  const left = reveal ? 0 : g.current.budget[0] - sum(move);
  all('.planet').forEach((p, i) => {
    if (reveal) return;
    p.querySelector('output').textContent = move[i];
    p.querySelector('.minus').disabled = busy || !move[i] || auto;
    p.querySelector('.plus').disabled = busy || !left || auto;
    p.querySelector('.attack').disabled = busy || !left || auto;
  });
  if (!reveal) {
    const energy = g.current.budget[0];
    text('#fuel', left + ' / ' + energy);
    $('#cells').innerHTML = Array.from(
      { length: energy },
      (_, i) => '<i class="' + (i < left ? 'lit' : '') + '"></i>',
    ).join('');
  }
  $('#reset').disabled = $('#suggest').disabled = busy || auto;
  $('#launch').disabled = busy || (!auto && !reveal && left > 0);
  $('#radar').disabled = busy || auto;
  $('#pace').disabled = busy || auto || reveal;
  $('#newGame').disabled = busy;
  if (!reveal && !auto)
    message(
      left
        ? t('Use all energy · tap a planet to add one', 'Нажми на планету, чтобы добавить энергию')
        : t('Fleet ready. Nova has already locked in.', 'Флот готов. NOVA уже зафиксировала ход.'),
    );
  remember();
}
function adjust(i, d) {
  if (!g || reveal || busy || auto || move[i] + d < 0 || sum(move) + d > g.current.budget[0]) return;
  move[i] += d;
  controls();
  allocation(all('.planet')[i], i, move[i], d);
}
function hints(pair) {
  return pair[0] === pair[1] ? String(pair[0]) : pair.join('–');
}
function cardRule(row, i, id) {
  if (!reveal) return rule(id);
  const { winner, stars } = row.outcomes[i];
  const bonus = stars - row.map.values[i];
  if (id === 11) {
    if (winner === -1) return t('Tie · both −2 ★', 'Ничья · обоим −2 ★');
    return (winner === 0 ? 'NOVA' : t('You', 'Ты')) + ' −2 ★ · ' + t('Rift penalty', 'штраф Разлома');
  }
  if (bonus > 0)
    return (
      t('Bonus', 'Бонус') + ' +' + bonus + ' ★ · ' + row.map.values[i] + ' + ' + bonus + ' = ' + stars
    );
  if (id === 6 && row.mine[i] % 2)
    return t('Your power ', 'Твоя сила ') + row.mine[i] + ' × 2 = ' + row.mine[i] * 2;
  return rule(id);
}
function card(row, i) {
  const { map } = row,
    id = map.ids[i],
    p = planets[id],
    out = row.outcomes?.[i];
  const win = out ? ['won', 'lost'][out.winner] || 'tie' : '';
  const label = out
    ? out.winner === -1
      ? t('Tie', 'Ничья')
      : (out.winner === 0 ? t('Yours', 'Ваша') : t('Rival', 'Врага')) + ' +' + out.stars
    : '';
  const exact = row.hints[i][0] === row.hints[i][1];
  const name = pathName(id);
  const probe = !reveal && g.pass && row.probe === null && !exact;
  const signal = reveal
    ? '<span class="outcome">' + label + '</span>'
    : '<button class="signal ' +
      (exact ? 'exact' : '') +
      '" ' +
      (probe ? 'data-probe="' + i + '"' : 'disabled') +
      '>' +
      icon(probe ? 'shield' : 'bot') +
      ' NOVA ' +
      hints(row.hints[i]) +
      (probe ? ' +' : '') +
      '</button>';
  return (
    '<article class="planet card ' +
    win +
    '">' +
    '<div class="vista"><button class="attack" aria-label="' +
    name +
    ' +1" ' +
    (reveal ? 'disabled' : '') +
    '><canvas class="scene" data-kind="' +
    p[4] +
    '" data-world="' +
    id +
    '"></canvas></button>' +
    '<div class="planetTitle"><b>' +
    name +
    '</b><span>★ ' +
    map.values[i] +
    (map.double === i ? ' ✦' : '') +
    '</span></div>' +
    signal +
    '</div>' +
    '<button class="trait" data-info="' +
    i +
    '">' +
    (id === 3 || id === 4 || id === 11 ? '<b>!</b> ' : '') +
    cardRule(row, i, id) +
    '</button>' +
    (reveal
      ? '<div class="pair"><b>' +
        row.mine[i] +
        '</b><small>VS</small><b>' +
        (row.rival[i] ?? '?') +
        '</b></div>'
      : '<div class="order"><button class="minus" aria-label="' +
        name +
        ' −">−</button><output>' +
        move[i] +
        '</output><button class="plus" aria-label="' +
        name +
        ' +">+</button></div>') +
    '</article>'
  );
}
function render() {
  g.bot = true;
  const row = active(),
    r = row.map.r,
    e = events[r];
  const buffs = reveal ? row.boost : g.boost;
  for (let i = 0; i < 2; i++) {
    const target = i ? '#enemybuff' : '#buff',
      v = buffs[i];
    text(
      target,
      done()
        ? t('Finished', 'Финиш')
        : v
          ? price(v) + ' ⚡ ' + (reveal ? t('next', 'далее') : t('now', 'сейчас'))
          : i
            ? t('Locked', 'Ход закрыт')
            : t('Pilot', 'Пилот'),
    );
    $(target).style.color = v < 0 ? '#ff9a9f' : v > 0 ? '#78ffce' : '';
  }
  text('#myScore', g.score[0]);
  text('#theirScore', g.score[1]);
  text('#round', t('ROUND ', 'РАУНД ') + (r + 1) + ' / ' + count);
  $('#track').innerHTML = events
    .map(
      (_, i) =>
        '<i class="' +
        (i === r && !reveal ? 'now' : i < r || (i === r && reveal) ? 'past' : '') +
        '"></i>',
    )
    .join('');
  text('#eventName', e[l]);
  text('#condition', e[l + 2]);
  $('#emblem').innerHTML = icon(['star', 'shield', 'bolt', 'swords', 'star', 'link', 'bolt'][r]);
  $('#event').dataset.event = r;
  $('#worlds').innerHTML = row.map.ids.map((id, i) => card(row, i)).join('');
  worlds();
  all('.planet').forEach((p, i) => {
    const info = planets[row.map.ids[i]];
    p.style.setProperty('--tone', info[6]);
    p.style.setProperty('--edge', info[6] + '88');
    p.style.setProperty('--h', info[5] + 'deg');
    p.querySelector('.trait').onclick = () => details(i);
    if (reveal) return;
    p.querySelector('.attack').onclick = p.querySelector('.plus').onclick = () => adjust(i, 1);
    p.querySelector('.minus').onclick = () => adjust(i, -1);
    if (p.querySelector('[data-probe]'))
      p.querySelector('[data-probe]').onclick = () => act('probe', { index: i });
  });
  $('#commands').hidden = $('#reserve').hidden = reveal;
  $('#result').hidden = !reveal;
  $('#pace').hidden = reveal;
  $('#roundStars').hidden = !reveal;
  $('#voyagePay').hidden = !done();
  if (reveal) {
    text('#roundStars', t('Star details', 'Расчёт звёзд') + ' ↗');
    $('#roundStars').onclick = () => showStars(r);
  }
  $('#launch').innerHTML = auto
    ? t('Pause', 'Пауза')
    : reveal
      ? (done() ? t('New expedition', 'Новая экспедиция') : t('Next sector', 'Следующий сектор')) +
        icon('arrow')
      : icon('lock') + t('Deploy', 'В бой');
  if (reveal) {
    const won = g.score[0] - g.score[1];
    const outcome =
      won > 0 ? t('Victory', 'Победа') : won < 0 ? t('Defeat', 'Поражение') : t('Draw', 'Ничья');
    text(
      '#result',
      done() ? outcome + ' · ' + g.score.join(' : ') : e[l] + '  ' + row.scores.map(price).join(' / '),
    );
    if (done()) {
      const before = scoreProgress(g.log, r).before;
      const total = g.award - g.fee;
      $('#voyagePay').innerHTML =
        '<b>' +
        t('Net ', 'Итого ') +
        price(total) +
        ' zecOrbit</b><span>' +
        t('Entry −', 'Взнос −') +
        g.fee +
        t(' · Payout +', ' · За матч +') +
        g.payout +
        t(' · Missions +', ' · Задания +') +
        (g.award - g.payout) +
        '</span>';
      message(
        t('Before ', 'Было ') +
          before.join(' : ') +
          t(' · Round 7  ', ' · Раунд 7  ') +
          row.scores.map(price).join(' / ') +
          ' ★',
      );
    } else
      message(
        t('Next energy', 'Энергия дальше') +
          ' · ' +
          g.current.budget.join(' / ') +
          (buffs[0] ? ' · ' + price(buffs[0]) + ' ⚡' : '') +
          (row.rival.includes(null) ? t(' · ? hidden by fog', ' · ? скрыто туманом') : ''),
      );
  } else {
    text('#energy', t('Energy', 'Энергия') + ' · ×' + g.fee);
    if (auto) message(t('AI priority · ', 'Приоритет ИИ · ') + pathName(row.map.ids[g.plan[r]]));
  }
  button('#chain', 'shield', (g.source === 'api' ? 'Zcash ' : 'Archive ') + '#' + g.block.height);
  button(
    '#radar',
    'bot',
    g.pass ? t('Pilot · active', 'Пилот · активен') : t('Recon + AI', 'Разведка + ИИ'),
  );
  farm.render(false);
  controls();
  pace();
}
function details(i) {
  const row = active(),
    id = row.map.ids[i];
  const notes = {
    6: t(
      'Odd energy doubles fleet power, not the number of stars.',
      'Нечётный вклад удваивает силу флота. Награда в звёздах остаётся указанной на карточке.',
    ),
    3: t(
      '3 beats 2. 1 beats 3. 4 beats 9. Ties give no stars. Even zero can win against an overload.',
      '3 бьёт 2. 1 бьёт 3. 4 бьёт 9. При равенстве никто не берёт звёзды. Даже 0 побеждает при перегрузе врага.',
    ),
    4: t(
      'Each pilot who fails to capture Frost loses two energy next round, including both pilots on a tie.',
      'При ничьей оба теряют 2 энергии в следующем раунде. Штраф длится один ход.',
    ),
    5: t(
      'The bonus lasts one round. It offsets Frost.',
      'Бонус действует один раунд и компенсирует Иней.',
    ),
    7: t('5 or more counts as zero.', 'Ставка от 5 считается нулём.'),
    8: t(
      'Add half your left neighbour’s bid rounded down. Fleets stay in place.',
      'К своей ставке прибавь половину своей ставки на соседней планете слева, округляя вниз. Энергия остаётся на месте.',
    ),
    11: t('Both lose two stars on a tie.', 'При ничьей оба теряют 2 звезды.'),
  };
  modal(
    pathName(id) + ' · ★ ' + row.map.values[i],
    '<p>' +
      rule(id) +
      '</p><p>' +
      (notes[id] || t('Tied power earns zero stars.', 'При равенстве силы звёзды не начисляются.')) +
      '</p>',
  );
}
function plan() {
  if (!g?.current || busy || reveal) return;
  const spare = g.current.budget[0] - sum(move);
  const order = [0, 1, 2, 3].sort((i, j) => g.current.map.values[j] - g.current.map.values[i]);
  for (let i = 0; i < spare; i++) move[order[i % 4]]++;
  sfx('shuffle');
  controls();
  message(
    t(
      'Energy distributed. Adjust your fleet before deployment.',
      'Энергия распределена. Скорректируй флот перед боем.',
    ),
  );
}
$('#suggest').onclick = plan;
$('#reset').onclick = () => {
  move = [0, 0, 0, 0];
  sfx('clear');
  controls();
};
async function act(op, more = {}) {
  if (busy || !g.current) return;
  const n = g.log.length;
  busy = true;
  controls();
  try {
    g = await api(op, { round: n, ...more });
    reveal = g.log.length > n;
    if (reveal && done()) auto = false;
    render();
    if (reveal) {
      battle({ seat: 0, rounds: g.log, score: g.score }, all('.planet'), active().outcomes, done());
      if (done()) await wallet().catch(() => {});
    } else sfx('found');
    if (auto) autoTimer = setTimeout(next, 2400);
  } catch {
    auto = false;
    modal(
      t('Connection lost', 'Потеряна связь'),
      '<p>' +
        t(
          'Reload to check your turn. Do not pay twice.',
          'Обнови вкладку, чтобы проверить ход. Не плати повторно.',
        ) +
        '</p>',
    );
  } finally {
    busy = false;
    controls();
  }
}
function next() {
  if (!reveal || busy) return;
  if (done()) return restart();
  clearBattle();
  sfx('next');
  move = [0, 0, 0, 0];
  reveal = false;
  resetClock();
  render();
  if (auto) runPilot();
}
function runPilot() {
  if (!auto || !g.plan || done()) return;
  if (reveal) return next();
  move = plot(g.current.map, g.current.hints, g.current.budget[0], g.plan[g.log.length]);
  render();
  autoTimer = setTimeout(() => {
    if (auto) act('auto');
  }, 1700);
}
function stopPilot() {
  clearTimeout(autoTimer);
  auto = false;
  resetClock();
  render();
}
$('#launch').onclick = () => {
  if (auto) return stopPilot();
  if (reveal) return next();
  sfx('lock');
  act('fly', { move });
};
function resetClock() {
  deadline = Date.now() + 20000;
}
function pace() {
  if (!g) return;
  const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  text(
    '#pace',
    fast ? t('Blitz ', 'Блиц ') + (reveal || auto ? 20 : left) + 's' : t('No timer', 'Без таймера'),
  );
  $('#pace').classList.toggle('hurry', fast && left <= 5 && !reveal);
}
$('#pace').onclick = () => {
  if (!g || reveal || busy || auto) return;
  fast = !fast;
  localStorage.rush = fast ? '1' : '0';
  resetClock();
  pace();
  sfx('next');
  message(
    fast
      ? t('20s per turn. Remaining energy is shared.', '20 с на ход. Остаток распределится поровну.')
      : t('No time limit.', 'Время не ограничено.'),
  );
};
let lastTick = Date.now();
setInterval(() => {
  const now = Date.now(),
    dt = now - lastTick;
  lastTick = now;
  if (!g || busy || auto || reveal || !fast || dialog.open || document.hidden) {
    deadline += dt;
    return;
  }
  pace();
  if (now >= deadline) {
    if (sum(move) !== g.current.budget[0]) plan();
    act('fly', { move });
  }
}, 250);

function rules() {
  if (!g) return;
  modal(
    t('Expedition', 'Экспедиция'),
    '<p>' +
      t(
        'Play seven sectors against Nova. Spend your full energy reserve on four planets. The higher bid normally takes the stars. Ties score zero unless a penalty applies. Most stars wins.',
        'Семь секторов против NOVA. Распредели всю энергию между четырьмя планетами. Обычно побеждает большая ставка. Ничья не даёт звёзд, но штрафы действуют. Побеждает тот, у кого больше звёзд.',
      ) +
      '</p><p>' +
      t(
        'Pink numbers show enemy energy or a range. Nova commits before you play and prefers column ',
        'Розовые числа показывают энергию противника или её диапазон. NOVA фиксирует ход заранее и предпочитает колонку ',
      ) +
      (g.style + 1) +
      '. ' +
      t(
        'Spread divides leftover energy. Tap a rule to inspect it.',
        'Кнопка «Поровну» делит остаток энергии. Нажми на правило для подробностей.',
      ) +
      '</p><p>' +
      t(
        'Switch to Blitz for 20 seconds per turn. The clock pauses in menus. The local planner fills an unfinished turn.',
        'Кнопка таймера включает блиц по 20 секунд на ход. В меню время останавливается. Остаток энергии распределяется поровну.',
      ) +
      '</p><p>' +
      t(
        'Free in every sector. Expedition is unranked. Open Duels to play against people.',
        'Все секторы бесплатны. Экспедиция не меняет рейтинг. В «Дуэлях» можно играть с людьми.',
      ) +
      '</p><button id="mapOpen" class="minor">' +
      t('Route', 'Маршрут') +
      '</button>',
  );
  $('#mapOpen').onclick = route;
}
$('#rules').onclick = () =>
  g
    ? rules()
    : modal(
        t('How to play', 'Как играть'),
        '<p>' +
          t(
            'Spend zecOrbit to enter a seven-round campaign. Start with free activities below. Tap a world to add energy, then deploy.',
            'Заработай zecOrbit в бесплатных активностях и выбери вход в экспедицию на семь раундов. Распределяй энергию, нажимая на планеты. Правила указаны на каждой карточке.',
          ) +
          '</p>',
      );
function route() {
  if (!g) return;
  modal(
    t('Star chart', 'Звёздная карта'),
    g.route
      .map(
        (m, i) =>
          '<div class="logrow ' +
          (active().map.r === i ? 'here' : '') +
          '"><b>' +
          (i + 1) +
          ' · ' +
          events[i][l] +
          ' · ' +
          m.energy +
          ' ⚡</b><p>' +
          events[i][l + 2] +
          '</p>' +
          m.ids.map((id, j) => pathName(id) + ' ' + m.values[j] + '★').join(' · ') +
          '</div>',
      )
      .join(''),
  );
}
$('#timeline').onclick = route;
function showStars(index) {
  const { rows, sweep, scores, before, after } = scoreProgress(g.log, index);
  const line = (name, values, delta = true) =>
    '<tr><th>' +
    name +
    '</th>' +
    values.map((v) => '<td>' + (delta ? price(v) : v) + '</td>').join('') +
    '</tr>';
  let html =
    '<table class="starReceipt"><thead><tr><th>' +
    events[index][l] +
    '</th><th>' +
    t('You', 'Ты') +
    '</th><th>NOVA</th></tr></thead><tbody>';
  html += line(t('Before', 'До раунда'), before, false);
  for (const x of rows) {
    const detail = [x.multiplier > 1 ? x.base + ' × 2 = ' + x.value + ' ★' : x.value + ' ★'];
    if (x.bonus) detail.push('+' + x.bonus + ' ' + t('bonus', 'бонус'));
    if (x.id === 11) detail.push(t('−2 if missed', '−2 за потерю'));
    html += line(pathName(x.id) + '<small>' + detail.join(' · ') + '</small>', x.points);
  }
  if (sweep.some(Boolean)) html += line(t('3 captures', 'Захват 3 планет'), sweep);
  html +=
    line(t('This round', 'За раунд'), scores) +
    line(t('After', 'После раунда'), after, false) +
    '</tbody></table>';
  const valid =
    scores.every((v, i) => v === g.log[index].scores[i]) &&
    (index !== g.log.length - 1 || after.every((v, i) => v === g.score[i]));
  if (!valid)
    html +=
      '<p class="bad">' +
      t('Score differs from credited total', 'Расхождение с начисленным счётом') +
      '</p>';
  html +=
    '<p class="sub">' +
    t(
      'Stars decide the match. zecOrbit is credited separately at the end.',
      'Звёзды определяют победителя. zecOrbit начисляются отдельно после матча.',
    ) +
    '</p>';
  html += '<button class="minor" id="backToLog">' + t('All rounds', 'Все раунды') + '</button>';
  modal(t('Stars · round ', 'Звёзды · раунд ') + (index + 1), html);
  $('#backToLog').onclick = () => $('#history').click();
}
$('#history').onclick = async () => {
  if (!g) return;
  modal(
    t('Flight log', 'Бортовой журнал'),
    '<p>' +
      t('Nova favours column ', 'NOVA предпочитает колонку ') +
      (g.style + 1) +
      '. ' +
      t(
        'Your fleet / enemy fleet. Unknown values remain hidden on the server.',
        'Твой флот / флот врага. Скрытые ставки остаются на сервере.',
      ) +
      '</p>' +
      g.log
        .map(
          ({ map, mine, rival, scores, commit }) =>
            '<div class="logrow"><b>' +
            (map.r + 1) +
            ' · ' +
            events[map.r][l] +
            ' · ' +
            scores.map(price).join(' / ') +
            ' ★</b> <button class="scoreLink" data-stars="' +
            map.r +
            '">' +
            t('Score ', 'Счёт ') +
            scoreProgress(g.log, map.r).after.join(' : ') +
            ' ↗</button><p>' +
            map.ids.map((id, i) => pathName(id) + ' ' + mine[i] + '/' + (rival[i] ?? '?')).join(' · ') +
            '</p><details><summary>SHA-256</summary><code>' +
            commit +
            '</code><small id="proof' +
            map.r +
            '"></small></details></div>',
        )
        .join('') +
      (g.current
        ? '<p>' +
          t('Current enemy commitment', 'Фиксация хода NOVA') +
          '</p><code>' +
          g.current.commit +
          '</code>'
        : ''),
  );
  all('[data-stars]').forEach((b) => (b.onclick = () => showStars(Number(b.dataset.stars))));
  for (const r of g.log)
    if (r.salt) {
      const data = JSON.stringify([g.id, r.map.r, r.rival, r.salt]);
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
      const hex = Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
      const el = $('#proof' + r.map.r);
      if (el) el.textContent = hex === r.commit ? '✓ ' + t('Verified', 'Проверено') : 'Mismatch';
    }
};
function intel() {
  if (!g) return;
  modal(
    'Zcash · ' + t('Network', 'Сеть'),
    '<p>' +
      t(
        'This route uses the hash and Equihash data from block ',
        'Маршрут построен по хешу и данным Equihash блока ',
      ) +
      g.block.height +
      (g.source === 'api' ? ' · Blockchair' : ' · ' + t('saved snapshot', 'архив')) +
      '</p><details><summary>Block hash</summary><code>' +
      g.block.hash +
      '</code></details><h3>' +
      t('Wallet server pulse', 'Связь с серверами кошельков') +
      '</h3><p>' +
      t(
        'Compare the latest block heights at three regions of one provider from this game server. A small gap can be temporary. No wallet or address is involved.',
        'Сравни высоты блока в трёх регионах одного провайдера с сервера игры. Небольшое отставание может быть временным. Кошелёк и адрес не нужны.',
      ) +
      '</p><div id="readings"></div><button class="minor" id="ping">' +
      t('Check 3 regions', 'Проверить 3 региона') +
      '</button> <a href="/observations" target="_blank" rel="noopener">JSON ↗</a><p class="sub">' +
      t(
        'Cached 2 min. Up to 120 observations kept on this game server until restart.',
        'Кэш 2 мин. До 120 наблюдений на этом сервере до перезапуска.',
      ) +
      '</p><h3>' +
      t('Check the explorer', 'Сверка обозревателя') +
      '</h3><p>' +
      t(
        'Rebuild a public block’s Merkle root to unlock an arena skin. No mining or consensus validation.',
        'Пересчитай корень Merkle публичного блока, чтобы открыть оформление арены. Без майнинга и проверки консенсуса.',
      ) +
      '</p><button class="minor" id="earnNow">' +
      t('Block check +10 zecOrbit', 'Проверка блока +10 zecOrbit') +
      '</button>',
  );
  $('#earnNow').onclick = () => $('#coins').click();
  $('#ping').onclick = async () => {
    const area = $('#readings'),
      b = $('#ping');
    b.disabled = true;
    area.textContent = '…';
    try {
      const d = await post('beacon', access);
      const live = d.results.filter((x) => x.height);
      const spread = Math.max(0, ...live.map((x) => x.behind));
      area.innerHTML =
        '<p>' +
        t('Online', 'На связи') +
        ' ' +
        live.length +
        '/3 · ' +
        (live.length < 2
          ? t('Not enough reports', 'Мало данных')
          : spread
            ? t('Height difference: ', 'Разница высот ') + spread
            : t('Heights agree', 'Высоты совпадают')) +
        '</p><table><tr><th>lightwalletd</th><th>' +
        t('Height', 'Высота') +
        '</th><th>Δ</th><th>ms</th></tr>' +
        d.results
          .map(
            (x) =>
              '<tr><td>' +
              x.host +
              '</td><td>' +
              (x.height ?? '—') +
              '</td><td>' +
              (x.behind === null ? '—' : -x.behind) +
              '</td><td>' +
              (x.ms ?? '—') +
              '</td></tr>',
          )
          .join('') +
        '</table><p class="sub">' +
        new Date(d.at).toLocaleString() +
        '</p><button id="savePing" class="minor">' +
        t('Download report', 'Скачать отчёт') +
        '</button>';
      $('#savePing').onclick = () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }),
        );
        a.download = 'zcash-wallet-network-' + Date.parse(d.at) + '.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      };
      sfx('found');
    } catch {
      area.textContent = t('Server unavailable', 'Нет связи');
    } finally {
      b.disabled = false;
    }
  };
}
$('#chain').onclick = intel;
async function wallet() {
  const d = await post('relay', { ...access, profile, op: 'wallet' });
  text('#balance', d.coins);
  $('.avatar').dataset.skin = d.skin;
  return d;
}
function theme(k) {
  document.body.dataset.theme = k;
  localStorage.starTheme = k;
}
$('#decor').onclick = async () => {
  const d = await wallet().catch(() => null);
  if (!d) return;
  const themes = [
    ['deep', t('Deep space', 'Космос'), 0],
    ['aurora', t('Aurora', 'Сияние'), 1],
    ['ember', t('Afterglow', 'Закат'), 3],
    ['crown', t('Gold rush', 'Золотая пыль'), -1],
  ];
  modal(
    t('Hangar', 'Ангар'),
    '<p>' +
      t('Verified blocks', 'Проверено блоков') +
      ' · ' +
      d.count +
      '</p><div class="themes">' +
      themes
        .map(([k, name, n]) => {
          const ok = n === -1 ? d.premium : d.count >= n;
          return (
            '<button data-theme="' +
            k +
            '" ' +
            (ok ? '' : 'disabled') +
            '>' +
            name +
            '<small>' +
            (ok
              ? localStorage.starTheme === k
                ? '✓'
                : t('Apply', 'Выбрать')
              : n === -1
                ? 'Pass'
                : n + ' ' + t('blocks', 'бл.')) +
            '</small></button>'
          );
        })
        .join('') +
      '</div><p>' +
      t(
        'Skins and reactions do not affect combat. Click the smile next to your pilot to send an emote.',
        'Облики и эмоции не меняют бой. Нажми на смайлик у пилота, чтобы отправить реакцию.',
      ) +
      '</p><button id="garb" class="minor">' +
      t('Pilot suits', 'Облики пилота') +
      '</button>',
  );
  all('.themes button').forEach(
    (b) =>
      (b.onclick = () => {
        theme(b.dataset.theme);
        sfx('coins');
        dismiss();
      }),
  );
  $('#garb').onclick = () => $('#coins').click();
};
function restart() {
  if (!g || busy) return;
  modal(
    t('New expedition?', 'Новая экспедиция?'),
    '<p>' +
      t(
        'Leaving an unfinished run costs the entry. Your invoice and pilot access are tied to this run. Cosmetics remain.',
        'При выходе из незавершённого матча взнос сгорит. Счёт и доступ к ИИ действуют в этой партии. Облики и эмоции сохранятся.',
      ) +
      '</p><button id="confirm" class="minor">' +
      t('Start over', 'Начать заново') +
      '</button>',
  );
  $('#confirm').onclick = () => {
    sessionStorage.removeItem('voyage');
    location.reload();
  };
}
$('#newGame').onclick = restart;
$('#radar').onclick = () =>
  g &&
  showPass({
    modal,
    post,
    copy,
    profile,
    access,
    lang,
    update: (data) => {
      invoice = data.state === 'waiting' || data.state === 'processing';
      g = data.game;
      render();
    },
    start: () => {
      dismiss();
      auto = true;
      runPilot();
    },
  });
async function boot(fee) {
  const prior = JSON.parse(sessionStorage.voyage || 'null');
  try {
    const recovered = !prior && !fee && (await dock.recover());
    if (recovered) {
      access = recovered;
      g = await api('state');
    } else if (prior) {
      access = prior.access;
      g = await api('state');
      reveal = done() || prior.n !== g.log.length || prior.reveal;
      if (!reveal) move = prior.move;
      invoice = prior.invoice;
    } else {
      if (!fee) return dock.show('voyage', boot);
      const d = await api('start', { fee, ticket: dock.reserve() });
      g = d.state;
      access = { id: g.id, key: d.key };
    }
    dock.exit();
    remember();
    dock.clear();
    const d = await wallet();
    let k = localStorage.starTheme;
    theme({ aurora: d.count >= 1, ember: d.count >= 3, crown: d.premium }[k] ? k : 'deep');
    resetClock();
    render();
  } catch {
    modal(
      t('Session unavailable', 'Сессия недоступна'),
      '<p>' +
        t(
          'Retry a network error. A server restart or one-hour expiry ends the run. Do not pay again.',
          'При сбое сети повтори подключение. Перезапуск сервера или истечение часа завершают матч. Не плати повторно.',
        ) +
        '</p><button class="minor" id="reload">' +
        t('Retry', 'Повторить') +
        '</button><button class="minor" id="clearRun">' +
        t('New match', 'Новый матч') +
        '</button>',
    );
    $('#reload').onclick = () => location.reload();
    $('#clearRun').onclick = () => {
      dock.clear();
      sessionStorage.removeItem('voyage');
      location.reload();
    };
  }
}
boot();
