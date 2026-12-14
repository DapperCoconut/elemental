import Phaser from 'phaser';
import {
  AvatarSpec, BaseAvatar, ColorFn, TAU,
  drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb,
} from './ElementVisuals';

/** Adrenaline's palette: a red-jersey football player in a gold helmet, plus his sports gear. */
export const AD = {
  jersey: 0xd8342c,
  jerseyDeep: 0x8a1a14,
  jerseyLit: 0xff7a5a,
  number: 0xffffff,
  helmet: 0xffb21e,
  helmetDeep: 0xb8740a,
  helmetLit: 0xffe08a,
  mask: 0xb9c2cc,
  maskDark: 0x4a525a,
  stripe: 0xffffff,
  eyeBlack: 0x1a1a1a,
  hair: 0x3a2414,
  glove: 0xf6f6f6,
  gloveDeep: 0xb9c0c8,
  golf: 0xffffff,
  golfShade: 0xc9d0d8,
  spring: 0xc9d2da,
  springDark: 0x6c7782,
  pad: 0xff3e7a,
  padDeep: 0x9c1e48,
  football: 0x8a4a22,
  footballDeep: 0x56290f,
  lace: 0xffffff,
  bat: 0xd9a35a,
  batDark: 0x8a5a24,
  batGrip: 0x2a2a2a,
  deck: 0x2a2a2a,
  deckArt: 0xff5a1f,
  wheel: 0xfff2a8,
  truck: 0x9aa3ad,
  rail: 0xc8d2dc,
  railDark: 0x5d6873,
  basketball: 0xe8731f,
  basketLine: 0x3a1a08,
  crack: 0x24160c,
  crackLit: 0xffb050,
  fire: 0xff7a1a,
  fireLit: 0xffe07a,
  fireDeep: 0xc22a0a,
  stamina: 0x8cff5a,
  staminaDeep: 0x2f8a1e,
  staminaOut: 0xff3a3a,
  receiver: 0x3a6ee8,
  turf: 0x3fa34d,
  route: 0xffffff,
};

export const ADRENALINE_COLOR = 0xff5a1f;

