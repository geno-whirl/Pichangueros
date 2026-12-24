'use strict';
/* scene.js: the stadium, the goal, the ball and the weather. One fixed view from behind the kicker.
   Pitch positions are (x, u): x in goal-line pixels from the middle, u from 0 (penalty spot) to 1 (goal line). */

const GOAL = { y: 140, hw: 88, h: 56 };               // goal line on screen, half width, bar height
const scaleAt = u => 1 / lerp(1 / 1.5, 1, u);         // things get 1.5 times bigger from goal to spot
const groundY = u => 34 + 106 * scaleAt(u);
const screenX = (x, u) => 128 + x * scaleAt(u);

const VENUES = [
  { name: 'Campo Trébol', grass: ['#58b848', '#4aa83e'], line: '#f4fff0', sky: '#88d8f8', stand: '#5868a8', wall: '#98a8d0', light: 1 },
  { name: 'Faro Viejo', grass: ['#6cae48', '#5c9c40'], line: '#fff4e0', sky: '#ff9c68', stand: '#80508c', wall: '#c8886c', light: .94, tint: '#ff8848', ta: .1 },
  { name: 'Calle Charcos', grass: ['#3c9858', '#328a50'], line: '#e4f4f0', sky: '#7890a8', stand: '#485c78', wall: '#68809c', light: .84, tint: '#385878', ta: .14, fx: 'rain' },
  { name: 'Bosque Búho', grass: ['#2c8c58', '#247c4e'], line: '#e8f0ff', sky: '#181440', stand: '#30285c', wall: '#483c80', light: .72, tint: '#2820a0', ta: .16, fx: 'night' },
  { name: 'Estadio Copo', grass: ['#dcecf8', '#cadef0'], line: '#e84860', sky: '#a8c8e8', stand: '#506090', wall: '#88a4cc', light: 1, fx: 'snow' }
];
const ADS = [['JUEGO LIMPIO', '#ffd840', '#303060'], ['GOMA GLOBO', '#f078b0', '#ffffff'], ['PUNTA BRINCO', '#2850c8', '#ffffff'], ['LIMONADA', '#30b868', '#ffffff'], ['BOTINES ZAS', '#ffffff', '#e82c3c'], ['A DIVERTIRSE', '#ff8828', '#ffffff']];

