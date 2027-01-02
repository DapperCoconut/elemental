import Phaser from 'phaser';
import { AUT, type AuthorityColorFn, drawZap, rot } from './AuthorityVisuals';

/**
 * Art for Authority's upgrades and mastery: arrests and the police vehicles, the kettle's barricades, live taser
 * wires, the searchlight and its strafing run, the Rap Sheet's stars and its officers, and Embolden's anger.
 */

type G = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;
export const RAGE = 0xff2a1e;
const RAGE_HOT = 0xffb08a;

const pt = (p: [number, number]): Phaser.Geom.Point => new Phaser.Geom.Point(p[0], p[1]);
function quad(g: G, x: number, y: number, ang: number, u0: number, u1: number, v0: number, v1: number): void {
  g.fillPoints([pt(rot(x, y, ang, u0, v0)), pt(rot(x, y, ang, u1, v0)), pt(rot(x, y, ang, u1, v1)), pt(rot(x, y, ang, u0, v1))], true);
}
/** A rounded box in a turned frame: `c` is how much is cut off the corners. */
function slab(g: G, x: number, y: number, ang: number, hl: number, hw: number, c: number): void {
  const p: [number, number][] = [[-hl + c, -hw], [hl - c, -hw], [hl, -hw + c], [hl, hw - c], [hl - c, hw], [-hl + c, hw], [-hl, hw - c], [-hl, -hw + c]];
  g.fillPoints(p.map(([u, v]) => pt(rot(x, y, ang, u, v))), true);
}

// ── Vehicles ─────────────────────────────────────────────────────────────────

export type VehicleKind = 'wagon' | 'car' | 'van';
/** Half length and half width, for the art and for whoever is run over. */
export const VEHICLE: Record<VehicleKind, [number, number]> = { wagon: [44, 20], car: [34, 15], van: [42, 20] };

/** A police vehicle from above. The paddy wagon is navy with a barred back, the squad car black and white, the SWAT van black armour. */
export function drawVehicle(gg: G, g: G, col: AuthorityColorFn, kind: VehicleKind, x: number, y: number, ang: number, t: number, a: number, fast: number): void {
  const [hl, hw] = VEHICLE[kind];
  gg.fillStyle(0x000000, 0.3 * a);
  slab(gg, x + 3, y + 8, ang, hl + 2, hw + 2, 7);
  if (fast > 0) for (let i = 0; i < 5; i++) {
    g.fillStyle(0xc8ccd4, 0.16 * a * fast);
    g.fillCircle(...rot(x, y, ang, -hl - 8 - i * 11 - (t * 60) % 9, (i % 2 ? 1 : -1) * (4 + i * 2)), 6 + i * 1.5);
  }
  g.fillStyle(0x0c0d10, a);
  for (const u of [-hl * 0.58, hl * 0.6]) for (const s of [-1, 1]) quad(g, ...rot(x, y, ang, u, s * hw), ang, -7, 7, -3, 3);
  const body = kind === 'wagon' ? AUT.navy : kind === 'car' ? 0x15171c : 0x22262e;
  const lit = kind === 'wagon' ? AUT.blue : kind === 'car' ? 0x2b2f38 : 0x3a414d;
  g.fillStyle(col(kind === 'wagon' ? AUT.navyDark : 0x08090b), a);
  slab(g, x, y, ang, hl, hw, 7);
  g.fillStyle(col(body), a);
  slab(g, x, y, ang, hl - 1.8, hw - 1.8, 6);
  g.fillStyle(col(lit), 0.9 * a);
  quad(g, x, y, ang, hl * 0.52, hl - 4, -hw + 5, hw - 5);
  if (kind === 'car') {
    // The white doors and roof.
    g.fillStyle(AUT.white, a);
    quad(g, x, y, ang, -hl * 0.36, hl * 0.3, -hw + 2, hw - 2);
  }
  // Windscreen and glint.
  g.fillStyle(0x86b6dc, 0.95 * a);
  quad(g, x, y, ang, hl * 0.28, hl * 0.5, -hw + 4, hw - 4);
  g.fillStyle(AUT.white, 0.5 * a);
  quad(g, x, y, ang, hl * 0.33, hl * 0.45, -hw + 6, -hw + 12);
  if (kind === 'wagon') {
    // The cage: a white panel, barred.
    g.fillStyle(AUT.white, a);
    quad(g, x, y, ang, -hl + 5, hl * 0.16, -hw + 4, hw - 4);
    g.fillStyle(0x3b4252, a);
    for (let i = 0; i < 6; i++) quad(g, x, y, ang, -hl + 9 + i * 6.6, -hl + 11 + i * 6.6, -hw + 7, hw - 7);
  } else if (kind === 'van') {
    g.fillStyle(0x0c0d10, a);
    quad(g, x, y, ang, -hl + 6, hl * 0.12, -hw + 5, hw - 5);
    g.fillStyle(0x4a5260, a);
    slab(g, ...rot(x, y, ang, -hl * 0.4, 0), ang, 8, 8, 3);
    // The ram on the nose.
    g.fillStyle(0x5d6674, a);
    quad(g, x, y, ang, hl - 2, hl + 3, -hw + 3, hw - 3);
  }
  // Lights: the bar on the roof, and the headlamps.
  const on = Math.floor(t * 9) % 2 === 0;
  const bar = kind === 'car' ? 0 : hl * 0.22;
  for (const s of [-1, 1]) {
    const c = (s > 0) === on ? AUT.red : AUT.siren;
    const [lx, ly] = rot(x, y, ang, bar, s * hw * 0.42);
    g.fillStyle(c, 0.22 * a);
    g.fillCircle(lx, ly, 17);
    g.fillStyle(c, a);
    quad(g, lx, ly, ang, -2.6, 2.6, -hw * 0.34, hw * 0.34);
    g.fillStyle(0xfff3c4, 0.14 * a);
    const [hx, hy] = rot(x, y, ang, hl, s * (hw - 5));
    g.fillPoints([pt([hx, hy]), pt(rot(hx, hy, ang, 60, s * 4 - 13)), pt(rot(hx, hy, ang, 60, s * 4 + 13))], true);
    g.fillStyle(0xfff3c4, a);
    g.fillCircle(hx, hy, 2.4);
  }
}

