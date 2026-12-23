import { mixC, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, type Host, type Job, type Person, type Rule, type Script, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { edgePts, fillPts, wobble } from '../kit';

/** One piece of shade: where it lies on each round of the sun, in turn. */
export interface Shade { at: Pt[]; rx: number; ry: number }
export interface SunData {
  shade?: Shade[];
  /** Seconds from one noon to the next, and how far into that on arrival. */
  cycle?: number; from?: number;
  /** No noon here: say nothing about one. */
  still?: boolean;
  /** The step's `v[0]` is how much of the sun is covered (0–1): past .6 it cannot burn. */
  veil?: boolean;
  /** What throws the shade. */
  cast?: 'glass' | 'awning' | 'cloud';
}

const WARN = 3.6, NOON = 4.6, SLIDE = 4.5, CENSOR = isleHusk('light', 'censor');
export const sunData = (v: View): SunData => (v.def.data ?? {}) as SunData;
const round = (v: View): number => sunData(v).cycle ?? 23;
const still = (v: View): boolean => !!sunData(v).still || !sunData(v).shade?.length;

/** Where we are in a round of the sun, and how long is left of that part. */
export function noonAt(v: View): { part: 'calm' | 'warn' | 'noon'; left: number } {
  const s = v.isle[0] ?? 0, c = round(v);
  if (still(v) || s < c - WARN - NOON) return { part: 'calm', left: c - WARN - NOON - s };
  return s < c - NOON ? { part: 'warn', left: c - NOON - s } : { part: 'noon', left: c - s };
}
const veiled = (v: View): boolean => !!sunData(v).veil && (v.st.v[0] ?? 0) > 0.6;

/** Each piece of shade, where it lies this moment. */
export function shades(v: View): { x: number; y: number; rx: number; ry: number; to: Pt; go: number }[] {
  const n = v.isle[1] ?? 0, u = n === 0 ? 1 : clamp01((v.isle[0] ?? 0) / SLIDE), k = u * u * (3 - 2 * u);
  return (sunData(v).shade ?? []).map((q, i) => {
    const to = q.at[n % q.at.length], was = q.at[(n + q.at.length - 1) % q.at.length], s = v.isle[2 + i] ?? 1, go = n === 0 ? 1 : k;
    return { x: was.x + (to.x - was.x) * go, y: was.y + (to.y - was.y) * go, rx: q.rx * s, ry: q.ry * s, to, go };
  });
}
export const inShade = (v: View, x: number, y: number, pad = 0): boolean => shades(v).some((q) => ((x - q.x) / (q.rx + pad)) ** 2 + ((y - q.y) / (q.ry + pad)) ** 2 < 1);

/** Wrap a script's `jobs` so that nobody stands working in the open at noon. */
export function minding(s: Script): Script {
  const jobs = s.jobs!;
  return { ...s, jobs: (h, p) => { const own = jobs(h, p), hide = shelter(h, p, own); return hide ?? own; } };
}
function shelter(h: Host, p: Person, own: Job[]): Job[] | null {
  const now = noonAt(h);
  if (now.part === 'calm' || veiled(h)) return null;
  const all = shades(h);
  if (!all.length) return null;
  // Work that happens to be in the shade can go on.
  const cool = own.filter((j) => inShade(h, j.x, j.y, -14));
  const best = all.sort((a, b) => dist(a, p) - dist(b, p))[0], n = p.id >= 10 ? p.id - 9 : p.id;
  return [...cool, { key: `shade${p.id}`, x: best.x + (n % 2 ? 1 : -1) * best.rx * 0.32 * (n ? 1 : 0), y: best.y + (n > 1 ? 1 : -1) * best.ry * 0.28 * (n ? 1 : 0), near: 20, all: true }];
}

/** THE SUN IS THE ENEMY. `v`: [seconds into this round, rounds gone, then how much is left of each piece of shade]. */
export const noon: Rule = {
  begin: (h) => { const d = sunData(h); h.v.push(d.from ?? 0, 0, ...(d.shade ?? []).map(() => 1)); },
  tick: (h) => {
    const d = sunData(h);
    if (still(h)) return;
    const was = noonAt(h).part;
    h.v[0] += h.dt;
    if (h.v[0] >= round(h)) { h.v[0] = 0; h.v[1]++; }
    const now = noonAt(h).part;
    if (was === 'calm' && now === 'warn') h.sfx('holy-chord', 0.5);
    if (was === 'warn' && now === 'noon' && !veiled(h)) { h.sfx('beam-fire', 0.55); h.fx('flash'); }
    // A Censor in the shade paints it out from under you.
    const all = shades(h);
    (d.shade ?? []).forEach((_, i) => {
      const q = all[i], by = h.husks.some((k) => k.variant.id === CENSOR && ((k.x - q.x) / (q.rx + 20)) ** 2 + ((k.y - q.y) / (q.ry + 20)) ** 2 < 1);
      h.v[2 + i] = Math.max(0.5, Math.min(1, (h.v[2 + i] ?? 1) + (by ? -h.dt / 7 : h.dt / 5)));
    });
  },
  harm: (v, x, y) => (noonAt(v).part === 'noon' && noonAt(v).left < NOON - 0.25 && !veiled(v) && !inShade(v, x, y, 12) ? 7 : 0),
  sparesDead: true,
  // It burns, but nobody has to stand frozen for fear of it: `minding` walks them to the shade.
  danger: () => false,
  // Twenty-two years of habit: they stop, and look up.
  pace: (h, k) => (noonAt(h).part === 'noon' && !veiled(h) && !k.variant.isBoss ? 0.2 : 1),
  gauge: (v) => {
    if (still(v)) return null;
    if (veiled(v)) return { label: 'THE SUN IS COVERED', k: 0, color: 0x8a7aff };
    const q = noonAt(v), s = Math.ceil(q.left);
    if (q.part === 'calm') return { label: `NOON IN ${s + Math.round(WARN)}s`, k: clamp01((v.isle[0] ?? 0) / (round(v) - WARN - NOON)), color: 0xffd86a };
    return q.part === 'warn' ? { label: 'GET INTO THE SHADE', k: 1, color: 0xff8a2a, urgent: true } : { label: `HIGH NOON ${s}s`, k: q.left / NOON, color: 0xfff0a0, urgent: true };
  },
  goal: (v) => (noonAt(v).part === 'warn' && !veiled(v) ? 'Noon! Get into the shade!' : null),
  paint: ({ g, hi, air, v, t }) => {
    if (still(v)) return;
    const q = noonAt(v), all = shades(v), cast = sunData(v).cast ?? 'awning', cover = veiled(v);
    const warm = cover ? 0 : q.part === 'warn' ? 0.1 + 0.16 * (1 - q.left / WARN) + 0.05 * Math.sin(t * 12) : q.part === 'noon' ? 0.42 + 0.05 * Math.sin(t * 24) : 0;
    if (warm > 0) { g.fillStyle(q.part === 'noon' ? 0xfff6c8 : 0xffd070, warm); g.fillRect(-20, -20, 1240, 840); }
    if (warm > 0.3) for (let i = 0; i < 34; i++) { // The stone shimmers.
      const x = (i * 211) % 1200, y = 90 + ((i * 127) % 630), w = 26 + (i % 4) * 12; if (inShade(v, x, y, 16)) continue;
      g.lineStyle(3, 0xffffff, 0.65); g.beginPath(); for (let n = 0; n <= 6; n++) { const px = x - w / 2 + (w * n) / 6, py = y + Math.sin(n * 1.4 + t * 14 + i) * 4; if (n) g.lineTo(px, py); else g.moveTo(px, py); } g.strokePath();
    }
    all.forEach((s, i) => shadePatch(g, hi, s, cast, t, i, q.part, cover));
    if (q.part === 'noon' && !cover) for (let i = 0; i < 9; i++) { const a = i * 0.21 + 0.72 + Math.sin(t * 0.7) * 0.03; air.fillStyle(0xfff4b8, 0.045 + (i % 3) * 0.02); air.fillTriangle(600, -260, 600 + Math.cos(a) * 1500, -260 + Math.sin(a) * 1500, 600 + Math.cos(a + 0.1) * 1500, -260 + Math.sin(a + 0.1) * 1500); }
  },
  onFx: () => ({ ms: 520, paint: ({ air }, k) => { air.fillStyle(0xffffff, 0.55 * (1 - k)); air.fillRect(-20, -20, 1240, 840); } }),
};

type Lying = ReturnType<typeof shades>[number];
function shadePatch(g: G, hi: G, s: Lying, cast: string, t: number, i: number, part: string, cover: boolean): void {
  const hot = part !== 'calm' && !cover, rough = cast === 'cloud' ? 0.1 : 0.02, pts = (k: number) => wobble(s.x, s.y, s.rx * k, s.ry * k, cast === 'cloud' ? t * 0.6 : 0, i * 3.1 + 1, rough);
  if (s.go < 1) { const far = wobble(s.to.x, s.to.y, s.rx, s.ry, 0, i * 3.1 + 1, rough); for (let n = 0; n < far.length; n += 2) { const a = far[n], b = far[(n + 1) % far.length]; g.lineStyle(3, 0x4a4288, 0.6); g.lineBetween(a.x, a.y, b.x, b.y); } } // Where it is off to.
  fillPts(g, pts(1.07), 0x5a4a8a, 0.22); fillPts(g, pts(1), 0x2c2658, hot ? 0.72 : 0.5); fillPts(g, pts(0.8), 0x1e1a48, 0.28);
  if (cast === 'awning') { // Striped canvas, high up, and what it lets through.
    const n = 9; for (let k = 0; k < n; k += 2) { const u = ((k + 0.5) / n) * 2 - 1, e = Math.sqrt(1 - u * u) * s.ry * 0.93, w = (s.rx * 2) / n; g.fillStyle(0x6a5ab0, 0.24); g.fillRect(s.x + u * s.rx - w / 2, s.y - e, w, e * 2); }
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283 + 0.1; g.fillStyle(0x2c2658, 0.5); g.fillCircle(s.x + Math.cos(a) * s.rx, s.y + Math.sin(a) * s.ry, 9); }
  } else if (cast === 'glass') { // The frame of a mirror as big as a sail.
    g.lineStyle(5, 0x120e30, 0.5); for (const u of [-0.5, 0, 0.5]) { const e = Math.sqrt(1 - u * u); g.lineBetween(s.x + u * s.rx, s.y - e * s.ry * 0.95, s.x + u * s.rx, s.y + e * s.ry * 0.95); g.lineBetween(s.x - e * s.rx * 0.95, s.y + u * s.ry, s.x + e * s.rx * 0.95, s.y + u * s.ry); }
  }
  edgePts(g, pts(1), hot ? 5 : 2.5, hot ? 0xb0a0ff : 0x6a60a8, hot ? 0.75 + 0.25 * Math.sin(t * 10) : 0.6);
  // The only thing on Solmara that goes looking for the dark.
  for (let k = 0; k < 2; k++) moth(hi, s.x + Math.cos(t * 0.9 + k * 3 + i * 2) * s.rx * 0.6, s.y + Math.sin(t * 1.3 + k * 2.2 + i) * s.ry * 0.55 - 12, t * 11 + k * 2 + i, 1);
}

