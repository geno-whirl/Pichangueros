'use strict';
/* audio.js: a tiny sample-playing synth in the manner of a 16-bit console: 32 kHz one-shot and
   looped samples, simple envelopes and a shared echo. All songs and sounds are original. */

const Snd = { ctx: null, muted: false, layer: 3, song: null, S: {}, tick: 0, next: 0, timer: 0 };
const SR = 32000;

/* ---------- instruments ---------- a attack, s sustain, r release, e echo send, v vibrato, loop */
const INS = {
  sq: { base: 69, loop: 1, a: .004, s: .72, r: .05, e: .3, v: 1, g: .42 },   // pulse wave lead, one quarter wide
  thn: { base: 69, a: .002, s: 1, r: .04, e: .25, g: .2 },                 // thin plucked pulse, for running arpeggios
  led: { base: 57, loop: 1, a: .006, s: .85, r: .07, e: .3, v: 1, g: .36 }, // rock lead
  chg: { base: 45, a: .002, s: 1, r: .03, e: .06, g: .24 },                  // palm-muted power chord
  str: { base: 57, loop: 1, a: .14, s: .9, r: .25, e: .4, g: .2 },          // strings
  bas: { base: 33, a: .003, s: 1, r: .05, e: 0, g: .46 },                   // slap bass
  clv: { base: 60, a: .002, s: 1, r: .06, e: .22, g: .3 },                  // plucked strings
};
const DR = { k: [.8, 0], s: [.48, .15], h: [.2, 0], o: [.22, .1], c: [.5, .25], t: [.55, .2], b: [.85, .15], g: [.26, .1], w: [.26, .15], x: [.2, 0], y: [.4, .3] };

