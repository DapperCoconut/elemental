import Phaser from 'phaser';
import type { Pt } from '../IslesTypes';
import type { SinId } from './Runes';

type G = Phaser.GameObjects.Graphics;

export type WormSkin = SinId | 'envy-white';
interface Coat { back: number; body: number; lit: number; edge: number; eye: number; pupil: number; glow: number }
const COATS: Record<WormSkin, Coat> = {
  wrath: { back: 0x2a1210, body: 0x5a1e16, lit: 0xa83a1e, edge: 0x140605, eye: 0xffe060, pupil: 0x3a0a00, glow: 0xff5a1a },
  sloth: { back: 0x6a90aa, body: 0x9cc4d8, lit: 0xe4f6ff, edge: 0x34566c, eye: 0xf4fcff, pupil: 0x2a4a60, glow: 0xc8f0ff },
  envy: { back: 0x0c0c12, body: 0x1e1e28, lit: 0x44445a, edge: 0x000000, eye: 0x7af0a8, pupil: 0x06140c, glow: 0x7af0a8 },
  'envy-white': { back: 0xc4c4d0, body: 0xececf4, lit: 0xffffff, edge: 0x4a4a5a, eye: 0x7af0a8, pupil: 0x06140c, glow: 0x7af0a8 },
  greed: { back: 0x9a6a10, body: 0xd8a024, lit: 0xffe88a, edge: 0x4a2e04, eye: 0xffffff, pupil: 0x8a1a1a, glow: 0xffd84a },
  lust: { back: 0x34283e, body: 0x6a5a7a, lit: 0xc8b8d8, edge: 0x140c1a, eye: 0xff4fc0, pupil: 0xffffff, glow: 0xff4fc0 },
  pride: { back: 0x3a1a6a, body: 0x6a34b0, lit: 0xb88af0, edge: 0x1a0834, eye: 0xffe8a0, pupil: 0x2a0a4a, glow: 0xffd24a },
  gluttony: { back: 0x4a5a1a, body: 0x86a032, lit: 0xc8dc6a, edge: 0x242c08, eye: 0xf8f4c8, pupil: 0x2a2a08, glow: 0x9ae03a },
};
export const coat = (s: WormSkin): Coat => COATS[s];

export interface WormPose {
  pts: Pt[];
  size: number;
  /** Which way the head looks. */
  ang: number;
  /** 0 shut to 1 wide. */
  gape: number;
  /** Flash of a blow landing, 0–1. */
  hit: number;
  /** Wrath's temper, Greed's fortune, Gluttony's belly: 0–1. */
  fury: number;
  /** In the water rather than over the deck. */
  wet: boolean;
  /** 0 below the sea to 1 fully up. */
  up: number;
  asleep?: boolean;
  shielded?: boolean;
}

/** How thick the body is at part `k` of its length: a neck, a heavy middle and a tail that runs to a point. */
const girth = (skin: WormSkin, k: number): number => (skin === 'gluttony' ? 0.75 + 0.6 * Math.sin(Math.min(1, k * 1.25) * Math.PI) : 0.8 + 0.28 * Math.sin(k * Math.PI * 0.9)) * (k > 0.7 ? 1 - ((k - 0.7) / 0.3) * 0.78 : 1);

