import Phaser from 'phaser';
import {
  AvatarSpec, BaseAvatar, ColorFn, TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, shadeDark,
} from './ElementVisuals';

/**
 * Nature — a peaceful nature being, a leafy green orb with a large lotus flower on their head.
 * Everything the kit draws lives here: the grass, the thorn beds, the cows and the red wolf, the
 * photosynthesis sunbeam, and the Natural Apocalypse (lightning, quake lines, the volcano with its
 * lava and magma chunks, and the scalded earth it leaves).
 */

export type NatureColorFn = ColorFn;

export const NT = {
  leaf: 0x5aa83c,
  leafLit: 0x8fd45e,
  leafDark: 0x2f6a24,
  leafDeep: 0x1f4a18,
  vine: 0x3f8a2e,
  lotus: 0xf3a6c8,
  lotusLit: 0xffd6e8,
  lotusDeep: 0xd0679a,
  lotusCore: 0xffe27a,
  lotusPad: 0x3f9a4a,
  grass: 0x4caf3a,
  grassLit: 0x86d85e,
  grassDark: 0x2e7a26,
  thorn: 0x6a4424,
  thornLit: 0x9a6a3a,
  thornDark: 0x3a220e,
  thornTip: 0xe0d2a2,
  powder: 0xd8f08a,
  cow: 0xf4f0e8,
  cowShade: 0xc8c0b4,
  cowSpot: 0x2a2420,
  cowNose: 0xf2a0a8,
  horn: 0xe8d8b0,
  hoof: 0x3a302a,
  wolf: 0xc0362c,
  wolfLit: 0xe8604a,
  wolfDark: 0x6e1a14,
  wolfBelly: 0xf0a088,
  fang: 0xfff6e8,
  eyeGlow: 0xffe040,
  heart: 0xff4f86,
  sun: 0xfff2a0,
  sunLit: 0xffffe0,
  ash: 0x3a3430,
  ashLit: 0x5a504a,
  crack: 0x1a1210,
  crackGlow: 0xff7a2a,
  lava: 0xff5a14,
  lavaLit: 0xffb43a,
  lavaCore: 0xfff0a0,
  rock: 0x4a3a32,
  rockLit: 0x6e5a4c,
  rockDark: 0x261c18,
  bolt: 0xfff8c0,
  boltGlow: 0xb8d8ff,
  hpBack: 0x1a1a1a,
  hpFill: 0x7ce05a,
  hpLow: 0xff5a3a,
  shadow: 0x000000,
};

const NATURE_AVATAR: AvatarSpec = {
  hands: [
    { r: 6.2, color: NT.leafDark, alpha: 1 },
    { r: 5, color: NT.leaf, alpha: 1, ox: -0.4, oy: -0.4 },
    { r: 1.8, color: NT.leafLit, alpha: 0.9, ox: -1.6, oy: -1.8 },
  ],
  eyeWhite: 0xfafff2,
  eyePupil: 0x1c3a12,
  squash: { div: 15, x: 0.3, y: 0.18 },
};

// ── The nature being ────────────────────────────────────────────────────────

export class NatureAvatar extends BaseAvatar {
  /** 0…1 flare on a cast. Decays on its own. */
  flare = 0;
  /** 0…1: soaking up sunlight — the lotus opens wide and glows. */
  sun = 0;
  /** 0…1: the apocalypse is raging — the lotus wilts and smoulders. */
  wilt = 0;

