import Phaser from 'phaser';
import {
  AvatarSpec, BaseAvatar, ColorFn, TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb,
} from './ElementVisuals';
import type { ItemId, PixelKind } from './SignalDefs';
import { PIXEL_COLORS } from './SignalDefs';

type G = Phaser.GameObjects.Graphics;

/** Signal's palette: purple plastic, a cold blue screen glow, studio pink and gold. */
export const SG = {
  case: 0x4a3470,
  caseLit: 0x6e52a3,
  caseDark: 0x261a3d,
  screen: 0x0c1824,
  glow: 0x8ff0ff,
  pink: 0xff4fa3,
  pinkLit: 0xff9ccc,
  gold: 0xffc93c,
  goldDark: 0xb8841e,
  white: 0xffffff,
  black: 0x0a0a10,
  mic: 0x2b2b36,
  grill: 0xc4ccd8,
  red: 0xff4455,
  green: 0x55e07a,
};

export function hash(seed: number, i: number): number {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** TV static in a rect: grey speckle that changes every frame. */
export function drawStatic(g: G, x: number, y: number, w: number, h: number, t: number, alpha: number, cell = 3): void {
  const frame = Math.floor(t * 24);
  g.fillStyle(0x15151c, alpha);
  g.fillRect(x, y, w, h);
  const cols = Math.max(1, Math.floor(w / cell)), rows = Math.max(1, Math.floor(h / cell));
  const n = Math.min(700, Math.floor(cols * rows * 0.35));
  for (let i = 0; i < n; i++) {
    const cx = Math.floor(hash(frame, i) * cols), cy = Math.floor(hash(frame + 7, i) * rows);
    const v = hash(frame + 3, i);
    g.fillStyle(v > 0.5 ? 0xd8dde6 : 0x6a6f7a, alpha * (0.5 + v * 0.5));
    g.fillRect(x + cx * cell, y + cy * cell, cell, cell);
  }
}

/** A pixel face (two eyes, a smile) on a screen centred at (x, y). `px` is the pixel size. */
export function drawPixelFace(g: G, x: number, y: number, px: number, alpha: number, col = SG.glow, look = 0): void {
  g.fillStyle(col, alpha);
  const lx = Math.round(Math.cos(look) * px * 0.6);
  g.fillRect(x - px * 3 + lx, y - px * 2, px * 2, px * 2);
  g.fillRect(x + px + lx, y - px * 2, px * 2, px * 2);
  g.fillRect(x - px * 3, y + px * 1, px, px);
  g.fillRect(x + px * 2, y + px * 1, px, px);
  g.fillRect(x - px * 2, y + px * 2, px * 4, px);
}

/** A small CRT on stubby legs — Broadcast's TV. `on` 0..1 (switching on/off), face shown or static. */
export function drawPropTv(g: G, x: number, y: number, on: number, face: boolean, t: number, col: ColorFn = (c) => c, alpha = 1): void {
  if (on <= 0.01) return;
  const w = 40 * (0.6 + on * 0.4), h = 32 * (0.6 + on * 0.4);
  g.fillStyle(0x000000, 0.25 * alpha);
  g.fillEllipse(x, y + h / 2 + 7, w * 0.9, 7);
  g.lineStyle(2, col(SG.caseDark), alpha);
  g.lineBetween(x - w * 0.3, y + h / 2, x - w * 0.36, y + h / 2 + 6);
  g.lineBetween(x + w * 0.3, y + h / 2, x + w * 0.36, y + h / 2 + 6);
  g.lineBetween(x - 3, y - h / 2, x - 11, y - h / 2 - 11);
  g.lineBetween(x + 3, y - h / 2, x + 12, y - h / 2 - 10);
  g.fillStyle(col(SG.pink), alpha);
  g.fillCircle(x - 11, y - h / 2 - 11, 2);
  g.fillCircle(x + 12, y - h / 2 - 10, 2);
  g.fillStyle(col(SG.case), alpha);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 6);
  g.fillStyle(col(SG.caseLit), alpha);
  g.fillRoundedRect(x - w / 2 + 2, y - h / 2 + 2, w - 4, 4, 2);
  const sw = w - 10, sh = h - 9;
  const sx = x - sw / 2, sy = y - h / 2 + 4;
  if (on < 1) {
    // Switching: a bright line that opens into the picture (or closes to a dot).
    g.fillStyle(SG.screen, alpha);
    g.fillRect(sx, sy, sw, sh);
    g.fillStyle(0xffffff, alpha * on);
    g.fillRect(x - sw / 2 * on, y - 2, sw * on, 2 + sh * Math.max(0, on - 0.6));
    return;
  }
  if (face) {
    g.fillStyle(col(SG.screen), alpha);
    g.fillRect(sx, sy, sw, sh);
    g.fillStyle(col(SG.glow), 0.12 * alpha);
    g.fillRect(sx, sy, sw, sh);
    drawPixelFace(g, x, sy + sh / 2, 2, alpha, col(SG.glow));
  } else {
    drawStatic(g, sx, sy, sw, sh, t, alpha, 2);
  }
  g.lineStyle(1, 0x000000, 0.4 * alpha);
  g.strokeRect(sx, sy, sw, sh);
}

