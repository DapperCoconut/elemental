import { dim, lit, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, toSegment, type Job, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, type Pt } from '../../JourneyTypes';
import { post, spray } from '../kit';
import { GOLD, SILK, silk } from './art';
import { nearFirst } from './slough';

// ── 3. Cat's cradle ──────────────────────────────────────────────────

const PEGS: Pt[] = [{ x: 575, y: 128 }, { x: 800, y: 270 }, { x: 706, y: 505 }, { x: 446, y: 470 }, { x: 352, y: 250 }];
/** Which peg to which: a triangle, a ring, and the star. Each starts where the last one left the thread. */
const FIGURES: number[][] = [[0, 2, 4, 0], [0, 1, 2, 3, 4, 0], [0, 2, 4, 1, 3, 0]];
const MID: Pt = { x: 576, y: 325 }, SNARE = 5.5;
const inside = (p: Pt): boolean => ((p.x - MID.x) / 235) ** 2 + ((p.y - MID.y) / 205) ** 2 < 1;
const ends = (f: number, i: number): [Pt, Pt] => [PEGS[FIGURES[f][i]], PEGS[FIGURES[f][i + 1]]];
const middle = (f: number, i: number): Pt => { const [a, b] = ends(f, i); return { x: a.x + (b.x - a.x) * (f === 2 ? 0.36 : 0.5), y: a.y + (b.y - a.y) * (f === 2 ? 0.36 : 0.5) }; };
/** v: [figure, strands run, five strands (0 not yet, up to 1 whole, below 0 bitten through and being mended), snare (s), figure it was]. th[0]: the spool. */
export const cradle: Script = {
  name: "run the cat's cradle",
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0, 0, 0); h.th.push([PEGS[0].x, PEGS[0].y + 34, T_GROUND, 0]); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, f = v[0]; v[7] = Math.max(0, v[7] - h.dt); if (f >= 3) { if (v[7] <= 0) h.done(); return; }
    const n = FIGURES[f].length - 1;
    // They cannot see it. They can chew it.
    for (let i = 0; i < v[1]; i++) if (v[2 + i] > 0) {
      const [a, b] = ends(f, i), at = h.husks.filter((k) => { const q = toSegment(k, a, b); return q.d < 24 && q.k > 0.06 && q.k < 0.94; }).length;
      if (at) { v[2 + i] -= (h.dt / (h.party === 1 ? 5 : 3.4)) * Math.min(2, at); if (v[2 + i] <= 0) { v[2 + i] = -1; const m = middle(f, i); h.fx('twang', m.x, m.y); h.sfx('snap-back', 0.9); h.say(['They have bitten one through. Knot it!', 'Another strand gone! Somebody knot it up.', 'Chewed. Honestly. Were they raised in a barn?'][Math.floor(h.rnd() * 3)]); } }
      else v[2 + i] = Math.min(1, v[2 + i] + h.dt / 9);
    }
    const q = h.th[0]; if (q?.[2] === T_GROUND && dist({ x: q[0], y: q[1] }, MID) > 420) h.th[0] = [PEGS[FIGURES[f][v[1]]].x, PEGS[FIGURES[f][v[1]]].y + 34, T_GROUND, 0];
    if (v[1] >= n && v.slice(2, 2 + n).every((k) => k > 0)) { // Closed: and whatever is in it, is in it.
      v[8] = f; v[0]++; v[1] = 0; for (let i = 2; i < 7; i++) v[i] = 0; v[7] = SNARE; h.tally(v[0], 3); h.shards(2); h.sfx('portal', 0.7); h.sfx('stretch', 0.8); h.fx('close', MID.x, MID.y);
      for (const k of h.husks) if (inside(k)) k.takeForeignDamage(95);
      h.say(['It shuts! Look at them. Like flies in a pantry. Hit them while they are stuck!', 'Again! The next one is the hard one. Over, over, under.', 'The whole star. My grandmother would have cried. Go, it will hold the door!'][f], 'Old Bobbin');
      if (v[0] < 3) { h.summon(null); h.summon(isleHusk('slime', f ? 'turnkey' : 'greyling')); } else h.th.length = 0;
    }
    h.progress((v[0] + (v[0] < 3 ? v[1] / (FIGURES[v[0]].length - 1) : 0)) / 3);
  },
  focus: (v, who, see) => {
    const f = v.v[0], n = v.v[1], q = v.th[0]; if (f >= 3) return;
    for (let i = 0; i < n; i++) if (v.v[2 + i] < 0) { const m = middle(f, i); see(10 + i, m.x, m.y, 'Knot it back together', 1 + v.v[2 + i], 64); }
    if (!q || n >= FIGURES[f].length - 1) return;
    if (q[2] === T_GROUND) see(0, q[0], q[1], 'Take the thread'); else if (v.carrying(who) === 0) { const p = PEGS[FIGURES[f][n + 1]]; see(1, p.x, p.y, 'Round the peg', 0, 66); }
    else if (Math.floor(q[3] / 1000) >= 10) see(2, q[0], q[1], 'Give me that', 0, 48);
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key >= 10) { const i = 2 + key - 10; v[i] = Math.min(0, v[i] + (h.dt / 1.5) * p.rate); if (v[i] >= 0) { v[i] = 1; h.sfx('snap-back', 0.4); } return; }
    if (key === 0 || (key === 2 && p.tap && !p.bot)) { h.take(0, p.id); return; }
    if (key !== 1) return;
    v[2 + v[1]] = 1; v[1]++; h.sfx('guitar-solo', 0.18); h.sfx('ui-drop', 0.7); const at = PEGS[FIGURES[v[0]][v[1]]]; h.fx('peg', at.x, at.y);
    if (v[1] >= FIGURES[v[0]].length - 1) h.th[0] = [at.x, at.y + 34, T_GROUND, 0];
  },
  jobs: (h, p) => {
    const v = h.v, f = v[0], n = v[1], q = h.th[0]; if (f >= 3 || !q) return [];
    const cut = nearFirst(p, Array.from({ length: n }, (_, i) => i).filter((i) => v[2 + i] < 0).map((i): Job => ({ key: `knot${i}`, ...middle(f, i), work: true })));
    if (n >= FIGURES[f].length - 1) return cut;
    if (h.carrying(p.id) === 0) { const to = PEGS[FIGURES[f][n + 1]]; return [{ key: `peg${n}`, x: to.x, y: to.y + 22, work: true, near: 16 }]; }
    return q[2] === T_GROUND ? [{ key: 'spool', x: q[0], y: q[1], work: true }, ...cut] : cut;
  },
  anchor: () => ({ ...MID, r: 200 }),
  // It is wound tight, and it does not want to come.
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.7 : 1),
  pace: (h, k) => (h.v[7] > 0 && inside(k) ? 0 : 1),
  goal: (v) => { const f = v.v[0]; if (v.v[7] > 0) return 'They are stuck fast. Hit them!'; if (f >= 3) return null; const cut = v.v.slice(2, 7).filter((k) => k < 0).length; return cut ? `${cut > 1 ? `${cut} strands` : 'A strand'} bitten through. Knot it!` : null; },
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    const f = v.v[0], n = v.v[1], q = v.th[0], sn = v.v[7];
    if (sn > 0) { // The last figure, shut, and closing in.
      const a = clamp01(sn / 0.8), F = v.v[8]; for (let i = 0; i < FIGURES[F].length - 1; i++) silk(hi, ...ends(F, i), 5 * a + 1, a, t, 0xfff4c8);
      for (let r = 1; r < 5; r++) { hi.lineStyle(2.4, 0xfffbe8, 0.7 * a); hi.beginPath(); for (let i = 0; i <= 5; i++) { const p = PEGS[i % 5], x = MID.x + (p.x - MID.x) * r * 0.21, y = MID.y + (p.y - MID.y) * r * 0.21; if (i) hi.lineTo(x, y); else hi.moveTo(x, y); } hi.strokePath(); }
      for (const k of v.husks) if (inside(k)) for (let i = 0; i < 5; i++) { hi.lineStyle(3, 0xffffff, 0.85 * a); hi.strokeEllipse(k.x, k.y - 14 + i * 8, 42 - Math.abs(i - 2) * 5, 9); }
    }
    PEGS.forEach((p, i) => { post(g, p.x, p.y, 40, 0x7a5c3a, true); g.fillStyle(0x1a140e, 1); g.fillCircle(p.x, p.y - 42, 8.5); g.fillStyle([0xe86a7a, 0xffb84a, 0x7ad87a, 0x6ab8f0, 0xb88af0][i], 1); g.fillCircle(p.x, p.y - 42, 6.5); g.fillStyle(0xffffff, 0.7); g.fillCircle(p.x - 2, p.y - 44, 2); });
    if (f >= 3 || !q) return;
    const F = FIGURES[f], top = (p: Pt): Pt => ({ x: p.x, y: p.y - 24 });
    for (let i = n; i < F.length - 1; i++) { const [a, b] = ends(f, i), l = dist(a, b); for (let d = 10; d < l; d += 20) { g.fillStyle(SILK, 0.4); g.fillCircle(a.x + ((b.x - a.x) * d) / l, a.y - 16 + ((b.y - a.y) * d) / l, i === n ? 3.4 : 2.2); } }
    for (let i = 0; i < n; i++) {
      const [a, b] = ends(f, i), k = v.v[2 + i], m = middle(f, i);
      if (k > 0) { silk(hi, top(a), top(b), 4.5, k, t, k < 0.6 ? 0xffb8a0 : SILK); if (k < 0.95) { bar(m.x, m.y - 44, 46, k, k < 0.5 ? 0xff7a5a : 0xffd070); } continue; }
      const cutA = { x: m.x + (a.x - m.x) * 0.35, y: m.y + (a.y - m.y) * 0.35 + 16 }, cutB = { x: m.x + (b.x - m.x) * 0.35, y: m.y + (b.y - m.y) * 0.35 + 16 }; silk(hi, top(a), cutA, 3.5, 0.3, t); silk(hi, cutB, top(b), 3.5, 0.3, t);
      ring(m.x, m.y, 34, 0xff7a5a); arrow(m.x, m.y - 48 + Math.sin(t * 8) * 5, Math.PI / 2, 0xff7a5a); if (k > -1) bar(m.x, m.y - 42, 54, 1 + k, 0xff9a7a);
    }
    if (n >= F.length - 1) return;
    const from = PEGS[F[n]], to = PEGS[F[n + 1]], held = q[2] === T_CARRIED;
    if (held) { silk(hi, top(from), { x: q[0], y: q[1] - 34 }, 4, 0.75, t, 0xfff4c8); spool(hi, q[0], q[1] - 42, t * 6); ring(to.x, to.y + 6, 36, 0x8affb0); arrow(to.x, to.y - 66 + Math.sin(t * 5) * 5, Math.PI / 2, 0x8affb0); }
    else { spool(g, q[0], q[1] - 4, 0); ring(q[0], q[1], 30, GOLD); arrow(q[0], q[1] - 36 + Math.sin(t * 5) * 5, Math.PI / 2, GOLD); }
  },
  onFx: (kind, [x, y]) => kind === 'close' ? { ms: 900, paint: ({ hi }, k) => { hi.lineStyle(7 * (1 - k), 0xffffff, 1 - k); hi.strokeEllipse(x, y, 470 * (1 - k * 0.4), 410 * (1 - k * 0.4)); spray(hi, x, y, k, 220, 24, 0xfff4c8); } }
    : kind === 'peg' ? { ms: 350, paint: ({ hi }, k) => { hi.lineStyle(5 * (1 - k), 0xffffff, 1 - k); hi.strokeCircle(x, y - 24, 10 + 34 * k); } } : { ms: 450, paint: ({ hi }, k) => spray(hi, x, y - 10, k, 56, 12, 0xffffff) },
};
function spool(g: G, x: number, y: number, a: number): void {
  g.fillStyle(0x1a140e, 1); g.fillRoundedRect(x - 15, y - 14, 30, 28, 5); g.fillStyle(0xa87c4a, 1); g.fillRoundedRect(x - 13, y - 12, 26, 6, 3); g.fillRoundedRect(x - 13, y + 6, 26, 6, 3); g.fillStyle(SILK, 1); g.fillRect(x - 10, y - 7, 20, 14);
  for (let i = 0; i < 5; i++) { g.lineStyle(1.6, 0xb8b8c0, 1); const o = ((a + i * 3) % 14 + 14) % 14; g.lineBetween(x - 10, y - 7 + o, x + 10, y - 9 + o + 3); }
}

