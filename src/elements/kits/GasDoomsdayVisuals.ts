import Phaser from 'phaser';
import { GAS, GasColorFn, rnd } from './GasVisuals';

/** Doomsday's art: the leaking fissure, the blast, and the broken floor. */

type Pt = { x: number; y: number };
type G = Phaser.GameObjects.Graphics;

const VOID = 0x07090a;
const ROCK = 0x2b2f3d;
const ROCK_DARK = 0x191c27;
/** How deep the slabs' cut sides look. */
const SIDE = 9;

/** The fissure's spine: `n` points, pinched at both ends. The same line is what a match has to land on. */
export function fissureSpine(x: number, y: number, ang: number, len: number, seed: number): Pt[] {
  const n = 8, nx = -Math.sin(ang), ny = Math.cos(ang);
  return Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n - 0.5, off = i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * (3 + 7 * rnd(seed, i));
    return { x: x + Math.cos(ang) * len * k + nx * off, y: y + Math.sin(ang) * len * k + ny * off };
  });
}

export function drawFissure(g: G, col: GasColorFn, spine: Pt[], open: number, fade: number, t: number, seed: number): void {
  const n = spine.length - 1;
  const ribbon = (w: number, dy = 0): Pt[] => {
    const up: Pt[] = [], down: Pt[] = [];
    spine.forEach((p, i) => {
      const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const half = w * open * Math.sin((i / n) * Math.PI) * (0.75 + 0.5 * rnd(seed, i + 20));
      const nx = (-(b.y - a.y) / l) * half, ny = ((b.x - a.x) / l) * half;
      up.push({ x: p.x + nx, y: p.y + ny + dy });
      down.push({ x: p.x - nx, y: p.y - ny + dy });
    });
    return [...up, ...down.reverse()];
  };
  g.fillStyle(col(GAS.gas), 0.14 * fade).fillPoints(ribbon(26 + 4 * Math.sin(t * 3)), true);
  g.fillStyle(ROCK, fade).fillPoints(ribbon(14, -1), true);
  g.fillStyle(ROCK_DARK, fade).fillPoints(ribbon(12, 1), true);
  g.fillStyle(col(GAS.gasShade), fade).fillPoints(ribbon(9, 2), true);
  g.fillStyle(col(GAS.gas), (0.55 + 0.25 * Math.sin(t * 5)) * fade).fillPoints(ribbon(4.5, 3), true);
  // Hairline splits running off it.
  g.lineStyle(1.5, ROCK_DARK, 0.9 * fade);
  for (let i = 1; i < n; i++) {
    const p = spine[i], a = rnd(seed, i + 40) * Math.PI * 2, l = (10 + 12 * rnd(seed, i + 50)) * open;
    g.lineBetween(p.x, p.y, p.x + Math.cos(a) * l, p.y + Math.sin(a) * l);
  }
  // Gas boiling up out of it.
  for (let i = 0; i < 9; i++) {
    const k = (t * (0.5 + 0.3 * rnd(seed, i + 60)) + rnd(seed, i + 70)) % 1, p = spine[1 + (i % (n - 1))];
    g.fillStyle(col(i % 3 ? GAS.gas : GAS.gasLit), 0.38 * (1 - k) * open * fade);
    g.fillCircle(p.x + Math.sin(t * 2 + i) * 6 * k, p.y - k * 34, 3 + 8 * k);
  }
}

