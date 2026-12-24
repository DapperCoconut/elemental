import Phaser from 'phaser';
import { mulberry32 } from '../campaign/town/TownLayout';
import { drawProp } from '../campaign/town/TownProps';
import { getTownTheme } from '../campaign/town/TownTheme';
import { FONT_DISPLAY, mix } from '../ui';
import { BENCHES, CAVE, EXIT, FOUNTAIN, GARDEN, isBotPlot, LAMPS, NORTH, PIT, PLAZA, PLOT_AT, POND, POOL, Pt, RING, SHRINE, STALL_W, TREES, WORLD } from './HubMap';
import { buildAuction } from './AuctionStage';
import { buildGardenProps, drawGardenGround } from './GardenArt';
import { drawGoods } from './HubGoods';
import type { Stall } from './HubTypes';
import { drawShrine, drawShrineGround } from './ShrineArt';

/**
 * The Hub's ground and everything standing on it. The ground is baked once into a texture; anything with height is
 * its own Graphics at the depth of its foot, so walkers pass in front of it and behind it.
 */

type G = Phaser.GameObjects.Graphics;
const dk = (c: number, t: number): number => mix(c, 0x000000, t);
const lt = (c: number, t: number): number => mix(c, 0xffffff, t);

const GRASS = 0x33614c, STONE = 0x8d8499, SAND = 0xd8b67c, WALL = 0xa8937c, WARM = 0xffc873;
const THEME = getTownTheme('life');

function road(g: G, pts: Pt[], w: number, r: () => number): void {
  const lay = (width: number, c: number, a = 1): void => {
    g.lineStyle(width, c, a);
    g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1)) g.lineTo(p.x, p.y); g.strokePath();
    g.fillStyle(c, a); for (const p of pts) g.fillCircle(p.x, p.y, width / 2);
  };
  lay(w + 14, dk(GRASS, 0.28)); lay(w, dk(STONE, 0.24)); lay(w - 14, dk(STONE, 0.14));
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 9);
    for (let k = 0; k < n; k++) {
      const t = r(), off = (r() - 0.5) * (w - 26), dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      const x = a.x + dx * t - (dy / l) * off, y = a.y + dy * t + (dx / l) * off;
      g.fillStyle(r() < 0.5 ? lt(STONE, 0.06) : dk(STONE, 0.3), 0.45);
      g.fillRoundedRect(x - 8, y - 5, 12 + r() * 9, 8 + r() * 4, 3);
    }
  }
}

