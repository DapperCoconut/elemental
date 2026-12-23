import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';

/**
 * Shared drawing kit for everything Gravity renders: the void-walker avatar (dark-star fists +
 * eyes + a tilted ring system over the crown), the well auras, and the one-shot effects every
 * gravity ability fires off.
 *
 * The generic halves — the tween-backed animation runner and the character rig itself — live in
 * ElementVisuals.ts and are shared with the other elements. What stays here is what makes
 * gravity gravity: the spiral arm, the palette, and the effects built out of it.
 *
 * Colours must come from the GRAVITY palette below. Gravity has no skin yet, but
 * every call still routes through the owner's `gravityColor` mapper, so the day one lands it is
 * a table edit in SkinsKit rather than a sweep through this file.
 */

/** `(base) => displayed` — SkinsKit.gravityColor bound to one owner. */
export type GravityColorFn = ColorFn;

export type { ArmGesture, ArmHold } from './ElementVisuals';

export const GRAVITY = {
  /** The dark everything is silhouetted against. */
  void: 0x0a0614,
  abyss: 0x1a0a2e,
  deep: 0x2d1155,
  /** The element's own light. */
  purple: 0x5511aa,
  amethyst: 0x8844cc,
  violet: 0xaa44ff,
  lilac: 0xccbbee,
  pale: 0xe8dcff,
  white: 0xffffff,
  /** A meteor: cold rock over a molten core. */
  ash: 0x2a1a12,
  rock: 0x5a4438,
  magma: 0xff4422,
  fire: 0xff8822,
  ember: 0xffcc44,
  /** The moon you can ride. */
  moon: 0xccbbee,
  moonlit: 0xf2ecff,
  moonDark: 0x6b5a86,
} as const;

/** One coherent set of shades. `dark → body → lit → hot` runs deep to bright. */
export interface GravityTones {
  dark: number;
  body: number;
  lit: number;
  hot: number;
  spark: number;
}

/** The player's own well. */
export const VOID_TONES: GravityTones = {
  dark: GRAVITY.abyss, body: GRAVITY.purple, lit: GRAVITY.violet, hot: GRAVITY.lilac, spark: GRAVITY.white,
};
/** The NPC's reads deeper and colder so two gravity fighters never blur together. */
export const NPC_TONES: GravityTones = {
  dark: GRAVITY.void, body: GRAVITY.deep, lit: GRAVITY.amethyst, hot: GRAVITY.violet, spark: GRAVITY.lilac,
};
/** Anything falling: rock on the way in, magma on the way out. */
export const METEOR_TONES: GravityTones = {
  dark: GRAVITY.ash, body: GRAVITY.rock, lit: GRAVITY.magma, hot: GRAVITY.fire, spark: GRAVITY.ember,
};
/** The moon itself. */
export const MOON_TONES: GravityTones = {
  dark: GRAVITY.moonDark, body: GRAVITY.moon, lit: GRAVITY.moonlit, hot: GRAVITY.white, spark: GRAVITY.white,
};

export const tonesFor = (owner: 'player' | 'npc'): GravityTones =>
  (owner === 'player' ? VOID_TONES : NPC_TONES);

// ── The primitive ─────────────────────────────────────────────────────────

/**
 * A spiral arm: a wedge of matter falling in. It is widest at its outer end and narrows to a
 * needle at the inner one, and its centreline *curls* — it never travels in a straight line,
 * because nothing near a well does.
 *
 * That curl is the whole read of the element. Fire licks outward, soul streams away, hunt tears
 * across, time pivots — gravity spirals in. Every ray, shockwave spoke, ejecta streak and
 * accretion band here is this one shape at a different scale.
 */
export function gravArm(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number,
  startAngle: number,
  outerR: number, innerR: number,
  halfW: number,
  /** Radians of sweep between the outer end and the inner one. */
  curl = 1.1,
): void {
  const STEPS = 14;
  const at = (f: number, side: number): [number, number] => {
    const r = outerR + (innerR - outerR) * f;
    const a = startAngle + curl * f;
    // Mass at the outer end, needle at the inner: the profile of something being drawn in.
    const w = side * halfW * Math.pow(1 - f, 0.68);
    // Width is measured along the tangent, so the arm keeps its thickness through the bend.
    const tx = -Math.sin(a), ty = Math.cos(a);
    return [cx + Math.cos(a) * r + tx * w, cy + Math.sin(a) * r + ty * w];
  };

  g.beginPath();
  const start = at(0, 1);
  g.moveTo(start[0], start[1]);
  for (let i = 1; i <= STEPS; i++) { const p = at(i / STEPS, 1); g.lineTo(p[0], p[1]); }
  for (let i = STEPS; i >= 0; i--) { const p = at(i / STEPS, -1); g.lineTo(p[0], p[1]); }
  g.closePath();
  g.fillPath();
}

