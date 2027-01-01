import Phaser from 'phaser';
import { MAG, MagmaColorFn, noise } from './MagmaVisuals';
import { PIR, anchorChain, blunderbuss, flintlock } from './MagmaPirateVisuals';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from './ElementVisuals';

/**
 * Art for Magma's five upgrades: the pumped blunderbuss, Quickdraw's window and its flash, the
 * blackout bottle, the harpoon line with its four cutlasses, and the ship's crew. Pure painters,
 * like `MagmaPirateVisuals`: the kit hands in clocks and ratios.
 */

type G = Phaser.GameObjects.Graphics;
type Pt = Phaser.Geom.Point;
const TAU = Math.PI * 2;
const P = (x: number, y: number): Pt => new Phaser.Geom.Point(x, y);
const clamp01 = (v: number): number => Phaser.Math.Clamp(v, 0, 1);

export type MateKind = 'sword' | 'pistol' | 'blunder';

// ── Click+: Pump-Charge ──────────────────────────────────────────────────

/**
 * The loaded gun, held out while it carries pumps: one hot band on the barrel per pump, and heat
 * crawling out of the bell. At `pumps` 4 it is past its limit: white, splitting and shaking.
 * `kick` is 1 → 0 just after a pump, sliding the pump grip.
 */
export function pumpedGun(
  g: G, tint: MagmaColorFn, x: number, y: number, ang: number, pumps: number, kick: number, t: number,
): void {
  const over = pumps >= 4;
  const jig = over ? 2.4 : pumps * 0.35;
  const gx = x + Math.sin(t * 71) * jig - Math.cos(ang) * kick * 5;
  const gy = y + Math.cos(t * 83) * jig - Math.sin(ang) * kick * 5;
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (u: number, v: number): Pt => P(gx + c * u - s * v, gy + s * u + c * v);
  const muzzle = at(22, 0);
  // Heat behind it first, so the gun stays readable on top.
  g.fillStyle(tint(over ? MAG.gold : MAG.lava), over ? 0.34 + 0.14 * Math.sin(t * 34) : 0.1 + pumps * 0.06);
  g.fillCircle(muzzle.x, muzzle.y, 8 + pumps * 4 + Math.sin(t * 16) * 1.5);
  blunderbuss(g, tint, gx, gy, ang, 0, 1, t);
  // The slide under the barrel, racked back and home again.
  const slide = 10 - kick * 7;
  g.fillStyle(tint(PIR.timberDark), 1);
  g.fillPoints([at(slide - 4, 3.6), at(slide + 4, 3.6), at(slide + 3.4, 7), at(slide - 3.4, 7)], true);
  for (let i = 0; i < Math.min(3, pumps); i++) {
    const u = 5.5 + i * 4.6;
    g.fillStyle(tint(over ? MAG.white : i === 2 ? MAG.gold : MAG.lava), 0.95);
    g.fillPoints([at(u, -4), at(u + 2.4, -4.2), at(u + 2.4, 4.2), at(u, 4)], true);
  }
  for (let i = 0; i < pumps * 2; i++) {
    const ph = (t * (over ? 3.4 : 1.8) + i * 0.29) % 1;
    const a = ang + (noise(i, 3) - 0.5) * (over ? 2.6 : 1.1);
    g.fillStyle(tint(i % 2 ? MAG.gold : MAG.white), 0.85 * (1 - ph));
    g.fillCircle(muzzle.x + Math.cos(a) * ph * 17, muzzle.y + Math.sin(a) * ph * 17 - ph * 5, 2.2 * (1 - ph * 0.6));
  }
  if (!over) return;
  // Seams opening down the barrel.
  g.lineStyle(1.6, tint(MAG.white), 0.7 + 0.3 * Math.sin(t * 47));
  for (let i = 0; i < 3; i++) {
    const u = 4 + i * 5;
    const a = at(u, -3.4), b = at(u + 2.6, 0.4), d = at(u + 1, 3.6);
    g.lineBetween(a.x, a.y, b.x, b.y);
    g.lineBetween(b.x, b.y, d.x, d.y);
  }
}

