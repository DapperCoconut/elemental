import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Passion's art: the pink gentleman rig, and every Graphics painter `RomanceKit` calls each frame
 * — the heart-barrelled pistol, Love Bite hearts and their bullseye bursts, the blush tiers of the
 * Vulnerable passive, kisses and the hearts they throw off, the fedora held up for a make-out, the
 * box of chocolates (truffles in paper cups, lobbed) and the goo they leave, and the dating-sim
 * frame. Nothing here owns state beyond the rig.
 */

export type RomanceColorFn = ColorFn;

/** Palette. Run every colour through the owner's `RomanceColorFn` so skins can recolour it. */
export const ROMANCE = {
  pink: 0xff5fa2,
  pinkLight: 0xff9cc8,
  pinkPale: 0xffd6e8,
  pinkDeep: 0xc2306e,
  suit: 0x5a1f45,
  suitDark: 0x3a1030,
  suitLight: 0x7c3462,
  shirt: 0xfff4f8,
  bow: 0xd81b4a,
  bowDark: 0x8e0b26,
  fedora: 0x3b2233,
  fedoraDark: 0x24131f,
  fedoraLight: 0x5a3a4e,
  band: 0xff5fa2,
  rose: 0xe0123c,
  roseDark: 0x8e0b26,
  roseLight: 0xff5a78,
  leaf: 0x3f8f3a,
  leafDark: 0x24591f,
  gun: 0xff7ab8,
  gunDark: 0xb83a7a,
  chrome: 0xf3d6e6,
  choc: 0x5a2f1b,
  chocDark: 0x3a1c0e,
  chocLight: 0x8a5233,
  cream: 0xf6e2c8,
  cup: 0xb03050,
  cupLight: 0xe0607f,
  gold: 0xffd166,
  blush1: 0xff9cc0,
  blush2: 0xff3d6e,
  blush3: 0xa3002e,
  shoe: 0x2a0f22,
  spat: 0xfff0f6,
  white: 0xffffff,
};

