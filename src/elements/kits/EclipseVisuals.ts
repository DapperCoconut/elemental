import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/** Eclipse's palette. Every draw takes a `ColorFn` so a skin can recolour it. */
export const EC = {
  sun: 0xf2a52e,
  sunLit: 0xffe08a,
  sunDeep: 0xb5560f,
  flame: 0xff6a1e,
  flameLit: 0xffc24a,
  moon: 0xb8c8e6,
  moonLit: 0xeef4ff,
  moonDeep: 0x56658c,
  night: 0x1c2140,
  crater: 0x8a98bc,
  ice: 0x9fe4ff,
  iceLit: 0xe8fbff,
  blood: 0xc8162a,
  bloodLit: 0xff5a5a,
  blueFlame: 0x3a8cff,
  blueFlameLit: 0xa8e0ff,
  steel: 0x8e96a6,
  steelLit: 0xd6dce8,
  steelDark: 0x3a3f4c,
  cloak: 0x6a2a12,
  gold: 0xe8c14a,
  dusk: 0x4a3a78,
  duskLit: 0x9a86d8,
};

export type EclipseForm = 'sun' | 'moon';
export type EclipseVariant = 'knight' | 'blood' | 'foursun' | 'frost' | null;
export type MarkKind = 's' | 'm';

const ECLIPSE_AVATAR: AvatarSpec = {
  hands: [
    { r: 8.5, color: EC.night, alpha: 0.35 },
    { r: 6.5, color: EC.sunDeep, alpha: 1 },
    { r: 5, color: EC.sun, alpha: 1 },
    { r: 2, color: EC.sunLit, alpha: 0.9, ox: -1.5, oy: -1.5 },
  ],
  eyeWhite: 0xfff6e0,
  eyePupil: 0x1a1020,
};

/**
 * The Eclipse rig: a round face split down the middle, moon on the left and sun on the right.
 * The half of the current form is lit and the other half sits in shadow. Sun form holds a dagger
 * in each hand; moon form swings a claymore taller than he is. Masks, Penumbra's knight and
 * four-armed forms, and the Bloodmoon / Frostsun hues are all drawn here off state the kit sets.
 */
