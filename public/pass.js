import qrcode from './qr.js';
let version = 0;
export async function showPass({ modal, post, copy, profile, access, lang, update, start }) {
  const ru = lang === 'ru',
    t = (a, b) => (ru ? b : a),
    $ = (s) => document.querySelector(s);
  const title = t('Recon + AI pilot', 'Разведка + ИИ-пилот');
  const seq = ++version;
  const guide =
    '<p class="sub"><a target="_blank" href="/guide.html" rel="noopener">' +
    t('Testnet setup (RU)', 'Как настроить оплату') +
    ' ↗</a></p>';
  async function run(op) {
    modal(title, '<p>' + t('Checking the order…', 'Проверяем заказ…') + '</p>');
    try {
      const d = await post('pass', { op, lang, profile, ...access });
      update(d);
      if (seq !== version || !$('dialog').open) return;
      const g = d.game;
      let html = '<div class="coachTag">ZCASH TESTNET · ' + d.amount + ' TAZ</div>';
      if (g.pass) {
        html +=
          '<h3>' +
          t('Recon online', 'Разведка активна') +
          '</h3><p>' +
          t(
            'Exact past bids are in the log. Click a pink range marked + to reveal one enemy bid per round. Warp, Royal and Gold Rush are unlocked on this profile.',
            'Точные ставки открыты в журнале. Нажми на розовый диапазон с плюсом, чтобы узнать одну ставку за раунд. Варп, Царь и Золотая пыль открыты для этого профиля.',
          ) +
          '</p>';
        if (g.plan) {
          html +=
            '<p>Overpay · <span id="model"></span></p><p>' +
            t('Target columns', 'Целевые колонки') +
            ' · ' +
            g.plan.map((i) => i + 1).join(' → ') +
            '</p>';
          if (g.current)
            html +=
              '<button class="cta wide" id="autopilot">' +
              t('Engage AI pilot', 'Запустить ИИ-пилота') +
              '</button>';
        } else if (d.state === 'done') {
          html +=
            '<p>' +
            t(
              'The model returned an invalid flight plan. Recon is active. Do not pay again.',
              'Модель вернула неверный план. Разведка работает. Не плати повторно.',
            ) +
            '</p>';
        } else
          html +=
            '<p>' +
            t(
              'Payment accepted. Retrieve your plan with the same order.',
              'Платёж принят. Запроси план по тому же заказу.',
            ) +
            '</p><button class="minor" id="checkPay">' +
            t('Get flight plan', 'Получить план') +
            '</button>';
      } else if (d.state === 'waiting') {
        html +=
          '<p>' +
          t(
            'Send once from Buyer to Seller. Verify the address, amount and memo. Wait for 3 confirmations.',
            'Отправь один раз с Buyer на Seller. Сверь адрес, сумму и memo. Дождись 3 подтверждений.',
          ) +
          '</p><canvas id="qrpay"></canvas><strong>' +
          d.amount +
          ' TAZ</strong><p class="sub">' +
          Math.max(0, Math.floor((d.expires - Date.now()) / 60000)) +
          ' min · ' +
          (d.method === 'manual'
            ? t('Seller verifies the receipt manually', 'Продавец подтверждает поступление вручную')
            : 'zecd') +
          '</p>' +
          (d.memo
            ? '<code id="paymentMemo"></code><button class="minor" id="copyMemo">' +
              t('Copy memo', 'Скопировать memo') +
              '</button>'
            : '') +
          '<button id="copyAddress" class="minor">' +
          t('Copy address', 'Скопировать адрес') +
          '</button><details><summary>ZIP 321</summary><code id="uri"></code></details><button class="cta wide" id="checkPay">' +
          t('Check payment', 'Проверить платёж') +
          '</button>';
      } else {
        html +=
          '<h3>' +
          t('One pass for this expedition', 'Один пропуск на экспедицию') +
          '</h3><p>' +
          t(
            'Reveal the enemy’s exact history and scan one hidden planet before each move. Start or pause automated play. Overpay picks priorities for all seven sectors. Local calculations assign the fleet using visible information.',
            'Открой точные ставки врага в журнале и сканируй одну скрытую планету перед каждым ходом. ИИ через Overpay выбирает приоритеты семи секторов, локальный расчёт распределяет флот по видимым данным. Автопилот можно остановить.',
          ) +
          '</p><p>' +
          t(
            'Keep two premium reactions and a gold theme in this browser profile. No ranked advantage.',
            'Две редкие эмоции и золотое оформление сохранятся в профиле. В рейтинге нет разведки и автопилота.',
          ) +
          '</p>';
        if (!g.current)
          html +=
            '<p>' +
            t('Start a new expedition to use a pilot.', 'Для запуска пилота начни новую экспедицию.') +
            '</p>';
        else if (!d.enabled)
          html +=
            '<p>' +
            t(
              'Payment service disabled. For test payments launch Start-Coach.cmd in the updated project and start a new match on port 3032.',
              'Приём TAZ выключен. Для тестового платежа запусти Start-Coach.cmd из новой версии и начни матч на порту 3032.',
            ) +
            '</p>';
        else
          html +=
            '<p class="sub">' +
            t(
              'Once confirmed, one model request may use up to $0.05 in real seller credits. Only planet rules and rewards are shared. Stay in this room.',
              'После подтверждения один запрос модели может потратить до $0,05 кредитов продавца. Модели отправляются правила и награды планет. Не покидай матч.',
            ) +
            '</p><button class="cta wide" id="invoice">' +
            t('Create invoice', 'Создать счёт') +
            ' · ' +
            d.amount +
            ' TAZ</button>';
      }
      modal(title, '<section class="extra">' + html + guide + '</section>');
      if ($('#model'))
        $('#model').textContent =
          (d.usage?.model || 'AI') + (d.usage?.usd != null ? ' · USD ' + d.usage.usd.toFixed(6) : '');
      if ($('#autopilot')) $('#autopilot').onclick = start;
      if ($('#invoice')) $('#invoice').onclick = () => run('invoice');
      if ($('#checkPay')) $('#checkPay').onclick = () => run('check');
      if ($('#uri')) {
        $('#uri').textContent = d.uri;
        if ($('#paymentMemo')) {
          $('#paymentMemo').textContent = d.memo;
          $('#copyMemo').onclick = (e) => copy(d.memo, e.currentTarget);
        }
        $('#copyAddress').onclick = (e) => copy(d.uri.split('?')[0].slice(6), e.currentTarget);
        const qr = qrcode(0, 'M');
        qr.addData(d.uri, 'Byte');
        qr.make();
        const canvas = $('#qrpay'),
          n = qr.getModuleCount(),
          c = canvas.getContext('2d');
        canvas.width = canvas.height = 4 * (n + 8);
        c.fillStyle = '#fff';
        c.fillRect(0, 0, canvas.width, canvas.height);
        c.fillStyle = '#000';
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) if (qr.isDark(y, x)) c.fillRect((x + 4) * 4, (y + 4) * 4, 4, 4);
      }
    } catch {
      if (seq === version && $('dialog').open)
        modal(
          title,
          '<p>' +
            t(
              'Unable to retrieve the order. Reopen this panel. Never resend a payment.',
              'Не удалось получить заказ. Открой панель ещё раз. Не отправляй повторный платёж.',
            ) +
            '</p>' +
            guide,
        );
    }
  }
  await run('preview');
}
