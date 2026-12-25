'use strict';
/* game.js: input, screens and the shootout. Every screen is a generator: it draws one frame, then yields. */
const DT = 1 / 60;

/* ---------- input ---------- x is the "curve" button */
const keys = new Set(), hits = new Set();
const mkIn = () => ({ l: 0, r: 0, u: 0, d: 0, a: 0, x: 0, L: 0, R: 0, U: 0, D: 0, A: 0, X: 0 });
const IN = { any: mkIn(), p: [mkIn(), mkIn()], ok: 0, back: 0 };
const ptr = { x: 128, y: 100, touch: matchMedia('(pointer: coarse)').matches ? 1 : 0, down: 0, tap: 0, _tap: 0, moved: 0, _mv: 0 }, btn = { l: 0, r: 0, u: 0, d: 0, a: 0, x: 0 };
const KEY = [
  { l: ['KeyA'], r: ['KeyD'], u: ['KeyW'], d: ['KeyS'], a: ['KeyF', 'Space'], x: ['KeyC', 'ShiftLeft'] },
  { l: ['ArrowLeft'], r: ['ArrowRight'], u: ['ArrowUp'], d: ['ArrowDown'], a: ['KeyL', 'Enter'], x: ['KeyK', 'ShiftRight'] }
];
KEY[2] = Object.fromEntries(Object.keys(KEY[0]).map(k => [k, [...KEY[0][k], ...KEY[1][k], ...(k === 'a' ? ['KeyX', 'KeyZ'] : [])]]));
const GAMEKEYS = new Set([...Object.values(KEY[2]).flat(), 'Escape', 'Backspace']);
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
  if (GAMEKEYS.has(e.code)) e.preventDefault(); wake(); if (e.repeat) return;
  keys.add(e.code); hits.add(e.code);
  if (e.code === 'KeyM') toggleMute(); if (e.code === 'KeyP') togglePause(); if (e.code === 'KeyT') toggleTV();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); ptr.down = 0; for (const k in btn) btn[k] = 0; });
/* The curve is a switch: one press turns it on, another turns it off. Holding it works too. With two players it is hold only, so the keeper cannot see it coming. */
let curl = 0;
function setCurl(v) { curl = v ? 1 : 0; document.getElementById('curve').setAttribute('aria-pressed', !!curl); }
function readInput() {
  const f = (o, m, ex) => { for (const k of 'lrudax') { const h = m[k].some(c => keys.has(c)) || (ex && ex[k]), j = m[k].some(c => hits.has(c)) || (ex && ex[k] && !o[k]); o[k] = h ? 1 : 0; o[k.toUpperCase()] = j ? 1 : 0; } };
  f(IN.p[0], KEY[0]); f(IN.p[1], KEY[1]); f(IN.any, KEY[2], { ...btn, a: btn.a || (ptr.down && !ptr.touch) });
  ptr.tap = ptr._tap; ptr._tap = 0; ptr.moved = ptr._mv; ptr._mv = 0;
  IN.ok = IN.any.A || ptr.tap; IN.back = hits.has('Escape') || hits.has('Backspace'); hits.clear();
}

/* ---------- helpers ---------- */
let S = null, M = null;                                          // the penalty being taken, the match being played
const YEL = C('#ffe050'), NAVY = C('#1c2458'), RED = C('#e82c3c');
function* out(mosaic = 1, n = 12) { const keep = fb.slice(); post.out = true; for (let i = 0; i <= n; i++) { fb.set(keep); post.mos = mosaic * i / n; post.fade = i / n; yield; } post.out = false; }
const store = { get stage() { try { return +(localStorage.getItem('pichangueros-copa') ?? localStorage.getItem('traviesos-copa')) || 0; } catch { return 0; } }, set stage(v) { try { localStorage.setItem('pichangueros-copa', v); } catch { /* private mode */ } } };
function backdropOf(venue, a, b) { const k = venue + a.abbr + b.abbr; if (backdropOf.k !== k) { backdropOf.k = k; backdropOf.v = buildBackdrop(venue, a, b); } return backdropOf.v; }
const ballPic = (size, turn = 0) => bake('ball' + size + turn, BALLS[size][turn], BASEPAL);
const pages = () => { for (const [x, y, w, h] of [[0, 0, W, 3], [0, H - 3, W, 3], [0, 0, 3, H], [W - 3, 0, 3, H]]) rect(x, y, w, h, PAPER); for (const [x, y, w, h] of [[3, 3, W - 6, 1], [3, H - 4, W - 6, 1], [3, 3, 1, H - 6], [W - 4, 3, 1, H - 6]]) rect(x, y, w, h, INK); };   // the match is one big comic panel
const hint = s => caption(8, 8, s, { c: WHITE, max: 226 });

