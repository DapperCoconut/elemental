import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { FRIC, RAINBOW, type FrictionColorFn } from './FrictionVisuals';
import type { Berm, Park, Pt } from './FrictionLines';

/**
 * Art for Friction's Final Fault, its magma eruptions, the five upgrades (Suspense, Deep Grind, the clover, Pickpocket,
 * Mountain Range) and the mastery (Burnout, Tag). Drawn every frame into the kit's own layers.
 */

type Gfx = Phaser.GameObjects.Graphics;

export const SUSP = { deep: 0x3a0f6e, mid: 0x9a3dff, lit: 0xd9b0ff, hot: 0xffffff };
const MAGMA = { crust: 0x1a0705, deep: 0x7a1404, mid: 0xe8430c, lit: 0xffa028, core: 0xfff0b0 };
const CONCRETE = { dark: 0x4a4e58, mid: 0x7d838f, lit: 0xb4bac4, edge: 0xe4e8ee, steel: 0x9fb0c4, steelLit: 0xf2f8ff, post: 0x343842 };

const rnd = (seed: number, i: number): number => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
const geom = (p: readonly Pt[]): Phaser.Geom.Point[] => p as Phaser.Geom.Point[];
const path = (g: Gfx, p: readonly Pt[], w: number, c: number, a: number): void => { g.lineStyle(w, c, a); g.strokePoints(geom(p), false); };
/** A path moved sideways by `off`, each point along its own normal. */
function beside(p: readonly Pt[], off: (i: number) => number): Pt[] {
  return p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, o = off(i);
    return { x: q.x - ((b.y - a.y) / l) * o, y: q.y + ((b.x - a.x) / l) * o };
  });
}

// ── The Final Fault ─────────────────────────────────────────────────────────

/** The chasm: crumbling lips, black walls, a river of magma at the bottom. `open` 0…1 tears it wider, `a` fades it out. */
export function drawChasm(g: Gfx, col: FrictionColorFn, pts: readonly Pt[], open: number, a: number, t: number, seed: number): void {
  const w = open * 15, pulse = 0.8 + 0.2 * Math.sin(t * 5);
  const ragged = (side: number, wide: number): Pt[] => beside(pts, (i) => side * wide * (0.65 + 0.6 * rnd(seed + side, i)));
  const slab = (wide: number): Pt[] => [...ragged(1, wide), ...ragged(-1, wide).reverse()];
  // Heat on the ground either side, then the broken lips.
  path(g, pts, w * 6, col(MAGMA.mid), 0.09 * a * pulse);
  path(g, pts, w * 4, col(MAGMA.mid), 0.13 * a * pulse);
  g.fillStyle(col(0x5c5148), a).fillPoints(geom(slab(w * 1.35)), true);
  g.fillStyle(col(0x2a211d), a).fillPoints(geom(slab(w * 1.12)), true);
  g.fillStyle(col(MAGMA.crust), a).fillPoints(geom(slab(w * 0.95)), true);
  g.fillStyle(col(MAGMA.deep), a).fillPoints(geom(slab(w * 0.72)), true);
  g.fillStyle(col(MAGMA.mid), a * pulse).fillPoints(geom(slab(w * 0.48)), true);
  path(g, beside(pts, (i) => Math.sin(t * 2.4 + i) * w * 0.1), 3.4 * open, col(MAGMA.lit), a * pulse);
  path(g, beside(pts, (i) => Math.sin(t * 2.4 + i) * w * 0.1), 1.3 * open, col(MAGMA.core), a);
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], r = rnd(seed, i), s = r < 0.5 ? -1 : 1;
    // Crust drifting on the river, bubbles, and cracks running off into the floor.
    const drift = ((t * 0.16 + r) % 1) * 24 - 12;
    g.fillStyle(col(MAGMA.crust), 0.85 * a).fillEllipse(p.x + (rnd(seed, i + 40) - 0.5) * w, p.y + drift, 8 * open, 4.5 * open);
    const bub = (t * (0.7 + r * 0.6) + r * 7) % 1;
    g.fillStyle(col(bub > 0.8 ? MAGMA.core : MAGMA.lit), a * (1 - bub * 0.6)).fillCircle(p.x + (rnd(seed, i + 80) - 0.5) * w * 0.9, p.y + 8, (1 + bub * 3.4) * open);
    if (i % 2) continue;
    const l = (16 + rnd(seed, i + 120) * 30) * open, bx = p.x + s * w * 1.2, kink = (rnd(seed, i + 9) - 0.5) * 18;
    const crack = [{ x: bx, y: p.y }, { x: bx + s * l * 0.5, y: p.y + kink }, { x: bx + s * l, y: p.y + kink * 0.3 }];
    path(g, crack, 3.4, col(FRIC.fault), 0.9 * a);
    path(g, crack.slice(0, 2), 1.3, col(MAGMA.mid), a * pulse);
    // Embers off the heat.
    const e = (t * 0.55 + r) % 1;
    g.fillStyle(col(i % 4 ? FRIC.sparkOrange : MAGMA.core), a * (1 - e)).fillCircle(p.x + Math.sin(t * 3 + i) * 9 + s * 5, p.y - e * 34, 1.6);
  }
}

