import Phaser from 'phaser';
import { ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';

/**
 * Shared drawing kit for everything Metal renders: the longsword, the chakram, the mastery flail,
 * the scrap shield, the siphon, the spear, blood in all its forms, and every one-shot effect. The
 * knight himself is in `MetalKnight.ts`.
 *
 * Every structural colour must come from the METAL palette below and go through the owner's
 * colour mapper, so a skin or a focus tint can repaint all of it.
 */

/** `(base) => displayed`, bound to one owner (skin and focus tint). */
export type MetalColorFn = ColorFn;

export type { ArmGesture, ArmHold } from './ElementVisuals';

export const METAL = {
  /** The dark everything here is bedded on. */
  shadow: 0x0d0a0c,
  char: 0x2b2228,
  /** Forged steel, from raw to polished. */
  iron: 0x5c6672,
  steel: 0x8fa0b0,
  chrome: 0xc9d6e2,
  white: 0xffffff,
  /** Blood, from days-old scab to fresh arterial spray. */
  clot: 0x3a0008,
  gore: 0x660011,
  blood: 0x990018,
  crimson: 0xcc0022,
  rose: 0xff3355,
  blush: 0xff8899,
  /** Heat — a flail head that is really moving. */
  ember: 0xff6600,
  flame: 0xffaa33,
  gold: 0xffdd44,
  goldHi: 0xffee88,
  /** Grips, pommels and everything that isn't the blade itself. */
  leather: 0x6b4a2b,
  brass: 0xd9b25a,
} as const;

export interface Pt { x: number; y: number }

// ── Path helpers ──────────────────────────────────────────────────────────

export function fillPts(g: Phaser.GameObjects.Graphics, pts: Pt[]): void {
  if (pts.length < 3) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fillPath();
}

export function strokePts(g: Phaser.GameObjects.Graphics, pts: Pt[], close = false): void {
  if (pts.length < 2) return;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  if (close) g.closePath();
  g.strokePath();
}

/** Local-to-world for a shape drawn along `angle` at (cx, cy). */
export function frame(cx: number, cy: number, angle: number): (lx: number, ly: number) => Pt {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return (lx, ly) => ({ x: cx + lx * cos - ly * sin, y: cy + lx * sin + ly * cos });
}

// ── The primitive ─────────────────────────────────────────────────────────

/**
 * Metal's primitive: a blade shard — a sliver of forged steel with a fat, torn root, a slight
 * curve down its length and a point at the tip. The back is blunt and heavy, the front is honed
 * to nothing.
 *
 * Swords, clot spikes, mace spikes, shrapnel, the flail's teeth and the blood blade are all this
 * shape at different lengths and curvatures. The asymmetry is the whole point — a symmetric
 * spike reads as a crystal, a shard with a *back* and an *edge* reads as something that cuts.
 */
export function bladeShard(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number, angle: number, len: number, halfW: number,
  /** Sideways lean of the tip, as a fraction of length. Zero is a straight sliver. */
  curve = 0.12,
  segments = 7,
): void {
  const at = frame(cx, cy, angle);
  const back: Pt[] = [];
  const edge: Pt[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    // Taper: full width at the root, nothing at the tip, with the bulge biased toward the root.
    const w = halfW * Math.pow(1 - t, 0.72);
    const drift = curve * len * t * t;
    // The blunt back carries most of the thickness; the edge side is nearly straight.
    back.push(at(t * len, drift + w * 1.25));
    edge.push(at(t * len, drift - w * 0.55));
  }
  edge.reverse();
  fillPts(g, back.concat(edge));
}

/**
 * The primitive in four passes: a dark backing offset behind it, the steel body, a honed
 * highlight running the edge, and a runnel of blood down the spine. Without the last two a ring
 * of shards reads as a starburst rather than as a fistful of knives.
 */
export function bladeShardLayered(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  cx: number, cy: number, angle: number, len: number, halfW: number,
  color: number, alpha: number, curve = 0.12, bloodied = true,
): void {
  const at = frame(cx, cy, angle);
  const shade = at(-1.5, 2.2);
  g.fillStyle(tint(METAL.shadow), alpha * 0.5);
  bladeShard(g, shade.x, shade.y, angle, len, halfW, curve);

  g.fillStyle(tint(color), alpha);
  bladeShard(g, cx, cy, angle, len, halfW, curve);

  // Honed edge — a thin bright sliver hugging the cutting side.
  g.fillStyle(tint(METAL.white), alpha * 0.75);
  const lit = at(1, -halfW * 0.34);
  bladeShard(g, lit.x, lit.y, angle, len * 0.94, halfW * 0.24, curve);

  if (bloodied) {
    // Blood pooled in the root and running a little way up the spine.
    g.fillStyle(tint(METAL.blood), alpha * 0.8);
    bladeShard(g, cx, cy, angle, len * 0.42, halfW * 0.6, curve);
    const root = at(0, halfW * 0.4);
    g.fillStyle(tint(METAL.crimson), alpha * 0.55);
    g.fillCircle(root.x, root.y, halfW * 0.7);
  }
}

/**
 * A real chain: interlocking oval links running along a slack catenary, alternating between
 * face-on and edge-on so it reads as a chain rather than a dashed line. Every tether, flail and
 * anchor in this element hangs off one.
 */
export function chainRun(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  x1: number, y1: number, x2: number, y2: number,
  /** How far the middle of the run sags, in pixels. */
  sag: number, color: number, alpha: number, thick = 1,
): void {
  const dx = x2 - x1, dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const links = Phaser.Math.Clamp(Math.round(dist / 13), 3, 26);

  for (let i = 0; i <= links; i++) {
    const t = i / links;
    // Gravity pulls the slack straight down, not perpendicular to the run — a chain hanging
    // between two points sags toward the floor whichever way the run is pointing.
    const droop = 4 * t * (1 - t) * sag;
    const px = x1 + dx * t;
    const py = y1 + dy * t + droop;
    // Tangent of the sagged path, so each link lies along the run rather than across it.
    const a = Math.atan2(dy / dist + (4 - 8 * t) * sag / dist, dx / dist);
    // Alternating face-on and edge-on links is what makes this read as a chain.
    const faceOn = i % 2 === 0;
    const rw = 7.5 * thick, rh = (faceOn ? 5.2 : 2.4) * thick;

    g.lineStyle(2.2 * thick, tint(METAL.shadow), alpha * 0.55);
    strokeOval(g, px, py + 1.5, a, rw, rh);
    g.lineStyle(2 * thick, tint(color), alpha);
    strokeOval(g, px, py, a, rw, rh);
    if (faceOn) {
      g.lineStyle(0.9 * thick, tint(METAL.chrome), alpha * 0.8);
      strokeOval(g, px - 0.6, py - 0.9, a, rw * 0.72, rh * 0.6);
    }
  }
}

function strokeOval(
  g: Phaser.GameObjects.Graphics, cx: number, cy: number, angle: number, rw: number, rh: number,
): void {
  const at = frame(cx, cy, angle);
  const pts: Pt[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    pts.push(at(Math.cos(a) * rw, Math.sin(a) * rh));
  }
  strokePts(g, pts, true);
}

/**
 * A splat of blood: an irregular lobed body with a few thrown droplets around it. Nothing here
 * may be a plain disc — a puddle of blood has a *shape*, and that shape is what sells the
 * element's whole resource economy.
 */
export function bloodSplat(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  cx: number, cy: number, radius: number, seed: number,
  color: number, alpha: number, satellites = true,
): void {
  const lobes = 13;
  const pts: Pt[] = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * TAU;
    // Deterministic wobble, so a puddle doesn't boil frame to frame.
    const r = radius * (0.78 + 0.34 * Math.abs(Math.sin(seed + i * 2.399)));
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.82 });
  }
  g.fillStyle(tint(color), alpha);
  fillPts(g, pts);

  if (!satellites) return;
  for (let i = 0; i < 5; i++) {
    const a = seed * 1.7 + i * 1.9;
    const d = radius * (1.05 + ((i * 0.37) % 1) * 0.5);
    const r = radius * (0.07 + ((i * 0.61) % 1) * 0.1);
    g.fillStyle(tint(color), alpha * 0.85);
    g.fillCircle(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, r);
  }
}

