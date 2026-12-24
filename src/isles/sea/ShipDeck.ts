import Phaser from 'phaser';
import type { Pt } from '../IslesTypes';
import { at, FitKind, keyOf, Mat, MATS, ShipCells } from './ShipBlocks';

type G = Phaser.GameObjects.Graphics;

/** One block of the ship where it lies on screen. */
interface Slab { c: number; r: number; x: number; y: number; mat: Mat; fit?: FitKind; n: boolean; s: boolean; e: boolean; w: boolean }

/**
 * A built ship as a floor: where its blocks are, what touches them, and where feet may stand. Laid out bow up with the
 * middle of its bounding box at (`cx`, `cy`). A scene that turns the ship builds it round (0, 0) and turns the Graphics.
 */
export class ShipDeck {
  readonly slabs: Slab[] = [];
  readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number;

  constructor(cells: ShipCells, readonly cell: number, readonly cx: number, readonly cy: number) {
    const keys = Object.keys(cells).map(at);
    const cs = keys.map((k) => k[0]), rs = keys.map((k) => k[1]);
    const c0 = Math.min(...cs), c1 = Math.max(...cs), r0 = Math.min(...rs), r1 = Math.max(...rs);
    this.x0 = cx - (c1 - c0 + 1) * cell / 2; this.x1 = cx + (c1 - c0 + 1) * cell / 2;
    this.y0 = cy - (r1 - r0 + 1) * cell / 2; this.y1 = cy + (r1 - r0 + 1) * cell / 2;
    for (const [c, r] of keys) {
      const x = cells[keyOf(c, r)];
      this.slabs.push({
        c, r, x: this.x0 + (c - c0) * cell, y: this.y0 + (r - r0) * cell, mat: x.b, fit: x.f,
        n: !!cells[keyOf(c, r - 1)], s: !!cells[keyOf(c, r + 1)], e: !!cells[keyOf(c + 1, r)], w: !!cells[keyOf(c - 1, r)],
      });
    }
  }

  /** How big a block is drawn so that the whole ship fits, and a bigger ship is still more deck to stand on. */
  static cellFor(cells: ShipCells): number {
    const keys = Object.keys(cells).map(at);
    const w = Math.max(...keys.map((k) => k[0])) - Math.min(...keys.map((k) => k[0])) + 1;
    const h = Math.max(...keys.map((k) => k[1])) - Math.min(...keys.map((k) => k[1])) + 1;
    return Math.floor(Math.min(56, (230 + 17 * h) / h, 620 / w));
  }

  get length(): number { return this.y1 - this.y0; }
  get halfBeam(): number { return (this.x1 - this.x0) / 2; }

  /** How far the deck reaches from the centre line at height `y`. */
  half(y: number): number {
    let m = 0;
    for (const s of this.slabs) if (y >= s.y && y <= s.y + this.cell) m = Math.max(m, Math.abs(s.x - this.cx), Math.abs(s.x + this.cell - this.cx));
    return m;
  }

  on(x: number, y: number): boolean {
    return this.slabs.some((s) => x >= s.x && x <= s.x + this.cell && y >= s.y && y <= s.y + this.cell);
  }

  /** Distance from a point to the nearest block (0 aboard). */
  dist(x: number, y: number): number {
    let d = Infinity;
    for (const s of this.slabs) {
      const dx = Math.max(s.x - x, 0, x - s.x - this.cell), dy = Math.max(s.y - y, 0, y - s.y - this.cell);
      d = Math.min(d, Math.hypot(dx, dy));
    }
    return d;
  }

  /** The nearest place to (x, y) that feet can be: `rail` in from every open side. */
  stand(x: number, y: number, rail = 14): Pt {
    const k = Math.min(rail, this.cell * 0.4);
    let best: Pt = { x: this.cx, y: this.cy }, bd = Infinity;
    for (const s of this.slabs) {
      const px = Phaser.Math.Clamp(x, s.x + (s.w ? 0 : k), s.x + this.cell - (s.e ? 0 : k));
      const py = Phaser.Math.Clamp(y, s.y + (s.n ? 0 : k), s.y + this.cell - (s.s ? 0 : k));
      const d = (px - x) ** 2 + (py - y) ** 2;
      if (d < bd) { bd = d; best = { x: px, y: py }; }
      if (d === 0) break;
    }
    return best;
  }

  spot(rng: () => number): Pt {
    const s = this.slabs[Math.floor(rng() * this.slabs.length)];
    return this.stand(s.x + rng() * this.cell, s.y + rng() * this.cell);
  }

