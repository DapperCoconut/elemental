import Phaser from 'phaser';
import { mulberry32 } from '../campaign/town/TownLayout';
import { mix } from '../ui';
import { DUNGEON_FLOOR, floorGems, GEMS } from './HubMine';

/** The mine's look: each floor's ground, its crystals and rocks, and the ways between floors. */

type G = Phaser.GameObjects.Graphics;
const V = (x: number, y: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x, y);

interface Skin { ground: number; dark: number; light: number; rock: number; veins: number }
const SKINS: Record<number, Skin> = {
  1: { ground: 0x231d38, dark: 0x1b162d, light: 0x2c2546, rock: 0x3f3858, veins: 0 },
  2: { ground: 0x16303a, dark: 0x10242d, light: 0x1f424b, rock: 0x2f5058, veins: 0x3fe0c8 },
  3: { ground: 0x33191c, dark: 0x260f14, light: 0x472423, rock: 0x553034, veins: 0xff6a2c },
  4: { ground: 0x1d1030, dark: 0x130822, light: 0x2e1a49, rock: 0x3d2560, veins: 0xb45cff },
  [DUNGEON_FLOOR]: { ground: 0x24222e, dark: 0x191822, light: 0x35323f, rock: 0x4a4656, veins: 0xffb04a },
};

/** A floor's ground and walls, baked. */
export function paintMine(scene: Phaser.Scene, W: number, H: number, floor: number): Phaser.GameObjects.RenderTexture {
  const g = scene.make.graphics({}, false), r = mulberry32(76 + floor), s = SKINS[floor];
  g.fillStyle(mix(s.dark, 0x000000, 0.55), 1); g.fillRect(0, 0, W, H);
  g.fillStyle(s.ground, 1); g.fillRoundedRect(28, 28, W - 56, H - 56, floor === DUNGEON_FLOOR ? 8 : 50);
  if (floor === DUNGEON_FLOOR) flagstones(g, W, H, r, s);
  else for (let i = 0; i < 150; i++) { g.fillStyle(r() < 0.5 ? s.light : s.dark, 0.5); g.fillEllipse(40 + r() * (W - 80), 40 + r() * (H - 80), 40 + r() * 130, 16 + r() * 46); }
  const crack = (w: number, c: number, a: number): void => { let x = r() * W, y = r() * H; g.lineStyle(w, c, a); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 34; g.lineTo(x, y); } g.strokePath(); };
  for (let i = 0; i < 46; i++) crack(1.5, mix(s.dark, 0x000000, 0.4), 0.7);
  if (s.veins && floor !== DUNGEON_FLOOR) for (let i = 0; i < 13; i++) crack(2.4, s.veins, 0.2);
  if (floor === 4) sigil(g, W / 2, 330, s.veins);
  // Light lying round each gem.
  const gems = floorGems(floor).map((i) => GEMS[i]).filter((d) => d.kind !== 'rock');
  for (const d of gems) for (let k = 6; k > 0; k--) { g.fillStyle(d.color, 0.028); g.fillEllipse(d.x, d.y + d.r * 0.6, d.r * k * 1.35, d.r * k * 0.86); }
  if (floor === DUNGEON_FLOOR) brickWalls(g, W, H, r, s);
  else {
    // Rock walls all the way round, with small crystals growing out of them.
    const lump = (x: number, y: number, q: number): void => {
      g.fillStyle(mix(s.dark, 0x000000, 0.3), 1); g.fillEllipse(x + 2, y + q * 0.24, q * 1.5, q * 1.1); g.fillStyle(r() < 0.5 ? s.rock : mix(s.rock, 0xffffff, 0.05), 1); g.fillEllipse(x, y, q * 1.4, q); g.fillStyle(0xffffff, 0.07); g.fillEllipse(x - q * 0.18, y - q * 0.2, q * 0.8, q * 0.4);
    };
    for (let x = 0; x < W + 30; x += 32) { lump(x, 8 + r() * 16, 38 + r() * 22); lump(x, H - 8 - r() * 12, 38 + r() * 20); }
    for (let y = 0; y < H + 30; y += 30) { lump(8 + r() * 14, y, 36 + r() * 20); lump(W - 8 - r() * 14, y, 36 + r() * 20); }
    for (let i = 0; i < 40; i++) {
      const side = i % 4, x = side < 2 ? 40 + r() * (W - 80) : side === 2 ? 30 + r() * 14 : W - 30 - r() * 14, y = side === 0 ? 34 + r() * 14 : side === 1 ? H - 30 - r() * 10 : 40 + r() * (H - 80), c = gems[i % gems.length].color, h = 9 + r() * 15;
      g.fillStyle(mix(c, 0x120a28, 0.3), 1); g.fillTriangle(x - 4, y, x + 5, y, x + 2, y - h); g.fillStyle(mix(c, 0xffffff, 0.35), 1); g.fillTriangle(x - 4, y, x + 1, y, x + 2, y - h);
    }
  }
  const rt = scene.add.renderTexture(0, 0, W, H).setOrigin(0, 0).setDepth(-100);
  rt.draw(g);
  g.destroy();
  return rt;
}