export class EclipseAvatar extends BaseAvatar {
  form: EclipseForm = 'sun';
  variant: EclipseVariant = null;
  sunMask = false;
  moonMask = false;
  /** 0…1 on a cast; decays on its own. */
  flare = 0;
  /** 0…1 how lit the sun half is (eases between forms). */
  private lit = 1;
  /** Claymore swing: angle offset that eases back to rest. */
  private swingOff = 0;
  private swingDir = 1;
  private embers: Array<{ x: number; y: number; vx: number; vy: number; born: number; life: number; moon: boolean }> = [];

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, ECLIPSE_AVATAR);
  }

  /** The claymore sweeps across the aim (moon slashes). */
  swing(): void {
    this.swingDir = -this.swingDir;
    this.swingOff = 1.5 * this.swingDir;
  }

  private applyHands(): void {
    const moon = this.form === 'moon';
    const tint = (c: number): number => this.tint(c);
    this.forEachHandLayer(1, (a) => a.setFillStyle(tint(moon ? EC.moonDeep : EC.sunDeep), 1));
    this.forEachHandLayer(2, (a) => a.setFillStyle(tint(moon ? EC.moon : EC.sun), 1));
    this.forEachHandLayer(3, (a) => a.setFillStyle(tint(moon ? EC.moonLit : EC.sunLit), 0.9));
  }

  private shownForm: EclipseForm | null = null;

  update(delta: number, x: number, y: number, alpha: number): void {
    const dt = delta / 1000;
    this.flare = Math.max(0, this.flare - delta / 380);
    const want = this.form === 'sun' ? 1 : 0;
    this.lit += (want - this.lit) * Math.min(1, dt * 10);
    this.swingOff *= Math.max(0, 1 - dt * 9);
    if (this.shownForm !== this.form) { this.shownForm = this.form; this.applyHands(); }
    this.setRigScale(this.variant === 'knight' || this.variant === 'blood' ? 1.32 : this.variant ? 1.12 : 1);
    if (Math.random() < dt * (this.variant ? 14 : 5)) {
      const moon = this.form === 'moon';
      const a = Math.random() * TAU;
      this.embers.push({
        x: x + Math.cos(a) * 16, y: y + Math.sin(a) * 14, vx: (Math.random() - 0.5) * 14, vy: -18 - Math.random() * 16,
        born: this.t, life: 0.7 + Math.random() * 0.5, moon,
      });
    }
    this.embers = this.embers.filter((e) => this.t - e.born < e.life);
    for (const e of this.embers) { e.x += e.vx * dt; e.y += e.vy * dt; }
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(_on: boolean): void { /* no mastery yet */ }

  private c(base: number): number {
    let v = base;
    if (this.variant === 'blood') v = mix(base, EC.blood, 0.55);
    else if (this.variant === 'frost') v = mix(base, EC.ice, 0.5);
    return this.tint(v);
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    g.fillStyle(this.c(EC.night), 0.35 * alpha);
    g.fillEllipse(x, y + 21, 46, 11);
    const sunA = (0.1 + 0.18 * this.lit + 0.2 * this.flare) * alpha;
    const moonA = (0.1 + 0.18 * (1 - this.lit) + 0.2 * this.flare) * alpha;
    g.fillStyle(this.c(EC.sun), sunA);
    g.fillCircle(x + 6, y, 30);
    g.fillStyle(this.c(EC.moon), moonA);
    g.fillCircle(x - 6, y, 30);
    // Four-armed kin of the sun: a long cloak flowing out behind.
    if (this.variant === 'foursun' || this.variant === 'frost') {
      const back = this.facing + Math.PI;
      const sway = Math.sin(this.t * 4) * 0.18;
      g.fillStyle(this.c(this.variant === 'frost' ? EC.moonDeep : EC.cloak), 0.9 * alpha);
      g.beginPath();
      g.moveTo(x + Math.cos(back + 1.4) * 16, y + Math.sin(back + 1.4) * 16);
      g.lineTo(x + Math.cos(back + 0.5 + sway) * 40, y + Math.sin(back + 0.5 + sway) * 40);
      g.lineTo(x + Math.cos(back + sway) * 46, y + Math.sin(back + sway) * 46);
      g.lineTo(x + Math.cos(back - 0.5 + sway) * 40, y + Math.sin(back - 0.5 + sway) * 40);
      g.lineTo(x + Math.cos(back - 1.4) * 16, y + Math.sin(back - 1.4) * 16);
      g.closePath();
      g.fillPath();
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const R = 19;
    const sunDim = 1 - this.lit, moonDim = this.lit;
    // Moon half (left).
    g.fillStyle(this.c(EC.moon), alpha);
    g.slice(x, y, R, Math.PI / 2, Math.PI * 1.5, false);
    g.fillPath();
    for (const [dx, dy, r] of [[-11, -6, 3], [-7, 7, 2.4], [-14, 4, 1.8], [-5, -11, 1.5]]) {
      g.fillStyle(this.c(EC.crater), alpha);
      g.fillCircle(x + dx, y + dy, r);
      g.fillStyle(this.c(EC.moonLit), 0.5 * alpha);
      g.fillCircle(x + dx - r * 0.3, y + dy - r * 0.3, r * 0.45);
    }
    // Sun half (right).
    g.fillStyle(this.c(EC.sun), alpha);
    g.slice(x, y, R, -Math.PI / 2, Math.PI / 2, false);
    g.fillPath();
    g.fillStyle(this.c(EC.sunLit), 0.6 * alpha);
    g.slice(x, y, R * 0.66, -Math.PI / 2, Math.PI / 2, false);
    g.fillPath();
    // The dark side sits in shadow.
    g.fillStyle(this.c(EC.night), 0.55 * moonDim * alpha);
    g.slice(x, y, R, Math.PI / 2, Math.PI * 1.5, false);
    g.fillPath();
    g.fillStyle(this.c(EC.night), 0.55 * sunDim * alpha);
    g.slice(x, y, R, -Math.PI / 2, Math.PI / 2, false);
    g.fillPath();
    // The seam: a thin terminator line.
    g.lineStyle(1.4, this.c(EC.night), 0.8 * alpha);
    g.lineBetween(x, y - R + 1, x, y + R - 1);

    // Penumbra knight: full plate over the face, a helm crest and a visor.
    if (this.variant === 'knight' || this.variant === 'blood') {
      g.fillStyle(this.c(EC.steelDark), alpha);
      g.fillEllipse(x, y + 15, 40, 12);
      g.fillStyle(this.c(EC.steel), alpha);
      g.fillEllipse(x, y + 14, 36, 8);
      g.lineStyle(3, this.c(EC.steel), alpha);
      g.strokeCircle(x, y, R + 1);
      g.fillStyle(this.c(EC.steelDark), 0.9 * alpha);
      g.fillRect(x - 13, y - 6, 26, 5);
      g.fillStyle(this.c(this.variant === 'blood' ? EC.bloodLit : EC.ice), 0.85 * alpha);
      g.fillRect(x - 11, y - 5, 22, 2);
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const t = this.t;
    // Crown: sun rays over the right brow, a crescent horn over the left.
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + 0.28 + i * 0.32;
      const len = 7 + (i % 2) * 4 + Math.sin(t * 5 + i) * 1.2;
      g.fillStyle(this.c(i % 2 ? EC.sunLit : EC.flame), (0.4 + 0.6 * this.lit) * alpha);
      g.fillTriangle(
        x + Math.cos(a - 0.12) * 18, y + Math.sin(a - 0.12) * 18,
        x + Math.cos(a + 0.12) * 18, y + Math.sin(a + 0.12) * 18,
        x + Math.cos(a) * (18 + len), y + Math.sin(a) * (18 + len),
      );
    }
    g.fillStyle(this.c(EC.moonLit), (0.4 + 0.6 * (1 - this.lit)) * alpha);
    g.beginPath();
    g.arc(x - 10, y - 20, 9, Math.PI * 0.9, Math.PI * 1.9, false);
    g.arc(x - 8, y - 18, 6.5, Math.PI * 1.9, Math.PI * 0.9, true);
    g.closePath();
    g.fillPath();

    // Masks.
    if (this.sunMask) {
      g.fillStyle(this.c(EC.gold), 0.95 * alpha);
      g.slice(x, y + 1, 17, -Math.PI / 2 + 0.15, Math.PI / 2 - 0.15, false);
      g.fillPath();
      g.fillStyle(this.c(EC.sunDeep), alpha);
      g.fillTriangle(x + 4, y - 6, x + 12, y - 5, x + 8, y - 2);
      for (let i = 0; i < 4; i++) {
        const a = -0.9 + i * 0.6;
        g.fillStyle(this.c(EC.flameLit), alpha);
        g.fillTriangle(x + Math.cos(a - 0.1) * 17, y + Math.sin(a - 0.1) * 17, x + Math.cos(a + 0.1) * 17, y + Math.sin(a + 0.1) * 17, x + Math.cos(a) * 25, y + Math.sin(a) * 25);
      }
    }
    if (this.moonMask) {
      g.fillStyle(this.c(EC.dusk), 0.95 * alpha);
      g.slice(x, y + 1, 17, Math.PI / 2 + 0.15, Math.PI * 1.5 - 0.15, false);
      g.fillPath();
      g.fillStyle(this.c(EC.duskLit), alpha);
      g.fillEllipse(x - 8, y - 4, 8, 3);
      g.lineStyle(1.5, this.c(EC.moonLit), 0.8 * alpha);
      g.beginPath();
      g.arc(x - 6, y + 2, 12, Math.PI * 0.6, Math.PI * 1.4, false);
      g.strokePath();
    }

    // Penumbra: both eyes alight — the moon one blue, the sun one orange.
    if (this.variant) {
      const look = this.facing;
      for (const side of [-1, 1]) {
        const ex = x + side * 7.2 + Math.cos(look) * 2.4, ey = y - 4 + Math.sin(look) * 2;
        g.fillStyle(this.tint(side < 0 ? EC.ice : EC.flame), 0.35 * alpha);
        g.fillCircle(ex, ey, 7 + Math.sin(t * 9) * 1);
        g.fillStyle(this.tint(side < 0 ? EC.iceLit : EC.flameLit), 0.9 * alpha);
        g.fillCircle(ex, ey, 3);
      }
    }

    // Weapons.
    const h0 = this.handPos(0), h1 = this.handPos(1);
    if (this.form === 'sun') {
      for (const h of [h0, h1]) this.drawDagger(g, h.x, h.y, this.facing, alpha, 1);
      if (this.variant === 'foursun' || this.variant === 'frost') {
        // Two more arms, a little behind the first pair.
        for (const side of [-1, 1]) {
          const a = this.facing + side * (2.1 + Math.sin(t * 14 + side) * 0.35);
          const hx = x + Math.cos(a) * 22, hy = y + Math.sin(a) * 22;
          g.fillStyle(this.c(EC.sunDeep), alpha);
          g.fillCircle(hx, hy, 6.5);
          g.fillStyle(this.c(EC.sun), alpha);
          g.fillCircle(hx, hy, 5);
          this.drawDagger(g, hx, hy, this.facing + side * 0.5, alpha, 1);
        }
      }
    } else {
      const big = this.variant === 'knight' || this.variant === 'blood' ? 1.55 : 1;
      const a = this.facing + this.swingOff;
      const hx = (h0.x + h1.x) / 2, hy = (h0.y + h1.y) / 2;
      this.drawClaymore(g, hx, hy, a, alpha, big);
    }

    for (const e of this.embers) {
      const k = 1 - (this.t - e.born) / e.life;
      g.fillStyle(this.c(e.moon ? EC.moonLit : EC.flameLit), 0.7 * k * alpha);
      g.fillCircle(e.x, e.y, 1.6 * k + 0.4);
    }
  }

  private drawDagger(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, alpha: number, s: number): void {
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const px = -sin, py = cos;
    const tipX = x + cos * 17 * s, tipY = y + sin * 17 * s;
    g.fillStyle(this.c(EC.sunLit), alpha);
    g.fillTriangle(x + px * 2.6 + cos * 3, y + py * 2.6 + sin * 3, x - px * 2.6 + cos * 3, y - py * 2.6 + sin * 3, tipX, tipY);
    g.fillStyle(this.c(EC.flame), 0.8 * alpha);
    g.fillTriangle(x + px * 1 + cos * 4, y + py * 1 + sin * 4, x - px * 1 + cos * 4, y - py * 1 + sin * 4, tipX, tipY);
    g.fillStyle(this.c(EC.sunDeep), alpha);
    g.fillRect(x + cos * 2 - 3, y + sin * 2 - 1.5, 6, 3);
  }

  private drawClaymore(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, alpha: number, s: number): void {
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const px = -sin, py = cos;
    const len = 62 * s, w = 5 * s;
    const bx = x + cos * 8 * s, by = y + sin * 8 * s;
    const tx = x + cos * len, ty = y + sin * len;
    // Blade: moonlit steel with a glowing fuller.
    g.fillStyle(this.c(EC.moonDeep), alpha);
    g.fillTriangle(bx + px * (w + 1), by + py * (w + 1), bx - px * (w + 1), by - py * (w + 1), tx + cos * 8 * s, ty + sin * 8 * s);
    g.fillStyle(this.c(EC.moon), alpha);
    g.beginPath();
    g.moveTo(bx + px * w, by + py * w);
    g.lineTo(tx + px * w * 0.7, ty + py * w * 0.7);
    g.lineTo(tx + cos * 7 * s, ty + sin * 7 * s);
    g.lineTo(tx - px * w * 0.7, ty - py * w * 0.7);
    g.lineTo(bx - px * w, by - py * w);
    g.closePath();
    g.fillPath();
    g.lineStyle(1.6 * s, this.c(this.variant === 'blood' ? EC.bloodLit : EC.ice), (0.6 + 0.4 * this.flare) * alpha);
    g.lineBetween(bx + cos * 4, by + sin * 4, tx - cos * 4, ty - sin * 4);
    // Crossguard: a crescent.
    g.fillStyle(this.c(EC.gold), alpha);
    g.fillTriangle(bx + px * 11 * s, by + py * 11 * s, bx - px * 11 * s, by - py * 11 * s, bx + cos * 3 * s, by + sin * 3 * s);
    g.fillStyle(this.c(EC.sunDeep), alpha);
    g.fillCircle(x, y, 3.2 * s);
  }
}

/** Blend two 0xRRGGBB colours. */
export function mix(a: number, b: number, k: number): number {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * k) << 16) | (Math.round(ag + (bg - ag) * k) << 8) | Math.round(ab + (bb - ab) * k);
}