export function drawWorm(g: G, skin: WormSkin, w: WormPose, t: number): void {
  if (w.up <= 0.02) return;
  const C = COATS[skin], n = w.pts.length, a = w.up;
  const mid = (c: number): number => (w.hit > 0 ? Phaser.Display.Color.GetColor(...lerp3(c, 0xffffff, w.hit * 0.6)) : c);
  // Its shadow: under it on the deck, or a dark mass in the water with foam along both flanks.
  for (let i = n - 1; i >= 0; i--) {
    const p = w.pts[i], r = w.size * girth(skin, i / n);
    g.fillStyle(0x000000, (w.wet ? 0.16 : 0.26) * a); g.fillEllipse(p.x + (w.wet ? 0 : 6), p.y + (w.wet ? 4 : 12), r * 2.3, r * 2);
    if (w.wet && i % 2 === 0) { g.fillStyle(0xffffff, 0.16 * a); g.fillEllipse(p.x + Math.sin(t * 3 + i) * 4, p.y + r * 0.9, r * 2.6, 7); }
  }
  for (let i = n - 1; i > 0; i--) {
    const p = w.pts[i], q = w.pts[i - 1], r = w.size * girth(skin, i / n), d = Math.atan2(q.y - p.y, q.x - p.x), nx = -Math.sin(d), ny = Math.cos(d);
    g.fillStyle(C.edge, a); g.fillCircle(p.x, p.y, r + 2.5);
    g.fillStyle(mid(i % 2 ? C.body : C.back), a); g.fillCircle(p.x, p.y, r);
    g.fillStyle(mid(C.lit), 0.4 * a); g.fillEllipse(p.x - r * 0.25, p.y - r * 0.35, r * 0.9, r * 0.55);
    segment(g, skin, p, r, d, nx, ny, i, n, w, t, a);
  }
  head(g, skin, C, w, t, a, mid);
}

