import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Slime (id `goo` — `slime` is Venom) — a blobby caretaker of other slimes. A wobbling lime blob
 * in a straw keeper's hat with a sprig in the band, a treat pouch on a strap, and drips that
 * gather under it. Puddles and trails, treats, slams, the slime shield, the slide and the rain are
 * drawn here; the slimes and their mutations in `GooSlimeArt.ts`, the wooden shelf under the top
 * health bar in `GooShelf.ts`, the upgrades in `GooUpgradeVisuals.ts`.
 */

export type GooColorFn = ColorFn;

export type SlimeKind = 'slammy' | 'sticky' | 'stocky' | 'sparky' | 'shreddy';
export type SlimeMut = 'frosty' | 'fiery' | 'friendly' | 'furious';

export const GOO = {
  lime: 0x5fd35a,
  limeLit: 0xa8f59a,
  limeDark: 0x2f8f3a,
  limeDeep: 0x17532a,
  straw: 0xe2c06a,
  strawDark: 0xa8843a,
  band: 0x2f8f3a,
  pouch: 0x8a5a2e,
  pouchDark: 0x5a3818,
  treat: 0xff8fb8,
  treatLit: 0xffd1e2,
  slammy: 0xa86cff,
  slammyLit: 0xd8b8ff,
  slammyDark: 0x5c2fa8,
  hammer: 0x7a7f8c,
  hammerLit: 0xc4c9d4,
  handle: 0x8a5a2e,
  sticky: 0xf2c93a,
  stickyLit: 0xfff0a0,
  stickyDark: 0xb08414,
  stocky: 0x4aa8ff,
  stockyLit: 0xb8e0ff,
  stockyDark: 0x1f5fa8,
  sparky: 0x25d8c4,
  sparkyLit: 0xb0fff2,
  sparkyDark: 0x0c6b66,
  bolt: 0xf6ff5a,
  shreddy: 0x98a2b0,
  shreddyLit: 0xe2e8f0,
  shreddyDark: 0x454d5a,
  saw: 0xd8382c,
  frosty: 0xbfe9ff,
  frostyDeep: 0x5fb4e6,
  fiery: 0xff6a1a,
  fieryLit: 0xffd25a,
  friendly: 0xff8fc8,
  friendlyLit: 0xffd6ea,
  furious: 0xe0242a,
  furiousDark: 0x7a0c10,
  eye: 0x10240f,
  white: 0xffffff,
};

export const KIND_COLORS: Record<SlimeKind, { body: number; lit: number; dark: number }> = {
  slammy: { body: GOO.slammy, lit: GOO.slammyLit, dark: GOO.slammyDark },
  sticky: { body: GOO.sticky, lit: GOO.stickyLit, dark: GOO.stickyDark },
  stocky: { body: GOO.stocky, lit: GOO.stockyLit, dark: GOO.stockyDark },
  sparky: { body: GOO.sparky, lit: GOO.sparkyLit, dark: GOO.sparkyDark },
  shreddy: { body: GOO.shreddy, lit: GOO.shreddyLit, dark: GOO.shreddyDark },
};

export const MUT_COLOR: Record<SlimeMut, number> = {
  frosty: GOO.frosty, fiery: GOO.fiery, friendly: GOO.friendly, furious: GOO.furious,
};

const GOO_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.2, color: GOO.limeDeep, alpha: 0.9 },
    { r: 6.2, color: GOO.limeDark, alpha: 0.95 },
    { r: 4.6, color: GOO.lime, alpha: 0.95, ox: -0.5, oy: -0.5 },
    { r: 1.6, color: GOO.limeLit, alpha: 0.95, ox: -1.6, oy: -1.6 },
  ],
  eyeWhite: 0xf4fff0,
  eyePupil: GOO.eye,
  squash: { div: 14, x: 0.34, y: 0.22 },
};

// ── The caretaker ───────────────────────────────────────────────────────────

export class GooAvatar extends BaseAvatar {
  /** 0…1: a happy jiggle (feeding, launching). Decays on its own. */
  wobble = 0;
  /** Riding a slime (Slippery Slide): the body leans low. */
  riding = false;

