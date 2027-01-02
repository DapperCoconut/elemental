import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { steelMaster } from './mastery/Looks3';
import { GUN, RAM, ROCKET, TIERS, Tier } from './SteelParts';
import { drawArms, drawBumper, drawMecha, drawTinkerMarks, drawTopRack } from './SteelUpgradeVisuals';

/**
 * Steel — a military mechanic: an olive camo body under a patrol cap with goggles pushed up, grease
 * smeared across the face, dog tags, and a giant adjustable wrench. Everything the kit casts is
 * drawn here: the spider-legged turrets in their four tiers and three sheens (plain, hybrid,
 * elite), the scaffold, boosters, bullets and missiles, the wrench arc, the crosshair, the
 * parachute crates and the Behemoth's shadow.
 */

export type SteelColorFn = ColorFn;
export type Sheen = 'plain' | 'hybrid' | 'elite';

export const STL = {
  olive: 0x6f7d3c,
  oliveDark: 0x4a5428,
  oliveLit: 0x93a25a,
  khaki: 0xa39f6a,
  brown: 0x5b4a2e,
  grease: 0x1b1914,
  gun: 0x3a3f45,
  gunDark: 0x23272c,
  gunLit: 0x5f6770,
  steel: 0x9aa4b0,
  steelLit: 0xd4dbe3,
  hazard: 0xe8b923,
  red: 0xe0302a,
  laser: 0xff2236,
  black: 0x141518,
  blackLit: 0x34383f,
  flame: 0xffa531,
  flameHot: 0xfff1b8,
  canvas: 0xd8d0b0,
  wood: 0x8a6a3e,
};

const STEEL_AVATAR: AvatarSpec = {
  hands: [
    // Work gloves: olive canvas over a dark cuff, a grease thumbprint off-centre.
    { r: 7.2, color: STL.oliveDark, alpha: 0.35 },
    { r: 6.2, color: STL.oliveDark, alpha: 1 },
    { r: 4.9, color: STL.olive, alpha: 1, ox: -0.6, oy: -0.6 },
    { r: 1.6, color: STL.grease, alpha: 0.8, ox: 1.6, oy: 1.2 },
  ],
  eyeWhite: 0xf2eedc,
  eyePupil: 0x2a2418,
  squash: { div: 16, x: 0.26, y: 0.16 },
};

export function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** Rotate a local (u along `ang`, v across it) offset into world space. */
export function rot(x: number, y: number, ang: number, u: number, v: number): [number, number] {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [x + c * u - s * v, y + s * u + c * v];
}

