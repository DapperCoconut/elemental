import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';
import { VIGIL_SEAT, drawCrossBlades, drawVigilSpear, drawWarMask, drawWarPlate } from './FlintUpgradeVisuals';

/**
 * Flint — a knapped flint body with red and orange flames licking up around it, behind an imposing
 * flint mask. Everything the kit casts is drawn here: the shards (thrown, barraged), the
 * Firestriker's raked sparks and flame trail, the flint-on-steel sparks, the Arson heat counter (a draining pepper and a vertical spice meter), the
 * burn on a body, Thermal Shock's flaming blade, its molten lines and the eruption.
 */

export type FlintColorFn = ColorFn;

export const FLINT = {
  stone: 0x3e3a38,
  stoneLit: 0x6f6863,
  stoneDark: 0x26221f,
  stoneDeep: 0x120f0d,
  edge: 0xa39a92,
  flameRed: 0xd2231a,
  flame: 0xff6a14,
  flameLit: 0xffb43a,
  flameCore: 0xfff1b0,
  ember: 0xff3d0a,
  molten: 0xff8a1e,
  steel: 0xc9d0d8,
  steelDark: 0x7d8792,
  pepper: 0xd8201c,
  pepperLit: 0xff6a4a,
  pepperDark: 0x7a0e0b,
  stem: 0x3f9a3a,
  meterBack: 0x1c1412,
};

const FLINT_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.6, color: FLINT.flame, alpha: 0.35 },
    { r: 6.2, color: FLINT.stoneDark, alpha: 1 },
    { r: 4.8, color: FLINT.stone, alpha: 1, ox: -0.6, oy: -0.6 },
    { r: 1.6, color: FLINT.edge, alpha: 0.9, ox: -1.4, oy: -1.6 },
  ],
  eyeWhite: 0xffc34a,
  eyePupil: 0x3a0800,
  squash: { div: 16, x: 0.35, y: 0.2 },
};

export function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** One licking flame tongue, base at (x, y), leaning `lean` radians off straight up. */
export function flameTongue(
  g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, h: number, w: number,
  t: number, phase: number, alpha: number, lean = 0,
): void {
  if (h < 1 || alpha <= 0.01) return;
  const flick = Math.sin(t * 9 + phase) * 0.22 + Math.sin(t * 14.3 + phase * 2.1) * 0.1;
  const hh = h * (0.85 + 0.25 * Math.sin(t * 7 + phase));
  const tipX = x + Math.sin(lean + flick) * hh;
  const tipY = y - Math.cos(lean + flick) * hh;
  const midX = x + Math.sin(lean + flick * 0.5) * hh * 0.5;
  const midY = y - Math.cos(lean + flick * 0.5) * hh * 0.5;
  const nx = Math.cos(lean);
  const ny = Math.sin(lean);
  const layers: [number, number, number][] = [[FLINT.flameRed, 1, 0.85], [FLINT.flame, 0.7, 0.9], [FLINT.flameLit, 0.4, 0.95]];
  for (const [c, k, a] of layers) {
    const ww = w * k;
    g.fillStyle(col(c), a * alpha);
    g.beginPath();
    g.moveTo(x - nx * ww, y - ny * ww);
    g.lineTo(midX - nx * ww * 0.7, midY - ny * ww * 0.7);
    g.lineTo(x + (tipX - x) * (0.6 + 0.4 * k), y + (tipY - y) * (0.6 + 0.4 * k));
    g.lineTo(midX + nx * ww * 0.7, midY + ny * ww * 0.7);
    g.lineTo(x + nx * ww, y + ny * ww);
    g.closePath();
    g.fillPath();
  }
}

// ── The fire-starter ────────────────────────────────────────────────────────

