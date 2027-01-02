import Phaser from 'phaser';
import { saveKey } from '../data/Cheats';

/** The crack on the title screen. A file of its own: the title is the first download, and nothing else of the mountain may be in it. */
/** Deterministic per-seed randomness so a crack keeps its shape between frames and visits. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The crack in the world, anchored at (x, y) and growing up-and-right.
 * `size` is its reach in px (0 draws nothing); the title screen feeds it the
 * save's endgame progress. Branches thin as they split, and a faint glow of
 * `color` bleeds out of every segment — the world's light showing through.
 */
export function drawCrack(
  g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, color: number,
): void {
  if (size <= 0) return;
  const rand = seeded(77041);

  const drawBranch = (
    bx: number, by: number, angle: number, len: number, width: number, depth: number,
  ): void => {
    let px = bx;
    let py = by;
    let a = angle;
    const steps = Math.max(3, Math.round(len / 9));
    const step = len / steps;
    for (let i = 0; i < steps; i++) {
      a += (rand() - 0.5) * 0.9;
      const nx = px + Math.cos(a) * step;
      const ny = py + Math.sin(a) * step;
      const w = Math.max(0.6, width * (1 - i / steps));
      // Glow first, then the bright fissure line over it.
      g.lineStyle(w * 3.2, color, 0.10);
      g.lineBetween(px, py, nx, ny);
      g.lineStyle(w, Phaser.Display.Color.IntegerToColor(color).clone().brighten(30).color, 0.9);
      g.lineBetween(px, py, nx, ny);
      // Occasionally throw a thinner branch off the main run.
      if (depth > 0 && i > 0 && rand() < 0.3) {
        drawBranch(nx, ny, a + (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.6),
          len * 0.38, width * 0.55, depth - 1);
      }
      px = nx;
      py = ny;
    }
  };

  // Main fissure runs up-right out of the corner; a shorter one splits low.
  drawBranch(x, y, -Math.PI / 3.1, size, Math.min(3.4, 1 + size / 28), 2);
  drawBranch(x, y, -Math.PI / 8, size * 0.55, Math.min(2.4, 0.8 + size / 40), 1);
  // The hairline halo at the anchor — glass about to give.
  g.lineStyle(1, color, 0.35);
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (rand() - 0.5) * 2.4;
    g.lineBetween(x, y, x + Math.cos(a) * (6 + rand() * 8), y + Math.sin(a) * (6 + rand() * 8));
  }
}

export const CRACK_PINK = 0xe65a92;
/** How the climb stands, read straight from its save (`Run.ts` would bring the roster's helpers with it). */
export function kiriProgress(): { begun: boolean; won: boolean } {
  try { const r = JSON.parse(localStorage.getItem(saveKey('elemental_mountain')) ?? 'null') as { team?: unknown[]; wins?: number } | null; return { begun: r?.team?.length === 5, won: (r?.wins ?? 0) > 0 }; } catch { return { begun: false, won: false }; }
}
