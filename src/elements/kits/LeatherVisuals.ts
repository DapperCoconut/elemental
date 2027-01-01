import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Leather's art: the cowboy rig, and every Graphics painter `LeatherKit` calls each frame — the
 * braided whip and its crack, the revolver spinning on its strap, bullets and muzzle flashes, the
 * lasso (flying loop, rope and noose), the branding iron and the mark it leaves, brand fire, the
 * quick-reload dial with its red-hot cylinder, the leather horse, its flying strands, and the
 * hunting rifle. Nothing here owns state beyond the rig.
 */

export type LeatherColorFn = ColorFn;

/** Palette. Run every colour through the owner's `LeatherColorFn` so skins can recolour it. */
export const LEATHER = {
  hide: 0x8b5a2b,
  hideDark: 0x5a3618,
  hideDeep: 0x3a220e,
  hideLight: 0xb7814a,
  tan: 0xd6a66a,
  stitch: 0xf0d9a8,
  hat: 0x6b4423,
  hatDark: 0x3e2512,
  band: 0x2a1a10,
  concho: 0xd9dde2,
  steel: 0x9aa3ad,
  steelDark: 0x4a5058,
  steelLight: 0xdfe5ea,
  grip: 0x7a3b1c,
  brass: 0xd4a640,
  ember: 0xff7a1a,
  flame: 0xffb02e,
  hot: 0xfff1a8,
  char: 0x2a160c,
  rope: 0xc9a26b,
  ropeDark: 0x8a6a3f,
  bandana: 0xb3261e,
  bandanaDark: 0x6e1410,
  mustache: 0x3b2414,
  gold: 0xffd75e,
  smoke: 0x9a948c,
  white: 0xfff8ec,
};

const LEATHER_AVATAR: AvatarSpec = {
  // Worn leather gloves with a pale palm.
  hands: [
    { r: 8.5, color: LEATHER.hideDark, alpha: 0.95 },
    { r: 7, color: LEATHER.hide, alpha: 1 },
    { r: 3, color: LEATHER.tan, alpha: 0.55, ox: -2, oy: -2 },
  ],
  eyeWhite: 0xfff8ec,
  eyePupil: 0x2a1a10,
  squash: { div: 12, x: 0.4, y: 0.22 },
};

/** Deterministic 0..1 noise from a seed and an index. */
export function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** A local frame: (forward, side) offsets from (x, y) along `ang`, back to world. */
export function frame(x: number, y: number, ang: number): (f: number, s: number) => { x: number; y: number } {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return (fw, sd) => ({ x: x + c * fw - s * sd, y: y + s * fw + c * sd });
}

export function poly(g: Phaser.GameObjects.Graphics, pts: { x: number; y: number }[]): void {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fillPath();
}

export function star(g: Phaser.GameObjects.Graphics, x: number, y: number, ro: number, ri: number, rot: number, n = 5): void {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? ro : ri;
    const a = rot + (i / (n * 2)) * TAU - Math.PI / 2;
    if (i === 0) g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
  g.fillPath();
}

// ── The rig ──────────────────────────────────────────────────────────────────

/**
 * The cowboy. The orb is his sun-browned face; on it sit a wide-brimmed leather hat with a
 * concho band, a bushy mustache, a red bandana and the collar of a fringed leather jacket, two
 * boots peeking out under him, and a holstered revolver on his hip (empty while the gun is out
 * on its strap). Riding, he swaps the revolver for the hunting rifle. Mastered: a gold sheriff's
 * star on the jacket and a gold hat band.
 */
export class LeatherAvatar extends BaseAvatar {
  private lastX = NaN;
  private lastY = NaN;
  private velAng = 0;
  private speed = 0;
  /** The revolver is out on the Barrel Whip strap: the holster hangs empty. */
  gunOut = false;
  /** Riding the leather horse: the boots tuck up into stirrups. */
  riding = false;
  /** Rifle rounds left while riding (drawn as brass pips on the stock), or -1 for no rifle. */
  rifleAmmo = -1;
  rifleAim = 0;
  /** 0…1 recoil kick on the rifle. */
  recoil = 0;

