'use strict';
/* comic.js: everything that is told as a comic: the pages between rounds and what the kids shout.
   A page is a list of panels: r [x, y, w, h], bg, draw(t, x, y, w, h), cap (narrator), say (balloons, in order). */

/* ---------- what they shout ---------- moments: gol (scored), falla (missed), ataja (keeper saved), encaja (keeper beaten) */
const FRASES = {
  gol: ['¡Tomaaa!', '¡Golazo, cabros!', '¡Qué bacán!', '¡Adentro, po!', '¡Y sin despeinarme!'],
  falla: ['¡Pucha!', '¡Chuta, casi!', '¡Por un pelito!', '¡Fue el viento, la dura!'],
  ataja: ['¡Es mía!', '¡Hoy no, po!', '¡La tengo!', 'Por aquí no, ¿cachái?'],
  encaja: ['¡Chuta, ni la vi!', '¡Uf, qué rápida!', '¿Por dónde pasó?', '¡A la otra la saco!']
};
const NERVIOS = { // from the fourth ball on
  gol: ['¡Uf! ¡Casi me muero!', '¡Todavía tirito!', '¡No quería ni mirar!', '¡Ya, ahora respiro!', '¡Mi corazón, cabros!'],
  falla: ['¡Me tiritó la pierna!', '¡Se me apretó la guata!', '¡Pucha, justo ahora!', '¡Me ganaron los nervios!', '¡Trágame, tierra!'],
  ataja: ['¡Cerré los ojos!', '¡Qué susto, cabros!', '¿La tengo? ¡La tengo!', '¡Casi me da algo!'],
  encaja: ['¡Me quedé tieso!', '¡Me tiritan los guantes!', '¡Pucha, perdón, cabros!']
};
const VOZ = {
  'Pirueta': { gol: '¡Con pirueta incluida!', falla: '¡Me mareé!' }, 'Budín': { gol: '¡Me gané el postre!', falla: '¡Me sonó la guata!' },
  'Miga': { gol: '¡Chiquita y goleadora!', falla: '¡Se achicó el arco!' }, 'Bisonte': { gol: '¡Embestida!', falla: '¡Se me fue la pezuña!' },
  'Cereza': { gol: '¡La cereza del postre!', falla: '¡Qué roja me puse!' }, 'Coco': { gol: '¡Duro como coco, po!', falla: '¡Ay, mi coco!' },
  'Plumita': { gol: '¡Voló como pluma!', falla: '¡Se la llevó el aire!' }, 'Tití': { gol: '¡Pura monería!', falla: '¡Me enredé la cola!' },
  'Botines': { gol: '¡Botines mágicos!', falla: '¡Era el otro pie!' }, 'Sansón': { ataja: '¡Soy un muro!', encaja: '¡Avisen, po!' },
  'Pulpo': { ataja: '¡Ocho brazos!' }, 'Insomnio': { ataja: 'Yo no pestañeo.' }, 'Iglú': { ataja: '¡Muro de hielo!' }, 'Bruma': { ataja: '¡Se hizo humo!' }, 'Peca': { ataja: '¡Ni una se me escapa!' },
  'Fideo': { gol: '¡Al dente!' }, 'Ancla': { gol: '¡Levé anclas!' }, 'Cohete': { gol: '¡Despegue!' }, 'Siesta': { gol: '¿Ya entró? Bacán.' }, 'Oso': { gol: '¡Grrr!' }
};
/* Picks the line for a kid. tension: how far into the shootout we are, 1 from the fifth ball on.
   When it gets tense they mostly say something nervous, and their usual lines come out with a stammer. */
const TENSO = .75, tartamudea = s => s.replace(/(?:qu|[bcdfghjklmnñpqrstvwxyz]*)[aeiouáéíóú]/i, x => x + '-' + x.toLowerCase());   // ¡Con... -> ¡Co-con...
function frase(L, momento, tension) {
  const propia = VOZ[L.name]?.[momento];
  if (tension > TENSO && Math.random() < .7) return pick(NERVIOS[momento]);
  const s = propia && Math.random() < .65 ? propia : pick(FRASES[momento]); return tension > TENSO ? tartamudea(s) : s;
}

