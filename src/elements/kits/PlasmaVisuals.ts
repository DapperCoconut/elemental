import Phaser from 'phaser';
import { AvatarSpec, ArmHold, ArmPose, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { plasmaMaster } from './mastery/Looks2';

/**
 * Shared drawing kit for everything Plasma renders: the caged-lightning rig (containment-orb
 * hands, eyes, a forked corona), the chaos auras, and every one-shot effect its abilities throw
 * off.
 *
 * The generic halves — the tween-backed animation runner and the character rig itself — live in
 * ElementVisuals.ts and are shared with the other elements. What stays here is what makes plasma
 * plasma: the forked arc that re-rolls its own kinks every frame, and the boiling bead of
 * contained lightning that every orb in the element is made of.
 *
 * Every structural colour must come from the PLASMA palette below. Plasma has no skin yet,
 * but every call still routes through the owner's `plasmaColor` mapper, so the day
 * one lands it is a table edit in SkinsKit rather than a sweep through this file.
 */

/** `(base) => displayed` — SkinsKit.plasmaColor bound to one owner. */
export type PlasmaColorFn = ColorFn;

export type { ArmGesture, ArmHold } from './ElementVisuals';

export const PLASMA = {
  /** The dark it all arcs against. */
  void: 0x1a0033,
  deep: 0x33006b,
  /** The element's own violet, from containment shell to open air. */
  violet: 0x6600cc,
  purple: 0xaa22ff,
  orchid: 0xcc44ff,
  magenta: 0xdd66ff,
  pink: 0xff44ff,
  blush: 0xff88ff,
  mist: 0xffaaff,
  /** Mastery's storm wall, and anything overcharged. */
  hot: 0xff2f8f,
  rose: 0xff88cc,
  /** Anything that has turned on its own caster. */
  red: 0xff2244,
  blood: 0xff4466,
  white: 0xffffff,
} as const;

/** What an unstable body is made of: a handful of other elements' colours, never run through a skin. */
const UNSTABLE_COLORS = [0xff4400, 0x0088ff, 0x44cc44, 0xaaddff, 0x9a6a3a, 0x7fe8ff, 0xffe14a, 0x3a2a5a, 0xaabbcc, 0xff6fb5, 0x9be02a, 0xe0c060, 0x18d0b0];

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

/** Deterministic hash in [-1, 1] — lets a bolt re-roll every frame without Math.random. */
function wob(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

// ── The primitive ─────────────────────────────────────────────────────────

/**
 * Plasma's primitive: an arc — a jagged polyline between two points whose kinks are re-rolled
 * from `seed` every frame, so a live bolt never sits still. The ends are pinned; everything
 * between them dances.
 *
 * Every bolt, every chain, every crawling surface arc and every wall of the Chaos Storm is one
 * of these. Nothing in this element may be a smooth line — a straight beam reads as light, a
 * bolt that twitches reads as electricity.
 */
export function arcPath(
  x1: number, y1: number, x2: number, y2: number,
  chaos: number, seed: number, segments = 6,
): Pt[] {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const pts: Pt[] = [{ x: x1, y: y1 }];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    // Envelope: pinned at both ends, loosest in the middle.
    const swing = chaos * Math.sin(Math.PI * t);
    const off = wob(seed + i * 7.31) * swing;
    const along = wob(seed + i * 3.17) * swing * 0.25;
    pts.push({
      x: x1 + dx * t + nx * off + (dx / len) * along,
      y: y1 + dy * t + ny * off + (dy / len) * along,
    });
  }
  pts.push({ x: x2, y: y2 });
  return pts;
}

/** The primitive in three passes: a wide violet haze, the coloured body, and a hot white core. */
export function arcBolt(
  g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn,
  x1: number, y1: number, x2: number, y2: number,
  chaos: number, seed: number, width: number, color: number, alpha: number, segments = 6,
): void {
  const pts = arcPath(x1, y1, x2, y2, chaos, seed, segments);
  g.lineStyle(width * 3.2, tint(PLASMA.violet), alpha * 0.16);
  strokePts(g, pts);
  g.lineStyle(width, tint(color), alpha * 0.92);
  strokePts(g, pts);
  g.lineStyle(Math.max(0.8, width * 0.34), tint(PLASMA.white), alpha);
  strokePts(g, pts);
}

/**
 * A fork: a bolt with short branches spitting off its kinks. Used wherever a strike is meant to
 * feel violent rather than tidy — impacts, the storm wall, an orbital's sweep.
 */
export function arcFork(
  g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn,
  x1: number, y1: number, x2: number, y2: number,
  chaos: number, seed: number, width: number, color: number, alpha: number,
): void {
  const pts = arcPath(x1, y1, x2, y2, chaos, seed, 7);
  arcBolt(g, tint, x1, y1, x2, y2, chaos, seed, width, color, alpha, 7);
  for (let i = 1; i < pts.length - 1; i++) {
    if (wob(seed + i * 19.7) < 0.25) continue;
    const p = pts[i];
    const a = Math.atan2(y2 - y1, x2 - x1) + wob(seed + i * 5.5) * 1.5;
    const l = chaos * (0.9 + wob(seed + i * 2.3) * 0.5);
    g.lineStyle(width * 0.6, tint(color), alpha * 0.7);
    strokePts(g, arcPath(p.x, p.y, p.x + Math.cos(a) * l, p.y + Math.sin(a) * l, chaos * 0.4, seed + i, 3));
  }
}

/**
 * A bead of contained plasma: a violet corona with irregular lobes, a magenta body, a white core
 * and arcs crawling over its surface. Every orb, seeker and pylon is one of these,
 * so they all read as the same substance at different sizes.
 */
export function plasmaBead(
  g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn,
  cx: number, cy: number, radius: number, t: number,
  color: number, alpha: number, arcs = 4,
): void {
  // Corona: a lobed halo rather than a circle, so it boils.
  const lobes = 11;
  const pts: Pt[] = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * TAU;
    const r = radius * (1.5 + 0.42 * Math.sin(t * 6 + i * 2.1));
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  g.fillStyle(tint(color), alpha * 0.18);
  fillPts(g, pts);

  g.fillStyle(tint(color), alpha * 0.85);
  g.fillCircle(cx, cy, radius);
  g.fillStyle(tint(PLASMA.blush), alpha * 0.8);
  g.fillCircle(cx, cy, radius * 0.6);
  g.fillStyle(tint(PLASMA.white), alpha);
  g.fillCircle(cx, cy, radius * 0.28);

  for (let i = 0; i < arcs; i++) {
    const a = t * 3.1 + (i / arcs) * TAU;
    const r = radius * (1.1 + 0.6 * Math.abs(Math.sin(t * 4 + i * 1.7)));
    g.lineStyle(1.4, tint(i % 2 === 0 ? PLASMA.white : PLASMA.mist), alpha * 0.75);
    strokePts(g, arcPath(
      cx + Math.cos(a) * radius * 0.3, cy + Math.sin(a) * radius * 0.3,
      cx + Math.cos(a + 0.5) * r, cy + Math.sin(a + 0.5) * r,
      radius * 0.35, t * 40 + i * 11, 3,
    ));
  }
}

/** A jagged closed ring — the shape every plasma shockwave takes instead of a smooth circle. */
export function arcRing(
  g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn,
  cx: number, cy: number, radius: number, chaos: number, seed: number,
  width: number, color: number, alpha: number,
): void {
  const segs = Math.max(14, Math.round(radius / 6));
  const pts: Pt[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU;
    const r = radius * (1 + (wob(seed + i * 4.7) * chaos) / Math.max(radius, 1));
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  g.lineStyle(width * 3, tint(PLASMA.violet), alpha * 0.16);
  strokePts(g, pts, true);
  g.lineStyle(width, tint(color), alpha * 0.9);
  strokePts(g, pts, true);
  g.lineStyle(Math.max(0.8, width * 0.34), tint(PLASMA.white), alpha * 0.85);
  strokePts(g, pts, true);
}

// ── PlasmaFx ──────────────────────────────────────────────────────────────

export interface PlasmaBoomOpts {
  /** Bolts blown outward. Defaults to radius/9. */
  bolts?: number;
  /** Beads of plasma thrown clear. Defaults to bolts. */
  motes?: number;
  duration?: number;
  depth?: number;
  color?: number;
  /** Leave scorched, crackling ground behind. Default true. */
  mark?: boolean;
}

/**
 * One-shot plasma effects. Cheap to construct — build one per owner and hand it that owner's
 * colour mapper.
 */
export class PlasmaFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: PlasmaColorFn = (c) => c) {
    super(scene, tint);
  }

  // `color: number` is spelled out on every signature below: without it TypeScript infers the
  // literal type of the PLASMA default and refuses every other palette entry at the call site.

  /** Blown-out core — the first two frames of any real impact. */
  flash(x: number, y: number, radius: number, depth = 8, color: number = PLASMA.magenta): void {
    this.flashIn(x, y, radius, PLASMA.white, color, depth);
  }

  /**
   * A bolt between two points, re-rolling its kinks every frame it lives. This is the element's
   * workhorse: every chain, relay, strike and snap-back is one.
   */
  bolt(
    x1: number, y1: number, x2: number, y2: number,
    color: number = PLASMA.magenta, depth = 8, duration = 220, width = 3, chaos = 0,
  ): void {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const swing = chaos || Phaser.Math.Clamp(dist * 0.14, 8, 34);
    const base = Math.random() * 1000;
    this.anim(depth, duration, (g, t) => {
      const fade = 1 - easeIn(t);
      // A fresh seed each frame is exactly the point — the bolt must never hold still.
      arcFork(g, this.tint, x1, y1, x2, y2, swing, base + t * 97, width * (1 - t * 0.4), color, fade);
    });
  }

  /** A jagged shockwave expanding outward. */
  ring(
    x: number, y: number, from: number, to: number, color: number,
    duration = 340, depth = 7, width = 3,
  ): void {
    const seed = Math.random() * 1000;
    this.anim(depth, duration, (g, t) => {
      const r = from + (to - from) * easeOut(t);
      arcRing(g, this.tint, x, y, r, r * 0.09, seed + t * 40, width, color, (1 - t) * 0.9);
    });
  }

  /** Beads of plasma flung clear of something, fizzing out as they go. */
  motes(
    x: number, y: number, count: number,
    o: { speed?: number; spread?: number; angle?: number; size?: number; life?: number; depth?: number; color?: number } = {},
  ): void {
    const speed = o.speed ?? 220;
    const spread = o.spread ?? Math.PI;
    const baseAngle = o.angle ?? 0;
    const size = o.size ?? 5;
    const life = o.life ?? 480;
    const depth = o.depth ?? 9;
    const color = o.color ?? PLASMA.orchid;

    const parts = Array.from({ length: count }, (_, i) => {
      const a = baseAngle + (Math.random() - 0.5) * spread * 2;
      return {
        cos: Math.cos(a), sin: Math.sin(a),
        v: speed * (0.4 + Math.random() * 1),
        s: size * (0.5 + Math.random() * 0.9),
        seed: i * 3.7 + Math.random(),
        delay: Math.random() * 0.18,
      };
    });
    this.anim(depth, life, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const d = p.v * easeOut(lt) * (life / 1000);
        plasmaBead(g, this.tint, x + p.cos * d, y + p.sin * d, p.s * (1 - lt * 0.6),
          t * 4 + p.seed, color, 0.95 * (1 - lt * lt), 2);
      }
    });
  }

  /** Bolts spitting outward from a point in a rosette — a discharge with no travel. */
  discharge(
    x: number, y: number, radius: number, count: number, color: number,
    duration = 300, depth = 8,
  ): void {
    const base = Math.random() * 1000;
    const spokes = Array.from({ length: count }, (_, i) => ({
      a: (i / count) * TAU + Math.random() * 0.3,
      r: radius * (0.7 + Math.random() * 0.5),
      delay: Math.random() * 0.2,
    }));
    this.anim(depth, duration, (g, t) => {
      for (const s of spokes) {
        const lt = Phaser.Math.Clamp((t - s.delay) / (1 - s.delay), 0, 1);
        if (lt <= 0) continue;
        const r = s.r * easeOut(lt);
        arcFork(g, this.tint, x, y, x + Math.cos(s.a) * r, y + Math.sin(s.a) * r,
          r * 0.18, base + t * 83 + s.a * 10, 2.6, color, 0.9 * (1 - lt * lt));
      }
    });
  }

  /**
   * A full detonation: white core, a rosette of forked bolts, staggered jagged shockwaves, beads
   * thrown clear and scorched, crackling ground left behind.
   */
  boom(x: number, y: number, radius: number, o: PlasmaBoomOpts = {}): void {
    const color = o.color ?? PLASMA.orchid;
    const bolts = o.bolts ?? Math.max(6, Math.round(radius / 9));
    const bits = o.motes ?? bolts;
    const dur = o.duration ?? Math.round(320 + radius * 1.1);
    const depth = o.depth ?? 8;

    if (o.mark !== false) this.scorch(x, y, radius * 0.7, depth - 6);
    this.flash(x, y, radius * 0.42, depth + 2, color);
    this.discharge(x, y, radius, bolts, color, Math.round(dur * 0.85), depth);
    this.ring(x, y, radius * 0.25, radius, color, Math.round(dur * 0.9), depth, 4);
    this.scene.time.delayedCall(90, () => this.ring(x, y, radius * 0.5, radius * 1.28, PLASMA.white, dur, depth, 2));
    this.motes(x, y, bits, {
      speed: radius * 2.1, size: 4 + radius / 16, life: Math.round(dur * 1.2), depth: depth + 1, color,
    });
  }

  /** Ground left scorched and crackling after something went off on it. */
  scorch(x: number, y: number, radius: number, depth = 2, color: number = PLASMA.deep): void {
    const seed = Math.random() * 1000;
    this.anim(depth, 1500, (g, t) => {
      const a = t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / 0.92;
      g.fillStyle(this.tint(color), 0.34 * a);
      g.fillEllipse(x, y, radius * 2, radius * 1.1);
      // Static crawling over the burn.
      for (let i = 0; i < 5; i++) {
        const ang = seed + i * 1.7 + t * 3;
        const d = radius * (0.3 + ((i * 0.37) % 1) * 0.6);
        const px = x + Math.cos(ang) * d, py = y + Math.sin(ang) * d * 0.7;
        g.lineStyle(1.2, this.tint(PLASMA.orchid), 0.6 * a);
        strokePts(g, arcPath(px, py, px + Math.cos(ang) * 9, py + Math.sin(ang) * 6, 4, seed + i + t * 60, 3));
      }
    });
  }

  /** The wind-up before something big: bolts converging inward onto a closing ring. */
  charge(
    x: number, y: number, radius: number, duration: number, color: number, depth = 7,
  ): void {
    const seed = Math.random() * 1000;
    this.anim(depth, duration, (g, t) => {
      const r = radius * (1 - easeOut(t) * 0.78);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + t * 5;
        arcBolt(g, this.tint, x + Math.cos(a) * radius, y + Math.sin(a) * radius,
          x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3,
          radius * 0.12, seed + i * 13 + t * 70, 2.2, color, 0.75 * t, 4);
      }
      arcRing(g, this.tint, x, y, r, r * 0.12, seed + t * 50, 2.4, PLASMA.white, 0.4 + 0.5 * t);
    });
  }

  // ── Per-frame painters ──────────────────────────────────────────────────
  // Drawn into a Graphics the caller already owns, because these ride on live gameplay state:
  // an orb's remaining fuse, a zone's dwell timer, how far an orbital has closed in.

  /** A seeker orb and its comet tail of spent plasma. */
  static drawSeeker(
    g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn,
    x: number, y: number, trail: Pt[], hostile: boolean, t: number, strong = false,
  ): void {
    const color = hostile ? PLASMA.blood : PLASMA.magenta;
    if (strong) arcRing(g, tint, x, y, 15, 2.5, t * 34, 1.6, PLASMA.white, 0.8);
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1], b = trail[i];
      const fade = i / trail.length;
      g.lineStyle(1 + fade * 3.4, tint(color), 0.1 + fade * 0.42);
      strokePts(g, arcPath(a.x, a.y, b.x, b.y, 3 * fade, t * 30 + i * 7, 3));
    }
    plasmaBead(g, tint, x, y, strong ? 9 : 6, t, color, 1, 3);
  }

  /** A chaos blade: a small dagger of plasma. Point, fuller, guard, wrapped grip, pommel. */
  static drawDagger(
    g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn,
    x: number, y: number, angle: number, t: number, pivot: number,
  ): void {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const at = (lx: number, ly: number): Pt => ({ x: x + lx * cos - ly * sin, y: y + lx * sin + ly * cos });
    // Flying: a streak behind it. Pivoting: a ring that closes as it gets ready to go.
    if (pivot <= 0) {
      for (let i = 0; i < 2; i++) {
        const o = at(-12, i ? 3 : -3), e = at(-44 - i * 8, i ? 5 : -5);
        arcBolt(g, tint, o.x, o.y, e.x, e.y, 5, t * 60 + i * 9, 1.6, PLASMA.pink, 0.5, 4);
      }
    } else {
      arcRing(g, tint, x, y, 15 + 13 * pivot, 2, t * 30, 1.4, PLASMA.blush, 0.75 - 0.4 * pivot);
    }
    g.fillStyle(tint(PLASMA.pink), 0.22);
    fillPts(g, [at(-10, -9), at(8, -8), at(26, 0), at(8, 8), at(-10, 9)]);
    // Grip and pommel.
    g.fillStyle(tint(PLASMA.void), 1);
    fillPts(g, [at(-14, -2.2), at(-4, -2.2), at(-4, 2.2), at(-14, 2.2)]);
    g.lineStyle(1, tint(PLASMA.orchid), 0.9);
    for (const lx of [-12, -9.5, -7]) { const q = at(lx, -2.2), w = at(lx + 1.4, 2.2); g.lineBetween(q.x, q.y, w.x, w.y); }
    const pom = at(-15.5, 0);
    g.fillStyle(tint(PLASMA.magenta), 1); g.fillCircle(pom.x, pom.y, 2.8);
    g.fillStyle(tint(PLASMA.white), 1); g.fillCircle(pom.x, pom.y, 1.1);
    // Blade: a dark edge, two lit halves and a white fuller.
    g.fillStyle(tint(PLASMA.deep), 1);
    fillPts(g, [at(-3, -5), at(12, -4), at(22, 0), at(12, 4), at(-3, 5)]);
    g.fillStyle(tint(PLASMA.pink), 1);
    fillPts(g, [at(-2, -3.8), at(12, -3), at(20, 0), at(-2, 0)]);
    g.fillStyle(tint(PLASMA.orchid), 1);
    fillPts(g, [at(-2, 3.8), at(12, 3), at(20, 0), at(-2, 0)]);
    g.lineStyle(1.3, tint(PLASMA.white), 1);
    const f0 = at(0, 0), f1 = at(16, 0);
    g.lineBetween(f0.x, f0.y, f1.x, f1.y);
    // Guard, curling toward the point.
    g.fillStyle(tint(PLASMA.void), 1);
    fillPts(g, [at(-5, -8), at(-1, -9), at(-2, 0), at(-1, 9), at(-5, 8)]);
    g.lineStyle(1.2, tint(PLASMA.blush), 1);
    strokePts(g, [at(-1.5, -8.4), at(-2.6, 0), at(-1.5, 8.4)]);
  }

  /**
   * A Plasma Current: a braided rope of lightning inside a glowing sheath, strung between two
   * ringed pylons, with pulses of charge running along it. `over`: it crosses another one.
   */
  static drawCurrent(
    g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn,
    ax: number, ay: number, bx: number, by: number, halted: boolean, over: boolean, a: number, t: number,
  ): void {
    const color = over ? PLASMA.hot : PLASMA.orchid;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / len, uy = (by - ay) / len;
    const segs = Math.max(8, Math.round(len / 26));
    // Sheath.
    for (const [w, k] of [[34, 0.07], [22, 0.1], [11, 0.16]] as const) {
      g.lineStyle(w * (over ? 1.35 : 1), tint(over ? PLASMA.hot : PLASMA.violet), k * a * (0.85 + 0.15 * Math.sin(t * 13)));
      g.lineBetween(ax, ay, bx, by);
    }
    // The braid: two strands wound round each other.
    for (const side of [-1, 1]) {
      const pts: Pt[] = [];
      for (let i = 0; i <= segs * 2; i++) {
        const u = i / (segs * 2);
        const off = side * Math.sin(u * len / 21 - t * 15) * (over ? 10 : 7) * Math.min(1, Math.sin(Math.PI * u) * 4)
          + wob(i * 7.3 + Math.floor(t * 40) * 3.1) * 2.2;
        pts.push({ x: ax + ux * len * u - uy * off, y: ay + uy * len * u + ux * off });
      }
      g.lineStyle(over ? 4 : 3, tint(side < 0 ? color : PLASMA.magenta), a * 0.9);
      strokePts(g, pts);
      g.lineStyle(1.1, tint(PLASMA.white), a * 0.9);
      strokePts(g, pts);
    }
    arcBolt(g, tint, ax, ay, bx, by, over ? 26 : 16, Math.floor(t * 30) * 5.7, 1.6, PLASMA.blush, a * 0.75, segs);
    // Pulses.
    const n = Math.max(2, Math.round(len / 90));
    for (let i = 0; i < n; i++) {
      const u = (t * 1.5 + i / n) % 1;
      g.fillStyle(tint(color), a * 0.4); g.fillCircle(ax + ux * len * u, ay + uy * len * u, 9);
      g.fillStyle(tint(PLASMA.white), a); g.fillCircle(ax + ux * len * u, ay + uy * len * u, 3.4);
    }
    for (const [px, py, s] of [[ax, ay, 1], [bx, by, -1]] as const) {
      plasmaBead(g, tint, px, py, 9, t + s, color, a, 4);
      for (let k = 0; k < 2; k++) {
        const q = t * (halted ? 1.4 : 4) * s + k * Math.PI;
        g.lineStyle(2.4, tint(PLASMA.void), a); g.beginPath(); g.arc(px, py, 17, q, q + 2.1); g.strokePath();
        g.lineStyle(1.1, tint(PLASMA.blush), a); g.beginPath(); g.arc(px, py, 17, q, q + 2.1); g.strokePath();
      }
    }
  }

  /** The Plasma Phaser: a triangle of caged lightning. `open` parts its three sides. */
  static drawPhaser(
    g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn, x: number, y: number, face: number, r: number, t: number,
    o: { red: boolean; white: boolean; boost: number; charge: number; locked: boolean; open: number; speed: number },
  ): void {
    const main = o.white ? PLASMA.white : o.red ? PLASMA.red : PLASMA.purple;
    const lit = o.white ? PLASMA.mist : o.red ? PLASMA.blood : PLASMA.magenta;
    const jit = o.charge > 0 ? o.charge * 3 : 0;
    const cx = x + wob(t * 61) * jit, cy = y + wob(t * 47 + 5) * jit;
    const pt = (i: number, k: number, push = 0): Pt => {
      const a = face + (i * TAU) / 3, m = face + (i * TAU) / 3 + Math.PI / 3;
      const nose = i === 0 ? 1.28 : 1;
      return { x: cx + Math.cos(a) * r * k * nose + Math.cos(m) * push, y: cy + Math.sin(a) * r * k * nose + Math.sin(m) * push };
    };
    // Speed streaks off the tail.
    if (o.speed > 160) {
      const l = Math.min(90, o.speed * 0.09);
      for (const i of [1, 2]) {
        const q = pt(i, 0.8);
        arcBolt(g, tint, q.x, q.y, q.x - Math.cos(face) * l, q.y - Math.sin(face) * l, 7, t * 60 + i * 5, 2.4, lit, 0.6, 4);
      }
    }
    // Halo.
    for (const [k, a] of [[2.1, 0.08], [1.6, 0.13]] as const) {
      g.fillStyle(tint(main), a * (1 + o.boost * 0.5));
      fillPts(g, [pt(0, k), pt(1, k), pt(2, k)]);
    }
    g.fillStyle(tint(PLASMA.void), 0.92);
    fillPts(g, [pt(0, 1), pt(1, 1), pt(2, 1)]);
    g.fillStyle(tint(main), 0.5 + 0.12 * Math.sin(t * 9));
    fillPts(g, [pt(0, 0.8), pt(1, 0.8), pt(2, 0.8)]);
    // Lightning caged inside it, corner to corner through the heart.
    for (let i = 0; i < 3; i++) {
      const q = pt(i, 0.85);
      arcBolt(g, tint, cx, cy, q.x, q.y, 5, Math.floor(t * 34) * 3.1 + i * 17, 1.8, lit, 0.95, 4);
    }
    // The three sides, each its own bar.
    for (let i = 0; i < 3; i++) {
      const push = o.open * 13;
      const p0 = pt(i, 1), p1 = pt((i + 1) % 3, 1);
      const m = face + (i * TAU) / 3 + Math.PI / 3;
      const ox = Math.cos(m) * push, oy = Math.sin(m) * push;
      g.lineStyle(7, tint(main), 0.28); g.lineBetween(p0.x + ox, p0.y + oy, p1.x + ox, p1.y + oy);
      g.lineStyle(3.6, tint(lit), 1); g.lineBetween(p0.x + ox, p0.y + oy, p1.x + ox, p1.y + oy);
      g.lineStyle(1.3, tint(PLASMA.white), 1); g.lineBetween(p0.x + ox, p0.y + oy, p1.x + ox, p1.y + oy);
      g.fillStyle(tint(PLASMA.white), 1); g.fillCircle(p0.x, p0.y, 2.6);
    }
    const heart = 4.2 + Math.sin(t * 8) * 0.8 + o.open * 4;
    g.fillStyle(tint(lit), 0.7); g.fillCircle(cx, cy, heart * 1.7);
    g.fillStyle(tint(PLASMA.white), 1); g.fillCircle(cx, cy, heart);
    // Fed by a current: arcs circling it, a second set when the current was an overlapped one.
    for (let b = 0; b < o.boost; b++) {
      for (let i = 0; i < 3; i++) {
        const a = t * (b ? -5 : 4) + (i * TAU) / 3, R = r * (1.55 + b * 0.4);
        arcBolt(g, tint, cx + Math.cos(a) * R, cy + Math.sin(a) * R, cx + Math.cos(a + 1.3) * R, cy + Math.sin(a + 1.3) * R,
          6, t * 50 + i * 7 + b * 31, 2, b ? PLASMA.hot : PLASMA.blush, 0.9, 4);
      }
    }
    if (o.charge > 0) {
      arcRing(g, tint, cx, cy, r * (2.9 - 1.6 * o.charge), 3, t * 40, 1.6 + o.charge * 2, o.locked ? PLASMA.white : PLASMA.hot, 0.35 + 0.6 * o.charge);
    }
    if (o.white) arcRing(g, tint, cx, cy, r * 1.9, 5, t * 55, 2.4, PLASMA.white, 0.8);
  }

  /** Where a charging phaser will go: a dashed warning line that turns solid once it has picked its line. */
  static drawDashLine(g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn, x: number, y: number, ang: number, len: number, k: number, locked: boolean, t: number): void {
    const c = Math.cos(ang), s = Math.sin(ang);
    g.lineStyle(locked ? 4 : 2, tint(locked ? PLASMA.white : PLASMA.hot), locked ? 0.85 : 0.2 + 0.4 * k);
    if (locked) { g.lineBetween(x, y, x + c * len, y + s * len); return; }
    for (let d = (t * 90) % 26; d < len; d += 26) g.lineBetween(x + c * d, y + s * d, x + c * Math.min(len, d + 14), y + s * Math.min(len, d + 14));
  }

  /** The saw a blade leaves round a phaser: a spinning toothed disc of plasma. */
  static drawSaw(g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn, x: number, y: number, r: number, a: number, t: number): void {
    const teeth = Math.round(r / 4);
    const spin = t * 13;
    const rim = (k: number): Pt[] => {
      const pts: Pt[] = [];
      for (let i = 0; i < teeth; i++) {
        const q = spin + (i / teeth) * TAU, step = TAU / teeth;
        pts.push({ x: x + Math.cos(q) * r * 0.8 * k, y: y + Math.sin(q) * r * 0.8 * k });
        pts.push({ x: x + Math.cos(q + step * 0.75) * r * 1.08 * k, y: y + Math.sin(q + step * 0.75) * r * 1.08 * k });
      }
      return pts;
    };
    g.fillStyle(tint(PLASMA.pink), 0.13 * a); fillPts(g, rim(1.1));
    g.fillStyle(tint(PLASMA.violet), 0.3 * a); fillPts(g, rim(1));
    g.lineStyle(5, tint(PLASMA.pink), 0.3 * a); strokePts(g, rim(1), true);
    g.lineStyle(2.4, tint(PLASMA.blush), a); strokePts(g, rim(1), true);
    g.lineStyle(1, tint(PLASMA.white), a); strokePts(g, rim(0.97), true);
    for (let i = 0; i < 5; i++) {
      const q = spin * 0.8 + (i / 5) * TAU;
      g.lineStyle(2, tint(PLASMA.magenta), 0.55 * a);
      g.beginPath(); g.arc(x, y, r * 0.62, q, q + 0.7); g.strokePath();
    }
    g.lineStyle(1.6, tint(PLASMA.orchid), 0.8 * a); g.strokeCircle(x, y, r * 0.48);
    // Sparks thrown off the teeth.
    for (let i = 0; i < 4; i++) {
      const q = spin + i * 1.7, k = (t * 3 + i * 0.25) % 1;
      g.fillStyle(tint(PLASMA.white), a * (1 - k));
      g.fillCircle(x + Math.cos(q) * r * (1.05 + k * 0.5), y + Math.sin(q) * r * (1.05 + k * 0.5), 2.2 * (1 - k) + 0.6);
    }
  }

  /** A plasmorb: a bead with a ring slung round it. Sped up, it drags a comet's tail round its orbit. */
  static drawPlasmorb(
    g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn, x: number, y: number, t: number,
    orbit: { cx: number; cy: number; r: number; ang: number; dir: number; fast: number } | null,
  ): void {
    if (orbit) {
      const n = orbit.fast > 0 ? 18 : 7;
      for (let i = n; i > 0; i--) {
        const a = orbit.ang - orbit.dir * i * 0.13, k = 1 - i / (n + 1);
        g.fillStyle(tint(orbit.fast > 0 ? (i % 3 ? PLASMA.hot : PLASMA.white) : PLASMA.orchid), k * (orbit.fast > 0 ? 0.65 : 0.3));
        g.fillCircle(orbit.cx + Math.cos(a) * orbit.r, orbit.cy + Math.sin(a) * orbit.r, (orbit.fast > 0 ? 9 : 6) * k + 1);
      }
      g.lineStyle(1.1, tint(PLASMA.orchid), 0.25); g.strokeCircle(orbit.cx, orbit.cy, orbit.r);
    }
    plasmaBead(g, tint, x, y, 9, t, orbit && orbit.fast > 0 ? PLASMA.hot : PLASMA.orchid, 1, 4);
    g.lineStyle(1.8, tint(PLASMA.white), 0.9);
    const pts: Pt[] = [];
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * TAU, px = Math.cos(a) * 15, py = Math.sin(a) * 5, q = t * 2.2;
      pts.push({ x: x + px * Math.cos(q) - py * Math.sin(q), y: y + px * Math.sin(q) + py * Math.cos(q) });
    }
    strokePts(g, pts);
  }

  /**
   * Innate Instability: a thing that is nearly an element. The colours of three that have nothing to
   * do with each other, a crown borrowed from some other one, and a face that will not stay put.
   */
  static drawUnstable(g: Phaser.GameObjects.Graphics, x: number, y: number, seed: number, left: number, t: number): void {
    const pick = (i: number): number => UNSTABLE_COLORS[Math.floor(Math.abs(wob(seed * 3.3 + i * 17.7)) * 997) % UNSTABLE_COLORS.length];
    const beat = Math.floor(t * 11);
    const A = pick(1), B = pick(2), C = pick(3);
    const jx = wob(beat + seed) * 3, jy = wob(beat * 1.7 + seed) * 3;
    const cx = x + jx, cy = y + jy;
    const fade = left < 0.35 && beat % 2 ? 0.7 : 1;
    const blob = (r: number, rough: number, s: number): Pt[] => {
      const pts: Pt[] = [];
      for (let i = 0; i < 15; i++) {
        const a = (i / 15) * TAU, k = r + wob(beat * 1.3 + i * 5.1 + s) * rough + Math.sin(t * 9 + i * 2) * 2;
        pts.push({ x: cx + Math.cos(a) * k, y: cy + Math.sin(a) * k });
      }
      return pts;
    };
    g.fillStyle(C, 0.2 * fade); fillPts(g, blob(40, 9, 9));
    // The crown: flames, crystals, leaves, bolts or bubbles, whichever it half remembers.
    const kind = Math.floor(Math.abs(wob(seed * 9.1)) * 5) % 5;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.42 + wob(beat + i * 3) * 0.12, h = 17 + Math.abs(wob(seed + i * 2.7)) * 15;
      const bx = cx + Math.cos(a) * 21, by = cy + Math.sin(a) * 21, tx = cx + Math.cos(a) * (21 + h), ty = cy + Math.sin(a) * (21 + h);
      const nx = -Math.sin(a), ny = Math.cos(a), c = i % 2 ? B : C;
      g.fillStyle(c, fade);
      if (kind === 4) { g.fillCircle(tx, ty, 4 + (i % 3) * 2); g.fillStyle(PLASMA.white, 0.6); g.fillCircle(tx - 2, ty - 2, 1.5); }
      else if (kind === 3) { g.lineStyle(3, c, fade); strokePts(g, arcPath(bx, by, tx, ty, 9, beat + i, 4)); }
      else {
        const w = kind === 1 ? 4 : 7, mx = bx + (tx - bx) * (kind === 2 ? 0.5 : 0.25), my = by + (ty - by) * (kind === 2 ? 0.5 : 0.25);
        fillPts(g, [{ x: bx, y: by }, { x: mx + nx * w, y: my + ny * w }, { x: tx, y: ty }, { x: mx - nx * w, y: my - ny * w }]);
      }
    }
    g.fillStyle(PLASMA.void, 1); fillPts(g, blob(28, 4, 0));
    g.fillStyle(A, 1); fillPts(g, blob(25, 5, 2));
    // Patches of the other two, slipping over the body, and slices of it out of place.
    for (let i = 0; i < 4; i++) {
      const a = seed + i * 1.7 + t * (i % 2 ? 2.3 : -1.8);
      g.fillStyle(i % 2 ? B : C, 0.85 * fade);
      g.fillCircle(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, 7 + Math.sin(t * 7 + i) * 2.5);
    }
    for (let i = 0; i < 3; i++) {
      const sy = cy - 16 + Math.abs(wob(beat + i * 4.4)) * 32, off = wob(beat * 2.1 + i) * 15;
      g.fillStyle(i % 2 ? A : B, 0.9 * fade); g.fillRect(cx - 21 + off, sy, 42, 3.4);
    }
    // Eyes that do not match.
    for (const [side, r, c] of [[-1, 6.4, PLASMA.white], [1, 4.2, C]] as const) {
      const ex = cx + side * 8 + wob(beat + side * 3) * 2.4, ey = cy - 3 + wob(beat * 1.9 + side) * 3;
      g.fillStyle(c, 1); g.fillCircle(ex, ey, r);
      g.fillStyle(PLASMA.void, 1); g.fillCircle(ex + wob(beat * 0.7 + side) * 2, ey + wob(beat * 0.9) * 2, r * 0.45);
    }
    // The time left.
    g.lineStyle(2.4, PLASMA.white, 0.8);
    g.beginPath(); g.arc(x, y, 38, -Math.PI / 2, -Math.PI / 2 + TAU * Phaser.Math.Clamp(left, 0, 1)); g.strokePath();
  }

  /**
   * The Pure CHAOS! shell: a cage of forked bolts wrapped around the caster, strobing in its
   * last few seconds as a "duck, it's about to end" tell.
   */
  static drawEnvelope(
    g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn,
    x: number, y: number, remaining: number, t: number,
  ): void {
    const flicker = remaining < 4 ? 0.55 + 0.45 * Math.sin(t * 22) : 1;
    g.fillStyle(tint(PLASMA.purple), 0.13 * flicker);
    g.fillCircle(x, y, 30);
    arcRing(g, tint, x, y, 30, 4, t * 30, 2, PLASMA.magenta, 0.5 * flicker);
    for (let i = 0; i < 7; i++) {
      const a = t * 2.6 + (i / 7) * TAU;
      const r = 26 + Math.sin(t * 5 + i * 2.3) * 8;
      arcFork(g, tint, x + Math.cos(a) * 10, y + Math.sin(a) * 10,
        x + Math.cos(a) * r, y + Math.sin(a) * r, 7, t * 60 + i * 31, 2.4,
        i % 2 === 0 ? PLASMA.white : PLASMA.blush, 0.9 * flicker);
    }
  }

  /**
   * The Chaos Storm: the condemned ground outside the ring, and a live crackling edge that gets
   * angrier the tighter the walls close.
   */
  static drawStorm(
    g: Phaser.GameObjects.Graphics, tint: PlasmaColorFn,
    W: number, H: number,
    b: { left: number; right: number; top: number; bottom: number; ratio: number },
    t: number,
  ): void {
    g.fillStyle(tint(PLASMA.deep), 0.16 + 0.16 * b.ratio);
    g.fillRect(0, 0, W, b.top);
    g.fillRect(0, b.bottom, W, H - b.bottom);
    g.fillRect(0, b.top, b.left, b.bottom - b.top);
    g.fillRect(b.right, b.top, W - b.right, b.bottom - b.top);

    // Static crawling over the dead ground — sparse, so it reads as menace not noise.
    for (let i = 0; i < 12; i++) {
      const along = Math.sin(t * 1.1 + i * 97.3) * 0.5 + 0.5;
      const side = i % 4;
      let sx: number, sy: number;
      if (side === 0) { sx = b.left + (b.right - b.left) * along; sy = b.top * (0.2 + 0.6 * ((i * 13) % 7) / 7); }
      else if (side === 1) { sx = b.left + (b.right - b.left) * along; sy = b.bottom + (H - b.bottom) * (0.2 + 0.6 * ((i * 17) % 7) / 7); }
      else if (side === 2) { sx = b.left * (0.2 + 0.6 * ((i * 11) % 7) / 7); sy = b.top + (b.bottom - b.top) * along; }
      else { sx = b.right + (W - b.right) * (0.2 + 0.6 * ((i * 19) % 7) / 7); sy = b.top + (b.bottom - b.top) * along; }
      g.lineStyle(1.3, tint(PLASMA.rose), 0.3);
      strokePts(g, arcPath(sx, sy, sx + 14, sy + 8, 7, t * 30 + i * 11, 3));
    }

    const heat = 0.5 + 0.5 * b.ratio;
    const edges: Array<[number, number, number, number]> = [
      [b.left, b.top, b.right, b.top],
      [b.right, b.top, b.right, b.bottom],
      [b.right, b.bottom, b.left, b.bottom],
      [b.left, b.bottom, b.left, b.top],
    ];
    for (let e = 0; e < edges.length; e++) {
      const [x1, y1, x2, y2] = edges[e];
      const segs = Math.max(8, Math.round(Math.hypot(x2 - x1, y2 - y1) / 34));
      arcBolt(g, tint, x1, y1, x2, y2, 4 + 7 * heat, t * 55 + e * 41, 3, PLASMA.hot, 0.55 + 0.3 * heat, segs);
    }

    const pulse = 4 + Math.sin(t * 7) * 1.6;
    for (const [cx, cy] of [[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]]) {
      plasmaBead(g, tint, cx, cy, pulse, t, PLASMA.hot, 0.9, 3);
    }
  }
}

