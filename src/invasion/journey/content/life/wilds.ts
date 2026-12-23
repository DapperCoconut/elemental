import { mixC, mulberry, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, type Host, type Job, type Script, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { edgePts, fillPts, post, rope, spray, wobble } from '../kit';
import { creep, eyes, INK, leaf, LEAF, vine } from './art';
import { GARDENER, HOUND } from './dead';
import { nearFirst, plant, wild } from './root';

// ── 3. Stop the mouths ───────────────────────────────────────────────

const MOUTHS: (Pt & { r: number })[] = [{ x: 310, y: 200, r: 44 }, { x: 430, y: 440, r: 44 }, { x: 880, y: 230, r: 44 }, { x: 710, y: 460, r: 44 }, { x: 600, y: 270, r: 74 }];
const need = (h: { party: number }, i: number): number => (i < 4 ? 1 : h.party === 1 ? 2 : h.party === 2 ? 4 : 6);
const REST = 3, IN = 6.4, OUT = 7.4;
const gulping = (v: View, i: number): boolean => { const b = v.v[7 + i] ?? -1; return b >= REST && b < IN; };
/** v: [how many are stopped, how many must be, then for each of five: bodies in it, then for each: where its breath is (−1 stopped or not there yet)]. */
export const mouths: Script = wild({
  name: 'stop the mouths with the dead',
  crew: 1,
  begin: (h) => { h.v.push(0, h.party === 1 ? 3 : 4, 0, 0, 0, 0, 0, 0, 1.2, 2.2, h.party === 1 ? -1 : 0.6, -1); h.tally(0, h.v[1] + need(h, 4)); },
  tick: (h) => {
    const v = h.v;
    for (let i = 0; i < 5; i++) {
      const was = v[7 + i], m = MOUTHS[i];
      if (was < 0) continue;
      v[7 + i] = was + h.dt * (i === 4 ? 0.9 : 1);
      if (was < REST && v[7 + i] >= REST) h.sfx('gust', 0.45);
      if (was < IN && v[7 + i] >= IN) { // And out.
        h.fx('puff', m.x, m.y, m.r); h.sfx('spore', 0.8);
        for (const p of h.people) { const d = dist(p, m); if (d < m.r + 82) { h.hurt(p.id, 11); plant(h, p.id, 0.22); h.shove(p.id, ((p.x - m.x) / (d || 1)) * 480, ((p.y - m.y) / (d || 1)) * 480); } }
      }
      if (v[7 + i] >= OUT) v[7 + i] = 0;
    }
    h.progress((v[0] + Math.min(v[6], need(h, 4))) / (v[1] + need(h, 4)));
  },
  killed: (h, k) => {
    const v = h.v; let best = -1, bd = 1e9;
    for (let i = 0; i < 5; i++) { const d = Math.hypot(k.x - MOUTHS[i].x, k.y - MOUTHS[i].y); if (v[7 + i] >= 0 && d < MOUTHS[i].r + 44 && d < bd) { bd = d; best = i; } }
    if (best < 0) return;
    v[2 + best]++; h.fx('gulp', MOUTHS[best].x, MOUTHS[best].y); h.sfx('slime-splat', 0.7); h.tally(v[0] + v[6], v[1] + need(h, 4));
    if (v[2 + best] < need(h, best)) return;
    v[7 + best] = -1; h.shards(1); h.sfx('bubble', 1);
    if (best === 4) { h.done(); return; }
    v[0]++; h.tally(v[0] + v[6], v[1] + need(h, 4));
    if (v[0] >= v[1]) { v[11] = 0; h.fx('open', MOUTHS[4].x, MOUTHS[4].y); h.sfx('quake', 0.9); h.say('That is the little ones. This is what they were the edges of.'); h.summon(null); h.summon(GARDENER); } else h.say(['It is choking on him. Good. The next!', 'Two stopped. The others are breathing deeper.', 'One more small one!'][v[0] - 1] ?? 'Stopped!');
  },
  focus: (v, _who, see) => MOUTHS.forEach((m, i) => { if (v.v[7 + i] >= 0) see(i, m.x, m.y, gulping(v, i) ? 'It is breathing in. Drop one on it!' : 'Shout down it', 0, m.r + 40); }),
  use: (h, i, p) => { if (h.v[7 + i] >= 0.5 && h.v[7 + i] < REST - 0.2) { h.v[7 + i] = REST; h.fx('shout', p.x, p.y, MOUTHS[i].x, MOUTHS[i].y); h.sfx('screech', 0.5); h.sfx('gust', 0.45); } },
  jobs: (h, p) => { const i = target(h), m = MOUTHS[i]; return m ? [{ key: `shout${i}`, x: m.x + (p.x < m.x ? -1 : 1) * (m.r + 14), y: m.y + 20, work: true, near: 24 }] : []; },
  anchor: (h) => { const m = MOUTHS[target(h)] ?? MOUTHS[4]; return { x: m.x, y: m.y, r: 100 }; },
  lure: (h, k) => { let best: Pt | null = null, bd = 420; for (let i = 0; i < 5; i++) if (gulping(h, i)) { const d = Math.hypot(k.x - MOUTHS[i].x, k.y - MOUTHS[i].y); if (d < bd) { bd = d; best = MOUTHS[i]; } } return best; },
  drift: (v, x, y, who) => { for (let i = 0; i < 5; i++) if (gulping(v, i)) { const m = MOUTHS[i], d = Math.hypot(m.x - x, m.y - y); if (d > 16 && d < m.r + 170) { const f = who < 0 ? 150 : 74; return { x: ((m.x - x) / d) * f, y: ((m.y - y) / d) * f }; } } return null; },
  danger: (v, x, y) => MOUTHS.some((m, i) => v.v[7 + i] > IN - 0.75 && v.v[7 + i] < OUT && Math.hypot(x - m.x, y - m.y) < m.r + 84),
  goal: (v) => (v.v[11] >= 0 ? 'The big one. It will take more than one of them' : null),
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const aim = target(v);
    MOUTHS.forEach((m, i) => {
      const b = v.v[7 + i], fill = v.v[2 + i], shut = b < 0 && fill > 0;
      if (b < 0 && !shut) { if (i === 4 || v.v[1] > i) { fillPts(g, wobble(m.x, m.y, m.r, m.r * 0.66, t, i), 0x2a2a1a, 0.5); for (let n = 0; n < 5; n++) { g.lineStyle(3, 0x0c0a06, 0.7); g.lineBetween(m.x, m.y, m.x + Math.cos(n * 1.3) * m.r, m.y + Math.sin(n * 1.3) * m.r * 0.6); } } return; }
      const inn = gulping(v, i), k = inn ? (b - REST) / (IN - REST) : 0, out = b >= IN, swell = shut ? 0.92 : inn ? 1 + k * 0.24 + Math.sin(t * 26) * 0.012 : out ? 1.14 - (b - IN) * 0.2 : 1 + Math.sin(t * 2 + i) * 0.03, R = m.r * swell;
      // The puffball: a great leathery bag, sunk to its shoulders.
      g.fillStyle(0x000000, 0.4); g.fillEllipse(m.x, m.y + R * 0.5, R * 2.9, R * 1.2); fillPts(g, wobble(m.x, m.y + 4, R * 1.36, R, 0, i * 2, 0.06), INK, 1); fillPts(g, wobble(m.x, m.y, R * 1.29, R * 0.92, 0, i * 2, 0.06), shut ? 0x6a6050 : 0x9a7a5a, 1); fillPts(g, wobble(m.x - R * 0.16, m.y - R * 0.2, R * 0.98, R * 0.6, 0, i * 2, 0.06), shut ? 0x82765e : 0xc8a47a, 1);
      const r = mulberry(i + 40); for (let n = 0; n < 18; n++) { const a = r() * 6.28, q = 0.62 + r() * 0.42; g.fillStyle(0x5a4230, 0.8); g.fillCircle(m.x + Math.cos(a) * R * 1.12 * q, m.y + Math.sin(a) * R * 0.8 * q, 2 + r() * 3.4); }
      const o = shut ? 0.5 : inn ? 0.55 + k * 0.28 : out ? 0.86 : 0.46 + Math.sin(t * 2 + i) * 0.04; // Its lips.
      for (let n = 0; n < 12; n++) { const a = n * 0.524; g.fillStyle(INK, 1); g.fillCircle(m.x + Math.cos(a) * R * o * 1.05, m.y - 4 + Math.sin(a) * R * o * 0.66, R * 0.2); } for (let n = 0; n < 12; n++) { const a = n * 0.524; g.fillStyle(n % 2 ? 0xd86a6a : 0xb84a58, 1); g.fillCircle(m.x + Math.cos(a) * R * o * 1.05, m.y - 5 + Math.sin(a) * R * o * 0.66, R * 0.165); }
      g.fillStyle(0x12060a, 1); g.fillEllipse(m.x, m.y - 4, R * o * 2, R * o * 1.24); g.fillStyle(0x4a1424, 1); g.fillEllipse(m.x, m.y + 2, R * o * 1.4, R * o * 0.7);
      if (shut) { // Somebody's best boots, sticking out.
        for (const s of [-1, 1]) { const w = Math.sin(t * 1.4 + i) * 2; g.fillStyle(INK, 1); g.fillRoundedRect(m.x + s * 11 - 7, m.y - 36 + w, 14, 32, 4); g.fillStyle(0x5a6a7a, 1); g.fillRoundedRect(m.x + s * 11 - 5, m.y - 20 + w, 10, 16, 2); g.fillStyle(0x7a4a2a, 1); g.fillRoundedRect(m.x + s * 11 - 5.5, m.y - 35 + w, 11, 16, 3); g.fillCircle(m.x + s * 15, m.y - 33 + w, 6); }
        return;
      }
      for (let n = 0; n < Math.min(fill, 5); n++) { g.fillStyle(0x6a8a5a, 1); g.fillCircle(m.x - 32 + n * 16, m.y + 6, 9); g.fillStyle(INK, 1); g.fillCircle(m.x - 35 + n * 16, m.y + 4, 1.6); g.fillCircle(m.x - 29 + n * 16, m.y + 4, 1.6); }
      if (inn) for (let n = 0; n < 14; n++) { const u = (t * 1.3 + n / 14) % 1, a = n * 2.4 + u, d = (m.r + 170) * (1 - u) + R * 0.4; hi.lineStyle(2.6, 0xe8f0c0, 0.7 * u); hi.lineBetween(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d * 0.8, m.x + Math.cos(a + 0.08) * (d - 22), m.y + Math.sin(a + 0.08) * (d - 22) * 0.8); }
      if (inn) { hi.lineStyle(4, k > 0.7 ? 0xff6a4a : 0xffe08a, 0.85); hi.strokeEllipse(m.x, m.y, (m.r + 82) * 2 * (1 - k * 0.1), (m.r + 82) * 1.7 * (1 - k * 0.1)); }
      if (out) for (let n = 0; n < 12; n++) { const u = (b - IN), a = n * 0.524; air.fillStyle(n % 2 ? 0xb8c86a : 0x8a9a4a, 0.4 * (1 - u)); air.fillCircle(m.x + Math.cos(a) * (R * 0.4 + u * 110), m.y - 10 + Math.sin(a) * (R * 0.3 + u * 84), 18 + u * 26); }
      if (i === aim) { ring(m.x, m.y, m.r + 22, inn ? 0x8affb0 : 0xffd070); arrow(m.x, m.y - m.r - 34 + Math.sin(t * 5) * 6, Math.PI / 2, inn ? 0x8affb0 : 0xffd070); }
    });
  },
  onFx: (kind, n) => kind === 'gulp' ? { ms: 600, paint: ({ hi }, k) => { spray(hi, n[0], n[1], k, 70, 14, 0xd86a6a); for (let i = 0; i < 6; i++) { hi.fillStyle(0xe8f0c0, 1 - k); hi.fillCircle(n[0] + Math.cos(i) * 20, n[1] - 20 - k * 70 - i * 5, 6 * (1 - k)); } } }
    : kind === 'puff' ? { ms: 1300, paint: ({ air }, k) => { for (let i = 0; i < 18; i++) { const a = i * 0.35, d = (n[2] + 80) * Math.min(1, k * 2.6) * (0.5 + (i % 4) * 0.17); air.fillStyle(i % 3 ? 0xa8b85a : 0xd8e08a, 0.34 * (1 - k)); air.fillCircle(n[0] + Math.cos(a) * d, n[1] + Math.sin(a) * d * 0.8, 16 + k * 26); } } }
      : kind === 'shout' ? { ms: 450, paint: ({ hi }, k) => { const a = Math.atan2(n[3] - n[1], n[2] - n[0]); for (let i = 0; i < 3; i++) { hi.lineStyle(4, 0xffffff, 1 - k); hi.beginPath(); hi.arc(n[0], n[1], 20 + i * 15 + k * 30, a - 0.5, a + 0.5); hi.strokePath(); } } }
        : { ms: 900, paint: ({ hi }, k) => spray(hi, n[0], n[1], k, 180, 26, 0x6a5038) },
});
/** The one to be getting on with. */
function target(v: { v: number[] }): number { if (v.v[11] >= 0) return 4; for (let i = 0; i < 4; i++) if (v.v[7 + i] >= 0) return i; return 4; }