const ROMANCE_AVATAR: AvatarSpec = {
  // White kid gloves with a pink cuff.
  hands: [
    { r: 8.5, color: ROMANCE.pinkDeep, alpha: 0.95 },
    { r: 7, color: ROMANCE.shirt, alpha: 1 },
    { r: 3, color: ROMANCE.white, alpha: 0.7, ox: -2, oy: -2 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: 0x3a1030,
  squash: { div: 12, x: 0.4, y: 0.22 },
};

/** Deterministic 0..1 noise from a seed and an index. */
export function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** A local frame: (forward, side) offsets from (x, y) along `ang`, back to world. */
function frame(x: number, y: number, ang: number): (f: number, s: number) => { x: number; y: number } {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return (fw, sd) => ({ x: x + c * fw - s * sd, y: y + s * fw + c * sd });
}

function poly(g: Phaser.GameObjects.Graphics, pts: { x: number; y: number }[]): void {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fillPath();
}

const HEART_PTS: { x: number; y: number }[] = (() => {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < 28; i++) {
    const t = (i / 28) * TAU;
    out.push({
      x: (16 * Math.sin(t) ** 3) / 16,
      y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16,
    });
  }
  return out;
})();

/** A filled heart of half-width `s`, its point down when `rot` is 0. */
export function heart(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, rot: number, color: number, alpha: number): void {
  if (alpha <= 0 || s <= 0) return;
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  g.fillStyle(color, alpha);
  poly(g, HEART_PTS.map((p) => ({ x: x + (p.x * c - p.y * sn) * s, y: y + (p.x * sn + p.y * c) * s })));
}

/** A heart with a darker rim and a glint — the house style for every heart in the kit. */
export function fancyHeart(
  g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, s: number, rot: number, alpha: number,
  base = ROMANCE.pink, rim = ROMANCE.pinkDeep,
): void {
  heart(g, x, y + s * 0.08, s * 1.12, rot, col(rim), alpha);
  heart(g, x, y, s, rot, col(base), alpha);
  const gl = frame(x, y, rot - Math.PI / 2);
  const p = gl(s * 0.32, -s * 0.42);
  g.fillStyle(col(ROMANCE.white), 0.75 * alpha);
  g.fillEllipse(p.x, p.y, s * 0.42, s * 0.26);
}

/** The heart-barrelled pistol along `ang`, grip at (x, y). */
export function drawHeartGun(
  g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, ang: number, scale: number, alpha: number, kick = 0,
): void {
  const back = kick * 5;
  const P = frame(x, y, ang);
  const S = (f: number, s: number): { x: number; y: number } => P((f - back) * scale, s * scale);
  // Grip, angled down and back, with pearl inlay.
  g.fillStyle(col(ROMANCE.gunDark), alpha);
  poly(g, [S(-2, -2), S(5, -2), S(2, 9), S(-4, 8)]);
  g.fillStyle(col(ROMANCE.chrome), 0.7 * alpha);
  poly(g, [S(-0.5, 0.5), S(3, 0.5), S(1.4, 6), S(-2, 5.5)]);
  // Frame and trigger guard.
  g.fillStyle(col(ROMANCE.gun), alpha);
  poly(g, [S(-3, -4.5), S(12, -4.5), S(12, 0.5), S(-3, 0.5)]);
  g.lineStyle(1.2 * scale, col(ROMANCE.gunDark), alpha);
  const tg = S(5.5, 2.5);
  g.strokeCircle(tg.x, tg.y, 2.4 * scale);
  // Barrel.
  g.fillStyle(col(ROMANCE.gunDark), alpha);
  poly(g, [S(10, -3.6), S(19, -3.2), S(19, -0.4), S(10, -0.2)]);
  // The heart muzzle, pointing out along the aim.
  const m = S(22, -1.8);
  heart(g, m.x, m.y, 5.2 * scale, ang - Math.PI / 2, col(ROMANCE.pinkDeep), alpha);
  heart(g, m.x, m.y, 4.2 * scale, ang - Math.PI / 2, col(ROMANCE.pink), alpha);
  g.fillStyle(col(ROMANCE.suitDark), alpha);
  g.fillCircle(m.x + Math.cos(ang) * 1.2 * scale, m.y + Math.sin(ang) * 1.2 * scale, 1.2 * scale);
  // Hammer and a chrome sight.
  g.fillStyle(col(ROMANCE.chrome), alpha);
  const h = S(-3.5, -5.5);
  g.fillCircle(h.x, h.y, 1.4 * scale);
  const sgt = S(17, -4.4);
  g.fillCircle(sgt.x, sgt.y, 0.9 * scale);
}

/** A rose: a spiral of petals over two leaves. */
export function drawRose(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, s: number, alpha: number, gold = false): void {
  const petal = gold ? ROMANCE.gold : ROMANCE.rose;
  const dark = gold ? 0xb8862a : ROMANCE.roseDark;
  g.fillStyle(col(ROMANCE.leafDark), alpha);
  g.fillEllipse(x - s * 1.1, y + s * 0.7, s * 1.5, s * 0.7);
  g.fillStyle(col(ROMANCE.leaf), alpha);
  g.fillEllipse(x + s * 1.0, y + s * 0.8, s * 1.4, s * 0.65);
  g.fillStyle(col(dark), alpha);
  g.fillCircle(x, y, s * 1.05);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    g.fillStyle(col(petal), alpha);
    g.fillCircle(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5, s * 0.55);
  }
  g.fillStyle(col(dark), alpha);
  g.fillCircle(x, y, s * 0.42);
  g.fillStyle(col(gold ? ROMANCE.white : ROMANCE.roseLight), 0.8 * alpha);
  g.fillCircle(x - s * 0.15, y - s * 0.2, s * 0.22);
  g.lineStyle(Math.max(0.6, s * 0.18), col(dark), alpha);
  g.beginPath();
  g.arc(x + s * 0.05, y, s * 0.3, 0, 4.2);
  g.strokePath();
}

/** The fedora, crown up. `tilt` in px leans it toward the aim. */
function drawFedora(
  g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, tilt: number, alpha: number, gold: boolean,
): void {
  // Brim: a wide flat oval, snapped down at the front.
  g.fillStyle(col(ROMANCE.fedoraDark), alpha);
  g.fillEllipse(x + tilt, y + 1.6, 44, 12);
  g.fillStyle(col(ROMANCE.fedora), alpha);
  g.fillEllipse(x + tilt, y, 42, 10.5);
  g.fillStyle(col(ROMANCE.fedoraLight), 0.5 * alpha);
  g.fillEllipse(x + tilt - 8, y - 1.5, 18, 3.5);
  // Crown with the centre dent and the two front pinches.
  g.fillStyle(col(ROMANCE.fedora), alpha);
  g.beginPath();
  g.moveTo(x + tilt - 13, y - 1);
  g.lineTo(x + tilt - 11, y - 13);
  g.lineTo(x + tilt - 4, y - 16);
  g.lineTo(x + tilt, y - 13.5);
  g.lineTo(x + tilt + 4, y - 16);
  g.lineTo(x + tilt + 11, y - 13);
  g.lineTo(x + tilt + 13, y - 1);
  g.closePath();
  g.fillPath();
  g.fillStyle(col(ROMANCE.fedoraDark), 0.85 * alpha);
  g.fillTriangle(x + tilt - 2.5, y - 15, x + tilt + 2.5, y - 15, x + tilt, y - 9);
  g.fillEllipse(x + tilt - 7, y - 11, 3, 6);
  g.fillEllipse(x + tilt + 7, y - 11, 3, 6);
  // Band.
  g.fillStyle(col(gold ? ROMANCE.gold : ROMANCE.band), alpha);
  g.fillRect(x + tilt - 13, y - 5.5, 26, 4);
  g.fillStyle(col(ROMANCE.pinkDeep), 0.6 * alpha);
  g.fillRect(x + tilt - 13, y - 2.3, 26, 0.9);
  // The rose tucked into the band.
  drawRose(g, col, x + tilt + 10, y - 5, 3.6, alpha, gold);
}

