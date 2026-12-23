import { mixC, mulberry, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, type Host, type Job, type Script, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { fillPts, post, rope, spray, wobble } from '../kit';
import { GOLD, INK, bell, eyes, orb, poly, quaver } from './art';
import { cry } from './din';
import { nearFirst } from './organ';

// ── 6. The waltz ─────────────────────────────────────────────────────

const FLOOR: Pt = { x: 640, y: 288 }, BEAM = 62, BARS = [17, 19, 21];
const HUE = [0xffd878, 0x8ac8ff];
/** Where a light is. Figure one goes round, figure two crosses over, figure three gathers everybody in and lets them go again. */
function beamAt(v: View, i: number): Pt {
  const f = Math.min(2, v.v[0]), a = v.v[1] * Math.PI * 2 + i * Math.PI;
  if (f === 0) return { x: FLOOR.x + Math.cos(a) * 205, y: FLOOR.y + Math.sin(a) * 100 };
  if (f === 1) return { x: FLOOR.x + Math.sin(a + 0.9) * 285, y: FLOOR.y + Math.sin((a + 0.9) * 2) * 96 };
  const b = a * 1.5, q = 1 - gather(v); return { x: FLOOR.x + Math.cos(b) * 240 * q, y: FLOOR.y + Math.sin(b) * 100 * q };
}
/** Figure three: 0 two lights, 1 one light, and everybody in it. */
const gather = (v: View): number => { if (v.v[0] !== 2) return 0; const k = v.v[1]; return k < 0.26 ? 0 : k < 0.36 ? (k - 0.26) / 0.1 : k < 0.66 ? 1 : k < 0.76 ? 1 - (k - 0.66) / 0.1 : 0; };
/** How many each light wants. */
function asks(v: View, up: number): [number, number] { return gather(v) > 0.6 ? [up, 0] : up >= 4 ? [2, 2] : up === 3 ? [2, 1] : up === 2 ? [1, 1] : [1, 0]; }
const COUPLES = 5;
/** The guests. They have been dancing since the night the Maestro fell. */
const coupleAt = (v: View, i: number): Pt => { const a = v.clock / 2600 + (i / COUPLES) * Math.PI * 2; return { x: FLOOR.x + Math.cos(a) * (398 + Math.sin(a * 3) * 16), y: FLOOR.y + 6 + Math.sin(a) * 170 }; };
const bumped = new Map<number, number>();
/** v: 0 which figure, 1 how far through it, 2 out of step (s), 3 are both lights kept, 4 how many times it has fallen apart. */
export const waltz: Script = {
  name: 'the waltz, two and two',
  begin: (h) => { h.v.push(0, 0, 0, 0, 0); bumped.clear(); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, up = h.people.length, [a, b] = asks(h, up), A = beamAt(h, 0), B = beamAt(h, 1), na = h.count(A.x, A.y, BEAM), nb = h.count(B.x, B.y, BEAM), ok = up > 0 && na >= a && nb >= b;
    v[3] = ok ? 1 : 0;
    if (ok) { v[1] += h.dt / BARS[v[0]]; v[2] = Math.max(0, v[2] - h.dt * 2); } else {
      // The lights go on a little way without you, and then they stop and wait. The dead do not.
      v[2] += h.dt; v[1] += (v[2] < 1.2 ? h.dt * 0.35 : 0) / BARS[v[0]];
      if (v[2] > 5) { v[2] = 0; v[1] = Math.max(0, v[1] - 0.12); v[4]++; h.sfx('piano-crash', 0.7); cry(h, FLOOR.x, FLOOR.y, 2, 0.16); h.fx('stumble', FLOOR.x, FLOOR.y); h.summon(null); if (v[4] < 4) h.say(['The band has lost its place. So have you. Into the lights!', 'Two in each light! It is not a hard sum!', 'He is counting you in again. He sounds tired.'][(v[4] - 1) % 3]); }
    }
    cry(h, (A.x + B.x) / 2, (A.y + B.y) / 2, 0.5); // It is only music. But it is music.
    for (let i = 0; i < COUPLES; i++) { const c = coupleAt(h, i); for (const p of h.people) { if (dist(p, c) > 38 || (bumped.get(p.id) ?? -9) > h.age - 1.1) continue; bumped.set(p.id, h.age); const d = dist(p, FLOOR) || 1, s = d < 398 * 0.8 ? -1 : 1; h.hurt(p.id, 13); h.shove(p.id, ((p.x - FLOOR.x) / d) * 380 * s, ((p.y - FLOOR.y) / d) * 380 * s); h.sfx('boing', 0.4); cry(h, c.x, c.y, 1.3, 0.03); } }
    h.progress((v[0] + clamp01(v[1])) / 3);
    if (v[1] < 1) return;
    v[0]++; v[1] = 0; h.tally(v[0], 3); h.shards(1); h.sfx('holy-chord', 0.6);
    if (v[0] >= 3) { h.sfx('victory', 0.5); h.done(); return; }
    h.say(['Second figure. The lights cross over. Do not follow the wrong one.', 'Last figure! They come together in the middle. Everybody in the one light, then out again.'][v[0] - 1], 'The bandmaster'); h.summon(v[0] === 1 ? isleHusk('sound', 'soprano') : isleHusk('sound', 'shusher')); if (h.party > 1) h.summon(null);
  },
  jobs: (h, p) => {
    const [a, b] = asks(h, h.people.length), A = beamAt(h, 0), B = beamAt(h, 1), spot = (l: number, n: number): Job => { const q = l ? B : A; return { key: `l${l}${n}`, x: q.x + (n % 2 ? 20 : -20), y: q.y + (n > 1 ? 18 : -4), near: 12 }; };
    // Stay with whoever you came with. The players pick a light, and the rest make up the numbers.
    if (!p.bot) { const inB = b > 0 && dist(p, B) < BEAM && h.people.filter((o) => dist(o, A) < BEAM).length >= a; return [spot(inB ? 1 : 0, 0)]; }
    const folk = h.people.filter((o) => !o.bot), fb = b ? folk.filter((o) => dist(o, B) < dist(o, A)).length : 0, fa = folk.length - fb, out: Job[] = [];
    for (let n = fb; n < b; n++) out.push(spot(1, n)); for (let n = fa; n < a; n++) out.push(spot(0, n));
    return out;
  },
  crew: 3,
  anchor: (h) => ({ ...beamAt(h, 0), r: 80 }),
  danger: () => false,
  goal: (v) => { const up = v.everyone().length, [a, b] = asks(v, up); return gather(v) > 0.6 ? (up > 1 ? 'Everybody into the one light!' : null) : v.v[3] ? null : b ? (a === b ? (a > 1 ? 'Two in the gold, two in the blue' : 'One in the gold, one in the blue') : 'Two in the gold, one in the blue') : 'Stay in the gold light'; },
  paint: ({ g, hi, air, v, t }) => {
    // A ballroom floor, chalked for the occasion.
    g.lineStyle(3, 0xf4e8d0, 0.3); g.strokeEllipse(FLOOR.x, FLOOR.y + 14, 890, 400); g.lineStyle(8, 0xf4e8d0, 0.12); g.strokeEllipse(FLOOR.x, FLOOR.y + 14, 864, 384); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, x = FLOOR.x + Math.cos(a) * 34, y = FLOOR.y + Math.sin(a) * 24; poly(g, [[FLOOR.x, FLOOR.y], [x + Math.cos(a + 1.57) * 8, y + Math.sin(a + 1.57) * 6], [FLOOR.x + Math.cos(a) * 66, FLOOR.y + Math.sin(a) * 46], [x - Math.cos(a + 1.57) * 8, y - Math.sin(a + 1.57) * 6]], i % 2 ? 0xf4e8d0 : GOLD, 0.24); }
    // Where the lights are going.
    const f = Math.min(2, v.v[0]), folk = v.everyone(), [a, b] = asks(v, folk.length), one = gather(v) > 0.6;
    for (let i = 0; i < 2; i++) {
      if (i && !b && !one) continue;
      if (i && one) continue;
      const q = beamAt(v, i), c = HUE[i], want = i ? b : a, n = folk.filter((p) => dist(p, q) < BEAM).length, ok = n >= want, w = one ? BEAM * 1.25 : BEAM;
      for (let d = 1; d < 9; d++) { const v2 = { ...v, v: [f, Math.min(1, v.v[1] + d * 0.018), 0, 0, 0] } as View, u = beamAt(v2, i); g.fillStyle(c, 0.5 - d * 0.05); g.fillCircle(u.x, u.y, 5 - d * 0.35); }
      g.fillStyle(c, ok ? 0.34 : 0.2); g.fillEllipse(q.x, q.y + 8, w * 2.1, w * 1.55); g.fillStyle(0xffffff, 0.16); g.fillEllipse(q.x, q.y + 8, w * 1.4, w); g.lineStyle(4, ok ? 0x8affb0 : c, ok ? 0.95 : 0.6 + 0.4 * Math.sin(t * 9)); g.strokeEllipse(q.x, q.y + 8, w * 2.1, w * 1.55);
      const sx = i ? 1010 : 270; air.fillStyle(c, 0.09); air.fillTriangle(sx, -20, q.x - w, q.y + 8, q.x + w, q.y + 8); air.fillStyle(c, 0.07); air.fillTriangle(sx, -20, q.x - w * 0.6, q.y + 8, q.x + w * 0.6, q.y + 8);
      // Two pairs of shoes to stand in, and how many are standing in them.
      for (let k = 0; k < want; k++) { const x = q.x + (k - (want - 1) / 2) * 24, y = q.y - w * 0.95 - 12; air.fillStyle(INK, 1); air.fillCircle(x, y, 9.5); air.fillStyle(k < n ? 0x8affb0 : 0x5a4a50, 1); air.fillCircle(x, y, 7); air.fillStyle(INK, 1); air.fillCircle(x - 2.4, y - 1, 1.4); air.fillCircle(x + 2.4, y - 1, 1.4); }
    }
    for (let i = 0; i < COUPLES; i++) dancers(g, hi, coupleAt(v, i), t * 2.1 + i * 1.7, i, t);
    // Three to a bar.
    const bar = (t * 1.5) % 3; for (let i = 0; i < 3; i++) { const on = Math.floor(bar) === i, x = 600 + (i - 1) * 40, y = 585; air.fillStyle(INK, 0.85); air.fillCircle(x, y, i ? 13 : 17); air.fillStyle(on ? (i ? 0xf4e8d0 : GOLD) : 0x5a4448, 1); air.fillCircle(x, y, (i ? 9 : 13) * (on ? 1 : 0.8)); }
    if (v.v[2] > 0.5) { air.fillStyle(INK, 0.8); air.fillRoundedRect(520, 548, 160, 10, 5); air.fillStyle(0xff6a4a, 1); air.fillRoundedRect(522, 550, 156 * clamp01(v.v[2] / 5), 6, 3); }
  },
  onFx: (_k, [x, y]) => ({ ms: 900, paint: ({ hi }, k) => { for (let i = 0; i < 12; i++) { const a = i * 0.52; quaver(hi, x + Math.cos(a) * 240 * k, y + Math.sin(a) * 140 * k + k * k * 60, 1.5, i % 2 ? 0xff7a6a : 0xf4e8d0, 1 - k); } } }),
};
/** Two of the guests, turning. Good masks. Nothing much behind them. */
function dancers(g: G, hi: G, c: Pt, a: number, i: number, t: number): void {
  const cs = [0xa83a5a, 0x3a5a9a, 0x5a8a5a, 0x8a4a9a, 0xc87a2a], dress = cs[i % 5], order = Math.sin(a) > 0 ? [1, -1] : [-1, 1], hold = { x: c.x, y: c.y - 4 };
  g.fillStyle(0x0a0608, 0.35); g.fillEllipse(c.x, c.y + 20, 84, 24);
  for (const s of order) {
    const x = c.x + Math.cos(a) * 17 * s, y = c.y + Math.sin(a) * 9 * s;
    if (s > 0) { const w = Math.sin(t * 6 + i) * 4; poly(g, [[x - 13, y], [x + 13, y], [x + 31 + w, y + 22], [x, y + 28], [x - 31 + w, y + 22]], INK); poly(g, [[x - 11, y + 2], [x + 11, y + 2], [x + 26 + w, y + 20], [x, y + 25], [x - 26 + w, y + 20]], dress); for (let n = -2; n <= 2; n++) { g.fillStyle(mixC(dress, 0xffffff, 0.45), 1); g.fillCircle(x + n * 11 + w, y + 21 + (n % 2 ? 0 : 2), 3.4); } }
    orb(g, x, y - 5, 15, s > 0 ? 0xb8a0b0 : 0x3a3044, t * 8 + i + s, [hold, { x: x + s * 13, y: y - 3 }], s > 0 ? dress : 0x1a1420);
    const m = s > 0 ? 0xfff4e4 : GOLD, layer = s === order[1] ? hi : g; layer.fillStyle(INK, 1); layer.fillEllipse(x, y - 8, 30, 19); layer.fillStyle(m, 1); layer.fillEllipse(x, y - 8, 26, 15); for (const q of [-1, 1]) { layer.fillStyle(INK, 1); layer.fillEllipse(x + q * 6, y - 8, 7.5, 5.5); layer.fillStyle(0xd8606a, 0.7); layer.fillCircle(x + q * 9, y - 3.5, 2.4); } for (let n = -1; n <= 1; n++) { layer.lineStyle(4, INK, 1); layer.lineBetween(x + n * 4, y - 16, x + n * 9, y - 29); layer.lineStyle(2.4, s > 0 ? dress : 0xe8dcc8, 1); layer.lineBetween(x + n * 4, y - 16, x + n * 9, y - 29); }
  }
}