// ── Effect painters ──────────────────────────────────────────────────────────

/** A crescent slash arc fading out over `k` (0 fresh … 1 gone). */
export function drawSlashArc(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, r: number, spread: number,
  k: number, outer: number, inner: number, width = 1,
): void {
  const a = 1 - k;
  const r0 = r * (0.85 + 0.15 * k);
  g.fillStyle(col(outer), 0.55 * a);
  g.beginPath();
  g.arc(x, y, r0, ang - spread, ang + spread, false);
  g.arc(x, y, r0 * (1 - 0.22 * width), ang + spread * 0.8, ang - spread * 0.8, true);
  g.closePath();
  g.fillPath();
  g.lineStyle(2.4 * width, col(inner), 0.95 * a);
  g.beginPath();
  g.arc(x, y, r0 * 0.94, ang - spread * 0.9, ang + spread * 0.9, false);
  g.strokePath();
}

/** A quick dagger flick: a short bright streak. */
export function drawStab(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, len: number, k: number, c1: number, c2: number): void {
  const a = 1 - k;
  const x1 = x + Math.cos(ang) * len * 0.2, y1 = y + Math.sin(ang) * len * 0.2;
  const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
  g.lineStyle(5, col(c1), 0.45 * a);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(2, col(c2), a);
  g.lineBetween(x1, y1, x2, y2);
}

