import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU, drawCritterBall, drawCritterOrb } from './ElementVisuals';

/**
 * Mirror — a fragile, cracked being of silvered glass held together by bands of dark metal, with
 * a bone flute (blackened, finger holes, a little skull at the mouthpiece) in its right hand.
 * Everything MirrorKit puts on the field is painted here: the shadow pools of Beyond Flare and the
 * claws in them, the shattered floor and the black hand, the leech, the ghoul (a black ghost with
 * hollow eyes), the shadow figures that stand behind the mirror realm, the goo, the four kinds of
 * monstrosity from Bad Fortunes, the corrupted reflections, the great mirror's frame and the
 * jumpscare face.
 */

export const MR = {
  glass: 0xc9d4de,
  glassLit: 0xf2f7fb,
  glassDeep: 0x7d8b99,
  metal: 0x4a5462,
  metalLit: 0xaab6c4,
  bone: 0x2b2522,
  boneLit: 0x5c514a,
  crack: 0x1b2027,
  shadow: 0x07060a,
  shadowLit: 0x2a2236,
  goo: 0x050407,
  gooLit: 0x2c2a33,
  red: 0xff2a2a,
  teeth: 0xf8f8f0,
  white: 0xffffff,
};

const MIRROR_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.2, color: MR.metal, alpha: 0.95 },
    { r: 5.8, color: MR.glassDeep, alpha: 0.95 },
    { r: 4.6, color: MR.glass, alpha: 0.95, ox: -0.4, oy: -0.4 },
    { r: 1.5, color: MR.white, alpha: 0.95, ox: -1.8, oy: -1.8 },
  ],
  eyeWhite: 0xe8eef4,
  eyePupil: 0x101418,
  squash: { div: 18, x: 0.14, y: 0.1 },
};

export function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

const P = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);

/** A jagged crack from (x, y) along `ang`, branching once. Deterministic per seed. */
export function drawCrackLine(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, seed: number,
  color: number, alpha: number, width = 1,
): void {
  let px = x, py = y, a = ang;
  const steps = 5;
  g.lineStyle(width, color, alpha);
  for (let i = 0; i < steps; i++) {
    a += (rnd(seed, i) - 0.5) * 0.9;
    const seg = len / steps;
    const nx = px + Math.cos(a) * seg, ny = py + Math.sin(a) * seg;
    g.lineBetween(px, py, nx, ny);
    if (i === 2) {
      const ba = a + (rnd(seed, 9) > 0.5 ? 0.8 : -0.8);
      g.lineStyle(width * 0.7, color, alpha * 0.8);
      g.lineBetween(nx, ny, nx + Math.cos(ba) * seg * 1.2, ny + Math.sin(ba) * seg * 1.2);
      g.lineStyle(width, color, alpha);
    }
    px = nx; py = ny;
  }
}

/** A flat sliver of silvered glass. */
export function drawGlassShard(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, alpha: number, col: ColorFn = (c) => c,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const w = len * 0.34;
  const pts = [
    P(x + c * len * 0.6, y + s * len * 0.6),
    P(x - s * w - c * len * 0.2, y + c * w - s * len * 0.2),
    P(x - c * len * 0.4, y - s * len * 0.4),
    P(x + s * w * 0.5 - c * len * 0.1, y - c * w * 0.5 - s * len * 0.1),
  ];
  g.fillStyle(col(MR.glass), 0.85 * alpha);
  g.fillPoints(pts, true);
  g.lineStyle(1, col(MR.glassLit), 0.9 * alpha);
  g.lineBetween(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
  g.lineStyle(0.8, col(MR.metal), 0.7 * alpha);
  g.lineBetween(pts[1].x, pts[1].y, pts[2].x, pts[2].y);
}

/** The bone flute, held along `ang` with its mouthpiece at (x, y). */
export function drawFlute(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, alpha: number, col: ColorFn): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const len = 22;
  const ex = x + c * len, ey = y + s * len;
  g.lineStyle(5, col(MR.bone), alpha);
  g.lineBetween(x, y, ex, ey);
  g.lineStyle(2, col(MR.boneLit), alpha * 0.9);
  g.lineBetween(x - s * 1.2, y + c * 1.2, ex - s * 1.2, ey + c * 1.2);
  // Knuckle of bone at each end.
  g.fillStyle(col(MR.bone), alpha);
  g.fillCircle(x, y, 3.4);
  g.fillCircle(ex, ey, 3);
  // Finger holes.
  g.fillStyle(0x000000, alpha);
  for (let i = 1; i <= 3; i++) g.fillCircle(x + c * len * (0.3 + i * 0.16), y + s * len * (0.3 + i * 0.16), 0.9);
  // The little skull at the mouthpiece.
  g.fillStyle(col(MR.boneLit), alpha);
  g.fillCircle(x - c * 2, y - s * 2, 2.6);
  g.fillStyle(0x000000, alpha);
  g.fillCircle(x - c * 2 - s * 1, y - s * 2 + c * 1, 0.7);
  g.fillCircle(x - c * 2 + s * 1, y - s * 2 - c * 1, 0.7);
}

