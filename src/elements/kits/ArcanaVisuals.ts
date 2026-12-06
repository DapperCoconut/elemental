import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, easeOut } from './ElementVisuals';

/**
 * Magic (element id `arcana`) — a wizard in a tall starry hat, a little wand in one hand. Everything
 * that is Magic's own lives here: the rig, the wisp the familiar fades into, mana orbs, the two circle
 * menus, the Spellbook and Side-Spell art, and the five realms Teleportation paints over the arena.
 *
 * The familiar itself is NOT drawn here: it wears the real element's rig (`makeElementAvatar`) at ¾
 * size, and its attacks use the real elements' textures and Fx painters (see `ArcanaFamiliar`).
 */

export type ArcanaColorFn = ColorFn;
type G = Phaser.GameObjects.Graphics;

export const AR = {
  night: 0x140a2a,
  deep: 0x2a1650,
  robe: 0x4a2a8a,
  violet: 0x7a4ad0,
  lilac: 0xb08cff,
  mist: 0xdcccff,
  star: 0xffe27a,
  starLit: 0xfff6c8,
  gold: 0xe8b84a,
  wand: 0x5a3a22,
  wandLit: 0x8a5a34,
  mana: 0xa66bff,
  manaCore: 0xf2e6ff,
  white: 0xffffff,
  shadow: 0x000000,
  // The five schools, for the circle menus.
  fire: 0xff6a1a,
  water: 0x2a9ce8,
  life: 0x52c444,
  air: 0xaad8ff,
  earth: 0xa8865a,
};

export const SCHOOLS = ['fire', 'water', 'life', 'air', 'earth'] as const;
export type School = typeof SCHOOLS[number];
export const SCHOOL_EMOJI: Record<School, string> = { fire: '🔥', water: '💧', life: '🌿', air: '🌪️', earth: '🪨' };
export const SCHOOL_COLOR: Record<School, number> = { fire: AR.fire, water: AR.water, life: AR.life, air: AR.air, earth: AR.earth };

const ARCANA_AVATAR: AvatarSpec = {
  hands: [
    { r: 8, color: AR.mana, alpha: 0.22 },
    { r: 6, color: AR.deep, alpha: 1 },
    { r: 4.6, color: AR.violet, alpha: 1, ox: -0.4, oy: -0.4 },
    { r: 1.6, color: AR.mist, alpha: 0.9, ox: -1.5, oy: -1.7 },
  ],
  eyeWhite: 0xfff8ff,
  eyePupil: 0x1a0d30,
};

/** A five-point star, centred at (x, y). */
export function star(g: G, x: number, y: number, r: number, rot = -Math.PI / 2): void {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = rot + (i / 10) * TAU;
    pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
  }
  g.fillPoints(pts, true);
}

/** A rune: a small glyph of arcs and ticks, re-used for motes and circles. */
function rune(g: G, x: number, y: number, r: number, k: number): void {
  g.beginPath();
  g.arc(x, y, r, k, k + Math.PI * 1.2);
  g.strokePath();
  g.lineBetween(x + Math.cos(k) * r, y + Math.sin(k) * r, x, y);
}

// ── The wizard ──────────────────────────────────────────────────────────────

export class ArcanaAvatar extends BaseAvatar {
  /** 0…1 cast flare, decays on its own. */
  flare = 0;
  /** The school the wand tip burns with. */
  school: School = 'fire';
  /** 0…1 while meditating: the wizard floats, eyes shut. */
  calm = 0;

  constructor(scene: Phaser.Scene, tint: ArcanaColorFn, depth = 6) {
    super(scene, tint, depth, ARCANA_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 320);
    this.eyesShut = this.calm > 0.5;
    super.update(delta, x, y - this.calm * 5, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (glow) => { glow.setRadius(on ? 12 : 8); glow.setFillStyle(this.tint(on ? AR.star : AR.mana), on ? 0.35 : 0.22); });
    this.forEachHandLayer(2, (shell) => shell.setFillStyle(this.tint(on ? AR.lilac : AR.violet), 1));
  }

