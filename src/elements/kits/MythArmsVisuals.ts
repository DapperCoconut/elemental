import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { MYTH, MythColorFn, jitter, mix, star } from './MythVisuals';

/**
 * The four legends Myth carries: Mjolnir (Norse), Excalibur's flurry (the knights), the Gorgon's
 * head (Greece) and the Eye of Horus (Egypt). Each keeps one colour of its own over Myth's void:
 * storm blue, gold steel, gaze green and sun gold. `MythArms` holds the rules.
 */

export const ARMS = {
  iron: 0x59647c,
  ironLit: 0x9fb0cc,
  ironDark: 0x2b3142,
  leather: 0x6a3f22,
  leatherLit: 0x9a6a3c,
  bolt: 0x7fd4ff,
  boltHot: 0xf2fbff,
  steel: 0xd8e2f2,
  steelDark: 0x7f8dab,
  gaze: 0x5dff7a,
  gazeDeep: 0x138a4a,
  gazeHot: 0xd9ffd0,
  snake: 0x3f9a4c,
  snakeLit: 0x8fe07a,
  skin: 0x9fc08a,
  skinDark: 0x55754c,
  stone: 0x9a9d96,
  stoneLit: 0xc9ccc2,
  stoneDark: 0x55584f,
  sun: 0xffc93a,
  sunHot: 0xfff3b8,
  sunDeep: 0xd9791c,
  lapis: 0x2c5fd0,
};

type G = Phaser.GameObjects.Graphics;
const P = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);
type Local = (u: number, v: number) => Phaser.Geom.Point;
const local = (x: number, y: number, ang: number, s = 1): Local => {
  const c = Math.cos(ang) * s, n = Math.sin(ang) * s;
  return (u, v) => P(x + c * u - n * v, y + n * u + c * v);
};

// ── Mjolnir ─────────────────────────────────────────────────────────────────

/** The hammer, haft along `ang` with the head at the far end. About 34px long at scale 1. */
export function mjolnir(g: G, tint: MythColorFn, x: number, y: number, ang: number, s: number, alpha: number, charge = 0, t = 0): void {
  const p = local(x, y, ang, s);
  if (charge > 0) {
    const c = p(9, 0);
    g.fillStyle(tint(ARMS.bolt), alpha * 0.16 * charge); g.fillCircle(c.x, c.y, 26 * s);
    g.fillStyle(tint(ARMS.bolt), alpha * 0.22 * charge); g.fillCircle(c.x, c.y, 18 * s);
  }
  // Haft, wrapped in leather, with the loop at the end.
  g.fillStyle(tint(ARMS.leather), alpha);
  g.fillPoints([p(-19, -2.2), p(3, -2.2), p(3, 2.2), p(-19, 2.2)], true);
  g.lineStyle(1.1 * s, tint(ARMS.leatherLit), alpha);
  for (let i = 0; i < 5; i++) { const a = p(-17 + i * 4, -2.2), b = p(-14.5 + i * 4, 2.2); g.lineBetween(a.x, a.y, b.x, b.y); }
  const loop = p(-21.5, 0);
  g.lineStyle(1.6 * s, tint(ARMS.leatherLit), alpha); g.strokeCircle(loop.x, loop.y, 3 * s);
  // The head: a squat block, chamfered at both faces.
  const head = [p(3, -12), p(6, -15), p(14, -15), p(17, -12), p(17, 12), p(14, 15), p(6, 15), p(3, 12)];
  g.fillStyle(tint(ARMS.ironDark), alpha); g.fillPoints(head, true);
  g.fillStyle(tint(ARMS.iron), alpha); g.fillPoints([p(5, -11), p(15.5, -11), p(15.5, 11), p(5, 11)], true);
  g.fillStyle(tint(ARMS.ironLit), alpha * 0.9); g.fillPoints([p(12.4, -11), p(15.5, -11), p(15.5, 11), p(12.4, 11)], true);
  g.lineStyle(1.3 * s, tint(MYTH.gold), alpha);
  for (const v of [-11.4, 11.4]) { const a = p(3.4, v), b = p(16.6, v); g.lineBetween(a.x, a.y, b.x, b.y); }
  // The knot on its cheek: three interlocked triangles, lit when it is charged.
  const knot = tint(charge > 0.3 ? ARMS.boltHot : MYTH.gold);
  g.lineStyle(1.1 * s, knot, alpha * (0.75 + 0.25 * Math.sin(t * 14)));
  for (const [cu, cv] of [[8.2, -3], [8.2, 3], [11.4, 0]]) g.strokePoints([p(cu + 2.6, cv), p(cu - 1.8, cv - 2.8), p(cu - 1.8, cv + 2.8)], true, true);
  g.lineStyle(1 * s, tint(ARMS.ironDark), alpha); g.strokePoints(head, true, true);
}