// ── The rig ──────────────────────────────────────────────────────────────────

/**
 * The pink gentleman. The orb is his rosy face; on it a pencil mustache, a plum dinner jacket with
 * satin lapels over a white shirt and a red bow tie, two-tone spats underneath, and a dark fedora
 * with a pink band and a red rose tucked in it. His right hand holds the heart-barrelled pistol.
 * During a make-out the fedora leaves his head (the kit draws it held up in front of the faces).
 * Mastered (no mastery yet; kept for skins): the band and the rose turn gold.
 */
export class RomanceAvatar extends BaseAvatar {
  private lastX = NaN;
  private lastY = NaN;
  private speed = 0;
  /** The fedora is off his head (held up for a make-out). */
  hatOff = false;
  /** 0…1 pistol kick. */
  kick = 0;
  /** Hide the pistol (both hands busy). */
  gunAway = false;

  constructor(scene: Phaser.Scene, tint: RomanceColorFn, depth = 6) {
    super(scene, tint, depth, ROMANCE_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    if (Number.isFinite(this.lastX) && delta > 0) {
      const sp = Math.hypot(x - this.lastX, y - this.lastY) / (delta / 1000);
      this.speed += (sp - this.speed) * 0.2;
    }
    this.lastX = x;
    this.lastY = y;
    this.kick = Math.max(0, this.kick - delta / 160);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    const c = on ? ROMANCE.gold : ROMANCE.pinkDeep;
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(c), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    g.fillStyle(this.tint(ROMANCE.pinkLight), 0.16 * a);
    g.fillCircle(x, y, 28);
    g.fillStyle(this.tint(ROMANCE.suitDark), 0.28 * a);
    g.fillEllipse(x, y + 20, 34, 9);
    // Two-tone spats: black patent toes, white uppers.
    const step = Math.min(1, this.speed / 140);
    for (const side of [-1, 1]) {
      const lift = Math.max(0, Math.sin(this.t * 12 + (side > 0 ? 0 : Math.PI)) * 3 * step);
      const bx = x + side * 7.5;
      const by = y + 19 - lift;
      g.fillStyle(this.tint(ROMANCE.spat), a);
      g.fillRoundedRect(bx - 4.5, by - 6, 9, 7, 2.5);
      g.fillStyle(this.tint(ROMANCE.shoe), a);
      g.fillEllipse(bx + side * 2.5, by + 1.5, 11, 5);
      g.fillStyle(this.tint(ROMANCE.white), 0.6 * a);
      g.fillCircle(bx + side * 4, by + 0.6, 1);
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    const look = this.facing;

    // ── Dinner jacket: plum shoulders, satin lapels, a white shirt V and the bow tie. ──
    g.fillStyle(col(ROMANCE.suit), alpha);
    g.beginPath();
    g.moveTo(x - 20, y + 7);
    g.lineTo(x - 8, y + 3);
    g.lineTo(x, y + 15);
    g.lineTo(x + 8, y + 3);
    g.lineTo(x + 20, y + 7);
    g.lineTo(x + 17, y + 18);
    g.lineTo(x - 17, y + 18);
    g.closePath();
    g.fillPath();
    g.fillStyle(col(ROMANCE.shirt), alpha);
    g.fillTriangle(x - 6, y + 4, x + 6, y + 4, x, y + 15);
    g.fillStyle(col(ROMANCE.suitLight), alpha);
    g.fillTriangle(x - 8, y + 3, x - 2.5, y + 9, x - 9, y + 13);
    g.fillTriangle(x + 8, y + 3, x + 2.5, y + 9, x + 9, y + 13);
    g.fillStyle(col(ROMANCE.suitDark), 0.8 * alpha);
    g.fillCircle(x, y + 14.5, 1);
    // Pocket square, a pink peak.
    g.fillStyle(col(ROMANCE.pink), alpha);
    g.fillTriangle(x - 15, y + 11, x - 11, y + 11, x - 13.5, y + 7.5);
    // Bow tie.
    g.fillStyle(col(ROMANCE.bowDark), alpha);
    g.fillTriangle(x, y + 5.5, x - 6, y + 2.5, x - 6, y + 8.5);
    g.fillTriangle(x, y + 5.5, x + 6, y + 2.5, x + 6, y + 8.5);
    g.fillStyle(col(ROMANCE.bow), alpha);
    g.fillTriangle(x, y + 5.5, x - 5, y + 3.2, x - 5, y + 7.8);
    g.fillTriangle(x, y + 5.5, x + 5, y + 3.2, x + 5, y + 7.8);
    g.fillStyle(col(ROMANCE.bowDark), alpha);
    g.fillCircle(x, y + 5.5, 1.7);

    // ── Pencil mustache, curled at the tips, turned a little toward the aim. ──
    const mx = x + Math.cos(look) * 1.6;
    const my = y + 2.4 + Math.sin(look) * 1.1;
    g.lineStyle(1.4, col(ROMANCE.suitDark), alpha);
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(mx + side * 0.8, my);
      g.lineTo(mx + side * 5.5, my - 0.4);
      g.strokePath();
      // The waxed tip curls up.
      g.lineBetween(mx + side * 5.5, my - 0.4, mx + side * 7, my - 2.2);
      g.fillStyle(col(ROMANCE.suitDark), alpha);
      g.fillCircle(mx + side * 7, my - 2.4, 0.9);
    }

    // ── The fedora (unless it's held up for a make-out). ──
    if (!this.hatOff) {
      const bob = Math.sin(t * 2.2) * 0.7;
      drawFedora(g, col, x, y - 15 + bob, Math.cos(look) * 2, alpha, this.mastered);
    }

    // ── The heart pistol in the right hand. ──
    if (!this.gunAway) {
      const h = this.castHand();
      drawHeartGun(g, col, h.x, h.y, look, 1, alpha, this.kick);
    }
  }

  protected emitTrail(x: number, y: number): void {
    const s = this.scene.add.circle(x, y, 2, this.tint(ROMANCE.pinkLight), 0.6).setDepth(5.5);
    this.scene.tweens.add({ targets: s, y: y - 6, alpha: 0, duration: 380, onComplete: () => s.destroy() });
  }
}

/** The fedora held up in front of two faces (Make-out). (x, y) is between them; `ang` points at the date. */
export function drawFedoraScreen(
  g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, ang: number, t: number, alpha: number,
): void {
  const wob = Math.sin(t * 9) * 0.08;
  const P = frame(x, y - 8, ang + Math.PI / 2 + wob);
  // Seen from the top: the brim as a wide disc tilted on its edge, the crown a dome over it.
  g.fillStyle(col(ROMANCE.fedoraDark), alpha);
  const c = P(0, 0);
  g.fillEllipse(c.x, c.y + 2, 50, 30);
  g.fillStyle(col(ROMANCE.fedora), alpha);
  g.fillEllipse(c.x, c.y, 48, 27);
  g.fillStyle(col(ROMANCE.fedoraLight), 0.45 * alpha);
  g.fillEllipse(c.x - 6, c.y - 6, 22, 8);
  g.fillStyle(col(ROMANCE.band), alpha);
  g.fillEllipse(c.x, c.y - 1, 30, 18);
  g.fillStyle(col(ROMANCE.fedora), alpha);
  g.fillEllipse(c.x, c.y - 3, 26, 15);
  g.fillStyle(col(ROMANCE.fedoraDark), 0.8 * alpha);
  g.fillEllipse(c.x, c.y - 4, 10, 6);
  drawRose(g, col, c.x + 13, c.y + 2, 4.2, alpha);
}

// ── Love Bite (Click) ────────────────────────────────────────────────────────

/** A little heart with a pair of fangs at its tip, streaking along `ang` with sparkles. */
export function drawBiteHeart(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, ang: number, t: number, seed: number): void {
  // Sparkle trail.
  for (let i = 1; i <= 4; i++) {
    const d = i * 7;
    const s = 3.2 - i * 0.6;
    const side = Math.sin(t * 20 + seed + i) * 2.5;
    const px = x - Math.cos(ang) * d - Math.sin(ang) * side;
    const py = y - Math.sin(ang) * d + Math.cos(ang) * side;
    heart(g, px, py, s, ang - Math.PI / 2, col(ROMANCE.pinkLight), 0.55 - i * 0.1);
  }
  const rot = ang - Math.PI / 2;
  fancyHeart(g, col, x, y, 7.5, rot, 1);
  // Fangs at the point (forward).
  const P = frame(x, y, ang);
  g.fillStyle(col(ROMANCE.white), 1);
  poly(g, [P(4, -3.4), P(9.5, -2.2), P(5, -1.4)]);
  poly(g, [P(4, 3.4), P(9.5, 2.2), P(5, 1.4)]);
}

/**
 * Where a Love Bite landed: a ring of little hearts, and for a near-perfect hit a pink bullseye
 * that snaps shut. `close` 0 (graze) … 1 (dead centre).
 */
export function drawBiteHit(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, k: number, close: number, seed: number): void {
  const a = 1 - k;
  const n = 4 + Math.round(close * 6);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + seed;
    const d = 6 + k * (18 + close * 22);
    heart(g, x + Math.cos(ang) * d, y + Math.sin(ang) * d - k * 8, 2.6 + close * 2, 0, col(ROMANCE.pink), a);
  }
  if (close > 0.75) {
    g.lineStyle(2.5, col(ROMANCE.bow), a);
    g.strokeCircle(x, y, 22 * (1 - k * 0.7));
    g.lineStyle(1.5, col(ROMANCE.white), a);
    g.strokeCircle(x, y, 13 * (1 - k * 0.6));
    heart(g, x, y, 6 * (1 + k), 0, col(ROMANCE.bow), a);
  }
  // Bite marks: two little punctures where it struck.
  g.fillStyle(col(ROMANCE.blush3), 0.8 * a);
  g.fillCircle(x - 2.5, y + 1, 1.3);
  g.fillCircle(x + 2.5, y + 1, 1.3);
}

