import type { AreaPainter, Pt, Rect, Solid } from '../../../../IslesTypes';
import { dim, glow, lit, shadow, type G } from '../../../../art/IsleArt';
import { creel, fishRack, poly, rod, rodStand, slab } from '../../courtArt';
import { CAL, basaltColumn } from './palette';

/**
 * Ferro's stretch of the lava lake: a lean-to of basalt and hide, the tub where a line that has gone red is put to cool, and a fish rack that
 * needs no fire of its own.
 */

const HUT: Pt = { x: 1526, y: 1040 };
const TUB: Pt = { x: 1682, y: 1024 };
const RACK: Pt = { x: 1606, y: 838 };

export const BANKSIDE_SOLIDS: Solid[] = [
  { kind: 'rect', x: HUT.x - 62, y: HUT.y - 26, w: 124, h: 26 },
  { kind: 'circle', x: TUB.x, y: TUB.y - 6, r: 18 },
  { kind: 'rect', x: RACK.x - 46, y: RACK.y - 8, w: 92, h: 8 },
  { kind: 'rect', x: 1596, y: 1012, w: 48, h: 8 },
];

/** A spill of old slag on the bank, cooled in rings where lines have dripped. */
export function banksideGround(g: G): void {
  g.fillStyle(CAL.basaltDark, 0.55); g.fillEllipse(1626, 1026, 220, 62);
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26), x = 1642 + Math.cos(a) * 90 * r, y = 1028 + Math.sin(a) * 22 * r; g.fillStyle(CAL.obsidian, 0.9); g.fillEllipse(x, y, 11, 5); g.fillStyle(i % 4 ? CAL.obsidianLit : CAL.seam, 0.9); g.fillEllipse(x - 1, y - 1, 7, 3); }
}

/** Two basalt posts, a hide roof with a patch on it, and everything Ferro owns. */
function hut(g: G, { x, y }: Pt): void {
  shadow(g, x, y + 2, 160, 24);
  g.fillStyle(0x0c0a0e, 1); g.fillRect(x - 54, y - 74, 108, 74);
  for (let i = 0; i < 6; i++) slab(g, x - 52 + i * 18, y - 74, 16, 70, i % 2 ? 0x3c2a20 : 0x463226);
  slab(g, x - 34, y - 18, 68, 16, CAL.wood); for (const k of [-22, 20]) slab(g, x + k - 5, y - 30, 11, 13, k < 0 ? 0x7a8a90 : 0x9a5a3a);
  g.fillStyle(CAL.lavaLit, 1); g.fillRect(x - 5, y - 36, 10, 14); g.fillStyle(CAL.lavaHot, 1); g.fillRect(x - 2, y - 33, 4, 9); g.lineStyle(2, CAL.iron, 1); g.strokeRect(x - 6, y - 37, 12, 16); g.lineBetween(x, y - 37, x, y - 70);
  for (const s of [-1, 1]) basaltColumn(g, x + s * 58, y, 12, 78 - (s > 0 ? 10 : 0), 0.3, 0);
  poly(g, [{ x: x - 82, y: y - 70 }, { x: x + 80, y: y - 60 }, { x: x + 62, y: y - 108 }, { x: x - 58, y: y - 118 }], 0x1a120e);
  poly(g, [{ x: x - 77, y: y - 73 }, { x: x + 75, y: y - 64 }, { x: x + 59, y: y - 104 }, { x: x - 55, y: y - 114 }], CAL.hide);
  for (let i = 1; i < 5; i++) { const u = i / 5; g.lineStyle(2, dim(CAL.hide, 0.3), 1); g.lineBetween(x - 77 + 152 * u, y - 73 + 9 * u, x - 55 + 114 * u, y - 114 + 10 * u); }
  poly(g, [{ x: x + 12, y: y - 98 }, { x: x + 36, y: y - 96 }, { x: x + 38, y: y - 78 }, { x: x + 12, y: y - 80 }], lit(CAL.hide, 0.22)); g.lineStyle(1.6, 0xe8d8b0, 1); for (let i = 0; i < 4; i++) { g.lineBetween(x + 15 + i * 6, y - 100, x + 16 + i * 6, y - 94); g.lineBetween(x + 15 + i * 6, y - 82, x + 16 + i * 6, y - 76); }
  for (let i = 0; i < 9; i++) { const hx = x - 72 + i * 18; g.fillStyle(0x1a120e, 1); g.fillTriangle(hx - 8, y - 72 + i, hx + 8, y - 71 + i, hx, y - 59 + i); g.fillStyle(dim(CAL.hide, 0.14), 1); g.fillTriangle(hx - 6, y - 73 + i, hx + 6, y - 72 + i, hx, y - 62 + i); }
  // The one he was second to land, boiled clean and nailed up.
  const sx = x - 30, sy = y - 96; g.fillStyle(0xe8dcc8, 1); g.fillEllipse(sx, sy, 30, 14); g.fillTriangle(sx + 12, sy, sx + 26, sy - 9, sx + 26, sy + 9); g.fillStyle(0x1a120e, 1); g.fillCircle(sx - 7, sy - 2, 3); for (let i = 0; i < 4; i++) g.fillTriangle(sx - 15 + i * 5, sy + 2, sx - 11 + i * 5, sy + 2, sx - 13 + i * 5, sy + 6);
}

