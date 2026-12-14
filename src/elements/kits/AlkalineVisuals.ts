import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from './ElementVisuals';

/**
 * Alkaline — the hundredth element, in two forms. Basic (bleach): a near-white orb with a big
 * white square over one eye, white buildings with blue accents. Acid: a green acid orb with a
 * black dripping circle over one eye, black buildings with green accents. Everything the kit
 * puts on the field is drawn here: the rig (both forms, the Dictator and the Anarchist), the
 * sixteen buildings, troops, bodyguards, shots, the Dictator's aircraft and convoy, the
 * Anarchist's radar, sniper and fires, claimed land, and the authority bar.
 */

export type AlkColorFn = ColorFn;
export type AlkForm = 'basic' | 'acid';
export type AlkMode = 'dictator' | 'anarchy' | null;

export type AlkBuildingKind =
  | 'factory' | 'hospital' | 'training' | 'barracks' | 'battlebase' | 'security'
  | 'forcefield' | 'pylon' | 'hangar' | 'rocket' | 'battery'
  | 'barricade' | 'perimeter' | 'standpoint' | 'fort' | 'tank';

export const ALK = {
  white: 0xf6f8fb,
  whiteShade: 0xd3dae4,
  whiteDark: 0x9aa6b8,
  blue: 0x2f7bff,
  blueLit: 0x9cc8ff,
  blueDeep: 0x1746a8,
  black: 0x1a1d22,
  blackLit: 0x343a43,
  blackDark: 0x08090b,
  green: 0x5cff3a,
  greenLit: 0xc2ff9a,
  greenDeep: 0x1f8a1a,
  acid: 0x44d62c,
  acidDark: 0x1c7a16,
  red: 0xe8262e,
  redLit: 0xff7a6a,
  gold: 0xf2c14a,
  olive: 0x5a6638,
  oliveLit: 0x7d8c4e,
  oliveDark: 0x394224,
  steel: 0x7c8594,
  steelDark: 0x4a515c,
  wood: 0x9a6a36,
  woodDark: 0x5e3d1c,
  fire: 0xff7a1a,
  fireHot: 0xffe08a,
  smoke: 0x8d9299,
};

interface Pal { wall: number; lit: number; shade: number; dark: number; acc: number; accLit: number; accDeep: number }
const PAL: Record<AlkForm, Pal> = {
  basic: { wall: ALK.white, lit: 0xffffff, shade: ALK.whiteShade, dark: ALK.whiteDark, acc: ALK.blue, accLit: ALK.blueLit, accDeep: ALK.blueDeep },
  acid: { wall: ALK.blackLit, lit: 0x4a515c, shade: ALK.black, dark: ALK.blackDark, acc: ALK.green, accLit: ALK.greenLit, accDeep: ALK.greenDeep },
};

function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function rot(x: number, y: number, ang: number, u: number, v: number): [number, number] {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [x + c * u - s * v, y + s * u + c * v];
}

function quad(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, u0: number, u1: number, v0: number, v1: number): void {
  const p = [rot(x, y, ang, u0, v0), rot(x, y, ang, u1, v0), rot(x, y, ang, u1, v1), rot(x, y, ang, u0, v1)];
  g.fillPoints(p.map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
}

function poly(g: Phaser.GameObjects.Graphics, pts: Array<[number, number]>): void {
  g.fillPoints(pts.map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
}

// ── The rig ──────────────────────────────────────────────────────────────────

const ALKALINE_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.4, color: ALK.blue, alpha: 0.3 },
    { r: 6.2, color: ALK.whiteDark, alpha: 1 },
    { r: 5, color: ALK.white, alpha: 1, ox: -0.5, oy: -0.6 },
    { r: 1.8, color: 0xffffff, alpha: 0.9, ox: -1.6, oy: -1.8 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: 0x10162e,
  squash: { div: 15, x: 0.3, y: 0.18 },
};

export class AlkalineAvatar extends BaseAvatar {
  form: AlkForm = 'basic';
  mode: AlkMode = null;
  /** 1 on a form swap, decays: the old colour bursts off the body. */
  swap = 0;
  /** True while a building is being hammered: the hammer is in the right hand. */
  hammering = false;
  /** Rule of Fear / Anarchy stacks, 0–1: how hard the aura burns. */
  buff = 0;
  /** 1 on a throw, decays. */
  throwT = 0;
  private shownForm: AlkForm | null = null;

  constructor(scene: Phaser.Scene, tint: AlkColorFn, depth = 6) {
    super(scene, tint, depth, ALKALINE_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.swap = Math.max(0, this.swap - delta / 520);
    this.throwT = Math.max(0, this.throwT - delta / 260);
    if (this.shownForm !== this.form) {
      this.shownForm = this.form;
      const acid = this.form === 'acid';
      this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(acid ? ALK.green : ALK.blue), 0.3));
      this.forEachHandLayer(1, (arc) => arc.setFillStyle(this.tint(acid ? ALK.blackDark : ALK.whiteDark), 1));
      this.forEachHandLayer(2, (arc) => arc.setFillStyle(this.tint(acid ? ALK.black : ALK.white), 1));
      this.forEachHandLayer(3, (arc) => arc.setFillStyle(acid ? this.tint(ALK.green) : 0xffffff, 0.9));
      this.setEyeWhite(acid ? 0xeaffd8 : 0xffffff);
    }
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(_on: boolean): void {}

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    const acid = this.form === 'acid';
    g.fillStyle(0x000000, 0.3 * alpha);
    g.fillEllipse(x, y + 20, 38, 10);
    g.fillStyle(this.tint(acid ? ALK.green : ALK.blueLit), 0.14 * a);
    g.fillCircle(x, y, 27 + this.buff * 6);
    if (acid) {
      // A puddle of acid creeping out from under the feet.
      g.fillStyle(this.tint(ALK.acid), 0.32 * alpha);
      for (let i = 0; i < 5; i++) {
        const ang = i * 1.26 + 0.4;
        const r = 9 + 4 * Math.sin(this.t * 1.7 + i * 2.1);
        g.fillEllipse(x + Math.cos(ang) * 13, y + 19 + Math.sin(ang) * 3.5, r * 1.6, r * 0.55);
      }
    } else {
      // A clean ring of light on the floor.
      g.lineStyle(1.4, this.tint(ALK.blueLit), 0.4 * a);
      g.strokeEllipse(x, y + 20, 44 + Math.sin(this.t * 3) * 2, 12);
    }
    if (this.buff > 0) {
      const c = this.tint(this.mode === 'anarchy' || acid ? ALK.red : ALK.blue);
      g.lineStyle(2, c, 0.35 * this.buff * a);
      g.strokeCircle(x, y, 25 + Math.sin(this.t * 6) * 2);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    if (this.form === 'basic') {
      // Bleach: a near-white orb, cool grey in the shadow, a blue rim low down.
      g.fillStyle(col(ALK.whiteDark), alpha);
      g.fillCircle(x, y, 17.6);
      g.fillStyle(col(ALK.whiteShade), alpha);
      g.fillCircle(x - 0.4, y - 0.6, 16.4);
      g.fillStyle(col(ALK.white), alpha);
      g.fillCircle(x - 1.2, y - 1.6, 14.2);
      g.fillStyle(0xffffff, alpha);
      g.fillEllipse(x - 4.5, y - 7.5, 13, 8);
      g.lineStyle(1.6, col(ALK.blue), 0.7 * alpha);
      g.beginPath();
      g.arc(x, y, 16.6, Math.PI * 0.18, Math.PI * 0.82);
      g.strokePath();
      // Clean bubbles rising off the shoulder.
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.55 + i / 3) % 1;
        g.lineStyle(1, col(ALK.blueLit), (1 - k) * 0.75 * alpha);
        g.strokeCircle(x - 12 + i * 4 + Math.sin(t * 2 + i) * 1.5, y - 6 - k * 16, 1.4 + i * 0.5);
      }
      if (this.mode === 'dictator') {
        // The dictator's greatcoat: a high collar, gold epaulettes, a row of medals.
        g.fillStyle(col(ALK.whiteShade), alpha);
        g.fillRoundedRect(x - 12, y + 3, 24, 13, 4);
        g.fillStyle(col(ALK.blueDeep), alpha);
        g.fillTriangle(x - 3, y + 3, x + 3, y + 3, x, y + 12);
        for (const sx of [-1, 1]) {
          g.fillStyle(col(ALK.gold), alpha);
          g.fillEllipse(x + sx * 13, y + 3, 9, 5);
          g.lineStyle(1, col(0x9a7420), alpha);
          for (let i = -1; i <= 1; i++) g.lineBetween(x + sx * 13 + i * 2.4, y + 4, x + sx * 13 + i * 2.4, y + 8);
        }
        const medals = [ALK.red, ALK.gold, ALK.blue];
        medals.forEach((m, i) => {
          g.fillStyle(col(m), alpha);
          g.fillRect(x + 5 + i * 2.6, y + 6, 2, 3);
          g.fillStyle(col(ALK.gold), alpha);
          g.fillCircle(x + 6 + i * 2.6, y + 10.4, 1.1);
        });
      }
    } else {
      // Acid: a green orb, darker blotches eating at it, a bright wet highlight.
      g.fillStyle(col(ALK.acidDark), alpha);
      g.fillCircle(x, y, 17.6);
      g.fillStyle(col(ALK.acid), alpha);
      g.fillCircle(x - 0.4, y - 0.6, 16.2);
      g.fillStyle(col(ALK.green), alpha);
      g.fillCircle(x - 1.4, y - 1.8, 13.4);
      g.fillStyle(col(ALK.acidDark), 0.55 * alpha);
      g.fillEllipse(x + 7, y + 8, 9, 6);
      g.fillEllipse(x - 9, y + 4, 6, 8);
      g.fillEllipse(x + 2, y - 11, 7, 4);
      g.fillStyle(col(ALK.greenLit), 0.85 * alpha);
      g.fillEllipse(x - 5, y - 8, 11, 6);
      // Drips running off the underside.
      for (let i = 0; i < 4; i++) {
        const k = (t * 0.7 + i * 0.27) % 1;
        const dx = x - 10 + i * 6.6;
        g.fillStyle(col(ALK.acid), alpha);
        g.fillRoundedRect(dx - 1.6, y + 13, 3.2, 3 + k * 5, 1.5);
        g.fillStyle(col(ALK.green), (1 - k) * alpha);
        g.fillCircle(dx, y + 17 + k * 9, 1.7 * (1 - k * 0.5));
      }
      // Bubbles bursting on the skin.
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.9 + i * 0.37) % 1;
        g.lineStyle(1, col(ALK.greenLit), (1 - k) * 0.9 * alpha);
        g.strokeCircle(x + 9 - i * 8, y - 2 + i * 3 - k * 4, 1 + k * 2.4);
      }
      if (this.mode === 'anarchy') {
        // The anarchist's black bandana over the mouth, knotted at the side.
        g.fillStyle(col(ALK.blackDark), alpha);
        g.fillRoundedRect(x - 15, y + 3, 30, 10, 4);
        g.fillTriangle(x - 8, y + 12, x + 8, y + 12, x, y + 18);
        g.fillTriangle(x + 14, y + 5, x + 21, y + 2, x + 19, y + 9);
        g.fillStyle(col(ALK.red), 0.9 * alpha);
        g.fillRect(x - 15, y + 6, 30, 1.4);
      }
    }
    if (this.swap > 0) {
      // Form swap: the old colour bursts off as a ring of droplets.
      const k = 1 - this.swap;
      const c = col(this.form === 'acid' ? ALK.white : ALK.green);
      g.lineStyle(3 * this.swap, c, this.swap * alpha);
      g.strokeCircle(x, y, 18 + k * 26);
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * TAU + 0.3;
        g.fillStyle(c, this.swap * alpha);
        g.fillCircle(x + Math.cos(ang) * (16 + k * 34), y + Math.sin(ang) * (16 + k * 34), 2.6 * this.swap);
      }
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    const look = this.facing;
    // The marked eye: the right one, wherever it is looking.
    const ex = x + 7.2 + Math.cos(look) * 2.4;
    const ey = y - 4 + Math.sin(look) * 2 + Math.sin(t * 2.6) * 1.1;
    if (this.form === 'basic') {
      // A large white square over the eye: hard-edged, blue-framed, a clean glint.
      g.fillStyle(col(ALK.blueDeep), 0.35 * alpha);
      g.fillRect(ex - 6.4, ey - 5.4, 14, 14);
      g.fillStyle(0xffffff, alpha);
      g.fillRect(ex - 7, ey - 7, 14, 14);
      g.lineStyle(1.3, col(ALK.blue), alpha);
      g.strokeRect(ex - 7, ey - 7, 14, 14);
      g.fillStyle(col(ALK.blueLit), 0.55 * alpha);
      g.fillRect(ex - 5, ey - 5, 4, 1.6);
      g.fillRect(ex - 5, ey - 5, 1.6, 4);
    } else {
      // A black dripping circle over the eye.
      g.fillStyle(col(ALK.blackDark), alpha);
      g.fillCircle(ex, ey, 7.4);
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.6 + i * 0.33) % 1;
        const dx = ex - 4.2 + i * 4.2;
        const len = 4 + (i === 1 ? 7 : 4) * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 2));
        g.fillRoundedRect(dx - 1.5, ey + 3, 3, len, 1.5);
        g.fillCircle(dx, ey + 3 + len + k * 6, 1.5 * (1 - k));
      }
      g.fillStyle(col(this.mode === 'anarchy' ? ALK.red : ALK.green), (0.55 + 0.3 * Math.sin(t * 5)) * alpha);
      g.fillCircle(ex + Math.cos(look) * 1.6, ey + Math.sin(look) * 1.4, 1.9);
      g.lineStyle(1, col(ALK.blackLit), 0.8 * alpha);
      g.beginPath();
      g.arc(ex, ey, 6.2, Math.PI * 1.1, Math.PI * 1.7);
      g.strokePath();
    }

    if (this.mode === 'dictator') {
      // Peaked cap: white crown, blue band, a gold eagle badge, a black visor.
      g.fillStyle(col(ALK.whiteDark), alpha);
      g.fillEllipse(x, y - 17, 37, 13);
      g.fillStyle(col(ALK.white), alpha);
      g.fillEllipse(x, y - 19.5, 34, 12);
      g.fillStyle(col(ALK.blueDeep), alpha);
      g.fillRoundedRect(x - 15, y - 16.5, 30, 5, 2);
      g.fillStyle(col(ALK.blackDark), alpha);
      g.fillEllipse(x, y - 11, 26, 5);
      g.fillStyle(col(ALK.gold), alpha);
      g.fillTriangle(x - 5, y - 18, x + 5, y - 18, x, y - 13.5);
      g.fillCircle(x, y - 19, 2.2);
      // The walkie-talkie in the left hand, antenna up.
      const h = this.handPos(0);
      g.fillStyle(col(ALK.blackDark), alpha);
      g.fillRoundedRect(h.x - 3.4, h.y - 9, 6.8, 13, 1.6);
      g.fillStyle(col(ALK.blackLit), alpha);
      g.fillRect(h.x - 2.2, h.y - 7, 4.4, 3.4);
      g.lineStyle(1.3, col(ALK.steel), alpha);
      g.lineBetween(h.x + 2, h.y - 9, h.x + 2, h.y - 19);
      g.fillStyle(col(ALK.red), (Math.floor(t * 4) % 2 ? 1 : 0.25) * alpha);
      g.fillCircle(h.x - 1.6, h.y + 1.4, 1.1);
    } else if (this.mode === 'anarchy') {
      // A spiked mohawk in acid green, tipped red.
      for (let i = 0; i < 5; i++) {
        const sx = x - 8 + i * 4;
        const hgt = 9 + (i === 2 ? 5 : i % 2 ? 3 : 0) + Math.sin(t * 7 + i) * 0.8;
        g.fillStyle(col(ALK.greenDeep), alpha);
        g.fillTriangle(sx - 2.6, y - 14, sx + 2.6, y - 14, sx, y - 14 - hgt);
        g.fillStyle(col(ALK.red), alpha);
        g.fillTriangle(sx - 1, y - 14 - hgt * 0.6, sx + 1, y - 14 - hgt * 0.6, sx, y - 14 - hgt);
      }
    }

    if (this.hammering) {
      const h = this.handPos(1);
      drawHammer(g, col, h.x, h.y, Math.sin(t * 14) * 0.9 - 0.6, alpha, this.form);
    }
  }
}

