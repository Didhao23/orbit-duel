import {
  ENERGY,
  NAMES,
  check,
  prices,
  seal,
  audit,
  encode,
  decode,
  random,
  sameBlock,
} from './engine.js';
import { soundOn, toggle, sfx, allocation, battle, clearBattle } from './effects.js';
import { arena } from './league.js';
import { extras } from './extras.js';
import { portraits, space, worlds } from './art.js';
import { lang, t, icon } from './ui.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const label = (s, text) => ($(s).textContent = text);
const dialog = $('dialog'),
  content = $('#content');
const btn = (id, key) => '<button class="minor" id="' + id + '">' + t(key) + '</button>';
const number = (n) => n.toLocaleString('en-US');
let g,
  access,
  rows = [],
  shown = 0,
  move = [0, 0, 0],
  pending = null,
  pins = [null, null];
let busy = false,
  stop = false,
  timer,
  polling = false;

document.documentElement.lang = lang;
label('#lang', lang === 'ru' ? 'EN' : 'RU');
$$('[data-t]').forEach((e) => (e.textContent = t(e.dataset.t)));
$$('[data-i]').forEach((e) => (e.outerHTML = icon(e.dataset.i)));
function soundButton() {
  const sound = soundOn();
  $('#sound').innerHTML = icon(sound ? 'sound' : 'mute');
  $('#sound').title = t('sound');
  $('#sound').setAttribute('aria-pressed', String(sound));
}
soundButton();
$('#sound').onclick = () => {
  toggle();
  soundButton();
};
$('#lang').onclick = () => {
  localStorage.lang = lang === 'en' ? 'ru' : 'en';
  location.reload();
};
$('#reset').title = t('reset');
$('#shuffle').title = t('shuffle');
$('.planets').innerHTML = NAMES.map(
  (name) => `
<article class="card">
 <div class="cardtop"><b>${name}</b><span class="value">${icon('star')}<span>–</span></span></div>
 <canvas class="scene" aria-label="${name}"></canvas>
 <div class="outcome" hidden></div>
 <div class="controls">
  <div class="control">
   <button aria-label="${t('minus')} · ${name}" class="minus">−</button>
   <output>${icon('bolt')}<span>0</span></output>
   <button aria-label="${t('plus')} · ${name}" class="plus">+</button>
  </div>
  <div class="pair" hidden><span></span><em>VS</em><span></span></div>
 </div>
</article>`,
).join('');
space();
worlds();
portraits();
window.addEventListener('resize', space);
const cards = $$('.card');
const bars = (n, lit) =>
  Array.from({ length: n }, (_, i) => '<div class="' + (i < lit ? 'lit' : '') + '"></div>').join('');
const free = () => ENERGY - move.reduce((a, b) => a + b, 0);
const result = () => g && shown < g.rounds.length;
const frozen = () => !g || busy || stop || result() || !!pending || !!g.commits[g.seat];

function controls() {
  const left = free(),
    disabled = frozen();
  cards.forEach((el, i) => {
    el.querySelector('.minus').disabled = disabled || !move[i];
    el.querySelector('.plus').disabled = disabled || !left;
    el.querySelector('output span').textContent = move[i];
  });
  $('#meter').innerHTML = bars(ENERGY, left);
  label('#left', left);
  $('#reset').disabled = disabled || left === ENERGY;
  $('#shuffle').disabled = disabled;
  $('#lock').disabled =
    busy || stop || (g?.entry?.pool && !g.joined) || (!result() && (disabled || left !== 0));
  if (g?.entry?.pool && !g.joined) label('#message', t('invite'));
  else if (g && !result())
    label('#message', t(pending || g.commits[g.seat] ? 'waiting' : left ? 'hint' : 'ready'));
}
function save() {
  sessionStorage.orbit = JSON.stringify({ access, shown, move, pending, pins });
}
function change(i, amount) {
  if (frozen() || (amount === 1 ? !free() : !move[i])) return;
  move[i] += amount;
  allocation(cards[i], i, move[i], amount);
  save();
  controls();
}
cards.forEach((card, i) => {
  card.querySelector('.plus').onclick = () => change(i, 1);
  card.querySelector('.scene').onclick = () => change(i, 1);
  card.querySelector('.minus').onclick = () => change(i, -1);
});
$('#reset').onclick = () => {
  move = [0, 0, 0];
  sfx('clear');
  save();
  controls();
};
$('#shuffle').onclick = () => {
  if (!free()) move = [0, 0, 0];
  while (free()) move[Math.floor(Math.random() * 3)]++;
  sfx('shuffle');
  save();
  controls();
};
function modal(title, html) {
  label('h2', title);
  content.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
$('#close').onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (
    e.target === dialog &&
    (e.clientX < dialog.getBoundingClientRect().left || e.clientX > dialog.getBoundingClientRect().right)
  )
    dialog.close();
};
$('#help').onclick = () =>
  modal(
    t('help'),
    ['rules1', 'rules2', 'rules3', 'helpFriend']
      .map((k, i) => '<p><b>0' + (i + 1) + '</b> &nbsp;' + t(k) + '</p>')
      .join(''),
  );