const ADRENALINE_AVATAR: AvatarSpec = {
  hands: [
    { r: 8, color: AD.gloveDeep, alpha: 1 },
    { r: 6.8, color: AD.glove, alpha: 1 },
    { r: 2.2, color: 0xffffff, alpha: 0.9, ox: -2, oy: -2.2 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: 0x1a1210,
  squash: { div: 12, x: 0.55, y: 0.3 },
};

/** Tiny deterministic hash → 0..1, for crack and grain layouts. */
export function rnd(i: number, k: number): number {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * The Adrenaline rig: a round football player in a red jersey with shoulder pads and a big
 * number 7, a gold helmet with a face mask (cracked once per shot it has taken), eye black, and
 * white-gloved ball hands. Without the helmet a tuft of hair and a sweatband show.
 * `skating` stands him on a skateboard; `sprint` streams speed lines behind him.
 */
export class AdrenalineAvatar extends BaseAvatar {
  /** Hits the helmet can still take: 3 full, 0 = off. */
  helmet = 3;
  skating = false;
  /** 0..1 trick flip progress (the board spins under him), 0 when none. */
  trick = 0;
  trickKind = 0;
  sprint = false;
  /** 1 on a landed hit, decays: the body squashes. */
  punch = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, ADRENALINE_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.punch = Math.max(0, this.punch - delta / 260);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(_on: boolean): void {}

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    g.fillStyle(0x000000, 0.25 * alpha);
    g.fillEllipse(x, y + 20, 38, 10);
    if (this.skating) {
      // The board under his feet, along the way he faces; a flip spins it.
      const flip = this.trick > 0 ? Math.sin(this.trick * Math.PI) : 0;
      const spin = this.trickKind % 2 === 0 ? this.trick * TAU : 0;
      drawSkateboard(g, col, x, y + 16 - flip * 10, this.facing + spin, flip, alpha);
    }
    if (this.sprint) {
      const back = this.facing + Math.PI;
      g.lineStyle(2, 0xffffff, 0.35 * alpha);
      for (let k = -1; k <= 1; k++) {
        const ox = Math.cos(back + Math.PI / 2) * k * 9, oy = Math.sin(back + Math.PI / 2) * k * 9;
        const l = 14 + ((this.t * 60 + k * 7) % 10);
        g.lineBetween(x + ox + Math.cos(back) * 20, y + oy + Math.sin(back) * 20, x + ox + Math.cos(back) * (20 + l), y + oy + Math.sin(back) * (20 + l));
      }
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const R = 17;
    const sq = this.punch * 0.12;
    g.fillStyle(col(AD.jerseyDeep), alpha);
    g.fillEllipse(x, y + 0.8, (R + 1) * 2 * (1 + sq), (R + 1) * 2 * (1 - sq));
    g.fillStyle(col(AD.jersey), alpha);
    g.fillEllipse(x, y, R * 2 * (1 + sq), R * 2 * (1 - sq));
    g.fillStyle(col(AD.jerseyLit), 0.5 * alpha);
    g.fillEllipse(x - 5, y - 7, 14, 7);
    // Shoulder pads: two big rounded humps riding the upper sides, white-trimmed.
    for (const side of [-1, 1]) {
      g.fillStyle(col(AD.jerseyDeep), alpha);
      g.fillEllipse(x + side * 13, y - 4, 15, 12);
      g.fillStyle(col(AD.jersey), alpha);
      g.fillEllipse(x + side * 13, y - 5, 13, 10);
      g.lineStyle(1.4, col(AD.stripe), 0.9 * alpha);
      g.beginPath();
      g.arc(x + side * 13, y - 5, 6, Math.PI * 1.1, Math.PI * 1.9);
      g.strokePath();
    }
    // A big white 7 on the chest.
    g.fillStyle(col(AD.number), 0.95 * alpha);
    g.fillRect(x - 5, y + 3, 10, 2.6);
    g.lineStyle(2.6, col(AD.number), 0.95 * alpha);
    g.lineBetween(x + 4.2, y + 4.5, x - 1.5, y + 13);
    // Sleeve stripes.
    g.lineStyle(1.6, col(AD.stripe), 0.8 * alpha);
    g.lineBetween(x - 16, y + 3, x - 12, y + 8);
    g.lineBetween(x + 16, y + 3, x + 12, y + 8);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const look = this.facing;
    const fx = Math.cos(look) * 2.4;
    // Eye black under both eyes.
    g.fillStyle(AD.eyeBlack, 0.9 * alpha);
    for (const side of [-1, 1]) g.fillRect(x + side * 7.2 + fx - 3, y + 1.2, 6, 1.8);
    if (this.helmet > 0) {
      drawHelmetOn(g, col, x, y, look, 3 - this.helmet, alpha);
    } else {
      // No helmet: a sweatband and a messy tuft of hair.
      g.fillStyle(col(AD.hair), alpha);
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i - 2.5) * 0.28;
        g.fillTriangle(
          x + Math.cos(a - 0.18) * 13, y - 8 + Math.sin(a - 0.18) * 9,
          x + Math.cos(a + 0.18) * 13, y - 8 + Math.sin(a + 0.18) * 9,
          x + Math.cos(a) * 21, y - 8 + Math.sin(a) * 14 + Math.sin(this.t * 6 + i) * 0.8,
        );
      }
      g.fillStyle(col(AD.stripe), alpha);
      g.fillRect(x - 15, y - 11, 30, 3.4);
      g.fillStyle(col(AD.jersey), alpha);
      g.fillRect(x - 15, y - 10.2, 30, 1.2);
    }
  }

  protected emitTrail(x: number, y: number): void {
    if (Math.random() > 0.1) return;
    const s = this.scene;
    // Kicked-up turf.
    const d = s.add.rectangle(x, y + 6, 2.4, 2.4, AD.turf, 0.9).setDepth(3.2);
    s.tweens.add({ targets: d, y: y + 14, alpha: 0, duration: 420, onComplete: () => d.destroy() });
  }
}

/** The helmet worn: a gold dome over the brow with a white centre stripe, cracks, and a face mask. */
function drawHelmetOn(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, look: number, cracks: number, alpha: number): void {
  const cy = y - 6;
  g.fillStyle(col(AD.helmetDeep), alpha);
  g.beginPath();
  g.arc(x, cy, 20, Math.PI * 0.94, Math.PI * 2.06, false);
  g.closePath();
  g.fillPath();
  g.fillStyle(col(AD.helmet), alpha);
  g.beginPath();
  g.arc(x, cy - 0.6, 18.6, Math.PI * 0.96, Math.PI * 2.04, false);
  g.closePath();
  g.fillPath();
  g.fillStyle(col(AD.helmetLit), 0.7 * alpha);
  g.fillEllipse(x - 6, cy - 11, 12, 5);
  // Centre stripe, turned with the head.
  const sx = x + Math.cos(look) * 4;
  g.fillStyle(col(AD.stripe), 0.95 * alpha);
  g.fillRect(sx - 1.6, cy - 18.5, 3.2, 17);
  // Ear holes.
  for (const side of [-1, 1]) {
    g.fillStyle(col(AD.helmetDeep), alpha);
    g.fillCircle(x + side * 16 - Math.cos(look) * 2, cy + 2, 2.6);
  }
  // Cracks, one per hit taken.
  g.lineStyle(1.3, 0x2a1a08, 0.9 * alpha);
  for (let c = 0; c < cracks; c++) {
    const bx = x + (c === 0 ? 8 : c === 1 ? -9 : 1), by = cy - (c === 2 ? 15 : 9);
    let px = bx, py = by;
    for (let k = 0; k < 3; k++) {
      const nx = px + (rnd(c, k) - 0.5) * 8, ny = py + 3 + rnd(c, k + 5) * 3;
      g.lineBetween(px, py, nx, ny);
      px = nx; py = ny;
    }
  }
  // Face mask: two bars across the lower face and a centre bar, swung toward the aim.
  const mx = Math.cos(look) * 3.5;
  g.lineStyle(2.2, col(AD.maskDark), alpha);
  g.lineBetween(x - 12 + mx, y + 4, x + 12 + mx, y + 4);
  g.lineBetween(x - 10 + mx, y + 8, x + 10 + mx, y + 8);
  g.lineStyle(1.3, col(AD.mask), alpha);
  g.lineBetween(x - 12 + mx, y + 3.6, x + 12 + mx, y + 3.6);
  g.lineBetween(x - 10 + mx, y + 7.6, x + 10 + mx, y + 7.6);
  g.lineBetween(x + mx, y + 2, x + mx, y + 9);
  for (const side of [-1, 1]) {
    g.lineStyle(2, col(AD.maskDark), alpha);
    g.lineBetween(x + side * 12 + mx, y + 4, x + side * 17, y - 1);
  }
}

/** A helmet knocked off and lying (or tumbling) on the floor. */
export function drawFallenHelmet(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, rot: number, alpha: number): void {
  g.fillStyle(0x000000, 0.25 * alpha);
  g.fillEllipse(x, y + 8, 26, 7);
  const ca = Math.cos(rot), sa = Math.sin(rot);
  const pt = (px: number, py: number): [number, number] => [x + px * ca - py * sa, y + px * sa + py * ca];
  g.fillStyle(col(AD.helmetDeep), alpha);
  g.beginPath();
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI + (k / 12) * Math.PI;
    const [px, py] = pt(Math.cos(a) * 13, Math.sin(a) * 11 + 4);
    if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fillPath();
  g.fillStyle(col(AD.helmet), alpha);
  g.beginPath();
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI + (k / 12) * Math.PI;
    const [px, py] = pt(Math.cos(a) * 11.5, Math.sin(a) * 9.6 + 3.6);
    if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fillPath();
  const [s0x, s0y] = pt(0, -6);
  const [s1x, s1y] = pt(0, 3);
  g.lineStyle(2.2, col(AD.stripe), alpha);
  g.lineBetween(s0x, s0y, s1x, s1y);
  const [m0x, m0y] = pt(-9, 5);
  const [m1x, m1y] = pt(9, 5);
  g.lineStyle(2, col(AD.maskDark), alpha);
  g.lineBetween(m0x, m0y, m1x, m1y);
}

/** A golf ball (white, dimpled) with a shadow under it at height `z`; flaming ones burn. */
export function drawGolfBall(g: Phaser.GameObjects.Graphics, x: number, y: number, z: number, spin: number, fire: boolean, t: number, alpha = 1): void {
  g.fillStyle(0x000000, 0.28 * alpha);
  g.fillEllipse(x, y + 4, 10 - Math.min(4, z * 0.1), 3.6);
  const by = y - z;
  if (fire) {
    for (let i = 0; i < 4; i++) {
      const a = t * 9 + i * 1.6;
      g.fillStyle(i % 2 ? AD.fire : AD.fireLit, 0.55 * alpha);
      g.fillCircle(x + Math.cos(a) * 3, by + Math.sin(a) * 2 - 2, 6.5 - i);
    }
  }
  g.fillStyle(AD.golfShade, alpha);
  g.fillCircle(x, by, 5);
  g.fillStyle(AD.golf, alpha);
  g.fillCircle(x - 0.4, by - 0.5, 4.3);
  g.fillStyle(AD.golfShade, 0.8 * alpha);
  for (let i = 0; i < 4; i++) {
    const a = spin + i * (TAU / 4);
    g.fillCircle(x + Math.cos(a) * 2.4, by + Math.sin(a) * 2.4, 0.8);
  }
  g.fillStyle(0xffffff, alpha);
  g.fillCircle(x - 1.6, by - 1.8, 1.2);
}

/** A tee spot: where a ball waits to be putted. */
export function drawTee(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
  g.fillStyle(AD.turf, 0.6 * alpha);
  g.fillEllipse(x, y + 3, 22, 8);
  g.fillStyle(0xffffff, 0.8 * alpha);
  g.fillRect(x - 1, y - 1, 2, 5);
}

/** A bouncy spring on a base plate, with a pink pad; `squash` 0..1 compresses it. */
export function drawSpring(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, squash: number, alpha = 1): void {
  g.fillStyle(0x000000, 0.25 * alpha);
  g.fillEllipse(x, y + 6, 26, 8);
  g.fillStyle(col(AD.springDark), alpha);
  g.fillEllipse(x, y + 4, 22, 7);
  g.fillStyle(col(AD.spring), alpha);
  g.fillEllipse(x, y + 3, 19, 5.5);
  const h = 14 * (1 - squash * 0.6);
  const coils = 4;
  g.lineStyle(2.4, col(AD.springDark), alpha);
  g.beginPath();
  for (let k = 0; k <= coils * 8; k++) {
    const p = k / (coils * 8);
    const px = x + Math.sin(p * coils * TAU) * 7;
    const py = y + 2 - p * h;
    if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.strokePath();
  g.lineStyle(1.2, col(AD.spring), alpha);
  g.beginPath();
  for (let k = 0; k <= coils * 8; k++) {
    const p = k / (coils * 8);
    const px = x + Math.sin(p * coils * TAU) * 7 - 0.6;
    const py = y + 1.4 - p * h;
    if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.strokePath();
  g.fillStyle(col(AD.padDeep), alpha);
  g.fillEllipse(x, y + 2 - h, 20, 7);
  g.fillStyle(col(AD.pad), alpha);
  g.fillEllipse(x, y + 1 - h, 18, 5.5);
  g.fillStyle(0xffffff, 0.5 * alpha);
  g.fillEllipse(x - 4, y - h, 6, 2);
}

/** A little wide receiver: a round orb in the team jersey and a tiny gold helmet, ball feet. */
export function drawReceiver(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, t: number,
  running: boolean, hasBall: boolean, alpha = 1,
): void {
  const r = 10;
  const bob = running ? Math.abs(Math.sin(t * 14)) * 2 : 0;
  g.fillStyle(0x000000, 0.25 * alpha);
  g.fillEllipse(x, y + r + 2, r * 2, 5);
  // Ball feet, pumping when running.
  for (const side of [-1, 1]) {
    const step = running ? Math.sin(t * 14 + (side > 0 ? Math.PI : 0)) * 4 : 0;
    const px = -Math.sin(ang) * side * 5 + Math.cos(ang) * step;
    const py = Math.cos(ang) * side * 5 + Math.sin(ang) * step;
    drawCritterBall(g, x + px, y + r - 1 + py * 0.5, 3.4, col(AD.jerseyDeep), alpha);
  }
  const by = y - bob;
  drawCritterOrb(g, x, by, r, col(AD.receiver), alpha);
  // Jersey number stripe.
  g.fillStyle(0xffffff, 0.85 * alpha);
  g.fillRect(x - 3, by + 2, 6, 1.6);
  // Tiny helmet.
  g.fillStyle(col(AD.helmetDeep), alpha);
  g.beginPath();
  g.arc(x, by - 2, r + 0.5, Math.PI * 0.95, Math.PI * 2.05, false);
  g.closePath();
  g.fillPath();
  g.fillStyle(col(AD.helmet), alpha);
  g.beginPath();
  g.arc(x, by - 2.4, r - 0.4, Math.PI, Math.PI * 2, false);
  g.closePath();
  g.fillPath();
  g.fillStyle(0xffffff, 0.9 * alpha);
  g.fillRect(x + Math.cos(ang) * 2 - 0.8, by - 11.5, 1.6, 8);
  drawCritterEyes(g, x, by + 1, r, ang, alpha, { brow: running ? 0.6 : 0 });
  g.lineStyle(1.4, col(AD.maskDark), alpha);
  g.lineBetween(x - 6 + Math.cos(ang) * 2, by + 4.5, x + 6 + Math.cos(ang) * 2, by + 4.5);
  drawCritterGlint(g, x, by, r, alpha * 0.6);
  // Ball hands; with the ball, it is tucked under one arm.
  for (const side of [-1, 1]) {
    const hx = x - Math.sin(ang) * side * 11, hy = by + Math.cos(ang) * side * 11 + 2;
    drawCritterBall(g, hx, hy, 3.4, col(AD.glove), alpha);
  }
  if (hasBall) drawFootball(g, x - Math.sin(ang) * 9, by + Math.cos(ang) * 9 + 1, ang, 0, alpha, 0.75);
}

/** A football: brown spheroid with white laces, pointing along `ang`. */
export function drawFootball(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, spin: number, alpha = 1, scale = 1): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const L = 9 * scale, W = 5.4 * scale;
  const pts = (rx: number, ry: number): Phaser.Math.Vector2[] => {
    const out: Phaser.Math.Vector2[] = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      const px = Math.cos(a) * rx, py = Math.sin(a) * ry;
      out.push(new Phaser.Math.Vector2(x + px * ca - py * sa, y + px * sa + py * ca));
    }
    return out;
  };
  g.fillStyle(AD.footballDeep, alpha);
  g.fillPoints(pts(L, W), true);
  g.fillStyle(AD.football, alpha);
  g.fillPoints(pts(L * 0.9, W * 0.82), true);
  // Laces roll with the spin.
  const lo = Math.sin(spin) * W * 0.35;
  const lx = x - sa * lo, ly = y + ca * lo;
  g.lineStyle(1.2 * scale, AD.lace, alpha * (0.5 + Math.abs(Math.cos(spin)) * 0.5));
  g.lineBetween(lx - ca * L * 0.45, ly - sa * L * 0.45, lx + ca * L * 0.45, ly + sa * L * 0.45);
  for (let k = -2; k <= 2; k++) {
    const cx = lx + ca * k * L * 0.18, cy = ly + sa * k * L * 0.18;
    g.lineBetween(cx - sa * 1.8 * scale, cy + ca * 1.8 * scale, cx + sa * 1.8 * scale, cy - ca * 1.8 * scale);
  }
}

/** A baseball bat from the hand at (x, y) along `ang`, `len` long; `charge` 1 glows hot. */
export function drawBat(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, charge: number, t: number, alpha = 1): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const nx = -sa, ny = ca;
  const w0 = 2.6 + len * 0.02, w1 = 4.5 + len * 0.07;
  const poly = (k: number): Phaser.Math.Vector2[] => [
    new Phaser.Math.Vector2(x + nx * w0 * k, y + ny * w0 * k),
    new Phaser.Math.Vector2(x + ca * len * 0.85 + nx * w1 * k, y + sa * len * 0.85 + ny * w1 * k),
    new Phaser.Math.Vector2(x + ca * len + nx * w1 * 0.7 * k, y + sa * len + ny * w1 * 0.7 * k),
    new Phaser.Math.Vector2(x + ca * len - nx * w1 * 0.7 * k, y + sa * len - ny * w1 * 0.7 * k),
    new Phaser.Math.Vector2(x + ca * len * 0.85 - nx * w1 * k, y + sa * len * 0.85 - ny * w1 * k),
    new Phaser.Math.Vector2(x - nx * w0 * k, y - ny * w0 * k),
  ];
  if (charge >= 0.98) {
    for (let i = 0; i < 5; i++) {
      const p = 0.4 + i * 0.14;
      g.fillStyle(i % 2 ? AD.fire : AD.fireLit, 0.5 * alpha);
      g.fillCircle(x + ca * len * p + Math.sin(t * 20 + i) * 2, y + sa * len * p - 4 - Math.abs(Math.sin(t * 11 + i)) * 5, w1 * (0.8 + Math.sin(t * 17 + i) * 0.2));
    }
  }
  g.fillStyle(AD.batDark, alpha);
  g.fillPoints(poly(1.18), true);
  g.fillStyle(charge >= 0.98 ? 0xf0b060 : AD.bat, alpha);
  g.fillPoints(poly(1), true);
  // Grip tape and knob.
  g.lineStyle(w0 * 2.2, AD.batGrip, alpha);
  g.lineBetween(x, y, x + ca * len * 0.22, y + sa * len * 0.22);
  g.fillStyle(AD.batGrip, alpha);
  g.fillCircle(x - ca * 1.5, y - sa * 1.5, w0 * 1.5);
  g.lineStyle(1.2, 0xffffff, 0.35 * alpha);
  g.lineBetween(x + ca * len * 0.4 + nx * w1 * 0.4, y + sa * len * 0.4 + ny * w1 * 0.4, x + ca * len * 0.92 + nx * w1 * 0.4, y + sa * len * 0.92 + ny * w1 * 0.4);
}

