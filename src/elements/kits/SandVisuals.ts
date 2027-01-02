import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, mixRgb } from './ElementVisuals';
import type { Loot, Slab, Wall } from './SandCourse';
import type { MasterLook } from './mastery/Brush';
import { sandMaster } from './mastery/Looks3';

/**
 * What Sand stands on, wears and fires: the blocks and walls of a course, the flintlock, and Sand. The magic
 * (the djinn's eye, the scarabs, the wares) is in `SandMagicVisuals.ts`.
 *
 * Two rules. **Grain**: sand is stippled with short quads, stone is flat faces and chisel lines, so the two never
 * look alike. **Height**: a block's (x, y) is its top face, which is where you stand; its wall hangs below that and
 * its shadow lies under the wall. How far below is `dropOf(z)`, which flattens out so a high climb stays on screen.
 */

export type SandColorFn = ColorFn;
type G = Phaser.GameObjects.Graphics;

/** How far under its top face a thing at height `z` meets the floor, px. */
export const dropOf = (z: number): number => 118 * (1 - Math.exp(-Math.max(0, z) * 0.62 / 118));

export const SND = {
  sand: 0xe8c87a,
  deep: 0xc9a05a,
  dark: 0x8f6b38,
  shadow: 0x3a2a18,
  stoneWarm: 0xd9ab63,
  stoneWarmLit: 0xf0cd8e,
  /** The first block of a course: cold, so "start here" is plain. */
  stoneGrey: 0x8d8b86,
  stoneGreyLit: 0xb6b3ad,
  /** The Gauntlet's old temple sandstone, and the light in its runes. */
  temple: 0x8a5a34,
  templeLit: 0xb98450,
  rune: 0x4fe0c0,
  gold: 0xffd54a,
  goldHot: 0xfff3bc,
  goldDeep: 0xb07a18,
  emerald: 0x28c878,
  emeraldLit: 0x9dffcb,
  emeraldDeep: 0x0d5c3a,
  /** Soul sand: white, with cold blue in its shade. */
  soul: 0xffffff,
  soulMid: 0xdfe8f6,
  soulDeep: 0x93a6c8,
  /** The djinn. */
  djinn: 0x8a3cff,
  djinnLit: 0xd6a6ff,
  djinnDeep: 0x1e0b38,
  iron: 0x554a44,
  ironLit: 0x8e8078,
  wood: 0x7a4a24,
  expire: 0xd9564a,
  laser: 0xff2e3e,
  laserHot: 0xffd9d9,
  laserDeep: 0x7a0f1c,
  flame: 0xff8a2b,
  flameHot: 0xffe08a,
  /** The scarf with a dash in it, and with none. */
  scarf: 0xd8452c,
  scarfLit: 0xff8658,
  scarfDeep: 0x7c1f16,
  spent: 0x8d93a0,
  spentLit: 0xb4bac6,
  spentDeep: 0x565b68,
  glassDeep: 0x2f6f78,
};

/** Deterministic 0–1 noise, so a block chips the same way every frame. */
export function jitter(seed: number, i: number): number {
  const v = Math.sin(seed * 47.13 + i * 167.77) * 20233.517;
  return v - Math.floor(v);
}

/** Scale a colour's channels. Used for the shading on a column's dark face. */
export function shade(color: number, k: number): number {
  const r = Math.round(Math.min(255, ((color >> 16) & 0xff) * k));
  const g = Math.round(Math.min(255, ((color >> 8) & 0xff) * k));
  const b = Math.round(Math.min(255, (color & 0xff) * k));
  return (r << 16) | (g << 8) | b;
}

/** Local (along-axis, across-axis) → world, for a shape rotated to `ang` about (x, y). */
function pt(x: number, y: number, ca: number, sa: number, u: number, v: number): Phaser.Geom.Point {
  return new Phaser.Geom.Point(x + ca * u - sa * v, y + sa * u + ca * v);
}

/**
 * The stipple every sand surface gets: `n` short grains scattered inside a radius, each one a
 * tiny quad rather than a dot so they catch the eye as *edges*. Deterministic in `seed`, so a
 * dune does not boil between frames.
 */
export function grains(
  g: Phaser.GameObjects.Graphics,
  tint: SandColorFn,
  x: number, y: number, r: number, n: number, alpha: number,
  { seed = 0, color = SND.deep, size = 1.6, drift = 0 } = {},
): void {
  g.fillStyle(tint(color), alpha);
  for (let i = 0; i < n; i++) {
    const a = jitter(seed, i * 3) * TAU;
    const d = Math.sqrt(jitter(seed, i * 3 + 1)) * r;
    const s = size * (0.6 + jitter(seed, i * 3 + 2) * 0.9);
    g.fillRect(x + Math.cos(a) * d + drift, y + Math.sin(a) * d, s, s * 1.4);
  }
}

/** Shorthand for the polygon calls below. */
function P(x: number, y: number): Phaser.Geom.Point {
  return new Phaser.Geom.Point(x, y);
}

/** One laser line: a wide soft glow, the beam, and a white-hot core down the middle. */
function laserLine(
  g: Phaser.GameObjects.Graphics, tint: SandColorFn,
  x1: number, y1: number, x2: number, y2: number, width: number, alpha: number,
): void {
  g.lineStyle(width * 2.6, tint(SND.laser), alpha * 0.2);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(width, tint(SND.laser), alpha * 0.9);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(Math.max(1, width * 0.34), tint(SND.laserHot), alpha);
  g.lineBetween(x1, y1, x2, y2);
}

/**
 * A laser spinner: an iron hub bolted to the middle of a slab, throwing a beam out both sides
 * and turning. `reach` is the beam's half-length — it stops short of the square's corners on
 * purpose, and those four corners are where you stand while it goes past. `dir` is which way
 * it turns, so the afterimage trails behind the beam rather than ahead of it.
 */
export function laserSpinner(
  g: Phaser.GameObjects.Graphics,
  tint: SandColorFn,
  x: number, y: number, reach: number, ang: number, dir: number, t: number, alpha: number,
): void {
  // The swept circle, scorched faintly into the stone: the beam's whole territory at a glance.
  g.lineStyle(1.2, tint(SND.laserDeep), alpha * 0.45);
  g.strokeCircle(x, y, reach);
  // Afterimages.
  for (let i = 4; i >= 1; i--) {
    const a = ang - dir * i * 0.1;
    g.lineStyle(4, tint(SND.laser), alpha * 0.11 * (5 - i) * 0.5);
    g.lineBetween(x - Math.cos(a) * reach, y - Math.sin(a) * reach,
      x + Math.cos(a) * reach, y + Math.sin(a) * reach);
  }
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const flick = 0.85 + 0.15 * Math.sin(t * 31);
  laserLine(g, tint, x - ca * reach, y - sa * reach, x + ca * reach, y + sa * reach, 4.2, alpha * flick);
  // Sparks where the beam ends.
  for (const s of [-1, 1]) {
    g.fillStyle(tint(SND.laserHot), alpha * flick);
    g.fillCircle(x + ca * reach * s, y + sa * reach * s, 2.6);
  }
  // The hub: a short iron post seen from above, with the emitter lens glowing in it.
  g.fillStyle(tint(SND.shadow), alpha * 0.4);
  g.fillCircle(x + 2, y + 3, 8);
  g.fillStyle(tint(SND.iron), alpha);
  g.fillCircle(x, y, 7.5);
  g.lineStyle(1.5, tint(SND.ironLit), alpha * 0.9);
  g.strokeCircle(x, y, 7.5);
  g.fillStyle(tint(SND.laser), alpha);
  g.fillCircle(x, y, 4);
  g.fillStyle(tint(SND.laserHot), alpha * flick);
  g.fillCircle(x - 0.8, y - 0.8, 1.8);
}

/**
 * A flamethrower across the gap between two pillars of a tempered course.
 *
 * The nozzle is always drawn — you have to be able to see where the danger *will* be while it
 * is off, or timing the jump is guesswork rather than a read. `warm` (0–1) is the wind-up
 * before it lights, and it is the tell the whole obstacle is built on: the pilot light swells
 * and the nozzle glows before a single flame appears, which is your cue to go *now*.
 */
