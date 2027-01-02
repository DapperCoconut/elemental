import Phaser from 'phaser';
import { ArmHold, ArmPose, AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { oilMaster } from './mastery/Looks1';

/**
 * Shared drawing kit for everything Oil renders: the crude-and-machinery avatar (ball arms +
 * lamp eyes + a wellhead spout that becomes a locomotive's twin stacks once mastered), the
 * clinging Oily coating, the Drone Array lattice, and the one-shot effects and machine parts
 * every oil ability is built out of.
 *
 * The generic halves — the tween-backed animation runner and the character rig itself — live
 * in ElementVisuals.ts and are shared with the other elements. What stays here is what makes
 * oil oil: the viscous glob, the iridescent film, and the industrial hardware.
 *
 * Colours must come from the OIL palette below. Oil has no skin yet, but every
 * call still routes through the owner's `oilColor` mapper, so the day one lands it is a table
 * edit in SkinsKit rather than a sweep through this file.
 */

/** `(base) => displayed` — SkinsKit.oilColor bound to one owner. */
export type OilColorFn = ColorFn;

export type { ArmGesture, ArmHold } from './ElementVisuals';

export const OIL = {
  tar: 0x07050a,
  crude: 0x140d08,
  sludge: 0x2b1c0c,
  brown: 0x5a3a12,
  rust: 0x8a4f14,
  amber: 0xc47a2a,
  gold: 0xffaa00,
  flame: 0xff6600,
  ember: 0xff2200,
  violet: 0x7a4fd0,
  teal: 0x2fd6c0,
  steel: 0x555f6b,
  chrome: 0xb8c4d0,
  white: 0xffffff,
  /**
   * The helmet's olive and its shade band. Only ever used on the rig's one accessory — never on
   * an effect, which stays crude, flame and chrome.
   */
  olive: 0x4f5c2f,
  moss: 0x303c27,
} as const;

// ── Primitives ────────────────────────────────────────────────────────────

/**
 * A viscous glob of crude: a long thin filament at the root that necks in and then swells into
 * a heavy rounded head at the leading edge, bent sideways by `curve`. This is the primitive
 * every oil shape is built from — spatter, gushes, puddle rims, the coating's drips and the
 * avatar's wellhead all call it.
 *
 * It is neither a flame tongue nor a water ribbon. Fire is fat at the root and points away;
 * water beads at the head with a short tail. Oil is heavier than water and far more viscous,
 * so the tail is long and wire-thin and the head necks in sharply behind it — the pinch you
 * get watching syrup fall off a spoon.
 */
export function oilGlob(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number,
  angle: number, len: number, halfW: number,
  curve = 0,
): void {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const px = -sin, py = cos;
  const at = (f: number) => ({
    x: cx + cos * len * f + px * curve * f * f,
    y: cy + sin * len * f + py * curve * f * f,
  });

  const neck = at(0.52), shoulder = at(0.74), tip = at(1);
  const head = at(0.86);
  const wRoot = halfW * 0.14, wNeck = halfW * 0.26, wSh = halfW * 0.92;

  g.beginPath();
  g.moveTo(cx + px * wRoot, cy + py * wRoot);
  g.lineTo(neck.x + px * wNeck, neck.y + py * wNeck);
  g.lineTo(shoulder.x + px * wSh, shoulder.y + py * wSh);
  g.lineTo(tip.x, tip.y);
  g.lineTo(shoulder.x - px * wSh, shoulder.y - py * wSh);
  g.lineTo(neck.x - px * wNeck, neck.y - py * wNeck);
  g.lineTo(cx - px * wRoot, cy - py * wRoot);
  g.closePath();
  g.fillPath();

  // Rounded head, shoulder, neck and root. Without them the bare polygon reads as a dart;
  // crude only reads as a liquid once surface tension has balled the leading edge up.
  g.fillCircle(head.x, head.y, halfW);
  g.fillCircle(shoulder.x, shoulder.y, halfW * 0.86);
  g.fillCircle(neck.x, neck.y, halfW * 0.26);
  g.fillCircle(cx, cy, wRoot);
}

/**
 * Layered glob: opaque tar shell, crude body, and the iridescent film riding the head.
 *
 * The film is the whole point. Crude oil painted flat black is indistinguishable from shadow;
 * what makes a slick read as oil is the thin rainbow interference sheen sitting on its surface,
 * so every layered glob gets a violet-into-teal crescent offset to one flank of the head.
 */
export function oilGlobLayered(
  g: Phaser.GameObjects.Graphics,
  tint: OilColorFn,
  cx: number, cy: number,
  angle: number, len: number, halfW: number,
  curve: number, alpha: number,
): void {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const px = -sin, py = cos;

  g.fillStyle(tint(OIL.tar), alpha * 0.92);
  oilGlob(g, cx, cy, angle, len, halfW, curve);
  g.fillStyle(tint(OIL.crude), alpha * 0.95);
  oilGlob(g, cx, cy, angle, len * 0.94, halfW * 0.8, curve * 0.9);

  const f = 0.86;
  const hx = cx + cos * len * f + px * curve * f * f;
  const hy = cy + sin * len * f + py * curve * f * f;
  g.fillStyle(tint(OIL.violet), alpha * 0.5);
  g.fillCircle(hx - px * halfW * 0.32, hy - py * halfW * 0.32, halfW * 0.46);
  g.fillStyle(tint(OIL.teal), alpha * 0.55);
  g.fillCircle(
    hx - px * halfW * 0.44 - cos * halfW * 0.16,
    hy - py * halfW * 0.44 - sin * halfW * 0.16,
    halfW * 0.24,
  );
  g.fillStyle(tint(OIL.chrome), alpha * 0.5);
  g.fillCircle(
    hx - px * halfW * 0.5 + cos * halfW * 0.2,
    hy - py * halfW * 0.5 + sin * halfW * 0.2,
    halfW * 0.13,
  );
}

/** A tapered lick — the secondary shape burning crude needs, and only burning crude. */
function lick(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number,
  angle: number, len: number, halfW: number, curve: number,
): void {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const px = -sin, py = cos;
  const midX = cx + cos * len * 0.5 + px * curve * 0.35;
  const midY = cy + sin * len * 0.5 + py * curve * 0.35;
  g.beginPath();
  g.moveTo(cx + px * halfW, cy + py * halfW);
  g.lineTo(midX + px * halfW * 0.8, midY + py * halfW * 0.8);
  g.lineTo(cx + cos * len + px * curve, cy + sin * len + py * curve);
  g.lineTo(midX - px * halfW * 0.8, midY - py * halfW * 0.8);
  g.lineTo(cx - px * halfW, cy - py * halfW);
  g.closePath();
  g.fillPath();
  g.fillCircle(cx, cy, halfW);
  g.fillCircle(midX, midY, halfW * 0.7);
}

/**
 * Burning crude: a sooty red base under an orange body under a gold heart. Oil fire is dirtier
 * than fire's own flame — the outer shell is deliberately dark so ignited puddles still read
 * as oil that has caught rather than as somebody else's fireball.
 */
export function oilFlame(
  g: Phaser.GameObjects.Graphics,
  tint: OilColorFn,
  cx: number, cy: number,
  angle: number, len: number, halfW: number,
  curve: number, alpha: number,
): void {
  g.fillStyle(tint(OIL.sludge), alpha * 0.6);
  lick(g, cx, cy, angle, len * 1.05, halfW * 1.1, curve);
  g.fillStyle(tint(OIL.ember), alpha * 0.6);
  lick(g, cx, cy, angle, len, halfW, curve);
  g.fillStyle(tint(OIL.flame), alpha * 0.85);
  lick(g, cx, cy, angle, len * 0.72, halfW * 0.64, curve * 0.8);
  g.fillStyle(tint(OIL.gold), alpha * 0.9);
  lick(g, cx, cy, angle, len * 0.4, halfW * 0.34, curve * 0.5);
}

export interface OilExplosionOpts {
  /** Crude spatter flung outward. Defaults to radius/7. */
  spatter?: number;
  /** Rising smoke columns. Defaults to radius/22. */
  smoke?: number;
  /** Leave a fading slick on the ground. Default true. */
  slick?: boolean;
  /** Render depth of the fireball. Default 6. */
  depth?: number;
  /** Total life of the fireball in ms. Defaults to scale with radius. */
  duration?: number;
  /** Steel shrapnel (barrel staves, drone chassis) thrown out on top of the crude. */
  debris?: number;
}

export interface SpatterOpts {
  speed?: number;
  spread?: number;
  angle?: number;
  size?: number;
  life?: number;
  depth?: number;
  /** Pixels of gravity sag over the glob's life. Crude falls harder than water. */
  fall?: number;
  /** Draw the globs alight instead of as cold crude. */
  burning?: boolean;
}

// ── OilFx ─────────────────────────────────────────────────────────────────

/**
 * One-shot oil effects, plus the static painters for every piece of hardware the element puts
 * on the field. Cheap to construct — build one per owner and hand it that owner's mapper.
 */
export class OilFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: OilColorFn = (c) => c) {
    super(scene, tint);
  }

  /**
   * Expanding shockwave that thins as it grows. Stroked as a jittered polygon rather than a
   * true circle — a perfect ring reads as a UI element, a ragged one as a blast front.
   */
  ring(x: number, y: number, fromR: number, toR: number, color: number, duration: number, width = 5, depth = 6): void {
    const c = this.tint(color);
    // Segment count tracks the radius: a fixed count turns big blasts into visible polygons.
    const segs = Phaser.Math.Clamp(Math.round(toR / 3.5), 36, 110);
    const jitter = Array.from({ length: segs }, () => 0.93 + Math.random() * 0.14);
    this.anim(depth, duration, (g, t) => {
      const r = fromR + (toR - fromR) * easeOut(t);
      g.lineStyle(Math.max(0.5, width * (1 - t)), c, 0.9 * (1 - t * t));
      g.beginPath();
      for (let i = 0; i <= segs; i++) {
        const a = (i % segs) / segs * TAU;
        const rr = r * (1 + (jitter[i % segs] - 1) * (1 - t * 0.6));
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.strokePath();
    });
  }

  /** Blown-out ignition core — the first two frames of any real oil detonation. */
  flash(x: number, y: number, radius: number, depth = 7): void {
    this.flashIn(x, y, radius, OIL.white, OIL.gold, depth);
  }

  /**
   * A lingering slick left on the ground: ragged black blotches with a rainbow film drifting
   * across them. Deliberately blotchy — a solid disc reads as a bug, a ragged stain with a
   * sheen still crawling over it reads as spilled crude.
   */
  slick(x: number, y: number, radius: number, depth = 1): void {
    const blots = Array.from({ length: 7 }, () => {
      const a = Math.random() * TAU;
      const d = Math.random() * radius * 0.55;
      return {
        x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.75,
        r: radius * (0.3 + Math.random() * 0.45),
      };
    });
    this.anim(depth, 2600, (g, t) => {
      const a = (t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9);
      for (const b of blots) {
        g.fillStyle(this.tint(OIL.tar), 0.34 * a);
        g.fillEllipse(b.x, b.y, b.r * 2, b.r * 1.6);
        g.fillStyle(this.tint(OIL.crude), 0.22 * a);
        g.fillEllipse(b.x, b.y, b.r * 1.3, b.r * 1);
      }
      // Interference film crawling over the stain — the tell that it is oil, not a burn mark.
      for (let i = 0; i < 3; i++) {
        const p = t * 2.2 + i * 2.1;
        const d = radius * (0.15 + 0.4 * ((i + 1) / 4));
        const gx = x + Math.cos(p) * d, gy = y + Math.sin(p) * d * 0.7;
        g.fillStyle(this.tint(i % 2 ? OIL.violet : OIL.teal), 0.2 * a);
        g.fillEllipse(gx, gy, radius * 0.42, radius * 0.14);
      }
    });
  }

  /**
   * Flung crude. Each glob is drawn spanning where it *was* to where it *is*, so a fast throw
   * reads as streaks and a dying one settles into heavy round beads. Gravity sags the arc
   * harder than water's — crude is heavier and it lands rather than misting.
   */
  spatter(x: number, y: number, count: number, opts: SpatterOpts = {}): void {
    const speed = opts.speed ?? 130;
    const spread = opts.spread ?? Math.PI;
    const baseAngle = opts.angle ?? 0;
    const size = opts.size ?? 3.4;
    const life = opts.life ?? 540;
    const fall = opts.fall ?? 60;
    const depth = opts.depth ?? 6;
    const burning = opts.burning ?? false;

    const parts = Array.from({ length: count }, () => {
      const a = baseAngle + (Math.random() - 0.5) * spread * 2;
      const v = speed * (0.45 + Math.random() * 0.9);
      return {
        cos: Math.cos(a), sin: Math.sin(a), v,
        r: size * (0.5 + Math.random() * 0.9),
        lit: burning && Math.random() < 0.7,
        delay: Math.random() * 0.18,
      };
    });

    this.anim(depth, life, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const prev = Math.max(0, lt - 0.1);
        const secs = life / 1000;
        const ex = x + p.cos * p.v * easeOut(lt) * secs;
        const ey = y + p.sin * p.v * easeOut(lt) * secs + fall * lt * lt;
        const bx = x + p.cos * p.v * easeOut(prev) * secs;
        const by = y + p.sin * p.v * easeOut(prev) * secs + fall * prev * prev;
        const stretch = Math.hypot(ex - bx, ey - by);
        const fade = 1 - lt * lt;
        const ang = stretch > 0.4 ? Math.atan2(ey - by, ex - bx) : baseAngle;
        if (p.lit) {
          oilFlame(g, this.tint, bx, by, ang, stretch + p.r * 2, p.r * fade, 0, 0.85 * fade);
        } else {
          oilGlobLayered(g, this.tint, bx, by, ang, stretch + p.r * 1.8, p.r * fade, 0, 0.95 * fade);
        }
      }
    });
  }

  /**
   * Thick greasy smoke. Fatter, slower and darker than fire's — burning crude makes a column
   * of soot, and that column is half of what tells you an oil blast from any other blast.
   */
  smoke(x: number, y: number, count: number, radius: number, depth = 4): void {
    const puffs = Array.from({ length: count }, () => ({
      ox: (Math.random() - 0.5) * radius * 1.2,
      oy: (Math.random() - 0.5) * radius * 0.8,
      r: radius * (0.3 + Math.random() * 0.35),
      drift: (Math.random() - 0.5) * 26,
      lobes: Array.from({ length: 3 }, () => ({
        a: Math.random() * TAU, d: 0.3 + Math.random() * 0.4, s: 0.4 + Math.random() * 0.3,
      })),
      delay: Math.random() * 0.3,
    }));
    this.anim(depth, 1500, (g, t) => {
      for (const p of puffs) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const cx = x + p.ox + p.drift * lt;
        const cy = y + p.oy - 58 * lt;
        const rr = p.r * (0.6 + lt * 1.4);
        // Built out of overlapping lobes rather than one disc, so the column boils.
        g.fillStyle(this.tint(OIL.tar), 0.4 * (1 - lt));
        g.fillCircle(cx, cy, rr);
        for (const l of p.lobes) {
          g.fillCircle(cx + Math.cos(l.a) * rr * l.d, cy + Math.sin(l.a) * rr * l.d, rr * l.s);
        }
        g.fillStyle(this.tint(OIL.sludge), 0.18 * (1 - lt));
        g.fillCircle(cx, cy - rr * 0.2, rr * 0.6);
      }
    });
  }

  /**
   * Hard white machine sparks: short bright streaks flung off metal, fading in a few frames.
   * Half of Oil's kit is machinery, and nothing sells "that was a mechanism" like sparks.
   */
  sparks(
    x: number, y: number, count: number,
    opts: { speed?: number; spread?: number; angle?: number; life?: number; depth?: number; fall?: number } = {},
  ): void {
    const speed = opts.speed ?? 150;
    const spread = opts.spread ?? Math.PI;
    const baseAngle = opts.angle ?? 0;
    const life = opts.life ?? 340;
    const fall = opts.fall ?? 70;
    const depth = opts.depth ?? 7;
    const parts = Array.from({ length: count }, () => {
      const a = baseAngle + (Math.random() - 0.5) * spread * 2;
      return {
        cos: Math.cos(a), sin: Math.sin(a),
        v: speed * (0.4 + Math.random()),
        w: 1 + Math.random() * 1.4,
        hot: Math.random() < 0.5,
        delay: Math.random() * 0.2,
      };
    });
    this.anim(depth, life, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const prev = Math.max(0, lt - 0.16);
        const secs = life / 1000;
        const ex = x + p.cos * p.v * easeOut(lt) * secs, ey = y + p.sin * p.v * easeOut(lt) * secs + fall * lt * lt;
        const bx = x + p.cos * p.v * easeOut(prev) * secs, by = y + p.sin * p.v * easeOut(prev) * secs + fall * prev * prev;
        const fade = 1 - lt;
        g.lineStyle(p.w * fade, this.tint(p.hot ? OIL.white : OIL.gold), 0.95 * fade);
        g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.strokePath();
      }
    });
  }

  /**
   * The boiling body of an oil detonation: a black crude fireball with an orange heart burning
   * through it. Layered outside-in so the soot shell reads first and the fire shows through the
   * gaps, which is what a real fuel explosion looks like and what a plain fireball does not.
   */
  crudeBurst(x: number, y: number, radius: number, duration: number, depth = 6): void {
    const lobes = Array.from({ length: 10 }, (_, i) => ({
      ang: (i / 10) * TAU + Math.random() * 0.5,
      off: 0.25 + Math.random() * 0.42,
      r: 0.4 + Math.random() * 0.3,
      phase: Math.random() * TAU,
    }));
    this.anim(depth, duration, (g, t) => {
      const grow = 0.35 + easeOut(Math.min(1, t * 1.5)) * 0.8;
      const fade = t < 0.32 ? 1 : 1 - (t - 0.32) / 0.68;
      const wob = t * 9;

      const shell = [
        { c: OIL.ember, s: 1.06, a: 0.5 },
        { c: OIL.flame, s: 0.9, a: 0.72 },
        { c: OIL.gold, s: 0.6, a: 0.8 },
        { c: OIL.white, s: 0.26, a: 0.75 },
      ];
      for (const layer of shell) {
        g.fillStyle(this.tint(layer.c), layer.a * fade);
        g.fillCircle(x, y, radius * grow * layer.s);
        for (const l of lobes) {
          const lr = radius * grow * layer.s * l.r * (0.85 + Math.sin(wob + l.phase) * 0.16);
          const ld = radius * grow * layer.s * l.off;
          g.fillCircle(x + Math.cos(l.ang) * ld, y + Math.sin(l.ang) * ld, lr);
        }
      }
      // Soot cloaking the fireball from the outside in, so the blast dirties as it dies.
      const soot = easeIn(Math.min(1, t * 1.4));
      for (const l of lobes) {
        const lr = radius * grow * l.r * (0.9 + Math.sin(wob * 0.7 + l.phase) * 0.2);
        const ld = radius * grow * (l.off + 0.28) * (0.8 + soot * 0.5);
        g.fillStyle(this.tint(OIL.tar), 0.62 * soot * fade);
        g.fillCircle(x + Math.cos(l.ang) * ld, y + Math.sin(l.ang) * ld, lr);
      }
    });
  }

  /** Ignition flash + crude fireball + stacked shockwaves + spatter + shrapnel + smoke + slick. */
  explosion(x: number, y: number, radius: number, opts: OilExplosionOpts = {}): void {
    const globs = opts.spatter ?? Math.round(radius / 7);
    const smokeCount = opts.smoke ?? Math.round(radius / 22);
    const dur = opts.duration ?? Math.round(340 + radius * 1.6);
    const depth = opts.depth ?? 6;

    if (opts.slick !== false) this.slick(x, y, radius * 0.62);
    this.crudeBurst(x, y, radius * 0.78, dur, depth);
    this.flash(x, y, radius * 0.42, depth + 1);
    this.ring(x, y, radius * 0.2, radius * 1.12, OIL.gold, Math.round(dur * 0.7), 6, depth);
    this.scene.time.delayedCall(70, () => this.ring(x, y, radius * 0.15, radius * 1.35, OIL.flame, dur, 4, depth));
    this.scene.time.delayedCall(160, () => this.ring(x, y, radius * 0.1, radius * 1.55, OIL.sludge, dur, 3, depth));
    this.spatter(x, y, globs, {
      speed: radius * 2.3, size: 3.2 + radius / 45,
      life: Math.round(dur * 1.4), fall: radius * 1.1, burning: true, depth,
    });
    this.sparks(x, y, Math.max(4, Math.round(radius / 8)), { speed: radius * 2.6, life: 380, depth: depth + 1 });
    if (opts.debris) this.shrapnel(x, y, opts.debris, radius, depth);
    if (smokeCount > 0) this.smoke(x, y, smokeCount, radius * 0.9, depth - 2);
  }

  /** Torn steel thrown out of a blast: tumbling plates, not particles. */
  shrapnel(x: number, y: number, count: number, radius: number, depth = 6): void {
    const bits = Array.from({ length: count }, () => {
      const a = Math.random() * TAU;
      return {
        cos: Math.cos(a), sin: Math.sin(a),
        v: radius * (1.4 + Math.random() * 1.6),
        w: 3 + Math.random() * 4, h: 1.6 + Math.random() * 2.2,
        spin: (Math.random() - 0.5) * 22,
        rot: Math.random() * TAU,
      };
    });
    this.anim(depth, 620, (g, t) => {
      for (const b of bits) {
        const d = b.v * easeOut(t) * 0.62;
        const bx = x + b.cos * d, by = y + b.sin * d + radius * 1.1 * t * t;
        const rot = b.rot + b.spin * t;
        const fade = 1 - easeIn(t);
        const cs = Math.cos(rot), sn = Math.sin(rot);
        g.fillStyle(this.tint(OIL.steel), 0.9 * fade);
        g.beginPath();
        g.moveTo(bx + cs * b.w - sn * b.h, by + sn * b.w + cs * b.h);
        g.lineTo(bx - cs * b.w - sn * b.h, by - sn * b.w + cs * b.h);
        g.lineTo(bx - cs * b.w + sn * b.h, by - sn * b.w - cs * b.h);
        g.lineTo(bx + cs * b.w + sn * b.h, by + sn * b.w - cs * b.h);
        g.closePath(); g.fillPath();
        g.lineStyle(1, this.tint(OIL.chrome), 0.7 * fade);
        g.strokePath();
      }
    });
  }

  /**
   * A fired beam: outer bloom, gold body, white heart, plus a muzzle flare at the emitter and
   * a splash of sparks where it lands. Used by drone lasers, the shield generator's point
   * defence and the turret — every one of Oil's hitscan weapons goes through this.
   */
  beam(
    x1: number, y1: number, x2: number, y2: number,
    opts: { width?: number; color?: number; duration?: number; depth?: number; impact?: number } = {},
  ): void {
    const w = opts.width ?? 3;
    const c = opts.color ?? OIL.gold;
    const dur = opts.duration ?? 190;
    const depth = opts.depth ?? 8;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    this.anim(depth, dur, (g, t) => {
      const fade = 1 - easeIn(t);
      // The beam pinches from both ends as it dies rather than simply fading, so a burst of
      // them reads as discrete shots instead of one flickering sheet.
      const k = easeIn(t) * 0.18;
      const ax = x1 + (x2 - x1) * k, ay = y1 + (y2 - y1) * k;
      g.lineStyle(w * 3.2 * fade, this.tint(c), 0.22 * fade);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(x2, y2); g.strokePath();
      g.lineStyle(w * fade, this.tint(c), 0.85 * fade);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(x2, y2); g.strokePath();
      g.lineStyle(w * 0.42 * fade, this.tint(OIL.white), 0.95 * fade);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(x2, y2); g.strokePath();
      // Muzzle flare and impact bloom.
      g.fillStyle(this.tint(OIL.white), 0.8 * fade);
      g.fillCircle(x1, y1, w * 1.5 * fade);
      g.fillStyle(this.tint(c), 0.6 * fade);
      g.fillCircle(x2, y2, (opts.impact ?? w * 2.4) * (0.6 + easeOut(t) * 0.9) * fade);
      g.fillStyle(this.tint(OIL.white), 0.9 * fade * fade);
      g.fillCircle(x2, y2, (opts.impact ?? w * 2.4) * 0.4 * fade);
    });
    this.sparks(x2, y2, 3, { angle: ang + Math.PI, spread: 1.1, speed: 130, life: 280, depth: depth + 1 });
  }

  /** Recoil flare at a barrel — sells that something was actually fired rather than teleported. */
  /**
   * One shot of the arm laser: a needle-thin teal line, hot white core, that is gone in a tenth
   * of a second — rapid fire reads as a stutter of separate bolts, never a held beam. `heat`
   * pulls the colour toward flame as the gun runs hot.
   */
  armLaser(x1: number, y1: number, x2: number, y2: number, heat: number, hit: boolean, depth = 8): void {
    const k = Phaser.Math.Clamp((heat - 0.4) / 0.6, 0, 1);
    const a = Phaser.Display.Color.ValueToColor(OIL.teal);
    const b = Phaser.Display.Color.ValueToColor(OIL.flame);
    const mix = Phaser.Display.Color.Interpolate.ColorWithColor(a, b, 100, Math.round(k * 100));
    const col = Phaser.Display.Color.GetColor(mix.r, mix.g, mix.b);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    this.anim(depth, 110, (g, t) => {
      const fade = 1 - t;
      g.lineStyle(4.2 * fade, this.tint(col), 0.22 * fade);
      g.lineBetween(x1, y1, x2, y2);
      g.lineStyle(1.6 * fade, this.tint(col), 0.9 * fade);
      g.lineBetween(x1, y1, x2, y2);
      g.lineStyle(0.7, this.tint(OIL.white), 0.95 * fade);
      g.lineBetween(x1, y1, x2, y2);
      g.fillStyle(this.tint(OIL.white), 0.85 * fade);
      g.fillCircle(x1, y1, 2.6 * fade);
      g.fillStyle(this.tint(col), (hit ? 0.75 : 0.4) * fade);
      g.fillCircle(x2, y2, (hit ? 6 : 3.5) * (0.7 + t * 0.6));
    });
    if (hit) this.sparks(x2, y2, 2, { angle: ang + Math.PI, spread: 1.2, speed: 120, life: 200, depth: depth + 1 });
  }

  /**
   * The arm laser cooks off: the fins blow a ring of white-hot steam and the gun coughs sparks.
   * `blast` (Click+) adds a real fireball of radius `r` around the wearer.
   */
  overheat(x: number, y: number, ang: number, blast: boolean, r: number): void {
    this.sparks(x, y, 9, { angle: ang - Math.PI / 2, spread: 1.6, speed: 160, life: 360, fall: 60, depth: 9 });
    this.smoke(x, y, 4, 10, 9);
    this.ring(x, y, 4, 22, OIL.flame, 260, 2.4, 9);
    if (blast) {
      this.explosion(x, y, r, { debris: 6, smoke: 4 });
      this.ring(x, y, 10, r, OIL.ember, 340, 4, 8);
    }
  }

  muzzleFlash(x: number, y: number, angle: number, scale = 1, depth = 8): void {
    this.anim(depth, 140, (g, t) => {
      const fade = 1 - t;
      // Star-shaped flash: a long axis along the bore, two short flanks. A plain disc at the
      // muzzle reads as a bubble; the cross is what makes it read as a discharge.
      g.fillStyle(this.tint(OIL.gold), 0.85 * fade);
      lick(g, x, y, angle, 24 * scale * (0.6 + t * 0.9), 7 * scale * fade, 0);
      lick(g, x, y, angle + Math.PI * 0.62, 11 * scale * fade, 3.4 * scale * fade, 0);
      lick(g, x, y, angle - Math.PI * 0.62, 11 * scale * fade, 3.4 * scale * fade, 0);
      g.fillStyle(this.tint(OIL.white), 0.9 * fade);
      g.fillCircle(x, y, 5 * scale * (1 - t * 0.4));
    });
    this.sparks(x, y, 4, { angle, spread: 0.6, speed: 140, life: 260, depth });
    this.smoke(x, y, 1, 6 * scale, depth - 3);
  }

  /**
   * Pressurised crude leaving a nozzle: nested globs of unequal length that flap and re-roll
   * every tick, so a held stream churns instead of strobing one fixed triangle.
   */
  gush(x: number, y: number, angle: number, length: number, depth = 4): void {
    const jets = Array.from({ length: 4 }, (_, i) => ({
      off: (i - 1.5) * 0.14,
      len: length * (0.6 + Math.random() * 0.5),
      w: 9 + Math.random() * 7,
      curve: (Math.random() - 0.5) * 22,
    }));
    this.anim(depth, 200, (g, t) => {
      const grow = 0.55 + easeOut(t) * 0.55;
      const fade = 1 - easeIn(t);
      for (const j of jets) {
        oilGlobLayered(
          g, this.tint,
          x + Math.cos(angle + j.off) * 14, y + Math.sin(angle + j.off) * 14,
          angle + j.off, j.len * grow, j.w, j.curve * t, 0.85 * fade,
        );
      }
      g.fillStyle(this.tint(OIL.tar), 0.55 * fade);
      g.fillCircle(x + Math.cos(angle) * 16, y + Math.sin(angle) * 16, 9 * grow);
    });
  }

  /**
   * The streak left behind something dragged or ridden across the ground: a smeared crude
   * track with tread notches stamped into it, plus spatter kicked out of the back.
   */
  skid(x1: number, y1: number, x2: number, y2: number, depth = 3): void {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    const steps = Math.max(3, Math.round(dist / 22));
    this.anim(depth, 520, (g, t) => {
      const fade = 1 - t;
      for (let i = 0; i < steps; i++) {
        const f = i / (steps - 1 || 1);
        const px = x1 + (x2 - x1) * f, py = y1 + (y2 - y1) * f;
        // Track is fattest where the wheel bit hardest and drains off from the back forward.
        const local = Math.max(0, fade - f * 0.3);
        const r = (5 + (1 - f) * 10) * local;
        if (r <= 0) continue;
        g.fillStyle(this.tint(OIL.tar), 0.6 * local);
        g.fillEllipse(px, py, r * 2.4, r * 1.5);
        g.fillStyle(this.tint(i % 2 ? OIL.violet : OIL.teal), 0.16 * local);
        g.fillEllipse(px, py, r * 1.5, r * 0.7);
        // Tread notches stamped across the track.
        g.lineStyle(1.6 * local, this.tint(OIL.sludge), 0.5 * local);
        g.beginPath();
        g.moveTo(px + Math.cos(angle + Math.PI / 2) * r, py + Math.sin(angle + Math.PI / 2) * r);
        g.lineTo(px - Math.cos(angle + Math.PI / 2) * r, py - Math.sin(angle + Math.PI / 2) * r);
        g.strokePath();
      }
    });
    this.spatter(x1, y1, 7, { angle: angle + Math.PI, spread: 0.9, speed: 150, size: 3, life: 500, fall: 70, depth });
  }

  /**
   * Ground-hugging eruption: a ring of globs thrown out of a welling pool. Used where crude
   * bursts up out of something rather than detonating.
   */
  gusher(x: number, y: number, radius: number, petals = 10, depth = 4): void {
    const seeds = Array.from({ length: petals }, (_, i) => ({
      // Uneven lengths, staggered roots and per-petal delays: petals fired from one point at
      // one length read as a starburst, so every one of these is deliberately out of step.
      ang: (i / petals) * TAU + (Math.random() - 0.5) * 0.9,
      root: radius * (0.1 + Math.random() * 0.3),
      len: radius * (0.35 + Math.random() * 0.75),
      w: radius * (0.16 + Math.random() * 0.14),
      curve: (Math.random() - 0.5) * radius * 0.6,
      delay: Math.random() * 0.3,
    }));
    this.anim(depth, 480, (g, t) => {
      const pool = 1 - easeIn(t);
      g.fillStyle(this.tint(OIL.tar), 0.6 * pool);
      g.fillCircle(x, y, radius * 0.45 * easeOut(t));
      g.fillStyle(this.tint(OIL.violet), 0.2 * pool);
      g.fillCircle(x, y, radius * 0.3 * easeOut(t));
      for (const s of seeds) {
        const lt = Math.max(0, (t - s.delay) / (1 - s.delay));
        const grow = easeOut(lt);
        const fade = 1 - easeIn(lt);
        oilGlobLayered(
          g, this.tint,
          x + Math.cos(s.ang) * s.root * grow, y + Math.sin(s.ang) * s.root * grow,
          s.ang, s.len * grow, s.w * (1 - lt * 0.4), s.curve * lt, 0.9 * fade,
        );
      }
    });
    this.ring(x, y, radius * 0.15, radius, OIL.amber, 400, 4, depth);
  }

  /**
   * Pressure building in a vessel: hex containment plates squeezing shut around a core while
   * crude is drawn in off the rim. `follow` lets it track a moving caster during a channel.
   */
  channelPressure(
    x: number, y: number, radius: number, duration: number,
    follow?: () => { x: number; y: number } | null,
    depth = 6,
  ): void {
    const streaks = Array.from({ length: 12 }, (_, i) => ({
      ang: (i / 12) * TAU,
      spin: 1.4 + Math.random() * 1.4,
      phase: Math.random(),
      len: 0.3 + Math.random() * 0.3,
    }));
    this.anim(depth, duration, (g, t) => {
      const pos = follow?.() ?? null;
      const cx = pos ? pos.x : x;
      const cy = pos ? pos.y : y;
      const pulse = 0.85 + Math.sin(t * 32) * 0.15;

      for (const s of streaks) {
        const lt = (t * (1 + s.phase) + s.phase) % 1;
        const r = radius * (1 - easeIn(lt));
        const a = s.ang + t * s.spin * TAU;
        g.fillStyle(this.tint(OIL.crude), 0.85 * (1 - lt * 0.5));
        oilGlob(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r, a + Math.PI, r * s.len, 2.8 * (1 - lt));
      }

      // Compressing core: crude under pressure heating from black to gold.
      const cr = radius * (0.08 + easeIn(t) * 0.34) * pulse;
      g.fillStyle(this.tint(OIL.tar), 0.85);
      g.fillCircle(cx, cy, cr * 1.5);
      g.fillStyle(this.tint(OIL.rust), 0.6 + 0.3 * easeIn(t));
      g.fillCircle(cx, cy, cr);
      g.fillStyle(this.tint(OIL.gold), 0.9 * easeIn(t));
      g.fillCircle(cx, cy, cr * 0.55);
      g.fillStyle(this.tint(OIL.white), 0.9 * easeIn(t) * easeIn(t));
      g.fillCircle(cx, cy, cr * 0.24);

      // Six containment plates closing in, each drawn as a short arc segment of a hex.
      const rr = radius * (1 - easeIn(t) * 0.55) * pulse;
      g.lineStyle(3, this.tint(OIL.chrome), 0.4 + 0.45 * easeIn(t));
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * TAU + t * 1.2 + 0.14;
        const a1 = ((i + 1) / 6) * TAU + t * 1.2 - 0.14;
        g.beginPath();
        g.moveTo(cx + Math.cos(a0) * rr, cy + Math.sin(a0) * rr);
        g.lineTo(cx + Math.cos(a1) * rr, cy + Math.sin(a1) * rr);
        g.strokePath();
      }
    });
  }

  /**
   * Column of burning crude punching upward — the vertical half of a very big blast. Kept to
   * a few broad licks under a rolling soot cap; thin ones read as scratches over the fireball.
   */
  oilPillar(x: number, y: number, radius: number, height: number, depth = 7): void {
    const licks = Array.from({ length: 4 }, (_, i) => ({
      ox: (i - 1.5) * radius * 0.42,
      h: height * (0.7 + Math.random() * 0.4),
      w: radius * (0.44 + Math.random() * 0.22),
      sway: (Math.random() - 0.5) * radius * 0.4,
      phase: Math.random() * TAU,
      delay: i * 0.05,
    }));
    this.anim(depth, 820, (g, t) => {
      const fade = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
      g.fillStyle(this.tint(OIL.gold), 0.5 * fade);
      g.fillEllipse(x, y, radius * 1.5, radius * 0.7);
      for (const l of licks) {
        const rise = easeOut(Math.max(0, (t - l.delay) / (1 - l.delay)));
        oilFlame(
          g, this.tint, x + l.ox, y + radius * 0.2,
          -Math.PI / 2, l.h * rise, l.w * (1 - t * 0.35),
          l.sway * rise + Math.sin(t * 8 + l.phase) * 8, 0.85 * fade,
        );
      }
      // Soot cap rolling off the top — the mushroom every fuel fire makes.
      if (t > 0.25) {
        const cap = (t - 0.25) / 0.75;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU + t * 1.6;
          g.fillStyle(this.tint(OIL.tar), 0.42 * fade);
          g.fillCircle(
            x + Math.cos(a) * radius * (0.5 + cap * 1.9),
            y - height * (0.85 + cap * 0.3) + Math.sin(a) * radius * 0.4,
            radius * (0.5 + cap * 0.5),
          );
        }
      }
    });
    this.spatter(x, y - height * 0.4, 8, {
      speed: radius * 1.3, spread: 0.9, angle: -Math.PI / 2,
      size: 4, life: 850, fall: height * 0.9, burning: true, depth,
    });
  }

  // ── Static hardware painters ────────────────────────────────────────────
  // Everything below paints into a caller-owned Graphics so the kit can repaint every drone,
  // barrel and puddle it owns in one pass per frame rather than spawning an animation each.

  /**
   * A living pool of crude: wobbling rim, iridescent film crawling across the surface, and
   * bubbles welling up and popping. The ignited variant burns from the rim inward with a soot
   * haze over it, so "this one is alight" is legible from across the arena.
   */
  static drawPuddle(
    g: Phaser.GameObjects.Graphics, tint: OilColorFn,
    x: number, y: number, radius: number, t: number, alpha: number, seed: number, ignited: boolean,
    green = false,
  ): void {
    const segs = Phaser.Math.Clamp(Math.round(radius / 2.2), 22, 60);
    const rim = (rr: number, wob: number) => {
      g.beginPath();
      for (let i = 0; i <= segs; i++) {
        const a = (i % segs) / segs * TAU;
        // Two out-of-phase lobes: a true circle reads as a UI decal, not a spill.
        const r = rr * (1 + Math.sin(a * 3 + t * 0.9 + seed) * wob + Math.sin(a * 5 - t * 0.6 + seed) * wob * 0.6);
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
    };

    g.fillStyle(tint(OIL.tar), 0.85 * alpha);
    rim(radius, 0.06); g.fillPath();
    g.fillStyle(tint(OIL.crude), 0.9 * alpha);
    rim(radius * 0.84, 0.07); g.fillPath();

    // Interference film. Three slow bands on different orbits — this is the whole reason a
    // black disc on a dark floor still reads as oil rather than as a hole.
    for (let i = 0; i < 3; i++) {
      const a = t * (0.35 + i * 0.18) + seed + i * 2.1;
      const d = radius * (0.16 + 0.4 * ((i + 1) / 4));
      const gx = x + Math.cos(a) * d, gy = y + Math.sin(a) * d * 0.8;
      g.fillStyle(tint(i === 1 ? OIL.teal : OIL.violet), 0.24 * alpha);
      g.fillEllipse(gx, gy, radius * 0.5, radius * 0.16);
      g.fillStyle(tint(i === 1 ? OIL.violet : OIL.teal), 0.14 * alpha);
      g.fillEllipse(gx, gy + radius * 0.06, radius * 0.34, radius * 0.09);
    }

    // Bubbles welling up and popping on a per-bubble loop.
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.5 + i * 0.37 + seed) % 1;
      const ba = seed * 3 + i * 2.4;
      const bd = radius * (0.2 + (i / 3) * 0.5);
      const bx = x + Math.cos(ba) * bd, by = y + Math.sin(ba) * bd * 0.8;
      const br = radius * 0.1 * Math.sin(p * Math.PI);
      if (br <= 0.2) continue;
      g.fillStyle(tint(OIL.sludge), 0.7 * alpha);
      g.fillCircle(bx, by, br);
      g.fillStyle(tint(OIL.chrome), 0.35 * alpha);
      g.fillCircle(bx - br * 0.3, by - br * 0.3, br * 0.3);
    }

    if (green) {
      // Medi-shot: a green film spreading through the crude, with a pale cross glinting in it.
      g.fillStyle(0x2f9a4a, 0.34 * alpha);
      rim(radius * 0.8, 0.08); g.fillPath();
      g.fillStyle(0x88ee99, (0.16 + 0.08 * Math.sin(t * 2.4 + seed)) * alpha);
      g.fillEllipse(x, y, radius * 0.9, radius * 0.4);
      const k = radius * 0.16;
      g.fillStyle(0xccffd4, (0.45 + 0.2 * Math.sin(t * 3 + seed)) * alpha);
      g.fillRect(x - k * 0.3, y - k, k * 0.6, k * 2);
      g.fillRect(x - k, y - k * 0.3, k * 2, k * 0.6);
    }

    if (!ignited) {
      g.lineStyle(1.5, tint(green ? 0x2f9a4a : OIL.sludge), 0.5 * alpha);
      rim(radius * 0.97, 0.06); g.strokePath();
      return;
    }

    // Alight: licks around the rim, a hot bed underneath, and soot drifting off the top.
    g.fillStyle(tint(OIL.ember), 0.28 * alpha);
    g.fillCircle(x, y, radius * 0.9);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + t * 0.5;
      const wob = Math.sin(t * (3 + i * 0.4) + i);
      oilFlame(
        g, tint,
        x + Math.cos(a) * radius * 0.62, y + Math.sin(a) * radius * 0.62,
        a, radius * (0.34 + wob * 0.14), radius * 0.15, wob * radius * 0.2, 0.85 * alpha,
      );
    }
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.35 + i * 0.33) % 1;
      g.fillStyle(tint(OIL.tar), 0.3 * (1 - p) * alpha);
      g.fillCircle(x + Math.sin(t + i * 2) * radius * 0.3, y - p * radius * 1.3, radius * (0.2 + p * 0.35));
    }
  }

  /**
   * A quadcopter drone drawn in its own local space (centre at 0,0) so the owning Graphics can
   * be tweened and read for position exactly as the old plain circle was. Rotors blur, the
   * chassis carries a lens that looks along `aim`, and the magazine lights count remaining
   * shots — the ammo state used to be a colour swap nobody could read at speed.
   */
  static drawDrone(
    g: Phaser.GameObjects.Graphics, tint: OilColorFn,
    aim: number, spin: number, shots: number, maxShots: number,
    scale: number, overcharged: boolean,
  ): void {
    const s = scale;
    const shell = overcharged ? OIL.teal : OIL.steel;
    const lamp = overcharged ? OIL.white : shots > 0 ? OIL.gold : OIL.rust;

    // Under-glow, so a dark chassis still reads over a dark floor.
    g.fillStyle(tint(lamp), 0.16);
    g.fillCircle(0, 0, 13 * s);

    // Four rotor booms and their blurred discs.
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i / 4) * TAU;
      const bx = Math.cos(a) * 9 * s, by = Math.sin(a) * 9 * s;
      g.lineStyle(2.4 * s, tint(OIL.crude), 0.95);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(bx, by); g.strokePath();
      g.fillStyle(tint(shell), 0.9);
      g.fillCircle(bx, by, 2.6 * s);
      // Blur disc plus two visible blades caught mid-rotation.
      g.fillStyle(tint(OIL.chrome), 0.16);
      g.fillCircle(bx, by, 5.4 * s);
      const r = spin * (i % 2 ? -1 : 1);
      g.lineStyle(1.2 * s, tint(OIL.chrome), 0.55);
      g.beginPath();
      g.moveTo(bx + Math.cos(r) * 5.2 * s, by + Math.sin(r) * 5.2 * s);
      g.lineTo(bx - Math.cos(r) * 5.2 * s, by - Math.sin(r) * 5.2 * s);
      g.strokePath();
    }

    // Chassis.
    g.fillStyle(tint(OIL.crude), 1);
    g.fillCircle(0, 0, 6.2 * s);
    g.lineStyle(1.4 * s, tint(shell), 0.95);
    g.strokeCircle(0, 0, 6.2 * s);
    g.fillStyle(tint(OIL.tar), 1);
    g.fillCircle(0, 0, 4.2 * s);

    // Camera lens on a short stalk, pointing where the drone is aiming.
    const lx = Math.cos(aim) * 5.4 * s, ly = Math.sin(aim) * 5.4 * s;
    g.fillStyle(tint(lamp), 0.9);
    g.fillCircle(lx, ly, 2.6 * s);
    g.fillStyle(tint(OIL.white), 0.9);
    g.fillCircle(lx - 0.7 * s, ly - 0.7 * s, 1 * s);

    // Magazine lights: one pip per remaining shot, dark ones for spent rounds.
    for (let i = 0; i < maxShots; i++) {
      const a = -Math.PI / 2 + (i - (maxShots - 1) / 2) * 0.42;
      const px = Math.cos(a) * 3.1 * s, py = Math.sin(a) * 3.1 * s;
      g.fillStyle(tint(i < shots ? OIL.gold : OIL.sludge), i < shots ? 0.95 : 0.7);
      g.fillCircle(px, py, 0.9 * s);
    }

    if (overcharged) {
      // Containment arcs jumping across the shell while it is overcharged.
      g.lineStyle(1.4 * s, tint(OIL.white), 0.7);
      for (let i = 0; i < 3; i++) {
        const a0 = spin * 1.7 + i * 2.1;
        g.beginPath();
        g.moveTo(Math.cos(a0) * 7 * s, Math.sin(a0) * 7 * s);
        g.lineTo(Math.cos(a0 + 1.1) * 10 * s, Math.sin(a0 + 1.1) * 10 * s);
        g.lineTo(Math.cos(a0 + 1.8) * 7.5 * s, Math.sin(a0 + 1.8) * 7.5 * s);
        g.strokePath();
      }
    }
  }

  /**
   * Gasoline perk (divine): the hardware bolted onto a special airframe, drawn on top of the
   * standard drone in the same local space. Each one is the tool it actually uses — a case of
   * medicine, a ram, a bomb rack, a gold star — so a glance at the orbit says what is up there.
   */
  static drawDroneBadge(
    g: Phaser.GameObjects.Graphics, tint: OilColorFn,
    kind: 'med' | 'bash' | 'blast' | 'prime' | 'medi' | 'rocket', spin: number,
  ): void {
    if (kind === 'medi') {
      // Drone Fleet medic: a green-crossed canister under the chassis and a green halo lamp.
      g.lineStyle(1.4, 0x66dd66, 0.5 + 0.3 * Math.sin(spin * 0.3));
      g.strokeCircle(0, 0, 11);
      g.fillStyle(tint(OIL.white), 0.95);
      g.fillRoundedRect(-4.2, 2.4, 8.4, 6.2, 1.6);
      g.fillStyle(0x33bb55, 0.95);
      g.fillRect(-0.9, 3.4, 1.8, 4.2);
      g.fillRect(-3, 4.6, 6, 1.8);
      return;
    }
    if (kind === 'rocket') {
      // Two rocket pods slung either side, red noses forward.
      for (const side of [-1, 1]) {
        g.fillStyle(tint(OIL.steel), 0.95);
        g.fillRect(side * 7 - 1.8, -5, 3.6, 10);
        g.fillStyle(tint(OIL.ember), 0.95);
        g.fillTriangle(side * 7 - 1.8, -5, side * 7 + 1.8, -5, side * 7, -8.4);
        g.fillStyle(tint(OIL.flame), 0.6);
        g.fillCircle(side * 7, 5.6, 1.4);
      }
      return;
    }
    if (kind === 'med') {
      // A white case slung under the chassis with a red cross on it.
      g.fillStyle(tint(OIL.white), 0.95);
      g.fillRect(-4.4, 2.6, 8.8, 6.2);
      g.fillStyle(tint(OIL.ember), 0.95);
      g.fillRect(-0.9, 3.6, 1.8, 4.2);
      g.fillRect(-3, 4.8, 6, 1.8);
      g.lineStyle(1, tint(OIL.steel), 0.9);
      g.strokeRect(-4.4, 2.6, 8.8, 6.2);
      return;
    }
    if (kind === 'bash') {
      // A blunt steel ram out the nose, braced back to the chassis.
      const a = spin * 0.4;
      g.fillStyle(tint(OIL.chrome), 0.95);
      g.fillCircle(Math.cos(a) * 10, Math.sin(a) * 10, 3.4);
      g.lineStyle(2.4, tint(OIL.steel), 0.95);
      g.beginPath();
      g.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
      g.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
      g.strokePath();
      return;
    }
    if (kind === 'blast') {
      // Two bombs on a rack, nose down.
      for (const side of [-1, 1]) {
        g.fillStyle(tint(OIL.tar), 0.95);
        g.fillCircle(side * 4.6, 4.4, 2.8);
        g.fillStyle(tint(OIL.ember), 0.9);
        g.fillCircle(side * 4.6, 2.2, 1.1);
      }
      g.lineStyle(1.2, tint(OIL.steel), 0.9);
      g.lineBetween(-4.6, 2.4, 4.6, 2.4);
      return;
    }
    // Prime: a gold star riding above the chassis, turning with the rotors.
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 5.4 : 2.4;
      const a = -Math.PI / 2 + (i / 10) * TAU + spin * 0.25;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r - 9 });
    }
    g.fillStyle(tint(OIL.gold), 0.95);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.closePath();
    g.fillPath();
  }

  /** One Blast-Drone bomb in flight, drawn in local space and tumbled by its own rotation. */
  static drawBomb(g: Phaser.GameObjects.Graphics, tint: OilColorFn): void {
    g.fillStyle(tint(OIL.tar), 1);
    g.fillCircle(0, 0, 5.4);
    g.fillStyle(tint(OIL.steel), 0.9);
    g.fillRect(-1.2, -8.4, 2.4, 4);
    g.fillStyle(tint(OIL.ember), 0.95);
    g.fillCircle(0, -9.2, 1.8);
    g.lineStyle(1.2, tint(OIL.chrome), 0.6);
    g.strokeCircle(0, 0, 5.4);
  }

  /**
   * A steel drum rolling on its side, drawn in local space with its axis across the direction
   * of travel. Staves scroll with `roll`, so the barrel visibly turns as it crosses the arena
   * rather than sliding — the single thing the old flat circle could not say.
   */
  static drawBarrel(
    g: Phaser.GameObjects.Graphics, tint: OilColorFn,
    roll: number, alpha: number, hot: boolean,
  ): void {
    const L = 21, W = 14;

    g.fillStyle(tint(OIL.tar), 0.35 * alpha);
    g.fillEllipse(2, 3, L * 2.2, W * 2.3);

    // Drum body — slightly barrelled, so the silhouette isn't a plain box.
    g.fillStyle(tint(OIL.crude), alpha);
    g.fillEllipse(0, 0, L * 2, W * 2.2);
    g.fillStyle(tint(OIL.sludge), alpha);
    g.fillRect(-L, -W, L * 2, W * 2);
    g.fillStyle(tint(OIL.crude), alpha);
    g.fillEllipse(-L, 0, 9, W * 2);
    g.fillStyle(tint(OIL.tar), alpha);
    g.fillEllipse(L, 0, 9, W * 2);

    // Staves scrolling along the roll axis.
    for (let i = 0; i < 7; i++) {
      const sx = (((roll * 7 + i * 6.4) % (L * 2)) + L * 2) % (L * 2) - L;
      const shade = 0.25 + 0.35 * (0.5 + 0.5 * Math.cos((sx / L) * Math.PI));
      g.lineStyle(1.6, tint(OIL.tar), shade * alpha);
      g.beginPath(); g.moveTo(sx, -W * 0.94); g.lineTo(sx, W * 0.94); g.strokePath();
    }

    // Two chrome hoops and a hazard band.
    for (const hx of [-L * 0.5, L * 0.5]) {
      g.lineStyle(3, tint(OIL.chrome), 0.75 * alpha);
      g.beginPath(); g.moveTo(hx, -W); g.lineTo(hx, W); g.strokePath();
    }
    g.fillStyle(tint(hot ? OIL.flame : OIL.gold), 0.9 * alpha);
    g.fillRect(-3, -W, 6, W * 2);
    g.fillStyle(tint(OIL.tar), 0.85 * alpha);
    for (let i = 0; i < 4; i++) g.fillRect(-3, -W + i * (W / 2) + 1, 6, 3);

    // Bung cap and the specular band along the top of the drum.
    g.fillStyle(tint(OIL.chrome), 0.85 * alpha);
    g.fillCircle(-L * 0.72, -W * 0.42, 2.6);
    g.fillStyle(tint(OIL.chrome), 0.28 * alpha);
    g.fillEllipse(0, -W * 0.58, L * 1.6, 3.4);

    if (hot) {
      g.fillStyle(tint(OIL.flame), 0.3 * alpha);
      g.fillEllipse(0, 0, L * 2.6, W * 2.8);
    }
  }

  /**
   * Coal: a faceted lump with a heart still glowing. Drawn in local space; `seed` keeps each
   * lump's facets fixed so a field of them doesn't boil.
   */
  static drawCoal(g: Phaser.GameObjects.Graphics, tint: OilColorFn, t: number, seed: number): void {
    const glow = 0.55 + 0.45 * Math.sin(t * 3 + seed);
    g.fillStyle(tint(OIL.gold), 0.22 * glow);
    g.fillCircle(0, 0, 13);
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + seed;
      const r = 7 + ((Math.sin(seed * 9 + i * 4.3) + 1) / 2) * 3.4;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    g.fillStyle(tint(OIL.tar), 1);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
    g.closePath(); g.fillPath();
    // Lit top facet and the ember cracks running through it.
    g.fillStyle(tint(OIL.steel), 0.5);
    g.beginPath();
    g.moveTo(pts[5].x, pts[5].y); g.lineTo(pts[6].x, pts[6].y); g.lineTo(pts[0].x, pts[0].y);
    g.closePath(); g.fillPath();
    g.lineStyle(1.6, tint(OIL.flame), 0.6 + 0.35 * glow);
    g.beginPath();
    g.moveTo(-5, 2); g.lineTo(-1, -1); g.lineTo(2, 3); g.lineTo(6, 0);
    g.strokePath();
    g.fillStyle(tint(OIL.gold), 0.85 * glow);
    g.fillCircle(-1, -1, 1.6);
  }

  /**
   * The Shield Generator: a hexagonal steel plinth with a counter-rotating rotor and a lens
   * whose brightness tracks the charge left. Scrap picked up by the F+ upgrade builds as grime
   * over the plinth, so a filthy generator is visibly a well-used one.
   */
  static drawGenerator(
    g: Phaser.GameObjects.Graphics, tint: OilColorFn,
    x: number, y: number, t: number, charged: boolean, scrap: number, chargeRatio: number, fieldR: number,
  ): void {
    const grime = Math.min(1, scrap / 10);
    const lit = charged ? OIL.teal : OIL.steel;

    if (charged) {
      // Field dome: a hex lattice fading outward, pulsing with the charge remaining.
      const pulse = 0.75 + 0.25 * Math.sin(t * 4);
      g.fillStyle(tint(OIL.teal), 0.05 * pulse);
      g.fillCircle(x, y, fieldR);
      g.lineStyle(1, tint(OIL.teal), (0.1 + 0.2 * chargeRatio) * pulse);
      for (let r = fieldR * 0.35; r <= fieldR; r += fieldR * 0.32) {
        g.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = (i / 6) * TAU + t * 0.25;
          const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.strokePath();
      }
      g.lineStyle(2, tint(OIL.teal), 0.3 + 0.35 * chargeRatio);
      g.strokeCircle(x, y, fieldR);
    }

    // Plinth: hexagonal plate with bolts at the corners.
    const R = 18;
    const hex = (rr: number, rot: number) => {
      g.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * TAU + rot;
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath();
    };
    g.fillStyle(tint(OIL.tar), 0.5);
    g.fillEllipse(x + 2, y + 4, R * 2.2, R * 1.4);
    g.fillStyle(tint(OIL.steel), 0.95 - grime * 0.5);
    hex(R, -Math.PI / 6); g.fillPath();
    g.lineStyle(2.5, tint(lit), 0.95);
    hex(R, -Math.PI / 6); g.strokePath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU - Math.PI / 6;
      g.fillStyle(tint(OIL.chrome), 0.8 - grime * 0.5);
      g.fillCircle(x + Math.cos(a) * R * 0.78, y + Math.sin(a) * R * 0.78, 1.8);
    }

    // Rotor spinning inside the plinth, faster while charged.
    g.lineStyle(2, tint(lit), 0.85);
    hex(R * 0.6, t * (charged ? 1.8 : 0.3)); g.strokePath();

    // Lens.
    const glow = charged ? 0.5 + 0.5 * chargeRatio : 0.18;
    g.fillStyle(tint(lit), 0.35 * glow + 0.15);
    g.fillCircle(x, y, 9);
    g.fillStyle(tint(charged ? OIL.chrome : OIL.crude), 0.9);
    g.fillCircle(x, y, 6);
    g.fillStyle(tint(charged ? OIL.white : OIL.sludge), glow);
    g.fillCircle(x, y, 3.4);

    // Grime: crude blotches building over the plate as the generator eats projectiles.
    if (grime > 0) {
      for (let i = 0; i < 5; i++) {
        const a = i * 2.3;
        g.fillStyle(tint(OIL.tar), 0.5 * grime);
        g.fillEllipse(x + Math.cos(a) * R * 0.5, y + Math.sin(a) * R * 0.5, R * 0.5 * grime + 3, R * 0.34 * grime + 2);
      }
    }
  }

  /**
   * The mastery Turret: an armoured pintle with twin barrels tracking the aim, a recoil kick
   * fed from `heat`, and a framed health bar. Barrels glow as sustained fire heats them, so a
   * turret that has been hosing down the arena looks like one.
   */
  static drawTurret(
    g: Phaser.GameObjects.Graphics, tint: OilColorFn,
    x: number, y: number, radius: number, aim: number, hpRatio: number, mounted: boolean,
    heat: number, recoil: number,
  ): void {
    const shell = mounted ? OIL.teal : OIL.steel;

    g.fillStyle(tint(OIL.tar), 0.55);
    g.fillEllipse(x + 2, y + 5, radius * 2.4, radius * 1.5);

    // Base plate with bolt heads.
    g.fillStyle(tint(OIL.crude), 0.98);
    g.fillCircle(x, y, radius);
    g.lineStyle(3, tint(shell), 0.95);
    g.strokeCircle(x, y, radius);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.fillStyle(tint(OIL.chrome), 0.65);
      g.fillCircle(x + Math.cos(a) * (radius - 4), y + Math.sin(a) * (radius - 4), 1.7);
    }

    // Turret head, offset back along the aim by the recoil.
    const kick = recoil * 4;
    const hx = x - Math.cos(aim) * kick, hy = y - Math.sin(aim) * kick;
    g.fillStyle(tint(OIL.steel), 0.95);
    g.fillCircle(hx, hy, radius * 0.62);
    g.fillStyle(tint(OIL.crude), 0.95);
    g.fillCircle(hx, hy, radius * 0.42);

    // Twin barrels, with the heat glow riding their muzzles.
    const px = -Math.sin(aim), py = Math.cos(aim);
    for (const s of [1, -1]) {
      const rx = hx + px * s * 5, ry = hy + py * s * 5;
      const mx = rx + Math.cos(aim) * (radius + 15), my = ry + Math.sin(aim) * (radius + 15);
      g.lineStyle(5.5, tint(OIL.crude), 1);
      g.beginPath(); g.moveTo(rx, ry); g.lineTo(mx, my); g.strokePath();
      g.lineStyle(2, tint(shell), 0.9);
      g.beginPath(); g.moveTo(rx, ry); g.lineTo(mx, my); g.strokePath();
      if (heat > 0.02) {
        g.fillStyle(tint(OIL.flame), 0.45 * heat);
        g.fillCircle(mx, my, 5 * heat + 2);
        g.fillStyle(tint(OIL.gold), 0.7 * heat);
        g.fillCircle(mx, my, 2.6 * heat + 1);
      }
    }
    // Ammo feed running back off the head.
    g.lineStyle(3, tint(OIL.sludge), 0.9);
    g.beginPath();
    g.moveTo(hx, hy);
    g.lineTo(hx - Math.cos(aim) * (radius + 6), hy - Math.sin(aim) * (radius + 6));
    g.strokePath();

    // Health bar in a steel frame.
    const barW = radius * 2;
    const barY = y - radius - 12;
    g.fillStyle(tint(OIL.tar), 0.85);
    g.fillRect(x - barW / 2 - 1, barY - 1, barW + 2, 7);
    g.fillStyle(hpRatio > 0.35 ? 0x44dd66 : 0xdd4444, 0.95);
    g.fillRect(x - barW / 2, barY, barW * Math.max(0, hpRatio), 5);
    g.lineStyle(1, tint(OIL.chrome), 0.6);
    g.strokeRect(x - barW / 2 - 1, barY - 1, barW + 2, 7);
  }

  /**
   * One car of the train. `lead` draws the locomotive — boiler, stack, headlamp and cowcatcher;
   * otherwise a hopper wagon. Both sit on visible wheels and carry a coupling stub, so the
   * chain of segments reads as a train instead of a string of beads.
   */
  static drawTrainCar(
    g: Phaser.GameObjects.Graphics, tint: OilColorFn,
    x: number, y: number, angle: number, t: number, lead: boolean, overload: boolean, index: number,
  ): void {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const px = -sin, py = cos;
    const at = (f: number, s: number) => ({ x: x + cos * f + px * s, y: y + sin * f + py * s });
    const body = overload ? OIL.rust : OIL.sludge;
    const trim = overload ? OIL.flame : OIL.chrome;
    // The locomotive has to cover the radius-22 fighter body it is drawn over, or the sprite
    // pokes out from behind its own train.
    const L = lead ? 23 : 15, W = lead ? 16 : 11;

    g.fillStyle(tint(OIL.tar), 0.45);
    g.fillEllipse(x + 2, y + 4, L * 2.2, W * 2.2);

    // Wheels first, so the chassis sits on top of them.
    for (const f of [-L * 0.55, L * 0.55]) {
      for (const s of [-1, 1]) {
        const w = at(f, s * (W - 1));
        g.fillStyle(tint(OIL.tar), 1);
        g.fillCircle(w.x, w.y, 3.4);
        g.lineStyle(1.4, tint(trim), 0.8);
        // Spoke caught mid-rotation, so the wheels visibly turn.
        const r = t * 9 + index;
        g.beginPath();
        g.moveTo(w.x + Math.cos(r) * 3, w.y + Math.sin(r) * 3);
        g.lineTo(w.x - Math.cos(r) * 3, w.y - Math.sin(r) * 3);
        g.strokePath();
      }
    }

    // Chassis.
    const c1 = at(L, -W), c2 = at(L, W), c3 = at(-L, W), c4 = at(-L, -W);
    g.fillStyle(tint(body), 0.98);
    g.beginPath();
    g.moveTo(c1.x, c1.y); g.lineTo(c2.x, c2.y); g.lineTo(c3.x, c3.y); g.lineTo(c4.x, c4.y);
    g.closePath(); g.fillPath();
    g.lineStyle(2, tint(trim), 0.9);
    g.strokePath();

    // Coupling stub off the back.
    const cp = at(-L - 4, 0);
    g.lineStyle(3, tint(OIL.steel), 0.9);
    g.beginPath(); g.moveTo(at(-L, 0).x, at(-L, 0).y); g.lineTo(cp.x, cp.y); g.strokePath();

    if (!lead) {
      // Hopper load: crude heaped above the sides, with the film on it.
      const load = at(0, 0);
      g.fillStyle(tint(OIL.tar), 1);
      g.fillEllipse(load.x, load.y, L * 1.4, W * 1.4);
      g.fillStyle(tint(overload ? OIL.flame : OIL.violet), 0.4);
      g.fillEllipse(load.x - 1, load.y - 1, L * 0.7, W * 0.5);
      return;
    }

    // ── Locomotive ──────────────────────────────────────────────────────
    // Boiler running the length of the car, capped by a chrome smokebox door.
    const boiler = at(2, 0);
    g.fillStyle(tint(OIL.crude), 1);
    g.fillEllipse(boiler.x, boiler.y, L * 1.7, W * 1.3);
    const door = at(L * 0.8, 0);
    g.fillStyle(tint(trim), 0.9);
    g.fillCircle(door.x, door.y, W * 0.52);
    g.fillStyle(tint(OIL.tar), 0.9);
    g.fillCircle(door.x, door.y, W * 0.3);

    // Cowcatcher: three prongs off the nose.
    for (const s of [-1, 0, 1]) {
      const a = at(L + 7, s * 5);
      g.lineStyle(2, tint(OIL.steel), 0.95);
      g.beginPath(); g.moveTo(at(L, s * 6).x, at(L, s * 6).y); g.lineTo(a.x, a.y); g.strokePath();
    }

    // Headlamp and the cone of light it throws down the track.
    const lampP = at(L + 2, 0);
    g.fillStyle(tint(OIL.gold), 0.18);
    g.beginPath();
    g.moveTo(lampP.x, lampP.y);
    g.lineTo(at(L + 62, -22).x, at(L + 62, -22).y);
    g.lineTo(at(L + 62, 22).x, at(L + 62, 22).y);
    g.closePath(); g.fillPath();
    g.fillStyle(tint(OIL.white), 0.95);
    g.fillCircle(lampP.x, lampP.y, 3);

    // Chimney, and the smoke standing out of it. Puffs run on a phase loop rather than being
    // spawned, so the stack keeps smoking however long the morph lasts.
    const stack = at(L * 0.55, 0);
    g.fillStyle(tint(OIL.tar), 1);
    g.fillCircle(stack.x, stack.y, 4.4);
    g.lineStyle(1.6, tint(trim), 0.9);
    g.strokeCircle(stack.x, stack.y, 4.4);
    for (let i = 0; i < 4; i++) {
      const p = (t * 1.5 + i * 0.25) % 1;
      const puff = at(L * 0.55 - p * 26, Math.sin(p * 5 + i) * 6);
      g.fillStyle(tint(overload ? OIL.flame : OIL.tar), (overload ? 0.55 : 0.42) * (1 - p));
      g.fillCircle(puff.x, puff.y - p * 4, 3 + p * 8);
    }
    if (overload) {
      // Firebox roaring out from under the boiler.
      const fire = at(-L * 0.5, 0);
      g.fillStyle(tint(OIL.flame), 0.4 + 0.2 * Math.sin(t * 12));
      g.fillEllipse(fire.x, fire.y, L * 0.9, W * 1.1);
      g.fillStyle(tint(OIL.gold), 0.6);
      g.fillEllipse(fire.x, fire.y, L * 0.5, W * 0.6);
    }
  }

  // ── New hardware (Shredder, scrap, rockets, convoy, fleet dial) ─────────

  /** Base fleet drones: the rotor tips sharpened into saw teeth, spinning. */
  static drawRotorBlades(g: Phaser.GameObjects.Graphics, tint: OilColorFn, spin: number): void {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i / 4) * TAU;
      const bx = Math.cos(a) * 9, by = Math.sin(a) * 9;
      for (let k = 0; k < 3; k++) {
        const r = spin * (i % 2 ? -1 : 1) + (k / 3) * TAU;
        g.fillStyle(tint(OIL.chrome), 0.8);
        g.fillTriangle(
          bx + Math.cos(r) * 6.4, by + Math.sin(r) * 6.4,
          bx + Math.cos(r + 0.5) * 4.2, by + Math.sin(r + 0.5) * 4.2,
          bx + Math.cos(r - 0.3) * 4.2, by + Math.sin(r - 0.3) * 4.2,
        );
      }
    }
  }

  /** A rocket in local space pointing along +x: steel body, red nose, fins and a flame tail. */
  static drawRocket(g: Phaser.GameObjects.Graphics, tint: OilColorFn): void {
    g.fillStyle(tint(OIL.flame), 0.8);
    g.fillTriangle(-7, -2.4, -7, 2.4, -15, 0);
    g.fillStyle(tint(OIL.gold), 0.9);
    g.fillTriangle(-7, -1.2, -7, 1.2, -11, 0);
    g.fillStyle(tint(OIL.steel), 1);
    g.fillRect(-7, -2.6, 12, 5.2);
    g.fillStyle(tint(OIL.ember), 1);
    g.fillTriangle(5, -2.6, 5, 2.6, 10, 0);
    g.fillStyle(tint(OIL.crude), 1);
    g.fillTriangle(-7, -2.6, -3, -2.6, -8, -6);
    g.fillTriangle(-7, 2.6, -3, 2.6, -8, 6);
    g.fillStyle(tint(OIL.chrome), 0.5);
    g.fillRect(-5, -2.2, 9, 1.2);
  }

  /** A turret Bruiser round: a steel fist pointing along +x. */
  static drawFist(g: Phaser.GameObjects.Graphics, tint: OilColorFn): void {
    g.fillStyle(tint(OIL.tar), 0.4);
    g.fillCircle(-6, 2, 6);
    g.lineStyle(3, tint(OIL.steel), 1);
    g.lineBetween(-12, 0, -3, 0);
    g.fillStyle(tint(OIL.chrome), 1);
    g.fillRoundedRect(-4, -6, 11, 12, 3);
    g.lineStyle(1, tint(OIL.crude), 0.9);
    for (const yy of [-3, 0, 3]) g.lineBetween(4, yy, 7, yy);
    g.fillStyle(tint(OIL.gold), 0.9);
    g.fillCircle(-6, 0, 2);
  }

  /**
   * The Shredder: a rectangular wood chipper — steel hopper with hazard stripes, two toothed
   * drums turning in the mouth (front, along `ang`), an exhaust chute out the back, and tracks
   * when it is driving. `lift` raises it off its shadow during the throw.
   */
  static drawShredder(
    g: Phaser.GameObjects.Graphics, tint: OilColorFn,
    x: number, y: number, ang: number, chew: number, driving: boolean, jolt: number, alpha: number, lift: number,
  ): void {
    const L = 30, W = 18;
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const px = -sin, py = cos;
    const shake = jolt * 1.6 * Math.sin(chew * 3);
    const at = (f: number, s: number) => ({ x: x + cos * f + px * (s + shake), y: y - lift + sin * f + py * (s + shake) });
    const quad = (f1: number, s1: number, f2: number, s2: number) => {
      const a = at(f1, s1), b = at(f2, s1), c = at(f2, s2), d = at(f1, s2);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath();
    };

    g.fillStyle(tint(OIL.tar), 0.4 * alpha);
    g.fillEllipse(x + 2, y + 5, L * 2.3, W * 2.2);

    // Tracks either side, links scrolling while it drives.
    for (const s of [-1, 1]) {
      g.fillStyle(tint(OIL.crude), alpha);
      quad(-L + 2, s * W, L - 2, s * (W + 5)); g.fillPath();
      const off = driving ? (chew * 2) % 8 : 0;
      g.lineStyle(1.2, tint(OIL.steel), 0.8 * alpha);
      for (let f = -L + 4 + off; f < L - 3; f += 8) {
        const a = at(f, s * W), b = at(f, s * (W + 5));
        g.lineBetween(a.x, a.y, b.x, b.y);
      }
    }

    // Exhaust chute out the back.
    g.fillStyle(tint(OIL.steel), alpha);
    quad(-L - 14, -6, -L, 6); g.fillPath();
    g.fillStyle(tint(OIL.tar), alpha);
    quad(-L - 14, -3.5, -L - 4, 3.5); g.fillPath();

    // Hopper body with a hazard band.
    g.fillStyle(tint(OIL.rust), alpha);
    quad(-L, -W, L, W); g.fillPath();
    g.lineStyle(2, tint(OIL.crude), 0.95 * alpha);
    quad(-L, -W, L, W); g.strokePath();
    for (let i = 0; i < 5; i++) {
      g.fillStyle(tint(i % 2 ? OIL.tar : OIL.gold), 0.9 * alpha);
      quad(-L + 4 + i * 5, -W + 2, -L + 9 + i * 5, W - 2); g.fillPath();
    }
    // Engine block and stack.
    g.fillStyle(tint(OIL.steel), alpha);
    quad(-L + 30, -W + 4, -2, W - 4); g.fillPath();
    const stack = at(-12, -W + 6);
    g.fillStyle(tint(OIL.tar), alpha);
    g.fillCircle(stack.x, stack.y, 3.4);

    // The mouth: a dark throat with two toothed drums turning into it.
    g.fillStyle(tint(OIL.tar), alpha);
    quad(2, -W + 3, L, W - 3); g.fillPath();
    for (const s of [-1, 1]) {
      const c = at(L * 0.55, s * 6.5);
      g.fillStyle(tint(OIL.steel), alpha);
      g.fillCircle(c.x, c.y, 6.4);
      for (let k = 0; k < 6; k++) {
        const a = chew * s + (k / 6) * TAU;
        g.fillStyle(tint(OIL.chrome), 0.95 * alpha);
        g.fillTriangle(
          c.x + Math.cos(a) * 9, c.y + Math.sin(a) * 9,
          c.x + Math.cos(a + 0.45) * 5.6, c.y + Math.sin(a + 0.45) * 5.6,
          c.x + Math.cos(a - 0.45) * 5.6, c.y + Math.sin(a - 0.45) * 5.6,
        );
      }
      g.fillStyle(tint(OIL.crude), alpha);
      g.fillCircle(c.x, c.y, 2.2);
    }
    // Hopper lip.
    g.lineStyle(3, tint(driving ? OIL.flame : OIL.chrome), 0.9 * alpha);
    const l1 = at(L, -W), l2 = at(L, W);
    g.lineBetween(l1.x, l1.y, l2.x, l2.y);
    if (driving) {
      const lamp = at(L - 4, -W + 3);
      g.fillStyle(tint(OIL.flame), (0.5 + 0.5 * Math.sin(chew * 2)) * alpha);
      g.fillCircle(lamp.x, lamp.y, 2.4);
    }
  }

  /** A pile of scrap: bent plate, a rotor, bolts — glinting so it reads as a pickup. */
  static drawScrap(g: Phaser.GameObjects.Graphics, tint: OilColorFn, x: number, y: number, seed: number, t: number, alpha: number): void {
    const glint = 0.5 + 0.5 * Math.sin(t * 4 + seed);
    g.fillStyle(tint(OIL.gold), 0.14 * glint * alpha);
    g.fillCircle(x, y, 16);
    g.fillStyle(tint(OIL.tar), 0.4 * alpha);
    g.fillEllipse(x + 1, y + 4, 26, 10);
    for (let i = 0; i < 4; i++) {
      const a = seed * 2 + i * 1.7;
      const cx = x + Math.cos(a) * 5, cy = y + Math.sin(a) * 3;
      g.fillStyle(tint(i % 2 ? OIL.steel : OIL.rust), alpha);
      g.fillTriangle(cx - 6, cy + 2, cx + 5, cy - 3, cx + 2, cy + 4);
    }
    g.lineStyle(1.6, tint(OIL.chrome), 0.8 * alpha);
    g.lineBetween(x - 6, y - 5, x + 6, y - 2);
    g.fillStyle(tint(OIL.chrome), 0.9 * alpha);
    g.fillCircle(x - 3, y + 1, 1.6);
    g.fillCircle(x + 4, y + 2, 1.4);
    g.fillStyle(tint(OIL.white), 0.8 * glint * alpha);
    g.fillCircle(x + 2, y - 4, 1.4);
  }

  /** Q+ Convoy: the gear riding on a special car, drawn over its hopper. */
  static drawConvoyCar(
    g: Phaser.GameObjects.Graphics, tint: OilColorFn, kind: 'oil' | 'gunner' | 'shredder' | 'rocket',
    x: number, y: number, ang: number, t: number, gunAim: number, charge: number,
  ): void {
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const px = -sin, py = cos;
    const at = (f: number, s: number) => ({ x: x + cos * f + px * s, y: y + sin * f + py * s });
    if (kind === 'oil') {
      // A big tank lying along the car, banded, with a valve on top.
      const a = at(-13, 0), b = at(13, 0);
      g.lineStyle(16, tint(OIL.crude), 1);
      g.lineBetween(a.x, a.y, b.x, b.y);
      g.lineStyle(12, tint(OIL.sludge), 1);
      g.lineBetween(a.x, a.y, b.x, b.y);
      g.fillStyle(tint(OIL.crude), 1);
      g.fillCircle(a.x, a.y, 8); g.fillCircle(b.x, b.y, 8);
      for (const f of [-7, 7]) {
        const c1 = at(f, -8), c2 = at(f, 8);
        g.lineStyle(2, tint(OIL.chrome), 0.75);
        g.lineBetween(c1.x, c1.y, c2.x, c2.y);
      }
      g.fillStyle(tint(OIL.violet), 0.35);
      const sh = at(0, -3);
      g.fillEllipse(sh.x, sh.y, 14, 3);
      const v = at(0, 0);
      g.fillStyle(tint(OIL.gold), 0.95);
      g.fillCircle(v.x, v.y, 2.6);
      return;
    }
    if (kind === 'gunner') {
      const c = at(0, 0);
      g.fillStyle(tint(OIL.steel), 1);
      g.fillCircle(c.x, c.y, 8);
      g.lineStyle(4, tint(OIL.crude), 1);
      g.lineBetween(c.x, c.y, c.x + Math.cos(gunAim) * 15, c.y + Math.sin(gunAim) * 15);
      g.lineStyle(1.6, tint(OIL.teal), 0.9);
      g.lineBetween(c.x, c.y, c.x + Math.cos(gunAim) * 15, c.y + Math.sin(gunAim) * 15);
      g.fillStyle(tint(OIL.teal), 0.8);
      g.fillCircle(c.x, c.y, 3);
      return;
    }
    if (kind === 'shredder') {
      // A pair of toothed drums across the car, always turning.
      for (const f of [-5, 5]) {
        const c = at(f, 0);
        g.fillStyle(tint(OIL.steel), 1);
        g.fillCircle(c.x, c.y, 6);
        for (let k = 0; k < 6; k++) {
          const a = t * (f > 0 ? 12 : -12) + (k / 6) * TAU;
          g.fillStyle(tint(OIL.chrome), 0.95);
          g.fillTriangle(
            c.x + Math.cos(a) * 8.6, c.y + Math.sin(a) * 8.6,
            c.x + Math.cos(a + 0.5) * 5.2, c.y + Math.sin(a + 0.5) * 5.2,
            c.x + Math.cos(a - 0.5) * 5.2, c.y + Math.sin(a - 0.5) * 5.2,
          );
        }
      }
      return;
    }
    // Rocket: a launcher rack of two tubes raised forward, the ready one with a red nose showing.
    const ready = charge > 1800;
    for (const s of [-4, 4]) {
      const a = at(-10, s), b = at(12, s);
      g.lineStyle(6, tint(OIL.crude), 1);
      g.lineBetween(a.x, a.y, b.x, b.y);
      g.lineStyle(3, tint(OIL.steel), 1);
      g.lineBetween(a.x, a.y, b.x, b.y);
      if (ready) {
        g.fillStyle(tint(OIL.ember), 1);
        g.fillCircle(b.x, b.y, 2.6);
      }
    }
  }

  /** Drone Fleet: the airframe dial (screen space), one drone per kind around the rim. */
  static drawFleetDial(
    g: Phaser.GameObjects.Graphics, tint: OilColorFn, x: number, y: number, r: number, rot: number,
    kinds: Array<'base' | 'medi' | 'bruiser' | 'rocket'>, sel: string, t: number,
  ): void {
    g.fillStyle(0x000000, 0.45);
    g.fillCircle(x, y, r + 6);
    g.fillStyle(tint(OIL.crude), 0.94);
    g.fillCircle(x, y, r + 3);
    g.lineStyle(3, tint(OIL.gold), 0.95);
    g.strokeCircle(x, y, r + 3);
    g.lineStyle(1.2, tint(OIL.amber), 0.5);
    g.strokeCircle(x, y, r * 0.5);
    // Bolt heads round the bezel.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.fillStyle(tint(OIL.chrome), 0.55);
      g.fillCircle(x + Math.cos(a) * (r + 1), y + Math.sin(a) * (r + 1), 1.3);
    }
    const n = kinds.length;
    kinds.forEach((k, i) => {
      const a = -Math.PI / 2 + rot + (i / n) * TAU;
      const sx = x + Math.cos(a) * r * 0.62, sy = y + Math.sin(a) * r * 0.62;
      const on = k === sel;
      if (on) {
        g.fillStyle(tint(OIL.gold), 0.3 + 0.12 * Math.sin(t * 4));
        g.fillCircle(sx, sy, r * 0.4);
      }
      // A little drone, with its kind's colour as the chassis ring and lamp.
      const col = k === 'medi' ? 0x66dd66 : k === 'bruiser' ? OIL.chrome : k === 'rocket' ? OIL.ember : OIL.gold;
      const s = on ? 1 : 0.8;
      const al = on ? 1 : 0.55;
      for (let j = 0; j < 4; j++) {
        const ba = Math.PI / 4 + (j / 4) * TAU;
        g.lineStyle(1.6, tint(OIL.steel), al);
        g.lineBetween(sx, sy, sx + Math.cos(ba) * 7 * s, sy + Math.sin(ba) * 7 * s);
        g.fillStyle(tint(OIL.chrome), 0.3 * al);
        g.fillCircle(sx + Math.cos(ba) * 7 * s, sy + Math.sin(ba) * 7 * s, 3.4 * s);
      }
      g.fillStyle(tint(OIL.tar), al);
      g.fillCircle(sx, sy, 4.4 * s);
      g.lineStyle(1.4, tint(col), al);
      g.strokeCircle(sx, sy, 4.4 * s);
      g.fillStyle(tint(col), al);
      g.fillCircle(sx, sy, 1.8 * s);
    });
    // The pointer notch at the top.
    g.fillStyle(tint(OIL.gold), 0.95);
    g.fillTriangle(x - 5, y - r - 9, x + 5, y - r - 9, x, y - r - 1);
  }
}