async function copy(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const before = button.innerHTML;
    button.textContent = t('copied');
    setTimeout(() => (button.innerHTML = before), 1400);
  } catch {
    modal(t('copy'), '<textarea readonly></textarea>');
    $('textarea').value = text;
    $('textarea').select();
  }
}
$('#copyLink').onclick = (e) =>
  copy(location.origin + '/index.html#' + g.id + '.' + access.invite, e.currentTarget);

async function post(path, body) {
  const res = await fetch('/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw Error('Request failed');
  return res.json();
}
import { port } from './port.js';
const feature = extras({ modal, lang, get: () => ({ g, access }), post, copy });
const dock = port({ post, profile: feature.profile, modal });
$('#shopLink').textContent = lang === 'ru' ? 'Магазин' : 'Shop';
import { reactions } from './signals.js';
reactions({ profile: feature.profile, lang, post, get: () => ({ g, access }) });
$('#explore').textContent = lang === 'ru' ? 'Экспедиция' : 'Expedition';
const competition = arena({
  profile: feature.profile,
  modal,
  post,
  get: () => g,
  enter: ({ id, key }) => {
    clearTimeout(timer);
    sessionStorage.orbit = JSON.stringify({
      access: { id, key },
      shown: 0,
      move: [0, 0, 0],
      pending: null,
      pins: [null, null],
    });
    history.replaceState(null, '', '/index.html');
    location.reload();
  },
  action: async (op) => {
    const state = await request(op);
    g = state;
    clearTimeout(timer);
    stop = true;
    return state;
  },
  quit: () => startNew(true, !!g?.entry?.pool),
});
const request = (action = 'state', data = {}) =>
  post('play', { key: access.key, id: access.id, action, round: shown, ...data });
function render() {
  const s = g.seat,
    o = 1 - s,
    revealed = result(),
    final = revealed && shown === 2;
  $('#solo').classList.toggle('on', g.bot);
  $('#friend').classList.toggle('on', !g.bot);
  $('#invite').hidden = g.joined || !access.invite;
  label('#myScore', g.score[s]);
  label('#theirScore', g.score[o]);
  label('#other', t(g.bot ? 'bot' : 'other'));
  label('#round', t('round').toUpperCase() + ' ' + (shown + 1) + '/3');
  $('#progress').innerHTML = bars(3, shown + 1);
  for (const [i, id] of [
    [s, '#statusA'],
    [o, '#statusB'],
  ]) {
    label(id, t(revealed ? 'done' : g.commits[i] ? 'sealed' : !g.joined && i === o ? 'wait' : 'play'));
    $(id).classList.toggle('sealed', !revealed && !!g.commits[i]);
  }
  cards.forEach((el, i) => {
    const v = g.map[shown][i];
    el.querySelector('.value span').textContent = v;
    el.querySelector('.control').hidden = revealed;
    el.querySelector('.pair').hidden = !revealed;
    el.querySelector('.outcome').hidden = !revealed;
    el.className = 'card';
    if (revealed) {
      const a = g.rounds[shown][s].move[i],
        b = g.rounds[shown][o].move[i];
      const type = a > b ? 'won' : a < b ? 'lost' : 'draw';
      el.classList.add(type);
      el.querySelector('.pair span:first-child').textContent = a;
      el.querySelector('.pair span:last-child').textContent = b;
      el.querySelector('.outcome').textContent = t(type) + (a === b ? '' : ' +' + v);
    }
  });
  $('.energy').hidden = $('.actions').hidden = revealed;
  let summary = $('#summary');
  if (!summary) {
    summary = document.createElement('div');
    summary.id = 'summary';
    $('.console').prepend(summary);
  }
  summary.hidden = !revealed;
  if (revealed) {
    const earned = rows[shown].earned;
    summary.textContent = final
      ? t(g.score[s] > g.score[o] ? 'win' : g.score[s] < g.score[o] ? 'lose' : 'tie') +
        ' ' +
        g.score[s] +
        ' : ' +
        g.score[o]
      : t('round') + ' ' + (shown + 1) + '  ·  +' + earned[s] + ' / +' + earned[o];
    label('#message', '✓ ' + t('verified') + '  ·  ' + t(final ? 'finish' : 'done'));
  }
  $('#lock').innerHTML =
    icon(revealed ? (final ? 'reset' : 'arrow') : 'lock') +
    t(revealed ? (final ? 'again' : 'next') : g.commits[s] ? 'sealed' : 'lock');
  label('#block', t(g.source === 'api' ? 'block' : 'archive') + ' #' + number(g.block.height));
  feature.render(final);
  if (g.entry) {
    $('#balance').textContent = g.entry.coins;
    $('#coins').title = 'zecOrbit · ×' + g.entry.fee;
  }
  competition.render(g);
  $('#memo span').textContent = t(final ? 'copy' : 'memo');
  controls();
}

// Keep any previously seen commitments pinned, even across a page reload.
async function accept(state) {
  check(state.id === access.id && state.rounds.length >= shown && state.rounds.length <= shown + 1);
  if (g)
    check(
      sameBlock(g.block, state.block) &&
        g.seat === state.seat &&
        g.rounds.every((round, r) => round.every((p, i) => p.commit === state.rounds[r][i].commit)),
    );
  rows = await audit(state);
  state.map = g?.map || (await Promise.all([0, 1, 2].map((r) => prices(state.block, r))));
  for (const s of [0, 1]) {
    const seen = state.rounds[shown]?.[s].commit || state.commits[s];
    if (pins[s]) check(seen === pins[s]);
    if (seen) pins[s] = seen;
  }
  if (pending && pins[state.seat]) check(pins[state.seat] === pending.commit);
  const fresh = !!g && state.rounds.length > g.rounds.length;
  g = state;
  if (result()) pending = null;
  save();
  render();
  if (fresh) {
    battle(g, cards);
  }
}
function schedule() {
  clearTimeout(timer);
  if (!stop && g && !g.ranking?.closed && (!result() || g.ranking) && !g.bot)
    timer = setTimeout(() => turn(), 1500);
}
async function turn(lock = false) {
  if (busy || stop) return;
  if (lock && polling) {
    // Wait for an in-flight state read before sending the first commitment.
    busy = true;
    controls();
    while (polling) await new Promise((resolve) => setTimeout(resolve, 25));
    busy = false;
    if (stop || result() || pending || g.commits[g.seat]) {
      controls();
      return;
    }
  }
  if (!lock) polling = true;
  clearTimeout(timer);
  if (lock) {
    busy = true;
    controls();
  }
  try {
    if (lock) {
      pending = { move: [...move], salt: random(16) };
      pending.commit = await seal(g, shown, g.seat, pending);
      save();
    } else {
      const state = await request();
      await accept(state);
    }
    if (g.ranking?.closed && g.ranking.closed !== 'complete') {
      stop = true;
      return;
    }
    if (pending && !result() && !g.commits[g.seat]) {
      await accept(await request('commit', { commit: pending.commit }));
    }
    if (!result() && g.commits.every(Boolean) && !g.revealed) {
      check(pending);
      await accept(await request('reveal', { move: pending.move, salt: pending.salt }));
    }
  } catch {
    failure();
  } finally {
    if (lock) busy = false;
    else polling = false;
    controls();
    schedule();
  }
}
$('#lock').onclick = async () => {
  if (!result()) {
    sfx('lock');
    await turn(true);
    return;
  }
  if (shown === 2) {
    if (g.entry?.pool) return startNew(true, true);
    if (g.ranking) return competition.begin();
    startNew(g.bot);
    return;
  }
  clearBattle();
  sfx('next');
  shown++;
  move = [0, 0, 0];
  pins = [...g.commits];
  save();
  render();
  schedule();
};
async function startNew(bot, coins = false) {
  if (g && !g.bot && !g.joined && !g.ranking) {
    try {
      await request('withdraw');
    } catch {
      if (!stop) {
        await turn();
        return;
      }
    }
  }
  history.replaceState(null, '', coins ? '/index.html?mode=coins' : '/index.html');
  sessionStorage.removeItem('orbit');
  dock.clear();
  sessionStorage.mode = coins ? 'coins' : bot ? 'bot' : 'friend';
  location.reload();
}
function switchMode(bot, coins = false) {
  if (competition.isLive()) return $('#resign').click();
  if (g?.ranking?.closed) return startNew(bot, coins);
  if (
    g &&
    !!g.entry?.pool === coins &&
    (coins || g.bot === bot) &&
    !stop &&
    !result() &&
    !g.rounds.length &&
    !pending
  )
    return;
  if (!g || g.rounds.length === 3) return startNew(bot, coins);
  modal(
    t('leave'),
    (g.joined
      ? '<p>' +
        (lang === 'ru' ? 'Взнос за незаконченный матч не вернётся.' : 'Leaving loses your entry fee.') +
        '</p>'
      : '') + btn('confirm', 'new'),
  );
  $('#confirm').onclick = () => startNew(bot, coins);
}
$('#solo').onclick = () => switchMode(true);
$('#stakes').onclick = () => switchMode(false, true);
$('#friend').onclick = () => switchMode(false);
function failure() {
  stop = true;
  modal(t('fail'), btn('retry', 'retry') + btn('fresh', 'new'));
  $('#retry').onclick = () => location.reload();
  $('#fresh').onclick = () => startNew(true);
}

function blockPanel(block, source) {
  modal(
    'Zcash mainnet #' + number(block.height),
    (source ? '<p>' + t(source === 'archive' ? 'saved' : 'origin') + '</p>' : '') +
      '<b>Block hash</b><code>' +
      block.hash +
      '</code><b>Equihash · 24 bytes</b><code>' +
      block.equihash +
      '</code>' +
      '<p>' +
      t('map') +
      '</p><div id="layouts"></div><p>' +
      t('network') +
      '</p>' +
      btn('check', 'check') +
      ' <a target="_blank" rel="noreferrer" href="https://blockchair.com/zcash/block/' +
      block.height +
      '">Blockchair ↗</a><div id="verdict"></div>',
  );
  const layouts = $('#layouts');
  Promise.all([0, 1, 2].map((r) => prices(block, r))).then((maps) => {
    layouts.innerHTML =
      '<code>Terra / Ignis / Vesper<br>' +
      maps.map((v, i) => t('round') + ' ' + (i + 1) + ' &nbsp; ' + v.join(' / ')).join('<br>') +
      '</code>';
  });
  $('#check').onclick = async (e) => {
    const el = $('#verdict'),
      button = e.currentTarget;
    button.disabled = true;
    el.textContent = '…';
    try {
      const ok = sameBlock(block, await post('block', { height: block.height }));
      el.textContent = t(ok ? 'match' : 'mismatch');
      el.className = ok ? 'success' : 'bad';
    } catch {
      el.textContent = t('unavailable');
    }
    button.disabled = false;
  };
}
$('#chain').onclick = () => {
  if (g) blockPanel(g.block, g.source);
};
async function showGame(game, imported = false) {
  const ledger = await audit(game);
  let html =
    '<p><b>' + t('playerA') + ' ' + game.score[0] + ' — ' + game.score[1] + ' ' + t('playerB') + '</b>';
  if (!imported) html += ' · ' + t('you') + ' = ' + 'AB'[game.seat];
  html += '</p><p>' + t('order') + '</p>';
  if (ledger.length)
    html +=
      '<table><tr><th>#</th><th>★</th><th>A</th><th>B</th><th>+</th></tr>' +
      ledger
        .map(
          ({ values, earned }, i) =>
            '<tr><td>' +
            (i + 1) +
            '</td><td>' +
            values.join('/') +
            '</td><td>' +
            game.rounds[i][0].move.join('/') +
            '</td><td>' +
            game.rounds[i][1].move.join('/') +
            '</td><td>' +
            earned.join(':') +
            '</td></tr>',
        )
        .join('') +
      '</table><p class="success">✓ ' +
      t('verified') +
      ' · ' +
      ledger.length * 2 +
      '/6</p>';
  if (game.commits && ledger.length < 3)
    html +=
      '<b>' +
      t('pending') +
      '</b>' +
      game.commits.map((v, i) => '<code>' + 'AB'[i] + ' · ' + (v || '…') + '</code>').join('');
  if (ledger.length)
    html +=
      '<details><summary>SHA-256 · ' +
      ledger.length * 2 +
      '</summary>' +
      game.rounds
        .flat()
        .map(
          (p, i) =>
            '<code>' +
            (1 + Math.floor(i / 2)) +
            ' ' +
            'AB'[i % 2] +
            ' · ' +
            p.commit +
            '<br>Salt · ' +
            p.salt +
            '</code>',
        )
        .join('') +
      '</details>';
  html += '<p>' + t('trust') + '</p>' + btn('details', 'block');
  if (ledger.length === 3) html += btn('share', 'copy');
  modal(imported ? t('memo') : t('proof'), html);
  $('#details').onclick = () => blockPanel(game.block, game.source);
  if ($('#share')) $('#share').onclick = () => share(game);
}
async function share(game) {
  const memo = await encode(game);
  modal(
    'Zcash memo · ' + memo.length + '/512',
    '<p>' +
      t('receipt') +
      '</p><textarea readonly></textarea>' +
      btn('copy', 'copy') +
      btn('download', 'file') +
      btn('import', 'memo'),
  );
  $('textarea').value = memo;
  $('#copy').onclick = (e) => copy(memo, e.currentTarget);
  $('#download').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([memo], { type: 'text/plain' }));
    a.download = 'orbit-' + game.block.height + '.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('#import').onclick = importMemo;
}
function importMemo() {
  modal(
    t('memo'),
    '<p>' +
      t('paste') +
      '</p><textarea maxlength="600" spellcheck="false" placeholder="OD1.…"></textarea>' +
      btn('read', 'read') +
      '<p class="bad"></p>',
  );
  $('#read').onclick = async () => {
    try {
      await showGame(await decode($('textarea').value.trim()), true);
    } catch {
      label('.bad', t('invalid'));
    }
  };
}
$('#proof').onclick = () => {
  if (g) showGame(g);
};
$('#memo').onclick = () => (g?.rounds.length === 3 ? share(g) : importMemo());
let guestMode;
const coinPage = new URLSearchParams(location.search).get('mode') === 'coins';
async function boot(fee, privateGame = false) {
  controls();
  label('#message', t('loading'));
  if (!crypto.subtle) {
    modal('Web Crypto', '<p>' + t('secure') + '</p>');
    return;
  }
  try {
    const invite = location.hash.slice(1);
    const recovered = !fee && (await dock.recover());
    if (recovered) {
      access = recovered;
      save();
      dock.clear();
      history.replaceState(null, '', '/index.html');
    } else if (/^[0-9a-f]{32}\.[0-9a-f]{48}$/.test(invite)) {
      const [id, key] = invite.split('.');
      if (!fee) {
        const info = await post('invite', { id, invite: key });
        guestMode = info.mode;
        const coins = guestMode === 'coins';
        $('#stakes').classList.toggle('on', coins);
        $('#friend').classList.toggle('on', !coins);
        return dock.show(coins ? 'coinGuest' : 'guest', boot, coins ? info.fee : 0);
      }
      access = { id, key: random(24) };
      await post('play', {
        id,
        key: access.key,
        invite: key,
        mode: guestMode === 'coins' ? 'coins' : undefined,
        profile: feature.profile,
        action: 'join',
        fee,
        ticket: dock.reserve(),
      });
      history.replaceState(null, '', '/index.html');
      dock.exit();
      save();
      dock.clear();
    } else if (sessionStorage.orbit) {
      ({ access, shown, move, pending, pins } = JSON.parse(sessionStorage.orbit));
    }
    if (access) {
      await turn();
      if (coinPage && g && !g.entry?.pool && !competition.isLive()) {
        history.replaceState(null, '', '/index.html');
        switchMode(false, true);
      }
      return;
    }
    const coins = coinPage || sessionStorage.mode === 'coins';
    if (!fee) {
      const friend = !coins && sessionStorage.mode === 'friend';
      $('#solo').classList.toggle('on', !friend && !coins);
      $('#friend').classList.toggle('on', friend);
      $('#stakes').classList.toggle('on', coins);
      return dock.show(coins ? 'coins' : friend ? 'friend' : 'bot', boot);
    }
    if (coins && !privateGame) return competition.findCoins(fee);
    const data = await post('create', {
      fee,
      ticket: dock.reserve(),
      bot: !coins && sessionStorage.mode !== 'friend',
      mode: coins ? 'coins' : undefined,
      profile: feature.profile,
    });
    dock.exit();
    history.replaceState(null, '', '/index.html');
    access = { id: data.state.id, key: data.key, invite: data.invite };
    save();
    dock.clear();
    await accept(data.state);
    schedule();
  } catch {
    failure();
  }
}
boot();
