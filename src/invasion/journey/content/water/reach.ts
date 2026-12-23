import { mixC } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, type Host, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_DELIVERED, T_GROUND, type Pt } from '../../JourneyTypes';
import { fillPts, edgePts, handWheel, post, rope, spray, wobble } from '../kit';
import { nearFirst } from './palace';

// ── 4. The Lanternjaw ────────────────────────────────────────────────

const JAW = isleHusk('water', 'jaw');
/** Where the bait hangs, and where the rope that drops the ribs is made fast. */
const ARCHES = [{ x: 380, y: 285, rope: { x: 300, y: 490 } }, { x: 520, y: 262, rope: { x: 480, y: 500 } }, { x: 660, y: 240, rope: { x: 770, y: 420 } }];
const LARDER: Pt[] = [{ x: 960, y: 260 }, { x: 230, y: 620 }, { x: 900, y: 560 }];
/** v: [its health 0–1, bait on 1, 2, 3 (seconds left), ribs 1, 2, 3 (1 up … 0 down), pinned (s), seen it]. th: three fish. */
export const lanternjaw: Script = {
  name: 'bait the Lanternjaw under the ribs',
  begin: (h) => { h.v.push(1, 0, 0, 0, 1, 1, 1, 0, 0); for (const p of LARDER) h.th.push([p.x, p.y, T_GROUND, 0]); h.summon(JAW, 640, 560, 2400); h.sfx('boss-intro', 0.9); },
  tick: (h) => {
    const v = h.v, boss = h.husks.find((q) => q.variant.id === JAW);
    if (boss) v[8] = 1; else if (v[8]) { h.progress(1); h.done(); return; } else return;
    h.progress(v[0]);
    v[7] = Math.max(0, v[7] - h.dt);
    for (let i = 0; i < 3; i++) if (v[1 + i] > 0) {
      const was = v[1 + i]; v[1 + i] = Math.max(0, was - h.dt * (Math.hypot(boss.x - ARCHES[i].x, boss.y - ARCHES[i].y - 40) < 62 ? 1 : 0.35));
      if (v[1 + i] <= 0) { h.sfx('claw', 0.8); h.fx('gulp', ARCHES[i].x, ARCHES[i].y); }
    }
    h.th.forEach((q, i) => { if (q[2] === T_DELIVERED) { q[3] += h.dt; if (q[3] > 5) h.th[i] = [LARDER[i].x, LARDER[i].y, T_GROUND, 0]; } });
  },
  focus: (v, who, see) => {
    if (v.carrying(who) >= 0) { ARCHES.forEach((a, i) => { if (v.v[1 + i] <= 0 && v.v[4 + i] >= 1) see(10 + i, a.x, a.y + 30, 'Hang the bait', 0, 78); }); return; }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(i, q[0], q[1], 'Take the glowing fish'); });
    ARCHES.forEach((a, i) => see(20 + i, a.rope.x, a.rope.y, v.v[4 + i] >= 1 ? 'Drop the ribs' : 'Haul the ribs back up', v.v[4 + i] >= 1 ? 0 : v.v[4 + i], 66));
  },
  use: (h, key, p) => {
    const v = h.v, c = h.carrying(p.id);
    if (key < 10) { h.take(key, p.id); return; }
    if (key < 20) { if (c < 0) return; h.th[c] = [ARCHES[key - 10].x, ARCHES[key - 10].y, T_DELIVERED, 0]; v[1 + key - 10] = 7.5; h.sfx('chain', 0.7); return; }
    const i = key - 20, a = ARCHES[i];
    if (v[4 + i] < 1) { v[4 + i] = Math.min(1, v[4 + i] + (h.dt / 2.6) * p.rate); if (h.rnd() < h.dt * 2) h.sfx('chain', 0.35); return; }
    const boss = h.husks.find((q) => q.variant.id === JAW), under = !!boss && Math.hypot(boss.x - a.x, boss.y - a.y - 40) < 96;
    // Nobody wastes a drop: a bot waits for it to be there.
    if (!(p.tap || p.bot) || (p.bot && !under)) return;
    v[4 + i] = 0; v[1 + i] = 0; h.fx('drop', a.x, a.y + 40); h.sfx('quake', 1);
    h.smite(a.x, a.y + 40, 90, 60);
    if (under && boss) { v[7] = 5.5; boss.takeForeignDamage(boss.maxHp * 0.2); h.say('It is pinned! Everything you have!'); h.shards(2); } else h.say('Missed it. Haul them back up.');
  },
  lure: (h, k) => { if (k.variant.id !== JAW) return null; const i = [0, 1, 2].filter((n) => h.v[1 + n] > 0).sort((a, b) => dist(ARCHES[a], k) - dist(ARCHES[b], k))[0]; return i === undefined ? null : { x: ARCHES[i].x, y: ARCHES[i].y + 40 }; },
  pace: (h, k) => (k.variant.id === JAW ? (h.v[7] > 0 ? 0 : [1, 2, 3].some((i) => h.v[i] > 0) ? 1.5 : 1) : 1),
  jobs: (h, p) => {
    const v = h.v, out: Job[] = [], c = h.carrying(p.id), up = [0, 1, 2].filter((i) => v[4 + i] >= 1), hung = [0, 1, 2].filter((i) => v[1 + i] > 0);
    if (v[7] > 0.5) return [];
    if (c >= 0) { const i = up.filter((n) => v[1 + n] <= 0).sort((a, b) => dist(ARCHES[a], p) - dist(ARCHES[b], p))[0]; return i === undefined ? [] : [{ key: `hang${i}`, x: ARCHES[i].x, y: ARCHES[i].y + 40, work: true }]; }
    for (const i of hung) {
      const boss = h.husks.find((q) => q.variant.id === JAW), there = !!boss && Math.hypot(boss.x - ARCHES[i].x, boss.y - ARCHES[i].y - 40) < 86;
      out.push({ key: `drop${i}`, ...ARCHES[i].rope, work: p.bot || there });
    }
    if (up.length < 2) for (const i of [0, 1, 2]) if (v[4 + i] < 1) out.push({ key: `haul${i}`, ...ARCHES[i].rope, work: true });
    if (!hung.length && up.length && !h.th.some((q) => q[2] === T_CARRIED)) out.push(...nearFirst(p, h.th.flatMap((q, i): Job[] => (q[2] === T_GROUND ? [{ key: `fish${i}`, x: q[0], y: q[1], work: true }] : []))));
    return out;
  },
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.9 : 1),
  lights: (v) => [...ARCHES.map((a, i) => ({ x: a.x, y: a.y, r: v.v[1 + i] > 0 ? 170 : 90, a: 0.8 })), ...v.th.filter((q) => q[2] !== T_DELIVERED).map((q) => ({ x: q[0], y: q[1], r: 95 })), ...v.husks.filter((k) => k.variant.id === JAW).map((k) => ({ x: k.x, y: k.y - 20, r: 210 }))],
  goal: (v) => v.v[7] > 0 ? 'It is pinned. Hit it!' : [1, 2, 3].some((i) => v.v[i] > 0) ? 'It has smelled the bait. Wait… then drop the ribs' : null,
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    ARCHES.forEach((a, i) => {
      const up = v.v[4 + i], lift = up * 96, bait = v.v[1 + i];
      g.fillStyle(0x000000, 0.28); g.fillEllipse(a.x, a.y + 50, 116, 42);
      for (const s of [-1, 1]) for (let n = 0; n < 2; n++) { // A pair of ribs on a rope.
        const y = a.y + 44 - lift + n * 14, sx = a.x + s * (n * 12);
        hi.lineStyle(17, 0x1a1610, 1); hi.beginPath(); hi.arc(sx, y - 6, 58, s > 0 ? -1.4 : Math.PI + 1.4, s > 0 ? 0.7 : Math.PI - 0.7, s < 0); hi.strokePath(); hi.lineStyle(11, 0xe4dcc0, 1); hi.beginPath(); hi.arc(sx, y - 6, 58, s > 0 ? -1.4 : Math.PI + 1.4, s > 0 ? 0.7 : Math.PI - 0.7, s < 0); hi.strokePath();
      }
      rope(hi, { x: a.x, y: a.y - 24 - lift }, { x: a.rope.x, y: a.rope.y - 30 }, 0xb89058, 4, up >= 1 ? 0.95 : 0.4, t);
      post(g, a.rope.x, a.rope.y, 34, 0x5a4a3a, up >= 1);
      if (bait > 0) { const by = a.y - 8 + Math.sin(t * 3 + i) * 4; rope(hi, { x: a.x, y: a.y - 70 }, { x: a.x, y: by - 8 }, 0x8a7a5a, 3, 1); fish(air, a.x, by, t, 1.1); hi.lineStyle(3, 0x7affd8, 0.5); hi.strokeCircle(a.x, by, 30 + ((t * 40) % 60)); }
      if (up < 1) { bar(a.rope.x, a.rope.y - 52, 56, up, 0xd8c8a0); }
      const boss = v.husks.find((q) => q.variant.id === JAW), hot = up >= 1 && !!boss && Math.hypot(boss.x - a.x, boss.y - a.y - 40) < 90;
      if (hot) { ring(a.rope.x, a.rope.y, 40, 0xff6a4a); arrow(a.rope.x, a.rope.y - 60 + Math.sin(t * 9) * 6, Math.PI / 2, 0xff6a4a); }
      if (v.carrying(v.mySlot) >= 0 && up >= 1 && bait <= 0) { ring(a.x, a.y + 34, 44, 0x7affd8); arrow(a.x, a.y - 4 + Math.sin(t * 5) * 5, Math.PI / 2, 0x7affd8); }
    });
    for (const q of v.th) if (q[2] !== T_DELIVERED) { fish(q[2] === T_CARRIED ? hi : g, q[0], q[1] - (q[2] === T_CARRIED ? 46 : 6), t, 1); if (q[2] === T_GROUND) ring(q[0], q[1], 30, 0x7affd8); }
  },
  onFx: (kind, [x, y]) => kind === 'drop' ? { ms: 620, paint: ({ hi }, k) => { spray(hi, x, y, k, 120, 16, 0xd8ccb0); for (let i = 0; i < 6; i++) { hi.lineStyle(3, 0x0a1418, 1 - k); hi.lineBetween(x, y, x + Math.cos(i) * 90 * k, y + Math.sin(i) * 60 * k); } } }
    : kind === 'inhale' ? { ms: 1000, paint: ({ hi }, k) => { for (let i = 0; i < 3; i++) { const q = 1 - ((k + i / 3) % 1); hi.lineStyle(5, 0x7affd8, 0.6 * (1 - q)); hi.strokeCircle(x, y, 60 + q * 320); } } }
      : { ms: 500, paint: ({ hi }, k) => spray(hi, x, y, k, 60, 10, 0x7affd8) },
};
function fish(g: Parameters<typeof spray>[0], x: number, y: number, t: number, s: number): void {
  const w = Math.sin(t * 6 + x) * 4 * s;
  g.fillStyle(0x7affd8, 0.13); g.fillCircle(x, y, 26 * s); g.fillStyle(0x0c3a34, 1); g.fillEllipse(x, y, 40 * s, 22 * s); g.fillTriangle(x - 16 * s, y, x - 32 * s, y - 12 * s + w, x - 32 * s, y + 12 * s + w);
  g.fillStyle(0x5af0c8, 1); g.fillEllipse(x, y, 35 * s, 17 * s); g.fillTriangle(x - 15 * s, y, x - 28 * s, y - 8 * s + w, x - 28 * s, y + 8 * s + w); g.fillStyle(0xd8fff0, 1); g.fillEllipse(x + 2 * s, y - 3 * s, 20 * s, 6 * s); g.fillStyle(0x0a1a18, 1); g.fillCircle(x + 11 * s, y - 1 * s, 2.6 * s);
}

