import Phaser from 'phaser';
import { mulberry32 } from '../campaign/town/TownLayout';
import { drawBottle, drawCrate } from '../potions/PotionArt';
import type { CrateId } from '../potions/PotionSave';
import { drawIcon, mix } from '../ui';
import type { Bed, SeedId } from './HubGarden';
import { BED_AT, GARDEN, Pt } from './HubMap';

/** The garden in the Hub's lower right: its fence and beds, and every plant from a mound of soil to something worth picking. */

type G = Phaser.GameObjects.Graphics;
const SOIL = 0x5a3a26, WOOD = 0x8a6442, LEAF = 0x4fae58;
const dk = (c: number, t: number): number => mix(c, 0x000000, t);
const lt = (c: number, t: number): number => mix(c, 0xffffff, t);

/** Baked with the rest of the ground. */
export function drawGardenGround(g: G): void {
  const { l, t, r, b, gate } = GARDEN, rnd = mulberry32(611);
  g.fillStyle(0x3f7a50, 1); g.fillRoundedRect(l, t, r - l, b - t, 14);
  for (let x = l; x < r - 10; x += 44) { g.fillStyle(0xffffff, 0.035); g.fillRect(x, t, 22, b - t); }
  // Worn earth from the gate to the potting bench and along the rows.
  const path = (x: number, y: number, w: number, h: number): void => { g.fillStyle(0x8a7350, 0.55); g.fillEllipse(x, y, w, h); g.fillStyle(0xa58c64, 0.5); g.fillEllipse(x, y, w - 18, h - 12); };
  path(l + 80, gate, 220, 84);
  for (const y of new Set(BED_AT.map((p) => p.y))) path((l + r) / 2 + 60, y + 34, r - l - 150, 26);
  for (let i = 0; i < 70; i++) {
    const x = l + 14 + rnd() * (r - l - 28), y = t + 12 + rnd() * (b - t - 24);
    if (BED_AT.some((p) => Math.abs(p.x - x) < 52 && Math.abs(p.y - y) < 28)) continue;
    g.fillStyle([0xf2d3e4, 0xffe08a, 0xffffff][i % 3], 0.8); g.fillCircle(x, y, 1.8); g.fillStyle(LEAF, 0.7); g.fillEllipse(x + 3, y + 3, 5, 2);
  }
  for (const p of BED_AT) {
    g.fillStyle(0x000000, 0.22); g.fillRoundedRect(p.x - 43, p.y - 17, 88, 42, 7);
    g.fillStyle(dk(WOOD, 0.45), 1); g.fillRoundedRect(p.x - 43, p.y - 20, 86, 41, 6); g.fillStyle(WOOD, 1); g.fillRoundedRect(p.x - 43, p.y - 20, 86, 36, 6);
    g.fillStyle(dk(SOIL, 0.35), 1); g.fillRoundedRect(p.x - 38, p.y - 15, 76, 27, 4); g.fillStyle(SOIL, 1); g.fillRoundedRect(p.x - 38, p.y - 12, 76, 24, 4);
    for (let k = 0; k < 3; k++) { g.lineStyle(2, dk(SOIL, 0.25), 0.8); g.lineBetween(p.x - 34, p.y - 7 + k * 7, p.x + 34, p.y - 7 + k * 7); g.lineStyle(1, lt(SOIL, 0.18), 0.6); g.lineBetween(p.x - 34, p.y - 5 + k * 7, p.x + 34, p.y - 5 + k * 7); }
    for (let k = 0; k < 9; k++) { g.fillStyle(rnd() < 0.5 ? lt(SOIL, 0.2) : dk(SOIL, 0.3), 0.8); g.fillCircle(p.x - 34 + rnd() * 68, p.y - 9 + rnd() * 18, 1 + rnd()); }
  }
}

