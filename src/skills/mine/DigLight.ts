import type Phaser from 'phaser';
import { H, W } from './DigFloor';

/** Darkness over a floor, with holes in it where there is light. A small canvas, stretched: soft edges cost nothing that way. */

const K = 4, KEY = 'dig-dark';
export interface Light { x: number; y: number; r: number; a?: number }

export class DigLight {
  private img: Phaser.GameObjects.Image;
  private tex: Phaser.Textures.CanvasTexture;
  /** How dark it is now, easing to what the floor asks. */
  level = 0;
  constructor(scene: Phaser.Scene) {
    if (scene.textures.exists(KEY)) scene.textures.remove(KEY);
    this.tex = scene.textures.createCanvas(KEY, W / K, H / K)!;
    this.img = scene.add.image(0, 0, KEY).setOrigin(0).setScale(K).setDepth(14).setVisible(false);
  }
  update(dark: number, tint: string, lights: Light[], dt: number): void {
    this.level += (dark - this.level) * Math.min(1, dt * 4);
    this.img.setVisible(this.level > 0.02);
    if (this.level <= 0.02) return;
    const c = this.tex.getContext();
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W / K, H / K); c.globalAlpha = this.level; c.fillStyle = tint; c.fillRect(0, 0, W / K, H / K);
    c.globalCompositeOperation = 'destination-out';
    for (const l of lights) { const x = l.x / K, y = l.y / K, r = Math.max(1, l.r / K), g = c.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, `rgba(0,0,0,${l.a ?? 1})`); g.addColorStop(0.6, `rgba(0,0,0,${(l.a ?? 1) * 0.8})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    this.tex.refresh();
  }
}