function paveRings(g: G, x: number, y: number, rx: number, ry: number, r: () => number): void {
  g.fillStyle(dk(GRASS, 0.3), 1); g.fillEllipse(x, y + 6, rx * 2 + 26, ry * 2 + 22, 64);
  g.fillStyle(dk(STONE, 0.42), 1); g.fillEllipse(x, y + 3, rx * 2 + 10, ry * 2 + 8, 64);
  g.fillStyle(dk(STONE, 0.12), 1); g.fillEllipse(x, y, rx * 2, ry * 2, 64);
  const rows = 11;
  for (let i = rows; i > 0; i--) {
    const k = i / rows, n = Math.round(12 + k * 46), next = (i - 1) / rows;
    for (let j = 0; j < n; j++) {
      const a0 = ((j + (i % 2) * 0.5) / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n, gap = 0.006 / k;
      const tone = i === 4 || i === 9 ? mix(STONE, WARM, 0.2) : STONE;
      g.fillStyle(r() < 0.5 ? lt(tone, r() * 0.1) : dk(tone, r() * 0.16), 0.9);
      const P = (a: number, q: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + Math.cos(a) * rx * q, y + Math.sin(a) * ry * q);
      g.fillPoints([P(a0 + gap, k - 0.008), P(a1 - gap, k - 0.008), P(a1 - gap, next + 0.008), P(a0 + gap, next + 0.008)], true, true);
    }
  }
}

function coliseum(g: G, r: () => number): void {
  const { x, y, rx, ry, wall } = RING, FACE = 46;
  const E = (grow: number, dy: number, c: number, a = 1): void => { g.fillStyle(c, a); g.fillEllipse(x, y + dy, (rx + grow) * 2, (ry + grow) * 2, 72); };
  E(wall + 16, FACE + 12, 0x000000, 0.28);
  // The outside of the wall, seen from the front, with its arches.
  for (let i = FACE; i > 0; i -= 2) E(wall, i, mix(dk(WALL, 0.5), dk(WALL, 0.24), 1 - i / FACE));
  for (let i = 0; i < 25; i++) {
    const a = 0.16 + (i / 24) * (Math.PI - 0.32), px = x + Math.cos(a) * (rx + wall), py = y + Math.sin(a) * (ry + wall), w = 9 + Math.sin(a) * 9, h = FACE - 14;
    if (Math.sin(a) < 0.2) continue;
    g.fillStyle(0x2a2024, 0.92); g.fillRect(px - w / 2, py + 12, w, h - 6); g.fillEllipse(px, py + 12, w, 11);
    g.lineStyle(1.5, lt(WALL, 0.12), 0.5); g.strokeEllipse(px, py + 12, w + 3, 13);
  }
  E(wall, 0, lt(WALL, 0.16)); E(wall - 5, 0, dk(WALL, 0.18));
  // Rows of seats, stepping down.
  for (let t = 0; t < 4; t++) {
    const out = wall - 8 - t * 18;
    E(out, 0, dk(WALL, 0.34 + t * 0.03)); E(out - 5, 1, mix(WALL, 0x7a5c6a, 0.22 + t * 0.06)); E(out - 14, 1, dk(WALL, 0.22 + t * 0.05));
    const n = 60 - t * 6;
    g.lineStyle(1, dk(WALL, 0.5), 0.5);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.lineBetween(x + Math.cos(a) * (rx + out - 5), y + Math.sin(a) * (ry + out - 5), x + Math.cos(a) * (rx + out - 14), y + Math.sin(a) * (ry + out - 14)); }
  }
  // Stairways up through the seats.
  for (const a of [-2.2, -1.57, -0.94, -0.1, 0.62, 1.57, 2.5]) for (let s = 0; s < 12; s++) {
    const q = 12 + s * 5.6, px = x + Math.cos(a) * (rx + q), py = y + Math.sin(a) * (ry + q);
    g.fillStyle(s % 2 ? lt(WALL, 0.2) : dk(WALL, 0.1), 1); g.fillEllipse(px, py, 20, 6);
  }
  // The pit's own wall, and the sand.
  E(10, 0, dk(WALL, 0.55)); E(4, 0, dk(WALL, 0.38));
  g.fillStyle(dk(SAND, 0.22), 1); g.fillEllipse(x, y + 8, (rx - 2) * 2, (ry - 8) * 2, 72);
  g.fillStyle(SAND, 1); g.fillEllipse(x, y + 11, (rx - 10) * 2, (ry - 14) * 2, 72);
  for (let i = 0; i < 420; i++) {
    const a = r() * Math.PI * 2, q = Math.sqrt(r()) * 0.94;
    g.fillStyle(r() < 0.5 ? lt(SAND, 0.16) : dk(SAND, 0.16), 0.5); g.fillEllipse(x + Math.cos(a) * rx * q, y + 11 + Math.sin(a) * (ry - 14) * q, 4 + r() * 12, 2 + r() * 2);
  }
  // Three lanes, raked into the sand.
  g.lineStyle(2, dk(SAND, 0.25), 0.55);
  for (const dy of [-54, 68]) { const half = (rx - 24) * Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)); for (let q = -half; q < half; q += 18) g.lineBetween(x + q, y + dy, x + q + 9, y + dy); }
  // The way in.
  const gx = x - rx - wall - 14;
  g.fillStyle(dk(SAND, 0.2), 1); g.fillRect(gx, y - RING.gate + 6, wall + 46, RING.gate * 2 - 12);
  g.fillStyle(dk(SAND, 0.05), 1); g.fillRect(gx, y - RING.gate + 14, wall + 52, RING.gate * 2 - 26);
  g.fillStyle(dk(WALL, 0.45), 1); g.fillRect(gx, y - RING.gate - 2, wall + 20, 10);
}