function post(g: G, x: number, y: number, h = 34): void {
  g.fillStyle(0x000000, 0.25); g.fillEllipse(x + 1, y + 1, 14, 5);
  g.fillStyle(dk(WOOD, 0.25), 1); g.fillRect(x - 4, y - h, 8, h); g.fillStyle(lt(WOOD, 0.15), 1); g.fillRect(x - 4, y - h, 3, h); g.fillTriangle(x - 4, y - h, x + 4, y - h, x, y - h - 6);
}

/** The fence, the gate's arch and the gardener's bench, each at the depth of its own foot. */
export function buildGardenProps(at: (y: number) => G): void {
  const { l, t, r, b, gate, half, bench } = GARDEN;
  for (const y of [t, b]) {
    const g = at(y);
    for (const dy of [-26, -13]) { g.fillStyle(dk(WOOD, 0.3), 1); g.fillRect(l, y + dy, r - l, 6); g.fillStyle(WOOD, 1); g.fillRect(l, y + dy, r - l, 4); }
    for (let x = l; x <= r; x += (r - l) / 15) post(g, x, y);
  }
  for (const x of [l, r]) for (let y = t + 19; y < b; y += 19) {
    if (x === l && Math.abs(y - gate) < half) continue;
    const g = at(y);
    g.fillStyle(dk(WOOD, 0.3), 1); g.fillRect(x - 2, y - 45, 4, 19 + 6); g.fillRect(x - 2, y - 32, 4, 19 + 6);
    post(g, x, y);
  }
  // An arch of roses over the gate.
  for (const side of [-1, 1]) post(at(gate + side * half), l, gate + side * half, 74);
  {
    const g = at(gate + half + 0.5), top = gate - half - 74, low = gate + half - 74;
    g.lineStyle(7, dk(WOOD, 0.25), 1); g.lineBetween(l, top, l, low); g.lineStyle(3, lt(WOOD, 0.15), 1); g.lineBetween(l - 1, top, l - 1, low);
    for (let i = 0; i < 15; i++) { const y = top + (i / 14) * (low - top), x = l + Math.sin(i * 2.3) * 6; g.fillStyle(i % 2 ? LEAF : dk(LEAF, 0.25), 1); g.fillEllipse(x, y, 15, 10); if (i % 3 === 0) { g.fillStyle(0xff7a9c, 1); g.fillCircle(x + 2, y - 2, 4.5); g.fillStyle(0xffc2d2, 1); g.fillCircle(x + 1, y - 3, 2); } }
  }
  // The potting bench: seed sacks, a stack of pots and a watering can.
  {
    const { x, y } = bench, g = at(y);
    g.fillStyle(0x000000, 0.28); g.fillEllipse(x, y + 1, 112, 14);
    g.fillStyle(dk(WOOD, 0.45), 1); for (const dx of [-46, 40]) g.fillRect(x + dx, y - 26, 6, 26);
    g.fillStyle(dk(WOOD, 0.2), 1); g.fillRect(x - 50, y - 30, 100, 7); g.fillStyle(lt(WOOD, 0.18), 1); g.fillRect(x - 50, y - 33, 100, 4); g.fillStyle(dk(WOOD, 0.35), 1); g.fillRect(x - 44, y - 11, 88, 4);
    ([[-36, 0xffc44d], [-17, 0xb07cff], [2, 0x43c463]] as const).forEach(([dx, c]) => {
      g.fillStyle(0xb99a6c, 1); g.fillRoundedRect(x + dx - 8, y - 51, 16, 19, 5); g.fillStyle(0xd8bd8c, 1); g.fillRoundedRect(x + dx - 8, y - 51, 6, 19, 4);
      g.fillStyle(dk(0xb99a6c, 0.45), 1); g.fillEllipse(x + dx, y - 50, 14, 6); g.fillStyle(c, 1); for (const q of [-3.5, 0, 3.5]) g.fillCircle(x + dx + q, y - 51 - (q ? 0 : 2), 2.4); g.fillCircle(x + dx, y - 41, 3.4);
    });
    const c = 0x6fa8c8, wx = x + 32, wy = y - 33;
    g.lineStyle(3, dk(c, 0.3), 1); g.strokeCircle(wx + 9, wy - 9, 7); g.lineBetween(wx - 8, wy - 4, wx - 20, wy - 15);
    g.fillStyle(c, 1); g.fillRoundedRect(wx - 10, wy - 17, 19, 17, 3); g.fillStyle(lt(c, 0.35), 1); g.fillRect(wx - 8, wy - 15, 4, 13); g.fillStyle(dk(c, 0.3), 1); g.fillEllipse(wx - 20, wy - 16, 9, 5);
    for (const [dx, s] of [[-24, 1], [-8, 0.8], [20, 0.9]] as const) { g.fillStyle(0xb8603c, 1); g.fillPoints([V(x + dx - 7 * s, y - 14 * s), V(x + dx + 7 * s, y - 14 * s), V(x + dx + 5 * s, y), V(x + dx - 5 * s, y)], true, true); g.fillStyle(0xd07a50, 1); g.fillRect(x + dx - 8 * s, y - 16 * s, 16 * s, 4 * s); }
  }
}
const V = (x: number, y: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x, y);

