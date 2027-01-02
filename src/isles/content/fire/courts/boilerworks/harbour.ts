import type { AreaPainter, Pt, Rect, Solid } from '../../../../IslesTypes';
import { blob, dim, glow, lit, shadow, type G } from '../../../../art/IsleArt';
import { drawMat } from '../../../../../skills/MatArt';
import { drawWreck } from '../../../../../skills/seafaring/WreckArt';
import { poly, rod, slab } from '../../courtArt';
import {
  BRASS, BRASS_DARK, COPPER, COPPER_DARK, COPPER_LIT, HAZARD_YELLOW, HOT, HOT_LIT, IRON, IRON_DARK, IRON_LIT, REDLINE, VERDIGRIS,
  dial, hazardStripes, inView, noise, plate, rivets, steamPuff, valveWheel,
} from './util';

/**
 * The steam harbour in the south-west of the yard: an iron basin the boilers keep warm, open to the sea through the west wall, a crane with a
 * boiler of its own that hauls wrecks up in pieces, and the breakers' yard where the pieces are laid out. The court's quay stands on the south side.
 */

/** The water. It runs off the map in the west, which is the way out to sea. */
export const HARBOUR: Rect = { x: -40, y: 1100, w: 700, h: 320 };
export const QUAY: Pt = { x: 440, y: 1446 };
/** The salvage crane's foot, on the north side, and the spot of water its hook works over. */
const CRANE: Pt = { x: 200, y: 1084 };
const HOOK: Pt = { x: 372, y: 1216 };
const JIB: Pt = { x: 340, y: 930 };
const CYCLE = 16;
/** The hull on the cradle, in the breakers' yard. */
const HULL: Pt = { x: 860, y: 1452 };
const WET = 0x2c5a66;

export const HARBOUR_SOLIDS: Solid[] = [
  { kind: 'rect', x: 0, y: HARBOUR.y - 10, w: HARBOUR.x + HARBOUR.w + 10, h: HARBOUR.h + 16 },
  { kind: 'rect', x: CRANE.x - 58, y: CRANE.y - 34, w: 116, h: 34 },
  { kind: 'rect', x: HULL.x - 104, y: HULL.y - 24, w: 208, h: 24 },
  { kind: 'rect', x: 1002, y: 1416, w: 76, h: 16 },
  { kind: 'rect', x: 92, y: 1482, w: 84, h: 20 },
];