// ── 7. The prompt-book ───────────────────────────────────────────────

/** The stage: how far each way it goes. */
export const BOARDS = { x: 84, y: 178, w: 1032, h: 440 };
const POSTS: Pt[] = [{ x: 156, y: 268 }, { x: 1044, y: 268 }, { x: 156, y: 540 }, { x: 1044, y: 540 }], TRAP = { x: 600, y: 400, r: 96 };
const CUE = [{ n: 'THUNDER', c: 0x8ab4ff, say: 'Shake the thunder sheet' }, { n: 'CURTAIN', c: 0xf05a5a, say: 'Drop the curtain' }, { n: 'TRAPDOOR', c: 0xb88af0, say: 'Pull the trapdoor lever' }, { n: 'SWAN', c: 0xf4f0ff, say: 'Let the swan go' }];
const cuesFor = (h: { party: number }): number => (h.party === 1 ? 9 : 14), slackFor = (h: { party: number }): number => (h.party === 1 ? 0.95 : 0.7);
const LINE = 400, PACE = 92;
/** v: 0 cues played, then three coming: 1,2 / 3,4 / 5,6 (which, how long), 7 missed (s), 8 thunder (s), 9 curtain (s), 10 trapdoor (s), 11 swan (s), 12 how close counts. */
export const prompt: Script = {
  name: 'thunder, curtain, trapdoor, on the cue',
  begin: (h) => { const v = h.v; v.push(0, 0, 5.5, 2, 9.4, 1, 13.2, 0, 0, 0, 0, 0, slackFor(h)); h.tally(0, cuesFor(h)); },
  tick: (h) => {
    const v = h.v, w = v[12];
    for (const i of [7, 8, 9, 10, 11]) v[i] = Math.max(0, v[i] - h.dt);
    for (const i of [2, 4, 6]) v[i] -= h.dt;
    if (v[2] < -w) { // Missed it. They paid for these seats.
      v[7] = 1.6; h.sfx('fear-giggle', 0.6); h.sfx('slime-splat', 0.6); cry(h, 600, 560, 1.8, 0.12); h.fx('boo', 600, 480); h.summon(null); h.say(['MISSED IT. Something soft has come out of the dark.', 'That was the cue! The one before that was the cue as well!', 'The audience has opinions. It is all it has left.'][Math.floor(h.rnd() * 3)]); shift(h);
    }
    if (v[10] > 0) { h.smite(TRAP.x, TRAP.y, TRAP.r - 14, 900); for (const p of h.people) if (Math.hypot(p.x - TRAP.x, (p.y - TRAP.y) * 1.35) < TRAP.r - 8 && v[10] > 0.4) { h.hurt(p.id, 9); const d = dist(p, TRAP) || 1; h.shove(p.id, ((p.x - TRAP.x) / d) * 620 + 30, ((p.y - TRAP.y) / d) * 620); } }
    if (v[11] > 0) { const x = swanX(v[11]); h.smite(x, 330, 74, 420 * h.dt); }
    h.progress(v[0] / cuesFor(h));
    if (v[0] >= cuesFor(h)) h.done();
  },
  focus: (v, _who, see) => POSTS.forEach((q, i) => see(i, q.x, q.y, v.v[1] === i ? (Math.abs(v.v[2]) < v.v[12] ? `NOW! ${CUE[i].n}!` : `${CUE[i].say}, when it reaches the line`) : CUE[i].say, 0, 72)),
  use: (h, i, p) => {
    const v = h.v;
    if (!(p.tap || p.bot)) return;
    // The first two may come almost together; either can be answered.
    const n = v[1] === i && Math.abs(v[2]) < v[12] ? 1 : v[3] === i && Math.abs(v[4]) < v[12] ? 3 : 0;
    if (!n) { if (!p.bot && p.tap && v[2] > v[12]) { h.sfx('ui-denied', 0.4); cry(h, p.x, p.y, 1, 0.02); } return; }
    if (p.bot && v[n + 1] > 0.16) return;
    if (n === 3) { [v[1], v[3]] = [v[3], v[1]]; [v[2], v[4]] = [v[4], v[2]]; }
    v[0]++; h.tally(v[0], cuesFor(h)); h.fx('cue', i, POSTS[i].x, POSTS[i].y);
    if (i === 0) { v[8] = 3.2; h.sfx('thunder', 1); h.fx('flash', 0); for (const k of h.husks) k.takeForeignDamage(k.maxHp * (k.variant.isBoss ? 0.02 : 0.22)); }
    if (i === 1) { v[9] = 2.4; h.sfx('whoosh', 0.9); h.sfx('chain', 0.6); }
    if (i === 2) { v[10] = 1.5; h.sfx('trap-snap', 1); h.fx('trap', TRAP.x, TRAP.y); }
    if (i === 3) { v[11] = 2.6; h.sfx('wings', 1); }
    if (v[0] === Math.ceil(cuesFor(h) / 3)) { h.say('Act two. Somebody has put the swan in. Nobody has ever stopped the swan.', 'Patter'); h.summon(isleHusk('sound', 'oompah')); }
    if (v[0] === Math.ceil((cuesFor(h) * 2) / 3)) { h.say('Last act. It gets quick. Everybody to a post!', 'Patter'); h.summon(null); if (h.party > 1) h.summon(null); }
    shift(h);
  },
  jobs: (h, p) => {
    const v = h.v, at = (i: number, t: number): Job => ({ key: `post${i}`, x: POSTS[i].x + (i % 2 ? -10 : 10), y: POSTS[i].y + 12, work: p.bot || Math.abs(t) < v[12] * 0.4, near: 26 });
    const out: Job[] = []; for (const n of [1, 3, 5]) if (!out.some((j) => j.key === `post${v[n]}`)) out.push(at(v[n], v[n + 1]));
    if (p.bot) for (let i = 0; i < 4; i++) if (!out.some((j) => j.key === `post${i}`)) out.push(at(i, 9));
    return out;
  },
  crew: 3,
  anchor: () => ({ x: 600, y: 490, r: 130 }),
  // Struck by it, or swept off by the curtain.
  pace: (h) => (h.v[8] > 0 ? 0 : 1),
  drift: (v, x, y, who) => (who < 0 && v.v[9] > 0.9 && y > 230 ? { x: 0, y: -230 } : null),
  danger: (v, x, y) => { const soon = (v.v[1] === 2 && v.v[2] < 1.1) || (v.v[3] === 2 && v.v[4] < 0.9) || v.v[10] > 0; return soon && Math.hypot(x - TRAP.x, (y - TRAP.y) * 1.35) < TRAP.r + 14; },
  goal: (v) => (v.v[1] >= 0 && v.v[2] < 2.4 ? `Next: ${CUE[v.v[1]].n}. When it meets the line` : null),
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    // The trapdoor.
    const open = clamp01(v.v[10] * 3), warn = (v.v[1] === 2 && v.v[2] < 2) || (v.v[3] === 2 && v.v[4] < 1.4); g.fillStyle(INK, 1); g.fillEllipse(TRAP.x, TRAP.y, TRAP.r * 2 + 8, TRAP.r * 1.48 + 8); g.fillStyle(0x7a5232, 1); g.fillEllipse(TRAP.x, TRAP.y, TRAP.r * 2, TRAP.r * 1.48); for (let i = -4; i <= 4; i++) { const w = Math.sqrt(Math.max(0, 1 - (i / 5) ** 2)) * TRAP.r * 0.96; g.lineStyle(2, 0x4a2e1a, 1); g.lineBetween(TRAP.x - w, TRAP.y + i * 14, TRAP.x + w, TRAP.y + i * 14); } g.lineStyle(4, INK, 1); g.lineBetween(TRAP.x, TRAP.y - 70, TRAP.x, TRAP.y + 70);
    if (open > 0) { g.fillStyle(0x06040a, 1); g.fillEllipse(TRAP.x, TRAP.y, TRAP.r * 2 * open, TRAP.r * 1.48 * open); g.fillStyle(0x3a1a5a, 0.6); g.fillEllipse(TRAP.x, TRAP.y + 16, TRAP.r * 1.4 * open, TRAP.r * 0.8 * open); } if (warn) { g.lineStyle(6, 0xff6a5a, 0.6 + 0.4 * Math.sin(t * 12)); g.strokeEllipse(TRAP.x, TRAP.y, TRAP.r * 2 + 10, TRAP.r * 1.48 + 10); }
    // Four posts, and somebody ought to be at each of them.
    POSTS.forEach((q, i) => { const c = CUE[i].c, next = v.v[1] === i, soon = next && v.v[2] < 2.4, on = v.v[8 + i] > 0; ring(q.x, q.y + 12, 38, soon ? c : 0x8a7a80); gear(g, hi, i, q, t, on); if (soon) arrow(q.x, q.y - 112 + Math.sin(t * 8) * 7, Math.PI / 2, Math.abs(v.v[2]) < v.v[12] ? 0x8affb0 : c); });
    // The swan.
    if (v.v[11] > 0) swan(air, swanX(v.v[11]), 316 + Math.sin(t * 5) * 8, t);
    if (v.v[9] > 0) { const k = clamp01((2.4 - v.v[9]) * 3) * clamp01(v.v[9] * 2), y = 150 + 360 * k; for (let i = 0; i < 26; i++) { const x = BOARDS.x + i * 40, w = Math.sin(i * 1.7 + t * 3) * 5; air.fillStyle(i % 2 ? 0xa82a34 : 0x8a1e2a, 0.6); air.fillRect(x, 60, 41, y - 60 + w); air.fillStyle(GOLD, 0.95); air.fillRect(x, y - 9 + w, 41, 8); for (let n = 0; n < 3; n++) air.fillRect(x + 5 + n * 13, y - 2 + w, 5, 13); } }
    if (v.v[8] > 2.9) { air.fillStyle(0xe8f0ff, 0.5); air.fillRect(-20, -20, 1240, 840); } if (v.v[8] > 0) for (const k of v.husks) quaver(air, k.x + Math.cos(t * 5 + k.x) * 18, k.y - 34, 0.9, 0x8ab4ff);
    // The book itself, open where everybody can read it: what is coming, and the line it has to reach.
    const y0 = 116; air.fillStyle(INK, 0.95); air.fillRoundedRect(300, y0 - 28, 700, 60, 8); air.fillStyle(0xf4ead2, 1); air.fillRoundedRect(304, y0 - 24, 692, 52, 6); for (let i = 0; i < 4; i++) { air.lineStyle(1.5, 0xb89a7a, 0.8); air.lineBetween(310, y0 - 15 + i * 11, 990, y0 - 15 + i * 11); }
    const hot = Math.abs(v.v[2]) < v.v[12], w = v.v[12] * PACE; air.fillStyle(hot ? 0x3adf7a : 0xf0b85a, hot ? 0.75 : 0.4); air.fillRect(LINE - w, y0 - 24, w * 2, 52); air.fillStyle(0xc8242e, 1); air.fillRect(LINE - 2.5, y0 - 30, 5, 64);
    for (const n of [5, 3, 1]) { const x = LINE + v.v[n + 1] * PACE, i = v.v[n]; if (x > 972 || x < 318) continue; const big = n === 1 ? 1.1 : 0.85; air.fillStyle(INK, 1); air.fillCircle(x, y0 + 2, 22 * big); air.fillStyle(mixC(CUE[i].c, 0x1a1020, 0.35), 1); air.fillCircle(x, y0 + 2, 19 * big); glyph(air, i, x, y0 + 2, 12 * big); }
    if (v.v[7] > 0) for (let i = 0; i < 6; i++) { const u = clamp01((1.6 - v.v[7]) * 1.5 - i * 0.08); if (u <= 0 || u >= 1) continue; const x = 200 + i * 160 + (600 - 200 - i * 160) * u * 0.5, y = 720 - u * 300 - Math.sin(u * 3.1) * 120; air.fillStyle(INK, 1); air.fillCircle(x, y, 11); air.fillStyle(0xe8402a, 1); air.fillCircle(x, y, 8.5); air.fillStyle(0x5aa84a, 1); air.fillTriangle(x - 5, y - 9, x + 5, y - 9, x, y - 4); }
  },
  onFx: (kind, n) => kind === 'cue' ? { ms: 700, paint: ({ hi }, k) => { spray(hi, n[1], n[2] - 20, k, 90, 14, CUE[n[0]].c); } } : kind === 'trap' ? { ms: 700, paint: ({ hi }, k) => spray(hi, n[0], n[1], k, 130, 16, 0xb88af0) }
    : kind === 'boo' ? { ms: 900, paint: ({ hi }, k) => { for (let i = 0; i < 5; i++) fillPts(hi, wobble(n[0] + (i - 2) * 110, n[1] + ((i * 37) % 50), 26 * Math.min(1, k * 4), 15 * Math.min(1, k * 4), 0, i, 0.16), 0xd83a24, 1 - k); } } : { ms: 420, paint: ({ air }, k) => { air.lineStyle(9 * (1 - k), 0xffffff, 1 - k); for (const x of [300, 640, 930]) { air.beginPath(); air.moveTo(x, 170); for (let i = 1; i < 7; i++) air.lineTo(x + ((i * 53 + x) % 70) - 35, 170 + i * 62); air.strokePath(); } } },
};
const swanX = (left: number): number => 1180 - (1 - left / 2.6) * 1160;
/** On to the next cue. The acts get quicker. In the last, they come in twos. */
function shift(h: Host): void {
  const v = h.v, k = v[0] / cuesFor(h), alone = h.party === 1;
  v[1] = v[3]; v[2] = v[4]; v[3] = v[5]; v[4] = v[6];
  const kinds = k < 0.3 ? 3 : 4; let n = Math.floor(h.rnd() * kinds); if (n === v[3]) n = (n + 1) % kinds;
  v[5] = n; v[6] = Math.max(v[4], 0) + (alone ? 5.2 : k < 0.3 ? 3.7 : k < 0.66 ? 3 : h.rnd() < 0.35 ? 0.45 : 3.1);
  if (v[2] < 0.6) { const push = 0.9 - Math.min(v[2], 0.9); v[2] += push; v[4] += push; v[6] += push; }
}
function glyph(g: G, i: number, x: number, y: number, s: number): void {
  if (i === 0) { poly(g, [[x + s * 0.3, y - s], [x - s * 0.6, y + s * 0.15], [x - s * 0.05, y + s * 0.15], [x - s * 0.35, y + s], [x + s * 0.65, y - s * 0.2], [x + s * 0.08, y - s * 0.2]], 0xffffff); } else if (i === 1) { for (const q of [-1, 1]) poly(g, [[x + q * s, y - s * 0.8], [x, y - s * 0.8], [x + q * s * 0.35, y + s * 0.1], [x + q * s, y + s * 0.9]], 0xffd8d0); g.fillStyle(GOLD, 1); g.fillRect(x - s * 1.1, y - s, s * 2.2, s * 0.3); } else if (i === 2) { g.fillStyle(0xffffff, 1); g.fillRect(x - s, y - s * 0.75, s * 2, s * 0.32); poly(g, [[x - s * 0.7, y - s * 0.1], [x + s * 0.7, y - s * 0.1], [x, y + s]], 0xffffff); } else { g.fillStyle(0xffffff, 1); g.fillEllipse(x - s * 0.1, y + s * 0.4, s * 1.7, s * 0.9); g.lineStyle(s * 0.34, 0xffffff, 1); g.beginPath(); g.arc(x + s * 0.45, y - s * 0.25, s * 0.42, 1.9, 5.6); g.strokePath(); g.fillStyle(0xff9a3a, 1); g.fillTriangle(x + s * 0.7, y - s * 0.75, x + s * 0.7, y - s * 0.35, x + s * 1.2, y - s * 0.45); }
}
/** What stands at each post. */
function gear(g: G, hi: G, i: number, q: Pt, t: number, on: boolean): void {
  const { x, y } = q; g.fillStyle(0x0a0608, 0.4); g.fillEllipse(x, y + 10, 92, 24);
  if (i === 0) { for (const s of [-1, 1]) post(g, x + s * 34, y + 6, 92, 0x6a4a32); g.fillStyle(INK, 1); g.fillRoundedRect(x - 44, y - 92, 88, 11, 4); g.fillStyle(0x9a6c42, 1); g.fillRoundedRect(x - 41, y - 90, 82, 7, 3); const pts: Pt[] = [], w = on ? 7 : 1.5, sp = on ? 38 : 2; for (let n = 0; n <= 8; n++) pts.push({ x: x - 24 + Math.sin(t * sp + n) * w, y: y - 78 + n * 9 }); for (let n = 8; n >= 0; n--) pts.push({ x: x + 24 + Math.sin(t * sp + n) * w, y: y - 78 + n * 9 }); fillPts(hi, pts.map((p) => ({ x: p.x + (p.x < x ? -2.5 : 2.5), y: p.y })), INK, 1); fillPts(hi, pts, 0xa8b8c8, 1); for (let n = 0; n < 4; n++) { hi.lineStyle(3, n % 2 ? 0xe8f4ff : 0x74869a, 0.9); hi.lineBetween(x - 20 + Math.sin(t * sp + n * 2) * w, y - 68 + n * 17, x + 20 + Math.sin(t * sp + n * 2) * w, y - 64 + n * 17); } } else if (i === 1) { post(g, x, y + 6, 88, 0x6a4a32, true); for (const s of [-1, 1]) rope(hi, { x: x + s * 8, y: y - 190 }, { x: x + s * 8, y: y - 10 + (on ? Math.sin(t * 20) * 4 : 0) }, 0xd8a83a, 5, 1); hi.fillStyle(INK, 1); hi.fillRoundedRect(x - 15, y - 14, 30, 27, 8); hi.fillStyle(0xc8323e, 1); hi.fillRoundedRect(x - 12, y - 11, 24, 21, 6); for (let n = -2; n <= 2; n++) { hi.fillStyle(GOLD, 1); hi.fillRect(x + n * 5 - 1.5, y + 7, 3, 12); } } else if (i === 2) { g.fillStyle(INK, 1); g.fillRoundedRect(x - 32, y - 20, 64, 34, 7); g.fillStyle(0x6a5a80, 1); g.fillRoundedRect(x - 29, y - 17, 58, 28, 6); g.fillStyle(INK, 1); g.fillRoundedRect(x - 20, y - 10, 40, 8, 4); const a = on ? 0.8 : -0.8; hi.lineStyle(11, INK, 1); hi.lineBetween(x, y - 6, x + Math.sin(a) * 58, y - 6 - Math.cos(a) * 58); hi.lineStyle(6, 0xb8b8c8, 1); hi.lineBetween(x, y - 6, x + Math.sin(a) * 58, y - 6 - Math.cos(a) * 58); hi.fillStyle(INK, 1); hi.fillCircle(x + Math.sin(a) * 60, y - 6 - Math.cos(a) * 60, 11); hi.fillStyle(0xb88af0, 1); hi.fillCircle(x + Math.sin(a) * 60, y - 6 - Math.cos(a) * 60, 8); hi.fillStyle(0xffffff, 0.7); hi.fillCircle(x + Math.sin(a) * 60 - 2.5, y - 9 - Math.cos(a) * 60, 2.6); } else { g.fillStyle(INK, 1); g.fillRoundedRect(x - 34, y - 26, 68, 40, 7); g.fillStyle(0x8a6242, 1); g.fillRoundedRect(x - 31, y - 23, 62, 34, 6); for (let n = 0; n < 5; n++) { g.fillStyle(n % 2 ? 0xe8d0a0 : 0xc8ac78, 1); g.fillRect(x - 20 + n * 8, y - 20, 8, 28); } if (!on) swan(hi, x - 6, y - 58, t * 0.4, 0.52); }
}
/** Papier mâché, two horses' worth of hinges, and a very fixed idea of where it is going. */
function swan(g: G, x: number, y: number, t: number, s = 1): void {
  const f = Math.sin(t * 9) * 16 * s; if (s === 1) for (const q of [-26, 30]) { g.lineStyle(2, 0x2a2430, 0.8); g.lineBetween(x + q, -20, x + q, y - 14); }
  g.fillStyle(INK, 1); g.fillEllipse(x + 8 * s, y + 8 * s, 116 * s, 62 * s); poly(g, [[x + 52 * s, y - 8 * s], [x + 92 * s, y - 24 * s], [x + 60 * s, y + 24 * s]], INK); g.fillStyle(0xf8f4ff, 1); g.fillEllipse(x + 8 * s, y + 8 * s, 109 * s, 55 * s); poly(g, [[x + 50 * s, y - 5 * s], [x + 85 * s, y - 19 * s], [x + 58 * s, y + 20 * s]], 0xf8f4ff); g.fillStyle(0xd4cce4, 1); g.fillEllipse(x + 12 * s, y + 22 * s, 80 * s, 20 * s);
  g.lineStyle(22 * s, INK, 1); g.beginPath(); g.moveTo(x - 34 * s, y + 4 * s); g.lineTo(x - 52 * s, y - 26 * s); g.lineTo(x - 42 * s, y - 52 * s); g.strokePath(); g.lineStyle(16 * s, 0xf8f4ff, 1); g.beginPath(); g.moveTo(x - 34 * s, y + 4 * s); g.lineTo(x - 52 * s, y - 26 * s); g.lineTo(x - 42 * s, y - 52 * s); g.strokePath(); g.fillStyle(INK, 1); g.fillCircle(x - 44 * s, y - 56 * s, 17.5 * s); g.fillStyle(0xf8f4ff, 1); g.fillCircle(x - 44 * s, y - 56 * s, 15 * s); poly(g, [[x - 56 * s, y - 60 * s], [x - 82 * s, y - 50 * s], [x - 56 * s, y - 47 * s]], INK); poly(g, [[x - 57 * s, y - 58 * s], [x - 77 * s, y - 50.5 * s], [x - 57 * s, y - 49 * s]], 0xff9a3a); eyes(g, x - 47 * s, y - 59 * s, 14 * s, Math.PI);
  for (const q of [0, 1]) { const up = f * (q ? 0.8 : 1); poly(g, [[x - 14 * s, y + 6 * s], [x + 46 * s, y + 2 * s], [x + (62 - q * 14) * s, y - 40 * s - up], [x + (24 - q * 14) * s, y - 46 * s - up]], INK); poly(g, [[x - 9 * s, y + 3 * s], [x + 42 * s, y], [x + (57 - q * 14) * s, y - 36 * s - up], [x + (25 - q * 14) * s, y - 41 * s - up]], q ? 0xffffff : 0xdcd4ec); } g.fillStyle(0xf07a8a, 1); g.fillCircle(x - 38 * s, y - 50 * s, 3 * s);
}
/** Painted once: the opera house as it looks from the only side nobody was meant to see it from. */
export function operaRoom(g: G): void {
  const r = mulberry(77), B = BOARDS; g.fillStyle(0x140c14, 1); g.fillRect(0, 0, 1200, 800);
  // The backcloth: a painted lake by moonlight, badly folded for years.
  g.fillStyle(0x1c2a4a, 1); g.fillRect(B.x, 40, B.w, 142); g.fillStyle(0x2a3e66, 1); g.fillRect(B.x, 96, B.w, 86); g.fillStyle(0xf4ecd0, 1); g.fillCircle(910, 92, 27); g.fillStyle(0xd8ccae, 1); g.fillCircle(902, 86, 6); g.fillCircle(918, 100, 4.5);
  for (let i = 0; i < 13; i++) { const x = B.x + i * 84 + r() * 30, h = 30 + r() * 46; g.fillStyle(0x16213a, 1); g.fillTriangle(x - 62, 152, x + 62, 152, x + r() * 20, 152 - h); g.fillStyle(0xaab8d8, 1); g.fillTriangle(x - 12, 152 - h * 0.78, x + 14, 152 - h * 0.78, x + 5, 152 - h); }
  g.fillStyle(0x3a5a86, 1); g.fillRect(B.x, 150, B.w, 32); for (let i = 0; i < 26; i++) { g.fillStyle(0xb8ccec, 0.35); g.fillRect(B.x + r() * (B.w - 60), 153 + r() * 26, 20 + r() * 50, 2); } for (let i = 1; i < 9; i++) { g.lineStyle(2, 0x0c1426, 0.45); g.lineBetween(B.x + i * 115, 40, B.x + i * 115 + 6, 182); }
  // Boards.
  g.fillStyle(0x2a180e, 1); g.fillRect(B.x - 6, B.y, B.w + 12, B.h + 12); for (let j = 0; j < 22; j++) { let x = B.x; const y = B.y + j * 20.2; while (x < B.x + B.w) { const w = Math.min(90 + r() * 150, B.x + B.w - x); g.fillStyle(mixC(0x7a5230, 0x9a6c42, r()), 1); g.fillRect(x + 1, y + 1, w - 2, 18.4); g.fillStyle(0xffffff, 0.05); g.fillRect(x + 1, y + 1, w - 2, 3); g.fillStyle(0x3a2414, 0.7); g.fillCircle(x + 6, y + 10, 1.6); g.fillCircle(x + w - 6, y + 10, 1.6); x += w; } }
  for (let i = 0; i < 26; i++) { g.lineStyle(1.5, 0x4a2e1a, 0.5); const x = B.x + r() * B.w, y = B.y + 10 + r() * (B.h - 20); g.lineBetween(x, y, x + 30 + r() * 60, y + (r() - 0.5) * 3); }
  for (const [x, y] of [[420, 520], [780, 520], [330, 330], [870, 330]]) { g.lineStyle(4, 0xf4ece0, 0.5); g.lineBetween(x - 9, y - 7, x + 9, y + 7); g.lineBetween(x + 9, y - 7, x - 9, y + 7); }
  // Wings, borders, and a great deal of rope.
  for (const s of [0, 1]) for (let i = 0; i < 3; i++) { const x = s ? 1200 - 84 + i * 24 : 84 - i * 24 - 26; g.fillStyle(INK, 1); g.fillRect(x - 2, 0, 30, 800); g.fillStyle([0x8a2430, 0x701c28, 0x54141e][i], 1); g.fillRect(x, 0, 26, 800); for (let n = 0; n < 3; n++) { g.fillStyle(0x2a080e, 0.5); g.fillRect(x + 4 + n * 9, 0, 3, 800); } }
  for (let i = 0; i < 15; i++) { const x = i * 84 - 20; g.fillStyle(INK, 1); g.fillEllipse(x + 42, 34, 96, 66); g.fillStyle(i % 2 ? 0x9a2836 : 0x861f2c, 1); g.fillEllipse(x + 42, 30, 90, 62); g.fillStyle(GOLD, 1); for (let n = 0; n < 6; n++) g.fillRect(x + 12 + n * 11, 54 + Math.sin(((n + 0.5) / 6) * 3.14) * 6, 4, 10); }
  // Footlights, the pit, and the front row, which has not gone home.
  g.fillStyle(INK, 1); g.fillRect(0, B.y + B.h + 4, 1200, 200); g.fillStyle(0x5a3a22, 1); g.fillRect(B.x - 6, B.y + B.h + 6, B.w + 12, 16); g.fillStyle(0x8a5e38, 1); g.fillRect(B.x - 6, B.y + B.h + 6, B.w + 12, 5);
  for (let i = 0; i < 17; i++) { const x = B.x + 34 + i * 60; g.fillStyle(0xffe0a0, 0.07); g.fillTriangle(x, B.y + B.h, x - 44, B.y + B.h - 74, x + 44, B.y + B.h - 74); g.fillStyle(0xffe0a0, 0.13); g.fillCircle(x, B.y + B.h, 22); g.fillStyle(INK, 1); g.slice(x, B.y + B.h + 8, 15, Math.PI, 0); g.fillPath(); g.fillStyle(0xd8a03a, 1); g.slice(x, B.y + B.h + 8, 12, Math.PI, 0); g.fillPath(); g.fillStyle(0xfff4d0, 1); g.fillCircle(x, B.y + B.h + 1, 5); }
  for (let j = 0; j < 3; j++) for (let i = 0; i < 21; i++) { const x = 20 + i * 58 + (j % 2) * 29, y = 676 + j * 46, c = mixC(0x241a28, 0x3a2c3e, r()); g.fillStyle(0x0a060a, 1); g.fillCircle(x, y, 20); g.fillStyle(c, 1); g.fillCircle(x, y, 17); g.fillStyle(0xffd890, 0.14); g.slice(x, y, 17, Math.PI * 1.1, Math.PI * 1.9); g.fillPath(); if (r() < 0.4) { g.fillStyle(0x0a060a, 1); g.fillRect(x - 11, y - 34, 22, 19); g.fillRect(x - 17, y - 17, 34, 4); } else if (r() < 0.4) { g.fillStyle(0xb8a8b8, 0.8); g.fillRoundedRect(x - 17, y - 4, 34, 7, 3); } }
}

