import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Laser — a gunmetal sniper with a red visor, circuit traces pulsing across the plating, a scope
 * on the crown and emitter lenses in the palms. Everything the kit casts is drawn here: the aiming
 * line, the beams (Refraction and Molecular Splicer), the laser field, the railgun, the tripwire,
 * the mark it leaves and the photon blink.
 */

export type LaserColorFn = ColorFn;

export const LZ = {
  red: 0xff2a4a,
  redLit: 0xff7a8a,
  redDeep: 0x8a0a1c,
  core: 0xfff0f2,
  metal: 0x2b3038,
  metalLit: 0x59626f,
  metalDark: 0x171a1f,
  steel: 0x9aa4b2,
  glass: 0x9fe8ff,
  visor: 0x0b0d10,
};

const LASER_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.6, color: LZ.red, alpha: 0.3 },
    { r: 6.1, color: LZ.metalDark, alpha: 1 },
    { r: 4.7, color: LZ.metal, alpha: 1, ox: -0.5, oy: -0.5 },
    // The emitter lens in the palm — a lit centre on purpose: it is a light source.
    { r: 2, color: LZ.red, alpha: 1 },
    { r: 0.9, color: LZ.core, alpha: 1 },
  ],
  eyeWhite: 0xffc4cc,
  eyePupil: LZ.red,
  squash: { div: 16, x: 0.3, y: 0.18 },
};

function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

// ── The sniper ──────────────────────────────────────────────────────────────

export class LaserAvatar extends BaseAvatar {
  /** 0…1 flare on a shot. Decays on its own. */
  flare = 0;

