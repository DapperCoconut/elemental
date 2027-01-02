import { drawMat } from '../MatArt';
import { mulberry } from '../../isles/art/IsleArt';
import type { WreckKind } from './Haul';
import { type G, type Pt, TAU } from './Parts';

/** Wrecks from above, each kind its own ship: how she is built, what broke her, and what still shows over the water. */

interface Look { plank: number; rib: number; dark: number; sail: number; trim: number }
const LOOK: Record<WreckKind, Look> = {
  small: { plank: 0x8a6a44, rib: 0xb08e60, dark: 0x3e2a18, sail: 0xd8ccb0, trim: 0x6a7a5a },
  hold: { plank: 0x7a5032, rib: 0xa8764a, dark: 0x341e10, sail: 0xe8dcc0, trim: 0x3a7a8a },
  war: { plank: 0x4a4a54, rib: 0x7c7c8a, dark: 0x1e1e26, sail: 0xa83a32, trim: 0x9a9aa6 },
  gold: { plank: 0x7a3a2a, rib: 0xb8643a, dark: 0x30120c, sail: 0xf0e0b0, trim: 0xffc83a },
  ghost: { plank: 0x5a8a84, rib: 0xa8e8dc, dark: 0x1c3a3a, sail: 0xd0fff4, trim: 0x8affea },
  king: { plank: 0x3a2a5a, rib: 0x7a5ab8, dark: 0x140c26, sail: 0x8a2a4a, trim: 0xffc42a },
};