/** A builder's hammer gripped at (x, y), swung to `ang` (0 = upright). */
export function drawHammer(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, ang: number, alpha: number, form: AlkForm): void {
  const a = ang - Math.PI / 2;
  g.fillStyle(col(ALK.woodDark), alpha);
  quad(g, x, y, a, -3, 15, -1.3, 1.3);
  g.fillStyle(col(form === 'acid' ? ALK.blackLit : ALK.steel), alpha);
  quad(g, x, y, a, 12, 19, -6, 6);
  g.fillStyle(col(form === 'acid' ? ALK.green : ALK.blue), alpha);
  quad(g, x, y, a, 14.5, 16.5, -6, 6);
}

// ── Land ─────────────────────────────────────────────────────────────────────

/** A claimed cell: white under Basic rule, black under Acid; `k` 0–1 is the claim washing in. */
export function drawLandTile(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, cell: number, form: AlkForm, k: number, t: number, edges: number): void {
  const p = PAL[form];
  const s = cell * (0.4 + 0.6 * k);
  g.fillStyle(col(form === 'basic' ? 0xffffff : ALK.blackDark), (form === 'basic' ? 0.52 : 0.5) * k);
  g.fillRect(x - s / 2, y - s / 2, s, s);
  // A faint tile seam and a corner stud, so held ground reads as paved.
  g.fillStyle(col(form === 'basic' ? ALK.blueLit : ALK.greenDeep), 0.22 * k);
  g.fillRect(x - cell / 2, y - cell / 2, cell, 1);
  g.fillRect(x - cell / 2, y - cell / 2, 1, cell);
  g.fillRect(x - 1.5, y - 1.5, 3, 3);
  // The border only where the territory ends.
  g.lineStyle(1.6, col(p.acc), (0.55 + 0.2 * Math.sin(t * 2 + x * 0.02 + y * 0.03)) * k);
  const h = cell / 2;
  if (edges & 1) g.lineBetween(x - h, y - h, x + h, y - h);
  if (edges & 2) g.lineBetween(x + h, y - h, x + h, y + h);
  if (edges & 4) g.lineBetween(x - h, y + h, x + h, y + h);
  if (edges & 8) g.lineBetween(x - h, y - h, x - h, y + h);
  if (k < 1) {
    g.lineStyle(2, col(p.accLit), 1 - k);
    g.strokeRect(x - s / 2, y - s / 2, s, s);
  }
}

/** The ghost of a building about to be placed, and the cell it will take. */
export function drawPlacementGhost(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, cell: number, form: AlkForm, ok: boolean, t: number): void {
  const c = col(ok ? PAL[form].acc : ALK.red);
  const h = cell / 2;
  g.lineStyle(1.5, c, 0.5 + 0.25 * Math.sin(t * 6));
  const n = 5;
  for (const [ax, ay, bx, by] of [[-h, -h, h, -h], [h, -h, h, h], [h, h, -h, h], [-h, h, -h, -h]] as const) {
    for (let i = 0; i < n; i += 2) {
      g.lineBetween(x + ax + ((bx - ax) * i) / n, y + ay + ((by - ay) * i) / n, x + ax + ((bx - ax) * (i + 1)) / n, y + ay + ((by - ay) * (i + 1)) / n);
    }
  }
  g.fillStyle(c, 0.1);
  g.fillRect(x - h, y - h, cell, cell);
}

// ── Buildings ────────────────────────────────────────────────────────────────

export interface AlkBuildingView {
  kind: AlkBuildingKind;
  x: number; y: number;
  look: AlkForm;
  hpFrac: number;
  /** 0–1: just hit. */
  hit: number;
  /** 0–1: rising out of the ground. */
  grow: number;
  /** 0–1: just upgraded. */
  up: number;
  /** 0–1: being hammered right now. */
  hammer: number;
  burning: boolean;
  /** Turret / gun facing, where the building has one. */
  aim: number;
  /** 0–1: muzzle flash. */
  fire: number;
  /** Forcefield only: 0–1 shield left. */
  shield: number;
  /** A pylon is feeding this building. */
  boosted: boolean;
  seed: number;
  t: number;
  alpha: number;
}

function flag(g: Phaser.GameObjects.Graphics, x: number, y: number, h: number, w: number, c: number, c2: number, t: number, alpha: number, pole: number): void {
  g.lineStyle(1.6, pole, alpha);
  g.lineBetween(x, y, x, y - h);
  const pts: Array<[number, number]> = [];
  const n = 6;
  for (let i = 0; i <= n; i++) pts.push([x + (w * i) / n, y - h + Math.sin(t * 5 + i * 0.9) * 1.6 * (i / n)]);
  for (let i = n; i >= 0; i--) pts.push([x + (w * i) / n, y - h + 9 + Math.sin(t * 5 + i * 0.9 + 0.5) * 1.6 * (i / n)]);
  g.fillStyle(c, alpha);
  poly(g, pts);
  g.fillStyle(c2, alpha);
  g.fillCircle(x + w * 0.45, y - h + 4.5 + Math.sin(t * 5 + 2.4) * 0.8, 2.3);
}

