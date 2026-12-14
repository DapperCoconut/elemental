import Phaser from 'phaser';
import {
  AvatarSpec, BaseAvatar, ColorFn, TAU, drawCritterBall, drawCritterEyes, drawCritterOrb,
} from './ElementVisuals';

/**
 * Harvest — a cultist in a wendigo skull hung with charms, carrying a small ritual knife. Everything
 * HarvestKit puts on the field is painted here: the three seeds and what they grow into (three
 * stages each), the amalgams a Ritual makes of them (spitter blooms, mortar plants, the walking
 * Feaster), pollen, the Egg of Fate and the Being of Shadows, the Mimic and the cracked body it
 * crawls out of, the grinning demon, and the screen-space horrors (edge fog, hands, eyes, the two
 * jumpscare faces).
 */

export const HV = {
  robe: 0x3a2548,
  robeLit: 0x6a4a86,
  bone: 0xe6dcc4,
  boneDark: 0x9c8f76,
  antler: 0x6b5a48,
  antlerLit: 0x9a8468,
  charm: 0xc9a34a,
  purple: 0x9a4fd6,
  purpleLit: 0xd9a6ff,
  purpleDark: 0x4a1f73,
  stem: 0x35233f,
  red: 0xd8343a,
  redLit: 0xff8a5a,
  redDark: 0x7a1420,
  orange: 0xffa23a,
  orangeLit: 0xffe08a,
  sang: 0x0d0a0c,
  sangLit: 0x2c2228,
  blood: 0xb3121f,
  bloodLit: 0xff4050,
  shadow: 0x050407,
  shadowLit: 0x2a2236,
  pollen: 0xc9c44e,
  pollenLit: 0xfff2a0,
  steel: 0xb8c0c8,
  steelDark: 0x4e5560,
  teeth: 0xf4f0e2,
  eye: 0xff2a2a,
  dirt: 0x2a1d1a,
};

export type SeedKind = 'purple' | 'red' | 'sanguine';

const HARVEST_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.2, color: 0x1c1224, alpha: 0.95 },
    { r: 5.8, color: HV.robe, alpha: 0.95 },
    { r: 4.2, color: HV.robeLit, alpha: 0.9, ox: -0.5, oy: -0.5 },
    { r: 1.4, color: HV.bone, alpha: 0.9, ox: -1.8, oy: -1.8 },
  ],
  eyeWhite: 0xf2e8d0,
  eyePupil: 0x120a10,
  squash: { div: 16, x: 0.3, y: 0.18 },
};

export function hrnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

const P = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);

/** A tapered quadratic curve from (x0, y0) to (x1, y1) bent through (cx, cy). */
function bez(
  g: Phaser.GameObjects.Graphics, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number,
  w0: number, w1: number, color: number, alpha: number, n = 8,
): void {
  let px = x0, py = y0;
  for (let i = 1; i <= n; i++) {
    const k = i / n, m = 1 - k;
    const x = m * m * x0 + 2 * m * k * cx + k * k * x1;
    const y = m * m * y0 + 2 * m * k * cy + k * k * y1;
    g.lineStyle(w0 + (w1 - w0) * k, color, alpha);
    g.lineBetween(px, py, x, y);
    px = x; py = y;
  }
}

/** The soft dark ellipse everything stands on. */
function ground(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, alpha: number): void {
  g.fillStyle(0x000000, 0.3 * alpha);
  g.fillEllipse(x, y, w, w * 0.36);
}

/** One antler: a main beam with three tines. `side` is -1 / 1. */
function drawAntler(
  g: Phaser.GameObjects.Graphics, x: number, y: number, side: number, len: number, sway: number, alpha: number,
  dark: number, lit: number,
): { x: number; y: number }[] {
  const tips: { x: number; y: number }[] = [];
  const mx = x + side * len * 0.55, my = y - len * 0.5;
  const ex = x + side * len * 0.75 + sway, ey = y - len;
  bez(g, x, y, x + side * len * 0.5, y - len * 0.1, mx, my, 3.4, 2.6, dark, alpha, 5);
  bez(g, mx, my, mx + side * len * 0.25, my - len * 0.2, ex, ey, 2.6, 1.2, dark, alpha, 5);
  tips.push({ x: ex, y: ey });
  for (let i = 0; i < 3; i++) {
    const k = 0.3 + i * 0.28;
    const bx = x + (ex - x) * k + side * len * 0.12, by = y + (ey - y) * k + len * 0.04;
    const tx = bx - side * len * (0.16 - i * 0.03) + sway * k, ty = by - len * (0.36 - i * 0.06);
    bez(g, bx, by, bx - side * len * 0.02, by - len * 0.2, tx, ty, 2, 0.9, dark, alpha, 4);
    tips.push({ x: tx, y: ty });
  }
  g.lineStyle(1, lit, alpha * 0.7);
  g.lineBetween(x + side, y - 1, mx + side * 0.5, my - 1);
  return tips;
}

/** A charm on a string: bead, little bone, feather or tooth by `kind`. */
function drawCharm(g: Phaser.GameObjects.Graphics, x: number, y: number, len: number, sway: number, kind: number, alpha: number, col: ColorFn): void {
  const ex = x + sway, ey = y + len;
  g.lineStyle(0.8, col(0x1c1418), alpha * 0.9);
  g.lineBetween(x, y, ex, ey);
  switch (kind % 4) {
    case 0:
      g.fillStyle(col(HV.charm), alpha);
      g.fillCircle(ex, ey, 1.7);
      g.fillStyle(col(HV.eye), alpha);
      g.fillCircle(ex, ey + 2.6, 1.1);
      break;
    case 1:
      g.lineStyle(1.6, col(HV.bone), alpha);
      g.lineBetween(ex - 1.6, ey + 0.5, ex + 1.6, ey + 3.5);
      g.fillStyle(col(HV.bone), alpha);
      g.fillCircle(ex - 1.6, ey + 0.5, 1);
      g.fillCircle(ex + 1.6, ey + 3.5, 1);
      break;
    case 2:
      g.fillStyle(col(0x1a1220), alpha);
      g.fillTriangle(ex - 1.6, ey, ex + 1.6, ey, ex + sway * 0.4, ey + 6.5);
      g.lineStyle(0.6, col(HV.purpleLit), alpha * 0.8);
      g.lineBetween(ex, ey, ex + sway * 0.3, ey + 5.5);
      break;
    default:
      g.fillStyle(col(HV.teeth), alpha);
      g.fillTriangle(ex - 1.4, ey, ex + 1.4, ey, ex, ey + 4.4);
      break;
  }
}

/** The ritual knife: bone handle, a short leaf blade, a blood groove. Handle at (x, y), pointing along `ang`. */
export function drawKnife(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, alpha: number, col: ColorFn, bloody = 0): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const hx = x + c * len * 0.3, hy = y + s * len * 0.3;
  const tx = x + c * len, ty = y + s * len;
  g.lineStyle(len * 0.2, col(HV.boneDark), alpha);
  g.lineBetween(x - c * len * 0.1, y - s * len * 0.1, hx, hy);
  g.lineStyle(len * 0.11, col(0x1c1418), alpha);
  g.lineBetween(hx - s * len * 0.2, hy + c * len * 0.2, hx + s * len * 0.2, hy - c * len * 0.2);
  const w = len * 0.16;
  g.fillStyle(col(HV.steel), alpha);
  g.fillPoints([P(hx - s * w, hy + c * w), P(hx + c * len * 0.4 - s * w * 1.25, hy + s * len * 0.4 + c * w * 1.25), P(tx, ty), P(hx + s * w, hy - c * w)], true);
  g.fillStyle(col(HV.steelDark), alpha * 0.8);
  g.fillTriangle(hx + s * w, hy - c * w, tx, ty, hx, hy);
  g.lineStyle(0.8, 0xffffff, alpha * 0.7);
  g.lineBetween(hx - s * w * 0.7, hy + c * w * 0.7, tx, ty);
  if (bloody > 0) {
    g.fillStyle(HV.blood, alpha * bloody);
    g.fillCircle(tx - c * len * 0.12, ty - s * len * 0.12, len * 0.09);
    g.fillCircle(tx - c * len * 0.3 + s, ty - s * len * 0.3 - c, len * 0.06);
  }
}

// ── The rig ──────────────────────────────────────────────────────────────────