function pit(g: G, r: () => number): void {
  const { x, y, rx, ry } = PIT;
  g.fillStyle(0x000000, 0.2); g.fillEllipse(x, y + 8, rx * 2 + 56, ry * 2 + 44);
  // A rim of broken rock.
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2, k = 1 + r() * 0.07, px = x + Math.cos(a) * (rx + 10) * k, py = y + Math.sin(a) * (ry + 8) * k, s = 13 + r() * 13;
    if (Math.abs(px - x) < 44 && py < y) continue;
    g.fillStyle(0x3d3850, 1); g.fillEllipse(px, py + 5, s * 1.5, s); g.fillStyle(r() < 0.5 ? 0x5b5572 : 0x676080, 1); g.fillEllipse(px, py, s * 1.45, s * 0.86); g.fillStyle(0xffffff, 0.12); g.fillEllipse(px - s * 0.2, py - s * 0.2, s * 0.7, s * 0.26);
  }
  const depth = [0x352f48, 0x2a2440, 0x201a36, 0x17122b, 0x0f0b20];
  depth.forEach((c, i) => { g.fillStyle(c, 1); g.fillEllipse(x, y + i * 5, (rx - i * 11) * 2, (ry - i * 9) * 2, 48); });
  // Far below, light off the gems.
  for (const [dx, dy, c, s] of [[-86, 22, 0x4fc3ff, 26], [82, 26, 0xff6b8a, 24], [6, 46, 0xc77dff, 34], [-44, 44, 0x5fe0a0, 18], [52, 52, 0xffc44d, 16]] as const) {
    for (let k = 3; k > 0; k--) { g.fillStyle(c, 0.09); g.fillEllipse(x + dx, y + dy, s * k * 1.5, s * k * 0.6); }
    g.fillStyle(lt(c, 0.3), 0.85); g.fillTriangle(x + dx - 4, y + dy + 4, x + dx + 4, y + dy + 4, x + dx, y + dy - s * 0.4);
  }
  // Steps, each one lower and darker.
  for (let i = 0; i < 9; i++) {
    const sy = y - ry - 12 + i * 9.4, c = mix(0x8f869c, 0x1a1530, i / 9);
    g.fillStyle(dk(c, 0.45), 1); g.fillRect(x - 36, sy + 6, 72, 5); g.fillStyle(c, 1); g.fillRect(x - 36, sy, 72, 7); g.fillStyle(0xffffff, 0.12 * (1 - i / 9)); g.fillRect(x - 36, sy, 72, 1.6);
  }
}

/** The fishing pool's stone lip and its jetty. The water is drawn live: a Sea Potion changes it. */
function pool(g: G, r: () => number): void {
  const { x, y, rx, ry } = POOL;
  g.fillStyle(dk(GRASS, 0.32), 1); g.fillEllipse(x, y + 8, rx * 2 + 54, ry * 2 + 48, 64);
  for (let i = 0; i < 54; i++) {
    const a = (i / 54) * Math.PI * 2, px = x + Math.cos(a) * (rx + 8), py = y + Math.sin(a) * (ry + 7), s = 15 + r() * 9;
    g.fillStyle(dk(STONE, 0.5), 1); g.fillEllipse(px, py + 5, s * 1.6, s); g.fillStyle(r() < 0.5 ? dk(STONE, 0.12) : lt(STONE, 0.05), 1); g.fillEllipse(px, py, s * 1.55, s * 0.85); g.fillStyle(0xffffff, 0.13); g.fillEllipse(px - s * 0.2, py - s * 0.18, s * 0.7, s * 0.25);
  }
}

/** The pool's water, in whatever colour it is just now. */
export function drawPoolWater(g: G, c: number, t: number): void {
  const { x, y, rx, ry } = POOL, s = t / 1000;
  g.fillStyle(dk(c, 0.62), 1); g.fillEllipse(x, y, rx * 2, ry * 2, 64); g.fillStyle(dk(c, 0.45), 1); g.fillEllipse(x, y + 5, rx * 1.86, ry * 1.8, 64); g.fillStyle(dk(c, 0.28), 1); g.fillEllipse(x, y + 9, rx * 1.6, ry * 1.48, 64);
  g.fillStyle(lt(c, 0.2), 0.22); g.fillEllipse(x - 50, y - 26, rx * 0.95, ry * 0.5);
  for (let i = 0; i < 7; i++) { const k = (s * 0.22 + i * 0.17) % 1, a = i * 2.4; g.lineStyle(1.6, lt(c, 0.6), (1 - k) * 0.5); g.strokeEllipse(x + Math.cos(a) * rx * 0.62, y + Math.sin(a) * ry * 0.58, k * 56, k * 20); }
  // Somebody is always about to bite.
  for (let i = 0; i < 4; i++) { const a = s * (0.22 + i * 0.05) + i * 1.7, px = x + Math.cos(a) * rx * (0.42 + i * 0.09), py = y + Math.sin(a) * ry * (0.4 + i * 0.09), d = Math.sign(-Math.sin(a)) || 1; g.fillStyle(dk(c, 0.75), 0.5); g.fillEllipse(px, py, 26, 9); g.fillTriangle(px - d * 12, py, px - d * 22, py - 6, px - d * 22, py + 6); }
}