/** One building, standing in its cell (front view, footprint ±18). Ground layer `g`, things above heads on `ag`. */
export function drawBuilding(g: Phaser.GameObjects.Graphics, ag: Phaser.GameObjects.Graphics, col: AlkColorFn, v: AlkBuildingView): void {
  const p = PAL[v.look];
  const t = v.t;
  const a = v.alpha;
  const k = v.grow;
  const x = v.x + (v.hit > 0 ? (rnd(Math.floor(t * 40), 1) - 0.5) * 3 * v.hit : 0);
  const base = v.y + 15;
  /** Height scale while rising. */
  const hs = 0.25 + 0.75 * k;
  const wall = col(p.wall), lit = col(p.lit), shade = col(p.shade), dark = col(p.dark), acc = col(p.acc), accLit = col(p.accLit);

  g.fillStyle(0x000000, 0.3 * a);
  g.fillEllipse(v.x, base + 1, 40, 9);
  if (v.boosted) {
    g.lineStyle(1.4, acc, (0.4 + 0.3 * Math.sin(t * 6)) * a);
    g.strokeEllipse(v.x, base + 1, 42, 11);
  }

  /** A box of `w`×`h` standing on the base line, lit from the top-left. */
  const box = (w: number, h: number, ox = 0, c = wall): number => {
    const hh = h * hs;
    g.fillStyle(dark, a);
    g.fillRect(x + ox - w / 2, base - hh, w, hh);
    g.fillStyle(c, a);
    g.fillRect(x + ox - w / 2, base - hh, w - 2.5, hh - 1.5);
    g.fillStyle(shade, a);
    g.fillRect(x + ox - w / 2, base - hh * 0.38, w - 2.5, hh * 0.38 - 1.5);
    g.fillStyle(lit, 0.8 * a);
    g.fillRect(x + ox - w / 2, base - hh, w - 2.5, 1.6);
    return base - hh;
  };
  const glowDot = (dx: number, dy: number, r: number, c = acc): void => {
    g.fillStyle(c, (0.3 + 0.2 * Math.sin(t * 5 + dx)) * a);
    g.fillCircle(x + dx, dy, r * 2);
    g.fillStyle(c, a);
    g.fillCircle(x + dx, dy, r);
  };

  switch (v.kind) {
    case 'factory': {
      const top = box(32, 20);
      // Saw-tooth roof and a smoking stack.
      for (let i = 0; i < 3; i++) {
        g.fillStyle(dark, a);
        g.fillTriangle(x - 16 + i * 10.6, top, x - 5.4 + i * 10.6, top, x - 16 + i * 10.6, top - 7 * hs);
        g.fillStyle(accLit, 0.8 * a);
        g.fillTriangle(x - 15 + i * 10.6, top - 0.5, x - 8 + i * 10.6, top - 0.5, x - 15 + i * 10.6, top - 5 * hs);
      }
      g.fillStyle(dark, a);
      g.fillRect(x + 9, top - 15 * hs, 5.5, 15 * hs);
      g.fillStyle(acc, a);
      g.fillRect(x + 9, top - 12 * hs, 5.5, 2);
      for (let i = 0; i < 3; i++) {
        const q = (t * 0.6 + i / 3) % 1;
        g.fillStyle(col(v.look === 'basic' ? 0xffffff : ALK.green), (1 - q) * 0.55 * a * k);
        g.fillCircle(x + 11.8 + Math.sin(t + i * 2) * 3 * q, top - 15 * hs - q * 16, 2.4 + q * 4);
      }
      g.fillStyle(acc, a);
      g.fillRect(x - 12, base - 9 * hs, 7, 9 * hs);
      glowDot(3, base - 11 * hs, 1.6, accLit);
      break;
    }
    case 'hospital': {
      const top = box(32, 24);
      g.fillStyle(lit, a);
      g.fillRect(x - 17, top - 2.5, 34, 3);
      // The cross.
      g.fillStyle(acc, a);
      g.fillRect(x - 2.6, top + 4 * hs, 5.2, 13 * hs);
      g.fillRect(x - 6.5, top + 7.9 * hs, 13, 5.2 * hs);
      g.fillStyle(accLit, 0.6 * a);
      g.fillRect(x - 13, base - 7, 5, 7 * hs);
      g.fillRect(x + 8, base - 7, 5, 7 * hs);
      // A slow heartbeat ring.
      const q = (t * 0.5) % 1;
      g.lineStyle(1.4, acc, (1 - q) * 0.5 * a * k);
      g.strokeEllipse(v.x, base, 40 + q * 60, 10 + q * 16);
      break;
    }
    case 'training': {
      // An assault course: a fence, a wall to climb, a straw target.
      g.fillStyle(dark, a);
      g.fillRect(x - 17, base - 3, 34, 3);
      for (let i = 0; i < 5; i++) {
        g.fillStyle(wall, a);
        g.fillRect(x - 17 + i * 8, base - 11 * hs, 2.2, 11 * hs);
      }
      g.lineStyle(1.2, acc, a);
      g.lineBetween(x - 17, base - 8 * hs, x + 17, base - 8 * hs);
      box(9, 20, -9);
      g.fillStyle(acc, a);
      for (let i = 0; i < 3; i++) g.fillRect(x - 12.5, base - 17 * hs + i * 5, 6, 1.3);
      g.fillStyle(col(ALK.wood), a);
      g.fillRect(x + 8, base - 16 * hs, 2, 16 * hs);
      g.fillStyle(col(0xe8d9a0), a);
      g.fillCircle(x + 9, base - 18 * hs, 6);
      g.lineStyle(1.3, col(ALK.red), a);
      g.strokeCircle(x + 9, base - 18 * hs, 4);
      g.fillStyle(col(ALK.red), a);
      g.fillCircle(x + 9, base - 18 * hs, 1.6);
      break;
    }
    case 'barracks': {
      const top = box(34, 14);
      // Arched tin roof.
      g.fillStyle(dark, a);
      g.fillEllipse(x, top, 36, 16 * hs);
      g.fillStyle(wall, a);
      g.fillEllipse(x - 1, top - 1, 32, 12 * hs);
      g.lineStyle(1, shade, a);
      for (let i = -2; i <= 2; i++) g.lineBetween(x + i * 6, top - 6 * hs, x + i * 6, top + 1);
      g.fillStyle(col(ALK.blackDark), a);
      g.fillRoundedRect(x - 4, base - 10 * hs, 8, 10 * hs, 2);
      glowDot(-11, base - 7 * hs, 1.5);
      glowDot(11, base - 7 * hs, 1.5);
      break;
    }
    case 'battlebase': {
      const top = box(34, 19);
      // Battlements.
      for (let i = 0; i < 4; i++) {
        g.fillStyle(wall, a);
        g.fillRect(x - 17 + i * 9.4, top - 5 * hs, 6, 5 * hs);
        g.fillStyle(lit, 0.7 * a);
        g.fillRect(x - 17 + i * 9.4, top - 5 * hs, 6, 1.3);
      }
      g.fillStyle(col(ALK.blackDark), a);
      g.fillRect(x - 5, base - 11 * hs, 10, 11 * hs);
      g.fillStyle(acc, a);
      g.fillRect(x - 15, base - 13 * hs, 6, 2);
      g.fillRect(x + 9, base - 13 * hs, 6, 2);
      if (k > 0.6) flag(ag, x + 12, top - 4, 30 * k, 17, acc, col(ALK.blackDark), t, a, dark);
      break;
    }
    case 'security': {
      const top = box(26, 22);
      box(12, 34, 8);
      // A radar dish turning on the tower, a searchlight, the star flag.
      const sw = Math.sin(t * 1.6);
      g.fillStyle(lit, a);
      g.fillEllipse(x + 8, base - 37 * hs, 12 * Math.abs(sw) + 3, 8);
      g.lineStyle(1.2, acc, a);
      g.lineBetween(x + 8, base - 37 * hs, x + 8 + sw * 6, base - 42 * hs);
      g.fillStyle(acc, a);
      for (let i = 0; i < 3; i++) g.fillRect(x - 10 + i * 6.5, top + 5 * hs, 3.6, 4.4);
      g.fillStyle(col(ALK.blackDark), a);
      g.fillRect(x - 9, base - 8 * hs, 7, 8 * hs);
      g.fillStyle(accLit, 0.1 * a * k);
      g.fillTriangle(x + 8, base - 30 * hs, x - 30 + sw * 30, base + 6, x - 6 + sw * 30, base + 8);
      if (k > 0.6) flag(ag, x - 11, top, 26 * k, 15, acc, col(ALK.gold), t, a, dark);
      break;
    }
    case 'forcefield': {
      // An emitter: a pedestal, three prongs, a ball of light held between them.
      box(18, 8);
      for (const sx of [-1, 0, 1]) {
        g.fillStyle(dark, a);
        g.fillTriangle(x + sx * 7 - 2, base - 8 * hs, x + sx * 7 + 2, base - 8 * hs, x + sx * 4, base - 22 * hs);
      }
      const on = v.shield > 0;
      const pulse = 4.6 + Math.sin(t * 6) * 0.8;
      g.fillStyle(acc, (on ? 0.35 : 0.1) * a);
      g.fillCircle(x, base - 24 * hs, pulse * 2);
      g.fillStyle(on ? accLit : dark, a);
      g.fillCircle(x, base - 24 * hs, pulse);
      g.fillStyle(0xffffff, (on ? 0.9 : 0.2) * a);
      g.fillCircle(x - 1.2, base - 25.2 * hs, 1.6);
      break;
    }
    case 'pylon': {
      box(14, 7);
      // A tall lattice mast, three rings climbing it.
      g.lineStyle(2, wall, a);
      g.lineBetween(x - 6, base - 7 * hs, x - 1.5, base - 38 * hs);
      g.lineBetween(x + 6, base - 7 * hs, x + 1.5, base - 38 * hs);
      g.lineStyle(1, shade, a);
      for (let i = 0; i < 5; i++) {
        const y0 = base - (9 + i * 6) * hs;
        const w0 = 5.4 - i * 0.8;
        g.lineBetween(x - w0, y0, x + w0 - 0.9, y0 - 6 * hs);
        g.lineBetween(x + w0, y0, x - w0 + 0.9, y0 - 6 * hs);
      }
      for (let i = 0; i < 3; i++) {
        const q = (t * 0.8 + i / 3) % 1;
        g.lineStyle(1.6, acc, (1 - q) * a * k);
        g.strokeEllipse(x, base - (10 + q * 28) * hs, 22 - q * 12, 6 - q * 3);
      }
      g.fillStyle(acc, 0.4 * a);
      g.fillCircle(x, base - 40 * hs, 7 + Math.sin(t * 7) * 1.2);
      g.fillStyle(accLit, a);
      g.fillCircle(x, base - 40 * hs, 3.6);
      break;
    }
    case 'hangar': {
      // A helipad with an arched hangar behind it.
      g.fillStyle(dark, a);
      g.fillEllipse(x, base - 13 * hs, 36, 30 * hs);
      g.fillStyle(wall, a);
      g.fillEllipse(x - 1, base - 14 * hs, 32, 26 * hs);
      g.fillStyle(col(ALK.blackDark), a);
      g.fillEllipse(x, base - 9 * hs, 22, 18 * hs);
      g.fillStyle(dark, a);
      g.fillRect(x - 18, base - 2, 36, 4);
      g.lineStyle(1.4, acc, a);
      g.strokeEllipse(x, base - 1, 28, 7);
      g.fillStyle(acc, a);
      g.fillRect(x - 4, base - 2.6, 1.6, 4);
      g.fillRect(x + 2.4, base - 2.6, 1.6, 4);
      g.fillRect(x - 4, base - 1.2, 8, 1.4);
      glowDot(-14, base - 5, 1.3, col(ALK.red));
      glowDot(14, base - 5, 1.3, col(ALK.red));
      break;
    }
    case 'rocket':
    case 'battery': {
      const batt = v.kind === 'battery';
      box(batt ? 30 : 20, 9);
      g.fillStyle(dark, a);
      g.fillCircle(x, base - 11 * hs, batt ? 7 : 5.5);
      // The launcher on its pivot, tubes pointed at the aim.
      const px = x;
      const py = base - 13 * hs;
      const ang = v.aim;
      const tubes = batt ? [-6.6, -2.2, 2.2, 6.6] : [0];
      for (const off of tubes) {
        g.fillStyle(wall, a);
        quad(g, px, py, ang, -6, 14, off - 2, off + 2);
        g.fillStyle(acc, a);
        quad(g, px, py, ang, 9, 11, off - 2, off + 2);
        g.fillStyle(col(ALK.red), a);
        const [tx, ty] = rot(px, py, ang, 15.5, off);
        g.fillCircle(tx, ty, 1.9);
      }
      g.fillStyle(shade, a);
      quad(g, px, py, ang, -8, -4, batt ? -9 : -4, batt ? 9 : 4);
      if (v.fire > 0) {
        const [fx, fy] = rot(px, py, ang, -10, 0);
        g.fillStyle(col(ALK.fireHot), v.fire * a);
        g.fillCircle(fx, fy, 6 * v.fire + 2);
      }
      break;
    }
    case 'barricade': {
      // A slab of wall: three concrete blocks, hazard stripes.
      for (let i = 0; i < 3; i++) {
        const bx = -12.4 + i * 12.4;
        const top = box(11.6, 22, bx);
        g.fillStyle(acc, a);
        g.fillRect(x + bx - 5.8, top + 4 * hs, 9, 2.2);
        g.fillStyle(dark, 0.6 * a);
        g.fillRect(x + bx - 3, top + 11 * hs, 4, 1.2);
      }
      break;
    }
    case 'perimeter': {
      for (let i = 0; i < 3; i++) box(11.8, 25, -12.4 + i * 12.4);
      // Razor wire along the top, a lamp post at each end.
      g.lineStyle(1, shade, a);
      for (let i = 0; i < 8; i++) g.strokeCircle(x - 15.5 + i * 4.4, base - 27 * hs, 2.6);
      for (const sx of [-1, 1]) {
        g.fillStyle(dark, a);
        g.fillRect(x + sx * 17 - 1, base - 33 * hs, 2, 33 * hs);
        glowDot(sx * 17, base - 34 * hs, 2, accLit);
      }
      g.fillStyle(acc, a);
      g.fillRect(x - 17, base - 13 * hs, 34, 2.4);
      break;
    }
    case 'standpoint': {
      for (let i = 0; i < 3; i++) box(11.8, 21, -12.4 + i * 12.4);
      // Sandbags on top, two gunmen behind them.
      for (let i = 0; i < 5; i++) {
        g.fillStyle(col(ALK.oliveDark), a);
        g.fillEllipse(x - 14 + i * 7, base - 22.5 * hs, 8.4, 5);
        g.fillStyle(col(ALK.olive), a);
        g.fillEllipse(x - 14.4 + i * 7, base - 23.2 * hs, 7, 3.6);
      }
      for (const sx of [-1, 1]) {
        const gx = x + sx * 8;
        const gy = base - 29 * hs;
        drawCritterOrb(g, gx, gy, 5, col(ALK.acid), a);
        g.fillStyle(col(ALK.blackDark), a);
        g.slice(gx, gy - 1, 5.6, Math.PI, TAU, false);
        g.fillPath();
        drawCritterEyes(g, gx, gy + 0.6, 5, v.aim, a);
        g.fillStyle(col(ALK.blackDark), a);
        quad(g, gx, gy + 2.5, v.aim, 2, 12, -1, 1);
        if (v.fire > 0) {
          const [fx, fy] = rot(gx, gy + 2.5, v.aim, 14, 0);
          g.fillStyle(col(ALK.fireHot), v.fire * a);
          g.fillCircle(fx, fy, 3.4);
        }
      }
      g.fillStyle(acc, a);
      g.fillRect(x - 17, base - 11 * hs, 34, 2.2);
      break;
    }
    case 'fort': {
      // Cheval de frise: a log with sharpened stakes crossed through it.
      g.fillStyle(col(ALK.woodDark), a);
      g.fillRoundedRect(x - 18, base - 9 * hs, 36, 6, 3);
      g.fillStyle(col(ALK.wood), a);
      g.fillRoundedRect(x - 18, base - 9.6 * hs, 36, 3.6, 2);
      for (let i = 0; i < 6; i++) {
        const sx = x - 15 + i * 6;
        const lean = i % 2 ? 0.5 : -0.5;
        const tipx = sx + lean * 12;
        const tipy = base - 26 * hs;
        g.fillStyle(col(i % 2 ? ALK.wood : ALK.woodDark), a);
        g.fillTriangle(sx - 2.2, base - 1, sx + 2.2, base - 1, tipx, tipy);
        g.fillStyle(acc, a);
        g.fillTriangle(tipx - lean * 2.4 - 1.2, tipy + 5 * hs, tipx - lean * 2.4 + 1.2, tipy + 5 * hs, tipx, tipy);
      }
      break;
    }
    case 'tank': {
      // Seen from above: treads, hull, turret and gun.
      const cx = x;
      const cy = v.y;
      const body = v.aim;
      const hull = (c: number, u0: number, u1: number, v0: number, v1: number): void => { g.fillStyle(c, a); quad(g, cx, cy, body, u0 * k, u1 * k, v0 * k, v1 * k); };
      hull(col(ALK.blackDark), -17, 17, -14, -8);
      hull(col(ALK.blackDark), -17, 17, 8, 14);
      for (let i = 0; i < 6; i++) {
        const u = -15 + ((i * 6 + t * 14) % 32);
        hull(col(ALK.steelDark), u, u + 2, -14, -8);
        hull(col(ALK.steelDark), u, u + 2, 8, 14);
      }
      hull(dark, -15, 15, -9, 9);
      hull(wall, -14, 13, -8, 7);
      hull(acc, 8, 10, -8, 7);
      g.fillStyle(dark, a);
      g.fillCircle(cx, cy, 8 * k);
      g.fillStyle(shade, a);
      g.fillCircle(cx - 0.6, cy - 0.6, 6.6 * k);
      g.fillStyle(dark, a);
      quad(g, cx, cy, body, 4, 24 * k, -1.8, 1.8);
      g.fillStyle(acc, a);
      quad(g, cx, cy, body, 20 * k, 24 * k, -2.4, 2.4);
      if (v.fire > 0) {
        const [fx, fy] = rot(cx, cy, body, 27, 0);
        g.fillStyle(col(ALK.fireHot), v.fire * a);
        g.fillCircle(fx, fy, 7 * v.fire + 2);
      }
      break;
    }
  }

  if (v.up > 0) {
    // Just upgraded: a column of light and a ring of sparks.
    ag.fillStyle(accLit, 0.35 * v.up * a);
    ag.fillRect(v.x - 16, v.y - 60, 32, 76);
    ag.lineStyle(2.4, accLit, v.up * a);
    ag.strokeEllipse(v.x, base, 40 + (1 - v.up) * 50, 10 + (1 - v.up) * 14);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * TAU;
      ag.fillStyle(0xffffff, v.up * a);
      ag.fillCircle(v.x + Math.cos(ang) * (18 + (1 - v.up) * 22), v.y + Math.sin(ang) * (10 + (1 - v.up) * 12) - (1 - v.up) * 14, 1.8);
    }
  }
  if (v.hammer > 0) {
    // Under the hammer: the hammer itself, sparks off the roof, a progress arc.
    const hx = v.x + 10;
    const hy = v.y - 22;
    drawHammer(ag, col, hx, hy, Math.sin(t * 15) * 0.9 - 0.5, a, v.look);
    for (let i = 0; i < 4; i++) {
      const q = (t * 3 + i / 4) % 1;
      const ang = rnd(v.seed + Math.floor(t * 3 + i / 4), i) * TAU;
      ag.fillStyle(col(ALK.fireHot), (1 - q) * a);
      ag.fillCircle(v.x + Math.cos(ang) * q * 16, v.y - 14 + Math.sin(ang) * q * 10, 1.6);
    }
    ag.lineStyle(3, 0x000000, 0.5 * a);
    ag.beginPath();
    ag.arc(v.x, v.y - 34, 7, 0, TAU);
    ag.strokePath();
    ag.lineStyle(3, accLit, a);
    ag.beginPath();
    ag.arc(v.x, v.y - 34, 7, -Math.PI / 2, -Math.PI / 2 + TAU * v.hammer);
    ag.strokePath();
  }
  if (v.burning) drawFire(ag, col, v.x, v.y - 4, 17, t, v.seed, a);
  if (v.hpFrac < 0.999 && v.hpFrac > 0) {
    const w = 30;
    g.fillStyle(0x000000, 0.6 * a);
    g.fillRect(v.x - w / 2 - 1, base + 5, w + 2, 4.5);
    g.fillStyle(v.hpFrac < 0.35 ? col(ALK.red) : acc, a);
    g.fillRect(v.x - w / 2, base + 6, w * v.hpFrac, 2.5);
  }
  if (v.hit > 0) {
    g.fillStyle(0xffffff, 0.35 * v.hit * a);
    g.fillRect(v.x - 17, v.y - 20, 34, 36);
  }
}

