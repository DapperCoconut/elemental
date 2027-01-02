import type { Pt, Rect } from '../../IslesTypes';
import { dim, type G, lit, mixC, shadow } from '../../art/IsleArt';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../../elements/kits/ElementVisuals';
import { drawMat } from '../../../skills/MatArt';

/**
 * What Bedrock Hold's courts work with, everything a little too heavy: the yards of its three mines, the Potter's garden, the edge of the
 * Sand Sea and the Forge's wharf. Each court passes its own colours in. Everything stands on its (x, y).
 */

const INK = 0x17110f;
const STEEL = 0xb4bcc6;

const poly = (g: G, pts: Pt[], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts as Phaser.Geom.Point[], true); };
/** A block with a dark edge and one lit side. */
function block(g: G, x: number, y: number, w: number, h: number, c: number, r = 2): void {
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, r + 1);
  g.fillStyle(c, 1); g.fillRoundedRect(x, y, w, h, r);
  g.fillStyle(lit(c, 0.28), 0.85); g.fillRect(x + 2, y + 1, Math.max(1, w - 4), Math.max(1.5, Math.min(4, h * 0.2)));
  g.fillStyle(dim(c, 0.3), 0.6); g.fillRect(x + 2, y + h - Math.min(4, h * 0.2), Math.max(1, w - 4), Math.min(4, h * 0.2));
}
function bar(g: G, ax: number, ay: number, bx: number, by: number, w: number, c: number): void {
  g.lineStyle(w + 3.4, INK, 1); g.lineBetween(ax, ay, bx, by);
  g.lineStyle(w, c, 1); g.lineBetween(ax, ay, bx, by);
  g.lineStyle(Math.max(1, w * 0.3), lit(c, 0.32), 0.85); g.lineBetween(ax - w * 0.2, ay - w * 0.2, bx - w * 0.2, by - w * 0.2);
}

// ── Mine yards ─────────────────────────────────────────────────────────

/** What came up and was not wanted, `w` wide, with a few things showing that somebody will be sorry about. */
export function spoil(g: G, x: number, y: number, w: number, rock: number, ores: readonly string[], rng: () => number): void {
  const h = w * 0.44;
  shadow(g, x, y + 3, w * 1.12, 18, 0.34);
  for (let row = 5; row >= 0; row--) {
    const ww = w * (1 - row * 0.16), n = Math.max(2, Math.round(ww / 17));
    for (let i = 0; i < n; i++) {
      const px = x - ww / 2 + ww * (i + 0.5) / n + (rng() - 0.5) * 6, py = y - 5 - row * h / 6, r = 9 + rng() * 6, c = mixC(rock, rng() < 0.5 ? 0x000000 : 0xffffff, rng() * 0.18);
      poly(g, [{ x: px - r * 1.1, y: py + r * 0.8 }, { x: px - r * 0.95, y: py - r * 0.5 }, { x: px - r * 0.1, y: py - r * 0.95 }, { x: px + r, y: py - r * 0.4 }, { x: px + r * 1.1, y: py + r * 0.8 }], INK);
      poly(g, [{ x: px - r * 0.9, y: py + r * 0.6 }, { x: px - r * 0.75, y: py - r * 0.4 }, { x: px - r * 0.1, y: py - r * 0.72 }, { x: px + r * 0.8, y: py - r * 0.3 }, { x: px + r * 0.9, y: py + r * 0.6 }], c);
      poly(g, [{ x: px - r * 0.75, y: py - r * 0.4 }, { x: px - r * 0.1, y: py - r * 0.72 }, { x: px + r * 0.8, y: py - r * 0.3 }, { x: px, y: py - r * 0.1 }], lit(c, 0.24));
    }
  }
  ores.forEach((m, i) => drawMat(g, m, x - w * 0.28 + i * w * 0.56 / Math.max(1, ores.length - 1), y - h * (0.2 + (i % 2) * 0.34), 9));
}