/** The flying face: a glowing pixel face in a little screen-shaped halo. */
export function drawFlyingFace(g: G, x: number, y: number, ang: number, col: ColorFn, alpha = 1): void {
  for (let i = 1; i <= 4; i++) {
    g.fillStyle(col(SG.glow), 0.12 * alpha * (1 - i / 5));
    g.fillRect(x - Math.cos(ang) * i * 7 - 9, y - Math.sin(ang) * i * 7 - 7, 18, 14);
  }
  g.fillStyle(col(SG.screen), 0.85 * alpha);
  g.fillRoundedRect(x - 12, y - 9, 24, 18, 3);
  g.lineStyle(1.5, col(SG.glow), alpha);
  g.strokeRoundedRect(x - 12, y - 9, 24, 18, 3);
  drawPixelFace(g, x, y, 2, alpha, col(SG.glow), ang);
}

// ── Appraisal valuables ─────────────────────────────────────────────────────

/** One valuable at (x, y), about `s` px across, turned `rot`. */
export function drawItem(g: G, id: ItemId, x: number, y: number, s: number, rot: number, alpha = 1): void {
  const k = s / 20;
  const c = Math.cos(rot), sn = Math.sin(rot);
  const P = (dx: number, dy: number): [number, number] => [x + (dx * c - dy * sn) * k, y + (dx * sn + dy * c) * k];
  const circ = (dx: number, dy: number, r: number, col: number, a = 1): void => {
    const [px, py] = P(dx, dy);
    g.fillStyle(col, alpha * a);
    g.fillCircle(px, py, r * k);
  };
  const poly = (pts: Array<[number, number]>, col: number, a = 1): void => {
    g.fillStyle(col, alpha * a);
    g.fillPoints(pts.map(([dx, dy]) => { const [px, py] = P(dx, dy); return new Phaser.Math.Vector2(px, py); }), true);
  };
  switch (id) {
    case 'duck':
      circ(0, 2, 7, 0xe8b400); circ(0, 2, 6, 0xffd93b);
      circ(4, -5, 4.5, 0xffd93b);
      poly([[7.5, -5.5], [11.5, -4.5], [7.5, -3]], 0xff8a1f);
      circ(5, -6, 1, 0x111111);
      circ(-2, 0, 2.2, 0xfff3a0, 0.7);
      break;
    case 'watch':
      poly([[-3, -10], [3, -10], [3, 10], [-3, 10]], 0x6b4a2a);
      circ(0, 0, 7, 0xb8841e); circ(0, 0, 5.6, 0xf2f2ea);
      {
        const [a1, b1] = P(0, 0), [a2, b2] = P(0, -4), [a3, b3] = P(3, 0);
        g.lineStyle(1.2 * k, 0x222222, alpha);
        g.lineBetween(a1, b1, a2, b2);
        g.lineBetween(a1, b1, a3, b3);
      }
      break;
    case 'ring': {
      const [cx, cy] = P(0, 3);
      g.lineStyle(2.6 * k, 0xd9a623, alpha);
      g.strokeCircle(cx, cy, 6 * k);
      poly([[0, -9], [4, -5], [0, -1], [-4, -5]], 0x9ff3ff);
      poly([[0, -9], [4, -5], [0, -5]], 0xe6ffff, 0.8);
      break;
    }
    case 'trophy':
      poly([[-7, -9], [7, -9], [5, 1], [-5, 1]], 0xffc93c);
      poly([[-2, 1], [2, 1], [2, 6], [-2, 6]], 0xd99a1e);
      poly([[-6, 6], [6, 6], [6, 9], [-6, 9]], 0x6b4a2a);
      circ(-8, -5, 3, 0xffc93c); circ(8, -5, 3, 0xffc93c);
      circ(-8, -5, 1.6, 0x000000, 0); circ(-3, -6, 1.6, 0xfff3b0, 0.8);
      break;
    case 'crown':
      poly([[-9, 6], [9, 6], [10, -6], [5, 0], [0, -9], [-5, 0], [-10, -6]], 0xffc93c);
      poly([[-9, 6], [9, 6], [9, 3], [-9, 3]], 0xd99a1e);
      circ(0, -9, 1.8, 0xff3355); circ(-10, -6, 1.6, 0x3aa8ff); circ(10, -6, 1.6, 0x55e07a);
      circ(0, 1, 2, 0xff3355);
      break;
    case 'diamond':
      poly([[-10, -3], [-5, -9], [5, -9], [10, -3], [0, 10]], 0x8ff0ff);
      poly([[-10, -3], [10, -3], [0, 10]], 0x5fd3f0);
      poly([[-5, -9], [0, -3], [5, -9]], 0xe6ffff, 0.9);
      circ(-3, -6, 1.4, 0xffffff, 0.9);
      break;
  }
}

