import Phaser from 'phaser';
import type { FishKind } from '../../data/VoidSigils';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';
import { drawFish, FISH_R, FISH_TINT } from './VoidFishArt';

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
  rem: 0xb06cff,
  rot: 0x8ad04a,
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
  /** 0…1: how far Age of Destruction has opened the face up. */
  mouth = 0;
  /** 0…1: Inner Decay, eating at the edges. */
  decay = 0;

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
    if (this.decay > 0.03) {
      // Rot flaking off and drawing back in.
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9 + this.t * 1.8, r = 20 + 5 * Math.sin(this.t * 5 + i * 2);
        g.fillStyle(col(i % 2 ? VD.black : VD.glow), 0.75 * this.decay * alpha);
        g.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.5 + 2.4 * this.decay);
      }
    }
    if (this.mouth > 0.02) this.drawMouth(g, x, y, alpha);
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

  /** The face comes apart into a hole full of tentacles, all of them reaching where it is aimed. */
  private drawMouth(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const col = this.tint, k = this.mouth, ca = Math.cos(this.facing), sa = Math.sin(this.facing), mx = x + ca * 7, my = y + sa * 7;
    g.fillStyle(col(VD.black), alpha);
    g.fillCircle(mx, my, 15 * k);
    for (let i = 0; i < 9; i++) {
      const spread = (i - 4) * 0.3 + Math.sin(this.t * 9 + i * 1.9) * 0.16, l = (18 + 9 * Math.abs(Math.sin(this.t * 6 + i))) * k;
      for (let j = 0; j <= 4; j++) {
        const q = j / 4, a = this.facing + spread * (1 - q * 0.45) + Math.sin(this.t * 12 + i + j) * 0.12 * q, r = 8 + l * q;
        g.fillStyle(col(i % 2 ? VD.black : VD.deep), alpha);
        g.fillCircle(mx + Math.cos(a) * r, my + Math.sin(a) * r, (4.4 - 3 * q) * k);
      }
    }
    g.fillStyle(col(VD.glow), (0.6 + 0.3 * Math.sin(this.t * 20)) * alpha);
    g.fillCircle(mx + ca * 4, my + sa * 4, 5.5 * k);
    g.fillStyle(col(VD.pale), 0.9 * alpha);
    g.fillCircle(mx + ca * 5, my + sa * 5, 2.4 * k);
  }
}

// ── The crystal and its goop ────────────────────────────────────────────────

/** The crystal's goop: a pool with a lapping edge, bubbles coming up through it, and light turning under the skin. */
export function drawDomain(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, r: number, t: number, pulse = 0): void {
  const N = 40, edge = (k: number, wob: number): Phaser.Math.Vector2[] => Array.from({ length: N }, (_, i) => {
    const a = i / N * TAU, q = r * k + wob * (Math.sin(a * 5 + t * 1.1) * 3 + Math.sin(a * 9 - t * 1.7) * 2);
    return new Phaser.Math.Vector2(x + Math.cos(a) * q, y + Math.sin(a) * q);
  });
  g.fillStyle(col(VD.black), 0.5);
  g.fillPoints(edge(1, 1), true, true);
  g.fillStyle(col(VD.deep), 0.45);
  g.fillPoints(edge(0.86, 1.6), true, true);
  g.fillStyle(col(VD.body), 0.35);
  g.fillPoints(edge(0.55, 2), true, true);
  g.lineStyle(2 + pulse * 4, col(VD.violet), 0.55 + 0.4 * pulse);
  g.strokePoints(edge(1, 1), true, true);
  g.lineStyle(1, col(VD.lit), 0.22);
  g.strokePoints(edge(0.965, 1.2), true, true);
  // Slow swirls under the surface.
  for (let i = 0; i < 6; i++) {
    const a0 = t * (0.12 + i * 0.03) * (i % 2 ? -1 : 1) + i, q = r * (0.28 + i * 0.11);
    g.lineStyle(2.5, col(i % 2 ? VD.violet : VD.mid), 0.3);
    g.beginPath(); g.arc(x, y, q, a0, a0 + 0.9 + i * 0.1); g.strokePath();
  }
  // Bubbles that rise, swell and pop.
  for (let i = 0; i < 12; i++) {
    const k = (t * 0.35 + i * 0.618) % 1, a = i * 2.4 + Math.floor(t * 0.35 + i * 0.618) * 1.3, q = r * (0.25 + 0.65 * ((i * 0.37) % 1));
    const bx = x + Math.cos(a) * q, by = y + Math.sin(a) * q, br = 2 + 5 * k;
    g.fillStyle(col(VD.black), 0.6 * (1 - k)); g.fillCircle(bx, by, br);
    g.lineStyle(1, col(VD.glow), 0.6 * (1 - k)); g.strokeCircle(bx, by, br);
  }
}