  constructor(scene: Phaser.Scene, tint: LeatherColorFn, depth = 6) {
    super(scene, tint, depth, LEATHER_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    if (Number.isFinite(this.lastX) && delta > 0) {
      const dx = x - this.lastX;
      const dy = y - this.lastY;
      const sp = Math.hypot(dx, dy) / (delta / 1000);
      this.speed += (sp - this.speed) * 0.2;
      if (sp > 10) this.velAng = Math.atan2(dy, dx);
    }
    this.lastX = x;
    this.lastY = y;
    this.recoil = Math.max(0, this.recoil - delta / 220);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    const c = on ? LEATHER.gold : LEATHER.hideDark;
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(c), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    // Warm dusty glow and a ground shadow.
    g.fillStyle(this.tint(LEATHER.tan), 0.14 * a);
    g.fillCircle(x, y, 27);
    g.fillStyle(this.tint(LEATHER.hideDeep), 0.28 * a);
    g.fillEllipse(x, y + 20, 36, 9);
    // Boots, under the body so the orb sits on them.
    if (!this.riding) {
      const step = Math.min(1, this.speed / 140);
      for (const side of [-1, 1]) {
        const lift = Math.sin(this.t * 12 + (side > 0 ? 0 : Math.PI)) * 3 * step;
        const bx = x + side * 8;
        const by = y + 19 - Math.max(0, lift);
        g.fillStyle(this.tint(LEATHER.hideDeep), a);
        g.fillRoundedRect(bx - 5, by - 6, 10, 9, 3);
        // Toe pointing out, heel and a spur.
        g.fillStyle(this.tint(LEATHER.hideDark), a);
        g.fillEllipse(bx + side * 3, by + 2, 11, 5);
        g.fillStyle(this.tint(LEATHER.steel), a);
        g.fillCircle(bx - side * 5.5, by + 1, 1.8);
      }
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    const look = this.facing;

    // ── Jacket collar and fringe along the bottom of the orb. ──
    g.fillStyle(col(LEATHER.hide), alpha);
    g.beginPath();
    g.moveTo(x - 19, y + 8);
    g.lineTo(x - 7, y + 4);
    g.lineTo(x, y + 13);
    g.lineTo(x + 7, y + 4);
    g.lineTo(x + 19, y + 8);
    g.lineTo(x + 16, y + 17);
    g.lineTo(x - 16, y + 17);
    g.closePath();
    g.fillPath();
    g.lineStyle(1, col(LEATHER.stitch), 0.75 * alpha);
    g.lineBetween(x - 16, y + 9.5, x - 7, y + 6.5);
    g.lineBetween(x + 16, y + 9.5, x + 7, y + 6.5);
    // Fringe: little strips that swing as he moves.
    const swing = Math.sin(t * 9) * Math.min(1, this.speed / 160) * 2.5;
    g.lineStyle(1.4, col(LEATHER.hideDark), alpha);
    for (let i = -4; i <= 4; i++) {
      const fx = x + i * 3.6;
      g.lineBetween(fx, y + 16.5, fx + swing + i * 0.2, y + 21.5);
    }
    // Bandana knot at the throat.
    g.fillStyle(col(LEATHER.bandanaDark), alpha);
    g.fillTriangle(x - 6, y + 6, x + 6, y + 6, x, y + 13);
    g.fillStyle(col(LEATHER.bandana), alpha);
    g.fillTriangle(x - 5, y + 5.5, x + 5, y + 5.5, x, y + 11.5);
    g.fillStyle(col(LEATHER.white), 0.7 * alpha);
    g.fillCircle(x - 1.5, y + 7.5, 0.8);
    g.fillCircle(x + 2, y + 8.5, 0.8);
    // Mastered: a gold sheriff's star on the jacket.
    if (this.mastered) {
      g.fillStyle(col(LEATHER.gold), alpha);
      star(g, x - 12, y + 12, 4.6, 2.2, 0, 6);
      g.fillStyle(col(LEATHER.white), 0.8 * alpha);
      g.fillCircle(x - 12.6, y + 11.4, 0.9);
    }

    // ── Holster on the hip (the revolver's grip sticks out unless it's on the strap). ──
    const hx = x + 17;
    const hy = y + 9;
    g.fillStyle(col(LEATHER.hideDark), alpha);
    g.fillRoundedRect(hx - 3.5, hy - 2, 7, 11, 2);
    g.lineStyle(0.8, col(LEATHER.stitch), 0.7 * alpha);
    g.strokeRoundedRect(hx - 2.5, hy - 1, 5, 9, 1.5);
    if (!this.gunOut && this.rifleAmmo < 0) {
      g.fillStyle(col(LEATHER.grip), alpha);
      g.fillRoundedRect(hx - 1, hy - 8, 5, 8, 2);
      g.fillStyle(col(LEATHER.steel), alpha);
      g.fillRect(hx - 2, hy - 2.5, 6, 2);
    }

    // ── Mustache under the eyes, turned a little toward the aim. ──
    const mx = x + Math.cos(look) * 1.6;
    const my = y + 3.5 + Math.sin(look) * 1.2;
    g.fillStyle(col(LEATHER.mustache), alpha);
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(mx, my - 1);
      g.lineTo(mx + side * 5, my - 1.8);
      g.lineTo(mx + side * 9, my + 1.5);
      g.lineTo(mx + side * 7.5, my + 2.6);
      g.lineTo(mx + side * 4, my + 1.2);
      g.lineTo(mx, my + 1.6);
      g.closePath();
      g.fillPath();
    }

    // ── The hat: a wide brim and a pinched crown, tilted a touch toward the aim. ──
    const hyBase = y - 14;
    const bob = Math.sin(t * 2.4) * 0.8;
    const tilt = Math.cos(look) * 2;
    g.fillStyle(col(LEATHER.hatDark), alpha);
    g.fillEllipse(x + tilt, hyBase + bob + 1.5, 50, 15);
    g.fillStyle(col(LEATHER.hat), alpha);
    g.fillEllipse(x + tilt, hyBase + bob, 48, 13);
    // The brim curls up at both sides.
    g.fillStyle(col(LEATHER.hatDark), alpha);
    g.fillEllipse(x + tilt - 22, hyBase + bob - 2.5, 8, 6);
    g.fillEllipse(x + tilt + 22, hyBase + bob - 2.5, 8, 6);
    // Crown.
    g.fillStyle(col(LEATHER.hat), alpha);
    g.fillRoundedRect(x + tilt - 13, hyBase + bob - 14, 26, 14, 5);
    g.fillStyle(col(LEATHER.hatDark), 0.8 * alpha);
    g.fillTriangle(x + tilt - 3, hyBase + bob - 14, x + tilt + 3, hyBase + bob - 14, x + tilt, hyBase + bob - 9);
    g.lineStyle(1, col(LEATHER.hideLight), 0.6 * alpha);
    g.lineBetween(x + tilt - 10, hyBase + bob - 12, x + tilt - 10, hyBase + bob - 4);
    // Band with conchos (gold when mastered).
    const bandCol = this.mastered ? LEATHER.gold : LEATHER.band;
    g.fillStyle(col(bandCol), alpha);
    g.fillRect(x + tilt - 13, hyBase + bob - 4.5, 26, 3.5);
    g.fillStyle(col(this.mastered ? LEATHER.white : LEATHER.concho), alpha);
    for (const cx of [-8, 0, 8]) g.fillCircle(x + tilt + cx, hyBase + bob - 2.8, 1.3);

    // ── Riding: the hunting rifle levelled along the aim, brass rounds on the stock. ──
    if (this.rifleAmmo >= 0) drawRifleHeld(g, col, x, y, this.rifleAim, this.rifleAmmo, this.recoil, alpha);
  }

  protected emitTrail(x: number, y: number): void {
    const s = this.scene.add.circle(x, y, 2, this.tint(LEATHER.tan), 0.6).setDepth(5.5);
    this.scene.tweens.add({ targets: s, y: y + 6, alpha: 0, duration: 360, onComplete: () => s.destroy() });
  }
}

/** The hunting rifle in his hands: long walnut stock, blued barrel, a scope, brass pips. */
function drawRifleHeld(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, ang: number, ammo: number, recoil: number, alpha: number,
): void {
  const back = recoil * 6;
  const P = frame(x, y + 2, ang);
  // Stock.
  g.fillStyle(col(LEATHER.grip), alpha);
  poly(g, [P(-14 - back, -3), P(4 - back, -2.4), P(4 - back, 2.4), P(-12 - back, 5), P(-16 - back, 2)]);
  // Receiver and barrel.
  g.fillStyle(col(LEATHER.steelDark), alpha);
  poly(g, [P(2 - back, -2.6), P(14 - back, -2.6), P(14 - back, 2.6), P(2 - back, 2.6)]);
  g.fillStyle(col(LEATHER.steel), alpha);
  poly(g, [P(14 - back, -1.4), P(46 - back, -1.2), P(46 - back, 1.2), P(14 - back, 1.4)]);
  // Scope.
  g.fillStyle(col(LEATHER.steelDark), alpha);
  poly(g, [P(6 - back, -5.5), P(20 - back, -5.5), P(20 - back, -3), P(6 - back, -3)]);
  const lens = P(20 - back, -4.25);
  g.fillStyle(col(LEATHER.hot), 0.8 * alpha);
  g.fillCircle(lens.x, lens.y, 1.1);
  // Rounds left.
  for (let i = 0; i < Math.max(3, ammo); i++) {
    const p = P(-9 - back + i * 4, 4.5);
    g.fillStyle(col(i < ammo ? LEATHER.brass : LEATHER.hideDeep), alpha * (i < ammo ? 1 : 0.6));
    g.fillCircle(p.x, p.y, 1.5);
  }
}

// ── Whip (Click) ─────────────────────────────────────────────────────────────

/**
 * The bullwhip, from the handle (`pts[0]`) to the popper at the tip: a braided taper drawn as
 * overlapping round stamps, thick at the handle and thread-thin at the end, with braid ticks.
 */
export function drawWhip(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, pts: { x: number; y: number }[], alpha: number, crackGlow: number,
): void {
  const n = pts.length;
  if (n < 2) return;
  // Handle.
  const h0 = pts[0];
  const h1 = pts[1];
  const hAng = Math.atan2(h1.y - h0.y, h1.x - h0.x);
  const H = frame(h0.x, h0.y, hAng);
  g.fillStyle(col(LEATHER.hideDeep), alpha);
  poly(g, [H(-8, -3), H(6, -2.6), H(6, 2.6), H(-8, 3)]);
  g.fillStyle(col(LEATHER.brass), alpha);
  const knob = H(-8, 0);
  g.fillCircle(knob.x, knob.y, 2.6);
  // Thong.
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const k = i / (n - 1);
    const w = 4.2 * (1 - k) + 0.9;
    g.lineStyle(w + 1.4, col(LEATHER.hideDeep), alpha);
    g.lineBetween(a.x, a.y, b.x, b.y);
    g.lineStyle(w, col(k < 0.5 ? LEATHER.hide : LEATHER.hideLight), alpha);
    g.lineBetween(a.x, a.y, b.x, b.y);
    // Braid: little diagonal ticks along the thick half.
    if (k < 0.7 && i % 1 === 0) {
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const P = frame(mx, my, ang);
      const p1 = P(-1.6, -w * 0.45);
      const p2 = P(1.6, w * 0.45);
      g.lineStyle(0.8, col(LEATHER.hideDeep), 0.7 * alpha);
      g.lineBetween(p1.x, p1.y, p2.x, p2.y);
    }
  }
  // The popper (cracker) at the tip.
  const tip = pts[n - 1];
  const pre = pts[n - 2];
  const tAng = Math.atan2(tip.y - pre.y, tip.x - pre.x);
  const T = frame(tip.x, tip.y, tAng);
  g.lineStyle(1, col(LEATHER.stitch), alpha);
  const q1 = T(6, -1.6);
  const q2 = T(6, 1.6);
  g.lineBetween(tip.x, tip.y, q1.x, q1.y);
  g.lineBetween(tip.x, tip.y, q2.x, q2.y);
  if (crackGlow > 0) {
    g.fillStyle(col(LEATHER.hot), 0.6 * crackGlow * alpha);
    g.fillCircle(tip.x, tip.y, 4 + crackGlow * 4);
  }
}