/* ---------- panel backgrounds ---------- */
const Fondo = {
  rayos: (a, b) => (t, x, y, w, h) => { const cx = x + w / 2, cy = y + h * .6; rect(x, y, w, h, C(a)); for (let i = 0; i < 12; i++) { const k = i / 12 * TAU + t * .1, q = k + TAU / 24; poly([[cx, cy], [cx + Math.cos(k) * 260, cy + Math.sin(k) * 260], [cx + Math.cos(q) * 260, cy + Math.sin(q) * 260]], C(b)); } },
  puntos: (a, b) => (t, x, y, w, h) => { rect(x, y, w, h, C(a)); halftone(x, y, w, h + 6, C(b), 7, .62); },
  accion: (a, b) => (t, x, y, w, h) => { rect(x, y, w, h, C(a)); speed(x + w / 2, y + h / 2, Math.min(w, h) * .42, C(b), t); },
  barrio: (sky, dots) => (t, x, y, w, h) => { // Punta Brinco: roofs, a big sun and the pitch
    const g = y + h - 30; rect(x, y, w, h, C(sky)); halftone(x, y, w, h - 24, C(dots), 7, .5); disc(x + w - 34, y + 24, 13, INK); disc(x + w - 34, y + 24, 12, C('#ffe050'));
    [['#f07860', 34, 26], ['#58b8d8', 26, 34], ['#f8d070', 38, 22], ['#9878d0', 28, 30], ['#70c078', 36, 24], ['#f07860', 30, 32], ['#58b8d8', 36, 22], ['#f8d070', 28, 28]].reduce((X, [c, bw, bh], i) => { const c2 = C(c); rect(X, g - bh, bw, bh, INK); rect(X + 1, g - bh + 1, bw - 2, bh, c2); poly([[X - 3, g - bh + 1], [X + bw / 2, g - bh - 12], [X + bw + 3, g - bh + 1]], INK); poly([[X, g - bh], [X + bw / 2, g - bh - 10], [X + bw, g - bh]], C(i & 1 ? '#a83848' : '#4858a0')); for (const q of [7, bw - 12]) { rect(X + q - 1, g - bh + 7, 7, 8, INK); rect(X + q, g - bh + 8, 5, 6, C('#fff0b0')); } return X + bw + 2; }, x + 2);
    rect(x, g, w, 40, C('#58b848')); rect(x, g, w, 1, INK); for (let i = 0; i < 40; i++) px(x + i * 37 % w, g + 3 + i * 13 % 26, C('#3c9838'));
  },
  lluvia: (a, b) => (t, x, y, w, h) => { rect(x, y, w, h, C(a)); halftone(x, y, w, h, C(b), 7, .5); rect(x, y + h - 22, w, 22, C('#3c9858')); rect(x, y + h - 22, w, 1, INK); drawWeather('rain', t); },
  noche: () => (t, x, y, w, h) => { rect(x, y, w, h, C('#181440')); for (let i = 0; i < 26; i++) px(x + i * 61 % w, y + i * 29 % (h - 30), (t * 2 + i) % 3 < .3 ? C('#8088c0') : WHITE); disc(x + w - 30, y + 24, 13, C('#fff4c0')); disc(x + w - 24, y + 20, 11, C('#181440')); for (let i = 0; i < 9; i++) { const X = x + i * 31 - 8, q = 34 + i * 17 % 20; poly([[X, y + h], [X + 17, y + h - q - 14], [X + 34, y + h]], C('#0c0a24')); } },
  nieve: (a, b) => (t, x, y, w, h) => { rect(x, y, w, h, C(a)); halftone(x, y, w, h, C(b), 7, .5); rect(x, y + h - 20, w, 20, WHITE); drawWeather('snow', t); },
  estadio: (V, a, b) => (t, x, y, w, h) => { const bg = backdropOf(V, a, b)[2 + (Math.floor(t * 7) & 1)]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, bg[(j + 8) * W + x + i]); }
};
const cara = (L, mood, x, y, o = {}) => sprite(big(portrait(L, mood), o.z ?? 1), x - (16 << (o.z ?? 1)), y - (37 << (o.z ?? 1)) + 4, o.flip);
const brinco = (t, k = 6, a = 5) => Math.abs(Math.sin(t * k)) * a;

