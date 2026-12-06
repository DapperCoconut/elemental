import Phaser from 'phaser';
import {
  AvatarSpec, BaseAvatar, ColorFn, TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb,
  shadeDark, shadeLight,
} from './ElementVisuals';

/** Void's palette. Every draw takes a `ColorFn` so a skin can recolour it. */
export const VD = {
  black: 0x07030e,
  deep: 0x140a24,
  body: 0x22123a,
  mid: 0x341c56,
  violet: 0x6a3ab0,
  glow: 0x9b5cff,
  lit: 0xc9a8ff,
  pale: 0xe8e0ff,
  ember: 0xff8a3a,
  emberLit: 0xffc27a,
  ink: 0x0c0818,
  soul: 0xf4f6ff,
  soulEdge: 0xaab4d8,
  gold: 0xd8b0ff,
};

export type VoidColorFn = ColorFn;

const VOID_AVATAR: AvatarSpec = {
  hands: [
    { r: 6.2, color: VD.deep, alpha: 1 },
    { r: 5, color: VD.mid, alpha: 1, ox: -0.4, oy: -0.4 },
    { r: 1.8, color: VD.lit, alpha: 0.9, ox: -1.6, oy: -1.8 },
  ],
  eyeWhite: 0xe8dcff,
  eyePupil: 0x9b5cff,
  squash: { div: 14, x: 0.4, y: 0.24 },
};

/**
 * A being of dark energy: a near-black orb with a violet core and two swept-back horns of void.
 * Motes of darkness drift up off it. Mastered: the horns are rimmed in pale violet light and a
 * thin dark halo turns over the crown.
 */
export class VoidAvatar extends BaseAvatar {
  /** 0…1 flare on a cast. Decays on its own. */
  flare = 0;

  constructor(scene: Phaser.Scene, tint: VoidColorFn, depth = 6) {
    super(scene, tint, depth, VOID_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 320);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setRadius(on ? 7.4 : 6.2));
    this.forEachHandLayer(2, (arc) => arc.setFillStyle(this.tint(on ? VD.pale : VD.lit), 0.9));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    g.fillStyle(col(VD.black), 0.35 * alpha);
    g.fillEllipse(x, y + 21, 46, 11);
    g.fillStyle(col(VD.glow), (0.08 + 0.14 * this.flare) * alpha);
    g.fillCircle(x, y, 30 + 2 * Math.sin(this.t * 3));
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // A slow violet swirl in the core.
    g.lineStyle(1, col(VD.glow), 0.35 * alpha);
    for (let i = 0; i < 2; i++) {
      const a0 = this.t * 1.4 + i * Math.PI;
      g.beginPath();
      g.arc(x, y + 2, 7 + i * 3, a0, a0 + 2.2);
      g.strokePath();
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const m = this.mastered;
    const lean = Math.cos(this.facing) * 1.4;
    // Two swept-back horns.
    for (const side of [-1, 1]) {
      const bx = x + side * 11 + lean, by = y - 15;
      const sway = Math.sin(this.t * 1.6 + side) * 0.8;
      g.fillStyle(col(VD.black), alpha);
      g.beginPath();
      g.moveTo(bx - side * 5, by + 3);
      g.lineTo(bx + side * 9 + sway, by - 12);
      g.lineTo(bx + side * 14 + sway, by - 22);
      g.lineTo(bx + side * 6, by - 9);
      g.lineTo(bx + side * 3, by + 2);
      g.closePath();
      g.fillPath();
      g.lineStyle(m ? 1.6 : 1, col(m ? VD.pale : VD.violet), (m ? 0.95 : 0.7) * alpha);
      g.beginPath();
      g.moveTo(bx - side * 5, by + 3);
      g.lineTo(bx + side * 9 + sway, by - 12);
      g.lineTo(bx + side * 14 + sway, by - 22);
      g.strokePath();
      if (m) {
        g.fillStyle(col(VD.pale), 0.85 * alpha);
        g.fillCircle(bx + side * 14 + sway, by - 22, 1.8);
      }
    }
    // Motes of darkness drifting up.
    for (let i = 0; i < 4; i++) {
      const k = (this.t * 0.45 + i / 4) % 1;
      const mx = x + Math.sin(i * 2.3 + this.t) * 14;
      const my = y - 8 - k * 30;
      g.fillStyle(col(i % 2 ? VD.violet : VD.black), (1 - k) * 0.8 * alpha);
      g.fillCircle(mx, my, 2.4 * (1 - k * 0.5));
    }
    if (m) {
      // A dark halo turning over the crown.
      const hy = y - 31;
      g.lineStyle(2, col(VD.black), 0.9 * alpha);
      g.strokeEllipse(x + lean, hy, 26, 7);
      g.lineStyle(1, col(VD.lit), 0.8 * alpha);
      const a0 = this.t * 2;
      g.beginPath();
      g.arc(x + lean, hy, 13, a0, a0 + 1.4);
      g.strokePath();
    }
  }
}