/* ---------- backdrop ---------- four pictures per match: two calm, two cheering */
function buildBackdrop(venue, a, b) {
  const V = VENUES[venue], keep = fb.slice(), out = [], line = C(V.line); clip();
  for (let f = 0; f < 4; f++) {
    const R = seeded(77 + venue), hot = f > 1;
    rect(0, 0, W, 72, C(V.stand));
    for (let r = 0; r < 7; r++) { // rows of fans, back row first
      const y = -3 + r * 10, dim = V.light * (.62 + r * .065);
      rect(0, y + 8, W, 3, mul(C(V.stand), .7));
      for (let i = -1; i < 27; i++) {
        const own = R(), who = i < 13 ? a : b, shirt = own < .62 ? who.kit[0] : own < .74 ? who.kit[2] : pick2(['#ffffff', '#f8d048', '#70c8f8', '#f078b0', '#58b868'], R()), sk = SKIN['abcd'[R() * 4 | 0]], hair = pick2(['#302030', '#784428', '#e8a840', '#d85028', '#402838', '#a85830'], R()), beat = R() < .5, empty = R() < .05;
        if (empty) continue;
        const up = hot ? beat === (f === 2) || R() < .3 : 0, pose = up ? 'up' : 'sit', dy = hot ? (up ? -2 : 0) : (beat === (f === 0) ? -1 : 0);
        const m = c => { let q = mul(C(c), dim); return V.tint ? mix(q, C(V.tint), V.ta) : q; };
        const pal = { k: INK, h: m(hair), s: m(sk[0]), w: m(shirt), x: m('#' + hex(shade(shirt))), m: m('#a83048') };
        sprite(bakeOnce(FAN[pose], pal), i * 10 + (r & 1) * 5, y + dy - 1);
      }
    }
    const cloth = (x, y, s, c, fg) => { const w = textW(s) + 10, d = hot ? (f & 1) : 0; rect(x, y - d, w, 13, INK); rect(x + 1, y - d + 1, w - 2, 11, mul(C(c), V.light)); text(x + 5, y - d + 3, s, { c: C(fg) }); };
    cloth(7, 44, '¡' + a.abbr + '!', a.kit[0], a.kit[1]); cloth(214, 24, '¡' + b.abbr + '!', b.kit[0], b.num); cloth(102, 52, '¡VAMOS, CABROS!', '#ffffff', '#2850c8');
    rect(0, 68, W, 5, INK); rect(0, 69, W, 3, mul(WHITE, V.light * .92)); for (let x = 4; x < W; x += 16) rect(x, 72, 2, 8, INK);
    const wall = mul(C(V.wall), Math.max(.8, V.light)); rect(0, 73, W, 38, wall); halftone(0, 74, W, 37, mul(wall, .86), 6, .5); rect(0, 73, W, 2, mul(wall, 1.15));
    rect(0, 107, W, 18, INK); ADS.forEach((_, i) => { const [t, bg, fg] = ADS[(i + venue) % ADS.length], x = i * 86 - 86 + 18; rect(x, 108, 85, 16, mul(C(bg), V.light)); rect(x, 108, 85, 2, mix(mul(C(bg), V.light), WHITE, .4)); text(x + 42, 113, t, { a: 'c', c: mul(C(fg), V.light) }); });
    for (let y = 125; y < H; y++) { const u = (1 / ((y - 34) / 106) - 1 / 1.5) / (1 - 1 / 1.5), band = Math.floor(u * 6 + 40) & 1; rect(0, y, W, 1, C(V.grass[band])); }   // mown stripes
    const T = seeded(5), tuft = C(V.grass[1]), hi = mix(C(V.grass[0]), WHITE, .16);
    for (let i = 0; i < 260; i++) { const x = T() * W | 0, y = 126 + T() ** .7 * 97 | 0; px(x, y, i & 1 ? tuft : hi); if (y > 165) px(x + 1, y - 1, i & 1 ? tuft : hi); }
    rect(0, GOAL.y, W, 2, line); rect(0, 163, W, 2, line);                                                           // goal line, six-yard line
    rect(126, 193, 5, 2, line);
    if (V.fx === 'rain') for (const [x, y, w] of [[52, 178, 18], [206, 186, 22], [160, 212, 16]]) { for (let j = -3; j <= 3; j++) rect(x - w * Math.sqrt(1 - j * j / 12) | 0, y + j, w * 2 * Math.sqrt(1 - j * j / 12) | 0, 1, C(j < 0 ? '#588cb0' : '#78acc8')); }
    out.push(fb.slice());
  }
  fb.set(keep); return out;
}
const pick2 = (a, r) => a[r * a.length | 0];
const hex = c => [c & 255, c >> 8 & 255, c >> 16 & 255].map(v => v.toString(16).padStart(2, '0')).join('');
const fanCache = new Map();
function bakeOnce(rows, pal) { const k = rows[0] + Object.values(pal).join(); let s = fanCache.get(k); if (!s) { s = blank(8, rows.length); put(s, rows, 0, 0, pal); fanCache.set(k, s); } return s; }

/* ---------- goal ---------- */
function drawNet(net) { // a grid whose knots are pushed outward around the point the ball hit
  const c = C('#f0f4ff'), n = 20, m = 9, top = GOAL.y - GOAL.h, bk = 78, bt = top + 7, bh = (133 - bt) / m, knot = (i, j) => {
    let x = 128 - bk + i * bk * 2 / n, y = bt + j * bh; const d = (x - net.x) ** 2 + (y - net.y) ** 2, p = net.a * Math.exp(-d / 460);
    return [x + (x - net.x) * p * .045, y - p * 5 + (y - net.y) * p * .03];
  };
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const [x, y] = knot(i, j); if (i < n) { const q = knot(i + 1, j); line(x, y, q[0], q[1], c, .5); } if (j < m) { const q = knot(i, j + 1); line(x, y, q[0], q[1], c, .5); } }
  for (const s of [-1, 1]) for (let j = 0; j <= m; j++) line(128 + s * GOAL.hw, top + j * GOAL.h / m, 128 + s * bk, bt + j * bh, c, .5);
  for (let i = 0; i <= n; i += 2) line(128 - GOAL.hw + i * GOAL.hw * 2 / n, top - 1, 128 - bk + i * bk * 2 / n, bt, c, .4);
}
function drawFrame(shake = 0) {
  const s = Math.round(Math.sin(shake * 40) * shake * 3), top = GOAL.y - GOAL.h - 3 + s, l = 128 - GOAL.hw - 4, r = 128 + GOAL.hw, g = C('#c0c8e0');
  rect(l - 1, top - 1, r - l + 6, 6, INK); rect(l - 1, top, 6, GOAL.y - top + 3, INK); rect(r - 1, top, 6, GOAL.y - top + 3, INK);
  rect(l, top, r - l + 4, 4, WHITE); rect(l, top + 3, r - l + 4, 1, g);
  for (const x of [l, r]) { rect(x, top, 4, GOAL.y - top + 2, WHITE); rect(x + 3, top + 4, 1, GOAL.y - top - 2, g); }
}