/* ---------- the pages ---------- one before each round */
const kidsOf = i => TEAMS[i].men, US = TEAMS[0], [Pirueta, Budin, Miga, Bisonte, Cereza] = US.men;
const L1 = [[5, 5, 246, 94], [5, 103, 121, 106], [130, 103, 121, 106]], L2 = [[5, 5, 112, 204], [121, 5, 130, 100], [121, 109, 130, 100]], L3 = [[5, 5, 121, 98], [130, 5, 121, 98], [5, 107, 246, 102]];
const PAGES = [
  [ // 1. A pun: "copa" is a trophy and also an ice-cream sundae
    { r: L1[0], bg: Fondo.barrio('#88d8f8', '#a8e4fc'), cap: 'Punta Brinco, sábado por la mañana', draw(t, x, y, w, h) { drawPerson(COACH, 'stand', x + 40, y + h - 4, { mood: t < 2.2 ? 'shout' : 'happy', z: 1 }); [...US.men, US.gk].forEach((L, i) => drawPerson(L, 'stand', x + 106 + i * 25, y + h - 6 - (i & 1) * 5 - brinco(t + i, 5, 3), { mood: i === 1 ? 'happy' : 'calm' })); }, say: [{ x: 156, y: 20, to: [60, 48], text: '¡Ya, cabros! ¡Hoy empieza la Copa Juvenil!', max: 168 }] },
    { r: L1[1], bg: Fondo.puntos('#ffd860', '#ffb838'), draw(t, x, y, w, h) { cara(Budin, 'happy', x + 42, y + h); }, say: [{ x: 74, y: 5, to: [56, 48], text: '¿Copa de qué sabor?', max: 90 }] },
    { r: L1[2], bg: Fondo.accion('#f05868', '#ff8890'), draw(t, x, y, w, h) { cara(Miga, 'shout', x + 82, y + h); drawDog(x + 24, y + h - 2, { bark: t % 1 < .4 }); }, say: [{ x: 46, y: 6, to: [66, 58], text: '¡Budín, es un trofeo, po!', max: 84, shout: 1 }] }
  ],
  [ // 2. The octopus keeper, and the power shot
    { r: L3[0], bg: Fondo.puntos('#70c8f8', '#a8e0ff'), cap: 'Faro Viejo', low: 1, draw(t, x, y, w, h) { cara(Pirueta, 'shout', x + 38, y + h + 8); }, say: [{ x: 84, y: 5, to: [56, 80], text: '¿La dura que tienes ocho brazos?', max: 72 }] },
    { r: L3[1], bg: Fondo.puntos('#ff9c68', '#ffb890'), draw(t, x, y, w, h) { cara(TEAMS[2].gk, 'happy', x + 84, y + h + 8); }, say: [{ x: 42, y: 5, to: [66, 72], text: 'Solo dos. ¡Pero muy largos!', max: 76 }] },
    { r: L3[2], bg: Fondo.accion('#2850c8', '#4878e8'), draw(t, x, y, w, h) { drawPerson(COACH, 'stand', x + 36, y + h - 4, { mood: 'happy', z: 1 }); const c = t % 1.5, f = c < .7 ? (Math.floor(c * 9) & 1 ? 'dash0' : 'dash1') : c < .82 ? 'wind' : c < .9 ? 'hit' : 'follow'; drawPerson(Bisonte, f, x + 134 + Math.min(c, .8) * 36, y + h - 8); if (c > .86) { const q = c - .86; burst(x + 186, y + h - 14, 15, 11, 8, C('#ffe050'), q); pow('¡PUM!', x + 212, y + h - 44, q, { s: 2 }); sprite(bake('ball00', BALLS[0][0], BASEPAL), x + 182 + q * 220, y + h - 18 - q * 90); } else sprite(bake('ball00', BALLS[0][0], BASEPAL), x + 178, y + h - 16); }, say: [{ x: 138, y: 6, to: [62, 58], text: 'Toca ESPACIO otra vez justo al golpear: ¡tiro fuerte!', max: 160 }] }
  ],
  [ // 3. Rain, and the curved shot
    { r: L2[0], bg: Fondo.lluvia('#7890a8', '#90a8c0'), cap: 'Calle Charcos, tercera ronda', draw(t, x, y, w, h) { cara(Cereza, 'sad', x + 50, y + h - 34); drawDog(x + 86, y + h - 5, { bark: t % 1.4 < .5, z: 1 }); if (t % 1.4 < .5) pow('¡GUAU!', x + 40, y + h - 26, t % 1.4, { s: 2 }); }, say: [{ x: 56, y: 38, to: [58, 112], text: '¡Pucha, voy a necesitar aletas!', max: 90 }] },
    { r: L2[1], bg: Fondo.accion('#ff8020', '#ffa850'), draw(t, x, y, w, h) { cara(kidsOf(3)[0], t > 2.6 && t % 2 < .7 ? 'dizzy' : 'happy', x + 34, y + h + 6); if (t > 2.6 && t % 2 < .7) pow('¡ACHÍS!', x + 92, y + 66, t % 2, { s: 2 }); }, say: [{ x: 84, y: 4, to: [54, 62], text: '¡Somos más rápidos que la lluvia!', max: 84 }] },
    { r: L2[2], bg: Fondo.puntos('#30a868', '#48c080'), draw(t, x, y, w, h) { cara(COACH, 'happy', x + 98, y + h); const u = t * .7 % 1.3; for (let i = 0; i < 12; i++) { const q = i / 12; if (q < u) rect(x + 26 + 40 * q ** 2.3, y + h - 12 - q * 50, 2, 2, WHITE); } if (u < 1) sprite(bake('ball10', BALLS[1][0], BASEPAL), x + 22 + 40 * u ** 2.3, y + h - 16 - u * 50); }, say: [{ x: 62, y: 5, to: [84, 56], text: 'Toca LA C antes de patear: parte al medio... ¡y dobla al final!', max: 116 }] }
  ],
  [ // 4. Night, and the keeper who feints
    { r: L1[0], bg: Fondo.noche(), cap: 'Semifinal. Bosque Búho, muy, muy de noche', draw(t, x, y, w, h) { [[60, 62], [92, 70], [124, 60], [152, 72], [184, 64], [212, 71]].forEach(([a, b], i) => { if ((t * .7 + i * .37) % 2 < .12) return; for (const q of [0, 9]) { rect(x + a + q, y + b, 7, 7, WHITE); rect(x + a + q + (Math.floor(t + i) & 1 ? 4 : 1), y + b + 2, 2, 3, INK); } }); }, say: [{ x: 60, y: 24, to: [68, 60], text: '¿Quién apagó la luz?', max: 110 }, { x: 168, y: 32, to: [158, 70], text: '¡Ya po, Budín, no me muerdas!', max: 86, at: 1.4 }] },
    { r: L1[1], bg: Fondo.puntos('#7848c0', '#9468d8'), draw(t, x, y, w, h) { cara(TEAMS[4].gk, 'calm', x + 40, y + h); }, say: [{ x: 78, y: 6, to: [58, 52], text: 'Yo nunca duermo. Nunca.', max: 82 }] },
    { r: L1[2], bg: Fondo.accion('#c02850', '#e04868'), draw(t, x, y, w, h) { cara(COACH, 'shout', x + 86, y + h); }, say: [{ x: 58, y: 5, to: [68, 60], text: '¡Ojo! Ese amaga en plena carrera. Míralo hasta el final, ¿ya?', max: 104 }] }
  ],
  [ // 5. The final
    { r: L3[0], bg: Fondo.nieve('#a8c8e8', '#c0dcf4'), cap: 'La gran final', low: 1, draw(t, x, y, w, h) { cara(US.gk, 'sad', x + 38 + (Math.floor(t * 18) & 1), y + h + 8); }, say: [{ x: 84, y: 5, to: [56, 80], text: 'Se me con-ge-laron los guantes', max: 70 }] },
    { r: L3[1], bg: Fondo.puntos('#48a8e8', '#80c8f8'), draw(t, x, y, w, h) { cara(kidsOf(5)[0], 'focus', x + 84, y + h + 8); }, say: [{ x: 42, y: 5, to: [66, 74], text: 'Nadie nos ha ganado. Nadie.', max: 74 }] },
    { r: L3[2], bg: Fondo.rayos('#e82c3c', '#f04858'), draw(t, x, y, w, h) { drawPerson(COACH, 'stand', x + 34, y + h - 4, { mood: t > 3 ? 'shout' : 'calm', z: 1 }); US.men.forEach((L, i) => { const j = t > 3 ? brinco(t + i, 8, 9) : 0; drawPerson(L, j > 4 ? 'cheer' : 'stand', x + 112 + i * 29, y + h - 6 - j, { mood: t > 3 ? 'happy' : 'calm' }); }); }, say: [{ x: 82, y: 5, to: [56, 54], text: 'Hoy no importa ganar...', max: 90, until: 3 }, { x: 188, y: 26, to: [122, 60], text: '¿Ah, no?', max: 90, at: 1.6, until: 3 }, { x: 138, y: 7, to: [62, 56], text: '¡Obvio que importa, po! ¡A jugar!', max: 130, at: 3, shout: 1 }] }
  ]
];
const FINAL = [
  { r: [5, 5, 246, 130], bg: Fondo.rayos('#ffd040', '#ffe47c'), cap: 'Y así, contra todo pronóstico...', draw(t, x, y, w, h) { const j = brinco(t, 5, 6), top = y + h - 6 - j; [US.men[1], US.men[2], US.men[3], US.men[4]].forEach((L, i) => drawPerson(L, 'cheer', x + [36, 84, 170, 214][i], y + h - 4 - brinco(t + i * .4, 6, 7), { mood: 'happy', z: 1 })); drawPerson(Pirueta, 'cheer', x + 127, top, { mood: 'happy', z: 1 }); sprite(big(bake('cup', CUP, BASEPAL)), x + 111, top - 104); }, say: [] },
  { r: [5, 139, 121, 70], bg: Fondo.puntos('#f05868', '#ff8890'), draw(t, x, y, w, h) { cara(Budin, 'happy', x + 34, y + h + 14); }, say: [{ x: 84, y: 5, to: [52, 44], text: '¿Y ahora le ponemos helado?', max: 66 }] },
  { r: [130, 139, 121, 70], bg: Fondo.puntos('#2850c8', '#4878e8'), draw(t, x, y, w, h) { cara(COACH, 'happy', x + 92, y + h + 14); if (t > 1.6) text(x + 32, y + 48, 'FIN', { a: 'c', s: 2, g: [WHITE, C('#ffe050')], o: INK }); }, say: [{ x: 40, y: 5, to: [72, 44], text: '¡Al tiro, cabros!', max: 70 }] }
];