export class HarvestAvatar extends BaseAvatar {
  /** 0..1: the skull tips back and the maw under it gapes (Seed Mortar). */
  lean = 0;
  /** Target for `lean`; the kit sets it and the rig eases toward it. */
  leanTo = 0;
  /** 1 on a cast, decays: the sockets flare. */
  flare = 0;
  /** 1 after a Harvest that drew blood, decays. */
  bloody = 0;
  private gilded = false;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, HARVEST_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 420);
    this.bloody = Math.max(0, this.bloody - delta / 2600);
    this.lean += (this.leanTo - this.lean) * Math.min(1, delta / 90);
    // The skull is worn down over the face: the only eyes it has are the embers in the sockets.
    this.eyesHidden = true;
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.gilded = on;
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? HV.charm : 0x1c1224), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(HV.shadow), 0.4 * a);
    g.fillEllipse(x, y + 20, 40, 10);
    g.fillStyle(col(HV.purpleDark), (0.12 + this.flare * 0.2) * a);
    g.fillCircle(x, y, 27 + Math.sin(this.t * 2.2) * 1.5);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // The maw: the whole lower face splits open when the skull tips back.
    if (this.lean > 0.05) {
      const k = this.lean;
      const mw = 20 * k + 4, mh = 17 * k;
      g.fillStyle(col(0x120306), alpha);
      g.fillEllipse(x, y + 1, mw, mh);
      g.fillStyle(col(HV.red), 0.55 * k * alpha);
      g.fillEllipse(x, y + 3, mw * 0.6, mh * 0.55);
      g.fillStyle(col(HV.orange), 0.5 * k * alpha * (0.6 + 0.4 * Math.sin(this.t * 30)));
      g.fillCircle(x, y + 3, 3.2 * k);
      g.fillStyle(col(HV.teeth), alpha);
      const n = 7;
      for (let i = 0; i < n; i++) {
        const tx = x - mw * 0.42 + (i / (n - 1)) * mw * 0.84;
        const edge = Math.sqrt(Math.max(0, 1 - ((tx - x) / (mw * 0.5)) ** 2));
        g.fillTriangle(tx - 1.6, y + 1 - mh * 0.5 * edge, tx + 1.6, y + 1 - mh * 0.5 * edge, tx, y + 1 - mh * 0.5 * edge + 4.5 * k * edge);
        g.fillTriangle(tx - 1.6, y + 1 + mh * 0.5 * edge, tx + 1.6, y + 1 + mh * 0.5 * edge, tx, y + 1 + mh * 0.5 * edge - 4 * k * edge);
      }
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    const tilt = this.lean;
    const sy = y - 6 - tilt * 13;
    const sway = Math.sin(t * 1.7) * 1.2;
    const antlerDark = col(this.gilded ? 0x8a6a20 : HV.antler), antlerLit = col(this.gilded ? 0xffe08a : HV.antlerLit);
    // Antlers first, so the cranium sits over their roots.
    const tips = [
      ...drawAntler(g, x - 8, sy - 6, -1, 19, -sway, alpha, antlerDark, antlerLit),
      ...drawAntler(g, x + 8, sy - 6, 1, 19, sway, alpha, antlerDark, antlerLit),
    ];
    // Charms hanging from the tines and the cheekbones.
    for (let i = 0; i < tips.length; i++) {
      if (i % 2 === 1) continue;
      const tp = tips[i];
      drawCharm(g, tp.x, tp.y, 5 + (i % 3) * 2, Math.sin(t * 2.4 + i * 1.3) * 1.6, i, alpha, col);
    }
    drawCharm(g, x - 14, sy + 2, 8, Math.sin(t * 2.1) * 1.8, 1, alpha, col);
    drawCharm(g, x + 14, sy + 2, 9, Math.sin(t * 2.3 + 2) * 1.8, 3, alpha, col);
    drawCharm(g, x - 11, sy + 5, 5, Math.sin(t * 2.6 + 1) * 1.4, 0, alpha, col);
    // Cranium: a long deer skull worn down over the whole face, snout to the front.
    g.fillStyle(col(HV.boneDark), alpha);
    g.fillEllipse(x, sy, 29, 19 - tilt * 4);
    g.fillStyle(col(HV.bone), alpha);
    g.fillEllipse(x, sy - 1, 26, 16 - tilt * 4);
    // Snout: narrows down over the brow; lifts away when the skull tips back.
    const sn = 8 * (1 - tilt);
    g.fillStyle(col(HV.bone), alpha);
    g.fillPoints([P(x - 6.5, sy + 2), P(x + 6.5, sy + 2), P(x + 3.2, sy + 4 + sn), P(x - 3.2, sy + 4 + sn)], true);
    g.fillStyle(col(HV.boneDark), alpha);
    g.fillTriangle(x - 1.6, sy + 2.5 + sn, x + 1.6, sy + 2.5 + sn, x, sy + 0.5 + sn * 0.5);
    // Upper teeth along the snout's edge.
    g.fillStyle(col(HV.teeth), alpha);
    for (let i = -2; i <= 2; i++) g.fillTriangle(x + i * 1.5 - 0.8, sy + 4 + sn, x + i * 1.5 + 0.8, sy + 4 + sn, x + i * 1.5, sy + 6.4 + sn);
    // Sockets: black, with a red ember that flares on a cast.
    const ember = 0.35 + this.flare * 0.65 + tilt * 0.4;
    for (const side of [-1, 1]) {
      g.fillStyle(col(0x0a0608), alpha);
      g.fillEllipse(x + side * 6.2, sy - 0.5, 6.6, 5.4);
      g.fillStyle(col(HV.eye), Math.min(1, ember) * alpha);
      g.fillCircle(x + side * 6.2 + Math.cos(this.facing) * 1.2, sy - 0.3 + Math.sin(this.facing) * 0.8, 1.2 + this.flare * 0.9);
    }
    // Hairline cracks.
    g.lineStyle(0.7, col(HV.boneDark), alpha * 0.9);
    g.lineBetween(x - 1, sy - 6, x + 1.5, sy - 2.5);
    g.lineBetween(x + 1.5, sy - 2.5, x, sy);
    // The knife in the right hand, held low and back until it is used.
    const h = this.handPos(1);
    if (Number.isFinite(h.x)) {
      const ang = this.facing + (this.hold ? 0 : 0.5);
      drawKnife(g, h.x - Math.cos(ang) * 3, h.y - Math.sin(ang) * 3, ang, 15, alpha, col, this.bloody);
    }
    void a;
  }
}

// ── Seeds ────────────────────────────────────────────────────────────────────

/** A seed in flight or on the ground. */
export function drawSeed(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, kind: SeedKind, t: number, alpha: number, col: ColorFn): void {
  const dark = col(kind === 'purple' ? HV.purpleDark : kind === 'red' ? HV.redDark : HV.sang);
  const mid = col(kind === 'purple' ? HV.purple : kind === 'red' ? HV.red : HV.sangLit);
  const lit = col(kind === 'purple' ? HV.purpleLit : kind === 'red' ? HV.redLit : HV.bloodLit);
  const a = t * 7;
  const c = Math.cos(a), s = Math.sin(a);
  g.fillStyle(lit, 0.2 * alpha);
  g.fillCircle(x, y, r * 1.9);
  g.fillStyle(dark, alpha);
  g.fillPoints([P(x + c * r * 1.5, y + s * r * 1.5), P(x - s * r, y + c * r), P(x - c * r, y - s * r), P(x + s * r, y - c * r)], true);
  g.fillStyle(mid, alpha);
  g.fillCircle(x - c * r * 0.1, y - s * r * 0.1, r * 0.78);
  g.fillStyle(lit, alpha * 0.9);
  g.fillCircle(x - r * 0.25, y - r * 0.3, r * 0.3);
  if (kind === 'sanguine') {
    g.lineStyle(Math.max(0.8, r * 0.18), col(HV.bloodLit), alpha);
    g.lineBetween(x - s * r * 0.6, y + c * r * 0.6, x + c * r * 0.9, y + s * r * 0.9);
    g.lineBetween(x + s * r * 0.5, y - c * r * 0.5, x + c * r * 0.3, y + s * r * 0.3);
  }
}

/** A mound of turned earth. */
function mound(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, alpha: number): void {
  ground(g, x, y + 2, w * 1.5, alpha);
  g.fillStyle(HV.dirt, alpha);
  g.fillEllipse(x, y, w, w * 0.42);
  g.fillStyle(0x45302a, alpha * 0.8);
  g.fillEllipse(x - w * 0.12, y - w * 0.05, w * 0.5, w * 0.16);
}

/** A thorned stem from the mound up to its tip. Returns the tip. */
function thornStem(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, bend: number, w: number,
  dark: number, lit: number, alpha: number, thorns: number,
): { x: number; y: number } {
  const ex = x + Math.cos(ang) * len + bend, ey = y + Math.sin(ang) * len;
  const cx = x + Math.cos(ang) * len * 0.5 - bend * 0.8, cy = y + Math.sin(ang) * len * 0.6;
  bez(g, x, y, cx, cy, ex, ey, w, w * 0.45, dark, alpha, 7);
  for (let i = 1; i <= thorns; i++) {
    const k = i / (thorns + 1), m = 1 - k;
    const px = m * m * x + 2 * m * k * cx + k * k * ex, py = m * m * y + 2 * m * k * cy + k * k * ey;
    const side = i % 2 ? 1 : -1;
    const na = ang + side * 1.3;
    g.fillStyle(lit, alpha);
    g.fillTriangle(px - Math.cos(ang) * 1.4, py - Math.sin(ang) * 1.4, px + Math.cos(ang) * 1.4, py + Math.sin(ang) * 1.4, px + Math.cos(na) * (w + 2.6), py + Math.sin(na) * (w + 2.6));
  }
  return { x: ex, y: ey };
}

/**
 * The purple plant. Stage 1 a curled shoot; stage 2 a bramble of thorns; stage 3 a fanged bud on a
 * whip, which strikes along `lashAng` as `lash` runs 0→1.
 */
export function drawPurplePlant(
  g: Phaser.GameObjects.Graphics, x: number, y: number, stage: number, grow: number, t: number, seed: number,
  col: ColorFn, lash = 0, lashAng = 0,
): void {
  const k = Math.min(1, grow);
  const dark = col(HV.stem), mid = col(HV.purple), lit = col(HV.purpleLit);
  const sw = Math.sin(t * 2 + seed * 9) * 2;
  mound(g, x, y, 16 + stage * 3, 1);
  if (stage <= 1) {
    const tip = thornStem(g, x, y - 1, -Math.PI / 2, 9 * k, sw, 2.2, dark, lit, 1, 0);
    g.fillStyle(mid, 1);
    g.fillEllipse(tip.x - 3, tip.y + 1, 5 * k, 2.6 * k);
    g.fillEllipse(tip.x + 3, tip.y, 5 * k, 2.6 * k);
    g.fillStyle(lit, 0.9);
    g.fillCircle(tip.x, tip.y - 1, 1.4 * k);
    return;
  }
  // Bramble.
  const n = stage >= 3 ? 5 : 4;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.62;
    const len = (11 + hrnd(seed, i) * 6 + stage * 1.5) * k;
    const tip = thornStem(g, x + (i - (n - 1) / 2) * 2.2, y - 1, a, len, sw * (0.5 + hrnd(seed, i + 4)), 2.6, dark, lit, 1, 3);
    g.fillStyle(mid, 1);
    g.fillCircle(tip.x, tip.y, 1.8);
  }
  g.fillStyle(col(HV.purpleDark), 0.45);
  g.fillEllipse(x, y - 2, 20 * k, 7 * k);
  if (stage < 3) return;
  // The whip and its bud.
  const rest = { x: x + sw * 1.5, y: y - 27 * k };
  const strike = Math.sin(Math.min(1, lash) * Math.PI);
  const bx = rest.x + Math.cos(lashAng) * 62 * strike, by = rest.y + (Math.sin(lashAng) * 62 + 20) * strike;
  bez(g, x, y - 3, x - sw * 2 + Math.cos(lashAng) * 20 * strike, y - 30 * k, bx, by, 3.6, 2, dark, 1, 10);
  const open = 0.25 + strike * 0.75 + Math.sin(t * 3 + seed) * 0.08;
  const ba = strike > 0.05 ? lashAng : -Math.PI / 2;
  for (const side of [-1, 1]) {
    const pa = ba + side * open * 0.9;
    g.fillStyle(mid, 1);
    g.fillPoints([P(bx, by), P(bx + Math.cos(pa + side * 0.5) * 6, by + Math.sin(pa + side * 0.5) * 6), P(bx + Math.cos(pa) * 11, by + Math.sin(pa) * 11), P(bx + Math.cos(pa - side * 0.4) * 6, by + Math.sin(pa - side * 0.4) * 6)], true);
    g.fillStyle(col(HV.teeth), 1);
    for (let i = 1; i <= 2; i++) {
      const tx = bx + Math.cos(pa) * i * 3.6, ty = by + Math.sin(pa) * i * 3.6;
      g.fillTriangle(tx, ty, tx + Math.cos(pa) * 2, ty + Math.sin(pa) * 2, tx + Math.cos(pa - side * 1.5) * 2.6, ty + Math.sin(pa - side * 1.5) * 2.6);
    }
  }
  g.fillStyle(lit, 0.9);
  g.fillCircle(bx, by, 2.2);
}

