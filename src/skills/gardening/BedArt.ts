import type Phaser from 'phaser';
import { dim, hashStr, lit, mixC, mulberry } from '../../isles/art/IsleArt';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../elements/kits/ElementVisuals';
import { drawMat } from '../MatArt';
import { GARDENS, type BedStyle, type GardenDef } from './Gardens';
import { getPlant } from '../../isles/trades/Goods';
import { drawCrop } from './PlantArt';

/** Everything in a garden that is not a plant: the beds of each court, grubs and what they turn into, pots, sprinklers, the seed stall and whoever comes to it. */

type G = Phaser.GameObjects.Graphics;
type P = { x: number; y: number };
const TAU = Math.PI * 2, INK = 0x1a1210;
const oval = (g: G, x: number, y: number, w: number, h: number, c: number, a = 1): void => { g.fillStyle(c, a); g.fillEllipse(x, y, w, h); };
const disc = (g: G, x: number, y: number, r: number, c: number, a = 1): void => { g.fillStyle(c, a); g.fillCircle(x, y, r); };
const poly = (g: G, pts: P[], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts, true); };
const ring = (x: number, y: number, n: number, rx = 40, ry = 20): P[] => Array.from({ length: n }, (_, i) => ({ x: x + Math.cos(i * TAU / n) * rx, y: y + Math.sin(i * TAU / n) * ry }));

// ── Beds ───────────────────────────────────────────────────────────────