/** A skateboard (deck, grip, orange art, four cream wheels) centred at (x, y) along `ang`. */
export function drawSkateboard(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, flip: number, alpha = 1): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const L = 26, W = 8 * (1 - flip * 0.7);
  const nx = -sa, ny = ca;
  const corner = (u: number, v: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + ca * u + nx * v, y + sa * u * 0.6 + ny * v * 0.6);
  // Wheels.
  g.fillStyle(col(AD.wheel), alpha);
  for (const u of [-16, 16]) for (const v of [-W * 0.7, W * 0.7]) {
    const p = corner(u, v);
    g.fillCircle(p.x, p.y + 3, 2.6);
  }
  const deck: Phaser.Math.Vector2[] = [];
  for (let k = 0; k <= 10; k++) { const a = -Math.PI / 2 + (k / 10) * Math.PI; deck.push(corner(L - W + Math.cos(a) * W, Math.sin(a) * W)); }
  for (let k = 0; k <= 10; k++) { const a = Math.PI / 2 + (k / 10) * Math.PI; deck.push(corner(-L + W + Math.cos(a) * W, Math.sin(a) * W)); }
  g.fillStyle(col(AD.deckArt), alpha);
  g.fillPoints(deck.map((p) => new Phaser.Math.Vector2(p.x, p.y + 1.4)), true);
  g.fillStyle(col(AD.deck), alpha);
  g.fillPoints(deck, true);
  // Flame stripe on the grip when it flips (the art shows).
  if (flip > 0.3) {
    g.fillStyle(col(AD.deckArt), flip * alpha);
    g.fillPoints(deck, true);
    g.fillStyle(AD.fireLit, flip * alpha);
    const a = corner(-L * 0.5, 0), b = corner(L * 0.5, 0);
    g.fillTriangle(a.x, a.y - 2, b.x, b.y, a.x, a.y + 2);
  }
}

