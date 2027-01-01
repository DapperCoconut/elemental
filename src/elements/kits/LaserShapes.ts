/**
 * The shapes a laser can be trapped in: a circle (Laser Field, the phase field) or a convex polygon
 * (the long rectangle Disassembly builds, the hexagon a sprung laser trap closes round a body).
 * Plain geometry, no state: `LaserKit.trace` and the drawing both read it.
 */

export interface Pt { x: number; y: number }

export type FieldKind = 'circle' | 'rect' | 'hex' | 'phase';

export interface FieldShape {
  kind: FieldKind;
  x: number; y: number;
  /** Circle radius; corner distance for a hexagon; for a rectangle, about how far its middle reaches. */
  r: number;
  /** Rectangle only: heading of the long side, and the full length and width. */
  ang: number; len: number; wid: number;
}

const isRound = (s: FieldShape): boolean => s.kind === 'circle' || s.kind === 'phase';

/** The corners, clockwise on screen. Empty for a circle. */
export function corners(s: FieldShape): Pt[] {
  if (isRound(s)) return [];
  if (s.kind === 'hex') return hexagon(s.x, s.y, s.r, s.ang);
  const c = Math.cos(s.ang), n = Math.sin(s.ang), l = s.len / 2, w = s.wid / 2;
  return [[-l, -w], [l, -w], [l, w], [-l, w]].map(([a, b]) => ({ x: s.x + c * a - n * b, y: s.y + n * a + c * b }));
}

export function hexagon(x: number, y: number, r: number, rot: number): Pt[] {
  return Array.from({ length: 6 }, (_, i) => ({ x: x + Math.cos(rot + i * Math.PI / 3) * r, y: y + Math.sin(rot + i * Math.PI / 3) * r }));
}

/** Outward unit normal of the side a→b of a clockwise polygon, and how far (x, y) is past it (negative: inside). */
function side(a: Pt, b: Pt, x: number, y: number): { nx: number; ny: number; d: number } {
  const ex = b.x - a.x, ey = b.y - a.y, l = Math.hypot(ex, ey) || 1;
  const nx = ey / l, ny = -ex / l;
  return { nx, ny, d: (x - a.x) * nx + (y - a.y) * ny };
}

/** Whether a body of radius `pad` at (x, y) touches the shape. */
export function touches(s: FieldShape, x: number, y: number, pad = 0): boolean {
  if (isRound(s)) return Math.hypot(x - s.x, y - s.y) <= s.r + pad;
  const c = corners(s);
  return c.every((a, i) => side(a, c[(i + 1) % c.length], x, y).d <= pad);
}

/** Distance along (dx, dy) from outside at which a ray enters the shape, or null (missed, or it starts inside). */
export function entry(s: FieldShape, x: number, y: number, dx: number, dy: number): number | null {
  if (isRound(s)) {
    const fx = s.x - x, fy = s.y - y, d2 = fx * fx + fy * fy;
    if (d2 <= s.r * s.r) return null;
    const proj = fx * dx + fy * dy;
    if (proj <= 0.5) return null;
    const perp2 = d2 - proj * proj;
    return perp2 >= s.r * s.r ? null : Math.max(0.5, proj - Math.sqrt(s.r * s.r - perp2));
  }
  // Clip the ray against every side: the last way in must come before the first way out.
  const c = corners(s);
  let tIn = -Infinity, tOut = Infinity;
  for (let i = 0; i < c.length; i++) {
    const e = side(c[i], c[(i + 1) % c.length], x, y);
    const v = dx * e.nx + dy * e.ny;
    if (Math.abs(v) < 1e-9) { if (e.d > 0) return null; continue; }
    const t = -e.d / v;
    if (v < 0) tIn = Math.max(tIn, t); else tOut = Math.min(tOut, t);
  }
  return tIn > 0.5 && tIn < tOut ? tIn : null;
}

/** From a point inside (or on the rim): how far to the far side along (dx, dy), and the outward normal there. */
export function chord(s: FieldShape, x: number, y: number, dx: number, dy: number): { len: number; nx: number; ny: number } {
  if (isRound(s)) {
    const fx = x - s.x, fy = y - s.y, b = fx * dx + fy * dy;
    const len = Math.max(0, -b + Math.sqrt(Math.max(0, b * b - (fx * fx + fy * fy - s.r * s.r))));
    return { len, nx: (x + dx * len - s.x) / s.r, ny: (y + dy * len - s.y) / s.r };
  }
  const c = corners(s);
  let best = { len: Infinity, nx: 0, ny: 0 };
  for (let i = 0; i < c.length; i++) {
    const e = side(c[i], c[(i + 1) % c.length], x, y);
    const v = dx * e.nx + dy * e.ny;
    if (v <= 1e-9) continue;
    const len = Math.max(0, -e.d / v);
    if (len < best.len) best = { len, nx: e.nx, ny: e.ny };
  }
  return Number.isFinite(best.len) ? best : { len: 0, nx: -dx, ny: -dy };
}
