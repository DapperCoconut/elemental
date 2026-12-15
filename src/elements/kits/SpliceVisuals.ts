import Phaser from 'phaser';

/**
 * Art for Splice (element id `quantum`). Pure drawing — no scene state, no gameplay; `SpliceKit`
 * owns all of that and calls these every frame into its own Graphics layers.
 *
 * One idea runs through all of it: a cut is a bright, razor-thin line with a dark slit under it.
 * The domination zone is a green field ringed by those cuts; a lifted piece of floor is a slab
 * whose edges are still glowing where it was cut out.
 */

export const SP = {
  green: 0x5dff8a,
  pale: 0xd8ffe4,
  deep: 0x0f3d22,
  dark: 0x06140c,
  rock: 0x6f6656,
  rockLit: 0x9a8f78,
  rockDark: 0x3c362c,
  white: 0xffffff,
} as const;

export interface Pt { x: number; y: number }

function jitter(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** The domination zone: a faint green field, a double rim of cut arcs turning against each other, and tick marks. */
export function drawZone(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, col: number, alpha = 1, inside = false): void {
  const pulse = 0.85 + 0.15 * Math.sin(t * 2.4);
  g.fillStyle(col, (inside ? 0.1 : 0.07) * alpha * pulse);
  g.fillCircle(x, y, r);
  g.fillStyle(col, 0.05 * alpha);
  g.fillCircle(x, y, r * 0.62);
  // Outer rim: six cut arcs, turning slowly.
  const arcs = 6;
  for (let i = 0; i < arcs; i++) {
    const a0 = t * 0.35 + (i / arcs) * Math.PI * 2;
    g.lineStyle(3, col, 0.55 * alpha);
    g.beginPath();
    g.arc(x, y, r, a0, a0 + (Math.PI * 2) / arcs * 0.72, false);
    g.strokePath();
    g.lineStyle(1, SP.pale, 0.7 * alpha);
    g.beginPath();
    g.arc(x, y, r, a0 + 0.04, a0 + (Math.PI * 2) / arcs * 0.68, false);
    g.strokePath();
  }
  // Inner counter-rim.
  g.lineStyle(1.2, col, 0.3 * alpha);
  for (let i = 0; i < 4; i++) {
    const a0 = -t * 0.55 + (i / 4) * Math.PI * 2;
    g.beginPath();
    g.arc(x, y, r - 12, a0, a0 + 1.1, false);
    g.strokePath();
  }
  // Tick marks every 15°, a few of them "cut" longer.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + t * 0.35;
    const long = i % 6 === 0;
    const r0 = r - (long ? 22 : 8);
    g.lineStyle(long ? 2 : 1, long ? SP.pale : col, (long ? 0.6 : 0.35) * alpha);
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    g.lineTo(x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2));
    g.strokePath();
  }
  // Centre sigil: two crossed cuts.
  g.lineStyle(1.5, col, 0.25 * alpha);
  for (const a of [Math.PI / 4 + t * 0.2, -Math.PI / 4 + t * 0.2]) {
    g.beginPath();
    g.moveTo(x - Math.cos(a) * 18, y - Math.sin(a) * 18);
    g.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18);
    g.strokePath();
  }
}

/**
 * A slash in the air: a tapered bright blade-line with a glow, sweeping from a to b over the
 * first third of its life and then fading. `k` is 0→1 over the slash's life.
 */
export function drawSlash(g: Phaser.GameObjects.Graphics, ax: number, ay: number, bx: number, by: number, k: number, col: number, width = 10): void {
  const sweep = Math.min(1, k / 0.3);
  const fade = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7;
  const ex = ax + (bx - ax) * sweep;
  const ey = ay + (by - ay) * sweep;
  const len = Math.hypot(ex - ax, ey - ay);
  if (len < 1) return;
  const nx = -(ey - ay) / len;
  const ny = (ex - ax) / len;
  const w = width * (0.6 + 0.4 * fade);
  // Glow lens.
  g.fillStyle(col, 0.22 * fade);
  g.beginPath();
  g.moveTo(ax, ay);
  g.lineTo((ax + ex) / 2 + nx * w, (ay + ey) / 2 + ny * w);
  g.lineTo(ex, ey);
  g.lineTo((ax + ex) / 2 - nx * w, (ay + ey) / 2 - ny * w);
  g.closePath();
  g.fillPath();
  // Core lens.
  g.fillStyle(SP.pale, 0.85 * fade);
  g.beginPath();
  g.moveTo(ax, ay);
  g.lineTo((ax + ex) / 2 + nx * w * 0.28, (ay + ey) / 2 + ny * w * 0.28);
  g.lineTo(ex, ey);
  g.lineTo((ax + ex) / 2 - nx * w * 0.28, (ay + ey) / 2 - ny * w * 0.28);
  g.closePath();
  g.fillPath();
  g.lineStyle(1, SP.white, fade);
  g.beginPath();
  g.moveTo(ax, ay);
  g.lineTo(ex, ey);
  g.strokePath();
  // Sparks off the leading tip while it is still sweeping.
  if (sweep < 1) {
    g.fillStyle(SP.white, 0.9);
    g.fillCircle(ex, ey, 2.4);
    g.fillStyle(col, 0.5);
    g.fillCircle(ex, ey, 5);
  }
}

