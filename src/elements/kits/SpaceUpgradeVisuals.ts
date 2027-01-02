import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { SPACE, SpaceColorFn, drawBolt, hollowSquare, redToWhite } from './SpaceVisuals';

/** Art for Space's Reformation (`SpaceWorld.ts`), its five upgrades and its mastery. Painters only: nothing here keeps state. */

type Gfx = Phaser.GameObjects.Graphics;
interface Box { l: number; t: number; r: number; b: number }
export interface ChipState { x: number; y: number; w: number; h: number; on: boolean; hot: boolean }

const V = (x: number, y: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x, y);
const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** A turned square, filled. */
function slab(g: Gfx, x: number, y: number, half: number, rot: number, c: number, a: number): void {
  const k = Math.cos(rot) * half, s = Math.sin(rot) * half;
  g.fillStyle(c, a);
  g.fillPoints([V(x - k + s, y - s - k), V(x + k + s, y + s - k), V(x + k - s, y + s + k), V(x - k - s, y - s + k)], true, true);
}

/** The eyehole: a white hole with a lid of red, opening until there is nothing else. `k` 0…1 is how far along it is. */
export function drawEyehole(g: Gfx, col: SpaceColorFn, x: number, y: number, r: number, k: number, t: number): void {
  const open = Math.min(1, k * 5), h = r * (0.35 + 0.65 * Math.min(1, k * 2));
  g.fillStyle(col(SPACE.red), 0.22); g.fillEllipse(x, y, r * 2.5 * open, h * 2.5, 96);
  g.fillStyle(col(SPACE.deep), 1); g.fillEllipse(x, y, r * 2.16 * open, h * 2.2, 96);
  g.fillStyle(col(SPACE.red), 1); g.fillEllipse(x, y, r * 2.08 * open, h * 2.1, 96);
  g.fillStyle(col(SPACE.white), 1); g.fillEllipse(x, y, r * 2 * open, h * 2, 96);
  // The pupil it starts as, swallowed by the white as it opens.
  const p = Math.max(0, 1 - k * 1.7);
  if (p > 0) {
    slab(g, x, y, 11 * p + 2, t * 5, col(SPACE.red), p);
    hollowSquare(g, x, y, 34 * p + 8, -t * 4, col(SPACE.red), p, 2.4);
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + t * 1.6, in_ = 1.5 - ((t * 1.3 + i * 0.37) % 1) * 0.5;
    hollowSquare(g, x + Math.cos(a) * r * in_ * open, y + Math.sin(a) * h * in_, 9 + 5 * k, a + t * 3, col(i % 2 ? SPACE.white : SPACE.red), 0.9, 2);
  }
}