/**
 * The red plant. Stage 1 a shoot with a red bead; stage 2 a blister pod (the landmine) whose seams
 * glow when it is `armed`; stage 3 adds a ring of pustules that swell as `pulse` runs 0→1.
 */
export function drawRedPlant(
  g: Phaser.GameObjects.Graphics, x: number, y: number, stage: number, grow: number, t: number, seed: number,
  col: ColorFn, armed = 1, pulse = 0,
): void {
  const k = Math.min(1, grow);
  const dark = col(HV.redDark), mid = col(HV.red), lit = col(HV.redLit), hot = col(HV.orange);
  mound(g, x, y, 16 + stage * 4, 1);
  if (stage <= 1) {
    const sw = Math.sin(t * 2.2 + seed * 7) * 1.5;
    bez(g, x, y - 1, x - sw, y - 5 * k, x + sw, y - 9 * k, 2.2, 1.4, col(HV.stem), 1, 5);
    g.fillStyle(dark, 1);
    g.fillCircle(x + sw, y - 10 * k, 3.2 * k);
    g.fillStyle(mid, 1);
    g.fillCircle(x + sw - 0.4, y - 10.4 * k, 2.3 * k);
    g.fillStyle(lit, 0.9);
    g.fillCircle(x + sw - 1, y - 11 * k, 0.9 * k);
    return;
  }
  if (stage >= 3) {
    // Pustules round the pod.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + seed;
      const r = 3 + hrnd(seed, i) * 1.6 + pulse * 2.2;
      const px = x + Math.cos(a) * 13 * k, py = y - 3 + Math.sin(a) * 5.5 * k;
      g.fillStyle(dark, 1);
      g.fillCircle(px, py, r);
      g.fillStyle(hot, 0.5 + pulse * 0.5);
      g.fillCircle(px, py - 0.5, r * 0.6);
    }
  }
  // The pod: a squat blister with three seams.
  const breathe = 1 + Math.sin(t * (armed >= 1 ? 3 : 1.2) + seed * 5) * 0.04;
  const w = (17 + stage * 2) * k * breathe, h = (12 + stage) * k * breathe;
  g.fillStyle(dark, 1);
  g.fillEllipse(x, y - h * 0.45, w, h);
  g.fillStyle(mid, armed >= 1 ? 1 : 0.55);
  g.fillEllipse(x, y - h * 0.5, w * 0.84, h * 0.8);
  const glow = armed >= 1 ? 0.75 + 0.25 * Math.sin(t * 6 + seed) : armed * 0.3;
  g.lineStyle(1.4, hot, glow);
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    g.arc(x + i * w * 0.5, y - h * 0.5, w * 0.5, i < 0 ? -0.5 : i > 0 ? Math.PI - 0.5 : -Math.PI * 0.72, i < 0 ? 0.5 : i > 0 ? Math.PI + 0.5 : -Math.PI * 0.28);
    g.strokePath();
  }
  g.fillStyle(lit, 0.75);
  g.fillEllipse(x - w * 0.2, y - h * 0.72, w * 0.26, h * 0.16);
  // Reload ring.
  if (armed < 1) {
    g.lineStyle(1.6, hot, 0.8);
    g.beginPath();
    g.arc(x, y - h * 0.5, w * 0.62, -Math.PI / 2, -Math.PI / 2 + TAU * armed);
    g.strokePath();
  }
}

/**
 * The sanguine plant: a black bulb veined in blood. Stage 2 opens dark petals round a red drop
 * (the heal; dim while `ready` < 1); stage 3 grows a beating heart on a stalk.
 */
export function drawSanguinePlant(
  g: Phaser.GameObjects.Graphics, x: number, y: number, stage: number, grow: number, t: number, seed: number,
  col: ColorFn, ready = 1,
): void {
  const k = Math.min(1, grow);
  const dark = col(HV.sang), mid = col(HV.sangLit), blood = col(HV.blood), lit = col(HV.bloodLit);
  const beat = Math.max(0, Math.sin(t * 5 + seed * 3)) ** 3;
  mound(g, x, y, 16 + stage * 3, 1);
  g.fillStyle(blood, 0.12 + beat * 0.1);
  g.fillCircle(x, y - 6, 15 + stage * 4);
  if (stage >= 2) {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.62;
      const len = 13 * k;
      const px = x + Math.cos(a) * len, py = y - 3 + Math.sin(a) * len * 0.8;
      g.fillStyle(dark, 1);
      g.fillPoints([P(x, y - 3), P(x + Math.cos(a - 0.4) * len * 0.6, y - 3 + Math.sin(a - 0.4) * len * 0.5), P(px, py), P(x + Math.cos(a + 0.4) * len * 0.6, y - 3 + Math.sin(a + 0.4) * len * 0.5)], true);
      g.lineStyle(0.8, blood, 0.9);
      g.lineBetween(x, y - 3, px, py);
    }
  }
  const r = (5 + stage * 1.2) * k * (1 + beat * 0.08);
  g.fillStyle(dark, 1);
  g.fillCircle(x, y - 5, r + 1);
  g.fillStyle(mid, 1);
  g.fillCircle(x - 0.5, y - 5.5, r * 0.8);
  g.lineStyle(1, lit, 0.6 + beat * 0.4);
  for (let i = 0; i < 4; i++) {
    const a = hrnd(seed, i) * TAU;
    g.lineBetween(x + Math.cos(a) * r * 0.2, y - 5 + Math.sin(a) * r * 0.2, x + Math.cos(a + 0.5) * r, y - 5 + Math.sin(a + 0.5) * r);
  }
  if (stage >= 2) {
    g.fillStyle(lit, 0.35 + 0.65 * ready);
    g.fillTriangle(x - 2, y - 6, x + 2, y - 6, x, y - 10);
    g.fillCircle(x, y - 5.5, 2.2);
  }
  if (stage >= 3) {
    const hy = y - 22 * k;
    bez(g, x, y - 8, x + Math.sin(t * 1.6 + seed) * 4, y - 15 * k, x, hy, 2.4, 1.6, dark, 1, 6);
    const hr = 4.4 * (1 + beat * 0.25);
    g.fillStyle(blood, 1);
    g.fillCircle(x - hr * 0.45, hy, hr * 0.62);
    g.fillCircle(x + hr * 0.45, hy, hr * 0.62);
    g.fillTriangle(x - hr, hy + hr * 0.2, x + hr, hy + hr * 0.2, x, hy + hr * 1.3);
    g.fillStyle(lit, 0.8);
    g.fillCircle(x - hr * 0.5, hy - hr * 0.2, hr * 0.22);
  }
}

// ── Amalgams ─────────────────────────────────────────────────────────────────

/** A corrupted knot of flesh and root that every amalgam grows out of. */
function amalgamBase(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, seed: number, body: number, vein: number, boost: number): void {
  ground(g, x, y + 3, r * 2.8, 1);
  if (boost > 0) {
    g.fillStyle(0x000000, 0.28 * boost);
    g.fillCircle(x, y - r * 0.4, r * 2.1 + Math.sin(t * 4 + seed) * 2);
    g.lineStyle(1.2, 0x000000, 0.7 * boost);
    g.strokeCircle(x, y - r * 0.4, r * 1.9 + Math.sin(t * 4 + seed) * 2);
  }
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.05 + (i / 4) * 0.9);
    bez(g, x, y - 1, x + Math.cos(a) * r, y + 2, x + Math.cos(a) * r * 1.6, y + 2 + Math.sin(a) * r * 0.5 + Math.sin(t * 2 + i + seed) * 0.8, 2.6, 0.8, HV.stem, 1, 4);
  }
  g.fillStyle(HV.shadow, 1);
  g.fillCircle(x, y - r * 0.5, r + 1);
  g.fillStyle(body, 1);
  g.fillCircle(x, y - r * 0.55, r * 0.86);
  g.lineStyle(1, vein, 0.8);
  for (let i = 0; i < 4; i++) {
    const a = hrnd(seed, i + 2) * TAU;
    g.lineBetween(x + Math.cos(a) * r * 0.2, y - r * 0.55 + Math.sin(a) * r * 0.2, x + Math.cos(a + 0.7) * r * 0.85, y - r * 0.55 + Math.sin(a + 0.7) * r * 0.85);
  }
  // A lidless eye, half grown over.
  const ex = x - r * 0.35, ey = y - r * 0.2;
  g.fillStyle(0xf2e8d0, 1);
  g.fillEllipse(ex, ey, r * 0.5, r * 0.36);
  g.fillStyle(HV.eye, 1);
  g.fillCircle(ex + Math.sin(t * 1.3 + seed) * r * 0.08, ey, r * 0.12);
}

