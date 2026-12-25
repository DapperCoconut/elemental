import Phaser from 'phaser';
import { ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';
import { isRageTint, rageBlast, rageBolt, rageSteam } from './skins/RageFx';

/**
 * The electric drawing primitives: the palette, the bolt, and the one-shot effects built out of
 * them. The Roman soldier, his spear, conduits, sparks and dragon are in `ElectricityRoman.ts`.
 *
 * Colours come from the ELECTRIC palette and route through the owner's colour mapper; the Rage
 * skin's palette is keyed to these exact values.
 */

/** `(base) => displayed` — a skin colour mapper bound to one owner. */
export type ElectricColorFn = ColorFn;

export const ELECTRIC = {
  /** Burnt ground and the dark side of a live wire. */
  tar: 0x120c00,
  ash: 0x3a2a00,
  copper: 0x8a5a00,
  amber: 0xcc8800,
  current: 0xffaa00,
  live: 0xffcc22,
  volt: 0xffee00,
  neon: 0xffff66,
  white: 0xffffff,
  /** Storm side — the NPC's charge and everything that falls out of a cloud. */
  abyss: 0x0e1a2a,
  steel: 0x224466,
  cobalt: 0x3377bb,
  arc: 0x66aaee,
  sky: 0x88ccff,
  pale: 0xcce8ff,
  /** Ball lightning runs violet so a loose orb never blurs into the caster's own sparks. */
  violet: 0x7733cc,
  plasma: 0xaa66ff,
  orchid: 0xcc88ff,
  /** Theseus' Binds: the orange afterburn a bound body is left with. */
  ember: 0xff6600,
  flare: 0xff9900,
} as const;

/** One coherent set of shades for a bolt. `shell → glow → body → hot → core` runs dark to white. */
export interface BoltTones {
  shell: number;
  glow: number;
  body: number;
  hot: number;
  core: number;
}

/** The player's own current: hot yellow, the colour the whole element is keyed to. */
export const LIVE_TONES: BoltTones = {
  shell: ELECTRIC.ash, glow: ELECTRIC.amber, body: ELECTRIC.current,
  hot: ELECTRIC.volt, core: ELECTRIC.white,
};
/** The NPC runs cold blue, so two electricity fighters never blur together mid-fight. */
export const NPC_TONES: BoltTones = {
  shell: ELECTRIC.abyss, glow: ELECTRIC.steel, body: ELECTRIC.cobalt,
  hot: ELECTRIC.sky, core: ELECTRIC.pale,
};
/** Ball lightning and anything else that is loose, unstable and not attached to a caster. */
export const PLASMA_TONES: BoltTones = {
  shell: 0x1a0a2a, glow: ELECTRIC.violet, body: ELECTRIC.plasma,
  hot: ELECTRIC.orchid, core: ELECTRIC.white,
};
/** Storm clouds and everything that falls out of one. */
export const STORM_TONES: BoltTones = {
  shell: ELECTRIC.abyss, glow: ELECTRIC.cobalt, body: ELECTRIC.arc,
  hot: ELECTRIC.sky, core: ELECTRIC.white,
};
export const tonesFor = (owner: 'player' | 'npc'): BoltTones =>
  (owner === 'player' ? LIVE_TONES : NPC_TONES);

// ── The primitive ─────────────────────────────────────────────────────────

export interface Pt { x: number; y: number }

export interface BoltOpts {
  /** Sideways wander of the midpoints in px. Defaults to 12% of the span. */
  amplitude?: number;
  /** Kinks along the shaft. Defaults to one every ~22px, clamped to 3–26. */
  segments?: number;
}

/**
 * A bolt: a jagged polyline whose midpoints are re-rolled from scratch on the frame it is drawn.
 *
 * That re-rolling is the whole identity of the element. Every other primitive in the game is a
 * fixed shape that gets tweened; a bolt is never the same shape twice, and drawing one from a
 * cached path immediately reads as a static decal of lightning rather than lightning. Callers
 * that animate a bolt must call this inside the draw callback, not outside it.
 *
 * Both ends are pinned and the wander peaks in the middle, so a bolt always visibly connects the
 * two points it was asked to connect.
 */
export function boltPoints(
  x1: number, y1: number, x2: number, y2: number,
  opts: BoltOpts = {},
): Pt[] {
  const dx = x2 - x1, dy = y2 - y1;
  const span = Math.hypot(dx, dy) || 1;
  const segs = opts.segments ?? Phaser.Math.Clamp(Math.round(span / 22), 3, 26);
  const amp = opts.amplitude ?? span * 0.12;
  const px = -dy / span, py = dx / span;
  const ux = dx / span, uy = dy / span;

  const pts: Pt[] = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const pinned = i === 0 || i === segs;
    // Taper the wander toward the ends so the bolt starts and finishes where it was aimed.
    const taper = Math.sin(f * Math.PI);
    const off = pinned ? 0 : (Math.random() - 0.5) * 2 * amp * taper;
    // A little slide along the shaft as well — evenly spaced kinks read as a zigzag decoration.
    const slide = pinned ? 0 : (Math.random() - 0.5) * (span / segs) * 0.55;
    pts.push({
      x: x1 + dx * f + px * off + ux * slide,
      y: y1 + dy * f + py * off + uy * slide,
    });
  }
  return pts;
}