/** The new world: the lit top of a great white cube, edged in red, hanging in nothing. `view` is how far the nothing reaches (null: only the cube). */
export function drawWorld(
  g: Gfx, col: SpaceColorFn, b: Box, view: Box | null, t: number, left: number, walls: { side: 'l' | 'r' | 't' | 'b'; at: number; k: number }[],
): void {
  const w = b.r - b.l, h = b.b - b.t, cx = (b.l + b.r) / 2, cy = (b.t + b.b) / 2, drop = 26;
  if (view) {
    g.fillStyle(col(0x14060a), 1); g.fillRect(view.l, view.t, view.r - view.l, view.b - view.t);
    // Frames falling away into it, one inside another.
    for (let i = 0; i < 7; i++) {
      const k = (i + (t * 0.16) % 1) / 7, s = w * (1.12 + k * k * 2.6);
      hollowSquare(g, cx, cy, s, (k - 0.1) * 0.5, col(i % 2 ? SPACE.crimson : SPACE.rose), 0.34 * (1 - k), 1.5);
    }
    for (let i = 0; i < 46; i++) {
      const x = view.l + hash(i) * (view.r - view.l), y = view.t + ((hash(i + 90) + t * (0.006 + hash(i + 7) * 0.012)) % 1) * (view.b - view.t);
      hollowSquare(g, x, y, 3 + hash(i + 40) * 9, t * (hash(i) - 0.5) + i, col(i % 3 ? SPACE.red : SPACE.white), 0.16 + hash(i + 3) * 0.3, 1.2);
    }
  }
  // The cube's near face, under the floor.
  g.fillStyle(col(SPACE.ink), 0.5); g.fillRect(b.l + 8, b.b + drop, w, 9);
  g.fillStyle(col(0xb9a3a6), 1); g.fillRect(b.l, b.b, w, drop);
  g.fillStyle(col(0x8f7479), 1); g.fillRect(b.l, b.b + drop * 0.55, w, drop * 0.45);
  g.lineStyle(4, col(SPACE.crimson), 1);
  g.lineBetween(b.l, b.b, b.l, b.b + drop); g.lineBetween(b.r, b.b, b.r, b.b + drop); g.lineBetween(b.l - 2, b.b + drop, b.r + 2, b.b + drop);
  // The floor: white, but not so white that white things are lost on it.
  g.fillStyle(col(0xd9cccd), 1); g.fillRect(b.l, b.t, w, h);
  g.fillStyle(col(0xe6dbdb), 1); g.fillRect(b.l + 14, b.t + 14, w - 28, h - 28);
  const n = 8;
  g.lineStyle(1, col(0xbfa6aa), 0.55);
  for (let i = 1; i < n; i++) { g.lineBetween(b.l + (w * i) / n, b.t, b.l + (w * i) / n, b.b); g.lineBetween(b.l, b.t + (h * i) / n, b.r, b.t + (h * i) / n); }
  hollowSquare(g, cx, cy, w * 0.42, 0, col(SPACE.rose), 0.35, 2);
  hollowSquare(g, cx, cy, w * 0.2, Math.PI / 4, col(SPACE.rose), 0.35, 2);
  // It comes apart as the stability goes: cracks in from the edges.
  const worn = Phaser.Math.Clamp((0.6 - left) / 0.6, 0, 1);
  for (let i = 0; i < 14 && worn > 0; i++) {
    const s = i % 4, u = hash(i * 3 + 1), x = s < 2 ? b.l + u * w : s === 2 ? b.l : b.r, y = s < 2 ? (s ? b.b : b.t) : b.t + u * h;
    const a = Math.atan2(cy - y, cx - x) + (hash(i + 20) - 0.5), len = worn * (30 + 90 * hash(i + 60));
    const mx = x + Math.cos(a) * len * 0.5 + (hash(i) - 0.5) * 16, my = y + Math.sin(a) * len * 0.5 + (hash(i + 5) - 0.5) * 16;
    g.lineStyle(3, col(SPACE.red), 0.55 * worn); g.beginPath(); g.moveTo(x, y); g.lineTo(mx, my); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.strokePath();
    g.lineStyle(1.2, col(SPACE.ink), 0.9 * worn); g.beginPath(); g.moveTo(x, y); g.lineTo(mx, my); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.strokePath();
  }
  // The red edges.
  const beat = 0.75 + 0.25 * Math.sin(t * (4 + worn * 10));
  g.lineStyle(13, col(SPACE.red), 0.26 * beat); g.strokeRect(b.l, b.t, w, h);
  g.lineStyle(5.5, col(SPACE.red), 1); g.strokeRect(b.l, b.t, w, h);
  g.lineStyle(1.6, col(SPACE.blush), 0.9); g.strokeRect(b.l, b.t, w, h);
  for (const [x, y] of [[b.l, b.t], [b.r, b.t], [b.l, b.b], [b.r, b.b]]) { slab(g, x, y, 7, 0, col(SPACE.red), 1); slab(g, x, y, 3, 0, col(SPACE.white), 1); }
  // A wall that has just been hit bulges and burns.
  for (const q of walls) {
    const a = 1 - q.k, flat = q.side === 't' || q.side === 'b', x = q.side === 'l' ? b.l : b.r, y = q.side === 't' ? b.t : b.b;
    const len = 90 + 70 * q.k, sx = flat ? q.at : x, sy = flat ? y : q.at, ix = flat ? 0 : q.side === 'l' ? 1 : -1, iy = flat ? (q.side === 't' ? 1 : -1) : 0;
    g.fillStyle(col(SPACE.white), a);
    g.fillTriangle(sx - (flat ? len : 0), sy - (flat ? 0 : len), sx + (flat ? len : 0), sy + (flat ? 0 : len), sx + ix * 44 * a, sy + iy * 44 * a);
    g.lineStyle(7 * a + 1, col(SPACE.red), a);
    g.lineBetween(sx - (flat ? len : 0), sy - (flat ? 0 : len), sx + ix * 44 * a, sy + iy * 44 * a);
    g.lineBetween(sx + (flat ? len : 0), sy + (flat ? 0 : len), sx + ix * 44 * a, sy + iy * 44 * a);
  }
}

