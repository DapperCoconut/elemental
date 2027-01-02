import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, easeOut } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { mathMaster } from './mastery/Looks2';

/**
 * Math's drawing kit: a blackboard's worth of chalk.
 *
 * The primitive is the **chalk stroke** — a line laid twice, once soft and wide, once thin and
 * bright, with a dusty wobble — and everything is built from it: the seven-stroke digits on a
 * pillar, the graph and its axes, the hatching of Rate of Pain, the shrapnel of a blast.
 */

export type MathColorFn = ColorFn;
type G = Phaser.GameObjects.Graphics;

export const MATHC = {
  board: 0x10241d,
  boardLit: 0x1d3d31,
  slate: 0x2b4a40,
  slateLit: 0x4f7a6a,
  chalk: 0xf2f6ea,
  chalkDim: 0xa9c4b4,
  graph: 0x5ee6c8,
  graphHot: 0xc8fff2,
  pain: 0xff3b4e,
  painDeep: 0x7a0f1e,
  painHot: 0xffb0b8,
  gold: 0xffd866,
  goldDeep: 0xb8862b,
  ink: 0x07110d,
  fire: 0xff8a2a,
  fireHot: 0xffe08a,
  fireDeep: 0xc23a12,
  robe: 0x2a1f5c,
  robeLit: 0x5a48b0,
} as const;

/** Segments lit for each digit: top, upper-left, upper-right, middle, lower-left, lower-right, bottom. */
const SEGS: readonly number[][] = [
  [1, 1, 1, 0, 1, 1, 1], [0, 0, 1, 0, 0, 1, 0], [1, 0, 1, 1, 1, 0, 1], [1, 0, 1, 1, 0, 1, 1], [0, 1, 1, 1, 0, 1, 0],
  [1, 1, 0, 1, 0, 1, 1], [1, 1, 0, 1, 1, 1, 1], [1, 0, 1, 0, 0, 1, 0], [1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 0, 1, 1],
];

/** A chalk stroke: a soft wide pass under a thin bright one. */
export function chalkLine(g: G, x1: number, y1: number, x2: number, y2: number, color: number, alpha: number, w = 2): void {
  g.lineStyle(w * 2.4, color, alpha * 0.22);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(w, color, alpha);
  g.lineBetween(x1, y1, x2, y2);
}

/** One digit in seven chalk strokes, centred on (cx, cy), `h` tall. */
export function chalkDigit(g: G, digit: number, cx: number, cy: number, h: number, color: number, alpha: number): void {
  const seg = SEGS[Math.abs(digit) % 10];
  const w = h * 0.5;
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const yT = cy - h / 2;
  const yB = cy + h / 2;
  const lw = Math.max(1, h * 0.13);
  g.lineStyle(lw, color, alpha);
  if (seg[0]) g.lineBetween(x0, yT, x1, yT);
  if (seg[1]) g.lineBetween(x0, yT, x0, cy);
  if (seg[2]) g.lineBetween(x1, yT, x1, cy);
  if (seg[3]) g.lineBetween(x0, cy, x1, cy);
  if (seg[4]) g.lineBetween(x0, cy, x0, yB);
  if (seg[5]) g.lineBetween(x1, cy, x1, yB);
  if (seg[6]) g.lineBetween(x0, yB, x1, yB);
}

/** A polyline as chalk, skipping the jump between points flagged as a break (off-board samples). */
export function chalkPath(g: G, pts: { x: number; y: number }[], color: number, alpha: number, w = 2): void {
  if (pts.length < 2) return;
  for (const [lw, a] of [[w * 3, alpha * 0.16], [w, alpha]] as const) {
    g.lineStyle(lw, color, a);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.strokePath();
  }
}

/** Where pillar `i` of a clump sits, in pixels ahead of and beside the clump's middle. Tight, so one volley pushes one way. */
const CLUMP: readonly (readonly [number, number])[] = [[6, 0], [-2, 12], [-2, -12], [-16, 6], [-16, -6], [-20, 19], [-20, -19]];
export function clumpSlot(i: number, ang: number): { x: number; y: number } {
  const [f, l] = CLUMP[i % CLUMP.length];
  return { x: Math.cos(ang) * f - Math.sin(ang) * l, y: Math.sin(ang) * f + Math.cos(ang) * l };
}

/** Licks of flame streaming off `(x, y)` away from `ang`. */
export function drawFlames(g: G, tint: MathColorFn, x: number, y: number, ang: number, size: number, t: number, seed: number, alpha: number): void {
  const layers: [number, number, number][] = [[MATHC.fireDeep, 1.25, 0.5], [MATHC.fire, 1, 0.75], [MATHC.fireHot, 0.55, 0.9]];
  for (const [color, k, a] of layers) {
    g.fillStyle(tint(color), alpha * a);
    for (let i = -1; i <= 1; i++) {
      const len = size * k * (i === 0 ? 1.7 : 1.15) * (0.8 + 0.2 * Math.sin(t * 19 + seed * 2.3 + i * 1.9));
      const back = ang + Math.PI + i * 0.34 + Math.sin(t * 13 + seed + i) * 0.13;
      const wx = -Math.sin(ang) * size * 0.42 * k;
      const wy = Math.cos(ang) * size * 0.42 * k;
      g.fillTriangle(x + wx, y + wy, x - wx, y - wy, x + Math.cos(back) * len, y + Math.sin(back) * len);
    }
  }
}

