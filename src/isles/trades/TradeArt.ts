import type Phaser from 'phaser';
import { drawBees } from '../../hub/GardenArt';
import { drawRock, drawGem } from '../../hub/MineArt';
import { getFocusById } from '../../data/Focuses';
import { drawBottle, drawCrate } from '../../potions/PotionArt';
import { parseBottle } from '../../potions/PotionDefs';
import type { CrateId } from '../../potions/PotionSave';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../elements/kits/ElementVisuals';
import { drawFish, drawRod } from '../art/FishArt';
import { dim, hashStr, lit, mixC, mulberry } from '../art/IsleArt';
import { getFish, getRod } from '../IslesRegistry';
import { getGood, getPlant, type GoodDef, type PlantDef } from './Goods';
import type { Growing } from './Works';

/** Everything the courts' trades put on the ground, and the little pictures of what comes out of them. */

type G = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;

// ── Small pictures ─────────────────────────────────────────────────────

export function drawGood(g: G, d: GoodDef, x: number, y: number, r: number, t = 0): void {
  if (d.look === 'gem') { drawGem(g, x, y, r, d.color, 1, hashStr(d.id) % 97, t * 1000); return; }
  if (d.look === 'comb') {
    const s = r * 0.44;
    for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0.5, -0.87], [-0.5, -0.87], [0.5, 0.87], [-0.5, 0.87]]) {
      const cx = x + u * s * 1.75, cy = y + v * s * 1.75, pts = Array.from({ length: 6 }, (_, i) => ({ x: cx + Math.sin(i * TAU / 6) * s, y: cy + Math.cos(i * TAU / 6) * s }));
      g.fillStyle(0x2a1a10, 1); g.fillPoints(pts, true); g.fillStyle(u + v > 0.6 ? dim(d.color, 0.25) : d.color, 1); g.fillPoints(pts.map((p) => ({ x: cx + (p.x - cx) * 0.74, y: cy + (p.y - cy) * 0.74 })), true);
      g.fillStyle(0xffffff, 0.55); g.fillCircle(cx - s * 0.25, cy - s * 0.25, s * 0.17);
    }
    return;
  }
  if (d.look === 'jar') {
    g.fillStyle(0x1a120a, 0.8); g.fillRoundedRect(x - r * 0.62, y - r * 0.62, r * 1.24, r * 1.5, r * 0.3);
    g.fillStyle(0xe8f4f4, 0.5); g.fillRoundedRect(x - r * 0.54, y - r * 0.54, r * 1.08, r * 1.34, r * 0.26); g.fillStyle(d.color, 1); g.fillRoundedRect(x - r * 0.48, y - r * 0.16, r * 0.96, r * 0.9, r * 0.2);
    g.fillStyle(0xc89a3a, 1); g.fillRoundedRect(x - r * 0.66, y - r * 0.9, r * 1.32, r * 0.34, r * 0.1); g.fillStyle(0xffffff, 0.7); g.fillRect(x - r * 0.36, y - r * 0.4, r * 0.12, r * 0.9);
    return;
  }
  // A cracked lump with the metal showing through.
  const rng = mulberry(hashStr(d.id)), pts = Array.from({ length: 8 }, (_, i) => { const a = i * TAU / 8 + rng() * 0.3, q = r * (0.72 + rng() * 0.3); return { x: x + Math.cos(a) * q, y: y + Math.sin(a) * q * 0.9 }; });
  g.fillStyle(0x140e0c, 1); g.fillPoints(pts.map((p) => ({ x: x + (p.x - x) * 1.12, y: y + (p.y - y) * 1.12 })), true);
  g.fillStyle(mixC(d.color, 0x3a3030, 0.62), 1); g.fillPoints(pts, true);
  for (let i = 0; i < 6; i++) { const a = rng() * TAU, q = r * 0.5 * rng(), s = r * (0.16 + rng() * 0.16), cx = x + Math.cos(a) * q, cy = y + Math.sin(a) * q; g.fillStyle(dim(d.color, 0.3), 1); g.fillTriangle(cx - s, cy + s, cx + s, cy + s * 0.7, cx, cy - s); g.fillStyle(lit(d.color, 0.3), 1); g.fillTriangle(cx - s * 0.6, cy + s * 0.5, cx + s * 0.3, cy + s * 0.4, cx, cy - s * 0.8); }
  g.fillStyle(0xffffff, 0.6); g.fillCircle(x - r * 0.3, y - r * 0.36, r * 0.1);
}

