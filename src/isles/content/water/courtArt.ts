import type { Pt, Rect } from '../../IslesTypes';
import { dim, type G, lit, mixC, shadow } from '../../art/IsleArt';

/**
 * What the Drowned Reach's courts work with: the Slick's spoil and props, tubs and trestles on the fishing banks, ice saws, the Inkwell's garden.
 * Everything stands on (x, y). Each court passes its own colours in.
 */

const LINE = 0x120e10;
const poly = (g: G, pts: Pt[], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts as Phaser.Geom.Point[], true); };
/** A bar between two points, outlined, with a light edge. */
export function bar(g: G, a: Pt, b: Pt, w: number, c: number, line = LINE): void {
  g.lineStyle(w + 3, line, 1); g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(w, c, 1); g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(Math.max(1, w * 0.3), lit(c, 0.35), 0.8); g.lineBetween(a.x - w * 0.2, a.y - w * 0.22, b.x - w * 0.2, b.y - w * 0.22);
}
/** A block with an outline and a light top. */
export function block(g: G, x: number, y: number, w: number, h: number, c: number, r = 2): void {
  g.fillStyle(LINE, 1); g.fillRoundedRect(x - 1.8, y - 1.8, w + 3.6, h + 3.6, r + 1);
  g.fillStyle(c, 1); g.fillRoundedRect(x, y, w, h, r);
  g.fillStyle(lit(c, 0.3), 0.7); g.fillRect(x + 2, y + 1, w - 4, Math.max(1.4, h * 0.14));
}
/** A lump with a lit top facet. */
function lump(g: G, x: number, y: number, r: number, c: number, rng: () => number): void {
  const n = 6, turn = rng() * 6, pts = Array.from({ length: n }, (_, i) => { const a = turn + i * Math.PI * 2 / n, q = r * (0.8 + rng() * 0.3); return { x: x + Math.cos(a) * q, y: y + Math.sin(a) * q * 0.78 }; });
  poly(g, pts.map((p) => ({ x: x + (p.x - x) * 1.16, y: y + (p.y - y) * 1.2 })), LINE);
  poly(g, pts, c); poly(g, pts.map((p) => ({ x: x - r * 0.16 + (p.x - x) * 0.55, y: y - r * 0.22 + (p.y - y) * 0.48 })), lit(c, 0.2));
}

// ── The Slick: a mine with the sea in it ───────────────────────────────

