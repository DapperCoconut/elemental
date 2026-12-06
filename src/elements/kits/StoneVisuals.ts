import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Stone — an ancient shaman covered in stony runes. A weathered granite face under a hide hood
 * with a lichen-grey beard, carved runes on the cheeks that glow curse-purple, a bone-and-stone
 * necklace, and fists of rune-cut rock. Everything the kit casts is drawn here: the runestones,
 * the Sailing Stone wave, the curse, the voodoo pin and doll trimmings, Awaken's spikes, and the
 * Call of the Ancients' glyphs, shadows and lightning.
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
 * stroke is [x1, y1, x2, y2]. Used on the runestones, the cursed screen, the shaman's cheeks.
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
function glowGlyph(g: Phaser.GameObjects.Graphics, col: StoneColorFn, i: number, x: number, y: number, size: number, a: number, rot = 0): void {
  g.lineStyle(size * 0.28, col(STONE.purple), 0.3 * a);
  strokeGlyph(g, i, x, y, size, rot);
  g.lineStyle(Math.max(1, size * 0.1), col(STONE.purpleLit), a);
  strokeGlyph(g, i, x, y, size, rot);
}

function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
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

// ── Runestones ─────────────────────────────────────────────────────────────

/**
 * A standing runestone: a rough slab with a carved glyph. `charge` 0…1 fills the carving with
 * light from the bottom; a full stone hums and throws sparks. `rise` 0…1 as it erupts.
 */
export function drawRunestone(
  g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, glyph: number,
  charge: number, t: number, rise: number, alpha: number, shake = 0, scale = 1,
): void {
  if (34 * rise < 1) return;
  // Drawn at the origin and scaled about the stone's foot, so one painter serves every size.
  g.save();
  g.translateCanvas(x, y);
  g.scaleCanvas(scale, scale);
  paintRunestone(g, col, 0, 0, glyph, charge, t, rise, alpha, shake);
  g.restore();
}

function paintRunestone(
  g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, glyph: number,
  charge: number, t: number, rise: number, alpha: number, shake: number,
): void {
  const h = 34 * rise;
  if (h < 1) return;
  const jx = shake > 0 ? Math.sin(t * 90) * shake * 2 : 0;
  const bx = x + jx;
  // Shadow and a ring of broken earth.
  g.fillStyle(col(STONE.rockDeep), 0.35 * alpha);
  g.fillEllipse(x, y + 3, 34, 11);
  g.fillStyle(col(STONE.rockDark), 0.7 * alpha);
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + glyph;
    g.fillTriangle(x + Math.cos(a) * 15, y + 2 + Math.sin(a) * 5, x + Math.cos(a + 0.3) * 19, y + 2 + Math.sin(a + 0.3) * 6, x + Math.cos(a + 0.15) * 13, y - 1 + Math.sin(a) * 4);
  }
  // Charged: a glow pooled at the foot.
  if (charge > 0) {
    g.fillStyle(col(STONE.purple), (0.12 + 0.3 * charge) * alpha);
    g.fillEllipse(x, y + 1, 30 + 14 * charge, 10 + 4 * charge);
  }
  // The slab: a tapered rough pentagon, darker side on the right.
  const top = y - h;
  g.fillStyle(col(STONE.rockDark), alpha);
  g.beginPath();
  g.moveTo(bx - 11, y);
  g.lineTo(bx - 13, top + h * 0.35);
  g.lineTo(bx - 7, top);
  g.lineTo(bx + 6, top - 2);
  g.lineTo(bx + 12, top + h * 0.3);
  g.lineTo(bx + 11, y);
  g.closePath();
  g.fillPath();
  g.fillStyle(col(STONE.rock), alpha);
  g.beginPath();
  g.moveTo(bx - 11, y);
  g.lineTo(bx - 13, top + h * 0.35);
  g.lineTo(bx - 7, top);
  g.lineTo(bx + 2, top - 1);
  g.lineTo(bx + 3, y);
  g.closePath();
  g.fillPath();
  g.fillStyle(col(STONE.rockLit), 0.8 * alpha);
  g.fillTriangle(bx - 7, top, bx + 2, top - 1, bx - 4, top + 5);
  // Lichen.
  g.fillStyle(col(STONE.moss), 0.75 * alpha);
  g.fillEllipse(bx - 8, y - 4, 7, 4);
  g.fillEllipse(bx + 8, top + h * 0.4, 4, 6);
  // The carving: dark when spent, filling with light as it charges.
  if (rise > 0.6) {
    const gy = top + h * 0.48;
    g.lineStyle(2.6, col(STONE.purpleInk), 0.85 * alpha);
    strokeGlyph(g, glyph, bx, gy, 15);
    const lit = 0.3 + 0.7 * charge;
    const pulse = charge >= 1 ? 0.75 + 0.25 * Math.sin(t * 14) : 1;
    g.lineStyle(5, col(STONE.purple), 0.25 * lit * pulse * alpha);
    strokeGlyph(g, glyph, bx, gy, 15);
    g.lineStyle(1.6, col(STONE.purpleLit), lit * pulse * alpha);
    strokeGlyph(g, glyph, bx, gy, 15);
    // A charge gauge: notches up the left edge.
    const notches = 5;
    for (let i = 0; i < notches; i++) {
      const on = charge >= (i + 1) / notches - 0.001;
      g.fillStyle(col(on ? STONE.purpleLit : STONE.rockDeep), (on ? 0.95 : 0.6) * alpha);
      g.fillRect(bx - 10.5, y - 5 - i * (h * 0.15), 2, 2.5);
    }
  }
  // Full: sparks crawl up the stone.
  if (charge >= 1) {
    for (let i = 0; i < 3; i++) {
      const k = (t * 1.4 + i / 3) % 1;
      g.fillStyle(col(STONE.purpleLit), (1 - k) * alpha);
      g.fillCircle(bx + Math.sin(t * 7 + i * 2) * 8, y - k * (h + 14), 1.6);
    }
  }
}