// ── 8-bit fighters (the Game channel) ───────────────────────────────────────

const PIX = {
  fire: ['..XX..', '.XXXX.', 'XXOOXX', 'XOWOWX', 'XXOOXX', '.XXXX.'],
  water: ['..X...', '.XXX..', 'XXWXWX', 'XXXXXX', 'XXXXXX', '.XXXX.'],
  life: ['.X..X.', 'XXXXXX', 'XWXXWX', 'XXXXXX', '.XXXX.', 'X.XX.X'],
};

/** A blocky 6×6 element sprite, `px` per pixel, facing right (dir 1) or left (dir -1). */
export function drawPixelSprite(g: G, kind: PixelKind, x: number, y: number, px: number, dir: number, alpha = 1, flash = 0): void {
  const rows = PIX[kind];
  const base = flash > 0 ? 0xffffff : PIXEL_COLORS[kind];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      const ch = rows[r][dir > 0 ? c : rows[r].length - 1 - c];
      if (ch === '.') continue;
      g.fillStyle(ch === 'W' ? 0xffffff : ch === 'O' ? 0xffe066 : base, alpha);
      g.fillRect(x + (c - 3) * px, y + (r - 3) * px, px, px);
    }
  }
}

// ── Penguins (the Nature channel) ───────────────────────────────────────────

/** A penguin in the critter body plan: round orb, ball feet, big round eyes, beak and a scarf. */
export function drawPenguin(g: G, x: number, y: number, r: number, scarf: number, look: number, alpha = 1, rage = 0): void {
  drawCritterBall(g, x - r * 0.45, y + r * 0.85, r * 0.32, 0xff9a2a, alpha);
  drawCritterBall(g, x + r * 0.45, y + r * 0.85, r * 0.32, 0xff9a2a, alpha);
  drawCritterOrb(g, x, y, r, rage > 0 ? 0x5a1d2a : 0x2a3140, alpha);
  g.fillStyle(0xf4f7fb, alpha);
  g.fillEllipse(x, y + r * 0.2, r * 1.15, r * 1.2);
  drawCritterGlint(g, x, y, r, alpha);
  drawCritterEyes(g, x, y - r * 0.15, r, look, alpha, rage > 0 ? { brow: 1, browColor: 0xff2233, glow: 0xff4455 } : {});
  const bx = x + Math.cos(look) * r * 0.5, by = y + r * 0.12;
  g.fillStyle(0xff9a2a, alpha);
  g.fillTriangle(bx - r * 0.2, by - r * 0.14, bx - r * 0.2, by + r * 0.14, bx + Math.cos(look) * r * 0.35, by);
  g.fillStyle(scarf, alpha);
  g.fillRect(x - r * 0.75, y + r * 0.45, r * 1.5, r * 0.26);
  g.fillRect(x + r * 0.4, y + r * 0.45, r * 0.24, r * 0.6);
}

// ── Cowboys (the History channel) ───────────────────────────────────────────