export class FlintAvatar extends BaseAvatar {
  /** Refining Fire stacks on the next shard, 0…3: sparks crackle on the mask's brow. */
  refine = 0;
  /** Flaming Hands: the hands are a blazing blur. */
  blazing = false;
  /** The flint user's own burn (Refining Fire backfired). */
  burning = false;
  /** Thermal Shock: the flaming blade is out. */
  blade = 0;
  /** Firestriker: the way the dash is going, with the blade dragged behind, or null. */
  drag: number | null = null;
  /** 0…1 flare on a strike or a throw. Decays on its own. */
  flare = 0;
  private bladeAng = 0;
  /** Flint Finisher: the two blades crossing, 1…0. */
  private crossed = 0;
  private crossAng = 0;
  /** Midnight Vigil: how far back each spear is, 0…1. Empty without the mastery. */
  spears: number[] = [];
  private hue = 0;

  constructor(scene: Phaser.Scene, tint: FlintColorFn, depth = 6) {
    super(scene, tint, depth, FLINT_AVATAR);
  }

  cross(angle: number): void { this.crossed = 1; this.crossAng = angle; }

  /** Geomancy: the tint has changed under the hands, which are not redrawn by themselves. */
  setHue(hue: number): void {
    if (hue === this.hue) return;
    this.hue = hue;
    this.applyMastery(this.mastered);
  }