/** A loop packed with magma going up: the floor bursts, and columns of it stand over the whole shape. */
export function drawMagmaBlast(g: Gfx, col: FrictionColorFn, poly: readonly Pt[], cx: number, cy: number, k: number, seed: number): void {
  if (k >= 1) return;
  const a = 1 - k, grown = (z: number): Phaser.Geom.Point[] => geom(poly.map((p) => ({ x: cx + (p.x - cx) * z, y: cy + (p.y - cy) * z })));
  g.fillStyle(col(MAGMA.deep), 0.55 * a).fillPoints(grown(1.05 + k * 0.35), true);
  g.fillStyle(col(MAGMA.mid), 0.75 * a).fillPoints(grown(1 + k * 0.12), true);
  g.fillStyle(col(MAGMA.core), a * a).fillPoints(grown(0.85), true);
  g.lineStyle(2 + 8 * a, col(MAGMA.lit), a).strokePoints(grown(1 + k * 0.45), true);
  for (let i = 0; i < 16; i++) {
    const p = poly[Math.floor(rnd(seed, i) * poly.length)], u = Math.sqrt(rnd(seed, i + 30)) * 0.9;
    const x = cx + (p.x - cx) * u, y = cy + (p.y - cy) * u, late = Math.max(0, Math.min(1, (k - rnd(seed, i + 60) * 0.25) / 0.7));
    const h = Math.sin(late * Math.PI) * (60 + rnd(seed, i + 90) * 80), w = 11 * (1 - late * 0.6);
    if (h < 2) continue;
    g.fillStyle(col(MAGMA.deep), 0.9 * a).fillTriangle(x - w, y, x + w, y, x + (rnd(seed, i + 5) - 0.5) * 14, y - h);
    g.fillStyle(col(MAGMA.lit), a).fillTriangle(x - w * 0.55, y, x + w * 0.55, y, x, y - h * 0.78);
    g.fillStyle(col(MAGMA.core), a).fillTriangle(x - w * 0.22, y, x + w * 0.22, y, x, y - h * 0.5);
    g.fillStyle(col(i % 2 ? MAGMA.lit : MAGMA.mid), a).fillCircle(x + (rnd(seed, i + 15) - 0.5) * 40 * late, y - h - 6, 3.6 * (1 - late * 0.5));
  }
}

/** Ground left full of magma. */
export function drawMagmaPool(g: Gfx, col: FrictionColorFn, poly: readonly Pt[], cx: number, cy: number, t: number, a: number, seed: number): void {
  const grown = (z: number): Phaser.Geom.Point[] => geom(poly.map((p, i) => ({ x: cx + (p.x - cx) * (z + 0.02 * Math.sin(t * 2 + i)), y: cy + (p.y - cy) * (z + 0.02 * Math.cos(t * 2.3 + i)) })));
  g.fillStyle(col(MAGMA.crust), 0.85 * a).fillPoints(grown(1), true);
  g.fillStyle(col(MAGMA.deep), 0.85 * a).fillPoints(grown(0.92), true);
  g.fillStyle(col(MAGMA.mid), 0.7 * a).fillPoints(grown(0.74), true);
  g.fillStyle(col(MAGMA.lit), (0.3 + 0.12 * Math.sin(t * 4 + seed)) * a).fillPoints(grown(0.45), true);
  for (let i = 0; i < 14; i++) {
    const p = poly[Math.floor(rnd(seed, i) * poly.length)], u = 0.15 + rnd(seed, i + 20) * 0.7, x = cx + (p.x - cx) * u, y = cy + (p.y - cy) * u;
    if (i % 2) { g.fillStyle(col(MAGMA.crust), 0.75 * a).fillEllipse(x + Math.sin(t * 0.8 + i) * 4, y, 10 + rnd(seed, i + 3) * 10, 5); continue; }
    const b = (t * 0.9 + rnd(seed, i + 50)) % 1;
    g.fillStyle(col(MAGMA.core), a * (1 - b)).fillCircle(x, y, 1.5 + b * 5);
    g.fillStyle(col(FRIC.sparkOrange), a * (1 - b)).fillCircle(x, y - b * 26, 1.5);
  }
}

