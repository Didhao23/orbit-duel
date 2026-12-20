// Generated arcade audio and low-resolution particle effects. No remote assets.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const surface = document.querySelector('#sparks');
const pen = surface.getContext('2d');
const colors = ['#67f9d4', '#ffaa62', '#d9a4ff', '#f6db6d'];
let context,
  bus,
  enabled = localStorage.sound !== 'off';
export const soundOn = () => enabled;
function init() {
  if (!enabled || !window.AudioContext) return;
  try {
    if (!context) {
      context = new AudioContext();
      bus = context.createGain();
      bus.gain.value = 0.44;
      bus.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch {}
}
document.addEventListener('pointerdown', init, { passive: true });
document.addEventListener('keydown', init);
export function toggle() {
  enabled = !enabled;
  localStorage.sound = enabled ? 'on' : 'off';
  if (bus) bus.gain.setTargetAtTime(enabled ? 0.44 : 0, context.currentTime, 0.012);
  if (enabled) {
    init();
    sfx('found');
  }
}
function tone(f, end, dur, delay = 0, type = 'triangle', level = 0.22, pan = 0) {
  if (!context || !enabled || context.state !== 'running') return;
  const at = context.currentTime + delay,
    osc = context.createOscillator(),
    amp = context.createGain(),
    lr = context.createStereoPanner();
  lr.pan.value = pan;
  osc.type = type;
  osc.frequency.setValueAtTime(f, at);
  osc.frequency.exponentialRampToValueAtTime(end, at + dur);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(level, at + 0.009);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(amp).connect(lr).connect(bus);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}
export function sfx(kind, i = 1, count = 0) {
  if (!enabled) return;
  const chord = (notes, t = 0.085) =>
    notes.forEach((n, j) => {
      tone(n, n * 1.001, 0.42, j * t, 'triangle', 0.29);
      tone(n * 2, n * 2, 0.19, j * t + 0.02, 'sine', 0.065);
    });
  const base = [330, 415, 494][i] || 392;
  switch (kind) {
    case 'bell':
      for (const n of [740, 1110, 1480]) tone(n, n * 0.99, 0.75, 0, 'sine', 0.14);
      break;
    case 'slam':
      tone(160, 31, 0.35, 0, 'sine', 0.92);
      tone(115, 35, 0.31, 0.02, 'triangle', 0.64);
      tone(1300, 80, 0.11, 0, 'sawtooth', 0.12);
      tone(900, 130, 0.16, 0.06, 'square', 0.055);
      break;
    case 'dodge':
      tone(90, 490, 0.19, 0, 'triangle', 0.35, (i - 1) * 0.7);
      break;
    case 'up':
    case 'down': {
      const f = base * 2 ** (count / 24);
      tone(f * (kind === 'up' ? 0.72 : 1.25), f, 0.13, 0, 'triangle', 0.32, Math.min(0.9, (i - 1) * 0.45));
      tone(f * 2, f * 2, 0.11, 0.042, 'sine', 0.09);
      break;
    }
    case 'lock':
      tone(315, 42, 0.37, 0, 'triangle', 0.5);
      tone(1700, 90, 0.13, 0, 'square', 0.065);
      tone(600, 1200, 0.27, 0.09);
      break;
    case 'shuffle':
      chord([330, 494, 659, 831], 0.05);
      break;
    case 'clear':
      tone(680, 156, 0.22);
      break;
    case 'found':
      chord([392, 587, 784]);
      break;
    case 'next':
      tone(140, 740, 0.36);
      tone(440, 880, 0.22, 0.065);
      break;
    case 'won':
      tone(base, base * 2, 0.24, 0, 'triangle', 0.34, Math.min(1, Math.min(1, (i - 1) * 0.6)));
      tone(base * 2, base * 2, 0.23, 0.09, 'sine', 0.12);
      break;
    case 'lost':
      tone(175, 52, 0.29, 0, 'triangle', 0.32, (i - 1) * 0.6);
      break;
    case 'draw':
      tone(270, 260, 0.17);
      break;
    case 'win':
      chord([392, 494, 587, 784, 988, 1175, 1568], 0.1);
      tone(196, 196, 0.9, 0, 'triangle', 0.25);
      break;
    case 'loss':
      chord([392, 349, 294, 196], 0.14);
      break;
    case 'coins':
      chord([988, 1318, 1976], 0.07);
      break;
    default:
      tone(535, 425, 0.087, 0, 'sine', 0.11);
  }
}
document.addEventListener(
  'click',
  (e) => {
    if (
      e.target.closest(
        'button:not(:disabled):not(.plus):not(.minus):not(#sound):not(#shuffle):not(#lock):not(#reset)',
      )
    )
      sfx('click');
  },
  true,
);

let particles = [],
  frame = 0,
  epoch = 0;
function resize() {
  surface.width = innerWidth;
  surface.height = innerHeight;
}
resize();
addEventListener('resize', resize);
function draw(now) {
  pen.clearRect(0, 0, surface.width, surface.height);
  particles = particles.filter((p) => {
    const t = (now - p.start) / p.life;
    if (t >= 1) return false;
    if (t < 0) return true;
    const ease = 1 - (1 - t) ** 2;
    const u = p.target ? t * t : ease;
    const x = p.x + p.dx * u,
      y = p.y + p.dy * u + (p.target ? -65 * Math.sin(Math.PI * t) : p.gravity * t * t);
    pen.globalAlpha = Math.min(1, (1 - t) * 2.8);
    pen.fillStyle = p.color;
    const d = Math.ceil(p.size * (1 - 0.4 * t));
    pen.fillRect(Math.round(x), Math.round(y), d, p.target ? d : Math.ceil(d * 1.45));
    if (p.target) {
      pen.globalAlpha *= 0.36;
      pen.fillRect(x - 3, y - 3, d + 6, d + 6);
    }
    return true;
  });
  pen.globalAlpha = 1;
  frame = particles.length ? requestAnimationFrame(draw) : 0;
}
export function emit(x, y, color, n, target = null, big = false) {
  if (reduced.matches || document.hidden) return;
  const when = performance.now();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2,
      speed = (big ? 270 : 65) * (0.3 + Math.random());
    particles.push({
      x,
      y,
      color: i % 4 ? color : '#fff6bc',
      target,
      dx: target ? target.x - x : Math.cos(a) * speed,
      dy: target ? target.y - y : Math.sin(a) * speed - (big ? 115 : 15),
      gravity: big ? 510 : 65,
      start: when + (target ? i * 32 : Math.random() * 60),
      life: target ? 414 : big ? 950 + Math.random() * 700 : 360 + Math.random() * 270,
      size: target ? 7 : 2 + Math.random() * 4,
    });
  }
  if (!frame) frame = requestAnimationFrame(draw);
}
export const center = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const pop = (el, scale) => {
  if (!reduced.matches)
    el.animate([{ scale: '1' }, { scale: String(scale) }, { scale: '1' }], {
      duration: 290,
      easing: 'ease-out',
    });
};
export function allocation(card, i, count, change) {
  sfx(change > 0 ? 'up' : 'down', i, count);
  pop(card.querySelector('output'), 1.22);
  const src = center(card.querySelector('output')),
    dest = center(card.querySelector('.scene'));
  if (change > 0) emit(src.x, src.y, colors[i], 3, dest);
  else emit(src.x, src.y, colors[i], 7);
}
export function celebrate() {
  sfx('coins');
  const c = center(document.querySelector('#coins'));
  emit(c.x, c.y, '#ffdb72', 32);
}
export function clearBattle() {
  epoch++;
  particles = [];
  document.querySelectorAll('.resolving,.impact').forEach((el) => el.classList.remove('resolving', 'impact'));
}
export function battle(game, cards, outcomes = null, finished = null) {
  clearBattle();
  const stamp = epoch,
    r = game.rounds.length - 1,
    s = game.seat;
  const after = (ms, fn) =>
    setTimeout(
      () => {
        if (epoch === stamp) fn();
      },
      reduced.matches ? 0 : ms,
    );
  cards.forEach((card, i) => {
    if (!reduced.matches) card.classList.add('resolving');
    after(100 + i * 220, () => {
      card.classList.remove('resolving');
      card.classList.add('impact');
      const a = outcomes ? Number(outcomes[i].winner === 0) : game.rounds[r][s].move[i],
        b = outcomes ? Number(outcomes[i].winner === 1) : game.rounds[r][1 - s].move[i];
      const point = center(card.querySelector('.scene'));
      const color = a === b ? '#e4dbff' : a > b ? '#69efff' : '#ff87b0';
      emit(point.x, point.y, color, 25);
      const score = document.querySelector(a > b ? '#myScore' : '#theirScore');
      if (a !== b) {
        emit(point.x, point.y, '#ffda69', 5, center(score));
        after(435 + i * 220, () => pop(score, 1.3));
      }
      sfx(a === b ? 'draw' : a > b ? 'won' : 'lost', i);
    });
  });
  if (finished ?? r === 2)
    after(1010, () => {
      const margin = game.score[s] - game.score[1 - s];
      sfx(margin > 0 ? 'win' : margin < 0 ? 'loss' : 'found');
      if (margin > 0)
        for (const side of [0.16, 0.84])
          emit(innerWidth * side, innerHeight * 0.43, '#ffda69', 68, null, true);
    });
}