// ── The rig ──────────────────────────────────────────────────────────────────

export class MirrorAvatar extends BaseAvatar {
  /** 1 on a cast, decays: the cracks light up. */
  flare = 0;
  /** 0..1 how shattered the body looks (ghost form fades the rig out; this is the reform). */
  reform = 0;
  /** 0..1 soul-stuffed: a red-black haze behind the glass. */
  soul = 0;
  /** How many lives are spent (0..3): the body cracks a little more each time. */
  cracks = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, MIRROR_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 380);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? 0xc9a34a : MR.metal), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(MR.shadow), 0.32 * a);
    g.fillEllipse(x, y + 20, 36, 9);
    if (this.soul > 0) {
      g.fillStyle(col(0x3a0610), 0.3 * this.soul * a);
      g.fillCircle(x, y, 26 + Math.sin(this.t * 6) * 2);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const R = 17;
    // Silvered glass orb.
    g.fillStyle(col(MR.glassDeep), alpha);
    g.fillCircle(x, y, R + 0.6);
    g.fillStyle(col(MR.glass), alpha);
    g.fillCircle(x - 0.4, y - 0.6, R - 0.8);
    // The reflection band: a darker sweep with a bright edge, like the room behind you.
    g.fillStyle(col(MR.glassDeep), 0.45 * alpha);
    g.fillEllipse(x + 3, y + 5, R * 1.3, R * 0.7);
    g.fillStyle(col(MR.glassLit), 0.75 * alpha);
    g.fillEllipse(x - 6, y - 8, 9, 5);
    // Metal: a band round the waist, a rim, two rivets.
    g.lineStyle(2.4, col(MR.metal), alpha);
    g.strokeCircle(x, y, R);
    g.lineStyle(1, col(MR.metalLit), 0.8 * alpha);
    g.beginPath();
    g.arc(x, y, R - 1.2, Math.PI * 1.1, Math.PI * 1.6);
    g.strokePath();
    g.lineStyle(3, col(MR.metal), alpha);
    g.beginPath();
    g.arc(x, y + 2, R - 0.5, Math.PI * 0.12, Math.PI * 0.88);
    g.strokePath();
    g.fillStyle(col(MR.metalLit), alpha);
    g.fillCircle(x - 11, y + 11, 1.4);
    g.fillCircle(x + 11, y + 11, 1.4);
    // Cracks — more with every life spent, and they glow on a cast.
    const n = 3 + this.cracks * 2;
    const lit = this.flare;
    for (let i = 0; i < n; i++) {
      const a0 = rnd(7, i) * TAU;
      const sx = x + Math.cos(a0) * R * 0.95, sy = y + Math.sin(a0) * R * 0.95;
      drawCrackLine(g, sx, sy, a0 + Math.PI + (rnd(3, i) - 0.5) * 0.8, R * (0.6 + rnd(5, i) * 0.5), i * 3.1,
        col(lit > 0.05 ? 0xff5050 : MR.crack), (0.65 + lit * 0.35) * alpha, 1);
    }
    // A missing chip, showing the dark inside.
    g.fillStyle(col(MR.shadow), 0.9 * alpha);
    g.fillTriangle(x + 9, y - 12, x + 14, y - 8, x + 8, y - 6);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    // The bone flute in the right hand, along the aim.
    const h = this.handPos(1);
    if (!Number.isFinite(h.x)) return;
    const ang = this.facing + (this.hold ? 0 : 0.6);
    drawFlute(g, h.x - Math.cos(ang) * 6, h.y - Math.sin(ang) * 6, ang, alpha, this.tint);
    if (this.flare > 0.1) {
      // Notes of shadow drifting off the flute.
      for (let i = 0; i < 3; i++) {
        const k = (this.t * 1.6 + i / 3) % 1;
        g.fillStyle(this.tint(MR.shadowLit), (1 - k) * this.flare * a * 0.8);
        g.fillCircle(h.x + Math.cos(ang) * (22 + k * 20) + Math.sin(this.t * 5 + i) * 4, h.y + Math.sin(ang) * (22 + k * 20) - k * 10, 3 - k * 2);
      }
    }
    void y; void x;
  }
}