export function flameJet(
  g: Phaser.GameObjects.Graphics,
  tint: SandColorFn,
  x1: number, y1: number, x2: number, y2: number,
  halfW: number, on: number, warm: number, t: number, alpha: number,
  { seed = 0 } = {},
): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1) return;
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const P = (u: number, v: number) => pt(x1, y1, ca, sa, u, v);

  // ── Nozzle ──
  // A stubby brass throat clamped to the lip of the pillar, aimed down the gap.
  g.fillStyle(tint(SND.iron), alpha);
  g.fillPoints([P(-9, -5), P(4, -6), P(4, 6), P(-9, 5)], true);
  g.fillStyle(tint(SND.ironLit), alpha * 0.85);
  g.fillPoints([P(-9, -5), P(4, -6), P(4, -3), P(-9, -2)], true);
  g.fillStyle(tint(SND.glassDeep), alpha * 0.8);
  g.fillCircle(P(-3, 0).x, P(-3, 0).y, 3.4);
  // Pilot light: small and steady while it is off, swelling through the wind-up.
  const pilot = P(5, 0);
  g.fillStyle(tint(SND.flameHot), alpha * (0.4 + warm * 0.6));
  g.fillCircle(pilot.x, pilot.y, 2 + warm * 3.4 + Math.sin(t * 20) * 0.6);

  if (on <= 0) {
    if (warm > 0.02) {
      // A lick of the coming jet, so the wind-up points where the flame will go.
      g.fillStyle(tint(SND.flame), alpha * warm * 0.28);
      g.fillPoints([P(4, -halfW * 0.3), P(4 + len * 0.25 * warm, 0), P(4, halfW * 0.3)], true);
    }
    return;
  }

  // ── The jet ──
  // Three nested tongues of flame: a wide soft envelope, the orange body, and a white core
  // that only reaches two thirds of the way — a flamethrower is hottest near the nozzle.
  const roar = 0.92 + 0.08 * Math.sin(t * 26 + seed);
  const bands: [number, number, number][] = [
    [halfW * 1.15 * roar, len * 1.02, 0.3],
    [halfW * 0.8 * roar, len * 0.94, 0.62],
    [halfW * 0.36 * roar, len * 0.66, 0.9],
  ];
  bands.forEach(([w, l, a], i) => {
    g.fillStyle(tint(i === 2 ? SND.flameHot : SND.flame), alpha * a * on);
    g.fillPoints([
      P(4, -w * 0.35), P(l * 0.35, -w), P(l, -w * 0.22), P(l, w * 0.22), P(l * 0.35, w), P(4, w * 0.35),
    ], true);
  });
  // Embers tumbling out of the far end of it.
  for (let i = 0; i < 10; i++) {
    const u = ((jitter(seed, i) + t * 1.6) % 1) * len;
    const v = (jitter(seed, i + 30) - 0.5) * halfW * 1.9;
    const p = P(u, v);
    g.fillStyle(tint(i % 3 === 0 ? SND.flameHot : SND.flame), alpha * on * (0.4 + 0.5 * jitter(seed, i + 60)));
    g.fillRect(p.x, p.y, 2.4, 2.4);
  }
}

/**
 * The flintlock, drawn in the hand along `ang`.
 *
 * Read in silhouette: a long thin barrel, a fat lock plate behind it, and a stock that drops
 * away at an angle. `recoil` (0–1) walks the whole gun back along its own axis and kicks the
 * muzzle up, so a shot is legible even when the beam has already gone.
 */
export function flintlock(
  g: Phaser.GameObjects.Graphics,
  tint: SandColorFn,
  x: number, y: number, ang: number, alpha: number,
  { golden = 0, recoil = 0, t = 0 } = {},
): void {
  const kick = ang - recoil * 0.42;
  const ca = Math.cos(kick), sa = Math.sin(kick);
  const bx = x - Math.cos(ang) * recoil * 6;
  const by = y - Math.sin(ang) * recoil * 6;
  const P = (u: number, v: number) => pt(bx, by, ca, sa, u, v);

  const iron = golden > 0 ? SND.soulDeep : SND.iron;
  const ironLit = golden > 0 ? SND.soul : SND.ironLit;

  // Stock: drops back and down from the grip.
  g.fillStyle(tint(SND.wood), alpha);
  g.fillPoints([P(-4, -2), P(-16, 5), P(-19, 1), P(-6, -5)], true);
  // Barrel.
  g.fillStyle(tint(iron), alpha);
  g.fillPoints([P(-2, -3.1), P(20, -2.2), P(20, 1.2), P(-2, 2.1)], true);
  g.fillStyle(tint(ironLit), alpha * 0.9);
  g.fillPoints([P(-2, -3.1), P(20, -2.2), P(20, -1.1), P(-2, -1.8)], true);
  // Lock plate and the flint hammer cocked over it.
  g.fillStyle(tint(iron), alpha);
  g.fillPoints([P(-5, -4), P(3, -4), P(3, 3), P(-5, 3)], true);
  g.fillStyle(tint(ironLit), alpha);
  g.fillPoints([P(-3, -4), P(-1, -9), P(2, -8), P(1, -4)], true);
  // Muzzle mouth, so the beam has somewhere honest to come from.
  const m = P(20, -0.5);
  g.fillStyle(tint(SND.shadow), alpha);
  g.fillCircle(m.x, m.y, 1.9);

  if (golden > 0) {
    // Golden sand shrouding the barrel: grains orbiting the axis, not a recolour.
    for (let i = 0; i < 9; i++) {
      const u = -4 + ((i * 2.7 + t * 26) % 26);
      const v = Math.sin(t * 5 + i) * 3.4;
      const p = P(u, v);
      g.fillStyle(tint(SND.soul), alpha * golden * (0.35 + 0.4 * jitter(i, 1)));
      g.fillRect(p.x, p.y, 1.7, 1.7);
    }
  }
}

/**
 * The Sand Striker beam: a tapered lance of packed grain with a white-hot core and a shell of
 * loose sand shaking off it. `k` runs 1→0 over the beam's short life.
 */
export function sandBeam(
  g: Phaser.GameObjects.Graphics,
  tint: SandColorFn,
  x1: number, y1: number, x2: number, y2: number, k: number, alpha: number,
  { golden = false, seed = 0 } = {},
): void {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const w = (golden ? 10 : 5.2) * k;
  const body = golden ? SND.soulMid : SND.sand;

  // Outer shell, tapering to nothing at the far end — a lance, not a laser.
  g.fillStyle(tint(body), alpha * 0.5 * k);
  g.fillPoints([
    pt(x1, y1, ca, sa, 0, -w), pt(x1, y1, ca, sa, len, -w * 0.28),
    pt(x1, y1, ca, sa, len, w * 0.28), pt(x1, y1, ca, sa, 0, w),
  ], true);
  g.fillStyle(tint(golden ? SND.soul : SND.stoneWarmLit), alpha * 0.95 * k);
  g.fillPoints([
    pt(x1, y1, ca, sa, 0, -w * 0.4), pt(x1, y1, ca, sa, len, -w * 0.12),
    pt(x1, y1, ca, sa, len, w * 0.12), pt(x1, y1, ca, sa, 0, w * 0.4),
  ], true);

  // Grain shaking loose along the length.
  g.fillStyle(tint(golden ? SND.soulDeep : SND.deep), alpha * 0.8 * k);
  for (let i = 0; i < 22; i++) {
    const u = jitter(seed, i) * len;
    const v = (jitter(seed, i + 40) - 0.5) * w * 5 * (1 - k * 0.5);
    const p = pt(x1, y1, ca, sa, u, v);
    g.fillRect(p.x, p.y, 2, 2);
  }
}

/** Half the depth of a slab's top face, as a share of its half width. */
export const SLAB_DEEP = 0.82;
/** How long a block takes to come up, ms. */
export const RISE_MS = 340;

// ── The course ────────────────────────────────────────────────────────────

const BLOCKS = {
  warm: { top: SND.stoneWarm, lit: SND.stoneWarmLit, face: SND.dark, cut: SND.shadow },
  grey: { top: SND.stoneGrey, lit: SND.stoneGreyLit, face: 0x5c5a56, cut: 0x2c2a28 },
  temple: { top: SND.temple, lit: SND.templeLit, face: 0x55341f, cut: 0x2a170d },
} as const;