/** One jagged fork of lightning. `k` 0 to 1 fades it. */
export function boltArc(g: G, tint: MythColorFn, x0: number, y0: number, x1: number, y1: number, seed: number, alpha: number, w = 2.4): void {
  const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 13));
  const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1;
  const pts: Phaser.Geom.Point[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, off = i === 0 || i === n ? 0 : (jitter(seed, i) - 0.5) * 17;
    pts.push(P(x0 + (x1 - x0) * u + (nx / l) * off, y0 + (y1 - y0) * u + (ny / l) * off));
  }
  g.lineStyle(w * 3, tint(ARMS.bolt), alpha * 0.25); g.strokePoints(pts, false, false);
  g.lineStyle(w, tint(ARMS.bolt), alpha); g.strokePoints(pts, false, false);
  g.lineStyle(w * 0.45, tint(ARMS.boltHot), alpha); g.strokePoints(pts, false, false);
  const m = pts[Math.floor(n * 0.55)], a = jitter(seed, 77) * TAU;
  g.lineStyle(w * 0.6, tint(ARMS.bolt), alpha * 0.8);
  g.lineBetween(m.x, m.y, m.x + Math.cos(a) * 13, m.y + Math.sin(a) * 13);
}

/** The blast where the hammer lands: a ring of forks that re-strike as it fades, over a scorched knot. */
export function thunderBlast(g: G, tint: MythColorFn, x: number, y: number, r: number, t: number, seed: number): void {
  const a = 1 - t, k = 1 - (1 - t) * (1 - t);
  g.fillStyle(tint(ARMS.bolt), a * 0.2); g.fillCircle(x, y, r * (0.45 + 0.55 * k));
  g.lineStyle(4 * a + 0.6, tint(ARMS.bolt), a * 0.9); g.strokeCircle(x, y, r * (0.35 + 0.65 * k));
  g.lineStyle(1.4, tint(ARMS.boltHot), a); g.strokeCircle(x, y, r * (0.35 + 0.65 * k) - 2);
  const beat = Math.floor(t * 6);
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * TAU + jitter(seed, i + beat * 11) * 0.6;
    const d = r * (0.62 + 0.38 * jitter(seed, i + 40));
    boltArc(g, tint, x, y, x + Math.cos(ang) * d, y + Math.sin(ang) * d, seed + i * 7 + beat * 31, a, 2.2);
  }
  g.fillStyle(tint(ARMS.boltHot), a); g.fillCircle(x, y, 13 * a + 2);
}

// ── Excalibur ───────────────────────────────────────────────────────────────

/**
 * Excalibur, hilt at `(x, y)`: bright steel, a gold winged guard round a living eye, and runes down
 * the fuller that light one by one as the blade drinks what it blocks (`power` 0 to 1).
 */