// ── Field painters ───────────────────────────────────────────────────────────

/** The ghoul: a black ghost with a tattered tail and hollow white eyes. */
export function drawGhoul(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, t: number, alpha: number,
  body: number, eye: number, emerged = false,
): void {
  const bob = Math.sin(t * 3) * 3;
  const cy = y + bob;
  const r = emerged ? 20 : 17;
  g.fillStyle(body, 0.25 * alpha);
  g.fillCircle(x, cy, r + 8);
  g.fillStyle(body, 0.92 * alpha);
  g.fillCircle(x, cy - 4, r);
  // Tattered tail.
  const pts: Phaser.Geom.Point[] = [P(x - r, cy - 4)];
  for (let i = 0; i <= 6; i++) {
    const k = i / 6;
    const wx = x - r + k * r * 2;
    const wy = cy + 12 + Math.sin(t * 7 + i * 1.7) * 4 + (i % 2 ? 8 : 0);
    pts.push(P(wx, wy));
  }
  pts.push(P(x + r, cy - 4));
  g.fillPoints(pts, true);
  // Hollow eyes, drooping.
  const ex = Math.cos(ang) * 3, ey = Math.sin(ang) * 2;
  g.fillStyle(eye, alpha);
  g.fillEllipse(x - 6 + ex, cy - 7 + ey, 6, 9);
  g.fillEllipse(x + 6 + ex, cy - 7 + ey, 6, 9);
  // A mouth that is just a darker hole.
  g.fillStyle(eye, 0.5 * alpha);
  g.fillEllipse(x + ex, cy + 3 + ey, 5, 8);
}

/** A tall shadow figure with red eyes, standing at the edge of the mirror realm. */
export function drawShadowFigure(
  g: Phaser.GameObjects.Graphics, x: number, y: number, h: number, t: number, seed: number, alpha: number,
  body: number, eye: number,
): void {
  const sway = Math.sin(t * 0.8 + seed) * 3;
  const w = h * 0.22;
  g.fillStyle(body, 0.85 * alpha);
  // Long body, thin at the neck.
  g.fillTriangle(x - w + sway * 0.3, y, x + w + sway * 0.3, y, x + sway, y - h * 0.8);
  g.fillCircle(x + sway, y - h * 0.82, w * 0.62);
  // Arms that hang too low.
  g.lineStyle(3, body, 0.8 * alpha);
  g.lineBetween(x + sway - w * 0.4, y - h * 0.65, x - w * 1.2, y - h * 0.05);
  g.lineBetween(x + sway + w * 0.4, y - h * 0.65, x + w * 1.2, y - h * 0.02);
  // Red eyes — every few seconds they blink out together.
  const blink = Math.sin(t * 0.5 + seed * 3) > 0.96;
  if (!blink) {
    g.fillStyle(eye, 0.3 * alpha);
    g.fillCircle(x + sway - 4, y - h * 0.84, 4);
    g.fillCircle(x + sway + 4, y - h * 0.84, 4);
    g.fillStyle(eye, alpha);
    g.fillCircle(x + sway - 4, y - h * 0.84, 1.6);
    g.fillCircle(x + sway + 4, y - h * 0.84, 1.6);
  }
}

/** Beyond Flare: a pool of shadow that swallows light — a dark disc with smoky, curling edges. */
export function drawShadowPool(
  g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, alpha: number, seed: number, col: ColorFn,
): void {
  g.fillStyle(col(MR.shadow), 0.35 * alpha);
  g.fillCircle(x, y, r * 1.08);
  g.fillStyle(col(MR.shadow), 0.7 * alpha);
  g.fillCircle(x, y, r * 0.9);
  // Curling edge wisps.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + t * 0.6 + seed;
    const rr = r * (0.88 + Math.sin(t * 3 + i * 2.3) * 0.08);
    g.fillStyle(col(MR.shadow), 0.55 * alpha);
    g.fillCircle(x + Math.cos(a) * rr, y + Math.sin(a) * rr, r * 0.2);
  }
  g.lineStyle(1.2, col(MR.shadowLit), 0.5 * alpha);
  g.strokeCircle(x, y, r * 0.95);
}

