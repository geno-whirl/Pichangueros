'use strict';
/* audio.js: a rock band inside a 16-bit console. Like the real thing it plays short 32 kHz samples, squeezed to
   4 bits, looped and shifted in pitch, eight at a time, with one soft echo. All songs and sounds are original. */

const Snd = { ctx: null, muted: false, layer: 3, song: null, S: {}, tick: 0, next: 0, timer: 0, vol: .5 };
const SR = 32000;

/* ---------- instruments ---------- g volume, a attack, r release, e echo send, v vibrato depth */
const INS = {
  pow: { g: .8, a: .002, r: .012, e: .05 },                  // distorted power chord: root, fifth and octave in one sample
  pal: { g: .9, a: .002, r: .012, e: 0 },                   // the same chord choked with the palm
  ld: { g: .66, a: .002, r: .03, e: .34, v: .012 },   // lead guitar
  bas: { g: 1.15, a: .002, r: .03, e: 0 },                     // picked bass
  sq: { g: .24, a: .004, r: .05, e: .3, v: .006 },           // pulse wave
  thn: { g: .3, a: .002, r: .04, e: .25 }                   // thin plucked pulse, for running arpeggios
};
/* drum: [volume, echo, sample, speed, console channel]. A new hit cuts off the last one on its channel. */
const DR = { k: [.72, 0, 'k', 1, 0], T: [.65, .1, 't', 1.5, 0], m: [.7, .1, 't', 1.15, 0], f: [.75, .1, 't', .8, 0], s: [1.3, .12, 's', 1, 1], h: [.5, 0, 'h', 1, 2], o: [.55, 0, 'o', 1, 2], y: [.85, .1, 'y', 1, 2], z: [.5, .1, 'z', 1, 2], w: [.2, .1, 'w', 1, 2] };

/* The console stored sound in blocks of 16 samples: one volume step per block and only 4 bits per sample, each a guess
   from the one before plus a correction. That rounding is where the grit of the era comes from. */
function squeeze(d) {
  let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const v = d[i]; d[i] = a * .16 + b * .68 + v * .16; a = b; b = v; } // the chip's soft interpolation
  let last = 0;
  for (let i = 0; i < d.length; i += 16) {
    const e = Math.min(d.length, i + 16); let flat = 0, move = 0, p = last; for (let j = i; j < e; j++) { flat = Math.max(flat, Math.abs(d[j])); move = Math.max(move, Math.abs(d[j] - p * .9375)); p = d[j]; }
    const k = move < flat ? .9375 : 0, step = 2 ** Math.ceil(Math.log2(Math.max(1 / 4096, Math.min(move, flat) / 7)));
    for (let j = i; j < e; j++) { const g = last * k; d[j] = last = clamp(g + clamp(Math.round((d[j] - g) / step), -8, 7) * step, -1, 1); }
  }
}

