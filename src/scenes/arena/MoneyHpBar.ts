import Phaser from 'phaser';
import type { ArenaScene } from '../ArenaScene';
import type { PlayerHpGauge } from '../../ui/CombatHud';
import { MONEY_PER_LAYER, drawMoneyMarks, money, moneyLayers } from '../../ui/MoneyBar';

interface Parts {
  fill: Phaser.GameObjects.Rectangle;
  /** The clotted-HP rectangle, borrowed as the finished million showing past the current fill. */
  under: Phaser.GameObjects.Rectangle;
  shield: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
  marks: Phaser.GameObjects.Graphics;
  gauge?: PlayerHpGauge;
  w: number;
  h: number;
}

const CLOT_COLOR = 0x770011;
const CLOT_ALPHA = 0.95;

/**
 * Economy: the big top-of-screen health bar as a money bar. Returns true when it drew the bar;
 * false when the player is no longer money-bodied (the marks are hidden and the borrowed
 * rectangle given back, and the normal bar draws as usual).
 */
export function updateMoneyHpBar(arena: ArenaScene, p: Parts): boolean {
  const pl = arena.player;
  if (!pl || pl.moneyPerHp <= 0) {
    p.marks.clear().setVisible(false);
    p.under.setFillStyle(CLOT_COLOR, CLOT_ALPHA);
    return false;
  }
  const m = Math.max(0, pl.hp) * pl.moneyPerHp;
  const { layer, frac, color, under } = moneyLayers(m);
  p.fill.setSize(p.w * frac, p.h).setFillStyle(color, 1);
  p.under.x = p.fill.x + p.w * frac;
  p.under.setSize(under === null ? 0 : p.w * (1 - frac), p.h).setFillStyle(under ?? CLOT_COLOR, 0.6);
  p.shield.setSize(0, p.h);
  p.gauge?.update(arena.time.now, Math.min(1, m / MONEY_PER_LAYER), 0, 0, color);

  const g = p.marks.clear().setVisible(true);
  const bx = p.fill.x, by = p.fill.y - p.h / 2;
  g.fillStyle(0xffffff, 0.22);
  g.fillRect(bx, by, p.w * frac, Math.max(2, p.h * 0.18));
  drawMoneyMarks(g, bx, by, p.w, p.h, layer, 3);

  const sh = pl.shieldHp > 0 ? `  +${money(pl.shieldHp * pl.moneyPerHp)} 🛡` : '';
  const ch = pl.shieldCharges > 0 ? `  ✦${pl.shieldCharges}` : '';
  p.text.setText(`${money(m)}${sh}${ch}`);
  return true;
}