/** One spitter head: a thorned stalk bent toward `ang`, ending in a bulb with a puckered, toothed mouth. */
function spitterHead(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, r: number, flash: number, t: number, seed: number,
  dark: number, mid: number, lit: number,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const sw = Math.sin(t * 2.2 + seed * 4) * 2.5;
  const kick = flash * 4;
  const ex = x + c * (len - kick), ey = y + s * (len - kick) * 0.8 - len * 0.4;
  const cx = x + c * len * 0.15 + sw, cy = y - len * 0.85;
  bez(g, x, y, cx, cy, ex, ey, 4.4, 3, HV.stem, 1, 9);
  // Thorns and a leaf along the stalk.
  for (let i = 1; i <= 3; i++) {
    const k = i / 4, m = 1 - k;
    const px = m * m * x + 2 * m * k * cx + k * k * ex, py = m * m * y + 2 * m * k * cy + k * k * ey;
    const side = i % 2 ? 1 : -1;
    g.fillStyle(lit, 1);
    g.fillTriangle(px - 1.5, py, px + 1.5, py, px + side * 5.5, py - 3);
  }
  g.fillStyle(mid, 0.9);
  g.fillEllipse(cx - sw * 0.5 - c * 4, cy + len * 0.32, 8, 3.4);
  // The bulb swells as it spits.
  const rr = r * (1 + flash * 0.3);
  g.fillStyle(HV.shadow, 1);
  g.fillCircle(ex, ey, rr + 1.3);
  g.fillStyle(dark, 1);
  g.fillCircle(ex, ey, rr);
  g.fillStyle(mid, 1);
  g.fillCircle(ex - c * rr * 0.2, ey - s * rr * 0.2 - rr * 0.12, rr * 0.74);
  // Veins over the bulb.
  g.lineStyle(0.9, lit, 0.7);
  for (let i = 0; i < 3; i++) {
    const va = ang + Math.PI + (i - 1) * 0.7;
    g.lineBetween(ex, ey, ex + Math.cos(va) * rr * 0.9, ey + Math.sin(va) * rr * 0.9);
  }
  // Lips: a ring of fleshy petals round the mouth, peeling open on a spit.
  const mx = ex + c * rr * 0.6, my = ey + s * rr * 0.6;
  const open = 0.35 + flash * 0.65 + Math.sin(t * 3 + seed) * 0.06;
  for (let i = 0; i < 6; i++) {
    const pa = ang + (i - 2.5) * 0.52;
    const pl = rr * (0.55 + open * 0.55);
    const bx = mx + Math.cos(pa) * rr * 0.3, by = my + Math.sin(pa) * rr * 0.3;
    g.fillStyle(i % 2 ? mid : lit, 1);
    g.fillTriangle(bx - Math.sin(pa) * 2.2, by + Math.cos(pa) * 2.2, bx + Math.sin(pa) * 2.2, by - Math.cos(pa) * 2.2, bx + Math.cos(pa) * pl, by + Math.sin(pa) * pl);
  }
  g.fillStyle(0x120306, 1);
  g.fillCircle(mx, my, rr * (0.36 + open * 0.2));
  g.fillStyle(HV.teeth, 1);
  for (let i = 0; i < 5; i++) {
    const ta = (i / 5) * TAU + seed;
    const mr = rr * (0.36 + open * 0.2);
    g.fillTriangle(mx + Math.cos(ta - 0.3) * mr, my + Math.sin(ta - 0.3) * mr, mx + Math.cos(ta + 0.3) * mr, my + Math.sin(ta + 0.3) * mr, mx + Math.cos(ta) * mr * 0.35, my + Math.sin(ta) * mr * 0.35);
  }
  g.fillStyle(0xffffff, 0.6);
  g.fillCircle(ex - rr * 0.35, ey - rr * 0.45, rr * 0.18);
  // Spittle thrown ahead of the mouth.
  if (flash > 0.05) {
    for (let i = 0; i < 4; i++) {
      const da = ang + (hrnd(seed, i + 30) - 0.5) * 0.9;
      const dd = rr * 0.8 + (1 - flash) * (10 + i * 4);
      g.fillStyle(lit, flash);
      g.fillCircle(mx + Math.cos(da) * dd, my + Math.sin(da) * dd, 1.6 * flash + 0.4);
    }
  }
}

/**
 * Purple amalgam — a spitter: a corrupted bloom on a thorned stalk that hawks thorns out of a
 * toothed mouth. Level 1 has one head, level 2 two, level 3 three round a swollen sac that sprays
 * them in bursts. `flash` 1→0 after a shot.
 */
export function drawSpitterPlant(
  g: Phaser.GameObjects.Graphics, x: number, y: number, stage: number, ang: number, flash: number, t: number, seed: number,
  col: ColorFn, boost = 0,
): void {
  const r = 9 + stage;
  const dark = col(HV.purpleDark), mid = col(HV.purple), lit = col(HV.purpleLit);
  amalgamBase(g, x, y, r, t, seed, dark, lit, boost);
  const cy = y - r * 0.9;
  if (stage >= 3) {
    // The sac: swollen, pulsing, studded with pores that ripple as it sprays.
    const pulse = 1 + Math.sin(t * 5 + seed) * 0.05 + flash * 0.12;
    g.fillStyle(HV.shadow, 1);
    g.fillEllipse(x, cy - 3, r * 1.9 * pulse, r * 1.5 * pulse);
    g.fillStyle(mid, 1);
    g.fillEllipse(x, cy - 4, r * 1.6 * pulse, r * 1.25 * pulse);
    for (let i = 0; i < 7; i++) {
      const pa = hrnd(seed, i + 40) * TAU, pd = r * (0.2 + hrnd(seed, i + 47) * 0.45);
      g.fillStyle(0x120306, 1);
      g.fillCircle(x + Math.cos(pa) * pd, cy - 4 + Math.sin(pa) * pd * 0.7, 1.3 + flash * 1.2 * hrnd(seed, i + 53));
    }
    g.fillStyle(lit, 0.6);
    g.fillEllipse(x - r * 0.4, cy - 8, r * 0.5, r * 0.26);
    spitterHead(g, x, cy, ang - 0.5, 15, 5.4, flash * 0.7, t, seed + 1, dark, mid, lit);
    spitterHead(g, x, cy, ang + 0.5, 15, 5.4, flash * 0.7, t, seed + 2, dark, mid, lit);
    spitterHead(g, x, cy, ang, 21, 7, flash, t, seed, dark, mid, lit);
  } else if (stage === 2) {
    spitterHead(g, x - 2, cy, ang - 0.32, 17, 6, flash * 0.8, t, seed + 1, dark, mid, lit);
    spitterHead(g, x + 2, cy, ang + 0.32, 17, 6, flash, t, seed, dark, mid, lit);
  } else {
    spitterHead(g, x, cy, ang, 17, 6.4, flash, t, seed, dark, mid, lit);
  }
}

/** A thorn in flight, spat by a spitter. */
export function drawThorn(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, alpha: number, col: ColorFn): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  g.lineStyle(2, col(HV.purpleLit), 0.35 * alpha);
  g.lineBetween(x - c * 16, y - s * 16, x - c * 5, y - s * 5);
  g.fillStyle(col(HV.purpleDark), alpha);
  g.fillPoints([P(x + c * 7, y + s * 7), P(x - c * 5 - s * 3, y - s * 5 + c * 3), P(x - c * 2, y - s * 2), P(x - c * 5 + s * 3, y - s * 5 - c * 3)], true);
  g.fillStyle(col(HV.purpleLit), alpha);
  g.fillTriangle(x + c * 7, y + s * 7, x - c * 2 - s * 1.2, y - s * 2 + c * 1.2, x - c * 2 + s * 1.2, y - s * 2 - c * 1.2);
}

/** Red amalgam: a squat red planet with glowing orange growths and a muzzle on top. `flash` 1→0 after a shot. */
export function drawMortarPlant(
  g: Phaser.GameObjects.Graphics, x: number, y: number, stage: number, flash: number, t: number, seed: number,
  col: ColorFn, boost = 0,
): void {
  const r = 11 + stage * 1.5;
  amalgamBase(g, x, y, r, t, seed, col(HV.redDark), col(HV.redLit), boost);
  const cy = y - r * 0.55;
  // A ring, like a planet's.
  g.lineStyle(2.2, col(HV.red), 0.9);
  g.strokeEllipse(x, cy + 1, r * 2.7, r * 0.7);
  g.fillStyle(col(HV.redDark), 1);
  g.fillEllipse(x, cy - r * 0.2, r * 1.5, r * 0.9);
  // Orange growths.
  for (let i = 0; i < 4 + stage; i++) {
    const a = hrnd(seed, i + 9) * TAU;
    const d = r * (0.35 + hrnd(seed, i + 13) * 0.5);
    const gr = 1.8 + hrnd(seed, i + 17) * 1.8 + flash * 1.2;
    const gx = x + Math.cos(a) * d, gy = cy + Math.sin(a) * d * 0.8;
    g.fillStyle(col(HV.orange), 0.35);
    g.fillCircle(gx, gy, gr * 1.9);
    g.fillStyle(col(HV.orange), 1);
    g.fillCircle(gx, gy, gr);
    g.fillStyle(col(HV.orangeLit), 0.9 * (0.6 + 0.4 * Math.sin(t * 5 + i)));
    g.fillCircle(gx - 0.4, gy - 0.5, gr * 0.5);
  }
  // The muzzle.
  const top = cy - r - 5 + flash * 4;
  g.fillStyle(HV.shadow, 1);
  g.fillPoints([P(x - 6, cy - r * 0.5), P(x + 6, cy - r * 0.5), P(x + 4.6, top), P(x - 4.6, top)], true);
  g.fillStyle(col(HV.redDark), 1);
  g.fillPoints([P(x - 4.6, cy - r * 0.5), P(x + 4.6, cy - r * 0.5), P(x + 3.4, top + 1), P(x - 3.4, top + 1)], true);
  g.fillStyle(0x000000, 1);
  g.fillEllipse(x, top + 0.5, 7.4, 3);
  g.fillStyle(col(HV.orange), 0.4 + flash * 0.6);
  g.fillEllipse(x, top + 0.5, 4.6, 1.8);
  if (flash > 0.2) {
    g.fillStyle(col(HV.orangeLit), flash);
    g.fillTriangle(x - 5, top, x + 5, top, x, top - 16 * flash);
  }
  if (stage >= 3) {
    // Little saw teeth round the ring.
    g.fillStyle(col(HV.steel), 0.9);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + t * 1.5;
      const px = x + Math.cos(a) * r * 1.35, py = cy + 1 + Math.sin(a) * r * 0.35;
      g.fillTriangle(px - 1.6, py, px + 1.6, py, px + Math.cos(a) * 3.6, py + Math.sin(a) * 1.2 - 1);
    }
  }
}

