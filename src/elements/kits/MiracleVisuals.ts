import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Miracle — a white being with golden eyes held shut, hung about with floating golden ornaments.
 * Everything the kit draws lives here: the rig (and its angel wings for Hail Mary), Undeniable
 * Fortune's burst, blessed shots, Never Twice's wandering mark and its lightning, Quantum Tunnel's
 * aura, Spontaneous Combustion's glow and pieces, and Hail Mary's laser, eyes and tug-of-war bar.
 */

export type MiracleColorFn = ColorFn;

export const MR = {
  white: 0xffffff,
  pearl: 0xf6f3ea,
  pearlShade: 0xdcd5c4,
  pearlDark: 0xaea58f,
  gold: 0xe0b53a,
  goldLit: 0xffe27a,
  goldDark: 0x94701c,
  halo: 0xfff2b0,
  holy: 0xfffbe8,
  mark: 0xffd23a,
  markDark: 0xb88a12,
  bolt: 0xfff38a,
  sky: 0xbfe3ff,
  red: 0xe0283a,
  redLit: 0xff7a7a,
  redDark: 0x6e0c16,
  ink: 0x14111c,
};

const MIRACLE_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.6, color: MR.halo, alpha: 0.22 },
    { r: 6, color: MR.pearlDark, alpha: 1 },
    { r: 5, color: MR.pearl, alpha: 1, ox: -0.5, oy: -0.5 },
    { r: 1.6, color: MR.white, alpha: 0.95, ox: -1.6, oy: -1.8 },
  ],
  // The eyes are gold and never open.
  eyeWhite: MR.goldLit,
  eyePupil: MR.gold,
  squash: { div: 15, x: 0.25, y: 0.18 },
};

/** A four-pointed sparkle. */
function sparkle(g: Phaser.GameObjects.Graphics, color: number, x: number, y: number, r: number, alpha: number, rot = 0): void {
  g.fillStyle(color, alpha);
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + i * (Math.PI / 4);
    const rr = i % 2 === 0 ? r : r * 0.28;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fillPath();
}

/** One floating golden ornament: a little diamond, a ring or a star, by `kind`. */
function ornament(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, kind: number, x: number, y: number, s: number, spin: number, alpha: number): void {
  if (kind === 0) {
    // A cut diamond.
    g.fillStyle(col(MR.goldDark), alpha);
    g.fillTriangle(x, y - 5 * s, x - 3.6 * s, y, x, y + 5 * s);
    g.fillStyle(col(MR.gold), alpha);
    g.fillTriangle(x, y - 5 * s, x + 3.6 * s, y, x, y + 5 * s);
    g.fillStyle(col(MR.goldLit), alpha);
    g.fillTriangle(x, y - 5 * s, x + 1.6 * s, y - 1 * s, x, y);
  } else if (kind === 1) {
    // A ring, turning (seen edge-on as it spins).
    const w = Math.max(1.2, Math.abs(Math.cos(spin)) * 4.4 * s);
    g.lineStyle(1.8 * s, col(MR.gold), alpha);
    g.strokeEllipse(x, y, w * 2, 8.4 * s);
    g.lineStyle(0.8 * s, col(MR.goldLit), alpha);
    g.strokeEllipse(x - 0.4, y - 0.4, w * 1.6, 7 * s);
  } else {
    // A small star.
    sparkle(g, col(MR.goldDark), x, y + 0.5, 5.4 * s, alpha, spin * 0.3);
    sparkle(g, col(MR.gold), x, y, 5 * s, alpha, spin * 0.3);
    g.fillStyle(col(MR.goldLit), alpha);
    g.fillCircle(x, y, 1.3 * s);
  }
}

/** A feathered wing on one side (`side` −1 left, +1 right). `open` 0…1, `flap` −1…1. */
function drawWing(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, x: number, y: number, side: number, open: number, flap: number, alpha: number): void {
  if (open <= 0.01) return;
  const span = 44 * open;
  const lift = -0.35 - flap * 0.25;
  for (let row = 0; row < 3; row++) {
    const n = 6 - row;
    const len = span * (1 - row * 0.22);
    for (let i = 0; i < n; i++) {
      const k = i / Math.max(1, n - 1);
      const a = lift + k * 1.15;
      const bx = x + side * (6 + row * 3);
      const by = y - 4 + row * 3;
      const tipX = bx + side * Math.cos(a) * len;
      const tipY = by + Math.sin(a) * len * 0.75;
      const w = 5.2 - row * 0.9;
      const nx = -Math.sin(a) * w;
      const ny = Math.cos(a) * w * 0.75;
      const shade = row === 0 ? MR.pearlShade : row === 1 ? MR.pearl : MR.white;
      g.fillStyle(col(shade), alpha * (0.85 + row * 0.05));
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo((bx + tipX) / 2 + side * nx, (by + tipY) / 2 + ny);
      g.lineTo(tipX, tipY);
      g.lineTo((bx + tipX) / 2 - side * nx * 0.4, (by + tipY) / 2 - ny * 0.4);
      g.closePath();
      g.fillPath();
      if (row === 0) {
        g.lineStyle(0.8, col(MR.goldLit), 0.55 * alpha);
        g.lineBetween(bx, by, tipX, tipY);
      }
    }
  }
}

