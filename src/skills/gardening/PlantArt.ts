import type Phaser from 'phaser';
import { drawBees } from '../../hub/GardenArt';
import { dim, hashStr, lit, mixC, mulberry } from '../../isles/art/IsleArt';
import type { PlantDef } from '../../isles/trades/Goods';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../elements/kits/ElementVisuals';
import { drawHead } from './HeadArt';

/** Every plant in the gardens, from a sprout to something worth picking: a body (`form`) with what it bears (`HeadArt`) on it. Feet at (x, y). */

type G = Phaser.GameObjects.Graphics;
type P = { x: number; y: number };
const TAU = Math.PI * 2;
export interface Stage {
  /** 0 to 1 of the way to ripe. */
  k: number; ripe: boolean; kills?: number;
  /** 1 is a plant in a bed. */
  size?: number;
  /** Leaves of a beanstalk, and how many are climbed. */
  leaves?: number; climbed?: number;
}

/** The plant alone. */
export function drawPlant(g: G, x: number, y: number, p: PlantDef, o: Stage, t: number): void {
  const k = Math.max(0.14, o.k), size = o.size ?? 1, s = (0.35 + k * 0.65) * size, ripe = o.ripe;
  g.fillStyle(0x000000, 0.28); g.fillEllipse(x, y + 3, 44 * s, 13 * s);
  if (k < 0.2) { sprout(g, x, y, p, size, k, t); return; }
  if (p.look.form === 'own') { ownLook(g, x, y, p, k, s, ripe, o.kills ?? 0, t); return; }
  FORMS[p.look.form](new Body(g, x, y, p, k, s, ripe, t, o));
}

/** The first shoots already say what it will be: how many leaves, which way they lean, and the colour of the tip. */
function sprout(g: G, x: number, y: number, p: PlantDef, size: number, k: number, t: number): void {
  const f = p.look.form, q = size * (0.7 + k * 1.6), n = f === 'rosette' || f === 'cabbage' ? 5 : f === 'bush' || f === 'vine' ? 4 : f === 'caps' ? 0 : f === 'stems' ? 3 : 2, sway = Math.sin(t * 1.6 + x) * 0.08;
  g.fillStyle(0x1a100a, 0.5); g.fillEllipse(x, y + 1, 20 * q, 8 * q);
  if (f === 'caps') { for (const [dx, h] of [[-7, 7], [6, 9], [0, 13]]) { g.fillStyle(0xe8e0d0, 1); g.fillRect(x + dx * q - 1.6 * q, y - h * q, 3.2 * q, h * q); g.fillStyle(dim(p.color, 0.4), 1); g.fillEllipse(x + dx * q, y - h * q, 10 * q, 7 * q); g.fillStyle(p.color, 1); g.fillEllipse(x + dx * q, y - h * q - 0.6 * q, 8 * q, 5 * q); } return; }
  if (f === 'maw') { drawCritterOrb(g, x, y - 7 * q, 7 * q, mixC(0x3a3030, p.color, 0.5), 1); drawCritterEyes(g, x, y - 7 * q, 7 * q, Math.sin(t) + 1.5, 1, { squint: 0.5 }); blade(g, x, y - 13 * q, -1.9, 9 * q, p.leaf); blade(g, x, y - 13 * q, -1.2, 9 * q, p.leaf); return; }
  for (let i = 0; i < n; i++) blade(g, x + (i - (n - 1) / 2) * 1.5 * q, y, -Math.PI / 2 + (i - (n - 1) / 2) * (1.9 / n) + sway, (15 - Math.abs(i - (n - 1) / 2) * 2) * q, i % 2 ? p.leaf : lit(p.leaf, 0.12));
  g.fillStyle(dim(p.color, 0.3), 1); g.fillCircle(x, y - 5 * q, 3.4 * q); g.fillStyle(p.color, 1); g.fillCircle(x, y - 5.4 * q, 2.4 * q);
}

function blade(g: G, x: number, y: number, a: number, l: number, c: number, fat = 0.24): void {
  const ca = Math.cos(a), sa = Math.sin(a), ex = x + ca * l, ey = y + sa * l, nx = -sa * l * fat, ny = ca * l * fat, mx = x + ca * l * 0.45, my = y + sa * l * 0.45;
  g.fillStyle(dim(c, 0.38), 1); g.fillTriangle(x, y, mx + nx, my + ny, ex, ey); g.fillStyle(c, 1); g.fillTriangle(x, y, mx - nx, my - ny, ex, ey); g.lineStyle(Math.max(0.8, l * 0.035), lit(c, 0.3), 0.7); g.lineBetween(x, y, x + ca * l * 0.85, y + sa * l * 0.85);
}