/** Pit props, sawn and stacked with their ends out, and the saw still in one. */
export function propStack(g: G, x: number, y: number, wood: number): void {
  shadow(g, x, y + 3, 104, 15, 0.32);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) {
    const px = x - 38 + i * 19 + r * 9.5, py = y - 9 - r * 16;
    g.fillStyle(INK, 1); g.fillCircle(px, py, 11); g.fillStyle(dim(wood, 0.32), 1); g.fillCircle(px, py, 9.2);
    g.fillStyle(lit(wood, 0.28), 1); g.fillCircle(px, py, 7); g.lineStyle(1.2, dim(wood, 0.08), 1); g.strokeCircle(px, py, 4.6); g.strokeCircle(px + 0.5, py, 2.1);
  }
  for (const s of [-1, 1]) block(g, x + s * 54 - 3, y - 38, 6, 40, dim(wood, 0.34));
  poly(g, [{ x: x - 22, y: y - 50 }, { x: x + 24, y: y - 57 }, { x: x + 25, y: y - 46 }, { x: x - 21, y: y - 45 }], INK);
  poly(g, [{ x: x - 20, y: y - 49.5 }, { x: x + 23, y: y - 55 }, { x: x + 23, y: y - 47.5 }, { x: x - 19, y: y - 46.5 }], STEEL);
  block(g, x + 22, y - 60, 11, 16, 0xa04a3a, 3);
}

/** One prop, wedged upright, for practice: what you stand beside when the roof groans. */
export function standingProp(g: G, x: number, y: number, h: number, wood: number, lamp = 0xffd28a): void {
  shadow(g, x, y + 2, 38, 9, 0.32);
  block(g, x - 7, y - h, 14, h, wood, 3); for (let i = 1; i < 4; i++) { g.lineStyle(1.2, dim(wood, 0.35), 0.8); g.lineBetween(x - 3 + (i % 2) * 5, y - h * i / 4 + 9, x - 3 + (i % 2) * 5, y - h * i / 4 - 4); }
  block(g, x - 24, y - h - 9, 48, 10, dim(wood, 0.12), 2); block(g, x - 14, y - 5, 28, 7, 0x6a6460, 2);
  bar(g, x + 6, y - h + 14, x + 18, y - h + 10, 2.4, 0x4a4a50); g.lineStyle(1.6, INK, 1); g.lineBetween(x + 18, y - h + 10, x + 18, y - h + 16);
  g.fillStyle(lamp, 0.22); g.fillCircle(x + 18, y - h + 23, 14); block(g, x + 13, y - h + 17, 10, 13, lamp, 3);
}

/** A tub on its wheels, heaped. `critter`: somebody is having a rest in it instead. */
export function tub(g: G, x: number, y: number, body: number, ore: string, critter?: number): void {
  shadow(g, x, y + 4, 68, 13, 0.34);
  if (critter !== undefined) badger(g, x + 1, y - 37, critter); else for (let i = 0; i < 6; i++) drawMat(g, ore, x - 20 + i * 8, y - 35 - (i % 2) * 8, 9.5);
  poly(g, [{ x: x - 33, y: y - 36 }, { x: x + 33, y: y - 36 }, { x: x + 26, y: y - 7 }, { x: x - 26, y: y - 7 }], INK);
  poly(g, [{ x: x - 30, y: y - 34 }, { x: x + 30, y: y - 34 }, { x: x + 24, y: y - 9 }, { x: x - 24, y: y - 9 }], body);
  g.fillStyle(lit(body, 0.3), 0.85); g.fillRect(x - 30, y - 34, 60, 3.4); for (const s of [-1, 0, 1]) { g.fillStyle(dim(body, 0.3), 1); g.fillRect(x + s * 15 - 1.5, y - 30, 3, 20); }
  for (const s of [-1, 1]) { drawCritterBall(g, x + s * 15, y - 3, 7, 0x55555c, 1); g.fillStyle(STEEL, 1); g.fillCircle(x + s * 15, y - 3, 2); }
}
/** A badger in a miner's hat, hands over the edge. */
function badger(g: G, x: number, y: number, c: number): void {
  for (const s of [-1, 1]) drawCritterBall(g, x + s * 12, y - 23, 5, dim(c, 0.3), 1);
  drawCritterOrb(g, x, y - 9, 17, c, 1);
  poly(g, [{ x: x - 4, y: y - 25 }, { x: x + 4, y: y - 25 }, { x: x + 3, y: y - 1 }, { x: x - 3, y: y - 1 }], 0xf4ecdc);
  drawCritterEyes(g, x, y - 11, 16, 0.6, 1); drawCritterBall(g, x + 1, y - 3, 4, 0x2a2226, 1); drawCritterGlint(g, x, y - 9, 17, 0.6);
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 23, 30, 9); g.fillStyle(0xd8a83a, 1); g.fillEllipse(x, y - 24, 27, 7); g.fillEllipse(x, y - 27.5, 19, 10);
  g.fillStyle(0xfff4c0, 1); g.fillCircle(x, y - 28, 3.6);
  for (const s of [-1, 1]) drawCritterBall(g, x + s * 18, y + 3, 5.6, dim(c, 0.2), 1);
}