/** Three curved black claw slashes along `ang`, `k` 0..1 through the swipe. */
export function drawClaws(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, k: number, alpha: number, color: number, edge: number,
): void {
  const fade = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5;
  const sweep = -0.7 + k * 1.4;
  for (let i = -1; i <= 1; i++) {
    const off = i * 7;
    const nx = -Math.sin(ang) * off, ny = Math.cos(ang) * off;
    const a0 = ang + sweep - 0.5, a1 = ang + sweep + 0.5;
    const pts: Phaser.Geom.Point[] = [];
    for (let j = 0; j <= 8; j++) {
      const a = a0 + (a1 - a0) * (j / 8);
      const rr = len * (0.55 + Math.sin((j / 8) * Math.PI) * 0.45);
      pts.push(P(x + nx + Math.cos(a) * rr * 0.6, y + ny + Math.sin(a) * rr * 0.6));
    }
    g.lineStyle(4, color, fade * alpha);
    g.strokePoints(pts, false);
    g.lineStyle(1.2, edge, fade * alpha * 0.8);
    g.strokePoints(pts, false);
  }
}

/** The black hand reaching out of the crack: `k` 0..1 how far out, `grip` closes the fingers. */
export function drawHand(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, k: number, grip: number, alpha: number, col: ColorFn,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const reach = 18 + k * 40;
  const wx = x + c * reach, wy = y + s * reach - k * 6;
  // Forearm.
  g.lineStyle(10, col(MR.shadow), alpha);
  g.lineBetween(x, y, wx, wy);
  // Palm.
  g.fillStyle(col(MR.shadow), alpha);
  g.fillCircle(wx, wy, 9);
  // Five long fingers, curling as it grips.
  for (let i = -2; i <= 2; i++) {
    const fa = ang + i * (0.32 - grip * 0.18);
    const fl = 16 - Math.abs(i) * 2;
    const mx = wx + Math.cos(fa) * fl * 0.6, my = wy + Math.sin(fa) * fl * 0.6;
    const ta = fa + grip * 1.2 * (i <= 0 ? 1 : -1) * 0.5;
    const tx = mx + Math.cos(ta) * fl * 0.6, ty = my + Math.sin(ta) * fl * 0.6;
    g.lineStyle(3.4, col(MR.shadow), alpha);
    g.lineBetween(wx, wy, mx, my);
    g.lineBetween(mx, my, tx, ty);
    g.fillStyle(col(MR.shadowLit), alpha);
    g.fillCircle(tx, ty, 1.2);
  }
}

/** The leech: a fat black segmented slug with a round sucker mouth ringed in teeth. */
export function drawLeech(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, t: number, alpha: number, fat: number, col: ColorFn,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  for (let i = 3; i >= 0; i--) {
    const wob = Math.sin(t * 10 - i * 1.3) * 2;
    const px = x - c * i * 6 - s * wob, py = y - s * i * 6 + c * wob;
    const r = (6.5 - i * 0.9) * (1 + fat * 0.4);
    g.fillStyle(col(MR.shadow), alpha);
    g.fillCircle(px, py, r);
    g.fillStyle(col(0x3a0a14), 0.35 * alpha * (0.5 + fat));
    g.fillCircle(px - s * 1, py + c * 1, r * 0.55);
  }
  const mx = x + c * 4, my = y + s * 4;
  g.fillStyle(col(0x4a0a12), alpha);
  g.fillCircle(mx, my, 3.2);
  g.fillStyle(col(MR.teeth), alpha);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.fillCircle(mx + Math.cos(a) * 2.6, my + Math.sin(a) * 2.6, 0.7);
  }
}

export type CreatureKind = 'grinner' | 'stalker' | 'maw' | 'watcher';

/**
 * The things in the mirror, all on the critter body plan: black orb bodies, ball hands and feet,
 * big round eyes (white, or none at all) — and teeth that shine.
 */
