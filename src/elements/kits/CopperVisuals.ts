import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { copperMaster } from './mastery/Looks3';

/**
 * Copper — a steampunk robot: a riveted copper boiler of a body with a brass band round its
 * middle, a pressure gauge on the chest, a cog turning on its flank, a little smokestack puffing on
 * top and two electric-blue eyes. Everything CopperKit puts on the field is drawn here: the pylons
 * (a riveted copper post with a cog collar and a glass insulator cap), the chain arcs between them,
 * the pulse wave, the charged glow of a flying pylon, the electric blasts and the overload bolts.
 */

export type CopperColorFn = ColorFn;

export const CU = {
  copper: 0xb87333,
  copperLit: 0xe0a066,
  copperDark: 0x7a4520,
  verdigris: 0x5fae98,
  brass: 0xd9b34a,
  brassDark: 0x8e6f22,
  iron: 0x3b3430,
  ironLit: 0x6a5f58,
  glass: 0xbfefff,
  spark: 0x9ff3ff,
  sparkHot: 0xffffff,
  sparkDeep: 0x3fb8e8,
  smoke: 0x9a948e,
};

const COPPER_AVATAR: AvatarSpec = {
  hands: [
    // Riveted copper gauntlet balls with a brass knuckle band and a blue spark glint.
    { r: 7.4, color: CU.sparkDeep, alpha: 0.25 },
    { r: 6.3, color: CU.copperDark, alpha: 1 },
    { r: 5, color: CU.copper, alpha: 1, ox: -0.6, oy: -0.6 },
    { r: 1.5, color: CU.copperLit, alpha: 0.9, ox: -2, oy: -2 },
  ],
  eyeWhite: 0xd8fbff,
  eyePupil: 0x13506a,
  squash: { div: 18, x: 0.18, y: 0.1 },
};

function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** A cog: `teeth` square teeth round a disc, with a hub. */
export function drawCog(
  g: Phaser.GameObjects.Graphics, col: CopperColorFn, x: number, y: number, r: number, teeth: number,
  spin: number, base: number, lit: number, alpha: number,
): void {
  g.fillStyle(col(base), alpha);
  for (let i = 0; i < teeth; i++) {
    const a = spin + (i / teeth) * TAU;
    const w = (Math.PI / teeth) * 0.55;
    const pts = [
      new Phaser.Geom.Point(x + Math.cos(a - w) * r * 0.8, y + Math.sin(a - w) * r * 0.8),
      new Phaser.Geom.Point(x + Math.cos(a - w * 0.7) * r * 1.22, y + Math.sin(a - w * 0.7) * r * 1.22),
      new Phaser.Geom.Point(x + Math.cos(a + w * 0.7) * r * 1.22, y + Math.sin(a + w * 0.7) * r * 1.22),
      new Phaser.Geom.Point(x + Math.cos(a + w) * r * 0.8, y + Math.sin(a + w) * r * 0.8),
    ];
    g.fillPoints(pts, true);
  }
  g.fillCircle(x, y, r);
  g.fillStyle(col(lit), alpha);
  g.fillCircle(x - r * 0.15, y - r * 0.15, r * 0.7);
  g.fillStyle(col(base), alpha);
  g.fillCircle(x, y, r * 0.38);
  g.fillStyle(col(CU.iron), alpha);
  g.fillCircle(x, y, r * 0.2);
}

/** A jagged lightning line from a to b; `seed` keeps its shape for a few frames. */
export function drawBolt(
  g: Phaser.GameObjects.Graphics, ax: number, ay: number, bx: number, by: number, seed: number,
  width: number, alpha: number, jag = 0.18, segs = 0, col: CopperColorFn = (c) => c,
): void {
  const len = Math.hypot(bx - ax, by - ay);
  if (len < 1) return;
  const n = segs || Math.max(3, Math.min(14, Math.round(len / 26)));
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  const pts: Phaser.Geom.Point[] = [new Phaser.Geom.Point(ax, ay)];
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const off = (rnd(seed, i) - 0.5) * 2 * len * jag * Math.sin(u * Math.PI) * 0.6;
    pts.push(new Phaser.Geom.Point(ax + (bx - ax) * u + nx * off, ay + (by - ay) * u + ny * off));
  }
  pts.push(new Phaser.Geom.Point(bx, by));
  g.lineStyle(width * 3.2, col(CU.sparkDeep), 0.22 * alpha);
  g.strokePoints(pts, false);
  g.lineStyle(width * 1.6, col(CU.spark), 0.75 * alpha);
  g.strokePoints(pts, false);
  g.lineStyle(Math.max(1, width * 0.6), CU.sparkHot, alpha);
  g.strokePoints(pts, false);
}