  constructor(scene: Phaser.Scene, tint: LaserColorFn, depth = 6) {
    super(scene, tint, depth, LASER_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 320);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? LZ.redLit : LZ.red), on ? 0.5 : 0.3));
  }

  private pulse(): number { return 0.5 + 0.5 * Math.sin(this.t * 4.2); }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    const p = this.pulse();
    const hot = 0.12 + 0.1 * p + 0.25 * this.flare;
    g.fillStyle(col(LZ.red), hot * a);
    g.fillCircle(x, y, 28 + 3 * p);
    g.fillStyle(col(LZ.metalDark), 0.4 * a);
    g.fillEllipse(x, y + 20, 36, 9);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    const p = this.pulse();
    // Gunmetal plating over the whole body: a dark rim, a lit upper plate.
    g.fillStyle(col(LZ.metalDark), alpha);
    g.fillCircle(x, y, 17.5);
    g.fillStyle(col(LZ.metal), alpha);
    g.fillCircle(x - 0.6, y - 0.8, 16);
    g.fillStyle(col(LZ.metalLit), 0.55 * alpha);
    g.beginPath();
    g.arc(x - 1, y - 1, 14.5, Math.PI * 1.1, Math.PI * 1.75);
    g.lineTo(x - 1, y - 1);
    g.closePath();
    g.fillPath();
    // Plate seams.
    g.lineStyle(1, col(LZ.metalDark), 0.9 * alpha);
    g.lineBetween(x - 15, y + 4, x + 15, y + 4);
    g.lineBetween(x, y + 4, x, y + 16);
    // Circuit traces on the lower plates, with a pulse running along them.
    g.lineStyle(1.1, col(LZ.redDeep), 0.9 * alpha);
    const traces: number[][] = [
      [-12, 7, -6, 7, -4, 11, -4, 14],
      [12, 7, 7, 7, 4, 10, 4, 14],
      [-9, 12, -7, 14],
    ];
    for (const tr of traces) {
      g.beginPath();
      g.moveTo(x + tr[0], y + tr[1]);
      for (let i = 2; i < tr.length; i += 2) g.lineTo(x + tr[i], y + tr[i + 1]);
      g.strokePath();
    }
    for (let k = 0; k < 2; k++) {
      const tr = traces[k];
      const u = (t * 0.9 + k * 0.5) % 1;
      const n = tr.length / 2 - 1;
      const seg = Math.min(n - 1, Math.floor(u * n));
      const f = u * n - seg;
      const px = tr[seg * 2] + (tr[seg * 2 + 2] - tr[seg * 2]) * f;
      const py = tr[seg * 2 + 1] + (tr[seg * 2 + 3] - tr[seg * 2 + 1]) * f;
      g.fillStyle(col(LZ.redLit), (0.6 + 0.4 * p) * alpha);
      g.fillCircle(x + px, y + py, 1.3);
    }
    // The visor: a black band across the eyes with a red light bar under the glass.
    g.fillStyle(col(LZ.visor), alpha);
    g.fillRoundedRect(x - 15, y - 9.5, 30, 10, 4);
    g.fillStyle(col(LZ.red), (0.45 + 0.35 * p + 0.2 * this.flare) * alpha);
    g.fillRoundedRect(x - 13.5, y - 5.6, 27, 2.6, 1.2);
    g.lineStyle(1, col(LZ.steel), 0.6 * alpha);
    g.strokeRoundedRect(x - 15, y - 9.5, 30, 10, 4);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    // A scope fixed to the crown, its lens pointing along the aim.
    const sx = x + 8;
    const sy = y - 19;
    const ca = Math.cos(this.facing);
    const sa = Math.sin(this.facing);
    g.fillStyle(col(LZ.metalDark), alpha);
    g.fillRect(sx - 2, sy + 1, 4, 4);
    g.lineStyle(5, col(LZ.metal), alpha);
    g.lineBetween(sx - ca * 6, sy - sa * 6, sx + ca * 7, sy + sa * 7);
    g.lineStyle(2, col(LZ.metalLit), alpha);
    g.lineBetween(sx - ca * 5, sy - sa * 5 - 1, sx + ca * 5, sy + sa * 5 - 1);
    g.fillStyle(col(LZ.red), alpha);
    g.fillCircle(sx + ca * 7.5, sy + sa * 7.5, 2.2);
    // An antenna on the other side with a blinking tip.
    g.lineStyle(1.2, col(LZ.steel), alpha);
    g.lineBetween(x - 9, y - 15, x - 12, y - 25);
    const blink = (t % 1.4) < 0.18 ? 1 : 0.25;
    g.fillStyle(col(LZ.redLit), blink * alpha);
    g.fillCircle(x - 12, y - 25.5, 1.8);
    // A thin red pulse ring through the plating, rising and fading.
    const u = (t * 0.7) % 1;
    g.lineStyle(1, col(LZ.red), (1 - u) * 0.45 * alpha);
    g.strokeCircle(x, y, 18 + u * 9);
  }
}

// ── Beams ───────────────────────────────────────────────────────────────────

/** `power`: how many pulsers (Click+) have charged it by then. */
export interface BeamSeg { x0: number; y0: number; x1: number; y1: number; refl: number; power?: number }

/**
 * A fired beam, fading over `k` 0…1. Later segments (more reflections) are drawn thicker and
 * whiter so the scaling reads. `cold` draws segments before the first reflection as a dim thread
 * (Molecular Splice does no damage there).
 */
