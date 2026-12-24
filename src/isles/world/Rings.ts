import type Phaser from 'phaser';

/** The circles drawn under things worth walking to, in the isles and the Hub alike. */
export const RING = { fight: 0xff4a3a, ship: 0x4ae07a, quest: 0xffd23a, angler: 0x3a9aff } as const;

/** A flat ring on the ground around someone's feet, breathing, with four ticks going round it. */
export function drawRing(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, t: number): void {
  const p = 0.5 + 0.5 * Math.sin(t * 2.6), w = r * 2, h = r * 0.95;
  g.fillStyle(color, 0.12 + 0.06 * p); g.fillEllipse(x, y, w * 1.08, h * 1.08);
  g.lineStyle(5, 0x000000, 0.28); g.strokeEllipse(x, y + 1, w, h);
  g.lineStyle(2.5, color, 0.7 + 0.3 * p); g.strokeEllipse(x, y, w, h);
  g.lineStyle(1.2, 0xffffff, 0.25 + 0.2 * p); g.strokeEllipse(x, y, w * 0.86, h * 0.86);
  for (let i = 0; i < 4; i++) { const a = t * 0.8 + i * Math.PI / 2; g.fillStyle(0xffffff, 0.75); g.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * h / 2, 2); }
}
