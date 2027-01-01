import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';
import { drawCollar, drawScarf, drawSmg, drawSuppressor } from './SilenceUpgradeVisuals';

/**
 * Silence (element id `mute` — `silence` is Fear) — a black-and-white assassin. A chalk-white
 * body under a black fedora, the left eye crossed out by a gash, a cigarette that never goes out
 * (it puffs little clouds every few seconds), a dagger held reverse-grip in the left hand and a
 * plain pistol in the right. Everything the kit casts is painted here: bullets (hollow points
 * whiter), the stab, the red-plus mark, the Muffle slices, the Deadly Focus aura, the
 * Sanctuary knife and its ring, the silenced X, the detonation, the execution's timing ring,
 * and the blood.
 */

export type SilenceColorFn = ColorFn;

export const SIL = {
  ink: 0x111114,
  inkSoft: 0x2a2a30,
  chalk: 0xf2f2ee,
  paper: 0xd8d8d2,
  grey: 0xa6a6aa,
  greyDark: 0x5e5e64,
  steel: 0xd4d8de,
  gunmetal: 0x3a3c42,
  red: 0xe0141e,
  redDeep: 0x7a0a10,
  blood: 0xc0101a,
  bloodDark: 0x5a0408,
  ember: 0xff7a2a,
  emberHot: 0xffd27a,
  smoke: 0xdadade,
  hollow: 0xffffff,
};

const SIL_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.2, color: SIL.ink, alpha: 1 },
    { r: 6.0, color: SIL.inkSoft, alpha: 1 },
    { r: 2.6, color: SIL.greyDark, alpha: 1, ox: -1.2, oy: -1.2 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: SIL.ink,
  squash: { div: 16, x: 0.35, y: 0.2 },
};

type Gfx = Phaser.GameObjects.Graphics;

/** A filled polygon from local points rotated by `ang` about (x, y). */
function poly(g: Gfx, x: number, y: number, ang: number, pts: number[][]): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  g.beginPath();
  pts.forEach(([px, py], i) => {
    const wx = x + px * c - py * s;
    const wy = y + px * s + py * c;
    if (i === 0) g.moveTo(wx, wy); else g.lineTo(wx, wy);
  });
  g.closePath();
  g.fillPath();
}

function rot(x: number, y: number, ang: number, px: number, py: number): { x: number; y: number } {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return { x: x + px * c - py * s, y: y + px * s + py * c };
}

/** The pistol, side-on, grip at (x, y), barrel along `ang`. `flash` 0…1 lights the muzzle. */
export function drawPistol(g: Gfx, col: SilenceColorFn, x: number, y: number, ang: number, alpha: number, hollow = false): void {
  const flip = Math.cos(ang) < 0 ? -1 : 1;
  // Grip (down from the hand), slide and barrel.
  g.fillStyle(col(SIL.ink), alpha);
  poly(g, x, y, ang, [[-3, -2 * flip], [3, -2 * flip], [1, 7 * flip], [-4, 7 * flip]]);
  g.fillStyle(col(SIL.gunmetal), alpha);
  poly(g, x, y, ang, [[-4, -5 * flip], [15, -5 * flip], [15, -1 * flip], [-4, -1 * flip]]);
  g.fillStyle(col(SIL.ink), alpha);
  g.fillCircle(rot(x, y, ang, 15, -3 * flip).x, rot(x, y, ang, 15, -3 * flip).y, 1.6);
  // A white line down the slide; loaded with hollow points it glows.
  g.lineStyle(1, col(hollow ? SIL.hollow : SIL.grey), alpha * (hollow ? 1 : 0.6));
  const a = rot(x, y, ang, -2, -4 * flip);
  const b = rot(x, y, ang, 13, -4 * flip);
  g.lineBetween(a.x, a.y, b.x, b.y);
  if (hollow) {
    g.fillStyle(col(SIL.hollow), 0.25 * alpha);
    g.fillCircle(rot(x, y, ang, 6, -3 * flip).x, rot(x, y, ang, 6, -3 * flip).y, 7);
  }
}