type Rim = (g: G, x: number, y: number, d: GardenDef, rng: () => number, t: number) => void;
/** Things set round the edge, back to front so the near ones overlap. */
const round = (g: G, x: number, y: number, n: number, f: (p: P, i: number, front: boolean) => void): void => { ring(x, y, n).map((p, i) => ({ p, i })).sort((a, b) => a.p.y - b.p.y).forEach(({ p, i }) => f(p, i, p.y > y)); void g; };
const RIMS: Record<BedStyle, Rim> = {
  stone(g, x, y, d, rng, t) { round(g, x, y, 16, (p, i) => { const s = 7 + rng() * 3; oval(g, p.x, p.y + 2, s * 2.1, s * 1.5, dim(d.rim, 0.45)); oval(g, p.x, p.y, s * 1.9, s * 1.25, lit(d.rim, rng() * 0.18)); if (i % 5 === 0) oval(g, p.x, p.y + 1, s, 2, d.trim, 0.5 + Math.sin(t * 3 + i) * 0.3); }); },
  wax(g, x, y, d, rng, t) { round(g, x, y, 14, (p, i) => { const h = 6 + rng() * 5; oval(g, p.x, p.y + 2, 15, 9, dim(d.rim, 0.45)); g.fillStyle(d.rim, 1); g.fillRoundedRect(p.x - 6, p.y - h, 12, h + 3, 4); oval(g, p.x, p.y - h, 12, 5, lit(d.rim, 0.35)); if (i % 3 === 0) { oval(g, p.x, p.y - h - 5, 3.4, 7 + Math.sin(t * 9 + i), 0xffa03a); oval(g, p.x, p.y - h - 4, 1.8, 4, 0xfff6c8); } }); },
  ink(g, x, y, d, rng) { round(g, x, y, 15, (p, i) => { const s = 7 + rng() * 2; oval(g, p.x, p.y + 2, s * 2, s * 1.4, dim(d.rim, 0.5)); oval(g, p.x, p.y, s * 1.8, s * 1.1, i % 3 ? d.rim : lit(d.rim, 0.3)); g.fillStyle(d.trim, 0.9); g.fillEllipse(p.x + 1, p.y + 2, s * 0.7, 3 + rng() * 6); }); for (let i = 0; i < 4; i++) oval(g, x - 22 + i * 14, y + Math.sin(i * 2) * 5, 10, 4, d.trim, 0.35); },
  petal(g, x, y, d) { round(g, x, y, 20, (p, i) => { const a = Math.atan2((p.y - y) * 2, p.x - x); oval(g, p.x + Math.cos(a) * 3, p.y + 2, 15, 11, dim(d.rim, 0.45)); oval(g, p.x + Math.cos(a) * 3, p.y, 13, 9, i % 2 ? d.rim : lit(d.rim, 0.3)); disc(g, p.x - Math.cos(a) * 3, p.y, 1.8, d.trim); }); },
  ring(g, x, y, d, rng) { round(g, x, y, 13, (p, i) => { const s = 5 + rng() * 4, c = i % 2 ? d.trim : d.rim; g.fillStyle(0xe8e0d0, 1); g.fillRect(p.x - 2.4, p.y - s, 4.8, s + 3); g.fillStyle(dim(c, 0.45), 1); g.slice(p.x, p.y - s + 1, s + 1.4, Math.PI, 0, false); g.fillPath(); g.fillStyle(c, 1); g.slice(p.x, p.y - s, s, Math.PI, 0, false); g.fillPath(); disc(g, p.x - s * 0.3, p.y - s * 1.4, 1.5, 0xffffff, 0.9); disc(g, p.x + s * 0.4, p.y - s * 1.2, 1.1, 0xffffff, 0.9); }); },
  cloud(g, x, y, d, rng, t) { round(g, x, y, 14, (p, i) => { const s = 9 + rng() * 4 + Math.sin(t + i) * 0.7; disc(g, p.x, p.y + 2, s * 0.9, mixC(d.rim, d.trim, 0.5)); disc(g, p.x, p.y - 1, s * 0.84, d.rim); disc(g, p.x - s * 0.2, p.y - s * 0.3, s * 0.4, 0xffffff, 0.8); }); },
  story(g, x, y, d, _r, t) { round(g, x, y, 18, (p, i) => { const s = i % 3 ? 7 : 9; poly(g, [{ x: p.x - 4, y: p.y + 4 }, { x: p.x - 4, y: p.y - s }, { x: p.x, y: p.y - s - 5 }, { x: p.x + 4, y: p.y - s }, { x: p.x + 4, y: p.y + 4 }], dim(d.rim, 0.5)); poly(g, [{ x: p.x - 2.8, y: p.y + 3 }, { x: p.x - 2.8, y: p.y - s + 1 }, { x: p.x, y: p.y - s - 3.4 }, { x: p.x + 2.8, y: p.y - s + 1 }, { x: p.x + 2.8, y: p.y + 3 }], i % 3 ? d.rim : d.trim); }); const q = t % 6; if (q < 1) disc(g, x - 40 + q * 80, y - 14 - Math.sin(q * 3) * 8, 1.8, d.trim, 1 - q); },
  kiln(g, x, y, d) { oval(g, x, y + 13, 74, 32, dim(d.rim, 0.6)); poly(g, [{ x: x - 47, y: y - 1 }, { x: x + 47, y: y - 1 }, { x: x + 35, y: y + 22 }, { x: x - 35, y: y + 22 }], dim(d.rim, 0.35)); poly(g, [{ x: x - 45, y }, { x: x + 30, y }, { x: x + 20, y: y + 20 }, { x: x - 33, y: y + 20 }], d.rim); for (let i = 0; i < 9; i++) poly(g, [{ x: x - 40 + i * 9, y: y + 7 }, { x: x - 36 + i * 9, y: y + 13 }, { x: x - 44 + i * 9, y: y + 13 }], d.trim, 0.85); g.lineStyle(7, dim(d.rim, 0.2), 1); g.strokeEllipse(x, y, 88, 42); g.lineStyle(4, lit(d.rim, 0.24), 1); g.strokeEllipse(x, y - 1, 88, 42); },
  lead(g, x, y, d, _r, t) { g.lineStyle(11, dim(d.rim, 0.55), 1); g.strokeEllipse(x, y + 2, 86, 42); g.lineStyle(7, d.rim, 1); g.strokeEllipse(x, y, 86, 42); g.lineStyle(2, d.trim, 0.55 + Math.sin(t * 3 + x) * 0.3); g.strokeEllipse(x, y, 74, 32); round(g, x, y, 10, (p) => { disc(g, p.x, p.y, 3.2, dim(d.rim, 0.5)); disc(g, p.x - 0.6, p.y - 0.8, 2, lit(d.rim, 0.5)); }); disc(g, x - 30, y + 17, 6, 0xffd23a); for (let i = 0; i < 3; i++) { g.fillStyle(INK, 1); g.slice(x - 30, y + 17, 4.8, i * TAU / 3, i * TAU / 3 + 1, false); g.fillPath(); } },
  rubber(g, x, y, d, _r, t) { const b = Math.sin(t * 2 + x) * 1; for (const [dy, w, c] of [[3, 15, dim(d.rim, 0.5)], [0, 12, d.rim], [-3, 4, lit(d.rim, 0.45)]] as const) { g.lineStyle(w, c, 1); g.strokeEllipse(x, y + dy, 86 + b, 40 + b * 0.5); } round(g, x, y, 10, (p, i) => { if (i % 2) { g.lineStyle(6, d.trim, 1); g.lineBetween(p.x - 2, p.y - 6, p.x + 2, p.y + 6); } }); },
  bone(g, x, y, d, rng) { round(g, x, y, 15, (p, i) => { const a = Math.atan2((p.y - y) * 2, p.x - x), h = 12 + rng() * 5, ex = p.x + Math.cos(a) * 4, ey = p.y - h; oval(g, p.x, p.y + 2, 13, 8, dim(d.rim, 0.5)); poly(g, [{ x: p.x - 4.6, y: p.y + 2 }, { x: p.x + 4.6, y: p.y + 2 }, { x: ex, y: ey }], dim(d.rim, 0.35)); poly(g, [{ x: p.x - 3.4, y: p.y + 2 }, { x: p.x + 2, y: p.y + 2 }, { x: ex, y: ey + 2 }], i % 4 ? d.rim : lit(d.rim, 0.3)); }); },
  grave(g, x, y, d, rng, t) { round(g, x, y, 12, (p, i, front) => { const h = front ? 7 : 14 + rng() * 4; g.fillStyle(dim(d.rim, 0.5), 1); g.fillRoundedRect(p.x - 7.4, p.y - h - 1, 14.8, h + 6, { tl: 7, tr: 7, bl: 1, br: 1 }); g.fillStyle(i % 2 ? d.rim : dim(d.rim, 0.14), 1); g.fillRoundedRect(p.x - 6, p.y - h, 12, h + 4, { tl: 6, tr: 6, bl: 1, br: 1 }); if (!front) { g.lineStyle(1.3, dim(d.rim, 0.45), 1); g.lineBetween(p.x, p.y - h + 3, p.x, p.y - h + 10); g.lineBetween(p.x - 2.6, p.y - h + 5.4, p.x + 2.6, p.y - h + 5.4); } }); const q = (t * 0.3 + x) % 1; disc(g, x - 20 + q * 40, y - 10 - q * 20, 3, d.trim, 0.5 * (1 - q)); },
  brass(g, x, y, d, _r, t) { const a0 = t * 0.12; for (const [dy, c] of [[3, dim(d.rim, 0.55)], [0, d.rim]] as const) for (let i = 0; i < 18; i++) { const a = a0 + i * TAU / 18, q = (r: number, w: number): P => ({ x: x + Math.cos(a + w) * r, y: y + dy + Math.sin(a + w) * r * 0.48 }); poly(g, [q(40, 0.1), q(50, 0.07), q(50, -0.07), q(40, -0.1)], c); } g.lineStyle(9, d.rim, 1); g.strokeEllipse(x, y, 82, 40); g.lineStyle(2, lit(d.rim, 0.5), 1); g.strokeEllipse(x, y - 2, 82, 40); round(g, x, y, 8, (p) => disc(g, p.x, p.y, 2.2, dim(d.rim, 0.5))); },
  checker(g, x, y, d) { const n = 20; for (let i = 0; i < n; i++) { const a = i * TAU / n, b = (i + 1) * TAU / n, q = (r: number, w: number, dy = 0): P => ({ x: x + Math.cos(w) * r, y: y + dy + Math.sin(w) * r * 0.5 }); poly(g, [q(37, a, 3), q(49, a, 3), q(49, b, 3), q(37, b, 3)], dim(d.trim, 0.6)); poly(g, [q(37, a), q(49, a), q(49, b), q(37, b)], i % 2 ? d.rim : d.trim); } for (const s of [-1, 1]) { drawCritterBall(g, x + s * 45, y - 6, 5, i2(s, d), 1); oval(g, x + s * 45, y, 11, 5, i2(s, d)); } },
  choir(g, x, y, d, _r, t) { round(g, x, y, 12, (p, i, front) => { const h = front ? 6 : 17, glass = [0xe04a8a, 0x4ac0ff, 0xffd24a, 0x6ae08a][i % 4]; poly(g, [{ x: p.x - 8, y: p.y + 4 }, { x: p.x - 8, y: p.y - h }, { x: p.x, y: p.y - h - 7 }, { x: p.x + 8, y: p.y - h }, { x: p.x + 8, y: p.y + 4 }], dim(d.rim, 0.4)); poly(g, [{ x: p.x - 6, y: p.y + 3 }, { x: p.x - 6, y: p.y - h }, { x: p.x, y: p.y - h - 4.6 }, { x: p.x + 6, y: p.y - h }, { x: p.x + 6, y: p.y + 3 }], d.rim); if (!front) poly(g, [{ x: p.x - 3.6, y: p.y }, { x: p.x - 3.6, y: p.y - h + 2 }, { x: p.x, y: p.y - h - 1.6 }, { x: p.x + 3.6, y: p.y - h + 2 }, { x: p.x + 3.6, y: p.y }], mixC(glass, 0xffffff, 0.2 + Math.sin(t * 2 + i) * 0.16)); }); },
  page(g, x, y, d, rng) { round(g, x, y, 13, (p, i, front) => { const h = front ? 8 : 15, c = [d.trim, 0x3a5a9a, 0x3a7a4a, 0x8a5a2a][i % 4], w = 8 + rng() * 3; g.fillStyle(dim(c, 0.5), 1); g.fillRect(p.x - w - 1, p.y - h - 1, w * 2 + 2, h + 5); g.fillStyle(c, 1); g.fillRect(p.x - w, p.y - h, w * 2, h + 3); g.fillStyle(d.rim, 1); g.fillRect(p.x - w + 2, p.y - h - 1, w * 2 - 3, 2.6); g.fillStyle(0xffd88a, 0.9); g.fillRect(p.x - w + 2, p.y - h + 4, 2, h - 3); }); },
  sun(g, x, y, d, _r, t) { for (let i = 0; i < 20; i++) { const a = i * TAU / 20 + t * 0.05, q = (r: number, w: number): P => ({ x: x + Math.cos(a + w) * r, y: y + Math.sin(a + w) * r * 0.5 }); poly(g, [q(42, 0.11), q(i % 2 ? 60 : 53, 0), q(42, -0.11)], i % 2 ? d.trim : 0xffc84a); } g.lineStyle(11, dim(d.rim, 0.35), 1); g.strokeEllipse(x, y + 2, 84, 41); g.lineStyle(8, d.rim, 1); g.strokeEllipse(x, y, 84, 41); g.lineStyle(2, 0xffffff, 0.8); g.strokeEllipse(x, y - 2, 84, 41); },
  paint(g, x, y, d, rng) { round(g, x, y, 15, (p, i) => { const c = [0xff5ac0, 0x4ad0ff, 0xffd23a, 0x6ae06a, 0xff7a3a, 0xa06aff][i % 6], s = 7 + rng() * 2; oval(g, p.x, p.y + 2, s * 2, s * 1.5, 0x8a8478); oval(g, p.x, p.y, s * 1.9, s * 1.3, d.rim); oval(g, p.x, p.y - 2, s * 1.5, s * 0.8, c); g.fillStyle(c, 1); g.fillRoundedRect(p.x - 2 + rng() * 3, p.y - 1, 3.4, 5 + rng() * 5, 1.6); }); },
};
const i2 = (s: number, d: GardenDef): number => (s < 0 ? d.rim : d.trim);
const PLAIN: GardenDef = { court: '', style: 'stone', soil: 0x3a2c22, rim: 0x8a7a68, trim: 0xa0c060, rule: '' };

