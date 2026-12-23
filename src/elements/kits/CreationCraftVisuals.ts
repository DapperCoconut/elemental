import Phaser from 'phaser';
import { CREATION, drawGear, forgedShard, gearPath, rivet } from './CreationVisuals';
import {
  TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, shadeDark, shadeLight, type ColorFn,
} from './ElementVisuals';
import type { CreationItemId } from '../../data/CreationTree';

/**
 * Art for Creation's crafting kit (2026-12-19). Every painter draws one thing at a world point
 * into a Graphics that the kit clears and redraws each frame, so nothing here owns state.
 * Colours go through the owner's skin mapper (`tint`) except item identity colours, which key the
 * hotbar, the Craft menu and the Journal.
 */

type G = Phaser.GameObjects.Graphics;

export const ELECTRIC = 0x66ddff;
export const ELECTRIC_LIT = 0xd8f6ff;
export const NEXUS_PURPLE = 0xbb66ff;
export const SHIELD_BLUE = 0x55aaff;
export const SHIELD_RED = 0xff4433;

// ── Primitives ──────────────────────────────────────────────────────────────

/** A jagged lightning stroke from a to b. */
export function drawBolt(g: G, x1: number, y1: number, x2: number, y2: number, color: number, width: number, alpha: number, jag = 9): void {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const segs = Math.max(2, Math.round(len / 18));
  const pts: Array<[number, number]> = [[x1, y1]];
  for (let i = 1; i < segs; i++) {
    const k = i / segs;
    const off = (Math.random() - 0.5) * 2 * jag;
    pts.push([x1 + dx * k + nx * off, y1 + dy * k + ny * off]);
  }
  pts.push([x2, y2]);
  for (const [w, c, a] of [[width * 2.6, color, alpha * 0.3], [width, color, alpha], [width * 0.4, ELECTRIC_LIT, alpha]] as const) {
    g.lineStyle(w, c, a);
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.strokePath();
  }
}

/** A spinning circular saw blade. */
export function drawSawBlade(g: G, tint: ColorFn, x: number, y: number, r: number, rot: number, alpha = 1, electric = false): void {
  if (electric) {
    g.fillStyle(ELECTRIC, 0.22 * alpha);
    g.fillCircle(x, y, r * 1.55);
  }
  const teeth = 12;
  g.fillStyle(tint(CREATION.steel), alpha);
  g.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = rot + (i / teeth) * TAU;
    const a1 = a0 + (0.7 / teeth) * TAU;
    const a2 = a0 + (1 / teeth) * TAU;
    if (i === 0) g.moveTo(x + Math.cos(a0) * r * 0.82, y + Math.sin(a0) * r * 0.82);
    g.lineTo(x + Math.cos(a1) * r, y + Math.sin(a1) * r);
    g.lineTo(x + Math.cos(a2) * r * 0.82, y + Math.sin(a2) * r * 0.82);
  }
  g.closePath();
  g.fillPath();
  g.fillStyle(tint(CREATION.silver), alpha);
  g.fillCircle(x, y, r * 0.72);
  // Motion swirl: a lit arc trailing the spin.
  g.lineStyle(Math.max(1, r * 0.12), tint(CREATION.white), 0.55 * alpha);
  g.beginPath();
  g.arc(x, y, r * 0.55, rot, rot + 1.6);
  g.strokePath();
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillCircle(x, y, r * 0.24);
  g.fillStyle(tint(CREATION.brass), alpha);
  g.fillCircle(x, y, r * 0.14);
  if (electric) {
    for (let i = 0; i < 3; i++) {
      const a = rot * 1.7 + (i / 3) * TAU;
      drawBolt(g, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, x + Math.cos(a + 0.5) * r * 1.4, y + Math.sin(a + 0.5) * r * 1.4,
        ELECTRIC, 1.2, alpha * 0.9, 3);
    }
  }
}

/**
 * A rocket along `ang`: finned tail, riveted copper body with a brass band, a steel nose cone and
 * a flickering exhaust plume. `scale` 1 is ~22px long.
 */