// ── The crystal and its shadow ──────────────────────────────────────────────

/** The Dark Domain: a pool of shadow on the ground around the crystal, wisps curling at its edge. */
export function drawDomain(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, r: number, t: number, pulse = 0): void {
  for (let i = 5; i >= 1; i--) {
    g.fillStyle(col(VD.black), 0.07 + 0.02 * i);
    g.fillCircle(x, y, r * (i / 5));
  }
  g.lineStyle(1.5 + pulse * 3, col(VD.violet), 0.35 + 0.4 * pulse);
  g.strokeCircle(x, y, r);
  // Wisps reaching in from the rim.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + t * 0.15;
    const w = Math.sin(t * 1.7 + i * 1.3);
    const r0 = r - 2;
    const r1 = r - 18 - 10 * (0.5 + 0.5 * w);
    g.lineStyle(2, col(VD.deep), 0.55);
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    g.lineTo(x + Math.cos(a + 0.12 * w) * (r0 + r1) / 2, y + Math.sin(a + 0.12 * w) * (r0 + r1) / 2);
    g.lineTo(x + Math.cos(a + 0.2 * w) * r1, y + Math.sin(a + 0.2 * w) * r1);
    g.strokePath();
  }
}

/**
 * The shadow crystal: a tall faceted shard hovering over its own shadow. `hp` 0…1 cracks it,
 * `ward` 0…1 is Voided Kin's invincibility (a bright violet shell), `portal` 0…1 opens it into a
 * swirling rift, `flash` is a hit.
 */
export function drawCrystal(
  g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, t: number,
  hp: number, ward: number, portal: number, flash: number,
): void {
  const bob = Math.sin(t * 1.8) * 3;
  const cy = y + bob - 6;
  g.fillStyle(col(VD.black), 0.45);
  g.fillEllipse(x, y + 22, 34 - bob, 9);
  if (portal > 0.01) {
    for (let i = 0; i < 3; i++) {
      g.lineStyle(3 - i, col(i ? VD.glow : VD.lit), 0.5 * portal);
      const a0 = t * (2 + i) + i * 2;
      g.beginPath();
      g.arc(x, cy, (26 + i * 9) * portal, a0, a0 + 4.2);
      g.strokePath();
    }
    g.fillStyle(col(VD.black), 0.85 * portal);
    g.fillCircle(x, cy, 18 * portal);
  }
  // The shard: a long diamond, two facets.
  const h = 26, w = 13;
  g.fillStyle(col(VD.deep), 1);
  g.beginPath();
  g.moveTo(x, cy - h); g.lineTo(x + w, cy - 3); g.lineTo(x, cy + h * 0.7); g.lineTo(x - w, cy - 3);
  g.closePath(); g.fillPath();
  g.fillStyle(col(VD.mid), 1);
  g.beginPath();
  g.moveTo(x, cy - h); g.lineTo(x + w, cy - 3); g.lineTo(x, cy + h * 0.7);
  g.closePath(); g.fillPath();
  g.fillStyle(col(VD.glow), 0.55 + 0.25 * Math.sin(t * 3));
  g.beginPath();
  g.moveTo(x, cy - h * 0.55); g.lineTo(x + w * 0.45, cy - 3); g.lineTo(x, cy + h * 0.3); g.lineTo(x - w * 0.45, cy - 3);
  g.closePath(); g.fillPath();
  g.lineStyle(1.2, col(VD.lit), 0.8);
  g.beginPath();
  g.moveTo(x, cy - h); g.lineTo(x + w, cy - 3); g.lineTo(x, cy + h * 0.7); g.lineTo(x - w, cy - 3);
  g.closePath(); g.strokePath();
  // Cracks as it is worn down.
  const cracks = hp < 0.75 ? (hp < 0.5 ? (hp < 0.25 ? 3 : 2) : 1) : 0;
  g.lineStyle(1, col(VD.pale), 0.8);
  const crackPaths: Array<Array<[number, number]>> = [
    [[-2, -14], [3, -6], [-1, 2]],
    [[5, -4], [9, -1], [6, 6]],
    [[-6, -2], [-3, 6], [-7, 10]],
  ];
  for (let i = 0; i < cracks; i++) {
    const p = crackPaths[i];
    g.beginPath();
    g.moveTo(x + p[0][0], cy + p[0][1]);
    for (let j = 1; j < p.length; j++) g.lineTo(x + p[j][0], cy + p[j][1]);
    g.strokePath();
  }
  // Two little shards orbiting it.
  for (let i = 0; i < 2; i++) {
    const a = t * 1.3 + i * Math.PI;
    const ox = Math.cos(a) * 22, oy = Math.sin(a) * 7;
    g.fillStyle(col(i ? VD.violet : VD.mid), Math.sin(a) > 0 ? 1 : 0.6);
    g.fillTriangle(x + ox, cy + oy - 5, x + ox + 3, cy + oy, x + ox - 3, cy + oy);
    g.fillTriangle(x + ox, cy + oy + 4, x + ox + 3, cy + oy, x + ox - 3, cy + oy);
  }
  if (ward > 0.01) {
    g.lineStyle(2.5, col(VD.lit), 0.8 * ward);
    g.strokeCircle(x, cy, 34 + Math.sin(t * 6) * 2);
    g.fillStyle(col(VD.glow), 0.12 * ward);
    g.fillCircle(x, cy, 34);
  }
  if (flash > 0) {
    g.fillStyle(0xffffff, 0.55 * flash);
    g.beginPath();
    g.moveTo(x, cy - h); g.lineTo(x + w, cy - 3); g.lineTo(x, cy + h * 0.7); g.lineTo(x - w, cy - 3);
    g.closePath(); g.fillPath();
  }
}

