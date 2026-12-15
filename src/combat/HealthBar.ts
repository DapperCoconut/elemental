import Phaser from 'phaser';
import { MONEY_FRAME, drawMoneyMarks, moneyLayers } from '../ui/MoneyBar';

export class HealthBar {
  private graphics: Phaser.GameObjects.Graphics;
  private maxHp: number;
  private readonly barW = 52;
  private readonly barH = 7;
  private readonly offsetY = -38;
  private readonly chargeBarH = 4;
  public visible = true;

  constructor(scene: Phaser.Scene, maxHp: number) {
    this.graphics = scene.add.graphics();
    this.maxHp = maxHp;
    this.graphics.setDepth(10);
  }

  update(x: number, y: number, hp: number, shieldHp = 0, chargeRatio = 0, clottedHp = 0, weakHp = 0, chargeColor = 0xffdd00, sapHp = 0, goldHp = 0, temperedHp = 0, moneyPerHp = 0, rush = false, frailHp = 0): void {
    this.graphics.clear();
    if (!this.visible) return;
    if (moneyPerHp > 0) { this.drawMoney(x, y, hp * moneyPerHp, shieldHp, chargeRatio, chargeColor); return; }
    if (rush) { this.drawRush(x, y, hp, shieldHp); return; }

    const bx = x - this.barW / 2;
    const by = y + this.offsetY;

    // Charge bar (yellow by default, above HP bar; color overridable e.g. Rubber Bazooka overcharge)
    if (chargeRatio > 0) {
      const cby = by - this.chargeBarH - 2;
      this.graphics.fillStyle(0x111111, 0.85);
      this.graphics.fillRect(bx - 1, cby - 1, this.barW + 2, this.chargeBarH + 2);
      this.graphics.fillStyle(chargeColor, 1);
      this.graphics.fillRect(bx, cby, this.barW * Math.min(1, chargeRatio), this.chargeBarH);
    }

    // Background
    this.graphics.fillStyle(0x111111, 0.85);
    this.graphics.fillRect(bx - 1, by - 1, this.barW + 2, this.barH + 2);

    // Sap HP (Wood) is health of its own, so it gets its own stretch of the bar rather than
    // lying over the top of it: when health + sap runs past max health the whole bar rescales
    // to hold both, and nothing is ever hidden.
    const safeHp = Math.max(0, hp);
    const span = Math.max(this.maxHp, safeHp + clottedHp + sapHp + goldHp + temperedHp);

    // HP fill — coloured by real health against max health, whatever the bar's scale.
    const hpFrac = safeHp / this.maxHp;
    const ratio = safeHp / span;
    const color = hpFrac > 0.5 ? 0x22dd55 : hpFrac > 0.25 ? 0xffcc00 : 0xff3300;
    this.graphics.fillStyle(color, 1);
    this.graphics.fillRect(bx, by, this.barW * ratio, this.barH);

    let fillEnd = ratio;

    // Frail health (Atom's Muscle Tear): the last stretch of real health, turned blood red — it
    // takes extra damage. Drawn over the end of the health fill, not after it.
    if (frailHp > 0 && safeHp > 0) {
      const fr = Math.min(frailHp, safeHp) / span;
      const fx = bx + this.barW * (ratio - fr);
      this.graphics.fillStyle(0x8a0010, 1);
      this.graphics.fillRect(fx, by, this.barW * fr, this.barH);
      this.graphics.fillStyle(0xd8283c, 0.9);
      this.graphics.fillRect(fx, by, this.barW * fr, 2);
      this.graphics.fillStyle(0x3a0006, 1);
      this.graphics.fillRect(fx, by, 1, this.barH);
    }

    // Clotted HP (dark red — Metal R+ Blood Clottage). Part of your health, not
    // a bonus: drawn right after normal HP, turning that slice of the bar dark red.
    if (clottedHp > 0) {
      const clottedRatio = Math.min(clottedHp / span, 1 - fillEnd);
      this.graphics.fillStyle(0x770011, 1);
      this.graphics.fillRect(bx + this.barW * fillEnd, by, this.barW * clottedRatio, this.barH);
      fillEnd += clottedRatio;
    }

    // Sap HP (amber): solid like health, with a lit top edge and a notch where it begins.
    if (sapHp > 0) {
      const sapRatio = Math.min(sapHp / span, 1 - fillEnd);
      const sx = bx + this.barW * fillEnd;
      const sw = this.barW * sapRatio;
      this.graphics.fillStyle(0xd98a1c, 1);
      this.graphics.fillRect(sx, by, sw, this.barH);
      this.graphics.fillStyle(0xffe08a, 0.85);
      this.graphics.fillRect(sx, by, sw, 2);
      if (fillEnd > 0) {
        this.graphics.fillStyle(0x5a3206, 1);
        this.graphics.fillRect(sx, by, 1, this.barH);
      }
      fillEnd += sapRatio;
    }

    // Gold health (Gold's Rebirth): bullion — a bright bar with a hot top edge and ingot seams.
    if (goldHp > 0) {
      const goldRatio = Math.min(goldHp / span, 1 - fillEnd);
      const gx = bx + this.barW * fillEnd;
      const gw = this.barW * goldRatio;
      this.graphics.fillStyle(0xf0c33c, 1);
      this.graphics.fillRect(gx, by, gw, this.barH);
      this.graphics.fillStyle(0xfffbe6, 0.9);
      this.graphics.fillRect(gx, by, gw, 2);
      this.graphics.fillStyle(0xa8791e, 1);
      this.graphics.fillRect(gx, by + this.barH - 1.5, gw, 1.5);
      for (let sx = gx + (fillEnd > 0 ? 0 : 6); sx < gx + gw - 0.5; sx += 6) this.graphics.fillRect(sx, by, 1, this.barH);
      fillEnd += goldRatio;
    }

    // Tempered health (Glass's Temper): hardened glass — a pale teal pane with a bright bevel,
    // a darker lower lip and diagonal glints across it.
    if (temperedHp > 0) {
      const tRatio = Math.min(temperedHp / span, 1 - fillEnd);
      const tx = bx + this.barW * fillEnd;
      const tw = this.barW * tRatio;
      this.graphics.fillStyle(0x7fd8d0, 1);
      this.graphics.fillRect(tx, by, tw, this.barH);
      this.graphics.fillStyle(0xeafffb, 0.95);
      this.graphics.fillRect(tx, by, tw, 1.5);
      this.graphics.fillStyle(0x2e8a86, 1);
      this.graphics.fillRect(tx, by + this.barH - 1.5, tw, 1.5);
      this.graphics.lineStyle(1, 0xffffff, 0.75);
      for (let gx = tx + 3; gx < tx + tw - 1; gx += 7) this.graphics.lineBetween(gx, by + this.barH - 1.5, Math.min(tx + tw, gx + 3), by + 1.5);
      if (fillEnd > 0) {
        this.graphics.fillStyle(0x1f5e5a, 1);
        this.graphics.fillRect(tx, by, 1, this.barH);
      }
      fillEnd += tRatio;
    }

    // Shield fill (blue) — bonus HP beyond your health total.
    if (shieldHp > 0) {
      const shieldRatio = Math.min(shieldHp / span, 1 - fillEnd);
      this.graphics.fillStyle(0x4488ff, 0.85);
      this.graphics.fillRect(bx + this.barW * fillEnd, by, this.barW * shieldRatio, this.barH);
      fillEnd += shieldRatio;
    }

    // Weak HP fill (gray) — bonus HP like shield, but decays over time.
    if (weakHp > 0) {
      const weakRatio = Math.min(weakHp / span, 1 - fillEnd);
      this.graphics.fillStyle(0x999999, 0.85);
      this.graphics.fillRect(bx + this.barW * fillEnd, by, this.barW * weakRatio, this.barH);
      fillEnd += weakRatio;
    }
  }