/** Half the length of a pillar, tip not counted. */
const PILLAR_HALF = 13;

/**
 * One pillar of math, centred on `(x, y)` and pointing along `ang`: a small slate column with a chalk
 * point, two digits on its face. `charge` 0..1 heats it for the launch; `ablaze` sets it on fire.
 */
export function drawPillar(g: G, tint: MathColorFn, x: number, y: number, seed: number, t: number, alpha: number, charge: number, ang: number, ablaze = false): void {
  const up = { x: Math.cos(ang), y: Math.sin(ang) };
  const H = PILLAR_HALF;
  const W = 5.5;
  const P = (f: number, s: number): Phaser.Math.Vector2 =>
    new Phaser.Math.Vector2(x + up.x * f - up.y * s, y + up.y * f + up.x * s);
  if (ablaze) drawFlames(g, tint, x - up.x * 2, y - up.y * 2, ang, 15, t, seed, alpha);
  g.fillStyle(tint(ablaze ? MATHC.fire : MATHC.graph), alpha * (0.12 + 0.16 * charge));
  g.fillCircle(x, y, 15);
  g.fillStyle(tint(MATHC.ink), alpha * 0.9);
  g.fillPoints([P(-H - 2, -W - 1.5), P(H, -W - 1.5), P(H + 9.5, 0), P(H, W + 1.5), P(-H - 2, W + 1.5)], true);
  g.fillStyle(tint(ablaze ? MATHC.fireDeep : MATHC.slate), alpha);
  g.fillPoints([P(-H, -W), P(H - 1, -W), P(H - 1, W), P(-H, W)], true);
  g.fillStyle(tint(ablaze ? MATHC.fire : MATHC.slateLit), alpha * 0.85);
  g.fillPoints([P(-H, -W), P(H - 1, -W), P(H - 1, -W + 2.4), P(-H, -W + 2.4)], true);
  // The chalk point, the collar under it and the foot.
  const hot = tint(ablaze ? MATHC.fireHot : charge > 0.5 ? MATHC.graphHot : MATHC.chalk);
  g.fillStyle(hot, alpha);
  g.fillPoints([P(H - 1, -W), P(H + 8, 0), P(H - 1, W)], true);
  g.fillStyle(tint(MATHC.chalkDim), alpha);
  g.fillPoints([P(H - 3, -W - 1), P(H - 1, -W - 1), P(H - 1, W + 1), P(H - 3, W + 1)], true);
  g.fillPoints([P(-H - 1, -W - 1), P(-H + 1.5, -W - 1), P(-H + 1.5, W + 1), P(-H - 1, W + 1)], true);
  for (let i = 0; i < 2; i++) {
    const c = P(4 - i * 9, 0.6);
    const d = (seed * 7 + i * 3 + (i ? Math.floor(t * 3 + seed) : 0)) % 10;
    chalkDigit(g, d, c.x, c.y, 7, hot, alpha * (0.85 + 0.15 * Math.sin(t * 6 + i + seed)));
  }
}

/** The burning cursor of a fast scholar: a ring of licks climbing off it. */
export function drawCursorFire(g: G, tint: MathColorFn, x: number, y: number, r: number, t: number, alpha: number): void {
  g.fillStyle(tint(MATHC.fire), alpha * 0.14);
  g.fillCircle(x, y, r * (1 + 0.06 * Math.sin(t * 11)));
  g.lineStyle(2, tint(MATHC.fire), alpha * 0.55);
  g.strokeCircle(x, y, r * 0.62);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + t * 1.3;
    drawFlames(g, tint, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, Math.PI / 2, 7 + 2 * Math.sin(t * 9 + i * 2), t, i, alpha * 0.8);
  }
}

/** Somebody with a headache: cracked rings and stray digits circling their head. */
export function drawHeadache(g: G, tint: MathColorFn, x: number, y: number, t: number, alpha: number): void {
  const throb = 0.5 + 0.5 * Math.sin(t * 10);
  for (let i = 0; i < 3; i++) {
    const a = t * 2.4 + (i / 3) * TAU;
    chalkDigit(g, (i * 4 + Math.floor(t * 2)) % 10, x + Math.cos(a) * 21, y - 25 + Math.sin(a) * 6, 8, tint(MATHC.painHot), alpha * 0.9);
  }
  for (const s of [-1, 1]) {
    chalkPath(g, [{ x: x + s * 13, y: y - 21 }, { x: x + s * 18, y: y - 25 }, { x: x + s * 17, y: y - 29 }, { x: x + s * (23 + 3 * throb), y: y - 33 - 3 * throb }],
      tint(MATHC.pain), alpha * (0.5 + 0.5 * throb), 2);
  }
}