/** Little carved signs, as strokes inside a unit box. */
const GLYPHS: [number, number][][] = [
  [[-1, 0], [0, -0.7], [1, 0], [0, 0.7], [-1, 0]],
  [[-0.8, 0.8], [0, -0.8], [0.8, 0.8], [-0.8, 0.8]],
  [[-1, 0.4], [-0.5, -0.4], [0, 0.4], [0.5, -0.4], [1, 0.4]],
  [[0, 1], [0, -0.2], [-0.5, -0.6], [0, -1], [0.5, -0.6], [0, -0.2]],
  [[-0.7, -0.8], [0.7, -0.8], [0.7, 0.2], [-0.7, 0.2], [-0.7, 0.9]],
];

export function glyph(g: G, x: number, y: number, s: number, which: number): void {
  const p = GLYPHS[Math.abs(which) % GLYPHS.length];
  for (let i = 1; i < p.length; i++) g.lineBetween(x + p[i - 1][0] * s, y + p[i - 1][1] * s, x + p[i][0] * s, y + p[i][1] * s);
}

export interface SlabLook { first?: boolean; temple?: boolean; lit?: number; next?: boolean; left?: number; crumble?: number; alpha?: number }

/** One block: shadow, hanging wall, chiselled top face, and whatever is carved in or lying on it. */
export function drawSlab(g: G, tint: SandColorFn, s: Slab, now: number, o: SlabLook = {}): void {
  const k = Math.min(1, Math.max(0, (now - s.bornAt) / RISE_MS));
  if (k <= 0) return;
  const t = now / 1000, ease = 1 - (1 - k) ** 3, al = (o.alpha ?? 1) * Math.min(1, k * 2);
  const shake = (o.crumble ?? 0) > 0 ? Math.sin(t * 70 + s.seed) * 1.8 * (o.crumble ?? 0) : 0;
  const drop = dropOf(s.z), x = s.x + shake, y = s.y + drop * (1 - ease), d = drop * ease;
  const hw = s.r, hh = s.r * SLAB_DEEP;
  const c = o.temple ? BLOCKS.temple : o.first ? BLOCKS.grey : BLOCKS.warm;

  g.fillStyle(tint(SND.shadow), al * 0.34);
  g.fillEllipse(s.x + 3, s.y + drop + hh * 0.8, hw * 2.1, hh * 1.1);
  // The column tapers a little toward the floor, which is most of what says "tall".
  const nw = hw * (1 - Math.min(0.16, d / 800)), fy = y + hh;
  g.fillStyle(tint(c.face), al * 0.94);
  g.fillPoints([P(x - hw, fy - 1), P(x + hw, fy - 1), P(x + nw, fy + d), P(x - nw, fy + d)], true);
  g.fillStyle(tint(c.cut), al * 0.3);
  g.fillPoints([P(x + hw * 0.35, fy), P(x + hw, fy), P(x + nw, fy + d), P(x + nw * 0.35, fy + d)], true);
  g.lineStyle(1, tint(c.cut), al * 0.5);
  for (let yy = 13, i = 0; yy < d - 3; yy += 13, i++) {
    const w = hw + (nw - hw) * (yy / Math.max(1, d)), j = (i % 2 ? 0.35 : -0.3) * w;
    g.lineBetween(x - w, fy + yy, x + w, fy + yy);
    g.lineBetween(x + j, fy + yy - 13, x + j, fy + yy);
  }
  if (o.temple) {
    g.lineStyle(1.6, tint(SND.rune), al * (0.5 + 0.3 * Math.sin(t * 2.2 + s.seed)));
    for (let i = -1; i <= 1; i++) glyph(g, x + i * hw * 0.58, fy + 9, 4.2, Math.floor(s.seed) + i + 3);
  }

  // Top face.
  g.fillStyle(tint(c.cut), al);
  g.fillRoundedRect(x - hw - 1, y - hh - 1, hw * 2 + 2, hh * 2 + 2, 4);
  g.fillStyle(tint(s.kind === 'sand' ? SND.deep : c.top), al);
  g.fillRoundedRect(x - hw, y - hh, hw * 2, hh * 2, 3);
  g.lineStyle(2, tint(c.lit), al * 0.9);
  g.lineBetween(x - hw + 2, y - hh + 1, x + hw - 2, y - hh + 1);
  g.lineBetween(x - hw + 1, y - hh + 2, x - hw + 1, y + hh - 2);

  if (s.kind === 'sand') {
    grains(g, tint, x, y, hw * 0.95, 22, al * 0.8, { seed: s.seed, color: SND.stoneWarmLit });
    grains(g, tint, x, y, hw * 0.95, 14, al * 0.8, { seed: s.seed + 5, color: SND.dark });
    // It pours away at the edges the whole time.
    g.fillStyle(tint(SND.sand), al * 0.7);
    for (let i = 0; i < 6; i++) { const u = (t * 0.9 + jitter(s.seed, i)) % 1; g.fillRect(x - hw + jitter(s.seed, i + 9) * hw * 2, fy + u * Math.min(34, d), 1.8, 3.6); }
  } else {
    g.lineStyle(1, tint(c.cut), al * 0.34);
    g.strokeRoundedRect(x - hw + 5, y - hh + 5, hw * 2 - 10, hh * 2 - 10, 2);
    if (s.kind === 'slide') {
      const a = Math.atan2(s.dy, s.dx);
      g.lineStyle(2.4, tint(SND.gold), al * 0.75);
      for (const q of [-1, 1]) {
        const ex = x + Math.cos(a) * q * hw * 0.62, ey = y + Math.sin(a) * q * hh * 0.62, b = a + (q < 0 ? Math.PI : 0);
        g.lineBetween(ex, ey, ex - Math.cos(b - 0.7) * 7, ey - Math.sin(b - 0.7) * 7);
        g.lineBetween(ex, ey, ex - Math.cos(b + 0.7) * 7, ey - Math.sin(b + 0.7) * 7);
      }
    } else if (!o.first && !s.goal) {
      g.lineStyle(1.5, tint(o.temple ? SND.rune : SND.dark), al * (o.temple ? 0.7 : 0.45));
      glyph(g, x, y, hw * 0.3, Math.floor(s.seed));
    }
  }
  if (s.leap) {
    // "Both dashes": two white streaks, side by side, running the way you come in.
    for (const q of [-1, 1]) {
      const u = (t * 0.9 + (q > 0 ? 0.18 : 0)) % 1;
      g.lineStyle(3.4, tint(SND.soul), al * (0.95 - u * 0.5));
      g.lineBetween(x + q * 7 - 5, y + hh * 0.5 - u * 6, x + q * 7, y - hh * 0.2 - u * 6);
      g.lineBetween(x + q * 7 + 5, y + hh * 0.5 - u * 6, x + q * 7, y - hh * 0.2 - u * 6);
    }
  }
  if (s.goal) goalStone(g, tint, x, y, hw, t, al);
  if (s.check) {
    // A checkpoint carries a sun disc, and its light is on the floor below as well.
    g.lineStyle(2, tint(SND.gold), al * (0.6 + 0.3 * Math.sin(t * 3)));
    g.strokeEllipse(x, y, hw * 1.25, hh * 1.25);
  }
  if ((o.lit ?? 0) > 0) { g.fillStyle(tint(SND.goldHot), al * 0.3 * (o.lit ?? 0)); g.fillRoundedRect(x - hw, y - hh, hw * 2, hh * 2, 3); }
  if (o.next) {
    const p = 0.5 + 0.5 * Math.sin(t * 5);
    g.lineStyle(2.4, tint(SND.goldHot), al * (0.45 + 0.45 * p));
    g.strokeRoundedRect(x - hw - 3 - p * 3, y - hh - 3 - p * 3, (hw + 3 + p * 3) * 2, (hh + 3 + p * 3) * 2, 6);
  }
  if ((o.left ?? 1) < 1) { g.fillStyle(tint(SND.expire), al * (1 - (o.left ?? 1)) * (0.25 + 0.25 * Math.sin(t * 14))); g.fillRoundedRect(x - hw, y - hh, hw * 2, hh * 2, 3); }
  if (s.loot !== 'none' && ease > 0.9) drawLoot(g, tint, s.loot, x, y, t + s.seed, al);
}