  constructor(scene: Phaser.Scene, tint: NatureColorFn, depth = 6) {
    super(scene, tint, depth, NATURE_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 300);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(1, (arc) => arc.setFillStyle(this.tint(on ? NT.leafLit : NT.leaf), 1));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    g.fillStyle(col(NT.shadow), 0.3 * alpha);
    g.fillEllipse(x, y + 21, 42, 9);
    // A ring of little leaves sprouting round the feet.
    for (let i = 0; i < 5; i++) {
      const lx = x - 16 + i * 8;
      const sway = Math.sin(this.t * 2 + i) * 1.2;
      drawLeaf(g, col(i % 2 ? NT.leafDark : NT.vine), lx, y + 19, -Math.PI / 2 + (i - 2) * 0.35 + sway * 0.05, 6, 0.9 * alpha);
    }
    const glow = Math.max(this.sun, this.flare);
    if (glow > 0) {
      g.fillStyle(col(NT.sun), 0.14 * glow * alpha);
      g.fillCircle(x, y - 6, 36 + 3 * Math.sin(this.t * 3));
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // A vine wrapping the body, with leaves budding off it.
    g.lineStyle(2, col(NT.vine), alpha);
    g.beginPath();
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const ang = Math.PI * 0.85 + u * Math.PI * 1.3;
      const r = 14 + Math.sin(u * TAU * 2) * 2;
      const px = x + Math.cos(ang) * r;
      const py = y + 2 + Math.sin(ang) * r * 0.75;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokePath();
    for (let i = 0; i < 4; i++) {
      const ang = Math.PI + 0.3 + i * 0.55;
      const px = x + Math.cos(ang) * 14;
      const py = y + 2 + Math.sin(ang) * 10.5;
      drawLeaf(g, col(NT.leafLit), px, py, ang + 0.9, 5, 0.85 * alpha);
    }
    // Soft leaf veins on the cheeks.
    g.lineStyle(0.8, col(NT.leafDark), 0.5 * alpha);
    g.lineBetween(x - 12, y + 8, x - 6, y + 12);
    g.lineBetween(x + 12, y + 8, x + 6, y + 12);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const open = 0.75 + 0.25 * this.sun - 0.35 * this.wilt;
    const sway = Math.sin(this.t * 1.3) * 0.06;
    drawLotus(g, col, x, y - 19, 1.15, open, sway, this.wilt, alpha);
    if (this.sun > 0.05) {
      // Motes of light drifting down into the open flower.
      for (let i = 0; i < 6; i++) {
        const k = (this.t * 0.7 + i / 6) % 1;
        const mx = x + Math.sin(i * 2.3 + this.t) * 14;
        const my = y - 64 + k * 40;
        g.fillStyle(col(NT.sunLit), (1 - k) * 0.8 * this.sun * alpha);
        g.fillCircle(mx, my, 1.6);
      }
    }
    if (this.wilt > 0.05) {
      for (let i = 0; i < 3; i++) {
        const k = (this.t * 0.6 + i / 3) % 1;
        g.fillStyle(col(NT.ashLit), (1 - k) * 0.5 * this.wilt * alpha);
        g.fillCircle(x - 6 + i * 6 + Math.sin(this.t + i) * 3, y - 30 - k * 22, 2 + k * 3);
      }
    }
  }
}

// ── Shared drawing ──────────────────────────────────────────────────────────

/** A single pointed leaf, base at (x, y), pointing along `ang`. */
export function drawLeaf(g: Phaser.GameObjects.Graphics, color: number, x: number, y: number, ang: number, len: number, alpha: number): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const w = len * 0.38;
  const tx = x + c * len;
  const ty = y + s * len;
  const mx = x + c * len * 0.45;
  const my = y + s * len * 0.45;
  g.fillStyle(color, alpha);
  g.fillTriangle(x, y, mx - s * w, my + c * w, tx, ty);
  g.fillTriangle(x, y, mx + s * w, my - c * w, tx, ty);
}

/** The lotus: a pad underneath, two rings of petals, and a golden heart. `open` 0…1.2. */
export function drawLotus(
  g: Phaser.GameObjects.Graphics, col: NatureColorFn, x: number, y: number, scale: number,
  open: number, sway: number, wilt: number, alpha: number,
): void {
  const s = scale;
  // The pad it sits in.
  g.fillStyle(col(NT.lotusPad), alpha);
  g.fillEllipse(x, y + 3 * s, 30 * s, 8 * s);
  g.fillStyle(col(NT.leafDark), alpha);
  g.fillTriangle(x + 2 * s, y + 3 * s, x + 14 * s, y + 1 * s, x + 12 * s, y + 5 * s);
  const petalCol = wilt > 0.5 ? NT.lotusDeep : NT.lotus;
  const back = [-1.15, -0.6, 0, 0.6, 1.15];
  const front = [-0.85, -0.3, 0.3, 0.85];
  const petal = (ang: number, len: number, wid: number, c: number, cl: number): void => {
    const a = -Math.PI / 2 + ang * open + sway + wilt * Math.sign(ang) * 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const bx = x;
    const by = y + 1 * s;
    const tx = bx + ca * len * s;
    const ty = by + sa * len * s;
    const mx = bx + ca * len * 0.5 * s;
    const my = by + sa * len * 0.5 * s;
    const w = wid * s;
    g.fillStyle(col(c), alpha);
    g.fillTriangle(bx, by, mx - sa * w, my + ca * w, tx, ty);
    g.fillTriangle(bx, by, mx + sa * w, my - ca * w, tx, ty);
    g.fillEllipse(mx, my, w * 1.6, w * 1.6);
    g.fillStyle(col(cl), 0.7 * alpha);
    g.fillTriangle(bx, by, mx - sa * w * 0.4, my + ca * w * 0.4, tx, ty);
  };
  for (const a of back) petal(a, 15, 4.2, NT.lotusDeep, petalCol);
  for (const a of front) petal(a, 12.5, 4.4, petalCol, NT.lotusLit);
  // The heart of the flower.
  g.fillStyle(col(NT.lotusCore), alpha);
  g.fillEllipse(x, y - 1 * s, 7 * s, 4 * s);
  g.fillStyle(col(0xfff8d0), 0.8 * alpha);
  for (let i = -1; i <= 1; i++) g.fillCircle(x + i * 2 * s, y - 2 * s, 0.9 * s);
}