/* ---------- drawing a penalty ---------- */
/* Five balls a side, used up from the top; what became of each one is stamped in its place. */
function drawHud() {
  M.t.forEach((T, s) => {
    const n = M.pips[s].length, from = Math.max(0, Math.max(n + (S && S.side === s && !S.done ? 1 : 0), 5) - 5), on = S && S.side === s;
    for (let i = 0; i < 5; i++) {
      const v = M.pips[s][from + i], x = s ? 241 : 15, y = 137 + i * 14, using = on && !S.done && n === from + i;
      if (v === undefined) { if (!using) sprite(ballPic(1), x - 4, y - 4); continue; }
      disc(x, y, 5.5, INK); disc(x, y, 4.5, C(v ? '#30b858' : '#e83048')); if (v) { line(x - 2, y, x - 1, y + 2, WHITE); line(x - 1, y + 2, x + 3, y - 2, WHITE); } else for (let j = -2; j < 3; j++) { px(x + j, y + j, WHITE); px(x + j, y - j, WHITE); }
    }
    text(s ? 249 : 7, 206, T.abbr, { a: s ? 'r' : 'l', c: on ? YEL : WHITE, o: INK });
  });
}
/* The score only appears between kicks: it slides in over the crowd, waits, and slides away. */
const SCORE_TIME = 2;
function drawScore(t) {
  if (t < 0 || t > SCORE_TIME) return; const ox = t < .3 ? -(1 - easeOut(t / .3)) * 260 : t > SCORE_TIME - .25 ? ((t - SCORE_TIME + .25) / .25) ** 2 * 260 : 0;
  M.t.forEach((T, s) => { const x = (s ? 188 : 68) + ox; text(x, 12, T.abbr, { a: 'c', s: 3, g: [WHITE, C('#ffa030')], o: INK, sh: INK }); text(x, 38, M.score[s], { a: 'c', s: 3, g: [WHITE, C('#58b8ff')], o: INK, sh: INK }); });
}
const puff = (x, y, kind = 'dust', c) => S.fx.push({ x, y, kind, t: 0, c });
function drawFx() {
  S.fx = S.fx.filter(f => f.t < (f.kind === 'dust' ? .4 : .22)); for (const f of S.fx) {
    f.t += DT; if (f.kind === 'dust') { const k = f.t / .4; for (const [dx, r] of [[-5, 3], [0, 4], [5, 2.5]]) { const q = r * (1 - k * .8); disc(f.x + dx * (1 + k), f.y - k * 6, q + 1, INK); disc(f.x + dx * (1 + k), f.y - k * 6, q, WHITE); } }
    else { const q = 1 + f.t * 3; burst(f.x, f.y, (f.r || 9) * q, (f.r || 9) * .8 * q, 8, C(f.c || '#ffe050'), f.x); }
  }
}
/* A small flag over the character you control. */
function flag(x, y, s) { const b = Math.round(Math.sin(S.t * 9)); const w = textW(s) + 7; rect(x - (w >> 1) - 1, y - 3 + b, w + 2, 15, INK); rect(x - (w >> 1), y - 2 + b, w, 13, YEL); text(x, y + 2 + b, s, { a: 'c', c: INK }); poly([[x - 4, y + 11 + b], [x + 4, y + 11 + b], [x, y + 16 + b]], INK); }
function drawKickScene() {
  S.t += DT; S.net.a *= .9; S.shake = Math.max(0, S.shake - DT * 2);
  const hot = S.cheer > 0; if (hot) S.cheer -= DT;
  fb.set(M.bg[hot ? 2 + (Math.floor(S.t * 7) & 1) : Math.floor(S.t * 2.2) & 1]);
  const V = VENUES[M.venue], b = S.b, K = S.K, inNet = b.u > 1.01, flying = /flat|high|launch/.test(K.pose);
  if (S.lines > 0) { S.lines -= DT; speed(128, 116, 128, WHITE, S.t, 34); }
  drawNet(S.net); if (inNet && b.mode !== 'gone' && b.mode !== 'held') drawBall(b);
  drawFrame(S.shake);
  shadow(128 + K.x, GOAL.y + 1, flying ? 20 : 12);
  if (K.st === 'dive' && SIDE.test(K.kind) && K.y > 3) for (let i = 0; i < 4; i++) { const y = GOAL.y - K.y - 4 - i * 6, x = 128 + K.x - K.dir * (22 + i % 2 * 6); line(x, y, x - K.dir * (14 + i * 3), y + 2, WHITE); }
  drawPerson(K.L, K.pose, 128 + K.x, GOAL.y + 1 - K.y - (K.hop || 0), { flip: K.dir < 0 && flying, mood: K.mood || 'focus' });
  if (!inNet && b.mode !== 'gone' && b.mode !== 'held') drawBall(b);
  if (b.mode === 'held') { const P = BODY[K.pose].hit, h = flying ? P[0] : [0, 8]; sprite(ballPic(2), Math.round(128 + K.x + h[0] * (flying ? K.dir : 1) - 3), Math.round(GOAL.y - K.y - (K.hop || 0) - h[1] - 3)); }
  drawHud(); const k = S.k; shadow(k.x, k.y, 11); drawPerson(k.L, k.pose, k.x, k.y - k.hop, { flip: k.flip, mood: k.mood });
  drawFx(); drawWeather(V.fx, S.t); drawBits(); pages();
  if (curl && S.side === 0 && !S.b.shot) caption(128, 219, 'Con efecto', { a: 'c', b: 1 });
}