/** The crack: a sharp white-gold starburst with a ring of dust. `k` 0→1 over its life. */
export function drawCrack(g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, k: number, seed: number, big: boolean): void {
  const a = 1 - k;
  const r = (big ? 22 : 13) * (0.5 + k);
  g.lineStyle(big ? 2.6 : 1.8, col(LEATHER.hot), a);
  const n = big ? 9 : 6;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + seed;
    const r0 = r * 0.35;
    const r1 = r * (0.8 + rnd(seed, i) * 0.5);
    g.lineBetween(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0, x + Math.cos(ang) * r1, y + Math.sin(ang) * r1);
  }
  if (big) {
    g.lineStyle(1.4, col(LEATHER.tan), 0.6 * a);
    g.strokeCircle(x, y, r * 1.2);
    g.fillStyle(col(LEATHER.white), 0.8 * a);
    star(g, x, y, r * 0.45, r * 0.15, seed, 4);
  }
}

/** A small stun spark ring over a stunned head. */
export function drawStun(g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, t: number, a: number): void {
  for (let i = 0; i < 3; i++) {
    const ang = t * 6 + (i / 3) * TAU;
    const sx = x + Math.cos(ang) * 13;
    const sy = y - 30 + Math.sin(ang) * 4;
    g.fillStyle(col(LEATHER.gold), a);
    star(g, sx, sy, 3.2, 1.3, ang, 4);
  }
}

// ── Barrel Whip (E) ──────────────────────────────────────────────────────────

