import type Phaser from 'phaser';
import { FONT_DISPLAY } from '../../ui';
import { drawSupply } from '../MatArt';
import { can, needText } from '../Ladders';
import { SUPPLIES } from '../Pay';
import { addMat, matCount } from '../Skills';

/** The five baits, and the strip they are picked from. */

export type BaitId = 'groundbait' | 'sweetbait' | 'nightbait' | 'bloodbait' | 'goldbait';
export const BAITS: readonly { id: BaitId; rung: string; open: () => boolean; did: string }[] = [
  { id: 'groundbait', rung: 'bait-ground', open: () => can('bait-ground'), did: 'Every shadow in reach turns your way.' },
  { id: 'sweetbait', rung: 'bait-sweet', open: () => can('bait-sweet'), did: 'The good ones have noticed.' },
  { id: 'nightbait', rung: 'bait-night', open: () => can('bait-night'), did: 'Something pale comes up.' },
  { id: 'bloodbait', rung: 'bait-blood', open: () => can('bait-blood'), did: 'Something big turns round.' },
  { id: 'goldbait', rung: 'bait-gold', open: () => can('bait-gold'), did: 'The next one will be finer.' },
];
/** In Confection one handful does for three casts. */
export const baitCasts = (water: string): number => (water === 'confection-syrup' ? 3 : 1);

const Z = 29002;
export class BaitStrip {
  picked = 0;
  private g: Phaser.GameObjects.Graphics;
  private texts: Phaser.GameObjects.Text[];
  private name: Phaser.GameObjects.Text;
  constructor(scene: Phaser.Scene) {
    const text = (size: number): Phaser.GameObjects.Text => scene.add.text(0, 0, '', { fontFamily: FONT_DISPLAY, fontSize: `${size}px`, color: '#ffffff', stroke: '#000', strokeThickness: 4 }).setScrollFactor(0).setDepth(Z + 1).setVisible(false);
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(Z);
    this.texts = BAITS.map(() => text(13).setOrigin(1, 1)); this.name = text(13).setOrigin(0, 1);
  }
  /** The one in hand, if there is any of it. */
  get held(): (typeof BAITS)[number] | null { const b = BAITS[this.picked]; return b.open() && matCount(b.id) > 0 ? b : null; }
  /** Why B does nothing. */
  why(): string { const b = BAITS[this.picked]; return !BAITS[0].open() ? `Bait needs ${needText('bait-ground')}.` : !b.open() ? `${SUPPLIES[b.id].name} needs ${needText(b.rung)}.` : `You have no ${SUPPLIES[b.id].name}. It is made at a workbench.`; }
  use(): BaitId | null { const b = this.held; if (!b) return null; addMat(b.id, -1); return b.id; }
  pick(i: number): void { if (BAITS[i]) this.picked = i; }
  wheel(d: number): void { const open = BAITS.map((b, i) => (b.open() ? i : -1)).filter((i) => i >= 0); if (open.length) this.picked = open[(open.indexOf(this.picked) + d + open.length) % open.length] ?? open[0]; }
  hide(): void { this.g.clear(); for (const t of [...this.texts, this.name]) t.setVisible(false); }
  draw(H: number): void {
    const g = this.g, x0 = 22, y = H - 62;
    this.hide();
    if (!BAITS[0].open()) return;
    BAITS.forEach((b, i) => {
      const x = x0 + i * 46, open = b.open(), n = matCount(b.id), on = i === this.picked, lift = on ? 5 : 0;
      g.fillStyle(0x0c141c, 0.72); g.fillRoundedRect(x, y - lift, 42, 46, 9); g.lineStyle(on ? 2.5 : 1.2, on ? 0xffe08a : 0x7a8a96, on ? 1 : 0.6); g.strokeRoundedRect(x, y - lift, 42, 46, 9);
      if (open) drawSupply(g, b.id, x + 21, y + 21 - lift, 13); else { g.fillStyle(0x3a4650, 1); g.fillRoundedRect(x + 14, y + 20, 14, 11, 3); g.lineStyle(2.5, 0x3a4650, 1); g.beginPath(); g.arc(x + 21, y + 20, 5, Math.PI, 0); g.strokePath(); }
      if (open && !n) { g.fillStyle(0x0c141c, 0.55); g.fillRoundedRect(x + 1, y + 1 - lift, 40, 44, 8); }
      if (open) this.texts[i].setVisible(true).setPosition(x + 40, y + 46 - lift).setText(`${n}`);
    });
    const b = BAITS[this.picked];
    this.name.setVisible(true).setPosition(x0, y - 10).setText(`[B]  ${SUPPLIES[b.id].name}`);
  }
}