// ── 8. The Conductor ─────────────────────────────────────────────────

const MAESTRO = isleHusk('sound', 'conductor');
const PLAY: (Pt & { n: string })[] = [{ x: 330, y: 250, n: 'CYMBALS' }, { x: 870, y: 250, n: 'HORN' }, { x: 330, y: 500, n: 'DRUM' }, { x: 870, y: 500, n: 'BELLS' }];
const SFX = ['clang', 'train-horn', 'drum-hit', 'crystal-chime'], WAIT = 5.5;
/** Wrong notes it takes. */
const enough = (h: { party: number }): number => (h.party === 1 ? 2 : 3);
/** v: 0 his health 0–1, 1 wrong notes, 2 dazed (s), 3 what he is bringing in, 4 for how long yet, 5 until he forgets the wrong notes (s), 6–9 each instrument's rest (s), 10 the pause (s: 2.6–1 warning, 1–0 it), 11 where he has gone (−1 nowhere), 12 when he slams it, 13 seen him, 14 how many. */
export const conductor: Script = {
  name: 'play the Conductor the wrong notes',
  begin: (h) => { h.v.push(1, 0, 0, 0, 7, 0, 0, 0, 0, 0, 0, -1, 0, 0, enough(h)); h.summon(MAESTRO, 600, 300, 2400); h.sfx('boss-intro', 0.9); },
  tick: (h) => {
    const v = h.v, boss = h.husks.find((k) => k.variant.id === MAESTRO);
    if (boss) v[13] = 1; else if (v[13]) { h.progress(1); h.done(); return; } else return;
    h.progress(v[0]); h.tally(v[1], enough(h));
    for (let i = 6; i < 10; i++) v[i] = Math.max(0, v[i] - h.dt);
    if (v[2] > 0) { v[2] = Math.max(0, v[2] - h.dt); if (v[2] <= 0) { v[1] = 0; v[4] = WAIT; h.say(['He taps the stand. From the top.', 'Again, says the stick. Again, again.', 'He has found his place. He always does.'][Math.floor(h.rnd() * 3)]); h.summon(null); if (h.party > 1) h.summon(isleHusk('sound', 'soprano')); } return; }
    if (v[1] > 0) { v[5] -= h.dt; if (v[5] <= 0) { v[1]--; v[5] = 9; } }
    v[4] -= h.dt; if (v[4] <= 0) { v[3] = (v[3] + 1 + Math.floor(h.rnd() * 3)) % 4; v[4] = WAIT; h.sfx('whoosh', 0.35); }
  },
  focus: (v, _who, see) => PLAY.forEach((q, i) => { if (v.v[6 + i] <= 0 && v.v[2] <= 0) see(i, q.x, q.y, v.v[3] === i ? `He WANTS the ${q.n.toLowerCase()}. Not this one!` : `Play the ${q.n.toLowerCase()}`, 0, 70); }),
  use: (h, i, p) => {
    const v = h.v, boss = h.husks.find((k) => k.variant.id === MAESTRO);
    if (!(p.tap || p.bot) || !boss || v[2] > 0 || v[6 + i] > 0 || (p.bot && (v[3] === i || v[11] >= 0))) return;
    v[6 + i] = 6; h.sfx(SFX[i], 0.9); h.fx(v[3] === i ? 'right' : 'wrong', PLAY[i].x, PLAY[i].y);
    if (v[3] === i) { // In time, in tune, and entirely his.
      v[1] = 0; boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.03); h.say('That was the one he WANTED. He looks delighted.'); h.sfx('holy-chord', 0.6);
      for (const q of h.people) if (dist(q, PLAY[i]) < 130) { h.hurt(q.id, 14); h.shove(q.id, (q.x - PLAY[i].x) * 5 + 60, (q.y - PLAY[i].y) * 5 + 60); }
      v[4] = 0; return;
    }
    v[1]++; v[5] = 11; v[11] = i; v[12] = 1.5; v[4] = Math.max(v[4], 2.6);
    if (v[1] < enough(h)) { h.sfx('glitch', 0.5); return; }
    v[1] = enough(h); v[2] = 6; v[11] = -1; v[10] = 0; h.sfx('piano-crash', 1); h.sfx('boss-phase', 0.6); h.fx('lost', boss.x, boss.y); h.say('He has LOST HIS PLACE! Now! Everything!'); h.shards(2); boss.takeForeignDamage(boss.maxHp * 0.15);
  },
  lure: (h, k) => (k.variant.id === MAESTRO && h.v[11] >= 0 ? { x: PLAY[h.v[11]].x, y: PLAY[h.v[11]].y + 34 } : null),
  pace: (h, k) => (k.variant.id !== MAESTRO ? (h.v[10] > 0 ? 0 : 1) : h.v[2] > 0 || h.v[10] > 0 ? 0 : h.v[11] >= 0 ? (h.v[12] > 0 ? 2.4 : 0) : 1),
  jobs: (h, p) => {
    const v = h.v, boss = h.husks.find((k) => k.variant.id === MAESTRO);
    if (v[2] > 0 || !boss) return [];
    if (v[10] > 0) return [{ key: 'still', x: p.x, y: p.y, near: 60, all: true }];
    // He has gone to one of them. Be at another, ready.
    const free = [0, 1, 2, 3].filter((i) => i !== v[3] && i !== v[11] && v[6 + i] < 1.6);
    return nearFirst(p, free.map((i): Job => ({ key: `play${i}`, x: PLAY[i].x, y: PLAY[i].y + 38, work: (p.bot || (v[11] < 0 && v[6 + i] <= 0)) && dist(boss, PLAY[i]) > 90, near: 26 })));
  },
  crew: 2,
  anchor: () => ({ x: 600, y: 370, r: 170 }),
  goal: (v) => (v.v[2] > 0 ? 'He has lost his place. Hit him!' : v.v[10] > 1 ? 'A pause is coming. Get ready to STAND STILL' : v.v[10] > 0 ? 'DO NOT MOVE' : `He wants the ${PLAY[v.v[3]]?.n ?? ''}. Play ANYTHING else`),
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const boss = v.husks.find((k) => k.variant.id === MAESTRO), want = v.v[3], dazed = v.v[2] > 0;
    PLAY.forEach((q, i) => {
      const rest = v.v[6 + i], ready = rest <= 0, his = want === i && !dazed, hit = rest > 5; instrument(g, hi, i, q, t, hit);
      if (his) { ring(q.x, q.y + 12, 46, 0xff5a4a); hi.lineStyle(7, INK, 1); hi.lineBetween(q.x - 16, q.y - 108, q.x + 16, q.y - 78); hi.lineBetween(q.x + 16, q.y - 108, q.x - 16, q.y - 78); hi.lineStyle(4, 0xff5a4a, 1); hi.lineBetween(q.x - 16, q.y - 108, q.x + 16, q.y - 78); hi.lineBetween(q.x + 16, q.y - 108, q.x - 16, q.y - 78); } else if (!dazed) { ring(q.x, q.y + 12, 42, ready ? 0x8affb0 : 0x6a7080); if (ready) arrow(q.x, q.y - 88 + Math.sin(t * 6 + i) * 6, Math.PI / 2, 0x8affb0); else bar(q.x, q.y + 44, 50, 1 - rest / 6, 0x9ab0c8); }
      if (his && boss) for (let n = 0; n < 9; n++) { const u = (n / 9 + t * 0.35) % 1, x = boss.x + (q.x - boss.x) * u, y = boss.y - 50 + (q.y - 30 - boss.y + 50) * u; air.fillStyle(0xffd070, 0.85 * Math.sin(u * 3.14)); air.fillCircle(x, y, 4.5); }
    });
    if (!boss) return;
    // Wrong notes so far, stuck in his hair.
    const n = v.v[14] || 3; for (let i = 0; i < n; i++) { const x = boss.x + (i - (n - 1) / 2) * 30, y = boss.y + 62, on = i < v.v[1]; air.fillStyle(INK, 0.95); air.fillCircle(x, y, 12); air.fillStyle(on ? 0xff8a5a : 0x4a3a44, 1); air.fillCircle(x, y, 9); quaver(air, x - 2, y + 4, 0.7, on ? 0xffffff : 0x8a7a84); }
    if (dazed) ring(boss.x, boss.y + 26, 74, 0x8affb0);
  },
  onFx: (kind, [x, y]) => ({ ms: kind === 'lost' ? 1100 : 700, paint: ({ air, hi }, k) => { const c = kind === 'right' ? 0xffd070 : kind === 'caught' ? 0xff4a3a : 0xff8a5a; for (let i = 0; i < 10; i++) { const a = i * 0.63, r = (kind === 'lost' ? 260 : 120) * k; quaver(air, x + Math.cos(a) * r, y - 30 + Math.sin(a) * r * 0.7, kind === 'lost' ? 2 : 1.3, i % 2 ? c : 0xffffff, 1 - k); } hi.lineStyle(8 * (1 - k), c, 1 - k); hi.strokeEllipse(x, y, 420 * k, 300 * k); } }),
};
function instrument(g: G, hi: G, i: number, q: Pt, t: number, hit: boolean): void {
  const { x, y } = q, j = hit ? Math.sin(t * 40) * 3 : 0; g.fillStyle(0x0a0608, 0.4); g.fillEllipse(x, y + 12, 92, 26);
  if (i === 0) { for (const s of [-1, 1]) { post(g, x + s * 30, y + 8, 54, 0x4a3a40); const cy = y - 50 + (hit ? Math.sin(t * 24 + s) * 6 : 0); hi.fillStyle(INK, 1); hi.fillEllipse(x + s * 28, cy, 66, 19); hi.fillStyle(0xe0aa3a, 1); hi.fillEllipse(x + s * 28, cy - 1, 60, 14); hi.fillStyle(0xfff0b0, 0.9); hi.fillEllipse(x + s * 28 - 10, cy - 4, 24, 4); hi.fillStyle(0x8a5a1a, 1); hi.fillEllipse(x + s * 28, cy - 3, 14, 6); } } else if (i === 1) { post(g, x - 6, y + 8, 40, 0x4a3a40); for (const [w, c] of [[18, INK], [12, 0xd8a03a], [4, 0xfff0b0]] as const) { hi.lineStyle(w, c, 1); hi.strokeCircle(x - 6, y - 42 + j, 23); hi.lineBetween(x - 28, y - 32 + j, x - 46, y - 20 + j); } poly(hi, [[x + 8, y - 60 + j], [x + 18, y - 42 + j], [x + 54, y - 54 + j], [x + 38, y - 88 + j]], INK); poly(hi, [[x + 11, y - 59 + j], [x + 18, y - 46 + j], [x + 50, y - 57 + j], [x + 38, y - 82 + j]], 0xe8b84a); hi.fillStyle(0x5a3210, 1); hi.fillEllipse(x + 45, y - 70 + j, 15, 30); } else if (i === 2) { g.fillStyle(INK, 1); g.fillRoundedRect(x - 45, y - 56, 90, 68, 12); g.fillStyle(0xb83244, 1); g.fillRoundedRect(x - 41, y - 50, 82, 58, 10); for (let n = 0; n < 5; n++) { g.lineStyle(3, 0xf4e8d8, 1); g.lineBetween(x - 38 + n * 16, y - 42, x - 30 + n * 16, y); g.lineBetween(x - 30 + n * 16, y, x - 22 + n * 16, y - 42); } hi.fillStyle(INK, 1); hi.fillEllipse(x, y - 52 + j, 94, 32); hi.fillStyle(0xf4ead8, 1); hi.fillEllipse(x, y - 53 + j, 86, 26); hi.fillStyle(0xffffff, 0.7); hi.fillEllipse(x - 14, y - 57 + j, 36, 8); } else { for (const s of [-1, 1]) post(g, x + s * 42, y + 8, 74, 0x4a3a40); hi.fillStyle(INK, 1); hi.fillRoundedRect(x - 54, y - 78, 108, 11, 4); hi.fillStyle(0x9a6c42, 1); hi.fillRoundedRect(x - 51, y - 76, 102, 7, 3); [-28, 0, 28].forEach((d, n) => bell(hi, x + d, y - 64, 0.62 - n * 0.07, hit ? Math.sin(t * 13 + n) * 0.5 : 0, [0xc8903a, 0xd8a84a, 0xe8c060][n])); }
}
