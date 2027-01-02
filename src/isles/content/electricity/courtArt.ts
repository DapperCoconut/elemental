import type { Pt } from '../../IslesTypes';
import { dim, type G, glow, lit, mixC, shadow } from '../../art/IsleArt';
import { drawMat } from '../../../skills/MatArt';

/** What Voltreach's courts work with at the water's edge and under the ground. Each court passes its own colours in. (Gardens: `gardenArt.ts`.) */

export const INK = 0x0c0d13;
const COPPER = 0xc9763b, TIN = 0x8a929e, GLASS = 0x7ad8b8, CHALK = 0xe6e2d6;

export const poly = (g: G, pts: Pt[], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts as Phaser.Geom.Point[], true); };
/** A solid block: dark outline, one light edge on top. */
export function slab(g: G, x: number, y: number, w: number, h: number, c: number, r = 2): void {
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 1);
  g.fillStyle(c, 1); g.fillRoundedRect(x, y, w, h, r);
  g.fillStyle(lit(c, 0.3), 0.8); g.fillRect(x + 2, y + 1, w - 4, Math.max(1.5, Math.min(4, h * 0.16)));
  g.fillStyle(dim(c, 0.3), 0.6); g.fillRect(x + 2, y + h - Math.min(4, h * 0.2), w - 4, Math.min(3, h * 0.16));
}
/** A bar between two points with an outline. */
export function rod(g: G, a: Pt, b: Pt, w: number, c: number): void {
  g.lineStyle(w + 3.5, INK, 1); g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(w, c, 1); g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(Math.max(1, w * 0.3), lit(c, 0.35), 0.8); g.lineBetween(a.x - w * 0.2, a.y - w * 0.2, b.x - w * 0.2, b.y - w * 0.2);
}
/** Three glass rings on a stem: what keeps current out of a thing on this isle. */
export function insulator(g: G, x: number, y: number, s = 1, c = GLASS): void {
  for (let i = 0; i < 3; i++) { const yy = y - i * 5 * s, w = (13 - i * 2.4) * s; g.fillStyle(INK, 1); g.fillEllipse(x, yy, w + 3, 6.6 * s); g.fillStyle(dim(c, 0.2), 1); g.fillEllipse(x, yy, w, 4.6 * s); g.fillStyle(lit(c, 0.5), 0.9); g.fillEllipse(x - w * 0.16, yy - s, w * 0.5, 1.6 * s); }
}
/** A dial with a needle; `k` 0 to 1. */
export function dial(g: G, x: number, y: number, r: number, k: number, rim = COPPER): void {
  g.fillStyle(INK, 1); g.fillCircle(x, y, r + 2); g.fillStyle(rim, 1); g.fillCircle(x, y, r + 0.6); g.fillStyle(0xf0ead8, 1); g.fillCircle(x, y, r - 1.4);
  for (let i = 0; i <= 4; i++) { const a = Math.PI * (0.85 + i * 0.325); g.lineStyle(1.2, i > 2 ? 0xc03a2a : 0x3a3a44, 1); g.lineBetween(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); }
  const a = Math.PI * (0.85 + k * 1.3); g.lineStyle(1.8, 0xc03a2a, 1); g.lineBetween(x, y, x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66); g.fillStyle(INK, 1); g.fillCircle(x, y, 1.7);
}

/** A fish hung by the tail, with an eye and regrets. */
export function hungFish(g: G, x: number, y: number, c: number, fin: number, s = 1): void {
  poly(g, [{ x: x - 7 * s, y: y - 2 }, { x: x + 7 * s, y: y - 2 }, { x, y: y + 9 * s }], INK);
  g.fillStyle(INK, 1); g.fillEllipse(x, y + 19 * s, 15 * s, 30 * s); g.fillStyle(c, 1); g.fillEllipse(x, y + 19 * s, 11.4 * s, 26 * s);
  poly(g, [{ x: x - 4.6 * s, y: y - 0.5 }, { x: x + 4.6 * s, y: y - 0.5 }, { x, y: y + 7 * s }], fin); poly(g, [{ x: x + 5 * s, y: y + 13 * s }, { x: x + 10 * s, y: y + 20 * s }, { x: x + 4.6 * s, y: y + 21 * s }], fin);
  g.fillStyle(lit(c, 0.55), 0.85); g.fillEllipse(x - 2 * s, y + 18 * s, 3.2 * s, 16 * s);
  g.fillStyle(0xffffff, 1); g.fillCircle(x + 1.6 * s, y + 26 * s, 3 * s); g.fillStyle(INK, 1); g.fillCircle(x + 1.9 * s, y + 26.6 * s, 1.5 * s);
}