function buildSamples() {
  const ctx = Snd.ctx, S = Snd.S;
  const mk = (n, secs, fn) => { const len = secs * SR | 0, b = ctx.createBuffer(1, len, SR), d = b.getChannelData(0); fn(d, len); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < len; i++) d[i] /= m; S[n] = b; };
  const additive = (d, len, parts) => { for (const [f, a, ph = 0] of parts) { const w = TAU * f / SR; for (let i = 0; i < len; i++) d[i] += Math.sin(w * i + ph) * a; } };
  const saws = (fs, n, amp) => fs.flatMap((f, k) => Array.from({ length: n }, (_, i) => [f * (i + 1), amp(i + 1), k * 1.7 + i * .3]));
  // Looped samples last exactly 1 s with whole-number frequencies, so the loop point is silent.
  const pulse = (f, w, n) => Array.from({ length: n }, (_, i) => [f * (i + 1), Math.sin(PI * (i + 1) * w) / (i + 1), PI / 2]);
  mk('sq', 1, (d, n) => additive(d, n, pulse(440, .25, 22)));
  mk('thn', .3, (d, n) => { additive(d, n, pulse(440, .125, 18)); for (let i = 0; i < n; i++) d[i] *= Math.exp(-i / SR * 13); });
  mk('led', 1, (d, n) => { additive(d, n, saws([220, 221], 12, h => 1 / h)); additive(d, n, pulse(220, .5, 9)); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * 1.1); });
  mk('chg', .4, (d, n) => { additive(d, n, saws([110, 165, 220.7], 9, h => 1 / h)); let l = 0; for (let i = 0; i < n; i++) { const t = i / SR; l += (Math.tanh(d[i] * 2.4) - l) * (.1 + .5 * Math.exp(-t * 22)); d[i] = l * Math.exp(-t * 8); } });
  mk('str', 1, (d, n) => additive(d, n, saws([218, 220, 221, 223], 12, h => 1 / h)));
  mk('bas', 1.4, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR, w = TAU * 55 * t; d[i] = Math.sin(w + 2.4 * Math.exp(-t * 9) * Math.sin(w) + 1.5 * Math.exp(-t * 28) * Math.sin(w * 3)) * Math.exp(-t * 2.4); } });
  const pluck = (d, n, f, dec) => { const p = Math.round(SR / f), b = Float32Array.from({ length: p }, () => rnd(-1, 1)); for (let i = 0; i < n; i++) { const k = i % p, v = b[k]; d[i] += v; b[k] = (v + b[(k + 1) % p]) * .5 * dec; } };
  mk('clv', 1, (d, n) => { pluck(d, n, 261.6, .993); pluck(d, n, 523.5, .99); });
  const nz = () => rnd(-1, 1);
  mk('k', .3, (d, n) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (46 + 130 * Math.exp(-t * 34)) / SR; d[i] = Math.sin(ph) * Math.exp(-t * 11) + nz() * .25 * Math.exp(-t * 220); } });
  mk('b', .55, (d, n) => { let ph = 0, l = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (62 + 50 * Math.exp(-t * 20)) / SR; l += (nz() - l) * .15; d[i] = Math.sin(ph) * Math.exp(-t * 6) + l * .7 * Math.exp(-t * 30); } });
  mk('s', .28, (d, n) => { let l = 0; for (let i = 0; i < n; i++) { const t = i / SR, v = nz(); l += (v - l) * .3; d[i] = (v - l) * Math.exp(-t * 17) + Math.sin(TAU * 190 * t) * .7 * Math.exp(-t * 26); } });
  const hat = (d, n, k) => { let p = 0; for (let i = 0; i < n; i++) { const v = nz(); d[i] = (v - p) * Math.exp(-i / SR * k); p = v; } };
  mk('h', .07, (d, n) => hat(d, n, 70)); mk('o', .3, (d, n) => hat(d, n, 13)); mk('x', .09, (d, n) => { hat(d, n, 30); for (let i = 0; i < n; i++) d[i] *= Math.sin(i / n * PI); }); mk('y', 1.6, (d, n) => hat(d, n, 3));
  mk('c', .22, (d, n) => { let l = 0, q = 0; for (let i = 0; i < n; i++) { const t = i / SR; l += (nz() - l) * .45; q += (l - q) * .1; const e = t < .03 ? Math.exp(-(t % .01) * 260) : Math.exp(-(t - .03) * 26); d[i] = (l - q) * e; } });
  mk('t', .35, (d, n) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (120 + 90 * Math.exp(-t * 18)) / SR; d[i] = Math.sin(ph) * Math.exp(-t * 9); } });
  mk('g', .16, (d, n) => { let p = 0; for (let i = 0; i < n; i++) { const v = nz(), t = i / SR; d[i] = (v - p) * (Math.sin(TAU * 70 * t) > 0 ? 1 : .1) * Math.sin(i / n * PI); p = v; } });
  mk('w', .16, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = (Math.sign(Math.sin(TAU * 562 * t)) + Math.sign(Math.sin(TAU * 845 * t))) * Math.exp(-t * 24); } });
  mk('noise', 2.5, (d, n) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const v = nz(); a += (v - a) * .02; b += (v - b) * .2; d[i] = a * 3 + b + v * .15; } const f = 3000; for (let i = 0; i < f; i++) d[i] = d[i] * i / f + d[n - f + i] * (1 - i / f); });
  // Voices: harmonics weighted by vowel formants. A crowd is twelve of them out of tune.
  const formant = (f, F) => F.reduce((s, [c, w, g]) => s + g * Math.exp(-(((f - c) / w) ** 2)), .02);
  const O = [[480, 130, 1], [850, 130, .6], [2500, 300, .1]], AH = [[760, 150, 1], [1250, 170, .7], [2600, 300, .16]], LL = [[330, 90, 1], [1150, 160, .22], [2600, 260, .08]];
  const choir = (d, n, F, bend) => { for (let v = 0; v < 12; v++) { const f0 = 115 * 2 ** (rnd(0, 1.5)), dl = rnd(0, .16), ps = rnd(TAU), rt = rnd(4, 7); for (let h = 1; h < 12; h++) { const g = formant(f0 * h, F); if (g < .05) continue; let ph = rnd(TAU); for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * f0 * h * bend(t / (n / SR)) * (1 + .008 * Math.sin(rt * t * TAU + ps)) / SR; if (t > dl) d[i] += Math.sin(ph) * g * Math.min(1, (t - dl) * 9); } } } for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / (SR * .5)); };
  mk('ooh', 1.3, (d, n) => choir(d, n, O, t => 1.12 - t * .3));
  mk('yeah', 1.7, (d, n) => choir(d, n, AH, t => .92 + Math.min(.22, t * 1.4)));
  mk('gol', 2.3, (d, n) => { // the radio announcer
    let ph = 0; for (let i = 0; i < n; i++) {
      const t = i / SR, u = t / 2.3, f0 = (150 + 75 * Math.min(1, t * 5) - 45 * u * u) * (1 + .02 * Math.sin(t * 36)); ph += TAU * f0 / SR; const l = clamp((u - .82) * 9, 0, 1); let v = 0;
      if (i % 64 === 0) { d._g = []; for (let h = 1; h < 16; h++) d._g[h] = lerp(formant(f0 * h, O), formant(f0 * h, LL) * .7, l); }
      for (let h = 1; h < 16; h++) v += Math.sin(ph * h) * d._g[h]; d[i] = Math.tanh(v * 1.5) * Math.min(1, t * 22) * Math.min(1, (2.3 - t) * 5);
    }
  });
}