// ── The robot ────────────────────────────────────────────────────────────────

export class CopperAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = copperMaster;
  protected formPower(): number { return Math.max(this.flare, this.charging); }

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    if (layer === 'extras') this.drawExtras(g, x, y, a, alpha); // The pylon that is its head.
  }
  /** 1 on a cast, decays: the eyes and gauge flare, the stack puffs. */
  flare = 0;
  /** 1 while Chain runs: arcs crawl over the body. */
  charging = 0;
  /** Pylon Mk2 (Click+): the pylon on the mastered robot's head is one too. */
  mk2 = false;
  private crowned = false;
  private puffs: { x: number; y: number; born: number; r: number }[] = [];
  private puffAt = 0;

  constructor(scene: Phaser.Scene, tint: CopperColorFn, depth = 6) {
    super(scene, tint, depth, COPPER_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 420);
    this.puffAt -= delta;
    if (this.puffAt <= 0) {
      this.puffAt = this.flare > 0.3 ? 110 : 520;
      this.puffs.push({ x: x + 8, y: y - 26, born: this.t, r: 2.2 + Math.random() * 1.4 });
      if (this.puffs.length > 10) this.puffs.shift();
    }
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.crowned = on;
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? CU.brass : CU.sparkDeep), on ? 0.45 : 0.25));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(CU.iron), 0.35 * a);
    g.fillEllipse(x, y + 20, 38, 10);
    const pulse = 0.12 + this.flare * 0.25 + this.charging * 0.15;
    g.fillStyle(col(CU.spark), pulse * a);
    g.fillCircle(x, y, 24);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // The boiler: one copper orb, shaded.
    g.fillStyle(col(CU.copperDark), alpha);
    g.fillCircle(x, y, 17.5);
    g.fillStyle(col(CU.copper), alpha);
    g.fillCircle(x - 0.6, y - 0.8, 16.2);
    g.fillStyle(col(CU.copperLit), 0.55 * alpha);
    g.fillEllipse(x - 6, y - 8, 12, 7);
    // A patch of verdigris low on one side.
    g.fillStyle(col(CU.verdigris), 0.45 * alpha);
    g.fillEllipse(x - 10, y + 9, 6, 3.4);
    // The brass band round the middle, riveted.
    g.fillStyle(col(CU.brassDark), alpha);
    g.fillRect(x - 16.6, y + 3, 33.2, 4.4);
    g.fillStyle(col(CU.brass), alpha);
    g.fillRect(x - 16.2, y + 3.2, 32.4, 2);
    g.fillStyle(col(CU.brassDark), alpha);
    for (let i = -3; i <= 3; i++) g.fillCircle(x + i * 4.8, y + 5.2, 0.8);
    // Rivets round the face plate.
    g.fillStyle(col(CU.copperDark), alpha);
    for (let i = 0; i < 7; i++) {
      const ang = Math.PI * 1.08 + (i / 6) * Math.PI * 0.84;
      g.fillCircle(x + Math.cos(ang) * 13.5, y + Math.sin(ang) * 13.5, 0.9);
    }
    // The pressure gauge on the chest: the needle jumps on a cast.
    const gx = x + 4;
    const gy = y + 11;
    g.fillStyle(col(CU.brassDark), alpha);
    g.fillCircle(gx, gy, 4.2);
    g.fillStyle(0xf4ecd8, alpha);
    g.fillCircle(gx, gy, 3.2);
    const needle = -Math.PI * 0.85 + (0.25 + this.flare * 0.6 + Math.sin(this.t * 7) * 0.04) * Math.PI * 0.7 * 2;
    g.lineStyle(0.9, 0xc0302a, alpha);
    g.lineBetween(gx, gy, gx + Math.cos(needle) * 2.8, gy + Math.sin(needle) * 2.8);
    // A cog turning on the flank.
    drawCog(g, col, x - 9, y + 11, 3.6, 8, this.t * 1.6 + this.flare * 3, CU.brassDark, CU.brass, alpha);
    // Electric crawl over the plate while Chain runs.
    if (this.charging > 0) {
      const s = Math.floor(this.t * 14);
      for (let i = 0; i < 2; i++) {
        const a0 = rnd(s, i) * TAU;
        const a1 = a0 + 0.9 + rnd(s, i + 5);
        drawBolt(g, x + Math.cos(a0) * 15, y + Math.sin(a0) * 15, x + Math.cos(a1) * 15, y + Math.sin(a1) * 15, s + i, 0.8, 0.8 * alpha * this.charging, 0.4, 4, col);
      }
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    if (this.crowned) { this.drawCrown(g, x, y, alpha); return; }
    // The smokestack on the crown, a brass lip on top.
    g.fillStyle(col(CU.iron), alpha);
    g.fillRect(x + 5, y - 27, 6, 10);
    g.fillStyle(col(CU.ironLit), alpha);
    g.fillRect(x + 5.6, y - 27, 1.6, 10);
    g.fillStyle(col(CU.brass), alpha);
    g.fillRect(x + 3.8, y - 28.6, 8.4, 2.4);
    // Smoke puffs drift up and fade.
    for (const p of this.puffs) {
      const age = this.t - p.born;
      if (age > 1.4) continue;
      const k = age / 1.4;
      g.fillStyle(col(CU.smoke), (1 - k) * 0.55 * alpha);
      g.fillCircle(p.x + Math.sin(age * 3 + p.r) * 3 + k * 4, p.y - k * 20, p.r + k * 4);
    }
    // A short antenna with a spark ball on the other side of the crown.
    g.lineStyle(1.4, col(CU.copperDark), alpha);
    g.lineBetween(x - 7, y - 16, x - 9, y - 26);
    const sp = 0.6 + Math.sin(this.t * 9) * 0.25 + this.flare * 0.4;
    g.fillStyle(col(CU.spark), Math.min(1, sp) * alpha);
    g.fillCircle(x - 9, y - 27, 2.6);
    g.fillStyle(CU.sparkHot, alpha);
    g.fillCircle(x - 9, y - 27, 1.1);
    if (this.flare > 0.2) {
      const s = Math.floor(this.t * 20);
      drawBolt(g, x - 9, y - 27, x - 9 + (rnd(s, 1) - 0.5) * 18, y - 35 - rnd(s, 2) * 6, s, 0.7, this.flare * alpha, 0.5, 3, col);
    }
  }

  /** Mastered: a pylon of its own bolted to the crown in place of the stack, on a brass clamp. */
  private drawCrown(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const col = this.tint;
    const glow = Math.min(1, 0.35 + this.flare * 0.6 + this.charging * 0.65);
    for (const p of this.puffs) {
      const k = (this.t - p.born) / 1.4;
      if (k > 1) continue;
      g.fillStyle(col(CU.smoke), (1 - k) * 0.4 * alpha);
      g.fillCircle(p.x + 4 + k * 5, p.y + 8 - k * 20, p.r + k * 4);
    }
    drawPost(g, col, x, y - 13, HEAD_SCALE, {
      t: this.t, seed: 3.1, glow, spin: this.t * (1.2 + glow * 3), hit: 0, hpFrac: 1, mk2: this.mk2, a: alpha,
    });
    // The clamp: a brass strap over the foot plate, down both sides of the boiler.
    g.lineStyle(3, col(CU.brassDark), alpha);
    g.beginPath(); g.arc(x, y, 16.6, -Math.PI * 0.84, -Math.PI * 0.16); g.strokePath();
    g.lineStyle(1.4, col(CU.brass), alpha);
    g.beginPath(); g.arc(x, y, 17, -Math.PI * 0.84, -Math.PI * 0.16); g.strokePath();
    if (this.flare > 0.2) {
      const s = Math.floor(this.t * 20);
      drawBolt(g, x, y - HEAD_CAP, x + (rnd(s, 1) - 0.5) * 26, y - HEAD_CAP - 9 - rnd(s, 2) * 8, s, 0.9, this.flare * alpha, 0.5, 3, col);
    }
  }
}