/** The dagger held reverse-grip: the handle in the fist, the blade running back along `ang`. */
export function drawDagger(g: Gfx, col: SilenceColorFn, x: number, y: number, ang: number, alpha: number, glint = 0): void {
  // Pommel and handle out the front of the fist.
  g.fillStyle(col(SIL.ink), alpha);
  poly(g, x, y, ang, [[-3, -1.8], [6, -1.8], [6, 1.8], [-3, 1.8]]);
  g.fillCircle(rot(x, y, ang, 7, 0).x, rot(x, y, ang, 7, 0).y, 2.2);
  // Guard.
  g.fillStyle(col(SIL.greyDark), alpha);
  poly(g, x, y, ang, [[-4.5, -4], [-3, -4], [-3, 4], [-4.5, 4]]);
  // Blade: long, single-edged, tapering backwards.
  g.fillStyle(col(SIL.steel), alpha);
  poly(g, x, y, ang, [[-4.5, -2.4], [-19, -1.2], [-23, 1.6], [-4.5, 2.4]]);
  g.lineStyle(0.8, col(SIL.ink), alpha * 0.8);
  const a = rot(x, y, ang, -5, 0.4);
  const b = rot(x, y, ang, -20, 0.6);
  g.lineBetween(a.x, a.y, b.x, b.y);
  if (glint > 0) {
    const p = rot(x, y, ang, -14, -1);
    g.fillStyle(col(SIL.hollow), glint * alpha);
    g.fillCircle(p.x, p.y, 2.5);
    g.lineStyle(1, col(SIL.hollow), glint * alpha);
    g.lineBetween(p.x - 5, p.y, p.x + 5, p.y);
    g.lineBetween(p.x, p.y - 5, p.x, p.y + 5);
  }
}

interface Puff { x: number; y: number; vx: number; born: number; r: number }

export class SilenceAvatar extends BaseAvatar {
  /** Hollow points in the pistol (the slide glows white). */
  hollow = false;
  /** 0…1 reloading the hollow points: the gun is held up and turned. */
  loading = 0;
  /** A stab just landed: the dagger flashes. Decays on its own. */
  glint = 0;
  /** Suppressor: 0…1 on the end of the pistol. */
  can = 0;
  /** Quiet mode: 0…1 the scarf is up and the submachine gun is out. */
  quiet = 0;
  /** The submachine gun's magazine (0…1), and its reload (0 = not reloading). */
  mag = 1;
  magLoad = 0;
  private puffs: Puff[] = [];
  private nextPuff = 1.2;

  constructor(scene: Phaser.Scene, tint: SilenceColorFn, depth = 6) {
    super(scene, tint, depth, SIL_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.glint = Math.max(0, this.glint - delta / 300);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(2, (arc) => arc.setFillStyle(this.tint(on ? SIL.red : SIL.greyDark), 1));
  }

  protected drawGlow(g: Gfx, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(SIL.ink), 0.35 * a);
    g.fillEllipse(x, y + 20, 38, 10);
    if (this.mastered) drawScarf(g, col, x, y, this.facing, this.t, a);
    g.lineStyle(2, col(SIL.chalk), 0.18 * a);
    g.strokeCircle(x, y, 26);
  }

  /** Where the cigarette's ember is, in world space — puffs come off it. */
  private ember(x: number, y: number): { x: number; y: number } {
    const side = Math.cos(this.facing) < 0 ? -1 : 1;
    return { x: x + side * 15, y: y + 10 };
  }

  private drawSmoke(g: Gfx, x: number, y: number, side: number, alpha: number): void {
    const col = this.tint, t = this.t;
    const mx = x + side * 6;
    const my = y + 8;
    const tip = this.ember(x, y);
    g.lineStyle(2.4, col(SIL.chalk), alpha);
    g.lineBetween(mx, my, tip.x, tip.y);
    g.lineStyle(2.4, col(SIL.paper), alpha);
    g.lineBetween(mx, my, mx + side * 2, my + 0.5);
    const burn = 0.6 + 0.4 * Math.sin(t * 3.1);
    g.fillStyle(col(SIL.ember), alpha);
    g.fillCircle(tip.x, tip.y, 1.6);
    g.fillStyle(col(SIL.emberHot), alpha * burn);
    g.fillCircle(tip.x, tip.y, 1);
    g.fillStyle(col(SIL.ember), 0.25 * alpha * burn);
    g.fillCircle(tip.x, tip.y, 3.5);
    // A thin ribbon of smoke always, and every few seconds a puff.
    g.lineStyle(1, col(SIL.smoke), 0.35 * alpha);
    g.beginPath();
    g.moveTo(tip.x, tip.y);
    for (let i = 1; i <= 6; i++) g.lineTo(tip.x + Math.sin(t * 2 + i * 0.9) * 2.2, tip.y - i * 3.2);
    g.strokePath();
    this.nextPuff -= this.scene.game.loop.delta / 1000;
    if (this.nextPuff <= 0) {
      this.nextPuff = 1.6 + Math.random() * 2.2;
      this.puffs.push({ x: tip.x, y: tip.y - 2, vx: side * (4 + Math.random() * 6), born: t, r: 2.5 + Math.random() * 1.5 });
    }
    this.puffs = this.puffs.filter((p) => t - p.born < 1.8);
    for (const p of this.puffs) {
      const k = (t - p.born) / 1.8;
      const px = p.x + p.vx * k * 1.8 + Math.sin(k * 6) * 2;
      const py = p.y - k * 26;
      const r = p.r + k * 6;
      g.fillStyle(col(SIL.smoke), 0.55 * (1 - k) * alpha);
      g.fillCircle(px, py, r);
      g.fillCircle(px + r * 0.7, py + r * 0.2, r * 0.7);
      g.fillCircle(px - r * 0.6, py + r * 0.3, r * 0.6);
    }
  }