/** Deterministic 0→1 noise. One meteor keeps the same silhouette frame to frame. */
export function rnd(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * An irregular rock outline: a closed polygon whose vertex radii are jittered by a seed, so the
 * same seed always produces the same lump. Leaves the path open for the caller to fill or stroke.
 */
export function rockPath(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number, r: number,
  spin: number, seed: number, jitter = 0.3, verts = 13,
): void {
  g.beginPath();
  for (let i = 0; i <= verts; i++) {
    const k = i % verts;
    const a = spin + (k / verts) * TAU;
    const rr = r * (1 - jitter * 0.5 + jitter * rnd(seed + k * 1.7));
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
}

/**
 * A tongue of flame or smoke torn off a moving body: widest where it leaves the source and
 * tapering to nothing, with a centreline that wanders further out the further it travels.
 *
 * This is the inverse profile of `gravArm` — mass at the *inner* end, not the outer — because a
 * trail is being shed, not drawn in.
 */
export function plume(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number, angle: number,
  len: number, halfW: number, wobble: number, phase: number,
): void {
  const STEPS = 12;
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const at = (f: number, side: number): [number, number] => {
    const along = len * f;
    const drift = Math.sin(f * 3.4 + phase) * wobble * f;
    const w = side * halfW * Math.pow(1 - f, 0.75) * (0.85 + 0.3 * Math.sin(f * 9 + phase * 2));
    const cross = drift + w;
    return [cx + ca * along - sa * cross, cy + sa * along + ca * cross];
  };
  g.beginPath();
  const start = at(0, 1);
  g.moveTo(start[0], start[1]);
  for (let i = 1; i <= STEPS; i++) { const p = at(i / STEPS, 1); g.lineTo(p[0], p[1]); }
  for (let i = STEPS; i >= 0; i--) { const p = at(i / STEPS, -1); g.lineTo(p[0], p[1]); }
  g.closePath();
  g.fillPath();
}

/**
 * A stellar flare: a star whose points are *pinched* rather than straight-sided, sampled from a
 * continuous polar curve so the waist between each pair of points curves inward.
 *
 * `points` must be even (2 = a single glare bar, 4 = the classic sparkle). `sharp` controls how
 * narrow the points get — higher is needlier.
 */
function starburst(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number,
  outer: number, inner: number,
  points: number, rot: number, sharp = 3,
): void {
  const STEPS = points * 14;
  g.beginPath();
  for (let i = 0; i <= STEPS; i++) {
    const a = rot + (i / STEPS) * TAU;
    const lobe = Math.pow(Math.abs(Math.cos((points / 2) * (a - rot))), sharp);
    const rr = inner + (outer - inner) * lobe;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fillPath();
}

export interface ArmLayerOpts {
  curl?: number;
  /** Bright bead at the outer end, where the mass is. Default true. */
  head?: boolean;
  /** Hard specular along the leading flank. Default true. */
  edge?: boolean;
}

/**
 * Layered arm: a dark outer shell, the body, a lit inner band, a hot needle, a bead of mass at
 * the outer end and a specular along the leading flank.
 *
 * The head bead does for gravity what the rounded fills do for fire: without it a ring of arms
 * reads as a pinwheel of spikes, and with it the same ring reads as matter in orbit.
 */
export function gravArmLayered(
  g: Phaser.GameObjects.Graphics,
  tint: GravityColorFn, tones: GravityTones,
  cx: number, cy: number,
  startAngle: number, outerR: number, innerR: number, halfW: number,
  alpha: number,
  opts: ArmLayerOpts = {},
): void {
  const curl = opts.curl ?? 1.1;

  g.fillStyle(tint(tones.dark), alpha * 0.8);
  gravArm(g, cx, cy, startAngle, outerR * 1.02, innerR, halfW * 1.4, curl);
  g.fillStyle(tint(tones.body), alpha * 0.92);
  gravArm(g, cx, cy, startAngle, outerR, innerR, halfW, curl);
  g.fillStyle(tint(tones.lit), alpha * 0.9);
  gravArm(g, cx, cy, startAngle, outerR * 0.97, innerR, halfW * 0.52, curl);
  g.fillStyle(tint(tones.hot), alpha * 0.85);
  gravArm(g, cx, cy, startAngle, outerR * 0.85, innerR, halfW * 0.2, curl);

  if (opts.edge !== false) {
    g.lineStyle(Math.max(0.7, halfW * 0.24), tint(tones.spark), alpha * 0.5);
    g.beginPath();
    for (let i = 0; i <= 10; i++) {
      const f = i / 10;
      const r = outerR + (innerR - outerR) * f;
      const a = startAngle + curl * f;
      const w = halfW * Math.pow(1 - f, 0.68);
      const x = cx + Math.cos(a) * r - Math.sin(a) * w;
      const y = cy + Math.sin(a) * r + Math.cos(a) * w;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokePath();
  }

  if (opts.head !== false) {
    const hx = cx + Math.cos(startAngle) * outerR;
    const hy = cy + Math.sin(startAngle) * outerR;
    g.fillStyle(tint(tones.body), alpha * 0.8);
    g.fillCircle(hx, hy, halfW * 1.15);
    g.fillStyle(tint(tones.lit), alpha * 0.9);
    g.fillCircle(hx, hy, halfW * 0.7);
    g.fillStyle(tint(tones.spark), alpha * 0.85);
    g.fillCircle(hx - halfW * 0.22, hy - halfW * 0.26, halfW * 0.3);
  }
}

export interface ImpactOpts {
  /** Rock ejecta thrown out. Defaults to radius/8. */
  rocks?: number;
  /** Dust plumes left behind. Defaults to radius/40. */
  dust?: number;
  /** Leave a crater scar. Default true. */
  crater?: boolean;
  depth?: number;
  duration?: number;
  tones?: GravityTones;
}

export interface ArmBurstOpts {
  speed?: number;
  spread?: number;
  angle?: number;
  size?: number;
  life?: number;
  depth?: number;
  fall?: number;
  tones?: GravityTones;
}

// ── GravityFx ─────────────────────────────────────────────────────────────

/**
 * One-shot gravity effects. Cheap to construct — build one per owner and hand it the owner's
 * colour mapper.
 */
export class GravityFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: GravityColorFn = (c) => c) {
    super(scene, tint);
  }

  /**
   * Expanding front, drawn as a lensing ring: a perfectly round rim with a violet ghost bent
   * out ahead of it and a dark band behind. Gravity's fronts don't wobble — space is smooth;
   * it's the *light* that gets bent.
   */
  ring(x: number, y: number, fromR: number, toR: number, color: number, duration: number, width = 4, depth = 6): void {
    const c = this.tint(color);
    this.anim(depth, duration, (g, t) => {
      const r = fromR + (toR - fromR) * easeOut(t);
      const fade = 1 - t * t;
      // Dark band behind the front: the space it has already swept clean.
      g.lineStyle(width * 1.9 * (1 - t * 0.5), this.tint(GRAVITY.abyss), 0.4 * fade);
      g.strokeCircle(x, y, r * 0.93);
      // Lensed ghost, running a beat ahead.
      g.lineStyle(width * 0.6 * (1 - t * 0.6), this.tint(GRAVITY.violet), 0.45 * fade);
      g.strokeCircle(x, y, r * 1.06);
      g.lineStyle(Math.max(0.5, width * (1 - t * 0.65)), c, 0.85 * fade);
      g.strokeCircle(x, y, r);
    });
  }

  /** Blown-out core — the first two frames of any real impact. */
  flash(x: number, y: number, radius: number, depth = 7, tones: GravityTones = VOID_TONES): void {
    this.flashIn(x, y, radius, tones.spark, tones.lit, depth);
  }

  /**
   * Matter thrown out of (or drawn into) a point along curling paths. `speed` negative pulls
   * inward, which is how every implosion in the element is drawn.
   */
  arms(x: number, y: number, count: number, opts: ArmBurstOpts = {}): void {
    const tones = opts.tones ?? VOID_TONES;
    const speed = opts.speed ?? 150;
    const spread = opts.spread ?? Math.PI;
    const baseAngle = opts.angle ?? 0;
    const size = opts.size ?? 3.4;
    const life = opts.life ?? 560;
    const fall = opts.fall ?? 0;
    const depth = opts.depth ?? 6;

    const parts = Array.from({ length: count }, () => ({
      a: baseAngle + (Math.random() - 0.5) * spread * 2,
      v: speed * (0.45 + Math.random() * 0.9),
      r: size * (0.55 + Math.random() * 0.85),
      curl: (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 1.1),
      delay: Math.random() * 0.18,
    }));

    this.anim(depth, life, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const d = p.v * easeOut(lt) * (life / 1000);
        const fade = 1 - lt * lt;
        gravArmLayered(
          g, this.tint, tones, x, y + fall * lt * lt,
          p.a + p.curl * lt * 0.5, Math.abs(d), Math.abs(d) - p.r * 5 * fade,
          p.r * fade, 0.9 * fade, { curl: p.curl * 0.5, edge: false },
        );
      }
    });
  }

  /** Broken rock tumbling out of an impact and falling back down. */
  rocks(x: number, y: number, count: number, radius: number, depth = 6): void {
    const bits = Array.from({ length: count }, () => {
      const a = Math.random() * TAU;
      return {
        cos: Math.cos(a), sin: Math.sin(a),
        v: radius * (1.2 + Math.random() * 1.5),
        r: 2 + Math.random() * 4,
        spin: (Math.random() - 0.5) * 18,
        spin0: Math.random() * TAU,
        facets: 5 + Math.floor(Math.random() * 3),
      };
    });
    this.anim(depth, 620, (g, t) => {
      for (const b of bits) {
        const d = b.v * easeOut(t) * 0.45;
        const ex = x + b.cos * d, ey = y + b.sin * d + radius * 0.9 * t * t;
        const fade = 1 - t * t;
        const spin = b.spin0 + b.spin * t;
        // A chunk, not a dot: an irregular polygon with a lit top face.
        for (const [shade, scale, off] of [[GRAVITY.ash, 1.15, 0], [GRAVITY.rock, 1, -0.6], [GRAVITY.magma, 0.42, -1]] as const) {
          g.fillStyle(this.tint(shade), (shade === GRAVITY.magma ? 0.8 : 0.95) * fade);
          g.beginPath();
          for (let i = 0; i <= b.facets; i++) {
            const a = spin + (i / b.facets) * TAU;
            const rr = b.r * scale * (0.75 + 0.35 * Math.sin(i * 2.3 + b.spin0));
            const px = ex + Math.cos(a) * rr, py = ey + off + Math.sin(a) * rr;
            if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
          }
          g.closePath();
          g.fillPath();
        }
      }
    });
  }

  /** Dust kicked up: hangs, spreads and settles. */
  dust(x: number, y: number, count: number, radius: number, depth = 5): void {
    const puffs = Array.from({ length: count }, () => ({
      ox: (Math.random() - 0.5) * radius,
      oy: (Math.random() - 0.5) * radius * 0.5,
      r: radius * (0.3 + Math.random() * 0.4),
      drift: (Math.random() - 0.5) * 26,
      delay: Math.random() * 0.25,
    }));
    this.anim(depth, 1400, (g, t) => {
      for (const p of puffs) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        g.fillStyle(this.tint(GRAVITY.rock), 0.26 * (1 - lt));
        g.fillCircle(x + p.ox + p.drift * lt, y + p.oy - 10 * lt, p.r * (0.5 + lt * 1.7));
      }
    });
  }

  /** A crater scar: a dark bowl with a raised lip and cooling cracks. */
  crater(x: number, y: number, radius: number, depth = 1, tones: GravityTones = METEOR_TONES): void {
    const cracks = Array.from({ length: 6 }, (_, i) => ({
      a: (i / 6) * TAU + Math.random() * 0.5,
      len: radius * (0.6 + Math.random() * 0.7),
      curl: (Math.random() - 0.5) * 0.8,
    }));
    this.anim(depth, 2600, (g, t) => {
      const a = t < 0.06 ? t / 0.06 : 1 - (t - 0.06) / 0.94;
      g.fillStyle(this.tint(GRAVITY.void), 0.6 * a);
      g.fillEllipse(x, y, radius * 2, radius * 1.3);
      g.fillStyle(this.tint(tones.dark), 0.5 * a);
      g.fillEllipse(x, y - radius * 0.06, radius * 1.6, radius * 1.05);
      g.lineStyle(2, this.tint(tones.body), 0.55 * a);
      g.strokeEllipse(x, y, radius * 2, radius * 1.3);
      for (const c of cracks) {
        // Cracks curl, because even a fracture near a well doesn't run straight.
        g.fillStyle(this.tint(tones.lit), 0.5 * a * (0.5 + 0.5 * Math.sin(t * 4 + c.a)));
        gravArm(g, x, y, c.a, c.len, radius * 0.3, 1.6, c.curl);
      }
    });
  }

  /**
   * The body of an impact: rock lobes blown out of the seat of the hit along curling paths,
   * over a hot core that flares and dies.
   */
  impactBloom(x: number, y: number, radius: number, duration: number, depth = 6, tones: GravityTones = METEOR_TONES): void {
    const lobes = Array.from({ length: 11 }, (_, i) => ({
      ang: (i / 11) * TAU + Math.random() * 0.3,
      len: 0.7 + Math.random() * 0.4,
      w: 0.12 + Math.random() * 0.07,
      curl: (i % 2 === 0 ? 1 : -1) * (0.5 + Math.random() * 0.6),
      delay: Math.random() * 0.16,
    }));
    this.anim(depth, duration, (g, t) => {
      const fade = t < 0.3 ? 1 : 1 - (t - 0.3) / 0.7;
      const core = easeOut(Math.min(1, t * 3.4));
      g.fillStyle(this.tint(tones.dark), 0.75 * fade);
      g.fillCircle(x, y, radius * 0.42 * core);
      g.fillStyle(this.tint(tones.body), 0.85 * fade);
      g.fillCircle(x, y, radius * 0.28 * core);
      for (const l of lobes) {
        const lt = Math.max(0, (t - l.delay) / (1 - l.delay));
        const grow = easeOut(Math.min(1, lt * 2.2));
        gravArmLayered(
          g, this.tint, tones, x, y,
          l.ang + lt * l.curl * 0.6,
          radius * l.len * grow, radius * 0.15,
          radius * l.w * (1 - lt * 0.3), 0.92 * fade, { curl: l.curl, edge: false },
        );
      }
      if (t < 0.35) {
        g.fillStyle(this.tint(tones.spark), (1 - t / 0.35) * 0.9);
        g.fillCircle(x, y, radius * 0.2);
      }
    });
  }

  /** Full impact: flash, rock bloom, two lensing fronts, ejecta, dust and a crater. */
  impact(x: number, y: number, radius: number, opts: ImpactOpts = {}): void {
    const tones = opts.tones ?? METEOR_TONES;
    const rocks = opts.rocks ?? Math.max(5, Math.round(radius / 8));
    const dust = opts.dust ?? Math.max(2, Math.round(radius / 40));
    const dur = opts.duration ?? Math.round(340 + radius * 1.3);
    const depth = opts.depth ?? 6;

    if (opts.crater !== false) this.crater(x, y, radius * 0.5, 1, tones);
    this.impactBloom(x, y, radius * 0.7, dur, depth, tones);
    this.flash(x, y, radius * 0.34, depth + 1, tones);
    this.ring(x, y, radius * 0.18, radius, tones.lit, Math.round(dur * 0.7), 5, depth);
    this.scene.time.delayedCall(90, () => this.ring(x, y, radius * 0.15, radius * 1.35, GRAVITY.violet, dur, 3.5, depth));
    this.rocks(x, y, rocks, radius, depth);
    this.dust(x, y, dust, radius * 0.65, depth - 1);
  }

  /**
   * A well: matter spiralling into a dark core with a lensed photon ring around it. This is
   * gravity's signature, and every pull in the element resolves to it.
   *
   * `follow` lets it track a moving cursor through a hold.
   */
  well(
    x: number, y: number, radius: number, duration: number,
    follow?: () => { x: number; y: number } | null,
    depth = 5, tones: GravityTones = VOID_TONES,
  ): void {
    const streams = Array.from({ length: 9 }, (_, i) => ({
      ang: (i / 9) * TAU, spin: 0.8 + (i % 3) * 0.4, phase: i / 9,
    }));
    this.anim(depth, duration, (g, t) => {
      const pos = follow?.() ?? null;
      const cx = pos ? pos.x : x;
      const cy = pos ? pos.y : y;

      for (const s of streams) {
        const lt = (t * (1 + s.phase) * 1.6 + s.phase) % 1;
        const r = radius * (1 - easeIn(lt));
        gravArmLayered(g, this.tint, tones, cx, cy,
          s.ang + t * s.spin * TAU, r, r * 0.25, 3.6 * (1 - lt * 0.6), 0.85 * (1 - lt * 0.4),
          { curl: 1.5, edge: false });
      }
      // Accretion disc, then the event horizon, then the photon ring bent around it.
      g.fillStyle(this.tint(tones.body), 0.3);
      g.fillEllipse(cx, cy, radius * 1.3, radius * 0.45);
      g.fillStyle(this.tint(GRAVITY.void), 0.95);
      g.fillCircle(cx, cy, radius * 0.2);
      g.lineStyle(2.4, this.tint(tones.hot), 0.8);
      g.strokeCircle(cx, cy, radius * 0.27);
      g.lineStyle(1.2, this.tint(tones.spark), 0.5);
      g.strokeCircle(cx, cy, radius * 0.33);
    });
  }

  /**
   * A tear in spacetime along a line: the rift itself, the light bent either side of it, and
   * the debris being pulled toward the seam. Space Slash's telegraph and its release both read
   * off this.
   */
  rift(
    x1: number, y1: number, x2: number, y2: number,
    duration = 500, depth = 6, tones: GravityTones = VOID_TONES,
  ): void {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    const px = -Math.sin(angle), py = Math.cos(angle);
    const teeth = Phaser.Math.Clamp(Math.round(dist / 26), 3, 24);
    const seeds = Array.from({ length: teeth }, (_, i) => ({
      f: (i + 0.5) / teeth,
      side: i % 2 === 0 ? 1 : -1,
      len: 10 + Math.random() * 16,
      curl: (Math.random() - 0.5) * 1.6,
    }));
    this.anim(depth, duration, (g, t) => {
      // The seam widens, holds, then snaps shut.
      const open = t < 0.3 ? easeOut(t / 0.3) : 1 - easeIn(Math.max(0, (t - 0.6) / 0.4));
      if (open <= 0) return;
      // Light bent either side of the tear.
      for (const s of [1, -1]) {
        g.lineStyle(3 * open, this.tint(tones.lit), 0.35 * open);
        g.lineBetween(x1 + px * s * 5 * open, y1 + py * s * 5 * open, x2 + px * s * 5 * open, y2 + py * s * 5 * open);
      }
      // The tear: black at the centre with a hot lip.
      g.lineStyle(7 * open, this.tint(GRAVITY.void), 0.9 * open);
      g.lineBetween(x1, y1, x2, y2);
      g.lineStyle(2.5 * open, this.tint(tones.hot), 0.95 * open);
      g.lineBetween(x1, y1, x2, y2);
      g.lineStyle(1 * open, this.tint(tones.spark), 0.8 * open);
      g.lineBetween(x1, y1, x2, y2);
      // Matter falling into the seam along both flanks.
      for (const s of seeds) {
        const bx = x1 + (x2 - x1) * s.f + px * s.side * s.len * (1 - open) * 1.6;
        const by = y1 + (y2 - y1) * s.f + py * s.side * s.len * (1 - open) * 1.6;
        gravArmLayered(g, this.tint, tones, bx, by,
          angle + (s.side > 0 ? Math.PI / 2 : -Math.PI / 2), s.len * open, 2, 2.4 * open, 0.7 * open,
          { curl: s.curl, edge: false, head: false });
      }
    });
  }

  /**
   * A star coming apart on the floor: its flare blows open while the core it was wrapped around
   * pinches shut. Pairs with `drawStar` so a Starfall landing resolves the same shape it fell as.
   */
  starBurst(x: number, y: number, radius: number, depth = 8, tones: GravityTones = VOID_TONES): void {
    this.anim(depth, 420, (g, t) => {
      const grow = easeOut(t);
      const fade = 1 - t * t;
      g.fillStyle(this.tint(tones.lit), 0.45 * fade);
      starburst(g, x, y, radius * (0.35 + grow * 0.85), 2, 4, t * 1.4, 3.2);
      g.fillStyle(this.tint(tones.spark), 0.8 * fade);
      starburst(g, x, y, radius * (0.2 + grow * 0.45), 1.4, 4, -t * 2.2, 2.6);
      // The core it was built around, pinching shut as the light leaves.
      g.fillStyle(this.tint(GRAVITY.void), 0.75 * (1 - grow));
      g.fillCircle(x, y, radius * 0.17 * (1 - grow));
    });
  }

  /** Ignition burst for an aura or a summon: arms falling inward and locking into orbit. */
  bloom(x: number, y: number, radius: number, count = 8, depth = 5, tones: GravityTones = VOID_TONES): void {
    const seeds = Array.from({ length: count }, (_, i) => ({ ang: (i / count) * TAU, delay: (i % 3) * 0.06 }));
    this.anim(depth, 460, (g, t) => {
      const fade = 1 - easeIn(t);
      for (const s of seeds) {
        const lt = Math.max(0, (t - s.delay) / (1 - s.delay));
        const outer = radius * (1.6 - easeOut(lt) * 0.8);
        gravArmLayered(g, this.tint, tones, x, y, s.ang + lt * 0.9,
          outer, outer * 0.55, radius * 0.13, 0.85 * fade, { curl: 1.2, edge: false });
      }
    });
    this.ring(x, y, radius * 1.5, radius * 0.6, tones.lit, 400, 3.5, depth);
  }

  // ── Caller-owned Graphics painters ──────────────────────────────────────



  /**
   * A magma pool left by a meteor: a crusted rim over a molten centre, with the crust visibly
   * cracking as it cools.
   */
  static drawFirePool(
    g: Phaser.GameObjects.Graphics, tint: GravityColorFn,
    x: number, y: number, radius: number, t: number, alpha: number,
  ): void {
    const segs = 14;
    g.fillStyle(tint(GRAVITY.ash), 0.75 * alpha);
    g.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i % segs) / segs * TAU;
      const r = radius * (0.95 + 0.12 * Math.sin(t * 1.6 + i * 1.9));
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.72;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fillPath();
    g.fillStyle(tint(GRAVITY.magma), 0.6 * alpha);
    g.fillEllipse(x, y, radius * 1.4, radius * 1);
    g.fillStyle(tint(GRAVITY.fire), 0.55 * alpha * (0.7 + 0.3 * Math.sin(t * 3)));
    g.fillEllipse(x, y, radius * 0.9, radius * 0.62);
    // Crust plates floating on it.
    for (let i = 0; i < 4; i++) {
      const a = t * 0.4 + (i / 4) * TAU;
      g.fillStyle(tint(GRAVITY.rock), 0.85 * alpha);
      gravArm(g, x, y, a, radius * 0.8, radius * 0.25, radius * 0.16, 0.7);
    }
    g.fillStyle(tint(GRAVITY.ember), 0.8 * alpha * (0.5 + 0.5 * Math.sin(t * 5)));
    g.fillCircle(x, y, radius * 0.14);
  }


  /**
   * The Gravity Anchor: a driven spike with the space around it visibly bent, and the tether
   * running from it to whatever it has hold of.
   */
  static drawAnchor(
    g: Phaser.GameObjects.Graphics, tint: GravityColorFn, tones: GravityTones,
    ax: number, ay: number, tx: number, ty: number, t: number, strain: number,
  ): void {
    // The tether: a curling line, bowed by the strain on it.
    const dx = tx - ax, dy = ty - ay;
    const dist = Math.hypot(dx, dy) || 1;
    const px = -dy / dist, py = dx / dist;
    const steps = Phaser.Math.Clamp(Math.round(dist / 14), 3, 26);
    const bow = -Math.min(30, dist * 0.14) * (1 - strain);
    g.lineStyle(3, tint(tones.dark), 0.7);
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const off = bow * Math.sin(Math.PI * f);
      const cx = ax + dx * f + px * off, cy = ay + dy * f + py * off;
      if (i === 0) g.moveTo(cx, cy); else g.lineTo(cx, cy);
    }
    g.strokePath();
    g.lineStyle(1.4, tint(tones.hot), 0.55 + strain * 0.4);
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const off = bow * Math.sin(Math.PI * f);
      const cx = ax + dx * f + px * off, cy = ay + dy * f + py * off;
      if (i === 0) g.moveTo(cx, cy); else g.lineTo(cx, cy);
    }
    g.strokePath();

    // The anchor: a well pinned to the floor, with arms turning around it.
    g.fillStyle(tint(GRAVITY.void), 0.55);
    g.fillEllipse(ax, ay, 34, 13);
    for (let i = 0; i < 4; i++) {
      const a = -t * 1.4 + (i / 4) * TAU;
      gravArmLayered(g, tint, tones, ax, ay, a, 17, 5, 3, 0.85, { curl: 1.3, edge: false });
    }
    g.fillStyle(tint(GRAVITY.void), 1);
    g.fillCircle(ax, ay, 5);
    g.lineStyle(2, tint(tones.hot), 0.9);
    g.strokeCircle(ax, ay, 7 + Math.sin(t * 6) * 0.8);
  }



  // ── Anti-Grav (F+) ──────────────────────────────────────────────────────


  // ── Moon Rider (Q+) ─────────────────────────────────────────────────────





}