  constructor(scene: Phaser.Scene, tint: GooColorFn, depth = 6) {
    super(scene, tint, depth, GOO_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.wobble = Math.max(0, this.wobble - delta / 500);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(_on: boolean): void {
    this.forEachHandLayer(3, (arc) => arc.setFillStyle(this.tint(GOO.limeLit), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    const t = this.t;
    // The puddle it always stands in: a glossy spread with drips gathering at the edge.
    const spread = 1 + 0.05 * Math.sin(t * 3) + 0.1 * this.wobble;
    g.fillStyle(col(GOO.limeDeep), 0.35 * a);
    g.fillEllipse(x, y + 19, 46 * spread, 13 * spread);
    g.fillStyle(col(GOO.limeDark), 0.45 * a);
    g.fillEllipse(x, y + 18, 38 * spread, 9 * spread);
    g.fillStyle(col(GOO.limeLit), 0.35 * a);
    g.fillEllipse(x - 7, y + 16.5, 10, 2.4);
    for (let i = 0; i < 4; i++) {
      const ang = i * 1.7 + 0.4;
      const px = x + Math.cos(ang) * 22 * spread;
      const py = y + 19 + Math.sin(ang) * 6;
      g.fillStyle(col(GOO.lime), 0.5 * a);
      g.fillCircle(px, py, 2.2 + Math.sin(t * 2 + i) * 0.6);
    }
    // A soft lime under-glow.
    g.fillStyle(col(GOO.lime), 0.12 * a);
    g.fillCircle(x, y, 30 + 4 * this.wobble);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    const jig = Math.sin(t * 9) * 2 * this.wobble;
    const lean = this.riding ? 4 : 0;

    // ── Translucent goo over the orb: a jelly shell, a shine, and drips running off the chin. ──
    g.fillStyle(col(GOO.lime), 0.22 * alpha);
    g.fillEllipse(x + jig * 0.3, y + 2 + lean * 0.3, 52 + jig, 46 - jig * 0.5);
    g.fillStyle(col(GOO.white), 0.45 * alpha);
    g.fillEllipse(x - 10, y - 10, 9, 5);
    g.fillStyle(col(GOO.white), 0.7 * alpha);
    g.fillCircle(x - 13, y - 12, 1.8);
    for (let i = 0; i < 3; i++) {
      const dx = -11 + i * 11;
      const len = 4 + ((t * 0.9 + i * 0.37) % 1) * 7;
      g.fillStyle(col(GOO.limeDark), 0.85 * alpha);
      g.fillRoundedRect(x + dx - 1.6, y + 17, 3.2, len, 1.6);
      g.fillCircle(x + dx, y + 17 + len, 2.2);
    }
    // Bubbles drifting up inside.
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.35 + i * 0.25) % 1;
      g.lineStyle(0.8, col(GOO.limeLit), 0.6 * alpha * (1 - k));
      g.strokeCircle(x - 8 + i * 6 + Math.sin(t * 2 + i) * 2, y + 12 - k * 22, 1.2 + i * 0.3);
    }

    // ── The treat pouch on its strap, slung at the hip. ──
    g.lineStyle(1.6, col(GOO.pouchDark), alpha);
    g.lineBetween(x - 15, y - 12, x + 14, y + 10);
    g.fillStyle(col(GOO.pouchDark), alpha);
    g.fillRoundedRect(x + 9, y + 7, 12, 10, 3);
    g.fillStyle(col(GOO.pouch), alpha);
    g.fillRoundedRect(x + 10, y + 8, 10, 7, 2.5);
    // A treat poking out of the flap.
    g.fillStyle(col(GOO.treat), alpha);
    g.fillCircle(x + 15, y + 7, 2.6);
    g.fillStyle(col(GOO.treatLit), alpha);
    g.fillCircle(x + 14.3, y + 6.3, 0.9);

    // ── The straw keeper's hat: a wide brim, a woven crown, a green band and a sprig. ──
    const hy = y - 19 + jig * 0.4 + lean;
    g.fillStyle(col(GOO.strawDark), alpha);
    g.fillEllipse(x, hy + 2, 50, 11);
    g.fillStyle(col(GOO.straw), alpha);
    g.fillEllipse(x, hy + 0.5, 47, 9);
    // Crown.
    g.fillStyle(col(GOO.strawDark), alpha);
    g.fillRoundedRect(x - 12, hy - 12, 24, 13, 5);
    g.fillStyle(col(GOO.straw), alpha);
    g.fillRoundedRect(x - 11, hy - 11.5, 22, 11.5, 4.5);
    // Weave.
    g.lineStyle(0.7, col(GOO.strawDark), 0.65 * alpha);
    for (let i = -3; i <= 3; i++) g.lineBetween(x + i * 3.2, hy - 11, x + i * 3.2 + 1.2, hy - 1);
    for (const r of [14, 19]) {
      g.beginPath();
      g.arc(x, hy + 0.5, r, 0.15, Math.PI - 0.15);
      g.strokePath();
    }
    // Band.
    g.fillStyle(col(GOO.band), alpha);
    g.fillRect(x - 11.5, hy - 4, 23, 3.2);
    // Sprig: two leaves and a slime-drop berry.
    g.lineStyle(1, col(GOO.limeDeep), alpha);
    g.lineBetween(x + 7, hy - 3, x + 12, hy - 11);
    g.fillStyle(col(GOO.limeDark), alpha);
    g.fillEllipse(x + 13, hy - 12, 6, 3);
    g.fillEllipse(x + 10, hy - 9, 5, 2.6);
    g.fillStyle(col(GOO.lime), alpha);
    g.fillCircle(x + 9, hy - 5, 2);

    // Happy blush.
    g.fillStyle(col(GOO.friendly), 0.35 * alpha);
    g.fillEllipse(x - 12, y + 6, 6, 3);
    g.fillEllipse(x + 12, y + 6, 6, 3);
  }
}

export function drawHeart(g: Phaser.GameObjects.Graphics, color: number, x: number, y: number, r: number, a: number): void {
  g.fillStyle(color, a);
  g.fillCircle(x - r * 0.5, y - r * 0.2, r * 0.6);
  g.fillCircle(x + r * 0.5, y - r * 0.2, r * 0.6);
  g.fillTriangle(x - r * 1.05, y, x + r * 1.05, y, x, y + r * 1.1);
}

// ── Puddles, trails, treats ─────────────────────────────────────────────────

/** A slowing slime puddle (or trail blob). `burn` lights it orange; `frost` rimes it. */
export function drawPuddle(
  g: Phaser.GameObjects.Graphics, col: GooColorFn, x: number, y: number, r: number, life: number, t: number,
  seed: number, burn: boolean, frost: boolean, base: number = GOO.lime,
): void {
  const a = Math.min(1, life * 3) * 0.85;
  if (a <= 0.01) return;
  const c = burn ? GOO.fiery : frost ? GOO.frostyDeep : base;
  g.fillStyle(col(c), 0.28 * a);
  g.beginPath();
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const ang = (i / n) * TAU;
    const rr = r * (0.86 + 0.14 * Math.sin(ang * 3 + seed) + 0.03 * Math.sin(t * 2 + i));
    const px = x + Math.cos(ang) * rr;
    const py = y + Math.sin(ang) * rr * 0.62;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fillPath();
  g.fillStyle(col(c), 0.35 * a);
  g.fillEllipse(x, y, r * 1.2, r * 0.7);
  g.fillStyle(col(burn ? GOO.fieryLit : frost ? GOO.white : GOO.limeLit), 0.4 * a);
  g.fillEllipse(x - r * 0.3, y - r * 0.18, r * 0.4, r * 0.14);
  if (burn) {
    for (let i = 0; i < 2; i++) {
      const k = (t * 1.2 + i * 0.5 + seed) % 1;
      g.fillStyle(col(GOO.fieryLit), 0.7 * a * (1 - k));
      g.fillTriangle(x + (i ? r * 0.3 : -r * 0.25) - 2, y, x + (i ? r * 0.3 : -r * 0.25) + 2, y, x + (i ? r * 0.3 : -r * 0.25), y - 5 - k * 8);
    }
  } else if (frost) {
    g.lineStyle(1, col(GOO.white), 0.6 * a);
    g.strokeEllipse(x, y, r * 1.6, r);
  } else {
    // A popping bubble now and then.
    const k = (t * 0.7 + seed) % 1;
    g.lineStyle(0.8, col(GOO.limeLit), 0.6 * a * (1 - k));
    g.strokeCircle(x + Math.cos(seed) * r * 0.4, y + Math.sin(seed) * r * 0.2, 1.5 + k * 2.5);
  }
}

/** A slime treat in flight: a pink gummy with a sugar glint. */
export function drawTreat(g: Phaser.GameObjects.Graphics, col: GooColorFn, x: number, y: number, t: number): void {
  const spin = t * 10;
  g.fillStyle(col(GOO.treat), 0.25);
  g.fillCircle(x, y, 11);
  g.fillStyle(col(GOO.pouchDark), 1);
  g.fillCircle(x, y, 6.6);
  g.fillStyle(col(GOO.treat), 1);
  g.fillCircle(x, y, 5.6);
  g.fillStyle(col(GOO.treatLit), 1);
  g.fillCircle(x + Math.cos(spin) * 2, y + Math.sin(spin) * 2, 1.6);
  for (let i = 0; i < 3; i++) {
    const ang = spin * 0.5 + (i * TAU) / 3;
    g.fillStyle(col(GOO.white), 0.85);
    g.fillRect(x + Math.cos(ang) * 3.2 - 0.6, y + Math.sin(ang) * 3.2 - 0.6, 1.2, 1.2);
  }
}

/** The mark: a treat-pink target ring with tiny hearts circling. */
export function drawMark(g: Phaser.GameObjects.Graphics, col: GooColorFn, x: number, y: number, r: number, t: number, a: number): void {
  g.lineStyle(2, col(GOO.treat), 0.8 * a);
  g.strokeCircle(x, y, r + 8 + Math.sin(t * 5) * 2);
  g.lineStyle(1, col(GOO.treatLit), 0.6 * a);
  g.strokeCircle(x, y, r + 13);
  for (let i = 0; i < 3; i++) {
    const ang = t * 2 + (i * TAU) / 3;
    drawHeart(g, col(GOO.treat), x + Math.cos(ang) * (r + 13), y + Math.sin(ang) * (r + 13), 3, a);
  }
  // A little arrow over the head.
  const by = y - r - 26 + Math.sin(t * 6) * 3;
  g.fillStyle(col(GOO.treat), a);
  g.fillTriangle(x - 6, by, x + 6, by, x, by + 8);
}

// ── Impacts ─────────────────────────────────────────────────────────────────

export function drawSlam(g: Phaser.GameObjects.Graphics, col: GooColorFn, x: number, y: number, r: number, k: number, seed: number, frost: boolean, fire: boolean): void {
  const a = 1 - k;
  if (a <= 0) return;
  const c = fire ? GOO.fiery : frost ? GOO.frosty : GOO.slammy;
  g.lineStyle(4 * a, col(c), 0.8 * a);
  g.strokeEllipse(x, y, r * 2 * (0.4 + 0.6 * k), r * 1.25 * (0.4 + 0.6 * k));
  g.fillStyle(col(c), 0.18 * a);
  g.fillEllipse(x, y, r * 2 * (0.3 + 0.7 * k), r * 1.25 * (0.3 + 0.7 * k));
  // Goo splats flung out.
  for (let i = 0; i < 9; i++) {
    const ang = seed + (i * TAU) / 9;
    const d = r * (0.3 + 0.8 * k);
    g.fillStyle(col(i % 2 ? GOO.lime : c), 0.85 * a);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.62 - Math.sin(k * Math.PI) * 10, 3 * a + 1);
  }
  // Cracks.
  g.lineStyle(1.5, col(GOO.slammyDark), 0.7 * a);
  for (let i = 0; i < 5; i++) {
    const ang = seed * 2 + (i * TAU) / 5;
    g.lineBetween(x, y, x + Math.cos(ang) * r * 0.55, y + Math.sin(ang) * r * 0.35);
  }
  if (frost) {
    // Frost detonation: shards up.
    g.fillStyle(col(GOO.white), 0.8 * a);
    for (let i = 0; i < 6; i++) {
      const ang = seed + (i * TAU) / 6;
      const px = x + Math.cos(ang) * r * 0.5 * k;
      const py = y + Math.sin(ang) * r * 0.3 * k;
      g.fillTriangle(px - 3, py, px + 3, py, px, py - 12 * a);
    }
  }
}

export function drawSplat(g: Phaser.GameObjects.Graphics, col: GooColorFn, x: number, y: number, k: number, seed: number, color: number): void {
  const a = 1 - k;
  if (a <= 0) return;
  for (let i = 0; i < 6; i++) {
    const ang = seed + (i * TAU) / 6;
    const d = 6 + 16 * k;
    g.fillStyle(col(color), 0.85 * a);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 2.6 * a + 0.8);
  }
  g.lineStyle(2 * a, col(color), 0.7 * a);
  g.strokeCircle(x, y, 4 + 12 * k);
}