// ── Arrests ──────────────────────────────────────────────────────────────────

/** A pair of handcuffs, centred. */
export function drawCuffs(g: G, x: number, y: number, s: number, a: number, on = true): void {
  g.lineStyle(1.8 * s, on ? 0xe6ebf2 : 0x565e6c, a);
  g.strokeCircle(x - 4.2 * s, y, 3 * s);
  g.strokeCircle(x + 4.2 * s, y, 3 * s);
  g.lineBetween(x - 1.2 * s, y, x + 1.2 * s, y);
}

/** The snap of an arrest: a ring of blue and the cuffs dropping on. `k` 0…1. */
export function drawArrest(g: G, col: AuthorityColorFn, x: number, y: number, k: number): void {
  const a = 1 - k;
  g.lineStyle(3 * a + 0.5, col(AUT.blueLit), a);
  g.strokeCircle(x, y, 12 + 20 * Math.min(1, k * 2));
  drawCuffs(g, x, y - 20 - 8 * (1 - Math.min(1, k * 5)), 1.25, Math.min(1, a * 2));
}

// ── Kettling ─────────────────────────────────────────────────────────────────

/** Steel riot barricades in a ring. `k` is how far up they are. */
export function drawBarricades(g: G, gg: G, x: number, y: number, r: number, k: number, t: number): void {
  const n = Math.max(10, Math.round((r * TAU) / 44));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, next = ((i + 0.88) / n) * TAU, h = 19 * k;
    const x0 = x + Math.cos(a) * r, y0 = y + Math.sin(a) * r, x1 = x + Math.cos(next) * r, y1 = y + Math.sin(next) * r;
    gg.lineStyle(5, 0x000000, 0.28 * k);
    gg.lineBetween(x0 + 2, y0 + 3, x1 + 2, y1 + 3);
    g.lineStyle(1.4, 0x8f99a8, k);
    for (let b = 1; b < 5; b++) { const u = b / 5, bx = x0 + (x1 - x0) * u, by = y0 + (y1 - y0) * u; g.lineBetween(bx, by, bx, by - h); }
    g.lineStyle(3, 0x1b1f27, k);
    g.strokePoints([pt([x0, y0]), pt([x0, y0 - h]), pt([x1, y1 - h]), pt([x1, y1])], false);
    g.lineStyle(1.6, 0xd5dce6, k);
    g.strokePoints([pt([x0, y0]), pt([x0, y0 - h]), pt([x1, y1 - h]), pt([x1, y1])], false);
    if (i % 3 === 0) {
      // A lamp on every third.
      const c = (Math.floor(t * 5) + i) % 2 ? AUT.red : AUT.siren;
      g.fillStyle(c, 0.3 * k); g.fillCircle(x0, y0 - h - 2, 7);
      g.fillStyle(c, k); g.fillCircle(x0, y0 - h - 2, 2.6);
    }
  }
}