/** A bed, as its court makes them. `soil` is the compost in it, 0 to 3. */
export function drawPlot(g: G, x: number, y: number, court: string, near: boolean, t = 0, soil = 0): void {
  const d = GARDENS[court] ?? PLAIN, rng = mulberry(hashStr(`${x},${y}`)), earth = mixC(d.soil, 0x120c08, soil * 0.2);
  oval(g, x, y + 5, 98, 50, 0x000000, 0.26);
  if (d.style === 'kiln') RIMS.kiln(g, x, y, d, rng, t);
  oval(g, x, y, 76, 35, dim(earth, 0.4)); oval(g, x, y + 1, 70, 30, earth);
  for (let i = 0; i < 3; i++) { g.lineStyle(3, lit(earth, 0.12), 0.9); g.beginPath(); g.arc(x, y - 26 + i * 8, 34, 0.9, 2.24); g.strokePath(); }
  for (let i = 0; i < 9 + soil * 7; i++) { const a = rng() * TAU, q = Math.sqrt(rng()); disc(g, x + Math.cos(a) * q * 31, y + Math.sin(a) * q * 12, 1 + rng() * 1.6, i < 9 ? (i % 3 ? lit(earth, 0.25) : d.trim) : [0xa08050, 0x7a9a4a, 0xd8c8a0][i % 3], 0.7); }
  if (d.style !== 'kiln') RIMS[d.style](g, x, y, d, rng, t);
  if (near) { g.lineStyle(2.4, 0xffe2b0, 0.55 + Math.sin(t * 5) * 0.25); g.strokeEllipse(x, y + 1, 112, 62); }
}
/** One of the two pots beside a workbench. */
export function drawPot(g: G, x: number, y: number, near: boolean, soil = 0): void {
  const c = 0xc8714a;
  oval(g, x, y + 20, 62, 18, 0x000000, 0.28);
  poly(g, [{ x: x - 33, y: y - 2 }, { x: x + 33, y: y - 2 }, { x: x + 23, y: y + 22 }, { x: x - 23, y: y + 22 }], dim(c, 0.55)); poly(g, [{ x: x - 30, y }, { x: x + 30, y }, { x: x + 21, y: y + 20 }, { x: x - 21, y: y + 20 }], c); poly(g, [{ x: x - 27, y }, { x: x - 13, y }, { x: x - 11, y: y + 19 }, { x: x - 19, y: y + 19 }], lit(c, 0.25), 0.8);
  for (let i = 0; i < 6; i++) { g.lineStyle(2, 0xffe0b0, 0.9); g.lineBetween(x - 22 + i * 8, y + 13, x - 18 + i * 8, y + 8); g.lineBetween(x - 18 + i * 8, y + 8, x - 14 + i * 8, y + 13); }
  oval(g, x, y - 1, 72, 27, dim(c, 0.5)); oval(g, x, y - 2, 68, 24, lit(c, 0.16)); oval(g, x, y - 1, 57, 18, mixC(0x3a2c22, 0x120c08, soil * 0.2)); for (let i = 0; i < 5; i++) disc(g, x - 20 + i * 10, y + Math.sin(i * 2) * 3, 1.5, 0x6a5440);
  if (near) { g.lineStyle(2.4, 0xffe2b0, 0.8); g.strokeEllipse(x, y + 4, 84, 48); }
}