export function bakeGround(scene: Phaser.Scene): void {
  const g = scene.make.graphics({}, false), r = mulberry32(4127), W = WORLD.w, H = WORLD.h;
  const deep = H + NORTH, down = (): number => r() * deep - NORTH;
  g.fillStyle(GRASS, 1); g.fillRect(0, -NORTH, W, deep);
  for (let i = 0; i < 330; i++) { g.fillStyle(r() < 0.5 ? lt(GRASS, 0.05) : dk(GRASS, 0.1), 0.35); g.fillEllipse(r() * W, down(), 90 + r() * 240, 40 + r() * 90); }
  for (let i = 0; i < 3300; i++) {
    const x = r() * W, y = down(), c = r() < 0.6 ? lt(GRASS, 0.16) : dk(GRASS, 0.24);
    g.lineStyle(1.2, c, 0.55); g.lineBetween(x, y, x - 2, y - 5 - r() * 3); g.lineBetween(x + 2, y, x + 4, y - 4 - r() * 3);
  }
  for (let i = 0; i < 190; i++) {
    const x = r() * W, y = down(), c = [0xf2d3e4, 0xffe08a, 0xb9c8ff, 0xffffff][Math.floor(r() * 4)];
    for (let k = 0; k < 4; k++) { const a = k * 1.57; g.fillStyle(c, 0.85); g.fillCircle(x + Math.cos(a) * 2, y + Math.sin(a) * 2, 1.7); }
    g.fillStyle(0xffb43c, 1); g.fillCircle(x, y, 1.3);
  }
  road(g, [{ x: 150, y: EXIT.y }, { x: 520, y: EXIT.y }], 84, r);
  road(g, [{ x: 392, y: EXIT.y }, { x: 372, y: 540 }, { x: SHRINE.x + 40, y: SHRINE.y + 30 }], 56, r);
  road(g, [{ x: 1560, y: 640 }, { x: 1700, y: 645 }, { x: RING.x - RING.rx - 80, y: RING.y }], 88, r);
  road(g, [{ x: 1050, y: 900 }, { x: 1050, y: 1110 }, { x: 1050, y: PIT.y - PIT.ry - 8 }], 84, r);
  road(g, [{ x: 1050, y: 340 }, { x: 1050, y: 150 }, { x: 1050, y: 34 }], 76, r);
  // Its own dice, so the rest of the ground falls as it always has.
  road(g, [{ x: 1642, y: 650 }, { x: 1655, y: 820 }, { x: 1800, y: 1040 }, { x: 1870, y: 1230 }, { x: GARDEN.l + 10, y: GARDEN.gate }], 58, mulberry32(77));
  road(g, [{ x: 1060, y: 1104 }, { x: 1240, y: 1138 }, { x: 1330, y: 1262 }, { x: 1490, y: 1284 }, { x: 1660, y: 1262 }, { x: 1790, y: 1216 }, { x: 1866, y: 1226 }], 60, mulberry32(78));
  drawGardenGround(g);
  pool(g, r);
  paveRings(g, PLAZA.x, PLAZA.y, PLAZA.rx, PLAZA.ry, r);
  // The pond.
  g.fillStyle(dk(GRASS, 0.32), 1); g.fillEllipse(POND.x, POND.y + 4, POND.rx * 2 + 22, POND.ry * 2 + 20);
  g.fillStyle(0x2b5f7c, 1); g.fillEllipse(POND.x, POND.y, POND.rx * 2, POND.ry * 2); g.fillStyle(0x3b83a3, 1); g.fillEllipse(POND.x - 6, POND.y + 5, POND.rx * 1.78, POND.ry * 1.68);
  g.fillStyle(0x59a9c4, 0.5); g.fillEllipse(POND.x - 30, POND.y - 16, POND.rx * 0.9, POND.ry * 0.5);
  for (const [dx, dy] of [[-90, 20], [-60, 36], [70, -22], [96, 12], [20, 44]]) { g.fillStyle(0x3f8a55, 1); g.slice(POND.x + dx, POND.y + dy, 12, 0.4, 5.9); g.fillPath(); g.fillStyle(0xf6b6d2, 1); g.fillCircle(POND.x + dx + 2, POND.y + dy - 3, 3.5); }
  drawShrineGround(g);
  pit(g, r);
  coliseum(g, r);
  // Pools of lamplight.
  for (const l of LAMPS) for (let k = 4; k > 0; k--) { g.fillStyle(WARM, 0.045); g.fillEllipse(l.x, l.y + 2, k * 46, k * 22); }
  // The way home.
  g.fillStyle(0x2a2440, 1); g.fillEllipse(EXIT.x, EXIT.y + 4, 128, 50); g.fillStyle(0x4a4068, 1); g.fillEllipse(EXIT.x, EXIT.y, 118, 44); g.lineStyle(2, 0xb79cff, 0.7); g.strokeEllipse(EXIT.x, EXIT.y, 96, 34);
  // Where a stall can go.
  PLOT_AT.forEach((p, i) => {
    if (isBotPlot(i)) return;
    const w = STALL_W + 8;
    g.fillStyle(dk(STONE, 0.4), 0.5); g.fillRoundedRect(p.x - w / 2, p.y - 34, w, 44, 6); g.lineStyle(1.6, WARM, 0.5);
    for (let q = 0; q < w - 8; q += 14) { g.lineBetween(p.x - w / 2 + 6 + q, p.y - 34, p.x - w / 2 + 13 + q, p.y - 34); g.lineBetween(p.x - w / 2 + 6 + q, p.y + 10, p.x - w / 2 + 13 + q, p.y + 10); }
    g.fillStyle(WARM, 0.5); g.fillRect(p.x - 1.5, p.y - 21, 3, 18); g.fillRect(p.x - 9, p.y - 13.5, 18, 3);
  });
  const rt = scene.add.renderTexture(0, -NORTH, W, deep).setOrigin(0, 0).setDepth(-10_000);
  rt.draw(g, 0, NORTH);
  g.destroy();
}