/**
 * Short forks thrown off a parent bolt. Real lightning branches; a single unbranched line reads
 * as a laser, which is a different element entirely.
 */
export function boltBranches(pts: Pt[], count: number, lenFrac = 0.32): Pt[][] {
  if (pts.length < 3 || count <= 0) return [];
  const head = pts[0], tail = pts[pts.length - 1];
  const span = Math.hypot(tail.x - head.x, tail.y - head.y) || 1;
  const out: Pt[][] = [];
  for (let i = 0; i < count; i++) {
    const at = 1 + Math.floor(Math.random() * (pts.length - 2));
    const root = pts[at];
    // Forks lean forward off the parent, the way a real discharge keeps its momentum.
    const base = Math.atan2(tail.y - head.y, tail.x - head.x);
    const ang = base + (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.8);
    const len = span * lenFrac * (0.45 + Math.random() * 0.8);
    out.push(boltPoints(
      root.x, root.y,
      root.x + Math.cos(ang) * len, root.y + Math.sin(ang) * len,
      { segments: 4, amplitude: len * 0.2 },
    ));
  }
  return out;
}

function tracePath(g: Phaser.GameObjects.Graphics, pts: Pt[]): void {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.strokePath();
}

export interface BoltLayerOpts {
  /** Forks thrown off the shaft. Default 0. */
  branches?: number;
  /** Bright beads at the kinks. They are what stops a stack of strokes reading as a ribbon. */
  nodes?: boolean;
}

/**
 * Layered bolt: a wide soft corona, a body, a hot inner line, a white filament, and beads of
 * light at the kinks.
 *
 * The beads matter as much as the strokes. Four concentric lines along the same path blur into
 * one fat ribbon at gameplay zoom; a bright pip at every other vertex breaks that up and makes
 * the shaft read as a chain of discharges instead.
 */
export function boltLayered(
  g: Phaser.GameObjects.Graphics,
  tint: ElectricColorFn, tones: BoltTones,
  pts: Pt[], width: number, alpha: number,
  opts: BoltLayerOpts = {},
): void {
  if (pts.length < 2) return;
  // Rage skin: every bolt is drawn as a red-hot heat streak instead (same points, same timing).
  if (isRageTint(tint)) { rageBolt(g, tint, tones, pts, width, alpha, opts); return; }

  const forks = opts.branches ? boltBranches(pts, opts.branches) : [];
  for (const f of forks) {
    g.lineStyle(width * 1.5, tint(tones.glow), alpha * 0.2);
    tracePath(g, f);
    g.lineStyle(width * 0.7, tint(tones.hot), alpha * 0.65);
    tracePath(g, f);
    g.lineStyle(width * 0.28, tint(tones.core), alpha * 0.85);
    tracePath(g, f);
  }

  g.lineStyle(width * 3.4, tint(tones.glow), alpha * 0.18);
  tracePath(g, pts);
  g.lineStyle(width * 1.9, tint(tones.body), alpha * 0.5);
  tracePath(g, pts);
  g.lineStyle(width, tint(tones.hot), alpha * 0.9);
  tracePath(g, pts);
  g.lineStyle(width * 0.38, tint(tones.core), alpha);
  tracePath(g, pts);

  if (opts.nodes !== false) {
    for (let i = 1; i < pts.length - 1; i += 2) {
      g.fillStyle(tint(tones.hot), alpha * 0.55);
      g.fillCircle(pts[i].x, pts[i].y, width * 0.95);
      g.fillStyle(tint(tones.core), alpha * 0.9);
      g.fillCircle(pts[i].x, pts[i].y, width * 0.36);
    }
  }
}

