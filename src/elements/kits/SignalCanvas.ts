import Phaser from 'phaser';

/**
 * A screen-space drawing surface for Signal's TV with a movable viewport. The channels draw in the
 * TV's canonical frame (`SCREEN_W` × `SCREEN_H`); the canvas places that frame on the screen at
 * (ox, oy) with scale `s`: the TV strip at 1×, Overstimulate full screen at ~1.5×. One Graphics
 * (positioned and scaled as the viewport), a pool of Text objects placed by hand, and click areas
 * hit-tested in canonical coordinates against the last frame drawn.
 */

export interface CanvasText {
  size?: number;
  color?: number;
  alpha?: number;
  ox?: number;
  oy?: number;
  bold?: boolean;
  /** Shrink the font until the text fits this canonical width. */
  maxW?: number;
  font?: string;
}

interface Area { x: number; y: number; w: number; h: number; act: () => void }

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

export class SignalCanvas {
  /** Drawn in canonical coordinates (the viewport is its transform). */
  readonly g: Phaser.GameObjects.Graphics;
  /** Drawn in raw screen coordinates (frames, side panels). */
  readonly raw: Phaser.GameObjects.Graphics;
  private texts: Phaser.GameObjects.Text[] = [];
  private used = 0;
  private areas: Area[] = [];
  private live: Area[] = [];
  private fitted = new Map<Phaser.GameObjects.Text, string>();
  ox = 0;
  oy = 0;
  s = 1;

  constructor(private scene: Phaser.Scene, private depth: number) {
    this.raw = scene.add.graphics().setDepth(depth - 0.02).setScrollFactor(0);
    this.g = scene.add.graphics().setDepth(depth).setScrollFactor(0);
  }

  setView(ox: number, oy: number, s: number): void {
    this.ox = ox;
    this.oy = oy;
    this.s = s;
    this.g.setPosition(ox, oy).setScale(s);
  }

  begin(): void {
    this.g.clear();
    this.raw.clear();
    this.used = 0;
    this.areas = [];
  }

  end(): void {
    for (let i = this.used; i < this.texts.length; i++) this.texts[i].setVisible(false);
    this.live = this.areas;
  }

  hide(): void { this.begin(); this.end(); }

  /** Text at a canonical point. */
  text(x: number, y: number, s: string, o: CanvasText = {}): void {
    this.rawText(this.ox + x * this.s, this.oy + y * this.s, s, { ...o, size: (o.size ?? 10) * this.s, maxW: o.maxW !== undefined ? o.maxW * this.s : undefined });
  }

  /** Text at a raw screen point. */
  rawText(x: number, y: number, s: string, o: CanvasText = {}): void {
    let t = this.texts[this.used];
    if (!t) {
      t = this.scene.add.text(0, 0, '', { fontFamily: 'Arial', fontSize: '10px', color: '#ffffff' });
      t.setDepth(this.depth + 0.01).setScrollFactor(0);
      this.texts.push(t);
    }
    this.used++;
    const size = Math.max(4, o.size ?? 10);
    const font = o.font ?? 'Arial';
    t.setVisible(true);
    const key = `${s}|${size.toFixed(2)}|${o.bold ? 1 : 0}|${o.maxW ?? ''}|${font}`;
    if (this.fitted.get(t) !== key) {
      this.fitted.set(t, key);
      t.setFontFamily(font);
      t.setFontStyle(o.bold ? 'bold' : '');
      t.setFontSize(size);
      t.setText(s);
      if (o.maxW !== undefined && t.width > o.maxW) {
        let sz = size;
        while (t.width > o.maxW && sz > 5) { sz -= 0.5; t.setFontSize(sz); }
      }
    }
    t.setColor(hex(o.color ?? 0xffffff));
    t.setAlpha(o.alpha ?? 1);
    t.setOrigin(o.ox ?? 0, o.oy ?? 0);
    t.setPosition(x, y);
  }

  /** A click area in canonical coordinates. */
  area(x: number, y: number, w: number, h: number, act: () => void): void {
    this.areas.push({ x, y, w, h, act });
  }

  /** A screen point in canonical coordinates. */
  toLocal(sx: number, sy: number): { x: number; y: number } {
    return { x: (sx - this.ox) / this.s, y: (sy - this.oy) / this.s };
  }

  /** Inside the canonical frame (plus `pad`)? */
  inFrame(sx: number, sy: number, w: number, h: number, pad = 0): boolean {
    const p = this.toLocal(sx, sy);
    return p.x >= -pad && p.y >= -pad && p.x <= w + pad && p.y <= h + pad;
  }

  /** The topmost area under a canonical point, from the last frame drawn. */
  hit(x: number, y: number): Area | null {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const a = this.live[i];
      if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) return a;
    }
    return null;
  }

  destroy(): void {
    this.g.destroy();
    this.raw.destroy();
    for (const t of this.texts) t.destroy();
    this.texts = [];
    this.fitted.clear();
    this.areas = [];
    this.live = [];
  }
}