function lamp(g: G, p: Pt): void {
  g.fillStyle(0x000000, 0.3); g.fillEllipse(p.x, p.y + 1, 18, 6);
  g.fillStyle(0x2b2633, 1); g.fillRoundedRect(p.x - 6, p.y - 6, 12, 6, 2); g.fillRect(p.x - 2, p.y - 58, 4, 54); g.fillRect(p.x - 8, p.y - 60, 16, 3);
  g.fillStyle(WARM, 1); g.fillRoundedRect(p.x - 6, p.y - 76, 12, 16, 3); g.fillStyle(0xffffff, 0.75); g.fillRoundedRect(p.x - 2.5, p.y - 72, 5, 9, 2);
  g.lineStyle(1.5, 0x2b2633, 1); g.strokeRoundedRect(p.x - 6, p.y - 76, 12, 16, 3); g.fillStyle(0x2b2633, 1); g.fillTriangle(p.x - 9, p.y - 76, p.x + 9, p.y - 76, p.x, p.y - 85);
  g.fillStyle(WARM, 0.1); g.fillCircle(p.x, p.y - 68, 30); g.fillStyle(WARM, 0.1); g.fillCircle(p.x, p.y - 68, 18);
}

function sign(scene: Phaser.Scene, x: number, y: number, text: string, color: number): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y - 44, text, { fontFamily: FONT_DISPLAY, fontSize: '12px', color: '#ffeccc', align: 'center', lineSpacing: 2 }).setOrigin(0.5).setDepth(y + 1);
  const g = scene.add.graphics().setDepth(y), w = t.width + 24, h = t.height + 12;
  g.fillStyle(0x000000, 0.28); g.fillEllipse(x, y, w * 0.7, 9);
  g.fillStyle(0x4a3322, 1); g.fillRect(x - w * 0.32, y - 44, 6, 44); g.fillRect(x + w * 0.32 - 6, y - 44, 6, 44);
  g.fillStyle(0x3a2617, 1); g.fillRoundedRect(x - w / 2, y - 44 - h / 2 + 3, w, h, 5); g.fillStyle(0x6b4a2f, 1); g.fillRoundedRect(x - w / 2, y - 44 - h / 2, w, h, 5);
  g.lineStyle(1, 0x8a6544, 0.6); for (let q = 6; q < h; q += 7) g.lineBetween(x - w / 2 + 5, y - 44 - h / 2 + q, x + w / 2 - 5, y - 44 - h / 2 + q);
  g.lineStyle(2, color, 0.85); g.strokeRoundedRect(x - w / 2, y - 44 - h / 2, w, h, 5);
  return t;
}