// ── OilCoat ───────────────────────────────────────────────────────────────

/**
 * The Oily debuff made visible: a film of crude clinging to the fighter, sagging into drips
 * that grow off the underside and break away, with the interference sheen crawling over it.
 * Switch `setBurning` on and the same coating catches, so "coated" and "coated and alight" are
 * two readings of one continuous tell rather than two unrelated blobs.
 */
export class OilCoat {
  private g: Phaser.GameObjects.Graphics;
  private t = 0;
  private burning = false;
  private drips: { ang: number; phase: number; speed: number; w: number }[];

  constructor(
    private scene: Phaser.Scene,
    private tint: OilColorFn,
    private radius = 26,
    depth = 7,
  ) {
    this.g = scene.add.graphics().setDepth(depth);
    this.drips = Array.from({ length: 5 }, (_, i) => ({
      ang: Math.PI * 0.18 + (i / 4) * Math.PI * 0.64,
      phase: Math.random(),
      speed: 0.6 + Math.random() * 0.5,
      w: 2.2 + Math.random() * 1.6,
    }));
  }

  setBurning(on: boolean): void { this.burning = on; }

  update(delta: number, x: number, y: number, alpha = 1): void {
    if (!this.g.active) return;
    this.t += delta / 1000;
    const g = this.g;
    g.clear();
    if (alpha <= 0.02) return;
    const R = this.radius;

    // The film itself: a wobbling skin a shade larger than the body.
    const segs = 30;
    g.fillStyle(this.tint(OIL.tar), 0.55 * alpha);
    g.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i % segs) / segs * TAU;
      const r = R * (1 + Math.sin(a * 3 + this.t * 1.6) * 0.05 + Math.sin(a * 5 - this.t) * 0.03);
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fillPath();