  protected drawGlow(g: G, x: number, y: number, a: number, alpha: number): void {
    const col = this.tint;
    g.fillStyle(col(AR.shadow), 0.3 * alpha);
    g.fillEllipse(x, y + 21 + this.calm * 5, 42 - this.calm * 8, 9);
    const glow = Math.max(this.flare, this.calm * 0.7);
    g.fillStyle(col(SCHOOL_COLOR[this.school]), (0.08 + 0.16 * glow) * a);
    g.fillCircle(x, y, 28 + 4 * glow);
    if (this.mastered) {
      // Mastery: a turning rune circle on the floor.
      g.lineStyle(1.6, col(AR.star), 0.55 * alpha);
      g.strokeEllipse(x, y + 18, 70, 22);
      for (let i = 0; i < 6; i++) {
        const p = this.t * 0.7 + (i / 6) * TAU;
        g.lineStyle(1.2, col(AR.starLit), 0.6 * alpha);
        rune(g, x + Math.cos(p) * 35, y + 18 + Math.sin(p) * 11, 3, p);
      }
    }
  }

  protected drawBody(g: G, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // A sprinkle of tiny stars across the robe-dark orb.
    g.fillStyle(col(AR.star), 0.7 * alpha);
    star(g, x - 10, y + 9, 1.8, this.t * 0.5);
    star(g, x + 11, y + 6, 1.4, -this.t * 0.4);
    star(g, x + 3, y + 15, 1.2, this.t);
    // The collar clasp: a little gold moon.
    g.fillStyle(col(AR.gold), alpha);
    g.fillCircle(x, y + 5, 2.6);
    g.fillStyle(col(AR.robe), alpha);
    g.fillCircle(x + 1.2, y + 4.4, 2.1);
  }

  protected drawExtras(g: G, x: number, y: number, a: number, alpha: number): void {
    const col = this.tint;
    const m = this.mastered;
    // The hat: a wide brim and a tall crooked cone with a star band.
    const by = y - 15;
    g.fillStyle(col(AR.night), alpha);
    g.fillEllipse(x, by, 40, 10);
    g.fillStyle(col(AR.robe), alpha);
    g.fillEllipse(x, by - 1, 36, 7);
    const sway = Math.sin(this.t * 1.6) * 3;
    const tipX = x + 9 + sway, tipY = by - 30;
    g.fillStyle(col(AR.deep), alpha);
    g.fillTriangle(x - 13, by - 1, x + 13, by - 1, tipX, tipY);
    g.fillStyle(col(AR.robe), alpha);
    g.fillTriangle(x - 9, by - 2, x + 10, by - 2, tipX - 1, tipY + 4);
    // Band.
    g.fillStyle(col(m ? AR.gold : AR.violet), alpha);
    g.fillRect(x - 12, by - 6, 24, 3.4);
    g.fillStyle(col(AR.star), alpha);
    star(g, x, by - 4.3, 2.4);
    // Stars on the cone.
    g.fillStyle(col(AR.starLit), 0.85 * alpha);
    star(g, x - 3 + sway * 0.3, by - 14, 1.7, this.t);
    star(g, x + 5 + sway * 0.6, by - 21, 1.3, -this.t);
    // Tip ornament — a mastered hat ends in a burning star.
    g.fillStyle(col(m ? AR.star : AR.lilac), alpha);
    if (m) star(g, tipX, tipY, 4.2 + Math.sin(this.t * 5) * 0.6, this.t);
    else g.fillCircle(tipX, tipY, 2.4);
    // Wand in the right hand, its tip lit with the selected school.
    const h = this.handPos(1);
    const wa = this.facing;
    const wx = h.x + Math.cos(wa) * 13, wy = h.y + Math.sin(wa) * 13;
    g.lineStyle(2.6, col(AR.wand), alpha);
    g.lineBetween(h.x, h.y, wx, wy);
    g.lineStyle(1, col(AR.wandLit), alpha);
    g.lineBetween(h.x, h.y, wx, wy);
    const sc = SCHOOL_COLOR[this.school];
    g.fillStyle(col(sc), (0.35 + 0.4 * this.flare) * a);
    g.fillCircle(wx, wy, 5 + 3 * this.flare);
    g.fillStyle(col(AR.white), 0.9 * alpha);
    g.fillCircle(wx, wy, 1.8);
    if (m) {
      // Orbiting motes only the mastered wizard has.
      for (let i = 0; i < 3; i++) {
        const p = this.t * 1.8 + (i / 3) * TAU;
        g.fillStyle(col(AR.star), 0.85 * alpha);
        star(g, x + Math.cos(p) * 30, y - 2 + Math.sin(p) * 12, 2.4, p);
      }
    }
  }
}

// ── Wisp, mana, menus ─────────────────────────────────────────────────────

