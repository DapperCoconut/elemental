import type Phaser from 'phaser';
import { MOSAIC } from '../../elements/kits/GlassVisuals';
import { mix } from '../../ui';

/** Stained glass: any outline cut into irregular tiles with lead between them, and splinters. Everything of Glass's is made of it. */

export type G = Phaser.GameObjects.Graphics;
export type Pt = [number, number];
/** `c` its colour, `k` its own number from 0 to 1, `x`, `y` its middle. */
export interface Tile { pts: Pt[]; c: number; k: number; x: number; y: number }

export const LEAD = 0x1a2029, LEAD_LIT = 0x46566a, WHITE = 0xffffff, PALE = 0xeafffb, GOLD = 0xe8c45a;

export const hash = (n: number): number => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

export function poly(g: G, pts: Pt[]): void { g.fillPoints(pts.map(([x, y]) => ({ x, y })) as Phaser.Math.Vector2[], true); }
export function edge(g: G, pts: Pt[]): void { g.strokePoints(pts.map(([x, y]) => ({ x, y })) as Phaser.Math.Vector2[], true, true); }

function inside(p: Pt, o: Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) if ((o[i][1] > p[1]) !== (o[j][1] > p[1]) && p[0] < ((o[j][0] - o[i][0]) * (p[1] - o[i][1])) / (o[j][1] - o[i][1]) + o[i][0]) hit = !hit;
  return hit;
}

/** What is left of `o` on the near side of the line halfway between `a` and `b`. */
function nearer(o: Pt[], a: Pt, b: Pt): Pt[] {
  const nx = b[0] - a[0], ny = b[1] - a[1], c = (nx * (a[0] + b[0]) + ny * (a[1] + b[1])) / 2, out: Pt[] = [];
  for (let i = 0; i < o.length; i++) {
    const p = o[i], q = o[(i + 1) % o.length], dp = nx * p[0] + ny * p[1] - c, dq = nx * q[0] + ny * q[1] - c;
    if (dp <= 0) out.push(p);
    if (dp <= 0 !== dq <= 0) { const k = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
  }
  return out;
}

/** `outline` cut into `n` tiles of colours from `pal`, no two neighbours chosen alike if it can be helped. */
export function mosaic(outline: Pt[], n: number, seed: number, pal: readonly number[] = MOSAIC): Tile[] {
  const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const at: Pt[] = []; let s = seed * 91;
  while (at.length < n) {
    // Of a few places, the one farthest from the rest: tiles of about one size.
    let best: Pt | null = null, far = -1;
    for (let i = 0, tries = 0; i < 7 && tries < 60; tries++) {
      const p: Pt = [x0 + hash(++s) * (x1 - x0), y0 + hash(++s) * (y1 - y0)]; if (!inside(p, outline)) continue; i++;
      const d = Math.min(...at.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])), 1e6); if (d > far) { far = d; best = p; }
    }
    if (!best) break; at.push(best);
  }
  const tiles: Tile[] = [];
  at.forEach((p, i) => {
    let o = outline; at.forEach((q, j) => { if (j !== i && o.length) o = nearer(o, p, q); });
    if (o.length < 3) return;
    const near = at.map((q, j) => ({ j, d: Math.hypot(p[0] - q[0], p[1] - q[1]) })).filter((q) => q.j < i).sort((a, b) => a.d - b.d).slice(0, 3).map((q) => tiles.find((t) => t.x === at[q.j][0])?.c);
    let c = pal[Math.floor(hash(seed + i * 7) * pal.length)]; for (let k = 1; k < pal.length && near.includes(c); k++) c = pal[(pal.indexOf(c) + 1) % pal.length];
    tiles.push({ pts: o, c, k: hash(seed * 3 + i), x: p[0], y: p[1] });
  });
  return tiles;
}

export interface TileLook {
  t: number; alpha?: number;
  /** 0–1, how much of it has fallen out. */
  broken?: number;
  /** 0–1 towards white, all of it. */
  flash?: number;
  /** Where the bar of light passing through it is, in the outline's own measure. */
  gleam?: number;
  /** Washed toward this colour. */
  wash?: number; washed?: number;
  lead?: number;
}

