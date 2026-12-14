import Phaser from 'phaser';

/**
 * A tiny immediate-mode UI for Code's apps: every frame the kit lays the app out again into a
 * `CodeUi` (boxes, text, buttons), and a click is hit-tested against the buttons of the last frame
 * drawn. One Graphics plus a pool of Text objects; nothing is kept between frames but the pool.
 * World-space for the terminal apps, screen-space (scrollFactor 0) for the Mod Editor.
 */

export interface UiButton { x: number; y: number; w: number; h: number; act: () => void }

export interface TextOpts {
  size?: number;
  color?: number;
  alpha?: number;
  /** 0 = left, 0.5 = centre, 1 = right. */
  ox?: number;
  oy?: number;
  bold?: boolean;
  /** Shrink the font (down to 6px), then cut with an ellipsis, until the text fits this width. */
  maxW?: number;
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

export class CodeUi {
  readonly g: Phaser.GameObjects.Graphics;
  private texts: Phaser.GameObjects.Text[] = [];
  private used = 0;
  private buttons: UiButton[] = [];
  private live: UiButton[] = [];
  /** What each pooled Text was last fitted for, so the fitting loop only runs when that changes. */
  private fitted = new Map<Phaser.GameObjects.Text, string>();

  constructor(
    private scene: Phaser.Scene, private depth: number, private screen: boolean,
    /** Font family for every text (Immortality's Creation screen reuses this UI with a serif). */
    private font = 'Consolas, "Courier New", monospace',
  ) {
    this.g = scene.add.graphics().setDepth(depth);
    if (screen) this.g.setScrollFactor(0);
  }

  begin(): void {
    this.g.clear();
    this.used = 0;
    this.buttons = [];
  }

  end(): void {
    for (let i = this.used; i < this.texts.length; i++) this.texts[i].setVisible(false);
    this.live = this.buttons;
  }

  /** Hide everything (and forget the buttons) without destroying. */
  hide(): void {
    this.begin();
    this.end();
  }

  box(x: number, y: number, w: number, h: number, fill: number, alpha: number, stroke?: number, strokeAlpha = 1, lw = 1): void {
    this.g.fillStyle(fill, alpha);
    this.g.fillRect(x, y, w, h);
    if (stroke !== undefined) {
      this.g.lineStyle(lw, stroke, strokeAlpha);
      this.g.strokeRect(x, y, w, h);
    }
  }

  text(x: number, y: number, s: string, o: TextOpts = {}): Phaser.GameObjects.Text {
    let t = this.texts[this.used];
    if (!t) {
      t = this.scene.add.text(0, 0, '', { fontFamily: this.font, fontSize: '10px', color: '#22ff66' });
      t.setDepth(this.depth + 0.01);
      if (this.screen) t.setScrollFactor(0);
      this.texts.push(t);
    }
    this.used++;
    const size = o.size ?? 10;
    t.setVisible(true);
    const key = `${s}|${size}|${o.bold ? 1 : 0}|${o.maxW ?? ''}`;
    if (this.fitted.get(t) !== key) {
      this.fitted.set(t, key);
      t.setFontStyle(o.bold ? 'bold' : '');
      t.setFontSize(size);
      t.setText(s);
      if (o.maxW !== undefined && t.width > o.maxW) {
        let sz = size;
        while (t.width > o.maxW && sz > 6) { sz -= 0.5; t.setFontSize(sz); }
        let str = s;
        while (t.width > o.maxW && str.length > 1) { str = str.slice(0, -1); t.setText(`${str.trimEnd()}…`); }
      }
    }
    t.setColor(hex(o.color ?? 0x22ff66));
    t.setAlpha(o.alpha ?? 1);
    t.setOrigin(o.ox ?? 0, o.oy ?? 0);
    t.setPosition(x, y);
    return t;
  }

  /** A clickable box with a centred label. */
  button(
    x: number, y: number, w: number, h: number, label: string, act: () => void,
    o: { fill?: number; fillAlpha?: number; stroke?: number; color?: number; size?: number; bold?: boolean } = {},
  ): void {
    this.box(x, y, w, h, o.fill ?? 0x0b2a14, o.fillAlpha ?? 0.9, o.stroke ?? 0x22ff66, 0.9);
    if (label) this.text(x + w / 2, y + h / 2, label, { size: o.size ?? 9, color: o.color ?? 0xffffff, ox: 0.5, oy: 0.5, bold: o.bold, maxW: w - 4 });
    this.buttons.push({ x, y, w, h, act });
  }

  /** A Scratch-style block: a rounded tab of colour with a notch, and its code. */
  block(x: number, y: number, w: number, h: number, label: string, color: number, act: (() => void) | null, dim = false): void {
    const a = dim ? 0.35 : 0.95;
    this.g.fillStyle(color, a);
    this.g.fillRoundedRect(x, y, w, h, 3);
    this.g.fillStyle(0x000000, 0.25 * a);
    this.g.fillRect(x + 8, y + h - 2, 8, 2);
    this.g.fillStyle(0xffffff, 0.2 * a);
    this.g.fillRect(x + 2, y + 1, w - 4, 1);
    this.text(x + 5, y + h / 2, label, { size: Math.min(9, h - 3), color: 0xffffff, oy: 0.5, alpha: dim ? 0.5 : 1, bold: true, maxW: w - 8 });
    if (act) this.buttons.push({ x, y, w, h, act });
  }

  /** The topmost button under (px, py) from the last frame drawn. */
  hit(px: number, py: number): UiButton | null {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const b = this.live[i];
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b;
    }
    return null;
  }

  destroy(): void {
    this.g.destroy();
    for (const t of this.texts) t.destroy();
    this.texts = [];
    this.fitted.clear();
    this.buttons = [];
    this.live = [];
  }
}