/** A cowboy in the critter body plan: orb body, hat, bandana, ball hand with a revolver. */
export function drawCowboy(g: G, x: number, y: number, r: number, dir: number, body: number, alpha = 1, redEye = 0, recoil = 0): void {
  g.fillStyle(0x000000, 0.25 * alpha);
  g.fillEllipse(x, y + r * 1.05, r * 1.8, r * 0.4);
  drawCritterBall(g, x - r * 0.4, y + r * 0.95, r * 0.3, 0x5a3a22, alpha);
  drawCritterBall(g, x + r * 0.4, y + r * 0.95, r * 0.3, 0x5a3a22, alpha);
  drawCritterOrb(g, x, y, r, body, alpha);
  drawCritterGlint(g, x, y, r, alpha);
  drawCritterEyes(g, x, y - r * 0.1, r, dir > 0 ? 0 : Math.PI, alpha, redEye > 0 ? { glow: 0xff2233, brow: 1, browColor: 0x330000 } : { brow: 0.4, browColor: 0x3a2412 });
  g.fillStyle(0xd23a3a, alpha);
  g.fillTriangle(x - r * 0.6, y + r * 0.35, x + r * 0.6, y + r * 0.35, x, y + r * 0.8);
  // Hat.
  g.fillStyle(0x6b4423, alpha);
  g.fillEllipse(x, y - r * 0.78, r * 2.3, r * 0.4);
  g.fillRoundedRect(x - r * 0.62, y - r * 1.5, r * 1.24, r * 0.78, r * 0.2);
  g.fillStyle(0x3a2412, alpha);
  g.fillRect(x - r * 0.62, y - r * 0.95, r * 1.24, r * 0.16);
  // Gun hand.
  const hx = x + dir * (r * 1.15 - recoil * 4), hy = y + r * 0.2 - recoil * 3;
  g.fillStyle(0x333333, alpha);
  g.fillRect(dir > 0 ? hx : hx - r * 0.85, hy - r * 0.14, r * 0.85, r * 0.24);
  drawCritterBall(g, hx, hy, r * 0.3, body, alpha);
}

// ── Food (the Cooking channel) ──────────────────────────────────────────────

export const FOODS: Array<{ name: string; col: number; dark: number }> = [
  { name: 'Tomato', col: 0xe8412c, dark: 0x9c2416 },
  { name: 'Fish', col: 0x8fb8d9, dark: 0x4d6f8f },
  { name: 'Steak', col: 0xc0504d, dark: 0x7a2a28 },
  { name: 'Carrot', col: 0xff8a1f, dark: 0xb3570c },
  { name: 'Mushroom', col: 0xd9c2a0, dark: 0x8f7556 },
];

/** A whole ingredient or its chopped pieces (`chops` 0..max) or a cooked dish (`cook` tint 0..1, burnt >1). */
export function drawFood(g: G, idx: number, x: number, y: number, r: number, chops: number, max: number, cook = 0, alpha = 1): void {
  const f = FOODS[idx % FOODS.length];
  const tint = (c: number): number => {
    if (cook <= 0) return c;
    const target = cook > 1 ? 0x2a1a10 : 0x9a5a22;
    const k = Math.min(1, cook > 1 ? 0.6 + (cook - 1) * 2 : cook * 0.55);
    return Phaser.Display.Color.GetColor(
      Phaser.Math.Linear((c >> 16) & 255, (target >> 16) & 255, k),
      Phaser.Math.Linear((c >> 8) & 255, (target >> 8) & 255, k),
      Phaser.Math.Linear(c & 255, target & 255, k),
    );
  };
  const pieces = Math.min(max, chops);
  if (pieces <= 0) {
    g.fillStyle(tint(f.dark), alpha);
    g.fillEllipse(x, y, r * 2.1, r * 1.7);
    g.fillStyle(tint(f.col), alpha);
    g.fillEllipse(x - r * 0.05, y - r * 0.08, r * 1.9, r * 1.45);
    g.fillStyle(0xffffff, 0.45 * alpha);
    g.fillEllipse(x - r * 0.4, y - r * 0.35, r * 0.55, r * 0.3);
    if (idx % FOODS.length === 0 || idx % FOODS.length === 3) {
      g.fillStyle(0x4caf50, alpha);
      g.fillTriangle(x - r * 0.3, y - r * 0.7, x + r * 0.3, y - r * 0.7, x, y - r * 1.1);
    }
    return;
  }
  const n = pieces + 1;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + idx;
    const d = r * 0.55 * Math.min(1, pieces / max + 0.3);
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.6;
    g.fillStyle(tint(f.dark), alpha);
    g.fillCircle(px, py, r * 0.42);
    g.fillStyle(tint(f.col), alpha);
    g.fillCircle(px - 0.5, py - 0.5, r * 0.34);
  }
}

// ── The big TV ──────────────────────────────────────────────────────────────