/** The world going to pieces. */
export function drawWorldBreak(g: Gfx, col: SpaceColorFn, b: Box, k: number): void {
  if (k >= 1) return;
  const n = 6, s = (b.r - b.l) / n, cx = (b.l + b.r) / 2, cy = (b.t + b.b) / 2, e = Phaser.Math.Easing.Cubic.Out(k);
  for (let i = 0; i < n * n; i++) {
    const x = b.l + (i % n + 0.5) * s, y = b.t + (Math.floor(i / n) + 0.5) * s, push = 1 + e * (0.5 + hash(i) * 0.9), rot = (hash(i + 9) - 0.5) * 4 * e;
    slab(g, cx + (x - cx) * push, cy + (y - cy) * push, s * 0.5 * (1 - k), rot, col(i % 2 ? 0xe6dbdb : SPACE.white), (1 - k) * 0.85);
    hollowSquare(g, cx + (x - cx) * push, cy + (y - cy) * push, s * (1 - k), rot, col(SPACE.red), 1 - k, 2);
  }
}

/** The stability bar, and under it the effects that eat it. Words are laid over by the kit. */
export function drawStabilityBar(g: Gfx, col: SpaceColorFn, x: number, y: number, w: number, h: number, k: number, chips: ChipState[], t: number): void {
  const low = k < 0.25;
  g.fillStyle(col(SPACE.ink), 0.92); g.fillRect(x - 4, y - 4, w + 8, h + 8);
  g.lineStyle(2, col(low && Math.sin(t * 14) > 0 ? SPACE.rose : SPACE.red), 1); g.strokeRect(x - 4, y - 4, w + 8, h + 8);
  const cells = 24, cw = w / cells;
  for (let i = 0; i < cells; i++) {
    const on = Phaser.Math.Clamp(k * cells - i, 0, 1);
    g.fillStyle(col(SPACE.deep), 0.55); g.fillRect(x + i * cw + 1, y, cw - 2, h);
    if (on <= 0) continue;
    const jit = low ? (hash(i + Math.floor(t * 20)) - 0.5) * 3 : 0;
    g.fillStyle(col(low ? SPACE.red : redToWhite(1 - i / cells * 0.75)), 1); g.fillRect(x + i * cw + 1, y + jit, (cw - 2) * on, h);
    g.fillStyle(col(SPACE.white), 0.5); g.fillRect(x + i * cw + 1, y + jit, (cw - 2) * on, 3);
  }
  chips.forEach((c, i) => {
    g.fillStyle(col(c.on ? SPACE.red : SPACE.ink), c.on ? 1 : 0.85); g.fillRect(c.x, c.y, c.w, c.h);
    if (c.hot) { g.fillStyle(col(SPACE.white), 0.16); g.fillRect(c.x, c.y, c.w, c.h); }
    g.lineStyle(c.on ? 2.4 : 1.4, col(c.on ? SPACE.white : SPACE.rose), c.on ? 1 : 0.7); g.strokeRect(c.x, c.y, c.w, c.h);
    chipIcon(g, col, i, c.x + 14, c.y + c.h / 2, c.on ? t : 0);
  });
}

function chipIcon(g: Gfx, col: SpaceColorFn, i: number, x: number, y: number, t: number): void {
  const w = col(SPACE.white);
  if (i === 0) { hollowSquare(g, x, y, 15, 0, w, 0.6, 1.4); slab(g, x, y, 3.6 + Math.sin(t * 5) * 0.8, 0, w, 1); }
  else if (i === 1) { for (const [a, b, r] of [[-5, -4, 0.3], [5, -2, 0.9], [-1, 5, 0]]) slab(g, x + a, y + b, 3, r + t, w, 1); }
  else if (i === 2) drawSaw(g, col, x, y, 8, t * 0.5, false);
  else for (let n = 0; n < 4; n++) { const a = (n / 4) * TAU + t * 2; g.lineStyle(2.2, w, 1); g.lineBetween(x + Math.cos(a) * 2.5, y + Math.sin(a) * 2.5, x + Math.cos(a) * 8.5, y + Math.sin(a) * 8.5); }
}

/** One of Shatter's little cubes, seen from above and a little to the front. */
export function drawLitter(g: Gfx, col: SpaceColorFn, x: number, y: number, half: number, rot: number, red: boolean): void {
  slab(g, x + 2, y + 7, half, rot, col(SPACE.ink), 0.3);
  slab(g, x, y + 4, half, rot, col(red ? SPACE.deep : 0x9c8286), 1);
  slab(g, x, y, half, rot, col(red ? SPACE.red : SPACE.white), 1);
  hollowSquare(g, x, y, half * 2, rot, col(red ? SPACE.deep : SPACE.red), 1, 2);
  hollowSquare(g, x, y, half * 0.95, rot, col(red ? SPACE.blush : SPACE.rose), 0.9, 1.4);
}