/** The pistol's muzzle puff: a burst of pink with a heart in it. */
export function drawMuzzle(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, ang: number, k: number): void {
  const a = 1 - k;
  g.fillStyle(col(ROMANCE.pinkPale), 0.8 * a);
  g.fillCircle(x + Math.cos(ang) * 4, y + Math.sin(ang) * 4, 6 + k * 6);
  heart(g, x + Math.cos(ang) * (6 + k * 10), y + Math.sin(ang) * (6 + k * 10), 4 * a + 1, ang - Math.PI / 2, col(ROMANCE.pink), a);
}

// ── Vulnerable (passive) ─────────────────────────────────────────────────────

/**
 * The blush on an enemy's cheeks, by tier: 1 a small pink blush, 2 bigger and red, 3 a deep
 * crimson that throbs, with a little heart beating over the head.
 */
export function drawBlush(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, r: number, tier: number, t: number, a: number): void {
  if (tier <= 0 || a <= 0) return;
  const c = tier === 1 ? ROMANCE.blush1 : tier === 2 ? ROMANCE.blush2 : ROMANCE.blush3;
  const pulse = tier === 3 ? 1 + Math.sin(t * 7) * 0.12 : 1;
  const w = (tier === 1 ? 7 : tier === 2 ? 9 : 11) * pulse * (r / 20);
  const h = w * 0.55;
  const off = r * 0.5;
  for (const side of [-1, 1]) {
    g.fillStyle(col(c), (tier === 1 ? 0.45 : tier === 2 ? 0.6 : 0.72) * a);
    g.fillEllipse(x + side * off, y + r * 0.2, w * 2, h * 2);
    g.fillStyle(col(c), 0.35 * a);
    g.fillEllipse(x + side * off, y + r * 0.2, w * 2.6, h * 2.4);
    // Blush lines.
    g.lineStyle(1, col(tier === 3 ? ROMANCE.bowDark : ROMANCE.pinkDeep), 0.7 * a);
    for (let i = -1; i <= 1; i++) {
      const lx = x + side * off + i * 3;
      g.lineBetween(lx - 1, y + r * 0.2 - 1.5, lx + 1, y + r * 0.2 + 1.5);
    }
  }
  if (tier >= 2) {
    const beat = tier === 3 ? 1 + Math.max(0, Math.sin(t * 9)) * 0.35 : 1;
    fancyHeart(g, col, x, y - r - 12 + Math.sin(t * 3) * 1.5, 4.5 * beat, 0, a,
      tier === 3 ? ROMANCE.blush3 : ROMANCE.blush2, ROMANCE.bowDark);
  }
}