export function harbourGround(g: G, rng: () => number): void {
  const r = HARBOUR, R = r.x + r.w, B = r.y + r.h;
  // The quay apron: worn plates all round the water, with a striped edge so nobody can say they were not told.
  for (const a of [{ x: 0, y: r.y - 74, w: R + 96, h: 52 }, { x: 0, y: B + 22, w: R + 96, h: 74 }, { x: R + 22, y: r.y - 22, w: 74, h: r.h + 44 }] as Rect[]) {
    g.fillStyle(IRON_DARK, 1); g.fillRect(a.x - 4, a.y - 4, a.w + 8, a.h + 8);
    for (let y = a.y; y < a.y + a.h; y += 52) for (let x = a.x; x < a.x + a.w; x += 76) plate(g, x, y, Math.min(76, a.x + a.w - x), Math.min(52, a.y + a.h - y), dim(IRON, rng() * 0.22), rng);
  }
  g.fillStyle(IRON_DARK, 1); g.fillRoundedRect(r.x, r.y - 22, r.w + 22, r.h + 44, 22);
  g.fillStyle(IRON_LIT, 1); g.fillRoundedRect(r.x, r.y - 18, r.w + 18, r.h + 36, 18);
  hazardStripes(g, { x: 0, y: r.y - 16, w: R + 4, h: 9 }, 0.8, 16); hazardStripes(g, { x: 0, y: B + 7, w: R + 4, h: 9 }, 0.8, 16);
  rivets(g, { x: R + 9, y: r.y }, { x: R + 9, y: B }, 20, 2);
  // The far wall drops straight into the water, plated and weeping rust; the water is deep in the middle and warm at the outfall.
  g.fillStyle(0x14181c, 1); g.fillRoundedRect(r.x, r.y, r.w, r.h, 12);
  for (let x = 0; x < R - 8; x += 44) { g.fillStyle(x % 88 ? dim(IRON, 0.3) : dim(IRON, 0.42), 1); g.fillRect(x, r.y + 2, 42, 26); g.fillStyle(0x6a3018, 0.5); g.fillRect(x + 8 + rng() * 24, r.y + 6, 3, 16 + rng() * 8); }
  g.fillStyle(WET, 1); g.fillRoundedRect(r.x, r.y + 28, r.w - 4, r.h - 32, 12);
  for (let i = 0; i < 20; i++) blob(g, rng() * (R - 90) + 30, r.y + 76 + rng() * (r.h - 130), 50 + rng() * 60, 20 + rng() * 22, i % 3 ? 0x1e4652 : 0x3a7480, 0.35, rng, 9);
  blob(g, 300, r.y + 180, 200, 76, 0x173a46, 0.55, rng, 12);
  g.fillStyle(0xbfe0dc, 0.35); g.fillRect(0, r.y + 28, R - 10, 3);
  // Oil on it, in the colours oil goes.
  for (let i = 0; i < 6; i++) { const x = 60 + rng() * 520, y = r.y + 70 + rng() * 190; for (const [k, c] of [[1, 0x6a4a8a], [0.7, 0x3a8a7a], [0.4, 0xa88a3a]] as [number, number][]) { g.fillStyle(c, 0.16); g.fillEllipse(x, y, 62 * k, 20 * k); } }
  // Two outfall pipes from the boilers, green at the lip.
  for (const x of [470, 540]) { g.fillStyle(COPPER_DARK, 1); g.fillCircle(x, r.y + 14, 13); g.fillStyle(COPPER, 1); g.fillCircle(x, r.y + 14, 10); g.fillStyle(0x0c1014, 1); g.fillCircle(x, r.y + 14, 7); g.fillStyle(VERDIGRIS, 0.6); g.fillRect(x - 7, r.y + 22, 14, 9); }
  // A rope's length painted along the edge every few yards, and a ladder down.
  for (let i = 0; i < 2; i++) { const x = 610, y = r.y + 6; g.fillStyle(HAZARD_YELLOW, 0.9); g.fillRect(x + i * 18, y, 4, 42); } for (let i = 0; i < 5; i++) { g.fillStyle(HAZARD_YELLOW, 0.9); g.fillRect(610, r.y + 10 + i * 8, 22, 3); }
  // The breakers' yard: oily sand, chalked lots, and pieces of somebody's ship laid out in rows.
  for (let i = 0; i < 16; i++) blob(g, 790 + rng() * 250, 1420 + rng() * 80, 44 + rng() * 40, 18 + rng() * 14, i % 2 ? 0x4a4036 : 0x3c342c, 0.8, rng, 9);
  g.lineStyle(2, 0xd8d0bc, 0.4); for (let i = 0; i < 4; i++) g.strokeRect(776 + i * 66, 1470, 56, 34);
  for (const [i, m] of ['scrapiron', 'driftwood', 'brasslode', 'scrapiron'].entries()) for (let k = 0; k < 4; k++) drawMat(g, m, 788 + i * 66 + (k % 2) * 20 + rng() * 6, 1480 + (k >> 1) * 14, 7);
}

/** A stump of iron to tie a ship to, with a turn of rope on it. */
function bollard(g: G, x: number, y: number): void {
  shadow(g, x, y + 1, 26, 8);
  slab(g, x - 7, y - 17, 14, 18, IRON); g.fillStyle(IRON_DARK, 1); g.fillEllipse(x, y - 18, 24, 11); g.fillStyle(IRON_LIT, 1); g.fillEllipse(x, y - 20, 20, 8);
  for (let i = 0; i < 3; i++) { g.lineStyle(3, 0x6a5232, 1); g.strokeEllipse(x, y - 5 - i * 3, 18, 6); g.lineStyle(1.6, 0xc8a468, 1); g.strokeEllipse(x, y - 5 - i * 3, 18, 6); }
}