// ── By the water ───────────────────────────────────────────────────────

/** Herring hung under meters. A dead volt herring still glows by whatever current is really there, and takes no bribes. */
export const HERRINGS = [0.9, 0.35, 0.75, 0.55];
export function herringGauge(g: G, x: number, y: number, iron: number): void {
  shadow(g, x, y + 2, 118, 14);
  for (const s of [-1, 1]) { rod(g, { x: x + s * 50, y }, { x: x + s * 50, y: y - 84 }, 5, iron); rod(g, { x: x + s * 62, y }, { x: x + s * 50, y: y - 30 }, 4, dim(iron, 0.2)); insulator(g, x + s * 50, y - 88); }
  rod(g, { x: x - 54, y: y - 78 }, { x: x + 54, y: y - 78 }, 5, lit(iron, 0.1));
  HERRINGS.forEach((k, i) => { const fx = x - 33 + i * 22; dial(g, fx, y - 68, 9, k); g.lineStyle(1.4, COPPER, 1); g.lineBetween(fx, y - 58, fx, y - 46); hungFish(g, fx, y - 47, mixC(0x22345e, 0x4a8aff, k), 0xffe14a, 0.9); });
  slab(g, x - 27, y - 11, 54, 12, 0x6a4a30); g.fillStyle(CHALK, 0.9); for (let i = 0; i < 4; i++) g.fillRect(x - 21 + i * 11, y - 7, 7, 1.8);
}
export function herringGlow(g: G, x: number, y: number, t: number): void {
  HERRINGS.forEach((k, i) => { const fx = x - 33 + i * 22, f = k * (0.75 + 0.25 * Math.sin(t * (3 + i) + i * 2)); glow(g, fx, y - 30, 17, 0x5aa8ff, 0.1 * f, 3); });
}

/** Rods stood in a cut-down cable drum, each with glass rings up its butt. */
export function rodDrum(g: G, x: number, y: number, wood: number, lines: readonly number[]): void {
  shadow(g, x, y + 2, 58, 13);
  lines.forEach((c, i) => {
    const s = i - (lines.length - 1) / 2, a = { x: x + s * 10, y: y - 16 }, b = { x: x + s * 24 + 4, y: y - 96 + Math.abs(s) * 9 };
    rod(g, a, b, 3, c); const at = (k: number): Pt => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    for (const k of [0.16, 0.24, 0.32]) { const p = at(k); g.fillStyle(INK, 1); g.fillEllipse(p.x, p.y, 11, 5.4); g.fillStyle(GLASS, 1); g.fillEllipse(p.x, p.y, 8, 3.2); }
    g.lineStyle(1.3, 0xd8f0ff, 0.7); g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x + 7, b.y + 22); g.lineTo(b.x + 2, b.y + 44); g.strokePath(); g.fillStyle(INK, 1); g.fillCircle(b.x + 2, b.y + 46, 4); g.fillStyle(i % 2 ? 0xffe14a : 0xe05a3a, 1); g.fillCircle(b.x + 2, b.y + 46, 2.6);
  });
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 2, 56, 16); g.fillRect(x - 22, y - 20, 44, 18); g.fillStyle(dim(wood, 0.25), 1); g.fillEllipse(x, y - 3, 51, 12);
  for (let k = 0; k < 4; k++) { g.fillStyle(k % 2 ? COPPER : lit(COPPER, 0.25), 1); g.fillRect(x - 19, y - 17 + k * 3.6, 38, 3); }
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 20, 56, 16); g.fillStyle(wood, 1); g.fillEllipse(x, y - 21, 51, 12); g.lineStyle(1.4, dim(wood, 0.3), 1); g.strokeEllipse(x, y - 21, 34, 7);
}