export function drawSeed(g: G, p: PlantDef, x: number, y: number, r: number): void {
  for (const [dx, dy, s] of [[-0.35, 0.25, 0.42], [0.38, 0.3, 0.38], [0.02, -0.25, 0.5]]) {
    const cx = x + dx * r, cy = y + dy * r;
    g.fillStyle(0x1a100a, 1); g.fillEllipse(cx, cy, r * s * 1.6, r * s * 2.1); g.fillStyle(dim(p.color, 0.3), 1); g.fillEllipse(cx, cy, r * s * 1.3, r * s * 1.8);
    g.fillStyle(p.color, 1); g.fillEllipse(cx - r * 0.03, cy - r * 0.05, r * s * 0.9, r * s * 1.4); g.fillStyle(0xffffff, 0.7); g.fillEllipse(cx - r * s * 0.25, cy - r * s * 0.4, r * s * 0.25, r * s * 0.4);
  }
}

/** A picture for any reward token. */
export function drawToken(g: G, token: string, x: number, y: number, r: number): void {
  const [k, a] = token.split(':');
  const good = k === 'good' && getGood(a), plant = k === 'seed' && getPlant(a), fish = k === 'fish' && getFish(a), rod = k === 'rod' && getRod(a);
  if (good) drawGood(g, good, x, y, r * 0.9); else if (plant) drawSeed(g, plant, x, y, r); else if (fish) drawFish(g, fish, x, y, r); else if (rod) drawRod(g, rod, x, y, r);
  else if (k === 'crate') drawCrate(g, a as CrateId, x, y + r * 0.7, r * 1.8);
  else if (parseBottle(token)) drawBottle(g, token, x, y, r);
  else if (k === 'tool') drawTool(g, a, x, y, r);
  else if (k === 'focus') {
    const c = getFocusById(a)?.tint ?? 0xcc88ff;
    g.fillStyle(0x120a1a, 1); g.fillCircle(x, y, r); g.fillStyle(dim(c, 0.35), 1); g.fillCircle(x, y, r * 0.86); g.lineStyle(r * 0.13, lit(c, 0.35), 1); g.strokeCircle(x, y, r * 0.55);
    for (let i = 0; i < 4; i++) { const q = i * TAU / 4; g.lineBetween(x + Math.cos(q) * r * 0.55, y + Math.sin(q) * r * 0.55, x + Math.cos(q) * r * 0.9, y + Math.sin(q) * r * 0.9); }
    g.fillStyle(0xffffff, 1); g.fillCircle(x, y, r * 0.17);
  } else {
    const c = k === 'coins' ? 0xffc43a : k === 'orbs' ? 0xb07cff : k === 'nuclei' ? 0x8a6aff : k === 'keys' ? 0xffe9a8 : 0x6ad8ff;
    g.fillStyle(dim(c, 0.55), 1); g.fillCircle(x, y, r * 0.86); g.fillStyle(c, 1); g.fillCircle(x, y, r * 0.7); g.fillStyle(lit(c, 0.4), 1); g.fillCircle(x - r * 0.12, y - r * 0.14, r * 0.42); g.fillStyle(0xffffff, 0.8); g.fillCircle(x - r * 0.26, y - r * 0.28, r * 0.13);
  }
}