    // Sheen bands drifting across the film.
    for (let i = 0; i < 2; i++) {
      const p = this.t * (0.6 + i * 0.3) + i * 2.2;
      g.fillStyle(this.tint(i ? OIL.teal : OIL.violet), 0.3 * alpha);
      g.fillEllipse(x + Math.cos(p) * R * 0.4, y + Math.sin(p) * R * 0.35, R * 0.7, R * 0.2);
    }

    // Drips running off the underside and pinching away.
    for (const d of this.drips) {
      const p = (this.t * d.speed + d.phase) % 1;
      const rx = x + Math.cos(d.ang) * R * 0.9;
      const ry = y + Math.sin(d.ang) * R * 0.9;
      const len = 5 + p * 16;
      g.fillStyle(this.tint(OIL.tar), 0.85 * alpha * (1 - p * 0.5));
      oilGlob(g, rx, ry, Math.PI / 2, len, d.w * (1 - p * 0.35));
      if (p > 0.85) {
        // The bead that just broke off, falling free.
        g.fillStyle(this.tint(OIL.crude), 0.8 * alpha);
        g.fillCircle(rx, ry + len + (p - 0.85) * 40, d.w * 0.8);
      }
    }

    if (!this.burning) return;

    // Alight: licks running up the film and soot lifting off the top.
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.62;
      const wob = Math.sin(this.t * (5 + i) + i * 1.7);
      oilFlame(
        this.g, this.tint,
        x + Math.cos(a) * R * 0.75, y + Math.sin(a) * R * 0.75,
        a, R * (0.42 + wob * 0.16), R * 0.16, wob * R * 0.2, 0.9 * alpha,
      );
    }
    for (let i = 0; i < 3; i++) {
      const p = (this.t * 0.6 + i * 0.33) % 1;
      g.fillStyle(this.tint(OIL.tar), 0.32 * (1 - p) * alpha);
      g.fillCircle(x + Math.sin(this.t * 2 + i * 2) * R * 0.4, y - R - p * R * 1.4, R * (0.18 + p * 0.3));
    }
  }

  destroy(): void {
    this.g.destroy();
  }
}