/** A thin bar under the crystal — its HP is the Void user's. */
export function drawCrystalBar(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, frac: number): void {
  const w = 44, h = 4;
  g.fillStyle(0x000000, 0.7);
  g.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  g.fillStyle(col(VD.glow), 1);
  g.fillRect(x - w / 2, y, w * Phaser.Math.Clamp(frac, 0, 1), h);
}

/** The knocked-out soul: a white crystal at the bottom of the arena. `k` 0…1 is its arrival. */
export function drawSoul(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, k: number, hurt: number): void {
  if (k <= 0.01) return;
  const bob = Math.sin(t * 2.4) * 2.5;
  const cy = y + bob;
  g.fillStyle(0x000000, 0.3 * k);
  g.fillEllipse(x, y + 18, 26, 7);
  g.fillStyle(VD.soul, 0.15 * k);
  g.fillCircle(x, cy, 26 + 2 * Math.sin(t * 4));
  const h = 18 * k, w = 10 * k;
  g.fillStyle(VD.soulEdge, k);
  g.beginPath();
  g.moveTo(x, cy - h); g.lineTo(x + w, cy); g.lineTo(x, cy + h * 0.8); g.lineTo(x - w, cy);
  g.closePath(); g.fillPath();
  g.fillStyle(VD.soul, k);
  g.beginPath();
  g.moveTo(x, cy - h); g.lineTo(x + w, cy); g.lineTo(x, cy + h * 0.8);
  g.closePath(); g.fillPath();
  // A little face: it is somebody's soul.
  g.fillStyle(0x2a2e44, k);
  g.fillCircle(x - 3, cy - 2, 1.4);
  g.fillCircle(x + 3, cy - 2, 1.4);
  if (hurt > 0) {
    g.fillStyle(0xff6a7a, 0.5 * hurt);
    g.fillCircle(x, cy, 16);
  }
}

/** A faint thread from a soulless fighter to their soul. */
export function drawSoulThread(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, t: number): void {
  g.lineStyle(1, VD.soul, 0.25);
  const n = 10;
  g.beginPath();
  g.moveTo(x0, y0);
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    const w = Math.sin(k * Math.PI) * Math.sin(t * 3 + k * 6) * 8;
    g.lineTo(x0 + (x1 - x0) * k + w, y0 + (y1 - y0) * k);
  }
  g.strokePath();
}

// ── Hollow ──────────────────────────────────────────────────────────────────

/**
 * The purple hollowed slice of a health bar from `x0` to `x1` (already in screen/world px), with
 * hatching that drifts; `crack` draws a jagged split through the whole bar (the execute tell).
 */