/** Lay the tiles down through `at`, which carries their own measure to the screen. */
export function drawTiles(g: G, tiles: Tile[], at: (x: number, y: number) => Pt, o: TileLook): void {
  const A = o.alpha ?? 1, lost = (o.broken ?? 0) * 0.42;
  for (const t of tiles) {
    const pts = t.pts.map(([x, y]) => at(x, y));
    if (t.k < lost) { g.fillStyle(0x0a0c12, 0.82 * A); poly(g, pts); g.lineStyle(1.2, 0xbfe9e6, 0.35 * A); edge(g, pts); continue; }
    const lit = 0.5 + 0.5 * Math.sin(o.t * 0.9 + t.k * 17 + (t.x + t.y) * 0.02), gleam = o.gleam === undefined ? 0 : Math.max(0, 1 - Math.abs(t.x * 0.6 + t.y - o.gleam) / 34);
    let c = mix(mix(t.c, 0x10203a, 0.34 - lit * 0.3), 0xffffff, Math.min(1, lit * 0.12 + gleam * 0.65 + (o.flash ?? 0)));
    if (o.wash !== undefined) c = mix(c, o.wash, o.washed ?? 0.5);
    g.fillStyle(c, 0.96 * A); poly(g, pts);
    // The bevel: the top left of every tile catches the light.
    const mx = t.x, my = t.y, up = t.pts.filter(([x, y]) => (x - mx) + (y - my) < 0);
    if (up.length > 1) { g.fillStyle(0xffffff, (0.1 + lit * 0.1 + gleam * 0.3) * A); poly(g, [...up.map(([x, y]) => at(x, y)), at(mx, my)]); }
    g.lineStyle(o.lead ?? 1.7, LEAD, 0.95 * A); edge(g, pts);
  }
}

/** A splinter, `len` long, pointing along `a`. */
export function splinter(g: G, x: number, y: number, a: number, len: number, c: number, alpha = 1): void {
  const k = Math.cos(a), s = Math.sin(a), at = (u: number, v: number): Pt => [x + k * u * len - s * v * len, y + s * u * len + k * v * len];
  const o: Pt[] = [at(0.62, 0), at(0.02, 0.17), at(-0.42, 0.06), at(-0.36, -0.1), at(0.06, -0.18)];
  g.fillStyle(c, 0.92 * alpha); poly(g, o);
  g.fillStyle(0xffffff, 0.5 * alpha); poly(g, [at(0.62, 0), at(0.06, -0.18), at(-0.1, 0)]);
  g.lineStyle(1.2, LEAD, 0.8 * alpha); edge(g, o);
  g.lineStyle(1, 0xffffff, 0.9 * alpha); g.lineBetween(...at(0.62, 0), ...at(0.06, -0.18));
}

/** A lit pool of colour under or behind something. */
export function pool(g: G, x: number, y: number, rx: number, ry: number, c: number, a: number): void { for (let i = 4; i > 0; i--) { g.fillStyle(c, a / 4); g.fillEllipse(x, y, (rx * 2 * i) / 4, (ry * 2 * i) / 4); } }

/** Cracks running from one point, always the same for the same `seed`. */
export function cracks(g: G, x: number, y: number, r: number, n: number, seed: number, w: number, c: number, a: number): void {
  g.lineStyle(w, c, a);
  for (let i = 0; i < n; i++) {
    let ang = (i / n) * Math.PI * 2 + hash(seed + i) * 0.9, px = x, py = y; const steps = 3 + Math.floor(hash(seed + i * 3) * 2);
    for (let k = 0; k < steps; k++) { const d = (r / steps) * (0.7 + hash(seed + i * 5 + k) * 0.6), nx = px + Math.cos(ang) * d, ny = py + Math.sin(ang) * d; g.lineBetween(px, py, nx, ny); if (k === 1) g.lineBetween(nx, ny, nx + Math.cos(ang + 0.8) * d * 0.6, ny + Math.sin(ang + 0.8) * d * 0.6); px = nx; py = ny; ang += (hash(seed + i * 9 + k) - 0.5) * 1.1; }
  }
}