/** The revolver, side-on, centred at (x, y) pointing along `ang`. `hot` 0…1 glows the barrel. */
export function drawRevolver(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, ang: number, scale: number, alpha: number, hot = 0,
): void {
  const P = frame(x, y, ang);
  const s = scale;
  // Grip.
  g.fillStyle(col(LEATHER.grip), alpha);
  poly(g, [P(-5 * s, -1 * s), P(-2 * s, -1 * s), P(-5 * s, 8 * s), P(-10 * s, 7 * s)]);
  // Frame + cylinder.
  g.fillStyle(col(LEATHER.steelDark), alpha);
  poly(g, [P(-6 * s, -3.5 * s), P(5 * s, -3.5 * s), P(5 * s, 2.5 * s), P(-6 * s, 2.5 * s)]);
  const cyl = P(0, -0.5 * s);
  g.fillStyle(col(hot > 0 ? LEATHER.ember : LEATHER.steel), alpha);
  g.fillCircle(cyl.x, cyl.y, 3.2 * s);
  g.fillStyle(col(LEATHER.steelDark), alpha);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.fillCircle(cyl.x + Math.cos(a) * 1.8 * s, cyl.y + Math.sin(a) * 1.8 * s, 0.6 * s);
  }
  // Barrel: steel, or white-hot when quick-reloading.
  const barrel = hot > 0 ? Phaser.Display.Color.Interpolate.ColorWithColor(
    Phaser.Display.Color.ValueToColor(col(LEATHER.steel)), Phaser.Display.Color.ValueToColor(col(LEATHER.ember)), 100, Math.round(hot * 100),
  ) : null;
  g.fillStyle(barrel ? Phaser.Display.Color.GetColor(barrel.r, barrel.g, barrel.b) : col(LEATHER.steel), alpha);
  poly(g, [P(5 * s, -2.6 * s), P(17 * s, -2.2 * s), P(17 * s, 0.4 * s), P(5 * s, 0.6 * s)]);
  if (hot > 0) {
    const m = P(11 * s, -1 * s);
    g.fillStyle(col(LEATHER.hot), 0.35 * hot * alpha);
    g.fillEllipse(m.x, m.y, 18 * s, 8 * s);
  }
  // Hammer + trigger guard.
  g.fillStyle(col(LEATHER.steelDark), alpha);
  const hm = P(-6.5 * s, -4 * s);
  g.fillCircle(hm.x, hm.y, 1.3 * s);
  g.lineStyle(0.9 * s, col(LEATHER.steelDark), alpha);
  const tg1 = P(-1 * s, 2.5 * s);
  const tg2 = P(2 * s, 5 * s);
  g.lineBetween(tg1.x, tg1.y, tg2.x, tg2.y);
}

/** The leather strap from the hand to the gun, with a gentle sag and stitching. */
export function drawStrap(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, hx: number, hy: number, gx: number, gy: number, t: number, alpha: number,
): void {
  const d = Math.hypot(gx - hx, gy - hy);
  const ang = Math.atan2(gy - hy, gx - hx);
  const sag = Math.min(18, d * 0.08) * (0.8 + Math.sin(t * 7) * 0.2);
  const steps = 10;
  let px = hx;
  let py = hy;
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const off = Math.sin(k * Math.PI) * sag;
    const x = hx + (gx - hx) * k - Math.sin(ang) * off;
    const y = hy + (gy - hy) * k + Math.cos(ang) * off;
    g.lineStyle(3.4, col(LEATHER.hideDeep), alpha);
    g.lineBetween(px, py, x, y);
    g.lineStyle(2.2, col(LEATHER.hide), alpha);
    g.lineBetween(px, py, x, y);
    if (i % 2 === 0) {
      g.fillStyle(col(LEATHER.stitch), 0.7 * alpha);
      g.fillCircle(x, y, 0.7);
    }
    px = x;
    py = y;
  }
}

export function drawBullet(g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, ang: number): void {
  const P = frame(x, y, ang);
  g.lineStyle(2, col(LEATHER.flame), 0.35);
  const tail = P(-14, 0);
  g.lineBetween(tail.x, tail.y, x, y);
  g.fillStyle(col(LEATHER.brass), 1);
  poly(g, [P(-3, -1.6), P(2, -1.6), P(4, 0), P(2, 1.6), P(-3, 1.6)]);
}

export function drawMuzzle(g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, ang: number, k: number, big = false): void {
  const a = 1 - k;
  const P = frame(x, y, ang);
  const L = (big ? 22 : 12) * (0.6 + k * 0.6);
  g.fillStyle(col(LEATHER.flame), 0.85 * a);
  poly(g, [P(0, -3), P(L, 0), P(0, 3)]);
  g.fillStyle(col(LEATHER.hot), a);
  poly(g, [P(0, -1.5), P(L * 0.6, 0), P(0, 1.5)]);
  g.fillStyle(col(LEATHER.smoke), 0.35 * a);
  const s = P(L * 0.4 + k * 10, -k * 6);
  g.fillCircle(s.x, s.y, 3 + k * 5);
}

/** One band of the reload dial, as fractions of the sweep; `hot` is the flaming stretch in the middle of it (Hot Loads). */
export interface DialZone { from: number; to: number; hot: [number, number] | null }

/**
 * The quick-reload dial: a ring with a red-hot band (two under Brand Whip) and a hand sweeping round. The
 * flaming middle of a band burns white with tongues of fire standing off it. A cylinder sits in the middle and
 * heats as the hand nears a band; a section already landed turns gold; a fumbled reload goes dark and red.
 */
