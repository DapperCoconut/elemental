import Phaser from 'phaser';
import { AcidAvatar, AcidTones } from '../AcidVisuals';

/**
 * Venom, spared: the same plague doctor in the white of a god-emperor. A deep hood and a long cloak with a gold hem, a
 * riveted silver mask where the leather was, the beak plated to a gold tip, and the green only left in the eyes.
 * Worn by the keeper of the Brewing Bench; nobody can equip it.
 */

const W = { cloth: 0xf2f0ea, fold: 0xc9c6c0, deep: 0x8b8a94, dark: 0x2b2a34, silver: 0xb9c2cc, silverHi: 0xf4f8fb, silverLo: 0x6d7682, gold: 0xe0b84a, goldHi: 0xfff0a8, goldLo: 0x8f6a1c, eye: 0x9affa0 };
const TONES: AcidTones = { rind: W.deep, body: W.fold, live: W.cloth, hot: W.eye, wet: 0xffffff };
type G = Phaser.GameObjects.Graphics;
const P = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);

export class EmperorAvatar extends AcidAvatar {
  protected readonly masterForm = null;
  constructor(scene: Phaser.Scene, depth = 6) {
    super(scene, (c) => c, TONES, depth);
  }

  protected emitTrail(): void { /* Clean hands now. */ }

  /** Behind the orb: a circle of light, then the cloak falling away to both sides. */
  protected drawGlow(g: G, x: number, y: number, a: number): void {
    const alpha = Math.min(1, a * 1.5);
    for (let i = 3; i >= 1; i--) { g.fillStyle(0xfffbe0, a * 0.07); g.fillCircle(x, y - 8, 22 + i * 7); }
    g.lineStyle(1.4, W.gold, alpha * 0.75); g.strokeCircle(x, y - 10, 33);
    for (let i = 0; i < 12; i++) {
      const r = (i / 12) * Math.PI * 2 + this.t * 0.12, n = i % 3 ? 36 : 40;
      g.lineBetween(x + Math.cos(r) * 33, y - 10 + Math.sin(r) * 33, x + Math.cos(r) * n, y - 10 + Math.sin(r) * n);
    }
    const s = Math.sin(this.t * 1.4) * 1.6;
    const cloak = [P(x - 15, y - 14), P(x + 15, y - 14), P(x + 23, y + 4), P(x + 28 + s, y + 27), P(x + 14, y + 24), P(x + s * 0.5, y + 28), P(x - 14, y + 24), P(x - 28 + s, y + 27), P(x - 23, y + 4)];
    g.fillStyle(W.fold, alpha); g.fillPoints(cloak, true);
    g.fillStyle(W.cloth, alpha); g.fillPoints([P(x - 14, y - 13), P(x - 3, y - 13), P(x - 10, y + 24), P(x - 27 + s, y + 26), P(x - 22, y + 4)], true);
    g.lineStyle(1.2, W.deep, alpha * 0.55);
    for (const k of [-17, -8, 9, 18]) g.lineBetween(x + k * 0.7, y + 4, x + k * 1.15 + s, y + 24);
    g.lineStyle(2.4, W.gold, alpha); g.strokePoints(cloak.slice(3, 8), false);
  }