// ── GravityWell ───────────────────────────────────────────────────────────




// ── GravityAvatar ─────────────────────────────────────────────────────────

/** Concentric discs of one dark-star fist, outermost first. */
const GRAVITY_AVATAR: AvatarSpec = {
  hands: [
    { r: 11, color: GRAVITY.purple, alpha: 0.3 },
    { r: 6.8, color: GRAVITY.amethyst, alpha: 0.95 },
    // Gravity's hands are the only ones here whose *core* is darker than their shell — a fist
    // with a hole in it reads as a well without needing anything else.
    { r: 3.4, color: GRAVITY.void, alpha: 1 },
    { r: 1.5, color: GRAVITY.pale, alpha: 1, ox: -2.4, oy: -2.4 },
  ],
  eyeWhite: GRAVITY.pale,
  eyePupil: GRAVITY.void,
  // Heavy: a lot of drag, and it smears along its travel.
  squash: { div: 10, x: 0.6, y: 0.3 },
};

/**
 * The gravity character rig: a plain violet orb (the baked `elem-gravity` texture), two
 * dark-star fists, a pair of eyes, and one tilted ring with a single moon orbiting the crown —
 * a ringed planet. The ring is the only accessory; the body alone says "gravity".
 *
 * The orb carries a faint nebula swirl with twinkling stars, and each fist drags a little
 * captured mote round it. Mastery adds regalia: a second crossed ring (an armillary), a small
 * black hole with a white photon ring hanging over the crown, three motes orbiting the body,
 * a wider, brighter primary ring, white eyes and wide photon-rimmed event horizons on the fists.
 */
