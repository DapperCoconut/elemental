import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/** Economy's palette: a navy pinstripe suit, a green banker's visor, gold coin and bullion. */
export const EC = {
  suitDeep: 0x121c33,
  suit: 0x1f2d4f,
  suitLit: 0x34497a,
  stripe: 0x5a6f9e,
  shirt: 0xf2f4f8,
  tie: 0xd23a3a,
  tieDark: 0x8e1f24,
  visor: 0x2f9e5a,
  visorLit: 0x6fdc8f,
  visorDeep: 0x17603a,
  gold: 0xf2c53d,
  goldLit: 0xfff1b0,
  goldDeep: 0xa87a18,
  green: 0x3fdc6a,
  red: 0xff4a4a,
  cash: 0x7cc47a,
  cashDeep: 0x2f6e3a,
  insure: 0x66b8ff,
  board: 0x0d1420,
  boardEdge: 0x2a3550,
  grid: 0x1d2a40,
};

/** The three stocks on the back wall: name and line colour. */
export const STOCKS = [
  { name: 'BANK', color: 0x66b8ff },
  { name: 'TECH', color: 0xc86bff },
  { name: 'FARM', color: 0x8fe05a },
] as const;

const ECONOMY_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.6, color: EC.suitDeep, alpha: 0.95 },
    { r: 6.2, color: EC.shirt, alpha: 1 },
    { r: 2.2, color: 0xffffff, alpha: 0.9, ox: -2, oy: -2.2 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: 0x12161f,
  squash: { div: 10, x: 0.7, y: 0.36 },
};

/**
 * The Economy rig: a round navy pinstripe suit with a white shirt front and a red tie, a green
 * banker's visor on top, white-gloved ball hands. `invest` (0..5) shows as gold pinstripes
 * replacing the blue ones; `insured` puts a pale blue umbrella-dome over the body.
 */
export class EconomyAvatar extends BaseAvatar {
  invest = 0;
  insured = false;
  /** 1 on a payout, decays: a gold sparkle round the body. */
  flash = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, ECONOMY_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flash = Math.max(0, this.flash - delta / 500);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(_on: boolean): void {}

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    g.fillStyle(this.tint(EC.suitDeep), 0.35 * a);
    g.fillEllipse(x, y + 19, 38, 10);
    if (this.flash > 0) {
      g.fillStyle(this.tint(EC.gold), 0.25 * this.flash * a);
      g.fillCircle(x, y, 28);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const R = 17;
    g.fillStyle(col(EC.suitDeep), alpha);
    g.fillCircle(x, y + 0.6, R + 1);
    g.fillStyle(col(EC.suit), alpha);
    g.fillCircle(x, y, R);
    // Pinstripes, gold once invested.
    const stripe = this.invest > 0 ? EC.gold : EC.stripe;
    g.lineStyle(1, col(stripe), (0.35 + this.invest * 0.1) * alpha);
    for (let i = -3; i <= 3; i++) {
      const sx = x + i * 5;
      const h = Math.sqrt(Math.max(0, R * R - (i * 5) * (i * 5))) - 1;
      g.lineBetween(sx, y - h, sx, y + h);
    }
    // Shirt front (a V under the face) and the tie.
    g.fillStyle(col(EC.shirt), alpha);
    g.fillTriangle(x - 7, y + 2, x + 7, y + 2, x, y + 16);
    g.fillStyle(col(EC.suitLit), alpha);
    g.fillTriangle(x - 7, y + 2, x - 2.5, y + 2, x - 1, y + 14);
    g.fillTriangle(x + 7, y + 2, x + 2.5, y + 2, x + 1, y + 14);
    g.fillStyle(col(EC.tie), alpha);
    g.fillTriangle(x - 2.2, y + 3, x + 2.2, y + 3, x, y + 6);
    g.fillTriangle(x - 2.4, y + 5.5, x + 2.4, y + 5.5, x, y + 15);
    g.fillStyle(col(EC.tieDark), alpha);
    g.fillCircle(x, y + 4, 1.6);
    // A soft highlight.
    g.fillStyle(0xffffff, 0.1 * alpha);
    g.fillEllipse(x - 6, y - 8, 12, 6);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // The banker's visor: a green brim over the eyes and a band round the crown.
    g.fillStyle(col(EC.visorDeep), 0.95 * alpha);
    g.fillRect(x - 14, y - 14, 28, 3);
    g.fillStyle(col(EC.visor), 0.92 * alpha);
    g.fillEllipse(x, y - 10.5, 32, 6);
    g.fillStyle(col(EC.visorLit), 0.8 * alpha);
    g.fillEllipse(x - 4, y - 11.5, 16, 2);
    // A gold coin badge on the band.
    g.fillStyle(col(EC.gold), alpha);
    g.fillCircle(x + 9, y - 13, 2);
    if (this.insured) {
      g.lineStyle(2, col(EC.insure), 0.7 * alpha);
      g.beginPath();
      g.arc(x, y - 2, 27, Math.PI * 1.08, Math.PI * 1.92);
      g.strokePath();
      g.fillStyle(col(EC.insure), 0.12 * alpha);
      g.fillCircle(x, y, 26);
    }
    if (this.flash > 0) {
      for (let i = 0; i < 5; i++) {
        const ang = this.t * 2 + i * (TAU / 5);
        const d = 22 + (1 - this.flash) * 10;
        drawSparkle(g, x + Math.cos(ang) * d, y + Math.sin(ang) * d, 3 * this.flash, col(EC.goldLit), alpha * this.flash);
      }
    }
  }