export function drawCreature(
  g: Phaser.GameObjects.Graphics, kind: CreatureKind, x: number, y: number, ang: number, t: number, alpha: number,
  seed: number, col: ColorFn,
): void {
  const body = col(0x0c0a10);
  const step = Math.sin(t * 12 + seed) * 2;
  const c = Math.cos(ang), s = Math.sin(ang);
  if (kind === 'grinner') {
    const r = 9;
    drawCritterBall(g, x - 5, y + r - 1 + step * 0.5, 3, body, alpha);
    drawCritterBall(g, x + 5, y + r - 1 - step * 0.5, 3, body, alpha);
    drawCritterOrb(g, x, y, r, body, alpha);
    drawCritterBall(g, x - r - 1, y + 2 + step, 2.8, body, alpha);
    drawCritterBall(g, x + r + 1, y + 2 - step, 2.8, body, alpha);
    // The grin: a wide crescent of shining teeth, nothing else on the face.
    g.fillStyle(col(MR.teeth), alpha);
    g.slice(x + c * 2, y + 1, r * 0.7, 0.15, Math.PI - 0.15, false);
    g.fillPath();
    g.lineStyle(0.8, body, alpha);
    for (let i = -3; i <= 3; i++) g.lineBetween(x + c * 2 + i * 1.8, y + 1, x + c * 2 + i * 1.6, y + 1 + r * 0.55);
    g.fillStyle(col(MR.white), alpha);
    g.fillCircle(x - 3 + c * 2, y - 3, 1.3);
    g.fillCircle(x + 3 + c * 2, y - 3, 1.3);
  } else if (kind === 'stalker') {
    // Tall and thin: a small orb high on a stack of orbs, hands on long reaching chains of balls.
    const r = 8;
    drawCritterBall(g, x - 4, y + 16 + step * 0.4, 3.2, body, alpha);
    drawCritterBall(g, x + 4, y + 16 - step * 0.4, 3.2, body, alpha);
    drawCritterOrb(g, x, y + 7, r * 0.9, body, alpha);
    drawCritterOrb(g, x, y - 6, r, body, alpha);
    for (const side of [-1, 1]) {
      for (let i = 1; i <= 4; i++) {
        const k = i / 4;
        drawCritterBall(g, x + side * (6 + k * 8) + c * k * 16, y - 2 + k * 6 + s * k * 16 + (side > 0 ? step : -step) * k, 2.4 + k * 0.8, body, alpha);
      }
    }
    // Two pinprick white eyes and a long thin row of teeth.
    g.fillStyle(col(MR.white), alpha);
    g.fillCircle(x - 3 + c * 2, y - 8, 1.1);
    g.fillCircle(x + 3 + c * 2, y - 8, 1.1);
    g.fillStyle(col(MR.teeth), alpha);
    g.fillRect(x - 4 + c * 2, y - 4, 8, 2);
  } else if (kind === 'maw') {
    // A big round mouth on little feet: the body is mostly teeth.
    const r = 14;
    drawCritterBall(g, x - 7, y + r - 2 + step * 0.4, 3.6, body, alpha);
    drawCritterBall(g, x + 7, y + r - 2 - step * 0.4, 3.6, body, alpha);
    drawCritterOrb(g, x, y, r, body, alpha);
    const open = 0.5 + 0.5 * Math.abs(Math.sin(t * 4 + seed));
    g.fillStyle(col(0x2a0508), alpha);
    g.fillEllipse(x + c * 3, y + 2, r * 1.3, r * 0.9 * open);
    g.fillStyle(col(MR.teeth), alpha);
    for (let i = 0; i < 8; i++) {
      const tx = x + c * 3 - r * 0.6 + i * (r * 1.2 / 7);
      g.fillTriangle(tx - 1.6, y + 2 - r * 0.45 * open, tx + 1.6, y + 2 - r * 0.45 * open, tx, y + 2 - r * 0.1 * open);
      g.fillTriangle(tx - 1.6, y + 2 + r * 0.45 * open, tx + 1.6, y + 2 + r * 0.45 * open, tx, y + 2 + r * 0.1 * open);
    }
  } else {
    // Watcher: a floating orb covered in round white eyes, a row of teeth underneath.
    const r = 11;
    const hover = Math.sin(t * 2.2 + seed) * 3;
    g.fillStyle(0x000000, 0.25 * alpha);
    g.fillEllipse(x, y + 18, 18, 5);
    drawCritterOrb(g, x, y + hover, r, body, alpha);
    drawCritterBall(g, x - r - 2, y + 4 + hover, 2.8, body, alpha);
    drawCritterBall(g, x + r + 2, y + 4 + hover, 2.8, body, alpha);
    for (let i = 0; i < 5; i++) {
      const a = rnd(seed, i) * TAU;
      const rr = rnd(seed, i + 9) * r * 0.6;
      const ex = x + Math.cos(a) * rr, ey = y + hover + Math.sin(a) * rr - 2;
      g.fillStyle(col(MR.white), alpha);
      g.fillCircle(ex, ey, 2.2);
      g.fillStyle(col(MR.red), alpha);
      g.fillCircle(ex + c * 0.8, ey + s * 0.8, 1);
    }
    g.fillStyle(col(MR.teeth), alpha);
    g.fillRect(x - 5, y + hover + r * 0.55, 10, 1.6);
  }
}