function drawTool(g: G, id: string, x: number, y: number, r: number): void {
  if (id === 'lamp') {
    g.fillStyle(0xffe08a, 0.25); g.fillCircle(x, y, r); g.lineStyle(r * 0.12, 0x8a6a3a, 1); g.beginPath(); g.arc(x, y - r * 0.4, r * 0.4, Math.PI, 0); g.strokePath();
    g.fillStyle(0x4a3a2a, 1); g.fillRect(x - r * 0.5, y - r * 0.5, r, r * 0.2); g.fillRect(x - r * 0.55, y + r * 0.55, r * 1.1, r * 0.26); g.fillStyle(0xffe08a, 1); g.fillRect(x - r * 0.38, y - r * 0.3, r * 0.76, r * 0.85); g.fillStyle(0xff9a3a, 1); g.fillEllipse(x, y + r * 0.2, r * 0.3, r * 0.6); g.fillStyle(0xffffff, 1); g.fillEllipse(x, y + r * 0.3, r * 0.14, r * 0.3);
  } else if (id === 'vest') {
    g.fillStyle(0x3a2a1a, 1); g.fillRoundedRect(x - r * 0.72, y - r * 0.7, r * 1.44, r * 1.5, r * 0.3); g.fillStyle(0x9a6a3a, 1); g.fillRoundedRect(x - r * 0.62, y - r * 0.6, r * 1.24, r * 1.3, r * 0.24);
    g.fillStyle(0x24160c, 1); g.fillTriangle(x - r * 0.25, y - r * 0.7, x + r * 0.25, y - r * 0.7, x, y - r * 0.2); g.lineStyle(r * 0.07, 0x5a3a1c, 1); for (let i = 0; i < 3; i++) g.lineBetween(x - r * 0.6, y - r * 0.1 + i * r * 0.26, x + r * 0.6, y - r * 0.1 + i * r * 0.26); g.fillStyle(0xe84a4a, 1); g.fillCircle(x + r * 0.32, y - r * 0.3, r * 0.14);
  } else if (id === 'drill') {
    g.fillStyle(0x4a4a52, 1); g.fillRoundedRect(x - r * 0.9, y - r * 0.4, r, r * 0.8, r * 0.16); g.fillStyle(0xd8a83a, 1); g.fillRect(x - r * 0.72, y - r * 0.4, r * 0.14, r * 0.8); g.fillRect(x - r * 0.16, y - r * 0.4, r * 0.14, r * 0.8);
    g.fillStyle(0xc0c8d0, 1); g.fillTriangle(x + r * 0.1, y - r * 0.42, x + r * 0.1, y + r * 0.42, x + r * 0.98, y); g.lineStyle(r * 0.08, 0x5a6068, 1); for (let i = 0; i < 3; i++) g.lineBetween(x + r * (0.2 + i * 0.2), y - r * (0.36 - i * 0.09), x + r * (0.3 + i * 0.2), y + r * (0.32 - i * 0.09));
  } else {
    g.fillStyle(0x3a2414, 1); g.fillEllipse(x, y + r * 0.2, r * 1.6, r * 1.4); g.fillStyle(0x8a5a30, 1); g.fillEllipse(x, y + r * 0.18, r * 1.36, r * 1.2); g.fillStyle(0x3a2414, 1); g.fillRect(x - r * 0.5, y - r * 0.6, r, r * 0.26); drawKeg(g, x, y + r * 0.2, r * 0.42, 0, false);
  }
}

export function drawKeg(g: G, x: number, y: number, r: number, t: number, lit_: boolean): void {
  g.fillStyle(0x140c08, 1); g.fillEllipse(x, y, r * 1.9, r * 2.3); g.fillStyle(0x9a5a2c, 1); g.fillEllipse(x, y, r * 1.6, r * 2.05); g.fillStyle(0xc07a40, 1); g.fillEllipse(x - r * 0.24, y - r * 0.05, r * 0.7, r * 1.8);
  g.fillStyle(0x3a3a40, 1); g.fillRect(x - r * 0.84, y - r * 0.56, r * 1.68, r * 0.24); g.fillRect(x - r * 0.84, y + r * 0.34, r * 1.68, r * 0.24);
  g.lineStyle(Math.max(1, r * 0.14), 0xe8dcc0, 1); g.beginPath(); g.arc(x + r * 0.3, y - r * 1.1, r * 0.34, Math.PI, TAU * 0.9); g.strokePath();
  if (!lit_) return;
  const fx = x + r * 0.62, fy = y - r * 1.2;
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + t * 13, q = r * (0.25 + ((t * 7 + i * 0.37) % 1) * 0.6); g.fillStyle(i % 2 ? 0xffe08a : 0xff8a3a, 0.9); g.fillCircle(fx + Math.cos(a) * q, fy + Math.sin(a) * q, r * 0.12); }
  g.fillStyle(0xffffff, 1); g.fillCircle(fx, fy, r * 0.22);
}

// ── Beds ───────────────────────────────────────────────────────────────

export function drawPlot(g: G, x: number, y: number, court: string, near: boolean): void {
  const wax = court === 'candlewick', soil = wax ? 0x4a3420 : 0x2c2422, rim = wax ? 0xb89a62 : 0x6a5a52, rng = mulberry(hashStr(`${x},${y}`));
  g.fillStyle(0x000000, 0.28); g.fillEllipse(x, y + 5, 92, 46);
  for (let i = 0; i < 18; i++) { const a = i * TAU / 18, px = x + Math.cos(a) * 40, py = y + Math.sin(a) * 20, s = 6 + rng() * 3; g.fillStyle(dim(rim, 0.45), 1); g.fillEllipse(px, py + 2, s * 2.1, s * 1.5); g.fillStyle(lit(rim, rng() * 0.18), 1); g.fillEllipse(px, py, s * 1.9, s * 1.25); }
  g.fillStyle(dim(soil, 0.35), 1); g.fillEllipse(x, y, 72, 33); g.fillStyle(soil, 1); g.fillEllipse(x, y + 1, 66, 28);
  for (let i = 0; i < 3; i++) { g.lineStyle(3, lit(soil, 0.12), 0.9); g.beginPath(); g.arc(x, y - 26 + i * 8, 34, 0.9, 2.24); g.strokePath(); }
  for (let i = 0; i < 9; i++) { const a = rng() * TAU, d = Math.sqrt(rng()); g.fillStyle(wax ? 0x7a5a34 : i % 3 ? 0x6a5e58 : 0xff7a3a, wax ? 0.8 : 0.7); g.fillCircle(x + Math.cos(a) * d * 30, y + Math.sin(a) * d * 12, 1 + rng() * 1.6); }
  if (near) { g.lineStyle(2, 0xffe2b0, 0.7); g.strokeEllipse(x, y, 96, 50); }
}