/** A filled quad in a rotated frame. */
export function quad(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, u0: number, u1: number, v0: number, v1: number): void {
  const p = [rot(x, y, ang, u0, v0), rot(x, y, ang, u1, v0), rot(x, y, ang, u1, v1), rot(x, y, ang, u0, v1)];
  g.fillPoints(p.map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
}

// ── The giant wrench ─────────────────────────────────────────────────────────

/** An adjustable wrench from its handle end at (x, y) along `ang`, `len` long. */
export function drawWrench(g: Phaser.GameObjects.Graphics, col: SteelColorFn, x: number, y: number, ang: number, len: number, alpha: number): void {
  // Grip: wrapped in black tape with a red band.
  g.fillStyle(col(STL.grease), alpha);
  quad(g, x, y, ang, -2, len * 0.42, -3.4, 3.4);
  g.fillStyle(col(STL.red), alpha);
  quad(g, x, y, ang, len * 0.3, len * 0.36, -3.5, 3.5);
  // Shank.
  g.fillStyle(col(STL.steel), alpha);
  quad(g, x, y, ang, len * 0.42, len * 0.84, -2.8, 2.8);
  g.fillStyle(col(STL.steelLit), 0.8 * alpha);
  quad(g, x, y, ang, len * 0.42, len * 0.84, -2.8, -1.2);
  // Head: the fixed jaw, the sliding jaw and the worm screw between them.
  const [hx, hy] = rot(x, y, ang, len * 0.9, 0);
  g.fillStyle(col(STL.steel), alpha);
  g.fillCircle(hx, hy, 6.4);
  g.fillStyle(col(STL.gun), alpha);
  quad(g, x, y, ang, len * 0.86, len * 1.06, -7.5, -3.2);
  quad(g, x, y, ang, len * 0.86, len * 1.02, 3.2, 7.5);
  g.fillStyle(col(STL.steelLit), alpha);
  quad(g, x, y, ang, len * 0.88, len * 1.06, -7.5, -6);
  g.fillStyle(col(STL.grease), alpha);
  quad(g, x, y, ang, len * 0.95, len * 1.08, -3.2, 3.2);
  // Worm screw ridges.
  g.lineStyle(1, col(STL.gunDark), alpha);
  for (let i = 0; i < 3; i++) {
    const [ax, ay] = rot(x, y, ang, len * 0.84 + i * 2.2, 4);
    const [bx, by] = rot(x, y, ang, len * 0.84 + i * 2.2, 7);
    g.lineBetween(ax, ay, bx, by);
  }
}

// ── The mechanic ─────────────────────────────────────────────────────────────

export class SteelAvatar extends BaseAvatar {
  /** 1 on a swing, decays: the wrench sweeps across the aim. */
  swing = 0;
  /** 1 while Wrangle is out: the joystick replaces the wrench. */
  joystick = 0;
  /** 1 while the joystick trigger is held. */
  trigger = 0;
  /** 1 while Tinker is at work: the wrench is on the turret, cranking. */
  tinker = 0;

  /** The Ironclad. A skin sets it to null. */
  protected readonly masterForm: MasterLook | null = steelMaster;

  constructor(scene: Phaser.Scene, tint: SteelColorFn, depth = 6) {
    super(scene, tint, depth, STEEL_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.swing = Math.max(0, this.swing - delta / 260);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(): void { /* The mastered mechanic is a machine: `masterForm`. */ }

  protected formPower(): number { return Math.max(this.swing, this.tinker, this.trigger); }

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    if (layer === 'extras') this.drawExtras(g, x, y, a, alpha);
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(STL.grease), 0.35 * a);
    g.fillEllipse(x, y + 20, 38, 10);
    // A faint oil sheen pooled under him.
    g.fillStyle(col(STL.gunLit), 0.12 * a);
    g.fillEllipse(x + 4, y + 20, 18, 4);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // Camo fatigues over the whole body.
    g.fillStyle(col(STL.oliveDark), alpha);
    g.fillCircle(x, y, 17.5);
    g.fillStyle(col(STL.olive), alpha);
    g.fillCircle(x - 0.5, y - 0.6, 16.2);
    const blots: [number, number, number, number, number][] = [
      [-9, 6, 5, 3.4, STL.brown], [6, 9, 6, 3, STL.oliveDark], [10, -2, 3.6, 2.6, STL.khaki],
      [-12, -3, 3.2, 2.4, STL.brown], [-2, 12, 4, 2.4, STL.khaki], [3, 3, 3, 2, STL.brown],
    ];
    for (const [bx, by, rx, ry, c] of blots) {
      g.fillStyle(col(c), 0.85 * alpha);
      g.fillEllipse(x + bx, y + by, rx * 2, ry * 2);
    }
    // Collar and a zip down the front.
    g.lineStyle(1.2, col(STL.oliveDark), alpha);
    g.lineBetween(x, y + 3, x, y + 16);
    g.lineStyle(1, col(STL.steel), 0.7 * alpha);
    g.lineBetween(x + 0.8, y + 4, x + 0.8, y + 15);
    // Dog tags on a chain.
    g.lineStyle(0.8, col(STL.steel), 0.9 * alpha);
    g.beginPath();
    g.arc(x, y + 1, 7, Math.PI * 0.15, Math.PI * 0.85);
    g.strokePath();
    g.fillStyle(col(STL.steelLit), alpha);
    g.fillRoundedRect(x - 2.6, y + 7, 3.2, 4.4, 1);
    g.fillStyle(col(STL.steel), alpha);
    g.fillRoundedRect(x - 0.4, y + 7.6, 3.2, 4.4, 1);
    // Grease smears on the face.
    g.fillStyle(col(STL.grease), 0.65 * alpha);
    g.fillEllipse(x - 11, y - 1, 6, 2.4);
    g.fillEllipse(x + 9.5, y + 0.5, 4, 1.8);
    g.fillStyle(col(STL.grease), 0.45 * alpha);
    g.fillEllipse(x + 12, y - 0.5, 3, 1.4);
    // Patrol cap: a flat crown, a short brim, a hazard pin.
    g.fillStyle(col(STL.oliveDark), alpha);
    g.fillRoundedRect(x - 14, y - 21, 28, 10, 3);
    g.fillStyle(col(STL.olive), alpha);
    g.fillRoundedRect(x - 13, y - 20, 26, 6, 2.5);
    g.fillStyle(col(STL.brown), 0.8 * alpha);
    g.fillEllipse(x - 6, y - 17, 6, 3);
    g.fillEllipse(x + 6, y - 15.5, 5, 2.4);
    g.fillStyle(col(STL.oliveDark), alpha);
    g.fillEllipse(x, y - 11, 32, 5);
    g.fillStyle(col(STL.hazard), alpha);
    g.fillCircle(x, y - 16, 1.8);
    // Goggles pushed up on the cap.
    g.lineStyle(2, col(STL.grease), alpha);
    g.lineBetween(x - 15, y - 13.5, x + 15, y - 13.5);
    for (const sx of [-6, 6]) {
      g.fillStyle(col(STL.gunDark), alpha);
      g.fillCircle(x + sx, y - 14, 4.4);
      g.fillStyle(col(0x7fb0c4), 0.9 * alpha);
      g.fillCircle(x + sx, y - 14, 3);
      g.fillStyle(col(0xe8f6ff), 0.8 * alpha);
      g.fillCircle(x + sx - 1, y - 15, 1);
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, _x: number, _y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const hand = this.handPos(1);
    if (this.joystick > 0) {
      // A joystick controller in the off hand, an antenna and a red trigger light.
      const h0 = this.handPos(0);
      const cx = (hand.x + h0.x) / 2;
      const cy = (hand.y + h0.y) / 2 - 2;
      g.fillStyle(col(STL.gunDark), alpha);
      g.fillRoundedRect(cx - 9, cy - 5, 18, 10, 3);
      g.fillStyle(col(STL.gun), alpha);
      g.fillRoundedRect(cx - 8, cy - 4.4, 16, 4, 2);
      g.lineStyle(2.2, col(STL.grease), alpha);
      const tilt = Math.cos(this.facing) * 3;
      g.lineBetween(cx - 2, cy, cx - 2 + tilt, cy - 8);
      g.fillStyle(col(STL.red), alpha);
      g.fillCircle(cx - 2 + tilt, cy - 9, 2.4);
      g.fillStyle(col(this.trigger ? STL.laser : STL.hazard), alpha);
      g.fillCircle(cx + 5, cy - 1, 1.6);
      g.lineStyle(1, col(STL.steel), alpha);
      g.lineBetween(cx + 7, cy - 4, cx + 10, cy - 14);
      g.fillStyle(col(this.trigger ? STL.laser : STL.red), (this.t % 0.5 < 0.25 ? 1 : 0.35) * alpha);
      g.fillCircle(cx + 10, cy - 14.5, 1.4);
      return;
    }
    // The wrench, resting on the shoulder until it swings across the aim.
    const s = this.swing;
    const rest = this.facing - 1.9;
    const ang = this.tinker ? this.facing + Math.sin(this.t * 14) * 0.5 : s > 0 ? this.facing + (0.5 - s) * 2.6 : rest;
    drawWrench(g, col, hand.x - Math.cos(ang) * 6, hand.y - Math.sin(ang) * 6, ang, 34, alpha);
  }
}

// ── Turrets ──────────────────────────────────────────────────────────────────

export interface TurretView {
  x: number; y: number; tier: number; sheen: Sheen; aim: number; t: number; seed: number;
  legT: number; moving: boolean; flash: number; hit: number; hpFrac: number;
  booster: { ang: number; fade: number; bash: boolean } | null;
  /** Its whole radius, the Mecha under it included. */
  r: number;
  /** `GUN`, `ROCKET`, `RAM` (see `SteelParts`), 0 for the Mecha alone. */
  arms: number; mecha: boolean;
  /** Tinker's stage, 0–3. */
  tinker: number;
  /** On its owner's back: no legs on the floor, a harness instead. */
  mounted: boolean;
  /** 0…1: a Destroyer rearing back, and its charge running out. */
  wind: number; charge: number;
  /** 0…1: how far its rockets have reloaded. */
  loaded: number;
  /** Elite/hybrid laser-sight length (0 = none). */
  sight: number;
}

export interface Paint { body: number; bodyLit: number; bodyDark: number; trim: number; accent: number }

function paint(col: SteelColorFn, tier: number, sheen: Sheen): { main: Paint; armour: Paint } {
  const olive: Paint = { body: col(STL.olive), bodyLit: col(STL.oliveLit), bodyDark: col(STL.oliveDark), trim: col(STL.steel), accent: col(STL.hazard) };
  const gun: Paint = { body: col(STL.gun), bodyLit: col(STL.gunLit), bodyDark: col(STL.gunDark), trim: col(STL.steel), accent: col(STL.hazard) };
  const black: Paint = { body: STL.black, bodyLit: STL.blackLit, bodyDark: 0x08090a, trim: 0x585e66, accent: STL.red };
  if (sheen === 'elite') return { main: black, armour: black };
  // The destroyer is black whatever made it; an ordinary one keeps its olive hazard trim.
  if (tier === 4) return sheen === 'hybrid' ? { main: black, armour: olive } : { main: { ...black, accent: col(STL.hazard) }, armour: gun };
  if (sheen === 'hybrid') return { main: olive, armour: black };
  return { main: olive, armour: gun };
}

/** Four spider legs from the platform's corners, stepping while the turret moves. */
function drawLegs(g: Phaser.GameObjects.Graphics, p: Paint, v: TurretView, r: number, alpha: number): void {
  for (let i = 0; i < 4; i++) {
    const base = Math.PI / 4 + i * Math.PI / 2;
    const step = v.moving ? Math.sin(v.legT * 6 + i * Math.PI / 2) : 0;
    const a = base + step * 0.22;
    const hipX = v.x + Math.cos(base) * r * 0.55;
    const hipY = v.y + Math.sin(base) * r * 0.55;
    const kneeX = v.x + Math.cos(a) * r * 1.25;
    const kneeY = v.y + Math.sin(a) * r * 1.25 - 7 - Math.max(0, step) * 3;
    const footX = v.x + Math.cos(a + 0.12) * r * 1.6;
    const footY = v.y + Math.sin(a + 0.12) * r * 1.6 + 3;
    g.lineStyle(3.2, p.bodyDark, alpha);
    g.lineBetween(hipX, hipY, kneeX, kneeY);
    g.lineBetween(kneeX, kneeY, footX, footY);
    g.lineStyle(1.3, p.trim, 0.7 * alpha);
    g.lineBetween(hipX, hipY - 0.8, kneeX, kneeY - 0.8);
    g.fillStyle(p.trim, alpha);
    g.fillCircle(kneeX, kneeY, 2);
    g.fillStyle(p.bodyDark, alpha);
    g.fillCircle(footX, footY, 1.8);
  }
}

/** The booster strapped on the side opposite its thrust, with its flame. */
function drawBooster(g: Phaser.GameObjects.Graphics, col: SteelColorFn, v: TurretView, r: number): void {
  if (!v.booster) return;
  const ang = v.booster.ang;
  const a = v.booster.fade;
  const back = ang + Math.PI;
  const [bx, by] = rot(v.x, v.y, back, r * 0.7, 0);
  // Straps round the platform.
  g.lineStyle(2, col(STL.grease), 0.9 * a);
  g.strokeCircle(v.x, v.y, r * 0.75);
  // The flame out of the nozzle.
  const flick = 0.75 + 0.25 * Math.sin(v.t * 47 + v.seed);
  const len = (16 + r * 0.6) * flick;
  const [nx, ny] = rot(bx, by, back, 12, 0);
  const [fx, fy] = rot(nx, ny, back, len, 0);
  g.fillStyle(col(STL.flame), 0.75 * a);
  g.fillTriangle(...rot(nx, ny, back, 0, -5), ...rot(nx, ny, back, 0, 5), fx, fy);
  g.fillStyle(col(STL.flameHot), 0.9 * a);
  g.fillTriangle(...rot(nx, ny, back, 0, -2.6), ...rot(nx, ny, back, 0, 2.6), ...rot(nx, ny, back, len * 0.55, 0));
  // The canister: a red rocket tube with fins.
  g.fillStyle(col(STL.red), a);
  quad(g, bx, by, back, -4, 12, -4.2, 4.2);
  g.fillStyle(col(STL.steelLit), 0.6 * a);
  quad(g, bx, by, back, -4, 12, -4.2, -2.6);
  g.fillStyle(col(STL.gunDark), a);
  quad(g, bx, by, back, 10, 13, -5, 5);
  g.fillTriangle(...rot(bx, by, back, 6, 4), ...rot(bx, by, back, 12, 4), ...rot(bx, by, back, 12, 8));
  g.fillTriangle(...rot(bx, by, back, 6, -4), ...rot(bx, by, back, 12, -4), ...rot(bx, by, back, 12, -8));
  g.fillStyle(col(STL.hazard), a);
  g.fillCircle(...rot(bx, by, back, -4, 0), 3);
}

/** A rotating minigun: a cluster of barrels with a spinning band, from `(x, y)` along `ang`. */
function drawMinigun(g: Phaser.GameObjects.Graphics, p: Paint, x: number, y: number, ang: number, len: number, w: number, spin: number, alpha: number): void {
  g.fillStyle(p.bodyDark, alpha);
  quad(g, x, y, ang, -4, len, -w, w);
  g.fillStyle(p.trim, alpha);
  for (let i = -1; i <= 1; i++) quad(g, x, y, ang, 2, len + 2, i * w * 0.6 - 0.8, i * w * 0.6 + 0.8);
  // The spinning band: dark stripes that walk across the barrels.
  g.fillStyle(p.bodyDark, alpha);
  const ph = (spin % 1) * w * 1.2;
  for (let k = -1; k <= 1; k++) quad(g, x, y, ang, len * 0.55, len * 0.62, -w + ph + k * w * 0.8, -w + ph + k * w * 0.8 + 1.2);
  g.fillStyle(p.body, alpha);
  quad(g, x, y, ang, -5, 3, -w - 1, w + 1);
}

export function drawTurret(ag: Phaser.GameObjects.Graphics, gg: Phaser.GameObjects.Graphics, col: SteelColorFn, v: TurretView): void {
  const tier = v.tier;
  const r = TIERS[tier as Tier].r;
  const { main, armour } = paint(col, tier, v.sheen);
  const alpha = 1;
  const hit = v.hit;

  // Ground: shadow, and the elite laser sight along the aim.
  if (!v.mounted) {
    gg.fillStyle(0x000000, 0.28);
    gg.fillEllipse(v.x, v.y + v.r * 0.7, v.r * 2.6, v.r * 1.1);
  }
  if (v.sight > 0) {
    const [ex, ey] = rot(v.x, v.y, v.aim, v.sight, 0);
    gg.lineStyle(1, STL.laser, 0.35 + 0.15 * Math.sin(v.t * 9 + v.seed));
    gg.lineBetween(...rot(v.x, v.y, v.aim, r + 6, 0), ex, ey);
    gg.fillStyle(STL.laser, 0.7);
    gg.fillCircle(ex, ey, 2);
  }

  if (v.mounted) {
    // Strapped on: two braces down to the shoulders.
    ag.lineStyle(4, col(STL.grease), 1);
    for (const sx of [-1, 1]) ag.lineBetween(v.x + sx * r * 0.5, v.y + r * 0.5, v.x + sx * 13, v.y + v.r * 0.8 + 12);
    ag.lineStyle(1.6, col(STL.hazard), 1);
    for (const sx of [-1, 1]) ag.lineBetween(v.x + sx * r * 0.5, v.y + r * 0.5, v.x + sx * 13, v.y + v.r * 0.8 + 12);
  }
  if (!v.mecha && !v.mounted) drawLegs(ag, armour, v, r, alpha);
  drawBooster(ag, col, v, v.r);
  if (v.booster?.bash) drawBumper(ag, col, v, v.r);
  if (v.mecha) drawMecha(ag, v, v.r);

  // The platform: a bevelled square plate with corner bolts.
  const pr = r * 0.82;
  if (!v.mecha) {
  ag.fillStyle(armour.bodyDark, alpha);
  ag.fillRoundedRect(v.x - pr - 1, v.y - pr - 1, pr * 2 + 2, pr * 2 + 2, 4);
  ag.fillStyle(armour.body, alpha);
  ag.fillRoundedRect(v.x - pr, v.y - pr, pr * 2, pr * 2, 3.5);
  ag.fillStyle(armour.bodyLit, 0.5 * alpha);
  ag.fillRoundedRect(v.x - pr, v.y - pr, pr * 2, pr * 0.55, 3);
  ag.fillStyle(armour.trim, alpha);
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ag.fillCircle(v.x + sx * (pr - 3), v.y + sy * (pr - 3), 1.3);
  // Hybrids: a black armour panel bolted over the olive, with a red stripe.
  if (v.sheen === 'hybrid') {
    ag.fillStyle(STL.black, alpha);
    ag.fillRect(v.x - pr, v.y + pr * 0.15, pr * 2, pr * 0.85);
    ag.fillStyle(STL.red, alpha);
    ag.fillRect(v.x - pr, v.y + pr * 0.15, pr * 2, 1.6);
  }
  // Hazard chevrons on the destroyer's skirt.
  if (tier === 4) {
    ag.fillStyle(main.accent, alpha);
    for (let i = 0; i < 4; i++) {
      const x0 = v.x - pr + 3 + i * (pr * 2 - 6) / 4;
      ag.fillTriangle(x0, v.y + pr - 1, x0 + 4, v.y + pr - 5, x0 + 8, v.y + pr - 1);
    }
  }

  }
  drawTinkerMarks(ag, col, v, v.mecha ? v.r * 0.9 : r);

  // The turret ring and the guns, turning with the aim.
  const a = v.aim;
  const recoil = v.flash * 2.5;
  if (v.arms) {
  ag.fillStyle(main.bodyDark, alpha);
  ag.fillCircle(v.x, v.y, r * 0.62);
  ag.fillStyle(main.body, alpha);
  ag.fillCircle(v.x, v.y - 0.6, r * 0.55);

  if (drawArms(ag, col, main, armour, v, r, recoil)) {
    // Something other than plain guns.
  } else if (tier === 1) {
    ag.fillStyle(main.bodyDark, alpha);
    quad(ag, v.x, v.y, a, 2 - recoil, r + 8 - recoil, -2.4, 2.4);
    ag.fillStyle(main.trim, alpha);
    quad(ag, v.x, v.y, a, r + 4 - recoil, r + 9 - recoil, -3, 3);
  } else if (tier === 2) {
    for (const s of [-1, 1]) {
      ag.fillStyle(main.bodyDark, alpha);
      quad(ag, v.x, v.y, a, 2 - recoil, r + 9 - recoil, s * 4.4 - 2, s * 4.4 + 2);
      ag.fillStyle(main.trim, alpha);
      quad(ag, v.x, v.y, a, r + 5 - recoil, r + 10 - recoil, s * 4.4 - 2.6, s * 4.4 + 2.6);
    }
    ag.fillStyle(main.bodyLit, alpha);
    quad(ag, v.x, v.y, a, -4, 6, -6.5, 6.5);
  } else if (tier === 3) {
    // The minigun and its ammo drum.
    ag.fillStyle(armour.bodyDark, alpha);
    ag.fillCircle(...rot(v.x, v.y, a, -4, 9), 5.5);
    ag.fillStyle(main.accent, alpha);
    ag.fillCircle(...rot(v.x, v.y, a, -4, 9), 2.2);
    drawMinigun(ag, main, v.x, v.y, a, r + 12 - recoil * 0.5, 4.2, v.t * 6 + v.flash * 3, alpha);
  } else {
    // Two miniguns on the flanks, their shared breech and ammo belts in the middle.
    for (const s of [-1, 1]) {
      const [mx, my] = rot(v.x, v.y, a, 0, s * 11);
      drawMinigun(ag, main, mx, my, a, r + 8 - recoil * 0.5, 3.6, v.t * 7 + s * 0.3 + v.flash * 3, alpha);
    }
    ag.fillStyle(main.bodyDark, alpha);
    quad(ag, v.x, v.y, a, -8, 8, -7.5, 7.5);
    ag.fillStyle(main.body, alpha);
    quad(ag, v.x, v.y, a, -7, 7, -6.5, 6.5);
    for (const q of [-1, 1]) for (let i = 0; i < 4; i++) {
      ag.fillStyle(i % 2 ? col(STL.hazard) : main.trim, alpha);
      quad(ag, v.x, v.y, a, -6 + i * 3.4, -3.8 + i * 3.4, q * 4.4 - 2, q * 4.4 + 2);
    }
  }
  if (v.arms === (GUN | ROCKET)) drawTopRack(ag, col, armour, v, r);
  // Elite: a red optic on the ring.
  if (v.sheen !== 'plain') {
    ag.fillStyle(STL.laser, alpha);
    ag.fillCircle(...rot(v.x, v.y, a, r * 0.35, -r * 0.3), 1.8);
  } else {
    ag.fillStyle(main.accent, alpha);
    ag.fillCircle(...rot(v.x, v.y, a, -r * 0.25, 0), 1.4);
  }
  }
  // Muzzle flash.
  if (v.flash > 0.2 && v.arms !== RAM && v.arms !== ROCKET) {
    const muz = !v.arms ? [-15, 15] : v.arms & RAM ? [-5, 5] : tier === 4 ? [-11, 11] : tier === 2 ? [-4.4, 4.4] : [0];
    for (const m of muz) {
      const [fx, fy] = rot(v.x, v.y, a, (v.arms ? r : v.r) + 12, m);
      ag.fillStyle(STL.flameHot, v.flash);
      ag.fillCircle(fx, fy, 3 + 2 * v.flash);
      ag.fillStyle(STL.flame, 0.6 * v.flash);
      ag.fillCircle(fx, fy, 5 + 3 * v.flash);
    }
  }
  // Hit sparks.
  if (hit > 0) {
    ag.lineStyle(1.4, 0xffffff, hit);
    for (let i = 0; i < 4; i++) {
      const an = rnd(v.seed, i + Math.floor(v.t * 20)) * TAU;
      ag.lineBetween(v.x + Math.cos(an) * v.r * 0.6, v.y + Math.sin(an) * v.r * 0.6, v.x + Math.cos(an) * (v.r + 6), v.y + Math.sin(an) * (v.r + 6));
    }
  }
  // Health: only once it has been scratched.
  if (v.hpFrac < 0.999) {
    const w = v.r * 1.8;
    ag.fillStyle(0x000000, 0.6);
    ag.fillRect(v.x - w / 2 - 1, v.y - v.r - 12, w + 2, 4);
    ag.fillStyle(v.hpFrac > 0.4 ? col(STL.oliveLit) : STL.red, 1);
    ag.fillRect(v.x - w / 2, v.y - v.r - 11, w * v.hpFrac, 2);
  }
  // Tier pips.
  for (let i = 0; i < (v.arms ? tier : 0); i++) {
    ag.fillStyle(v.sheen === 'plain' ? col(STL.hazard) : STL.laser, 0.9);
    ag.fillCircle(v.x - (tier - 1) * 2.5 + i * 5, v.y + (v.mecha ? v.r * 0.7 : pr + 5), 1.5);
  }
}

/** A turret under construction: struts climbing, a welding spark, the plate filling in. */
export function drawScaffold(g: Phaser.GameObjects.Graphics, col: SteelColorFn, x: number, y: number, k: number, t: number, seed: number, arms = GUN): void {
  const r = 14;
  g.fillStyle(0x000000, 0.22);
  g.fillEllipse(x, y + r * 0.7, r * 2.6, r * 1.1);
  // The footprint, chalked out.
  g.lineStyle(1, col(STL.hazard), 0.7);
  g.strokeRect(x - r, y - r, r * 2, r * 2);
  // Legs unfold first.
  const legs = Math.min(1, k * 2);
  g.lineStyle(2.6, col(STL.oliveDark), 0.95);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    g.lineBetween(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, x + Math.cos(a) * r * (0.5 + 1.1 * legs), y + Math.sin(a) * r * (0.5 + 1.1 * legs));
  }
  // The plate fills in from the bottom.
  const plate = Phaser.Math.Clamp((k - 0.3) / 0.5, 0, 1);
  if (plate > 0) {
    g.fillStyle(col(STL.olive), 0.95);
    g.fillRect(x - r * 0.8, y + r * 0.8 - r * 1.6 * plate, r * 1.6, r * 1.6 * plate);
  }
  // The gun drops on last.
  if (k > 0.8) {
    const on = (k - 0.8) / 0.2;
    if (arms === GUN) {
      g.fillStyle(col(STL.gunDark), on);
      g.fillRect(x - 2.4, y - r - 6, 4.8, r + 2);
    } else {
      // A rocket tube, or the Destroyer's plough.
      g.fillStyle(col(STL.red), on);
      if (arms & ROCKET) { g.fillRect(x - 4.4, y - r - 2, 8.8, r + 8); g.fillTriangle(x - 4.4, y - r - 2, x + 4.4, y - r - 2, x, y - r - 9); }
      else g.fillPoints([[-15, -8], [0, -20], [15, -8], [15, -3], [0, -14], [-15, -3]].map(([px, py]) => new Phaser.Geom.Point(x + px, y + py)), true);
    }
  }
  // A welding spark that jumps around the frame.
  const sp = rnd(seed, Math.floor(t * 9));
  const sx = x + (sp - 0.5) * r * 1.6;
  const sy = y + (rnd(seed, Math.floor(t * 9) + 3) - 0.5) * r * 1.6;
  g.fillStyle(0xffffff, 0.9);
  g.fillCircle(sx, sy, 2);
  g.fillStyle(col(STL.flame), 0.6);
  g.fillCircle(sx, sy, 4);
  // Progress ring.
  g.lineStyle(2, col(arms === GUN ? STL.hazard : STL.red), 0.85);
  g.beginPath();
  g.arc(x, y, r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * k);
  g.strokePath();
}

/** The scrap a destroyed turret leaves for a moment. */
export function drawTurretWreck(g: Phaser.GameObjects.Graphics, col: SteelColorFn, x: number, y: number, tier: number, sheen: Sheen, alpha: number, seed: number): void {
  if (alpha <= 0) return;
  const r = [0, 14, 17, 20, 25][tier];
  g.fillStyle(0x000000, 0.35 * alpha);
  g.fillEllipse(x, y + 2, r * 2.4, r * 1.2);
  const dark = sheen === 'plain' && tier < 4 ? col(STL.oliveDark) : STL.black;
  for (let i = 0; i < 5; i++) {
    const a = rnd(seed, i) * TAU;
    const d = rnd(seed, i + 9) * r;
    const s = 3 + rnd(seed, i + 17) * 5;
    g.fillStyle(i % 2 ? dark : col(STL.gunDark), alpha);
    g.fillRect(x + Math.cos(a) * d - s / 2, y + Math.sin(a) * d - s / 3, s, s * 0.6);
  }
  // Smoke curling off it.
  g.fillStyle(0x3a3a3a, 0.25 * alpha);
  g.fillCircle(x + Math.sin(alpha * 7 + seed) * 4, y - 8 - (1 - alpha) * 14, 6 + (1 - alpha) * 6);
}

// ── Shots ────────────────────────────────────────────────────────────────────

export function drawBullet(g: Phaser.GameObjects.Graphics, col: SteelColorFn, x: number, y: number, ang: number, kind: 'shell' | 'round', sheen: Sheen): void {
  const hot = sheen === 'plain' ? col(STL.flame) : STL.laser;
  if (kind === 'shell') {
    // A slow, fat shell with a tracer tail.
    g.lineStyle(3, hot, 0.35);
    g.lineBetween(x, y, ...rot(x, y, ang, -16, 0));
    g.fillStyle(col(STL.gunDark), 1);
    quad(g, x, y, ang, -4, 3, -3, 3);
    g.fillStyle(col(STL.hazard), 1);
    g.fillCircle(...rot(x, y, ang, 3, 0), 3);
    g.fillStyle(STL.flameHot, 0.9);
    g.fillCircle(...rot(x, y, ang, -4, 0), 1.6);
  } else {
    g.lineStyle(1.6, hot, 0.8);
    g.lineBetween(x, y, ...rot(x, y, ang, -10, 0));
    g.fillStyle(STL.flameHot, 1);
    g.fillCircle(x, y, 1.6);
  }
}

export function drawRocket(
  ag: Phaser.GameObjects.Graphics, col: SteelColorFn,
  r: { x: number; y: number; sx: number; sy: number; tx: number; ty: number; sheen: Sheen },
): void {
  const ang = Math.atan2(r.ty - r.sy, r.tx - r.sx);
  // Exhaust.
  for (let i = 1; i <= 4; i++) {
    const [px, py] = rot(r.x, r.y, ang, -6 - i * 5, 0);
    ag.fillStyle(0x9a9a9a, 0.3 - i * 0.05);
    ag.fillCircle(px, py, 2.5 + i);
  }
  ag.fillStyle(STL.flame, 0.9);
  ag.fillCircle(...rot(r.x, r.y, ang, -6, 0), 2.6);
  ag.fillStyle(r.sheen === 'plain' ? col(STL.olive) : STL.black, 1);
  quad(ag, r.x, r.y, ang, -6, 6, -2.2, 2.2);
  ag.fillStyle(col(STL.red), 1);
  ag.fillTriangle(...rot(r.x, r.y, ang, 6, -2.2), ...rot(r.x, r.y, ang, 6, 2.2), ...rot(r.x, r.y, ang, 10, 0));
}

export function drawExplosion(g: Phaser.GameObjects.Graphics, col: SteelColorFn, x: number, y: number, r: number, k: number, big: boolean): void {
  if (k >= 1) return;
  const e = Phaser.Math.Easing.Quadratic.Out(k);
  g.fillStyle(STL.flameHot, (1 - k) * 0.9);
  g.fillCircle(x, y, r * 0.45 * (1 - k * 0.5));
  g.fillStyle(col(STL.flame), (1 - k) * 0.55);
  g.fillCircle(x, y, r * e);
  if (big) {
    g.lineStyle(2, 0xffffff, (1 - k) * 0.6);
    g.strokeCircle(x, y, r * (0.6 + e * 0.5));
    g.fillStyle(0x3a3530, (1 - k) * 0.35);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU + r;
      g.fillCircle(x + Math.cos(a) * r * 0.6 * e, y + Math.sin(a) * r * 0.6 * e - k * 10, r * 0.3);
    }
  }
}