/** The forcefield's dome over its 3×3 block, drawn on the air layer. */
export function drawForcefieldDome(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, half: number, frac: number, hit: number, t: number): void {
  const c = col(ALK.blue);
  g.fillStyle(c, 0.06 + 0.08 * hit);
  g.fillRoundedRect(x - half, y - half, half * 2, half * 2, 14);
  g.lineStyle(1.6 + hit * 2, col(ALK.blueLit), (0.3 + 0.5 * hit) * (0.4 + 0.6 * frac));
  g.strokeRoundedRect(x - half, y - half, half * 2, half * 2, 14);
  // Hexes drifting across the skin.
  for (let i = 0; i < 6; i++) {
    const hx = x - half + rnd(i, 3) * half * 2;
    const hy = y - half + ((rnd(i, 7) + t * 0.08) % 1) * half * 2;
    g.lineStyle(1, col(ALK.blueLit), 0.22 * frac);
    g.beginPath();
    for (let j = 0; j <= 6; j++) {
      const ang = (j / 6) * TAU;
      const px = hx + Math.cos(ang) * 6;
      const py = hy + Math.sin(ang) * 6;
      if (j === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokePath();
  }
  // Shield strength along the top edge.
  g.fillStyle(0x000000, 0.4);
  g.fillRect(x - 22, y - half - 6, 44, 3.5);
  g.fillStyle(col(ALK.blueLit), 0.9);
  g.fillRect(x - 22, y - half - 6, 44 * frac, 3.5);
}

/** A beam from a pylon to something it feeds. */
export function drawPylonLink(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x0: number, y0: number, x1: number, y1: number, t: number): void {
  g.lineStyle(1.2, col(ALK.blueLit), 0.3 + 0.2 * Math.sin(t * 8));
  g.lineBetween(x0, y0, x1, y1);
  const q = (t * 1.4) % 1;
  g.fillStyle(col(ALK.blueLit), 0.9);
  g.fillCircle(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, 2);
}

// ── Aircraft ─────────────────────────────────────────────────────────────────

/** A helicopter seen from above, nose along `ang`. `look` picks hangar black/green or dictator white/blue. */
export function drawHeli(g: Phaser.GameObjects.Graphics, shadow: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, ang: number, s: number, look: AlkForm, fire: number, t: number, alpha: number): void {
  const p = PAL[look];
  shadow.fillStyle(0x000000, 0.22 * alpha);
  shadow.fillEllipse(x + 8, y + 30 * s, 40 * s, 14 * s);
  const q = (c: number, u0: number, u1: number, v0: number, v1: number): void => { g.fillStyle(c, alpha); quad(g, x, y, ang, u0 * s, u1 * s, v0 * s, v1 * s); };
  // Tail boom and rotor.
  q(col(p.dark), -30, -8, -1.8, 1.8);
  q(col(p.acc), -30, -26, -6, 6);
  // Skids.
  q(col(p.dark), -8, 12, -10, -8.6);
  q(col(p.dark), -8, 12, 8.6, 10);
  // Fuselage and canopy.
  g.fillStyle(col(p.dark), alpha);
  const [bx, by] = rot(x, y, ang, 0, 0);
  g.fillCircle(bx, by, 10 * s);
  q(col(p.wall), -10, 10, -7, 7);
  const [nx, ny] = rot(x, y, ang, 10 * s, 0);
  g.fillStyle(col(p.wall), alpha);
  g.fillCircle(nx, ny, 7 * s);
  g.fillStyle(col(look === 'basic' ? 0x6fb0ff : 0x2a5a2a), alpha);
  g.fillCircle(nx + Math.cos(ang) * 1.5 * s, ny + Math.sin(ang) * 1.5 * s, 4.6 * s);
  q(col(p.acc), -6, -3, -7, 7);
  // Gun pods.
  q(col(ALK.blackDark), 2, 14, -9.6, -7.6);
  q(col(ALK.blackDark), 2, 14, 7.6, 9.6);
  if (fire > 0) {
    for (const off of [-8.6, 8.6]) {
      const [fx, fy] = rot(x, y, ang, 17 * s, off * s);
      g.fillStyle(col(ALK.fireHot), fire * alpha);
      g.fillCircle(fx, fy, 3.6 * s);
    }
  }
  // Main rotor: a blurred disc and two blades.
  g.fillStyle(0xffffff, 0.1 * alpha);
  g.fillCircle(bx, by, 26 * s);
  const ra = t * 38;
  g.lineStyle(2.2 * s, col(p.dark), 0.75 * alpha);
  for (const o of [0, Math.PI / 2]) {
    g.lineBetween(bx + Math.cos(ra + o) * 26 * s, by + Math.sin(ra + o) * 26 * s, bx - Math.cos(ra + o) * 26 * s, by - Math.sin(ra + o) * 26 * s);
  }
  const [tx, ty] = rot(x, y, ang, -28 * s, 0);
  g.lineStyle(1.4 * s, col(p.dark), 0.7 * alpha);
  g.lineBetween(tx + Math.cos(ra * 1.7) * 7 * s, ty + Math.sin(ra * 1.7) * 7 * s, tx - Math.cos(ra * 1.7) * 7 * s, ty - Math.sin(ra * 1.7) * 7 * s);
}

/** A plane seen from above, nose along `ang`: a `bomber` (wide, four engines) or an `interceptor` (swept delta). */
export function drawPlane(g: Phaser.GameObjects.Graphics, shadow: Phaser.GameObjects.Graphics, col: AlkColorFn, kind: 'bomber' | 'interceptor', x: number, y: number, ang: number, t: number, alpha: number): void {
  shadow.fillStyle(0x000000, 0.2 * alpha);
  shadow.fillEllipse(x + 10, y + 44, kind === 'bomber' ? 80 : 54, 18);
  const pt = (u: number, v: number): [number, number] => rot(x, y, ang, u, v);
  if (kind === 'bomber') {
    g.fillStyle(col(ALK.whiteDark), alpha);
    poly(g, [pt(4, -52), pt(14, -52), pt(22, 0), pt(14, 52), pt(4, 52), pt(-4, 0)]);
    g.fillStyle(col(ALK.white), alpha);
    poly(g, [pt(6, -50), pt(13, -50), pt(20, 0), pt(13, 50), pt(6, 50), pt(0, 0)]);
    poly(g, [pt(-34, -17), pt(-28, -17), pt(-24, 0), pt(-28, 17), pt(-34, 17)]);
    g.fillStyle(col(ALK.whiteShade), alpha);
    poly(g, [pt(-36, -4.5), pt(30, -5.5), pt(40, 0), pt(30, 5.5), pt(-36, 4.5)]);
    g.fillStyle(col(ALK.blue), alpha);
    poly(g, [pt(26, -4), pt(33, -3), pt(36, 0), pt(33, 3), pt(26, 4)]);
    for (const v of [-34, -18, 18, 34]) {
      g.fillStyle(col(ALK.blueDeep), alpha);
      poly(g, [pt(8, v - 3), pt(22, v - 3), pt(24, v), pt(22, v + 3), pt(8, v + 3)]);
      g.fillStyle(0xffffff, 0.3 * alpha);
      const [px, py] = pt(25, v);
      g.fillCircle(px, py, 6 + Math.sin(t * 40 + v) * 1);
    }
    g.fillStyle(col(ALK.blue), alpha);
    poly(g, [pt(8, -46), pt(12, -46), pt(13, -38), pt(8, -38)]);
    poly(g, [pt(8, 46), pt(12, 46), pt(13, 38), pt(8, 38)]);
  } else {
    g.fillStyle(col(ALK.whiteDark), alpha);
    poly(g, [pt(34, 0), pt(-22, -27), pt(-16, 0), pt(-22, 27)]);
    g.fillStyle(col(ALK.white), alpha);
    poly(g, [pt(32, 0), pt(-18, -23), pt(-13, 0), pt(-18, 23)]);
    g.fillStyle(col(ALK.blue), alpha);
    poly(g, [pt(-8, -18), pt(-18, -23), pt(-15, -12)]);
    poly(g, [pt(-8, 18), pt(-18, 23), pt(-15, 12)]);
    g.fillStyle(col(ALK.blueDeep), alpha);
    poly(g, [pt(22, 0), pt(8, -3.4), pt(2, 0), pt(8, 3.4)]);
    // Afterburner.
    const len = 22 + Math.sin(t * 50) * 5;
    g.fillStyle(col(ALK.blueLit), 0.8 * alpha);
    poly(g, [pt(-16, -4), pt(-16 - len, 0), pt(-16, 4)]);
    g.fillStyle(0xffffff, 0.9 * alpha);
    poly(g, [pt(-16, -2), pt(-16 - len * 0.5, 0), pt(-16, 2)]);
  }
}

// ── Troops ───────────────────────────────────────────────────────────────────

export interface AlkTroopView {
  x: number; y: number; facing: number;
  elite: boolean; trained: boolean; anarchy: boolean;
  hpFrac: number; hit: number; walkT: number; moving: boolean;
  /** 0–1: muzzle flash. */
  shot: number;
  alpha: number; t: number; seed: number;
}

function soldier(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, r: number, v: AlkTroopView, i: number, kind: 'rifle' | 'elite' | 'rocket' | 'mg'): void {
  const a = v.alpha;
  const step = v.moving ? Math.sin(v.walkT * 11 + i * 1.7) : 0;
  const body = kind === 'elite' ? ALK.black : v.trained ? ALK.acidDark : ALK.acid;
  // Ball feet.
  drawCritterBall(g, x - r * 0.5, y + r * 0.9 + step * 1.2, r * 0.36, col(ALK.blackDark), a);
  drawCritterBall(g, x + r * 0.5, y + r * 0.9 - step * 1.2, r * 0.36, col(ALK.blackDark), a);
  drawCritterOrb(g, x, y - Math.abs(step) * 0.8, r, col(body), a);
  const yy = y - Math.abs(step) * 0.8;
  // Helmet: a black dome, a green band (red for anarchy soldiers, gold trim when trained).
  g.fillStyle(col(kind === 'elite' ? ALK.steelDark : ALK.blackDark), a);
  g.slice(x, yy - r * 0.15, r * 1.08, Math.PI, TAU, false);
  g.fillPath();
  g.fillStyle(col(kind === 'rocket' || kind === 'mg' ? ALK.red : v.trained ? ALK.gold : ALK.green), a);
  g.fillRect(x - r * 1.05, yy - r * 0.3, r * 2.1, r * 0.28);
  drawCritterEyes(g, x, yy + r * 0.2, r, v.facing, a, kind === 'elite' ? { glow: col(ALK.green) } : {});
  drawCritterGlint(g, x, yy, r, a * 0.6);
  // Weapon.
  const gx = x + Math.cos(v.facing) * r * 0.5;
  const gy = yy + r * 0.45;
  const len = kind === 'rocket' ? r * 2.6 : kind === 'mg' ? r * 2.4 : r * 2.1 * (v.trained ? 1.2 : 1);
  g.fillStyle(col(ALK.blackDark), a);
  quad(g, gx, gy, v.facing, -r * 0.4, len, kind === 'rocket' ? -r * 0.36 : -r * 0.2, kind === 'rocket' ? r * 0.36 : r * 0.2);
  if (kind === 'rocket') {
    g.fillStyle(col(ALK.red), a);
    const [tx, ty] = rot(gx, gy, v.facing, len, 0);
    g.fillCircle(tx, ty, r * 0.36);
  }
  if (v.trained || kind === 'elite') {
    g.fillStyle(col(ALK.green), a);
    quad(g, gx, gy, v.facing, len * 0.55, len * 0.7, -r * 0.26, r * 0.26);
  }
  if (kind === 'elite') {
    // A riot shield held to the front-left.
    const [sx, sy] = rot(x, yy, v.facing, r * 1.15, -r * 0.5);
    g.fillStyle(col(ALK.steelDark), a);
    quad(g, sx, sy, v.facing, -1.2, 1.2, -r * 0.95, r * 0.95);
    g.fillStyle(col(ALK.green), a);
    quad(g, sx, sy, v.facing, -1.2, 1.2, -r * 0.2, r * 0.2);
  }
  if (v.shot > 0 && (i + Math.floor(v.seed)) % 2 === Math.floor(v.t * 20) % 2) {
    const [fx, fy] = rot(gx, gy, v.facing, len + 2, 0);
    g.fillStyle(col(ALK.fireHot), v.shot * a);
    g.fillCircle(fx, fy, r * 0.55);
  }
}

/** A troop in its grid square: five riflemen (three armoured elites), plus two anarchy soldiers after the flag. */
export function drawTroop(g: Phaser.GameObjects.Graphics, col: AlkColorFn, v: AlkTroopView): void {
  const a = v.alpha;
  g.fillStyle(0x000000, 0.22 * a);
  g.fillEllipse(v.x, v.y + 12, 36, 10);
  // Formation, back row first so the front overlaps it.
  const spots: Array<[number, number, 'rifle' | 'elite' | 'rocket' | 'mg']> = v.elite
    ? [[0, -8, 'elite'], [-9, 5, 'elite'], [9, 5, 'elite']]
    : [[-10, -9, 'rifle'], [10, -9, 'rifle'], [0, -1, 'rifle'], [-10, 8, 'rifle'], [10, 8, 'rifle']];
  if (v.anarchy) spots.push([-1, -12, 'rocket'], [0, 10, 'mg']);
  spots.sort((p, q) => p[1] - q[1]);
  const r = v.elite ? 6.4 : 5;
  spots.forEach(([ox, oy, kind], i) => soldier(g, col, v.x + ox, v.y + oy, kind === 'rocket' || kind === 'mg' ? 5.4 : r, v, i, kind));
  if (v.hit > 0) {
    g.fillStyle(0xffffff, 0.4 * v.hit * a);
    g.fillCircle(v.x, v.y, 17);
  }
  if (v.hpFrac < 0.999) {
    g.fillStyle(0x000000, 0.6 * a);
    g.fillRect(v.x - 14, v.y - 21, 28, 4);
    g.fillStyle(col(v.hpFrac < 0.35 ? ALK.red : ALK.green), a);
    g.fillRect(v.x - 13, v.y - 20, 26 * v.hpFrac, 2);
  }
}

/** A bodyguard: a white-suited orb in dark glasses with an earpiece and a pistol. */
export function drawGuard(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, facing: number, walkT: number, moving: boolean, shot: number, hit: number, hpFrac: number, alpha: number): void {
  const r = 9;
  const step = moving ? Math.sin(walkT * 11) : 0;
  g.fillStyle(0x000000, 0.25 * alpha);
  g.fillEllipse(x, y + r + 2, r * 2.2, 5);
  drawCritterBall(g, x - 4, y + r * 0.9 + step * 1.6, 3.2, col(ALK.blueDeep), alpha);
  drawCritterBall(g, x + 4, y + r * 0.9 - step * 1.6, 3.2, col(ALK.blueDeep), alpha);
  drawCritterOrb(g, x, y, r, col(ALK.white), alpha);
  // Suit front and tie.
  g.fillStyle(col(ALK.blueDeep), alpha);
  g.fillTriangle(x - 5, y + 3, x + 5, y + 3, x, y + 9);
  g.fillStyle(col(ALK.blue), alpha);
  g.fillRect(x - 0.8, y + 3, 1.6, 5);
  // Dark glasses.
  const lx = Math.cos(facing) * 2.2;
  g.fillStyle(col(ALK.blackDark), alpha);
  g.fillRoundedRect(x - 6.5 + lx, y - 3.6, 5.6, 3.6, 1);
  g.fillRoundedRect(x + 0.9 + lx, y - 3.6, 5.6, 3.6, 1);
  g.fillRect(x - 6.5 + lx, y - 3.2, 13, 1);
  g.fillStyle(0xffffff, 0.5 * alpha);
  g.fillRect(x - 5.6 + lx, y - 3, 1.8, 0.9);
  drawCritterGlint(g, x, y, r, alpha * 0.7);
  // Earpiece coil.
  g.lineStyle(1, col(ALK.steel), alpha);
  g.lineBetween(x + 8, y - 2, x + 9, y + 4);
  // Pistol.
  const gx = x + Math.cos(facing) * 7;
  const gy = y + 3 + Math.sin(facing) * 5;
  drawCritterBall(g, gx, gy, 3, col(ALK.white), alpha);
  g.fillStyle(col(ALK.blackDark), alpha);
  quad(g, gx, gy, facing, 0, 9, -1.4, 1.4);
  if (shot > 0) {
    const [fx, fy] = rot(gx, gy, facing, 11, 0);
    g.fillStyle(col(ALK.fireHot), shot * alpha);
    g.fillCircle(fx, fy, 3.6);
  }
  if (hit > 0) {
    g.fillStyle(0xffffff, 0.45 * hit * alpha);
    g.fillCircle(x, y, r + 1);
  }
  if (hpFrac < 0.999) {
    g.fillStyle(0x000000, 0.6 * alpha);
    g.fillRect(x - 10, y - 16, 20, 3.6);
    g.fillStyle(col(ALK.blue), alpha);
    g.fillRect(x - 9, y - 15.2, 18 * hpFrac, 2);
  }
}

// ── Shots ────────────────────────────────────────────────────────────────────

/** The bleach cube: a sharp white frame with a hole through the middle, spinning, brighter with every bounce. */
export function drawCube(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, spin: number, power: number, t: number): void {
  const s = 9 + power * 1.6;
  if (power > 0) {
    g.fillStyle(col(ALK.blue), 0.14 + 0.06 * power);
    g.fillCircle(x, y, s * 1.9 + Math.sin(t * 20) * 1.5);
  }
  const corner = (ang: number, r: number): [number, number] => [x + Math.cos(spin + ang) * r, y + Math.sin(spin + ang) * r];
  const outer = [0, 1, 2, 3].map((i) => corner(Math.PI / 4 + (i * Math.PI) / 2, s * 1.42));
  const inner = [0, 1, 2, 3].map((i) => corner(Math.PI / 4 + (i * Math.PI) / 2, s * 0.62));
  // Four trapezoids leave the hole open.
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    g.fillStyle(i % 2 ? col(ALK.whiteShade) : 0xffffff, 1);
    poly(g, [outer[i], outer[j], inner[j], inner[i]]);
  }
  g.lineStyle(1.3, col(ALK.blue), 1);
  g.strokePoints(outer.map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
  g.lineStyle(1, col(ALK.blueDeep), 0.9);
  g.strokePoints(inner.map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
  // Blade glints on the corners.
  g.fillStyle(col(ALK.blueLit), 0.9);
  for (const [px, py] of outer) g.fillCircle(px, py, 1.5 + power * 0.3);
}

/** The acid spear: a dark shaft, a barbed head wet with green, a dripping trail; longer and brighter with power. */
export function drawSpear(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, ang: number, power: number, t: number, seed: number): void {
  const len = 34 + power * 6;
  g.fillStyle(col(ALK.green), 0.18 + 0.07 * power);
  quad(g, x, y, ang, -len, 6, -5 - power, 5 + power);
  g.fillStyle(col(ALK.blackDark), 1);
  quad(g, x, y, ang, -len, 2, -1.5, 1.5);
  g.fillStyle(col(ALK.blackLit), 1);
  quad(g, x, y, ang, -len, 2, -1.5, -0.4);
  // Bindings.
  g.fillStyle(col(ALK.greenDeep), 1);
  quad(g, x, y, ang, -len * 0.55, -len * 0.5, -2.2, 2.2);
  quad(g, x, y, ang, -6, -3, -2.4, 2.4);
  // Head: a barbed leaf, black with an acid edge.
  const pt = (u: number, v: number): [number, number] => rot(x, y, ang, u, v);
  g.fillStyle(col(ALK.green), 1);
  poly(g, [pt(16, 0), pt(2, -6.5), pt(-3, -7.5), pt(0, -2.4), pt(0, 2.4), pt(-3, 7.5), pt(2, 6.5)]);
  g.fillStyle(col(ALK.blackDark), 1);
  poly(g, [pt(12, 0), pt(2, -4.2), pt(0, -1.6), pt(0, 1.6), pt(2, 4.2)]);
  g.fillStyle(col(ALK.greenLit), 0.95);
  const [tx, ty] = pt(15, 0);
  g.fillCircle(tx, ty, 1.7 + power * 0.4);
  // Drips left behind.
  for (let i = 0; i < 4; i++) {
    const q = (t * 3 + i * 0.25 + seed) % 1;
    const [dx, dy] = pt(-len * q, (rnd(seed, i) - 0.5) * 8);
    g.fillStyle(col(ALK.acid), (1 - q) * 0.9);
    g.fillCircle(dx, dy + q * 5, 2 * (1 - q) + 0.5);
  }
}

/** A rocket in flight with a smoke trail back to (sx, sy). */
export function drawRocket(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, ang: number, look: AlkForm, t: number, seed: number): void {
  const p = PAL[look];
  for (let i = 1; i <= 5; i++) {
    const [sx, sy] = rot(x, y, ang, -8 - i * 7, Math.sin(t * 22 + i + seed) * 2);
    g.fillStyle(col(ALK.smoke), 0.35 - i * 0.055);
    g.fillCircle(sx, sy, 2.4 + i * 0.9);
  }
  g.fillStyle(col(ALK.fireHot), 0.95);
  quad(g, x, y, ang, -12 - Math.sin(t * 60) * 2, -6, -1.8, 1.8);
  g.fillStyle(col(p.wall), 1);
  quad(g, x, y, ang, -6, 5, -2.4, 2.4);
  g.fillStyle(col(p.acc), 1);
  quad(g, x, y, ang, -1, 1, -2.4, 2.4);
  g.fillStyle(col(ALK.red), 1);
  const pt = (u: number, v: number): [number, number] => rot(x, y, ang, u, v);
  poly(g, [pt(5, -2.4), pt(10, 0), pt(5, 2.4)]);
  g.fillStyle(col(p.dark), 1);
  poly(g, [pt(-6, -2.4), pt(-9, -5), pt(-4, -2.4)]);
  poly(g, [pt(-6, 2.4), pt(-9, 5), pt(-4, 2.4)]);
}

/** A bullet tracer from (x0, y0) to (x1, y1), fading with `k` 1→0. */
export function drawTracer(g: Phaser.GameObjects.Graphics, c: number, x0: number, y0: number, x1: number, y1: number, k: number, w = 1.4): void {
  const q = 1 - k;
  const hx = x0 + (x1 - x0) * Math.min(1, q * 1.6);
  const hy = y0 + (y1 - y0) * Math.min(1, q * 1.6);
  const tx = x0 + (x1 - x0) * Math.max(0, q * 1.6 - 0.45);
  const ty = y0 + (y1 - y0) * Math.max(0, q * 1.6 - 0.45);
  g.lineStyle(w + 1.6, c, 0.25 * k);
  g.lineBetween(tx, ty, hx, hy);
  g.lineStyle(w, 0xffffff, 0.9 * k);
  g.lineBetween(tx, ty, hx, hy);
}

/** A burning ember lobbed off a fire. */
export function drawEmber(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, t: number, seed: number): void {
  g.fillStyle(col(ALK.fire), 0.3);
  g.fillCircle(x, y, 7 + Math.sin(t * 30 + seed) * 1.5);
  g.fillStyle(col(ALK.fire), 1);
  g.fillCircle(x, y, 3.6);
  g.fillStyle(col(ALK.fireHot), 1);
  g.fillCircle(x - 0.6, y - 0.8, 2);
}

/** Flames over a `r`-wide footprint. */
export function drawFire(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, r: number, t: number, seed: number, alpha: number): void {
  for (let i = 0; i < 7; i++) {
    const fx = x + (rnd(seed, i) - 0.5) * r * 2;
    const h = (14 + rnd(seed, i + 9) * 16) * (0.75 + 0.25 * Math.sin(t * 11 + i * 2.3));
    const w = 5 + rnd(seed, i + 4) * 4;
    const sway = Math.sin(t * 7 + i * 1.9) * 3;
    g.fillStyle(col(ALK.red), 0.8 * alpha);
    g.fillTriangle(fx - w, y + 12, fx + w, y + 12, fx + sway, y + 12 - h);
    g.fillStyle(col(ALK.fire), 0.9 * alpha);
    g.fillTriangle(fx - w * 0.7, y + 12, fx + w * 0.7, y + 12, fx + sway * 0.7, y + 12 - h * 0.72);
    g.fillStyle(col(ALK.fireHot), 0.9 * alpha);
    g.fillTriangle(fx - w * 0.35, y + 12, fx + w * 0.35, y + 12, fx + sway * 0.4, y + 12 - h * 0.42);
  }
  for (let i = 0; i < 4; i++) {
    const q = (t * 0.7 + i / 4 + rnd(seed, i + 20)) % 1;
    g.fillStyle(0x1a1a1a, (1 - q) * 0.35 * alpha);
    g.fillCircle(x + (rnd(seed, i + 30) - 0.5) * r + Math.sin(t + i) * 4, y - 14 - q * 34, 4 + q * 7);
  }
}

/** A thrown torch tumbling from the hand to the floor (k 0→1). */
export function drawTorch(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x0: number, y0: number, x1: number, y1: number, k: number, t: number): void {
  const x = x0 + (x1 - x0) * k;
  const y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 34;
  const ang = k * 9;
  g.fillStyle(col(ALK.woodDark), 1);
  quad(g, x, y, ang, -9, 6, -1.6, 1.6);
  const [fx, fy] = rot(x, y, ang, 9, 0);
  g.fillStyle(col(ALK.fire), 0.35);
  g.fillCircle(fx, fy, 10 + Math.sin(t * 30) * 2);
  g.fillStyle(col(ALK.fire), 1);
  g.fillCircle(fx, fy, 5);
  g.fillStyle(col(ALK.fireHot), 1);
  g.fillCircle(fx, fy, 2.6);
}

/** An explosion: `k` 0→1. `acid` blasts are green. */
export function drawBoom(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, r: number, k: number, seed: number, acid = false): void {
  const a = 1 - k;
  const hot = col(acid ? ALK.greenLit : ALK.fireHot);
  const mid = col(acid ? ALK.green : ALK.fire);
  g.fillStyle(mid, 0.55 * a);
  g.fillCircle(x, y, r * (0.35 + 0.65 * k));
  g.fillStyle(hot, 0.9 * a * a);
  g.fillCircle(x, y, r * (0.6 - 0.35 * k));
  g.lineStyle(3 * a + 0.5, 0xffffff, a);
  g.strokeCircle(x, y, r * (0.2 + 0.9 * k));
  for (let i = 0; i < 9; i++) {
    const ang = rnd(seed, i) * TAU;
    const d = r * (0.3 + k * (0.7 + rnd(seed, i + 9) * 0.6));
    g.fillStyle(i % 3 ? mid : 0x2a2a2a, a);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d - Math.sin(k * Math.PI) * 10, 2.6 * a + 0.8);
  }
  for (let i = 0; i < 4; i++) {
    const ang = rnd(seed, i + 40) * TAU;
    g.fillStyle(0x2a2a2a, 0.4 * a);
    g.fillCircle(x + Math.cos(ang) * r * 0.5 * k, y + Math.sin(ang) * r * 0.5 * k - k * 20, r * 0.28 * (0.6 + k));
  }
}

/** A scorch left on the floor. */
export function drawScorch(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, a: number, seed: number): void {
  g.fillStyle(0x0c0c0c, 0.4 * a);
  g.fillEllipse(x, y, r * 1.5, r * 0.9);
  for (let i = 0; i < 5; i++) {
    const ang = rnd(seed, i) * TAU;
    g.fillEllipse(x + Math.cos(ang) * r * 0.6, y + Math.sin(ang) * r * 0.36, r * 0.5, r * 0.3);
  }
}

// ── Marks ────────────────────────────────────────────────────────────────────

/** The skull mark over a marked enemy; `demon` is the Anarchist's red horned skull. */
export function drawSkullMark(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, demon: boolean, k: number, t: number): void {
  const c = col(demon ? ALK.red : ALK.green);
  const s = (demon ? 1.25 : 1) * (1 + 0.06 * Math.sin(t * 7));
  const bob = Math.sin(t * 3) * 2;
  const cy = y + bob;
  g.fillStyle(c, 0.2 * k);
  g.fillCircle(x, cy, 15 * s);
  if (demon) {
    g.fillStyle(c, k);
    g.fillTriangle(x - 8 * s, cy - 4 * s, x - 3 * s, cy - 7 * s, x - 11 * s, cy - 15 * s);
    g.fillTriangle(x + 8 * s, cy - 4 * s, x + 3 * s, cy - 7 * s, x + 11 * s, cy - 15 * s);
  }
  g.fillStyle(demon ? c : col(0xeaffdc), k);
  g.fillCircle(x, cy - 1.5 * s, 8 * s);
  g.fillRoundedRect(x - 5 * s, cy + 2 * s, 10 * s, 6.5 * s, 2);
  g.fillStyle(col(ALK.blackDark), k);
  g.fillEllipse(x - 3.2 * s, cy - 1.5 * s, 4.2 * s, 5 * s);
  g.fillEllipse(x + 3.2 * s, cy - 1.5 * s, 4.2 * s, 5 * s);
  g.fillTriangle(x - 1.2 * s, cy + 3 * s, x + 1.2 * s, cy + 3 * s, x, cy + 0.6 * s);
  for (let i = -1; i <= 1; i++) g.fillRect(x + i * 2.6 * s - 0.5, cy + 5 * s, 1, 3.4 * s);
  if (demon) {
    g.fillStyle(col(ALK.fireHot), k);
    g.fillCircle(x - 3.2 * s, cy - 1.2 * s, 1.2 * s);
    g.fillCircle(x + 3.2 * s, cy - 1.2 * s, 1.2 * s);
  }
  // Time left, as a ring round the target's feet.
  g.lineStyle(1.6, c, 0.7 * k);
  g.beginPath();
  g.arc(x, y + 44, 22, -Math.PI / 2, -Math.PI / 2 + TAU * Phaser.Math.Clamp(k, 0, 1));
  g.strokePath();
}

/** A bombing crosshair painted on the ground; `k` 0→1 as the bomb comes down. */
export function drawCrosshair(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, r: number, k: number, t: number): void {
  const c = col(ALK.red);
  g.fillStyle(c, 0.1 + 0.12 * k);
  g.fillEllipse(x, y, r * 2, r * 1.3);
  g.lineStyle(1.8, c, 0.9);
  g.strokeEllipse(x, y, r * 2 * (1.25 - 0.25 * k), r * 1.3 * (1.25 - 0.25 * k));
  g.strokeEllipse(x, y, r * 0.7, r * 0.45);
  const rr = t * 2;
  for (let i = 0; i < 4; i++) {
    const ang = rr + (i * Math.PI) / 2;
    g.lineBetween(x + Math.cos(ang) * r * 0.5, y + Math.sin(ang) * r * 0.32, x + Math.cos(ang) * r * 1.2, y + Math.sin(ang) * r * 0.78);
  }
  // The bomb's shadow closing in.
  g.fillStyle(0x000000, 0.35 * k);
  g.fillEllipse(x, y, r * 0.9 * k, r * 0.55 * k);
}

/** A falling bomb above its target (k 0→1). */
export function drawBomb(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, k: number): void {
  const by = y - (1 - k) * 240;
  const s = 0.7 + 0.5 * k;
  g.fillStyle(col(ALK.blackLit), 1);
  g.fillEllipse(x, by, 8 * s, 17 * s);
  g.fillStyle(col(ALK.blue), 1);
  g.fillRect(x - 4 * s, by - 3 * s, 8 * s, 2.4 * s);
  g.fillStyle(col(ALK.white), 1);
  g.fillTriangle(x - 5 * s, by - 12 * s, x + 5 * s, by - 12 * s, x, by - 6 * s);
}

/** The Anarchist's radar: a sweeping red scan at the cursor (k 0→1). */
export function drawRadar(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, r: number, k: number, t: number): void {
  const c = col(ALK.red);
  const a = 1 - k * k;
  g.fillStyle(c, 0.07 * a);
  g.fillCircle(x, y, r);
  g.lineStyle(1.6, c, 0.8 * a);
  g.strokeCircle(x, y, r);
  g.lineStyle(1, c, 0.4 * a);
  g.strokeCircle(x, y, r * 0.66);
  g.strokeCircle(x, y, r * 0.33);
  g.lineBetween(x - r, y, x + r, y);
  g.lineBetween(x, y - r, x, y + r);
  // The sweep arm and its afterglow.
  const ang = t * 7;
  for (let i = 0; i < 10; i++) {
    g.fillStyle(c, 0.16 * a * (1 - i / 10));
    g.slice(x, y, r, ang - (i + 1) * 0.09, ang - i * 0.09, false);
    g.fillPath();
  }
  g.lineStyle(2, col(ALK.redLit), a);
  g.lineBetween(x, y, x + Math.cos(ang) * r, y + Math.sin(ang) * r);
  // The ping going out.
  g.lineStyle(2.4 * (1 - k), col(ALK.redLit), 1 - k);
  g.strokeCircle(x, y, r * k);
}

/** The sniper's sight line from (x0, y0) to the target; `k` 0→1 as the shot comes. */
export function drawSniperLine(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x0: number, y0: number, x1: number, y1: number, k: number, t: number): void {
  const c = col(ALK.red);
  g.lineStyle(1 + k * 1.6, c, 0.35 + 0.55 * k);
  g.lineBetween(x0, y0, x1, y1);
  g.fillStyle(c, 0.25 + 0.3 * k);
  g.fillCircle(x1, y1, 5 + Math.sin(t * 20) * 1.5);
  g.fillStyle(0xffffff, 0.9);
  g.fillCircle(x1, y1, 1.6);
  const r = 26 - 14 * k;
  g.lineStyle(1.6, c, 0.9);
  g.strokeCircle(x1, y1, r);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + t * 1.5;
    g.lineBetween(x1 + Math.cos(ang) * (r - 5), y1 + Math.sin(ang) * (r - 5), x1 + Math.cos(ang) * (r + 6), y1 + Math.sin(ang) * (r + 6));
  }
}

/** The anarchy flag bashed into the floor at (x, y): `k` 0→1. */
export function drawAnarchyFlag(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, r: number, k: number, t: number): void {
  const a = k < 0.8 ? 1 : (1 - k) / 0.2;
  const slam = Math.min(1, k * 5);
  // Shockwave and cracks.
  g.lineStyle(3 * (1 - k) + 0.6, col(ALK.red), (1 - k));
  g.strokeEllipse(x, y + 6, r * 2 * Math.min(1, k * 2.2), r * 1.1 * Math.min(1, k * 2.2));
  g.lineStyle(1.6, 0x0a0a0a, 0.7 * a);
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * TAU + 0.3;
    const d = (20 + rnd(i, 2) * 26) * slam;
    g.lineBetween(x, y + 6, x + Math.cos(ang) * d, y + 6 + Math.sin(ang) * d * 0.55);
  }
  // The pole and the black flag with its circled A.
  const top = y - 62 * slam;
  g.lineStyle(2.6, col(ALK.blackLit), a);
  g.lineBetween(x, y + 6, x, top);
  const pts: Array<[number, number]> = [];
  const n = 7;
  const w = 38;
  for (let i = 0; i <= n; i++) pts.push([x + (w * i) / n, top + Math.sin(t * 7 + i * 0.8) * 2.4 * (i / n)]);
  for (let i = n; i >= 0; i--) pts.push([x + (w * i) / n, top + 24 + Math.sin(t * 7 + i * 0.8 + 0.6) * 2.4 * (i / n)]);
  g.fillStyle(col(ALK.blackDark), a);
  poly(g, pts);
  const fx = x + 19;
  const fy = top + 12 + Math.sin(t * 7 + 2.6) * 1.4;
  g.lineStyle(1.8, col(ALK.red), a);
  g.strokeCircle(fx, fy, 8);
  g.lineBetween(fx - 5, fy + 6, fx, fy - 8);
  g.lineBetween(fx + 5, fy + 6, fx, fy - 8);
  g.lineBetween(fx - 7, fy + 1, fx + 7, fy + 1);
}