/** A grind rail: a steel rod on posts; `rise` 0..1 grows it out of the floor. */
export function drawRail(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number, rise: number, t: number, alpha = 1): void {
  if (rise <= 0) return;
  const lift = 8 * rise;
  g.fillStyle(0x000000, 0.25 * alpha * rise);
  g.fillRect(Math.min(x1, x2) - 3, Math.min(y1, y2) + 3, Math.abs(x2 - x1) + 6, Math.abs(y2 - y1) + 6);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const posts = Math.max(2, Math.floor(len / 90));
  g.lineStyle(3, AD.railDark, alpha);
  for (let k = 0; k <= posts; k++) {
    const p = k / posts;
    const px = x1 + (x2 - x1) * p, py = y1 + (y2 - y1) * p;
    g.lineBetween(px, py + 2, px, py - lift);
  }
  g.lineStyle(5, AD.railDark, alpha);
  g.lineBetween(x1, y1 - lift, x2, y2 - lift);
  g.lineStyle(3, AD.rail, alpha);
  g.lineBetween(x1, y1 - lift - 0.8, x2, y2 - lift - 0.8);
  // A glint that runs along the rod.
  const gp = (t * 0.4) % 1;
  g.fillStyle(0xffffff, 0.8 * alpha * rise);
  g.fillCircle(x1 + (x2 - x1) * gp, y1 + (y2 - y1) * gp - lift - 1, 1.6);
}