function leaf(g: G, x: number, y: number, len: number, a: number, c: number): void {
  const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len, nx = -Math.sin(a) * len * 0.28, ny = Math.cos(a) * len * 0.28, mx = x + (ex - x) * 0.45, my = y + (ey - y) * 0.45;
  g.fillStyle(dk(c, 0.2), 1); g.fillTriangle(x, y, mx + nx, my + ny, ex, ey); g.fillStyle(lt(c, 0.12), 1); g.fillTriangle(x, y, mx - nx, my - ny, ex, ey);
  g.lineStyle(1, dk(c, 0.45), 0.7); g.lineBetween(x, y, ex, ey);
}

/** A carved pumpkin with a candle in it. */
function drawLantern(g: G, x: number, y: number, r: number): void {
  const c = 0xf07a1a;
  g.fillStyle(0xff9a2a, 0.2); g.fillCircle(x, y, r * 1.45);
  g.fillStyle(dk(c, 0.5), 1); g.fillEllipse(x, y + r * 0.08, r * 2.2, r * 1.72);
  for (const [w, t] of [[2.08, 0.25], [1.5, 0.08], [0.8, -0.12]] as const) { g.fillStyle(t < 0 ? lt(c, -t) : dk(c, t), 1); g.fillEllipse(x, y + r * 0.04, r * w, r * 1.6); }
  g.lineStyle(Math.max(2, r * 0.18), 0x5a7a34, 1); g.lineBetween(x, y - r * 0.7, x + r * 0.16, y - r * 1.08);
  g.fillStyle(0xffe07a, 1);
  for (const s of [-1, 1]) g.fillTriangle(x + s * r * 0.64, y - r * 0.02, x + s * r * 0.16, y - r * 0.02, x + s * r * 0.42, y - r * 0.44);
  g.fillPoints([V(x - r * 0.7, y + r * 0.16), V(x - r * 0.34, y + r * 0.3), V(x - r * 0.2, y + r * 0.18), V(x, y + r * 0.34), V(x + r * 0.2, y + r * 0.18), V(x + r * 0.34, y + r * 0.3), V(x + r * 0.7, y + r * 0.16), V(x + r * 0.36, y + r * 0.6), V(x, y + r * 0.68), V(x - r * 0.36, y + r * 0.6)], true, true);
}