/** A tin bath with tails in it. The jar beside it takes whatever they let go. */
export function liveTub(g: G, x: number, y: number, water: number, fish: readonly number[]): void {
  shadow(g, x, y + 2, 84, 14);
  poly(g, [{ x: x - 40, y: y - 24 }, { x: x + 40, y: y - 24 }, { x: x + 31, y: y + 3 }, { x: x - 31, y: y + 3 }], INK);
  poly(g, [{ x: x - 37, y: y - 22 }, { x: x + 37, y: y - 22 }, { x: x + 29, y }, { x: x - 29, y }], TIN); poly(g, [{ x: x + 12, y: y - 22 }, { x: x + 37, y: y - 22 }, { x: x + 29, y }, { x: x + 10, y }], dim(TIN, 0.22));
  for (const k of [-24, 0, 24]) { g.fillStyle(lit(TIN, 0.4), 1); g.fillCircle(x + k, y - 15, 1.6); }
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 24, 82, 19); g.fillStyle(lit(TIN, 0.25), 1); g.fillEllipse(x, y - 25, 77, 15); g.fillStyle(water, 1); g.fillEllipse(x, y - 24, 70, 11);
  fish.forEach((c, i) => { const fx = x - 24 + i * (48 / Math.max(1, fish.length - 1)), h = 15 + (i * 7) % 8, l = (i % 2 ? 1 : -1) * 3; poly(g, [{ x: fx - 4, y: y - 23 }, { x: fx + 4, y: y - 23 }, { x: fx + l + 9, y: y - 25 - h }, { x: fx + l, y: y - 20 - h }, { x: fx + l - 9, y: y - 25 - h }], INK); poly(g, [{ x: fx - 2, y: y - 23 }, { x: fx + 2, y: y - 23 }, { x: fx + l + 6, y: y - 23 - h }, { x: fx + l, y: y - 18 - h }, { x: fx + l - 6, y: y - 23 - h }], c); });
  g.fillStyle(0xffffff, 0.4); g.fillEllipse(x - 16, y - 22, 20, 2.4);
}

/** A net over two poles, with green glass floats along the top and a darn in another colour. */
export function glassNet(g: G, x: number, y: number, w: number, pole: number, net: number, float = GLASS): void {
  shadow(g, x, y + 2, w + 16, 12);
  for (const s of [-1, 1]) rod(g, { x: x + s * w / 2, y }, { x: x + s * (w / 2 - 3), y: y - 78 }, 5, pole);
  const sag = (u: number): number => Math.sin(u * Math.PI) * 12, cols = Math.round(w / 11);
  for (let i = 0; i < cols; i++) for (let k = 0; k < 5; k++) { const u0 = i / cols, u1 = (i + 1) / cols, x0 = x - w / 2 + w * u0, x1 = x - w / 2 + w * u1, y0 = y - 71 + sag(u0) + k * 10, y1 = y - 71 + sag(u1) + k * 10; g.lineStyle(1.5, i > cols * 0.6 && i < cols * 0.82 && k > 1 && k < 4 ? 0xffa05a : net, 0.95); g.lineBetween(x0, y0, x1, y1 + 10); g.lineBetween(x1, y1, x0, y0 + 10); }
  g.lineStyle(3, INK, 1); g.beginPath(); g.moveTo(x - w / 2, y - 73); for (let i = 1; i <= 12; i++) g.lineTo(x - w / 2 + w * i / 12, y - 73 + sag(i / 12)); g.strokePath();
  for (let i = 1; i < 6; i++) { const u = i / 6, fx = x - w / 2 + w * u, fy = y - 71 + sag(u); g.fillStyle(INK, 1); g.fillCircle(fx, fy, 7); g.fillStyle(float, 0.95); g.fillCircle(fx, fy, 5.2); g.fillStyle(lit(float, 0.7), 0.9); g.fillCircle(fx - 1.6, fy - 1.8, 1.7); }
}

