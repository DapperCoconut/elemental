import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { authorityMaster, authorityMasterLaw } from './mastery/Looks3';

/**
 * Authority — a police officer in blue: a peaked cap, a tie and a badge, and nothing else on. The
 * black-armoured SWAT officer replaces him under Martial Law. Everything the kit casts is drawn here
 * (upgrades and mastery: `AuthorityUpgradeVisuals.ts`): the riot shield, the
 * baton and its arc, protestors and revolutionaries with their junk weapons and armour, thrown
 * junk and bullets, tear-gas bottles and clouds, taser darts and their wires, electric zaps, the
 * helicopter and its shadow, and the red-and-blue light from police cars just off screen.
 */

export type AuthorityColorFn = ColorFn;

export const AUT = {
  blue: 0x2a5bd7,
  blueLit: 0x5b86f0,
  navy: 0x1d2f6b,
  navyDark: 0x121c44,
  black: 0x16181d,
  blackLit: 0x30353f,
  blackDark: 0x0a0b0e,
  plate: 0x3b4252,
  visor: 0x9fd3ff,
  white: 0xf2f4f8,
  yellow: 0xffd23a,
  red: 0xe8262e,
  siren: 0x2f6bff,
  gold: 0xe9b949,
  baton: 0x1b1c20,
  batonLit: 0x4a4e57,
  taser: 0xffd21a,
  spark: 0xbfe8ff,
  sparkHot: 0xffffff,
  gas: 0xc4cf9e,
  gasDark: 0x8d9a6e,
  gasLit: 0xe8eccd,
  glass: 0x5c8f4a,
  skin: [0xf1c9a5, 0xd9a47c, 0xa8714b, 0x7a4b2e, 0xe7b993],
  hoodie: [0x8b2f3a, 0x3f6e46, 0x5a4a8a, 0x8a6a2c, 0x2f5f7a, 0x6b6b6b, 0xa4512a],
  olive: 0x4f5a2f,
  oliveLit: 0x6c7a40,
  khaki: 0x9c946a,
};

const AUTHORITY_AVATAR: AvatarSpec = {
  hands: [
    // Plain black gloves.
    { r: 7, color: AUT.navy, alpha: 0.35 },
    { r: 6.2, color: AUT.blackDark, alpha: 1 },
    { r: 4.9, color: 0x262a33, alpha: 1, ox: -0.5, oy: -0.5 },
  ],
  eyeWhite: 0xf3f6ff,
  eyePupil: 0x10162e,
  squash: { div: 16, x: 0.24, y: 0.15 },
};

