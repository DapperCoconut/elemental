import { mixC, type G } from '../../../../isles/art/IsleArt';
import type { Husk } from '../../../Husk';
import { clamp01, dist, type Host, type Job, type Person, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, T_WAIT, type Pt } from '../../JourneyTypes';
import { fillPts, post, spray, wobble } from '../kit';
import { bee, blaze, creep, eyes, hedge, INK, leaf, LEAF, log, rose, smoke, tangle, vine } from './art';
import { BRIAR, B_BURN, B_HP, B_PODS, favourite, GARDENER, PODS } from './dead';
import { addPods, inSmoke, nearFirst, paintPods, plant, podDanger, podFx, rooted, throwPod, tickPods, wild } from './root';

const MISS = 'Wendeline Burrows';

// ── 8. The swarm follows the queen ───────────────────────────────────

const HIVE: Pt = { x: 190, y: 330 };
const BLOOMS: Pt[] = [{ x: 440, y: 210 }, { x: 580, y: 540 }, { x: 860, y: 200 }, { x: 1060, y: 400 }, { x: 760, y: 420 }];
const SOLO = [0, 4, 3], Q_PODS = 14, FED = 4.4;
const inPlay = (v: { v: number[] }, i: number): boolean => ((v.v[13] ?? 0) & (1 << i)) !== 0 && v.v[3 + i] > 0;
/** v: [swarm x, swarm y, scattered (s), five blooms (1 whole … 0 eaten), petals held open ×5 (s), which are awake (bits), then pods]. th[0]: the Queen. */
export const queen: Script = wild({
  name: 'carry the queen and the bees will come',
  crew: 2,
  begin: (h) => { h.v.push(HIVE.x, HIVE.y - 30, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, h.party === 1 ? 1 : 3); addPods(h, 3); h.th.push([HIVE.x, HIVE.y + 34, T_GROUND, 0]); h.tally(0, h.party === 1 ? 3 : 5); },
  tick: (h) => {
    const v = h.v, q = h.th[0], n = h.party === 1 ? 3 : 5;
    for (let i = 8; i < 13; i++) v[i] = Math.max(0, v[i] - h.dt);
    // They go where she goes, and round any smoke. Carry HER through it and they lose her.
    const s = Math.hypot(q[0] - v[0], q[1] - v[1]) < 190 ? inSmoke(h, q[0], q[1]) : -1;
    if (s >= 0 && v[2] <= 0) { v[2] = 3.2; h.fx('scatter', v[0], v[1]); h.sfx('drone-buzz', 0.8); h.say('Not through the SMOKE! It puts them to sleep! Give them a minute.', MISS); }
    if (v[2] > 0) { v[2] = Math.max(0, v[2] - h.dt); if (v[2] <= 0) { v[0] = HIVE.x; v[1] = HIVE.y - 30; } } else {
      const dx = q[0] - v[0], dy = q[1] - 26 - v[1], d = Math.hypot(dx, dy), go = Math.min(d, 175 * h.dt); if (d > 8) { v[0] += (dx / d) * go; v[1] += (dy / d) * go; }
      if (Math.floor(h.age * 2) !== Math.floor((h.age - h.dt) * 2)) h.smite(v[0], v[1], 68, 17);
      if (h.rnd() < h.dt * 0.5) h.sfx('drone-buzz', 0.2);
    }
    let eaten = 0;
    BLOOMS.forEach((b, i) => {
      if (!((v[13] >> i) & 1)) return;
      if (v[3 + i] <= 0) { eaten++; return; }
      const near = v[2] <= 0 && Math.hypot(v[0] - b.x, v[1] - b.y) < 82;
      if (h.party === 1 && near) v[8 + i] = 0.3;
      if (!near || v[8 + i] <= 0) return;
      const was = v[3 + i]; v[3 + i] = Math.max(0, was - h.dt / (h.party === 1 ? FED * 1.7 : FED));
      if (v[3 + i] > 0) return;
      eaten++; h.fx('gone', b.x, b.y); h.sfx('bloom', 0.9); h.shards(2);
      if (eaten === (n === 3 ? 1 : 2)) { v[13] = n === 3 ? SOLO.reduce((a, k) => a | (1 << k), 0) : 31; h.sfx('vine-grow', 0.9); h.summon(GARDENER); h.say('The rest have noticed. They spit, dears, when they are frightened. Keep moving!', MISS); } else if (eaten < n) h.say(['', 'Every last petal. Good girls. Next!', '', 'They will be too fat to fly.', 'One more. Come on, my ladies.'][eaten] || 'Next one!', MISS);
    });
    h.tally(eaten, n);
    h.progress((BLOOMS.reduce((a, _, i) => a + ((v[13] >> i) & 1 ? 1 - v[3 + i] : 0), 0)) / n);
    tickPods(h, Q_PODS, 3, 15, 0.2);
    if (eaten >= (n === 3 ? 1 : 2) && h.rnd() < h.dt / (h.party === 1 ? 5 : 2.9)) { const p = h.people[Math.floor(h.rnd() * h.people.length)], b = BLOOMS.findIndex((_, i) => inPlay(h, i)); if (p && b >= 0) throwPod(h, Q_PODS, 3, p.x, p.y); }
    if (eaten >= n) h.done();
  },
  focus: (v, _who, see) => { const q = v.th[0]; if (q?.[2] === T_GROUND) see(0, q[0], q[1], 'Carry the Queen', 0, 64); BLOOMS.forEach((b, i) => { if (inPlay(v, i) && v.carrying(_who) < 0) see(1 + i, b.x, b.y, v.v[8 + i] > 0 ? 'Hold its petals open' : 'Prise it open', 1 - v.v[3 + i], 80); }); },
  use: (h, key, p) => { if (key === 0) { if (h.carrying(p.id) < 0) { h.take(0, p.id); h.sfx('drone-buzz', 0.5); } return; } if (h.v[7 + key] <= 0) h.sfx('stretch', 0.35); h.v[7 + key] = 0.4; },
  jobs: (h, p) => {
    const q = h.th[0], i = aim(h), b = BLOOMS[i];
    if (!b) return [];
    if (h.carrying(p.id) === 0) { const y = b.y + 58; return [{ key: `bring${i}`, x: b.x + 34, y, near: 16, all: true }]; }
    const held: Job = { key: `prise${i}`, x: b.x - 52, y: b.y + 26, work: true };
    if (q[2] === T_GROUND) return [{ key: 'queen', x: q[0], y: q[1], work: true }, ...(h.party > 1 ? [held] : [])];
    return h.party > 1 ? [held] : [];
  },
  anchor: (h) => ({ x: h.v[0], y: h.v[1] + 40, r: 150 }),
  danger: (v, x, y) => podDanger(v, Q_PODS, 3, x, y),
  goal: (v) => { const i = aim(v), b = BLOOMS[i], here = b && Math.hypot(v.v[0] - b.x, v.v[1] - b.y) < 90; return v.v[2] > 0 ? 'The smoke has scattered them. Wait for them' : here && v.v[8 + i] <= 0 && v.v[3 + i] > 0 ? 'The bees are here. Somebody prise it open!' : null; },
  paint: (p) => {
    const { g, hi, air, v, t, ring, arrow, bar } = p, q = v.th[0], target = aim(v), near = v.v[2] <= 0;
    skep(g, HIVE.x, HIVE.y - 6, t);
    BLOOMS.forEach((b, i) => {
      const awake = ((v.v[13] >> i) & 1) !== 0, k = v.v[3 + i], open = v.v[8 + i] > 0 ? 1 : 0;
      if (!awake) { tangle(g, b.x, b.y + 4, 34, 22, t * 0.2, i + 2, { loops: 4, c: 0x4a5a2a }); return; }
      if (k <= 0) { for (let n = 0; n < 8; n++) leaf(g, b.x + Math.cos(n * 0.8) * 26, b.y + 8 + Math.sin(n * 0.8) * 14, n * 0.8, 17, 0x8a7a4a); vine(g, creep({ x: b.x - 14, y: b.y + 10 }, { x: b.x + 22, y: b.y - 12 }, 0, i, 10, 8), 6, 0x7a6a44); return; }
      strangler(g, b.x, b.y, t, i, open, k, Math.atan2(v.me.y - b.y, v.me.x - b.x));
      if (i === target) { ring(b.x, b.y + 12, 58, open ? 0x8affb0 : 0xffd070); arrow(b.x, b.y - 88 + Math.sin(t * 5) * 6, Math.PI / 2, open ? 0x8affb0 : 0xffd070); }
      if (k < 1) bar(b.x, b.y - 68, 62, 1 - k, 0xffd24a);
    });
    if (q) { // Her Majesty, in a box with a handle.
      const up = q[2] === T_CARRIED ? 46 : 8, l = q[2] === T_CARRIED ? hi : g, x = q[0], y = q[1] - up; l.fillStyle(0x000000, 0.3); l.fillEllipse(x, q[1] + 8, 40, 13); l.fillStyle(INK, 1); l.fillRoundedRect(x - 19, y - 15, 38, 31, 6); l.fillStyle(0xd8a050, 1); l.fillRoundedRect(x - 16, y - 12, 32, 25, 4); l.fillStyle(0x3a220c, 1); l.fillRoundedRect(x - 12, y - 8, 24, 17, 3); l.lineStyle(3.4, 0x8a5a24, 1); l.beginPath(); l.arc(x, y - 13, 10, Math.PI, 0); l.strokePath();
      l.fillStyle(0xffc428, 1); l.fillEllipse(x, y + 1, 17, 10); l.fillStyle(0x241808, 1); l.fillRect(x + 1, y - 3, 2, 8); l.fillRect(x + 5, y - 2, 2, 6); l.fillStyle(0xffe888, 1); l.fillTriangle(x - 9, y - 3, x - 2, y - 3, x - 8, y - 9); l.fillTriangle(x - 8, y - 3, x - 1, y - 3, x - 3, y - 9); l.lineStyle(1.6, 0x8a5a24, 1); for (const s of [-6, 0, 6]) l.lineBetween(x + s, y - 8, x + s, y + 9);
      if (q[2] === T_GROUND) { ring(x, q[1] + 6, 32, 0xffe070); arrow(x, q[1] - 58 + Math.sin(t * 5) * 6, Math.PI / 2, 0xffe070); }
    }
    const [sx, sy] = v.v, busy = target >= 0 && Math.hypot(sx - BLOOMS[target].x, sy - BLOOMS[target].y) < 82 && v.v[8 + target] > 0; // Eleven thousand, less the ones not pictured.
    if (near) { hi.fillStyle(0xffd24a, 0.1); hi.fillEllipse(sx, sy, 130, 96); for (let i = 0; i < 46; i++) { const a = t * (1.5 + (i % 5) * 0.4) * (i % 2 ? 1 : -1) + i * 1.9, r = (14 + ((i * 29) % 50)) * (busy ? 0.72 : 1), c = busy ? BLOOMS[target] : { x: sx, y: sy }; bee(i % 3 ? hi : air, c.x + Math.cos(a) * r * 1.15, c.y + Math.sin(a * 1.3) * r * 0.75 - 6, t + i, 0.95 + (i % 3) * 0.14); } } else for (let i = 0; i < 22; i++) { const u = 1 - v.v[2] / 3.2, a = i * 2.4; bee(air, sx + (HIVE.x - sx) * u + Math.cos(a + t * 3) * (90 + i * 3) * Math.sin(u * 3.1), sy + (HIVE.y - 30 - sy) * u + Math.sin(a + t * 3) * 80 * Math.sin(u * 3.1), t + i); }
    const src = BLOOMS.findIndex((_, i) => inPlay(v, i) && i !== target); paintPods(p, Q_PODS, 3, BLOOMS[src >= 0 ? src : Math.max(0, target)]);
  },
  onFx: (kind, n) => podFx(kind, n) ?? (kind === 'gone' ? { ms: 1000, paint: ({ hi }, k) => { for (let i = 0; i < 20; i++) { const a = i * 0.314, d = 20 + 120 * k; leaf(hi, n[0] + Math.cos(a) * d, n[1] + Math.sin(a) * d * 0.7 - Math.sin(k * 3.1) * 40, a + k * 6, 13, i % 2 ? 0xc83a6a : LEAF, 1 - k); } } } : { ms: 500, paint: ({ hi }, k) => { hi.lineStyle(5 * (1 - k), 0xffe070, 1 - k); hi.strokeCircle(n[0], n[1], 30 + k * 110); } }),
});
/** The nearest one still standing to wherever the Queen is. */
function aim(v: { v: number[]; th: View['th'] }): number { const q = v.th[0]; let best = -1, bd = 1e9; BLOOMS.forEach((b, i) => { if (!inPlay(v, i)) return; const d = Math.hypot(b.x - (q?.[0] ?? 0), b.y - (q?.[1] ?? 0)) - (v.v[3 + i] < 1 ? 160 : 0); if (d < bd) { bd = d; best = i; } }); return best; }
function skep(g: G, x: number, y: number, t: number): void {
  g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + 24, 92, 26); for (const s of [-28, 28]) { g.fillStyle(INK, 1); g.fillRect(x + s - 5, y + 8, 10, 20); g.fillStyle(0x7a5230, 1); g.fillRect(x + s - 3, y + 8, 6, 18); } g.fillStyle(INK, 1); g.fillRoundedRect(x - 42, y + 3, 84, 11, 4); g.fillStyle(0x9a6a3c, 1); g.fillRoundedRect(x - 39, y + 5, 78, 7, 3);
  for (let i = 0; i < 6; i++) { const w = 64 - i * i * 1.9; g.fillStyle(INK, 1); g.fillEllipse(x, y - i * 11, w + 5, 19); g.fillStyle(i % 2 ? 0xd8a848 : 0xe8bc5c, 1); g.fillEllipse(x, y - i * 11 - 1, w, 15); g.fillStyle(0xffe09a, 0.7); g.fillEllipse(x - w * 0.18, y - i * 11 - 4, w * 0.45, 4); } g.fillStyle(0x2a1808, 1); g.fillEllipse(x, y - 4, 17, 14);
  for (let i = 0; i < 5; i++) bee(g, x + Math.cos(t * 2 + i * 1.3) * (26 + i * 5), y - 26 + Math.sin(t * 2.7 + i) * 24, t + i, 0.9);
}
/** A rose with a grip. Petals like shutters. */
function strangler(g: G, x: number, y: number, t: number, seed: number, open: number, k: number, look: number): void {
  for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.2, l = 56 + (i % 3) * 14; vine(g, creep({ x, y: y + 14 }, { x: x + Math.cos(a) * l, y: y + 18 + Math.sin(a) * l * 0.55 }, t, i + seed, 9, 12), 7, i % 2 ? 0x4a3a24 : 0x4a6a2c, { leaves: 3 }); }
  const c = mixC(0x8a1a44, 0x7a6a4a, (1 - k) * 0.7), breathe = 1 + Math.sin(t * 2.3 + seed) * 0.03, n = 8;
  g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + 26, 110, 30); g.fillStyle(INK, 1); g.fillEllipse(x, y + 4, 76 * breathe, 62 * breathe);
  if (open) { g.fillStyle(0x4a0a20, 1); g.fillEllipse(x, y + 2, 60, 46); g.fillStyle(0xffd24a, 1); g.fillEllipse(x, y + 2, 34, 24); for (let i = 0; i < 10; i++) { g.fillStyle(0xfff0a0, 1); g.fillCircle(x + Math.cos(i * 0.63) * 13, y + 2 + Math.sin(i * 0.63) * 9, 2.6); } }
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + seed + (open ? 0 : 0.25), r = open ? 38 : 17, px = x + Math.cos(a) * r * breathe, py = y + 2 + Math.sin(a) * r * 0.78 * breathe; leaf(g, px, py, open ? a : a + 1.9, open ? 26 : 34, mixC(c, 0xff7aa0, (i % 2) * 0.24 + (Math.sin(a) < 0 ? 0.12 : 0))); }
  if (!open) { eyes(g, x, y - 3, 6, look, 0xfff0c0, 0x5a0a1a); g.fillStyle(INK, 1); g.fillEllipse(x, y + 13, 26, 9); g.fillStyle(0xf0e0b0, 1); for (const q of [-8, -3, 3, 8]) g.fillTriangle(x + q - 2, y + 9.5, x + q + 2, y + 9.5, x + q, y + 15); }
}