function segment(g: G, skin: WormSkin, p: Pt, r: number, d: number, nx: number, ny: number, i: number, n: number, w: WormPose, t: number, a: number): void {
  const C = COATS[skin], tail = i > n * 0.82;
  if (skin === 'wrath') {
    // Crust split by heat: the seams brighten and widen as it is hurt, and every other ring carries a spine.
    const heat = 0.35 + 0.65 * w.fury, beat = 0.75 + 0.25 * Math.sin(t * (5 + w.fury * 9) - i * 0.6);
    g.lineStyle(2 + 2.5 * w.fury, C.glow, heat * beat * a); g.lineBetween(p.x + nx * r * 0.85, p.y + ny * r * 0.85, p.x - Math.cos(d) * r * 0.3, p.y - Math.sin(d) * r * 0.3); g.lineBetween(p.x - Math.cos(d) * r * 0.3, p.y - Math.sin(d) * r * 0.3, p.x - nx * r * 0.85, p.y - ny * r * 0.85);
    g.lineStyle(1.2, 0xffe890, heat * beat * a); g.lineBetween(p.x + nx * r * 0.5, p.y + ny * r * 0.5, p.x - nx * r * 0.5, p.y - ny * r * 0.5);
    if (i % 2 === 0 && !tail) for (const s of [-1, 1]) spine(g, p, r, d, s, 0x1a0806, 0xff7a2a, 0.62, a);
  } else if (skin === 'sloth') {
    // Snow lying along its back, ice hanging off its sides.
    g.fillStyle(0xffffff, 0.92 * a); g.fillEllipse(p.x, p.y - r * 0.42, r * 1.45, r * 0.75); g.fillCircle(p.x - r * 0.4, p.y - r * 0.3, r * 0.3); g.fillCircle(p.x + r * 0.42, p.y - r * 0.28, r * 0.26);
    if (i % 2) for (const s of [-1, 1]) { g.fillStyle(0xd8f4ff, 0.9 * a); g.fillTriangle(p.x + s * r * 0.7, p.y + r * 0.2, p.x + s * r * 1.0, p.y + r * 0.1, p.x + s * r * 0.92, p.y + r * (0.95 + 0.2 * Math.sin(i))); }
  } else if (skin === 'envy' || skin === 'envy-white') {
    // Each wears the other's colour as an eye-mark it cannot stop looking at.
    const o = skin === 'envy' ? 0xf4f4fc : 0x101018;
    if (i % 2) { g.fillStyle(o, 0.95 * a); g.fillEllipse(p.x, p.y, r * 0.95, r * 0.62); g.fillStyle(C.glow, a); g.fillCircle(p.x + Math.cos(d) * r * 0.12, p.y + Math.sin(d) * r * 0.12, r * 0.2); }
    else { g.lineStyle(2, o, 0.7 * a); g.lineBetween(p.x + nx * r * 0.8, p.y + ny * r * 0.8, p.x + nx * r * 0.35, p.y + ny * r * 0.35); g.lineBetween(p.x - nx * r * 0.8, p.y - ny * r * 0.8, p.x - nx * r * 0.35, p.y - ny * r * 0.35); }
  } else if (skin === 'greed') {
    // Coins for scales, a gem set in every third ring.
    for (let k = -1; k <= 1; k++) {
      const x = p.x + nx * r * 0.52 * k, y = p.y + ny * r * 0.52 * k;
      g.fillStyle(0x7a5208, 0.9 * a); g.fillCircle(x, y, r * 0.31); g.fillStyle(0xffd84a, a); g.fillCircle(x, y, r * 0.25); g.fillStyle(0xfff6c0, 0.9 * a); g.fillCircle(x - r * 0.07, y - r * 0.07, r * 0.09);
    }
    if (i % 3 === 0) { const c = [0xe83a5a, 0x3ac8e8, 0x5ae06a][(i / 3) % 3 | 0]; g.fillStyle(0xffffff, a); g.fillCircle(p.x, p.y, r * 0.34); g.fillStyle(c, a); g.fillCircle(p.x, p.y, r * 0.27); g.fillStyle(0xffffff, 0.85 * a); g.fillTriangle(p.x - r * 0.15, p.y - r * 0.02, p.x, p.y - r * 0.2, p.x + r * 0.02, p.y - r * 0.05); }
    if (Math.sin(t * 3 + i * 1.9) > 0.93) star(g, p.x + nx * r * 0.4, p.y + ny * r * 0.4, 7, 0xffffff, a);
  } else if (skin === 'lust') {
    // Chrome collars joined by cable, a ring of light running down them.
    const run = Math.max(0, Math.sin(t * 6 - i * 0.7));
    g.fillStyle(0x140c1a, a); g.fillCircle(p.x, p.y, r * 0.66);
    g.lineStyle(3, C.glow, (0.35 + 0.65 * run) * a); g.strokeCircle(p.x, p.y, r * 0.66);
    g.fillStyle(i % 2 ? 0x8a7a9a : 0xd8ccE4, a); g.fillCircle(p.x, p.y, r * 0.4); g.fillStyle(C.glow, (0.4 + 0.6 * run) * a); g.fillCircle(p.x, p.y, r * 0.18);
    if (i % 3 === 0 && !tail) for (const s of [-1, 1]) spine(g, p, r, d, s, 0xb8a8c8, C.glow, 0.7, a);
  } else if (skin === 'pride') {
    // A gold-edged mantle and a mane of plumes down the neck.
    g.lineStyle(2.4, C.glow, 0.95 * a); g.strokeCircle(p.x, p.y, r * 0.8);
    g.fillStyle(0xffe8a0, a); g.fillTriangle(p.x + Math.cos(d) * r * 0.45, p.y + Math.sin(d) * r * 0.45, p.x + nx * r * 0.28, p.y + ny * r * 0.28, p.x - nx * r * 0.28, p.y - ny * r * 0.28); g.fillTriangle(p.x - Math.cos(d) * r * 0.45, p.y - Math.sin(d) * r * 0.45, p.x + nx * r * 0.28, p.y + ny * r * 0.28, p.x - nx * r * 0.28, p.y - ny * r * 0.28);
    if (i < n * 0.4) for (const s of [-1, 1]) { const sw = Math.sin(t * 3 + i) * 0.2, q = d + Math.PI + s * (1.05 + sw), L = r * 1.75; g.fillStyle(0xe05aa0, 0.95 * a); g.fillTriangle(p.x + nx * s * r * 0.7, p.y + ny * s * r * 0.7, p.x + nx * s * r * 0.2, p.y + ny * s * r * 0.2, p.x + Math.cos(q) * L, p.y + Math.sin(q) * L); g.fillStyle(C.glow, a); g.fillCircle(p.x + Math.cos(q) * L, p.y + Math.sin(q) * L, 3.2); }
  } else {
    // Stretched skin over whatever it swallowed last: a bulge travels down it, and boils sit along its sides.
    const bulge = Math.max(0, Math.sin(t * 2.2 - i * 0.5));
    g.fillStyle(C.lit, 0.35 * bulge * a); g.fillCircle(p.x, p.y, r * (0.7 + 0.35 * bulge));
    for (const s of [-1, 1]) { g.fillStyle(0x5a7018, a); g.fillCircle(p.x + nx * s * r * 0.62, p.y + ny * s * r * 0.62, r * 0.2); g.fillStyle(C.glow, (0.6 + 0.4 * w.fury) * a); g.fillCircle(p.x + nx * s * r * 0.62, p.y + ny * s * r * 0.62, r * 0.12); }
    g.lineStyle(1.6, C.edge, 0.5 * a); g.lineBetween(p.x + nx * r * 0.45, p.y + ny * r * 0.45, p.x - nx * r * 0.45, p.y - ny * r * 0.45);
  }
}