/** A caught projectile held in Stocky's jelly: a dark speck with a ring. */
export function drawCaught(g: Phaser.GameObjects.Graphics, col: GooColorFn, x: number, y: number, t: number, i: number): void {
  const ang = t * 2 + i * 1.3;
  const px = x + Math.cos(ang) * 7;
  const py = y + Math.sin(ang) * 5;
  g.fillStyle(col(GOO.stockyDark), 0.9);
  g.fillCircle(px, py, 2.8);
  g.lineStyle(0.8, col(GOO.white), 0.6);
  g.strokeCircle(px, py, 3.8);
}

/** A caught shot spat back out: a blue gob of jelly with a hard core. */
export function drawSpit(g: Phaser.GameObjects.Graphics, col: GooColorFn, x: number, y: number, ang: number): void {
  g.fillStyle(col(GOO.stocky), 0.35);
  g.fillEllipse(x - Math.cos(ang) * 6, y - Math.sin(ang) * 6, 14, 9);
  g.fillStyle(col(GOO.stockyDark), 1);
  g.fillCircle(x, y, 5.2);
  g.fillStyle(col(GOO.stocky), 1);
  g.fillCircle(x, y, 4.2);
  g.fillStyle(col(GOO.stockyLit), 1);
  g.fillCircle(x - 1.2, y - 1.2, 1.4);
}

