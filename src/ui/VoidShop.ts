import Phaser from 'phaser';
import { buySigil, FishKind, ownsSigil, SIGILS, voidCrystals } from '../data/VoidSigils';
import * as PlayerData from '../data/PlayerData';
import { drawFish, FISH_R, FISH_TINT } from '../elements/kits/VoidFishArt';
import { Sfx } from '../audio';
import { drawVoidCrystal } from './SigilPicker';
import { FONT_DISPLAY, FONT_UI, hex, mix } from './Theme';

const TAU = Math.PI * 2, plain = (c: number): number => c;
const GOODS = SIGILS.filter((s) => s.price !== undefined);

/**
 * The void shop (E+ Void Market): a stall at the bottom of a black sea, kept by an angler. Void crystals buy fish for
 * the sigil slots. One container over the customize screen; `onClose` puts the page back.
 */
export class VoidShop {
  readonly container: Phaser.GameObjects.Container;
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly art: Phaser.GameObjects.Graphics;
  private readonly purse: Phaser.GameObjects.Text;
  private readonly speech: Phaser.GameObjects.Text;
  private readonly price: Phaser.GameObjects.Text[] = [];
  private hover: FishKind | null = null;
  private bought: { id: FishKind; at: number } | null = null;
  private gulp = 0;
  private readonly tick = (time: number): void => this.paint(time / 1000);

  constructor(private scene: Phaser.Scene, private w: number, private h: number, depth: number, onClose: () => void) {
    this.container = scene.add.container(0, 0).setDepth(depth);
    this.back = this.add(scene.add.graphics());
    this.add(scene.add.zone(0, 0, w, h).setOrigin(0).setInteractive());
    this.art = this.add(scene.add.graphics());
    this.text(w - 40, 16, 'THE VOID SHOP', 34, '#f0dcff', FONT_DISPLAY).setOrigin(1, 0).setStroke('#07030e', 8);
    this.purse = this.text(w - 76, 78, '', 18, '#d9b8ff', FONT_DISPLAY).setOrigin(1, 0.5);
    this.text(26, 22, '◄  BACK', 14, '#c9a8ff', FONT_DISPLAY);
    this.zone(76, 30, 130, 38, () => { Sfx.play('ui-close'); onClose(); });
    this.speech = this.text(40, 104, '', 13, '#e8dcff', FONT_UI, 250).setLineSpacing(3);
    GOODS.forEach((s, i) => {
      const c = this.cell(i);
      this.text(c.x, c.y + 40, s.name.toUpperCase(), 13, hex(mix(FISH_TINT[s.id], 0xffffff, 0.45)), FONT_DISPLAY).setOrigin(0.5);
      this.price.push(this.text(c.x + 8, c.y + 60, '', 13, '#ffffff', FONT_DISPLAY).setOrigin(0.5));
      this.zone(c.x, c.y + 6, c.w, c.h, () => this.buy(s.id)).on('pointerover', () => { this.hover = s.id; this.gulp = 1; this.say(); Sfx.play('ui-hover', { volume: 0.4 }); }).on('pointerout', () => { if (this.hover === s.id) { this.hover = null; this.say(); } });
    });
    this.sea();
    this.refresh();
    this.say();
    this.paint(scene.time.now / 1000);
    scene.events.on('update', this.tick);
    this.container.once('destroy', () => scene.events.off('update', this.tick));
  }
  destroy(): void { this.container.destroy(true); }