/** Spared: heart eyes over the face and a ring of slow hearts — they will not lift a hand. */
export function drawSpare(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, r: number, t: number, a: number): void {
  for (const side of [-1, 1]) fancyHeart(g, col, x + side * r * 0.32, y - r * 0.12, 4.2 + Math.sin(t * 8) * 0.6, 0, a, ROMANCE.bow, ROMANCE.bowDark);
  for (let i = 0; i < 5; i++) {
    const ang = t * 1.6 + (i / 5) * TAU;
    heart(g, x + Math.cos(ang) * (r + 10), y - 6 + Math.sin(ang) * (r * 0.5 + 4), 3, 0, col(ROMANCE.pinkLight), 0.85 * a);
  }
}

// ── Smooch (E) / Make-out (F) ────────────────────────────────────────────────

/** The dash streak: a pink ribbon and a few loose rose petals. */
export function drawDashStreak(
  g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x0: number, y0: number, x1: number, y1: number, k: number, seed: number,
): void {
  const a = 1 - k;
  g.lineStyle(14 * a, col(ROMANCE.pinkLight), 0.25 * a);
  g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(5 * a, col(ROMANCE.pink), 0.5 * a);
  g.lineBetween(x0, y0, x1, y1);
  for (let i = 0; i < 5; i++) {
    const u = rnd(seed, i);
    const px = x0 + (x1 - x0) * u + (rnd(seed, i + 9) - 0.5) * 18;
    const py = y0 + (y1 - y0) * u + (rnd(seed, i + 19) - 0.5) * 18 + k * 10;
    g.fillStyle(col(ROMANCE.rose), 0.85 * a);
    g.fillEllipse(px, py, 5, 3);
    g.fillStyle(col(ROMANCE.roseLight), 0.7 * a);
    g.fillEllipse(px - 0.8, py - 0.6, 2.4, 1.4);
  }
}

