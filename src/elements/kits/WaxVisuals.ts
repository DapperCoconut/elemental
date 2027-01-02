import Phaser from 'phaser';
import {
  AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, easeOut,
  drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb,
} from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { waxMaster } from './mastery/Looks2';

/**
 * Everything Wax draws (the swarm revamp, 2026-12-18).
 *
 * Wax is not a body any more: it is twenty-five bees. Every bee is a critter (orb body, big round
 * eyes, ball feet tucked under) with the bee's identity as accessories — two soot stripes, a pair
 * of glassy wings, antennae with ball tips and a stinger. The Queen is the same critter, huge,
 * with a gilt comb crown. Everything the swarm builds is comb: six-sided cells, never circles —
 * the honeycomb on the floor, its shrapnel and the blasts. (The health bar's comb, one cell per
 * bee on the top-of-screen bar, is `scenes/arena/SwarmHpBar.ts`.)
 *
 * The palette runs cream → beeswax → honey → soot, with one red for the Queen's guard bees.
 */

export type WaxColorFn = ColorFn;

export const WAX = {
  soot: 0x2b2115,
  umber: 0x5a3f16,
  deep: 0x8d641c,
  honey: 0xd99518,
  honeyLit: 0xffbf3c,
  /** The element colour. */
  wax: 0xf2c85b,
  pale: 0xffefad,
  cream: 0xfff8dc,
  bee: 0xf0b92a,
  wing: 0xeaf4ff,
  /** The Queen's guard bees. */
  guard: 0xe0402f,
  guardDark: 0x6a120c,
  dead: 0x6b6358,
  /** A mastered swarm's tell: royal blue in the crown and the wings. */
  royal: 0x5fb6ff,
  royalLit: 0xd4efff,
  gilt: 0xffd23a,
  giltDeep: 0xa8740e,
} as const;

/** Deterministic 0–1 noise so a comb's cracks never boil between frames. */
export function wnoise(seed: number, i: number): number {
  const v = Math.sin(seed * 57.3 + i * 191.7) * 33791.521;
  return v - Math.floor(v);
}

// ── Primitives ────────────────────────────────────────────────────────────

