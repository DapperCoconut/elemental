import Phaser from 'phaser';
import { SNOW, SnowColorFn, flake, rnd } from './SnowVisuals';

/**
 * Art for Snow's upgrades and mastery: ice balls, fort walls, the snow dune in front of the blower, falling
 * piles, the sprayer's jets, Final Winter's icicles, the black blizzard, the snowman a victim turns into, and
 * the cocoa. Painters only, called every frame by `SnowKit`.
 */

type G = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;

/** The mastered snowman's own palette: black ice. */
export const BLACK_ICE = {
  body: 0x10141f, facet: 0x27324a, sheen: 0x5f7fae, edge: 0x93b8e6, eye: 0x9fecff, cloth: 0x07080c, clothLit: 0x1d2230, flake: 0x05070c,
  cocoa: 0x5a3018, cocoaLit: 0x9a5c30, cream: 0xf6e2c4, mug: 0xb9303a, mugDark: 0x701820,
};

function poly(g: G, pts: number[][]): void {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillPath();
}

/** An icicle lying along `ang`, its point at the far end. */
export function icicle(g: G, col: SnowColorFn, x: number, y: number, ang: number, len: number, w: number, a = 1): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (f: number, o: number): number[] => [x + c * f - s * o, y + s * f + c * o];
  g.fillStyle(col(SNOW.fang), a);
  poly(g, [at(0, -w), at(len, 0), at(0, w), at(-w * 0.7, 0)]);
  g.fillStyle(col(SNOW.ice), a);
  poly(g, [at(0, -w), at(len, 0), at(0, w * 0.15)]);
  g.lineStyle(1, col(SNOW.white), 0.9 * a);
  const [ax, ay] = at(1, -w * 0.45), [bx, by] = at(len * 0.72, -w * 0.08);
  g.lineBetween(ax, ay, bx, by);
}

/** An ice ball: clear, faceted, and dimmer the further it has come (`k` 0 to 1). */
export function drawIceball(g: G, col: SnowColorFn, x: number, y: number, r: number, rot: number, k: number): void {
  const pts = Array.from({ length: 7 }, (_, i) => {
    const a = rot + (i / 7) * TAU, d = r * (i % 2 ? 1.1 : 0.92);
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  });
  g.fillStyle(col(SNOW.ice), 0.28 * (1 - k));
  g.fillCircle(x, y, r * 1.9);
  g.fillStyle(col(SNOW.frost), 1);
  poly(g, pts);
  g.fillStyle(col(SNOW.ice), 1);
  poly(g, [pts[0], pts[1], pts[2], [x, y]]);
  g.fillStyle(col(SNOW.white), 0.95);
  poly(g, [pts[3], pts[4], [x, y]]);
  g.lineStyle(1, col(SNOW.white), 0.8);
  for (const p of pts) g.lineBetween(x, y, p[0], p[1]);
}