export function drawMergeFlash(g: Phaser.GameObjects.Graphics, col: SteelColorFn, x: number, y: number, r: number, k: number, sheen: Sheen): void {
  if (k >= 1) return;
  const c = sheen === 'plain' ? col(STL.hazard) : STL.laser;
  g.lineStyle(3, c, 1 - k);
  g.strokeCircle(x, y, r * (0.5 + k));
  g.fillStyle(0xffffff, (1 - k) * 0.5);
  g.fillCircle(x, y, r * 0.6 * (1 - k));
  // Bolts flying off.
  g.fillStyle(col(STL.steelLit), 1 - k);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + 0.4;
    g.fillCircle(x + Math.cos(a) * r * (0.6 + k * 1.2), y + Math.sin(a) * r * (0.6 + k * 1.2), 1.6);
  }
}

// ── Wrench, crosshair, crates, the Behemoth ─────────────────────────────────

export function drawWrenchArc(
  g: Phaser.GameObjects.Graphics, col: SteelColorFn, x: number, y: number, ang: number, reach: number, half: number, k: number,
): void {
  if (k >= 1) return;
  const a = (1 - k) * 0.65;
  const from = ang - half;
  const sweep = half * 2 * Math.min(1, k * 2.4);
  g.fillStyle(col(STL.steelLit), a * 0.35);
  g.beginPath();
  g.moveTo(x, y);
  g.arc(x, y, reach, from, from + sweep);
  g.closePath();
  g.fillPath();
  g.lineStyle(3, col(STL.steelLit), a);
  g.beginPath();
  g.arc(x, y, reach, from, from + sweep);
  g.strokePath();
  g.lineStyle(1.4, col(STL.hazard), a * 0.8);
  g.beginPath();
  g.arc(x, y, reach - 8, from, from + sweep);
  g.strokePath();
}