export function drawRocket(g: G, tint: ColorFn, x: number, y: number, ang: number, scale: number, t: number, alpha = 1, hot = false): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const P = (u: number, v: number): [number, number] => [x + (ca * u - sa * v) * scale, y + (sa * u + ca * v) * scale];
  const poly = (pts: Array<[number, number]>, color: number, a: number): void => {
    g.fillStyle(color, a);
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fillPath();
  };
  // Exhaust.
  const flick = 0.75 + 0.25 * Math.sin(t * 40 + x);
  poly([P(-9, -3), P(-9 - 12 * flick, 0), P(-9, 3)], tint(CREATION.ember), 0.75 * alpha);
  poly([P(-9, -1.6), P(-9 - 7 * flick, 0), P(-9, 1.6)], tint(CREATION.spark), 0.95 * alpha);
  // Fins.
  poly([P(-9, -3), P(-12, -7), P(-4, -3)], tint(CREATION.iron), alpha);
  poly([P(-9, 3), P(-12, 7), P(-4, 3)], tint(CREATION.iron), alpha);
  // Body.
  poly([P(-9, -3.2), P(6, -3.2), P(6, 3.2), P(-9, 3.2)], tint(hot ? CREATION.ember : CREATION.copper), alpha);
  poly([P(-9, -3.2), P(6, -3.2), P(6, -1.6), P(-9, -1.6)], tint(CREATION.brass), 0.6 * alpha);
  poly([P(-2, -3.3), P(0, -3.3), P(0, 3.3), P(-2, 3.3)], tint(CREATION.brass), alpha);
  // Nose cone.
  poly([P(6, -3.2), P(12, 0), P(6, 3.2)], tint(CREATION.silver), alpha);
  const [rx, ry] = P(3, 0);
  rivet(g, tint, rx, ry, 1.1 * scale, alpha);
}

/** A round cog bomb: iron ball, gear collar, lit fuse. Swells with `r`. */
export function drawCogBomb(g: G, tint: ColorFn, x: number, y: number, r: number, t: number, alpha = 1, shock = false, saws = false): void {
  g.fillStyle(0x000000, 0.25 * alpha);
  g.fillEllipse(x, y + r * 0.9, r * 1.8, r * 0.6);
  drawGear(g, tint, x, y, r * 1.18, 10, t * 2, CREATION.iron, shock ? ELECTRIC : CREATION.brass, alpha);
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillCircle(x, y, r * 0.92);
  g.fillStyle(tint(shock ? 0x24506a : CREATION.iron), alpha);
  g.fillCircle(x - r * 0.12, y - r * 0.12, r * 0.74);
  g.fillStyle(0xffffff, 0.35 * alpha);
  g.fillEllipse(x - r * 0.34, y - r * 0.38, r * 0.4, r * 0.24);
  if (saws) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + t;
      drawSawBlade(g, tint, x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, r * 0.3, t * 8, alpha);
    }
  }
  // Fuse and spark.
  g.lineStyle(Math.max(1.2, r * 0.14), tint(CREATION.timber), alpha);
  g.beginPath();
  g.moveTo(x + r * 0.4, y - r * 0.75);
  g.lineTo(x + r * 0.7, y - r * 1.15);
  g.strokePath();
  const s = 0.6 + 0.4 * Math.sin(t * 30);
  g.fillStyle(shock ? ELECTRIC_LIT : tint(CREATION.spark), alpha);
  g.fillCircle(x + r * 0.72, y - r * 1.18, r * 0.22 * s + 1.2);
  if (shock) {
    drawBolt(g, x - r, y, x - r * 1.6, y - r * 0.4, ELECTRIC, 1, alpha * 0.8, 3);
    drawBolt(g, x + r, y + r * 0.2, x + r * 1.5, y + r * 0.6, ELECTRIC, 1, alpha * 0.8, 3);
  }
}

/** A crackling spark (Wire's barrage). */
export function drawSparkShot(g: G, x: number, y: number, vx: number, vy: number, alpha = 1): void {
  const sp = Math.hypot(vx, vy) || 1;
  const ux = vx / sp, uy = vy / sp;
  g.lineStyle(4, ELECTRIC, 0.35 * alpha);
  g.beginPath(); g.moveTo(x - ux * 14, y - uy * 14); g.lineTo(x, y); g.strokePath();
  g.lineStyle(2, ELECTRIC_LIT, 0.9 * alpha);
  g.beginPath(); g.moveTo(x - ux * 9, y - uy * 9); g.lineTo(x, y); g.strokePath();
  g.fillStyle(0xffffff, alpha);
  g.fillCircle(x, y, 2.6);
  g.fillStyle(0xfff4a0, 0.7 * alpha);
  g.fillCircle(x, y, 4.2);
}