/** A slate on a post, with a shoal chalked on it and the count beside it. */
export function shoalSlate(g: G, x: number, y: number, wood: number): void {
  shadow(g, x, y + 2, 62, 12);
  for (const s of [-1, 1]) slab(g, x + s * 26 - 3, y - 70, 6, 72, dim(wood, 0.15)); slab(g, x - 34, y - 72, 68, 46, 0x252c34, 3);
  g.lineStyle(2, wood, 1); g.strokeRect(x - 34, y - 72, 68, 46);
  for (const [a, b, s] of [[-20, -58, 1], [-8, -50, 1], [-22, -45, 0.8], [-6, -62, 0.7]]) { g.lineStyle(1.6, CHALK, 0.95); g.strokeEllipse(x + a, y + b, 11 * s, 5.4 * s); g.lineBetween(x + a + 5 * s, y + b, x + a + 9 * s, y + b - 3 * s); g.lineBetween(x + a + 5 * s, y + b, x + a + 9 * s, y + b + 3 * s); }
  for (let k = 0; k < 4; k++) { g.lineStyle(2, CHALK, 0.95); g.lineBetween(x + 10 + k * 4, y - 64, x + 10 + k * 4, y - 52); } g.lineStyle(2, 0xffe14a, 1); g.lineBetween(x + 7, y - 54, x + 26, y - 62);
  g.lineStyle(1.8, CHALK, 0.9); g.lineBetween(x + 8, y - 43, x + 25, y - 43); g.lineBetween(x + 8, y - 37, x + 20, y - 37); slab(g, x - 30, y - 25, 60, 5, wood); g.fillStyle(CHALK, 1); g.fillRect(x + 12, y - 28, 9, 3);
}

/** Two jars on a shelf: one has a fish in it, and so does the other, and one of those is wrong. */
export function twinJars(g: G, x: number, y: number, wood: number, a: number, b: number): void {
  shadow(g, x, y + 2, 92, 13);
  for (const s of [-1, 1]) slab(g, x + s * 36 - 3, y - 26, 6, 28, dim(wood, 0.3)); slab(g, x - 45, y - 31, 90, 8, wood);
  [a, b].forEach((c, i) => {
    const jx = x + (i ? 22 : -22), jy = y - 32;
    g.fillStyle(INK, 1); g.fillRoundedRect(jx - 18, jy - 46, 36, 47, 9); g.fillStyle(mixC(c, 0x0a1020, 0.68), 1); g.fillRoundedRect(jx - 15, jy - 43, 30, 41, 7);
    g.fillStyle(c, 0.3); g.fillRoundedRect(jx - 15, jy - 32, 30, 30, 7); g.lineStyle(1.4, lit(c, 0.5), 0.9); g.lineBetween(jx - 14, jy - 32, jx + 14, jy - 32);
    const k = i ? 0.45 : 1; g.fillStyle(lit(c, 0.25), k); g.fillEllipse(jx - 1, jy - 17, 17, 11); g.fillTriangle(jx + 6, jy - 17, jx + 13, jy - 22, jx + 13, jy - 12); g.fillStyle(0xffffff, k); g.fillCircle(jx - 5, jy - 18, 2.6); g.fillStyle(INK, k); g.fillCircle(jx - 5.4, jy - 17.6, 1.3);
    if (!i) for (const [bx, by] of [[-4, -26], [2, -30], [-1, -36]]) { g.lineStyle(1.3, 0xffffff, 0.9); g.strokeCircle(jx + bx, jy + by, 1.8); }
    slab(g, jx - 13, jy - 52, 26, 8, TIN, 3); g.fillStyle(0xffffff, 0.35); g.fillRect(jx - 11, jy - 38, 3, 28);
  });
  slab(g, x - 11, y - 21, 22, 13, 0xe8dcb8); g.lineStyle(1.8, 0x3a2a4a, 1); g.lineBetween(x - 6, y - 15, x - 2, y - 15); g.lineBetween(x + 2, y - 15, x + 6, y - 15); g.lineBetween(x - 1, y - 11, x + 1, y - 18);
}
/** Rods for a water with two of everything in it: one is solid, and its double has never quite been there. */
export function twinRods(g: G, x: number, y: number, wood: number, a: number, b: number): void {
  for (const [c, dx, al] of [[b, 9, 0.35], [a, -7, 0.35]] as const) { g.lineStyle(4, c, al); g.lineBetween(x - 10 + dx, y - 12, x - 26 + dx, y - 96); g.lineBetween(x + 10 + dx, y - 12, x + 28 + dx, y - 90); }
  rodDrum(g, x, y, wood, [0xa87848, 0x8a5cf0]);
}