/** A falling droplet: a fat head with a thin tail streaming back along its heading. */
export function bloodDrop(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  cx: number, cy: number, angle: number, size: number, color: number, alpha: number,
): void {
  const at = frame(cx, cy, angle);
  g.fillStyle(tint(color), alpha);
  fillPts(g, [at(-size * 2.6, 0), at(0, -size), at(size * 0.5, 0), at(0, size)]);
  g.fillCircle(cx, cy, size);
  g.fillStyle(tint(METAL.rose), alpha * 0.6);
  g.fillCircle(cx - size * 0.3, cy - size * 0.35, size * 0.34);
}

/**
 * The knight's longsword: a wheel pommel, a wire-wrapped grip, quillons that sweep forward round a
 * ruby, and a broad two-bevel blade with a fuller down it. `blood` is the Bloodborne blade: the
 * same sword grown over with bloodsteel — barbs down both edges and a fuller that burns.
 */
export function sword(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  cx: number, cy: number, angle: number, len: number,
  blade: number, alpha: number, blood: boolean, wet: boolean,
): void {
  const at = frame(cx, cy, angle);
  const k = Phaser.Math.Clamp(len / 90, 0.45, 1.3);
  const grip = len * 0.2;
  const root = grip + 4 * k;
  const w = (blood ? 7.4 : 6.2) * k;
  const shoulder = len * 0.78;

  if (blood) {
    g.fillStyle(tint(METAL.rose), alpha * 0.2);
    fillPts(g, [at(root, -w * 2.1), at(shoulder, -w * 1.9), at(len * 1.06, 0), at(shoulder, w * 1.9), at(root, w * 2.1)]);
  }
  // Grip: leather, with wire wound round it.
  g.fillStyle(tint(METAL.shadow), alpha);
  fillPts(g, [at(-1, -2.9 * k), at(root, -2.9 * k), at(root, 2.9 * k), at(-1, 2.9 * k)]);
  g.fillStyle(tint(blood ? METAL.clot : METAL.leather), alpha);
  fillPts(g, [at(-1, -2.1 * k), at(root, -2.1 * k), at(root, 2.1 * k), at(-1, 2.1 * k)]);
  g.lineStyle(0.9 * k, tint(METAL.brass), alpha * 0.8);
  for (let i = 1; i < 5; i++) {
    const d = (grip * i) / 5;
    strokePts(g, [at(d - 1.2 * k, -2.2 * k), at(d + 1.2 * k, 2.2 * k)]);
  }
  // Wheel pommel.
  const pom = at(-3.4 * k, 0);
  g.fillStyle(tint(METAL.shadow), alpha); g.fillCircle(pom.x, pom.y, 5 * k);
  g.fillStyle(tint(blood ? METAL.crimson : METAL.brass), alpha); g.fillCircle(pom.x, pom.y, 4 * k);
  g.fillStyle(tint(blood ? METAL.blush : METAL.goldHi), alpha * 0.9); g.fillCircle(pom.x, pom.y, 1.6 * k);

  // Blade: outline, dark bevel, lit bevel, then the fuller.
  const edge = (o: number): Pt[] => [
    at(root, -w - o), at(shoulder, -w * 0.78 - o), at(len + o, 0), at(shoulder, w * 0.78 + o), at(root, w + o),
  ];
  g.fillStyle(tint(METAL.shadow), alpha);
  fillPts(g, edge(1.3 * k));
  if (blood) {
    // Barbs raked back toward the hilt, down both edges.
    for (let i = 0; i < 5; i++) {
      const d = root + (shoulder - root) * (0.12 + i * 0.2);
      for (const s of [-1, 1]) {
        g.fillStyle(tint(METAL.clot), alpha);
        fillPts(g, [at(d + 7 * k, s * w * 0.8), at(d - 5 * k, s * (w + 5.4 * k)), at(d - 2 * k, s * w * 0.8)]);
        g.fillStyle(tint(METAL.rose), alpha);
        fillPts(g, [at(d + 5 * k, s * w * 0.8), at(d - 3.4 * k, s * (w + 3.8 * k)), at(d, s * w * 0.8)]);
      }
    }
  }
  const lit = blood ? METAL.crimson : blade;
  g.fillStyle(tint(lit), alpha);
  fillPts(g, edge(0));
  g.fillStyle(tint(blood ? METAL.gore : METAL.iron), alpha * 0.75);
  fillPts(g, [at(root, 0), at(len, 0), at(shoulder, w * 0.78), at(root, w)]);
  g.fillStyle(tint(METAL.white), alpha * 0.85);
  fillPts(g, [at(root, -w), at(shoulder, -w * 0.78), at(len, 0), at(shoulder, -w * 0.5), at(root, -w * 0.72)]);
  g.lineStyle(1.8 * k, tint(blood ? METAL.blush : METAL.shadow), alpha * (blood ? 0.95 : 0.5));
  strokePts(g, [at(root + 2 * k, 0), at(len * 0.66, 0)]);
  if (wet && !blood) {
    // Blood run down the fuller and beaded on the point.
    g.lineStyle(1.8 * k, tint(METAL.crimson), alpha * 0.9);
    strokePts(g, [at(len * 0.3, 0), at(len * 0.62, 0)]);
    g.fillStyle(tint(METAL.blood), alpha * 0.9);
    fillPts(g, [at(len * 0.8, -w * 0.5), at(len, 0), at(len * 0.74, w * 0.55), at(len * 0.86, 0)]);
  }

  // Quillons sweeping forward, round a ruby.
  for (const s of [-1, 1]) {
    g.fillStyle(tint(METAL.shadow), alpha);
    fillPts(g, [at(grip - 1.4 * k, 0), at(grip - 0.4 * k, s * 11 * k), at(grip + 7.4 * k, s * 16.4 * k), at(grip + 6 * k, s * 9 * k), at(grip + 5.6 * k, 0)]);
    g.fillStyle(tint(blood ? METAL.blood : METAL.brass), alpha);
    fillPts(g, [at(grip, 0), at(grip + 0.8 * k, s * 10.4 * k), at(grip + 6 * k, s * 15 * k), at(grip + 4.8 * k, s * 8.6 * k), at(grip + 4.6 * k, 0)]);
    g.fillStyle(tint(blood ? METAL.rose : METAL.goldHi), alpha * 0.8);
    fillPts(g, [at(grip + 3.4 * k, s * 2 * k), at(grip + 3.8 * k, s * 8.8 * k), at(grip + 6 * k, s * 15 * k), at(grip + 5 * k, s * 8.6 * k), at(grip + 4.6 * k, s * 2 * k)]);
  }
  const gem = at(grip + 2.2 * k, 0);
  g.fillStyle(tint(METAL.shadow), alpha); g.fillCircle(gem.x, gem.y, 3.7 * k);
  g.fillStyle(tint(METAL.crimson), alpha); g.fillCircle(gem.x, gem.y, 2.8 * k);
  g.fillStyle(tint(METAL.white), alpha * 0.9); g.fillCircle(gem.x - 0.9 * k, gem.y - 0.9 * k, 0.9 * k);
}

