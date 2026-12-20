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
  const arcadeLink = document.createElement('a');
  arcadeLink.href = '/arcade.html';
  arcadeLink.id = 'arcadeLink';
  arcadeLink.innerHTML = icon('pad') + '<span>' + t('Arcade', 'Аркада') + '</span>';
  if (document.body.classList.contains('arcade')) {
    arcadeLink.classList.add('on');
    arcadeLink.setAttribute('aria-current', 'page');
  }
  $('#shopLink').before(arcadeLink);
  const elo = document.createElement('button');
  elo.id = 'eloBadge';
  elo.title = t(
    'Your rating · Only ranked games affect Elo',
    'Твой рейтинг · Elo меняется только в рейтинговой игре',
  );
  elo.innerHTML = icon('cup') + '<strong id="rating">… Elo</strong>';
  $('#coins').before(elo);
  function displayRating(n) {
    $('#rating').textContent = n + ' Elo';
    elo.setAttribute('aria-label', t('Your rating ', 'Твой рейтинг ') + n + ' Elo');
  }
  const stats = async () => {
    const data = await post('league', { profile, op: 'status' });
    displayRating(data.mine.rating);
    return data;
  };
  if (!$('#ladder')) stats().catch(() => {});
  elo.onclick = async () => {
    if ($('#ladder')) return $('#ladder').click();
    const title = t('Your rating', 'Твой рейтинг');
    modal(title, '<p>…</p>');
    try {
      const { mine, position } = await stats();
      if (!dialog.open) return;
      modal(
        title,
        '<div class="rankcard">' +
          icon('cup') +
          '<div><b>' +
          t('Ranked duels', 'Рейтинговые дуэли') +
          '</b><small>' +
          t('Place ', 'Место ') +
          (position ? '#' + position : '—') +
          '</small></div><strong>' +
          mine.rating +
          ' Elo</strong></div><p>' +
          t('Wins ', 'Побед ') +
          mine.w +
          t(' · Draws ', ' · Ничьих ') +
          mine.d +
          t(' · Losses ', ' · Поражений ') +
          mine.l +
          '</p><p class="sub">' +
          t(
            'Start at 1000 Elo. Only ranked duels change your rating. Coin duels, friendly games and expeditions do not affect it.',
            'Начальный рейтинг — 1000 Elo. Он меняется только в режиме «Рейтинг». Дуэли на zecOrbit, игры с другом и экспедиции на него не влияют.',
          ) +
          '</p><a href="/index.html">' +
          t('Go to duels', 'К дуэлям') +
          ' ↗</a>',
      );
    } catch {
      error();
    }
  };
  const pending =
    'admit.' +
    location.pathname +
    (location.pathname === '/arcade.html' ? location.search.slice(0, 32) : location.hash.slice(0, 33));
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
    lockedFee = 0,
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
      const pool = mode === 'coins' || mode === 'coinGuest';
      if (lockedFee) chosen = lockedFee;
      else if (chosen > data.coins) chosen = 3;
      deck.querySelectorAll('[data-tier]').forEach((b) => {
        const n = Number(b.dataset.tier);
        b.disabled = data.coins < n || (!!lockedFee && lockedFee !== n);
        b.classList.toggle('selected', chosen === n && !b.disabled);
        b.querySelector('.ticketState').innerHTML = b.disabled ? icon('lock') : chosen === n ? '✓' : '';
      });
      const short = Math.max(0, (lockedFee || 3) - data.coins);
      $('#joinGame').disabled = !!short || document.body.classList.contains('charging');
      $('#joinGame').textContent =
        mode === 'coins'
          ? t('Find opponent', 'Найти соперника')
          : t('Enter · ', 'Войти · ') + chosen + ' zecOrbit';
      $('#joinGame').hidden = !!short;
      if (pool) {
        $('#myFee').textContent = $('#theirFee').textContent = chosen;
        $('#totalPot').textContent = 2 * chosen + ' zecOrbit';
        $('#netWin').textContent =
          t('Net win +', 'При победе +') +
          chosen +
          t(' · draw 0 · defeat −', ' · ничья 0 · проигрыш −') +
          chosen;
        if ($('#privateGame')) {
          $('#privateGame').hidden = !!short;
          $('#privateGame').disabled = !!short || document.body.classList.contains('charging');
        }
      }
      $('#train').classList.toggle('primary', !!short);
      $('#goals').textContent = short
        ? t('Earn ' + short + ' more to enter', 'До входа не хватает ' + short + ' zecOrbit')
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
  async function show(which, begin, fixedFee = 0) {
    exit();
    active = true;
    mode = which;
    lockedFee = fixedFee;
    const pool = mode === 'coins' || mode === 'coinGuest';
    play = begin;
    document.body.classList.add('entering');
    deck = document.createElement('section');
    deck.id = 'entry';
    $('main').append(deck);
    const names = {
      voyage: t('Expedition', 'Экспедиция'),
      ring: t('Ring wrestling', 'Борьба на ринге'),
      race: t('Orbital slalom', 'Орбитальный слалом'),
      bot: t('Duel with Nova', 'Дуэль с NOVA'),
      friend: t('Invite a friend', 'Позвать друга'),
      coins: t('Play for zecOrbit', 'Игра на zecOrbit'),
      coinGuest: t('Private zecOrbit duel', 'Дуэль на zecOrbit'),
      guest: t('Accept invitation', 'Принять приглашение'),
    };
    const lead =
      mode === 'ring'
        ? t('Read Nova’s stance · first to 3 points', 'Читай стойку NOVA · до 3 очков')
        : mode === 'race'
          ? t('12 gates · 3 shields · increasing speed', '12 ворот · 3 щита · скорость растёт')
          : pool
            ? t('3 rounds · human opponent · no Elo change', '3 раунда · живой соперник · без изменения Elo')
            : mode === 'voyage'
              ? t('7 rounds · 12 worlds · solo flight', '7 раундов · 12 планет · одиночный полёт')
              : mode === 'bot'
                ? t('3 rounds · practice · no Elo', '3 раунда · тренировка · без Elo')
                : t('Entry charged when both pilots join', 'Списание при подключении обоих игроков');
    deck.innerHTML =
      '<div class="portLead"><div><h1>' +
      names[mode] +
      '</h1><p>' +
      lead +
      (mode === 'voyage'
        ? '<a class="duelLink" href="/index.html?mode=coins">' +
          t('Play for zecOrbit', 'Играть на zecOrbit') +
          ' ↗</a>'
        : '') +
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
            (pool ? t('Pot ', 'Банк ') : t('Win +', 'Победа +')) +
            2 * n +
            '</strong></button>',
        )
        .join('') +
      '</div>' +
      (pool
        ? '<div class="potMath"><div><small>' +
          t('Your entry', 'Твой взнос') +
          '</small><strong id="myFee"></strong></div><i>+</i><div><small>' +
          t('Opponent', 'Соперник') +
          '</small><strong id="theirFee"></strong></div><i>=</i><div><small>' +
          t('Winner takes', 'Победитель получает') +
          '</small><strong id="totalPot"></strong></div></div>'
        : '') +
      '<div id="joinRow">' +
      (pool
        ? '<p><b id="netWin"></b><br>' +
          (lockedFee
            ? t(
                'This invitation fixes the tier. Both pay on acceptance.',
                'Взнос указан в приглашении. Спишем у обоих после твоего входа.',
              )
            : t(
                'Match by equal entry. You only pay when both players join.',
                'Равные взносы. Спишем монеты только при подключении обоих.',
              )) +
          '</p>'
        : '<p>' +
          t(
            'Prices in zecOrbit. A win pays twice the entry. A draw returns it. A loss or leaving costs the entry.',
            'Цены в zecOrbit. За победу получишь двойную стоимость входа. При ничьей вернём вход, при поражении или выходе он сгорит.',
          ) +
          '</p>') +
      (mode === 'coins'
        ? '<div class="potButtons"><button class="minor" id="privateGame" disabled>' +
          t('Invite a friend', 'Позвать друга') +
          '</button>'
        : '') +
      '<button class="cta" id="joinGame" disabled>…</button>' +
      (mode === 'coins' ? '</div>' : '') +
      '</div>' +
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
        'Earn zecOrbit in the game. No purchase or cash-out.',
        'Зарабатывай zecOrbit в игре. Покупки и вывода в ZEC нет.',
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
    const enter = async (privateGame = false) => {
      const fee = chosen;
      if (document.body.classList.contains('charging')) return;
      document.body.classList.add('charging');
      $('#joinGame').disabled = true;
      if ($('#privateGame')) $('#privateGame').disabled = true;
      try {
        await play(fee, privateGame);
      } catch {
        error();
        await refresh().catch(() => {});
      } finally {
        document.body.classList.remove('charging');
        if (active) refresh().catch(() => {});
      }
    };
    $('#joinGame').onclick = () => enter();
    if ($('#privateGame')) $('#privateGame').onclick = () => enter(true);
    if (pool) deck.classList.add('coinLobby');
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
    if (event.persisted) {
      refresh().catch(() => {});
      stats().catch(() => {});
    }
  });
  addEventListener('focus', () => {
    if (active) refresh().catch(() => {});
    stats().catch(() => {});
  });
  return { show, exit, refresh, api, activities, drill, reserve, recover, clear };
}