/** A basketball: orange with dark seams, rotated by `spin`. */
export function drawBasketball(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, spin: number, alpha = 1): void {
  g.fillStyle(0x7a3208, alpha);
  g.fillCircle(x, y, r + 0.8);
  g.fillStyle(AD.basketball, alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(0xffb070, 0.5 * alpha);
  g.fillCircle(x - r * 0.3, y - r * 0.3, r * 0.4);
  g.lineStyle(Math.max(1, r * 0.14), AD.basketLine, alpha);
  const ca = Math.cos(spin), sa = Math.sin(spin);
  g.lineBetween(x - ca * r, y - sa * r, x + ca * r, y + sa * r);
  g.lineBetween(x + sa * r, y - ca * r, x - sa * r, y + ca * r);
  g.beginPath();
  g.arc(x + ca * r * 1.1, y + sa * r * 1.1, r * 0.75, spin + Math.PI * 0.62, spin + Math.PI * 1.38, false);
  g.strokePath();
  g.beginPath();
  g.arc(x - ca * r * 1.1, y - sa * r * 1.1, r * 0.75, spin - Math.PI * 0.38, spin + Math.PI * 0.38, false);
  g.strokePath();
}

/** Cracked earth round a dunk: jagged fissures out to `r`, glowing while fresh. */
export function drawCrack(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, seed: number, alpha: number, glow: number): void {
  g.fillStyle(0x3a2616, 0.3 * alpha);
  g.fillEllipse(x, y, r * 2, r * 1.3);
  g.fillStyle(0x1a0f06, 0.45 * alpha);
  g.fillEllipse(x, y, r * 0.7, r * 0.45);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU + rnd(seed, i) * 0.5;
    let px = x, py = y;
    const steps = 4;
    for (let k = 1; k <= steps; k++) {
      const d = (k / steps) * r * (0.75 + rnd(seed, i + k * 7) * 0.25);
      const a = a0 + (rnd(seed, i * 3 + k) - 0.5) * 0.5;
      const nx = x + Math.cos(a) * d, ny = y + Math.sin(a) * d * 0.65;
      const w = (steps - k + 1) * 0.9;
      g.lineStyle(w + 1.5, AD.crack, alpha);
      g.lineBetween(px, py, nx, ny);
      if (glow > 0) {
        g.lineStyle(Math.max(0.8, w * 0.5), AD.crackLit, glow * alpha);
        g.lineBetween(px, py, nx, ny);
      }
      px = nx; py = ny;
    }
  }
}

