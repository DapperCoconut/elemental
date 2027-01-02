import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { illusionMaster } from './mastery/Looks3';

/**
 * Everything Illusion draws.
 *
 * The element's whole claim is that what you see is not where the danger is, so nothing here
 * is allowed to sit still and be trusted. Every primitive is built out of *two* passes that
 * disagree with each other by a few pixels — a bright one and a lagging ghost — because a
 * clean, single-pass shape reads as solid, and solid is exactly what Illusion never is.
 *
 * The three shapes at the bottom (square, star, rhombus) are the one exception: when a
 * Tesseract folds somebody into one of them, that shape has to be instantly, flatly legible
 * from across the arena, because it is telling the player their hitbox just grew.
 */

export type IllusionColorFn = ColorFn;

export const ILL = {
  /** The dark behind a fold — the colour of the space that isn't there. */
  voidDark: 0x160b26,
  voidDeep: 0x2a1147,
  /** The element colour. */
  violet: 0xb45cff,
  violetDim: 0x7a3bb5,
  magenta: 0xff4dd2,
  /** Crack Shot. The one genuinely solid thing the element throws. */
  crimson: 0xff3b4a,
  crimsonDeep: 0x8e1420,
  /** Tesseract — the fourth-dimensional read. */
  cyan: 0x4de8ff,
  cyanDeep: 0x156d84,
  /** Illusion Veil. */
  warp: 0x8a6cff,
  spark: 0xfff0ff,
  ghost: 0xd9c2ff,
  /** Mastery: the pale-gold edge of the spectrum halo and the orbiting mirrors' frames. */
  halo: 0xffe9a8,
};

/** The three things a Tesseract can fold somebody into. */
export type ShapeKind = 'square' | 'star' | 'rhombus';

export const SHAPE_LABEL: Record<ShapeKind, string> = {
  square: 'SQUARE', star: 'STAR', rhombus: 'RHOMBUS',
};

// ── Primitives ────────────────────────────────────────────────────────────

/**
 * Deterministic 0–1 noise. Anything that has to wobble the same way on every frame of its
 * life (a crack in the wall, a pane of warped space) carries a seed and asks this.
 */
export function jitter(seed: number, i: number): number {
  const v = Math.sin(seed * 91.3 + i * 271.9) * 39187.7351;
  return v - Math.floor(v);
}

/**
 * A fracture: the line a bullet leaves when it splits against something. Subdivided and
 * kicked sideways at each joint, then drawn twice — once hot and thin, once wide and dim —
 * so it reads as a split in the world rather than a drawn stroke.
 */
export function fracture(
  g: Phaser.GameObjects.Graphics,
  tint: IllusionColorFn,
  x0: number, y0: number, x1: number, y1: number,
  width: number, color: number, alpha: number, seed: number, chaos = 1,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const steps = Math.max(3, Math.min(11, Math.round(len / 26)));

  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Ends are pinned: a crack that doesn't start at the muzzle and finish at the target
    // stops being a line between two things and becomes decoration.
    const kick = i === 0 || i === steps ? 0 : (jitter(seed, i) - 0.5) * len * 0.09 * chaos;
    pts.push({ x: x0 + dx * t + nx * kick, y: y0 + dy * t + ny * kick });
  }

  g.lineStyle(width * 3, tint(color), alpha * 0.16);
  for (let i = 1; i < pts.length; i++) g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  g.lineStyle(width, tint(color), alpha * 0.9);
  for (let i = 1; i < pts.length; i++) g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  g.lineStyle(Math.max(1, width * 0.4), tint(ILL.spark), alpha);
  for (let i = 1; i < pts.length; i++) g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);

  // Splinters shed off the joints — the part that sells "this broke" over "this was drawn".
  for (let i = 1; i < pts.length - 1; i++) {
    if (jitter(seed, 40 + i) > 0.55) continue;
    const spur = 5 + jitter(seed, 60 + i) * 11;
    const side = jitter(seed, 80 + i) > 0.5 ? 1 : -1;
    g.lineStyle(Math.max(1, width * 0.5), tint(color), alpha * 0.6);
    g.lineBetween(pts[i].x, pts[i].y, pts[i].x + nx * spur * side, pts[i].y + ny * spur * side);
  }
}

/**
 * The Illusion Veil: a slab of space that has come loose. Drawn as a stack of scanlines each
 * slid a different distance along the pane — the classic "the picture behind this is sheared"
 * read — inside a bright rim with corner ticks so its edges are unambiguous, because a player
 * needs to know exactly where their own shot will start bending.
 */
export function warpPane(
  g: Phaser.GameObjects.Graphics,
  tint: IllusionColorFn,
  cx: number, cy: number, ang: number,
  halfLen: number, halfThick: number,
  t: number, alpha: number, seed: number,
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  // Along the pane's length, and across its thickness.
  const lx = ca; const ly = sa;
  const tx = -sa; const ty = ca;

  const corner = (u: number, v: number) =>
    new Phaser.Geom.Point(cx + lx * u + tx * v, cy + ly * u + ty * v);

  // The body: dim, so what shows through it still reads.
  g.fillStyle(tint(ILL.voidDeep), alpha * 0.3);
  g.fillPoints([
    corner(-halfLen, -halfThick), corner(halfLen, -halfThick),
    corner(halfLen, halfThick), corner(-halfLen, halfThick),
  ], true);

  // Sheared scanlines. Each slides on its own phase, so the whole pane crawls.
  const lines = 11;
  for (let i = 0; i < lines; i++) {
    const v = -halfThick + (halfThick * 2) * ((i + 0.5) / lines);
    const phase = t * (1.4 + jitter(seed, i) * 2.2) + jitter(seed, 30 + i) * TAU;
    const slide = Math.sin(phase) * halfLen * 0.24;
    const w = halfLen * (0.36 + jitter(seed, 60 + i) * 0.5);
    const a0 = Phaser.Math.Clamp(slide - w, -halfLen, halfLen);
    const a1 = Phaser.Math.Clamp(slide + w, -halfLen, halfLen);
    if (a1 - a0 < 2) continue;
    g.lineStyle(Math.max(1.4, (halfThick * 2) / lines - 0.6), tint(i % 3 === 0 ? ILL.magenta : ILL.warp),
      alpha * (0.24 + 0.3 * Math.abs(Math.sin(phase))));
    const p0 = corner(a0, v);
    const p1 = corner(a1, v);
    g.lineBetween(p0.x, p0.y, p1.x, p1.y);
  }

  // Rim + corner ticks.
  g.lineStyle(2, tint(ILL.warp), alpha * 0.85);
  const c0 = corner(-halfLen, -halfThick);
  const c1 = corner(halfLen, -halfThick);
  const c2 = corner(halfLen, halfThick);
  const c3 = corner(-halfLen, halfThick);
  g.lineBetween(c0.x, c0.y, c1.x, c1.y);
  g.lineBetween(c2.x, c2.y, c3.x, c3.y);
  g.lineStyle(2.4, tint(ILL.spark), alpha * 0.9);
  const tick = Math.min(14, halfLen * 0.24);
  for (const [c, dir] of [[c0, 1], [c1, -1], [c2, -1], [c3, 1]] as [Phaser.Geom.Point, number][]) {
    g.lineBetween(c.x, c.y, c.x + lx * tick * dir, c.y + ly * tick * dir);
  }
}

/**
 * A tesseract — a 4-cube, drawn the only way a 2D screen can honestly draw one: an outer
 * square, an inner square turning the other way, and struts joining their corners. The two
 * squares counter-rotate, which is what makes the strut cage appear to turn inside out.
 */