/** What came up and nobody wanted, tipped in one place. `w` across; `seam` is what still glints in it. */
export function spoilHeap(g: G, x: number, y: number, w: number, rock: number, seam: number, rng: () => number): void {
  shadow(g, x, y + 2, w * 1.15, w * 0.24);
  const rows = 4;
  for (let r = rows - 1; r >= 0; r--) {
    const half = w * 0.5 * (1 - r * 0.24), n = Math.round(7 - r * 1.6), yy = y - r * w * 0.13;
    for (let i = 0; i < n; i++) lump(g, x - half + (i + 0.5) * half * 2 / n + (rng() - 0.5) * 6, yy - 4 - rng() * 5, w * 0.1 + rng() * w * 0.035, mixC(rock, rng() < 0.5 ? 0x000000 : 0xffffff, rng() * 0.14), rng);
  }
  for (let i = 0; i < 9; i++) { const u = (rng() - 0.5) * 0.7, v = rng() * (1 - Math.abs(u) * 1.6) * 0.42; g.fillStyle(LINE, 0.8); g.fillCircle(x + u * w, y - 6 - v * w, 3.6); g.fillStyle(i % 3 ? seam : 0xe8e0f0, 1); g.fillCircle(x + u * w, y - 6.6 - v * w, 2.4); }
}
/** Pit props: round timber stacked and roped, ends towards you. */
export function propStack(g: G, x: number, y: number, wood: number): void {
  shadow(g, x, y + 2, 92, 16);
  const end = (px: number, py: number, i: number): void => { g.fillStyle(LINE, 1); g.fillCircle(px, py, 11); g.fillStyle(lit(wood, 0.24 + (i % 3) * 0.05), 1); g.fillCircle(px, py, 9.2); g.lineStyle(1.4, dim(wood, 0.25), 0.9); g.strokeCircle(px, py, 5.6); g.strokeCircle(px, py, 2.2); };
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const px = x - 30 + i * 20 + r * 10, py = y - 10 - r * 17; g.fillStyle(LINE, 1); g.fillRoundedRect(px - 4, py - 20, 20, 20, 4); g.fillStyle(dim(wood, 0.25 + (i % 2) * 0.08), 1); g.fillRoundedRect(px - 2, py - 18, 16, 18, 4); }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) end(x - 30 + i * 20 + r * 10, y - 10 - r * 17, i + r);
  for (const s of [-1, 1]) bar(g, { x: x + s * 43, y: y + 1 }, { x: x + s * 39, y: y - 36 }, 4, dim(wood, 0.3));
}
/** A tub off the rails, full. `load` in it, `glow` from it. */
export function oreTub(g: G, x: number, y: number, metal: number, load: number, rng: () => number): void {
  shadow(g, x, y + 3, 58, 13);
  for (let i = 0; i < 7; i++) lump(g, x - 18 + i * 6, y - 31 - (i % 3) * 4, 7.5, mixC(load, 0xffffff, rng() * 0.25), rng);
  poly(g, [{ x: x - 29, y: y - 31 }, { x: x + 29, y: y - 31 }, { x: x + 22, y: y - 7 }, { x: x - 22, y: y - 7 }], LINE);
  poly(g, [{ x: x - 26, y: y - 28.5 }, { x: x + 26, y: y - 28.5 }, { x: x + 20, y: y - 9.5 }, { x: x - 20, y: y - 9.5 }], metal);
  g.fillStyle(lit(metal, 0.3), 1); g.fillRect(x - 26, y - 28.5, 52, 3); for (const dx of [-16, 0, 16]) { g.fillStyle(dim(metal, 0.4), 1); g.fillCircle(x + dx, y - 19, 1.9); }
  for (const s of [-1, 1]) { g.fillStyle(LINE, 1); g.fillCircle(x + s * 14, y - 4, 7); g.fillStyle(0x9aa4ae, 1); g.fillCircle(x + s * 14, y - 4, 4.6); g.fillStyle(LINE, 1); g.fillCircle(x + s * 14, y - 4, 1.8); }
}
/** Narrow track laid over sleepers, for the ground layer. */
export function tubTrack(g: G, pts: Pt[], wood: number, iron: number): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, n = { x: -u.y, y: u.x };
    for (let d = 4; d < len; d += 15) { const c = { x: a.x + u.x * d, y: a.y + u.y * d }; g.lineStyle(7, LINE, 0.9); g.lineBetween(c.x - n.x * 17, c.y - n.y * 17, c.x + n.x * 17, c.y + n.y * 17); g.lineStyle(4, wood, 1); g.lineBetween(c.x - n.x * 16, c.y - n.y * 16, c.x + n.x * 16, c.y + n.y * 16); }
    for (const s of [-1, 1]) { g.lineStyle(5, LINE, 1); g.lineBetween(a.x + n.x * 10 * s, a.y + n.y * 10 * s, b.x + n.x * 10 * s, b.y + n.y * 10 * s); g.lineStyle(2.4, iron, 1); g.lineBetween(a.x + n.x * 10 * s, a.y + n.y * 10 * s, b.x + n.x * 10 * s, b.y + n.y * 10 * s); }
  }
}
/** A hand pump over a drain, because the sea keeps getting in. */
export function bilgePump(g: G, x: number, y: number, metal: number, brass: number): void {
  shadow(g, x, y + 3, 50, 12);
  g.fillStyle(LINE, 1); g.fillEllipse(x + 26, y + 1, 34, 13); g.fillStyle(0x2a5a6a, 1); g.fillEllipse(x + 26, y + 1, 29, 10); g.fillStyle(0xbfeaf0, 0.5); g.fillEllipse(x + 22, y - 1, 11, 2.6);
  block(g, x - 12, y - 42, 20, 42, metal, 3); block(g, x - 15, y - 48, 26, 8, brass, 3); block(g, x - 16, y - 5, 28, 7, dim(metal, 0.25), 2);
  bar(g, { x: x + 8, y: y - 31 }, { x: x + 26, y: y - 27 }, 6, brass); bar(g, { x: x + 26, y: y - 27 }, { x: x + 26, y: y - 16 }, 6, brass);
  g.fillStyle(0x9fe0ea, 0.85); g.fillRect(x + 24, y - 14, 4, 14);
  bar(g, { x: x - 2, y: y - 48 }, { x: x - 2, y: y - 58 }, 4, 0x9aa4ae); bar(g, { x: x - 28, y: y - 68 }, { x: x + 10, y: y - 54 }, 5, 0x8a5a34);
  g.fillStyle(LINE, 1); g.fillCircle(x - 2, y - 58, 4.4); g.fillStyle(brass, 1); g.fillCircle(x - 2, y - 58, 2.8);
}