// ── 4. Timber ────────────────────────────────────────────────────────

const TREE: Pt = { x: 600, y: 512 }, AXES: Pt[] = [{ x: 512, y: 530 }, { x: 688, y: 530 }], GUYS: Pt[] = [{ x: 300, y: 330 }, { x: 900, y: 330 }];
const GULLY = { y: 578, h: 84 }, FALL = 2.3;
/** What one stroke takes out of her. */
const CHOP = (party: number): number => (party < 3 ? 0.026 : 0.019);
const lane = (x: number, y: number): boolean => Math.abs(x - TREE.x) < 58 && y > 470;
/** v: [cut 0–1, whose stroke (0 left, 1 right), lean −1–1, axe stuck ×2 (s), swing ×2 (s), wind, seconds since it went (0: standing), strokes this side, pull ×2 (s), how long each has just held on ×2]. */
export const timber: Script = wild({
  name: 'two axes, stroke and stroke about',
  crew: 3,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0); },
  tick: (h) => {
    const v = h.v;
    for (const i of [3, 4, 5, 6, 10, 11]) v[i] = Math.max(0, v[i] - h.dt);
    if (v[8] > 0) {
      const was = v[8]; v[8] += h.dt;
      if (was < 1.7 && v[8] >= 1.7) { h.sfx('quake', 1); h.fx('crash', TREE.x, 640); for (const p of h.people) if (lane(p.x, p.y)) { h.hurt(p.id, 55); h.shove(p.id, p.x < TREE.x ? -620 : 620, 0); } h.smite(TREE.x, 520, 60, 200); h.smite(TREE.x, 640, 70, 200); }
      if (v[8] >= FALL) h.done();
      return;
    }
    // Past halfway it starts to think about which way.
    if (v[0] > 0.4) {
      if (h.rnd() < h.dt / 4.5) { v[7] = v[7] > 0 ? -1 : 1; h.sfx('stretch', 0.6); }
      v[2] += v[7] * h.dt * (h.party === 1 ? 0.045 : h.party === 2 ? 0.06 : 0.1) + v[2] * h.dt * 0.04;
      v[2] += (v[11] > 0 ? 0.36 : 0) * h.dt - (v[10] > 0 ? 0.36 : 0) * h.dt;
      if (Math.abs(v[2]) >= 1) { v[0] = Math.max(0.4, v[0] - 0.12); v[2] = Math.sign(v[2]) * 0.35; v[3] = v[4] = 2; h.sfx('quake', 0.6); h.fx('sit', TREE.x, TREE.y); h.say('It has sat back down on the axes! Somebody get on the ropes!'); }
    }
    h.progress(v[0]);
    if (v[0] >= 1) { v[8] = 0.01; h.sfx('stretch', 1); h.say('TIMBER! Out of the way! Out of the way!', 'Tapper Resinia'); }
  },
  focus: (v, _who, see) => {
    if (v.v[8] > 0) return;
    AXES.forEach((a, i) => see(i, a.x, a.y, v.v[3 + i] > 0 ? 'It is stuck' : v.v[1] === i ? 'SWING!' : 'Wait for the other axe', v.v[0], 62));
    if (v.v[0] > 0.4) GUYS.forEach((a, i) => see(2 + i, a.x, a.y, i ? 'Haul it to the right' : 'Haul it to the left', 0, 70));
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key >= 2) { v[8 + key] = h.party === 1 ? 1.6 : h.party === 2 ? 0.9 : 0.3; if (h.rnd() < h.dt * 1.6) h.sfx('stretch', 0.25); return; }
    v[12 + key] += h.dt; // Hold on, and it swings itself, slowly.
    if (v[3 + key] > 0 || !(p.tap || v[12 + key] > (h.party === 1 ? 0.62 : 0.95))) return;
    if (v[1] !== key) { if (p.tap && !p.bot && v[5 + key] <= 0) { v[3 + key] = 0.9; h.sfx('ui-denied', 0.4); } return; }
    v[12 + key] = 0; v[5 + key] = 0.34; v[9]++; v[0] = Math.min(1, v[0] + CHOP(h.party));
    if (v[9] >= (h.party === 1 ? 4 : 1)) { v[1] = 1 - key; v[9] = 0; v[13 - key] = h.party === 1 ? 0 : 0.35; }
    h.sfx('drum-hit', 0.7); h.fx('chip', key ? 628 : 572, 508, key);
    for (const [k, s] of [[0.2, 'That is the way! One, and the other. One, and the other.'], [0.42, 'She is leaning. She will come down on us. Two ropes, back there: keep her straight!'], [0.8, 'Nearly through! Nobody stand SOUTH of it!']] as const) if (v[0] >= k && v[0] - CHOP(h.party) < k) { h.say(s, 'Tapper Resinia'); h.summon(null); if (k > 0.4) h.summon(GARDENER); }
  },
  jobs: (h, p) => {
    const v = h.v;
    if (v[8] > 0) return lane(p.x, p.y + 20) ? [{ key: `clear${p.id}`, x: p.x < TREE.x ? 470 : 730, y: 500, all: true }] : [];
    const on = GUYS.findIndex((a, i) => v[10 + i] > 0 && dist(p, a) < 60), worst = v[2] > 0 ? 0 : 1, bad = Math.abs(v[2]);
    const pull = v[0] > 0.4 && (bad > (h.party === 1 ? 0.6 : 0.38) || (on >= 0 && on === worst && bad > 0.06));
    const axes = AXES.map((a, i): Job => ({ key: `axe${i}`, ...a, work: v[3 + i] <= 0 }));
    const out: Job[] = pull ? [{ key: `guy${worst}`, ...GUYS[worst], work: true }] : [];
    if (h.party === 1) return pull ? out : [axes[v[1]]];
    if (p.bot || on >= 0) return [...out, ...nearFirst(p, axes)];
    return [...nearFirst(p, axes), ...out];
  },
  anchor: () => ({ x: 600, y: 400, r: 190 }),
  walls: (v) => ((v.v[8] ?? 0) >= FALL - 0.1 ? [{ x: 0, y: GULLY.y, w: TREE.x - 52, h: GULLY.h }, { x: TREE.x + 52, y: GULLY.y, w: 1200, h: GULLY.h }] : [{ x: 0, y: GULLY.y, w: 1200, h: GULLY.h }, { x: 574, y: 480, w: 52, h: 48 }]),
  danger: (v, x, y) => v.v[8] > 0 && v.v[8] < FALL && lane(x, y),
  goal: (v) => (v.v[8] > 0 ? 'Stand clear!' : Math.abs(v.v[2]) > 0.5 ? `She is going over to the ${v.v[2] > 0 ? 'right' : 'left'}. Haul the ${v.v[2] > 0 ? 'left' : 'right'} rope!` : null),
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const [cut, turn, lean] = v.v, fell = v.v[8], k = fell > 0 ? clamp01(fell / 1.7) ** 2 : 0;
    gully(g, t);
    if (fell > 0 && fell < 1.75) { g.fillStyle(0xff4a3a, 0.18 + 0.14 * Math.sin(t * 20)); g.fillRect(TREE.x - 58, 470, 116, 270); g.lineStyle(4, 0xff6a4a, 0.9); g.strokeRect(TREE.x - 58, 470, 116, 270); }
    // The stump, and the cut in it.
    g.fillStyle(0x000000, 0.4); g.fillEllipse(TREE.x, TREE.y + 14, 120, 38); for (let i = 0; i < 7; i++) { const a = 0.2 + i * 0.46; g.fillStyle(INK, 1); g.fillEllipse(TREE.x + Math.cos(a) * 38, TREE.y + 6 + Math.sin(a) * 15, 40, 20); g.fillStyle(0xd8d0c0, 1); g.fillEllipse(TREE.x + Math.cos(a) * 38, TREE.y + 4 + Math.sin(a) * 15, 34, 15); }
    g.fillStyle(INK, 1); g.fillRect(TREE.x - 37, TREE.y - 22, 74, 32); g.fillStyle(0xe8e2d4, 1); g.fillRect(TREE.x - 34, TREE.y - 20, 68, 28); g.fillStyle(0xbab0a0, 1); g.fillRect(TREE.x + 14, TREE.y - 20, 20, 28); for (let i = 0; i < 4; i++) { g.fillStyle(0x2a2420, 0.9); g.fillRect(TREE.x - 30 + i * 17, TREE.y - 8 + ((i * 7) % 12), 11, 3); }
    if (fell >= 1.7) { g.fillStyle(INK, 1); g.fillEllipse(TREE.x, TREE.y - 21, 76, 26); g.fillStyle(0xf0d0a0, 1); g.fillEllipse(TREE.x, TREE.y - 22, 70, 21); g.lineStyle(2, 0xc89a68, 1); for (const q of [54, 36, 18]) g.strokeEllipse(TREE.x, TREE.y - 22, q, q * 0.3); lying(g); return; }
    const L = hi, sway = lean * 0.17 + Math.sin(t * 1.4) * 0.006, H = 356 * (1 - k * 1.32), top: Pt = { x: TREE.x + Math.sin(sway) * 356, y: TREE.y - 26 - H }, at = (u: number): Pt => ({ x: TREE.x + (top.x - TREE.x) * u, y: TREE.y - 26 + (top.y - TREE.y + 26) * u });
    // Up it goes: white bark, black eyes, and a head of copper leaves.
    const slab = (w0: number, w1: number, c: number, dx = 0): void => fillPts(L, [{ x: TREE.x - w0 + dx, y: TREE.y - 26 }, { x: top.x - w1 + dx, y: top.y }, { x: top.x + w1 + dx, y: top.y }, { x: TREE.x + w0 + dx, y: TREE.y - 26 }], c, 1);
    slab(37, 17, INK); slab(33.5, 14, 0xe8e2d4); fillPts(L, [{ x: TREE.x + 12, y: TREE.y - 26 }, { x: top.x + 4, y: top.y }, { x: top.x + 14, y: top.y }, { x: TREE.x + 33.5, y: TREE.y - 26 }], 0xbab0a0, 1);
    const r = mulberry(77); for (let i = 0; i < 22; i++) { const q = at(r() * 0.8), w = 30 * (1 - (TREE.y - q.y) / 900); L.fillStyle(0x2a2420, 0.85); L.fillEllipse(q.x - w + r() * w * 2, q.y, 6 + r() * 15, 2.6 + r() * 2.6); }
    const face = at(0.3); eyes(L, face.x, face.y, 7, Math.atan2(v.me.y - face.y, v.me.x - face.x), 0xfff4d0, 0x4a2a10, 1.1); L.fillStyle(INK, 1); L.fillEllipse(face.x, face.y + 18, 14, 5 + cut * 11); if (Math.abs(lean) > 0.5) { L.lineStyle(3, INK, 1); L.lineBetween(face.x - 16, face.y - 13, face.x - 4, face.y - 10); L.lineBetween(face.x + 4, face.y - 10, face.x + 16, face.y - 13); }
    if (k < 0.6) for (let i = 0; i < 34; i++) { const a = i * 2.4, q = Math.sqrt(i / 34) * 128, px = top.x + Math.cos(a) * q * 1.25, py = top.y + 6 + Math.sin(a) * q * 0.6 + Math.sin(t * 1.5 + i) * 2; leaf(L, px, py, a + Math.sin(t * 2 + i) * 0.2, 19 + (i % 4) * 3, [0xd8862a, 0xb85a24, 0xe8b03a, 0xa8482a][i % 4], 0.8); }
    for (let i = 0; i < 4; i++) { const u = (t * 0.22 + i / 4) % 1; leaf(air, top.x + Math.sin(i * 4 + u * 6) * 120, top.y + 20 + u * 320, u * 9 + i, 11, [0xd8862a, 0xe8b03a][i % 2], Math.sin(u * Math.PI)); }
    // The two cuts, meeting.
    for (const s of [-1, 1]) { const d = 6 + cut * 25; hi.fillStyle(INK, 1); hi.fillTriangle(TREE.x + s * 38, TREE.y - 38, TREE.x + s * 38, TREE.y - 10, TREE.x + s * (36 - d), TREE.y - 24); hi.fillStyle(0xf0d0a0, 1); hi.fillTriangle(TREE.x + s * 36, TREE.y - 34, TREE.x + s * 36, TREE.y - 14, TREE.x + s * (37 - d), TREE.y - 24); }
    if (fell > 0) return;
    AXES.forEach((a, i) => {
      const s = i ? 1 : -1, sw = v.v[5 + i] / 0.34, stuck = v.v[3 + i] > 0, hx = TREE.x + s * (34 + (1 - (stuck ? 1 : sw)) * 34), hy = TREE.y - 26 - (stuck ? 0 : (1 - sw) * 26), bx = a.x + s * 2, by = a.y - 20;
      hi.lineStyle(9, INK, 1); hi.lineBetween(bx, by, hx, hy); hi.lineStyle(5, 0xa87848, 1); hi.lineBetween(bx, by, hx, hy); hi.fillStyle(INK, 1); hi.fillTriangle(hx - s * 17, hy - 13, hx - s * 15, hy + 15, hx + s * 7, hy + 2); hi.fillStyle(0xc0ccd6, 1); hi.fillTriangle(hx - s * 14, hy - 9, hx - s * 12, hy + 11, hx + s * 4, hy + 2); hi.fillStyle(0xb83a2a, 1); hi.fillRect(hx - 5, hy - 5, 10, 11);
      const mine = turn === i && !stuck; ring(a.x, a.y + 10, 32, stuck ? 0xff6a4a : mine ? 0x8affb0 : 0x6a7a6a); if (mine) arrow(a.x, a.y - 62 + Math.sin(t * 9) * 7, Math.PI / 2, 0x8affb0);
    });
    if (cut > 0.4) {
      GUYS.forEach((p, i) => { post(g, p.x, p.y, 42, 0x6a4a30, true); const q = at(0.62), on = v.v[10 + i] > 0; rope(hi, { x: p.x, y: p.y - 26 }, { x: q.x, y: q.y }, on ? 0xffe0a0 : 0xc8a874, 4, on ? 0.99 : 0.72, t); const want = i ? lean < -0.3 : lean > 0.3; if (want) { ring(p.x, p.y, 38, 0xffd070); arrow(p.x, p.y - 68 + Math.sin(t * 7) * 6, Math.PI / 2, 0xffd070); } });
      air.fillStyle(0x0a0c08, 0.8); air.fillRoundedRect(TREE.x - 92, TREE.y + 32, 184, 18, 9); air.fillStyle(0xff5a3a, 0.7); air.fillRoundedRect(TREE.x - 88, TREE.y + 36, 30, 10, 5); air.fillRoundedRect(TREE.x + 58, TREE.y + 36, 30, 10, 5); air.fillStyle(0x6ad06a, 0.8); air.fillRect(TREE.x - 22, TREE.y + 36, 44, 10); air.fillStyle(0xffffff, 1); air.fillTriangle(TREE.x + lean * 84 - 7, TREE.y + 28, TREE.x + lean * 84 + 7, TREE.y + 28, TREE.x + lean * 84, TREE.y + 47);
    }
  },
  onFx: (kind, n) => kind === 'chip' ? { ms: 480, paint: ({ hi }, k) => { const s = n[2] ? 1 : -1; for (let i = 0; i < 9; i++) { const u = k * (0.6 + (i % 4) * 0.2); hi.fillStyle(i % 2 ? 0xf0d0a0 : 0xe8e2d4, 1 - k); hi.fillRect(n[0] + s * u * (40 + i * 8), n[1] - Math.sin(u * 3.1) * (30 + i * 5) + u * 24, 8, 4.5); } } }
    : kind === 'crash' ? { ms: 1100, paint: ({ hi, air }, k) => { for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1; air.fillStyle(0xa89878, 0.4 * (1 - k)); air.fillCircle(n[0] + s * (50 + k * 130 * (0.5 + (i % 5) * 0.14)), 500 + i * 12, 14 + k * 30); leaf(hi, n[0] + s * (30 + k * 170), 480 + i * 13 - Math.sin(k * 3) * 60, k * 8 + i, 14, [0xd8862a, 0xe8b03a][i % 2], 1 - k); } } }
      : { ms: 600, paint: ({ hi }, k) => spray(hi, n[0], n[1], k, 90, 16, 0xe8e2d4) },
});
/** The root-gully: a long way down, and something is moving about in it. */
function gully(g: G, t: number): void {
  const y0 = GULLY.y, y1 = GULLY.y + GULLY.h, edge = (y: number, s: number): Pt[] => { const p: Pt[] = []; for (let x = -20; x <= 1220; x += 40) p.push({ x, y: y + Math.sin(x * 0.031 + s) * 7 + Math.sin(x * 0.083 + s) * 4 }); return p; };
  const a = edge(y0 - 3, 1), b = edge(y1 + 2, 4), poly = (dy0: number, dy1: number, c: number, al: number): void => fillPts(g, [...a.map((p) => ({ x: p.x, y: p.y + dy0 })), ...[...b].reverse().map((p) => ({ x: p.x, y: p.y + dy1 }))], c, al);
  poly(-6, 6, 0x1a140c, 1); poly(0, 0, 0x5a4028, 1); poly(16, 0, 0x2e2014, 1); poly(32, -3, 0x120c0a, 1); poly(48, -6, 0x060406, 1);
  for (let i = 0; i < 20; i++) { const x = i * 63 + 14; vine(g, creep({ x, y: y0 + 2 }, { x: x + Math.sin(i * 3) * 34, y: y0 + 34 + (i % 4) * 12 }, t * 0.5, i, 8, 12), 5 + (i % 3) * 2, [0x6a4c30, 0x4a3422, 0x3e5a2a][i % 3], { thorns: i % 3 === 2, leaves: i % 3 === 2 ? 3 : 0 }); }
  for (let i = 0; i < 7; i++) if (Math.sin(t * 0.9 + i * 2.3) > 0.1) { const x = 90 + i * 172; for (const s of [-5, 5]) { g.fillStyle(0xb8ff6a, 0.75); g.fillCircle(x + s + Math.sin(t * 0.3 + i) * 20, y1 - 18, 2.4); } }
  edgePts(g, [...a, { x: 1240, y: y0 - 60 }, { x: -40, y: y0 - 60 }], 0.01, 0, 0); g.lineStyle(4, 0x7a9a4a, 0.8); g.beginPath(); a.forEach((p, i) => (i ? g.lineTo(p.x, p.y - 5) : g.moveTo(p.x, p.y - 5))); g.strokePath();
}
/** Down, and across. You could drive a cart over it, if the cart were narrow and the horse brave. */
function lying(g: G): void {
  const x = TREE.x, y0 = 506, y1 = 706; g.fillStyle(0x000000, 0.4); g.fillRect(x - 50, y0 + 12, 112, y1 - y0);
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 50, y0, 100, y1 - y0, 12); g.fillStyle(0xbab0a0, 1); g.fillRoundedRect(x - 46, y0 + 3, 92, y1 - y0 - 6, 10); g.fillStyle(0xe8e2d4, 1); g.fillRoundedRect(x - 40, y0 + 3, 66, y1 - y0 - 6, 10); g.fillStyle(0xfaf6ec, 1); g.fillRoundedRect(x - 26, y0 + 5, 26, y1 - y0 - 10, 8);
  const r = mulberry(31); for (let i = 0; i < 26; i++) { g.fillStyle(0x2a2420, 0.85); g.fillEllipse(x - 38 + r() * 76, y0 + 12 + r() * (y1 - y0 - 24), 3 + r() * 3, 7 + r() * 13); }
  for (let i = 0; i < 9; i++) leaf(g, x - 70 + ((i * 53) % 140), y1 - 6 + (i % 3) * 9, i * 1.3, 22, [0xd8862a, 0xb85a24, 0xe8b03a][i % 3]);
  for (const s of [-1, 1]) { g.lineStyle(12, INK, 1); g.lineBetween(x + s * 44, y0 + 60, x + s * 86, y0 + 40); g.lineStyle(7, 0xd8d0c0, 1); g.lineBetween(x + s * 44, y0 + 60, x + s * 86, y0 + 40); }
}