  protected emitTrail(x: number, y: number): void {
    if (Math.random() > 0.15) return;
    const s = this.scene;
    const d = s.add.circle(x, y + 4, 1.6, this.tint(EC.gold), 0.9).setDepth(3.2);
    s.tweens.add({ targets: d, y: y + 12, alpha: 0, duration: 520, onComplete: () => d.destroy() });
  }
}

export function drawSparkle(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, alpha: number): void {
  g.fillStyle(color, alpha);
  g.fillTriangle(x - r, y, x + r, y, x, y - r * 0.3);
  g.fillTriangle(x - r, y, x + r, y, x, y + r * 0.3);
  g.fillTriangle(x, y - r, x, y + r, x - r * 0.3, y);
  g.fillTriangle(x, y - r, x, y + r, x + r * 0.3, y);
}

/** A spinning coin seen edge-on as it turns: `spin` is the phase. Bigger and brighter when invested. */
export function drawCoin(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, spin: number, level: number, alpha = 1): void {
  const w = Math.max(0.18, Math.abs(Math.cos(spin)));
  g.fillStyle(col(EC.goldDeep), alpha);
  g.fillEllipse(x, y + 0.8, r * 2 * w + 1.2, r * 2 + 1.2);
  g.fillStyle(col(level >= 3 ? 0xffd75a : EC.gold), alpha);
  g.fillEllipse(x, y, r * 2 * w, r * 2);
  if (w > 0.45) {
    g.fillStyle(col(EC.goldDeep), 0.8 * alpha);
    g.fillRect(x - 0.6 * w, y - r * 0.55, 1.2 * w, r * 1.1);
    g.fillStyle(col(EC.goldLit), 0.9 * alpha);
    g.fillEllipse(x - r * 0.35 * w, y - r * 0.35, r * 0.6 * w, r * 0.45);
  }
  if (level >= 5) drawSparkle(g, x + r, y - r, 2.2, 0xffffff, alpha);
}

/** A gold bar: a trapezoid ingot with a lit top face. `ang` tilts it as it falls. */
export function drawGoldBar(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, s: number, alpha = 1): void {
  const w = 16 * s, h = 7 * s, top = 11 * s;
  g.fillStyle(col(EC.goldDeep), alpha);
  g.fillRect(x - w / 2, y - h / 2, w, h);
  g.fillStyle(col(EC.gold), alpha);
  g.fillTriangle(x - w / 2, y - h / 2, x + w / 2, y - h / 2, x + top / 2, y - h / 2 - 4 * s);
  g.fillTriangle(x - w / 2, y - h / 2, x - top / 2, y - h / 2 - 4 * s, x + top / 2, y - h / 2 - 4 * s);
  g.fillStyle(col(EC.goldLit), 0.9 * alpha);
  g.fillRect(x - top / 2 + 1, y - h / 2 - 3.6 * s, top - 2, 1.2 * s);
  g.fillStyle(col(EC.gold), alpha);
  g.fillRect(x - w / 2 + 1, y - h / 2 + 1, w - 2, h - 2);
}

/** A little pile of coins on the floor. */
export function drawCoinPile(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, t: number, alpha = 1): void {
  g.fillStyle(0x000000, 0.25 * alpha);
  g.fillEllipse(x, y + 3, 20, 6);
  const pts = [[-5, 1], [4, 2], [0, -1], [-2, -3.5], [3, -2.5]];
  for (const [dx, dy] of pts) {
    g.fillStyle(col(EC.goldDeep), alpha);
    g.fillEllipse(x + dx, y + dy + 0.8, 8.5, 4);
    g.fillStyle(col(EC.gold), alpha);
    g.fillEllipse(x + dx, y + dy, 8, 3.6);
  }
  const tw = (Math.sin(t * 5 + x) + 1) / 2;
  drawSparkle(g, x + 3, y - 5, 2 + tw * 1.5, 0xffffff, alpha * tw);
}

/** A falling bar's warning on the floor: a shrinking gold ring. */
export function drawDropMark(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, k: number): void {
  g.lineStyle(1.5, col(EC.gold), 0.25 + 0.5 * k);
  g.strokeEllipse(x, y, r * 2 * (1.4 - k * 0.4), r * (1.4 - k * 0.4));
  g.fillStyle(0x000000, 0.12 + 0.18 * k);
  g.fillEllipse(x, y, r * 1.4 * k, r * 0.7 * k);
}

export { money } from '../../ui/MoneyBar';