  protected drawExtras(g: Gfx, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    const look = this.facing;
    const side = Math.cos(look) < 0 ? -1 : 1;
    const bob = Math.sin(t * 2.6) * 1.1;

    // ── The gash over the left eye: an inked X across the eye and a red cut through the brow. ──
    const ex = x - 7.2 + Math.cos(look) * 2.4;
    const ey = y - 4 + Math.sin(look) * 2.0 + bob;
    g.fillStyle(col(SIL.chalk), alpha);
    g.fillCircle(ex, ey, 4.8);
    g.lineStyle(2, col(SIL.ink), alpha);
    g.lineBetween(ex - 3.6, ey - 3.6, ex + 3.6, ey + 3.6);
    g.lineBetween(ex - 3.6, ey + 3.6, ex + 3.6, ey - 3.6);
    g.lineStyle(2.2, col(SIL.redDeep), alpha);
    g.lineBetween(ex - 5, ey - 10, ex + 4, ey + 9);
    g.lineStyle(1, col(SIL.red), alpha);
    g.lineBetween(ex - 4.6, ey - 9.4, ex + 3.6, ey + 8.4);
    // Stitches across the cut.
    g.lineStyle(0.8, col(SIL.ink), alpha * 0.9);
    for (let i = 0; i < 3; i++) {
      const k = 0.2 + i * 0.3;
      const cx = ex - 5 + 9 * k;
      const cy = ey - 10 + 19 * k;
      g.lineBetween(cx - 2, cy + 1, cx + 2, cy - 1);
    }

    // Mastered: the cut eye burns red behind its stitches.
    if (this.mastered) {
      g.fillStyle(col(SIL.red), alpha * (0.35 + 0.15 * Math.sin(t * 3)));
      g.fillCircle(ex, ey, 7);
      g.fillStyle(col(SIL.red), alpha);
      g.fillCircle(ex, ey, 2.4);
      g.fillStyle(col(SIL.hollow), alpha);
      g.fillCircle(ex, ey, 0.9);
      drawCollar(g, col, x, y, alpha, this.quiet);
    }

    // ── Cigarette from the corner of the mouth, its ember breathing. Put out to go quiet. ──
    if (this.quiet < 0.5) this.drawSmoke(g, x, y, side, alpha);
    else this.puffs = [];

    // ── The black fedora, tipped low, with a white band. ──
    const tilt = side * 0.08;
    const hx = x + side * 1.5;
    const hy = y - 15;
    g.fillStyle(col(SIL.ink), alpha);
    poly(g, hx, hy, tilt, [[-27, 1], [-20, -3], [20, -3], [27, 1], [20, 4], [-20, 4]]);
    poly(g, hx, hy, tilt, [[-15, -2], [-13, -15], [-5, -19], [0, -15], [5, -19], [13, -15], [15, -2]]);
    g.fillStyle(col(SIL.chalk), alpha);
    poly(g, hx, hy, tilt, [[-15, -2], [15, -2], [14.4, -6], [-14.4, -6]]);
    g.fillStyle(col(SIL.inkSoft), alpha);
    poly(g, hx, hy, tilt, [[-12, -9], [-10, -14], [-4, -16], [-6, -10]]);
    if (this.mastered) {
      g.fillStyle(col(SIL.red), alpha);
      poly(g, hx, hy, tilt, [[-15, -2], [15, -2], [14.4, -6], [-14.4, -6]]);
      // A long black feather with a red spine in the band.
      g.fillStyle(col(SIL.ink), alpha);
      poly(g, hx, hy, tilt, [[side * 11, -4], [side * 17, -14], [side * 26, -24], [side * 24, -12], [side * 15, -3]]);
      g.lineStyle(1.4, col(SIL.red), alpha);
      g.lineBetween(hx + side * 12, hy - 4, hx + side * 24, hy - 21);
    }

    // ── The weapons: pistol in the right hand along the aim, dagger reverse-grip in the left. ──
    const gunAng = this.loading > 0 ? look - side * 1.2 : look;
    if (this.quiet >= 0.5) drawSmg(g, col, this.armX[1], this.armY[1], this.magLoad > 0 ? look - side * 0.5 : look, alpha, this.mag, this.magLoad);
    else {
      drawPistol(g, col, this.armX[1], this.armY[1], gunAng, alpha, this.hollow);
      if (this.can > 0) drawSuppressor(g, col, this.armX[1], this.armY[1], gunAng, alpha, this.can);
    }
    // Reverse grip: the pommel leads along the aim and the blade lies back along the forearm.
    drawDagger(g, col, this.armX[0], this.armY[0], look + 0.3 * side, alpha, this.glint);
    if (this.loading > 0) {
      // Five rounds feeding up into the gun one by one.
      const n = Math.floor(this.loading * 5);
      for (let i = 0; i < 5; i++) {
        const p = rot(this.armX[1], this.armY[1], gunAng, -4 + i * 3.4, 9);
        g.fillStyle(col(i < n ? SIL.hollow : SIL.greyDark), alpha * (i < n ? 1 : 0.5));
        g.fillCircle(p.x, p.y, 1.5);
      }
    }
  }
}

