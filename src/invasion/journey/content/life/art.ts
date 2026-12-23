import { mixC, mulberry, type G } from '../../../../isles/art/IsleArt';
import type { Pt } from '../../JourneyTypes';
import { edgePts, fillPts, wobble } from '../kit';

/** Everything green on Thornwild is drawn out of these. */

export const BARK = 0x4a3020, STEM = 0x3f6f2c, LEAF = 0x5fae3a, THORN = 0xd8c08a, ROSE = 0xe0436c, INK = 0x0c1208;

/** One leaf, point first along `a`. */
export function leaf(g: G, x: number, y: number, a: number, s: number, c = LEAF, alpha = 1): void {
  const ux = Math.cos(a), uy = Math.sin(a), P = (l: number, w: number): Pt => ({ x: x + ux * l * s - uy * w * s, y: y + uy * l * s + ux * w * s });
  fillPts(g, [P(-0.12, 0), P(0.3, 0.42), P(0.72, 0.34), P(1.22, 0), P(0.72, -0.34), P(0.3, -0.42)], INK, 0.8 * alpha);
  fillPts(g, [P(0, 0), P(0.32, 0.3), P(0.7, 0.24), P(1.05, 0), P(0.7, -0.24), P(0.32, -0.3)], c, alpha);
  fillPts(g, [P(0.05, 0), P(0.34, -0.26), P(0.7, -0.2), P(1, 0)], mixC(c, 0xffffff, 0.28), alpha);
}

/** A bramble along a path: outlined, lit from above, thorned, and leafed every so often. `grow` 0–1 of its length. */
export function vine(g: G, pts: Pt[], w: number, c = STEM, o: { thorns?: boolean; leaves?: number; grow?: number; alpha?: number; leafC?: number } = {}): void {
  const n = Math.max(2, Math.ceil(pts.length * (o.grow ?? 1))), p = pts.slice(0, n), a = o.alpha ?? 1;
  const line = (lw: number, col: number, al: number, dy = 0): void => { g.lineStyle(lw, col, al); g.beginPath(); g.moveTo(p[0].x, p[0].y + dy); for (const q of p) g.lineTo(q.x, q.y + dy); g.strokePath(); };
  line(w + 4, INK, 0.85 * a); line(w, c, a); line(w * 0.32, mixC(c, 0xffffff, 0.42), 0.9 * a, -w * 0.22);
  for (let i = 1; i < p.length; i++) {
    const q = p[i], r = p[i - 1], l = Math.hypot(q.x - r.x, q.y - r.y) || 1, ux = (q.x - r.x) / l, uy = (q.y - r.y) / l, s = i % 2 ? 1 : -1;
    if (o.thorns !== false) { g.fillStyle(THORN, a); g.fillTriangle(q.x - ux * w * 0.5 - uy * s * w * 0.4, q.y - uy * w * 0.5 + ux * s * w * 0.4, q.x + ux * w * 0.5 - uy * s * w * 0.4, q.y + uy * w * 0.5 + ux * s * w * 0.4, q.x - uy * s * w * 1.35 + ux * w * 0.4, q.y + ux * s * w * 1.35 + uy * w * 0.4); }
    if (o.leaves && i % o.leaves === 0) leaf(g, q.x, q.y, Math.atan2(uy, ux) - s * 1.1, 8 + w * 0.8, o.leafC ?? LEAF, a);
  }
}
/** A wandering line between two points, for `vine`. */
export function creep(a: Pt, b: Pt, t: number, seed: number, wob = 14, step = 24): Pt[] {
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, n = Math.max(3, Math.ceil(l / step)), nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l, out: Pt[] = [];
  for (let i = 0; i <= n; i++) { const k = i / n, q = Math.sin(k * Math.PI) * (Math.sin(k * 9 + seed) * wob + Math.sin(k * 5 + seed * 2.3 + t * 1.6) * wob * 0.35); out.push({ x: a.x + (b.x - a.x) * k + nx * q, y: a.y + (b.y - a.y) * k + ny * q }); }
  return out;
}