// ── Pylons ───────────────────────────────────────────────────────────────────


/** How much bigger than its drawing a pylon on the field stands. */
export const PYLON_SCALE = 1.45;
/** Height of a pylon's glass cap above its foot: where links and arcs join it. */
export const PYLON_CAP = 21 * PYLON_SCALE;
/** The mastered robot's own pylon: its size, and the height of its cap above the body's centre. */
const HEAD_SCALE = 0.85;
export const HEAD_CAP = 13 + 21 * HEAD_SCALE;

export interface PylonView {
  x: number; y: number; t: number; seed: number;
  /** 0..1 health left. */
  hpFrac: number;
  /** 1 just hit, fading. */
  hit: number;
  /** 0..1 while charged (flying and electrified). */
  charged: number;
  /** 0..1 just planted: it drops in. */
  born: number;
  /** 0..1 lightning about to hit it (Overload telegraph). */
  doomed: number;
  /** Chain is running through it. */
  live: boolean;
  /** Pylon Mk2 (Click+). */
  mk2: boolean;
  /** Standing in its owner's lightning field. */
  boosted: boolean;
}

interface PostLook { t: number; seed: number; glow: number; spin: number; hit: number; hpFrac: number; mk2: boolean; a: number }

/** The post itself, foot at (x, y + 8k): shared by the field's pylons and the one on the mastered robot's head. */
function drawPost(g: Phaser.GameObjects.Graphics, col: CopperColorFn, x: number, y: number, k: number, v: PostLook): void {
  const { a, t } = v;
  const white = v.hit > 0.5;
  // Foot plate, bolted down.
  g.fillStyle(col(CU.iron), a);
  g.fillEllipse(x, y + 8 * k, 22 * k, 8 * k);
  g.fillStyle(col(CU.ironLit), a);
  g.fillEllipse(x, y + 7 * k, 18 * k, 5 * k);
  g.fillStyle(col(CU.brass), a);
  for (const bx of [-7.5, 7.5]) g.fillCircle(x + bx * k, y + 7.4 * k, 1.1 * k);
  if (v.mk2) {
    // Mk2: buttress fins either side of a wider post.
    for (const sd of [-1, 1]) {
      g.fillStyle(col(CU.brassDark), a);
      g.fillTriangle(x + sd * 4 * k, y - 6 * k, x + sd * 10 * k, y + 7 * k, x + sd * 4 * k, y + 7 * k);
      g.fillStyle(col(CU.brass), a);
      g.fillTriangle(x + sd * 4 * k, y - 3 * k, x + sd * 8 * k, y + 6 * k, x + sd * 4 * k, y + 6 * k);
    }
  }
  // The post.
  g.fillStyle(col(CU.copperDark), a);
  g.fillRect(x - 5 * k, y - 14 * k, 10 * k, 22 * k);
  g.fillStyle(col(white ? 0xffffff : CU.copper), a);
  g.fillRect(x - 4 * k, y - 14 * k, 7 * k, 22 * k);
  g.fillStyle(col(CU.copperLit), 0.7 * a);
  g.fillRect(x - 3 * k, y - 14 * k, 1.8 * k, 22 * k);
  if (v.mk2) {
    // A glass tube up the front with the charge running through it, and copper windings over it.
    g.fillStyle(col(CU.iron), a);
    g.fillRect(x - 2.2 * k, y - 12 * k, 4.4 * k, 18 * k);
    g.fillStyle(col(CU.sparkDeep), a);
    g.fillRect(x - 1.5 * k, y - 11.4 * k, 3 * k, 16.8 * k);
    const run = (t * (1.1 + v.glow * 2.2) + v.seed) % 1;
    g.fillStyle(CU.sparkHot, 0.9 * a);
    g.fillEllipse(x, y + 5 * k - run * 16 * k, 2.6 * k, 4 * k);
    g.lineStyle(1.5 * k, col(CU.copperLit), a);
    for (let i = 0; i < 4; i++) g.lineBetween(x - 4.6 * k, y + (4 - i * 4.4) * k, x + 4.6 * k, y + (2.6 - i * 4.4) * k);
  } else {
    g.fillStyle(col(CU.copperDark), a);
    for (const ry of [-8, 0, 6]) { g.fillCircle(x - 2.6 * k, y + ry * k, 0.7 * k); g.fillCircle(x + 2.6 * k, y + ry * k, 0.7 * k); }
  }
  // Damage: verdigris and cracks creep up as health goes.
  if (v.hpFrac < 0.67) {
    g.fillStyle(col(CU.verdigris), 0.6 * a);
    g.fillEllipse(x + 1 * k, y + 4 * k, 6 * k, 4 * k);
  }
  if (v.hpFrac < 0.34) {
    g.lineStyle(k, col(CU.iron), a);
    g.lineBetween(x - 3 * k, y - 10 * k, x + k, y - 4 * k);
    g.lineBetween(x + k, y - 4 * k, x - k, y + 2 * k);
  }
  // Brass cog collar; Mk2 meshes a second, iron one against it.
  if (v.mk2) drawCog(g, col, x + 7.4 * k, y - 11.5 * k, 3.4 * k, 7, -v.spin * 1.7, CU.iron, CU.ironLit, a);
  drawCog(g, col, x, y - 14 * k, 6 * k, 9, v.spin, CU.brassDark, CU.brass, a);
  const cy = y - 21 * k;
  if (v.mk2) {
    // Two prongs hold the cap, and a tilted ring turns round it.
    g.lineStyle(1.6 * k, col(CU.brass), a);
    for (const sd of [-1, 1]) {
      g.lineBetween(x + sd * 3 * k, y - 16 * k, x + sd * 7 * k, cy - k);
      g.lineBetween(x + sd * 7 * k, cy - k, x + sd * 5 * k, cy - 6.5 * k);
      g.fillStyle(col(CU.spark), a);
      g.fillCircle(x + sd * 5 * k, cy - 6.5 * k, 1.4 * k);
    }
    g.lineStyle(1.3 * k, col(CU.sparkDeep), 0.9 * a);
    g.strokeEllipse(x, cy, 17 * k, (5 + Math.sin(t * 2 + v.seed) * 2) * k);
    const ra = t * 3.4 + v.seed;
    g.fillStyle(CU.sparkHot, a);
    g.fillCircle(x + Math.cos(ra) * 8.5 * k, cy + Math.sin(ra) * (2.5 + Math.sin(t * 2 + v.seed)) * k, 1.4 * k);
  }
  // Glass insulator cap.
  if (v.glow > 0 || v.mk2) {
    g.fillStyle(col(CU.spark), (0.25 * v.glow + (v.mk2 ? 0.12 : 0)) * a);
    g.fillCircle(x, cy, (10 + Math.sin(t * 20 + v.seed) * 2) * k);
  }
  g.fillStyle(col(CU.glass), (0.75 + v.glow * 0.25) * a);
  g.fillCircle(x, cy, 4.6 * k);
  g.fillStyle(CU.sparkHot, (0.4 + v.glow * 0.6) * a);
  g.fillCircle(x - 1.2 * k, cy - 1.2 * k, 1.6 * k);
  // Idle: a small spark now and then off the cap.
  const s = Math.floor(t * 6 + v.seed * 10);
  if (rnd(s, 3) > 0.82 || v.glow > 0) {
    const ang = rnd(s, 4) * TAU;
    const len = (7 + v.glow * 8) * k;
    drawBolt(g, x, cy, x + Math.cos(ang) * len, cy + Math.sin(ang) * len, s, 0.7, 0.7 * a, 0.5, 3, col);
  }
}