// ── Shots ──────────────────────────────────────────────────────────────────

/** A pistol round in flight with a short tracer. Hollow points are bright white and haloed. */
export function drawBullet(g: Gfx, col: SilenceColorFn, x: number, y: number, ang: number, hollow: boolean, barrage: boolean): void {
  const len = hollow ? 20 : barrage ? 12 : 15;
  const tx = x - Math.cos(ang) * len;
  const ty = y - Math.sin(ang) * len;
  g.lineStyle(hollow ? 3 : 2, col(hollow ? SIL.hollow : SIL.grey), hollow ? 0.55 : 0.4);
  g.lineBetween(tx, ty, x, y);
  if (hollow) {
    g.fillStyle(col(SIL.hollow), 0.3);
    g.fillCircle(x, y, 6);
  }
  g.fillStyle(col(hollow ? SIL.hollow : barrage ? SIL.paper : SIL.steel), 1);
  poly(g, x, y, ang, [[-3, -1.6], [2, -1.6], [4, 0], [2, 1.6], [-3, 1.6]]);
  g.lineStyle(0.8, col(SIL.ink), 0.9);
  const a = rot(x, y, ang, -3, -1.6);
  const b = rot(x, y, ang, -3, 1.6);
  g.lineBetween(a.x, a.y, b.x, b.y);
}

/** Muzzle flash: a white star and a puff of grey. */
export function drawMuzzle(g: Gfx, col: SilenceColorFn, x: number, y: number, ang: number, k: number, hollow: boolean): void {
  const a = 1 - k;
  g.fillStyle(col(SIL.smoke), 0.4 * a);
  g.fillCircle(x + Math.cos(ang) * (6 + k * 10), y + Math.sin(ang) * (6 + k * 10) - k * 6, 4 + k * 6);
  if (k > 0.45) return;
  const f = 1 - k / 0.45;
  g.fillStyle(col(hollow ? SIL.hollow : SIL.emberHot), f);
  poly(g, x, y, ang, [[0, -3 * f], [13 * f, 0], [0, 3 * f], [4 * f, 0]]);
  poly(g, x, y, ang + 0.9, [[0, -1.5], [7 * f, 0], [0, 1.5]]);
  poly(g, x, y, ang - 0.9, [[0, -1.5], [7 * f, 0], [0, 1.5]]);
}