/* ---------- one penalty ---------- side 0 is the left team */
const START = [56, 213], PLANT = [112, 199];                     // where every kicker waits, and the planted foot
function* takeShot(side) {
  const T = M.t[side], O = M.t[1 - side], L = T.squad[M.pips[side].length % T.squad.length], K = newKeeper(O.gk), b = newBall(), lv = M.level;
  const kIn = M.two ? IN.p[side] : side === 0 ? IN.any : null, gIn = M.two ? IN.p[1 - side] : side === 1 ? IN.any : null;
  const k = { L, x: START[0], y: START[1], pose: 'stand', hop: 0, flip: 0 };
  S = { side, t: 0, k, K, b, net: { x: 128, y: 120, a: 0 }, shake: 0, cheer: 0, lines: 0, fx: [] };
  let shoot = kIn ? null : planKick(lv, 0); const helping = M.kicks < 4 && !M.two, mine = kIn || gIn, tag = M.two ? (kIn === IN.p[0] ? ['J1', 'J2'] : ['J2', 'J1']) : ['TÚ', 'TÚ'];
  K.stretch = gIn ? 1 : .86 + lv * .14; K.beat = pick([0, 2]); if (M.sudden) FX.heart();
  const useDive = () => { if (gIn && gIn.A && K.st === 'ready') { dive(K, gIn.r - gIn.l, gIn.u - gIn.d); FX.swoosh(); } };
  const keep = () => { if (gIn) { useDive(); moveKeeper(K, DT, K.st === 'ready' ? gIn.r - gIn.l : 0); } else if (K.st === 'ready') rock(K, DT); else moveKeeper(K, DT, 0); };
  const flags = () => { if (kIn && k.pose === 'stand') flag(k.x, k.y - 55, tag[0]); if (gIn && K.st === 'ready' && S.t % .6 < .4) flag(128 + K.x, GOAL.y - 52, tag[1]); };

  /* Waiting. The kicker has one spot; the keeper rocks from side to side. */
  const cpuWait = rnd(1.3, 2.4);
  for (let t = 0; ; t += DT) {
    k.hop = t % .9 < .12 ? 1 : 0; keep(); drawKickScene(); flags();
    if (t < 1.5) caption(8, 8, M.two ? '¡Patea ' + L.name + '!' : kIn ? '¡Te toca, ' + L.name + '!' : 'Patea ' + L.name + '. ¡Atájala!', { max: 200 });
    else if (helping) { if (kIn) hint(M.kicks < 2 ? 'ESPACIO: tomar carrera. Una flecha al golpear: lado y altura' : 'ESPACIO otra vez justo al golpear: ¡tiro fuerte!'); else hint('Mira la pelota. Flecha + ESPACIO: volar'); }
    if (t > 7 && kIn && t % .5 < .3) text(128, 70, Math.ceil(10 - t), { a: 'c', s: 3, c: YEL, o: INK });
    yield;
    if (kIn ? (t > .3 && kIn.A) || t > 10 : t > cpuWait) break;
  }

  /* The run-up, always the same length, and the strike. */
  FX.whistle(1); k.hop = 0;
  const feint = !gIn && lv >= .5 && Math.random() < .2 + lv * .25 ? rnd(.35, .55) : 0;
  let tap = '', tapped = 0, res = '', step = -1, plan = null, gone = 0, last = { dir: 0, up: 0, t: -1 }, feinted = 0;
  for (let t = 0; ; t += DT) {
    if (kIn) { const dir = kIn.r - kIn.l, up = kIn.u - kIn.d; if (dir || up) last = { dir, up, t }; }
    if (kIn && kIn.A && !tapped && t > .12) { tapped = 1; if (Math.abs(t - RUN_UP) <= SWEET) tap = 'power'; else if (t < RUN_UP) tap = 'scuff'; if (tap === 'power' && b.shot && !b.shot.power) { b.shot.T = .4; b.t = b.u * .4; b.shot.power = b.power = true; strong(); } }
    if (t < RUN_UP) {
      const p = t / RUN_UP; k.x = lerp(START[0], PLANT[0] - (shoot ? shoot.dir * 3 : 0), p ** 1.15); k.y = lerp(START[1], PLANT[1], p);
      if (p < .8) { const n = Math.floor(t * 8.4); k.pose = n & 1 ? 'dash1' : 'dash0'; k.hop = n & 1 ? 0 : 2; if (n !== step) { step = n; FX.step(); if (n & 1) puff(k.x - 8, k.y, 'dust'); } } else { k.pose = p < .95 ? 'wind' : 'hit'; k.hop = 0; }
      if (feint && !feinted && t > feint) { feinted = 1; K.beat += 2; FX.feint(); }
      keep(); if (feinted && t < feint + .3) K.hop = Math.sin((t - feint) / .3 * PI) * 6; else K.hop = 0;
    } else {
      if (!b.shot) { // foot meets ball
        if (shoot && K.st !== 'ready' && K.t < 1.2 && Math.random() < .4 + lv * .6) shoot = { ...shoot, dir: SIDE.test(K.kind) ? -K.dir : pick([-1, 1]), fx: 0 };   // you moved too early, and they saw it
        const aim = kIn ? (t - last.t < .16 ? last : { dir: 0, up: 0 }) : shoot;
        b.shot = makeShot(aim, kIn ? tap : shoot.tap, kIn ? curl || kIn.x : shoot.fx, kIn ? 1 : shoot.skill); if (!kIn) b.shot.T *= 1.1 - lv * .14;
        b.power = b.shot.power; b.mode = 'fly'; if (b.power) strong(); else FX.kick(.5); if (b.shot.fx) FX.feint(); puff(128, 192, 'star', b.power ? '#ff7030' : '#ffffff');
        plan = gIn ? null : planKeeper(lv, M.shots[side], K.lean, b.shot, M.curves[side].slice(-3).reduce((n, v) => n + v, 0)); M.shots[side].push(b.shot.dir); M.curves[side].push(b.shot.fx);
      }
      k.pose = t < RUN_UP + .07 ? 'hit' : 'follow'; k.y = lerp(PLANT[1], PLANT[1] - 4, clamp((t - RUN_UP) * 5, 0, 1));
      flyBall(b, DT);
      if (plan && !gone && t > RUN_UP + plan.wait) { // the computer keeper commits
        gone = 1; if (!plan.still && (plan.dir || plan.up)) { const need = Math.abs(b.shot.x - K.x); dive(K, plan.dir, plan.up); if (plan.dir && Math.sign(b.shot.x - K.x) === plan.dir) K.stretch *= clamp((need - 8) / 47, .35, 1); FX.swoosh(); } else K.st = 'hold';
      }
      keep();
      if (touches(K, b)) res = 'save'; else if (b.u >= 1) { res = judge(b); if (res === 'post' && Math.abs(b.x) < GOAL.hw + 2 && b.h < GOAL.h - 3 && Math.random() < .35) { res = 'goal'; S.shake = 1; FX.post(); } }
    }
    drawKickScene(); if (t < RUN_UP) flags(); if (b.shot) { if (b.power) pow('¡PUM!', 178, 176, t - RUN_UP, { s: 3, star: '#ff7030' }); else if (b.shot.fx) pow('¡Fiuuu!', 180, 178, t - RUN_UP, { s: 2, g: ['#ffffff', '#70e0ff'] }); }
    yield; if (res) break;
  }
  function strong() { FX.kick(1); post.shake = 3; S.lines = .22; }

  /* What came of it. */
  const goalIn = res === 'goal', s = b.shot, won = M.two || (kIn ? goalIn : !goalIn); b.mode = 'loose';
  if (goalIn) { Object.assign(b, { vx: s.x * .1, vh: 6, vu: .5, max: 1.13, side: 74 }); S.net = { x: screenX(b.x, 1.1), y: groundY(1.1) - b.h, a: b.power ? 1.7 : 1 }; FX.net(); Snd.crowd(.95, 1.8); say('gol', .85, 1.12); say('yeah', .5); S.cheer = 2.4; if (b.power) post.shake = 4; }
  else if (res === 'save') { FX.save(); say('yeah', .35); Snd.crowd(.6, 1); S.cheer = .9; puff(128 + b.x, GOAL.y - b.h - 3, 'star', '#70e0ff'); if (!b.power && K.st === 'dive' && Math.random() < .6) b.mode = 'held'; else Object.assign(b, { vx: (b.x - K.x || 1) * 3 + (K.dir || 1) * 45, vu: -1.1, vh: 55 }); }
  else if (res === 'post') { FX.post(); say('ooh', .7); S.shake = 1; post.shake = 3; puff(128 + b.x, GOAL.y - b.h - 3, 'star'); Object.assign(b, b.h > GOAL.h - 9 ? { vx: s.x * .3, vu: -1.1, vh: 60 } : { vx: -s.x * .9, vu: -1, vh: 30 }); }
  else { say('ooh', .7); Snd.crowd(.4, .8); Object.assign(b, { vx: s.x / s.T * .5, vu: .5 / s.T, vh: res === 'over' ? 70 : 10, max: 1.24 }); }
  S.done = 1; M.pips[side].push(goalIn ? 1 : 0); M.score[side] += goalIn ? 1 : 0; M.kicks++;
  Snd.hush(1.5); Snd.jingle(goalIn && won ? 'goal' : res === 'save' && won ? 'save' : 'miss');
  const word = { goal: '¡GOOOL!', save: '¡ATAJADA!', post: '¡CLONC!', over: '¡POR ARRIBA!', wide: '¡AFUERA!' }[res], look = { goal: [['#ffffff', '#ffe050'], '#e82c3c'], save: [['#ffffff', '#70e0ff'], '#2850c8'], post: [['#ffffff', '#ffe050'], '#8858d0'] }[res] || [['#ffffff', '#ff9080'], ''];
  if (goalIn && won) confetti(60, [...T.kit, '#ffe050'], 40, 216);
  const tension = clamp(Math.max(M.pips[0].length, M.pips[1].length) / 5, 0, 1), talker = res === 'save' || (goalIn && Math.random() < .3) ? K : k, line2 = frase(talker.L, goalIn ? (talker === K ? 'encaja' : 'gol') : res === 'save' ? 'ataja' : 'falla', tension), px0 = b.x;
  for (let t = 0; t < 3.2; t += DT) {
    if (b.mode === 'loose') { flyBall(b, DT); if (!goalIn && res !== 'save' && res !== 'post' && t > .5) b.mode = 'gone'; }
    if (K.st === 'dive') { moveKeeper(K, DT, 0); if (K.y === 0 && !K.landed && K.t > .5) { K.landed = 1; FX.thud(); puff(128 + K.x + K.dir * 10, GOAL.y, 'dust'); } }
    else if (goalIn) { if (t > .7 || K.st === 'hold') { K.pose = 'sit'; K.mood = 'sad'; K.hop = t % .5 < .08 ? 2 : 0; } }          // sits where they landed
    else if (t > .5 || K.st === 'hold') { K.pose = b.mode === 'held' ? 'block' : 'cheer'; K.mood = 'happy'; K.hop = b.mode === 'held' ? 0 : brinco(t, 9, 8); }
    if (t < .35) k.pose = t < .2 ? 'follow' : 'stand'; else if (goalIn) { // turns round, jumps, and runs off with arms up
      const j = Math.abs(Math.sin((t - .35) * 8)); k.mood = 'happy'; k.flip = 0; k.hop = j * (t < 1.6 ? 15 : 7); k.pose = j > .35 && t < 1.6 ? 'leap' : 'cheer'; if (t > 1.6) k.x -= 74 * DT;
    } else { k.pose = 'sad'; k.hop = 0; }
    drawKickScene(); if (t > .06 && t < 1.05) pow(word, res === 'post' ? 128 + px0 * .6 : 128, goalIn ? 72 : 68, t - .06, { s: goalIn ? 4 : 3, g: look[0], star: look[1] });
    if (t > 1.05 && t < 2.9 && (talker !== k || k.x > 50)) balloon(talker === k ? k.x + 56 : clamp(128 + K.x + (K.x > 0 ? -58 : 58), 60, 196), talker === k ? 140 : 88, line2, { to: talker === k ? [k.x + 12, k.y - 24] : [128 + K.x + (K.x > 0 ? -11 : 11), GOAL.y - 20], max: 84, n: Math.floor((t - 1.05) * 50) });
    drawScore(t - 1.15); pages(); yield; if (t > 1.5 && IN.ok) break;
  }
  yield* out(0, 9);
}