export function kingsword(g: G, tint: MythColorFn, x: number, y: number, ang: number, len: number, alpha: number, power = 0, t = 0): void {
  const s = len / 60, p = local(x, y, ang, s), w = 1 + power * 0.35;
  if (power > 0.01) {
    for (const [k, a] of [[3.4, 0.1], [2.3, 0.16], [1.5, 0.24]]) {
      g.fillStyle(tint(MYTH.gold), alpha * a * (0.5 + power * 0.5));
      g.fillPoints([p(9, -4 * w * k), p(54, -2.8 * w * k), p(62 + k * 2, 0), p(54, 2.8 * w * k), p(9, 4 * w * k)], true);
    }
  }
  const upper = [p(9, 0), p(9, -4 * w), p(53, -2.7 * w), p(62, 0)], lower = [p(9, 0), p(9, 4 * w), p(53, 2.7 * w), p(62, 0)];
  g.fillStyle(tint(mix(ARMS.steel, MYTH.star, power)), alpha); g.fillPoints(upper, true);
  g.fillStyle(tint(mix(ARMS.steelDark, MYTH.gold, power * 0.7)), alpha); g.fillPoints(lower, true);
  g.lineStyle(1 * s, tint(MYTH.white), alpha * 0.9); g.strokePoints([p(9, -4 * w), p(53, -2.7 * w), p(62, 0)], false, false);
  for (let i = 0; i < 6; i++) {
    const lit = power * 6 > i, c = 15 + i * 6.4;
    g.lineStyle((lit ? 1.5 : 0.9) * s, tint(lit ? MYTH.white : MYTH.iris), alpha * (lit ? 0.8 + 0.2 * Math.sin(t * 12 + i) : 0.55));
    g.strokePoints([p(c, -1.5), p(c + 2, 0), p(c, 1.5)], false, false);
  }
  // Guard: two wings, feather by feather.
  for (const v of [-1, 1]) {
    g.fillStyle(tint(ARMS.sunDeep), alpha); g.fillPoints([p(6, 0), p(10, v * 3), p(15, v * 13), p(9.5, v * 11), p(5, v * 5)], true);
    g.fillStyle(tint(MYTH.gold), alpha); g.fillPoints([p(6.5, v), p(10, v * 3.4), p(13.4, v * 11.4), p(9, v * 9)], true);
  }
  g.fillStyle(tint(ARMS.lapis), alpha); g.fillPoints([p(-9, -1.9), p(5, -1.9), p(5, 1.9), p(-9, 1.9)], true);
  g.lineStyle(0.9 * s, tint(MYTH.gold), alpha);
  for (let i = 0; i < 4; i++) { const a = p(-7 + i * 3.4, -1.9), b = p(-5.4 + i * 3.4, 1.9); g.lineBetween(a.x, a.y, b.x, b.y); }
  const eye = p(6, 0), pom = p(-11, 0);
  g.fillStyle(tint(MYTH.star), alpha); g.fillCircle(eye.x, eye.y, 3.4 * s);
  g.fillStyle(tint(MYTH.eye), alpha); g.fillCircle(eye.x, eye.y, 2.3 * s);
  g.fillStyle(tint(MYTH.pupil), alpha); g.fillCircle(eye.x, eye.y, 1.1 * s);
  star(g, pom.x, pom.y, 3.8 * s, tint(MYTH.gold), alpha, { points: 4, rot: ang + t });
}

