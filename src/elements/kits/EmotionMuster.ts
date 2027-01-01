import Phaser from 'phaser';
import { EMO, EmotionColorFn, PLAYER_SIDE_COLOR, TroopKind, drawTroop } from './EmotionVisuals';
import { drawCredit } from './EmotionUpgradeVisuals';

/**
 * Emotion's Q+, Rule Elantia!: the muster roll. While the grand standard is up, a row of five cards
 * sits above the ability tray and credits buy who answers it.
 */

/** Cheapest to dearest, the order the cards stand in. */
export const MUSTER_COST: Record<TroopKind, number> = { knight: 1, archer: 2, paladin: 3, barbarian: 4, mage: 5 };
export const MUSTER_KINDS: TroopKind[] = ['knight', 'archer', 'paladin', 'barbarian', 'mage'];
export const MUSTER_CREDITS = 12;
const NAMES: Record<TroopKind, string> = { knight: 'Knight', archer: 'Archer', paladin: 'Paladin', barbarian: 'Barbarian', mage: 'Mage' };
/** Drawn to fit a card, not to the battlefield's scale. */
const PORTRAIT: Record<TroopKind, number> = { knight: 1.15, archer: 1.25, paladin: 0.85, barbarian: 0.8, mage: 1.05 };

export const creditsLeft = (picks: TroopKind[]): number => MUSTER_CREDITS - picks.reduce((n, k) => n + MUSTER_COST[k], 0);

const CARD_W = 88, CARD_H = 92, GAP = 8;

interface Card { kind: TroopKind; root: Phaser.GameObjects.Container; back: Phaser.GameObjects.Graphics; art: Phaser.GameObjects.Graphics; count: Phaser.GameObjects.Text; hit: Phaser.GameObjects.Zone; hover: boolean; bump: number }

export class MusterRoll {
  private cards: Card[] = [];
  private purse: Phaser.GameObjects.Graphics;
  private keys: Phaser.Input.Keyboard.Key[] = [];
  private t = 0;
  private readonly cy: number;

  constructor(private scene: Phaser.Scene, private tint: EmotionColorFn, private picks: TroopKind[], private onChange: (ok: boolean) => void) {
    const W = scene.scale.width;
    this.cy = scene.scale.height - 62 - CARD_H / 2;
    this.purse = scene.add.graphics().setDepth(41).setScrollFactor(0);
    const total = MUSTER_KINDS.length * CARD_W + (MUSTER_KINDS.length - 1) * GAP;
    MUSTER_KINDS.forEach((kind, i) => this.build(kind, i, W / 2 - total / 2 + CARD_W / 2 + i * (CARD_W + GAP)));
    const kb = scene.input.keyboard;
    if (kb) this.keys = MUSTER_KINDS.map((_, i) => kb.addKey(49 + i));
  }

  private build(kind: TroopKind, i: number, x: number): void {
    const { scene, cy } = this;
    const back = scene.add.graphics(), art = scene.add.graphics();
    const label = scene.add.text(0, CARD_H / 2 - 27, NAMES[kind], { fontSize: '12px', fontFamily: 'Arial', fontStyle: 'bold', color: '#f2e8d0' }).setOrigin(0.5);
    const key = scene.add.text(-CARD_W / 2 + 7, -CARD_H / 2 + 5, `${i + 1}`, { fontSize: '11px', fontFamily: 'Arial', fontStyle: 'bold', color: '#c9b98a' });
    const count = scene.add.text(CARD_W / 2 - 7, -CARD_H / 2 + 4, '', { fontSize: '15px', fontFamily: 'Arial Black', color: '#ffe24a', stroke: '#1a1206', strokeThickness: 3 }).setOrigin(1, 0);
    const root = scene.add.container(x, cy, [back, art, label, key, count]).setDepth(41).setScrollFactor(0, 0, true);
    const hit = scene.add.zone(x, cy, CARD_W, CARD_H).setDepth(42).setScrollFactor(0).setInteractive({ useHandCursor: true });
    const card: Card = { kind, root, back, art, count, hit, hover: false, bump: 0 };
    hit.on('pointerover', () => { card.hover = true; });
    hit.on('pointerout', () => { card.hover = false; });
    hit.on('pointerdown', (p: Phaser.Input.Pointer) => { card.hover = true; if (p.rightButtonDown()) this.drop(kind); else this.add(kind); });
    this.cards.push(card);
  }