/**
 * A pylon, seen from above-front: an iron foot plate, a riveted copper post, a brass cog collar
 * and a glass insulator cap that glows with whatever charge is in it. It falls out of the sky onto its spot.
 */
export function drawPylon(g: Phaser.GameObjects.Graphics, ground: Phaser.GameObjects.Graphics, col: CopperColorFn, v: PylonView): void {
  const k = PYLON_SCALE;
  const drop = (1 - v.born * v.born) * 90;
  const x = v.x;
  const y = v.y - drop;
  const a = Math.min(1, 0.4 + v.born);
  ground.fillStyle(0x000000, 0.28 * a);
  ground.fillEllipse(v.x, v.y + 9 * k, 26 * k * (0.5 + 0.5 * v.born), 9 * k * (0.5 + 0.5 * v.born));
  const glow = Math.max(v.charged, v.live ? 0.8 : 0, v.doomed, v.boosted ? 0.6 : 0);
  drawPost(g, col, x, y, k, {
    t: v.t, seed: v.seed, glow, spin: v.t * (v.live || v.charged > 0 || v.boosted ? 4 : 0.6) + v.seed, hit: v.hit, hpFrac: v.hpFrac, mk2: v.mk2, a,
  });
  // Boosted by a lightning field: current climbs the post from the floor.
  if (v.boosted) {
    const bs = Math.floor(v.t * 16 + v.seed * 5);
    for (const sd of [-1, 1]) drawBolt(g, x + sd * (12 + rnd(bs, sd + 2) * 6), y + 10 * k, x + sd * 4, y - 18 * k, bs + sd, 1.1, 0.9 * a, 0.3, 5, col);
  }
  // Charged: a crackling shell round the whole pylon.
  if (v.charged > 0) {
    const cs = Math.floor(v.t * 24 + v.seed * 7);
    for (let i = 0; i < 3; i++) {
      const a0 = rnd(cs, i) * TAU;
      const a1 = a0 + 1 + rnd(cs, i + 9);
      drawBolt(g, x + Math.cos(a0) * 15 * k, y - 6 * k + Math.sin(a0) * 17 * k, x + Math.cos(a1) * 15 * k, y - 6 * k + Math.sin(a1) * 17 * k, cs + i, 1.1, v.charged * a, 0.5, 4, col);
    }
  }
  // Health pip under the foot when hurt.
  if (v.hpFrac < 1) {
    const w = 32;
    ground.fillStyle(0x000000, 0.5 * a);
    ground.fillRect(v.x - w / 2, v.y + 14 * k, w, 4);
    ground.fillStyle(v.hpFrac > 0.34 ? 0x8fe3ff : 0xff7a4a, a);
    ground.fillRect(v.x - w / 2, v.y + 14 * k, w * Math.max(0, v.hpFrac), 4);
  }
}