// ── 4. Throw a shadow ────────────────────────────────────────────────

/** Three of the brood in stone. The lamp hangs high, so a shadow is a fixed part of the way from the lamp to the statue, again. */
export const STATUES: Pt[] = [{ x: 430, y: 330 }, { x: 640, y: 260 }, { x: 710, y: 430 }];
const REACHES = 0.46, CLOSE = 30;
/** Where the lamp has to be, round by round: from here… to here, once the marks have learnt to walk. */
const SPOTS: [Pt, Pt][] = [[{ x: 530, y: 520 }, { x: 530, y: 520 }], [{ x: 330, y: 470 }, { x: 330, y: 470 }], [{ x: 330, y: 600 }, { x: 565, y: 560 }], [{ x: 570, y: 480 }, { x: 330, y: 570 }]];
const thrown = (s: Pt, l: Pt): Pt => ({ x: s.x + (s.x - l.x) * REACHES, y: s.y + (s.y - l.y) * REACHES });
const goalAt = (v: number[]): Pt => { const q = SPOTS[Math.min(3, v[0])], k = 0.5 - 0.5 * Math.cos(v[2] * 0.42); return { x: q[0].x + (q[1].x - q[0].x) * k, y: q[0].y + (q[1].y - q[0].y) * k }; };
const lampAt = (v: View): Pt => ({ x: v.th[0]?.[0] ?? 0, y: v.th[0]?.[1] ?? 0 });
/** Who is standing in the light of statue `i`. The one with the lamp does not count. */
const blocked = (v: View, i: number): boolean => { const l = lampAt(v), s = STATUES[i], q = v.th[0], who = q?.[2] === T_CARRIED ? Math.floor(q[3] / 1000) : -1; const hit = (p: Pt): boolean => { const n = toSegment(p, l, s); return n.d < 15 && n.k > 0.12 && n.k < 0.9; }; return v.husks.some(hit) || v.everyone().some((p) => p.id !== who && hit(p)); };
/** v: [round, drunk 0–1, time in this round]. th[0]: the lamp. */
export const shadows: Script = {
  name: "throw the statues' shadows",
  begin: (h) => { h.v.push(0, 0, 0); h.th.push([250, 560, T_GROUND, 0]); h.tally(0, 4); },
  tick: (h) => {
    const v = h.v; v[2] += h.dt; if (v[0] >= 4) return;
    const l = lampAt(h), near = dist(l, goalAt(v)) < CLOSE + 8, on = near ? [0, 1, 2].filter((i) => !blocked(h, i)).length : 0;
    if (on >= 2) { v[1] += h.dt / (on === 2 ? 17 : h.party === 1 ? 4.2 : 5.4); if (h.rnd() < h.dt * 1.4) h.sfx('hush', 0.3); } else v[1] = Math.max(0, v[1] - h.dt / (on ? 60 : 18));
    if (v[1] >= 1) {
      v[0]++; v[1] = 0; v[2] = 0; h.tally(v[0], 4); h.shards(1); h.sfx('dark-drain', 0.8); h.fx('drunk', l.x, l.y);
      if (v[0] >= 4) { h.done(); return; }
      h.say(['The marks have drunk it. There are three more, further round.', 'Now look. The marks have got up. They are WALKING.', 'Last one. Walk with them. Keep out of your own light!'][v[0] - 1]); h.summon(null); h.summon(isleHusk('slime', v[0] === 2 ? 'hollow' : 'greyling'));
    }
    h.progress((v[0] + v[1]) / 4);
  },
  focus: (v, who, see) => { const q = v.th[0]; if (!q || v.carrying(who) === 0) return; if (q[2] === T_GROUND) see(0, q[0], q[1], 'Take the lamp'); else if (Math.floor(q[3] / 1000) >= 10) see(1, q[0], q[1], 'I will hold the lamp', 0, 48); },
  use: (h, k, p) => { if (k === 0 || (p.tap && !p.bot)) h.take(0, p.id); },
  jobs: (h, p) => { const q = h.th[0]; if (h.v[0] >= 4 || !q) return []; if (h.carrying(p.id) === 0) return [{ key: 'stand', ...goalAt(h.v), near: 10 }]; return q[2] === T_GROUND ? [{ key: 'lamp', x: q[0], y: q[1], work: true }] : []; },
  // The rest stay out from between.
  anchor: (h) => { const l = lampAt(h); const d = dist(l, { x: 593, y: 340 }) || 1; return { x: l.x + ((l.x - 593) / d) * 70, y: Math.min(650, l.y + ((l.y - 340) / d) * 70), r: 130 }; },
  speed: (v, who) => (who >= 0 && v.carrying(who) === 0 ? 0.86 : 1),
  // What light is for: they crawl in it.
  pace: (h, k) => (dist(k, lampAt(h)) < 230 ? 0.68 : 1.12),
  lights: (v) => { const l = lampAt(v); return [{ x: l.x, y: l.y - 20, r: 310 }, ...STATUES.map((s) => ({ x: s.x, y: s.y - 30, r: 120, a: 0.75 })), ...STATUES.map((s) => ({ ...thrown(s, goalAt(v.v)), r: 80, a: 0.8 }))]; },
  goal: (v) => { if (v.v[0] >= 4) return null; const l = lampAt(v); if (v.th[0]?.[2] !== T_CARRIED) return 'Somebody pick up the lamp'; if (dist(l, goalAt(v.v)) > CLOSE + 8) return null; const n = [0, 1, 2].filter((i) => blocked(v, i)).length; return n ? 'Something is in the light. Shift it!' : 'That is it. Hold it THERE'; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const l = lampAt(v), held = v.th[0]?.[2] === T_CARRIED, at = goalAt(v.v), over = v.v[0] >= 4, near = dist(l, at) < CLOSE + 8;
    STATUES.forEach((s, i) => {
      const m = thrown(s, at), q = thrown(s, l), stop = blocked(v, i), on = near && !stop && !over;
      if (!over) mark(g, m.x, m.y, i, t, on ? 1 : clamp01(1 - dist(l, at) / 260) * 0.5, v.v[0] >= 2);
      // The shadow: from its foot, out along the floor, wider as it goes, with a hood on the end.
      const a = Math.atan2(q.y - s.y, q.x - s.x), nx = -Math.sin(a), ny = Math.cos(a), al = stop ? 0.22 : on ? 0.85 : 0.62, c = on ? 0x2a0a4a : 0x050308;
      g.fillStyle(c, al); g.beginPath(); g.moveTo(s.x + nx * 15, s.y + ny * 15); g.lineTo(q.x + nx * 17, q.y + ny * 17); g.lineTo(q.x - nx * 17, q.y - ny * 17); g.lineTo(s.x - nx * 15, s.y - ny * 15); g.closePath(); g.fillPath();
      g.fillEllipse(q.x, q.y, 64, 56); g.fillCircle(q.x + Math.cos(a) * 24, q.y + Math.sin(a) * 24, 15); if (on) for (const e of [-1, 1]) { g.fillStyle(0xe8c8ff, 0.7 + 0.3 * Math.sin(t * 9)); g.fillCircle(q.x + Math.cos(a) * 26 + nx * e * 6, q.y + Math.sin(a) * 26 + ny * e * 6, 3.2); }
      if (!over) { air.lineStyle(2, stop ? 0xff6a4a : 0xffe8b0, stop ? 0.5 : 0.16); air.lineBetween(l.x, l.y - 40, s.x, s.y - 30); }
      statue(hi, s.x, s.y, i, on, t);
    });
    // A lamp on a crook.
    const y = l.y - (held ? 46 : 14), sw = Math.sin(t * 2.4) * 3, to = held ? hi : g; to.lineStyle(6, 0x120e0a, 1); to.lineBetween(l.x + 15, l.y + 8, l.x + 15, y - 34); to.lineBetween(l.x + 15, y - 34, l.x + sw, y - 34); to.lineStyle(3, 0x8a6a44, 1); to.lineBetween(l.x + 15, l.y + 8, l.x + 15, y - 34); to.lineBetween(l.x + 15, y - 34, l.x + sw, y - 34);
    hi.fillStyle(0x120e0a, 1); hi.fillRoundedRect(l.x + sw - 11, y - 27, 22, 28, 5); hi.fillStyle(0xfff0b8, 1); hi.fillRoundedRect(l.x + sw - 8, y - 22, 16, 19, 3); hi.fillStyle(0xffa83a, 1); hi.fillTriangle(l.x + sw - 5, y - 5, l.x + sw + 5, y - 5, l.x + sw, y - 19 + Math.sin(t * 13) * 2); for (let i = 3; i > 0; i--) { air.fillStyle(0xffd88a, 0.055); air.fillCircle(l.x + sw, y - 12, i * 36); }
    if (over) return;
    if (!held) { ring(l.x, l.y, 32, GOLD); arrow(l.x, l.y - 74 + Math.sin(t * 5) * 5, Math.PI / 2, GOLD); }
    if (v.v[1] > 0.01) bar(l.x, l.y - 98, 76, v.v[1], 0xc89aff);
    if (v.v[2] > 11 && !near) { g.lineStyle(3, 0xffe8b0, 0.3 + 0.25 * Math.sin(t * 5)); g.strokeCircle(at.x, at.y, 26); } // For the slow of geometry.
  },
  onFx: (_k, [x, y]) => ({ ms: 900, paint: ({ hi }, k) => { for (const s of STATUES) { hi.lineStyle(5 * (1 - k), 0xc89aff, 1 - k); hi.strokeEllipse(s.x, s.y - 26, 40 + 110 * k, 60 + 90 * k); } spray(hi, x, y - 40, k, 70, 12, 0xffe8b0); } }),
};
/** A mark on the floor in the shape of the shadow it is owed. */
function mark(g: G, x: number, y: number, i: number, t: number, on: number, legs: boolean): void {
  const c = [0xff9ad0, 0x9ad0ff, 0xc8ff9a][i], b = legs ? Math.sin(t * 8 + i) * 3 : 0;
  g.fillStyle(0x07040c, 0.55); g.fillEllipse(x, y, 88, 76); g.fillStyle(c, 0.12 + 0.4 * on); g.fillEllipse(x, y, 78, 66);
  g.lineStyle(4.5, c, 0.55 + 0.45 * on); g.strokeEllipse(x, y + b * 0.4, 78, 66); g.lineStyle(2, c, 0.5); g.strokeEllipse(x, y + b * 0.4, 60, 50);
  for (let n = 0; n < 8; n++) { const a = n * 0.785 + t * 0.25; g.fillStyle(c, 0.8); g.fillCircle(x + Math.cos(a) * 45, y + Math.sin(a) * 38, 2.8); }
  for (const s of [-1, 1]) { g.fillStyle(c, 0.9); g.fillEllipse(x + s * 9, y - 4, 7, 10); if (legs) { g.fillCircle(x + s * 17, y + 38 + s * b, 6); } }
}
/** A hooded broodling in black stone, badge on the chest so you can tell whose. */
function statue(g: G, x: number, y: number, i: number, on: boolean, t: number): void {
  const c = [0x5a4a66, 0x4a566a, 0x4e5a4a][i];
  g.fillStyle(0x050308, 0.5); g.fillEllipse(x, y + 8, 74, 24); g.fillStyle(0x0a070e, 1); g.fillRoundedRect(x - 30, y - 12, 60, 24, 5); g.fillStyle(dim(c, 0.25), 1); g.fillRoundedRect(x - 27, y - 10, 54, 19, 4); g.fillStyle(lit(c, 0.2), 1); g.fillRect(x - 27, y - 10, 54, 4);
  g.fillStyle(0x0a070e, 1); g.fillEllipse(x, y - 34, 50, 58); g.fillStyle(c, 1); g.fillEllipse(x, y - 34, 44, 52); g.fillStyle(lit(c, 0.22), 1); g.fillEllipse(x - 8, y - 42, 17, 32); g.fillStyle(dim(c, 0.4), 1); for (let n = 0; n < 4; n++) g.fillRect(x - 12, y - 30 + n * 6, 24, 2.4);
  g.fillStyle(0x0a070e, 1); g.fillCircle(x, y - 62, 19); g.fillStyle(lit(c, 0.08), 1); g.fillCircle(x, y - 62, 16); for (const s of [-1, 1]) { g.fillStyle(0x0a070e, 1); g.fillCircle(x + s * 6, y - 63, 4.6); if (on) { g.fillStyle(0xe8c8ff, 0.7 + 0.3 * Math.sin(t * 8)); g.fillCircle(x + s * 6, y - 63, 3.2); } }
  const b = [0xff9ad0, 0x9ad0ff, 0xc8ff9a][i]; g.fillStyle(0x0a070e, 1); g.fillCircle(x, y - 44, 6.5); g.fillStyle(b, 1); g.fillCircle(x, y - 44, 4.6);
}