/** A narrow railway with its corners eased, for the ground layer. */
export function track(g: G, pts: readonly Pt[], sleeper: number): void {
  const line: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], a = pts[i - 1], b = pts[i + 1], la = Math.hypot(a.x - p.x, a.y - p.y), lb = Math.hypot(b.x - p.x, b.y - p.y), r = Math.min(46, la * 0.8, lb * 0.5);
    const s = { x: p.x + (a.x - p.x) * r / la, y: p.y + (a.y - p.y) * r / la }, e = { x: p.x + (b.x - p.x) * r / lb, y: p.y + (b.y - p.y) * r / lb };
    for (let q = 0; q <= 8; q++) { const k = q / 8, j = 1 - k; line.push({ x: s.x * j * j + 2 * p.x * j * k + e.x * k * k, y: s.y * j * j + 2 * p.y * j * k + e.y * k * k }); }
  }
  line.push(pts[pts.length - 1]);
  const at: { x: number; y: number; ux: number; uy: number }[] = [];
  for (let i = 0, left = 5; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
    for (; left < l; left += 16) at.push({ x: a.x + ux * left, y: a.y + uy * left, ux, uy });
    left -= l;
  }
  for (const s of at) {
    g.lineStyle(7, dim(sleeper, 0.5), 1); g.lineBetween(s.x - s.uy * 16, s.y + s.ux * 16 + 1.5, s.x + s.uy * 16, s.y - s.ux * 16 + 1.5);
    g.lineStyle(4.6, sleeper, 1); g.lineBetween(s.x - s.uy * 15, s.y + s.ux * 15, s.x + s.uy * 15, s.y - s.ux * 15);
  }
  const rail = line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: p.x, y: p.y, nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l }; });
  for (const side of [-9, 9]) for (const [w, c, dy] of [[4.4, 0x26221f, 1], [2, 0xa4acb4, 0]] as const) {
    g.lineStyle(w, c, 1); g.beginPath(); rail.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, p.x + p.nx * side, p.y + p.ny * side + dy)); g.strokePath();
  }
}

/** Trodden, chipped ground round a pit head, feathered out. */
export function yardGround(g: G, x: number, y: number, rx: number, ry: number, c: number, chip: number, rng: () => number): void {
  for (let k = 1; k > 0.5; k -= 0.045) { g.fillStyle(dim(c, 0.18), 0.075); g.fillEllipse(x, y, rx * 2 * k, ry * 2 * k); }
  for (let i = 0; i < 70; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * 0.95, px = x + Math.cos(a) * rx * r, py = y + Math.sin(a) * ry * r, s = 2 + rng() * 4;
    g.fillStyle(i % 3 ? mixC(chip, 0x000000, rng() * 0.3) : lit(chip, 0.25), 0.85); g.fillTriangle(px - s, py + s * 0.5, px + s * 0.2, py - s * 0.7, px + s, py + s * 0.5);
  }
}

// ── The garden ─────────────────────────────────────────────────────────

