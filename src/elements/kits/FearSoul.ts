import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { BodySection } from '../../entities/BodySection';

/**
 * Banshee Wail: a soul torn out of its body. It is a second place to hit them, at half damage, and a blow that lands on
 * both at once hurts more (`both`). When the time is up the body snaps back to it.
 */
export const SOUL_MS = 7000;
export const SOUL_TAKES = 0.5;
/** The two halves of one blow land inside this. */
const SAME_MS = 130;
const BOTH_CD_MS = 350;

export class FearSoul {
  readonly body: BodySection;
  readonly until: number;
  struckAt = -1e9;
  private bodyHit = { at: -1e9, dmg: 0 }; private soulHit = { at: -1e9, dmg: 0 }; private bothAt = -1e9; private busy = false; private inSoul = false;
  private readonly onBody = (amount: number): void => { if (this.busy || this.inSoul || !(amount > 0)) return; this.bodyHit = { at: this.now, dmg: amount }; this.check(); };

  constructor(private readonly scene: Phaser.Scene, readonly owner: Fighter, public x: number, public y: number, private readonly pay: (soul: FearSoul, dmg: number) => void, ms = SOUL_MS) {
    this.until = scene.time.now + ms;
    const r = (owner.body as Phaser.Physics.Arcade.Body | null)?.radius || 20, soul = this;
    this.body = new (class extends BodySection {
      /** The owner is hurt inside this call: that is the soul's half of the blow, not the body's. */
      takeDamage(amount: number, opts?: Parameters<BodySection['takeDamage']>[1]): void { soul.inSoul = true; try { super.takeDamage(amount, opts); } finally { soul.inSoul = false; } }
    })(scene, owner, SOUL_TAKES, r);
    this.body.onStruck = (n) => { if (this.busy) return; this.struckAt = this.now; this.soulHit = { at: this.now, dmg: n }; this.check(); };
    this.body.place(x, y); owner.on('damaged', this.onBody);
  }
  private get now(): number { return this.scene.time.now; }
  private check(): void {
    if (Math.abs(this.bodyHit.at - this.soulHit.at) > SAME_MS || this.now - this.bothAt < BOTH_CD_MS) return;
    this.bothAt = this.now; const dmg = this.bodyHit.dmg; this.bodyHit = { at: -1e9, dmg: 0 }; this.soulHit = { at: -1e9, dmg: 0 };
    // After the blow has finished with them, never inside it.
    this.scene.time.delayedCall(0, () => { if (!this.owner.active || this.owner.hp <= 0) return; this.busy = true; try { this.pay(this, dmg); } finally { this.busy = false; } });
  }
  tick(): void { this.body.place(this.x, this.y); }
  destroy(): void { this.owner.off('damaged', this.onBody); if (this.body.active) this.body.destroy(); }
}
