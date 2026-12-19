import { ticketButtons } from './port.js';
import { lang, icon } from './ui.js';
import { NAMES, random } from './engine.js';
import { sfx } from './effects.js';

const $ = (s) => document.querySelector(s);
const tr = (en, ru) => (lang === 'ru' ? ru : en);
const heading = tr('Ranked', 'Рейтинг');
const rankLabel = (n) =>
  n >= 1400 ? 'Supernova' : n >= 1200 ? 'Pulsar' : n >= 1050 ? 'Quasar' : n >= 950 ? 'Orbit' : 'Comet';
const pretty = (n) => (n >= 0 ? '+' : '') + n;
const safeTag = (v) => (/^P-[0-9A-F]{6}$/.test(v) ? v : 'Pilot');

export function arena({ profile, modal, post, get, enter, quit, action }) {
  let searching = false,
    requestId = 0,
    tick,
    clockEnd = 0,
    summary;
  const dialog = $('dialog');
  let fee = 3;
  let queueMode = 'ranked',
    search;
  const coinTitle = tr('Play for zecOrbit', 'Игра на zecOrbit');
  const api = (op) => post('league', { profile, op, fee, mode: queueMode, search });
  const resume = async () => {
    const seat = await post('league', { profile, op: 'cancel' });
    if (seat.matched) enter(seat);
    else location.reload();
  };
  $('#returnSeat').onclick = resume;
  $('#sprint span').textContent = tr('Star sprint', 'Спринт');
  $('#ranked span').textContent = heading;
  $('#ladder span').textContent = tr('Leaderboard', 'Лидеры');
  $('#events span').textContent = tr('Daily missions', 'Задания дня');
  $('#resign').textContent = tr('Resign', 'Сдаться');
  function refresh(data) {
    summary = data;
    $('#returnSeat').hidden = !data.resume || !!get()?.ranking;
    $('#returnSeat').textContent =
      tr('Resume · ', 'Вернуться в матч · ') + (data.mode === 'coins' ? 'zecOrbit' : heading);
    $('#rating').textContent = data.mine.rating + ' Elo';
    $('#eloBadge').setAttribute(
      'aria-label',
      tr('Your rating ', 'Твой рейтинг ') + data.mine.rating + ' Elo',
    );
    $('#quests').textContent = data.missions.filter((m) => m.count >= m.goal).length + ' / 3';
    $('#events').classList.toggle(
      'completed',
      data.missions.every((m) => m.count >= m.goal),
    );
    $('#balance').textContent = data.mine.coins;
  }
  async function status() {
    const data = await api('status');
    refresh(data);
    return data;
  }
  status().catch(() => {});
  const profileCard = (s) =>
    '<div class="rankcard">' +
    icon('cup') +
    '<div><b>' +
    safeTag(s.id) +
    '</b><small>' +
    rankLabel(s.rating) +
    ' · ' +
    s.games +
    ' ' +
    tr('ranked games', 'рейтинговых игр') +
    '</small></div><strong>' +
    s.rating +
    ' Elo</strong></div>';
  async function hub(events) {
    const id = ++requestId;
    const title = events ? tr('Daily missions', 'Задания дня') : tr('Leaderboard', 'Лидеры');
    modal(title, '<p>…</p>');
    try {
      const s = await status();
      if (id !== requestId || !dialog.open) return;
      let html = profileCard(s.mine);
      if (!events)
        html +=
          '<p class="sub">' +
          tr(
            'Start at 1000 Elo. Only ranked duels change it.',
            'Старт — 1000 Elo. Меняется только в режиме «Рейтинг».',
          ) +
          '</p>';
      if (events) {
        const m = s.missions[1];
        const titles = [
          tr('Complete a duel', 'Завершите дуэль'),
          tr('Capture ', 'Захватите ') + NAMES[m.target] + tr(' three times', ' три раза'),
          tr('Finish a ranked match', 'Завершите рейтинговый матч'),
        ];
        const left = Math.max(0, s.reset - Date.now());
        html +=
          '<p class="sub">' +
          tr('New missions at midnight in Astana', 'Смена заданий в полночь по Астане') +
          ' · ' +
          Math.floor(left / 3600000) +
          'h ' +
          (Math.floor(left / 60000) % 60) +
          'm</p>';
        html += s.missions
          .map(
            (x, i) =>
              '<div class="quest ' +
              (x.count === x.goal ? 'complete' : '') +
              '"><div><b>' +
              titles[i] +
              '</b><span>' +
              (x.count === x.goal ? '✓ ' : '') +
              '+' +
              x.reward +
              ' <img src="/logo.svg" alt="zecOrbit"></span></div><div><progress value="' +
              x.count +
              '" max="' +
              x.goal +
              '"></progress><small>' +
              x.count +
              '/' +
              x.goal +
              '</small></div></div>',
          )
          .join('');
        html +=
          '<p class="sub">' +
          tr(
            'zecOrbit are awarded automatically. Use them to unlock pilot suits. The target planet rotates daily.',
            'zecOrbit начисляются автоматически. На них можно открыть облики пилота. Целевая планета меняется каждый день.',
          ) +
          '</p><button class="minor" id="shop">' +
          tr('Pilot suits', 'Облики пилота') +
          '</button>';
      } else {
        html +=
          '<p class="sub">' +
          tr('Your rank', 'Место') +
          ' ' +
          (s.position ? '#' + s.position : '—') +
          ' · ' +
          tr('Win streak', 'Серия побед') +
          ' ' +
          s.mine.streak +
          ' · ' +
          tr('Best', 'Рекорд') +
          ' ' +
          s.mine.best +
          '</p>';
        html += s.board.length
          ? '<table class="board"><thead><tr><th>#</th><th>' +
            tr('Pilot', 'Пилот') +
            '</th><th>Elo</th><th>' +
            tr('W / D / L', 'В / Н / П') +
            '</th></tr></thead><tbody>' +
            s.board
              .map(
                (p, i) =>
                  '<tr class="' +
                  (p.name === s.mine.id ? 'self' : '') +
                  '"><td>' +
                  (i + 1) +
                  '</td><td>' +
                  safeTag(p.name) +
                  '</td><td>' +
                  p.rating +
                  '</td><td>' +
                  p.w +
                  ' / ' +
                  p.d +
                  ' / ' +
                  p.l +
                  '</td></tr>',
              )
              .join('') +
            '</tbody></table>'
          : '<p>' +
            tr(
              'No ranked results on this server yet. Play the first duel.',
              'На этом сервере ещё нет рейтинговых результатов. Сыграйте первую дуэль.',
            ) +
            '</p>';
        html +=
          '<p class="sub">' +
          tr(
            'Top 50 on this server. Only ranked duels affect Elo. Bot and friend matches are for practice.',
            'Топ-50 этого сервера. Только рейтинговые матчи меняют Elo. Дуэли с ботом и друзьями тренировочные.',
          ) +
          '</p>';
        if (!isLive()) html += '<button id="queueFromBoard" class="cta wide">' + heading + '</button>';
      }
      modal(title, html);
      if ($('#shop')) $('#shop').onclick = () => $('#coins').click();
      if ($('#queueFromBoard')) $('#queueFromBoard').onclick = begin;
    } catch {
      if (dialog.open)
        modal(
          title,
          '<p>' +
            tr('Server unavailable. Please retry.', 'Сервер недоступен. Повторите попытку.') +
            '</p>',
        );
    }
  }
  $('#events').onclick = () => hub(true);
  $('#ladder').onclick = () => hub(false);
  const isLive = () => get()?.ranking && !get().ranking.closed;
  async function begin() {
    if (searching) return;
    if (isLive()) return $('#resign').click();
    let data;
    try {
      data = await status();
    } catch {
      return modal(
        heading,
        '<p>' + tr('Connection failed. Try again.', 'Ошибка подключения. Попробуй ещё раз.') + '</p>',
      );
    }
    fee = 3;
    if (data.resume) {
      modal(
        heading,
        '<p>' +
          tr('Your entry has already been paid.', 'Вход уже оплачен.') +
          '</p><button class="cta wide" id="resume">' +
          tr('Resume duel', 'Вернуться в дуэль') +
          '</button>',
      );
      $('#resume').onclick = resume;
      return;
    }
    const info = tr(
      'Play for Elo and zecOrbit. Each pilot picks a personal entry. Your result appears on the leaderboard.',
      'Игра на Elo и zecOrbit. Каждый выбирает свой взнос. Результат попадёт в таблицу лидеров.',
    );
    modal(
      heading,
      (summary ? profileCard(summary.mine) : '') +
        '<p>' +
        info +
        '</p><p class="sub">' +
        tr(
          '120 seconds per round. Resigning costs Elo. On localhost, use another browser profile for your opponent.',
          'На раунд даётся 120 секунд. Сдача снижает Elo. Для игры на этом ПК запустите второй профиль браузера.',
        ) +
        '</p><p>' +
        tr('Entry on match · balance ', 'При подборе спишется вход · баланс ') +
        data.mine.coins +
        ' zecOrbit</p>' +
        ticketButtons(data.mine.coins, fee) +
        '<p class="sub">' +
        tr(
          'Win pays twice your entry. A draw returns it.',
          'Победа возвращает двойной вход, ничья — одинарный.',
        ) +
        '</p><button class="cta wide" id="find">' +
        icon('swords') +
        tr('Find opponent', 'Найти соперника') +
        '</button>',
    );
    $('#find').disabled = data.mine.coins < 3;
    if (data.mine.coins < 3)
      $('#find').textContent = tr('Earn 3 zecOrbit first', 'Сначала заработай 3 zecOrbit');
    document.querySelectorAll('[data-fee]').forEach(
      (b) =>
        (b.onclick = () => {
          fee = Number(b.dataset.fee);
          document.querySelectorAll('[data-fee]').forEach((x) => x.classList.toggle('chosen', x === b));
        }),
    );
    $('#find').onclick = () => startQueue('ranked');
  }
  function findCoins(n) {
    if (searching || isLive()) return;
    if (summary?.resume) return resume();
    fee = n;
    startQueue('coins');
  }
  function startQueue(mode) {
    if (searching) return;
    queueMode = mode;
    search = random(16);
    searching = true;
    const coins = mode === 'coins';
    modal(
      coins ? coinTitle : heading,
      '<div class="radar"><div></div></div><p id="range" role="status">' +
        tr('Seeking pilot…', 'Ищем пилота…') +
        '</p><p class="sub">' +
        (coins
          ? tr(
              'Only human pilots at your entry. 120 seconds per round. Cancelling before a match is free.',
              'Ищем игрока с тем же взносом. На ход 120 секунд. До подбора можно отменить без списания.',
            )
          : tr(
              'Only human opponents. The range widens every 10 seconds.',
              'Только живые игроки. Диапазон расширяется каждые 10 секунд.',
            )) +
        '</p><button class="minor" id="cancelQ">' +
        tr('Cancel', 'Отменить') +
        '</button>',
    );
    $('#cancelQ').onclick = () => dialog.close();
    poll(++requestId);
  }
  async function poll(seq) {
    if (!searching || seq !== requestId) return;
    try {
      const answer = await api('join');
      if (seq !== requestId || !searching) return;
      if (answer.matched) {
        searching = false;
        clearTimeout(tick);
        sfx('found');
        dialog.close();
        return enter(answer);
      }
      if (!answer.retry)
        $('#range').textContent =
          (queueMode === 'coins'
            ? tr('Entry ', 'Взнос ') + answer.fee + tr(' · Pot ', ' · Банк ') + answer.pool + ' zecOrbit'
            : answer.rating + ' ± ' + answer.range + ' Elo') +
          ' · ' +
          answer.seconds +
          ' ' +
          tr('sec', 'сек');
      tick = setTimeout(() => poll(seq), 1700);
    } catch {
      if (seq !== requestId || !searching) return;
      searching = false;
      modal(
        queueMode === 'coins' ? coinTitle : heading,
        '<p>' +
          tr(
            'Connection interrupted. Try again to resume.',
            'Соединение прервалось. Повторите поиск для возврата в матч.',
          ) +
          '</p>',
      );
    }
  }
  dialog.addEventListener('close', async () => {
    requestId++;
    if (!searching) return;
    searching = false;
    clearTimeout(tick);
    try {
      const response = await api('cancel');
      if (response.matched) enter(response);
    } catch {}
  });
  $('#ranked').onclick = begin;
  $('#resign').onclick = () => {
    modal(
      tr('Resign match?', 'Сдаться?'),
      '<p>' +
        (get()?.ranking?.mode === 'coins'
          ? tr(
              'You lose your entry. The opponent gets the pot of ',
              'Твой взнос сгорит. Соперник получит весь банк — ',
            ) +
            get().entry.pool +
            ' zecOrbit.'
          : tr('You lose Elo and your entry.', 'Ты потеряешь Elo и свой взнос.')) +
        '</p><button id="yesQuit" class="minor">' +
        tr('Resign', 'Подтвердить') +
        '</button>',
    );
    $('#yesQuit').onclick = async () => {
      $('#yesQuit').disabled = true;
      try {
        const state = await action('resign');
        dialog.close();
        render(state);
      } catch {
        $('#yesQuit').disabled = false;
      }
    };
  };
  function countdown() {
    const r = get()?.ranking;
    if (!r || r.closed) return;
    $('#ratedBar span').textContent =
      (r.mode === 'coins'
        ? tr('Pot ', 'Банк ') + get().entry.pool + ' zecOrbit'
        : safeTag(r.players[0].name) + ' vs ' + safeTag(r.players[1].name)) +
      ' · ' +
      Math.max(0, Math.ceil((clockEnd - Date.now()) / 1000)) +
      's';
  }
  setInterval(countdown, 1000);
  $('#sprint').onclick = async () => {
    const title = tr('Star sprint', 'Звёздный спринт');
    if (isLive())
      return modal(title, '<p>' + tr('Finish your duel first.', 'Сначала завершите дуэль.') + '</p>');
    modal(
      title,
      '<p>' +
        tr(
          'Pick the fleet with the biggest score margin against each visible rival. A tied planet gives neither side stars. Three puzzles, 30 seconds.',
          'Выбирайте флот с наибольшей разницей очков в вашу пользу. При равенстве на планете никто не получает звёзд. Три задачи, 30 секунд.',
        ) +
        '</p><div class="rankcard">' +
        icon('bolt') +
        '<b>' +
        (summary?.mine.daily.sprint
          ? tr('Reward collected · practice', 'Награда получена · тренировка')
          : tr('2 correct · +10 zecOrbit once a day', '2 верных ответа · +10 zecOrbit раз в день')) +
        '</b></div><button class="cta wide" id="runSprint">' +
        tr('Start sprint', 'Начать') +
        '</button>',
    );
    $('#runSprint').onclick = async () => {
      const seq = ++requestId;
      $('#runSprint').disabled = true;
      try {
        const { scenes, seconds } = await api('sprint');
        if (seq !== requestId) return;
        const until = Date.now() + seconds * 1000,
          answers = [];
        const fleet = (arr) => arr.map((x) => '<span>' + x + '</span>').join('');
        let timer;
        function renderScene() {
          const scene = scenes[answers.length];
          modal(
            title,
            '<div class="sprintHead"><strong>' +
              (answers.length + 1) +
              ' / 3</strong><span id="counter"></span></div><div class="lineup">' +
              NAMES.map((n, i) => '<span>' + n + '<br>★ ' + scene.values[i] + '</span>').join('') +
              '</div><div class="lineup rival">' +
              fleet(scene.rival) +
              '</div><p class="sub">' +
              tr(
                'Above is the rival. Pick your fleet below.',
                'Сверху флот соперника. Выберите свой флот.',
              ) +
              '</p>' +
              scene.options
                .map(
                  (m, i) =>
                    '<button class="lineup option" data-index="' + i + '">' + fleet(m) + '</button>',
                )
                .join(''),
          );
          $('.sprintHead span').textContent = Math.ceil((until - Date.now()) / 1000) + 's';
          document.querySelectorAll('.option').forEach(
            (b) =>
              (b.onclick = async () => {
                answers.push(Number(b.dataset.index));
                sfx('up', answers.length - 1, 2);
                if (answers.length < 3) return renderScene();
                clearInterval(timer);
                modal(title, '<p>…</p>');
                try {
                  const data = await post('league', { op: 'answers', choices: answers, profile });
                  if (seq !== requestId) return;
                  if (data.prize) sfx('coins');
                  const rows = data.scenes
                    .map(
                      (q, j) =>
                        '<tr><td>' +
                        (j + 1) +
                        '</td><td>' +
                        pretty(q.scores[answers[j]]) +
                        '</td><td>' +
                        q.options[q.answer].join('/') +
                        '</td><td>' +
                        pretty(q.scores[q.answer]) +
                        '</td></tr>',
                    )
                    .join('');
                  modal(
                    title,
                    '<div class="rankcard"><b>' +
                      data.count +
                      ' / 3</b><strong>+' +
                      data.prize +
                      ' zecOrbit</strong></div><table><tr><th>#</th><th>' +
                      tr('Margin', 'Итог') +
                      '</th><th>' +
                      tr('Best fleet', 'Лучший ход') +
                      '</th><th>Δ</th></tr>' +
                      rows +
                      '</table><p class="sub">' +
                      tr('New puzzles at midnight in Astana.', 'Новые задания в полночь по Астане.') +
                      '</p>',
                  );
                  status().catch(() => {});
                } catch {
                  modal(title, '<p>' + tr('Sprint expired.', 'Время вышло.') + '</p>');
                }
              }),
          );
        }
        renderScene();
        timer = setInterval(() => {
          if (seq !== requestId || !$('#counter')) {
            clearInterval(timer);
            return;
          }
          const left = Math.ceil((until - Date.now()) / 1000);
          $('#counter').textContent = left + 's';
          if (left <= 0) {
            clearInterval(timer);
            modal(title, '<p>' + tr('Time up. Try again!', 'Время вышло. Попробуйте снова!') + '</p>');
          }
        }, 200);
      } catch {
        if (seq === requestId)
          modal(title, '<p>' + tr('Sprint unavailable.', 'Спринт недоступен.') + '</p>');
      }
    };
  };
  let announced = false;
  function render(game) {
    const r = game.ranking;
    const coins = !!game.entry?.pool;
    $('#friend').classList.toggle('on', !game.bot && !r && !coins);
    $('#ranked').classList.toggle('on', !!r && !coins);
    $('#stakes').classList.toggle('on', coins);
    $('#returnSeat').hidden = true;
    const line = $('#payoutLine');
    line.hidden = !game.reward && !(coins && !game.joined);
    if (!line.hidden) {
      if (!game.reward)
        line.textContent =
          tr('Each pays ', 'Взнос с каждого ') +
          game.entry.fee +
          tr(' · Pot ', ' · Банк ') +
          game.entry.pool +
          ' zecOrbit · ' +
          tr('Waiting for player', 'Ждём игрока');
      else {
        const { fee, payout, award, net } = game.reward;
        line.innerHTML =
          '<b>' +
          tr('Match ', 'За матч ') +
          pretty(net) +
          ' zecOrbit</b><span>' +
          tr('Entry −', 'Взнос −') +
          fee +
          tr(' · Paid +', ' · Получено +') +
          payout +
          tr(' · Missions +', ' · Задания +') +
          (award - payout) +
          '</span>';
      }
    }
    $('#ratedBar').hidden = !r;
    $('#resign').hidden = !!r?.closed;
    if (r) {
      const rival = r.players[1 - game.seat];
      $('#other').textContent = safeTag(rival.name);
      $('.enemy .avatar').dataset.skin = rival.skin;
      clockEnd = Date.now() + r.seconds * 1000;
      countdown();
      if (r.closed) {
        const delta = game.reward?.change ?? 0;
        if (!coins) $('#rating').textContent = game.reward.rating + ' Elo';
        $('#ratedBar span').textContent = coins
          ? tr('Pot ', 'Банк ') +
            game.entry.pool +
            ' zecOrbit · ' +
            tr('Elo unchanged', 'Elo без изменений')
          : tr('Your rating ', 'Твой рейтинг ') +
            (game.reward.rating - delta) +
            ' → ' +
            game.reward.rating +
            ' Elo (' +
            pretty(delta) +
            ')';
        if (r.closed !== 'complete' && !announced) {
          const outcome =
            r.closed === 'cancelled'
              ? tr('Time expired · no change', 'Время вышло · без изменений')
              : r.winner === game.seat
                ? tr('Opponent forfeited', 'Соперник выбыл')
                : tr('Match forfeited', 'Поражение');
          modal(
            outcome,
            '<p>' +
              (coins
                ? pretty(game.reward.net) + ' zecOrbit · ' + tr('Elo unchanged', 'Elo без изменений')
                : pretty(delta) + ' Elo') +
              '</p><button class="cta wide" id="leaveRank">' +
              tr('Back to arena', 'На арену') +
              '</button>',
          );
          $('#leaveRank').onclick = quit;
          $('#close').onclick = quit;
          $('dialog').oncancel = (e) => {
            e.preventDefault();
            quit();
          };
        }
      }
    }
    if (game.reward && !announced) {
      announced = true;
      status().catch(() => {});
    }
  }
  return { render, begin, isLive, findCoins };
}
