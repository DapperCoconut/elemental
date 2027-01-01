import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { LZ, type LaserColorFn } from './LaserVisuals';
import { corners, hexagon, type FieldShape, type Pt } from './LaserShapes';

/**
 * Art for Laser's five upgrades: the pulsers on the walls, the field taken to bits and rebuilt as a
 * rectangle, the laser trap and the hexagon it closes into, the phase field, and the Splicer's
 * targeting cone, locks and missiles.
 */

type G = Phaser.GameObjects.Graphics;

const wave = (t: number, k: number, seed = 0): number => 0.5 + 0.5 * Math.sin(t * k + seed);

/** One laser strand: a glow under a coloured line under a hot core. */
function strand(g: G, col: LaserColorFn, a: Pt, b: Pt, w: number, alpha: number): void {
  g.lineStyle(w * 3, col(LZ.red), 0.22 * alpha);
  g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(w, col(LZ.red), 0.9 * alpha);
  g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(Math.max(0.8, w * 0.4), col(LZ.core), 0.8 * alpha);
  g.lineBetween(a.x, a.y, b.x, b.y);
}

/** An emitter: a gunmetal stud with a red lens. */
function stud(g: G, col: LaserColorFn, x: number, y: number, r: number, lit: number, alpha: number): void {
  g.fillStyle(col(LZ.metalDark), alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(col(LZ.metal), alpha);
  g.fillCircle(x - r * 0.1, y - r * 0.1, r * 0.78);
  g.lineStyle(1, col(LZ.steel), 0.55 * alpha);
  g.beginPath();
  g.arc(x, y, r * 0.8, Math.PI * 1.1, Math.PI * 1.75);
  g.strokePath();
  g.fillStyle(col(LZ.red), (0.6 + 0.4 * lit) * alpha);
  g.fillCircle(x, y, r * 0.42);
}

const along = (a: Pt, b: Pt, k: number): Pt => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

// ── Click+: pulsers ─────────────────────────────────────────────────────────

/** A pulser bolted to the wall, rings beating off it. `nx, ny` points into the arena. */
export function drawPulser(g: G, col: LaserColorFn, x: number, y: number, nx: number, ny: number, r: number, t: number, seed: number, fade: number, flash: number): void {
  if (fade <= 0) return;
  const beat = Math.pow(wave(t, 5, seed), 3);
  g.fillStyle(col(LZ.red), (0.13 + 0.14 * beat + 0.35 * flash) * fade);
  g.fillCircle(x, y, r * (1.15 + 0.2 * beat + 0.5 * flash));
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.8 + seed + i * 0.5) % 1;
    g.lineStyle(2 - u, col(LZ.redLit), (1 - u) * 0.75 * fade);
    g.strokeCircle(x, y, r * (0.55 + u * 0.95));
  }
  g.lineStyle(2.5, col(LZ.red), (0.8 + 0.2 * beat) * fade);
  g.strokeCircle(x, y, r * (0.72 + 0.08 * beat));
  // Clamps holding it to the wall.
  for (const s of [-1, 1]) {
    const cx = x - ny * s * r * 0.75, cy = y + nx * s * r * 0.75;
    g.lineStyle(4, col(LZ.metalDark), fade);
    g.lineBetween(cx, cy, cx + nx * 5, cy + ny * 5);
    g.lineStyle(1.5, col(LZ.steel), 0.8 * fade);
    g.lineBetween(cx, cy, cx + nx * 5, cy + ny * 5);
  }
  stud(g, col, x, y, r * 0.42, beat, fade);
  g.fillStyle(col(LZ.core), (0.4 + 0.6 * Math.max(beat, flash)) * fade);
  g.fillCircle(x, y, r * (0.1 + 0.08 * beat + 0.12 * flash));
}

// ── E+: the field in pieces, and the rectangle ──────────────────────────────

/** The field's parts in the air: each stud tumbling with a sliver of the ring, sparks between neighbours. */
export function drawFieldParts(g: G, col: LaserColorFn, bits: Pt[], k: number, t: number, hit: number, to: FieldShape): void {
  // Where it will land.
  const c = corners(to);
  g.lineStyle(1.5, col(LZ.red), 0.15 + 0.35 * k);
  for (let i = 0; i < c.length; i++) {
    const a = c[i], b = c[(i + 1) % c.length];
    for (let d = 0; d < 1; d += 0.125) { const p = along(a, b, d), q = along(a, b, d + 0.07); g.lineBetween(p.x, p.y, q.x, q.y); }
  }
  bits.forEach((p, i) => {
    const next = bits[(i + 1) % bits.length];
    if (wave(t, 17, i * 2.4) > 0.6) {
      g.lineStyle(1, col(LZ.redLit), 0.35);
      g.lineBetween(p.x, p.y, next.x, next.y);
    }
    const a = t * 9 + i * 1.3;
    const v = { x: Math.cos(a) * 15, y: Math.sin(a) * 15 };
    strand(g, col, { x: p.x - v.x, y: p.y - v.y }, { x: p.x + v.x, y: p.y + v.y }, 2.2, 0.95);
    g.fillStyle(col(LZ.red), 0.2 + 0.3 * hit);
    g.fillCircle(p.x, p.y, 12 + 7 * hit);
    // A ring round each: this can be shot.
    g.lineStyle(1.2, col(LZ.core), 0.45 + 0.4 * wave(t, 12, i));
    g.strokeCircle(p.x, p.y, 11);
    stud(g, col, p.x, p.y, 6.5, 1, 1);
  });
}