/** The familiar's wisp: a little purple flame-ghost with a tail and two dot eyes. */
export function drawWisp(g: G, col: ArcanaColorFn, x: number, y: number, t: number, dir: number, alpha: number, dim = 1): void {
  const bob = Math.sin(t * 3) * 3;
  const cy = y + bob;
  // Tail streaming back.
  for (let i = 5; i >= 1; i--) {
    const k = i / 5;
    const tx = x - Math.cos(dir) * k * 18 + Math.sin(t * 6 + i) * 2;
    const ty = cy - Math.sin(dir) * k * 18 + k * 4;
    g.fillStyle(col(AR.mana), alpha * 0.25 * (1 - k * 0.6) * dim);
    g.fillCircle(tx, ty, 7 * (1 - k * 0.6));
  }
  g.fillStyle(col(AR.mana), alpha * 0.28 * dim);
  g.fillCircle(x, cy, 14);
  g.fillStyle(col(AR.lilac), alpha * 0.75 * dim);
  g.fillCircle(x, cy, 8.5);
  g.fillStyle(col(AR.manaCore), alpha * 0.95 * dim);
  g.fillCircle(x - 1.5, cy - 1.5, 4.6);
  g.fillStyle(col(AR.night), alpha * dim);
  g.fillCircle(x - 2.4 + Math.cos(dir) * 1.2, cy - 1, 1.1);
  g.fillCircle(x + 2.4 + Math.cos(dir) * 1.2, cy - 1, 1.1);
}

export function drawManaOrb(g: G, col: ArcanaColorFn, x: number, y: number, t: number, seed: number, alpha: number): void {
  const p = 0.8 + 0.2 * Math.sin(t * 6 + seed);
  g.fillStyle(col(AR.mana), alpha * 0.25);
  g.fillCircle(x, y, 13 * p);
  g.fillStyle(col(AR.mana), alpha * 0.85);
  g.fillCircle(x, y, 6.5);
  g.fillStyle(col(AR.manaCore), alpha);
  g.fillCircle(x - 1.4, y - 1.4, 2.6);
  g.lineStyle(1, col(AR.lilac), alpha * 0.7);
  rune(g, x, y, 9.5, t * 2 + seed);
}

/** A circle menu of the five schools around (x, y); `hover` is the slice under the cursor (-1 none). */
export function drawRadial(
  g: G, x: number, y: number, k: number, hover: number, current: number, title: 'crux' | 'side', t: number,
): void {
  const R = 74 * easeOut(k);
  const r0 = 22 * easeOut(k);
  g.fillStyle(AR.night, 0.55 * k);
  g.fillCircle(x, y, R + 6);
  for (let i = 0; i < SCHOOLS.length; i++) {
    const a0 = -Math.PI / 2 + (i - 0.5) * (TAU / 5) + 0.04;
    const a1 = a0 + TAU / 5 - 0.08;
    const c = SCHOOL_COLOR[SCHOOLS[i]];
    const on = i === hover;
    g.fillStyle(c, (on ? 0.75 : i === current ? 0.42 : 0.24) * k);
    g.beginPath();
    g.arc(x, y, on ? R + 5 : R, a0, a1, false);
    g.arc(x, y, r0, a1, a0, true);
    g.closePath();
    g.fillPath();
    g.lineStyle(on ? 2.4 : 1.2, on ? AR.white : AR.lilac, 0.8 * k);
    g.beginPath();
    g.arc(x, y, on ? R + 5 : R, a0, a1, false);
    g.strokePath();
  }
  g.lineStyle(1.5, title === 'side' ? AR.star : AR.lilac, 0.8 * k);
  g.strokeCircle(x, y, r0);
  for (let i = 0; i < 5; i++) {
    const p = t * (title === 'side' ? -1.2 : 1) + (i / 5) * TAU;
    g.fillStyle(title === 'side' ? AR.star : AR.mist, 0.8 * k);
    g.fillCircle(x + Math.cos(p) * (r0 - 6), y + Math.sin(p) * (r0 - 6), 1.6);
  }
}

/** The direction of slice `i` on a radial, for laying its label. */
export function radialSliceAngle(i: number): number { return -Math.PI / 2 + i * (TAU / 5); }

// ── Spellbook (E) art ─────────────────────────────────────────────────────