/** `a`: which way she lies; `left`: 0 to 1 of her still to come up; `alpha` for ghosts and mirages; `shade`: false when nothing lies under it. */
export function drawWreck(g: G, k: WreckKind, x: number, y: number, a: number, len: number, seed: number, t: number, left = 1, alpha = 1, shade = true, ice = false): void {
  const L = LOOK[k], r = mulberry(seed * 7 + 3), c = Math.cos(a), s = Math.sin(a), bob = Math.sin(t * 1.1 + seed) * 2, H = len / 2, B = len * (k === 'hold' ? 0.19 : k === 'small' ? 0.2 : 0.16);
  const P = (u: number, v: number, lift = 0): Pt => ({ x: x + c * u - s * v, y: y + s * u + c * v + bob - lift });
  const poly = (pts: Pt[], col: number, al = 1): void => { g.fillStyle(col, al * alpha); g.fillPoints(pts as Phaser.Geom.Point[], true); };
  const line = (p: Pt, q: Pt, w: number, col: number, al = 1): void => { g.lineStyle(w, col, al * alpha); g.lineBetween(p.x, p.y, q.x, q.y); };
  /** The shape of the hull, `m` times as big, from the bow (+) to the stern. */
  const hull = (m: number, u0 = -1, u1 = 1): Pt[] => {
    const up: Pt[] = [], down: Pt[] = [];
    for (let i = 0; i <= 12; i++) { const u = u0 + (u1 - u0) * i / 12, w = B * m * (u > 0.2 ? Math.sqrt(Math.max(0, 1 - ((u - 0.2) / 0.82) ** 2)) : u < -0.75 ? 0.78 : 1); up.push(P(u * H * m, -w)); down.unshift(P(u * H * m, w)); }
    return [...up, ...down];
  };
  if (shade) { g.fillStyle(0x000000, 0.28 * alpha); g.fillPoints(hull(1.16).map((p) => ({ x: p.x + 8, y: p.y + 14 })) as Phaser.Geom.Point[], true); }
  // Water breaking on her.
  g.lineStyle(3, 0xffffff, (0.3 + 0.14 * Math.sin(t * 2 + seed)) * alpha); g.strokePoints(hull(1.13 + 0.03 * Math.sin(t * 1.7)) as Phaser.Geom.Point[], true, true);
  // She broke in two: the bow half leans away from the stern.
  const crack = -0.06 + r() * 0.2, half = (u0: number, u1: number, dv: number): void => {
    const sh = (pts: Pt[]): Pt[] => pts.map((p) => ({ x: p.x - s * dv, y: p.y + c * dv }));
    poly(sh(hull(1.06, u0, u1)), L.dark); poly(sh(hull(0.94, u0, u1)), L.plank);
    for (let i = -2; i <= 2; i++) { const p = P(u0 * H * 0.9, i * B * 0.34 + dv), q = P(u1 * H * (Math.abs(i) === 2 ? 0.66 : 0.86), i * B * 0.34 * (u1 > 0.5 ? 0.62 : 1) + dv); line(p, q, 1.6, L.dark, 0.7); }
    for (let i = 0; i < 4; i++) { const u = (u0 + (u1 - u0) * (i + 0.5) / 4) * H, w = B * 0.9 * (u > H * 0.5 ? 0.6 : 1); line(P(u, -w + dv), P(u, w + dv), 3, L.rib, 0.55); }
  };
  half(-0.98, crack - 0.05, -B * 0.14); half(crack + 0.06, 1, B * 0.16);
  // The hole, with the water black in it, and smaller as she empties.
  const hx = (crack + 0.02) * H, hole = Array.from({ length: 11 }, (_, i) => { const b = i / 11 * TAU, q = B * (0.56 + r() * 0.3) * (0.7 + 0.3 * left); return P(hx + Math.cos(b) * q * 1.3, Math.sin(b) * q); });
  poly(hole, 0x06121c); g.lineStyle(2, L.rib, 0.8 * alpha); g.strokePoints(hole as Phaser.Geom.Point[], true, true);
  if (left > 0.05) for (let i = 0; i < 3; i++) { const b = t * 0.6 + i * 2.1, p = P(hx + Math.cos(b) * B * 0.4, Math.sin(b) * B * 0.26); g.fillStyle(L.trim, (0.45 + 0.4 * Math.sin(t * 5 + i * 2)) * alpha); g.fillCircle(p.x, p.y, 2.6); }
  // A mast that still stands, and its rag of sail.
  const m = P(-H * 0.45, 0), top = P(-H * 0.45 + 6, 0, len * 0.44), lean = Math.sin(t * 0.9 + seed) * 4;
  line(m, { x: top.x + lean, y: top.y }, k === 'small' ? 5 : 7, L.dark); line(m, { x: top.x + lean, y: top.y }, k === 'small' ? 2.5 : 4, L.rib);
  const yy = top.y + len * 0.07, hw = len * 0.16, rag: Pt[] = [{ x: top.x + lean - hw, y: yy }, { x: top.x + lean + hw, y: yy }];
  for (let i = 0; i <= 5; i++) rag.push({ x: top.x + lean + hw - i * hw * 0.4 + Math.sin(t * 2 + i) * 2, y: yy + len * (0.12 + (i % 2 ? 0.1 : 0) + r() * 0.05) });
  line({ x: rag[0].x - 4, y: yy }, { x: rag[1].x + 4, y: yy }, 4, L.dark); poly(rag, L.sail, 0.94);
  if (k === 'war') { const q = top.x + lean, w = yy + len * 0.07; line({ x: q - 8, y: w - 5 }, { x: q + 8, y: w + 7 }, 3, 0x1e1e26); line({ x: q + 8, y: w - 5 }, { x: q - 8, y: w + 7 }, 3, 0x1e1e26); }
  if (k === 'king') drawCrown(g, top.x + lean, yy + len * 0.09, 9, alpha);
  if (k === 'gold') { g.fillStyle(0xffc83a, alpha); g.fillCircle(top.x + lean, yy + len * 0.07, 6); }
  // What tells her trade: bales, guns, gilding, a figurehead.
  if (k === 'hold') for (let i = 0; i < 3; i++) { const p = P(H * (0.3 + i * 0.17), (i % 2 ? 1 : -1) * B * 0.26); g.fillStyle(L.dark, alpha); g.fillRoundedRect(p.x - 9, p.y - 8, 18, 16, 4); g.fillStyle(i % 2 ? 0xc8a468 : L.trim, alpha); g.fillRoundedRect(p.x - 7, p.y - 6, 14, 12, 3); g.lineStyle(1.5, L.dark, alpha); g.lineBetween(p.x, p.y - 6, p.x, p.y + 6); }
  if (k === 'war' || k === 'king') for (let i = 0; i < 4; i++) for (const q of [-1, 1]) { const p = P(H * (-0.75 + i * 0.36), q * B * 0.8), e = P(H * (-0.75 + i * 0.36), q * B * 1.3); line(p, e, 7, 0x121218); line(p, e, 3.5, L.trim); }
  if (k === 'gold' || k === 'king') { g.lineStyle(2.5, L.trim, 0.9 * alpha); g.strokePoints(hull(0.99, 0.15, 1).slice(0, 13) as Phaser.Geom.Point[]); const f = P(H * 1.06, 0); g.fillStyle(0x3a2408, alpha); g.fillCircle(f.x, f.y, 8); g.fillStyle(L.trim, alpha); g.fillCircle(f.x, f.y, 6); g.fillStyle(0xffffff, 0.8 * alpha); g.fillCircle(f.x - 2, f.y - 2, 2); }
  if (k === 'ghost') for (let i = 0; i < 5; i++) { const q = (t * 0.25 + i / 5) % 1, p = P(H * (-0.8 + i * 0.4), Math.sin(t + i * 2) * B, q * 46); g.fillStyle(0xc8fff0, 0.3 * (1 - q) * alpha); g.fillCircle(p.x, p.y, 5 + q * 9); }
  if (ice) {
    // Frozen in: a block of it over the whole of her.
    const out = hull(1.3); g.fillStyle(0xbfeaff, 0.5); g.fillPoints(out as Phaser.Geom.Point[], true); g.lineStyle(3, 0xffffff, 0.9); g.strokePoints(out as Phaser.Geom.Point[], true, true);
    for (let i = 0; i < 7; i++) { const p = P((r() * 2 - 1) * H, (r() * 2 - 1) * B), q = P((r() * 2 - 1) * H, (r() * 2 - 1) * B); g.lineStyle(1.6, 0xffffff, 0.55); g.lineBetween(p.x, p.y, (p.x + q.x) / 2 + 5, (p.y + q.y) / 2); g.lineBetween((p.x + q.x) / 2 + 5, (p.y + q.y) / 2, q.x, q.y); }
  }
}

