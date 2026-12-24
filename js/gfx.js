'use strict';
/* gfx.js: a 256x224 software framebuffer, a pixel font and drawing helpers. */

const W = 256, H = 224;
const fb = new Uint32Array(W * H);

const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOut = t => { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;
function seeded(s) { // small deterministic generator, so each stadium always looks the same
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/* ---------- colour (0xAABBGGRR, the byte order ImageData wants) ---------- */
const rgb = (r, g, b) => (0xff000000 | clamp(b, 0, 255) << 16 | clamp(g, 0, 255) << 8 | clamp(r, 0, 255)) >>> 0;
const colCache = {};
const C = h => colCache[h] ?? (colCache[h] = rgb(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)));
function mix(a, b, t) {
  const r = (a & 255) + ((b & 255) - (a & 255)) * t, g = (a >> 8 & 255) + ((b >> 8 & 255) - (a >> 8 & 255)) * t, u = (a >> 16 & 255) + ((b >> 16 & 255) - (a >> 16 & 255)) * t;
  return (0xff000000 | u << 16 | g << 8 | r) >>> 0;
}
const mul = (c, f) => rgb((c & 255) * f, (c >> 8 & 255) * f, (c >> 16 & 255) * f);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const INK = C('#1b0f24'), PAPER = C('#fff6dc'), WHITE = C('#ffffff');

/* ---------- basic drawing ---------- everything respects the clip box, so a comic panel can hold a whole scene */
const cb = { x0: 0, y0: 0, x1: W, y1: H };
function clip(x = 0, y = 0, w = W, h = H) { cb.x0 = Math.max(0, x | 0); cb.y0 = Math.max(0, y | 0); cb.x1 = Math.min(W, x + w | 0); cb.y1 = Math.min(H, y + h | 0); }
function px(x, y, c) { x |= 0; y |= 0; if (x >= cb.x0 && y >= cb.y0 && x < cb.x1 && y < cb.y1) fb[y * W + x] = c; }
function pxA(x, y, c, a) { x |= 0; y |= 0; if (x >= cb.x0 && y >= cb.y0 && x < cb.x1 && y < cb.y1) { const i = y * W + x; fb[i] = mix(fb[i], c, a); } }
function rect(x, y, w, h, c) {
  x |= 0; y |= 0; w |= 0; h |= 0;
  const x0 = Math.max(cb.x0, x), x1 = Math.min(cb.x1, x + w), y1 = Math.min(cb.y1, y + h);
  for (let j = Math.max(cb.y0, y); j < y1; j++) if (x1 > x0) fb.fill(c, j * W + x0, j * W + x1);
}
function rectA(x, y, w, h, c, a) {
  const x0 = Math.max(cb.x0, x | 0), x1 = Math.min(cb.x1, x + w | 0), y1 = Math.min(cb.y1, y + h | 0);
  for (let j = Math.max(cb.y0, y | 0); j < y1; j++) for (let i = x0; i < x1; i++) fb[j * W + i] = mix(fb[j * W + i], c, a);
}
function box(x, y, w, h, fill, edge = INK, hi) { // the game's window: ink edge, clipped corners, light top line
  rect(x + 1, y, w - 2, h, edge); rect(x, y + 1, w, h - 2, edge);
  rect(x + 2, y + 1, w - 4, h - 2, fill); rect(x + 1, y + 2, w - 2, h - 4, fill);
  if (hi) rect(x + 2, y + 1, w - 4, 1, hi);
}
function line(x0, y0, x1, y1, c, a = 1) {
  if (!isFinite(x0 + y0 + x1 + y1)) return;
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0;
  if (n > 900) return;
  const dx = (x1 - x0) / (n || 1), dy = (y1 - y0) / (n || 1);
  for (let i = 0; i <= n; i++) a >= 1 ? px(x0 + dx * i, y0 + dy * i, c) : pxA(x0 + dx * i, y0 + dy * i, c, a);
}
function disc(cx, cy, r, c, a = 1) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++)
    if ((x + .5 - cx) ** 2 + (y + .5 - cy) ** 2 <= r * r) a >= 1 ? px(x, y, c) : pxA(x, y, c, a);
}
function ring(cx, cy, r, c, th = 1, a = 1) {
  const o = r * r, n = (r - th) * (r - th);
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const d = (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2;
    if (d <= o && d >= n) pxA(x, y, c, a);
  }
}
function poly(pts, c) { // filled polygon, even-odd scanline
  let y0 = 1e9, y1 = -1e9;
  for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let y = Math.max(0, y0 | 0); y <= Math.min(H - 1, y1); y++) {
    const xs = [], yy = y + .5;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= yy) !== (b[1] <= yy)) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) rect(Math.round(xs[k]), y, Math.round(xs[k + 1]) - Math.round(xs[k]), 1, c);
  }
}
/* A comic-book burst: spiky star with an ink rim. */
function burst(cx, cy, rx, ry, n, c, rot = 0) {
  const mk = g => Array.from({ length: n * 2 }, (_, i) => {
    const a = i / (n * 2) * TAU + rot, k = i % 2 ? .72 + .07 * Math.sin(i * 7.3) : 1 + .13 * Math.sin(i * 5.1);
    return [cx + Math.cos(a) * (rx * k + g), cy + Math.sin(a) * (ry * k + g)];
  });
  poly(mk(4).map(p => [p[0] + 2, p[1] + 3]), INK); poly(mk(2), INK); poly(mk(0), c);
}
function halftone(x, y, w, h, c, sz = 6, k = .5) { // printed-comic dots that shrink towards the top
  for (let j = 0; j < h; j += sz) for (let i = 0; i < w; i += sz) {
    const r = sz * k * (j / h);
    if (r > .5) disc(x + i + (j / sz & 1 ? sz / 2 : 0), y + j, r, c);
  }
}
function sprite(s, x, y, flip) {
  x |= 0; y |= 0;
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const c = s.d[j * s.w + (flip ? s.w - 1 - i : i)]; if (c) px(x + i, y + j, c); }
}