/**
 * The shadow crystal: a tall faceted shard hovering over its own shadow. `hp` 0…1 cracks it,
 * `ward` 0…1 a violet shell, `portal` 0…1 opens it into a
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

/** A voided projectile's purple health bar. */
export function drawProjBar(g: Phaser.GameObjects.Graphics, x: number, y: number, frac: number): void {
  const w = 18, h = 3;
  g.fillStyle(0x000000, 0.7);
  g.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  g.fillStyle(VD.glow, 1);
  g.fillRect(x - w / 2, y, w * Phaser.Math.Clamp(frac, 0, 1), h);
}

// ── Effects ─────────────────────────────────────────────────────────────────

/** An expanding ring of dark energy. `k` 0…1. */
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

/** The eel's strike. `k` 0…1 fades it. */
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

// ── Click: Abyss Slash ──────────────────────────────────────────────────────

/** The sickle: a crescent of dark swung through `arc`. `k` 0…1; `rot` 0…1 is Inner Decay, which thickens and frays it. */
export function drawSickle(
  g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, ang: number, reach: number, arc: number, dir: number, k: number, rot: number,
): void {
  const e = Phaser.Math.Easing.Cubic.Out(Math.min(1, k * 1.5)), fade = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55, head = ang + dir * (-arc + 2 * arc * e), tail = arc * 1.5 * Math.min(1, k * 4) * (0.45 + 0.55 * fade);
  const N = 14, outer: Phaser.Math.Vector2[] = [], inner: Phaser.Math.Vector2[] = [];
  for (let i = 0; i <= N; i++) {
    const q = i / N, a = head - dir * tail * q, w = Math.sin(Math.PI * Math.pow(1 - q, 0.55)) * (17 + 9 * rot) + (rot > 0.2 ? Math.sin(q * 40) * 2.6 * rot : 0);
    outer.push(new Phaser.Math.Vector2(x + Math.cos(a) * reach, y + Math.sin(a) * reach));
    inner.unshift(new Phaser.Math.Vector2(x + Math.cos(a) * (reach - w), y + Math.sin(a) * (reach - w)));
  }
  g.fillStyle(col(VD.glow), 0.2 * fade); g.fillPoints(outer.map((v) => new Phaser.Math.Vector2(x + (v.x - x) * 1.07, y + (v.y - y) * 1.07)).concat(inner), true, true);
  g.fillStyle(col(VD.black), 0.95 * fade); g.fillPoints([...outer, ...inner], true, true);
  g.lineStyle(2.4, col(rot > 0.5 ? VD.pale : VD.lit), fade); g.strokePoints(outer, false, false);
  g.lineStyle(1.2, col(VD.violet), 0.9 * fade); g.strokePoints(inner, false, false);
  // Drops thrown off the point.
  for (let i = 0; i < 4 + Math.round(rot * 6); i++) {
    const a = head + dir * 0.12 * i * k, r = reach + 6 + i * 5 * k;
    g.fillStyle(col(i % 2 ? VD.black : VD.glow), fade); g.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, (3 - i * 0.2) * fade);
  }
}

// ── R: Void Cloak ───────────────────────────────────────────────────────────