/** Collapse's saw: square plates turned over one another until they have teeth. */
export function drawSaw(g: Gfx, col: SpaceColorFn, x: number, y: number, r: number, t: number, red: boolean): void {
  const a = t * 16, c = r * 0.72;
  if (r > 12) { g.fillStyle(col(SPACE.ink), 0.3); g.fillEllipse(x + 3, y + 8, r * 2, r * 1.5); g.fillStyle(col(SPACE.red), 0.18); g.fillCircle(x, y, r * 1.35); }
  for (let i = 0; i < 4; i++) slab(g, x, y, c, a + (i * Math.PI) / 8, col(i % 2 === (red ? 0 : 1) ? SPACE.red : SPACE.white), 1);
  for (let i = 0; i < 4 && r > 12; i++) hollowSquare(g, x, y, c * 2, a + (i * Math.PI) / 8, col(SPACE.deep), 0.8, 1.3);
  g.fillStyle(col(red ? SPACE.white : SPACE.red), 1); g.fillCircle(x, y, r * 0.42);
  slab(g, x, y, r * 0.16, -a, col(SPACE.ink), 1);
}

/** A splinter of a saw or a wall. */
export function drawShard(g: Gfx, col: SpaceColorFn, x: number, y: number, ang: number, red: boolean, a: number): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  g.lineStyle(3, col(SPACE.red), 0.35 * a); g.lineBetween(x - c * 26, y - s * 26, x, y);
  g.fillStyle(col(red ? SPACE.red : SPACE.white), a); g.fillTriangle(x + c * 11, y + s * 11, x - c * 6 - s * 5, y - s * 6 + c * 5, x - c * 6 + s * 5, y - s * 6 - c * 5);
  g.lineStyle(1.2, col(red ? SPACE.blush : SPACE.red), a); g.strokeTriangle(x + c * 11, y + s * 11, x - c * 6 - s * 5, y - s * 6 + c * 5, x - c * 6 + s * 5, y - s * 6 - c * 5);
}

/** One of the great cubes outside. */
export function drawBigCube(g: Gfx, col: SpaceColorFn, x: number, y: number, half: number, red: boolean, held: boolean, resting: boolean, t: number): void {
  const d = 13, top = col(red ? SPACE.red : SPACE.white), edge = col(red ? SPACE.blush : SPACE.red), a = resting ? 0.55 : 1;
  const bob = held || resting ? 0 : Math.sin(t * 1.8) * 3, yy = y + bob;
  if (held) { g.fillStyle(col(SPACE.rose), 0.28); g.fillCircle(x, yy, half * 1.75); }
  g.fillStyle(col(red ? SPACE.deep : 0x9c8286), a); g.fillRect(x - half, yy + half - d, half * 2, d * 1.6);
  g.lineStyle(2.4, edge, a); g.strokeRect(x - half, yy + half - d, half * 2, d * 1.6);
  g.fillStyle(top, a); g.fillRect(x - half, yy - half, half * 2, half * 2 - d + 4);
  g.lineStyle(held ? 5 : 3.4, held ? col(SPACE.white) : edge, a); g.strokeRect(x - half, yy - half, half * 2, half * 2 - d + 4);
  hollowSquare(g, x, yy - 5, half * 0.95, t * 0.5, edge, 0.85 * a, 2.4);
  hollowSquare(g, x, yy - 5, half * 0.45, -t * 0.9, edge, 0.85 * a, 2);
  // Brackets, so it reads as something to take hold of.
  if (!resting && !held) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const k = half + 9 + Math.sin(t * 3) * 2, bx = x + sx * k, by = yy + sy * k;
    g.lineStyle(2, col(SPACE.white), 0.65); g.lineBetween(bx, by, bx - sx * 11, by); g.lineBetween(bx, by, bx, by - sy * 11);
  }
}