// ── The rig ──────────────────────────────────────────────────────────────────

export class MiracleAvatar extends BaseAvatar {
  /** 0…1 how far the angel wings are spread (Hail Mary). */
  wings = 0;
  /** 0…1 flare on a cast. Decays on its own. */
  flare = 0;
  /** Spontaneous Combustion is ready: the ornaments glow brighter. */
  ready = false;

  constructor(scene: Phaser.Scene, tint: MiracleColorFn, depth = 6) {
    super(scene, tint, depth, MIRACLE_AVATAR);
    this.eyesShut = true;
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 300);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? MR.goldLit : MR.halo), on ? 0.45 : 0.22));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(MR.pearlDark), 0.32 * a);
    g.fillEllipse(x, y + 20, 36, 8);
    // A soft holy light all round.
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 2.4);
    g.fillStyle(col(MR.halo), (0.1 + 0.05 * pulse + 0.25 * this.flare) * a);
    g.fillCircle(x, y, 28 + pulse * 2);
    g.fillStyle(col(MR.white), (0.08 + 0.2 * this.flare) * a);
    g.fillCircle(x, y, 22);
    // Wings behind the body.
    if (this.wings > 0.01) {
      const flap = Math.sin(this.t * 5);
      drawWing(g, col, x, y, -1, this.wings, flap, a * 1.3);
      drawWing(g, col, x, y, 1, this.wings, flap, a * 1.3);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const bob = Math.sin(this.t * 1.8) * 0.8;
    const cy = y + bob;
    // The white body, softly shaded.
    g.fillStyle(col(MR.pearlDark), alpha);
    g.fillCircle(x, cy, 17.5);
    g.fillStyle(col(MR.pearlShade), alpha);
    g.fillCircle(x - 0.4, cy - 0.6, 16.6);
    g.fillStyle(col(MR.pearl), alpha);
    g.fillCircle(x - 1.2, cy - 1.6, 15);
    g.fillStyle(col(MR.white), 0.8 * alpha);
    g.fillEllipse(x - 5.5, cy - 8, 10, 6);
    // A gold filigree band low on the body.
    g.lineStyle(1.4, col(MR.gold), alpha);
    g.beginPath();
    g.arc(x, cy, 14.2, 0.35, Math.PI - 0.35);
    g.strokePath();
    for (let i = 0; i < 5; i++) {
      const ang = 0.55 + i * ((Math.PI - 1.1) / 4);
      g.fillStyle(col(i === 2 ? MR.goldLit : MR.gold), alpha);
      g.fillCircle(x + Math.cos(ang) * 14.2, cy + Math.sin(ang) * 14.2, i === 2 ? 1.9 : 1.2);
    }
    // Closed-eye lashes: two small golden curves under where the eyes rest.
    g.lineStyle(1.2, col(MR.goldDark), 0.9 * alpha);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(x + s * 7.2, cy - 4.6, 3.4, 0.25, Math.PI - 0.25);
      g.strokePath();
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    // The halo, floating and tilted.
    const hy = y - 25 + Math.sin(t * 1.6) * 1.6;
    g.lineStyle(4, col(MR.halo), 0.25 * alpha);
    g.strokeEllipse(x, hy, 26, 7);
    g.lineStyle(2, col(MR.gold), alpha);
    g.strokeEllipse(x, hy, 22, 5.6);
    g.lineStyle(0.9, col(MR.goldLit), alpha);
    g.strokeEllipse(x - 0.5, hy - 0.6, 18, 4);
    // Ornaments circling slowly, each bobbing on its own.
    const n = this.mastered ? 5 : 4;
    const glow = this.ready ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const a = t * 0.7 + i * (TAU / n);
      const ox = x + Math.cos(a) * 27;
      const oy = y - 2 + Math.sin(a) * 9 + Math.sin(t * 2.2 + i * 1.7) * 3;
      // Behind the body on the far side: dimmer.
      const far = Math.sin(a) < 0 ? 0.55 : 1;
      if (glow || this.flare > 0) {
        g.fillStyle(col(MR.halo), (0.18 * glow + 0.3 * this.flare) * alpha * far);
        g.fillCircle(ox, oy, 7);
      }
      ornament(g, col, i % 3, ox, oy, 0.9 + 0.1 * Math.sin(t * 3 + i), t * 2 + i, alpha * far);
    }
    // The occasional glint off the gold.
    const gl = (t * 0.45) % 1;
    if (gl < 0.12) sparkle(g, col(MR.white), x + 11, y - 13, 4 * Math.sin((gl / 0.12) * Math.PI), alpha, t);
  }
}