// ── Live Wire ────────────────────────────────────────────────────────────────

/** Current leaping from one body to another. */
export function drawArc(g: G, x0: number, y0: number, x1: number, y1: number, seed: number, a: number): void {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d, n = Math.max(4, Math.round(d / 16));
  const p: Phaser.Geom.Point[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, v = Math.sin(seed * 12.9 + i * 78.2 + Math.floor(seed * 9)) * 43758.5, o = i % n ? ((v - Math.floor(v)) - 0.5) * 20 : 0;
    p.push(new Phaser.Geom.Point(x0 + (x1 - x0) * u + nx * o, y0 + (y1 - y0) * u + ny * o));
  }
  for (const [w, c, al] of [[8, 0x4aa8ff, 0.25], [3.4, AUT.spark, 0.9], [1.3, AUT.sparkHot, 1]]) { g.lineStyle(w, c, al * a); g.strokePoints(p, false); }
}

/** A wire still hooked in and ready to be shocked again: a pulse runs down it. */
export function drawLiveWire(g: G, x0: number, y0: number, x1: number, y1: number, ready: boolean, t: number): void {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + 6;
  const at = (u: number): [number, number] => [(1 - u) ** 2 * x0 + 2 * u * (1 - u) * mx + u * u * x1, (1 - u) ** 2 * y0 + 2 * u * (1 - u) * my + u * u * y1];
  if (!ready) return;
  for (let i = 0; i < 3; i++) {
    const [x, y] = at((t * 1.8 + i / 3) % 1);
    g.fillStyle(0x4aa8ff, 0.35); g.fillCircle(x, y, 5);
    g.fillStyle(AUT.sparkHot, 1); g.fillCircle(x, y, 1.8);
  }
  drawZap(g, x1, y1, 15, t, 0.5);
}

// ── Air Support ──────────────────────────────────────────────────────────────

export function drawSearchlight(gg: G, sg: G, hx: number, hy: number, x: number, y: number, r: number, t: number, lit: boolean): void {
  sg.fillStyle(0xfff6d8, 0.07);
  sg.fillTriangle(hx, hy, x - r, y, x + r, y);
  sg.fillStyle(0xfff6d8, 0.06);
  sg.fillTriangle(hx, hy, x - r * 0.6, y, x + r * 0.6, y);
  gg.fillStyle(0xfff6d8, 0.15); gg.fillCircle(x, y, r);
  gg.fillStyle(0xfffbea, 0.13); gg.fillCircle(x, y, r * 0.72);
  gg.lineStyle(2, lit ? AUT.red : 0xfff6d8, lit ? 0.75 + 0.25 * Math.sin(t * 12) : 0.5);
  gg.strokeCircle(x, y, r);
  if (lit) for (let i = 0; i < 4; i++) {
    // Locked on: four brackets turning round whoever is in it.
    const a = t * 1.4 + (i * TAU) / 4;
    gg.lineStyle(4, AUT.red, 0.9);
    gg.beginPath(); gg.arc(x, y, r + 5, a, a + 0.5); gg.strokePath();
  }
}

/** One round of the strafing run striking the floor. */
export function drawStrafeHit(g: G, x: number, y: number, k: number, seed: number): void {
  const a = 1 - k;
  g.lineStyle(3 * a, 0xffe08a, 0.9 * a);
  g.lineBetween(x - 20, y - 150 * a, x, y);
  g.fillStyle(0xffb347, 0.6 * a); g.fillCircle(x, y, 7 + 15 * k);
  g.fillStyle(0xffffff, a); g.fillCircle(x, y, 6 * a);
  for (let i = 0; i < 5; i++) {
    const an = seed + i * 1.26, d = 8 + 22 * k;
    g.fillStyle(0x6b6358, a); g.fillCircle(x + Math.cos(an) * d, y + Math.sin(an) * d * 0.7 - 12 * Math.sin(k * Math.PI), 2.6);
  }
}

// ── Rap Sheet: the stars ─────────────────────────────────────────────────────

export function starPts(x: number, y: number, r: number): Phaser.Geom.Point[] {
  return Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.44 : r; return new Phaser.Geom.Point(x + Math.cos(a) * q, y + Math.sin(a) * q); });
}