/** Marks over a head: up to three discs, sun ones rayed, moon ones crescent. */
export function drawMarks(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, marks: MarkKind[], t: number, sunHits: number, sunNeed = 5): void {
  const n = marks.length;
  for (let i = 0; i < n; i++) {
    const mx = x + (i - (n - 1) / 2) * 15, my = y + Math.sin(t * 4 + i) * 1.5;
    if (marks[i] === 's') {
      g.fillStyle(col(EC.flame), 0.4);
      g.fillCircle(mx, my, 8);
      for (let r = 0; r < 6; r++) {
        const a = t * 1.5 + r * (TAU / 6);
        g.fillStyle(col(EC.flameLit), 0.9);
        g.fillTriangle(mx + Math.cos(a - 0.25) * 5, my + Math.sin(a - 0.25) * 5, mx + Math.cos(a + 0.25) * 5, my + Math.sin(a + 0.25) * 5, mx + Math.cos(a) * 9, my + Math.sin(a) * 9);
      }
      g.fillStyle(col(EC.sun), 1);
      g.fillCircle(mx, my, 4.6);
      g.fillStyle(col(EC.sunLit), 1);
      g.fillCircle(mx - 1, my - 1, 2);
    } else {
      g.fillStyle(col(EC.ice), 0.3);
      g.fillCircle(mx, my, 8);
      g.fillStyle(col(EC.moonLit), 1);
      g.fillCircle(mx, my, 5.5);
      g.fillStyle(col(EC.night), 1);
      g.fillCircle(mx + 2.4, my - 1.2, 4.6);
    }
  }
  // Progress toward the next sun mark: five tiny pips.
  if (sunHits > 0) {
    for (let i = 0; i < sunNeed; i++) {
      g.fillStyle(col(i < sunHits ? EC.sunLit : EC.night), i < sunHits ? 0.95 : 0.4);
      g.fillCircle(x + (i - (sunNeed - 1) / 2) * 5, y + 10, 1.6);
    }
  }
}