// ── 5. The two-man saw ───────────────────────────────────────────────

const BOAT: Pt = { x: 640, y: 440 };
/** Four cuts round her, end to end. */
const CUTS: [Pt, Pt][] = [[{ x: 500, y: 350 }, { x: 780, y: 350 }], [{ x: 800, y: 370 }, { x: 800, y: 520 }], [{ x: 780, y: 545 }, { x: 500, y: 545 }], [{ x: 480, y: 520 }, { x: 480, y: 370 }]];
/** v: [cut, how far 0–1, end 1 held (s), end 2 held (s), stroke, then three holes of x, y, age (−1.5 cracking … 0 open … 7 gone)]. */
export const iceSaw: Script = {
  name: 'the two-man ice saw',
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0, 99, 0, 0, 99, 0, 0, 99); h.tally(0, 4); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1, a = v[2] > 0, b = v[3] > 0;
    v[2] = Math.max(0, v[2] - h.dt); v[3] = Math.max(0, v[3] - h.dt);
    const go = a && b ? 1 : alone && (a || b) ? 0.6 : 0;
    if (go) {
      v[1] += (h.dt / 7) * go; v[4] += h.dt * 5 * go;
      if (h.rnd() < h.dt * 3) h.sfx('skate', 0.35);
      if (v[1] >= 1) { v[1] = 0; v[0]++; h.sfx('ice-shatter', 0.8); h.shards(1); h.tally(v[0], 4); if (v[0] >= 4) { h.fx('free', BOAT.x, BOAT.y); h.sfx('splash', 1); h.done(); return; } h.say(['One side. Mind where you stand: it is thin.', 'Two. Do not stand still too long.', 'Last one!'][v[0] - 1]); h.summon(null); h.summon(null); }
    }
    for (let i = 0; i < 3; i++) {
      const n = 5 + i * 3;
      if (v[n + 2] < 90) {
        const was = v[n + 2]; v[n + 2] += h.dt;
        if (was < 0 && v[n + 2] >= 0) { h.fx('hole', v[n], v[n + 1]); h.sfx('ice-shatter', 0.8); for (const p of h.people) if (Math.hypot(p.x - v[n], p.y - v[n + 1]) < 50) { h.hurt(p.id, 36); const d = Math.hypot(p.x - v[n], p.y - v[n + 1]) || 1; h.shove(p.id, ((p.x - v[n]) / d) * 420 + 30, ((p.y - v[n + 1]) / d) * 420); } h.smite(v[n], v[n + 1], 48, 130); }
        if (v[n + 2] > 7) v[n + 2] = 99;
      } else if (h.age > 6 + i * 3 && h.rnd() < h.dt / 5) {
        // It cracks where the weight is, but never under both ends of the saw.
        const p = h.people[Math.floor(h.rnd() * h.people.length)];
        if (p && !CUTS[Math.min(3, v[0])].some((e) => dist(e, p) < 90)) { v[n] = p.x; v[n + 1] = p.y; v[n + 2] = -1.5; h.sfx('ice-wall', 0.6); }
      }
    }
    h.progress((v[0] + v[1]) / 4);
  },
  focus: (v, _who, see) => { const c = CUTS[v.v[0]]; if (c) c.forEach((e, i) => see(i, e.x, e.y, v.v[2 + i] > 0 ? 'Keep sawing' : "Take an end of the saw", v.v[1], 66)); },
  use: (h, i) => { h.v[2 + i] = 0.3; },
  jobs: (h, p) => nearFirst(p, (CUTS[h.v[0]] ?? []).map((e, i): Job => ({ key: `end${i}`, ...e, work: true }))),
  crew: 1,
  anchor: () => ({ x: 640, y: 470, r: 200 }),
  harm: (v, x, y) => { for (let i = 0; i < 3; i++) { const n = 5 + i * 3; if (v.v[n + 2] >= 0 && v.v[n + 2] < 7 && Math.hypot(x - v.v[n], (y - v.v[n + 1]) * 1.3) < 44) return 14; } return 0; },
  danger: (v, x, y) => { for (let i = 0; i < 3; i++) { const n = 5 + i * 3; if (v.v[n + 2] < 7 && Math.hypot(x - v.v[n], (y - v.v[n + 1]) * 1.3) < 62) return true; } return false; },
  goal: (v) => ((v.v[2] > 0) !== (v.v[3] > 0) ? 'It takes two. Take the other end!' : null),
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    for (let i = 0; i < 3; i++) {
      const n = 5 + i * 3, x = v.v[n], y = v.v[n + 1], a = v.v[n + 2];
      if (a > 7) continue;
      const k = a < 0 ? 1 + a / 1.5 : 1;
      for (let c = 0; c < 9; c++) { const q = c * 0.7 + x, l = (34 + (c % 3) * 16) * k; g.lineStyle(3, 0x1a4a6a, 0.9); g.lineBetween(x, y, x + Math.cos(q) * l, y + Math.sin(q) * l * 0.75); g.lineStyle(1.5, 0xf4feff, 0.9); g.lineBetween(x + 2, y, x + Math.cos(q) * l + 2, y + Math.sin(q) * l * 0.75); }
      if (a < 0) { ring(x, y, 48, 0xff6a5a); continue; }
      const fade = clamp01((7 - a) / 1.5);
      fillPts(g, wobble(x, y, 50, 38, 0, i * 3, 0.1), 0xeafaff, 0.95 * fade); fillPts(g, wobble(x, y, 43, 32, 0, i * 3, 0.1), 0x0c3a58, fade); fillPts(g, wobble(x, y + 3, 34, 24, t, i * 3, 0.06), 0x062238, fade);
      g.lineStyle(2, 0x9adcf4, 0.6 * fade); g.strokeEllipse(x, y + 2, 30 + Math.sin(t * 3) * 6, 14);
    }
    // The ship's boat, up to her gunwales in it.
    const { x, y } = BOAT, free = v.v[0] >= 4, bob = free ? Math.sin(t * 2.4) * 5 : 0;
    if (free) fillPts(g, wobble(x, y + 6, 164, 88, t, 2, 0.04), 0x0c3a58, 0.95);
    fillPts(g, wobble(x, y + 6, 148, 60, 0, 5, 0.06), 0xf0fbff, 0.7);
    const hull = (s: number, c: number, dy: number) => { g.fillStyle(c, 1); g.beginPath(); g.moveTo(x - 132 * s, y - 10 + dy + bob); g.lineTo(x - 104 * s, y - 38 * s + dy + bob); g.lineTo(x + 92 * s, y - 38 * s + dy + bob); g.lineTo(x + 140 * s, y + dy + bob); g.lineTo(x + 92 * s, y + 38 * s + dy + bob); g.lineTo(x - 104 * s, y + 38 * s + dy + bob); g.closePath(); g.fillPath(); };
    hull(1, 0x120c0a, 8); hull(0.97, 0x7a3a2a, 2); hull(0.9, 0xc8a878, 0); hull(0.8, 0x5a4028, 2);
    for (let i = -2; i <= 2; i++) { g.fillStyle(0x3a2818, 1); g.fillRect(x + i * 40 - 9, y - 32 + bob, 18, 66); g.fillStyle(0xa88458, 1); g.fillRect(x + i * 40 - 7, y - 32 + bob, 14, 62); }
    for (const s of [-1, 1]) { g.lineStyle(7, 0x120c0a, 1); g.lineBetween(x - 70, y + s * 16 + bob, x + 74, y + s * 20 + bob); g.lineStyle(4, 0xd8bc88, 1); g.lineBetween(x - 70, y + s * 16 + bob, x + 74, y + s * 20 + bob); }
    CUTS.forEach(([a, b], i) => {
      const done = i < v.v[0], k = done ? 1 : i === v.v[0] ? v.v[1] : 0;
      for (let d = 0; d < 1; d += 0.06) { g.fillStyle(0xffffff, 0.5); g.fillCircle(a.x + (b.x - a.x) * d, a.y + (b.y - a.y) * d, 2.4); }
      if (k > 0) { g.lineStyle(12, 0xf0fbff, 0.9); g.lineBetween(a.x, a.y, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k); g.lineStyle(7, 0x0c3a58, 1); g.lineBetween(a.x, a.y, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k); }
      if (i !== v.v[0]) return;
      const l = dist(a, b), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, s = Math.sin(v.v[4]) * 16, p = { x: a.x + ux * (s + 14), y: a.y + uy * (s + 14) - 8 }, q = { x: b.x + ux * (s - 14), y: b.y + uy * (s - 14) - 8 };
      hi.lineStyle(12, 0x141a1e, 1); hi.lineBetween(p.x, p.y, q.x, q.y); hi.lineStyle(8, 0xb8c8d0, 1); hi.lineBetween(p.x, p.y, q.x, q.y); hi.lineStyle(2, 0xffffff, 0.8); hi.lineBetween(p.x, p.y - 2, q.x, q.y - 2);
      for (let d = 12; d < l - 26; d += 13) { hi.fillStyle(0x7a8a94, 1); hi.fillTriangle(p.x + ux * d, p.y + uy * d + 4, p.x + ux * (d + 9), p.y + uy * (d + 9) + 4, p.x + ux * (d + 4.5) - uy * 6, p.y + uy * (d + 4.5) + ux * 6 + 5); }
      for (const [e, n] of [[p, 0], [q, 1]] as const) { hi.fillStyle(0x140c08, 1); hi.fillRoundedRect(e.x - 7, e.y - 22, 14, 34, 4); hi.fillStyle(0xc8743a, 1); hi.fillRoundedRect(e.x - 5, e.y - 20, 10, 30, 3); if (v.v[2 + n] <= 0) { ring((n ? b : a).x, (n ? b : a).y + 8, 34, 0xffd070); arrow(e.x, e.y - 42 + Math.sin(t * 4 + n) * 5, Math.PI / 2, 0xffd070); } }
      if (v.v[1] > 0) bar((a.x + b.x) / 2, (a.y + b.y) / 2 - 34, 90, v.v[1], 0x9ae0ff);
      if (v.v[2] > 0 && v.v[3] > 0) for (let n = 0; n < 8; n++) { const u = (t * 2 + n / 8) % 1; hi.fillStyle(0xffffff, 1 - u); hi.fillCircle(a.x + (b.x - a.x) * v.v[1] + Math.cos(n * 2) * 30 * u, a.y + (b.y - a.y) * v.v[1] - Math.sin(u * 3.1) * 22, 3); }
    });
  },
  onFx: (kind, [x, y]) => ({ ms: 700, paint: ({ hi }, k) => { spray(hi, x, y, k, kind === 'free' ? 190 : 90, kind === 'free' ? 22 : 12, 0xe8faff); } }),
};

