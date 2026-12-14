import Phaser from 'phaser';

/**
 * Economy's money bar, shared by the overhead `HealthBar` and the big top-of-screen HUD bar. Money
 * has no ceiling: the first $1M fills the bar in banknote green, and every further million is a
 * new colour laid over the last, with a pip counting the finished millions.
 */
export const MONEY_PER_LAYER = 1_000_000;
export const MONEY_LAYERS = [0x4fbf5a, 0xf2c53d, 0x8fe6ff, 0xc98cff, 0xff8a5a];
export const MONEY_LOW = 0xc8604a;
export const MONEY_FRAME = 0x0d2a14;

/** A money figure: $1.24M, $340k, $9,500. */
export function money(v: number): string {
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  if (a >= 1_000_000) return `${sign}$${(a / 1_000_000).toFixed(a >= 10_000_000 ? 1 : 2)}M`;
  if (a >= 10_000) return `${sign}$${Math.round(a / 1000)}k`;
  return `${sign}$${Math.round(a).toLocaleString('en-US')}`;
}

/** Which million layer the money is on, how full that layer is, and the colours to draw it in. */
export function moneyLayers(m: number): { layer: number; frac: number; color: number; under: number | null } {
  const v = Math.max(0, m);
  const layer = Math.floor(v / MONEY_PER_LAYER);
  const frac = (v - layer * MONEY_PER_LAYER) / MONEY_PER_LAYER;
  const color = layer === 0 && frac < 0.25 ? MONEY_LOW : MONEY_LAYERS[layer % MONEY_LAYERS.length];
  const under = layer > 0 ? MONEY_LAYERS[(layer - 1) % MONEY_LAYERS.length] : null;
  return { layer, frac, color, under };
}

/** The bill's ticks (one per $100k, the middle one full height) and a pip per finished million. */
export function drawMoneyMarks(g: Phaser.GameObjects.Graphics, bx: number, by: number, w: number, h: number, layer: number, pipR: number): void {
  g.fillStyle(MONEY_FRAME, 0.55);
  const short = Math.max(1, Math.round(h * 0.4));
  for (let i = 1; i < 10; i++) g.fillRect(bx + (w * i) / 10 - 0.5, by + (i === 5 ? 0 : short), 1, i === 5 ? h : h - short);
  for (let i = 0; i < Math.min(10, layer); i++) {
    g.fillStyle(MONEY_LAYERS[i % MONEY_LAYERS.length], 1);
    g.fillCircle(bx + pipR + 1 + i * (pipR * 2 + 1.5), by - pipR - 2, pipR);
  }
}