/** Dust kicked up by Scavenge. */
export function drawDust(g: G, x: number, y: number, r: number, alpha: number): void {
  g.fillStyle(0x8a6a48, 0.32 * alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(0xb89a72, 0.3 * alpha);
  g.fillCircle(x - r * 0.25, y - r * 0.25, r * 0.65);
  g.fillStyle(0xe0c8a0, 0.22 * alpha);
  g.fillCircle(x - r * 0.35, y - r * 0.4, r * 0.32);
}

/** An electric field on the ground. */
export function drawElectricField(g: G, x: number, y: number, r: number, t: number, alpha: number): void {
  g.fillStyle(ELECTRIC, 0.12 * alpha);
  g.fillCircle(x, y, r);
  g.lineStyle(2, ELECTRIC, 0.5 * alpha);
  g.strokeCircle(x, y, r * (0.92 + 0.05 * Math.sin(t * 9)));
  for (let i = 0; i < 3; i++) {
    const a = t * 2.3 + i * 2.1 + Math.sin(t * 7 + i) * 0.6;
    const a2 = a + 1.4 + Math.sin(t * 5 + i);
    drawBolt(g, x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, x + Math.cos(a2) * r * 0.5, y + Math.sin(a2) * r * 0.5,
      ELECTRIC, 1.4, alpha * 0.8, 6);
  }
}

// ── Summons (critter body plan: orb body, ball feet, round eyes, identity as accessories) ──

/** The cog bug: an orb with gear wings buzzing at its sides and a ticking fuse-light antenna. */
export function drawCogBug(g: G, tint: ColorFn, x: number, y: number, ang: number, t: number, elite: boolean, alpha = 1): void {
  const r = elite ? 11 : 8;
  const flap = Math.sin(t * 50) * 0.5;
  for (const side of [-1, 1]) {
    const wx = x + side * r * 1.05, wy = y - r * 0.3;
    g.fillStyle(0xcfefff, 0.4 * alpha);
    g.fillEllipse(wx, wy, r * (1.2 + flap * 0.3), r * 0.8);
    drawGear(g, tint, wx, wy, r * 0.55, 6, t * side * 12, CREATION.bronze, CREATION.brass, alpha * 0.9);
  }
  drawCritterOrb(g, x, y, r, tint(0xd04050), alpha);
  // A cog set in its back like a heart.
  drawGear(g, tint, x, y + r * 0.35, r * 0.38, 7, t * 3, CREATION.iron, CREATION.gold, alpha);
  drawCritterEyes(g, x, y - r * 0.05, r, ang, alpha, { brow: 0.6 });
  drawCritterGlint(g, x, y, r, alpha);
  g.lineStyle(1.2, tint(CREATION.iron), alpha);
  g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + 2, y - r - 5); g.strokePath();
  g.fillStyle(0xff5566, (0.6 + 0.4 * Math.sin(t * 14)) * alpha);
  g.fillCircle(x + 2, y - r - 5.5, 1.8);
}

export type ToyBotKind = 'saw' | 'tesla' | 'bomb' | 'automaton';

/**
 * A wind-up toy robot: a tin orb with ball feet and big round eyes, a wind-up key turning on its
 * back, and its kind's accessory — two sawblades for arms, a tesla coil on its head, or a bomb
 * strapped to its back. `wind` 0…1 is how much spring is left (the key slows as it runs down).
 */
