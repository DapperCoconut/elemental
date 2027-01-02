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
import { drawMat, drawToolIcon } from '../../skills/MatArt';
import { tool } from '../../skills/Skills';
import { getPlant, type PlantDef } from './Goods';

/** Everything the courts' trades put on the ground, and the little pictures of what comes out of them. */

type G = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;

// ── Small pictures ─────────────────────────────────────────────────────

export const drawGood = (g: G, d: { id: string }, x: number, y: number, r: number, t = 0): void => drawMat(g, d.id, x, y, r, t);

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
  const good = k === 'good' || k === 'keep' || k === 'stone', plant = k === 'seed' && getPlant(a), fish = k === 'fish' && getFish(a), rod = k === 'rod' && getRod(a);
  if (good) drawMat(g, k === 'stone' ? `stone-${a}` : a, x, y, r); else if (plant) drawSeed(g, plant, x, y, r); else if (fish) drawFish(g, fish, x, y, r); else if (rod) drawRod(g, rod, x, y, r);
  else if (k === 'crate') drawCrate(g, a as CrateId, x, y + r * 0.7, r * 1.8);
  else if (parseBottle(token)) drawBottle(g, token, x, y, r);
  else if (k === 'tool') drawToolIcon(g, a, x, y, r, tool(a) + 1);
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
