import type { Husk } from '../../../Husk';
import { mixC, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, T_WAIT, type Pt } from '../../JourneyTypes';
import { fillPts, handWheel, post, spray, wobble } from '../kit';
import { blaze, eyes, INK } from './art';
import { GARDENER } from './dead';
import { nearFirst, plant, wild } from './root';

// ── 6. The bone gate ─────────────────────────────────────────────────

const NAMES = ['skull', 'hand', 'rib', 'long bone', 'jaw', 'hip'];
/** Where each lies, half buried. */
const GRAVES: Pt[] = [{ x: 830, y: 540 }, { x: 170, y: 480 }, { x: 470, y: 450 }, { x: 1060, y: 430 }, { x: 330, y: 590 }, { x: 690, y: 400 }];
/** The niche each belongs in, left to right, in the order the gate was built. */
const NICHE = [2, 4, 0, 5, 1, 3];
const nicheAt = (n: number): Pt => ({ x: 460 + n * 72, y: 288 });
const JAW_BAR: Pt = { x: 950, y: 300 };
/** The three that are still lying down. The others got up and went for a walk. */
const STILL = [1, 2, 4], WALK = 7, WORN = 8;
const wearing = new WeakMap<Husk, number>(); // Host only: who has got which.
/** v: [bones home (bits), dug ×6 (0–1), clack clock (s, 0: asleep), jaw held (s), last one home]. */
export const boneGate: Script = wild({
  name: 'fit every bone to its own socket',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0, 0, 0, -1); GRAVES.forEach((p, i) => h.th.push([p.x, p.y, STILL.includes(i) ? T_WAIT : 6, 0])); h.tally(0, 6); },
  tick: (h) => {
    const v = h.v, n = home(h).length;
    v[8] = Math.max(0, v[8] - h.dt); h.tally(n, 6); h.progress(n / 6);
    if (n >= 6) { h.done(); return; }
    h.th.forEach((q, i) => {
      if (q[2] === WALK) { q[3] += h.dt; if (q[3] < 1.6) return; const k = [...h.husks].filter((o) => o.hp > 0 && !wearing.has(o) && o.variant.id !== GARDENER).sort((a, b) => dist(a, { x: q[0], y: q[1] }) - dist(b, { x: q[0], y: q[1] }))[0]; if (k) { wearing.set(k, i); q[2] = WORN; q[3] = 0; } return; }
      if (q[2] !== WORN) return;
      const k = h.husks.find((o) => wearing.get(o) === i && o.hp > 0); if (k) { q[0] = k.x; q[1] = k.y; } else { q[2] = WALK; q[3] = 1; }
    });
    if (v[7] <= 0) return;
    v[7] -= h.dt;
    if (v[7] > 0) return;
    v[7] = h.party === 1 ? 17 : 10;
    if (v[8] > 0) { h.sfx('bone', 0.8); h.fx('held', JAW_BAR.x, JAW_BAR.y); return; }
    h.sfx('trap-snap', 0.9); h.sfx('bone', 1); h.fx('clack', 640, 230);
    for (const p of h.people) if (p.y < 320 && Math.abs(p.x - 640) < 235) { h.hurt(p.id, 14); h.shove(p.id, 0, 460); plant(h, p.id, 0.12); }
    const last = v[9];
    if (last < 0 || !(v[0] & (1 << last))) return;
    v[0] &= ~(1 << last); v[9] = -1; const at = nicheAt(NICHE.indexOf(last)); h.th[last] = [at.x + (h.rnd() - 0.5) * 60, 400, T_GROUND, 0]; h.say(`It has spat out the ${NAMES[last]}! Somebody hang on that jaw!`);
  },
  killed: (h, k) => { const i = wearing.get(k); if (i === undefined || h.th[i]?.[2] !== WORN) return; wearing.delete(k); const at = h.nav.nearest(k.x, Math.max(k.y, 330)); h.th[i] = [at.x, at.y, T_GROUND, 0]; h.fx('dug', at.x, at.y); h.sfx('bone', 0.9); },
  focus: (v, who, see) => {
    const c = v.carrying(who);
    if (c >= 0) { for (let n = 0; n < 6; n++) if (!(v.v[0] & (1 << NICHE[n]))) see(20 + n, nicheAt(n).x, nicheAt(n).y, `Try the ${NAMES[c]} here`, 0, 56); return; }
    v.th.forEach((q, i) => { if (q[2] === T_WAIT) see(i, q[0], q[1], 'Dig it up', v.v[1 + i], 60); else if (q[2] === T_GROUND) see(10 + i, q[0], q[1], `Take the ${NAMES[i]}`, 0, 60); });
    if (v.v[7] > 0) see(30, JAW_BAR.x, JAW_BAR.y, 'Hang on the jaw', 0, 64);
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key === 30) { v[8] = 0.3; return; }
    if (key < 10) { v[1 + key] = Math.min(1, v[1 + key] + (h.dt / 3) * p.rate); if (h.rnd() < h.dt * 4) h.sfx('burrow', 0.3); if (v[1 + key] >= 1) { h.th[key][2] = T_GROUND; h.fx('dug', h.th[key][0], h.th[key][1]); h.sfx('bone', 0.6); } return; }
    if (key < 20) { if (h.carrying(p.id) < 0) h.take(key - 10, p.id); return; }
    const c = h.carrying(p.id), n = key - 20;
    if (c < 0 || !(p.tap || p.bot)) return;
    if (NICHE[n] !== c) { // Not mine, says the gate.
      h.drop(c); h.th[c][1] = Math.max(h.th[c][1], 340); h.hurt(p.id, 8); plant(h, p.id, 0.08); h.shove(p.id, 0, 420); h.fx('no', nicheAt(n).x, 200); h.sfx('error-popup', 0.5); h.sfx('bone', 0.7); return;
    }
    h.th[c] = [nicheAt(n).x, 170, T_WAIT, 1]; h.th[c][2] = 9; v[0] |= 1 << c; v[9] = c; h.fx('yes', nicheAt(n).x, 180); h.sfx('trap-set', 0.8); h.sfx('crystal-chime', 0.6); h.shards(1);
    const k = home(h).length;
    if (k === 1) h.say('It knows that one. Look at the holes, not the bones.');
    if (k === 3 && v[7] <= 0) {
      v[7] = 9; h.sfx('ghost-wail', 0.7); h.th.forEach((q, i) => { if (q[2] !== 6) return; q[2] = WALK; q[3] = 0; h.summon(null, q[0], q[1], 900); h.fx('dug', q[0], q[1]); }); h.sfx('burrow', 0.8);
      h.say('The other three have got up! They are WEARING them! Knock it off his head, dear, it is not his.', 'Wendeline Burrows'); if (h.party > 1) h.say('And the gate has enough of itself back to chew. Somebody hang on that jaw-bar, on the right!');
    }
  },
  jobs: (h, p) => {
    const v = h.v, c = h.carrying(p.id);
    if (c >= 0) { const q = nicheAt(NICHE.indexOf(c)); return h.party === 1 && v[7] > 0 && v[7] < 1.4 ? [{ key: 'wait', x: q.x, y: 400, near: 20, all: true }] : [{ key: `fit${c}`, ...q, work: true, all: true, near: 20 }]; }
    const out = h.th.flatMap((q, i): Job[] => (q[2] === T_WAIT || q[2] === T_GROUND ? [{ key: `bone${i}`, x: q[0], y: q[1], work: true }] : []));
    nearFirst(p, out);
    if (!out.length) { const w = h.th.flatMap((q, i): Job[] => (q[2] === WORN ? [{ key: `hunt${i}`, x: q[0], y: q[1], near: 50 }] : [])); if (!p.bot || h.party === 1) return nearFirst(p, w); }
    if (v[7] <= 0 || h.party === 1) return out;
    const jaw: Job = { key: 'jaw', ...JAW_BAR, work: true };
    return p.bot ? [jaw, ...out] : [...out, jaw];
  },
  anchor: () => ({ x: 640, y: 430, r: 190 }),
  danger: (v, x, y) => v.v[7] > 0 && v.v[7] < 1.3 && v.v[8] <= 0 && y < 325 && Math.abs(x - 640) < 240,
  goal: (v) => { const c = v.carrying(v.mySlot); return c >= 0 ? `The ${NAMES[c]}. Find the hole that is the same shape` : v.v[7] > 0 && v.v[7] < 3 && v.v[8] <= 0 ? 'It is about to bite. Hang on the jaw, or stand back!' : v.th.some((q) => q[2] === WORN) ? 'The dead are wearing the rest. Knock them down' : null; },
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    const bits = v.v[0], clock = v.v[7], awake = clock > 0, held = v.v[8] > 0, shake = awake && clock < 1.3 && !held ? Math.sin(t * 60) * 4 : 0, shut = home(v).length >= 6;
    if (!shut) gateBody(g, t, awake, shake, held, bits);
    if (awake && clock < 1.5 && !held) { g.fillStyle(0xff4a3a, 0.16 + 0.12 * Math.sin(t * 20)); g.fillRect(410, 254, 460, 66); g.lineStyle(3.5, 0xff6a4a, 0.9); g.strokeRect(410, 254, 460, 66); }
    if (awake && !shut) { // The bar that works the jaw. Somebody's thigh, once.
      const y = JAW_BAR.y - (held ? 26 : 46 + Math.sin(t * 3) * 5); post(g, JAW_BAR.x, JAW_BAR.y - 8, 62, 0xd8ccb0, true); hi.lineStyle(13, INK, 1); hi.lineBetween(JAW_BAR.x - 78, 226, JAW_BAR.x + 24, y); hi.lineStyle(8, 0xf0e6cc, 1); hi.lineBetween(JAW_BAR.x - 78, 226, JAW_BAR.x + 24, y); for (const s of [-5, 5]) { hi.fillStyle(INK, 1); hi.fillCircle(JAW_BAR.x + 26, y + s, 9); hi.fillStyle(0xf0e6cc, 1); hi.fillCircle(JAW_BAR.x + 26, y + s, 6.6); }
      ring(JAW_BAR.x, JAW_BAR.y + 6, 38, held ? 0x8affb0 : 0xffd070); if (!held) arrow(JAW_BAR.x, JAW_BAR.y - 92 + Math.sin(t * 6) * 6, Math.PI / 2, 0xffd070); bar(JAW_BAR.x, JAW_BAR.y + 32, 60, clamp01(clock / 10), clock < 2 ? 0xff5a4a : 0xf0e6cc);
    }
    v.th.forEach((q, i) => {
      if (q[2] === T_WAIT) {
        const k = v.v[1 + i], [x, y] = q; g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + 12, 84, 34); fillPts(g, wobble(x, y + 10, 38, 15, 0, i * 3, 0.12), 0x4a3a30, 1); boneShape(g, i, x, y - 4 - k * 14, 0.95, 0.25 * Math.sin(i * 5), 0xe8dcc0); fillPts(g, wobble(x, y + 17, 35, 11, 0, i * 3 + 1, 0.14), 0x6a5444, 1); for (let n = 0; n < 6; n++) { g.fillStyle(0x86705c, 1); g.fillCircle(x - 26 + n * 10, y + 13 + (n % 3) * 4, 3.4); }
        ring(x, y + 8, 38, 0xffd070); arrow(x, y - 54 + Math.sin(t * 5 + i) * 5, Math.PI / 2, 0xffd070);
      } else if (q[2] === WORN) { boneShape(hi, i, q[0], q[1] - 38 + Math.sin(t * 7 + i) * 2, 0.95, Math.sin(t * 5 + i) * 0.16, 0xfff0c0); ring(q[0], q[1] + 12, 34, 0xff8a5a); arrow(q[0], q[1] - 88 + Math.sin(t * 6) * 6, Math.PI / 2, 0xff8a5a); } else if (q[2] === 6) { fillPts(g, wobble(q[0], q[1] + 10, 38, 15, 0, i * 3, 0.12), 0x4a3a30, 1); fillPts(g, wobble(q[0], q[1] + 6, 32, 11, 0, i * 3, 0.12), 0x6a5444, 1); const w = Math.sin(t * 9 + i * 3) > 0.7 ? 2 : 0; for (let n = 0; n < 6; n++) { g.fillStyle(0x86705c, 1); g.fillCircle(q[0] - 24 + n * 9.6, q[1] + 4 + (n % 3) * 4 - (n % 2 ? w : 0), 3.4); } } else if (q[2] === T_GROUND) { g.fillStyle(0x000000, 0.35); g.fillEllipse(q[0], q[1] + 12, 60, 18); boneShape(g, i, q[0], q[1], 1, Math.sin(t * 3) * 0.05, 0xf4ead0); ring(q[0], q[1] + 6, 34, 0x8affb0); } else if (q[2] === T_CARRIED) boneShape(hi, i, q[0], q[1] - 50, 1.05, Math.sin(t * 6) * 0.08, 0xfff6dc);
    });
    if (v.carrying(v.mySlot) >= 0) for (let n = 0; n < 6; n++) if (!(bits & (1 << NICHE[n]))) ring(nicheAt(n).x, 266, 25, 0xffd070);
  },
  onFx: (kind, [x, y]) => kind === 'yes' ? { ms: 800, paint: ({ hi }, k) => { hi.lineStyle(5 * (1 - k), 0x8affc0, 1 - k); hi.strokeRoundedRect(x - 30 - k * 24, y - 38 - k * 24, 60 + k * 48, 76 + k * 48, 12); spray(hi, x, y + 20, k, 60, 10, 0x8affc0); } }
    : kind === 'no' ? { ms: 420, paint: ({ hi }, k) => { hi.lineStyle(8 * (1 - k), 0xff5a4a, 1); hi.lineBetween(x - 18, y - 18, x + 18, y + 18); hi.lineBetween(x + 18, y - 18, x - 18, y + 18); } }
      : kind === 'clack' ? { ms: 480, paint: ({ hi }, k) => { hi.fillStyle(0xfff0d0, 0.5 * (1 - k)); hi.fillRect(410, 244, 460, 10 + 70 * k); for (let i = 0; i < 12; i++) spray(hi, 440 + i * 36, 268, k, 30, 4, 0xe8dcc0); } } : { ms: 460, paint: ({ hi }, k) => spray(hi, x, y, k, 54, 11, 0x8a7460) },
});
const home = (v: View): number[] => [0, 1, 2, 3, 4, 5].filter((i) => ((v.v[0] ?? 0) & (1 << i)) !== 0);