function rnd(seed: number, i: number): number {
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
function quad(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, u0: number, u1: number, v0: number, v1: number): void {
  const p = [rot(x, y, ang, u0, v0), rot(x, y, ang, u1, v0), rot(x, y, ang, u1, v1), rot(x, y, ang, u0, v1)];
  g.fillPoints(p.map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
}

// ── The baton ────────────────────────────────────────────────────────────────

/** A plain police baton from the grip at (x, y) along `ang`. Electrified: blue arcs crawl along it. */
export function drawBaton(g: Phaser.GameObjects.Graphics, col: AuthorityColorFn, x: number, y: number, ang: number, len: number, alpha: number, swat: boolean, charged: number, t: number): void {
  g.fillStyle(col(AUT.baton), alpha);
  quad(g, x, y, ang, -4, len, -2.4, 2.4);
  g.fillStyle(col(AUT.batonLit), 0.8 * alpha);
  quad(g, x, y, ang, -4, len, -2.4, -1.1);
  // The grip, and a rounded end.
  g.fillStyle(col(swat ? AUT.blackLit : 0x5a606c), alpha);
  quad(g, x, y, ang, 4, 6, -3, 3);
  g.fillStyle(col(AUT.batonLit), alpha);
  g.fillCircle(...rot(x, y, ang, len, 0), 2.6);
  if (charged > 0) {
    g.lineStyle(1.4, AUT.spark, 0.9 * alpha * charged);
    let [px, py] = rot(x, y, ang, 8, 0);
    for (let i = 1; i <= 6; i++) {
      const [nx, ny] = rot(x, y, ang, 8 + (len - 8) * (i / 6), (rnd(Math.floor(t * 30), i) - 0.5) * 7);
      g.lineBetween(px, py, nx, ny);
      px = nx; py = ny;
    }
    g.fillStyle(AUT.sparkHot, 0.9 * alpha * charged);
    g.fillCircle(...rot(x, y, ang, len, 0), 2.2 + Math.sin(t * 40) * 0.8);
  }
}

// ── The officer ──────────────────────────────────────────────────────────────

export class AuthorityAvatar extends BaseAvatar {
  /** 1 on a swing, decays: the baton sweeps across the aim. */
  swing = 0;
  /** True under Martial Law: the SWAT officer's black armour. */
  swat = false;
  /** 0–1: Tase has electrified the baton. */
  charged = 0;
  /** 1 on a tase, decays: the taser is held out. */
  taser = 0;

  /** 0–1: Embolden. The Commissioner's eyes and lining go red. */
  rage = 0;

  /** The Commissioner, or (under Martial Law) the Commissioner in armour. A skin sets it to null. */
  protected masterForm: MasterLook | null = authorityMaster;

  constructor(scene: Phaser.Scene, tint: AuthorityColorFn, depth = 6) {
    super(scene, tint, depth, AUTHORITY_AVATAR);
  }

  protected formPower(): number { return this.rage; }
  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    if (layer === 'extras') this.drawHeld(g, x, y, alpha);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.swing = Math.max(0, this.swing - delta / 240);
    this.taser = Math.max(0, this.taser - delta / 700);
    if (this.masterForm) this.masterForm = this.swat ? authorityMasterLaw : authorityMaster;
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(): void { /* The mastered officer is another man: `masterForm`. */ }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    g.fillStyle(0x000000, 0.3 * a);
    g.fillEllipse(x, y + 20, 38, 10);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint, swat = this.swat;
    const fx = Math.cos(this.facing) * 1.6, fy = Math.sin(this.facing) * 1.2;
    const fill = (c: number, al = 1): void => { g.fillStyle(col(c), al * alpha); };
    // One round body in uniform blue (black for SWAT), lit from the upper left.
    fill(swat ? AUT.blackDark : AUT.navyDark); g.fillCircle(x, y, 22);
    fill(swat ? 0x1c1f26 : 0x2a56c4); g.fillCircle(x - 0.5, y - 0.6, 20.2);
    fill(swat ? 0x2b303a : 0x3f73e6, 0.7); g.fillEllipse(x - 5, y - 4, 24, 20);
    if (swat) {
      // A vest, one white strip, and dark glass over the eyes' surround.
      fill(AUT.blackDark); g.fillRoundedRect(x - 11, y + 6, 22, 12, 4);
      fill(AUT.white, 0.95); g.fillRect(x - 8, y + 10, 16, 3);
      fill(AUT.blackDark); g.fillRoundedRect(x - 14 + fx, y - 10 + fy, 28, 12, 6);
    } else {
      // Collar, tie, badge.
      fill(AUT.blueLit); g.fillTriangle(x - 8, y + 6, x, y + 7.4, x - 3, y + 12); g.fillTriangle(x + 8, y + 6, x, y + 7.4, x + 3, y + 12);
      fill(AUT.navyDark); g.fillPoints([[-2.4, 7.4], [2.4, 7.4], [1.4, 10], [2.8, 17.5], [0, 20.4], [-2.8, 17.5], [-1.4, 10]].map(([px, py]) => new Phaser.Geom.Point(x + px, y + py)), true);
      const bx = x + 10.4, by = y + 9.4;
      fill(0x8a6414); g.fillPoints([[-4, -3.6], [0, -4.8], [4, -3.6], [3.4, 2], [0, 5], [-3.4, 2]].map(([px, py]) => new Phaser.Geom.Point(bx + px, by + py)), true);
      fill(AUT.gold); g.fillPoints([[-2.9, -2.7], [0, -3.6], [2.9, -2.7], [2.4, 1.5], [0, 3.6], [-2.4, 1.5]].map(([px, py]) => new Phaser.Geom.Point(bx + px, by + py)), true);
      fill(0xfff2c0); g.fillCircle(bx, by - 0.4, 1.1);
    }
  }

  /** The cap (a helmet and goggles for SWAT): over the sprite, above the eyes. */
  private drawHat(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const col = this.tint, hx = x + Math.cos(this.facing) * 1.6, hy = y + Math.sin(this.facing) * 1.2;
    const fill = (c: number, al = 1): void => { g.fillStyle(col(c), al * alpha); };
    const shape = (c: number, p: [number, number][]): void => { fill(c); g.fillPoints(p.map(([u, v]) => new Phaser.Geom.Point(hx + u, hy + v)), true); };
    if (this.swat) {
      fill(AUT.blackDark); g.fillEllipse(hx, hy - 15, 43, 21);
      fill(0x2b303a); g.fillEllipse(hx - 0.5, hy - 16.6, 39, 16.5);
      fill(0x4a515d, 0.7); g.fillEllipse(hx - 7, hy - 20.5, 16, 5);
      fill(AUT.blackDark); g.fillRoundedRect(hx - 13, hy - 18.5, 26, 8, 4);
      fill(AUT.visor); g.fillRoundedRect(hx - 11.4, hy - 17, 22.8, 5, 2.5);
      fill(AUT.white, 0.75); g.fillRect(hx - 9, hy - 16.2, 7, 1.3);
      if (this.mastered) { fill(AUT.gold); for (const s of [-1, 1]) g.fillCircle(hx + s * 16.5, hy - 14.5, 1.7); }
      return;
    }
    // The crown: wide and flat on top, pinched in to the band.
    shape(AUT.navyDark, [[-19, -13], [-25, -23], [-21, -28], [-8, -32], [8, -32], [21, -28], [25, -23], [19, -13]]);
    shape(AUT.navy, [[-17.4, -14], [-22.6, -23], [-19.4, -26.6], [-7.4, -30.2], [7.4, -30.2], [19.4, -26.6], [22.6, -23], [17.4, -14]]);
    shape(0x2f4a9a, [[-19.4, -26.6], [-7.4, -30.2], [7.4, -30.2], [12, -28.8], [-4, -26], [-20.6, -23.8]]);
    // Band, and the shiny black peak curving down over the brow.
    shape(0x0c1023, [[-18.6, -17], [18.6, -17], [18, -11.4], [-18, -11.4]]);
    shape(AUT.blackDark, [[-18.4, -12], [-10, -13], [10, -13], [18.4, -12], [14, -8], [7, -6.6], [0, -6.2], [-7, -6.6], [-14, -8]]);
    fill(AUT.white, 0.4); g.fillEllipse(hx - 6, hy - 10.4, 11, 1.8);
    // The cap badge.
    shape(0x8a6414, [[0, -25], [5, -22.6], [4.2, -17], [0, -14.2], [-4.2, -17], [-5, -22.6]]);
    shape(AUT.gold, [[0, -23.6], [3.7, -21.8], [3.1, -17.4], [0, -15.6], [-3.1, -17.4], [-3.7, -21.8]]);
    fill(0xfff2c0); g.fillCircle(hx, hy - 20, 1.4);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    this.drawHat(g, x, y, alpha);
    this.drawHeld(g, x, y, alpha);
  }

  /** The taser and the baton, whoever is holding them. */
  private drawHeld(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const col = this.tint;
    const hand = this.handPos(1);
    if (this.taser > 0) {
      // The taser levelled in the off hand: yellow body, black grip.
      const h0 = this.handPos(0);
      const ang = this.facing;
      g.fillStyle(col(AUT.blackDark), alpha);
      quad(g, h0.x, h0.y, ang, -3, 3, -2.6, 2.6);
      g.fillStyle(col(AUT.taser), alpha);
      quad(g, h0.x, h0.y, ang, 1, 13, -3.2, 3.2);
      g.fillStyle(col(AUT.blackDark), alpha);
      quad(g, h0.x, h0.y, ang, 11, 14, -2.6, 2.6);
    }
    // The baton, held out clear of the body until it swings across the aim.
    const s = this.swing;
    const rest = Math.atan2(hand.y - y, hand.x - x) - 0.55 * (Math.cos(this.facing) < 0 ? -1 : 1);
    const ang = s > 0 ? this.facing - (0.5 - s) * 2.8 : rest;
    drawBaton(g, col, hand.x - Math.cos(ang) * 5, hand.y - Math.sin(ang) * 5, ang, this.mastered ? 42 : this.swat ? 34 : 28, alpha, this.swat, this.charged, this.t);
  }
}

// ── The riot shield ──────────────────────────────────────────────────────────

/**
 * The shield seen from above: a slightly curved slab centred at (cx, cy), lying across `ang`
 * (the direction it faces) and `len` long. Plain riot shield: clear polycarbonate with a dark
 * "POLICE" band; SWAT: a black ballistic shield with a glass viewport and a light.
 */
export function drawShield(g: Phaser.GameObjects.Graphics, col: AuthorityColorFn, cx: number, cy: number, ang: number, len: number, swat: boolean, flash: number, alpha: number, t: number): void {
  const across = ang + Math.PI / 2;
  const half = len / 2;
  const bow = swat ? 3 : 5;
  const thick = swat ? 7 : 5;
  const pts: Phaser.Geom.Point[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const v = -half + (len * i) / n;
    const u = bow * (1 - (v / half) ** 2);
    pts.push(new Phaser.Geom.Point(...rot(cx, cy, ang, u + thick / 2, v)));
  }
  for (let i = n; i >= 0; i--) {
    const v = -half + (len * i) / n;
    const u = bow * (1 - (v / half) ** 2);
    pts.push(new Phaser.Geom.Point(...rot(cx, cy, ang, u - thick / 2, v)));
  }
  if (swat) {
    g.fillStyle(col(AUT.blackDark), alpha);
    g.fillPoints(pts, true);
    g.lineStyle(1.2, col(AUT.plate), alpha);
    g.strokePoints(pts, true);
    // Viewport and the mounted light.
    const [vx, vy] = rot(cx, cy, ang, bow + thick / 2 - 1, 0);
    g.fillStyle(0x6fa8d8, 0.85 * alpha);
    quad(g, vx, vy, ang, -1.4, 1.4, -6, 6);
    const [lx, ly] = [cx + Math.cos(across) * (half - 6), cy + Math.sin(across) * (half - 6)];
    g.fillStyle(AUT.white, (0.7 + 0.3 * Math.sin(t * 9)) * alpha);
    g.fillCircle(...rot(lx, ly, ang, thick / 2 + 1, 0), 2.2);
    // A cone of light thrown forward from it.
    g.fillStyle(AUT.white, 0.07 * alpha);
    const [ox, oy] = rot(lx, ly, ang, thick / 2 + 1, 0);
    g.fillTriangle(ox, oy, ...rot(ox, oy, ang, 90, -26), ...rot(ox, oy, ang, 90, 26));
  } else {
    g.fillStyle(col(0xcfe6ff), 0.42 * alpha);
    g.fillPoints(pts, true);
    g.lineStyle(1.6, col(AUT.navyDark), 0.95 * alpha);
    g.strokePoints(pts, true);
    // The POLICE band across the middle, and a glint.
    const [bx, by] = rot(cx, cy, ang, bow, 0);
    g.fillStyle(col(AUT.navyDark), 0.9 * alpha);
    quad(g, bx, by, ang, -thick / 2, thick / 2, -half * 0.42, half * 0.42);
    g.fillStyle(AUT.white, 0.85 * alpha);
    for (let i = -2; i <= 2; i++) quad(g, bx, by, ang, -0.8, 0.8, i * 3.6 - 0.9, i * 3.6 + 0.9);
    g.fillStyle(AUT.white, 0.5 * alpha);
    const [gx, gy] = [cx - Math.cos(across) * half * 0.6, cy - Math.sin(across) * half * 0.6];
    quad(g, gx, gy, ang, bow * 0.5, bow * 0.5 + 1.4, -4, 4);
  }
  if (flash > 0) {
    // A block: the face flares white and sparks kick off it.
    g.lineStyle(3, AUT.white, flash * alpha);
    g.strokePoints(pts, true);
    const [fx, fy] = rot(cx, cy, ang, bow + thick, 0);
    g.fillStyle(AUT.white, 0.6 * flash * alpha);
    g.fillCircle(fx, fy, 6 + (1 - flash) * 10);
  }
}

// ── The baton arc ────────────────────────────────────────────────────────────

export function drawBatonArc(g: Phaser.GameObjects.Graphics, col: AuthorityColorFn, x: number, y: number, ang: number, reach: number, half: number, k: number, swat: boolean, charged: boolean): void {
  const a = 1 - k;
  const sweep = -half + 2 * half * Math.min(1, k * 1.6);
  g.lineStyle(10, col(swat ? AUT.blackLit : AUT.blueLit), 0.22 * a);
  g.beginPath();
  g.arc(x, y, reach * 0.82, ang - half, ang + sweep, false);
  g.strokePath();
  g.lineStyle(3, charged ? AUT.spark : AUT.white, 0.7 * a);
  g.beginPath();
  g.arc(x, y, reach * 0.9, ang + sweep - 0.5, ang + sweep, false);
  g.strokePath();
}

// ── Protestors & revolutionaries ─────────────────────────────────────────────

export type ProtestorKind = 'thrower' | 'brawler';

export interface ProtestorView {
  x: number; y: number; kind: ProtestorKind; revo: boolean;
  facing: number; seed: number; walkT: number;
  /** 0–1 through an attack (a swing or a throw). */
  attack: number;
  hit: number; hpFrac: number; stunned: boolean; fleeing: boolean; coughing: boolean;
  /** Fades in from the edge and out on death. */
  alpha: number;
  t: number;
}

/** Junk weapons and armour, picked off the seed so a protestor keeps his look. */
function look(seed: number): { hoodie: number; skin: number; weapon: number; armour: number; hat: number } {
  return {
    hoodie: AUT.hoodie[Math.floor(rnd(seed, 1) * AUT.hoodie.length)],
    skin: AUT.skin[Math.floor(rnd(seed, 2) * AUT.skin.length)],
    weapon: Math.floor(rnd(seed, 3) * 3),
    armour: Math.floor(rnd(seed, 4) * 3),
    hat: Math.floor(rnd(seed, 5) * 3),
  };
}

export function drawProtestor(gg: Phaser.GameObjects.Graphics, ag: Phaser.GameObjects.Graphics, v: ProtestorView): void {
  const L = look(v.seed);
  const a = v.alpha;
  const { x, y } = v;
  const f = v.facing;
  const bob = Math.sin(v.walkT * 9) * 1.2;
  const flashW = v.hit > 0 ? v.hit : 0;
  gg.fillStyle(0x000000, 0.28 * a);
  gg.fillEllipse(x, y + 12, 24, 7);

  // One round body, like the elements themselves: a face over the top, the hoodie (or the
  // revolutionary's fatigues) over the lower half, ball hands floating either side.
  const R = 12;
  const by = y + bob * 0.5;
  const skinDark = Phaser.Display.Color.ValueToColor(L.skin).darken(22).color;
  const body = v.revo ? AUT.olive : L.hoodie;
  const bodyDark = Phaser.Display.Color.ValueToColor(body).darken(25).color;
  const bodyLit = Phaser.Display.Color.ValueToColor(body).lighten(14).color;
  ag.fillStyle(skinDark, a);
  ag.fillCircle(x, by, R);
  ag.fillStyle(L.skin, a);
  ag.fillCircle(x - 0.5, by - 0.8, R - 1.4);
  // The clothes over the lower half, a neckline dipping in the middle.
  ag.fillStyle(bodyDark, a);
  ag.beginPath();
  ag.arc(x, by, R, 0.05, Math.PI - 0.05);
  ag.lineTo(x - R, by + 0.5);
  ag.lineTo(x - 4, by + 2.5);
  ag.lineTo(x, by + 4.5);
  ag.lineTo(x + 4, by + 2.5);
  ag.lineTo(x + R, by + 0.5);
  ag.closePath();
  ag.fillPath();
  ag.fillStyle(body, a);
  ag.beginPath();
  ag.arc(x, by + 0.6, R - 1.4, 0.15, Math.PI - 0.15);
  ag.lineTo(x - R + 2, by + 2);
  ag.lineTo(x - 4, by + 3.6);
  ag.lineTo(x, by + 5.4);
  ag.lineTo(x + 4, by + 3.6);
  ag.lineTo(x + R - 2, by + 2);
  ag.closePath();
  ag.fillPath();
  if (v.revo) {
    // Bandolier across the chest and a red armband.
    ag.lineStyle(2.2, 0x3a2a1a, a);
    ag.lineBetween(x - 9, by + 2, x + 6, by + 11);
    ag.fillStyle(0xc9a43a, a);
    for (let i = 0; i < 4; i++) ag.fillRect(x - 7 + i * 3.6, by + 2.6 + i * 2.2, 1.6, 2.2);
    ag.fillStyle(AUT.red, a);
    ag.fillRect(x + R - 4, by + 2, 3, 5);
  } else if (L.armour === 0) {
    // Cardboard and duct tape over the chest.
    ag.fillStyle(0xb88f5a, a);
    ag.fillRoundedRect(x - 6.5, by + 3, 13, 8, 2);
    ag.lineStyle(1.6, 0xb7b7b7, a);
    ag.lineBetween(x - 6.5, by + 6.5, x + 6.5, by + 6.5);
    ag.lineBetween(x - 2, by + 3, x - 2, by + 11);
  } else if (L.armour === 1) {
    // Knee pads strapped on as shoulder pads.
    ag.fillStyle(0x2b2b2b, a);
    ag.fillCircle(x - R + 1, by + 2, 3.8);
    ag.fillCircle(x + R - 1, by + 2, 3.8);
    ag.fillStyle(0x4a4a4a, a);
    ag.fillCircle(x - R + 0.5, by + 1.4, 1.6);
    ag.fillCircle(x + R - 1.5, by + 1.4, 1.6);
  } else {
    // A hoodie string and pocket.
    ag.lineStyle(1, bodyLit, a);
    ag.lineBetween(x - 2, by + 4, x - 2.5, by + 8);
    ag.lineBetween(x + 2, by + 4, x + 2.5, by + 8);
  }

  // Ball hands: the weapon hand out along the facing, the off hand tucked to the other side.
  const swing = v.attack;
  const [hx, hy] = rot(x, by + 3, f, 13, 6);
  const [ox, oy] = rot(x, by + 3, f, 6, -13);
  const hand = (px: number, py: number): void => {
    ag.fillStyle(skinDark, a);
    ag.fillCircle(px, py, 4.2);
    ag.fillStyle(L.skin, a);
    ag.fillCircle(px - 0.5, py - 0.5, 3.2);
  };
  hand(ox, oy);
  if (!v.revo && L.armour === 2) {
    // A dented trash-can lid held up as a shield on the off hand.
    const [lx, ly] = rot(x, by + 3, f, 10, -12);
    ag.fillStyle(0x8a9097, a);
    ag.fillCircle(lx, ly, 6.5);
    ag.lineStyle(1, 0x5d636a, a);
    ag.strokeCircle(lx, ly, 4.4);
    ag.fillStyle(0x5d636a, a);
    ag.fillCircle(lx, ly, 1.4);
  }
  if (v.kind === 'brawler') {
    const wa = f + 0.9 - swing * 2.2;
    const len = v.revo ? 20 : 18;
    if (v.revo) {
      // A machete.
      ag.fillStyle(0x3a2a1a, a);
      quad(ag, hx, hy, wa, -2, 5, -1.8, 1.8);
      ag.fillStyle(0xc9ced6, a);
      quad(ag, hx, hy, wa, 5, len, -2.6, 2);
      ag.fillStyle(0xffffff, 0.7 * a);
      quad(ag, hx, hy, wa, 5, len, -2.6, -1.6);
    } else if (L.weapon === 0) {
      // A plank with a nail through it.
      ag.fillStyle(0x8a5f34, a);
      quad(ag, hx, hy, wa, -2, len, -2.4, 2.4);
      ag.fillStyle(0xc8c8c8, a);
      ag.fillCircle(...rot(hx, hy, wa, len - 3, 2.8), 1.2);
    } else if (L.weapon === 1) {
      // A length of pipe.
      ag.fillStyle(0x6f757d, a);
      quad(ag, hx, hy, wa, -2, len, -1.8, 1.8);
      ag.fillStyle(0xaab1ba, 0.8 * a);
      quad(ag, hx, hy, wa, -2, len, -1.8, -0.7);
    } else {
      // A cricket bat wrapped in tape.
      ag.fillStyle(0xd7b77a, a);
      quad(ag, hx, hy, wa, 5, len, -3.4, 3.4);
      ag.fillStyle(0x333333, a);
      quad(ag, hx, hy, wa, -2, 6, -1.6, 1.6);
    }
  } else if (v.revo) {
    // A rifle levelled along the aim; a muzzle flash on the shot.
    ag.fillStyle(0x2a2622, a);
    quad(ag, hx - Math.cos(f) * 6, hy - Math.sin(f) * 6, f, -6, 20, -1.8, 1.8);
    ag.fillStyle(0x5a3e24, a);
    quad(ag, hx - Math.cos(f) * 6, hy - Math.sin(f) * 6, f, -8, 2, -2.4, 2.4);
    if (swing > 0.7) {
      const [mx, my] = rot(hx - Math.cos(f) * 6, hy - Math.sin(f) * 6, f, 22, 0);
      ag.fillStyle(0xffd27a, a);
      ag.fillCircle(mx, my, 4);
      ag.fillStyle(0xffffff, a);
      ag.fillCircle(mx, my, 2);
    }
  } else {
    // Winding up a throw: the hand goes back, then whips forward.
    const back = swing < 0.6 ? swing / 0.6 : 1 - (swing - 0.6) / 0.4;
    const [tx, ty] = rot(x, by + 3, f, 13 - back * 14, 6);
    ag.fillStyle(L.weapon === 0 ? AUT.glass : L.weapon === 1 ? 0xa34a35 : 0xd8d8d8, a);
    ag.fillCircle(tx, ty, 3);
  }
  hand(hx, hy);

  // Headwear on top of the orb.
  const top = by - R + 1;
  if (v.revo) {
    // Black beret with a red star.
    ag.fillStyle(0x15151a, a);
    ag.fillEllipse(x - 2, top + 1, 20, 8);
    ag.fillCircle(x + 6, top + 1, 3);
    ag.fillStyle(AUT.red, a);
    ag.fillCircle(x + 2, top, 1.8);
  } else if (L.hat === 0) {
    // A traffic cone for a helmet.
    ag.fillStyle(0xd85f10, a);
    ag.fillEllipse(x, top + 2.5, 22, 5);
    ag.fillStyle(0xff7a1a, a);
    ag.fillTriangle(x - 8, top + 2, x + 8, top + 2, x, top - 14);
    ag.fillStyle(AUT.white, a);
    ag.fillRect(x - 4.6, top - 5, 9.2, 2.2);
  } else if (L.hat === 2) {
    // A hood up over the head.
    ag.lineStyle(3.4, bodyDark, a);
    ag.beginPath();
    ag.arc(x, by, R + 0.5, Math.PI + 0.15, -0.15, false);
    ag.strokePath();
  }
  const lx2 = Math.cos(f) * 2.2;
  const ly2 = Math.sin(f) * 1.6;
  const masked = !v.revo && L.hat === 1;
  if (v.revo) {
    // A black balaclava over the whole face, cut open across the eyes only.
    ag.fillStyle(0x17171b, a);
    ag.beginPath();
    ag.arc(x, by, R - 0.6, Math.PI + 0.02, -0.02, false);
    ag.lineTo(x + R - 0.6, by + 1.5);
    ag.lineTo(x + 4, by + 3);
    ag.lineTo(x, by + 4.5);
    ag.lineTo(x - 4, by + 3);
    ag.lineTo(x - R + 0.6, by + 1.5);
    ag.closePath();
    ag.fillPath();
    ag.fillStyle(0x2a2a30, a);
    ag.fillEllipse(x - 4, by - 7, 6, 2.4);
    // The eye hole, skin showing through.
    ag.fillStyle(L.skin, a);
    ag.fillRoundedRect(x - 8.4 + lx2, by - 7 + ly2, 16.8, 6, 3);
    // Knit ribbing round the mouth.
    ag.lineStyle(1, 0x2e2e34, a);
    ag.lineBetween(x - 3, by - 0.5, x + 3, by - 0.5);
    ag.lineBetween(x - 2.4, by + 1.2, x + 2.4, by + 1.2);

    // The beret sits over the mask.
    ag.fillStyle(0x15151a, a);
    ag.fillEllipse(x - 2, top + 1, 20, 8);
    ag.fillCircle(x + 6, top + 1, 3);
    ag.fillStyle(AUT.red, a);
    ag.fillCircle(x + 2, top, 1.8);
  }
  // Angry eyes on the face, looking where he faces, brows slanted down.
  for (const sd of [-1, 1]) {
    const ex = x + sd * 4.6 + lx2;
    const ey = by - 4 + ly2;
    ag.fillStyle(0xffffff, a);
    ag.fillCircle(ex, ey, 2.4);
    ag.fillStyle(0x111111, a);
    ag.fillCircle(ex + Math.cos(f) * 0.9, ey + Math.sin(f) * 0.8, 1.2);
    ag.lineStyle(1.4, 0x1a1410, a);
    ag.lineBetween(ex - sd * 2.6, ey - 3.6, ex + sd * 1.8, ey - 2.2);
  }
  if (masked) {
    // A bandana over the mouth and nose.
    ag.fillStyle(0xb22a2a, a);
    ag.beginPath();
    ag.moveTo(x - R + 1.5, by - 1.5);
    ag.lineTo(x + R - 1.5, by - 1.5);
    ag.lineTo(x + 6, by + 3);
    ag.lineTo(x, by + 6);
    ag.lineTo(x - 6, by + 3);
    ag.closePath();
    ag.fillPath();
    ag.fillStyle(0xffffff, 0.6 * a);
    ag.fillCircle(x - 4, by + 0.5, 0.8);
    ag.fillCircle(x + 3, by + 1.5, 0.8);
  } else if (!v.revo) {
    // A shouting mouth.
    ag.fillStyle(0x3a1414, a);
    ag.fillEllipse(x + lx2 * 0.5, by - 0.2, 5, 2.4 + 1.4 * Math.abs(Math.sin(v.t * 6 + v.seed)));
  }

  if (v.coughing) {
    // Streaming eyes and a cough of gas.
    ag.fillStyle(AUT.gasLit, 0.6 * a);
    const [cx, cy] = rot(x, by - 1, f, 13 + (v.t * 20) % 6, 0);
    ag.fillCircle(cx, cy, 2.4);
  }
  if (v.stunned) {
    ag.lineStyle(1.2, AUT.spark, 0.9 * a);
    for (let i = 0; i < 3; i++) {
      const p0 = (v.t * 5 + i / 3) * TAU;
      ag.lineBetween(x + Math.cos(p0) * 9, y + Math.sin(p0) * 9, x + Math.cos(p0 + 0.6) * 14, y + Math.sin(p0 + 0.6) * 14);
    }
  }
  if (flashW > 0) {
    ag.fillStyle(0xffffff, 0.55 * flashW * a);
    ag.fillCircle(x, y, 12);
  }
  // Health bar once hurt.
  if (v.hpFrac < 1) {
    ag.fillStyle(0x000000, 0.6 * a);
    ag.fillRect(x - 11, y - 26, 22, 3);
    ag.fillStyle(v.revo ? AUT.red : 0xffa531, a);
    ag.fillRect(x - 11, y - 26, 22 * Math.max(0, v.hpFrac), 3);
  }
}

// ── Thrown junk & bullets ────────────────────────────────────────────────────

export type ThrowKind = 'bottle' | 'brick' | 'shoe' | 'bullet';

export function drawThrow(g: Phaser.GameObjects.Graphics, kind: ThrowKind, x: number, y: number, ang: number, spin: number): void {
  if (kind === 'bullet') {
    g.lineStyle(2, 0xffe08a, 0.9);
    g.lineBetween(x, y, x - Math.cos(ang) * 12, y - Math.sin(ang) * 12);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x, y, 1.6);
    return;
  }
  g.fillStyle(0x000000, 0.2);
  g.fillEllipse(x, y + 10, 8, 3);
  if (kind === 'bottle') {
    g.fillStyle(AUT.glass, 0.95);
    quad(g, x, y, spin, -5, 4, -2.6, 2.6);
    quad(g, x, y, spin, 4, 8, -1.2, 1.2);
    g.fillStyle(0xffffff, 0.5);
    quad(g, x, y, spin, -4, 3, -2.2, -1.2);
  } else if (kind === 'brick') {
    g.fillStyle(0xa34a35, 1);
    quad(g, x, y, spin, -5, 5, -3, 3);
    g.lineStyle(0.8, 0x6e2e20, 1);
    g.lineBetween(...rot(x, y, spin, 0, -3), ...rot(x, y, spin, 0, 3));
  } else {
    g.fillStyle(0xe8e8e8, 1);
    quad(g, x, y, spin, -5, 5, -2.4, 2.4);
    g.fillStyle(0x333333, 1);
    quad(g, x, y, spin, -5, 5, 1.4, 2.4);
  }
}