/** The shrine at the end of the Gauntlet: a phoenix in gold, its light turning. */
function goalStone(g: G, tint: SandColorFn, x: number, y: number, hw: number, t: number, al: number): void {
  for (let i = 0; i < 10; i++) {
    const a = t * 0.5 + (i / 10) * TAU;
    g.fillStyle(tint(i % 2 ? SND.gold : SND.flame), al * 0.26);
    g.fillTriangle(x, y, x + Math.cos(a) * hw * 1.7, y + Math.sin(a) * hw * 1.7, x + Math.cos(a + 0.24) * hw * 1.7, y + Math.sin(a + 0.24) * hw * 1.7);
  }
  g.fillStyle(tint(SND.goldDeep), al); g.fillCircle(x, y, hw * 0.56);
  g.fillStyle(tint(SND.gold), al); g.fillCircle(x, y, hw * 0.48);
  g.fillStyle(tint(SND.goldHot), al);
  for (const q of [-1, 1]) g.fillPoints([P(x, y + 2), P(x + q * hw * 0.42, y - hw * 0.24), P(x + q * hw * 0.34, y + hw * 0.06), P(x + q * hw * 0.16, y + hw * 0.2)], true);
  g.fillTriangle(x - 3, y + hw * 0.1, x + 3, y + hw * 0.1, x, y + hw * 0.42);
  g.fillCircle(x, y - hw * 0.1, 4);
}

export function coin(g: G, tint: SandColorFn, x: number, y: number, r: number, spin: number, alpha: number, white = 0): void {
  const w = Math.max(0.2, Math.abs(Math.cos(spin)));
  const mix = (a: number, b: number): number => tint(white > 0.5 ? b : a);
  g.fillStyle(mix(SND.goldDeep, SND.soulDeep), alpha); g.fillEllipse(x, y + 0.8, r * 2 * w + 1, r * 2 + 1);
  g.fillStyle(mix(SND.gold, SND.soulMid), alpha); g.fillEllipse(x, y, r * 2 * w, r * 2);
  g.fillStyle(mix(SND.goldHot, SND.soul), alpha * 0.9); g.fillEllipse(x - r * 0.2 * w, y - r * 0.2, r * w, r * 1.1);
}

function drawLoot(g: G, tint: SandColorFn, loot: Loot, x: number, y: number, t: number, al: number): void {
  const bob = Math.sin(t * 3) * 2.4, yy = y - 10 + bob;
  g.fillStyle(tint(SND.shadow), al * 0.35); g.fillEllipse(x, y + 4, 22, 8);
  g.fillStyle(tint(SND.gold), al * (0.16 + 0.08 * Math.sin(t * 4))); g.fillCircle(x, yy, loot === 'chest' ? 24 : 17);
  if (loot === 'coins') { for (let i = 0; i < 3; i++) coin(g, tint, x - 7 + i * 7, yy + (i === 1 ? -4 : 2), 5, t * 2.4 + i, al); return; }
  if (loot === 'idol') {
    // A little golden cat.
    g.fillStyle(tint(SND.goldDeep), al); g.fillEllipse(x, yy + 5, 15, 15);
    g.fillStyle(tint(SND.gold), al); g.fillEllipse(x, yy + 4, 12, 13); g.fillCircle(x, yy - 6, 6);
    g.fillTriangle(x - 6, yy - 7, x - 5, yy - 16, x - 1, yy - 11); g.fillTriangle(x + 6, yy - 7, x + 5, yy - 16, x + 1, yy - 11);
    g.fillStyle(tint(SND.emerald), al); g.fillCircle(x - 2.4, yy - 6, 1.3); g.fillCircle(x + 2.4, yy - 6, 1.3);
    g.fillRect(x - 4, yy - 1.5, 8, 2);
    return;
  }
  g.fillStyle(tint(SND.goldDeep), al); g.fillRoundedRect(x - 13, yy - 4, 26, 15, 3);
  g.fillStyle(tint(SND.gold), al); g.fillRoundedRect(x - 12, yy - 3, 24, 12, 2);
  for (let i = 0; i < 4; i++) coin(g, tint, x - 8 + i * 5.4, yy - 6 - (i % 2) * 3, 4, t + i, al);
  g.fillStyle(tint(SND.goldDeep), al); g.fillPoints([P(x - 13, yy - 11), P(x + 13, yy - 11), P(x + 11, yy - 19), P(x - 11, yy - 19)], true);
  g.fillStyle(tint(SND.goldHot), al); g.fillRect(x - 11, yy - 18, 22, 2);
  g.fillStyle(tint(SND.emerald), al); g.fillCircle(x, yy + 2, 2.6);
}

/** A wall to hang from: it stands along `ang`, its handhold glowing at the height hands go. */
export function drawWall(g: G, tint: SandColorFn, w: Wall, now: number, o: { temple?: boolean; held?: number; left?: number } = {}): void {
  const k = Math.min(1, Math.max(0, (now - w.bornAt) / RISE_MS));
  if (k <= 0) return;
  const t = now / 1000, ease = 1 - (1 - k) ** 3, al = Math.min(1, k * 2), c = o.temple ? BLOCKS.temple : BLOCKS.warm;
  const ca = Math.cos(w.ang), sa = Math.sin(w.ang), ax = w.x - ca * w.half, ay = w.y - sa * w.half * 0.86, bx = w.x + ca * w.half, by = w.y + sa * w.half * 0.86;
  const drop = dropOf(w.grip), up = 30 * ease - drop * (1 - ease), dn = drop;
  const nx = -sa * 7, ny = ca * 7;
  g.lineStyle(16, tint(SND.shadow), al * 0.3); g.lineBetween(ax + 3, ay + dn + 5, bx + 3, by + dn + 5);
  const panel = (dx: number, dy: number, col: number, a: number): void => {
    g.fillStyle(tint(col), al * a);
    g.fillPoints([P(ax + dx, ay - up + dy), P(bx + dx, by - up + dy), P(bx + dx, by + dn + dy), P(ax + dx, ay + dn + dy)], true);
  };
  // The narrow end that faces you, then the long face, then the cap.
  panel(nx, ny, c.cut, 0.8); panel(-nx, -ny, c.cut, 0.8);
  const front = ny > 0 ? 1 : -1;
  const ex = Math.abs(ca) < 0.999 ? (sa > 0 ? [bx, by] : [ax, ay]) : [bx, by];
  g.fillStyle(tint(c.cut), al); g.fillPoints([P(ex[0] - nx, ex[1] - up - ny), P(ex[0] + nx, ex[1] - up + ny), P(ex[0] + nx, ex[1] + dn + ny), P(ex[0] - nx, ex[1] + dn - ny)], true);
  panel(nx * front, ny * front, c.face, 0.95);
  g.lineStyle(1, tint(c.cut), al * 0.55);
  for (let v = 14, i = 0; v < up + dn - 2; v += 14, i++) {
    const oy = ny * front, ox = nx * front;
    g.lineBetween(ax + ox, ay - up + v + oy, bx + ox, by - up + v + oy);
    const m = i % 2 ? 0.34 : 0.68; g.lineBetween(ax + (bx - ax) * m + ox, ay + (by - ay) * m - up + v - 14 + oy, ax + (bx - ax) * m + ox, ay + (by - ay) * m - up + v + oy);
  }
  g.fillStyle(tint(c.lit), al); g.fillPoints([P(ax - nx, ay - up - ny), P(bx - nx, by - up - ny), P(bx + nx, by - up + ny), P(ax + nx, ay - up + ny)], true);
  // Handhold: a groove at grip height with light in it, going red as the grip goes.
  const held = o.held ?? 0, col = held > 0.6 ? SND.expire : o.temple ? SND.rune : SND.gold, puls = 0.55 + 0.3 * Math.sin(t * 4 + w.seed);
  g.lineStyle(5, tint(c.cut), al * 0.8); g.lineBetween(ax + nx * front, ay + ny * front - 4, bx + nx * front, by + ny * front - 4);
  g.lineStyle(2.4, tint(col), al * (held > 0 ? 1 : puls)); g.lineBetween(ax + nx * front, ay + ny * front - 4, bx + nx * front, by + ny * front - 4);
  if (o.temple) { g.lineStyle(1.6, tint(SND.rune), al * puls); for (const m of [0.25, 0.5, 0.75]) glyph(g, ax + (bx - ax) * m + nx * front, ay + (by - ay) * m - up * 0.55 + ny * front, 5, Math.floor(w.seed + m * 9)); }
  if ((o.left ?? 1) < 1) panel(nx * front, ny * front, SND.expire, (1 - (o.left ?? 1)) * (0.25 + 0.2 * Math.sin(t * 14)));
}