export function drawToyBot(
  g: G, tint: ColorFn, x: number, y: number, kind: ToyBotKind, ang: number, t: number,
  wind: number, elite: boolean, alpha = 1,
): void {
  const r = (kind === 'bomb' ? 8 : 11) * (elite ? 1.3 : 1);
  const step = Math.sin(t * (6 + 8 * wind));
  const body = kind === 'tesla' ? 0x5a7ab0 : kind === 'bomb' ? 0xb06a3a : kind === 'automaton' ? 0x8a4a1c : 0x9a9aa8;
  g.fillStyle(0x000000, 0.22 * alpha);
  g.fillEllipse(x, y + r * 1.05, r * 1.9, r * 0.6);
  // Wind-up key behind.
  const kx = x - Math.cos(ang) * r * 0.9, ky = y - r * 0.2 - Math.sin(ang) * r * 0.4;
  const keyRot = t * 10 * wind;
  g.fillStyle(tint(CREATION.brass), alpha);
  for (const s of [-1, 1]) g.fillEllipse(kx + Math.cos(keyRot) * s * r * 0.45, ky - r * 0.55, r * 0.55, r * 0.3);
  g.fillStyle(tint(CREATION.iron), alpha);
  g.fillRect(kx - 1.2, ky - r * 0.55, 2.4, r * 0.55);
  if (kind === 'bomb') drawCogBomb(g, tint, x - Math.cos(ang) * r * 0.6, y - r * 0.6, r * 0.6, t, alpha);
  // Feet.
  for (const s of [-1, 1]) drawCritterBall(g, x + s * r * 0.55, y + r * 0.85 - Math.max(0, s * step) * 2.5, r * 0.32, tint(shadeDark(body, 0.2)), alpha);
  drawCritterOrb(g, x, y + step * 0.6, r, tint(body), alpha);
  // A riveted tin seam round the middle.
  g.lineStyle(1.2, tint(shadeLight(body, 0.5)), 0.7 * alpha);
  g.beginPath(); g.arc(x, y + step * 0.6, r * 0.78, 0.25, Math.PI - 0.25); g.strokePath();
  drawCritterEyes(g, x, y - r * 0.08 + step * 0.6, r, ang, alpha, { glow: kind === 'tesla' ? 1 : 0, brow: kind === 'automaton' ? 0 : 0.5 });
  drawCritterGlint(g, x, y + step * 0.6, r, alpha);
  if (kind === 'saw') {
    for (const s of [-1, 1]) {
      const hx = x + Math.cos(ang + s * 1.1) * r * 1.25, hy = y + Math.sin(ang + s * 1.1) * r * 1.25;
      drawCritterBall(g, x + Math.cos(ang + s * 1.2) * r * 0.9, y + Math.sin(ang + s * 1.2) * r * 0.9, r * 0.28, tint(shadeDark(body, 0.2)), alpha);
      drawSawBlade(g, tint, hx, hy, r * 0.6, t * 22 * Math.max(0.2, wind) * s, alpha);
    }
  } else if (kind === 'tesla') {
    const cx = x, cy = y - r * 1.05;
    g.fillStyle(tint(CREATION.bronze), alpha);
    g.fillRect(cx - 2, cy - r * 0.7, 4, r * 0.7);
    for (let i = 0; i < 3; i++) {
      g.lineStyle(1.6, tint(CREATION.copper), alpha);
      g.strokeEllipse(cx, cy - r * 0.2 - i * r * 0.2, r * 0.7, r * 0.22);
    }
    g.fillStyle(ELECTRIC_LIT, alpha);
    g.fillCircle(cx, cy - r * 0.85, r * 0.24);
    g.fillStyle(ELECTRIC, 0.3 * alpha);
    g.fillCircle(cx, cy - r * 0.85, r * 0.5 + Math.sin(t * 20) * 1.5);
  } else if (kind === 'automaton') {
    drawGear(g, tint, x, y - r * 1.05, r * 0.45, 6, t * 4, CREATION.bronze, CREATION.brass, alpha);
  }
}

/** The drill: a squat orb with a spinning bit sunk in the ground, ball feet braced, eyes on the work. */
export function drawDrill(g: G, tint: ColorFn, x: number, y: number, t: number, progress: number, alpha = 1): void {
  const r = 12;
  g.fillStyle(0x3a2a1a, 0.5 * alpha);
  g.fillEllipse(x, y + r * 0.9, r * 2.8, r * 0.9);
  // The bit, corkscrewing into the floor.
  const turn = t * 18;
  for (let i = 0; i < 4; i++) {
    const yy = y + r * 0.4 + i * 3;
    const w = r * (0.6 - i * 0.12);
    g.fillStyle(tint(i % 2 ? CREATION.steel : CREATION.silver), alpha);
    g.fillEllipse(x + Math.sin(turn + i) * 1.2, yy, w * 2, 3.2);
  }
  for (const s of [-1, 1]) drawCritterBall(g, x + s * r * 0.9, y + r * 0.5, r * 0.3, tint(CREATION.iron), alpha);
  drawCritterOrb(g, x, y - r * 0.2 + Math.sin(t * 30) * 0.6, r, tint(0x8a7a66), alpha);
  drawCritterEyes(g, x, y - r * 0.25, r, Math.PI / 2, alpha, { squint: 0.4 });
  drawGear(g, tint, x, y - r * 1.25, r * 0.4, 6, turn * 0.3, CREATION.bronze, CREATION.brass, alpha);
  // Dig progress ring.
  g.lineStyle(2, 0xffdd88, 0.8 * alpha);
  g.beginPath();
  g.arc(x, y - r * 0.2, r * 1.35, -Math.PI / 2, -Math.PI / 2 + TAU * progress);
  g.strokePath();
  // Flying grit.
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + Math.sin(t * 7 + i * 2) * 1.2;
    const d = ((t * 60 + i * 9) % 18);
    g.fillStyle(0xa08060, alpha * (1 - d / 18));
    g.fillCircle(x + Math.cos(a) * (r + d), y + r * 0.6 + Math.sin(a) * d * 0.4, 1.6);
  }
}

