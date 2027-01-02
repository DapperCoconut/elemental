import type { Pt } from '../../IslesTypes';
import { dim, type G, glow, lit, mixC, shadow } from '../../art/IsleArt';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../../elements/kits/ElementVisuals';
import { drawMat } from '../../../skills/MatArt';
import { INK, poly, rod, slab } from './courtArt';

/** The pieces that only one of Highspire's courts has: its scarecrow, its chains, its sluice, its cooling stars. */

const TAU = Math.PI * 2;
const strawTuft = (g: G, x: number, y: number, dir: number, n: number, len: number, straw: number): void => {
  for (let i = 0; i < n; i++) { const a = dir + (i / Math.max(1, n - 1) - 0.5) * 1.1; g.lineStyle(2.2, i % 2 ? straw : dim(straw, 0.2), 1); g.lineBetween(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len); }
};
/** A closed eye: a lid and two lashes. */
const shut = (g: G, x: number, y: number, r: number): void => { g.lineStyle(2, INK, 1); g.beginPath(); g.arc(x, y - r * 0.4, r, 0.35, Math.PI - 0.35); g.strokePath(); for (const k of [-1, 1]) g.lineBetween(x + k * r * 0.7, y + r * 0.2, x + k * r * 1.05, y + r * 0.6); };

// ── Galeward ───────────────────────────────────────────────────────────

/** A glass float on a stand with a small fish in it, going round and round. */
export function bottledFish(g: G, x: number, y: number, t: number, glass: number, fish: number): void {
  shadow(g, x, y + 2, 34, 9);
  slab(g, x - 15, y - 8, 30, 9, 0x8a6c4c); slab(g, x - 2.5, y - 18, 5, 11, 0x5a4430);
  g.fillStyle(INK, 1); g.fillCircle(x, y - 34, 19); g.fillRoundedRect(x - 7, y - 62, 14, 14, 3);
  g.fillStyle(glass, 1); g.fillCircle(x, y - 34, 16.5); g.fillStyle(dim(glass, 0.25), 1); g.fillEllipse(x, y - 27, 30, 18); g.fillStyle(glass, 1); g.fillRect(x - 5, y - 60, 10, 12);
  g.fillStyle(0xa47a4a, 1); g.fillRoundedRect(x - 6, y - 66, 12, 9, 2);
  const a = t * 1.2, fx = x + Math.cos(a) * 8, fy = y - 31 + Math.sin(a * 2) * 2, d = -Math.sin(a) > 0 ? 1 : -1;
  poly(g, [{ x: fx - d * 5, y: fy }, { x: fx - d * 11, y: fy - 5 }, { x: fx - d * 11, y: fy + 5 }], dim(fish, 0.2));
  drawCritterOrb(g, fx, fy, 6.5, fish, 1); drawCritterEyes(g, fx, fy, 6.5, d > 0 ? 0 : Math.PI, 1);
  for (let i = 0; i < 3; i++) { const p = (t * 0.6 + i / 3) % 1; g.fillStyle(0xffffff, 0.8 * (1 - p)); g.fillCircle(x + 5 - i * 4, y - 32 - p * 18, 1.6); }
  g.fillStyle(0xffffff, 0.55); g.fillEllipse(x - 7, y - 42, 5, 9);
}
/** A tall vane shaped like a fish: it lies still, then snaps round and shivers when a gust is due. */
export function gustVane(g: G, x: number, y: number, t: number, gust: number): void {
  shadow(g, x, y + 2, 26, 8); rod(g, { x, y }, { x, y: y - 96 }, 5, 0x8a6c4c); drawCritterBall(g, x, y - 98, 5, 0xd2a446, 1);
  const a = gust * Math.sin(t * 22) * 0.1 - 0.06 + (1 - gust) * (0.34 + Math.sin(t * 0.9) * 0.16), c = Math.cos(a), s = Math.sin(a);
  const at = (px: number, py: number): Pt => ({ x: x + px * c - py * s, y: y - 104 + px * s + py * c });
  for (const [k, col] of [[1, INK], [0.84, 0xe0a02a]] as const) poly(g, [at(-14 * k, 0), at(-34 * k - 3, -13 * k), at(-28, 0), at(-34 * k - 3, 13 * k)], col);
  poly(g, [at(2, -9), at(-10, -21), at(-8, -6)], INK); poly(g, [at(0, -9), at(-7, -17), at(-6, -7)], 0xc8402e);
  const b = at(4, 0); drawCritterOrb(g, b.x, b.y, 14, 0xe0a02a, 1);
  for (let i = 0; i < 3; i++) { const q = at(-4 + i * 4, 3 - (i % 2) * 5); g.lineStyle(1.3, 0x7e5c20, 0.8); g.beginPath(); g.arc(q.x, q.y, 3.4, -1.2, 1.2); g.strokePath(); }
  drawCritterEyes(g, b.x, b.y, 14, a, 1, { squint: gust * 0.7 }); drawCritterGlint(g, b.x, b.y, 14, 0.8);
}