/** What stands in a bed, its feet at (x, y). Everything about it grows with `k`. */
export function drawCrop(g: G, x: number, y: number, b: Growing, t: number): void {
  const p = b.plant, k = Math.max(0.14, b.k), ripe = b.left <= 0, s = 0.35 + k * 0.65, sway = Math.sin(t * 1.4 + x) * 2.5 * s, c = p.color, leaf = p.leaf;
  const stem = (dx: number, h: number, w = 3): [number, number] => { const tx = x + dx + sway, ty = y - h * s; g.lineStyle(w + 1.6, dim(leaf, 0.55), 1); g.lineBetween(x + dx * 0.5, y, tx, ty); g.lineStyle(w, leaf, 1); g.lineBetween(x + dx * 0.5, y, tx, ty); return [tx, ty]; };
  const blade = (px: number, py: number, a: number, l: number, col = leaf): void => { const ex = px + Math.cos(a) * l * s, ey = py + Math.sin(a) * l * s, nx = -Math.sin(a) * l * 0.22 * s, ny = Math.cos(a) * l * 0.22 * s, mx = (px + ex) / 2, my = (py + ey) / 2; g.fillStyle(dim(col, 0.35), 1); g.fillTriangle(px, py, mx + nx * 1.2, my + ny * 1.2, ex, ey); g.fillStyle(col, 1); g.fillTriangle(px, py, mx - nx * 1.2, my - ny * 1.2, ex, ey); };
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + 3, 40 * s, 12 * s);
  if (ripe) { g.fillStyle(lit(c, 0.4), 0.1 + Math.sin(t * 3) * 0.03); g.fillCircle(x, y - 26, 44); }
  if (k < 0.2) { blade(x, y, -1.9, 16); blade(x, y, -1.2, 16); g.fillStyle(lit(leaf, 0.3), 1); g.fillCircle(x, y - 3, 3); return; }
  switch (p.look) {
    case 'bloom':
      for (const [dx, h] of [[-15, 30], [14, 34], [0, 46]]) {
        const [tx, ty] = stem(dx, h); blade(x + dx * 0.7, y - h * s * 0.4, dx < 0 ? 3.5 : -0.4, 14);
        const n = 7, open = Math.min(1, k * 1.25), r = 12 * s * open;
        for (let i = 0; i < n; i++) { const a = i * TAU / n + t * 0.15; g.fillStyle(dim(0x9a8a80, 0.25), 1); g.fillEllipse(tx + Math.cos(a) * r, ty + Math.sin(a) * r * 0.7, 11 * s, 8 * s); g.fillStyle(i % 2 ? 0xb8a89c : 0xa09088, 1); g.fillEllipse(tx + Math.cos(a) * r * 0.9, ty + Math.sin(a) * r * 0.62, 8 * s, 6 * s); }
        g.fillStyle(dim(c, 0.3), 1); g.fillCircle(tx, ty, 6 * s); g.fillStyle(c, 1); g.fillCircle(tx, ty - 1, 4.4 * s); g.fillStyle(0xffe08a, ripe ? 0.8 + Math.sin(t * 5 + dx) * 0.2 : 0.4); g.fillCircle(tx, ty - 1, 2.4 * s);
      } break;
    case 'pepper': {
      const [tx, ty] = stem(0, 44, 4);
      for (let i = 0; i < 6; i++) blade(x + sway * i / 6, y - i * 7 * s, i % 2 ? -0.35 : 3.5, 22 - i * 1.6);
      for (const [dx, dy] of [[-16, 0.35], [15, 0.45], [-9, 0.75], [11, 0.82], [1, 0.55]]) { const px = x + dx * s + sway * dy, py = y - 44 * s * dy, r = 5 * s * k; g.lineStyle(2, dim(leaf, 0.3), 1); g.lineBetween(px, py - r * 1.6, x + sway * dy, py - r * 2.4); g.fillStyle(dim(c, 0.45), 1); g.fillEllipse(px, py, r * 2, r * 3); g.fillTriangle(px - r, py + r * 0.5, px + r, py + r * 0.5, px + r * 0.6, py + r * 2.8); g.fillStyle(ripe ? c : mixC(0x7aa03a, c, k), 1); g.fillEllipse(px - r * 0.1, py - r * 0.1, r * 1.5, r * 2.4); g.fillStyle(0xffffff, 0.6); g.fillEllipse(px - r * 0.4, py - r * 0.6, r * 0.4, r * 0.8); }
      blade(tx, ty, -1.9, 12); blade(tx, ty, -1.2, 12); break;
    }
    case 'root': {
      const w = 44 * s, h = 26 * s;
      g.fillStyle(dim(c, 0.6), 1); g.fillEllipse(x, y - h * 0.3, w, h * 1.2); g.fillStyle(dim(c, 0.25), 1); g.fillEllipse(x, y - h * 0.4, w * 0.88, h); g.fillStyle(c, 1); g.fillEllipse(x - w * 0.05, y - h * 0.5, w * 0.66, h * 0.66);
      g.lineStyle(2, dim(c, 0.5), 0.9); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x, y - h * 1.1 + i * h * 0.3, w * 0.36, 0.7, 2.44); g.strokePath(); }
      // The King's brand comes up in its skin by itself.
      g.lineStyle(2.4, ripe ? 0xffd27a : dim(c, 0.55), 1); g.strokeCircle(x, y - h * 0.45, h * 0.2); g.lineBetween(x, y - h * 0.75, x, y - h * 0.14); g.lineBetween(x - h * 0.28, y - h * 0.45, x + h * 0.28, y - h * 0.45);
      for (let i = 0; i < 7; i++) blade(x + (i - 3) * 2 + sway * 0.3, y - h * 0.85, -Math.PI / 2 + (i - 3) * 0.3, 26 - Math.abs(i - 3) * 3); break;
    }
    case 'thirst': {
      // A mouth on a stalk. It fills from the bottom, and it looks at you.
      const [tx, ty] = stem(0, 40, 6), r = 15 * s;
      for (let i = 0; i < 4; i++) { blade(x, y - 4, i < 2 ? 3.4 + i * 0.4 : -0.3 - (i - 2) * 0.4, 24); g.fillStyle(0xe8d8d0, 1); const q = -0.6 + i * 0.4; g.fillTriangle(x + sway * 0.4 + (i % 2 ? 3 : -3), y - 10 * s - i * 6 * s, x + sway * 0.4 + (i % 2 ? 9 : -9), y - 13 * s - i * 6 * s + q, x + sway * 0.4 + (i % 2 ? 3 : -3), y - 14 * s - i * 6 * s); }
      drawCritterOrb(g, tx, ty, r, mixC(0x4a2028, c, k), 1);
      g.fillStyle(0x1a0408, 1); g.fillEllipse(tx, ty + r * 0.42, r * 1.3, r * (0.5 + Math.abs(Math.sin(t * 1.8)) * 0.25)); g.fillStyle(0xf4ece0, 1); for (let i = 0; i < 5; i++) { const px = tx - r * 0.5 + i * r * 0.25; g.fillTriangle(px - 2.4, ty + r * 0.24, px + 2.4, ty + r * 0.24, px, ty + r * 0.5); }
      drawCritterEyes(g, tx, ty - r * 0.15, r * 0.9, Math.sin(t * 0.7) * 0.8 + 1.2, 1, { brow: ripe ? -0.3 : 0.5 }); drawCritterGlint(g, tx, ty, r, 1);
      for (let i = 0; i < (p.kills ?? 0); i++) { const a = Math.PI * (1.12 + 0.76 * i / ((p.kills ?? 2) - 1)), px = tx + Math.cos(a) * r * 1.75, py = ty + Math.sin(a) * r * 1.6; g.fillStyle(0x140408, 0.8); g.fillCircle(px, py, 4); g.fillStyle(i < b.kills ? 0xff2a3a : 0x5a3a40, 1); g.fillCircle(px, py, 2.8); }
      break;
    }
    case 'lily':
      for (const [dx, h] of [[-13, 32], [13, 28], [1, 44]]) {
        const [tx, ty] = stem(dx, h); const o = Math.min(1, k * 1.2);
        for (let i = 0; i < 5; i++) blade(tx, ty + 3, -Math.PI / 2 + (i - 2) * 0.55 * o, 17, i % 2 ? c : dim(c, 0.12));
        const f = 5 * s * (1 + Math.sin(t * 9 + dx) * 0.14); g.fillStyle(0xff9a3a, 0.9); g.fillEllipse(tx, ty - 9 * s, f * 1.2, f * 2.2); g.fillStyle(0xfff4c0, 1); g.fillEllipse(tx, ty - 8 * s, f * 0.6, f * 1.3);
      }
      for (const a of [3.5, -0.4]) blade(x, y, a, 24); break;
    case 'honey': {
      const [tx, ty] = stem(0, 40, 4); for (let i = 0; i < 4; i++) blade(x, y - i * 8 * s, i % 2 ? -0.3 : 3.45, 20);
      for (const [dx, dy, r0] of [[0, 0, 11], [-13, 13, 8], [13, 10, 8.5]]) { const r = r0 * s, px = tx + dx * s, py = ty + dy * s; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.5; g.fillStyle(dim(c, 0.35), 1); g.fillEllipse(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.85, r * 1.05, r * 0.95); g.fillStyle(lit(c, 0.18), 1); g.fillEllipse(px + Math.cos(a) * r * 0.9, py + Math.sin(a) * r * 0.76, r * 0.8, r * 0.7); } g.fillStyle(0x6a3a10, 1); g.fillCircle(px, py, r * 0.52); g.fillStyle(0xe8901a, 1); g.fillCircle(px, py, r * 0.36); if (ripe) { const q = (t * 0.6 + r0) % 1; g.fillStyle(0xffc43a, 1 - q); g.fillEllipse(px, py + r + q * 12, 3, 5); } }
      break;
    }
    case 'candle': {
      const h = 46 * s, w = 13 * s;
      for (const [dx, m] of [[-15, 0.55], [15, 0.68], [0, 1]]) { const px = x + dx * s, hh = h * m, ww = w * (0.7 + m * 0.3); g.fillStyle(dim(leaf, 0.35), 1); g.fillRoundedRect(px - ww / 2 - 1.5, y - hh, ww + 3, hh + 2, 4); g.fillStyle(leaf, 1); g.fillRoundedRect(px - ww / 2, y - hh, ww, hh, 3); g.fillStyle(lit(leaf, 0.35), 1); g.fillRect(px - ww * 0.3, y - hh + 4, ww * 0.2, hh * 0.7); for (let i = 0; i < 3; i++) g.fillEllipse(px - ww / 2 + i * ww / 2, y - hh + 3 + i * 3, 4 * s, 9 * s); g.lineStyle(1.6, 0x3a2a1a, 1); g.lineBetween(px, y - hh, px + sway * 0.3, y - hh - 5 * s); const f = (4 + m * 4) * s * (1 + Math.sin(t * 8 + dx) * 0.15), fy = y - hh - 9 * s; g.fillStyle(0xffa03a, k > 0.5 ? 0.95 : 0.35); g.fillEllipse(px + sway * 0.4, fy, f, f * 1.9); g.fillStyle(0xfff6c8, k > 0.5 ? 1 : 0.3); g.fillEllipse(px + sway * 0.4, fy + 1, f * 0.5, f); }
      for (const a of [3.7, 3.3, -0.2, -0.6]) blade(x, y, a, 20, 0x8a9a4a); break;
    }
  }
  if (b.bees) drawBees(g, x, y - 34, t);
  if (ripe) for (let i = 0; i < 5; i++) { const q = (t * 0.5 + i / 5) % 1, a = i * 2.4; g.fillStyle(0xffffff, Math.sin(q * Math.PI)); g.fillCircle(x + Math.cos(a) * 26, y - 8 - q * 46, 1.8); }
}