// ── Tear gas ─────────────────────────────────────────────────────────────────

/** A gas grenade/bottle in flight: arcing up, spinning, trailing smoke. `k` 0–1 through the flight. */
export function drawGasBottle(g: Phaser.GameObjects.Graphics, col: AuthorityColorFn, x: number, y: number, k: number, t: number, swat: boolean): void {
  const lift = Math.sin(k * Math.PI) * 46;
  g.fillStyle(0x000000, 0.25);
  g.fillEllipse(x, y + 4, 10 - lift * 0.06, 4);
  const by = y - lift;
  const spin = t * 14;
  g.fillStyle(col(AUT.gasDark), 0.35);
  for (let i = 1; i <= 4; i++) g.fillCircle(x - Math.cos(spin) * i * 3, by + i * 4, 2 + i);
  g.fillStyle(col(swat ? AUT.blackLit : 0x4d6b3a), 1);
  quad(g, x, by, spin, -6, 5, -3.2, 3.2);
  g.fillStyle(col(swat ? AUT.yellow : 0xc9c9c9), 1);
  quad(g, x, by, spin, 5, 8, -2, 2);
  g.fillStyle(AUT.yellow, 1);
  quad(g, x, by, spin, -2, 0, -3.3, 3.3);
}

export interface GasView { x: number; y: number; r: number; age: number; life: number; seed: number; strong: boolean; t: number }