/** A lick of fire on the floor (a flaming ball's trail). */
export function drawFirePatch(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, alpha: number): void {
  g.fillStyle(AD.fireDeep, 0.35 * alpha);
  g.fillEllipse(x, y, r * 2, r * 1.1);
  for (let i = 0; i < 3; i++) {
    const h = 6 + Math.abs(Math.sin(t * 9 + i * 2 + x)) * 8;
    const ox = (i - 1) * r * 0.5;
    g.fillStyle(i === 1 ? AD.fireLit : AD.fire, 0.75 * alpha);
    g.fillTriangle(x + ox - 4, y, x + ox + 4, y, x + ox + Math.sin(t * 7 + i) * 2, y - h);
  }
}

/** The stamina bar under the top health bar. */
export function drawStaminaBar(
  g: Phaser.GameObjects.Graphics, cx: number, top: number, w: number, frac: number,
  exhausted: boolean, sprinting: boolean, flash: number, t: number,
): void {
  const h = 9;
  const x0 = cx - w / 2;
  g.fillStyle(0x0a0a0a, 0.75);
  g.fillRoundedRect(x0 - 3, top - 2, w + 6, h + 4, 4);
  g.fillStyle(0x24301f, 0.9);
  g.fillRect(x0, top, w, h);
  const fw = Phaser.Math.Clamp(frac, 0, 1) * w;
  if (fw > 0.5) {
    const out = exhausted && Math.floor(t * 4) % 2 === 0;
    g.fillStyle(exhausted ? AD.staminaOut : AD.staminaDeep, 1);
    g.fillRect(x0, top, fw, h);
    g.fillStyle(exhausted ? (out ? 0xff8a7a : AD.staminaOut) : AD.stamina, 1);
    g.fillRect(x0, top + 1, fw, h - 4);
    g.fillStyle(0xffffff, 0.3);
    g.fillRect(x0, top + 1, fw, 1.5);
    if (sprinting) {
      for (let i = 0; i < 4; i++) {
        const k = (t * 1.6 + i / 4) % 1;
        g.fillStyle(0xffffff, 0.5 * (1 - k));
        g.fillRect(x0 + fw - 4 - k * 30, top + 2 + (i % 3) * 2, 6, 1.2);
      }
    }
  }
  // Quarter ticks.
  g.fillStyle(0x000000, 0.5);
  for (let k = 1; k < 4; k++) g.fillRect(x0 + (w * k) / 4 - 0.5, top, 1, h);
  if (flash > 0) {
    g.lineStyle(2, 0xff3a3a, flash);
    g.strokeRoundedRect(x0 - 3, top - 2, w + 6, h + 4, 4);
  }
  // A little lightning glyph on the left cap.
  g.fillStyle(exhausted ? AD.staminaOut : AD.stamina, 1);
  g.fillTriangle(x0 - 12, top + 5, x0 - 7, top - 1, x0 - 8, top + 4);
  g.fillTriangle(x0 - 9, top + 4, x0 - 5, top + 3, x0 - 11, top + 11);
}