/** A cinder mite: a hot little ball in a hurry. */
export function drawMite(g: G, x: number, y: number, a: number, t: number, r = 9): void {
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + r * 0.9, r * 2, r * 0.6);
  for (let i = 0; i < 6; i++) { const q = a + Math.PI / 2 + (i % 3 - 1) * 0.7 + (i < 3 ? 0 : Math.PI), w = Math.sin(t * 26 + i * 2) * r * 0.16; drawCritterBall(g, x + Math.cos(q) * (r + 1) + w, y + Math.sin(q) * (r * 0.8) + r * 0.3, r * 0.24, 0x2a1410, 1); }
  drawCritterOrb(g, x, y, r, 0xc8381a, 1); g.fillStyle(0x3a1008, 0.7); g.fillEllipse(x - Math.cos(a) * r * 0.4, y - Math.sin(a) * r * 0.3, r * 0.9, r * 0.7);
  drawCritterEyes(g, x, y - r * 0.1, r, a, 1, { brow: 0.5 }); drawCritterGlint(g, x, y, r, 1);
}

// ── Things that stand about ────────────────────────────────────────────

/** A straw skep on a bench. `fill` 0 to 1 shows as honey at the mouth. */
export function drawHive(g: G, x: number, y: number, fill: number, t: number, near: boolean): void {
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + 5, 66, 18);
  for (const dx of [-20, 20]) { g.fillStyle(0x3a2414, 1); g.fillRect(x + dx - 4, y - 14, 8, 19); }
  g.fillStyle(0x2a180c, 1); g.fillRoundedRect(x - 32, y - 20, 64, 10, 3); g.fillStyle(0x8a5c34, 1); g.fillRoundedRect(x - 31, y - 20, 62, 6, 3);
  for (let i = 0; i < 7; i++) { const w = 52 * Math.sqrt(1 - (i / 7.4) ** 2.4), yy = y - 23 - i * 6.6; g.fillStyle(0x6a4414, 1); g.fillEllipse(x, yy + 1.4, w + 3, 10); g.fillStyle(i % 2 ? 0xd8a040 : 0xe8b454, 1); g.fillEllipse(x, yy, w, 8.4); g.fillStyle(0xf8d88a, 0.6); g.fillEllipse(x - w * 0.2, yy - 1.6, w * 0.4, 2.6); }
  g.fillStyle(0x1a0e04, 1); g.fillEllipse(x, y - 27, 15, 12); if (fill >= 0.25) { g.fillStyle(0xffb82a, 0.5 + fill * 0.5); g.fillEllipse(x, y - 24, 12, 5 + fill * 2); const q = (t * 0.35) % 1; g.fillEllipse(x + 3, y - 22 + q * 9, 3, 6 * (1 - q) + 2); }
  for (let i = 0; i < Math.floor(fill * 4 + 0.01); i++) { g.fillStyle(0x2a1a08, 1); g.fillCircle(x - 12 + i * 8, y - 84, 4); g.fillStyle(0xffc43a, 1); g.fillCircle(x - 12 + i * 8, y - 84, 2.8); }
  drawBees(g, x, y - 48, t);
  if (near) { g.lineStyle(2, 0xffe2b0, 0.7); g.strokeEllipse(x, y + 2, 76, 24); }
}

