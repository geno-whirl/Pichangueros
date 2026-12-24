'use strict';
/* rules.js: how a penalty plays. No drawing here, so the numbers can be tested on their own.
   x and h are pixels at the goal line: posts at -88 and 88, crossbar at 56. */

const RUN_UP = .95;      // seconds from pressing kick to the foot reaching the ball
const BEAT = .5;         // the computer keeper rocks: centre, left, centre, right, half a second each
const SWEET = .085;      // press again this close to contact for a power shot
const DIVE_TIME = .36;   // seconds until a dive is at full stretch

/* aim: dir -1/0/1 and up -1/0/1 are what the pad is holding when the foot meets the ball.
   tap: 'power', 'scuff' (second press at the wrong moment) or ''. fx: curved, sets off down the middle and bends to its side late. */
function makeShot(aim, tap, fx, skill = 1) {
  const wild = (tap === 'power' ? 7 : tap === 'scuff' ? 12 : 4.5) * (1.7 - skill * .7), up = aim.up || 0, dir = aim.dir || 0;
  const x = dir * 65 + gauss() * wild * (dir ? 1 : 2), h = [5, 23, 41][up + 1] + gauss() * wild * (up < 0 ? .3 : .6);
  const T = (tap === 'power' ? .4 : tap === 'scuff' ? .95 : .58) + (fx && dir ? .1 : 0);
  return { x, h: Math.max(2, h), T, dir, power: tap === 'power', fx: fx && dir ? 1 : 0, arc: up > 0 ? 6 : up < 0 ? 0 : 5 };
}
const newBall = () => ({ x: 0, u: 0, h: 0, t: 0, spin: 0, turn: 0, mode: 'spot', trail: [], vx: 0, vh: 0, vu: 0 });
function flyBall(b, dt) {
  const s = b.shot; b.t += dt; b.turn += dt * (b.mode === 'fly' ? 16 : 6); b.spin = Math.floor(b.turn);
  if (b.mode === 'fly') {
    b.trail.push({ x: b.x, u: b.u, h: b.h }); if (b.trail.length > 7) b.trail.shift();
    const u = b.u = b.t / s.T; b.x = s.x * (s.fx ? u ** 2.3 : u); b.h = s.h * u + s.arc * 4 * u * (1 - u);
  } else if (b.mode === 'loose') { // after the post, the net or a glove
    b.trail.shift(); b.x += b.vx * dt; b.u += b.vu * dt; b.vh -= 190 * dt; b.h += b.vh * dt;
    if (b.h < 0) { b.h = 0; b.vh = b.vh < -26 ? -b.vh * .45 : 0; b.vx *= .7; b.vu *= .6; }
    if (b.max && b.u > b.max) { b.u = b.max; b.vu = 0; b.vx *= .8; }
    if (b.side && Math.abs(b.x) > b.side) { b.x = Math.sign(b.x) * Math.max(b.side, Math.abs(b.x) - 60 * dt); b.vx = 0; }   // the side netting
  }
}
/* What happens at the goal line: 'goal', 'post', 'over' or 'wide'. */
function judge(b) {
  const ax = Math.abs(b.x), top = GOAL.h;
  if (ax < GOAL.hw - 2 && b.h < top - 6) return 'goal';
  if (ax < GOAL.hw + 5 && b.h < top + 4) return 'post';
  return b.h >= top + 4 && ax < GOAL.hw + 5 ? 'over' : 'wide';
}