export function drawGasCloud(g: Phaser.GameObjects.Graphics, col: AuthorityColorFn, v: GasView): void {
  const grow = Math.min(1, v.age / 450);
  const fade = Math.min(1, (v.life - v.age) / 700);
  const a = Math.max(0, Math.min(grow, fade));
  const r = v.r * (0.45 + 0.55 * grow);
  const base = v.strong ? 0xb7c27a : AUT.gas;
  g.fillStyle(col(AUT.gasDark), 0.16 * a);
  g.fillCircle(v.x, v.y, r);
  for (let i = 0; i < 16; i++) {
    const ang = rnd(v.seed, i) * TAU + v.t * (0.15 + rnd(v.seed, i + 40) * 0.25) * (i % 2 ? 1 : -1);
    const d = r * (0.2 + rnd(v.seed, i + 20) * 0.62);
    const pr = r * (0.22 + rnd(v.seed, i + 60) * 0.18) * (1 + 0.08 * Math.sin(v.t * 2 + i));
    g.fillStyle(col(i % 3 === 0 ? AUT.gasLit : base), (i % 3 === 0 ? 0.16 : 0.22) * a);
    g.fillCircle(v.x + Math.cos(ang) * d, v.y + Math.sin(ang) * d * 0.85, pr);
  }
  g.lineStyle(1.2, col(AUT.gasDark), 0.25 * a);
  g.strokeCircle(v.x, v.y, r);
}