/** A six-sided cell, pointy-topped by default. Uses whatever fill is set. */
export function combCell(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, rot = 0): void {
  const pts: Phaser.Geom.Point[] = [];
  for (let i = 0; i < 6; i++) {
    const a = rot + Math.PI / 6 + (i / 6) * TAU;
    pts.push(new Phaser.Geom.Point(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  g.fillPoints(pts, true);
}

/** The outline of a cell. Uses whatever line style is set. */
export function strokeComb(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, rot = 0): void {
  g.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = rot + Math.PI / 6 + (i / 6) * TAU;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.strokePath();
}

/** True when (px, py) is inside the pointy-topped hexagon of circumradius `r` centred at (cx, cy). */
export function inHex(px: number, py: number, cx: number, cy: number, r: number): boolean {
  const dx = Math.abs(px - cx), dy = Math.abs(py - cy);
  const w = r * Math.sqrt(3) / 2;
  if (dx > w || dy > r) return false;
  return dy <= r - dx / Math.sqrt(3);
}

/** A soot band across an orb of radius `r` at height `dy`, as wide as the orb is there. */
function stripe(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, dy: number, h: number, color: number, alpha: number): void {
  const half = Math.sqrt(Math.max(0, r * r - dy * dy)) * 0.94;
  if (half < 1) return;
  g.fillStyle(color, alpha);
  g.fillRoundedRect(x - half, y + dy - h / 2, half * 2, h, Math.min(h / 2, half));
}

export interface BeeLook {
  /** The Queen's red guard: no body, no health, more sting. */
  guard?: boolean;
  /** Fresh from the comb: a golden glow and a drip of honey. */
  honey?: boolean;
  /** Wounded: 0 (fine) … 1 (one hit from gone) — a squint and a droop. */
  hurt?: number;
  alpha?: number;
  scale?: number;
  /** Royal wings (the mastered swarm). */
  royal?: boolean;
}

/**
 * One bee, a critter: an orb body with two stripes, glassy wings beating above it, antennae with
 * ball tips, ball feet tucked under, a stinger behind and big eyes looking along `heading`.
 * Radius ≈ 7 at scale 1.
 */
export function drawBee(
  g: Phaser.GameObjects.Graphics, tint: WaxColorFn,
  x: number, y: number, heading: number, t: number, seed: number, look: BeeLook = {},
): void {
  const a = look.alpha ?? 1;
  const r = 7 * (look.scale ?? 1);
  const guard = !!look.guard;
  const base = tint(guard ? WAX.guard : WAX.bee);
  const ca = Math.cos(heading);
  const bob = Math.sin(t * 9 + seed * 3.1) * r * 0.12;
  const by = y + bob;
  if (look.honey) {
    g.fillStyle(tint(WAX.honeyLit), a * 0.28);
    g.fillCircle(x, by, r * 1.9);
  }
  // Shadow on the floor.
  g.fillStyle(0x000000, a * 0.16);
  g.fillEllipse(x, y + r * 1.25, r * 1.6, r * 0.5);
  // Stinger, behind the body opposite the way it faces.
  const sx = x - ca * r * 0.9;
  g.fillStyle(tint(WAX.soot), a);
  g.fillTriangle(sx - ca * r * 0.5, by + r * 0.35, sx, by + r * 0.05, sx, by + r * 0.6);
  // Wings, beating fast and out of phase.
  const beat = Math.sin(t * 44 + seed * 7);
  const wingCol = look.royal ? tint(WAX.royalLit) : tint(WAX.wing);
  g.fillStyle(wingCol, a * 0.55);
  g.fillEllipse(x - r * 0.55, by - r * 0.95 - beat * r * 0.12, r * 1.1, r * (0.7 + beat * 0.12));
  g.fillEllipse(x + r * 0.55, by - r * 0.95 + beat * r * 0.12, r * 1.1, r * (0.7 - beat * 0.12));
  g.lineStyle(Math.max(0.6, r * 0.09), tint(WAX.soot), a * 0.3);
  g.strokeEllipse(x - r * 0.55, by - r * 0.95 - beat * r * 0.12, r * 1.1, r * (0.7 + beat * 0.12));
  g.strokeEllipse(x + r * 0.55, by - r * 0.95 + beat * r * 0.12, r * 1.1, r * (0.7 - beat * 0.12));
  // Ball feet.
  drawCritterBall(g, x - r * 0.45, by + r * 0.92, r * 0.26, tint(WAX.soot), a);
  drawCritterBall(g, x + r * 0.45, by + r * 0.92, r * 0.26, tint(WAX.soot), a);
  // The orb and its stripes.
  drawCritterOrb(g, x, by, r, base, a);
  const band = tint(guard ? WAX.guardDark : WAX.soot);
  stripe(g, x, by, r, r * 0.18, r * 0.3, band, a * 0.9);
  stripe(g, x, by, r, r * 0.6, r * 0.24, band, a * 0.9);
  // Antennae.
  g.lineStyle(Math.max(0.7, r * 0.1), tint(WAX.soot), a);
  for (const side of [-1, 1]) {
    const ax = x + side * r * 0.32 + ca * r * 0.2;
    const tx = ax + side * r * 0.32 + ca * r * 0.35;
    const ty = by - r * 1.38;
    g.lineBetween(ax, by - r * 0.72, tx, ty);
    g.fillStyle(tint(WAX.soot), a);
    g.fillCircle(tx, ty, Math.max(0.8, r * 0.14));
  }
  drawCritterEyes(g, x, by - r * 0.12, r, heading, a, {
    squint: Phaser.Math.Clamp(look.hurt ?? 0, 0, 1) * 0.7,
    brow: guard ? 1 : 0,
    glow: guard ? 0xffe27a : undefined,
  });
  drawCritterGlint(g, x, by, r, a);
  if (look.honey) {
    g.fillStyle(tint(WAX.honeyLit), a * 0.95);
    g.fillCircle(x + r * 0.5, by + r * 0.7, r * 0.2);
  }
}

/** A dead bee falling out of the air: on its back, legs up, fading. */
export function drawFallenBee(g: Phaser.GameObjects.Graphics, tint: WaxColorFn, x: number, y: number, k: number): void {
  const a = 1 - k;
  const r = 6;
  g.fillStyle(0x000000, a * 0.18);
  g.fillEllipse(x, y + r, r * 1.6, r * 0.45);
  drawCritterOrb(g, x, y + k * 6, r, tint(WAX.dead), a);
  g.lineStyle(1.2, tint(WAX.soot), a);
  g.lineBetween(x - 3, y - 4 + k * 6, x - 4, y - 8 + k * 6);
  g.lineBetween(x + 3, y - 4 + k * 6, x + 4, y - 8 + k * 6);
  g.lineBetween(x - 2.5, y - 1 + k * 6, x + 2.5, y + 1.5 + k * 6);
  g.lineBetween(x + 2.5, y - 1 + k * 6, x - 2.5, y + 1.5 + k * 6);
}

/** A short golden ribbon behind a honey-fed bee. Points oldest first. */
export function drawHoneyTrail(
  g: Phaser.GameObjects.Graphics, tint: WaxColorFn, pts: ReadonlyArray<{ x: number; y: number }>, alpha = 1,
): void {
  for (let i = 1; i < pts.length; i++) {
    const k = i / pts.length;
    g.lineStyle(1 + 3.2 * k, tint(i % 2 ? WAX.honeyLit : WAX.honey), alpha * 0.65 * k);
    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  }
}

/**
 * The Queen Bee: the whole swarm pressed into one critter. A big striped orb, a long striped
 * abdomen behind it, four glassy wings, ball hands, a gilt comb crown and a heavy stinger.
 * `pulse` 0…1 is a sting pulse (the aura biting).
 */
export function drawQueen(
  g: Phaser.GameObjects.Graphics, tint: WaxColorFn,
  x: number, y: number, facing: number, t: number, alpha: number, royal: boolean, pulse = 0,
): void {
  const a = alpha;
  const r = 24;
  const ca = Math.cos(facing);
  const by = y + Math.sin(t * 3.2) * 2;
  // Royal glow on the floor and the sting aura.
  g.fillStyle(tint(royal ? WAX.royal : WAX.honeyLit), a * (0.12 + 0.12 * pulse));
  g.fillCircle(x, y + 6, r * 2.1);
  g.fillStyle(0x000000, a * 0.2);
  g.fillEllipse(x, y + r * 1.15, r * 2, r * 0.6);
  // Abdomen behind, on the side away from the facing.
  const ax = x - (ca >= 0 ? 1 : -1) * r * 0.95;
  const ay = by + r * 0.4;
  drawCritterOrb(g, ax, ay, r * 0.78, tint(WAX.bee), a);
  stripe(g, ax, ay, r * 0.78, -r * 0.2, r * 0.22, tint(WAX.soot), a * 0.9);
  stripe(g, ax, ay, r * 0.78, r * 0.22, r * 0.2, tint(WAX.soot), a * 0.9);
  g.fillStyle(tint(WAX.soot), a);
  const tipX = ax - (ca >= 0 ? 1 : -1) * r * 0.95;
  g.fillTriangle(tipX, ay + r * 0.1, ax - (ca >= 0 ? 1 : -1) * r * 0.6, ay - r * 0.2, ax - (ca >= 0 ? 1 : -1) * r * 0.6, ay + r * 0.35);
  // Four wings.
  const beat = Math.sin(t * 30);
  g.fillStyle(tint(royal ? WAX.royalLit : WAX.wing), a * 0.5);
  for (const side of [-1, 1]) {
    g.fillEllipse(x + side * r * 0.75, by - r * 1.0 + beat * 2 * side, r * 1.25, r * 0.62);
    g.fillEllipse(x + side * r * 0.55, by - r * 0.6 - beat * 2 * side, r * 0.9, r * 0.45);
  }
  g.lineStyle(1.2, tint(WAX.soot), a * 0.3);
  for (const side of [-1, 1]) g.strokeEllipse(x + side * r * 0.75, by - r * 1.0 + beat * 2 * side, r * 1.25, r * 0.62);
  // Ball hands and feet.
  drawCritterBall(g, x - r * 0.95, by + r * 0.35, r * 0.24, tint(WAX.soot), a);
  drawCritterBall(g, x + r * 0.95, by + r * 0.35, r * 0.24, tint(WAX.soot), a);
  drawCritterBall(g, x - r * 0.4, by + r * 0.95, r * 0.22, tint(WAX.soot), a);
  drawCritterBall(g, x + r * 0.4, by + r * 0.95, r * 0.22, tint(WAX.soot), a);
  // The head.
  drawCritterOrb(g, x, by, r, tint(WAX.bee), a);
  stripe(g, x, by, r, r * 0.45, r * 0.18, tint(WAX.soot), a * 0.9);
  stripe(g, x, by, r, r * 0.75, r * 0.14, tint(WAX.soot), a * 0.9);
  // Antennae curling forward.
  g.lineStyle(2, tint(WAX.soot), a);
  for (const side of [-1, 1]) {
    const tx = x + side * r * 0.55 + ca * 4;
    const ty = by - r * 1.5;
    g.lineBetween(x + side * r * 0.28, by - r * 0.82, tx, ty);
    g.fillStyle(tint(WAX.soot), a);
    g.fillCircle(tx, ty, 2.6);
  }
  drawCritterEyes(g, x, by - r * 0.1, r, facing, a, { brow: 0.6 });
  drawCritterGlint(g, x, by, r, a);
  // The crown: five gilt comb cells on a band, a gem in the middle.
  const cy = by - r * 0.86;
  g.fillStyle(tint(WAX.giltDeep), a);
  g.fillRoundedRect(x - 15, cy - 1, 30, 6, 2);
  for (let i = -2; i <= 2; i++) {
    const px = x + i * 6.2, py = cy - 3 - (2 - Math.abs(i)) * 2.4;
    g.fillStyle(tint(WAX.giltDeep), a);
    combCell(g, px, py, 4.3);
    g.fillStyle(tint(WAX.gilt), a);
    combCell(g, px, py, 3.3);
  }
  const gp = 0.75 + 0.25 * Math.sin(t * 5);
  g.fillStyle(tint(royal ? WAX.royal : WAX.guard), a * gp);
  combCell(g, x, cy - 7.8, 2.4);
}

/**
 * The Cluster Comb on the floor: a seven-cell plate whose six outer cells hold bees. Honey fills
 * the cells as it brews; cracks spread as the comb loses health.
 */
export function drawComb(
  g: Phaser.GameObjects.Graphics, tint: WaxColorFn,
  x: number, y: number, t: number, opts: { occupied: boolean[]; honey: number; hp: number; seed: number; alpha?: number },
): void {
  const a = opts.alpha ?? 1;
  const cr = 12;
  const step = cr * Math.sqrt(3);
  g.fillStyle(0x000000, a * 0.2);
  g.fillEllipse(x, y + 22, 74, 20);
  g.fillStyle(tint(WAX.honeyLit), a * (0.08 + 0.1 * opts.honey));
  g.fillCircle(x, y, 46 + 6 * Math.sin(t * 3));
  const centres: Array<[number, number]> = [[x, y]];
  for (let i = 0; i < 6; i++) {
    const ang = i * Math.PI / 3;
    centres.push([x + Math.cos(ang) * step, y + Math.sin(ang) * step]);
  }
  centres.forEach(([cx, cy], i) => {
    g.fillStyle(tint(WAX.deep), a);
    combCell(g, cx, cy, cr + 1.4);
    g.fillStyle(tint(WAX.wax), a);
    combCell(g, cx, cy, cr - 0.6);
    // Honey fills from the bottom of every cell up.
    const fill = Phaser.Math.Clamp(opts.honey * 1.15 - (i === 0 ? 0 : 0.08), 0, 1);
    if (fill > 0.02) {
      g.fillStyle(tint(WAX.honey), a * 0.95);
      combCell(g, cx, cy + (1 - fill) * cr * 0.4, (cr - 2.6) * (0.4 + 0.6 * fill));
      g.fillStyle(tint(WAX.honeyLit), a * 0.7);
      g.fillEllipse(cx - 2, cy - 2 + (1 - fill) * cr * 0.3, 5, 2.4);
    }
    if (i > 0 && opts.occupied[i - 1]) {
      // A bee curled up in the cell: its face and two wing tips peeking out.
      const bob = Math.sin(t * 6 + i) * 0.8;
      drawCritterOrb(g, cx, cy + bob, 6.2, tint(WAX.bee), a);
      stripe(g, cx, cy + bob, 6.2, 2.4, 1.8, tint(WAX.soot), a);
      drawCritterEyes(g, cx, cy - 1 + bob, 6.2, Math.PI / 2, a, { squint: 0.6 });
    }
  });
  // Cracks as the comb is broken.
  const dmg = 1 - Phaser.Math.Clamp(opts.hp, 0, 1);
  if (dmg > 0.15) {
    g.lineStyle(1.4, tint(WAX.soot), a * 0.8);
    const n = Math.ceil(dmg * 6);
    for (let i = 0; i < n; i++) {
      const ang = wnoise(opts.seed, i) * TAU;
      const l = 14 + wnoise(opts.seed, i + 9) * 18;
      const mx = x + Math.cos(ang + 0.3) * l * 0.5, my = y + Math.sin(ang + 0.3) * l * 0.5;
      g.lineBetween(x + Math.cos(ang) * 4, y + Math.sin(ang) * 4, mx, my);
      g.lineBetween(mx, my, x + Math.cos(ang) * l, y + Math.sin(ang) * l);
    }
  }
}

/** A flying shard of comb: a three-cell chip, spinning, honey dripping off it. */
export function drawCombShard(
  g: Phaser.GameObjects.Graphics, tint: WaxColorFn, x: number, y: number, size: number, rot: number, alpha = 1,
): void {
  const r = size;
  for (let i = 0; i < 3; i++) {
    const ang = rot + i * TAU / 3;
    const cx = x + Math.cos(ang) * r * 0.9, cy = y + Math.sin(ang) * r * 0.9;
    g.fillStyle(tint(WAX.deep), alpha);
    combCell(g, cx, cy, r * 0.95, rot);
    g.fillStyle(tint(i === 0 ? WAX.honey : WAX.wax), alpha);
    combCell(g, cx, cy, r * 0.7, rot);
  }
  g.fillStyle(tint(WAX.honeyLit), alpha * 0.9);
  g.fillCircle(x, y + r * 1.4, r * 0.3);
}

// ── Effects ───────────────────────────────────────────────────────────────

export class WaxFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: WaxColorFn = (c) => c) {
    super(scene, tint);
  }

  /** A hexagonal blast: a hexagon racing out, honey cells flung off its corners, a hot centre. */
  hexBlast(x: number, y: number, r: number, depth = 15): void {
    if (r >= 40) this.flashIn(x, y, r * 0.35, WAX.cream, WAX.honeyLit, depth + 1);
    const ms = 260 + r * 2.4;
    this.anim(depth, ms, (g, t) => {
      const e = easeOut(t);
      const rr = r * (0.25 + 0.75 * e);
      g.fillStyle(this.tint(WAX.honeyLit), 0.3 * (1 - t));
      combCell(g, x, y, rr);
      g.lineStyle(Math.max(1.5, r * 0.06) * (1 - t) + 0.5, this.tint(WAX.honey), 0.9 * (1 - t));
      strokeComb(g, x, y, rr);
      g.lineStyle(1, this.tint(WAX.cream), 0.8 * (1 - t));
      strokeComb(g, x, y, rr * 0.7);
      for (let i = 0; i < 6; i++) {
        const ang = Math.PI / 6 + i * TAU / 6;
        g.fillStyle(this.tint(WAX.honey), 0.9 * (1 - t));
        combCell(g, x + Math.cos(ang) * rr, y + Math.sin(ang) * rr, Math.max(2, r * 0.08) * (1 - t * 0.5));
      }
    });
  }

  /** Honey released: a thick amber ring of cells and fat drops. */
  honeyBurst(x: number, y: number, r: number, depth = 14): void {
    const cells = Phaser.Math.Clamp(Math.round(r / 9), 8, 24);
    this.anim(depth, 520, (g, t) => {
      const e = easeOut(t);
      const rr = 6 + (r - 6) * e;
      for (let i = 0; i < cells; i++) {
        const a = (i / cells) * TAU + t * 0.8;
        g.fillStyle(this.tint(WAX.honey), 0.85 * (1 - t));
        combCell(g, x + Math.cos(a) * rr, y + Math.sin(a) * rr, 3 + 2 * (1 - t), a);
      }
    });
  }

  /** A sting landing: a little star of soot and a honey ring. */
  sting(x: number, y: number, guard = false, depth = 15): void {
    this.anim(depth, 200, (g, t) => {
      const e = easeOut(t);
      g.lineStyle(1.6 * (1 - t) + 0.4, this.tint(guard ? WAX.guard : WAX.honeyLit), 0.9 * (1 - t));
      g.strokeCircle(x, y, 3 + 10 * e);
      g.lineStyle(1.2, this.tint(WAX.soot), 0.8 * (1 - t));
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.4;
        g.lineBetween(x + Math.cos(a) * 3, y + Math.sin(a) * 3, x + Math.cos(a) * (5 + 6 * e), y + Math.sin(a) * (5 + 6 * e));
      }
    });
  }

  /** The Pincher's jaws meeting: two arcs of wind slamming shut and a comb ring. */
  snap(x: number, y: number, ang: number, depth = 15): void {
    this.anim(depth, 300, (g, t) => {
      const e = easeOut(t);
      g.lineStyle(4 * (1 - t) + 1, this.tint(WAX.pale), 0.85 * (1 - t));
      for (const side of [-1, 1]) {
        g.beginPath();
        g.arc(x, y, 18 + 26 * e, ang + side * 0.3, ang + side * 1.5, side < 0);
        g.strokePath();
      }
      g.lineStyle(2 * (1 - t), this.tint(WAX.honeyLit), 0.8 * (1 - t));
      strokeComb(g, x, y, 10 + 30 * e, ang);
    });
  }

  /** A formation change: a quick ring of wing-dust around the swarm. */
  regroup(x: number, y: number, r: number, depth = 14): void {
    this.anim(depth, 340, (g, t) => {
      const e = easeOut(t);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + t * 2;
        g.fillStyle(this.tint(WAX.pale), 0.6 * (1 - t));
        g.fillCircle(x + Math.cos(a) * r * (0.6 + 0.4 * e), y + Math.sin(a) * r * (0.6 + 0.4 * e), 2 * (1 - t) + 0.5);
      }
    });
  }

  /** The swarm pressing itself into the Queen, or bursting back out of her. */
  queenBurst(x: number, y: number, inward: boolean, depth = 15): void {
    this.flashIn(x, y, 30, WAX.cream, WAX.honeyLit, depth + 1);
    this.anim(depth, 480, (g, t) => {
      const e = easeOut(t);
      const r = inward ? 110 - 80 * e : 30 + 90 * e;
      g.lineStyle(3 * (1 - t) + 0.5, this.tint(WAX.gilt), 0.85 * (1 - t));
      strokeComb(g, x, y, r);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU;
        g.fillStyle(this.tint(WAX.honey), 0.8 * (1 - t));
        combCell(g, x + Math.cos(a) * r, y + Math.sin(a) * r, 3, a);
      }
    });
  }

  /** Mastery — the Honey Shell cracking: comb shards flying off and a splash of honey. */
  shellCrack(x: number, y: number, depth = 15): void {
    this.honeyBurst(x, y, 60, depth);
    const shards = Array.from({ length: 10 }, (_, i) => ({ a: (i / 10) * TAU + Math.random() * 0.3, v: 70 + Math.random() * 80, spin: Math.random() * 6 }));
    this.anim(depth + 1, 520, (g, t) => {
      const e = easeOut(t);
      for (const c of shards) {
        g.fillStyle(this.tint(WAX.honeyLit), (1 - t) * 0.95);
        combCell(g, x + Math.cos(c.a) * (40 + c.v * e * 0.5), y + Math.sin(c.a) * (36 + c.v * e * 0.45) + 40 * t * t, 3.4 * (1 - t * 0.4), c.spin + t * 5);
      }
    });
  }

  /** Mastery — the Honey Shell setting again: a ring of cells closing in on the swarm. */
  shellForm(x: number, y: number, depth = 15): void {
    this.anim(depth, 380, (g, t) => {
      const e = easeOut(t);
      const r = 90 - 30 * e;
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * TAU;
        g.fillStyle(this.tint(WAX.honey), 0.85 * (0.3 + 0.7 * t));
        combCell(g, x + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.9, 3.4, ang);
      }
    });
  }
}