export function drawHollowSlice(
  g: Phaser.GameObjects.Graphics, x0: number, x1: number, y: number, h: number, t: number, crack: boolean, barX0: number, barX1: number,
): void {
  if (x1 - x0 < 0.5) return;
  g.fillStyle(VD.violet, 0.95);
  g.fillRect(x0, y - h / 2, x1 - x0, h);
  g.fillStyle(VD.glow, 0.45 + 0.2 * Math.sin(t * 6));
  g.fillRect(x0, y - h / 2, x1 - x0, Math.max(1, h * 0.35));
  g.lineStyle(1, VD.deep, 0.8);
  const step = Math.max(3, h * 0.7);
  const off = (t * 10) % step;
  for (let sx = x0 - h + off; sx < x1; sx += step) {
    const a = Math.max(x0, sx), b = Math.min(x1, sx + h);
    if (b <= a) continue;
    g.lineBetween(a, y + h / 2 - (a - sx), b, y + h / 2 - (b - sx));
  }
  if (crack) {
    g.lineStyle(Math.max(1, h * 0.14), VD.pale, 0.95);
    const cx = (barX0 + barX1) / 2;
    g.beginPath();
    g.moveTo(cx - h * 0.3, y - h / 2 - 2);
    g.lineTo(cx + h * 0.25, y - h * 0.1);
    g.lineTo(cx - h * 0.2, y + h * 0.15);
    g.lineTo(cx + h * 0.3, y + h / 2 + 2);
    g.strokePath();
    g.lineStyle(1, VD.glow, 0.8);
    g.strokeRect(barX0 - 1, y - h / 2 - 1, barX1 - barX0 + 2, h + 2);
  }
}

/** A voided projectile's purple health bar. */
export function drawProjBar(g: Phaser.GameObjects.Graphics, x: number, y: number, frac: number): void {
  const w = 18, h = 3;
  g.fillStyle(0x000000, 0.7);
  g.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  g.fillStyle(VD.glow, 1);
  g.fillRect(x - w / 2, y, w * Phaser.Math.Clamp(frac, 0, 1), h);
}

// ── Shadow Saw ──────────────────────────────────────────────────────────────

