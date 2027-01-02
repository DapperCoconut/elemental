import Phaser from 'phaser';
import { AvatarSpec, ArmHold, ArmPose, BaseAvatar, TAU } from './ElementVisuals';
import { METAL, MetalColorFn, MetalFx, Pt, bloodDrop, fillPts, strokePts, sword } from './MetalVisuals';
import type { MasterLook } from './mastery/Brush';
import { metalMaster } from './mastery/Looks2';

const KNIGHT: AvatarSpec = {
  hands: [
    { r: 11, color: METAL.crimson, alpha: 0.14 },
    { r: 8, color: METAL.shadow, alpha: 1 },
    { r: 6.6, color: METAL.steel, alpha: 1 },
    { r: 2, color: METAL.white, alpha: 0.95, ox: -2.2, oy: -2.4 },
  ],
  eyeWhite: METAL.white,
  eyePupil: METAL.shadow,
  // Gauntlets: heavy, so they lag and smear like something with weight behind them.
  squash: { div: 17, x: 0.42, y: 0.24 },
};

/** The two suits he wears, light to dark, and what trims them. */
interface Suit { hi: number; lit: number; mid: number; low: number; trim: number; trimHi: number }
const STEEL: Suit = { hi: METAL.white, lit: METAL.chrome, mid: METAL.steel, low: METAL.iron, trim: METAL.brass, trimHi: METAL.goldHi };
const BLOODSTEEL: Suit = { hi: METAL.blush, lit: METAL.rose, mid: METAL.crimson, low: METAL.gore, trim: METAL.clot, trimHi: METAL.blush };

/**
 * Metal's knight: a great helm with his eyes in the slit, a crimson plume, a breastplate, layered
 * pauldrons, and a longsword in his right gauntlet.
 *
 * - **Bloodsteel** (`armor` 0..1, how much of it is left): the whole suit turns to polished red
 *   plate, horned and spiked at the shoulder, cracking as it is beaten off him.
 * - **Mastered**: a crimson cape, gold edging on every plate, and a crown round the helm.
 */