/** The kiss itself: a pair of lips between the two, with a smack ring. */
export function drawKiss(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, t: number, a: number): void {
  const pucker = 1 + Math.sin(t * 14) * 0.12;
  g.fillStyle(col(ROMANCE.bowDark), a);
  g.fillEllipse(x, y, 15 * pucker, 9);
  g.fillStyle(col(ROMANCE.bow), a);
  g.fillEllipse(x - 3, y - 1.6, 8 * pucker, 4.6);
  g.fillEllipse(x + 3, y - 1.6, 8 * pucker, 4.6);
  g.fillEllipse(x, y + 2, 12 * pucker, 4.8);
  g.fillStyle(col(ROMANCE.white), 0.6 * a);
  g.fillEllipse(x - 2, y + 2.4, 4, 1.4);
  g.lineStyle(1.5, col(ROMANCE.pinkLight), 0.5 * a * (0.5 + 0.5 * Math.sin(t * 14)));
  g.strokeCircle(x, y, 14 + (t * 40) % 10);
}

/** A thrown-off heart in flight (kisses and the make-out spill these). */
export function drawFlyingHeart(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, s: number, rot: number, a: number, deep = false): void {
  fancyHeart(g, col, x, y, s, rot, a, deep ? ROMANCE.bow : ROMANCE.pink, deep ? ROMANCE.bowDark : ROMANCE.pinkDeep);
}

/** Swooned: a big heart bursting open over them, and a fan of petals. */
export function drawSwoon(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, k: number, seed: number): void {
  const a = 1 - k;
  const s = 14 + k * 30;
  fancyHeart(g, col, x, y - 10 - k * 20, s, 0, a, ROMANCE.bow, ROMANCE.bowDark);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * TAU + seed;
    const d = 10 + k * 70;
    g.fillStyle(col(i % 2 ? ROMANCE.rose : ROMANCE.pinkLight), a);
    g.fillEllipse(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 6, 3.5);
  }
}

// ── Box of Chocolates (R) ────────────────────────────────────────────────────

/** A truffle in a pleated paper cup, `h` px above its ground shadow at (x, y). */
export function drawChocolate(
  g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, h: number, rot: number, kind: number,
): void {
  g.fillStyle(col(ROMANCE.chocDark), 0.25);
  g.fillEllipse(x, y + 4, 14 - h * 0.05, 5);
  const cy = y - h;
  // Paper cup with pleats.
  g.fillStyle(col(ROMANCE.cup), 1);
  g.fillRoundedRect(x - 7, cy - 1, 14, 7, 2);
  g.lineStyle(0.8, col(ROMANCE.cupLight), 0.8);
  for (let i = -5; i <= 5; i += 2.5) g.lineBetween(x + i, cy, x + i * 0.85, cy + 5.5);
  // The truffle.
  g.fillStyle(col(ROMANCE.chocDark), 1);
  g.fillCircle(x, cy - 1.5, 6.6);
  g.fillStyle(col(ROMANCE.choc), 1);
  g.fillCircle(x - 0.4, cy - 2, 5.8);
  // Topping by kind: a white swirl, a pink heart, or a cocoa dusting.
  if (kind % 3 === 0) {
    g.lineStyle(1.2, col(ROMANCE.cream), 1);
    g.beginPath();
    g.arc(x, cy - 2.5, 2.6, rot, rot + 4.4);
    g.strokePath();
  } else if (kind % 3 === 1) {
    heart(g, x, cy - 3, 2.4, rot * 0.2, col(ROMANCE.pink), 1);
  } else {
    g.fillStyle(col(ROMANCE.chocLight), 1);
    for (let i = 0; i < 5; i++) g.fillCircle(x - 3 + rnd(kind, i) * 6, cy - 5 + rnd(kind, i + 5) * 5, 0.8);
  }
  g.fillStyle(col(ROMANCE.white), 0.45);
  g.fillEllipse(x - 2.4, cy - 4.4, 2.6, 1.6);
}

/** A chocolate bursting: brown droplets and a gooey ring. */
export function drawChocoBurst(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  const a = 1 - k;
  g.lineStyle(3 * a, col(ROMANCE.choc), 0.7 * a);
  g.strokeCircle(x, y, r * (0.4 + k * 0.7));
  for (let i = 0; i < 9; i++) {
    const ang = rnd(seed, i) * TAU;
    const d = r * (0.3 + k * (0.6 + rnd(seed, i + 3) * 0.5));
    g.fillStyle(col(i % 3 ? ROMANCE.choc : ROMANCE.cream), a);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d - Math.sin(k * Math.PI) * 10, 3 - k * 1.5);
  }
}