export function drawCrosshair(g: Phaser.GameObjects.Graphics, col: SteelColorFn, x: number, y: number, t: number, held: boolean, alpha: number): void {
  const c = STL.laser;
  const r = held ? 13 + Math.sin(t * 18) * 1.5 : 16;
  g.lineStyle(2, c, 0.95 * alpha);
  g.strokeCircle(x, y, r);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + (held ? t * 2 : 0);
    g.lineBetween(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5), x + Math.cos(a) * (r + 8), y + Math.sin(a) * (r + 8));
  }
  g.fillStyle(c, alpha);
  g.fillCircle(x, y, 1.8);
  if (held) {
    g.lineStyle(1, col(STL.flameHot), 0.6 * alpha);
    g.strokeCircle(x, y, r + 5);
  }
}

/**
 * A crate on a parachute. `fall` 0…1 from the plane to the floor (drawn on the air layer, the
 * shadow growing on the ground); `open` 0…1 as the panels fall away on landing.
 */
export function drawCrate(
  ag: Phaser.GameObjects.Graphics, gg: Phaser.GameObjects.Graphics, col: SteelColorFn,
  x: number, y: number, fall: number, open: number, t: number, seed: number,
): void {
  const h = (1 - fall) * 260;
  const sway = Math.sin(t * 2.4 + seed) * 10 * (1 - fall);
  const cx = x + sway;
  const cy = y - h;
  // Shadow grows as it comes down, and a red landing marker.
  gg.fillStyle(0x000000, 0.12 + 0.25 * fall);
  gg.fillEllipse(x, y + 6, 18 + 14 * fall, 7 + 5 * fall);
  if (fall < 1) {
    gg.lineStyle(1.2, STL.laser, 0.5);
    gg.strokeCircle(x, y, 18 - 6 * fall);
  }
  const s = 12;
  if (open < 1) {
    if (fall < 1) {
      // The canopy and its lines.
      const pcx = cx;
      const pcy = cy - 42;
      ag.lineStyle(0.8, 0x2a2a2a, 0.8);
      for (const dx of [-18, -6, 6, 18]) ag.lineBetween(pcx + dx, pcy + 4, cx + Math.sign(dx) * s * 0.7, cy - s);
      ag.fillStyle(STL.black, 1);
      ag.beginPath();
      ag.arc(pcx, pcy + 6, 22, Math.PI, 0);
      ag.closePath();
      ag.fillPath();
      ag.fillStyle(STL.red, 1);
      ag.beginPath();
      ag.arc(pcx, pcy + 6, 22, Math.PI * 1.4, Math.PI * 1.6);
      ag.lineTo(pcx, pcy + 6);
      ag.closePath();
      ag.fillPath();
    }
    // The crate: black slats, red stencil, steel corners. Panels tip outward as it opens.
    const tip = open * 10;
    ag.fillStyle(STL.black, 1 - open * 0.5);
    ag.fillRect(cx - s - tip, cy - s, s * 2 + tip * 2, s * 2 + tip);
    ag.lineStyle(1, STL.blackLit, 1 - open);
    for (let i = 1; i < 3; i++) ag.lineBetween(cx - s, cy - s + i * s * 2 / 3, cx + s, cy - s + i * s * 2 / 3);
    ag.fillStyle(STL.red, 1 - open);
    ag.fillRect(cx - 4, cy - 4, 8, 8);
    ag.fillStyle(0x7a8088, 1 - open);
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ag.fillRect(cx + dx * s - 2, cy + dy * s - 2, 4, 4);
  }
  if (open > 0) {
    // The elite inside unfolding.
    ag.fillStyle(STL.black, open);
    ag.fillRoundedRect(x - 11 * open, y - 11 * open, 22 * open, 22 * open, 3);
    ag.fillStyle(STL.laser, open);
    ag.fillCircle(x, y, 2);
  }
}