/* ---------- goalkeeper ---------- lean: where the weight is, -1 left, 0 middle, 1 right */
const newKeeper = L => ({ L, x: 0, y: 0, st: 'ready', pose: 'ready', dir: 1, t: 0, x0: 0, walk: 0, stretch: 1, beat: 0, lean: 0, late: 0 });
const ROCK = [0, -1, 0, 1];
function rock(K, dt) { // the computer keeper's sway. Same rhythm every time: that is the pattern to learn
  if (K.st !== 'ready') return; K.beat += dt / BEAT; K.lean = ROCK[Math.floor(K.beat) & 3];
  K.x += (K.lean * 7 - K.x) * Math.min(1, dt * 16); K.pose = K.lean ? 'step' : 'ready';
}
/* Three heights to each side, like the pad: up, level, down. Straight ahead: jump, or crouch with down. */
function dive(K, dir, up) {
  if (K.st !== 'ready') return; const against = K.lean * dir < 0;       // pushing off the wrong foot costs time and reach
  Object.assign(K, { st: 'dive', t: 0, x0: K.x, dir: dir || K.dir, kind: dir ? (up > 0 ? 'high' : up < 0 ? 'low' : 'mid') : up < 0 ? 'block' : 'jump', late: against ? .09 : 0 }); if (against) K.stretch *= .84;
}
const SIDE = /high|mid|low/;
function moveKeeper(K, dt, dir) { // dir: side step along the line, before diving
  K.t += dt;
  if (K.st === 'ready') { K.x = clamp(K.x + dir * 66 * dt, -40, 40); K.walk = dir ? K.walk + dt * 9 : 0; K.pose = dir && Math.floor(K.walk) & 1 ? 'step' : 'ready'; return; }
  if (K.st !== 'dive') return;
  const p = Math.max(0, K.t - K.late) / DIVE_TIME;
  if (SIDE.test(K.kind)) {
    const top = { high: 19, mid: 17, low: 2 }[K.kind]; K.x = K.x0 + K.dir * 47 * K.stretch * (p < .2 ? p * .8 : lerp(.16, 1, easeOut((p - .2) / .8)));
    K.pose = p < .26 ? 'launch' : K.kind === 'high' ? 'high' : 'flat'; K.y = top * Math.sin(clamp(p, 0, 1.7) / 1.7 * PI); if (p > 1.7) { K.pose = 'flat'; K.y = 0; if (p > 2.6) K.st = 'down'; }
  } else if (K.kind === 'jump') { K.pose = 'jump'; K.y = 18 * Math.sin(clamp(p / 1.4, 0, 1) * PI); if (p > 1.4) { K.pose = 'ready'; K.st = 'ready'; K.y = 0; } }
  else { K.pose = 'block'; if (p > 1.6) { K.st = 'ready'; K.pose = 'ready'; } }
}
function touches(K, b) { // is any part of the keeper on the ball right now?
  if (b.u < .9 || b.u > 1.05) return false;
  const side = /flat|high|launch/.test(K.pose), f = side ? K.dir : 1;
  return BODY[K.pose].hit.some(([dx, h, r]) => (K.x + dx * f - b.x) ** 2 + (K.y + h - b.h - 3) ** 2 < (r + 3) ** 2);
}

/* ---------- the computer's decisions ---------- level 0..1 */
/* When it cannot read the shot, the keeper goes with their weight, or with this team's habits. shots: sides already used. */
function guessSide(shots, lean, level) {
  if (shots.slice(-3).filter(s => !s).length > 1 && Math.random() < .55 + level * .3) return 0;   // always down the middle? then stay there
  if (lean && Math.random() < .8 - level * .25) return lean;
  const r = Math.random() + shots.slice(-3).reduce((a, s) => a + s, 0) * .09; return r > .57 ? 1 : r < .43 ? -1 : 0;
}
/* Called when the foot meets the ball. A curve keeps readers waiting: it looks like it is coming straight at them.
   curves: how many of this side's last three kicks bent. Leave it on all the time and they stop falling for it. */
function planKeeper(level, shots, lean, shot, curves = 0) {
  const slow = shot.T > .9, reads = slow ? Math.random() < .3 + level * .35 : Math.random() < .16 + level * .36;
  if (!reads) return { wait: rnd(.02, .13), dir: guessSide(shots, lean, level), up: pick([1, 0, 0, 0, -1]) };
  const fooled = shot.fx && Math.random() < .85 - level * .3 - curves * .2, near = Math.abs(shot.x) < 15;
  return { wait: Math.max(.2 - level * .07, shot.T - .44) + (fooled ? .24 : 0), dir: near ? 0 : Math.sign(shot.x), up: shot.h > 32 ? 1 : shot.h < 13 ? -1 : 0, still: near && shot.h < 30 };
}
/* The computer's own penalties. keeperX: where the human keeper is standing. */
function planKick(level, keeperX) {
  const open = Math.abs(keeperX) > 9 && Math.random() < .35 + level * .5, dir = open ? -Math.sign(keeperX) : pick([-1, -1, -1, 0, 1, 1, 1]);
  const tap = Math.random() < .06 + level * .38 ? 'power' : '';
  return { dir, up: pick([-1, 0, 0, 1]), tap, fx: !tap && Math.random() < level * .35, skill: .35 + level * .65 };
}