/** A cut left on the floor: a dark slit with glowing lips and a few sparks. `alpha` fades it out. */
export function drawGroundCut(g: Phaser.GameObjects.Graphics, ax: number, ay: number, bx: number, by: number, t: number, col: number, alpha = 1, seed = 0): void {
  const len = Math.hypot(bx - ax, by - ay);
  if (len < 1) return;
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const nx = -uy;
  const ny = ux;
  g.lineStyle(7, SP.dark, 0.55 * alpha);
  g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.strokePath();
  g.lineStyle(3, col, (0.5 + 0.2 * Math.sin(t * 6 + seed)) * alpha);
  g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.strokePath();
  g.lineStyle(1, SP.pale, 0.8 * alpha);
  g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.strokePath();
  // Sparks hopping along the cut.
  for (let i = 0; i < 4; i++) {
    const u = (jitter(seed, i) + t * (0.25 + jitter(seed, i + 9) * 0.3)) % 1;
    const s = Math.sin((t * 8 + i * 2.1) % Math.PI);
    g.fillStyle(SP.pale, 0.8 * alpha * Math.max(0, s));
    g.fillCircle(ax + ux * len * u + nx * s * 4, ay + uy * len * u + ny * s * 4, 1.4);
  }
}

/** A dashed guide line while a cut is being dragged. */
export function drawGuide(g: Phaser.GameObjects.Graphics, ax: number, ay: number, bx: number, by: number, col: number, t: number): void {
  const len = Math.hypot(bx - ax, by - ay);
  if (len < 1) return;
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const dash = 10;
  const off = (t * 40) % (dash * 2);
  g.lineStyle(2, col, 0.75);
  for (let d = -off; d < len; d += dash * 2) {
    const s0 = Math.max(0, d);
    const s1 = Math.min(len, d + dash);
    if (s1 <= s0) continue;
    g.beginPath();
    g.moveTo(ax + ux * s0, ay + uy * s0);
    g.lineTo(ax + ux * s1, ay + uy * s1);
    g.strokePath();
  }
  g.fillStyle(col, 0.9);
  g.fillCircle(ax, ay, 3.5);
  g.lineStyle(1, SP.pale, 0.9);
  g.strokeCircle(bx, by, 5);
}

/**
 * A lifted slab of floor. `poly` is its footprint at ground level; it is drawn `raise` px up,
 * with its shadow on the ground at `shadowX/Y` offset. `glow` brightens the cut edges (held).
 */
export function drawRock(
  g: Phaser.GameObjects.Graphics, poly: Pt[], ox: number, oy: number, raise: number, t: number, col: number,
  opts: { shadow?: boolean; glow?: number; seed?: number; alpha?: number } = {},
): void {
  if (poly.length < 3) return;
  const a = opts.alpha ?? 1;
  const glow = opts.glow ?? 0;
  const seed = opts.seed ?? 0;
  const P = (p: Pt, dy = 0): Pt => ({ x: p.x + ox, y: p.y + oy - raise + dy });
  if (opts.shadow !== false && raise > 2) {
    const sk = Math.max(0.35, 1 - raise / 260);
    const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length + ox;
    const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length + oy;
    g.fillStyle(0x000000, 0.35 * a * sk);
    g.beginPath();
    poly.forEach((p, i) => {
      const x = cx + (p.x + ox - cx) * sk;
      const y = cy + (p.y + oy - cy) * sk;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    });
    g.closePath();
    g.fillPath();
  }
  const thick = 14;
  // Side faces: the polygon shifted down, darker — the slab's thickness.
  g.fillStyle(SP.rockDark, a);
  g.beginPath();
  poly.forEach((p, i) => { const q = P(p, thick); if (i === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); });
  g.closePath();
  g.fillPath();
  for (let i = 0; i < poly.length; i++) {
    const p0 = P(poly[i]);
    const p1 = P(poly[(i + 1) % poly.length]);
    g.fillStyle(i % 2 ? SP.rockDark : 0x4d463a, a);
    g.beginPath();
    g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.lineTo(p1.x, p1.y + thick); g.lineTo(p0.x, p0.y + thick);
    g.closePath();
    g.fillPath();
  }
  // Top face.
  g.fillStyle(SP.rock, a);
  g.beginPath();
  poly.forEach((p, i) => { const q = P(p); if (i === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); });
  g.closePath();
  g.fillPath();
  // A few cracks and pebbles across the top, seeded so they hold still.
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
  g.lineStyle(1.2, SP.rockDark, 0.7 * a);
  for (let i = 0; i < 3; i++) {
    const v = poly[Math.floor(jitter(seed, i) * poly.length) % poly.length];
    const m = 0.25 + jitter(seed, i + 4) * 0.4;
    const c = P({ x: cx, y: cy });
    const e = P({ x: cx + (v.x - cx) * m, y: cy + (v.y - cy) * m });
    g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(e.x, e.y); g.strokePath();
  }
  g.fillStyle(SP.rockLit, 0.8 * a);
  for (let i = 0; i < 5; i++) {
    const v = poly[i % poly.length];
    const m = 0.2 + jitter(seed, i + 20) * 0.55;
    const q = P({ x: cx + (v.x - cx) * m, y: cy + (v.y - cy) * m });
    g.fillCircle(q.x, q.y, 1.5 + jitter(seed, i + 30) * 2);
  }
  // Glowing cut edges.
  const edgeA = (0.6 + 0.25 * Math.sin(t * 5) + glow * 0.4) * a;
  g.lineStyle(3 + glow * 2, col, Math.min(1, edgeA * 0.6));
  g.beginPath();
  poly.forEach((p, i) => { const q = P(p); if (i === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); });
  g.closePath();
  g.strokePath();
  g.lineStyle(1, SP.pale, Math.min(1, edgeA));
  g.beginPath();
  poly.forEach((p, i) => { const q = P(p); if (i === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); });
  g.closePath();
  g.strokePath();
}