// ── E+: Quickdraw ────────────────────────────────────────────────────────

/** The window: a gold ring closing on him, and four ticks closing with it. `left` runs 1 → 0. */
export function quickdrawRing(g: G, tint: MagmaColorFn, x: number, y: number, left: number, t: number): void {
  const r = 22 + 26 * left;
  g.lineStyle(7, tint(MAG.lava), 0.22);
  g.strokeCircle(x, y, r);
  g.lineStyle(3, tint(left < 0.3 ? MAG.white : MAG.gold), 0.95);
  g.beginPath();
  g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * left);
  g.strokePath();
  g.lineStyle(1.4, tint(MAG.white), 0.8);
  g.strokeCircle(x, y, 21);
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + Math.PI / 4 + Math.sin(t * 3) * 0.08;
    const c = Math.cos(a), s = Math.sin(a);
    g.fillStyle(tint(MAG.gold), 0.95);
    g.fillPoints([
      P(x + c * (r - 7), y + s * (r - 7)), P(x + c * (r + 4) - s * 4, y + s * (r + 4) + c * 4), P(x + c * (r + 4) + s * 4, y + s * (r + 4) - c * 4),
    ], true);
  }
}

/** The glint on a weapon that would land a Quickdraw if it went off now. */
export function quickGlint(g: G, tint: MagmaColorFn, x: number, y: number, t: number): void {
  const r = 9 + Math.sin(t * 30) * 2;
  star(g, x, y, r, r * 0.2, t * 2, tint(MAG.white), 0.95);
  g.fillStyle(tint(MAG.gold), 0.3);
  g.fillCircle(x, y, r * 0.9);
}

/** A Quickdraw landing: a big white-gold star, crossed slashes of light, and a hard ring. `u` 0 → 1. */
export function quickBurst(g: G, tint: MagmaColorFn, x: number, y: number, u: number): void {
  const k = 1 - u;
  star(g, x, y, 20 + 38 * u, 5 * k, 0.4, tint(MAG.gold), 0.9 * k);
  star(g, x, y, 14 + 24 * u, 6 * k, 0.4 + Math.PI / 4, tint(MAG.white), k);
  g.lineStyle(5 * k, tint(MAG.white), 0.9 * k);
  g.strokeCircle(x, y, 10 + 40 * u);
  g.fillStyle(tint(MAG.white), 0.85 * Math.max(0, 1 - u * 2.4));
  g.fillCircle(x, y, 15);
}

/** The Quickdraw's line, over the ordinary tracer: three times as wide and white all the way down. */
export function quickTracer(
  g: G, tint: MagmaColorFn, x0: number, y0: number, x1: number, y1: number, u: number,
): void {
  const k = 1 - u;
  g.lineStyle(22 * k, tint(MAG.gold), 0.35 * k);
  g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(9 * k, tint(MAG.white), 0.9 * k);
  g.lineBetween(x0, y0, x1, y1);
  const len = Math.max(1, Math.hypot(x1 - x0, y1 - y0));
  const c = (x1 - x0) / len, s = (y1 - y0) / len;
  for (let d = 30; d < len; d += 60) {
    const px = x0 + c * d, py = y0 + s * d, w = 6 + 16 * u;
    g.lineStyle(2 * k, tint(MAG.gold), 0.8 * k);
    g.strokeEllipse(px, py, 5 + Math.abs(s) * w * 2, 5 + Math.abs(c) * w * 2);
  }
}

function star(g: G, x: number, y: number, long: number, short: number, turn: number, color: number, alpha: number): void {
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) {
    const a = turn + (i / 8) * TAU;
    const r = i % 2 ? Math.max(0.5, short) : long;
    pts.push(P(x + Math.cos(a) * r, y + Math.sin(a) * r));
  }
  g.fillStyle(color, alpha);
  g.fillPoints(pts, true);
}

// ── R+: Blackout ─────────────────────────────────────────────────────────

