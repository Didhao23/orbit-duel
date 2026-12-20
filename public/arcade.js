import { icon, lang } from './ui.js';
import { port } from './port.js';
import { random, sameBlock } from './engine.js';
import { course, readRecord } from './course.js';
import { stage } from './stage.js';
import { space } from './art.js';
import { sfx, soundOn, toggle, celebrate } from './effects.js';

const $ = (s) => document.querySelector(s),
  t = (a, b) => (lang === 'ru' ? b : a);
const dialog = $('dialog'),
  profile = (localStorage.orbitProfile ||= random(24));
const mode = new URLSearchParams(location.search).get('mode') === 'race' ? 'race' : 'ring',
  ring = mode === 'ring';
const title = (k) =>
  k === 'ring' ? t('Ring wrestling', 'Борьба на ринге') : t('Orbital slalom', 'Орбитальный слалом');
const key = 'arcade.seat.' + mode;
const lowMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lanes = t(['Left', 'Middle', 'Right'], ['Слева', 'Центр', 'Справа']);
const poses = t(
  ['High guard', 'Forward rush', 'Low shot'],
  ['Высокая стойка', 'Рывок вперёд', 'Проход в ноги'],
);
const moves = t(['Leg sweep', 'Hip throw', 'Sprawl'], ['Подсечка', 'Бросок', 'Спроул']);
const controls = ring ? moves : lanes;
let seat,
  game,
  steps,
  draw,
  busy = false,
  paused = true,
  progress = 0,
  lane = 1,
  shown = 1,
  animation,
  hitAt = -5000,
  crash = false,
  previews = [],
  cueSince = 0;