/** A tuft of grass, `level` 0…1, swaying with `t`. */
export function drawGrassTuft(
  g: Phaser.GameObjects.Graphics, col: NatureColorFn, x: number, y: number, level: number, seed: number, scorched: boolean,
): void {
  const n = 2 + Math.round(level * 3);
  const h = 4 + level * 9;
  for (let i = 0; i < n; i++) {
    const r = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    const f = r - Math.floor(r);
    const bx = x + (f - 0.5) * 14;
    const lean = (f - 0.5) * 0.8;
    const c = scorched ? (i % 2 ? NT.ash : NT.ashLit) : (i % 3 === 0 ? NT.grassLit : i % 3 === 1 ? NT.grass : NT.grassDark);
    g.fillStyle(col(c), 0.95);
    g.fillTriangle(bx - 1.6, y, bx + 1.6, y, bx + lean * h, y - h * (0.7 + f * 0.4));
  }
}

/** A thorn bed: a knot of curved brambles bursting from the ground. */
export function drawThorn(
  g: Phaser.GameObjects.Graphics, col: NatureColorFn, x: number, y: number, size: number,
  grow: number, power: boolean, seed: number, alpha: number,
): void {
  const k = Phaser.Math.Easing.Back.Out(Math.min(1, grow));
  const r = size * k;
  if (r <= 0.5) return;
  g.fillStyle(col(NT.thornDark), 0.35 * alpha);
  g.fillEllipse(x, y + 2, r * 2.2, r * 0.8);
  if (power) {
    g.fillStyle(col(NT.powder), 0.18 * alpha);
    g.fillCircle(x, y - r * 0.4, r * 1.3);
  }
  const spikes = 5;
  for (let i = 0; i < spikes; i++) {
    const a = -Math.PI / 2 + (i - (spikes - 1) / 2) * 0.5 + Math.sin(seed + i) * 0.15;
    const len = r * (0.9 + 0.4 * Math.abs(Math.sin(seed * 3 + i)));
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const bx = x + ca * r * 0.25;
    const by = y + 1;
    const tx = bx + ca * len;
    const ty = by + sa * len;
    const w = Math.max(1.4, r * 0.18);
    g.fillStyle(col(NT.thorn), alpha);
    g.fillTriangle(bx - sa * w, by + ca * w, bx + sa * w, by - ca * w, tx, ty);
    g.fillStyle(col(NT.thornLit), 0.8 * alpha);
    g.fillTriangle(bx - sa * w * 0.3, by + ca * w * 0.3, bx + sa * w, by - ca * w, tx, ty);
    // Little barbs off the side and a pale tip.
    const mx = bx + ca * len * 0.55;
    const my = by + sa * len * 0.55;
    g.fillStyle(col(NT.thornDark), alpha);
    g.fillTriangle(mx, my, mx + ca * 2 - sa * w * 1.8, my + sa * 2 + ca * w * 1.8, mx + ca * w, my + sa * w);
    g.fillStyle(col(NT.thornTip), alpha);
    g.fillCircle(tx, ty, Math.max(0.8, w * 0.35));
  }
  if (power) {
    // Pollen puffs off a powered bramble.
    for (let i = 0; i < 3; i++) {
      const pk = ((seed * 0.37 + i / 3 + grow * 0.2) % 1);
      g.fillStyle(col(NT.powder), (1 - pk) * 0.7 * alpha);
      g.fillCircle(x + Math.sin(seed + i * 2) * r * 0.8, y - r * (0.6 + pk * 0.9), 1.2 + pk);
    }
  }
}

/** A small heart, for cows in love and healing. */
export function drawHeart(g: Phaser.GameObjects.Graphics, color: number, x: number, y: number, s: number, alpha: number): void {
  g.fillStyle(color, alpha);
  g.fillCircle(x - s * 0.5, y - s * 0.2, s * 0.55);
  g.fillCircle(x + s * 0.5, y - s * 0.2, s * 0.55);
  g.fillTriangle(x - s * 1.02, y, x + s * 1.02, y, x, y + s * 1.05);
}

/** A tiny health pip over an animal. */
export function drawHpPip(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, ratio: number, alpha: number): void {
  g.fillStyle(NT.hpBack, 0.6 * alpha);
  g.fillRect(x - w / 2 - 1, y - 1, w + 2, 4);
  g.fillStyle(ratio < 0.35 ? NT.hpLow : NT.hpFill, alpha);
  g.fillRect(x - w / 2, y, w * Phaser.Math.Clamp(ratio, 0, 1), 2);
}

/**
 * A cow on the fighters' body plan: a white orb with a few dark patches, horns and floppy ears on
 * top, a pink snout, ball hooves. `walk` drives the hooves and the bob, `chew` dips the head to the
 * grass, `rage` lights the stampede (red glowing eyes, angry brows, steam), `scale` shrinks a calf.
 */
