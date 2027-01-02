import Phaser from 'phaser';
import { FONT_DISPLAY } from '../../ui';
import type { CrateId } from '../../potions/PotionSave';
import { drawBottle, drawCrate } from '../../potions/PotionArt';
import type { Pt } from '../../isles/IslesTypes';
import type { Shoals } from './Shoals';
import { star } from './WaterArt';

/** The words over the water: what water this is, what has just been landed, how long the chain is. And a crate coming up on the grapple. */

const Z = 29000;
export class Board {
  label: Phaser.GameObjects.Text;
  private title: Phaser.GameObjects.Text; private sub: Phaser.GameObjects.Text; private keys: Phaser.GameObjects.Text;
  private until = 0;
  constructor(private scene: Phaser.Scene) {
    const text = (size: number, z = 1): Phaser.GameObjects.Text => scene.add.text(0, 0, '', { fontFamily: FONT_DISPLAY, fontSize: `${size}px`, color: '#ffffff', stroke: '#000000', strokeThickness: 5, align: 'center' }).setScrollFactor(0).setDepth(Z + z).setOrigin(0.5).setVisible(false);
    this.label = text(16); this.title = text(25); this.sub = text(15); this.keys = text(16);
  }
  hide(): void { for (const t of [this.label, this.title, this.sub, this.keys]) t.setVisible(false).setAlpha(1).setScale(1); this.until = 0; }
  /** Over the water for a while, on the way in. */
  announce(title: string, sub: string, now: number, secs = 5): void { const W = this.scene.scale.width; this.title.setText(title).setColor('#ffffff').setPosition(W / 2, 96).setVisible(true).setAlpha(1); this.sub.setText(sub).setOrigin(0.5, 0).setPosition(W / 2, 115).setVisible(!!sub).setAlpha(1); this.keys.setVisible(false); this.until = now + secs; }
  card(title: string, color: number, sub: string, keys: string): void { const W = this.scene.scale.width, H = this.scene.scale.height; this.title.setText(title).setColor(`#${color.toString(16).padStart(6, '0')}`).setPosition(W / 2, H / 2 + 26).setVisible(true).setAlpha(1); this.sub.setText(sub).setOrigin(0.5).setPosition(W / 2, H / 2 + 54).setVisible(!!sub).setAlpha(1); this.keys.setText(keys).setPosition(W / 2, H / 2 + 88).setVisible(!!keys).setAlpha(1); this.until = Infinity; }
  clearCard(): void { if (this.until === Infinity) { this.title.setVisible(false); this.sub.setVisible(false); this.keys.setVisible(false); this.until = 0; } }
  tick(now: number): void { if (!this.until || this.until === Infinity) return; const a = Math.min(1, (this.until - now) * 1.6); if (a <= 0) { this.title.setVisible(false); this.sub.setVisible(false); this.until = 0; } else { this.title.setAlpha(a); this.sub.setAlpha(a); } }
  /** Pips for the chain, top right of the prompt. */
  chain(g: Phaser.GameObjects.Graphics, s: Shoals, t: number): void {
    if (!s.chain && !s.list.some((r) => r.fish)) return;
    const W = this.scene.scale.width, n = s.cap, x0 = W / 2 - (n - 1) * 15, y = 62;
    g.fillStyle(0x0c141c, 0.7); g.fillRoundedRect(x0 - 24, y - 17, (n - 1) * 30 + 48, 34, 17); g.lineStyle(1.5, s.chain >= n ? 0xffe08a : 0x9ab8c8, 0.9); g.strokeRoundedRect(x0 - 24, y - 17, (n - 1) * 30 + 48, 34, 17);
    for (let i = 0; i < n; i++) { const on = i < s.chain, x = x0 + i * 30, pays = i === 2 || i === 4, c = on ? (pays ? 0xffd24a : 0xdff2ff) : 0x566a78; if (i) { g.lineStyle(3, i < s.chain ? 0xdff2ff : 0x566a78, 1); g.lineBetween(x - 22, y, x - 8, y); } star(g, x, y, (pays ? 12 : 8.5) + (on && s.chain >= n ? Math.sin(t * 7 + i) * 1.2 : 0), c); }
  }
}

/** It breaks the surface, swings over and drops into your hands. */
export function showHaul(scene: Phaser.Scene, haul: { crate: CrateId } | { potion: string }, from: Pt, bob: Pt, tint: number, done: () => void): void {
  const g = scene.add.graphics().setDepth(9600), k = { v: 0 }, { x, y } = bob, to = { x: from.x, y: from.y - 40 };
  scene.tweens.add({
    targets: k, v: 1, duration: 1100, ease: 'Sine.easeInOut',
    onUpdate: () => {
      g.clear();
      const px = x + (to.x - x) * k.v, py = y + (to.y - y) * k.v - Math.sin(k.v * Math.PI) * 70, a = k.v > 0.85 ? (1 - k.v) / 0.15 : 1;
      for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2; g.fillStyle(tint, Math.max(0, 0.8 - k.v * 1.6)); g.fillCircle(x + Math.cos(q) * 60 * k.v, y + Math.sin(q) * 22 * k.v - Math.sin(Math.min(1, k.v * 2) * Math.PI) * 26, 4); }
      g.lineStyle(2, 0xb0b8c4, a); g.lineBetween(from.x + 14, from.y - 36, px, py - 16);
      for (let i = 0; i < 3; i++) { g.fillStyle(tint, 0.7 * a); g.fillEllipse(px - 10 + i * 10, py + 18 + ((scene.time.now / 6 + i * 13) % 26), 3, 6); }
      if ('crate' in haul) drawCrate(g, haul.crate, px, py + 14, 38); else drawBottle(g, haul.potion, px, py, 19);
      g.setAlpha(a);
    },
    onComplete: () => { g.destroy(); done(); },
  });
}
/** Water thrown up where something has happened. */
export interface Splash { x: number; y: number; t: number; big: number; c: number }
export function drawSplash(g: Phaser.GameObjects.Graphics, s: Splash, t: number): void {
  const k = (t - s.t) / (0.5 + s.big * 0.3); if (k >= 1) return;
  for (let i = 0; i < 2; i++) { const q = Math.min(1, k * (1.3 - i * 0.4)); g.lineStyle(3 * (1 - q) + 0.4, s.c, 1 - q); g.strokeEllipse(s.x, s.y, (16 + q * 74) * s.big, (8 + q * 32) * s.big); }
  for (let i = 0; i < 14; i++) { const a = i * 0.449 + s.t, v = (18 + (i * 7) % 26) * s.big, h = (26 + (i * 11) % 34) * s.big; g.fillStyle(i % 3 ? s.c : 0xffffff, 1 - k); g.fillCircle(s.x + Math.cos(a) * v * k * 1.7, s.y + Math.sin(a) * v * 0.5 * k - Math.sin(k * Math.PI) * h, (3.4 - k * 2) * s.big); }
}