export function drawReloadDial(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, progress: number,
  zones: DialZone[], hits: (null | 'ok' | 'hot')[], failed: boolean, t: number, rifle: boolean,
): void {
  const fancy = zones.length > 1 || zones.some((z) => z.hot);
  const r = fancy ? 20 : 15;
  const start = -Math.PI / 2;
  const arc = (from: number, to: number, w: number, color: number, a: number): void => {
    g.lineStyle(w, col(color), a);
    g.beginPath();
    g.arc(x, y, r, start + from * TAU, start + to * TAU, false);
    g.strokePath();
  };
  g.fillStyle(col(LEATHER.hideDeep), 0.8);
  g.fillCircle(x, y, r + 4);
  g.lineStyle(2, col(failed ? LEATHER.bandana : LEATHER.hideLight), 0.9);
  g.strokeCircle(x, y, r);
  let near = 0;
  if (!failed) {
    zones.forEach((z, i) => {
      if (hits[i]) { arc(z.from, z.to, 6, LEATHER.gold, 1); arc(z.from, z.to, 2, hits[i] === 'hot' ? LEATHER.hot : LEATHER.white, 1); return; }
      near = Math.max(near, Phaser.Math.Clamp(1 - Math.abs(progress - (z.from + z.to) / 2) * 5, 0, 1));
      arc(z.from, z.to, 5, LEATHER.ember, 0.95);
      if (!z.hot) return;
      const mid = start + ((z.hot[0] + z.hot[1]) / 2) * TAU;
      const half = ((z.hot[1] - z.hot[0]) / 2) * TAU;
      for (let j = -2; j <= 2; j++) {
        const F = frame(x + Math.cos(mid + (j / 2) * half) * r, y + Math.sin(mid + (j / 2) * half) * r, mid + (j / 2) * half);
        const L = 9 - Math.abs(j) * 2 + Math.sin(t * 16 + j * 2 + i) * 2.4;
        g.fillStyle(col(LEATHER.flame), 0.95);
        poly(g, [F(0, -2.6), F(L, Math.sin(t * 11 + j)), F(0, 2.6)]);
      }
      arc(z.hot[0], z.hot[1], 8, LEATHER.hot, 1);
      arc(z.hot[0], z.hot[1], 3.5, LEATHER.white, 1);
    });
  }
  // The cylinder (or, on the horse, the rifle's brass), heating as the hand nears the band.
  g.fillStyle(col(near > 0.5 ? LEATHER.ember : LEATHER.steelDark), 1);
  g.fillCircle(x, y, rifle ? 7.5 : 6.5);
  g.fillStyle(col(near > 0.5 ? LEATHER.hot : rifle ? LEATHER.brass : LEATHER.steel), 1);
  if (rifle) for (let i = -1; i <= 1; i++) g.fillRoundedRect(x + i * 4 - 1.3, y - 4.5, 2.6, 9, 1.2);
  else {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + t * 2;
      g.fillCircle(x + Math.cos(a) * 3.8, y + Math.sin(a) * 3.8, 1.2);
    }
  }
  // The hand.
  const ha = start + progress * TAU;
  g.lineStyle(2, col(failed ? LEATHER.bandana : LEATHER.white), 1);
  g.lineBetween(x, y, x + Math.cos(ha) * (r + 3), y + Math.sin(ha) * (r + 3));
}

// ── Lasso (R) ────────────────────────────────────────────────────────────────

function ropeLine(g: Phaser.GameObjects.Graphics, col: LeatherColorFn, pts: { x: number; y: number }[], w: number, alpha: number): void {
  for (let i = 1; i < pts.length; i++) {
    g.lineStyle(w + 1.2, col(LEATHER.ropeDark), alpha);
    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  }
  for (let i = 1; i < pts.length; i++) {
    g.lineStyle(w, col(LEATHER.rope), alpha);
    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    // Twist ticks.
    if (i % 2 === 0) {
      const a = pts[i - 1];
      const b = pts[i];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const P = frame(b.x, b.y, ang);
      const p1 = P(-1.4, -w * 0.5);
      const p2 = P(1.4, w * 0.5);
      g.lineStyle(0.7, col(LEATHER.ropeDark), alpha);
      g.lineBetween(p1.x, p1.y, p2.x, p2.y);
    }
  }
}

/** A rope from (ax, ay) to (bx, by) sagging by `sag` px, wobbling with `t`. */
export function ropePoints(ax: number, ay: number, bx: number, by: number, sag: number, t: number, wob = 1): { x: number; y: number }[] {
  const ang = Math.atan2(by - ay, bx - ax);
  const pts: { x: number; y: number }[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const off = Math.sin(k * Math.PI) * sag + Math.sin(k * 9 + t * 8) * wob * Math.sin(k * Math.PI);
    pts.push({ x: ax + (bx - ax) * k - Math.sin(ang) * off, y: ay + (by - ay) * k + Math.cos(ang) * off + Math.sin(k * Math.PI) * sag * 0.4 });
  }
  return pts;
}

/** The loop in flight: a spinning oval of rope trailing a line back to the hand. */
export function drawLassoFlying(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, hx: number, hy: number, x: number, y: number, r: number, rot: number, t: number,
): void {
  ropeLine(g, col, ropePoints(hx, hy, x, y, 6, t), 2, 1);
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * TAU;
    pts.push({ x: x + Math.cos(a + rot) * r, y: y + Math.sin(a + rot) * r * 0.55 });
  }
  ropeLine(g, col, pts, 2.2, 1);
  // The honda knot.
  g.fillStyle(col(LEATHER.ropeDark), 1);
  g.fillCircle(pts[0].x, pts[0].y, 2.4);
}

/** A caught target: the noose cinched round them, tighter (and redder) the tighter it holds. */
export function drawNoose(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, hx: number, hy: number, x: number, y: number, bodyR: number,
  tight: number, t: number, branded: boolean,
): void {
  const d = Math.hypot(x - hx, y - hy);
  const sag = (1 - tight) * Math.min(40, d * 0.18) + 2;
  ropeLine(g, col, ropePoints(hx, hy, x, y, sag, t, 1 + (1 - tight) * 2), 2.2, 0.95);
  // Coils round the body.
  const r = bodyR + 3 + (1 - tight) * 8;
  for (let c = 0; c < 2; c++) {
    const yy = y - 2 + c * 7;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * TAU;
      pts.push({ x: x + Math.cos(a) * r, y: yy + Math.sin(a) * r * 0.35 });
    }
    ropeLine(g, col, pts, 2, 0.95);
  }
  if (branded) {
    // Rope against a brand: smoke where it rubs.
    for (let i = 0; i < 3; i++) {
      const k = (t * 1.3 + i / 3) % 1;
      g.fillStyle(col(LEATHER.smoke), 0.35 * (1 - k));
      g.fillCircle(x + Math.sin(i * 2.1 + t) * r * 0.7, y - 4 - k * 18, 2 + k * 4);
    }
  }
  // Fraying: strands spring loose as it slackens.
  if (tight < 0.45) {
    g.lineStyle(1, col(LEATHER.rope), 0.8);
    const k = 1 - tight / 0.45;
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + t * 0.5;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r * 0.35;
      g.lineBetween(px, py, px + Math.cos(a) * 6 * k, py + Math.sin(a) * 6 * k - 2);
    }
  }
}