export function drawCow(
  g: Phaser.GameObjects.Graphics, col: NatureColorFn, x: number, y: number, dir: number, walk: number,
  scale: number, alpha: number, chew: number, rage: boolean, seed: number,
): void {
  const s = scale;
  const d = dir >= 0 ? 1 : -1;
  const R = 12.5 * s;
  const bob = Math.abs(Math.sin(walk)) * 1.4 * s;
  const cx = x;
  const cy = y - 2 * s - bob + chew * 1.6 * s;
  const feetY = y + 9.5 * s;
  const fr = 3.4 * s;
  g.fillStyle(col(NT.shadow), 0.25 * alpha);
  g.fillEllipse(x, y + 12 * s, 30 * s, 7 * s);
  // Hooves: the far pair first, a shade darker, so the near pair overlaps them.
  const hooves = [
    { ox: -6.5, ph: Math.PI, far: true }, { ox: 6.5, ph: 0, far: true },
    { ox: -9, ph: 0, far: false }, { ox: 9, ph: Math.PI, far: false },
  ];
  const hoof = (h: typeof hooves[number]): void => {
    const sw = Math.sin(walk + h.ph);
    const hx = cx + (h.ox + sw * 2.4) * s * d;
    const hy = feetY - Math.max(0, sw) * 2.2 * s - (h.far ? 1 * s : 0);
    drawCritterBall(g, hx, hy, h.far ? fr * 0.9 : fr, col(h.far ? shadeDark(NT.hoof, 0.2) : NT.hoof), alpha);
  };
  hooves.filter(h => h.far).forEach(hoof);
  // Tail: a swishing curve off the back, ending in a dark tuft.
  const tsw = Math.sin(walk * 0.5 + seed) * 3 * s;
  const tx0 = cx - R * 0.9 * d, ty0 = cy - R * 0.1;
  const tx1 = cx - (R + 6 * s) * d, ty1 = cy + R * 0.45 + tsw * 0.4;
  g.lineStyle(1.6 * s, col(NT.cowShade), alpha);
  g.beginPath();
  g.moveTo(tx0, ty0);
  g.lineTo((tx0 + tx1) / 2 - 2 * s * d, (ty0 + ty1) / 2 - 1 * s);
  g.lineTo(tx1, ty1);
  g.strokePath();
  drawCritterBall(g, tx1, ty1 + 1 * s, 2.2 * s, col(NT.cowSpot), alpha);
  // Ears flop out to the sides, under the orb's rim.
  for (const side of [-1, 1]) {
    const ex = cx + side * R * 0.95 + d * R * 0.1;
    const ey = cy - R * 0.45 + Math.sin(walk * 0.5 + side) * 0.6 * s;
    g.fillStyle(col(NT.cowShade), alpha);
    g.fillEllipse(ex, ey, 7 * s, 4 * s);
    g.fillStyle(col(NT.cowNose), alpha * 0.8);
    g.fillEllipse(ex, ey, 4 * s, 2 * s);
  }
  // The body.
  drawCritterOrb(g, cx, cy, R, col(NT.cow), alpha);
  // Patches, kept on the back half so the face stays clean.
  g.fillStyle(col(NT.cowSpot), alpha * 0.9);
  g.fillEllipse(cx - R * 0.42 * d, cy - R * 0.38, R * 0.62, R * 0.44);
  g.fillEllipse(cx - R * 0.52 * d, cy + R * 0.3, R * 0.34, R * 0.3);
  g.fillEllipse(cx - R * 0.06 * d, cy + R * 0.58, R * 0.28, R * 0.18);
  drawCritterGlint(g, cx, cy, R, alpha);
  // Horns on the crown, curving up and out.
  for (const side of [-1, 1]) {
    const hx = cx + side * R * 0.42 + d * R * 0.08;
    const hy = cy - R * 0.78;
    g.fillStyle(col(shadeDark(NT.horn, 0.25)), alpha);
    g.fillTriangle(hx - 2.2 * s, hy + 1.5 * s, hx + 2.2 * s, hy + 1.5 * s, hx + side * 3.2 * s, hy - 6.5 * s);
    g.fillStyle(col(NT.horn), alpha);
    g.fillTriangle(hx - 1.4 * s, hy + 0.8 * s, hx + 1.4 * s, hy + 0.8 * s, hx + side * 3 * s, hy - 5.8 * s);
  }
  // Snout: a pink pad on the front of the orb, chewing.
  const chewWob = chew > 0 ? Math.sin(walk * 3 + seed) * 0.6 * s : 0;
  const sx = cx + R * 0.5 * d;
  const sy = cy + R * 0.44 + chewWob;
  g.fillStyle(col(shadeDark(NT.cowNose, 0.2)), alpha);
  g.fillEllipse(sx, sy + 0.5 * s, R * 0.88, R * 0.56);
  g.fillStyle(col(NT.cowNose), alpha);
  g.fillEllipse(sx, sy, R * 0.82, R * 0.48);
  g.fillStyle(col(shadeDark(NT.cowNose, 0.55)), alpha);
  g.fillCircle(sx - R * 0.16, sy, 0.9 * s);
  g.fillCircle(sx + R * 0.16, sy, 0.9 * s);
  // Eyes.
  drawCritterEyes(g, cx, cy, R, d > 0 ? 0 : Math.PI, alpha, rage
    ? { glow: col(0xff2a2a), brow: 1, squint: 0.25 }
    : { squint: chew * 0.6 });
  hooves.filter(h => !h.far).forEach(hoof);
  if (rage) {
    // Steam from the nostrils.
    for (let i = 0; i < 2; i++) {
      const k = ((walk * 0.15 + i * 0.5) % 1);
      g.fillStyle(0xffffff, (1 - k) * 0.5 * alpha);
      g.fillCircle(sx + (R * 0.4 + k * 8 * s) * d, sy - k * 3 * s, (1.5 + k * 2) * s);
    }
  }
}

