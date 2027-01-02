import Phaser from 'phaser';
import {
  AvatarSpec, BaseAvatar, ColorFn, TAU,
} from './ElementVisuals';
import { Tip, drawCrowMask, drawHybridTail, drawTip, drawWings } from './ObsidianUpgradeVisuals';
import type { MasterLook } from './mastery/Brush';
import { obsidianMaster } from './mastery/Looks3';

/**
 * Obsidian — an archer of black volcanic glass with a carved bow and a woven sash, and the eagle of
 * obsidian that circles the arena's edge. Everything the kit draws lives here: the rig (bow, quiver,
 * sash), the eagle (critter body plan: a sleek raptor silhouette of black glass), the
 * thin perch beam, the eye mark, slashes and glass sparks.
 */

export type ObsidianColorFn = ColorFn;

export const OB = {
  glass: 0x2a2236,
  glassMid: 0x3c3150,
  glassLit: 0x5a4a78,
  glassDeep: 0x120e1a,
  sheen: 0xb8a0ff,
  edge: 0xe2d8ff,
  beak: 0xf0b43a,
  beakDark: 0xa8701a,
  talon: 0xe8c060,
  turquoise: 0x3fc1b0,
  turquoiseLit: 0x8ae8da,
  terracotta: 0xc0582e,
  cream: 0xf2e6c8,
  wood: 0x8a5a2e,
  woodLit: 0xb07a44,
  woodDark: 0x553416,
  sinew: 0xe8dcc0,
  light: 0xfff4d0,
  lightCore: 0xffffff,
  mark: 0xffcf4a,
  markDeep: 0xb06a10,
  shadow: 0x000000,
};

const OBSIDIAN_AVATAR: AvatarSpec = {
  hands: [
    { r: 6.2, color: OB.glassDeep, alpha: 1 },
    { r: 5, color: OB.glassMid, alpha: 1, ox: -0.4, oy: -0.4 },
    { r: 1.8, color: OB.sheen, alpha: 0.9, ox: -1.6, oy: -1.8 },
  ],
  eyeWhite: 0xfff8ec,
  eyePupil: 0x1a1024,
  squash: { div: 15, x: 0.3, y: 0.18 },
};

// ── The archer ──────────────────────────────────────────────────────────────