// ── Slumber ────────────────────────────────────────────────────────────

/** A scarecrow that has gone to sleep on its post with its arms round a pillow. Nothing has dared wake it. */
export function dozingScarecrow(g: G, x: number, y: number, o: { gown: number; trim: number; straw: number; cap: number }): void {
  shadow(g, x, y + 2, 56, 13); rod(g, { x: x + 5, y }, { x: x - 4, y: y - 70 }, 6, 0x6a5238);
  strawTuft(g, x - 8, y - 14, 1.9, 5, 15, o.straw); strawTuft(g, x + 10, y - 14, 1.2, 5, 15, o.straw);
  const gown: Pt[] = [{ x: x - 20, y: y - 62 }, { x: x + 15, y: y - 64 }, { x: x + 22, y: y - 34 }, { x: x + 25, y: y - 12 }, { x: x - 22, y: y - 10 }, { x: x - 24, y: y - 36 }];
  poly(g, gown, INK); poly(g, gown.map((p) => ({ x: x + (p.x - x) * 0.87, y: y - 37 + (p.y - y + 37) * 0.9 })), o.gown);
  for (let i = 0; i < 5; i++) { g.lineStyle(2, lit(o.gown, 0.22), 0.9); g.lineBetween(x - 15 + i * 7, y - 58, x - 18 + i * 8.6, y - 15); }
  for (let i = 0; i < 7; i++) { g.fillStyle(o.trim, 1); g.fillCircle(x - 17 + i * 6, y - 13, 3.4); }
  // The pillow, held tight and losing feathers.
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 27, y - 52, 46, 30, 11); g.fillStyle(0xf2ecf8, 1); g.fillRoundedRect(x - 24, y - 49, 40, 24, 9); g.fillStyle(0xd4c8e6, 1); g.fillEllipse(x - 4, y - 30, 32, 7);
  g.lineStyle(1.6, 0xb4a4d0, 1); g.lineBetween(x - 20, y - 46, x - 12, y - 41); g.lineBetween(x + 12, y - 46, x + 5, y - 41);
  rod(g, { x: x + 15, y: y - 56 }, { x: x + 20, y: y - 38 }, 8, o.gown); rod(g, { x: x + 20, y: y - 38 }, { x: x - 4, y: y - 34 }, 8, o.gown); strawTuft(g, x - 5, y - 34, Math.PI, 5, 11, o.straw);
  rod(g, { x: x - 19, y: y - 55 }, { x: x - 25, y: y - 39 }, 8, dim(o.gown, 0.15)); strawTuft(g, x - 24, y - 38, 0.4, 5, 11, o.straw);
  const hx = x - 11, hy = y - 73, r = 16; strawTuft(g, hx + 4, hy + 11, 1.3, 6, 12, o.straw);
  drawCritterOrb(g, hx, hy, r, 0xd8c49a, 1); shut(g, hx - 8, hy + 3, 4.6); shut(g, hx + 5, hy + 1, 4.6);
  g.fillStyle(INK, 1); g.fillEllipse(hx - 1, hy + 9, 6, 4.4); g.fillStyle(0xe89ab0, 0.55); g.fillEllipse(hx - 13, hy + 7, 5, 3); g.fillEllipse(hx + 11, hy + 5, 5, 3); drawCritterGlint(g, hx, hy, r, 0.6);
  // The nightcap falls over one ear with a bell on it.
  poly(g, [{ x: hx - 17, y: hy - 5 }, { x: hx - 6, y: hy - 25 }, { x: hx + 15, y: hy - 30 }, { x: hx + 31, y: hy - 13 }, { x: hx + 28, y: hy + 3 }, { x: hx + 17, y: hy - 13 }, { x: hx + 15, y: hy - 8 }], INK);
  poly(g, [{ x: hx - 12, y: hy - 9 }, { x: hx - 4, y: hy - 22 }, { x: hx + 14, y: hy - 26 }, { x: hx + 27, y: hy - 12 }, { x: hx + 26, y: hy - 4 }, { x: hx + 16, y: hy - 17 }, { x: hx + 13, y: hy - 12 }], o.cap);
  g.lineStyle(7, INK, 1); g.lineBetween(hx - 16, hy - 6, hx + 15, hy - 10); g.lineStyle(4.4, o.trim, 1); g.lineBetween(hx - 15, hy - 6.4, hx + 14, hy - 10.2); drawCritterBall(g, hx + 28, hy + 4, 4.8, 0xf0c766, 1);
}
/** Snores, and one feather at a time. */
export function dozing(g: G, x: number, y: number, t: number, ink: number): void {
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.28 + i / 3) % 1, s = 4 + p * 6, zx = x + 8 + p * 26 + Math.sin(p * 7) * 4, zy = y - 92 - p * 46;
    for (const [w, c] of [[4.4, INK], [2.2, ink]] as const) { g.lineStyle(w, c, Math.sin(p * Math.PI)); g.beginPath(); g.moveTo(zx - s, zy - s); g.lineTo(zx + s, zy - s); g.lineTo(zx - s, zy + s); g.lineTo(zx + s, zy + s); g.strokePath(); }
  }
  const f = (t * 0.16) % 1; g.fillStyle(0xffffff, 0.9 * Math.sin(f * Math.PI)); g.fillEllipse(x - 26 + Math.sin(f * 12) * 10, y - 42 + f * 44, 8, 3);
}