/**
 * The angry red wolf on the fighters' body plan: a red orb with a pale belly, pointed ears, a
 * muzzle that snaps open on a bite, a fluffy tail of little balls, ball paws. Ears flatten and the
 * tail tucks when it flees; on the hunt its eyes glow under angry brows.
 */
export function drawWolf(
  g: Phaser.GameObjects.Graphics, col: NatureColorFn, x: number, y: number, dir: number, run: number,
  scale: number, alpha: number, bite: number, fleeing: boolean,
): void {
  const s = scale;
  const d = dir >= 0 ? 1 : -1;
  const R = 12 * s;
  const bob = Math.abs(Math.sin(run)) * 2 * s;
  const cx = x + bite * 3 * s * d;
  const cy = y - 2.5 * s - bob;
  const feetY = y + 9.5 * s;
  const pr = 3.1 * s;
  g.fillStyle(col(NT.shadow), 0.25 * alpha);
  g.fillEllipse(x, y + 11.5 * s, 30 * s, 6.5 * s);
  const paws = [
    { ox: -6, ph: Math.PI + 0.6, far: true }, { ox: 6, ph: 0.6, far: true },
    { ox: -8.5, ph: 0, far: false }, { ox: 8.5, ph: Math.PI, far: false },
  ];
  const paw = (p: typeof paws[number]): void => {
    const sw = Math.sin(run + p.ph);
    const px = cx + (p.ox + sw * 3.5) * s * d;
    const py = feetY - Math.max(0, sw) * 3 * s - (p.far ? 1 * s : 0);
    drawCritterBall(g, px, py, p.far ? pr * 0.9 : pr, col(p.far ? NT.wolfDark : NT.wolf), alpha);
  };
  paws.filter(p => p.far).forEach(paw);
  // Fluffy tail: a chain of balls, up and wagging on the hunt, tucked low when fleeing.
  const lift = fleeing ? 0.7 : -0.9;
  for (let i = 4; i >= 0; i--) {
    const k = i / 4;
    const wag = Math.sin(run * 0.8 - k * 1.5) * 2.5 * s * k;
    const tx = cx - (R * 0.8 + k * 10 * s) * d;
    const ty = cy + R * 0.15 + lift * k * 9 * s + wag;
    const tr = (3.6 - k * 0.6) * s;
    g.fillStyle(col(NT.wolfDark), alpha);
    g.fillCircle(tx, ty, tr);
    g.fillStyle(col(i === 4 ? NT.wolfBelly : NT.wolf), alpha);
    g.fillCircle(tx - 0.4 * s * d, ty - 0.5 * s, tr * 0.72);
  }
  // Ears: tall and forward on the hunt, laid flat back when fleeing.
  for (const side of [-1, 1]) {
    const bx = cx + side * R * 0.42 + d * R * 0.1;
    const by = cy - R * 0.7;
    const tipX = fleeing ? bx - d * 7 * s : bx + side * 1.5 * s + d * 1.5 * s;
    const tipY = fleeing ? by + 1 * s : by - 8 * s;
    g.fillStyle(col(NT.wolfDark), alpha);
    g.fillTriangle(bx - 3.6 * s, by + 2 * s, bx + 3.6 * s, by + 2 * s, tipX, tipY);
    g.fillStyle(col(NT.wolfBelly), alpha * 0.85);
    g.fillTriangle(bx - 1.8 * s, by + 1.2 * s, bx + 1.8 * s, by + 1.2 * s, (bx + tipX * 2) / 3, (by + tipY * 2) / 3);
  }
  // The body, with a pale belly patch and a bristle of darker fur along the back.
  drawCritterOrb(g, cx, cy, R, col(NT.wolf), alpha);
  g.fillStyle(col(NT.wolfBelly), alpha * 0.7);
  g.fillEllipse(cx + R * 0.1 * d, cy + R * 0.55, R * 0.95, R * 0.42);
  g.fillStyle(col(NT.wolfDark), alpha * 0.85);
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 - d * (0.55 + i * 0.32);
    const fx = cx + Math.cos(a) * R * 0.92;
    const fy = cy + Math.sin(a) * R * 0.92;
    const ox = Math.cos(a) * 3.2 * s, oy = Math.sin(a) * 3.2 * s;
    g.fillTriangle(fx - oy * 0.5, fy + ox * 0.5, fx + oy * 0.5, fy - ox * 0.5, fx + ox, fy + oy);
  }
  drawCritterGlint(g, cx, cy, R, alpha);
  // Muzzle: a small lit ball on the front of the face, jaw dropping on a bite.
  const jaw = bite * 4.5 * s;
  const mx = cx + R * 0.72 * d + bite * 1.5 * s * d;
  const my = cy + R * 0.28;
  const mr = R * 0.42;
  if (jaw > 0.3) {
    g.fillStyle(col(NT.crack), alpha);
    g.fillEllipse(mx + 1 * s * d, my + mr * 0.5 + jaw * 0.5, mr * 1.6, mr * 0.7 + jaw);
    g.fillStyle(col(NT.fang), alpha);
    for (const f of [-0.35, 0.35]) {
      const fx = mx + (f + 0.25) * mr * d;
      g.fillTriangle(fx - 1 * s, my + mr * 0.35, fx + 1 * s, my + mr * 0.35, fx, my + mr * 0.35 + 2.6 * s);
      g.fillTriangle(fx - 1 * s, my + mr * 0.65 + jaw, fx + 1 * s, my + mr * 0.65 + jaw, fx, my + mr * 0.65 + jaw - 2.6 * s);
    }
    g.fillStyle(col(NT.wolfLit), alpha);
    g.fillEllipse(mx + 1 * s * d, my + mr * 0.8 + jaw, mr * 1.3, mr * 0.45);
  }
  g.fillStyle(col(NT.wolfDark), alpha);
  g.fillCircle(mx, my, mr);
  g.fillStyle(col(NT.wolfLit), alpha);
  g.fillCircle(mx - 0.3 * s * d, my - 0.4 * s, mr * 0.82);
  g.fillStyle(0xffffff, alpha * 0.4);
  g.fillCircle(mx - mr * 0.3, my - mr * 0.35, mr * 0.25);
  drawCritterBall(g, mx + mr * 0.8 * d, my - mr * 0.15, 1.8 * s, col(NT.cowSpot), alpha);
  // Eyes: glowing slits under angry brows on the hunt, wide and worried on the run.
  drawCritterEyes(g, cx - R * 0.05 * d, cy, R, d > 0 ? 0 : Math.PI, alpha, fleeing
    ? { brow: -1, browColor: col(NT.wolfDark) }
    : { glow: col(NT.eyeGlow), squint: 0.35, brow: 1, browColor: col(NT.wolfDark) });
  paws.filter(p => !p.far).forEach(paw);
}