// ── The convoy ───────────────────────────────────────────────────────────────

export type AlkVehicle = 'jeep' | 'car' | 'truck' | 'tank';

/** A convoy vehicle from above, driving along `ang`. */
export function drawVehicle(g: Phaser.GameObjects.Graphics, col: AlkColorFn, kind: AlkVehicle, x: number, y: number, ang: number, gun: number, fire: number, t: number): void {
  g.fillStyle(0x000000, 0.25);
  g.fillEllipse(x + 3, y + 5, kind === 'tank' ? 50 : 42, 26);
  const q = (c: number, u0: number, u1: number, v0: number, v1: number, alpha = 1): void => { g.fillStyle(c, alpha); quad(g, x, y, ang, u0, u1, v0, v1); };
  const white = col(ALK.white), shade = col(ALK.whiteShade), dark = col(ALK.whiteDark), blue = col(ALK.blue), tyre = col(ALK.blackDark);
  if (kind === 'tank') {
    q(tyre, -22, 22, -15, -9);
    q(tyre, -22, 22, 9, 15);
    for (let i = 0; i < 7; i++) {
      const u = -20 + ((i * 6 + t * 30) % 42);
      q(col(ALK.steelDark), u, u + 2, -15, -9);
      q(col(ALK.steelDark), u, u + 2, 9, 15);
    }
    q(dark, -20, 20, -10, 10);
    q(white, -19, 18, -9, 8);
    q(blue, 12, 14.5, -9, 8);
    g.fillStyle(dark, 1);
    g.fillCircle(x, y, 9.5);
    g.fillStyle(shade, 1);
    g.fillCircle(x - 0.6, y - 0.6, 8);
    g.fillStyle(dark, 1);
    quad(g, x, y, gun, 4, 30, -2, 2);
    g.fillStyle(blue, 1);
    quad(g, x, y, gun, 25, 30, -2.6, 2.6);
    if (fire > 0) {
      const [fx, fy] = rot(x, y, gun, 33, 0);
      g.fillStyle(col(ALK.fireHot), fire);
      g.fillCircle(fx, fy, 8 * fire + 2);
    }
    return;
  }
  const len = kind === 'truck' ? 21 : kind === 'car' ? 15 : 16;
  const wid = kind === 'truck' ? 10 : 8.6;
  for (const u of [-len * 0.6, len * 0.6]) {
    q(tyre, u - 3.6, u + 3.6, -wid - 1.8, -wid + 1.2);
    q(tyre, u - 3.6, u + 3.6, wid - 1.2, wid + 1.8);
  }
  q(dark, -len, len, -wid, wid);
  q(white, -len + 1, len - 1.5, -wid + 1, wid - 1.5);
  if (kind === 'truck') {
    // Canvas-backed supply truck: a blue tarp with ribs, a cab up front.
    q(col(ALK.blueDeep), -len + 2, 6, -wid + 1.5, wid - 1.5);
    for (let i = 0; i < 4; i++) q(blue, -len + 4 + i * 6, -len + 5.4 + i * 6, -wid + 1.5, wid - 1.5);
    q(col(0x6fb0ff), 9, 13, -wid + 2.4, wid - 2.4);
  } else if (kind === 'car') {
    // Staff car: a closed roof and windscreens.
    q(shade, -7, 6, -wid + 2, wid - 2);
    q(col(0x6fb0ff), 6, 9, -wid + 2.4, wid - 2.4);
    q(col(0x6fb0ff), -10, -7, -wid + 2.4, wid - 2.4);
    q(blue, -len + 1, -len + 3, -wid + 1, wid - 1.5);
  } else {
    // Jeep: open top, a spare on the back, a pintle gun and its gunner.
    q(shade, -8, 5, -wid + 2, wid - 2);
    q(col(0x6fb0ff), 6, 8, -wid + 2, wid - 2);
    g.fillStyle(tyre, 1);
    const [sx, sy] = rot(x, y, ang, -len - 1, 0);
    g.fillCircle(sx, sy, 4);
    const [px, py] = rot(x, y, ang, -3, 0);
    drawCritterOrb(g, px, py, 4.6, white, 1);
    g.fillStyle(col(ALK.blueDeep), 1);
    g.slice(px, py - 0.6, 5, Math.PI, TAU, false);
    g.fillPath();
    g.fillStyle(tyre, 1);
    quad(g, px, py, gun, 2, 15, -1.2, 1.2);
    if (fire > 0) {
      const [fx, fy] = rot(px, py, gun, 17, 0);
      g.fillStyle(col(ALK.fireHot), fire);
      g.fillCircle(fx, fy, 4);
    }
  }
  // Headlights.
  for (const v of [-wid + 2.4, wid - 2.4]) {
    const [hx, hy] = rot(x, y, ang, len - 0.5, v);
    g.fillStyle(col(ALK.fireHot), 0.9);
    g.fillCircle(hx, hy, 1.7);
  }
}