/** The crane, as far as it stands still: a riveted base, an upright boiler with a fire in it, and the driver's hut. */
function crane(g: G, rng: () => number): void {
  const { x, y } = CRANE;
  shadow(g, x, y + 4, 170, 30, 0.45);
  slab(g, x - 60, y - 24, 120, 25, IRON_DARK); hazardStripes(g, { x: x - 58, y: y - 9, w: 116, h: 8 }, 0.9, 13);
  for (const k of [-42, -14, 14, 42]) { g.fillStyle(IRON_DARK, 1); g.fillCircle(x + k, y - 2, 8); g.fillStyle(IRON_LIT, 1); g.fillCircle(x + k, y - 2, 4); }
  // Boiler, with its banding, fire door and stack.
  g.fillStyle(COPPER_DARK, 1); g.fillRoundedRect(x - 58, y - 102, 50, 82, 16); g.fillStyle(COPPER, 1); g.fillRoundedRect(x - 55, y - 99, 44, 76, 14); g.fillStyle(COPPER_LIT, 0.6); g.fillRoundedRect(x - 50, y - 92, 7, 62, 3);
  for (const k of [-84, -60, -36]) { g.fillStyle(COPPER_DARK, 1); g.fillRect(x - 56, y + k, 46, 4); rivets(g, { x: x - 52, y: y + k + 2 }, { x: x - 14, y: y + k + 2 }, 8, 1.2, BRASS); }
  g.fillStyle(IRON_DARK, 1); g.fillRoundedRect(x - 44, y - 54, 24, 19, 4); g.fillStyle(HOT, 1); g.fillRoundedRect(x - 41, y - 51, 18, 13, 3); g.fillStyle(HOT_LIT, 0.9); g.fillRect(x - 38, y - 44, 12, 5);
  slab(g, x - 41, y - 144, 15, 46, IRON); slab(g, x - 45, y - 149, 23, 8, IRON_LIT); dial(g, x - 33, y - 74, 9, 0.7);
  // Driver's hut: plate walls, a lit window, a wheel, and a tin roof.
  slab(g, x - 4, y - 92, 58, 70, lit(IRON, 0.08)); plate(g, x - 2, y - 90, 54, 66, IRON, rng); g.fillStyle(0x14100c, 1); g.fillRect(x + 6, y - 82, 38, 28); g.fillStyle(0xffc070, 0.9); g.fillRect(x + 8, y - 80, 34, 24); g.fillStyle(0x14100c, 1); g.fillRect(x + 24, y - 80, 2.5, 24);
  valveWheel(g, x + 33, y - 62, 7, 0.4, REDLINE); poly(g, [{ x: x - 12, y: y - 90 }, { x: x + 62, y: y - 90 }, { x: x + 52, y: y - 108 }, { x: x - 4, y: y - 108 }], IRON_DARK); poly(g, [{ x: x - 8, y: y - 92 }, { x: x + 58, y: y - 92 }, { x: x + 50, y: y - 106 }, { x: x - 1, y: y - 106 }], COPPER);
  // The drum the cable winds on.
  g.fillStyle(IRON_DARK, 1); g.fillRect(x + 4, y - 44, 42, 19); g.fillStyle(0x8a8074, 1); g.fillRect(x + 9, y - 42, 32, 15); for (let i = 0; i < 7; i++) { g.fillStyle(0x4a443c, 1); g.fillRect(x + 11 + i * 4.4, y - 42, 1.4, 15); }
}