export class ObsidianAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = obsidianMaster;
  protected formPower(): number { return this.mask; }

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    if (layer === 'glow') this.drawFlight(g, x, y, alpha);
    if (layer === 'extras') { this.drawShot(g, x, y, alpha); this.drawRush(g, x, y, alpha); }
  }
  /** 0…1 flare on a cast. Decays on its own. */
  flare = 0;
  /** 0…1: how far the bowstring is pulled back. */
  pull = 0;
  /** 0…1: the speed boost after Become — glass motes stream off. */
  rush = 0;
  /** 0…1: Animorph's wings. */
  wings = 0;
  /** 0…1: the crow mask (Crow's Cry). */
  mask = 0;
  /** The arrowhead on the string. */
  tip: Tip = 'plain';

  constructor(scene: Phaser.Scene, tint: ObsidianColorFn, depth = 6) {
    super(scene, tint, depth, OBSIDIAN_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 300);
    this.eyesHidden = this.mask > 0.5 && !this.mastered; // The mastered face is a mask already.
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(1, (arc) => arc.setFillStyle(this.tint(on ? OB.glassLit : OB.glassMid), 1));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    g.fillStyle(col(OB.shadow), 0.32 * alpha);
    g.fillEllipse(x, y + 21, 42, 9);
    if (this.mastered) {
      // A ruff of crow feathers, mask or no mask.
      for (let i = 0; i < 11; i++) { const a = Math.PI * (0.08 + (0.84 * i) / 10); drawShard(g, col, x + Math.cos(a) * 17, y + 1 + Math.sin(a) * 15, a, 14 - Math.abs(i - 5) * 0.5, alpha); }
    }
    this.drawFlight(g, x, y, alpha);
  }

  private drawFlight(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const col = this.tint;
    drawHybridTail(g, col, x, y, this.wings, alpha);
    drawWings(g, col, x, y, Math.sin(this.t * 7), this.wings, alpha);
    const glow = Math.max(this.flare, this.rush * 0.6);
    if (glow > 0) {
      g.fillStyle(col(OB.sheen), 0.12 * glow * alpha);
      g.fillCircle(x, y, 32 + 2 * Math.sin(this.t * 4));
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // Glassy facets: a few hard sheen lines, the way knapped obsidian catches light.
    g.lineStyle(1.2, col(OB.sheen), 0.55 * alpha);
    g.lineBetween(x - 13, y - 8, x - 6, y - 15);
    g.lineBetween(x + 9, y - 14, x + 14, y - 6);
    g.lineStyle(0.8, col(OB.edge), 0.35 * alpha);
    g.lineBetween(x - 4, y - 17, x + 3, y - 17.5);
    // The woven sash, shoulder to hip, with a stepped pattern.
    const ax = x - 15, ay = y - 6, bx = x + 13, by = y + 14;
    const ang = Math.atan2(by - ay, bx - ax);
    const len = Math.hypot(bx - ax, by - ay);
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const w = 3.6;
    g.fillStyle(col(OB.terracotta), alpha);
    g.fillPoints([
      { x: ax + nx * w, y: ay + ny * w }, { x: bx + nx * w, y: by + ny * w },
      { x: bx - nx * w, y: by - ny * w }, { x: ax - nx * w, y: ay - ny * w },
    ], true);
    g.lineStyle(0.9, col(OB.cream), 0.9 * alpha);
    g.lineBetween(ax + nx * w, ay + ny * w, bx + nx * w, by + ny * w);
    g.lineBetween(ax - nx * w, ay - ny * w, bx - nx * w, by - ny * w);
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const u = (i + 0.5) / steps;
      const cx = ax + (bx - ax) * u;
      const cy = ay + (by - ay) * u;
      const c = Math.cos(ang), s = Math.sin(ang);
      const d = 2.2;
      g.fillStyle(col(i % 2 ? OB.cream : OB.turquoise), alpha);
      g.fillPoints([
        { x: cx + c * d, y: cy + s * d }, { x: cx + nx * d, y: cy + ny * d },
        { x: cx - c * d, y: cy - s * d }, { x: cx - nx * d, y: cy - ny * d },
      ], true);
    }
    void len;
    // A turquoise bead on a cord.
    g.lineStyle(0.8, col(OB.sinew), 0.7 * alpha);
    g.beginPath();
    g.arc(x, y + 1, 9, Math.PI * 0.2, Math.PI * 0.8);
    g.strokePath();
    g.fillStyle(col(OB.turquoise), alpha);
    g.fillCircle(x, y + 10, 2.2);
    g.fillStyle(col(OB.turquoiseLit), 0.9 * alpha);
    g.fillCircle(x - 0.6, y + 9.4, 0.8);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const a = this.facing;
    // The quiver over the far shoulder, fletching peeking out.
    const qx = x + 12, qy = y - 14;
    g.fillStyle(col(OB.woodDark), alpha);
    g.fillRoundedRect(qx - 3, qy - 2, 6, 12, 2);
    g.fillStyle(col(OB.terracotta), alpha);
    g.fillRect(qx - 3, qy + 2, 6, 2);
    for (let i = 0; i < 3; i++) {
      const fx = qx - 2 + i * 2;
      g.fillStyle(col(i === 1 ? OB.cream : OB.glassLit), alpha);
      g.fillTriangle(fx - 1.2, qy - 2, fx + 1.2, qy - 2, fx, qy - 7 - (i === 1 ? 1.5 : 0));
    }
    this.drawShot(g, x, y, alpha);

    drawCrowMask(g, col, x, y, a, this.mask, this.t, alpha);
    this.drawRush(g, x, y, alpha);
  }

  private drawRush(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const col = this.tint, a = this.facing;
    if (this.rush > 0.05) {
      for (let i = 0; i < 4; i++) {
        const k = (this.t * 2.2 + i / 4) % 1;
        const back = a + Math.PI + Math.sin(i * 1.7) * 0.6;
        drawShard(g, col, x + Math.cos(back) * (14 + k * 22), y + Math.sin(back) * (14 + k * 22), back, 6, (1 - k) * this.rush * alpha);
      }
    }
  }

  private drawShot(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const col = this.tint, a = this.facing;
    // The bow, held out along the aim.
    drawBow(g, col, x + Math.cos(a) * 17, y + Math.sin(a) * 17, a, 1, this.pull, alpha);
    if (this.pull > 0.02) { const d = 17 - (4 + 12 * this.pull) + 21; drawTip(g, col, this.tip, x + Math.cos(a) * d, y + Math.sin(a) * d, a, 0.85, this.t, alpha); }
  }
}

