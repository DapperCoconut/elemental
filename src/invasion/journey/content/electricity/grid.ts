import { mixC, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, toSegment, type Host, type Job, type Paint, type Rule, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';

/** One switch on a room's board, and what it feeds. */
export interface Circuit {
  id: string;
  name: string;
  /** Where you stand to throw it. The switch itself is on the wall above. */
  x: number; y: number;
  color: number;
  /** Seconds it will take before its breaker goes. 0: it never does. */
  secs?: number;
  /** The cable, from the board to whatever it feeds. */
  wire?: Pt[];
}
export interface GridData {
  board: Circuit[];
  /** Runs of live fence, on the `fence` circuit. The dead cross it slowly and badly. */
  fence?: Pt[][];
  /** Street lamps, on the `lamps` circuit, and how dark it is without them. */
  lamps?: Pt[];
  gloom?: number;
  /** What is on when you walk in. */
  start?: number;
  /** Spring switches: live only while somebody leans on one. */
  sprung?: boolean;
}

const READER = isleHusk('electricity', 'reader'), LINEMAN = isleHusk('electricity', 'lineman'), EARTHED = isleHusk('electricity', 'earthed');
const NONE: GridData = { board: [] };
export const FENCE = 0x7ad8ff, LAMP = 0xffe08a, WORK = 0xff9a4a;
/** The isle's numbers: [what is live, −1 nothing; supply 0–1; spring; then how hot each breaker is: over 1 it has gone, and is cooling]. */
const LIVE = 0, SUPPLY = 1, SPRING = 2, HOT = 3;

export const grid = (v: View): GridData => (v.def.data as unknown as GridData | undefined) ?? NONE;
const index = (v: View, id: string): number => grid(v).board.findIndex((c) => c.id === id);
export const live = (v: View): number => v.isle[LIVE] ?? -1;
export const heat = (v: View, i: number): number => v.isle[HOT + i] ?? 0;
export const gone = (v: View, i: number): boolean => heat(v, i) > 1;
/** Is this circuit doing anything? */
export const on = (v: View, id: string): boolean => { const i = index(v, id); return i >= 0 && live(v) === i && (v.isle[SUPPLY] ?? 0) > 0.12; };
export const thrown = (v: View, id: string): boolean => { const i = index(v, id); return i >= 0 && live(v) === i; };
/** A script that makes its own current says how much there is. */
export const supply = (h: Host, k: number): void => { h.isle[SUPPLY] = k; };
/** The breaker sticks for a while. `k` 2 is seven seconds. */
export const weld = (h: Host, i: number, k = 2): void => { h.isle[HOT + i] = k; };

export const nearFirst = (p: Pt, jobs: Job[]): Job[] => jobs.sort((a, b) => dist(a, p) - dist(b, p));
/** Somebody go and throw this one. */
export function toSwitch(h: Host, id: string): Job[] {
  const i = index(h, id), c = grid(h).board[i];
  return !c || live(h) === i || gone(h, i) ? [] : [{ key: `sw-${id}`, x: c.x, y: c.y, work: true, near: 16 }];
}
/** Run `job` until its breaker is nearly gone, `rest` while it cools, and back. */
export function share(h: Host, job: string, rest: string): Job[] {
  const j = index(h, job), hot = heat(h, j), l = live(h);
  return toSwitch(h, l === j ? (hot > 0.84 ? rest : job) : hot > 0.42 ? rest : job);
}

const pairs = (path: Pt[]): [Pt, Pt][] => path.slice(1).map((p, i) => [path[i], p]);
const onFence = (v: View, x: number, y: number, r: number): boolean => (grid(v).fence ?? []).some((run) => pairs(run).some(([a, b]) => toSegment({ x, y }, a, b).d < r));

/** POWER FOR ONE THING AT A TIME. */
export const board: Rule = {
  begin: (h) => { const d = grid(h); h.v.push(d.start ?? -1, 1, 0, ...d.board.map(() => 0)); },
  tick: (h) => {
    const d = grid(h), v = h.v, slow = h.party === 1 ? 1.5 : 1;
    if (d.sprung) { v[SPRING] = Math.max(0, v[SPRING] - h.dt); if (v[SPRING] <= 0) v[LIVE] = -1; }
    d.board.forEach((c, i) => {
      const q = HOT + i;
      if (v[q] > 1) { v[q] -= h.dt / 7; if (v[q] <= 1) { v[q] = 0.3; h.sfx('ability-ready', 0.5); } return; }
      if (!c.secs) return;
      if (v[LIVE] !== i || v[SUPPLY] < 0.12) { v[q] = Math.max(0, v[q] - h.dt / 9); return; }
      v[q] += h.dt / (c.secs * slow);
      if (v[q] < 1) return;
      v[q] = 2; v[LIVE] = -1;
      h.fx('trip', c.x, c.y - 50); h.sfx('explosion-small', 0.8);
      h.say(['That breaker has gone. Throw another while it cools!', 'Tripped! Somebody give us SOMETHING!'][h.rnd() < 0.5 ? 0 : 1]);
    });
    // The fence bites three times a second.
    if (on(h, 'fence') && Math.floor(h.age * 3) !== Math.floor((h.age - h.dt) * 3)) for (const k of h.husks) if (k.variant.id !== LINEMAN && onFence(h, k.x, k.y, 24)) { k.takeForeignDamage(k.maxHp * (k.variant.isBoss ? 0.008 : 0.12)); h.sfx('zap', 0.25); }
    // A meter reader who gets to the board does the job he was paid for.
    if (v[LIVE] >= 0 && !d.sprung) { const c = d.board[v[LIVE]]; if (c && h.husks.some((k) => k.variant.id === READER && Math.hypot(k.x - c.x, k.y - c.y) < 40)) { v[LIVE] = -1; h.fx('trip', c.x, c.y - 50); h.sfx('error-popup', 0.7); h.say('The meter reader has cut us off! Throw it back on!'); } }
  },
  focus: (v, _who, see) => grid(v).board.forEach((c, i) => {
    const h = heat(v, i), here = live(v) === i;
    see(i, c.x, c.y, grid(v).sprung ? `Lean on the ${c.name} switch` : here ? `Live: ${c.name}` : h > 1 ? `${c.name}: let it cool` : `Power to the ${c.name}`, h > 1 ? 2 - h : 0, 44);
  }),
  use: (h, i, _p) => {
    const v = h.v;
    if (grid(h).sprung) { if (v[LIVE] === i || v[LIVE] < 0) { if (v[LIVE] !== i) h.sfx('magnet-pull', 0.6); v[LIVE] = i; v[SPRING] = 0.14; } return; }
    if (v[LIVE] === i || gone(h, i)) return;
    v[LIVE] = i; h.sfx('clang', 0.6); h.sfx('electric-charge', 0.5); h.fx('throw', grid(h).board[i].x, grid(h).board[i].y - 50);
  },
  lure: (h, k) => { if (k.variant.id !== READER || live(h) < 0 || grid(h).sprung) return null; const c = grid(h).board[live(h)]; return c ? { x: c.x, y: c.y } : null; },
  pace: (h, k) => {
    let n = on(h, 'lamps') ? 0.8 : 1;
    if (on(h, 'fence') && k.variant.id !== LINEMAN && onFence(h, k.x, k.y, 24)) n *= 0.32;
    // They were made to run on a beat, and still do.
    if (k.variant.id === EARTHED) n *= Math.sin(h.age * 2.4 + k.netId) > 0 ? 1.45 : 0.6;
    return n;
  },
  dark: (v) => { const d = grid(v); return d.gloom ? (on(v, 'lamps') ? Math.min(0.12, d.gloom) : d.gloom) : v.def.dark ?? 0; },
  lights: (v) => { const d = grid(v), out: { x: number; y: number; r: number; a?: number }[] = d.board.map((c) => ({ x: c.x, y: c.y - 26, r: 105, a: 0.9 })); if (on(v, 'lamps')) for (const l of d.lamps ?? []) out.push({ x: l.x, y: l.y, r: 230 }); if (on(v, 'fence')) for (const run of d.fence ?? []) for (const [a, b] of pairs(run)) for (const k of [0, 0.5, 1]) out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, r: 90, a: 0.7 }); return out; },
  gauge: (v) => {
    const d = grid(v), i = live(v), c = d.board[i];
    if (!d.board.length) return null;
    if (d.sprung) return c ? { label: `LIVE: ${c.name}`, k: 1, color: c.color } : { label: 'NOTHING IS LIVE', k: 0, color: 0x6a6a7a };
    if (!c) return { label: 'NO POWER: THROW ONE', k: 1, color: 0xff5a3a, urgent: true };
    if ((v.isle[SUPPLY] ?? 0) <= 0.12) return { label: `${c.name}: NO CURRENT`, k: 0.05, color: 0xff5a3a, urgent: true };
    if (!c.secs) return { label: `LIVE: ${c.name}`, k: v.isle[SUPPLY], color: c.color };
    const left = Math.ceil((1 - heat(v, i)) * c.secs);
    return { label: left <= 5 ? `${c.name}: TRIPS IN ${left}s` : `LIVE: ${c.name}`, k: 1 - heat(v, i), color: left <= 5 ? 0xff7a3a : c.color, urgent: left <= 4 };
  },
  paint: (p) => {
    const { g, v, t } = p, d = grid(v), l = live(v), fed = (v.isle[SUPPLY] ?? 0) > 0.12;
    d.board.forEach((c, i) => { if (c.wire) cable(g, c.wire, l === i && fed ? c.color : 0, t); });
    for (const run of d.fence ?? []) fence(p, run, on(v, 'fence'));
    for (const q of d.lamps ?? []) streetLamp(p, q, on(v, 'lamps'));
    d.board.forEach((c, i) => knife(p, c, i, l === i, fed));
  },
  onFx: (kind, [x, y]) => kind === 'trip'
    ? { ms: 620, paint: ({ hi, air }, k) => { for (let i = 0; i < 14; i++) { const a = i * 2.4, r = k * (40 + (i % 4) * 22); hi.fillStyle(i % 2 ? 0xffd070 : 0xff7a3a, 1 - k); hi.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7 + k * k * 60, 4 * (1 - k) + 1); } air.fillStyle(0xffffff, 0.7 * (1 - k)); air.fillCircle(x, y, 26 * (1 - k)); for (let i = 0; i < 4; i++) { air.fillStyle(0x3a3640, 0.4 * (1 - k)); air.fillCircle(x + Math.sin(i * 3) * 14, y - k * 60 - i * 9, 10 + k * 16); } } }
    : { ms: 260, paint: ({ air }, k) => { for (let i = 0; i < 5; i++) bolt(air, { x, y }, { x: x + Math.cos(i * 1.26 + 0.4) * 44, y: y + Math.sin(i * 1.26 + 0.4) * 34 }, i + Math.floor(k * 4) * 7, 3 * (1 - k) + 1, 0xfff0b0, 1 - k); } },
};