// ── DroneArrayLattice ─────────────────────────────────────────────────────

/**
 * The Drone Array mastery passive: an armour lattice of hexagonal plates orbiting the caster,
 * one plate per drone currently flying. Drawn at a low depth so a stance aura layered over it
 * reads as one silhouette rather than fighting it, and empty when no drone is up — the plates
 * are the resistance, so the tell has to vanish the instant the last drone is spent.
 */
export class DroneArrayLattice {
  private g: Phaser.GameObjects.Graphics;
  private t = 0;
  private plates = 0;

  constructor(private scene: Phaser.Scene, private tint: OilColorFn, depth = 2) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  setPlates(n: number): void { this.plates = n; }

  update(delta: number, x: number, y: number, alpha = 1): void {
    if (!this.g.active) return;
    this.t += delta / 1000;
    const g = this.g;
    g.clear();
    if (alpha <= 0.02 || this.plates <= 0) return;

    const R = 34;
    const spin = this.t * 0.7;
    g.fillStyle(this.tint(OIL.teal), 0.05 * alpha * Math.min(1, this.plates / 4));
    g.fillCircle(x, y, R);

    for (let i = 0; i < this.plates; i++) {
      const a = spin + (i / this.plates) * TAU;
      const cx = x + Math.cos(a) * R;
      const cy = y + Math.sin(a) * R * 0.62;
      const scale = 0.75 + 0.25 * Math.sin(a);
      const s = 7 * scale;
      g.fillStyle(this.tint(OIL.crude), 0.75 * alpha);
      g.lineStyle(1.6, this.tint(OIL.teal), 0.85 * alpha);
      g.beginPath();
      for (let k = 0; k <= 6; k++) {
        const ka = (k / 6) * TAU + a;
        const px = cx + Math.cos(ka) * s, py = cy + Math.sin(ka) * s;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fillPath(); g.strokePath();
      g.fillStyle(this.tint(OIL.chrome), 0.6 * alpha);
      g.fillCircle(cx, cy, 1.6 * scale);
    }
  }

  destroy(): void {
    this.g.destroy();
  }
}

// ── Machinery ─────────────────────────────────────────────────────────────

/**
 * A hydraulic hose arm: a run of ribbed rubber segments between two chromed collars, sagging
 * under its own weight between the shoulder and the hand it feeds.
 *
 * Drawn on the *body* layer so it passes over the sprite but under the ball hand — a hose painted
 * over the fist would swallow the thing it is plumbed into.
 */
export function hoseArm(
  g: Phaser.GameObjects.Graphics, tint: OilColorFn,
  sx: number, sy: number, hx: number, hy: number, alpha: number, armoured: boolean,
): void {
  const dx = hx - sx, dy = hy - sy;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ux = dx / len, uy = dy / len;
  const px = -uy, py = ux;
  // Stop short of the fist so the last collar reads as a coupling, not a sleeve.
  const run = Math.max(4, len - 4);
  const segs = Phaser.Math.Clamp(Math.round(run / 6), 2, 6);
  // Gravity sag, deepest at the middle of the run.
  const sag = Math.min(5, run * 0.14);

  const pt = (u: number, off: number): { x: number; y: number } => ({
    x: sx + ux * run * u + px * off,
    y: sy + uy * run * u + py * off + Math.sin(u * Math.PI) * sag,
  });

  // Casing.
  g.lineStyle(armoured ? 7.4 : 6.4, tint(OIL.tar), alpha * 0.95);
  const spine: { x: number; y: number }[] = [];
  for (let i = 0; i <= 8; i++) spine.push(pt(i / 8, 0));
  g.beginPath();
  g.moveTo(spine[0].x, spine[0].y);
  for (let i = 1; i < spine.length; i++) g.lineTo(spine[i].x, spine[i].y);
  g.strokePath();
  g.lineStyle(armoured ? 4.6 : 3.8, tint(OIL.crude), alpha * 0.95);
  g.beginPath();
  g.moveTo(spine[0].x, spine[0].y);
  for (let i = 1; i < spine.length; i++) g.lineTo(spine[i].x, spine[i].y);
  g.strokePath();
  // Specular film along the upper edge — the one thing that says rubber-with-oil-on-it.
  g.lineStyle(1.2, tint(OIL.violet), alpha * 0.4);
  g.beginPath();
  const top = spine.map((p) => ({ x: p.x + px * 1.8, y: p.y + py * 1.8 }));
  g.moveTo(top[0].x, top[0].y);
  for (let i = 1; i < top.length; i++) g.lineTo(top[i].x, top[i].y);
  g.strokePath();

  // Ribbed collars along the run, plus a heavier chromed coupling at each end.
  for (let i = 1; i < segs; i++) {
    const p = pt(i / segs, 0);
    g.lineStyle(armoured ? 2 : 1.6, tint(OIL.steel), alpha * 0.85);
    g.lineBetween(p.x + px * 3.4, p.y + py * 3.4, p.x - px * 3.4, p.y - py * 3.4);
  }
  for (const u of [0, 1]) {
    const p = pt(u, 0);
    g.fillStyle(tint(armoured ? OIL.chrome : OIL.steel), alpha);
    g.fillCircle(p.x, p.y, armoured ? 4 : 3.4);
    g.fillStyle(tint(OIL.tar), alpha * 0.8);
    g.fillCircle(p.x, p.y, armoured ? 2 : 1.7);
  }
}

/**
 * A pressure gauge: a brass bezel over a pale dial with a needle swept by `value` (0–1) across
 * the bottom three-quarters of the face, and a red arc over the last fifth. The single readable
 * instrument on the character — everything else on the torso is plumbing.
 */
export function pressureGauge(
  g: Phaser.GameObjects.Graphics, tint: OilColorFn,
  cx: number, cy: number, r: number, value: number, alpha: number, lit: boolean,
): void {
  g.fillStyle(tint(OIL.tar), alpha);
  g.fillCircle(cx, cy, r + 1.4);
  g.fillStyle(tint(lit ? OIL.chrome : OIL.steel), alpha);
  g.fillCircle(cx, cy, r + 0.7);
  g.fillStyle(tint(lit ? OIL.gold : OIL.brown), alpha);
  g.fillCircle(cx, cy, r);
  g.fillStyle(tint(OIL.sludge), alpha * 0.35);
  g.fillCircle(cx - r * 0.25, cy - r * 0.25, r * 0.62);

  // Redline over the top fifth of the sweep.
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  g.lineStyle(1.5, tint(OIL.ember), alpha * 0.9);
  g.beginPath();
  g.arc(cx, cy, r * 0.78, a1 - (a1 - a0) * 0.2, a1, false);
  g.strokePath();
  // Tick marks.
  g.lineStyle(0.8, tint(OIL.tar), alpha * 0.7);
  for (let i = 0; i <= 4; i++) {
    const ta = a0 + (a1 - a0) * (i / 4);
    g.lineBetween(
      cx + Math.cos(ta) * r * 0.55, cy + Math.sin(ta) * r * 0.55,
      cx + Math.cos(ta) * r * 0.85, cy + Math.sin(ta) * r * 0.85,
    );
  }
  // Needle.
  const na = a0 + (a1 - a0) * Phaser.Math.Clamp(value, 0, 1);
  g.lineStyle(1.6, tint(OIL.tar), alpha);
  g.lineBetween(cx, cy, cx + Math.cos(na) * r * 0.82, cy + Math.sin(na) * r * 0.82);
  g.fillStyle(tint(OIL.chrome), alpha);
  g.fillCircle(cx, cy, 1.3);
  // Glass glint, always up-left, so the dial reads as covered rather than open.
  g.fillStyle(tint(OIL.white), alpha * 0.22);
  g.fillEllipse(cx - r * 0.3, cy - r * 0.36, r * 0.8, r * 0.42);
}

/** Heat 0–1 → the colour a coil glows: cold steel, then amber, flame, and white-hot at the top. */
export function heatColor(heat: number): number {
  const stops = [OIL.steel, OIL.amber, OIL.flame, OIL.white];
  const k = Phaser.Math.Clamp(heat, 0, 1) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(k));
  const a = Phaser.Display.Color.ValueToColor(stops[i]);
  const b = Phaser.Display.Color.ValueToColor(stops[i + 1]);
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(a, b, 100, Math.round((k - i) * 100));
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
}

