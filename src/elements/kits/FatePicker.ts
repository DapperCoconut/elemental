import Phaser from 'phaser';
import { FATE, Suit, suitGlyph } from './FateVisuals';

/**
 * Fate's "choose a deck" table (Click+): a dark felt table, one gilt-edged board per deck with its
 * cards fanned across the top and what is in it listed underneath. The board under the mouse lifts
 * and its fan opens. Number keys pick too, and if nobody picks, the last board (or the first) is
 * dealt when the ribbon runs out.
 */

export interface PickerCard {
  /** Paint the card centred on (0, 0) at the size given. */
  paint: (g: Phaser.GameObjects.Graphics, w: number, h: number) => void;
  /** Art printed on it as text, if any. */
  emoji?: string;
}

export interface PickerOption {
  name: string;
  tagline: string;
  color: number;
  fan: PickerCard[];
  /** What is in it: `[name, odds or count, colour]`. */
  lines: { text: string; note: string; color: number }[];
}

const SERIF = 'Georgia, "Times New Roman", serif';
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const SUIT_ROW: Suit[] = ['spade', 'heart', 'diamond', 'club'];

interface Board {
  root: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Graphics;
  cards: Phaser.GameObjects.Container[];
  hit: Phaser.GameObjects.Zone;
  lift: number;
  hover: boolean;
  y: number;
}

export class FatePicker {
  private objs: Phaser.GameObjects.GameObject[] = [];
  private boards: Board[] = [];
  private ribbon: Phaser.GameObjects.Graphics;
  private keys: Phaser.Input.Keyboard.Key[] = [];
  private t = 0;
  private done = false;
  private readonly w: number;
  private readonly bw: number;
  private readonly bh = 318;