export function rose(g: G, x: number, y: number, s: number, c = ROSE, open = 1, spin = 0): void {
  g.fillStyle(INK, 0.85); g.fillCircle(x, y, s * 1.16 * open + 1);
  for (const [n, d, r, k] of [[6, 0.62, 0.52, 0], [5, 0.38, 0.44, 0.18], [3, 0.16, 0.34, 0.36]] as const) for (let i = 0; i < n; i++) { const a = spin + (i / n) * 6.283 + d * 3; g.fillStyle(mixC(mixC(c, 0x30001a, 0.32), mixC(c, 0xffffff, 0.35), k * 2 + (i % 2) * 0.12), 1); g.fillCircle(x + Math.cos(a) * d * s * open, y + Math.sin(a) * d * s * open, r * s); }
  g.fillStyle(mixC(c, 0x30001a, 0.5), 1); g.fillCircle(x, y, s * 0.18);
}

/** A mass of leaves with an uneven top. Fills a rectangle; `t` makes it breathe. */
export function hedge(g: G, x: number, y: number, w: number, h: number, seed: number, t = 0, c = 0x2f6a30): void {
  const r = mulberry(seed + 11), n = Math.max(6, Math.round((w * h) / 210));
  g.fillStyle(0x000000, 0.35); g.fillEllipse(x + w / 2, y + h + 3, w * 1.06, 20);
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 5, y - 7, w + 10, h + 12, 12);
  g.fillStyle(mixC(c, 0x000000, 0.45), 1); g.fillRoundedRect(x - 2, y - 4, w + 4, h + 6, 10);
  for (let i = 0; i < n; i++) { const k = i / n, px = x + r() * w, py = y + (0.98 - k) * h + (r() - 0.5) * 9, s = 7 + r() * 7, b = Math.sin(t * 1.7 + i) * 1.1; g.fillStyle(mixC(mixC(c, 0x000000, 0.38), mixC(c, 0xd8ff9a, 0.3), k * 0.85 + r() * 0.15), 1); g.fillEllipse(px + b, py, s * 1.7, s * 1.15); if (i % 3 === 0) { g.fillStyle(mixC(c, 0xe8ffb0, 0.5), 0.75); g.fillEllipse(px + b - 2, py - s * 0.35, s * 0.8, s * 0.36); } }
}

/** A tangle: loops of bramble over a dark heart, with roses if it is fond of you. */
export function tangle(g: G, x: number, y: number, rx: number, ry: number, t: number, seed: number, o: { roses?: number; c?: number; roseC?: number; loops?: number } = {}): void {
  const c = o.c ?? 0x35602a, r = mulberry(seed + 3);
  g.fillStyle(0x000000, 0.4); g.fillEllipse(x, y + ry * 0.72, rx * 2.2, ry * 0.9);
  fillPts(g, wobble(x, y, rx * 1.02, ry * 1.02, t * 0.6, seed, 0.09), INK, 1); fillPts(g, wobble(x, y, rx * 0.94, ry * 0.93, t * 0.6, seed, 0.09), mixC(c, 0x000000, 0.55), 1);
  for (let i = 0; i < (o.loops ?? 7); i++) {
    const a0 = r() * 6.28, cx = x + (r() - 0.5) * rx * 0.7, cy = y + (r() - 0.5) * ry * 0.7, lx = rx * (0.42 + r() * 0.34), ly = ry * (0.4 + r() * 0.34), pts: Pt[] = [];
    for (let k = 0; k <= 15; k++) { const a = a0 + (k / 15) * 5.4; pts.push({ x: cx + Math.cos(a) * lx + Math.sin(t * 1.3 + i + k * 0.4) * 1.6, y: cy + Math.sin(a) * ly }); }
    vine(g, pts, 5 + r() * 3, mixC(c, [0x6a3a2a, 0x7aa83a, 0x24482a][i % 3], 0.35), { leaves: 4 });
  }
  for (let i = 0; i < (o.roses ?? 0); i++) { const a = r() * 6.28, q = 0.35 + r() * 0.5; rose(g, x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q, 7 + r() * 4, o.roseC ?? ROSE); }
}

/** Two round eyes looking at somebody, on a body of radius `r`. */
export function eyes(g: G, x: number, y: number, s: number, a: number, white = 0xffffff, iris = 0x101010, gap = 1): void {
  for (const q of [-1, 1]) { g.fillStyle(INK, 1); g.fillCircle(x + q * s * 1.25 * gap, y, s + 2); g.fillStyle(white, 1); g.fillCircle(x + q * s * 1.25 * gap, y, s); g.fillStyle(iris, 1); g.fillCircle(x + q * s * 1.25 * gap + Math.cos(a) * s * 0.4, y + Math.sin(a) * s * 0.4, s * 0.52); g.fillStyle(0xffffff, 0.9); g.fillCircle(x + q * s * 1.25 * gap + Math.cos(a) * s * 0.4 - s * 0.18, y + Math.sin(a) * s * 0.4 - s * 0.2, s * 0.17); }
}