/** Where he will wake up: the ghost of the bottle, standing in a cold ring that empties as the numbness does. */
export function blackoutMark(g: G, tint: MagmaColorFn, x: number, y: number, left: number, t: number): void {
  g.fillStyle(tint(PIR.numbDeep), 0.14);
  g.fillEllipse(x, y + 8, 50, 24);
  g.lineStyle(2, tint(PIR.numb), 0.35);
  g.strokeEllipse(x, y + 8, 50, 24);
  g.lineStyle(2.6, tint(PIR.numb), 0.95);
  const steps = Math.max(2, Math.round(30 * left));
  let px = x, py = y + 8 - 12;
  for (let i = 1; i <= steps; i++) {
    const a = -Math.PI / 2 + TAU * left * (i / steps);
    const nx = x + Math.cos(a) * 25, ny = y + 8 + Math.sin(a) * 12;
    g.lineBetween(px, py, nx, ny);
    px = nx; py = ny;
  }
  const by = y - 4 + Math.sin(t * 3) * 2.5;
  const a = 0.62 + 0.14 * Math.sin(t * 5);
  g.fillStyle(tint(PIR.numbDeep), a);
  g.fillRoundedRect(x - 6.5, by - 5, 13, 17, 4);
  g.fillRect(x - 2.4, by - 13, 4.8, 9);
  g.fillStyle(tint(PIR.numb), a);
  g.fillRoundedRect(x - 5, by + 1, 10, 9.5, 3);
  g.fillStyle(tint(PIR.brass), a);
  g.fillRect(x - 3, by - 15, 6, 3);
  g.fillStyle(tint(MAG.white), a);
  g.fillRect(x - 4, by - 2.5, 1.8, 10);
  // Zs? No: bubbles, the same ones the numbness has.
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.7 + i * 0.33) % 1;
    g.lineStyle(1.2, tint(PIR.numb), 0.8 * (1 - ph));
    g.strokeCircle(x + Math.sin(ph * 6 + i * 2) * 5, by - 15 - ph * 18, 1.5 + ph * 2);
  }
}

// ── F+: Harpoon Line ─────────────────────────────────────────────────────

/** The line from his hand to the core on them. `taut` 0–1: iron and slack, or straight and glowing. */
export function harpoonLine(
  g: G, tint: MagmaColorFn, x0: number, y0: number, x1: number, y1: number, taut: number, t: number,
): void {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  if (taut > 0.5) {
    g.lineStyle(9, tint(MAG.lava), (taut - 0.5) * 0.5 * (0.8 + 0.2 * Math.sin(t * 24)));
    g.lineBetween(x0, y0, x1, y1);
  }
  anchorChain(g, tint, x0, y0, x1, y1, (1 - taut) * 22, taut > 0.75 ? 1 : 0);
  // The barbed head, bitten into the core's shell.
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (u: number, v: number): Pt => P(x1 + c * u - s * v, y1 + s * u + c * v);
  g.fillStyle(tint(PIR.iron), 1);
  g.fillPoints([at(9, 0), at(-3, -3), at(-8, -8), at(-6, 0), at(-8, 8), at(-3, 3)], true);
  g.fillStyle(tint(PIR.brassLit), 0.9);
  g.fillPoints([at(8, 0), at(-3, -1.8), at(-4, 0)], true);
}