/** The throne over the world: a tall back of stacked frames on a slab seat. `x`,`y` is where you sit. */
export function drawThrone(g: Gfx, col: SpaceColorFn, x: number, y: number, t: number): void {
  const f = Math.sin(t * 1.5) * 1.5, yy = y + f;
  g.fillStyle(col(SPACE.red), 0.16); g.fillEllipse(x, yy - 4, 170, 74);
  const back: [number, number, number][] = [[46, -50, SPACE.deep], [40, -46, SPACE.red], [33, -39, SPACE.white], [26, -32, SPACE.crimson]];
  for (const [w, top, c] of back) { g.fillStyle(col(c), 1); g.fillPoints([V(x - w * 0.72, yy + 16), V(x - w, yy + top * 0.55), V(x - w * 0.55, yy + top * 0.62), V(x, yy + top), V(x + w * 0.55, yy + top * 0.62), V(x + w, yy + top * 0.55), V(x + w * 0.72, yy + 16)], true, true); }
  for (const s of [-1, 1]) {
    g.fillStyle(col(SPACE.deep), 1); g.fillRect(x + s * 41 - 9, yy - 2, 18, 24);
    g.fillStyle(col(SPACE.white), 1); g.fillRect(x + s * 41 - 9, yy - 4, 18, 8);
    g.lineStyle(1.6, col(SPACE.red), 1); g.strokeRect(x + s * 41 - 9, yy - 4, 18, 8);
    hollowSquare(g, x + s * 66, yy - 14 + Math.sin(t * 2 + s) * 4, 15, t * s, col(SPACE.rose), 0.9, 2.2);
  }
  g.fillStyle(col(SPACE.white), 1); g.fillRect(x - 34, yy + 12, 68, 11);
  g.fillStyle(col(SPACE.crimson), 1); g.fillRect(x - 34, yy + 23, 68, 5);
  g.lineStyle(2, col(SPACE.red), 1); g.strokeRect(x - 34, yy + 12, 68, 11);
}

/** Domination: swords on a ring round their owner, points out, sweeping. */
export function drawSwordAura(g: Gfx, col: SpaceColorFn, x: number, y: number, r: number, n: number, t: number): void {
  g.lineStyle(1.4, col(SPACE.red), 0.3); g.strokeCircle(x, y, r);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + t * 2.6, d = r * (0.62 + 0.08 * Math.sin(t * 3 + i * 2)), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, lean = a + 0.95;
    g.lineStyle(5, col(SPACE.red), 0.16); g.beginPath(); g.arc(x, y, d + 14, a - 0.55, a, false); g.strokePath();
    sword(g, col, px, py, lean, 40, i % 2 === 0);
  }
}

function sword(g: Gfx, col: SpaceColorFn, x: number, y: number, ang: number, len: number, red: boolean): void {
  const c = Math.cos(ang), s = Math.sin(ang), at = (f: number, o: number): Phaser.Math.Vector2 => V(x + c * f - s * o, y + s * f + c * o);
  g.fillStyle(col(SPACE.ink), 0.9); g.fillPoints([at(-3, -5.4), at(len * 0.76, -4.4), at(len + 3, 0), at(len * 0.76, 4.4), at(-3, 5.4)], true, true);
  g.fillStyle(col(red ? SPACE.red : SPACE.white), 1); g.fillPoints([at(0, -3.6), at(len * 0.75, -2.8), at(len, 0), at(len * 0.75, 2.8), at(0, 3.6)], true, true);
  const a = at(2, 0), b = at(len * 0.8, 0), p = at(0, -9), q = at(0, 9), h = at(-12, 0), o = at(0, 0);
  g.lineStyle(1.2, col(red ? SPACE.blush : SPACE.rose), 1); g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(4, col(SPACE.deep), 1); g.lineBetween(p.x, p.y, q.x, q.y); g.lineBetween(o.x, o.y, h.x, h.y);
}