/** A fort wall: two courses of packed snow bricks under a crenellated top, cracking as `hp` (1 to 0) goes. */
export function drawWall(g: G, col: SnowColorFn, x: number, y: number, ang: number, len: number, thick: number, rise: number, hp: number, hurt: number, seed: number): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const lift = 15 * rise;
  const at = (u: number, v: number, up = 0): number[] => [x + c * u - s * v, y + s * u + c * v - up];
  const slab = (u0: number, u1: number, v0: number, v1: number, up: number): number[][] => [at(u0, v0, up), at(u1, v0, up), at(u1, v1, up), at(u0, v1, up)];
  const h = len / 2, t = thick / 2;
  g.fillStyle(col(SNOW.deep), 0.35);
  poly(g, slab(-h - 4, h + 4, -t - 2, t + 5, -4));
  const n = Math.max(3, Math.round(len / 24)), w = len / n;
  // The body, bottom course to top: each brick is a raised block with a shaded foot.
  for (let row = 0; row < 3; row++) {
    const up = (lift * row) / 3, off = row % 2 ? w / 2 : 0;
    g.fillStyle(col(row ? SNOW.shade : SNOW.deep), 1);
    poly(g, slab(-h, h, -t, t, up));
    for (let i = 0; i < n + (off ? 1 : 0); i++) {
      const u0 = Math.max(-h, -h + i * w - off) + 1.2, u1 = Math.min(h, -h + (i + 1) * w - off) - 1.2;
      if (u1 - u0 < 3) continue;
      g.fillStyle(col(rnd(seed, row * 9 + i) > 0.4 ? SNOW.snow : 0xd6e4f4), 1);
      poly(g, slab(u0, u1, -t + 1.5, t - 1.5, up + 2));
    }
  }
  // Merlons.
  for (let i = 0; i < n; i++) {
    if (i % 2) continue;
    const u0 = -h + i * w + 2, u1 = u0 + w - 4;
    g.fillStyle(col(SNOW.shade), 1);
    poly(g, slab(u0, u1, -t, t, lift + 3));
    g.fillStyle(col(SNOW.white), 1);
    poly(g, slab(u0 + 1, u1 - 1, -t + 1, t - 1, lift + 9));
  }
  g.lineStyle(1.6, col(SNOW.deep), 0.9);
  const cracks = Math.round((1 - hp) * 7);
  for (let i = 0; i < cracks; i++) {
    const u = (rnd(seed, i + 40) - 0.5) * len * 0.9;
    const [ax, ay] = at(u, -t, lift + 3), [mx, my] = at(u + 5 - rnd(seed, i + 50) * 10, 0, lift * 0.6), [bx, by] = at(u + 8 - rnd(seed, i + 60) * 16, t, 2);
    g.lineBetween(ax, ay, mx, my);
    g.lineBetween(mx, my, bx, by);
  }
  if (hurt > 0) { g.fillStyle(col(SNOW.white), 0.6 * hurt); poly(g, slab(-h, h, -t, t, lift + 4)); }
}

/** Snow shoved ahead of the blower: a rolling, churning wedge from its mouth. */
export function drawDune(g: G, col: SnowColorFn, x: number, y: number, ang: number, len: number, half: number, t: number, a: number): void {
  g.fillStyle(col(SNOW.ice), 0.18 * a);
  g.slice(x, y, len, ang - half, ang + half, false);
  g.fillPath();
  // Ridges rolling outward, tallest at the lip.
  for (let row = 0; row < 5; row++) {
    const k = ((t * 1.1 + row / 5) % 1), d = len * (0.18 + 0.82 * k), fade = Math.min(1, k * 4) * (1 - k * 0.45) * a;
    const n = 4 + Math.round(k * 6);
    for (let i = 0; i <= n; i++) {
      const b = ang + ((i / n) * 2 - 1) * half * 0.94, r = 5 + 7 * k + 2 * Math.sin(i * 2.3 + row);
      const px = x + Math.cos(b) * d, py = y + Math.sin(b) * d;
      g.fillStyle(col(SNOW.shade), fade); g.fillCircle(px + 1, py + 3, r);
      g.fillStyle(col(SNOW.snow), fade); g.fillCircle(px, py, r * 0.9);
      g.fillStyle(col(SNOW.white), fade); g.fillCircle(px - r * 0.25, py - r * 0.3, r * 0.45);
    }
  }
}

/** A pile on its way down: its shadow closes in as it falls. `k` 0 to 1. */
export function drawDrop(gg: G, ag: G, col: SnowColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  gg.fillStyle(col(SNOW.night), 0.12 + 0.25 * k);
  gg.fillEllipse(x, y, r * 2.2 * (0.4 + 0.6 * k), r * (0.4 + 0.6 * k));
  gg.lineStyle(1.5, col(SNOW.white), 0.5);
  gg.strokeEllipse(x, y, r * 2.4, r * 1.1);
  const py = y - 230 * (1 - k * k);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + seed;
    ag.fillStyle(col(i % 2 ? SNOW.shade : SNOW.snow), 1);
    ag.fillCircle(x + Math.cos(a) * r * 0.5, py + Math.sin(a) * r * 0.35, r * (0.45 + rnd(seed, i) * 0.2));
  }
  ag.fillStyle(col(SNOW.white), 1);
  ag.fillCircle(x - r * 0.2, py - r * 0.25, r * 0.55);
  for (let i = 0; i < 4; i++) { ag.fillStyle(col(SNOW.white), 0.5 - i * 0.1); ag.fillCircle(x + (rnd(seed, i + 8) - 0.5) * r, py - r - i * 11, 4 - i * 0.7); }
}