/** Smoke that means well: `k` 0–1 strength. */
export function smoke(g: G, x: number, y: number, t: number, k: number, n = 7, c = 0xc8d0c0, up = 96): void {
  for (let i = 0; i < n; i++) { const u = (t * 0.32 + i / n) % 1; g.fillStyle(mixC(c, 0x5a6a60, (i % 3) * 0.2), 0.34 * k * Math.sin(Math.min(1, u * 1.3) * Math.PI)); g.fillCircle(x + Math.sin(i * 2.7 + t * 0.9) * (10 + u * 34), y - u * up, 9 + u * 22); }
}

/** Real flames, licking. */
export function blaze(g: G, x: number, y: number, w: number, h: number, t: number, n = 7): void {
  for (const [c, q, k] of [[0xc8320a, 1, 0], [0xf07a14, 0.76, 1.3], [0xffd24a, 0.48, 2.6], [0xfff6c0, 0.24, 3.9]] as const) for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5, fx = x + u * w * q, fh = h * q * (0.55 + 0.45 * Math.cos(u * 2.6)) * (0.82 + 0.26 * Math.sin(t * 11 + i * 2.1 + k)), fw = (w * q) / n;
    g.fillStyle(c, 0.95); g.fillTriangle(fx - fw * 0.95, y, fx + fw * 0.95, y, fx + Math.sin(t * 8 + i * 1.7 + k) * fw * 0.8, y - fh); g.fillEllipse(fx, y, fw * 2, fw * 0.9);
  }
}

/** A split log. */
export function log(g: G, x: number, y: number, a = 0, s = 1): void {
  const ux = Math.cos(a) * 17 * s, uy = Math.sin(a) * 17 * s;
  g.lineStyle(14 * s, INK, 1); g.lineBetween(x - ux, y - uy, x + ux, y + uy); g.lineStyle(10 * s, 0x7a5230, 1); g.lineBetween(x - ux, y - uy, x + ux, y + uy); g.lineStyle(3 * s, 0xb07c4a, 1); g.lineBetween(x - ux, y - uy - 3 * s, x + ux, y + uy - 3 * s);
  g.fillStyle(INK, 1); g.fillCircle(x + ux, y + uy, 7.4 * s); g.fillStyle(0xe8c890, 1); g.fillCircle(x + ux, y + uy, 5.8 * s); g.lineStyle(1.2, 0xa87a48, 1); g.strokeCircle(x + ux, y + uy, 3.4 * s);
}

/** One bee, with somewhere to be. */
export function bee(g: G, x: number, y: number, t: number, s = 1): void {
  g.fillStyle(0xe8f8ff, 0.7); g.fillEllipse(x - 2 * s, y - 4 * s + Math.sin(t * 60) * 1.4 * s, 5 * s, 6 * s); g.fillEllipse(x + 2.4 * s, y - 4 * s - Math.sin(t * 60) * 1.4 * s, 5 * s, 6 * s);
  g.fillStyle(INK, 1); g.fillEllipse(x, y, 9.4 * s, 7 * s); g.fillStyle(0xffc428, 1); g.fillEllipse(x, y, 7.6 * s, 5.2 * s); g.fillStyle(0x241808, 1); g.fillRect(x - 1.4 * s, y - 2.4 * s, 1.5 * s, 4.8 * s); g.fillRect(x + 1.3 * s, y - 2.1 * s, 1.3 * s, 4.2 * s);
}

/** Broken rings closing on where something is about to land. */
export function warn(g: G, x: number, y: number, r: number, k: number, c: number): void {
  g.fillStyle(c, 0.12 + 0.16 * k); g.fillEllipse(x, y, r * 2, r * 1.5); g.fillStyle(c, 0.2); g.fillEllipse(x, y, r * 2 * k, r * 1.5 * k);
  edgePts(g, wobble(x, y, r, r * 0.75, 0, 1, 0), 3.5, c, 0.9); g.lineStyle(2, 0xffffff, 0.5 * k); g.strokeEllipse(x, y, r * 1.8, r * 1.35);
}