/** Integration by parts: the two bounds cutting a slab out of the graph, with their brackets. */
export function drawSection(g: G, tint: MathColorFn, x0: number, x1: number, top: number, bottom: number, t: number, alpha: number): void {
  g.fillStyle(tint(MATHC.gold), alpha * 0.06);
  g.fillRect(x0, top, x1 - x0, bottom - top);
  for (const [x, s] of [[x0, 1], [x1, -1]] as const) {
    g.fillStyle(tint(MATHC.gold), alpha * (0.12 + 0.05 * Math.sin(t * 5)));
    g.fillRect(x - 11, top, 22, bottom - top);
    chalkLine(g, x, top, x, bottom, tint(MATHC.gold), alpha * 0.95, 3);
    // Bracket feet, and rungs sliding along the bound: this is what drags at whoever crosses.
    chalkLine(g, x, top + 5, x + s * 14, top + 5, tint(MATHC.gold), alpha, 3);
    chalkLine(g, x, bottom - 5, x + s * 14, bottom - 5, tint(MATHC.gold), alpha, 3);
    g.lineStyle(1.5, tint(MATHC.chalk), alpha * 0.5);
    for (let y = top + ((t * 34) % 26); y < bottom; y += 26) g.lineBetween(x - 6, y + 4, x + 6, y - 4);
  }
}

/** Tangent: a straight chalk line torn off the curve, flying side-on with its own afterimages. */
export function drawTangent(g: G, tint: MathColorFn, x: number, y: number, slope: number, half: number, dir: number, t: number, alpha: number): void {
  const ex = Math.cos(slope) * half;
  const ey = Math.sin(slope) * half;
  for (let i = 3; i >= 1; i--) {
    const bx = x - Math.cos(dir) * i * 11;
    const by = y - Math.sin(dir) * i * 11;
    g.lineStyle(3, tint(MATHC.graph), alpha * 0.32 / i);
    g.lineBetween(bx - ex, by - ey, bx + ex, by + ey);
  }
  chalkLine(g, x - ex, y - ey, x + ex, y + ey, tint(MATHC.graphHot), alpha, 4);
  g.fillStyle(tint(MATHC.graphHot), alpha);
  for (const s of [-1, 1]) {
    const tx = x + ex * s;
    const ty = y + ey * s;
    const a = slope + (s < 0 ? Math.PI : 0);
    g.fillTriangle(tx + Math.cos(a) * 11, ty + Math.sin(a) * 11, tx - Math.sin(a) * 6, ty + Math.cos(a) * 6, tx + Math.sin(a) * 6, ty - Math.cos(a) * 6);
  }
  g.fillStyle(tint(MATHC.chalk), alpha * (0.7 + 0.3 * Math.sin(t * 20)));
  g.fillCircle(x, y, 4);
}

/** A critical point about to go: gold rings and a level mark over the ordinary fuse. */
export function drawCriticalMark(g: G, tint: MathColorFn, x: number, y: number, r: number, k: number, t: number): void {
  g.lineStyle(3, tint(MATHC.gold), 0.6 + 0.4 * k);
  g.strokeCircle(x, y, r * (1 + 0.03 * Math.sin(t * 16)));
  g.lineStyle(1.5, tint(MATHC.gold), 0.6);
  g.strokeCircle(x, y, r * 0.72);
  chalkLine(g, x - r * 0.72, y, x + r * 0.72, y, tint(MATHC.gold), 0.9, 3);
  for (let i = 0; i < 4; i++) {
    const a = t * 1.4 + (i / 4) * TAU;
    g.fillStyle(tint(MATHC.gold), 0.9);
    g.fillTriangle(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12), x + Math.cos(a + 0.09) * (r + 6), y + Math.sin(a + 0.09) * (r + 6), x + Math.cos(a - 0.09) * (r + 6), y + Math.sin(a - 0.09) * (r + 6));
  }
}

/** The axes of the board, with tick marks, through `(cx, cy)`. */
export function drawAxes(g: G, tint: MathColorFn, b: Phaser.Geom.Rectangle, cx: number, cy: number, alpha: number): void {
  const c = tint(MATHC.chalkDim);
  g.lineStyle(1, c, alpha * 0.5);
  g.lineBetween(b.left + 6, cy, b.right - 6, cy);
  g.lineBetween(cx, b.top + 6, cx, b.bottom - 6);
  g.lineStyle(1, c, alpha * 0.4);
  for (let x = cx % 60; x < b.right; x += 60) if (x > b.left + 6) g.lineBetween(x, cy - 3, x, cy + 3);
  for (let y = cy % 60; y < b.bottom; y += 60) if (y > b.top + 6) g.lineBetween(cx - 3, y, cx + 3, y);
  // Arrowheads.
  g.fillStyle(c, alpha * 0.55);
  g.fillTriangle(b.right - 4, cy, b.right - 12, cy - 4, b.right - 12, cy + 4);
  g.fillTriangle(cx, b.top + 4, cx - 4, b.top + 12, cx + 4, b.top + 12);
}