export interface SparkOpts {
  speed?: number;
  spread?: number;
  angle?: number;
  size?: number;
  life?: number;
  depth?: number;
  /** Downward drift in px over the spark's life. Sparks are hot metal — they fall. */
  fall?: number;
  tones?: BoltTones;
}

export interface DischargeOpts {
  /** Bolts thrown out of the blast. Defaults to radius/9. */
  arms?: number;
  /** Sparks flung clear. Defaults to radius/4. */
  sparks?: number;
  /** Leave a branching burn on the ground. Default true. */
  scorch?: boolean;
  depth?: number;
  duration?: number;
  tones?: BoltTones;
}

// ── ElectricityFx ─────────────────────────────────────────────────────────

/**
 * One-shot electric effects. Cheap to construct — build one per owner and hand it that owner's
 * colour mapper.
 */
export class ElectricityFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: ElectricColorFn = (c) => c) {
    super(scene, tint);
  }

  /** Blown-out core — the first two frames of any real impact. */
  flash(x: number, y: number, radius: number, depth = 7, tones: BoltTones = LIVE_TONES): void {
    this.flashIn(x, y, radius, tones.core, tones.hot, depth);
  }

  /**
   * A live arc between two points, re-rolled every frame for its whole (short) life. This is the
   * workhorse: chain shocks, the tether from a bolt to a body, the crackle between two hands.
   */
  arc(
    x1: number, y1: number, x2: number, y2: number,
    opts: { width?: number; duration?: number; depth?: number; branches?: number; tones?: BoltTones } = {},
  ): void {
    const tones = opts.tones ?? LIVE_TONES;
    const width = opts.width ?? 2.4;
    const branches = opts.branches ?? 1;
    this.anim(opts.depth ?? 8, opts.duration ?? 150, (g, t) => {
      // Flickers rather than fading smoothly — a dimmer switch is the wrong verb for an arc.
      const fade = (1 - t) * (0.65 + Math.random() * 0.35);
      boltLayered(g, this.tint, tones, boltPoints(x1, y1, x2, y2), width, fade, { branches });
    });
  }

  /**
   * Chain shock: an arc plus a pop at each end. Used wherever current jumps from a source to a
   * body, so a tick of shock damage has a visible cause rather than just a number.
   */
  chain(x1: number, y1: number, x2: number, y2: number, tones: BoltTones = LIVE_TONES, depth = 8): void {
    this.arc(x1, y1, x2, y2, { width: 2.6, duration: 170, depth, branches: 2, tones });
    this.flash(x2, y2, 12, depth + 1, tones);
    this.sparks(x2, y2, 5, { speed: 110, size: 2, life: 300, depth, tones });
  }

  /**
   * Expanding shock front, drawn as a closed bolt loop whose kinks are re-rolled each frame, so
   * the front visibly crackles outward instead of scaling like a disc.
   */
  ring(x: number, y: number, fromR: number, toR: number, color: number, duration: number, width = 4, depth = 6): void {
    const c = this.tint(color);
    const segs = Phaser.Math.Clamp(Math.round(toR / 5), 16, 72);
    this.anim(depth, duration, (g, t) => {
      const r = fromR + (toR - fromR) * easeOut(t);
      const fade = 1 - t * t;
      const jag = Math.max(1.5, r * 0.055);
      const pts: Pt[] = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i % segs) / segs * TAU;
        const rr = r + (Math.random() - 0.5) * jag;
        pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
      }
      g.lineStyle(Math.max(0.5, width * 2.4 * (1 - t * 0.6)), c, 0.16 * fade);
      tracePath(g, pts);
      g.lineStyle(Math.max(0.5, width * (1 - t * 0.6)), c, 0.75 * fade);
      tracePath(g, pts);
      g.lineStyle(Math.max(0.4, width * 0.35), this.tint(ELECTRIC.white), 0.85 * fade);
      tracePath(g, pts);
    });
  }

  /** Flung sparks: hot pips that streak along their own velocity and sink as they cool. */
  sparks(x: number, y: number, count: number, opts: SparkOpts = {}): void {
    const tones = opts.tones ?? LIVE_TONES;
    const speed = opts.speed ?? 160;
    const spread = opts.spread ?? Math.PI;
    const baseAngle = opts.angle ?? 0;
    const size = opts.size ?? 2.6;
    const life = opts.life ?? 420;
    const fall = opts.fall ?? 42;
    const depth = opts.depth ?? 6;

    const parts = Array.from({ length: count }, () => {
      const a = baseAngle + (Math.random() - 0.5) * spread * 2;
      return {
        cos: Math.cos(a), sin: Math.sin(a),
        v: speed * (0.4 + Math.random() * 1.1),
        r: size * (0.5 + Math.random() * 0.9),
        delay: Math.random() * 0.2,
        flick: Math.random() * TAU,
      };
    });

    this.anim(depth, life, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const d = p.v * easeOut(lt) * (life / 1000);
        const ex = x + p.cos * d;
        const ey = y + p.sin * d + fall * lt * lt;
        // Every spark flickers on its own beat, so a shower never strobes as one block.
        const fade = (1 - lt * lt) * (0.6 + 0.4 * Math.sin(t * 30 + p.flick));
        if (fade <= 0.02) continue;
        // Streaked backward along its own travel — a spark is a line, not a dot.
        const tailX = ex - p.cos * p.r * 3.2, tailY = ey - p.sin * p.r * 3.2 - fall * lt * 0.2;
        g.lineStyle(p.r * 1.6, this.tint(tones.body), fade * 0.55);
        g.lineBetween(tailX, tailY, ex, ey);
        g.lineStyle(p.r * 0.7, this.tint(tones.core), fade);
        g.lineBetween(tailX, tailY, ex, ey);
        g.fillStyle(this.tint(tones.core), fade);
        g.fillCircle(ex, ey, p.r * 0.6);
      }
    });
  }

  /**
   * A Lichtenberg burn: the branching fern current actually leaves when it earths itself. This
   * is electricity's ground mark — it doesn't stain like oil or splinter like crystal, it etches
   * a fractal into the floor and then cools out of it.
   */
  scorch(x: number, y: number, radius: number, depth = 1, tones: BoltTones = LIVE_TONES): void {
    // Grown once, at spawn: the burn is a permanent mark, so unlike a live arc it must not
    // re-roll its shape every frame.
    const limbs: { pts: Pt[]; w: number; delay: number }[] = [];
    const grow = (fx: number, fy: number, ang: number, len: number, w: number, depthLeft: number, delay: number) => {
      const ex = fx + Math.cos(ang) * len;
      const ey = fy + Math.sin(ang) * len * 0.75;
      limbs.push({ pts: boltPoints(fx, fy, ex, ey, { segments: 3, amplitude: len * 0.14 }), w, delay });
      if (depthLeft <= 0) return;
      const forks = depthLeft > 1 ? 2 : 1 + (Math.random() < 0.5 ? 1 : 0);
      for (let i = 0; i < forks; i++) {
        grow(
          ex, ey,
          ang + (Math.random() - 0.5) * 1.5,
          len * (0.5 + Math.random() * 0.22),
          w * 0.62, depthLeft - 1, delay + 0.05,
        );
      }
    };
    const roots = 5 + Math.floor(Math.random() * 3);
    for (let i = 0; i < roots; i++) {
      grow(x, y, (i / roots) * TAU + Math.random() * 0.5, radius * 0.42, 2.6, 2, 0);
    }

    this.anim(depth, 2400, (g, t) => {
      const a = t < 0.06 ? t / 0.06 : 1 - (t - 0.06) / 0.94;
      g.fillStyle(this.tint(ELECTRIC.tar), 0.4 * a);
      g.fillEllipse(x, y, radius * 1.2, radius * 0.85);
      for (const l of limbs) {
        const lt = Phaser.Math.Clamp((t - l.delay) * 8, 0, 1);
        if (lt <= 0) continue;
        g.lineStyle(l.w * 1.7, this.tint(tones.shell), 0.75 * a * lt);
        tracePath(g, l.pts);
        // The etch stays hot for the first beat, then goes to plain char.
        g.lineStyle(l.w * 0.7, this.tint(tones.hot), 0.8 * a * lt * Math.max(0, 1 - t * 3));
        tracePath(g, l.pts);
      }
    });
  }

  /** Rising ionised haze left behind by a big discharge. */
  smoke(x: number, y: number, count: number, radius: number, depth = 4, tones: BoltTones = LIVE_TONES): void {
    const puffs = Array.from({ length: count }, () => ({
      ox: (Math.random() - 0.5) * radius * 1.3,
      oy: (Math.random() - 0.5) * radius * 0.8,
      drift: (Math.random() - 0.5) * 30,
      r: radius * (0.16 + Math.random() * 0.2),
      delay: Math.random() * 0.25,
    }));
    this.anim(depth, 1300, (g, t) => {
      for (const p of puffs) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        g.fillStyle(this.tint(tones.shell), 0.32 * (1 - lt));
        g.fillCircle(x + p.ox + p.drift * lt, y + p.oy - 34 * lt, p.r * (1 + lt * 1.5));
      }
    });
  }

  /**
   * The body of a discharge: a star of bolts thrown out of the blast point that whip and re-roll
   * while they hold, then snap out. Reads as current earthing itself rather than as a disc.
   */
  arcStar(x: number, y: number, radius: number, count: number, duration: number, depth = 6, tones: BoltTones = LIVE_TONES): void {
    const arms = Array.from({ length: count }, (_, i) => ({
      ang: (i / count) * TAU + Math.random() * 0.4,
      len: 0.55 + Math.random() * 0.6,
      delay: (i % 3) * 0.06,
    }));
    this.anim(depth, duration, (g, t) => {
      const fade = t < 0.3 ? 1 : 1 - (t - 0.3) / 0.7;
      const core = easeOut(Math.min(1, t * 4));
      g.fillStyle(this.tint(tones.glow), 0.5 * fade);
      g.fillCircle(x, y, radius * 0.35 * core);
      g.fillStyle(this.tint(tones.hot), 0.7 * fade);
      g.fillCircle(x, y, radius * 0.2 * core);

      for (const a of arms) {
        const lt = Math.max(0, (t - a.delay) / (1 - a.delay));
        const reach = radius * a.len * easeOut(Math.min(1, lt * 2.4));
        if (reach < 2) continue;
        boltLayered(
          g, this.tint, tones,
          boltPoints(x, y, x + Math.cos(a.ang) * reach, y + Math.sin(a.ang) * reach),
          Math.max(1.2, radius * 0.035), 0.95 * fade,
          { branches: reach > 40 ? 1 : 0 },
        );
      }
      if (t < 0.35) {
        g.fillStyle(this.tint(tones.core), (1 - t / 0.35) * 0.9);
        g.fillCircle(x, y, radius * 0.16);
      }
    });
  }

  /**
   * Full detonation, six layers deep: white core, a star of earthing bolts, two staggered shock
   * fronts, flung sparks, ionised haze, and a branching burn left on the floor. A single
   * expanding disc always reads as placeholder.
   */
  discharge(x: number, y: number, radius: number, opts: DischargeOpts = {}): void {
    const tones = opts.tones ?? LIVE_TONES;
    const arms = opts.arms ?? Math.max(5, Math.round(radius / 9));
    const sparkCount = opts.sparks ?? Math.max(6, Math.round(radius / 4));
    const dur = opts.duration ?? Math.round(320 + radius * 1.3);
    const depth = opts.depth ?? 6;

    if (opts.scorch !== false) this.scorch(x, y, radius * 0.7, 1, tones);
    this.arcStar(x, y, radius * 0.95, arms, dur, depth, tones);
    this.flash(x, y, radius * 0.34, depth + 2, tones);
    this.ring(x, y, radius * 0.2, radius * 1.05, tones.hot, Math.round(dur * 0.7), 5, depth);
    this.scene.time.delayedCall(70, () =>
      this.ring(x, y, radius * 0.15, radius * 1.35, tones.body, dur, 3.5, depth));
    this.sparks(x, y, sparkCount, {
      speed: radius * 2.4, size: 2.2 + radius / 60,
      life: Math.round(dur * 1.3), fall: radius * 0.6, depth, tones,
    });
    this.smoke(x, y, Math.max(2, Math.round(radius / 34)), radius * 0.8, depth - 2, tones);
    if (isRageTint(this.tint)) rageBlast(this, x, y, radius);
  }

  /** Recoil arc at the throwing hand — sells that a shot actually left a body. */
  muzzleArc(x: number, y: number, angle: number, scale = 1, depth = 6, tones: BoltTones = LIVE_TONES): void {
    this.anim(depth, 150, (g, t) => {
      const fade = 1 - t;
      // A short cone of forks kicking back off the hand.
      for (const s of [-1, 0, 1]) {
        const a = angle + s * 0.5;
        const len = 26 * scale * (0.5 + t * 0.9) * (s === 0 ? 1 : 0.65);
        boltLayered(
          g, this.tint, tones,
          boltPoints(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, { segments: 4 }),
          2.4 * scale, 0.9 * fade,
        );
      }
      g.fillStyle(this.tint(tones.core), 0.9 * fade);
      g.fillCircle(x, y, 4.5 * scale * (1 - t * 0.4));
      g.fillStyle(this.tint(tones.glow), 0.4 * fade);
      g.fillCircle(x, y, 11 * scale * (0.6 + t));
    });
  }

  /**
   * The corridor a teleport leaves: a spine of bolt running the whole path with rungs across it,
   * plus a burst at the departure point and the arrival point. Without the corridor a blink is
   * indistinguishable from a rendering glitch.
   */
  teleport(x1: number, y1: number, x2: number, y2: number, depth = 5, tones: BoltTones = LIVE_TONES): void {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const px = -Math.sin(ang), py = Math.cos(ang);
    const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    const rungs = Phaser.Math.Clamp(Math.round(dist / 30), 2, 14);

    this.anim(depth, 320, (g, t) => {
      const fade = 1 - easeIn(t);
      boltLayered(g, this.tint, tones, boltPoints(x1, y1, x2, y2, { amplitude: 14 }), 3.4, 0.9 * fade, { branches: 3 });
      for (let i = 1; i < rungs; i++) {
        const f = i / rungs;
        // Rungs snap outward as the wave of light runs down the corridor.
        const local = Phaser.Math.Clamp(1 - Math.abs(t * 1.5 - f) * 3.4, 0, 1);
        if (local <= 0) continue;
        const cx = x1 + (x2 - x1) * f, cy = y1 + (y2 - y1) * f;
        const w = 16 * local;
        boltLayered(
          g, this.tint, tones,
          boltPoints(cx - px * w, cy - py * w, cx + px * w, cy + py * w, { segments: 3 }),
          1.8, 0.8 * local * fade, { nodes: false },
        );
      }
    });
    this.ring(x1, y1, 26, 6, tones.body, 260, 3, depth);
    this.ring(x2, y2, 6, 44, tones.hot, 340, 4, depth);
    this.flash(x2, y2, 18, depth + 2, tones);
    this.sparks(x2, y2, 10, { speed: 190, size: 2.4, life: 380, depth, tones });
    if (isRageTint(this.tint)) {
      // Rage leaves a wake of steam down the whole path it barged along.
      const n = Phaser.Math.Clamp(Math.round(Phaser.Math.Distance.Between(x1, y1, x2, y2) / 40), 2, 8);
      for (let i = 0; i <= n; i++) {
        rageSteam(this, x1 + (x2 - x1) * (i / n), y1 + (y2 - y1) * (i / n), 2, { spread: 8, size: 3.5, life: 600 });
      }
    }
  }

  /**
   * Inward-charging gather: arcs falling in from the rim toward a swelling core while a
   * containment ring squeezes shut. `follow` lets it track a caster who can still move.
   */
  chargeGather(
    x: number, y: number, radius: number, duration: number,
    follow?: () => { x: number; y: number } | null,
    depth = 6, tones: BoltTones = LIVE_TONES,
  ): void {
    const feeds = Array.from({ length: 9 }, (_, i) => ({
      ang: (i / 9) * TAU,
      spin: 0.6 + (i % 3) * 0.3,
      phase: i / 9,
    }));
    this.anim(depth, duration, (g, t) => {
      const pos = follow?.() ?? null;
      const cx = pos ? pos.x : x;
      const cy = pos ? pos.y : y;
      const pulse = 0.86 + Math.sin(t * 30) * 0.14;

      for (const f of feeds) {
        const lt = (t * (1 + f.phase) + f.phase) % 1;
        const r = radius * (1 - easeIn(lt));
        const a = f.ang + t * f.spin * TAU;
        if (r < 3) continue;
        boltLayered(
          g, this.tint, tones,
          boltPoints(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, cx + Math.cos(a) * r, cy + Math.sin(a) * r,
            { segments: 4 }),
          1.8, 0.7 * (1 - lt * 0.55), { nodes: false },
        );
      }

      const cr = radius * (0.1 + easeIn(t) * 0.3) * pulse;
      g.fillStyle(this.tint(tones.glow), 0.5);
      g.fillCircle(cx, cy, cr * 1.6);
      g.fillStyle(this.tint(tones.hot), 0.8);
      g.fillCircle(cx, cy, cr);
      g.fillStyle(this.tint(tones.core), 0.9 * easeIn(t));
      g.fillCircle(cx, cy, cr * 0.35);

      // Containment ring closing in, jittering harder the tighter it gets.
      const rr = radius * (1 - easeIn(t) * 0.5) * pulse;
      const segs = 28;
      const pts: Pt[] = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i % segs) / segs * TAU;
        const j = rr + (Math.random() - 0.5) * (2 + easeIn(t) * 5);
        pts.push({ x: cx + Math.cos(a) * j, y: cy + Math.sin(a) * j });
      }
      g.lineStyle(2.6, this.tint(tones.body), 0.4 + 0.45 * easeIn(t));
      tracePath(g, pts);
    });
  }

  /**
   * A strike falling out of the sky: a bolt down from above the target, a hard flash where it
   * lands and a front running out along the floor.
   */
  skyStrike(x: number, y: number, height = 220, depth = 7, tones: BoltTones = STORM_TONES): void {
    this.anim(depth, 260, (g, t) => {
      // The strike is at full brightness for the first third, then gutters out in flickers.
      const fade = t < 0.3 ? 1 : (1 - (t - 0.3) / 0.7) * (0.4 + Math.random() * 0.6);
      boltLayered(
        g, this.tint, tones,
        boltPoints(x + (Math.random() - 0.5) * 26, y - height, x, y, { amplitude: 26 }),
        3.6, fade, { branches: 4 },
      );
    });
    this.flash(x, y, 28, depth + 1, tones);
    this.ring(x, y, 8, 74, tones.hot, 380, 4, depth - 1);
    this.sparks(x, y, 12, { speed: 200, size: 2.6, life: 420, spread: Math.PI, angle: -Math.PI / 2, depth, tones });
    this.scorch(x, y, 40, 1, tones);
  }

  /** A body turned to current and gone up: a streak that leaves the ground and thins out into the sky. */
  ascend(x: number, y: number, depth = 7, tones: BoltTones = LIVE_TONES): void {
    const top = Math.min(-20, y - 460);
    this.anim(depth, 340, (g, t) => {
      const head = y + (top - y) * easeOut(Math.min(1, t * 1.7));
      const tail = y + (top - y) * easeIn(t);
      const fade = 1 - easeIn(t);
      // The column he leaves by, narrowing as the last of him goes.
      g.fillStyle(this.tint(tones.glow), 0.3 * fade);
      g.fillTriangle(x - 20 * fade, head, x + 20 * fade, head, x, tail);
      g.fillStyle(this.tint(tones.core), 0.75 * fade);
      g.fillTriangle(x - 7 * fade, head, x + 7 * fade, head, x, tail);
      boltLayered(g, this.tint, tones, boltPoints(x, tail, x, head, { amplitude: 20 }), 4 * fade + 1, fade, { branches: 2 });
    });
    this.flash(x, y, 34, depth + 1, tones);
    this.ring(x, y, 46, 6, tones.hot, 260, 4, depth - 1);
    this.sparks(x, y, 14, { speed: 320, size: 2.6, life: 380, spread: 0.9, angle: -Math.PI / 2, depth, tones });
    this.scorch(x, y, 30, 1, tones);
  }

  /** A full lightning strike off the top of the screen: a white column, bolts wrapped round it, and current run out along the floor. */
  thunderbolt(x: number, y: number, r: number, depth = 7, tones: BoltTones = STORM_TONES): void {
    const top = Math.min(-20, y - 520);
    this.anim(depth, 520, (g, t) => {
      // Full, a dip, a second return stroke, then out: how real lightning flickers.
      const lit = t < 0.22 ? 1 : t < 0.32 ? 0.35 : t < 0.5 ? 0.95 : 1 - (t - 0.5) / 0.5;
      const w = 0.35 + 0.65 * (1 - t);
      g.fillStyle(this.tint(tones.glow), 0.26 * lit);
      g.fillRect(x - 38 * w, top, 76 * w, y - top);
      g.fillStyle(this.tint(tones.hot), 0.4 * lit);
      g.fillRect(x - 17 * w, top, 34 * w, y - top);
      g.fillStyle(this.tint(tones.core), 0.9 * lit);
      g.fillRect(x - 7 * w, top, 14 * w, y - top);
      g.fillStyle(this.tint(tones.hot), 0.45 * lit);
      g.fillEllipse(x, y, 90 * w, 40 * w);
      boltLayered(g, this.tint, tones, boltPoints(x + (Math.random() - 0.5) * 40, top, x, y, { amplitude: 34 }), 6.5 * w, lit, { branches: 6 });
      for (const o of [-60, 64]) {
        boltLayered(g, this.tint, tones, boltPoints(x + o, top, x, y, { amplitude: 28 }), 2.6 * w, 0.8 * lit, { branches: 2, nodes: false });
      }
    });
    // Ground current, out to the edge of what it hits.
    const limbs = Array.from({ length: 9 }, (_, i) => (i / 9) * TAU + Math.random() * 0.4);
    this.anim(depth - 1, 460, (g, t) => {
      const d = r * easeOut(Math.min(1, t * 1.8));
      for (const a of limbs) {
        boltLayered(g, this.tint, tones, boltPoints(x, y, x + Math.cos(a) * d, y + Math.sin(a) * d, { segments: 6 }), 2.4, 0.9 * (1 - easeIn(t)), { nodes: false });
      }
    });
    this.flash(x, y, 52, depth + 1, tones);
    this.sparks(x, y, 26, { speed: 340, size: 3, life: 520, spread: Math.PI, angle: -Math.PI / 2, depth, tones });
    this.scorch(x, y, 62, 1, tones);
  }

  /** Ignition burst for a stance or a toggle: current locking into a shell around a body. */
  ignite(x: number, y: number, radius: number, depth = 5, tones: BoltTones = LIVE_TONES): void {
    this.anim(depth, 420, (g, t) => {
      const fade = 1 - easeIn(t);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        // Arcs fly *inward* and lock, so the shell reads as assembled rather than exploded.
        const d = radius * (1.6 - easeOut(t) * 0.7);
        boltLayered(
          g, this.tint, tones,
          boltPoints(x + Math.cos(a) * d * 1.25, y + Math.sin(a) * d * 1.25, x + Math.cos(a) * d * 0.6, y + Math.sin(a) * d * 0.6,
            { segments: 4 }),
          2.2, 0.85 * fade, { nodes: false },
        );
      }
    });
    this.ring(x, y, radius * 1.5, radius * 0.75, tones.hot, 380, 4, depth);
    this.flash(x, y, radius * 0.5, depth + 2, tones);
  }
}