/** Phoenix wings, spread wide behind a dashing caster facing `ang`. */
export function drawPhoenixWings(g: G, x: number, y: number, ang: number, span: number, t: number, alpha: number): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const nx = -s, ny = c;
  for (const side of [-1, 1]) {
    for (let f = 0; f < 6; f++) {
      const k = f / 5;
      const flap = Math.sin(t * 22 + f * 0.4) * 0.12;
      const rootX = x - c * 6 + nx * side * 8;
      const rootY = y - s * 6 + ny * side * 8;
      const reach = span * (0.55 + 0.45 * Math.sin((k * 0.9 + 0.1) * Math.PI));
      const back = (0.25 + k * 0.9 + flap);
      const tx = rootX + nx * side * reach * Math.cos(back * 0.6) - c * reach * Math.sin(back) * 0.7;
      const ty = rootY + ny * side * reach * Math.cos(back * 0.6) - s * reach * Math.sin(back) * 0.7;
      g.fillStyle(f < 2 ? 0xffdd33 : f < 4 ? 0xff8800 : 0xcc1100, alpha * (0.85 - k * 0.3));
      const w = 7 - k * 3;
      g.fillTriangle(rootX + c * w, rootY + s * w, rootX - c * w, rootY - s * w, tx, ty);
      g.fillStyle(0xffff99, alpha * 0.55);
      g.fillCircle(tx, ty, 2.4);
    }
  }
  g.fillStyle(0xffdd33, alpha * 0.25);
  g.fillCircle(x, y, 30);
}

/** Rescue Beam: a green hitscan line, braided with a lighter strand. */
export function drawRescueBeam(g: G, x0: number, y0: number, x1: number, y1: number, t: number, alpha: number, onFamiliar: boolean): void {
  g.lineStyle(14, 0x44ff88, alpha * 0.18);
  g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(6, 0x5ec44a, alpha * 0.75);
  g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(2, 0xe8ffd0, alpha);
  g.lineBetween(x0, y0, x1, y1);
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const n = Math.max(2, Math.floor(len / 30));
  for (let i = 0; i < n; i++) {
    const u = ((i / n) + t * 1.4) % 1;
    const w = Math.sin(u * TAU * 2 + t * 8) * 5;
    g.fillStyle(0xc8f59a, alpha * 0.9);
    g.fillCircle(x0 + Math.cos(ang) * len * u - Math.sin(ang) * w, y0 + Math.sin(ang) * len * u + Math.cos(ang) * w, 1.8);
  }
  if (onFamiliar) {
    g.fillStyle(0x88ffcc, alpha * 0.35);
    g.fillCircle(x1, y1, 18 + Math.sin(t * 10) * 3);
  }
}

/** The Spellbook's air tornado (and the side "puff"): stacked wind ellipses leaning with travel. */
export function drawSpellTornado(g: G, x: number, y: number, r: number, t: number, alpha: number, captured: boolean): void {
  g.fillStyle(0x24303c, alpha * 0.3);
  g.fillEllipse(x, y + r * 0.35, r * 2.1, r * 0.6);
  for (let i = 0; i < 7; i++) {
    const k = i / 6;
    const ry = y + r * 0.25 - k * r * 1.9;
    const rw = r * (0.35 + k * 1.15);
    const wob = Math.sin(t * 7 + i) * r * 0.12 * k;
    g.lineStyle(2.6 - k, i % 2 ? 0xe4f2ff : 0xaaddff, alpha * (0.85 - k * 0.3));
    g.strokeEllipse(x + wob, ry, rw * 2, rw * 0.5);
  }
  for (let i = 0; i < 6; i++) {
    const p = t * 9 + i * 1.05;
    const h = ((t * 1.3 + i / 6) % 1);
    g.fillStyle(captured ? 0xffe27a : 0xffffff, alpha * 0.7 * (1 - h));
    g.fillCircle(x + Math.cos(p) * r * (0.4 + h), y + r * 0.2 - h * r * 1.8, 2);
  }
}

// ── Side-Spell (R) art: small, round, harmless-looking ──────────────────────

export function drawBubble(g: G, x: number, y: number, r: number, t: number, alpha: number): void {
  g.fillStyle(0x88ddff, alpha * 0.22);
  g.fillCircle(x, y, r);
  g.lineStyle(1.4, 0xbbeeff, alpha * 0.9);
  g.strokeCircle(x, y, r);
  g.fillStyle(0xffffff, alpha * 0.85);
  g.fillEllipse(x - r * 0.35, y - r * 0.4 + Math.sin(t * 4) * 0.5, r * 0.45, r * 0.26);
}

