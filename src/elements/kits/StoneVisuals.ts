import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Stone — an ancient shaman covered in stony runes. A weathered granite face under a hide hood
 * with a lichen-grey beard, carved runes on the cheeks that glow curse-purple, a bone-and-stone
 * necklace, and fists of rune-cut rock. The kit's abilities are drawn in `StoneForceVisuals.ts`.
 */

export type StoneColorFn = ColorFn;

export const STONE = {
  rock: 0x8a857d,
  rockLit: 0xb9b2a6,
  rockDark: 0x5d5952,
  rockDeep: 0x37342f,
  moss: 0x6d8455,
  hide: 0x6e4c34,
  hideDark: 0x46301f,
  bone: 0xe6dcc2,
  beard: 0xb8b4aa,
  beardDark: 0x7f7b72,
  purple: 0x9b4dff,
  purpleLit: 0xd4adff,
  purpleDeep: 0x55209a,
  purpleInk: 0x2a0c4f,
  bolt: 0xf2e8ff,
  straw: 0xc8a86a,
  strawDark: 0x8e7440,
  pinHead: 0xd42a4a,
  steel: 0xd8dde6,
};

const STONE_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.4, color: STONE.rockDeep, alpha: 1 },
    { r: 6.2, color: STONE.rockDark, alpha: 1 },
    { r: 4.6, color: STONE.rock, alpha: 1, ox: -0.6, oy: -0.6 },
    { r: 1.5, color: STONE.purpleLit, alpha: 0.95, ox: 0.6, oy: 0.4 },
  ],
  eyeWhite: 0xe9dcff,
  eyePupil: 0x3a1270,
  squash: { div: 18, x: 0.3, y: 0.18 },
};

// ── Runes ───────────────────────────────────────────────────────────────────

/**
 * A handful of futhark-like glyphs as stroke lists in a unit box (x −0.5…0.5, y −0.5…0.5). Each
 * stroke is [x1, y1, x2, y2]. Used on the shaman's cheeks, his slabs and the Catacombs' ceiling.
 */
const GLYPHS: number[][][] = [
  // Fehu
  [[-0.2, -0.5, -0.2, 0.5], [-0.2, -0.15, 0.25, -0.45], [-0.2, 0.1, 0.25, -0.2]],
  // Thurisaz
  [[-0.15, -0.5, -0.15, 0.5], [-0.15, -0.3, 0.25, 0], [0.25, 0, -0.15, 0.3]],
  // Algiz
  [[0, -0.5, 0, 0.5], [0, -0.05, -0.35, -0.45], [0, -0.05, 0.35, -0.45]],
  // Tiwaz
  [[0, -0.5, 0, 0.5], [0, -0.5, -0.3, -0.2], [0, -0.5, 0.3, -0.2]],
  // Dagaz
  [[-0.35, -0.45, -0.35, 0.45], [0.35, -0.45, 0.35, 0.45], [-0.35, -0.45, 0.35, 0.45], [-0.35, 0.45, 0.35, -0.45]],
  // Othala
  [[0, -0.5, 0.3, -0.15], [0.3, -0.15, 0, 0.2], [0, 0.2, -0.3, -0.15], [-0.3, -0.15, 0, -0.5], [0, 0.2, -0.3, 0.5], [0, 0.2, 0.3, 0.5]],
  // Sowilo
  [[-0.25, -0.5, 0.15, -0.15], [0.15, -0.15, -0.15, 0.15], [-0.15, 0.15, 0.25, 0.5]],
  // Ingwaz
  [[0, -0.5, 0.35, 0], [0.35, 0, 0, 0.5], [0, 0.5, -0.35, 0], [-0.35, 0, 0, -0.5]],
];

export const GLYPH_COUNT = GLYPHS.length;

/** One glyph, `size` tall, centred on (x, y), turned by `rot`. Caller sets the line style. */
export function strokeGlyph(g: Phaser.GameObjects.Graphics, i: number, x: number, y: number, size: number, rot = 0): void {
  const gl = GLYPHS[((i % GLYPHS.length) + GLYPHS.length) % GLYPHS.length];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (const [x1, y1, x2, y2] of gl) {
    g.lineBetween(
      x + (x1 * c - y1 * s) * size, y + (x1 * s + y1 * c) * size,
      x + (x2 * c - y2 * s) * size, y + (x2 * s + y2 * c) * size,
    );
  }
}