/**
 * One frame of a swing, `t` 0→1: the blade coming round (`dir` 1 or -1 is which way), torn air
 * behind it and a thread of blood off the tip.
 */
export function drawSwing(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  cx: number, cy: number, angle: number, reach: number, t: number,
  o: { dir?: number; arc?: number; color?: number; blood?: boolean; wet?: boolean } = {},
): void {
  const dir = o.dir ?? 1;
  const arc = o.arc ?? Phaser.Math.DegToRad(130);
  const color = o.color ?? METAL.chrome;
  const swing = t < 0.55 ? easeOut(t / 0.55) : 1;
  const fade = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
  const a = angle + dir * (-arc / 2 + arc * swing);
  const trail = Math.min(arc * swing, Phaser.Math.DegToRad(95));
  const band = (r0: number, r1: number, c: number, al: number): void => {
    const outer: Pt[] = [], inner: Pt[] = [];
    for (let i = 0; i <= 18; i++) {
      const u = i / 18, aa = a - dir * trail * u;
      const thin = 1 - u;
      const ro = reach * r1, ri = reach * (r1 - (r1 - r0) * thin);
      outer.push({ x: cx + Math.cos(aa) * ro, y: cy + Math.sin(aa) * ro });
      inner.push({ x: cx + Math.cos(aa) * ri, y: cy + Math.sin(aa) * ri });
    }
    g.fillStyle(tint(c), al * fade);
    fillPts(g, outer.concat(inner.reverse()));
  };
  band(0.42, 1.02, o.blood ? METAL.blood : METAL.iron, 0.3);
  band(0.66, 1.0, o.blood ? METAL.rose : color, 0.5);
  band(0.9, 1.0, METAL.white, 0.85);
  band(1.0, 1.05, METAL.crimson, 0.9);
  for (let i = 0; i < 5; i++) {
    const aa = a - dir * trail * (0.12 + i * 0.17);
    const r = reach * (1.04 + 0.05 * Math.sin(i * 2.3) + t * 0.1);
    bloodDrop(g, tint, cx + Math.cos(aa) * r, cy + Math.sin(aa) * r, aa + dir * Math.PI / 2, 2.6 * fade, METAL.crimson, fade);
  }
  sword(g, tint, cx + Math.cos(a) * 14, cy + Math.sin(a) * 14, a, reach - 14, color, fade, !!o.blood, o.wet !== false);
}