// ── Undeniable Fortune (Click) ───────────────────────────────────────────────

/** The burst of angelic energy: a white shockwave ring with rays and loose feathers. `k` 0…1. */
export function drawFortuneBurst(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  const e = 1 - (1 - k) * (1 - k);
  const fade = 1 - k;
  const rr = r * (0.25 + 0.75 * e);
  g.fillStyle(col(MR.holy), 0.22 * fade);
  g.fillCircle(x, y, rr);
  g.fillStyle(col(MR.white), 0.35 * fade * fade);
  g.fillCircle(x, y, rr * 0.45);
  g.lineStyle(6 * fade + 1, col(MR.halo), 0.5 * fade);
  g.strokeCircle(x, y, rr);
  g.lineStyle(2, col(MR.white), 0.95 * fade);
  g.strokeCircle(x, y, rr);
  // Rays.
  for (let i = 0; i < 12; i++) {
    const a = seed + i * (TAU / 12);
    const r0 = rr * 0.35;
    const r1 = rr * (0.85 + 0.15 * Math.sin(seed * 3 + i));
    g.lineStyle(i % 2 ? 1.4 : 2.4, col(i % 3 === 0 ? MR.goldLit : MR.white), 0.7 * fade);
    g.lineBetween(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1);
  }
  // Feathers drifting out.
  for (let i = 0; i < 7; i++) {
    const a = seed * 1.7 + i * (TAU / 7);
    const d = rr * (0.6 + 0.35 * ((i * 37) % 10) / 10);
    const fx = x + Math.cos(a) * d;
    const fy = y + Math.sin(a) * d + k * 10;
    drawFeather(g, col, fx, fy, a + k * 2, 5, fade);
  }
}

export function drawFeather(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, x: number, y: number, ang: number, len: number, alpha: number): void {
  const cx = Math.cos(ang);
  const cy = Math.sin(ang);
  g.fillStyle(col(MR.white), alpha);
  g.beginPath();
  g.moveTo(x - cx * len, y - cy * len);
  g.lineTo(x - cy * len * 0.38, y + cx * len * 0.38);
  g.lineTo(x + cx * len, y + cy * len);
  g.lineTo(x + cy * len * 0.38, y - cx * len * 0.38);
  g.closePath();
  g.fillPath();
  g.lineStyle(0.7, col(MR.pearlDark), alpha * 0.8);
  g.lineBetween(x - cx * len, y - cy * len, x + cx * len, y + cy * len);
}

/** The glow behind a blessed shot: a white halo, gold sparkles, and a trail. */
export function drawBlessedGlow(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, x: number, y: number, vx: number, vy: number, size: number, t: number, homing: boolean): void {
  const sp = Math.hypot(vx, vy) || 1;
  const ux = vx / sp;
  const uy = vy / sp;
  // Trail.
  for (let i = 1; i <= 6; i++) {
    const d = i * (homing ? 7 : 5);
    g.fillStyle(col(i % 2 ? MR.white : MR.halo), (0.4 - i * 0.055) * (homing ? 1.2 : 1));
    g.fillCircle(x - ux * d, y - uy * d, Math.max(1, size * (0.7 - i * 0.08)));
  }
  const pulse = 0.5 + 0.5 * Math.sin(t * 14);
  g.fillStyle(col(MR.halo), 0.28 + 0.12 * pulse);
  g.fillCircle(x, y, size + 6 + pulse * 2);
  g.fillStyle(col(MR.white), 0.55);
  g.fillCircle(x, y, size + 2);
  sparkle(g, col(MR.goldLit), x + Math.cos(t * 9) * (size + 5), y + Math.sin(t * 9) * (size + 5), 3, 0.9, t * 4);
}