/** A starburst explosion; `k` 0 → 1 over its life. */
export function drawBurst(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, k: number, outer: number, inner: number, seed: number): void {
  const a = 1 - k;
  const rr = r * (0.4 + 0.6 * Phaser.Math.Easing.Cubic.Out(k));
  g.fillStyle(col(outer), 0.35 * a);
  g.fillCircle(x, y, rr);
  g.lineStyle(4 * a + 1, col(inner), 0.9 * a);
  g.strokeCircle(x, y, rr);
  for (let i = 0; i < 10; i++) {
    const ang = seed + i * (TAU / 10);
    const l = rr * (0.7 + 0.3 * Math.sin(seed * 7 + i * 3));
    g.lineStyle(2.2, col(inner), 0.8 * a);
    g.lineBetween(x + Math.cos(ang) * rr * 0.3, y + Math.sin(ang) * rr * 0.3, x + Math.cos(ang) * l, y + Math.sin(ang) * l);
  }
  g.fillStyle(col(0xffffff), 0.6 * a * a);
  g.fillCircle(x, y, rr * 0.35);
}

/** A shard of ice (or blood): a long diamond along its heading. */
export function drawShard(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, c1: number, c2: number, alpha = 1): void {
  const cos = Math.cos(ang), sin = Math.sin(ang), px = -sin, py = cos;
  g.fillStyle(col(c1), 0.9 * alpha);
  g.beginPath();
  g.moveTo(x + cos * 9, y + sin * 9);
  g.lineTo(x + px * 3, y + py * 3);
  g.lineTo(x - cos * 6, y - sin * 6);
  g.lineTo(x - px * 3, y - py * 3);
  g.closePath();
  g.fillPath();
  g.fillStyle(col(c2), alpha);
  g.fillTriangle(x + cos * 8, y + sin * 8, x + px * 1.2, y + py * 1.2, x - px * 1.2, y - py * 1.2);
}

