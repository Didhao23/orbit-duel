import { random } from './engine.js';
import { icon, lang } from './ui.js';
import { worlds } from './art.js';
import { merkleRoot } from './merkle.js';
import { sfx, celebrate } from './effects.js';
const $ = (s) => document.querySelector(s),
  t = (en, ru) => (lang === 'ru' ? ru : en);
import { tiers, allowedTheme } from './items.js';
export const ticketButtons = (coins, selected) =>
  '<div class="fees">' +
  tiers
    .map(
      (n, i) =>
        '<button data-fee="' +
        n +
        '" ' +
        (coins < n ? 'disabled' : '') +
        ' class="' +
        (n === selected ? 'chosen' : '') +
        '">' +
        (coins < n ? icon('lock') : '') +
        '×' +
        n +
        '</button>',
    )
    .join('') +
  '</div>';
export function port({ post, profile, modal }) {
  const api = (op, data = {}) => post('deck', { op, profile, ...data });
  const dialog = $('dialog');
  const pending = 'admit.' + location.pathname + location.hash.slice(0, 33);
  function reserve() {
    const ticket = random(24);
    sessionStorage.setItem(pending, ticket);
    return ticket;
  }
  async function recover() {
    const ticket = sessionStorage.getItem(pending);
    if (!ticket) return null;
    const seat = await post('entry', { profile, ticket });
    if (!seat) clear();
    return seat;
  }
  function clear() {
    sessionStorage.removeItem(pending);
  }
  let deck,
    mode,
    play,
    chosen = 3,
    active = false;
  function update(data) {
    $('#balance').textContent = data.coins;
    if (data.skin)
      document.body.dataset.theme = allowedTheme(data, localStorage.starTheme)
        ? localStorage.starTheme
        : 'deep';
    if ($('.avatar') && data.skin) $('.avatar').dataset.skin = data.skin;
    if ($('#bankTotal')) $('#bankTotal').textContent = data.coins + ' zecOrbit';
    if (active && deck) {
      if (chosen > data.coins) chosen = 3;
      deck.querySelectorAll('[data-tier]').forEach((b) => {
        const n = Number(b.dataset.tier);
        b.disabled = data.coins < n;
        b.classList.toggle('selected', chosen === n && !b.disabled);
        b.querySelector('.ticketState').innerHTML = b.disabled ? icon('lock') : chosen === n ? '✓' : '';
      });
      $('#joinGame').disabled = chosen > data.coins;
      $('#joinGame').textContent =
        data.coins < 3
          ? t('Earn 3 zecOrbit', 'Заработай 3 zecOrbit')
          : t('Enter · ', 'Войти · ') + chosen + ' zecOrbit';
      $('#joinGame').hidden = data.coins < 3;
      $('#train').classList.toggle('primary', data.coins < 3);
      $('#goals').textContent =
        data.coins < 3
          ? t(
              'Earn ' + (3 - data.coins) + ' more to enter',
              'До входа не хватает ' + (3 - data.coins) + ' zecOrbit',
            )
          : t('Free activities', 'Бесплатные активности');
    }
  }
  async function refresh() {
    const u = await api('wallet');
    update(u);
    return u;
  }
  function error() {
    modal(
      t('Unavailable', 'Нет связи'),
      '<p>' +
        t(
          'Check the server, balance and room. Retry without paying twice.',
          'Проверь сервер, баланс и срок комнаты. Не оплачивай повторно.',
        ) +
        '</p>',
    );
  }
  async function drill() {
    modal(t('Flight school', 'Лётная школа'), '<p>…</p>');
    try {
      const d = await api('drill');
      if (!dialog.open) return;
      const row = (arr) => arr.map((v) => '<span>' + v + '</span>').join('');
      modal(
        t('Flight school', 'Лётная школа'),
        '<p>' +
          t(
            'Choose the fleet with the best score difference. The larger fleet wins that planet’s stars. Ties earn zero for both.',
            'Выбери флот с лучшей разницей очков. На каждой планете большее число забирает звёзды. При равенстве оба получают 0.',
          ) +
          '</p><div class="drill"><div><small>★</small>' +
          row(d.values) +
          '</div><div class="bad"><small>NOVA</small>' +
          row(d.rival) +
          '</div>' +
          d.options
            .map(
              (a, i) =>
                '<button data-quiz="' +
                i +
                '"><small>' +
                ['A', 'B', 'C'][i] +
                '</small>' +
                row(a) +
                '</button>',
            )
            .join('') +
          '</div><div id="quizResult" role="status">+3 zecOrbit</div>',
      );
      dialog.querySelectorAll('[data-quiz]').forEach(
        (b) =>
          (b.onclick = async () => {
            const all = [...dialog.querySelectorAll('[data-quiz]')];
            for (const q of all) q.disabled = true;
            try {
              const r = await api('answer', { index: Number(b.dataset.quiz), code: d.key });
              update(r);
              if (!dialog.open || !$('#quizResult')) return;
              all[r.answer].classList.add('correct');
              if (!r.award) b.classList.add('wrong');
              else celebrate();
              $('#quizResult').innerHTML =
                (r.award ? '+3 zecOrbit' : t('Best', 'Лучший ход') + ' · ' + ['A', 'B', 'C'][r.answer]) +
                '<p class="sub">' +
                r.scores.map((v, i) => ['A', 'B', 'C'][i] + ' ' + (v > 0 ? '+' : '') + v).join(' · ') +
                '</p><button class="minor" id="retryDrill">' +
                t('Again', 'Ещё задача') +
                '</button><button id="leaveDrill" class="minor">' +
                t('Back', 'Назад') +
                '</button>';
              $('#retryDrill').onclick = drill;
              $('#leaveDrill').onclick = () => dialog.close();
            } catch {
              error();
            }
          }),
      );
    } catch {
      error();
    }
  }
  async function checkBlock() {
    modal(
      t('Zcash field work', 'Сверка блока Zcash'),
      '<p>' + t('Building the transaction tree…', 'Собираем дерево транзакций…') + '</p>',
    );
    try {
      const data = await api('task'),
        root = await merkleRoot(data.ids);
      const u = await api('submit', { root });
      update(u);
      if (u.report.award) celebrate();
      if (!dialog.open) return;
      modal(
        'Zcash #' + data.height,
        '<p>' +
          (u.report.verified ? t('Roots match', 'Корни совпали') : t('Mismatch', 'Расхождение')) +
          ' · +' +
          u.report.award +
          ' zecOrbit</p><code>' +
          root +
          '</code><p>' +
          t(
            'A public consistency report is available on this game server. No ZEC is mined.',
            'Отчёт о сверке данных обозревателя доступен на этом сервере. Майнинга ZEC нет.',
          ) +
          '</p><a href="/reports" target="_blank" rel="noopener">JSON ↗</a>',
      );
    } catch {
      if (dialog.open) {
        modal(
          'Zcash',
          '<p>' +
            t(
              'Block unavailable. Flight school works offline.',
              'Блок недоступен. Лётная школа работает и без доступа к обозревателю.',
            ) +
            '</p><button class="minor" id="trainNow">' +
            t('Practice', 'Тренировка') +
            '</button>',
        );
        $('#trainNow').onclick = drill;
      }
    }
  }
  async function activities() {
    const u = await refresh();
    modal(
      'zecOrbit · ' + u.coins,
      '<p>' +
        t(
          'Game currency only. Cannot be purchased or redeemed for ZEC.',
          'Игровая валюта. Нельзя купить или вывести в ZEC.',
        ) +
        '</p><button id="freeDrill" class="minor">' +
        t('Flight school', 'Лётная школа') +
        ' +3</button><button class="minor" id="verifyFree">' +
        t('Check a block', 'Сверить блок') +
        ' +10</button><p><a href="/shop.html">' +
        t('Shop', 'Магазин') +
        ' ↗</a></p>',
    );
    $('#freeDrill').onclick = drill;
    $('#verifyFree').onclick = checkBlock;
  }
  function exit() {
    active = false;
    document.body.classList.remove('entering');
    deck?.remove();
    deck = null;
  }
  async function show(which, begin) {
    exit();
    active = true;
    mode = which;
    play = begin;
    document.body.classList.add('entering');
    deck = document.createElement('section');
    deck.id = 'entry';
    $('main').append(deck);
    const names = {
      voyage: t('Expedition', 'Экспедиция'),
      bot: t('Duel with Nova', 'Дуэль с NOVA'),
      friend: t('Invite a friend', 'Позвать друга'),
      guest: t('Accept invitation', 'Принять приглашение'),
    };
    const lead =
      mode === 'voyage'
        ? t('7 rounds · 12 worlds · solo flight', '7 раундов · 12 планет · одиночный полёт')
        : mode === 'bot'
          ? t('3 rounds · practice · no Elo', '3 раунда · тренировка · без Elo')
          : t('Entry charged when both pilots join', 'Списание при подключении обоих игроков');
    deck.innerHTML =
      '<div class="portLead"><div><h1>' +
      names[mode] +
      '</h1><p>' +
      lead +
      '</p></div><b><img src="/logo.svg" alt=""><span id="bankTotal">…</span></b></div>' +
      '<div class="ticketRow">' +
      tiers
        .map(
          (n, i) =>
            '<button class="ticket" data-tier="' +
            n +
            '" disabled><canvas class="scene" data-kind="' +
            [0, 1, 2, 0, 1][i] +
            '" data-world="' +
            [0, 1, 2, 4, 3][i] +
            '"></canvas><span class="ticketState"></span><b>×' +
            n +
            '</b><span>' +
            t('Entry ', 'Вход ') +
            n +
            '</span><strong>' +
            t('Win ', 'Победа ') +
            '+' +
            2 * n +
            '</strong></button>',
        )
        .join('') +
      '</div>' +
      '<div id="joinRow"><p>' +
      t(
        'Prices in zecOrbit. A win pays twice the entry. A draw returns it. A loss or leaving costs the entry.',
        'Цены в zecOrbit. За победу получишь двойную стоимость входа. При ничьей вернём вход, при поражении или выходе он сгорит.',
      ) +
      '</p><button class="cta" id="joinGame" disabled>…</button></div>' +
      '<h3 id="goals">' +
      t('Free activities', 'Бесплатные активности') +
      '</h3><div id="freeRow"><button id="train">' +
      icon('bolt') +
      '<span>' +
      t('Flight school', 'Лётная школа') +
      '</span><b>+3</b></button><button id="merkle">' +
      icon('shield') +
      '<span>' +
      t('Check a Zcash block', 'Сверить блок Zcash') +
      '</span><b>+10</b></button><button id="monitor">' +
      icon('link') +
      '<span>' +
      t('Wallet network', 'Сеть кошельков') +
      '</span></button></div><p class="note">' +
      t(
        'zecOrbit is earned through play. No purchase, transfer or cash-out.',
        'zecOrbit зарабатывается в игре. Без покупки, перевода или вывода в ZEC.',
      ) +
      '</p>';
    worlds(deck);
    deck.querySelectorAll('[data-tier]').forEach(
      (b) =>
        (b.onclick = async () => {
          chosen = Number(b.dataset.tier);
          sfx('found');
          try {
            await refresh();
          } catch {
            error();
          }
        }),
    );
    $('#train').onclick = drill;
    $('#merkle').onclick = checkBlock;
    $('#monitor').onclick = async () => {
      modal('Zcash · lightwalletd', '<p>…</p>');
      try {
        const d = await post('beacon', { profile });
        if (!dialog.open) return;
        modal(
          'Zcash · lightwalletd',
          '<p>' +
            t(
              'Regional observations of one provider from the game server.',
              'Наблюдения с сервера игры по трём регионам одного провайдера.',
            ) +
            '</p><table><tr><th>Host</th><th>' +
            t('Height', 'Высота') +
            '</th><th>Δ</th><th>ms</th></tr>' +
            d.results
              .map(
                (v) =>
                  '<tr><td>' +
                  v.host +
                  '</td><td>' +
                  (v.height ?? '—') +
                  '</td><td>' +
                  (v.behind ?? '—') +
                  '</td><td>' +
                  (v.ms ?? '—') +
                  '</td></tr>',
              )
              .join('') +
            '</table><p>' +
            new Date(d.at).toLocaleString() +
            '</p><a target="_blank" href="/observations" rel="noopener">JSON ↗</a>',
        );
      } catch {
        error();
      }
    };
    $('#joinGame').onclick = async () => {
      const fee = chosen;
      if (document.body.classList.contains('charging')) return;
      document.body.classList.add('charging');
      $('#joinGame').disabled = true;
      try {
        await play(fee);
      } catch {
        error();
        await refresh().catch(() => {});
      } finally {
        document.body.classList.remove('charging');
      }
    };
    try {
      await refresh();
    } catch {
      error();
    }
  }
  $('#earn').textContent = 'zecOrbit';
  const prev = $('#coins').onclick;
  $('#coins').onclick = () => {
    if (active || !prev) activities().catch(error);
    else prev();
  };
  dialog.addEventListener('close', () => {
    if (active) refresh().catch(() => {});
  });
  addEventListener('pageshow', (event) => {
    if (event.persisted) refresh().catch(() => {});
  });
  addEventListener('focus', () => {
    if (active) refresh().catch(() => {});
  });
  return { show, exit, refresh, api, activities, drill, reserve, recover, clear };
}