/** The knife's stab: a thrusting white streak with a black edge, and a short crescent. */
export function drawStab(g: Gfx, col: SilenceColorFn, x: number, y: number, ang: number, reach: number, k: number, seed: number): void {
  const a = 1 - k;
  const thrust = Math.min(1, k * 3);
  const tipD = 14 + reach * thrust;
  // Crescent of the swing.
  g.lineStyle(5 * a, col(SIL.ink), 0.8 * a);
  g.beginPath();
  g.arc(x, y, tipD * 0.8, ang - 0.55, ang + 0.55);
  g.strokePath();
  g.lineStyle(2.4 * a, col(SIL.chalk), a);
  g.beginPath();
  g.arc(x, y, tipD * 0.8, ang - 0.45 + seed * 0.02, ang + 0.45);
  g.strokePath();
  // The thrust streak.
  g.fillStyle(col(SIL.chalk), a);
  poly(g, x, y, ang, [[14, -3 * a], [tipD, 0], [14, 3 * a]]);
  g.lineStyle(1, col(SIL.ink), a);
  const p = rot(x, y, ang, 16, 0);
  const q = rot(x, y, ang, tipD, 0);
  g.lineBetween(p.x, p.y, q.x, q.y);
}

// ── Marks ──────────────────────────────────────────────────────────────────

/** Hollow Point's mark: a big red plus, outlined in black, floating over the body. */
export function drawPlusMark(g: Gfx, col: SilenceColorFn, x: number, y: number, r: number, t: number, alpha: number): void {
  const s = 1 + 0.08 * Math.sin(t * 6);
  const L = 11 * s;
  const W = 4 * s;
  const cy = y - r - 16;
  g.fillStyle(col(SIL.ink), 0.9 * alpha);
  g.fillRect(x - L - 1.5, cy - W - 1.5, (L + 1.5) * 2, (W + 1.5) * 2);
  g.fillRect(x - W - 1.5, cy - L - 1.5, (W + 1.5) * 2, (L + 1.5) * 2);
  g.fillStyle(col(SIL.red), alpha);
  g.fillRect(x - L, cy - W, L * 2, W * 2);
  g.fillRect(x - W, cy - L, W * 2, L * 2);
  g.fillStyle(col(SIL.hollow), 0.5 * alpha);
  g.fillRect(x - L + 1, cy - W + 1, L - 2, 1.5);
  // A faint red ring on the body too, so a marked target reads from anywhere.
  g.lineStyle(1.5, col(SIL.red), 0.45 * alpha);
  g.strokeCircle(x, y, r + 5);
}

/** Muffle's slices: thin red cuts scattered over the body, one per bullet that landed. */
export function drawSlices(g: Gfx, col: SilenceColorFn, x: number, y: number, r: number, n: number, t: number, alpha: number): void {
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + 0.3;
    const d = r * (0.25 + 0.65 * ((i * 0.618) % 1));
    const cx = x + Math.cos(a) * d;
    const cy = y + Math.sin(a) * d * 0.9;
    const ang = 0.7 + (i % 3) * 0.5;
    const L = 5 + (i % 2) * 2;
    const pulse = 0.75 + 0.25 * Math.sin(t * 8 + i);
    g.lineStyle(2.6, col(SIL.bloodDark), alpha);
    g.lineBetween(cx - Math.cos(ang) * L, cy - Math.sin(ang) * L, cx + Math.cos(ang) * L, cy + Math.sin(ang) * L);
    g.lineStyle(1.4, col(SIL.red), alpha * pulse);
    g.lineBetween(cx - Math.cos(ang) * L, cy - Math.sin(ang) * L, cx + Math.cos(ang) * L, cy + Math.sin(ang) * L);
  }
}

/**
 * Deadly Focus: a black-and-white aura round the focused target — alternating ink and chalk
 * blades that turn, thicken and multiply as `k` (0…1, the stacks) builds.
 */
export function drawFocusAura(g: Gfx, col: SilenceColorFn, x: number, y: number, r: number, k: number, t: number, alpha: number): void {
  const n = 6 + Math.round(k * 10);
  const R = r + 8 + k * 6;
  g.lineStyle(1.2 + k * 2, col(SIL.ink), (0.35 + 0.4 * k) * alpha);
  g.strokeCircle(x, y, R);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + t * (0.8 + k * 1.6) * (i % 2 ? 1 : -1) * 0.5;
    const h = 5 + k * 9 + Math.sin(t * 5 + i) * 1.5;
    g.fillStyle(col(i % 2 ? SIL.chalk : SIL.ink), (0.5 + 0.45 * k) * alpha);
    poly(g, x + Math.cos(a) * R, y + Math.sin(a) * R, a, [[0, -2.4], [h, 0], [0, 2.4]]);
  }
  if (k > 0.5) {
    g.lineStyle(1, col(SIL.chalk), (k - 0.5) * 1.2 * alpha);
    g.strokeCircle(x, y, R + 4 + Math.sin(t * 7) * 1.5);
  }
}