/** One cutlass of the melt, hilt at (x, y): basalt spine, a molten edge, a brass bell guard. */
export function cutlass(
  g: G, tint: MagmaColorFn, x: number, y: number, ang: number, len: number, t: number, seed: number, alpha = 1,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (u: number, v: number): Pt => P(x + c * u - s * v, y + s * u + c * v);
  const L = len;
  g.fillStyle(tint(MAG.lava), 0.22 * alpha);
  g.fillPoints([at(2, -6), at(L * 0.7, -5), at(L + 6, 5), at(L * 0.6, 11), at(2, 7)], true);
  g.fillStyle(tint(MAG.crustDeep), alpha);
  g.fillPoints([at(3, -3), at(L * 0.5, -3.4), at(L * 0.85, -0.6), at(L, 4.6), at(L * 0.72, 5.4), at(L * 0.4, 4), at(3, 3)], true);
  g.fillStyle(tint(MAG.magma), alpha);
  g.fillPoints([at(4, 0.4), at(L * 0.5, 0.2), at(L * 0.84, 2), at(L, 4.6), at(L * 0.7, 6), at(L * 0.4, 4.6), at(4, 3.6)], true);
  g.lineStyle(1.8, tint(MAG.white), (0.8 + 0.2 * Math.sin(t * 13 + seed)) * alpha);
  const e = [at(4, 3.4), at(L * 0.4, 4.6), at(L * 0.7, 6), at(L, 4.6)];
  for (let i = 1; i < e.length; i++) g.lineBetween(e[i - 1].x, e[i - 1].y, e[i].x, e[i].y);
  g.fillStyle(tint(PIR.timberDark), alpha);
  g.fillPoints([at(-8, -1.8), at(2, -1.8), at(2, 1.8), at(-8, 1.8)], true);
  g.lineStyle(2.4, tint(PIR.brass), alpha);
  g.beginPath();
  g.arc(at(-2, 0).x, at(-2, 0).y, 6, ang + 0.3, ang + Math.PI - 0.2);
  g.strokePath();
  g.fillStyle(tint(PIR.brassLit), alpha);
  g.fillCircle(at(2.4, 0).x, at(2.4, 0).y, 2.6);
  g.fillCircle(at(-8.6, 0).x, at(-8.6, 0).y, 2);
}

/** The cut: a crescent of melt sweeping across the aim. `dir` is which way, `quick` whitens and widens it. */
export function cutlassSweep(
  g: G, tint: MagmaColorFn, x: number, y: number, ang: number, reach: number, half: number, dir: number, quick: boolean, u: number,
): void {
  const head = Math.min(1, u * 1.9);
  const fade = u < 0.45 ? 1 : 1 - (u - 0.45) / 0.55;
  const from = ang - dir * half;
  const band = (r0: number, r1: number, color: number, alpha: number): void => {
    const pts: Pt[] = [];
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const a = from + dir * half * 2 * head * (i / n);
      pts.push(P(x + Math.cos(a) * r1, y + Math.sin(a) * r1));
    }
    for (let i = n; i >= 0; i--) {
      const w = i / n;
      const a = from + dir * half * 2 * head * w;
      const r = Phaser.Math.Linear(r1 - 1, r0, w);
      pts.push(P(x + Math.cos(a) * r, y + Math.sin(a) * r));
    }
    g.fillStyle(tint(color), alpha * fade);
    g.fillPoints(pts, true);
  };
  band(reach * 0.34, reach + (quick ? 10 : 0), quick ? MAG.gold : MAG.magma, 0.5);
  band(reach * 0.62, reach, quick ? MAG.white : MAG.gold, 0.85);
  const tip = from + dir * half * 2 * head;
  g.fillStyle(tint(MAG.white), fade);
  g.fillCircle(x + Math.cos(tip) * reach * 0.92, y + Math.sin(tip) * reach * 0.92, quick ? 7 : 4);
}

// ── Q+: the crew ─────────────────────────────────────────────────────────

export interface MatePose {
  kind: MateKind;
  x: number;
  y: number;
  r: number;
  facing: number;
  /** Walk cycle, radians. */
  march: number;
  /** 0 → 1 as he climbs out of the hold. */
  rise: number;
  /** 0 → 1 across a swing or a shot's recoil; 1 at rest. */
  swing: number;
  /** 0 → 1 while he winds up. */
  wind: number;
  hp: number;
  /** 1 → 0 over the last seconds of a sailor whose ship is gone. */
  burn: number;
  seed: number;
}

/** What each sailor is made of, by trade, so three of them at a glance are three different things. */
const MATE_HUE: Record<MateKind, number> = { sword: 0xd83a1c, pistol: 0xf08a24, blunder: 0x8a4632 };