// ── Never Twice (E) ──────────────────────────────────────────────────────────

/** The wandering yellow circle. `k` 0…1 how close the strike is. */
export function drawWanderMark(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, x: number, y: number, r: number, k: number, t: number, second: boolean): void {
  const urgency = k * k;
  const pulse = 0.5 + 0.5 * Math.sin(t * (6 + urgency * 22));
  g.fillStyle(col(MR.mark), 0.1 + 0.16 * urgency + 0.06 * pulse);
  g.fillCircle(x, y, r);
  g.lineStyle(2.4, col(second ? MR.white : MR.mark), 0.75 + 0.25 * pulse);
  g.strokeCircle(x, y, r);
  // The ring closing in on the strike.
  g.lineStyle(1.4, col(MR.goldLit), 0.8);
  g.strokeCircle(x, y, Math.max(2, r * (1 - k)));
  // Tick marks spinning round the rim.
  for (let i = 0; i < 8; i++) {
    const a = t * (second ? -2 : 2) + i * (TAU / 8);
    g.lineStyle(2, col(MR.markDark), 0.8);
    g.lineBetween(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5), x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3));
  }
  // Little sparks gathering in the last half.
  if (k > 0.5) {
    for (let i = 0; i < 5; i++) {
      const a = t * 5 + i * 1.3;
      const d = r * (1 - ((t * 2 + i * 0.2) % 1));
      sparkle(g, col(MR.white), x + Math.cos(a) * d, y + Math.sin(a) * d, 2.4, (k - 0.5) * 2, a);
    }
  }
}

/** A jagged bolt from the sky down onto (x, y), with the ground flash. `k` 0…1 over its life. */
export function drawLightning(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, x: number, y: number, r: number, k: number, seed: number, topY: number): void {
  const fade = 1 - k;
  // The ground flash.
  g.fillStyle(col(MR.bolt), 0.35 * fade);
  g.fillCircle(x, y, r * (0.7 + 0.3 * k));
  g.lineStyle(3 * fade + 1, col(MR.white), 0.9 * fade);
  g.strokeCircle(x, y, r * (0.8 + 0.4 * k));
  if (k > 0.55) return;
  // The bolt: a zigzag that splits once.
  const kk = k / 0.55;
  const steps = 9;
  const pts: { x: number; y: number }[] = [];
  let rnd = seed * 1000;
  const next = (): number => { rnd = (rnd * 9301 + 49297) % 233280; return rnd / 233280; };
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const jitter = i === 0 || i === steps ? 0 : (next() - 0.5) * 34;
    pts.push({ x: x + jitter, y: topY + (y - topY) * f });
  }
  for (const [w, c, a] of [[9, MR.halo, 0.35], [4, MR.bolt, 0.9], [1.6, MR.white, 1]] as const) {
    g.lineStyle(w * (1 - kk * 0.6), col(c), a * (1 - kk));
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) g.lineTo(p.x, p.y);
    g.strokePath();
  }
  // A fork.
  const fi = 4 + Math.floor(next() * 3);
  const fp = pts[fi];
  g.lineStyle(1.6, col(MR.bolt), 0.8 * (1 - kk));
  g.beginPath();
  g.moveTo(fp.x, fp.y);
  g.lineTo(fp.x + (next() - 0.5) * 50, fp.y + 26);
  g.lineTo(fp.x + (next() - 0.5) * 70, fp.y + 48);
  g.strokePath();
  // Sparks on impact.
  for (let i = 0; i < 6; i++) {
    const a = seed * 5 + i * (TAU / 6);
    const d = r * 0.4 + kk * r * 0.6;
    sparkle(g, col(MR.white), x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, 3.4, 1 - kk, a);
  }
}

// ── Quantum Tunnel (R) ───────────────────────────────────────────────────────

