import { celebrate } from './effects.js';
import qrcode from './qr.js';
import { merkleRoot } from './merkle.js';
import { random } from './engine.js';

export function extras({ modal, lang, get, post, copy }) {
  const $ = (s) => document.querySelector(s);
  const tr = (en, ru) => (lang === 'ru' ? ru : en);
  const profile = (localStorage.orbitProfile ||= random(24));
  $('dialog').addEventListener('close', () => {
    version++;
  });
  const names = { ice: 'Ice', solar: 'Solar', orchid: 'Orchid', aurora: 'Aurora' };
  const price = { ice: 0, solar: 10, orchid: 20, aurora: 30 };
  const coin = '<img class="coin" src="/logo.svg" alt="">';
  let wallet,
    initialized = false,
    version = 0;
  const call = (path, op, more = {}) => {
    const { access } = get();
    return post(path, {
      op,
      id: access.id,
      key: access.key,
      ...(path === 'relay' ? { profile } : { lang }),
      ...more,
    });
  };
  const relay = (op, more) => call('relay', op, more);
  const coachText = tr('AI coach', 'ИИ-тренер');
  function walletHint() {
    return typeof window.zc?.version === 'function'
      ? '<p class="tiny">' +
          tr(
            'Zillions-compatible provider detected. Network unknown. Use only a testnet build.',
            'Обнаружен провайдер Zillions. Сеть неизвестна. Для оплаты нужна тестовая сборка.',
          ) +
          '</p>'
      : '<p class="tiny">' +
          tr(
            'Zillions Keychain needs a testnet build. No wallet access requested.',
            'Для Zillions Keychain нужна тестовая сборка. Игра не запрашивает доступ к кошельку.',
          ) +
          '</p>';
  }
  $('#coach span').textContent = coachText;
  $('#earn').textContent = tr('Earn', 'Заработать');
  $('#coins').title = tr('Orbit coins · Check a block', 'Монеты Orbit · Проверить блок');
  $('#coins').onclick = () => openFarm();
  $('#coach').onclick = () => openCoach();
  function apply(data) {
    wallet = data;
    $('#balance').textContent = wallet.coins;
    $('.avatar').dataset.skin = wallet.skin;
  }
  function render(final) {
    if (!initialized) {
      initialized = true;
      relay('wallet')
        .then((data) => {
          if (!wallet) apply(data);
        })
        .catch(() => {});
    }
    const coach = $('#coach');
    if (final) $('.console').insertBefore(coach, $('#lock'));
    else if (coach.parentElement !== $('footer')) $('footer').insertBefore(coach, $('#proof'));
  }
  function panel(title, body) {
    modal(title, '<section class="extra">' + body + '<div class="notice" role="status"></div></section>');
  }
  function pending(text) {
    const status = $('.notice');
    if (status) status.textContent = text;
    $$('.extra button').forEach((b) => (b.disabled = true));
  }
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  function fail(note) {
    const status = $('.notice');
    if (status) {
      status.textContent = note;
      status.classList.add('bad');
    }
    $$('.extra button').forEach((b) => (b.disabled = false));
  }
  async function openFarm() {
    if (!get().g) return;
    const seq = ++version;
    panel(tr('Orbit coins', 'Монеты Orbit'), '<p>' + tr('Loading…', 'Загрузка…') + '</p>');
    try {
      const data = await relay('wallet');
      if (seq === version) farm(data);
    } catch {
      fail(
        tr(
          'Check the game server. Open the updated app on port 3031.',
          'Проверьте сервер. Обновлённая версия работает на порту 3031.',
        ),
      );
    }
  }
  function farm(data) {
    apply(data);
    const archived = get().g.source === 'archive',
      report = data.report;
    const verified = report?.verified;
    const title = tr('Orbit coins', 'Монеты Orbit');
    let html =
      '<div class="bank">' +
      coin +
      '<b>' +
      data.coins +
      '</b><small>' +
      tr('Game coins • no cash value', 'Игровые монеты • без вывода') +
      '</small></div>';
    html += '<h3>' + tr('Zcash block check', 'Проверка блока Zcash') + '</h3>';
    if (report) {
      html +=
        '<div class="relayResult"><b class="' +
        (verified ? 'success' : 'bad') +
        '">' +
        (verified ? '✓ ' + tr('Roots match', 'Корни совпали') : tr('Mismatch', 'Расхождение')) +
        '</b>' +
        ' · +' +
        report.award +
        ' ' +
        coin +
        '<p>#' +
        report.height +
        ' · ' +
        tr('Transactions', 'Транзакции') +
        ' ' +
        report.transactions +
        '</p>' +
        '<details><summary>Merkle root</summary><code>' +
        report.root +
        '</code></details></div>' +
        '<small>' +
        tr('New task next match.', 'Следующее задание в новом матче.') +
        '</small>';
    } else if (archived) {
      html +=
        '<p>' +
        tr(
          'Saved map. Start a match online to earn coins.',
          'Архивная карта. Начните матч с доступом к сети, чтобы заработать монеты.',
        ) +
        '</p>';
    } else {
      html +=
        '<p>' +
        tr(
          'Rebuild a Merkle root from public transaction IDs. Compare it with Blockchair and publish a consistency report. One new block per match.',
          'Пересчитайте корень дерева из открытых ID транзакций. Игра сверит его с Blockchair и опубликует отчёт. Один новый блок за матч.',
        ) +
        '</p>' +
        '<button class="cta wide" id="scan">' +
        tr('Check a block', 'Проверить блок') +
        ' · +10 ' +
        coin +
        '</button>';
    }
    html +=
      '<h3>' +
      tr('Pilot suits', 'Облики пилота') +
      '</h3><div class="closet">' +
      Object.keys(names)
        .map(
          (k) =>
            '<button data-suit="' +
            k +
            '" class="' +
            (data.skin === k ? 'active' : '') +
            '"><canvas class="avatar" data-skin="' +
            k +
            '"></canvas>' +
            names[k] +
            '<small>' +
            (data.skin === k
              ? '✓'
              : data.skins.includes(k)
                ? tr('Equip', 'Надеть')
                : coin + ' ' + price[k]) +
            '</small></button>',
        )
        .join('') +
      '</div>';
    html +=
      '<p class="tiny">' +
      tr(
        'Local pilot only. No effect on points. No ZEC mining.',
        'Облик виден вам. На счёт не влияет. Здесь нет майнинга ZEC.',
      ) +
      '</p>' +
      '<a href="/reports" target="_blank" rel="noopener">' +
      tr('Public reports', 'Публичные отчёты') +
      ' · JSON ↗</a>';
    panel(title, html);
    const seq = ++version;
    $$('.closet button').forEach((b) => {
      const k = b.dataset.suit,
        cv = b.querySelector('canvas');
      cv.width = cv.height = 18;
      cv.getContext('2d').drawImage($('.avatar'), 0, 0);
      b.onclick = async () => {
        if (!data.skins.includes(k) && data.coins < price[k])
          return fail(
            tr('Earn more coins by checking a block.', 'Проверьте ещё один блок, чтобы накопить монеты.'),
          );
        pending('…');
        try {
          const d = await relay('skin', { skin: k });
          if (seq === version) farm(d);
        } catch {
          fail(tr('Unable to equip.', 'Не удалось сменить облик.'));
        }
      };
    });
    if ($('#scan'))
      $('#scan').onclick = async () => {
        pending(tr('Reading public Zcash transactions…', 'Получаем транзакции Zcash…'));
        try {
          const task = await relay('task');
          const root = await merkleRoot(task.ids);
          if (seq === version)
            pending('#' + task.height + ' · ' + tr('Comparing roots…', 'Сверяем корни…'));
          const data = await relay('submit', { root });
          if (data.report?.award) celebrate();
          apply(data);
          if (seq === version) farm(data);
        } catch {
          if (seq === version)
            fail(
              tr(
                'Unable to check this block. Retry when online.',
                'Не удалось проверить блок. Повторите при доступе к сети.',
              ),
            );
        }
      };
  }
  async function openCoach(op = 'preview') {
    const seq = ++version;
    if (!get().g || get().g.rounds.length < 3) {
      panel(
        coachText,
        '<p>' +
          tr(
            'Finish all three rounds first. Inspect your best alternative for free, then optionally request a personalized Overpay review. No in-match hints.',
            'Сначала сыграйте три раунда. После матча можно бесплатно сравнить ходы и отдельно заказать персональный разбор через Overpay. Во время матча подсказок нет.',
          ) +
          '</p>' +
          walletHint() +
          '<a target="_blank" rel="noopener" href="/guide.html">' +
          tr('Test payment guide (RU)', 'Как провести тестовый платёж') +
          ' ↗</a>',
      );
      return;
    }
    if (op === 'preview')
      panel(
        coachText,
        '<p>' + tr('Comparing 91 fleets per round…', 'Сравниваем 91 вариант на раунд…') + '</p>',
      );
    pending(tr('Checking status…', 'Проверяем статус…'));
    try {
      const result = await call('coach', op);
      if (seq !== version) return;
      const { rows, enabled, amount, state, text, uri } = result;
      const key = rows.reduce((a, b) => (a.best.gain >= b.best.gain ? a : b));
      let html =
        '<div class="coachTag">' + tr('FREE · LOCAL ANALYSIS', 'БЕСПЛАТНО · ЛОКАЛЬНЫЙ РАСЧЁТ') + '</div>';
      html +=
        '<h3>' +
        tr('Round ', 'Раунд ') +
        key.round +
        ' · ' +
        tr('Margin', 'Разница очков') +
        ' +' +
        key.best.gain +
        '</h3>';
      html += '<div class="replayGrid"><div></div><div>Terra</div><div>Ignis</div><div>Vesper</div>';
      for (const [name, arr] of [
        [tr('Stars', 'Звёзды'), key.values],
        [tr('Rival', 'Соперник'), key.rival],
        [tr('You', 'Вы'), key.mine],
        [tr('Alternative', 'Вариант'), key.best.fleet],
      ]) {
        html += '<div>' + name + '</div>' + arr.map((x) => '<div>' + x + '</div>').join('');
      }
      html +=
        '</div><p>' +
        tr(
          'Against the same rival fleet, the round score would change from ',
          'При том же ходе соперника счёт раунда изменился бы с ',
        ) +
        key.actual.join(' : ') +
        tr(' to ', ' на ') +
        key.best.score.join(' : ') +
        '.</p>';
      html += '<h3>Overpay · ' + tr('AI coach', 'ИИ-тренер') + '</h3>' + walletHint();
      if (!enabled)
        html +=
          '<p>' +
          tr(
            'Offline preview. No AI request or payment. Enable Overpay and a testnet wallet on the server.',
            'Предпросмотр. Запрос к ИИ и оплата отключены. Подключите Overpay и тестовый кошелёк на сервере.',
          ) +
          '</p>';
      else if (state === 'done') html += '<div id="analysis"></div><p class="sub" id="usage"></p>';
      else if (state === 'preview')
        html +=
          '<div class="coachTag">' +
          tr('TESTNET · UP TO $0.05 IN MERCHANT CREDITS', 'TESTNET · ДО $0,05 КРЕДИТОВ ПРОДАВЦА') +
          '</div><p>' +
          tr(
            'After payment the server sends revealed fleets, prices and points to Overpay. No names, keys or payment data. Keep this session open.',
            'После оплаты сервер передаст в Overpay открытые ходы, цены и очки. Без имён, ключей и данных оплаты. Не закрывайте матч.',
          ) +
          '</p>' +
          '<button id="invoice" class="cta wide">' +
          tr('Request invoice', 'Создать счёт') +
          ' · ' +
          amount +
          ' TAZ</button>';
      else if (state === 'waiting')
        html +=
          '<p>' +
          tr(
            'Zcash testnet only. Send once, then wait for 3 confirmations. Stay in this match.',
            'Только тестовая сеть Zcash. Отправьте один платёж, дождитесь 3 подтверждений. Оставайтесь в этом матче.',
          ) +
          '</p>' +
          '<p class="sub">' +
          (result.method === 'manual'
            ? tr(
                'The seller must verify your memo in their wallet.',
                'Продавец подтверждает memo вручную в кошельке.',
              )
            : tr(
                'The server checks incoming notes through zecd.',
                'Сервер проверяет поступление через zecd.',
              )) +
          ' · ' +
          Math.max(0, Math.floor((result.expires - Date.now()) / 60000)) +
          ' min</p>' +
          '<canvas id="qrpay"></canvas><strong>' +
          amount +
          ' TAZ</strong>' +
          (result.memo
            ? '<p>' +
              tr(
                'Required memo · merchant verifies in wallet',
                'Обязательное memo · проверяет продавец в кошельке',
              ) +
              '</p><code id="paymentMemo"></code><button class="minor" id="copyMemo">' +
              tr('Copy memo', 'Скопировать memo') +
              '</button>'
            : '') +
          '<details><summary>ZIP 321</summary><code id="uri"></code></details><button class="minor" id="copyAddress">' +
          tr('Copy address', 'Скопировать адрес') +
          '</button><button id="copyURI" class="minor">' +
          tr('Copy ZIP 321', 'Скопировать ZIP 321') +
          '</button>' +
          '<button id="checkPay" class="minor">' +
          tr('Check payment', 'Проверить платёж') +
          '</button>';
      else
        html +=
          '<p>' +
          tr('Payment confirmed. Waiting for Overpay.', 'Оплата подтверждена. Ждём Overpay.') +
          '</p><button id="checkPay" class="minor">' +
          tr('Get report', 'Получить разбор') +
          '</button>';
      html +=
        '<p class="sub"><a href="/guide.html" target="_blank" rel="noopener">' +
        tr('Test payment guide (RU)', 'Инструкция по оплате в тестовой сети') +
        ' ↗</a></p>';
      panel(coachText, html);
      if ($('#usage') && result.usage)
        $('#usage').textContent =
          'Overpay · ' +
          result.usage.model +
          (result.usage.usd === null ? '' : ' · USD ' + result.usage.usd.toFixed(6));
      if ($('#analysis')) $('#analysis').textContent = text;
      if ($('#invoice')) $('#invoice').onclick = () => openCoach('invoice');
      if ($('#checkPay')) $('#checkPay').onclick = () => openCoach('check');
      if ($('#uri')) {
        $('#uri').textContent = uri;
        if ($('#paymentMemo')) {
          $('#paymentMemo').textContent = result.memo;
          $('#copyMemo').onclick = (e) => copy(result.memo, e.currentTarget);
        }
        $('#copyAddress').onclick = (e) => copy(uri.split('?')[0].slice(6), e.currentTarget);
        const qr = qrcode(0, 'M');
        qr.addData(uri, 'Byte');
        qr.make();
        const canvas = $('#qrpay'),
          n = qr.getModuleCount(),
          size = 4;
        canvas.width = canvas.height = (n + 8) * size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'black';
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++)
            if (qr.isDark(y, x)) ctx.fillRect((x + 4) * size, (y + 4) * size, size, size);
        $('#copyURI').onclick = (e) => copy(uri, e.currentTarget);
      }
    } catch {
      if (seq === version)
        fail(
          tr(
            'Service unavailable. Do not pay again. Check the original order.',
            'Сервис недоступен. Не платите повторно. Проверьте исходный заказ.',
          ),
        );
    }
  }
  return { render, profile };
}