/** Half of a ship, propped on the slip with her ribs showing: what the crane has brought up so far. */
function cradledHull(g: G, rng: () => number): void {
  const { x, y } = HULL, plank = 0x7a5a3a;
  shadow(g, x, y + 3, 240, 30, 0.45);
  for (const k of [-78, -26, 26, 78]) { rod(g, { x: x + k - 14, y }, { x: x + k, y: y - 36 }, 7, 0x6a4a2c); rod(g, { x: x + k + 14, y }, { x: x + k, y: y - 36 }, 7, 0x6a4a2c); }
  // The far side, then the ribs, then what is left of the near side.
  poly(g, [{ x: x - 108, y: y - 98 }, { x: x + 92, y: y - 92 }, { x: x + 128, y: y - 118 }, { x: x + 92, y: y - 34 }, { x: x - 92, y: y - 30 }], 0x24160c); poly(g, [{ x: x - 103, y: y - 95 }, { x: x + 90, y: y - 88 }, { x: x + 120, y: y - 109 }, { x: x + 88, y: y - 38 }, { x: x - 88, y: y - 34 }], dim(plank, 0.5));
  for (let i = 0; i < 8; i++) { const px = x - 86 + i * 25, top = y - 104 - (i % 3) * 9 - rng() * 8; rod(g, { x: px + 5, y: y - 36 }, { x: px - 3, y: top }, 7, lit(plank, 0.22)); }
  const rows: [number, number, number][] = [[-22, -92, 96], [-36, -98, 104], [-50, -102, 30], [-50, 62, 110], [-64, 84, 114]];
  for (const [dy, a, b] of rows) { slab(g, x + a, y + dy - 15, b - a, 14, mixPlank(plank, rng())); for (let px = x + a + 8; px < x + b - 4; px += 22) { g.fillStyle(IRON_LIT, 1); g.fillCircle(px, y + dy - 8, 1.7); } }
  // Her name, painted on. Most of it came up.
  g.fillStyle(0xe8dcc0, 0.9); for (const [i, w] of [7, 4, 8, 5].entries()) g.fillRect(x + 70 + i * 10, y - 47, w, 5);
  // Weed, and a chalk mark that means the Store has seen it.
  for (let i = 0; i < 9; i++) { const px = x - 90 + i * 21 + rng() * 8, len = 9 + rng() * 15; g.lineStyle(3.4, 0x2c5a3a, 1); g.lineBetween(px, y - 24, px + (rng() - 0.5) * 6, y - 24 + len); g.lineStyle(1.6, 0x5a9a5a, 1); g.lineBetween(px, y - 24, px + (rng() - 0.5) * 6, y - 26 + len); }
  g.lineStyle(3, 0xf0e8d0, 0.85); g.lineBetween(x - 70, y - 44, x - 54, y - 28); g.lineBetween(x - 54, y - 44, x - 70, y - 28);
}
const mixPlank = (c: number, k: number): number => (k < 0.5 ? dim(c, 0.14 * k * 2) : lit(c, 0.2 * (k - 0.5)));

/** A ship's engine, up on blocks, still dripping. */
function wreckEngine(g: G, x: number, y: number): void {
  shadow(g, x, y + 2, 90, 16);
  slab(g, x - 36, y - 10, 72, 11, 0x6a4a2c); slab(g, x - 32, y - 40, 64, 31, dim(IRON, 0.1));
  g.fillStyle(COPPER_DARK, 1); g.fillRoundedRect(x - 27, y - 62, 24, 28, 7); g.fillRoundedRect(x + 3, y - 62, 24, 28, 7); g.fillStyle(VERDIGRIS, 1); g.fillRoundedRect(x - 24, y - 59, 18, 24, 5); g.fillStyle(COPPER, 1); g.fillRoundedRect(x + 6, y - 59, 18, 24, 5);
  g.fillStyle(IRON_DARK, 1); g.fillCircle(x + 32, y - 25, 19); g.fillStyle(BRASS_DARK, 1); g.fillCircle(x + 32, y - 25, 16); g.fillStyle(IRON_DARK, 1); g.fillCircle(x + 32, y - 25, 11); g.lineStyle(3.5, BRASS, 1); for (let i = 0; i < 3; i++) { const a = i * 1.047 + 0.3; g.lineBetween(x + 32 - Math.cos(a) * 14, y - 25 - Math.sin(a) * 14, x + 32 + Math.cos(a) * 14, y - 25 + Math.sin(a) * 14); }
  rivets(g, { x: x - 28, y: y - 15 }, { x: x + 10, y: y - 15 }, 9, 1.6); dial(g, x - 14, y - 28, 7, 0.2);
}

