import { icon, lang } from './ui.js';
import { port } from './port.js';
import { random } from './engine.js';
import { space, portraits, worlds } from './art.js';
import { sfx, soundOn, toggle, celebrate, emit, center } from './effects.js';
import { face, tags, colors } from './signals.js';
import { suits, backgrounds, allowedTheme } from './items.js';

const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const l = Number(lang === 'ru'),
  t = (a, b) => (l ? b : a);
const profile = (localStorage.orbitProfile ||= random(24));
const dialog = $('dialog');
function modal(title, html) {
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
  if (!r.ok) throw Error('Unavailable');
  return r.json();
}
const dock = port({ modal, profile, post });
let u,
  section = 0;
const label = (id, i, title) => ($(id).innerHTML = icon(i) + '<span>' + title + '</span>');
$('#shopTitle').textContent = t('Shop', 'Магазин');
$('#shopInfo').textContent = t(
  'Outfit your pilot, arena and comms.',
  'Облики пилота, эмоции и оформление арены',
);
label('#shopLink', 'gift', t('Shop', 'Магазин'));
label('#sector', 'star', t('Expedition', 'Экспедиция'));
label('#classic', 'swords', t('Duels · Elo', 'Дуэли · Elo'));
label('#rules', 'help', '');
$('#rules').title = t('Help', 'Правила');
$('#rules').onclick = () =>
  modal(
    t('Buying items', 'Как покупать'),
    '<p>' +
      t(
        'Earn zecOrbit by playing, practising and checking public Zcash data. Purchases are cosmetic. Your pilot lives in this browser profile on this server.',
        'Зарабатывай zecOrbit в играх, на тренировках и сверяя открытые данные Zcash. Покупки меняют только внешний вид. Пилот привязан к профилю браузера на этом сервере.',
      ) +
      '</p>',
  );
$('#close').innerHTML = icon('close');
$('#close').onclick = () => dialog.close();
$('#lang').textContent = t('RU', 'EN');
$('#lang').onclick = () => {
  localStorage.lang = t('ru', 'en');
  location.reload();
};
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
document.documentElement.lang = lang;
label('#earnMore', 'bolt', t('Earn zecOrbit', 'Заработать zecOrbit'));
$('#earnMore').onclick = () => $('#coins').click();
const names = [t('Pilot suits', 'Облики'), t('Reactions', 'Эмоции'), t('Arenas', 'Арены')];
$('#shelves').innerHTML = names
  .map((name, i) => '<button data-tab="' + i + '">' + name + '</button>')
  .join('');
all('[data-tab]').forEach(
  (b) =>
    (b.onclick = () => {
      section = Number(b.dataset.tab);
      draw();
    }),
);
const coin = '<img class="coin" src="/logo.svg" alt="zecOrbit">';
const bought = () => t('Owned', 'Получено'),
  wear = () => t('Equip', 'Надеть'),
  on = () => t('Equipped', 'Выбрано');
function stock(id, title, preview, cta, inactive = false, chosen = false) {
  return (
    '<div class="goods ' +
    (chosen ? 'selected' : '') +
    '"><div class="preview">' +
    preview +
    '</div><b>' +
    title +
    '</b><button class="minor" data-item="' +
    id +
    '" ' +
    (inactive ? 'disabled' : '') +
    '>' +
    cta +
    '</button></div>'
  );
}
const buy = (n) =>
  n > u.coins
    ? t('Need ', 'Ещё ') + (n - u.coins) + ' ' + coin
    : t('Buy · ', 'Купить · ') + n + ' ' + coin;