/** The rope snapping: two whipping ends flying apart. */
export function drawRopeSnap(g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, k: number, seed: number): void {
  const a = 1 - k;
  g.lineStyle(2, col(LEATHER.rope), a);
  for (let i = 0; i < 6; i++) {
    const ang = rnd(seed, i) * TAU;
    const r0 = 4 + k * 14;
    const r1 = r0 + 6 + rnd(seed, i + 9) * 6;
    g.lineBetween(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0, x + Math.cos(ang + 0.3) * r1, y + Math.sin(ang + 0.3) * r1);
  }
}

// ── Brand (F) ────────────────────────────────────────────────────────────────

/** The branding iron thrust along `ang`: a long rod, a wooden handle, a glowing head. */
export function drawBrandIron(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, ang: number, reach: number, t: number,
): void {
  const P = frame(x, y, ang);
  g.fillStyle(col(LEATHER.grip), 1);
  poly(g, [P(-6, -2.4), P(8, -2), P(8, 2), P(-6, 2.4)]);
  g.lineStyle(2.4, col(LEATHER.steelDark), 1);
  const r0 = P(8, 0);
  const r1 = P(reach - 6, 0);
  g.lineBetween(r0.x, r0.y, r1.x, r1.y);
  // The head: the longhorn itself, cast in gold and white-hot, facing whoever it is about to meet.
  const head = P(reach, 0);
  g.fillStyle(col(LEATHER.ember), 0.35);
  g.fillCircle(head.x, head.y, 18 + Math.sin(t * 20) * 2);
  drawCowBrand(g, col, head.x, head.y, 0.8, ang + Math.PI / 2, 1, 1);
}

/** The longhorn's head, half of it, in brand units (about 21 across the horns, y down). Mirrored for the other side. */
const COW_HEAD = [[0, -9.5], [6.5, -9], [8, -3], [5, 5], [4.6, 10], [2.4, 12.5], [0, 13]];
const COW_HORN = [[4.5, -8.5], [10, -8], [15, -10], [18.5, -14.5], [19.5, -21], [22.5, -14], [20, -7], [14, -3.5], [7.5, -4]];
const COW_EAR = [[7.5, -3], [14.5, -1.5], [12, 2], [6.8, 0.8]];

/**
 * The brand: a golden longhorn's head, seared black at the edges. `heat` 0…1 runs it from cooled gold to
 * white-hot. Everything that carries the brand (the iron, the mark, the steed's flank) is this one shape.
 */
export function drawCowBrand(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, scale: number, rot: number, alpha: number, heat: number,
): void {
  const E = frame(x, y, rot);
  const at = (pts: number[][], side: number, grow: number, mx: number, my: number) =>
    pts.map(([u, v]) => E((mx + (u - mx) * grow) * side * scale, (my + (v - my) * grow) * scale));
  const layer = (color: number, grow: number, a: number): void => {
    g.fillStyle(col(color), a);
    for (const side of [-1, 1]) {
      poly(g, at(COW_HORN, side, grow, 14, -8));
      poly(g, at(COW_EAR, side, grow, 10, -0.5));
    }
    poly(g, [...at(COW_HEAD, 1, grow, 0, 1), ...at(COW_HEAD, -1, grow, 0, 1).reverse()]);
  };
  layer(LEATHER.char, 1.32, 0.95 * alpha);
  layer(LEATHER.ember, 1.12, (0.55 + 0.45 * heat) * alpha);
  layer(LEATHER.gold, 0.92, alpha);
  // Light on the horns and down the brow.
  g.lineStyle(1.3 * scale, col(LEATHER.hot), (0.55 + 0.45 * heat) * alpha);
  for (const side of [-1, 1]) {
    const h = [[8 * side, -6.5], [15 * side, -7.5], [19.5 * side, -12.5], [20 * side, -17]].map(([u, v]) => E(u * scale, v * scale));
    for (let i = 1; i < h.length; i++) g.lineBetween(h[i - 1].x, h[i - 1].y, h[i].x, h[i].y);
  }
  g.fillStyle(col(heat > 0.5 ? LEATHER.white : LEATHER.hot), (0.5 + 0.5 * heat) * alpha);
  poly(g, [E(0, -7 * scale), E(2.4 * scale, -3 * scale), E(0, 3.5 * scale), E(-2.4 * scale, -3 * scale)]);
  // Eyes and nostrils, burnt through.
  g.fillStyle(col(LEATHER.char), alpha);
  for (const side of [-1, 1]) {
    poly(g, [E(3 * side * scale, -2.6 * scale), E(6 * side * scale, -4 * scale), E(5.2 * side * scale, -0.6 * scale)]);
    const n = E(1.9 * side * scale, 9.6 * scale);
    g.fillCircle(n.x, n.y, 1.05 * scale);
  }
}

/**
 * A branded fighter: the golden longhorn over their head in a ring of its own, the same mark smoking on
 * their chest, and a gold ring round their feet. `dual`: two brands, so a second ring, a crown of flame
 * and the mark white-hot.
 */