/* ---------- mixer ---------- */
Snd.init = function () {
  if (Snd.ctx) { Snd.ctx.resume?.(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const x = Snd.ctx = new AC(), g = v => { const n = x.createGain(); n.gain.value = v; return n; };
  Snd.master = g(Snd.muted ? 0 : .8); const comp = x.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 8; const trim = g(.5), soft = x.createWaveShaper(); soft.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.7) * .95); Snd.out = soft; // rounds off the loudest peaks instead of clipping
  Snd.master.connect(comp); comp.connect(trim); trim.connect(soft); soft.connect(x.destination);
  Snd.music = g(.62); Snd.duck = x.createBiquadFilter(); Snd.duck.type = 'lowpass'; Snd.duck.frequency.value = 14000; Snd.music.connect(Snd.duck); Snd.duck.connect(Snd.master);
  Snd.sfx = g(.9); Snd.sfx.connect(Snd.master);
  Snd.echo = g(1); const dl = x.createDelay(.5), lp = x.createBiquadFilter(), fbk = g(.42), ret = g(.42); dl.delayTime.value = .168; lp.type = 'lowpass'; lp.frequency.value = 3400;
  Snd.echo.connect(dl); dl.connect(lp); lp.connect(fbk); fbk.connect(dl); lp.connect(ret); ret.connect(Snd.duck);
  Snd.lfo = x.createOscillator(); Snd.lfo.frequency.value = 5.6; Snd.vib = g(11); Snd.lfo.connect(Snd.vib); Snd.lfo.start();
  buildSamples();
  const n = x.createBufferSource(); n.buffer = Snd.S.noise; n.loop = true; // the crowd never quite goes silent
  Snd.cf = x.createBiquadFilter(); Snd.cf.type = 'bandpass'; Snd.cf.frequency.value = 620; Snd.cf.Q.value = .5; Snd.cg = g(0); n.connect(Snd.cf); Snd.cf.connect(Snd.cg); Snd.cg.connect(Snd.sfx); n.start();
  Snd.timer = setInterval(Snd.pump, 40);
};
Snd.note = function (inst, midi, t, dur, vol, pan = 0, bus = Snd.music) {
  const x = Snd.ctx, I = INS[inst], s = x.createBufferSource(), g = x.createGain(), v = vol * I.g;
  s.buffer = Snd.S[inst]; s.playbackRate.value = 2 ** ((midi - I.base) / 12); if (I.loop) s.loop = true; if (I.v && dur > .22) Snd.vib.connect(s.detune);
  const end = t + dur; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + I.a); if (I.loop) g.gain.setTargetAtTime(v * I.s, t + I.a, .08);
  g.gain.setTargetAtTime(0, Math.max(end - .01, t + I.a), I.r / 2.5);
  let out = g; if (pan && x.createStereoPanner) { out = x.createStereoPanner(); out.pan.value = pan; g.connect(out); }
  s.connect(g); out.connect(bus); if (I.e) { const e = x.createGain(); e.gain.value = I.e; g.connect(e); e.connect(Snd.echo); }
  s.start(t); s.stop(end + I.r * 3 + .05);
};
Snd.hit = function (d, t, vol = 1, rate = 1, bus = Snd.music) {
  const x = Snd.ctx, s = x.createBufferSource(), g = x.createGain(); s.buffer = Snd.S[d]; s.playbackRate.value = rate; g.gain.value = vol * (DR[d]?.[0] ?? .6);
  s.connect(g); g.connect(bus); const e = DR[d]?.[1] || 0; if (e) { const q = x.createGain(); q.gain.value = e; g.connect(q); q.connect(Snd.echo); } s.start(t);
};