/** One frame of the combo's third part: the point driven straight out, air splitting off it. */
export function drawStab(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  cx: number, cy: number, angle: number, reach: number, t: number, blood = false,
): void {
  const at = frame(cx, cy, angle);
  const out = t < 0.3 ? easeOut(t / 0.3) : 1;
  const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
  const tip = 30 + (reach - 30) * out;
  for (const [w, c, al] of [[22, blood ? METAL.blood : METAL.iron, 0.3], [13, blood ? METAL.rose : METAL.chrome, 0.5], [5, METAL.white, 0.8]] as const) {
    g.fillStyle(tint(c), al * fade);
    fillPts(g, [at(tip + 12, 0), at(tip - 34, -w * out), at(-46, 0), at(tip - 34, w * out)]);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    g.lineStyle(2 - i * 0.5, tint(i % 2 ? METAL.crimson : METAL.white), 0.75 * fade);
    strokePts(g, [at(-12 - i * 20, s * (12 + i * 6)), at(tip - 30 - i * 22, s * (10 + i * 5))]);
  }
  sword(g, tint, at(tip - 84, 0).x, at(tip - 84, 0).y, angle, 84, METAL.chrome, fade, blood, true);
}

/**
 * The flail head: a knuckled iron ball wearing a ring of blade shards, its spikes turning with
 * the swing. Molten heat blooms out of the seams once it's really moving.
 */
export function flailHead(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  cx: number, cy: number, spin: number, radius: number,
  body: number, spikeColor: number, heat: number, alpha: number, spikes = 8,
): void {
  // Heat haze first, so the spikes sit on top of it.
  if (heat > 0.02) {
    g.fillStyle(tint(METAL.ember), alpha * 0.22 * heat);
    g.fillCircle(cx, cy, radius * (2.1 + 0.4 * heat));
  }
  g.fillStyle(tint(METAL.shadow), alpha * 0.45);
  g.fillEllipse(cx, cy + radius * 0.85, radius * 2.1, radius * 0.9);

  for (let i = 0; i < spikes; i++) {
    const a = spin + (i / spikes) * TAU;
    const bx = cx + Math.cos(a) * (radius - 1);
    const by = cy + Math.sin(a) * (radius - 1);
    bladeShardLayered(g, tint, bx, by, a, radius * 1.05, radius * 0.3, spikeColor, alpha, 0.06, false);
  }

  g.fillStyle(tint(METAL.char), alpha);
  g.fillCircle(cx, cy, radius);
  g.fillStyle(tint(body), alpha);
  g.fillCircle(cx, cy, radius * 0.86);
  // Riveted seams across the ball.
  g.lineStyle(1.2, tint(METAL.shadow), alpha * 0.6);
  strokePts(g, [{ x: cx - radius * 0.8, y: cy }, { x: cx + radius * 0.8, y: cy }]);
  for (let i = 0; i < 4; i++) {
    const a = spin * 0.4 + (i / 4) * TAU;
    g.fillStyle(tint(METAL.chrome), alpha * 0.8);
    g.fillCircle(cx + Math.cos(a) * radius * 0.55, cy + Math.sin(a) * radius * 0.55, radius * 0.11);
  }
  // Molten seams glowing through as the spin builds.
  if (heat > 0.02) {
    g.lineStyle(2, tint(METAL.flame), alpha * heat);
    strokeOval(g, cx, cy, spin, radius * 0.7, radius * 0.34);
  }
  g.fillStyle(tint(METAL.white), alpha * 0.55);
  g.fillCircle(cx - radius * 0.34, cy - radius * 0.38, radius * 0.2);
}

// ── MetalFx ───────────────────────────────────────────────────────────────

export interface MetalBoomOpts {
  /** Blade shards thrown clear. Defaults to radius/8. */
  shards?: number;
  /** Blood droplets sprayed with them. Defaults to shards. */
  spray?: number;
  duration?: number;
  depth?: number;
  color?: number;
  /** Leave a splat on the floor. Default true. */
  mark?: boolean;
}

/**
 * One-shot metal effects. Cheap to construct — build one per owner and hand it that owner's
 * colour mapper.
 */