// ── Shared drawing ──────────────────────────────────────────────────────────

/** A recurve bow centred at (x, y), facing `ang`; `pull` 0…1 hauls the string back with an arrow nocked. */
export function drawBow(
  g: Phaser.GameObjects.Graphics, col: ObsidianColorFn, x: number, y: number, ang: number, scale: number, pull: number, alpha: number,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const nx = -s, ny = c;
  const half = 15 * scale;
  const bend = (5 + 3 * pull) * scale;
  // Limb points: tips behind the grip, belly bowing forward.
  const tipA = { x: x + nx * half - c * bend * 0.6, y: y + ny * half - s * bend * 0.6 };
  const tipB = { x: x - nx * half - c * bend * 0.6, y: y - ny * half - s * bend * 0.6 };
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12 * 2 - 1;
    const fwd = (1 - u * u) * bend - bend * 0.6;
    // A little recurve flick at the tips.
    const flick = Math.abs(u) > 0.82 ? (Math.abs(u) - 0.82) * 10 * scale : 0;
    pts.push({ x: x + nx * half * u + c * (fwd + flick), y: y + ny * half * u + s * (fwd + flick) });
  }
  g.lineStyle(3.2 * scale, col(OB.woodDark), alpha);
  g.strokePoints(pts, false);
  g.lineStyle(1.8 * scale, col(OB.woodLit), alpha);
  g.strokePoints(pts, false);
  // Wrapped grip.
  g.fillStyle(col(OB.terracotta), alpha);
  g.fillCircle(x + c * bend * 0.4, y + s * bend * 0.4, 2.2 * scale);
  g.fillStyle(col(OB.turquoise), alpha);
  g.fillCircle(x + c * bend * 0.4, y + s * bend * 0.4, 1 * scale);
  // The string, pulled back to the nock.
  const draw = (4 + 12 * pull) * scale;
  const nock = { x: x - c * draw, y: y - s * draw };
  g.lineStyle(0.9 * scale, col(OB.sinew), 0.95 * alpha);
  g.lineBetween(tipA.x, tipA.y, nock.x, nock.y);
  g.lineBetween(nock.x, nock.y, tipB.x, tipB.y);
  if (pull > 0.02) {
    drawArrow(g, col, nock.x + c * 10 * scale, nock.y + s * 10 * scale, ang, scale * 0.9, alpha);
    if (pull > 0.95) {
      g.fillStyle(col(OB.sheen), 0.35 * alpha);
      g.fillCircle(nock.x + c * 22 * scale, nock.y + s * 22 * scale, 5 * scale);
    }
  }
}