/** A clod of magma in the air, and the ring where it will land. `k` 0…1 is its flight. */
export function drawMagmaBomb(ground: Gfx, air: Gfx, col: FrictionColorFn, x0: number, y0: number, x1: number, y1: number, k: number, r: number, t: number, seed: number): void {
  ground.lineStyle(2, col(MAGMA.mid), 0.35 + 0.45 * k).strokeCircle(x1, y1, r * (1.15 - 0.15 * k));
  ground.fillStyle(col(MAGMA.deep), 0.28 * k).fillCircle(x1, y1, r * k);
  const at = (u: number): Pt => ({ x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 95 });
  for (let i = 5; i > 0; i--) { const q = at(Math.max(0, k - i * 0.035)); air.fillStyle(col(i > 3 ? FRIC.coalDeep : MAGMA.mid), 0.5 - i * 0.07).fillCircle(q.x, q.y, 9 - i); }
  const p = at(k), z = 10;
  const lump = (q: number, s: number): Phaser.Geom.Point[] => geom(Array.from({ length: 9 }, (_, i) => { const an = (i / 9) * TAU + t * 9, d = z * q * (0.75 + 0.4 * rnd(s, i)); return { x: p.x + Math.cos(an) * d, y: p.y + Math.sin(an) * d }; }));
  air.fillStyle(col(MAGMA.crust), 1).fillPoints(lump(1.15, seed), true);
  air.fillStyle(col(MAGMA.mid), 1).fillPoints(lump(0.8, seed), true);
  air.fillStyle(col(MAGMA.core), 1).fillCircle(p.x - 1.5, p.y - 1.5, 3.4);
}

/** A clod landing. */
export function drawMagmaSplat(g: Gfx, col: FrictionColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  g.fillStyle(col(MAGMA.deep), 0.6 * a).fillCircle(x, y, r * (0.6 + 0.4 * k));
  g.fillStyle(col(MAGMA.lit), 0.8 * a * a).fillCircle(x, y, r * 0.7 * (1 - k * 0.4));
  g.fillStyle(col(MAGMA.core), a * a).fillCircle(x, y, r * 0.38 * a);
  g.lineStyle(1 + 5 * a, col(MAGMA.mid), a).strokeCircle(x, y, r * (0.4 + 0.6 * k));
  for (let i = 0; i < 11; i++) {
    const an = (i / 11) * TAU + rnd(seed, i), d = r * (0.3 + k * (0.7 + rnd(seed, i + 20) * 0.5)), lift = Math.sin(Math.min(1, k * 1.2) * Math.PI) * 22;
    g.fillStyle(col(i % 3 ? MAGMA.mid : MAGMA.lit), a).fillCircle(x + Math.cos(an) * d, y + Math.sin(an) * d - lift, 4.4 * a + 0.6);
  }
}

// ── Deep Grind ──────────────────────────────────────────────────────────────

/** A trench cut for good: thrown-up rubble, shaded walls, and a lip worn bright enough to grind. `hot` glows while it is cut. */
export function drawDeepCut(g: Gfx, col: FrictionColorFn, pts: readonly Pt[], hot: number, t: number, seed: number): void {
  if (pts.length < 2) return;
  path(g, beside(pts, () => 2), 19, col(0x000000), 0.28);
  for (let i = 0; i < pts.length; i++) for (const s of [-1, 1]) {
    const q = beside(pts.slice(Math.max(0, i - 1), i + 2), () => s * (10 + rnd(seed + s, i) * 4))[Math.min(1, i)] ?? pts[i], z = 2 + rnd(seed, i + 30 * s) * 2.6;
    g.fillStyle(col(i % 2 ? FRIC.coalLit : FRIC.coal), 0.95).fillTriangle(q.x - z, q.y + z * 0.7, q.x + z, q.y + z * 0.6, q.x + z * 0.2, q.y - z);
  }
  path(g, pts, 14, col(FRIC.coal), 1);
  path(g, beside(pts, () => -1), 11, col(FRIC.coalDeep), 1);
  path(g, beside(pts, () => 1.5), 6, col(0x040406), 1);
  // The ground edge: bright flint, with a glint running along it.
  path(g, beside(pts, () => -6.6), 2, col(FRIC.flintEdge), 0.95);
  path(g, beside(pts, () => 6.6), 1.2, col(FRIC.flintLit), 0.7);
  const at = Math.floor((t * 9 + seed * 3) % (pts.length + 14));
  if (pts[at]) { const q = pts[at]; g.fillStyle(col(FRIC.sparkHot), 0.9).fillCircle(q.x, q.y - 6, 2.2); }
  if (hot <= 0) { path(g, pts, 1.2, col(FRIC.heat), 0.45 + 0.15 * Math.sin(t * 2 + seed)); return; }
  path(g, pts.slice(-16), 5, col(FRIC.sparkOrange), 0.8 * hot);
  path(g, pts.slice(-9), 2.4, col(FRIC.sparkHot), hot);
  const e = pts[pts.length - 1];
  for (let i = 0; i < 9; i++) {
    const an = -Math.PI / 2 + (rnd(Math.floor(t * 30), i) - 0.5) * 2.4, l = 12 + rnd(Math.floor(t * 30), i + 20) * 26;
    g.lineStyle(1.6, col(i % 3 ? FRIC.spark : FRIC.sparkHot), hot).lineBetween(e.x + Math.cos(an) * 5, e.y + Math.sin(an) * 5, e.x + Math.cos(an) * l, e.y + Math.sin(an) * l);
  }
}