/** Turned clay with a tiled path between its two rows, for the ground layer. */
export function clayPlot(g: G, r: Rect, soil: number, tile: number, rng: () => number): void {
  for (const [k, a] of [[16, 0.3], [9, 0.5]] as const) { g.fillStyle(dim(soil, 0.35), a); g.fillRoundedRect(r.x - k, r.y - k * 0.7, r.w + k * 2, r.h + k * 1.4, 24); }
  g.fillStyle(soil, 1); g.fillRoundedRect(r.x, r.y, r.w, r.h, 18);
  for (let y = r.y + 14; y < r.y + r.h - 8; y += 12) {
    g.lineStyle(3, dim(soil, 0.24), 0.8); g.beginPath(); g.moveTo(r.x + 14, y);
    for (let x = r.x + 14; x < r.x + r.w - 12; x += 22) g.lineTo(x, y + Math.sin(x * 0.06 + y) * 2.2);
    g.strokePath();
  }
  for (let i = 0; i < r.w * r.h / 420; i++) { g.fillStyle(rng() < 0.5 ? lit(soil, 0.18) : dim(soil, 0.3), 0.8); g.fillEllipse(r.x + 12 + rng() * (r.w - 24), r.y + 8 + rng() * (r.h - 16), 3 + rng() * 5, 2 + rng() * 2); }
  // Broken tile and saucers pressed in for a kerb.
  const sherd = (x: number, y: number): void => { const c = mixC(tile, [0xffffff, 0x000000, 0xc8693c][Math.floor(rng() * 3)], rng() * 0.4); g.fillStyle(INK, 0.9); g.fillRoundedRect(x - 9.5, y - 5.5, 19, 12, 4); g.fillStyle(c, 1); g.fillRoundedRect(x - 8, y - 4.5, 16, 9, 3); g.fillStyle(0xffffff, 0.3); g.fillRect(x - 6, y - 3.5, 9, 2); };
  for (let x = r.x + 10; x < r.x + r.w - 6; x += 20) { sherd(x, r.y - 2); sherd(x + 4, r.y + r.h + 2); }
  for (let y = r.y + 14; y < r.y + r.h - 6; y += 15) { if (Math.abs(y - r.y - r.h / 2) < 20) continue; sherd(r.x - 1, y); sherd(r.x + r.w + 1, y); }
}

/** A rank of pots for a fence, one of them with something growing in it that nobody put there. */
export function potFence(g: G, x: number, y: number, w: number, clay: number, rng: () => number): void {
  const n = Math.max(2, Math.round(w / 27));
  shadow(g, x + w / 2, y + 2, w + 16, 11, 0.28);
  for (let i = 0; i < n; i++) {
    const px = x + w * (i + 0.5) / n, h = 21 + rng() * 9, c = mixC(clay, rng() < 0.5 ? 0x000000 : 0xffffff, rng() * 0.18);
    if (i % 3 === 1) for (const a of [-0.5, 0, 0.5]) { g.lineStyle(2.6, 0x5a8a4a, 1); g.lineBetween(px, y - h, px + Math.sin(a) * 15, y - h - 12 * Math.cos(a)); if (i % 2) drawCritterBall(g, px + Math.sin(a) * 15, y - h - 13 * Math.cos(a), 3, 0x7ad8e8, 1); }
    poly(g, [{ x: px - 12, y: y - h }, { x: px + 12, y: y - h }, { x: px + 8.5, y: y + 2 }, { x: px - 8.5, y: y + 2 }], INK);
    poly(g, [{ x: px - 10, y: y - h + 2 }, { x: px + 10, y: y - h + 2 }, { x: px + 7, y }, { x: px - 7, y }], c);
    poly(g, [{ x: px + 3, y: y - h + 2 }, { x: px + 10, y: y - h + 2 }, { x: px + 7, y }, { x: px + 2, y }], dim(c, 0.2));
    block(g, px - 12, y - h - 3, 24, 6, lit(c, 0.1), 2);
    if (i % 4 === 2) { g.lineStyle(1.6, 0x3a2420, 1); g.beginPath(); g.moveTo(px - 4, y - h + 4); g.lineTo(px, y - h + 10); g.lineTo(px - 3, y - h + 16); g.strokePath(); }
  }
}