// ── Drawing ──────────────────────────────────────────────────────────

const hash = (n: number): number => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
/** Forked light between two points; change `seed` and it jumps. */
export function bolt(g: G, a: Pt, b: Pt, seed: number, w: number, color: number, alpha = 1, jag = 9): void {
  const n = Math.max(2, Math.ceil(dist(a, b) / 17)), l = dist(a, b) || 1, nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l, pts: Pt[] = [];
  for (let i = 0; i <= n; i++) { const k = i / n, o = i === 0 || i === n ? 0 : (hash(seed * 13.7 + i * 3.1) - 0.5) * 2 * jag; pts.push({ x: a.x + (b.x - a.x) * k + nx * o, y: a.y + (b.y - a.y) * k + ny * o }); }
  for (const [q, c, al] of [[w * 3.4, color, 0.22], [w * 1.6, color, 0.75], [w * 0.7, 0xffffff, 1]] as const) { g.lineStyle(q, c, al * alpha); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const s of pts) g.lineTo(s.x, s.y); g.strokePath(); }
  if (n > 5) { const s = pts[2 + Math.floor(hash(seed) * (n - 4))], q = hash(seed + 5) * 6.28; g.lineStyle(w * 0.8, color, 0.7 * alpha); g.lineBetween(s.x, s.y, s.x + Math.cos(q) * 16, s.y + Math.sin(q) * 16); }
}