// ── Shield ──────────────────────────────────────────────────────────────────

/** The slime shield: a jelly dome over the caretaker in the shield slime's colour. */
export function drawShieldDome(
  g: Phaser.GameObjects.Graphics, col: GooColorFn, x: number, y: number, k: { body: number; lit: number; dark: number }, frac: number, t: number, hurt: number,
): void {
  const r = 30 + Math.sin(t * 4) * 1.2 + hurt * 3;
  g.fillStyle(col(k.body), 0.16 + 0.1 * hurt);
  g.fillCircle(x, y, r);
  g.lineStyle(2.4, col(k.body), 0.55 + 0.3 * frac);
  g.beginPath();
  const n = 20;
  for (let i = 0; i <= n; i++) {
    const ang = (i / n) * TAU;
    const rr = r + Math.sin(ang * 4 + t * 5) * 1.4;
    const px = x + Math.cos(ang) * rr;
    const py = y + Math.sin(ang) * rr;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.strokePath();
  g.fillStyle(col(GOO.white), 0.35);
  g.fillEllipse(x - r * 0.4, y - r * 0.5, r * 0.5, r * 0.22);
  // Health arc.
  g.lineStyle(2, col(k.lit), 0.9);
  g.beginPath();
  g.arc(x, y, r + 4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, frac));
  g.strokePath();
}

// ── Rain ────────────────────────────────────────────────────────────────────

/** Where a falling slime will land: a shadow that firms up as it drops. */
export function drawRainShadow(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number): void {
  g.fillStyle(0x000000, 0.12 + 0.25 * k);
  g.fillEllipse(x, y + 8, 10 + 20 * k, 4 + 7 * k);
}

/** The sky darkening green over the arena while the rain is up. */
export function drawRainSky(g: Phaser.GameObjects.Graphics, col: GooColorFn, w: number, h: number, a: number, t: number): void {
  if (a <= 0) return;
  g.fillStyle(col(GOO.limeDeep), 0.14 * a);
  g.fillRect(0, 0, w, h);
  g.fillStyle(col(GOO.lime), 0.08 * a);
  for (let i = 0; i < 8; i++) {
    const cx = ((i * 137 + t * 30) % (w + 200)) - 100;
    g.fillEllipse(cx, 18 + (i % 3) * 12, 160, 40);
  }
}