  private add<T extends Phaser.GameObjects.GameObject>(o: T): T { this.container.add(o); return o; }
  private text(x: number, y: number, s: string, size: number, color: string, font = FONT_UI, wrap = 0): Phaser.GameObjects.Text {
    return this.add(this.scene.add.text(x, y, s, { fontSize: `${size}px`, fontFamily: font, color, ...(wrap ? { wordWrap: { width: wrap } } : {}) }));
  }
  private zone(x: number, y: number, w: number, h: number, cb: () => void): Phaser.GameObjects.Zone {
    const z = this.add(this.scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }));
    z.on('pointerdown', cb);
    return z;
  }

  /** Four bubbles over three, to the right of the keeper. */
  private cell(i: number): { x: number; y: number; w: number; h: number } {
    const top = i < 4, x0 = 330, room = this.w - x0 - 24, w = room / 4;
    return { x: x0 + w * ((top ? i : i - 4 + 0.5) + 0.5), y: top ? 190 : 400, w: w - 10, h: 168 };
  }

  private buy(id: FishKind): void {
    if (ownsSigil(id)) { Sfx.play('ui-click', { volume: 0.4 }); return; }
    if (!buySigil(id)) { Sfx.play('ui-denied'); this.speech.setText('Not enough void crystals. Win fights as Void: every win corrupts its crate.'); return; }
    this.bought = { id, at: this.scene.time.now };
    Sfx.play('ui-purchase'); Sfx.play('bubble', { rate: 0.5 });
    this.refresh();
    this.speech.setText(`${GOODS.find((s) => s.id === id)!.name} is yours. Put it in one of your four slots.`);
  }
  private refresh(): void {
    this.purse.setText(`${voidCrystals()} VOID CRYSTALS`);
    GOODS.forEach((s, i) => { const own = ownsSigil(s.id); this.price[i].setText(own ? 'OWNED' : String(s.price)).setColor(own ? '#8affc0' : voidCrystals() >= s.price! ? '#ffffff' : '#ff8a96').setX(this.cell(i).x + (own ? 0 : 9)); });
  }
  private say(): void {
    const s = GOODS.find((g) => g.id === this.hover);
    if (!s) { this.speech.setText('Fish for your sigils. Void crystals only.'); return; }
    const dark = PlayerData.isUpgradeActive('void', 'q') ? `\n${s.dark.name}: ${s.dark.text}` : '';
    this.speech.setText(`${s.name}, ${s.cost} remnant to call.\n${s.text}\nIn the sea: hits for ${s.sea.dmg}, ${s.sea.hp} health. ${s.charge}${dark}${ownsSigil(s.id) ? '' : `\n\nBuy it for ${s.price} void crystals?`}`);
  }

  /** What does not move: the water, the reef and the stall's boards. */
  private sea(): void {
    const { back: g, w, h } = this;
    for (let i = 0; i < 24; i++) { g.fillStyle(mix(0x1c0c3a, 0x04020a, i / 23), 1); g.fillRect(0, i * h / 24, w, h / 24 + 1); }
    for (let i = 0; i < 70; i++) { g.fillStyle(0xffffff, 0.15 + 0.4 * ((i * 0.37) % 1)); g.fillCircle((i * 0.754877 % 1) * w, (i * 0.56984 % 1) * h * 0.8, i % 9 ? 0.9 : 1.7); }
    // Ribs of something enormous, half sunk.
    for (let i = 0; i < 7; i++) { const x = 330 + i * 98; g.lineStyle(15 - i, 0x120828, 1); g.beginPath(); g.arc(x, h + 30, 220 + (i % 2) * 34, Math.PI * 1.12, Math.PI * 1.62); g.strokePath(); g.lineStyle(2, 0x3a2066, 0.8); g.beginPath(); g.arc(x, h + 30, 226 + (i % 2) * 34, Math.PI * 1.14, Math.PI * 1.6); g.strokePath(); }
    g.fillStyle(0x05020c, 1); g.fillPoints([[0, h], [0, h - 74], [120, h - 92], [260, h - 60], [430, h - 78], [620, h - 48], [800, h - 80], [w, h - 56], [w, h]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true, true);
  }

  private paint(t: number): void {
    const { art: g, w, h } = this;
    g.clear();
    // Weed, swaying.
    for (let i = 0; i < 16; i++) {
      const x = 14 + i * w / 15.5, l = 6 + (i * 5) % 6;
      for (let j = 0; j < l; j++) { g.fillStyle(i % 3 ? 0x1c0e38 : 0x3a1a6a, 1); g.fillCircle(x + Math.sin(t * 1.2 + i + j * 0.5) * j * 1.6, h - 40 - j * 11, 6 - j * 0.45); }
    }
    for (let i = 0; i < 22; i++) { const k = (t * 0.06 * (1 + i % 3) + i * 0.618) % 1, x = (i * 0.381 % 1) * w + Math.sin(t + i) * 8; g.lineStyle(1, 0xb08cff, 0.4 * (1 - k)); g.strokeCircle(x, h - k * h, 2 + (i % 4) * 1.6); }

    // The bubbles the goods hang in, on a rope of light.
    for (const row of [[0, 3], [4, 6]]) { const a = this.cell(row[0]), b = this.cell(row[1]); g.lineStyle(2, 0x5a3a8a, 0.9); g.beginPath(); for (let i = 0; i <= 30; i++) { const x = a.x - 70 + (b.x - a.x + 140) * i / 30, y = a.y - 72 + Math.sin(i / 30 * Math.PI) * 9 + Math.sin(t + i * 0.4) * 2; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.strokePath(); }
    GOODS.forEach((s, i) => {
      const c = this.cell(i), hot = this.hover === s.id, own = ownsSigil(s.id), tint = FISH_TINT[s.id], R = (hot ? 58 : 52) + Math.sin(t * 2 + i) * 1.6, y = c.y - 20 + Math.sin(t * 1.3 + i * 1.4) * 3;
      g.lineStyle(1.4, 0x5a3a8a, 0.9); g.lineBetween(c.x, c.y - 74, c.x, y - R);
      g.fillStyle(0x0c0520, 0.85); g.fillCircle(c.x, y, R); g.fillStyle(tint, hot ? 0.2 : 0.09); g.fillCircle(c.x, y, R);
      g.lineStyle(hot ? 3 : 1.8, own ? 0x8affc0 : tint, hot ? 1 : 0.75); g.strokeCircle(c.x, y, R);
      g.lineStyle(3, 0xffffff, 0.35); g.beginPath(); g.arc(c.x, y, R - 7, Math.PI * 1.1, Math.PI * 1.42); g.strokePath();
      drawFish(g, plain, s.id, c.x + 2, y, { ang: 0, t: t + i, scale: Math.min(2.4, 30 / FISH_R[s.id]), charge: hot ? Math.abs(Math.sin(t * 2)) : 0.2, dark: hot && PlayerData.isUpgradeActive('void', 'q') });
      if (!own) drawVoidCrystal(g, c.x - 14 - String(s.price).length * 3, c.y + 60, 8, t);
      const k = this.bought?.id === s.id ? (this.scene.time.now - this.bought.at) / 700 : 1;
      if (k < 1) for (let j = 0; j < 16; j++) { const a = j * TAU / 16, r = R * (0.6 + k); g.fillStyle(j % 2 ? 0x8affc0 : 0xf0dcff, 1 - k); g.fillCircle(c.x + Math.cos(a) * r, y + Math.sin(a) * r, 5 * (1 - k) + 1); }
    });

    this.keeper(g, 150, h - 206, t);
    drawVoidCrystal(g, w - 54, 78, 13, t);
    // The bubble it talks in.
    g.lineStyle(2, 0x7a4ac0, 0.9); g.strokeRoundedRect(26, 90, 282, 204, 14);
    g.fillStyle(0x0c0520, 0.72); g.fillRoundedRect(26, 90, 282, 204, 14);
    for (let i = 0; i < 3; i++) { g.fillStyle(0x0c0520, 0.9); g.fillCircle(196 + i * 7, 304 + i * 13, 7 - i * 1.6); g.lineStyle(1.6, 0x7a4ac0, 0.9); g.strokeCircle(196 + i * 7, 304 + i * 13, 7 - i * 1.6); }
  }

  /** The angler: a great round orb, ball hands on a stall of bones, and a lure over whatever you are looking at. */
  private keeper(g: Phaser.GameObjects.Graphics, x: number, y0: number, t: number): void {
    this.gulp = Math.max(0, this.gulp - 0.04);
    const y = y0 + Math.sin(t * 1.4) * 4, R = 78, i = GOODS.findIndex((s) => s.id === this.hover), at = i < 0 ? null : this.cell(i);
    const ang = at ? Math.atan2(at.y - y, at.x - x) : Math.sin(t * 0.5) * 0.4, open = 9 + this.gulp * 16 + Math.sin(t * 1.4) * 2;
    g.fillStyle(0x7a3ac0, 0.08); g.fillCircle(x, y, R * 1.6);
    for (const q of [-1, 1]) { g.fillStyle(0x0d0620, 1); g.fillTriangle(x + q * 60, y - 14, x + q * 118, y - 44 + Math.sin(t * 2 + q) * 9, x + q * 102, y + 32); g.lineStyle(2, 0x6a3ab0, 0.8); g.lineBetween(x + q * 60, y, x + q * 112, y - 40 + Math.sin(t * 2 + q) * 9); }
    for (const [r, c] of [[R, 0x0a0418], [R * 0.94, 0x1c0e36], [R * 0.76, 0x2a1650], [R * 0.52, 0x3a2068]] as const) { g.fillStyle(c, 1); g.fillCircle(x, y + (R - r) * 0.3, r); }
    // Mouth, with a fence of teeth.
    g.fillStyle(0x040108, 1); g.fillEllipse(x + 6, y + 30, 112, open * 2 + 22);
    for (let k = 0; k < 9; k++) { const px = x - 42 + k * 12, e = Math.sqrt(Math.max(0, 1 - ((px - x - 6) / 56) ** 2)) * (open + 11); g.fillStyle(0xe6dcf4, 1); g.fillTriangle(px - 5, y + 30 - e, px + 5, y + 30 - e, px, y + 30 - e + 15); g.fillTriangle(px - 5, y + 30 + e, px + 5, y + 30 + e, px, y + 30 + e - 13); }
    for (const q of [-1, 1]) { const ex = x + q * 27, ey = y - 24; g.fillStyle(0xe8dcff, 1); g.fillCircle(ex, ey, 17); g.fillStyle(0x9b5cff, 1); g.fillCircle(ex + Math.cos(ang) * 6, ey + Math.sin(ang) * 6, 9); g.fillStyle(0x07030e, 1); g.fillCircle(ex + Math.cos(ang) * 7, ey + Math.sin(ang) * 7, 5); g.fillStyle(0xffffff, 0.9); g.fillCircle(ex - 5, ey - 6, 3.4); }
    // The lure leans toward the goods.
    const lx = x + 62 + Math.cos(ang) * 26 + Math.sin(t * 1.7) * 6, ly = y - 100 + Math.sin(ang) * 14 + Math.cos(t * 1.3) * 5;
    g.lineStyle(5, 0x1c0e36, 1); g.beginPath(); g.moveTo(x + 4, y - 72); for (let k = 1; k <= 12; k++) { const q = k / 12; g.lineTo(x + 4 + (lx - x - 4) * q, y - 72 + (ly - y + 72) * q - Math.sin(q * Math.PI) * 34); } g.strokePath();
    for (let k = 4; k > 0; k--) { g.fillStyle(0xd9b8ff, 0.1); g.fillCircle(lx, ly, k * 9 + 2 * Math.sin(t * 4)); }
    g.fillStyle(0xf6ecff, 1); g.fillCircle(lx, ly, 8);
    // The counter: a jaw laid flat.
    g.fillStyle(0x0a0418, 1); g.fillRoundedRect(x - 138, y0 + 88, 284, 46, 12); g.fillStyle(0x2a1650, 1); g.fillRoundedRect(x - 134, y0 + 90, 276, 13, 7);
    for (let k = 0; k < 13; k++) { g.fillStyle(0xcabfe0, 1); g.fillTriangle(x - 128 + k * 21, y0 + 104, x - 114 + k * 21, y0 + 104, x - 121 + k * 21, y0 + 120 + (k % 3) * 4); }
    for (const q of [-1, 1]) { const hx = x + q * 78, hy = y0 + 84 + (q > 0 && at ? -Math.abs(Math.sin(t * 5)) * 5 : 0); g.fillStyle(0x0a0418, 1); g.fillCircle(hx, hy, 19); g.fillStyle(0x3a2068, 1); g.fillCircle(hx - 1, hy - 2, 14); g.fillStyle(0xffffff, 0.5); g.fillCircle(hx - 6, hy - 7, 4); }
  }
}