/** How far along a plant is, as a ring of light along the front of its bed. */
export function drawGrowth(g: G, x: number, y: number, k: number, color: number, ripe: boolean, t: number): void {
  const a0 = Math.PI * 0.84, a1 = Math.PI * 0.16, n = 26, at = (q: number): P => { const a = a0 + (a1 - a0) * q; return { x: x + Math.cos(a) * 56, y: y + 5 + Math.sin(a) * 31 }; };
  const arc = (to: number, w: number, c: number, al: number): void => { g.lineStyle(w, c, al); g.beginPath(); const s = at(0); g.moveTo(s.x, s.y); for (let i = 1; i <= Math.ceil(n * to); i++) { const p = at(Math.min(to, i / n)); g.lineTo(p.x, p.y); } g.strokePath(); };
  arc(1, 7, 0x120c0a, 0.75); arc(1, 4, 0x4a4038, 1); if (k > 0.01) arc(k, 4, ripe ? 0xffe98a : lit(color, 0.2), ripe ? 0.75 + Math.sin(t * 5) * 0.25 : 1);
  if (!ripe && k > 0.01) { const p = at(k); disc(g, p.x, p.y, 3.4, 0xffffff); }
}
/** Dots on the ground between two beds: gold when they may join, pink when something may come up between them, blue for shade. */
export function drawLink(g: G, a: P, b: P, c: number, t: number): void { const n = Math.max(3, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 11)); for (let i = 1; i < n; i++) { const q = i / n, s = 1.8 + Math.max(0, Math.sin(t * 5 - i * 0.9)) * 1.9; disc(g, a.x + (b.x - a.x) * q, a.y + 8 + (b.y - a.y) * q - Math.sin(q * Math.PI) * 6, s + 1.2, 0x120c0a, 0.5); disc(g, a.x + (b.x - a.x) * q, a.y + 8 + (b.y - a.y) * q - Math.sin(q * Math.PI) * 6, s, c, 0.95); } }