/** The forge bellows by the beds. `squeeze` 0 (full) to 1 (shut); `hot` lights the pipe that runs under the soil. */
export function drawBellows(g: G, x: number, y: number, squeeze: number, hot: number, t: number): void {
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + 6, 92, 24);
  g.lineStyle(9, 0x2a2422, 1); g.lineBetween(x - 34, y - 2, x - 62, y + 2); g.lineStyle(5, mixC(0x6a5a52, 0xff7a2a, hot), 1); g.lineBetween(x - 34, y - 3, x - 62, y + 1);
  for (const s of [-1, 1]) { g.lineStyle(6, 0x3a2414, 1); g.lineBetween(x + s * 24, y + 5, x + s * 14, y - 26); }
  const h = 34 * (1 - squeeze * 0.72), top = y - 20 - h;
  g.fillStyle(0x1a0e08, 1); g.fillTriangle(x - 38, y - 16, x + 38, y - 10, x + 38, top - 4);
  for (let i = 0; i < 6; i++) { const k = (i + 1) / 6, px = x - 38 + 76 * k, a = y - 16 + 6 * k, b = y - 16 + (top + 12 - y) * k; g.lineStyle(5, i % 2 ? 0x8a4a2a : 0x6a3418, 1); g.lineBetween(px - 5, a, px - 5, b + 2); }
  g.lineStyle(7, 0x2a180c, 1); g.lineBetween(x - 40, y - 17, x + 42, top - 5); g.lineStyle(4, 0xa8743c, 1); g.lineBetween(x - 40, y - 18, x + 42, top - 6);
  g.lineStyle(7, 0x2a180c, 1); g.lineBetween(x - 40, y - 15, x + 42, y - 9); g.lineStyle(4, 0x8a5a30, 1); g.lineBetween(x - 40, y - 16, x + 42, y - 10);
  g.lineStyle(4, 0xc89a5a, 1); g.lineBetween(x + 42, top - 6, x + 54, top - 14); drawCritterBall(g, x + 55, top - 15, 5, 0xc89a5a, 1);
  if (hot > 0.05) for (let i = 0; i < 5; i++) { const q = (t + i / 5) % 1; g.fillStyle(0xffb04a, (1 - q) * hot); g.fillCircle(x - 60 - q * 20, y - q * 16 + Math.sin(i * 3) * 6, 3 * (1 - q) + 1); }
}