/** A pale green moon-moth. */
export function moth(g: G, x: number, y: number, flap: number, s: number): void {
  const w = 0.45 + 0.55 * Math.abs(Math.sin(flap));
  for (const d of [-1, 1]) {
    g.fillStyle(0x3a5a50, 0.9); g.fillTriangle(x, y - 3 * s, x + d * 15 * s * w, y - 10 * s, x + d * 10 * s * w, y + 3 * s); g.fillTriangle(x, y, x + d * 10 * s * w, y + 2 * s, x + d * 7 * s * w, y + 15 * s);
    g.fillStyle(0xc8f4d0, 1); g.fillTriangle(x, y - 2 * s, x + d * 13 * s * w, y - 8.5 * s, x + d * 9 * s * w, y + 2 * s); g.fillTriangle(x, y, x + d * 8.5 * s * w, y + 2 * s, x + d * 6 * s * w, y + 12.5 * s);
    g.fillStyle(0xe88ab0, 1); g.fillCircle(x + d * 8 * s * w, y - 4 * s, 1.7 * s);
  }
  g.fillStyle(0xffffff, 1); g.fillEllipse(x, y, 4 * s, 10 * s);
}

export const nearFirst = (p: Pt, jobs: Job[]): Job[] => jobs.sort((a, b) => dist(a, p) - dist(b, p));