export function tesseract(
  g: Phaser.GameObjects.Graphics,
  tint: IllusionColorFn,
  x: number, y: number, size: number, spin: number, alpha: number,
  color = ILL.cyan,
): void {
  const outer: Phaser.Geom.Point[] = [];
  const inner: Phaser.Geom.Point[] = [];
  // The inner cube breathes, so the projection never settles into a static logo.
  const innerScale = 0.44 + 0.1 * Math.sin(spin * 2.3);
  for (let i = 0; i < 4; i++) {
    const ao = spin + (i / 4) * TAU + Math.PI / 4;
    const ai = -spin * 1.7 + (i / 4) * TAU + Math.PI / 4;
    outer.push(new Phaser.Geom.Point(x + Math.cos(ao) * size, y + Math.sin(ao) * size));
    inner.push(new Phaser.Geom.Point(x + Math.cos(ai) * size * innerScale, y + Math.sin(ai) * size * innerScale));
  }

  // The hollow behind it: without this the cage floats on the arena floor instead of in it.
  g.fillStyle(tint(ILL.voidDark), alpha * 0.55);
  g.fillPoints(outer, true);

  g.lineStyle(1.4, tint(color), alpha * 0.5);
  for (let i = 0; i < 4; i++) g.lineBetween(outer[i].x, outer[i].y, inner[i].x, inner[i].y);
  g.lineStyle(2.2, tint(color), alpha * 0.95);
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    g.lineBetween(outer[i].x, outer[i].y, outer[n].x, outer[n].y);
  }
  g.lineStyle(2, tint(ILL.spark), alpha * 0.9);
  for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    g.lineBetween(inner[i].x, inner[i].y, inner[n].x, inner[n].y);
  }
  for (const p of outer) { g.fillStyle(tint(color), alpha); g.fillCircle(p.x, p.y, 2); }
  g.fillStyle(tint(ILL.spark), alpha * 0.8);
  g.fillCircle(x, y, size * 0.13);
}

/** The corner set for one of the three fold-shapes, at radius `r` about (x, y). */
export function shapePoints(kind: ShapeKind, x: number, y: number, r: number, spin = 0): Phaser.Geom.Point[] {
  const pts: Phaser.Geom.Point[] = [];
  if (kind === 'square') {
    for (let i = 0; i < 4; i++) {
      const a = spin + Math.PI / 4 + (i / 4) * TAU;
      pts.push(new Phaser.Geom.Point(x + Math.cos(a) * r, y + Math.sin(a) * r));
    }
  } else if (kind === 'rhombus') {
    for (let i = 0; i < 4; i++) {
      const a = spin + (i / 4) * TAU;
      // Tall and narrow — a rhombus that isn't obviously *not* a square from a distance.
      pts.push(new Phaser.Geom.Point(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 1.12));
    }
  } else {
    for (let i = 0; i < 10; i++) {
      const a = spin - Math.PI / 2 + (i / 10) * TAU;
      const rr = i % 2 === 0 ? r : r * 0.44;
      pts.push(new Phaser.Geom.Point(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
    }
  }
  return pts;
}

/** A fold-shape drawn as a body: filled dark, rimmed bright, with a second ghost behind it. */
export function shapeBody(
  g: Phaser.GameObjects.Graphics,
  tint: IllusionColorFn,
  kind: ShapeKind,
  x: number, y: number, r: number, spin: number, alpha: number, color = ILL.violet,
): void {
  const ghost = shapePoints(kind, x + Math.cos(spin * 2) * 3, y + Math.sin(spin * 2) * 3, r * 1.1, spin * 0.6);
  g.fillStyle(tint(ILL.magenta), alpha * 0.16);
  g.fillPoints(ghost, true);

  const pts = shapePoints(kind, x, y, r, spin);
  g.fillStyle(tint(ILL.voidDeep), alpha * 0.92);
  g.fillPoints(pts, true);
  g.lineStyle(2.6, tint(color), alpha);
  g.strokePoints(pts, true, true);
  g.lineStyle(1.2, tint(ILL.spark), alpha * 0.75);
  g.strokePoints(shapePoints(kind, x, y, r * 0.74, spin), true, true);
}

/** The theatre mask over the artist's face — and the thing an afterimage is a copy of. */
export function harlequinMask(
  g: Phaser.GameObjects.Graphics,
  tint: IllusionColorFn,
  x: number, y: number, s: number, alpha: number, color = ILL.violet,
): void {
  const brow = y - s * 0.1;
  const face = [
    new Phaser.Geom.Point(x, y - s),
    new Phaser.Geom.Point(x + s * 0.78, brow),
    new Phaser.Geom.Point(x, y + s),
    new Phaser.Geom.Point(x - s * 0.78, brow),
  ];
  g.fillStyle(tint(ILL.voidDark), alpha * 0.9);
  g.fillPoints(face, true);
  g.lineStyle(1.6, tint(color), alpha);
  g.strokePoints(face, true, true);
  // Two slits where eyes would be, and a split down the middle: half lit, half not.
  g.fillStyle(tint(ILL.spark), alpha * 0.9);
  g.fillEllipse(x - s * 0.3, y - s * 0.16, s * 0.34, s * 0.18);
  g.fillEllipse(x + s * 0.3, y - s * 0.16, s * 0.34, s * 0.18);
  g.fillStyle(tint(ILL.magenta), alpha * 0.28);
  g.fillPoints([face[0], face[1], face[2]], true);
}

/**
 * Phantom (R+): the understudy left standing where the illusionist was. Deliberately the one
 * thing this element draws that *is* a figure — a recognisable body, in a colour nothing else
 * here uses, so the moment it appears there is no question about what it is a copy of. It
 * winds tighter as its fuse burns: the ring closes, the seams pull inward, the mask brightens.
 */
export function phantomFigure(
  g: Phaser.GameObjects.Graphics,
  tint: IllusionColorFn,
  x: number, y: number, t: number, charge: number, alpha: number, seed: number,
): void {
  // Charge runs 0 → 1 over the fuse. Everything below reads off it.
  const wind = easeIn(charge);
  const r = 21 * (1 - wind * 0.14);

  g.fillStyle(tint(ILL.crimsonDeep), alpha * (0.36 + wind * 0.3));
  g.fillCircle(x, y, r + 3 + Math.sin(t * 5) * 1.2);
  g.lineStyle(2, tint(ILL.crimson), alpha * (0.6 + wind * 0.4));
  g.strokeCircle(x, y, r);

  // Seams running in from outside the body: the space around it being pulled in.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + seed * 0.01 + t * 0.6;
    const outer = 46 * (1 - wind * 0.72);
    fracture(g, tint, x + Math.cos(a) * outer, y + Math.sin(a) * outer,
      x + Math.cos(a) * r, y + Math.sin(a) * r, 1.5, ILL.crimson, alpha * (0.3 + wind * 0.5),
      seed + i, 1.5);
  }

  harlequinMask(g, tint, x, y - 2, 8.5, alpha * (0.7 + wind * 0.3), ILL.crimson);

  // The fuse itself: a ring closing onto the body.
  const fuse = 52 - wind * 30;
  g.lineStyle(2.4, tint(ILL.spark), alpha * (0.35 + wind * 0.55));
  const steps = 22;
  let px = 0;
  let py = 0;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TAU;
    const rr = fuse * (1 + (jitter(seed, i) - 0.5) * 0.1);
    const cx = x + Math.cos(a) * rr;
    const cy = y + Math.sin(a) * rr;
    if (i > 0 && jitter(seed, 50 + i) > 0.22) g.lineBetween(px, py, cx, cy);
    px = cx;
    py = cy;
  }
}

/**
 * Mind-Boggle (F+): the wedge of exposed geometry hanging off a folded body. Drawn as a
 * hatched cone with a bright bead at the apex, because the player has to be able to read
 * *which side* of a spinning shape they are supposed to be standing on, at a glance, while
 * the shape is turning and both of them are moving.
 */