/** What a destroyed pylon leaves: a scorched plate and a fallen cog, fading. */
export function drawPylonWreck(g: Phaser.GameObjects.Graphics, col: CopperColorFn, x: number, y: number, fade: number, seed: number): void {
  const k = PYLON_SCALE;
  g.fillStyle(0x1a1410, 0.45 * fade);
  g.fillEllipse(x, y + 6 * k, 30 * k, 12 * k);
  g.fillStyle(col(CU.iron), 0.8 * fade);
  g.fillEllipse(x, y + 7 * k, 18 * k, 6 * k);
  drawCog(g, col, x + (6 + rnd(seed, 1) * 4) * k, y + 4 * k, 4 * k, 8, seed, CU.brassDark, CU.brass, 0.8 * fade);
  g.fillStyle(col(CU.copperDark), 0.8 * fade);
  g.fillRect(x - 9 * k, y + 2 * k, 9 * k, 3 * k);
}

/** A chain link: a fat, crackling lightning arc between two pylon caps. `heavy`: crossed with another (Cross-chain). */
export function drawChainLink(g: Phaser.GameObjects.Graphics, ax: number, ay: number, bx: number, by: number, t: number, seed: number, fade: number, col: CopperColorFn = (c) => c, heavy = false): void {
  const s = Math.floor(t * 18) + seed * 31;
  if (heavy) {
    drawBolt(g, ax, ay, bx, by, s + 13, 4.4, fade, 0.1, 0, col);
    drawBolt(g, ax, ay, bx, by, s + 19, 1.4, 0.8 * fade, 0.26, 0, col);
  }
  drawBolt(g, ax, ay, bx, by, s, 2.2, fade, 0.12, 0, col);
  drawBolt(g, ax, ay, bx, by, s + 7, 1, 0.55 * fade, 0.2, 0, col);
}