/** One of the sprayer's jets, swinging round the machine. */
export function drawJet(g: G, col: SnowColorFn, x: number, y: number, ang: number, len: number, half: number, t: number, seed: number): void {
  g.fillStyle(col(SNOW.white), 0.13);
  g.slice(x, y, len, ang - half, ang + half, false);
  g.fillPath();
  // The nozzle on the housing.
  g.lineStyle(6, col(SNOW.machineDark), 1);
  g.lineBetween(x + Math.cos(ang) * 14, y + Math.sin(ang) * 14, x + Math.cos(ang) * 24, y + Math.sin(ang) * 24);
  g.lineStyle(3, col(SNOW.machineRim), 1);
  g.lineBetween(x + Math.cos(ang) * 15, y + Math.sin(ang) * 15, x + Math.cos(ang) * 24, y + Math.sin(ang) * 24);
  for (let i = 0; i < 14; i++) {
    const k = (t * 2.4 + rnd(seed, i)) % 1, b = ang + (rnd(seed, i + 20) * 2 - 1) * half * (0.35 + 0.65 * k) - k * 0.16, d = 22 + (len - 22) * k;
    g.fillStyle(col(i % 3 ? SNOW.white : SNOW.ice), 0.95 * (1 - k * 0.7));
    g.fillCircle(x + Math.cos(b) * d, y + Math.sin(b) * d, 1.6 + k * 3.6);
  }
}

/** Final Winter growing on its owner: a ring of icicles pushing out, longer as `k` goes 0 to 1. */
export function drawRime(g: G, col: SnowColorFn, x: number, y: number, k: number, n: number, t: number): void {
  g.lineStyle(2 + 2 * k, col(SNOW.ice), 0.35 + 0.4 * k);
  g.strokeCircle(x, y, 21 + k * 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + t * 0.25, shake = k > 0.95 ? Math.sin(t * 50 + i * 2) * 1.2 : 0;
    icicle(g, col, x + Math.cos(a) * (19 + shake), y + Math.sin(a) * (19 + shake), a, 7 + 21 * k * (i % 2 ? 0.78 : 1), 2.4 + 2.6 * k);
  }
  if (k > 0.5) for (let i = 0; i < 4; i++) { const p = (t * 0.8 + i / 4) % 1, a = i * 1.7 + t; g.fillStyle(col(SNOW.white), 0.5 * (1 - p)); g.fillCircle(x + Math.cos(a) * (30 + p * 16), y + Math.sin(a) * (30 + p * 16), 2); }
}