function buildSamples() {
  const ctx = Snd.ctx, S = Snd.S, nz = () => rnd(-1, 1);
  const mk = (n, secs, fn, raw = 1) => { const len = secs * SR | 0, b = ctx.createBuffer(1, len, SR), d = b.getChannelData(0); fn(d, len); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < len; i++) d[i] /= m; if (!raw) squeeze(d); return S[n] = b; };
  const eq = (d, type, f, q, db = 0) => { // one filter band over a whole sample
    const w = TAU * f / SR, c = Math.cos(w), al = Math.sin(w) / 2 / q, A = 10 ** (db / 40), [b0, b1, b2, a0, a2] = type === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, 1 - al] : type === 'high' ? [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + al, 1 - al] : [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, 1 - al / A];
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < d.length; i++) { const v = d[i], y = (b0 * v + b1 * x1 + b2 * x2 + 2 * c * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; d[i] = y; }
  };
  /* zone: one sample of an instrument, tuned by its lap (samples per wave). loop: [first second, waves] keeps it sounding. */
  const pitch = lap => 69 + 12 * Math.log2(SR / lap / 440);
  const zone = (inst, lap, secs, fn, loop) => {
    const z = { base: pitch(lap) };
    z.buf = mk(inst + lap, secs, (d, n) => { fn(d, n); if (!loop) return; const a = Math.round(loop[0] * SR), b = a + Math.round(loop[1] * lap), F = Math.min(a, 1600); for (let i = 0; i < F; i++) { const u = i / F; d[b - F + i] = d[b - F + i] * (1 - u) + d[a - F + i] * u; } z.from = a / SR; z.to = b / SR; }, 0);
    (INS[inst].zones ||= []).push(z);
  };
  for (const k in INS) INS[k].zones = null;
  const pulse = (lap, w, h, k = 0) => (d, n) => { for (let j = 1; j <= h; j++) { const a = Math.sin(PI * j * w) / j; for (let i = 0; i < n; i++) d[i] += Math.cos(TAU * j * i / lap) * a; } if (k) for (let i = 0; i < n; i++) d[i] *= Math.exp(-i / SR * k); };
  zone('sq', 72, .3, pulse(72, .25, 22), [.1, 72]); zone('thn', 72, .3, pulse(72, .125, 18, 13));

  /* ----- guitars ----- A pluck runs round and round a delay line that rubs off some treble on every lap: that is a string.
     The fraction of the lap blends two neighbours, which tunes it. hand = how hard the palm rests on the strings. */
  const string = (d, n, lap, amp, hand = 0, keep = 1, pick = .13) => {
    const L = lap - hand / (1 - hand), p = Math.floor(L), w = L - p, y = new Float32Array(n); let q = 0;
    for (let i = 0; i < n; i++) { const a = i >= p ? y[i - p] : i / p < pick ? 1 : -pick / (1 - pick), b = i > p ? y[i - p - 1] : 0; q = q * hand + (a * (1 - w) + b * w) * (1 - hand); y[i] = i < p ? a + nz() * .3 : q * keep; d[i] += y[i] * amp; }
  };
  /* The amp: trim the mud, distort hard, then filter like a speaker cabinet. A chord goes through as one sound, and the strings
     grinding against each other in the same distortion is what makes a power chord growl. */
  const amp = (d, gain, tight, thump, bite, at) => {
    eq(d, 'high', tight, .7); eq(d, 'peak', 850, .7, 5); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v));
    for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] / m * gain + .18) - .178;
    eq(d, 'high', 75, .7); if (thump) eq(d, 'peak', 120, 1, thump); eq(d, 'peak', 430, .9, -4); eq(d, 'peak', at, .9, bite); eq(d, 'low', 4800, .8); eq(d, 'low', 6200, .7);
  };
  const strings = (d, n, lap, hand, keep) => { string(d, n, lap, 1, hand, keep); string(d, n, lap / 1.5, .85, hand, keep); string(d, n, lap / 2, .6, hand, keep); };
  for (const lap of [348, 246]) {
    zone('pow', lap, 1, (d, n) => { strings(d, n, lap, .1, .9998); amp(d, 26, 130, 5, 5, 2500); }, [.4, Math.round(24 * 348 / lap) * 2]);
    zone('pal', lap, .24, (d, n) => { strings(d, n, lap, .4, .96); amp(d, 26, 130, 6, 4, 2500); for (let i = 0; i < n; i++) d[i] *= Math.exp(-i / SR * 9) * Math.min(1, (n - i) / 300); });
  }
  for (const lap of [146, 84, 50]) zone('ld', lap, .9, (d, n) => { string(d, n, lap, 1, .06, .9999, .2); amp(d, 30, 260, 0, 5, 1900); }, [.35, Math.round(12000 / lap)]);
  // Bass: a clean low note for weight plus a distorted string for growl, so a phone speaker can show it too.
  for (const lap of [582, 388]) zone('bas', lap, 1.3, (d, n) => { string(d, n, lap, 1, .2, .999, .22); let q = 0; for (let i = 0; i < n; i++) { const t = i / SR; q += (Math.tanh(d[i] * 7) - q) * (.3 + .4 * Math.exp(-t * 30)); d[i] = q * Math.exp(-t * .8) + Math.sin(TAU * i / lap) * .3 * Math.exp(-t * 1.1); } eq(d, 'high', 55, .7); eq(d, 'peak', 750, .8, 7) });

  /* ----- drums ----- room: a crowd of quick echoes that stops short, the big gated snare of the time */
  const room = (d, n, wet, secs) => { const dry = d.slice(), m = Math.min(n, SR * .16 | 0); for (let k = 0; k < 220; k++) { const u = k / 220, at = (.006 + secs * u) * SR | 0, a = wet * nz() * (1 - u * .75); for (let i = 0; i < m && i + at < n; i++) d[i + at] += dry[i] * a; } };
  mk('k', .3, (d, n) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (56 + 230 * Math.exp(-t * 42)) / SR; d[i] = Math.tanh(Math.sin(ph) * 2.4 * Math.exp(-t * 15) + nz() * 1.2 * Math.exp(-t * 220) + Math.sin(TAU * 3100 * t) * 1.1 * Math.exp(-t * 180)); } }, 0);
  mk('s', .32, (d, n) => { let l = 0, q = 0; for (let i = 0; i < n; i++) { const t = i / SR, v = nz(); l += (v - l) * .5; q += (l - q) * .12; d[i] = Math.tanh((l - q) * 5 * Math.exp(-t * 16) + (Math.sin(TAU * (196 + 60 * Math.exp(-t * 60)) * t) * 1.1 + Math.sin(TAU * 331 * t) * .6) * Math.exp(-t * 24) + v * .8 * Math.exp(-t * 200)); } room(d, n, .13, .2); }, 0);
  mk('t', .42, (d, n) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (104 + 90 * Math.exp(-t * 22)) / SR; d[i] = Math.tanh(Math.sin(ph) * 1.9 * Math.exp(-t * 7.5) + nz() * .6 * Math.exp(-t * 120)); } room(d, n, .09, .2); }, 0);
  const metal = (d, n, k, f, mix) => { let p = 0; const F = [1, 1.342, 1.681, 1.923, 2.418, 2.774, 3.231].map(q => q * f); for (let i = 0; i < n; i++) { const t = i / SR; let v = nz() * mix; for (const q of F) v += q * t % 1 < .5 ? .3 : -.3; d[i] = (v - p) * Math.exp(-t * k); p = v; } };
  mk('h', .07, (d, n) => metal(d, n, 62, 540, 1.6), 0); mk('o', .3, (d, n) => metal(d, n, 9, 540, 1.6), 0); mk('y', 1.3, (d, n) => { metal(d, n, 2.6, 417, 2.6); for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / 4000) * (1 + 1.4 * Math.exp(-i / SR * 24)); }, 0);
  mk('z', .7, (d, n) => { metal(d, n, 5, 417, 2.6); d.reverse(); for (let i = 0; i < 400; i++) d[i] *= i / 400; }, 0);
  mk('w', .16, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = (Math.sign(Math.sin(TAU * 562 * t)) + Math.sign(Math.sin(TAU * 845 * t))) * Math.exp(-t * 24); } }, 0);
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
  Snd.master = g(Snd.muted ? 0 : .8); const comp = x.createDynamicsCompressor(); comp.threshold.value = -9; comp.ratio.value = 2.5; comp.attack.value = .006; comp.release.value = .12; const trim = g(.6), soft = x.createWaveShaper(); soft.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.7) * .95); Snd.out = soft; // rounds off the loudest peaks instead of clipping
  Snd.master.connect(comp); comp.connect(trim); trim.connect(soft); soft.connect(x.destination);
  Snd.music = g(Snd.vol); Snd.duck = x.createBiquadFilter(); Snd.duck.type = 'lowpass'; Snd.duck.frequency.value = 14000; Snd.music.connect(Snd.duck); Snd.duck.connect(Snd.master);
  Snd.sfx = g(.9); Snd.sfx.connect(Snd.master);
  // One echo for the music and one for the rest, so hushing the music hushes its echo too. The console counted echo in steps of 16 ms.
  const echo = bus => { const i = g(1), dl = x.createDelay(.5), lp = x.createBiquadFilter(), fbk = g(.4), ret = g(.42); dl.delayTime.value = .176; lp.type = 'lowpass'; lp.frequency.value = 3400; i.connect(dl); dl.connect(lp); lp.connect(fbk); fbk.connect(dl); lp.connect(ret); ret.connect(bus); return i; };
  Snd.wet = echo(Snd.music); Snd.echo = echo(Snd.sfx); Snd.ch = [];
  Snd.lfo = x.createOscillator(); Snd.lfo.frequency.value = 5.6; Snd.lfo.start();
  buildSamples();
  const n = x.createBufferSource(); n.buffer = Snd.S.noise; n.loop = true; // the crowd never quite goes silent
  Snd.cf = x.createBiquadFilter(); Snd.cf.type = 'bandpass'; Snd.cf.frequency.value = 620; Snd.cf.Q.value = .5; Snd.cg = g(0); n.connect(Snd.cf); Snd.cf.connect(Snd.cg); Snd.cg.connect(Snd.sfx); n.start();
  Snd.timer = setInterval(Snd.pump, 40);
};
const send = (from, amount, bus) => { if (!amount) return; const e = Snd.ctx.createGain(); e.gain.value = amount; from.connect(e); e.connect(bus === Snd.sfx ? Snd.echo : Snd.wet); };
Snd.note = function (inst, midi, t, dur, vol, { pan = 0, bus = Snd.music, cents = 0, from = 0, fall = 0 } = {}) {
  const x = Snd.ctx, I = INS[inst], z = I.zones.reduce((a, b) => Math.abs(b.base - midi) < Math.abs(a.base - midi) ? b : a), s = x.createBufferSource(), g = x.createGain(), v = vol * I.g, rate = 2 ** ((midi + cents / 100 - z.base) / 12), end = Math.max(t + dur - .01, t + .03);
  s.buffer = z.buf; s.playbackRate.setValueAtTime(rate, 0); if (z.to) { s.loop = true; s.loopStart = z.from; s.loopEnd = z.to; }
  if (from) { s.playbackRate.setValueAtTime(rate * 2 ** (from / 12), t); s.playbackRate.linearRampToValueAtTime(rate, t + Math.min(.1, dur * .5)); } // slide or bend into the note
  if (fall) { s.playbackRate.setValueAtTime(rate, t + dur * .3); s.playbackRate.exponentialRampToValueAtTime(rate * 2 ** (fall / 12), end); } // dive off it
  if (I.v && dur > .26) { const b = x.createGain(); b.gain.setValueAtTime(0, t + .14); b.gain.linearRampToValueAtTime(rate * I.v, t + .32); Snd.lfo.connect(b); b.connect(s.playbackRate); s.onended = () => b.disconnect(); } // vibrato, once the note has settled
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + I.a); g.gain.setValueAtTime(v, end); g.gain.linearRampToValueAtTime(0, end + I.r);
  let out = g; if (pan && x.createStereoPanner) { out = x.createStereoPanner(); out.pan.value = pan; g.connect(out); }
  s.connect(g); out.connect(bus); send(out, I.e, bus); s.start(t); s.stop(end + I.r + .02);
};
Snd.hit = function (d, t, vol = 1, rate = 1, bus = Snd.music) {
  const x = Snd.ctx, [v, e, smp, sp, ch] = DR[d], s = x.createBufferSource(), g = x.createGain(), was = Snd.ch[ch];
  if (was && bus === Snd.music) { was.gain.setValueAtTime(was.v, Math.max(0, t - .004)); was.gain.linearRampToValueAtTime(0, t + .004); }
  s.buffer = Snd.S[smp]; s.playbackRate.value = rate * sp * rnd(.99, 1.01); g.gain.value = vol * v; if (bus === Snd.music) Snd.ch[ch] = { gain: g.gain, v: vol * v };
  s.connect(g); g.connect(bus); send(g, e, bus); s.start(t);
};