/** The studio TV's casing around a screen rect, with knobs, the channel LED and rabbit ears. */
export function drawTvCasing(g: G, sx: number, sy: number, sw: number, sh: number, t: number, ledText: boolean, col: ColorFn, glowCol: number): void {
  const pad = 14;
  const x = sx - pad, y = sy - 8, w = sw + pad * 2 + 70, h = sh + 16;
  g.fillStyle(0x000000, 0.35);
  g.fillRoundedRect(x + 4, y + 5, w, h, 14);
  g.fillStyle(col(SG.caseDark), 1);
  g.fillRoundedRect(x, y, w, h, 14);
  g.fillStyle(col(SG.case), 1);
  g.fillRoundedRect(x + 3, y + 3, w - 6, h - 6, 12);
  g.fillStyle(col(SG.caseLit), 0.6);
  g.fillRoundedRect(x + 8, y + 4, w - 16, 4, 2);
  // Screen glass: a dark bezel and a soft glow round the picture.
  g.fillStyle(0x05060a, 1);
  g.fillRoundedRect(sx - 5, sy - 4, sw + 10, sh + 8, 8);
  g.fillStyle(glowCol, 0.08 + Math.sin(t * 3) * 0.02);
  g.fillRoundedRect(sx - 9, sy - 7, sw + 18, sh + 14, 10);
  // Control column: two knobs and a speaker grille.
  const cx = sx + sw + pad + 30;
  for (let i = 0; i < 2; i++) {
    const ky = sy + 22 + i * 34;
    g.fillStyle(col(SG.caseDark), 1);
    g.fillCircle(cx, ky, 12);
    g.fillStyle(0xc9c2d6, 1);
    g.fillCircle(cx, ky, 9.5);
    const a = t * (i ? -0.4 : 0.3) + i;
    g.lineStyle(2.5, 0x3a3348, 1);
    g.lineBetween(cx, ky, cx + Math.cos(a) * 8, ky + Math.sin(a) * 8);
  }
  for (let i = 0; i < 5; i++) {
    g.fillStyle(col(SG.caseDark), 1);
    g.fillRoundedRect(cx - 16, sy + 92 + i * 9, 32, 4, 2);
  }
  if (ledText) {
    g.fillStyle(0x200006, 1);
    g.fillRoundedRect(cx - 18, sy + h - 48, 36, 18, 3);
  }
}

// ── The character ───────────────────────────────────────────────────────────

const SIGNAL_AVATAR: AvatarSpec = {
  hands: [
    { r: 7, color: SG.caseDark, alpha: 0.95 },
    { r: 5.8, color: SG.case, alpha: 0.98 },
    { r: 3.2, color: SG.caseLit, alpha: 0.9, ox: -0.4, oy: -0.6 },
    { r: 1.3, color: SG.white, alpha: 0.85, ox: -1.8, oy: -1.8 },
  ],
  eyeWhite: 0xc8f8ff,
  eyePupil: 0x0c1824,
  squash: { div: 16, x: 0.2, y: 0.12 },
};

/**
 * Signal: a TV for a body — purple plastic, rabbit-ear antennae, a glowing screen whose face is
 * the rig's round eyes plus a pixel smile — with a microphone in the right hand. While the face is
 * away (Broadcast) the screen shows static and the eyes are hidden. Holding an Appraisal valuable,
 * it shows in the left hand.
 */