/** The body a victim is packed into: a plump, miserable snowman, with the space bar to hammer under it. */
export function drawSnowmanTrap(g: G, col: SnowColorFn, x: number, y: number, r: number, t: number, left: number, shake: number, mine: boolean, pressed: boolean): void {
  const sx = x + Math.sin(t * 70) * 3 * shake, R = r + 6;
  g.fillStyle(col(SNOW.deep), 0.4); g.fillEllipse(sx, y + R + 7, R * 2.3, 11);
  const ball = (cy: number, q: number): void => {
    g.fillStyle(col(SNOW.shade), 1); g.fillCircle(sx, cy, q);
    g.fillStyle(col(SNOW.snow), 1); g.fillCircle(sx - q * 0.08, cy - q * 0.1, q * 0.9);
    g.fillStyle(col(SNOW.white), 1); g.fillCircle(sx - q * 0.32, cy - q * 0.36, q * 0.42);
  };
  ball(y + 6, R);
  const hy = y - R * 0.85, hr = R * 0.68;
  ball(hy, hr);
  // Stick arms thrown up, a flowerpot of a hat, and a face that would rather not be here.
  g.lineStyle(2.6, 0x5a3a20, 1);
  for (const s of [-1, 1]) {
    const hx = sx + s * (R + 13), yy = y - 9 + Math.sin(t * 9 + s) * 2 * (1 + shake);
    g.lineBetween(sx + s * R * 0.82, y + 2, hx, yy);
    g.lineBetween(hx - s * 4, yy + 2, hx - s * 1, yy - 7);
    g.lineBetween(hx - s * 4, yy + 2, hx + s * 6, yy + 1);
  }
  g.fillStyle(col(SNOW.coal), 1);
  g.fillCircle(sx - hr * 0.35, hy - 2, 2.4); g.fillCircle(sx + hr * 0.35, hy - 2, 2.4);
  for (let i = -2; i <= 2; i++) g.fillCircle(sx + i * 3, hy + 7 + Math.abs(i) * 1.1, 1.1);
  for (let i = 0; i < 2; i++) g.fillCircle(sx, y + 1 + i * 9, 2);
  g.fillStyle(col(SNOW.carrot), 1); g.fillTriangle(sx, hy, sx, hy + 4, sx + 11, hy + 3.4);
  g.fillStyle(col(SNOW.coal), 1); g.fillRect(sx - hr * 0.95, hy - hr * 0.8, hr * 1.9, 3.5); g.fillRect(sx - hr * 0.58, hy - hr * 0.8 - 11, hr * 1.16, 11);
  g.fillStyle(col(SNOW.fang), 1); g.fillRect(sx - hr * 0.58, hy - hr * 0.8 - 3.5, hr * 1.16, 3.5);
  g.lineStyle(1.6, col(SNOW.deep), 0.95);
  for (let i = 0; i < Math.round((1 - left) * 8); i++) {
    const a = i * 2.4 + 0.5, x0 = sx + Math.cos(a) * R * 0.95, y0 = y + 6 + Math.sin(a) * R * 0.95, x1 = sx + Math.cos(a + 0.3) * R * 0.55, y1 = y + 6 + Math.sin(a + 0.3) * R * 0.55;
    g.lineBetween(x0, y0, x1, y1); g.lineBetween(x1, y1, sx + Math.cos(a - 0.2) * R * 0.3, y + 6 + Math.sin(a - 0.2) * R * 0.3);
  }
  if (!mine) return;
  // The key to hammer, and how far through the snow they are.
  const ky = y + R + 24, d = pressed ? 3 : 0;
  g.fillStyle(0x0b1324, 0.9); g.fillRoundedRect(x - 36, ky - 7, 72, 22, 5);
  g.fillStyle(0x9fb4d0, 1); g.fillRoundedRect(x - 32, ky - 4, 64, 15, 4);
  g.fillStyle(0xf7fbff, 1); g.fillRoundedRect(x - 32, ky - 5 + d, 64, 12, 4);
  g.lineStyle(2, 0x1a2c5a, 1);
  g.lineBetween(x - 12, ky - 1 + d, x - 12, ky + 3 + d); g.lineBetween(x - 12, ky + 3 + d, x + 12, ky + 3 + d); g.lineBetween(x + 12, ky + 3 + d, x + 12, ky - 1 + d);
  g.fillStyle(0x0b1324, 0.9); g.fillRect(x - 32, ky + 18, 64, 5);
  g.fillStyle(col(SNOW.ice), 1); g.fillRect(x - 31, ky + 19, 62 * (1 - left), 3);
}