/**
 * The laser gun strapped over the right hand, drawn in the hand's frame with +x along the aim.
 * Two tar straps bite round the crude hand; a steel receiver runs forward of it with a teal
 * power cell behind, four cooling fins on top that glow up through amber and flame to white as
 * `heat` climbs, and a short barrel ending in the emitter lens. A five-pip heat strip runs down
 * the side. `kick` (0–1) jolts the whole gun back along the aim; `vented` blinks the fins red
 * and dims the lens while it is locked out cooling.
 */
export function laserGun(
  g: Phaser.GameObjects.Graphics, tint: OilColorFn,
  hx: number, hy: number, ang: number,
  heat: number, vented: boolean, kick: number, t: number, alpha: number,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const back = kick * 3.2;
  const P = (lx: number, ly: number) => new Phaser.Geom.Point(hx + c * (lx - back) - s * ly, hy + s * (lx - back) + c * ly);
  const poly = (pts: [number, number][], color: number, a = 1) => {
    g.fillStyle(tint(color), alpha * a);
    g.fillPoints(pts.map(([x, y]) => P(x, y)), true);
  };
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, color: number, a = 1) => {
    const p0 = P(x0, y0), p1 = P(x1, y1);
    g.lineStyle(w, tint(color), alpha * a);
    g.lineBetween(p0.x, p0.y, p1.x, p1.y);
  };

  // Power cell behind the hand, and its lead into the receiver.
  poly([[-12, -3], [-6, -3.6], [-6, 3.6], [-12, 3]], OIL.tar);
  poly([[-11, -2], [-7, -2.5], [-7, 2.5], [-11, 2]], OIL.teal, vented ? 0.35 : 0.65 + 0.2 * Math.sin(t * 6));
  line(-6, 0, -2, 0, 1.4, OIL.steel);

  // Receiver: outline, steel, a chrome spine.
  poly([[-4, -5.4], [13, -4.4], [14.4, 0], [13, 4.4], [-4, 5.4]], OIL.tar);
  poly([[-3, -4.3], [12.4, -3.4], [13.4, 0], [12.4, 3.4], [-3, 4.3]], OIL.steel);
  line(-2, -2.8, 11.6, -2.2, 1.1, OIL.chrome, 0.55);

  // Straps round the hand.
  for (const sx of [-1.5, 3.5]) {
    poly([[sx - 1.3, -8.4], [sx + 1.3, -8.4], [sx + 1.3, 8.4], [sx - 1.3, 8.4]], OIL.tar, 0.95);
    poly([[sx - 0.5, -7.6], [sx + 0.5, -7.6], [sx + 0.5, 7.6], [sx - 0.5, 7.6]], OIL.brown, 0.8);
  }

  // Cooling fins on the top edge — the heat read.
  const blink = vented ? (Math.sin(t * 18) > 0 ? 1 : 0.55) : 1;
  const fin = vented ? OIL.ember : heatColor(heat);
  for (let i = 0; i < 4; i++) {
    const fx = 5 + i * 2.2;
    poly([[fx - 0.7, -4.2], [fx + 0.7, -4.2], [fx + 0.5, -7.4], [fx - 0.5, -7.4]], OIL.tar);
    poly([[fx - 0.4, -4.2], [fx + 0.4, -4.2], [fx + 0.3, -7], [fx - 0.3, -7]], fin, blink);
  }
  if (heat > 0.45 || vented) {
    const glowA = vented ? 0.35 * blink : (heat - 0.45) * 0.6;
    const m = P(8.3, -6);
    g.fillStyle(tint(vented ? OIL.ember : fin), alpha * glowA);
    g.fillCircle(m.x, m.y, 6.5);
  }

  // Heat strip down the side: five pips.
  for (let i = 0; i < 5; i++) {
    const lit = vented ? blink > 0.9 : heat >= (i + 0.5) / 5;
    const px = 0 + i * 2.2;
    poly([[px - 0.8, 1.6], [px + 0.8, 1.6], [px + 0.8, 3.2], [px - 0.8, 3.2]],
      lit ? (vented ? OIL.ember : heatColor((i + 1) / 5)) : OIL.tar, lit ? 1 : 0.8);
  }

  // Barrel and emitter.
  poly([[13, -1.7], [20.5, -1.4], [20.5, 1.4], [13, 1.7]], OIL.tar);
  line(13.5, -0.6, 20, -0.5, 0.9, OIL.chrome, 0.5);
  const tip = P(21, 0);
  const lensA = vented ? 0.25 : 0.75 + 0.2 * Math.sin(t * 9);
  g.fillStyle(tint(OIL.teal), alpha * lensA * 0.35);
  g.fillCircle(tip.x, tip.y, 4.4);
  g.fillStyle(tint(vented ? OIL.steel : OIL.teal), alpha);
  g.fillCircle(tip.x, tip.y, 2);
  g.fillStyle(tint(OIL.white), alpha * lensA);
  g.fillCircle(tip.x - c * 0.4, tip.y - s * 0.4, 0.9);
}