// ── Mountain Range ──────────────────────────────────────────────────────────

/** One banked ridge: dark foot outside, a pale sloped face, and a coping edge, rising with `k`. */
function drawBerm(g: Gfx, col: FrictionColorFn, m: Berm, k: number, a: number, t: number): void {
  const arc = (r: number, w: number, c: number, al: number): void => { g.lineStyle(w, col(c), al * a); g.beginPath(); g.arc(m.x, m.y, r, m.a0, m.a1); g.strokePath(); };
  arc(m.r + 11 * k, 30 * k, 0x000000, 0.24);
  arc(m.r + 9 * k, 20 * k, CONCRETE.dark, 1);
  arc(m.r - 2, 20 * k, CONCRETE.mid, 1);
  arc(m.r - 9 * k, 9 * k, CONCRETE.lit, 0.85);
  arc(m.r + 17 * k, 3, CONCRETE.edge, 1);
  arc(m.r + 1, 1.2, CONCRETE.dark, 0.5);
  // Ribs down the face, painted arrows sliding round it, and a lit tip at each end.
  const span = m.a1 - m.a0, n = Math.round((span * m.r) / 26);
  for (let i = 0; i <= n; i++) {
    const an = m.a0 + (span * i) / n, c = Math.cos(an), s = Math.sin(an);
    g.lineStyle(1, col(CONCRETE.dark), 0.55 * a).lineBetween(m.x + c * (m.r - 12 * k), m.y + s * (m.r - 12 * k), m.x + c * (m.r + 16 * k), m.y + s * (m.r + 16 * k));
    const u = (i + (t * 1.6) % 1) / n;
    if (u > 1 || i % 2) continue;
    const an2 = m.a0 + span * u, px = m.x + Math.cos(an2) * m.r, py = m.y + Math.sin(an2) * m.r, d = an2 + Math.PI / 2;
    const q = (f: number, o: number): Pt => ({ x: px + Math.cos(d) * f - Math.sin(d) * o, y: py + Math.sin(d) * f + Math.cos(d) * o });
    path(g, [q(-4, -7), q(4, 0), q(-4, 7)], 3, col(RAINBOW[i % RAINBOW.length]), 0.9 * a * k);
  }
  for (const an of [m.a0, m.a1]) g.fillStyle(col(CONCRETE.edge), a).fillCircle(m.x + Math.cos(an) * (m.r + 3), m.y + Math.sin(an) * (m.r + 3), 11 * k).fillStyle(col(CONCRETE.mid), a).fillCircle(m.x + Math.cos(an) * (m.r + 1), m.y + Math.sin(an) * (m.r + 1), 8 * k);
}

/** The whole park. `k` 0…1 raises it out of the floor. */
export function drawPark(g: Gfx, col: FrictionColorFn, p: Park, k: number, a: number, t: number): void {
  for (const m of p.berms) drawBerm(g, col, m, k, a, t);
  for (const bar of p.bars) {
    const up = bar.pts.map((q) => ({ x: q.x, y: q.y - 10 * k }));
    path(g, bar.pts, 7, 0x000000, 0.3 * a);
    for (let i = 0; i < bar.pts.length; i++) {
      const q = bar.pts[i];
      g.fillStyle(col(CONCRETE.dark), a).fillEllipse(q.x, q.y + 1, 15, 7);
      g.lineStyle(5, col(CONCRETE.post), a).lineBetween(q.x, q.y, q.x, q.y - 10 * k);
    }
    path(g, up, 8, col(CONCRETE.post), a);
    path(g, up, 5, col(CONCRETE.steel), a);
    path(g, beside(up, () => 1), 1.6, col(CONCRETE.steelLit), a);
    for (const q of up) g.fillStyle(col(CONCRETE.steel), a).fillCircle(q.x, q.y, 4.2).fillStyle(col(CONCRETE.steelLit), a).fillCircle(q.x - 1, q.y - 1, 1.5);
  }
}