/* ---------- font: 5x7 letters, each row one base-32 digit ---------- */
const GL = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf', H: 'hhhvhhh', I: 'e44444e', J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh',
  N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hhha444', Z: 'v1248gv',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  '.': '00000cc', ',': '0000c48', '!': '4444404', '¡': '4044444', '?': 'eh12404', '¿': '4048ghe', '-': '000e000', "'": '4400000', '"': 'aa00000', ':': '0cc0cc0', '/': '01248g0',
  '(': '2488842', ')': '8422248', '+': '044v440', '%': 'op248j3', '<': '048v840', '>': '042v240', '^': '04el444', '_': '444le40', '*': '44veeah', '#': 'aavavaa', '=': '00v0v00', '~': '0avve40'
};
const ACC = { 'Á': 'A1', 'É': 'E1', 'Í': 'I1', 'Ó': 'O1', 'Ú': 'U1', 'Ñ': 'N2', 'Ü': 'U3' };
const MARK = { 1: ['00010', '00100'], 2: ['01101', '10110'], 3: ['01010', '00000'] };
const glyphs = {};
function epx(m, w, h) { // the classic "scale2x" rule: rounds diagonals while keeping pixels hard
  const o = new m.constructor(w * h * 4), g = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = g(x, y), a = g(x, y - 1), b = g(x + 1, y), c = g(x - 1, y), d = g(x, y + 1), i = y * 2 * w * 2 + x * 2;
    o[i] = c === a && c !== d && a !== b ? a : p; o[i + 1] = a === b && a !== c && b !== d ? b : p;
    o[i + w * 2] = d === c && d !== b && c !== a ? c : p; o[i + w * 2 + 1] = b === d && b !== a && d !== c ? d : p;
  }
  return o;
}
function glyph(ch, s) {
  const key = ch + s; if (glyphs[key]) return glyphs[key];
  let base = ch, mark = 0;
  if (ACC[ch]) { base = ACC[ch][0]; mark = ACC[ch][1]; }
  const rows = (GL[base] || GL['?']).split('').map(c => parseInt(c, 32));
  let m = new Uint8Array(5 * 10), w = 5, h = 10;
  rows.forEach((r, y) => { for (let x = 0; x < 5; x++) m[(y + 3) * 5 + x] = r >> 4 - x & 1; });
  if (mark) MARK[mark].forEach((r, y) => { for (let x = 0; x < 5; x++) m[y * 5 + x] = +r[x]; });
  let l = 5, r = 0; for (let i = 0; i < 50; i++) if (m[i]) { l = Math.min(l, i % 5); r = Math.max(r, i % 5); }
  if (/\d/.test(ch)) { l = 0; r = 4; }
  const nw = r - l + 1, t = new Uint8Array(nw * 10);
  for (let y = 0; y < 10; y++) for (let x = 0; x < nw; x++) t[y * nw + x] = m[y * 5 + x + l];
  m = t; w = nw;
  let k = 1;
  if (s % 3 === 0) { const o = new Uint8Array(w * h * 9); for (let y = 0; y < h * 3; y++) for (let x = 0; x < w * 3; x++) o[y * w * 3 + x] = m[(y / 3 | 0) * w + (x / 3 | 0)]; m = o; w *= 3; h *= 3; k = 3; }
  while (k < s) { m = epx(m, w, h); w *= 2; h *= 2; k *= 2; }
  return glyphs[key] = { m, w, h };
}
function textW(str, s = 1, sp = 1) { let w = 0; for (const c of str) w += c === ' ' ? 3 * s + sp * s : glyph(c, s).w + sp * s; return Math.max(0, w - sp * s); }
/* What the button is called depends on whether there are keys or a touch pad. */
const said = s => { s = String(s).toUpperCase(); return ptr.touch ? s.replace(/\bESPACIO\b/g, 'PATEAR').replace(/\bLA C\b/g, 'EFECTO') : s; };
/* o: {s scale, c colour, g [top,bottom] gradient, o outline, sh shadow, a align l|c|r, wob wobble time, sl slant: pixels down per letter} */
function text(x, y, str, o = {}) {
  str = said(str);
  const s = o.s || 1, sp = 1, w = textW(str, s, sp);
  x = Math.round(o.a === 'c' ? x - w / 2 : o.a === 'r' ? x - w : x); y = Math.round(y) - 3 * s;
  const pass = (dx, dy, col, grad) => {
    let cx = x + dx, n = 0;
    for (const ch of str) {
      if (ch === ' ') { cx += 3 * s + sp * s; n++; continue; }
      const g = glyph(ch, s), wy = (o.wob === undefined ? 0 : Math.round(Math.sin(o.wob * 5 + n * .7) * s * .7)) + Math.round(n * (o.sl || 0));
      for (let j = 0; j < g.h; j++) {
        const yy = y + dy + wy + j; if (yy < cb.y0 || yy >= cb.y1) continue;
        const c = grad ? mix(grad[0], grad[1], clamp(Math.floor((j - 3 * s) / (7 * s) * 6) / 5, 0, 1)) : col;
        for (let i = 0; i < g.w; i++) if (g.m[j * g.w + i]) { const xx = cx + i; if (xx >= cb.x0 && xx < cb.x1) fb[yy * W + xx] = c; }
      }
      cx += g.w + sp * s; n++;
    }
  };
  if (o.o !== undefined) {
    const k = s >= 4 ? 2 : 1;
    if (o.sh !== undefined) for (let d = 1; d <= k + 1; d++) for (const [a, b] of [[-k, d + k], [0, d + k], [k, d + k]]) pass(a, b, o.sh);
    for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) if (i || j) pass(i, j, o.o);
  } else if (o.sh !== undefined) pass(1, 1, o.sh);
  pass(0, 0, o.c ?? WHITE, o.g);
  return w;
}
function wrap(str, max, s = 1) {
  const out = []; let l = '';
  for (const w of said(str).split(' ')) { const t = l ? l + ' ' + w : w; if (textW(t, s) > max && l) { out.push(l); l = w; } else l = t; }
  if (l) out.push(l); return out;
}