/** An arrow centred at (x, y) pointing along `ang`: wood shaft, knapped obsidian head, cream fletching. */
export function drawArrow(g: Phaser.GameObjects.Graphics, col: ObsidianColorFn, x: number, y: number, ang: number, scale: number, alpha: number): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const nx = -s, ny = c;
  const L = 11 * scale;
  g.lineStyle(1.4 * scale, col(OB.wood), alpha);
  g.lineBetween(x - c * L, y - s * L, x + c * L * 0.6, y + s * L * 0.6);
  const hx = x + c * L * 0.6, hy = y + s * L * 0.6;
  g.fillStyle(col(OB.glassDeep), alpha);
  g.fillTriangle(hx + c * 6 * scale, hy + s * 6 * scale, hx + nx * 2.6 * scale, hy + ny * 2.6 * scale, hx - nx * 2.6 * scale, hy - ny * 2.6 * scale);
  g.fillStyle(col(OB.sheen), 0.8 * alpha);
  g.fillTriangle(hx + c * 5 * scale, hy + s * 5 * scale, hx + nx * 1.2 * scale, hy + ny * 1.2 * scale, hx + c * 1 * scale, hy + s * 1 * scale);
  const fx = x - c * L, fy = y - s * L;
  g.fillStyle(col(OB.cream), alpha);
  g.fillTriangle(fx, fy, fx + c * 4 * scale + nx * 2.4 * scale, fy + s * 4 * scale + ny * 2.4 * scale, fx + c * 5 * scale, fy + s * 5 * scale);
  g.fillTriangle(fx, fy, fx + c * 4 * scale - nx * 2.4 * scale, fy + s * 4 * scale - ny * 2.4 * scale, fx + c * 5 * scale, fy + s * 5 * scale);
}

/** A knapped glass shard pointing along `ang`, length `len`. */
export function drawShard(g: Phaser.GameObjects.Graphics, col: ObsidianColorFn, x: number, y: number, ang: number, len: number, alpha: number): void {
  if (alpha <= 0.01) return;
  const c = Math.cos(ang), s = Math.sin(ang);
  const nx = -s, ny = c;
  const w = len * 0.42;
  g.fillStyle(col(OB.glassDeep), alpha);
  g.fillTriangle(x + c * len, y + s * len, x + nx * w - c * len * 0.4, y + ny * w - s * len * 0.4, x - nx * w - c * len * 0.6, y - ny * w - s * len * 0.6);
  g.fillStyle(col(OB.sheen), 0.75 * alpha);
  g.fillTriangle(x + c * len * 0.85, y + s * len * 0.85, x + nx * w * 0.5, y + ny * w * 0.5, x, y);
}

/**
 * The eagle, seen from above in flight: a sleek raptor of black glass — swept wings tipped with long
 * shard primaries, a fanned tail of shards, a narrow body, a gold hooked beak and gold eyes, and hard
 * sheen facets along every leading edge. Everything is laid out along `dir`. `flap` 0…1 beats the
 * wings; `dive` sweeps them back; `perched` folds them; `shards` (0…3) are held crosswise in the beak.
 */