export class MetalFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: MetalColorFn = (c) => c) {
    super(scene, tint);
  }

  // `color: number` is spelled out on every signature below: without it TypeScript infers the
  // literal type of the METAL default and refuses every other palette entry at the call site.

  /** Blown-out core — the first two frames of any real impact. */
  flash(x: number, y: number, radius: number, depth = 8, color: number = METAL.rose): void {
    this.flashIn(x, y, radius, METAL.white, color, depth);
  }

  /**
   * A shockwave: a jittered expanding ring, segmented finely enough that a big blast still reads
   * as a wave rather than as a polygon.
   */
  ring(
    x: number, y: number, from: number, to: number, color: number,
    duration = 340, depth = 7, width = 4,
  ): void {
    const segs = Math.max(18, Math.round(to / 4));
    const wobble = Array.from({ length: segs }, () => 0.86 + Math.random() * 0.28);
    this.anim(depth, duration, (g, t) => {
      const r = from + (to - from) * easeOut(t);
      const a = (1 - t) * 0.9;
      for (const [col, mult, w] of [[METAL.shadow, 1.06, width * 1.7], [color, 1, width], [METAL.white, 0.96, width * 0.34]] as const) {
        g.lineStyle(w, this.tint(col), a * (col === METAL.shadow ? 0.4 : 1));
        const pts: Pt[] = [];
        for (let i = 0; i < segs; i++) {
          const ang = (i / segs) * TAU;
          const rr = r * mult * wobble[i];
          pts.push({ x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr });
        }
        strokePts(g, pts, true);
      }
    });
  }

  /** Blade shards thrown clear of an impact, spinning and falling. */
  shards(
    x: number, y: number, count: number,
    o: { speed?: number; spread?: number; angle?: number; size?: number; life?: number; depth?: number; color?: number; fall?: number } = {},
  ): void {
    const speed = o.speed ?? 210;
    const spread = o.spread ?? Math.PI;
    const baseAngle = o.angle ?? 0;
    const size = o.size ?? 15;
    const life = o.life ?? 480;
    const depth = o.depth ?? 9;
    const color = o.color ?? METAL.steel;
    const fall = o.fall ?? 70;

    const parts = Array.from({ length: count }, () => {
      const a = baseAngle + (Math.random() - 0.5) * spread * 2;
      return {
        cos: Math.cos(a), sin: Math.sin(a), a,
        v: speed * (0.45 + Math.random() * 0.95),
        s: size * (0.55 + Math.random() * 0.85),
        spin: (Math.random() - 0.5) * 16,
        delay: Math.random() * 0.16,
      };
    });
    this.anim(depth, life, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const d = p.v * easeOut(lt) * (life / 1000);
        const cx = x + p.cos * d;
        const cy = y + p.sin * d + fall * lt * lt;
        const fade = 1 - lt * lt;
        bladeShardLayered(g, this.tint, cx, cy, p.a + p.spin * lt, p.s, p.s * 0.22, color, 0.95 * fade, 0.1, true);
      }
    });
  }

  /** Blood thrown out of a wound: droplets on ballistic arcs, tails pointing the way they fly. */
  spray(
    x: number, y: number, count: number,
    o: { speed?: number; spread?: number; angle?: number; size?: number; life?: number; depth?: number; color?: number } = {},
  ): void {
    const speed = o.speed ?? 190;
    const spread = o.spread ?? Math.PI;
    const baseAngle = o.angle ?? 0;
    const size = o.size ?? 3.4;
    const life = o.life ?? 560;
    const depth = o.depth ?? 6;
    const color = o.color ?? METAL.crimson;

    const parts = Array.from({ length: count }, () => {
      const a = baseAngle + (Math.random() - 0.5) * spread * 2;
      return {
        a, v: speed * (0.35 + Math.random() * 1.1),
        s: size * (0.5 + Math.random() * 0.9),
        delay: Math.random() * 0.2,
      };
    });
    this.anim(depth, life, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const d = p.v * easeOut(lt) * (life / 1000);
        const cx = x + Math.cos(p.a) * d;
        const cy = y + Math.sin(p.a) * d + 150 * lt * lt;
        bloodDrop(g, this.tint, cx, cy, p.a, p.s * (1 - lt * 0.4), color, 0.95 * (1 - lt * lt));
      }
    });
  }

  /** Sparks off steel striking steel. */
  sparks(x: number, y: number, count: number, angle: number, depth = 10, color: number = METAL.goldHi): void {
    const parts = Array.from({ length: count }, () => ({
      a: angle + (Math.random() - 0.5) * 2.2,
      v: 110 + Math.random() * 230,
      w: 1 + Math.random() * 1.5,
      delay: Math.random() * 0.2,
    }));
    this.anim(depth, 300, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const at = (f: number): Pt => ({
          x: x + Math.cos(p.a) * p.v * easeOut(f) * 0.3,
          y: y + Math.sin(p.a) * p.v * easeOut(f) * 0.3 + 60 * f * f,
        });
        g.lineStyle(p.w * (1 - lt), this.tint(color), 0.95 * (1 - lt));
        strokePts(g, [at(Math.max(0, lt - 0.22)), at(lt)]);
      }
    });
  }

  /** A sword swing left behind where it was made (the arena's own swings follow the knight). */
  slash(
    cx: number, cy: number, angle: number, reach: number,
    o: { color?: number; blood?: boolean; arc?: number; dir?: number; duration?: number; depth?: number } = {},
  ): void {
    this.anim(o.depth ?? 9, o.duration ?? 260, (g, t) => drawSwing(g, this.tint, cx, cy, angle, reach, t, o));
  }

  /**
   * A full detonation: white core, a torn shockwave, blade shrapnel, a blood spray and a splat
   * left behind on the floor.
   */
  boom(x: number, y: number, radius: number, o: MetalBoomOpts = {}): void {
    const color = o.color ?? METAL.crimson;
    const bits = o.shards ?? Math.max(4, Math.round(radius / 8));
    const drops = o.spray ?? bits;
    const dur = o.duration ?? Math.round(320 + radius * 1.1);
    const depth = o.depth ?? 8;

    if (o.mark !== false) this.splat(x, y, radius * 0.6, depth - 6);
    this.flash(x, y, radius * 0.4, depth + 2, color);
    this.ring(x, y, radius * 0.2, radius, color, Math.round(dur * 0.85), depth, 5);
    this.scene.time.delayedCall(80, () => this.ring(x, y, radius * 0.4, radius * 1.3, METAL.white, dur, depth, 2));
    this.shards(x, y, bits, {
      speed: radius * 2.2, size: 12 + radius / 8, life: Math.round(dur * 1.25), depth: depth + 1, color: METAL.steel,
    });
    this.spray(x, y, drops, { speed: radius * 1.9, size: 3.6, life: Math.round(dur * 1.4), depth, color });
  }

  /** Blood settling on the floor where something opened up. */
  splat(x: number, y: number, radius: number, depth = 2, color: number = METAL.gore): void {
    const seed = Math.random() * 10;
    this.anim(depth, 1500, (g, t) => {
      const a = t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / 0.92;
      bloodSplat(g, this.tint, x, y, radius, seed, color, 0.55 * a);
    });
  }

  /** A single drip falling off something — transfusion, a wet blade, a bleeding fighter. */
  drip(x: number, y: number, depth = 3, color: number = METAL.blood): void {
    const ox = (Math.random() - 0.5) * 26;
    const fallTo = 18 + Math.random() * 12;
    const size = 2 + Math.random() * 1.6;
    this.anim(depth, 400, (g, t) => {
      bloodDrop(g, this.tint, x + ox, y + 6 + fallTo * easeIn(t), Math.PI / 2, size * (1 - t * 0.5), color, 0.95 * (1 - t * t));
    });
  }

  // ── Per-frame painters ──────────────────────────────────────────────────
  // Drawn into a Graphics the caller already owns, because these ride on live gameplay state:
  // a flail's spin, a puddle's remaining blood, how far a shard has flown.

  /** A blood puddle on the floor. `pulled` stretches it toward `dir`: it is on its way to somebody. */
  static drawPuddle(
    g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
    x: number, y: number, r: number, seed: number, t: number, pulled = false, dir = 0,
  ): void {
    if (pulled) {
      // Running: a comet of blood, its fat end where it is headed.
      const at = frame(x, y, dir);
      g.fillStyle(tint(METAL.gore), 0.8);
      fillPts(g, [at(-r * 2.4, 0), at(-r * 0.3, -r * 0.8), at(r * 0.9, 0), at(-r * 0.3, r * 0.8)]);
      g.fillStyle(tint(METAL.crimson), 0.9);
      fillPts(g, [at(-r * 1.7, 0), at(-r * 0.2, -r * 0.5), at(r * 0.7, 0), at(-r * 0.2, r * 0.5)]);
      g.fillStyle(tint(METAL.rose), 0.7);
      g.fillCircle(x, y, r * 0.3);
      return;
    }
    bloodSplat(g, tint, x, y + 1.5, r * 1.14, seed, METAL.clot, 0.5);
    bloodSplat(g, tint, x, y, r, seed, METAL.gore, 0.9);
    bloodSplat(g, tint, x - r * 0.05, y - r * 0.07, r * 0.76, seed, METAL.blood, 0.85, false);
    // Wet: a slow ripple and a highlight, so it reads as liquid rather than as a stain.
    const rip = (t * 0.35 + seed) % 1;
    g.lineStyle(1.2, tint(METAL.rose), 0.4 * (1 - rip));
    g.strokeEllipse(x, y, r * 1.3 * rip, r * 0.95 * rip);
    g.fillStyle(tint(METAL.blush), 0.5);
    g.fillEllipse(x - r * 0.3, y - r * 0.32, r * 0.5, r * 0.17);
    g.fillEllipse(x + r * 0.28, y - r * 0.18, r * 0.18, r * 0.09);
  }

  /** A shard of bloodsteel in flight. */
  static drawShardBolt(
    g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
    x: number, y: number, angle: number, size: number, color: number, t: number,
  ): void {
    for (let k = 3; k >= 1; k--) {
      const back = k * 7;
      g.fillStyle(tint(color), 0.16 * (4 - k));
      bladeShard(g, x - Math.cos(angle) * back, y - Math.sin(angle) * back, angle, size * 0.8, size * 0.16, 0.05);
    }
    bladeShardLayered(g, tint, x, y, angle, size, size * 0.2, color, 1, 0.05, true);
    g.fillStyle(tint(METAL.rose), 0.35 + 0.2 * Math.sin(t * 12 + x * 0.1));
    g.fillCircle(x, y, size * 0.2);
  }
}

