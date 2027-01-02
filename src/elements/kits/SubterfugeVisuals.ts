import Phaser from 'phaser';
import { TOMMY_FORE, TOMMY_GRIP, drawTommyGun } from './SubterfugeHeistVisuals';
import { AvatarSpec, ArmHold, ArmPose, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { subterfugeMaster } from './mastery/Looks2';

/**
 * Shared drawing kit for everything Subterfuge renders: the made-man rig (gloved hands, a fedora
 * with the week's takings stuffed in the hatband, a cigarette that is always lit), the bribe /
 * retainer / smoke auras, and every one-shot effect its daggers, guns and hires throw off.
 *
 * The generic halves — the tween-backed animation runner and the character rig itself — live in
 * ElementVisuals.ts. What stays here is what makes Subterfuge Subterfuge: the banknote.
 *
 * Every other element pays for its abilities with a cooldown. This one pays *cash*: recruits cost
 * money, bribes cost money, reloading costs money, and the mastery is literally a bigger wallet.
 * So the primitive is a banknote, and it is in everything — a hit sprays it, a bribe blooms it, a
 * recruit is hired out of a fistful of it, and the character wears it in his hat. Whatever
 * Subterfuge is doing, somebody is getting paid.
 */

/** `(base) => displayed` — SkinsKit.subterfugeColor bound to one owner. */
export type SubColorFn = ColorFn;

export type { ArmGesture, ArmHold } from './ElementVisuals';

export const SUB = {
  /** The suit. */
  ink: 0x0a0a0a,
  charcoal: 0x1a1a1a,
  slate: 0x2b2226,
  graphite: 0x3d3238,
  /** The house colour. */
  wine: 0x552222,
  crimson: 0xcc2233,
  blood: 0xdd2233,
  scarlet: 0xff3344,
  /** The money. */
  paper: 0xe8e2d0,
  paperShade: 0xc9c2ad,
  gold: 0xffdd33,
  brass: 0xddaa00,
  moneyGreen: 0x66dd66,
  /** Steel: daggers, guns, the specialist's plate. */
  steel: 0xc8ccd8,
  steelHi: 0xf0f4ff,
  white: 0xffffff,
  /** Smoke, and what is left after the fire. */
  ash: 0x9a9a92,
  ashDark: 0x5e5e57,
  ember: 0xff5522,
  flame: 0xff8844,
  /** The hires, each with its own trim. */
  rust: 0xdd6633,
  olive: 0x226633,
  navy: 0x444466,
  haze: 0x8899dd,
  wood: 0x885522,
  /** Borrowed light: the disco ball and the treachery that steals it. */
  neon: 0xcc88ff,
  volt: 0xffee00,
  acid: 0x66ff33,
} as const;

export interface Pt { x: number; y: number }

// ── Path helpers ──────────────────────────────────────────────────────────

function fillPts(g: Phaser.GameObjects.Graphics, pts: Pt[]): void {
  if (pts.length < 3) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fillPath();
}

function strokePts(g: Phaser.GameObjects.Graphics, pts: Pt[], close = false): void {
  if (pts.length < 2) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
  g.strokePath();
}

/** Local-to-world for a shape drawn along `angle` at (cx, cy). */
function frame(cx: number, cy: number, angle: number): (lx: number, ly: number) => Pt {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return (lx, ly) => ({ x: cx + lx * cos - ly * sin, y: cy + lx * sin + ly * cos });
}

// ── The primitive ─────────────────────────────────────────────────────────

/**
 * Subterfuge's primitive: a **banknote** — a long rectangle whose far half is folded over by
 * `fold`, so the sheet creases along its middle instead of staying a flat card.
 *
 * The crease is the whole trick. A flat rectangle tumbling through the air reads as a domino;
 * a rectangle that visibly bends across its short axis reads as paper, and paper is what makes
 * a spray of these read as *money* rather than as debris.
 */
export function banknote(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number, angle: number,
  len: number, halfW: number, fold = 0.4,
): void {
  const at = frame(cx, cy, angle);
  const half = len / 2;
  // The fold pinches the sheet at the crease and lifts the far half toward edge-on.
  const creaseW = halfW * (1 - fold * 0.45);
  const farW = halfW * (1 - fold * 0.85);
  const farX = half * (1 - fold * 0.35);
  fillPts(g, [
    at(-half, -halfW), at(0, -creaseW), at(farX, -farW),
    at(farX, farW), at(0, creaseW), at(-half, halfW),
  ]);
}

/**
 * The note in five passes: a dropped shadow, the paper, the engraved border, the seal in the
 * middle and a denomination in one corner.
 *
 * The seal matters more than it should: a plain pale rectangle at gameplay zoom is a scrap of
 * litter, and a single dark oval in the centre of it is the difference between litter and cash.
 */
export function banknoteLayered(
  g: Phaser.GameObjects.Graphics, tint: SubColorFn,
  cx: number, cy: number, angle: number, len: number, halfW: number,
  alpha: number, fold = 0.4, seal: number = SUB.crimson,
): void {
  g.fillStyle(tint(SUB.ink), alpha * 0.45);
  banknote(g, cx + 1, cy + 1.8, angle, len * 1.04, halfW * 1.1, fold);

  g.fillStyle(tint(SUB.paper), alpha);
  banknote(g, cx, cy, angle, len, halfW, fold);
  // Shaded far half, so the crease reads as a crease rather than as a printed line.
  const at = frame(cx, cy, angle);
  const half = len / 2;
  const creaseW = halfW * (1 - fold * 0.45);
  const farW = halfW * (1 - fold * 0.85);
  const farX = half * (1 - fold * 0.35);
  g.fillStyle(tint(SUB.paperShade), alpha * 0.9);
  fillPts(g, [at(0, -creaseW), at(farX, -farW), at(farX, farW), at(0, creaseW)]);

  if (len < 9) return;
  g.lineStyle(Math.max(0.6, len * 0.035), tint(seal), alpha * 0.8);
  strokePts(g, [
    at(-half * 0.86, -halfW * 0.66), at(farX * 0.86, -farW * 0.66),
    at(farX * 0.86, farW * 0.66), at(-half * 0.86, halfW * 0.66),
  ], true);
  g.fillStyle(tint(seal), alpha * 0.85);
  g.fillEllipse(cx, cy, len * 0.2, halfW * 0.95);
  g.fillStyle(tint(SUB.gold), alpha * 0.9);
  const corner = at(-half * 0.72, 0);
  g.fillCircle(corner.x, corner.y, halfW * 0.34);
}

// ── Element shapes ────────────────────────────────────────────────────────

/**
 * A stiletto: a long needle blade off a short crossguard, with a wrapped grip and a pommel.
 *
 * The click ability throws three of these and recalls them, so they have to read at speed and
 * from any angle — hence the crossguard, which is the one part of a knife that stays visible
 * when the blade is edge-on to you.
 */
export function stiletto(
  g: Phaser.GameObjects.Graphics, tint: SubColorFn,
  cx: number, cy: number, angle: number, len: number,
  trim: number, alpha: number,
): void {
  const at = frame(cx, cy, angle);
  const w = len * 0.09;
  g.fillStyle(tint(SUB.ink), alpha * 0.45);
  fillPts(g, [at(-len * 0.4 + 1, -w + 1.6), at(len * 0.6 + 1, 1.6), at(-len * 0.4 + 1, w + 1.6)]);
  // Blade: a long isoceles needle with a bright spine down the middle.
  g.fillStyle(tint(SUB.steel), alpha);
  fillPts(g, [at(-len * 0.1, -w), at(len * 0.6, 0), at(-len * 0.1, w)]);
  g.lineStyle(Math.max(0.7, len * 0.045), tint(SUB.steelHi), alpha * 0.9);
  strokePts(g, [at(-len * 0.06, 0), at(len * 0.52, 0)]);
  // Crossguard.
  g.fillStyle(tint(trim), alpha);
  fillPts(g, [at(-len * 0.16, -w * 2.1), at(-len * 0.06, -w * 2.1), at(-len * 0.06, w * 2.1), at(-len * 0.16, w * 2.1)]);
  // Grip and pommel.
  g.fillStyle(tint(SUB.charcoal), alpha);
  fillPts(g, [at(-len * 0.42, -w * 0.8), at(-len * 0.16, -w * 0.9), at(-len * 0.16, w * 0.9), at(-len * 0.42, w * 0.8)]);
  g.fillStyle(tint(trim), alpha);
  const p = at(-len * 0.46, 0);
  g.fillCircle(p.x, p.y, w * 1.15);
}

/**
 * One of the hires: shoulders in a suit, a collar, a tie in the house colour, a fedora and a
 * pair of shades. `bulk` widens the silhouette (the thug), `plate` puts a shield across the
 * chest (the specialist), `hat` can be dropped for the money runner who is in too much of a
 * hurry to keep one on.
 */
export function suitFigure(
  g: Phaser.GameObjects.Graphics, tint: SubColorFn,
  x: number, y: number, facing: number, r: number, t: number, alpha: number,
  o: { body?: number; trim?: number; bulk?: number; plate?: boolean; hat?: boolean; bag?: boolean } = {},
): void {
  const body = o.body ?? SUB.charcoal;
  const trim = o.trim ?? SUB.blood;
  const bulk = o.bulk ?? 1;
  const look = Math.cos(facing) < 0 ? -1 : 1;
  const bob = Math.sin(t * 4.2 + x * 0.05) * 1.2;
  const cy = y + bob;

  g.fillStyle(tint(SUB.ink), alpha * 0.4);
  g.fillEllipse(x, y + r * 0.95, r * 1.9, r * 0.55);
  // Shoulders: a trapezoid rather than a disc, which is what makes it read as a suit.
  g.fillStyle(tint(body), alpha);
  fillPts(g, [
    { x: x - r * 1.05 * bulk, y: cy + r * 0.85 },
    { x: x - r * 0.72 * bulk, y: cy - r * 0.15 },
    { x: x + r * 0.72 * bulk, y: cy - r * 0.15 },
    { x: x + r * 1.05 * bulk, y: cy + r * 0.85 },
  ]);
  // Lapels, opening into a V.
  g.fillStyle(tint(SUB.slate), alpha);
  fillPts(g, [{ x: x - r * 0.55, y: cy - r * 0.1 }, { x, y: cy + r * 0.6 }, { x: x - r * 0.1, y: cy - r * 0.14 }]);
  fillPts(g, [{ x: x + r * 0.55, y: cy - r * 0.1 }, { x, y: cy + r * 0.6 }, { x: x + r * 0.1, y: cy - r * 0.14 }]);
  // The tie.
  g.fillStyle(tint(trim), alpha);
  fillPts(g, [
    { x: x - r * 0.14, y: cy - r * 0.05 }, { x: x + r * 0.14, y: cy - r * 0.05 },
    { x: x + r * 0.1, y: cy + r * 0.75 }, { x: x - r * 0.1, y: cy + r * 0.75 },
  ]);
  if (o.plate) {
    // A riot shield strapped across the front.
    g.fillStyle(tint(SUB.navy), alpha * 0.95);
    fillPts(g, [
      { x: x - r * 0.85, y: cy - r * 0.05 }, { x: x + r * 0.85, y: cy - r * 0.05 },
      { x: x + r * 0.6, y: cy + r * 0.9 }, { x: x - r * 0.6, y: cy + r * 0.9 },
    ]);
    g.lineStyle(1.4, tint(SUB.haze), alpha * 0.9);
    strokePts(g, [{ x: x - r * 0.5, y: cy + r * 0.2 }, { x: x + r * 0.5, y: cy + r * 0.2 }]);
  }
  // Head and shades.
  g.fillStyle(tint(SUB.graphite), alpha);
  g.fillCircle(x, cy - r * 0.52, r * 0.52);
  g.fillStyle(tint(SUB.ink), alpha);
  fillPts(g, [
    { x: x - r * 0.46, y: cy - r * 0.62 }, { x: x + r * 0.46, y: cy - r * 0.62 },
    { x: x + r * 0.42, y: cy - r * 0.4 }, { x: x - r * 0.42, y: cy - r * 0.4 },
  ]);
  g.fillStyle(tint(SUB.scarlet), alpha * 0.8);
  g.fillCircle(x + look * r * 0.2, cy - r * 0.52, r * 0.09);
  if (o.hat !== false) {
    // Fedora: a crown with a dent, a band, and a brim wider on the near side.
    g.fillStyle(tint(SUB.ink), alpha);
    fillPts(g, [
      { x: x - r * 0.42, y: cy - r * 0.78 }, { x: x - r * 0.3, y: cy - r * 1.28 },
      { x: x + r * 0.3, y: cy - r * 1.28 }, { x: x + r * 0.42, y: cy - r * 0.78 },
    ]);
    g.fillStyle(tint(trim), alpha);
    fillPts(g, [
      { x: x - r * 0.42, y: cy - r * 0.86 }, { x: x + r * 0.42, y: cy - r * 0.86 },
      { x: x + r * 0.4, y: cy - r * 0.74 }, { x: x - r * 0.4, y: cy - r * 0.74 },
    ]);
    g.fillStyle(tint(SUB.ink), alpha);
    g.fillEllipse(x + look * r * 0.08, cy - r * 0.72, r * 1.5, r * 0.3);
  }
  if (o.bag) {
    // A satchel of takings swinging off the shoulder.
    const sw = Math.sin(t * 5 + x * 0.02) * r * 0.14;
    g.fillStyle(tint(SUB.wood), alpha);
    g.fillRect(x + look * r * 0.7 + sw - r * 0.28, cy + r * 0.2, r * 0.56, r * 0.46);
    g.fillStyle(tint(SUB.moneyGreen), alpha);
    g.fillRect(x + look * r * 0.7 + sw - r * 0.16, cy + r * 0.12, r * 0.32, r * 0.14);
  }
}

/** A drifting bank of cigarette smoke: overlapping lobes that roil on their own phases. */
export function smokeBank(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number, radius: number, seed: number, t: number,
  color: number, alpha: number, lobes = 7,
): void {
  g.fillStyle(color, alpha);
  for (let i = 0; i < lobes; i++) {
    const a = seed + (i / lobes) * TAU + t * 0.18;
    const d = radius * (0.24 + 0.36 * Math.abs(Math.sin(seed * 3 + i * 2.1)));
    const r = radius * (0.46 + 0.3 * Math.abs(Math.sin(seed + i * 1.7 + t * 0.9)));
    g.fillCircle(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.78, r);
  }
}

/** A lit cigarette: paper tube, a band of ash, and an ember that breathes. */
export function cigaretteShape(
  g: Phaser.GameObjects.Graphics, tint: SubColorFn,
  cx: number, cy: number, angle: number, len: number, burn: number, t: number, alpha: number,
): void {
  const at = frame(cx, cy, angle);
  const w = len * 0.14;
  // The tube shortens as it burns, so the stub is visibly nearly gone.
  const tip = len * (0.35 + burn * 0.65);
  g.fillStyle(tint(SUB.ink), alpha * 0.4);
  fillPts(g, [at(-len * 0.5 + 1, -w + 1.4), at(tip + 1, -w + 1.4), at(tip + 1, w + 1.4), at(-len * 0.5 + 1, w + 1.4)]);
  g.fillStyle(tint(SUB.paper), alpha);
  fillPts(g, [at(-len * 0.5, -w), at(tip, -w), at(tip, w), at(-len * 0.5, w)]);
  g.fillStyle(tint(SUB.brass), alpha);
  fillPts(g, [at(-len * 0.5, -w), at(-len * 0.24, -w), at(-len * 0.24, w), at(-len * 0.5, w)]);
  g.fillStyle(tint(SUB.ashDark), alpha * 0.9);
  fillPts(g, [at(tip - len * 0.12, -w), at(tip, -w), at(tip, w), at(tip - len * 0.12, w)]);
  const e = at(tip, 0);
  const glow = 0.6 + 0.4 * Math.sin(t * 3.1);
  g.fillStyle(tint(SUB.ember), alpha * 0.35 * glow);
  g.fillCircle(e.x, e.y, w * 2.4);
  g.fillStyle(tint(SUB.ember), alpha * (0.7 + 0.3 * glow));
  g.fillCircle(e.x, e.y, w * 1.05);
}

/** A mirrorball: a facetted sphere whose tiles catch the light as it turns. */
export function discoBallShape(
  g: Phaser.GameObjects.Graphics, tint: SubColorFn,
  cx: number, cy: number, radius: number, spin: number, alpha: number,
): void {
  g.fillStyle(tint(SUB.ink), alpha * 0.4);
  g.fillCircle(cx + 1, cy + 2, radius * 1.03);
  g.fillStyle(tint(SUB.slate), alpha);
  g.fillCircle(cx, cy, radius);
  // Tiles: latitude bands sliced into facets, each lit by where it is in the turn.
  for (let row = -2; row <= 2; row++) {
    const ry = (row / 3) * radius;
    const rw = Math.sqrt(Math.max(0, radius * radius - ry * ry));
    const cols = 9;
    for (let c = 0; c < cols; c++) {
      const a = spin + (c / cols) * TAU + row * 0.2;
      const lit = Math.max(0, Math.cos(a));
      if (Math.sin(a) < 0) continue; // back of the ball
      const tx = cx + Math.cos(a) * rw * 0.92;
      const tw = rw * 0.16 * Math.abs(Math.sin(a));
      g.fillStyle(tint(lit > 0.75 ? SUB.white : lit > 0.35 ? SUB.steelHi : SUB.steel), alpha * (0.35 + lit * 0.6));
      g.fillRect(tx - tw / 2, cy + ry - radius * 0.14, tw, radius * 0.28);
    }
  }
  g.lineStyle(1.2, tint(SUB.ink), alpha * 0.5);
  g.strokeCircle(cx, cy, radius);
  // The beams it throws.
  for (let i = 0; i < 6; i++) {
    const a = spin * 1.6 + (i / 6) * TAU;
    g.fillStyle(tint(SUB.neon), alpha * 0.16);
    fillPts(g, [
      { x: cx, y: cy },
      { x: cx + Math.cos(a - 0.08) * radius * 6, y: cy + Math.sin(a - 0.08) * radius * 6 },
      { x: cx + Math.cos(a + 0.08) * radius * 6, y: cy + Math.sin(a + 0.08) * radius * 6 },
    ]);
  }
}

// ── SubterfugeFx ──────────────────────────────────────────────────────────

export interface SubDealOpts {
  /** Notes thrown clear. Defaults to radius/9. */
  notes?: number;
  /** Concentric rings. Defaults to 2. */
  rings?: number;
  duration?: number;
  depth?: number;
  color?: number;
  /** Leave a scorch on the floor. Default true. */
  mark?: boolean;
}

/**
 * One-shot Subterfuge effects. Cheap to construct — build one per owner and hand it that
 * owner's colour mapper.
 */
export class SubterfugeFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: SubColorFn = (c) => c) {
    super(scene, tint);
  }

  // `color: number` is spelled out on every signature below: without it TypeScript infers the
  // literal type of the SUB default and refuses every other palette entry at the call site.

  /** Blown-out core — the first two frames of any real impact. */
  flash(x: number, y: number, radius: number, depth = 9, color: number = SUB.scarlet): void {
    this.flashIn(x, y, radius, SUB.white, color, depth);
  }

  /**
   * An expanding ring. Segment count scales with the radius, because a big blast drawn with
   * twelve segments reads as a dodecagon rather than as a shockwave.
   */
  ring(
    x: number, y: number, from: number, to: number, color: number,
    duration = 420, depth = 8, width = 3,
  ): void {
    const n = Phaser.Math.Clamp(Math.round(to / 5), 16, 64);
    const jitter = Array.from({ length: n }, () => 0.92 + Math.random() * 0.16);
    this.anim(depth, duration, (g, t) => {
      const r = from + (to - from) * easeOut(t);
      g.lineStyle(width * (1 - t * 0.5), this.tint(color), (1 - t) * 0.9);
      const pts: Pt[] = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU;
        const rr = r * jitter[i % n];
        pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
      }
      strokePts(g, pts, true);
    });
  }

  /** Cash thrown into the air, tumbling as it falls. */
  cash(
    x: number, y: number, count: number,
    o: { speed?: number; spread?: number; angle?: number; size?: number; life?: number; depth?: number; seal?: number; gravity?: number } = {},
  ): void {
    const speed = o.speed ?? 220;
    const spread = o.spread ?? Math.PI;
    const baseAngle = o.angle ?? 0;
    const size = o.size ?? 16;
    const life = o.life ?? 760;
    const depth = o.depth ?? 9;
    const seal = o.seal ?? SUB.crimson;
    const gravity = o.gravity ?? 46;

    const parts = Array.from({ length: count }, () => ({
      a: baseAngle + (Math.random() - 0.5) * spread * 2,
      v: speed * (0.4 + Math.random()),
      s: size * (0.6 + Math.random() * 0.7),
      spin: (Math.random() - 0.5) * 11,
      flip: 3 + Math.random() * 5,
      delay: Math.random() * 0.2,
    }));
    this.anim(depth, life, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const d = p.v * easeOut(lt) * (life / 1000);
        // Notes flutter down rather than flying straight — they are paper.
        const fall = gravity * lt * lt;
        const flutter = Math.sin(lt * p.flip * 3) * 6;
        banknoteLayered(g, this.tint,
          x + Math.cos(p.a) * d + flutter, y + Math.sin(p.a) * d + fall,
          p.a + p.spin * lt, p.s, p.s * 0.34,
          0.95 * (1 - lt * lt),
          // The fold breathes as it turns, which is what sells the tumble.
          0.2 + 0.6 * Math.abs(Math.sin(lt * p.flip)), seal);
      }
    });
  }

  /** Cordite and cigarette smoke lifting off something. */
  smoke(
    x: number, y: number, count: number,
    o: { speed?: number; spread?: number; angle?: number; size?: number; life?: number; depth?: number; color?: number; drift?: number } = {},
  ): void {
    const speed = o.speed ?? 60;
    const spread = o.spread ?? Math.PI;
    const baseAngle = o.angle ?? 0;
    const size = o.size ?? 5;
    const life = o.life ?? 820;
    const depth = o.depth ?? 8;
    const color = o.color ?? SUB.ash;
    const drift = o.drift ?? -30;

    const parts = Array.from({ length: count }, () => ({
      a: baseAngle + (Math.random() - 0.5) * spread * 2,
      v: speed * (0.3 + Math.random()),
      s: size * (0.5 + Math.random()),
      seed: Math.random() * TAU,
      delay: Math.random() * 0.25,
    }));
    this.anim(depth, life, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const d = p.v * easeOut(lt) * (life / 1000);
        smokeBank(g,
          x + Math.cos(p.a) * d + Math.sin(p.seed + lt * 3) * 6,
          y + Math.sin(p.a) * d + drift * lt,
          p.s * (1 + lt * 1.4), p.seed, lt * 3, this.tint(color), 0.55 * (1 - lt * lt), 5);
      }
    });
  }

  /**
   * A bullet: a hot tracer that snaps down the line, a muzzle flare at the gun and a puff of
   * cordite behind it. Every one of the spray's fifty rounds goes through here, so it is kept
   * to three cheap layers.
   */
  tracer(
    sx: number, sy: number, ex: number, ey: number,
    o: { color?: number; depth?: number; duration?: number; width?: number } = {},
  ): void {
    const color = o.color ?? SUB.scarlet;
    const depth = o.depth ?? 8;
    const dur = o.duration ?? 130;
    const w = o.width ?? 2.2;
    const ang = Math.atan2(ey - sy, ex - sx);
    this.anim(depth, dur, (g, t) => {
      const fade = 1 - t;
      // The round is drawn as a short travelling dash, not as a full-length beam.
      const head = Phaser.Math.Clamp(t * 3.2, 0, 1);
      const tail = Math.max(0, head - 0.4);
      const hx = sx + (ex - sx) * head, hy = sy + (ey - sy) * head;
      const tx = sx + (ex - sx) * tail, ty = sy + (ey - sy) * tail;
      g.lineStyle(w * 1.9, this.tint(color), fade * 0.3);
      strokePts(g, [{ x: tx, y: ty }, { x: hx, y: hy }]);
      g.lineStyle(w, this.tint(color), fade * 0.95);
      strokePts(g, [{ x: tx, y: ty }, { x: hx, y: hy }]);
      g.lineStyle(w * 0.4, this.tint(SUB.white), fade);
      strokePts(g, [{ x: tx, y: ty }, { x: hx, y: hy }]);
      // Muzzle flare: a four-pointed star at the gun for the first frames only.
      if (t > 0.35) return;
      const fk = 1 - t / 0.35;
      g.fillStyle(this.tint(SUB.gold), fk * 0.9);
      for (let i = 0; i < 4; i++) {
        const a = ang + i * (Math.PI / 2) + 0.4;
        fillPts(g, [
          { x: sx + Math.cos(a) * 12 * fk, y: sy + Math.sin(a) * 12 * fk },
          { x: sx + Math.cos(a + 0.5) * 3.5 * fk, y: sy + Math.sin(a + 0.5) * 3.5 * fk },
          { x: sx + Math.cos(a - 0.5) * 3.5 * fk, y: sy + Math.sin(a - 0.5) * 3.5 * fk },
        ]);
      }
      g.fillStyle(this.tint(SUB.white), fk);
      g.fillCircle(sx, sy, 3.2 * fk);
    });
  }

  /**
   * A transaction going badly: white core, a shockwave, banknotes flung clear, cordite, and a
   * scorch mark left on the pavement.
   */
  deal(x: number, y: number, radius: number, o: SubDealOpts = {}): void {
    const color = o.color ?? SUB.scarlet;
    const bits = o.notes ?? Math.max(4, Math.round(radius / 9));
    const rings = o.rings ?? 2;
    const dur = o.duration ?? Math.round(360 + radius * 1.2);
    const depth = o.depth ?? 9;

    if (o.mark !== false) this.scorch(x, y, radius * 0.55, depth - 6);
    this.flash(x, y, radius * 0.42, depth + 2, color);
    for (let i = 0; i < rings; i++) {
      this.scene.time.delayedCall(i * 80, () =>
        this.ring(x, y, radius * 0.2, radius * (1 + i * 0.28),
          i === 0 ? color : SUB.gold, Math.round(dur * (0.85 + i * 0.2)), depth, 3 - i * 0.9));
    }
    this.cash(x, y, bits, {
      speed: radius * 2.1, size: 13 + radius / 10, life: Math.round(dur * 1.5), depth: depth + 1,
    });
    this.smoke(x, y, bits, { speed: radius * 1.2, size: 6, life: Math.round(dur * 1.7), depth });
  }

  /** A scorch, and the chalk outline of whatever used to be standing there. */
  scorch(x: number, y: number, radius: number, depth = 3, outline = false): void {
    const seed = Math.random() * TAU;
    this.anim(depth, outline ? 3200 : 1500, (g, t) => {
      const a = (t < 0.06 ? t / 0.06 : 1 - (t - 0.06) / 0.94) * 0.55;
      g.fillStyle(this.tint(SUB.ink), a * 0.7);
      for (let i = 0; i < 5; i++) {
        const ang = seed + i * 2.399;
        const d = radius * 0.35 * Math.abs(Math.sin(seed + i));
        g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.7, radius * (0.4 + 0.3 * Math.abs(Math.cos(seed + i))));
      }
      if (!outline) return;
      // The chalk outline: a lopsided body drawn round where they fell.
      g.lineStyle(2, this.tint(SUB.paper), a * 1.4);
      const pts: Pt[] = [];
      for (let i = 0; i <= 22; i++) {
        const ang = seed * 0.2 + (i / 22) * TAU;
        // Two lumps for the head and shoulders, then a sprawl.
        const rr = radius * (1.05 + 0.3 * Math.sin(ang * 3 + seed) + 0.16 * Math.sin(ang * 5));
        pts.push({ x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr * 0.72 });
      }
      strokePts(g, pts, true);
    });
  }

  /** A dagger's cut: a short bright arc with a couple of parallel scores behind it. */
  cut(
    x: number, y: number, angle: number, range: number,
    o: { color?: number; duration?: number; depth?: number; scores?: number } = {},
  ): void {
    const color = o.color ?? SUB.steelHi;
    const dur = o.duration ?? 220;
    const depth = o.depth ?? 10;
    const scores = o.scores ?? 2;
    this.anim(depth, dur, (g, t) => {
      const sweep = easeOut(t);
      const fade = 1 - easeIn(t);
      for (let s = 0; s < scores; s++) {
        const off = (s - (scores - 1) / 2) * 0.34;
        const arc: Pt[] = [];
        const from = angle - 0.7 + off;
        const to = from + 1.4 * sweep;
        for (let i = 0; i <= 8; i++) {
          const a = from + (to - from) * (i / 8);
          const rr = range * (0.6 + 0.4 * Math.sin((i / 8) * Math.PI));
          arc.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
        }
        g.lineStyle(3.6 - s * 0.9, this.tint(SUB.ink), fade * 0.5);
        strokePts(g, arc.map((p) => ({ x: p.x + 1, y: p.y + 1.6 })));
        g.lineStyle(2.4 - s * 0.6, this.tint(color), fade * 0.95);
        strokePts(g, arc);
      }
    });
  }

  /**
   * The Dark Treachery wind-up: black fog closing on the caster with banknotes spiralling
   * inward, so the two-second channel reads as a deal being struck rather than as a pause.
   */
  shakedown(
    x: number, y: number, radius: number, duration: number,
    o: { color?: number; depth?: number; follow?: () => { x: number; y: number } } = {},
  ): void {
    const color = o.color ?? SUB.ink;
    const depth = o.depth ?? 8;
    const follow = o.follow;
    this.anim(depth, duration, (g, t) => {
      const c = follow ? follow() : { x, y };
      const k = easeIn(t);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU - t * 2.6;
        const d = radius * (1.7 - k * 1.2);
        smokeBank(g, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d,
          radius * 0.36 * (0.6 + t), i * 1.7, t * 3, this.tint(color), 0.28 + 0.4 * t, 5);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + t * 4;
        const d = radius * (1.5 - k * 1.25);
        banknoteLayered(g, this.tint, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d,
          a + Math.PI / 2, 15 * (1 - t * 0.4), 5 * (1 - t * 0.4), 0.5 + 0.5 * t,
          0.3 + 0.5 * Math.abs(Math.sin(t * 9 + i)), SUB.gold);
      }
      g.fillStyle(this.tint(SUB.crimson), 0.1 + 0.55 * t * t);
      g.fillCircle(c.x, c.y, 4 + radius * 0.2 * t);
    });
  }

  /** Money changing hands: notes travelling from one point to another along a curve. */
  payment(
    sx: number, sy: number, tx: number, ty: number,
    o: { count?: number; duration?: number; depth?: number; seal?: number } = {},
  ): void {
    const count = o.count ?? 5;
    const dur = o.duration ?? 480;
    const depth = o.depth ?? 11;
    const seal = o.seal ?? SUB.gold;
    // A bowed path, so a handoff never looks like a laser between two dots.
    const mx = (sx + tx) / 2 - (ty - sy) * 0.22;
    const my = (sy + ty) / 2 + (tx - sx) * 0.22;
    const lags = Array.from({ length: count }, (_, i) => i / count * 0.4);
    this.anim(depth, dur, (g, t) => {
      for (let i = 0; i < count; i++) {
        const lt = Phaser.Math.Clamp((t - lags[i]) / (1 - lags[i]), 0, 1);
        if (lt <= 0) continue;
        const u = easeOut(lt);
        const a2 = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
        const px = a2 * sx + b * mx + c * tx;
        const py = a2 * sy + b * my + c * ty;
        banknoteLayered(g, this.tint, px, py, Math.atan2(ty - sy, tx - sx) + u * 5,
          14, 4.6, 1 - u * u, 0.3 + 0.55 * Math.abs(Math.sin(u * 9)), seal);
      }
    });
  }

  // ── Per-frame painters ──────────────────────────────────────────────────
  // Drawn into a Graphics the caller already owns, because these ride on live gameplay state:
  // a dagger's flight phase, a recruit's rank, how far down a cigarette has burned.

  /** A Molecular Cutter dagger, in flight, planted in the ground, or on its way back. */
  static drawDagger(
    g: Phaser.GameObjects.Graphics, tint: SubColorFn,
    x: number, y: number, angle: number, state: 'flying' | 'planted' | 'returning',
    trim: number, t: number, alpha: number, inWall = false,
  ): void {
    if (state === 'planted' && inWall) {
      // Buried to the guard in the wall it was thrown at, still humming.
      const a = angle + Math.sin(t * 38) * 0.03;
      g.fillStyle(tint(SUB.ink), alpha * 0.55);
      g.fillCircle(x + Math.cos(angle) * 8, y + Math.sin(angle) * 8, 5);
      g.lineStyle(1.2, tint(SUB.scarlet), alpha * 0.6);
      for (let i = -1; i <= 1; i++) {
        const c = angle + Math.PI + i * 0.9;
        g.lineBetween(x + Math.cos(angle) * 8, y + Math.sin(angle) * 8, x + Math.cos(angle) * 8 + Math.cos(c) * 9, y + Math.sin(angle) * 8 + Math.sin(c) * 9);
      }
      stiletto(g, tint, x - Math.cos(angle) * 3, y - Math.sin(angle) * 3, a, 24, trim, alpha);
      return;
    }
    if (state === 'planted') {
      // Stuck point-first in the floor, quivering, casting a shadow.
      g.fillStyle(tint(SUB.ink), alpha * 0.35);
      g.fillEllipse(x, y + 8, 16, 5);
      stiletto(g, tint, x, y - 6, Math.PI / 2 + Math.sin(t * 12) * 0.045, 22, trim, alpha);
      return;
    }
    // In flight: a motion streak behind it, longer on the recall because it comes back hard.
    const trail = state === 'returning' ? 5 : 3;
    for (let i = trail; i >= 1; i--) {
      stiletto(g, tint, x - Math.cos(angle) * i * 7, y - Math.sin(angle) * i * 7,
        angle, 20 - i, trim, alpha * 0.16 * (trail + 1 - i));
    }
    stiletto(g, tint, x, y, angle, 22, trim, alpha);
  }

  /** A Blade Dance bodyguard orbiting its owner. */
  static drawOrbitDagger(
    g: Phaser.GameObjects.Graphics, tint: SubColorFn,
    x: number, y: number, angle: number, trim: number, remaining: number, alpha: number,
  ): void {
    // The blade fades as the contract runs out, so "about to leave" is readable.
    const a = alpha * Phaser.Math.Clamp(remaining * 3, 0.35, 1);
    g.fillStyle(tint(trim), a * 0.18);
    g.fillCircle(x, y, 13);
    stiletto(g, tint, x, y, angle, 20, trim, a);
  }

  /** One of the hires, drawn from its live state. */
  static drawRecruit(
    g: Phaser.GameObjects.Graphics, tint: SubColorFn,
    x: number, y: number, facing: number, r: number, t: number, alpha: number,
    o: { type: 'lackey' | 'runner' | 'thug' | 'specialist' | 'bard'; inverted: boolean; reloading: boolean; ignited: boolean; enemy: boolean },
  ): void {
    if (o.ignited) {
      // Soul copy: it is on fire and it knows.
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + t * 3;
        const h = r * (0.9 + 0.5 * Math.abs(Math.sin(t * 7 + i)));
        g.fillStyle(tint(i % 2 === 0 ? SUB.ember : SUB.flame), alpha * 0.6);
        fillPts(g, [
          { x: x + Math.cos(a) * r * 0.8, y: y + Math.sin(a) * r * 0.5 },
          { x: x + Math.cos(a + 0.5) * r * 0.8, y: y + Math.sin(a + 0.5) * r * 0.5 },
          { x: x + Math.cos(a + 0.25) * r * 0.4, y: y - h },
        ]);
      }
    }
    // Level V wears the palette inside out; an enemy hire wears a duller red so the two
    // sides never blur together in a crowd.
    const body = o.inverted ? SUB.blood : SUB.charcoal;
    const trim = o.inverted ? SUB.ink : o.enemy ? SUB.wine : SUB.blood;
    suitFigure(g, tint, x, y, facing, r, t, alpha * (o.reloading ? 0.62 : 1), {
      body, trim,
      bulk: o.type === 'thug' ? 1.22 : o.type === 'runner' ? 0.85 : 1,
      plate: o.type === 'specialist',
      hat: o.type !== 'runner',
      bag: o.type === 'runner',
    });
    // Each type carries the tool it actually uses.
    const look = Math.cos(facing) < 0 ? -1 : 1;
    if (o.type === 'thug') {
      g.fillStyle(tint(SUB.wood), alpha);
      const bx = x + look * r * 0.95, by = y - r * 0.1;
      const ba = facing + Math.sin(t * 2) * 0.2;
      const at = frame(bx, by, ba);
      fillPts(g, [at(-2, -r * 0.11), at(r * 1.25, -r * 0.2), at(r * 1.25, r * 0.2), at(-2, r * 0.11)]);
    } else if (o.type === 'bard') {
      // A brass horn raised to the face, flaring out to a bell, with the tune coming out of it.
      const sway = Math.sin(t * 2.6) * 0.12;
      const at = frame(x + look * r * 0.5, y - r * 0.25, facing + sway);
      g.fillStyle(tint(SUB.brass), alpha);
      fillPts(g, [at(0, -r * 0.1), at(r * 0.95, -r * 0.42), at(r * 0.95, r * 0.42), at(0, r * 0.1)]);
      g.fillStyle(tint(SUB.gold), alpha);
      fillPts(g, [at(r * 0.95, -r * 0.42), at(r * 1.16, -r * 0.5), at(r * 1.16, r * 0.5), at(r * 0.95, r * 0.42)]);
      // Notes drifting off the bell — the whole point of the hire is that it is heard.
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.9 + i / 3) % 1;
        const n = at(r * (1.2 + p * 1.5), Math.sin(t * 3 + i * 2) * r * (0.3 + p * 0.7));
        g.fillStyle(tint(SUB.gold), alpha * (1 - p) * 0.9);
        g.fillCircle(n.x, n.y, 2.6 * (1 - p * 0.4));
        g.lineStyle(1.4, tint(SUB.gold), alpha * (1 - p) * 0.9);
        strokePts(g, [{ x: n.x + 2.2, y: n.y }, { x: n.x + 2.2, y: n.y - 6 * (1 - p * 0.4) }]);
      }
    } else if (o.type !== 'runner') {
      // A stubby machine pistol held across the body.
      g.fillStyle(tint(SUB.graphite), alpha);
      const at = frame(x + look * r * 0.75, y + r * 0.15, facing);
      fillPts(g, [at(-r * 0.2, -r * 0.14), at(r * 0.75, -r * 0.14), at(r * 0.75, r * 0.05), at(-r * 0.2, r * 0.05)]);
      fillPts(g, [at(-r * 0.2, 0), at(0, 0), at(-r * 0.06, r * 0.42), at(-r * 0.28, r * 0.42)]);
      if (o.reloading) {
        // The magazine hanging out of it says "not shooting" better than a dimmed sprite.
        g.fillStyle(tint(SUB.gold), alpha);
        const m = at(r * 0.1, r * 0.6);
        g.fillRect(m.x - 2, m.y - 4, 4, 9);
      }
    }
  }

  /** The disco ball from the Light copy, hanging and turning. */
  static drawDisco(
    g: Phaser.GameObjects.Graphics, tint: SubColorFn,
    x: number, y: number, t: number, alpha: number,
  ): void {
    // The wire it hangs from, so it reads as suspended rather than as floating.
    g.lineStyle(1.4, tint(SUB.graphite), alpha * 0.8);
    strokePts(g, [{ x, y: y - 200 }, { x, y: y - 22 }]);
    discoBallShape(g, tint, x, y, 22, t * 1.2, alpha);
  }

  /** A cloud of cigarette smoke sitting on the arena. */
  static drawSmokeCloud(
    g: Phaser.GameObjects.Graphics, tint: SubColorFn,
    x: number, y: number, radius: number, t: number, own: boolean, alpha: number,
    puffs: Array<{ ox: number; oy: number; r: number; phase: number; speed: number }>,
  ): void {
    // Your own cover is a thin haze you can see through; theirs is a wall.
    const col = own ? SUB.ash : SUB.ashDark;
    for (const p of puffs) {
      const drift = Math.sin(t * p.speed + p.phase) * radius * 0.12;
      smokeBank(g, x + p.ox + drift, y + p.oy + Math.cos(t * p.speed * 0.8 + p.phase) * radius * 0.08,
        p.r * (0.9 + 0.14 * Math.sin(t * p.speed * 1.3 + p.phase)), p.phase, t,
        tint(col), alpha * (own ? 0.3 : 0.62), 6);
    }
  }

  /** A cigarette being nursed by a fighter. */
  static drawCigarette(
    g: Phaser.GameObjects.Graphics, tint: SubColorFn,
    x: number, y: number, facing: number, burn: number, t: number, alpha: number,
  ): void {
    cigaretteShape(g, tint, x, y, facing * 0 + 0.12, 15, burn, t, alpha);
    void facing;
  }

  /** Atom-Nhilego's marked ground, counting down to the shot. */
  static drawNhilego(
    g: Phaser.GameObjects.Graphics, tint: SubColorFn,
    x: number, y: number, radius: number, charge: number, t: number, alpha: number,
  ): void {
    g.fillStyle(tint(SUB.neon), alpha * 0.12);
    g.fillCircle(x, y, radius);
    g.lineStyle(2, tint(SUB.neon), alpha * (0.4 + 0.5 * charge));
    g.strokeCircle(x, y, radius);
    // A closing crosshair, so the timer is legible from across the arena.
    const k = 1 - charge;
    for (let i = 0; i < 4; i++) {
      const a = t * 0.8 + i * (Math.PI / 2);
      g.lineStyle(2.4, tint(SUB.neon), alpha * (0.5 + 0.5 * charge));
      strokePts(g, [
        { x: x + Math.cos(a) * radius * (0.35 + k * 0.7), y: y + Math.sin(a) * radius * (0.35 + k * 0.7) },
        { x: x + Math.cos(a) * radius * (0.6 + k * 0.7), y: y + Math.sin(a) * radius * (0.6 + k * 0.7) },
      ]);
    }
    g.fillStyle(tint(SUB.white), alpha * charge * 0.8);
    g.fillCircle(x, y, radius * 0.14 * charge);
  }
}

