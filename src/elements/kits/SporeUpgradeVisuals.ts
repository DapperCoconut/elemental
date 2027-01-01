import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { MushroomLook, SP, SporeColorFn, drawMushroom } from './SporeVisuals';

/** Art for Spore's upgrades: the red smog and blast, the corpses Consumption eats, and what it has banked. */

const RED: Record<number, number> = {
  [SP.spore]: 0xff4a4a, [SP.sporeLit]: 0xffc0b0, [SP.sporeDeep]: 0x8a1420, [SP.capA]: 0xa01c2c, [SP.capB]: 0xd0303c,
};

const mix = (a: number, b: number, k: number): number => {
  const ch = (s: number): number => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/** The same palette turned red by `k` 0…1 (Spore Piercer's blast, Spore Break's smog). */
export function reddened(col: SporeColorFn, k: number): SporeColorFn {
  if (k <= 0.01) return col;
  return (c) => (RED[c] === undefined ? col(c) : mix(col(c), RED[c], Math.min(1, k)));
}

export type RemainsKind = 'drone' | 'foe' | 'friend';

/** A body Consumption can eat: a toppled drone, or somebody who fell, already sprouting. */
export function drawRemains(
  g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, kind: RemainsKind, look: MushroomLook, t: number, alpha: number,
  size = 1,
): void {
  g.fillStyle(col(SP.shadow), 0.35 * alpha);
  g.fillEllipse(x, y + 6 * size, 34 * size, 11 * size);
  if (kind === 'drone') {
    // On its back: a wilted cap with the six legs curled in over it.
    g.fillStyle(col(SP.capDeep), alpha);
    g.fillEllipse(x, y, 22 * size, 15 * size);
    g.fillStyle(col(SP.capA), alpha);
    g.fillEllipse(x, y + 1.5 * size, 19 * size, 10 * size);
    g.lineStyle(1.6 * size, col(SP.fleshDeep), alpha);
    for (let i = 0; i < 6; i++) {
      const lx = x + (i - 2.5) * 3.2 * size;
      const tip = x + (i - 2.5) * 1.4 * size;
      g.lineBetween(lx, y - 2 * size, lx + (lx - x) * 0.25, y - 9 * size);
      g.lineBetween(lx + (lx - x) * 0.25, y - 9 * size, tip, y - 12 * size);
    }
  } else {
    const c = kind === 'friend' ? SP.stemB : SP.flesh;
    g.fillStyle(col(SP.fleshDeep), alpha);
    g.fillEllipse(x, y, 32 * size, 20 * size);
    g.fillStyle(col(c), alpha);
    g.fillEllipse(x - size, y - size, 28 * size, 16 * size);
    // Closed eyes, and two small mushrooms coming up through it.
    g.lineStyle(1.6 * size, col(SP.ink), alpha);
    g.lineBetween(x + 4 * size, y - 1 * size, x + 8 * size, y - 1 * size);
    g.lineBetween(x + 10 * size, y - 1 * size, x + 13 * size, y - 1 * size);
    drawMushroom(g, col, x - 8 * size, y - 5 * size, look, alpha, 0, 0.42 * size);
    drawMushroom(g, col, x - 1 * size, y - 7 * size, look, alpha, 0, 0.32 * size);
  }
  g.lineStyle(1.4, col(SP.heal), (0.4 + 0.25 * Math.sin(t * 4)) * alpha);
  g.strokeEllipse(x, y + 3 * size, 42 * size, 22 * size);
}

/** Health drawn out of the body on the warrior's back, and how much of it is left. */
export function drawConsume(g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, t: number, left: number): void {
  for (let i = 0; i < 4; i++) {
    const k = (t * 0.9 + i / 4) % 1;
    g.fillStyle(col(SP.healLit), 0.85 * (1 - k));
    g.fillCircle(x + Math.sin(i * 2.3 + t) * 12 * (1 - k), y - 10 + k * 22, 1.8);
  }
  g.lineStyle(2.4, col(SP.shadow), 0.45);
  g.beginPath(); g.arc(x, y, 31, 0, TAU); g.strokePath();
  g.lineStyle(2, col(SP.heal), 0.85);
  g.beginPath(); g.arc(x, y, 31, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.01, left)); g.strokePath();
}

/** Owner's eyes only: how full the drone's larder is. */
export function drawBank(g: Phaser.GameObjects.Graphics, col: SporeColorFn, x: number, y: number, k: number): void {
  if (k <= 0) return;
  g.lineStyle(2.4, col(SP.gold), 0.75);
  g.beginPath(); g.arc(x, y - 6, 20, Math.PI / 2, Math.PI / 2 + TAU * Math.min(1, k)); g.strokePath();
}