// ── Weapons in play ───────────────────────────────────────────────────────

/** The chakram: a ring of hooked blades round a brass hub. `power` 1+ heats it; `blood` is bloodsteel. */
export function drawChakram(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  x: number, y: number, r: number, spin: number, ang: number, power: number, blood: boolean, alpha = 1,
): void {
  const hot = Phaser.Math.Clamp(power - 1, 0, 1.2);
  // Motion: ghosts back along the flight.
  for (let k = 3; k >= 1; k--) {
    g.lineStyle(r * 0.5, tint(blood ? METAL.crimson : hot > 0.3 ? METAL.flame : METAL.chrome), alpha * 0.1 * (4 - k));
    g.strokeCircle(x - Math.cos(ang) * k * 9, y - Math.sin(ang) * k * 9, r * 0.72);
  }
  if (hot > 0.05 || blood) {
    g.fillStyle(tint(blood ? METAL.rose : METAL.ember), alpha * (0.16 + hot * 0.16));
    g.fillCircle(x, y, r * 1.7);
  }
  for (let i = 0; i < 6; i++) {
    const at = frame(x, y, spin + (i / 6) * TAU);
    g.fillStyle(tint(METAL.shadow), alpha);
    fillPts(g, [at(r * 0.6, -r * 0.42), at(r * 1.36, r * 0.34), at(r * 0.94, r * 0.44), at(r * 0.6, r * 0.42)]);
    g.fillStyle(tint(blood ? METAL.crimson : METAL.steel), alpha);
    fillPts(g, [at(r * 0.66, -r * 0.3), at(r * 1.24, r * 0.3), at(r * 0.92, r * 0.34), at(r * 0.66, r * 0.34)]);
    g.fillStyle(tint(blood ? METAL.blush : METAL.white), alpha * 0.9);
    fillPts(g, [at(r * 0.7, -r * 0.26), at(r * 1.24, r * 0.3), at(r * 0.78, r * 0.02)]);
  }
  g.lineStyle(r * 0.34, tint(METAL.shadow), alpha); g.strokeCircle(x, y, r * 0.68);
  g.lineStyle(r * 0.22, tint(blood ? METAL.blood : METAL.iron), alpha); g.strokeCircle(x, y, r * 0.68);
  g.lineStyle(1.2, tint(blood ? METAL.rose : METAL.chrome), alpha); g.strokeCircle(x, y, r * 0.72);
  const cross = frame(x, y, spin);
  g.lineStyle(r * 0.16, tint(METAL.brass), alpha);
  strokePts(g, [cross(-r * 0.62, 0), cross(r * 0.62, 0)]);
  strokePts(g, [cross(0, -r * 0.62), cross(0, r * 0.62)]);
  g.fillStyle(tint(METAL.brass), alpha); g.fillCircle(x, y, r * 0.2);
  g.fillStyle(tint(METAL.crimson), alpha); g.fillCircle(x, y, r * 0.11);
}