// ── 6. Burn the slick ────────────────────────────────────────────────

const SLICKS: (Pt & { r: number })[] = [{ x: 250, y: 300, r: 74 }, { x: 390, y: 330, r: 76 }, { x: 530, y: 310, r: 78 }, { x: 590, y: 440, r: 74 }];
const TAP: Pt = { x: 900, y: 610 }, TORCH: Pt = { x: 660, y: 580 };
const burnt = (h: Host): number => ([7, 7, 7, 11, 14][h.party]);
const inSlick = (v: View, x: number, y: number, lit: boolean): number => SLICKS.findIndex((s, i) => (lit ? v.v[1 + i] < 0 : v.v[1 + i] >= 1) && Math.hypot(x - s.x, (y - s.y) * 1.25) < s.r);
/** v: [burned, then each slick (0 dry … 1 poured; below 0 it is burning, seconds left)]. th: barrels in arms. */
export const slick: Script = {
  name: 'pour the road and burn them on it',
  begin: (h) => { h.v.push(0, 0, 0, 0, 0); h.tally(0, burnt(h)); },
  tick: (h) => {
    const v = h.v;
    SLICKS.forEach((s, i) => { if (v[1 + i] >= 0) return; v[1 + i] = Math.min(0, v[1 + i] + h.dt); for (const k of h.husks) if (Math.hypot(k.x - s.x, (k.y - s.y) * 1.25) < s.r + 10) k.takeForeignDamage(150 * h.dt + 1); });
    for (let i = h.th.length - 1; i >= 0; i--) if (h.th[i][2] === T_GROUND && Math.hypot(h.th[i][0] - TAP.x, h.th[i][1] - TAP.y) < 30) h.th.splice(i, 1);
    if (v[0] >= burnt(h)) h.done();
  },
  killed: (h, k) => { if (inSlick(h, k.x, k.y, true) < 0 || h.v[0] >= burnt(h)) return; h.v[0]++; h.tally(h.v[0], burnt(h)); if (h.v[0] === burnt(h) >> 1) h.say('Half of them. Pour it again!'); },
  focus: (v, who, see) => {
    if (v.carrying(who) >= 0) { SLICKS.forEach((s, i) => { if (v.v[1 + i] >= 0 && v.v[1 + i] < 1) see(10 + i, s.x, s.y, 'Pour it out', v.v[1 + i], 84); }); return; }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(30 + i, q[0], q[1], 'Take the barrel'); });
    see(0, TAP.x, TAP.y, 'Fill a barrel', 0, 72);
    if (SLICKS.some((_, i) => v.v[1 + i] >= 1)) see(1, TORCH.x, TORCH.y, 'Throw the torch', 0, 72);
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key >= 30) { if (p.tap || p.bot) h.take(key - 30, p.id); return; }
    if (key >= 10) { const i = key - 10; v[1 + i] = Math.min(1, v[1 + i] + (h.dt / 1.2) * p.rate); if (v[1 + i] >= 1) { const c = h.carrying(p.id); if (c >= 0) h.th.splice(c, 1); h.sfx('oil-splash', 0.8); } return; }
    if (!(p.tap || p.bot)) return;
    if (key === 0) { if (h.th.length < 4) { h.th.push([p.x, p.y, T_GROUND, 0]); h.take(h.th.length - 1, p.id); h.sfx('oil-splash', 0.5); } return; }
    if (p.bot && !ripe(h)) return;
    SLICKS.forEach((s, i) => { if (v[1 + i] >= 1) { v[1 + i] = -6.5; h.fx('whoomph', s.x, s.y, TORCH.x, TORCH.y); } });
    h.sfx('inferno', 1); h.say('BURN!');
  },
  jobs: (h, p) => {
    const v = h.v, c = h.carrying(p.id), dry = SLICKS.map((s, i) => ({ ...s, i })).filter((s) => v[1 + s.i] >= 0 && v[1 + s.i] < 1);
    if (c >= 0) return dry.length ? nearFirst(p, dry.map((s): Job => ({ key: `pour${s.i}`, x: s.x, y: s.y + 10, work: true, near: 30 }))) : [{ key: 'wait', x: TORCH.x, y: TORCH.y + 60 }];
    const out: Job[] = [];
    if (ripe(h)) out.push({ key: 'light', ...TORCH, work: true });
    if (dry.length > h.th.length) out.push({ key: `fill${p.id}`, ...TAP, work: true, many: true });
    out.push({ key: 'by', x: TORCH.x, y: TORCH.y + 34 });
    return out;
  },
  crew: 2,
  anchor: () => ({ x: 660, y: 540, r: 130 }),
  harm: (v, x, y) => (inSlick(v, x, y, true) >= 0 ? 12 : 0),
  sparesDead: true,
  // They wade in it. So do you, a little.
  speed: (v, who, x, y) => { const q = inSlick(v, x, y, false); return (q >= 0 ? (who < 0 ? 0.42 : 0.8) : 1) * (who >= 0 && v.carrying(who) >= 0 ? 0.88 : 1); },
  goal: (v) => { const n = v.husks.filter((k) => inSlick(v, k.x, k.y, false) >= 0).length; return n >= 2 ? `${n} of them in the oil. Light it!` : null; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    SLICKS.forEach((s, i) => {
      const k = v.v[1 + i], pts = (q: number, tt = 0) => wobble(s.x, s.y, s.r * q, (s.r / 1.25) * q, tt, i * 4, 0.07);
      if (k === 0) { edgePts(g, pts(1), 2.5, 0x9a7ac8, 0.45); fillPts(g, pts(1), 0x181020, 0.25); } else if (k > 0) {
        fillPts(g, pts(k), 0x05040a, 0.92); fillPts(g, pts(k * 0.8, t), 0x1a1230, 0.7);
        for (let n = 0; n < 4; n++) edgePts(g, wobble(s.x, s.y, s.r * k * (0.3 + n * 0.17), (s.r / 1.25) * k * (0.3 + n * 0.17), t, i * 4 + n, 0.08), 2.5, [0x5ae0c8, 0x8a6aff, 0xff6ab0, 0xffd05a][n], 0.4);
        if (k < 1) bar(s.x, s.y - 40, 60, k, 0xb08aff);
      } else {
        const f = clamp01(-k / 1.2);
        fillPts(g, pts(1, t * 3), 0x3a0c04, 0.8 * f); fillPts(g, pts(0.86, t * 4), 0xc8380a, 0.75 * f); fillPts(g, pts(0.55, t * 5), 0xffa02a, 0.7 * f);
        for (let n = 0; n < 15; n++) { const a = n * 2.4, q = Math.sqrt((n + 0.5) / 15) * s.r * 0.92, x = s.x + Math.cos(a) * q, y = s.y + (Math.sin(a) * q) / 1.25, fl = (34 + Math.sin(t * 11 + n * 3) * 13) * f; hi.fillStyle(0xe8420c, 0.9); hi.fillTriangle(x - 12, y, x + 12, y, x + Math.sin(t * 9 + n) * 6, y - fl); hi.fillStyle(0xffd24a, 0.95); hi.fillTriangle(x - 6, y, x + 6, y, x + Math.sin(t * 9 + n) * 4, y - fl * 0.6); }
        for (let n = 0; n < 4; n++) { const u = (t * 0.6 + n / 4) % 1; air.fillStyle(0x181214, 0.35 * (1 - u) * f); air.fillCircle(s.x + Math.sin(n * 3 + t) * 34, s.y - 30 - u * 110, 14 + u * 26); }
      }
    });
    // The tap, the barrels under it, and the brazier with the torch in.
    g.fillStyle(0x0a0808, 0.5); g.fillEllipse(TAP.x + 34, TAP.y + 6, 120, 34); g.fillStyle(0x141418, 1); g.fillRoundedRect(TAP.x + 6, TAP.y - 66, 76, 70, 10); g.fillStyle(0x48505c, 1); g.fillRoundedRect(TAP.x + 10, TAP.y - 62, 68, 62, 8); g.fillStyle(0x6a7480, 1); g.fillRect(TAP.x + 16, TAP.y - 58, 10, 52);
    handWheel(g, TAP.x + 48, TAP.y - 36, 13, t * 0.3, 0xc83a2a); g.fillStyle(0x141418, 1); g.fillRect(TAP.x - 12, TAP.y - 36, 24, 12); g.fillStyle(0x05040a, 1); g.fillRect(TAP.x - 11, TAP.y - 24, 6, 18 + Math.sin(t * 6) * 3); g.fillEllipse(TAP.x - 8, TAP.y + 2, 40, 14); ring(TAP.x, TAP.y + 4, 34, 0xb08aff);
    g.fillStyle(0x0a0808, 0.5); g.fillEllipse(TORCH.x, TORCH.y + 4, 56, 18); for (const s of [-1, 1]) { g.lineStyle(6, 0x1a1412, 1); g.lineBetween(TORCH.x + s * 20, TORCH.y + 4, TORCH.x, TORCH.y - 26); } g.fillStyle(0x2c2624, 1); g.fillEllipse(TORCH.x, TORCH.y - 28, 46, 20);
    for (let n = 0; n < 5; n++) { const fl = 26 + Math.sin(t * 10 + n * 2) * 9; hi.fillStyle(n % 2 ? 0xffc83a : 0xf0580c, 0.95); hi.fillTriangle(TORCH.x - 18 + n * 9 - 7, TORCH.y - 28, TORCH.x - 18 + n * 9 + 7, TORCH.y - 28, TORCH.x - 18 + n * 9, TORCH.y - 28 - fl); }
    const hot = v.husks.filter((q) => inSlick(v, q.x, q.y, false) >= 0).length >= 2; if (hot) { ring(TORCH.x, TORCH.y, 42, 0xff6a2a); arrow(TORCH.x, TORCH.y - 84 + Math.sin(t * 8) * 6, Math.PI / 2, 0xff6a2a); }
    for (const q of v.th) { const up = q[2] === T_CARRIED ? 44 : 4, l = q[2] === T_CARRIED ? hi : g; l.fillStyle(0x0c0a10, 1); l.fillRoundedRect(q[0] - 15, q[1] - up - 20, 30, 38, 7); l.fillStyle(0x3a4654, 1); l.fillRoundedRect(q[0] - 12, q[1] - up - 17, 24, 32, 5); l.fillStyle(0xe0a02a, 1); l.fillRect(q[0] - 12, q[1] - up - 6, 24, 8); l.fillStyle(mixC(0x3a4654, 0xffffff, 0.3), 1); l.fillRect(q[0] - 9, q[1] - up - 15, 4, 28); }
    if (v.carrying(v.mySlot) >= 0) SLICKS.forEach((s, i) => { if (v.v[1 + i] >= 0 && v.v[1 + i] < 1) arrow(s.x, s.y - 40 + Math.sin(t * 5) * 5, Math.PI / 2, 0xb08aff); });
  },
  onFx: (_k, [x, y, fx, fy]) => ({ ms: 520, paint: ({ hi }, k) => { const q = Math.min(1, k * 2.2); if (q < 1) { hi.fillStyle(0xffc83a, 1); hi.fillCircle(fx + (x - fx) * q, fy + (y - fy) * q - Math.sin(q * Math.PI) * 90, 9); } else spray(hi, x, y, k, 130, 18, 0xff8a2a); } }),
};
const ripe = (h: Host): boolean => { const n = h.husks.filter((k) => inSlick(h, k.x, k.y, false) >= 0).length; return n >= (h.party <= 2 ? 1 : 3) || (n >= 1 && SLICKS.filter((_, i) => h.v[1 + i] >= 1).length >= 3); };
