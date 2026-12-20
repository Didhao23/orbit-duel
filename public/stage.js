// Original pixel scenes. Static sky and stands are cached, characters and vehicles
// use individual articulated parts so contact and recoil follow the current move.
const W = 480,
  H = 180,
  dark = '#0b0920',
  cyan = '#67fcff',
  pink = '#ff6b9d';
const { round: R, sin, cos, PI, min, max } = Math;
const clamp = (x) => min(1, max(0, x));
function tools(c) {
  const box = (x, y, w, h, k) => {
    c.fillStyle = k;
    c.fillRect(R(x), R(y), R(w), R(h));
  };
  const poly = (points, k) => {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(R(points[i]), R(points[i + 1]));
    c.closePath();
    c.fillStyle = k;
    c.fill();
  };
  function oval(x, y, a, b, k) {
    c.beginPath();
    c.ellipse(R(x), R(y), a, b, 0, 0, 2 * PI);
    c.fillStyle = k;
    c.fill();
  }
  function grad(y, z, ...colors) {
    const g = c.createLinearGradient(0, y, 0, z);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function line(x, y, u, v, k, n = 1) {
    c.lineWidth = n;
    c.strokeStyle = k;
    c.beginPath();
    c.moveTo(R(x), R(y));
    c.lineTo(R(u), R(v));
    c.stroke();
  }
  return { box, poly, oval, grad, line };
}
function skyline(ring) {
  const surface = document.createElement('canvas');
  surface.width = W;
  surface.height = H;
  const ctx = surface.getContext('2d'),
    { box, oval, poly, grad, line } = tools(ctx);
  let seed = ring ? 75 : 42;
  const rand = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  };
  box(
    0,
    0,
    W,
    H,
    ring
      ? grad(0, 101, '#140f3d', '#742789', '#ff616f', '#ffcb6f')
      : grad(0, 117, '#040b25', '#39238c', '#f069b9', '#ffdb71'),
  );
  for (let i = 0; i < 280; i++)
    box(rand(W), rand(88), i % 14 === 0 ? 2 : 1, 1, ['#ccc7ff', '#9efcff', '#ffb0d3'][i % 3]);
  if (ring) {
    for (let i = 0; i < 58; i++) {
      const width = Math.sqrt(29 ** 2 - (i - 29) ** 2);
      if (i < 25 || i % 5 > 0)
        box(240 - width, 14 + i, width * 2, 1, grad(14, 72, '#fffec0', '#ffb348', '#ff437a'));
    }
    for (let i = 0; i < 24; i++) box(rand(W), 25 + rand(40), 12 + rand(44), 1, '#ffbc973d');
  } else {
    ctx.save();
    ctx.translate(360, 42);
    ctx.rotate(-0.22);
    oval(0, 0, 68, 9, '#f095ec');
    oval(0, 0, 60, 7, '#693692');
    oval(0, 0, 34, 34, grad(-32, 34, '#ffbe9f', '#e454c1', '#411c98', '#1c1c69'));
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 20; i++) box(-36, rand(65) - 32, 74, rand(3) + 1, '#c970d53d');
    ctx.restore();
    for (let a = 0; a < PI; a += 0.01) box(67 * cos(a), 10 * sin(a), 2, 1, '#ffd7e2');
    ctx.restore();
  }
  for (let j = 0; j < 3; j++)
    for (let x = 0; x < W;) {
      const w = rand(11) + 4,
        y = 53 + j * 13 + rand(18) - Math.abs(240 - x) * 0.055;
      const k = ['#70347a', '#391e66', '#181541'][j];
      box(x, y, w, 108 - y, k);
      if (rand(3) === 0) {
        box(x + 2, y - 6, 2, 8, k);
        box(x + 2, y - 6, 1, 1, pink);
      }
      for (let i = y + 3; i < 90; i += 4)
        for (let v = 1; v < w - 1; v += 3) if (!rand(4)) box(x + v, i, 1, 2, rand(2) ? '#ffd896' : '#b256b7');
      x += w + 1;
    }
  if (ring) {
    for (const x of [48, 432]) {
      box(x - 2, 15, 5, 50, dark);
      box(x - 19, 11, 38, 14, '#211e47');
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 2; j++) {
          box(x - 17 + 6 * i, 13 + 6 * j, 4, 4, '#fffdf5');
          box(x - 18 + 6 * i, 12 + 6 * j, 6, 6, '#ddf8ff55');
        }
      poly([x - 16, 20, x + 12, 20, 260, 120, 100, 120], '#adfaff1a');
      poly([x - 12, 20, x + 10, 20, 380, 123, 240, 123], '#ffe3ff14');
    }
    box(0, 81, W, 52, '#120f31');
    for (let y = 81; y < 125; y += 8) {
      box(0, y, W, 1, '#703297');
      for (let x = 0; x < W; x += 6) {
        const a = y - rand(4),
          k = ['#61378c', '#281c59', '#261547', '#322362'][rand(4)];
        box(x, a, 4, 7, k);
        box(x - 1, a + 4, 6, 4, k);
        box(x, a, 3, 1, '#d657a2');
        if (rand(6) === 0) box(x, a - 4, 1, 4, rand(2) ? cyan : pink);
      }
    }
    box(0, 115, W, 65, '#110f2f');
    poly([37, 113, 443, 113, 477, 164, 3, 164], grad(112, 164, '#4e3c9a', '#302868', '#59459a'));
    for (let i = 0; i <= 12; i++) line(37 + i * 34, 113, 2 + i * 39.6, 164, '#af93f72e');
    for (const y of [119, 127, 138, 151])
      line(38 - (y - 113) * 0.6, y, 442 + (y - 113) * 0.6, y, '#aa98ff44');
    for (const [x, a, b] of [
      [240, 86, 19],
      [240, 82, 18],
      [240, 76, 16],
    ])
      oval(x, 138, a, b, a === 82 ? '#cd99ff88' : '#4b398a');
    poly([212, 132, 270, 132, 235, 142, 268, 142, 265, 145, 207, 145, 242, 135, 210, 135], '#c99cdd72');
    for (const i of [0, 1, 2]) {
      const y = 74 + i * 14;
      box(32, y, W - 64, 4, dark);
      box(32, y + 1, W - 64, 2, ['#ff5993', '#d6edff', '#31a6e4'][i]);
      box(32, y + 1, W - 64, 1, '#ffffff77');
      for (let x of [30, 450]) {
        const k = x === 30 ? 1 : -1;
        line(x, y, x - 42 * k, y + 22, dark, 5);
        line(x, y, x - 42 * k, y + 22, x === 30 ? cyan : pink, 2);
      }
    }
    for (const x of [30, 450]) {
      box(x - 5, 63, 11, 55, dark);
      box(x - 3, 64, 5, 50, '#4d527b');
      for (let i = 0; i < 3; i++) {
        box(x - 7, 69 + i * 14, 15, 12, dark);
        box(x - 5, 70 + i * 14, 12, 8, x === 30 ? '#118bc6' : '#bc235a');
        box(x - 4, 71 + i * 14, 10, 2, x === 30 ? cyan : pink);
      }
    }
    box(0, 164, W, 3, grad(164, 168, '#cdbaff', '#6540af'));
    for (let i = 0; i < 40; i++)
      poly([i * 13, 171, i * 13 + 6, 171, i * 13 + 1, 177, i * 13 - 5, 177], i < 19 ? '#24b2e8' : '#f14b89');
    box(183, 167, 114, 13, '#1c1846');
  } else {
    for (let i = 0; i < 2; i++)
      for (let x = -60; x < 500; x += 34) {
        poly([x, 106, x + 26, 54 + rand(32) + i * 10, x + 98, 106], i ? '#171b49' : '#51329a');
      }
    box(0, 89, W, 91, grad(89, 180, '#391f6a', '#070c27'));
    poly([205, 87, 275, 87, 471, H, 9, H], grad(87, 180, '#ad59ad', '#362362', '#141535'));
    for (let i = -3; i <= 3; i += 2)
      line(240 + i * 12, 87, 240 + i * 77, H, Math.abs(i) === 3 ? pink : '#be8dff', 1.5);
  }
  return surface;
}