// ── SubterfugeAura ────────────────────────────────────────────────────────

export type SubAuraStyle =
  | 'bribed'      // bought off — hitting softer, and embarrassed about it
  | 'ignited'     // Soul copy: burning down toward a burnout
  | 'retainer'    // Q+ On Retainer: a contract still open
  | 'covered'     // hidden inside your own smoke
  | 'stunned';    // clobbered by a thug

/**
 * A persistent Subterfuge effect riding on a fighter. One Graphics, driven by whoever owns it.
 *
 * The styles differ in *shape*, because two or three can be up at once: a bribe rains money on
 * you, an ignite climbs, a retainer hangs overhead like a
 * signed contract, cover pools at your feet and a stun rings your head.
 */
export class SubterfugeAura {
  private g: Phaser.GameObjects.Graphics;
  private t = 0;
  private intensity = 1;
  private angle = 0;

  constructor(
    scene: Phaser.Scene,
    private tint: SubColorFn,
    private style: SubAuraStyle,
    private radius: number,
    depth = 4,
  ) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  /** Usually a remaining fraction, 0–1. */
  setIntensity(v: number): void { this.intensity = v; }
  setAngle(a: number): void { this.angle = a; }

  update(delta: number, x: number, y: number, alpha = 1): void {
    if (!this.g.active) return;
    this.t += delta / 1000;
    const g = this.g;
    g.clear();
    if (alpha <= 0.02) return;
    const k = Phaser.Math.Clamp(this.intensity, 0, 1);
    const r = this.radius;
    const t = this.t;

    switch (this.style) {
      case 'bribed': {
        // Money raining down on them, and a censor bar across the eyes.
        for (let i = 0; i < 5; i++) {
          const p = (t * 0.65 + i / 5) % 1;
          const ox = Math.sin(i * 2.3 + t * 0.7) * r * 1.1;
          banknoteLayered(g, this.tint, x + ox, y - r * 1.6 + p * r * 3,
            i * 1.4 + t * 2.5, 15, 5, alpha * 0.9 * (1 - p * 0.4),
            0.25 + 0.6 * Math.abs(Math.sin(t * 5 + i)), SUB.gold);
        }
        g.fillStyle(this.tint(SUB.ink), alpha * 0.95);
        g.fillRect(x - r * 0.62, y - r * 0.34, r * 1.24, r * 0.34);
        g.fillStyle(this.tint(SUB.blood), alpha * 0.9);
        g.fillRect(x - r * 0.62, y - r * 0.34, r * 1.24 * k, 2);
        break;
      }
      case 'ignited': {
        // Fire climbing the body, dimming as the fuse runs out.
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU;
          const h = r * (0.6 + 0.8 * Math.abs(Math.sin(t * 8 + i * 1.7)));
          g.fillStyle(this.tint(i % 2 === 0 ? SUB.ember : SUB.flame), alpha * 0.55 * (0.4 + k * 0.6));
          fillPts(g, [
            { x: x + Math.cos(a) * r * 0.75, y: y + r * 0.4 },
            { x: x + Math.cos(a + 0.6) * r * 0.75, y: y + r * 0.4 },
            { x: x + Math.cos(a + 0.3) * r * 0.4, y: y + r * 0.4 - h },
          ]);
        }
        break;
      }
      case 'retainer': {
        // A signed contract hanging over your head, corner curling.
        const bob = Math.sin(t * 2.1) * 2.4;
        const cy = y - r * 1.9 + bob;
        g.fillStyle(this.tint(SUB.ink), alpha * 0.4);
        g.fillRect(x - 11, cy - 13, 23, 28);
        g.fillStyle(this.tint(SUB.paper), alpha * 0.95);
        fillPts(g, [
          { x: x - 12, y: cy - 15 }, { x: x + 12, y: cy - 15 },
          { x: x + 12, y: cy + 9 }, { x: x + 6, y: cy + 15 }, { x: x - 12, y: cy + 15 },
        ]);
        g.lineStyle(1, this.tint(SUB.slate), alpha * 0.7);
        for (let i = 0; i < 4; i++) strokePts(g, [{ x: x - 8, y: cy - 9 + i * 5 }, { x: x + 8 - i, y: cy - 9 + i * 5 }]);
        g.fillStyle(this.tint(SUB.blood), alpha);
        g.fillCircle(x + 7, cy + 9, 3);
        break;
      }
      case 'covered': {
        // Haze pooling round the feet and rising — you are somewhere in here.
        smokeBank(g, x, y + r * 0.3, r * (1 + k * 0.35), 0.6, t, this.tint(SUB.ash), alpha * 0.3, 7);
        break;
      }
      case 'stunned': {
        // Stars going round, which is the one universal shorthand for "clobbered".
        for (let i = 0; i < 3; i++) {
          const a = t * 6 + (i / 3) * TAU;
          const sx = x + Math.cos(a) * r * 0.8;
          const sy = y - r * 1.15 + Math.sin(a) * r * 0.24;
          g.fillStyle(this.tint(SUB.gold), alpha * 0.95);
          const pts: Pt[] = [];
          for (let j = 0; j < 10; j++) {
            const aa = (j / 10) * TAU + a;
            const rr = j % 2 === 0 ? 5 : 2.2;
            pts.push({ x: sx + Math.cos(aa) * rr, y: sy + Math.sin(aa) * rr });
          }
          fillPts(g, pts);
        }
        void this.angle;
        break;
      }
    }
  }

  destroy(): void { this.g.destroy(); }
}