/** The court's notice board. `news` when something on it can be made or a goal is close. */
export function drawBoard(g: G, x: number, y: number, accent: number, news: boolean, t: number): void {
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + 4, 70, 14);
  for (const s of [-1, 1]) { g.fillStyle(0x24160c, 1); g.fillRect(x + s * 27 - 4, y - 64, 8, 68); g.fillStyle(0x6a4626, 1); g.fillRect(x + s * 27 - 2.5, y - 63, 4, 66); }
  g.fillStyle(0x24160c, 1); g.fillRoundedRect(x - 35, y - 61, 70, 42, 4); g.fillStyle(0x8a6238, 1); g.fillRoundedRect(x - 32, y - 58, 64, 36, 3); g.fillStyle(0x6a4828, 0.6); g.fillRect(x - 32, y - 46, 64, 1.6); g.fillRect(x - 32, y - 34, 64, 1.6);
  for (const [dx, dy, w, h, c] of [[-26, -55, 17, 21, 0xf0e4c4], [-5, -53, 14, 16, 0xe4d4a8], [12, -56, 16, 24, 0xf4ecd4], [-6, -35, 16, 11, accent]]) { g.fillStyle(0x000000, 0.3); g.fillRect(x + dx + 1.5, y + dy + 1.5, w, h); g.fillStyle(c, 1); g.fillRect(x + dx, y + dy, w, h); g.fillStyle(0x5a4a34, 0.7); for (let i = 1; i < h / 5; i++) g.fillRect(x + dx + 2, y + dy + i * 4, w - 5, 1.2); g.fillStyle(0xd83a2a, 1); g.fillCircle(x + dx + w / 2, y + dy + 1, 1.8); }
  g.fillStyle(0x24160c, 1); g.fillTriangle(x - 43, y - 58, x + 43, y - 58, x, y - 80); g.fillStyle(accent, 1); g.fillTriangle(x - 36, y - 60, x + 36, y - 60, x, y - 76);
  if (news) { const by = y - 94 + Math.sin(t * 4) * 3; g.fillStyle(0x24160c, 1); g.fillCircle(x, by, 9); g.fillStyle(0xffd23a, 1); g.fillCircle(x, by, 7); g.fillStyle(0x5a3a08, 1); g.fillRect(x - 1.3, by - 4, 2.6, 5); g.fillCircle(x, by + 3.4, 1.4); }
}