/** The live graph: a glowing chalk curve with motes running along it. */
export function drawGraph(g: G, tint: MathColorFn, pts: { x: number; y: number }[], t: number, alpha: number, hot = 0): void {
  chalkPath(g, pts, tint(hot > 0.5 ? MATHC.graphHot : MATHC.graph), alpha * (0.55 + 0.45 * hot), 2 + hot * 1.5);
  if (pts.length < 2) return;
  for (let i = 0; i < 5; i++) {
    const f = ((t * 0.12 + i / 5) % 1) * (pts.length - 1);
    const a = pts[Math.floor(f)];
    const b2 = pts[Math.min(pts.length - 1, Math.floor(f) + 1)];
    const k = f - Math.floor(f);
    g.fillStyle(tint(MATHC.graphHot), alpha * 0.8);
    g.fillCircle(a.x + (b2.x - a.x) * k, a.y + (b2.y - a.y) * k, 2);
  }
}

/**
 * Rate of Pain: everything between the curve and the floor, flooded red, hatched like a shaded
 * integral, with a bright edge on the curve and a pulse climbing the hatch. `fade` 0..1.
 */
export function drawPainRegion(g: G, tint: MathColorFn, pts: { x: number; y: number }[], bottom: number, t: number, fade: number): void {
  if (pts.length < 2 || fade <= 0.01) return;
  const pulse = 0.5 + 0.5 * Math.sin(t * 7);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (a.y >= bottom && b.y >= bottom) continue;
    g.fillStyle(tint(MATHC.painDeep), fade * 0.34);
    g.fillPoints([
      new Phaser.Math.Vector2(a.x, Math.min(a.y, bottom)), new Phaser.Math.Vector2(b.x, Math.min(b.y, bottom)),
      new Phaser.Math.Vector2(b.x, bottom), new Phaser.Math.Vector2(a.x, bottom),
    ], true);
  }
  // Riemann hatching: a bar under every few samples, breathing.
  g.lineStyle(1.5, tint(MATHC.pain), fade * (0.3 + 0.25 * pulse));
  for (let i = 0; i < pts.length; i += 2) {
    const p = pts[i];
    if (p.y < bottom) g.lineBetween(p.x, Math.min(p.y, bottom), p.x, bottom);
  }
  // A pulse of heat rising off the floor.
  const rise = (t * 0.9) % 1;
  g.lineStyle(2, tint(MATHC.painHot), fade * 0.35 * (1 - rise));
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const ya = bottom - (bottom - a.y) * rise;
    const yb = bottom - (bottom - b.y) * rise;
    if (a.y < bottom && b.y < bottom) g.lineBetween(a.x, ya, b.x, yb);
  }
  chalkPath(g, pts, tint(MATHC.pain), fade * (0.75 + 0.25 * pulse), 3);
}

/** A cluster bomb on its fuse: a chalk circle closing on a ticking core. `t` 0..1 through the fuse. */
export function drawFuse(g: G, tint: MathColorFn, x: number, y: number, r: number, t: number, clock: number): void {
  g.fillStyle(tint(MATHC.pain), 0.1 + 0.16 * t);
  g.fillCircle(x, y, r);
  g.lineStyle(1.5, tint(MATHC.pain), 0.55 + 0.4 * t);
  g.strokeCircle(x, y, r);
  g.lineStyle(2, tint(MATHC.painHot), 0.9);
  g.strokeCircle(x, y, r * (1 - t) + 3);
  // Cross-hairs chalked through it.
  g.lineStyle(1, tint(MATHC.chalk), 0.35 + 0.3 * t);
  g.lineBetween(x - r, y, x + r, y);
  g.lineBetween(x, y - r, x, y + r);
  g.fillStyle(tint(Math.sin(clock * 30) > 0 ? MATHC.painHot : MATHC.chalk), 0.95);
  g.fillCircle(x, y, 3.2 + 2 * t);
}

// ── MathFx ───────────────────────────────────────────────────────────────────