/** The big one: a white flash, fire rolling out, a shock ring and a rising head of smoke. `k` 0…1. */
export function drawDoomsday(g: G, col: GasColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  const e = 1 - Math.pow(1 - k, 3), heat = Math.max(0, 1 - k * 1.5), TAU = Math.PI * 2;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + rnd(seed, i), d = r * e * (0.55 + 0.45 * rnd(seed, i + 3));
    g.fillStyle(col(i % 3 ? GAS.smoke : GAS.gasShade), 0.42 * (1 - k)).fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d - 34 * k, r * (0.16 + 0.16 * k));
  }
  g.fillStyle(col(GAS.fireRed), 0.5 * heat).fillCircle(x, y, r * e);
  for (let i = 0; i < 14; i++) {
    const a = rnd(seed, i + 20) * TAU, d = r * e * 0.75 * rnd(seed, i + 30);
    g.fillStyle(col(i % 2 ? GAS.fire : GAS.fireLit), 0.6 * heat).fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, r * e * (0.16 + 0.16 * rnd(seed, i + 40)));
  }
  g.fillStyle(col(GAS.fireCore), 0.9 * heat).fillCircle(x, y, r * 0.38 * e);
  g.lineStyle(7 * (1 - k) + 1, col(GAS.fireCore), 0.85 * (1 - k)).strokeCircle(x, y, r * (0.3 + 0.95 * e));
  // Burning rock thrown clear.
  for (let i = 0; i < 18; i++) {
    const a = rnd(seed, i + 60) * TAU, d = r * (0.3 + 1.1 * rnd(seed, i + 70)) * e, up = Math.sin(k * Math.PI) * (30 + 50 * rnd(seed, i + 80));
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d - up, s = 3 + 4 * rnd(seed, i + 90);
    g.fillStyle(ROCK_DARK, 1 - k).fillRect(px - s / 2, py - s / 2, s, s);
    g.fillStyle(col(GAS.fireLit), 0.8 * heat).fillCircle(px, py, s * 0.35);
  }
}

/**
 * Everything that is no longer floor. Only the gaps are painted, so the arena's own floor shows on the slabs. `k` 0…1 is the
 * slide: the slabs start wide of the walls and close in.
 */
export function drawVoid(g: G, col: GasColorFn, area: Phaser.Geom.Rectangle, c: Pt, slabs: Pt[][], k: number, t: number): void {
  g.clear();
  const s = 1 + 0.9 * (1 - Phaser.Math.Easing.Cubic.Out(k));
  const now = slabs.map((p) => p.map((q) => ({
    x: Phaser.Math.Clamp(c.x + (q.x - c.x) * s, area.x + 0.5, area.right - 0.5),
    y: Phaser.Math.Clamp(c.y + (q.y - c.y) * s, area.y + 0.5, area.bottom - 0.5),
  })));
  const flat = [area.x, area.y, area.right, area.y, area.right, area.bottom, area.x, area.bottom], holes: number[] = [];
  for (const p of now) { holes.push(flat.length / 2); for (const q of p) flat.push(q.x, q.y); }
  const tri = Phaser.Geom.Polygon.Earcut(flat, holes) as number[];
  g.fillStyle(VOID, 1);
  for (let i = 0; i < tri.length; i += 3) {
    const [a, b, d] = [tri[i] * 2, tri[i + 1] * 2, tri[i + 2] * 2];
    g.fillTriangle(flat[a], flat[a + 1], flat[b], flat[b + 1], flat[d], flat[d + 1]);
  }
  for (const p of now) {
    // The cut side of the slab, wherever its edge faces down the screen.
    let cx = 0, cy = 0;
    for (const q of p) { cx += q.x / p.length; cy += q.y / p.length; }
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      let nx = b.y - a.y, ny = a.x - b.x;
      if (nx * ((a.x + b.x) / 2 - cx) + ny * ((a.y + b.y) / 2 - cy) < 0) { nx = -nx; ny = -ny; }
      if (ny <= 0) return;
      g.fillStyle(i % 2 ? ROCK : ROCK_DARK, 1).fillPoints([a, b, { x: b.x, y: b.y + SIDE }, { x: a.x, y: a.y + SIDE }], true);
    });
    g.lineStyle(2, col(GAS.gasDeep), 0.55 + 0.15 * Math.sin(t * 2)).strokePoints(p, true, true);
  }
}