export function drawSaw(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, spin: number, alpha: number, r = 13): void {
  g.fillStyle(col(VD.glow), 0.18 * alpha);
  g.fillCircle(x, y, r + 7);
  g.fillStyle(col(VD.black), alpha);
  g.beginPath();
  const teeth = 10;
  for (let i = 0; i < teeth * 2; i++) {
    const a = spin + (i / (teeth * 2)) * TAU;
    const rr = i % 2 ? r * 0.72 : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fillPath();
  g.lineStyle(1, col(VD.violet), 0.8 * alpha);
  g.strokeCircle(x, y, r * 0.55);
  g.fillStyle(col(VD.mid), alpha);
  g.fillCircle(x, y, r * 0.3);
  g.fillStyle(col(VD.lit), alpha);
  g.fillCircle(x, y, r * 0.12);
  // Motion streaks.
  g.lineStyle(1.2, col(VD.lit), 0.5 * alpha);
  for (let i = 0; i < 3; i++) {
    const a = spin * 1.3 + (i / 3) * TAU;
    g.beginPath();
    g.arc(x, y, r + 3, a, a + 0.8);
    g.strokePath();
  }
}

// ── Void Horn summons (projectile hunters) ──────────────────────────────────

export type HornKind = 'squid' | 'cluster' | 'wanderer' | 'legion';
export const HORN_KINDS: HornKind[] = ['squid', 'cluster', 'wanderer', 'legion'];
export const HORN_NAMES: Record<HornKind, string> = {
  squid: 'Void Squid', cluster: 'Void Cluster', wanderer: 'Void Wanderer', legion: 'Void Legion',
};

/**
 * A Void Horn creature, critter style. `aim` is where it is pointing, `charge` 0…1 (Wanderer's
 * build-up, Legion's spin-up), `fire` 0…1 a muzzle flash, `life` 0…1 how much of its time is left.
 */
export function drawHornSummon(
  g: Phaser.GameObjects.Graphics, col: VoidColorFn, kind: HornKind, x: number, y: number, aim: number,
  t: number, charge: number, fire: number, life: number, spawn: number,
): void {
  const a = Math.min(1, spawn) * (life < 0.12 ? life / 0.12 : 1);
  if (a <= 0.01) return;
  const ca = Math.cos(aim), sa = Math.sin(aim);
  g.fillStyle(0x000000, 0.3 * a);
  g.fillEllipse(x, y + 15, 26, 7);
  switch (kind) {
    case 'squid': {
      const bob = Math.sin(t * 2.5) * 3;
      const cy = y + bob - 4;
      // Tentacles: rows of little balls swaying under the mantle.
      for (let i = -2; i <= 2; i++) {
        for (let j = 1; j <= 3; j++) {
          const sw = Math.sin(t * 4 + i + j * 0.8) * 2 * j;
          drawCritterBall(g, x + i * 4 + sw, cy + 6 + j * 4, 2.6 - j * 0.4, col(VD.mid), a);
        }
      }
      drawCritterOrb(g, x, cy, 11, col(VD.body), a);
      // Mantle fin.
      g.fillStyle(col(VD.deep), a);
      g.fillTriangle(x - 8, cy - 7, x + 8, cy - 7, x, cy - 19);
      g.lineStyle(1, col(VD.glow), 0.7 * a);
      g.strokeTriangle(x - 8, cy - 7, x + 8, cy - 7, x, cy - 19);
      drawCritterEyes(g, x, cy, 11, aim, a, { glow: col(VD.glow) });
      drawCritterGlint(g, x, cy, 11, a);
      if (fire > 0) {
        g.fillStyle(col(VD.ink), 0.8 * fire);
        g.fillCircle(x + ca * 12, cy + sa * 8 + 4, 4 + 3 * fire);
      }
      break;
    }
    case 'cluster': {
      const bob = Math.sin(t * 1.8) * 4;
      const cy = y + bob - 10;
      // Trailing frilly tendrils.
      for (let i = -3; i <= 3; i++) {
        g.lineStyle(1.5, col(i % 2 ? VD.ember : VD.violet), 0.7 * a);
        g.beginPath();
        g.moveTo(x + i * 3, cy + 6);
        for (let k = 1; k <= 4; k++) g.lineTo(x + i * 3 + Math.sin(t * 3 + i + k) * 3, cy + 6 + k * 5);
        g.strokePath();
      }
      // Bell: a dome over the orb.
      drawCritterOrb(g, x, cy, 10, col(VD.mid), a);
      g.fillStyle(col(VD.violet), 0.5 * a);
      g.slice(x, cy - 1, 13, Math.PI, TAU, false);
      g.fillPath();
      g.lineStyle(1.2, col(VD.ember), 0.8 * a);
      g.beginPath();
      g.arc(x, cy - 1, 13, Math.PI, TAU);
      g.strokePath();
      // Glowing orange spots, brighter as it gets ready to fire.
      for (let i = 0; i < 4; i++) {
        g.fillStyle(col(VD.ember), (0.4 + 0.6 * charge) * a);
        g.fillCircle(x - 7 + i * 4.6, cy - 6 - Math.abs(i - 1.5) * 1.6, 1.6);
      }
      drawCritterEyes(g, x, cy + 1, 10, aim, a);
      drawCritterGlint(g, x, cy, 10, a);
      if (fire > 0) {
        g.fillStyle(col(VD.emberLit), 0.5 * fire);
        g.fillCircle(x + ca * 14, cy + sa * 14, 6 * fire + 3);
      }
      break;
    }
    case 'wanderer': {
      // Burrowed: a mound of dark earth, the hooded figure rising out of it.
      g.fillStyle(col(VD.deep), a);
      g.fillEllipse(x, y + 10, 34, 12);
      g.fillStyle(col(VD.body), a);
      g.fillEllipse(x, y + 8, 26, 8);
      const rise = 0.6 + 0.4 * charge;
      const cy = y - 4 - 6 * rise;
      // The cloak: a hood over the orb.
      drawCritterOrb(g, x, cy, 10, col(VD.mid), a);
      g.fillStyle(col(VD.black), a);
      g.beginPath();
      g.moveTo(x - 12, cy + 10); g.lineTo(x - 11, cy - 4); g.lineTo(x, cy - 16); g.lineTo(x + 11, cy - 4); g.lineTo(x + 12, cy + 10);
      g.lineTo(x + 7, cy + 2); g.lineTo(x - 7, cy + 2);
      g.closePath(); g.fillPath();
      drawCritterEyes(g, x, cy + 1, 9, aim, a, { glow: col(charge > 0.05 ? VD.pale : VD.glow), squint: 0.4 });
      drawCritterBall(g, x + ca * 12, cy + 6 + sa * 4, 3.4, col(VD.mid), a);
      if (charge > 0.02) {
        g.fillStyle(col(VD.glow), 0.25 * charge * a);
        g.fillCircle(x + ca * 14, cy + 6 + sa * 6, 4 + 8 * charge);
        g.fillStyle(col(VD.pale), charge * a);
        g.fillCircle(x + ca * 14, cy + 6 + sa * 6, 1.5 + 3 * charge);
      }
      break;
    }
    case 'legion': {
      const cy = y - 6;
      drawCritterBall(g, x - 8, y + 10, 5, col(VD.deep), a);
      drawCritterBall(g, x + 8, y + 10, 5, col(VD.deep), a);
      drawCritterOrb(g, x, cy, 13, col(VD.body), a);
      // Armour plate: a visor band and a crest.
      g.fillStyle(col(VD.mid), a);
      g.fillRect(x - 11, cy - 6, 22, 7);
      g.lineStyle(1, col(VD.glow), 0.8 * a);
      g.strokeRect(x - 11, cy - 6, 22, 7);
      g.fillStyle(col(VD.glow), a);
      g.fillRect(x - 7 + Math.cos(aim) * 2, cy - 4, 14, 2.5);
      g.fillStyle(col(VD.deep), a);
      g.fillTriangle(x - 4, cy - 12, x + 4, cy - 12, x, cy - 19);
      drawCritterGlint(g, x, cy, 13, a);
      // The minigun: a barrel cluster with spinning bands.
      const gx = x + ca * 10, gy = cy + 6 + sa * 6;
      const ex = gx + ca * 18, ey = gy + sa * 18;
      g.lineStyle(7, col(VD.deep), a);
      g.lineBetween(gx, gy, ex, ey);
      g.lineStyle(1.2, col(VD.lit), 0.8 * a);
      const spin = t * (4 + 30 * charge);
      for (let i = 0; i < 3; i++) {
        const o = Math.sin(spin + (i * TAU) / 3) * 2.5;
        g.lineBetween(gx - sa * o, gy + ca * o, ex - sa * o, ey + ca * o);
      }
      drawCritterBall(g, gx, gy, 4, col(VD.mid), a);
      if (fire > 0) {
        g.fillStyle(col(VD.pale), 0.8 * fire);
        g.fillCircle(ex + ca * 3, ey + sa * 3, 3 + 2 * Math.random());
      }
      break;
    }
  }
  // A thin life ring under it.
  g.lineStyle(1.5, col(VD.glow), 0.5 * a);
  g.beginPath();
  g.arc(x, y + 15, 12, -Math.PI / 2, -Math.PI / 2 + TAU * life);
  g.strokePath();
}

/** Void Horn's circle menu: four creature slots around the player. */
export function drawHornRadial(
  g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, k: number, hover: number, t: number,
): void {
  const R = 70 * k;
  g.fillStyle(col(VD.black), 0.55 * k);
  g.fillCircle(x, y, R + 22);
  g.lineStyle(2, col(VD.violet), 0.8 * k);
  g.strokeCircle(x, y, R + 22);
  for (let i = 0; i < 4; i++) {
    const a = hornSliceAngle(i);
    const sx = x + Math.cos(a) * R, sy = y + Math.sin(a) * R;
    const on = i === hover;
    g.fillStyle(col(on ? VD.mid : VD.deep), 0.95 * k);
    g.fillCircle(sx, sy, on ? 26 : 22);
    g.lineStyle(on ? 2.5 : 1.2, col(on ? VD.lit : VD.violet), k);
    g.strokeCircle(sx, sy, on ? 26 : 22);
    drawHornSummon(g, col, HORN_KINDS[i], sx, sy + 2, a + Math.PI, t, 0.4, 0, 1, k);
  }
  g.fillStyle(col(VD.glow), 0.6 * k);
  g.fillCircle(x, y, 4);
}

/** Slice centres: up, right, down, left. */
export function hornSliceAngle(i: number): number { return -Math.PI / 2 + i * (Math.PI / 2); }

// ── Voided Kin creatures ────────────────────────────────────────────────────

export type KinKind = 'walker' | 'flyer' | 'titan';

/** A creature of the void, critter style. `haste` 0…1 is the Shadow Saw's speed-up (a violet trail). */
export function drawKin(
  g: Phaser.GameObjects.Graphics, col: VoidColorFn, kind: KinKind, x: number, y: number, ang: number, walk: number,
  t: number, hp: number, flash: number, haste: number, spawn: number,
): void {
  const a = Math.min(1, spawn);
  if (a <= 0.01) return;
  const step = Math.sin(walk * TAU);
  if (haste > 0.02) {
    g.fillStyle(col(VD.glow), 0.18 * haste * a);
    g.fillEllipse(x - Math.cos(ang) * 10, y - Math.sin(ang) * 6, 30, 16);
  }
  switch (kind) {
    case 'walker': {
      g.fillStyle(0x000000, 0.3 * a);
      g.fillEllipse(x, y + 13, 22, 6);
      drawCritterBall(g, x - 5, y + 10 + step * 1.5, 3.6, col(VD.deep), a);
      drawCritterBall(g, x + 5, y + 10 - step * 1.5, 3.6, col(VD.deep), a);
      drawCritterOrb(g, x, y, 10, col(VD.mid), a);
      // A cloak over the orb, its hem fluttering.
      g.fillStyle(col(VD.black), 0.95 * a);
      g.beginPath();
      g.moveTo(x - 11, y + 8 + step); g.lineTo(x - 10, y - 4); g.lineTo(x, y - 15); g.lineTo(x + 10, y - 4); g.lineTo(x + 11, y + 8 - step);
      g.lineTo(x + 6, y + 1); g.lineTo(x - 6, y + 1);
      g.closePath(); g.fillPath();
      drawCritterEyes(g, x, y + 1, 9, ang, a, { glow: col(VD.glow), squint: 0.3 });
      break;
    }
    case 'flyer': {
      const bob = Math.sin(t * 8 + walk * 6) * 3;
      const cy = y - 14 + bob;
      g.fillStyle(0x000000, 0.22 * a);
      g.fillEllipse(x, y + 10, 16, 5);
      const flap = Math.sin(t * 18 + walk * 6);
      for (const side of [-1, 1]) {
        g.fillStyle(col(VD.deep), a);
        g.beginPath();
        g.moveTo(x + side * 4, cy);
        g.lineTo(x + side * 18, cy - 6 - flap * 6);
        g.lineTo(x + side * 14, cy + 2 - flap * 2);
        g.lineTo(x + side * 20, cy + 4 - flap * 3);
        g.lineTo(x + side * 6, cy + 5);
        g.closePath(); g.fillPath();
        g.lineStyle(1, col(VD.glow), 0.7 * a);
        g.lineBetween(x + side * 4, cy, x + side * 18, cy - 6 - flap * 6);
      }
      drawCritterOrb(g, x, cy, 7, col(VD.violet), a);
      drawCritterEyes(g, x, cy, 7, ang, a);
      drawCritterGlint(g, x, cy, 7, a);
      break;
    }
    case 'titan': {
      g.fillStyle(0x000000, 0.35 * a);
      g.fillEllipse(x, y + 22, 40, 10);
      drawCritterBall(g, x - 11, y + 18 + step * 2, 7, col(VD.deep), a);
      drawCritterBall(g, x + 11, y + 18 - step * 2, 7, col(VD.deep), a);
      drawCritterOrb(g, x, y, 20, col(VD.body), a);
      // Great curled horns and two heavy fists.
      for (const side of [-1, 1]) {
        g.fillStyle(col(VD.black), a);
        g.beginPath();
        g.moveTo(x + side * 10, y - 14);
        g.lineTo(x + side * 24, y - 22);
        g.lineTo(x + side * 28, y - 10);
        g.lineTo(x + side * 22, y - 15);
        g.lineTo(x + side * 14, y - 9);
        g.closePath(); g.fillPath();
        drawCritterBall(g, x + side * 22, y + 4 + (side > 0 ? step : -step) * 2, 6.5, col(VD.mid), a);
      }
      // A violet crack of power down its front.
      g.lineStyle(2, col(VD.glow), (0.6 + 0.3 * Math.sin(t * 4)) * a);
      g.beginPath();
      g.moveTo(x, y - 4); g.lineTo(x + 3, y + 3); g.lineTo(x - 2, y + 9); g.lineTo(x + 1, y + 15);
      g.strokePath();
      drawCritterEyes(g, x, y - 2, 18, ang, a, { glow: col(VD.lit), brow: 1, browColor: col(VD.black) });
      drawCritterGlint(g, x, y, 20, a);
      break;
    }
  }
  if (flash > 0) {
    g.fillStyle(0xffffff, 0.5 * flash * a);
    g.fillCircle(x, kind === 'flyer' ? y - 14 : y, kind === 'titan' ? 20 : kind === 'flyer' ? 8 : 11);
  }
  // HP pip bar.
  const w = kind === 'titan' ? 36 : 20;
  const by = y + (kind === 'titan' ? -32 : kind === 'flyer' ? -30 : -21);
  g.fillStyle(0x000000, 0.7 * a);
  g.fillRect(x - w / 2 - 1, by - 1, w + 2, 5);
  g.fillStyle(col(VD.glow), a);
  g.fillRect(x - w / 2, by, w * Phaser.Math.Clamp(hp, 0, 1), 3);
}

// ── Effects ─────────────────────────────────────────────────────────────────

/** An expanding ring of dark energy (Repulse, Voided Kin's blast). `k` 0…1. */
export function drawVoidRing(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, r: number, k: number, big: boolean): void {
  const a = 1 - k;
  g.lineStyle(big ? 14 * a + 2 : 9 * a + 2, col(VD.black), 0.7 * a);
  g.strokeCircle(x, y, r);
  g.lineStyle(big ? 4 : 2.5, col(big ? VD.pale : VD.glow), 0.9 * a);
  g.strokeCircle(x, y, r);
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * TAU + k * 2;
    g.lineStyle(2, col(VD.violet), 0.6 * a);
    g.lineBetween(x + Math.cos(ang) * r, y + Math.sin(ang) * r, x + Math.cos(ang) * (r + 12 * a), y + Math.sin(ang) * (r + 12 * a));
  }
}