function flagstones(g: G, W: number, H: number, r: () => number, s: Skin): void {
  for (let y = 34, row = 0; y < H - 34; y += 44, row++) for (let x = 34 - (row % 2) * 32; x < W - 34; x += 64) {
    const l = Math.max(34, x), w = Math.min(W - 34, x + 62) - l;
    if (w < 6) continue;
    g.fillStyle(mix(r() < 0.5 ? s.ground : s.light, s.dark, r() * 0.7), 1); g.fillRoundedRect(l, y, w, 42, 3); g.fillStyle(0xffffff, 0.035); g.fillRect(l + 2, y + 1, Math.max(0, w - 4), 2);
  }
  g.lineStyle(3, s.veins, 0.12); g.strokeCircle(W / 2, 300, 132); g.strokeCircle(W / 2, 300, 118);
}

function brickWalls(g: G, W: number, H: number, r: () => number, s: Skin): void {
  const brick = (x: number, y: number, w: number, h: number): void => { g.fillStyle(mix(s.rock, 0x000000, 0.5), 1); g.fillRect(x, y, w, h); g.fillStyle(mix(s.rock, r() < 0.5 ? 0xffffff : 0x000000, r() * 0.14), 1); g.fillRoundedRect(x + 1.5, y + 1.5, w - 3, h - 3, 2); };
  for (let row = 0; row < 2; row++) for (let x = -(row % 2) * 22; x < W; x += 44) { brick(x, row * 16, 44, 16); brick(x, H - 32 + row * 16, 44, 16); }
  for (let y = 32; y < H - 32; y += 26) for (const x of [0, W - 32]) brick(x, y, 32, 26);
  for (const [x, y] of [[170, 40], [370, 40], [590, 40], [790, 40]]) {
    for (let k = 4; k > 0; k--) { g.fillStyle(s.veins, 0.05); g.fillEllipse(x, y + 14, k * 46, k * 30); }
    g.fillStyle(0x2a2018, 1); g.fillRect(x - 3, y - 6, 6, 18); g.fillStyle(0xff7a2c, 1); g.fillTriangle(x - 7, y - 5, x + 7, y - 5, x, y - 25); g.fillStyle(0xffdf8a, 1); g.fillTriangle(x - 4, y - 5, x + 4, y - 5, x, y - 17);
  }
}

/** Something was kept here. */
function sigil(g: G, x: number, y: number, c: number): void {
  g.lineStyle(3, c, 0.2); g.strokeEllipse(x, y, 520, 300); g.strokeEllipse(x, y, 484, 278);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, px = x + Math.cos(a) * 251, py = y + Math.sin(a) * 144; g.lineStyle(2.4, c, 0.3); g.lineBetween(px, py - 8, px, py + 8); g.lineBetween(px, py - 8, px + (i % 2 ? 7 : -7), py); if (i % 3) g.lineBetween(px, py + 8, px + (i % 2 ? -6 : 6), py + 1); }
}

// ── What stands on it ──────────────────────────────────────────────────