// ── Armour + forcefield ─────────────────────────────────────────────────────

/**
 * Enhancements: cog plating bolted over the smith's orb, a gear pauldron on each shoulder and a
 * rocket pod on the back. `build` 0…1 assembles it piece by piece; `hp` 0…1 dents it.
 */
export function drawCogArmor(g: G, tint: ColorFn, x: number, y: number, ang: number, build: number, t: number, alpha = 1, tank = false): void {
  const plates = 8;
  const shown = Math.floor(build * plates + 0.001);
  const R = tank ? 25 : 22;
  for (let i = 0; i < plates; i++) {
    if (i >= shown) break;
    const a0 = (i / plates) * TAU + 0.08 + Math.PI / 2;
    const a1 = a0 + TAU / plates - 0.16;
    g.fillStyle(tint(CREATION.iron), 0.95 * alpha);
    g.beginPath();
    g.arc(x, y, R, a0, a1);
    g.arc(x, y, R - (tank ? 8 : 6), a1, a0, true);
    g.closePath();
    g.fillPath();
    g.lineStyle(1, tint(CREATION.brass), 0.8 * alpha);
    g.beginPath(); g.arc(x, y, R, a0, a1); g.strokePath();
    const am = (a0 + a1) / 2;
    rivet(g, tint, x + Math.cos(am) * (R - 3), y + Math.sin(am) * (R - 3), 1.3, alpha);
  }
  if (build >= 0.5) {
    for (const s of [-1, 1]) {
      drawGear(g, tint, x + s * (R - 2), y - R * 0.55, tank ? 8 : 6.5, 8, t * 2 * s, CREATION.bronze, CREATION.brass, alpha);
    }
  }
  if (build >= 0.85) {
    // Twin rocket pod over the back, angled up.
    const bx = x - Math.cos(ang) * (R - 4), by = y - R * 0.75;
    g.fillStyle(tint(CREATION.soot), alpha);
    g.fillRoundedRect(bx - 8, by - 6, 16, 9, 2);
    g.fillStyle(tint(CREATION.bronze), alpha);
    g.fillRoundedRect(bx - 7, by - 5, 14, 7, 2);
    for (const s of [-1, 1]) {
      g.fillStyle(tint(CREATION.silver), alpha);
      g.fillTriangle(bx + s * 3.5 - 2.4, by - 5, bx + s * 3.5 + 2.4, by - 5, bx + s * 3.5, by - 10);
    }
  }
  if (build < 1) {
    // Assembly sparks where the next plate is going on.
    const a = (shown / plates) * TAU + Math.PI / 2;
    g.fillStyle(tint(CREATION.spark), (0.5 + 0.5 * Math.sin(t * 40)) * alpha);
    g.fillCircle(x + Math.cos(a) * R, y + Math.sin(a) * R, 2.4);
  }
}

/** The projectile forcefield: a hex-lit bubble, one pip per charge, red once Enhanced Systems is on. */
export function drawForcefield(g: G, x: number, y: number, r: number, charges: number, red: boolean, t: number, flash: number): void {
  const c = red ? SHIELD_RED : SHIELD_BLUE;
  g.fillStyle(c, 0.08 + 0.18 * flash);
  g.fillCircle(x, y, r);
  g.lineStyle(2, c, 0.55 + 0.4 * flash);
  g.strokeCircle(x, y, r);
  for (let i = 0; i < 6; i++) {
    const a = t * 0.8 + (i / 6) * TAU;
    g.lineStyle(1, shadeLight(c, 0.5), 0.35);
    g.beginPath(); g.arc(x, y, r * 0.88, a, a + 0.5); g.strokePath();
  }
  for (let i = 0; i < charges; i++) {
    const a = -Math.PI / 2 + (i - (charges - 1) / 2) * 0.32;
    g.fillStyle(shadeLight(c, 0.4), 0.95);
    g.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, 3);
  }
}