// ── Suspense ────────────────────────────────────────────────────────────────

/** A tray card holding its breath: violet pressure builds at the foot, and a frame that shivers once it is full. */
export function drawSuspenseCard(g: Gfx, x: number, y: number, w: number, h: number, k: number, t: number, seed: number): void {
  if (k <= 0) return;
  const full = k >= 1, sh = full ? Math.sin(t * 46 + seed) * 1.1 : 0, pulse = 0.6 + 0.4 * Math.sin(t * (4 + k * 8) + seed);
  g.fillStyle(SUSP.mid, 0.16 * k * pulse).fillRect(x + sh, y, w, h);
  for (let i = 0; i < 9; i++) {
    const u = (t * (0.35 + k * 0.5) + rnd(seed, i)) % 1, px = x + 5 + rnd(seed, i + 20) * (w - 10);
    g.fillStyle(i % 3 ? SUSP.mid : SUSP.lit, k * (1 - u)).fillCircle(px + Math.sin(t * 5 + i) * 2, y + h - u * h * 0.9, 1.2 + k * 1.3);
  }
  g.lineStyle(1.5 + k * 1.8, full ? SUSP.lit : SUSP.mid, (0.35 + 0.65 * k) * (full ? 1 : pulse)).strokeRect(x + sh, y, w, h);
  // The frame closes from the corners as it fills.
  const c = Math.min(w, h * 2) * 0.5 * k;
  g.lineStyle(2.4, SUSP.hot, 0.9 * k);
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) g.lineBetween(cx + sh, cy, cx + sh + sx * c, cy).lineBetween(cx + sh, cy, cx + sh, cy + sy * Math.min(h / 2, c));
}

/** The same held breath round the skater's feet: one coil for each ability that has any. */
export function drawSuspenseAura(g: Gfx, col: FrictionColorFn, x: number, y: number, ks: readonly number[], t: number, a: number): void {
  ks.forEach((k, i) => {
    if (k <= 0.03) return;
    const an = t * (1.4 + k * 2.4) * (i % 2 ? -1 : 1) + i * 1.3, rx = 27 + i * 3.4, ry = rx * 0.42;
    const p = Array.from({ length: 12 }, (_, j) => { const q = an + (j / 11) * (0.5 + k * 1.9); return { x: x + Math.cos(q) * rx, y: y + Math.sin(q) * ry }; });
    path(g, p, 4, col(SUSP.mid), 0.35 * k * a);
    path(g, p, 1.6, col(k >= 1 ? SUSP.hot : SUSP.lit), (0.4 + 0.6 * k) * a);
    g.fillStyle(col(SUSP.hot), k * a).fillCircle(p[11].x, p[11].y, 1.2 + k * 1.4);
  });
}

/** Suspense let go: violet blades of speed thrown out behind the attack. */
export function drawSuspenseBurst(g: Gfx, col: FrictionColorFn, x: number, y: number, k: number, power: number, seed: number): void {
  if (k >= 1) return;
  const a = 1 - k, r = 34 + power * 46;
  g.lineStyle(1 + 6 * a * power, col(SUSP.mid), a).strokeCircle(x, y, r * (0.3 + 0.7 * k));
  g.fillStyle(col(SUSP.lit), 0.4 * a * a * power).fillCircle(x, y, r * 0.6);
  for (let i = 0; i < 14; i++) {
    const an = (i / 14) * TAU + rnd(seed, i) * 0.4, d = r * (0.25 + k * 0.9), l = 12 + 18 * power * rnd(seed, i + 9), c = Math.cos(an), s = Math.sin(an), w = 3.4 * a;
    g.fillStyle(col(i % 3 ? SUSP.mid : SUSP.hot), a).fillTriangle(x + c * d - s * w, y + s * d + c * w, x + c * d + s * w, y + s * d - c * w, x + c * (d + l), y + s * (d + l));
  }
}

// ── Pickpocket ──────────────────────────────────────────────────────────────