export class SignalAvatar extends BaseAvatar {
  /** The face has left the screen (Broadcast). */
  faceAway = false;
  /** 1 on a cast, decays: the screen flares. */
  flare = 0;
  /** The valuable held out (Appraisal), or null. */
  holding: ItemId | null = null;
  /** The remote is out (R) — a quick flash of it in the left hand. */
  remoteAt = -1e9;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, SIGNAL_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 400);
    this.eyesHidden = this.faceAway;
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(1, (arc) => arc.setFillStyle(this.tint(on ? SG.gold : SG.case), 0.98));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(0x000000, 0.3 * a);
    g.fillEllipse(x, y + 20, 36, 9);
    g.fillStyle(col(SG.glow), (0.08 + this.flare * 0.18) * a);
    g.fillCircle(x, y - 2, 26);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const w = 38, h = 32;
    g.fillStyle(col(SG.caseDark), alpha);
    g.fillRoundedRect(x - w / 2 - 1, y - h / 2 - 3, w + 2, h + 2, 9);
    g.fillStyle(col(SG.case), alpha);
    g.fillRoundedRect(x - w / 2 + 1, y - h / 2 - 1, w - 2, h - 2, 8);
    g.fillStyle(col(SG.caseLit), 0.7 * alpha);
    g.fillRoundedRect(x - w / 2 + 4, y - h / 2, w - 8, 3, 1.5);
    // The screen.
    const sw = 28, sh = 19, sx = x - sw / 2, sy = y - 13;
    if (this.faceAway) {
      drawStatic(g, sx, sy, sw, sh, this.t, alpha, 2);
    } else {
      g.fillStyle(col(SG.screen), alpha);
      g.fillRoundedRect(sx, sy, sw, sh, 3);
      g.fillStyle(col(SG.glow), (0.14 + this.flare * 0.25) * alpha);
      g.fillRoundedRect(sx, sy, sw, sh, 3);
      // Scanlines over the face.
      g.fillStyle(0x000000, 0.18 * alpha);
      for (let i = 1; i < sh; i += 3) g.fillRect(sx + 1, sy + i, sw - 2, 1);
      // The pixel smile under the round eyes.
      const mx = x + Math.cos(this.facing) * 1.5;
      g.fillStyle(col(SG.glow), alpha);
      g.fillRect(mx - 5, y + 1, 2, 2);
      g.fillRect(mx + 3, y + 1, 2, 2);
      g.fillRect(mx - 3, y + 3, 6, 2);
    }
    g.lineStyle(1, 0x000000, 0.5 * alpha);
    g.strokeRoundedRect(sx, sy, sw, sh, 3);
    // Knobs along the bottom lip.
    g.fillStyle(col(SG.pink), alpha);
    g.fillCircle(x + 11, y + 11, 2);
    g.fillStyle(0xc9c2d6, alpha);
    g.fillCircle(x + 5, y + 11, 1.6);
    g.fillStyle(col(SG.caseDark), alpha);
    g.fillRect(x - 13, y + 10, 10, 2);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    // Rabbit-ear antennae with pink tips, swaying.
    for (const side of [-1, 1]) {
      const sway = Math.sin(t * 2 + side) * 0.08;
      const a = -Math.PI / 2 + side * 0.45 + sway;
      const bx = x + side * 4, by = y - 19;
      const tx = bx + Math.cos(a) * 18, ty = by + Math.sin(a) * 18;
      g.lineStyle(1.6, col(0x9a9aa8), alpha);
      g.lineBetween(bx, by, tx, ty);
      g.fillStyle(col(SG.pink), alpha);
      g.fillCircle(tx, ty, 2.6);
      g.fillStyle(0xffffff, 0.6 * alpha);
      g.fillCircle(tx - 0.8, ty - 0.8, 0.9);
    }
    g.fillStyle(col(SG.caseDark), alpha);
    g.fillEllipse(x, y - 19, 10, 4);
    // The microphone, in the right hand, pointing along the aim.
    const hand = this.handPos(1);
    const a = this.facing - 0.5;
    const ex = hand.x + Math.cos(a) * 11, ey = hand.y + Math.sin(a) * 11;
    g.lineStyle(3.2, col(SG.mic), alpha);
    g.lineBetween(hand.x, hand.y, ex, ey);
    g.fillStyle(col(SG.grill), alpha);
    g.fillCircle(ex, ey, 4.4);
    g.fillStyle(0x6c7480, alpha);
    for (let i = -1; i <= 1; i++) g.fillRect(ex - 3, ey + i * 1.6 - 0.4, 6, 0.8);
    g.fillStyle(0xffffff, 0.7 * alpha);
    g.fillCircle(ex - 1.5, ey - 1.6, 1.1);
    // The left hand: a valuable held out, or the remote for a moment.
    const left = this.handPos(0);
    if (this.holding) {
      g.fillStyle(col(SG.gold), 0.18 * alpha);
      g.fillCircle(left.x, left.y - 12, 11);
      drawItem(g, this.holding, left.x, left.y - 12, 16, Math.sin(t * 5) * 0.15, alpha);
    } else if (t * 1000 - this.remoteAt < 600) {
      g.fillStyle(0x1d1d24, alpha);
      g.fillRoundedRect(left.x - 3, left.y - 13, 6, 13, 2);
      g.fillStyle(SG.red, alpha);
      g.fillCircle(left.x, left.y - 10, 1.2);
      g.lineStyle(1, 0xff6677, 0.5 * alpha);
      g.lineBetween(left.x, left.y - 14, left.x, left.y - 30);
    }
  }

  /** The kit's clock for `remoteAt` stamps. */
  get clock(): number { return this.t * 1000; }
}
