import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Glass — a glass cannon. The rig is one pale glass orb with a stained-glass mosaic set inside it
 * (lead lines between panes of many colours), a few coloured shards drifting round it, and ball
 * hands of clear glass. Everything GlassKit puts on the field is drawn here: the bulbs it blows
 * (ball, cone, vase, star, bottle, spike), the split shards, the forged weapons hanging behind it
 * (dagger, blade, mace), their slashes and slams, the refining fire of Temper, the arena wall
 * shattering under Defenestrate, and the orbiting shards of Glorious Purpose.
 */

export type GlassColorFn = ColorFn;

export const GL = {
  glass: 0xbfe9e6,
  glassLit: 0xeafffb,
  glassDeep: 0x5fa9a8,
  lead: 0x26303b,
  gold: 0xe8c45a,
  white: 0xffffff,
  flame: 0xff9a3c,
  flameHot: 0xfff0c0,
  flameDeep: 0xd8481e,
};

/** The mosaic: every pane, shard and broken piece picks from these. */
export const MOSAIC = [0xe8504a, 0xf2b33d, 0x4fb3e8, 0x6fcf6a, 0xa86fe0, 0xf07ab8, 0x48d6c8];

export type BlowShape = 'ball' | 'cone' | 'vase' | 'star' | 'bottle' | 'spike';
export const BLOW_SHAPES: BlowShape[] = ['ball', 'cone', 'vase', 'star', 'bottle', 'spike'];
export type GlassWeaponKind = 'dagger' | 'blade' | 'mace';
export const WEAPON_KINDS: GlassWeaponKind[] = ['dagger', 'blade', 'mace'];

const GLASS_AVATAR: AvatarSpec = {
  hands: [
    // Clear glass balls with a coloured core and a hard white glint.
    { r: 7.4, color: GL.glassLit, alpha: 0.22 },
    { r: 6.2, color: GL.glassDeep, alpha: 0.85 },
    { r: 5, color: GL.glass, alpha: 0.95, ox: -0.5, oy: -0.5 },
    { r: 1.6, color: GL.white, alpha: 0.95, ox: -2, oy: -2 },
  ],
  eyeWhite: 0xf4ffff,
  eyePupil: 0x1d3a52,
  squash: { div: 18, x: 0.16, y: 0.1 },
};

export function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

const P = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);

/** A thin splinter of coloured glass pointing along `ang`. */
export function drawShard(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, color: number, alpha: number,
): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const w = len * 0.32;
  const pts = [
    P(x + c * len * 0.6, y + s * len * 0.6),
    P(x - s * w - c * len * 0.25, y + c * w - s * len * 0.25),
    P(x - c * len * 0.4, y - s * len * 0.4),
    P(x + s * w * 0.6 - c * len * 0.15, y - c * w * 0.6 - s * len * 0.15),
  ];
  g.fillStyle(color, 0.8 * alpha);
  g.fillPoints(pts, true);
  g.lineStyle(1, GL.white, 0.85 * alpha);
  g.lineBetween(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
  g.lineStyle(0.8, GL.lead, 0.6 * alpha);
  g.lineBetween(pts[1].x, pts[1].y, pts[2].x, pts[2].y);
}

// ── The rig ──────────────────────────────────────────────────────────────────

export class GlassAvatar extends BaseAvatar {
  /** 1 on a cast, decays: the panes light up. */
  flare = 0;
  /** 0..1 while Temper burns: refining fire licks round the body. */
  temper = 0;
  /** 0..1 while Glorious Purpose runs: a prism aura, the shards spin fast. */
  purpose = 0;
  /** 0..1 how full the glass bulb on the blowpipe is (Glass Blow). */
  blowing = 0;
  blowShape: BlowShape = 'ball';
  blowColor: number = MOSAIC[2];
  /** 0..1 forging progress (Forge). */
  forging = 0;
  forgeKind: GlassWeaponKind | null = null;