/** Half a barrel of black sand, with two lines laid in it to cool. */
function tub(g: G, { x, y }: Pt): void {
  shadow(g, x, y + 2, 50, 14);
  g.fillStyle(0x120e10, 1); g.fillRoundedRect(x - 22, y - 27, 44, 30, 6); for (let i = 0; i < 5; i++) { g.fillStyle(i % 2 ? CAL.wood : lit(CAL.wood, 0.12), 1); g.fillRect(x - 19 + i * 7.8, y - 24, 7, 25); }
  g.fillStyle(0x8a8a92, 1); g.fillRect(x - 21, y - 19, 42, 3.4); g.fillRect(x - 21, y - 6, 42, 3.4);
  g.fillStyle(0x120e10, 1); g.fillEllipse(x, y - 26, 46, 15); g.fillStyle(0x3a3236, 1); g.fillEllipse(x, y - 26, 40, 11); g.fillStyle(0x544a4e, 1); g.fillEllipse(x - 5, y - 28, 20, 5);
  rod(g, { x: x - 8, y: y - 26 }, { x: x - 22, y: y - 74 }, 3.4, CAL.basaltLit); rod(g, { x: x + 7, y: y - 26 }, { x: x + 18, y: y - 82 }, 3.4, 0x8a5a3a);
}

export const BANKSIDE_PIECES: NonNullable<AreaPainter['pieces']> = [
  { x: HUT.x, y: HUT.y, w: 180, h: 130, draw: (g) => hut(g, HUT) },
  { x: TUB.x, y: TUB.y, w: 60, h: 100, draw: (g) => tub(g, TUB) },
  { x: RACK.x, y: RACK.y, w: 110, h: 90, draw: (g) => fishRack(g, RACK.x, RACK.y, CAL.basaltLit, [0xd8622a, 0xffa133, 0xb8422a, 0xd8622a], CAL.lava) },
  { x: 1620, y: 1018, w: 80, h: 110, draw: (g) => rodStand(g, 1620, 1018, CAL.basaltMid, [0x8a7a6a, 0x5a4a5a, 0x8a7a6a]) },
  { x: 1712, y: 862, w: 60, h: 50, draw: (g) => creel(g, 1712, 862, 0x8a6a4a, 0xff8a3a) },
];

/** The two lines go red in turn and cool in the sand, and the rack smokes. */
export function animateBankside(g: G, t: number, view: Rect): void {
  if (1760 < view.x || 1420 > view.x + view.w || 1060 < view.y || 720 > view.y + view.h) return;
  [{ x: TUB.x - 15, y: TUB.y - 50 }, { x: TUB.x + 12, y: TUB.y - 54 }].forEach((p, i) => {
    const q = (t * 0.22 + i * 0.5) % 1, hot = Math.max(0, 1 - q * 1.5);
    if (hot > 0) { g.lineStyle(4, CAL.lava, hot); g.lineBetween(p.x + (i ? -5 : 7), p.y + 24, p.x + (i ? 5 : -6), p.y - 22); glow(g, p.x, TUB.y - 28, 16, CAL.lava, hot * 0.14, 2); }
    for (let k = 0; k < 3; k++) { const u = (q * 2 + k / 3) % 1; g.fillStyle(CAL.steam, (1 - u) * 0.22 * hot); g.fillCircle(p.x + Math.sin(t + k) * 5, TUB.y - 34 - u * 46, 4 + u * 8); }
  });
  for (let k = 0; k < 4; k++) { const u = (t * 0.2 + k / 4) % 1; g.fillStyle(CAL.ashLight, (1 - u) * 0.2); g.fillCircle(RACK.x + Math.sin(t * 0.8 + k * 2) * 12 + u * 14, RACK.y - 62 - u * 70, 5 + u * 13); }
  glow(g, HUT.x, HUT.y - 28, 22 + Math.sin(t * 5) * 2, CAL.lavaLit, 0.06, 3); glow(g, RACK.x, RACK.y - 6, 24 + Math.sin(t * 4) * 3, CAL.lava, 0.07, 3);
}