/**
 * Scrap Shield: plates, bolts, a cog and a broken blade wheeling round the knight in two layers.
 * `clot` 0..1 is how much blood has gone into it (it knits the scraps together); `flash` 0..1 is a
 * hit it has just stopped.
 */
export function drawScrapShield(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  x: number, y: number, t: number, grow: number, clot: number, flash: number, alpha = 1,
): void {
  const R = 37 * grow;
  g.fillStyle(tint(clot > 0 ? METAL.blood : METAL.steel), alpha * (0.1 + flash * 0.25));
  g.fillCircle(x, y, R + 4);
  if (clot > 0) {
    // Sinews of blood holding it all together.
    g.lineStyle(2 + clot * 2.5, tint(METAL.crimson), alpha * (0.45 + clot * 0.4));
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU;
      const r = R + Math.sin(a * 6 + t * 5) * (2 + clot * 2.5);
      if (i) g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.strokePath();
  }
  for (let i = 0; i < 13; i++) {
    const outer = i % 2 === 0;
    const a = t * (outer ? 2.6 : -3.4) + (i / 13) * TAU;
    const r = R + (outer ? 4 : -4) + Math.sin(t * 7 + i * 1.7) * 1.6;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    const at = frame(px, py, a + Math.PI / 2 + Math.sin(t * 3 + i) * 0.4);
    const face = clot > 0.02 && i % 3 === 0 ? METAL.crimson : [METAL.iron, METAL.steel, METAL.chrome][i % 3];
    const poly = (s: number, c: number, al: number): void => {
      g.fillStyle(tint(c), al);
      switch (i % 4) {
        case 0: fillPts(g, [at(-9 * s, -4 * s), at(7 * s, -5.5 * s), at(9 * s, 3 * s), at(-6 * s, 5 * s)]); break;
        case 1: fillPts(g, [at(-7 * s, -2.4 * s), at(10 * s, 0), at(-7 * s, 3 * s), at(-4 * s, 0)]); break;
        case 2: { // a cog
          const pts: Pt[] = [];
          for (let k = 0; k < 16; k++) { const q = (k / 16) * TAU; const rr = (k % 4 < 2 ? 6.4 : 4.6) * s; pts.push(at(Math.cos(q) * rr, Math.sin(q) * rr)); }
          fillPts(g, pts); break;
        }
        default: fillPts(g, [at(-8 * s, -3 * s), at(-2 * s, -5 * s), at(8 * s, -2 * s), at(5 * s, 4 * s), at(-5 * s, 3 * s)]);
      }
    };
    poly(1.25, METAL.shadow, alpha);
    poly(1, face, alpha);
    const hi = at(-3, -2.4);
    g.fillStyle(tint(METAL.white), alpha * (0.5 + flash * 0.5)); g.fillCircle(hi.x, hi.y, 1.3);
    if (i % 4 === 2) { const c = at(0, 0); g.fillStyle(tint(METAL.shadow), alpha); g.fillCircle(c.x, c.y, 2); }
  }
  if (flash > 0) { g.lineStyle(3 * flash, tint(METAL.white), alpha * flash); g.strokeCircle(x, y, R + 8 * (1 - flash)); }
}