  swing(angle: number): void { this.blade = 1; this.bladeAng = angle; }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 450);
    this.blade = Math.max(0, this.blade - delta / 380);
    this.crossed = Math.max(0, this.crossed - delta / 300);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? FLINT.flameLit : FLINT.flame), on ? 0.55 : 0.35));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    const t = this.t;
    const heat = 0.6 + 0.4 * this.flare + (this.blazing ? 0.3 : 0);
    g.fillStyle(col(FLINT.ember), (0.12 + 0.14 * heat) * a);
    g.fillCircle(x, y, 30 + 4 * heat);
    g.fillStyle(col(FLINT.stoneDeep), 0.35 * a);
    g.fillEllipse(x, y + 20, 38, 10);
    // Midnight Vigil: two flaming spears crossed on the back.
    this.spears.forEach((k, i) => {
      if (k <= 0) return;
      const [sx, sy] = VIGIL_SEAT[i];
      drawVigilSpear(g, col, x + sx, y + sy, Math.atan2(-52, sx > 0 ? 44 : -44), t, a * k / 0.7);
    });
    // Flames licking up all round the body, behind it.
    const n = 9;
    for (let i = 0; i < n; i++) {
      const ang = Math.PI + (i / (n - 1)) * Math.PI; // the upper half, left to right
      const bx = x + Math.cos(ang) * 18;
      const by = y + Math.sin(ang) * 14 + 6;
      const lean = (ang - Math.PI * 1.5) * 0.6;
      flameTongue(g, col, bx, by, (13 + 7 * rnd(i, 3)) * heat, 4.5, t, i * 1.7, 0.85 * a / 0.7, lean);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    if (this.mastered) { drawWarMask(g, col, x, y, alpha, this.t, this.flare); return; }
    // The flint mask: a knapped plate over the whole face, a heavy brow, two burning slits.
    g.fillStyle(col(FLINT.stoneDeep), alpha);
    g.beginPath();
    g.moveTo(x - 17, y - 13);
    g.lineTo(x - 7, y - 17);
    g.lineTo(x, y - 15);
    g.lineTo(x + 7, y - 17);
    g.lineTo(x + 17, y - 13);
    g.lineTo(x + 18, y - 1);
    g.lineTo(x + 13, y + 10);
    g.lineTo(x + 5, y + 16);
    g.lineTo(x, y + 14);
    g.lineTo(x - 5, y + 16);
    g.lineTo(x - 13, y + 10);
    g.lineTo(x - 18, y - 1);
    g.closePath();
    g.fillPath();
    g.fillStyle(col(FLINT.stone), alpha);
    g.beginPath();
    g.moveTo(x - 15, y - 11);
    g.lineTo(x - 7, y - 15);
    g.lineTo(x, y - 13);
    g.lineTo(x + 7, y - 15);
    g.lineTo(x + 15, y - 11);
    g.lineTo(x + 16, y - 1);
    g.lineTo(x + 11, y + 8);
    g.lineTo(x + 4, y + 13);
    g.lineTo(x - 4, y + 13);
    g.lineTo(x - 11, y + 8);
    g.lineTo(x - 16, y - 1);
    g.closePath();
    g.fillPath();
    // Conchoidal ripples where it was knapped.
    g.lineStyle(1, col(FLINT.stoneLit), 0.55 * alpha);
    for (const [cx, cy, r, s0, s1] of [[-9, 6, 7, 3.6, 5.6], [9, 6, 7, 3.9, 5.8], [0, 10, 5, 3.4, 6.0], [-10, -6, 5, 4.4, 6.2]]) {
      g.beginPath();
      g.arc(x + cx, y + cy, r, s0, s1);
      g.strokePath();
    }
    // A sharp ridge down the nose and a cut-edge glint.
    g.lineStyle(1.2, col(FLINT.edge), 0.75 * alpha);
    g.lineBetween(x, y - 13, x, y + 8);
    g.lineBetween(x - 15, y - 11, x - 7, y - 15);
    // The heavy brow over the eye slits.
    g.fillStyle(col(FLINT.stoneDark), alpha);
    g.fillTriangle(x - 14, y - 9, x - 2, y - 7, x - 13, y - 5);
    g.fillTriangle(x + 14, y - 9, x + 2, y - 7, x + 13, y - 5);
    // The slits glow from the fire behind the mask.
    g.fillStyle(col(FLINT.ember), (0.5 + 0.3 * this.flare) * alpha);
    g.fillEllipse(x - 7.2, y - 3.6, 10, 6);
    g.fillEllipse(x + 7.2, y - 3.6, 10, 6);
    // Mouth vent: a grille of three cuts with embers behind.
    g.fillStyle(col(FLINT.stoneDeep), alpha);
    for (const dx of [-4, 0, 4]) g.fillRect(x + dx - 0.9, y + 5, 1.8, 5);
    g.fillStyle(col(FLINT.flame), (0.4 + 0.25 * Math.sin(this.t * 6)) * alpha);
    for (const dx of [-4, 0, 4]) g.fillRect(x + dx - 0.5, y + 7, 1, 2.5);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    if (this.mastered) drawWarPlate(g, col, x, y, alpha, t, this.flare);
    if (this.crossed > 0) drawCrossBlades(g, col, x, y, this.crossAng, 1 - this.crossed, alpha);
    // A crown of flames bursting from the top of the mask.
    const big = this.mastered ? 1.3 : 1;
    for (let i = 0; i < 5; i++) {
      const dx = (i - 2) * 5.5;
      flameTongue(g, col, x + dx, y - 15 + Math.abs(i - 2) * 1.5, (11 - Math.abs(i - 2) * 2.5) * big * (1 + 0.4 * this.flare),
        3.4, t, i * 2.3, alpha, (i - 2) * 0.18);
    }
    // Refining Fire: a spark pip per stack on the brow, crackling.
    for (let i = 0; i < this.refine; i++) {
      const px = x + (i - (this.refine - 1) / 2) * 7;
      const py = y - 20;
      g.fillStyle(col(FLINT.flameCore), alpha);
      g.fillCircle(px, py, 1.8);
      g.lineStyle(1, col(FLINT.flameLit), 0.9 * alpha);
      for (let k = 0; k < 4; k++) {
        const ang = t * 7 + k * (TAU / 4) + i;
        const len = 3 + 2 * rnd(i + k, Math.floor(t * 12));
        g.lineBetween(px, py, px + Math.cos(ang) * len, py + Math.sin(ang) * len);
      }
    }
    // Flaming Hands: each hand is a blaze, smeared into blurred arcs.
    if (this.blazing) {
      for (const i of [0, 1] as const) {
        const h = this.handPos(i);
        for (let k = 0; k < 4; k++) {
          const ang = t * 26 + k * 1.6 + i * 3;
          const r = 9 + 4 * rnd(k, Math.floor(t * 20));
          g.lineStyle(3 - k * 0.5, col(k % 2 ? FLINT.flameLit : FLINT.flame), (0.7 - k * 0.12) * alpha);
          g.beginPath();
          g.arc(h.x, h.y, r, ang, ang + 1.4);
          g.strokePath();
        }
        flameTongue(g, col, h.x, h.y + 3, 12, 4, t, i * 4, 0.9 * alpha, 0);
      }
    }
    // The fire-starter is on fire: flames run up the body itself.
    if (this.burning) {
      for (let i = 0; i < 4; i++) {
        flameTongue(g, col, x - 12 + i * 8, y + 14 - (i % 2) * 6, 14, 4, t * 1.3, i * 3.1, 0.75 * alpha, (i - 1.5) * 0.15);
      }
    }
    // Firestriker: the blade trails low behind, its edge white-hot where it meets the floor.
    if (this.drag !== null) {
      const back = this.drag + Math.PI;
      const hx = x + Math.cos(back + 0.5) * 15;
      const hy = y + Math.sin(back + 0.5) * 12 + 5;
      const tx = x + Math.cos(back) * 46;
      const ty = y + Math.sin(back) * 40 + 15;
      g.lineStyle(7, col(FLINT.flame), 0.4 * alpha);
      g.lineBetween(hx, hy, tx, ty);
      g.lineStyle(3.4, col(FLINT.stoneDark), alpha);
      g.lineBetween(hx, hy, tx, ty);
      g.lineStyle(1.2, col(FLINT.edge), alpha);
      g.lineBetween(hx, hy, tx, ty);
      g.fillStyle(col(FLINT.flameLit), 0.7 * alpha);
      g.fillCircle(tx, ty, 5 + 1.5 * Math.sin(t * 40));
      g.fillStyle(col(FLINT.flameCore), alpha);
      g.fillCircle(tx, ty, 2.4);
      for (let i = 0; i < 3; i++) flameTongue(g, col, hx + (tx - hx) * (0.4 + i * 0.25), hy + (ty - hy) * (0.4 + i * 0.25), 9 + i * 2, 3, t, i * 1.9, 0.9 * alpha, Math.cos(back) * 0.8);
    }
    // Thermal Shock: a flaming blade sweeping the full circle.
    if (this.blade > 0) {
      const k = 1 - this.blade;
      const sweep = this.bladeAng + k * TAU;
      const h = { x: x + Math.cos(sweep) * 18, y: y + Math.sin(sweep) * 18 };
      const tip = { x: x + Math.cos(sweep) * 58, y: y + Math.sin(sweep) * 58 };
      g.lineStyle(7, col(FLINT.flame), 0.45 * alpha);
      g.lineBetween(h.x, h.y, tip.x, tip.y);
      g.lineStyle(3.2, col(FLINT.stoneDark), alpha);
      g.lineBetween(h.x, h.y, tip.x, tip.y);
      g.lineStyle(1.2, col(FLINT.flameCore), alpha);
      g.lineBetween(h.x, h.y, tip.x, tip.y);
    }
  }
}

