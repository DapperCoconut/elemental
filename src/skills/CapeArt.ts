import type Phaser from 'phaser';
import { dim, lit } from '../isles/art/IsleArt';
import { drawMat, drawToolIcon } from './MatArt';
import { type SkillId, skillDef } from './Skills';

/** A cape, as it hangs. `null`: not won yet. `sway` moves the hem; on a fighter it is drawn behind the body. */
export function drawCape(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, who: SkillId | 'master' | null, sway = 0): void {
  const c = who === null ? 0x3a3644 : who === 'master' ? 0x2a2440 : skillDef(who).color, trim = who === null ? 0x5a5666 : who === 'master' ? 0xffd24a : lit(c, 0.55), s = sway * r * 0.16;
  const body = (k: number): { x: number; y: number }[] => [{ x: x - r * 0.42 * k, y: y - r * 0.8 * k }, { x: x + r * 0.42 * k, y: y - r * 0.8 * k }, { x: x + r * 0.84 * k + s, y: y + r * 0.72 * k }, { x: x + r * 0.42 * k + s, y: y + r * 0.9 * k }, { x: x + s, y: y + r * 0.74 * k }, { x: x - r * 0.42 * k + s, y: y + r * 0.9 * k }, { x: x - r * 0.84 * k + s, y: y + r * 0.72 * k }];
  g.fillStyle(0x0e0a12, 1); g.fillPoints(body(1.1), true); g.fillStyle(trim, 1); g.fillPoints(body(1), true); g.fillStyle(c, 1); g.fillPoints(body(0.86), true);
  g.fillStyle(dim(c, 0.3), 0.8); g.fillTriangle(x - r * 0.1, y - r * 0.6, x - r * 0.3 + s, y + r * 0.64, x - r * 0.12 + s, y + r * 0.6); g.fillTriangle(x + r * 0.16, y - r * 0.6, x + r * 0.34 + s, y + r * 0.6, x + r * 0.5 + s, y + r * 0.64);
  g.fillStyle(trim, 1); g.fillRoundedRect(x - r * 0.46, y - r * 0.9, r * 0.92, r * 0.2, r * 0.08);
  if (who === null || r < 9) return;
  const mark = ({ mining: 'pickaxe', fishing: 'reel', gardening: 'trowel', seafaring: 'winch' } as Record<string, string>)[who];
  if (mark) drawToolIcon(g, mark, x + s * 0.4, y, r * 0.32, 5); else drawMat(g, who === 'master' ? 'prismpetal' : 'stone-xp', x + s * 0.4, y, r * 0.34);
}