const BAUBLES = [0xe23a44, 0xffd24a, 0x4aa8ff, 0xff7ac0];
/** A Christmas tree standing on `y`, `h` tall. `k` is how far it has been dressed: baubles first, then the star and presents. */
function drawTree(g: G, x: number, y: number, h: number, k: number): void {
  const c = 0x2f8f4e, tw = h * 0.1;
  g.fillStyle(dk(WOOD, 0.35), 1); g.fillRect(x - tw / 2, y - h * 0.2, tw, h * 0.2);
  for (let i = 0; i < 3; i++) {
    const low = y - h * (0.13 + i * 0.24), top = low - h * 0.42, w = h * (0.36 - i * 0.085);
    g.fillStyle(dk(c, 0.42), 1); g.fillTriangle(x - w, low + h * 0.03, x + w, low + h * 0.03, x, top);
    g.fillStyle(c, 1); g.fillTriangle(x - w, low, x + w * 0.86, low, x, top); g.fillStyle(lt(c, 0.2), 1); g.fillTriangle(x - w, low, x - w * 0.25, low, x, top);
    if (k > 0) { g.lineStyle(Math.max(1, h * 0.022), 0xffe9a8, 0.9); g.lineBetween(x - w * 0.7, low - h * 0.08, x + w * 0.62, low - h * 0.03); }
  }
  const spots = [[-0.24, 0.17], [0.05, 0.2], [0.25, 0.16], [-0.12, 0.33], [0.15, 0.4], [-0.15, 0.45], [0.04, 0.55], [-0.05, 0.68]], n = Math.round(k * spots.length);
  spots.slice(0, n).forEach(([dx, dy], i) => { const bx = x + dx * h, by = y - dy * h, r = h * 0.037; g.fillStyle(BAUBLES[i % 4], 1); g.fillCircle(bx, by, r); g.fillStyle(0xffffff, 0.8); g.fillCircle(bx - r * 0.3, by - r * 0.3, r * 0.32); });
  if (k < 1) return;
  const sy = y - h * 1.03, r = h * 0.11;
  g.fillStyle(0xffe07a, 0.3); g.fillCircle(x, sy, r * 2); g.fillStyle(0xffd83a, 1);
  g.fillPoints(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; return V(x + Math.cos(a) * q, sy + Math.sin(a) * q); }), true, true);
  for (const [dx, w, col, rib] of [[-0.32, 0.2, 0xd8343e, 0xffe07a], [0.3, 0.17, 0x3a7ad8, 0xffffff], [0.1, 0.14, 0xf0c23a, 0xd8343e]] as const) { const q = w * h, px = x + dx * h; g.fillStyle(dk(col, 0.35), 1); g.fillRect(px - q / 2, y - q * 0.75, q, q * 0.85); g.fillStyle(col, 1); g.fillRect(px - q / 2, y - q * 0.75, q * 0.9, q * 0.75); g.fillStyle(rib, 1); g.fillRect(px - q * 0.09, y - q * 0.75, q * 0.18, q * 0.8); g.fillCircle(px - q * 0.14, y - q * 0.82, q * 0.13); g.fillCircle(px + q * 0.14, y - q * 0.82, q * 0.13); }
}

/** Bees about a plant they have pollinated. */
export function drawBees(g: G, x: number, y: number, s: number): void {
  for (let i = 0; i < 3; i++) {
    const a = s * (1.5 + i * 0.3) + i * 2.1, bx = x + Math.cos(a) * (24 + i * 5), by = y + Math.sin(a * 1.7) * 13 - i * 5, d = Math.sin(a) > 0 ? -1 : 1, up = Math.sin(s * 40 + i) * 1.5;
    g.fillStyle(0xffffff, 0.75); g.fillEllipse(bx - d, by - 4 + up * 0.4, 4, 6 + up); g.fillEllipse(bx + d * 1.5, by - 4 - up * 0.4, 4, 6 - up);
    g.fillStyle(0x2a1c10, 1); g.fillEllipse(bx, by, 9.5, 7); g.fillStyle(0xffc93a, 1); g.fillEllipse(bx + d * 0.4, by, 8, 5.8);
    g.fillStyle(0x2a1c10, 1); g.fillRect(bx - d * 2.2 - 0.8, by - 2.6, 1.7, 5.2); g.fillRect(bx + d * 0.6 - 0.8, by - 2.8, 1.6, 5.6); g.fillCircle(bx + d * 3, by - 0.8, 0.9);
  }
}