/** A cluster of standing crystal: one great facet-cut shard and its lesser neighbours, cracking as it is worked. */
export function drawGem(g: G, x: number, y: number, r: number, c: number, left: number, seed: number, time: number, o: { ornate?: boolean; alive?: boolean } = {}): void {
  const rng = mulberry32(seed * 91 + 7), pulse = 0.5 + 0.5 * Math.sin(time / 700 + seed);
  if (!o.alive) { g.fillStyle(0x000000, 0.4); g.fillEllipse(x, y + r * 0.86, r * 2.5, r * 0.7); }
  for (let k = 3; k > 0; k--) { g.fillStyle(c, 0.05 + pulse * 0.02); g.fillCircle(x, y, r * (1 + k * 0.28)); }
  const shard = (bx: number, by: number, w: number, h: number, lean: number): void => {
    const tx = bx + lean, sh = by - h * 0.66;
    const L = V(bx - w, by), Lu = V(bx - w * 1.08 + lean * 0.66, sh), T = V(tx, by - h), Ru = V(bx + w * 1.08 + lean * 0.66, sh), R = V(bx + w, by), ml = V(bx - w * 0.28, by + w * 0.32), mlu = V(bx - w * 0.3 + lean * 0.66, sh + w * 0.42);
    g.fillStyle(mix(c, 0xffffff, 0.34), 1); g.fillPoints([L, Lu, mlu, ml], true, true);
    g.fillStyle(mix(c, 0x120a28, 0.26), 1); g.fillPoints([ml, mlu, Ru, R], true, true);
    g.fillStyle(mix(c, 0xffffff, 0.62), 1); g.fillPoints([Lu, T, mlu], true, true);
    g.fillStyle(c, 1); g.fillPoints([mlu, T, Ru], true, true);
    g.lineStyle(1.6, mix(c, 0xffffff, 0.75), 0.7); g.beginPath(); g.moveTo(Lu.x, Lu.y); g.lineTo(mlu.x, mlu.y); g.lineTo(Ru.x, Ru.y); g.moveTo(mlu.x, mlu.y); g.lineTo(T.x, T.y); g.moveTo(mlu.x, mlu.y); g.lineTo(ml.x, ml.y); g.strokePath();
    g.lineStyle(2, mix(c, 0x080414, 0.72), 0.9); g.strokePoints([L, Lu, T, Ru, R, ml], true, true);
    if (!o.ornate) return;
    // Bound in gold: a collar round each shard's shoulder, and a cap on its point.
    g.lineStyle(Math.max(2, w * 0.14), 0xd9a441, 1); g.beginPath(); g.moveTo(Lu.x, Lu.y); g.lineTo(mlu.x, mlu.y); g.lineTo(Ru.x, Ru.y); g.strokePath();
    g.fillStyle(0xffe08a, 1); g.fillTriangle(tx - w * 0.2, by - h * 0.9, tx + w * 0.2, by - h * 0.9, tx, by - h * 1.05); g.fillCircle(mlu.x, mlu.y, w * 0.13);
  };
  const b = y + r * 0.72;
  shard(x - r * 0.72, b - 3, r * 0.24, r * 1.05, -r * 0.3); shard(x + r * 0.74, b - 2, r * 0.26, r * 1.2, r * 0.32);
  shard(x, b, r * 0.5, r * 1.9, r * 0.05);
  shard(x - r * 0.42, b + 6, r * 0.2, r * 0.72, -r * 0.12); shard(x + r * 0.46, b + 7, r * 0.18, r * 0.6, r * 0.12);
  const cracks = Math.floor((1 - left) * 9);
  for (let i = 0; i < cracks; i++) {
    let px = x + (rng() - 0.5) * r * 0.5, py = y + r * 0.5 - rng() * r * 1.3;
    g.lineStyle(2, 0x0c0618, 0.85); g.beginPath(); g.moveTo(px, py);
    for (let k = 0; k < 4; k++) { px += (rng() - 0.5) * r * 0.34; py += (rng() - 0.35) * r * 0.26; g.lineTo(px, py); }
    g.strokePath();
  }
  const tw = (time / 1500 + seed * 0.37) % 1, sx = x - r * 0.2, sy = y - r * 0.7;
  if (tw < 0.25) { const q = Math.sin(tw * 4 * Math.PI) * 8; g.lineStyle(2, 0xffffff, 0.9); g.lineBetween(sx - q, sy, sx + q, sy); g.lineBetween(sx, sy - q, sx, sy + q); }
}