/** Mastery — the Honey Shell: a ring of honey cells around the swarm, slowly turning. */
export function drawHoneyShell(g: Phaser.GameObjects.Graphics, tint: WaxColorFn, x: number, y: number, r: number, t: number, alpha = 1): void {
  const n = Math.max(12, Math.round(r / 5));
  g.lineStyle(1.4, tint(WAX.honeyLit), alpha * 0.35);
  g.strokeCircle(x, y, r);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + t * 0.4;
    g.fillStyle(tint(WAX.deep), alpha * 0.55);
    combCell(g, x + Math.cos(ang) * r, y + Math.sin(ang) * r, 3.6, ang);
    g.fillStyle(tint(WAX.honey), alpha * 0.75);
    combCell(g, x + Math.cos(ang) * r, y + Math.sin(ang) * r, 2.6, ang);
  }
}

// ── The character (menus and portraits) ───────────────────────────────────

const WAX_AVATAR: AvatarSpec = {
  hands: [
    { r: 9, color: WAX.honey, alpha: 0.25 },
    { r: 6.6, color: WAX.soot, alpha: 1 },
    { r: 4.2, color: WAX.umber, alpha: 0.95 },
    { r: 1.7, color: WAX.cream, alpha: 0.8, ox: -2, oy: -2 },
  ],
  eyeWhite: WAX.cream,
  eyePupil: WAX.soot,
  squash: { div: 12, x: 0.42, y: 0.24 },
};