// ── PlasmaAura ────────────────────────────────────────────────────────────

export type PlasmaAuraStyle =
  | 'chaos'   // the Chaos debuff: something is going to burst out of you soon
  | 'pure'    // Pure CHAOS!: the caster wrapped in raw lightning
  | 'wind';   // a held Plasma Current, and Final Chaos gathering

/**
 * A persistent plasma effect riding on a fighter. One Graphics, driven by whoever owns it.
 *
 * The styles differ in *shape*: chaos boils outward, the Pure CHAOS shell cages, a wind-up
 * converges. Several can be up at once, so they must stay separable at a glance.
 */
export class PlasmaAura {
  private g: Phaser.GameObjects.Graphics;
  private t = 0;
  private intensity = 1;
  private angle = 0;

  constructor(
    scene: Phaser.Scene,
    private tint: PlasmaColorFn,
    private style: PlasmaAuraStyle,
    private radius: number,
    depth = 4,
  ) {
    this.g = scene.add.graphics().setDepth(depth);
  }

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

    switch (this.style) {
      case 'chaos': {
        // Plasma boiling out of the victim, thickening as the next orb release nears.
        g.fillStyle(this.tint(PLASMA.pink), 0.16 * alpha);
        g.fillCircle(x, y, r);
        for (let i = 0; i < 6; i++) {
          const a = this.t * 1.4 + (i / 6) * TAU;
          const p = (this.t * 0.9 + i / 6) % 1;
          const d = r * (0.4 + p * 0.9);
          plasmaBead(g, this.tint, x + Math.cos(a) * d, y + Math.sin(a) * d,
            3.4 * (1 - p * 0.5), this.t + i, PLASMA.blush, 0.85 * alpha * (1 - p), 2);
        }
        arcRing(g, this.tint, x, y, r, 3, this.t * 30, 1.8, PLASMA.pink, (0.4 + 0.25 * k) * alpha);
        break;
      }
      case 'pure': {
        PlasmaFx.drawEnvelope(g, this.tint, x, y, this.intensity, this.t);
        break;
      }
      case 'wind': {
        // Bolts hauled in toward the hands, tighter and brighter as the hold builds.
        const close = 1 - k * 0.6;
        for (let i = 0; i < 6; i++) {
          const a = this.angle + Math.sin(this.t * 3 + i) * 0.6 + (i / 6) * TAU;
          arcBolt(g, this.tint, x + Math.cos(a) * r * 1.6 * close, y + Math.sin(a) * r * 1.6 * close,
            x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3,
            r * 0.2, this.t * 60 + i * 19, 2.2, PLASMA.orchid, (0.4 + 0.5 * k) * alpha, 4);
        }
        arcRing(g, this.tint, x, y, r * close, 3, this.t * 40, 2, PLASMA.white, (0.3 + 0.4 * k) * alpha);
        break;
      }
    }
  }

  destroy(): void { this.g.destroy(); }
}

