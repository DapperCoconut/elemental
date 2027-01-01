import type Phaser from 'phaser';
import { MADE } from '../highlab/Makers';
import { build } from '../highlab/Champion';
import { paintLabChampion } from '../highlab/LabLook';
import { mix } from '../ui';
import { NEXUS } from './HubMap';

/** The Nexus on the ground: a grubby gold cabinet as wide as a stall and a half, one big screen, and two smaller ones on arms. */
type G = Phaser.GameObjects.Graphics;
const { x: X, y: Y, w: W, d: D } = NEXUS, BRASS = 0xc8922e, DARK = 0x2a1c10, GLASS = 0x0c1c24, LIT = 0x7fe6ff;
/** The big screen, and the two at its sides: x, y, width, height. */
const BIG = [X - 62, Y - 142, 124, 78] as const, SIDE = [[X - 118, Y - 122, 44, 40], [X + 74, Y - 122, 44, 40]] as const;

export function drawNexusGround(g: G): void {
  g.fillStyle(0x000000, 0.2); g.fillEllipse(X, Y + 6, W + 120, 104);
  g.fillStyle(0x51462f, 1); g.fillEllipse(X, Y + 4, W + 96, 92); g.fillStyle(0x7b6b46, 1); g.fillEllipse(X, Y, W + 90, 86); g.lineStyle(2, BRASS, 0.8); g.strokeEllipse(X, Y, W + 72, 72);
  // Cables let into the paving.
  for (const [dx, dy] of [[-116, 20], [-62, 38], [58, 39], [114, 22]]) { g.lineStyle(4, 0x3a3020, 1); g.lineBetween(X + dx * 0.5, Y, X + dx, Y + dy); g.lineStyle(1.6, 0xffc44a, 0.7); g.lineBetween(X + dx * 0.5, Y, X + dx, Y + dy); g.fillStyle(0xffd97a, 0.9); g.fillCircle(X + dx, Y + dy, 3); }
}

function screen(g: G, x: number, y: number, w: number, h: number): void {
  g.fillStyle(DARK, 1); g.fillRoundedRect(x - 7, y - 7, w + 14, h + 14, 7); g.fillStyle(BRASS, 1); g.fillRoundedRect(x - 5, y - 5, w + 10, h + 10, 6); g.fillStyle(mix(BRASS, 0xffffff, 0.45), 1); g.fillRoundedRect(x - 5, y - 5, w + 10, 3, 1.5);
  g.fillStyle(GLASS, 1); g.fillRoundedRect(x, y, w, h, 4);
}

