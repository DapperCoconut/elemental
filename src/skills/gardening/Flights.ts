import type Phaser from 'phaser';
import { Sfx } from '../../audio';
import type { Pt } from '../../isles/IslesTypes';
import { drawToken } from '../../isles/trades/TradeArt';
import { FONT_DISPLAY } from '../../ui';
import { gather, split } from '../Pay';

/** What was won, thrown up in the air and then drawn to you: every pay-off in the garden goes through here. */

interface Flight { token: string; from: Pt; out: Pt; t: number; n: Phaser.GameObjects.Text | null }
interface Bit { x: number; y: number; vx: number; vy: number; t: number; life: number; c: number; r: number }
const OUT = 0.5, HANG = 0.22, HOME = 0.34;

export class Flights {
  private list: Flight[] = [];
  private bits: Bit[] = [];
  private g: Phaser.GameObjects.Graphics;
  constructor(private scene: Phaser.Scene, private to: () => Pt) { this.g = scene.add.graphics().setDepth(9460); }

  /** Throws these tokens out of a spot, one after the other. */
  send(tokens: readonly string[], from: Pt, high = 40): void {
    const all = gather(tokens).slice(0, 12);
    all.forEach((token, i) => {
      const [k, a, b] = split(token), n = k === 'coins' || k === 'shards' || k === 'orbs' || k === 'nuclei' || k === 'marks' ? Number(a) : b, a0 = -Math.PI / 2 + (i - (all.length - 1) / 2) * Math.min(0.62, 2.6 / all.length);
      const text = n > 1 ? this.scene.add.text(0, 0, `${n}`, { fontFamily: FONT_DISPLAY, fontSize: '15px', color: '#ffffff', stroke: '#1a1008', strokeThickness: 4 }).setOrigin(0, 0.5).setDepth(9461).setVisible(false) : null;
      this.list.push({ token, from: { x: from.x, y: from.y - 16 }, out: { x: from.x + Math.cos(a0) * 74, y: from.y - high + Math.sin(a0) * 46 }, t: -i * 0.055, n: text });
    });
  }
  /** A burst of something: soil, petals, juice. */
  burst(at: Pt, color: number, n = 16, power = 150, up = 90): void {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = power * (0.35 + Math.random() * 0.65); this.bits.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - up * (0.5 + Math.random()), t: 0, life: 0.45 + Math.random() * 0.35, c: i % 4 ? color : 0xffffff, r: 2 + Math.random() * 3.4 }); }
  }
  draw(dt: number): void {
    const { g } = this;
    g.clear();
    if (!this.list.length && !this.bits.length) return;
    const me = this.to(), home = { x: me.x, y: me.y - 24 };
    for (const b of this.bits) { b.t += dt; b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; const q = 1 - b.t / b.life; if (q > 0) { g.fillStyle(b.c, Math.min(1, q * 2)); g.fillCircle(b.x, b.y, b.r * (0.4 + q * 0.6)); } }
    this.bits = this.bits.filter((b) => b.t < b.life);
    for (const f of this.list) {
      f.t += dt;
      if (f.t < 0) continue;
      let x = f.out.x, y = f.out.y, r = 12;
      if (f.t < OUT) { const q = f.t / OUT, e = 1 - (1 - q) ** 3; x = f.from.x + (f.out.x - f.from.x) * e; y = f.from.y + (f.out.y - f.from.y) * e - Math.sin(q * Math.PI) * 18; r = 5 + 8.5 * Math.min(1, q * 1.5); } else if (f.t > OUT + HANG) {
        const q = Math.min(1, (f.t - OUT - HANG) / HOME), e = q * q * q; x = f.out.x + (home.x - f.out.x) * e; y = f.out.y + (home.y - f.out.y) * e; r = 12 - e * 5;
        for (let i = 1; i < 4; i++) { const w = Math.max(0, q - i * 0.07), we = w * w * w; g.fillStyle(0xffffff, 0.16); g.fillCircle(f.out.x + (home.x - f.out.x) * we, f.out.y + (home.y - f.out.y) * we, r * (0.8 - i * 0.16)); }
      } else y += Math.sin(f.t * 9) * 1.5;
      g.fillStyle(0xffffff, 0.16); g.fillCircle(x, y, r * 1.5);
      drawToken(g, f.token, x, y, r);
      f.n?.setVisible(true).setPosition(x + r * 0.6, y + r * 0.7).setScale(r / 12);
      if (f.t >= OUT + HANG + HOME) { f.n?.destroy(); f.n = null; f.token = ''; this.burst(home, 0xfff0b0, 4, 50, 20); Sfx.play('ui-drop'); }
    }
    this.list = this.list.filter((f) => f.token);
  }
}