/** Cocoa flung out of the mug: a hot brown sheet breaking into drops, with steam and marshmallows. `k` 0 to 1. */
export function drawCocoa(g: G, col: SnowColorFn, x: number, y: number, ang: number, len: number, half: number, k: number, seed: number): void {
  const reach = len * Phaser.Math.Easing.Cubic.Out(Math.min(1, k * 2)), a = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5;
  const back = len * Phaser.Math.Easing.Quadratic.In(Math.max(0, (k - 0.25) / 0.75)) * 0.8;
  const edge = (d: number, wob: number): number[][] => Array.from({ length: 13 }, (_, i) => {
    const b = ang + ((i / 12) * 2 - 1) * half, q = d + Math.sin(i * 1.9 + seed + k * 9) * wob;
    return [x + Math.cos(b) * q, y + Math.sin(b) * q];
  });
  g.fillStyle(col(BLACK_ICE.cocoa), 0.85 * a);
  poly(g, [...edge(reach, 9), ...edge(Math.min(back, reach - 4), 4).reverse()]);
  g.fillStyle(col(BLACK_ICE.cocoaLit), 0.8 * a);
  poly(g, [...edge(reach - 5, 8), ...edge(Math.max(back, reach - 24), 6).reverse()]);
  for (let i = 0; i < 26; i++) {
    const b = ang + (rnd(seed, i) * 2 - 1) * half * 1.1, d = reach * (0.45 + rnd(seed, i + 30) * 0.66), px = x + Math.cos(b) * d, py = y + Math.sin(b) * d;
    if (i % 6 === 0) { g.fillStyle(col(BLACK_ICE.cream), a); g.fillRoundedRect(px - 4, py - 4, 8, 8, 2.5); continue; }
    g.fillStyle(col(i % 2 ? BLACK_ICE.cocoaLit : BLACK_ICE.cocoa), a); g.fillCircle(px, py, 2 + rnd(seed, i + 60) * 3);
  }
  for (let i = 0; i < 9; i++) {
    const b = ang + (rnd(seed, i + 80) * 2 - 1) * half, d = reach * (0.3 + rnd(seed, i + 90) * 0.7);
    g.fillStyle(col(SNOW.white), 0.28 * a); g.fillCircle(x + Math.cos(b) * d + Math.sin(k * 8 + i) * 4, y + Math.sin(b) * d - k * 34, 5 + k * 9);
  }
  // The mug it came out of, tipped forward.
  const mx = x + Math.cos(ang) * 26, my = y + Math.sin(ang) * 26, c = Math.cos(ang), s = Math.sin(ang);
  const at = (f: number, o: number): number[] => [mx + c * f - s * o, my + s * f + c * o];
  g.lineStyle(3, col(BLACK_ICE.mugDark), a); const [hx, hy] = at(-2, 10); g.strokeCircle(hx, hy, 5);
  g.fillStyle(col(BLACK_ICE.mugDark), a); poly(g, [at(-9, -8), at(9, -9), at(9, 9), at(-9, 8)]);
  g.fillStyle(col(BLACK_ICE.mug), a); poly(g, [at(-8, -7), at(5, -8), at(5, 8), at(-8, 7)]);
}

/** The still air behind something that stands in the wind: a pale wedge with settled flakes. */
export function drawLee(g: G, col: SnowColorFn, x: number, y: number, wind: number, half: number, len: number, a: number): void {
  const c = Math.cos(wind), s = Math.sin(wind);
  for (let i = 0; i < 4; i++) {
    const f0 = (i / 4) * len, f1 = ((i + 1) / 4) * len, w0 = half * (1 - i * 0.08), w1 = half * (1 - (i + 1) * 0.08);
    g.fillStyle(col(SNOW.white), 0.2 * a * (1 - i / 5));
    poly(g, [[x + c * f0 - s * w0, y + s * f0 + c * w0], [x + c * f1 - s * w1, y + s * f1 + c * w1], [x + c * f1 + s * w1, y + s * f1 - c * w1], [x + c * f0 + s * w0, y + s * f0 - c * w0]]);
  }
  for (let i = 0; i < 4; i++) { const f = len * (0.25 + i * 0.18), o = (rnd(i, 3) - 0.5) * half; flake(g, x + c * f - s * o, y + s * f + c * o, 2.4, i, col(SNOW.white), 0.55 * a); }
}

/** The black blizzard: the light goes, and black snow drives across the screen along `wind`. */
export function drawBlackBlizzard(g: G, col: SnowColorFn, W: number, H: number, wind: number, t: number, a: number): void {
  g.fillStyle(col(SNOW.night), 0.17 * a);
  g.fillRect(0, 0, W, H);
  const c = Math.cos(wind), s = Math.sin(wind), wrap = (v: number, m: number): number => ((v % m) + m) % m;
  for (let i = 0; i < 150; i++) {
    const near = i % 3 === 0, sp = near ? 760 : 470 + rnd(5, i) * 160, len = near ? 24 : 12;
    const x = wrap(rnd(1, i) * W + c * sp * t, W + 60) - 30, y = wrap(rnd(2, i) * H + s * sp * t + Math.sin(t * 2 + i) * 9, H + 60) - 30;
    g.lineStyle(near ? 3 : 1.8, col(BLACK_ICE.flake), (near ? 0.85 : 0.65) * a);
    g.lineBetween(x, y, x - c * len, y - s * len);
    // A cold edge along each streak, or black snow is lost on a dark floor.
    g.lineStyle(1, col(BLACK_ICE.edge), (near ? 0.5 : 0.28) * a);
    g.lineBetween(x - s * 2, y + c * 2, x - c * len - s * 2, y - s * len + c * 2);
  }
}