  fits(kind: FitKind): Pt[] {
    return this.slabs.filter((s) => s.fit === kind).map((s) => ({ x: s.x + this.cell / 2, y: s.y + this.cell / 2 }));
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  /** The blocks: nothing here moves, so draw it once and leave it. */
  drawBlocks(g: G, shadow = true): void {
    const C = this.cell;
    if (shadow) { g.fillStyle(0x000000, 0.25); for (const s of this.slabs) g.fillRect(s.x + 7, s.y + 10, C, C); }
    // The hull shows as a dark lip all round.
    g.fillStyle(0x120c08, 1);
    for (const s of this.slabs) g.fillRoundedRect(s.x - 4, s.y - 4, C + 8, C + 8, 5);
    for (const s of this.slabs) drawBlock(g, s.mat, s.x, s.y, C, s.c * 7 + s.r * 13);
    // A rail along every open side, in the block's own stuff.
    for (const s of this.slabs) {
      const m = MATS[s.mat], w = Math.max(3, C * 0.1);
      for (const [open, x, y, ww, hh] of [[!s.n, s.x, s.y, C, w], [!s.s, s.x, s.y + C - w, C, w], [!s.w, s.x, s.y, w, C], [!s.e, s.x + C - w, s.y, w, C]] as [boolean, number, number, number, number][]) {
        if (!open) continue;
        g.fillStyle(m.dark, 1); g.fillRect(x, y, ww, hh);
        g.fillStyle(m.lit, 0.55); g.fillRect(x, y, ww === C ? C : 1.5, hh === C ? C : 1.5);
      }
    }
  }

  /** Masts, engines, winches and guns. `aim`: where each cannon points; `kick`: 0–1 recoil. */
  drawFits(g: G, t: number, o: { accent: number; aim?: (p: Pt) => number; kick?: number; under?: number }): void {
    for (const s of this.slabs) {
      if (s.fit) drawFit(g, s.fit, s.x + this.cell / 2, s.y + this.cell / 2, this.cell, t + s.c, { accent: o.accent, ang: s.fit === 'cannon' ? o.aim?.({ x: s.x + this.cell / 2, y: s.y + this.cell / 2 }) : undefined, kick: o.kick });
    }
  }
}

const rnd = (seed: number, i: number): number => { const v = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453; return v - Math.floor(v); };

/** One block, its top left corner at (x, y). */
export function drawBlock(g: G, mat: Mat, x: number, y: number, C: number, seed = 0): void {
  const m = MATS[mat];
  g.fillStyle(m.color, 1); g.fillRect(x, y, C, C);
  if (mat === 'wood') {
    // Four planks fore and aft, each its own shade, with a butt joint and nails.
    const w = C / 4;
    for (let i = 0; i < 4; i++) {
      const v = rnd(seed, i);
      g.fillStyle(v > 0.5 ? m.lit : m.dark, 0.1 + 0.22 * Math.abs(v - 0.5)); g.fillRect(x + i * w, y, w, C);
      g.lineStyle(1.2, m.dark, 0.6); g.lineBetween(x + i * w, y, x + i * w, y + C);
      const jy = y + C * (0.2 + 0.6 * rnd(seed, i + 9));
      g.lineBetween(x + i * w, jy, x + (i + 1) * w, jy);
      g.fillStyle(m.dark, 0.8); g.fillCircle(x + (i + 0.5) * w, jy - C * 0.07, Math.max(0.8, C * 0.02)); g.fillCircle(x + (i + 0.5) * w, jy + C * 0.07, Math.max(0.8, C * 0.02));
    }
  } else if (mat === 'scrap') {
    // Two mismatched plates, rust running off the seam, rivets that were never in line.
    const cut = x + C * (0.35 + 0.3 * rnd(seed, 1)), hue = [0x8a5a3a, 0x5e6a5c, 0x6a5e70][Math.floor(rnd(seed, 2) * 3)];
    g.fillStyle(hue, 0.55); g.fillRect(x, y, cut - x, C);
    g.fillStyle(0xa8542a, 0.4); g.fillEllipse(x + C * rnd(seed, 3), y + C * rnd(seed, 4), C * 0.42, C * 0.26);
    g.fillStyle(0xc87a3a, 0.3); g.fillEllipse(x + C * (0.2 + 0.6 * rnd(seed, 5)), y + C * (0.2 + 0.6 * rnd(seed, 6)), C * 0.22, C * 0.16);
    g.lineStyle(1.5, m.dark, 0.9); g.lineBetween(cut, y, cut + C * 0.05, y + C); g.strokeRect(x + 0.5, y + 0.5, C - 1, C - 1);
    for (let i = 0; i < 4; i++) { g.fillStyle(m.lit, 0.85); g.fillCircle(cut + (i % 2 ? 1 : -1) * C * 0.09, y + C * (0.15 + i * 0.23), Math.max(1, C * 0.035)); }
  } else {
    // Rolled plate: a bevel, a soft sheen across it and a bolt in every corner.
    g.fillStyle(m.lit, 0.85); g.fillRect(x, y, C, C * 0.05); g.fillRect(x, y, C * 0.05, C);
    g.fillStyle(m.dark, 0.8); g.fillRect(x, y + C * 0.95, C, C * 0.05); g.fillRect(x + C * 0.95, y, C * 0.05, C);
    g.fillStyle(0xffffff, 0.14); g.fillPoints([{ x: x + C * 0.15, y }, { x: x + C * 0.45, y }, { x: x + C * 0.12, y: y + C }, { x, y: y + C }, { x, y: y + C * 0.5 }] as Phaser.Geom.Point[], true);
    for (const [bx, by] of [[0.16, 0.16], [0.84, 0.16], [0.16, 0.84], [0.84, 0.84]]) {
      g.fillStyle(m.dark, 1); g.fillCircle(x + C * bx, y + C * by, Math.max(1.2, C * 0.055)); g.fillStyle(m.lit, 1); g.fillCircle(x + C * bx - 0.5, y + C * by - 0.5, Math.max(0.7, C * 0.03));
    }
  }
}

/** A fitting from above, centred on its block. `ang` turns a cannon (0 is to the right). */
export function drawFit(g: G, kind: FitKind, x: number, y: number, C: number, t: number, o: { accent?: number; ang?: number; kick?: number } = {}): void {
  const s = C / 40;
  if (kind === 'mast') {
    // The yard with its sail furled along it, so the deck stays clear; the crew's colours fly from the top.
    const span = C * 0.85;
    g.fillStyle(0x000000, 0.2); g.fillRoundedRect(x - span + 3, y + 3 * s, span * 2, 9 * s, 4);
    g.fillStyle(0x4a3220, 1); g.fillRoundedRect(x - span, y - 3.5 * s, span * 2, 7 * s, 3);
    for (let i = 0; i < 9; i++) {
      const k = x - span * 0.88 + i * span * 0.22;
      g.fillStyle(0xe8dcc0, 1); g.fillCircle(k, y - s + Math.sin(t * 1.5 + i) * 0.6, 6 * s); g.fillStyle(0xc4b592, 0.9); g.fillCircle(k + 1.5 * s, y + 1.5 * s, 2.6 * s);
    }
    g.fillStyle(0x2a1a0e, 1); g.fillCircle(x, y, 9 * s); g.fillStyle(0x7a5636, 1); g.fillCircle(x, y, 6.4 * s); g.fillStyle(0xb08a5a, 1); g.fillCircle(x - 1.5 * s, y - 1.5 * s, 2.6 * s);
    g.fillStyle(o.accent ?? 0xff7a2f, 1); g.fillTriangle(x + 3 * s, y - 4 * s, x + 3 * s, y + 4 * s, x + (20 + Math.sin(t * 5) * 2) * s, y + Math.sin(t * 4) * 3 * s);
  } else if (kind === 'engine') {
    // A riveted boiler, a flywheel that turns, and a stack that smokes.
    g.fillStyle(0x000000, 0.25); g.fillRoundedRect(x - 14 * s, y - 13 * s, 32 * s, 32 * s, 5 * s);
    g.fillStyle(0x4a2a1e, 1); g.fillRoundedRect(x - 16 * s, y - 16 * s, 32 * s, 32 * s, 6 * s);
    g.fillStyle(0xb0623a, 1); g.fillRoundedRect(x - 13 * s, y - 14 * s, 26 * s, 17 * s, 7 * s); g.fillStyle(0xe8a070, 0.7); g.fillRoundedRect(x - 11 * s, y - 13 * s, 22 * s, 4 * s, 2 * s);
    g.fillStyle(0xff9a3a, 0.65 + 0.3 * Math.sin(t * 9)); g.fillRoundedRect(x - 6 * s, y + 6 * s, 12 * s, 7 * s, 2 * s);
    g.lineStyle(2 * s, 0x2a2a30, 1); g.strokeCircle(x + 9 * s, y + 8 * s, 5.5 * s);
    for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; g.lineBetween(x + 9 * s, y + 8 * s, x + 9 * s + Math.cos(a) * 5.5 * s, y + 8 * s + Math.sin(a) * 5.5 * s); }
    g.fillStyle(0x1a1a1e, 1); g.fillCircle(x - 7 * s, y - 6 * s, 5 * s);
    for (let i = 0; i < 4; i++) { const k = (t * 0.7 + i / 4) % 1; g.fillStyle(0xd8d4cc, 0.4 * (1 - k)); g.fillCircle(x - 7 * s + Math.sin(i * 2 + t) * 4 * s, y - 6 * s + k * 34 * s, (4 + k * 8) * s); }
  } else if (kind === 'net') {
    // A winch: a drum wound with rope between two cheeks. The net itself is out astern.
    g.fillStyle(0x000000, 0.22); g.fillRect(x - 13 * s, y - 6 * s, 30 * s, 18 * s);
    g.fillStyle(0x5a3a20, 1); g.fillRect(x - 16 * s, y - 11 * s, 5 * s, 22 * s); g.fillRect(x + 11 * s, y - 11 * s, 5 * s, 22 * s);
    g.fillStyle(0xc8b48a, 1); g.fillRoundedRect(x - 11 * s, y - 8 * s, 22 * s, 16 * s, 3 * s);
    for (let i = 0; i < 6; i++) { g.lineStyle(1.4 * s, 0x8a7448, 1); const k = x + (-9 + i * 3.6) * s; g.lineBetween(k, y - 8 * s, k + 1.5 * s, y + 8 * s); }
    g.lineStyle(1.5 * s, 0xe0d0a8, 1); g.lineBetween(x - 4 * s, y + 8 * s, x - 4 * s, y + 20 * s); g.lineBetween(x + 4 * s, y + 8 * s, x + 4 * s, y + 20 * s);
  } else {
    const a = o.ang ?? -Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), k = (o.kick ?? 0) * 5 * s;
    const p = (f: number, q: number): Phaser.Geom.Point => new Phaser.Geom.Point(x + ca * (f * s - k) - sa * q * s, y + sa * (f * s - k) + ca * q * s);
    g.fillStyle(0x000000, 0.22); g.fillCircle(x + 3 * s, y + 4 * s, 13 * s);
    g.fillStyle(0x4a3018, 1); g.fillCircle(x, y, 13 * s); g.lineStyle(2 * s, 0x8a6238, 1); g.strokeCircle(x, y, 10 * s);
    g.fillStyle(0x1c1c22, 1); g.fillPoints([p(-9, -5.5), p(22, -4), p(22, 4), p(-9, 5.5)], true);
    g.fillStyle(0x5c5c68, 1); g.fillPoints([p(-7, -4.5), p(20, -3.2), p(20, -1), p(-7, -1.5)], true);
    g.fillStyle(0x3a3a44, 1); g.fillPoints([p(18, -5.4), p(23, -5.4), p(23, 5.4), p(18, 5.4)], true);
    g.fillStyle(0xc8963a, 1); const b = p(-4, 0); g.fillCircle(b.x, b.y, 2 * s);
  }
}

