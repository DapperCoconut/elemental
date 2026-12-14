import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/** Mercury's palette: liquid silver with a cold blue sheen, and the poison's sickly green. */
export const HG = {
  deep: 0x4a5560,
  dark: 0x6f7b87,
  body: 0xa9b5c0,
  lit: 0xdce4ea,
  shine: 0xffffff,
  sheen: 0x9fc4e0,
  poison: 0x9be05a,
  poisonDeep: 0x3d6b1f,
  red: 0xe0483a,
  glass: 0xe8f4fb,
  runeDmg: 0xff5a4a,
  runeSpd: 0x5ad8ff,
  runeTuf: 0xffc84a,
};

const MERCURY_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.6, color: HG.dark, alpha: 0.95 },
    { r: 6.2, color: HG.body, alpha: 1 },
    { r: 2.4, color: HG.shine, alpha: 0.9, ox: -2, oy: -2.2 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: 0x1a2028,
  squash: { div: 10, x: 0.7, y: 0.36 },
};

/** A tiny deterministic noise in 0..1 for wobble seeds. */
export function rnd(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * The Mercury rig: a wobbling orb of liquid metal, its outline rippling, a bright reflection
 * sliding round it as it turns, and droplets for hands. `lives` spent show as drops missing
 * from the little ring of beads round its base; `wobble` spikes on a cast.
 */
export class MercuryAvatar extends BaseAvatar {
  /** 1 on a cast, decays: the body ripples. */
  wobble = 0;
  /** Lives left to melt (0..3): shown as beads at the base. */
  lives = 3;
  /** Rune stacks (damage, speed, tough) — each shows as a glowing fleck inside the metal. */
  runes: [number, number, number] = [0, 0, 0];
  /** 0..1: the body is poured out flat (a melt is starting or ending). */
  pour = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, MERCURY_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.wobble = Math.max(0, this.wobble - delta / 420);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? 0xc9a34a : HG.dark), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(HG.deep), 0.35 * a);
    g.fillEllipse(x, y + 19, 38, 10);
    g.fillStyle(col(HG.sheen), 0.12 * a);
    g.fillCircle(x, y, 26);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    drawMetalBlob(g, this.tint, x, y, 17, this.t, 1 + this.wobble * 2.2, alpha, this.facing);
    // Rune flecks swimming inside the metal.
    const cols = [HG.runeDmg, HG.runeSpd, HG.runeTuf];
    let k = 0;
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < Math.min(4, this.runes[r]); i++) {
        const ang = this.t * (0.8 + r * 0.3) + k * 1.7;
        const d = 6 + (k % 3) * 3;
        g.fillStyle(this.tint(cols[r]), 0.8 * alpha);
        g.fillCircle(x + Math.cos(ang) * d, y + 4 + Math.sin(ang) * d * 0.6, 1.6);
        k++;
      }
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // Lives: three little beads in an arc at the feet; spent ones are hollow rings.
    for (let i = 0; i < 3; i++) {
      const bx = x + (i - 1) * 8;
      const by = y + 21 + Math.abs(i - 1) * -1.5;
      if (i < this.lives) {
        g.fillStyle(col(HG.dark), alpha);
        g.fillCircle(bx, by, 3.2);
        g.fillStyle(col(HG.lit), alpha);
        g.fillCircle(bx - 0.8, by - 0.9, 1.3);
      } else {
        g.lineStyle(1, col(HG.dark), 0.6 * alpha);
        g.strokeCircle(bx, by, 3);
      }
    }
  }

  protected emitTrail(x: number, y: number): void {
    const s = this.scene;
    const d = s.add.circle(x, y + 4, 2 + Math.random() * 1.5, this.tint(HG.body), 0.9).setDepth(3.2);
    s.tweens.add({ targets: d, scaleX: 1.6, scaleY: 0.5, alpha: 0, duration: 520, onComplete: () => d.destroy() });
  }
}

/**
 * A blob of liquid metal: a rippling outline in three tones, a reflection band, and one bright
 * highlight that slides round toward `face` (light from the aim). `amp` scales the ripple.
 */