/** The pillar of running sand on the floor that lifts you back to your last checkpoint. */
export function sandLift(g: G, tint: SandColorFn, x: number, y: number, top: number, t: number, alpha: number, ready: boolean): void {
  g.fillStyle(tint(SND.shadow), alpha * 0.3); g.fillEllipse(x, y + 4, 56, 24);
  for (let i = 0; i < 3; i++) { const u = (t * 0.7 + i / 3) % 1; g.lineStyle(2.4 * (1 - u), tint(ready ? SND.gold : SND.deep), alpha * (1 - u)); g.strokeEllipse(x, y + 3, 24 + u * 44, 10 + u * 18); }
  const h = Math.max(30, y - top);
  for (let i = 0; i < 26; i++) {
    const u = (t * 0.8 + jitter(7, i)) % 1, a = i * 2.4 + t * 5, w = 17 * (1 - u * 0.45);
    g.fillStyle(tint(i % 4 === 0 ? SND.goldHot : SND.sand), alpha * (1 - u * 0.8) * (ready ? 0.95 : 0.4));
    g.fillRect(x + Math.cos(a) * w, y - u * h + Math.sin(a) * 4, 2.4, 4.4);
  }
}

/** Temple Refuge: a hexed bubble of light, cracking as it takes hits. */
export function refugeBubble(g: G, tint: SandColorFn, x: number, y: number, r: number, left: number, t: number, alpha: number): void {
  const col = SND.rune, flick = left < 0.35 ? 0.7 + 0.3 * Math.sin(t * 22) : 1, a = alpha * flick;
  g.fillStyle(tint(col), a * 0.1); g.fillCircle(x, y, r);
  g.lineStyle(7, tint(col), a * 0.12); g.strokeCircle(x, y, r - 2);
  g.lineStyle(2, tint(SND.emeraldLit), a * 0.85); g.strokeCircle(x, y, r);
  g.lineStyle(1, tint(SND.emeraldLit), a * 0.25);
  for (let i = 0; i < 6; i++) { const b = (i / 6) * TAU + t * 0.25, q = b + TAU / 6; g.lineBetween(x + Math.cos(b) * r, y + Math.sin(b) * r, x + Math.cos(q) * r, y + Math.sin(q) * r); g.lineBetween(x + Math.cos(b) * r * 0.5, y + Math.sin(b) * r * 0.5, x + Math.cos(b) * r, y + Math.sin(b) * r); }
  g.fillStyle(tint(0xffffff), a * 0.5); g.fillEllipse(x - r * 0.42, y - r * 0.5, r * 0.34, r * 0.16);
  const cracks = Math.round((1 - left) * 7);
  g.lineStyle(1.8, tint(0xffffff), a * 0.9);
  for (let i = 0; i < cracks; i++) { let b = jitter(i, 3) * TAU, d = r; for (let j = 0; j < 3; j++) { const b2 = b + (jitter(i, j + 5) - 0.5) * 0.5, d2 = d - r * 0.18; g.lineBetween(x + Math.cos(b) * d, y + Math.sin(b) * d, x + Math.cos(b2) * d2, y + Math.sin(b2) * d2); b = b2; d = d2; } }
}

// ── Fx ────────────────────────────────────────────────────────────────────

/** One-shot sand effects. */
export class SandFx extends FxBase {
  puff(x: number, y: number, n: number, spread: number, ms: number, color = SND.deep): void {
    const seed = Math.random() * 999;
    this.anim(7, ms, (g, t) => grains(g, this.tint, x, y + t * 4, spread * (0.3 + t * 1.5), n, (1 - t) * 0.9, { seed, color, size: 2.2 }));
  }

  ping(x: number, y: number, r: number, color = SND.sand): void {
    this.anim(9, 260, (g, t) => {
      g.lineStyle(3 * (1 - t), this.tint(color), (1 - t) * 0.9); g.strokeCircle(x, y, r * (0.4 + t * 1.3));
      grains(g, this.tint, x, y, r * (0.5 + t), 10, (1 - t) * 0.85, { seed: r, color: SND.deep });
    });
  }

  collapse(s: Slab, temple: boolean): void {
    const seed = Math.random() * 999, d = dropOf(s.z);
    this.anim(2.9, 620, (g, t) => {
      const a = 1 - t, hw = s.r * (1 + t * 0.4), hh = s.r * SLAB_DEEP * (1 - t * 0.5);
      g.fillStyle(this.tint(temple ? SND.temple : SND.stoneWarm), a * 0.85); g.fillRect(s.x - hw, s.y + t * d - hh, hw * 2, hh * 2);
      grains(g, this.tint, s.x, s.y + t * d, s.r * (1 + t * 2), 26, a * 0.9, { seed, color: SND.deep, size: 2.6 });
    });
  }

  blast(x: number, y: number, radius: number, color = SND.deep): void {
    this.flashIn(x, y, radius * 0.45, SND.stoneWarmLit, color, 9);
    const seed = Math.random() * 999;
    this.anim(9, 520, (g, t) => {
      g.lineStyle(6 * (1 - t), this.tint(color), (1 - t) * 0.75); g.strokeCircle(x, y, radius * (0.25 + t * 0.85));
      grains(g, this.tint, x, y, radius * (0.4 + t), 34, (1 - t) * 0.8, { seed, color: SND.sand, size: 3 });
      for (let i = 0; i < 9; i++) { const a = jitter(seed, i) * TAU, d = radius * t * (0.5 + jitter(seed, i + 20) * 0.7); g.fillStyle(this.tint(SND.sand), (1 - t) * 0.35); g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d - t * 14, radius * 0.2 * (1 - t * 0.4)); }
    });
  }

  shot(x1: number, y1: number, x2: number, y2: number, white: boolean): void {
    const seed = Math.random() * 99, a = Math.atan2(y2 - y1, x2 - x1);
    this.anim(7.5, white ? 420 : 300, (g, t) => sandBeam(g, this.tint, x1, y1, x2, y2, 1 - t, 1, { golden: white, seed }));
    this.anim(8.5, 170, (g, t) => {
      const r = (white ? 24 : 16) * (1 + t * 0.5), al = 1 - t;
      g.fillStyle(this.tint(white ? SND.soulMid : SND.flame), al * 0.8);
      for (let i = -2; i <= 2; i++) { const b = a + i * 0.42, l = r * (1 - Math.abs(i) * 0.2); g.fillTriangle(x1 + Math.cos(b - 0.4) * 5, y1 + Math.sin(b - 0.4) * 5, x1 + Math.cos(b + 0.4) * 5, y1 + Math.sin(b + 0.4) * 5, x1 + Math.cos(b) * l * 1.5, y1 + Math.sin(b) * l * 1.5); }
      g.fillStyle(this.tint(white ? SND.soul : SND.flameHot), al); g.fillCircle(x1, y1, r * 0.32);
    });
  }

  /** The ring a dash leaves where it began, and the body's outline along the way. */
  dash(x: number, y: number, ang: number, white: boolean): void {
    const c = white ? SND.soulMid : SND.scarfLit;
    this.anim(4.6, 320, (g, t) => {
      g.lineStyle(4 * (1 - t), this.tint(c), (1 - t) * 0.9);
      const r = 14 + t * 34, pts: Phaser.Geom.Point[] = [];
      for (let i = 0; i <= 24; i++) { const b = (i / 24) * TAU, u = Math.cos(b) * r * 0.42, v = Math.sin(b) * r; pts.push(P(x + Math.cos(ang) * u - Math.sin(ang) * v, y + Math.sin(ang) * u + Math.cos(ang) * v)); }
      g.strokePoints(pts, true);
      grains(g, this.tint, x - Math.cos(ang) * t * 26, y - Math.sin(ang) * t * 26, 12 + t * 14, 12, (1 - t) * 0.8, { seed: ang, color: SND.sand, size: 2.2 });
    });
  }

  ghost(x: number, y: number, r: number, white: boolean): void {
    this.anim(4.5, 260, (g, t) => { g.fillStyle(this.tint(white ? SND.soul : SND.scarfLit), (1 - t) * 0.34); g.fillCircle(x, y, r * (1 - t * 0.25)); });
  }

  /** What is left of a bubble, a shield or an ankh. */
  shatter(x: number, y: number, r: number, color: number): void {
    const seed = Math.random() * 999;
    this.flashIn(x, y, r * 0.5, 0xffffff, color, 9);
    this.anim(9, 460, (g, t) => {
      for (let i = 0; i < 18; i++) {
        const a = jitter(seed, i) * TAU, d = r * (0.7 + t * 1.1 * (0.5 + jitter(seed, i + 40))), s = (4 + jitter(seed, i + 60) * 4) * (1 - t), b = a + t * 5;
        g.fillStyle(this.tint(i % 3 ? color : 0xffffff), (1 - t) * 0.9);
        g.fillTriangle(x + Math.cos(a) * d + Math.cos(b) * s, y + Math.sin(a) * d + Math.sin(b) * s, x + Math.cos(a) * d + Math.cos(b + 2.1) * s, y + Math.sin(a) * d + Math.sin(b + 2.1) * s, x + Math.cos(a) * d + Math.cos(b + 4.2) * s, y + Math.sin(a) * d + Math.sin(b + 4.2) * s);
      }
    });
  }

  /** A phoenix coming down. */
  fireLanding(x: number, y: number, r: number): void {
    this.flashIn(x, y, r * 0.4, SND.flameHot, SND.flame, 4.7);
    const seed = Math.random() * 99;
    this.anim(4.7, 480, (g, t) => {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU + jitter(seed, i) * 0.3, d = r * (0.25 + t * 0.75), h = (16 + jitter(seed, i + 9) * 16) * (1 - t);
        const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.8;
        g.fillStyle(this.tint(SND.flame), (1 - t) * 0.8); g.fillTriangle(px - h * 0.42, py, px + h * 0.42, py, px + Math.sin(t * 12 + i) * 4, py - h * 1.5);
        g.fillStyle(this.tint(SND.flameHot), (1 - t) * 0.9); g.fillTriangle(px - h * 0.2, py, px + h * 0.2, py, px, py - h * 0.8);
      }
      g.lineStyle(4 * (1 - t), this.tint(SND.flameHot), (1 - t) * 0.8); g.strokeEllipse(x, y, r * 2 * (0.3 + t * 0.7), r * 1.6 * (0.3 + t * 0.7));
    });
  }
}