/** The net out behind the ship: from `from`, trailing `len` straight aft, fuller as `fill` (0–1) rises. */
export function drawTrail(g: G, from: Pt, len: number, w: number, t: number, fill: number): void {
  const row = (k: number): [Pt, Pt] => {
    const sw = Math.sin(t * 2 + k * 4) * 5 * k, hw = w * (0.25 + 0.75 * Math.sin(Math.min(1, k * 1.1) * Math.PI * 0.62)), y = from.y + len * (0.25 + k * 0.75);
    return [{ x: from.x - hw + sw, y }, { x: from.x + hw + sw, y }];
  };
  g.lineStyle(1.4, 0xe8dcc0, 0.8);
  const [a, b] = row(0);
  g.lineBetween(from.x - 3, from.y, a.x, a.y); g.lineBetween(from.x + 3, from.y, b.x, b.y);
  g.lineStyle(1, 0xe8dcc0, 0.55);
  for (let i = 0; i <= 6; i++) {
    const [l, r] = row(i / 6), n = i < 6 ? row((i + 1) / 6) : null;
    g.lineBetween(l.x, l.y, r.x, r.y);
    if (n) for (let j = 0; j <= 5; j++) { const q = j / 5; g.lineBetween(l.x + (r.x - l.x) * q, l.y, n[0].x + (n[1].x - n[0].x) * (1 - q), n[0].y); }
  }
  for (let i = 0; i < Math.round(fill * 7); i++) { const [l, r] = row(0.35 + (i % 4) * 0.17), q = 0.2 + ((i * 0.37) % 0.6); g.fillStyle(i % 2 ? 0xbcd4e8 : 0x8ab0c8, 0.9); g.fillEllipse(l.x + (r.x - l.x) * q, l.y + Math.sin(t * 6 + i) * 2, 9, 4); }
  for (const p of row(0)) { g.fillStyle(0xe8743a, 1); g.fillCircle(p.x, p.y, 3); }
}