export function drawPebble(g: G, x: number, y: number, r: number, spin: number, alpha: number): void {
  g.fillStyle(0x342b20, alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(0x887755, alpha);
  g.fillCircle(x - r * 0.12, y - r * 0.15, r * 0.78);
  g.fillStyle(0xccaa66, alpha * 0.8);
  g.fillCircle(x - r * 0.3 + Math.cos(spin) * r * 0.1, y - r * 0.35, r * 0.28);
}

export function drawEmber(g: G, x: number, y: number, r: number, t: number, alpha: number): void {
  g.fillStyle(0xff8800, alpha * 0.3);
  g.fillCircle(x, y, r * 1.8);
  g.fillStyle(0xffaa44, alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(0xffffcc, alpha);
  g.fillCircle(x - r * 0.25, y - r * 0.25, r * 0.45 + Math.sin(t * 20) * 0.3);
}

export function drawSprout(g: G, x: number, y: number, k: number, alpha: number): void {
  const h = 12 * easeOut(Math.min(1, k * 2));
  g.lineStyle(2, 0x44aa3a, alpha);
  g.lineBetween(x, y, x, y - h);
  g.fillStyle(0x8fdd5a, alpha);
  g.fillEllipse(x - 4, y - h + 1, 8, 4);
  g.fillEllipse(x + 4, y - h - 1, 8, 4);
  g.fillStyle(0xe8ffd0, alpha * (1 - k));
  g.fillCircle(x, y - h, 14 * k);
}

// ── Realm critters & hazards ────────────────────────────────────────────────

/** A piranha (critter body plan): a round orb body, a fin, a tail, big eyes and a toothy grin. */
export function drawPiranha(g: G, x: number, y: number, ang: number, t: number, alpha: number): void {
  const r = 8;
  const c = Math.cos(ang), s = Math.sin(ang);
  const wag = Math.sin(t * 18) * 0.5;
  const tx = x - c * r * 1.1, ty = y - s * r * 1.1;
  g.fillStyle(0xcc3344, alpha);
  g.fillTriangle(tx, ty, tx - Math.cos(ang + 0.6 + wag) * 9, ty - Math.sin(ang + 0.6 + wag) * 9,
    tx - Math.cos(ang - 0.6 + wag) * 9, ty - Math.sin(ang - 0.6 + wag) * 9);
  drawCritterOrb(g, x, y, r, 0x5a7a9a, alpha);
  g.fillStyle(0xcc3344, alpha);
  g.fillEllipse(x + c * 2, y + s * 2 + 3, r * 1.2, r * 0.7);
  drawCritterBall(g, x - s * r * 0.8, y + c * r * 0.8, 2.6, 0x5a7a9a, alpha);
  drawCritterEyes(g, x, y, r, ang, alpha, { brow: 1 });
  g.fillStyle(0xffffff, alpha);
  for (let i = -1; i <= 1; i++) g.fillTriangle(x + c * 6 + -s * i * 2.4, y + s * 6 + c * i * 2.4 + 2, x + c * 6 + -s * (i + 0.5) * 2.4, y + s * 6 + c * (i + 0.5) * 2.4 + 2, x + c * 4 + -s * i * 2.4, y + s * 4 + c * i * 2.4 + 4);
  drawCritterGlint(g, x, y, r, alpha);
}

/** Algae fronds hanging off a dehydrated victim: a soft green fuzz ring and swaying strands. */
export function drawAlgae(g: G, x: number, y: number, r: number, t: number, alpha: number): void {
  g.fillStyle(0x3a8a3a, alpha * 0.22);
  g.fillCircle(x, y, r);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + Math.sin(t * 2 + i) * 0.15;
    const x0 = x + Math.cos(a) * (r - 14), y0 = y + Math.sin(a) * (r - 14);
    const x1 = x + Math.cos(a) * r + Math.sin(t * 3 + i) * 3, y1 = y + Math.sin(a) * r + 4;
    g.lineStyle(2.2, i % 2 ? 0x2d6b28 : 0x5ec44a, alpha * 0.8);
    g.lineBetween(x0, y0, x1, y1);
  }
}

/** A thirst meter: little salt crystals over the victim's head, filling as they dry out. */
export function drawThirst(g: G, x: number, y: number, k: number, alpha: number): void {
  g.fillStyle(0x000000, alpha * 0.4);
  g.fillRoundedRect(x - 15, y - 3, 30, 6, 3);
  g.fillStyle(0xf2f2e8, alpha * 0.95);
  g.fillRoundedRect(x - 14, y - 2, 28 * k, 4, 2);
}

export function drawVineGrab(g: G, x: number, y: number, k: number, t: number, alpha: number, gripping: boolean): void {
  const r = gripping ? 26 : 40 * (1 - k) + 22;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t * (gripping ? 0.3 : 1.5);
    const x0 = x + Math.cos(a) * (r + 18), y0 = y + Math.sin(a) * (r + 18) * 0.7;
    const x1 = x + Math.cos(a + 0.7) * r * 0.6, y1 = y + Math.sin(a + 0.7) * r * 0.45;
    g.lineStyle(4, 0x2d6b28, alpha);
    g.lineBetween(x0, y0, x1, y1);
    g.lineStyle(1.6, 0x8fdd5a, alpha);
    g.lineBetween(x0, y0, x1, y1);
    g.fillStyle(0x5ec44a, alpha);
    g.fillEllipse((x0 + x1) / 2, (y0 + y1) / 2 - 2, 6, 3);
  }
}