/**
 * Ritualised sanguine plant — the Feaster. An orb of black flesh with ball feet and clawed ball
 * hands, round red eyes and a mouth full of teeth. `frozen` stills it (someone is looking);
 * `slash` 1→0 swings the claws; stage 3 wears a black aura.
 */
export function drawFeaster(
  g: Phaser.GameObjects.Graphics, x: number, y: number, stage: number, ang: number, t: number, seed: number,
  frozen: boolean, slash: number, alpha: number, col: ColorFn,
): void {
  const r = 11 + stage;
  const walk = frozen ? 0 : Math.sin(t * 9 + seed * 5);
  ground(g, x, y + r + 3, r * 2.6, alpha);
  if (stage >= 3) {
    g.fillStyle(0x000000, 0.22 * alpha);
    g.fillCircle(x, y, r * 2.6 + Math.sin(t * 3) * 3);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + t * 0.8;
      g.fillStyle(0x000000, 0.5 * alpha);
      g.fillCircle(x + Math.cos(a) * r * 2.1, y + Math.sin(a) * r * 2.1, 3 + Math.sin(t * 5 + i) * 1.2);
    }
  }
  const base = col(0x241820);
  // Feet.
  drawCritterBall(g, x - r * 0.5, y + r * 0.9 + walk * 1.5, r * 0.32, base, alpha);
  drawCritterBall(g, x + r * 0.5, y + r * 0.9 - walk * 1.5, r * 0.32, base, alpha);
  drawCritterOrb(g, x, y, r, base, alpha);
  // Blood veins.
  g.lineStyle(1, col(HV.bloodLit), alpha * 0.85);
  for (let i = 0; i < 5; i++) {
    const a = hrnd(seed, i) * TAU;
    g.lineBetween(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3, x + Math.cos(a + 0.6) * r * 0.92, y + Math.sin(a + 0.6) * r * 0.92);
  }
  drawCritterEyes(g, x, y - r * 0.1, r, ang, alpha, { glow: col(HV.eye), squint: frozen ? 0.5 : 0, brow: 0.8, browColor: 0x000000 });
  // The mouth: a wide slit of teeth under the eyes.
  const mw = r * 1.2, my = y + r * 0.42;
  g.fillStyle(0x120306, alpha);
  g.fillEllipse(x + Math.cos(ang) * r * 0.2, my, mw, r * (0.34 + slash * 0.3));
  g.fillStyle(col(HV.teeth), alpha);
  for (let i = 0; i < 6; i++) {
    const tx = x + Math.cos(ang) * r * 0.2 - mw * 0.4 + (i / 5) * mw * 0.8;
    g.fillTriangle(tx - 1.3, my - r * 0.12, tx + 1.3, my - r * 0.12, tx, my + r * 0.1);
  }
  // Hands with claws, thrown along the facing when it slashes.
  for (const side of [-1, 1]) {
    const sw = slash * side * 1.4;
    const ha = ang + side * (1.25 - slash * 0.9) + sw * 0.2;
    const hd = r * (1.25 + slash * 0.7);
    const hx = x + Math.cos(ha) * hd, hy = y + Math.sin(ha) * hd * 0.85 + (frozen ? 0 : Math.sin(t * 6 + side) * 1.2);
    drawCritterBall(g, hx, hy, r * 0.36, base, alpha);
    g.fillStyle(col(HV.teeth), alpha);
    for (let i = -1; i <= 1; i++) {
      const ca = ha + i * 0.45;
      g.fillTriangle(hx + Math.cos(ca + 1.2) * 1.4, hy + Math.sin(ca + 1.2) * 1.4, hx + Math.cos(ca - 1.2) * 1.4, hy + Math.sin(ca - 1.2) * 1.4, hx + Math.cos(ca) * (r * 0.36 + 5), hy + Math.sin(ca) * (r * 0.36 + 5));
    }
  }
}

// ── Projectiles and blasts ───────────────────────────────────────────────────

/** A mortar shell: a glowing orange clot. `scale` grows as it nears the ground. */
export function drawShell(g: Phaser.GameObjects.Graphics, x: number, y: number, scale: number, t: number, col: ColorFn): void {
  g.fillStyle(col(HV.orange), 0.3);
  g.fillCircle(x, y, 9 * scale);
  g.fillStyle(col(HV.red), 1);
  g.fillCircle(x, y, 5 * scale);
  g.fillStyle(col(HV.orange), 1);
  g.fillCircle(x, y, 3.6 * scale);
  g.fillStyle(col(HV.orangeLit), 0.9 + 0.1 * Math.sin(t * 30));
  g.fillCircle(x - scale, y - scale, 1.6 * scale);
}

/** Where a shell is going to land. */
export function drawLandingMark(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, k: number, col: ColorFn): void {
  g.lineStyle(1.4, col(HV.orange), 0.35 + k * 0.5);
  g.strokeEllipse(x, y, r * 2, r * 2 * 0.62);
  g.fillStyle(col(HV.red), 0.1 + k * 0.14);
  g.fillEllipse(x, y, r * 2 * k, r * 2 * 0.62 * k);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + k * 2;
    g.lineBetween(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.62, x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7) * 0.62);
  }
}

/** A seed blast: a ring of hot pulp, shards of husk and a dark core. `k` 0→1. */
export function drawSeedBlast(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, k: number, seed: number, kind: SeedKind | 'orange', col: ColorFn): void {
  const hot = col(kind === 'purple' ? HV.purpleLit : kind === 'sanguine' ? HV.bloodLit : HV.orange);
  const mid = col(kind === 'purple' ? HV.purple : kind === 'sanguine' ? HV.blood : HV.red);
  const a = 1 - k;
  g.fillStyle(mid, 0.3 * a);
  g.fillCircle(x, y, r * (0.4 + k * 0.6));
  g.lineStyle(4 * a + 1, hot, a);
  g.strokeCircle(x, y, r * (0.3 + k * 0.7));
  g.fillStyle(0xffffff, a * (k < 0.25 ? 1 : 0));
  g.fillCircle(x, y, r * 0.3);
  for (let i = 0; i < 9; i++) {
    const an = hrnd(seed, i) * TAU;
    const d = r * (0.2 + k * (0.7 + hrnd(seed, i + 9) * 0.5));
    const px = x + Math.cos(an) * d, py = y + Math.sin(an) * d - Math.sin(k * Math.PI) * 10;
    g.fillStyle(i % 2 ? hot : mid, a);
    g.fillTriangle(px, py - 3 * a, px + 3 * a, py + 2 * a, px - 3 * a, py + 2 * a);
  }
}

/** A flaming saw blade left spinning in a blast's footprint. */
export function drawSaw(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, alpha: number, col: ColorFn): void {
  const spin = t * 14;
  const pts: Phaser.Geom.Point[] = [];
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = spin + (i / n) * TAU;
    pts.push(P(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7));
    pts.push(P(x + Math.cos(a + 0.34) * r * 0.72, y + Math.sin(a + 0.34) * r * 0.72 * 0.7));
  }
  g.fillStyle(col(HV.orange), 0.3 * alpha);
  g.fillEllipse(x, y, r * 2.6, r * 2.6 * 0.7);
  g.fillStyle(col(HV.steelDark), alpha);
  g.fillPoints(pts, true);
  g.fillStyle(col(HV.steel), alpha);
  g.fillEllipse(x, y, r * 1.1, r * 1.1 * 0.7);
  g.fillStyle(col(HV.redDark), alpha);
  g.fillEllipse(x, y, r * 0.34, r * 0.34 * 0.7);
  // Flames licking off the teeth.
  for (let i = 0; i < 5; i++) {
    const a = spin * 0.6 + (i / 5) * TAU;
    const fx = x + Math.cos(a) * r, fy = y + Math.sin(a) * r * 0.7;
    const fl = 5 + Math.sin(t * 20 + i * 2) * 2.5;
    g.fillStyle(col(i % 2 ? HV.orange : HV.orangeLit), 0.85 * alpha);
    g.fillTriangle(fx - 2.4, fy, fx + 2.4, fy, fx + Math.cos(a + 1.4) * 2, fy - fl);
  }
}

/** A pollen spore: a soft sickly puff with a barbed seed inside it. */
export function drawSpore(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, seed: number, alpha: number, col: ColorFn): void {
  const bob = Math.sin(t * 3 + seed * 6) * 2;
  g.fillStyle(col(HV.pollen), 0.16 * alpha);
  g.fillCircle(x, y + bob, 11);
  g.fillStyle(col(HV.pollen), 0.3 * alpha);
  g.fillCircle(x, y + bob, 6.5);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t * 1.2 + seed;
    g.lineStyle(0.8, col(HV.pollenLit), 0.8 * alpha);
    g.lineBetween(x, y + bob, x + Math.cos(a) * 6, y + bob + Math.sin(a) * 6);
    g.fillStyle(col(HV.pollenLit), alpha);
    g.fillCircle(x + Math.cos(a) * 6, y + bob + Math.sin(a) * 6, 1);
  }
  g.fillStyle(col(HV.purpleDark), alpha);
  g.fillCircle(x, y + bob, 2.4);
}

/** Pollen clinging to a body: motes circling it and a sickly haze. */
export function drawPollinated(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, alpha: number, col: ColorFn): void {
  g.fillStyle(col(HV.pollen), 0.12 * alpha);
  g.fillCircle(x, y, 27);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + t * 1.6;
    const d = 20 + Math.sin(t * 3 + i) * 4;
    g.fillStyle(col(i % 2 ? HV.pollenLit : HV.pollen), 0.85 * alpha);
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8 - 2, 1.4 + (i % 3) * 0.4);
  }
}

/** The knife's cut through the air. */
export function drawKnifeSlash(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, k: number, col: ColorFn): void {
  const a = 1 - k;
  const c = Math.cos(ang), s = Math.sin(ang);
  for (let i = -1; i <= 1; i++) {
    const o = i * 7;
    g.lineStyle(3.4 * a + 0.6, i === 0 ? 0xffffff : col(HV.purpleLit), a * (i === 0 ? 1 : 0.6));
    g.lineBetween(x - s * o + c * len * k * 0.3, y + c * o + s * len * k * 0.3, x - s * o * 0.3 + c * len, y + c * o * 0.3 + s * len);
  }
  g.fillStyle(col(HV.blood), a * 0.8);
  for (let i = 0; i < 4; i++) g.fillCircle(x + c * len * (0.3 + i * 0.2) - s * Math.sin(i * 3) * 9 * k, y + s * len * (0.3 + i * 0.2) + c * Math.sin(i * 3) * 9 * k, 1.6 * a + 0.4);
}

