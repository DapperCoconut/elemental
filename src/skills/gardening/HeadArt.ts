import type Phaser from 'phaser';
import type { Head } from '../../isles/trades/Goods';
import { dim, lit, mixC } from '../../isles/art/IsleArt';

/** What plants bear: every flower, fruit and oddity that can sit on top of one. Drawn round (x, y) inside a radius of `r`. */

type G = Phaser.GameObjects.Graphics;
type P = { x: number; y: number };
const TAU = Math.PI * 2, INK = 0x1a1210;
const poly = (g: G, pts: P[], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts, true); };
const disc = (g: G, x: number, y: number, r: number, c: number, a = 1): void => { g.fillStyle(c, a); g.fillCircle(x, y, r); };
const oval = (g: G, x: number, y: number, w: number, h: number, c: number, a = 1): void => { g.fillStyle(c, a); g.fillEllipse(x, y, w, h); };
/** A ball with a dark edge and a light side. */
const ball = (g: G, x: number, y: number, r: number, c: number): void => { disc(g, x, y, r + 1, dim(c, 0.55)); disc(g, x, y, r, dim(c, 0.12)); disc(g, x - r * 0.18, y - r * 0.2, r * 0.7, lit(c, 0.14)); oval(g, x - r * 0.34, y - r * 0.4, r * 0.4, r * 0.28, 0xffffff, 0.7); };
/** Petals round a middle: `n` ovals, long side out. */
const petals = (g: G, x: number, y: number, r: number, n: number, c: number, a0: number, fat = 0.5, flat = 1): void => {
  for (const [q, col] of [[1.1, dim(c, 0.45)], [0.94, c]] as const) for (let i = 0; i < n; i++) {
    const a = a0 + i * TAU / n, tip = (k: number, w: number): P => ({ x: x + (Math.cos(a) * k - Math.sin(a) * w) * r * q, y: y + (Math.sin(a) * k + Math.cos(a) * w) * r * q * flat });
    poly(g, [tip(0.1, 0), tip(0.45, fat * 0.42), tip(0.8, fat * 0.42), tip(1, 0), tip(0.8, -fat * 0.42), tip(0.45, -fat * 0.42)], i % 2 ? col : lit(col, 0.08));
  }
};
const starPts = (x: number, y: number, r: number, n: number, inner: number, a0: number): P[] => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + i * Math.PI / n, q = i % 2 ? r * inner : r; return { x: x + Math.cos(a) * q, y: y + Math.sin(a) * q }; });