export function drawMetalBlob(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, R: number, t: number, amp: number, alpha: number, face = -2.2,
  squashY = 1,
): void {
  const pts = (r: number, phase: number): Phaser.Math.Vector2[] => {
    const out: Phaser.Math.Vector2[] = [];
    const n = 22;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const w = Math.sin(a * 3 + t * 4.2 + phase) * 0.8 + Math.sin(a * 5 - t * 3.1 + phase) * 0.5;
      const rr = r + w * amp;
      out.push(new Phaser.Math.Vector2(x + Math.cos(a) * rr, y + Math.sin(a) * rr * squashY));
    }
    return out;
  };
  g.fillStyle(col(HG.deep), alpha);
  g.fillPoints(pts(R + 0.8, 0), true);
  g.fillStyle(col(HG.body), alpha);
  g.fillPoints(pts(R - 1, 0.4), true);
  // Darker underside (the room reflected upside down).
  g.fillStyle(col(HG.dark), 0.55 * alpha);
  g.fillEllipse(x, y + R * 0.42 * squashY, R * 1.5, R * 0.7 * squashY);
  // A sheen band.
  g.fillStyle(col(HG.sheen), 0.35 * alpha);
  g.fillEllipse(x - R * 0.1, y - R * 0.15 * squashY, R * 1.5, R * 0.45 * squashY);
  // Highlight sliding toward the light.
  const hx = x + Math.cos(face + Math.PI * 1.25) * R * 0.45;
  const hy = y - R * 0.45 * squashY + Math.sin(face) * 1.5;
  g.fillStyle(col(HG.lit), 0.9 * alpha);
  g.fillEllipse(hx, hy, R * 0.75, R * 0.38 * squashY);
  g.fillStyle(col(HG.shine), alpha);
  g.fillCircle(hx - R * 0.12, hy - 0.6, Math.max(1.2, R * 0.13));
}

/** A puddle of mercury on the floor: flat, mirror-bright, with a poison-green fringe. */
export function drawPuddle(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, seed: number, t: number, alpha = 1): void {
  const n = 14;
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const w = 0.82 + rnd(seed + i) * 0.3 + Math.sin(t * 1.3 + i + seed) * 0.03;
    pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * r * w, y + Math.sin(a) * r * w * 0.62));
  }
  g.fillStyle(col(HG.poisonDeep), 0.28 * alpha);
  g.fillEllipse(x, y + 1, r * 2.3, r * 1.45);
  g.fillStyle(col(HG.dark), 0.95 * alpha);
  g.fillPoints(pts, true);
  g.fillStyle(col(HG.body), 0.9 * alpha);
  g.fillEllipse(x - r * 0.08, y - r * 0.06, r * 1.4, r * 0.72);
  g.fillStyle(col(HG.lit), 0.85 * alpha);
  g.fillEllipse(x - r * 0.3 + Math.sin(t * 0.7 + seed) * 2, y - r * 0.18, r * 0.6, r * 0.18);
  g.fillStyle(col(HG.shine), 0.9 * alpha);
  g.fillCircle(x - r * 0.42, y - r * 0.2, Math.max(1, r * 0.08));
}

/** The melted slime: a flat, rippling pool with two big eyes peering out of it. */
export function drawSlime(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, t: number, face: number, alpha: number, stretch = 0,
): void {
  const sx = 1 + stretch * 0.6;
  g.fillStyle(col(HG.deep), 0.35 * alpha);
  g.fillEllipse(x, y + 8, 50 * sx, 16);
  drawMetalBlob(g, col, x, y + 2, 19 * sx, t * 1.4, 2.2, alpha, face, 0.55);
  // A few droplets orbiting off the edge.
  for (let i = 0; i < 4; i++) {
    const a = t * 2 + i * 1.6;
    g.fillStyle(col(HG.body), 0.9 * alpha);
    g.fillCircle(x + Math.cos(a) * (22 * sx), y + 4 + Math.sin(a) * 7, 2.4 - (i % 2) * 0.8);
  }
  drawEyes(g, col, x, y - 6, face, alpha, 1);
}

/** Two round critter eyes looking toward `face`. */
export function drawEyes(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, face: number, alpha: number, s: number): void {
  for (const side of [-1, 1]) {
    const ex = x + side * 6.5 * s + Math.cos(face) * 2 * s;
    const ey = y + Math.sin(face) * 1.6 * s;
    g.fillStyle(0xffffff, 0.95 * alpha);
    g.fillCircle(ex, ey, 4.2 * s);
    g.fillStyle(0x1a2028, alpha);
    g.fillCircle(ex + Math.cos(face) * 1.7 * s, ey + Math.sin(face) * 1.5 * s, 2.1 * s);
    g.fillStyle(0xffffff, 0.9 * alpha);
    g.fillCircle(ex + Math.cos(face) * 1.7 * s - 0.8 * s, ey + Math.sin(face) * 1.5 * s - 0.9 * s, 0.7 * s);
  }
}

/** One of the three split beads: a small metal orb with its own pair of eyes. */
export function drawBead(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, t: number, face: number, alpha: number, hurt = 0): void {
  g.fillStyle(col(HG.deep), 0.3 * alpha);
  g.fillEllipse(x, y + 10, 22, 6);
  drawMetalBlob(g, col, x, y, 9.5, t * 1.6, 0.8, alpha, face);
  if (hurt > 0) {
    g.fillStyle(col(HG.red), 0.5 * hurt * alpha);
    g.fillCircle(x, y, 10);
  }
  drawEyes(g, col, x, y - 2, face, alpha, 0.55);
}