export function drawEagle(
  g: Phaser.GameObjects.Graphics, col: ObsidianColorFn, x: number, y: number, dir: number, flap: number,
  scale: number, shards: number, dive: number, perched: boolean, alpha: number,
): void {
  const sc = scale * 1.15;
  const c = Math.cos(dir), s = Math.sin(dir);
  // Local frame: u forward along the heading, v out to the bird's right.
  const P = (u: number, v: number): { x: number; y: number } => ({ x: x + (c * u - s * v) * sc, y: y + (s * u + c * v) * sc });
  const poly = (color: number, a: number, pts: Array<[number, number]>): void => {
    g.fillStyle(color, a);
    g.fillPoints(pts.map(([u, v]) => P(u, v)), true);
  };
  const beat = Math.sin(flap * TAU);
  const span = perched ? 0.32 : Math.max(0.35, (0.82 + 0.18 * beat) * (1 - dive * 0.55));
  const sweep = perched ? 10 : dive * 12 + (1 - span) * 6;

  // Shadow far below, offset so the bird reads as airborne.
  g.fillStyle(col(OB.shadow), 0.2 * alpha);
  g.fillEllipse(x + 6, y + 30 * scale, 46 * scale * span + 14 * scale, 10 * scale);

  // Wings.
  for (const side of [-1, 1]) {
    const v = (n: number): number => side * n * span;
    const shoulder: [number, number] = [5, side * 4];
    const wrist: [number, number] = [4 - sweep * 0.4, v(20)];
    const tip: [number, number] = [-8 - sweep, v(36)];
    const trail: [number, number] = [-9 - sweep * 0.3, v(12)];
    const hip: [number, number] = [-5, side * 4];
    poly(col(OB.glassDeep), alpha, [shoulder, wrist, tip, trail, hip]);
    // Inner glass layer, lighter toward the leading edge.
    poly(col(OB.glassMid), alpha, [[4, side * 4.5], [3 - sweep * 0.4, v(18)], [-5 - sweep * 0.8, v(30)], [-2, v(11)]]);
    poly(col(OB.glassLit), 0.9 * alpha, [[4.5, side * 4.5], [3.6 - sweep * 0.4, v(19)], [0, v(17)], [1, side * 5]]);
    // Long shard primaries fanning off the trailing edge.
    for (let i = 0; i < 5; i++) {
      const k = i / 4;
      const bu = Phaser.Math.Linear(-7 - sweep, -6 - sweep * 0.3, k);
      const bv = Phaser.Math.Linear(34, 14, k);
      const len = 11 - k * 4;
      const fan = -0.55 - k * 0.5 - sweep * 0.02;
      const tu = bu + Math.cos(fan) * len;
      const tv = bv + Math.sin(-fan) * len * 0.6;
      poly(col(OB.glassDeep), alpha, [[bu + 2.4, v(bv - 1.2)], [tu, v(tv)], [bu - 1.5, v(bv + 1.6)]]);
      poly(col(OB.sheen), 0.55 * alpha, [[bu + 1.2, v(bv)], [tu + 1.2, v(tv - 0.3)], [bu, v(bv + 0.6)]]);
    }
    // Sheen along the leading edge — the knapped glass catching light.
    g.lineStyle(1.4 * sc, col(OB.edge), 0.8 * alpha);
    const l0 = P(5, side * 4.5), l1 = P(wrist[0], wrist[1]), l2 = P(tip[0] + 1, tip[1]);
    g.lineBetween(l0.x, l0.y, l1.x, l1.y);
    g.lineStyle(0.9 * sc, col(OB.sheen), 0.7 * alpha);
    g.lineBetween(l1.x, l1.y, l2.x, l2.y);
  }

  // Tail: a fan of shard feathers.
  for (let i = -2; i <= 2; i++) {
    const a = Math.PI + i * 0.2;
    const len = 15 - Math.abs(i) * 1.5;
    const bu = -10, bv = i * 1.4;
    const tu = bu + Math.cos(a) * len, tv = bv + Math.sin(a) * len + i * 2.2;
    poly(col(OB.glassDeep), alpha, [[bu, bv - 2.6], [tu, tv], [bu, bv + 2.6]]);
    poly(col(OB.sheen), 0.45 * alpha, [[bu, bv - 0.6], [tu + 1.5, tv], [bu, bv + 1]]);
  }

  // Body: a narrow teardrop of glass.
  poly(col(OB.glassDeep), alpha, [[16, 0], [11, 5.5], [0, 6.5], [-10, 4.5], [-14, 0], [-10, -4.5], [0, -6.5], [11, -5.5]]);
  poly(col(OB.glassMid), alpha, [[14, 0], [9, 4], [-1, 4.6], [-9, 2.8], [-11, 0], [-9, -2.8], [-1, -4.6], [9, -4]]);
  // Spine facet and a breast highlight.
  g.lineStyle(1.1 * sc, col(OB.sheen), 0.75 * alpha);
  const sp0 = P(13, -1), sp1 = P(-10, -1);
  g.lineBetween(sp0.x, sp0.y, sp1.x, sp1.y);
  poly(col(OB.edge), 0.5 * alpha, [[10, -3], [2, -4], [4, -1.5]]);

  // Head.
  const hp = P(18, 0);
  g.fillStyle(col(OB.glassDeep), alpha);
  g.fillCircle(hp.x, hp.y, 6 * sc);
  g.fillStyle(col(OB.glassMid), alpha);
  g.fillCircle(hp.x, hp.y, 4.8 * sc);
  // Fierce brow ridges and gold eyes.
  for (const side of [-1, 1]) {
    poly(col(OB.glassLit), alpha, [[21, side * 1.5], [17, side * 5.6], [15.5, side * 4]]);
    const e = P(19, side * 3.6);
    g.fillStyle(col(OB.beak), alpha);
    g.fillCircle(e.x, e.y, 1.6 * sc);
    g.fillStyle(col(OB.glassDeep), alpha);
    g.fillCircle(e.x, e.y, 0.7 * sc);
  }
  const glint = P(17, -2);
  g.fillStyle(0xffffff, 0.75 * alpha);
  g.fillCircle(glint.x, glint.y, 1.1 * sc);
  // The hooked gold beak.
  poly(col(OB.beakDark), alpha, [[22, -2.4], [29, 0], [26, 1.4], [22, 2.4]]);
  poly(col(OB.beak), alpha, [[22.4, -2], [28.4, -0.2], [23, 0.6]]);

  // Talons, tucked under when perched or diving.
  if (perched || dive > 0.3) {
    for (const side of [-1, 1]) {
      const t = P(-3, side * 3.2);
      g.fillStyle(col(OB.talon), alpha);
      g.fillCircle(t.x, t.y, 2 * sc);
    }
  }

  // Stored shards, held crosswise in the beak — big, so a stocked eagle is unmistakable.
  for (let i = 0; i < shards; i++) {
    const m = P(25 - i * 1.5, 0);
    const ang = dir + Math.PI / 2 + (i - 1) * 0.35;
    drawShard(g, col, m.x - Math.cos(ang) * 6 * sc, m.y - Math.sin(ang) * 6 * sc, ang, 13 * sc, alpha);
  }
  if (shards > 0) {
    const gp = P(25, 0);
    g.fillStyle(col(OB.sheen), 0.2 * alpha * (0.8 + 0.2 * beat));
    g.fillCircle(gp.x, gp.y, (8 + shards * 3) * sc);
  }
}