/** Silenced: a grey X over the head. */
export function drawSilenceX(g: Gfx, col: SilenceColorFn, x: number, y: number, r: number, t: number, alpha: number): void {
  const cy = y - r - 14 + Math.sin(t * 3) * 1.2;
  const L = 7;
  g.lineStyle(5, col(SIL.ink), 0.7 * alpha);
  g.lineBetween(x - L, cy - L, x + L, cy + L);
  g.lineBetween(x - L, cy + L, x + L, cy - L);
  g.lineStyle(3, col(SIL.grey), alpha);
  g.lineBetween(x - L, cy - L, x + L, cy + L);
  g.lineBetween(x - L, cy + L, x + L, cy - L);
}

// ── Sanctuary ──────────────────────────────────────────────────────────────

/**
 * Sanctuary on the ground: an inked ring with tally ticks, hairline cracks spreading from the
 * centre, and the dagger standing in the floor where it was driven. `life` fades it out.
 */
export function drawSanctuary(g: Gfx, col: SilenceColorFn, x: number, y: number, R: number, t: number, born: number, life: number, seed: number, flat: boolean): void {
  const grow = Math.min(1, born * 4);
  const r = R * Phaser.Math.Easing.Back.Out(grow);
  // Without WebGL the lens can't grey the zone: wash it pale instead.
  g.fillStyle(col(SIL.chalk), (flat ? 0.32 : 0.06) * life);
  g.fillCircle(x, y, r);
  g.lineStyle(3, col(SIL.ink), 0.85 * life);
  g.strokeCircle(x, y, r);
  g.lineStyle(1.2, col(SIL.chalk), 0.7 * life);
  g.strokeCircle(x, y, r - 4);
  // Ticks round the rim, turning slowly.
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU + t * 0.08;
    const L = i % 3 === 0 ? 8 : 4;
    g.lineStyle(i % 3 === 0 ? 2 : 1, col(SIL.ink), 0.7 * life);
    g.lineBetween(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4), x + Math.cos(a) * (r - 4 - L), y + Math.sin(a) * (r - 4 - L));
  }
  // Cracks from where the blade went in.
  for (let i = 0; i < 7; i++) {
    let a = seed * 3 + (i / 7) * TAU;
    let px = x;
    let py = y;
    g.lineStyle(1.4, col(SIL.ink), 0.6 * life);
    g.beginPath();
    g.moveTo(px, py);
    const steps = 4;
    for (let s = 1; s <= steps; s++) {
      a += Math.sin(seed * 7 + i * 3 + s) * 0.45;
      const d = (r * 0.42 * grow) / steps;
      px += Math.cos(a) * d;
      py += Math.sin(a) * d;
      g.lineTo(px, py);
    }
    g.strokePath();
  }
  // The dagger, buried to the guard.
  g.fillStyle(col(SIL.ink), 0.35 * life);
  g.fillEllipse(x, y + 2, 14, 5);
  g.fillStyle(col(SIL.steel), life);
  poly(g, x, y, -Math.PI / 2, [[0, -2], [4, -1.6], [4, 1.6], [0, 2]]);
  g.fillStyle(col(SIL.greyDark), life);
  g.fillRect(x - 5, y - 6, 10, 2);
  g.fillStyle(col(SIL.ink), life);
  g.fillRect(x - 1.8, y - 16, 3.6, 10);
  g.fillCircle(x, y - 17, 2.6);
  // A white glint running up the handle now and then.
  const gl = Math.max(0, Math.sin(t * 1.7 + seed) - 0.85) * 6;
  if (gl > 0) {
    g.fillStyle(col(SIL.hollow), gl * life);
    g.fillCircle(x, y - 12, 2);
  }
}

// ── Detonation and dash ────────────────────────────────────────────────────

/**
 * Deadly Focus going off: shards of black and white thrown outward; with two marks a red ring
 * joins them, with all three a red shockwave and a crack of white at the centre.
 */