/** Jet booster plume behind a flying smith. */
export function drawJetPlume(g: G, tint: ColorFn, x: number, y: number, ang: number, power: number, t: number): void {
  const back = ang + Math.PI;
  for (const s of [-1, 1]) {
    const ox = x + Math.cos(ang + s * 1.9) * 12, oy = y + Math.sin(ang + s * 1.9) * 12 + 4;
    const len = (16 + 18 * power) * (0.8 + 0.2 * Math.sin(t * 45 + s));
    g.fillStyle(tint(CREATION.ember), 0.6);
    g.fillTriangle(
      ox + Math.cos(back + Math.PI / 2) * 4, oy + Math.sin(back + Math.PI / 2) * 4,
      ox + Math.cos(back - Math.PI / 2) * 4, oy + Math.sin(back - Math.PI / 2) * 4,
      ox + Math.cos(back) * len, oy + Math.sin(back) * len,
    );
    g.fillStyle(SHIELD_BLUE, 0.85);
    g.fillTriangle(
      ox + Math.cos(back + Math.PI / 2) * 2, oy + Math.sin(back + Math.PI / 2) * 2,
      ox + Math.cos(back - Math.PI / 2) * 2, oy + Math.sin(back - Math.PI / 2) * 2,
      ox + Math.cos(back) * len * 0.55, oy + Math.sin(back) * len * 0.55,
    );
    g.fillStyle(tint(CREATION.soot), 1);
    g.fillCircle(ox, oy, 3.4);
  }
}

// ── Held weapons ────────────────────────────────────────────────────────────

/** A crafted click weapon held out along `ang` from the smith at (x, y). `charge` 0…1 lights it up. */
export function drawHeldWeapon(
  g: G, tint: ColorFn, kind: 'chainsaw' | 'zapper' | 'launcher', x: number, y: number, ang: number, t: number, charge: number, revving: boolean,
): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const P = (u: number, v: number): [number, number] => [x + ca * u - sa * v, y + sa * u + ca * v];
  const quad = (u0: number, v0: number, u1: number, v1: number, color: number, a = 1): void => {
    const p = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
    g.fillStyle(color, a);
    g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < 4; i++) g.lineTo(p[i][0], p[i][1]);
    g.closePath(); g.fillPath();
  };
  if (kind === 'chainsaw') {
    const jitter = revving ? Math.sin(t * 90) * 1 : 0;
    quad(12, -6 + jitter, 24, 6 + jitter, tint(CREATION.rust));
    quad(12, -6 + jitter, 24, -3 + jitter, tint(CREATION.ember), 0.7);
    // Bar with moving chain teeth.
    quad(24, -3.4 + jitter, 52, 3.4 + jitter, tint(CREATION.steel));
    const off = (t * (revving ? 160 : 20)) % 6;
    for (let u = 24 + off; u < 52; u += 6) {
      for (const v of [-4.2, 4.2]) {
        const [px, py] = P(u, v + jitter);
        g.fillStyle(tint(CREATION.silver), 1);
        g.fillCircle(px, py, 1.4);
      }
    }
    const [tx, ty] = P(52, jitter);
    g.fillStyle(tint(CREATION.silver), 1);
    g.fillCircle(tx, ty, 3.4);
    if (charge > 0) {
      g.fillStyle(tint(CREATION.ember), 0.25 * charge);
      g.fillCircle(tx, ty, 8 + 8 * charge);
    }
  } else if (kind === 'zapper') {
    quad(10, -5, 22, 5, tint(CREATION.bronze));
    for (let i = 0; i < 3; i++) {
      const [cx, cy] = P(24 + i * 6, 0);
      g.lineStyle(2, tint(CREATION.copper), 1);
      g.strokeCircle(cx, cy, 5 - i);
    }
    const [tx, ty] = P(42, 0);
    g.fillStyle(ELECTRIC, 0.35 + 0.4 * charge);
    g.fillCircle(tx, ty, 5 + 6 * charge + Math.sin(t * 30));
    g.fillStyle(ELECTRIC_LIT, 1);
    g.fillCircle(tx, ty, 2.6);
    if (charge > 0.2) drawBolt(g, P(24, 0)[0], P(24, 0)[1], tx, ty, ELECTRIC, 1, charge, 4);
  } else {
    quad(8, -6, 40, 6, tint(CREATION.iron));
    quad(8, -6, 40, -3, tint(CREATION.bronze), 0.8);
    quad(38, -7.5, 44, 7.5, tint(CREATION.brass));
    quad(16, 5, 22, 12, tint(CREATION.timber));
    if (charge > 0) {
      const [tx, ty] = P(44, 0);
      g.fillStyle(tint(CREATION.ember), 0.3 + 0.5 * charge);
      g.fillCircle(tx, ty, 4 + 5 * charge);
    }
  }
}