/* ---------- comic furniture ---------- */
function round(x, y, w, h, r, c) { for (let j = 0; j < h; j++) { const d = j < r ? r - j - .5 : j >= h - r ? j - (h - r) + .5 : 0, i = d ? Math.round(r - Math.sqrt(r * r - d * d)) : 0; rect(x + i, y + j, w - i * 2, 1, c); } }
/* Speech balloon. (x, y) is the middle of its top edge, to: [x, y] the mouth, n: letters typed so far, shout: jagged edge. */
function balloon(x, y, str, o = {}) {
  const lines = wrap(str, o.max || 92), w = Math.max(...lines.map(l => textW(l))) + 13, h = lines.length * 10 + 8, X = clamp(Math.round(x - w / 2), cb.x0 + 3, Math.max(cb.x0 + 3, cb.x1 - w - 3)), c = o.c ?? WHITE;
  const cx = X + w / 2, cy = y + h / 2;
  if (o.shout) {
    const mk = g => Array.from({ length: 30 }, (_, i) => { const a = i / 30 * TAU, k = (i & 1 ? 1 : 1.14 + .06 * Math.sin(i * 5)) , q = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** .55; return [cx + Math.cos(a) * ((w / 2 + 1) * k / q + g), cy + Math.sin(a) * ((h / 2 + 1) * k / q + g)]; });
    poly(mk(2), INK); if (o.to) tail(cx, cy, o.to, INK, 1.5); poly(mk(0), c); if (o.to) tail(cx, cy, o.to, c, 0);
  } else { round(X - 1, y - 1, w + 2, h + 2, 7, INK); if (o.to) tail(cx, cy, o.to, INK, 1.5); round(X, y, w, h, 6, c); if (o.to) tail(cx, cy, o.to, c, 0); }
  let left = o.n ?? 1e9; lines.forEach((l, i) => { if (left > 0) text(Math.round(cx - textW(l) / 2), y + 6 + i * 10, l.slice(0, left), { c: o.ink ?? INK }); left -= l.length; });
  return h;
}
function tail(cx, cy, [tx, ty], c, g) { const a = Math.atan2(ty - cy, tx - cx), px = Math.cos(a), py = Math.sin(a), k = 5 + g, bx = clamp(cx + px * 12, cx - 30, cx + 30); poly([[bx - py * k, cy + px * k], [bx + py * k, cy - px * k], [tx + px * g * 1.6, ty + py * g * 1.6]], c); }
/* Narrator's box, the yellow one in the corner of a panel. */
function caption(x, y, str, o = {}) { const lines = wrap(str, o.max || 150), w = Math.max(...lines.map(l => textW(l))) + 9, h = lines.length * 10 + 5; if (o.a === 'r') x -= w; if (o.a === 'c') x -= w >> 1; if (o.b) y -= h; rect(x + 2, y + 2, w, h, INK); rect(x, y, w, h, INK); rect(x + 1, y + 1, w - 2, h - 2, o.c ?? C('#ffe050')); lines.forEach((l, i) => text(x + 5, y + 4 + i * 10, l, { c: o.ink ?? INK })); return h; }
/* Sound words: they punch in big, tilt, and sit on a jagged star. */
function pow(str, x, y, t, o = {}) {
  if (t < 0) return; const s = t < .05 ? 2 : t < .11 ? (o.s || 3) + 1 : o.s || 3, w = textW(said(str), s), sl = o.sl ?? -1, n = str.length; x = clamp(x, w / 2 + 10, W - w / 2 - 10);
  if (o.star) burst(x, y + s * 3.5, w / 2 + 13, s * 5 + 6, 11, C(o.star), .2); text(x, y - sl * n / 2, str, { a: 'c', s, sl, g: (o.g || ['#ffffff', '#ffe050']).map(C), o: INK, sh: INK });
}
function speed(cx, cy, r, c, t = 0, n = 46) { for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.sin(i * 7.1) * .06, q = r * (1 + .35 * Math.sin(i * 12.9 + Math.floor(t * 14) * 2.3)), w = .012 + .012 * Math.abs(Math.sin(i * 3.3)); poly([[cx + Math.cos(a) * q, cy + Math.sin(a) * q], [cx + Math.cos(a - w) * 330, cy + Math.sin(a - w) * 330], [cx + Math.cos(a + w) * 330, cy + Math.sin(a + w) * 330]], c); } }
const bigCache = new Map();
function big(s, n = 1) { for (; n > 0; n--) { let q = bigCache.get(s); if (!q) bigCache.set(s, q = { w: s.w * 2, h: s.h * 2, d: epx(s.d, s.w, s.h) }); s = q; } return s; } // twice the size, corners rounded