type Draw = (g: G, x: number, y: number, r: number, c: number, c2: number, t: number, i: number, ripe: boolean) => void;
const HEADS: Record<Head, Draw> = {
  none() { /* its body is all there is */ },
  daisy(g, x, y, r, c, c2, t, i) { petals(g, x, y, r, 6, c, t * 0.1 + i, 0.6, 0.86); disc(g, x, y, r * 0.34, dim(c2, 0.3)); disc(g, x, y - r * 0.05, r * 0.25, c2); },
  lily(g, x, y, r, c, c2, t, i) {
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.52, ex = x + Math.cos(a) * r * 1.35, ey = y + r * 0.5 + Math.sin(a) * r * 1.5; poly(g, [{ x, y: y + r * 0.8 }, { x: (x + ex) / 2 - Math.sin(a) * r * 0.34, y: (y + ey) / 2 + r * 0.3 + Math.cos(a) * r * 0.34 }, { x: ex, y: ey }, { x: (x + ex) / 2 + Math.sin(a) * r * 0.34, y: (y + ey) / 2 + r * 0.3 - Math.cos(a) * r * 0.34 }], k % 2 ? c : dim(c, 0.18)); }
    const f = 1 + Math.sin(t * 8 + i) * 0.12; oval(g, x, y - r * 0.1, r * 0.5 * f, r * 1.1 * f, c2); oval(g, x, y + r * 0.06, r * 0.24, r * 0.6, 0xffffff);
  },
  bell(g, x, y, r, c, c2, t, i) {
    const s = Math.sin(t * 2 + i) * r * 0.14;
    disc(g, x + s * 1.8, y + r * 0.95, r * 0.24, dim(c2, 0.2)); disc(g, x + s * 1.8, y + r * 0.92, r * 0.17, c2);
    const pts = (q: number): P[] => [{ x: x - r * 0.28 * q, y: y - r * 0.86 * q }, { x: x + r * 0.28 * q, y: y - r * 0.86 * q }, { x: x + r * 0.62 * q, y: y - r * 0.2 * q }, { x: x + r * 0.72 * q + s, y: y + r * 0.56 * q }, { x: x + r * 0.98 * q + s, y: y + r * 0.8 * q }, { x: x - r * 0.98 * q + s, y: y + r * 0.8 * q }, { x: x - r * 0.72 * q + s, y: y + r * 0.56 * q }, { x: x - r * 0.62 * q, y: y - r * 0.2 * q }];
    poly(g, pts(1.1), dim(c, 0.55)); poly(g, pts(0.96), c); poly(g, [pts(0.9)[0], pts(0.5)[1], { x: x - r * 0.1 + s, y: y + r * 0.7 }, { x: x - r * 0.66 + s, y: y + r * 0.7 }, pts(0.9)[7]], lit(c, 0.24), 0.9);
    g.lineStyle(Math.max(1, r * 0.12), c2, 0.9); g.lineBetween(x - r * 0.72 + s, y + r * 0.52, x + r * 0.72 + s, y + r * 0.52);
  },
  pod(g, x, y, r, c, c2, t, i) {
    const a = Math.PI / 2 + Math.sin(t * 1.6 + i) * 0.1 + (i % 2 ? 0.25 : -0.25), dx = Math.cos(a), dy = Math.sin(a);
    for (const [q, col] of [[1.16, dim(c, 0.5)], [1, c]] as const) for (let k = 0; k < 4; k++) disc(g, x + dx * (k - 0.6) * r * 0.62, y + dy * (k - 0.6) * r * 0.62, r * (k === 0 || k === 3 ? 0.4 : 0.5) * q, col);
    for (let k = 0; k < 4; k++) disc(g, x + dx * (k - 0.6) * r * 0.62 - r * 0.12, y + dy * (k - 0.6) * r * 0.62 - r * 0.1, r * 0.17, k % 2 ? lit(c, 0.45) : c2, 0.9);
  },
  tuft(g, x, y, r, c, c2, t, i) { for (let k = 0; k < 11; k++) { const a = -Math.PI / 2 + (k - 5) * 0.27 + Math.sin(t * 2 + i) * 0.05; g.lineStyle(Math.max(1, r * 0.16), k % 2 ? c : c2, 1); g.lineBetween(x, y + r * 0.7, x + Math.cos(a) * r * 1.1, y + r * 0.5 + Math.sin(a) * r * 1.3); } },
  comb(g, x, y, r, c, c2, t, i, ripe) {
    const s = r * 0.42;
    for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0.5, -0.87], [-0.5, -0.87], [0.5, 0.87], [-0.5, 0.87]]) { const cx = x + u * s * 1.72, cy = y + v * s * 1.72, h = (q: number): P[] => Array.from({ length: 6 }, (_, k) => ({ x: cx + Math.sin(k * TAU / 6) * s * q, y: cy + Math.cos(k * TAU / 6) * s * q })); poly(g, h(1.12), dim(c, 0.55)); poly(g, h(0.84), (u + v + i) % 2 > 0.4 ? c : lit(c, 0.25)); poly(g, h(0.4), c2, 0.85); }
    if (ripe) { const q = (t * 0.6 + i * 0.3) % 1; oval(g, x + s * 0.4, y + r + q * r, r * 0.22, r * 0.4, c, 1 - q); }
  },
  flame(g, x, y, r, c, c2, t, i) {
    const f = Math.sin(t * 9 + i * 2) * 0.1;
    disc(g, x, y, r * 1.5, c, 0.14);
    for (const [q, col] of [[1, dim(c, 0.2)], [0.78, c], [0.46, c2]] as const) poly(g, [{ x: x + f * r, y: y - r * 1.5 * q }, { x: x + r * 0.4 * q, y: y - r * 0.5 * q }, { x: x + r * 0.78 * q, y: y + r * 0.1 }, { x: x + r * 0.5 * q, y: y + r * 0.72 }, { x: x - r * 0.5 * q, y: y + r * 0.72 }, { x: x - r * 0.78 * q, y: y + r * 0.1 }, { x: x - r * 0.3 * q, y: y - r * 0.6 * q }], col);
  },
  gear(g, x, y, r, c, c2, t, i) {
    const a0 = t * (i % 2 ? 0.7 : -0.7);
    for (const [q, col] of [[1.1, dim(c, 0.55)], [0.98, c]] as const) { for (let k = 0; k < 8; k++) { const a = a0 + k * TAU / 8, p = (d: number, w: number): P => ({ x: x + (Math.cos(a) * d - Math.sin(a) * w) * r * q, y: y + (Math.sin(a) * d + Math.cos(a) * w) * r * q }); poly(g, [p(0.6, 0.2), p(1, 0.14), p(1, -0.14), p(0.6, -0.2)], col); } disc(g, x, y, r * 0.74 * q, col); }
    disc(g, x, y, r * 0.5, lit(c, 0.25)); disc(g, x, y, r * 0.3, c2); disc(g, x, y, r * 0.13, INK);
  },
  book(g, x, y, r, c, c2, t, i) {
    const flap = Math.sin(t * 1.3 + i) * r * 0.1;
    for (const s of [-1, 1]) { poly(g, [{ x, y: y + r * 0.66 }, { x: x + s * r * 1.16, y: y + r * 0.4 }, { x: x + s * r * 1.16, y: y - r * 0.72 }, { x, y: y - r * 0.5 }], dim(c2, 0.25)); poly(g, [{ x, y: y + r * 0.5 }, { x: x + s * r, y: y + r * 0.24 - flap }, { x: x + s * r * 1.02, y: y - r * 0.72 - flap }, { x, y: y - r * 0.46 }], s < 0 ? c : dim(c, 0.08)); g.lineStyle(Math.max(1, r * 0.07), mixC(c, 0x4a3a2a, 0.55), 0.8); for (let k = 0; k < 3; k++) g.lineBetween(x + s * r * 0.18, y - r * 0.24 + k * r * 0.24, x + s * r * 0.84, y - r * 0.42 + k * r * 0.24 - flap * 0.8); }
    g.lineStyle(Math.max(1, r * 0.16), c2, 1); g.lineBetween(x, y - r * 0.46, x, y + r * 0.9);
  },
  brain(g, x, y, r, c, c2, t) {
    const b = 1 + Math.sin(t * 2.2) * 0.03;
    oval(g, x, y, r * 2.24 * b, r * 1.84 * b, dim(c, 0.5)); oval(g, x, y, r * 2.06 * b, r * 1.66 * b, c);
    g.lineStyle(Math.max(1, r * 0.11), dim(c, 0.28), 1); g.lineBetween(x, y - r * 0.8, x, y + r * 0.74);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const cx = x + s * r * (0.34 + (k % 2) * 0.34), cy = y - r * 0.52 + k * r * 0.34; g.beginPath(); g.arc(cx, cy, r * 0.22, k % 2 ? 0.4 : 3.4, k % 2 ? 3.6 : 6.4); g.strokePath(); }
    oval(g, x - r * 0.42, y - r * 0.5, r * 0.6, r * 0.26, c2, 0.8);
  },
  window(g, x, y, r, c, c2, t) {
    disc(g, x, y, r * 1.1, 0x3a3a4a); disc(g, x, y, r, 0x6a6a7a);
    const cols = [c, c2, 0xffd24a, 0x6ae08a];
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8, glow = 0.5 + Math.sin(t * 2 + k) * 0.5; poly(g, [0.3, 0.9, 0.9, 0.3].map((q, j) => ({ x: x + Math.cos(a + (j < 2 ? 0.08 : TAU / 8 - 0.08)) * r * q, y: y + Math.sin(a + (j < 2 ? 0.08 : TAU / 8 - 0.08)) * r * q })), mixC(cols[k % 4], 0xffffff, glow * 0.3)); }
    disc(g, x, y, r * 0.24, 0xfff0b0); disc(g, x, y, r * 1.5, c, 0.1);
  },
  drop(g, x, y, r, c, c2, t, i, ripe) {
    poly(g, [{ x, y: y - r * 1.2 }, { x: x + r * 0.5, y: y - r * 0.3 }, { x: x - r * 0.5, y: y - r * 0.3 }], dim(c2, 0.35)); disc(g, x, y + r * 0.1, r * 0.76, dim(c2, 0.35)); disc(g, x, y + r * 0.1, r * 0.64, c); poly(g, [{ x, y: y - r }, { x: x + r * 0.42, y: y - r * 0.2 }, { x: x - r * 0.42, y: y - r * 0.2 }], c); oval(g, x - r * 0.22, y, r * 0.3, r * 0.5, 0xffffff, 0.75);
    if (ripe) { const q = (t * 0.7 + i * 0.37) % 1; disc(g, x, y + r + q * r * 1.6, r * 0.2 * (1 - q * 0.5), c, 1 - q); }
  },
  thistle(g, x, y, r, c, c2, t, i) {
    for (let k = 0; k < 13; k++) { const a = -Math.PI / 2 + (k - 6) * 0.2 + Math.sin(t * 1.7 + i) * 0.03; g.lineStyle(Math.max(1, r * 0.17), k % 2 ? c : lit(c, 0.3), 1); g.lineBetween(x, y, x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15); disc(g, x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15, r * 0.09, c2); }
    disc(g, x, y + r * 0.3, r * 0.62, INK); disc(g, x, y + r * 0.3, r * 0.54, mixC(c, 0x3a6a3a, 0.7)); g.lineStyle(Math.max(1, r * 0.08), dim(mixC(c, 0x3a6a3a, 0.7), 0.35), 1); for (const s of [-0.3, 0, 0.3]) { g.lineBetween(x + s * r - r * 0.16, y + r * 0.1, x + s * r, y + r * 0.34); g.lineBetween(x + s * r + r * 0.16, y + r * 0.1, x + s * r, y + r * 0.34); }
  },
  bulb(g, x, y, r, c, c2, t, i) {
    const on = 0.65 + Math.sin(t * 5 + i * 1.7) * 0.25;
    disc(g, x, y, r * 1.55, c, 0.13 * on); disc(g, x, y, r * 0.96, dim(c, 0.5)); disc(g, x, y, r * 0.86, mixC(c, 0xffffff, on * 0.3)); disc(g, x, y, r * 0.56, lit(c, 0.55 * on));
    g.lineStyle(Math.max(1, r * 0.12), c2, 1); g.beginPath(); g.moveTo(x - r * 0.3, y + r * 0.4); g.lineTo(x - r * 0.16, y - r * 0.2); g.lineTo(x, y + r * 0.1); g.lineTo(x + r * 0.16, y - r * 0.2); g.lineTo(x + r * 0.3, y + r * 0.4); g.strokePath();
    g.fillStyle(0x6a6a74, 1); g.fillRect(x - r * 0.36, y + r * 0.72, r * 0.72, r * 0.4); oval(g, x - r * 0.36, y - r * 0.4, r * 0.34, r * 0.22, 0xffffff, 0.8);
  },
  star(g, x, y, r, c, c2, t, i) { const a = -Math.PI / 2 + Math.sin(t + i) * 0.2; poly(g, starPts(x, y, r * 1.18, 5, 0.5, a), dim(c, 0.5)); poly(g, starPts(x, y, r, 5, 0.48, a), c); poly(g, starPts(x, y, r * 0.55, 5, 0.5, a), c2); disc(g, x, y, r * 0.16, 0xffffff); },
  wheel(g, x, y, r, c, c2, t) {
    petals(g, x, y, r * 1.04, 16, dim(c, 0.14), t * 0.06 + 0.2, 0.34); petals(g, x, y, r * 0.94, 14, c, t * 0.06, 0.34);
    disc(g, x, y, r * 0.5, dim(c2, 0.45)); disc(g, x, y, r * 0.45, c2);
    for (let k = 0; k < 24; k++) { const a = k * 2.4, d = Math.sqrt(k / 24) * r * 0.4; disc(g, x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.045, k % 2 ? lit(c2, 0.5) : dim(c2, 0.4)); }
  },
  pitcher(g, x, y, r, c, c2, t, i) {
    const pts = (q: number): P[] => [{ x: x - r * 0.62 * q, y: y - r * 0.7 }, { x: x + r * 0.62 * q, y: y - r * 0.7 }, { x: x + r * 0.5 * q, y: y - r * 0.2 }, { x: x + r * 0.84 * q, y: y + r * 0.5 }, { x: x + r * 0.36 * q, y: y + r * q }, { x: x - r * 0.36 * q, y: y + r * q }, { x: x - r * 0.84 * q, y: y + r * 0.5 }, { x: x - r * 0.5 * q, y: y - r * 0.2 }];
    poly(g, pts(1.12), dim(c, 0.55)); poly(g, pts(1), c); poly(g, [pts(0.8)[7], pts(0.2)[1], pts(0.1)[3], pts(0.8)[6]], lit(c, 0.3), 0.8);
    oval(g, x, y - r * 0.7, r * 1.5, r * 0.5, dim(c, 0.4)); oval(g, x, y - r * 0.72, r * 1.2, r * 0.34, c2); oval(g, x + Math.sin(t * 2 + i) * r * 0.16, y - r * 0.74, r * 0.4, r * 0.1, 0xffffff, 0.8);
    oval(g, x + r * 0.5, y - r * 1.12, r * 1.06, r * 0.5, dim(c, 0.25)); oval(g, x + r * 0.46, y - r * 1.16, r * 0.84, r * 0.34, lit(c, 0.14));
  },
  quill(g, x, y, r, c, c2, t, i) {
    const a = -Math.PI / 2 + Math.sin(t * 1.5 + i) * 0.12 + (i % 2 ? 0.2 : -0.2), at = (k: number, w: number): P => ({ x: x + Math.cos(a) * k * r * 1.6 - Math.sin(a) * w * r, y: y + r * 0.6 + Math.sin(a) * k * r * 1.6 + Math.cos(a) * w * r });
    poly(g, [at(-0.1, 0), at(0.3, 0.44), at(0.8, 0.4), at(1.2, 0), at(0.8, -0.3), at(0.3, -0.34)], dim(c, 0.5)); poly(g, [at(0, 0), at(0.3, 0.34), at(0.8, 0.3), at(1.1, 0), at(0.8, -0.2), at(0.3, -0.25)], c);
    g.lineStyle(Math.max(1, r * 0.1), c2, 1); const p0 = at(-0.3, 0), p1 = at(1, 0); g.lineBetween(p0.x, p0.y, p1.x, p1.y); g.lineStyle(Math.max(1, r * 0.06), dim(c, 0.3), 1); for (const k of [0.3, 0.5, 0.7]) { const m = at(k, 0), q = at(k + 0.16, 0.28); g.lineBetween(m.x, m.y, q.x, q.y); } disc(g, p0.x, p0.y, r * 0.15, c2);
  },
  brush(g, x, y, r, c, c2, _t, i) {
    const cols = [c, c2, 0xffd23a, 0x6ae06a, 0xff7a3a, 0xa06aff], q = cols[i % 6];
    poly(g, [{ x: x - r * 0.52, y: y + r * 0.2 }, { x: x - r * 0.62, y: y - r * 0.5 }, { x, y: y - r * 1.4 }, { x: x + r * 0.62, y: y - r * 0.5 }, { x: x + r * 0.52, y: y + r * 0.2 }], dim(q, 0.5)); poly(g, [{ x: x - r * 0.4, y: y + r * 0.14 }, { x: x - r * 0.48, y: y - r * 0.46 }, { x, y: y - r * 1.2 }, { x: x + r * 0.48, y: y - r * 0.46 }, { x: x + r * 0.4, y: y + r * 0.14 }], q); oval(g, x - r * 0.14, y - r * 0.5, r * 0.24, r * 0.7, lit(q, 0.5));
    g.fillStyle(0x8a8a96, 1); g.fillRect(x - r * 0.46, y + r * 0.1, r * 0.92, r * 0.5); g.fillStyle(0xe0e4ec, 1); g.fillRect(x - r * 0.3, y + r * 0.1, r * 0.2, r * 0.5);
  },
  note(g, x, y, r, c, c2, t, i) {
    const b = Math.sin(t * 3 + i * 1.3) * r * 0.12;
    g.lineStyle(Math.max(1.5, r * 0.3), dim(c, 0.5), 1); g.lineBetween(x + r * 0.36, y + r * 0.5 + b, x + r * 0.36, y - r * 1.04 + b); g.lineStyle(Math.max(1, r * 0.16), c, 1); g.lineBetween(x + r * 0.36, y + r * 0.5 + b, x + r * 0.36, y - r * 1.02 + b);
    poly(g, [{ x: x + r * 0.34, y: y - r * 1.1 + b }, { x: x + r, y: y - r * 0.6 + b }, { x: x + r * 0.9, y: y - r * 0.1 + b }, { x: x + r * 0.36, y: y - r * 0.5 + b }], c2); oval(g, x - r * 0.06, y + r * 0.54 + b, r * 1.12, r * 0.84, dim(c, 0.5)); oval(g, x - r * 0.06, y + r * 0.52 + b, r * 0.94, r * 0.66, c); oval(g, x - r * 0.24, y + r * 0.38 + b, r * 0.3, r * 0.18, 0xffffff, 0.8);
  },
  kettle(g, x, y, r, c, c2, t, i, ripe) {
    poly(g, [{ x: x + r * 0.6, y: y + r * 0.1 }, { x: x + r * 1.34, y: y - r * 0.6 }, { x: x + r * 1.16, y: y - r * 0.72 }, { x: x + r * 0.5, y: y - r * 0.3 }], dim(c, 0.3)); g.lineStyle(Math.max(1.5, r * 0.18), c2, 1); g.beginPath(); g.arc(x, y - r * 0.56, r * 0.58, Math.PI, 0); g.strokePath();
    oval(g, x, y + r * 0.1, r * 2, r * 1.66, dim(c, 0.55)); oval(g, x, y + r * 0.08, r * 1.82, r * 1.48, c); oval(g, x - r * 0.3, y - r * 0.02, r * 0.7, r * 1.1, lit(c, 0.25), 0.8); oval(g, x, y - r * 0.6, r * 0.9, r * 0.3, c2); disc(g, x, y - r * 0.78, r * 0.15, c2);
    if (ripe) for (let k = 0; k < 3; k++) { const q = (t * 0.8 + k / 3 + i * 0.2) % 1; disc(g, x + r * 1.34 + q * r * 0.6, y - r * 0.72 - q * r * 1.3, r * (0.12 + q * 0.2), 0xffffff, 0.6 * (1 - q)); }
  },
  web(g, x, y, r, c, c2, t, i) {
    g.lineStyle(Math.max(1, r * 0.07), c, 0.95); for (let k = 0; k < 7; k++) { const a = k * TAU / 7 + i; g.lineBetween(x, y, x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.1); }
    for (const q of [0.35, 0.65, 0.95]) { g.beginPath(); for (let k = 0; k <= 7; k++) { const a = k * TAU / 7 + i; if (k) g.lineTo(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q); else g.moveTo(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q); } g.strokePath(); }
    const sy = y + Math.sin(t * 1.4 + i) * r * 0.5; ball(g, x, sy, r * 0.26, c2); disc(g, x - r * 0.08, sy, r * 0.06, 0xffffff); disc(g, x + r * 0.1, sy, r * 0.06, 0xffffff);
  },
  fangs(g, x, y, r, c, c2, t, i) {
    const o = 0.3 + Math.abs(Math.sin(t * 1.5 + i)) * 0.3;
    for (const s of [-1, 1]) { const cy = y + s * r * o * 0.7; oval(g, x, cy, r * 2.3, r * 1.3, dim(c, 0.5)); oval(g, x, cy + s * r * 0.06, r * 2.1, r * 1.1, s < 0 ? c : dim(c, 0.15)); oval(g, x, y + s * r * o * 0.34, r * 1.7, r * 0.5, 0x8a1a3a); }
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const px = x + (k - 2) * r * 0.36, py = y + s * r * o * 0.62; poly(g, [{ x: px - r * 0.13, y: py }, { x: px + r * 0.13, y: py }, { x: px, y: py - s * r * 0.4 }], c2); }
  },
  berry(g, x, y, r, c, c2, _t, i) { for (const [dx, dy, q] of [[-0.44, 0.2, 0.52], [0.46, 0.26, 0.5], [0, -0.36, 0.56]]) ball(g, x + dx * r, y + dy * r, r * q, (i + (dx > 0 ? 1 : 0)) % 4 === 3 ? c2 : c); },
  cap(g, x, y, r, c, c2, t, i) {
    oval(g, x, y + r * 0.14, r * 2.4, r * 0.66, dim(c, 0.55)); g.fillStyle(dim(c, 0.55), 1); g.slice(x, y + r * 0.1, r * 1.2, Math.PI, 0, false); g.fillPath(); g.fillStyle(c, 1); g.slice(x, y + r * 0.04, r * 1.08, Math.PI, 0, false); g.fillPath(); g.fillStyle(lit(c, 0.25), 0.9); g.slice(x - r * 0.1, y - r * 0.02, r * 0.8, Math.PI, Math.PI * 1.55, false); g.fillPath();
    for (const [dx, dy, q] of [[-0.5, -0.34, 0.16], [0.1, -0.68, 0.2], [0.56, -0.3, 0.14], [0.14, -0.22, 0.1]]) { disc(g, x + dx * r, y + dy * r, r * q, c2, 0.95); } disc(g, x, y, r * 1.6, c2, 0.05 + Math.sin(t * 2 + i) * 0.02);
  },
  puff(g, x, y, r, c, c2, t, i, ripe) {
    const b = 1 + Math.sin(t * 1.6 + i) * 0.05; ball(g, x, y, r * b, c); for (let k = 0; k < 8; k++) { const a = k * 2.4 + i, d = r * 0.66 * Math.sqrt((k + 1) / 9); disc(g, x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.09, c2); } oval(g, x, y - r * 0.86 * b, r * 0.4, r * 0.16, dim(c2, 0.4));
    if (ripe) { const q = (t * 0.4 + i * 0.23) % 1; for (let k = 0; k < 3; k++) disc(g, x + Math.sin(k * 2 + t) * r * 0.5 * q, y - r - q * r * 2, r * 0.1, c, 1 - q); }
  },
  atom(g, x, y, r, c, c2, t) {
    disc(g, x, y, r * 1.5, c, 0.1);
    for (let k = 0; k < 3; k++) { const a = k * TAU / 6; g.lineStyle(Math.max(1, r * 0.09), k === 1 ? c2 : c, 1); g.beginPath(); for (let j = 0; j <= 20; j++) { const q = j * TAU / 20, ex = Math.cos(q) * r * 1.15, ey = Math.sin(q) * r * 0.4, px = x + ex * Math.cos(a) - ey * Math.sin(a), py = y + ex * Math.sin(a) + ey * Math.cos(a); if (j) g.lineTo(px, py); else g.moveTo(px, py); } g.strokePath(); const q = t * 2.6 + k * 2, ex = Math.cos(q) * r * 1.15, ey = Math.sin(q) * r * 0.4; disc(g, x + ex * Math.cos(a) - ey * Math.sin(a), y + ex * Math.sin(a) + ey * Math.cos(a), r * 0.15, 0xffffff); }
    ball(g, x, y, r * 0.4, c2);
  },
  pillow(g, x, y, r, c, c2, t, i) {
    const b = 1 + Math.sin(t * 1.4 + i) * 0.04, pts = (q: number): P[] => [[-1, -0.7], [0, -0.5], [1, -0.7], [0.86, 0], [1, 0.7], [0, 0.52], [-1, 0.7], [-0.86, 0]].map(([dx, dy]) => ({ x: x + dx * r * q * b, y: y + dy * r * q }));
    poly(g, pts(1.14), dim(c, 0.45)); poly(g, pts(1), c); poly(g, pts(0.6), lit(c, 0.35)); g.lineStyle(Math.max(1, r * 0.09), c2, 1); g.strokePoints(pts(0.84), true); disc(g, x, y, r * 0.13, c2);
  },
  acorn(g, x, y, r, c, c2) { oval(g, x, y + r * 0.3, r * 1.36, r * 1.66, dim(c, 0.5)); oval(g, x, y + r * 0.28, r * 1.18, r * 1.46, c); oval(g, x - r * 0.24, y + r * 0.2, r * 0.3, r * 0.8, lit(c, 0.45)); oval(g, x, y - r * 0.32, r * 1.66, r * 0.86, dim(c2, 0.45)); oval(g, x, y - r * 0.36, r * 1.48, r * 0.68, c2); g.lineStyle(Math.max(1, r * 0.2), dim(c2, 0.3), 1); g.lineBetween(x, y - r * 0.6, x + r * 0.1, y - r * 1.06); },
  clock(g, x, y, r, c, c2, t) {
    petals(g, x, y, r * 1.3, 12, c2, 0, 0.3); disc(g, x, y, r * 0.84, dim(c2, 0.5)); disc(g, x, y, r * 0.74, c);
    for (let k = 0; k < 12; k++) { const a = k * TAU / 12; disc(g, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * (k % 3 ? 0.04 : 0.08), INK); } g.lineStyle(Math.max(1, r * 0.1), INK, 1); const m = t * 0.5, h = t * 0.5 / 12; g.lineBetween(x, y, x + Math.cos(m) * r * 0.54, y + Math.sin(m) * r * 0.54); g.lineBetween(x, y, x + Math.cos(h) * r * 0.34, y + Math.sin(h) * r * 0.34); disc(g, x, y, r * 0.1, 0xd03a3a);
  },
  rose(g, x, y, r, c, c2, t, i) {
    petals(g, x, y, r * 1.06, 5, dim(c, 0.14), i + Math.sin(t) * 0.04, 1, 0.92); petals(g, x, y, r * 0.78, 5, c, i + 0.6, 1, 0.92); disc(g, x, y, r * 0.42, dim(c, 0.3)); g.lineStyle(Math.max(1, r * 0.12), c2, 0.9); g.beginPath(); for (let k = 0; k <= 16; k++) { const a = k * 0.62 + i, d = r * (0.06 + k * 0.022); if (k) g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); else g.moveTo(x, y); } g.strokePath();
  },
  crown(g, x, y, r, c, c2, t, i) {
    const pts = (q: number): P[] => [[-0.86, 0.6], [-1, -0.5], [-0.46, 0.02], [0, -0.96], [0.46, 0.02], [1, -0.5], [0.86, 0.6]].map(([dx, dy]) => ({ x: x + dx * r * q, y: y + dy * r * q }));
    poly(g, pts(1.16), dim(c, 0.6)); poly(g, pts(1), c); poly(g, [pts(0.9)[0], pts(0.86)[1], pts(0.8)[2], pts(0.5)[6]], lit(c, 0.35), 0.7); g.fillStyle(c2, 1); g.fillRect(x - r * 0.84, y + r * 0.34, r * 1.68, r * 0.26);
    for (const [dx, dy] of [[-1, -0.6], [0, -1.06], [1, -0.6]]) ball(g, x + dx * r, y + dy * r, r * 0.17, c2); const q = (t * 0.7 + i * 0.3) % 1; poly(g, starPts(x + r * 0.3, y - r * 0.2, r * 0.3 * Math.sin(q * Math.PI), 4, 0.25, 0), 0xffffff);
  },
  squid(g, x, y, r, c, c2, t, i) {
    for (let k = 0; k < 5; k++) { const px = x + (k - 2) * r * 0.34, s = Math.sin(t * 2.4 + k + i) * r * 0.16; g.lineStyle(Math.max(1.5, r * 0.22), k % 2 ? c : dim(c, 0.2), 1); g.beginPath(); g.moveTo(px, y + r * 0.3); g.lineTo(px + s * 0.5, y + r * 0.8); g.lineTo(px + s, y + r * 1.2); g.strokePath(); }
    poly(g, [{ x: x - r * 0.86, y: y + r * 0.5 }, { x: x - r * 0.6, y: y - r * 0.5 }, { x, y: y - r * 1.06 }, { x: x + r * 0.6, y: y - r * 0.5 }, { x: x + r * 0.86, y: y + r * 0.5 }], dim(c, 0.5)); poly(g, [{ x: x - r * 0.72, y: y + r * 0.42 }, { x: x - r * 0.5, y: y - r * 0.44 }, { x, y: y - r * 0.88 }, { x: x + r * 0.5, y: y - r * 0.44 }, { x: x + r * 0.72, y: y + r * 0.42 }], c); oval(g, x - r * 0.24, y - r * 0.3, r * 0.3, r * 0.7, lit(c, 0.35)); for (const s of [-1, 1]) disc(g, x + s * r * 0.3, y + r * 0.2, r * 0.13, c2);
  },
  blade(g, x, y, r, c, c2) { poly(g, [{ x: x - r * 0.3, y: y + r }, { x: x - r * 0.4, y: y - r * 0.3 }, { x, y: y - r * 1.3 }, { x: x + r * 0.4, y: y - r * 0.3 }, { x: x + r * 0.3, y: y + r }], dim(c, 0.5)); poly(g, [{ x: x - r * 0.2, y: y + r * 0.9 }, { x: x - r * 0.28, y: y - r * 0.3 }, { x, y: y - r * 1.1 }, { x, y: y + r * 0.9 }], c); poly(g, [{ x: x + r * 0.2, y: y + r * 0.9 }, { x: x + r * 0.28, y: y - r * 0.3 }, { x, y: y - r * 1.1 }, { x, y: y + r * 0.9 }], c2); },
  moon(g, x, y, r, c, c2, t, i) { disc(g, x, y, r * 1.5, c2, 0.1); disc(g, x, y, r * 1.06, dim(c, 0.5)); disc(g, x, y, r * 0.96, dim(c, 0.3)); const q = 0.3 + Math.sin(t * 0.6 + i) * 0.16; g.fillStyle(c, 1); g.fillCircle(x - r * 0.1, y, r * 0.84); disc(g, x + r * (0.3 + q), y - r * 0.08, r * 0.66, dim(c, 0.34)); for (const [dx, dy, s] of [[-0.5, -0.2, 0.14], [-0.3, 0.4, 0.18], [-0.66, 0.2, 0.08]]) disc(g, x + dx * r, y + dy * r, r * s, c2, 0.55); },
};
export const drawHead = (g: G, h: Head, x: number, y: number, r: number, c: number, c2: number, t: number, i: number, ripe: boolean): void => { if (r > 0.6) HEADS[h](g, x, y, r, c, c2, t, i, ripe); };