/** A charge meter arc under the smith: one pip per tier. */
export function drawChargePips(g: G, x: number, y: number, tier: number, maxTier: number, frac: number, color: number): void {
  for (let i = 0; i < maxTier; i++) {
    const px = x + (i - (maxTier - 1) / 2) * 9;
    g.fillStyle(0x000000, 0.5);
    g.fillCircle(px, y, 3.6);
    if (i < tier) {
      g.fillStyle(color, 1);
      g.fillCircle(px, y, 3);
    } else if (i === tier) {
      g.fillStyle(color, 0.5);
      g.fillCircle(px, y, 3 * frac);
    }
  }
}

/** A falling orbital laser: a targeting ring, then the beam. `p` 0…1 through the strike. */
export function drawOrbitalLaser(g: G, x: number, y: number, r: number, p: number, top: number): void {
  if (p < 0.6) {
    const k = p / 0.6;
    g.lineStyle(2, 0xff3355, 0.4 + 0.5 * k);
    g.strokeCircle(x, y, r * (1.6 - 0.6 * k));
    g.lineStyle(1, 0xff3355, 0.6);
    g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.strokePath();
  } else {
    const k = 1 - (p - 0.6) / 0.4;
    g.fillStyle(0xff3355, 0.35 * k);
    g.fillRect(x - 10, top, 20, y - top);
    g.fillStyle(0xffccdd, 0.9 * k);
    g.fillRect(x - 4, top, 8, y - top);
    g.fillStyle(0xffffff, k);
    g.fillCircle(x, y, r * 0.6);
  }
}

// ── Item icons (hotbar, Craft menu, Journal) ───────────────────────────────

