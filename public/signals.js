import { sfx, emit, center } from './effects.js';
export const tags = [
  ['GG', 'GG'],
  ['Oops!', 'Упс!'],
  ['Nice!', 'Круто!'],
  ['Fire!', 'Огонь!'],
  ['Warp', 'Варп'],
  ['Royal', 'Царь'],
];
export const colors = ['#68f6df', '#92bcff', '#ff94c7', '#ff9769', '#d4a3ff', '#ffd56a'];
const sprites = [
  [
    '001111100',
    '011111110',
    '110111011',
    '110111011',
    '111111111',
    '101111101',
    '110000011',
    '011111110',
    '001111100',
  ],
  [
    '001111100',
    '011111110',
    '110011001',
    '110011001',
    '111111111',
    '111000111',
    '111000111',
    '011111110',
    '001111100',
  ],
  [
    '011101110',
    '111111111',
    '121111111',
    '111111111',
    '011111110',
    '001111100',
    '000111000',
    '000010000',
    '000000000',
  ],
  [
    '000001000',
    '000011000',
    '001011100',
    '001111101',
    '011111111',
    '111121111',
    '111222110',
    '011222110',
    '001111100',
  ],
  [
    '000010000',
    '010010010',
    '000111000',
    '001121100',
    '111222111',
    '001121100',
    '000111000',
    '010010010',
    '000010000',
  ],
  [
    '100010001',
    '110111011',
    '111111111',
    '011121110',
    '011111110',
    '000000000',
    '011111110',
    '000000000',
    '001010100',
  ],
];
export function face(i) {
  const rects = sprites[i]
    .map((line, y) =>
      [...line]
        .map((v, x) =>
          v === '0'
            ? ''
            : '<rect x="' +
              x +
              '" y="' +
              y +
              '" width="1" height="1" fill="' +
              (v === '1' ? colors[i] : '#fff') +
              '"/>',
        )
        .join(''),
    )
    .join('');
  return '<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">' + rects + '</svg>';
}
export function reactions({ get, profile, lang, post }) {
  const $ = (s) => document.querySelector(s),
    ru = lang === 'ru',
    t = (a, b) => (ru ? b : a);
  const pilots = [$('.pilot'), $('.pilot.enemy')];
  const button = document.createElement('button');
  button.id = 'react';
  button.title = t('Send reaction', 'Отправить эмоцию');
  button.setAttribute('aria-label', button.title);
  button.innerHTML = face(0) + '<span>+</span>';
  pilots[0].querySelector('b').after(button);
  const panel = document.createElement('div');
  panel.id = 'stickers';
  panel.hidden = true;
  pilots[0].append(panel);
  let off = localStorage.hideReactions === '1',
    last = 0,
    cool = 0,
    busy = false,
    botTimer;
  function pop(seat, code) {
    const parent = pilots[seat];
    parent.querySelector('.shout')?.remove();
    const el = document.createElement('div');
    el.className = 'shout mood' + code;
    el.setAttribute('role', 'status');
    el.style.setProperty('--hue', colors[code]);
    el.innerHTML = face(code) + tags[code][+ru];
    parent.append(el);
    const p = center(el);
    emit(p.x, p.y, colors[code], code >= 4 ? 46 : 16, null, code >= 4);
    sfx(['found', 'lost', 'coins', 'lock', 'shuffle', 'win'][code]);
    setTimeout(() => el.remove(), 2700);
  }
  async function send(op, code) {
    const { access } = get();
    if (!access?.key) return;
    const d = await post('signals', { id: access.id, key: access.key, profile, op, code });
    if (d.signal && d.signal.at > last) {
      last = d.signal.at;
      if (!off && !document.hidden) pop(1, d.signal.code);
    }
    return d;
  }
  function paint(d) {
    panel.innerHTML =
      '<div class="moods">' +
      tags
        .map(
          (pair, i) =>
            '<button data-mood="' +
            i +
            '" class="' +
            (!d.unlocked.includes(i) ? 'sealed' : '') +
            '">' +
            face(i) +
            '<span>' +
            pair[+ru] +
            '</span><small>' +
            (d.unlocked.includes(i) ? '' : i === 3 ? '15 zecOrbit' : 'Pass') +
            '</small></button>',
        )
        .join('') +
      '</div><div id="signalHint"></div><button id="silence">' +
      (off ? t('Show reactions', 'Показывать эмоции') : t('Mute opponent', 'Скрыть эмоции соперника')) +
      '</button>';
    $('#silence').onclick = () => {
      off = !off;
      localStorage.hideReactions = off ? '1' : '0';
      if (off) pilots[1].querySelector('.shout')?.remove();
      paint(d);
    };
    panel.querySelectorAll('[data-mood]').forEach(
      (b) =>
        (b.onclick = async () => {
          const code = Number(b.dataset.mood);
          if (!d.unlocked.includes(code)) {
            const hint = $('#signalHint');
            if (code !== 3) {
              hint.textContent = t('Included in the Expedition pass.', 'Входит в пропуск «Экспедиция».');
              return;
            }
            if (d.coins < 15) {
              hint.textContent = t('Need 15 zecOrbit.', 'Нужно 15 zecOrbit.');
              return;
            }
            hint.innerHTML =
              '<button id="buyMood">' +
              t('Unlock Fire for 15 zecOrbit', 'Открыть «Огонь» за 15 zecOrbit') +
              '</button>';
            $('#buyMood').onclick = async () => {
              try {
                const info = await send('unlock');
                $('#balance').textContent = info.coins;
                sfx('coins');
                paint(info);
              } catch {
                hint.textContent = t('Unable to unlock', 'Не удалось купить');
              }
            };
            return;
          }
          if (Date.now() < cool || busy) {
            $('#signalHint').textContent = t('Wait a moment', 'Подожди пару секунд');
            return;
          }
          busy = true;
          try {
            await send('send', code);
            cool = Date.now() + 3550;
            panel.hidden = true;
            pop(0, code);
            if (get().g.bot) {
              clearTimeout(botTimer);
              botTimer = setTimeout(() => send('read').catch(() => {}), 1300);
            }
          } catch {
            $('#signalHint').textContent = t('Please retry in 4s', 'Повтори через 4 секунды');
          } finally {
            busy = false;
          }
        }),
    );
  }
  button.onclick = async () => {
    if (!panel.hidden) {
      panel.hidden = true;
      return;
    }
    if (!get().g) return;
    panel.hidden = false;
    panel.textContent = '…';
    try {
      paint(await send('read'));
    } catch {
      panel.textContent = t('Unavailable', 'Недоступно');
    }
  };
  document.addEventListener('click', (e) => {
    if (!panel.contains(e.target) && !button.contains(e.target) && !e.composedPath().includes(panel))
      panel.hidden = true;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') panel.hidden = true;
  });
  setInterval(() => {
    const g = get().g;
    if (g && !g.bot && g.joined && !off && !document.hidden) send('read').catch(() => {});
  }, 1150);
}