/** The gooey mess left on the floor: a lumpy melted puddle with a glossy highlight. */
export function drawGoo(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, r: number, a: number, seed: number, t: number): void {
  g.fillStyle(col(ROMANCE.chocDark), 0.7 * a);
  g.fillEllipse(x, y + 1.5, r * 2, r * 1.2);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU + rnd(seed, i);
    const d = r * (0.55 + rnd(seed, i + 7) * 0.35);
    g.fillStyle(col(ROMANCE.choc), 0.8 * a);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.6, r * 0.32);
  }
  g.fillStyle(col(ROMANCE.choc), 0.85 * a);
  g.fillEllipse(x, y, r * 1.6, r * 0.9);
  g.fillStyle(col(ROMANCE.chocLight), 0.55 * a);
  g.fillEllipse(x - r * 0.25, y - r * 0.15, r * 0.6, r * 0.2);
  // A slow bubble.
  const b = (t * 0.8 + rnd(seed, 30)) % 1;
  g.lineStyle(1, col(ROMANCE.chocLight), 0.6 * a * (1 - b));
  g.strokeCircle(x + r * 0.3, y + r * 0.1, 1 + b * 3);
}

/** Chocolate goo stuck on a body, dripping. `stacks` 1..3 thickens it. */
export function drawGooed(g: Phaser.GameObjects.Graphics, col: RomanceColorFn, x: number, y: number, r: number, stacks: number, t: number, a: number): void {
  for (let i = 0; i < 2 + stacks; i++) {
    const ox = (i - (1 + stacks) / 2) * (r * 0.42);
    const drip = ((t * 0.7 + i * 0.37) % 1);
    g.fillStyle(col(ROMANCE.choc), 0.85 * a);
    g.fillEllipse(x + ox, y - r * 0.55, 7, 5);
    g.fillRoundedRect(x + ox - 1.6, y - r * 0.55, 3.2, 4 + drip * 9, 1.6);
    g.fillCircle(x + ox, y - r * 0.55 + 4 + drip * 9, 2.2 * (1 - drip * 0.4));
  }
}

// ── Shoot Your Shot! (Q) ─────────────────────────────────────────────────────

/** Over the two in the arena while they are on their date: a heart-shaped bubble and a table for two. */
export function drawDateBubble(
  g: Phaser.GameObjects.Graphics, col: RomanceColorFn, ax: number, ay: number, bx: number, by: number, t: number, a: number,
): void {
  const cx = (ax + bx) / 2;
  const cy = (ay + by) / 2;
  const s = Math.max(48, Math.hypot(bx - ax, by - ay) * 0.75 + 30);
  heart(g, cx, cy + 4, s * 1.04, 0, col(ROMANCE.pinkDeep), 0.18 * a);
  heart(g, cx, cy, s, 0, col(ROMANCE.pinkLight), 0.16 * a);
  // A little table with a candle between them.
  g.fillStyle(col(ROMANCE.shirt), 0.9 * a);
  g.fillEllipse(cx, cy + 6, 26, 12);
  g.fillStyle(col(ROMANCE.pinkPale), 0.9 * a);
  g.fillEllipse(cx, cy + 5, 22, 9);
  g.fillStyle(col(ROMANCE.cream), a);
  g.fillRect(cx - 1.5, cy - 6, 3, 9);
  const fl = 1 + Math.sin(t * 17) * 0.2;
  g.fillStyle(col(ROMANCE.gold), a);
  g.fillEllipse(cx, cy - 8.5, 3.4, 5 * fl);
  g.fillStyle(col(ROMANCE.white), 0.8 * a);
  g.fillEllipse(cx, cy - 8, 1.4, 2.4 * fl);
  // Hearts drifting up out of the bubble.
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.35 + i / 4) % 1;
    heart(g, cx + Math.sin(t * 2 + i * 2) * s * 0.5, cy - u * s * 1.2, 3 + u * 2, 0, col(ROMANCE.pink), (1 - u) * 0.8 * a);
  }
}

/**
 * The dating-sim frame, centred at (cx, cy): a pink vignette, a lacy card with a heart meter, a
 * portrait window for the date, a dialogue box, and four answer plates (the kit lays its text over
 * them and passes back the plate rectangles it hit-tests).
 */
export interface DatePlate { x: number; y: number; w: number; h: number }

export function datePlates(cx: number, cy: number): DatePlate[] {
  const w = 268;
  const h = 46;
  const top = cy + 78;
  return [0, 1, 2, 3].map((i) => ({ x: cx - w - 6 + (i % 2) * (w + 12), y: top + Math.floor(i / 2) * (h + 10), w, h }));
}