/** Photosynthesis: a shaft of sunlight down onto the caster. `k` 0…1 over its life. */
export function drawSunbeam(g: Phaser.GameObjects.Graphics, col: NatureColorFn, x: number, y: number, top: number, k: number, power: number): void {
  const a = Math.sin(Math.min(1, k) * Math.PI);
  const w = 26 + 34 * power;
  g.fillStyle(col(NT.sun), 0.16 * a);
  g.fillTriangle(x - w * 0.4, top, x + w * 0.4, top, x + w, y + 20);
  g.fillTriangle(x - w * 0.4, top, x - w, y + 20, x + w, y + 20);
  g.fillStyle(col(NT.sunLit), 0.22 * a);
  g.fillTriangle(x - w * 0.15, top, x + w * 0.15, top, x + w * 0.45, y + 18);
  g.fillTriangle(x - w * 0.15, top, x - w * 0.45, y + 18, x + w * 0.45, y + 18);
  g.fillStyle(col(NT.sun), 0.25 * a);
  g.fillEllipse(x, y + 18, w * 2, 16);
}

/** A lightning warning on the ground: a closing ring. */
export function drawStrikeWarn(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, k: number): void {
  g.fillStyle(NT.boltGlow, 0.08 + 0.14 * k);
  g.fillCircle(x, y, r);
  g.lineStyle(2, NT.bolt, 0.35 + 0.5 * k);
  g.strokeCircle(x, y, r * (1.3 - 0.3 * k));
}