// ── 9. Old Mother Briar ──────────────────────────────────────────────

const HEAPS: Pt[] = [{ x: 450, y: 320 }, { x: 800, y: 300 }, { x: 610, y: 560 }], CUTTINGS: Pt[] = [{ x: 880, y: 540 }, { x: 390, y: 480 }];
const H0 = 2, C0 = 5, FUSE = B_PODS + PODS * 3, FLASH = 124;
const boss = (h: View): { x: number; y: number } | undefined => h.husks.find((k) => k.variant.id === BRIAR && k.hp > 0);
/** Who she is after: whoever is fullest of her, else whoever is nearest. */
function bait(h: Host): Person | undefined { const f = h.person(favourite(h)), b = boss(h); return f ?? (b ? [...h.people].sort((p, q) => dist(p, b) - dist(q, b))[0] : undefined); }
/** v: [her health, on fire (s), three heaps (0 bare … 1 dry), two cuttings (0 none … 1), pods, three fuses (s)]. `dead.ts` runs her off the first two. */
export const mother: Script = wild({
  name: 'let her smell the seeds, then light the leaves',
  crew: 2,
  begin: (h) => { h.v.push(1, 0, 1, 1, 1, 0, 0); addPods(h, PODS); h.v.push(0, 0, 0); h.summon(BRIAR, 600, 400, 2600); h.sfx('boss-intro', 0.9); },
  tick: (h) => {
    const v = h.v, b = boss(h), big = h.husks.find((k) => k.variant.id === BRIAR);
    v[B_BURN] = Math.max(0, v[B_BURN] - h.dt); tickPods(h, B_PODS, PODS, 17, 0.26); h.progress(1 - v[B_HP]);
    if (!b && h.age > 9 && v[B_HP] > 0.02) { h.summon(BRIAR, 600, 400, 900); v[B_HP] = 0.02; }
    HEAPS.forEach((q, i) => {
      if (v[FUSE + i] <= 0) { v[H0 + i] = Math.min(1, v[H0 + i] + h.dt / 13); return; }
      v[FUSE + i] -= h.dt;
      if (v[FUSE + i] > 0) return;
      v[FUSE + i] = 0; v[H0 + i] = 0; h.fx('whoosh', q.x, q.y); h.sfx('fireball', 1); h.sfx('flame-burst', 0.8); h.smite(q.x, q.y, FLASH, 120);
      for (const p of h.people) if (dist(p, q) < FLASH - 22) { h.hurt(p.id, 24); const s = p.id < 10 ? p.id : p.id - 6; if (h.isle[s] <= 1) h.isle[s] *= 0.4; } // It does clear up the seeds.
      if (b && dist(b, q) < FLASH + 10) { v[B_BURN] = 9; h.sfx('boss-phase', 0.8); h.fx('caughtfire', b.x, b.y); h.say(v[B_HP] > 0.6 ? 'She is alight! NOW! Everything you have, while her thorns are off!' : 'She has caught! Go on, go on!', MISS); } else h.say('Missed her! They rake themselves back up. Give it a moment.', MISS);
    });
    if (v[B_HP] < 0.55 && big && v[B_BURN] <= 0) {
      if (h.rnd() < h.dt / 9) { const i = CUTTINGS.findIndex((_, n) => v[C0 + n] <= 0); if (i >= 0) { v[C0 + i] = 1; h.fx('cutting', CUTTINGS[i].x, CUTTINGS[i].y); h.sfx('vine-grow', 0.7); h.say('She has taken a cutting! She will mend off it. Pull it up!', MISS); } }
      for (let i = 0; i < 2; i++) if (v[C0 + i] > 0) big.hp = Math.min(big.maxHp * 0.55, big.hp + big.maxHp * 0.0035 * h.dt);
    }
  },
  killed: (h, k) => { if (k.variant.id !== BRIAR) return; h.v[B_HP] = 0; h.v[B_BURN] = 0; h.v[C0] = h.v[C0 + 1] = 0; h.sfx('petal-burst', 1); h.fx('bye', k.x, k.y); h.shards(6); h.done(); },
  focus: (v, _who, see) => { HEAPS.forEach((q, i) => { if (v.v[H0 + i] >= 1 && v.v[FUSE + i] <= 0) see(i, q.x, q.y, 'Light the leaves', 0, 74); }); CUTTINGS.forEach((q, i) => { if (v.v[C0 + i] > 0) see(10 + i, q.x, q.y, 'Pull up the cutting', 1 - v.v[C0 + i], 66); }); },
  use: (h, key, p) => {
    if (key >= 10) { const i = C0 + key - 10; h.v[i] = Math.max(0, h.v[i] - (h.dt / 1.4) * p.rate); if (h.v[i] <= 0) { h.sfx('snap-back', 0.7); h.fx('up', CUTTINGS[key - 10].x, CUTTINGS[key - 10].y); } return; }
    if (h.v[H0 + key] < 1 || h.v[FUSE + key] > 0 || !(p.tap || p.bot)) return;
    h.v[FUSE + key] = 1.5; h.sfx('sizzle', 0.7);
  },
  lure: (h, k) => { if (k.variant.id !== BRIAR) return null; if (h.v[B_BURN] > 0) return { x: 600, y: 110 }; const p = bait(h); return p ? { x: p.x, y: p.y } : null; },
  pace: (h, k) => (k.variant.id === BRIAR ? (h.v[B_BURN] > 0 ? 0.55 : 1) : 1),
  jobs: (h, p) => {
    const v = h.v, b = boss(h); if (!b || h.age < 3) return [];
    const cut = CUTTINGS.flatMap((q, i): Job[] => (v[C0 + i] > 0 ? [{ key: `cutting${i}`, ...q, work: true }] : []));
    if (v[B_BURN] > 0) return cut.length ? cut : [{ key: `hit${p.id}`, x: b.x + (p.id % 2 ? 90 : -90), y: b.y + 50, near: 40, all: true }];
    const ready = HEAPS.map((q, i) => ({ ...q, i })).filter((q) => v[H0 + q.i] >= 1 && v[FUSE + q.i] <= 0).sort((a, c) => dist(a, b) - dist(c, b)), q = ready[0], me = bait(h);
    if (!q) return me?.id === p.id ? [{ key: `run${p.id}`, x: 600 + Math.cos(h.age * 0.55) * 230, y: 400 + Math.sin(h.age * 0.55) * 190, near: 10, all: true }] : cut;
    if (dist(b, q) < 98) { const lighter = [...h.people].filter((o) => !rooted(h, o.id)).sort((a, c) => dist(a, q) - dist(c, q))[0]; if (lighter?.id === p.id) return [{ key: `light${q.i}`, x: q.x + (p.x < q.x ? -56 : 56), y: q.y + 14, work: true, all: true, near: 60 }]; }
    if (me?.id === p.id) { const d = dist(b, q) || 1, far = d > 60 ? 62 : 30; return [{ key: `bait${q.i}`, x: q.x + ((q.x - b.x) / d) * far, y: q.y + ((q.y - b.y) / d) * far, near: 16, all: true }]; }
    return [...cut, { key: `by${q.i}`, x: q.x + 92, y: q.y + 40, near: 24 }];
  },
  anchor: (h) => { const b = boss(h); return b ? { x: b.x, y: b.y, r: 210 } : { x: 600, y: 420, r: 200 }; },
  danger: (v, x, y) => podDanger(v, B_PODS, PODS, x, y) || HEAPS.some((q, i) => v.v[FUSE + i] > 0 && Math.hypot(q.x - x, q.y - y) < FLASH),
  goal: (v) => { const f = favourite(v); return v.v[B_BURN] > 0 ? 'She is alight! Hit her!' : v.v[C0] > 0 || v.v[C0 + 1] > 0 ? 'Pull up her cuttings, or she mends' : f === v.mySlot ? 'She can smell the seeds in YOU. Lead her over the leaves' : f >= 0 ? 'Light the leaves when she walks over them' : null; },
  paint: (p) => {
    const { g, hi, v, t, ring, arrow, bar } = p, b = boss(v), f = favourite(v);
    HEAPS.forEach((q, i) => {
      const k = v.v[H0 + i], fuse = v.v[FUSE + i], over = b && dist(b, q) < FLASH + 10; g.fillStyle(0x1c1408, 0.5); g.fillEllipse(q.x, q.y + 10, 190, 82);
      const n = Math.round(12 + 44 * k); for (let j = 0; j < n; j++) { const a = j * 2.4, d = Math.sqrt(j / 56) * 86 * (1.25 - 0.25 * k); leaf(g, q.x + Math.cos(a) * d, q.y + 6 + Math.sin(a) * d * 0.44 - (k * (86 - d)) * 0.26, a * 1.7, 15, [0xc8822a, 0x9a5a24, 0xe0a83a, 0x8a4a2a][j % 4]); }
      const sx = q.x + 74, sy = q.y - 14; g.lineStyle(8, INK, 1); g.lineBetween(sx + 14, sy + 28, sx + 28, sy - 34); g.lineStyle(4.6, 0x8a5a30, 1); g.lineBetween(sx + 14, sy + 28, sx + 28, sy - 34); for (let j = -3; j <= 3; j++) { g.lineStyle(3, 0x9aa4ac, 1); g.lineBetween(sx + 28, sy - 34, sx + 28 + j * 5, sy - 54); } // The rake.
      if (fuse > 0) { blaze(g, q.x - 30, q.y + 12, 40, 30, t, 4); blaze(g, q.x + 34, q.y + 6, 36, 26, t + 1, 4); ring(q.x, q.y + 4, FLASH * (0.7 + 0.3 * (fuse / 1.5)), 0xff6a3a); hi.lineStyle(4, 0xff6a3a, 0.8); hi.strokeEllipse(q.x, q.y + 4, FLASH * 2, FLASH * 1.6); } else if (k >= 1) { ring(q.x, q.y + 4, 76, over ? 0x8affb0 : 0xffd070); arrow(q.x, q.y - 66 + Math.sin(t * (over ? 12 : 4)) * 6, Math.PI / 2, over ? 0x8affb0 : 0xffd070); } else bar(q.x, q.y - 40, 60, k, 0xe0a83a);
    });
    CUTTINGS.forEach((q, i) => {
      const k = v.v[C0 + i]; if (k <= 0) return; g.fillStyle(0x000000, 0.35); g.fillEllipse(q.x, q.y + 14, 60, 20); fillPts(g, wobble(q.x, q.y + 10, 28, 11, 0, i, 0.1), 0x4a3220, 1);
      const h = 46 + Math.sin(t * 4) * 3; vine(g, creep({ x: q.x, y: q.y + 8 }, { x: q.x + Math.sin(t * 2) * 5, y: q.y + 8 - h }, t, i, 8, 9), 7, 0x5a8a34, { leaves: 2 }); rose(g, q.x + Math.sin(t * 2) * 5, q.y + 2 - h, 15, 0xff5a80); eyes(g, q.x + Math.sin(t * 2) * 5, q.y + 1 - h, 4, t);
      if (b) for (let j = 0; j < 7; j++) { const u = (t * 0.7 + j / 7) % 1; hi.fillStyle(0xff9ab8, 0.85); hi.fillCircle(q.x + (b.x - q.x) * u, q.y - 30 + (b.y - q.y) * u - Math.sin(u * 3.1) * 50, 5); } ring(q.x, q.y + 8, 36, 0xff8aa8); arrow(q.x, q.y - 84 + Math.sin(t * 6) * 6, Math.PI / 2, 0xff8aa8); bar(q.x, q.y - 70, 46, k, 0xff8aa8);
    });
    const q = v.whereIs(f); if (b && q && v.v[B_BURN] <= 0) for (let i = 0; i < 9; i++) { const u = (t * 0.6 + i / 9) % 1, a = Math.atan2(b.y - q.y, b.x - q.x); hi.fillStyle(0xff8ab0, 0.65 * Math.sin(u * 3.14)); hi.fillEllipse(q.x + (b.x - q.x) * u + Math.sin(u * 14 + t) * 9 * Math.sin(a), q.y - 16 + (b.y - q.y) * u + Math.sin(u * 14 + t) * 9 * Math.cos(a), 10, 7); }
    if (b) { hi.fillStyle(INK, 0.85); hi.fillRoundedRect(b.x - 62, b.y - 116, 124, 12, 5); hi.fillStyle(v.v[B_BURN] > 0 ? 0xffa03a : 0xe0436c, 1); hi.fillRoundedRect(b.x - 59, b.y - 113, Math.max(4, 118 * v.v[B_HP]), 6, 3); }
    paintPods(p, B_PODS, PODS, b ? { x: b.x, y: b.y - 40 } : { x: 600, y: 300 });
  },
  onFx: (kind, n) => podFx(kind, n) ?? (kind === 'whoosh' ? { ms: 1500, paint: ({ g, air, t }, k) => { blaze(g, n[0], n[1] + 20, 200 * (1 - k * 0.4), 150 * (1 - k), t, 12); smoke(air, n[0], n[1] - 40, t, 1 - k, 9, 0x5a5a54, 150); if (k < 0.2) { air.fillStyle(0xfff0b0, 0.7 * (1 - k * 5)); air.fillEllipse(n[0], n[1], FLASH * 2, FLASH * 1.6); } } }
    : kind === 'bye' ? { ms: 2600, paint: ({ hi }, k) => { for (let i = 0; i < 60; i++) { const a = i * 2.4, d = Math.sqrt(i) * 34 * Math.min(1, k * 1.6); leaf(hi, n[0] + Math.cos(a) * d, n[1] + Math.sin(a) * d * 0.7 - Math.sin(k * 3.1) * 90 + k * 40, a + k * 5, 14, [0xff7a9a, 0xe0436c, 0xffd0dc, LEAF][i % 4], 1 - k * k); } } }
      : { ms: 600, paint: ({ hi }, k) => spray(hi, n[0], n[1], k, 70, 12, kind === 'caughtfire' ? 0xffa03a : 0x6a4a2a) }),
});