function spine(g: G, p: Pt, r: number, d: number, s: number, base: number, tip: number, len: number, a: number): void {
  const q = d + Math.PI * 0.62 * s, x0 = p.x + Math.cos(q) * r * 0.8, y0 = p.y + Math.sin(q) * r * 0.8, L = r * (1 + len);
  g.fillStyle(base, a); g.fillTriangle(x0 + Math.cos(d) * r * 0.25, y0 + Math.sin(d) * r * 0.25, x0 - Math.cos(d) * r * 0.25, y0 - Math.sin(d) * r * 0.25, p.x + Math.cos(q + 0.2 * s) * L, p.y + Math.sin(q + 0.2 * s) * L);
  g.fillStyle(tip, 0.9 * a); g.fillCircle(p.x + Math.cos(q + 0.2 * s) * L * 0.97, p.y + Math.sin(q + 0.2 * s) * L * 0.97, r * 0.09);
}

export function star(g: G, x: number, y: number, r: number, c: number, a: number): void {
  g.fillStyle(c, a);
  g.fillTriangle(x - r, y, x + r, y, x, y - r * 0.22); g.fillTriangle(x - r, y, x + r, y, x, y + r * 0.22);
  g.fillTriangle(x, y - r, x, y + r, x - r * 0.22, y); g.fillTriangle(x, y - r, x, y + r, x + r * 0.22, y);
}