/** A lightning bolt from the top of the arena down to (x, y), fading with `k` 0…1. */
export function drawLightning(g: Phaser.GameObjects.Graphics, x: number, y: number, top: number, r: number, k: number, seed: number): void {
  const a = 1 - k;
  const pts: Array<{ x: number; y: number }> = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const j = i === 0 || i === n ? 0 : Math.sin(seed * 31 + i * 17.3) * 16;
    pts.push({ x: x + j + (1 - u) * Math.sin(seed) * 30, y: top + (y - top) * u });
  }
  const stroke = (w: number, c: number, al: number): void => {
    g.lineStyle(w, c, al);
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.strokePath();
  };
  stroke(9, NT.boltGlow, 0.35 * a);
  stroke(4, NT.bolt, 0.9 * a);
  stroke(1.5, 0xffffff, a);
  g.fillStyle(NT.bolt, 0.5 * a);
  g.fillCircle(x, y, r * (0.6 + 0.6 * k));
  g.fillStyle(0xffffff, 0.6 * a);
  g.fillCircle(x, y, r * 0.35 * (1 - k * 0.5));
}

/** An earthquake crack between two points. `k` 0…1 opening, then glowing. */
export function drawQuakeLine(
  g: Phaser.GameObjects.Graphics, col: NatureColorFn, ax: number, ay: number, bx: number, by: number,
  open: number, fade: number, t: number, seed: number,
): void {
  const len = Math.hypot(bx - ax, by - ay);
  const n = Math.max(6, Math.round(len / 26));
  const nx = -(by - ay) / Math.max(1, len);
  const ny = (bx - ax) / Math.max(1, len);
  const reach = Math.min(1, open);
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * reach;
    const j = Math.sin(seed * 13 + i * 2.7) * 7;
    pts.push({ x: ax + (bx - ax) * u + nx * j, y: ay + (by - ay) * u + ny * j });
  }
  const stroke = (w: number, c: number, al: number): void => {
    g.lineStyle(w, c, al);
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.strokePath();
  };
  stroke(16, col(NT.rockDark), 0.45 * fade);
  stroke(8, col(NT.crack), 0.95 * fade);
  stroke(3, col(NT.crackGlow), (0.5 + 0.3 * Math.sin(t * 8 + seed)) * fade);
  // Rubble chips along the edges.
  g.fillStyle(col(NT.rockLit), 0.8 * fade);
  for (let i = 1; i < pts.length - 1; i += 2) {
    const p = pts[i];
    g.fillRect(p.x + nx * 9 - 1.5, p.y + ny * 9 - 1.5, 3, 3);
    g.fillRect(p.x - nx * 10 - 1, p.y - ny * 10 - 1, 2.5, 2.5);
  }
}

/** The volcano at the top of the arena, erupting. `rise` 0…1 as it pushes up out of the ground. */
export function drawVolcano(g: Phaser.GameObjects.Graphics, col: NatureColorFn, x: number, y: number, scale: number, rise: number, t: number): void {
  const s = scale * Phaser.Math.Easing.Back.Out(Math.min(1, rise));
  if (s <= 0.02) return;
  const base = y + 40 * scale;
  const topY = base - 70 * s;
  // Glow of the crater.
  g.fillStyle(col(NT.lava), 0.18);
  g.fillCircle(x, topY, 40 * s + Math.sin(t * 6) * 3);
  // The cone.
  g.fillStyle(col(NT.rockDark), 1);
  g.fillTriangle(x - 80 * s, base, x + 80 * s, base, x + 16 * s, topY);
  g.fillTriangle(x - 80 * s, base, x - 16 * s, topY, x + 16 * s, topY);
  g.fillStyle(col(NT.rock), 1);
  g.fillTriangle(x - 66 * s, base, x + 10 * s, base, x - 12 * s, topY + 4 * s);
  g.fillStyle(col(NT.rockLit), 0.8);
  g.fillTriangle(x - 52 * s, base, x - 30 * s, base, x - 14 * s, topY + 10 * s);
  // Lava rivers down the flanks.
  g.fillStyle(col(NT.lava), 1);
  g.fillTriangle(x - 6 * s, topY + 2 * s, x + 4 * s, topY + 2 * s, x - 22 * s, base - 6 * s);
  g.fillTriangle(x + 4 * s, topY + 2 * s, x + 12 * s, topY + 4 * s, x + 34 * s, base - 4 * s);
  g.fillStyle(col(NT.lavaLit), 0.9);
  g.fillTriangle(x - 3 * s, topY + 3 * s, x + 2 * s, topY + 3 * s, x - 15 * s, base - 14 * s);
  // The crater mouth, molten.
  g.fillStyle(col(NT.lava), 1);
  g.fillEllipse(x, topY, 34 * s, 9 * s);
  g.fillStyle(col(NT.lavaCore), 0.9);
  g.fillEllipse(x, topY - 1 * s, 20 * s, 4 * s);
  // Smoke pouring up.
  for (let i = 0; i < 5; i++) {
    const k = (t * 0.5 + i / 5) % 1;
    g.fillStyle(col(NT.ash), (1 - k) * 0.55);
    g.fillCircle(x + Math.sin(i * 1.9 + t) * 12 * s, topY - k * 70 * s, (8 + k * 18) * s);
  }
}