/** One patch of the cloak's trail: a smear of shadow with fingers coming up out of it. `k` 0…1 is its age. */
export function drawTrail(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, r: number, t: number, k: number): void {
  const a = k > 0.7 ? (1 - k) / 0.3 : 1;
  g.fillStyle(col(VD.black), 0.34 * a); g.fillCircle(x, y, r);
  g.fillStyle(col(VD.deep), 0.4 * a); g.fillCircle(x + Math.sin(x) * 4, y + Math.cos(y) * 4, r * 0.66);
  const s = x * 0.37 + y * 0.21;
  for (let i = 0; i < 2; i++) {
    const q = s + i * 2.6, fx = x + Math.cos(q) * r * 0.55, fy = y + Math.sin(q) * r * 0.45, h = 7 + 5 * Math.sin(t * 3 + q);
    g.fillStyle(col(i ? VD.violet : VD.black), 0.55 * a);
    g.fillTriangle(fx - 3, fy, fx + 3, fy, fx + Math.sin(t * 2.4 + q) * 5, fy - h);
  }
}

/** The cloak itself: a hood of shadow streaming out behind. */
export function drawCloak(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, back: number, t: number, a: number): void {
  for (let i = 0; i < 6; i++) {
    const s = (i - 2.5) * 0.24, l = 34 + 9 * Math.sin(t * 9 + i * 1.7), q = back + s, w = 0.34;
    g.fillStyle(col(i % 2 ? VD.deep : VD.black), 0.72 * a);
    g.fillTriangle(x + Math.cos(q - w) * 17, y + Math.sin(q - w) * 17, x + Math.cos(q + w) * 17, y + Math.sin(q + w) * 17, x + Math.cos(q + 0.1 * Math.sin(t * 7 + i)) * l, y + Math.sin(q + 0.1 * Math.sin(t * 7 + i)) * l);
  }
  g.lineStyle(2, col(VD.glow), 0.45 * a);
  g.beginPath(); g.arc(x, y, 20, back - 1.1, back + 1.1); g.strokePath();
}

/** Vacuum Fill: everything rushing inward. `k` 0…1. */
export function drawVacuum(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, r: number, k: number): void {
  const a = 1 - k, q = r * (1 - Phaser.Math.Easing.Cubic.In(k));
  g.fillStyle(col(VD.black), 0.25 * a); g.fillCircle(x, y, q);
  g.lineStyle(2, col(VD.glow), 0.8 * a); g.strokeCircle(x, y, q);
  for (let i = 0; i < 26; i++) {
    const b = i * TAU / 26 + k * 1.6, o = q * (0.6 + 0.4 * ((i * 0.618) % 1));
    g.lineStyle(i % 3 ? 1.4 : 3, col(i % 2 ? VD.lit : VD.black), 0.85 * a);
    g.lineBetween(x + Math.cos(b) * o, y + Math.sin(b) * o, x + Math.cos(b + 0.16) * (o + 26), y + Math.sin(b + 0.16) * (o + 26));
  }
}

/** Shadow ropes from the Void to whoever it is holding. `hp` 0…1 frays them. */
export function drawHold(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x0: number, y0: number, x1: number, y1: number, t: number, hp: number): void {
  const d = Math.max(1, Math.hypot(x1 - x0, y1 - y0)), nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
  for (let i = 0; i < 4; i++) {
    const side = i - 1.5, pts: Phaser.Math.Vector2[] = [];
    for (let j = 0; j <= 8; j++) { const q = j / 8, o = Math.sin(q * Math.PI) * side * 9 + Math.sin(t * 8 + i + j) * 2; pts.push(new Phaser.Math.Vector2(x0 + (x1 - x0) * q + nx * o, y0 + (y1 - y0) * q + ny * o)); }
    // Coiled twice round them at the far end.
    const a0 = Math.atan2(y1 - y0, x1 - x0) + Math.PI;
    for (let j = 1; j <= 6; j++) { const a = a0 + (i % 2 ? 1 : -1) * j * 0.6; pts.push(new Phaser.Math.Vector2(x1 + Math.cos(a) * 21, y1 + side * 4 + Math.sin(a) * 9)); }
    g.lineStyle(6, col(VD.black), 0.95); g.strokePoints(pts, false, false);
    g.lineStyle(1.4, col(hp < 0.4 ? 0xff5a7a : VD.violet), 0.9); g.strokePoints(pts, false, false);
    if (hp < 0.75) for (let j = 0; j < 3; j++) { const v = pts[2 + j * 2]; g.lineStyle(1.2, col(VD.pale), 1 - hp); g.lineBetween(v.x, v.y, v.x + Math.cos(i * 2 + j) * 8, v.y + Math.sin(i * 2 + j) * 8); }
  }
}