/** An item's icon centred at (x, y), about `s` pixels across. */
export function drawItemIcon(g: G, tint: ColorFn, id: CreationItemId, x: number, y: number, s: number, t = 0): void {
  const k = s / 28;
  switch (id) {
    case 'gear':
      drawGear(g, tint, x, y, 11 * k, 9, t * 0.8, 0x2a5a9a, 0x88ccff);
      break;
    case 'saw':
      drawSawBlade(g, tint, x, y, 11 * k, t * 2);
      break;
    case 'wire': {
      // A coil of copper wire with a sparking end.
      for (let i = 0; i < 4; i++) {
        g.lineStyle(2.2 * k, tint(i % 2 ? CREATION.copper : CREATION.brass), 1);
        g.strokeEllipse(x - 5 * k + i * 3 * k, y, 8 * k, 16 * k);
      }
      g.lineStyle(1.6 * k, tint(CREATION.copper), 1);
      g.beginPath(); g.moveTo(x + 6 * k, y + 6 * k); g.lineTo(x + 11 * k, y + 10 * k); g.strokePath();
      g.fillStyle(0xfff4a0, 1);
      g.fillCircle(x + 11 * k, y + 10 * k, 2 * k);
      break;
    }
    case 'heart':
      drawCritterOrb(g, x, y, 10 * k, 0xd04050, 1);
      drawGear(g, tint, x, y, 5.5 * k, 7, t, CREATION.iron, CREATION.gold);
      break;
    case 'nexus': {
      // A purple atom: a bright core and three crossed electron orbits.
      g.fillStyle(NEXUS_PURPLE, 0.25);
      g.fillCircle(x, y, 13 * k);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI + t * 0.3;
        const pts: Array<[number, number]> = [];
        for (let j = 0; j <= 24; j++) {
          const u = (j / 24) * TAU;
          const ex = Math.cos(u) * 12 * k, ey = Math.sin(u) * 4.5 * k;
          pts.push([x + ex * Math.cos(a) - ey * Math.sin(a), y + ex * Math.sin(a) + ey * Math.cos(a)]);
        }
        g.lineStyle(1.4 * k, 0xd9a8ff, 0.9);
        g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
        for (const p of pts) g.lineTo(p[0], p[1]);
        g.strokePath();
        const u = t * 3 + i * 2;
        const ex = Math.cos(u) * 12 * k, ey = Math.sin(u) * 4.5 * k;
        g.fillStyle(0xffffff, 1);
        g.fillCircle(x + ex * Math.cos(a) - ey * Math.sin(a), y + ex * Math.sin(a) + ey * Math.cos(a), 1.6 * k);
      }
      g.fillStyle(0x8833dd, 1);
      g.fillCircle(x, y, 4.6 * k);
      g.fillStyle(0xf0d8ff, 1);
      g.fillCircle(x - 1.2 * k, y - 1.2 * k, 1.8 * k);
      break;
    }
    case 'bomb': drawCogBomb(g, tint, x, y + 1 * k, 7.5 * k, t); break;
    case 'shockBomb': drawCogBomb(g, tint, x, y + 1 * k, 7.5 * k, t, 1, true); break;
    case 'shrapnel': drawCogBomb(g, tint, x, y + 1 * k, 6.5 * k, t, 1, false, true); break;
    case 'chargedSaw': drawSawBlade(g, tint, x, y, 10 * k, t * 2, 1, true); break;
    case 'chainsaw': drawHeldWeapon(g, tint, 'chainsaw', x - 20 * k, y + 2 * k, -0.35, t, 0, false); break;
    case 'zapper': drawHeldWeapon(g, tint, 'zapper', x - 18 * k, y + 2 * k, -0.35, t, 0.6, false); break;
    case 'launcher': drawHeldWeapon(g, tint, 'launcher', x - 16 * k, y + 2 * k, -0.35, t, 0, false); break;
    case 'sawBot': drawToyBot(g, tint, x, y, 'saw', 0.3, t, 1, false); break;
    case 'teslaBot': drawToyBot(g, tint, x, y + 3 * k, 'tesla', 0.3, t, 1, false); break;
    case 'bombBots':
      drawToyBot(g, tint, x - 6 * k, y + 3 * k, 'bomb', 0.3, t, 1, false);
      drawToyBot(g, tint, x + 6 * k, y - 2 * k, 'bomb', 0.3, t + 1, 1, false);
      break;
    case 'gearSnake':
      for (let i = 3; i >= 0; i--) {
        drawGear(g, tint, x - 9 * k + i * 6 * k, y + Math.sin(i * 1.3 + t) * 4 * k, (5.5 - i * 0.3) * k, 7, t * 2 + i, CREATION.bronze, CREATION.brass);
      }
      break;
    case 'drill': drawDrill(g, tint, x, y + 1 * k, t, 0.75); break;
    case 'overclock': {
      // A battery with a lightning bolt.
      g.fillStyle(tint(CREATION.soot), 1);
      g.fillRoundedRect(x - 7 * k, y - 11 * k, 14 * k, 22 * k, 3 * k);
      g.fillStyle(0xffee55, 1);
      g.fillRoundedRect(x - 5.5 * k, y - 9.5 * k, 11 * k, 19 * k, 2 * k);
      g.fillStyle(tint(CREATION.iron), 1);
      g.fillRect(x - 3 * k, y - 13.5 * k, 6 * k, 3 * k);
      g.fillStyle(tint(CREATION.soot), 1);
      g.fillTriangle(x + 2 * k, y - 8 * k, x - 4 * k, y + 1 * k, x + 0.5 * k, y + 1 * k);
      g.fillTriangle(x - 2 * k, y + 8 * k, x + 4 * k, y - 1 * k, x - 0.5 * k, y - 1 * k);
      break;
    }
  }
}

/** A forged shard of scrap shrapnel in flight. */
export function drawScrapBit(g: G, tint: ColorFn, x: number, y: number, ang: number, alpha = 1): void {
  g.fillStyle(tint(CREATION.steel), alpha);
  forgedShard(g, x, y, ang, 9, 2.4);
  g.fillStyle(tint(CREATION.silver), alpha);
  forgedShard(g, x, y, ang, 6, 1);
}

/** Re-export for the kit: a gear outline path (used for the gear snake's links). */
export { gearPath };