/** Blood Siphon: the orb in the hand, the cone it draws from, and blood running down the cone into it. */
export function drawSiphon(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  x: number, y: number, ang: number, half: number, range: number, t: number, fill: number, alpha = 1,
): void {
  const at = frame(x, y, ang);
  const wedge = (r: number): Pt[] => {
    const pts: Pt[] = [{ x, y }];
    for (let i = 0; i <= 14; i++) { const a = -half + (i / 14) * half * 2; pts.push(at(Math.cos(a) * r, Math.sin(a) * r)); }
    return pts;
  };
  g.fillStyle(tint(METAL.blood), alpha * 0.13); fillPts(g, wedge(range));
  g.fillStyle(tint(METAL.crimson), alpha * 0.1); fillPts(g, wedge(range * 0.62));
  // Bands closing on the orb, bowed the way they are being sucked.
  for (let i = 0; i < 5; i++) {
    const p = 1 - ((t * 0.9 + i / 5) % 1);
    const r = range * p;
    const pts: Pt[] = [];
    for (let k = 0; k <= 12; k++) { const a = -half + (k / 12) * half * 2; const rr = r * (0.93 + 0.07 * Math.cos((a / half) * Math.PI)); pts.push(at(Math.cos(a) * rr, Math.sin(a) * rr)); }
    g.lineStyle(1 + 2.4 * (1 - p), tint(METAL.rose), alpha * 0.55 * Math.min(1, (1 - p) * 3) * (0.4 + 0.6 * (1 - p)));
    strokePts(g, pts);
  }
  for (let i = 0; i < 16; i++) {
    const p = 1 - ((t * 1.25 + i * 0.137) % 1);
    const a = half * Math.sin(i * 2.4) * (0.35 + 0.65 * p) + Math.sin(t * 5 + i) * 0.05;
    const c = at(Math.cos(a) * range * p * 0.95, Math.sin(a) * range * p * 0.95);
    bloodDrop(g, tint, c.x, c.y, ang + a + Math.PI, 1.6 + 1.6 * (1 - p), METAL.crimson, alpha * Math.min(1, (1 - p) * 4));
  }
  bloodOrb(g, tint, x, y, 10 + fill * 6, t, alpha);
}

/** A ball of blood held together by nothing: a boiling rim, a bright core, drops circling it. */
export function bloodOrb(g: Phaser.GameObjects.Graphics, tint: MetalColorFn, x: number, y: number, r: number, t: number, alpha = 1): void {
  g.fillStyle(tint(METAL.rose), alpha * 0.22); g.fillCircle(x, y, r * 1.8 + Math.sin(t * 9) * 1.5);
  const pts: Pt[] = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU, rr = r * (1 + 0.13 * Math.sin(a * 3 + t * 8) + 0.07 * Math.sin(a * 5 - t * 11));
    pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
  }
  g.fillStyle(tint(METAL.gore), alpha); fillPts(g, pts);
  g.fillStyle(tint(METAL.crimson), alpha); g.fillCircle(x, y, r * 0.76);
  g.fillStyle(tint(METAL.rose), alpha * 0.9); g.fillCircle(x - r * 0.12, y - r * 0.12, r * 0.42);
  g.fillStyle(tint(METAL.white), alpha * 0.9); g.fillEllipse(x - r * 0.32, y - r * 0.4, r * 0.42, r * 0.24);
  for (let i = 0; i < 4; i++) {
    const a = t * 4.4 + (i / 4) * TAU;
    g.fillStyle(tint(METAL.crimson), alpha); g.fillCircle(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.05, 1.9);
  }
}

/** Blood Letter: a barbed steel spear, `len` from the hand to the point. `stuck` runs blood down it. */
export function drawSpear(
  g: Phaser.GameObjects.Graphics, tint: MetalColorFn,
  x: number, y: number, ang: number, len: number, t: number, stuck: boolean, alpha = 1,
): void {
  const at = frame(x, y, ang);
  const head = 34;
  const neck = Math.max(4, len - head);
  g.lineStyle(6, tint(METAL.shadow), alpha); strokePts(g, [at(-20, 0), at(neck, 0)]);
  g.lineStyle(3.6, tint(METAL.iron), alpha); strokePts(g, [at(-20, 0), at(neck, 0)]);
  g.lineStyle(1.2, tint(METAL.chrome), alpha * 0.9); strokePts(g, [at(-20, -1), at(neck, -1)]);
  for (let d = 0; d < neck - 8; d += 22) {
    g.lineStyle(2, tint(METAL.brass), alpha);
    strokePts(g, [at(d, -2.6), at(d + 3, 2.6)]);
  }
  // Collar, with a knot of red cloth under the head.
  g.fillStyle(tint(METAL.brass), alpha); fillPts(g, [at(neck - 3, -4.6), at(neck + 4, -3.6), at(neck + 4, 3.6), at(neck - 3, 4.6)]);
  for (const s of [-1, 1]) {
    g.fillStyle(tint(METAL.crimson), alpha);
    fillPts(g, [at(neck - 2, 0), at(neck - 13, s * (7 + Math.sin(t * 9 + s) * 2)), at(neck - 19, s * (4 + Math.sin(t * 9 + s) * 3)), at(neck - 6, 0)]);
  }
  const L = neck + head;
  for (const [o, c] of [[1.6, METAL.shadow], [0, METAL.steel]] as const) {
    g.fillStyle(tint(c), alpha);
    fillPts(g, [at(neck + 3, -3 - o), at(neck + 9, -9 - o), at(L + o * 1.5, 0), at(neck + 9, 9 + o), at(neck + 3, 3 + o)]);
    for (const s of [-1, 1]) fillPts(g, [at(neck + 9, s * 8), at(neck - 4 - o, s * (13 + o)), at(neck + 3, s * 5)]);
  }
  g.fillStyle(tint(METAL.white), alpha * 0.85); fillPts(g, [at(neck + 9, -9), at(L, 0), at(neck + 9, -4.6)]);
  g.lineStyle(1.6, tint(METAL.crimson), alpha); strokePts(g, [at(neck + 6, 0), at(L - 4, 0)]);
  if (stuck) {
    g.fillStyle(tint(METAL.blood), alpha * 0.95); fillPts(g, [at(neck + 14, -6), at(L, 0), at(neck + 14, 6)]);
    for (let i = 0; i < 4; i++) {
      const p = (t * 1.3 + i / 4) % 1;
      const c = at(L - 8 - p * neck * 0.8, 0);
      bloodDrop(g, tint, c.x, c.y, ang + Math.PI, 2.6 * (1 - p * 0.5), METAL.crimson, alpha * (1 - p));
    }
  }
}