// ── 10. Graft the wound ──────────────────────────────────────────────

/** Four vines, cut through. Each has a heart end and a hedge end, and its own leaf. */
const VINES: { a: Pt; b: Pt; ra: Pt; rb: Pt; c: number }[] = [
  { a: { x: 190, y: 300 }, b: { x: 330, y: 560 }, ra: { x: 66, y: 250 }, rb: { x: 320, y: 610 }, c: 0xe0503a },
  { a: { x: 1040, y: 300 }, b: { x: 800, y: 550 }, ra: { x: 1134, y: 250 }, rb: { x: 860, y: 610 }, c: 0xf0b83a },
  { a: { x: 190, y: 520 }, b: { x: 1000, y: 565 }, ra: { x: 66, y: 480 }, rb: { x: 1040, y: 610 }, c: 0x5ab0f0 },
  { a: { x: 740, y: 180 }, b: { x: 600, y: 545 }, ra: { x: 760, y: 84 }, rb: { x: 600, y: 610 }, c: 0xb878e8 },
];
const sets = (party: number): number[][] => (party === 1 ? [[0, 1], [2]] : [[0, 1], [2, 3]]);
const NEAR = 92;
/** v: [spliced (bits), which are live (bits), four binds (0–1), eight ends' seconds on the floor, four joints: x, y, then four snips (0–1)]. th: ends 2i (heart), 2i+1 (hedge). */
export const graft: Script = wild({
  name: 'splice the cut vines end to end',
  crew: 3,
  begin: (h) => { h.v.push(0, sets(h.party)[0].reduce((a, i) => a | (1 << i), 0), 0, 0, 0, 0); for (let i = 0; i < 20; i++) h.v.push(0); for (const q of VINES) h.th.push([q.a.x, q.a.y, T_WAIT, 0], [q.b.x, q.b.y, T_WAIT, 0]); live(h); h.tally(0, h.party === 1 ? 3 : 4); },
  tick: (h) => {
    const v = h.v, [one, two] = sets(h.party), all = [...one, ...two], alone = h.people.length === 1;
    h.th.forEach((q, i) => { // Let go of, it springs back to where it grew.
      if (q[2] !== T_GROUND) { v[6 + i] = 0; return; }
      const at = i % 2 ? VINES[i >> 1].b : VINES[i >> 1].a; if (Math.hypot(q[0] - at.x, q[1] - at.y) < 6) return;
      v[6 + i] += h.dt; if (v[6 + i] > (alone ? 40 : 2.2)) { v[6 + i] = 0; q[0] = at.x; q[1] = at.y; h.sfx('snap-back', 0.5); }
    });
    for (const i of all) {
      if (v[0] & (1 << i)) {
        if (v[22 + i] < 0) continue; // Cut once, bound twice: he can get no blade into it.
        const j = 14 + i * 2, g = h.party > 1 && h.husks.some((k) => k.variant.id === GARDENER && Math.hypot(k.x - v[j], k.y - v[j + 1]) < 66); v[22 + i] = clamp01(v[22 + i] + (g ? h.dt / (h.party > 3 ? 6 : 9) : -h.dt / 5)); if (g && h.rnd() < h.dt * 2) h.sfx('slash', 0.3);
        if (v[22 + i] >= 1) { v[22 + i] = -1; v[0] &= ~(1 << i); v[2 + i] = 0; h.fx('snip', v[j], v[j + 1]); h.sfx('slash', 0.9); h.say('He has snipped one through! Cut once, bind twice. Tie it again, and he will not manage it a second time.', MISS); live(h); }
        continue;
      }
      if (!(v[1] & (1 << i))) continue;
      const A = h.th[i * 2], B = h.th[i * 2 + 1], pa = holder(h, A), pb = holder(h, B), close = Math.hypot(A[0] - B[0], A[1] - B[1]) < NEAR + 14, tie = close && (alone ? !!(pa?.hold || pb?.hold) : !!(pa?.hold && pb?.hold));
      if (!tie) { v[2 + i] = Math.max(0, v[2 + i] - h.dt * 0.12); continue; }
      v[2 + i] = Math.min(1, v[2 + i] + h.dt / (h.party === 2 || h.party === 3 ? 5 : 7.5)); if (h.rnd() < h.dt * 3) h.sfx('stretch', 0.25);
      if (v[2 + i] < 1) continue;
      v[0] |= 1 << i; v[14 + i * 2] = (A[0] + B[0]) / 2; v[15 + i * 2] = (A[1] + B[1]) / 2; h.th[i * 2] = [VINES[i].a.x, VINES[i].a.y, T_WAIT, 0]; h.th[i * 2 + 1] = [VINES[i].b.x, VINES[i].b.y, T_WAIT, 0];
      h.fx('spliced', v[14 + i * 2], v[15 + i * 2]); h.sfx('holy-chord', 0.6); h.sfx('bloom', 0.8); h.shards(2);
      if (one.every((n) => v[0] & (1 << n)) && !(v[1] & (1 << two[0]))) { for (const n of two) v[1] |= 1 << n; live(h); h.summon(GARDENER); h.sfx('heartbeat', 0.7); h.say('Look, she is drinking! The next ends are nowhere near each other. Match the leaves, dears, and mind each other\'s lines.', MISS); } else h.say(alone ? 'That has taken. The next!' : 'That has taken! Lovely work.', MISS);
    }
    const n = all.filter((i) => v[0] & (1 << i)).length; h.tally(n, all.length); h.progress((n + all.reduce((a, i) => a + (v[0] & (1 << i) ? 0 : v[2 + i]), 0)) / all.length);
    if (n >= all.length) h.done();
  },
  focus: (v, who, see) => {
    const c = v.carrying(who);
    if (c >= 0) { const o = v.th[c ^ 1], me = v.whereIs(who); if (me && Math.hypot(o[0] - me.x, o[1] - me.y) < NEAR + 14 && (o[2] === T_CARRIED || v.everyone().length === 1)) { see(20, me.x, me.y, 'Hold them together', v.v[2 + (c >> 1)], 60); return; } }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(i, q[0], q[1], c >= 0 ? 'Swap for this end' : 'Take the cut end', 0, c >= 0 ? 38 : 60); });
  },
  use: (h, key, p) => { if (key < 20) { const c = h.carrying(p.id); if (c >= 0) h.drop(c); h.take(key, p.id); h.sfx('vine-grow', 0.35); } },
  jobs: (h, p) => {
    const c = h.carrying(p.id);
    // Everybody has hold of something and no two of them match: the second of them lets go, and fetches the first one's other end.
    if (c >= 0 && h.people.length > 1 && h.people.every((o) => h.carrying(o.id) >= 0 && h.th[h.carrying(o.id) ^ 1][2] !== T_CARRIED)) {
      const [lead, next] = [...h.people].sort((a, b) => Number(a.bot) - Number(b.bot) || a.id - b.id), e = h.carrying(lead.id) ^ 1;
      if (next.id === p.id && h.th[e][2] === T_GROUND) return [{ key: `swap${e}`, x: h.th[e][0], y: h.th[e][1], work: true, near: 20 }];
    }
    if (c >= 0) { const m = meet(c >> 1), o = h.th[c ^ 1], one = h.people.length === 1, q = one ? { x: o[0] + 22, y: o[1] + 6 } : { x: m.x + (c % 2 ? 26 : -26), y: m.y }; return [{ key: `join${c}`, ...q, work: true, all: true, near: 24 }]; }
    const free = h.th.flatMap((q, i): (Job & { w: number })[] => (q[2] !== T_GROUND ? [] : [{ key: `end${i}`, x: q[0], y: q[1], work: true, w: dist(p, { x: q[0], y: q[1] }) - (h.th[i ^ 1][2] === T_CARRIED ? 900 : 0) }]));
    return free.sort((a, b) => a.w - b.w);
  },
  anchor: () => ({ x: 600, y: 420, r: 220 }),
  lure: (h, k) => { if (h.party === 1 || k.variant.id !== GARDENER) return null; for (let i = 0; i < 4; i++) if (h.v[0] & (1 << i) && h.v[22 + i] >= 0) return { x: h.v[14 + i * 2], y: h.v[15 + i * 2] }; return null; },
  walls: () => [],
  goal: (v) => { const c = v.carrying(v.mySlot); if (c < 0) return null; const o = v.th[c ^ 1]; return o[2] !== T_CARRIED && v.everyone().length > 1 ? 'Somebody bring the other end. Same colour leaf' : 'Bring the two ends together, and both hold E'; },
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    const n = [0, 1, 2, 3].filter((i) => v.v[0] & (1 << i)).length, of = v.st.n[1] || 4, open = n >= of;
    wound(g, t, n / of, open);
    VINES.forEach((q, i) => {
      if (!((v.v[1] ?? 0) & (1 << i)) && v.st.n[1] === 3 && i === 3) return;
      const on = (v.v[1] & (1 << i)) !== 0, done = (v.v[0] & (1 << i)) !== 0, A = v.th[i * 2], B = v.th[i * 2 + 1], green = mixC(0x4a7a34, q.c, 0.22);
      root(g, q.ra, q.c, t); root(g, q.rb, q.c, t);
      if (done) {
        const j: Pt = { x: v.v[14 + i * 2], y: v.v[15 + i * 2] }, path = [...creep(q.ra, j, t * 0.5, i, 22), ...creep(j, q.rb, t * 0.5, i + 3, 22)]; vine(g, path, 12, mixC(green, 0xffffff, 0.12), { leaves: 3, leafC: q.c, thorns: false });
        for (let d = 0; d < 6; d++) { const u = (t * 0.35 + d / 6) % 1, o = path[Math.floor(u * (path.length - 1))]; g.fillStyle(0xfff0a0, 0.95); g.fillCircle(o.x, o.y, 6); g.fillStyle(q.c, 1); g.fillCircle(o.x, o.y, 3.6); }
        const twice = v.v[22 + i] < 0; for (let d = twice ? -3 : 0; d < (twice ? 7 : 4); d++) { g.fillStyle(INK, 1); g.fillRoundedRect(j.x - 15 + d * 7, j.y - 11, 7, 22, 3); g.fillStyle(d % 2 ? 0xf0e0b8 : 0xd0b888, 1); g.fillRoundedRect(j.x - 14 + d * 7, j.y - 9.5, 5, 19, 2); } leaf(g, j.x, j.y - 9, -1.2, 17, q.c); leaf(g, j.x + 5, j.y - 9, -2, 15, q.c);
        if (v.v[22 + i] > 0.03) { bar(j.x, j.y - 34, 54, 1 - v.v[22 + i], 0xff5a4a); ring(j.x, j.y, 40, 0xff5a4a); arrow(j.x, j.y - 58 + Math.sin(t * 8) * 6, Math.PI / 2, 0xff5a4a); } return;
      }
      for (const [e, r] of [[A, q.ra], [B, q.rb]] as const) {
        if (!e) continue; const held = e[2] === T_CARRIED, x = e[0], y = e[1] + (held ? 8 : 0), path = creep(r, { x, y }, on ? t : 0, i * 3 + r.x, 20); vine(g, path, 11, on ? green : 0x5a5a3a, { leaves: 3, leafC: on ? q.c : 0x7a7a5a, thorns: false, alpha: on ? 1 : 0.75 });
        const p1 = path[path.length - 2], a = Math.atan2(y - p1.y, x - p1.x), l = held ? hi : g; l.fillStyle(INK, 1); l.fillCircle(x, y, 13); l.fillStyle(0xf0e8b0, 1); l.fillCircle(x, y, 10); l.lineStyle(2, 0xa8b45a, 1); l.strokeCircle(x, y, 5.5); leaf(l, x - Math.cos(a) * 10, y - 6, a - 1.7, 18, on ? q.c : 0x7a7a5a);
        if (on && !held) { const u = (t * 1.2) % 1; g.fillStyle(q.c, 1 - u); g.fillCircle(x + Math.cos(a) * u * 16, y + u * 18, 5); ring(x, y + 4, 32, q.c); arrow(x, y - 44 + Math.sin(t * 5 + i) * 5, Math.PI / 2, q.c); }
      }
      if (A && B && on && (A[2] === T_CARRIED || B[2] === T_CARRIED)) { const m = { x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2 }; hi.lineStyle(3, q.c, 0.55); for (let d = 0; d < 9; d++) { const k0 = d / 9 + ((t * 0.3) % (1 / 9)); hi.lineBetween(A[0] + (B[0] - A[0]) * k0, A[1] + (B[1] - A[1]) * k0, A[0] + (B[0] - A[0]) * (k0 + 0.05), A[1] + (B[1] - A[1]) * (k0 + 0.05)); } if (v.v[2 + i] > 0) bar(m.x, m.y - 52, 74, v.v[2 + i], q.c); }
    });
  },
  onFx: (kind, [x, y]) => ({ ms: 900, paint: ({ hi }, k) => { if (kind === 'spliced') for (let i = 0; i < 16; i++) { const a = i * 0.393; leaf(hi, x + Math.cos(a) * 110 * k, y + Math.sin(a) * 74 * k, a, 14, i % 2 ? 0xfff0a0 : LEAF, 1 - k); } else spray(hi, x, y, k, 80, 14, 0xc8e07a); } }),
});
const meet = (i: number): Pt => (i === 2 ? { x: 600, y: 480 } : i === 3 ? { x: 690, y: 360 } : { x: (VINES[i].a.x + VINES[i].b.x) / 2, y: (VINES[i].a.y + VINES[i].b.y) / 2 });
const holder = (h: Host, q: View['th'][number]): Person | undefined => (q[2] === T_CARRIED ? h.person(Math.floor(q[3] / 1000)) : undefined);
function live(h: Host): void { VINES.forEach((q, i) => { if (!(h.v[1] & (1 << i)) || h.v[0] & (1 << i)) return; if (h.th[i * 2][2] === T_WAIT) h.th[i * 2] = [q.a.x, q.a.y, T_GROUND, 0]; if (h.th[i * 2 + 1][2] === T_WAIT) h.th[i * 2 + 1] = [q.b.x, q.b.y, T_GROUND, 0]; }); }
function root(g: G, q: Pt, c: number, t: number): void { g.fillStyle(0x000000, 0.3); g.fillEllipse(q.x, q.y + 6, 50, 18); for (let i = 0; i < 6; i++) vine(g, creep(q, { x: q.x + Math.cos(i * 1.05) * 30, y: q.y + Math.sin(i * 1.05) * 17 }, t, i, 5, 9), 6, 0x5a4428, { thorns: false }); g.fillStyle(INK, 1); g.fillCircle(q.x, q.y, 13); g.fillStyle(mixC(0x6a4a2a, c, 0.35), 1); g.fillCircle(q.x, q.y, 10); }
/** The hedge that has grown over the way out: brown where it is starved, and there is a door in it. */
function wound(g: G, t: number, k: number, open: boolean): void {
  const c = mixC(0x5a4a2a, 0x3a8a3a, k), y = 612, gap = open ? 86 : 8 + k * 26;
  hedge(g, 40, y, 560 - gap - 40, 52, 61, t, c); hedge(g, 600 + gap, y, 560 - gap, 52, 62, t, c); for (let i = 0; i < 16; i++) if (Math.abs(i * 72 + 60 - 600) > gap + 20 && i / 16 < k + 0.12) rose(g, i * 72 + 60, y + 14 + (i % 3) * 13, 8, [0xf0708c, 0xfff0d0, 0xf0b83a][i % 3]);
  for (const s of [-1, 1]) { const pts: Pt[] = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * 1.571; pts.push({ x: 600 + s * (gap + 12) * Math.cos(a), y: y + 52 - Math.sin(a) * (98 + k * 14) }); } vine(g, pts, 13, mixC(0x5a4028, 0x4a8a3a, k), { leaves: 2, leafC: mixC(0x8a7a44, LEAF, k) }); }
  if (!open) for (let i = 0; i < 5; i++) vine(g, creep({ x: 600 - gap - 4, y: y + 4 + i * 11 }, { x: 600 + gap + 4, y: y + 4 + ((i * 3) % 5) * 11 }, t, i, 6, 8), 6, c); else { g.fillStyle(0xfff0c0, 0.14); g.fillEllipse(600, y + 30, 170, 90); }
}