// ── Taser ────────────────────────────────────────────────────────────────────

/** A dart at (x, y) heading `ang`, with its wire looping back to (hx, hy). */
export function drawDart(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, hx: number, hy: number, a: number, t: number, seed: number): void {
  // The wire: a slack curve that sags a little.
  g.lineStyle(0.9, 0xd9d9d9, 0.75 * a);
  const mx = (x + hx) / 2 + Math.sin(t * 6 + seed) * 4;
  const my = (y + hy) / 2 + 6;
  const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(hx, hy), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(x, y));
  g.strokePoints(curve.getPoints(10));
  g.fillStyle(AUT.taser, a);
  quad(g, x, y, ang, -5, 1, -1.4, 1.4);
  g.fillStyle(0xc9ced6, a);
  quad(g, x, y, ang, 1, 4, -0.6, 0.6);
}

/** Crawling arcs over a shocked body. */
export function drawZap(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, a: number): void {
  const frame = Math.floor(t * 24);
  for (let k = 0; k < 3; k++) {
    g.lineStyle(k === 0 ? 2.2 : 1.2, k === 0 ? AUT.spark : AUT.sparkHot, 0.85 * a);
    const a0 = rnd(frame, k) * TAU;
    let px = x + Math.cos(a0) * r;
    let py = y + Math.sin(a0) * r;
    for (let i = 1; i <= 4; i++) {
      const ai = a0 + i * 0.45;
      const rr = r * (0.7 + rnd(frame, k * 10 + i) * 0.6);
      const nx = x + Math.cos(ai) * rr;
      const ny = y + Math.sin(ai) * rr;
      g.lineBetween(px, py, nx, ny);
      px = nx; py = ny;
    }
  }
  g.fillStyle(AUT.spark, 0.12 * a);
  g.fillCircle(x, y, r * 1.2);
}