// ── F: Age of Destruction ───────────────────────────────────────────────────

/** The stream: a black jet with violet running through it, breaking into gobs at the end. */
export function drawStream(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, ang: number, len: number, half: number, t: number, a: number): void {
  const ca = Math.cos(ang), sa = Math.sin(ang), N = 26;
  const band = (w: number, c: number, al: number, sp: number): void => {
    const up: Phaser.Math.Vector2[] = [], dn: Phaser.Math.Vector2[] = [];
    for (let i = 0; i <= N; i++) {
      const q = i / N, o = len * q, h = (7 + o * Math.tan(half)) * w * (1 + 0.16 * Math.sin(q * 15 - t * sp)) * (q > 0.78 ? Math.sqrt(Math.max(0, 1 - ((q - 0.78) / 0.22) ** 2)) : 1), m = Math.sin(q * 9 - t * 13) * 3 * q;
      up.push(new Phaser.Math.Vector2(x + ca * o - sa * (h + m), y + sa * o + ca * (h + m)));
      dn.unshift(new Phaser.Math.Vector2(x + ca * o + sa * (h - m), y + sa * o - ca * (h - m)));
    }
    g.fillStyle(col(c), al * a); g.fillPoints([...up, ...dn], true, true);
  };
  band(1.25, VD.violet, 0.25, 17); band(1, VD.black, 0.95, 22); band(0.55, VD.mid, 0.9, 27); band(0.2, VD.glow, 0.95, 31);
  for (let i = 0; i < 18; i++) {
    const k = (t * 2.6 + i * 0.618) % 1, o = len * k * 1.05, w = (7 + o * Math.tan(half)) * Math.sin(i * 7.3) * 1.25;
    g.fillStyle(col(i % 3 === 0 ? VD.lit : i % 3 === 1 ? VD.black : VD.glow), (1 - k * 0.5) * a);
    g.fillCircle(x + ca * o - sa * w, y + sa * o + ca * w, 2 + 3.6 * k);
  }
}

// ── Q: Primordial Sea ───────────────────────────────────────────────────────

/**
 * The sea over `v` (the arena, or what the camera sees): black water with a sky in it. `k` 0…1 is how full it is.
 * `front`: the first wave's crest and which way it is going, while it is still crossing.
 */