/** Impaled: a spike of rune-stone stabbing up through whoever stood there. */
export function drawImpale(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, k: number, seed: number): void {
  const up = k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75;
  const a = Math.max(0, up);
  for (let i = 0; i < 5; i++) {
    const ang = -Math.PI / 2 + (rnd(seed, i) - 0.5) * 1.4;
    const len = (22 + rnd(seed, i + 9) * 26) * a;
    const bx = x + (rnd(seed, i + 3) - 0.5) * 18;
    const by = y + 4;
    const tx = bx + Math.cos(ang) * len;
    const ty = by + Math.sin(ang) * len;
    const nx = -Math.sin(ang) * 5;
    const ny = Math.cos(ang) * 5;
    g.fillStyle(col(STONE.rockDark), a);
    g.fillTriangle(bx + nx, by + ny, bx - nx, by - ny, tx, ty);
    g.fillStyle(col(STONE.rock), a);
    g.fillTriangle(bx + nx * 0.2, by + ny * 0.2, bx - nx, by - ny, tx, ty);
    g.lineStyle(1, col(STONE.purpleLit), 0.8 * a);
    g.lineBetween(bx, by, bx + (tx - bx) * 0.6, by + (ty - by) * 0.6);
  }
  // Dust.
  g.fillStyle(col(STONE.rockLit), 0.3 * (1 - k));
  g.fillEllipse(x, y + 4, 50 * (0.6 + k), 14 * (0.6 + k));
}

/** Sailing Stone: a cone of repulsing purple force rolling out from the caster. */
export function drawSailWave(
  g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, ang: number, len: number, half: number, k: number, seed: number,
): void {
  const a = 1 - k;
  const r = len * (0.25 + 0.75 * Math.sqrt(k));
  // The wedge, faint.
  g.fillStyle(col(STONE.purple), 0.16 * a);
  g.slice(x, y, r, ang - half, ang + half, false);
  g.fillPath();
  // Three wavefronts.
  for (let i = 0; i < 3; i++) {
    const rr = r - i * 16;
    if (rr <= 8) continue;
    g.lineStyle(4 - i, col(i === 0 ? STONE.purpleLit : STONE.purple), (0.85 - i * 0.25) * a);
    g.beginPath();
    g.arc(x, y, rr, ang - half, ang + half);
    g.strokePath();
  }
  // Glyphs riding the front.
  for (let i = 0; i < 3; i++) {
    const ga = ang + (i - 1) * half * 0.6;
    g.lineStyle(1.4, col(STONE.purpleLit), 0.9 * a);
    strokeGlyph(g, Math.floor(seed + i), x + Math.cos(ga) * (r - 6), y + Math.sin(ga) * (r - 6), 9, ga + Math.PI / 2);
  }
}