/** Plain stone, a few lumps of it. */
export function drawRock(g: G, x: number, y: number, r: number, left: number, seed: number, c: number): void {
  const rng = mulberry32(seed * 57 + 3);
  g.fillStyle(0x000000, 0.4); g.fillEllipse(x, y + r * 0.6, r * 2.5, r * 0.8);
  for (const [dx, dy, q] of [[-0.62, 0.26, 0.6], [0.66, 0.3, 0.54], [0, 0, 1]]) {
    const n = 8, at = (k: number, up = 0): Phaser.Math.Vector2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + seed, w = 0.86 + ((i * 37 + seed * 13) % 10) * 0.022; return V(x + dx * r + Math.cos(a) * r * q * w * k, y + dy * r - up + Math.sin(a) * r * q * 0.8 * w * k); });
    g.fillStyle(mix(c, 0x0c0a14, 0.55), 1); g.fillPoints(at(1.06), true, true); g.fillStyle(c, 1); g.fillPoints(at(0.94, r * 0.06), true, true); g.fillStyle(mix(c, 0xffffff, 0.2), 1); g.fillPoints(at(0.58, r * 0.24 * q), true, true);
  }
  for (let i = 0; i < Math.floor((1 - left) * 7); i++) { let px = x + (rng() - 0.5) * r, py = y - r * 0.5 + rng() * r * 0.5; g.lineStyle(2, 0x100c18, 0.9); g.beginPath(); g.moveTo(px, py); for (let k = 0; k < 3; k++) { px += (rng() - 0.5) * r * 0.6; py += rng() * r * 0.34; g.lineTo(px, py); } g.strokePath(); }
}

export function drawStump(g: G, x: number, y: number, r: number, c: number, k: number): void {
  for (let q = 0; q < 5; q++) { const px = x + (q - 2) * r * 0.34, h = (4 + k * r * 0.5) * (1 - Math.abs(q - 2) * 0.2); g.fillStyle(mix(c, 0x1a1430, 0.55 - k * 0.3), 1); g.fillTriangle(px - 5, y + r * 0.5, px + 5, y + r * 0.5, px + (q - 2) * 2, y + r * 0.5 - h); }
}

// ── The ways between ───────────────────────────────────────────────────

export type PadKind = 'up' | 'down' | 'trap' | 'chest';

/** A ladder up, a shaft down, a trapdoor or the chest. `fill`: how far through being used it is; `open`: the chest's lid. */
export function drawPad(g: G, kind: PadKind, x: number, y: number, fill: number, time: number, open = 0): void {
  if (kind === 'chest') { drawChest(g, x, y, open, time); }
  else if (kind === 'up') {
    for (let k = 3; k > 0; k--) { g.fillStyle(0xfff0c0, 0.05); g.fillEllipse(x, y + 6, k * 34, k * 16); }
    g.fillStyle(0xfff0c0, 0.09); g.fillPoints([V(x - 13, y - 86), V(x + 13, y - 86), V(x + 30, y + 10), V(x - 30, y + 10)], true, true);
    for (const s of [-1, 1]) { g.fillStyle(0x4a3322, 1); g.fillRect(x + s * 13 - 3, y - 74, 6, 84); g.fillStyle(0x9a7048, 1); g.fillRect(x + s * 13 - 3, y - 74, 2.5, 84); }
    for (let i = 0; i < 6; i++) { g.fillStyle(0x3a2617, 1); g.fillRect(x - 13, y - 66 + i * 13, 26, 5); g.fillStyle(0xb08256, 1); g.fillRect(x - 13, y - 66 + i * 13, 26, 3); }
  } else if (kind === 'down') {
    g.fillStyle(0x000000, 0.4); g.fillEllipse(x, y + 5, 82, 42); g.fillStyle(0x6a6078, 1); g.fillEllipse(x, y, 74, 36); g.fillStyle(0x3a3348, 1); g.fillEllipse(x, y + 1, 64, 29); g.fillStyle(0x07050d, 1); g.fillEllipse(x, y + 3, 56, 24);
    g.fillStyle(0x7a5638, 1); g.fillRect(x - 13, y - 24, 4, 34); g.fillRect(x + 9, y - 24, 4, 34); for (let i = 0; i < 4; i++) g.fillRect(x - 13, y - 18 + i * 8, 26, 3);
  } else {
    const p = 0.5 + 0.5 * Math.sin(time / 240);
    for (let k = 3; k > 0; k--) { g.fillStyle(0xffb04a, 0.05 + p * 0.03); g.fillEllipse(x, y, 44 + k * 22, 28 + k * 14); }
    g.fillStyle(0x1a1210, 1); g.fillRoundedRect(x - 33, y - 23, 66, 48, 5); g.fillStyle(0x6b4a2f, 1); g.fillRoundedRect(x - 29, y - 19, 58, 40, 3);
    g.lineStyle(1.6, 0x3a2617, 1); for (let i = 1; i < 5; i++) g.lineBetween(x - 29 + i * 11.6, y - 19, x - 29 + i * 11.6, y + 21);
    g.fillStyle(0x4d4858, 1); g.fillRect(x - 29, y - 13, 58, 5); g.fillRect(x - 29, y + 10, 58, 5); g.lineStyle(3, 0xffc873, 1); g.strokeCircle(x, y + 1, 7);
  }
  if (fill > 0) { const ry = kind === 'chest' ? y + 52 : y + 2; g.lineStyle(6, 0x0c0a18, 0.8); g.strokeCircle(x, ry, 40); g.lineStyle(4, 0xffe2a0, 1); g.beginPath(); g.arc(x, ry, 40, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, fill)); g.strokePath(); }
}