/** Black goo: a lumpy puddle with a wet highlight. */
export function drawGooBlob(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, alpha: number, base: number, lit: number): void {
  g.fillStyle(base, alpha);
  g.fillCircle(x, y, r);
  g.fillCircle(x + r * 0.55, y + Math.sin(t * 2 + x) * r * 0.15, r * 0.6);
  g.fillCircle(x - r * 0.5, y + r * 0.2, r * 0.55);
  g.fillStyle(lit, alpha * 0.5);
  g.fillEllipse(x - r * 0.25, y - r * 0.35, r * 0.5, r * 0.22);
}

/** The great mirror's frame round (x, y, w, h): dark metal, filigree, rivets, cracks if shattered. */
export function drawMirrorFrame(
  g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, t: number, shatter: number, col: ColorFn,
): void {
  const b = 7;
  g.fillStyle(col(0x1d2129), 1);
  g.fillRoundedRect(x - b - 2, y - b - 2, w + (b + 2) * 2, h + (b + 2) * 2, 8);
  g.fillStyle(col(MR.metal), 1);
  g.fillRoundedRect(x - b, y - b, w + b * 2, h + b * 2, 6);
  g.lineStyle(1.5, col(MR.metalLit), 0.9);
  g.strokeRoundedRect(x - b + 2, y - b + 2, w + b * 2 - 4, h + b * 2 - 4, 5);
  // Crest at the top: a little bone skull between curls.
  g.fillStyle(col(MR.metal), 1);
  g.fillCircle(x + w / 2, y - b - 2, 9);
  g.fillStyle(col(MR.boneLit), 1);
  g.fillCircle(x + w / 2, y - b - 3, 5);
  g.fillStyle(0x000000, 1);
  g.fillCircle(x + w / 2 - 2, y - b - 4, 1.2);
  g.fillCircle(x + w / 2 + 2, y - b - 4, 1.2);
  // Rivets.
  g.fillStyle(col(MR.metalLit), 1);
  for (const [rx, ry] of [[x - b + 3, y - b + 3], [x + w + b - 3, y - b + 3], [x - b + 3, y + h + b - 3], [x + w + b - 3, y + h + b - 3]]) {
    g.fillCircle(rx, ry, 1.8);
  }
  // A faint pulse in the metal: something behind it.
  g.lineStyle(2, col(0x5a1018), 0.25 + 0.2 * Math.sin(t * 1.4));
  g.strokeRoundedRect(x - 2, y - 2, w + 4, h + 4, 3);
  void shatter;
}

/** Cracks and missing panes over the glass of the great mirror (drawn on top of the reflection). */
export function drawMirrorCracks(
  g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, shatter: number, gooK: number, t: number,
): void {
  // A sheen across the glass.
  g.fillStyle(0xffffff, 0.06);
  g.fillTriangle(x + w * 0.1, y, x + w * 0.35, y, x, y + h * 0.7);
  g.fillStyle(0xffffff, 0.04);
  g.fillTriangle(x + w * 0.5, y, x + w * 0.62, y, x + w * 0.2, y + h);
  // Permanent hairline cracks from one corner.
  drawCrackLine(g, x + w * 0.85, y + h * 0.15, 2.4, w * 0.35, 4.2, 0xe8eef4, 0.45, 1);
  if (shatter > 0) {
    const cx = x + w / 2, cy = y + h / 2;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.3;
      drawCrackLine(g, cx, cy, a, Math.min(w, h) * 0.6 * Math.min(1, shatter * 1.5), i * 1.7, 0xf2f7fb, 0.8 * Math.min(1, shatter * 2), 1.2);
    }
    // Missing panes show black behind.
    g.fillStyle(0x000000, Math.min(0.9, shatter));
    g.fillTriangle(cx - 6, cy - 4, cx + 10, cy - 10, cx + 4, cy + 8);
    g.fillTriangle(cx - 22, cy + 6, cx - 10, cy + 2, cx - 16, cy + 16);
  }
  if (gooK > 0) {
    // Goo running down out of the bottom edge.
    for (let i = 0; i < 6; i++) {
      const gx = x + w * (0.12 + i * 0.15);
      const len = h * 0.25 * gooK * (0.6 + rnd(2, i) * 0.8) + Math.sin(t * 2 + i) * 2;
      g.fillStyle(MR.goo, 0.95);
      g.fillRect(gx - 2.5, y + h - len, 5, len);
      g.fillCircle(gx, y + h - len, 3);
    }
  }
}