/** A runestone lurching forward: a dust trail behind it. */
export function drawLurchTrail(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x1: number, y1: number, x2: number, y2: number, a: number): void {
  g.lineStyle(14, col(STONE.rockLit), 0.18 * a);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(4, col(STONE.purple), 0.35 * a);
  g.lineBetween(x1, y1, x2, y2);
}

/** The curse: faint glyphs circling a cursed body and a purple crown of motes. */
export function drawCurseMark(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, r: number, t: number, a: number): void {
  g.lineStyle(1.5, col(STONE.purple), 0.35 * a);
  g.strokeEllipse(x, y + r * 0.7, r * 2.2, r * 0.7);
  for (let i = 0; i < 4; i++) {
    const ang = t * 1.3 + (i * TAU) / 4;
    const gx = x + Math.cos(ang) * (r + 10);
    const gy = y - 4 + Math.sin(ang) * (r * 0.45 + 4);
    const fade = 0.45 + 0.35 * Math.sin(t * 3 + i * 1.7);
    glowGlyph(g, col, i * 2 + 1, gx, gy, 8, fade * a);
  }
}

/** A cursed shot: bigger, purple, a wisping halo with a glyph in its heart. */
export function drawCursedShot(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, r: number, t: number, glyph: number): void {
  g.fillStyle(col(STONE.purpleDeep), 0.3);
  g.fillCircle(x, y, r + 6 + Math.sin(t * 10) * 1.5);
  g.lineStyle(2, col(STONE.purple), 0.7);
  g.strokeCircle(x, y, r + 3);
  g.lineStyle(1.4, col(STONE.purpleLit), 0.9);
  strokeGlyph(g, glyph, x, y, r * 1.1, t * 2);
}

/** A cursed shot reaching the shaman: it turns to light and sinks in. */
export function drawHealBurst(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, k: number): void {
  const a = 1 - k;
  g.lineStyle(2, col(STONE.purpleLit), a);
  g.strokeCircle(x, y, 28 * (1 - k * 0.7));
  for (let i = 0; i < 6; i++) {
    const ang = (i * TAU) / 6 + k * 2;
    const d = 30 * (1 - k);
    g.fillStyle(col(STONE.purpleLit), a);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 2);
  }
}

// ── Voodoo ─────────────────────────────────────────────────────────────────

/** The voodoo pin in flight: a long steel needle with a red bead head. */
export function drawPin(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, ang: number, t: number): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  // A trail of purple.
  g.lineStyle(5, col(STONE.purple), 0.22);
  g.lineBetween(x - c * 34, y - s * 34, x, y);
  g.lineStyle(2.2, col(STONE.steel), 1);
  g.lineBetween(x - c * 16, y - s * 16, x + c * 12, y + s * 12);
  g.lineStyle(0.8, 0xffffff, 0.9);
  g.lineBetween(x - c * 12, y - s * 12 - 0.6, x + c * 10, y + s * 10 - 0.6);
  g.fillStyle(col(STONE.pinHead), 1);
  g.fillCircle(x - c * 17, y - s * 17, 3.6);
  g.fillStyle(0xffffff, 0.6);
  g.fillCircle(x - c * 18, y - s * 18 - 1, 1.1);
  if (Math.sin(t * 20) > 0) {
    g.fillStyle(col(STONE.purpleLit), 0.8);
    g.fillCircle(x + c * 12, y + s * 12, 1.6);
  }
}

/**
 * The voodoo doll's trimmings, drawn over the little copy of the victim: a straw-and-burlap
 * body, cross-stitched seams, button eyes, pins stuck in it (one per hit it has taken), and a
 * crack that widens as it nears shattering. `hpK` is 1 fresh … 0 shattered.
 */