// ── Fishing banks ──────────────────────────────────────────────────────

const FIN = [0x9fc8d8, 0xd8a86a, 0x8ab8a0, 0xc0c8e0];
/** One fish, nose to the right, `s` half its length. */
export function fishShape(g: G, x: number, y: number, s: number, c: number, turn = 0): void {
  const P = (u: number, v: number): Pt => ({ x: x + (u * Math.cos(turn) - v * Math.sin(turn)) * s, y: y + (u * Math.sin(turn) + v * Math.cos(turn)) * s });
  const body = (k: number): Pt[] => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return P(Math.cos(a) * 0.78 * k + 0.1, Math.sin(a) * 0.36 * k); });
  poly(g, [P(-0.5, 0), P(-1.14, -0.46), P(-1, 0), P(-1.14, 0.46)], LINE); poly(g, body(1.14), LINE); poly(g, [P(-0.5, 0), P(-1.04, -0.34), P(-0.92, 0), P(-1.04, 0.34)], dim(c, 0.15)); poly(g, body(1), c);
  poly(g, [P(-0.45, -0.2), P(0.1, -0.34), P(0.65, -0.16), P(0.1, -0.1)], lit(c, 0.3)); const e = P(0.58, -0.06); g.fillStyle(0xffffff, 1); g.fillCircle(e.x, e.y, s * 0.11); g.fillStyle(LINE, 1); g.fillCircle(e.x, e.y, s * 0.06);
}
/** A tub of the morning's catch, tails up, with a scoop leaning on it. */
export function catchTub(g: G, x: number, y: number, wood: number, band: number): void {
  shadow(g, x, y + 3, 54, 14);
  bar(g, { x: x + 31, y: y + 1 }, { x: x + 15, y: y - 44 }, 3.6, 0x9a6a3a);
  g.fillStyle(LINE, 1); g.fillEllipse(x, y - 24, 48, 18); g.fillStyle(0x24343a, 1); g.fillEllipse(x, y - 24, 43, 14);
  FIN.forEach((c, i) => fishShape(g, x - 14 + i * 9.4, y - 30 - (i % 2) * 4, 12, c, 1.25 + (i - 1.5) * 0.24));
  poly(g, [{ x: x - 24, y: y - 23 }, { x: x + 24, y: y - 23 }, { x: x + 19, y: y + 3 }, { x: x - 19, y: y + 3 }], LINE);
  poly(g, [{ x: x - 21.6, y: y - 20.5 }, { x: x + 21.6, y: y - 20.5 }, { x: x + 17, y: y + 1 }, { x: x - 17, y: y + 1 }], wood);
  for (let i = -2; i <= 2; i++) { g.lineStyle(1.3, dim(wood, 0.35), 0.9); g.lineBetween(x + i * 7.6, y - 20, x + i * 6.2, y); }
  g.fillStyle(band, 1); g.fillRect(x - 20.6, y - 15, 41.2, 3); g.fillRect(x - 18.4, y - 5, 36.8, 3);
}
/** Lines and floats hung on a trestle to dry. */
export function lineRack(g: G, x: number, y: number, w: number, wood: number, floats: readonly number[]): void {
  shadow(g, x, y + 2, w + 16, 12);
  for (const s of [-1, 1]) { bar(g, { x: x + s * w / 2 - 8, y: y + 1 }, { x: x + s * w / 2, y: y - 46 }, 4, wood); bar(g, { x: x + s * w / 2 + 8, y: y + 1 }, { x: x + s * w / 2, y: y - 46 }, 4, dim(wood, 0.15)); }
  bar(g, { x: x - w / 2 - 6, y: y - 46 }, { x: x + w / 2 + 6, y: y - 46 }, 5, lit(wood, 0.08));
  const n = Math.max(3, Math.round(w / 19));
  for (let i = 0; i < n; i++) {
    const px = x - w / 2 + (i + 0.5) * w / n, drop = 15 + (i * 7) % 13;
    g.lineStyle(1.8, 0xe8dcc0, 1); g.lineBetween(px, y - 44, px, y - 44 + drop); g.lineStyle(1.4, 0xd0c4a0, 0.9); g.strokeEllipse(px, y - 40, 11, 8);
    const c = floats[i % floats.length], fy = y - 40 + drop; g.fillStyle(LINE, 1); g.fillCircle(px, fy, 6.4); g.fillStyle(c, 1); g.fillCircle(px, fy, 4.9); g.fillStyle(0xffffff, 0.9); g.fillRect(px - 4.8, fy - 0.6, 9.6, 2); g.fillStyle(lit(c, 0.5), 0.9); g.fillCircle(px - 1.6, fy - 2.4, 1.4);
  }
}
/** An ice saw, an auger and the blocks that came out of the hole. */
export function iceBlocks(g: G, x: number, y: number, ice: number): void {
  shadow(g, x, y + 3, 78, 15, 0.22);
  const cube = (cx: number, cy: number, s: number): void => {
    poly(g, [{ x: cx - s - 1.6, y: cy + 1.6 }, { x: cx - s - 1.6, y: cy - s * 1.1 }, { x: cx - s * 0.5, y: cy - s * 1.62 }, { x: cx + s * 1.44, y: cy - s * 1.62 }, { x: cx + s * 1.44, y: cy - s * 0.4 }, { x: cx + s + 1.4, y: cy + 1.6 }], dim(ice, 0.68));
    g.fillStyle(ice, 1); g.fillRect(cx - s, cy - s, s * 2, s); poly(g, [{ x: cx - s, y: cy - s }, { x: cx - s * 0.5, y: cy - s * 1.48 }, { x: cx + s * 1.34, y: cy - s * 1.48 }, { x: cx + s, y: cy - s }], lit(ice, 0.55)); poly(g, [{ x: cx + s, y: cy }, { x: cx + s, y: cy - s }, { x: cx + s * 1.34, y: cy - s * 1.48 }, { x: cx + s * 1.34, y: cy - s * 0.46 }], dim(ice, 0.22));
    g.lineStyle(1.6, 0xffffff, 0.8); g.lineBetween(cx - s * 0.7, cy - s * 0.25, cx - s * 0.2, cy - s * 0.78);
  };
  cube(x - 20, y, 14); cube(x + 14, y, 15); cube(x - 4, y - 17, 13);
  bar(g, { x: x + 44, y: y + 2 }, { x: x + 36, y: y - 48 }, 3.6, 0x8a949c); bar(g, { x: x + 28, y: y - 46 }, { x: x + 44, y: y - 50 }, 4, 0xb0402a);
  for (let i = 0; i < 4; i++) { g.lineStyle(2.6, 0xd8e2ea, 1); g.lineBetween(x + 38.5 + i * 1.5, y - 22 + i * 7, x + 46 + i * 1.2, y - 25 + i * 7); }
}