// ── Shards ──────────────────────────────────────────────────────────────────

/**
 * A thrown flint shard: a knapped, tapered blade of stone, on fire, with a flame trail streaming
 * behind it. `size` 1 = the Flame Starter's shard. `refine` 0…3 burns it hotter (yellow-white core,
 * longer trail).
 */
export function drawShard(
  g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, ang: number, size: number,
  refine: number, t: number, seed: number, alpha = 1, scorching = false,
): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const P = (fx: number, fy: number): [number, number] => [x + (fx * c - fy * s) * size, y + (fx * s + fy * c) * size];
  // Supreme Scorch: soot rolls off it, and a black heart in the flame.
  if (scorching) {
    for (let i = 0; i < 4; i++) {
      const k = (t * 2.4 + rnd(seed, i + 11)) % 1;
      const [sx, sy] = P(-10 - k * 30, (rnd(seed, i + 4) - 0.5) * 11);
      g.fillStyle(0x0a0605, 0.6 * (1 - k) * alpha);
      g.fillCircle(sx, sy - k * 5, (2.5 + k * 4) * size);
    }
  }
  // Trail: flickering tongues streaming back.
  const trail = 18 + refine * 6;
  for (let i = 0; i < 3; i++) {
    const back = trail * (1 - i * 0.22) * (0.85 + 0.2 * Math.sin(t * 30 + seed + i));
    const off = (rnd(seed, i) - 0.5) * 5;
    const [ax, ay] = P(-4, off * 0.3);
    const [bx, by] = P(-4 - back, off);
    g.lineStyle((6 - i * 1.6) * size, col(i === 0 ? FLINT.flameRed : i === 1 ? FLINT.flame : FLINT.flameLit), (0.4 + i * 0.15) * alpha);
    g.lineBetween(ax, ay, bx, by);
  }
  if (refine > 0) {
    g.fillStyle(col(FLINT.flameCore), 0.25 * refine * alpha);
    const [hx, hy] = P(0, 0);
    g.fillCircle(hx, hy, (8 + refine * 2) * size);
  }
  if (scorching) {
    const [ax, ay] = P(-5, 0);
    const [bx, by] = P(-16, 0);
    g.lineStyle(2.4 * size, 0x0a0605, 0.8 * alpha);
    g.lineBetween(ax, ay, bx, by);
  }
  // The blade itself.
  const pts = [P(10, 0), P(2, -4), P(-6, -2.6), P(-7, 1.5), P(1, 4)];
  g.fillStyle(col(FLINT.stoneDark), alpha);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillPath();
  g.fillStyle(col(FLINT.stone), alpha);
  const inner = [P(8, -0.3), P(2, -2.8), P(-4, -1.6), P(1, 0.8)];
  g.beginPath();
  g.moveTo(inner[0][0], inner[0][1]);
  for (let i = 1; i < inner.length; i++) g.lineTo(inner[i][0], inner[i][1]);
  g.closePath();
  g.fillPath();
  // Glowing cut edge, hotter with each refine.
  const [e1x, e1y] = P(10, 0);
  const [e2x, e2y] = P(1, 4);
  g.lineStyle(1.2 * size + 0.4, col(refine > 0 ? FLINT.flameCore : FLINT.flameLit), alpha);
  g.lineBetween(e1x, e1y, e2x, e2y);
}