export function drawSea(g: Phaser.GameObjects.Graphics, col: VoidColorFn, v: Phaser.Geom.Rectangle, t: number, k: number, front: { x: number; dir: number } | null): void {
  const l = front && front.dir < 0 ? Math.max(v.left, front.x) : v.left, r = front && front.dir > 0 ? Math.min(v.right, front.x) : v.right;
  if (r > l) {
    g.fillStyle(col(VD.black), 0.62 * k); g.fillRect(l, v.top, r - l, v.height);
    // Nebulae drifting under the surface.
    const clouds = [0x3a1a7a, 0x6a2a9a, 0x1a3a8a, 0x8a2a7a, 0x24606a];
    for (let i = 0; i < 10; i++) {
      const cx = v.left + ((i * 0.618 + t * 0.008 * (1 + i % 3)) % 1) * v.width, cy = v.top + ((i * 0.381 + 0.1) % 1) * v.height + Math.sin(t * 0.3 + i) * 14;
      if (cx < l || cx > r) continue;
      for (let j = 3; j > 0; j--) { g.fillStyle(col(clouds[i % 5]), 0.06 * k); g.fillEllipse(cx, cy, 90 * j, 46 * j); }
    }
    // The stars, and long slow swells across them.
    for (let i = 0; i < 90; i++) {
      const sx = v.left + ((i * 0.754877 + t * 0.004) % 1) * v.width, sy = v.top + ((i * 0.56984) % 1) * v.height + Math.sin(t * 0.8 + sx * 0.02) * 4;
      if (sx < l || sx > r) continue;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.7 + (i % 5) * 0.3) + i));
      g.fillStyle(i % 6 ? 0xffffff : col(VD.lit), tw * 0.85 * k); g.fillCircle(sx, sy, i % 13 === 0 ? 1.9 : 1);
    }
    for (let i = 0; i < 9; i++) {
      const y = v.top + (i + 0.5) * v.height / 9, pts: Phaser.Math.Vector2[] = [];
      for (let x = l; x <= r; x += 34) pts.push(new Phaser.Math.Vector2(x, y + Math.sin(x * 0.014 + t * 1.2 + i * 1.9) * 7 + Math.sin(x * 0.031 - t * 0.8 + i) * 3));
      if (pts.length > 1) { g.lineStyle(i % 3 ? 1 : 2, col(i % 2 ? VD.violet : VD.glow), 0.26 * k); g.strokePoints(pts, false, false); }
    }
  }
  if (!front) return;
  // The crest: a wall of goop leaning over whatever is ahead of it.
  const N = 22, crest: Phaser.Math.Vector2[] = [], back: Phaser.Math.Vector2[] = [];
  for (let i = 0; i <= N; i++) {
    const y = v.top + i / N * v.height, w = Math.sin(i * 0.9 + t * 9) * 9 + Math.sin(i * 2.3 - t * 6) * 5;
    crest.push(new Phaser.Math.Vector2(front.x + front.dir * (20 + w), y));
    back.unshift(new Phaser.Math.Vector2(front.x - front.dir * (46 + w * 0.6), y));
  }
  g.fillStyle(col(VD.black), 0.95); g.fillPoints([...crest, ...back], true, true);
  g.lineStyle(5, col(VD.glow), 0.9); g.strokePoints(crest, false, false);
  g.lineStyle(1.6, col(VD.pale), 1); g.strokePoints(crest, false, false);
  for (let i = 0; i < 26; i++) {
    const y = v.top + ((i * 0.618) % 1) * v.height, o = 12 + 40 * ((t * 2 + i * 0.37) % 1);
    g.fillStyle(col(i % 3 ? VD.lit : VD.pale), 0.8); g.fillCircle(front.x + front.dir * (20 + o), y, 3.4 - o * 0.05);
  }
}

// ── HUD ─────────────────────────────────────────────────────────────────────

const SLOT_W = 50;
/** Middle of the i-th sigil in the strip. */
export const sigilSlotX = (cx: number, i: number): number => cx + (i - 1.5) * (SLOT_W + 6);

/**
 * The remnant bar, with the four sigils under it. A sigil you cannot pay for is dim; a mark on the bar shows the
 * price of the one that is picked.
 */