/** Coils of hawser and a diving helmet on a crate. */
function diversCorner(g: G, x: number, y: number): void {
  shadow(g, x, y + 2, 96, 16);
  slab(g, x + 4, y - 27, 36, 28, 0x7a5634); g.lineStyle(2, 0x4a3220, 1); g.lineBetween(x + 6, y - 25, x + 38, y - 2);
  g.fillStyle(BRASS_DARK, 1); g.fillEllipse(x + 22, y - 29, 34, 10); g.fillCircle(x + 22, y - 42, 15); g.fillStyle(BRASS, 1); g.fillCircle(x + 22, y - 43, 13); g.fillStyle(0xffe6a0, 0.7); g.fillEllipse(x + 17, y - 51, 9, 4); g.fillStyle(BRASS_DARK, 1); g.fillCircle(x + 22, y - 41, 8.5); g.fillStyle(0x1a2c36, 1); g.fillCircle(x + 22, y - 41, 6.5); g.fillStyle(0x8ac8d8, 0.8); g.fillEllipse(x + 20, y - 43, 5, 3);
  for (let i = 0; i < 4; i++) { const w = 40 - i * 3; g.lineStyle(7, 0x4a3820, 1); g.strokeEllipse(x - 22, y - 5 - i * 5, w, 13); g.lineStyle(4, 0xb8945a, 1); g.strokeEllipse(x - 22, y - 5 - i * 5, w, 13); }
}

/** The harbour light at the sea gate. */
function seaLight(g: G, x: number, y: number): void {
  shadow(g, x, y + 2, 40, 12);
  poly(g, [{ x: x - 17, y: y + 1 }, { x: x + 17, y: y + 1 }, { x: x + 10, y: y - 70 }, { x: x - 10, y: y - 70 }], IRON_DARK); poly(g, [{ x: x - 14, y: y - 1 }, { x: x + 14, y: y - 1 }, { x: x + 8, y: y - 68 }, { x: x - 8, y: y - 68 }], 0xd8d0bc);
  for (const [a, b] of [[-8, -24], [-40, -56]]) { const w = (v: number): number => 14 + v * 0.088; poly(g, [{ x: x - w(a), y: y + a }, { x: x + w(a), y: y + a }, { x: x + w(b), y: y + b }, { x: x - w(b), y: y + b }], REDLINE); }
  slab(g, x - 13, y - 74, 26, 6, IRON); g.fillStyle(0xffe0a0, 1); g.fillRect(x - 7, y - 88, 14, 14); g.lineStyle(2, IRON_DARK, 1); g.strokeRect(x - 7, y - 88, 14, 14); g.fillStyle(COPPER_DARK, 1); g.fillTriangle(x - 13, y - 87, x + 13, y - 87, x, y - 102);
}

export function harbourPieces(): NonNullable<AreaPainter['pieces']> {
  return [
    { x: CRANE.x, y: CRANE.y, w: 170, h: 160, draw: crane },
    { x: HULL.x, y: HULL.y, w: 260, h: 140, draw: cradledHull },
    { x: 1040, y: 1432, w: 110, h: 80, draw: (g) => wreckEngine(g, 1040, 1432) },
    { x: 134, y: 1502, w: 110, h: 70, draw: (g) => diversCorner(g, 134, 1502) },
    { x: 26, y: 1090, w: 50, h: 110, draw: (g) => seaLight(g, 26, 1090) },
    { x: 26, y: 1452, w: 50, h: 110, draw: (g) => seaLight(g, 26, 1452) },
    ...[[330, 1094], [620, 1094], [676, 1180], [676, 1330], [250, 1440], [604, 1440]].map(([x, y]) => ({ x, y, w: 30, h: 32, draw: (g: G) => bollard(g, x, y) })),
  ];
}