const blue = ['#124380', '#147ebb', '#28cde0', '#b8ffff', '#ffcb45'];
const red = ['#65113d', '#bf2655', '#ff5476', '#ffdecc', '#ffe65a'];
function fighter(ctx, p, x, y, flip, pose, lean, rotation, act, t) {
  ctx.save();
  ctx.translate(R(x), R(y));
  ctx.rotate(rotation);
  ctx.scale(flip, 1);
  const { box, poly, oval, line } = tools(ctx);
  const bob = R(sin(t * 5 + flip) * 1.45);
  const high = pose === 0,
    low = pose === 2;
  const h = (low ? 9 : high ? -4 : 2) + bob + lean;
  function armor(x, y, w, h, k) {
    box(x - 2, y + 1, w + 4, h - 2, dark);
    box(x, y - 1, w, h + 2, dark);
    box(x, y + 1, w, h - 2, p[k]);
    box(x + 1, y, w - 2, 3, p[k + 1]);
    box(x + 2, y, w - 5, 1, p[3]);
    box(x + 1, y + h - 3, w - 2, 2, p[0]);
  }
  function limb(x, y, u, v, w, k) {
    ctx.save();
    ctx.translate(R(x), R(y));
    ctx.rotate(Math.atan2(v - y, u - x) - PI / 2);
    armor(-w / 2, -1, w, Math.hypot(u - x, v - y) + 3, k);
    ctx.restore();
  }
  const a = act?.force || 0,
    m = act?.move;
  // Knees bend into the attack while both boots stay planted until the sweep.
  for (const sign of [1, -1]) {
    const knee = sign * 14 + (low ? 5 : 0) + a * 5;
    const out = sign === 1 && m === 0 ? a * 31 : 0;
    const k = sign === 1 ? 0 : 1;
    limb(sign * 7, h + 5, knee, 18 + Math.max(0, h / 3), 12, k);
    limb(knee, 18 + Math.max(0, h / 3), sign * 19 + out, 32 - out * 0.26, 11, k);
    armor(sign * 19 - 5 + out, 29 - out * 0.26, 16, 8, k + 1);
    box(sign * 19 - 3 + out, 31 - out * 0.26, 7, 2, p[3]);
  }
  ctx.translate(R((pose === 1 ? 6 : 0) + a * 8), h);
  function arm(near) {
    const dx = near ? -11 : 10,
      dy = near ? -13 : -17;
    const ex = near ? -14 : 23;
    let gx = near ? -2 : 27,
      gy = (high ? -35 : low ? -9 : -25) + (near ? 7 : 0);
    gx += a * (m === 0 ? 5 : 15);
    gy += a * (m === 1 ? -11 : m === 2 ? 20 : 7);
    limb(dx, dy, ex + 9 * a, -3, 11, near ? 1 : 0);
    limb(ex + 9 * a, -4, gx, gy, 10, near ? 2 : 1);
    armor(dx - 7, dy - 6, 16, 13, near ? 2 : 1);
    box(dx - 4, dy - 1, 9, 3, p[0]);
    armor(gx - 6, gy - 6, 13, 13, near ? 2 : 1);
    box(gx - 4, gy - 4, 8, 3, p[3]);
    box(gx + 1, gy, 6, 4, p[1]);
  }
  arm(false);
  armor(-13, -21, 27, 29, 1);
  poly([-11, -18, 0, -11, 13, -18, 11, -9, 0, -4, -11, -10], p[3]);
  box(-12, -3, 26, 6, dark);
  box(-1, -3, 9, 6, p[4]);
  box(1, -2, 5, 2, '#fff7b4');
  // Helmet, visor, ear guard and scarf.
  poly([-8, -21, -18, -24, -31, -20 + 3 * bob, -23, -17 + 3 * bob, -12, -19], p[1]);
  armor(-9, -40, 24, 20, 2);
  box(-6, -38, 18, 3, p[3]);
  box(-3, -34, 21, 10, dark);
  box(-1, -32, 16, 3, p[4]);
  box(6, -32, 9, 2, '#ffffd6');
  box(6, -24, 8, 3, p[0]);
  armor(-11, -32, 7, 8, 1);
  if (flip < 0) {
    poly([-7, -40, -15, -49, 0, -41, 7, -48, 12, -39], dark);
    poly([-5, -40, -10, -45, 0, -40, 7, -45, 10, -40], p[4]);
  } else {
    box(-2, -44, 8, 6, p[0]);
    box(-1, -44, 8, 3, p[3]);
  }
  arm(true);
  ctx.restore();
}

