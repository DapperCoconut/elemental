import { mixC, type G } from '../../../../isles/art/IsleArt';
import { dist, isleHusk, toSegment, type Job, type Script, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { fillPts, handWheel, rope, spray, wobble } from '../kit';
import { glass, minding, nearFirst, noonAt, sunbeam } from './noon';

// ── 1. Turn the mirrors ──────────────────────────────────────────────

/** Six glasses, then three locks, then two bare bits of wall. */
const NODES: Pt[] = [
  { x: 600, y: 210 }, { x: 330, y: 300 }, { x: 870, y: 300 }, { x: 390, y: 545 }, { x: 810, y: 545 }, { x: 600, y: 505 },
  { x: 76, y: 420 }, { x: 1124, y: 420 }, { x: 600, y: 676 }, { x: 60, y: 200 }, { x: 1140, y: 200 },
];
const LOOKS: number[][] = [[1, 2], [3, 4, 9], [10, 5, 4], [1, 6, 5], [7, 2, 5], [3, 4, 8]];
/** For each lock: which way round every glass on the road has to look. */
const ROADS: [number, number][][] = [[[0, 2], [2, 5], [5, 3], [3, 6]], [[0, 1], [1, 3], [3, 5], [5, 4], [4, 7]], [[0, 1], [1, 4], [4, 5], [5, 8]]];
const START = [0, 2, 0, 0, 1, 1], BENT = 5;
const lookOf = (v: View, i: number): number => LOOKS[i][Math.floor(v.v[3 + i]) % LOOKS[i].length];
/** Where the light goes from the top of the room: the glasses it touches, in order, and what it ends on. */
function road(v: View): number[] {
  const out = [0], seen = new Set([0]);
  for (let i = 0; ;) { const n = lookOf(v, i); out.push(n); if (n > 5 || seen.has(n)) return out; seen.add(n); i = n; }
}
/** v: [locks open, how melted this one is, bent glass held (s), then which way each of the six looks, then how far each is through a turn]. */
const mirrorsRaw: Script = {
  name: 'bounce the beam from glass to glass into the lock',
  crew: 2,
  begin: (h) => { h.v.push(0, 0, 0, ...START, 0, 0, 0, 0, 0, 0); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, path = road(h), end = path[path.length - 1], stage = v[0];
    v[2] = Math.max(0, v[2] - h.dt);
    // The bent one looks where it is told only while somebody leans on it.
    if (stage >= 1) { const want = LOOKS[BENT].indexOf(ROADS[Math.min(2, stage)].find((q) => q[0] === BENT)![1]); v[3 + BENT] = v[2] > 0 ? want : 0; }
    let a: Pt = { x: 600, y: 60 };
    for (const n of path) { const b = NODES[n]; for (const k of h.husks) if (toSegment(k, a, b).d < 30) k.takeForeignDamage(65 * h.dt); a = b; }
    if (end === 6 + stage) {
      v[1] += (h.dt / 7) * (noonAt(h).part === 'noon' ? 2 : 1);
      if (h.rnd() < h.dt * 3) h.sfx('sizzle', 0.4);
      if (v[1] >= 1) {
        v[1] = 0; v[0]++; h.tally(v[0], 3); h.shards(2); h.fx('melt', NODES[end].x, NODES[end].y); h.sfx('gear-turn', 0.9);
        if (v[0] >= 3) { h.done(); return; }
        // The whole crown shudders, and the glasses go where they like.
        for (const [i, k] of (v[0] === 1 ? [[0, 1], [1, 2], [3, 0], [4, 1]] : [[0, 1], [1, 2], [4, 0]])) v[3 + i] = k;
        h.sfx('quake', 0.6); h.say(v[0] === 1 ? 'One. The crown has slipped, and the glass in the middle has bent. Somebody has to hold that one round.' : 'Two! It has slipped again. The last lock is on the door itself.');
        h.summon(isleHusk('light', 'usher')); h.summon(null);
      }
    } else v[1] = Math.max(0, v[1] - h.dt / 30);
    h.progress((v[0] + v[1]) / 3);
  },
  focus: (v, _w, see) => { for (let i = 0; i < 6; i++) { const bent = i === BENT && v.v[0] >= 1; see(i, NODES[i].x, NODES[i].y + 20, bent ? (v.v[2] > 0 ? 'Keep hold of it' : 'Hold the bent glass round') : 'Turn the glass', bent ? 0 : v.v[9 + i], 66); } },
  use: (h, i, p) => {
    const v = h.v;
    if (i === BENT && v[0] >= 1) { v[2] = h.party === 1 ? 15 : 0.4; return; }
    v[9 + i] += h.dt / 0.7;
    if (!p.tap && v[9 + i] < 1) return;
    v[9 + i] = 0; v[3 + i] = (v[3 + i] + 1) % LOOKS[i].length; h.sfx('prism', 0.5);
  },
  jobs: (h, p) => {
    const v = h.v, way = ROADS[Math.min(2, v[0])], bent = v[0] >= 1;
    const out: Job[] = way.filter(([i, to]) => lookOf(h, i) !== to && !(bent && i === BENT)).map(([i]) => ({ key: `glass${i}`, x: NODES[i].x, y: NODES[i].y + 34, work: true, near: 24 }));
    if (h.party > 1) nearFirst(p, out);
    if (bent && (h.party > 1 || (!out.length && v[2] < 5))) out.push({ key: 'bent', x: NODES[BENT].x, y: NODES[BENT].y + 34, work: true, near: 24 });
    return out;
  },
  anchor: () => ({ x: 600, y: 440, r: 200 }),
  harm: (v, x, y) => { let a: Pt = { x: 600, y: 60 }; for (const n of road(v)) { const b = NODES[n]; if (toSegment({ x, y }, a, b).d < 15 && !NODES.some((q) => Math.hypot(q.x - x, q.y - y) < 62)) return 4; a = b; } return 0; },
  sparesDead: true,
  danger: () => false,
  goal: (v) => (v.v[0] >= 1 && v.v[2] <= 0 ? 'Somebody hold the bent glass in the middle' : null),
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const stage = Math.min(2, v.v[0]), path = road(v), want = new Map(ROADS[stage]), over = v.v[0] >= 3;
    // Brass inlay in the floor from every glass to everything it can look at.
    LOOKS.forEach((l, i) => l.forEach((n) => { const a = NODES[i], b = NODES[n], m = Math.ceil(dist(a, b) / 26); for (let k = 2; k < m - 1; k++) { g.fillStyle(0x6a4a14, 0.55); g.fillCircle(a.x + ((b.x - a.x) * k) / m, a.y + ((b.y - a.y) * k) / m + 10, 2.6); } }));
    NODES.slice(6, 9).forEach((q, i) => sunLock(g, hi, q, i < v.v[0] ? 1 : i === stage && !over ? v.v[1] : 0, i === stage && !over, t));
    if (!over) { ring(NODES[6 + stage].x, NODES[6 + stage].y, 42, 0xfff0a0); arrow(NODES[6 + stage].x, NODES[6 + stage].y - 62 + Math.sin(t * 4) * 5, Math.PI / 2, 0xfff0a0); if (v.v[1] > 0) bar(NODES[6 + stage].x, NODES[6 + stage].y - 46, 64, v.v[1], 0xffb03a); }
    for (let i = 0; i < 6; i++) {
      const q = NODES[i], to = NODES[lookOf(v, i)], a = Math.atan2(to.y - q.y, to.x - q.x), on = path.slice(0, -1).includes(i), bent = i === BENT && v.v[0] >= 1;
      g.fillStyle(0x3a2408, 0.8); g.fillEllipse(q.x, q.y + 12, 84, 34); g.fillStyle(0xe8c060, 0.9); g.fillEllipse(q.x, q.y + 10, 76, 28); g.fillStyle(0x8a6420, 1); g.fillEllipse(q.x, q.y + 10, 60, 20);
      glass(g, hi, q.x, q.y, a, on, t, 1.4, bent);
      if (!over && want.has(i) && lookOf(v, i) !== want.get(i)) { const w = NODES[want.get(i)!], b = Math.atan2(w.y - q.y, w.x - q.x); ring(q.x, q.y + 10, 48, 0xffd070); arrow(q.x + Math.cos(b) * 62, q.y - 6 + Math.sin(b) * 52, b, 0xff8a3a, 0.55 + 0.45 * Math.sin(t * 6)); }
      if (bent && !over) { ring(q.x, q.y + 10, 52, v.v[2] > 0 ? 0x8affb0 : 0xff6a4a); if (v.v[2] > 0.5) bar(q.x, q.y - 62, 56, v.v[2] / 15, 0x8affb0); }
      if (v.v[9 + i] > 0.05) bar(q.x, q.y - 54, 46, v.v[9 + i], 0xffd070);
    }
    // The beam itself, out of the throne and round the room.
    let a: Pt = { x: 600, y: 40 };
    path.forEach((n, i) => { const last = i === path.length - 1, b = { x: NODES[n].x, y: NODES[n].y - (n < 6 ? 15 : 6) }; sunbeam(last && n < 6 ? hi : air, a, b, t, 1 - i * 0.06); if (n >= 9) for (let k = 0; k < 4; k++) { const u = (t * 1.4 + k / 4) % 1; air.fillStyle(0x4a3a30, 0.5 * (1 - u)); air.fillCircle(b.x + Math.sin(k * 9) * 8, b.y - u * 40, 6 + u * 12); } a = b; });
  },
  onFx: (_k, [x, y]) => ({ ms: 800, sound: 'explosion-small', paint: ({ hi }, k) => { spray(hi, x, y, k, 130, 20, 0xffc84a); spray(hi, x, y, k, 80, 12, 0xffffff); } }),
};
export const mirrors = minding(mirrorsRaw);