/* ---------- song notation ---------- "G5:2" = note:length in sixteenths, "r:4" = rest, "|" = bar line for the reader.
   In front of a note: "/" slides from the note before, "^" bends up a whole step into it, ">" hits it harder. */
const NN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, BAR = 16;
const midi = s => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return NN[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
const chord = c => { const m = /^([A-G])([#b]?)(m?)$/.exec(c); return { r: NN[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), iv: [0, m[3] ? 3 : 4, 7] }; };
/* Every note is [time, pitch, length, strength, instrument, slide from (semitones), fall to (semitones)]. */
function melody(str) {
  let t = 0, d = 1, was = 0; const ev = [];
  for (const k of str.split(/\s+/)) { if (!k || k === '|') continue; const [, how, n, l] = /^([\/^>]*)([^:]+):?(\d*)$/.exec(k); if (l) d = +l; if (n !== 'r') { const m = midi(n); ev.push([t, m, d, how.includes('>') ? 1.15 : t % 4 ? .92 : 1, undefined, how.includes('^') ? -2 : how.includes('/') ? clamp(was - m, -7, 7) : 0]); was = m; } t += d; }
  return ev;
}
/* riff: a guitar line in power chords. Capitals ring, small letters are choked with the palm: "A2:2 a2:1 a2:1". */
function riff(str) { let t = 0; const ev = []; for (const k of str.split(/\s+/)) { if (!k || k === '|') continue; const [n, l] = k.split(':'); if (n !== 'r') { const up = n[0].toUpperCase(); ev.push([t, midi(up + n.slice(1)), +l, 1, n[0] === up ? 'pow' : 'pal']); } t += +l; } return ev; }
/* chug: strums a chord list, one pattern per bar in turn. X rings, x is choked, F rings and dives down the neck, / slides up into the chord, - stops the strings. */
function chug(chords, ...pats) { const ev = []; chords.split(' ').forEach((c, b) => { const p = pats[b % pats.length], m = 40 + (chord(c).r + 8) % 12; for (let i = 0; i < BAR; i++) { const h = p[i]; if (h === '.' || h === '-') continue; let d = 1; while (i + d < BAR && p[i + d] === '.') d++; ev.push([b * BAR + i, m, d, h === 'x' ? (i % 4 ? .8 : .95) : 1, h === 'x' ? 'pal' : 'pow', h === '/' ? -5 : 0, h === 'F' ? -14 : 0]); } }); return ev; }
/* bassline: digits pick a note of the chord (0 root, 3 third, 5 fifth, 8 octave). */
function bassline(chords, lo, ...pats) { const ev = []; chords.split(' ').forEach((c, b) => { const { r, iv } = chord(c), p = pats[b % pats.length], root = lo + (r - lo % 12 + 12) % 12; for (let i = 0; i < BAR; i++) { if (p[i] === '.') continue; let d = 1; while (i + d < BAR && p[i + d] === '.' && d < 6) d++; ev.push([b * BAR + i, root + { 0: 0, 3: iv[1], 5: 7, 8: 12 }[p[i]], d * .92, i % 4 ? .9 : 1]); } }); return ev; }
/* harm: a second lead, always the nearest chord note at least a third below, bending along with the first. */
function harm(mel, chords) { const cs = chords.split(' '); return mel.map(([t, m, d, a, i, f]) => { const { r, iv } = chord(cs[Math.min(cs.length - 1, Math.floor(t / BAR))]); let q = m - 3; while (!iv.includes(((q - r) % 12 + 12) % 12)) q--; return [t, q, d, a, i, f]; }); }
const tr = (n, k) => n.map(([t, m, ...e]) => [t, m + k, ...e]), low = n => n.map(([t, m, d]) => [t, m - 12, d * .95]);
/* Two guitars play the same part, one per side and a hair out of tune with each other: the old trick for a fat sound. */
const guitars = (at, n, v = 1) => [{ i: 'pow', n, at, pan: -.55, v }, { i: 'pow', n, at, pan: .55, cents: 9, v: v * .9 }];
/* ...or they split up: one keeps the low chords, the other lets high ones ring. */
const split = (at, n, high, v = 1) => [{ i: 'pow', n, at, pan: -.4, v }, { i: 'pow', n: tr(high, 12), at, pan: .4, v: v * .75 }];
/* The drummer's patterns. X hit, o softer, x soft, g ghost note. */
const HIT = { X: 1, o: .75, x: .55, g: .28 };
const DRUM = {
  ROCK: { k: 'X.....X.X.X...x.', s: '....X..g.g..X..g', h: 'X.x.o.x.X.x.o.x.' },
  TIGHT: { k: 'X.....X.X.....x.', s: '....X.......X..g', h: 'X.x.o.x.X.x.o.xx' },
  WIDE: { k: 'X.x...X.X.X...X.', s: '....X.......X..g', o: 'X...o...X...o...' },
  HUGE: { k: 'X.xxX.xxX.xxX.xx', s: '....X.......X...', o: 'X...X...X...X...' },
  RUSH: { k: 'X...X...X...X...', s: '..X...X...X...X.', o: 'X...o...X...o...' },
  HALF: { k: 'X.....X.........', s: '........X.......', f: '............o.X.' },
  PULSE: { k: 'X...X...X...X...', h: '..x...x...x...x.' },
  CLIMB1: { k: 'X...X...X...X...', s: 'x...x...x...x...' }, CLIMB2: { k: 'X...X...X...X...', s: 'x.x.x.x.o.o.o.o.' },
  FILL: { k: 'X.....X.X.......', s: '....X.xxXX......', T: '..........XX....', m: '............XX..', f: '..............XX' },
  TUMBLE: { k: 'X..X............', s: 'X..X.x..........', T: '......X.xX......', m: '..........x.X...', f: '.............xXX' },
  ROLL: { k: 'X...X...X...X...', s: 'x.x.x.x.xxooXXXX' }, STOP: { k: 'X..X..X..X..X.X.', s: '...x..X..x..X.X.', o: 'X..X..X..X......' }
};
const beat = (at, to, pats, o = {}) => Object.entries(pats).map(([drum, p]) => ({ drum, p, at, to, ...o }));
const crash = (...bars) => bars.map(b => ({ drum: 'y', p: 'X', at: b, to: b + 1 / BAR })), swell = (...bars) => bars.map(b => ({ drum: 'z', p: '........X.......', at: b, to: b + 1 })); // a swell is a crash played backwards, sucked into the next bar
function song(bpm, bars, tracks) {
  const ev = [];
  for (const k of tracks.flat()) {
    const at = (k.at || 0) * BAR, to = (k.to ?? bars) * BAR, l = k.l || 0, v = k.v || 1;
    if (k.drum) for (let t = at; t < to; t++) { const a = HIT[k.p[(t - at) % k.p.length]]; if (a) ev.push({ t, drum: k.drum, v: v * a, l }); }
    else for (const [t, m, d, a = 1, i = k.i, from = 0, fall = 0] of k.n) if (at + t < to) ev.push({ t: at + t, i, m, d, v: v * a, l, o: { pan: k.pan || 0, cents: k.cents || 0, from, fall } });
  }
  const hits = ev.filter(e => e.drum === 'y' || e.drum === 'z').map(e => e.t); // a crash or swell keeps its channel for half a bar before the hats take it back
  return { bpm, tpb: 4, len: bars * BAR, ev: ev.filter(e => !((e.drum === 'h' || e.drum === 'o') && hits.some(t => e.t >= t && e.t < t + 8))).sort((a, b) => a.t - b.t) };
}
const EIGHTS = '0.0.0.0.0.0.0.0.', WALK = '0.0.0.0.0.0.5.8.', DRIVE = '0..00.0.0..00.58', ARP = '0358535803585358';

const SONGS = {};
{ /* Title: "Pichangueros". E minor, 60 bars: fanfare, riff, theme, twin-guitar theme, build, anthem, solo, breakdown,
     anthem again a whole step higher, and a tag that leads home. */
  const F = 'Em C D B', A = 'Em C G D Em C Am B', A2 = 'Em C G D Em C Am D', P = 'Am Bm C D', B = 'G D Em C G D C D', Q = 'Em Em D E', B2 = 'A E F#m D A E D E', Z = 'C D B B';
  const R = riff('E2:2 e2:1 e2:1 G2:2 e2:1 e2:1 A2:2 e2:1 e2:1 B2:1 A2:1 G2:2 | E2:2 e2:1 e2:1 G2:2 e2:1 e2:1 D3:3 C3:3 B2:2 | E2:2 e2:1 e2:1 G2:2 e2:1 e2:1 A2:2 e2:1 e2:1 B2:1 A2:1 G2:2 | C3:4 D3:4 D3:2 d3:1 d3:1 B2:2 B2:2');
  const fan = melody('>E4:3 G4:3 B4:2 ^E5:8 | >D5:3 C5:3 G4:2 /E5:8 | >F#5:3 E5:3 D5:2 A4:4 /D5:4 | >D#5:6 F#5:2 ^B5:8');
  const head = '>B4:4 G4:2 E4:2 F#4:2 G4:4 A4:2 | /G4:6 E4:2 C4:4 E4:4 | D4:2 G4:2 B4:2 ^D5:6 C5:2 B4:2 | /A4:8 F#4:4 D4:4 | >B4:4 G4:2 E4:2 B4:2 /D5:4 C5:2 | ^E5:6 D5:2 C5:4 G4:4 | ';
  const T = melody(head + 'A4:3 C5:3 >E5:2 D5:2 C5:2 B4:2 A4:2 | /B4:10 r:2 F#4:2 A4:2'), T2 = melody(head + 'C5:3 E5:3 >A5:2 /G5:4 E5:4 | ^F#5:6 D5:2 A4:4 D5:4');
  const up = melody('A4:2 C5:2 >E5:4 D5:2 C5:2 E5:4 | B4:2 D5:2 >F#5:4 E5:2 D5:2 F#5:4 | C5:2 E5:2 >G5:4 F#5:2 E5:2 G5:4 | D5:2 F#5:2 ^A5:6 r:2 F#5:2 A5:2');
  const anthem = '>B5:6 A5:2 G5:4 D5:4 | >A5:6 G5:2 F#5:4 D5:4 | >G5:6 F#5:2 E5:4 B4:4 | E5:4 /G5:4 ^C6:6 B5:2 | >B5:6 A5:2 G5:4 /B5:4 | >A5:6 B5:2 A5:4 F#5:4 | G5:3 F#5:3 E5:2 G5:4 /C6:4 | ', M = melody(anthem + '^A5:10 F#5:2 A5:4'), M2 = tr(melody(anthem + '^A5:12 F#5:4'), 2);
  const solo = melody('>E5:1 D5:1 B4:1 G4:1 >E5:1 D5:1 B4:1 G4:1 A4:1 B4:1 D5:1 E5:1 ^G5:4 | >G5:1 E5:1 C5:1 E5:1 >G5:1 E5:1 C5:1 E5:1 ^G5:4 E5:2 D5:2 | D5:1 B4:1 G4:1 B4:1 D5:1 G5:1 B5:1 G5:1 /D5:4 B4:4 | >F#5:1 D5:1 A4:1 D5:1 >F#5:1 A5:1 F#5:1 D5:1 ^A5:8 | >B5:2 G5:2 E5:2 >B5:2 A5:2 G5:2 F#5:2 G5:2 | E5:1 F#5:1 G5:1 A5:1 >G5:2 E5:2 /C5:4 E5:4 | >A5:3 G5:3 E5:2 C5:2 E5:2 /A5:4 | D#5:1 F#5:1 A5:1 B5:1 D#5:1 F#5:1 A5:1 B5:1 ^B5:8');
  const hush = melody('B4:4 G4:2 E4:2 F#4:2 G4:4 A4:2 | G4:6 E4:2 B4:8 | D5:4 A4:2 F#4:2 A4:4 D5:4 | E5:4 F#5:4 G#5:4 B5:4'), tag = melody('>G5:6 E5:2 C5:4 /E5:4 | >A5:6 F#5:2 D5:4 /F#5:4 | ^B5:14 r:2');
  const v1 = 'X.xxx.xxX.xxX.X.', v2 = 'X.xxx.xxX.X.X.xx', ring = 'X.....X.X...X.X.', run = 'X.xxX.xxX.xxX.xx', push = 'x.x.x.x.x.x.x.x.';
  SONGS.title = song(160, 60, [
    guitars(0, chug(F, 'X.....X.X.......', 'X.....X.X...X.X.')), guitars(4, R), guitars(8, chug(A, v1, v2), .74), guitars(16, chug(A2, v1, v2), .84), guitars(24, chug(P, push, push, run, run), .8), guitars(28, chug(B, ring, 'X.....X.X...X.xx'), 1.15),
    guitars(36, chug(A, v1, run)), { i: 'pow', n: chug(Q, push), at: 44, v: .45 }, split(48, chug(B2, ring, 'X.....X.X...X.xx'), chug(B2, 'X...X...X...X...', 'X...X...X.X.X...'), 1.35), guitars(56, chug(Z, 'X.....X.X...X.X.', 'X.....X.X...X.X.', 'X..X..X.F.......', '-...............'), 1.15),
    { i: 'bas', n: bassline(F, 28, '0.....0.0.......', '0.....0.0...5.8.') }, { i: 'bas', n: low(R), at: 4 }, { i: 'bas', n: bassline([A, A2].join(' '), 28, EIGHTS, WALK), at: 8 }, { i: 'bas', n: bassline(P, 28, EIGHTS), at: 24 }, { i: 'bas', n: bassline([B, A].join(' '), 28, DRIVE, WALK), at: 28 }, { i: 'bas', n: bassline(Q, 28, '0.....0.0.....58', '0.....0.0.....58', EIGHTS, EIGHTS), at: 44, v: .75 }, { i: 'bas', n: bassline(B2, 28, DRIVE, WALK), at: 48 }, { i: 'bas', n: bassline('C D B', 28, DRIVE, DRIVE, '0..0..0.0.......'), at: 56 },
    { i: 'ld', n: fan }, { i: 'ld', n: harm(fan, F), v: .8, pan: .25 }, { i: 'ld', n: T, at: 8 }, { i: 'ld', n: T2, at: 16, pan: -.15 }, { i: 'ld', n: harm(T2, A2), at: 16, v: .8, pan: .25 }, { i: 'ld', n: up, at: 24, v: .95 }, { i: 'thn', n: bassline(P, 64, ARP), at: 24, pan: .3 },
    { i: 'ld', n: M, at: 28, v: 1.05, pan: -.1 }, { i: 'ld', n: harm(M, B), at: 28, v: .75, pan: .25 }, { i: 'ld', n: solo, at: 36, v: 1.1 }, { i: 'sq', n: hush, at: 44, v: 1.5 }, { i: 'thn', n: bassline(Q, 64, ARP), at: 44, pan: .35, v: .8 }, { i: 'ld', n: M2, at: 48, v: 1.1, pan: -.1 }, { i: 'ld', n: harm(M2, B2), at: 48, v: .8, pan: .25 }, { i: 'ld', n: tag, at: 56, v: 1.1, pan: -.1 }, { i: 'ld', n: harm(tag, Z), at: 56, v: .8, pan: .25 },
    beat(0, 3, DRUM.HALF), beat(3, 4, DRUM.ROLL), beat(4, 7, DRUM.WIDE), beat(7, 8, DRUM.FILL), beat(8, 15, DRUM.TIGHT, { v: .85 }), beat(15, 16, DRUM.FILL), beat(16, 23, DRUM.ROCK, { v: .92 }), beat(23, 24, DRUM.TUMBLE), beat(24, 26, DRUM.CLIMB1, { v: .7 }), beat(26, 27, DRUM.CLIMB2, { v: .85 }), beat(27, 28, DRUM.ROLL),
    beat(28, 35, DRUM.WIDE), beat(35, 36, DRUM.FILL), beat(36, 43, DRUM.ROCK), beat(43, 44, DRUM.TUMBLE), beat(44, 46, DRUM.PULSE, { v: .55 }), beat(46, 47, DRUM.CLIMB2, { v: .75 }), beat(47, 48, DRUM.ROLL), beat(48, 55, DRUM.HUGE), beat(55, 56, DRUM.TUMBLE), beat(56, 58, DRUM.HUGE), beat(58, 59, { k: 'X..X..X.X.......', s: '......X.X.......' }), beat(59, 60, DRUM.FILL),
    crash(0, 1, 2, 4, 8, 16, 20, 28, 30, 32, 34, 36, 40, 44, 48, 50, 52, 54, 56, 57, 58), swell(7, 27, 47)
  ]);
}
{ /* Comic pages and menus: "Recreo". A cocky strut in G: guitars that stab and leave holes for the bass, then the whole band leans in. */
  const a = 'G F C G G F C D', b = 'Em C G D Em A C D', ch = a + ' ' + b;
  const m = tr(melody('>D5:2 r:1 G5:1 ^B5:2 A5:2 /G5:4 D5:4 | >C5:2 r:1 F5:1 A5:2 G5:2 /F5:4 C5:4 | E5:3 G5:1 ^C6:4 B5:2 G5:2 E5:4 | /D5:8 r:4 D5:2 E5:2 | >D5:2 r:1 G5:1 B5:2 A5:2 B5:4 /D6:4 | C6:3 A5:1 F5:4 A5:4 /C6:4 | >E6:3 D6:1 C6:4 G5:4 E5:4 | F#5:4 A5:4 ^D6:6 r:2 | >B5:6 G5:2 E5:4 G5:4 | ^C6:6 G5:2 E5:4 G5:4 | B5:3 D6:3 B5:2 /G5:4 D5:4 | ^A5:8 F#5:4 A5:4 | G5:3 B5:3 ^E6:2 D6:4 B5:4 | ^C#6:6 A5:2 E5:4 A5:4 | G5:4 C6:4 /E6:4 D6:2 C6:2 | >D6:2 r:2 >D6:2 r:2 ^D6:6 r:2'), -12);
  const s1 = 'X..X-.X.-...X.X-', s2 = 'X..X-.X.-.xxX.X-', ring = 'X..X..X...X.X...', G = { k: 'X..x..X...X.....', s: '....X..g.g..X..g', h: 'X.x.o.xxX.x.o.x.' }, BELL = { ...G, h: '..x...xx..x...x.', w: 'X...o...X...o...' };
  SONGS.menu = song(126, 32, [
    guitars(0, chug(a, s1, s2), .8), guitars(8, chug(b, ring, 'X..X..X...X.xxxx'), .8), guitars(16, chug(a, s1, s2), .85), guitars(24, chug(b, ring, 'X..X..X...X.xxxx'), .92),
    { i: 'bas', n: bassline(ch + ' ' + ch, 28, '0..0..0..05...8.', '0..0..0.0.0.5.8.') }, { i: 'ld', n: m, v: .85 }, { i: 'ld', n: m, at: 16, v: .9, pan: -.1 }, { i: 'ld', n: harm(m, ch), at: 16, v: .7, pan: .25 },
    beat(0, 7, G), beat(7, 8, DRUM.FILL), beat(8, 15, G), beat(15, 16, DRUM.TUMBLE), beat(16, 23, BELL), beat(23, 24, DRUM.FILL), beat(24, 31, { ...G, h: '................', o: 'X...o...X...o...' }), beat(31, 32, DRUM.TUMBLE), crash(0, 8, 16, 24, 28), swell(23)
  ]);
}
{ /* Match: "Contragolpe". A minor at full tilt, 56 bars, whole band from the first kick; l = tension layer at which a part joins.
     riff, theme, theme higher, build, anthem, solo in double time, breakdown, anthem a whole step up, and a turn back to the riff. */
  const A = 'Am Am F G Dm Am Bb E', A2 = 'Am Am F G Dm Am F G', P = 'Dm Em F G', B = 'F G Em Am F G Am E', D = 'Dm E Am Am Dm E F E', Q = 'Am Am F D', B2 = 'G A F#m Bm G A Bm F#', Z = 'F G E E';
  const R = riff('A2:3 a2:1 a2:2 a2:1 a2:1 C3:3 D3:3 C3:2 | A2:3 a2:1 a2:2 a2:1 a2:1 G2:3 F2:3 G2:2 | A2:3 a2:1 a2:2 a2:1 a2:1 C3:3 D3:3 C3:2 | F2:3 F2:3 G2:3 G2:3 E2:2 E2:2');
  const head = '>E4:3 A4:3 G4:2 E4:2 C4:2 /D4:4 | ^E4:6 r:2 C4:2 D4:2 E4:2 G4:2 | >A4:3 C5:3 B4:2 /A4:4 F4:4 | >G4:3 B4:3 A4:2 G4:2 /D4:6 | F4:3 A4:3 ^D5:4 C5:2 A4:4 | ^E5:6 C5:2 A4:4 E4:4 | ';
  const T = melody(head + '>D5:3 Bb4:3 F4:2 Bb4:4 /D5:4 | E5:3 D5:1 B4:4 G#4:4 B4:4'), T2 = melody(head + '>C5:3 A4:3 F4:2 A4:4 /C5:4 | D5:3 B4:3 G4:2 D5:4 ^G5:4');
  const up = melody('>A4:3 D5:3 F5:2 E5:4 D5:4 | >B4:3 E5:3 G5:2 E5:4 B4:4 | >C5:3 F5:3 A5:2 G5:4 F5:4 | >D5:3 G5:3 B5:2 ^A5:4 G5:4');
  const anthem = '>A5:6 G5:2 F5:4 C5:4 | >B5:6 A5:2 G5:4 D5:4 | B5:3 G5:3 E5:2 /G5:4 B5:4 | ^C6:8 B5:4 A5:4 | >A5:6 G5:2 F5:4 /A5:4 | >B5:6 C6:2 B5:4 G5:4 | A5:3 G5:3 A5:2 ^C6:8 | ', M = melody(anthem + '>B5:6 G#5:2 E5:4 G#5:4'), M2 = tr(M, 2);
  const solo = melody('>D5:1 F5:1 A5:1 D6:1 r:2 A5:2 /F5:4 D5:4 | >E5:1 G#5:1 B5:1 E6:1 r:2 B5:2 /G#5:4 E5:4 | >A4:1 C5:1 E5:1 A5:1 r:2 E5:2 /C5:4 A4:4 | G4:2 A4:2 C5:2 D5:2 ^E5:8 | >F5:3 E5:3 D5:2 A4:4 /D5:4 | >E5:3 D5:3 B4:2 G#4:4 B4:4 | C5:1 F5:1 A5:1 F5:1 C5:1 F5:1 A5:1 F5:1 ^C6:4 A5:4 | >B5:1 G#5:1 E5:1 B4:1 >B5:1 G#5:1 E5:1 B4:1 E5:2 E5:2 ^E5:4');
  const lick = melody('A4:2 C5:2 D5:2 ^E5:6 D5:2 C5:2 | /A4:8 r:4 G4:2 A4:2 | C5:1 D5:1 E5:1 G5:1 ^A5:6 G5:2 E5:4 | F5:3 F5:3 G5:3 G5:3 E5:4');
  const hush = melody('E4:3 A4:3 G4:2 E4:2 C4:2 D4:4 | E4:12 r:4 | F4:3 A4:3 C5:2 F5:8 | F#5:4 A5:4 D5:4 F#5:4'), tag = melody('>C5:3 F5:3 A5:2 ^C6:8 | >B5:3 G5:3 D5:2 /G5:8 | >E5:3 G#5:3 B5:2 ^E6:8');
  const v1 = 'X.xxx.xxx.xxX.X.', v2 = 'X.xxx.xxX.X.X.xx', ring = 'X.....X.X...X.X.', gal = 'X.xxX.xxX.xxX.xx';
  SONGS.match = song(172, 56, [
    guitars(0, R), guitars(4, chug(A, v1, v2), .82), guitars(12, chug(A2, v1, v2), .88), guitars(20, chug(P, 'X..X..X.x.x.x.x.', 'X..X..X.xxxxxxxx'), .9), guitars(24, chug(B, ring, 'X.....X.X...X.xx'), 1.15), guitars(32, chug(D, 'X.xxxxxxX.xxxxxx', 'X.xxxxxxX.xxX.X.')), { i: 'pow', n: chug(Q, 'x.x.x.x.x.x.x.x.'), at: 40, v: .5 },
    split(44, chug(B2, ring, gal), chug(B2, 'X...X...X...X...', 'X...X...X.X.X...'), 1.35), guitars(52, chug(Z, 'X..X..X.X...X.X.', 'X..X..X.X...X.X.', 'X..X..X.F.......', '-...............'), 1.15),
    { i: 'bas', n: low(R) }, { i: 'bas', n: bassline([A, A2].join(' '), 28, EIGHTS, WALK), at: 4 }, { i: 'bas', n: bassline(P, 28, '0..0..0.0.0.0.0.'), at: 20 }, { i: 'bas', n: bassline([B, D].join(' '), 28, DRIVE, WALK), at: 24 }, { i: 'bas', n: bassline(Q, 28, '0..0..0.0...5.8.', '0..0..0.0...5.8.', EIGHTS, EIGHTS), at: 40, v: .75 }, { i: 'bas', n: bassline(B2, 28, DRIVE, WALK), at: 44 }, { i: 'bas', n: bassline('F G E', 28, '0..0..0.0...0.0.', '0..0..0.0...0.0.', '0..0..0.0.......'), at: 52 },
    { i: 'ld', n: T, at: 4 }, { i: 'ld', n: T2, at: 12 }, { i: 'ld', n: up, at: 20 }, { i: 'ld', n: M, at: 24, v: 1.05, pan: -.1 }, { i: 'ld', n: solo, at: 32, v: 1.1 }, { i: 'sq', n: hush, at: 40, v: 1.5 }, { i: 'ld', n: M2, at: 44, v: 1.1, pan: -.1 }, { i: 'ld', n: tag, at: 52, v: 1.1, pan: -.1 },
    beat(0, 3, DRUM.WIDE), beat(3, 4, DRUM.STOP), beat(4, 11, DRUM.ROCK, { v: .9 }), beat(11, 12, DRUM.FILL), beat(12, 19, DRUM.ROCK, { v: .94 }), beat(19, 20, DRUM.TUMBLE), beat(20, 22, { ...DRUM.CLIMB1, k: 'X..X..X.X...X...' }), beat(22, 23, DRUM.CLIMB2, { v: .9 }), beat(23, 24, DRUM.ROLL), beat(24, 31, DRUM.WIDE), beat(31, 32, DRUM.FILL),
    beat(32, 39, DRUM.RUSH), beat(39, 40, DRUM.TUMBLE), beat(40, 42, DRUM.PULSE, { v: .6 }), beat(42, 43, DRUM.CLIMB2, { v: .8 }), beat(43, 44, DRUM.ROLL), beat(44, 51, DRUM.HUGE), beat(51, 52, DRUM.FILL), beat(52, 54, { ...DRUM.WIDE, k: 'X..X..X.X...X.X.' }), beat(54, 55, { k: 'X..X..X.X.......', s: '......X.X.......' }), beat(55, 56, DRUM.TUMBLE),
    crash(0, 4, 8, 12, 16, 20, 24, 26, 28, 30, 32, 36, 40, 44, 46, 48, 50, 52, 53, 54), swell(23, 43),
    { i: 'ld', n: lick, l: 2, pan: .2, v: .9 }, { i: 'ld', n: harm(T, A), at: 4, l: 2, pan: .25, v: .75 }, { i: 'ld', n: harm(T2, A2), at: 12, l: 2, pan: .25, v: .75 }, { i: 'thn', n: bassline(P, 64, ARP), at: 20, l: 2, pan: .3 }, { i: 'ld', n: harm(M, B), at: 24, l: 2, pan: .25, v: .75 }, { i: 'ld', n: harm(solo, D), at: 32, l: 2, pan: .25, v: .7 }, { i: 'thn', n: bassline(Q, 64, ARP), at: 40, l: 2, pan: .35, v: .8 }, { i: 'ld', n: harm(M2, B2), at: 44, l: 2, pan: .25, v: .8 }, { i: 'ld', n: harm(tag, Z), at: 52, l: 2, pan: .25, v: .8 },
    beat(4, 11, { k: '..x.x.......x...' }, { l: 3 }), beat(12, 19, { k: '..x.x.......x...' }, { l: 3 }), beat(24, 31, { k: '...xo..x...xo..x' }, { l: 3 }), beat(32, 39, { k: '..x...x...x...x.' }, { l: 3 })
  ]);
}
const JING = { // short one-shot phrases: [instrument, notes, volume, side]; three steps to a beat
  goal: { bpm: 186, tr: [['ld', '>E4:1 G4 A4 >B4:3 G4:1 B4 D5 >E5:3 D5:1 E5 F#5 ^G5:12', 1.1, -.1], ['ld', 'B3:1 D4 E4 G4:3 D4:1 G4 B4 C5:3 A4:1 C5 D5 ^B4:12', .85, .25], ['bas', 'E2:3 G2 G2 C2 D2 G2:12', 1, 0], ['pow', 'E2:3 G2 G2 C3 D3 G2:12', 1, 0]], d: 'k.sk.sk.sk.sTmffkyk..s' },
  miss: { bpm: 132, tr: [['ld', '>G4:2 F#4:1 F4:2 E4:1 /D#4:9', .85, 0], ['pow', 'E2:3 D#2 D2 C#2:1 r:2 C2:6', .8, 0], ['bas', 'E2:3 D#2 D2 C#2:1 r:2 C2:6', 1, 0]], d: 'k..s..k..s..k' },
  save: { bpm: 180, tr: [['ld', '>D4:1 G4 B4 >D5:3 C5:1 D5 E5 ^D5:9', 1.1, -.1], ['ld', 'B3:1 D4 G4 B4:3 G4:1 B4 C5 ^B4:9', .85, .25], ['bas', 'G2:3 G2 C2 G2:9', 1, 0], ['pow', 'G2:3 G2 C3 G2:9', 1, 0]], d: 'k.sk.sTmffy' },
  win: { bpm: 164, tr: [['ld', '>G4:2 D4:1 G4:2 A4:1 >B4:3 ^D5:3 C5:2 B4:1 C5:2 D5:1 ^E5:6 F#5:2 E5:1 D5:2 F#5:1 >G5:3 A5:3 ^B5:12', 1.1, -.1], ['ld', 'D4:2 B3:1 D4:2 F#4:1 G4:3 B4:3 G4:2 G4:1 G4:2 B4:1 ^C5:6 D5:2 C5:1 A4:2 D5:1 E5:3 F#5:3 ^G5:12', .85, .25], ['bas', 'G2:3 G2 G2 G2 C2 C2 C2 C2 D2 D2 E2 F2 G2:12', 1, 0], ['pow', 'G2:3 G2 G2 G2 C3 C3 C3 C3 D3 D3 E3 F3 G2:12', 1, 0]], d: 'k.sk.sk.sk.sk.sk.sk.sksTk.sk.ssTTmmffy..k.ky' },
  lose: { bpm: 112, tr: [['ld', 'B4:3 A4 G4 F#4 /E4:6 D4:3 C4 ^B3:12', .9, 0], ['pow', 'E2:12 C3:6 A2:3 B2 E2:12', .8, 0], ['bas', 'E2:6 B2 C2 D2 E2:12', .9, 0]], d: 'k.....s.....k.....s..k..y' }
};

/* ---------- sequencer ---------- */
Snd.play = function (name, o = {}) {
  if (!Snd.ctx) { Snd.want = [name, o]; return; }
  if (Snd.name === name && Snd.key === JSON.stringify(o) && Snd.song) return;
  Snd.name = name; Snd.key = JSON.stringify(o); Snd.song = SONGS[name]; Snd.opt = o; Snd.pos = 0; Snd.t0 = Snd.ctx.currentTime + .08; Snd.unmuffle();
  Snd.music.gain.cancelScheduledValues(0); Snd.music.gain.setValueAtTime(Snd.vol, Snd.ctx.currentTime);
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
    if (e.drum) Snd.hit(e.drum, Math.max(t, now), e.v); else Snd.note(e.i, e.m + (o.tr || 0), Math.max(t, now), e.d * st, e.v, e.o);
  }
};
Snd.jingle = function (n) {
  if (!Snd.ctx) return; const j = JING[n], st = 60 / j.bpm / 3 * 1.0, t = Snd.ctx.currentTime + .05; Snd.unmuffle();
  for (const [i, str, v, pan] of j.tr) for (const [a, m, d, w, , from] of melody(str)) Snd.note(i, m, t + a * st, d * st, v * w * .62, { pan, from, bus: Snd.sfx });
  [...j.d].forEach((c, i) => { if (c !== '.') Snd.hit(c, t + i * st, .62, 1, Snd.sfx); });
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