/** A rubber cable on the ground. `color` 0: dead. */
export function cable(g: G, path: Pt[], color: number, t: number): void {
  const draw = (w: number, c: number, a: number, dy = 0): void => { g.lineStyle(w, c, a); g.beginPath(); g.moveTo(path[0].x, path[0].y + dy); for (const q of path) g.lineTo(q.x, q.y + dy); g.strokePath(); };
  draw(9, 0x06060a, 0.55, 3); draw(7, 0x14121a, 1); draw(4, color ? mixC(color, 0x201820, 0.35) : 0x3a3440, 1); draw(1.4, color ? mixC(color, 0xffffff, 0.6) : 0x5e5666, 0.9, -1);
  let run = 0; const all = path.slice(1).reduce((n, q, i) => n + dist(q, path[i]), 0);
  for (const [a, b] of pairs(path)) {
    const l = dist(a, b);
    for (let s = 34; s < l; s += 84) { const k = s / l; g.fillStyle(0x0c0a10, 1); g.fillCircle(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, 6); g.fillStyle(0xb8783c, 1); g.fillCircle(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, 3.6); }
    if (color) for (let s = 0; s < all; s += 110) { const u = (s + t * 260) % all - run; if (u >= 0 && u < l) { const x = a.x + ((b.x - a.x) * u) / l, y = a.y + ((b.y - a.y) * u) / l; g.fillStyle(color, 0.3); g.fillCircle(x, y, 11); g.fillStyle(0xffffff, 1); g.fillCircle(x, y, 3.6); } }
    run += l;
  }
}