export class GravityAvatar extends BaseAvatar {
  private fx: GravityFx;
  private tones: GravityTones;
  /** Riding the moon — the rig sits higher and the ring tilts flat. */
  private riding = false;

  constructor(scene: Phaser.Scene, tint: GravityColorFn, tones: GravityTones = VOID_TONES, depth = 6) {
    super(scene, tint, depth, GRAVITY_AVATAR);
    this.fx = new GravityFx(scene, tint);
    this.tones = tones;
    if (tones !== VOID_TONES) {
      this.forEachHandLayer(1, (shell) => shell.setFillStyle(this.tint(tones.lit), 0.95));
    }
  }

  /** Moon Rider is up: the ring flattens out into an orbital plane. */
  setRiding(on: boolean): void { this.riding = on; }

  /**
   * Mastery tell — white eyes and a much wider event horizon with a hard photon rim on each
   * fist; `drawExtras` widens and brightens the ring. Shape changes, not just brighter tints.
   */
  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? GRAVITY.white : GRAVITY.pale);
    this.forEachHandLayer(0, (halo) => {
      halo.setRadius(on ? 15 : 11);
      halo.setFillStyle(this.tint(on ? this.tones.lit : GRAVITY.purple), on ? 0.34 : 0.3);
    });
    this.forEachHandLayer(1, (shell) => {
      if (on) shell.setStrokeStyle(1.6, this.tint(GRAVITY.pale), 0.9);
      else shell.setStrokeStyle();
    });
  }

  /** Fast-moving fists shed matter, which curls as it goes. */
  protected emitTrail(x: number, y: number): void {
    this.fx.arms(x, y, 1, { speed: 14, size: 2.2, life: 620, depth: 5, tones: this.tones });
  }

  /** A soft violet well pooled under the character. */
  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const k = this.intensity * (this.mastered ? 1.15 : 1);
    g.fillStyle(this.tint(this.tones.body), a * (this.mastered ? 0.32 : 0.24) * k);
    g.fillCircle(x, y, 28 * k);
    g.fillStyle(this.tint(GRAVITY.void), a * 0.3 * k);
    g.fillEllipse(x, y + 8, 38 * k, 14 * k);

    if (this.mastered) {
      // Three captured motes on a wide, tilted orbit round the whole body.
      for (let i = 0; i < 3; i++) {
        const ang = this.t * 1.6 + (i / 3) * TAU;
        const px = x + Math.cos(ang) * 30, py = y + 2 + Math.sin(ang) * 11;
        g.fillStyle(this.tint(this.tones.lit), a * 0.35);
        g.fillCircle(px, py, 4.5);
        g.fillStyle(this.tint(GRAVITY.white), a * 1.1);
        g.fillCircle(px, py, 1.8);
        // A short curling tail behind each mote.
        g.fillStyle(this.tint(this.tones.hot), a * 0.55);
        gravArm(g, x, y + 2, ang - 0.9, 30, 30, 1.6, 0.8);
      }
    }
  }

  /**
   * Nebula on the orb: two faint dark spiral arms winding into the belly and a scatter of
   * twinkling stars. Painted at low alpha so the violet body stays the identity.
   */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const spin = this.t * 0.5;
    g.fillStyle(this.tint(GRAVITY.void), 0.28 * alpha);
    for (let i = 0; i < 2; i++) {
      gravArm(g, x, y + 3, spin + i * Math.PI, 17, 2, 5, 1.8);
    }
    g.fillStyle(this.tint(this.tones.lit), 0.22 * alpha);
    gravArm(g, x, y + 3, spin + Math.PI * 0.5, 15, 2, 2.4, 1.8);
    g.fillStyle(this.tint(GRAVITY.void), 0.5 * alpha);
    g.fillCircle(x, y + 3, this.mastered ? 3.2 : 2.4);
    if (this.mastered) {
      g.lineStyle(1, this.tint(GRAVITY.white), 0.8 * alpha);
      g.strokeCircle(x, y + 3, 3.6);
    }
    const stars: [number, number][] = [[-11, 6], [9, 10], [12, -1], [-6, 13], [3, 15], [-14, -2]];
    stars.forEach(([sx, sy], i) => {
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(this.t * 2.2 + i * 1.7));
      g.fillStyle(this.tint(GRAVITY.pale), tw * 0.85 * alpha);
      g.fillCircle(x + sx, y + sy, i % 2 === 0 ? 0.9 : 0.6);
    });
  }

  /**
   * The ring: an inclined band of matter orbiting the crown with one moon riding it. Rooted
   * above the head so it stays clear of the face, and drawn over the sprite so the near half
   * passes in front of the crown — which is what sells it as an orbit rather than a halo.
   */
  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    const m = this.mastered;
    const rootY = y - 19;
    const scale = (m ? 1.12 : 1) * (0.94 + this.intensity * 0.08);
    // Riding the moon flattens the ring into a proper orbital plane.
    const tiltY = this.riding ? 0.16 : 0.3;
    const rx = 24 * scale;
    const ry = rx * tiltY;
    const lean = 0.16;
    const segs = 30;
    const at = (ang: number) => {
      const ox = Math.cos(ang) * rx, oy = Math.sin(ang) * ry;
      return { px: x + ox * Math.cos(lean) - oy * Math.sin(lean), py: rootY + ox * Math.sin(lean) + oy * Math.cos(lean) };
    };
    const arc = (half: number) => {
      g.beginPath();
      for (let i = 0; i <= segs / 2; i++) {
        const { px, py } = at(Math.PI * (half + i / (segs / 2)));
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.strokePath();
    };
    const moonAng = this.t * 1.1;
    const moonNear = Math.sin(moonAng) > 0;
    const drawMoon = () => {
      const { px, py } = at(moonAng);
      const r = (moonNear ? 3.4 : 2.6) * (m ? 1.25 : 1) * scale;
      if (m) {
        g.fillStyle(this.tint(this.tones.lit), 0.3 * a);
        g.fillCircle(px, py, r * 2);
      }
      g.fillStyle(this.tint(GRAVITY.moonDark), 0.95 * alpha);
      g.fillCircle(px, py, r);
      g.fillStyle(this.tint(GRAVITY.moon), 0.95 * alpha);
      g.fillCircle(px - r * 0.22, py - r * 0.24, r * 0.72);
      g.fillStyle(this.tint(GRAVITY.moonlit), 0.8 * a);
      g.fillCircle(px - r * 0.4, py - r * 0.42, r * 0.32);
    };

    // Far half, then a far-side moon, then the near half, then a near-side moon — that
    // ordering is the depth cue.
    g.lineStyle((m ? 3.2 : 2.6) * scale, this.tint(this.tones.body), 0.85 * alpha);
    arc(1);
    if (!moonNear) drawMoon();
    if (m) {
      g.lineStyle(5.5 * scale, this.tint(this.tones.lit), 0.25 * a);
      arc(0);
    }
    g.lineStyle((m ? 3.4 : 2.6) * scale, this.tint(m ? this.tones.hot : this.tones.lit), 0.95 * alpha);
    arc(0);
    if (moonNear) drawMoon();

    // A captured mote circling each fist.
    for (let i = 0; i < 2; i++) {
      const ang = this.t * (i === 0 ? 4 : -4.4) + i * 2;
      const hx = this.armX[i] + Math.cos(ang) * 9, hy = this.armY[i] + Math.sin(ang) * 4.5;
      g.fillStyle(this.tint(m ? GRAVITY.white : this.tones.hot), 0.9 * alpha);
      g.fillCircle(hx, hy, m ? 1.6 : 1.2);
    }

    if (!m) return;

    // Second ring, crossed against the first: the armillary only a mastered walker carries.
    const lean2 = -0.5;
    const rx2 = rx * 0.82, ry2 = rx2 * 0.32;
    const at2 = (ang: number) => {
      const ox = Math.cos(ang) * rx2, oy = Math.sin(ang) * ry2;
      return { px: x + ox * Math.cos(lean2) - oy * Math.sin(lean2), py: rootY - 2 + ox * Math.sin(lean2) + oy * Math.cos(lean2) };
    };
    g.lineStyle(2 * scale, this.tint(GRAVITY.white), 0.8 * alpha);
    g.beginPath();
    for (let i = 0; i <= segs; i++) {
      const { px, py } = at2((i / segs) * TAU);
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokePath();
    const bead = at2(-this.t * 1.7);
    g.fillStyle(this.tint(GRAVITY.white), alpha);
    g.fillCircle(bead.px, bead.py, 1.8 * scale);

    // A small black hole hung over the crown: void disc, a white photon ring, a lensed arc.
    // High enough to clear the over-head health bar (y-39..y-31), which sits above the rig.
    const hx = x, hy = rootY - 31 * scale;
    const pr = 5.2 * scale;
    g.fillStyle(this.tint(this.tones.lit), 0.28 * a);
    g.fillCircle(hx, hy, pr * 2.1);
    g.lineStyle(2.4 * scale, this.tint(this.tones.hot), 0.85 * alpha);
    g.beginPath();
    g.arc(hx, hy, pr * 1.55, this.t * 2, this.t * 2 + Math.PI * 1.2, false);
    g.strokePath();
    g.fillStyle(this.tint(GRAVITY.void), alpha);
    g.fillCircle(hx, hy, pr);
    g.lineStyle(1.4 * scale, this.tint(GRAVITY.white), 0.95 * alpha);
    g.strokeCircle(hx, hy, pr + 0.6);
  }
}