/* ---------- song notation ---------- "G5:2" = note:length, "r:4" = rest, "|" = bar line for the reader */
const NN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return NN[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
function melody(str, unit = 1) { let t = 0, d = 1; const ev = []; for (const k of str.split(/\s+/)) { if (!k || k === '|') continue; const [n, l] = k.split(':'); if (l) d = +l * unit; if (n !== 'r') ev.push([t, midi(n), d]); t += d; } return ev; }
function chord(c) { const m = /^([A-G])([#b]?)(m?)(7?)$/.exec(c), r = NN[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); return { r, iv: [0, m[3] ? 3 : 4, 7, ...(m[4] ? [10] : [])] }; }
/* Rhythm strings per bar turn a chord list into strumming or bass lines. Digits in bass patterns pick a chord tone. */
function strum(chords, bar, pat, lo) { const ev = []; chords.split(' ').forEach((c, b) => { const { r, iv } = chord(c); for (let i = 0; i < bar; i++) { const ch = pat[i % pat.length]; if (ch === '.') continue; for (const q of iv) { let m = lo + (r + q - lo % 12 + 120) % 12; ev.push([b * bar + i, m, ch === '-' ? 1.6 : 1, ch === 'X' ? 1.15 : .75]); } } }); return ev; }
function bassline(chords, bar, pat, lo) { const ev = []; chords.split(' ').forEach((c, b) => { const { r, iv } = chord(c), root = lo + (r - lo % 12 + 12) % 12; for (let i = 0; i < bar; i++) { const ch = pat[i]; if (ch === '.') continue; const m = { 0: 0, 3: iv[1], 5: 7, 7: 10, 8: 12 }[ch]; let d = 1; while (i + d < bar && pat[i + d] === '.' && d < 4) d++; ev.push([b * bar + i, root + m, d * .92]); } }); return ev; }
function song(bpm, tpb, bar, bars, tracks) { const ev = []; for (const k of tracks) { const len = k.len ? k.len * bar : 0; for (let o = (k.at || 0) * bar, first = 1; o < bars * bar && (first || len); o += len || 1e9, first = 0) { if (k.drum) { for (let b = 0; b < (k.len || bars); b++) for (let i = 0; i < bar; i++) { const c = k.p[(b * bar + i) % k.p.length]; if (c !== '.') ev.push({ t: o + b * bar + i, drum: k.drum, v: (k.v || 1) * (c === 'X' ? 1 : .6), l: k.l || 0 }); } } else for (const [t, m, d, a = 1] of k.n) ev.push({ t: o + t, i: k.i, m: m + (k.tr || 0), d, v: (k.v || 1) * a, pan: k.pan || 0, l: k.l || 0, lead: k.lead }); } } ev.sort((a, b) => a.t - b.t); return { bpm, tpb, len: bars * bar, ev: ev.filter(e => e.t < bars * bar) }; }

/* Scoring helpers. harm: a second lead, always the nearest chord note at least a third below. rep: a chord list played n times. */
function harm(mel, chords, bar) { const cs = chords.split(' '); return mel.map(([t, m, d]) => { const { r, iv } = chord(cs[Math.min(cs.length - 1, Math.floor(t / bar))]); let q = m - 3; while (!iv.includes(((q - r) % 12 + 12) % 12)) q--; return [t, q, d]; }); }
const later = (n, bars) => n.map(e => [e[0] + bars * 16, ...e.slice(1)]), GALLOP = '0.000.000.000.00', PUMP = '0080008000800858', CLIMB = '0358535803585358';

const SONGS = {};
{ /* Title: "Pichangueros". E minor rock: a guitar riff, the theme, the theme in two voices, a sunny middle, and a last pass with everybody. */
  const I = 'Em Em C D', A = 'Em C G D Em C Am B', A2 = 'Em C G D Em C Am D', B = 'G D Em C G D C B', all = [I, A, A2, B, A].join(' '), rest = [A, A2, B, A].join(' ');
  const riff = melody('E4:2 B4:2 D5:2 B4:4 A4:2 G4:2 A4:2 | B4:6 G4:2 E4:4 D4:4 | C4:2 G4:2 E5:2 D5:4 C5:2 B4:2 G4:2 | A4:3 D5:3 F#5:2 A5:8');
  const head = 'B5:4 G5:2 E5:2 F#5:2 G5:4 A5:2 | G5:6 E5:2 C5:4 E5:4 | D5:2 G5:2 B5:2 D6:6 C6:2 B5:2 | A5:8 F#5:4 D5:4 | B5:4 G5:2 E5:2 B5:2 D6:4 C6:2 | E6:6 D6:2 C6:4 G5:4 | ';
  const T = melody(head + 'A5:3 C6:3 E6:2 D6:2 C6:2 B5:2 A5:2 | B5:10 r:2 F#5:2 A5:2'), T2 = melody(head + 'C6:3 E6:3 A6:2 G6:4 E6:4 | F#6:6 D6:2 A5:4 D6:4');
  const M = melody('D6:6 B5:2 G5:4 B5:4 | A5:6 F#5:2 D5:4 A5:4 | B5:3 E6:3 G6:2 F#6:4 E6:4 | E6:8 G5:4 C6:4 | B5:3 D6:3 G6:6 F#6:2 G6:2 | A6:6 F#6:2 D6:4 A5:4 | G6:3 E6:3 C6:2 G5:4 C6:4 | D#6:6 F#6:2 B5:8');
  SONGS.title = song(162, 4, 16, 36, [
    { i: 'led', n: riff, v: 1 }, { i: 'led', n: riff, tr: -12, v: .7, pan: -.2 },
    { i: 'sq', n: T, at: 4, v: 1.1 }, { i: 'led', n: T2, at: 12, v: 1 }, { i: 'sq', n: harm(T2, A2, 16), at: 12, v: .75, pan: .2 },
    { i: 'sq', n: M, at: 20, v: 1 }, { i: 'str', n: harm(M, B, 16), at: 20, v: .8 }, { i: 'led', n: T, at: 28, v: 1.05 }, { i: 'sq', n: T, at: 28, v: .5 }, { i: 'sq', n: harm(T, A, 16), at: 28, v: .75, pan: .2 },
    { i: 'thn', n: bassline(rest, 16, CLIMB, 64), at: 4, v: .55, pan: .4 }, { i: 'str', n: strum([A2, B, A].join(' '), 16, '-...............', 57).map(e => [e[0], e[1], 15, .7]), at: 12, v: .6 },
    { i: 'bas', n: bassline(all, 16, PUMP, 28), v: 1 }, { i: 'chg', n: bassline(all, 16, GALLOP, 40), v: .85, pan: -.3 }, { i: 'chg', n: bassline([B, A].join(' '), 16, '0.....0.0.....0.', 40), at: 20, v: .7, pan: .35 },
    { drum: 'k', p: 'X.....X.X.X.....' }, { drum: 's', p: '....X.......X..x' }, { drum: 'h', p: 'x.X.x.X.' }, { drum: 'o', p: '..............x.', at: 4, v: .8 }, { drum: 't', p: '.'.repeat(56) + 'X.xxX.XX', v: .9 },
    { drum: 'y', p: 'X' + '.'.repeat(63), at: 0, len: 4 * 9, v: .7 }
  ]);
}
{ /* Comic pages and menus: "Recreo". A bouncy strut in G with slap bass. */
  const ch = 'G F C G G F C D Em C G D Em A C D';
  const m = melody('D5:2 r:1 G5:1 B5:2 A5:2 G5:4 D5:4 | C5:2 r:1 F5:1 A5:2 G5:2 F5:4 C5:4 | E5:3 G5:1 C6:4 B5:2 G5:2 E5:4 | D5:8 r:4 D5:2 E5:2 | D5:2 r:1 G5:1 B5:2 A5:2 B5:4 D6:4 | C6:3 A5:1 F5:4 A5:4 C6:4 | E6:3 D6:1 C6:4 G5:4 E5:4 | F#5:4 A5:4 D6:6 r:2 | B5:6 G5:2 E5:4 G5:4 | C6:6 G5:2 E5:4 G5:4 | B5:3 D6:3 B5:2 G5:4 D5:4 | A5:8 F#5:4 A5:4 | G5:3 B5:3 E6:2 D6:4 B5:4 | C#6:6 A5:2 E5:4 A5:4 | G5:4 C6:4 E6:4 D6:2 C6:2 | D6:2 r:2 D6:2 r:2 D6:6 r:2');
  const two = ch + ' ' + ch; SONGS.menu = song(126, 4, 16, 32, [
    { i: 'sq', n: m, v: 1 }, { i: 'led', n: m, at: 16, v: .75 }, { i: 'sq', n: harm(m, ch, 16), at: 16, v: .7, pan: .2 },
    { i: 'bas', n: bassline(two, 16, '0..00.8.0..05.78', 31), v: 1.05 }, { i: 'clv', n: strum(two, 16, '....X..x....X.x.', 60), v: .5, pan: -.35 }, { i: 'thn', n: bassline(ch, 16, '..8...5...8...5.', 67), at: 16, v: .6, pan: .4 },
    { drum: 'k', p: 'X..x....X.x.....' }, { drum: 's', p: '....X..x....X...', v: .85 }, { drum: 'h', p: 'x.x.x.xx' }, { drum: 'o', p: '..............x.', v: .7 }, { drum: 't', p: '.'.repeat(120) + 'X.x.XxXx', v: .8 }, { drum: 'y', p: 'X' + '.'.repeat(255), v: .6 }
  ]);
}
{ /* Match: "Contragolpe". A minor at full tilt. The tune, bass and drums are there from the first kick; l = tension layer at which a part joins. */
  const A = 'Am Am F G Dm Am Bb E', A2 = 'Am Am F G Dm Am F G', B = 'F G Em Am F G Am E', D = 'Dm E Am Am Dm E F E', all = [A, A2, B, D].join(' ');
  const head = 'E5:3 A5:3 G5:2 E5:2 C5:2 D5:4 | E5:6 r:2 C5:2 D5:2 E5:2 G5:2 | A5:3 C6:3 B5:2 A5:4 F5:4 | G5:3 B5:3 A5:2 G5:2 D5:6 | F5:3 A5:3 D6:4 C6:2 A5:4 | E6:6 C6:2 A5:4 E5:4 | ';
  const T = melody(head + 'D6:3 Bb5:3 F5:2 Bb5:4 D6:4 | E6:3 D6:1 B5:4 G#5:4 B5:4'), T2 = melody(head + 'C6:3 A5:3 F5:2 A5:4 C6:4 | D6:3 B5:3 G5:2 D6:4 G6:4');
  const M = melody('A5:6 C6:2 F6:6 E6:2 | D6:6 B5:2 G5:8 | G5:4 B5:4 E6:6 D6:2 | C6:8 A5:4 C6:4 | F6:6 E6:2 C6:4 A5:4 | D6:3 E6:3 D6:2 B5:4 G5:4 | A5:2 C6:2 E6:2 A6:6 G6:2 E6:2 | G#6:6 E6:2 B5:4 G#5:4');
  const R = melody('D5:1 F5:1 A5:1 D6:1 r:2 A5:2 F5:4 D5:4 | E5:1 G#5:1 B5:1 E6:1 r:2 B5:2 G#5:4 E5:4 | A5:1 C6:1 E6:1 A6:1 r:2 E6:2 C6:4 A5:4 | G5:2 A5:2 C6:2 D6:2 E6:8 | F6:3 E6:3 D6:2 A5:4 D6:4 | E6:3 D6:3 B5:2 G#5:4 B5:4 | C6:3 A5:3 C6:2 F6:4 C6:4 | B5:2 C6:2 D6:2 E6:2 E6:1 r:1 E6:1 r:1 E6:1 r:1 E6:2');
  const tune = [...T, ...later(T2, 8), ...later(M, 16), ...later(R, 24)];
  SONGS.match = song(172, 4, 16, 32, [
    { i: 'sq', n: T, v: 1.1 }, { i: 'led', n: T2, at: 8, v: 1 }, { i: 'led', n: M, at: 16, v: 1 }, { i: 'sq', n: R, at: 24, v: 1.1 },
    { i: 'bas', n: bassline(all, 16, PUMP, 28), v: 1 }, { drum: 'k', p: 'X.....X.X.X.....' }, { drum: 's', p: '....X.......X..x' }, { drum: 'h', p: 'x.X.x.X.' }, { drum: 'y', p: 'X' + '.'.repeat(127), v: .6 }, { drum: 't', p: '.'.repeat(120) + 'X.xxX.XX', v: .9 },
    { i: 'str', n: strum(all, 16, '-...............', 57).map(e => [e[0], e[1], 15, .7]), v: .5, l: 1 },
    { i: 'sq', n: harm(tune, all, 16), v: .7, pan: .2, l: 2 }, { i: 'thn', n: bassline(all, 16, CLIMB, 64), v: .55, pan: .4, l: 2 }, { drum: 'o', p: '..............x.', v: .8, l: 2 },
    { i: 'chg', n: bassline(all, 16, GALLOP, 40), v: .9, pan: -.3, l: 3 }, { drum: 'k', p: '..x...........x.', v: .8, l: 3 }, { drum: 'c', p: '....X.......X...', v: .6, l: 3 }, { drum: 't', p: '.'.repeat(56) + 'x.x.XxXx', v: .7, l: 3 }
  ]);
}
const JING = { // short one-shot phrases: [instrument, notes, volume]
  goal: { bpm: 186, tr: [['led', 'E5:1 G5 A5 B5:3 G5:1 B5 D6 E6:3 D6:1 E6 F#6 G6:9', 1.1], ['sq', 'B4:1 D5 E5 G5:3 D5:1 G5 B5 C6:3 A5:1 C6 D6 B5:9', 1], ['bas', 'E2:3 G2 G2 C2 D2 G2:9', 1], ['chg', 'E3:3 G3 G3 C3 D3 G3:9', 1]], d: 'k.sk.sk.sk.sksksy' },
  miss: { bpm: 132, tr: [['sq', 'G4:2 F#4:1 F4:2 E4:1 D#4:9', 1.1], ['led', 'E4:2 D#4:1 D4:2 C#4:1 C4:9', .7], ['bas', 'C3:3 B2 A#2:9', 1]], d: 'k..s..k' },
  save: { bpm: 180, tr: [['sq', 'D5:1 G5 B5 D6:3 C6:1 D6 E6 D6:9', 1.1], ['led', 'B4:1 D5 G5 B5:3 G5:1 B5 C6 B5:9', .9], ['bas', 'G2:3 G2 C2 G2:9', 1], ['chg', 'G3:3 G3 C3 G3:9', 1]], d: 'k.sk.sskssy' },
  win: { bpm: 164, tr: [['led', 'G5:2 D5:1 G5:2 A5:1 B5:3 D6:3 C6:2 B5:1 C6:2 D6:1 E6:6 F#6:2 E6:1 D6:2 F#6:1 G6:12', 1.1], ['sq', 'D5:2 B4:1 D5:2 F#5:1 G5:3 B5:3 G5:2 G5:1 G5:2 B5:1 C6:6 D6:2 C6:1 A5:2 D6:1 B5:12', 1], ['bas', 'G2:3 G2 G2 G2 C2 C2 C2 C2 D2 D2 G2:12', 1], ['chg', 'G3:3 G3 G3 G3 C3 C3 C3 C3 D3 D3 G3:12', 1]], d: 'k.sk.sk.sk.sk.sk.sk.skssk.skssy..k.ky' },
  lose: { bpm: 112, tr: [['sq', 'B4:3 A4 G4 F#4 E4:6 D4:3 C4 B3:12', 1], ['str', 'G4:6 D4 C4 A3 G3:12', 1], ['bas', 'E2:6 B2 C2 D2 E2:12', .9]], d: 'k.....s.....k.....s..k..y' }
};

/* ---------- sequencer ---------- */
Snd.play = function (name, o = {}) {
  if (!Snd.ctx) { Snd.want = [name, o]; return; }
  if (Snd.name === name && Snd.key === JSON.stringify(o) && Snd.song) return;
  Snd.name = name; Snd.key = JSON.stringify(o); Snd.song = SONGS[name]; Snd.opt = o; Snd.pos = 0; Snd.t0 = Snd.ctx.currentTime + .08; Snd.unmuffle();
  Snd.music.gain.cancelScheduledValues(0); Snd.music.gain.setValueAtTime(.62, Snd.ctx.currentTime);
};
Snd.stop = function (fade = .1) { Snd.song = null; Snd.name = ''; if (Snd.ctx) Snd.music.gain.setTargetAtTime(0, Snd.ctx.currentTime, fade / 3); };
Snd.pump = function () { // look ahead 160 ms so frame drops never disturb the beat
  const s = Snd.song; if (!s || !Snd.ctx || Snd.ctx.state !== 'running') return;
  const now = Snd.ctx.currentTime, o = Snd.opt, st = 60 / (s.bpm * (o.speed || 1)) / s.tpb;
  if (Snd.t0 + s.len * st < now - 1) { Snd.t0 = now + .05; Snd.pos = 0; }
  for (let n = 0; n < 200; n++) {
    if (Snd.pos >= s.ev.length) { Snd.pos = 0; Snd.t0 += s.len * st; }
    const e = s.ev[Snd.pos], t = Snd.t0 + e.t * st; if (t > now + .16) break; Snd.pos++;
    if (e.l > Snd.layer || t < now - .03) continue;
    if (e.drum) Snd.hit(e.drum, Math.max(t, now), e.v); else Snd.note(e.lead && o.lead ? o.lead : e.i, e.m + (o.tr || 0), Math.max(t, now), e.d * st, e.v, e.pan);
  }
};
Snd.jingle = function (n) {
  if (!Snd.ctx) return; const j = JING[n], st = 60 / j.bpm / 3 * 1.0, t = Snd.ctx.currentTime + .05; Snd.unmuffle();
  for (const [i, str, v] of j.tr) for (const [a, m, d] of melody(str)) Snd.note(i, m, t + a * st, d * st * .94, v, 0, Snd.sfx);
  [...j.d].forEach((c, i) => { if (c !== '.') Snd.hit(c, t + i * st, .9, 1, Snd.sfx); });
};
Snd.muffle = k => { if (Snd.ctx) Snd.duck.frequency.setTargetAtTime(14000 * (260 / 14000) ** k, Snd.ctx.currentTime, .06); };
Snd.unmuffle = () => Snd.muffle(0);
Snd.mute = v => { Snd.muted = v; if (Snd.ctx) Snd.master.gain.setTargetAtTime(v ? 0 : .8, Snd.ctx.currentTime, .03); };

/* ---------- effects ---------- */
function tone(type, f0, f1, dur, vol, at = 0, bus) { const x = Snd.ctx; if (!x) return; const t = x.currentTime + at, o = x.createOscillator(), g = x.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(bus || Snd.sfx); o.start(t); o.stop(t + dur + .02); return g; }
function hiss(f, q, dur, vol, at = 0, type = 'bandpass') { const x = Snd.ctx; if (!x) return; const t = x.currentTime + at, s = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); s.buffer = Snd.S.noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b); b.connect(g); g.connect(Snd.sfx); s.start(t, rnd(2)); s.stop(t + dur + .05); }
const say = (n, v = 1, rate = 1) => { if (Snd.ctx) { const x = Snd.ctx, s = x.createBufferSource(), g = x.createGain(); s.buffer = Snd.S[n]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(Snd.sfx); const e = x.createGain(); e.gain.value = .3; g.connect(e); e.connect(Snd.echo); s.start(); } };
const FX = {
  move: () => tone('square', 520, 620, .05, .1), ok: () => { tone('square', 520, 520, .07, .12); tone('square', 780, 780, .13, .12, .07); }, back: () => tone('square', 420, 210, .12, .1),
  type: () => tone('square', rnd(300, 380), 300, .025, .05), tick: () => tone('triangle', 1200, 900, .03, .2),
  whistle(n = 1) { for (let k = 0; k < n; k++) { const d = k === n - 1 ? .5 : .2, x = Snd.ctx; if (!x) return; for (const f of [2350, 2480]) { const g = tone('square', f, f * .985, d, .09, k * .28), l = x.createOscillator(), a = x.createGain(); l.frequency.value = 34; a.gain.value = .05; l.connect(a); a.connect(g.gain); l.start(); l.stop(x.currentTime + 2); } hiss(3200, 4, d, .12, k * .28); } },
  kick(p) { tone('sine', 190 + p * 60, 42, .16, 1); hiss(1500, .7, .06, .7); if (p > .7) tone('sawtooth', 90, 34, .3, .3); },
  post() { for (const [f, v, d] of [[418, .4, .9], [1127, .28, .7], [1874, .18, .5], [2960, .1, .25]]) tone('sine', f, f * .995, d, v); hiss(2400, 1, .05, .8); },
  net() { hiss(3800, .8, .38, .6); hiss(1600, .8, .2, .35, .05); }, save() { hiss(1000, .8, .09, 1.1); tone('sine', 150, 60, .13, .8); }, thud: () => { tone('sine', 90, 40, .16, .6); hiss(400, .6, .14, .5); },
  step: () => hiss(700, .8, .035, .22), feint: () => tone('triangle', 300, 900, .14, .3), swoosh: () => hiss(1300, 1.4, .22, .3), bark: () => { for (const a of [0, .17]) { tone('sawtooth', 520, 190, .09, .2, a); hiss(900, 2, .06, .25, a); } },
  heart: () => { tone('sine', 62, 40, .13, .9); tone('sine', 56, 36, .15, .6, .16); }, page: () => { hiss(2600, .6, .16, .35); }, bam: () => { tone('square', 140, 40, .22, .3); hiss(600, .6, .16, .6); }
};
for (const k in FX) { const f = FX[k]; FX[k] = (...a) => { if (Snd.ctx && Snd.S.noise) f(...a); }; }
/* Crowd swell: level 0..1, seconds to settle back to a murmur. */
Snd.crowd = function (lv, hold = 0) { if (!Snd.ctx) return; const t = Snd.ctx.currentTime, g = Snd.cg.gain, f = Snd.cf.frequency, base = Snd.base ?? .1; g.cancelScheduledValues(t); f.cancelScheduledValues(t); g.setTargetAtTime(lv, t, .07); f.setTargetAtTime(520 + lv * 900, t, .1); if (hold) { g.setTargetAtTime(base, t + hold, .8); f.setTargetAtTime(600, t + hold, .8); } };
Snd.ambience = v => { Snd.base = v; Snd.crowd(v); };