/** Collapse: the body caves inward and pops. `k` 0…1. */
export function drawCollapse(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, k: number, execute: boolean): void {
  if (k < 0.55) {
    const kk = k / 0.55;
    const r = 34 * (1 - kk) + 4;
    g.fillStyle(col(VD.black), 0.4 + 0.4 * kk);
    g.fillCircle(x, y, r);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + kk * 3;
      const r0 = 46 * (1 - kk) + 6;
      g.lineStyle(2, col(VD.glow), 0.8);
      g.lineBetween(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * (r0 + 10), y + Math.sin(a) * (r0 + 10));
    }
  } else {
    const kk = (k - 0.55) / 0.45;
    const r = 6 + (execute ? 60 : 40) * kk;
    g.lineStyle(4 * (1 - kk) + 1, col(execute ? VD.pale : VD.glow), 1 - kk);
    g.strokeCircle(x, y, r);
    g.fillStyle(col(VD.lit), 0.5 * (1 - kk));
    g.fillCircle(x, y, r * 0.4);
  }
}

/** Squid's ink bullet. */
export function drawInkBullet(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, ang: number): void {
  g.fillStyle(col(VD.ink), 1);
  g.fillEllipse(x, y, 9, 6);
  g.fillStyle(col(VD.glow), 0.8);
  g.fillCircle(x - Math.cos(ang) * 4, y - Math.sin(ang) * 4, 1.8);
}