  constructor(scene: Phaser.Scene, tint: GlassColorFn, depth = 6) {
    super(scene, tint, depth, GLASS_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 380);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? GL.gold : GL.glassLit), on ? 0.45 : 0.22));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(GL.lead), 0.28 * a);
    g.fillEllipse(x, y + 20, 36, 9);
    // Light through coloured glass: a faint rainbow pool on the floor.
    for (let i = 0; i < 3; i++) {
      g.fillStyle(col(MOSAIC[(i * 2 + Math.floor(this.t * 0.6)) % MOSAIC.length]), (0.08 + this.flare * 0.08) * a);
      g.fillEllipse(x - 8 + i * 8, y + 20, 14, 5);
    }
    if (this.purpose > 0) {
      const r = 26 + Math.sin(this.t * 8) * 2;
      for (let i = 0; i < MOSAIC.length; i++) {
        const a0 = this.t * 2.4 + (i / MOSAIC.length) * TAU;
        g.lineStyle(3, col(MOSAIC[i]), 0.4 * this.purpose * a);
        g.beginPath();
        g.arc(x, y, r, a0, a0 + TAU / MOSAIC.length * 0.85);
        g.strokePath();
      }
    }
    if (this.temper > 0) drawTemperFlame(g, x, y, this.t, this.temper * a, true, this.tint);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const R = 17;
    // The glass orb.
    g.fillStyle(col(GL.glassDeep), alpha);
    g.fillCircle(x, y, R + 0.6);
    g.fillStyle(col(GL.glass), alpha);
    g.fillCircle(x - 0.4, y - 0.6, R - 0.6);
    // The mosaic set inside: two rings of panes round a centre pane, divided by lead.
    const lit = 0.55 + this.flare * 0.35 + this.purpose * 0.15;
    const ringR = [6.5, 12, R - 2.2];
    const counts = [5, 8];
    for (let ring = 0; ring < 2; ring++) {
      const n = counts[ring];
      const r0 = ringR[ring];
      const r1 = ringR[ring + 1];
      const off = ring * 0.4;
      for (let i = 0; i < n; i++) {
        const a0 = off + (i / n) * TAU;
        const a1 = off + ((i + 1) / n) * TAU;
        const am = (a0 + a1) / 2;
        const pts = [
          P(x + Math.cos(a0) * r0, y + Math.sin(a0) * r0),
          P(x + Math.cos(a0) * r1, y + Math.sin(a0) * r1),
          P(x + Math.cos(am) * (r1 + 0.6), y + Math.sin(am) * (r1 + 0.6)),
          P(x + Math.cos(a1) * r1, y + Math.sin(a1) * r1),
          P(x + Math.cos(a1) * r0, y + Math.sin(a1) * r0),
        ];
        g.fillStyle(col(MOSAIC[(i * 3 + ring * 2) % MOSAIC.length]), lit * alpha);
        g.fillPoints(pts, true);
      }
    }
    g.fillStyle(col(MOSAIC[1]), (lit + 0.1) * alpha);
    g.fillCircle(x, y, ringR[0] - 0.5);
    // Leading.
    const leadCol = this.mastered ? GL.gold : GL.lead;
    g.lineStyle(1.1, col(leadCol), 0.85 * alpha);
    g.strokeCircle(x, y, ringR[0]);
    g.strokeCircle(x, y, ringR[1]);
    for (let ring = 0; ring < 2; ring++) {
      const n = counts[ring];
      for (let i = 0; i < n; i++) {
        const a = ring * 0.4 + (i / n) * TAU;
        g.lineBetween(x + Math.cos(a) * ringR[ring], y + Math.sin(a) * ringR[ring], x + Math.cos(a) * ringR[ring + 1], y + Math.sin(a) * ringR[ring + 1]);
      }
    }
    g.lineStyle(1.4, col(leadCol), alpha);
    g.strokeCircle(x, y, R - 0.2);
    // The glass catches the light.
    g.fillStyle(GL.white, 0.5 * alpha);
    g.fillEllipse(x - 6, y - 9, 10, 5);
    g.fillStyle(GL.white, 0.8 * alpha);
    g.fillCircle(x - 9, y - 8, 1.6);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // Shards drift round the orb; Glorious Purpose spins them fast, mastery adds more.
    const n = this.mastered ? 8 : 5;
    const spin = this.t * (0.7 + this.purpose * 2.6);
    for (let i = 0; i < n; i++) {
      const a = spin + (i / n) * TAU;
      const r = 25 + Math.sin(this.t * 1.7 + i * 1.3) * 3;
      const sx = x + Math.cos(a) * r;
      const sy = y + Math.sin(a) * r * 0.75 - 2;
      drawShard(g, sx, sy, a + Math.PI / 2 + Math.sin(this.t * 2 + i) * 0.4, 7 + (i % 3), col(MOSAIC[i % MOSAIC.length]), alpha);
    }
    if (this.mastered) {
      // A thin gilded halo of leading over the crown.
      g.lineStyle(1.6, col(GL.gold), 0.9 * alpha);
      g.strokeEllipse(x, y - 24, 22, 6);
    }
    // The blowpipe and its bulb, out along the aim.
    if (this.blowing > 0) {
      const ang = this.facing;
      const hx = x + Math.cos(ang) * 16;
      const hy = y + Math.sin(ang) * 16;
      const ex = x + Math.cos(ang) * 30;
      const ey = y + Math.sin(ang) * 30;
      g.lineStyle(2, col(GL.lead), alpha);
      g.lineBetween(hx, hy, ex, ey);
      const size = 3 + this.blowing * 8;
      drawBlown(g, this.blowShape, ex + Math.cos(ang) * size, ey + Math.sin(ang) * size, ang, size, col(this.blowColor), alpha, this.t, true);
    }
    if (this.forging > 0 && this.forgeKind) {
      // The weapon takes shape over the head, glowing hot, then cooling to glass.
      const k = this.forging;
      g.fillStyle(col(GL.flame), (1 - k) * 0.35 * alpha);
      g.fillCircle(x, y - 34, 10 + k * 4);
      drawGlassWeapon(g, col, this.forgeKind, x, y - 34, -Math.PI / 2, 0.45 + k * 0.4, alpha * (0.35 + k * 0.65), 3, this.t, 1 - k);
    }
  }
}