/**
 * The Behemoth's pass: a gigantic plane's shadow crossing the arena, big enough to throw the
 * whole screen into shade at its middle. `k` 0…1 over the pass.
 */
export function drawBehemothShadow(
  g: Phaser.GameObjects.Graphics, col: SteelColorFn, b: Phaser.Geom.Rectangle, y: number, dir: number, k: number, t: number,
): void {
  if (k >= 1) return;
  // The whole arena dims while the plane is overhead.
  const over = Math.sin(Math.PI * k);
  g.fillStyle(0x000000, 0.22 * over);
  g.fillRect(b.left - 40, b.top - 40, b.width + 80, b.height + 80);
  // Fuselage centre sweeps from off one side to off the other.
  const span = b.width + 1400;
  const cx = dir > 0 ? b.left - 700 + span * k : b.right + 700 - span * k;
  const L = 1100;
  const W = 1500;
  const a = dir > 0 ? 0 : Math.PI;
  const sh = 0x000000;
  const alpha = 0.34;
  g.fillStyle(sh, alpha);
  // Fuselage.
  quad(g, cx, y, a, -L / 2, L / 2, -95, 95);
  g.fillTriangle(...rot(cx, y, a, L / 2, -95), ...rot(cx, y, a, L / 2, 95), ...rot(cx, y, a, L / 2 + 160, 0));
  // Main wings, swept back.
  g.fillPoints([
    rot(cx, y, a, 160, -90), rot(cx, y, a, -140, -W / 2), rot(cx, y, a, -300, -W / 2), rot(cx, y, a, -60, -90),
  ].map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
  g.fillPoints([
    rot(cx, y, a, 160, 90), rot(cx, y, a, -140, W / 2), rot(cx, y, a, -300, W / 2), rot(cx, y, a, -60, 90),
  ].map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
  // Tailplane.
  g.fillPoints([
    rot(cx, y, a, -L / 2 + 120, -60), rot(cx, y, a, -L / 2 - 20, -380), rot(cx, y, a, -L / 2 - 120, -380), rot(cx, y, a, -L / 2, -60),
  ].map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
  g.fillPoints([
    rot(cx, y, a, -L / 2 + 120, 60), rot(cx, y, a, -L / 2 - 20, 380), rot(cx, y, a, -L / 2 - 120, 380), rot(cx, y, a, -L / 2, 60),
  ].map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
  // Four engine nacelles under the wings, their props a blurred disc.
  for (const v of [-520, -300, 300, 520]) {
    const u = 60 - Math.abs(v) * 0.32;
    quad(g, cx, y, a, u - 90, u + 70, v - 34, v + 34);
    g.fillStyle(sh, 0.12 + 0.06 * Math.sin(t * 40 + v));
    g.fillCircle(...rot(cx, y, a, u + 80, v), 70);
    g.fillStyle(sh, alpha);
  }
  // Red nav light glimmers along the wingtip edge, the only colour in the shade.
  const blink = (t % 0.8) < 0.15 ? 1 : 0;
  if (blink) {
    g.fillStyle(col(STL.red), 0.8 * over);
    g.fillCircle(...rot(cx, y, a, -220, -W / 2 + 10), 6);
    g.fillStyle(0x6cff6c, 0.8 * over);
    g.fillCircle(...rot(cx, y, a, -220, W / 2 - 10), 6);
  }
}