/** Everything that stands up. Returns the mine's sign, which counts who is down there. */
export function buildProps(scene: Phaser.Scene): { caveSign: Phaser.GameObjects.Text } {
  const at = (y: number): G => scene.add.graphics().setDepth(y);
  TREES.forEach(([x, y, s], i) => drawProp(at(y), i % 4 === 3 ? 'pine' : 'tree', x, y, s * 1.25, THEME, mulberry32(900 + i)));
  for (const l of LAMPS) lamp(at(l.y), l);
  BENCHES.forEach((b, i) => drawProp(at(b.y), 'bench', b.x, b.y, 1.1, THEME, mulberry32(i + 5)));
  for (const [x, y, k, s] of [[655, 870, 'crate', 1], [1440, 940, 'barrel', 1], [1540, 470, 'crate', 1.1], [545, 470, 'barrel', 1], [880, 1246, 'crystal', 1.2], [1228, 1252, 'crystal', 1.35], [860, 1330, 'crystal', 0.9], [1246, 1360, 'crystal', 1], [905, 1428, 'crystal', 1.3], [1190, 1434, 'crystal', 1.1], [932, 1240, 'mineCart', 1.1]] as const) {
    drawProp(at(y), k, x, y, s, getTownTheme(k === 'crystal' ? 'crystal' : 'life'), mulberry32(x));
  }
  // The coliseum's gate: two pillars and their banners.
  for (const side of [-1, 1]) {
    const x = RING.x - RING.rx - RING.wall - 6, y = RING.y + side * (RING.gate + 8) + 12, g = at(y);
    g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y, 52, 14);
    g.fillStyle(dk(WALL, 0.3), 1); g.fillRect(x - 22, y - 14, 44, 14); g.fillStyle(WALL, 1); g.fillRect(x - 16, y - 100, 32, 88); g.fillStyle(lt(WALL, 0.22), 1); g.fillRect(x - 16, y - 100, 9, 88); g.fillStyle(dk(WALL, 0.2), 1); g.fillRect(x + 8, y - 100, 8, 88);
    g.fillStyle(lt(WALL, 0.12), 1); g.fillRect(x - 22, y - 112, 44, 13); g.fillStyle(dk(WALL, 0.35), 1); g.fillRect(x - 22, y - 101, 44, 3);
    g.fillStyle(0x9c2f3d, 1); g.fillRect(x - 11, y - 92, 22, 46); g.fillTriangle(x - 11, y - 46, x, y - 46, x - 11, y - 34); g.fillTriangle(x + 11, y - 46, x, y - 46, x + 11, y - 34);
    g.fillStyle(0xffd27a, 1); g.fillCircle(x, y - 70, 6); g.fillStyle(0x9c2f3d, 1); g.fillCircle(x, y - 70, 3);
    g.fillStyle(0x3a3038, 1); g.fillEllipse(x, y - 114, 28, 9);
  }
  // The portal home.
  {
    const g = at(EXIT.y - 12), x = EXIT.x, y = EXIT.y - 6;
    g.fillStyle(0x4d4468, 1); g.fillRect(x - 48, y - 88, 15, 88); g.fillRect(x + 33, y - 88, 15, 88); g.fillStyle(0x6d6290, 1); g.fillRect(x - 48, y - 88, 5, 88); g.fillRect(x + 33, y - 88, 5, 88);
    g.fillStyle(0x5a5078, 1); g.fillRoundedRect(x - 56, y - 104, 112, 18, 5); g.fillStyle(0x8577ad, 1); g.fillRoundedRect(x - 56, y - 104, 112, 5, 3);
    g.fillStyle(0xd3c2ff, 1); g.fillTriangle(x - 7, y - 104, x + 7, y - 104, x, y - 120);
  }
  drawShrine(at(SHRINE.y - 4));
  sign(scene, 44, 466, 'THE SHRINE', 0xb79cff);
  sign(scene, 1196, 214, '▲  FISHING', 0x3a9aff);
  sign(scene, 1604, 540, 'COLISEUM  ►', 0xd84a4a);
  sign(scene, 1735, 850, 'GARDEN  ▼', 0x6ac46a);
  sign(scene, 2340, GARDEN.t + 2, 'THE GARDEN', 0x6ac46a);
  buildGardenProps(at);
  buildAuction(at);
  sign(scene, 1190, 1010, 'AUCTION  ►', 0xe0566a);
  sign(scene, 236, 756, '◄  LEAVE', 0xb79cff);
  // The fountain's basin; its water is drawn live.
  {
    const { x, y, r } = FOUNTAIN, g = at(y + 26);
    g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + 10, r * 2 + 26, r * 1.24 + 16);
    for (let i = 16; i >= 0; i -= 2) { g.fillStyle(mix(0x5d566e, 0x857c9a, 1 - i / 16), 1); g.fillEllipse(x, y + i - 8, r * 2, r * 1.2); }
    g.fillStyle(0xb1a8c4, 1); g.fillEllipse(x, y - 8, r * 2, r * 1.2); g.fillStyle(0x4d4660, 1); g.fillEllipse(x, y - 7, r * 1.76, r * 1.0); g.fillStyle(0x3f9fc8, 1); g.fillEllipse(x, y - 5, r * 1.7, r * 0.94);
    g.fillStyle(0x857c9a, 1); g.fillRect(x - 12, y - 34, 24, 30); g.fillStyle(0xa79dbb, 1); g.fillRect(x - 12, y - 34, 7, 30); g.fillStyle(0x6d6582, 1); g.fillEllipse(x, y - 32, 62, 20); g.fillStyle(0x57b8dc, 1); g.fillEllipse(x, y - 35, 52, 14);
    // A great shard, floating where the jet would be.
    g.fillStyle(0xffd98a, 1); g.fillTriangle(x - 17, y - 82, x + 17, y - 82, x, y - 42); g.fillStyle(0xffeec2, 1); g.fillTriangle(x - 17, y - 82, x + 17, y - 82, x, y - 124); g.fillStyle(0xffffff, 0.6); g.fillTriangle(x - 17, y - 82, x - 3, y - 82, x, y - 124); g.fillStyle(0xd99a3c, 0.6); g.fillTriangle(x + 17, y - 82, x + 4, y - 82, x, y - 42);
    g.lineStyle(1.5, 0xffffff, 0.7); g.lineBetween(x - 17, y - 82, x + 17, y - 82);
  }
  return { caveSign: sign(scene, 1190, 1226, 'THE MINE\n0 mining', 0xc77dff) };
}