/** A glowing ground crack, jagged, from (x1,y1) to (x2,y2). */
export function drawCrack(g: Phaser.GameObjects.Graphics, col: ColorFn, pts: Array<{ x: number; y: number }>, a: number, flick: number): void {
  g.lineStyle(7, col(EC.flame), 0.25 * a);
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) g.lineTo(p.x, p.y);
  g.strokePath();
  g.lineStyle(3, col(EC.night), 0.9 * a);
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) g.lineTo(p.x, p.y);
  g.strokePath();
  g.lineStyle(1.4, col(EC.flameLit), (0.7 + 0.3 * flick) * a);
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) g.lineTo(p.x, p.y);
  g.strokePath();
}

/** A flame lick on the ground (Path of Flame's trail, burns). */
export function drawFlame(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, s: number, a: number, t: number, blue = false): void {
  const outer = blue ? EC.blueFlame : EC.flame, inner = blue ? EC.blueFlameLit : EC.flameLit;
  const sway = Math.sin(t * 12 + x * 0.1) * 2 * s;
  g.fillStyle(col(outer), 0.75 * a);
  g.fillTriangle(x - 5 * s, y, x + 5 * s, y, x + sway, y - 14 * s);
  g.fillStyle(col(inner), 0.9 * a);
  g.fillTriangle(x - 2.6 * s, y, x + 2.6 * s, y, x + sway * 0.6, y - 8 * s);
}

/** A ring of rune-light while Moonleap charges. */
export function drawCharge(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, k: number, t: number): void {
  const r = 46 - 22 * k;
  g.lineStyle(2, col(EC.moonLit), 0.4 + 0.5 * k);
  g.strokeCircle(x, y, r);
  for (let i = 0; i < 6; i++) {
    const a = t * 3 + i * (TAU / 6);
    g.fillStyle(col(EC.ice), 0.5 + 0.5 * k);
    g.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.2);
  }
}