/** Ritual: the knife standing in the ground, a ring of sigils spreading out from it. `k` 0→1. */
export function drawRitual(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, k: number, t: number, col: ColorFn): void {
  const a = k < 0.7 ? 1 : (1 - k) / 0.3;
  const rr = r * Math.min(1, k * 2.4);
  g.fillStyle(col(HV.purpleDark), 0.16 * a);
  g.fillEllipse(x, y, rr * 2, rr * 2 * 0.62);
  g.lineStyle(2, col(HV.blood), 0.9 * a);
  g.strokeEllipse(x, y, rr * 2, rr * 2 * 0.62);
  g.lineStyle(1, col(HV.purpleLit), 0.7 * a);
  g.strokeEllipse(x, y, rr * 1.7, rr * 1.7 * 0.62);
  // A five-pointed figure inside the ring.
  for (let i = 0; i < 5; i++) {
    const a0 = (i / 5) * TAU - Math.PI / 2 + t * 0.4, a1 = ((i + 2) / 5) * TAU - Math.PI / 2 + t * 0.4;
    g.lineStyle(1.2, col(HV.blood), 0.65 * a);
    g.lineBetween(x + Math.cos(a0) * rr * 0.85, y + Math.sin(a0) * rr * 0.85 * 0.62, x + Math.cos(a1) * rr * 0.85, y + Math.sin(a1) * rr * 0.85 * 0.62);
  }
  // Sigils on the rim.
  for (let i = 0; i < 10; i++) {
    const an = (i / 10) * TAU - t * 0.6;
    const sx = x + Math.cos(an) * rr * 0.93, sy = y + Math.sin(an) * rr * 0.93 * 0.62;
    g.lineStyle(1, col(HV.bloodLit), 0.85 * a);
    if (i % 3 === 0) g.strokeCircle(sx, sy, 3);
    else if (i % 3 === 1) { g.lineBetween(sx - 3, sy, sx + 3, sy); g.lineBetween(sx, sy - 3, sx, sy + 3); }
    else g.strokeTriangle(sx - 3, sy + 2, sx + 3, sy + 2, sx, sy - 3);
  }
  // The knife, driven in.
  const sink = Math.min(1, k * 5);
  drawKnife(g, x + 2, y - 20 + sink * 6, Math.PI / 2, 17, a, col, 1);
  g.fillStyle(col(HV.blood), 0.7 * a);
  g.fillEllipse(x + 2, y + 3, 12 * sink, 4 * sink);
}

/** A thread of blood between two things, sagging and pulsing. */
export function drawBloodThread(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, t: number, alpha: number, col: ColorFn): void {
  const mx = (x0 + x1) / 2 + Math.sin(t * 1.4 + x0) * 4, my = (y0 + y1) / 2 + 9 + Math.sin(t * 2 + y0) * 2;
  bez(g, x0, y0, mx, my, x1, y1, 1.1, 1.1, col(HV.blood), 0.75 * alpha, 10);
  const k = (t * 0.7 + (x0 * 0.013) % 1) % 1, m = 1 - k;
  g.fillStyle(col(HV.bloodLit), alpha);
  g.fillCircle(m * m * x0 + 2 * m * k * mx + k * k * x1, m * m * y0 + 2 * m * k * my + k * k * y1, 1.8);
}

// ── Egg of Fate and the Being of Shadows ─────────────────────────────────────

/** The Egg: a tall black seed, veined with blood that brightens with each level and with `charge` 0..1. */
export function drawEgg(g: Phaser.GameObjects.Graphics, x: number, y: number, level: number, charge: number, born: number, t: number, col: ColorFn): void {
  const k = Math.min(1, born);
  const beat = Math.max(0, Math.sin(t * (2 + level))) ** 4;
  const w = 44 * k * (1 + beat * 0.03), h = 60 * k * (1 + beat * 0.03);
  ground(g, x, y + 4, 70 * k, 1);
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(x, y + 2, 90 * k, 30 * k);
  g.fillStyle(col(HV.blood), 0.06 + level * 0.04 + beat * 0.06);
  g.fillCircle(x, y - h * 0.45, 46 + level * 8);
  // Roots gripping the floor.
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.02 + (i / 6) * 0.96);
    bez(g, x + Math.cos(a) * w * 0.3, y - 2, x + Math.cos(a) * w * 0.7, y + 3, x + Math.cos(a) * w * 1.05, y + 4 + Math.sin(a) * 9, 3.4, 0.8, HV.shadow, 1, 5);
  }
  g.fillStyle(HV.shadow, 1);
  g.fillEllipse(x, y - h * 0.48, w + 2, h + 2);
  g.fillStyle(col(HV.sangLit), 1);
  g.fillEllipse(x - 1, y - h * 0.5, w * 0.86, h * 0.9);
  g.fillStyle(col(HV.sang), 1);
  g.fillEllipse(x + 3, y - h * 0.44, w * 0.66, h * 0.74);
  // Veins: more of them, and brighter, with each level.
  const veins = 4 + level * 3;
  for (let i = 0; i < veins; i++) {
    const a0 = hrnd(41, i) * TAU;
    let px = x + Math.cos(a0) * w * 0.1, py = y - h * 0.48 + Math.sin(a0) * h * 0.1;
    let a = a0;
    g.lineStyle(1.2, col(i % 3 === 0 ? HV.bloodLit : HV.blood), 0.5 + 0.2 * level + beat * 0.3);
    for (let j = 0; j < 4; j++) {
      a += (hrnd(i, j) - 0.5) * 1.1;
      const nx = px + Math.cos(a) * w * 0.12, ny = py + Math.sin(a) * h * 0.12;
      g.lineBetween(px, py, nx, ny);
      px = nx; py = ny;
    }
  }
  // Something pressing against the shell from inside.
  if (level >= 2) {
    const ex = x + Math.sin(t * 0.9) * 4, ey = y - h * 0.55 + Math.cos(t * 0.7) * 3;
    g.fillStyle(col(HV.eye), 0.5 + beat * 0.4);
    g.fillCircle(ex - 5, ey, 1.8);
    g.fillCircle(ex + 5, ey, 1.8);
  }
  g.fillStyle(0xffffff, 0.2);
  g.fillEllipse(x - w * 0.22, y - h * 0.74, w * 0.16, h * 0.14);
  // Charge ring at its foot.
  if (level < 3) {
    g.lineStyle(2, 0x000000, 0.6);
    g.strokeEllipse(x, y + 6, 64, 16);
    g.lineStyle(2, col(HV.bloodLit), 0.9);
    const segs = Math.round(28 * Phaser.Math.Clamp(charge, 0, 1));
    for (let i = 0; i < segs; i++) {
      const a0 = -Math.PI / 2 + (i / 28) * TAU, a1 = -Math.PI / 2 + ((i + 1) / 28) * TAU;
      g.lineBetween(x + Math.cos(a0) * 32, y + 6 + Math.sin(a0) * 8, x + Math.cos(a1) * 32, y + 6 + Math.sin(a1) * 8);
    }
  }
  for (let i = 0; i < level; i++) {
    g.fillStyle(col(HV.bloodLit), 1);
    g.fillCircle(x - 8 + i * 8, y + 16, 2.4);
  }
}

/** A long black arm from (x0, y0) to a hand at (x1, y1): two joints, five fingers that close with `grip`. */
export function drawShadowArm(
  g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, t: number, grip: number, alpha: number,
  width = 7, color = HV.shadow,
): void {
  const dx = x1 - x0, dy = y1 - y0;
  const d = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / d, ny = dx / d;
  const bow = Math.min(46, d * 0.22) * (0.8 + 0.2 * Math.sin(t * 3 + x0));
  const ex = x0 + dx * 0.5 + nx * bow, ey = y0 + dy * 0.5 + ny * bow - 6;
  bez(g, x0, y0, x0 + dx * 0.2 + nx * bow * 1.3, y0 + dy * 0.2 + ny * bow * 1.3, ex, ey, width, width * 0.7, color, alpha, 6);
  bez(g, ex, ey, x0 + dx * 0.8 + nx * bow * 0.2, y0 + dy * 0.8 + ny * bow * 0.2, x1, y1, width * 0.7, width * 0.5, color, alpha, 6);
  g.fillStyle(color, alpha);
  g.fillCircle(ex, ey, width * 0.55);
  g.fillCircle(x1, y1, width * 0.8);
  const ang = Math.atan2(y1 - ey, x1 - ex);
  for (let i = -2; i <= 2; i++) {
    const fa = ang + i * (0.36 - grip * 0.2);
    const fl = width * (2.4 - Math.abs(i) * 0.3);
    const mx = x1 + Math.cos(fa) * fl * 0.6, my = y1 + Math.sin(fa) * fl * 0.6;
    const ta = fa + grip * 0.9 * (i <= 0 ? 1 : -1);
    g.lineStyle(width * 0.34, color, alpha);
    g.lineBetween(x1, y1, mx, my);
    g.lineBetween(mx, my, mx + Math.cos(ta) * fl * 0.6, my + Math.sin(ta) * fl * 0.6);
  }
}

/** The Being's pool: a ragged lake of black on the floor. */
export function drawBeingPool(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, rise: number, t: number, alpha: number): void {
  const k = Math.min(1, rise);
  g.fillStyle(0x000000, 0.55 * alpha);
  g.fillEllipse(x, y, r * 2.2 * k, r * 2.2 * 0.62 * k);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + Math.sin(t * 0.7 + i) * 0.1;
    const d = r * (0.92 + Math.sin(t * 1.6 + i * 2.1) * 0.1) * k;
    g.fillStyle(0x000000, 0.75 * alpha);
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.62, 13 + Math.sin(t * 2 + i) * 4);
  }
  g.fillStyle(0x000000, 0.9 * alpha);
  g.fillEllipse(x, y, r * 1.7 * k, r * 1.7 * 0.62 * k);
}