export class MathFx extends FxBase {
  /** A problem solved: the answer rings out and a pillar rises where it will stand. */
  solved(x: number, y: number): void {
    this.anim(8.6, 360, (g, t) => {
      const e = easeOut(t);
      g.lineStyle(2.5 * (1 - t), this.tint(MATHC.graphHot), 1 - t);
      g.strokeCircle(x, y, 8 + e * 30);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.4;
        chalkLine(g, x + Math.cos(a) * (10 + e * 16), y + Math.sin(a) * (10 + e * 16),
          x + Math.cos(a) * (16 + e * 30), y + Math.sin(a) * (16 + e * 30), this.tint(MATHC.chalk), 1 - t, 1.5);
      }
      g.fillStyle(this.tint(MATHC.graphHot), (1 - t) * 0.5);
      g.fillEllipse(x, y + 4, 24 * (1 - e * 0.4), 8);
    });
  }

  /** A wrong answer: the slate is struck through. */
  wrong(x: number, y: number): void {
    this.anim(30, 300, (g, t) => {
      const s = 12 + 4 * easeOut(t);
      chalkLine(g, x - s, y - s * 0.6, x + s, y + s * 0.6, this.tint(MATHC.pain), 1 - t, 2.5);
      chalkLine(g, x - s, y + s * 0.6, x + s, y - s * 0.6, this.tint(MATHC.pain), 1 - t, 2.5);
    });
  }

  /** A pillar leaves: a dust ring where it stood and a streak down its line. */
  launch(x: number, y: number, ang: number): void {
    this.anim(4, 300, (g, t) => {
      const e = easeOut(t);
      g.lineStyle(2 * (1 - t), this.tint(MATHC.chalkDim), 0.8 * (1 - t));
      g.strokeEllipse(x, y, 14 + e * 18, 6 + e * 8);
      chalkLine(g, x, y, x + Math.cos(ang) * 70 * e, y + Math.sin(ang) * 70 * e, this.tint(MATHC.graphHot), (1 - t) * 0.8, 3);
    });
  }

  /** A pillar lands on someone: slabs of slate, loose digits, a hard white crack. */
  pillarHit(x: number, y: number, ang: number, ablaze = false): void {
    this.flashIn(x, y, ablaze ? 22 : 13, ablaze ? MATHC.fireHot : MATHC.chalk, ablaze ? MATHC.fire : MATHC.graph, 9);
    const bits = Array.from({ length: 9 }, (_, i) => ({
      a: ang + (Math.random() - 0.5) * 2.2, v: 50 + Math.random() * 90, d: (i * 3 + 1) % 10, s: 5 + Math.random() * 4,
    }));
    this.anim(9, 460, (g, t) => {
      const e = easeOut(t);
      g.lineStyle(3 * (1 - t), this.tint(MATHC.graphHot), 1 - t);
      g.strokeCircle(x, y, 10 + e * 46);
      for (const b of bits) {
        const px = x + Math.cos(b.a) * b.v * e;
        const py = y + Math.sin(b.a) * b.v * e + 30 * t * t;
        if (b.d % 2) chalkDigit(g, b.d, px, py, b.s * 1.6, this.tint(MATHC.chalk), 1 - t);
        else {
          g.fillStyle(this.tint(MATHC.slateLit), 1 - t);
          g.fillRect(px - b.s / 2, py - b.s / 2, b.s, b.s * 0.7);
        }
      }
    });
  }

  /** A tangent slamming into someone: a chalk line snapping across them, splinters along its path. */
  tangentHit(x: number, y: number, slope: number, dir: number): void {
    this.flashIn(x, y, 18, MATHC.chalk, MATHC.graph, 9);
    this.anim(9, 380, (g, t) => {
      const e = easeOut(t);
      const l = 34 + 40 * e;
      chalkLine(g, x - Math.cos(slope) * l, y - Math.sin(slope) * l, x + Math.cos(slope) * l, y + Math.sin(slope) * l, this.tint(MATHC.graphHot), 1 - t, 4 * (1 - t) + 1);
      for (let i = -2; i <= 2; i++) {
        const a = dir + i * 0.3;
        chalkLine(g, x + Math.cos(a) * 20 * e, y + Math.sin(a) * 20 * e, x + Math.cos(a) * (26 + 44 * e), y + Math.sin(a) * (26 + 44 * e), this.tint(MATHC.chalk), 1 - t, 2);
      }
    });
  }

  /** The bounds of Integration by parts slamming down. */
  bounds(x0: number, x1: number, b: Phaser.Geom.Rectangle): void {
    this.anim(8.9, 420, (g, t) => {
      const e = easeOut(Math.min(1, t * 2));
      for (const x of [x0, x1]) {
        chalkLine(g, x, b.top, x, b.top + b.height * e, this.tint(MATHC.chalk), 1 - t, 6 * (1 - t) + 1);
        g.fillStyle(this.tint(MATHC.gold), 0.5 * (1 - t));
        g.fillEllipse(x, b.top + b.height * e, 60 * e, 16);
      }
    });
  }

  /** The end of a pillar's flight against a wall. */
  pillarCrumble(x: number, y: number): void {
    this.anim(8, 320, (g, t) => {
      const e = easeOut(t);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.3;
        g.fillStyle(this.tint(i % 2 ? MATHC.slate : MATHC.chalkDim), 1 - t);
        g.fillRect(x + Math.cos(a) * 26 * e - 3, y + Math.sin(a) * 26 * e - 2 + 20 * t * t, 6, 4);
      }
    });
  }

  /** Integrate / Derivitize: a bar of light sweeps the board as the curve is rewritten. */
  rewrite(b: Phaser.Geom.Rectangle, up: boolean): void {
    this.anim(3.4, 420, (g, t) => {
      const x = up ? b.left + b.width * t : b.right - b.width * t;
      g.fillStyle(this.tint(up ? MATHC.graphHot : MATHC.gold), 0.22 * (1 - t));
      g.fillRect(x - 26, b.top, 52, b.height);
      g.lineStyle(2, this.tint(MATHC.chalk), 0.7 * (1 - t));
      g.lineBetween(x, b.top, x, b.bottom);
    });
  }

  /** The old curve shattering, a breath before its bombs go off. */
  curveShatter(pts: { x: number; y: number }[]): void {
    const shards = pts.filter((_, i) => i % 2 === 0).map((p) => ({ ...p, a: Math.random() * TAU, v: 18 + Math.random() * 36 }));
    this.anim(3.5, 520, (g, t) => {
      const e = easeOut(t);
      for (const s of shards) {
        const x = s.x + Math.cos(s.a) * s.v * e;
        const y = s.y + Math.sin(s.a) * s.v * e;
        chalkLine(g, x - Math.cos(s.a + 1) * 7, y - Math.sin(s.a + 1) * 7, x + Math.cos(s.a + 1) * 7, y + Math.sin(s.a + 1) * 7,
          this.tint(MATHC.gold), 1 - t, 2);
      }
    });
  }

  /** A cluster bomb going off: flash, lobes, shockwaves, digit shrapnel, chalk dust, a scorch. */
  blast(x: number, y: number, r: number, big: boolean): void {
    this.flashIn(x, y, r * 0.55, MATHC.chalk, MATHC.pain, 9.2);
    const lobes = Array.from({ length: big ? 7 : 4 }, (_, i) => ({ a: (i / (big ? 7 : 4)) * TAU + Math.random(), d: r * (0.3 + Math.random() * 0.3), s: r * (0.3 + Math.random() * 0.2) }));
    const bits = Array.from({ length: big ? 10 : 5 }, () => ({ a: Math.random() * TAU, v: r * (0.8 + Math.random() * 0.9), d: Math.floor(Math.random() * 10) }));
    // The scorch: a chalk-smudged ring that lingers.
    this.anim(3.2, big ? 1400 : 800, (g, t) => {
      g.fillStyle(this.tint(MATHC.ink), 0.3 * (1 - t));
      g.fillCircle(x, y, r * 0.8);
      g.lineStyle(1.2, this.tint(MATHC.chalkDim), 0.3 * (1 - t));
      g.strokeCircle(x, y, r * 0.8);
    });
    this.anim(9, big ? 520 : 380, (g, t) => {
      const e = easeOut(t);
      for (const l of lobes) {
        g.fillStyle(this.tint(t < 0.35 ? MATHC.painHot : MATHC.pain), (1 - t) * 0.75);
        g.fillCircle(x + Math.cos(l.a) * l.d * e, y + Math.sin(l.a) * l.d * e, l.s * (0.6 + e * 0.7));
      }
      g.lineStyle(3.5 * (1 - t), this.tint(MATHC.chalk), 1 - t);
      g.strokeCircle(x, y, r * (0.3 + e * 0.75));
      if (big) {
        g.lineStyle(2 * (1 - t), this.tint(MATHC.gold), (1 - t) * 0.8);
        g.strokeCircle(x, y, r * (0.1 + e * 1.05));
      }
      for (const b of bits) {
        chalkDigit(g, b.d, x + Math.cos(b.a) * b.v * e, y + Math.sin(b.a) * b.v * e + 24 * t * t, big ? 11 : 8, this.tint(MATHC.chalk), 1 - t);
      }
      // Chalk dust hanging.
      g.fillStyle(this.tint(MATHC.chalkDim), 0.2 * (1 - t));
      g.fillCircle(x, y - 10 * t, r * (0.5 + 0.4 * e));
    });
  }

  /** Rate of Pain ticking on someone under the curve. */
  painTick(x: number, y: number): void {
    this.anim(8.8, 240, (g, t) => {
      chalkLine(g, x - 10, y + 14 - 26 * t, x + 10, y + 14 - 26 * t, this.tint(MATHC.pain), (1 - t) * 0.9, 2);
      g.fillStyle(this.tint(MATHC.painHot), (1 - t) * 0.35);
      g.fillCircle(x, y, 16 + 6 * t);
    });
  }

  /** A failed problem lands on its victim: a red mark struck down through them. */
  failStrike(x: number, y: number, weight: number): void {
    this.flashIn(x, y, 20 + weight * 5, MATHC.painHot, MATHC.pain, 9.4);
    this.anim(9.4, 520, (g, t) => {
      const e = easeOut(t);
      const s = 22 + weight * 5;
      chalkLine(g, x - s, y - s, x + s, y + s, this.tint(MATHC.pain), 1 - t, 4);
      chalkLine(g, x - s, y + s, x + s, y - s, this.tint(MATHC.pain), 1 - t, 4);
      g.lineStyle(3 * (1 - t), this.tint(MATHC.painHot), 1 - t);
      g.strokeCircle(x, y, s * (0.6 + e * 1.3));
      for (let i = 0; i <= weight; i++) {
        g.lineStyle(1.5, this.tint(MATHC.pain), (1 - t) * 0.6);
        g.strokeCircle(x, y, s * (1 + e * 1.6) + i * 9);
      }
    });
  }

  /** A problem answered right: a tick, in chalk. */
  passTick(x: number, y: number): void {
    this.anim(9.4, 420, (g, t) => {
      const a = 1 - t;
      const lift = 10 * easeOut(t);
      chalkLine(g, x - 10, y - lift, x - 3, y + 8 - lift, this.tint(MATHC.graph), a, 3);
      chalkLine(g, x - 3, y + 8 - lift, x + 12, y - 12 - lift, this.tint(MATHC.graph), a, 3);
    });
  }
}