/** A standing glass in a brass hoop, facing `a`; `lit` with a beam in it. */
export function glass(g: G, hi: G, x: number, y: number, a: number, lit: boolean, t: number, s = 1, crack = false): void {
  const ux = -Math.sin(a), uy = Math.cos(a), w = 27 * s, squash = 0.62, p = { x: x + ux * w, y: y - 14 * s + uy * w * squash }, q = { x: x - ux * w, y: y - 14 * s - uy * w * squash };
  g.fillStyle(0x0a0810, 0.4); g.fillEllipse(x, y + 12 * s, 58 * s, 20 * s);
  for (let i = 0; i < 3; i++) { const f = i * 2.094 + 0.5; g.lineStyle(7 * s, 0x1c1208, 1); g.lineBetween(x, y - 8 * s, x + Math.cos(f) * 22 * s, y + 9 * s + Math.sin(f) * 8 * s); g.lineStyle(3.5 * s, 0xc8963a, 1); g.lineBetween(x, y - 8 * s, x + Math.cos(f) * 22 * s, y + 9 * s + Math.sin(f) * 8 * s); }
  hi.lineStyle(17 * s, 0x1c1208, 1); hi.lineBetween(p.x, p.y, q.x, q.y); hi.lineStyle(12 * s, 0xd8a440, 1); hi.lineBetween(p.x, p.y, q.x, q.y);
  hi.lineStyle(7 * s, lit ? 0xfffbe0 : crack ? 0x7a8a98 : 0x9ad8f0, 1); hi.lineBetween(p.x, p.y, q.x, q.y); hi.lineStyle(2 * s, 0xffffff, lit ? 1 : 0.75); hi.lineBetween(p.x + (q.x - p.x) * 0.2, p.y - 2, p.x + (q.x - p.x) * 0.6, p.y + (q.y - p.y) * 0.6 - 2);
  for (const e of [p, q]) { hi.fillStyle(0x1c1208, 1); hi.fillCircle(e.x, e.y, 7 * s); hi.fillStyle(0xf4cc6a, 1); hi.fillCircle(e.x, e.y, 4.5 * s); }
  // A brass nose, to show which way it is looking.
  const nx = x + Math.cos(a) * 26 * s, ny = y - 14 * s + Math.sin(a) * 26 * s * 0.8; hi.lineStyle(5 * s, 0x1c1208, 1); hi.lineBetween(x, y - 14 * s, nx, ny); hi.lineStyle(2.6 * s, 0xf4cc6a, 1); hi.lineBetween(x, y - 14 * s, nx, ny); hi.fillStyle(lit ? 0xffffff : 0xf4cc6a, 1); hi.fillCircle(nx, ny, (lit ? 5 + Math.sin(t * 20) : 4) * s);
  if (crack) { hi.lineStyle(2, 0x10141a, 1); for (let i = 0; i < 4; i++) { const k = 0.2 + i * 0.2, cx = p.x + (q.x - p.x) * k, cy = p.y + (q.y - p.y) * k; hi.lineBetween(cx - 4, cy - 6, cx + 3, cy + 5); } }
}