/** Excalibur held out as a wall: a stained-glass kite of light over the arc it covers. */
export function guardWall(g: G, tint: MythColorFn, x: number, y: number, ang: number, half: number, left: number, power: number, flash: number, t: number): void {
  const R = 40, n = 7;
  for (let i = 0; i < n; i++) {
    const a0 = ang - half + (i / n) * half * 2 + 0.02, a1 = ang - half + ((i + 1) / n) * half * 2 - 0.02, m = (a0 + a1) / 2;
    const out = R + 7 + 5 * Math.cos(((i - (n - 1) / 2) / n) * Math.PI);
    const pane = [P(x + Math.cos(a0) * R, y + Math.sin(a0) * R), P(x + Math.cos(m) * out, y + Math.sin(m) * out), P(x + Math.cos(a1) * R, y + Math.sin(a1) * R),
      P(x + Math.cos(a1) * (R - 9), y + Math.sin(a1) * (R - 9)), P(x + Math.cos(a0) * (R - 9), y + Math.sin(a0) * (R - 9))];
    g.fillStyle(tint(i % 2 ? MYTH.gold : MYTH.star), 0.16 + 0.22 * power + 0.5 * flash + 0.05 * Math.sin(t * 9 + i)); g.fillPoints(pane, true);
    g.lineStyle(1.3, tint(MYTH.gold), 0.75 + 0.25 * flash); g.strokePoints(pane, true, true);
  }
  // Time left: the light along the inner edge, closing on the middle.
  g.lineStyle(2.4, tint(MYTH.white), 0.85);
  g.beginPath(); g.arc(x, y, R - 11, ang - half * left, ang + half * left, false); g.strokePath();
}

/** One cut of the flurry: a thin crescent with a hot edge, leaning a little further each time. */
export function kingCut(g: G, tint: MythColorFn, x: number, y: number, ang: number, r: number, side: number, t: number, power: number): void {
  const half = 1.05, head = Math.min(1, t * 2.4), n = 18, a = 1 - t;
  const from = ang - side * half, outer: Phaser.Geom.Point[] = [], inner: Phaser.Geom.Point[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, an = from + side * half * 2 * head * u, fat = Math.sin(u * Math.PI) * (0.2 + 0.16 * power);
    outer.push(P(x + Math.cos(an) * r, y + Math.sin(an) * r * 0.97));
    inner.push(P(x + Math.cos(an) * r * (1 - fat), y + Math.sin(an) * r * (0.97 - fat)));
  }
  g.fillStyle(tint(MYTH.gold), a * 0.55); g.fillPoints([...outer, ...inner.slice().reverse()], true);
  g.lineStyle(3.2 * a + 0.5, tint(MYTH.star), a); g.strokePoints(outer, false, false);
  const e = outer[n]; star(g, e.x, e.y, 9 * a, tint(MYTH.white), a, { points: 4, rot: t * 3 });
}

// ── The Gorgon's head ───────────────────────────────────────────────────────