// ── Avatar ────────────────────────────────────────────────────────────────

const SAND_AVATAR: AvatarSpec = {
  hands: [
    { r: 12, color: SND.sand, alpha: 0.2 },
    { r: 8, color: SND.deep, alpha: 0.95 },
    { r: 4.4, color: SND.stoneWarmLit, alpha: 1, ox: -1.4, oy: -1.6 },
  ],
  eyeWhite: SND.stoneWarmLit,
  eyePupil: SND.shadow,
  squash: { div: 13, x: 0.55, y: 0.3 },
};

/** Joints in a scarf tail, and the px between them. */
const TAIL_N = 9, TAIL_SEG = 6.2;

/**
 * Sand: an orb of packed dune in a wide straw hat, a flintlock in the right hand, a bag of gold on the back that
 * swells with what is in it, and the scarf. The scarf is the dash counter: one long tail per dash, coloured while
 * the dash is there and grey once it is spent. Mastered, it is two white tails of soul sand.
 */
export class SandAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = sandMaster;

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    if (layer === 'glow') { this.drawGlow(g, x, y, a, alpha); this.drawPack(g, x, y, alpha); }
    if (layer === 'body') { this.springLayer(g, x, y); this.drawBoots(g, x, y, 22, alpha); }
    if (layer === 'extras') { this.springLayer(g, x, y); this.drawGun(g, alpha); }
  }
  private drop = 0;
  private height = 0;
  /** 1 leaving the ground (tall), -1 landing (flat), easing back to 0. */
  private spring = 0;
  private recoil = 0;
  private dashes = 1;
  private dashesMax = 1;
  /** Each tail's colour, eased: 1 full of colour, 0 spent. And a flash as it comes back. */
  private ink = [1, 1];
  private flash = [0, 0];
  private tails: { x: number; y: number }[][] = [[], []];
  private bag = 0;
  private bagWant = 0;
  private soulShot = false;
  private aiming = 0;
  private wings = false;
  private wingK = 0;
  private boots = false;
  private clingSide = 0;

  constructor(scene: Phaser.Scene, tint: SandColorFn, depth = 6) { super(scene, tint, depth, SAND_AVATAR); }

  /** Height over the floor, and how far below the drawn feet the shadow falls. */
  setHeight(z: number, drop: number): void { this.height = z; this.drop = drop; }
  bounce(v: 1 | -1): void { this.spring = v; }
  setDashes(have: number, max: number): void {
    for (let i = 0; i < 2; i++) if (i < have && i >= this.dashes) this.flash[i] = 1;
    this.dashes = have; this.dashesMax = max;
  }
  setBag(gold: number): void { this.bagWant = gold; }
  setSoulShot(on: boolean): void { this.soulShot = on; }
  setWings(on: boolean): void { this.wings = on; }
  setBoots(on: boolean): void { this.boots = on; }
  /** -1 or 1: hanging from a wall on that side; 0 not hanging. */
  setCling(side: number): void { this.clingSide = side; }
  /** Level the gun for a moment. */
  aim(ms = 900): void { this.aiming = Math.max(this.aiming, ms); }
  fireRecoil(): void { this.recoil = 1; this.aim(); }

  /** Where a shot leaves the barrel. */
  muzzle(): { x: number; y: number } { return { x: this.armX[1] + Math.cos(this.facing) * 30, y: this.armY[1] + Math.sin(this.facing) * 30 }; }
  /** The middle of the bag. */
  bagAt(x: number, y: number): { x: number; y: number; r: number } {
    const r = this.bag <= 0.3 ? 0 : Math.min(25, 6 + Math.sqrt(this.bag) * 1.7);
    return { x: x - Math.cos(this.facing) * (12 + r * 0.62), y: y + 3 - Math.sin(this.facing) * (7 + r * 0.4), r };
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.recoil = Math.max(0, this.recoil - delta / 240);
    this.aiming = Math.max(0, this.aiming - delta);
    this.spring = this.spring > 0 ? Math.max(0, this.spring - delta / 200) : Math.min(0, this.spring + delta / 150);
    this.bag += (this.bagWant - this.bag) * Math.min(1, delta / 140);
    this.wingK += ((this.wings ? 1 : 0) - this.wingK) * Math.min(1, delta / 260);
    for (let i = 0; i < 2; i++) {
      this.ink[i] += ((i < this.dashes ? 1 : 0) - this.ink[i]) * Math.min(1, delta / 70);
      this.flash[i] = Math.max(0, this.flash[i] - delta / 260);
    }
    if (this.hold === null || this.hold === 'gun') this.setHold(this.aiming > 0 ? 'gun' : null, this.facing);
    super.update(delta, x, y, alpha);
  }

  /** Tails hang off the neck on the side away from the aim and trail behind every move. */
  private stepTails(x: number, y: number): void {
    const away = Math.cos(this.facing) >= 0 ? -1 : 1;
    for (let i = 0; i < 2; i++) {
      const tail = this.tails[i], rx = x + away * 11, ry = y + 13 - i * 3;
      if (!tail.length || Math.hypot(tail[0].x - rx, tail[0].y - ry) > 160) { tail.length = 0; for (let j = 0; j < TAIL_N; j++) tail.push({ x: rx + away * j * TAIL_SEG, y: ry }); }
      tail[0].x = rx; tail[0].y = ry;
      for (let j = 1; j < TAIL_N; j++) {
        const p = tail[j], q = tail[j - 1];
        // A breeze behind and a little weight, then pulled back to its length.
        p.x += away * 0.9 + Math.sin(this.t * 6 + j * 0.8 + i * 2) * 0.25; p.y += Math.sin(this.t * 5 - j * 0.9 + i * 1.6) * 0.75 + (i ? -0.25 : 0.2);
        const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1, l = TAIL_SEG;
        if (d > l) { p.x = q.x + dx / d * l; p.y = q.y + dy / d * l; }
      }
    }
  }

  private scarfTone(i: number): { base: number; lit: number; deep: number } {
    const k = this.ink[i], m = this.mastered, mix = (a: number, b: number): number => mixRgb(b, a, k);
    return m ? { base: mix(SND.soul, SND.spentDeep), lit: mix(SND.soul, SND.spent), deep: mix(SND.soulDeep, 0x3a3e48) }
      : { base: mix(SND.scarf, SND.spent), lit: mix(SND.scarfLit, SND.spentLit), deep: mix(SND.scarfDeep, SND.spentDeep) };
  }

  private drawTails(g: G, al: number): void {
    for (let i = this.dashesMax - 1; i >= 0; i--) {
      const tail = this.tails[i], c = this.scarfTone(i), L: Phaser.Geom.Point[] = [], R: Phaser.Geom.Point[] = [], M: Phaser.Geom.Point[] = [];
      for (let j = 0; j < TAIL_N; j++) {
        const a = tail[Math.max(0, j - 1)], b = tail[Math.min(TAIL_N - 1, j + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const w = (4.2 - j * 0.1) * (j === TAIL_N - 1 ? 0.7 : 1), nx = -(b.y - a.y) / d * w, ny = (b.x - a.x) / d * w;
        L.push(P(tail[j].x + nx, tail[j].y + ny)); R.unshift(P(tail[j].x - nx, tail[j].y - ny)); M.push(P(tail[j].x + nx * 0.4, tail[j].y + ny * 0.4));
      }
      if (this.mastered && this.ink[i] > 0.1) { g.lineStyle(15, this.tint(SND.soulMid), al * 0.16 * this.ink[i]); g.strokePoints(M); }
      g.lineStyle(1.6, this.tint(c.deep), al); g.fillStyle(this.tint(c.base), al);
      const pts = [...L, ...R]; g.fillPoints(pts, true); g.strokePoints(pts, true);
      g.lineStyle(1.8, this.tint(c.lit), al * 0.85); g.strokePoints(M);
      // A fringe, and a stripe near the end.
      const e = tail[TAIL_N - 1], q = tail[TAIL_N - 2], a = Math.atan2(e.y - q.y, e.x - q.x);
      g.lineStyle(1.4, this.tint(this.mastered ? SND.gold : c.lit), al * (0.4 + 0.6 * this.ink[i]));
      for (const v of [-2.4, 0, 2.4]) g.lineBetween(e.x - Math.sin(a) * v, e.y + Math.cos(a) * v, e.x - Math.sin(a) * v * 1.3 + Math.cos(a) * 5, e.y + Math.cos(a) * v * 1.3 + Math.sin(a) * 5);
      if (this.flash[i] > 0) { g.lineStyle(10 * this.flash[i], this.tint(0xffffff), al * this.flash[i]); g.strokePoints(M); }
      if (this.mastered && this.ink[i] > 0.5) { g.fillStyle(this.tint(SND.soul), al * 0.9); for (let j = 0; j < 4; j++) { const u = (this.t * 0.8 + j / 4) % 1, p = tail[Math.floor(u * (TAIL_N - 1))]; g.fillRect(p.x, p.y + 4 + u * 7, 2, 2); } }
    }
  }

  private springLayer(g: G, x: number, y: number): void {
    if (this.spring === 0) return;
    const k = Math.abs(this.spring), rs = g.scaleY;
    const sx = this.spring < 0 ? 1 + 0.2 * k : 1, sy = this.spring < 0 ? 1 - 0.13 * k : 1 + 0.2 * k;
    g.setScale(rs * sx, rs * sy);
    g.setPosition(x - x * rs * sx, y + 22 * rs - (y + 22) * rs * sy);
  }

  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? SND.soul : SND.stoneWarmLit);
    this.forEachHandLayer(0, (glow) => { glow.setRadius(on ? 17 : 12); glow.setFillStyle(this.tint(on ? SND.soulMid : SND.sand), on ? 0.34 : 0.2); });
    this.forEachHandLayer(1, (ball) => ball.setFillStyle(this.tint(on ? 0xd8a940 : SND.deep), 0.95));
    this.forEachHandLayer(2, (glint) => glint.setFillStyle(this.tint(on ? SND.goldHot : SND.stoneWarmLit), 1));
  }

  protected emitTrail(x: number, y: number): void { new SandFx(this.scene, this.tint).puff(x, y, 3, 5, 300, this.mastered ? SND.soulMid : SND.deep); }

  protected drawGlow(g: G, x: number, y: number, a: number, alpha: number): void {
    const k = Math.min(1, this.drop / 118);
    g.fillStyle(this.tint(SND.shadow), alpha * (0.42 - k * 0.16)); g.fillEllipse(x, y + 15 + this.drop, 40 - k * 14, 14 - k * 5);
    if (this.drop > 10) {
      // A ring at the landing spot and a thin line down to it: in the air this is the only thing worth watching.
      g.lineStyle(1.6, this.tint(SND.goldHot), alpha * 0.55); g.strokeEllipse(x, y + 15 + this.drop, 46 - k * 12, 17 - k * 5);
      g.fillStyle(this.tint(SND.sand), alpha * 0.35);
      for (let yy = 24; yy < this.drop + 8; yy += 9) g.fillRect(x - 1, y + yy, 2, 4);
    }
    void a;
    if (this.wingK > 0.02) phoenixWings(g, this.tint, x, y, this.wingK, this.t, alpha, this.drop > 4);
  }

  protected drawBody(g: G, x: number, y: number, a: number, alpha: number): void {
    void a;
    this.drawPack(g, x, y, alpha);

    this.springLayer(g, x, y);
    const s = 1 + Math.min(0.14, this.height / 1800), r = 22 * s;
    const c = [0x6e5028, SND.dark, SND.deep, 0xd9b46c, SND.sand];
    g.fillStyle(this.tint(c[0]), alpha); g.fillCircle(x, y, r);
    g.fillStyle(this.tint(c[1]), alpha); g.fillCircle(x, y, r * 0.886);
    g.fillStyle(this.tint(c[2]), alpha); g.fillCircle(x, y + s, r * 0.727);
    g.fillStyle(this.tint(c[3]), alpha); g.fillCircle(x, y + 2.5 * s, r * 0.545);
    g.fillStyle(this.tint(c[4]), alpha * 0.85); g.fillEllipse(x, y + 7 * s, 16 * s, 8 * s);
    g.lineStyle(2.5 * s, this.tint(SND.stoneWarmLit), alpha * 0.9); g.strokeCircle(x, y, r * 0.955);
    g.fillStyle(this.tint(0xfff3d6), alpha * 0.85); g.fillEllipse(x - 6.5 * s, y - 8 * s, 8 * s, 5 * s);
    for (let i = 0; i < 16; i++) {
      const q = jitter(7, i) * TAU, d = Math.sqrt(jitter(13, i)) * r * 0.78, lit = i % 3 === 0;
      g.fillStyle(this.tint(lit ? SND.stoneWarmLit : SND.dark), alpha * (lit ? 0.7 : 0.45)); g.fillRect(x + Math.cos(q) * d, y + Math.sin(q) * d, 1.8 * s, s);
    }
    // The wrap itself: the last dash you have decides its colour.
    const w = this.scarfTone(0), by = y + r * 0.64;
    g.fillStyle(this.tint(w.deep), alpha); g.fillEllipse(x, by + 1.2, r * 1.34, r * 0.5);
    g.fillStyle(this.tint(w.base), alpha); g.fillEllipse(x, by, r * 1.3, r * 0.4);
    g.fillStyle(this.tint(w.lit), alpha * 0.85); g.fillEllipse(x - 1.6, by - 1.8, r * 0.92, r * 0.13);
    g.lineStyle(1, this.tint(w.deep), alpha * 0.6);
    for (const q of [-0.32, 0, 0.3]) g.lineBetween(x + r * q, by - r * 0.13, x + r * (q + 0.06), by + r * 0.15);
    this.drawBoots(g, x, y, r, alpha);
  }

  private drawBoots(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, alpha: number): void {
    if (this.boots) for (const q of [-1, 1]) {
      const fx = x + q * 9, fy = y + r * 0.95, f = Math.sin(this.t * 16) * 3;
      g.fillStyle(this.tint(SND.wood), alpha); g.fillRoundedRect(fx - 5, fy - 4, 10, 8, 3);
      g.fillStyle(this.tint(SND.gold), alpha); g.fillRect(fx - 5, fy - 4, 10, 2);
      g.fillStyle(this.tint(SND.soul), alpha * 0.95);
      for (let j = 0; j < 3; j++) g.fillTriangle(fx + q * 4, fy - 2 + j * 2, fx + q * (14 - j * 2), fy - 9 - f + j * 3, fx + q * 5, fy + 1 + j * 2);
    }
  }

  private drawPack(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    this.stepTails(x, y);
    this.drawTails(g, alpha);
    const bag = this.bagAt(x, y);
    if (bag.r > 0) goldBag(g, this.tint, bag.x, bag.y, bag.r, this.t, alpha);
  }

  private drawGun(g: Phaser.GameObjects.Graphics, alpha: number): void {
    // The gun sits in the hand, so it is not squashed with the body.
    const lev = Math.min(1, this.aiming / 220), rest = Math.cos(this.facing) >= 0 ? 0.95 : Math.PI - 0.95;
    const ang = rest + Phaser.Math.Angle.Wrap(this.facing - rest) * lev;
    flintlock(g, this.tint, this.armX[1] + Math.cos(ang) * 9, this.armY[1] + Math.sin(ang) * 9, ang, alpha, { golden: this.soulShot ? 1 : 0, recoil: this.recoil, t: this.t });
    if (this.clingSide) { g.fillStyle(this.tint(SND.sand), alpha * 0.8); for (let i = 0; i < 4; i++) { const u = (this.t * 1.8 + i / 4) % 1; g.fillRect(this.armX[0] + (i - 1.5) * 3, this.armY[0] + u * 16, 2, 4); } }
  }

  protected drawExtras(g: G, x: number, y: number, a: number, alpha: number): void {
    void a;
    this.drawGun(g, alpha);
    this.springLayer(g, x, y);
    const m = this.mastered, s = m ? 1.12 : 1, kick = this.recoil * 2.5;
    const cx = x + Math.cos(this.facing) * (2.6 - kick), cy = y - 18 - Math.sin(this.facing) * kick * 0.4;
    g.fillStyle(this.tint(SND.dark), alpha * 0.9); g.fillEllipse(cx, cy + 1, 38 * s, 12 * s);
    g.fillStyle(this.tint(SND.stoneWarmLit), alpha); g.fillEllipse(cx, cy - 0.5, 35 * s, 10 * s);
    g.lineStyle(0.9, this.tint(SND.deep), alpha * 0.55);
    for (let i = 0; i < 14; i++) { const q = (i / 14) * TAU + 0.11; g.lineBetween(cx + Math.cos(q) * 9 * s, cy - 0.5 + Math.sin(q) * 3.4 * s, cx + Math.cos(q) * 16.8 * s, cy - 0.5 + Math.sin(q) * 4.7 * s); }
    g.lineStyle(m ? 1.6 : 1, this.tint(m ? SND.gold : SND.deep), alpha * 0.9); g.strokeEllipse(cx, cy - 0.5, 34 * s, 9.6 * s);
    g.fillStyle(this.tint(m ? SND.gold : SND.wood), alpha); g.fillEllipse(cx, cy - 2.6 * s, 17 * s, 6.5 * s);
    g.fillStyle(this.tint(SND.deep), alpha); g.fillEllipse(cx, cy - 5 * s, 15 * s, 7 * s);
    g.fillStyle(this.tint(SND.sand), alpha); g.fillEllipse(cx - 1, cy - 6 * s, 12 * s, 5 * s);
    g.lineStyle(1, this.tint(SND.dark), alpha * 0.5); g.lineBetween(cx - 4 * s, cy - 6.5 * s, cx + 3.5 * s, cy - 6.2 * s);
    if (!m) { g.fillStyle(this.tint(SND.emerald), alpha); g.fillCircle(cx + 6, cy - 2.2, 1.9); g.fillStyle(this.tint(SND.emeraldLit), alpha); g.fillCircle(cx + 5.6, cy - 2.7, 0.7); return; }
    // Mastered: a sun disc on the band.
    const mx = cx + Math.cos(this.facing) * 3, my = cy - 3, pulse = 0.5 + 0.5 * Math.sin(this.t * 3.2);
    g.fillStyle(this.tint(SND.gold), alpha * (0.22 + 0.18 * pulse)); g.fillCircle(mx, my, 8.4);
    g.lineStyle(1.2, this.tint(SND.goldHot), alpha * 0.9);
    for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU + this.t * 0.8; g.lineBetween(mx + Math.cos(q) * 3.8, my + Math.sin(q) * 3.8, mx + Math.cos(q) * (6 + pulse), my + Math.sin(q) * (6 + pulse)); }
    g.fillStyle(this.tint(SND.goldDeep), alpha); g.fillCircle(mx, my, 3.7); g.fillStyle(this.tint(SND.goldHot), alpha); g.fillCircle(mx - 0.4, my - 0.4, 2.4);
  }
}