// ── Blown glass (Click) ─────────────────────────────────────────────────────

/** A blown glass bulb of `shape`, pointing along `ang`. `hot` adds the orange glow of fresh glass. */
export function drawBlown(
  g: Phaser.GameObjects.Graphics, shape: BlowShape, x: number, y: number, ang: number, size: number,
  color: number, alpha: number, t: number, hot = false,
): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const at = (f: number, side: number): Phaser.Geom.Point => P(x + c * f * size - s * side * size, y + s * f * size + c * side * size);
  if (hot) {
    g.fillStyle(GL.flame, 0.3 * alpha);
    g.fillCircle(x, y, size * 1.4);
  }
  g.fillStyle(color, 0.7 * alpha);
  switch (shape) {
    case 'ball':
      g.fillCircle(x, y, size);
      break;
    case 'cone':
      g.fillPoints([at(1.3, 0), at(-0.8, 0.8), at(-1, 0), at(-0.8, -0.8)], true);
      break;
    case 'vase':
      g.fillCircle(x - c * size * 0.3, y - s * size * 0.3, size * 0.8);
      g.fillPoints([at(0.2, 0.35), at(1.1, 0.55), at(1.1, -0.55), at(0.2, -0.35)], true);
      break;
    case 'star': {
      const pts: Phaser.Geom.Point[] = [];
      for (let i = 0; i < 10; i++) {
        const a = ang + t * 6 + (i / 10) * TAU;
        const r = (i % 2 ? 0.45 : 1.15) * size;
        pts.push(P(x + Math.cos(a) * r, y + Math.sin(a) * r));
      }
      g.fillPoints(pts, true);
      break;
    }
    case 'bottle':
      g.fillEllipse(x - c * size * 0.25, y - s * size * 0.25, size * 1.7, size * 1.7);
      g.fillPoints([at(0.5, 0.22), at(1.4, 0.22), at(1.4, -0.22), at(0.5, -0.22)], true);
      break;
    case 'spike':
      g.fillPoints([at(1.6, 0), at(0, 0.45), at(-0.9, 0.2), at(-0.9, -0.2), at(0, -0.45)], true);
      break;
  }
  // A hard highlight and a dark rim, so it reads as glass and not paint.
  g.fillStyle(GL.white, 0.75 * alpha);
  g.fillCircle(x - size * 0.3, y - size * 0.35, Math.max(1, size * 0.22));
  g.lineStyle(1, GL.lead, 0.45 * alpha);
  if (shape === 'ball') g.strokeCircle(x, y, size);
}

// ── Forged weapons (E / Q) ───────────────────────────────────────────────────

/**
 * A glass weapon, hilt at (x, y), pointing along `ang`. `uses` (0..3) cracks it as it wears;
 * `hot` (0..1) is the forge glow still in it.
 */