export function drawStalagmiteWarn(g: G, x: number, y: number, k: number, alpha: number): void {
  g.fillStyle(0x000000, alpha * (0.15 + 0.35 * k));
  g.fillEllipse(x, y + 4, 30 + 14 * k, 10 + 5 * k);
  g.lineStyle(1.2, 0xccaa66, alpha * 0.6 * k);
  g.strokeEllipse(x, y + 4, 44, 15);
}

export function drawStalagmite(g: G, x: number, y: number, drop: number, alpha: number): void {
  const yy = y - (1 - drop) * 220;
  g.fillStyle(0x342b20, alpha);
  g.fillTriangle(x - 9, yy - 34, x + 9, yy - 34, x, yy + 4);
  g.fillStyle(0x6d5c45, alpha);
  g.fillTriangle(x - 5, yy - 34, x + 6, yy - 34, x + 1, yy - 2);
  g.fillStyle(0xa8e8ff, alpha * 0.8);
  g.fillTriangle(x + 2, yy - 30, x + 6, yy - 30, x + 3, yy - 18);
}

export function drawMoltenRock(g: G, x: number, y: number, r: number, t: number, alpha: number): void {
  g.fillStyle(0xff5a0f, alpha * 0.3);
  g.fillCircle(x, y, r * 1.7);
  g.fillStyle(0x342b20, alpha);
  g.fillCircle(x, y, r);
  g.lineStyle(1.5, 0xff8a2a, alpha);
  g.lineBetween(x - r * 0.6, y - r * 0.1, x + r * 0.2, y + r * 0.4);
  g.lineBetween(x + r * 0.1, y - r * 0.6, x + r * 0.5, y + r * 0.1 + Math.sin(t * 10) * 0.5);
}

/** The desert's standing tornado: a tall swaying funnel of sand-tinted wind. */
export function drawDesertTornado(g: G, x: number, y: number, r: number, t: number, alpha: number): void {
  g.fillStyle(0x6a4a26, alpha * 0.25);
  g.fillEllipse(x, y + 10, r * 2.4, r * 0.7);
  for (let i = 0; i < 10; i++) {
    const k = i / 9;
    const sway = Math.sin(t * 1.4 + k * 2) * r * 0.5 * k;
    const ry = y + 8 - k * r * 3;
    const rw = r * (0.3 + k * 1.1);
    g.lineStyle(3 - k * 1.4, i % 2 ? 0xe8d2a0 : 0xc8a46a, alpha * (0.9 - k * 0.35));
    g.strokeEllipse(x + sway, ry, rw * 2, rw * 0.45);
  }
  for (let i = 0; i < 8; i++) {
    const h = (t * 0.9 + i / 8) % 1;
    const p = t * 6 + i * 0.8;
    g.fillStyle(0xf4e2b0, alpha * 0.8 * (1 - h));
    g.fillCircle(x + Math.cos(p) * r * (0.3 + h * 1.1) + Math.sin(t * 1.4 + h * 2) * r * 0.5 * h, y + 6 - h * r * 3, 1.8);
  }
}

// ── Realm bakes (drawn once into a RenderTexture) ───────────────────────────