export class MetalAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = metalMaster;
  protected formPower(): number { return this.armor > 0 ? 0.3 + Math.min(1, this.armor) * 0.7 : 0; }

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    if (layer === 'body' && this.armor > 0) this.drawWear(g, x, y, alpha);
    if (layer === 'extras' && this.swordInHand) this.drawSword(g, x, y, alpha);
  }
  /** 0 = plain steel; otherwise Bloodsteel, and how whole it is. */
  armor = 0;
  /** Bloodborne: the sword is bloodsteel too. */
  bloodSword = false;
  /** False while a swing is being drawn somewhere else. */
  swordInHand = true;
  private fx: MetalFx;
  private wasRed = false;
  private vx = 0;
  private lastX = NaN;

  constructor(scene: Phaser.Scene, tint: MetalColorFn, _owner: 'player' | 'npc' = 'player', depth = 6) {
    super(scene, tint, depth, KNIGHT);
    this.fx = new MetalFx(scene, tint);
  }

  override update(delta: number, x: number, y: number, alpha: number): void {
    const red = this.armor > 0;
    if (red !== this.wasRed) {
      this.wasRed = red;
      this.forEachHandLayer(2, (h) => h.setFillStyle(this.tint(red ? METAL.crimson : METAL.steel), 1));
      this.forEachHandLayer(3, (h) => h.setFillStyle(this.tint(red ? METAL.blush : METAL.white), 0.95));
      this.setEyeWhite(red ? METAL.goldHi : METAL.white);
    }
    if (!Number.isNaN(this.lastX) && delta > 0) this.vx += (Phaser.Math.Clamp((x - this.lastX) / delta, -0.6, 0.6) - this.vx) * 0.12;
    this.lastX = x;
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(1, (shell) => {
      if (on) shell.setStrokeStyle(1.6, this.tint(METAL.gold), 1);
      else shell.setStrokeStyle();
    });
  }

  protected emitTrail(x: number, y: number): void {
    if (this.armor > 0) this.fx.spray(x, y, 1, { speed: 40, size: 2.4, life: 380, depth: 5, color: METAL.blood });
  }

  protected extraHoldPose(hold: ArmHold, side: number, idle: ArmPose): ArmPose | null {
    // One hand out on the orb or the spear; the sword stays home in the other.
    if (hold === 'reach') return side < 0 ? { ang: this.holdAngle, dist: 32, scale: idle.scale * 1.12 } : idle;
    if (hold === 'brace') {
      const grip = 0.5 + 0.5 * Math.sin(this.t * 6);
      return { ang: this.facing + side * (0.5 + grip * 0.12), dist: 20 + grip * 4, scale: idle.scale * 1.12 };
    }
    return null;
  }

  private suit(): Suit {
    if (this.armor > 0) return this.mastered ? { ...BLOODSTEEL, trim: METAL.gold, trimHi: METAL.goldHi } : BLOODSTEEL;
    return this.mastered ? { ...STEEL, trim: METAL.gold } : STEEL;
  }

  /** Under the body: the ground glow, and the mastered cape. */
  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    const red = this.armor > 0;
    g.fillStyle(this.tint(red ? METAL.rose : METAL.crimson), a * (red ? 0.34 : 0.14));
    g.fillCircle(x, y, red ? 36 + Math.sin(this.t * 6) * 2 : 28);
    if (!this.mastered) return;
    const sway = Math.sin(this.t * 2.4) * 2.5 - this.vx * 26 - Math.cos(this.facing) * 5;
    const hem: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      hem.push({ x: x - 25 + u * 50 + sway, y: y + 33 + Math.sin(this.t * 4 + i * 1.3) * 2 - (i % 2 ? 0 : 4) });
    }
    const cape = (inset: number, c: number, al: number): void => {
      g.fillStyle(this.tint(c), al);
      fillPts(g, [{ x: x + 19 - inset, y: y - 8 }, { x: x - 19 + inset, y: y - 8 },
        ...hem.map((p) => ({ x: p.x + (p.x < x + sway ? inset : -inset), y: p.y - inset }))]);
    };
    cape(-1.8, METAL.shadow, alpha);
    cape(0, METAL.blood, alpha);
    g.lineStyle(2, this.tint(METAL.gore), alpha * 0.9);
    for (const k of [2, 4, 6]) g.lineBetween(x + (k - 4) * 4, y, hem[k].x, hem[k].y - 3);
    g.lineStyle(2, this.tint(METAL.gold), alpha);
    strokePts(g, hem);
  }

  /** The suit: helm, breastplate and pauldrons, over the sprite and under the eyes. */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const s = this.suit();
    const red = this.armor > 0;
    const c = (v: number): number => this.tint(v);
    const lean = Math.cos(this.facing) * 1.6;
    const cx = x + lean;
    const arcPts = (px: number, py: number, rx: number, ry: number, a0: number, a1: number, n = 16): Pt[] =>
      Array.from({ length: n + 1 }, (_, i) => { const q = a0 + ((a1 - a0) * i) / n; return { x: px + Math.cos(q) * rx, y: py + Math.sin(q) * ry }; });

    // The orb itself, in plate: a dark rim, the body, light from the upper left.
    g.fillStyle(c(METAL.shadow), alpha); g.fillCircle(x, y, 24.4);
    g.fillStyle(c(s.low), alpha); g.fillCircle(x, y, 23);
    g.fillStyle(c(s.mid), alpha); g.fillCircle(x - 1.4, y - 1.6, 20.6);

    // Breastplate: a keeled chest, edged, with the drop of blood he fights under.
    g.fillStyle(c(METAL.shadow), alpha * 0.85);
    fillPts(g, [{ x: x - 21, y: y + 6 }, { x: x + 21, y: y + 6 }, { x: x + 20, y: y + 10 }, { x: x - 20, y: y + 10 }]);
    g.fillStyle(c(s.lit), alpha * 0.55);
    fillPts(g, [{ x: x - 15, y: y + 11 }, { x: cx, y: y + 11 }, { x: cx, y: y + 22 }, { x: x - 8, y: y + 20 }]);
    g.lineStyle(1.2, c(s.trim), alpha);
    strokePts(g, arcPts(x, y, 21.4, 21.4, Math.PI * 0.18, Math.PI * 0.82));
    bloodDrop(g, this.tint, cx, y + 16.4, -Math.PI / 2, 3, red ? METAL.shadow : METAL.crimson, alpha);

    // Great helm: a dome down to the jaw, flared at the bottom.
    const helm: Pt[] = [...arcPts(cx, y - 4, 20.5, 19.5, Math.PI, TAU, 18),
      { x: cx + 19, y: y + 4 }, { x: cx + 12, y: y + 10 }, { x: cx, y: y + 13 }, { x: cx - 12, y: y + 10 }, { x: cx - 19, y: y + 4 }];
    g.fillStyle(c(METAL.shadow), alpha);
    fillPts(g, helm.map((p) => ({ x: cx + (p.x - cx) * 1.08, y: y - 2 + (p.y - y + 2) * 1.08 })));
    g.fillStyle(c(s.mid), alpha); fillPts(g, helm);
    g.fillStyle(c(s.low), alpha * 0.8);
    fillPts(g, [...arcPts(cx, y - 4, 20.5, 19.5, -Math.PI * 0.42, 0, 10), { x: cx + 19, y: y + 4 }, { x: cx + 12, y: y + 10 }, { x: cx, y: y + 13 }]);
    g.fillStyle(c(s.lit), alpha * 0.9);
    fillPts(g, [...arcPts(cx, y - 4, 18, 17, Math.PI * 1.04, Math.PI * 1.42, 8), ...arcPts(cx, y - 3, 13, 12.5, Math.PI * 1.42, Math.PI * 1.04, 8)]);
    g.fillStyle(c(s.hi), alpha * 0.85); g.fillEllipse(cx - 9, y - 16, 7, 3);

    // The slit his eyes look out of.
    g.fillStyle(c(s.trim), alpha); g.fillRoundedRect(cx - 17.5, y - 11.6, 35, 15, 6);
    g.fillStyle(c(METAL.shadow), alpha); g.fillRoundedRect(cx - 15.6, y - 9.8, 31.2, 11.4, 4.6);
    if (red) { g.fillStyle(c(METAL.blood), alpha * 0.5); g.fillRoundedRect(cx - 14, y - 8.4, 28, 8.4, 4); }

    // Ridge from the crown to the chin, crossing the slit as a nasal.
    g.fillStyle(c(METAL.shadow), alpha);
    fillPts(g, [{ x: cx - 2.8, y: y - 23 }, { x: cx + 2.8, y: y - 23 }, { x: cx + 2.2, y: y + 12 }, { x: cx - 2.2, y: y + 12 }]);
    g.fillStyle(c(s.trim), alpha);
    fillPts(g, [{ x: cx - 1.8, y: y - 23 }, { x: cx + 1.8, y: y - 23 }, { x: cx + 1.3, y: y + 11 }, { x: cx - 1.3, y: y + 11 }]);
    g.fillStyle(c(s.trimHi), alpha * 0.9); g.fillRect(cx - 1.4, y - 22, 1, 31);
    // Breaths punched through the cheeks.
    g.fillStyle(c(METAL.shadow), alpha);
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) g.fillCircle(cx + sd * (5.4 + i * 3.4), y + 6.4 - i * 0.7, 0.95);

    // Pauldrons: three lames each, spiked in bloodsteel.
    for (const sd of [-1, 1]) {
      const px = x + sd * 20.5, py = y + 9;
      if (red) {
        for (const [dx, dy, l] of [[3, -5, 13], [7, 0, 9]] as const) {
          g.fillStyle(c(METAL.shadow), alpha); fillPts(g, [{ x: px + sd * (dx - 5), y: py + dy }, { x: px + sd * (dx + l * 0.7), y: py + dy - l }, { x: px + sd * (dx + 4), y: py + dy + 3 }]);
          g.fillStyle(c(METAL.rose), alpha); fillPts(g, [{ x: px + sd * (dx - 3.4), y: py + dy }, { x: px + sd * (dx + l * 0.6), y: py + dy - l + 2.4 }, { x: px + sd * (dx + 2.4), y: py + dy + 2 }]);
        }
      }
      for (let i = 2; i >= 0; i--) {
        const r = 9.4 - i * 0.9, oy = i * 3.4;
        g.fillStyle(c(METAL.shadow), alpha); g.fillEllipse(px + sd * i * 0.4, py + oy, r * 2 + 2, r * 1.5 + 2);
        g.fillStyle(c(i === 0 ? s.mid : s.low), alpha); g.fillEllipse(px + sd * i * 0.4, py + oy, r * 2, r * 1.5);
      }
      g.lineStyle(1.3, c(s.trim), alpha); strokePts(g, arcPts(px, py, 8.6, 6.2, Math.PI * 0.1, Math.PI * 0.9, 8));
      g.fillStyle(c(s.hi), alpha * 0.8); g.fillEllipse(px - 2.6, py - 3, 5.4, 2.4);
    }

    if (red) {
      this.drawWear(g, x, y, alpha);
    }
  }

  private drawWear(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const c = (v: number): number => this.tint(v);
    // Beaten: cracks spread as it is taken off him, glowing at the bottom.
    const n = Math.ceil((1 - Math.min(1, this.armor)) * 5);
    for (let i = 0; i < n; i++) {
      const q = 0.7 + i * 1.31;
      const p = (r: number, o: number): Pt => ({ x: x + Math.cos(q + o) * r, y: y + Math.sin(q + o) * r });
      g.lineStyle(2.2, c(METAL.shadow), alpha); strokePts(g, [p(22, 0), p(16, 0.16), p(12, -0.06), p(8, 0.2)]);
      g.lineStyle(0.9, c(METAL.goldHi), alpha * 0.9); strokePts(g, [p(22, 0), p(16, 0.16), p(12, -0.06)]);
    }
    // A gleam passing over the plate.
    const u = (this.t * 0.45) % 1.6;
    if (u < 1) {
      const gx = x - 20 + u * 40, h = Math.sqrt(Math.max(0, 400 - (gx - x) * (gx - x)));
      g.lineStyle(3, c(METAL.white), alpha * 0.35 * Math.sin(u * Math.PI));
      g.lineBetween(gx + 3, y - h * 0.9, gx - 3, y + h * 0.9);
    }
  }

  /** Over everything: plume or horns, the crown, and the sword. */
  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const s = this.suit();
    const red = this.armor > 0;
    const c = (v: number): number => this.tint(v);
    const cx = x + Math.cos(this.facing) * 1.6;
    const back = Math.cos(this.facing) >= 0 ? -1 : 1;

    // Plume: a crest of feathers streaming off the crown, away from where he looks.
    const n = 7;
    for (const [w, col] of [[1.35, METAL.shadow], [1, red ? METAL.gore : METAL.blood], [0.55, red ? METAL.rose : METAL.crimson]] as const) {
      const top: Pt[] = [], bot: Pt[] = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const px = cx + back * (u * (this.mastered ? 43 : 37)) - this.vx * 22 * u;
        const py = y - 24 - Math.sin(u * 2.5) * 8 + u * u * 30 + Math.sin(this.t * 5 - u * 4) * 2 * u;
        const h = (2 + Math.sin(Math.min(1, u * 1.15) * Math.PI) * 6.4) * w;
        top.push({ x: px, y: py - h }); bot.push({ x: px + back * 1.5, y: py + h * (i % 2 ? 0.7 : 1.05) });
      }
      g.fillStyle(c(col), alpha); fillPts(g, top.concat(bot.reverse()));
    }
    g.fillStyle(c(s.trim), alpha); g.fillCircle(cx, y - 23, 3.4);
    g.fillStyle(c(s.trimHi), alpha); g.fillCircle(cx - 0.8, y - 23.8, 1.3);

    if (red) {
      // Horns sweeping up off the temples.
      for (const sd of [-1, 1]) for (const [o, col] of [[1.5, METAL.shadow], [0, METAL.crimson], [-1.4, METAL.blush]] as const) {
        g.fillStyle(c(col), alpha);
        fillPts(g, [{ x: cx + sd * (15 - o), y: y - 19 - o }, { x: cx + sd * (25 + o), y: y - 23 - o }, { x: cx + sd * (27 + o * 0.5), y: y - 37 - o * 2 },
          { x: cx + sd * (21 - o), y: y - 27 }, { x: cx + sd * (18 + o), y: y - 13 + o }]);
      }
    }
    if (this.mastered) {
      // A crown round the brow of the helm.
      const pts: Pt[] = [{ x: cx - 16, y: y - 13 }];
      for (let i = 0; i < 5; i++) {
        const u = -16 + i * 8;
        const lift = Math.sqrt(Math.max(0, 1 - (u / 24) ** 2)) * 4;
        pts.push({ x: cx + u, y: y - 21 - lift - (i === 2 ? 3 : 0) });
        if (i < 4) pts.push({ x: cx + u + 4, y: y - 14 - lift });
      }
      pts.push({ x: cx + 16, y: y - 13 });
      g.lineStyle(2.6, c(METAL.shadow), alpha); strokePts(g, pts, true);
      g.fillStyle(c(METAL.gold), alpha); fillPts(g, pts);
      for (const u of [-9, 0, 9]) { g.fillStyle(c(METAL.crimson), alpha); g.fillCircle(cx + u, y - 16, 1.9); g.fillStyle(c(METAL.white), alpha); g.fillCircle(cx + u - 0.6, y - 16.6, 0.6); }
    }

    this.drawSword(g, x, y, alpha);
  }

  private drawSword(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const s = this.suit(), red = this.armor > 0, c = (v: number): number => this.tint(v);
    if (this.swordInHand) {
      const h = this.handPos(1);
      // Carried point-up and outward, so it never crosses his face.
      const out = Math.atan2(h.y - y, h.x - x);
      const up = -Math.PI / 2 + (h.x >= x ? 0.5 : -0.5);
      const ang = Phaser.Math.Angle.RotateTo(up, out, 0.35);
      sword(g, this.tint, h.x - Math.cos(ang) * 5, h.y - Math.sin(ang) * 5, ang, 52, METAL.chrome, alpha, this.bloodSword, red);
      g.fillStyle(c(METAL.shadow), alpha); g.fillCircle(h.x, h.y, 4.6);
      g.fillStyle(c(s.mid), alpha); g.fillCircle(h.x, h.y, 3.6);
      g.fillStyle(c(s.hi), alpha); g.fillCircle(h.x - 1.2, h.y - 1.3, 1.1);
    }
  }
}