// ── PlasmaAvatar ──────────────────────────────────────────────────────────

/** Concentric discs of one containment-orb hand, outermost first. */
const PLASMA_AVATAR: AvatarSpec = {
  hands: [
    { r: 12, color: PLASMA.purple, alpha: 0.22 },
    { r: 7.4, color: PLASMA.void, alpha: 0.95 },
    { r: 4.6, color: PLASMA.magenta, alpha: 1 },
    { r: 1.8, color: PLASMA.white, alpha: 1, ox: -1.9, oy: -2 },
  ],
  eyeWhite: PLASMA.blush,
  eyePupil: PLASMA.void,
  // Weightless: the hands whip around and streak hard.
  squash: { div: 11, x: 0.6, y: 0.32 },
};

/**
 * The plasma character rig: two hands that are really containment orbs, a pair of eyes, and a
 * forked corona standing off the crown. An arc jumps between the two hands whenever they get
 * close, and a second one grounds itself off the crown — the fighter is visibly *live*, which is
 * the read no amount of purple tint would buy.
 */
export class PlasmaAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = plasmaMaster;
  private fx: PlasmaFx;
  /** Warm for the player, cold for the NPC, so two plasma fighters never blur together. */
  private accent: number;

  constructor(scene: Phaser.Scene, tint: PlasmaColorFn, owner: 'player' | 'npc' = 'player', depth = 6) {
    super(scene, tint, depth, PLASMA_AVATAR);
    this.fx = new PlasmaFx(scene, tint);
    this.accent = owner === 'player' ? PLASMA.magenta : PLASMA.orchid;
  }

  /**
   * Mastery tell — Chaos Storm, made visible: white-hot eyes, a wider containment corona on each
   * hand with a hot rim, and a second forked crown that turns the other way (drawn in
   * drawExtras). Shape changes, not brighter tints.
   */
  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? PLASMA.white : PLASMA.blush);
    this.forEachHandLayer(0, (glow) => glow.setRadius(on ? 15.5 : 12));
    this.forEachHandLayer(1, (shell) => {
      if (on) shell.setStrokeStyle(2, this.tint(PLASMA.hot), 0.95);
      else shell.setStrokeStyle();
    });
  }

  /** Fast-moving hands shed loose plasma. */
  protected emitTrail(x: number, y: number): void {
    this.fx.motes(x, y, 1, { speed: 45, size: 3.6, life: 340, depth: 5, color: this.accent });
  }

  /** Both hands cupped around a compressing knot of lightning. */
  protected extraHoldPose(hold: ArmHold, side: number, idle: ArmPose): ArmPose | null {
    if (hold !== 'brace') return null;
    const squeeze = 0.5 + 0.5 * Math.sin(this.t * 7);
    return {
      ang: this.facing + side * (0.5 + squeeze * 0.25),
      dist: 19 + squeeze * 5,
      scale: idle.scale * (1.1 + squeeze * 0.2),
    };
  }

  /** A violet pool of charge underfoot, spitting the odd ground arc. */
  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const k = this.intensity;
    g.fillStyle(this.tint(this.mastered ? PLASMA.hot : this.accent), a * (this.mastered ? 0.22 : 0.16) * k);
    g.fillEllipse(x, y + 7, 56 * k, 24 * k);
    if (this.mastered) {
      // A storm-wall ring round the feet, pulsing outward.
      const u = (this.t * 0.8) % 1;
      g.lineStyle(2, this.tint(PLASMA.hot), a * (1 - u) * 0.8);
      g.strokeEllipse(x, y + 7, 40 + u * 34, (40 + u * 34) * 0.42);
      g.lineStyle(1.2, this.tint(PLASMA.rose), a * 0.5);
      g.strokeEllipse(x, y + 7, 62, 26);
    }
    for (let i = 0; i < 3; i++) {
      const ang = this.t * 1.1 + (i / 3) * TAU;
      const d = 20 * k;
      g.lineStyle(1.3, this.tint(PLASMA.orchid), a * 0.6);
      strokePts(g, arcPath(x, y + 7, x + Math.cos(ang) * d, y + 7 + Math.sin(ang) * d * 0.5,
        6, this.t * 40 + i * 13, 3));
    }
  }

  /**
   * The containment rig painted on the orb: a tokamak band slung round the lower body with
   * glowing coil studs, and two swirling plasma filaments curling inside the shell below the
   * eyes. Mastered, the band ruptures — it runs white-hot pink, cracks along its length and
   * spits sparks from the breaches.
   */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    const A = alpha;
    const m = this.mastered;
    // Filaments: two curling strokes that slowly turn.
    for (let i = 0; i < 2; i++) {
      const ph = this.t * (1.4 + i * 0.5) + i * 2.1;
      g.lineStyle(1.2, this.tint(i === 0 ? PLASMA.mist : this.accent), A * 0.45);
      g.beginPath();
      for (let k = 0; k <= 10; k++) {
        const u = k / 10;
        const ang = ph + u * 2.6;
        const r = 4 + u * 8;
        const px = x + Math.cos(ang) * r, py = y + 8 + Math.sin(ang) * r * 0.5;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.strokePath();
    }
    // The band.
    const by = y + 9;
    g.lineStyle(4, this.tint(PLASMA.void), A * 0.95);
    g.beginPath(); g.arc(x, by - 30, 34, Math.PI * 0.3, Math.PI * 0.7, false); g.strokePath();
    const seam = m ? PLASMA.hot : PLASMA.purple;
    g.lineStyle(1.4, this.tint(seam), A * (0.7 + 0.3 * Math.sin(this.t * 6)));
    g.beginPath(); g.arc(x, by - 30, 34, Math.PI * 0.31, Math.PI * 0.69, false); g.strokePath();
    for (let i = 0; i < 4; i++) {
      const ang = Math.PI * (0.35 + i * 0.1);
      const sx = x + Math.cos(ang) * 34, sy = by - 30 + Math.sin(ang) * 34;
      g.fillStyle(this.tint(PLASMA.deep), A); g.fillCircle(sx, sy, 2);
      g.fillStyle(this.tint(m ? PLASMA.white : PLASMA.magenta), A); g.fillCircle(sx, sy, 1.1);
    }
    if (!m) return;
    // Breaches: jagged white cracks with sparks spat off them.
    for (let i = 0; i < 2; i++) {
      const ang = Math.PI * (0.4 + i * 0.2);
      const sx = x + Math.cos(ang) * 34, sy = by - 30 + Math.sin(ang) * 34;
      g.lineStyle(1, this.tint(PLASMA.white), A);
      g.lineBetween(sx - 1.5, sy - 2, sx + 0.8, sy);
      g.lineBetween(sx + 0.8, sy, sx - 0.6, sy + 2.2);
      const u = (this.t * 2.2 + i * 0.5) % 1;
      g.fillStyle(this.tint(i ? PLASMA.rose : PLASMA.white), A * (1 - u));
      g.fillCircle(sx + (i ? 1 : -1) * u * 7, sy + u * 5 - Math.sin(u * Math.PI) * 4, 1.2);
    }
  }

  /**
   * The arc between the hands, and the crown: two prongs standing off the head with lightning
   * jumping the gap. Rooted above the head so it never covers the face, and drawn over the
   * sprite so the bolts read instead of vanishing behind the body.
   */
  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    // ── The arc between the two hands ──
    const [x0, y0] = [this.armX[0], this.armY[0]];
    const [x1, y1] = [this.armX[1], this.armY[1]];
    const gap = Math.hypot(x1 - x0, y1 - y0);
    if (gap > 4 && gap < 90) {
      const strength = Phaser.Math.Clamp(1 - gap / 90, 0.15, 1) * this.intensity;
      arcBolt(g, this.tint, x0, y0, x1, y1, gap * 0.22, this.t * 90, 2.2, this.accent, alpha * 0.8 * strength, 5);
    }

    // ── The crown ──
    const rootY = y - 19;
    const span = (this.mastered ? 17 : 13) * this.intensity;
    for (const dir of [-1, 1]) {
      const px = x + dir * span;
      g.fillStyle(this.tint(PLASMA.void), alpha);
      fillPts(g, [
        { x: px - 2.6, y: rootY + 5 }, { x: px + 2.6, y: rootY + 5 },
        { x: px + 1.4, y: rootY - 9 }, { x: px - 1.4, y: rootY - 9 },
      ]);
      // Mastered, the prong tips are white-hot bulbs in a pink corona.
      if (this.mastered) {
        g.fillStyle(this.tint(PLASMA.hot), alpha * (0.35 + 0.15 * Math.sin(this.t * 9 + dir)));
        g.fillCircle(px, rootY - 9, 6);
      }
      g.fillStyle(this.tint(this.mastered ? PLASMA.white : PLASMA.purple), alpha * 0.9);
      g.fillCircle(px, rootY - 9, this.mastered ? 3.2 : 2.6);
    }
    // Lightning jumping the gap between the prongs, on two beats.
    for (let i = 0; i < 2; i++) {
      arcFork(g, this.tint, x - span, rootY - 9, x + span, rootY - 9,
        6 + i * 4, this.t * 70 + i * 37, 2.2 - i * 0.7,
        i === 0 ? PLASMA.white : PLASMA.blush, a * 0.95);
    }

    // ── Mastery: a counter-rotating cage and three beads orbiting the head ──
    if (this.mastered) {
      for (let i = 0; i < 5; i++) {
        const ang = -this.t * 1.9 + (i / 5) * TAU;
        arcBolt(g, this.tint, x + Math.cos(ang) * 10, rootY - 2 + Math.sin(ang) * 5,
          x + Math.cos(ang) * 30, rootY - 2 + Math.sin(ang) * 15,
          6, this.t * 50 + i * 23, 1.8, PLASMA.hot, alpha * 0.8, 4);
      }
      for (let i = 0; i < 3; i++) {
        const ang = this.t * 1.4 + (i / 3) * TAU;
        plasmaBead(g, this.tint, x + Math.cos(ang) * 30, rootY - 4 + Math.sin(ang) * 11,
          3.4, this.t + i, PLASMA.hot, alpha * 0.95, 2);
      }
    }
  }
}