// ── Grubs ──────────────────────────────────────────────────────────────

const GRUB = 0xd8e07a;
/** A Greedy Grub. `fat` 0 to 1 is what it has eaten; `squash` flattens it; `up` is how far it is out of the ground. */
export function drawGrub(g: G, x: number, y: number, r: number, fat: number, t: number, o: { squash?: number; up?: number; face?: number; c?: number; hurt?: boolean } = {}): void {
  const q = r * (0.8 + fat * 0.75), sq = o.squash ?? 0, c = o.c ?? mixC(GRUB, 0xffc86a, fat * 0.6), f = o.face ?? 1, up = o.up ?? 1, chew = Math.sin(t * 13) * 0.5 + 0.5;
  g.save(); g.translateCanvas(x, y); g.scaleCanvas(1 + sq * 0.7, (1 - sq * 0.62) * Math.max(0.05, up)); g.fillStyle(0x000000, 0.3); g.fillEllipse(0, 1, q * 3.6, q * 0.8);
  for (let i = 3; i >= 1; i--) { const bx = -f * i * q * 0.74, by = -q * 0.62 - Math.abs(Math.sin(t * 5 + i)) * q * 0.2, br = q * (0.84 - i * 0.1 + fat * 0.1); for (const s of [-0.4, 0.4]) drawCritterBall(g, bx + s * br, -q * 0.1, q * 0.17, dim(c, 0.35), 1); drawCritterOrb(g, bx, by, br, i % 2 ? c : lit(c, 0.12), 1); g.lineStyle(Math.max(1, q * 0.08), dim(c, 0.3), 0.6); g.beginPath(); g.arc(bx, by, br * 0.72, 0.5, 2.3); g.strokePath(); }
  for (const s of [-0.5, 0.4]) drawCritterBall(g, s * q, -q * 0.08, q * 0.2, dim(c, 0.35), 1);
  const hy = -q * 0.92; for (const s of [-1, 1]) { g.lineStyle(Math.max(1, q * 0.1), dim(c, 0.4), 1); g.lineBetween(s * q * 0.34, hy - q * 0.8, s * q * 0.6, hy - q * 1.24 + Math.sin(t * 6 + s) * q * 0.06); drawCritterBall(g, s * q * 0.6, hy - q * 1.28, q * 0.14, 0xff8a5a, 1); }
  drawCritterOrb(g, 0, hy, q, lit(c, 0.08), 1); for (const s of [-1, 1]) oval(g, s * q * (0.56 + fat * 0.12), hy + q * 0.3, q * (0.5 + chew * 0.14 + fat * 0.16), q * (0.42 + chew * 0.12), mixC(c, 0xff8a7a, 0.55), 0.85);
  if (o.hurt) { g.lineStyle(Math.max(1.5, q * 0.14), INK, 1); for (const s of [-1, 1]) for (const d of [-1, 1]) g.lineBetween(s * q * 0.38 - q * 0.16, hy - q * 0.1 - d * q * 0.16, s * q * 0.38 + q * 0.16, hy - q * 0.1 + d * q * 0.16); oval(g, 0, hy + q * 0.46, q * 0.36, q * 0.4, 0x5a1a1a); } else { drawCritterEyes(g, 0, hy, q, f > 0 ? 0.5 : 2.6, 1, { brow: -0.2 }); oval(g, f * q * 0.1, hy + q * 0.46, q * 0.5, q * (0.1 + chew * 0.26), 0x5a1a1a); g.fillStyle(0xffffff, 1); g.fillRect(f * q * 0.1 - q * 0.1, hy + q * 0.36, q * 0.2, q * 0.13); }
  drawCritterGlint(g, 0, hy, q, 1); g.restore();
}
/** The same, grown up and crowned, sitting on what is left of a plant. */
export function drawGrubQueen(g: G, x: number, y: number, t: number): void {
  const b = Math.sin(t * 2) * 1.6; oval(g, x, y + 4, 96, 24, 0x000000, 0.35);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = -0.5 - i * 0.5, w = Math.sin(t * 16 + i) * 2; oval(g, x + s * (26 + i * 5), y - 40 - i * 9 + w, 34 - i * 5, 15, 0xffffff, 0.32); void a; }
  drawGrub(g, x - 6, y + b * 0.4, 22, 1, t * 0.7, { c: 0xe8a0d0 }); const cy = y - 62 + b;
  poly(g, [{ x: x - 20, y: cy }, { x: x - 23, y: cy - 20 }, { x: x - 13, y: cy - 10 }, { x: x - 6, y: cy - 25 }, { x: x + 1, y: cy - 10 }, { x: x + 11, y: cy - 20 }, { x: x + 8, y: cy }], 0x6a4a08); poly(g, [{ x: x - 18, y: cy - 2 }, { x: x - 20, y: cy - 16 }, { x: x - 12, y: cy - 7 }, { x: x - 6, y: cy - 21 }, { x: x, y: cy - 7 }, { x: x + 8, y: cy - 16 }, { x: x + 6, y: cy - 2 }], 0xffc83a); for (const [dx, dy] of [[-22, -20], [-6, -25], [10, -20]]) disc(g, x + dx, cy + dy, 2.6, 0xff4a8a);
  for (let i = 0; i < 4; i++) { const q = (t * 0.5 + i / 4) % 1; disc(g, x + Math.cos(i * 2.2) * 34, y - 20 - q * 46, 2.4, 0xffb0e0, Math.sin(q * 3.14)); }
}
export function drawMoth(g: G, x: number, y: number, r: number, t: number): void {
  const f = 0.45 + Math.abs(Math.sin(t * 11)) * 0.6; for (const s of [-1, 1]) { oval(g, x + s * r * 1.05 * f, y - r * 0.5, r * 2 * f, r * 1.9, 0x6a5a3a); oval(g, x + s * r * 1.02 * f, y - r * 0.5, r * 1.74 * f, r * 1.6, 0xf0e4b8); disc(g, x + s * r * 1.1 * f, y - r * 0.6, r * 0.36 * f + 1, 0xff9a7a); disc(g, x + s * r * 1.1 * f, y - r * 0.6, r * 0.18 * f, INK); oval(g, x + s * r * 0.8 * f, y + r * 0.6, r * 1.2 * f, r * 1.1, 0xd8c890); drawCritterBall(g, x + s * r * 0.5, y - r * 1.3, r * 0.13, 0xff8a5a, 1); }
  drawCritterOrb(g, x, y, r * 0.72, 0xfff4d0, 1); drawCritterEyes(g, x, y, r * 0.75, 1.57, 1);
}
/** What guards the beds of Fang: a jaw on a stem, watching for grubs. */
export function drawSnapjaw(g: G, x: number, y: number, t: number, busy: boolean): void {
  const sw = Math.sin(t * 1.5 + x) * 4, hx = x + sw, hy = y - 28, o = busy ? Math.abs(Math.sin(t * 9)) * 6 : 2 + Math.max(0, Math.sin(t * 1.1 + x)) * 3; g.lineStyle(6, 0x1e3a1e, 1); g.lineBetween(x, y, hx, hy); g.lineStyle(4, 0x4a8a3a, 1); g.lineBetween(x, y, hx, hy); for (const s of [-1, 1]) oval(g, x + s * 8, y - 1, 15, 6, 0x4a8a3a);
  oval(g, hx, hy + o, 27, 14, 0x4a7a2a); oval(g, hx, hy - o, 29, 17, 0x1e3a1e); oval(g, hx, hy - o - 1, 26, 14, 0x8ad83a); for (let i = 0; i < 5; i++) { const px = hx - 10 + i * 5; g.fillStyle(0xfff8e0, 1); g.fillTriangle(px - 2, hy - o + 4, px + 2, hy - o + 4, px, hy - o + 9); } drawCritterEyes(g, hx, hy - o - 3, 11, 1.2, 1, { brow: 0.6 });
}