function head(g: G, skin: WormSkin, C: Coat, w: WormPose, t: number, a: number, mid: (c: number) => number): void {
  const p = w.pts[0], fat = skin === 'gluttony' ? 1.5 : skin === 'pride' ? 1.35 : 1.25, r = w.size * fat, d = w.ang, ca = Math.cos(d), sa = Math.sin(d);
  // Head-local: `f` toward the snout, `s` across it.
  const P = (f: number, s: number): Phaser.Geom.Point => new Phaser.Geom.Point(p.x + ca * f * r - sa * s * r, p.y + sa * f * r + ca * s * r);
  const dot = (f: number, s: number, k: number, c: number, al = 1): void => { const q = P(f, s); g.fillStyle(c, al * a); g.fillCircle(q.x, q.y, k * r); };
  const open = 0.16 + w.gape * 0.5;
  if (skin === 'wrath' || skin === 'pride' || skin === 'greed') for (const s of [-1, 1]) {
    // Horns swept back off the brow.
    g.fillStyle(C.edge, a); g.fillPoints([P(0.15, s * 0.62), P(-0.45, s * 0.75), P(-1.15, s * 1.3)], true);
    g.fillStyle(skin === 'wrath' ? 0x8a3a1a : C.glow, a); g.fillPoints([P(0.05, s * 0.68), P(-0.35, s * 0.76), P(-1.0, s * 1.2)], true);
  }
  // Jaws first, so the skull sits over their roots.
  for (const s of [-1, 1]) {
    g.fillStyle(C.edge, a); g.fillPoints([P(0.1, s * 0.78), P(0.75, s * (0.55 + open)), P(1.3, s * (0.12 + open)), P(0.85, s * open * 0.4), P(0.2, 0)], true);
    g.fillStyle(mid(C.body), a); g.fillPoints([P(0.15, s * 0.68), P(0.75, s * (0.46 + open)), P(1.18, s * (0.12 + open)), P(0.8, s * (0.1 + open * 0.5)), P(0.25, s * 0.1)], true);
  }
  if (w.gape > 0.08) {
    dot(0.55, 0, 0.42 * (0.5 + w.gape * 0.7), 0x1a0408); dot(0.5, 0, 0.3 * (0.4 + w.gape * 0.7), C.glow, 0.55 + 0.25 * Math.sin(t * 14));
  }
  const teeth = skin === 'gluttony' ? 6 : 4;
  for (const s of [-1, 1]) for (let i = 0; i < teeth; i++) {
    const f = 0.55 + i * (0.6 / teeth), b = 0.2 + open * (0.55 + i * 0.1);
    g.fillStyle(skin === 'greed' ? 0xfff0a0 : skin === 'lust' ? 0xffc0e8 : 0xf8f4e4, a); g.fillPoints([P(f, s * b), P(f + 0.11, s * (b + 0.01)), P(f + 0.06, s * (b - 0.2))], true);
  }
  g.fillStyle(C.edge, a); g.fillCircle(p.x, p.y, r + 3);
  g.fillStyle(mid(C.body), a); g.fillCircle(p.x, p.y, r);
  dot(-0.2, -0.2, 0.62, mid(C.lit), 0.3); dot(0.35, 0, 0.5, mid(C.back), 0.45);
  // Big round eyes, one each side of the snout.
  const lid = w.asleep ? 1 : skin === 'sloth' ? 0.55 : 0;
  if (skin === 'lust') {
    // One visor right across.
    g.lineStyle(r * 0.42, 0x140c1a, a); const u = P(0.32, -0.62), v = P(0.32, 0.62), m = P(0.56, 0); g.lineBetween(u.x, u.y, m.x, m.y); g.lineBetween(m.x, m.y, v.x, v.y);
    g.lineStyle(r * 0.2, C.glow, (0.8 + 0.2 * Math.sin(t * 8)) * a); g.lineBetween(u.x, u.y, m.x, m.y); g.lineBetween(m.x, m.y, v.x, v.y);
    const sc = Math.sin(t * 2.4) * 0.5; dot(0.5 - Math.abs(sc) * 0.35, sc, 0.13, 0xffffff);
    for (const s of [-1, 1]) { g.lineStyle(2.5, 0xc8b8d8, a); const x0 = P(-0.5, s * 0.6), x1 = P(-1.3, s * (1.05 + Math.sin(t * 4 + s) * 0.08)); g.lineBetween(x0.x, x0.y, x1.x, x1.y); g.fillStyle(C.glow, a); g.fillCircle(x1.x, x1.y, 4); }
  } else {
    for (const s of [-1, 1]) {
      dot(0.28, s * 0.5, 0.35, C.edge); dot(0.28, s * 0.5, 0.29, C.eye);
      if (lid < 1) { dot(0.38, s * 0.48, 0.14, C.pupil); dot(0.42, s * 0.52 - 0.05, 0.05, 0xffffff); }
      if (lid > 0) { g.fillStyle(C.back, a); const b = 0.32 * (lid * 2 - 1); g.fillPoints([P(b + 0.26, s * 0.2), P(b + 0.26, s * 0.82), P(-0.06, s * 0.82), P(-0.06, s * 0.2)], true); }
      else { g.lineStyle(r * 0.13, C.edge, a); const u = P(0.62, s * 0.2), v = P(0.34, s * 0.86); g.lineBetween(u.x, u.y, v.x, v.y); }
    }
  }
  if (skin === 'sloth') { dot(-0.35, 0, 0.55, 0xffffff, 0.95); dot(-0.25, 0.42, 0.32, 0xffffff, 0.95); dot(-0.25, -0.42, 0.32, 0xffffff, 0.95); }
  if (skin === 'pride' || skin === 'greed') {
    // The crown, sat square on the back of the skull.
    const c = skin === 'pride' ? 0xffd24a : 0xfff0a0;
    g.fillStyle(0x7a5208, a); g.fillPoints([P(-0.05, -0.56), P(-0.05, 0.56), P(-0.5, 0.62), P(-0.5, -0.62)], true);
    g.fillStyle(c, a); g.fillPoints([P(-0.09, -0.5), P(-0.09, 0.5), P(-0.45, 0.56), P(-0.45, -0.56)], true);
    for (let i = -2; i <= 2; i++) { g.fillStyle(c, a); g.fillPoints([P(-0.42, i * 0.25 - 0.12), P(-0.42, i * 0.25 + 0.12), P(-0.88, i * 0.31)], true); dot(-0.88, i * 0.31, 0.07, i % 2 ? 0x5ac8ff : 0xe83a6a); }
  }
  if (skin === 'wrath' && w.fury > 0.3) for (let i = 0; i < 6; i++) { const k = (t * 1.6 + i / 6) % 1; dot(-0.4 - k * 1.5, Math.sin(i * 2.4 + t * 3) * (0.5 + k * 0.4), 0.16 * (1 - k), i % 2 ? 0xffd060 : 0xff5a1a, w.fury * (1 - k)); }
  if (skin === 'gluttony') for (let i = 0; i < 3; i++) { const k = (t * 0.8 + i / 3) % 1, q = P(0.9, (i - 1) * 0.35); g.fillStyle(C.glow, 0.8 * (1 - k) * a); g.fillEllipse(q.x, q.y + k * 26, 5, 9); }
  if (w.asleep) for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1, x = p.x + 24 + k * 26, y = p.y - 24 - k * 44, s = 4 + k * 7; g.lineStyle(2.4, 0xffffff, (1 - k) * a); g.lineBetween(x - s, y - s, x + s, y - s); g.lineBetween(x + s, y - s, x - s, y + s); g.lineBetween(x - s, y + s, x + s, y + s); }
  if (w.shielded) { g.lineStyle(3, C.glow, (0.5 + 0.3 * Math.sin(t * 6)) * a); g.strokeCircle(p.x, p.y, r * 1.6); g.fillStyle(C.glow, 0.1 * a); g.fillCircle(p.x, p.y, r * 1.6); }
}