/** The pulse front: an arc of lightning sweeping forward, `half` radians wide. */
export function drawPulse(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, r: number, half: number, t: number, fade: number, col: CopperColorFn = (c) => c): void {
  const s = Math.floor(t * 30);
  const n = 7;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const a = ang - half + (i / n) * half * 2;
    const rr = r + (rnd(s, i) - 0.5) * 10;
    pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
  }
  g.fillStyle(col(CU.spark), 0.12 * fade);
  g.beginPath();
  g.moveTo(x + Math.cos(ang - half) * (r - 22), y + Math.sin(ang - half) * (r - 22));
  for (const p of pts) g.lineTo(p.x, p.y);
  g.lineTo(x + Math.cos(ang + half) * (r - 22), y + Math.sin(ang + half) * (r - 22));
  g.closePath();
  g.fillPath();
  for (let i = 0; i < n; i++) drawBolt(g, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, s + i, 1.6, fade, 0.3, 3, col);
}

/** An electric blast ring: `k` 0→1 over its life. `big` for Overload. */
export function drawShock(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, k: number, seed: number, big: boolean, col: CopperColorFn = (c) => c): void {
  const fade = 1 - k;
  const rr = r * (0.35 + 0.65 * Phaser.Math.Easing.Cubic.Out(Math.min(1, k * 1.4)));
  g.fillStyle(col(CU.sparkDeep), 0.22 * fade);
  g.fillCircle(x, y, rr);
  g.fillStyle(col(CU.spark), 0.35 * fade);
  g.fillCircle(x, y, rr * 0.55);
  g.fillStyle(CU.sparkHot, (big ? 0.85 : 0.6) * Math.max(0, 1 - k * 2.5));
  g.fillCircle(x, y, rr * 0.3);
  g.lineStyle(big ? 3 : 2, col(CU.spark), 0.8 * fade);
  g.strokeCircle(x, y, rr);
  const n = big ? 10 : 6;
  for (let i = 0; i < n; i++) {
    const a = rnd(seed, i) * TAU;
    const len = rr * (0.7 + rnd(seed, i + 20) * 0.5);
    drawBolt(g, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, seed + i + Math.floor(k * 8), big ? 1.4 : 1, fade, 0.35, 4, col);
  }
}