/** The wanted level over a head. `cooling`: the heat is coming off, so the lit ones blink. */
export function drawStars(g: G, x: number, y: number, stars: number, cooling: boolean, pop: number, t: number): void {
  const a = cooling ? (Math.floor(t * 5) % 2 ? 1 : 0.3) : 1;
  for (let i = 0; i < 5; i++) {
    const on = i < stars, sx = x + (i - 2) * 12, r = 5.6 * (on && i === stars - 1 ? 1 + pop * 0.9 : 1);
    g.fillStyle(0x08090d, on ? 0.9 : 0.55); g.fillPoints(starPts(sx, y, r + 2), true);
    g.fillStyle(on ? 0xffd23a : 0x4a505c, on ? a : 0.6); g.fillPoints(starPts(sx, y, r), true);
  }
}

// ── Rap Sheet: the officers ──────────────────────────────────────────────────

export type CopKind = 'beat' | 'swat' | 'heavy' | 'heli';
export interface CopView {
  x: number; y: number; kind: CopKind; facing: number; seed: number; walkT: number; attack: number; hit: number; hpFrac: number;
  stunned: boolean; alpha: number; t: number;
}

const COP_R: Record<CopKind, number> = { beat: 13, swat: 14, heavy: 20, heli: 26 };
export const copRadius = (k: CopKind): number => COP_R[k];