export function weakCone(
  g: Phaser.GameObjects.Graphics,
  tint: IllusionColorFn,
  x: number, y: number, ang: number, half: number, reach: number, alpha: number, t: number,
): void {
  const pulse = 0.75 + 0.25 * Math.sin(t * 6);
  const rim: Phaser.Geom.Point[] = [new Phaser.Geom.Point(x, y)];
  const arcSteps = 7;
  for (let i = 0; i <= arcSteps; i++) {
    const a = ang - half + (half * 2) * (i / arcSteps);
    rim.push(new Phaser.Geom.Point(x + Math.cos(a) * reach, y + Math.sin(a) * reach));
  }
  g.fillStyle(tint(ILL.crimson), alpha * 0.2 * pulse);
  g.fillPoints(rim, true);

  // Hatching across the wedge — the tell that this patch of them is unfinished.
  for (let i = 1; i < 5; i++) {
    const d = reach * (i / 5);
    const a0 = ang - half;
    const a1 = ang + half;
    g.lineStyle(1.2, tint(ILL.crimson), alpha * 0.5 * pulse);
    g.lineBetween(x + Math.cos(a0) * d, y + Math.sin(a0) * d,
      x + Math.cos(a1) * d, y + Math.sin(a1) * d);
  }

  g.lineStyle(1.8, tint(ILL.crimson), alpha * 0.9);
  g.lineBetween(x, y, x + Math.cos(ang - half) * reach, y + Math.sin(ang - half) * reach);
  g.lineBetween(x, y, x + Math.cos(ang + half) * reach, y + Math.sin(ang + half) * reach);
  g.lineStyle(2.2, tint(ILL.spark), alpha * pulse);
  g.lineBetween(x + Math.cos(ang) * reach * 0.55, y + Math.sin(ang) * reach * 0.55,
    x + Math.cos(ang) * reach, y + Math.sin(ang) * reach);
  g.fillStyle(tint(ILL.spark), alpha * pulse);
  g.fillCircle(x + Math.cos(ang) * reach, y + Math.sin(ang) * reach, 2.6);
}

/**
 * Reality Shift (mastery passive): one of the four doorways standing against the walls.
 *
 * Drawn as a freestanding arch rather than a hole in the floor, because the thing a player
 * has to read at a glance is *which side of it they are about to walk through*. The interior
 * is a stack of horizontal slices each slid a different way — the same shear the Veil uses,
 * turned ninety degrees and run vertically, so the two read as the same magic.
 *
 * `charge` runs 0 → 1 as the owner approaches: the arch brightens and the slices speed up, so
 * walking into one never happens by surprise.
 */
export function gateway(
  g: Phaser.GameObjects.Graphics,
  tint: IllusionColorFn,
  x: number, y: number, inward: number,
  halfW: number, halfH: number,
  t: number, alpha: number, charge: number, seed: number,
): void {
  const ca = Math.cos(inward);
  const sa = Math.sin(inward);
  // The arch stands across the direction it faces: its width runs along the wall.
  const wx = -sa;
  const wy = ca;
  const hot = 0.35 + charge * 0.65;

  const corner = (u: number, v: number): Phaser.Geom.Point =>
    new Phaser.Geom.Point(x + wx * u + ca * v, y + wy * u + sa * v);

  // The dark mouth first, so every slice below sits inside something.
  g.fillStyle(tint(ILL.voidDark), alpha * (0.55 + charge * 0.3));
  g.fillPoints([corner(-halfW, -halfH), corner(halfW, -halfH), corner(halfW, halfH), corner(-halfW, halfH)], true);

  // Sheared slices: the picture on the far side, arriving out of order.
  const slices = 9;
  for (let i = 0; i < slices; i++) {
    const f = i / (slices - 1);
    const u0 = -halfW + halfW * 2 * f;
    const slide = Math.sin(t * (1.6 + charge * 2.4) + i * 1.9 + seed) * halfH * 0.55;
    const thick = (halfW * 2) / slices;
    const col = i % 3 === 0 ? ILL.magenta : i % 3 === 1 ? ILL.warp : ILL.cyan;
    g.fillStyle(tint(col), alpha * (0.1 + 0.16 * hot) * (0.5 + jitter(seed, i) * 0.5));
    g.fillPoints([
      corner(u0, -halfH * 0.9 + slide), corner(u0 + thick * 0.82, -halfH * 0.9 + slide),
      corner(u0 + thick * 0.82, halfH * 0.9 + slide * 0.4), corner(u0, halfH * 0.9 + slide * 0.4),
    ], true);
  }

  // Rim. Two passes — a wide dim one and a thin hot one — like everything else here.
  const rim = [corner(-halfW, -halfH), corner(halfW, -halfH), corner(halfW, halfH), corner(-halfW, halfH)];
  g.lineStyle(5, tint(ILL.violetDim), alpha * 0.35 * hot);
  g.strokePoints(rim, true, true);
  g.lineStyle(2, tint(ILL.violet), alpha * 0.85 * hot);
  g.strokePoints(rim, true, true);

  // Corner ticks, so the exact edge of the walk-in is never in doubt.
  const tick = Math.min(halfW, halfH) * 0.42;
  g.lineStyle(2.4, tint(ILL.spark), alpha * hot);
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const c = corner(halfW * su, halfH * sv);
    g.lineBetween(c.x, c.y, c.x - wx * tick * su, c.y - wy * tick * su);
    g.lineBetween(c.x, c.y, c.x - ca * tick * sv, c.y - sa * tick * sv);
  }

  // The keystone: a small turning prism at the top of the arch, and a mask floating in the
  // mouth once somebody is close enough for it to matter.
  const key = corner(0, -halfH);
  const spin = t * 1.7 + seed;
  const kp: Phaser.Geom.Point[] = [];
  for (let k = 0; k < 3; k++) {
    const a = spin + (k / 3) * TAU;
    kp.push(new Phaser.Geom.Point(key.x + Math.cos(a) * 6, key.y + Math.sin(a) * 6));
  }
  g.fillStyle(tint(ILL.cyan), alpha * 0.7 * hot);
  g.fillPoints(kp, true);
  if (charge > 0.02) harlequinMask(g, tint, x, y, 8 + charge * 3, alpha * charge * 0.8);
}

/**
 * Masquerade (mastery bindable): the mask actually worn on the face, as opposed to the
 * harlequin one the illusionist floats above their crown at all times.
 *
 * Deliberately a different object from that one — gold instead of violet, wide instead of
 * tall, plumed, and held on a stick — because the wearer needs to be able to tell at a glance
 * whether the thing is still on their face. Nobody else ever sees it drawn.
 */