/** A soldier that rang false, given a straw hat and a second career. The sparrow is not impressed. */
export function clayScarecrow(g: G, x: number, y: number, clay: number, glaze: number): void {
  shadow(g, x, y + 2, 48, 11, 0.32);
  block(g, x - 17, y - 7, 34, 9, dim(clay, 0.2), 3);
  bar(g, x - 30, y - 42, x + 30, y - 46, 8, dim(clay, 0.08));
  poly(g, [{ x: x - 17, y: y - 54 }, { x: x + 17, y: y - 54 }, { x: x + 21, y: y - 5 }, { x: x - 21, y: y - 5 }], INK);
  poly(g, [{ x: x - 15, y: y - 52 }, { x: x + 15, y: y - 52 }, { x: x + 18.5, y: y - 7 }, { x: x - 18.5, y: y - 7 }], clay);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) { g.fillStyle((r + i) % 2 ? dim(clay, 0.18) : lit(clay, 0.12), 1); g.fillRoundedRect(x - 14 + i * 7.3, y - 48 + r * 9, 6.2, 7.6, 1.5); }
  g.fillStyle(glaze, 1); g.fillRect(x - 17, y - 20, 34, 4);
  for (const s of [-1, 1]) { drawCritterBall(g, x + s * 33, y - 44 - s * 2, 6, clay, 1); for (let i = 0; i < 4; i++) { g.lineStyle(2, 0xe8cc74, 1); g.lineBetween(x + s * 30, y - 44, x + s * 41, y - 51 + i * 4.6); } }
  drawCritterOrb(g, x, y - 68, 16, lit(clay, 0.06), 1);
  g.fillStyle(INK, 1); g.fillCircle(x - 6, y - 69, 2.6); g.fillCircle(x + 6, y - 69, 2.6); g.fillRoundedRect(x - 5, y - 61, 10, 2.4, 1);
  g.lineStyle(2, INK, 1); g.beginPath(); g.moveTo(x + 10, y - 81); g.lineTo(x + 7, y - 74); g.lineTo(x + 11, y - 68); g.strokePath();
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 79, 54, 13); g.fillStyle(0xe0c070, 1); g.fillEllipse(x, y - 80, 50, 10); g.fillStyle(INK, 1); g.fillRoundedRect(x - 14, y - 96, 28, 18, 8); g.fillStyle(0xe8cc80, 1); g.fillRoundedRect(x - 12, y - 94, 24, 15, 7); g.fillStyle(glaze, 1); g.fillRect(x - 13, y - 84, 26, 4);
  sparrow(g, x + 22, y - 52);
}
function sparrow(g: G, x: number, y: number): void {
  for (const q of [-1, 1]) drawCritterBall(g, x + q * 3, y - 1.5, 2.2, 0xe0a040, 1);
  drawCritterOrb(g, x, y - 10, 8.6, 0xa0724a, 1); g.fillStyle(0xf0e0c8, 1); g.fillEllipse(x, y - 6.5, 10, 6);
  poly(g, [{ x: x - 7, y: y - 11 }, { x: x - 17, y: y - 15 }, { x: x - 7, y: y - 6 }], 0x6a4a30); poly(g, [{ x: x + 7, y: y - 13 }, { x: x + 14, y: y - 10 }, { x: x + 7, y: y - 8 }], 0xe0a040);
  drawCritterEyes(g, x, y - 10, 8.6, 0, 1); drawCritterGlint(g, x, y - 10, 8.6, 0.7);
}

/** Spade, rake, trowel and a coil of twine on a rail. */
export function toolRail(g: G, x: number, y: number, wood: number): void {
  shadow(g, x, y + 2, 84, 10, 0.28);
  for (const s of [-1, 1]) block(g, x + s * 37 - 3, y - 48, 6, 50, dim(wood, 0.2)); bar(g, x - 41, y - 44, x + 41, y - 44, 4.4, wood);
  bar(g, x - 25, y - 50, x - 23, y - 18, 3, 0xa87a4a); poly(g, [{ x: x - 31, y: y - 20 }, { x: x - 15, y: y - 20 }, { x: x - 16, y: y - 7 }, { x: x - 23, y }, { x: x - 30, y: y - 7 }], INK); poly(g, [{ x: x - 29, y: y - 18 }, { x: x - 17, y: y - 18 }, { x: x - 18, y: y - 8 }, { x: x - 23, y: y - 3 }, { x: x - 28, y: y - 8 }], STEEL);
  bar(g, x - 3, y - 52, x - 3, y - 9, 3, 0xa87a4a); bar(g, x - 12, y - 8, x + 6, y - 8, 3, STEEL); for (let i = 0; i < 5; i++) { g.lineStyle(2, STEEL, 1); g.lineBetween(x - 11 + i * 4, y - 6, x - 11 + i * 4, y - 1); }
  bar(g, x + 13, y - 42, x + 13, y - 30, 4, 0xb0503a); poly(g, [{ x: x + 8, y: y - 29 }, { x: x + 18, y: y - 29 }, { x: x + 13, y: y - 12 }], STEEL);
  g.lineStyle(4.6, INK, 1); g.strokeCircle(x + 27, y - 30, 8); g.lineStyle(2.6, 0xe0c890, 1); g.strokeCircle(x + 27, y - 30, 8); g.strokeCircle(x + 27, y - 30, 5);
}