export function drawBeam(
  g: Phaser.GameObjects.Graphics, col: LaserColorFn, segs: BeamSeg[], k: number, heavy: boolean, cold: boolean,
): void {
  const fade = 1 - k;
  if (fade <= 0) return;
  for (const s of segs) {
    const pow = Math.min(4, s.refl);
    if (cold && s.refl === 0) {
      g.lineStyle(heavy ? 3 : 2, col(LZ.redDeep), 0.6 * fade);
      g.lineBetween(s.x0, s.y0, s.x1, s.y1);
      continue;
    }
    const w = (heavy ? 9 : 4) + pow * (heavy ? 3 : 1.4) + (s.power ?? 0) * 6;
    g.lineStyle(w * 2.2, col(LZ.red), 0.22 * fade);
    g.lineBetween(s.x0, s.y0, s.x1, s.y1);
    g.lineStyle(w, col(LZ.red), 0.85 * fade);
    g.lineBetween(s.x0, s.y0, s.x1, s.y1);
    g.lineStyle(Math.max(1, w * 0.35), col(LZ.core), fade);
    g.lineBetween(s.x0, s.y0, s.x1, s.y1);
  }
  // Starbursts where it reflected.
  for (let i = 1; i < segs.length; i++) {
    const s = segs[i];
    const r = (heavy ? 12 : 7) + Math.min(4, s.refl) * 1.5;
    g.fillStyle(col(LZ.core), 0.9 * fade);
    g.fillCircle(s.x0, s.y0, r * 0.45 * (0.6 + fade * 0.4));
    g.lineStyle(1.5, col(LZ.redLit), fade);
    for (let j = 0; j < 4; j++) {
      const a = j * Math.PI / 4 + k;
      g.lineBetween(s.x0 - Math.cos(a) * r, s.y0 - Math.sin(a) * r, s.x0 + Math.cos(a) * r, s.y0 + Math.sin(a) * r);
    }
  }
}

/** The aiming line: a dotted thread along the whole path, a bead at each bounce. */
export function drawAimLine(g: Phaser.GameObjects.Graphics, col: LaserColorFn, segs: BeamSeg[], t: number, ready: boolean): void {
  const a = ready ? 0.7 : 0.25;
  const dash = 9;
  const gap = 7;
  let phase = (t * 40) % (dash + gap);
  for (const s of segs) {
    const len = Math.hypot(s.x1 - s.x0, s.y1 - s.y0);
    if (len < 1) continue;
    const ux = (s.x1 - s.x0) / len;
    const uy = (s.y1 - s.y0) / len;
    g.lineStyle(1 + Math.min(4, s.refl) * 0.5 + (s.power ?? 0) * 2, col(s.refl > 0 ? LZ.redLit : LZ.red), a * (1 - Math.min(0.4, s.refl * 0.08)));
    for (let d = -phase; d < len; d += dash + gap) {
      const d0 = Math.max(0, d);
      const d1 = Math.min(len, d + dash);
      if (d1 <= d0) continue;
      g.lineBetween(s.x0 + ux * d0, s.y0 + uy * d0, s.x0 + ux * d1, s.y0 + uy * d1);
    }
    phase = (phase + len) % (dash + gap);
  }
  for (let i = 1; i < segs.length; i++) {
    g.fillStyle(col(LZ.core), a);
    g.fillCircle(segs[i].x0, segs[i].y0, 2.5);
  }
}

// ── Field pieces ────────────────────────────────────────────────────────────

/**
 * Laser Field: a ring of emitter nodes with beams strung between them — a circle *made of lasers*,
 * an inner star of crossing chords turning the other way, and a faint red haze where it burns.
 */