/** Her head, held up by the hair: snakes writhing off the crown, the eyes blazing. `s` 1 is about 26px wide. */
export function gorgonHead(g: G, tint: MythColorFn, x: number, y: number, look: number, s: number, alpha: number, t: number): void {
  // Snakes behind and round her: each a tapering rope that ends in a little head.
  for (let i = 0; i < 9; i++) {
    const base = -Math.PI * 1.06 + (i / 8) * Math.PI * 1.12, ph = t * 5 + i * 1.7;
    let px = x + Math.cos(base) * 9 * s, py = y + Math.sin(base) * 9 * s, a = base;
    for (let k = 0; k < 6; k++) {
      a = base + Math.sin(ph - k * 0.9) * 0.55;
      const nx = px + Math.cos(a) * 3.5 * s, ny = py + Math.sin(a) * 3.5 * s;
      g.lineStyle((4 - k * 0.42) * s, tint(ARMS.gazeDeep), alpha); g.lineBetween(px, py, nx, ny);
      g.lineStyle((2.2 - k * 0.2) * s, tint(i % 2 ? ARMS.snake : ARMS.snakeLit), alpha); g.lineBetween(px, py, nx, ny);
      px = nx; py = ny;
    }
    g.fillStyle(tint(ARMS.snakeLit), alpha); g.fillCircle(px, py, 2.5 * s);
    g.fillStyle(tint(MYTH.red), alpha); g.fillCircle(px + Math.cos(a) * 1.1 * s, py + Math.sin(a) * 1.1 * s, 0.9 * s);
  }
  // Face: a round green mask with cheekbones, a slash of mouth and two fangs.
  g.fillStyle(tint(ARMS.skinDark), alpha); g.fillEllipse(x, y + 1.5 * s, 25 * s, 28 * s);
  g.fillStyle(tint(ARMS.skin), alpha); g.fillEllipse(x - 0.8 * s, y, 21 * s, 24 * s);
  g.fillStyle(tint(ARMS.skinDark), alpha * 0.8);
  g.fillPoints([P(x - 8 * s, y + 3 * s), P(x - 3 * s, y + 6 * s), P(x - 6 * s, y + 9 * s)], true);
  g.fillPoints([P(x + 8 * s, y + 3 * s), P(x + 3 * s, y + 6 * s), P(x + 6 * s, y + 9 * s)], true);
  g.fillStyle(tint(0x2a0f1a), alpha); g.fillEllipse(x, y + 8 * s, 9 * s, 3.8 * s);
  g.fillStyle(tint(MYTH.star), alpha);
  for (const d of [-1, 1]) g.fillPoints([P(x + d * 3.2 * s, y + 6.6 * s), P(x + d * 1.6 * s, y + 6.6 * s), P(x + d * 2.4 * s, y + 11 * s)], true);
  // Eyes.
  const ox = Math.cos(look) * 1.3 * s, oy = Math.sin(look) * 1 * s, glow = 0.8 + 0.2 * Math.sin(t * 13);
  for (const d of [-1, 1]) {
    const ex = x + d * 5 * s + ox, ey = y - 1.5 * s + oy;
    g.fillStyle(tint(ARMS.gaze), alpha * 0.32 * glow); g.fillCircle(ex, ey, 6.4 * s);
    g.fillStyle(tint(ARMS.gaze), alpha); g.fillEllipse(ex, ey, 7 * s, 5 * s);
    g.fillStyle(tint(ARMS.gazeHot), alpha * glow); g.fillEllipse(ex, ey, 4 * s, 3.4 * s);
    g.fillStyle(tint(0x06240f), alpha); g.fillEllipse(ex, ey, 1.2 * s, 4.2 * s);
    g.lineStyle(1.8 * s, tint(ARMS.skinDark), alpha); g.lineBetween(ex - d * 3.8 * s, ey - 2.2 * s, ex + d * 4 * s, ey - 4.8 * s);
  }
}