// ── 11. The burn line ────────────────────────────────────────────────

const FIRES: Pt[] = [{ x: 130, y: 446 }, { x: 365, y: 446 }, { x: 600, y: 446 }, { x: 835, y: 446 }, { x: 1070, y: 446 }], WOOD: Pt[] = [{ x: 470, y: 612 }, { x: 760, y: 612 }];
const LAST = 112, SHORE = 660;
const windOn = (v: { v: number[] }, i: number): boolean => (v.v[10] < 0 && i < 2) || (v.v[10] > 0 && i > 2);
/** v: [five fires (0 out … 1), five lanes of forest (0–1 of the way to the water), wind (−1 west, 0, 1 east), seconds left, wind's next (s), told]. */
/** Host only: how many seconds of water he has left. Below nothing, he is off to fill it. */
const can = new WeakMap<Husk, number>();
const CAN = 7, REFILL = 9;
export const burnLine: Script = wild({
  name: 'five fires in a row, and none of them out',
  finale: true, crew: 3,
  begin: (h) => { h.v.push(0.75, 0.6, 0.85, 0.6, 0.75, 0, 0, 0, 0, 0, 0, LAST, 26, 0); h.timer(LAST); h.sfx('flame-burst', 0.8); h.sfx('train-horn', 0.4); },
  tick: (h) => {
    const v = h.v; v[11] = Math.max(0, v[11] - h.dt); v[12] -= h.dt; h.timer(v[11]); h.progress(1 - v[11] / LAST);
    const burn = [0, 1 / 92, 1 / 64, 1 / 54, 1 / 48][h.party] ?? 1 / 48;
    if (v[12] <= 0) {
      if (v[10] !== 0) { v[10] = 0; v[12] = 11; } else { v[10] = h.rnd() < 0.5 ? -1 : 1; v[12] = 14; h.sfx('gust', 1); h.say(v[10] < 0 ? 'Wind on the WEST fires! They will burn through in no time! Wood!' : 'Wind on the EAST fires! They will burn through in no time! Wood!', MISS); }
    }
    for (const [at, s] of [[78, 'I can see her lamp! Keep it lit, keep it lit!'], [52, 'He has a watering can. Oh, you horrible man. Stop him!'], [24, 'She is swinging round! Twenty seconds!']] as const) if (v[11] <= at && v[11] + h.dt > at) { h.say(s, MISS); if (at === 52 || at === 78) h.summon(GARDENER); if (at === 24 && h.party > 2) h.summon(GARDENER); }
    for (const k of h.husks) if (k.variant.id === GARDENER) { const c = can.get(k) ?? CAN; if (c <= 0 || FIRES.some((f, i) => v[i] > 0 && Math.hypot(k.x - f.x, k.y - f.y) < 78)) can.set(k, c > 0 && c <= h.dt ? -REFILL : c <= 0 && c + h.dt > 0 ? CAN : c > 0 ? c - h.dt : c + h.dt); }
    for (let i = 0; i < 5; i++) {
      const wet = h.husks.some((k) => k.variant.id === GARDENER && (can.get(k) ?? CAN) > 0 && Math.hypot(k.x - FIRES[i].x, k.y - FIRES[i].y) < 78), was = v[i];
      v[i] = Math.max(0, was - h.dt * (burn * (windOn(h, i) ? 2 : 1) + (wet ? 0.09 : 0)));
      if (was > 0 && v[i] <= 0) { h.sfx('sizzle', 0.9); h.sfx('vine-grow', 0.8); h.fx('out', FIRES[i].x, FIRES[i].y); h.say('One is OUT! Here comes the forest! A log on it, quick!', MISS); }
      const g = v[5 + i]; v[5 + i] = clamp01(g + (v[i] > 0 ? -h.dt / 5 : h.dt / (h.party === 1 ? 36 : 31)));
      if (g < 0.6 && v[5 + i] >= 0.6) { h.sfx('roar', 0.6); h.say('It is nearly at the water!', MISS); }
      if (v[5 + i] >= 1) { h.lose('The forest has reached the water. There is no way through to the boat.'); return; }
      if (v[5 + i] > 0.05) for (const p of h.people) if (Math.abs(p.x - FIRES[i].x) < 74 && p.y > FIRES[i].y - 40 && p.y < FIRES[i].y + v[5 + i] * (SHORE - FIRES[i].y) + 20) plant(h, p.id, h.dt * 0.11);
    }
    if (v[11] <= 0) { h.sfx('train-horn', 0.8); h.done(); }
  },
  focus: (v, who, see) => {
    const c = v.carrying(who) >= 0; if (c) FIRES.forEach((f, i) => see(i, f.x, f.y, v.v[i] > 0 ? 'Put the log on' : 'Light it again', v.v[i], 92)); else WOOD.forEach((w, i) => see(10 + i, w.x, w.y, 'Take a log', 0, 64));
    v.th.forEach((q, i) => { if (!c && q[2] === T_GROUND) see(20 + i, q[0], q[1], 'Take the log', 0, 54); });
  },
  use: (h, key, p) => {
    const c = h.carrying(p.id);
    if (key >= 10) { if (c >= 0) return; for (let i = h.th.length - 1; i >= 0 && h.th.length > 6; i--) if (h.th[i][2] === T_GROUND) h.th.splice(i, 1); if (key >= 20) { if (h.th[key - 20]) h.take(key - 20, p.id); return; } h.th.push([p.x, p.y, T_GROUND, 0]); h.take(h.th.length - 1, p.id); h.sfx('drum-hit', 0.3); return; }
    if (c < 0) return;
    h.th.splice(c, 1); h.v[key] = Math.min(1, h.v[key] + 0.55); h.sfx('flame-burst', 0.6); h.fx('fed', FIRES[key].x, FIRES[key].y);
  },
  jobs: (h, p) => {
    const v = h.v, need = (i: number): number => v[i] - (windOn(h, i) ? 0.2 : 0) - v[5 + i];
    const loads = h.people.filter((o) => h.carrying(o.id) >= 0).sort((a, b) => a.id - b.id), mine = loads.findIndex((o) => o.id === p.id);
    if (mine >= 0) { // The hungriest fire nobody else is already walking to.
      const left = [0, 1, 2, 3, 4], take = (o: Person): number => { const i = left.reduce((a, b) => (need(b) + dist(o, FIRES[b]) / 1500 < need(a) + dist(o, FIRES[a]) / 1500 ? b : a)); left.splice(left.indexOf(i), 1); return i; }; let i = 0; for (const o of loads.slice(0, mine + 1)) i = take(o);
      return v[i] > 0.92 ? [{ key: 'spare', x: 600, y: 540, all: true, near: 40 }] : [{ key: `feed${i}`, x: FIRES[i].x, y: FIRES[i].y + 52, work: true, all: true, near: 22 }];
    }
    if (Math.min(...[0, 1, 2, 3, 4].map(need)) - loads.length * 0.05 > 0.72) return [];
    const loose = h.th.flatMap((q, i): Job[] => (q[2] === T_GROUND && q[1] > 470 ? [{ key: `log${i}`, x: q[0], y: q[1], work: true }] : [])), piles = WOOD.map((w, i): Job => ({ key: `wood${i}`, x: w.x, y: w.y - 16, work: true, many: true }));
    return nearFirst(p, [...loose, ...piles]).slice(0, 2);
  },
  anchor: () => ({ x: 600, y: 520, r: 230 }),
  harm: (v, x, y) => (FIRES.some((f, i) => v.v[i] > 0 && Math.abs(x - f.x) < 34 && Math.abs(y - f.y) < 22) ? 10 : 0),
  lure: (h, k) => { if (k.variant.id !== GARDENER || h.v[11] > LAST - 8 || (can.get(k) ?? CAN) <= 0) return null; const i = [0, 1, 2, 3, 4].filter((n) => h.v[n] > 0).sort((a, b) => Math.abs(FIRES[a].x - k.x) - Math.abs(FIRES[b].x - k.x))[0]; return i === undefined ? null : { x: FIRES[i].x, y: FIRES[i].y - 44 }; },
  pace: (h, k) => (FIRES.some((f, i) => h.v[i] > 0 && Math.abs(k.x - f.x) < 100 && Math.abs(k.y - f.y) < 46) ? 0.6 : 1),
  speed: (v, _who, x, y) => (FIRES.some((f, i) => v.v[5 + i] > 0.05 && Math.abs(x - f.x) < 74 && y > f.y - 30 && y < f.y + v.v[5 + i] * (SHORE - f.y)) ? (_who < 0 ? 1.2 : 0.62) : 1),
  lights: (v) => [...FIRES.filter((_, i) => v.v[i] > 0).map((f, i) => ({ x: f.x, y: f.y - 10, r: 120 + 90 * (v.v[i] ?? 0.5), a: 0.9 })), { x: 600, y: 650, r: 150, a: 0.7 }],
  goal: (v) => { const out = [0, 1, 2, 3, 4].filter((i) => v.v[i] <= 0); return out.length ? `${out.length > 1 ? 'Two lanes are' : 'One lane is'} open! Get a log on it!` : null; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const over = v.v[11] <= 0, wind = v.v[10], c = v.carrying(v.mySlot) >= 0; barge(g, 1290 - 540 * clamp01((LAST - v.v[11]) / (LAST - 4)), 712 + Math.sin(t * 1.4) * 3, t);
    // What is waiting behind the line.
    for (let i = 0; i < 13; i++) { const x = 40 + i * 94, h = 44 + Math.sin(i * 7) * 14; vine(g, creep({ x, y: 396 }, { x: x + Math.sin(t * 0.7 + i) * 18, y: 396 - h }, t, i, 16, 12), 9, [0x35502a, 0x4a3a24][i % 2], { leaves: 3, alpha: 0.9 }); if (Math.sin(t * 0.8 + i * 1.9) > 0.5) for (const s of [-5, 5]) { g.fillStyle(0xd8ff7a, 0.9); g.fillCircle(x + s, 372, 2.6); } }
    FIRES.forEach((f, i) => {
      const k = v.v[i], grow = v.v[5 + i];
      if (grow > 0.02) { // Coming down the lane, arm over arm.
        const y1 = f.y + grow * (SHORE - f.y); g.fillStyle(0x16200e, 0.6); g.fillRoundedRect(f.x - 74, f.y - 40, 148, y1 - f.y + 48, 26); for (let n = 0; n < 8; n++) { const x = f.x - 62 + n * 17.7; vine(g, creep({ x: f.x + (x - f.x) * 0.5, y: f.y - 46 }, { x: x + Math.sin(t * 2 + n) * 7, y: y1 - ((n * 7) % 26) }, t * 1.6, n + i, 17, 15), 10 - (n % 3), [0x3e6a2c, 0x5a4428, 0x2f5224][n % 3], { leaves: 3 }); rose(g, x + Math.sin(t * 2 + n) * 7, y1 - ((n * 7) % 26), 8 + Math.sin(t * 5 + n), 0xe0304a); }
        eyes(hi, f.x, y1 - 24, 8, Math.PI / 2, 0xfff0a0, 0x8a1020, 1.4); hi.lineStyle(4, 0xff5a4a, 0.7 + 0.3 * Math.sin(t * 10)); hi.lineBetween(f.x - 74, SHORE, f.x + 74, SHORE); }
      g.fillStyle(0x000000, 0.45); g.fillEllipse(f.x, f.y + 12, 132, 40); for (let n = 0; n < 11; n++) { const a = n * 0.571; g.fillStyle(INK, 1); g.fillEllipse(f.x + Math.cos(a) * 52, f.y + 8 + Math.sin(a) * 18, 30, 20); g.fillStyle(n % 2 ? 0x8a8478 : 0x6e685e, 1); g.fillEllipse(f.x + Math.cos(a) * 52, f.y + 6 + Math.sin(a) * 18, 25, 15); }
      for (const [dx, dy, a] of [[-14, 4, 0.5], [14, 5, 2.6], [0, -5, 1.5], [0, 8, 0.1]] as const) log(g, f.x + dx, f.y + dy, a, 1);
      if (k > 0) { const lean = windOn(v, i) ? 1.35 : 1; g.fillStyle(0xff8a2a, 0.13 + 0.05 * Math.sin(t * 9 + i)); g.fillEllipse(f.x, f.y + 4, 210 + k * 60, 96 + k * 26); blaze(g, f.x, f.y + 6, 62 + k * 24, (24 + k * 72) * lean, t + i * 1.7, 8); for (let n = 0; n < 5; n++) { const u = (t * 0.8 + n / 5 + i * 0.13) % 1; air.fillStyle(0xffc050, 1 - u); air.fillCircle(f.x + Math.sin(n * 4 + t) * 22 + wind * u * 90, f.y - 30 - u * 90, 2.8); } } else smoke(hi, f.x, f.y - 4, t, 0.9, 6, 0x8a8a84);
      bar(f.x, f.y + 38, 78, k, k > 0.5 ? 0xffb03a : k > 0.25 ? 0xff7a2a : 0xff3a2a); if (over) return;
      if (k <= 0) { ring(f.x, f.y + 10, 60, 0xff5a4a); arrow(f.x, f.y - 60 + Math.sin(t * 9) * 8, Math.PI / 2, 0xff5a4a); } else if (k < 0.35 || c) { ring(f.x, f.y + 10, 56, k < 0.35 ? 0xffa03a : 0x8affb0); if (k < 0.35) arrow(f.x, f.y - 92 + Math.sin(t * 6) * 6, Math.PI / 2, 0xffa03a); }
    });
    for (const w of WOOD) { g.fillStyle(0x000000, 0.4); g.fillEllipse(w.x, w.y + 20, 112, 26); for (const [dx, dy] of [[-30, 10], [0, 11], [30, 10], [-15, -3], [15, -3], [0, -15]] as const) log(g, w.x + dx, w.y + dy, 0.04, 1.05); if (!c && !over) { ring(w.x, w.y + 10, 52, 0xffd070); if (v.v.slice(0, 5).some((k) => k < 0.6)) arrow(w.x, w.y - 52 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); } }
    for (const q of v.th) if (q[2] === T_CARRIED) log(hi, q[0], q[1] - 42, 0.1, 1.25); else if (q[2] === T_GROUND) { log(g, q[0], q[1], 0.3, 1.1); ring(q[0], q[1] + 4, 26, 0xffd070); }
    if (wind) for (let i = 0; i < 16; i++) { const u = (t * 0.55 + i / 16) % 1, x = wind < 0 ? u * 560 - 40 : 1240 - u * 560, y = 340 + ((i * 83) % 260); air.lineStyle(2.4, 0xffffff, 0.35 * Math.sin(u * 3.14)); air.lineBetween(x, y, x - wind * 46, y + 4); leaf(air, x, y + 12, t * 5 + i, 8, 0xc8822a, Math.sin(u * 3.14)); }
  },
  onFx: (kind, [x, y]) => kind === 'fed' ? { ms: 700, paint: ({ hi }, k) => { for (let i = 0; i < 16; i++) { const a = -Math.PI * (0.1 + (i / 16) * 0.8), d = 24 + 100 * k * (0.6 + (i % 4) * 0.14); hi.fillStyle(i % 2 ? 0xffd24a : 0xff7a2a, 1 - k); hi.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 4.4 * (1 - k) + 1); } } } : { ms: 1000, paint: ({ hi, t }, k) => smoke(hi, x, y, t, 1 - k, 10, 0xb8b8b0, 130) },
});
/** The Acorn: somebody grew her. */
function barge(g: G, x: number, y: number, t: number): void {
  g.lineStyle(3, 0xd8ecf0, 0.5); for (let i = 0; i < 3; i++) g.lineBetween(x + 80 + i * 16, y + 14 + i * 5, x + 130 + i * 26, y + 16 + i * 6);
  fillPts(g, [{ x: x - 96, y: y - 26 }, { x: x - 70, y: y + 24 }, { x: x + 74, y: y + 24 }, { x: x + 98, y: y - 30 }, { x: x + 70, y: y - 12 }, { x: x - 72, y: y - 12 }], INK, 1); fillPts(g, [{ x: x - 90, y: y - 21 }, { x: x - 67, y: y + 20 }, { x: x + 71, y: y + 20 }, { x: x + 92, y: y - 24 }, { x: x + 68, y: y - 8 }, { x: x - 70, y: y - 8 }], 0x8a5a32, 1);
  for (let i = 0; i < 3; i++) { g.lineStyle(2, 0x5a3820, 1); g.lineBetween(x - 74 + i * 5, y - 1 + i * 7, x + 76 - i * 4, y - 1 + i * 7); } g.fillStyle(0xb88a54, 1); g.fillRect(x - 70, y - 10, 138, 4); for (let i = 0; i < 11; i++) leaf(g, x - 72 + i * 14, y - 10, -1.2 - (i % 3) * 0.3, 12, i % 2 ? LEAF : 0x8aca4a);
  g.fillStyle(INK, 1); g.fillRect(x - 5, y - 96, 9, 88); g.fillStyle(0x9a6a40, 1); g.fillRect(x - 3, y - 95, 5, 86); const b = 6 + Math.sin(t * 2) * 4; fillPts(g, [{ x: x + 5, y: y - 94 }, { x: x + 62 + b, y: y - 58 }, { x: x + 52 + b, y: y - 26 }, { x: x + 5, y: y - 18 }], INK, 1); fillPts(g, [{ x: x + 7, y: y - 90 }, { x: x + 57 + b, y: y - 57 }, { x: x + 48 + b, y: y - 29 }, { x: x + 7, y: y - 22 }], 0x6aa84a, 1); g.lineStyle(2, 0x3a6a2c, 1); g.lineBetween(x + 7, y - 24, x + 52 + b, y - 55); g.lineBetween(x + 7, y - 52, x + 34, y - 72); g.lineBetween(x + 22, y - 35, x + 50 + b, y - 38);
  g.fillStyle(0xffe08a, 0.25); g.fillCircle(x - 58, y - 38, 30 + Math.sin(t * 6) * 2); g.fillStyle(INK, 1); g.fillRect(x - 60, y - 32, 4, 24); g.fillRoundedRect(x - 66, y - 48, 16, 20, 4); g.fillStyle(0xffe08a, 1); g.fillRoundedRect(x - 63, y - 45, 10, 14, 3);
}