/** One stall, foot of the counter at (x, y). */
export function drawStall(g: G, x: number, y: number, s: Stall): void {
  const w = STALL_W, l = x - w / 2, c = s.color;
  g.clear();
  g.fillStyle(0x000000, 0.28); g.fillEllipse(x, y + 2, w + 26, 20);
  g.fillStyle(0x4a3322, 1); g.fillRect(l - 3, y - 98, 7, 98); g.fillRect(l + w - 4, y - 98, 7, 98); g.fillStyle(0x7a5638, 1); g.fillRect(l - 3, y - 98, 2.5, 98); g.fillRect(l + w - 4, y - 98, 2.5, 98);
  // Counter, with a cloth down its front.
  g.fillStyle(0x5a3f29, 1); g.fillRect(l, y - 34, w, 34); g.fillStyle(dk(c, 0.34), 1); g.fillRect(l + 5, y - 32, w - 10, 26); g.fillStyle(c, 1); g.fillRect(l + 5, y - 32, w - 10, 20);
  const n = 8, sw = (w - 10) / n;
  for (let i = 0; i < n; i++) { g.fillStyle(i % 2 ? lt(c, 0.5) : c, 1); g.fillEllipse(l + 5 + sw * (i + 0.5), y - 12, sw, 12); }
  g.fillStyle(0xa67c52, 1); g.fillRoundedRect(l - 5, y - 41, w + 10, 9, 2); g.fillStyle(0xc99b6a, 1); g.fillRect(l - 4, y - 41, w + 8, 2.5);
  // Awning.
  const aw = w + 22, al = x - aw / 2, sn = 8, bw = aw / sn;
  for (let i = 0; i < sn; i++) {
    const col = i % 2 ? 0xf6ecd8 : c, tl = x - w / 2 + 8 + (i * (w - 16)) / sn, tw = (w - 16) / sn;
    g.fillStyle(col, 1); g.fillPoints([new Phaser.Math.Vector2(tl, y - 122), new Phaser.Math.Vector2(tl + tw, y - 122), new Phaser.Math.Vector2(al + bw * (i + 1), y - 92), new Phaser.Math.Vector2(al + bw * i, y - 92)], true, true);
    g.fillStyle(dk(col, 0.12), 1); g.fillEllipse(al + bw * (i + 0.5), y - 92, bw, 13);
  }
  g.fillStyle(0x000000, 0.14); g.fillRect(al, y - 95, aw, 3); g.fillStyle(dk(c, 0.4), 1); g.fillRoundedRect(x - w / 2 + 4, y - 126, w - 8, 6, 3);
  // The goods, hung along the front of the cloth.
  const show = s.items.slice(0, 5);
  show.forEach((it, i) => drawGoods(g, it.id, x + (i - (show.length - 1) / 2) * 22, y - 20, 9.5, it.asc > 0));
}