export interface Rect { x: number; y: number; w: number; h: number }
export type Pt = { x: number; y: number };

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** Volcano realm ground: scorched rock, the cone at (vx, vy), and lava rivers along `trails`. */
export function bakeVolcano(g: G, b: Rect, vx: number, vy: number, trails: Pt[][], seed: number): void {
  const r = rng(seed);
  g.fillStyle(0x2a1a14, 1);
  g.fillRect(b.x, b.y, b.w, b.h);
  for (let i = 0; i < 70; i++) {
    g.fillStyle(r() < 0.5 ? 0x3a2418 : 0x1c120c, 0.7);
    g.fillEllipse(b.x + r() * b.w, b.y + r() * b.h, 20 + r() * 60, 8 + r() * 24);
  }
  for (const tr of trails) {
    for (const [w, c, a] of [[30, 0x991100, 0.9], [20, 0xff5a0f, 1], [9, 0xffaa33, 1], [3, 0xffee88, 0.9]] as const) {
      g.lineStyle(w, c, a);
      g.beginPath();
      tr.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
      g.strokePath();
      for (const p of tr) { g.fillStyle(c, a); g.fillCircle(p.x, p.y, w / 2); }
    }
  }
  // The cone.
  g.fillStyle(0x1a0e08, 1);
  g.fillEllipse(vx, vy + 12, 170, 70);
  g.fillStyle(0x3a2418, 1);
  g.fillTriangle(vx - 80, vy + 18, vx + 80, vy + 18, vx, vy - 50);
  g.fillStyle(0x4a3020, 1);
  g.fillTriangle(vx - 50, vy + 14, vx + 30, vy + 14, vx - 4, vy - 46);
  g.fillStyle(0xff5a0f, 1);
  g.fillEllipse(vx, vy - 46, 34, 12);
  g.fillStyle(0xffdd66, 1);
  g.fillEllipse(vx, vy - 47, 20, 6);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.35;
    g.lineStyle(4, 0xff5a0f, 0.9);
    g.lineBetween(vx + Math.cos(a) * 12, vy - 44, vx + Math.cos(a) * 60, vy + 14);
  }
}

/** Ocean realm: deep water, swell lines, foam at the rim. */
export function bakeOcean(g: G, b: Rect, seed: number): void {
  const r = rng(seed);
  g.fillStyle(0x00305e, 1);
  g.fillRect(b.x, b.y, b.w, b.h);
  for (let i = 0; i < 6; i++) {
    g.fillStyle(i % 2 ? 0x00468c : 0x003a74, 0.5);
    g.fillEllipse(b.x + r() * b.w, b.y + r() * b.h, 200 + r() * 260, 80 + r() * 120);
  }
  for (let i = 0; i < 46; i++) {
    const x = b.x + r() * b.w, y = b.y + r() * b.h, w = 20 + r() * 40;
    g.lineStyle(2, 0x55ccff, 0.35);
    g.beginPath();
    g.arc(x, y, w, Math.PI * 1.15, Math.PI * 1.85);
    g.strokePath();
  }
  g.lineStyle(10, 0xbbeeff, 0.35);
  g.strokeRect(b.x + 5, b.y + 5, b.w - 10, b.h - 10);
}

/** Jungle realm: dark undergrowth, trunks and fronds packed round the edges. */
export function bakeJungle(g: G, b: Rect, seed: number): void {
  const r = rng(seed);
  g.fillStyle(0x16300f, 1);
  g.fillRect(b.x, b.y, b.w, b.h);
  for (let i = 0; i < 60; i++) {
    g.fillStyle(r() < 0.5 ? 0x1d4718 : 0x2d6b28, 0.55);
    g.fillEllipse(b.x + r() * b.w, b.y + r() * b.h, 30 + r() * 70, 16 + r() * 30);
  }
  // Trunks and fronds along the border.
  const per = 2 * (b.w + b.h);
  for (let d = 0; d < per; d += 46 + r() * 30) {
    let x: number, y: number;
    if (d < b.w) { x = b.x + d; y = b.y + 6; } else if (d < b.w + b.h) { x = b.x + b.w - 6; y = b.y + d - b.w; } else if (d < 2 * b.w + b.h) { x = b.x + b.w - (d - b.w - b.h); y = b.y + b.h - 6; } else { x = b.x + 6; y = b.y + b.h - (d - 2 * b.w - b.h); }
    g.fillStyle(0x6b4a2a, 1);
    g.fillCircle(x, y, 9 + r() * 6);
    for (let k = 0; k < 6; k++) {
      const a = r() * TAU;
      const l = 26 + r() * 22;
      g.fillStyle(k % 2 ? 0x44aa3a : 0x2d6b28, 0.95);
      g.fillEllipse(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, l, l * 0.38);
    }
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle([0xdd3366, 0xffcc22, 0xff88aa][i % 3], 0.8);
    g.fillCircle(b.x + 40 + r() * (b.w - 80), b.y + 40 + r() * (b.h - 80), 2.4);
  }
}

