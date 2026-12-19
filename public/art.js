// Original low-resolution sprites and procedurally lit worlds, rendered at integer pixel scale.
const clamp = (x) => Math.max(0, Math.min(1, x));
const mix = (a, b, t) => a + (b - a) * t;
function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const source = rng(754);
const grid = Array.from({ length: 65536 }, source);
function noise(x, y) {
  const v = (i, j) => grid[((i & 255) << 8) + (j & 255)];
  const i = Math.floor(x),
    j = Math.floor(y);
  const u = x - i,
    t = y - j;
  return mix(mix(v(i, j), v(i + 1, j), u), mix(v(i, j + 1), v(i + 1, j + 1), u), t);
}
function fbm(x, y) {
  return (
    noise(x, y) * 0.48 +
    noise(x * 2.2, y * 2.2) * 0.26 +
    noise(5 * x, 5 * y) * 0.16 +
    noise(12 * x, y * 12) * 0.1
  );
}
function pixel(c, x, y, col, w = 1, h = 1) {
  c.fillStyle = col;
  c.fillRect(Math.floor(x), Math.floor(y), w, h);
}
function glow(c, x, y, r, col) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, col.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function stars(c, w, h, n, rand) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rand() * w),
      y = Math.floor(rand() * h),
      p = rand();
    if (p > 0.97) {
      glow(c, x, y, 6, '#9fb8ff72');
      pixel(c, x - 1, y, '#b5ccff', 3, 1);
      pixel(c, x, y - 2, '#b5ccff', 1, 5);
    }
    pixel(c, x, y, p > 0.87 ? '#f6fdff' : p > 0.6 ? '#b7c9fdad' : '#899cee6b');
  }
}
export function space() {
  const cv = document.querySelector('#sky'),
    c = cv.getContext('2d');
  const w = (cv.width = Math.ceil(innerWidth / 2.5)),
    h = (cv.height = Math.ceil(innerHeight / 2.5));
  const rand = rng(733);
  c.fillStyle = '#080b1c';
  c.fillRect(0, 0, w, h);
  glow(c, w * 0.5, h * 0.32, w * 0.5, '#20255896');
  glow(c, 0, h * 0.8, w * 0.35, '#291c6888');
  glow(c, w, h * 0.48, w * 0.35, '#1e285f77');
  for (let x = 0; x < w; x += 2)
    for (let y = 0; y < h; y += 2) {
      let haze = fbm(x / 60, y / 32) * 0.75 + 0.19 * Math.sin((x / w) * 6 + (y / h) * 5);
      if (haze > 0.51)
        pixel(c, x, y, 'rgba(76,63,166,' + Math.floor((haze - 0.5) * 14) * 0.043 + ')', 2, 2);
    }
  stars(c, w, h, (w * h) / 335, rand);
  c.fillStyle = '#070a1e4f';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i++) {
    const x = rand() * w,
      y = rand() * h;
    for (let j = 0; j < 19; j++)
      pixel(c, x + j, y - j * 0.49, 'rgba(136,161,255,' + (0.53 - j * 0.028) + ')');
  }
  for (let layer = 0; layer < 3; layer++)
    for (let x = 0; x < w; x++) {
      const base = Math.pow(Math.abs(x / w - 0.5) * 2, 3) * h * 0.23;
      let y = h - (base + 28) * (1 - layer * 0.25) * (0.44 + fbm(x / 30, layer * 5) * 0.95) + layer * 8;
      pixel(c, x, y, ['#272450', '#17173a', '#0b0d24'][layer], 1, h);
      pixel(c, x, y, ['#443776', '#282353', '#1c1940'][layer], 1, 1);
    }
}
const palettes = [
  ['#0b1937', '#124566', '#15b59a', '#a9ffe4', '#2fcbc0'],
  ['#220f32', '#76334d', '#fc583b', '#ffdc92', '#ff5a2e'],
  ['#190f3d', '#4f3085', '#b273ff', '#ffc0fc', '#9051ff'],
];
const surface = [
  ['#081f44', '#10316b', '#155299', '#146fb6', '#1ca0d9', '#3dd7ed', '#acf7ff'],
  ['#340f32', '#641733', '#9f262d', '#dc3923', '#ff6228', '#ff9e40', '#ffdc76'],
  ['#200e50', '#411e82', '#6231b2', '#824ad8', '#ae6ef7', '#d19cff', '#fed5ff'],
];
function sphere(c, k, cx, cy, r, world = k) {
  const rand = rng(12 + world);
  const pal = palettes[k];
  glow(c, cx, cy, r * 1.64, pal[4] + 'af');
  const ring = (front) => {
    if (k !== 2 || world === 11) return;
    for (let y = -58; y < 58; y++)
      for (let x = -77; x < 77; x++) {
        const angle = world === 6 ? -0.86 : world === 8 ? 0.11 : 0.358;
        const u = x * Math.cos(angle) - y * Math.sin(angle),
          v = x * Math.sin(angle) + y * Math.cos(angle);
        const d = Math.sqrt(u * u + v * v * 18) / r;
        if (v > 0 !== front || d < 1.17 || d > 1.91) continue;
        const color =
          d > 1.86
            ? '#df9aff'
            : d > 1.78
              ? null
              : d > 1.68
                ? '#8f67e6'
                : d > 1.61
                  ? '#ffccff'
                  : d > 1.56
                    ? '#fff1fb'
                    : d > 1.38
                      ? '#df98ff'
                      : d > 1.32
                        ? null
                        : '#a26ded';
        if (color) pixel(c, x + cx, y + cy, color);
      }
  };
  if (world === 3 || world === 5) {
    for (let i = 0; i < 140; i++) {
      const a = (i * Math.PI) / 70,
        reach = r + (world === 3 ? Math.pow(Math.cos(a * 7), 12) * 14 : rand() * 8);
      for (let v = r; v < reach; v++)
        pixel(
          c,
          Math.round(cx + v * Math.cos(a)),
          Math.round(cy + v * Math.sin(a)),
          v > reach - 2 ? '#fff4a4' : pal[2],
          2,
          2,
        );
    }
  }
  ring(false);
  for (let i = -r; i <= r; i++)
    for (let j = -r; j <= r; j++) {
      const x = i / r,
        y = j / r,
        d = x * x + y * y;
      if (d > 1) continue;
      const z = Math.sqrt(1 - d),
        a = Math.atan2(x, z),
        b = Math.asin(y);
      const light = clamp(-x * 0.64 - y * 0.63 + z * 0.39 + rand() * 0.055);
      const u = a * 3 + 17 * world,
        v = b * 3 + 4 * k;
      const n = fbm(u, v),
        m = fbm(u * 1.8 + 7, v * 2);
      let shade = light * 4.4 + (n - 0.5) * 4 + 0.55;
      let colors = surface[k];
      if (k === 0) {
        if (n + m * 0.22 > 0.63) {
          shade = light * 4.6 + m * 3 - 1;
          colors = ['#043554', '#005162', '#037673', '#03a483', '#25ca90', '#77eaa1', '#c4f7ad'];
        }
        const clouds = fbm(u * 0.65, v * 3.8 + Math.sin(u * 2.2) * 0.55 + n);
        if (clouds > 0.64 || Math.abs(b) > 1.17) {
          colors = ['#194977', '#3276ae', '#6cbece', '#acede7', '#efffff', '#ffffff', '#ffffff'];
          shade = light * 4 + 1;
        }
      }
      if (k === 1) {
        const lava = Math.abs(fbm(1.5 * u + n, 1.5 * v + m) - 0.51);
        shade = light * 4.8 + (m - 0.5) * 3;
        if (lava < 0.043) shade += lava < 0.019 ? 3.6 : 1.6;
        if (n > 0.61) shade -= 1.3;
      }
      if (k === 2) {
        const band = v * 2.1 + u * 0.26 + 0.4 * Math.sin(u * 1.4) + n * 1.4;
        shade += Math.sin(band * 3.5) * 0.7 + Math.sin(band * 8) * 0.35;
        if (Math.sin(band * 3.5) > 0.8) shade += 0.8;
      }
      if (world === 4) {
        colors = ['#08273c', '#0f5977', '#228eae', '#45d3cf', '#84f3ff', '#c5fffd', '#ffffff'];
        shade = light * 4.4 + Math.floor(m * 3) - 0.6 + Math.abs(b) * 1.5;
        if (Math.abs(n - 0.48) < 0.032) shade -= 2;
      }
      if (world === 7 && Math.cos(a * 12) * Math.cos(b * 12) > 0.76) shade = 6;
      if (world === 9)
        shade = Math.max(0, light * 4 + Math.floor(n * 4) - 1) + (Math.abs(b) < 0.08 ? 2 : 0);
      if (world === 10) shade += Math.sin(24 * b + 4 * m);
      if (world === 11) shade = d < 0.52 ? 0 : d < 0.6 ? 6 : 2 + light * 3 + Math.cos(a * 6);
      let col = colors[Math.floor(Math.max(0, Math.min(6, shade)))];
      if (d > 0.89 && light > 0.4) col = colors[5];
      if (d > 0.948) col = light > 0.27 ? pal[3] : colors[3];
      if (d > 0.986 && light > 0.25) col = '#ffffff';
      pixel(c, cx + i, cy + j, col);
    }
  ring(true);
}
export function worlds(scope = document) {
  scope.querySelectorAll('.scene').forEach((cv, k) => {
    k = Number(cv.dataset.kind ?? k);
    const c = cv.getContext('2d'),
      rand = rng(k + 69),
      p = palettes[k];
    const w = (cv.width = 160),
      h = (cv.height = 132);
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#090d21');
    sky.addColorStop(0.5, p[0]);
    sky.addColorStop(0.9, p[1]);
    sky.addColorStop(1, p[2]);
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    glow(c, 80, 121, 67, p[2] + 'ab');
    stars(c, w, h, 134, rand);
    for (let i = 0; i < 40; i++) {
      const x = rand() * w,
        y = 74 + rand() * 44;
      pixel(c, x, y, p[2] + '44', Math.floor(rand() * 22) + 1);
    }
    const id = Number(cv.dataset.world ?? k);
    const radius = [37, 37, 33, 31, 34, 35, 30, 37, 32, 35, 33, 36][id];
    sphere(c, k, 80, 64, radius, id);
    if ([4, 7, 10].includes(id)) {
      sphere(c, k, 130, 50, 8);
      if (id !== 4) sphere(c, k, 30, 77, 5);
    }
    for (let layer = 0; layer < 4; layer++) {
      for (let x = 0; x < w; x++) {
        const side = Math.pow(Math.abs(x - 80) / 80, 1.5);
        const rough = fbm(x / 14, layer * 3 + 18 * k);
        const y =
          110 +
          layer * 6 +
          Math.sin(x / 24 + layer * 6 + k) * 3 -
          side * (18 + 25 * rough) +
          19 * (0.56 - rough);
        const col = [p[2] + 'a0', p[1], p[0], '#0b0e20'][layer];
        pixel(c, x, y, col, 1, 60);
        if (rough > 0.42) pixel(c, x, y, [p[3], p[2], p[1], p[1]][layer], 1, 1 + Math.floor(rand() * 2));
        if (k === 0 && layer === 2 && rand() > 0.62 && side > 0.15) {
          const ht = 3 + Math.floor(rand() * 10);
          for (let j = 0; j < ht; j++) {
            const br = Math.floor(j / 4);
            pixel(c, x - br, y - ht + j, col, 2 * br + 1);
          }
        }
        if (k === 1 && layer === 1 && rand() > 0.69) pixel(c, x, y - rand() * 10, p[3]);
        if (k === 2 && layer === 2 && rand() > 0.8) pixel(c, x, y - 9, p[0], 2, 11);
      }
    }
  });
}
const sprites = [
  [
    '      aaaaaa      ',
    '    aaeeeeeeaa    ',
    '   aeewwwwwwee a  ',
    '  aewwwwwwwweeaa  ',
    '  aewwaaaaaaaaeea ',
    ' aebwaaddddddaeea ',
    ' aebaadddffeeeda  ',
    ' aebadddfeddddda  ',
    ' aebadddddddddda  ',
    ' aebaacccddddca   ',
    '  aebaaaaaaaaa    ',
    '   abbeeeeeeba    ',
    '    aabbbbbaa     ',
    '  aaaabbffbbaaa   ',
    ' aewwebabbabeeea  ',
    ' aeeebbaaaabbeea  ',
    ' abeebbcffcbbeba  ',
    ' abbbbcaaaacbbba  ',
  ],
  [
    '        aa        ',
    '       affa       ',
    '        aa        ',
    '    aaaaeeaaaa    ',
    '   aeeewwwwee ea  ',
    '  aeaaaaaaaaaea   ',
    '  aaddddddddeaa   ',
    ' aaadddddddddaa a ',
    ' aeaaffdddffdaaea ',
    ' aeaaffdddffdaaea ',
    ' aeadddddddddaaea ',
    '  aaaaaaaaaaaaa   ',
    '   abbeeeeeeba    ',
    '     aabbbba a    ',
    '  aeeaeeeeeeaeea  ',
    ' aeweabaffabaewea ',
    ' aeebabbffbbabeea ',
    ' abbbaabbbbaabbba ',
  ],
];
export function portraits(scope = document) {
  scope.querySelectorAll('.avatar').forEach((cv, i) => {
    cv.width = 18;
    cv.height = 18;
    const c = cv.getContext('2d');
    const col = {
      a: '#090c20',
      b: i ? '#9a477a' : '#3482aa',
      c: '#134765',
      d: '#171931',
      e: i ? '#ff779c' : '#5be6f6',
      w: '#ffffff',
      f: i ? '#ffd57b' : '#9ffeff',
    };
    sprites[i].forEach((line, y) =>
      [...line].forEach((v, x) => {
        if (col[v]) pixel(c, x, y, col[v]);
      }),
    );
  });
}