export function drawLaserField(
  g: Phaser.GameObjects.Graphics, col: LaserColorFn, x: number, y: number, r: number, t: number, seed: number,
  fade: number, flash: number,
): void {
  if (fade <= 0) return;
  g.fillStyle(col(LZ.red), (0.07 + 0.05 * Math.sin(t * 5 + seed) + 0.12 * flash) * fade);
  g.fillCircle(x, y, r);
  const N = 9;
  const spin = t * 0.6 + seed;
  const node = (i: number, rr: number, rot: number): [number, number] => {
    const a = rot + i / N * TAU;
    return [x + Math.cos(a) * rr, y + Math.sin(a) * rr];
  };
  // The rim: beam segments node to node, a glow under a hot core.
  for (let i = 0; i < N; i++) {
    const [ax, ay] = node(i, r, spin);
    const [bx, by] = node(i + 1, r, spin);
    const buzz = 0.75 + 0.25 * Math.sin(t * 22 + i * 1.7 + seed);
    g.lineStyle(6, col(LZ.red), 0.25 * fade * buzz);
    g.lineBetween(ax, ay, bx, by);
    g.lineStyle(2.2, col(LZ.red), (0.85 + 0.15 * flash) * fade * buzz);
    g.lineBetween(ax, ay, bx, by);
    g.lineStyle(1, col(LZ.core), (0.7 + 0.3 * flash) * fade);
    g.lineBetween(ax, ay, bx, by);
  }
  // The inner star: every fourth node, turning against the rim.
  g.lineStyle(1, col(LZ.redLit), (0.32 + 0.4 * flash) * fade);
  for (let i = 0; i < N; i++) {
    const [ax, ay] = node(i, r * 0.96, -spin * 0.7);
    const [bx, by] = node(i + 4, r * 0.96, -spin * 0.7);
    g.lineBetween(ax, ay, bx, by);
  }
  // Emitter nodes: small metal studs with a red lens.
  for (let i = 0; i < N; i++) {
    const [nx, ny] = node(i, r, spin);
    g.fillStyle(col(LZ.metalDark), fade);
    g.fillCircle(nx, ny, 4.2);
    g.fillStyle(col(LZ.metal), fade);
    g.fillCircle(nx - 0.4, ny - 0.4, 3.2);
    g.fillStyle(col(LZ.red), (0.7 + 0.3 * Math.sin(t * 7 + i)) * fade);
    g.fillCircle(nx, ny, 1.6 + flash);
  }
}

/**
 * Molecular Splicer's railgun, worn over the shoulder and swung round with the beam: a finned power cell
 * sticking out behind, a breech with a gauge, two long rails with coil rings between them, and a
 * shrouded muzzle at `len` along `ang`. Big on purpose: it is the ultimate, and it is drawn over the rig.
 */