export function drawGlassWeapon(
  g: Phaser.GameObjects.Graphics, col: GlassColorFn, kind: GlassWeaponKind, x: number, y: number, ang: number,
  scale: number, alpha: number, uses: number, t: number, hot = 0,
): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const at = (f: number, side: number): Phaser.Geom.Point => P(x + (c * f - s * side) * scale, y + (s * f + c * side) * scale);
  const tint = col(kind === 'dagger' ? MOSAIC[0] : kind === 'blade' ? MOSAIC[2] : MOSAIC[4]);
  // Hilt: a lead grip and a gold guard.
  g.lineStyle(3 * scale, col(GL.lead), alpha);
  g.lineBetween(at(-7, 0).x, at(-7, 0).y, at(0, 0).x, at(0, 0).y);
  g.fillStyle(col(GL.gold), alpha);
  g.fillCircle(at(-8, 0).x, at(-8, 0).y, 1.8 * scale);
  let body: Phaser.Geom.Point[];
  if (kind === 'dagger') {
    g.lineStyle(2.4 * scale, col(GL.gold), alpha);
    g.lineBetween(at(0, -4).x, at(0, -4).y, at(0, 4).x, at(0, 4).y);
    body = [at(1, -2.6), at(15, -1), at(19, 0), at(15, 1), at(1, 2.6)];
  } else if (kind === 'blade') {
    g.lineStyle(2.6 * scale, col(GL.gold), alpha);
    g.lineBetween(at(0, -6).x, at(0, -6).y, at(0, 6).x, at(0, 6).y);
    body = [at(1, -3.4), at(26, -4.2), at(34, 0), at(28, 3), at(1, 3.4)];
  } else {
    g.lineStyle(2.6 * scale, col(GL.lead), alpha);
    g.lineBetween(at(0, 0).x, at(0, 0).y, at(14, 0).x, at(14, 0).y);
    const hx = at(20, 0);
    const pts: Phaser.Geom.Point[] = [];
    for (let i = 0; i < 12; i++) {
      const a = ang + (i / 12) * TAU;
      const r = (i % 2 ? 6.2 : 8.4) * scale;
      pts.push(P(hx.x + Math.cos(a) * r, hx.y + Math.sin(a) * r));
    }
    body = pts;
  }
  if (hot > 0) {
    g.fillStyle(GL.flame, hot * 0.6 * alpha);
    g.fillPoints(body, true);
  }
  g.fillStyle(tint, 0.62 * alpha);
  g.fillPoints(body, true);
  g.lineStyle(1, GL.white, 0.85 * alpha);
  g.strokePoints(body, true);
  // A bright edge glint that slides along it.
  const gl = (Math.sin(t * 2.2 + x * 0.01) + 1) / 2;
  const tip = kind === 'dagger' ? 17 : kind === 'blade' ? 30 : 20;
  const gp = at(3 + gl * (tip - 3), kind === 'mace' ? -5 : -1);
  g.fillStyle(GL.white, 0.9 * alpha);
  g.fillCircle(gp.x, gp.y, 1.2 * scale);
  // Cracks: one per use spent.
  g.lineStyle(0.9, GL.white, 0.9 * alpha);
  for (let i = 0; i < Math.min(3, 3 - uses); i++) {
    const f = tip * (0.35 + i * 0.2);
    const a0 = at(f, -2.5 + i);
    const a1 = at(f + 3, 0.5 - i * 0.4);
    const a2 = at(f + 1, 2.4 - i);
    g.lineBetween(a0.x, a0.y, a1.x, a1.y);
    g.lineBetween(a1.x, a1.y, a2.x, a2.y);
  }
}

// ── Attacks ─────────────────────────────────────────────────────────────────

/** Dagger: a quick bright crescent slash. `k` 0..1 over its life. */
export function drawSlash(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, r: number, half: number, k: number, color: number, flip: boolean,
): void {
  const a = 1 - k;
  const sweep = half * 2 * Math.min(1, k * 3);
  const a0 = flip ? ang + half - sweep : ang - half;
  const a1 = flip ? ang + half : ang - half + sweep;
  g.lineStyle(7, color, 0.25 * a);
  g.beginPath(); g.arc(x, y, r * 0.85, a0, a1); g.strokePath();
  g.lineStyle(3, GL.white, 0.9 * a);
  g.beginPath(); g.arc(x, y, r * 0.85, a0, a1); g.strokePath();
  g.lineStyle(1.5, color, 0.8 * a);
  g.beginPath(); g.arc(x, y, r * 0.65, a0, a1); g.strokePath();
}