/** A knife switch on a slab of slate: blade up is on. */
function knife({ g, hi, text, t, v }: Paint, c: Circuit, i: number, isOn: boolean, fed: boolean): void {
  const x = c.x, y = c.y - 50, h = heat(v, i), burnt = h > 1, sprung = grid(v).sprung;
  g.fillStyle(0x040408, 0.45); g.fillEllipse(x, c.y - 6, 74, 16);
  for (const s of [-1, 1]) { g.fillStyle(0x0c0a10, 1); g.fillRect(x + s * 22 - 4, y + 22, 8, 26); g.fillStyle(0x6a4a30, 1); g.fillRect(x + s * 22 - 2, y + 22, 4, 25); }
  g.fillStyle(0x08080c, 1); g.fillRoundedRect(x - 32, y - 40, 64, 72, 7); g.fillStyle(0xb8823c, 1); g.fillRoundedRect(x - 30, y - 38, 60, 68, 6); g.fillStyle(0x23262e, 1); g.fillRoundedRect(x - 27, y - 35, 54, 62, 4); g.fillStyle(0x343a46, 1); g.fillRect(x - 25, y - 33, 50, 3);
  for (const [dx, dy] of [[-27, -35], [27, -35], [-27, 27], [27, 27]]) { g.fillStyle(0xf0c878, 1); g.fillCircle(x + dx, y + dy, 2.4); }
  // Porcelain, jaws, blade.
  for (const dy of [-18, 12]) { g.fillStyle(0x0c0c10, 1); g.fillRoundedRect(x - 14, y + dy - 6, 28, 12, 4); g.fillStyle(0xe8e4dc, 1); g.fillRoundedRect(x - 12, y + dy - 5, 24, 9, 3); g.fillStyle(0xffffff, 0.8); g.fillRect(x - 10, y + dy - 4, 20, 2); }
  for (const s of [-1, 1]) { g.fillStyle(0xd08a44, 1); g.fillRect(x + s * 7 - 2, y - 26, 4, 10); }
  const a = isOn ? -Math.PI / 2 : burnt ? 0.9 : 0.35, px = x + Math.cos(a) * 32, py = y + 12 + Math.sin(a) * 32;
  hi.lineStyle(9, 0x140c08, 1); hi.lineBetween(x, y + 12, px, py); hi.lineStyle(5.5, burnt ? 0x5a4030 : 0xe09a4c, 1); hi.lineBetween(x, y + 12, px, py); hi.lineStyle(1.6, 0xffe0a8, 0.9); hi.lineBetween(x - 1, y + 11, px - 1, py - 1);
  hi.fillStyle(0x0a0a0e, 1); hi.fillCircle(px, py, 7.5); hi.fillStyle(isOn ? 0xe0453a : 0x9a3a34, 1); hi.fillCircle(px, py, 5.6); hi.fillStyle(0xffffff, 0.6); hi.fillCircle(px - 1.8, py - 2, 1.7);
  if (isOn && fed && Math.sin(t * 9 + x) > 0.2) bolt(hi, { x: x - 7, y: y - 24 }, { x: x + 7, y: y - 24 }, Math.floor(t * 16), 1.3, c.color, 0.9, 5);
  if (burnt) for (let n = 0; n < 3; n++) { const u = (t * 0.7 + n / 3) % 1; hi.fillStyle(0x5a5660, 0.5 * (1 - u)); hi.fillCircle(x + Math.sin(n * 4 + t) * 7, y - 20 - u * 34, 5 + u * 8); }
  // Its lamp and its breaker.
  g.fillStyle(0x0a0a0e, 1); g.fillCircle(x - 20, y - 26, 5.5); g.fillStyle(isOn && fed ? c.color : 0x3a3038, 1); g.fillCircle(x - 20, y - 26, 4); if (isOn && fed) { hi.fillStyle(c.color, 0.25); hi.fillCircle(x - 20, y - 26, 12); }
  if (c.secs || burnt) { g.fillStyle(0x08080c, 1); g.fillRect(x + 18, y - 30, 7, 52); const k = burnt ? h - 1 : h; g.fillStyle(burnt || k > 0.75 ? 0xff5a3a : k > 0.45 ? 0xffb84a : 0x6ad08a, 1); g.fillRect(x + 19.5, y + 20.5 - 49 * k, 4, 49 * k); }
  void sprung;
  text(`sw${i}`, x, y + 41, c.name, 10, isOn ? '#fff0c0' : burnt ? '#ff8a6a' : '#b8b0a8');
}