// ── Helicopter ───────────────────────────────────────────────────────────────

/** A police helicopter from above at (x, y) heading `ang`; `s` scales it for altitude. */
export function drawHelicopter(g: Phaser.GameObjects.Graphics, sg: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, s: number, t: number, alpha: number, shadowDy: number): void {
  // Shadow on the ground, offset by altitude.
  sg.fillStyle(0x000000, 0.22 * alpha);
  sg.fillEllipse(x + 30 * s, y + shadowDy, 70 * s, 34 * s);
  sg.fillStyle(0x000000, 0.12 * alpha);
  sg.fillCircle(x + 30 * s, y + shadowDy, 46 * s);
  // Tail boom and tail rotor.
  g.fillStyle(AUT.navyDark, alpha);
  quad(g, x, y, ang, -62 * s, -14 * s, -3.2 * s, 3.2 * s);
  g.fillStyle(AUT.navy, alpha);
  quad(g, x, y, ang, -66 * s, -56 * s, -9 * s, 9 * s);
  const [trx, try_] = rot(x, y, ang, -62 * s, 9 * s);
  g.lineStyle(2 * s, 0xcfd6e0, 0.6 * alpha);
  const tr = t * 60;
  g.lineBetween(trx + Math.cos(tr) * 7 * s, try_ + Math.sin(tr) * 2 * s, trx - Math.cos(tr) * 7 * s, try_ - Math.sin(tr) * 2 * s);
  // Fuselage: navy with a white stripe, a glass cockpit up front, skids either side.
  g.lineStyle(2.4 * s, 0x2a2e36, alpha);
  for (const sd of [-1, 1]) {
    g.lineBetween(...rot(x, y, ang, -14 * s, sd * 15 * s), ...rot(x, y, ang, 22 * s, sd * 15 * s));
  }
  g.fillStyle(AUT.navyDark, alpha);
  const body: Phaser.Geom.Point[] = [];
  for (let i = 0; i < 20; i++) {
    const a0 = (i / 20) * TAU;
    body.push(new Phaser.Geom.Point(...rot(x, y, ang, Math.cos(a0) * 26 * s, Math.sin(a0) * 12.5 * s)));
  }
  g.fillPoints(body, true);
  g.fillStyle(AUT.blue, alpha);
  quad(g, x, y, ang, -22 * s, 20 * s, -9 * s, 9 * s);
  g.fillStyle(AUT.white, alpha);
  quad(g, x, y, ang, -22 * s, 14 * s, -2 * s, 2 * s);
  g.fillStyle(0x8fc4ee, 0.9 * alpha);
  quad(g, x, y, ang, 12 * s, 25 * s, -8 * s, 8 * s);
  g.fillStyle(0xffffff, 0.5 * alpha);
  quad(g, x, y, ang, 15 * s, 22 * s, -6 * s, -3 * s);
  // Beacon: alternating red and blue.
  g.fillStyle(Math.floor(t * 6) % 2 ? AUT.red : AUT.siren, alpha);
  g.fillCircle(...rot(x, y, ang, -6 * s, 0), 2.6 * s);
  // Main rotor: a blurred disc and two blades.
  g.fillStyle(0xcfd6e0, 0.12 * alpha);
  g.fillCircle(x, y, 48 * s);
  const rr = t * 32;
  g.lineStyle(3 * s, 0x1a1d22, 0.85 * alpha);
  for (let i = 0; i < 2; i++) {
    const b = rr + i * Math.PI / 2;
    g.lineBetween(x - Math.cos(b) * 50 * s, y - Math.sin(b) * 50 * s, x + Math.cos(b) * 50 * s, y + Math.sin(b) * 50 * s);
  }
  g.fillStyle(0x2a2e36, alpha);
  g.fillCircle(x, y, 3.4 * s);
}