/** A healing supply crate dropped by the convoy. */
export function drawCrate(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, k: number, t: number): void {
  const bob = Math.sin(t * 3 + x) * 1.2;
  const s = Math.min(1, k * 4);
  g.fillStyle(0x000000, 0.3);
  g.fillEllipse(x, y + 10, 24 * s, 7);
  g.fillStyle(col(ALK.blueLit), 0.16 + 0.08 * Math.sin(t * 4));
  g.fillCircle(x, y + bob, 18 * s);
  g.fillStyle(col(ALK.whiteDark), 1);
  g.fillRoundedRect(x - 10 * s, y - 8 * s + bob, 20 * s, 17 * s, 2);
  g.fillStyle(col(ALK.white), 1);
  g.fillRoundedRect(x - 10 * s, y - 9 * s + bob, 19 * s, 15 * s, 2);
  g.fillStyle(col(ALK.blue), 1);
  g.fillRect(x - 2 * s, y - 6.5 * s + bob, 4 * s, 10 * s);
  g.fillRect(x - 5 * s, y - 3.5 * s + bob, 10 * s, 4 * s);
  g.lineStyle(1, col(ALK.whiteDark), 1);
  g.strokeRoundedRect(x - 10 * s, y - 9 * s + bob, 19 * s, 15 * s, 2);
}