  /** Economy's money bar (see `ui/MoneyBar`): a green banknote, a new colour per further million. */
  private drawMoney(x: number, y: number, money: number, shieldHp: number, chargeRatio: number, chargeColor: number): void {
    const g = this.graphics;
    const bx = x - this.barW / 2;
    const by = y + this.offsetY;
    if (chargeRatio > 0) {
      const cby = by - this.chargeBarH - 2;
      g.fillStyle(0x111111, 0.85);
      g.fillRect(bx - 1, cby - 1, this.barW + 2, this.chargeBarH + 2);
      g.fillStyle(chargeColor, 1);
      g.fillRect(bx, cby, this.barW * Math.min(1, chargeRatio), this.chargeBarH);
    }
    const { layer, frac, color, under } = moneyLayers(money);
    // The note: a dark green frame, the finished million underneath, the current one on top.
    g.fillStyle(MONEY_FRAME, 0.95);
    g.fillRect(bx - 1.5, by - 1.5, this.barW + 3, this.barH + 3);
    if (under !== null) {
      g.fillStyle(under, 0.55);
      g.fillRect(bx, by, this.barW, this.barH);
    }
    g.fillStyle(color, 1);
    g.fillRect(bx, by, this.barW * frac, this.barH);
    g.fillStyle(0xffffff, 0.3);
    g.fillRect(bx, by, this.barW * frac, 1.5);
    drawMoneyMarks(g, bx, by, this.barW, this.barH, layer, 1.8);
    // Shield: a blue line along the bottom of the note.
    if (shieldHp > 0) {
      g.fillStyle(0x4488ff, 0.9);
      g.fillRect(bx, by + this.barH - 1.5, Math.min(this.barW, this.barW * (shieldHp / this.maxHp)), 1.5);
    }
  }

  /** Sugar's RUSH bar: health as a scrolling rainbow. */
  private drawRush(x: number, y: number, hp: number, shieldHp: number): void {
    const g = this.graphics;
    const bx = x - this.barW / 2;
    const by = y + this.offsetY;
    g.fillStyle(0x1a0006, 0.9);
    g.fillRect(bx - 1.5, by - 1.5, this.barW + 3, this.barH + 3);
    const frac = Phaser.Math.Clamp(hp / Math.max(1, this.maxHp), 0, 1);
    const w = this.barW * frac;
    const phase = Date.now() / 900;
    const step = 2;
    for (let sx = 0; sx < w; sx += step) {
      const hue = ((sx / this.barW) * 0.85 + phase) % 1;
      const c = Phaser.Display.Color.HSVToRGB(hue, 0.8, 1) as Phaser.Types.Display.ColorObject;
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
      g.fillRect(bx + sx, by, Math.min(step, w - sx), this.barH);
    }
    g.fillStyle(0xffffff, 0.35);
    g.fillRect(bx, by, w, 1.5);
    if (shieldHp > 0) {
      g.fillStyle(0x4488ff, 0.9);
      g.fillRect(bx, by + this.barH - 1.5, Math.min(this.barW, this.barW * (shieldHp / this.maxHp)), 1.5);
    }
  }

  /** Draw nothing this frame (the body is out of the arena), without turning the bar off. */
  blank(): void { this.graphics.clear(); }

  setMaxHp(newMax: number): void {
    this.maxHp = newMax;
  }

  hide(): void {
    this.graphics.clear();
    this.visible = false;
  }

  destroy(): void {
    this.graphics.destroy();
  }
}