/** Where `laserGun`'s emitter sits for a hand at (hx, hy) aiming along `ang`. */
export function laserGunMuzzle(hx: number, hy: number, ang: number): { x: number; y: number } {
  return { x: hx + Math.cos(ang) * 21, y: hy + Math.sin(ang) * 21 };
}

/** A valve handwheel seen face-on: a rim, four spokes and a hub nut. */
export function valveWheel(
  g: Phaser.GameObjects.Graphics, tint: OilColorFn,
  cx: number, cy: number, r: number, spin: number, alpha: number,
): void {
  g.lineStyle(2.4, tint(OIL.rust), alpha);
  g.strokeCircle(cx, cy, r);
  g.lineStyle(1.2, tint(OIL.amber), alpha * 0.7);
  g.strokeCircle(cx, cy, r - 1);
  g.lineStyle(1.6, tint(OIL.rust), alpha * 0.95);
  for (let i = 0; i < 4; i++) {
    const a = spin + (i / 4) * Math.PI * 2;
    g.lineBetween(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.fillStyle(tint(OIL.steel), alpha);
  g.fillCircle(cx, cy, r * 0.34);
  g.fillStyle(tint(OIL.chrome), alpha * 0.8);
  g.fillCircle(cx - 0.5, cy - 0.5, r * 0.18);
}

// ── OilAvatar ─────────────────────────────────────────────────────────────

const OIL_AVATAR: AvatarSpec = {
  hands: [
    // Warm halo first: a hand made of near-black crude is invisible on a dark floor without it.
    { r: 9, color: OIL.amber, alpha: 0.24 },
    { r: 6.6, color: OIL.crude, alpha: 0.98 },
    { r: 3.4, color: OIL.sludge, alpha: 0.9 },
    // Iridescent specular up-and-left of centre — the film is what says oil rather than shadow.
    { r: 1.8, color: OIL.teal, alpha: 0.9, ox: -1.9, oy: -1.9 },
  ],
  eyeWhite: OIL.gold,
  eyePupil: OIL.tar,
  // Crude is heavier and stickier than water, so a moving hand smears further and rebounds less.
  squash: { div: 15, x: 0.55, y: 0.3 },
};

/**
 * The oil character rig: a glossy orb of crude with an amber rim light, wearing the drone
 * operator's **tactical helmet** — a plain olive ballistic dome with side rails and a camera
 * mount on the brow. The body is the baked `elem-oil` orb; the helmet is the only costume, so
 * the character still reads as "oil" first and "drone commander" second.
 *
 * Mastery enhances the helmet rather than adding to it: a gilded brim, the brow camera's lens
 * lit gold, white headlamp eyes, wider gold coronas on the hands and a stronger under-glow.
 */
export class OilAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = oilMaster;
  private fx: OilFx;

  constructor(scene: Phaser.Scene, tint: OilColorFn, depth = 6) {
    super(scene, tint, depth, OIL_AVATAR);
    this.fx = new OilFx(scene, tint);
  }

  /**
   * Mastery tell — the command promotion. White headlamp eyes, and a wider gold corona with a
   * chrome collar on each hand; `drawExtras` gilds the helmet. Shape changes, not just a tint —
   * a tint alone vanishes at play zoom.
   */
  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? OIL.white : OIL.gold);
    this.forEachHandLayer(0, (halo) => {
      halo.setRadius(on ? 12.5 : 9);
      halo.setFillStyle(this.tint(on ? OIL.gold : OIL.amber), on ? 0.32 : 0.24);
    });
    this.forEachHandLayer(1, (shell) => {
      if (on) shell.setStrokeStyle(1.8, this.tint(OIL.chrome), 0.95);
      else shell.setStrokeStyle();
    });
  }

  /**
   * The crude body itself: a thin-film rainbow sheen sliding round the lower half, two slow
   * drips, and the operator's headset boom mic curling to the mouth. Mastered, three gold
   * rank chevrons are stencilled on the chest below the face.
   */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    // Thin-film sheen: violet → teal → gold bands, drifting.
    const film = [OIL.violet, OIL.teal, OIL.gold];
    for (let i = 0; i < 3; i++) {
      const r = 17 - i * 2.2;
      const start = Math.PI * 0.15 + Math.sin(this.t * 0.8 + i) * 0.25;
      g.lineStyle(1.6, this.tint(film[i]), alpha * 0.32);
      g.beginPath();
      g.arc(x - 1, y + 1, r, start, start + Math.PI * 0.55);
      g.strokePath();
    }
    // Specular pool, top-left (outside the eye band, above it).
    g.fillStyle(this.tint(OIL.chrome), alpha * 0.18);
    g.fillEllipse(x - 11, y - 12, 7, 3.5);
    // Slow drips off the underside.
    for (const [dx, ph] of [[-8, 0], [6, 0.5]] as const) {
      const k = (this.t * 0.35 + ph) % 1;
      const dy = y + 17 + k * 6;
      g.fillStyle(this.tint(OIL.crude), alpha * (1 - k * 0.6));
      g.fillEllipse(x + dx, dy, 3.2, 4 + k * 2);
      g.fillStyle(this.tint(OIL.teal), alpha * 0.5 * (1 - k));
      g.fillCircle(x + dx - 0.6, dy - 1, 0.7);
    }
    // Headset boom mic from the helmet's left rail down toward the mouth.
    const side = Math.cos(this.facing) >= 0 ? -1 : 1;
    g.lineStyle(1.3, this.tint(OIL.tar), alpha);
    g.beginPath();
    g.moveTo(x + side * 13, y - 11);
    g.lineTo(x + side * 14, y - 2);
    g.lineTo(x + side * 8, y + 5);
    g.strokePath();
    g.fillStyle(this.tint(OIL.steel), alpha);
    g.fillCircle(x + side * 7.5, y + 5.4, 1.8);
    g.fillStyle(this.tint(OIL.tar), alpha);
    g.fillRect(x + side * 13 - 2, y - 13, 4, 5);
    if (this.mastered) {
      // Rank chevrons.
      for (let i = 0; i < 3; i++) {
        const cy = y + 9 + i * 3.2;
        g.lineStyle(1.8, this.tint(i === 0 ? OIL.white : OIL.gold), alpha * 0.95);
        g.beginPath();
        g.moveTo(x - 5, cy - 1.8);
        g.lineTo(x, cy + 1);
        g.lineTo(x + 5, cy - 1.8);
        g.strokePath();
      }
    }
  }

  /** Fast-moving hands sling crude. */
  protected emitTrail(x: number, y: number): void {
    this.fx.spatter(x, y, 1, { speed: 18, size: 2.2, life: 460, fall: 40, depth: 5 });
  }

  /** A warm amber rim so the near-black body still separates from the arena floor. */
  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const k = this.intensity * (this.mastered ? 1.15 : 1);
    g.fillStyle(this.tint(this.mastered ? OIL.gold : OIL.amber), a * (this.mastered ? 0.3 : 0.24) * k);
    g.fillCircle(x, y, 28 * k);
    g.fillStyle(this.tint(OIL.violet), a * 0.12 * k);
    g.fillEllipse(x, y + 8, 34 * k, 14 * k);
    if (this.mastered) {
      // Mastered: a command-post target ring of gold dashes turning on the floor.
      const rx = 34 * this.intensity, ry = 15 * this.intensity;
      for (let i = 0; i < 16; i++) {
        const u0 = (i / 16) * Math.PI * 2 + this.t * 0.7;
        const u1 = u0 + (Math.PI * 2) / 16 * 0.55;
        g.lineStyle(2, this.tint(i % 4 === 0 ? OIL.white : OIL.gold), a * 0.8);
        g.lineBetween(x + Math.cos(u0) * rx, y + 9 + Math.sin(u0) * ry, x + Math.cos(u1) * rx, y + 9 + Math.sin(u1) * ry);
      }
    }
  }

  /**
   * The tactical helmet, rooted at the crown (`y - 18`) so its rim stops above the eyes. Drawn
   * over the sprite so the dome sits on the body rather than peeking around it.
   */
  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    const rootY = y - 18;
    const lean = Math.cos(this.facing) * 2;
    const m = this.mastered;
    const s = m ? 1.08 : 1;
    const P = (px: number, py: number) => new Phaser.Geom.Point(x + lean + px * s, rootY + py * s);

    // Dome: a dark outline, then the olive shell.
    g.fillStyle(this.tint(OIL.tar), alpha);
    g.fillPoints([P(-14.4, 7), P(-13, 0), P(-7, -4.6), P(7, -4.6), P(13, 0), P(14.4, 7)], true);
    g.fillStyle(this.tint(OIL.olive), alpha);
    g.fillPoints([P(-12.8, 6.4), P(-11.6, 0.6), P(-6.2, -3.4), P(6.2, -3.4), P(11.6, 0.6), P(12.8, 6.4)], true);
    // A single shade band low on the dome, and a sheen up top so the shell reads as rounded.
    g.fillStyle(this.tint(OIL.moss), alpha * 0.8);
    g.fillPoints([P(-12.6, 6.2), P(-12.2, 3.6), P(12.2, 3.6), P(12.6, 6.2)], true);
    g.lineStyle(1.2, this.tint(OIL.chrome), alpha * 0.35);
    g.lineBetween(x + lean - 5 * s, rootY - 2.2 * s, x + lean + 2 * s, rootY - 2.4 * s);

    // Brim: gilded once in command.
    g.lineStyle(m ? 1.8 : 1.2, this.tint(m ? OIL.gold : OIL.moss), alpha);
    g.lineBetween(x + lean - 14 * s, rootY + 6.8 * s, x + lean + 14 * s, rootY + 6.8 * s);

    // Side rails.
    for (const side of [-1, 1] as const) {
      g.fillStyle(this.tint(OIL.tar), alpha * 0.9);
      g.fillRect(x + lean + side * 11 * s - 1.2, rootY + 1 * s, 2.4, 5.2 * s);
    }

    // Brow camera mount — its lens glows gold in command.
    const mx = x + lean + Math.cos(this.facing) * 2;
    g.fillStyle(this.tint(OIL.steel), alpha);
    g.fillRect(mx - 3, rootY - 2.6 * s, 6, 4.4);
    g.fillStyle(this.tint(OIL.tar), alpha);
    g.fillRect(mx - 2, rootY - 1.6 * s, 4, 2.4);
    const lens = m ? OIL.gold : OIL.teal;
    g.fillStyle(this.tint(lens), alpha * (m ? 0.95 : 0.6 + 0.25 * Math.sin(this.t * 4)));
    g.fillCircle(mx, rootY - 0.4 * s, m ? 1.4 : 1);
    if (m) {
      g.fillStyle(this.tint(OIL.gold), alpha * (0.22 + 0.1 * Math.sin(this.t * 4)));
      g.fillCircle(mx, rootY - 0.4 * s, 4);

      // Command antenna off the right rail, whipping slightly, with a blinking beacon.
      const ax = x + lean + 11 * s, ay = rootY + 1 * s;
      const whip = Math.sin(this.t * 3.1) * 2.4;
      g.lineStyle(1.4, this.tint(OIL.steel), alpha);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(ax + 2 + whip * 0.4, ay - 6);
      g.lineTo(ax + 4 + whip, ay - 11);
      g.strokePath();
      // Kept short: the over-head HP bar sits at y-38 and would swallow a taller mast.
      const blink = Math.sin(this.t * 5) > 0 ? 1 : 0.35;
      g.fillStyle(this.tint(OIL.gold), alpha * 0.35 * blink);
      g.fillCircle(ax + 4 + whip, ay - 11, 4.5);
      g.fillStyle(this.tint(blink > 0.5 ? OIL.white : OIL.gold), alpha);
      g.fillCircle(ax + 4 + whip, ay - 11, 1.8);

      // Gold command star on the dome.
      const sx = x + lean - 6 * s, sy = rootY + 1.4 * s;
      const pts: Phaser.Geom.Point[] = [];
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i / 10) * Math.PI * 2;
        const r = i % 2 ? 1.5 : 3.6;
        pts.push(new Phaser.Geom.Point(sx + Math.cos(ang) * r, sy + Math.sin(ang) * r));
      }
      g.fillStyle(this.tint(OIL.gold), alpha);
      g.fillPoints(pts, true);
      g.fillStyle(this.tint(OIL.white), alpha * 0.7);
      g.fillCircle(sx - 0.6, sy - 0.8, 0.8);
    }
  }

  /**
   * Oil's own sustained poses. `ride` throws both arms out wide for balance while the barrel
   * runs away underneath; `brace` hauls them in tight behind the turret's shield.
   */
  protected extraHoldPose(hold: ArmHold, side: number, idle: ArmPose): ArmPose | null {
    if (hold === 'ride') {
      const bob = Math.sin(this.t * 7 + side * 1.4);
      return {
        ang: this.facing + side * (Math.PI / 2) + bob * 0.14,
        dist: 40 + bob * 4,
        scale: idle.scale * 1.15,
      };
    }
    if (hold === 'brace') {
      const shake = (Math.random() - 0.5) * 0.1;
      return {
        ang: this.holdAngle + side * 0.42 + shake,
        dist: 20 + Math.random() * 2,
        scale: idle.scale * 1.2,
      };
    }
    return null;
  }
}