// ── Fable ──────────────────────────────────────────────────────────────

/** The third pig's straw, put to work: a king out of a pantomime, reading aloud to the vegetables. */
export function storyScarecrow(g: G, x: number, y: number, o: { robe: number; trim: number; straw: number; page: number }): void {
  shadow(g, x, y + 2, 58, 13); rod(g, { x, y }, { x, y: y - 68 }, 6, 0x7a5430);
  const robe: Pt[] = [{ x: x - 15, y: y - 62 }, { x: x + 15, y: y - 62 }, { x: x + 29, y: y - 9 }, { x: x + 14, y: y - 13 }, { x: x, y: y - 7 }, { x: x - 14, y: y - 13 }, { x: x - 29, y: y - 9 }];
  strawTuft(g, x - 10, y - 13, 1.8, 5, 14, o.straw); strawTuft(g, x + 10, y - 13, 1.3, 5, 14, o.straw);
  poly(g, robe, INK); poly(g, robe.map((p) => ({ x: x + (p.x - x) * 0.88, y: y - 36 + (p.y - y + 36) * 0.91 })), o.robe); poly(g, [{ x: x - 5, y: y - 58 }, { x: x + 5, y: y - 58 }, { x: x + 9, y: y - 13 }, { x: x, y: y - 10 }, { x: x - 9, y: y - 13 }], dim(o.robe, 0.3));
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { g.fillStyle(i % 2 ? 0xf6f0e0 : 0xe4dac4, 1); g.fillCircle(x + s * (7 + i * 1.6), y - 54 + i * 10, 4.2); g.fillStyle(INK, 1); g.fillEllipse(x + s * (7 + i * 1.6), y - 54 + i * 10, 1.6, 3); }
  for (const s of [-1, 1]) { rod(g, { x: x + s * 14, y: y - 56 }, { x: x + s * 28, y: y - 42 }, 9, o.robe); rod(g, { x: x + s * 28, y: y - 42 }, { x: x + s * 19, y: y - 34 }, 8, o.robe); strawTuft(g, x + s * 19, y - 34, s > 0 ? Math.PI : 0, 5, 9, o.straw); }
  // The book is the real thing: two leaves of print and a ribbon.
  for (const s of [-1, 1]) { const leaf: Pt[] = [{ x, y: y - 31 }, { x: x + s * 23, y: y - 38 }, { x: x + s * 24, y: y - 18 }, { x, y: y - 12 }]; poly(g, leaf.map((p) => ({ x: p.x + s * 2, y: p.y + 2 })), INK); poly(g, leaf, s > 0 ? o.page : dim(o.page, 0.08)); for (let i = 0; i < 4; i++) { g.lineStyle(1.4, 0x6a5a4a, 0.8); g.lineBetween(x + s * 4, y - 27.5 + i * 4, x + s * (i === 3 ? 13 : 20), y - 32.4 + i * 4 + (i === 3 ? 2 : 0)); } }
  g.lineStyle(2.6, o.trim, 1); g.lineBetween(x, y - 31, x + 2, y - 6);
  const hy = y - 78, r = 16; strawTuft(g, x - 13, hy + 3, Math.PI * 0.8, 5, 12, o.straw); strawTuft(g, x + 13, hy + 3, 0.6, 5, 12, o.straw); strawTuft(g, x, hy + 13, Math.PI / 2, 7, 13, o.straw);
  drawCritterOrb(g, x, hy, r, 0xe2c88e, 1); drawCritterEyes(g, x, hy, r, Math.PI / 2, 1, { squint: 0.2 }); g.lineStyle(1.8, INK, 1); g.strokeCircle(x - 6, hy + 0.5, 5.6); g.strokeCircle(x + 6, hy + 0.5, 5.6); g.fillStyle(INK, 1); g.fillEllipse(x, hy + 10, 8, 4.4); drawCritterGlint(g, x, hy, r, 0.7);
  const crown: Pt[] = [{ x: x - 15, y: hy - 10 }, { x: x - 18, y: hy - 27 }, { x: x - 8, y: hy - 19 }, { x: x, y: hy - 31 }, { x: x + 8, y: hy - 19 }, { x: x + 18, y: hy - 27 }, { x: x + 15, y: hy - 10 }]; poly(g, crown, INK); poly(g, crown.map((p) => ({ x: x + (p.x - x) * 0.84, y: hy - 17 + (p.y - hy + 17) * 0.8 })), o.page); g.fillStyle(o.trim, 1); g.fillRect(x - 12, hy - 13.4, 24, 2.6); for (const k of [-14, 0, 14]) g.fillCircle(x + k, hy - (k ? 24 : 28), 2.6);
}