/** Cluster's small flowing orange shot. */
export function drawEmberPellet(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, ang: number, t: number): void {
  const w = Math.sin(t * 20 + x * 0.1) * 1.5;
  g.fillStyle(col(VD.ember), 0.35);
  g.fillCircle(x - Math.cos(ang) * 5, y - Math.sin(ang) * 5 + w, 3);
  g.fillStyle(col(VD.ember), 1);
  g.fillCircle(x, y, 2.6);
  g.fillStyle(col(VD.emberLit), 1);
  g.fillCircle(x, y, 1.2);
}

/** Legion's void tracer. */
export function drawTracer(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, ang: number): void {
  g.lineStyle(2, col(VD.lit), 0.9);
  g.lineBetween(x, y, x - Math.cos(ang) * 9, y - Math.sin(ang) * 9);
}

/** Wanderer's hitscan beam. `k` 0…1 fades it. */
export function drawBeam(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x0: number, y0: number, x1: number, y1: number, k: number): void {
  const a = 1 - k;
  g.lineStyle(9 * a + 1, col(VD.black), 0.6 * a);
  g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(3 * a + 1, col(VD.pale), a);
  g.lineBetween(x0, y0, x1, y1);
  g.fillStyle(col(VD.glow), 0.6 * a);
  g.fillCircle(x1, y1, 10 * a + 2);
}

/** A voided projectile puffing out of existence. */
export function drawVoidPuff(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, k: number): void {
  g.fillStyle(col(VD.black), 0.6 * (1 - k));
  g.fillCircle(x, y, 5 + 10 * k);
  g.lineStyle(1.5, col(VD.glow), 1 - k);
  g.strokeCircle(x, y, 4 + 14 * k);
}

export { shadeDark, shadeLight };