function wrestle(ctx, time, s) {
  const { oval, box, poly, line } = tools(ctx);
  const a = s.action,
    q = a?.phase ?? 0,
    hit = a?.ok ? 1 : -1,
    move = a?.move;
  // Approach, centre of mass transfer, airborne arc, impact and recovery.
  const pull = clamp(q / 0.26) * (1 - clamp((q - 0.7) / 0.3));
  const flight = clamp((q - 0.24) / 0.39);
  const lift = sin(flight * PI);
  const fall = clamp((q - 0.32) / 0.31) * (1 - clamp((q - 0.78) / 0.22));
  const shock = clamp((q - 0.6) / 0.035) * (1 - clamp((q - 0.635) / 0.26));
  for (let i = 0; i < 41; i++) box(8 + i * 12, 79 + sin(time * 4 + i * 7) * 3, 1, 3, i % 2 ? cyan : pink);
  ctx.save();
  if (shock) ctx.translate(R(3 * shock * sin(time * 80)), R(2 * shock));
  for (const f of [1, -1]) {
    const winner = f === hit,
      dx = winner ? 45 * pull : 30 * pull - 64 * fall;
    const x = 240 - f * (65 - dx);
    const y = 105 + (winner ? 0 : fall * 21 - lift * [13, 53, 24][move ?? 0]);
    oval(x, 143, 36, 5, '#130e3988');
    const pose = f === 1 ? 1 : s.target;
    fighter(
      ctx,
      f === 1 ? blue : red,
      x,
      y,
      f,
      pose,
      winner ? pull * (move === 0 ? 10 : move === 1 ? 1 : 6) : 0,
      winner ? 0 : fall * f * (move === 1 ? 4.82 : -1.48),
      winner ? { move, force: pull } : null,
      time,
    );
  }
  if (shock > 0) {
    const x = 240 + hit * 85;
    for (let j = 0; j < 20; j++) {
      const ang = j * 2.4,
        length = (1.3 - shock) * (30 + (j % 7) * 6);
      line(
        x + cos(ang) * 14,
        131 + sin(ang) * 8,
        x + length * cos(ang),
        131 + sin(ang) * length * 0.55,
        j % 3 ? '#ffdd73' : '#ffffff',
        1 + 2 * shock,
      );
    }
    poly(
      [x - 35 * shock, 144, x - 16, 130, x - 18, 111, x, 128, x + 25, 105, x + 14, 133, x + 40 * shock, 144],
      '#fff4c0',
    );
  }
  ctx.restore();
  ctx.fillStyle = '#d9d1ff';
  ctx.font = '7px Arcade';
  ctx.textAlign = 'center';
  ctx.fillText('ORBIT  DUEL', 240, 177);
}
function boulder(ctx, x, y, size, i) {
  ctx.save();
  ctx.translate(R(x), R(y));
  ctx.scale(size, size);
  ctx.rotate(i);
  const { poly, oval } = tools(ctx);
  poly([-15, -9, -6, -16, 9, -13, 17, -2, 11, 10, 3, 16, -12, 11, -17, 0], '#ff875f');
  poly([-12, -8, -5, -14, 8, -11, 14, -2, 9, 9, 2, 13, -11, 9, -15, 0], '#682846');
  poly([-12, -8, -5, -14, 8, -11, 2, -7, -5, -5, -9, 4, -15, 0], '#f06052');
  poly([-8, 7, 0, 5, 8, -8, 14, -2, 9, 9, 2, 13], '#351739');
  oval(-2, 0, 5, 4, '#29162f');
  oval(-1, 2, 3, 2, '#962e40');
  oval(6, -6, 2, 2, '#ff935c');
  ctx.restore();
}
function race(ctx, t, s) {
  const { box, poly, oval, line } = tools(ctx);
  const p = s.phase ?? 0.35;
  for (let j = 0; j < 10; j++) {
    const z = (((j + p * 2) % 10) / 10) ** 2;
    line(205 - 194 * z, 88 + z * 92, 275 + 194 * z, 88 + z * 92, '#ca79f98c');
  }
  for (const f of [-1, 1])
    for (let j = 0; j < 6; j++) {
      const z = (((j + p) % 6) / 6) ** 2,
        x = 240 + f * (49 + 221 * z);
      box(x, 85 + z * 93 - 20 * z, 3 + z * 4, 7 + 20 * z, '#130f32');
      box(x, 85 + z * 93 - 20 * z, 3 + z * 4, 3, cyan);
    }
  for (let j = 1; j >= 0; j--) {
    if (j && s.next == null) continue;
    const z = (1 + p - j) ** 2 / 4,
      y = 91 + 56 * z;
    for (let i = 0; i < 3; i++) {
      const x = 240 + (i - 1) * (26 + 87 * z);
      const k = 0.28 + z * 1.03;
      if (i === (j ? s.next : s.target)) {
        for (const sign of [-1, 1]) {
          line(x + sign * 20 * k, y + 3 * k, x + sign * 20 * k, y - 27 * k, cyan, 3 * k);
          line(x + sign * 20 * k, y - 27 * k, x + sign * 10 * k, y - 34 * k, cyan, 3 * k);
          poly(
            [x + sign * 13 * k, y - 19 * k, x + sign * 13 * k, y - 8 * k, x + sign * 6 * k, y - 14 * k],
            '#f7ff91',
          );
        }
        oval(x, y, 20 * k, 3 * k, '#66ffeeaa');
      } else boulder(ctx, x, y - 10 * k, k, i + t * 0.8);
    }
  }
  const x = R(240 + s.lane * 113),
    y = R(145 + sin(6 * t) * 1.4);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((s.bank || 0) * 0.22);
  oval(0, 9, 26, 3, '#070629aa');
  for (let f of [-1, 1]) {
    poly([f * 12, 5, f * 17, 6, f * 14, 18 + sin(t * 38) * 6], cyan);
    poly([0, -13, f * 8, -5, f * 17, -8, f * 23, 7, f * 8, 8, 0, 5], dark);
    poly([f * 4, -7, f * 12, -2, f * 17, -5, f * 21, 5, f * 8, 4], '#688aff');
    poly([f * 6, -5, f * 17, -4, f * 17, 0, f * 8, 2], '#e7f7ff');
    box(f * 14 - 3, 5, 6, 2, cyan);
  }
  poly([0, -17, 8, -4, 6, 9, -6, 9, -8, -4], '#eeeeff');
  poly([0, -13, 5, -4, 3, 1, -3, 1, -5, -4], '#0e286f');
  box(-4, -5, 8, 3, cyan);
  box(-5, 4, 10, 6, dark);
  box(-4, 6, 8, 3, '#fff4b2');
  poly([-4, 10, 4, 10, 0, 27 + sin(30 * t) * 5], '#ffb94b');
  ctx.restore();
  if (s.hit > 0) {
    ctx.globalAlpha = 0.35 * s.hit;
    box(0, 0, W, H, s.crash ? '#ff284d' : cyan);
    ctx.globalAlpha = 1;
  }
}
export function stage(canvas, mode) {
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d'),
    ring = mode === 'ring',
    bg = skyline(ring);
  c.imageSmoothingEnabled = false;
  return (t, s) => {
    c.drawImage(bg, 0, 0);
    if (ring) wrestle(c, t, s);
    else race(c, t, s);
  };
}
