import Phaser from 'phaser';
import type { SecretMapDef } from '../data/SecretMaps';
import { mix } from './Theme';

type G = Phaser.GameObjects.Graphics;

/** World Shift's grounds, painted for their cards. (0,0) is the middle; the scene is about 260 wide so a leaning card is filled to its corners. */
export function paintMap(g: G, map: SecretMapDef, h: number): void {
  const top = -h / 2, floor = h * 0.06, W = 150;
  const tri = (c: number, a: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void => { g.fillStyle(c, a); g.fillTriangle(x1, y1, x2, y2, x3, y3); };
  const box = (c: number, x: number, y: number, w: number, hh: number, a = 1): void => { g.fillStyle(c, a); g.fillRect(x, y, w, hh); };
  const dot = (c: number, x: number, y: number, r: number, a = 1): void => { g.fillStyle(c, a); g.fillCircle(x, y, r); };
  const oval = (c: number, x: number, y: number, w: number, hh: number, a = 1): void => { g.fillStyle(c, a); g.fillEllipse(x, y, w, hh); };
  switch (map.id) {
    case 'graveyard': {
      for (let k = 5; k > 0; k--) dot(0xd8f5c8, 34, top + 92, 26 + k * 9, 0.05);
      dot(0xe9f7d8, 34, top + 92, 27); dot(0xc9dcb8, 26, top + 86, 5); dot(0xc9dcb8, 42, top + 100, 4);
      oval(0x1d2c28, 0, floor + 26, 340, 90); oval(0x263b33, -50, floor + 60, 300, 80);
      // A bare tree.
      g.lineStyle(9, 0x0b1210, 1); g.lineBetween(-62, floor + 24, -56, floor - 74);
      g.lineStyle(4, 0x0b1210, 1); for (const [a, b, c, d] of [[-58, -40, -92, -86], [-57, -58, -24, -104], [-56, -74, -66, -118], [-80, -70, -100, -72], [-38, -86, -16, -84]]) g.lineBetween(a, floor + b, c, floor + d);
      for (const [x, y, s] of [[-14, 26, 1], [44, 18, 0.8], [18, 62, 1.25], [-66, 66, 1.1]]) {
        const w = 30 * s, hh = 40 * s, yy = floor + y;
        oval(0x0c1614, x, yy + 3, w * 1.7, 10 * s, 0.7);
        g.fillStyle(0x6d7f7a, 1); g.fillRoundedRect(x - w / 2, yy - hh, w, hh, { tl: w / 2, tr: w / 2, bl: 0, br: 0 });
        g.fillStyle(0x91a49d, 1); g.fillRoundedRect(x - w / 2, yy - hh, w * 0.3, hh, { tl: w / 3, tr: 0, bl: 0, br: 0 });
        box(0x3c4b47, x - 2 * s, yy - hh * 0.72, 4 * s, 20 * s); box(0x3c4b47, x - 7 * s, yy - hh * 0.58, 14 * s, 4 * s);
      }
      // One of them is on its way up.
      oval(0x0a0f0d, 58, floor + 92, 46, 14); g.fillStyle(0x7f9c84, 1); g.fillRect(53, floor + 62, 9, 30); g.fillCircle(57, floor + 60, 9); for (const [q, t] of [[-9, 5], [-4, 0], [1, -1], [6, 2]]) g.fillRoundedRect(55 + q, floor + 40 + t, 4, 18, 2);
      for (let i = 0; i < 4; i++) oval(0xb9d8c4, -40 + i * 38, floor + 100 + (i % 2) * 16, 130, 20, 0.07);
      break;
    }
    case 'winter': {
      for (const [x, w, hh, c] of [[-60, 150, 150, 0x7fa9c9], [58, 170, 120, 0x6a94b5], [0, 130, 90, 0x9cc4de]]) { tri(c, 1, x - w / 2, floor + 14, x, floor - hh, x + w / 2, floor + 14); tri(0xffffff, 0.95, x - w * 0.13, floor - hh * 0.72, x, floor - hh, x + w * 0.14, floor - hh * 0.7); }
      oval(0xe4f4ff, 0, floor + 90, 420, 170);
      for (const [x, y, s] of [[-64, 20, 1], [70, 26, 1.2], [-34, 2, 0.7]]) { box(0x4a2f22, x - 4 * s, floor + y - 6, 8 * s, 14 * s); for (let k = 0; k < 3; k++) { const yy = floor + y - k * 20 * s, w = (54 - k * 12) * s; tri(0x215246, 1, x - w / 2, yy, x, yy - 34 * s, x + w / 2, yy); tri(0xffffff, 0.9, x - w * 0.2, yy - 20 * s, x, yy - 34 * s, x + w * 0.2, yy - 20 * s); } }
      oval(0x8fd6f5, 26, floor + 96, 120, 34); oval(0xc9efff, 18, floor + 92, 66, 12);
      for (let k = 5; k > 0; k--) dot(0xffa040, -30, floor + 66, 10 + k * 9, 0.08);
      g.lineStyle(7, 0x5b3a26, 1); g.lineBetween(-48, floor + 78, -12, floor + 68); g.lineBetween(-48, floor + 68, -12, floor + 78);
      tri(0xff7a1e, 1, -43, floor + 71, -31, floor + 34, -17, floor + 71); tri(0xffd860, 1, -37, floor + 71, -29, floor + 49, -22, floor + 71);
      for (let i = 0; i < 34; i++) dot(0xffffff, ((i * 71) % 260) - 130, top + ((i * 97) % Math.round(h)), 1.4 + (i % 3), 0.75);
      break;
    }
    case 'magma': {
      for (let k = 6; k > 0; k--) dot(0xff5a1a, 0, floor - 120, 20 + k * 18, 0.07);
      for (const [x, y, r] of [[-20, -190, 26], [18, -200, 32], [48, -182, 22], [-46, -178, 18]]) dot(0x2a1512, x, floor + y, r, 0.9);
      g.fillStyle(0x2c1613, 1); g.fillPoints([[-130, 20], [-34, -122], [-14, -112], [14, -112], [34, -124], [130, 20]].map(([x, y]) => new Phaser.Geom.Point(x, floor + y)), true);
      g.fillStyle(0xff7a22, 1); g.fillPoints([[-16, -114], [16, -114], [10, -70], [24, -34], [8, 20], [-14, 20], [-2, -30], [-14, -70]].map(([x, y]) => new Phaser.Geom.Point(x, floor + y)), true);
      g.fillStyle(0xffdf70, 1); g.fillPoints([[-7, -114], [7, -114], [3, -66], [11, -30], [1, 20], [-6, 20], [4, -30], [-6, -66]].map(([x, y]) => new Phaser.Geom.Point(x, floor + y)), true);
      box(0x22110e, -W, floor + 18, W * 2, 160);
      for (const [c, w] of [[0xb52a0c, 58], [0xff6a1e, 42], [0xffc44d, 14]]) { g.lineStyle(w, c, 1); g.beginPath(); g.moveTo(-150, floor + 58); for (let x = -120; x <= 150; x += 30) g.lineTo(x, floor + 60 + Math.sin(x / 38) * 10); g.strokePath(); }
      for (const [x, y, r] of [[-58, -70, 13], [66, -96, 17], [48, 6, 11]]) { tri(0xff7a22, 0.55, x - r * 0.8, floor + y, x + r * 1.6, floor + y - r * 4, x + r * 0.8, floor + y + 2); dot(0xffa040, x, floor + y, r + 3); dot(0x5e2c20, x, floor + y, r); dot(0x8a4630, x - r * 0.3, floor + y - r * 0.3, r * 0.4); }
      break;
    }
    case 'chaos': {
      const cols = [0xff5fc4, 0x7c3aed, 0x22d3ee, 0xffd24a];
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, b = a + Math.PI / 16; tri(cols[i % 4], 0.3, 0, floor - 50, Math.cos(a) * 280, floor - 50 + Math.sin(a) * 280, Math.cos(b) * 280, floor - 50 + Math.sin(b) * 280); }
      for (let k = 0; k < 4; k++) { g.lineStyle(5, cols[k], 0.9); g.strokeEllipse(0, floor - 50, 150 - k * 34, 110 - k * 26); }
      dot(0xffffff, 0, floor - 50, 9);
      for (const [x, y, c, r] of [[-62, 50, 0xff5fc4, 22], [54, 62, 0x22d3ee, 26], [-8, 96, 0xffd24a, 20], [64, -140, 0x7c3aed, 20]]) { oval(0x000000, x, floor + y + r, r * 2, 8, 0.4); dot(mix(c, 0x000000, 0.45), x, floor + y, r); dot(c, x, floor + y - 3, r * 0.84); dot(0xffffff, x, floor + y - 4, r * 0.4); }
      g.lineStyle(4, 0xffffff, 0.95); g.beginPath(); g.moveTo(-96, floor - 128); for (const [x, y] of [[-34, -170], [22, -104], [82, -58], [40, 14], [-40, -6]]) g.lineTo(x, floor + y); g.strokePath(); dot(0xffffff, -40, floor - 6, 8);
      break;
    }
    case 'study': {
      box(0x3a2a18, -W, top, W * 2, h * 0.56); for (let r = 0; r < 3; r++) {
        const y = floor - 162 + r * 58; box(0x20150b, -W, y - 46, W * 2, 46); box(0x7a5630, -W, y, W * 2, 8);
        for (let i = 0; i < 26; i++) { const c = [0x9b2c2c, 0x2c5f8a, 0x3f7a4a, 0xb8860b, 0x6b3f8f][(i * 3 + r) % 5], hh = 26 + ((i * 7 + r * 5) % 15); if ((i + r * 4) % 9 > 6) continue; box(c, -128 + i * 10, y - hh, 8, hh); box(mix(c, 0xffffff, 0.4), -128 + i * 10, y - hh + 6, 8, 2); }
      }
      box(0x4a3420, -W, floor + 14, W * 2, 190); for (let i = 0; i < 7; i++) { g.lineStyle(2, 0x2c1e10, 1); g.lineBetween(-W, floor + 40 + i * 26, W, floor + 40 + i * 26); }
      oval(0x6d2a3a, 0, floor + 92, 210, 64); oval(0x8f3d50, 0, floor + 92, 176, 50);
      for (const [x, y, c, s] of [[-48, 78, 0xff4d6d, 1], [10, 98, 0x4fc3ff, 1.2], [58, 74, 0x6fe38a, 0.95]]) {
        for (let k = 3; k > 0; k--) dot(c, x, floor + y - 12 * s, (16 + k * 6) * s, 0.09);
        dot(0xe8f4ff, x, floor + y - 10 * s, 17 * s, 0.35); dot(c, x, floor + y - 8 * s, 14 * s); box(0xe8f4ff, x - 5 * s, floor + y - 40 * s, 10 * s, 18 * s, 0.5); box(0x9a6a3a, x - 6 * s, floor + y - 46 * s, 12 * s, 8 * s); dot(0xffffff, x - 6 * s, floor + y - 14 * s, 3.4 * s, 0.9);
      }
      break;
    }
  }
}