export function drawRectField(g: G, col: LaserColorFn, s: FieldShape, t: number, seed: number, fade: number, flash: number): void {
  if (fade <= 0) return;
  const c = corners(s);
  g.fillStyle(col(LZ.red), (0.08 + 0.05 * Math.sin(t * 5 + seed) + 0.12 * flash) * fade);
  g.fillPoints(c, true);
  // Strands bouncing down its length, like a laser would.
  const n = 9;
  g.lineStyle(1, col(LZ.redLit), (0.3 + 0.4 * flash) * fade);
  for (const flip of [0, 1]) {
    const slide = ((t * 0.35 * (flip ? -1 : 1)) % (2 / n) + 2 / n) % (2 / n);
    for (let i = -2; i < n; i++) {
      const u0 = i / n + slide, u1 = u0 + 1 / n;
      if (u0 < 0 || u1 > 1) continue;
      const top = (i + flip) % 2 === 0;
      const p = along(c[top ? 0 : 3], c[top ? 1 : 2], u0), q = along(c[top ? 3 : 0], c[top ? 2 : 1], u1);
      g.lineBetween(p.x, p.y, q.x, q.y);
    }
  }
  for (let i = 0; i < 4; i++) strand(g, col, c[i], c[(i + 1) % 4], 2.4, (0.75 + 0.25 * Math.sin(t * 22 + i * 1.7 + seed)) * fade);
  for (const [i, u] of RECT_NODES) { const p = along(c[i], c[(i + 1) % 4], u); stud(g, col, p.x, p.y, 5, wave(t, 7, i + u * 9), fade); }
}

/** Where the field's nine studs end up on the rectangle: which side, and how far along it. */
export const RECT_NODES: [number, number][] = [[0, 0], [0, 0.33], [0, 0.67], [1, 0], [1, 0.5], [2, 0], [2, 0.33], [2, 0.67], [3, 0]];

// ── R+: the laser trap ──────────────────────────────────────────────────────

/** The big trap: a hexagon web on the floor, still folding out while `open` is under 1. */
export function drawLaserTrap(g: G, col: LaserColorFn, x: number, y: number, r: number, rot: number, t: number, open: number, fade: number): void {
  const a = fade * (0.55 + 0.45 * open), R = r * (0.3 + 0.7 * open);
  const outer = hexagon(x, y, R, rot);
  g.fillStyle(col(LZ.red), 0.05 * a + 0.03 * wave(t, 3) * a);
  g.fillPoints(outer, true);
  for (const [u, w, al] of [[0.36, 1, 0.45], [0.68, 1.2, 0.55]] as const) {
    const ring = hexagon(x, y, R * (u + 0.03 * Math.sin(t * 2.2 + u * 9)), rot);
    g.lineStyle(w, col(LZ.redLit), al * a);
    g.strokePoints(ring, true);
  }
  outer.forEach((p, i) => {
    g.lineStyle(1, col(LZ.red), 0.5 * a);
    g.lineBetween(x, y, p.x, p.y);
    // A bead of light running in along each spoke: the way it will close.
    const u = 1 - (t * 0.6 + i * 0.17) % 1, q = along({ x, y }, p, u);
    g.fillStyle(col(LZ.core), 0.8 * a);
    g.fillCircle(q.x, q.y, 1.8);
    strand(g, col, p, outer[(i + 1) % 6], 1.8, a * (0.7 + 0.3 * Math.sin(t * 20 + i * 2)));
  });
  outer.forEach((p, i) => stud(g, col, p.x, p.y, 6, wave(t, 6, i), a));
  stud(g, col, x, y, 7, wave(t, 6), a);
}