/* ---------- a shootout ---------- */
function winner() { // null while undecided. Best of five, then kick for kick
  const [a, b] = M.score, na = M.pips[0].length, nb = M.pips[1].length;
  if (na <= 5 && nb <= 5 && !(na === 5 && nb === 5)) return a > b + 5 - nb ? 0 : b > a + 5 - na ? 1 : null;
  return na === nb && a !== b ? (a > b ? 0 : 1) : null;
}
function* match(a, b, venue, two = false) {
  M = { t: [a, b], score: [0, 0], pips: [[], []], shots: [[], []], curves: [[], []], kicks: 0, two, level: two ? .5 : b.lvl, venue, sudden: false };
  M.bg = backdropOf(venue, a, b); bits = []; S = null; setCurl(0); Snd.layer = 1; Snd.play('match', { speed: 1 }); Snd.ambience(.1);
  const empty = () => { fb.set(M.bg[Math.floor(performance.now() / 450) & 1]); drawNet({ x: 0, y: 0, a: 0 }); drawFrame(); drawHud(); drawWeather(VENUES[venue].fx, performance.now() / 1000); pages(); };
  for (let t = 0; t < 2.6; t += DT) { empty(); if (t > .25) text(128, 18 - (1 - easeOut((t - .25) / .25)) * 60, '¡PENALES!', { a: 'c', s: 4, g: [WHITE, C('#ffa030')], o: INK, sh: INK, wob: t > .6 ? t : undefined }); if (Math.abs(t - .5) < DT / 2) FX.bam(); yield; if (t > .7 && IN.ok) break; }
  let win = null;
  for (let turn = 0; win === null; turn++) {
    const side = turn % 2, n = turn >> 1;
    if (turn === 10) { M.sudden = true; FX.whistle(2); for (let t = 0; t < 1.6; t += DT) { empty(); pow('¡MUERTE SÚBITA!', 128, 92, t, { s: 2, star: '#e82c3c' }); yield; } }
    Snd.layer = M.sudden ? 3 : n >= 3 ? 3 : n >= 1 ? 2 : 1; yield* takeShot(side); win = winner();
  }
  setCurl(0); yield* result(win); S = null; return win;
}
/* The closing page: the winners jump up top, the numbers stay below. */
function* result(win) {
  const T = M.t[win], good = M.two || win === 0; Snd.stop(.2); Snd.jingle(good ? 'win' : 'lose'); if (good) { Snd.crowd(.9, 3); say('yeah', .6); } FX.whistle(3); S = null;
  const squad = [...T.men.slice(0, 3), T.gk, ...T.men.slice(3)];
  for (let t = 0; ; t += DT) {
    paper(); rect(3, 3, 250, 136, INK); clip(5, 5, 246, 132); const bg = M.bg[2 + (Math.floor(t * 7) & 1)]; for (let y = 5; y < 137; y++) fb.set(bg.subarray((y + 20) * W + 5, (y + 20) * W + 251), y * W + 5); rect(5, 118, 246, 20, C(VENUES[M.venue].grass[0]));
    squad.forEach((L, i) => { const j = Math.abs(Math.sin(t * 6 + i * 1.1)), x = 28 + i * 40; shadow(x, 130, 12); drawPerson(L, j > .35 ? 'leap' : 'cheer', x, 130 - j * 14, { mood: 'happy' }); });
    if (good && Math.random() < .4) confetti(3, [...T.kit, '#ffe050']); drawBits(); pow(good && !M.two ? '¡GANAMOS!' : '¡GANA ' + T.abbr + '!', 128, 22, t - .15, { s: 4 }); clip();
    rect(3, 143, 250, 66, INK); rect(5, 145, 246, 62, NAVY); M.t.forEach((q, s) => {
      const y = 153 + s * 27; rect(5, y - 4, 246, 23, s === win ? C('#2c3c88') : NAVY); rect(10, y - 2, 5, 19, q.col); text(20, y + 4, q.name, { c: s === win ? YEL : WHITE });
      M.pips[s].slice(-7).forEach((v, i) => { disc(130 + i * 12, y + 7, 4.5, C(v ? '#30b858' : '#e83048')); if (v) px(130 + i * 12, y + 7, WHITE); }); text(240, y + 1, M.score[s], { a: 'r', s: 2, c: s === win ? YEL : WHITE, o: INK });
    }); if (t > 1.2 && t % .8 < .6) text(250, 214, 'ESPACIO: seguir', { a: 'r', c: INK });
    yield; if (t > 1.2 && IN.ok) break; if (t > 14) break;
  }
  FX.ok(); yield* out();
}

