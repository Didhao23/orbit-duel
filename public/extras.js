import { allowedTheme } from './items.js';
import { celebrate } from './effects.js';
import { merkleRoot } from './merkle.js';
import { random } from './engine.js';

export function extras({ modal, lang, get, post, expedition = false, onFarm = () => {} }) {
  const $ = (s) => document.querySelector(s);
  const tr = (en, ru) => (lang === 'ru' ? ru : en);
  const profile = (localStorage.orbitProfile ||= random(24));
  $('dialog').addEventListener('close', () => {
    version++;
  });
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
  const coachText = tr('Review', 'Разбор');
  if (!expedition) $('#coach span').textContent = coachText;
  $('#earn').textContent = tr('Earn', 'Заработать');
  $('#coins').title = tr('zecOrbit · Check a block', 'zecOrbit · Проверить блок');
  $('#coins').onclick = () => openFarm();
  if (!expedition) $('#coach').onclick = () => openCoach();
  function apply(data) {
    wallet = data;
    $('#balance').textContent = wallet.coins;
    $('.avatar').dataset.skin = wallet.skin;
    document.body.dataset.theme = allowedTheme(data, localStorage.starTheme)
      ? localStorage.starTheme
      : 'deep';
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
    if (expedition) return;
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
    panel(tr('zecOrbit', 'zecOrbit'), '<p>' + tr('Loading…', 'Загрузка…') + '</p>');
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
    const title = tr('zecOrbit', 'zecOrbit');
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
      '<p><a href="/shop.html">' +
      tr('Shop · outfits, reactions and arenas', 'Магазин · облики, эмоции и арены') +
      ' ↗</a></p><a href="/reports" target="_blank" rel="noopener">' +
      tr('Public reports', 'Публичные отчёты') +
      ' · JSON ↗</a>';
    panel(title, html);
    const seq = ++version;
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
          onFarm(data);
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
  async function openCoach() {
    const seq = ++version;
    if (!get().g || get().g.rounds.length < 3) {
      panel(
        coachText,
        '<p>' +
          tr(
            'Finish all three rounds to inspect the best alternative for free. Recon and AI are available in Expedition.',
            'Сыграйте три раунда, чтобы бесплатно сравнить ходы. Разведка и ИИ-пилот доступны в экспедиции.',
          ) +
          '</p>' +
          '<a target="_blank" rel="noopener" href="/guide.html">' +
          tr('Test payment guide (RU)', 'Как провести тестовый платёж') +
          ' ↗</a>',
      );
      return;
    }
    panel(
      coachText,
      '<p>' + tr('Comparing 91 fleets per round…', 'Сравниваем 91 вариант на раунд…') + '</p>',
    );
    pending(tr('Checking status…', 'Проверяем статус…'));
    try {
      const result = await call('coach', 'preview');
      if (seq !== version) return;
      const { rows } = result;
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
      html +=
        '<p><a href="/">' +
        tr('Try Recon and AI in solo Expeditions', 'Разведка и ИИ в одиночной экспедиции') +
        ' ↗</a></p>';
      panel(coachText, html);
    } catch {
      if (seq === version)
        fail(tr('Check the connection and try again.', 'Проверьте соединение и попробуйте снова.'));
    }
  }
  return { render, profile };
}