/**
 * The portrait rig: one big worker bee (the body sprite `elem-wax` is the striped orb), with
 * wings, antennae and a stinger, and a few of the swarm doing laps around it. In the arena the
 * kit draws the swarm itself and never stands this rig up. The mastery tell is the royal crown.
 */
export class WaxAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = waxMaster;
  constructor(scene: Phaser.Scene, tint: WaxColorFn, depth = 6) {
    super(scene, tint, depth, WAX_AVATAR);
  }

  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? WAX.royalLit : WAX.cream);
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    g.fillStyle(this.tint(this.mastered ? WAX.royal : WAX.honeyLit), a * 0.1 * this.intensity);
    g.fillEllipse(x, y + 8, 64 * this.intensity, 28 * this.intensity);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    // Two soot stripes across the lower body, clear of the eye band.
    stripe(g, x, y, 20, 7, 4.5, this.tint(WAX.soot), alpha * 0.9);
    stripe(g, x, y, 20, 14, 3.5, this.tint(WAX.soot), alpha * 0.9);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const t = this.t;
    const beat = Math.sin(t * 40);
    // Wings.
    g.fillStyle(this.tint(this.mastered ? WAX.royalLit : WAX.wing), alpha * 0.55);
    g.fillEllipse(x - 15, y - 20 - beat * 2, 20, 12 + beat * 2);
    g.fillEllipse(x + 15, y - 20 + beat * 2, 20, 12 - beat * 2);
    g.lineStyle(1, this.tint(WAX.soot), alpha * 0.3);
    g.strokeEllipse(x - 15, y - 20 - beat * 2, 20, 12 + beat * 2);
    g.strokeEllipse(x + 15, y - 20 + beat * 2, 20, 12 - beat * 2);
    // Antennae.
    g.lineStyle(1.8, this.tint(WAX.soot), alpha);
    for (const side of [-1, 1]) {
      g.lineBetween(x + side * 6, y - 17, x + side * 11, y - 29);
      g.fillStyle(this.tint(WAX.soot), alpha);
      g.fillCircle(x + side * 11, y - 29, 2.4);
    }
    // Stinger.
    g.fillStyle(this.tint(WAX.soot), alpha);
    g.fillTriangle(x - 3, y + 19, x + 3, y + 19, x, y + 27);
    if (this.mastered) {
      const cy = y - 22;
      g.fillStyle(this.tint(WAX.giltDeep), alpha);
      g.fillRoundedRect(x - 11, cy - 1, 22, 5, 2);
      for (let i = -1; i <= 1; i++) {
        g.fillStyle(this.tint(WAX.gilt), alpha);
        combCell(g, x + i * 6, cy - 3 - (1 - Math.abs(i)) * 2, 3.2);
      }
      g.fillStyle(this.tint(WAX.royal), alpha);
      combCell(g, x, cy - 5, 1.8);
    }
    // A few of the swarm doing laps.
    for (let i = 0; i < 3; i++) {
      const ang = t * 1.4 + i * TAU / 3;
      const bx = x + Math.cos(ang) * 30, by = y + Math.sin(ang) * 12 - 4;
      drawBee(g, this.tint, bx, by, ang + Math.PI / 2, t, i * 3 + 1, { scale: 0.55, alpha, royal: this.mastered });
    }
  }
}