/** The Being of Shadows: a tall antlered shape standing in its pool. `look` is where its eyes turn. */
export function drawBeing(g: Phaser.GameObjects.Graphics, x: number, y: number, rise: number, look: number, t: number, alpha: number): void {
  const k = Math.min(1, rise);
  g.fillStyle(0x000000, 0.5 * alpha);
  g.fillEllipse(x, y + 2, 70 * k, 22 * k);
  // The figure: a tall tapering shape, no feet, shoulders too wide.
  const h = 96 * k;
  const sw = Math.sin(t * 0.9) * 4;
  g.fillStyle(HV.shadow, alpha);
  g.fillPoints([P(x - 26, y + 4), P(x + 26, y + 4), P(x + 17 + sw, y - h * 0.62), P(x + 25 + sw, y - h * 0.8), P(x + sw, y - h * 0.9), P(x - 25 + sw, y - h * 0.8), P(x - 17 + sw, y - h * 0.62)], true);
  g.fillStyle(HV.shadowLit, 0.5 * alpha);
  g.fillPoints([P(x - 9, y), P(x + 3, y), P(x + 4 + sw, y - h * 0.7), P(x - 8 + sw, y - h * 0.7)], true);
  // Head and antlers.
  const hx = x + sw * 1.3, hy = y - h;
  g.fillStyle(HV.shadow, alpha);
  g.fillEllipse(hx, hy, 24, 30);
  drawAntler(g, hx - 8, hy - 9, -1, 32 * k, -sw * 0.5, alpha, HV.shadow, HV.shadowLit);
  drawAntler(g, hx + 8, hy - 9, 1, 32 * k, sw * 0.5, alpha, HV.shadow, HV.shadowLit);
  // Eyes: two white pinpricks, and nothing else.
  const lx = Math.cos(look) * 3, ly = Math.sin(look) * 2;
  g.fillStyle(0xffffff, alpha * (0.75 + 0.25 * Math.sin(t * 9)));
  g.fillCircle(hx - 5 + lx, hy - 2 + ly, 1.9);
  g.fillCircle(hx + 5 + lx, hy - 2 + ly, 1.9);
  // A mouth that only shows when it is about to feed.
  const grin = Math.max(0, Math.sin(t * 0.6)) ** 6;
  if (grin > 0.05) {
    g.fillStyle(HV.blood, alpha * grin);
    g.fillEllipse(hx + lx, hy + 8, 13, 4 * grin + 1);
    g.fillStyle(HV.teeth, alpha * grin);
    for (let i = -2; i <= 2; i++) g.fillTriangle(hx + lx + i * 2.4 - 1, hy + 7, hx + lx + i * 2.4 + 1, hy + 7, hx + lx + i * 2.4, hy + 7 + 3 * grin);
  }
}

// ── The Mimic ────────────────────────────────────────────────────────────────

/** A body splitting down the middle, black fingers hooking over the edges of the crack. `k` 0→1. */
export function drawCrackedBody(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number, t: number): void {
  const open = Math.min(1, k * 1.4) * 9;
  g.fillStyle(0x000000, 0.95);
  g.fillPoints([P(x - open * 0.2, y - 22), P(x + open * 0.5, y - 9), P(x - open * 0.4, y + 2), P(x + open * 0.4, y + 12), P(x, y + 22), P(x - open * 0.6, y + 10), P(x + open * 0.2, y), P(x - open * 0.7, y - 10)], true);
  g.lineStyle(1.4, HV.bloodLit, 0.9);
  g.lineBetween(x - open * 0.2, y - 22, x + open * 0.5, y - 9);
  g.lineBetween(x + open * 0.5, y - 9, x - open * 0.4, y + 2);
  g.lineBetween(x - open * 0.4, y + 2, x + open * 0.4, y + 12);
  g.lineBetween(x + open * 0.4, y + 12, x, y + 22);
  // Hands out of the top of the crack, planted on the ground either side.
  const reach = Math.max(0, k - 0.25) / 0.75;
  if (reach <= 0) return;
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1;
    const step = Math.sin(t * 7 + i * 1.6);
    const hx = x + side * (20 + (i > 1 ? 16 : 0)) * reach + step * 4, hy = y + 20 + (i > 1 ? -8 : 4) - Math.max(0, step) * 6;
    drawShadowArm(g, x + side * 2, y - 20, hx, hy, t + i, 0.2, 1, 4.6);
  }
}

/** The Mimic: two halves of a cracked shell slung between four long black arms, teeth in the gap. */
export function drawMimic(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, t: number, alpha: number, shell: number): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  // Arms: it walks on its hands.
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1;
    const fore = i < 2 ? 1 : -1;
    const step = Math.sin(t * 13 + i * 1.7);
    const hx = x + c * fore * 20 - s * side * 26 + c * step * 9, hy = y + s * fore * 20 + c * side * 26 + s * step * 9 + 8 - Math.max(0, step) * 7;
    drawShadowArm(g, x - s * side * 6, y + c * side * 6 - 6, hx, hy, t + i, 0.25, alpha, 5);
  }
  g.fillStyle(0x000000, 0.4 * alpha);
  g.fillEllipse(x, y + 12, 38, 12);
  // The shell halves, hinged apart.
  const gap = 5 + Math.sin(t * 5) * 1.5;
  for (const side of [-1, 1]) {
    const ox = -s * side * gap, oy = c * side * gap;
    g.fillStyle(shell, alpha);
    g.slice(x + ox, y + oy - 6, 15, ang + (side > 0 ? 0 : Math.PI), ang + (side > 0 ? Math.PI : TAU), false);
    g.fillPath();
    g.lineStyle(1.4, 0x000000, alpha);
    g.lineBetween(x + ox - c * 15, y + oy - 6 - s * 15, x + ox + c * 15, y + oy - 6 + s * 15);
    // Teeth along the broken edge.
    g.fillStyle(HV.teeth, alpha);
    for (let i = -3; i <= 3; i++) {
      const tx = x + ox + c * i * 4, ty = y + oy - 6 + s * i * 4;
      g.fillTriangle(tx - c * 1.5, ty - s * 1.5, tx + c * 1.5, ty + s * 1.5, tx + s * side * 4.5, ty - c * side * 4.5);
    }
  }
  // What is inside.
  g.fillStyle(0x000000, alpha);
  g.fillCircle(x, y - 6, 6.5);
  g.fillStyle(HV.eye, alpha);
  g.fillCircle(x + c * 2 - s * 2.4, y - 6 + s * 2 + c * 2.4, 1.5);
  g.fillCircle(x + c * 2 + s * 2.4, y - 6 + s * 2 - c * 2.4, 1.5);
}

/** What a tormented enemy sees where the Harvest stands: a black thing with horns and a very wide grin. */
export function drawDemon(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, t: number, alpha: number, lit: boolean): void {
  const r = 19;
  const j = lit ? (Math.random() - 0.5) * 2.4 : 0;
  g.fillStyle(0x000000, alpha);
  g.fillCircle(x + j, y, r);
  // Horns.
  for (const side of [-1, 1]) {
    bez(g, x + side * 10 + j, y - 13, x + side * 22 + j, y - 22, x + side * 15 + j, y - 36, 6, 1.2, 0x000000, alpha, 6);
  }
  // Long arms hanging to the floor.
  for (const side of [-1, 1]) drawShadowArm(g, x + side * 15 + j, y - 2, x + side * 25 + j + Math.sin(t * 2 + side) * 3, y + 27, t, 0.5, alpha, 4.4, 0x000000);
  const lx = Math.cos(ang) * 3, ly = Math.sin(ang) * 2;
  g.fillStyle(HV.eye, alpha);
  g.fillEllipse(x - 7 + lx + j, y - 5 + ly, 6.5, 3.4);
  g.fillEllipse(x + 7 + lx + j, y - 5 + ly, 6.5, 3.4);
  g.fillStyle(0xffffff, alpha);
  g.fillCircle(x - 7 + lx + j, y - 5 + ly, 0.9);
  g.fillCircle(x + 7 + lx + j, y - 5 + ly, 0.9);
  // The grin.
  g.fillStyle(HV.teeth, alpha);
  g.beginPath();
  g.arc(x + lx + j, y + 1 + ly, 13, 0.12, Math.PI - 0.12);
  g.closePath();
  g.fillPath();
  g.lineStyle(0.9, 0x000000, alpha);
  for (let i = -4; i <= 4; i++) g.lineBetween(x + lx + j + i * 2.7, y + 2 + ly, x + lx + j + i * 2.7, y + 13 + ly);
  g.lineBetween(x + lx + j - 12, y + 6 + ly, x + lx + j + 12, y + 6 + ly);
}

// ── Screen-space horrors ─────────────────────────────────────────────────────

/** Fog rolling in round the edges of the screen. `k` 0..1 is how far it has come. */
export function drawEdgeFog(g: Phaser.GameObjects.Graphics, W: number, H: number, k: number, t: number, color = 0x08060a): void {
  if (k <= 0) return;
  const depth = (60 + 70 * k);
  const n = 26;
  for (let ring = 0; ring < 3; ring++) {
    const inset = ring * depth * 0.34;
    const a = (0.5 - ring * 0.13) * k;
    g.fillStyle(color, a);
    for (let i = 0; i < n; i++) {
      const p = ((i + ring * 0.37) / n + t * 0.006 * (ring % 2 ? 1 : -1)) % 1;
      const per = p * 2 * (W + H);
      let x: number, y: number;
      if (per < W) { x = per; y = inset; }
      else if (per < W + H) { x = W - inset; y = per - W; }
      else if (per < 2 * W + H) { x = 2 * W + H - per; y = H - inset; }
      else { x = inset; y = 2 * (W + H) - per; }
      const r = depth * (0.62 + hrnd(ring + 1, i) * 0.5) + Math.sin(t * 0.8 + i * 1.9 + ring) * 9;
      g.fillCircle(x, y, r);
    }
  }
}

/** A black hand reaching in from the edge of the screen toward the middle. `k` 0→1→0. */
export function drawFogHand(g: Phaser.GameObjects.Graphics, W: number, H: number, edge: number, along: number, k: number, t: number): void {
  const reach = Math.sin(Math.min(1, k) * Math.PI) * 170;
  let x0: number, y0: number, dx: number, dy: number;
  if (edge === 0) { x0 = along * W; y0 = -20; dx = 0; dy = 1; }
  else if (edge === 1) { x0 = W + 20; y0 = along * H; dx = -1; dy = 0; }
  else if (edge === 2) { x0 = along * W; y0 = H + 20; dx = 0; dy = -1; }
  else { x0 = -20; y0 = along * H; dx = 1; dy = 0; }
  const wob = Math.sin(t * 5 + along * 20) * 14;
  drawShadowArm(g, x0, y0, x0 + dx * reach - dy * wob, y0 + dy * reach + dx * wob, t, 0.15 + 0.3 * Math.sin(t * 6), 0.96, 15, 0x000000);
}