// ── SubterfugeAvatar ──────────────────────────────────────────────────────

/** Concentric discs of one hand, outermost first — plain crimson balls to match the orb. */
const SUB_AVATAR: AvatarSpec = {
  hands: [
    { r: 11, color: SUB.crimson, alpha: 0.22 },
    { r: 7.4, color: SUB.wine, alpha: 1 },
    { r: 4.8, color: SUB.crimson, alpha: 1 },
    { r: 1.9, color: SUB.scarlet, alpha: 1, ox: -2.1, oy: -2.3 },
  ],
  eyeWhite: SUB.paper,
  eyePupil: SUB.ink,
  // Heavy swings: they smear a lot.
  squash: { div: 13, x: 0.55, y: 0.3 },
};

/**
 * The Subterfuge character rig: a plain crimson orb, two ball hands, tracking eyes, and one
 * accessory — a black fedora with a band in the house colour. The cigarette only appears while
 * Smoke Break is actually lit (setCigarette), so it is a status, not a costume.
 *
 * The fedora is the whole idea: one hat says "made man" faster than a suit, a tie and a wallet
 * ever did, and it leaves the body clear so the colour alone says which element this is.
 */
export class SubterfugeAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = subterfugeMaster;

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    if (layer === 'extras') { this.drawTommy(g, x, y, alpha); this.drawCig(g, x, y, alpha); }
  }
  private fx: SubterfugeFx;
  /** Crimson for the player, wine for the NPC, so two Subterfuge fighters never blur together. */
  private accent: number;
  /** Cigarette burn, 0–1, or -1 when nothing is lit. */
  private cig = -1;
  /** The Tommy gun: how far out of the coat it is, and what the kit last said about it. */
  private tommyOut = 0;
  private tommy: { firedAgoMs: number; silver: boolean; empty: boolean } | null = null;

  constructor(scene: Phaser.Scene, tint: SubColorFn, owner: 'player' | 'npc' = 'player', depth = 6) {
    super(scene, tint, depth, SUB_AVATAR);
    this.fx = new SubterfugeFx(scene, tint);
    this.accent = owner === 'player' ? SUB.blood : SUB.wine;
  }

  /**
   * How full the wallet is, 0–1. Kept for the kit's API; the rig no longer wears its cash —
   * the money shows up in the effects instead.
   */
  setWallet(v: number): void { void v; }
  /** Burn remaining on the lit cigarette, 0–1; -1 for none. */
  setCigarette(v: number): void { this.cig = v; }

  /** The gun is in his hands while this is set, and goes back under the coat when it is null. */
  setTommy(o: { firedAgoMs: number; silver: boolean; empty: boolean } | null, angle: number): void {
    if (o) this.tommy = o;
    this.tommyOut = Phaser.Math.Clamp(this.tommyOut + (o ? 0.14 : -0.12), 0, 1);
    if (this.tommyOut <= 0) this.tommy = null;
    if (o) this.setHold('tommy', angle);
    else if (this.hold === 'tommy') { if (this.tommyOut <= 0) this.setHold(null); else this.setHold('tommy', angle); }
  }

  /**
   * Mastery tell — the boss: the brim widens, the band turns gold with diamond studs and
   * throws a halo, the feather goes white, the eyes go gold and the hands' corona swells; the
   * suit gets a gold tie, diamond pin and gold chain (drawBody); and three gold coins circle
   * the waist (drawExtras).
   */
  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? SUB.gold : SUB.paper);
    this.forEachHandLayer(0, (glow) => {
      glow.setRadius(on ? 15 : 11);
      glow.setFillStyle(this.tint(on ? SUB.gold : SUB.crimson), on ? 0.26 : 0.22);
    });
  }

  /** Fast-moving hands shed cash. */
  protected emitTrail(x: number, y: number): void {
    this.fx.cash(x, y, 1, { speed: 24, size: 9, life: 620, depth: 5, gravity: 30, seal: this.accent });
  }

  /** Hands drawn in low and together — counting a roll of notes. */
  protected extraHoldPose(hold: ArmHold, side: number, idle: ArmPose): ArmPose | null {
    if (hold === 'tommy') {
      // One hand on the pistol grip, the other on the foregrip; both ride the kick.
      const p = side > 0 ? TOMMY_GRIP : TOMMY_FORE;
      const flip = Math.cos(this.holdAngle) < 0 ? -1 : 1;
      const back = this.tommy && this.tommy.firedAgoMs < 90 ? 4 : 0;
      return { ang: this.holdAngle + Math.atan2(p.y * flip, p.x), dist: Math.hypot(p.x, p.y) - back, scale: idle.scale * 0.92 };
    }
    if (hold !== 'brace') return null;
    const count = 0.5 + 0.5 * Math.sin(this.t * 6);
    return {
      ang: this.facing + side * 0.34,
      dist: 21 + count * 3,
      scale: idle.scale * (1 + count * 0.08),
    };
  }

  /** A soft red under-glow, a little hotter once mastered. */
  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const k = this.intensity;
    g.fillStyle(this.tint(this.accent), a * (this.mastered ? 0.2 : 0.12) * k);
    g.fillCircle(x, y, 25 * k);
  }

  /**
   * Body markings: a charcoal suit front — two lapels meeting in a V under the chin with a
   * house-colour necktie down the middle and a white pocket-square. Mastered, the boss wears a
   * gold tie with a diamond pin, a gold pocket-square and a heavy gold chain slung across the
   * chest.
   */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const tint = this.tint;
    const m = this.mastered;
    const top = y + 4;
    // lapels
    g.fillStyle(tint(SUB.charcoal), alpha * 0.95);
    fillPts(g, [{ x: x - 15, y: y + 13 }, { x: x - 6, y: top }, { x: x - 1, y: y + 19 }, { x: x - 9, y: y + 19 }]);
    fillPts(g, [{ x: x + 15, y: y + 13 }, { x: x + 6, y: top }, { x: x + 1, y: y + 19 }, { x: x + 9, y: y + 19 }]);
    g.lineStyle(0.8, tint(SUB.graphite), alpha * 0.9);
    strokePts(g, [{ x: x - 15, y: y + 13 }, { x: x - 6, y: top }, { x: x - 1, y: y + 19 }]);
    strokePts(g, [{ x: x + 15, y: y + 13 }, { x: x + 6, y: top }, { x: x + 1, y: y + 19 }]);
    // shirt + tie
    g.fillStyle(tint(SUB.paper), alpha * 0.9);
    fillPts(g, [{ x: x - 4.5, y: top + 1 }, { x: x + 4.5, y: top + 1 }, { x: x, y: y + 13 }]);
    g.fillStyle(tint(m ? SUB.gold : SUB.wine), alpha);
    fillPts(g, [{ x: x - 1.8, y: top + 1.5 }, { x: x + 1.8, y: top + 1.5 }, { x: x + 1.2, y: top + 3.5 }, { x: x - 1.2, y: top + 3.5 }]);
    fillPts(g, [{ x: x - 1.2, y: top + 3.5 }, { x: x + 1.2, y: top + 3.5 }, { x: x + 2.6, y: y + 15 }, { x: x, y: y + 18 }, { x: x - 2.6, y: y + 15 }]);
    // pocket square
    g.fillStyle(tint(m ? SUB.gold : SUB.white), alpha * 0.95);
    fillPts(g, [{ x: x + 8, y: y + 12 }, { x: x + 9.5, y: y + 9.5 }, { x: x + 11, y: y + 12 }]);
    if (m) {
      // diamond tie pin
      const tw = 0.6 + 0.4 * Math.sin(this.t * 5);
      g.fillStyle(tint(SUB.white), alpha * tw);
      fillPts(g, [{ x: x, y: y + 8 }, { x: x + 1.6, y: y + 9.6 }, { x: x, y: y + 11.2 }, { x: x - 1.6, y: y + 9.6 }]);
      // the chain
      g.lineStyle(2.2, tint(SUB.brass), alpha);
      g.beginPath(); g.arc(x, y - 8, 22, Math.PI * 0.3, Math.PI * 0.7, false); g.strokePath();
      g.fillStyle(tint(SUB.gold), alpha);
      for (let k = 0; k <= 8; k++) {
        const ca = Math.PI * (0.3 + 0.4 * (k / 8));
        g.fillCircle(x + Math.cos(ca) * 22, y - 8 + Math.sin(ca) * 22, 1.3);
      }
    }
  }

  /**
   * The fedora, rooted at the crown so it never covers the face, plus the cigarette while one
   * is actually lit.
   */
  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    const tint = this.tint;
    const m = this.mastered;

    // ── The hat ──
    const bob = Math.sin(this.t * 1.9) * 1.8;
    const rootY = y - 19 + bob;
    const brim = (m ? 19 : 16) * this.intensity;
    const crown = 13 * this.intensity;
    const tilt = Math.cos(this.facing) * 0.12;
    if (m) {
      // The band's halo — the hat glows like it is worth something.
      g.fillStyle(tint(SUB.gold), alpha * (0.16 + 0.06 * Math.sin(this.t * 2.4)));
      g.fillEllipse(x, rootY - 3, crown * 2.6, crown * 1.4);
    }
    // Brim, tilted toward the aim so the hat has a front.
    g.fillStyle(tint(SUB.charcoal), alpha);
    g.fillEllipse(x + Math.cos(this.facing) * 3, rootY + 2, brim * 2, brim * 0.46);
    // Crown, with a dent down the middle.
    g.fillStyle(tint(SUB.ink), alpha);
    fillPts(g, [
      { x: x - crown * 0.72, y: rootY + 2 }, { x: x - crown * 0.55, y: rootY - crown + tilt * 8 },
      { x: x, y: rootY - crown * 0.82 + tilt * 8 },
      { x: x + crown * 0.55, y: rootY - crown + tilt * 8 }, { x: x + crown * 0.72, y: rootY + 2 },
    ]);
    // Hatband: house colour, gilded once mastered.
    g.fillStyle(tint(m ? SUB.gold : this.accent), alpha);
    g.fillRect(x - crown * 0.7, rootY - 4, crown * 1.4, m ? 4 : 3.4);
    // a feather tucked in the band on the back side of the hat
    const fs = Math.cos(this.facing) >= 0 ? -1 : 1;
    const fx0 = x + fs * crown * 0.55, fy0 = rootY - 3;
    g.fillStyle(tint(m ? SUB.white : SUB.graphite), alpha * 0.95);
    fillPts(g, [
      { x: fx0, y: fy0 + 1 }, { x: fx0 + fs * 6, y: fy0 - 9 + Math.sin(this.t * 3) * 0.8 },
      { x: fx0 + fs * 2.5, y: fy0 - 1 },
    ]);
    // a highlight along the crown's lit side
    g.lineStyle(1, tint(SUB.graphite), alpha * 0.9);
    g.lineBetween(x - crown * 0.5, rootY - 6, x - crown * 0.45, rootY - crown * 0.85 + tilt * 8);
    if (m) {
      // diamond studs set in the gold band, catching the light in turn
      for (let k = -2; k <= 2; k++) {
        const on = Math.floor(this.t * 4) % 5 === k + 2;
        g.fillStyle(tint(SUB.white), alpha * (on ? 1 : 0.55));
        g.fillCircle(x + k * crown * 0.26, rootY - 2, on ? 1.4 : 0.9);
      }
    }

    this.drawTommy(g, x, y, alpha);