/**
 * The jumpscare face, centred at (cx, cy) in screen space and `s` wide. A long, wrong face: pale
 * and cracked like the glass, hollow black eyes with pinprick red irises, a mouth stretched far
 * too wide and crowded with teeth. `k` 0..1 through the scare, `jit` the shake.
 */
export function drawScareFace(g: Phaser.GameObjects.Graphics, cx: number, cy: number, s: number, k: number, t: number): void {
  const grow = 0.8 + Math.min(1, k * 6) * 0.4;
  const W = s * grow, H = s * 1.35 * grow;
  const jx = (Math.random() - 0.5) * 18 * (1 - k), jy = (Math.random() - 0.5) * 18 * (1 - k);
  const x = cx + jx, y = cy + jy;
  // Skin — grey glass, faintly blue.
  g.fillStyle(0xb9c2c9, 1);
  g.fillEllipse(x, y, W, H);
  g.fillStyle(0x8c959e, 1);
  g.fillEllipse(x, y + H * 0.08, W * 0.86, H * 0.8);
  // Cracks across the face.
  for (let i = 0; i < 7; i++) drawCrackLine(g, x + (rnd(11, i) - 0.5) * W * 0.6, y - H * 0.4 + rnd(13, i) * H * 0.3, 1.2 + rnd(17, i) * 1.2, W * 0.4, i, 0x1b2027, 0.85, 3);
  // Eyes: deep black holes, one larger than the other, pinprick red pupils.
  const ey = y - H * 0.12;
  g.fillStyle(0x000000, 1);
  g.fillEllipse(x - W * 0.2, ey, W * 0.24, H * 0.2);
  g.fillEllipse(x + W * 0.21, ey + 6, W * 0.28, H * 0.23);
  g.fillStyle(MR.red, 1);
  g.fillCircle(x - W * 0.2 + Math.sin(t * 40) * 2, ey, 3.5);
  g.fillCircle(x + W * 0.21 + Math.sin(t * 37) * 2, ey + 6, 4);
  g.fillStyle(0xffd0d0, 1);
  g.fillCircle(x - W * 0.2, ey, 1.2);
  g.fillCircle(x + W * 0.21, ey + 6, 1.3);
  // The mouth: stretched almost ear to ear and hanging open.
  const my = y + H * 0.24, mw = W * 0.72, mh = H * 0.28 * (0.7 + Math.min(1, k * 4) * 0.3);
  g.fillStyle(0x140306, 1);
  g.fillEllipse(x, my, mw, mh);
  g.fillStyle(MR.teeth, 1);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const tx = x - mw * 0.46 + (i / (n - 1)) * mw * 0.92;
    const edge = Math.sqrt(Math.max(0, 1 - ((tx - x) / (mw * 0.5)) ** 2));
    const top = my - mh * 0.5 * edge, bot = my + mh * 0.5 * edge;
    const tl = mh * 0.32 * edge;
    g.fillTriangle(tx - 5, top, tx + 5, top, tx + (rnd(i, 1) - 0.5) * 3, top + tl);
    g.fillTriangle(tx - 5, bot, tx + 5, bot, tx + (rnd(i, 2) - 0.5) * 3, bot - tl);
  }
  // A dark smear from the eyes.
  g.fillStyle(0x000000, 0.6);
  g.fillRect(x - W * 0.21, ey + H * 0.08, 4, H * 0.18);
  g.fillRect(x + W * 0.2, ey + H * 0.1, 5, H * 0.22);
}