  /** The cursor is on a card: a press there buys, and never picks up a soldier behind it. */
  get hovered(): boolean { return this.cards.some((c) => c.hover); }

  add(kind: TroopKind): void {
    const ok = MUSTER_COST[kind] <= creditsLeft(this.picks);
    if (ok) this.picks.push(kind);
    const c = this.cards.find((o) => o.kind === kind);
    if (c) c.bump = ok ? 1 : -1;
    this.onChange(ok);
  }

  drop(kind: TroopKind): void {
    const i = this.picks.lastIndexOf(kind);
    if (i >= 0) this.picks.splice(i, 1);
    this.onChange(i >= 0);
  }

  update(delta: number): void {
    this.t += delta / 1000;
    this.keys.forEach((k, i) => { if (Phaser.Input.Keyboard.JustDown(k)) this.add(MUSTER_KINDS[i]); });
    const left = creditsLeft(this.picks);
    const rise = Phaser.Math.Clamp(this.t / 0.2, 0, 1);
    for (const c of this.cards) {
      const cost = MUSTER_COST[c.kind];
      const can = cost <= left;
      const n = this.picks.filter((k) => k === c.kind).length;
      c.bump *= Math.max(0, 1 - delta / 130);
      c.root.setPosition(c.root.x, this.cy + (1 - rise) * 30 - (c.hover ? 5 : 0)).setAlpha(rise * (can || n ? 1 : 0.6));
      c.root.setScale(1 + c.bump * 0.08);
      const g = c.back;
      g.clear();
      g.fillStyle(0x000000, 0.4);
      g.fillRoundedRect(-CARD_W / 2 + 2, -CARD_H / 2 + 4, CARD_W, CARD_H, 7);
      g.fillStyle(n ? 0x4a1a16 : 0x241a18, 0.95);
      g.fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 7);
      g.fillStyle(this.tint(EMO.crimson), c.hover ? 0.4 : 0.2);
      g.fillRoundedRect(-CARD_W / 2 + 4, -CARD_H / 2 + 4, CARD_W - 8, 58, 5);
      g.lineStyle(n || c.hover ? 2.2 : 1.4, can ? this.tint(EMO.gold) : 0x6a6250, 1);
      g.strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 7);
      for (let i = 0; i < cost; i++) drawCredit(g, (i - (cost - 1) / 2) * 12, CARD_H / 2 - 11, 4.4, can);
      c.art.clear().setScale(PORTRAIT[c.kind]).setPosition(c.kind === 'paladin' || c.kind === 'barbarian' ? -9 : -4, -12);
      drawTroop(c.art, this.tint, c.kind, 0, 0, PLAYER_SIDE_COLOR, { ang: 0.5, march: c.hover ? this.t * 7 : 0, swing: 0, birth: 1, alpha: 1, t: this.t });
      c.count.setText(n ? `×${n}` : '');
    }
    const p = this.purse.clear();
    const w = MUSTER_CREDITS * 17 + 16, py = this.cy - CARD_H / 2 - 18, W = this.scene.scale.width;
    p.setAlpha(rise);
    p.fillStyle(0x140e0c, 0.88);
    p.fillRoundedRect(W / 2 - w / 2, py - 10, w, 20, 10);
    p.lineStyle(1.2, this.tint(EMO.gold), 0.7);
    p.strokeRoundedRect(W / 2 - w / 2, py - 10, w, 20, 10);
    for (let i = 0; i < MUSTER_CREDITS; i++) drawCredit(p, W / 2 + (i - (MUSTER_CREDITS - 1) / 2) * 17, py, 6, i < left);
  }

  destroy(): void {
    for (const c of this.cards) { c.root.destroy(); c.hit.destroy(); }
    this.purse.destroy();
    this.cards = [];
  }
}