/** What all the forms share: a bend in the wind, a stem that can curve, and heads that swell as the plant ripens. */
class Body {
  readonly rng: () => number;
  /** 0 until the leaves are done, 1 when it is ripe. */
  readonly open: number;
  constructor(readonly g: G, readonly x: number, readonly y: number, readonly p: PlantDef, readonly k: number, readonly s: number, readonly ripe: boolean, readonly t: number, readonly o: Stage) {
    this.rng = mulberry(hashStr(p.id)); this.open = Math.max(0, Math.min(1, (k - 0.35) / 0.6));
  }
  get h(): number { return this.p.look.h * this.s; }
  sway(h: number, i = 0): number { return Math.sin(this.t * 1.3 + this.x + i * 0.7) * 0.045 * h; }
  /** A curved stem from the ground. Returns its tip. */
  stem(x0: number, y0: number, x1: number, y1: number, bend: number, w: number, c = this.p.leaf): P {
    const { g } = this, pts: P[] = [], sw = this.sway(y0 - y1, x1);
    for (let i = 0; i <= 7; i++) { const q = i / 7; pts.push({ x: x0 + (x1 - x0) * q + Math.sin(q * Math.PI) * bend + sw * q * q, y: y0 + (y1 - y0) * q }); }
    for (const [ww, col] of [[w + 1.8, dim(c, 0.55)], [w, c]] as const) { g.lineStyle(ww, col, 1); for (let i = 1; i < pts.length; i++) g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y); }
    return pts[7];
  }
  /** `i` picks colours and keeps the heads out of step. Buds first, then the real thing. */
  head(x: number, y: number, r: number, i: number): void {
    const { g, p, open, t, ripe } = this, q = r * this.s;
    if (open <= 0) return;
    if (open < 0.35) { const b = q * (0.3 + open); g.fillStyle(dim(p.leaf, 0.4), 1); g.fillEllipse(x, y, b * 1.5, b * 1.9); g.fillStyle(lit(p.leaf, 0.1), 1); g.fillEllipse(x, y, b * 1.2, b * 1.6); g.fillStyle(p.color, 1); g.fillEllipse(x, y - b * 0.5, b * 0.7, b * 0.8); return; }
    drawHead(g, p.look.head, x, y, q * (0.45 + open * 0.55) * (ripe ? 1 + Math.sin(t * 2.4 + i * 1.9) * 0.035 : 1), p.color, p.look.c2, t, i, ripe);
  }
  leaf(x: number, y: number, a: number, l: number, c = this.p.leaf, fat?: number): void { blade(this.g, x, y, a, l * this.s, c, fat); }
  /** A clump of leaves, lit from the upper left. */
  clump(x: number, y: number, r: number, c: number): void { const { g } = this; g.fillStyle(dim(c, 0.48), 1); g.fillCircle(x, y, r + 1.4); g.fillStyle(dim(c, 0.12), 1); g.fillCircle(x, y, r); g.fillStyle(lit(c, 0.12), 1); g.fillCircle(x - r * 0.24, y - r * 0.26, r * 0.62); g.fillStyle(lit(c, 0.34), 0.85); g.fillCircle(x - r * 0.4, y - r * 0.42, r * 0.22); }
  /** A trunk that widens at the foot, with bark. */
  trunk(h: number, w: number, c: number): void {
    const { g, x, y } = this, sw = this.sway(h) * 0.4, pts = (q: number): P[] => [{ x: x - w * 1.25 * q, y: y + 2 }, { x: x - w * 0.6 * q, y: y - h * 0.25 }, { x: x - w * 0.45 * q + sw, y: y - h }, { x: x + w * 0.45 * q + sw, y: y - h }, { x: x + w * 0.6 * q, y: y - h * 0.25 }, { x: x + w * 1.25 * q, y: y + 2 }];
    g.fillStyle(dim(c, 0.55), 1); g.fillPoints(pts(1.2), true); g.fillStyle(c, 1); g.fillPoints(pts(1), true); g.fillStyle(lit(c, 0.2), 0.7); g.fillPoints([pts(0.8)[0], pts(0.8)[1], pts(0.8)[2], { x: x + sw, y: y - h }, { x, y: y - h * 0.25 }, { x: x - w * 0.3, y }], true);
    g.lineStyle(1.4, dim(c, 0.4), 0.8); for (let i = 1; i < 6; i++) { const q = i / 6, yy = y - h * q; g.lineBetween(x - w * 0.4 + sw * q, yy, x - w * 0.05 + sw * q, yy - 3); g.lineBetween(x + w * 0.1 + sw * q, yy - 5, x + w * 0.38 + sw * q, yy - 2); }
  }
}
const BARK: Record<string, number> = { heartoak: 0x9a4a34, ironoak: 0x5a5e68, pillowpoplar: 0xd8d0c0, rubbertree: 0xa08a78, silkspinner: 0x6a5a72, gravewillow: 0x5a4a5a, songcedar: 0xb0703a, dawnweaver: 0xe0b080 };