/** A lava pool spilling from the volcano. `r` its radius. */
export function drawLavaPool(g: Phaser.GameObjects.Graphics, col: NatureColorFn, x: number, y: number, r: number, t: number, seed: number, alpha: number): void {
  g.fillStyle(col(NT.rockDark), 0.7 * alpha);
  g.fillEllipse(x, y, r * 2.2, r * 1.5);
  g.fillStyle(col(NT.lava), 0.95 * alpha);
  g.fillEllipse(x, y, r * 2, r * 1.32);
  g.fillStyle(col(NT.lavaLit), 0.8 * alpha);
  g.fillEllipse(x + Math.sin(t * 1.4 + seed) * r * 0.2, y - r * 0.1, r * 1.1, r * 0.6);
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.9 + i / 3 + seed) % 1;
    g.fillStyle(col(NT.lavaCore), (1 - k) * 0.8 * alpha);
    g.fillCircle(x + Math.sin(seed * 5 + i * 2.1) * r * 0.6, y + Math.cos(seed * 3 + i) * r * 0.35, 1.5 + k * 2.5);
  }
}

/** A lobbed magma chunk in flight. */
export function drawMagmaChunk(g: Phaser.GameObjects.Graphics, col: NatureColorFn, x: number, y: number, size: number, spin: number): void {
  g.fillStyle(col(NT.lava), 0.25);
  g.fillCircle(x, y, size * 1.8);
  g.fillStyle(col(NT.rockDark), 1);
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = spin + (i / 6) * TAU;
    const r = size * (0.8 + 0.25 * Math.sin(i * 2.3));
    pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * r, y + Math.sin(a) * r));
  }
  g.fillPoints(pts, true);
  g.fillStyle(col(NT.lava), 1);
  g.fillCircle(x + Math.cos(spin) * size * 0.2, y + Math.sin(spin) * size * 0.2, size * 0.45);
  g.fillStyle(col(NT.lavaCore), 0.9);
  g.fillCircle(x + Math.cos(spin) * size * 0.2, y + Math.sin(spin) * size * 0.2, size * 0.2);
}

/** Where a magma chunk will land: a ring that closes and reddens. */
export function drawChunkWarn(g: Phaser.GameObjects.Graphics, col: NatureColorFn, x: number, y: number, r: number, k: number): void {
  g.fillStyle(col(NT.lava), 0.06 + 0.16 * k);
  g.fillCircle(x, y, r);
  g.lineStyle(2, col(NT.lavaLit), 0.3 + 0.5 * k);
  g.strokeCircle(x, y, r * (1.25 - 0.25 * k));
}

/** A blast of fire and rock where a chunk lands. */
export function drawBlast(g: Phaser.GameObjects.Graphics, col: NatureColorFn, x: number, y: number, r: number, k: number): void {
  const a = 1 - k;
  g.fillStyle(col(NT.lava), 0.5 * a);
  g.fillCircle(x, y, r * (0.5 + 0.6 * k));
  g.fillStyle(col(NT.lavaCore), 0.6 * a);
  g.fillCircle(x, y, r * 0.4 * (1 - k * 0.5));
  g.fillStyle(col(NT.rockLit), a);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU + 0.4;
    g.fillRect(x + Math.cos(ang) * r * k - 2, y + Math.sin(ang) * r * k - 2, 4, 4);
  }
}

/** A puff of dirt or dust. */
export function drawDust(g: Phaser.GameObjects.Graphics, color: number, x: number, y: number, r: number, k: number): void {
  g.fillStyle(color, (1 - k) * 0.5);
  g.fillCircle(x, y - k * 6, r * (0.5 + 0.7 * k));
}

/** The scalded earth overlay over the whole arena while grass cannot grow. */
export function drawScorch(g: Phaser.GameObjects.Graphics, col: NatureColorFn, b: Phaser.Geom.Rectangle, k: number, t: number): void {
  if (k <= 0) return;
  g.fillStyle(col(NT.ash), 0.22 * k);
  g.fillRect(b.left, b.top, b.width, b.height);
  // Embers drifting up off the cooling ground.
  for (let i = 0; i < 18; i++) {
    const fx = b.left + ((i * 137.5) % b.width);
    const pk = (t * 0.25 + i * 0.13) % 1;
    g.fillStyle(col(NT.crackGlow), (1 - pk) * 0.45 * k);
    g.fillCircle(fx + Math.sin(t + i) * 8, b.bottom - pk * b.height, 1.4);
  }
}