/** The stored metal bead F leaves on the floor — heavier, ringed, with a heart of red. */
export function drawStoredBead(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, t: number, alpha: number): void {
  const bob = Math.sin(t * 3) * 1.5;
  g.fillStyle(col(HG.deep), 0.35 * alpha);
  g.fillEllipse(x, y + 9, 22, 6);
  drawMetalBlob(g, col, x, y - 2 + bob, 8.5, t, 0.4, alpha);
  g.fillStyle(col(HG.red), (0.45 + 0.25 * Math.sin(t * 4)) * alpha);
  g.fillCircle(x, y - 1 + bob, 3);
  g.lineStyle(1.2, col(HG.lit), 0.5 * alpha);
  g.strokeCircle(x, y - 2 + bob, 12 + Math.sin(t * 2) * 1.5);
}

/** A mercury bullet or slug: a stretched drop along its travel. */
export function drawDrop(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, r: number, alpha = 1): void {
  const bx = x - Math.cos(ang) * r * 0.9, by = y - Math.sin(ang) * r * 0.9;
  g.fillStyle(col(HG.dark), 0.6 * alpha);
  g.fillTriangle(
    x + Math.cos(ang + 1.6) * r * 0.8, y + Math.sin(ang + 1.6) * r * 0.8,
    x + Math.cos(ang - 1.6) * r * 0.8, y + Math.sin(ang - 1.6) * r * 0.8,
    bx - Math.cos(ang) * r * 1.6, by - Math.sin(ang) * r * 1.6,
  );
  g.fillStyle(col(HG.body), alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(col(HG.lit), alpha);
  g.fillCircle(x - r * 0.3, y - r * 0.35, r * 0.45);
}

/** A spike of mercury erupting from the floor; `h` 0..1 is how far it has risen. */
export function drawSpike(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, h: number, size: number, alpha = 1): void {
  const H = size * 2.2 * h;
  const W = size * 0.55;
  g.fillStyle(col(HG.deep), 0.5 * alpha);
  g.fillEllipse(x, y, W * 3, W * 1.1);
  g.fillStyle(col(HG.dark), alpha);
  g.fillTriangle(x - W, y, x + W, y, x + W * 0.15, y - H);
  g.fillStyle(col(HG.body), alpha);
  g.fillTriangle(x - W * 0.7, y, x + W * 0.1, y, x - W * 0.05, y - H * 0.96);
  g.fillStyle(col(HG.lit), 0.9 * alpha);
  g.fillTriangle(x - W * 0.45, y - 1, x - W * 0.2, y - 1, x - W * 0.08, y - H * 0.85);
}

/** A big wall spike: a horizontal lance of metal from a wall, `len` long along `ang`. */
export function drawLance(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, len: number, alpha = 1): void {
  const cx = Math.cos(ang), cy = Math.sin(ang);
  const px = -cy, py = cx;
  const base = 22;
  const tipX = x + cx * len, tipY = y + cy * len;
  g.fillStyle(col(HG.dark), alpha);
  g.fillTriangle(x + px * base, y + py * base, x - px * base, y - py * base, tipX, tipY);
  g.fillStyle(col(HG.body), alpha);
  g.fillTriangle(x + px * base * 0.6, y + py * base * 0.6, x - px * base * 0.2, y - py * base * 0.2, tipX, tipY);
  g.fillStyle(col(HG.lit), 0.85 * alpha);
  g.fillTriangle(x + px * base * 0.45, y + py * base * 0.45, x + px * base * 0.2, y + py * base * 0.2, tipX - cx * 8, tipY - cy * 8);
}

/**
 * The mercury shark leaping out of the floor along `ang`: `p` 0..1 through its arc. Orb body
 * with a fin, a tail, a toothy grin and big round eyes (the critter body plan).
 */
export function drawShark(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, p: number, alpha = 1): void {
  const lift = Math.sin(p * Math.PI) * 26;
  const sx = x, sy = y - lift;
  const cx = Math.cos(ang), cy = Math.sin(ang);
  const flip = cx < 0 ? -1 : 1;
  // Splash rings where it left the floor.
  g.lineStyle(2, col(HG.lit), 0.5 * (1 - p) * alpha);
  g.strokeEllipse(x - cx * 30, y, 40 * (0.5 + p), 14 * (0.5 + p));
  // Tail.
  g.fillStyle(col(HG.dark), alpha);
  g.fillTriangle(sx - cx * 18, sy - cy * 18, sx - cx * 34 - 6, sy - cy * 34 - 10, sx - cx * 34 + 6, sy - cy * 34 + 10);
  // Body.
  drawMetalBlob(g, col, sx, sy, 17, p * 6, 0.6, alpha, ang);
  // Dorsal fin.
  g.fillStyle(col(HG.dark), alpha);
  g.fillTriangle(sx - 6, sy - 14, sx + 6, sy - 14, sx - 2 * flip, sy - 30);
  // Grin.
  const mx = sx + cx * 9, my = sy + 6;
  g.fillStyle(0x1a2028, alpha);
  g.fillEllipse(mx, my, 14, 6 + Math.sin(p * Math.PI * 3) * 2);
  g.fillStyle(0xffffff, alpha);
  for (let i = -2; i <= 2; i++) g.fillTriangle(mx + i * 2.6 - 1.1, my - 2.8, mx + i * 2.6 + 1.1, my - 2.8, mx + i * 2.6, my - 0.4);
  drawEyes(g, col, sx + cx * 3, sy - 5, ang, alpha, 0.7);
}

/** One of the three Rune Splay runes: a disc with its glyph. `kind` 0 damage, 1 speed, 2 tough. */
export function drawRune(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, kind: number, t: number, hover: boolean, alpha = 1): void {
  const c = [HG.runeDmg, HG.runeSpd, HG.runeTuf][kind];
  const R = hover ? 19 : 16;
  g.fillStyle(col(c), 0.25 * alpha);
  g.fillCircle(x, y, R + 6 + Math.sin(t * 5) * 2);
  g.fillStyle(col(HG.deep), alpha);
  g.fillCircle(x, y, R);
  g.lineStyle(2.4, col(c), alpha);
  g.strokeCircle(x, y, R - 2);
  g.lineStyle(2.6, col(c), alpha);
  if (kind === 0) {
    // A blade.
    g.lineBetween(x - 7, y + 7, x + 7, y - 7);
    g.lineBetween(x - 4, y + 1, x + 1, y + 4);
  } else if (kind === 1) {
    // Two chevrons.
    g.lineBetween(x - 7, y - 6, x - 1, y); g.lineBetween(x - 1, y, x - 7, y + 6);
    g.lineBetween(x + 1, y - 6, x + 7, y); g.lineBetween(x + 7, y, x + 1, y + 6);
  } else {
    // A shield.
    g.beginPath();
    g.moveTo(x - 7, y - 7); g.lineTo(x + 7, y - 7); g.lineTo(x + 7, y); g.lineTo(x, y + 8); g.lineTo(x - 7, y);
    g.closePath();
    g.strokePath();
  }
}

/**
 * Splatter's thermometer beside the caster: a glass tube with a bulb, graduated with the three
 * zones (weak / precise / perfect at the top), and the mercury column at `level` 0..1.
 */
export function drawThermometer(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, level: number, precise: number, perfect: number, alpha = 1): void {
  const H = 58, W = 9;
  const top = y - H;
  g.fillStyle(0x000000, 0.35 * alpha);
  g.fillRoundedRect(x - W / 2 - 3, top - 3, W + 6, H + 6, 6);
  // Zones (behind the glass).
  const zy = (v: number): number => y - v * H;
  g.fillStyle(0x3a4a2a, 0.85 * alpha);
  g.fillRect(x - W / 2, zy(precise), W, (precise) * H);
  g.fillStyle(0x6fb04a, 0.9 * alpha);
  g.fillRect(x - W / 2, zy(perfect), W, (perfect - precise) * H);
  g.fillStyle(0xffd84a, alpha);
  g.fillRect(x - W / 2, top, W, (1 - perfect) * H);
  // Glass.
  g.lineStyle(1.6, col(HG.glass), 0.9 * alpha);
  g.strokeRoundedRect(x - W / 2, top, W, H, 4);
  // Mercury column + bulb.
  g.fillStyle(col(HG.body), alpha);
  g.fillRect(x - 2.2, zy(level), 4.4, level * H);
  g.fillStyle(col(HG.lit), alpha);
  g.fillRect(x - 1.4, zy(level), 1.2, level * H);
  g.fillStyle(col(HG.dark), alpha);
  g.fillCircle(x, y + 6, 8);
  g.fillStyle(col(HG.body), alpha);
  g.fillCircle(x, y + 6, 6.4);
  g.fillStyle(col(HG.shine), alpha);
  g.fillCircle(x - 2, y + 4, 2);
  // Graduation ticks.
  g.lineStyle(1, col(HG.glass), 0.6 * alpha);
  for (let i = 1; i < 6; i++) g.lineBetween(x + W / 2, zy(i / 6), x + W / 2 + 3, zy(i / 6));
  // The meniscus.
  g.fillStyle(col(HG.shine), alpha);
  g.fillCircle(x, zy(level), 2.4);
}