export function drawRailgun(
  g: Phaser.GameObjects.Graphics, col: LaserColorFn, x: number, y: number, ang: number, len: number, t: number,
  rise: number, alpha: number,
): void {
  const a = alpha * Math.max(0, rise);
  if (a <= 0) return;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const pt = (along: number, side: number): { x: number; y: number } => ({ x: x + ca * along - sa * side, y: y + sa * along + ca * side });
  const box = (a0: number, a1: number, s0: number, s1: number, fill: number, edge: number | null = LZ.metalDark): void => {
    const c = [pt(a0, s0), pt(a1, s0), pt(a1, s1), pt(a0, s1)];
    g.fillStyle(col(fill), a);
    g.fillPoints(c, true);
    if (edge !== null) { g.lineStyle(1.2, col(edge), a); g.strokePoints(c, true); }
  };
  const L = len * (0.5 + 0.5 * rise);
  const kick = 2 * Math.sin(t * 38) * rise;
  // The power cell behind, with cooling fins and a hot core showing between them.
  box(-40, -14, -9, 9, LZ.metalDark, LZ.metalLit);
  for (let i = 0; i < 4; i++) {
    const hot = 0.5 + 0.5 * Math.sin(t * 14 - i * 1.4);
    const p = pt(-36 + i * 6, -7);
    const q = pt(-36 + i * 6, 7);
    g.lineStyle(3, col(hot > 0.5 ? LZ.redLit : LZ.red), a);
    g.lineBetween(p.x, p.y, q.x, q.y);
  }
  for (const s of [-1, 1]) box(-37, -18, s * 9, s * 13, LZ.metal);
  // The rails, a charged gap between them.
  const g0 = pt(8, 0);
  const g1 = pt(L, 0);
  g.lineStyle(9, col(LZ.redDeep), a);
  g.lineBetween(g0.x, g0.y, g1.x, g1.y);
  g.lineStyle(4, col(LZ.red), (0.75 + 0.25 * Math.sin(t * 30)) * a);
  g.lineBetween(g0.x, g0.y, g1.x, g1.y);
  g.lineStyle(1.5, col(LZ.core), a);
  g.lineBetween(g0.x, g0.y, g1.x, g1.y);
  for (const s of [-1, 1]) {
    box(6, L, s * 5, s * 11, LZ.metal);
    const p = pt(8, s * 9.5);
    const q = pt(L - 2, s * 9.5);
    g.lineStyle(1.5, col(s < 0 ? LZ.steel : LZ.metalLit), a);
    g.lineBetween(p.x, p.y, q.x, q.y);
  }
  // Coil rings across the rails, a pulse running up them to the muzzle.
  for (let i = 0; i < 5; i++) {
    const at = 16 + i * (L - 30) / 4;
    const hot = Math.max(0, 1 - Math.abs(((t * 2.6) % 1) * 5 - i));
    box(at - 2.5, at + 2.5, -13.5, 13.5, LZ.metalLit);
    const p = pt(at, -11);
    const q = pt(at, 11);
    g.lineStyle(2, col(hot > 0.2 ? LZ.core : LZ.red), a);
    g.lineBetween(p.x, p.y, q.x, q.y);
  }
  // The breech over the shoulder, with a round gauge.
  box(-16, 10, -14, 14, LZ.metal, LZ.steel);
  box(-13, 7, -11, -5, LZ.metalLit, null);
  const d = pt(-3, 2);
  g.fillStyle(col(LZ.visor), a);
  g.fillCircle(d.x, d.y, 6);
  g.lineStyle(2, col(LZ.red), a);
  g.beginPath();
  g.arc(d.x, d.y, 4.2, t * 6, t * 6 + 4.2);
  g.strokePath();
  // The muzzle shroud and its glow.
  box(L - 8, L + kick, -16, -4, LZ.metalDark, LZ.steel);
  box(L - 8, L + kick, 4, 16, LZ.metalDark, LZ.steel);
  const m = pt(L + 2, 0);
  g.fillStyle(col(LZ.red), 0.4 * a);
  g.fillCircle(m.x, m.y, 17 + 3 * Math.sin(t * 25));
  g.fillStyle(col(LZ.core), a);
  g.fillCircle(m.x, m.y, 6.5);
}

/** Molecular Splicer's beam: huge, flickering, sparks shearing off where it meets the wall. */
export function drawSplicerBeam(g: Phaser.GameObjects.Graphics, col: LaserColorFn, segs: BeamSeg[], t: number, rise: number): void {
  if (!segs.length || rise <= 0) return;
  const flick = 0.85 + 0.15 * Math.sin(t * 40);
  for (const s of segs) {
    const pow = Math.min(4, s.refl);
    const w = (18 + pow * 4) * (0.4 + 0.6 * rise) * flick;
    g.lineStyle(w * 2.4, col(LZ.redDeep), 0.18 * rise);
    g.lineBetween(s.x0, s.y0, s.x1, s.y1);
    g.lineStyle(w * 1.5, col(LZ.red), 0.35 * rise);
    g.lineBetween(s.x0, s.y0, s.x1, s.y1);
    g.lineStyle(w, col(LZ.red), 0.9 * rise);
    g.lineBetween(s.x0, s.y0, s.x1, s.y1);
    g.lineStyle(w * 0.4, col(LZ.core), rise);
    g.lineBetween(s.x0, s.y0, s.x1, s.y1);
  }
  // Sparks shearing off the end.
  const e = segs[segs.length - 1];
  const back = Math.atan2(e.y0 - e.y1, e.x0 - e.x1);
  for (let i = 0; i < 7; i++) {
    const u = (t * 5 + i * 0.37) % 1;
    const a = back + Math.sin(i * 12.9 + Math.floor(t * 5 + i * 0.37) * 3.1) * 1.3;
    const d0 = 6 + u * 40;
    g.lineStyle(2, col(i % 2 ? LZ.core : LZ.redLit), (1 - u) * rise);
    g.lineBetween(e.x1 + Math.cos(a) * d0, e.y1 + Math.sin(a) * d0, e.x1 + Math.cos(a) * (d0 + 8), e.y1 + Math.sin(a) * (d0 + 8));
  }
  g.fillStyle(col(LZ.core), 0.9 * rise);
  g.fillCircle(e.x1, e.y1, 10 * flick);
}