export function drawDollTrim(
  g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, r: number, hpK: number, pins: number,
  t: number, hurt: number, alpha: number, seed: number,
): void {
  // A purple tether glow on the ground.
  g.fillStyle(col(STONE.purple), (0.18 + 0.2 * hurt) * alpha);
  g.fillEllipse(x, y + r + 4, r * 2.6, r * 0.8);
  // Straw tufts at the "hands" and "feet".
  g.lineStyle(1.2, col(STONE.straw), alpha);
  for (const [dx, dy] of [[-1, 0.2], [1, 0.2], [-0.5, 1], [0.5, 1]]) {
    const bx = x + dx * r;
    const by = y + dy * r;
    for (let i = -1; i <= 1; i++) g.lineBetween(bx, by, bx + dx * 5 + i * 1.6, by + 4 + Math.abs(i));
  }
  // Stitched seams: a cross-stitch down the middle and around.
  g.lineStyle(1.1, col(STONE.strawDark), 0.95 * alpha);
  for (let i = -2; i <= 2; i++) {
    const sy = y + i * r * 0.28;
    g.lineBetween(x - 2.2, sy - 2.2, x + 2.2, sy + 2.2);
    g.lineBetween(x - 2.2, sy + 2.2, x + 2.2, sy - 2.2);
  }
  g.lineStyle(1, col(STONE.strawDark), 0.6 * alpha);
  g.strokeCircle(x, y, r + 1);
  // Button eyes (sewn over theirs): X-stitched.
  for (const side of [-1, 1]) {
    const ex = x + side * r * 0.36;
    const ey = y - r * 0.18;
    g.fillStyle(0x16121a, alpha);
    g.fillCircle(ex, ey, r * 0.2);
    g.lineStyle(1, col(STONE.bone), 0.9 * alpha);
    g.lineBetween(ex - 1.6, ey - 1.6, ex + 1.6, ey + 1.6);
    g.lineBetween(ex - 1.6, ey + 1.6, ex + 1.6, ey - 1.6);
  }
  // Pins stuck in.
  for (let i = 0; i < Math.min(pins, 8); i++) {
    const a = rnd(seed, i) * TAU;
    const d = r * (0.2 + rnd(seed, i + 20) * 0.6);
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d;
    const pa = a - 0.9 + rnd(seed, i + 40) * 0.5;
    g.lineStyle(1.2, col(STONE.steel), alpha);
    g.lineBetween(px, py, px + Math.cos(pa) * 10, py + Math.sin(pa) * 10);
    g.fillStyle(col(i === 0 ? STONE.pinHead : STONE.purpleLit), alpha);
    g.fillCircle(px + Math.cos(pa) * 10, py + Math.sin(pa) * 10, 2);
  }
  // Cracks widen as it nears shattering.
  const crack = 1 - hpK;
  if (crack > 0.05) {
    g.lineStyle(1.3, col(STONE.purpleInk), 0.9 * alpha);
    let cx = x - r * 0.6;
    let cy = y - r * 0.7;
    const steps = 2 + Math.floor(crack * 4);
    for (let i = 0; i < steps; i++) {
      const nx = cx + r * 0.3 + rnd(seed, i + 60) * r * 0.2;
      const ny = cy + r * 0.35 * (rnd(seed, i + 70) > 0.5 ? 1 : 0.4);
      g.lineBetween(cx, cy, nx, ny);
      cx = nx;
      cy = ny;
    }
  }
  // A flash when hurt.
  if (hurt > 0) {
    g.lineStyle(2, col(STONE.purpleLit), hurt * alpha);
    g.strokeCircle(x, y, r + 4 + (1 - hurt) * 8);
  }
  // A slow-blinking glyph above it, tying it to its victim.
  glowGlyph(g, col, 5, x, y - r - 10, 8, (0.5 + 0.3 * Math.sin(t * 3)) * alpha);
}

/** The thread from a doll to its victim: a faint dotted purple line. */
export function drawDollThread(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x1: number, y1: number, x2: number, y2: number, t: number, a: number): void {
  const d = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(2, Math.floor(d / 14));
  for (let i = 0; i < n; i++) {
    const k = ((i + (t * 2) % 1) / n);
    g.fillStyle(col(STONE.purple), 0.35 * a * Math.sin(k * Math.PI));
    g.fillCircle(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, 1.6);
  }
}