export function drawBrandMark(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, r: number, t: number, a: number, left: number, dual: boolean,
): void {
  const pulse = 0.75 + Math.sin(t * 5) * 0.25;
  // Blinking as it runs out.
  const al = a * (left < 2000 ? (Math.sin(t * 18) > 0 ? 1 : 0.4) : 1);
  const cy = y - r - 42 + Math.sin(t * 2.6) * 2;
  const s = dual ? 1.05 : 0.88;

  // Round their feet: a hot gold ring with ticks that turn.
  g.lineStyle(dual ? 3.4 : 2.4, col(LEATHER.ember), 0.45 * al);
  g.strokeEllipse(x, y + r * 0.7, r * 2.7, r * 1.05);
  g.lineStyle(1.4, col(LEATHER.gold), 0.9 * al * pulse);
  g.strokeEllipse(x, y + r * 0.7, r * 2.7, r * 1.05);

  // On the chest.
  g.fillStyle(col(LEATHER.char), 0.5 * al);
  g.fillEllipse(x, y + 6, 26 * s, 19 * s);
  drawCowBrand(g, col, x, y + 7, 0.5 * s, 0, 0.95 * al, pulse * (dual ? 1 : 0.6));

  // Overhead: glow, ring, longhorn.
  g.fillStyle(col(LEATHER.ember), 0.16 * al * pulse);
  g.fillCircle(x, cy, 34 * s);
  g.fillStyle(col(LEATHER.flame), 0.2 * al * pulse);
  g.fillCircle(x, cy, 24 * s);
  if (dual) {
    for (let i = 0; i < 9; i++) {
      const ang = -Math.PI * (0.08 + (i / 8) * 0.84);
      const L = 7 + Math.sin(t * 13 + i * 1.9) * 3;
      const F = frame(x + Math.cos(ang) * 26 * s, cy + Math.sin(ang) * 26 * s, ang);
      g.fillStyle(col(LEATHER.ember), 0.85 * al);
      poly(g, [F(-1, -4), F(L + 3, 0), F(-1, 4)]);
      g.fillStyle(col(LEATHER.hot), 0.9 * al);
      poly(g, [F(-1, -2), F(L * 0.55, 0), F(-1, 2)]);
    }
  }
  for (const [rad, w] of dual ? [[27, 2.4], [22.5, 1.4]] : [[25, 2]]) {
    g.lineStyle(w + 2, col(LEATHER.char), 0.7 * al);
    g.strokeCircle(x, cy, rad * s);
    g.lineStyle(w, col(LEATHER.gold), al);
    g.strokeCircle(x, cy, rad * s);
  }
  drawCowBrand(g, col, x, cy + 2 * s, s, Math.sin(t * 2.6) * 0.06, al, dual ? 1 : 0.35 + pulse * 0.4);

  // Embers coming off it.
  for (let i = 0; i < (dual ? 7 : 4); i++) {
    const k = (t * 0.9 + i * 0.37) % 1;
    g.fillStyle(col(k < 0.5 ? LEATHER.hot : LEATHER.ember), 0.9 * al * (1 - k));
    g.fillCircle(x + Math.sin(i * 2.4 + t * 1.6) * 20 * s, cy + 8 - k * 38, 1.9 * (1 - k) + 0.5);
  }
}

/** The moment of branding: the longhorn slams down from twice its size in a flash of gold and hide smoke. */
export function drawBrandStamp(g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, k: number, seed: number): void {
  const a = 1 - k;
  const land = Phaser.Math.Clamp(k / 0.3, 0, 1);
  if (k > 0.25) {
    const q = (k - 0.25) / 0.75;
    g.lineStyle(5 * (1 - q) + 1, col(LEATHER.gold), 1 - q);
    g.strokeCircle(x, y, 18 + q * 46);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * TAU + seed;
      const d = 14 + q * (26 + rnd(seed, i) * 18);
      g.fillStyle(col(LEATHER.smoke), 0.4 * (1 - q));
      g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.7 - q * 14, 4 + q * 7);
    }
  }
  drawCowBrand(g, col, x, y, 2.9 - 1.3 * land, 0, Math.min(1, a * 1.5), 1);
}

/** Brand fire: tongues of flame licking up round a burning fighter. */
export function drawBrandFire(g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, r: number, t: number, a: number): void {
  for (let i = 0; i < 7; i++) {
    const ph = i * 0.9;
    const k = (t * 2.2 + i / 7) % 1;
    const fx = x + Math.sin(ph * 3) * r * 0.8;
    const fy = y + r * 0.4 - k * (r + 18);
    const s = (1 - k) * 7 + 2;
    g.fillStyle(col(k < 0.4 ? LEATHER.hot : k < 0.7 ? LEATHER.flame : LEATHER.ember), 0.8 * a * (1 - k * 0.6));
    g.fillTriangle(fx - s * 0.6, fy + s, fx + s * 0.6, fy + s, fx + Math.sin(t * 9 + ph) * 2, fy - s * 1.4);
  }
  g.fillStyle(col(LEATHER.ember), 0.18 * a);
  g.fillCircle(x, y, r + 8);
}

/** The flare as brand fire catches. */
export function drawIgnite(g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, k: number): void {
  const a = 1 - k;
  g.fillStyle(col(LEATHER.flame), 0.5 * a);
  g.fillCircle(x, y, 14 + k * 34);
  g.lineStyle(3, col(LEATHER.hot), a);
  g.strokeCircle(x, y, 10 + k * 40);
}

// ── Trusty Steed (Q) ─────────────────────────────────────────────────────────

/**
 * The leather horse from above, centred at (x, y) and facing `ang`: stitched hide panels, a
 * saddle with a horn, a mane and tail of loose leather strips, and four galloping legs.
 * `appear` 0→1 scales it in.
 */