/* ---------- ball and shadows ---------- */
function shadow(x, y, w) { const c = rgb(20, 30, 50); w = Math.round(w); for (const [dy, k] of [[-1, .7], [0, 1], [1, .7]]) rectA(Math.round(x - w * k), Math.round(y) + dy, Math.round(w * k) * 2, 1, c, .32); }
function drawBall(b, noShadow) {
  const s = scaleAt(b.u), x = screenX(b.x, b.u), g = groundY(b.u), size = b.u < .22 ? 0 : b.u < .55 ? 1 : b.u < .96 ? 2 : 3, S = BALLS[size];
  if (!noShadow) shadow(x, g, 4.5 * s / 1.3);
  const r = S[0].length, spr = bake('ball' + size + (b.spin & 1), S[b.spin & 1], BASEPAL);
  if (b.trail) for (const [i, q] of b.trail.entries()) { const qx = screenX(q.x, q.u), qy = groundY(q.u) - q.h * scaleAt(q.u) - r / 2, z = Math.max(1, Math.round((i + 1) / b.trail.length * r * .4)); rect(Math.round(qx - z / 2), Math.round(qy - z / 2), z, z, b.power ? C(i & 1 ? '#ffd840' : '#ff7030') : C('#e8f4ff')); }
  sprite(spr, Math.round(x - r / 2), Math.round(g - b.h * s) - r + 1);
}

/* ---------- weather, confetti ---------- */
const flakes = Array.from({ length: 70 }, (_, i) => ({ x: i * 53 % 256, y: i * 97 % 224, v: .4 + i % 5 * .15, p: i }));
let bits = [];
function confetti(n, cols, x0 = 0, x1 = W) { for (let i = 0; i < n; i++) bits.push({ x: rnd(x0, x1), y: rnd(-60, -2), vx: rnd(-.3, .3), vy: rnd(.7, 1.5), c: C(pick(cols)), p: rnd(9) }); }
function drawWeather(fx, t) {
  if (fx === 'rain') for (let i = 0; i < 60; i++) { const y = (i * 71 + t * 330 + i % 7 * 20) % 240, x = (i * 47 - y * .25 + 300) % 256; line(x, y - 5, x - 1.5, y, C('#c8e4f8'), .5); if (i % 6 === 0) { const sy = 145 + i * 31 % 76, sx = i * 67 % 256; if ((t * 6 + i) % 3 < 1) rect(sx, sy, 3, 1, C('#c8e4f8')); } }
  if (fx === 'snow') for (const f of flakes) { f.y += f.v; f.x += Math.sin(t + f.p) * .25; if (f.y > H) f.y = -2; const z = f.v > .8 ? 2 : 1; rect((f.x + 256) % 256, f.y, z, z, WHITE); }
  if (fx === 'night') for (const s of [0, 1]) for (let i = 0; i < 4; i++) { const x = s ? 236 + i * 4 : 6 + i * 4; rect(x, 5, 3, 3, C('#fffbd0')); rect(x, 9, 3, 3, C('#fffbd0')); }
}
function drawBits() { bits = bits.filter(b => b.y < H + 4); for (const b of bits) { b.x += b.vx + Math.sin(b.y * .08 + b.p) * .4; b.y += b.vy; const flat = Math.sin(b.y * .3 + b.p) > 0; rect(b.x, b.y, flat ? 3 : 2, flat ? 2 : 3, b.c); } }