/** A handcart with a potted plant on it, on its way to somebody else's garden. */
export function potCart(g: G, x: number, y: number, wood: number, clay: number, bloom: number): void {
  shadow(g, x, y + 3, 92, 13, 0.32);
  for (const [dx, h] of [[-16, 1], [14, 0.8]] as const) {
    for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.34, tx = x + dx + Math.sin(a) * 25 * h, ty = y - 44 - Math.cos(a) * 32 * h; g.lineStyle(2.6, 0x5a8a5a, 1); g.lineBetween(x + dx, y - 42, tx, ty); g.fillStyle(0x6aa06a, 1); g.fillEllipse((x + dx + tx) / 2 + 3, (y - 42 + ty) / 2, 8, 4); if (i % 2) drawCritterBall(g, tx, ty, 4.4, bloom, 1); }
    poly(g, [{ x: x + dx - 13, y: y - 45 }, { x: x + dx + 13, y: y - 45 }, { x: x + dx + 9, y: y - 20 }, { x: x + dx - 9, y: y - 20 }], INK); poly(g, [{ x: x + dx - 11, y: y - 43 }, { x: x + dx + 11, y: y - 43 }, { x: x + dx + 7.5, y: y - 21 }, { x: x + dx - 7.5, y: y - 21 }], clay); block(g, x + dx - 13, y - 48, 26, 6, lit(clay, 0.12), 2);
  }
  bar(g, x + 30, y - 18, x + 54, y - 29, 3.4, wood); block(g, x - 36, y - 21, 68, 8, wood, 2); bar(g, x + 26, y - 14, x + 28, y, 3.4, dim(wood, 0.2));
  drawCritterBall(g, x - 20, y - 9, 10.5, 0x6a5040, 1); for (let i = 0; i < 4; i++) { g.lineStyle(1.8, 0xc09a68, 1); g.lineBetween(x - 20 - Math.cos(i * 0.785) * 8, y - 9 - Math.sin(i * 0.785) * 8, x - 20 + Math.cos(i * 0.785) * 8, y - 9 + Math.sin(i * 0.785) * 8); }
}

/** A water jar on its stand with a dipper in it. */
export function waterJar(g: G, x: number, y: number, clay: number, water = 0x7ac0d8): void {
  shadow(g, x, y + 2, 44, 10, 0.3);
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 20, 42, 44); g.fillStyle(clay, 1); g.fillEllipse(x, y - 20, 38, 40); g.fillStyle(lit(clay, 0.25), 0.8); g.fillEllipse(x - 8, y - 27, 10, 18);
  g.fillStyle(0xf0e0c0, 0.9); for (let i = 0; i < 5; i++) g.fillCircle(x - 13 + i * 6.5, y - 18 + (i % 2) * 3, 1.8);
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 39, 32, 11); g.fillStyle(water, 1); g.fillEllipse(x, y - 39, 27, 8); g.fillStyle(0xffffff, 0.5); g.fillEllipse(x - 5, y - 40, 9, 2.4); bar(g, x + 6, y - 39, x + 17, y - 56, 2.6, 0x9a7048);
}

// ── The Sand Sea's edge ────────────────────────────────────────────────