/** The blue officer on the end of the winch rope, shrinking as the helicopter lifts him away. */
export function drawLiftedOfficer(g: Phaser.GameObjects.Graphics, col: AuthorityColorFn, hx: number, hy: number, x: number, y: number, s: number, alpha: number): void {
  g.lineStyle(1.4, 0xd8d8d8, 0.9 * alpha);
  g.lineBetween(hx, hy, x, y);
  g.fillStyle(col(AUT.navyDark), alpha);
  g.fillCircle(x, y, 11 * s);
  g.fillStyle(col(AUT.blue), alpha);
  g.fillCircle(x, y - 1 * s, 9.5 * s);
  g.fillStyle(col(AUT.navy), alpha);
  g.fillEllipse(x, y - 9 * s, 21 * s, 9 * s);
  g.fillStyle(col(AUT.blackDark), alpha);
  g.fillEllipse(x, y - 5.4 * s, 16 * s, 4 * s);
  g.fillStyle(col(AUT.gold), alpha);
  g.fillCircle(x, y - 9 * s, 2 * s);
}

// ── Police lights ────────────────────────────────────────────────────────────

/**
 * Red and blue light washing in from cars parked just off screen: bands down the sides that swap
 * colour, brighter at the edges. `strength` 0–1.
 */
export function drawPoliceLights(g: Phaser.GameObjects.Graphics, b: Phaser.Geom.Rectangle, t: number, strength: number): void {
  if (strength <= 0) return;
  const phase = Math.floor(t * 4) % 2;
  const pulse = 0.65 + 0.35 * Math.abs(Math.sin(t * Math.PI * 4));
  const left = phase ? AUT.red : AUT.siren;
  const right = phase ? AUT.siren : AUT.red;
  const bands = 7;
  const w = 90;
  for (let i = 0; i < bands; i++) {
    const k = 1 - i / bands;
    const a = 0.09 * k * strength * pulse;
    g.fillStyle(left, a);
    g.fillRect(b.left - 20 + (i * w) / bands, b.top - 20, w / bands, b.height + 40);
    g.fillStyle(right, a);
    g.fillRect(b.right + 20 - ((i + 1) * w) / bands, b.top - 20, w / bands, b.height + 40);
    g.fillStyle(phase ? left : right, a * 0.7);
    g.fillRect(b.left - 20, b.top - 20 + (i * w * 0.6) / bands, b.width + 40, (w * 0.6) / bands);
    g.fillStyle(phase ? right : left, a * 0.7);
    g.fillRect(b.left - 20, b.bottom + 20 - ((i + 1) * w * 0.6) / bands, b.width + 40, (w * 0.6) / bands);
  }
}