// ── MathAvatar ───────────────────────────────────────────────────────────────

const MATH_AVATAR: AvatarSpec = {
  hands: [
    { r: 9.5, color: MATHC.graph, alpha: 0.16 },
    { r: 6.6, color: MATHC.slate, alpha: 1 },
    { r: 5, color: MATHC.slateLit, alpha: 1 },
    { r: 1.7, color: MATHC.chalk, alpha: 0.9, ox: -1.6, oy: -1.8 },
  ],
  eyeWhite: MATHC.chalk,
  eyePupil: MATHC.ink,
};

/**
 * The scholar: a slate-green orb in a mortarboard, a stick of chalk in its right hand and a
 * faint equals sign chalked on its cheek. Solved pillars light the tassel.
 */
export class MathAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = mathMaster;
  protected formPower(): number { return Math.max(this.stock, this.spark); }
  /** 0..1 — how full the pillar ring is; warms the glow and swings the tassel. */
  private stock = 0;
  /** 0..1 flash on a solve. */
  private spark = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, MATH_AVATAR);
  }

  setStock(v: number): void { this.stock = Phaser.Math.Clamp(v, 0, 1); }
  solve(): void { this.spark = 1; }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.spark = Math.max(0, this.spark - delta / 420);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (glow) => {
      glow.setRadius(on ? 13 : 9.5);
      glow.setFillStyle(this.tint(on ? MATHC.gold : MATHC.graph), on ? 0.36 : 0.16);
    });
    this.setEyeWhite(on ? MATHC.gold : MATHC.chalk);
  }

  protected drawGlow(g: G, x: number, y: number, a: number, alpha: number): void {
    void alpha;
    g.fillStyle(this.tint(MATHC.ink), a * 0.4);
    g.fillEllipse(x, y + 18, 46, 13);
    g.fillStyle(this.tint(MATHC.graph), a * (0.1 + 0.16 * this.stock + 0.3 * this.spark));
    g.fillCircle(x, y, 29 + 5 * this.stock);
    if (this.mastered) {
      g.lineStyle(1.5, this.tint(MATHC.gold), a * 0.6);
      g.strokeEllipse(x, y + 18, 58 + Math.sin(this.t * 2) * 3, 17);
      // The professor's gown: a wide, starry, gold-hemmed sweep behind the body.
      const sway = Math.sin(this.t * 2.6) * 3;
      const hem = [-31, -16, 0, 16, 31].map((dx, i) => new Phaser.Math.Vector2(x + dx + sway, y + 27 + (i % 2 ? 5 : 0)));
      g.fillStyle(this.tint(MATHC.robe), a);
      g.fillPoints([new Phaser.Math.Vector2(x - 17, y - 13), new Phaser.Math.Vector2(x + 17, y - 13), ...hem.slice().reverse()], true);
      chalkPath(g, hem, this.tint(MATHC.gold), a, 2);
      for (let i = 0; i < 6; i++) {
        g.fillStyle(this.tint(i % 2 ? MATHC.gold : MATHC.robeLit), a * (0.55 + 0.45 * Math.sin(this.t * 3 + i * 1.7)));
        g.fillCircle(x + (i % 2 ? 1 : -1) * (21 + (i % 3) * 3) + sway * 0.7, y + 4 + i * 3.4, 1.5);
      }
      // Loose sums in orbit.
      for (let i = 0; i < 6; i++) {
        const o = this.t * 0.9 + (i / 6) * TAU;
        chalkDigit(g, (i * 3 + 1) % 10, x + Math.cos(o) * 39, y + Math.sin(o) * 16 + 2, 9, this.tint(i % 2 ? MATHC.gold : MATHC.graphHot), a * (0.5 + 0.3 * Math.sin(o)));
      }
    }
  }

  /** A faint equals sign on the cheek, away from the eyes. */
  protected drawBody(g: G, x: number, y: number, a: number, alpha: number): void {
    void a;
    const c = this.tint(MATHC.chalkDim);
    g.lineStyle(1.3, c, alpha * 0.55);
    g.lineBetween(x - 4, y + 10, x + 4, y + 10);
    g.lineBetween(x - 4, y + 13, x + 4, y + 13);
  }

  /** The mortarboard with its tassel, and the chalk in the right hand. */
  protected drawExtras(g: G, x: number, y: number, a: number, alpha: number): void {
    void a;
    const top = y - 21;
    const trim = this.tint(this.mastered ? MATHC.gold : MATHC.chalkDim);
    // Skull cap.
    g.fillStyle(this.tint(MATHC.ink), alpha);
    g.fillRoundedRect(x - 11, top - 1, 22, 8, 3);
    g.lineStyle(1, trim, alpha * 0.8);
    g.lineBetween(x - 10, top + 6, x + 10, top + 6);
    // The board: a flat diamond seen from just above.
    const bw = this.mastered ? 21 : 19;
    g.fillStyle(this.tint(MATHC.board), alpha);
    g.fillPoints([
      new Phaser.Math.Vector2(x - bw, top - 3), new Phaser.Math.Vector2(x, top - 10),
      new Phaser.Math.Vector2(x + bw, top - 3), new Phaser.Math.Vector2(x, top + 3),
    ], true);
    g.lineStyle(1.3, this.tint(MATHC.slateLit), alpha);
    g.lineBetween(x - bw, top - 3, x, top - 10);
    g.lineBetween(x, top - 10, x + bw, top - 3);
    g.lineStyle(1, trim, alpha * 0.9);
    g.lineBetween(x - bw, top - 3, x, top + 3);
    g.lineBetween(x, top + 3, x + bw, top - 3);
    // Button and tassel — the tassel swings with the walk and brightens as pillars stack.
    const swing = Math.sin(this.t * 3.2) * (2 + 3 * this.stock);
    const tassel = this.tint(this.stock > 0.99 || this.mastered ? MATHC.gold : this.stock > 0 ? MATHC.graph : MATHC.chalkDim);
    g.fillStyle(tassel, alpha);
    g.fillCircle(x, top - 4, 2);
    g.lineStyle(1.4, tassel, alpha);
    g.lineBetween(x, top - 4, x + bw - 5, top - 2);
    g.lineBetween(x + bw - 5, top - 2, x + bw - 4 + swing, top + 9);
    g.fillTriangle(x + bw - 7 + swing, top + 14, x + bw - 1 + swing, top + 14, x + bw - 4 + swing, top + 8);
    if (this.mastered) {
      // A gilt laurel on the board.
      g.lineStyle(1.2, this.tint(MATHC.gold), alpha);
      g.strokeEllipse(x, top - 4, 16, 5);
    }
    // The chalk, held along the aim.
    const hx = this.armX[1];
    const hy = this.armY[1];
    const ang = this.hold ? this.holdAngle : this.facing;
    const cx = Math.cos(ang);
    const cy = Math.sin(ang);
    g.lineStyle(4.4, this.tint(MATHC.ink), alpha * 0.7);
    g.lineBetween(hx - cx * 3, hy - cy * 3, hx + cx * 12, hy + cy * 12);
    g.lineStyle(3, this.tint(MATHC.chalk), alpha);
    g.lineBetween(hx - cx * 2, hy - cy * 2, hx + cx * 11, hy + cy * 11);
    if (this.spark > 0.02) {
      g.fillStyle(this.tint(MATHC.graphHot), alpha * this.spark);
      g.fillCircle(hx + cx * 12, hy + cy * 12, 3 + 5 * this.spark);
    }
  }
}