/** The perch beam: a very thin cone of light from (x, y) along `ang`. `k` 0…1 through the perch. */
export function drawPerchBeam(
  g: Phaser.GameObjects.Graphics, col: ObsidianColorFn, x: number, y: number, ang: number, len: number, halfAng: number,
  k: number, t: number,
): void {
  const fadeIn = Math.min(1, k * 6);
  const fadeOut = Math.min(1, (1 - k) * 6);
  const a = Math.min(fadeIn, fadeOut);
  const c = Math.cos(ang), s = Math.sin(ang);
  const w = Math.tan(halfAng) * len;
  const ex = x + c * len, ey = y + s * len;
  const nx = -s, ny = c;
  // Soft halo so a half-degree line still reads on screen.
  g.fillStyle(col(OB.light), 0.1 * a);
  g.fillTriangle(x, y, ex + nx * (w + 9), ey + ny * (w + 9), ex - nx * (w + 9), ey - ny * (w + 9));
  g.fillStyle(col(OB.light), 0.55 * a);
  g.fillTriangle(x, y, ex + nx * (w + 1), ey + ny * (w + 1), ex - nx * (w + 1), ey - ny * (w + 1));
  g.lineStyle(1, col(OB.lightCore), 0.9 * a);
  g.lineBetween(x, y, ex, ey);
  // Motes running down the beam.
  for (let i = 0; i < 6; i++) {
    const u = (t * 0.6 + i / 6) % 1;
    g.fillStyle(col(OB.lightCore), (1 - u) * 0.8 * a);
    g.fillCircle(x + c * len * u, y + s * len * u, 1.4);
  }
  // A lit eye at the source.
  g.fillStyle(col(OB.mark), 0.5 * a);
  g.fillCircle(x, y, 5);
}