/** Flint struck on steel: the striker and the steel meet at (x, y), and sparks fly. */
export function drawStrike(
  g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, ang: number, k: number, seed: number,
): void {
  const a = 1 - k;
  // The steel: a C-shaped striker.
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  g.lineStyle(3, col(FLINT.steelDark), a);
  g.beginPath();
  g.arc(x - c * 4, y - s * 4, 6, ang + 0.9, ang + TAU - 0.9);
  g.strokePath();
  g.lineStyle(1.2, col(FLINT.steel), a);
  g.beginPath();
  g.arc(x - c * 4, y - s * 4, 6, ang + 1.1, ang + TAU - 1.1);
  g.strokePath();
  // The flint, scraping down it.
  const fx = x + c * 3 + Math.cos(ang + 1.6) * (6 - 10 * Math.min(1, k * 3));
  const fy = y + s * 3 + Math.sin(ang + 1.6) * (6 - 10 * Math.min(1, k * 3));
  g.fillStyle(col(FLINT.stoneDark), a);
  g.fillTriangle(fx - 4, fy - 3, fx + 5, fy, fx - 3, fy + 4);
  // The sparks.
  for (let i = 0; i < 12; i++) {
    const sa = ang + (rnd(seed, i) - 0.5) * 2.2;
    const sp = 18 + 50 * rnd(seed, i + 20);
    const d0 = sp * k;
    const d1 = sp * Math.min(1, k + 0.12);
    const drop = k * k * 20;
    g.lineStyle(1.3, col(i % 3 ? FLINT.flameLit : FLINT.flameCore), a);
    g.lineBetween(x + Math.cos(sa) * d0, y + Math.sin(sa) * d0 + drop, x + Math.cos(sa) * d1, y + Math.sin(sa) * d1 + drop);
  }
  if (k < 0.25) {
    g.fillStyle(col(FLINT.flameCore), (1 - k * 4) * 0.8);
    g.fillCircle(x, y, 5);
  }
}

/**
 * Firestriker's blade raking the floor at (x, y): a glowing score that cools, and a fan of sparks thrown
 * back along `ang`, falling as they die. `power` 1 = unrefined.
 */