/* ---------- screens between matches ---------- */
const button = (s, x, y, w, on) => { rect(x + 2, y + 2, w, 14, INK); rect(x, y, w, 14, INK); rect(x + 1, y + 1, w - 2, 12, on ? YEL : WHITE); text(x + w / 2, y + 4, s, { a: 'c', c: INK }); if (on) sprite(ballPic(2), x - 11, y + 4); };
function* versus(a, b, venue, round) {
  Snd.play('menu'); FX.bam(); const B1 = Fondo.rayos(a.kit[0], '#' + hex(mix(a.col, INK, .18))), B2 = Fondo.rayos('#' + hex(mix(b.col2, INK, .05)), '#' + hex(mix(b.col2, INK, .22)));
  for (let t = 0; ; t += DT) {
    const k = easeOut(t / .35); paper(); rect(3, 3, 250, 206, INK); clip(5, 5, 246, 202); B1(t, 5, 5, 246, 202); const keep = fb.slice(); B2(t, 5, 5, 246, 202);
    for (let y = 5; y < 207; y++) { const e = Math.round(160 - y * .28); fb.set(keep.subarray(y * W + 5, y * W + e), y * W + 5); rect(e, y, 4, 1, y & 1 ? PAPER : PAPER); rect(e - 1, y, 1, 1, INK); rect(e + 4, y, 1, 1, INK); }
    [a, b].forEach((T, s) => { const cx = s ? 194 : 62, ox = (1 - k) * (s ? 140 : -140); text(cx + ox, 28, T.name, { a: 'c', c: WHITE, o: INK }); [...T.men, T.gk].forEach((L, i) => { const x = cx + ox - 39 + (i % 3) * 39, y = 92 + (i / 3 | 0) * 62; shadow(x, y, 11); drawPerson(L, 'stand', x, y - Math.max(0, Math.sin(t * 6 + i * 1.3)) * 4, { mood: i === 1 || i === 4 ? 'happy' : 'calm' }); text(x, y + 5 + (i % 3 === 1 ? 9 : 0), L.name, { a: 'c', c: WHITE, o: INK }); }); });
    if (t > .3) pow('VS', 127, 178, t - .3, { s: 3, star: '#ffe050', g: ['#ffffff', '#ff7030'] }); clip(); caption(8, 8, round + ': ' + VENUES[venue].name, { max: 220 }); text(250, 214, 'ESPACIO: ¡a jugar!', { a: 'r', c: INK });
    yield; if (IN.back) return false; if (t > .4 && IN.ok) break;
  }
  FX.ok(); yield* out(); return true;
}
const ROUNDS = ['Primera ronda', 'Segunda ronda', 'Tercera ronda', 'Semifinal', 'Final'];
function* ladder(stage) { // where you are in the cup
  Snd.play('menu'); const bg = Fondo.rayos('#2850c8', '#2448b4');
  for (let t = 0; ; t += DT) {
    paper(); rect(3, 3, 250, 206, INK); clip(5, 5, 246, 202); bg(t, 5, 5, 246, 202); text(128, 13, 'COPA JUVENIL', { a: 'c', s: 2, g: [WHITE, YEL], o: INK, sh: INK });
    for (let i = 0; i < 5; i++) {
      const T = TEAMS[i + 1], y = 35 + (4 - i) * 34, x = 44 + i * 9, now = i === stage, done = i < stage; clip(5, 5, 246, 202); rect(x + 2, y + 2, 160, 31, INK); rect(x, y, 160, 31, INK); rect(x + 1, y + 1, 158, 29, now ? RED : done ? C('#30a058') : NAVY);
      clip(x + 1, y + 1, 158, 29); sprite(portrait(T.men[0], done ? 'sad' : now ? 'focus' : 'calm'), x + 4, y + 1); text(x + 42, y + 6, ROUNDS[i], { c: YEL }); text(x + 42, y + 18, T.name, { c: WHITE }); if (done) for (let j = 0; j < 3; j++) { line(x + 138, y + 14 + j, x + 142, y + 18 + j, WHITE); line(x + 142, y + 18 + j, x + 150, y + 10 + j, WHITE); }
      clip(5, 5, 246, 202); if (now) drawPerson(TEAMS[0].men[0], 'stand', x - 18, y + 30 - brinco(t), { mood: 'happy' });
    }
    clip(); text(250, 214, 'ESPACIO: seguir', { a: 'r', c: INK }); yield; if (IN.back) return false; if (t > .4 && IN.ok) break;
  }
  FX.ok(); yield* out(); return true;
}
function* retry() {
  Snd.play('menu'); let c = 0; const bg = Fondo.lluvia('#506890', '#6078a0');
  for (let t = 0; ; t += DT) {
    paper(); rect(3, 3, 250, 218, INK); clip(5, 5, 246, 214); bg(t, 5, 5, 246, 150); rect(5, 134, 246, 90, C('#3c9858'));
    TEAMS[0].men.forEach((L, i) => { shadow(82 + i * 38, 140, 12); drawPerson(L, 'stand', 82 + i * 38, 140, { mood: t > 1.4 + i * .15 ? 'calm' : 'sad' }); }); drawPerson(COACH, 'stand', 38, 158, { mood: t > 1.4 ? 'happy' : 'calm', z: 1 });
    caption(8, 8, 'Esta vez no alcanzó...'); if (t > .6) balloon(140, 28, '¡Arriba ese ánimo, cabros! ¿La jugamos de nuevo?', { to: [62, 84], max: 150, n: Math.floor((t - .6) * 40) });
    ['Otra vez', 'Menú principal'].forEach((s, i) => { if (ptr.moved && Math.abs(ptr.y - 177 - i * 19) < 9) c = i; button(s, 88, 170 + i * 19, 104, c === i); }); clip();
    if (IN.any.U || IN.any.D) { c = 1 - c; FX.move(); } yield; if (IN.back) return false; if (t > .4 && IN.ok) { if (ptr.tap) c = ptr.y > 187 ? 1 : 0; FX.ok(); yield* out(); return c === 0; }
  }
}
function* champions() { Snd.stop(.1); Snd.jingle('win'); Snd.crowd(.9, 6); const later = setTimeout(() => Snd.play('title'), 7000); yield* comic(FINAL, '', 'ESPACIO: menú'); clearTimeout(later); }
function* cup(stage) {
  for (; stage < 5;) {
    const R = TEAMS[stage + 1]; store.stage = stage; if (!(yield* ladder(stage))) return; if (!(yield* comic(PAGES[stage]))) return;
    for (;;) { const w = yield* match(TEAMS[0], R, R.venue); M = null; if (w === 0) break; if (!(yield* retry())) return; }
    stage++;
  }
  store.stage = 0; yield* champions();
}
function* pickRival() {
  let c = 1; Snd.play('menu');
  for (let t = 0; ; t += DT) {
    const T = TEAMS[c], go = d => { c = (c - 1 + d + 5) % 5 + 1; FX.move(); }, k2 = '#' + hex(mix(T.col2, INK, .1));
    paper(); rect(3, 3, 250, 206, INK); clip(5, 5, 246, 202); Fondo.rayos(k2, '#' + hex(mix(T.col2, INK, .25)))(t, 5, 5, 246, 202); caption(8, 8, 'Jugador 2: elige equipo'); text(128, 28, T.name, { a: 'c', s: 2, g: [WHITE, YEL], o: INK, sh: INK });
    [...T.men, T.gk].forEach((L, i) => { const x = 74 + (i % 3) * 54, y = 98 + (i / 3 | 0) * 54; shadow(x, y, 12); drawPerson(L, 'stand', x, y - Math.max(0, Math.sin(t * 6 + i)) * 4, { mood: 'happy' }); text(x, y + 5, L.name, { a: 'c', c: WHITE, o: INK }); });
    text(14, 90, '<', { s: 3, c: YEL, o: INK }); text(228, 90, '>', { s: 3, c: YEL, o: INK });
    caption(128, 187, 'Jugador 1: WASD, ESPACIO y C', { a: 'c', b: 1, c: WHITE, max: 236 }); caption(128, 204, 'Jugador 2: flechas, Enter y K', { a: 'c', b: 1, c: WHITE, max: 236 }); clip(); text(250, 214, 'ESPACIO: seguir', { a: 'r', c: INK });
    if (IN.any.L) go(-1); if (IN.any.R) go(1); yield; if (IN.back) return 0; if (t > .3 && IN.ok) { if (ptr.tap && ptr.x < 48) { go(-1); continue; } if (ptr.tap && ptr.x > 208) { go(1); continue; } break; }
  }
  FX.ok(); yield* out(); return c;
}
function* howto() {
  const L = TEAMS[0].men[2], K = TEAMS[0].gk, R = TEAMS[2].gk, bg1 = Fondo.puntos('#e84858', '#f06070'), bg2 = Fondo.puntos('#2060b8', '#3078d0'), G = newKeeper(R); Snd.play('menu');
  for (let t = 0; ; t += DT) {
    paper(); rect(3, 3, 250, 114, INK); clip(5, 5, 246, 110); bg1(t, 5, 5, 246, 110); caption(8, 8, 'Patear');
    rock(G, DT); drawPerson(R, G.pose, 206 + G.x * 1.4, 109, { mood: 'focus' }); if (G.lean) text(206 + G.lean * 34, 86, G.lean < 0 ? '<' : '>', { a: 'c', s: 2, c: YEL, o: INK });
    const c = t % 1.8, f = c < .8 ? (Math.floor(c * 8.4) & 1 ? 'dash1' : 'dash0') : c < .9 ? 'wind' : c < .98 ? 'hit' : 'follow'; drawPerson(L, f, 28 + Math.min(c, .9) * 26, 108); sprite(ballPic(0), c > .92 ? 62 + (c - .92) * 60 : 62, 99 - (c > .92 ? (c - .92) * 150 : 0));
    ['ESPACIO: tomar carrera.', 'Una flecha al golpear: lado y altura.', 'ESPACIO justo al golpear: ¡fuerte!', 'LA C: pone o quita la curva.'].forEach((s, i) => text(12, 25 + i * 10, s, { c: WHITE, sh: INK }));
    balloon(133, 70, 'Truco: patea cuando se incline al lado de tu tiro', { max: 98, c: YEL });
    clip(); rect(3, 121, 250, 88, INK); clip(5, 123, 246, 84); bg2(t, 5, 123, 246, 84); caption(8, 126, 'Atajar');
    const q = t % 6, kind = ['mid', 'high', 'low'][q / 2 | 0], g = newKeeper(K); if (q % 2 > .7) { dive(g, 1, { mid: 0, high: 1, low: -1 }[kind]); moveKeeper(g, (q % 2 - .7) * .8, 0); } drawPerson(K, g.pose, 192 + g.x * .7, 200 - g.y, { mood: 'focus' });
    ['Izquierda y derecha: moverte.', 'Flecha + ESPACIO: volar.', 'Arriba o abajo: altura.', 'ESPACIO solo: saltar.', '¡Mira la pelota antes de volar!'].forEach((s, i) => text(12, 143 + i * 11, s, { c: i === 4 ? YEL : WHITE, sh: INK }));
    clip(); text(250, 214, ptr.touch ? 'ESPACIO: volver' : 'P: pausa   M: sonido   ESPACIO: volver', { a: 'r', c: INK }); yield; if (t > .3 && (IN.ok || IN.back)) break;
  }
  FX.back(); yield* out();
}
/* The title is the comic's cover. */
function* title() {
  const T = TEAMS[0], [P, Bu, Mi, Bi, Ce] = T.men; M = null; S = null; bits = []; Snd.play('title'); Snd.ambience(.03); let c = 0;
  const items = [...(store.stage ? [['go', 'Seguir la copa']] : []), ['new', 'Copa Juvenil'], ...(ptr.touch ? [] : [['two', 'Dos jugadores']]), ['how', 'Cómo se juega']], y0 = 219 - items.length * 16, bg = Fondo.rayos('#ffd848', '#ffc42c');
  for (let t = 0; ; t += DT) {
    const beat = t * SONGS.title.bpm / 60, hop = i => Math.abs(Math.sin((beat + i * .5) * PI / 2)) * 5; paper(); rect(3, 3, 250, 218, INK); clip(5, 5, 246, 214); bg(t, 5, 5, 246, 214); halftone(5, 90, 246, 130, C('#ff9c30'), 8, .5);
    const d = Math.round((1 - easeOut(t / .4)) * -90); rect(5, 5, 246, 57 + Math.max(d, -57), INK); rect(5, 5, 246, 54 + Math.max(d, -54), RED); halftone(5, 5 + d, 246, 54, C('#c81c34'), 6, .5);
    text(128, 30 + d, 'PICHANGUEROS', { a: 'c', s: 3, g: [WHITE, YEL], o: INK, sh: INK });
    const front = y0 - 4 > 164 ? 172 : 166; [[Bi, 70, 150, 'happy'], [Ce, 188, 152, 'happy']].forEach(([L, x, y, m], i) => drawPerson(L, 'stand', x, y - hop(i), { mood: m, z: 1 })); [[Bu, 38, front, 'happy'], [Mi, 218, front, 'calm']].forEach(([L, x, y, m], i) => drawPerson(L, 'stand', x, y - hop(i + 1), { mood: m, z: 1 }));
    const j = Math.abs(Math.sin(beat * PI / 4)) * 14; shadow(128, front + 1, 24); drawPerson(P, 'leap', 128, front - j, { mood: 'shout', z: 1 }); sprite(big(ballPic(0, Math.floor(t * 6) & 1)), 146 + Math.sin(t * 2) * 4, front - 34 - j * 1.6);
    if (t > .5) { caption(249, 6, '¡Número uno!', { a: 'r' }); }
    rect(5, 59 + Math.min(0, d), 246, 14, INK); rect(5, 60 + Math.min(0, d), 246, 12, C('#2850c8')); text(128, 63 + d, 'LA GRAN TANDA DE PENALES DE PUNTA BRINCO', { a: 'c', c: WHITE });
    items.forEach(([, s], i) => { const y = y0 + i * 16; if (ptr.moved && ptr.y > y - 1 && ptr.y < y + 15) c = i; button(s, 78, y, 100, c === i); }); clip();
    if (IN.any.U) { c = (c + items.length - 1) % items.length; FX.move(); } if (IN.any.D) { c = (c + 1) % items.length; FX.move(); }
    yield; if (t > .3 && IN.ok) { if (ptr.tap) { const i = Math.floor((ptr.y - y0) / 16); if (i < 0 || i >= items.length) continue; c = i; } break; }
  }
  FX.ok(); yield* out(); return items[c][0];
}
function* main() {
  for (;;) {
    const m = yield* title();
    if (m === 'how') yield* howto(); else if (m === 'two') { const c = yield* pickRival(); if (c && (yield* versus(TEAMS[0], TEAMS[c], TEAMS[c].venue, 'Amistoso'))) yield* match(TEAMS[0], TEAMS[c], TEAMS[c].venue, true); } else yield* cup(m === 'go' ? store.stage : 0);
  }
}