export function masqueradeMask(
  g: Phaser.GameObjects.Graphics,
  tint: IllusionColorFn,
  x: number, y: number, s: number, alpha: number, t: number,
): void {
  const gold = 0xffc94a;
  const goldDeep = 0x9a6a12;
  const sway = Math.sin(t * 2.1) * 0.06;

  // Plumes first — behind the face, fanning out of the top corners.
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rank = Math.floor(i / 2);
    const a = -Math.PI / 2 + side * (0.45 + rank * 0.3) + sway;
    const len = s * (1.5 + rank * 0.42);
    const bx = x + side * s * 0.62;
    const by = y - s * 0.42;
    g.lineStyle(2.6, tint(rank === 1 ? ILL.magenta : gold), alpha * (0.5 - rank * 0.1));
    g.lineBetween(bx, by, bx + Math.cos(a) * len, by + Math.sin(a) * len);
    // Barbs, so a plume reads as a feather rather than a wire.
    for (let k = 1; k <= 3; k++) {
      const f = k / 4;
      const px = bx + Math.cos(a) * len * f;
      const py = by + Math.sin(a) * len * f;
      const spur = s * 0.22 * (1 - f);
      g.lineStyle(1.2, tint(ILL.spark), alpha * 0.35);
      g.lineBetween(px, py, px + Math.cos(a + 1.2) * spur, py + Math.sin(a + 1.2) * spur);
      g.lineBetween(px, py, px + Math.cos(a - 1.2) * spur, py + Math.sin(a - 1.2) * spur);
    }
  }

  // The face plate: a wide domino with a pinched bridge and two flared cheeks.
  const plate = [
    new Phaser.Geom.Point(x - s * 1.15, y - s * 0.5),
    new Phaser.Geom.Point(x - s * 0.28, y - s * 0.62),
    new Phaser.Geom.Point(x, y - s * 0.34),
    new Phaser.Geom.Point(x + s * 0.28, y - s * 0.62),
    new Phaser.Geom.Point(x + s * 1.15, y - s * 0.5),
    new Phaser.Geom.Point(x + s * 1.0, y + s * 0.28),
    new Phaser.Geom.Point(x + s * 0.3, y + s * 0.62),
    new Phaser.Geom.Point(x, y + s * 0.34),
    new Phaser.Geom.Point(x - s * 0.3, y + s * 0.62),
    new Phaser.Geom.Point(x - s * 1.0, y + s * 0.28),
  ];
  g.fillStyle(tint(goldDeep), alpha * 0.95);
  g.fillPoints(plate, true);
  g.lineStyle(2, tint(gold), alpha);
  g.strokePoints(plate, true, true);

  // Filigree: three curls chased into the gold, moving just enough to catch the eye.
  for (let i = 0; i < 3; i++) {
    const f = (i - 1) * s * 0.55;
    g.lineStyle(1.1, tint(ILL.spark), alpha * (0.4 + 0.2 * Math.sin(t * 3 + i)));
    g.beginPath();
    g.moveTo(x + f, y - s * 0.44);
    g.lineTo(x + f + s * 0.16, y - s * 0.12);
    g.lineTo(x + f - s * 0.12, y + s * 0.14);
    g.strokePath();
  }

  // Eye holes — void, not colour, so the mask reads as something with nothing behind it.
  for (const side of [-1, 1]) {
    g.fillStyle(tint(ILL.voidDark), alpha);
    g.fillEllipse(x + side * s * 0.52, y - s * 0.06, s * 0.56, s * 0.36);
    g.lineStyle(1.4, tint(gold), alpha * 0.9);
    g.strokeEllipse(x + side * s * 0.52, y - s * 0.06, s * 0.56, s * 0.36);
    g.fillStyle(tint(ILL.magenta), alpha * 0.55);
    g.fillCircle(x + side * s * 0.52, y - s * 0.06, s * 0.09);
  }

  // The stick, held down and out to one side.
  g.lineStyle(2.4, tint(goldDeep), alpha * 0.9);
  g.lineBetween(x + s * 1.0, y + s * 0.25, x + s * 1.35, y + s * 1.5);
  g.fillStyle(tint(gold), alpha * 0.9);
  g.fillCircle(x + s * 1.35, y + s * 1.5, 2.4);
}

/**
 * One Blade Dance dagger. A stage prop and a real knife at the same time: a solid violet
 * blade with its own lagging copy behind it, which is the element's whole visual grammar
 * applied to the one thing in the kit that is a straightforward stab.
 */
export function illusionDagger(
  g: Phaser.GameObjects.Graphics,
  tint: IllusionColorFn,
  x: number, y: number, ang: number, size: number, alpha: number,
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const blade = (bx: number, by: number, s: number, a: number, color: number) => {
    const pts = [
      new Phaser.Geom.Point(bx + ca * s, by + sa * s),
      new Phaser.Geom.Point(bx - sa * s * 0.26, by + ca * s * 0.26),
      new Phaser.Geom.Point(bx - ca * s * 0.55, by - sa * s * 0.55),
      new Phaser.Geom.Point(bx + sa * s * 0.26, by - ca * s * 0.26),
    ];
    g.fillStyle(tint(color), a);
    g.fillPoints(pts, true);
    g.lineStyle(1.2, tint(ILL.spark), a * 0.8);
    g.strokePoints(pts, true, true);
  };

  // The ghost first, trailing behind the point of travel.
  blade(x - ca * size * 0.5, y - sa * size * 0.5, size * 0.9, alpha * 0.3, ILL.magenta);
  blade(x, y, size, alpha * 0.95, ILL.violet);

  // Crossguard and grip, so it reads as a thrown weapon rather than a shard.
  g.lineStyle(2.4, tint(ILL.crimson), alpha * 0.9);
  g.lineBetween(x - ca * size * 0.5 - sa * size * 0.34, y - sa * size * 0.5 + ca * size * 0.34,
    x - ca * size * 0.5 + sa * size * 0.34, y - sa * size * 0.5 - ca * size * 0.34);
  g.lineStyle(2, tint(ILL.voidDark), alpha * 0.9);
  g.lineBetween(x - ca * size * 0.5, y - sa * size * 0.5, x - ca * size * 0.95, y - sa * size * 0.95);
}

/**
 * A spent Veil's palette: whatever the pane would have been, put through the owner's skin and
 * then drained to its own brightness in grey. Wrapping the tint rather than adding a "spent"
 * branch to the painter keeps one pane drawing routine.
 */
export function spentTint(tint: IllusionColorFn): IllusionColorFn {
  return (base: number) => {
    const c = tint(base);
    const r = (c >> 16) & 0xff;
    const g = (c >> 8) & 0xff;
    const b = c & 0xff;
    const l = Math.round(Phaser.Math.Clamp(0.3 * r + 0.59 * g + 0.11 * b, 40, 200));
    return (l << 16) | (l << 8) | l;
  };
}

/**
 * A Bomb Dance bomb: a harlequin ball — four diamond panels in violet and magenta turning on
 * the body, a void-dark rim, a pale glint — with a short fuse whose spark stutters. The fuse
 * shortens as `life` runs out, so a volley that has wandered for a while reads as spent.
 */
export function illusionBomb(
  g: Phaser.GameObjects.Graphics,
  tint: IllusionColorFn,
  x: number, y: number, r: number, spin: number, t: number, life: number, alpha: number, seed: number,
): void {
  // Ghost pass first, a few pixels behind — nothing in this element is ever only in one place.
  const gx = x - Math.cos(spin) * 3;
  const gy = y - Math.sin(spin) * 3;
  g.fillStyle(tint(ILL.magenta), alpha * 0.18);
  g.fillCircle(gx, gy, r * 1.55);

  g.fillStyle(tint(ILL.voidDeep), alpha);
  g.fillCircle(x, y, r);
  for (let i = 0; i < 4; i++) {
    const a = spin + (i / 4) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const out = r * 0.86;
    const side = r * 0.42;
    const mx = x + ca * out * 0.5;
    const my = y + sa * out * 0.5;
    g.fillStyle(tint(i % 2 === 0 ? ILL.violet : ILL.magenta), alpha * 0.95);
    g.fillPoints([
      new Phaser.Geom.Point(x + ca * 1.5, y + sa * 1.5),
      new Phaser.Geom.Point(mx - sa * side, my + ca * side),
      new Phaser.Geom.Point(x + ca * out, y + sa * out),
      new Phaser.Geom.Point(mx + sa * side, my - ca * side),
    ], true);
  }
  g.lineStyle(1.6, tint(ILL.voidDark), alpha);
  g.strokeCircle(x, y, r);
  g.fillStyle(tint(ILL.spark), alpha * 0.75);
  g.fillCircle(x - r * 0.35, y - r * 0.4, r * 0.18);

  // The fuse, leaving the crown and curling with the spin.
  const len = r * (0.5 + life * 0.9);
  const fa = -Math.PI / 2 + Math.sin(spin * 0.5) * 0.4;
  const fx0 = x + Math.cos(fa) * r;
  const fy0 = y + Math.sin(fa) * r;
  const fx1 = fx0 + Math.cos(fa + 0.5) * len;
  const fy1 = fy0 + Math.sin(fa + 0.5) * len;
  g.lineStyle(1.8, tint(ILL.ghost), alpha * 0.9);
  g.lineBetween(fx0, fy0, fx1, fy1);
  const flick = 0.6 + 0.4 * Math.abs(Math.sin(t * 31 + seed));
  g.fillStyle(tint(ILL.crimson), alpha * flick);
  g.fillCircle(fx1, fy1, 2.6 * flick + 0.8);
  g.fillStyle(tint(ILL.spark), alpha * flick);
  g.fillCircle(fx1, fy1, 1.2);
}