/** A wax seal with a sun on it, over a brass wheel; `k` how far it has run. */
function sunLock(g: G, hi: G, q: Pt, k: number, live: boolean, t: number): void {
  g.fillStyle(0x1c1008, 1); g.fillCircle(q.x, q.y, 34); g.fillStyle(0xb8823a, 1); g.fillCircle(q.x, q.y, 31); g.fillStyle(0x4a2c10, 1); g.fillCircle(q.x, q.y, 24);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + (k >= 1 ? t * 2 : 0); g.fillStyle(0xf0cc80, 1); g.fillCircle(q.x + Math.cos(a) * 27.5, q.y + Math.sin(a) * 27.5, 2.6); }
  if (k >= 1) { g.fillStyle(0x7affa0, 0.9); g.fillCircle(q.x, q.y, 13); g.fillStyle(0xffffff, 0.8); g.fillCircle(q.x - 4, q.y - 4, 4); return; }
  const r = 22 * (1 - k * 0.55); fillPts(hi, wobble(q.x, q.y + k * 8, r + 2, r + 2 + k * 6, k > 0 ? t * 3 : 0, q.x, 0.06), 0x5a0a10, 1); fillPts(hi, wobble(q.x, q.y + k * 8, r, r + k * 6, k > 0 ? t * 3 : 0, q.x, 0.06), k > 0 ? mixC(0xc0202c, 0xff9a3a, k) : 0xc0202c, 1);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; hi.fillStyle(0xf47a6a, 1 - k); hi.fillTriangle(q.x + Math.cos(a - 0.3) * r * 0.45, q.y + Math.sin(a - 0.3) * r * 0.45, q.x + Math.cos(a + 0.3) * r * 0.45, q.y + Math.sin(a + 0.3) * r * 0.45, q.x + Math.cos(a) * r * 0.85, q.y + Math.sin(a) * r * 0.85); }
  hi.fillStyle(0xf47a6a, 1 - k); hi.fillCircle(q.x, q.y, r * 0.36);
  if (k > 0) for (let i = 0; i < 4; i++) { const u = (t * 0.8 + i / 4) % 1; hi.fillStyle(0xc0202c, 1 - u); hi.fillEllipse(q.x - 12 + i * 8, q.y + 18 + u * 22, 6, 10); }
  void live;
}