function drawChest(g: G, x: number, y: number, open: number, time: number): void {
  const w = 128, h = 58, l = x - w / 2, GOLD = 0xe0a83c, WOOD = 0x5b2f6e, p = 0.5 + 0.5 * Math.sin(time / 400);
  for (let k = 4; k > 0; k--) { g.fillStyle(0xffd27a, 0.035 + open * 0.04); g.fillEllipse(x, y + 18, 110 + k * 40, 50 + k * 22); }
  g.fillStyle(0x000000, 0.45); g.fillEllipse(x, y + 38, w + 34, 30);
  // Lid: swings back and up as it opens.
  const ly = y - 20 - open * 30, lh = 34 - open * 12;
  if (open > 0) { g.fillStyle(0x140a1c, 1); g.fillRoundedRect(l + 4, y - 34, w - 8, 34, 6); g.fillStyle(0xfff0b8, open * (0.65 + p * 0.2)); g.fillEllipse(x, y - 16, w - 22, 26); for (let i = -2; i <= 2; i++) { g.fillStyle(0xffe9a8, open * 0.12); g.fillTriangle(x + i * 14 - 7, y - 16, x + i * 14 + 7, y - 16, x + i * 38, y - 150); } }
  g.fillStyle(mix(WOOD, 0, 0.35), 1); g.fillRoundedRect(l - 3, ly - lh, w + 6, lh + 6, { tl: 18, tr: 18, bl: 2, br: 2 }); g.fillStyle(WOOD, 1); g.fillRoundedRect(l, ly - lh + 3, w, lh, { tl: 16, tr: 16, bl: 1, br: 1 }); g.fillStyle(mix(WOOD, 0xffffff, 0.2), 1); g.fillRoundedRect(l + 10, ly - lh + 6, w - 20, 7, 4);
  for (const bx of [l + 14, x - 7, l + w - 28]) { g.fillStyle(GOLD, 1); g.fillRect(bx, ly - lh + 2, 14, lh + 3); g.fillStyle(0xffe08a, 1); g.fillRect(bx, ly - lh + 2, 4, lh + 3); }
  g.fillStyle(mix(WOOD, 0, 0.4), 1); g.fillRoundedRect(l - 2, y - 18, w + 4, h, 5); g.fillStyle(WOOD, 1); g.fillRoundedRect(l, y - 16, w, h - 5, 4); g.fillStyle(mix(WOOD, 0, 0.2), 1); g.fillRect(l, y + 10, w, 3);
  g.fillStyle(GOLD, 1); g.fillRect(l - 2, y - 18, w + 4, 7); g.fillRect(l - 2, y + 33, w + 4, 7);
  for (const bx of [l + 14, l + w - 28]) { g.fillStyle(GOLD, 1); g.fillRect(bx, y - 16, 14, h - 5); g.fillStyle(0xffe08a, 1); g.fillRect(bx, y - 16, 4, h - 5); g.fillStyle(0xb45cff, 1); g.fillCircle(bx + 7, y + 12, 5); }
  g.fillStyle(0x3a2608, 1); g.fillRoundedRect(x - 14, y - 22, 28, 30, 5); g.fillStyle(0xffe08a, 1); g.fillRoundedRect(x - 12, y - 20, 24, 26, 4); g.fillStyle(0x3a2608, 1); g.fillCircle(x, y - 10, 4); g.fillTriangle(x - 3, y - 9, x + 3, y - 9, x, y + 1);
}