/* ---------- whole-screen effects ---------- */
const post = { mos: 0, fade: 0, flash: 0, shake: 0, out: false };
const tmpfb = new Uint32Array(W * H);
function applyPost() {
  if (post.shake > .3) {
    const ox = Math.round(rnd(-post.shake, post.shake)), oy = Math.round(rnd(-post.shake, post.shake));
    tmpfb.set(fb);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) fb[y * W + x] = tmpfb[clamp(y + oy, 0, H - 1) * W + clamp(x + ox, 0, W - 1)];
  }
  const m = Math.round(post.mos * 15) + 1;
  if (m > 1) for (let y = 0; y < H; y++) { const sy = Math.min(H - 1, (y / m | 0) * m + (m >> 1)); for (let x = 0; x < W; x++) if (x % m === 0 || y % m === 0 || true) tmpfb[y * W + x] = fb[sy * W + Math.min(W - 1, (x / m | 0) * m + (m >> 1))]; }
  if (m > 1) fb.set(tmpfb);
  if (post.fade > 0) for (let i = 0; i < fb.length; i++) fb[i] = mix(fb[i], INK, post.fade);
  if (post.flash > .02) for (let i = 0; i < fb.length; i++) fb[i] = mix(fb[i], WHITE, post.flash);
  post.shake *= .86; post.flash *= .82;
  if (!post.out) { post.mos = Math.max(0, post.mos - .07); post.fade = Math.max(0, post.fade - .07); }
}