// ── 5. The hare ──────────────────────────────────────────────────────

const PEN = { x: 560, y: 512, rx: 196, ry: 106 };
const onLoop = (a: number): Pt => ({ x: PEN.x + Math.cos(a) * PEN.rx, y: PEN.y + Math.sin(a) * PEN.ry });
const SNARES: Pt[] = [0.35, 1.4, 2.45, 3.5, 4.55, 5.6].map(onLoop);
const PACK = [5, 5, 6, 7];
/** v: [hounds caught, how many there are, who is the hare, how long they have been it (s), till the next hound (s), horn blown, then six snares (0 sprung … 1 set)]. */
export const hare: Script = wild({
  name: 'be the hare, and run them through the snares',
  crew: 2,
  begin: (h) => { h.v.push(0, PACK[h.party - 1] ?? 8, h.people.find((p) => !p.bot)?.id ?? 0, 0, 2.2, 0, 1, 1, 0, 1, 1, 0); h.tally(0, h.v[1]); h.sfx('beast-transform', 0.6); },
  tick: (h) => {
    const v = h.v, pack = h.husks.filter((k) => k.variant.id === HOUND), want = Math.min(v[1] - v[0], h.party === 1 ? 1 : v[5] ? 3 : 2);
    v[3] += h.dt; v[4] -= h.dt;
    if (pack.length < want && v[4] <= 0) { h.summon(HOUND); v[4] = 3; }
    if (!h.person(v[2]) || v[3] > 17) pass(h);
    for (const k of pack) SNARES.forEach((s, i) => {
      if (v[6 + i] < 1 || Math.hypot(k.x - s.x, k.y - s.y) > (h.party === 1 ? 50 : 38) || k.hp <= 0) return;
      v[6 + i] = 0; v[0]++; h.tally(v[0], v[1]); h.fx('caught', s.x, s.y); h.sfx('trap-snap', 0.9); h.sfx('whistle', 0.5); h.shards(1); k.takeForeignDamage(k.maxHp * 40);
      if (v[0] === v[1] >> 1) { v[5] = 1; h.sfx('train-horn', 0.8); h.say('That was a horn. He has let the rest of them off the leash.'); h.summon(null); pass(h); }
    });
    h.progress(v[0] / v[1]);
    if (v[0] >= v[1]) h.done();
  },
  // Caught, the scent goes on to somebody else.
  bitten: (h, p) => { if (p.id !== h.v[2] || h.v[3] < 1.6 || !h.husks.some((k) => k.variant.id === HOUND && Math.hypot(k.x - p.x, k.y - p.y) < 74)) return; plant(h, p.id, 0.06); if (h.party > 1) { pass(h); h.say('Got you! The scent has gone to somebody else!'); } },
  focus: (v, _who, see) => SNARES.forEach((s, i) => { if (v.v[6 + i] < 1) see(i, s.x, s.y, 'Set the snare again', v.v[6 + i], 62); }),
  use: (h, i, p) => { if (h.v[6 + i] >= 1) return; h.v[6 + i] = Math.min(1, h.v[6 + i] + (h.dt / (h.party === 1 ? 0.8 : 1.3)) * p.rate); if (h.v[6 + i] >= 1) h.sfx('trap-set', 0.7); },
  jobs: (h, p) => {
    const v = h.v, open = SNARES.flatMap((s, i): Job[] => (v[6 + i] < 1 ? [{ key: `set${i}`, ...s, work: true }] : []));
    const near = h.husks.some((k) => k.variant.id === HOUND && dist(k, p) < 230);
    if (h.party === 1 && open.length > 2 && !near) return nearFirst(p, open);
    if (p.id === v[2]) { const a = Math.atan2((p.y - PEN.y) / PEN.ry, (p.x - PEN.x) / PEN.rx) + 0.42; return [{ key: `run${p.id}`, ...onLoop(a), near: 8, all: true }]; }
    return nearFirst(p, open);
  },
  anchor: () => ({ x: PEN.x, y: PEN.y - 20, r: 150 }),
  lure: (h, k) => (k.variant.id === HOUND ? h.whereIs(h.v[2]) : null),
  speed: (v, who) => (who === v.v[2] ? 1.24 : 1),
  goal: (v) => (v.v[2] === v.mySlot ? 'YOU are the hare. Run them over the set snares!' : 'Set the snares. Leave the hounds to the hare'),
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const me = v.v[2] === v.mySlot;
    // The run: beaten earth, and which way round.
    for (let i = 0; i < 40; i++) { const q = onLoop((i / 40) * 6.283 + t * 0.12), a = (i / 40) * 6.283 + t * 0.12 + Math.PI / 2; g.fillStyle(me ? 0xffe08a : 0xc8b888, me ? 0.55 : 0.26); g.fillEllipse(q.x, q.y, 9, 5); if (i % 5 === 0) { const d = Math.atan2(Math.sin(a) * PEN.ry, Math.cos(a) * PEN.rx); g.fillTriangle(q.x + Math.cos(d) * 13, q.y + Math.sin(d) * 13, q.x + Math.cos(d + 2.4) * 10, q.y + Math.sin(d + 2.4) * 10, q.x + Math.cos(d - 2.4) * 10, q.y + Math.sin(d - 2.4) * 10); } }
    SNARES.forEach((s, i) => {
      const k = v.v[6 + i], set = k >= 1, bend = set ? 1 : k;
      g.fillStyle(0x000000, 0.35); g.fillEllipse(s.x, s.y + 6, 70, 26); for (let n = 0; n < 7; n++) leaf(g, s.x - 24 + n * 8, s.y + 8 + (n % 3) * 4, n * 1.3, 11, n % 2 ? 0x8a7a34 : 0x6a8a3a);
      // A bent hazel, and a loop of wire.
      const top: Pt = { x: s.x + 42 - bend * 26, y: s.y - 74 + bend * 34 }, pole: Pt[] = []; for (let n = 0; n <= 8; n++) { const u = n / 8; pole.push({ x: s.x + 34 + (top.x - s.x - 34) * u * u + Math.sin(u * 3.1) * bend * 12, y: s.y + 4 + (top.y - s.y - 4) * u }); }
      vine(hi, pole, 6, 0x7a5a34, { thorns: false, leaves: 3 });
      if (set) { hi.lineStyle(2, 0xd8d0c0, 0.9); hi.lineBetween(top.x, top.y, s.x, s.y - 6); g.lineStyle(6, INK, 1); g.strokeEllipse(s.x, s.y + 4, 44, 19); g.lineStyle(3, 0xf0e0b0, 1); g.strokeEllipse(s.x, s.y + 4, 44, 19); g.lineStyle(2, 0xffffff, 0.35 + 0.3 * Math.sin(t * 5 + i)); g.strokeEllipse(s.x, s.y + 4, 56, 26); } else { const w = Math.sin(t * 5 + i) * 7; hi.lineStyle(3, 0xd8d0c0, 1); hi.strokeEllipse(top.x + w, top.y + 22, 13, 20); hi.lineBetween(top.x, top.y, top.x + w, top.y + 12); if (!me) { ring(s.x, s.y + 6, 34, 0xffd070); arrow(s.x, s.y - 94 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); } if (k > 0) bar(s.x, s.y - 22, 48, k, 0xffd070); }
    });
    const q = v.whereIs(v.v[2]);
    if (q) { // Ears. They are not yours, and they do not come off.
      for (const s of [-1, 1]) { const fl = Math.sin(t * 13 + s) * 3, ex = q.x + s * 10, tip: Pt = { x: ex + s * 9 + fl, y: q.y - 62 }; hi.lineStyle(17, INK, 1); hi.lineBetween(ex, q.y - 22, tip.x, tip.y); hi.fillStyle(INK, 1); hi.fillCircle(tip.x, tip.y, 8.5); hi.lineStyle(12, 0xd8c0a0, 1); hi.lineBetween(ex, q.y - 22, tip.x, tip.y); hi.fillStyle(0xd8c0a0, 1); hi.fillCircle(tip.x, tip.y, 6); hi.lineStyle(5, 0xf0909a, 1); hi.lineBetween(ex, q.y - 26, ex + (tip.x - ex) * 0.85, q.y - 56); }
      hi.fillStyle(INK, 1); hi.fillCircle(q.x, q.y + 25, 9); hi.fillStyle(0xffffff, 1); hi.fillCircle(q.x, q.y + 25, 6.6); g.lineStyle(4, 0xff5a5a, 0.8); g.strokeEllipse(q.x, q.y + 8, 66 + Math.sin(t * 8) * 6, 46 + Math.sin(t * 8) * 4);
      for (let i = 0; i < 6; i++) { const u = (t * 0.9 + i / 6) % 1; air.fillStyle(0xff8a7a, 0.28 * (1 - u)); air.fillCircle(q.x + Math.sin(i * 3 + t) * 20, q.y - u * 30, 5 + u * 13); }
    }
  },
  onFx: (kind, n) => kind === 'pass' ? { ms: 700, paint: ({ hi }, k) => { const u = clamp01(k * 1.5), x = n[0] + (n[2] - n[0]) * u, y = n[1] + (n[3] - n[1]) * u - Math.sin(u * 3.1) * 70; for (let i = 0; i < 5; i++) { hi.fillStyle(0xff8a7a, (1 - k) * 0.6); hi.fillCircle(x - (n[2] - n[0]) * 0.03 * i, y + i * 3, 12 - i * 2); } } }
    : { ms: 900, paint: ({ hi }, k) => { // Whisked up by one leg.
      const y = n[1] - Math.sin(Math.min(1, k * 1.6) * 1.57) * 80 + Math.sin(k * 20) * 6 * (1 - k), x = n[0] + 20 * k; hi.lineStyle(3, 0xf0e0b0, 1 - k * 0.7); hi.lineBetween(n[0] + 42, n[1] - 84, x, y - 14);
      hi.fillStyle(INK, 1 - k * 0.8); hi.fillCircle(x, y, 22); hi.fillStyle(0x5e4a36, 1 - k * 0.8); hi.fillCircle(x, y, 19); hi.fillStyle(0xffe08a, 1 - k * 0.8); hi.fillCircle(x - 6, y + 4, 4); hi.fillCircle(x + 6, y + 4, 4); spray(hi, n[0], n[1], k, 70, 10, mixC(LEAF, 0xffffff, 0.3)); } },
});
function pass(h: Host): void {
  const from = h.whereIs(h.v[2]), next = h.people.filter((p) => p.id !== h.v[2]).sort((a, b) => ((a.id - h.v[2] + 40) % 40) - ((b.id - h.v[2] + 40) % 40))[0]; h.v[3] = 0;
  if (!next) return;
  if (from) h.fx('pass', from.x, from.y, next.x, next.y);
  h.v[2] = next.id; h.sfx('dash', 0.5); if (!next.bot) h.say('The scent is on you now. RUN.');
}
