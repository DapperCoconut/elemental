import Phaser from 'phaser';
import type { ArenaScene } from '../ArenaScene';
import type { PlayerHpGauge } from '../../ui/CombatHud';

interface Parts {
  fill: Phaser.GameObjects.Rectangle;
  under: Phaser.GameObjects.Rectangle;
  shield: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
  /** A Graphics over the fill, for the rainbow. */
  marks: Phaser.GameObjects.Graphics;
  gauge?: PlayerHpGauge;
  w: number;
  h: number;
}

/**
 * Sugar (Undying): the big top-of-screen health bar as the rainbow RUSH bar. Returns true when it
 * drew the bar; false when the player is not in RUSH (the rainbow is cleared and the normal bar
 * draws as usual).
 */
export function updateRushHpBar(arena: ArenaScene, p: Parts): boolean {
  const pl = arena.player;
  if (!pl || !pl.rushBar) {
    p.marks.clear().setVisible(false);
    return false;
  }
  const maxHp = Math.max(1, pl.maxHp);
  const hp = Math.max(0, pl.hp);
  const frac = Math.min(1, hp / maxHp);
  const w = p.w * frac;
  // The plain fill sits under the rainbow at full alpha so the gauge's own art still frames it.
  p.fill.setSize(w, p.h).setFillStyle(0xff4f7a, 1);
  p.under.setSize(0, p.h);
  const shieldRatio = pl.shieldHp > 0 ? Math.min(pl.shieldHp / maxHp, 1 - frac) : 0;
  p.shield.x = p.fill.x + w;
  p.shield.setSize(p.w * shieldRatio, p.h);
  const hue = (Date.now() / 1400) % 1;
  const lead = Phaser.Display.Color.HSVToRGB(hue, 0.8, 1) as Phaser.Types.Display.ColorObject;
  p.gauge?.update(arena.time.now, frac, 0, shieldRatio, Phaser.Display.Color.GetColor(lead.r, lead.g, lead.b));

  const g = p.marks.clear().setVisible(true);
  const bx = p.fill.x, by = p.fill.y - p.h / 2;
  const step = 3;
  for (let sx = 0; sx < w; sx += step) {
    const c = Phaser.Display.Color.HSVToRGB(((sx / p.w) * 0.9 + hue) % 1, 0.78, 1) as Phaser.Types.Display.ColorObject;
    g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
    g.fillRect(bx + sx, by, Math.min(step, w - sx), p.h);
  }
  g.fillStyle(0xffffff, 0.28);
  g.fillRect(bx, by, w, Math.max(2, p.h * 0.18));

  const sh = pl.shieldHp > 0 ? `  +${Math.ceil(pl.shieldHp)} 🛡` : '';
  p.text.setText(`RUSH ${Math.ceil(hp)} / ${Math.ceil(maxHp)}${sh}`);
  return true;
}