/** The white aura left along the tunnel. `life` 0…1 how much of it is left. */
export function drawTunnelAura(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, x1: number, y1: number, x2: number, y2: number, halfW: number, life: number, t: number, seed: number): void {
  const a = Math.min(1, life * 4);
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const nx = -uy;
  const ny = ux;
  // A soft band.
  for (const [w, c, al] of [[halfW * 2, MR.halo, 0.16], [halfW * 1.2, MR.white, 0.22], [3, MR.white, 0.85]] as const) {
    g.lineStyle(w, col(c), al * a);
    g.lineBetween(x1, y1, x2, y2);
  }
  // Two shimmering edges.
  for (const s of [-1, 1]) {
    g.lineStyle(1.2, col(MR.goldLit), 0.55 * a);
    g.beginPath();
    for (let i = 0; i <= 14; i++) {
      const f = i / 14;
      const w = halfW * (0.75 + 0.25 * Math.sin(t * 5 + f * 9 + s));
      const px = x1 + ux * len * f + nx * w * s;
      const py = y1 + uy * len * f + ny * w * s;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokePath();
  }
  // Motes drifting along it.
  for (let i = 0; i < 7; i++) {
    const f = (t * 0.25 + i / 7 + seed) % 1;
    const w = Math.sin(t * 3 + i * 2) * halfW * 0.6;
    sparkle(g, col(i % 2 ? MR.white : MR.goldLit), x1 + ux * len * f + nx * w, y1 + uy * len * f + ny * w, 2.6, 0.85 * a, t * 2 + i);
  }
}

/** The flash where the Miracle user left or arrived. `k` 0…1. */
export function drawTunnelFlash(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, x: number, y: number, k: number, arriving: boolean): void {
  const fade = 1 - k;
  const r = arriving ? 10 + k * 34 : 34 - k * 26;
  g.lineStyle(3 * fade + 0.5, col(MR.white), fade);
  g.strokeCircle(x, y, Math.max(2, r));
  g.lineStyle(1.2, col(MR.goldLit), 0.8 * fade);
  g.strokeCircle(x, y, Math.max(1, r * 0.7));
  g.fillStyle(col(MR.holy), 0.3 * fade);
  g.fillCircle(x, y, Math.max(2, r * 0.8));
}

// ── Spontaneous Combustion (F) ───────────────────────────────────────────────

/** The glow building on the victim before they burst. `k` 0…1. */
export function drawCombustGlow(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, x: number, y: number, r: number, k: number, t: number): void {
  const flick = 0.5 + 0.5 * Math.sin(t * (10 + k * 30));
  g.fillStyle(col(MR.halo), (0.15 + 0.35 * k) * (0.7 + 0.3 * flick));
  g.fillCircle(x, y, r + 8 + k * 8);
  g.fillStyle(col(MR.white), 0.2 + 0.5 * k * k);
  g.fillCircle(x, y, r * (0.6 + 0.4 * k));
  // Cracks of light, more of them as it builds.
  const n = 3 + Math.floor(k * 6);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996;
    const len = r * (0.5 + 0.6 * k);
    g.lineStyle(1.6, col(MR.white), 0.6 + 0.4 * k);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len * 0.55 + Math.sin(a * 3) * 3, y + Math.sin(a) * len * 0.55);
    g.lineTo(x + Math.cos(a + 0.2) * len, y + Math.sin(a + 0.2) * len);
    g.strokePath();
  }
}

/** The burst itself. `k` 0…1. */
export function drawCombustBlast(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, x: number, y: number, r: number, k: number): void {
  const fade = 1 - k;
  g.fillStyle(col(MR.white), 0.7 * fade * fade);
  g.fillCircle(x, y, r * (0.4 + 0.8 * k));
  g.fillStyle(col(MR.goldLit), 0.35 * fade);
  g.fillCircle(x, y, r * (0.3 + 1.1 * k));
  g.lineStyle(3 * fade + 1, col(MR.white), fade);
  g.strokeCircle(x, y, r * (0.5 + 1.2 * k));
}

/** One piece of a burst body: a glowing shard in the victim's colour. */
export function drawPiece(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, bodyColor: number, x: number, y: number, r: number, rot: number, glow: number, hitFlash: number): void {
  g.fillStyle(col(MR.halo), 0.2 + 0.25 * glow);
  g.fillCircle(x, y, r + 4);
  const pts: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = rot + i * (TAU / 5);
    const rr = r * (i % 2 ? 0.7 : 1);
    pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.fillStyle(hitFlash > 0 ? 0xffffff : bodyColor, 1);
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fillPath();
  g.lineStyle(1.4, col(MR.white), 0.9);
  g.strokePath();
}

/** Faint threads pulling the pieces back together. */
export function drawRecombine(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, cx: number, cy: number, pieces: { x: number; y: number }[], k: number): void {
  for (const p of pieces) {
    g.lineStyle(1, col(MR.white), 0.25 * k);
    g.lineBetween(cx, cy, p.x, p.y);
  }
  g.lineStyle(1.5, col(MR.goldLit), 0.4 * k);
  g.strokeCircle(cx, cy, 10 + 6 * (1 - k));
}