// ── 42's cutscene ────────────────────────────────────────────────────────────

/** The blackboard that drops over the arena: ruled grid, a vortex of chalk rings, the caster's halo. */
export function drawCineBoard(g: G, tint: MathColorFn, v: Phaser.Geom.Rectangle, x: number, y: number, dark: number, t: number, surge: number): void {
  g.fillStyle(tint(MATHC.board), 0.9 * dark);
  g.fillRect(v.x - 80, v.y - 80, v.width + 160, v.height + 160);
  g.lineStyle(1, tint(MATHC.boardLit), 0.5 * dark);
  for (let gx = v.x + ((t * 20) % 48); gx < v.right; gx += 48) g.lineBetween(gx, v.y, gx, v.bottom);
  for (let gy = v.y + ((t * 14) % 48); gy < v.bottom; gy += 48) g.lineBetween(v.x, gy, v.right, gy);
  // Rings closing on the caster.
  for (let i = 0; i < 5; i++) {
    const f = 1 - ((t * 0.55 + i / 5) % 1);
    g.lineStyle(2, tint(i % 2 ? MATHC.graph : MATHC.chalk), dark * (1 - f) * 0.7);
    g.strokeCircle(x, y, 30 + f * 300);
  }
  // Spokes of chalk light.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + t * 0.5;
    chalkLine(g, x + Math.cos(a) * 44, y + Math.sin(a) * 44, x + Math.cos(a) * (120 + 160 * surge), y + Math.sin(a) * (120 + 160 * surge),
      tint(MATHC.graphHot), dark * (0.15 + 0.45 * surge), 2);
  }
  g.fillStyle(tint(MATHC.graphHot), dark * (0.12 + 0.5 * surge));
  g.fillCircle(x, y, 40 + 30 * surge);
}