export function drawNexus(g: G): void {
  const l = X - W / 2, t = Y - D;
  g.fillStyle(0x000000, 0.35); g.fillEllipse(X, Y + 2, W + 22, 26);
  // Arms for the side screens, and the neck of the big one.
  g.lineStyle(7, DARK, 1); g.lineBetween(X - 60, t + 4, X - 96, Y - 84); g.lineBetween(X + 60, t + 4, X + 96, Y - 84); g.lineStyle(3, 0x8a6424, 1); g.lineBetween(X - 60, t + 4, X - 96, Y - 84); g.lineBetween(X + 60, t + 4, X + 96, Y - 84);
  g.fillStyle(DARK, 1); g.fillRect(X - 20, Y - 66, 40, 24); g.fillStyle(0x6a4c1e, 1); g.fillRect(X - 16, Y - 66, 32, 24);
  for (const s of SIDE) screen(g, ...s);
  screen(g, ...BIG);
  // A crown over the big screen.
  const cy = BIG[1] - 8; g.fillStyle(DARK, 1); g.fillPoints([[-21, 1], [-25, -21], [-11, -11], [0, -27], [11, -11], [25, -21], [21, 1]].map(([a, b]) => ({ x: X + a, y: cy + b })) as Phaser.Types.Math.Vector2Like[] as Phaser.Math.Vector2[], true, true);
  g.fillStyle(0xf0c04a, 1); g.fillPoints([[-18, -2], [-21, -16], [-9, -7], [0, -22], [9, -7], [21, -16], [18, -2]].map(([a, b]) => ({ x: X + a, y: cy + b })) as Phaser.Types.Math.Vector2Like[] as Phaser.Math.Vector2[], true, true); g.fillStyle(0xff5a6a, 1); g.fillCircle(X, cy - 6, 2.6);
  // The cabinet: plates, rivets, grime running down from the seams.
  g.fillStyle(DARK, 1); g.fillRoundedRect(l - 3, t - 3, W + 6, D + 6, 6); g.fillStyle(0x8a6424, 1); g.fillRoundedRect(l, t, W, D, 5); g.fillStyle(BRASS, 1); g.fillRoundedRect(l, t, W, 13, { tl: 5, tr: 5, bl: 0, br: 0 }); g.fillStyle(0xf2d080, 0.9); g.fillRect(l + 5, t + 1, W - 10, 2);
  for (let i = 0; i < 4; i++) { const px = l + 6 + i * 45; g.fillStyle(0x5a3f16, 1); g.fillRect(px, t + 17, 41, D - 23); g.fillStyle(0x745120, 1); g.fillRect(px + 2, t + 19, 37, D - 27); g.fillStyle(0xe0b050, 1); for (const [a, b] of [[4, 21], [37, 21], [4, D - 11], [37, D - 11]]) g.fillCircle(px + a, t + b, 1.4); g.fillStyle(0x1c1208, 0.35); g.fillRect(px + 9 + i * 5, t + 19, 3, 13 + (i % 3) * 5); }
  for (let i = 0; i < 5; i++) { g.fillStyle(0x140c05, 1); g.fillRect(l + 55 + i * 7, t + 24, 4, D - 36); }
  // The keyboard on its lip.
  g.fillStyle(DARK, 1); g.fillRect(X - 40, t + 2, 80, 10); for (let i = 0; i < 12; i++) { g.fillStyle(i % 5 === 2 ? 0xffd34a : 0xd8c49a, 1); g.fillRect(X - 37 + i * 6.3, t + 4, 4.6, 2.6); g.fillRect(X - 36 + i * 6.2, t + 8, 4.6, 2.4); }
}

/** Champions going by on the glass. */
export function animateNexus(air: G, s: number): void {
  const show = Math.floor(s / 4), k = (s / 4) % 1, on = Math.min(1, k * 8, (1 - k) * 8), [bx, by, bw, bh] = BIG;
  air.fillStyle(LIT, 0.06 + Math.sin(s * 3) * 0.02); air.fillEllipse(X, Y - 104, 230, 150);
  air.fillStyle(0x123442, 0.9); air.fillRoundedRect(bx, by, bw, bh, 4); air.fillStyle(0x1d5468, 0.8); air.fillEllipse(X, by + bh - 13, 74, 15);
  const c = MADE[show % MADE.length]; paintLabChampion(air, X, by + bh - 36, 0.98, c, build(c).size, s, on);
  for (let i = 0; i < 5; i++) { air.fillStyle(LIT, 0.35); air.fillRect(bx + 6, by + 8 + i * 7, 9 + ((i * 7 + show * 5) % 13), 2.4); air.fillRect(bx + bw - 26, by + 8 + i * 7, 8 + ((i * 11 + show * 3) % 13), 2.4); }
  SIDE.forEach(([x, y, w, h], i) => { air.fillStyle(0x123442, 0.9); air.fillRoundedRect(x, y, w, h, 3); const q = MADE[(show * 2 + 3 + i * 4) % MADE.length]; paintLabChampion(air, x + w / 2, y + h / 2 + 1, 0.5, q, build(q).size, s + i, on); });
  for (const [x, y, w, h] of [BIG, ...SIDE]) { for (let q = 1; q < h; q += 4) { air.fillStyle(0x000000, 0.16); air.fillRect(x, y + q, w, 1.4); } const sweep = (s * 30 + x) % (h + 30); if (sweep < h - 5) { air.fillStyle(0xffffff, 0.08); air.fillRect(x, y + sweep, w, 5); } }
  for (let i = 0; i < 6; i++) { air.fillStyle([0x6ae08a, 0xffd34a, 0xff6a5a][i % 3], 0.35 + 0.6 * +(Math.sin(s * (2 + i * 0.7) + i * 2) > 0)); air.fillCircle(X + 50 + (i % 3) * 9, Y - 20 + Math.floor(i / 3) * 8, 2); }
}