// ── Orbit ──────────────────────────────────────────────────────────────

/** An iron stake the size of a person, driven into the rock with a ring through it. */
export function moonPeg(g: G, x: number, y: number, iron: number): void {
  shadow(g, x, y + 2, 40, 12); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.fillStyle(0x3a3f5c, 1); g.fillEllipse(x + Math.cos(a) * 16, y + Math.sin(a) * 6, 11, 7); }
  poly(g, [{ x: x - 12, y: y - 44 }, { x: x + 12, y: y - 44 }, { x: x + 7, y: y + 4 }, { x: x - 7, y: y + 4 }], INK); poly(g, [{ x: x - 9, y: y - 41 }, { x: x + 9, y: y - 41 }, { x: x + 5, y: y + 1 }, { x: x - 5, y: y + 1 }], iron); poly(g, [{ x: x - 9, y: y - 41 }, { x: x - 3, y: y - 41 }, { x: x - 2, y: y + 1 }, { x: x - 5, y: y + 1 }], lit(iron, 0.3));
  slab(g, x - 14, y - 50, 28, 9, dim(iron, 0.15), 3); g.lineStyle(8, INK, 1); g.strokeEllipse(x, y - 27, 24, 17); g.lineStyle(4, lit(iron, 0.15), 1); g.strokeEllipse(x, y - 27, 24, 17);
}
/** A heavy chain between two points, sagging, links alternately flat and edge on. */
export function bigChain(g: G, a: Pt, b: Pt, sag: number, iron: number): void {
  const n = Math.max(4, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 13)), at = (u: number): Pt => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * sag });
  for (const pass of [0, 1]) for (let i = pass; i < n; i += 2) {
    const p = at(i / n), q = at((i + 1) / n), ang = Math.atan2(q.y - p.y, q.x - p.x), ux = Math.cos(ang), uy = Math.sin(ang), mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, L = 9.5;
    if (pass) { rod(g, { x: mx - ux * L, y: my - uy * L }, { x: mx + ux * L, y: my + uy * L }, 4.6, iron); continue; }
    for (const [w, c] of [[6.6, INK], [3.4, iron]] as const) { g.lineStyle(w, c, 1); g.beginPath(); for (let k = 0; k <= 14; k++) { const t = k / 14 * TAU, lx = Math.cos(t) * L, ly = Math.sin(t) * 5; const px = mx + lx * ux - ly * uy, py = my + lx * uy + ly * ux; if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.strokePath(); }
    g.lineStyle(1.2, lit(iron, 0.5), 0.9); g.lineBetween(mx - ux * 5 + uy * 5, my - uy * 5 - ux * 5, mx + ux * 5 + uy * 5, my + uy * 5 - ux * 5);
  }
}