/* ---------- reading a page ---------- panels open one by one; the button hurries them along */
const paper = () => { rect(0, 0, W, H, PAPER); for (let y = 2; y < H; y += 5) for (let x = y % 2 * 2; x < W; x += 5) px(x, y, C('#f0e4c0')); };
function drawPanel(p, t) {
  const [x, y, w, h] = p.r, k = Math.round((1 - easeOut(t / .16)) * 14); clip(x - 2, y - 2 + k, w + 4, h + 4); rect(x - 2, y - 2 + k, w + 4, h + 4, INK); clip(x, y + k, w, h);
  p.bg(t, x, y + k, w, h); p.draw(t, x, y + k, w, h); if (p.cap) caption(p.low ? x + w - 4 : x + 3, p.low ? y + h - 4 : y + 3 + k, p.cap, { max: w - 16, b: p.low, a: p.low ? 'r' : 'l' });
  for (const s of p.say) { const u = t - (s.at || 0) - .2; if (u > 0 && t < (s.until || 1e9)) balloon(x + s.x, y + s.y, s.text, { to: [x + s.to[0], y + s.to[1]], max: s.max, shout: s.shout, n: Math.floor(u * 42) }); } clip();
}
const readTime = p => Math.max(.3, ...p.say.map(s => (s.at || 0) + .3 + s.text.length / 42));
function* comic(page, song = 'menu', end = 'ESPACIO: ¡a jugar!') {
  const T = page.map(() => -1); let n = 0; T[0] = 0; if (song) Snd.play(song); FX.page();
  for (let t = 0; ; t += DT) {
    paper(); page.forEach((p, i) => { if (T[i] >= 0) { drawPanel(p, T[i]); T[i] += DT; } });
    const full = readTime(page[n]), typed = T[n] >= full, last = n === page.length - 1; if (!typed && T[n] > .3 && Math.floor(t * 60) % 4 === 0) FX.type();
    text(250, 214, last ? end : 'ESPACIO: seguir', { a: 'r', c: INK }); yield;
    if (IN.back) return false; const go = () => { T[++n] = 0; FX.page(); };
    if (IN.ok && t > .15) { if (!typed) T[n] = full; else if (!last) go(); else break; } else if (typed && !last && T[n] > full + .9) go();
  }
  FX.ok(); yield* out(); return true;
}