/** Their time, lifted: a pocket watch swinging across from the victim on a gold chain. */
export function drawLift(g: Gfx, col: FrictionColorFn, x0: number, y0: number, x1: number, y1: number, k: number, t: number): void {
  if (k >= 1) return;
  const e = k * k * (3 - 2 * k), a = Math.min(1, (1 - k) * 4), at = (u: number): Pt => ({ x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 46 });
  const p = at(e);
  for (let i = 1; i < 9; i++) { const q = at(Math.max(0, e - i * 0.025)); g.lineStyle(1.5, col(FRIC.chain), a * (1 - i / 10)).strokeEllipse(q.x, q.y, 5, 3.4); }
  g.fillStyle(col(FRIC.coalDeep), a).fillCircle(p.x, p.y, 9.6).fillStyle(col(FRIC.chain), a).fillCircle(p.x, p.y, 8.4).fillRect(p.x - 1.6, p.y - 11.6, 3.2, 4);
  g.fillStyle(col(0xfdf6e0), a).fillCircle(p.x, p.y, 6.3);
  for (let i = 0; i < 4; i++) g.fillStyle(col(FRIC.coalDeep), a).fillCircle(p.x + Math.cos(i * TAU / 4) * 5, p.y + Math.sin(i * TAU / 4) * 5, 0.7);
  g.lineStyle(1.3, col(FRIC.coalDeep), a).lineBetween(p.x, p.y, p.x + Math.cos(-t * 20) * 4.6, p.y + Math.sin(-t * 20) * 4.6);
  g.lineStyle(1.6, col(FRIC.bandana), a).lineBetween(p.x, p.y, p.x + Math.cos(-t * 3) * 3, p.y + Math.sin(-t * 3) * 3);
}

// ── Burnout ─────────────────────────────────────────────────────────────────

/** A scratch laid in the red: fire standing along it. */
export function drawHotScratch(g: Gfx, col: FrictionColorFn, x: number, y: number, k: number, t: number, seed: number): void {
  const h = (9 + rnd(seed, 1) * 9) * k * (0.8 + 0.2 * Math.sin(t * 14 + seed * 9)), w = 4.4 * k, lean = Math.sin(t * 9 + seed * 5) * 3;
  g.fillStyle(col(FRIC.ember), 0.75 * k).fillTriangle(x - w, y + 2, x + w, y + 2, x + lean, y - h);
  g.fillStyle(col(FRIC.spark), 0.9 * k).fillTriangle(x - w * 0.5, y + 2, x + w * 0.5, y + 2, x + lean * 0.6, y - h * 0.58);
}

/** The red zone on the momentum gauge: what is over the top, and a fuse running down to the wipe-out. */
export function drawRedZone(g: Gfx, col: FrictionColorFn, x: number, y: number, over: number, fuse: number, t: number, a: number): void {
  const start = Math.PI * 0.15, end = Math.PI * 0.85, hurry = fuse < 0.35 ? 0.5 + 0.5 * Math.sin(t * 26) : 1;
  g.lineStyle(5, col(FRIC.coalDeep), 0.7 * a); g.beginPath(); g.arc(x, y, 36, start, end); g.strokePath();
  g.lineStyle(3.4, col(FRIC.faultRed), a * hurry); g.beginPath(); g.arc(x, y, 36, end - (end - start) * fuse, end); g.strokePath();
  g.lineStyle(2, col(FRIC.sparkHot), a); g.beginPath(); g.arc(x, y, 30, end - (end - start) * over, end); g.strokePath();
  const q = end - (end - start) * fuse;
  g.fillStyle(col(FRIC.sparkHot), a).fillCircle(x + Math.cos(q) * 36, y + Math.sin(q) * 36, 3 + Math.sin(t * 30));
}

/** Gone down: a skid of smoke and torn-up sparks. */
export function drawWipeout(g: Gfx, col: FrictionColorFn, x: number, y: number, k: number, seed: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  for (let i = 0; i < 12; i++) {
    const an = rnd(seed, i) * TAU, d = (14 + rnd(seed, i + 20) * 40) * (0.3 + k);
    g.fillStyle(col(i % 2 ? FRIC.coal : FRIC.coalLit), 0.45 * a).fillCircle(x + Math.cos(an) * d, y + Math.sin(an) * d * 0.6 - k * 24, 7 + k * 11);
    g.lineStyle(1.6, col(i % 3 ? FRIC.spark : FRIC.ember), a).lineBetween(x + Math.cos(an) * d, y + Math.sin(an) * d * 0.6, x + Math.cos(an) * (d + 15), y + Math.sin(an) * (d + 15) * 0.6);
  }
}

// ── Tag ─────────────────────────────────────────────────────────────────────

export const TAG_KINDS = 5;
export const TAG_R = 34;

/** A stroke as a can sprays it: black outline, colour, and a wet highlight. */
function spray(g: Gfx, col: FrictionColorFn, x: number, y: number, p: readonly number[], w: number, c: number, lit: number, close = false): void {
  const q = Array.from({ length: p.length / 2 }, (_, i) => ({ x: x + p[i * 2], y: y + p[i * 2 + 1] })), dots = (r: number, cc: number): void => { g.fillStyle(cc, 1); for (const d of q) g.fillCircle(d.x, d.y, r / 2); };
  const lay = (r: number, cc: number): void => { g.lineStyle(r, cc, 1).strokePoints(geom(q), close, close); dots(r, cc); };
  lay(w + 5, col(0x0c0c10)); lay(w, col(c));
  g.lineStyle(Math.max(1, w * 0.26), col(lit), 0.9).strokePoints(geom(q.map((d) => ({ x: d.x - w * 0.16, y: d.y - w * 0.2 }))), close, close);
}