/** The eye mark over a spotted foe. `k` 0…1 is how much of the mark is left. */
export function drawEyeMark(g: Phaser.GameObjects.Graphics, col: ObsidianColorFn, x: number, y: number, k: number, t: number): void {
  const a = Math.min(1, k * 4);
  const pulse = 1 + 0.08 * Math.sin(t * 7);
  const w = 10 * pulse, h = 5.5 * pulse;
  g.fillStyle(col(OB.mark), 0.18 * a);
  g.fillEllipse(x, y, w * 3, h * 3.2);
  // Almond outline.
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16 * TAU;
    pts.push({ x: x + Math.cos(u) * w, y: y + Math.sin(u) * h * Math.abs(Math.sin(u)) ** 0.6 * Math.sign(Math.sin(u)) });
  }
  g.fillStyle(col(OB.cream), 0.95 * a);
  g.fillPoints(pts, true);
  g.lineStyle(1.5, col(OB.markDeep), a);
  g.strokePoints(pts, true);
  g.fillStyle(col(OB.mark), a);
  g.fillCircle(x, y, h * 0.85);
  g.fillStyle(col(OB.glassDeep), a);
  g.fillCircle(x, y, h * 0.45);
  g.fillStyle(0xffffff, 0.9 * a);
  g.fillCircle(x - 1.2, y - 1.2, 1);
  // Ring showing what is left.
  g.lineStyle(1.2, col(OB.mark), 0.7 * a);
  g.beginPath();
  g.arc(x, y, w + 4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, Math.min(1, k)));
  g.strokePath();
}

/** A ring of glass slashes round (x, y). `k` 0…1 through the slash; `power` scales the cuts. */
export function drawSlash(g: Phaser.GameObjects.Graphics, col: ObsidianColorFn, x: number, y: number, r: number, k: number, power: number, seed: number): void {
  if (k < 0 || k > 1) return;
  const a = 1 - k;
  const n = 3 + Math.round(power * 2);
  for (let i = 0; i < n; i++) {
    const base = seed + i * (TAU / n) + k * 2.4;
    const rr = r * (0.55 + 0.45 * k);
    g.lineStyle(3 + power, col(OB.sheen), 0.75 * a);
    g.beginPath();
    g.arc(x, y, rr, base, base + 0.9);
    g.strokePath();
    g.lineStyle(1.2, col(OB.lightCore), 0.9 * a);
    g.beginPath();
    g.arc(x, y, rr, base + 0.1, base + 0.75);
    g.strokePath();
  }
  g.fillStyle(col(OB.sheen), 0.12 * a);
  g.fillCircle(x, y, r * (0.6 + 0.4 * k));
}

/** Glass sparks bursting out from (x, y). */
export function drawSpark(g: Phaser.GameObjects.Graphics, col: ObsidianColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  if (k < 0 || k > 1) return;
  const a = 1 - k;
  for (let i = 0; i < 6; i++) {
    const ang = seed + i * (TAU / 6);
    const d = r * (0.3 + 0.9 * k);
    drawShard(g, col, x + Math.cos(ang) * d, y + Math.sin(ang) * d, ang, 9, a);
  }
  g.fillStyle(col(OB.lightCore), 0.5 * a);
  g.fillCircle(x, y, r * 0.35 * (1 - k));
}