/** The bag of gold on Sand's back: lumpy, tied at the neck, coins showing once it is full. */
export function goldBag(g: G, tint: SandColorFn, x: number, y: number, r: number, t: number, alpha: number): void {
  const bob = Math.sin(t * 3.4) * 0.05 * r, h = r * (0.96 + bob / r);
  g.fillStyle(tint(SND.goldDeep), alpha); g.fillEllipse(x, y + 1, r * 2.16, h * 2.1);
  g.fillStyle(tint(0xd99a24), alpha); g.fillEllipse(x, y, r * 1.96, h * 1.92);
  g.fillStyle(tint(SND.gold), alpha * 0.9); g.fillEllipse(x - r * 0.2, y - r * 0.12, r * 1.34, h * 1.3);
  g.fillStyle(tint(SND.goldHot), alpha * 0.75); g.fillEllipse(x - r * 0.38, y - r * 0.38, r * 0.5, r * 0.3);
  g.lineStyle(1.2, tint(SND.goldDeep), alpha * 0.7);
  for (const q of [-0.5, 0.05, 0.55]) g.lineBetween(x + r * q * 0.4, y - r * 0.8, x + r * q, y + r * 0.3);
  const ny = y - h * 0.98;
  if (r > 13) for (let i = 0; i < 3; i++) coin(g, tint, x - r * 0.3 + i * r * 0.3, ny - 3 - (i === 1 ? 3 : 0), r * 0.2, t * 1.4 + i, alpha);
  g.fillStyle(tint(0xd99a24), alpha); g.fillTriangle(x - r * 0.42, ny - r * 0.24, x + r * 0.42, ny - r * 0.24, x, ny + r * 0.28);
  g.fillStyle(tint(SND.scarf), alpha); g.fillEllipse(x, ny + r * 0.1, r * 0.72, Math.max(3, r * 0.24));
}