export function drawDateFrame(
  g: Phaser.GameObjects.Graphics, col: RomanceColorFn, view: Phaser.Geom.Rectangle, cx: number, cy: number, t: number, open: number,
  hearts: boolean[], total: number, timer: number, plates: DatePlate[], hover: number, picked: number, correct: number, reveal: boolean,
): void {
  const a = Math.min(1, open);
  // Vignette.
  g.fillStyle(col(ROMANCE.suitDark), 0.55 * a);
  g.fillRect(view.x, view.y, view.width, view.height);
  // Floating background hearts.
  for (let i = 0; i < 14; i++) {
    const u = (t * 0.06 + rnd(3, i)) % 1;
    const hx = view.x + rnd(5, i) * view.width;
    const hy = view.bottom - u * view.height;
    heart(g, hx, hy, 6 + rnd(7, i) * 10, Math.sin(t + i) * 0.3, col(ROMANCE.pink), 0.18 * a * (1 - u));
  }
  const W = 580;
  const H = 400;
  const x0 = cx - W / 2;
  const y0 = cy - H / 2 - 10 + (1 - a) * 40;
  // The card: lace edge (scallops), pink paper.
  g.fillStyle(col(ROMANCE.pinkPale), a);
  for (let i = 0; i <= 28; i++) {
    g.fillCircle(x0 + (i / 28) * W, y0, 8);
    g.fillCircle(x0 + (i / 28) * W, y0 + H, 8);
  }
  for (let i = 0; i <= 20; i++) {
    g.fillCircle(x0, y0 + (i / 20) * H, 8);
    g.fillCircle(x0 + W, y0 + (i / 20) * H, 8);
  }
  g.fillStyle(col(ROMANCE.shirt), a);
  g.fillRoundedRect(x0, y0, W, H, 10);
  g.lineStyle(2, col(ROMANCE.pink), a);
  g.strokeRoundedRect(x0 + 6, y0 + 6, W - 12, H - 12, 8);
  // Heart meter across the top.
  for (let i = 0; i < total; i++) {
    const hx = cx - ((total - 1) / 2) * 30 + i * 30;
    const hy = y0 + 26;
    heart(g, hx, hy + 1, 11, 0, col(ROMANCE.pinkDeep), 0.5 * a);
    if (hearts[i]) fancyHeart(g, col, hx, hy, 10, 0, a, ROMANCE.bow, ROMANCE.bowDark);
    else heart(g, hx, hy, 9, 0, col(ROMANCE.pinkPale), a);
  }
  // Timer: a ribbon that shrinks.
  const tw = (W - 80) * Phaser.Math.Clamp(timer, 0, 1);
  g.fillStyle(col(ROMANCE.pinkPale), a);
  g.fillRoundedRect(x0 + 40, y0 + 46, W - 80, 6, 3);
  g.fillStyle(col(timer < 0.3 ? ROMANCE.bow : ROMANCE.pink), a);
  g.fillRoundedRect(x0 + 40, y0 + 46, Math.max(4, tw), 6, 3);
  // Portrait window (the kit puts the date's face in it).
  g.fillStyle(col(ROMANCE.pinkLight), a);
  g.fillRoundedRect(cx - 54, y0 + 62, 108, 86, 10);
  g.fillStyle(col(ROMANCE.pinkPale), a);
  g.fillRoundedRect(cx - 50, y0 + 66, 100, 78, 8);
  for (const sx of [-1, 1]) drawRose(g, col, cx + sx * 54, y0 + 66, 5, a);
  // Dialogue box.
  g.fillStyle(col(ROMANCE.suit), 0.92 * a);
  g.fillRoundedRect(x0 + 24, y0 + 156, W - 48, 62, 8);
  g.lineStyle(1.5, col(ROMANCE.pinkLight), a);
  g.strokeRoundedRect(x0 + 28, y0 + 160, W - 56, 54, 6);
  // Answer plates.
  plates.forEach((p, i) => {
    let fill = ROMANCE.pinkPale;
    if (reveal && i === correct) fill = 0x9be3a6;
    else if (reveal && i === picked) fill = 0xff8a8a;
    else if (i === picked) fill = ROMANCE.pinkLight;
    else if (i === hover) fill = 0xffe8f2;
    g.fillStyle(col(ROMANCE.pinkDeep), 0.6 * a);
    g.fillRoundedRect(p.x + 2, p.y + 3, p.w, p.h, 8);
    g.fillStyle(reveal && (i === correct || i === picked) ? fill : col(fill), a);
    g.fillRoundedRect(p.x, p.y, p.w, p.h, 8);
    g.lineStyle(1.5, col(i === hover && !reveal ? ROMANCE.pink : ROMANCE.pinkLight), a);
    g.strokeRoundedRect(p.x, p.y, p.w, p.h, 8);
    heart(g, p.x + 16, p.y + p.h / 2, 6, 0, col(ROMANCE.pink), 0.8 * a);
  });
}