const FORMS: Record<PlantDef['look']['form'], (b: Body) => void> = {
  own() { /* drawn by hand below */ },
  stems(b) {
    const { x, y, p, s, h } = b, n = p.look.n, order = Array.from({ length: n }, (_, i) => i).sort((i, j) => Math.abs(j - (n - 1) / 2) - Math.abs(i - (n - 1) / 2)), w = 15 + n * 2.6;
    for (const i of order) {
      const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, hh = h * (1 - Math.abs(u) * 0.3 - (i % 2) * 0.1), tip = b.stem(x + u * w * 0.3 * s, y, x + u * w * s, y - hh, u * 5 * s, 2.6 * s + 0.6);
      for (const q of [0.3, 0.56]) b.leaf(x + u * w * s * (0.3 + q * 0.6), y - hh * q, (i % 2 ? -0.5 : Math.PI + 0.5) + (q > 0.5 ? (i % 2 ? -0.3 : 0.3) : 0), 13);
      b.head(tip.x, tip.y, Math.max(7.5, 12.5 - n * 0.8), i);
    }
  },
  bush(b) {
    const { x, y, p, s, h, rng } = b, n = p.look.n, r = h * 0.34;
    for (const [dx, dy, q] of [[-0.95, 0.42, 0.72], [0.95, 0.42, 0.72], [-0.5, 1.02, 0.84], [0.56, 1, 0.82], [0, 0.62, 1.06], [0.04, 1.5, 0.72]]) b.clump(x + dx * r * 1.15 + b.sway(h, dx) * dy * 0.5, y - dy * r * 1.1 - 2, r * q, p.leaf);
    for (let i = 0; i < 9; i++) b.leaf(x + (rng() - 0.5) * r * 3, y - rng() * h * 0.9, -Math.PI / 2 + (rng() - 0.5) * 2.4, 9, lit(p.leaf, 0.16));
    for (let i = 0; i < n; i++) { const a = -Math.PI * (0.06 + 0.88 * (i + 0.5) / n), d = i % 2 ? 0.96 : 0.5; b.head(x + Math.cos(a) * r * 1.75 * d + b.sway(h, i) * 0.6, y - r * 0.5 + Math.sin(a) * r * 1.6 * d, Math.max(7, 11.5 - n * 0.55), i); } void s;
  },
  rosette(b) {
    const { x, y, p, s, h } = b;
    for (const [n, l, c] of [[9, 29, dim(p.leaf, 0.2)], [7, 23, p.leaf]] as const) for (let i = 0; i < n; i++) { const a = -Math.PI * (0.03 + 0.94 * i / (n - 1)); b.leaf(x + Math.cos(a) * 3 * s, y - 1, a, l * (0.85 + Math.abs(Math.cos(a)) * 0.25), c, 0.2); }
    const big = p.look.h >= 70 ? 21 : p.look.h >= 54 ? 17.5 : 14.5, tip = b.stem(x, y - 2, x, y - h + big * s * 0.6, 3 * s, 4.4 * s);
    for (const q of [0.45, 0.66]) { b.leaf(x, y - h * q, -0.5, 15); b.leaf(x, y - h * q, Math.PI + 0.5, 15); }
    for (let i = 0; i < 5 && b.open > 0.1; i++) b.leaf(tip.x, tip.y + 2, -Math.PI / 2 + (i - 2) * 0.75, big * 0.95, dim(p.leaf, 0.1));
    b.head(tip.x, tip.y - 2 * s, big, 0);
  },
  vine(b) {
    const { g, x, y, p, s } = b, n = p.look.n, reach = 22 * s;
    for (const d of [-1, 1]) { let px = x, py = y - 2; for (let i = 1; i <= 6; i++) { const nx = x + d * reach * i / 4.4, ny = y - 2 + Math.sin(i * 1.5 + d) * 4 * s; g.lineStyle(4 * s + 1.4, dim(p.leaf, 0.5), 1); g.lineBetween(px, py, nx, ny); g.lineStyle(3.2 * s, p.leaf, 1); g.lineBetween(px, py, nx, ny); px = nx; py = ny; b.leaf(px, py, d > 0 ? -1 - (i % 2) * 0.5 : -2.1 + (i % 2) * 0.5, 15, i % 2 ? p.leaf : lit(p.leaf, 0.12), 0.42); } g.lineStyle(1.6 * s, lit(p.leaf, 0.2), 1); g.beginPath(); for (let i = 0; i < 12; i++) { const a = i * 0.55, r = (6 - i * 0.45) * s; if (i) g.lineTo(px + d * (4 * s + Math.cos(a) * r), py - 6 * s - Math.sin(a) * r); else g.moveTo(px, py); } g.strokePath(); }
    b.leaf(x, y - 3, -1.9, 22, p.leaf, 0.36); b.leaf(x, y - 3, -1.2, 22, lit(p.leaf, 0.1), 0.36);
    for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; b.head(x + u * 27 * s, y - (i % 2 ? 9 : 14) * s, 12.5 - n * 0.4, i); }
  },
  trellis(b) {
    const { g, x, y, p, s, h } = b, w = 22 * s, wood = 0x9a7048, n = p.look.n;
    const bar = (x0: number, y0: number, x1: number, y1: number, q: number): void => { g.lineStyle(q + 1.8, dim(wood, 0.55), 1); g.lineBetween(x0, y0, x1, y1); g.lineStyle(q, wood, 1); g.lineBetween(x0, y0, x1, y1); };
    for (const u of [-1, 0, 1]) bar(x + u * w, y, x + u * w * 0.86, y - h - 4 * s, 3.2 * s); for (let i = 0; i < 3; i++) bar(x - w * 1.08, y - h * (0.26 + i * 0.34), x + w * 1.08, y - h * (0.28 + i * 0.34), 2.4 * s);
    for (const d of [-1, 1]) { let px = x + d * 5 * s, py = y; for (let i = 1; i <= 8; i++) { const q = i / 8 * Math.min(1, b.k * 1.3), nx = x + Math.sin(i * 1.25 * d + d) * w * 0.9, ny = y - h * q; g.lineStyle(3.2 * s + 1, dim(p.leaf, 0.5), 1); g.lineBetween(px, py, nx, ny); g.lineStyle(2.6 * s, p.leaf, 1); g.lineBetween(px, py, nx, ny); b.leaf(nx, ny, i % 2 ? -0.5 : 3.6, 12, i % 2 ? p.leaf : lit(p.leaf, 0.14), 0.36); px = nx; py = ny; } }
    for (let i = 0; i < n; i++) b.head(x + ((i * 2 + 1) / n - 1) * w * 1.02, y - h * (i % 2 ? 0.38 : 0.78) + (i % 3) * 3 * s, Math.max(7, 11 - n * 0.4), i);
  },
  tree(b) {
    const { x, y, p, s, h, t } = b, c = p.leaf, r = h * 0.25, top = y - h * 0.68;
    b.trunk(h * 0.62, 8 * s, BARK[p.id] ?? 0x7a5638);
    for (const d of [-1, 1]) b.stem(x, y - h * 0.38, x + d * r * 1.1, top + r * 0.3, 0, 4 * s, BARK[p.id] ?? 0x7a5638);
    for (const [dx, dy, q] of [[-1.25, 0.25, 0.86], [1.25, 0.22, 0.86], [-0.66, -0.5, 0.95], [0.7, -0.5, 0.92], [0, 0.1, 1.15], [0, -1, 0.82]]) b.clump(x + dx * r + b.sway(h, dx) * 0.8, top + dy * r, r * q, (dx + dy) > 0.9 ? dim(c, 0.1) : c);
    for (let i = 0; i < p.look.n; i++) { const a = i * 2.4 + 0.5, d = Math.sqrt((i + 0.6) / p.look.n); b.head(x + Math.cos(a) * r * 1.5 * d + b.sway(h, i), top + Math.sin(a) * r * 0.95 * d, 7.4, i); } void t;
  },
  poplar(b) {
    const { x, y, p, h, s } = b, c = p.leaf; b.trunk(h * 0.5, 6.4 * s, BARK[p.id] ?? 0xd8d0c0);
    for (const [dx, dy, q] of [[0, 0.3, 0.16], [-0.1, 0.44, 0.17], [0.1, 0.5, 0.17], [-0.05, 0.62, 0.155], [0.07, 0.72, 0.14], [0, 0.84, 0.115], [0, 0.95, 0.075]]) b.clump(x + dx * h + b.sway(h, dy) * dy, y - dy * h, h * q, dy > 0.6 ? lit(c, 0.06) : c);
    for (let i = 0; i < p.look.n; i++) { const q = 0.26 + 0.6 * i / (p.look.n - 1); b.head(x + (i % 2 ? 1 : -1) * h * (0.17 - q * 0.1) + b.sway(h, i) * q, y - h * q, 8, i); }
  },
  willow(b) {
    const { g, x, y, p, h, s, t } = b, top = y - h * 0.8, r = h * 0.2; b.trunk(h * 0.72, 8 * s, BARK[p.id] ?? 0x5a4a5a);
    for (const [dx, dy, q] of [[-1, 0.1, 0.8], [1, 0.1, 0.8], [0, -0.35, 1.05]]) b.clump(x + dx * r * 1.1 + b.sway(h) * 0.6, top + dy * r, r * q, p.leaf);
    for (let i = 0; i < 11; i++) { const u = i / 5 - 1, x0 = x + u * r * 1.85, y0 = top + Math.abs(u) * r * 0.5, l = h * (0.34 + (i % 3) * 0.09) * Math.min(1, b.k * 1.3); let px = x0, py = y0; for (let j = 1; j <= 5; j++) { const nx = x0 + u * 3 * s + Math.sin(t * 1.3 + i * 0.6 + j * 0.5) * j * 0.9 * s, ny = y0 + l * j / 5; g.lineStyle(2.2 * s, j % 2 ? p.leaf : lit(p.leaf, 0.14), 1); g.lineBetween(px, py, nx, ny); g.fillStyle(lit(p.leaf, 0.1), 1); g.fillEllipse(nx + (j % 2 ? 2 : -2) * s, ny, 4.4 * s, 6 * s); px = nx; py = ny; } }
    for (let i = 0; i < p.look.n; i++) { const u = p.look.n > 1 ? i / (p.look.n - 1) * 2 - 1 : 0; b.head(x + u * r * 1.5, top + r * (0.9 + (i % 2) * 0.9), 8.5, i); }
  },
  cedar(b) {
    const { g, x, y, p, h, s } = b; b.trunk(h * 0.9, 6.6 * s, BARK[p.id] ?? 0xa86a3a);
    for (let i = 0; i < 4; i++) { const yy = y - h * (0.28 + i * 0.19), w = h * (0.34 - i * 0.065), sw = b.sway(h, i) * (i + 1) * 0.22; for (const [dy, c] of [[3, dim(p.leaf, 0.5)], [0, p.leaf]] as const) g.fillStyle(c, 1).fillPoints([{ x: x + sw, y: yy - h * 0.2 + dy }, { x: x + w * 0.6 + sw, y: yy - h * 0.05 + dy }, { x: x + w + sw, y: yy + h * 0.025 + dy }, { x: x + w * 0.5 + sw, y: yy + h * 0.01 + dy }, { x: x + sw, y: yy + h * 0.045 + dy }, { x: x - w * 0.5 + sw, y: yy + h * 0.01 + dy }, { x: x - w + sw, y: yy + h * 0.025 + dy }, { x: x - w * 0.6 + sw, y: yy - h * 0.05 + dy }], true); g.fillStyle(lit(p.leaf, 0.2), 0.8); g.fillTriangle(x + sw, yy - h * 0.19, x - w * 0.2 + sw, yy - h * 0.02, x - w * 0.84 + sw, yy + h * 0.012); }
    for (let i = 0; i < p.look.n; i++) { const lv = Math.floor(i / 2), d = i % 2 ? 1 : -1; b.head(x + d * h * (0.27 - lv * 0.07) + b.sway(h, lv), y - h * (0.24 + lv * 0.2), 7.6, i); }
  },
  spring(b) {
    const { g, x, y, p, h, s, t } = b, bark = BARK[p.id] ?? 0xa08a78, bounce = Math.sin(t * 2.2 + x) * 0.03 + 1, hh = h * 0.62 * bounce, turns = 5;
    for (const [w, c] of [[9 * s, dim(bark, 0.55)], [6 * s, bark], [2 * s, lit(bark, 0.3)]] as const) { g.lineStyle(w, c, 1); g.beginPath(); for (let i = 0; i <= 50; i++) { const q = i / 50, a = q * turns * TAU, px = x + Math.sin(a) * (11 - q * 4) * s, py = y - q * hh + Math.cos(a) * 3 * s; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.strokePath(); }
    const top = y - hh - h * 0.12, r = h * 0.19; for (const [dx, dy, q] of [[-1.2, 0.3, 0.9], [1.2, 0.3, 0.9], [0, 0.2, 1.1], [-0.6, -0.5, 0.8], [0.6, -0.5, 0.8]]) b.clump(x + dx * r, top + dy * r, r * q, p.leaf);
    for (let i = 0; i < p.look.n; i++) { const u = i / (p.look.n - 1) * 2 - 1; b.head(x + u * r * 1.9, top + r * (0.9 - Math.abs(u) * 0.2), 7.5, i); }
  },
  caps(b) {
    const { g, x, y, p, s, h } = b, n = p.look.n;
    const at = Array.from({ length: n }, (_, i) => { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; return { x: x + u * 25 * s, d: Math.abs(u), i }; }).sort((a, c) => c.d - a.d);
    for (const q of at) { const hh = h * (0.95 - q.d * 0.45 - (q.i % 2) * 0.14), r = (14 - n * 0.7) * (1 - q.d * 0.22), w = r * 0.46 * s, tip = { x: q.x + b.sway(hh, q.i) * 0.6, y: y - hh }; g.fillStyle(dim(0xe8e0d0, 0.5), 1); g.fillPoints([{ x: q.x - w * 1.3 - 1, y: y + 2 }, { x: tip.x - w * 0.7 - 1, y: tip.y }, { x: tip.x + w * 0.7 + 1, y: tip.y }, { x: q.x + w * 1.3 + 1, y: y + 2 }], true); g.fillStyle(mixC(0xe8e0d0, p.leaf, 0.4), 1); g.fillPoints([{ x: q.x - w * 1.2, y: y + 1 }, { x: tip.x - w * 0.6, y: tip.y }, { x: tip.x + w * 0.6, y: tip.y }, { x: q.x + w * 1.2, y: y + 1 }], true); g.fillStyle(0xffffff, 0.3); g.fillRect(tip.x - w * 0.4, tip.y, w * 0.34, hh * 0.9);
      // A mushroom has its cap from the start: only the glow comes later.
      drawHead(g, p.look.head, tip.x, tip.y, r * s * (0.7 + b.open * 0.3), b.ripe ? p.color : mixC(p.leaf, p.color, 0.3 + b.open * 0.6), p.look.c2, b.t, q.i, b.ripe); }
    for (const d of [-1, 1]) b.leaf(x + d * 12 * s, y, d > 0 ? -0.5 : 3.6, 12, dim(p.leaf, 0.2));
  },
  stalk(b) {
    const { g, x, y, p, s, h, t, o } = b, leaves = o.leaves ?? 4, hh = h * (0.45 + 0.55 * b.k) * (0.8 + leaves * 0.07), c = p.leaf;
    const at = (q: number, d: number): P => ({ x: x + Math.sin(q * 9 + d * Math.PI) * 9 * s * (1 - q * 0.5) + Math.sin(t * 0.8 + q * 2) * 5 * q * s, y: y - q * hh });
    for (const d of [0, 1]) for (const [w, col] of [[9 * s, dim(c, 0.5)], [6.4 * s, d ? c : lit(c, 0.12)]] as const) { g.lineStyle(w, col, 1); g.beginPath(); for (let i = 0; i <= 30; i++) { const a = at(i / 30, d); if (i) g.lineTo(a.x, a.y); else g.moveTo(a.x, a.y); } g.strokePath(); }
    for (let i = 0; i < leaves; i++) { const q = (i + 1) / (leaves + 0.4), a = at(q, i % 2), d = i % 2 ? 1 : -1, w = (38 - i * 3) * s * Math.min(1, b.k * 1.4), done = i < (o.climbed ?? 0); g.fillStyle(dim(c, 0.5), 1); g.fillEllipse(a.x + d * w * 0.5, a.y + 2, w * 1.1, 13 * s); g.fillStyle(done ? 0xffe07a : lit(c, 0.14), 1); g.fillEllipse(a.x + d * w * 0.5, a.y, w, 10 * s); g.lineStyle(1.4, dim(c, 0.3), 1); g.lineBetween(a.x, a.y, a.x + d * w * 0.94, a.y);
      if (b.ripe && !done) { const e = a.x + d * w * 0.56, bob = Math.sin(t * 3 + i * 2) * 1.4; drawCritterOrb(g, e, a.y - 9 * s + bob, 7 * s, [0xffa0c0, 0xa0c8ff, 0xffd27a, 0xc0a0ff, 0xff8a6a, 0xffffff][i % 6], 1); drawCritterEyes(g, e, a.y - 9 * s + bob, 7 * s, d > 0 ? 2.6 : 0.5, 1); } }
    for (let i = 0; i < 3; i++) { const a = at(0.3 + i * 0.27, 1); b.head(a.x + (i % 2 ? -12 : 12) * s, a.y + 8 * s, 7, i); }
    // It goes up into a cloud of its own.
    const a = at(1, 0); g.fillStyle(0xffffff, 0.9 * b.k); for (const [dx, dy, r] of [[-20, 2, 12], [20, 2, 12], [-8, -5, 15], [10, -4, 14], [0, 5, 13]]) g.fillCircle(a.x + dx * s + Math.sin(t * 0.5) * 3, a.y + dy * s, r * s);
  },
  cabbage(b) {
    const { g, x, y, p, s } = b, n = 9;
    for (const [q, c] of [[1.1, dim(p.leaf, 0.25)], [0.86, p.leaf], [0.62, lit(p.leaf, 0.18)]] as const) for (let i = 0; i < n; i++) { const a = -Math.PI * (0.02 + 0.96 * i / (n - 1)) + (q < 1 ? 0.12 : 0), l = 31 * s * q, cx = x + Math.cos(a) * l * 0.62, cy = y - 7 * s + Math.sin(a) * l * 0.5; g.fillStyle(dim(c, 0.4), 1); g.fillEllipse(cx, cy, l * 0.84, l * 0.72); g.fillStyle(c, 1); g.fillEllipse(cx, cy - 1, l * 0.74, l * 0.62); g.lineStyle(1.3, lit(c, 0.4), 0.8); g.lineBetween(x, y - 5 * s, cx, cy); }
    b.head(x, y - 21 * s, 16.5, 0);
  },
  arch(b) {
    const { x, y, p, s, h } = b, n = p.look.n;
    for (const a of [-2.7, -0.45, -2.2, -0.95]) b.leaf(x, y, a, 22);
    for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1, lv = Math.floor(i / 2), hh = h * (1 - lv * 0.24), w = (16 + lv * 9 + (n % 2 && i === n - 1 ? -12 : 0)) * s, top = b.stem(x + d * 2 * s, y, x + d * w * 0.7, y - hh, -d * 6 * s, 3 * s), r = Math.max(8, 12.5 - n * 0.6); b.stem(top.x, top.y, top.x + d * 8 * s, top.y + 9 * s, d * 4 * s, 2 * s); b.head(top.x + d * 8 * s, top.y + (10 + r * 0.7) * s, r, i); }
  },
  maw(b) {
    // A mouth on a stalk, with a collar of whatever it is called after. It looks at you.
    const { g, x, y, p, s, h, t, ripe } = b, kills = b.o.kills ?? 0, tip = b.stem(x, y, x, y - h * 0.72, 7 * s * Math.sin(t), 7 * s), r = 15.5 * s, c = p.color;
    for (let i = 0; i < 4; i++) b.leaf(x, y - 3, i < 2 ? 3.4 + i * 0.4 : -0.3 - (i - 2) * 0.4, 25, p.leaf);
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.95 + 1.1 * i / 8), q = 1.15; if (p.look.head === 'rose') { g.fillStyle(dim(c, 0.35), 1); g.fillEllipse(tip.x + Math.cos(a) * r * q, tip.y + Math.sin(a) * r * q, r * 0.95, r * 0.85); g.fillStyle(i % 2 ? p.look.c2 : lit(c, 0.1), 1); g.fillEllipse(tip.x + Math.cos(a) * r * q, tip.y + Math.sin(a) * r * q, r * 0.76, r * 0.66); } else if (p.look.head === 'quill') blade(g, tip.x + Math.cos(a) * r * 0.7, tip.y + Math.sin(a) * r * 0.7, a, r * 1.5, p.look.c2, 0.2); else if (p.look.head === 'bulb') { const on = i / 9 <= kills / (p.kills ?? 1); g.fillStyle(0x3a3a44, 1); g.fillCircle(tip.x + Math.cos(a) * r * 1.35, tip.y + Math.sin(a) * r * 1.35, r * 0.28); g.fillStyle(on ? p.look.c2 : 0x6a5a5a, 1); g.fillCircle(tip.x + Math.cos(a) * r * 1.35, tip.y + Math.sin(a) * r * 1.35, r * 0.2); } else { blade(g, tip.x + Math.cos(a) * r * 0.7, tip.y + Math.sin(a) * r * 0.7, a + Math.sin(t * 2 + i) * 0.06, r * (i === 2 || i === 6 ? 1.35 : 0.8), i % 2 ? c : lit(c, 0.2), 0.34); } }
    drawCritterOrb(g, tip.x, tip.y, r, mixC(dim(c, 0.5), c, b.k), 1);
    const gape = r * (0.5 + Math.abs(Math.sin(t * 1.8)) * 0.28); g.fillStyle(0x1a0408, 1); g.fillEllipse(tip.x, tip.y + r * 0.42, r * 1.36, gape); g.fillStyle(0xd84a5a, 1); g.fillEllipse(tip.x, tip.y + r * 0.42 + gape * 0.24, r * 0.7, gape * 0.4); g.fillStyle(0xf8f0e0, 1); for (let i = 0; i < 6; i++) { const px = tip.x - r * 0.52 + i * r * 0.208; g.fillTriangle(px - r * 0.11, tip.y + r * 0.24, px + r * 0.11, tip.y + r * 0.24, px, tip.y + r * 0.5); }
    drawCritterEyes(g, tip.x, tip.y - r * 0.15, r * 0.95, Math.sin(t * 0.7) * 0.8 + 1.2, 1, { brow: ripe ? -0.3 : 0.5 }); drawCritterGlint(g, tip.x, tip.y, r, 1);
    const n = p.kills ?? 1; for (let i = 0; i < n; i++) { const px = x + (i - (n - 1) / 2) * 5.4 * s, py = y + 7 * s; g.fillStyle(0x140408, 0.8); g.fillCircle(px, py, 2.7 * s); g.fillStyle(i < kills ? 0xff3a4a : 0x6a5a5a, 1); g.fillCircle(px, py, 1.9 * s); }
  },
};