/** Nets hung to shake the sand out of them, with their floats. */
export function netRack(g: G, x: number, y: number, w: number, pole: number, net: number, float: number): void {
  const l = x - w / 2, r = x + w / 2, top = (k: number): number => y - 64 + Math.sin(k * Math.PI) * 9, low = (k: number): number => y - 13 - Math.sin(k * 9.4) * 5;
  shadow(g, x, y + 2, w + 8, 10, 0.26);
  for (const p of [l, r]) { block(g, p - 3.5, y - 74, 7, 76, pole); drawCritterBall(g, p, y - 76, 4.6, lit(pole, 0.15), 1); }
  g.lineStyle(1.5, net, 0.9); const n = Math.round(w / 9);
  for (let i = 0; i < n; i++) for (const s of [0, 1]) { const a = (i + s) / n, b = (i + 1 - s) / n; for (let q = 0; q < 4; q++) g.lineBetween(l + w * a, top(a) + (low(a) - top(a)) * q / 4, l + w * b, top(b) + (low(b) - top(b)) * (q + 1) / 4); }
  g.lineStyle(3, dim(net, 0.35), 1); g.beginPath(); g.moveTo(l, top(0)); for (let i = 1; i <= 12; i++) g.lineTo(l + w * i / 12, top(i / 12)); g.strokePath();
  for (let i = 1; i < 6; i++) { const fx = l + w * i / 6; drawCritterBall(g, fx, low(i / 6), 4.4, i % 2 ? float : 0xf4ecd8, 1); g.fillStyle(0xf2d496, 0.7); g.fillEllipse(fx + 3, y + 1, 12, 3); }
}

/** Sandswimmers drying on a line between two oars. */
export function dryingLine(g: G, x: number, y: number, pole: number, fish: readonly number[]): void {
  shadow(g, x, y + 2, 104, 11, 0.28);
  for (const s of [-1, 1]) { bar(g, x + s * 52, y, x + s * 46, y - 70, 4.4, pole); g.fillStyle(INK, 1); g.fillEllipse(x + s * 45.5, y - 76, 13, 22); g.fillStyle(lit(pole, 0.12), 1); g.fillEllipse(x + s * 45.5, y - 76, 9.5, 18); }
  g.lineStyle(2, 0xe8dcc0, 1); g.beginPath(); g.moveTo(x - 46, y - 64); for (let i = 1; i <= 10; i++) g.lineTo(x - 46 + i * 9.2, y - 64 + Math.sin(i / 10 * Math.PI) * 6); g.strokePath();
  fish.forEach((c, i) => {
    const k = (i + 0.5) / fish.length, fx = x - 42 + 84 * k, fy = y - 60 + Math.sin(k * Math.PI) * 6, len = 30 + (i % 2) * 7;
    for (const [e, col] of [[2, INK], [0, c]] as const) { g.fillStyle(col, 1); for (let q = 0; q <= 8; q++) g.fillCircle(fx + Math.sin(q * 0.9) * 3, fy + 4 + q * len / 8, 5.4 - q * 0.42 + e); g.fillTriangle(fx, fy + len, fx - 6 - e, fy + len + 11 + e, fx + 6 + e, fy + len + 11 + e); }
    g.fillStyle(lit(c, 0.4), 0.8); g.fillEllipse(fx - 1.5, fy + 14, 3, 16); g.fillStyle(0xffffff, 1); g.fillCircle(fx + 1.6, fy + 5, 2.2); g.fillStyle(INK, 1); g.fillCircle(fx + 1.6, fy + 5.3, 1.1);
  });
}

/** A lidded basket with a tail out of it. */
export function creel(g: G, x: number, y: number, wicker: number, fish: number): void {
  shadow(g, x, y + 2, 44, 9, 0.3);
  poly(g, [{ x: x + 7, y: y - 24 }, { x: x + 21, y: y - 42 }, { x: x + 19, y: y - 32 }, { x: x + 30, y: y - 31 }], INK); poly(g, [{ x: x + 8, y: y - 23 }, { x: x + 20, y: y - 38 }, { x: x + 18, y: y - 30 }, { x: x + 27, y: y - 30 }], fish);
  block(g, x - 19, y - 24, 38, 24, wicker, 7);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { g.fillStyle((r + i) % 2 ? dim(wicker, 0.28) : lit(wicker, 0.16), 1); g.fillRect(x - 16 + i * 4.1, y - 20 + r * 6.2, 3.5, 4.8); }
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 25, 42, 12); g.fillStyle(lit(wicker, 0.1), 1); g.fillEllipse(x, y - 26, 38, 9); drawCritterBall(g, x, y - 20, 3, 0xd8b04a, 1);
}