// ── Fx ────────────────────────────────────────────────────────────────────

export class IllusionFx extends FxBase {
  /** Splinters of a broken image, thrown outward and fading. */
  shards(x: number, y: number, count: number, spread: number, color = ILL.violet, ms = 460, depth = 9): void {
    const seeds = Array.from({ length: count }, (_, i) => ({
      a: Math.random() * TAU,
      d: spread * (0.4 + Math.random() * 0.6),
      len: 5 + Math.random() * 9,
      s: i * 17.3 + Math.random() * 90,
    }));
    this.anim(depth, ms, (g, t) => {
      const e = easeOut(t);
      for (const p of seeds) {
        const px = x + Math.cos(p.a) * p.d * e;
        const py = y + Math.sin(p.a) * p.d * e;
        g.lineStyle(1.8 * (1 - t) + 0.4, this.tint(color), (1 - t) * 0.85);
        g.lineBetween(px, py, px + Math.cos(p.a) * p.len, py + Math.sin(p.a) * p.len);
      }
    });
  }

  /** Somebody left this spot. The silhouette collapses inward into the point they went from. */
  blinkOut(x: number, y: number, color = ILL.violet, depth = 6): void {
    const seed = Math.random() * 999;
    this.anim(depth, 280, (g, t) => {
      const e = easeIn(t);
      const r = 26 * (1 - e);
      g.lineStyle(2.4, this.tint(color), (1 - t) * 0.9);
      g.strokeCircle(x, y, r + 6);
      g.fillStyle(this.tint(ILL.voidDeep), (1 - t) * 0.5);
      g.fillCircle(x, y, r);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + jitter(seed, i) * 0.8;
        fracture(g, this.tint, x + Math.cos(a) * 44 * (1 - e), y + Math.sin(a) * 44 * (1 - e),
          x, y, 1.6, color, (1 - t) * 0.8, seed + i, 1.4);
      }
    });
    this.shards(x, y, 7, 34, color, 380, depth + 2);
  }

  /** …and arrived here. The same figure, unfolding out of nothing. */
  blinkIn(x: number, y: number, color = ILL.magenta, depth = 6): void {
    const seed = Math.random() * 999;
    this.flashIn(x, y, 18, ILL.spark, color, depth + 3);
    this.anim(depth + 2, 340, (g, t) => {
      const e = easeOut(t);
      g.lineStyle(3 * (1 - t) + 0.6, this.tint(color), (1 - t) * 0.95);
      g.strokeCircle(x, y, 8 + e * 40);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + seed * 0.01;
        const d = 10 + e * 36;
        g.lineStyle(2, this.tint(ILL.spark), (1 - t) * 0.7);
        g.lineBetween(x + Math.cos(a) * d * 0.4, y + Math.sin(a) * d * 0.4,
          x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
    });
  }

  /** The hitscan a cracked bullet sends at whoever it missed. */
  crackBeam(x0: number, y0: number, x1: number, y1: number, color = ILL.crimson, depth = 9): void {
    const seed = Math.random() * 999;
    this.anim(depth, 260, (g, t) => {
      fracture(g, this.tint, x0, y0, x1, y1, 3 * (1 - t) + 1, color, 1 - t, seed, 0.7);
    });
    this.flashIn(x1, y1, 12, ILL.spark, color, depth);
  }

  /** A bullet meeting the wall: the impact star plus the crack that runs away from it. */
  wallCrack(x: number, y: number, inwardAng: number, color = ILL.crimson, depth = 8): void {
    const seed = Math.random() * 999;
    this.anim(depth, 520, (g, t) => {
      const e = easeOut(t);
      for (let i = 0; i < 5; i++) {
        const a = inwardAng + Math.PI + (jitter(seed, i) - 0.5) * 2.4;
        const len = (16 + jitter(seed, 20 + i) * 26) * e;
        fracture(g, this.tint, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len,
          2, color, (1 - t) * 0.9, seed + i * 3, 1.6);
      }
    });
    this.shards(x, y, 6, 26, color, 420, depth);
  }

  /** A Tesseract landing: the cage collapses onto the target and folds them. */
  fold(x: number, y: number, color = ILL.cyan, depth = 10): void {
    this.flashIn(x, y, 22, ILL.spark, color, depth);
    this.anim(depth, 480, (g, t) => {
      const e = easeOut(t);
      tesseract(g, this.tint, x, y, 40 * (1 - e * 0.75), t * 9, 1 - t, color);
      g.lineStyle(2, this.tint(ILL.magenta), (1 - t) * 0.6);
      g.strokeCircle(x, y, 14 + e * 46);
    });
    this.shards(x, y, 9, 40, color, 520, depth);
  }

  /** Immersion Breaker: a bullet coming out the far side of somebody. */
  pierceSpray(x: number, y: number, through: number, color = ILL.crimson, depth = 9): void {
    const seed = Math.random() * 999;
    this.anim(depth, 300, (g, t) => {
      const e = easeOut(t);
      for (let i = 0; i < 5; i++) {
        const a = through + (jitter(seed, i) - 0.5) * 1.1;
        const d = (10 + jitter(seed, 20 + i) * 30) * e;
        g.lineStyle(2 * (1 - t) + 0.5, this.tint(color), (1 - t) * 0.9);
        g.lineBetween(x, y, x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
    });
    this.flashIn(x, y, 13, ILL.spark, color, depth);
  }

  /** A Crack Shot splitting in two across a pane. */
  split(x: number, y: number, ang: number, spread: number, color = ILL.warp, depth = 9): void {
    this.anim(depth, 320, (g, t) => {
      const e = easeOut(t);
      for (const side of [-1, 1]) {
        const a = ang + spread * side;
        g.lineStyle(2.4 * (1 - t) + 0.6, this.tint(color), (1 - t) * 0.9);
        g.lineBetween(x, y, x + Math.cos(a) * 34 * e, y + Math.sin(a) * 34 * e);
      }
      g.fillStyle(this.tint(ILL.spark), (1 - t) * 0.8);
      g.fillCircle(x, y, 4 * (1 - t) + 1);
    });
    this.shards(x, y, 4, 20, color, 320, depth);
  }

  /** The Phantom going off: the understudy tears itself apart and the tear spreads. */
  phantomBurst(x: number, y: number, radius: number, depth = 10): void {
    const seed = Math.random() * 999;
    this.flashIn(x, y, 26, ILL.spark, ILL.crimson, depth);
    this.anim(depth, 620, (g, t) => {
      const e = easeOut(t);
      const a = 1 - t;
      g.fillStyle(this.tint(ILL.crimsonDeep), a * 0.28);
      g.fillCircle(x, y, radius * (0.25 + e * 0.85));
      g.lineStyle(3 * a + 1, this.tint(ILL.crimson), a * 0.85);
      g.strokeCircle(x, y, radius * (0.2 + e));
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * TAU + jitter(seed, i) * 0.7;
        const d = radius * (0.3 + e * 0.95);
        fracture(g, this.tint, x, y, x + Math.cos(ang) * d, y + Math.sin(ang) * d,
          2, ILL.crimson, a * 0.8, seed + i * 5, 1.5);
      }
      // The figure itself, breaking up as it goes.
      harlequinMask(g, this.tint, x, y - 2, 8.5 * (1 + e * 0.5), a * 0.7, ILL.crimson);
    });
    this.shards(x, y, 11, radius * 0.8, ILL.crimson, 620, depth);
  }

  /**
   * A Bomb Dance bomb going off: a hard white flash, a violet blast disc, a magenta shock ring,
   * and the harlequin panels thrown outward as spinning diamonds.
   */
  bombBlast(x: number, y: number, radius: number, depth = 10): void {
    const seed = Math.random() * 999;
    this.flashIn(x, y, 24, ILL.spark, ILL.magenta, depth + 1);
    this.anim(depth, 560, (g, t) => {
      const e = easeOut(t);
      const a = 1 - t;
      g.fillStyle(this.tint(ILL.violetDim), a * 0.3);
      g.fillCircle(x, y, radius * (0.3 + e * 0.75));
      g.lineStyle(3.4 * a + 0.8, this.tint(ILL.magenta), a * 0.9);
      g.strokeCircle(x, y, radius * (0.25 + e * 0.8));
      g.lineStyle(1.6, this.tint(ILL.spark), a * 0.6);
      g.strokeCircle(x, y, radius * (0.15 + e * 0.6));
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * TAU + jitter(seed, i) * 0.6;
        const d = radius * (0.2 + e * (0.65 + jitter(seed, 10 + i) * 0.35));
        const px = x + Math.cos(ang) * d;
        const py = y + Math.sin(ang) * d;
        const s = 5 * a + 1.5;
        const sp = ang + t * 9;
        g.fillStyle(this.tint(i % 2 === 0 ? ILL.violet : ILL.magenta), a * 0.9);
        g.fillPoints([
          new Phaser.Geom.Point(px + Math.cos(sp) * s, py + Math.sin(sp) * s),
          new Phaser.Geom.Point(px - Math.sin(sp) * s * 0.55, py + Math.cos(sp) * s * 0.55),
          new Phaser.Geom.Point(px - Math.cos(sp) * s, py - Math.sin(sp) * s),
          new Phaser.Geom.Point(px + Math.sin(sp) * s * 0.55, py - Math.cos(sp) * s * 0.55),
        ], true);
      }
    });
    this.shards(x, y, 9, radius * 0.7, ILL.magenta, 520, depth);
  }

  /** Somebody turned around: three spiral arms winding in on them, the way the view swings. */
  turnSwirl(x: number, y: number, depth = 11): void {
    this.anim(depth, 620, (g, t) => {
      const a = 1 - t;
      for (let arm = 0; arm < 3; arm++) {
        let px = 0;
        let py = 0;
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          const ang = arm * (TAU / 3) + u * 3.2 + t * 6;
          const rr = 44 * (1 - u * 0.7) * (1 - t * 0.4);
          const cx = x + Math.cos(ang) * rr;
          const cy = y + Math.sin(ang) * rr;
          if (i > 0) {
            g.lineStyle(2.2 * a * (0.4 + u) + 0.4, this.tint(arm === 0 ? ILL.spark : ILL.magenta), a * 0.85 * u);
            g.lineBetween(px, py, cx, cy);
          }
          px = cx;
          py = cy;
        }
      }
    });
  }

  /** A dagger arriving. Short, hard, and pointed the way it was travelling. */
  stab(x: number, y: number, ang: number, depth = 10): void {
    const seed = Math.random() * 999;
    this.flashIn(x, y, 16, ILL.spark, ILL.violet, depth);
    this.anim(depth, 340, (g, t) => {
      const e = easeOut(t);
      for (let i = 0; i < 4; i++) {
        const a = ang + Math.PI + (jitter(seed, i) - 0.5) * 1.6;
        fracture(g, this.tint, x, y, x + Math.cos(a) * 26 * e, y + Math.sin(a) * 26 * e,
          1.8, ILL.magenta, (1 - t) * 0.85, seed + i, 1.3);
      }
    });
  }

  /** A warped ring — casts and expiries. Never quite a circle, because nothing here is. */
  ring(x: number, y: number, r0: number, r1: number, color = ILL.violet, ms = 420, depth = 9): void {
    const seed = Math.random() * 999;
    this.anim(depth, ms, (g, t) => {
      const r = r0 + (r1 - r0) * easeOut(t);
      const steps = 26;
      let px = 0;
      let py = 0;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * TAU;
        const rr = r * (1 + (jitter(seed, i) - 0.5) * 0.13);
        const cx = x + Math.cos(a) * rr;
        const cy = y + Math.sin(a) * rr;
        if (i > 0 && jitter(seed, 90 + i) > 0.16) {
          g.lineStyle(2.2, this.tint(color), (1 - t) * 0.85);
          g.lineBetween(px, py, cx, cy);
        }
        px = cx;
        py = cy;
      }
    });
  }

  /**
   * Somebody reaching for a face. Four fingers closing on the point from the outside, which is
   * the whole of what a "click on them" looks like — there is no hand sprite in this game, so
   * the gesture has to be readable purely as motion converging on one spot.
   */
  grab(x: number, y: number, color = ILL.spark, depth = 11): void {
    const seed = Math.random() * 999;
    this.anim(depth, 420, (g, t) => {
      const close = easeOut(t);
      for (let i = 0; i < 4; i++) {
        const a = seed * 0.01 + (i / 4) * TAU + t * 0.5;
        const outer = 46 * (1 - close * 0.78);
        const inner = 14 * (1 - close * 0.4);
        const bend = 0.5;
        const mx = x + Math.cos(a + bend * 0.5) * (outer + inner) * 0.5;
        const my = y + Math.sin(a + bend * 0.5) * (outer + inner) * 0.5;
        g.lineStyle(3.4, this.tint(ILL.violetDim), (1 - t) * 0.45);
        g.beginPath();
        g.moveTo(x + Math.cos(a) * outer, y + Math.sin(a) * outer);
        g.lineTo(mx, my);
        g.lineTo(x + Math.cos(a + bend) * inner, y + Math.sin(a + bend) * inner);
        g.strokePath();
        g.fillStyle(this.tint(color), (1 - t) * 0.8);
        g.fillCircle(x + Math.cos(a + bend) * inner, y + Math.sin(a + bend) * inner, 2.6);
      }
      g.lineStyle(1.6, this.tint(color), (1 - t) * 0.5);
      g.strokeCircle(x, y, 46 * (1 - close * 0.78));
    });
  }

  /**
   * A mask coming off. Gold shrapnel and a face-shaped void left hanging for a beat — the one
   * moment in the whole element where the trick is over and everybody can see it.
   */
  maskBreak(x: number, y: number, depth = 12): void {
    const gold = 0xffc94a;
    const bits = Array.from({ length: 11 }, (_, i) => ({
      a: (i / 11) * TAU + Math.random() * 0.5,
      v: 90 + Math.random() * 150,
      spin: (Math.random() - 0.5) * 12,
      r: 2.4 + Math.random() * 3.4,
    }));
    this.anim(depth, 620, (g, t) => {
      const e = easeOut(t);
      for (const b of bits) {
        const d = b.v * e * 0.6;
        const bx = x + Math.cos(b.a) * d;
        const by = y + Math.sin(b.a) * d + 40 * t * t;
        const sp = b.spin * t;
        const pts: Phaser.Geom.Point[] = [];
        for (let k = 0; k < 3; k++) {
          const ang = sp + (k / 3) * TAU;
          pts.push(new Phaser.Geom.Point(bx + Math.cos(ang) * b.r, by + Math.sin(ang) * b.r));
        }
        g.fillStyle(this.tint(gold), (1 - t) * 0.95);
        g.fillPoints(pts, true);
      }
      // The hole it left.
      if (t < 0.6) harlequinMask(g, this.tint, x, y, 11 * (1 + t), (1 - t / 0.6) * 0.6, gold);
    });
  }
}