/** The first seven, each with a body nothing else has. */
function ownLook(g: G, x: number, y: number, p: PlantDef, k: number, s: number, ripe: boolean, kills: number, t: number): void {
  const sway = Math.sin(t * 1.4 + x) * 2.5 * s, c = p.color, leaf = p.leaf;
  const stem = (dx: number, h: number, w = 3): [number, number] => { const tx = x + dx * Math.max(1, s) + sway, ty = y - h * s; g.lineStyle(w * Math.max(1, s) + 1.6, dim(leaf, 0.55), 1); g.lineBetween(x + dx * 0.5, y, tx, ty); g.lineStyle(w * Math.max(1, s), leaf, 1); g.lineBetween(x + dx * 0.5, y, tx, ty); return [tx, ty]; };
  const blade = (px: number, py: number, a: number, l: number, col = leaf): void => { const ex = px + Math.cos(a) * l * s, ey = py + Math.sin(a) * l * s, nx = -Math.sin(a) * l * 0.22 * s, ny = Math.cos(a) * l * 0.22 * s, mx = (px + ex) / 2, my = (py + ey) / 2; g.fillStyle(dim(col, 0.35), 1); g.fillTriangle(px, py, mx + nx * 1.2, my + ny * 1.2, ex, ey); g.fillStyle(col, 1); g.fillTriangle(px, py, mx - nx * 1.2, my - ny * 1.2, ex, ey); };
  switch (p.id) {
    case 'ashbloom':
      for (const [dx, h] of [[-15, 30], [14, 34], [0, 46]]) {
        const [tx, ty] = stem(dx, h); blade(x + dx * 0.7, y - h * s * 0.4, dx < 0 ? 3.5 : -0.4, 14);
        const n = 7, open = Math.min(1, k * 1.25), r = 12 * s * open;
        for (let i = 0; i < n; i++) { const a = i * TAU / n + t * 0.15; g.fillStyle(dim(0x9a8a80, 0.25), 1); g.fillEllipse(tx + Math.cos(a) * r, ty + Math.sin(a) * r * 0.7, 11 * s, 8 * s); g.fillStyle(i % 2 ? 0xb8a89c : 0xa09088, 1); g.fillEllipse(tx + Math.cos(a) * r * 0.9, ty + Math.sin(a) * r * 0.62, 8 * s, 6 * s); }
        g.fillStyle(dim(c, 0.3), 1); g.fillCircle(tx, ty, 6 * s); g.fillStyle(c, 1); g.fillCircle(tx, ty - 1, 4.4 * s); g.fillStyle(0xffe08a, ripe ? 0.8 + Math.sin(t * 5 + dx) * 0.2 : 0.4); g.fillCircle(tx, ty - 1, 2.4 * s);
      } break;
    case 'emberpepper': {
      const [tx, ty] = stem(0, 44, 4);
      for (let i = 0; i < 6; i++) blade(x + sway * i / 6, y - i * 7 * s, i % 2 ? -0.35 : 3.5, 22 - i * 1.6);
      for (const [dx, dy] of [[-16, 0.35], [15, 0.45], [-9, 0.75], [11, 0.82], [1, 0.55]]) { const px = x + dx * s + sway * dy, py = y - 44 * s * dy, r = 5 * s * k; g.lineStyle(2, dim(leaf, 0.3), 1); g.lineBetween(px, py - r * 1.6, x + sway * dy, py - r * 2.4); g.fillStyle(dim(c, 0.45), 1); g.fillEllipse(px, py, r * 2, r * 3); g.fillTriangle(px - r, py + r * 0.5, px + r, py + r * 0.5, px + r * 0.6, py + r * 2.8); g.fillStyle(ripe ? c : mixC(0x7aa03a, c, k), 1); g.fillEllipse(px - r * 0.1, py - r * 0.1, r * 1.5, r * 2.4); g.fillStyle(0xffffff, 0.6); g.fillEllipse(px - r * 0.4, py - r * 0.6, r * 0.4, r * 0.8); }
      blade(tx, ty, -1.9, 12); blade(tx, ty, -1.2, 12); break;
    }
    case 'brandroot': {
      const w = 44 * s, h = 26 * s;
      g.fillStyle(dim(c, 0.6), 1); g.fillEllipse(x, y - h * 0.3, w, h * 1.2); g.fillStyle(dim(c, 0.25), 1); g.fillEllipse(x, y - h * 0.4, w * 0.88, h); g.fillStyle(c, 1); g.fillEllipse(x - w * 0.05, y - h * 0.5, w * 0.66, h * 0.66);
      g.lineStyle(2, dim(c, 0.5), 0.9); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x, y - h * 1.1 + i * h * 0.3, w * 0.36, 0.7, 2.44); g.strokePath(); }
      // The King's brand comes up in its skin by itself.
      g.lineStyle(2.4, ripe ? 0xffd27a : dim(c, 0.55), 1); g.strokeCircle(x, y - h * 0.45, h * 0.2); g.lineBetween(x, y - h * 0.75, x, y - h * 0.14); g.lineBetween(x - h * 0.28, y - h * 0.45, x + h * 0.28, y - h * 0.45);
      for (let i = 0; i < 7; i++) blade(x + (i - 3) * 2 + sway * 0.3, y - h * 0.85, -Math.PI / 2 + (i - 3) * 0.3, 26 - Math.abs(i - 3) * 3); break;
    }
    case 'emberthirst': {
      // A mouth on a stalk. It fills from the bottom, and it looks at you.
      const [tx, ty] = stem(0, 40, 6), r = 15 * s;
      for (let i = 0; i < 4; i++) { blade(x, y - 4, i < 2 ? 3.4 + i * 0.4 : -0.3 - (i - 2) * 0.4, 24); g.fillStyle(0xe8d8d0, 1); const q = -0.6 + i * 0.4; g.fillTriangle(x + sway * 0.4 + (i % 2 ? 3 : -3), y - 10 * s - i * 6 * s, x + sway * 0.4 + (i % 2 ? 9 : -9), y - 13 * s - i * 6 * s + q, x + sway * 0.4 + (i % 2 ? 3 : -3), y - 14 * s - i * 6 * s); }
      drawCritterOrb(g, tx, ty, r, mixC(0x4a2028, c, k), 1);
      g.fillStyle(0x1a0408, 1); g.fillEllipse(tx, ty + r * 0.42, r * 1.3, r * (0.5 + Math.abs(Math.sin(t * 1.8)) * 0.25)); g.fillStyle(0xf4ece0, 1); for (let i = 0; i < 5; i++) { const px = tx - r * 0.5 + i * r * 0.25; g.fillTriangle(px - 2.4, ty + r * 0.24, px + 2.4, ty + r * 0.24, px, ty + r * 0.5); }
      drawCritterEyes(g, tx, ty - r * 0.15, r * 0.9, Math.sin(t * 0.7) * 0.8 + 1.2, 1, { brow: ripe ? -0.3 : 0.5 }); drawCritterGlint(g, tx, ty, r, 1);
      for (let i = 0; i < (p.kills ?? 0); i++) { const a = Math.PI * (1.12 + 0.76 * i / ((p.kills ?? 2) - 1)), px = tx + Math.cos(a) * r * 1.75, py = ty + Math.sin(a) * r * 1.6; g.fillStyle(0x140408, 0.8); g.fillCircle(px, py, 4); g.fillStyle(i < kills ? 0xff2a3a : 0x5a3a40, 1); g.fillCircle(px, py, 2.8); }
      break;
    }
    case 'candlelily':
      for (const [dx, h] of [[-13, 32], [13, 28], [1, 44]]) {
        const [tx, ty] = stem(dx, h); const o = Math.min(1, k * 1.2);
        for (let i = 0; i < 5; i++) blade(tx, ty + 3, -Math.PI / 2 + (i - 2) * 0.55 * o, 17, i % 2 ? c : dim(c, 0.12));
        const f = 5 * s * (1 + Math.sin(t * 9 + dx) * 0.14); g.fillStyle(0xff9a3a, 0.9); g.fillEllipse(tx, ty - 9 * s, f * 1.2, f * 2.2); g.fillStyle(0xfff4c0, 1); g.fillEllipse(tx, ty - 8 * s, f * 0.6, f * 1.3);
      }
      for (const a of [3.5, -0.4]) blade(x, y, a, 24); break;
    case 'honeywick': {
      const [tx, ty] = stem(0, 40, 4); for (let i = 0; i < 4; i++) blade(x, y - i * 8 * s, i % 2 ? -0.3 : 3.45, 20);
      for (const [dx, dy, r0] of [[0, 0, 11], [-13, 13, 8], [13, 10, 8.5]]) { const r = r0 * s, px = tx + dx * s, py = ty + dy * s; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.5; g.fillStyle(dim(c, 0.35), 1); g.fillEllipse(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.85, r * 1.05, r * 0.95); g.fillStyle(lit(c, 0.18), 1); g.fillEllipse(px + Math.cos(a) * r * 0.9, py + Math.sin(a) * r * 0.76, r * 0.8, r * 0.7); } g.fillStyle(0x6a3a10, 1); g.fillCircle(px, py, r * 0.52); g.fillStyle(0xe8901a, 1); g.fillCircle(px, py, r * 0.36); if (ripe) { const q = (t * 0.6 + r0) % 1; g.fillStyle(0xffc43a, 1 - q); g.fillEllipse(px, py + r + q * 12, 3, 5); } }
      break;
    }
    case 'everwick': {
      const h = 46 * s, w = 13 * s;
      for (const [dx, m] of [[-15, 0.55], [15, 0.68], [0, 1]]) { const px = x + dx * s, hh = h * m, ww = w * (0.7 + m * 0.3); g.fillStyle(dim(leaf, 0.35), 1); g.fillRoundedRect(px - ww / 2 - 1.5, y - hh, ww + 3, hh + 2, 4); g.fillStyle(leaf, 1); g.fillRoundedRect(px - ww / 2, y - hh, ww, hh, 3); g.fillStyle(lit(leaf, 0.35), 1); g.fillRect(px - ww * 0.3, y - hh + 4, ww * 0.2, hh * 0.7); for (let i = 0; i < 3; i++) g.fillEllipse(px - ww / 2 + i * ww / 2, y - hh + 3 + i * 3, 4 * s, 9 * s); g.lineStyle(1.6, 0x3a2a1a, 1); g.lineBetween(px, y - hh, px + sway * 0.3, y - hh - 5 * s); const f = (4 + m * 4) * s * (1 + Math.sin(t * 8 + dx) * 0.15), fy = y - hh - 9 * s; g.fillStyle(0xffa03a, k > 0.5 ? 0.95 : 0.35); g.fillEllipse(px + sway * 0.4, fy, f, f * 1.9); g.fillStyle(0xfff6c8, k > 0.5 ? 1 : 0.3); g.fillEllipse(px + sway * 0.4, fy + 1, f * 0.5, f); }
      for (const a of [3.7, 3.3, -0.2, -0.6]) blade(x, y, a, 20, 0x8a9a4a); break;
    }
  }
}