/** The water, and what is left of the ship in it. */
export function animateHarbour(g: G, t: number, view: Rect): void {
  if (!inView(310, 1260, view, 460)) return;
  for (let i = 0; i < 16; i++) { const ph = (t * 0.16 + i * 0.137) % 1, x = ((noise(i * 3.3) * 640 + t * 9) % 640) + 6, y = HARBOUR.y + 48 + noise(i * 7.1) * 250; g.fillStyle(0xcfeeee, 0.34 * Math.sin(ph * Math.PI)); g.fillEllipse(x, y, 20 + ph * 22, 3); }
  // Foam where the outfalls land.
  for (const x of [470, 540]) for (let i = 0; i < 4; i++) { const ph = (t * 0.7 + i / 4) % 1; g.fillStyle(0xe8f6f4, 0.5 * (1 - ph)); g.fillEllipse(x + Math.sin(i * 2) * 5, HARBOUR.y + 34 + ph * 16, 14 + ph * 26, 5 + ph * 6); }
  drawWreck(g, 'small', 250, 1270, 0.24, 176, 11, t, 0.55);
  // Rings where the hook goes in.
  const q = (t % CYCLE) / CYCLE, k = Math.abs(q - 0.25); if (k < 0.1) { g.lineStyle(2, 0xe8f6f4, 0.6 * (1 - k * 10)); g.strokeEllipse(HOOK.x, HOOK.y, 34 + k * 400, 12 + k * 130); }
}