/** The doll shatters: straw and shards burst out. */
export function drawDollShatter(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, k: number, seed: number): void {
  const a = 1 - k;
  for (let i = 0; i < 12; i++) {
    const ang = rnd(seed, i) * TAU;
    const d = 8 + k * (30 + rnd(seed, i + 5) * 26);
    const px = x + Math.cos(ang) * d;
    const py = y + Math.sin(ang) * d + k * k * 18;
    if (i % 3 === 0) {
      g.lineStyle(1.3, col(STONE.straw), a);
      g.lineBetween(px, py, px + Math.cos(ang + k * 4) * 6, py + Math.sin(ang + k * 4) * 6);
    } else {
      g.fillStyle(col(i % 2 ? STONE.purpleLit : STONE.strawDark), a);
      g.fillCircle(px, py, 2.2 * (1 - k * 0.5));
    }
  }
  g.lineStyle(2, col(STONE.purpleLit), a * 0.8);
  g.strokeCircle(x, y, 10 + k * 34);
}

// ── Detonation, Awaken, the Ancients ───────────────────────────────────────

/** A runestone detonates: a cursing ring of purple and flung stone. */
export function drawDetonation(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, r: number, k: number, seed: number, big: boolean): void {
  const a = 1 - k;
  const rr = r * (0.3 + 0.7 * Math.sqrt(k));
  g.fillStyle(col(STONE.purpleDeep), 0.35 * a);
  g.fillCircle(x, y, rr);
  g.fillStyle(col(big ? STONE.bolt : STONE.purpleLit), 0.6 * a * (1 - k));
  g.fillCircle(x, y, rr * 0.45);
  g.lineStyle(big ? 5 : 3.5, col(STONE.purpleLit), a);
  g.strokeCircle(x, y, rr);
  // Glyphs flung outward.
  for (let i = 0; i < 6; i++) {
    const ang = (i * TAU) / 6 + seed;
    g.lineStyle(1.6, col(STONE.purpleLit), a);
    strokeGlyph(g, i + Math.floor(seed), x + Math.cos(ang) * rr * 0.8, y + Math.sin(ang) * rr * 0.8, 10, ang);
  }
  // Stone chunks.
  for (let i = 0; i < 9; i++) {
    const ang = rnd(seed, i) * TAU;
    const d = rr * (0.5 + rnd(seed, i + 3) * 0.6);
    g.fillStyle(col(i % 2 ? STONE.rock : STONE.rockDark), a);
    g.fillRect(x + Math.cos(ang) * d - 2.5, y + Math.sin(ang) * d - 2.5 - k * 8, 5, 5);
  }
}

/** Awaken: purple stone spikes erupt in a ring around a runestone. */
export function drawAwakenSpikes(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  const up = k < 0.2 ? k / 0.2 : k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  if (up <= 0) return;
  // A glow over the reach.
  g.fillStyle(col(STONE.purple), 0.14 * up);
  g.fillCircle(x, y, r);
  g.lineStyle(1.5, col(STONE.purpleLit), 0.5 * up);
  g.strokeCircle(x, y, r);
  const n = 14;
  for (let i = 0; i < n; i++) {
    const ang = (i * TAU) / n + rnd(seed, i) * 0.3;
    const d = r * (0.35 + rnd(seed, i + 30) * 0.6);
    const bx = x + Math.cos(ang) * d;
    const by = y + Math.sin(ang) * d * 0.8;
    const len = (16 + rnd(seed, i + 50) * 20) * up;
    const lean = (rnd(seed, i + 70) - 0.5) * 0.5 + Math.cos(ang) * 0.25;
    const tx = bx + lean * len;
    const ty = by - len;
    g.fillStyle(col(STONE.purpleDeep), up);
    g.fillTriangle(bx - 5, by, bx + 5, by, tx, ty);
    g.fillStyle(col(STONE.purple), up);
    g.fillTriangle(bx - 1.5, by, bx + 5, by, tx, ty);
    g.fillStyle(col(STONE.purpleLit), up);
    g.fillCircle(tx, ty + 1, 1.2);
  }
}

/** A bolt of lightning from the top of the screen into (x, y). */
export function drawLightning(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, topY: number, k: number, seed: number): void {
  const a = k < 0.15 ? 1 : 1 - (k - 0.15) / 0.85;
  if (a <= 0) return;
  const pts: { x: number; y: number }[] = [];
  const segs = 10;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const jitter = i === 0 || i === segs ? 0 : (rnd(seed + Math.floor(k * 6), i) - 0.5) * 46;
    pts.push({ x: x + jitter, y: topY + (y - topY) * f });
  }
  for (const [w, c, al] of [[10, STONE.purple, 0.3], [4, STONE.purpleLit, 0.8], [1.6, STONE.bolt, 1]] as const) {
    g.lineStyle(w, col(c), al * a);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.strokePath();
  }
  g.fillStyle(col(STONE.bolt), 0.7 * a);
  g.fillCircle(x, y, 16 * a);
}

