import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/** Sugar's palette: a caramel brawler, a red headband, white wraps, pale cane and pink sugar. */
export const SG = {
  deep: 0x9a5530,
  body: 0xe39a62,
  lit: 0xffc996,
  band: 0xd8283a,
  bandDark: 0x8e1422,
  wrap: 0xf6f1e6,
  wrapShade: 0xc9bfae,
  cane: 0xdfe8a2,
  caneDark: 0x8fa856,
  leaf: 0x6fbf4a,
  sugar: 0xffffff,
  pink: 0xff8fb8,
  pinkDeep: 0xd84c86,
  spark: 0x7fdcff,
  sparkLit: 0xe6fbff,
  red: 0xff2a2a,
  redLit: 0xffb0a0,
};

const SUGAR_AVATAR: AvatarSpec = {
  hands: [
    { r: 8, color: SG.wrapShade, alpha: 1 },
    { r: 6.8, color: SG.wrap, alpha: 1 },
    { r: 2.2, color: 0xffffff, alpha: 0.9, ox: -2, oy: -2.2 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: 0x1a1210,
  squash: { div: 10, x: 0.6, y: 0.32 },
};

/** A rainbow colour for phase 0..1. */
export function rainbow(p: number): number {
  const c = Phaser.Display.Color.HSVToRGB(((p % 1) + 1) % 1, 0.75, 1) as Phaser.Types.Display.ColorObject;
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
}

/** A jagged lightning line from a to b (fresh zigzag every call). */
export function drawBolt(g: Phaser.GameObjects.Graphics, ax: number, ay: number, bx: number, by: number, color: number, width: number, alpha: number, jag = 7): void {
  const segs = 6;
  const dx = bx - ax, dy = by - ay;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len, ny = dx / len;
  g.lineStyle(width, color, alpha);
  g.beginPath();
  g.moveTo(ax, ay);
  for (let i = 1; i < segs; i++) {
    const k = i / segs;
    const off = (Math.random() - 0.5) * 2 * jag;
    g.lineTo(ax + dx * k + nx * off, ay + dy * k + ny * off);
  }
  g.lineTo(bx, by);
  g.strokePath();
}

/** One stalk of sugar cane, rooted at (x, y), standing at angle `ang` (up is -π/2). */
function drawCane(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, len: number, alpha: number, glow: number): void {
  const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
  g.lineStyle(5, col(SG.caneDark), alpha);
  g.lineBetween(x, y, ex, ey);
  g.lineStyle(3.4, col(SG.cane), alpha);
  g.lineBetween(x, y, ex, ey);
  // Joints.
  g.fillStyle(col(SG.caneDark), alpha);
  for (let k = 0.3; k < 1; k += 0.3) {
    const jx = x + Math.cos(ang) * len * k, jy = y + Math.sin(ang) * len * k;
    g.fillEllipse(jx, jy, 5.5, 2.2);
  }
  // A tuft of leaves at the tip.
  g.fillStyle(col(SG.leaf), alpha);
  g.fillTriangle(ex, ey, ex + Math.cos(ang - 0.7) * 8, ey + Math.sin(ang - 0.7) * 8, ex + Math.cos(ang - 0.2) * 3, ey + Math.sin(ang - 0.2) * 3);
  g.fillTriangle(ex, ey, ex + Math.cos(ang + 0.7) * 8, ey + Math.sin(ang + 0.7) * 8, ex + Math.cos(ang + 0.2) * 3, ey + Math.sin(ang + 0.2) * 3);
  if (glow > 0) {
    g.fillStyle(col(SG.pink), glow * alpha);
    g.fillCircle(ex, ey, 3 + glow * 3);
    g.fillStyle(0xffffff, glow * alpha);
    g.fillCircle(ex, ey, 1.6);
  }
}

/**
 * The Sugar rig: a round caramel brawler with a red headband (its tails flying behind him),
 * white-wrapped ball fists and four stalks of sugar cane standing up off his back. `grit`
 * (0..0.5) crackles blue electricity round the fists; `rush` wraps him in a rainbow aura with
 * red sparks; `firing` (Unceasing) lights the cane tips pink.
 */
export class SugarAvatar extends BaseAvatar {
  grit = 0;
  rush = false;
  firing = false;
  /** 1 on a landed hit, decays: the body squashes. */
  punch = 0;
  /** 0..1: Whirlwind Kick spin (the body turns, a kick arc whirls round it). */
  spin = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, SUGAR_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.punch = Math.max(0, this.punch - delta / 260);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(_on: boolean): void {}

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    g.fillStyle(col(SG.deep), 0.3 * alpha);
    g.fillEllipse(x, y + 19, 38, 10);
    if (this.rush) {
      for (let i = 0; i < 6; i++) {
        g.fillStyle(rainbow(this.t * 0.6 + i / 6), 0.12 * alpha);
        g.fillCircle(x + Math.cos(this.t * 3 + i) * 3, y + Math.sin(this.t * 3 + i) * 3, 30 - i * 1.5);
      }
    }
    // The four canes stand up off his back, behind the body. They lean away from the aim.
    const back = this.facing + Math.PI;
    const lean = Math.cos(back) * 0.25;
    const sway = Math.sin(this.t * 2) * 0.04;
    const glow = this.firing ? 0.6 + Math.sin(this.t * 14) * 0.4 : 0;
    for (let i = 0; i < 4; i++) {
      const k = i - 1.5;
      const ang = -Math.PI / 2 + k * 0.22 + lean + sway * (i % 2 ? 1 : -1);
      drawCane(g, col, x + k * 5 + Math.cos(back) * 5, y - 4, ang, 30 + (i === 1 || i === 2 ? 4 : 0), alpha, glow);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const R = 17;
    const sq = this.punch * 0.12;
    g.fillStyle(col(SG.deep), alpha);
    g.fillEllipse(x, y + 0.8, (R + 1) * 2 * (1 + sq), (R + 1) * 2 * (1 - sq));
    g.fillStyle(col(SG.body), alpha);
    g.fillEllipse(x, y, R * 2 * (1 + sq), R * 2 * (1 - sq));
    g.fillStyle(col(SG.lit), 0.55 * alpha);
    g.fillEllipse(x - 5, y - 7, 14, 7);
    // A tough-guy brow scar.
    g.lineStyle(1.4, col(SG.deep), 0.7 * alpha);
    g.lineBetween(x + 8, y - 4, x + 11, y + 2);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // Headband round the brow, its knot at the back and two tails flying out behind.
    g.fillStyle(col(SG.bandDark), alpha);
    g.fillRect(x - 16, y - 12, 32, 5);
    g.fillStyle(col(SG.band), alpha);
    g.fillRect(x - 16, y - 12.5, 32, 3.6);
    const back = this.facing + Math.PI;
    const kx = x + Math.cos(back) * 15, ky = y - 10;
    for (let i = 0; i < 2; i++) {
      const wave = Math.sin(this.t * 9 + i * 1.7) * 4;
      const ta = back + (i ? 0.35 : -0.25);
      const tx = kx + Math.cos(ta) * 16, ty = ky + Math.sin(ta) * 16 + wave;
      g.lineStyle(3.2, col(i ? SG.bandDark : SG.band), alpha);
      g.lineBetween(kx, ky, tx, ty);
    }
    g.fillStyle(col(SG.band), alpha);
    g.fillCircle(kx, ky, 3);

    // Wrap tape lines across the fists, and grit crackling round them.
    for (const i of [0, 1] as const) {
      const h = this.handPos(i);
      g.lineStyle(1, col(SG.wrapShade), 0.9 * alpha);
      g.lineBetween(h.x - 5, h.y - 2, h.x + 5, h.y + 1);
      g.lineBetween(h.x - 5, h.y + 2, h.x + 4, h.y + 4.5);
      if (this.grit > 0.04 && Math.random() < 0.3 + this.grit) {
        const n = 1 + Math.floor(this.grit * 6);
        for (let k = 0; k < n; k++) {
          const a = Math.random() * TAU;
          const r = 8 + Math.random() * (6 + this.grit * 16);
          drawBolt(g, h.x, h.y, h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, SG.spark, 1.4, 0.85 * alpha, 3);
        }
      }
    }

    if (this.rush) {
      // Red sparks spitting off the body.
      for (let k = 0; k < 2; k++) {
        if (Math.random() < 0.55) {
          const a = Math.random() * TAU;
          drawBolt(g, x + Math.cos(a) * 16, y + Math.sin(a) * 16, x + Math.cos(a) * 30, y + Math.sin(a) * 30, SG.red, 1.6, 0.9 * alpha, 4);
        }
      }
    }

    if (this.spin > 0) {
      // A whirling kick arc: a foot (a wrapped ball) sweeping round the body.
      const a = this.t * 22;
      g.lineStyle(5, col(SG.pink), 0.35 * alpha);
      g.beginPath();
      g.arc(x, y + 2, 34, a - 1.6, a, false);
      g.strokePath();
      g.lineStyle(2, 0xffffff, 0.6 * alpha);
      g.beginPath();
      g.arc(x, y + 2, 34, a - 0.9, a, false);
      g.strokePath();
      g.fillStyle(col(SG.wrapShade), alpha);
      g.fillCircle(x + Math.cos(a) * 34, y + 2 + Math.sin(a) * 34, 8);
      g.fillStyle(col(SG.wrap), alpha);
      g.fillCircle(x + Math.cos(a) * 34, y + 2 + Math.sin(a) * 34, 6.6);
    }
  }

  protected emitTrail(x: number, y: number): void {
    if (Math.random() > 0.12) return;
    const s = this.scene;
    const d = s.add.rectangle(x, y + 4, 2.4, 2.4, SG.sugar, 0.9).setDepth(3.2).setAngle(45);
    s.tweens.add({ targets: d, y: y + 12, alpha: 0, duration: 460, onComplete: () => d.destroy() });
  }
}

/** The thrown sugar vortex: a pink-and-white swirl. */
export function drawVortex(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, t: number, alpha = 1): void {
  g.fillStyle(col(SG.pinkDeep), 0.35 * alpha);
  g.fillCircle(x, y, r * 1.15);
  for (let arm = 0; arm < 3; arm++) {
    const base = t * 9 + arm * (TAU / 3);
    g.lineStyle(3, col(arm === 0 ? SG.sugar : SG.pink), 0.9 * alpha);
    g.beginPath();
    for (let k = 0; k <= 10; k++) {
      const p = k / 10;
      const a = base + p * 2.6;
      const rr = r * (0.15 + p * 0.85);
      if (k === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.strokePath();
  }
  g.fillStyle(0xffffff, alpha);
  g.fillCircle(x, y, r * 0.22);
  // Sugar grains flung off the rim.
  for (let i = 0; i < 4; i++) {
    const a = t * 6 + i * 1.7;
    g.fillStyle(0xffffff, 0.8 * alpha);
    g.fillRect(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3, 2, 2);
  }
}

/** A sugar lump on the floor: a white cube with pink sparkles, bobbing. */
export function drawLump(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, t: number, alpha = 1): void {
  const bob = Math.sin(t * 4) * 2;
  g.fillStyle(0x000000, 0.2 * alpha);
  g.fillEllipse(x, y + 8, 18, 5);
  const cy = y - 2 + bob;
  g.fillStyle(col(0xe8e2ee), alpha);
  g.fillRect(x - 7, cy - 6, 14, 13);
  g.fillStyle(0xffffff, alpha);
  g.fillRect(x - 7, cy - 6, 14, 4);
  g.fillStyle(col(SG.pink), 0.5 * alpha);
  g.fillRect(x + 3, cy - 2, 4, 9);
  const tw = 0.5 + Math.sin(t * 7) * 0.5;
  g.fillStyle(col(SG.pink), tw * alpha);
  g.fillCircle(x - 9, cy - 8, 1.6 + tw);
  g.fillCircle(x + 9, cy + 4, 1.2 + (1 - tw));
}

/** A sugar patch (Unceasing): a sparkling pink-white crust on the floor. */
export function drawPatch(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, seed: number, t: number, alpha: number): void {
  g.fillStyle(col(SG.pink), 0.18 * alpha);
  g.fillEllipse(x, y, r * 2, r * 1.5);
  g.lineStyle(2, col(SG.pink), 0.55 * alpha);
  g.strokeEllipse(x, y, r * 2, r * 1.5);
  for (let i = 0; i < 9; i++) {
    const a = seed + i * 2.4;
    const d = r * (0.2 + ((i * 37) % 10) / 13);
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.75;
    const tw = 0.5 + 0.5 * Math.sin(t * 6 + i);
    g.fillStyle(0xffffff, (0.4 + tw * 0.6) * alpha);
    g.fillRect(px - 1.2, py - 1.2, 2.4, 2.4);
  }
}

/** A sugar blast in flight: a bright pellet with a pink tail. */
export function drawBlast(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, tx: number, ty: number, alpha = 1): void {
  g.lineStyle(4, col(SG.pink), 0.5 * alpha);
  g.lineBetween(tx, ty, x, y);
  g.fillStyle(col(SG.pink), alpha);
  g.fillCircle(x, y, 5);
  g.fillStyle(0xffffff, alpha);
  g.fillCircle(x, y, 2.6);
}

/** The red X of Unceasing, slashed across a body. `p` 0..1 is its life. */
export function drawRedX(g: Phaser.GameObjects.Graphics, x: number, y: number, p: number): void {
  const grow = Math.min(1, p * 5);
  const a = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
  const L = 44 * grow;
  for (const [w, c, al] of [[12, SG.red, 0.35], [6, SG.red, 0.9], [2, 0xffffff, 0.9]] as const) {
    g.lineStyle(w, c, al * a);
    g.lineBetween(x - L, y - L, x + L, y + L);
    g.lineBetween(x + L, y - L, x - L, y + L);
  }
}