/**
 * One flaming sailor, on the critter plan: an orb with ball feet and hands. The sword wears a
 * bandana and an eyepatch, the pistol a tricorn, the blunderbuss a beard — and all three are alight.
 */
export function crewMate(g: G, tint: MagmaColorFn, m: MatePose, t: number): void {
  const { r } = m;
  const alpha = clamp01(m.rise * 1.6) * (m.burn < 0.25 ? 0.4 + m.burn * 2.4 : 1);
  const hop = Math.abs(Math.sin(m.march)) * 2.4;
  const x = m.x;
  const y = m.y + (1 - m.rise) * 16 - hop;
  const base = tint(MATE_HUE[m.kind]);
  const c = Math.cos(m.facing), s = Math.sin(m.facing);

  g.fillStyle(tint(MAG.scorch), 0.35 * alpha);
  g.fillEllipse(m.x, m.y + r + 2, r * 1.9, r * 0.7);
  // The fire on him, behind the body: tongues that lean back as he moves.
  for (let i = 0; i < 6; i++) {
    const ph = (t * 1.9 + i * 0.17 + m.seed) % 1;
    const ox = (i / 5 - 0.5) * r * 1.7;
    const h = (r * 1.5 + noise(m.seed, i) * r * 0.8) * (0.7 + 0.3 * Math.sin(t * 12 + i * 2)) * (0.5 + 0.5 * m.burn);
    g.fillStyle(tint(i % 2 ? MAG.lava : MAG.magma), 0.7 * alpha);
    g.fillPoints([P(x + ox - 4, y - r * 0.2), P(x + ox - c * 4 + Math.sin(t * 9 + i) * 3, y - r * 0.5 - h), P(x + ox + 4, y - r * 0.2)], true);
    g.fillStyle(tint(MAG.gold), 0.8 * (1 - ph) * alpha);
    g.fillCircle(x + ox * 0.8 - c * ph * 8, y - r - ph * 18, 1.8 * (1 - ph * 0.5));
  }
  for (const side of [-1, 1]) {
    drawCritterBall(g, x + side * r * 0.5, m.y + (1 - m.rise) * 16 + r * 0.92 - Math.max(0, Math.sin(m.march + (side > 0 ? Math.PI : 0))) * 4, r * 0.3, tint(PIR.timberLit), alpha);
  }
  drawCritterOrb(g, x, y, r, base, alpha);
  // Cracks of melt across the belly.
  g.lineStyle(1.3, tint(MAG.gold), 0.75 * alpha);
  g.lineBetween(x - r * 0.5, y + r * 0.35, x - r * 0.1, y + r * 0.62);
  g.lineBetween(x - r * 0.1, y + r * 0.62, x + r * 0.35, y + r * 0.4);

  if (m.kind === 'blunder') {
    // A beard, on fire at the ends.
    g.fillStyle(tint(MAG.crustDeep), alpha);
    g.fillPoints([P(x - r * 0.72, y + r * 0.12), P(x + r * 0.72, y + r * 0.12), P(x + r * 0.45, y + r * 0.8), P(x, y + r * 1.12), P(x - r * 0.45, y + r * 0.8)], true);
    g.fillStyle(tint(MAG.ember), 0.9 * alpha);
    for (let i = -1; i <= 1; i++) g.fillCircle(x + i * r * 0.36, y + r * (1.02 - Math.abs(i) * 0.22), 2.1 + Math.sin(t * 11 + i) * 0.6);
  }
  drawCritterEyes(g, x, y, r, m.facing, alpha, { brow: 0.7, squint: m.wind * 0.6 });
  drawCritterGlint(g, x, y, r, alpha * 0.7);

  if (m.kind === 'sword') {
    g.fillStyle(tint(MAG.sash), alpha);
    g.fillPoints([P(x - r * 0.88, y - r * 0.4), P(x - r * 0.5, y - r * 0.95), P(x + r * 0.5, y - r * 0.95), P(x + r * 0.88, y - r * 0.4)], true);
    const kx = x - (c >= 0 ? 1 : -1) * r * 0.9;
    g.fillPoints([P(kx, y - r * 0.5), P(kx - (c >= 0 ? 7 : -7), y - r * 0.7 + Math.sin(t * 8) * 2), P(kx - (c >= 0 ? 6 : -6), y - r * 0.15)], true);
    g.fillStyle(tint(MAG.bone), alpha);
    for (let i = -1; i <= 1; i++) g.fillCircle(x + i * r * 0.42, y - r * 0.66, 1.4);
    // The patch, on the far eye.
    const ex = x + (c >= 0 ? -1 : 1) * r * 0.34 + c * r * 0.26;
    g.fillStyle(tint(MAG.scorch), alpha);
    g.fillCircle(ex, y - r * 0.1, r * 0.27);
  } else if (m.kind === 'pistol') {
    g.fillStyle(tint(MAG.coat), alpha);
    g.fillPoints([P(x - r * 1.15, y - r * 0.45), P(x - r * 0.5, y - r * 1.1), P(x, y - r * 1.45), P(x + r * 0.5, y - r * 1.1), P(x + r * 1.15, y - r * 0.45), P(x, y - r * 0.62)], true);
    g.lineStyle(1.8, tint(PIR.brass), alpha);
    g.lineBetween(x - r * 1.12, y - r * 0.46, x, y - r * 0.63);
    g.lineBetween(x, y - r * 0.63, x + r * 1.12, y - r * 0.46);
    g.fillStyle(tint(MAG.bone), alpha);
    g.fillCircle(x, y - r * 0.92, 2.5);
  } else {
    g.fillStyle(tint(PIR.iron), alpha);
    g.fillPoints([P(x - r * 0.8, y - r * 0.5), P(x - r * 0.55, y - r * 1.02), P(x + r * 0.55, y - r * 1.02), P(x + r * 0.8, y - r * 0.5)], true);
    g.fillStyle(tint(PIR.brass), alpha);
    g.fillRect(x - r * 0.82, y - r * 0.56, r * 1.64, 3);
  }

  // In hand.
  const kick = Math.sin(clamp01(m.swing) * Math.PI);
  if (m.kind === 'sword') {
    const a = m.facing + (m.swing < 1 ? -1.3 + 2.6 * m.swing : -0.6 - m.wind * 0.9);
    const hx = x + Math.cos(a) * r * 1.05, hy = y + Math.sin(a) * r * 1.05 + 2;
    cutlass(g, tint, hx, hy, a, 22, t, m.seed, alpha);
    drawCritterBall(g, hx, hy, r * 0.27, base, alpha);
    drawCritterBall(g, x - s * r * 0.95 - c * 3, y + c * r * 0.75 + 3, r * 0.27, base, alpha);
  } else {
    const hx = x + c * (r * 1.05 - kick * 6), hy = y + s * (r * 1.05 - kick * 6) + 2;
    if (m.kind === 'pistol') flintlock(g, tint, hx, hy, m.facing, m.swing >= 1, m.swing < 0.35 ? 1 - m.swing / 0.35 : 0, t, m.seed);
    else blunderbuss(g, tint, hx, hy, m.facing, m.swing < 0.35 ? 1 - m.swing / 0.35 : 0, m.swing, t);
    if (m.wind > 0) {
      g.fillStyle(tint(MAG.white), 0.8 * m.wind * alpha);
      g.fillCircle(hx + c * 20, hy + s * 20, 2 + 5 * m.wind);
    }
    drawCritterBall(g, hx - c * 2, hy - s * 2 + 2, r * 0.27, base, alpha);
  }

  if (m.hp < 1) {
    const w = r * 2;
    g.fillStyle(tint(MAG.scorch), 0.85 * alpha);
    g.fillRect(x - w / 2 - 1, y - r * 2.05 - 1, w + 2, 5);
    g.fillStyle(tint(MAG.lava), alpha);
    g.fillRect(x - w / 2, y - r * 2.05, w * clamp01(m.hp), 3);
  }
}