export function drawHorse(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, ang: number, t: number, gallop: number, appear: number,
): void {
  const s = Phaser.Math.Clamp(appear, 0, 1);
  if (s <= 0) return;
  const P = frame(x, y, ang);
  const S = (f: number, d: number) => P(f * s, d * s);
  // Shadow.
  g.fillStyle(col(LEATHER.hideDeep), 0.3);
  const sh = S(0, 4);
  g.fillEllipse(sh.x, sh.y, 84 * s, 40 * s);
  // Legs: four, swinging in a gallop beat.
  const beat = t * 14;
  const legs: [number, number, number][] = [[22, -12, 0], [22, 12, Math.PI], [-20, -12, Math.PI * 0.5], [-20, 12, Math.PI * 1.5]];
  for (const [lf, ls, ph] of legs) {
    const sw = Math.sin(beat + ph) * 9 * gallop;
    const a = S(lf, ls);
    const b = S(lf + sw, ls * 1.35);
    g.lineStyle(6 * s, col(LEATHER.hideDark), 1);
    g.lineBetween(a.x, a.y, b.x, b.y);
    g.fillStyle(col(LEATHER.hideDeep), 1);
    g.fillCircle(b.x, b.y, 3.6 * s);
  }
  // Tail: leather strips streaming back.
  for (let i = -2; i <= 2; i++) {
    const base = S(-34, i * 1.5);
    const sway = Math.sin(t * 8 + i) * 4;
    const tip = S(-52 - Math.abs(i) * 2, i * 4 + sway);
    g.lineStyle(2.2 * s, col(i % 2 === 0 ? LEATHER.hideDark : LEATHER.hide), 1);
    g.lineBetween(base.x, base.y, tip.x, tip.y);
  }
  // Barrel of the body.
  g.fillStyle(col(LEATHER.hideDark), 1);
  poly(g, [S(-34, -12), S(-10, -16), S(20, -14), S(30, -9), S(30, 9), S(20, 14), S(-10, 16), S(-34, 12), S(-38, 0)]);
  g.fillStyle(col(LEATHER.hide), 1);
  poly(g, [S(-32, -10), S(-10, -14), S(18, -12), S(27, -7), S(27, 7), S(18, 12), S(-10, 14), S(-32, 10), S(-35, 0)]);
  // Stitched panel seams.
  g.lineStyle(1 * s, col(LEATHER.stitch), 0.7);
  for (const f of [-20, 4]) {
    for (let d = -10; d <= 10; d += 4) {
      const p1 = S(f - 1.2, d);
      const p2 = S(f + 1.2, d + 2);
      g.lineBetween(p1.x, p1.y, p2.x, p2.y);
    }
  }
  // Neck and head.
  g.fillStyle(col(LEATHER.hideDark), 1);
  poly(g, [S(24, -7), S(44, -6), S(58, -4), S(62, 0), S(58, 4), S(44, 6), S(24, 7)]);
  g.fillStyle(col(LEATHER.hide), 1);
  poly(g, [S(26, -5.5), S(44, -4.5), S(56, -3), S(59, 0), S(56, 3), S(44, 4.5), S(26, 5.5)]);
  // Ears and nostrils.
  g.fillStyle(col(LEATHER.hideDeep), 1);
  for (const side of [-1, 1]) {
    poly(g, [S(44, side * 4), S(41, side * 9), S(47, side * 5)]);
    const n = S(60, side * 1.6);
    g.fillCircle(n.x, n.y, 1.1 * s);
  }
  // Button eyes, stitched on.
  g.fillStyle(col(LEATHER.brass), 1);
  for (const side of [-1, 1]) {
    const e = S(50, side * 4.2);
    g.fillCircle(e.x, e.y, 1.5 * s);
  }
  // Mane: strips along the neck, flapping.
  for (let i = 0; i < 6; i++) {
    const f = 26 + i * 4.5;
    const base = S(f, 0);
    const flap = Math.sin(t * 12 + i) * 3;
    const tip = S(f - 6, (i % 2 ? 1 : -1) * (5 + flap));
    g.lineStyle(2 * s, col(LEATHER.hideDeep), 1);
    g.lineBetween(base.x, base.y, tip.x, tip.y);
  }
  // Saddle with a horn and stirrups.
  g.fillStyle(col(LEATHER.grip), 1);
  poly(g, [S(-14, -15), S(10, -13), S(12, 0), S(10, 13), S(-14, 15), S(-18, 0)]);
  g.lineStyle(1 * s, col(LEATHER.stitch), 0.8);
  const st = [S(-14, -15), S(10, -13), S(12, 0), S(10, 13), S(-14, 15), S(-18, 0), S(-14, -15)];
  for (let i = 1; i < st.length; i++) g.lineBetween(st[i - 1].x, st[i - 1].y, st[i].x, st[i].y);
  const horn = S(12, 0);
  g.fillStyle(col(LEATHER.hideDeep), 1);
  g.fillCircle(horn.x, horn.y, 3.2 * s);
  g.fillStyle(col(LEATHER.steel), 1);
  for (const side of [-1, 1]) {
    const sp = S(-2, side * 18);
    g.fillRoundedRect(sp.x - 2.5 * s, sp.y - 2 * s, 5 * s, 4 * s, 1);
  }
}

/** A leather strand thrown off the horse, flying at someone. */
export function drawStrand(g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, ang: number, t: number): void {
  const P = frame(x, y, ang);
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= 6; i++) pts.push(P(-i * 4, Math.sin(t * 30 + i) * 2.5 * (i / 6)));
  for (let i = 1; i < pts.length; i++) {
    g.lineStyle(3 - i * 0.3, col(i < 3 ? LEATHER.hideLight : LEATHER.hide), 1);
    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  }
}

/** Someone tied behind the horse: leather wound round them and a lead back to the saddle. */
export function drawTied(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, hx: number, hy: number, x: number, y: number, bodyR: number, t: number, a: number,
): void {
  const pts = ropePoints(hx, hy, x, y, 4, t, 2);
  for (let i = 1; i < pts.length; i++) {
    g.lineStyle(3.2, col(LEATHER.hideDeep), a);
    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    g.lineStyle(2, col(LEATHER.hide), a);
    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  }
  for (let c = 0; c < 3; c++) {
    const yy = y - 5 + c * 5;
    g.lineStyle(2.4, col(c % 2 ? LEATHER.hide : LEATHER.hideDark), a);
    g.beginPath();
    g.arc(x, yy, bodyR + 1, 0.2, Math.PI - 0.2, false);
    g.strokePath();
  }
}

/** Hoof dust kicked up when the horse tramples someone. */
export function drawTrample(g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x: number, y: number, k: number, seed: number): void {
  const a = 1 - k;
  for (let i = 0; i < 6; i++) {
    const ang = rnd(seed, i) * TAU;
    const r = 6 + k * 22 * (0.6 + rnd(seed, i + 3) * 0.6);
    g.fillStyle(col(LEATHER.tan), 0.45 * a);
    g.fillCircle(x + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.6, 3 + k * 4);
  }
  // A hoofprint.
  g.lineStyle(2, col(LEATHER.hideDeep), 0.7 * a);
  g.beginPath();
  g.arc(x, y, 6, Math.PI * 0.15, Math.PI * 0.85, true);
  g.strokePath();
}

/** The rifle's shot: a long bright tracer that thins and fades. */
export function drawTracer(
  g: Phaser.GameObjects.Graphics, col: LeatherColorFn, x1: number, y1: number, x2: number, y2: number, k: number, branded: boolean,
): void {
  const a = 1 - k;
  g.lineStyle(6 * a + 1, col(branded ? LEATHER.ember : LEATHER.flame), 0.35 * a);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(2 * a + 0.6, col(LEATHER.hot), a);
  g.lineBetween(x1, y1, x2, y2);
}
