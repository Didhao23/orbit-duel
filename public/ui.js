const paths = {
  pad: 'M6 5h12q3 0 4 11t-7-1H9Q1 24 2 16T6 5M5 10h5M7.5 7.5v5M15 11h.3M18 9h.3',
  swords: 'M3 3l5 1 12 15-2 2L4 8zM14 19l6-6M14 8l3-4 4-1-1 5-4 4M8 14l-5 5 2 2 5-5M4 13l6 6',
  cup: 'M6 3h12v6q0 6-6 6T6 9zM6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v5m-5 1h10',
  gift: 'M3 8h18v5H3zM5 13v8h14v-8M12 8v13M12 8Q9 0 6 3T12 8Q15 0 18 3T12 8',
  bot: 'M12 6V3m-2 0h4M5 7h14v13H5zM2 11v5m20-5v5M9 12v2m6-2v2',
  team: 'M15 21v-2a6 6 0 0 0-12 0v2M9 4a4 4 0 1 0 .01 0M16 4a4 4 0 0 1 0 8m2 2q4 1 4 7',
  help: 'M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3v.1',
  sound: 'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3zM17 10l5 5m0-5-5 5',
  link: 'M10 14l4-4m-7 0-3 3a5 5 0 0 0 7 7l3-3m3-3 3-3a5 5 0 0 0-7-7l-3 3',
  reset: 'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',
  dice: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M8 8v.6m8-.6v.6M8 16v.6m8-.6v.6M12 12v.6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  shield: 'M12 2 3 6v6q0 6 9 10 9-4 9-10V6zM8 12l3 3 5-6',
  play: 'M4 7H2V2m2 5a10 10 0 1 1-1 10M10 9v7l5-3.5z',
  close: 'M5 5l14 14M5 19 19 5',
  bolt: 'M14 1 4 14h7l-1 9 10-13h-7z',
  star: 'M12 1l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z',
};
export function icon(k) {
  return (
    '<i aria-hidden="true"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="' +
    (['bolt', 'star'].includes(k) ? '1" fill="currentColor' : '2" fill="none') +
    '" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    paths[k] +
    '"/></svg></i>'
  );
}
const phrases = {
  solo: ['Vs Bot', 'С ботом'],
  friend: ['Vs Friend', 'С другом'],
  help: ['How to play', 'Правила'],
  you: ['You', 'Вы'],
  other: ['Player', 'Игрок'],
  bot: ['Nova', 'Нова'],
  round: ['Round', 'Раунд'],
  energy: ['Energy left', 'Энергия'],
  shuffle: ['Auto-fill', 'Авто'],
  reset: ['Reset', 'Сброс'],
  lock: ['Lock in', 'Закрепить ход'],
  next: ['Next round', 'Дальше'],
  again: ['Play again', 'Ещё матч'],
  invite: ['Send this private link to a friend.', 'Отправьте личную ссылку другу.'],
  copyLink: ['Copy invite', 'Ссылка'],
  proof: ['Match proof', 'Проверка ходов'],
  memo: ['Memo replay', 'Повтор из memo'],
  play: ['Planning', 'Выбор'],
  sealed: ['Locked', 'Ход закрыт'],
  done: ['Revealed', 'Открыто'],
  wait: ['Waiting', 'Ожидание'],
  won: ['Captured', 'Захвачено'],
  lost: ['Lost', 'Потеряно'],
  draw: ['Tie', 'Ничья'],
  hint: [
    'Split 12 energy across three planets. More energy wins the stars.',
    'Разделите 12 энергии. Кто вложит больше в планету, заберёт её звёзды.',
  ],
  ready: [
    'Ready to lock? Tied planets award no stars.',
    'Готовы? При ничьей на планете звёзды не получает никто.',
  ],
  waiting: ['Orders sealed. Waiting for your rival…', 'Ход закреплён. Ждём соперника…'],
  loading: ['Reading Zcash mainnet…', 'Читаем блок Zcash…'],
  archive: ['Saved block', 'Архив'],
  block: ['Zcash block', 'Блок Zcash'],
  verified: ['Commitments verified', 'Ходы проверены'],
  win: ['Victory!', 'Победа!'],
  lose: ['Defeat', 'Поражение'],
  tie: ['Draw', 'Ничья'],
  finish: ['Match complete', 'Матч окончен'],
  copy: ['Copy memo', 'Скопировать memo'],
  copied: ['Copied!', 'Скопировано!'],
  receipt: [
    'Your entire duel fits in one Zcash text memo. It contains both fleets and salts after reveal. Only share with intended recipients. No transaction is sent.',
    'Вся дуэль помещается в одно текстовое memo Zcash. В нём открыты ходы и случайные значения обоих игроков. Делитесь только с выбранным получателем. Игра не отправляет транзакций.',
  ],
  paste: [
    'Paste a 500-byte OD1 text memo. Verification runs locally.',
    'Вставьте текстовое memo OD1 объёмом 500 байт. Проверка проходит локально.',
  ],
  invalid: [
    'Invalid memo. Check the length, moves and score.',
    'Ошибка проверки. Проверьте длину, ходы и счёт.',
  ],
  read: ['Verify replay', 'Проверить повтор'],
  file: ['Save .txt', 'Скачать .txt'],
  playerA: ['Seat A', 'Место A'],
  playerB: ['Seat B', 'Место B'],
  stars: ['Stars', 'Звёзды'],
  check: ['Check block online', 'Сверить с сетью'],
  match: [
    'Hash and Equihash prefix match Blockchair.',
    'Хеш и начало решения Equihash совпадают с данными Blockchair.',
  ],
  mismatch: ['Block mismatch. Do not trust this replay.', 'Блок не совпал. Не доверяйте этому повтору.'],
  unavailable: ['Provider unavailable. Block unconfirmed.', 'Источник недоступен. Блок не проверен.'],
  origin: [
    'From Blockchair at match creation. This map is fixed for all three rounds.',
    'Загружен через Blockchair при создании матча. Все три раунда используют один блок.',
  ],
  saved: [
    'The provider did not respond with valid data. Using a saved mainnet block.',
    'Не удалось получить корректные данные. Используем сохранённый блок основной сети.',
  ],
  map: [
    'Each round takes eight bytes of the Equihash solution. SHA-256 mixes them with the block hash, height and round to assign 2, 3 and 4 stars.',
    'В каждом раунде берём восемь байт решения Equihash. SHA-256 объединяет их с хешем блока, высотой и номером раунда, чтобы распределить 2, 3 и 4 звезды.',
  ],
  trust: [
    'This checks the math, not identities or when moves were locked. The server manages the game off-chain.',
    'Проверка подтверждает расчёт, но не личности и время фиксации ходов. Сервер ведёт игру вне блокчейна.',
  ],
  rules1: [
    'Allocate exactly 12 energy with + and − or use Auto-fill. You can leave a planet empty. The gold star shows its value.',
    'Раздайте ровно 12 энергии кнопками + и − или нажмите «Авто». Планету можно оставить пустой. Число у звезды показывает её ценность.',
  ],
  rules2: [
    'Lock your move. Both players send a salted hash first. After both lock, orders open automatically. The higher allocation wins each planet. A tie pays zero.',
    'Закрепите ход. Сначала оба игрока отправляют хеш хода со случайной солью. Затем ходы открываются автоматически. На каждой планете выигрывает больший вклад. При равенстве никто не получает звёзд.',
  ],
  rules3: [
    'Most stars after three rounds wins. Open the Zcash block to check the map or save a 500-byte memo to replay the duel. Earn zecOrbit through activities and victories. Recon and the AI pilot are exclusive to solo expeditions.',
    'Побеждает тот, кто соберёт больше звёзд за три раунда. Проверьте карту по блоку Zcash или сохраните повтор в memo на 500 байт. Зарабатывайте zecOrbit в активностях и за победы. Разведка и ИИ-пилот доступны в экспедиции.',
  ],
  helpFriend: [
    'To play a friend, open the invite in a second browser on this computer. Remote play requires a shared HTTPS server. Keep the host tab open. The first guest to pay the game entry claims the second seat.',
    'Для дуэли откройте ссылку в другом браузере на этом компьютере. Для игры по сети нужен общий HTTPS-сервер. Оставь вкладку открытой. Второе место получит первый соперник, внёсший zecOrbit.',
  ],
  new: ['New match', 'Новый матч'],
  leave: ['Leave the current match?', 'Покинуть текущий матч?'],
  retry: ['Retry', 'Повторить'],
  fail: [
    'Unable to confirm this game. Retry or start a new one.',
    'Не удалось проверить партию. Повторите попытку или начните новую.',
  ],
  secure: [
    'Open this game on localhost or HTTPS for Web Crypto.',
    'Для Web Crypto откройте игру через localhost или HTTPS.',
  ],
  order: [
    'Values and moves are in Terra / Ignis / Vesper order.',
    'Порядок цен и ходов — Terra / Ignis / Vesper.',
  ],
  pending: ['Current commitments', 'Хеши текущего раунда'],
  network: [
    'Online verification shares only block height with the game server.',
    'При сверке игра отправит серверу только высоту блока.',
  ],
  sound: ['Sound', 'Звук'],
  minus: ['Remove one', 'Убрать единицу'],
  plus: ['Add one', 'Добавить единицу'],
};
export const lang = localStorage.lang === 'ru' ? 'ru' : 'en';
export const t = (k) => phrases[k][Number(lang === 'ru')];