/** Cubical Curse: the cube a body has become, drawn round it so it can still be seen inside. `k` 0…1 is the time it has left. */
export function drawCurse(g: Gfx, col: SpaceColorFn, x: number, y: number, half: number, k: number, pop: number, t: number): void {
  const s = half * (0.5 + 0.5 * Phaser.Math.Easing.Back.Out(Math.min(1, pop))), d = s * 0.42, a = Math.min(1, k * 8);
  const edge = col(SPACE.red), lit = col(SPACE.white);
  g.fillStyle(lit, 0.2 * a); g.fillRect(x - s, y - s, s * 2, s * 2);
  g.fillStyle(edge, 0.22 * a); g.fillPoints([V(x - s, y - s), V(x - s + d, y - s - d), V(x + s + d, y - s - d), V(x + s, y - s)], true, true);
  g.fillStyle(col(SPACE.deep), 0.3 * a); g.fillPoints([V(x + s, y - s), V(x + s + d, y - s - d), V(x + s + d, y + s - d), V(x + s, y + s)], true, true);
  g.lineStyle(3.4, edge, a);
  g.strokeRect(x - s, y - s, s * 2, s * 2);
  for (const [x0, y0, x1, y1] of [[-s, -s, -s + d, -s - d], [s, -s, s + d, -s - d], [s, s, s + d, s - d], [-s + d, -s - d, s + d, -s - d], [s + d, -s - d, s + d, s - d]]) g.lineBetween(x + x0, y + y0, x + x1, y + y1);
  g.lineStyle(1.2, lit, 0.9 * a); g.strokeRect(x - s, y - s, s * 2, s * 2);
  // What is left of it runs off along the front edge.
  g.lineStyle(4, lit, a); g.lineBetween(x - s, y + s, x - s + s * 2 * k, y + s);
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) slab(g, x + sx * s, y + sy * s, 3.6, t * 2, edge, a);
}

/** Dance of the Daggers: the star where a dagger comes off something. */
export function drawRicochet(g: Gfx, col: SpaceColorFn, x: number, y: number, k: number): void {
  if (k >= 1) return;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, d = 7 + k * 26; g.lineStyle(3 * (1 - k), col(i % 2 ? SPACE.white : SPACE.red), 1 - k); g.lineBetween(x + Math.cos(a) * d * 0.5, y + Math.sin(a) * d * 0.5, x + Math.cos(a) * d, y + Math.sin(a) * d); }
  hollowSquare(g, x, y, 12 + 20 * k, k * 3, col(SPACE.red), 1 - k, 2.4);
}

/** Speed off an edge, or out of cut space: frames dropped behind. `k` 0…1 is how strong it is. */
export function drawRush(g: Gfx, col: SpaceColorFn, x: number, y: number, vx: number, vy: number, k: number, t: number): void {
  const v = Math.hypot(vx, vy);
  if (v < 30) return;
  for (let i = 1; i <= 4; i++) { const u = (i + (t * 6) % 1) * 13; hollowSquare(g, x - (vx / v) * u, y - (vy / v) * u, 34 - i * 5, Math.atan2(vy, vx) + i * 0.2, col(i % 2 ? SPACE.red : SPACE.white), (0.55 - i * 0.1) * k, 2); }
}

/** Thousand Paths: the red air, with a path ruled through it to every surface. */
export function drawRedAir(g: Gfx, col: SpaceColorFn, x: number, y: number, r: number, path: { x: number; y: number }[], done: number, a: number, t: number): void {
  g.fillStyle(col(SPACE.red), 0.17 * a); g.fillCircle(x, y, r);
  g.fillStyle(col(SPACE.deep), 0.12 * a); g.fillCircle(x, y, r * 0.7);
  for (let i = 0; i < 26; i++) { const q = hash(i) * TAU + t * (0.3 + hash(i + 3) * 0.6), d = r * Math.sqrt(hash(i + 11)); hollowSquare(g, x + Math.cos(q) * d, y + Math.sin(q) * d, 4 + hash(i + 5) * 9, q * 2, col(i % 3 ? SPACE.red : SPACE.white), 0.42 * a, 1.4); }
  g.lineStyle(3, col(SPACE.red), 0.85 * a); g.strokeCircle(x, y, r);
  g.lineStyle(1.2, col(SPACE.blush), 0.9 * a); g.strokeCircle(x, y, r - 4);
  path.forEach((p, i) => {
    hollowSquare(g, p.x, p.y, 15, t * 3 + i, col(i < done ? SPACE.white : SPACE.red), 0.95 * a, 2.2);
    if (i > 0 && i <= done) drawBolt(g, col, path[i - 1].x, path[i - 1].y, p.x, p.y, i + Math.floor(t * 20), 5, 0.8 * a, 1.3);
  });
}

/** One of Thousand Paths' daggers in flight. */
export function drawThrownDagger(g: Gfx, col: SpaceColorFn, x: number, y: number, ang: number): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  g.lineStyle(6, col(SPACE.red), 0.22); g.lineBetween(x - c * 44, y - s * 44, x, y);
  g.lineStyle(2, col(SPACE.white), 0.55); g.lineBetween(x - c * 32, y - s * 32, x, y);
  sword(g, col, x - c * 8, y - s * 8, ang, 20, true);
}