// ── A mine's yard ──────────────────────────────────────────────────────

/** Broken rock tipped off the end of a belt, with a little ore nobody noticed. */
export function spoilHeap(g: G, x: number, y: number, w: number, rock: number, ores: readonly string[], rng: () => number): void {
  shadow(g, x, y + 3, w * 1.1, w * 0.2);
  const h = w * 0.42;
  for (let row = 5; row >= 0; row--) {
    const k = row / 5, ww = w * 0.5 * (1 - k * 0.86);
    for (let i = 0; i < 9 - row; i++) {
      const px = x + (i / Math.max(1, 8 - row) * 2 - 1) * ww + (rng() - 0.5) * 8, py = y - k * h - rng() * 5, r = 9 + rng() * 6, a0 = rng() * 6;
      const pts = Array.from({ length: 6 }, (_, j) => { const a = a0 + j / 6 * 6.283, q = r * (0.8 + rng() * 0.35); return { x: Math.cos(a) * q, y: Math.sin(a) * q * 0.82 }; });
      poly(g, pts.map((p) => ({ x: px + p.x * 1.2, y: py + p.y * 1.2 })), INK); poly(g, pts.map((p) => ({ x: px + p.x, y: py + p.y })), mixC(rock, rng() < 0.5 ? 0x000000 : 0xffffff, rng() * 0.2)); poly(g, pts.map((p) => ({ x: px + p.x * 0.5 - r * 0.16, y: py + p.y * 0.42 - r * 0.24 })), lit(rock, 0.34), 0.7);
    }
  }
  ores.forEach((o, i) => drawMat(g, o, x + (i - (ores.length - 1) / 2) * w * 0.24, y - h * (0.2 + (i % 2) * 0.3), 8));
}

/** Props sawn to length and stacked with their ends to you. The bottom row is old pylon legs. */
export function propStack(g: G, x: number, y: number, cols: number, wood: number): void {
  const r = 8.5;
  shadow(g, x, y + 3, cols * r * 2.3, 13);
  for (const s of [-1, 1]) slab(g, x + s * (cols * r + 6) - 3, y - 48, 6, 50, dim(wood, 0.35));
  for (let row = 0; row < 3; row++) for (let i = 0; i < cols - row % 2; i++) {
    const px = x - (cols - 1 - row % 2) * r + i * r * 2, py = y - r - row * r * 1.72; g.fillStyle(INK, 1); g.fillCircle(px, py, r + 1);
    if (!row) { g.fillStyle(0x5e6672, 1); g.fillCircle(px, py, r - 1); g.fillStyle(0x14161c, 1); g.fillCircle(px, py, r - 3.6); g.lineStyle(1.4, 0x9aa4b2, 1); g.beginPath(); g.arc(px, py, r - 2, Math.PI, Math.PI * 1.6); g.strokePath(); continue; }
    g.fillStyle(dim(wood, 0.3), 1); g.fillCircle(px, py, r - 0.6); g.fillStyle(lit(wood, 0.28), 1); g.fillCircle(px, py, r - 2.2); g.lineStyle(1.2, dim(wood, 0.1), 1); g.strokeCircle(px + 0.6, py, r * 0.46); g.fillStyle(dim(wood, 0.2), 1); g.fillCircle(px + 0.6, py, 1.2);
  }
}

