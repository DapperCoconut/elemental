import type { Fighter } from '../../entities/Fighter';
import { Brew, EMPTY_BREW, TOXIC_DRAIN } from '../../potions/PotionDefs';

/**
 * The half of a potion that is not a plain number. The numbers (`Brew.effect`) go to the wearer's `CharmsKit`; this
 * runs the heal at 50 HP, the slow drain of being intoxicated, and knows whether a death can still be refused.
 */
export class PotionsKit {
  private brew: Brew = EMPTY_BREW;
  private healed = false;
  private bank = 0;
  /** Divine Respite works once a fight. */
  revived = false;

  constructor(private api: { readonly wearer: Fighter; over(): boolean }) {}

  reset(b: Brew): void {
    this.brew = b;
    this.healed = false;
    this.revived = false;
    this.bank = 0;
  }

  get dashMult(): number { return 1 + this.brew.dash / 100; }
  get live(): Brew { return this.brew; }

  update(dt: number): void {
    const f = this.api.wearer;
    if (!f?.active || f.hp <= 0 || this.api.over()) return;
    if (this.brew.healAt50 && !this.healed && f.hp <= 50) {
      this.healed = true;
      f.heal(this.brew.healAt50);
    }
    if (!this.brew.drunkBy) return;
    this.bank += this.brew.drunkBy * TOXIC_DRAIN * dt / 1000;
    // It wears you down; it never lands the last blow.
    if (this.bank >= 1) { const n = Math.floor(this.bank); this.bank -= n; if (f.hp > n + 1) f.applySelfDamage(n); }
  }
}