// ── Avatar ────────────────────────────────────────────────────────────────

const ILLUSION_AVATAR: AvatarSpec = {
  hands: [
    { r: 12, color: ILL.violet, alpha: 0.2 },
    { r: 7, color: ILL.magenta, alpha: 0.9 },
    { r: 2.6, color: ILL.spark, alpha: 0.95, ox: -1.6, oy: -1.6 },
  ],
  eyeWhite: ILL.spark,
  eyePupil: ILL.voidDark,
  squash: { div: 12, x: 0.55, y: 0.3 },
};

/**
 * The illusionist: a masked figure that is never entirely in one place. Two afterimages of
 * the body drift out to either side and lag behind the real one, and while an ability is
 * running they drift further — so the character visibly becomes harder to locate at exactly
 * the moments it is hardest to hit. The mask floats at the crown so it never covers the eyes.
 */
export class IllusionAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = illusionMaster;
  protected formPower(): number { return this.split; }

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    if (layer === 'glow' && this.split > 0.05) this.drawEchoes(g, x, y, alpha);
    if (layer === 'extras' && this.masqued) masqueradeMask(g, this.tint, x, y - 4, 10, alpha, this.t);
  }
  /** 0–1: how far the afterimages have separated from the body. */
  private split = 0;
  private splitTarget = 0;
  /** Extra copies granted while Illusion Dance is running. */
  private echoes = 2;
  /** Masquerade: the gold mask is on the face. Set only on the local player's own avatar. */
  private masqued = false;
  private seed = Math.random() * 999;

  constructor(scene: Phaser.Scene, tint: IllusionColorFn, depth = 6) {
    super(scene, tint, depth, ILLUSION_AVATAR);
  }

  /** True while the character is untouchable or mid-ability — the copies spread out. */
  setScattered(on: boolean): void { this.splitTarget = on ? 1 : 0; }

  /** How many afterimages trail the body. Dance pushes this up. */
  setEchoes(n: number): void { this.echoes = n; }

  /**
   * Masquerade (mastery): whether the gold mask is on the face right now.
   *
   * Only ever set true on the avatar belonging to the screen's own player. The whole ability
   * is that the other side cannot see it, so a masked opponent's avatar is told nothing.
   */
  setMasquerade(on: boolean): void { this.masqued = on; }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.split += (this.splitTarget - this.split) * Math.min(1, delta / 200);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (glow) => {
      glow.setRadius(on ? 17 : 12);
      glow.setAlpha(on ? 0.36 : 0.2);
      glow.setFillStyle(this.tint(on ? ILL.cyan : ILL.violet), on ? 0.36 : 0.2);
    });
    this.forEachHandLayer(1, (core) => core.setRadius(on ? 8 : 7));
    // A mastered illusionist sees through things: the eyes go prism-cyan.
    this.setEyeWhite(on ? ILL.cyan : ILL.spark);
  }

  protected emitTrail(x: number, y: number): void {
    new IllusionFx(this.scene, this.tint).shards(x, y, 1, 7, ILL.violet, 320, 4);
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void alpha;
    // The floor under an illusionist doesn't lie flat — it ripples in rings that don't close.
    g.fillStyle(this.tint(ILL.violet), a * (0.08 + this.split * 0.1));
    g.fillEllipse(x, y + 13, 48 + this.split * 16, 18);
    for (let i = 0; i < 3; i++) {
      const r = 15 + i * 9 + Math.sin(this.t * 2.2 + i) * 3;
      g.lineStyle(1.4, this.tint(i === 1 ? ILL.magenta : ILL.warp), a * (0.22 - i * 0.05));
      const steps = 16;
      let px = 0;
      let py = 0;
      for (let s = 0; s <= steps; s++) {
        const ang = (s / steps) * TAU;
        const cx = x + Math.cos(ang) * r;
        const cy = y + 13 + Math.sin(ang) * r * 0.38;
        if (s > 0 && jitter(this.seed + i, s) > 0.24) g.lineBetween(px, py, cx, cy);
        px = cx;
        py = cy;
      }
    }
  }

  /**
   * The afterimages. Drawn on the body layer — under the eyes, over the sprite — so the real
   * face always stays readable on top of its own copies.
   */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    this.drawEchoes(g, x, y, alpha);

    this.paintFacets(g, x, y, alpha);
  }

  private drawEchoes(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const n = this.echoes;
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rank = Math.floor(i / 2) + 1;
      const lag = this.t * 2.4 + i * 1.7;
      const off = (7 + rank * 7) * (0.35 + this.split * 0.85) * side;
      const gx = x + off + Math.sin(lag) * 2.4;
      const gy = y + Math.cos(lag * 0.8) * 3;
      const fade = alpha * (0.3 - rank * 0.06) * (0.4 + this.split * 0.6);
      if (fade <= 0.01) continue;
      g.fillStyle(this.tint(ILL.violet), fade);
      g.fillCircle(gx, gy, 21);
      g.lineStyle(1.4, this.tint(ILL.magenta), fade * 1.5);
      g.strokeCircle(gx, gy, 21);
      harlequinMask(g, this.tint, gx, gy - 3, 8, fade * 1.4);
    }
  }

  /**
   * The real body's surface: a cut-gem face. A harlequin lattice of faint diamonds, one half
   * of the orb shaded into the void (the same split the mask carries), a refraction crescent,
   * and a little diamond ruff at the base. Low alpha throughout — the violet body stays the
   * identity, this only stops it reading as a flat disc.
   */
  private paintFacets(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const R = 19;
    // Shadow half: the side away from the light, mirroring the mask's split.
    g.fillStyle(this.tint(ILL.voidDeep), alpha * 0.22);
    g.slice(x, y, R, -Math.PI / 2, Math.PI / 2, false);
    g.fillPath();

    // Harlequin lattice — two crossing sets of chords, clipped to the orb by hand.
    g.lineStyle(1, this.tint(ILL.ghost), alpha * 0.22);
    for (let k = -2; k <= 2; k++) {
      const off = k * 9;
      for (const dir of [1, -1]) {
        // Line x - dir*y = off (45°), intersected with the circle of radius R.
        const c = off / Math.SQRT2;
        const h2 = R * R - c * c;
        if (h2 <= 4) continue;
        const h = Math.sqrt(h2);
        const nx = 1 / Math.SQRT2;
        const ny = -dir / Math.SQRT2;
        const tx = dir / Math.SQRT2;
        const ty = 1 / Math.SQRT2;
        g.lineBetween(x + nx * c - tx * h, y + ny * c - ty * h, x + nx * c + tx * h, y + ny * c + ty * h);
      }
    }
    // A couple of lit diamonds in the lattice, slowly trading places.
    const lit = Math.floor(this.t * 1.2) % 4;
    const cells = [[-6.4, 6.4], [6.4, -6.4], [-6.4, -6.4], [6.4, 6.4]];
    for (let i = 0; i < cells.length; i++) {
      const [cx, cy] = cells[i];
      const on = i === lit || i === (lit + 2) % 4;
      g.fillStyle(this.tint(i % 2 === 0 ? ILL.magenta : ILL.violet), alpha * (on ? 0.32 : 0.12));
      g.fillPoints([
        new Phaser.Geom.Point(x + cx, y + cy - 4.5), new Phaser.Geom.Point(x + cx + 4.5, y + cy),
        new Phaser.Geom.Point(x + cx, y + cy + 4.5), new Phaser.Geom.Point(x + cx - 4.5, y + cy),
      ], true);
    }

    // Refraction crescent, upper left.
    g.lineStyle(2.2, this.tint(ILL.spark), alpha * 0.45);
    g.beginPath();
    g.arc(x, y, R - 3, Math.PI * 1.05, Math.PI * 1.42, false);
    g.strokePath();
    g.lineStyle(1.2, this.tint(ILL.cyan), alpha * 0.35);
    g.beginPath();
    g.arc(x, y, R - 5.5, Math.PI * 1.08, Math.PI * 1.36, false);
    g.strokePath();

    // Harlequin ruff: five diamond points fanned along the base of the orb.
    for (let i = 0; i < 5; i++) {
      const ang = Math.PI / 2 + (i - 2) * 0.42;
      const px = x + Math.cos(ang) * (R - 1);
      const py = y + Math.sin(ang) * (R - 1);
      const s = i === 2 ? 4.6 : 3.6;
      const col = this.mastered ? (i % 2 === 0 ? ILL.halo : ILL.cyan) : (i % 2 === 0 ? ILL.magenta : ILL.violetDim);
      g.fillStyle(this.tint(col), alpha * 0.85);
      g.fillPoints([
        new Phaser.Geom.Point(px - Math.cos(ang) * s, py - Math.sin(ang) * s),
        new Phaser.Geom.Point(px - Math.sin(ang) * s * 0.7, py + Math.cos(ang) * s * 0.7),
        new Phaser.Geom.Point(px + Math.cos(ang) * s * 1.2, py + Math.sin(ang) * s * 1.2),
        new Phaser.Geom.Point(px + Math.sin(ang) * s * 0.7, py - Math.cos(ang) * s * 0.7),
      ], true);
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    // The mask itself, hovering at the crown and tilting with the aim.
    const bob = Math.sin(this.t * 2.4) * 2;
    if (this.mastered) this.paintSpectrumHalo(g, x, y - 26 + bob, alpha);
    harlequinMask(g, this.tint, x, y - 26 + bob, 9.5 + (this.mastered ? 2 : 0), alpha,
      this.mastered ? ILL.halo : ILL.violet);
    // A teardrop jewel hanging off the mask's chin — a small second ornament for the crown.
    {
      const jy = y - 26 + bob + 9.5 + (this.mastered ? 2 : 0) + 2.5 + Math.sin(this.t * 3.1) * 0.8;
      g.fillStyle(this.tint(this.mastered ? ILL.cyan : ILL.magenta), alpha * 0.95);
      g.fillTriangle(x - 2.2, jy, x + 2.2, jy, x, jy + 5);
      g.fillStyle(this.tint(ILL.spark), alpha * 0.8);
      g.fillCircle(x - 0.6, jy + 1.2, 0.9);
    }
    if (this.mastered) this.paintMirrors(g, x, y, alpha);

    // Masquerade: the gold one, worn rather than floated — straight over the eyes, where the
    // crown mask deliberately never sits, so the two can never be mistaken for each other.
    if (this.masqued) masqueradeMask(g, this.tint, x, y - 4, 10, alpha, this.t);

    // A prism shard held in each hand, turning independently — the tell that the hands are
    // doing the refracting rather than throwing anything.
    for (let i = 0; i < 2; i++) {
      const hx = this.armX[i];
      const hy = this.armY[i];
      const spin = this.t * (2.2 + i * 0.7);
      const pts: Phaser.Geom.Point[] = [];
      for (let k = 0; k < 3; k++) {
        const ang = spin + (k / 3) * TAU;
        pts.push(new Phaser.Geom.Point(hx + Math.cos(ang) * 6.5, hy + Math.sin(ang) * 6.5));
      }
      g.fillStyle(this.tint(ILL.cyan), alpha * 0.55);
      g.fillPoints(pts, true);
      g.lineStyle(1.2, this.tint(this.mastered ? ILL.halo : ILL.spark), alpha * 0.8);
      g.strokePoints(pts, true, true);
      // Light caught in the shard: a four-point glint that flares and fades out of phase.
      const flare = Math.max(0, Math.sin(this.t * 3.3 + i * 2.1));
      const gl = (this.mastered ? 6 : 3.5) * flare;
      if (gl > 0.6) {
        g.lineStyle(1, this.tint(ILL.spark), alpha * 0.85 * flare);
        g.lineBetween(hx - gl, hy - 1, hx + gl, hy - 1);
        g.lineBetween(hx, hy - 1 - gl, hx, hy - 1 + gl);
      }
    }
  }

  /**
   * Mastery: a split-light halo fanned behind the crown mask — four bands of the spectrum the
   * prism hands throw, shimmering outward. Nothing in the unmastered rig is this wide or this
   * colourful above the head, so it reads at a glance.
   */
  private paintSpectrumHalo(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const bands = [ILL.halo, ILL.cyan, ILL.violet, ILL.magenta];
    const shimmer = Math.sin(this.t * 2.6) * 0.06;
    for (let i = 0; i < bands.length; i++) {
      const r = 15 + i * 3.2;
      g.lineStyle(2.6, this.tint(bands[i]), alpha * (0.75 - i * 0.1));
      g.beginPath();
      g.arc(x, y + 3, r, Math.PI * (1.08 - shimmer), Math.PI * (1.92 + shimmer), false);
      g.strokePath();
    }
    // Rays of light breaking off the outer band.
    for (let k = 0; k < 5; k++) {
      const ang = Math.PI * (1.18 + k * 0.16);
      const len = 4 + 3 * Math.max(0, Math.sin(this.t * 4 + k * 1.3));
      const r0 = 27;
      g.lineStyle(1.2, this.tint(ILL.spark), alpha * 0.7);
      g.lineBetween(x + Math.cos(ang) * r0, y + 3 + Math.sin(ang) * r0,
        x + Math.cos(ang) * (r0 + len), y + 3 + Math.sin(ang) * (r0 + len));
    }
  }

  /**
   * Mastery: three hand mirrors orbiting the body on a tilted ring, each flashing as it turns
   * edge-on. Drawn with the ring so the back half dims behind the body.
   */
  private paintMirrors(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    g.lineStyle(1, this.tint(ILL.halo), alpha * 0.22);
    g.strokeEllipse(x, y + 2, 64, 20);
    for (let k = 0; k < 3; k++) {
      const ang = this.t * 1.4 + (k / 3) * TAU;
      const mx = x + Math.cos(ang) * 32;
      const my = y + 2 + Math.sin(ang) * 10;
      const front = Math.sin(ang) > 0;
      const face = Math.abs(Math.cos(this.t * 3 + k * 2));
      const w = 2 + face * 4;
      const fa = alpha * (front ? 0.95 : 0.4);
      g.fillStyle(this.tint(ILL.voidDark), fa * 0.8);
      g.fillEllipse(mx, my, w * 2 + 2, 12);
      g.fillStyle(this.tint(ILL.cyan), fa * (0.5 + face * 0.4));
      g.fillEllipse(mx, my, w * 2, 10);
      g.lineStyle(1.3, this.tint(ILL.halo), fa);
      g.strokeEllipse(mx, my, w * 2 + 2, 12);
      if (face > 0.85) {
        g.fillStyle(this.tint(ILL.spark), fa);
        g.fillCircle(mx - w * 0.3, my - 2, 1.3);
      }
    }
  }
}