/** The trap closing: its corners rush in on whoever set it off. */
export function drawTrapSnap(g: G, col: LaserColorFn, x: number, y: number, r: number, rot: number, tx: number, ty: number, tr: number, k: number): void {
  const e = k * k * (3 - 2 * k), fade = 1 - k * 0.5;
  const from = hexagon(x, y, r, rot), to = hexagon(tx, ty, tr, rot + e);
  const now = from.map((p, i) => along(p, to[i], e));
  now.forEach((p, i) => {
    strand(g, col, p, now[(i + 1) % 6], 3, fade);
    g.lineStyle(1.5, col(LZ.redLit), 0.5 * (1 - k));
    g.lineBetween(from[i].x, from[i].y, p.x, p.y);
    stud(g, col, p.x, p.y, 6, 1, fade);
  });
}

/** The mini field shut round a body. */
export function drawHexField(g: G, col: LaserColorFn, s: FieldShape, t: number, seed: number, fade: number, flash: number): void {
  if (fade <= 0) return;
  const c = corners(s);
  g.fillStyle(col(LZ.red), (0.1 + 0.05 * wave(t, 6, seed) + 0.18 * flash) * fade);
  g.fillPoints(c, true);
  g.lineStyle(1, col(LZ.redLit), (0.3 + 0.5 * flash) * fade);
  for (let i = 0; i < 6; i++) { const a = c[i], b = c[(i + 2) % 6]; g.lineBetween(a.x, a.y, b.x, b.y); }
  c.forEach((p, i) => strand(g, col, p, c[(i + 1) % 6], 2.4 + flash, (0.8 + 0.2 * Math.sin(t * 24 + i * 2)) * fade));
  c.forEach((p, i) => stud(g, col, p.x, p.y, 4.4, wave(t, 8, i), fade));
}

// ── F+: the phase field ─────────────────────────────────────────────────────

/** Bigger, and out of step with itself: three offset rims, glass-blue against the red, motes drifting up. */
export function drawPhaseField(g: G, col: LaserColorFn, x: number, y: number, r: number, t: number, seed: number, fade: number, flash: number): void {
  if (fade <= 0) return;
  g.fillStyle(col(LZ.red), (0.07 + 0.1 * flash) * fade);
  g.fillCircle(x, y, r);
  g.fillStyle(col(LZ.glass), (0.05 + 0.03 * wave(t, 3)) * fade);
  g.fillCircle(x, y, r * 0.86);
  const N = 12;
  for (let k = 0; k < 3; k++) {
    const off = 5 * Math.sin(t * 2.4 + k * 2.1), rot = t * (k === 1 ? -0.5 : 0.4) + seed;
    for (let i = 0; i < N; i++) {
      if (k > 0 && (i + k) % 3 === 0) continue;
      const a = rot + i / N * TAU, b = a + TAU / N * (k ? 0.75 : 1), rr = r - k * 7;
      const p = { x: x + off * (k - 1) + Math.cos(a) * rr, y: y + Math.sin(a) * rr }, q = { x: x + off * (k - 1) + Math.cos(b) * rr, y: y + Math.sin(b) * rr };
      if (k === 0) strand(g, col, p, q, 2, fade * (0.75 + 0.25 * Math.sin(t * 20 + i)));
      else { g.lineStyle(1.6, col(k === 1 ? LZ.glass : LZ.redLit), 0.5 * fade); g.lineBetween(p.x, p.y, q.x, q.y); }
    }
  }
  for (let i = 0; i < 14; i++) {
    const u = (t * 0.45 + i * 0.137 + seed) % 1, a = i * 2.4 + seed, d = r * 0.85 * Math.sqrt((i + 0.5) / 14);
    g.fillStyle(col(i % 3 ? LZ.glass : LZ.core), Math.sin(u * Math.PI) * 0.7 * fade);
    g.fillRect(x + Math.cos(a) * d - 1, y + Math.sin(a) * d - u * 22, 2, 5);
  }
}

/** Ghost outlines beside a phased body; `slip` flares when a hit has just gone through. */
export function drawPhased(g: G, col: LaserColorFn, x: number, y: number, r: number, t: number, slip: number): void {
  for (const s of [-1, 1]) {
    const d = s * (4 + 3 * Math.sin(t * 9) + 16 * slip);
    g.lineStyle(2, col(s < 0 ? LZ.glass : LZ.redLit), 0.45 + 0.5 * slip);
    g.strokeCircle(x + d, y, r);
    if (slip > 0) { g.fillStyle(col(s < 0 ? LZ.glass : LZ.redLit), 0.3 * slip); g.fillCircle(x + d, y, r); }
  }
}

// ── Q+: cone, locks, missiles ───────────────────────────────────────────────