/** The crane at work: the hook goes down empty and comes up with a piece of ship on it. */
export function animateHarbourOver(g: G, t: number, view: Rect): void {
  if (!inView(310, 1150, view, 480)) return;
  const { x, y } = CRANE, q = (t % CYCLE) / CYCLE, down = q < 0.25 ? q / 0.25 : q < 0.75 ? 1 - (q - 0.25) / 0.5 : 0, full = q > 0.25 && q < 0.92, sway = Math.sin(t * 1.3) * (4 + 4 * (1 - down)), hy = JIB.y + 92 + down * (HOOK.y - JIB.y - 96), hx = JIB.x + (HOOK.x - JIB.x) * down + sway;
  // Jib: a lattice from the hut's shoulder out over the water, with its stay.
  const a: Pt = { x: x + 30, y: y - 104 }, b: Pt = JIB, back: Pt = { x: x - 4, y: y - 176 };
  g.lineStyle(7, IRON_DARK, 1); g.lineBetween(x + 20, y - 104, back.x, back.y); g.lineStyle(4, COPPER, 1); g.lineBetween(x + 20, y - 104, back.x, back.y);
  g.lineStyle(2.4, 0x14100c, 1); g.lineBetween(back.x, back.y, b.x, b.y); g.lineBetween(back.x, back.y, x - 50, y - 24);
  for (const s of [-8, 8]) { g.lineStyle(7, IRON_DARK, 1); g.lineBetween(a.x, a.y + s, b.x, b.y + s * 0.4); g.lineStyle(4, HAZARD_YELLOW, 1); g.lineBetween(a.x, a.y + s, b.x, b.y + s * 0.4); }
  for (let i = 0; i < 9; i++) { const u = i / 9, v = (i + 1) / 9, s = i % 2 ? 1 : -1; g.lineStyle(2.6, IRON_DARK, 1); g.lineBetween(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + s * (8 - 4.8 * u), a.x + (b.x - a.x) * v, a.y + (b.y - a.y) * v - s * (8 - 4.8 * v)); }
  g.fillStyle(IRON_DARK, 1); g.fillCircle(b.x, b.y, 9); g.fillStyle(BRASS, 1); g.fillCircle(b.x, b.y, 5.5);
  // Cable, block and hook.
  if (down < 0.97) { g.fillStyle(0x000000, 0.2 * (0.4 + down)); g.fillEllipse(HOOK.x + sway * 0.5, HOOK.y + 6, full ? 74 : 26, full ? 20 : 8); }
  g.lineStyle(3.4, 0x14100c, 1); g.lineBetween(b.x, b.y, hx, hy); g.lineStyle(1.4, 0xa8a090, 1); g.lineBetween(b.x, b.y, hx, hy);
  slab(g, hx - 7, hy, 14, 13, REDLINE); g.lineStyle(4, IRON_DARK, 1); g.beginPath(); g.arc(hx, hy + 20, 6, -1.5, 2.6); g.strokePath();
  if (full) {
    const k = Math.sin(t * 1.3) * 0.06, P = (u: number, v: number): Pt => ({ x: hx + u - v * k, y: hy + 26 + v + u * k });
    for (const u of [-30, 30]) { g.lineStyle(2.4, 0x14100c, 1); g.lineBetween(hx, hy + 20, P(u, 12).x, P(u, 12).y); }
    poly(g, [P(-46, 8), P(44, 12), P(52, 26), P(38, 50), P(-34, 46), P(-52, 28)], 0x24160c); poly(g, [P(-42, 12), P(41, 15), P(47, 26), P(35, 46), P(-31, 42), P(-47, 27)], 0x8a6a44);
    for (const v of [22, 32]) { const m = P(-44, v), n = P(44, v + 2); g.lineStyle(2, 0x3e2a18, 1); g.lineBetween(m.x, m.y, n.x, n.y); } for (const u of [-28, -4, 20]) { const m = P(u, 6), n = P(u + 2, 46); g.lineStyle(6, 0x3e2a18, 1); g.lineBetween(m.x, m.y, n.x, n.y); g.lineStyle(3.4, 0xb08e60, 1); g.lineBetween(m.x, m.y, n.x, n.y); }
    // It streams on the way up, and less as it dries.
    for (let i = 0; i < 9; i++) { const ph = (t * 1.6 + i * 0.27) % 1, p = P(-38 + i * 9.5, 46); g.fillStyle(0xbfe6ee, 0.8 * (1 - ph) * Math.max(0.15, 1 - (q - 0.25) * 1.6)); g.fillEllipse(p.x, p.y + ph * ph * 90, 2.4, 6); }
  }
  // Its own smoke and steam, harder while it is pulling.
  const work = q > 0.25 && q < 0.75 ? 1 : 0.45;
  for (let i = 0; i < 5; i++) { const ph = (t * (0.3 + work * 0.35) + i / 5) % 1; g.fillStyle(0x2a2624, 0.5 * (1 - ph)); g.fillCircle(x - 33 + ph * 34 + Math.sin(ph * 7 + i) * 4, y - 152 - ph * 66, 6 + ph * 17); }
  if (work > 0.9) for (let i = 0; i < 3; i++) steamPuff(g, x - 8, y - 88, (t * 1.1 + i / 3) % 1, 12, 0.6);
  g.fillStyle(HOT, 0.1 + 0.08 * noise(Math.floor(t * 12))); g.fillCircle(x - 32, y - 44, 30);
  // Steam off the warm water, and the two harbour lights turn about.
  for (let i = 0; i < 9; i++) steamPuff(g, 40 + noise(i * 2.3) * 580, HARBOUR.y + 70 + noise(i * 4.1) * 210, (t * 0.24 + i / 9) % 1, 20, 0.22);
  for (const [i, ly] of [1090, 1452].entries()) { const on = Math.sin(t * 2 + i * Math.PI); if (on > 0) glow(g, 26, ly - 81, 26 + on * 16, i ? 0x8affb0 : 0xff8a6a, 0.1 * on, 3); }
}