/** The tripwire: an emitter on one wall, a thin buzzing beam across to the other, a receiver. */
export function drawTripwire(
  g: Phaser.GameObjects.Graphics, col: LaserColorFn, ax: number, ay: number, bx: number, by: number,
  t: number, fade: number, flash: number,
): void {
  const flick = 0.75 + 0.25 * Math.sin(t * 31);
  g.lineStyle(5, col(LZ.red), 0.12 * fade * flick);
  g.lineBetween(ax, ay, bx, by);
  g.lineStyle(1.6 + flash * 2, col(LZ.red), (0.7 + flash * 0.3) * fade * flick);
  g.lineBetween(ax, ay, bx, by);
  g.lineStyle(0.8, col(LZ.core), 0.6 * fade);
  g.lineBetween(ax, ay, bx, by);
  for (const [x, y] of [[ax, ay], [bx, by]]) {
    g.fillStyle(col(LZ.metalDark), fade);
    g.fillRect(x - 5, y - 5, 10, 10);
    g.fillStyle(col(LZ.metal), fade);
    g.fillRect(x - 4, y - 4, 8, 8);
    g.fillStyle(col(LZ.red), fade);
    g.fillCircle(x, y, 2.2);
  }
}

/** A target reticle over a marked body. */
export function drawMark(g: Phaser.GameObjects.Graphics, col: LaserColorFn, x: number, y: number, r: number, t: number, fade: number): void {
  const rr = r + 7 + Math.sin(t * 6) * 1.5;
  g.lineStyle(1.5, col(LZ.red), 0.85 * fade);
  g.strokeCircle(x, y, rr);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + t * 0.8;
    g.lineBetween(x + Math.cos(a) * (rr - 4), y + Math.sin(a) * (rr - 4), x + Math.cos(a) * (rr + 6), y + Math.sin(a) * (rr + 6));
  }
  g.fillStyle(col(LZ.red), 0.9 * fade);
  g.fillCircle(x, y - r - 16, 2);
}

/** The photon blink: a streak of light along the path and a fading silhouette at the start. */
export function drawPhoton(g: Phaser.GameObjects.Graphics, col: LaserColorFn, pts: { x: number; y: number }[], k: number, seed: number): void {
  const fade = 1 - k;
  if (fade <= 0 || pts.length < 2) return;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    g.lineStyle(14 * fade, col(LZ.red), 0.25 * fade);
    g.lineBetween(p0.x, p0.y, p1.x, p1.y);
    g.lineStyle(3 * fade + 1, col(LZ.core), 0.8 * fade);
    g.lineBetween(p0.x, p0.y, p1.x, p1.y);
  }
  const s = pts[0];
  g.lineStyle(1.5, col(LZ.redLit), 0.7 * fade);
  g.strokeCircle(s.x, s.y, 17 + 10 * k);
  for (let i = 0; i < 8; i++) {
    const a = rnd(seed, i) * TAU;
    const d = 8 + 26 * k * rnd(seed, i + 9);
    g.fillStyle(col(LZ.core), fade);
    g.fillCircle(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, 1.4);
  }
}

/** A tripwire emitter shot flying to its wall (drawn as a quick bolt). */
export function drawEmitterShot(g: Phaser.GameObjects.Graphics, col: LaserColorFn, x0: number, y0: number, x1: number, y1: number, k: number): void {
  const fade = 1 - k;
  g.lineStyle(2, col(LZ.redLit), 0.6 * fade);
  g.lineBetween(x0, y0, x1, y1);
}