// ── 1b. The burning glass on two rails ───────────────────────────────

const CRANK: Pt[] = [{ x: 104, y: 540 }, { x: 1096, y: 540 }], X0 = 200, X1 = 1000, Y0 = 200, Y1 = 640;
const PINS: Pt[] = [{ x: 430, y: 300 }, { x: 770, y: 440 }, { x: 420, y: 450 }, { x: 740, y: 260 }], BAR: [Pt, Pt] = [{ x: 460, y: 628 }, { x: 740, y: 628 }];
/** Where the light has to be next. */
const mark = (v: View): Pt => (v.v[4] < 4 ? PINS[v.v[4]] : { x: BAR[0].x + (BAR[1].x - BAR[0].x) * v.v[5], y: BAR[0].y });
/** v: [spot x, spot y, which way x runs, which way y runs, pins burned, how burned this one is, left crank (s), right crank (s), how far the wheels have been wound]. */
export const rails: Script = {
  name: 'one burning glass, two rails, two pairs of hands',
  crew: 2,
  begin: (h) => { h.v.push(600, 420, 1, -1, 0, 0, 0, 0, 0); h.tally(0, 5); },
  tick: (h) => {
    const v = h.v, lim = [[X0, X1, 165], [Y0, Y1, 125]] as const;
    for (const i of [0, 1] as const) {
      v[6 + i] = Math.max(0, v[6 + i] - h.dt);
      if (v[6 + i] > 0) { v[i] += v[2 + i] * lim[i][2] * h.dt; if (v[i] <= lim[i][0]) { v[i] = lim[i][0]; v[2 + i] = 1; } if (v[i] >= lim[i][1]) { v[i] = lim[i][1]; v[2 + i] = -1; } }
    }
    // Halfway through, the carriage works loose and sinks unless it is kept wound.
    if (v[4] >= 2 && h.party > 1 && v[7] <= 0) v[1] = Math.min(Y1, v[1] + 9 * h.dt);
    h.smite(v[0], v[1], 38, 130 * h.dt);
    const m = mark(h), on = Math.hypot(v[0] - m.x, v[1] - m.y) < (v[4] < 4 ? 32 : 46);
    if (on) { v[5] += h.dt / (v[4] < 4 ? 2.6 : 5.5); if (h.rnd() < h.dt * 4) h.sfx('sizzle', 0.45); } else if (v[4] < 4) v[5] = Math.max(0, v[5] - h.dt / 6);
    if (v[5] >= 1) {
      h.fx('snap', m.x, m.y); h.smite(m.x, m.y, 170, 120); h.sfx(v[4] < 4 ? 'chain' : 'explosion-medium', 0.9); v[5] = 0; v[4]++; h.tally(v[4], 5); h.shards(1);
      if (v[4] >= 5) { h.done(); return; }
      if (v[4] === 2) h.say('The carriage has come loose. It sinks if nobody winds the right-hand crank.');
      if (v[4] === 4) h.say('Only the bar left. Start at one end and draw the light along it. Slowly!');
      h.summon(null); if (v[4] === 3) h.summon(isleHusk('light', 'usher'));
    }
    h.progress((v[4] + v[5]) / 5);
  },
  focus: (v, _w, see) => { see(0, CRANK[0].x, CRANK[0].y, v.v[6] > 0 ? 'Winding' : 'Wind the glass left and right', 0, 72); see(1, CRANK[1].x, CRANK[1].y, v.v[7] > 0 ? 'Winding' : 'Wind the glass up and down', 0, 72); },
  use: (h, i, p) => {
    const v = h.v, m = mark(h);
    // Let go and take hold again, and it runs the other way. A bot knows which way it wants.
    if (p.bot) { const d = i ? m.y - v[1] : m.x - v[0]; if (Math.abs(d) < 5) return; v[2 + i] = d < 0 ? -1 : 1; } else if (p.tap) v[2 + i] *= -1;
    v[6 + i] = 0.12; v[8] += h.dt; if (h.rnd() < h.dt * 2.2) h.sfx('gear-turn', 0.35);
  },
  jobs: (h, p) => {
    const v = h.v, m = mark(h), off = [m.x + (v[4] < 4 ? 0 : 8) - v[0], m.y - v[1]];
    const job = (i: number): Job => {
      const far = Math.abs(off[i]) > 9, right = Math.sign(off[i]) === v[2 + i], here = p.hold && dist(p, CRANK[i]) < 74;
      return { key: `crank${i}`, ...CRANK[i], work: p.bot ? far : far && (!here || right), near: 26 };
    };
    if (h.party > 1) return nearFirst(p, [job(0), job(1)]);
    // Alone: one rail, then the other.
    const at = dist(p, CRANK[0]) < 90 ? 0 : dist(p, CRANK[1]) < 90 ? 1 : -1;
    if (at >= 0 && Math.abs(off[at]) > 9) return [job(at)];
    return [job(Math.abs(off[0]) > 24 ? 0 : Math.abs(off[1]) > 20 ? 1 : v[4] < 4 ? Math.max(0, at) : 0)];
  },
  // It is the only bright thing in the room, and they were loyal to it once.
  lure: (h, k) => ((dist(k, h.nearest(k.x, k.y) ?? { x: 9e3, y: 0 }) < (h.party < 3 ? 120 : 230)) ? null : { x: h.v[0], y: h.v[1] }),
  anchor: (h) => ({ x: h.v[0] < 600 ? 780 : 420, y: 420, r: 150 }),
  harm: (v, x, y) => (Math.hypot(x - v.v[0], y - v.v[1]) < 40 ? 13 : 0),
  danger: (v, x, y) => Math.hypot(x - v.v[0], y - v.v[1]) < 64,
  sparesDead: true,
  goal: (v) => (v.v[4] >= 4 ? 'Draw the light along the door bar, end to end' : null),
  dark: () => 0.4,
  lights: (v) => [{ x: v.v[0], y: v.v[1], r: 210 }, { ...CRANK[0], r: 130 }, { ...CRANK[1], r: 130 }, { ...mark(v), r: 90, a: 0.7 }, ...v.everyone().map((p) => ({ x: p.x, y: p.y, r: 95, a: 0.7 }))],
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const [x, y, dx, dy, done, burn, ox, oy] = v.v, m = mark(v), hot = Math.hypot(x - m.x, y - m.y) < 40 && done < 5;
    // Scorch where it has been: old, careful, and all over.
    for (let i = 0; i < 9; i++) { g.fillStyle(0x0a0402, 0.3); g.fillEllipse(260 + i * 85, 330 + ((i * 97) % 260), 60, 26); }
    PINS.forEach((p, i) => {
      const gone = i < done, k = i === done ? burn : 0, to = { x: p.x < 600 ? 520 : 680, y: 640 };
      if (!gone) rope(g, { x: p.x, y: p.y - 4 }, to, mixC(0x8a7a6a, 0xff6a1a, k), 6, 0.8, t);
      g.fillStyle(0x0c0806, 1); g.fillCircle(p.x, p.y, 22); g.fillStyle(gone ? 0x3a2a20 : 0x7a6a5c, 1); g.fillCircle(p.x, p.y, 19); if (gone) { g.fillStyle(0x120a06, 1); g.fillCircle(p.x, p.y, 11); return; }
      for (let n = 0; n < 5; n++) { const a = n * 1.257 + 0.4; g.fillStyle(0xc8b8a0, 1); g.fillCircle(p.x + Math.cos(a) * 14, p.y + Math.sin(a) * 14, 2.6); }
      g.lineStyle(9, 0x140c08, 1); g.strokeCircle(p.x, p.y - 4, 9); g.lineStyle(5, mixC(0xd0c0a8, 0xff5a10, k), 1); g.strokeCircle(p.x, p.y - 4, 9);
      if (i === done) { ring(p.x, p.y, 38, 0xffd070); arrow(p.x, p.y - 48 + Math.sin(t * 5) * 5, Math.PI / 2, 0xffd070); if (k > 0) bar(p.x, p.y - 44, 58, k, 0xff8a2a); }
    });
    { // The door bar.
      const [a, b] = BAR, k = done >= 5 ? 1 : done === 4 ? burn : 0, cut = a.x + (b.x - a.x) * k;
      g.fillStyle(0x0c0806, 1); g.fillRoundedRect(a.x - 14, a.y - 13, b.x - a.x + 28, 28, 6); g.fillStyle(0x6a5a50, 1); g.fillRoundedRect(a.x - 10, a.y - 10, b.x - a.x + 20, 21, 4); g.fillStyle(0xa89888, 1); g.fillRect(a.x - 8, a.y - 8, b.x - a.x + 16, 4);
      for (let i = 0; i < 6; i++) { g.fillStyle(0xd8c8b0, 1); g.fillCircle(a.x + 10 + i * 52, a.y + 1, 4); }
      if (k > 0) { g.fillStyle(0x1a0602, 1); g.fillRect(a.x - 10, a.y - 5, cut - a.x + 10, 11); g.fillStyle(0xff6a1a, 0.9); g.fillRect(Math.max(a.x - 10, cut - 60), a.y - 3, Math.min(60, cut - a.x + 10), 7); }
      if (done === 4) { ring(m.x, m.y, 34, 0xffd070); arrow(m.x + 40, m.y - 30, 0, 0xffd070); }
    }
    // Overhead: two rails, the carriage, the lens hung in it, and a cone of noon.
    const ly = y - 128;
    for (const ry of [150, 512]) { air.fillStyle(0x0c0806, 0.9); air.fillRect(150, ry - 5, 900, 10); air.fillStyle(0x9a7432, 1); air.fillRect(150, ry - 3, 900, 5); }
    air.fillStyle(0x0c0806, 0.85); air.fillRect(x - 40, 138, 9, 386); air.fillRect(x + 31, 138, 9, 386); air.fillStyle(0xc89a44, 1); air.fillRect(x - 38, 140, 5, 382); air.fillRect(x + 33, 140, 5, 382); for (let i = 0; i < 9; i++) { air.lineStyle(2.5, 0x6a4a1c, 0.9); air.lineBetween(x - 36, 150 + i * 42, x + 36, 172 + i * 42); }
    for (const sx of [-36, 36]) for (const ry of [150, 512]) { air.fillStyle(0x0c0806, 1); air.fillCircle(x + sx, ry, 10); air.fillStyle(0xe8c070, 1); air.fillCircle(x + sx, ry, 7); air.lineStyle(2, 0x4a3010, 1); air.lineBetween(x + sx + Math.cos(x * 0.1) * 6, ry + Math.sin(x * 0.1) * 6, x + sx - Math.cos(x * 0.1) * 6, ry - Math.sin(x * 0.1) * 6); }
    for (const [w, al] of [[44, 0.1], [32, 0.13], [16, 0.2]] as const) { air.fillStyle(0xfff0a0, al + 0.03 * Math.sin(t * 17)); air.fillTriangle(x - w, ly + 6, x + w, ly + 6, x, y + 4); air.fillTriangle(x - w * 1.5, 80, x + w * 1.5, 80, x + w, ly); air.fillTriangle(x - w * 1.5, 80, x - w, ly, x + w, ly); }
    air.fillStyle(0x0c0806, 1); air.fillEllipse(x, ly, 104, 42); air.fillStyle(0xd8a440, 1); air.fillEllipse(x, ly, 96, 36); air.fillStyle(0x9ad8f0, 1); air.fillEllipse(x, ly, 80, 27); air.fillStyle(0xe8fbff, 1); air.fillEllipse(x - 10, ly - 4, 44, 12); air.fillStyle(0xffffff, 0.9); air.fillEllipse(x + 20, ly + 5, 14, 5);
    // The spot.
    for (const [r, c, al] of [[42, 0xff8a1a, 0.4], [28, 0xffd04a, 0.6], [14, 0xffffff, 0.95]] as const) { g.fillStyle(c, al); g.fillEllipse(x, y, r * 2 * (1 + 0.06 * Math.sin(t * 19)), r * 1.5); }
    for (let i = 0; i < (hot ? 14 : 5); i++) { const u = (t * 1.5 + i * 0.13) % 1; hi.fillStyle(i % 2 ? 0xffd04a : 0xff6a1a, 1 - u); hi.fillCircle(x + Math.sin(i * 7) * (12 + u * 26), y - u * (hot ? 62 : 34), 4 * (1 - u) + 1); }
    if (!hot) { const a = Math.atan2(m.y - y, m.x - x); if (done < 5) arrow(x + Math.cos(a) * 66, y + Math.sin(a) * 56, a, 0xfff0a0); }
    CRANK.forEach((c, i) => {
      const on = (i ? oy : ox) > 0, d = i ? dy : dx, far = Math.abs(i ? m.y - y : m.x - x) > 12;
      rope(hi, { x: c.x, y: c.y - 26 }, i ? { x: 1050, y: 512 } : { x: 150, y: 512 }, 0xa89878, 4, 0.95, t);
      handWheel(g, c.x, c.y - 8, 27, v.v[8] * 5 * d, on ? 0xe8b848 : 0xa87a34); ring(c.x, c.y + 14, 44, far && done < 5 ? 0xffd070 : 0x6a5a4a);
      // An arrow painted on the hub: which way it goes next.
      const a = i ? (d > 0 ? Math.PI / 2 : -Math.PI / 2) : d > 0 ? 0 : Math.PI; arrow(c.x, c.y - 70, a, on ? 0xffffff : 0xffd070, 0.95);
    });
  },
  onFx: (_k, [x, y]) => ({ ms: 700, paint: ({ hi }, k) => { spray(hi, x, y, k, 110, 16, 0xff9a3a); for (let i = 0; i < 6; i++) { const a = i * 1.05, d = k * 90; hi.lineStyle(5 * (1 - k) + 1, 0xc8b8a0, 1 - k); hi.strokeEllipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6 - Math.sin(k * 3.14) * 50, 12, 8); } } }),
};