export function drawRake(
  g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, ang: number, k: number, seed: number, power: number,
): void {
  const a = 1 - k;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  g.lineStyle(4, col(FLINT.stoneDeep), 0.5 * a);
  g.lineBetween(x - c * 13, y - s * 13, x + c * 13, y + s * 13);
  g.lineStyle(1.8, col(k < 0.35 ? FLINT.flameCore : k < 0.7 ? FLINT.molten : FLINT.ember), a);
  g.lineBetween(x - c * 13, y - s * 13, x + c * 13, y + s * 13);
  const n = Math.round(8 * power);
  for (let i = 0; i < n; i++) {
    const sa = ang + (rnd(seed, i) - 0.5) * 1.9;
    const reach = (20 + 44 * rnd(seed, i + 20)) * power;
    const d0 = reach * (1 - (1 - k) * (1 - k));
    const d1 = d0 + 7 * a;
    const lift = Math.sin(Math.min(1, k * 1.2) * Math.PI) * (6 + 14 * rnd(seed, i + 40));
    g.lineStyle(1.4, col(i % 3 ? FLINT.flameLit : FLINT.flameCore), a);
    g.lineBetween(x + Math.cos(sa) * d0, y + Math.sin(sa) * d0 - lift, x + Math.cos(sa) * d1, y + Math.sin(sa) * d1 - lift);
  }
}

/** One patch of a refined Firestriker's trail. `k` 0…1 grows it in and dies it out; `heat` 0…1 is how refined it was. */
export function drawFlameTrail(
  g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, r: number, k: number, heat: number, t: number, seed: number,
): void {
  if (k <= 0) return;
  g.fillStyle(col(FLINT.stoneDeep), 0.45 * k);
  g.fillEllipse(x, y, r * 2, r * 1.3);
  g.fillStyle(col(FLINT.ember), (0.24 + 0.06 * Math.sin(t * 10 + seed)) * k);
  g.fillEllipse(x, y, r * 1.6, r);
  if (heat > 0.6) {
    g.fillStyle(col(FLINT.flameLit), 0.22 * k);
    g.fillEllipse(x, y, r, r * 0.6);
  }
  for (let i = 0; i < 3; i++) {
    const a = seed + i * 2.1;
    flameTongue(g, col, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.3 + 3, (13 + 10 * heat) * k * (0.8 + 0.4 * rnd(seed, i)), 4 + heat * 1.5, t, seed + i * 1.9, 0.9 * k);
  }
}

// ── Arson: the burn and its counter ─────────────────────────────────────────

/** Flames clinging to a burning body; `heat` 0…1 is how hot the burn is. */
export function drawBurn(
  g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, r: number, heat: number, t: number, seed: number, alpha: number,
): void {
  const n = 3 + Math.round(heat * 3);
  for (let i = 0; i < n; i++) {
    const ang = Math.PI + (i + 0.5) / n * Math.PI;
    const bx = x + Math.cos(ang) * r * 0.75;
    const by = y + Math.sin(ang) * r * 0.5 + r * 0.45;
    flameTongue(g, col, bx, by, (9 + 9 * heat) * (0.8 + 0.4 * rnd(seed, i)), 3 + heat * 2, t, seed + i * 2.2, 0.8 * alpha, (ang - Math.PI * 1.5) * 0.5);
  }
  // Rising embers.
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.9 + rnd(seed, i + 7)) % 1;
    g.fillStyle(col(FLINT.flameLit), (1 - k) * alpha);
    g.fillCircle(x + (rnd(seed, i + 3) - 0.5) * r * 1.4 + Math.sin(t * 5 + i) * 3, y - r * 0.3 - k * 30, 1.4);
  }
}

/**
 * The Arson heat counter over a burning head: a hot pepper whose red drains away as the burn runs
 * out (`left` 1…0), and beside it a vertical spice meter, filled to how hot the burn is (`heat` 0…1).
 */