/** The god's favour: two wings of fire, feather by feather. */
export function phoenixWings(g: G, tint: SandColorFn, x: number, y: number, k: number, t: number, alpha: number, spread: boolean): void {
  const flap = Math.sin(t * (spread ? 9 : 3)) * (spread ? 0.3 : 0.1), open = (spread ? 0.15 : -0.3) + flap;
  for (const q of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const cols = [SND.expire, SND.flame, SND.flameHot], n = 7 - row;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), a = -open - 0.9 + u * 1.5, l = (52 - row * 13) * (1 - u * 0.42) * k * (1 + 0.05 * Math.sin(t * 13 + i * 2 + row));
        const bx = x + q * (10 + row * 1.5), by = y - 4 + u * 9, ex = bx + q * Math.cos(a) * l, ey = by + Math.sin(a) * l, w = 5.2 - row;
        g.fillStyle(tint(cols[row]), alpha * (0.85 + row * 0.05));
        g.fillPoints([P(bx, by - w * 0.6), P(bx + (ex - bx) * 0.6, by + (ey - by) * 0.6 - w), P(ex, ey), P(bx + (ex - bx) * 0.6, by + (ey - by) * 0.6 + w), P(bx, by + w * 0.6)], true);
      }
    }
    for (let i = 0; i < 4; i++) { const u = (t * 0.7 + i / 4) % 1; g.fillStyle(tint(SND.flameHot), alpha * (1 - u) * k); g.fillRect(x + q * (22 + jitter(i, q + 3) * 26), y - 12 + u * 30, 2.4, 2.4); }
  }
}