/** Points a big arrow at the switch that would help. */
export function nudge({ v, t, ring, arrow }: Paint, id: string, color = 0xffd070): void {
  const c = grid(v).board.find((q) => q.id === id);
  if (!c || on(v, id) || gone(v, grid(v).board.indexOf(c))) return;
  ring(c.x, c.y + 4, 30, color); arrow(c.x, c.y - 112 + Math.sin(t * 5) * 5, Math.PI / 2, color);
}

function fence({ g, hi, v, t }: Paint, run: Pt[], isOn: boolean): void {
  for (const [a, b] of pairs(run)) {
    const n = Math.max(1, Math.round(dist(a, b) / 74)), at = (k: number): Pt => ({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
    g.lineStyle(isOn ? 16 : 10, isOn ? FENCE : 0x0a0a12, isOn ? 0.1 + 0.04 * Math.sin(t * 13) : 0.3); g.lineBetween(a.x, a.y, b.x, b.y);
    for (let i = 0; i < n; i++) {
      const p = at(i), q = at(i + 1);
      for (const [dy, s] of [[-30, 1], [-16, 2]]) {
        const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 + dy + 5 };
        for (const [w, c] of [[3.4, 0x08080c], [1.7, isOn ? 0xc8f0ff : 0x6a6470]] as const) { g.lineStyle(w, c, 1); g.beginPath(); g.moveTo(p.x, p.y + dy); g.lineTo(m.x, m.y); g.lineTo(q.x, q.y + dy); g.strokePath(); }
        if (isOn && hash(Math.floor(t * 11) + i * 3.7 + s + a.x) > 0.5) bolt(hi, { x: p.x, y: p.y + dy }, { x: q.x, y: q.y + dy }, Math.floor(t * 20) + i * 9 + s, 1.5, FENCE, 0.95, 8);
      }
    }
    for (let i = 0; i <= n; i++) {
      const p = at(i);
      g.fillStyle(0x040408, 0.45); g.fillEllipse(p.x, p.y + 2, 22, 8); g.fillStyle(0x0c0a10, 1); g.fillRect(p.x - 5, p.y - 38, 10, 40); g.fillStyle(0x7a4e2e, 1); g.fillRect(p.x - 3, p.y - 37, 6, 38); g.fillStyle(0xb87a48, 1); g.fillRect(p.x - 3, p.y - 37, 2, 38);
      for (const dy of [-30, -16]) { g.fillStyle(0x0c0a10, 1); g.fillEllipse(p.x, p.y + dy, 15, 9); g.fillStyle(0x7ac8b8, 1); g.fillEllipse(p.x, p.y + dy, 12, 6.5); g.fillStyle(0xe0fff4, 0.9); g.fillEllipse(p.x - 2, p.y + dy - 1.5, 5, 2); }
      if (isOn) { hi.fillStyle(FENCE, 0.3); hi.fillCircle(p.x, p.y - 40, 9 + Math.sin(t * 12 + i) * 2); hi.fillStyle(0xffffff, 1); hi.fillCircle(p.x, p.y - 40, 3); }
    }
  }
  if (isOn) for (const k of v.husks) for (const [a, b] of pairs(run)) { const q = toSegment(k, a, b); if (q.d < 28 && k.variant.id !== LINEMAN) { const s = { x: a.x + (b.x - a.x) * q.k, y: a.y + (b.y - a.y) * q.k }; for (const o of [-1, 1]) bolt(hi, { x: s.x + (b.x === a.x ? 0 : o * 26), y: s.y - 22 + (b.x === a.x ? o * 26 : 0) }, { x: k.x + o * 6, y: k.y - 6 }, Math.floor(t * 22) + o * 5, 2.2, FENCE); } }
}

function streetLamp({ g, hi, air, t }: Paint, p: Pt, isOn: boolean): void {
  const f = isOn ? 0.92 + 0.08 * Math.sin(t * 17 + p.x) : 0;
  g.fillStyle(0x040408, 0.45); g.fillEllipse(p.x, p.y + 3, 28, 10);
  if (isOn) for (let i = 3; i > 0; i--) { g.fillStyle(LAMP, 0.045 * f); g.fillEllipse(p.x, p.y + 6, i * 104, i * 58); }
  g.fillStyle(0x0a0a10, 1); g.fillRect(p.x - 5, p.y - 66, 10, 68); g.fillRoundedRect(p.x - 10, p.y - 6, 20, 9, 3); g.fillStyle(0x4a5060, 1); g.fillRect(p.x - 3, p.y - 65, 6, 64); g.fillStyle(0x7a8498, 1); g.fillRect(p.x - 3, p.y - 65, 2, 64); g.fillStyle(0xb8783c, 1); g.fillRect(p.x - 4, p.y - 34, 8, 4);
  hi.fillStyle(0x0a0a10, 1); hi.fillEllipse(p.x, p.y - 74, 36, 12); hi.fillStyle(0x4a5060, 1); hi.fillEllipse(p.x, p.y - 76, 31, 9);
  hi.fillStyle(isOn ? 0xfff6d0 : 0x4a4650, 1); hi.fillCircle(p.x, p.y - 66, 8); hi.lineStyle(1.5, isOn ? 0xff9a3a : 0x24222a, 1); hi.beginPath(); hi.moveTo(p.x - 3.5, p.y - 68); hi.lineTo(p.x - 1, p.y - 62); hi.lineTo(p.x + 1, p.y - 68); hi.lineTo(p.x + 3.5, p.y - 62); hi.strokePath();
  if (isOn) { air.fillStyle(LAMP, 0.16 * f); air.fillCircle(p.x, p.y - 66, 22); air.fillStyle(LAMP, 0.08 * f); air.fillCircle(p.x, p.y - 66, 42); }
}
/** How full something is, as a glass tube of light: upright, `h` tall. */
export function tube(g: G, x: number, y: number, h: number, k: number, color: number, t: number): void {
  g.fillStyle(0x08080c, 0.95); g.fillRoundedRect(x - 11, y - h / 2 - 8, 22, h + 16, 6); g.fillStyle(0xb8823c, 1); g.fillRoundedRect(x - 9, y - h / 2 - 7, 18, 7, 3); g.fillRoundedRect(x - 9, y + h / 2, 18, 7, 3); g.fillStyle(0x1c2430, 1); g.fillRect(x - 6, y - h / 2, 12, h);
  const top = y + h / 2 - h * clamp01(k); g.fillStyle(color, 0.95); g.fillRect(x - 5, top, 10, h * clamp01(k)); if (k > 0.01) bolt(g, { x, y: y + h / 2 }, { x, y: top }, Math.floor(t * 14), 1.2, color, 0.9, 4);
  g.fillStyle(0xffffff, 0.4); g.fillRect(x - 4, y - h / 2 + 2, 2, h - 4);
}