function modal(title, html) {
  pause();
  $('h2').textContent = title;
  $('#content').innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
async function post(path, body) {
  const r = await fetch('/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
const dock = port({ profile, modal, post });
const api = (op, args) => post('arcade', { op, profile, ...args });
document.documentElement.lang = lang;
const label = (id, i, text) => ($(id).innerHTML = icon(i) + '<span>' + text + '</span>');
label('#shopLink', 'gift', t('Shop', 'Магазин'));
label('#sector', 'star', t('Expedition', 'Экспедиция'));
label('#classic', 'swords', t('Duels · PvP', 'Дуэли · PvP'));
$('#close').innerHTML = icon('close');
$('#close').onclick = () => dialog.close();
$('#lang').textContent = t('RU', 'EN');
$('#lang').onclick = () => {
  localStorage.lang = t('ru', 'en');
  location.reload();
};
$('#rules').innerHTML = icon('help');
$('#rules').title = t('Rules', 'Правила');
function audio() {
  $('#sound').innerHTML = icon(soundOn() ? 'sound' : 'mute');
  $('#sound').title = t('Sound', 'Звук');
  $('#sound').setAttribute('aria-pressed', String(soundOn()));
}
$('#sound').onclick = () => {
  toggle();
  audio();
};
audio();
space();
addEventListener('resize', space);
function rules() {
  modal(
    title(mode),
    '<p>' +
      (ring
        ? t(
            'Read Nova’s last stance. A high guard leaves the legs open to a sweep. Turn a rush into a hip throw. Sprawl to defend a low shot. In exchanges 3 and 5, an early response to a feint can cost you a point. Wait for the final stance.',
            'Смотри на последнюю стойку NOVA. Высокая стойка открывает ноги для подсечки. Рывок вперёд можно обратить в бросок через бедро. Против прохода в ноги сделай спроул, отводя ноги назад. В 3-й и 5-й схватке NOVA делает ложный замах. Если поспешишь, можешь потерять очко. Дождись последней стойки.',
          )
        : t(
            'Fly through the glowing gate. Move to its lane before the progress bar runs out. You can change lanes until you cross. Clear twelve gates with at least one shield left.',
            'Лети через светящиеся ворота. Займи нужную полосу, пока шкала не опустела. Меняй полосу до пересечения ворот. Пройди 12 ворот, сохранив хотя бы один щит.',
          )) +
      '</p><p>' +
      (ring
        ? t('First to three points wins.', 'Кто первым набрал три очка, побеждает.')
        : t('Press Space to start or pause.', 'Пробел запускает гонку или ставит её на паузу.')) +
      ' ' +
      t(
        'Select with 1–3 or tap the buttons. A win pays twice the entry. Elo stays the same.',
        'Выбор кнопками или клавишами 1–3. За победу получишь двойной взнос. Elo сохраняется.',
      ) +
      '</p>',
  );
}
$('#rules').onclick = $('#guide').onclick = rules;
label('#guide', 'help', t('Rules', 'Правила'));
label('#hangarBack', 'reset', t('Leave', 'Выйти'));
label('#record', 'shield', t('Replay', 'Повтор'));
label('#rematch', 'play', t('Play again', 'Ещё матч'));
$('#stop').hidden = ring;
$('#seed').onclick = () =>
  modal(
    'Zcash #' + game.block.height,
    '<p>' +
      t(
        'The block hash and first 24 bytes of the Equihash solution determine all challenges in this run. The same block and mode give the same course.',
        'Хеш блока и первые 24 байта решения Equihash задают все испытания. Один блок и режим дают одинаковую последовательность.',
      ) +
      '</p><p class="sub">' +
      (game.source === 'api' ? 'Blockchair · Zcash mainnet' : t('Offline archive', 'Архивный блок')) +
      '</p><code class="arcHash">' +
      game.block.hash +
      '</code>',
  );
function memoPanel(text = '') {
  modal(
    t('Arcade replay', 'Повтор аркады'),
    '<p>' +
      t(
        'The public record reveals your moves and score. Check it locally. It contains no player ID, signature or timing.',
        'Открытый повтор показывает ходы и счёт. Проверка работает локально. Запись не содержит ID игрока, подпись и время ходов.',
      ) +
      '</p><textarea id="memo" aria-label="OA1" maxlength="160"></textarea><div class="memoActions"><button class="minor" id="copyRecord">' +
      t('Copy', 'Копировать') +
      '</button><button class="cta" id="readRecord">' +
      t('Verify', 'Проверить') +
      '</button></div><div id="verdict" role="status"></div>',
  );
  $('#memo').value = text;
  $('#copyRecord').onclick = async () => {
    const value = $('#memo').value;
    try {
      await navigator.clipboard.writeText(value);
      $('#copyRecord').textContent = t('Copied', 'Готово');
    } catch {
      $('#memo').select();
    }
  };
  $('#memo').oninput = () => {
    $('#verdict').textContent = '';
  };
  $('#readRecord').onclick = async () => {
    const dest = $('#verdict'),
      value = $('#memo').value.trim();
    try {
      const { block, mode: k, score } = await readRecord(value);
      if ($('#memo')?.value.trim() !== value) return;
      dest.innerHTML =
        '<b>✓ ' +
        title(k) +
        ' · ' +
        (score.won ? t('Win', 'Победа') : t('Loss', 'Поражение')) +
        '</b><br>Zcash #' +
        block.height +
        ' · ' +
        value.length +
        ' B<p>' +
        t('Correct', 'Верно') +
        ' ' +
        score.hits +
        ' · ' +
        t('Misses', 'Ошибки') +
        ' ' +
        score.misses +
        '</p><ol>' +
        score.rows
          .map(
            (r) =>
              '<li>' +
              (r.ok ? '✓ ' : '× ') +
              (k === 'ring' ? moves : lanes)[r.move] +
              ' · ' +
              (k === 'ring' ? poses : lanes)[r.target] +
              '</li>',
          )
          .join('') +
        '</ol><small>' +
        t(
          'Consistent score. Block origin and identity unchecked.',
          'Счёт сходится. Источник блока и личность игрока не проверены.',
        ) +
        '</small><br><button class="minor" id="checkCourse">' +
        t('Check block on Blockchair', 'Сверить блок в Blockchair') +
        '</button>';
      const checkBlock = dest.querySelector('#checkCourse');
      checkBlock.onclick = async () => {
        checkBlock.disabled = true;
        checkBlock.textContent = '…';
        try {
          const chain = await post('block', { height: block.height });
          checkBlock.textContent = sameBlock(block, chain)
            ? t('Block inputs match ✓', 'Данные блока совпали ✓')
            : t('Block mismatch', 'Блок не совпал');
        } catch {
          checkBlock.textContent = t('Explorer unavailable · retry', 'Нет связи · повторить');
          checkBlock.disabled = false;
        }
      };
    } catch {
      dest.textContent = t('Invalid record or score.', 'Неверная запись или счёт.');
    }
  };
  if (text) $('#readRecord').click();
}
$('#record').onclick = () => memoPanel(game.memo);
function save(next) {
  seat = { id: next.state.id, key: next.key };
  sessionStorage.setItem(key, JSON.stringify(seat));
  dock.clear();
}
function leave() {
  sessionStorage.removeItem(key);
  dock.clear();
  location.reload();
}
$('#rematch').onclick = leave;
$('#hangarBack').onclick = () => {
  if (game.score.done) return leave();
  modal(
    t('Leave this run?', 'Выйти из матча?'),
    '<p>' +
      t('The entry will be lost.', 'Входной взнос сгорит.') +
      '</p><button class="minor" id="abandon">' +
      t('Leave', 'Выйти') +
      '</button>',
  );
  $('#abandon').onclick = leave;
};
async function lobby() {
  await dock.show(mode, async (fee) => {
    const data = await api('start', { mode, fee, ticket: dock.reserve() });
    save(data);
    await mount(data.state);
  });
  const select = document.createElement('div');
  select.className = 'gameCards';
  select.innerHTML = ['ring', 'race']
    .map(
      (k) =>
        '<a href="/arcade.html?mode=' +
        k +
        '" data-mode="' +
        k +
        '"' +
        (k === mode ? ' aria-current="page"' : '') +
        '><canvas></canvas><strong>' +
        title(k) +
        '</strong><small>' +
        (k === 'ring' ? t('Tactics', 'Тактика') : t('Reflexes', 'Реакция')) +
        '</small></a>',
    )
    .join('');
  $('#entry').prepend(select);
  $('#joinRow p').textContent = t(
    'Win twice your entry. A loss or leaving costs the entry. Solo play keeps your Elo.',
    'За победу получишь двойной взнос. При поражении или выходе взнос сгорит. Игра с NOVA не меняет Elo.',
  );
  for (const el of document.querySelectorAll('.ticket strong'))
    el.textContent = '+' + el.textContent.split('+').pop();
  previews = [
    stage(select.querySelector('[data-mode=ring] canvas'), 'ring'),
    stage(select.querySelector('[data-mode=race] canvas'), 'race'),
  ];
  const read = document.createElement('button');
  read.id = 'openRecord';
  read.innerHTML = icon('shield') + t('Check a replay', 'Проверить повтор');
  read.onclick = () => memoPanel();
  $('#entry .portLead').append(read);
}
async function mount(data) {
  if (data.mode !== mode) throw Error('Mode unavailable');
  steps = await course(data.block, mode);
  game = data;
  dock.exit();
  previews = [];
  $('#playfield').hidden = false;
  draw = stage($('#stage'), mode);
  $('#stage').setAttribute('aria-label', title(mode));
  $('#leftName').textContent = ring ? t('YOU', 'ВЫ') : t('SHIELDS', 'ЩИТЫ');
  $('#rightName').textContent = ring ? 'NOVA' : t('GATES', 'ВОРОТА');
  $('#gameTitle').textContent = title(mode);
  label(
    '#seed',
    'shield',
    (data.source === 'api' ? 'Zcash ' : t('Archive ', 'Архив ')) + '#' + data.block.height,
  );
  $('#actions').innerHTML = controls
    .map(
      (name, i) =>
        '<button class="move" data-move="' +
        i +
        '"><kbd>' +
        (i + 1) +
        '</kbd><span>' +
        name +
        '<small>' +
        (ring
          ? t('vs ', 'против ') + t(['high guard', 'rush', 'low shot'], ['стойки', 'рывка', 'прохода'])[i]
          : ['◀', '◆', '▶'][i]) +
        '</small></button>',
    )
    .join('');
  document.querySelectorAll('.move').forEach((b, i) => (b.onclick = () => choose(i)));
  $('#meter').hidden = ring;
  $('#stop').hidden = ring;
  paused = true;
  lane = game.moves.at(-1) ?? 1;
  shown = lane;
  stamp();
  if (!game.score.done) sfx('bell');
}
function stamp() {
  const { hits, misses, done, combo, won, best } = game.score;
  $('#balance').textContent = game.coins;
  const pips = (n, max = 3) =>
    Array.from({ length: max }, (_, i) => '<i class="' + (i < n ? 'lit' : '') + '"></i>').join('');
  $('#hpA').innerHTML = pips(3 - misses);
  $('#hpB').innerHTML = ring ? pips(3 - hits) : '<b>' + hits + ' / 12</b>';
  $('#sequence').textContent =
    (ring ? t('Exchange ', 'Схватка ') : t('Gate ', 'Ворота ')) +
    Math.min(steps.length, game.moves.length + Number(!done)) +
    ' / ' +
    steps.length +
    ' · ' +
    game.fee +
    ' zecOrbit';
  $('#streak').textContent =
    (done ? t('Best ', 'Серия ') : t('Combo ', 'Комбо ')) + '×' + (done ? best : combo);
  $('#perfect').textContent = ring
    ? t('First to 3', 'До 3 очков')
    : ((2200 - 90 * Math.min(11, game.moves.length)) / 1000).toFixed(2) + ' ' + t('sec', 'сек');
  $('#actions').hidden = done;
  $('#outcome').hidden = !done;
  $('#stop').hidden = ring || done;
  $('#meter').hidden = ring || done;
  $('#callout').hidden = true;
  $('#hangarBack').hidden = done;
  if (done) {
    $('#judgement').textContent =
      (won ? t('Victory', 'Победа') : t('Defeat', 'Поражение')) +
      ' · ' +
      (won ? '+' : '−') +
      game.fee +
      ' zecOrbit';
    $('#judgement').className = won ? 'good' : 'bad';
    $('#receipt').textContent =
      t('Entry −', 'Взнос −') + game.fee + t(' · Paid +', ' · Награда +') + game.paid + ' · Elo ±0';
    $('#cue').textContent = ring
      ? t('Final score ', 'Итог ') + hits + ' : ' + misses
      : t('Clean gates ', 'Без столкновений ') + hits + ' / 12';
    return;
  }
  cueSince = performance.now();
  if (ring) showStance(steps[game.moves.length].feint !== null);
  else updateRace();
}
let feint = false;
function showStance(fake) {
  feint = fake;
  const step = steps[game.moves.length];
  $('#cue').innerHTML =
    '<b>' +
    (fake ? t('Feint', 'Финт') : 'NOVA') +
    '</b> · ' +
    poses[fake ? step.feint : step.target] +
    (fake ? ' …' : '');
  document.querySelectorAll('.move').forEach((b) => (b.disabled = busy));
}
function updateRace() {
  $('#stop').textContent = paused ? t('Space', 'Пробел') : t('Pause · Space', 'Пауза · Пробел');
  $('#cue').innerHTML = paused
    ? '<button id="raceStart" class="cta">' +
      (progress || game.moves.length ? t('Resume flight', 'Продолжить') : t('Start flight', 'Начать полёт')) +
      ' ▶</button>'
    : t('Gate', 'Ворота') + ' <b>' + lanes[steps[game.moves.length].target] + '</b>';
  if ($('#raceStart')) $('#raceStart').onclick = toggleRace;
  document.querySelectorAll('.move').forEach((b, i) => b.setAttribute('aria-pressed', String(i === lane)));
}
function pause() {
  if (!ring && game && !game.score.done && !paused) {
    paused = true;
    updateRace();
  }
}
function toggleRace() {
  if (busy || !game || game.score.done || ring) return;
  paused = !paused;
  updateRace();
  sfx(paused ? 'clear' : 'next');
}
$('#stop').onclick = toggleRace;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('blur', pause);
function choose(i) {
  if (!game || game.score.done || busy || dialog.open) return;
  if (ring) commit(i);
  else {
    lane = i;
    updateRace();
    sfx('dodge', i);
  }
}
addEventListener('keydown', (e) => {
  if (!game || game.score.done || dialog.open || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if (['1', '2', '3'].includes(e.key)) choose(Number(e.key) - 1);
  if (!ring) {
    if (e.code === 'Space') {
      e.preventDefault();
      toggleRace();
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      choose(Math.max(0, Math.min(2, lane + (e.key === 'ArrowLeft' ? -1 : 1))));
    }
  }
});
const wait = (n) => new Promise((resolve) => setTimeout(resolve, n));
async function commit(move) {
  if (busy || game.score.done) return;
  busy = true;
  const turn = game.moves.length;
  try {
    const next = await api('move', { ...seat, turn, move });
    const row = next.score.rows[turn];
    feint = false;
    if (ring) {
      document.querySelectorAll('.move').forEach((b) => (b.disabled = true));
      animation = {
        move: row.ok ? move : row.target,
        ok: row.ok,
        at: performance.now(),
        len: lowMotion ? 280 : 1120,
      };
      sfx('dodge', move);
      $('#cue').textContent =
        (row.ok ? t('Counter! ', 'Контратака! ') : t('Nova counters! ', 'NOVA контратакует! ')) +
        moves[row.target];
      await wait(animation.len * 0.6);
      sfx('slam');
      $('#callout').hidden = false;
      $('#callout').className = row.ok ? 'good' : 'bad';
      $('#callout').textContent = row.ok
        ? next.score.combo >= 2
          ? 'COMBO ×' + next.score.combo
          : t('POINT!', 'ОЧКО!')
        : 'NOVA +1';
      await wait(animation.len * 0.56);
      animation = null;
    } else {
      hitAt = performance.now();
      crash = !row.ok;
      progress = 0;
    }
    game = next;
    busy = false;
    stamp();
    if (next.score.done) {
      sfx(next.score.won ? 'win' : 'loss');
      if (next.score.won) celebrate();
    } else sfx(row.ok ? 'won' : 'lost', move);
  } catch {
    busy = false;
    modal(
      t('Connection interrupted', 'Связь прервалась'),
      '<p>' +
        t('Recover this round without paying again.', 'Вернись к этому ходу без повторного взноса.') +
        '</p><button id="recover" class="minor">' +
        t('Resume', 'Вернуться') +
        '</button>',
    );
    $('#recover').onclick = () => location.reload();
  }
}
let last = 0;
function frame(now) {
  const dt = Math.min(80, now - last);
  last = now;
  const t = lowMotion ? 0 : now / 1000;
  if (previews.length) {
    previews[0](t, { target: 0 });
    previews[1](t, { phase: 0.54 + Math.sin(t * 1.9) * 0.23, lane: 0, target: 1, next: 0 });
  }
  if (draw && game) {
    const i = game.moves.length,
      step = steps[i] || steps[i - 1];
    if (ring) {
      if (!busy && !game.score.done && feint && now - cueSince > 990) showStance(false);
      const action =
        animation && !lowMotion
          ? { ...animation, phase: Math.min(1, (now - animation.at) / animation.len) }
          : null;
      draw(t, { target: feint ? step.feint : step.target, action });
    } else {
      if (!game.score.done && !paused && !busy) {
        progress = Math.min(1, progress + dt / (2200 - i * 90));
        if (progress === 1) commit(lane);
      }
      shown += (lane - shown) * (lowMotion ? 1 : Math.min(1, dt / 70));
      $('#meter i').style.transform = 'scaleX(' + (1 - progress) + ')';
      draw(t, {
        lane: shown - 1,
        bank: lane - shown,
        target: step.target,
        next: steps[i + 1]?.target,
        phase: progress,
        hit: Math.max(0, 1 - (now - hitAt) / 360),
        crash,
      });
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
async function init() {
  try {
    seat = JSON.parse(sessionStorage.getItem(key)) || (await dock.recover());
    if (!seat) return await lobby();
    const data = await api('state', seat);
    save({ state: data, key: seat.key });
    await mount(data);
  } catch (e) {
    if (e.message === 'Room unavailable') {
      sessionStorage.removeItem(key);
      dock.clear();
      await lobby();
      return;
    }
    modal(
      t('Could not load', 'Нет связи'),
      '<button id="retry" class="minor">' + t('Retry', 'Повторить') + '</button>',
    );
    $('#retry').onclick = () => location.reload();
  }
}
init();