// ── Hail Mary (Q) ────────────────────────────────────────────────────────────

/** The laser from the Miracle user down onto the enemy. `power` 0…1, `consume` = the finishing beam. */
export function drawHailBeam(g: Phaser.GameObjects.Graphics, col: MiracleColorFn, x1: number, y1: number, x2: number, y2: number, power: number, t: number, consume: boolean): void {
  const flick = 0.75 + 0.25 * Math.sin(t * 40);
  const w = (consume ? 26 : 6 + 10 * power) * flick;
  g.lineStyle(w * 2, col(MR.halo), 0.18);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(w, col(MR.goldLit), 0.45);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(w * 0.4, col(MR.white), 0.95);
  g.lineBetween(x1, y1, x2, y2);
  // The splash where it lands.
  g.fillStyle(col(MR.white), 0.6);
  g.fillCircle(x2, y2, w * 0.9);
  g.fillStyle(col(MR.halo), 0.3);
  g.fillCircle(x2, y2, w * 1.6 + 4);
  for (let i = 0; i < 5; i++) {
    const a = t * 7 + i * (TAU / 5);
    sparkle(g, col(MR.white), x2 + Math.cos(a) * w * 1.3, y2 + Math.sin(a) * w * 1.3, 3, 0.8, a);
  }
}

/** A clickable eye in the race: golden for the Miracle user, red for the enemy. `born` drives the blink-open. */
export function drawRaceEye(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, age: number, t: number, red: boolean): void {
  const open = Math.min(1, age / 0.18);
  const iris = red ? MR.red : MR.gold;
  const irisLit = red ? MR.redLit : MR.goldLit;
  const dark = red ? MR.redDark : MR.goldDark;
  g.fillStyle(iris, 0.18);
  g.fillCircle(x, y, r + 8 + Math.sin(t * 6) * 2);
  // The almond.
  const h = r * 0.62 * open;
  g.fillStyle(0xfdfaf0, 1);
  g.fillEllipse(x, y, r * 2, Math.max(1, h * 2));
  g.lineStyle(2, dark, 1);
  g.strokeEllipse(x, y, r * 2, Math.max(1, h * 2));
  if (open > 0.3) {
    const look = t * 1.7 + x * 0.01;
    const ix = x + Math.cos(look) * r * 0.22;
    const iy = y + Math.sin(look * 1.3) * h * 0.2;
    const ir = Math.min(r * 0.45, h * 0.95);
    g.fillStyle(iris, 1);
    g.fillCircle(ix, iy, ir);
    g.fillStyle(irisLit, 1);
    g.fillCircle(ix - ir * 0.25, iy - ir * 0.25, ir * 0.45);
    g.fillStyle(MR.ink, 1);
    g.fillCircle(ix, iy, ir * 0.42);
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(ix - ir * 0.35, iy - ir * 0.4, ir * 0.18);
  }
  // Lashes.
  g.lineStyle(1.6, dark, 1);
  for (let i = -2; i <= 2; i++) {
    const a = -Math.PI / 2 + i * 0.32;
    g.lineBetween(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * h, x + Math.cos(a) * (r + 6), y + Math.sin(a) * (h + 6));
  }
}

/** The tug-of-war bar: the Miracle user's gold against the enemy's red, and the clock under it. */
export function drawRaceBar(g: Phaser.GameObjects.Graphics, cx: number, y: number, k: number, left: number): void {
  const bw = 300;
  const bx = cx - bw / 2;
  g.fillStyle(MR.ink, 0.85);
  g.fillRoundedRect(bx - 4, y - 4, bw + 8, 22, 6);
  g.fillStyle(MR.gold, 1);
  g.fillRect(bx, y, bw * k, 14);
  g.fillStyle(MR.red, 1);
  g.fillRect(bx + bw * k, y, bw * (1 - k), 14);
  g.fillStyle(MR.white, 0.9);
  g.fillRect(bx + bw * k - 1, y - 2, 2, 18);
  g.fillStyle(MR.white, 0.9);
  g.fillRect(bx, y + 18, bw * Math.max(0, left), 3);
}

/** The holy wash over the screen while the race runs. */
export function drawRaceWash(g: Phaser.GameObjects.Graphics, w: number, h: number, t: number): void {
  g.fillStyle(MR.ink, 0.28);
  g.fillRect(0, 0, w, h);
  g.fillStyle(MR.halo, 0.06 + 0.03 * Math.sin(t * 2));
  g.fillRect(0, 0, w, h * 0.18);
}