/** One bone, centred. The same drawing makes the hole it goes in: `c` INK, no shine. */
function boneShape(g: G, kind: number, x: number, y: number, s: number, a: number, c: number, hole = false): void {
  const co = Math.cos(a) * s, si = Math.sin(a) * s, P = (px: number, py: number): Pt => ({ x: x + px * co - py * si, y: y + px * si + py * co }), hiC = mixC(c, 0xffffff, 0.5);
  const dot = (px: number, py: number, r: number, col: number, o: number): void => { const q = P(px, py); g.fillStyle(col, 1); g.fillCircle(q.x, q.y, r * s + o); };
  const bar_ = (x1: number, y1: number, x2: number, y2: number, w: number, col: number, o: number): void => { const p = P(x1, y1), q = P(x2, y2); g.lineStyle(w * s + o * 2, col, 1); g.lineBetween(p.x, p.y, q.x, q.y); g.fillStyle(col, 1); g.fillCircle(p.x, p.y, w * s * 0.5 + o); g.fillCircle(q.x, q.y, w * s * 0.5 + o); };
  const arc = (px: number, py: number, r: number, a0: number, a1: number, w: number, col: number, o: number): void => { const pts: Pt[] = []; for (let i = 0; i <= 14; i++) { const q = a0 + ((a1 - a0) * i) / 14; pts.push(P(px + Math.cos(q) * r, py + Math.sin(q) * r)); } g.lineStyle(w * s + o * 2, col, 1); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const q of pts) g.lineTo(q.x, q.y); g.strokePath(); for (const q of [pts[0], pts[14]]) { g.fillStyle(col, 1); g.fillCircle(q.x, q.y, w * s * 0.5 + o); } };
  for (const pass of hole ? [0] : [0, 1]) {
    const col = pass ? c : hole ? c : INK, o = pass ? 0 : hole ? 0 : 2.6;
    if (kind === 0) { dot(0, -5, 18, col, o); bar_(-7, 13, 7, 13, 12, col, o); } else if (kind === 1) { dot(0, 11, 11, col, o); for (const [i, l] of [[-2, 20], [-1, 27], [0, 29], [1, 26]] as const) bar_(i * 7 + 3, 8, i * 9 + 3, 8 - l, 5.4, col, o); bar_(8, 12, 21, 1, 5.6, col, o); } else if (kind === 2) { arc(-6, 0, 24, -1.75, 1.75, 7, col, o); arc(-12, 0, 13, -1.7, 1.7, 5.5, col, o); } else if (kind === 3) { bar_(0, -18, 0, 18, 9, col, o); for (const q of [-1, 1]) for (const e of [-1, 1]) dot(q * 6, e * 23, 7.6, col, o); } else if (kind === 4) { arc(0, -8, 20, 0.05, 3.09, 10, col, o); for (const q of [-1, 1]) bar_(q * 20, -8, q * 22, -21, 8, col, o); } else { dot(-14, -6, 13, col, o); dot(14, -6, 13, col, o); bar_(-9, 4, 0, 16, 11, col, o); bar_(9, 4, 0, 16, 11, col, o); }
  }
  if (hole) return;
  if (kind === 0) { for (const q of [-7, 7]) dot(q, -3, 5.2, INK, 0); dot(0, 5, 2, INK, 0); for (const q of [-5, 0, 5]) bar_(q, 12, q, 17, 1.6, INK, 0); dot(-7, -14, 5, hiC, 0); } else if (kind === 1) { dot(-3, 9, 4, hiC, 0); for (const i of [-2, -1, 0, 1]) dot(i * 8 + 3, -4, 1.6, INK, 0); } else if (kind === 2) arc(-6, -1, 24, -1.5, -0.2, 2, hiC, 0); else if (kind === 3) { bar_(-2, -15, -2, 13, 2, hiC, 0); } else if (kind === 4) { for (let i = 0; i < 6; i++) bar_(-14 + i * 5.6, 2, -14 + i * 5.6, -4, 3.4, 0xffffff, 0); } else { dot(-14, -5, 5.5, INK, 0); dot(14, -5, 5.5, INK, 0); dot(-18, -14, 4, hiC, 0); dot(10, -14, 4, hiC, 0); }
}
/** The gate: ribs, knuckles, and six holes. It has a face, and the face is above the middle. */
export function gateBody(g: G, t: number, awake: boolean, sh: number, held: boolean, bits: number): void {
  const x0 = 410, w = 460, y0 = 112, y1 = 252; g.fillStyle(0x000000, 0.45); g.fillEllipse(640, y1 + 8, w * 1.06, 34);
  g.fillStyle(INK, 1); g.fillRoundedRect(x0 - 5 + sh, y0 - 4, w + 10, y1 - y0 + 8, 14); g.fillStyle(0x6a5a50, 1); g.fillRoundedRect(x0 + sh, y0, w, y1 - y0, 11); g.fillStyle(0x857264, 1); g.fillRect(x0 + 5 + sh, y0 + 3, w - 10, 9);
  for (let i = 0; i < 24; i++) { const x = x0 + 12 + i * 19 + sh; g.fillStyle(INK, 1); g.fillCircle(x, y0 - 2, 10.5); g.fillStyle(i % 2 ? 0xe8dcc0 : 0xd0c2a2, 1); g.fillCircle(x, y0 - 2, 8.4); for (const s of [-3, 3]) { g.fillStyle(INK, 1); g.fillCircle(x + s, y0 - 2, 2); } }
  for (let n = 0; n < 6; n++) { const x = nicheAt(n).x + sh, i = NICHE[n], done = (bits & (1 << i)) !== 0; g.fillStyle(INK, 1); g.fillRoundedRect(x - 32, 130, 64, 78, 14); g.fillStyle(done ? 0x2f6a54 : 0x9a8672, 1); g.fillRoundedRect(x - 28, 134, 56, 70, 11); if (done) { g.fillStyle(0x7affc0, 0.16 + 0.08 * Math.sin(t * 3 + n)); g.fillRoundedRect(x - 28, 134, 56, 70, 11); boneShape(g, i, x, 170, 0.92, 0, 0xfff6dc); } else { boneShape(g, i, x + 1.5, 172, 1.02, 0, 0xc4b09a, true); boneShape(g, i, x, 170, 1, 0, 0x18100e, true); } }
  const open = awake ? (held ? 15 : 9 + Math.sin(t * 5) * 6) : 2; // Its teeth, along the bottom.
  g.fillStyle(0x240c10, 1); g.fillRect(x0 + 8 + sh, 214, w - 16, 34); for (let i = 0; i < 22; i++) { const x = x0 + 12 + i * 20 + sh; g.fillStyle(0xf4ead0, 1); g.fillTriangle(x, 213, x + 17, 213, x + 8.5, 231 - open * 0.45); g.fillStyle(0xd8c8a4, 1); g.fillTriangle(x + 10, 251, x + 27, 251, x + 18.5, 232 + open * 0.6); }
  for (const s of [-1, 1]) { const x = 640 + s * (w / 2 + 14); g.fillStyle(INK, 1); g.fillRoundedRect(x - 18, 92, 36, 168, 8); g.fillStyle(0xd8ccb0, 1); g.fillRoundedRect(x - 14, 96, 28, 160, 6); for (let i = 0; i < 6; i++) { g.fillStyle(i % 2 ? 0xb8a888 : 0xf0e6cc, 1); g.fillEllipse(x, 110 + i * 27, 32, 13); } g.fillStyle(awake ? 0x7affc0 : 0x5a5048, 1); g.fillCircle(x, 90, 9); }
  if (awake) eyes(g, 640 + sh, 121, 8, 1.57 + Math.sin(t) * 0.6, 0xc8ffe0, 0x103020, 1.6);
}