export function drawDetonation(g: Gfx, col: SilenceColorFn, x: number, y: number, count: number, k: number, seed: number): void {
  const a = 1 - k;
  const e = Phaser.Math.Easing.Cubic.Out(k);
  const R = 30 + count * 18;
  const n = 6 + count * 4;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + seed;
    const d = R * e * (0.6 + 0.4 * ((i * 0.37) % 1));
    g.fillStyle(col(i % 2 ? SIL.chalk : SIL.ink), a);
    poly(g, x + Math.cos(ang) * d, y + Math.sin(ang) * d, ang, [[-4, -2], [6 + count * 2, 0], [-4, 2]]);
  }
  if (count >= 2) {
    g.lineStyle(4 * a, col(SIL.red), a);
    g.strokeCircle(x, y, R * e);
  }
  if (count >= 3) {
    g.lineStyle(8 * a, col(SIL.redDeep), 0.6 * a);
    g.strokeCircle(x, y, R * 1.4 * e);
    g.fillStyle(col(SIL.hollow), a * (1 - e));
    g.fillCircle(x, y, 18 * (1 - k));
  }
}

/** A dash streak: ink with a white edge. */
export function drawDashStreak(g: Gfx, col: SilenceColorFn, x1: number, y1: number, x2: number, y2: number, a: number): void {
  g.lineStyle(14 * a, col(SIL.ink), 0.35 * a);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(3 * a, col(SIL.chalk), 0.8 * a);
  g.lineBetween(x1, y1, x2, y2);
}

/** Muffle's execution ring: a white circle closing on the victim, the mark ring red while it counts. */
export function drawExecRing(g: Gfx, col: SilenceColorFn, x: number, y: number, r: number, markR: number, inWindow: boolean, alpha: number): void {
  g.lineStyle(1.6, col(SIL.grey), alpha * 0.7);
  g.strokeCircle(x, y, markR);
  g.lineStyle(inWindow ? 6 : 3.4, col(SIL.ink), alpha * 0.8);
  g.strokeCircle(x, y, Math.max(markR * 0.6, r));
  g.lineStyle(inWindow ? 3.5 : 2, col(inWindow ? SIL.red : SIL.chalk), alpha);
  g.strokeCircle(x, y, Math.max(markR * 0.6, r));
}

/** The five stab tallies under the execution ring: filled red for a hit, a grey dash for a miss. */
export function drawExecTally(g: Gfx, col: SilenceColorFn, x: number, y: number, results: boolean[], total: number): void {
  for (let i = 0; i < total; i++) {
    const px = x + (i - (total - 1) / 2) * 12;
    g.fillStyle(col(SIL.ink), 0.8);
    g.fillCircle(px, y, 4.6);
    if (i < results.length) {
      g.fillStyle(col(results[i] ? SIL.red : SIL.greyDark), 1);
      g.fillCircle(px, y, 3.4);
    } else {
      g.lineStyle(1, col(SIL.chalk), 0.8);
      g.strokeCircle(px, y, 3.2);
    }
  }
}

// ── Blood ──────────────────────────────────────────────────────────────────

/** A blood stain on the floor: a lumpy pool with a few satellite drops. */
export function drawStain(g: Gfx, col: SilenceColorFn, x: number, y: number, r: number, seed: number, alpha: number): void {
  g.fillStyle(col(SIL.bloodDark), 0.85 * alpha);
  g.fillEllipse(x, y, r * 2.2, r * 1.3);
  g.fillStyle(col(SIL.blood), 0.9 * alpha);
  for (let i = 0; i < 5; i++) {
    const a = seed * 5 + i * 1.3;
    g.fillEllipse(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.25, r * 1.1, r * 0.65);
  }
  for (let i = 0; i < 4; i++) {
    const a = seed * 11 + i * 1.7;
    const d = r * (1.3 + ((seed * (i + 3)) % 0.8));
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.55, 1 + ((i + seed) % 1.6));
  }
  g.fillStyle(0xffffff, 0.18 * alpha);
  g.fillEllipse(x - r * 0.3, y - r * 0.2, r * 0.6, r * 0.22);
}

/** A droplet of a blood spurt in flight. */
export function drawDrop(g: Gfx, col: SilenceColorFn, x: number, y: number, vx: number, vy: number, r: number, alpha: number): void {
  const ang = Math.atan2(vy, vx);
  const stretch = Math.min(3, Math.hypot(vx, vy) / 120);
  g.fillStyle(col(SIL.blood), alpha);
  poly(g, x, y, ang, [[-r * (1 + stretch), 0], [0, -r], [r, 0], [0, r]]);
}