/** The gaze: a green cone of light with rings and petrified motes running down it. */
export function gazeCone(g: G, tint: MythColorFn, x: number, y: number, ang: number, half: number, r: number, alpha: number, t: number): void {
  const fan = (h: number, rr: number): Phaser.Geom.Point[] => {
    const pts = [P(x, y)];
    for (let i = 0; i <= 14; i++) { const a = ang - h + (i / 14) * h * 2; pts.push(P(x + Math.cos(a) * rr, y + Math.sin(a) * rr)); }
    return pts;
  };
  g.fillStyle(tint(ARMS.gazeDeep), alpha * 0.17); g.fillPoints(fan(half, r), true);
  g.fillStyle(tint(ARMS.gaze), alpha * 0.1); g.fillPoints(fan(half * 0.72, r * 0.96), true);
  g.fillStyle(tint(ARMS.gaze), alpha * (0.11 + 0.03 * Math.sin(t * 17))); g.fillPoints(fan(half * 0.36, r * 0.92), true);
  for (const d of [-1, 1]) {
    const a = ang + d * half;
    g.lineStyle(2, tint(ARMS.gaze), alpha * 0.65); g.lineBetween(x + Math.cos(a) * 18, y + Math.sin(a) * 18, x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  for (let i = 0; i < 4; i++) {
    const k = (t * 0.75 + i / 4) % 1;
    g.lineStyle(3 * (1 - k) + 0.8, tint(ARMS.gaze), alpha * (1 - k) * 0.7);
    g.beginPath(); g.arc(x, y, 24 + (r - 24) * k, ang - half * 0.97, ang + half * 0.97, false); g.strokePath();
  }
  for (let i = 0; i < 16; i++) {
    const k = (t * (0.35 + jitter(5, i) * 0.4) + jitter(6, i)) % 1, a = ang + (jitter(7, i) - 0.5) * 1.85 * half, d = 26 + (r - 30) * k;
    g.fillStyle(tint(i % 3 ? ARMS.gazeHot : ARMS.stoneLit), alpha * Math.sin(k * Math.PI) * 0.8);
    g.fillRect(x + Math.cos(a) * d - 1.4, y + Math.sin(a) * d - 1.4, 2.8, 2.8);
  }
}

/** Stone creeping up a body that is looking: `k` 0 to 1 from the feet to the crown. */
export function creepingStone(g: G, tint: MythColorFn, x: number, y: number, r: number, k: number, t: number): void {
  if (k <= 0) return;
  const top = y + r - k * r * 2, pts: Phaser.Geom.Point[] = [];
  const half = (yy: number): number => Math.sqrt(Math.max(0, r * r - (yy - y) * (yy - y)));
  for (let i = 0; i <= 10; i++) { const u = -1 + i / 5, w = half(top); pts.push(P(x + u * w, top + (jitter(3, i) - 0.5) * 5)); }
  for (let i = 0; i <= 10; i++) { const yy = top + (i / 10) * (y + r - top); pts.push(P(x + half(yy), yy)); }
  for (let i = 10; i >= 0; i--) { const yy = top + (i / 10) * (y + r - top); pts.push(P(x - half(yy), yy)); }
  g.fillStyle(tint(ARMS.stone), 0.85); g.fillPoints(pts, true);
  g.lineStyle(1.6, tint(ARMS.gaze), 0.7 + 0.3 * Math.sin(t * 15)); g.strokePoints(pts.slice(0, 11), false, false);
  g.lineStyle(3, tint(ARMS.gazeDeep), 0.4); g.strokeCircle(x, y, r + 8);
  g.lineStyle(3, tint(ARMS.gaze), 0.95);
  g.beginPath(); g.arc(x, y, r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, k), false); g.strokePath();
}

/** A body gone to stone, on its plinth: carved, mossy, and cracking as `hp` (1 to 0) runs down. */
export function statue(g: G, tint: MythColorFn, x: number, y: number, r: number, hp: number, left: number, jolt: number, seed: number, t: number): void {
  x += Math.sin(t * 90) * jolt * 3 + (left < 0.25 ? Math.sin(t * 60) * 1.1 : 0);
  const by = y + r;
  g.fillStyle(0x000000, 0.25); g.fillEllipse(x, by + 9, r * 2.9, r * 0.6);
  g.fillStyle(tint(ARMS.stoneDark), 1); g.fillRect(x - r * 1.18, by - 1, r * 2.36, 10);
  g.fillStyle(tint(ARMS.stone), 1); g.fillRect(x - r * 1.18, by - 1, r * 2.36, 5);
  g.fillStyle(tint(ARMS.stoneLit), 1); g.fillRect(x - r * 0.98, by - 5, r * 1.96, 4);
  g.fillStyle(tint(ARMS.stoneDark), 1); g.fillCircle(x, y, r + 2.5);
  g.fillStyle(tint(ARMS.stone), 1); g.fillCircle(x - 0.8, y - 0.8, r + 0.6);
  g.fillStyle(tint(ARMS.stoneLit), 0.8); g.fillEllipse(x - r * 0.34, y - r * 0.42, r * 0.95, r * 0.7);
  for (const d of [-1, 1]) {
    g.fillStyle(tint(ARMS.stoneDark), 1); g.fillCircle(x + d * r * 1.12, y + r * 0.3, r * 0.42);
    g.fillStyle(tint(ARMS.stone), 1); g.fillCircle(x + d * r * 1.12 - 1, y + r * 0.3 - 1, r * 0.35);
    // Blank, carved eyes gone wide, and a mouth caught mid-shout.
    g.fillStyle(tint(ARMS.stoneDark), 1); g.fillEllipse(x + d * r * 0.36, y - r * 0.18, r * 0.44, r * 0.5);
    g.fillStyle(tint(ARMS.stoneLit), 1); g.fillEllipse(x + d * r * 0.36, y - r * 0.14, r * 0.32, r * 0.38);
  }
  g.fillStyle(tint(ARMS.stoneDark), 1); g.fillEllipse(x, y + r * 0.42, r * 0.36, r * 0.4);
  for (let i = 0; i < 5; i++) { const a = 0.4 + jitter(seed, i) * 2.3; g.fillStyle(tint(ARMS.snake), 0.55); g.fillEllipse(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, 7, 4); }
  const cracks = Math.round((1 - hp) * 7) + (left < 0.25 ? 2 : 0);
  for (let i = 0; i < cracks; i++) {
    let a = jitter(seed, i + 20) * TAU, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; const pts = [P(px, py)];
    for (let k = 0; k < 4; k++) { a += (jitter(seed, i * 5 + k) - 0.5) * 1.5; px -= Math.cos(a) * r * 0.3; py -= Math.sin(a) * r * 0.3; pts.push(P(px, py)); }
    g.lineStyle(2.4, tint(0x2c2e29), 0.9); g.strokePoints(pts, false, false);
    g.lineStyle(0.9, tint(ARMS.gaze), 0.85); g.strokePoints(pts, false, false);
  }
  // Its health, then the time the stone will hold.
  g.fillStyle(0x0b0d0a, 0.85); g.fillRect(x - 21, by + 13, 42, 6);
  g.fillStyle(tint(ARMS.stoneLit), 1); g.fillRect(x - 20, by + 14, 40 * Phaser.Math.Clamp(hp, 0, 1), 4);
  g.fillStyle(tint(ARMS.gaze), 0.9); g.fillRect(x - 20, by + 20, 40 * Phaser.Math.Clamp(left, 0, 1), 1.6);
}

/** A splinter of statue in flight. */
export function stoneShard(g: G, tint: MythColorFn, x: number, y: number, rot: number, s: number, seed: number): void {
  const p = local(x, y, rot, s), b = 0.7 + jitter(seed, 1) * 0.5;
  g.fillStyle(tint(ARMS.stoneDark), 1); g.fillPoints([p(-7, -3 * b), p(1, -5), p(10, 0), p(1, 5 * b), p(-6, 3)], true);
  g.fillStyle(tint(ARMS.stoneLit), 1); g.fillPoints([p(-5, -2 * b), p(1, -3.6), p(8, -0.4), p(0, 0.6)], true);
  g.lineStyle(1, tint(ARMS.gaze), 0.55); g.strokePoints([p(-7, -3 * b), p(1, -5), p(10, 0), p(1, 5 * b), p(-6, 3)], true, true);
}

// ── The Eye of Horus ────────────────────────────────────────────────────────

/** The wedjat, `open` 0 to 1: brow, almond, iris, the falcon's tear and the long curl. `s` 1 is about 70px wide. */
export function eyeOfHorus(g: G, tint: MythColorFn, x: number, y: number, s: number, open: number, alpha: number, t: number): void {
  const p = local(x, y, 0, s), o = Phaser.Math.Clamp(open, 0.04, 1);
  g.fillStyle(tint(ARMS.sun), alpha * 0.14); g.fillEllipse(x, y, 96 * s, 64 * s);
  g.fillStyle(tint(ARMS.sun), alpha * 0.12); g.fillEllipse(x, y, 74 * s, 46 * s);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + t * 0.5, r0 = (34 + (i % 2) * 4) * s, r1 = r0 + (i % 2 ? 9 : 16) * s * o;
    g.lineStyle((i % 2 ? 1.4 : 2.6) * s, tint(ARMS.sun), alpha * 0.8);
    g.lineBetween(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.72, x + Math.cos(a) * r1, y + Math.sin(a) * r1 * 0.72);
  }
  const lid = (up: number): Phaser.Geom.Point[] => {
    const pts: Phaser.Geom.Point[] = [];
    for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push(p(-24 + u * 50, up * Math.sin(u * Math.PI) * 13 * o + (u - 0.5) * 2)); }
    return pts;
  };
  const almond = [...lid(-1), ...lid(1).reverse()];
  g.fillStyle(tint(ARMS.sunHot), alpha); g.fillPoints(almond, true);
  g.fillStyle(tint(ARMS.sunDeep), alpha); g.fillEllipse(x, y, 23 * s, Math.min(23, 25 * o) * s);
  g.fillStyle(tint(ARMS.sun), alpha); g.fillEllipse(x, y, 18 * s, Math.min(18, 22 * o) * s);
  g.fillStyle(tint(MYTH.void), alpha); g.fillEllipse(x, y, 10 * s, Math.min(10, 18 * o) * s);
  g.fillStyle(tint(MYTH.white), alpha); g.fillCircle(x - 3 * s, y - 3 * s * o, 1.9 * s);
  const line = (pts: Phaser.Geom.Point[], w: number): void => {
    g.lineStyle((w + 2.4) * s, tint(MYTH.void), alpha * 0.8); g.strokePoints(pts, false, false);
    g.lineStyle(w * s, tint(ARMS.sun), alpha); g.strokePoints(pts, false, false);
  };
  line(lid(-1), 3.4); line(lid(1), 2.6);
  line([p(25, 1), p(33, 0), p(41, -2)], 3);
  line(Array.from({ length: 12 }, (_, i) => p(-28 + (i / 11) * 62, -17 * o - 5 - Math.sin((i / 11) * Math.PI) * 7)), 4.2);
  g.fillStyle(tint(ARMS.sun), alpha); g.fillPoints([p(-6, 13 * o), p(2, 13 * o), p(-1, 13 * o + 17), p(-7, 13 * o + 19)], true);
  const curl: Phaser.Geom.Point[] = [p(8, 12 * o)];
  for (let i = 0; i <= 14; i++) { const a = Math.PI * 0.95 - (i / 14) * Math.PI * 2.3, r = 9 - i * 0.42; curl.push(p(27 + Math.cos(a) * r, 13 * o + 9 + Math.sin(a) * r)); }
  line(curl, 2.8);
}