/** A tub on rails, heaped with one thing. */
export function oreTub(g: G, x: number, y: number, body: number, ore: string, rng: () => number): void {
  shadow(g, x, y + 3, 66, 13);
  for (let i = 0; i < 8; i++) drawMat(g, ore, x - 21 + (i % 5) * 10.5 + rng() * 3, y - 36 - (i > 4 ? 9 : 0) - rng() * 3, 8.5);
  poly(g, [{ x: x - 33, y: y - 34 }, { x: x + 33, y: y - 34 }, { x: x + 25, y: y - 7 }, { x: x - 25, y: y - 7 }], INK); poly(g, [{ x: x - 29, y: y - 31 }, { x: x + 29, y: y - 31 }, { x: x + 22, y: y - 10 }, { x: x - 22, y: y - 10 }], body); g.fillStyle(lit(body, 0.3), 0.9); g.fillRect(x - 30, y - 31, 60, 4);
  for (const k of [-16, 0, 16]) { g.fillStyle(dim(body, 0.35), 1); g.fillRect(x + k - 1.5, y - 27, 3, 17); g.fillStyle(lit(body, 0.45), 1); g.fillCircle(x + k, y - 24, 1.6); }
  for (const k of [-15, 15]) { g.fillStyle(INK, 1); g.fillCircle(x + k, y - 4, 8); g.fillStyle(0x6a707a, 1); g.fillCircle(x + k, y - 4, 5.6); g.fillStyle(INK, 1); g.fillCircle(x + k, y - 4, 2); }
}
export function rails(g: G, pts: Pt[]): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    for (let d = 0; d < len; d += 15) { const x = a.x + ux * d, y = a.y + uy * d; g.lineStyle(7, INK, 0.7); g.lineBetween(x - uy * 17, y + ux * 17, x + uy * 17, y - ux * 17); g.lineStyle(4.6, 0x54422e, 1); g.lineBetween(x - uy * 16, y + ux * 16, x + uy * 16, y - ux * 16); }
    for (const s of [-1, 1]) { g.lineStyle(5, INK, 1); g.lineBetween(a.x - uy * 10 * s, a.y + ux * 10 * s, b.x - uy * 10 * s, b.y + ux * 10 * s); g.lineStyle(2.6, 0xa0a8b4, 1); g.lineBetween(a.x - uy * 10 * s, a.y + ux * 10 * s, b.x - uy * 10 * s, b.y + ux * 10 * s); }
  }
}

/** The belt out of a mine, on trestles, up to a crusher. `beltRun` moves what is on it. */
export interface Belt { a: Pt; b: Pt; lane: number }
export function belt(g: G, l: Belt): void {
  const { a, b } = l, len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.round(len / 46));
  poly(g, [{ x: a.x, y: l.lane + 6 }, { x: b.x, y: l.lane + 6 }, { x: b.x, y: l.lane - 4 }, { x: a.x, y: l.lane - 4 }], 0x000000, 0.28);
  for (let i = 0; i <= n; i++) { const k = i / n, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k; rod(g, { x, y }, { x: x - 5, y: l.lane }, 3.4, 0x4a5260); rod(g, { x, y }, { x: x + 5, y: l.lane }, 3.4, 0x5e6672); }
  g.lineStyle(17, INK, 1); g.lineBetween(a.x, a.y, b.x, b.y); g.lineStyle(13, 0x3a414c, 1); g.lineBetween(a.x, a.y, b.x, b.y); g.lineStyle(8, 0x1a1c22, 1); g.lineBetween(a.x, a.y - 1, b.x, b.y - 1);
  for (const p of [a, b]) { g.fillStyle(INK, 1); g.fillCircle(p.x, p.y, 10.5); g.fillStyle(COPPER, 1); g.fillCircle(p.x, p.y, 7.6); g.fillStyle(INK, 1); g.fillCircle(p.x, p.y, 2.6); }
}
export function beltRun(g: G, l: Belt, t: number, ores: readonly string[]): void {
  const { a, b } = l, len = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
  for (let d = (t * 30) % 15; d < len; d += 15) { g.lineStyle(1.6, 0x4a5260, 0.9); g.lineBetween(a.x + ux * d + uy * 4, a.y + uy * d - ux * 4, a.x + ux * d - uy * 4, a.y + uy * d + ux * 4); }
  const gone = Math.floor(t * 30 / 38), n = ores.length;
  for (let i = 0, d = (t * 30) % 38; d < len - 6; d += 38, i++) drawMat(g, ores[((i - gone) % n + n) % n], a.x + ux * d, a.y + uy * d - 9, 7.5);
  for (const [p, s] of [[a, 1], [b, 1]] as const) { const q = t * 3 * s; g.lineStyle(2, INK, 1); g.lineBetween(p.x - Math.cos(q) * 6, p.y - Math.sin(q) * 6, p.x + Math.cos(q) * 6, p.y + Math.sin(q) * 6); }
}