/** A pair of eyes opening in the fog. `k` 0→1→0. */
export function drawFogEyes(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number, size: number): void {
  const open = Math.sin(Math.min(1, k) * Math.PI);
  for (const side of [-1, 1]) {
    g.fillStyle(HV.eye, 0.25 * open);
    g.fillCircle(x + side * size * 1.5, y, size * 1.8);
    g.fillStyle(0xffffff, open);
    g.fillEllipse(x + side * size * 1.5, y, size * 1.6, size * 1.2 * open);
    g.fillStyle(0x000000, open);
    g.fillEllipse(x + side * size * 1.5, y, size * 0.4, size * 1.1 * open);
  }
}

/** A tall thin figure standing in the fog, head tilted. `k` 0→1→0. */
export function drawFogWatcher(g: Phaser.GameObjects.Graphics, x: number, y: number, h: number, k: number, t: number): void {
  const a = Math.sin(Math.min(1, k) * Math.PI) * 0.92;
  g.fillStyle(0x000000, a);
  g.fillPoints([P(x - h * 0.13, y), P(x + h * 0.13, y), P(x + h * 0.1, y - h * 0.7), P(x - h * 0.1, y - h * 0.7)], true);
  const hx = x + Math.sin(t * 0.8) * 2 + h * 0.04, hy = y - h * 0.8;
  g.fillEllipse(hx, hy, h * 0.17, h * 0.22);
  drawAntler(g, hx - h * 0.05, hy - h * 0.08, -1, h * 0.26, 0, a, 0x000000, 0x000000);
  drawAntler(g, hx + h * 0.05, hy - h * 0.08, 1, h * 0.26, 0, a, 0x000000, 0x000000);
  drawShadowArm(g, x - h * 0.11, y - h * 0.62, x - h * 0.2, y - h * 0.05, t, 0.4, a, h * 0.035, 0x000000);
  drawShadowArm(g, x + h * 0.11, y - h * 0.62, x + h * 0.2, y - h * 0.05, t + 2, 0.4, a, h * 0.035, 0x000000);
  g.fillStyle(0xffffff, a);
  g.fillCircle(hx - h * 0.03, hy, h * 0.012);
  g.fillCircle(hx + h * 0.03, hy, h * 0.012);
}

/**
 * Harvest's jumpscare: the cultist, skull shoved up off its face, the mouth under it far too wide,
 * the knife coming down. `k` 0→1.
 */
export function drawCultistScare(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number, k: number, t: number): void {
  const grow = 0.75 + Math.min(1, k * 7) * 0.45;
  const W = s * grow, H = s * 1.2 * grow;
  const x = cx + (Math.random() - 0.5) * 22 * (1 - k), y = cy + (Math.random() - 0.5) * 22 * (1 - k);
  // Hood.
  g.fillStyle(0x120a18, 1);
  g.fillEllipse(x, y + H * 0.05, W * 1.25, H * 1.25);
  // Face: grey, stretched.
  g.fillStyle(0x8f8a94, 1);
  g.fillEllipse(x, y + H * 0.12, W * 0.8, H * 0.92);
  g.fillStyle(0x6b6672, 1);
  g.fillEllipse(x, y + H * 0.2, W * 0.66, H * 0.7);
  // The skull, lifted: up over the brow, sockets empty, antlers off the top of the screen.
  const sy = y - H * 0.42;
  g.fillStyle(HV.boneDark, 1);
  g.fillEllipse(x, sy, W * 0.92, H * 0.42);
  g.fillStyle(HV.bone, 1);
  g.fillEllipse(x, sy - H * 0.02, W * 0.84, H * 0.36);
  g.fillPoints([P(x - W * 0.22, sy + H * 0.08), P(x + W * 0.22, sy + H * 0.08), P(x + W * 0.1, sy + H * 0.26), P(x - W * 0.1, sy + H * 0.26)], true);
  g.fillStyle(0x000000, 1);
  g.fillEllipse(x - W * 0.2, sy, W * 0.2, H * 0.13);
  g.fillEllipse(x + W * 0.2, sy, W * 0.2, H * 0.13);
  g.fillStyle(HV.teeth, 1);
  for (let i = -3; i <= 3; i++) g.fillTriangle(x + i * W * 0.03 - W * 0.014, sy + H * 0.26, x + i * W * 0.03 + W * 0.014, sy + H * 0.26, x + i * W * 0.03, sy + H * 0.31);
  for (const side of [-1, 1]) {
    drawAntler(g, x + side * W * 0.3, sy - H * 0.12, side, H * 0.62, Math.sin(t * 30) * 3, 1, HV.antler, HV.antlerLit);
    drawCharm(g, x + side * W * 0.42, sy + H * 0.06, H * 0.2, Math.sin(t * 18 + side) * 8, side > 0 ? 1 : 3, 1, (c) => c);
  }
  // Eyes: small, white, far apart, looking straight at you.
  const ey = y + H * 0.02;
  g.fillStyle(0x000000, 1);
  g.fillEllipse(x - W * 0.2, ey, W * 0.17, H * 0.1);
  g.fillEllipse(x + W * 0.2, ey, W * 0.17, H * 0.1);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(x - W * 0.2 + Math.sin(t * 43) * 2, ey, W * 0.022);
  g.fillCircle(x + W * 0.2 + Math.sin(t * 39) * 2, ey, W * 0.022);
  // The mouth: it goes down past where a jaw should end.
  const my = y + H * 0.36, mw = W * 0.52, mh = H * 0.5 * (0.55 + Math.min(1, k * 5) * 0.45);
  g.fillStyle(0x100204, 1);
  g.fillEllipse(x, my, mw, mh);
  g.fillStyle(0x5a0a12, 1);
  g.fillEllipse(x, my + mh * 0.18, mw * 0.6, mh * 0.5);
  g.fillStyle(HV.teeth, 1);
  const n = 13;
  for (let i = 0; i < n; i++) {
    const tx = x - mw * 0.45 + (i / (n - 1)) * mw * 0.9;
    const edge = Math.sqrt(Math.max(0, 1 - ((tx - x) / (mw * 0.5)) ** 2));
    const top = my - mh * 0.5 * edge, bot = my + mh * 0.5 * edge;
    const tl = mh * 0.24 * edge + 4;
    g.fillTriangle(tx - 5, top, tx + 5, top, tx + (hrnd(i, 1) - 0.5) * 4, top + tl);
    g.fillTriangle(tx - 5, bot, tx + 5, bot, tx + (hrnd(i, 2) - 0.5) * 4, bot - tl * 0.8);
  }
  // The knife, huge, coming down across the face.
  const ka = 2.2 - Math.min(1, k * 3) * 0.7;
  drawKnife(g, x + W * 0.72, y - H * 0.5, ka, s * 0.95, 1, (c) => c, 1);
}

/** The Mimic's jumpscare: your own body split in two, a face in the crack, hands either side of the screen. */
export function drawMimicScare(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number, k: number, t: number, shell: number): void {
  const grow = 0.7 + Math.min(1, k * 7) * 0.5;
  const R = s * 0.52 * grow;
  const x = cx + (Math.random() - 0.5) * 26 * (1 - k), y = cy + (Math.random() - 0.5) * 26 * (1 - k);
  const gap = R * (0.18 + Math.min(1, k * 4) * 0.34);
  // The two halves.
  for (const side of [-1, 1]) {
    g.fillStyle(shell, 1);
    g.slice(x + side * gap, y, R, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : Math.PI * 1.5, false);
    g.fillPath();
    g.fillStyle(0x000000, 0.35);
    g.slice(x + side * gap, y, R * 0.8, side > 0 ? -Math.PI / 2 : Math.PI / 2, side > 0 ? Math.PI / 2 : Math.PI * 1.5, false);
    g.fillPath();
    // A dead eye on each half.
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x + side * (gap + R * 0.45), y - R * 0.25, R * 0.16);
    g.fillStyle(0x000000, 1);
    g.fillCircle(x + side * (gap + R * 0.45), y - R * 0.25 - R * 0.07, R * 0.07);
    // Teeth down the broken edge.
    g.fillStyle(HV.teeth, 1);
    for (let i = -6; i <= 6; i++) {
      const ty = y + (i / 6.5) * R;
      const tl = R * 0.2 * Math.sqrt(Math.max(0, 1 - (i / 6.5) ** 2)) + 6;
      g.fillTriangle(x + side * gap, ty - 7, x + side * gap, ty + 7, x + side * (gap - tl), ty + (hrnd(i + 9, side + 2) - 0.5) * 6);
    }
  }
  // The dark between, and what is looking out of it.
  g.fillStyle(0x000000, 1);
  g.fillRect(x - gap, y - R, gap * 2, R * 2);
  g.fillStyle(HV.eye, 1);
  g.fillCircle(x - gap * 0.4 + Math.sin(t * 41) * 2, y - R * 0.2, gap * 0.16 + 2);
  g.fillCircle(x + gap * 0.4 + Math.sin(t * 37) * 2, y - R * 0.2, gap * 0.16 + 2);
  g.fillStyle(HV.teeth, 1);
  for (let i = -3; i <= 3; i++) g.fillTriangle(x + i * gap * 0.22 - 3, y + R * 0.2, x + i * gap * 0.22 + 3, y + R * 0.2, x + i * gap * 0.22, y + R * 0.2 + 14);
  // Hands gripping the screen.
  for (const side of [-1, 1]) {
    drawShadowArm(g, x + side * gap * 0.5, y - R * 0.9, x + side * (R * 1.55), y - R * 0.5 + Math.sin(t * 25 + side) * 5, t, 0.5, 1, 20, 0x000000);
    drawShadowArm(g, x + side * gap * 0.5, y + R * 0.6, x + side * (R * 1.45), y + R * 0.95 + Math.sin(t * 22 + side) * 5, t + 3, 0.5, 1, 20, 0x000000);
  }
}