/** A land mine: a dark disc with a blinking light once armed. */
export function drawMine(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x: number, y: number, armed: boolean, t: number): void {
  g.fillStyle(0x000000, 0.3);
  g.fillEllipse(x, y + 3, 20, 7);
  g.fillStyle(col(ALK.blackDark), 1);
  g.fillEllipse(x, y, 17, 10);
  g.fillStyle(col(ALK.blackLit), 1);
  g.fillEllipse(x, y - 1.2, 13, 7);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU;
    g.fillStyle(col(ALK.steel), 1);
    g.fillCircle(x + Math.cos(ang) * 6.6, y - 1 + Math.sin(ang) * 3.4, 1);
  }
  const on = armed && Math.floor(t * 3) % 2 === 0;
  g.fillStyle(col(ALK.red), on ? 0.4 : 0);
  g.fillCircle(x, y - 2, 6);
  g.fillStyle(col(on ? ALK.red : ALK.blackDark), 1);
  g.fillCircle(x, y - 2, 2);
}

/** A puff of convoy smoke (k 0→1). */
export function drawSmoke(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, k: number, seed: number): void {
  const a = (1 - k) * 0.5;
  for (let i = 0; i < 4; i++) {
    const ang = rnd(seed, i) * TAU;
    const d = r * 0.5 * k;
    g.fillStyle(i % 2 ? 0xdfe3e8 : 0xa9afb8, a);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.6 - k * 16, r * (0.5 + 0.6 * k) * (0.7 + rnd(seed, i + 5) * 0.5));
  }
}