/** The crusher at the end of the belt: one lump in at the top, two out of the chute. Management has never looked into it. */
export function crusher(g: G, x: number, y: number, body: number): void {
  shadow(g, x, y + 3, 96, 16);
  for (const s of [-1, 1]) rod(g, { x: x + s * 30, y: y - 20 }, { x: x + s * 36, y }, 7, dim(body, 0.25));
  poly(g, [{ x: x - 42, y: y - 92 }, { x: x + 42, y: y - 92 }, { x: x + 28, y: y - 64 }, { x: x - 28, y: y - 64 }], INK); poly(g, [{ x: x - 38, y: y - 89 }, { x: x + 38, y: y - 89 }, { x: x + 26, y: y - 66 }, { x: x - 26, y: y - 66 }], lit(body, 0.1)); g.fillStyle(INK, 1); g.fillEllipse(x, y - 90, 74, 12);
  slab(g, x - 34, y - 64, 68, 46, body, 4); for (const s of [-1, 1]) for (const k of [0, 1]) { g.fillStyle(lit(body, 0.45), 1); g.fillCircle(x + s * 28, y - 57 + k * 32, 2.2); }
  for (const s of [-1, 1]) { g.fillStyle(INK, 1); g.fillCircle(x + s * 13, y - 41, 13); g.fillStyle(0x8a929e, 1); g.fillCircle(x + s * 13, y - 41, 9); }
  poly(g, [{ x: x + 12, y: y - 22 }, { x: x + 32, y: y - 22 }, { x: x + 50, y: y - 4 }, { x: x + 30, y: y - 4 }], INK); poly(g, [{ x: x + 15, y: y - 20 }, { x: x + 30, y: y - 20 }, { x: x + 45, y: y - 6 }, { x: x + 32, y: y - 6 }], COPPER);
  slab(g, x - 30, y - 15, 32, 13, 0xe8dcb8); g.lineStyle(2, 0x3a2a20, 1); g.lineBetween(x - 25, y - 11, x - 25, y - 6); g.lineBetween(x - 20, y - 8.5, x - 14, y - 8.5); g.lineBetween(x - 16, y - 10.5, x - 14, y - 8.5); g.lineBetween(x - 16, y - 6.5, x - 14, y - 8.5); g.lineBetween(x - 9, y - 11, x - 9, y - 6); g.lineBetween(x - 5, y - 11, x - 5, y - 6);
  insulator(g, x - 30, y - 96); insulator(g, x + 30, y - 96);
}
export function crusherTurn(g: G, x: number, y: number, t: number, ores: readonly string[]): void {
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = t * 2.4 * s + i * 1.047; g.lineStyle(3, 0x3a414c, 1); g.lineBetween(x + s * 13 + Math.cos(a) * 4, y - 41 + Math.sin(a) * 4, x + s * 13 + Math.cos(a) * 10.5, y - 41 + Math.sin(a) * 10.5); }
  const k = (t * 0.8) % 1, o = ores[Math.floor(t * 0.8) % ores.length]; if (k > 0.45) for (const d of [0, 14]) drawMat(g, o, x + 42 + d * 0.8 + k * 8, y - 12 + Math.max(0, k - 0.55) * 26 - d * 0.3, 7);
}

// ── A quay ─────────────────────────────────────────────────────────────