export function drawRemnant(
  g: Phaser.GameObjects.Graphics, col: VoidColorFn, cx: number, y: number, frac: number, cost: number, t: number, bump: number,
  sigils: Array<{ kind: FishKind; can: boolean }>, picked: number,
): void {
  const w = 230, h = 12, x = cx - w / 2, f = Phaser.Math.Clamp(frac, 0, 1);
  g.fillStyle(0x000000, 0.8); g.fillRoundedRect(x - 3, y - 3, w + 6, h + 6, 6);
  g.fillStyle(col(VD.deep), 1); g.fillRect(x, y, w, h);
  if (f > 0.005) {
    const pts = [new Phaser.Math.Vector2(x, y + h), new Phaser.Math.Vector2(x, y)];
    for (let i = 0; i <= 20; i++) pts.push(new Phaser.Math.Vector2(x + w * f * i / 20, y + 1.4 + Math.sin(i * 0.9 + t * 4) * 1.3));
    pts.push(new Phaser.Math.Vector2(x + w * f, y + h));
    g.fillStyle(col(VD.violet), 1); g.fillPoints(pts, true, true);
    g.fillStyle(col(VD.rem), 0.85); g.fillRect(x, y + h * 0.42, w * f, h * 0.3);
    for (let i = 0; i < 6; i++) { const k = (t * 0.5 + i / 6) % 1, bx = x + w * f * ((i * 0.618) % 1); g.fillStyle(col(VD.pale), 0.7 * (1 - k)); g.fillCircle(bx, y + h - 1 - k * (h - 3), 1.2); }
  }
  if (bump > 0) { g.fillStyle(0xffffff, 0.45 * bump); g.fillRect(x, y, w * f, h); }
  g.lineStyle(1.4, col(VD.glow), 0.9); g.strokeRoundedRect(x - 2, y - 2, w + 4, h + 4, 5);
  const mx = x + w * cost;
  g.lineStyle(2, f >= cost ? 0xffffff : 0xff6a7a, 0.95); g.lineBetween(mx, y - 3, mx, y + h + 3);
  sigils.forEach((s, i) => {
    const sx = sigilSlotX(cx, i), sy = y + 36, on = i === picked;
    g.fillStyle(col(on ? VD.mid : VD.black), on ? 0.95 : 0.7); g.fillRoundedRect(sx - SLOT_W / 2, sy - 17, SLOT_W, 38, 7);
    g.lineStyle(on ? 2.4 : 1, col(on ? FISH_TINT[s.kind] : VD.violet), on ? 1 : 0.6); g.strokeRoundedRect(sx - SLOT_W / 2, sy - 17, SLOT_W, 38, 7);
    drawFish(g, col, s.kind, sx, sy - 3, { ang: 0, t: t + i, alpha: s.can ? 1 : 0.38, scale: Math.min(1, 11 / FISH_R[s.kind]) * 0.92 });
  });
}

/** The ring that opens on a held E: the four sigils, up, right, down, left. */
export function drawSigilRing(
  g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, k: number, hover: number, t: number, sigils: Array<{ kind: FishKind; can: boolean }>,
): void {
  const R = 72 * k;
  g.fillStyle(col(VD.black), 0.6 * k); g.fillCircle(x, y, R + 30);
  g.lineStyle(2, col(VD.violet), 0.8 * k); g.strokeCircle(x, y, R + 30);
  sigils.forEach((s, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 2, sx = x + Math.cos(a) * R, sy = y + Math.sin(a) * R, on = i === hover, r = on ? 28 : 24;
    g.fillStyle(col(on ? VD.mid : VD.deep), 0.95 * k); g.fillCircle(sx, sy, r);
    g.lineStyle(on ? 3 : 1.4, col(on ? FISH_TINT[s.kind] : VD.violet), k); g.strokeCircle(sx, sy, r);
    drawFish(g, col, s.kind, sx, sy, { ang: 0, t: t + i, alpha: (s.can ? 1 : 0.4) * k, scale: Math.min(1.15, 15 / FISH_R[s.kind]) });
  });
  g.fillStyle(col(VD.glow), 0.6 * k); g.fillCircle(x, y, 4);
}

/** A small bar over a fish or a rope. */
export function drawHpPip(g: Phaser.GameObjects.Graphics, col: VoidColorFn, x: number, y: number, w: number, frac: number, c = VD.glow): void {
  g.fillStyle(0x000000, 0.7); g.fillRect(x - w / 2 - 1, y - 1, w + 2, 5);
  g.fillStyle(col(c), 1); g.fillRect(x - w / 2, y, w * Phaser.Math.Clamp(frac, 0, 1), 3);
}