// ── Starfall ───────────────────────────────────────────────────────────

/** Fallen stars cooling in an iron rack over a trough. They come up too hot to put in a pocket. */
export function starRack(g: G, x: number, y: number, iron: number): void {
  shadow(g, x, y + 3, 104, 15);
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 47, y - 17, 94, 20, 5); g.fillStyle(dim(iron, 0.2), 1); g.fillRoundedRect(x - 44, y - 14, 88, 14, 4); g.fillStyle(0x2c6a90, 1); g.fillEllipse(x, y - 15, 84, 8); g.fillStyle(0x9ae4ff, 0.8); g.fillEllipse(x - 14, y - 16, 30, 2.6); g.fillEllipse(x + 24, y - 15, 14, 2);
  for (const s of [-1, 1]) rod(g, { x: x + s * 42, y }, { x: x + s * 42, y: y - 66 }, 5, iron);
  for (const yy of [-64, -38]) rod(g, { x: x - 44, y: y + yy }, { x: x + 44, y: y + yy }, 4, lit(iron, 0.1));
  [[-26, -72], [1, -73], [27, -72], [-14, -46], [15, -47]].forEach(([dx, dy], i) => { g.lineStyle(2, INK, 1); g.lineBetween(x + dx - 8, y + dy + 8, x + dx + 8, y + dy + 8); drawMat(g, 'starmetal', x + dx, y + dy, 10.5 - (i > 2 ? 1 : 0)); });
}
export function starHeat(g: G, x: number, y: number, t: number): void {
  [[-26, -72], [1, -73], [27, -72], [-14, -46], [15, -47]].forEach(([dx, dy], i) => { const k = 0.5 + Math.sin(t * 2.1 + i * 1.9) * 0.5; glow(g, x + dx, y + dy, 15 + k * 7, mixC(0x6ae0ff, 0xffb06a, k), 0.07, 3); });
  for (let i = 0; i < 6; i++) { const p = (t * 0.5 + i / 6) % 1; g.fillStyle(0xe4f4ff, 0.34 * (1 - p)); g.fillCircle(x - 34 + i * 13 + Math.sin(p * 6 + i) * 5, y - 20 - p * 40, 3 + p * 7); }
}

// ── Stormeye ───────────────────────────────────────────────────────────