/** Rods in a rack, each with a little flag: on sand you watch the flag, there being no float. */
export function rodRack(g: G, x: number, y: number, wood: number, flags: readonly number[]): void {
  shadow(g, x, y + 2, 66, 10, 0.28);
  flags.forEach((c, i) => {
    const bx = x - 22 + i * 44 / Math.max(1, flags.length - 1), tx = bx + 13, ty = y - 90 + (i % 2) * 11;
    bar(g, bx, y - 2, tx, ty, 2.6, i % 2 ? 0xa8743c : 0xc8964e); drawCritterBall(g, bx + 3, y - 20, 4, 0x8a929c, 1);
    poly(g, [{ x: tx, y: ty }, { x: tx + 15, y: ty + 4 }, { x: tx, y: ty + 9 }], INK); poly(g, [{ x: tx + 1, y: ty + 1.5 }, { x: tx + 12, y: ty + 4.2 }, { x: tx + 1, y: ty + 7 }], c);
  });
  for (const s of [-1, 1]) block(g, x + s * 31 - 3, y - 38, 6, 40, dim(wood, 0.2)); block(g, x - 36, y - 34, 72, 7, wood); block(g, x - 36, y - 10, 72, 7, dim(wood, 0.1));
}

// ── The wharf ──────────────────────────────────────────────────────────

/** Ship's plate, stacked on bearers, with the rivets showing. */
export function plateStack(g: G, x: number, y: number, n: number, iron: number, rust: number): void {
  shadow(g, x, y + 3, 92, 13, 0.34);
  for (const s of [-1, 1]) block(g, x + s * 26 - 5, y - 6, 10, 8, 0x5a4230, 1);
  for (let i = 0; i < n; i++) {
    const py = y - 12 - i * 7, dx = (i % 3 - 1) * 3, c = i % 4 === 2 ? rust : mixC(iron, 0xffffff, (i % 2) * 0.1);
    block(g, x - 38 + dx, py, 76, 5, c, 1); for (let k = 0; k < 7; k++) { g.fillStyle(lit(c, 0.45), 1); g.fillCircle(x - 33 + dx + k * 11, py + 3.2, 1.1); }
  }
}
/** An anchor nobody has come back for. */
export function anchor(g: G, x: number, y: number, c: number): void {
  shadow(g, x, y + 2, 58, 11, 0.32);
  for (const [e, col] of [[3.4, INK], [0, c]] as const) {
    g.lineStyle(7 + e, col, 1); g.lineBetween(x, y - 52, x, y - 6); g.beginPath(); g.arc(x, y - 28, 24, 0.25, Math.PI - 0.25, false); g.strokePath();
    g.lineStyle(5 + e, col, 1); g.lineBetween(x - 15, y - 46, x + 15, y - 46); g.strokeCircle(x, y - 60, 7);
    for (const s of [-1, 1]) g.fillTriangle(x + s * (16 - e / 2), y - 20, x + s * (32 + e), y - 18, x + s * (24 + e / 3), y - 33 - e);
  }
  g.lineStyle(1.8, lit(c, 0.4), 0.9); g.lineBetween(x - 2, y - 50, x - 2, y - 10);
}
/** An iron bollard with a hawser round it, the rope running off to (tx, ty). */
export function bollard(g: G, x: number, y: number, c: number, tx?: number, ty?: number): void {
  shadow(g, x, y + 2, 28, 8, 0.32);
  if (tx !== undefined && ty !== undefined) for (const [w, col] of [[5, INK], [3, 0xc8a878]] as const) { g.lineStyle(w, col, 1); g.beginPath(); g.moveTo(x, y - 12); for (let i = 1; i <= 8; i++) { const k = i / 8; g.lineTo(x + (tx - x) * k, y - 12 + (ty - y + 12) * k + Math.sin(k * Math.PI) * 9); } g.strokePath(); }
  block(g, x - 8, y - 20, 16, 21, c, 3); block(g, x - 11, y - 25, 22, 8, lit(c, 0.1), 4); for (let i = 0; i < 3; i++) { g.lineStyle(3.4, 0xc8a878, 1); g.lineBetween(x - 8, y - 14 + i * 4, x + 8, y - 12 + i * 4); }
}