/** One of the Eye's suns: a winged disc, turned along the way it flies. */
export function sunOrb(g: G, tint: MythColorFn, x: number, y: number, heading: number, r: number, alpha: number, t: number, seed: number): void {
  const p = local(x, y, heading), flap = 0.8 + 0.2 * Math.sin(t * 13 + seed);
  g.fillStyle(tint(ARMS.sun), alpha * 0.2); g.fillCircle(x, y, r * 2.1);
  for (const d of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      g.fillStyle(tint([ARMS.sunHot, ARMS.sun, ARMS.lapis][i]), alpha * 0.95);
      g.fillPoints([p(r * 0.3, d * r * 0.7), p(-r * (0.6 + i * 0.5), d * r * (2.5 - i * 0.45) * flap), p(-r * (0.5 + i * 0.3), d * r * 0.6)], true);
    }
  }
  g.fillStyle(tint(ARMS.sunDeep), alpha); g.fillCircle(x, y, r * 1.08);
  g.fillStyle(tint(ARMS.sun), alpha); g.fillCircle(x, y, r * 0.88);
  g.fillStyle(tint(ARMS.sunHot), alpha); g.fillCircle(x + Math.cos(heading) * r * 0.2, y + Math.sin(heading) * r * 0.2, r * 0.48);
}
