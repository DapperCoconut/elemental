import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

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
  /** 1 on a cast, decays: the eyes and gauge flare, the stack puffs. */
  flare = 0;
  /** 1 while Chain runs: arcs crawl over the body. */
  charging = 0;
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
}

// ── Pylons ───────────────────────────────────────────────────────────────────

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
}

/**
 * A pylon, seen from above-front: an iron foot plate, a riveted copper post, a brass cog collar
 * and a glass insulator cap that glows with whatever charge is in it.
 */
export function drawPylon(g: Phaser.GameObjects.Graphics, ground: Phaser.GameObjects.Graphics, col: CopperColorFn, v: PylonView): void {
  const drop = (1 - v.born) * 26;
  const x = v.x;
  const y = v.y - drop;
  const a = Math.min(1, 0.4 + v.born);
  // Shadow + foot plate.
  ground.fillStyle(0x000000, 0.28 * a);
  ground.fillEllipse(v.x, v.y + 9, 26, 9);
  g.fillStyle(col(CU.iron), a);
  g.fillEllipse(x, y + 8, 22, 8);
  g.fillStyle(col(CU.ironLit), a);
  g.fillEllipse(x, y + 7, 18, 5);
  // The post.
  const hurt = v.hit > 0 ? v.hit : 0;
  g.fillStyle(col(CU.copperDark), a);
  g.fillRect(x - 5, y - 14, 10, 22);
  g.fillStyle(col(hurt > 0.5 ? 0xffffff : CU.copper), a);
  g.fillRect(x - 4, y - 14, 7, 22);
  g.fillStyle(col(CU.copperLit), 0.7 * a);
  g.fillRect(x - 3, y - 14, 1.8, 22);
  g.fillStyle(col(CU.copperDark), a);
  for (const ry of [-8, 0, 6]) { g.fillCircle(x - 2.6, y + ry, 0.7); g.fillCircle(x + 2.6, y + ry, 0.7); }
  // Damage: verdigris and cracks creep up as health goes.
  if (v.hpFrac < 0.67) {
    g.fillStyle(col(CU.verdigris), 0.6 * a);
    g.fillEllipse(x + 1, y + 4, 6, 4);
  }
  if (v.hpFrac < 0.34) {
    g.lineStyle(1, col(CU.iron), a);
    g.lineBetween(x - 3, y - 10, x + 1, y - 4);
    g.lineBetween(x + 1, y - 4, x - 1, y + 2);
  }
  // Brass cog collar.
  drawCog(g, col, x, y - 14, 6, 9, v.t * (v.live || v.charged > 0 ? 4 : 0.6) + v.seed, CU.brassDark, CU.brass, a);
  // Glass insulator cap.
  const glow = Math.max(v.charged, v.live ? 0.8 : 0, v.doomed);
  g.fillStyle(col(CU.glass), (0.75 + glow * 0.25) * a);
  g.fillCircle(x, y - 21, 4.6);
  g.fillStyle(CU.sparkHot, (0.4 + glow * 0.6) * a);
  g.fillCircle(x - 1.2, y - 22.2, 1.6);
  if (glow > 0) {
    g.fillStyle(col(CU.spark), 0.25 * glow * a);
    g.fillCircle(x, y - 21, 10 + Math.sin(v.t * 20 + v.seed) * 2);
  }
  // Idle: a small spark now and then off the cap.
  const s = Math.floor(v.t * 6 + v.seed * 10);
  if (rnd(s, 3) > 0.82 || glow > 0) {
    const ang = rnd(s, 4) * TAU;
    drawBolt(g, x, y - 21, x + Math.cos(ang) * (7 + glow * 8), y - 21 + Math.sin(ang) * (7 + glow * 8), s, 0.6, 0.7 * a, 0.5, 3, col);
  }
  // Charged: a crackling shell round the whole pylon.
  if (v.charged > 0) {
    const cs = Math.floor(v.t * 24 + v.seed * 7);
    for (let i = 0; i < 3; i++) {
      const a0 = rnd(cs, i) * TAU;
      const a1 = a0 + 1 + rnd(cs, i + 9);
      drawBolt(g, x + Math.cos(a0) * 15, y - 6 + Math.sin(a0) * 17, x + Math.cos(a1) * 15, y - 6 + Math.sin(a1) * 17, cs + i, 0.9, v.charged * a, 0.5, 4, col);
    }
  }
  // Health pip under the foot when hurt.
  if (v.hpFrac < 1) {
    ground.fillStyle(0x000000, 0.5 * a);
    ground.fillRect(v.x - 11, v.y + 14, 22, 3);
    ground.fillStyle(v.hpFrac > 0.34 ? 0x8fe3ff : 0xff7a4a, a);
    ground.fillRect(v.x - 11, v.y + 14, 22 * Math.max(0, v.hpFrac), 3);
  }
}

/** What a destroyed pylon leaves: a scorched plate and a fallen cog, fading. */
export function drawPylonWreck(g: Phaser.GameObjects.Graphics, col: CopperColorFn, x: number, y: number, fade: number, seed: number): void {
  g.fillStyle(0x1a1410, 0.45 * fade);
  g.fillEllipse(x, y + 6, 30, 12);
  g.fillStyle(col(CU.iron), 0.8 * fade);
  g.fillEllipse(x, y + 7, 18, 6);
  drawCog(g, col, x + 6 + rnd(seed, 1) * 4, y + 4, 4, 8, seed, CU.brassDark, CU.brass, 0.8 * fade);
  g.fillStyle(col(CU.copperDark), 0.8 * fade);
  g.fillRect(x - 9, y + 2, 9, 3);
}

/** A chain link: a fat, crackling lightning arc between two pylon caps. */
export function drawChainLink(g: Phaser.GameObjects.Graphics, ax: number, ay: number, bx: number, by: number, t: number, seed: number, fade: number, col: CopperColorFn = (c) => c): void {
  const s = Math.floor(t * 18) + seed * 31;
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
  drawBolt(g, x + (rnd(seed, 1) - 0.5) * 60, top, x, y - 20, seed + Math.floor(strike * 6), 3, fade, 0.12, 9, col);
  drawBolt(g, x + (rnd(seed, 2) - 0.5) * 80, top, x, y - 20, seed + 3 + Math.floor(strike * 6), 1.4, 0.6 * fade, 0.18, 7, col);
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
  g.strokeEllipse(x, y + 8, 24, 9);
  g.fillStyle(col(CU.copper), ready ? 0.18 : 0.08);
  g.fillRect(x - 4, y - 14, 8, 22);
}
