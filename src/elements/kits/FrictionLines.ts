import Phaser from 'phaser';

/**
 * The lines on Friction's floor, and what they enclose. The Final Fault, the deep cuts (E+) and the skate park's bars are
 * all a `FloorLine`: something Wall Grind rides and, but for the bars, something a scratch can use as the missing side of
 * a loop. Everything here is in floor coordinates: where the blades are, not the body's centre.
 */

export interface Pt { x: number; y: number }

export interface FloorLine {
  pts: Pt[];
  /** A loop closed on it is packed with magma (the Final Fault). */
  magma?: boolean;
}

/** A place on a line: segment index plus how far along that segment, 0…1. */
interface Spot { d: number; at: number; p: Pt }

/** Skating this close to a line counts as being on it. */
export const TOUCH = 12;

export function segIntersect(a: Pt, b: Pt, c: Pt, d: Pt): { p: Pt; u: number } | null {
  const rx = b.x - a.x, ry = b.y - a.y;
  const sx = d.x - c.x, sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-6) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { p: { x: a.x + rx * t, y: a.y + ry * t }, u };
}

export function polyArea(p: Pt[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

export function inPoly(p: Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const xi = p[i].x, yi = p[i].y, xj = p[j].x, yj = p[j].y;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function distToSeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

/** The nearest place on a line to a point. */
export function nearestOn(line: FloorLine, x: number, y: number): Spot {
  let best: Spot = { d: Infinity, at: 0, p: line.pts[0] };
  for (let i = 1; i < line.pts.length; i++) {
    const a = line.pts[i - 1], b = line.pts[i];
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const u = l2 > 0 ? Phaser.Math.Clamp(((x - a.x) * dx + (y - a.y) * dy) / l2, 0, 1) : 0;
    const p = { x: a.x + dx * u, y: a.y + dy * u };
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < best.d) best = { d, at: i - 1 + u, p };
  }
  return best;
}

/** Where a step from `a` to `b` crosses a line, if it does. */
function crossing(line: FloorLine, a: Pt, b: Pt): Spot | null {
  for (let i = 1; i < line.pts.length; i++) {
    const hit = segIntersect(a, b, line.pts[i - 1], line.pts[i]);
    if (hit) return { d: 0, at: i - 1 + hit.u, p: hit.p };
  }
  return null;
}

/** A line's points from one place on it to another, either way along, both ends included. */
function stretch(line: FloorLine, from: Spot, to: Spot): Pt[] {
  const out = [from.p];
  if (from.at <= to.at) for (let i = Math.floor(from.at) + 1; i <= to.at; i++) out.push(line.pts[i]);
  else for (let i = Math.ceil(from.at) - 1; i >= to.at; i--) out.push(line.pts[i]);
  out.push(to.p);
  return out;
}

/** Where two lines meet, as a place on each. */
function meeting(a: FloorLine, b: FloorLine): [Spot, Spot] | null {
  for (let i = 1; i < a.pts.length; i++) {
    const s = crossing(b, a.pts[i - 1], a.pts[i]);
    if (s) return [nearestOn(a, s.p.x, s.p.y), s];
  }
  return null;
}

export interface Closed { poly: Pt[]; at: Pt; magma: boolean }

/**
 * The scratch has just been laid to its last point. If that step reached a line, look back for the last time it left that
 * line (or one that meets it): the scratch between, and the line itself, enclose the ground.
 */
export function closeOnLines(trail: Pt[], from: number, lines: FloorLine[], minArea: number): Closed | null {
  const n = trail.length;
  if (n - from < 3 || !lines.length) return null;
  const a = trail[n - 2], b = trail[n - 1];
  for (const line of lines) {
    let here = crossing(line, a, b);
    if (!here) {
      const near = nearestOn(line, b.x, b.y);
      if (near.d > TOUCH || nearestOn(line, a.x, a.y).d <= TOUCH) continue;
      here = near;
    }
    const ways = lines.map((l) => ({ l, via: l === line ? null : meeting(line, l) })).filter((w) => w.l === line || w.via);
    for (let j = n - 2; j >= from; j--) {
      for (const { l, via } of ways) {
        const left = (j > from ? crossing(l, trail[j - 1], trail[j]) : null) ?? nearestOn(l, trail[j].x, trail[j].y);
        if (left.d > TOUCH) continue;
        const back = via ? [...stretch(line, here, via[0]), ...stretch(l, via[1], left)] : stretch(line, here, left);
        const poly = [...trail.slice(j, n - 1).map((q) => ({ x: q.x, y: q.y })), ...back];
        if (polyArea(poly) >= minArea) return { poly, at: here.p, magma: !!line.magma || !!l.magma };
      }
    }
  }
  return null;
}

/**
 * The way along a line from its nearest place to (x, y), toward whichever end the aim points to. Too close to that end to
 * be worth it, it goes to the other.
 */
export function railFrom(line: FloorLine, x: number, y: number, ax: number, ay: number): Pt[] {
  const spot = nearestOn(line, x, y);
  const i = Math.min(line.pts.length - 2, Math.floor(spot.at));
  const tx = line.pts[i + 1].x - line.pts[i].x, ty = line.pts[i + 1].y - line.pts[i].y;
  const last = line.pts.length - 1;
  const start: Spot = { d: 0, at: 0, p: line.pts[0] }, end: Spot = { d: 0, at: last, p: line.pts[last] };
  const on = (ax - x) * tx + (ay - y) * ty >= 0;
  const way = stretch(line, spot, on ? end : start);
  return pathLen(way) >= 50 ? way : stretch(line, spot, on ? start : end);
}

export function pathLen(p: Pt[]): number {
  let n = 0;
  for (let i = 1; i < p.length; i++) n += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
  return n;
}

/** The place `run` px along a path, and which way it heads there. */
export function along(p: Pt[], run: number): { x: number; y: number; ang: number } {
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l <= 0) continue;
    if (run <= l || i === p.length - 1) {
      const u = Math.min(1, run / l);
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, ang: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    run -= l;
  }
  const e = p[p.length - 1];
  return { x: e.x, y: e.y, ang: 0 };
}

/** As many as `max` of the points, ends kept: for the wire. */
export function thin(p: Pt[], max: number): Pt[] {
  if (p.length <= max) return p;
  return Array.from({ length: max }, (_, i) => p[Math.round((i / (max - 1)) * (p.length - 1))]);
}
export const packPts = (p: Pt[]): string => p.map((q) => `${Math.round(q.x)},${Math.round(q.y)}`).join(',');
export function unpackPts(s: string, mx: (x: number) => number): Pt[] {
  const v = s.split(',').map(Number);
  const out: Pt[] = [];
  for (let i = 0; i + 1 < v.length; i += 2) if (Number.isFinite(v[i]) && Number.isFinite(v[i + 1])) out.push({ x: mx(v[i]), y: v[i + 1] });
  return out;
}

// ── The skate park (Q+) ─────────────────────────────────────────────────────

/** A banked ridge: an arc that carries a skater round it. */
export interface Berm { x: number; y: number; r: number; a0: number; a1: number }
export interface Park { berms: Berm[]; bars: FloorLine[] }

/** How far off a berm's ridge the blades may be and still be carried. */
export const BERM_W = 26;

/**
 * Two long berms face each other round the middle, so the ring they make is cut in half by the fault; a berm turns each
 * corner; two bent bars run up the sides. Mirrored left to right, because online each player sees the arena flipped.
 */
export function layPark(b: Phaser.Geom.Rectangle): Park {
  const P = Math.PI, cx = b.centerX, cy = b.centerY + 8;
  const ring = Math.min(160, b.height * 0.3), cr = Math.min(105, b.height * 0.2), inset = cr + 34;
  const berms: Berm[] = [
    { x: cx, y: cy, r: ring, a0: -1.36, a1: 1.36 }, { x: cx, y: cy, r: ring, a0: P - 1.36, a1: P + 1.36 },
    { x: b.left + inset, y: b.top + inset, r: cr, a0: P, a1: P * 1.5 }, { x: b.right - inset, y: b.top + inset, r: cr, a0: -P / 2, a1: 0 },
    { x: b.left + inset, y: b.bottom - inset, r: cr, a0: P / 2, a1: P }, { x: b.right - inset, y: b.bottom - inset, r: cr, a0: 0, a1: P / 2 },
  ];
  const far = Math.min(b.width * 0.32, ring + 130), h = b.height * 0.24;
  const bars = [-1, 1].map((s) => ({ pts: [{ x: cx + s * (far - 46), y: cy - h }, { x: cx + s * far, y: cy - h * 0.35 }, { x: cx + s * far, y: cy + h * 0.35 }, { x: cx + s * (far - 46), y: cy + h }] }));
  return { berms, bars };
}

/** Where (x, y) is on a berm: the angle round it from its middle, or null when it is off the arc. */
export function onBerm(m: Berm, x: number, y: number, slack = BERM_W): number | null {
  if (Math.abs(Math.hypot(x - m.x, y - m.y) - m.r) > slack) return null;
  const mid = (m.a0 + m.a1) / 2;
  const off = Phaser.Math.Angle.Wrap(Math.atan2(y - m.y, x - m.x) - mid);
  return Math.abs(off) <= (m.a1 - m.a0) / 2 ? off : null;
}