const lerp3 = (a: number, b: number, k: number): [number, number, number] => [16, 8, 0].map((s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k)) as [number, number, number];

/** One of Pride's brood, on the deck: an orb of a head, ball segments behind it, eyes too big for it and a paper crown. */
export function drawWormling(g: G, x: number, y: number, ang: number, r: number, t: number, hit: number, wind: number): void {
  const C = COATS.pride, hop = Math.abs(Math.sin(t * 9)) * 4;
  g.fillStyle(0x000000, 0.28); g.fillEllipse(x, y + r * 0.8, r * 2.4, r);
  for (let i = 3; i > 0; i--) { const bx = x - Math.cos(ang) * r * 0.85 * i, by = y - Math.sin(ang) * r * 0.6 * i - Math.abs(Math.sin(t * 9 - i)) * 4, k = r * (0.92 - i * 0.16); g.fillStyle(C.edge, 1); g.fillCircle(bx, by, k + 1.6); g.fillStyle(i % 2 ? C.body : C.lit, 1); g.fillCircle(bx, by, k); }
  const hy = y - hop;
  g.fillStyle(C.edge, 1); g.fillCircle(x, hy, r + 2); g.fillStyle(hit > 0 ? 0xffffff : C.body, 1); g.fillCircle(x, hy, r); g.fillStyle(C.lit, 0.45); g.fillCircle(x - r * 0.3, hy - r * 0.35, r * 0.4);
  const fx = Math.cos(ang), fy = Math.sin(ang);
  for (const s of [-1, 1]) { const ex = x + fx * r * 0.42 - fy * s * r * 0.42, ey = hy + fy * r * 0.42 + fx * s * r * 0.42; g.fillStyle(0xffffff, 1); g.fillCircle(ex, ey, r * 0.34); g.fillStyle(wind > 0 ? 0xe0242c : 0x1a0834, 1); g.fillCircle(ex + fx * r * 0.12, ey + fy * r * 0.12, r * 0.18); }
  g.fillStyle(C.glow, 1); for (let i = -1; i <= 1; i++) g.fillTriangle(x + i * r * 0.42 - r * 0.24, hy - r * 0.78, x + i * r * 0.42 + r * 0.24, hy - r * 0.78, x + i * r * 0.5, hy - r * 1.45);
  if (wind > 0) { g.lineStyle(2, 0xff5a5a, wind); g.strokeCircle(x, hy, r * (1.9 - wind * 0.6)); }
}