export function drawHeatCounter(
  g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, left: number, heat: number,
  t: number, alpha: number, shaking = false, haste = 0,
): void {
  const jx = shaking ? Math.sin(t * 70) * 1.2 : 0;
  const px = x - 6 + jx;
  const py = y;
  // Pepper: stem and cap on top, a curved pod below. Drawn as an empty husk, then the red fill
  // clipped to `left` of its height from the bottom up.
  const fillPts: [number, number][] = [[px - 5, py - 6], [px + 5, py - 6], [px + 5.5, py - 1], [px + 3.5, py + 5], [px, py + 9], [px - 3.5, py + 11], [px - 2.5, py + 6], [px - 5, py]];
  g.fillStyle(col(FLINT.meterBack), 0.75 * alpha);
  g.fillPoints(fillPts.map(([fx, fy]) => new Phaser.Geom.Point(fx, fy)), true);
  // Fill: the pod again, cropped from the top down as the burn runs out.
  const top = py - 6 + 17 * (1 - Phaser.Math.Clamp(left, 0, 1));
  g.fillStyle(col(FLINT.pepper), alpha);
  g.beginPath();
  const clipped = fillPts.map(([fx, fy]) => [fx, Math.max(fy, top)] as [number, number]);
  g.moveTo(clipped[0][0], clipped[0][1]);
  for (let i = 1; i < clipped.length; i++) g.lineTo(clipped[i][0], clipped[i][1]);
  g.closePath();
  g.fillPath();
  g.fillStyle(col(FLINT.pepperLit), 0.8 * alpha);
  if (left > 0.15) g.fillEllipse(px - 2, Math.max(top + 2, py - 2), 2, 4);
  g.lineStyle(1, col(FLINT.pepperDark), alpha);
  g.beginPath();
  for (let i = 0; i < fillPts.length; i++) {
    if (i === 0) g.moveTo(fillPts[i][0], fillPts[i][1]); else g.lineTo(fillPts[i][0], fillPts[i][1]);
  }
  g.closePath();
  g.strokePath();
  // Accelerant: a hot bar under the pepper for each time the flame was sped up.
  for (let i = 0; i < haste; i++) {
    g.fillStyle(col(FLINT.flameCore), alpha * (0.6 + 0.4 * Math.sin(t * 16 - i)));
    g.fillRect(x - 11 + i * 4.6, y + 14, 3.4, 2.2);
  }
  // Stem.
  g.fillStyle(col(FLINT.stem), alpha);
  g.fillEllipse(px, py - 7, 9, 3);
  g.lineStyle(1.6, col(FLINT.stem), alpha);
  g.lineBetween(px, py - 7, px + 2.5, py - 11);
  // Spice meter: a thin vertical tube, filled from the bottom; flames lick its top when hot.
  const mx = x + 6 + jx;
  const mh = 20;
  const mTop = y - 9;
  g.fillStyle(col(FLINT.meterBack), 0.8 * alpha);
  g.fillRoundedRect(mx - 2.5, mTop, 5, mh, 2);
  const fillH = (mh - 2) * Phaser.Math.Clamp(heat, 0, 1);
  const hot = heat > 0.66 ? FLINT.flameCore : heat > 0.33 ? FLINT.flameLit : FLINT.flame;
  g.fillStyle(col(FLINT.flameRed), alpha);
  g.fillRect(mx - 1.5, mTop + mh - 1 - fillH, 3, fillH);
  g.fillStyle(col(hot), alpha);
  g.fillRect(mx - 0.6, mTop + mh - 1 - fillH, 1.2, fillH);
  // Ticks for the three refine levels.
  g.lineStyle(0.8, col(FLINT.edge), 0.6 * alpha);
  for (let i = 1; i <= 3; i++) {
    const ty = mTop + mh - 1 - (mh - 2) * (i / 3);
    g.lineBetween(mx - 2.5, ty, mx - 1, ty);
  }
  if (heat > 0.5) flameTongue(g, col, mx, mTop + mh - 1 - fillH, 4 + 4 * heat, 1.8, t, 1.3, alpha, 0);
}

// ── Thermal Shock ───────────────────────────────────────────────────────────