/** What a seed bears, `r` across from its middle. `got` picks the crate or the bottle. */
export function drawFruit(g: G, id: SeedId, got: string, x: number, y: number, r: number): void {
  if (id === 'dark') { drawLantern(g, x, y, r * 0.95); return; }
  if (id === 'jolly') { drawTree(g, x, y + r, r * 1.95, 1); return; }
  if (id === 'golden') {
    const top = got.split(' ')[0];
    g.fillStyle(0xffe14a, 0.22); g.fillCircle(x, y, r * 1.55); g.fillStyle(0xfff3b0, 0.25); g.fillCircle(x, y, r * 1.15);
    if (top === 'divine') drawIcon(g, 'nucleus', x, y, r, 0xffe9b0); else drawCrate(g, top as CrateId, x, y + r * 0.7, r * 1.9);
    return;
  }
  if (id === 'shard') { for (const s of [-1, 1]) drawIcon(g, 'shard', x + s * r * 0.72, y + r * 0.35, r * 0.55, 0xe09a2a); drawIcon(g, 'shard', x, y, r, 0xffc44d); }
  else if (id === 'nucleus') { g.fillStyle(0xb07cff, 0.2); g.fillCircle(x, y, r * 1.4); drawIcon(g, 'nucleus', x, y, r, 0xc79cff); }
  else if (id === 'crate') drawCrate(g, got as CrateId, x, y + r * 0.7, r * 2);
  else drawBottle(g, got, x, y, r);
}