export function drawCone(g: G, col: LaserColorFn, x: number, y: number, ang: number, half: number, len: number, t: number, fade: number): void {
  const L = len * (0.4 + 0.6 * fade);
  const wedge = (h: number, a: number): void => {
    g.fillStyle(col(LZ.red), a * fade);
    g.slice(x, y, L, ang - h, ang + h, false);
    g.fillPath();
  };
  wedge(half, 0.06);
  wedge(half * 0.6, 0.05);
  for (const s of [-1, 1]) {
    const a = ang + half * s, ca = Math.cos(a), sa = Math.sin(a);
    g.lineStyle(1.4, col(LZ.redLit), 0.6 * fade);
    for (let d = (t * 60) % 22; d < L; d += 22) g.lineBetween(x + ca * d, y + sa * d, x + ca * Math.min(L, d + 12), y + sa * Math.min(L, d + 12));
  }
  // Scan arcs running out along it.
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.5 + i / 3) % 1;
    g.lineStyle(1.5, col(LZ.red), Math.sin(u * Math.PI) * 0.45 * fade);
    g.beginPath();
    g.arc(x, y, L * u, ang - half, ang + half);
    g.strokePath();
  }
}

/** The lock on a body: brackets closing in as `k` fills, then a spinning crosshair. */
export function drawLock(g: G, col: LaserColorFn, x: number, y: number, r: number, k: number, t: number): void {
  const on = k >= 1, rr = r + 8 + (1 - Math.min(1, k)) * 22, rot = on ? t * 2.2 : Math.PI / 4;
  g.lineStyle(on ? 2.4 : 1.6, col(on ? LZ.core : LZ.redLit), on ? 1 : 0.35 + 0.5 * k);
  for (let i = 0; i < 4; i++) {
    const a = rot + i * Math.PI / 2;
    g.beginPath();
    g.arc(x, y, rr, a - 0.42, a + 0.42);
    g.strokePath();
    g.lineBetween(x + Math.cos(a) * rr, y + Math.sin(a) * rr, x + Math.cos(a) * (rr - 6), y + Math.sin(a) * (rr - 6));
  }
  if (!on) {
    g.lineStyle(2.5, col(LZ.red), 0.9);
    g.beginPath();
    g.arc(x, y, r + 4, -Math.PI / 2, -Math.PI / 2 + k * TAU);
    g.strokePath();
  }
}

/** A guided missile: gunmetal body, red nose lens, fins, a flame, and the trail it has flown. */
export function drawMissile(g: G, col: LaserColorFn, x: number, y: number, ang: number, trail: Pt[], t: number): void {
  for (let i = 1; i < trail.length; i++) {
    const k = i / trail.length;
    g.lineStyle(1 + 4 * k, col(LZ.red), 0.4 * k);
    g.lineBetween(trail[i - 1].x, trail[i - 1].y, trail[i].x, trail[i].y);
  }
  const c = Math.cos(ang), s = Math.sin(ang);
  const p = (a: number, b: number): Pt => ({ x: x + c * a - s * b, y: y + s * a + c * b });
  const f = 7 + 4 * wave(t, 50);
  g.fillStyle(col(LZ.redLit), 0.9);
  g.fillPoints([p(-7, -2.6), p(-7 - f, 0), p(-7, 2.6)], true);
  g.fillStyle(col(LZ.red), 1);
  g.fillPoints([p(-3, -3), p(-9, -7), p(-7, 0), p(-9, 7), p(-3, 3)], true);
  g.fillStyle(col(LZ.metalDark), 1);
  g.fillPoints([p(-7, -3.8), p(5, -3.8), p(10, 0), p(5, 3.8), p(-7, 3.8)], true);
  g.fillStyle(col(LZ.metalLit), 1);
  g.fillPoints([p(-6, -2.8), p(5, -2.8), p(7, -1), p(-6, -1)], true);
  const n = p(6.5, 0);
  g.fillStyle(col(LZ.core), 1);
  g.fillCircle(n.x, n.y, 1.8);
}

/** A missile bursting: a flash, a ring, and laser splinters. */
export function drawMissileBurst(g: G, col: LaserColorFn, x: number, y: number, k: number, seed: number): void {
  const f = 1 - k;
  g.fillStyle(col(LZ.red), 0.5 * f);
  g.fillCircle(x, y, 10 + 14 * k);
  g.fillStyle(col(LZ.core), f);
  g.fillCircle(x, y, 7 * f);
  g.lineStyle(2.5 * f, col(LZ.redLit), f);
  g.strokeCircle(x, y, 8 + 22 * k);
  for (let i = 0; i < 7; i++) {
    const a = seed + i * 0.9, d = 6 + 24 * k;
    g.lineBetween(x + Math.cos(a) * d, y + Math.sin(a) * d, x + Math.cos(a) * (d + 8 * f), y + Math.sin(a) * (d + 8 * f));
  }
}