/** Overload: a bolt from the top of the screen down onto (x, y). `warn` is the 0..1 telegraph. */
export function drawSkyBolt(g: Phaser.GameObjects.Graphics, x: number, y: number, top: number, warn: number, strike: number, seed: number, col: CopperColorFn = (c) => c): void {
  if (strike <= 0) {
    // A tightening ring of static on the target.
    g.lineStyle(1.5, col(CU.spark), 0.4 + warn * 0.5);
    g.strokeCircle(x, y, 40 * (1 - warn) + 10);
    return;
  }
  const fade = Math.max(0, 1 - strike);
  drawBolt(g, x + (rnd(seed, 1) - 0.5) * 60, top, x, y - PYLON_CAP, seed + Math.floor(strike * 6), 3, fade, 0.12, 9, col);
  drawBolt(g, x + (rnd(seed, 2) - 0.5) * 80, top, x, y - PYLON_CAP, seed + 3 + Math.floor(strike * 6), 1.4, 0.6 * fade, 0.18, 7, col);
}

/** The arc that jumps from a stunned enemy to the pylon it throws at them. */
export function drawArc(g: Phaser.GameObjects.Graphics, ax: number, ay: number, bx: number, by: number, t: number, fade: number, col: CopperColorFn = (c) => c): void {
  drawBolt(g, ax, ay, bx, by, Math.floor(t * 30), 1.8, fade, 0.22, 0, col);
}

/** Stun marker: a few sparks circling over a head. */
export function drawStunSparks(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, fade: number): void {
  for (let i = 0; i < 3; i++) {
    const a = t * 6 + (i / 3) * TAU;
    const px = x + Math.cos(a) * 12;
    const py = y - 30 + Math.sin(a) * 4;
    g.fillStyle(CU.spark, 0.8 * fade);
    g.fillCircle(px, py, 2.4);
    g.fillStyle(CU.sparkHot, fade);
    g.fillCircle(px, py, 1);
  }
}

/** A placement ghost under the cursor for the player. */
export function drawPlaceGhost(g: Phaser.GameObjects.Graphics, col: CopperColorFn, x: number, y: number, ready: boolean): void {
  g.lineStyle(1, col(ready ? CU.spark : CU.copperDark), ready ? 0.5 : 0.25);
  const k = PYLON_SCALE;
  g.strokeEllipse(x, y + 8 * k, 24 * k, 9 * k);
  g.fillStyle(col(CU.copper), ready ? 0.18 : 0.08);
  g.fillRect(x - 4 * k, y - 14 * k, 8 * k, 22 * k);
}