/** Desert realm: dune bands and ripples. */
export function bakeDesert(g: G, b: Rect, seed: number): void {
  const r = rng(seed);
  g.fillStyle(0xc8a46a, 1);
  g.fillRect(b.x, b.y, b.w, b.h);
  for (let i = 0; i < 9; i++) {
    g.fillStyle(i % 2 ? 0xd8b880 : 0xb48a52, 0.6);
    g.fillEllipse(b.x + r() * b.w, b.y + r() * b.h, 260 + r() * 260, 60 + r() * 60);
  }
  for (let i = 0; i < 70; i++) {
    const x = b.x + r() * b.w, y = b.y + r() * b.h;
    g.lineStyle(1.4, 0x9a7444, 0.45);
    g.beginPath();
    g.arc(x, y, 14 + r() * 18, Math.PI * 1.2, Math.PI * 1.8);
    g.strokePath();
  }
  for (let i = 0; i < 5; i++) {
    const x = b.x + 30 + r() * (b.w - 60), y = b.y + 30 + r() * (b.h - 60);
    g.fillStyle(0x6a8a3a, 1);
    g.fillRoundedRect(x - 4, y - 18, 8, 22, 4);
    g.fillRoundedRect(x - 12, y - 10, 6, 10, 3);
    g.fillRoundedRect(x + 6, y - 14, 6, 10, 3);
  }
}

/** Cave realm: dark floor, crystals, and jagged mountain walls over the `inner` rect's margin. */
export function bakeCave(g: G, b: Rect, inner: Rect, seed: number): void {
  const r = rng(seed);
  g.fillStyle(0x221a12, 1);
  g.fillRect(b.x, b.y, b.w, b.h);
  for (let i = 0; i < 50; i++) {
    g.fillStyle(r() < 0.5 ? 0x2e241a : 0x1a140e, 0.8);
    g.fillEllipse(inner.x + r() * inner.w, inner.y + r() * inner.h, 30 + r() * 50, 14 + r() * 20);
  }
  for (let i = 0; i < 18; i++) {
    const x = inner.x + r() * inner.w, y = inner.y + r() * inner.h;
    g.fillStyle(r() < 0.5 ? 0x66ccff : 0xcc88ff, 0.55);
    g.fillTriangle(x - 3, y, x + 3, y, x, y - 8);
  }
  // Mountain walls: jagged peaks filling the margin between b and inner.
  const peaks = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number, depth: number): void => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(3, Math.floor(len / 34));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * u;
      const h = depth * (0.8 + r() * 0.7);
      const w = 30 + r() * 26;
      const tx = px + nx * h, ty = py + ny * h;
      const ox = (x1 - x0) / len * w / 2, oy = (y1 - y0) / len * w / 2;
      g.fillStyle(0x342b20, 1);
      g.fillTriangle(px - ox - nx * 30, py - oy - ny * 30, px + ox - nx * 30, py + oy - ny * 30, tx, ty);
      g.fillStyle(0x5b4c39, 1);
      g.fillTriangle(px - ox * 0.5 - nx * 20, py - oy * 0.5 - ny * 20, px + ox * 0.2 - nx * 20, py + oy * 0.2 - ny * 20, tx, ty);
      g.fillStyle(0xe3d2a8, 0.5);
      g.fillCircle(tx, ty, 2);
    }
  };
  g.fillStyle(0x1c1409, 1);
  g.fillRect(b.x, b.y, b.w, inner.y - b.y);
  g.fillRect(b.x, inner.y + inner.h, b.w, b.y + b.h - inner.y - inner.h);
  g.fillRect(b.x, b.y, inner.x - b.x, b.h);
  g.fillRect(inner.x + inner.w, b.y, b.x + b.w - inner.x - inner.w, b.h);
  peaks(b.x, inner.y - 10, b.x + b.w, inner.y - 10, 0, 1, 22);
  peaks(b.x, inner.y + inner.h + 10, b.x + b.w, inner.y + inner.h + 10, 0, -1, 22);
  peaks(inner.x - 10, b.y, inner.x - 10, b.y + b.h, 1, 0, 22);
  peaks(inner.x + inner.w + 10, b.y, inner.x + inner.w + 10, b.y + b.h, -1, 0, 22);
  g.lineStyle(2, 0x887755, 0.6);
  g.strokeRect(inner.x, inner.y, inner.w, inner.h);
}