// Gold signet ring on each hand.
    for (let i = 0; i < 2; i++) {
      const hx = this.armX[i], hy = this.armY[i];
      if (hx === 0 && hy === 0) continue;
      const ha = Math.atan2(hy - y, hx - x);
      const rx = hx + Math.cos(ha + 0.9) * 5.5, ry = hy + Math.sin(ha + 0.9) * 5.5;
      g.fillStyle(tint(SUB.brass), alpha);
      g.fillCircle(rx, ry, m ? 2.4 : 1.8);
      g.fillStyle(tint(m ? SUB.white : SUB.gold), alpha);
      g.fillCircle(rx - 0.4, ry - 0.4, m ? 1.1 : 0.8);
    }

    if (m) {
      // ── Mastered only: the boss's coins ── three gold coins circling at the waist, flipping.
      for (let k = 0; k < 3; k++) {
        const oa = this.t * 1.6 + (k / 3) * Math.PI * 2;
        if (Math.sin(oa) < 0 && Math.abs(Math.cos(oa)) < 0.75) continue; // behind the body
        const ox = x + Math.cos(oa) * 28, oy = y + 6 + Math.sin(oa) * 8;
        const flip = Math.abs(Math.cos(this.t * 4 + k * 2));
        g.fillStyle(tint(SUB.gold), alpha * 0.25);
        g.fillCircle(ox, oy, 6);
        g.fillStyle(tint(SUB.brass), alpha);
        g.fillEllipse(ox, oy, 8 * flip + 1.5, 8);
        g.fillStyle(tint(SUB.gold), alpha);
        g.fillEllipse(ox, oy, 5.6 * flip + 1, 5.6);
      }
    }

    this.drawCig(g, x, y, alpha);
  }

  private drawCig(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const tint = this.tint;
    // ── The cigarette, only while Smoke Break has one lit ──
    if (this.cig >= 0) {
      const side = Math.cos(this.facing) < 0 ? -1 : 1;
      const cx = x + side * 9;
      const cy = y - 1;
      cigaretteShape(g, tint, cx, cy, side > 0 ? 0.18 : Math.PI - 0.18, 14, this.cig, this.t, alpha);
      for (let i = 0; i < 3; i++) {
        const p = (this.t * 0.55 + i / 3) % 1;
        smokeBank(g, cx + side * 8 + Math.sin(this.t * 2 + i) * 5 * p, cy - 4 - p * 22,
          2.4 + p * 5, i * 1.9, this.t, tint(SUB.ash), alpha * 0.4 * (1 - p), 4);
      }
    }
  }

  private drawTommy(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const tint = this.tint, m = this.mastered;
    // The Tommy gun, over the body and under the hat's shadow.
    if (this.tommy && this.tommyOut > 0) {
      drawTommyGun(g, tint, x, y, this.holdAngle, this.t, alpha, { out: this.tommyOut, mastered: m, ...this.tommy });
    }
  }
}