/** The head of a mine: a timbered mouth, rails, and whatever the court breathes out of it. */
export function drawDigMouth(g: G, x: number, y: number, court: string, t: number): void {
  const powder = court === 'powder';
  g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + 8, 120, 30);
  for (const [dx, dy, r] of [[-46, -8, 19], [46, -8, 20], [-34, -36, 20], [36, -38, 19], [0, -54, 22]]) drawRock(g, x + dx, y + dy, r, 1, dx + 50, powder ? 0x7a6a58 : 0x5c5452);
  g.fillStyle(0x050304, 1); g.fillRoundedRect(x - 28, y - 46, 56, 54, 16); g.fillStyle(powder ? 0x2a1a10 : 0x3a1a0e, 0.8); g.fillEllipse(x, y - 2, 40, 16);
  for (const s of [-1, 1]) { g.fillStyle(0x24160c, 1); g.fillRect(x + s * 30 - 6, y - 46, 12, 54); g.fillStyle(0x8a5c34, 1); g.fillRect(x + s * 30 - 4, y - 45, 6, 52); }
  g.fillStyle(0x24160c, 1); g.fillRect(x - 42, y - 56, 84, 13); g.fillStyle(0xa8743c, 1); g.fillRect(x - 40, y - 55, 80, 8); for (const s of [-1, 1]) { g.fillStyle(0x3a3a40, 1); g.fillCircle(x + s * 30, y - 50, 3); }
  g.lineStyle(3, 0x8a8a94, 1); g.lineBetween(x - 11, y - 8, x - 17, y + 20); g.lineBetween(x + 11, y - 8, x + 17, y + 20); for (let i = 0; i < 4; i++) { g.lineStyle(4, 0x5a3a1c, 1); g.lineBetween(x - 17 - i, y - 3 + i * 7, x + 17 + i, y - 3 + i * 7); }
  g.lineStyle(1.5, 0x3a3a40, 1); g.lineBetween(x - 22, y - 43, x - 22, y - 34); g.fillStyle(0xffd27a, 0.2 + Math.sin(t * 7) * 0.05); g.fillCircle(x - 22, y - 28, 17); g.fillStyle(0xffe08a, 1); g.fillRect(x - 25, y - 34, 6, 10);
  if (powder) { drawKeg(g, x + 60, y + 4, 11, t, false); drawKeg(g, x + 76, y + 10, 10, t, false); } else for (let i = 0; i < 5; i++) { const q = (t * 0.35 + i / 5) % 1; g.fillStyle(0xe8f0f4, 0.35 * (1 - q)); g.fillCircle(x + Math.sin(i * 2 + t) * 14, y - 30 - q * 70, 8 + q * 14); }
}