// ── In a bed ───────────────────────────────────────────────────────────

export interface Shown extends Stage { plant: PlantDef; bees?: boolean; odd?: boolean; grade?: number; dark?: boolean }
const RAINBOW = [0xff6a8a, 0xffb04a, 0xffee6a, 0x7aff9a, 0x6ac8ff, 0xc08aff];
/** A plant with everything about it that can be seen: bees, a strange shimmer, every colour at once, gold, and the sparkle of being ripe. */
export function drawCrop(g: G, x: number, y: number, b: Shown, t: number): void {
  const p = b.plant, size = b.size ?? 1, high = (p.look.h * 0.6 + 12) * size, c = p.color, odd = b.odd ? Math.sin(t * 17) * 1.6 : 0;
  if (b.ripe) { for (let i = 0; i < 4; i++) { g.fillStyle(lit(c, 0.4), 0.045 + Math.sin(t * 3) * 0.012); g.fillEllipse(x, y - high * 0.7, (96 - i * 20) * size, Math.max(88 * size, high * 2) * (1.08 - i * 0.22)); } }
  if (b.grade === 4) for (let i = 0; i < 6; i++) { g.lineStyle(3 * size, RAINBOW[i], 0.3 + Math.sin(t * 2.6 + i) * 0.12); g.strokeEllipse(x, y - high * 0.7, (64 + i * 7) * size, high * 1.6 + i * 7 * size); }
  if (b.grade === 3) { g.fillStyle(0xffd83a, 0.2 + Math.sin(t * 3) * 0.05); g.fillCircle(x, y - high * 0.7, high * 0.95); }
  const shown = b.grade === 4 ? { ...p, color: mixC(RAINBOW[Math.floor(t * 2.4) % 6], RAINBOW[(Math.floor(t * 2.4) + 1) % 6], (t * 2.4) % 1) } : b.grade === 3 ? { ...p, color: 0xffd83a, leaf: mixC(p.leaf, 0xe0a82a, 0.7) } : b.dark ? { ...p, color: dim(mixC(p.color, 0x8a8a94, 0.5), 0.1), leaf: mixC(p.leaf, 0x7a7a80, 0.5) } : p;
  if (b.odd) { g.fillStyle([0xff4ad8, 0x4affd8][Math.floor(t * 9) % 2], 0.16); g.fillEllipse(x - odd * 2.4, y - high * 0.6, 50 * size, high * 1.5); }
  drawPlant(g, x + odd, y, shown, b, t);
  if (b.bees) drawBees(g, x, y - high, t);
  if (b.ripe || b.grade) for (let i = 0; i < 5; i++) { const q = (t * 0.5 + i / 5) % 1, a = i * 2.4; g.fillStyle(b.grade === 4 ? RAINBOW[i % 6] : b.grade === 3 ? 0xffe98a : 0xffffff, Math.sin(q * Math.PI)); g.fillCircle(x + Math.cos(a) * 28 * size, y - 8 - q * (high + 20), 1.9 * Math.sqrt(size)); }
}

/** On a page or at the stall: a seed in the list, and the grown plant where there is room for it. */
export function drawPicture(g: G, seed: (g: G, p: PlantDef, x: number, y: number, r: number) => void, p: PlantDef, x: number, y: number, r: number, hidden = false): void {
  if (r < 18 || hidden) { seed(g, hidden ? { ...p, color: 0x4a4a54 } : p, x, y, r); return; }
  const size = Math.min(1.25, r * 2.1 / (p.look.h + 14));
  drawCrop(g, x, y + r * 0.95, { plant: p, k: 1, ripe: true, size, kills: p.kills, leaves: 4 }, 1);
}