/** Water, flame and light that move. Drawn into two layers: one lying on the ground, one in the air. */
export function animate(ground: G, air: G, t: number, view: Phaser.Geom.Rectangle): void {
  ground.clear(); air.clear();
  const s = t / 1000, near = (x: number, y: number, r: number): boolean => x > view.x - r && x < view.right + r && y > view.y - r && y < view.bottom + r;
  if (near(FOUNTAIN.x, FOUNTAIN.y, 160)) {
    const { x, y } = FOUNTAIN;
    for (let i = 0; i < 12; i++) {
      const a = i * 0.524, k = (s * 0.9 + i * 0.37) % 1, d = 24 + k * 34, h = Math.sin(k * Math.PI) * 13 + (1 - k) * 28;
      air.fillStyle(0xc6efff, 0.85 * (1 - k * 0.5)); air.fillCircle(x + Math.cos(a) * d, y - 6 + Math.sin(a) * d * 0.56 - h, 2.6 - k);
    }
    const glow = 0.5 + 0.5 * Math.sin(s * 1.8);
    air.fillStyle(0xffe6a8, 0.1 + glow * 0.06); air.fillCircle(x, y - 82, 46 + glow * 6);
  }
  if (near(EXIT.x, EXIT.y, 130)) {
    const { x } = EXIT, y = EXIT.y - 6;
    for (let i = 0; i < 5; i++) { air.fillStyle(mix(0x6f4fd8, 0xe6dcff, i / 5), 0.2); air.fillEllipse(x, y - 42, 64 - i * 11 + Math.sin(s * 2 + i) * 4, 84 - i * 15); }
    for (let i = 0; i < 8; i++) { const k = (s * 0.4 + i / 8) % 1; air.fillStyle(0xd9ccff, 1 - k); air.fillCircle(x + Math.sin(i * 2.4 + s) * 27, y - k * 84, 2); }
  }
  if (near(CAVE.x, CAVE.y, 260)) {
    const cols = [0x4fc3ff, 0xc77dff, 0xff6b8a, 0x5fe0a0, 0xffc44d];
    for (let i = 0; i < 16; i++) { const k = (s * 0.17 + i * 0.137) % 1, a = i * 2.39; air.fillStyle(cols[i % 5], Math.sin(k * Math.PI) * 0.85); air.fillCircle(PIT.x + Math.cos(a) * 118 * (1 - k * 0.2), PIT.y + 34 + Math.sin(a) * 26 - k * 110, 1.4 + (i % 3) * 0.7); }
  }
  for (const side of [-1, 1]) {
    const x = RING.x - RING.rx - RING.wall - 6, y = RING.y + side * (RING.gate + 8) - 102;
    if (!near(x, y, 60)) continue;
    air.fillStyle(0xff8a3c, 0.12); air.fillCircle(x, y - 12, 34);
    for (let i = 0; i < 5; i++) { const f = Math.sin(s * 9 + i * 1.7 + side) * 3; air.fillStyle([0xe8482e, 0xf5792f, 0xffb03c, 0xffdc72, 0xfff6cc][i], 0.95); air.fillTriangle(x - 11 + i * 2 , y, x + 11 - i * 2, y, x + f, y - 28 + i * 4.4); }
  }
  if (near(POND.x, POND.y, 240)) for (let i = 0; i < 5; i++) { const k = (s * 0.25 + i * 0.21) % 1; ground.lineStyle(1.5, 0xcdeffb, (1 - k) * 0.45); ground.strokeEllipse(POND.x - 90 + i * 47, POND.y - 18 + ((i * 29) % 40), k * 52, k * 19); }
  // Fireflies over the grass.
  for (let i = 0; i < 26; i++) {
    const x = view.x + ((i * 173 + Math.sin(s * 0.5 + i) * 40 + 4000) % (view.width + 80)) - 40, y = view.y + ((i * 97 + Math.cos(s * 0.4 + i * 2) * 30 + 4000) % (view.height + 60)) - 30, k = Math.max(0, Math.sin(s * 1.6 + i * 1.3));
    air.fillStyle(0xfff2a0, k * 0.16); air.fillCircle(x, y, 6); air.fillStyle(0xfffbd0, k * 0.8); air.fillCircle(x, y, 1.5);
  }
}