// ── The Inkwell's garden, drawn with a pen ─────────────────────────────

export interface PenInks { ink: number; paper: number; white: number; blue: number; soil: number }
/** A plot ruled like a ledger page: white kerb, black soil, a paper path between the two rows of beds. */
export function pageGarden(g: G, r: Rect, k: PenInks, rng: () => number): void {
  g.fillStyle(k.ink, 1); g.fillRoundedRect(r.x - 13, r.y - 13, r.w + 26, r.h + 28, 16);
  g.fillStyle(k.white, 1); g.fillRoundedRect(r.x - 9, r.y - 9, r.w + 18, r.h + 18, 13);
  g.lineStyle(1.4, k.ink, 0.7);
  for (let x = r.x - 2; x < r.x + r.w; x += 21) for (const y of [r.y - 9, r.y + r.h]) g.lineBetween(x + rng() * 3, y, x + rng() * 3, y + 9);
  for (let y = r.y + 8; y < r.y + r.h; y += 17) for (const x of [r.x - 9, r.x + r.w]) g.lineBetween(x, y + rng() * 3, x + 9, y + rng() * 3);
  g.fillStyle(k.ink, 1); g.fillRoundedRect(r.x, r.y, r.w, r.h, 8); g.fillStyle(k.soil, 1); g.fillRoundedRect(r.x + 2.5, r.y + 2.5, r.w - 5, r.h - 5, 7);
  for (let y = r.y + 13; y < r.y + r.h - 8; y += 12) { g.lineStyle(2.4, lit(k.soil, 0.13), 0.85); g.beginPath(); g.moveTo(r.x + 10, y); for (let x = r.x + 10; x <= r.x + r.w - 10; x += 20) g.lineTo(x, y + Math.sin(x * 0.07 + y * 1.7) * 1.8); g.strokePath(); }
  for (let i = 0; i < 46; i++) { g.fillStyle(rng() < 0.3 ? k.blue : lit(k.soil, 0.3), 0.7); g.fillEllipse(r.x + 10 + rng() * (r.w - 20), r.y + 10 + rng() * (r.h - 20), 2 + rng() * 4, 1.5 + rng() * 2); }
  // The path: loose sheets, trodden flat, with somebody's sums still on them.
  const mid = r.y + r.h / 2 + 6;
  for (let x = r.x + 20, i = 0; x < r.x + r.w - 12; x += 27, i++) {
    const t = (rng() - 0.5) * 0.3, c = Math.cos(t), s = Math.sin(t), q = (u: number, v: number): Pt => ({ x: x + u * c - v * s, y: mid + (i % 2 ? 3 : -3) + u * s + v * c });
    poly(g, [q(-13.5, -8.5), q(13.5, -8.5), q(13.5, 8.5), q(-13.5, 8.5)], k.ink); poly(g, [q(-12, -7), q(12, -7), q(12, 7), q(-12, 7)], k.paper);
    for (let l = -1; l <= 1; l++) { const a = q(-9, l * 4), b = q(4 + rng() * 5, l * 4); g.lineStyle(1.1, l ? k.ink : k.blue, 0.6); g.lineBetween(a.x, a.y, b.x, b.y); }
  }
}
/** A fence of worn out pen nibs, point up, wired together. From x, `w` wide, standing on y. */
export function nibFence(g: G, x: number, y: number, w: number, k: PenInks): void {
  const n = Math.round(w / 15), step = w / n;
  g.fillStyle(k.ink, 0.3); g.fillEllipse(x + w / 2, y + 2, w + 8, 8);
  for (const dy of [-11, -22]) { g.lineStyle(4.4, k.ink, 1); g.lineBetween(x - 3, y + dy, x + w + 3, y + dy); g.lineStyle(1.6, k.white, 1); g.lineBetween(x - 3, y + dy - 0.4, x + w + 3, y + dy - 0.4); }
  for (let i = 0; i <= n; i++) {
    const px = x + i * step, h = 34 + (i * 5) % 7, shape = (m: number): Pt[] => [{ x: px - 5 - m, y: y + m }, { x: px - 5.6 - m, y: y - h * 0.52 }, { x: px, y: y - h - m * 1.7 }, { x: px + 5.6 + m, y: y - h * 0.52 }, { x: px + 5 + m, y: y + m }];
    poly(g, shape(1.9), k.ink); poly(g, shape(0), i % 4 === 2 ? k.blue : k.white);
    g.lineStyle(1.2, k.ink, 1); g.lineBetween(px, y - h * 0.5, px, y - h); g.fillStyle(k.ink, 1); g.fillCircle(px, y - h * 0.48, 1.7); g.lineStyle(1, k.ink, 0.6); g.lineBetween(px + 2.4, y - 3, px + 2.4, y - h * 0.38);
  }
}
/** The Inkwell's scarecrow: an ink bottle for a head, a censor's gown, and a quill in each sleeve. Birds can read, apparently. */
export function censorCrow(g: G, x: number, y: number, k: PenInks): void {
  g.fillStyle(k.ink, 0.3); g.fillEllipse(x, y + 2, 46, 10);
  const line = (a: Pt, b: Pt, w: number, c: number): void => bar(g, a, b, w, c, k.ink);
  line({ x, y }, { x, y: y - 62 }, 5, k.white); line({ x: x - 33, y: y - 50 }, { x: x + 33, y: y - 46 }, 4, k.white);
  poly(g, [{ x: x - 32, y: y - 58 }, { x: x + 32, y: y - 56 }, { x: x + 34, y: y - 34 }, { x: x + 16, y: y - 38 }, { x: x + 21, y: y - 9 }, { x: x + 8, y: y - 13 }, { x, y: y - 8 }, { x: x - 9, y: y - 13 }, { x: x - 21, y: y - 9 }, { x: x - 15, y: y - 39 }, { x: x - 34, y: y - 36 }], k.ink);
  g.lineStyle(1.6, k.white, 0.9); for (const dx of [-8, 0, 8]) g.lineBetween(x + dx * 0.6, y - 50, x + dx * 1.3, y - 18);
  g.fillStyle(k.blue, 1); g.fillCircle(x, y - 46, 4.4); g.lineStyle(1.3, k.white, 1); g.strokeCircle(x, y - 46, 4.4);
  for (const s of [-1, 1]) { const hx = x + s * 36, hy = y - 46; g.lineStyle(3.6, k.ink, 1); g.lineBetween(hx, hy + 9, hx + s * 7, hy - 24); poly(g, [{ x: hx, y: hy - 2 }, { x: hx + s * 12, y: hy - 13 }, { x: hx + s * 11, y: hy - 33 }, { x: hx + s * 2, y: hy - 22 }], k.ink); poly(g, [{ x: hx + s * 1.6, y: hy - 5 }, { x: hx + s * 10, y: hy - 14 }, { x: hx + s * 9.6, y: hy - 28 }, { x: hx + s * 3.4, y: hy - 20 }], k.white); }
  // The bottle: half full, so it sloshes a frown.
  g.fillStyle(k.ink, 1); g.fillRoundedRect(x - 17, y - 92, 34, 33, 9); g.fillRect(x - 9, y - 101, 18, 11); g.fillStyle(k.white, 1); g.fillRoundedRect(x - 14.5, y - 89.5, 29, 28, 7); g.fillRect(x - 6.5, y - 99, 13, 9);
  g.fillStyle(k.blue, 1); g.fillRoundedRect(x - 14.5, y - 73, 29, 11.5, { tl: 0, tr: 0, bl: 7, br: 7 });
  for (const s of [-1, 1]) { g.fillStyle(k.ink, 1); g.fillCircle(x + s * 6, y - 79, 3.4); g.fillStyle(k.white, 1); g.fillCircle(x + s * 6 - 1, y - 80, 1.2); line({ x: x + s * 2, y: y - 84 }, { x: x + s * 10, y: y - 87 }, 0.6, k.ink); }
  g.lineStyle(2, k.white, 1); g.beginPath(); g.arc(x, y - 64, 5, Math.PI * 1.15, Math.PI * 1.85); g.strokePath();
  g.fillStyle(k.ink, 1); g.fillRect(x - 21, y - 105, 42, 5); g.fillRect(x - 12, y - 119, 24, 15); g.fillStyle(k.blue, 1); g.fillRect(x - 12, y - 109, 24, 3);
}
/** A spade with a nib for a blade, a blotting roller and a can with a long spout. */
export function penTools(g: G, x: number, y: number, k: PenInks): void {
  g.fillStyle(k.ink, 0.3); g.fillEllipse(x, y + 2, 66, 11);
  const line = (a: Pt, b: Pt, w: number, c: number): void => bar(g, a, b, w, c, k.ink);
  line({ x: x - 24, y: y - 14 }, { x: x - 18, y: y - 54 }, 3.6, k.white); line({ x: x - 24, y: y - 55 }, { x: x - 12, y: y - 53 }, 3.4, k.white);
  poly(g, [{ x: x - 34, y: y - 20 }, { x: x - 15, y: y - 18 }, { x: x - 18, y: y - 5 }, { x: x - 27, y: y + 4 }, { x: x - 33, y: y - 7 }], k.ink); poly(g, [{ x: x - 31.5, y: y - 17.5 }, { x: x - 17.6, y: y - 16 }, { x: x - 20, y: y - 6 }, { x: x - 26.5, y: y + 0.6 }, { x: x - 31, y: y - 7.6 }], k.blue);
  // The can.
  g.lineStyle(6, k.ink, 1); g.lineBetween(x + 16, y - 9, x + 35, y - 27); g.lineStyle(2.6, k.white, 1); g.lineBetween(x + 16, y - 9, x + 35, y - 27); g.fillStyle(k.ink, 1); g.fillEllipse(x + 36, y - 28, 12, 9);
  g.lineStyle(3, k.ink, 1); g.strokeEllipse(x + 4, y - 25, 21, 15); g.fillStyle(k.ink, 1); g.fillRoundedRect(x - 10, y - 22, 29, 25, 5); g.fillStyle(k.white, 1); g.fillRoundedRect(x - 7.6, y - 19.6, 24.2, 20.2, 4);
  g.lineStyle(1.2, k.ink, 0.65); for (let i = 0; i < 4; i++) g.lineBetween(x + 6 + i * 3, y - 1, x + 13 + Math.min(3, i * 2), y - 9 + i * 2); g.fillStyle(k.blue, 1); g.fillCircle(x - 1, y - 11, 3.4);
}