export type Riches = 'coin' | 'pearl' | 'goblet' | 'chest' | 'anchor';
/** The undersea riches Greed throws. */
export function drawRiches(g: G, kind: Riches, x: number, y: number, r: number, spin: number): void {
  const ca = Math.cos(spin), sa = Math.sin(spin), P = (u: number, v: number): Phaser.Geom.Point => new Phaser.Geom.Point(x + (ca * u - sa * v) * r, y + (sa * u + ca * v) * r);
  g.fillStyle(0xffe88a, 0.18); g.fillCircle(x, y, r * 1.5);
  if (kind === 'coin') { const w = Math.max(0.25, Math.abs(ca)); g.fillStyle(0x7a5208, 1); g.fillEllipse(x, y, r * 2 * w + 3, r * 2 + 3); g.fillStyle(0xffd24a, 1); g.fillEllipse(x, y, r * 2 * w, r * 2); g.fillStyle(0xfff4b0, 1); g.fillEllipse(x, y, r * 1.1 * w, r * 1.1); }
  else if (kind === 'pearl') { g.fillStyle(0x8a7a9a, 1); g.fillCircle(x, y, r + 1.5); g.fillStyle(0xf0e8f4, 1); g.fillCircle(x, y, r); g.fillStyle(0xffffff, 1); g.fillCircle(x - r * 0.35, y - r * 0.35, r * 0.32); g.fillStyle(0xe0b0d0, 0.6); g.fillCircle(x + r * 0.25, y + r * 0.3, r * 0.4); }
  else if (kind === 'goblet') { g.fillStyle(0x7a5208, 1); g.fillPoints([P(-0.85, -1.1), P(0.85, -1.1), P(0.4, 0.15), P(0.15, 0.7), P(0.65, 1.1), P(-0.65, 1.1), P(-0.15, 0.7), P(-0.4, 0.15)], true); g.fillStyle(0xffc83a, 1); g.fillPoints([P(-0.7, -1), P(0.7, -1), P(0.3, 0.05), P(-0.3, 0.05)], true); const q = P(0, -0.5); g.fillStyle(0xe83a5a, 1); g.fillCircle(q.x, q.y, r * 0.22); }
  else if (kind === 'chest') { g.fillStyle(0x3a2008, 1); g.fillPoints([P(-1.1, -0.85), P(1.1, -0.85), P(1.1, 0.85), P(-1.1, 0.85)], true); g.fillStyle(0x8a5a2a, 1); g.fillPoints([P(-1, -0.75), P(1, -0.75), P(1, -0.1), P(-1, -0.1)], true); g.fillStyle(0x6a4018, 1); g.fillPoints([P(-1, 0), P(1, 0), P(1, 0.75), P(-1, 0.75)], true); for (const u of [-0.65, 0.65]) { g.lineStyle(r * 0.18, 0xffc83a, 1); const m = P(u, -0.78), n = P(u, 0.78); g.lineBetween(m.x, m.y, n.x, n.y); } const q = P(0, -0.05); g.fillStyle(0xffe88a, 1); g.fillCircle(q.x, q.y, r * 0.24); }
  else { g.lineStyle(r * 0.34, 0x5a4a2a, 1); const m = P(0, -1), n = P(0, 1); g.lineBetween(m.x, m.y, n.x, n.y); g.lineStyle(r * 0.22, 0xd8a024, 1); g.lineBetween(m.x, m.y, n.x, n.y); for (const s of [-1, 1]) { const u = P(0, 1), v = P(s * 0.95, 0.35); g.lineBetween(u.x, u.y, v.x, v.y); g.fillStyle(0xffe88a, 1); g.fillPoints([P(s * 1.25, 0.45), P(s * 0.7, 0.45), P(s * 0.95, -0.05)], true); } g.strokeCircle(m.x, m.y, r * 0.3); }
}