/** A sluice in a stone frame: a plate on a rack and pinion, a wheel to lift it, and the mark the rain has to reach. */
export function stormSluice(g: G, x: number, y: number, o: { stone: number; plate: number; brass: number; water: number }): void {
  shadow(g, x, y + 3, 120, 16);
  for (const s of [-1, 1]) { slab(g, x + s * 44 - 11, y - 88, 22, 90, o.stone, 3); for (let i = 1; i < 5; i++) { g.lineStyle(1.6, dim(o.stone, 0.4), 0.9); g.lineBetween(x + s * 44 - 11, y - 88 + i * 18, x + s * 44 + 11, y - 88 + i * 18); } }
  slab(g, x - 60, y - 104, 120, 18, lit(o.stone, 0.08), 4);
  g.fillStyle(INK, 1); g.fillRect(x - 33, y - 86, 66, 88); g.fillStyle(o.water, 1); g.fillRect(x - 31, y - 17, 62, 17); for (let i = 0; i < 4; i++) { g.fillStyle(lit(o.water, 0.4), 0.9); g.fillEllipse(x - 22 + i * 15, y - 8 + (i % 2) * 4, 13, 2.6); }
  slab(g, x - 30, y - 72, 60, 56, o.plate, 2); for (const yy of [-64, -44, -26]) { g.fillStyle(dim(o.plate, 0.3), 1); g.fillRect(x - 30, y + yy, 60, 4); for (let i = 0; i < 6; i++) { g.fillStyle(lit(o.plate, 0.5), 1); g.fillCircle(x - 25 + i * 10, y + yy + 2, 1.7); } }
  rod(g, { x, y: y - 72 }, { x, y: y - 132 }, 7, 0x8a92a0); for (let i = 0; i < 9; i++) { g.fillStyle(INK, 1); g.fillRect(x + 2, y - 128 + i * 6, 6, 2.6); }
  slab(g, x - 15, y - 116, 30, 14, dim(o.brass, 0.25), 3);
  // The gauge: a painted staff with the full mark.
  slab(g, x + 50, y - 84, 9, 86, 0xe8e4d8, 1); for (let i = 0; i < 8; i++) { g.fillStyle(i % 2 ? 0x24304a : 0xc8402e, 1); g.fillRect(x + 50, y - 80 + i * 10, i % 2 ? 9 : 5, 3); }
}
export function sluiceWheel(g: G, x: number, y: number, t: number, brass: number): void {
  const cx = x - 26, cy = y - 110, r = 17, a0 = Math.sin(t * 0.4) * 1.6;
  for (const [w, c] of [[7.5, INK], [4, brass]] as const) { g.lineStyle(w, c, 1); g.strokeCircle(cx, cy, r); for (let i = 0; i < 5; i++) { const a = a0 + i / 5 * TAU; g.lineBetween(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r); } }
  drawCritterBall(g, cx, cy, 5, brass, 1);
  for (let i = 0; i < 7; i++) { const p = (t * 1.3 + i * 0.37) % 1; g.fillStyle(0xbfe4f4, 1 - p); g.fillCircle(x - 27 + i * 9, y - 16 + p * 15, 1.9); }
}
/** A launching cradle with its ropes coiled and a fender made of everybody's old boots. */
export function dockClutter(g: G, x: number, y: number, wood: number, rope: number): void {
  shadow(g, x, y + 2, 96, 14);
  slab(g, x - 44, y - 30, 36, 31, wood, 3); g.lineStyle(3, dim(wood, 0.35), 1); g.lineBetween(x - 42, y - 28, x - 10, y - 1); g.lineBetween(x - 10, y - 28, x - 42, y - 1); slab(g, x - 37, y - 54, 27, 23, lit(wood, 0.1), 3); g.fillStyle(dim(wood, 0.35), 1); g.fillRect(x - 37, y - 44, 27, 3);
  for (let i = 3; i >= 0; i--) { g.lineStyle(9, INK, 1); g.strokeEllipse(x + 14, y - 4 - i * 5, 36, 13); g.lineStyle(5.4, i % 2 ? rope : lit(rope, 0.18), 1); g.strokeEllipse(x + 14, y - 4 - i * 5, 36, 13); }
  rod(g, { x: x + 40, y: y }, { x: x + 40, y: y - 36 }, 8, dim(wood, 0.2)); for (let i = 0; i < 3; i++) { g.lineStyle(3, rope, 1); g.lineBetween(x + 35, y - 30 + i * 3, x + 45, y - 28 + i * 3); }
}