/** A glowing glyph: a wide soft stroke under a thin bright one. */
export function glowGlyph(g: Phaser.GameObjects.Graphics, col: StoneColorFn, i: number, x: number, y: number, size: number, a: number, rot = 0): void {
  g.lineStyle(size * 0.28, col(STONE.purple), 0.3 * a);
  strokeGlyph(g, i, x, y, size, rot);
  g.lineStyle(Math.max(1, size * 0.1), col(STONE.purpleLit), a);
  strokeGlyph(g, i, x, y, size, rot);
}

// ── The shaman ──────────────────────────────────────────────────────────────

export class StoneAvatar extends BaseAvatar {
  /** 0…1: a flare of the carved runes (casting, healing). Decays on its own. */
  flare = 0;
  /** Calling the Ancients: the runes blaze and the hood lifts. */
  calling = false;

  constructor(scene: Phaser.Scene, tint: StoneColorFn, depth = 6) {
    super(scene, tint, depth, STONE_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(this.calling ? 0.8 : 0, this.flare - delta / 600);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    const c = on ? STONE.purpleLit : STONE.purpleLit;
    this.forEachHandLayer(3, (arc) => arc.setFillStyle(this.tint(c), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    // A purple under-glow that swells with the flare, and the shadow of a heavy body.
    g.fillStyle(col(STONE.purple), (0.1 + 0.22 * this.flare) * a);
    g.fillCircle(x, y, 28 + 6 * this.flare);
    g.fillStyle(col(STONE.rockDeep), 0.32 * a);
    g.fillEllipse(x, y + 20, 38, 10);
    // The hide cloak's hem spreading behind and below the body.
    g.fillStyle(col(STONE.hideDark), a);
    g.beginPath();
    g.moveTo(x - 22, y - 2);
    g.lineTo(x - 25, y + 20);
    for (let i = 0; i <= 6; i++) {
      const fx = x - 25 + i * (50 / 6);
      g.lineTo(fx, y + 20 + (i % 2 ? 4 : 0));
    }
    g.lineTo(x + 22, y - 2);
    g.closePath();
    g.fillPath();
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    const glow = 0.55 + 0.3 * Math.sin(t * 2.4) + 0.4 * this.flare;

    // ── Cracks and carved runes on the granite face (under the hood, around the eyes). ──
    g.lineStyle(1, col(STONE.rockDeep), 0.55 * alpha);
    g.lineBetween(x - 15, y - 8, x - 11, y - 1);
    g.lineBetween(x - 11, y - 1, x - 13, y + 4);
    g.lineBetween(x + 16, y - 6, x + 12, y + 2);
    glowGlyph(g, col, 2, x - 13, y + 3, 7, Math.min(1, glow) * alpha);
    glowGlyph(g, col, 6, x + 13, y + 3, 7, Math.min(1, glow) * alpha);
    // A rune on the brow, just under the hood's edge.
    glowGlyph(g, col, 3, x, y - 12, 6, Math.min(1, glow) * alpha);

    // ── Beard: lichen-grey, long, braided at the tip, swaying. ──
    const sway = Math.sin(t * 1.8) * 1.6;
    g.fillStyle(col(STONE.beardDark), alpha);
    g.beginPath();
    g.moveTo(x - 12, y + 6);
    g.lineTo(x - 9, y + 17);
    g.lineTo(x - 3 + sway, y + 27);
    g.lineTo(x + 3 + sway, y + 27);
    g.lineTo(x + 9, y + 17);
    g.lineTo(x + 12, y + 6);
    g.lineTo(x + 5, y + 9);
    g.lineTo(x, y + 7);
    g.lineTo(x - 5, y + 9);
    g.closePath();
    g.fillPath();
    g.fillStyle(col(STONE.beard), alpha);
    g.beginPath();
    g.moveTo(x - 10, y + 7);
    g.lineTo(x - 6, y + 17);
    g.lineTo(x + sway, y + 25);
    g.lineTo(x + 6, y + 17);
    g.lineTo(x + 10, y + 7);
    g.lineTo(x, y + 9.5);
    g.closePath();
    g.fillPath();
    // Strands, and a stone bead on the braid.
    g.lineStyle(0.8, col(STONE.beardDark), 0.7 * alpha);
    for (const dx of [-5, -1.5, 2, 5.5]) g.lineBetween(x + dx, y + 10, x + dx * 0.4 + sway, y + 22);
    g.fillStyle(col(STONE.rockDark), alpha);
    g.fillCircle(x + sway, y + 25, 2.4);
    g.fillStyle(col(STONE.purpleLit), 0.8 * alpha * Math.min(1, glow));
    g.fillCircle(x + sway, y + 25, 0.9);

    // ── Necklace: bones and little runestones on a cord. ──
    g.lineStyle(1, col(STONE.hideDark), alpha);
    g.beginPath();
    g.arc(x, y + 2, 17, 0.35, Math.PI - 0.35);
    g.strokePath();
    for (let i = 0; i < 5; i++) {
      const ang = 0.5 + i * ((Math.PI - 1) / 4);
      const nx = x + Math.cos(ang) * 17;
      const ny = y + 2 + Math.sin(ang) * 17;
      if (i % 2 === 0) {
        g.fillStyle(col(STONE.bone), alpha);
        g.fillEllipse(nx, ny + 2, 2.6, 5.5);
      } else {
        g.fillStyle(col(STONE.rockDark), alpha);
        g.fillRect(nx - 2.2, ny - 0.5, 4.4, 5);
        g.fillStyle(col(STONE.purpleLit), 0.9 * alpha * Math.min(1, glow));
        g.fillRect(nx - 0.4, ny + 0.5, 0.8, 3);
      }
    }

    // ── The hide hood: a heavy pelt over the crown with a ragged lip and a stone clasp. ──
    const lift = this.calling ? -3 : 0;
    g.fillStyle(col(STONE.hideDark), alpha);
    g.beginPath();
    g.moveTo(x - 23, y + 2);
    g.lineTo(x - 21, y - 14 + lift);
    g.lineTo(x - 12, y - 25 + lift);
    g.lineTo(x, y - 29 + lift);
    g.lineTo(x + 12, y - 25 + lift);
    g.lineTo(x + 21, y - 14 + lift);
    g.lineTo(x + 23, y + 2);
    g.lineTo(x + 17, y - 9 + lift);
    g.lineTo(x, y - 17 + lift);
    g.lineTo(x - 17, y - 9 + lift);
    g.closePath();
    g.fillPath();
    g.fillStyle(col(STONE.hide), alpha);
    g.beginPath();
    g.moveTo(x - 19, y - 12 + lift);
    g.lineTo(x - 11, y - 23 + lift);
    g.lineTo(x, y - 27 + lift);
    g.lineTo(x + 11, y - 23 + lift);
    g.lineTo(x + 19, y - 12 + lift);
    g.lineTo(x + 13, y - 14 + lift);
    g.lineTo(x, y - 19 + lift);
    g.lineTo(x - 13, y - 14 + lift);
    g.closePath();
    g.fillPath();
    // Ragged fur along the lip.
    g.lineStyle(1.2, col(STONE.hideDark), alpha);
    for (let i = -6; i <= 6; i++) {
      const fx = x + i * 2.6;
      const fy = y - 16 + lift + Math.abs(i) * 0.9;
      g.lineBetween(fx, fy, fx + Math.sin(i + t) * 0.6, fy + 2.6);
    }
    // A carved stone set in the hood, glowing.
    g.fillStyle(col(STONE.rockDark), alpha);
    g.fillCircle(x, y - 23 + lift, 3.8);
    g.fillStyle(col(STONE.rockLit), alpha);
    g.fillCircle(x - 0.8, y - 24 + lift, 2.2);
    glowGlyph(g, col, 0, x, y - 23 + lift, 4.2, Math.min(1, glow) * alpha);

    // Calling: runes orbit the shaman.
    if (this.calling) {
      for (let i = 0; i < 6; i++) {
        const ang = t * 1.6 + (i * TAU) / 6;
        glowGlyph(g, col, i, x + Math.cos(ang) * 36, y + Math.sin(ang) * 30, 8, 0.85 * alpha);
      }
    }
  }
}