  /** Over the orb and under the eyes: plate, collar, hood, mask, beak. */
  protected drawBody(g: G, x: number, y: number, _a: number, alpha: number): void {
    const fx = Math.cos(this.facing), fy = Math.sin(this.facing);
    const cx = x + fx * 2.4, cy = y - 4 + fy * 2 + Math.sin(this.t * 2.6) * 1.1;
    // The orb itself goes white, shaded underneath.
    g.fillStyle(W.fold, alpha); g.fillCircle(x, y, 20);
    g.fillStyle(W.cloth, alpha); g.fillCircle(x - 1.4, y - 1.8, 18);
    // Breastplate and its gold band.
    g.fillStyle(W.silverLo, alpha); g.fillPoints([P(x - 13, y + 7), P(x + 13, y + 7), P(x + 10, y + 16), P(x, y + 20), P(x - 10, y + 16)], true);
    g.fillStyle(W.silver, alpha); g.fillPoints([P(x - 12, y + 7), P(x + 1, y + 7), P(x - 1, y + 18.5), P(x - 9.5, y + 15)], true);
    // The hood: a peaked cowl, dark inside.
    const hood = [P(cx - 21, y + 7), P(cx - 22, y - 7), P(cx - 15, y - 20), P(cx - fx * 3, y - 29), P(cx + 15, y - 20), P(cx + 22, y - 7), P(cx + 21, y + 7), P(cx + 13, y + 11), P(cx - 13, y + 11)];
    g.fillStyle(W.fold, alpha); g.fillPoints(hood, true);
    g.fillStyle(W.cloth, alpha); g.fillPoints([hood[0], hood[1], hood[2], hood[3], P(cx - 2, y - 17), P(cx - 13, y - 9), P(cx - 14, y + 9)], true);
    g.lineStyle(1.2, W.deep, alpha * 0.6); g.lineBetween(cx + 6, y - 23, cx + 17, y - 4); g.lineBetween(cx - 7, y - 23, cx - 18, y - 5);
    g.fillStyle(W.dark, alpha); g.fillEllipse(cx, cy + 1, 34, 27);
    g.lineStyle(2, W.gold, alpha); g.strokeEllipse(cx, cy + 1, 35, 28);
    // The mask: a silver plate, brow heavy, two rivets a side.
    const mask = [P(cx - 14.5, cy - 7), P(cx, cy - 10), P(cx + 14.5, cy - 7), P(cx + 13, cy + 5), P(cx + 6, cy + 10), P(cx - 6, cy + 10), P(cx - 13, cy + 5)];
    g.fillStyle(W.silver, alpha); g.fillPoints(mask, true);
    g.fillStyle(W.silverHi, alpha * 0.85); g.fillPoints([P(cx - 13.5, cy - 6.5), P(cx, cy - 9.3), P(cx + 5, cy - 8.2), P(cx - 7, cy + 6), P(cx - 12, cy + 4)], true);
    g.lineStyle(1.1, W.silverLo, alpha); g.strokePoints(mask, true, true); g.lineBetween(cx, cy - 9, cx, cy - 3);
    for (const s of [-1, 1]) {
      g.fillStyle(W.dark, alpha); g.fillCircle(cx + s * 7.2, cy, 5.7);
      g.fillStyle(W.eye, alpha * 0.4); g.fillCircle(cx + s * 7.2, cy, 5.2);
      g.lineStyle(1.8, W.gold, alpha); g.strokeCircle(cx + s * 7.2, cy, 5.9);
      g.lineStyle(2.2, W.silverLo, alpha); g.lineBetween(cx + s * 2.2, cy - 5, cx + s * 13, cy - 7.4);
      g.fillStyle(W.silverLo, alpha); g.fillCircle(cx + s * 11, cy + 5, 1.1); g.fillCircle(cx + s * 7.4, cy + 7.6, 1.1);
    }
    // The beak, plated, with a gold tip.
    const bx = cx, by = cy + 5.5, tx = bx + fx * 25, ty = by + 15 + fy * 8, w = 6.6;
    const at = (k: number): Phaser.Geom.Point => P(bx + (tx - bx) * k, by + (ty - by) * k);
    g.fillStyle(W.silverLo, alpha); g.fillTriangle(bx + w, by, tx, ty + 1.6, bx - w, by);
    g.fillStyle(W.silverHi, alpha); g.fillTriangle(bx + w * 0.3, by - 0.6, tx, ty, bx - w, by - 0.6);
    const t = at(0.62), tw = w * 0.4;
    g.fillStyle(W.goldLo, alpha); g.fillTriangle(t.x + tw, t.y, tx, ty + 1.8, t.x - tw, t.y);
    g.fillStyle(W.goldHi, alpha); g.fillTriangle(t.x + tw * 0.2, t.y - 0.4, tx, ty, t.x - tw, t.y - 0.4);
    g.lineStyle(1, W.silverLo, alpha); for (const k of [0.25, 0.45]) { const q = at(k), h = w * (1 - k); g.lineBetween(q.x - h, q.y, q.x + h, q.y); }
    g.lineStyle(2.2, W.gold, alpha); g.lineBetween(bx + w, by, bx - w, by);
  }

  /** Shoulders, clasps and a slow fall of light. The syringe stays under the bench. */
  protected drawExtras(g: G, x: number, y: number, _a: number, alpha: number): void {
    for (const s of [-1, 1]) {
      g.fillStyle(W.goldLo, alpha); g.fillCircle(x + s * 17, y + 9, 5.2);
      g.fillStyle(W.gold, alpha); g.fillCircle(x + s * 17, y + 8.4, 4.4);
      g.fillStyle(W.eye, alpha); g.fillCircle(x + s * 17, y + 8.4, 1.9);
      g.fillStyle(W.goldHi, alpha); g.fillCircle(x + s * 17 - 1.4, y + 6.8, 1);
    }
    for (let i = 0; i < 6; i++) {
      const k = (this.t * 0.16 + i / 6) % 1;
      g.fillStyle(W.goldHi, alpha * 0.8 * Math.sin(k * Math.PI)); g.fillCircle(x - 34 + ((i * 41) % 68), y - 34 + k * 56, 1.1);
    }
  }
}