// ── 7. Sugar at the crack ────────────────────────────────────────────

const POT: Pt = { x: 650, y: 262 }, BELLOWS: Pt = { x: 770, y: 290 }, BUTT: Pt = { x: 716, y: 160 }, SPOUT: Pt = { x: 540, y: 330 };
const SPAN = { x0: 462, x1: 358, y: 350 };
const band = (v: View): [number, number] => ((v.v[2] ?? 0) < 0.5 ? [0.5, 0.74] : [0.62, 0.82]);
const inBand = (v: View): boolean => { const [a, b] = band(v); return v.v[0] >= a && v.v[0] <= b; };
/** v: [how hot, how hard the fire is, bridge laid 0–1, spout held open (s), boiling over (s), bellows going (s), water going (s), half said]. */
export const sugar: Script = wild({
  name: 'hold the sugar at the crack',
  crew: 3,
  begin: (h) => { h.v.push(0.2, 0.5, 0, 0, 0, 0, 0, 0); h.sfx('bubble', 0.7); },
  tick: (h) => {
    const v = h.v, solo = h.party === 1;
    for (const i of [3, 5, 6]) v[i] = Math.max(0, v[i] - h.dt);
    v[1] = clamp01(v[1] + (v[5] > 0 ? 0.42 : h.party === 2 ? -0.04 : -0.055) * h.dt);
    v[0] = clamp01(v[0] + ((v[1] - 0.42) * (h.party < 3 ? 0.13 : 0.19) - (v[6] > 0 ? 0.3 : 0)) * h.dt);
    if (v[4] > 0) v[4] = Math.max(0, v[4] - h.dt);
    if (v[0] > 0.96 && v[4] <= 0) { // Over the top.
      v[4] = 2.4; v[0] = 0.72; v[1] = 0.4; v[2] = Math.max(0, v[2] - 0.06); h.fx('over', POT.x, POT.y); h.sfx('sizzle', 1); h.sfx('splash', 0.7);
      for (const p of h.people) { const d = dist(p, POT); if (d < 124) { h.hurt(p.id, 20); h.shove(p.id, ((p.x - POT.x) / (d || 1)) * 500, ((p.y - POT.y) / (d || 1)) * 500); } } h.smite(POT.x, POT.y, 124, 90);
      h.say('It has boiled over! Water BEFORE it goes red, not after!', 'Confectioner Brittle');
    }
    if (inBand(h) && v[3] > 0) { v[2] = Math.min(1, v[2] + h.dt / (solo ? 20 : h.party === 2 ? 14 : 19)); if (h.rnd() < h.dt * 1.2) h.sfx('crystal-chime', 0.25); }
    if (v[2] >= 0.5 && !v[7]) { v[7] = 1; h.sfx('ice-shatter', 0.5); h.summon(GARDENER); h.say('Halfway! The far end hangs on nothing, so it has to be HARD crack now. Hotter. Thinner line. Do not breathe on it.', 'Confectioner Brittle'); }
    h.progress(v[2]);
    if (v[2] >= 1) { h.sfx('crystal-chime', 1); h.done(); }
  },
  focus: (v, _who, see) => { see(0, BELLOWS.x, BELLOWS.y, 'Pump the bellows', v.v[1], 66); see(1, BUTT.x, BUTT.y, 'Pour in water', 0, 60); see(2, SPOUT.x, SPOUT.y, inBand(v) ? 'Tip the glass out' : v.v[0] < band(v)[0] ? 'Not hot enough to pour' : 'Too hot to pour', v.v[2], 62); },
  use: (h, key) => {
    const v = h.v;
    if (key === 0) { if (v[5] <= 0) h.sfx('gust', 0.35); v[5] = 0.25; } else if (key === 1) { if (v[6] <= 0) { h.sfx('sizzle', 0.6); h.fx('steam', POT.x, POT.y - 40); } v[6] = 0.2; } else { if (v[3] <= 0) h.sfx('stretch', 0.3); v[3] = h.party === 1 ? 6 : h.party === 2 ? 1.5 : 0.4; }
  },
  jobs: (h, p) => {
    const v = h.v, [a, b] = band(h), mid = (a + b) / 2, on = (q: Pt): boolean => dist(p, q) < 60 && p.hold, soon = v[0] + (v[1] - 0.42) * 0.6;
    const cool: Job = { key: 'cool', ...BUTT, work: true }, heat: Job = { key: 'heat', ...BELLOWS, work: true }, pour: Job = { key: 'pour', ...SPOUT, work: true };
    if (h.party === 1) return v[0] > b - (on(BUTT) ? 0.13 : 0.03) ? [cool] : v[1] < (on(BELLOWS) ? 0.72 : 0.46) && v[0] < mid ? [heat] : [pour];
    const needCool = soon > b - (on(BUTT) ? 0.08 : 0), needHeat = !needCool && (v[0] < mid - 0.02 ? v[1] < (on(BELLOWS) ? 0.8 : 0.6) : v[1] < (on(BELLOWS) ? 0.5 : 0.4));
    const stand = (j: Job, w: boolean): Job => ({ ...j, work: w });
    if (h.party === 2 && p.bot) return needCool ? [cool] : [stand(heat, needHeat)]; // Two of you: one pours, one runs between the fire and the water.
    return p.bot ? [stand(cool, needCool), stand(heat, needHeat), pour] : [pour, stand(heat, needHeat), stand(cool, needCool)];
  },
  anchor: () => ({ x: 680, y: 400, r: 150 }),
  danger: (v, x, y) => v.v[0] > 0.9 && Math.hypot(x - POT.x, y - POT.y) < 100,
  goal: (v) => { const [a, b] = band(v), s = v.v[0]; return s > b ? 'Too hot! Water!' : s < a ? 'Too cool. Bellows!' : v.v[3] > 0 ? 'Pouring. Keep it exactly there' : 'That is the crack! Tip the spout!'; },
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const [heat, fire, laid] = v.v, [lo, hiB] = band(v), ok = inBand(v), col = heat < lo ? 0xf4d8a0 : ok ? 0xffb03a : 0xd8481a, pour = ok && v.v[3] > 0 && laid < 1;
    glass(g, laid, t);
    // Hearth, pot.
    g.fillStyle(0x000000, 0.4); g.fillEllipse(POT.x, POT.y + 28, 172, 54); for (let i = 0; i < 9; i++) { const a = i * 0.698; g.fillStyle(INK, 1); g.fillEllipse(POT.x + Math.cos(a) * 62, POT.y + 24 + Math.sin(a) * 20, 38, 24); g.fillStyle(i % 2 ? 0xf0a8c0 : 0xf8dce4, 1); g.fillEllipse(POT.x + Math.cos(a) * 62, POT.y + 22 + Math.sin(a) * 20, 32, 18); }
    blaze(g, POT.x, POT.y + 30, 96, 20 + fire * 66, t, 8);
    g.fillStyle(INK, 1); g.fillEllipse(POT.x, POT.y - 22, 124, 92); g.fillStyle(0xb8682e, 1); g.fillEllipse(POT.x, POT.y - 22, 117, 85); g.fillStyle(0xe0935a, 1); g.fillEllipse(POT.x - 26, POT.y - 24, 34, 48); g.fillStyle(0xffd0a0, 0.8); g.fillEllipse(POT.x - 32, POT.y - 32, 10, 24); g.fillStyle(INK, 1); g.fillEllipse(POT.x, POT.y - 56, 128, 38); g.fillStyle(0xd07c40, 1); g.fillEllipse(POT.x, POT.y - 58, 121, 32); g.fillStyle(mixC(col, 0x401000, 0.3), 1); g.fillEllipse(POT.x, POT.y - 56, 106, 24); g.fillStyle(col, 1); g.fillEllipse(POT.x, POT.y - 57, 98, 19);
    for (let i = 0; i < 9; i++) { const u = (t * (0.5 + heat * 1.7) + i * 0.37) % 1, bx = POT.x - 42 + ((i * 37) % 84), r = (2 + heat * 7) * Math.sin(u * 3.14); g.fillStyle(mixC(col, 0xffffff, 0.45), 0.95); g.fillEllipse(bx, POT.y - 58 + ((i * 13) % 12) - 5, r * 2, r * 1.4); }
    if (heat > hiB) for (let i = 0; i < 5; i++) { const u = (t * 1.5 + i / 5) % 1; air.fillStyle(0xff8a4a, 0.5 * (1 - u)); air.fillCircle(POT.x - 40 + i * 20, POT.y - 60 - u * 54, 7 + u * 12); }
    if (heat > 0.88) { g.lineStyle(5, 0xff3a2a, 0.6 + 0.4 * Math.sin(t * 16)); g.strokeEllipse(POT.x, POT.y, 236, 180); }
    // The spout: a long copper gutter down to the bank.
    const tip = v.v[3] > 0 ? 7 : 0; hi.lineStyle(20, INK, 1); hi.lineBetween(POT.x - 52, POT.y - 44, SPAN.x0 + 12, SPAN.y - 32 + tip); hi.lineStyle(14, 0xb8682e, 1); hi.lineBetween(POT.x - 52, POT.y - 44, SPAN.x0 + 12, SPAN.y - 32 + tip); hi.lineStyle(7, pour ? 0xffd070 : 0x6a3414, 1); hi.lineBetween(POT.x - 52, POT.y - 45, SPAN.x0 + 12, SPAN.y - 33 + tip);
    if (pour) { hi.lineStyle(9, 0xffc050, 0.95); hi.lineBetween(SPAN.x0 + 10, SPAN.y - 26, SPAN.x0 + 4, SPAN.y + 6); hi.lineStyle(3, 0xffffff, 0.9); hi.lineBetween(SPAN.x0 + 9, SPAN.y - 26, SPAN.x0 + 3, SPAN.y + 6); }
    post(hi, SPOUT.x - 22, SPOUT.y - 6, 26, 0xa06a3a); handWheel(hi, SPOUT.x + 8, SPOUT.y - 24, 15, v.v[3] > 0 ? 0.6 : 0, 0xe05a80);
    // Bellows: striped, like everything here.
    const sq = v.v[5] > 0 ? Math.abs(Math.sin(t * 8)) : 0.8, bx = BELLOWS.x, by = BELLOWS.y - 22; g.fillStyle(0x000000, 0.35); g.fillEllipse(bx, BELLOWS.y + 6, 96, 24); g.fillStyle(INK, 1); g.fillTriangle(bx - 72, by + 8, bx - 14, by - 26 * sq - 5, bx - 14, by + 25); g.fillEllipse(bx + 8, by, 74, 34 + 28 * sq); for (let i = 0; i < 5; i++) { g.fillStyle(i % 2 ? 0xffffff : 0xe05a80, 1); g.fillEllipse(bx + 8, by, 68 - i * 13, (30 + 28 * sq) * (1 - i * 0.04)); } g.fillStyle(0xc8843a, 1); g.fillTriangle(bx - 66, by + 7, bx - 16, by - 14 * sq, bx - 16, by + 20); g.fillStyle(0x7a4a2a, 1); g.fillRoundedRect(bx - 28, by - 17 - 15 * sq, 84, 8, 4); g.fillRoundedRect(bx - 28, by + 9 + 14 * sq, 84, 8, 4);
    // Water butt.
    const wx = BUTT.x + 46, wy = BUTT.y - 6; g.fillStyle(0x000000, 0.35); g.fillEllipse(wx, wy + 22, 58, 18); g.fillStyle(INK, 1); g.fillRoundedRect(wx - 25, wy - 30, 50, 52, 9); g.fillStyle(0x9a6a40, 1); g.fillRoundedRect(wx - 22, wy - 27, 44, 46, 7); for (const q of [-11, 0, 11]) { g.fillStyle(0x6a4426, 1); g.fillRect(wx + q, wy - 24, 2, 40); } for (const q of [-16, 8]) { g.fillStyle(0x8a929a, 1); g.fillRect(wx - 23, wy + q, 46, 5); } g.fillStyle(INK, 1); g.fillEllipse(wx, wy - 28, 48, 16); g.fillStyle(0x58b0e0, 1); g.fillEllipse(wx, wy - 28, 42, 12); g.fillStyle(0xd0f0ff, 0.8); g.fillEllipse(wx - 7 + Math.sin(t * 2) * 3, wy - 30, 16, 4);
    if (v.v[6] > 0) for (let i = 0; i < 7; i++) { const u = (t * 2.4 + i / 7) % 1; hi.fillStyle(0x8ad8ff, 0.9); hi.fillCircle(BUTT.x - 8 - u * 44 + Math.sin(i) * 7, BUTT.y - 6 + u * 46 - Math.sin(u * 3.1) * 22, 4.5); }
    // The glass: where it is, and where it has to be.
    const X = 700, Y0 = 414, W = 236, x = X - W / 2; air.fillStyle(INK, 0.9); air.fillRoundedRect(x - 8, Y0 - 13, W + 16, 26, 13); for (let i = 0; i < 24; i++) { const k = i / 24; air.fillStyle(k + 0.021 < lo ? mixC(0x5a88b8, 0xf4d8a0, k / lo) : k <= hiB ? 0x6ae07a : mixC(0xf08a3a, 0xc81a10, (k - hiB) / (1 - hiB)), 1); air.fillRect(x + (W * i) / 24, Y0 - 7, W / 24 + 0.6, 14); }
    air.lineStyle(3, 0xffffff, 0.95); air.strokeRoundedRect(x + W * lo, Y0 - 9.5, W * (hiB - lo), 19, 4); const nx = x + W * heat; air.fillStyle(INK, 1); air.fillTriangle(nx - 12, Y0 - 28, nx + 12, Y0 - 28, nx, Y0 - 3); air.fillStyle(ok ? 0x8affb0 : 0xffffff, 1); air.fillTriangle(nx - 8, Y0 - 25.5, nx + 8, Y0 - 25.5, nx, Y0 - 8); const dir = (fire - 0.42) * 3; if (Math.abs(dir) > 0.15) arrow(nx + Math.sign(dir) * 22, Y0 - 21, dir > 0 ? 0 : Math.PI, 0xffe0a0);
    if (laid >= 1) return;
    const cold = heat < lo + 0.04, hot = heat > hiB - 0.03; ring(BELLOWS.x, BELLOWS.y + 8, 40, cold ? 0xffd070 : 0x7a6a5a); ring(BUTT.x, BUTT.y + 6, 36, hot ? 0x8ad8ff : 0x7a6a5a); ring(SPOUT.x, SPOUT.y + 8, 36, ok ? 0x8affb0 : 0x7a6a5a);
    if (cold) arrow(BELLOWS.x, BELLOWS.y - 78 + Math.sin(t * 6) * 6, Math.PI / 2, 0xffd070); if (hot) arrow(BUTT.x, BUTT.y - 46 + Math.sin(t * 6) * 6, Math.PI / 2, 0x8ad8ff); if (ok && v.v[3] <= 0) arrow(SPOUT.x, SPOUT.y - 66 + Math.sin(t * 6) * 6, Math.PI / 2, 0x8affb0);
  },
  onFx: (kind, [x, y]) => kind === 'over' ? { ms: 1100, paint: ({ g, air }, k) => { fillPts(g, wobble(x, y + 20, 124 * Math.min(1, k * 2.4), 92 * Math.min(1, k * 2.4), k * 4, 3, 0.09), 0xe8781a, 0.8 * (1 - k)); for (let i = 0; i < 12; i++) spray(air, x, y - 40, k, 60 + i * 9, 3, 0xffc050); } } : { ms: 900, paint: ({ air }, k) => { for (let i = 0; i < 9; i++) { air.fillStyle(0xffffff, 0.34 * (1 - k)); air.fillCircle(x - 40 + i * 10, y - k * 80 - (i % 3) * 12, 12 + k * 22); } } },
});
/** Amber glass, laid pane by pane over the caramel. */
function glass(g: G, k: number, t: number): void {
  const { x0, x1, y } = SPAN, n = 7, w = (x0 - x1 + 14) / n;
  for (let i = 0; i < n; i++) {
    const q = clamp01(k * n - i), x = x0 + 7 - i * w; if (q <= 0) { g.lineStyle(2.5, 0xffe0a0, 0.35 + 0.15 * Math.sin(t * 3 + i)); g.strokeRect(x - w + 2, y - 30, w - 4, 60); continue; }
    g.fillStyle(0x3a0c04, 0.55); g.fillRect(x - w * q, y + 26, w * q, 12); g.fillStyle(INK, 1); g.fillRect(x - w * q - 1.5, y - 33, w * q + 3, 66); g.fillStyle(i % 2 ? 0xffb84a : 0xffa030, 1); g.fillRect(x - w * q, y - 30, w * q, 60); g.fillStyle(0xffe8a8, 0.85); g.fillTriangle(x - w * q, y - 30, x, y - 30, x - w * q, y - 4); g.fillStyle(0xffffff, 0.7); g.fillRect(x - w * q + 2, y - 27, Math.max(0, w * q - 5), 3); g.fillStyle(0xd8701a, 1); g.fillRect(x - w * q, y + 24, w * q, 6);
  }
}