/** Packing cases with a compass rose burnt into them, one left open on its straw. */
export function roseCrates(g: G, x: number, y: number, wood: number, ink: number): void {
  const box = (bx: number, by: number, s: number): void => {
    slab(g, bx - s / 2, by - s, s, s, wood, 2); g.lineStyle(2, dim(wood, 0.3), 1); g.lineBetween(bx - s / 2, by - s * 0.72, bx + s / 2, by - s * 0.72); g.lineBetween(bx - s / 2, by - s * 0.2, bx + s / 2, by - s * 0.2);
    const q = s * 0.2, cy = by - s * 0.46; poly(g, [{ x: bx, y: cy - q }, { x: bx + q * 0.3, y: cy }, { x: bx, y: cy + q }, { x: bx - q * 0.3, y: cy }], ink); poly(g, [{ x: bx - q, y: cy }, { x: bx, y: cy - q * 0.3 }, { x: bx + q, y: cy }, { x: bx, y: cy + q * 0.3 }], ink, 0.75);
  };
  shadow(g, x, y + 3, 118, 16); box(x - 26, y, 44); box(x + 25, y, 40); box(x - 10, y - 46, 36);
  for (let i = 0; i < 9; i++) { g.lineStyle(2, i % 2 ? 0xe8d08a : 0xc8a85a, 1); g.lineBetween(x + 10 + i * 3.6, y - 40, x + 7 + i * 4.4, y - 49 - (i * 5) % 7); }
}
/** A chart spread on a table with a lodestone to hold it down. The lodestone has opinions about which way up it goes. */
export function chartTable(g: G, x: number, y: number, wood: number, stone: number): void {
  shadow(g, x, y + 2, 92, 13);
  for (const s of [-1, 1]) slab(g, x + s * 36 - 3, y - 30, 6, 32, dim(wood, 0.3));
  poly(g, [{ x: x - 48, y: y - 28 }, { x: x + 48, y: y - 28 }, { x: x + 40, y: y - 52 }, { x: x - 40, y: y - 52 }], INK); poly(g, [{ x: x - 44, y: y - 31 }, { x: x + 44, y: y - 31 }, { x: x + 37, y: y - 50 }, { x: x - 37, y: y - 50 }], wood); slab(g, x - 46, y - 30, 92, 5, dim(wood, 0.12));
  poly(g, [{ x: x - 30, y: y - 33 }, { x: x + 28, y: y - 34 }, { x: x + 23, y: y - 48 }, { x: x - 26, y: y - 48 }], 0xe8d8a8); g.fillStyle(0x6aa0b0, 0.8); g.fillEllipse(x - 8, y - 41, 20, 7); g.fillStyle(0x6a8a4a, 1); g.fillEllipse(x - 10, y - 41, 7, 3);
  for (let i = 0; i < 5; i++) { g.fillStyle(0x8a2a20, 1); g.fillCircle(x + 2 + i * 4, y - 43 + Math.sin(i) * 3, 1.1); } g.lineStyle(2, 0xc03a2a, 1); g.lineBetween(x + 19, y - 46, x + 23, y - 42); g.lineBetween(x + 23, y - 46, x + 19, y - 42);
  g.fillStyle(INK, 1); g.fillCircle(x - 27, y - 38, 8); g.fillStyle(stone, 1); g.fillCircle(x - 27, y - 38, 6); for (let i = 0; i < 9; i++) { const a = i * 0.7; g.lineStyle(1.4, 0x9aa4b2, 1); g.lineBetween(x - 27 + Math.cos(a) * 6, y - 38 + Math.sin(a) * 6, x - 27 + Math.cos(a) * 10.5, y - 38 + Math.sin(a) * 10.5); }
  rod(g, { x: x + 34, y: y - 34 }, { x: x + 40, y: y - 62 }, 2.4, 0xb08850); g.fillStyle(0xffe0a0, 1); g.fillCircle(x + 41, y - 66, 4.6); g.lineStyle(2, INK, 1); g.strokeCircle(x + 41, y - 66, 6);
}
/** A mooring post with turns of rope on it. */
export function bollard(g: G, x: number, y: number, c: number): void {
  shadow(g, x, y + 2, 32, 9); slab(g, x - 9, y - 26, 18, 27, c, 4); g.fillStyle(INK, 1); g.fillEllipse(x, y - 27, 26, 11); g.fillStyle(lit(c, 0.15), 1); g.fillEllipse(x, y - 28, 22, 7.6);
  for (let i = 0; i < 3; i++) { g.lineStyle(4.6, INK, 1); g.lineBetween(x - 10, y - 9 - i * 4, x + 10, y - 7 - i * 4); g.lineStyle(3, i % 2 ? 0xc8a468 : 0xe0c088, 1); g.lineBetween(x - 10, y - 9 - i * 4, x + 10, y - 7 - i * 4); }
}