/** The flaming blade's ring: a sweep of fire all the way round the caster. */
export function drawSlashRing(g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, r: number, k: number, ang: number): void {
  const sweep = Math.min(1, k * 1.8) * TAU;
  const fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
  for (let i = 0; i < 3; i++) {
    const rr = r * (0.78 + i * 0.11);
    g.lineStyle(9 - i * 3, col(i === 0 ? FLINT.flameRed : i === 1 ? FLINT.flame : FLINT.flameCore), (0.35 + i * 0.2) * fade);
    g.beginPath();
    g.arc(x, y, rr, ang, ang + sweep);
    g.strokePath();
  }
  // The leading edge throws flames outward.
  const lead = ang + sweep;
  for (let i = 0; i < 3; i++) {
    const a2 = lead - i * 0.18;
    flameTongue(g, col, x + Math.cos(a2) * r, y + Math.sin(a2) * r, 16 - i * 4, 4, k * 10, i, fade, a2 + Math.PI / 2);
  }
}

/**
 * Molten lines breaking out across a stunned body: glowing cracks that branch out from the core
 * and widen as `k` 0…1 runs to the eruption.
 */
export function drawMoltenLines(
  g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, r: number, k: number, seed: number, t: number,
): void {
  const grow = Math.min(1, k * 1.3);
  g.fillStyle(col(FLINT.ember), (0.15 + 0.35 * k) * (0.8 + 0.2 * Math.sin(t * 20)));
  g.fillCircle(x, y, r * (0.8 + 0.4 * k));
  for (let i = 0; i < 7; i++) {
    const a0 = (i / 7) * TAU + rnd(seed, i) * 0.6;
    let px = x;
    let py = y;
    const segs = 4;
    const len = r * 1.25 * grow;
    for (let sgi = 0; sgi < segs; sgi++) {
      const a = a0 + (rnd(seed, i * 10 + sgi) - 0.5) * 1.1;
      const nx = px + Math.cos(a) * len / segs;
      const ny = py + Math.sin(a) * len / segs;
      g.lineStyle(3.2 * (1 - sgi / segs) + 1, col(FLINT.flameRed), 0.75);
      g.lineBetween(px, py, nx, ny);
      g.lineStyle(1.4 * (1 - sgi / segs) + 0.5, col(k > 0.7 ? FLINT.flameCore : FLINT.flameLit), 1);
      g.lineBetween(px, py, nx, ny);
      // A side branch off the second joint.
      if (sgi === 1) {
        const ba = a + (rnd(seed, i + 40) > 0.5 ? 0.9 : -0.9);
        g.lineStyle(1, col(FLINT.molten), 0.9);
        g.lineBetween(nx, ny, nx + Math.cos(ba) * len * 0.28, ny + Math.sin(ba) * len * 0.28);
      }
      px = nx;
      py = ny;
    }
  }
}

/** The eruption: molten jets out of the body, a flash, and slag flung out. `power` 0…1 scales it. */
export function drawEruption(
  g: Phaser.GameObjects.Graphics, col: FlintColorFn, x: number, y: number, r: number, k: number, seed: number, power: number,
): void {
  const a = 1 - k;
  const R = r * (0.6 + 0.8 * power);
  g.fillStyle(col(FLINT.flameCore), 0.8 * a * a);
  g.fillCircle(x, y, R * (0.3 + 0.5 * k));
  g.fillStyle(col(FLINT.flame), 0.4 * a);
  g.fillCircle(x, y, R * (0.5 + 0.7 * k));
  g.lineStyle(3, col(FLINT.flameLit), 0.8 * a);
  g.strokeCircle(x, y, R * (0.4 + 1.0 * k));
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * TAU + rnd(seed, i) * 0.4;
    const d0 = R * 0.2;
    const d1 = R * (0.6 + 0.9 * k) * (0.7 + 0.5 * rnd(seed, i + 5));
    g.lineStyle(4 * a + 1, col(i % 2 ? FLINT.molten : FLINT.flameRed), a);
    g.lineBetween(x + Math.cos(ang) * d0, y + Math.sin(ang) * d0, x + Math.cos(ang) * d1, y + Math.sin(ang) * d1);
    // Slag globs at the ends, falling.
    g.fillStyle(col(FLINT.ember), a);
    g.fillCircle(x + Math.cos(ang) * d1, y + Math.sin(ang) * d1 + k * k * 14, 2.4 * a + 0.6);
  }
}
