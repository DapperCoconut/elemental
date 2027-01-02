import type { AreaPainter, Pt, Rect, Solid } from '../../../../IslesTypes';
import { dim, type G, lit } from '../../../../art/IsleArt';
import { barrow, coldFrame, gardenGround, hurdle, rod, toolRail, waterButt } from '../../courtArt';
import { storyScarecrow } from '../../courtPieces';

/** The third pig's kitchen garden, south-east of the little houses: the one place in Fable where a beanstalk is planted on purpose. */

export const GARDEN: Rect = { x: 1950, y: 1255, w: 400, h: 185 };
export const BEDS: Pt[] = [0, 1, 2, 3, 4, 5].map((i) => ({ x: 2020 + (i % 3) * 130, y: i > 2 ? 1396 : 1300 }));
const CROW: Pt = { x: 1925, y: 1222 };
const PATH: Pt[] = [{ x: 1740, y: 1400 }, { x: 1850, y: 1392 }, { x: 1948, y: 1348 }];

export function gardenFloor(g: G, rng: () => number): void {
  // Flat stones, set down by somebody with short legs.
  for (let i = 0; i < PATH.length - 1; i++) {
    const a = PATH[i], b = PATH[i + 1], n = Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 27);
    for (let k = 0; k < n; k++) { const x = a.x + (b.x - a.x) * k / n + (rng() - 0.5) * 6, y = a.y + (b.y - a.y) * k / n + (k % 2 ? 7 : -7); g.fillStyle(0x2a2236, 0.9); g.fillEllipse(x, y + 2, 29, 19); g.fillStyle(k % 3 ? 0xd8ccb0 : 0xc8b898, 1); g.fillEllipse(x, y, 25, 15); g.fillStyle(lit(0xd8ccb0, 0.4), 0.8); g.fillEllipse(x - 4, y - 3, 11, 4); }
  }
  gardenGround(g, GARDEN, { soil: 0x4a3a2a, kerb: 0xc86a4a, path: 0xa88a62, sprig: 0x6aa84a }, rng);
}

/** A stake with a seed packet on it: a page torn out of the right book. */
function pagePeg(g: G, x: number, y: number, c: number): void {
  rod(g, { x, y }, { x, y: y - 26 }, 3, 0x7a5430); g.fillStyle(0x2a2236, 1); g.fillRect(x - 10, y - 42, 20, 22); g.fillStyle(0xf4ead0, 1); g.fillRect(x - 8, y - 40, 16, 18);
  g.fillStyle(c, 1); g.fillCircle(x, y - 34, 3.8); g.fillStyle(0x4a8a3a, 1); g.fillRect(x - 0.8, y - 31, 1.6, 5); g.lineStyle(1.2, dim(0xf4ead0, 0.45), 1); g.lineBetween(x - 5, y - 24, x + 5, y - 24);
}

export const GARDEN_PIECES: NonNullable<AreaPainter['pieces']> = [
  { x: CROW.x, y: CROW.y, w: 120, h: 140, draw: (g) => storyScarecrow(g, CROW.x, CROW.y, { robe: 0xb84a52, trim: 0xe0b04a, straw: 0xe8c860, page: 0xf6ecd0 }) },
  { x: 2073, y: 1246, w: 210, h: 60, draw: (g) => hurdle(g, 1985, 1246, 176, 0xa07a4c) },
  { x: 2352, y: 1236, w: 110, h: 90, draw: (g) => toolRail(g, 2352, 1236, 0x9a7248) },
  { x: 1860, y: 1306, w: 110, h: 80, draw: (g) => waterButt(g, 1860, 1306, 0xa0784c, 0x6ab0d8) },
  { x: 1800, y: 1448, w: 110, h: 80, draw: (g) => coldFrame(g, 1800, 1448, 0xa0784c, 0x8ad05a) },
  { x: 2120, y: 1466, w: 130, h: 70, draw: (g, rng) => barrow(g, 2120, 1466, 0xa0784c, 0x6a4a30, rng) },
  ...BEDS.slice(0, 3).map((b, i) => ({ x: b.x + 58, y: b.y - 34, w: 40, h: 60, draw: (g: G) => pagePeg(g, b.x + 58, b.y - 34, [0xff8a5a, 0x8ad05a, 0xd08aff][i]) })),
];
export const GARDEN_SOLIDS: Solid[] = [
  { kind: 'circle', x: CROW.x, y: CROW.y - 2, r: 10 }, { kind: 'rect', x: 1985, y: 1236, w: 176, h: 12 }, { kind: 'rect', x: 2320, y: 1226, w: 64, h: 12 },
  { kind: 'circle', x: 1860, y: 1302, r: 17 }, { kind: 'rect', x: 1766, y: 1436, w: 68, h: 13 },
];