// ── Furniture and visitors ─────────────────────────────────────────────

export function drawSprinkler(g: G, x: number, y: number, t: number): void {
  const a = t * 2.6; oval(g, x, y + 2, 26, 9, 0x000000, 0.3); g.lineStyle(6, 0x2a3a44, 1); g.lineBetween(x, y, x, y - 32); g.lineStyle(3.6, 0xd8a84a, 1); g.lineBetween(x, y, x, y - 32); for (const s of [-1, 1]) { const ex = x + Math.cos(a) * 15 * s, ey = y - 34 + Math.sin(a) * 4 * s; g.lineStyle(4, 0x8a6420, 1); g.lineBetween(x, y - 33, ex, ey); drawCritterBall(g, ex, ey, 3.4, 0xffd88a, 1); for (let i = 1; i < 8; i++) { const q = i / 8; disc(g, ex + Math.cos(a - q * 0.9) * s * q * 46, ey - Math.sin(q * 3.14) * 16 + q * 26, 2.3 * (1 - q * 0.5), 0x9ae0ff, 0.9 - q * 0.7); } } drawCritterBall(g, x, y - 35, 5.4, 0xd8a84a, 1);
}
/** A seed stall: an awning in the court's colours over trays of what it sells. */
export function drawStall(g: G, x: number, y: number, court: string, t: number, near: boolean, seeds: number[]): void {
  const d = GARDENS[court] ?? PLAIN, a = d.rim, b = d.trim; oval(g, x, y + 6, 118, 24, 0x000000, 0.3);
  for (const s of [-1, 1]) { g.fillStyle(0x3a2414, 1); g.fillRect(x + s * 46 - 4, y - 84, 8, 88); g.fillStyle(0x9a6a3a, 1); g.fillRect(x + s * 46 - 2.6, y - 83, 4, 86); }
  // Jars of seed on the shelf at the back.
  g.fillStyle(0x3a2414, 1); g.fillRect(x - 46, y - 46, 92, 5); seeds.slice(0, 5).forEach((c, i) => { const jx = x - 34 + i * 17; g.fillStyle(0xd8f0f4, 0.5); g.fillRoundedRect(jx - 6, y - 62, 12, 16, 3); g.fillStyle(c, 1); g.fillRoundedRect(jx - 5, y - 55, 10, 8, 2); g.fillStyle(0x8a5c34, 1); g.fillRect(jx - 5, y - 65, 10, 4); });
  g.fillStyle(0x3a2414, 1); g.fillRoundedRect(x - 54, y - 30, 108, 34, 4); g.fillStyle(0xa8743c, 1); g.fillRoundedRect(x - 51, y - 27, 102, 28, 3); g.fillStyle(0x7a5028, 1); for (let i = 0; i < 5; i++) g.fillRect(x - 51 + i * 21, y - 27, 1.6, 28); g.fillStyle(0xc89458, 1); g.fillRect(x - 55, y - 33, 110, 6);
  seeds.slice(0, 4).forEach((c, i) => { const sx = x - 38 + i * 25; oval(g, sx, y - 34, 21, 9, 0x6a5030); for (let k = 0; k < 6; k++) { oval(g, sx - 6 + (k % 3) * 6, y - 36 - (k > 2 ? 3 : 0), 5.4, 4, dim(c, 0.3)); oval(g, sx - 6 + (k % 3) * 6, y - 36.6 - (k > 2 ? 3 : 0), 4.2, 3, c); } });
  for (let i = 0; i < 8; i++) { const x0 = x - 58 + i * 14.5, c = i % 2 ? a : mixC(b, 0xffffff, 0.2), dip = Math.sin(t * 1.6 + i) * 1.2; poly(g, [{ x: x0 + 4, y: y - 100 }, { x: x0 + 16, y: y - 100 }, { x: x0 + 14.5, y: y - 74 }, { x: x0, y: y - 74 }], dim(c, 0.1)); g.fillStyle(c, 1); g.slice(x0 + 7.3, y - 74 + dip * 0.3, 7.3, 0, Math.PI, false); g.fillPath(); } g.fillStyle(0xffffff, 0.2); g.fillRect(x - 54, y - 99, 112, 4);
  oval(g, x, y - 112, 34, 26, INK); oval(g, x, y - 112, 30, 22, 0xf4ecd4); oval(g, x - 3, y - 112, 9, 13, 0x6a9a3a); oval(g, x + 5, y - 110, 7, 10, 0x8ac04a);
  if (near) { g.lineStyle(2.4, 0xffe2b0, 0.8); g.strokeEllipse(x, y + 3, 132, 36); }
}
const HATS = 5;
/** Somebody who has come a long way for a flower. Nobody twice the same. */
export function drawVisitor(g: G, x: number, y: number, seed: number, t: number, want: string): void {
  const c = [0x8ab0e0, 0xe0a07a, 0xa0d08a, 0xd09ad8, 0xe8d08a, 0x9ad0c8, 0xe08a9a][seed % 7], c2 = [0xd04a5a, 0x3a6ab0, 0xe8b03a, 0x4a9a6a, 0x8a4ab0][(seed >>> 5) % 5], bob = Math.abs(Math.sin(t * 2.2 + seed % 7)) * 2.4, r = 16 + (seed >>> 9) % 4, hy = y - r - 6 - bob;
  oval(g, x, y + 3, 42, 12, 0x000000, 0.3); for (const s of [-1, 1]) { drawCritterBall(g, x + s * r * 0.5, y - 3, 5.4, dim(c, 0.35), 1); drawCritterBall(g, x + s * r * 1.12, hy + 5 + Math.sin(t * 2 + s) * 2, 5, dim(c, 0.12), 1); }
  drawCritterOrb(g, x, hy, r, c, 1); drawCritterEyes(g, x, hy, r, Math.sin(t * 0.8 + seed % 5) * 1.2 + 1.4, 1); drawCritterGlint(g, x, hy, r, 1); g.lineStyle(2, INK, 0.8); g.beginPath(); g.arc(x + 1, hy + r * 0.34, r * 0.26, 0.3, 2.8); g.strokePath();
  const top = hy - r * 0.8;
  switch ((seed >>> 12) % HATS) {
    case 0: oval(g, x, top + 3, r * 2.5, 9, dim(c2, 0.4)); oval(g, x, top + 1, r * 2.3, 7, c2); g.fillStyle(c2, 1); g.fillRoundedRect(x - r * 0.6, top - 11, r * 1.2, 13, 5); g.fillStyle(0xffffff, 0.8); g.fillRect(x - r * 0.6, top - 3, r * 1.2, 3); break;
    case 1: poly(g, [{ x: x - r * 0.9, y: top + 5 }, { x: x + r * 0.9, y: top + 5 }, { x: x + r * 0.5 + Math.sin(t * 2) * 3, y: top - 24 }], c2); disc(g, x + r * 0.5 + Math.sin(t * 2) * 3, top - 24, 4.4, 0xffffff); break;
    case 2: g.fillStyle(0x2a2a34, 1); g.fillRect(x - r * 0.62, top - 19, r * 1.24, 21); oval(g, x, top + 2, r * 2.1, 7, 0x2a2a34); g.fillStyle(c2, 1); g.fillRect(x - r * 0.62, top - 5, r * 1.24, 4); break;
    case 3: for (let i = 0; i < 5; i++) { const a = Math.PI * (1.1 + 0.2 * i); oval(g, x + Math.cos(a) * r * 0.9, hy + Math.sin(a) * r * 0.95, 11, 11, i % 2 ? c2 : lit(c2, 0.4)); disc(g, x + Math.cos(a) * r * 0.9, hy + Math.sin(a) * r * 0.95, 2.4, 0xffe08a); } break;
    default: g.fillStyle(c2, 1); g.slice(x, top + 6, r * 0.92, Math.PI, 0, false); g.fillPath(); oval(g, x + r * 0.7, top + 6, r * 1.2, 6, dim(c2, 0.2));
  }
  // What they have come for.
  const by = hy - r - 36 + Math.sin(t * 2.4) * 2; g.fillStyle(INK, 1); g.fillRoundedRect(x - 20, by - 18, 40, 36, 10); g.fillTriangle(x - 5, by + 16, x + 7, by + 16, x, by + 27); g.fillStyle(0xfff8e8, 1); g.fillRoundedRect(x - 17.5, by - 15.5, 35, 31, 8); g.fillTriangle(x - 3, by + 14, x + 5, by + 14, x, by + 23); drawMat(g, want, x, by, 12, t);
}
/** Something as big as a house. `left` petals still on it. */
export function drawWorldBloom(g: G, x: number, y: number, left: number, t: number, near: boolean): void {
  const b = 1 + Math.sin(t * 1.1) * 0.02, hy = y - 128 * b, cols = [0xff6a9a, 0xffb04a, 0xfff07a, 0x7af0a0, 0x6ac8ff, 0xc08aff]; oval(g, x, y + 8, 250, 62, 0x000000, 0.3); oval(g, x, y - 90, 330, 260, 0xfff0b0, 0.07 + Math.sin(t * 2) * 0.02);
  for (let i = 0; i < 10; i++) { const a = -Math.PI * (0.02 + 0.96 * i / 9), l = 120 + (i % 2) * 24, ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l * 0.5, nx = -Math.sin(a) * 26, ny = Math.cos(a) * 20; poly(g, [{ x, y: y + 4 }, { x: (x + ex) / 2 + nx, y: (y + ey) / 2 + ny }, { x: ex, y: ey }, { x: (x + ex) / 2 - nx, y: (y + ey) / 2 - ny }], 0x1e4a2a); poly(g, [{ x, y: y + 2 }, { x: (x + ex) / 2 + nx * 0.8, y: (y + ey) / 2 + ny * 0.8 }, { x: ex, y: ey - 2 }, { x: (x + ex) / 2 - nx * 0.8, y: (y + ey) / 2 - ny * 0.8 }], i % 2 ? 0x4aa05a : 0x3a8a4a); g.lineStyle(3, 0x8ad88a, 0.7); g.lineBetween(x, y, ex, ey); }
  g.lineStyle(38, 0x1e4a2a, 1); g.lineBetween(x, y, x, hy); g.lineStyle(30, 0x4aa05a, 1); g.lineBetween(x, y, x, hy); g.lineStyle(8, 0x8ad88a, 0.6); g.lineBetween(x - 7, y, x - 7, hy);
  for (let i = 0; i < left; i++) { const a = -Math.PI / 2 + i * TAU / 6 + Math.sin(t * 0.7) * 0.04, px = x + Math.cos(a) * 66, py = hy + Math.sin(a) * 58, c = cols[i]; const pet = (q: number): P[] => Array.from({ length: 16 }, (_, k) => { const w = k * TAU / 16, u = Math.cos(w) * 52 * q, v = Math.sin(w) * 40 * q * (1 - Math.cos(w) * -0.18); return { x: px + Math.cos(a) * u - Math.sin(a) * v, y: py + (Math.sin(a) * u + Math.cos(a) * v) * 0.92 }; }); poly(g, pet(1.07), dim(c, 0.5)); poly(g, pet(1), c); poly(g, pet(0.66), lit(c, 0.28)); g.lineStyle(3, lit(c, 0.6), 0.7); g.lineBetween(x + Math.cos(a) * 34, hy + Math.sin(a) * 30, x + Math.cos(a) * 104, hy + Math.sin(a) * 92); }
  disc(g, x, hy, 42, 0x6a3a10); drawCritterOrb(g, x, hy, 38, 0xffc84a, 1); for (let i = 0; i < 30; i++) { const a = i * 2.4, d = 14 + Math.sqrt(i / 30) * 22; disc(g, x + Math.cos(a) * d, hy + Math.sin(a) * d, 1.8, i % 2 ? 0xfff0b0 : 0xb06a1a, 0.8); } drawCritterEyes(g, x, hy, 36, Math.sin(t * 0.6) + 1.5, 1, { squint: left < 3 ? 0 : 0.25 }); g.lineStyle(3, 0x6a3a10, 1); g.beginPath(); g.arc(x, hy + 10, 9, 0.3, 2.8); g.strokePath();
  for (let i = 0; i < 9; i++) { const q = (t * 0.22 + i / 9) % 1, a = i * 2.4; disc(g, x + Math.cos(a) * (60 + q * 70), hy + 60 - q * 190, 3, cols[i % 6], Math.sin(q * Math.PI)); }
  if (near) { g.lineStyle(3, 0xffe2b0, 0.8); g.strokeEllipse(x, y + 6, 220, 56); }
}
/** The plant you are carrying, over your head. */
export function drawCarried(g: G, x: number, y: number, seed: string, k: number, t: number): void { const p = getPlant(seed); if (!p) return; drawPot(g, x, y, false); drawCrop(g, x, y - 2, { plant: p, k, ripe: k >= 1, size: 0.7 }, t); }