/** Blade: a travelling crescent wave of glass. */
export function drawBladeWave(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, w: number, color: number, alpha: number, t: number): void {
  const half = 0.9;
  const r = w;
  const cx = x - Math.cos(ang) * r * 0.7;
  const cy = y - Math.sin(ang) * r * 0.7;
  g.lineStyle(10, color, 0.22 * alpha);
  g.beginPath(); g.arc(cx, cy, r, ang - half, ang + half); g.strokePath();
  g.lineStyle(4, color, 0.7 * alpha);
  g.beginPath(); g.arc(cx, cy, r, ang - half, ang + half); g.strokePath();
  g.lineStyle(1.6, GL.white, alpha);
  g.beginPath(); g.arc(cx, cy, r + 1, ang - half * 0.85, ang + half * 0.85); g.strokePath();
  // Glitter shed behind it.
  for (let i = 0; i < 4; i++) {
    const a = ang + Math.PI + (rnd(Math.floor(t * 20), i) - 0.5) * 1.6;
    const d = 8 + rnd(Math.floor(t * 20), i + 9) * 14;
    g.fillStyle(MOSAIC[i % MOSAIC.length], 0.7 * alpha);
    g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 2);
  }
}

/** Mace: the slam — a ring of cracked floor and glass thrown up. `k` 0..1. */
export function drawSlam(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, k: number, seed: number, color: number, col: GlassColorFn = (c) => c): void {
  const a = 1 - k;
  const rr = r * (0.4 + 0.6 * Math.min(1, k * 2.2));
  g.fillStyle(color, 0.18 * a);
  g.fillCircle(x, y, rr);
  g.lineStyle(3, GL.white, 0.8 * a);
  g.strokeCircle(x, y, rr);
  g.lineStyle(1.4, GL.lead, 0.6 * a);
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * TAU + rnd(seed, i) * 0.5;
    const len = rr * (0.5 + rnd(seed, i + 3) * 0.5);
    const mx = x + Math.cos(ang + 0.15) * len * 0.5;
    const my = y + Math.sin(ang + 0.15) * len * 0.5;
    g.lineBetween(x, y, mx, my);
    g.lineBetween(mx, my, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
  }
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU + rnd(seed, i + 20);
    const d = rr * (0.6 + k * 0.6);
    drawShard(g, x + Math.cos(ang) * d, y + Math.sin(ang) * d - Math.sin(k * Math.PI) * 18, ang, 7, col(MOSAIC[i % MOSAIC.length]), a);
  }
}

/** A bare glass fist: a short jab flash. */
export function drawPunch(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, k: number, col: GlassColorFn = (c) => c): void {
  const a = 1 - k;
  const d = 10 + k * 10;
  const px = x + Math.cos(ang) * d;
  const py = y + Math.sin(ang) * d;
  g.fillStyle(col(GL.glassLit), 0.6 * a);
  g.fillCircle(px, py, 9 * a + 3);
  g.lineStyle(2, GL.white, 0.9 * a);
  for (let i = -1; i <= 1; i++) {
    const aa = ang + i * 0.5;
    g.lineBetween(px + Math.cos(aa) * 8, py + Math.sin(aa) * 8, px + Math.cos(aa) * (14 + k * 6), py + Math.sin(aa) * (14 + k * 6));
  }
}

/** Glass breaking: a burst of tumbling pieces. `k` 0..1. */
export function drawBreak(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number, seed: number, big: boolean, col: GlassColorFn = (c) => c): void {
  const a = 1 - k;
  const n = big ? 12 : 7;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + rnd(seed, i);
    const d = (big ? 40 : 22) * (0.3 + k) * (0.6 + rnd(seed, i + 5) * 0.6);
    drawShard(g, x + Math.cos(ang) * d, y + Math.sin(ang) * d + k * k * 10, ang + k * 6 * (rnd(seed, i + 9) - 0.5), big ? 8 : 5, col(MOSAIC[(i + seed) % MOSAIC.length]), a);
  }
  g.fillStyle(GL.white, 0.6 * a * (1 - k));
  g.fillCircle(x, y, (big ? 16 : 8) * (1 - k * 0.5));
}

// ── Temper (R) ──────────────────────────────────────────────────────────────

/** Refining fire: tongues of white-hot flame licking up round the body. */
export function drawTemperFlame(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, a: number, behind: boolean, col: GlassColorFn = (c) => c): void {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const base = (i / n) * TAU + t * 0.8;
    const bx = x + Math.cos(base) * 15;
    const by = y + Math.sin(base) * 9 + 6;
    const back = Math.sin(base) < 0;
    if (back !== behind) continue;
    const h = 14 + Math.sin(t * 9 + i * 1.7) * 5;
    const w = 5 + Math.sin(t * 7 + i) * 1.2;
    const sway = Math.sin(t * 6 + i * 2.1) * 3;
    const pts = [P(bx - w, by), P(bx + sway * 0.5, by - h * 0.55 - w * 0.2), P(bx + sway, by - h), P(bx + w, by)];
    g.fillStyle(col(GL.flameDeep), 0.45 * a);
    g.fillPoints(pts, true);
    const inner = [P(bx - w * 0.5, by), P(bx + sway * 0.7, by - h * 0.7), P(bx + w * 0.5, by)];
    g.fillStyle(col(GL.flameHot), 0.7 * a);
    g.fillPoints(inner, true);
  }
}