/** The ritual's ground mark under every runestone while the Ancients gather. */
export function drawCallMark(g: Phaser.GameObjects.Graphics, col: StoneColorFn, x: number, y: number, k: number, t: number): void {
  const r = 46 + 12 * k;
  g.lineStyle(2, col(STONE.purpleLit), 0.35 + 0.45 * k);
  g.strokeCircle(x, y, r);
  for (let i = 0; i < 5; i++) {
    const ang = -t * 2 + (i * TAU) / 5;
    g.lineStyle(1.3, col(STONE.purpleLit), 0.6 + 0.4 * k);
    strokeGlyph(g, i + 3, x + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.5, 7, ang);
  }
}

/**
 * Screen-space glyphs: faint for a curse (a few fading in and out across the screen), dense for
 * the Call of the Ancients (the whole screen written over). `w`/`h` are the logical screen.
 */
export function drawScreenGlyphs(g: Phaser.GameObjects.Graphics, col: StoneColorFn, w: number, h: number, t: number, a: number, dense: boolean): void {
  const n = dense ? 70 : 14;
  for (let i = 0; i < n; i++) {
    const phase = rnd(i, 1) * TAU;
    const fade = dense ? 0.55 + 0.45 * Math.sin(t * 2 + phase) : Math.max(0, Math.sin(t * 0.9 + phase));
    if (fade <= 0.02) continue;
    const gx = rnd(i, 2) * w;
    const gy = rnd(i, 3) * h + Math.sin(t * 0.6 + phase) * 6;
    const size = dense ? 24 + rnd(i, 4) * 46 : 20 + rnd(i, 4) * 30;
    const al = (dense ? 0.55 : 0.2) * fade * a;
    g.lineStyle(size * 0.18, col(STONE.purple), 0.35 * al);
    strokeGlyph(g, i, gx, gy, size, (rnd(i, 5) - 0.5) * 0.5);
    g.lineStyle(Math.max(1.2, size * 0.06), col(STONE.purpleLit), al);
    strokeGlyph(g, i, gx, gy, size, (rnd(i, 5) - 0.5) * 0.5);
  }
  if (dense) {
    // A dark purple vignette closing in.
    g.fillStyle(col(STONE.purpleInk), 0.28 * a);
    g.fillRect(0, 0, w, h * 0.12);
    g.fillRect(0, h * 0.88, w, h * 0.12);
    g.fillRect(0, 0, w * 0.08, h);
    g.fillRect(w * 0.92, 0, w * 0.08, h);
  }
}

/** The Ancients: tall hooded shadows standing at the edges of the arena while they gather. */
export function drawAncients(g: Phaser.GameObjects.Graphics, col: StoneColorFn, w: number, h: number, t: number, a: number): void {
  g.fillStyle(0x000000, 0.25 * a);
  g.fillRect(0, 0, w, h);
  const figures = 7;
  for (let i = 0; i < figures; i++) {
    const fx = (i + 0.5) * (w / figures) + Math.sin(t * 0.7 + i) * 10;
    const tall = h * (0.55 + rnd(i, 9) * 0.25);
    const base = h + 10;
    const top = base - tall;
    const wide = 70 + rnd(i, 7) * 40;
    const sway = Math.sin(t * 0.8 + i * 1.3) * 8;
    g.fillStyle(0x07020f, 0.55 * a);
    g.beginPath();
    g.moveTo(fx - wide / 2, base);
    g.lineTo(fx - wide * 0.3 + sway, top + tall * 0.25);
    g.lineTo(fx + sway, top);
    g.lineTo(fx + wide * 0.3 + sway, top + tall * 0.25);
    g.lineTo(fx + wide / 2, base);
    g.closePath();
    g.fillPath();
    // Two dim purple eyes under each hood.
    const ey = top + tall * 0.16;
    g.fillStyle(col(STONE.purpleLit), (0.4 + 0.3 * Math.sin(t * 3 + i)) * a);
    g.fillCircle(fx + sway - 6, ey, 2.4);
    g.fillCircle(fx + sway + 6, ey, 2.4);
  }
}