/** One of five pieces, drawn once into a layer of its own around (0, 0). */
export function paintTag(g: Gfx, col: FrictionColorFn, kind: number): void {
  const hue = (i: number): number => RAINBOW[(i + kind * 2) % RAINBOW.length];
  // Overspray, and the cloud the piece sits in.
  for (let i = 0; i < 46; i++) { const a = rnd(kind + 3, i) * TAU, d = 20 + rnd(kind + 7, i) * 24; g.fillStyle(col(hue(i)), 0.14 + rnd(kind, i) * 0.3).fillCircle(Math.cos(a) * d * 1.2, Math.sin(a) * d * 0.8, 0.7 + rnd(kind + 1, i) * 1.8); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.fillStyle(col(hue(0)), 0.2).fillCircle(Math.cos(a) * 26, Math.sin(a) * 14, 14); }
  const drip = (x: number, y: number, l: number, c: number): void => { g.lineStyle(2.2, col(c), 1).lineBetween(x, y, x, y + l); g.fillStyle(col(c), 1).fillCircle(x, y + l, 1.9); };
  const s = (p: number[], w: number, c: number, lit = 0xffffff, close = false): void => spray(g, col, 0, 0, p, w, c, lit, close);
  if (kind === 0) {
    // FRIC, in fat throw-up letters.
    const a = hue(0), b = hue(3);
    s([-35, 12, -36, -12, -23, -13], 7, a); s([-35, 0, -26, -1], 6, a);
    s([-17, 13, -17, -11, -8, -12, -6, -5, -15, 1, -5, 13], 7, b); s([4, -12, 4, 13], 7, a); s([31, -9, 21, -13, 14, -4, 15, 8, 22, 13, 32, 8], 7, b);
    drip(-35, 14, 9, a); drip(4, 15, 13, a); drip(24, 15, 7, b);
    s([-38, 22, -10, 18, 36, 21], 2.4, 0xffffff);
  } else if (kind === 1) {
    // The crown.
    const a = 0xffd21e;
    g.fillStyle(col(0x0c0c10), 1).fillPoints(geom([-31, 18, -34, -14, -16, 0, 0, -25, 16, 0, 34, -14, 31, 18].reduce<Pt[]>((o, v, i, p) => (i % 2 ? o : [...o, { x: v * 1.06, y: p[i + 1] * 1.08 }]), [])), true);
    g.fillStyle(col(a), 1).fillPoints(geom([-29, 16, -31, -11, -15, 3, 0, -21, 15, 3, 31, -11, 29, 16].reduce<Pt[]>((o, v, i, p) => (i % 2 ? o : [...o, { x: v, y: p[i + 1] }]), [])), true);
    s([-27, 11, 27, 11], 3, hue(0)); for (const [x, y, c] of [[-31, -15, 1], [0, -26, 4], [31, -15, 6]]) g.fillStyle(col(0x0c0c10), 1).fillCircle(x, y, 6).fillStyle(col(hue(c)), 1).fillCircle(x, y, 4.2).fillStyle(col(0xffffff), 1).fillCircle(x - 1.3, y - 1.3, 1.2);
    for (const x of [-16, 0, 16]) g.fillStyle(col(0x0c0c10), 1).fillCircle(x, 5, 2.6);
    drip(-21, 17, 9, a); drip(9, 17, 13, a); drip(25, 17, 6, a);
  } else if (kind === 2) {
    // A skull in his snapback.
    g.fillStyle(col(0x0c0c10), 1).fillEllipse(0, 0, 50, 44).fillRoundedRect(-14, 12, 28, 17, 4);
    g.fillStyle(col(0xf8f8ff), 1).fillEllipse(0, 0, 44, 38).fillRoundedRect(-11, 12, 22, 14, 3);
    g.fillStyle(col(0x0c0c10), 1).fillEllipse(-9, 3, 13, 14).fillEllipse(9, 3, 13, 14).fillTriangle(-3, 14, 3, 14, 0, 8);
    for (const x of [-6, -1, 4]) g.fillRect(x, 19, 1.8, 8);
    g.fillStyle(col(hue(0)), 1).fillCircle(-9, 3, 3).fillCircle(9, 3, 3);
    g.fillStyle(col(0x0c0c10), 1).slice(0, -5, 26, Math.PI, 0).fillPath().fillRoundedRect(14, -11, 26, 9, 3);
    g.fillStyle(col(hue(1)), 1).slice(0, -7, 22.5, Math.PI, 0).fillPath().fillStyle(col(hue(4)), 1).fillRoundedRect(16, -9.4, 22, 5.4, 2).fillCircle(0, -30, 3);
    drip(-14, 24, 9, hue(1)); drip(12, 24, 6, hue(1));
  } else if (kind === 3) {
    // A winged skate, on fire.
    for (let i = 0; i < 4; i++) { const a = hue(i), x = -8 - i * 7; g.fillStyle(col(0x0c0c10), 1).fillEllipse(x - 7, -9 + i * 6, 32 - i * 3, 9).fillStyle(col(a), 1).fillEllipse(x - 7, -9 + i * 6, 28 - i * 3, 5.6); }
    const boot = [-10, -22, 8, -22, 9, -4, 27, 2, 31, 11, -11, 11].reduce<Pt[]>((o, v, i, p) => (i % 2 ? o : [...o, { x: v, y: p[i + 1] }]), []);
    g.lineStyle(7, col(0x0c0c10), 1).strokePoints(geom(boot), true, true); g.fillStyle(col(0xf8f8ff), 1).fillPoints(geom(boot), true);
    s([-3, -15, 6, -13], 2, hue(2)); s([-3, -8, 7, -6], 2, hue(2)); s([-16, 19, 30, 19, 37, 12], 4, 0xbfd4ea);
    for (let i = 0; i < 6; i++) g.fillStyle(col(i % 2 ? 0xffe14a : 0xff6a1e), 1).fillTriangle(-16 + i * 9, 23, -8 + i * 9, 23, -18 + i * 9, 35 - (i % 3) * 3);
  } else {
    // The cross-eyed grin.
    g.fillStyle(col(0x0c0c10), 1).fillCircle(0, 0, 29).fillStyle(col(hue(0)), 1).fillCircle(0, 0, 25).fillStyle(col(0xffffff), 0.35).fillEllipse(-8, -14, 20, 9);
    for (const x of [-10, 10]) { s([x - 5, -10, x + 5, 0], 2.6, 0x0c0c10, 0x0c0c10); s([x + 5, -10, x - 5, 0], 2.6, 0x0c0c10, 0x0c0c10); }
    g.fillStyle(col(0x0c0c10), 1).slice(0, 5, 16, 0, Math.PI).fillPath().fillStyle(col(0xffffff), 1).fillRect(-12, 6, 24, 4).fillStyle(col(hue(3)), 1).fillEllipse(5, 17, 11, 12);
    drip(-17, 20, 11, hue(0)); drip(15, 21, 8, hue(0)); drip(-3, 26, 9, hue(0));
  }
}