/** A plant with its foot at (0, 0), so it can lean about its root. */
export function drawPlant(g: G, bed: Bed): void {
  const { k, got } = bed, id = bed.seed.id, ripe = bed.left === 0, c = bed.seed.color;
  g.clear();
  g.fillStyle(dk(SOIL, 0.3), 1); g.fillEllipse(0, 2, 34, 12); g.fillStyle(lt(SOIL, 0.12), 1); g.fillEllipse(0, 0, 28, 9);
  if (k < 0.06) { g.fillStyle(c, 1); g.fillEllipse(0, -3, 7, 9); g.fillStyle(0xffffff, 0.5); g.fillEllipse(-1.5, -5, 2, 3); return; }
  const green = id === 'golden' ? mix(LEAF, 0xf0c02a, 0.75) : id === 'dark' ? 0x5a4470 : mix(LEAF, c, 0.16);
  if (id === 'jolly') { drawTree(g, 0, 1, 14 + k * 50, ripe ? 1 : Math.max(0, (k - 0.5) * 1.8)); return; }
  if (k < 0.25) { const h = 5 + k * 40; g.lineStyle(3, dk(green, 0.2), 1); g.lineBetween(0, 0, 0, -h); leaf(g, 0, -h, 9 + k * 14, -0.5, green); leaf(g, 0, -h, 9 + k * 14, -2.64, green); return; }
  const h = 12 + k * 34, fruit = Math.max(0, (k - 0.55) / 0.45);
  if (id === 'crate' || id === 'dark') {
    // It sprawls like a pumpkin, and what it bears swells where the vine is rooted.
    const rind = id === 'dark' ? 0xf07a1a : c;
    for (const s of [-1, 1]) for (let i = 1; i <= 2 + Math.round(k * 2); i++) { const x = s * i * 8.5, y = Math.sin(i * 1.7) * 4 - 2; g.lineStyle(3, dk(green, 0.25), 1); g.lineBetween(x - s * 8.5, Math.sin((i - 1) * 1.7) * 4 - 2, x, y); leaf(g, x, y, 11, -Math.PI / 2 + s * (0.5 + (i % 2) * 0.5), green); }
    if (ripe) drawFruit(g, id, got, 0, -15, 18);
    else if (fruit > 0) { const w = 10 + fruit * 22; g.fillStyle(dk(rind, 0.35), 1); g.fillEllipse(0, -w * 0.4, w * 1.15, w * 0.95); for (const q of [0.95, 0.55, 0.2]) { g.fillStyle(mix(dk(rind, 0.2), lt(rind, 0.12), 1 - q), 1); g.fillEllipse(0, -w * 0.42, w * q, w * 0.86); } g.fillStyle(green, 1); g.fillRect(-1.5, -w * 0.95, 3, 6); }
    else leaf(g, 0, -2, 16, -Math.PI / 2, green);
    return;
  }
  if (id === 'potion') { g.fillStyle(dk(WOOD, 0.2), 1); g.fillRect(-15, -h - 10, 3, h + 10); g.fillStyle(WOOD, 1); g.fillRect(-15, -h - 10, 27, 3); }
  const top = id === 'potion' ? { x: 6, y: -h - 7 } : { x: 0, y: -h };
  // The stem, with a bend in it.
  const bend = id === 'potion' ? -9 : 4, pts: Pt[] = Array.from({ length: 9 }, (_, i) => { const q = i / 8; return { x: top.x * q * q + Math.sin(q * Math.PI) * bend, y: top.y * q }; });
  for (const [w, col] of [[4.5, dk(green, 0.4)], [2.5, lt(green, 0.1)]] as const) { g.lineStyle(w, col, 1); for (let i = 1; i < 9; i++) g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y); }
  const pairs = 1 + Math.floor(k * 3);
  for (let i = 0; i < pairs; i++) { const p = pts[1 + Math.floor((i / pairs) * 6)], len = 15 - i * 2; leaf(g, p.x, p.y, len, -0.45 - i * 0.12, green); leaf(g, p.x, p.y, len, -2.69 + i * 0.12, green); }
  if (ripe) {
    if (id === 'potion') { g.lineStyle(2, dk(green, 0.3), 1); g.lineBetween(top.x, top.y, top.x, top.y + 6); drawFruit(g, id, got, top.x, top.y + 20, 15); return; }
    for (let i = 0; i < 6; i++) leaf(g, top.x, top.y + 2, 15, -Math.PI / 2 + (i - 2.5) * 0.55, lt(green, 0.1));
    drawFruit(g, id, got, top.x, top.y - 9, 13);
  } else if (fruit > 0) {
    const s = 4 + fruit * 8, y = id === 'potion' ? top.y + 5 + s : top.y - s * 0.5;
    g.fillStyle(dk(c, 0.3), 1); g.fillEllipse(top.x, y, s * 1.5, s * 2); g.fillStyle(c, 1); g.fillEllipse(top.x - s * 0.15, y, s * 1.05, s * 1.7); g.fillStyle(0xffffff, 0.35); g.fillEllipse(top.x - s * 0.3, y - s * 0.35, s * 0.35, s * 0.6);
    leaf(g, top.x, y + s, s * 1.3, -0.9, green); leaf(g, top.x, y + s, s * 1.3, -2.24, green);
  }
}

/** A bed nobody has cleared: weeds, a stump and stones. */
export function drawWeeds(g: G, i: number): void {
  const r = mulberry32(70 + i);
  g.clear();
  for (let k = 0; k < 4; k++) { const x = -30 + r() * 60, y = -6 + r() * 14, s = 5 + r() * 6; g.fillStyle(0x4d4a5c, 1); g.fillEllipse(x, y + 2, s * 2, s * 1.2); g.fillStyle(0x7a758c, 1); g.fillEllipse(x, y, s * 1.9, s); }
  for (let k = 0; k < 11; k++) { const x = -34 + r() * 68, y = -8 + r() * 18, h = 8 + r() * 11; g.lineStyle(2, k % 2 ? 0x5d7a3a : 0x748a44, 1); for (const q of [-4, 0, 4]) g.lineBetween(x, y, x + q, y - h + Math.abs(q)); }
}