export function drawCrown(g: G, x: number, y: number, r: number, a = 1): void {
  g.fillStyle(0x3a2408, a); g.fillPoints([{ x: x - r * 1.15, y: y + r * 0.75 }, { x: x - r * 1.25, y: y - r * 0.8 }, { x: x - r * 0.5, y: y - r * 0.1 }, { x, y: y - r * 1.15 }, { x: x + r * 0.5, y: y - r * 0.1 }, { x: x + r * 1.25, y: y - r * 0.8 }, { x: x + r * 1.15, y: y + r * 0.75 }] as Phaser.Geom.Point[], true);
  g.fillStyle(0xffc42a, a); g.fillPoints([{ x: x - r * 0.9, y: y + r * 0.5 }, { x: x - r, y: y - r * 0.4 }, { x: x - r * 0.45, y: y + r * 0.1 }, { x, y: y - r * 0.8 }, { x: x + r * 0.45, y: y + r * 0.1 }, { x: x + r, y: y - r * 0.4 }, { x: x + r * 0.9, y: y + r * 0.5 }] as Phaser.Geom.Point[], true);
  g.fillStyle(0xff4a6a, a); g.fillCircle(x, y + r * 0.2, r * 0.18);
}

/** What hangs on the cable: a crate, a chest, a gun, a beam, dripping. */
export function drawPiece(g: G, x: number, y: number, r: number, n: number, a: number, t: number, hatch = false): void {
  const c = Math.cos(a), s = Math.sin(a), P = (u: number, v: number): Pt => ({ x: x + (c * u - s * v) * r, y: y + (s * u + c * v) * r });
  const poly = (pts: Pt[], col: number): void => { g.fillStyle(col, 1); g.fillPoints(pts as Phaser.Geom.Point[], true); };
  const box = (w: number, h: number, col: number): void => poly([P(-w, -h), P(w, -h), P(w, h), P(-w, h)], col);
  if (hatch) { box(1.2, 0.95, 0x1a100a); box(1.08, 0.83, 0x7a5032); for (const k of [-0.5, 0, 0.5]) { const p = P(k * 1.9, -0.8), q = P(k * 1.9, 0.8); g.lineStyle(2, 0x341e10, 1); g.lineBetween(p.x, p.y, q.x, q.y); } box(1.12, 0.16, 0xc8963a); const p = P(0, 0); g.fillStyle(0xffe08a, 1); g.fillCircle(p.x, p.y, r * 0.26); g.fillStyle(0x2a1a0a, 1); g.fillCircle(p.x, p.y, r * 0.11); } else if (n % 4 === 0) { box(0.95, 0.85, 0x2a180a); box(0.84, 0.74, 0xa8743a); for (const k of [-0.5, 0.5]) { const p = P(k, -0.74), q = P(k, 0.74); g.lineStyle(3, 0x6a4420, 1); g.lineBetween(p.x, p.y, q.x, q.y); } } else if (n % 4 === 1) { box(1.3, 0.36, 0x1a120c); box(1.2, 0.26, 0x8a6a44); for (const k of [-0.8, 0.1, 0.7]) { const p = P(k, 0); g.fillStyle(0x3e2a18, 1); g.fillCircle(p.x, p.y, r * 0.08); } } else if (n % 4 === 2) { box(1.25, 0.42, 0x0e0e12); box(1.1, 0.3, 0x5c5c68); box(0.2, 0.46, 0x3a3a44); const p = P(1.2, 0); g.fillStyle(0x0e0e12, 1); g.fillCircle(p.x, p.y, r * 0.3); g.fillStyle(0x000000, 1); g.fillCircle(p.x, p.y, r * 0.16); } else { g.fillStyle(0x2a180a, 1); g.fillCircle(x, y, r); g.fillStyle(0x8a5a2e, 1); g.fillCircle(x, y, r * 0.88); g.lineStyle(3, 0x9aa0aa, 1); g.strokeCircle(x, y, r * 0.64); drawMat(g, 'scrapiron', x, y, r * 0.34); }
  for (let i = 0; i < 5; i++) { const q = (t * 1.6 + i * 0.2) % 1; g.fillStyle(0xbfeaff, 0.8 * (1 - q)); g.fillEllipse(x + (i - 2) * r * 0.4, y + r * 0.8 + q * 26, 3, 6); }
  // Weed and barnacles that came up with it.
  g.lineStyle(3, 0x3a8a5a, 0.9); for (const k of [-0.7, 0.3]) { const p = P(k, 0.5); g.lineBetween(p.x, p.y, p.x + Math.sin(t * 3 + k) * 4, p.y + r * 0.8); }
  for (const [u, v] of [[-0.6, -0.5], [0.55, 0.35], [0.7, -0.4]]) { const p = P(u, v); g.fillStyle(0xd0dcd8, 1); g.fillCircle(p.x, p.y, r * 0.11); g.fillStyle(0x5a6a66, 1); g.fillCircle(p.x, p.y, r * 0.05); }
}