/** The rope from the attack helicopter down to the dictator. */
export function drawRope(g: Phaser.GameObjects.Graphics, col: AlkColorFn, x0: number, y0: number, x1: number, y1: number, t: number): void {
  const mx = (x0 + x1) / 2 + Math.sin(t * 5) * 4;
  const my = (y0 + y1) / 2;
  g.lineStyle(2, col(ALK.woodDark), 1);
  g.lineBetween(x0, y0, mx, my);
  g.lineBetween(mx, my, x1, y1);
}

// ── HUD ──────────────────────────────────────────────────────────────────────

/**
 * The authority bar under the health bar: blue, ticked every 250, the Dictatorship line at the
 * far end. `low` flashes it red (damage penalties), `blocked` greys it out (Anarchy's lockout).
 */
export function drawAuthorityBar(
  g: Phaser.GameObjects.Graphics, cx: number, top: number, w: number, frac: number,
  low: boolean, blocked: number, flash: number, form: AlkForm, t: number,
): void {
  const h = 10;
  const x0 = cx - w / 2;
  g.fillStyle(0x0a0a0a, 0.78);
  g.fillRoundedRect(x0 - 3, top - 2, w + 6, h + 4, 4);
  g.fillStyle(0x121a2c, 0.95);
  g.fillRect(x0, top, w, h);
  const fw = Phaser.Math.Clamp(frac, 0, 1) * w;
  if (fw > 0.5) {
    const warn = low && Math.floor(t * 4) % 2 === 0;
    g.fillStyle(blocked > 0 ? 0x4a4f58 : warn ? 0xb0242c : ALK.blueDeep, 1);
    g.fillRect(x0, top, fw, h);
    g.fillStyle(blocked > 0 ? 0x70767f : warn ? 0xff6a5a : ALK.blue, 1);
    g.fillRect(x0, top + 1, fw, h - 4);
    g.fillStyle(0xffffff, 0.35);
    g.fillRect(x0, top + 1, fw, 1.6);
    // A shine running along the fill.
    const q = (t * 0.5) % 1;
    g.fillStyle(0xffffff, 0.22);
    g.fillRect(x0 + Math.max(0, fw * q - 10), top + 1, Math.min(20, fw), h - 4);
  }
  g.fillStyle(0x000000, 0.5);
  for (let k = 1; k < 4; k++) g.fillRect(x0 + (w * k) / 4 - 0.5, top, 1, h);
  if (frac >= 1) {
    g.lineStyle(2, ALK.gold, 0.7 + 0.3 * Math.sin(t * 8));
    g.strokeRoundedRect(x0 - 3, top - 2, w + 6, h + 4, 4);
  }
  if (blocked > 0) {
    // Anarchy's lockout: a red bar draining across the top.
    g.fillStyle(ALK.red, 0.9);
    g.fillRect(x0, top - 2, w * blocked, 2);
  }
  if (flash > 0) {
    g.lineStyle(2, 0xff3a3a, flash);
    g.strokeRoundedRect(x0 - 3, top - 2, w + 6, h + 4, 4);
  }
  // The form's sigil on the left cap: the white square or the dripping circle.
  const ix = x0 - 14;
  const iy = top + h / 2;
  g.fillStyle(0x0a0a0a, 0.78);
  g.fillCircle(ix, iy, 9);
  if (form === 'basic') {
    g.fillStyle(0xffffff, 1);
    g.fillRect(ix - 4.5, iy - 4.5, 9, 9);
    g.lineStyle(1, ALK.blue, 1);
    g.strokeRect(ix - 4.5, iy - 4.5, 9, 9);
  } else {
    g.fillStyle(ALK.green, 1);
    g.fillCircle(ix, iy, 6);
    g.fillStyle(ALK.blackDark, 1);
    g.fillCircle(ix, iy - 1, 3.8);
    g.fillRect(ix - 2.4, iy, 1.6, 5);
    g.fillRect(ix + 1, iy, 1.6, 3.4);
  }
}

/** The other form's health, a small pill to the right of the authority bar. */
export function drawReservePool(g: Phaser.GameObjects.Graphics, x: number, top: number, w: number, frac: number, form: AlkForm, dead: boolean, ready: number, t: number): void {
  const h = 10;
  g.fillStyle(0x0a0a0a, 0.78);
  g.fillRoundedRect(x - 3, top - 2, w + 6, h + 4, 4);
  g.fillStyle(form === 'basic' ? 0x2a3140 : 0x10240e, 0.95);
  g.fillRect(x, top, w, h);
  if (dead) {
    g.lineStyle(1.6, ALK.red, 0.9);
    g.lineBetween(x + 2, top + 1, x + w - 2, top + h - 1);
    g.lineBetween(x + w - 2, top + 1, x + 2, top + h - 1);
    return;
  }
  g.fillStyle(form === 'basic' ? ALK.whiteShade : ALK.acidDark, 1);
  g.fillRect(x, top, w * frac, h);
  g.fillStyle(form === 'basic' ? 0xffffff : ALK.green, 1);
  g.fillRect(x, top + 1, w * frac, h - 4);
  // Swap cooldown: a line filling along the bottom.
  g.fillStyle(ready >= 1 ? ALK.gold : 0x8a8f98, ready >= 1 ? 0.6 + 0.4 * Math.sin(t * 6) : 0.9);
  g.fillRect(x, top + h + 0.5, w * ready, 1.5);
}