/** An officer on foot: one round body, two ball hands, big eyes, and whatever he was issued. */
export function drawCop(gg: G, g: G, col: AuthorityColorFn, v: CopView): void {
  const { x, a, R } = { x: v.x, a: v.alpha, R: COP_R[v.kind] };
  const y = v.y + Math.sin(v.walkT * 9) * 1.1, f = v.facing, side = Math.cos(f) < 0 ? -1 : 1;
  gg.fillStyle(0x000000, 0.3 * a);
  gg.fillEllipse(x, v.y + R, R * 2.1, R * 0.62);
  const ball = (px: number, py: number, r: number, c: number, rim: number): void => {
    g.fillStyle(rim, a); g.fillCircle(px, py, r);
    g.fillStyle(c, a); g.fillCircle(px - r * 0.1, py - r * 0.12, r * 0.8);
  };
  const beat = v.kind === 'beat', heavy = v.kind === 'heavy';
  const rim = beat ? col(AUT.navyDark) : 0x08090b, main = beat ? col(0x3566c8) : heavy ? 0x39424f : 0x1c1f26, lit = beat ? col(AUT.blueLit) : heavy ? 0x5b6675 : 0x343a45;
  ball(x, y, R, main, rim);
  g.fillStyle(lit, 0.55 * a); g.fillEllipse(x - R * 0.28, y - R * 0.3, R * 0.9, R * 0.6);
  const lx = Math.cos(f) * 2.4, ly = Math.sin(f) * 1.8;
  if (beat) {
    // Tie and badge.
    g.fillStyle(rim, a); g.fillTriangle(x - 2, y + 4, x + 2, y + 4, x, y + 12);
    g.fillStyle(AUT.gold, a); g.fillPoints(starPts(x - 6.4, y + 6.4, 3.2), true);
  } else if (heavy) {
    // Slabs of plate, bolted on.
    g.fillStyle(0x12151a, a); g.fillRoundedRect(x - 14, y + 1, 28, 15, 4);
    g.fillStyle(0x6b7788, a); g.fillRoundedRect(x - 12.4, y + 2.4, 11.6, 11.6, 3); g.fillRoundedRect(x + 0.8, y + 2.4, 11.6, 11.6, 3);
    g.fillStyle(0xaab4c2, 0.7 * a); g.fillRect(x - 10.6, y + 3.6, 8, 1.6); g.fillRect(x + 2.6, y + 3.6, 8, 1.6);
    for (const s of [-1, 1]) { ball(x + s * 18, y + 1, 7.4, 0x4d5766, 0x0c0e12); g.fillStyle(0x8d99aa, 0.8 * a); g.fillEllipse(x + s * 18.4 - 1, y - 2, 7, 3); }
  } else {
    g.fillStyle(0x0b0c0f, a); g.fillRoundedRect(x - 8, y + 3, 16, 9, 3);
    g.fillStyle(0xe6ebf2, a); g.fillRect(x - 6, y + 6, 12, 2.2);
  }
  // The eyes (the heavy has one slit of glass instead).
  if (!heavy) for (const s of [-1, 1]) {
    if (v.kind === 'swat' && s < 0) { g.fillStyle(0x0b0c0f, a); g.fillRoundedRect(x - 9 + lx, y - 6.4 + ly, 18, 7.6, 3.6); }
    const ex = x + s * 4.3 + lx, ey = y - 2.8 + ly;
    g.fillStyle(0xffffff, a); g.fillCircle(ex, ey, 2.7);
    g.fillStyle(0x10131a, a); g.fillCircle(ex + Math.cos(f) * 1.1, ey + Math.sin(f) * 0.9, 1.35);
  }
  // Headgear.
  if (beat) {
    g.fillStyle(rim, a); g.fillEllipse(x + lx * 0.5, y - 11, 27, 12);
    g.fillStyle(col(AUT.navy), a); g.fillEllipse(x + lx * 0.5, y - 12.4, 24, 8.6);
    g.fillStyle(0x0a0b0e, a); g.fillEllipse(x + lx, y - 7.2, 20, 5);
    g.fillStyle(AUT.gold, a); g.fillCircle(x + lx, y - 10.8, 2.2);
  } else if (heavy) {
    g.fillStyle(0x0c0e12, a); g.fillEllipse(x + lx * 0.5, y - 9, 31, 25);
    g.fillStyle(0x4d5766, a); g.fillEllipse(x + lx * 0.5 - 0.6, y - 10.4, 28, 21);
    g.fillStyle(0x8d99aa, 0.6 * a); g.fillEllipse(x + lx * 0.5 - 6, y - 16, 11, 4.6);
    g.fillStyle(0x0a0b0e, a); g.fillRoundedRect(x - 11 + lx, y - 10 + ly, 22, 8, 3);
    g.fillStyle(0xff5a3a, a); g.fillRoundedRect(x - 9 + lx, y - 7.6 + ly, 18, 2.8, 1.4);
    g.fillStyle(0xffd8c0, a); g.fillRect(x - 3 + lx * 2, y - 7 + ly, 6, 1.4);
  } else {
    g.fillStyle(0x08090b, a); g.fillEllipse(x + lx * 0.4, y - 10, 29, 15);
    g.fillStyle(0x2b303a, a); g.fillEllipse(x + lx * 0.4 - 0.5, y - 11.4, 25.6, 11);
    g.fillStyle(0x79c0f4, a); g.fillRoundedRect(x - 8 + lx, y - 13 + ly * 0.5, 16, 4.4, 2.2);
    g.fillStyle(0xffffff, 0.7 * a); g.fillRect(x - 6 + lx, y - 12.2 + ly * 0.5, 5, 1.2);
  }
  // What he is holding, in both hands.
  const kick = v.attack > 0 ? v.attack * 3 : 0;
  const [hx, hy] = rot(x, y + R * 0.25, f, R + 2 - kick, 3 * side), [ox, oy] = rot(x, y + R * 0.25, f, R + (beat ? -2 : 9) - kick, (beat ? -9 : 2) * side);
  const len = beat ? 12 : heavy ? 27 : 22;
  g.fillStyle(0x08090b, a);
  if (heavy) {
    const spin = v.t * 30;
    quad(g, hx, hy, f, -8, 8, -6, 6);
    g.fillStyle(0x2f353f, a); quad(g, hx, hy, f, -6, 6, -4.4, 4.4);
    for (let i = 0; i < 3; i++) { const o = Math.sin(spin * (v.attack > 0 ? 1 : 0.1) + (i * TAU) / 3) * 3.4; g.fillStyle(i % 2 ? 0x8d99aa : 0x5b6675, a); quad(g, hx, hy, f, 8, len, o - 1.3, o + 1.3); }
    g.fillStyle(0xc9a43a, a); for (let i = 0; i < 4; i++) g.fillCircle(...rot(hx, hy, f, -6 - i * 2.4, (6 + i * 2.6) * side), 1.8);
  } else {
    quad(g, hx, hy, f, -4, len, -2.3, 2.3);
    g.fillStyle(0x4a515d, a); quad(g, hx, hy, f, -2, len - 3, -2, -0.6);
    if (!beat) { g.fillStyle(0x08090b, a); quad(g, hx, hy, f, 3, 7, 0, 7 * side); }
  }
  if (v.attack > 0.55) {
    const [mx, my] = rot(hx, hy, f, len + 4, 0);
    g.fillStyle(0xffc95a, a); g.fillCircle(mx, my, heavy ? 7 : 4.6);
    g.fillStyle(0xffffff, a); g.fillCircle(mx, my, heavy ? 3.4 : 2.2);
  }
  ball(hx, hy, heavy ? 5.6 : 4, beat ? 0x2a2e38 : heavy ? 0x4d5766 : 0x2b303a, 0x08090b);
  ball(ox, oy, heavy ? 5.6 : 4, beat ? 0x2a2e38 : heavy ? 0x4d5766 : 0x2b303a, 0x08090b);
  finish(g, v, R);
}