  constructor(
    private scene: Phaser.Scene, title: string, sub: string, private options: PickerOption[],
    private onPick: (index: number) => void, private lifeMs: number, private fallback: number,
  ) {
    const W = (this.w = scene.scale.width), H = scene.scale.height;
    const n = options.length;
    this.bw = Math.min(196, (W - 40 - (n - 1) * 12) / n);

    const table = scene.add.graphics().setDepth(500).setScrollFactor(0);
    table.fillStyle(0x030806, 0.72);
    table.fillRect(-20, -20, W + 40, H + 40);
    // The felt, lit from the middle, with a gilt rail round it.
    for (let i = 5; i >= 0; i--) {
      table.fillStyle(i % 2 ? 0x0a2c22 : 0x0d3b2e, 0.32);
      table.fillEllipse(W / 2, H / 2 + 26, (W + 150) * (0.55 + i * 0.09), 520 * (0.55 + i * 0.09));
    }
    table.lineStyle(5, FATE.brass, 0.5);
    table.strokeEllipse(W / 2, H / 2 + 26, W + 150, 520);
    table.lineStyle(1.5, FATE.gold, 0.8);
    table.strokeEllipse(W / 2, H / 2 + 26, W + 136, 508);

    const top = H / 2 - this.bh / 2 - 62;
    const heading = scene.add.text(W / 2, top, title, {
      fontSize: '30px', fontFamily: SERIF, fontStyle: 'bold', color: '#ffe3a0', stroke: '#1c1206', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(501).setScrollFactor(0);
    const under = scene.add.text(W / 2, top + 27, sub, {
      fontSize: '13px', fontFamily: SERIF, fontStyle: 'italic', color: '#bfe6d6',
    }).setOrigin(0.5).setDepth(501).setScrollFactor(0);
    // A rule either side of the title, ending in a suit.
    const half = heading.width / 2 + 22;
    for (const s of [-1, 1]) {
      table.lineStyle(1.6, FATE.gold, 0.75);
      table.lineBetween(W / 2 + s * half, top, W / 2 + s * (half + 120), top);
      table.fillStyle(FATE.gold, 0.95);
      suitGlyph(table, s < 0 ? 'spade' : 'club', W / 2 + s * (half + 132), top, 7);
      table.fillStyle(FATE.blood, 0.95);
      suitGlyph(table, s < 0 ? 'heart' : 'diamond', W / 2 + s * (half + 150), top, 7);
    }
    this.ribbon = scene.add.graphics().setDepth(501).setScrollFactor(0);
    this.objs.push(table, heading, under, this.ribbon);

    const total = n * this.bw + (n - 1) * 12;
    options.forEach((o, i) => this.build(o, i, W / 2 - total / 2 + this.bw / 2 + i * (this.bw + 12), H / 2 + 24));

    const kb = scene.input.keyboard;
    if (kb) {
      const codes = [49, 50, 51, 52, 53, 54];
      this.keys = options.map((_, i) => kb.addKey(codes[i]));
    }
  }

  private build(o: PickerOption, i: number, x: number, y: number): void {
    const { scene, bw, bh } = this;
    const frame = scene.add.graphics();
    const kids: Phaser.GameObjects.GameObject[] = [frame];

    const cards = o.fan.map((c) => {
      const g = scene.add.graphics();
      c.paint(g, 46, 64);
      const parts: Phaser.GameObjects.GameObject[] = [g];
      if (c.emoji) parts.push(scene.add.text(0, 0, c.emoji, { fontSize: '18px' }).setOrigin(0.5));
      return scene.add.container(0, -bh / 2 + 66, parts);
    });
    kids.push(...cards);

    const name = scene.add.text(0, -bh / 2 + 130, o.name, {
      fontSize: '19px', fontFamily: SERIF, fontStyle: 'bold', color: hex(o.color), stroke: '#08110d', strokeThickness: 4,
    }).setOrigin(0.5);
    if (name.width > bw - 14) name.setScale((bw - 14) / name.width);
    const tag = scene.add.text(0, -bh / 2 + 153, o.tagline, {
      fontSize: '11px', fontFamily: SERIF, fontStyle: 'italic', color: '#d9e8df', align: 'center', wordWrap: { width: bw - 22 },
    }).setOrigin(0.5, 0);
    const key = scene.add.text(-bw / 2 + 13, -bh / 2 + 13, `${i + 1}`, {
      fontSize: '12px', fontFamily: SERIF, fontStyle: 'bold', color: '#1a1408',
    }).setOrigin(0.5);
    kids.push(name, tag, key);
    o.lines.forEach((l, k) => {
      const ly = -bh / 2 + 200 + k * 17;
      const dot = scene.add.circle(-bw / 2 + 17, ly, 3.4, l.color).setStrokeStyle(1, 0x0b130f);
      const text = scene.add.text(-bw / 2 + 27, ly, l.text, { fontSize: '12px', fontFamily: SERIF, color: '#f2eddd' }).setOrigin(0, 0.5);
      const note = scene.add.text(bw / 2 - 13, ly, l.note, { fontSize: '12px', fontFamily: SERIF, fontStyle: 'bold', color: '#ffcc66' }).setOrigin(1, 0.5);
      kids.push(dot, text, note);
    });

    const root = scene.add.container(x, y, kids).setDepth(502).setScrollFactor(0, 0, true);
    const hit = scene.add.zone(x, y, bw, bh).setDepth(503).setScrollFactor(0).setInteractive({ useHandCursor: true });
    const board: Board = { root, frame, cards, hit, lift: 0, hover: false, y };
    hit.on('pointerover', () => { board.hover = true; });
    hit.on('pointerout', () => { board.hover = false; });
    hit.on('pointerdown', () => this.pick(i));
    this.boards.push(board);
    this.objs.push(root, hit);
  }

  private pick(i: number): void {
    if (this.done) return;
    this.done = true;
    this.onPick(i);
  }

  update(delta: number): void {
    if (this.done) return;
    this.t += delta;
    for (let i = 0; i < this.keys.length; i++) if (Phaser.Input.Keyboard.JustDown(this.keys[i])) { this.pick(i); return; }
    if (this.t >= this.lifeMs) { this.pick(this.fallback); return; }

    const { bw, bh } = this;
    this.boards.forEach((b, i) => {
      const o = this.options[i];
      // Each board is dealt in from below on its own beat, then settles.
      const deal = Phaser.Math.Clamp((this.t - i * 70) / 320, 0, 1);
      const ease = 1 - (1 - deal) ** 3;
      b.lift += ((b.hover ? 1 : 0) - b.lift) * Math.min(1, delta / 70);
      b.root.setY(b.y + (1 - ease) * 260 - b.lift * 12).setAlpha(ease);
      b.root.setScale(1 + b.lift * 0.03);

      const g = b.frame;
      g.clear();
      g.fillStyle(0x000000, 0.4);
      g.fillRoundedRect(-bw / 2 + 4, -bh / 2 + 7 + b.lift * 5, bw, bh, 11);
      g.fillStyle(0x10201b, 1);
      g.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 11);
      // The lit upper half the cards lie on, in the deck's own colour.
      g.fillStyle(o.color, 0.13 + b.lift * 0.12);
      g.fillRoundedRect(-bw / 2 + 5, -bh / 2 + 5, bw - 10, 112, 8);
      g.lineStyle(2 + b.lift * 1.6, b.lift > 0.3 ? FATE.gold : FATE.brass, 1);
      g.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 11);
      g.lineStyle(1, o.color, 0.55);
      g.strokeRoundedRect(-bw / 2 + 5, -bh / 2 + 5, bw - 10, bh - 10, 8);
      g.lineStyle(1.2, FATE.gold, 0.55);
      g.lineBetween(-bw / 2 + 16, -bh / 2 + 188, bw / 2 - 16, -bh / 2 + 188);
      g.fillStyle(FATE.gold, 0.9);
      suitGlyph(g, SUIT_ROW[i % 4], 0, -bh / 2 + 188, 5);
      g.fillStyle(FATE.gold, 1);
      g.fillCircle(-bw / 2 + 13, -bh / 2 + 13, 9);

      const n = b.cards.length;
      const open = Math.min(bw - 60, n * (17 + b.lift * 7));
      b.cards.forEach((c, k) => {
        const f = n > 1 ? k / (n - 1) - 0.5 : 0;
        c.setPosition(f * open, -bh / 2 + 66 + Math.abs(f) * 14 - b.lift * 4);
        c.setRotation(f * (0.5 + b.lift * 0.22) + Math.sin(this.t / 900 + k) * 0.012);
      });
    });

    const left = 1 - this.t / this.lifeMs;
    const rw = 260, ry = this.scene.scale.height / 2 + this.bh / 2 + 52;
    this.ribbon.clear();
    this.ribbon.fillStyle(0x08110d, 0.9);
    this.ribbon.fillRoundedRect(this.w / 2 - rw / 2, ry, rw, 7, 3);
    this.ribbon.fillStyle(left < 0.25 ? FATE.blood : FATE.gold, 1);
    this.ribbon.fillRoundedRect(this.w / 2 - rw / 2 + 1, ry + 1, Math.max(3, (rw - 2) * left), 5, 2);
  }

  destroy(): void {
    this.done = true;
    for (const o of this.objs) o.destroy();
    this.objs = [];
    this.boards = [];
  }
}