/** Sunlight you could lean on. */
export function sunbeam(g: G, a: Pt, b: Pt, t: number, w = 1): void {
  for (const [s, c, al] of [[26, 0xffc83a, 0.16], [15, 0xffe07a, 0.34], [7, 0xfff6c8, 0.85], [2.5, 0xffffff, 1]] as const) { g.lineStyle(s * w * (1 + 0.08 * Math.sin(t * 22)), c, al); g.lineBetween(a.x, a.y, b.x, b.y); }
  const l = dist(a, b), n = Math.max(1, Math.floor(l / 90));
  for (let i = 0; i < n; i++) { const k = ((t * 1.6 + i / n) % 1); g.fillStyle(0xffffff, 0.9); g.fillCircle(a.x + (b.x - a.x) * k + Math.sin(i * 9 + t * 3) * 7, a.y + (b.y - a.y) * k + Math.cos(i * 7 + t * 3) * 7, 2.4); }
}

/** A round-bodied somebody made of glass. `tone` 0 is clear, 1 is coloured in again. */
export function clearOne(g: G, x: number, y: number, t: number, s: number, tone: number, color: number, look = 0, a = 1): void {
  const c = (n: number) => mixC(0xe0f4fa, n, tone), al = a * (0.42 + 0.58 * tone), bob = Math.sin(t * 2.4 + x * 0.05) * 1.6 * s;
  for (const d of [-1, 1]) { g.fillStyle(0x4a6a80, 0.8 * a); g.fillEllipse(x + d * 8 * s, y + 17 * s, 13 * s, 9 * s); g.fillStyle(c(mixC(color, 0x000000, 0.35)), al); g.fillEllipse(x + d * 8 * s, y + 16.5 * s, 10 * s, 6.5 * s); }
  g.fillStyle(0x4a6a80, 0.85 * a); g.fillCircle(x, y + bob, 19 * s); g.fillStyle(0xf0fbff, 0.35 * a); g.fillCircle(x, y + bob, 16.8 * s); g.fillStyle(c(color), al); g.fillCircle(x, y + bob, 16.8 * s); g.fillStyle(0xffffff, 0.75 * a); g.fillEllipse(x - 6 * s, y - 8 * s + bob, 11 * s, 6 * s);
  for (const d of [-1, 1]) { g.fillStyle(0x4a6a80, 0.85 * a); g.fillCircle(x + d * 19 * s, y + 5 * s - bob, 6 * s); g.fillStyle(c(color), 0.4 + 0.6 * tone); g.fillCircle(x + d * 19 * s, y + 5 * s - bob, 4.3 * s); g.fillStyle(0xffffff, a); g.fillCircle(x + d * 6 * s, y - 2 * s + bob, 5.4 * s); g.fillStyle(0x20304a, a); g.fillCircle(x + d * 6 * s + look * 2 * s, y - 1.5 * s + bob, 2.7 * s); }
}