/** The hole left where a slab was cut out: a dark polygon with glowing rims. */
export function drawPit(g: Phaser.GameObjects.Graphics, poly: Pt[], col: number, alpha: number): void {
  if (poly.length < 3) return;
  g.fillStyle(SP.dark, 0.6 * alpha);
  g.beginPath();
  poly.forEach((p, i) => { if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
  g.closePath();
  g.fillPath();
  g.lineStyle(2, col, 0.5 * alpha);
  g.strokePath();
}

/**
 * The passive: the body split in two along the bullet's path, the halves sliding apart and back.
 * `ang` is the bullet's heading; `k` 0→1 over the split.
 */
export function drawSplit(g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, k: number, col: number): void {
  const open = Math.sin(Math.min(1, k) * Math.PI) * 16;
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  for (const side of [-1, 1]) {
    const cx = x + nx * open * side;
    const cy = y + ny * open * side;
    const a0 = ang + (side > 0 ? 0 : Math.PI);
    g.fillStyle(col, 0.22);
    g.beginPath();
    g.arc(cx, cy, 22, a0, a0 + Math.PI, false);
    g.closePath();
    g.fillPath();
    g.lineStyle(1.5, SP.pale, 0.75 * (1 - k * 0.5));
    g.beginPath();
    g.arc(cx, cy, 22, a0, a0 + Math.PI, false);
    g.closePath();
    g.strokePath();
  }
  // The cut itself, along the bullet's line.
  const L = 34;
  g.lineStyle(2, SP.white, 0.9 * (1 - k));
  g.beginPath();
  g.moveTo(x - Math.cos(ang) * L, y - Math.sin(ang) * L);
  g.lineTo(x + Math.cos(ang) * L, y + Math.sin(ang) * L);
  g.strokePath();
}

/** Graft's mark on a summon: a ring of stitches closing over it. `k` 0→1; `converted` stitches it green-gold. */
export function drawStitches(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number, col: number, converted: boolean): void {
  const r = 22 - k * 6;
  const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  const n = 8;
  const tint = converted ? 0xfff27a : col;
  g.lineStyle(converted ? 2.2 : 1.6, tint, 0.9 * a);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + k * 1.5;
    const cx = x + Math.cos(ang) * r;
    const cy = y + Math.sin(ang) * r;
    const s = 4;
    g.beginPath();
    g.moveTo(cx - s, cy - s); g.lineTo(cx + s, cy + s);
    g.moveTo(cx + s, cy - s); g.lineTo(cx - s, cy + s);
    g.strokePath();
  }
  g.lineStyle(1, tint, 0.5 * a);
  g.strokeCircle(x, y, r);
}

/** A soft ring: a slam's impact or a teleport's arrival. */
export function drawRing(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, k: number, col: number, width = 3): void {
  g.lineStyle(width * (1 - k), col, 0.8 * (1 - k));
  g.strokeCircle(x, y, r * (0.3 + 0.7 * k));
  g.fillStyle(col, 0.12 * (1 - k));
  g.fillCircle(x, y, r * (0.3 + 0.7 * k));
}

/** The storm's boundary: a ring that shivers, for Death by a Million Cuts. */
export function drawStormEdge(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, col: number, alpha: number): void {
  g.fillStyle(col, 0.06 * alpha);
  g.fillCircle(x, y, r);
  g.lineStyle(2, col, 0.55 * alpha);
  g.beginPath();
  const n = 48;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r + Math.sin(a * 9 + t * 14) * 2.5;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.strokePath();
}