// ── Defenestrate (F) ────────────────────────────────────────────────────────

/**
 * The arena wall shattering where a body went through it: a pane spidering out from the point,
 * then pieces falling away. `nx, ny` is the wall's inward normal. `k` 0..1 over its life.
 */
export function drawWallShatter(
  g: Phaser.GameObjects.Graphics, x: number, y: number, nx: number, ny: number, k: number, seed: number,
): void {
  const a = 1 - Math.max(0, (k - 0.6) / 0.4);
  const tx = -ny;
  const ty = nx;
  const len = 70;
  // The pane itself: a pale sheet along the wall.
  g.fillStyle(GL.glassLit, 0.25 * a);
  g.fillPoints([
    P(x + tx * len, y + ty * len), P(x + tx * len + nx * 6, y + ty * len + ny * 6),
    P(x - tx * len + nx * 6, y - ty * len + ny * 6), P(x - tx * len, y - ty * len),
  ], true);
  // Spider cracks.
  g.lineStyle(1.6, GL.white, 0.95 * a);
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    const spread = rnd(seed, i) * 0.9 + 0.1;
    const dx = tx * side * spread + nx * (1 - spread) * 0.6;
    const dy = ty * side * spread + ny * (1 - spread) * 0.6;
    const L = len * (0.5 + rnd(seed, i + 7) * 0.6) * Math.min(1, k * 5);
    const mx = x + dx * L * 0.5 + tx * (rnd(seed, i + 2) - 0.5) * 6;
    const my = y + dy * L * 0.5 + ty * (rnd(seed, i + 2) - 0.5) * 6;
    g.lineBetween(x, y, mx, my);
    g.lineBetween(mx, my, x + dx * L, y + dy * L);
  }
  g.lineStyle(1, GL.white, 0.7 * a);
  g.strokeCircle(x, y, 10 + Math.min(1, k * 5) * 10);
  // The hole: pieces blown outward and falling.
  for (let i = 0; i < 14; i++) {
    const s = (rnd(seed, i + 30) - 0.5) * 2;
    const out = 10 + k * (40 + rnd(seed, i + 40) * 50);
    const px = x + tx * s * 30 - nx * out;
    const py = y + ty * s * 30 - ny * out + k * k * 40;
    drawShard(g, px, py, k * 8 + i, 6 + rnd(seed, i) * 5, MOSAIC[i % MOSAIC.length], a * (1 - k * 0.6));
  }
}

/** The shadow of a body about to fall back into the arena. `k` 0..1 as it nears the floor. */
export function drawFallShadow(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number, t: number): void {
  g.fillStyle(0x000000, 0.15 + 0.3 * k);
  g.fillEllipse(x, y + 16, 14 + 30 * k, 5 + 9 * k);
  g.lineStyle(1.5, GL.white, 0.4 + 0.4 * Math.sin(t * 12) * 0.5);
  g.strokeEllipse(x, y + 16, 46, 16);
  // Glass glitter falling with them.
  for (let i = 0; i < 5; i++) {
    const fx = x + (rnd(7, i) - 0.5) * 50;
    const fy = y - 120 * (1 - k) - rnd(3, i) * 30;
    drawShard(g, fx, fy, Math.PI / 2 + i, 5, MOSAIC[i % MOSAIC.length], 0.8);
  }
}

/** Shards stuck in a body: little coloured splinters jutting out, one per shard (a few drawn). */
export function drawEmbedded(g: Phaser.GameObjects.Graphics, x: number, y: number, n: number, t: number, alpha: number): void {
  const shown = Math.min(n, 8);
  for (let i = 0; i < shown; i++) {
    const a = -Math.PI * 0.9 + (i / Math.max(1, shown - 1)) * Math.PI * 0.8 + Math.sin(t + i) * 0.03;
    const r = 17;
    drawShard(g, x + Math.cos(a) * r, y + Math.sin(a) * r, a, 8, MOSAIC[i % MOSAIC.length], alpha);
  }
}