/** Stun, hit flash and health bar, shared with the helicopter. */
export function finish(g: G, v: Pick<CopView, 'x' | 'y' | 't' | 'hit' | 'hpFrac' | 'stunned' | 'alpha'>, R: number): void {
  if (v.stunned) drawZap(g, v.x, v.y, R, v.t, 0.8 * v.alpha);
  if (v.hit > 0) { g.fillStyle(0xffffff, 0.5 * v.hit * v.alpha); g.fillCircle(v.x, v.y, R); }
  if (v.hpFrac < 1 && v.alpha > 0.9) {
    g.fillStyle(0x000000, 0.6); g.fillRect(v.x - 13, v.y - R - 15, 26, 3.4);
    g.fillStyle(0x5b9bff, 1); g.fillRect(v.x - 13, v.y - R - 15, 26 * Math.max(0, v.hpFrac), 3.4);
  }
}

// ── Embolden ─────────────────────────────────────────────────────────────────

/** The blow on the shield: red energy rolling out over the floor. `k` 0…1. */
export function drawEmbolden(gg: G, g: G, x: number, y: number, r: number, k: number, seed: number): void {
  const e = 1 - (1 - k) ** 2.4, a = 1 - k, n = 40;
  gg.fillStyle(RAGE, 0.16 * a); gg.fillCircle(x, y, r * e);
  for (let w = 0; w < 3; w++) {
    const q = Math.max(0, e - w * 0.17), p: Phaser.Geom.Point[] = [];
    for (let i = 0; i < n; i++) { const an = (i / n) * TAU, j = 1 + 0.05 * Math.sin(i * 5.3 + seed + w) + (i % 2 ? 0.035 : -0.035); p.push(new Phaser.Geom.Point(x + Math.cos(an) * r * q * j, y + Math.sin(an) * r * q * j)); }
    g.lineStyle((7 - w * 2) * a, w ? RAGE : RAGE_HOT, (1 - w * 0.25) * a); g.strokePoints(p, true);
  }
  // Cracks of light thrown off the shield.
  for (let i = 0; i < 12; i++) {
    const an = seed + (i * TAU) / 12, r0 = r * e * 0.55, r1 = r * Math.min(1, e * 1.05);
    g.lineStyle(3.4 * a, i % 2 ? RAGE : RAGE_HOT, 0.8 * a);
    g.strokePoints([pt([x + Math.cos(an) * r0, y + Math.sin(an) * r0]), pt([x + Math.cos(an + 0.06) * (r0 + r1) / 2, y + Math.sin(an + 0.06) * (r0 + r1) / 2]), pt([x + Math.cos(an - 0.02) * r1, y + Math.sin(an - 0.02) * r1])], false);
  }
}

/** Somebody angry: a red haze at the feet, steam off the head, and the vein. */
export function drawAngry(gg: G, g: G, x: number, y: number, r: number, t: number, a: number): void {
  const p = 0.75 + 0.25 * Math.sin(t * 14);
  gg.fillStyle(RAGE, 0.2 * p * a); gg.fillEllipse(x, y + r * 0.8, r * 3, r * 1.3);
  gg.lineStyle(2, RAGE, 0.8 * p * a); gg.strokeEllipse(x, y + r * 0.8, r * 2.6, r * 1.05);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    const k = (t * 1.6 + i / 2 + (s > 0 ? 0.25 : 0)) % 1;
    g.fillStyle(0xffe2d8, 0.55 * (1 - k) * a); g.fillCircle(x + s * (r * 0.7 + k * 10), y - r * 0.9 - k * 13, 2 + 3 * k);
  }
  // The anger mark: four little corners turned in on each other.
  const mx = x + r * 0.85, my = y - r * 1.15, z = 1 + 0.18 * Math.sin(t * 14);
  for (let i = 0; i < 4; i++) {
    const an = (i * Math.PI) / 2, [cx, cy] = rot(mx, my, an, 1.8 * z, 1.8 * z);
    g.lineStyle(2.4, RAGE, a);
    g.strokePoints([pt(rot(cx, cy, an, 4.6 * z, 0)), pt([cx, cy]), pt(rot(cx, cy, an, 0, 4.6 * z))], false);
  }
}