function draw() {
  if (!u) return;
  all('[data-tab]').forEach((b, i) => {
    b.classList.toggle('selected', section === i);
    b.setAttribute('aria-pressed', String(section === i));
  });
  const s = $('#stock');
  if (section === 0) {
    s.innerHTML = Object.entries(suits)
      .map(([id, p]) => {
        const equipped = id === u.skin,
          owned = u.skins.includes(id);
        return stock(
          id,
          p[l],
          '<canvas class="avatar" data-skin="' + id + '"></canvas>',
          equipped ? '✓ ' + on() : owned ? wear() : buy(p[2]),
          equipped || (!owned && u.coins < p[2]),
          equipped,
        );
      })
      .join('');
    const sample = document.createElement('canvas');
    sample.className = 'avatar';
    const scope = document.createElement('div');
    scope.append(sample);
    portraits(scope);
    all('#stock canvas').forEach((c) => {
      c.width = c.height = 18;
      c.getContext('2d').drawImage(sample, 0, 0);
    });
  } else if (section === 1) {
    s.innerHTML = tags
      .map((tag, i) => {
        const free = i < 3 || (i === 3 ? u.flare : u.premium);
        return stock(
          i,
          tag[l],
          '<button class="tryMood" title="' +
            t('Preview', 'Прослушать') +
            '" data-preview="' +
            i +
            '">' +
            face(i) +
            '</button>',
          free ? '✓ ' + bought() : i === 3 ? buy(15) : t('Recon pass', 'Пропуск'),
          free || (i === 3 && u.coins < 15),
        );
      })
      .join('');
    all('.tryMood').forEach(
      (b) =>
        (b.onclick = () => {
          const k = Number(b.dataset.preview),
            p = center(b);
          sfx(['found', 'lost', 'coins', 'lock', 'shuffle', 'win'][k]);
          emit(p.x, p.y, colors[k], 28, null, k >= 4);
        }),
    );
  } else {
    s.innerHTML = Object.entries(backgrounds)
      .map(([id, p], i) => {
        const own = allowedTheme(u, id),
          current = id === document.body.dataset.theme;
        return stock(
          id,
          p[l],
          '<canvas class="scene" data-kind="' +
            [2, 0, 1, 1][i] +
            '" data-world="' +
            [2, 0, 3, 5][i] +
            '"></canvas>',
          current
            ? '✓ ' + on()
            : own
              ? t('Apply', 'Применить')
              : p[2] < 0
                ? t('Recon pass', 'Пропуск')
                : t('Blocks ', 'Блоки ') + u.count + '/' + p[2],
          current || (!own && p[2] >= 0),
          current,
        );
      })
      .join('');
    worlds(s);
  }
  $('#notes').textContent = [
    t(
      'Stored in this browser profile on this server. No power bonuses.',
      'Облики сохраняются для этого браузера и сервера. На силу флота не влияют.',
    ),
    t(
      'Tap a reaction to preview its sound and effects. Send using the smile button near your pilot.',
      'Нажми на картинку, чтобы послушать эмоцию. В бою отправляй её кнопкой со смайликом.',
    ),
    t(
      'Check public Zcash blocks to unlock arenas. Gold rush is included with the pass.',
      'Проверяй открытые данные блоков Zcash для разблокировки арен. Золотая пыль входит в пропуск.',
    ),
  ][section];
  all('[data-item]').forEach(
    (b) =>
      (b.onclick = async () => {
        const id = b.dataset.item;
        if (section === 2 && allowedTheme(u, id)) {
          localStorage.starTheme = id;
          document.body.dataset.theme = id;
          sfx('found');
          draw();
          return;
        }
        if ((section === 1 && Number(id) > 3) || section === 2) {
          modal(
            t('Expedition pass', 'Пропуск экспедиции'),
            '<p>' +
              t(
                'Unlock Warp, Royal and Gold rush on this server with the Expedition pass. Choose Recon + AI in the testnet game before finishing an expedition. A one-time test payment of 0.0005 TAZ applies.',
                'Варп, Царь и Золотая пыль входят в пропуск. Во время экспедиции на тестовом сервере нажми «Разведка + ИИ». Нужен один тестовый платёж 0,0005 TAZ. На сервере без оплаты доступен только обычный магазин.',
              ) +
              '</p><a href="/guide.html" target="_blank" rel="noopener">' +
              t('Guide', 'Инструкция') +
              '</a>',
          );
          return;
        }
        const skin = section === 0,
          cost = skin ? (u.skins.includes(id) ? 0 : suits[id][2]) : 15;
        const pay = async () => {
          try {
            if ($('#confirmBuy')) $('#confirmBuy').disabled = true;
            await dock.api(skin ? 'skin' : 'flare', skin ? { skin: id } : {});
            dialog.close();
            await refresh();
            celebrate();
          } catch {
            modal(
              t('Cannot buy', 'Не удалось купить'),
              '<p>' + t('Check your balance.', 'Проверь баланс.') + '</p>',
            );
          }
        };
        if (!cost) return pay();
        modal(
          skin ? suits[id][l] : tags[3][l],
          '<p>' +
            t('Balance after purchase', 'Остаток после покупки') +
            ' · ' +
            (u.coins - cost) +
            ' zecOrbit</p><button class="cta wide" id="confirmBuy">' +
            t('Buy', 'Купить') +
            ' · ' +
            cost +
            ' zecOrbit</button>',
        );
        $('#confirmBuy').onclick = pay;
      }),
  );
}
async function refresh() {
  try {
    u = await dock.refresh();
    draw();
  } catch {
    $('#stock').textContent = t('Reconnect to the server', 'Нет связи с сервером');
  }
}
dialog.addEventListener('close', refresh);
addEventListener('pageshow', refresh);
refresh();