/* ---------- running ---------- */
Snd.hush = s => { if (!Snd.ctx) return; const g = Snd.music.gain, t = Snd.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.0001, t, .04); g.setTargetAtTime(Snd.vol, t + s, .25); };
let script = main(), paused = false, acc = 0, last = 0;
const cv = document.getElementById('game'), g2 = cv.getContext('2d'), small = document.createElement('canvas'); small.width = W; small.height = H;
const sg = small.getContext('2d'), img = sg.createImageData(W, H), img32 = new Uint32Array(img.data.buffer);
function wake() { if (!Snd.ctx) { Snd.init(); if (Snd.want) Snd.play(...Snd.want); Snd.ambience(.03); } else if (Snd.ctx.state === 'suspended' && !paused) Snd.ctx.resume(); }
function tick() {
  readInput();
  if (paused) { if (IN.back) { paused = false; Snd.ctx?.resume(); Snd.stop(); Snd.ambience(0); clip(); post.out = false; script = main(); syncButtons(); } else if (IN.ok) togglePause(); return; }
  if (IN.back && M) { togglePause(); return; }
  if (IN.any.X && M && !M.two) { setCurl(!curl); FX.move(); }
  script.next(); applyPost();
}
function present() {
  if (paused) { clip(); const k = fb.slice(); rectA(0, 0, W, H, C('#1c2458'), .7); text(128, 74, 'PAUSA', { a: 'c', s: 4, g: [WHITE, YEL], o: INK }); text(128, 122, 'ESPACIO: seguir', { a: 'c' }); text(128, 136, ptr.touch ? '' : 'Esc: menú principal', { a: 'c' }); img32.set(fb); fb.set(k); } else img32.set(fb);
  sg.putImageData(img, 0, 0); g2.imageSmoothingEnabled = false; g2.drawImage(small, 0, 0, cv.width, cv.height);
}
function frame(now) { requestAnimationFrame(frame); acc = Math.min(acc + (now - last) / 1000, .1); last = now; let n = 0; while (acc >= DT - .001 && n < 6) { acc -= DT; n++; tick(); } if (n) present(); }
function togglePause() { paused = !paused; paused ? Snd.ctx?.suspend() : Snd.ctx?.resume(); syncButtons(); }
function toggleMute() { Snd.mute(!Snd.muted); syncButtons(); }
function toggleTV() { document.body.classList.toggle('tv'); syncButtons(); }
function syncButtons() { const s = (id, on, a, b) => { const e = document.getElementById(id); e.textContent = on ? a : b; e.setAttribute('aria-pressed', on); }; s('mute', Snd.muted, 'Con sonido', 'Silencio'); s('pause', paused, 'Seguir', 'Pausa'); s('tv', document.body.classList.contains('tv'), 'Píxel limpio', 'Tele antigua'); }
function fit() { // whole-number upscaling into the canvas, so every pixel stays square and sharp
  const h = document.getElementById('stage'), k = Math.min(h.clientWidth / W, h.clientHeight / H), z = clamp(Math.ceil(k * (devicePixelRatio || 1)), 1, 6); if (cv.width !== W * z) { cv.width = W * z; cv.height = H * z; }
  const f = document.getElementById('frame'); f.style.width = Math.floor(W * k) + 'px'; f.style.height = Math.floor(H * k) + 'px'; f.style.setProperty('--line', k + 'px'); present();
}
const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
cv.addEventListener('pointermove', e => { [ptr.x, ptr.y] = at(e); ptr._mv = 1; ptr.touch = e.pointerType === 'touch' ? 1 : 0; });
cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.focus({ preventScroll: true }); wake(); [ptr.x, ptr.y] = at(e); ptr._mv = 1; ptr.touch = e.pointerType === 'touch' ? 1 : 0; ptr.down = 1; ptr._tap = 1; });
addEventListener('pointerup', () => { ptr.down = 0; }); addEventListener('pointercancel', () => { ptr.down = 0; });
for (const e of document.querySelectorAll('#acts [data-k]')) { const k = e.dataset.k; e.addEventListener('pointerdown', v => { v.preventDefault(); wake(); btn[k] = 1; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(n, () => { btn[k] = 0; }); e.addEventListener('contextmenu', v => v.preventDefault()); }
{ /* The pad is one surface with eight directions, so a thumb can slide from one to the next. */
  const pad = document.getElementById('pad'), all = [...pad.children]; let id = null;
  const aim = el => { for (const k of 'lrud') btn[k] = el && el.dataset.k.includes(k) ? 1 : 0; for (const b of all) b.classList.toggle('on', b === el); };
  const under = e => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('#pad [data-k]'); if (el) aim(el); };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); wake(); id = e.pointerId; under(e); pad.setPointerCapture(id); }); pad.addEventListener('pointermove', e => { if (e.pointerId === id) under(e); });
  for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (e.pointerId === id) { id = null; aim(null); } }); pad.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => { id = null; aim(null); });
}
for (const [id, f] of [['mute', toggleMute], ['pause', togglePause], ['tv', toggleTV]]) document.getElementById(id).addEventListener('click', e => { wake(); f(); e.currentTarget.blur(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && !paused && M && Snd.ctx) togglePause(); });
new ResizeObserver(fit).observe(document.getElementById('stage')); fit(); requestAnimationFrame(frame);