/** The can at work: a cone of paint mist settling. */
export function drawSprayCloud(g: Gfx, col: FrictionColorFn, x: number, y: number, k: number, seed: number): void {
  if (k >= 1) return;
  for (let i = 0; i < 26; i++) {
    const a = rnd(seed, i) * TAU, d = (8 + rnd(seed, i + 30) * 44) * Math.min(1, k * 2);
    g.fillStyle(col(RAINBOW[i % RAINBOW.length]), 0.4 * (1 - k)).fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7 - k * 8, 4 + rnd(seed, i + 60) * 8 * k);
  }
}

/** Living on a tag: paint running up off the skater in every colour, more of it with each piece. */
export function drawTagBoost(g: Gfx, col: FrictionColorFn, x: number, y: number, n: number, t: number, a: number): void {
  for (let i = 0; i < 8; i++) {
    const c = col(RAINBOW[(i + Math.floor(t * 6)) % RAINBOW.length]);
    g.lineStyle(3.4, c, 0.9 * a); g.beginPath(); g.arc(x, y + 20, 27, (i / 8) * TAU + t * 2.2, ((i + 0.72) / 8) * TAU + t * 2.2); g.strokePath();
  }
  for (let i = 0; i < 6 + n * 3; i++) {
    const u = (t * 1.1 + rnd(i, 2)) % 1, an = rnd(i, 5) * TAU;
    g.fillStyle(col(RAINBOW[i % RAINBOW.length]), (1 - u) * a).fillCircle(x + Math.cos(an) * 24, y + 20 + Math.sin(an) * 8 - u * 46, 2.8 * (1 - u) + 0.6);
  }
}
/** A piece that is paying out: its outline lit round the edge. */
export function drawTagLit(g: Gfx, col: FrictionColorFn, x: number, y: number, k: number, t: number): void {
  for (let i = 0; i < 12; i++) { const an = (i / 12) * TAU + t * 1.5; g.fillStyle(col(RAINBOW[i % RAINBOW.length]), k).fillCircle(x + Math.cos(an) * 46, y + Math.sin(an) * 34, 2.4); }
}
