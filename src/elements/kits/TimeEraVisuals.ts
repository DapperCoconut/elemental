import Phaser from 'phaser';
import { BaseAvatar, TAU, type AvatarSpec, type ColorFn, mixRgb } from './ElementVisuals';
import { timeHand, type TimeTones } from './TimeVisuals';
import { TIME_ERAS, type TimeEraId } from '../../data/TimeEras';
import type { MasterLook } from './mastery/Brush';
import { timeMaster } from './mastery/Looks1';

type G = Phaser.GameObjects.Graphics;
type Pt = { x: number; y: number };

/**
 * Time's evolving look (revamp 2026-12-14). Each era is the same character — a plain orb in the
 * era's colour, two ball fists, tracking eyes — under one era-appropriate piece of headwear, with
 * a brass stopwatch strapped on its back in every era. The rest of this file paints the eras'
 * weapons, the time bubbles, the Anomaly and Full Stop.
 */

/** Fixed inks shared by every era. */
export const ERA_INK = {
  blue: 0x55aaff,
  blueDeep: 0x1a3c78,
  yellow: 0xffd84a,
  yellowDeep: 0x8a6410,
  toxin: 0x9cff4a,
  hex: 0xd08aff,
  brass: 0xb8862b,
  brassLit: 0xffe08a,
  steel: 0x9aa0ab,
  iron: 0x4a4e58,
  wood: 0x8a5a2a,
  woodDark: 0x4e3016,
  white: 0xffffff,
  night: 0x1a1208,
  red: 0xdd2233,
  laserPurple: 0xb050ff,
  laserRed: 0xff3355,
} as const;

/** The era's tones as the `TimeFx` effects want them (dark → bright). */
export function eraTones(i: number): TimeTones {
  const t = TIME_ERAS[Phaser.Math.Clamp(i, 0, TIME_ERAS.length - 1)].tones;
  return { shell: t.shell, body: t.body, lit: t.mid, hot: t.light, spark: 0xffffff };
}

const AVATAR: AvatarSpec = {
  hands: [
    { r: 10, color: 0xc8743a, alpha: 0.26 },
    { r: 6.6, color: 0xc8743a, alpha: 0.95 },
    { r: 3.5, color: 0xf0b070, alpha: 1 },
    { r: 1.4, color: 0xffffff, alpha: 1, ox: -2.2, oy: -2.2 },
  ],
  eyeWhite: 0xfff6e0,
  eyePupil: 0x1a1208,
  squash: { div: 15, x: 0.4, y: 0.2 },
};

/** Stars and polygons. */
function star(g: G, x: number, y: number, r: number, n: number, inner = 0.45, rot = -Math.PI / 2): void {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const rr = i % 2 === 0 ? r : r * inner;
    const a = rot + (i / (n * 2)) * TAU;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fillPath();
}

function poly(g: G, pts: Pt[]): void {
  g.fillPoints(pts.map((p) => new Phaser.Geom.Point(p.x, p.y)), true);
}

/** A point `d` along `a` and `s` sideways from (x, y). */
function at(x: number, y: number, a: number, d: number, s = 0): Pt {
  return { x: x + Math.cos(a) * d - Math.sin(a) * s, y: y + Math.sin(a) * d + Math.cos(a) * s };
}

/** A thick line as a quad. */
function bar(g: G, x1: number, y1: number, x2: number, y2: number, w: number): void {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const h = w / 2;
  poly(g, [at(x1, y1, a, 0, -h), at(x2, y2, a, 0, -h), at(x2, y2, a, 0, h), at(x1, y1, a, 0, h)]);
}

/** The brass stopwatch every era wears on its back. */
export function drawStopwatch(g: G, tint: ColorFn, x: number, y: number, r: number, t: number, alpha: number, frozen: boolean): void {
  g.fillStyle(tint(ERA_INK.night), 0.5 * alpha);
  g.fillCircle(x + 1, y + 1.5, r + 1.5);
  g.fillStyle(tint(ERA_INK.brass), alpha);
  g.fillCircle(x, y, r + 1.4);
  // Crown and the two pushers.
  g.fillRect(x - 1.6, y - r - 4.5, 3.2, 3.4);
  g.fillCircle(x, y - r - 5, 2);
  g.fillStyle(tint(ERA_INK.brassLit), alpha);
  g.fillCircle(x + Math.cos(-2.2) * (r + 2.2), y + Math.sin(-2.2) * (r + 2.2), 1.5);
  g.fillCircle(x + Math.cos(-0.95) * (r + 2.2), y + Math.sin(-0.95) * (r + 2.2), 1.5);
  g.fillStyle(tint(0xfff8e8), alpha);
  g.fillCircle(x, y, r);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.fillStyle(tint(ERA_INK.night), (i % 3 === 0 ? 0.85 : 0.45) * alpha);
    g.fillCircle(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78, i % 3 === 0 ? 0.9 : 0.5);
  }
  const sweep = frozen ? -Math.PI / 2 : t * 3 - Math.PI / 2;
  g.fillStyle(tint(ERA_INK.red), alpha);
  timeHand(g, x, y, sweep, r * 0.85, 0.9, 0.25);
  g.fillStyle(tint(ERA_INK.night), alpha);
  timeHand(g, x, y, t * 0.25 - Math.PI / 2, r * 0.55, 1.1, 0.2);
  g.fillCircle(x, y, 1.1);
}

/**
 * The Time character in its current era. `setEra` swaps body colour, fists and headwear; the
 * stopwatch on the back stays. Mastered: white eyes, wider rimmed fists, a gold clock ring
 * underfoot and the stopwatch turns gold-faced.
 */
export class TimeEraAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = timeMaster;

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    if (layer === 'extras') this.drawExtras(g, x, y, a, alpha); // The era's headgear stays on.
  }
  private era = -1;
  private frozen = false;

  constructor(scene: Phaser.Scene, tint: ColorFn, era = 0, depth = 6) {
    super(scene, tint, depth, AVATAR);
    this.setEra(era);
  }

  setEra(i: number): void {
    if (i === this.era) return;
    this.era = i;
    this.paintHands();
  }

  setFrozen(on: boolean): void {
    if (on === this.frozen) return;
    this.frozen = on;
    this.paintHands();
  }

  /** Dynasty's smoke bomb: the kit already passes alpha 0, so nothing to do beyond the API. */
  setHidden(_on: boolean): void {}

  private get id(): TimeEraId { return TIME_ERAS[Math.max(0, this.era)].id; }
  private get tones() { return TIME_ERAS[Math.max(0, this.era)].tones; }

  private paintHands(): void {
    const tn = this.tones;
    const grey = (c: number): number => (this.frozen ? mixRgb(c, 0x9a9aa4, 0.65) : c);
    this.forEachHandLayer(0, (h) => h.setFillStyle(this.tint(grey(tn.mid)), this.mastered ? 0.36 : 0.26));
    this.forEachHandLayer(1, (h) => h.setFillStyle(this.tint(grey(tn.mid)), 0.95));
    this.forEachHandLayer(2, (h) => h.setFillStyle(this.tint(grey(tn.light)), 1));
  }

  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? 0xffffff : 0xfff6e0);
    this.forEachHandLayer(0, (h) => h.setRadius(on ? 14 : 10));
    this.forEachHandLayer(1, (h) => { if (on) h.setStrokeStyle(1.5, this.tint(0xffe08a), 0.9); else h.setStrokeStyle(); });
    this.paintHands();
  }

  protected drawGlow(g: G, x: number, y: number, a: number, alpha: number): void {
    const tn = this.tones;
    g.fillStyle(this.tint(tn.mid), a * 0.22 * this.intensity);
    g.fillCircle(x, y, 28 * this.intensity);
    g.fillStyle(this.tint(tn.shell), a * 0.22);
    g.fillEllipse(x, y + 9, 36, 13);
    if (this.mastered) {
      const cy = y + 12;
      const spin = this.frozen ? 0 : this.t * 0.4;
      g.lineStyle(2, this.tint(0xffd84a), a * 0.7);
      g.strokeEllipse(x, cy, 64, 22);
      for (let i = 0; i < 12; i++) {
        const ang = spin + (i / 12) * TAU;
        g.fillStyle(this.tint(i % 3 === 0 ? 0xffffff : 0xffd84a), a * (i % 3 === 0 ? 0.95 : 0.6));
        g.fillCircle(x + Math.cos(ang) * 32, cy + Math.sin(ang) * 11, i % 3 === 0 ? 1.9 : 1.1);
      }
    }
    // The stopwatch, strapped on the back: it sits behind the body, off the shoulder away from the aim.
    const back = this.facing + Math.PI;
    const side = Math.cos(back) >= 0 ? 1 : -1;
    const sx = x + side * 15 + Math.cos(back) * 4, sy = y - 13;
    g.lineStyle(2, this.tint(ERA_INK.woodDark), 0.8 * alpha);
    g.lineBetween(x - side * 12, y - 6, sx, sy + 6);
    drawStopwatch(g, this.tint, sx, sy, 8, this.t, alpha, this.frozen);
  }

  /** The body orb, repainted in the era's colour over the baked sprite. */
  protected drawBody(g: G, x: number, y: number, _a: number, alpha: number): void {
    const tn = this.tones;
    const grey = (c: number): number => (this.frozen ? mixRgb(c, 0x9a9aa4, 0.65) : c);
    g.fillStyle(this.tint(grey(tn.rim)), alpha);
    g.fillCircle(x, y, 22.5);
    g.fillStyle(this.tint(grey(tn.shell)), alpha);
    g.fillCircle(x, y, 20);
    g.fillStyle(this.tint(grey(tn.body)), alpha);
    g.fillCircle(x, y + 1, 16.5);
    g.fillStyle(this.tint(grey(tn.mid)), alpha);
    g.fillCircle(x, y + 2.5, 12.5);
    g.fillStyle(this.tint(grey(tn.light)), 0.5 * alpha);
    g.fillEllipse(x, y + 7, 16, 8);
    g.lineStyle(2.2, this.tint(grey(tn.light)), 0.85 * alpha);
    g.strokeCircle(x, y, 21);
    g.lineStyle(1.8, this.tint(grey(tn.light)), 0.5 * alpha);
    g.beginPath();
    g.arc(x, y, 18.5, Math.PI * 1.15, Math.PI * 1.85);
    g.strokePath();
    g.fillStyle(0xffffff, 0.8 * alpha);
    g.fillEllipse(x - 6.5, y - 8, 8, 5);
    // A fine chapter ring: twelve hour marks round the rim, in every era.
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * TAU - Math.PI / 2;
      g.fillStyle(this.tint(grey(tn.shell)), (i % 3 === 0 ? 0.6 : 0.35) * alpha);
      g.fillCircle(x + Math.cos(ang) * 17.6, y + Math.sin(ang) * 17.6, i % 3 === 0 ? 1.1 : 0.6);
    }
  }

  protected drawExtras(g: G, x: number, y: number, a: number, alpha: number): void {
    const tn = this.tones;
    const m = this.mastered;
    const tilt = Math.cos(this.facing) * 0.12;
    const top = y - 18;
    const cx = x + tilt * 6;
    const c = (v: number): number => this.tint(this.frozen ? mixRgb(v, 0x9a9aa4, 0.6) : v);
    switch (this.id) {
      case 'tribal': {
        // Headband of hide with a bone bead and three feathers fanned behind.
        for (let i = 0; i < 3; i++) {
          const fa = -Math.PI / 2 + (i - 1) * 0.42 + Math.sin(this.t * 2 + i) * 0.05;
          const base = at(cx, top + 4, fa, 2);
          g.fillStyle(c(i === 1 ? tn.accent : 0xd04030), alpha);
          poly(g, [at(base.x, base.y, fa, 0, -2.6), at(base.x, base.y, fa, 16, -1.6), at(base.x, base.y, fa, 19, 0), at(base.x, base.y, fa, 16, 1.6), at(base.x, base.y, fa, 0, 2.6)]);
          g.lineStyle(0.8, c(ERA_INK.night), 0.5 * alpha);
          const tip = at(base.x, base.y, fa, 17);
          g.lineBetween(base.x, base.y, tip.x, tip.y);
        }
        g.fillStyle(c(tn.shell), alpha);
        g.fillRoundedRect(cx - 18, top + 2, 36, 6, 3);
        g.fillStyle(c(tn.accent), alpha);
        for (let i = -2; i <= 2; i++) g.fillRect(cx + i * 6 - 1.2, top + 3.5, 2.4, 3);
        g.fillStyle(c(0xf2e8d0), alpha);
        g.fillEllipse(cx + 12, top + 5, 7, 3.4);
        break;
      }
      case 'farmer': {
        // Straw hat: a wide flat brim and a low crown, with a wheat stalk in the band.
        g.fillStyle(c(0x8a6a2a), 0.4 * alpha);
        g.fillEllipse(cx, top + 6, 56, 12);
        g.fillStyle(c(0xe8c870), alpha);
        g.fillEllipse(cx, top + 4, 54, 11);
        g.fillStyle(c(0xd4b050), alpha);
        g.fillRoundedRect(cx - 12, top - 8, 24, 12, 5);
        g.fillStyle(c(0xb83a2a), alpha);
        g.fillRect(cx - 12, top, 24, 3);
        g.lineStyle(0.8, c(0xb89040), 0.7 * alpha);
        for (let i = -3; i <= 3; i++) g.lineBetween(cx + i * 7, top + 1, cx + i * 7.6, top + 8);
        g.lineStyle(1.2, c(tn.accent), alpha);
        g.lineBetween(cx + 9, top + 1, cx + 17, top - 12);
        g.fillStyle(c(tn.accent), alpha);
        for (let i = 0; i < 4; i++) g.fillEllipse(cx + 11 + i * 1.8, top - 3 - i * 2.8, 2.6, 1.6);
        break;
      }
      case 'medieval': {
        // Wizard's hat: a tall cone bent at the tip, sewn with stars.
        const bend = Math.sin(this.t * 1.5) * 3 + tilt * 10;
        g.fillStyle(c(tn.shell), alpha);
        g.fillEllipse(cx, top + 4, 46, 10);
        g.fillStyle(c(tn.body), alpha);
        poly(g, [{ x: cx - 14, y: top + 3 }, { x: cx + 14, y: top + 3 }, { x: cx + 4 + bend * 0.4, y: top - 20 }, { x: cx + 12 + bend, y: top - 30 }, { x: cx - 2 + bend * 0.3, y: top - 22 }]);
        g.fillStyle(c(tn.accent), alpha);
        g.fillRect(cx - 13, top - 1, 26, 3.4);
        star(g, cx - 4, top - 9, 3, 5);
        star(g, cx + 5, top - 16, 2.2, 5);
        g.fillCircle(cx + 12 + bend, top - 30, 2);
        break;
      }
      case 'viking': {
        // Iron helmet with a nasal guard and two curved horns.
        for (const sd of [-1, 1]) {
          g.fillStyle(c(0xf2e6c8), alpha);
          const b0 = { x: cx + sd * 15, y: top + 2 };
          poly(g, [b0, { x: b0.x + sd * 8, y: b0.y - 6 }, { x: b0.x + sd * 12, y: b0.y - 16 }, { x: b0.x + sd * 7, y: b0.y - 10 }, { x: b0.x - sd * 1, y: b0.y - 5 }]);
          g.fillStyle(c(0xc8b890), alpha);
          g.fillCircle(b0.x, b0.y - 2, 3);
        }
        g.fillStyle(c(ERA_INK.iron), alpha);
        g.beginPath();
        g.arc(cx, top + 6, 17, Math.PI, 0);
        g.closePath();
        g.fillPath();
        g.fillStyle(c(ERA_INK.steel), alpha);
        g.fillRect(cx - 17, top + 3, 34, 4);
        g.fillRect(cx - 1.6, top - 10, 3.2, 20);
        g.fillStyle(c(0xffffff), 0.35 * alpha);
        g.fillEllipse(cx - 7, top - 4, 8, 4);
        break;
      }
      case 'roman': {
        // A laurel wreath; the galea goes over it while it lasts (drawn by the arsenal).
        g.lineStyle(2, c(0x6a8a2a), alpha);
        g.beginPath();
        g.arc(cx, top + 8, 15, Math.PI * 1.08, Math.PI * 1.92);
        g.strokePath();
        g.fillStyle(c(m ? 0xffd84a : 0x8ab040), alpha);
        for (let i = 0; i < 9; i++) {
          const la = Math.PI * 1.1 + (i / 8) * Math.PI * 0.8;
          const p = { x: cx + Math.cos(la) * 15, y: top + 8 + Math.sin(la) * 15 };
          g.fillEllipse(p.x, p.y - 1.5, 4.2, 2.4);
        }
        break;
      }
      case 'dynasty': {
        // A dark headband with a jade plate, its long red tails streaming behind.
        const back = this.facing + Math.PI;
        for (let k = 0; k < 2; k++) {
          const wob = Math.sin(this.t * 6 + k) * 3;
          const s0 = { x: cx + Math.cos(back) * 14, y: top + 6 };
          g.fillStyle(c(ERA_INK.red), alpha);
          poly(g, [s0, at(s0.x, s0.y, back + (k - 0.5) * 0.5, 18, wob), at(s0.x, s0.y, back + (k - 0.5) * 0.5, 20, wob + 3), { x: s0.x, y: s0.y + 3 }]);
        }
        g.fillStyle(c(0x1a1a22), alpha);
        g.fillRoundedRect(cx - 19, top + 3, 38, 7, 3);
        g.fillStyle(c(tn.light), alpha);
        g.fillRoundedRect(cx - 5, top + 3.5, 10, 6, 2);
        g.fillStyle(c(tn.shell), alpha);
        star(g, cx, top + 6.5, 2.4, 4, 0.4, 0);
        break;
      }
      case 'renaissance': {
        // A soft beret slouched to one side, with a long feather.
        g.fillStyle(c(0x7a1a3a), alpha);
        g.fillEllipse(cx + 3, top + 1, 40, 14);
        g.fillStyle(c(0x9a2a4a), alpha);
        g.fillEllipse(cx + 1, top - 1, 34, 10);
        g.fillStyle(c(tn.accent), alpha);
        g.fillCircle(cx - 10, top + 2, 2.4);
        g.fillStyle(c(0xf0f0e0), alpha);
        const sway = Math.sin(this.t * 2.4) * 0.08;
        const fa = -2.5 + sway;
        poly(g, [at(cx - 10, top + 1, fa, 0, -2), at(cx - 10, top + 1, fa, 22, -3), at(cx - 10, top + 1, fa, 28, 0), at(cx - 10, top + 1, fa, 22, 2.5)]);
        break;
      }
      case 'cowboy': {
        const sc = m ? 1.12 : 1;
        g.fillStyle(c(ERA_INK.night), 0.35 * alpha);
        g.fillEllipse(cx, top + 5, 54 * sc, 11 * sc);
        g.fillStyle(c(0x6a4020), alpha);
        g.fillEllipse(cx, top + 3, 52 * sc, 10 * sc);
        g.fillStyle(c(0x7a4c26), alpha);
        g.fillRoundedRect(cx - 11 * sc, top - 11 * sc, 22 * sc, 14 * sc, 5);
        g.fillStyle(c(ERA_INK.night), 0.5 * alpha);
        g.fillRect(cx - 1.3, top - 9 * sc, 2.6, 9 * sc);
        g.fillStyle(c(tn.accent), alpha);
        g.fillRect(cx - 11 * sc, top - 2, 22 * sc, 3.2);
        if (m) { g.fillStyle(c(0xffd84a), alpha); star(g, cx - 4, top - 0.5, 4, 5); }
        break;
      }
      case 'worldwar': {
        // Brodie helmet: a wide shallow steel dish with a rim and a chinstrap.
        g.fillStyle(c(0x3e4622), alpha);
        g.fillEllipse(cx, top + 6, 50, 11);
        g.fillStyle(c(0x56602e), alpha);
        g.beginPath();
        g.arc(cx, top + 6, 17, Math.PI, 0);
        g.closePath();
        g.fillPath();
        g.fillStyle(c(0x6e7a3e), alpha);
        g.fillEllipse(cx - 5, top - 2, 14, 6);
        g.lineStyle(1.2, c(0x2a2a1a), 0.7 * alpha);
        g.lineBetween(cx - 15, top + 8, cx - 12, top + 22);
        g.lineBetween(cx + 15, top + 8, cx + 12, top + 22);
        break;
      }
      case 'modern': {
        // A cap worn backwards and a headset with a boom mic.
        g.fillStyle(c(0x22262e), alpha);
        g.beginPath();
        g.arc(cx, top + 6, 16, Math.PI, 0);
        g.closePath();
        g.fillPath();
        const back = Math.cos(this.facing) >= 0 ? -1 : 1;
        g.fillEllipse(cx + back * 16, top + 5, 16, 5);
        g.fillStyle(c(tn.accent), alpha);
        g.fillCircle(cx, top - 9, 2);
        g.lineStyle(2, c(0x111111), alpha);
        g.beginPath();
        g.arc(cx, top + 10, 19, Math.PI * 1.05, Math.PI * 1.95);
        g.strokePath();
        g.fillStyle(c(0x333a44), alpha);
        g.fillCircle(cx - 19, top + 12, 4);
        g.fillCircle(cx + 19, top + 12, 4);
        g.lineStyle(1.2, c(0x333a44), alpha);
        g.lineBetween(cx - 19, top + 14, cx - 10, top + 26);
        g.fillStyle(c(tn.accent), alpha);
        g.fillCircle(cx - 10, top + 26, 1.6);
        break;
      }
      case 'future': {
        // A glowing visor band across the brow and an antenna with a pulsing light.
        const p = 0.6 + 0.4 * Math.sin(this.t * 5);
        g.fillStyle(c(0x1a1030), alpha);
        g.fillRoundedRect(cx - 20, top + 5, 40, 8, 4);
        g.fillStyle(c(tn.accent), (0.6 + 0.4 * p) * alpha);
        g.fillRoundedRect(cx - 17, top + 7, 34, 4, 2);
        g.lineStyle(1.4, c(0xc0c8d8), alpha);
        g.lineBetween(cx + 10, top + 5, cx + 14, top - 12);
        g.fillStyle(c(tn.accent), a * p + 0.3);
        g.fillCircle(cx + 14, top - 13, 2.6);
        break;
      }
    }
  }
}

// ── Bubbles ───────────────────────────────────────────────────────────────────

export function drawBubble(
  gg: G, ag: G, tint: ColorFn, x: number, y: number, r: number, kind: 'blue' | 'yellow', t: number,
  fade: number, flip: number, focus: number, primed: boolean, aura = false,
): void {
  if (r <= 1) return;
  const main = kind === 'blue' ? ERA_INK.blue : ERA_INK.yellow;
  const deep = kind === 'blue' ? ERA_INK.blueDeep : ERA_INK.yellowDeep;
  const a = Phaser.Math.Clamp(fade, 0, 1);
  gg.fillStyle(tint(main), (aura ? 0.1 : 0.14) * a);
  gg.fillCircle(x, y, r);
  gg.fillStyle(tint(deep), 0.1 * a);
  gg.fillCircle(x, y + r * 0.15, r * 0.8);
  // Hour ticks round the rim, and a slow (blue) or quick (yellow) hand sweeping inside.
  const speed = kind === 'blue' ? 0.35 : 2.2;
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * TAU;
    const big = i % 3 === 0;
    gg.lineStyle(big ? 2 : 1, tint(main), (big ? 0.55 : 0.35) * a);
    gg.lineBetween(x + Math.cos(ang) * (r - (big ? 9 : 5)), y + Math.sin(ang) * (r - (big ? 9 : 5)), x + Math.cos(ang) * (r - 1), y + Math.sin(ang) * (r - 1));
  }
  if (!aura) {
    gg.fillStyle(tint(main), 0.3 * a);
    timeHand(gg, x, y, t * speed - Math.PI / 2, r * 0.7, 3, 0.18);
    gg.fillStyle(tint(main), 0.22 * a);
    timeHand(gg, x, y, t * speed / 12 - Math.PI / 2, r * 0.45, 3.6, 0.18);
  }
  // The skin of the bubble, over everything on it.
  ag.lineStyle(aura ? 1.5 : 2.4, tint(main), (aura ? 0.55 : 0.75) * a);
  if (aura) {
    for (let i = 0; i < 16; i++) {
      const s = (i / 16) * TAU + t * (kind === 'blue' ? -0.5 : 1.5);
      ag.beginPath();
      ag.arc(x, y, r, s, s + TAU / 32);
      ag.strokePath();
    }
  } else {
    ag.strokeCircle(x, y, r);
  }
  ag.lineStyle(1.4, tint(0xffffff), 0.35 * a);
  ag.beginPath();
  ag.arc(x, y, r * 0.86, Math.PI * 1.1, Math.PI * 1.45);
  ag.strokePath();
  if (flip > 0) {
    ag.lineStyle(4 * flip, tint(0xffffff), 0.7 * flip);
    ag.strokeCircle(x, y, r * (1 + (1 - flip) * 0.15));
  }
  if (focus > 0) {
    ag.lineStyle(3, tint(0xffdd88), 0.85 * a);
    ag.beginPath();
    ag.arc(x, y, r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, focus));
    ag.strokePath();
  }
  if (primed) {
    const p = 0.5 + 0.5 * Math.sin(t * 10);
    ag.lineStyle(2, tint(0xffffff), (0.3 + 0.4 * p) * a);
    ag.strokeCircle(x, y, r + 3 + p * 3);
  }
}

// ── Anomaly ───────────────────────────────────────────────────────────────────

/** An arc (a crescent of time, wide) or a cusp (a narrow, sharp spike), flying along `ang`. */
export function drawWave(g: G, tint: ColorFn, tones: TimeTones, x: number, y: number, ang: number, cusp: boolean, k: number, t: number): void {
  const fade = 1 - Math.max(0, (k - 0.8) / 0.2);
  if (cusp) {
    const len = 34, w = 9;
    g.fillStyle(tint(ERA_INK.toxin), 0.35 * fade);
    poly(g, [at(x, y, ang, -len * 1.3, 0), at(x, y, ang, -len * 0.2, -w * 1.4), at(x, y, ang, len * 0.7, 0), at(x, y, ang, -len * 0.2, w * 1.4)]);
    g.fillStyle(tint(tones.hot), 0.95 * fade);
    poly(g, [at(x, y, ang, -len, 0), at(x, y, ang, -len * 0.25, -w), at(x, y, ang, len * 0.6, 0), at(x, y, ang, -len * 0.25, w)]);
    g.fillStyle(tint(0xffffff), fade);
    poly(g, [at(x, y, ang, -len * 0.5, 0), at(x, y, ang, -len * 0.2, -w * 0.4), at(x, y, ang, len * 0.5, 0), at(x, y, ang, -len * 0.2, w * 0.4)]);
    return;
  }
  const span = 1.1;
  for (let layer = 0; layer < 3; layer++) {
    const r = 40 - layer * 4;
    const cx = x - Math.cos(ang) * r, cy = y - Math.sin(ang) * r;
    g.lineStyle(10 - layer * 3, tint(layer === 0 ? tones.lit : layer === 1 ? tones.hot : 0xffffff), (0.35 + layer * 0.25) * fade);
    g.beginPath();
    g.arc(cx, cy, r, ang - span / 2, ang + span / 2);
    g.strokePath();
  }
  for (let i = 0; i < 3; i++) {
    const a = ang + (i - 1) * 0.4;
    g.fillStyle(tint(tones.hot), 0.6 * fade);
    timeHand(g, x - Math.cos(ang) * 40 + Math.cos(a) * 40, y - Math.sin(ang) * 40 + Math.sin(a) * 40, a + t * 4, 7, 1.4, 0.2);
  }
}

/** The arc gathering in the hand; at full charge it has narrowed into the cusp. */
export function drawWaveCharge(g: G, tint: ColorFn, tones: TimeTones, x: number, y: number, ang: number, charge: number, t: number): void {
  const full = charge >= 1;
  const p = 0.5 + 0.5 * Math.sin(t * (full ? 18 : 8));
  const span = 1.6 * (1 - charge) + 0.25;
  const r = 14 + 6 * charge;
  g.lineStyle(3 + charge * 3, tint(full ? ERA_INK.toxin : tones.hot), 0.55 + 0.35 * p);
  g.beginPath();
  g.arc(x - Math.cos(ang) * r * 0.6, y - Math.sin(ang) * r * 0.6, r, ang - span / 2, ang + span / 2);
  g.strokePath();
  g.fillStyle(tint(0xffffff), 0.5 + 0.5 * p);
  g.fillCircle(x + Math.cos(ang) * r * 0.4, y + Math.sin(ang) * r * 0.4, 2 + charge * 2);
  g.lineStyle(1.5, tint(tones.lit), 0.7);
  g.beginPath();
  g.arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * charge);
  g.strokePath();
}

export function drawToxin(g: G, x: number, y: number, r: number, ticks: number, t: number): void {
  const n = 3 + Math.min(5, ticks);
  for (let i = 0; i < n; i++) {
    const a = t * 1.6 + (i / n) * TAU;
    const rr = r + 4 + Math.sin(t * 3 + i) * 3;
    g.fillStyle(ERA_INK.toxin, 0.55);
    g.fillCircle(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6 + 4, 2 + (i % 2));
  }
  g.lineStyle(1.2, ERA_INK.toxin, 0.4);
  g.strokeEllipse(x, y + 8, r * 2.2, r * 0.8);
}

export function drawLaserMark(g: G, x: number, y: number, r: number, kind: 'purple' | 'red', t: number): void {
  const c = kind === 'red' ? ERA_INK.laserRed : ERA_INK.laserPurple;
  const p = 0.5 + 0.5 * Math.sin(t * 9);
  g.lineStyle(kind === 'red' ? 2.4 : 1.6, c, 0.5 + 0.4 * p);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + t * 1.2;
    g.lineBetween(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3), x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10));
  }
  g.strokeCircle(x, y, r + 6);
}

// ── Full Stop ─────────────────────────────────────────────────────────────────

/** The world gone grey: a vignette heavier at the edges, and a slow ring of hour ticks. */
export function drawStopOverlay(g: G, w: number, h: number, k: number, progress: number): void {
  if (k <= 0) return;
  g.fillGradientStyle(0x6a6a70, 0x6a6a70, 0x2a2a30, 0x2a2a30, 0.32 * k, 0.32 * k, 0.42 * k, 0.42 * k);
  g.fillRect(0, 0, w, h);
  g.fillStyle(0x202024, 0.18 * k);
  g.fillRect(0, 0, w, 40);
  g.fillRect(0, h - 40, w, 40);
  const cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.46;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU - Math.PI / 2;
    const lit = i / 60 < progress;
    g.lineStyle(i % 5 === 0 ? 3 : 1.5, lit ? 0xbbbbbb : 0xffffff, (lit ? 0.15 : 0.32) * k);
    const r0 = r - (i % 5 === 0 ? 14 : 7);
    g.lineBetween(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
}

// ── Time Bomb (mastery) ───────────────────────────────────────────────────────

export function drawBomb(g: G, tint: ColorFn, x: number, y: number, r: number, t: number, heat: number): void {
  const body = mixRgb(ERA_INK.brass, 0xff4422, heat);
  g.fillStyle(tint(ERA_INK.night), 0.5);
  g.fillCircle(x + 1, y + 2, r + 1);
  g.fillStyle(tint(body), 1);
  g.fillCircle(x, y, r);
  g.fillStyle(tint(0xfff8e8), 1);
  g.fillCircle(x, y, r * 0.66);
  g.fillStyle(tint(ERA_INK.night), 1);
  timeHand(g, x, y, t * (2 + heat * 8), r * 0.6, 1.2, 0.2);
  g.fillStyle(tint(ERA_INK.brassLit), 1);
  g.fillRect(x - 2, y - r - 4, 4, 4);
}

export function drawTimingRing(g: G, x: number, y: number, r: number, t: number, onBeat: boolean): void {
  g.lineStyle(onBeat ? 4 : 2, onBeat ? 0xffffff : 0xffeeaa, onBeat ? 1 : 0.7);
  g.strokeCircle(x, y, r);
  if (onBeat) {
    g.lineStyle(1.5, 0xffd84a, 0.6 + 0.4 * Math.sin(t * 30));
    g.strokeCircle(x, y, r + 5);
  }
}

// ── Era weapons ───────────────────────────────────────────────────────────────

/** The weapon in the era's lead hand. `state`: Viking charge, World War 1 spinning / 2 firing, Future charge pips. */
export function drawEraWeapon(
  g: G, tint: ColorFn, tones: TimeTones, era: TimeEraId, hx: number, hy: number, ang: number, state: number, t: number,
  scytheOut: boolean, rocketWind: boolean,
): void {
  const c = (v: number): number => tint(v);
  switch (era) {
    case 'tribal': {
      const tail = at(hx, hy, ang, -18), tip = at(hx, hy, ang, 26);
      g.fillStyle(c(ERA_INK.wood), 1);
      bar(g, tail.x, tail.y, tip.x, tip.y, 2.6);
      g.fillStyle(c(0x6a6a72), 1);
      poly(g, [at(tip.x, tip.y, ang, 0, -3.5), at(tip.x, tip.y, ang, 9, 0), at(tip.x, tip.y, ang, 0, 3.5)]);
      g.fillStyle(c(0xd04030), 1);
      g.fillRect(tip.x - 1.5, tip.y - 1.5, 3, 3);
      break;
    }
    case 'farmer': {
      if (scytheOut) break;
      drawScythe(g, tint, tones, hx + Math.cos(ang) * 6, hy + Math.sin(ang) * 6 - 4, ang - 0.6, false);
      break;
    }
    case 'medieval': {
      const tip = at(hx, hy, ang, 20);
      g.fillStyle(c(ERA_INK.woodDark), 1);
      bar(g, hx, hy, tip.x, tip.y, 2.4);
      g.fillStyle(c(tones.hot), 0.5 + 0.3 * Math.sin(t * 6));
      g.fillCircle(tip.x, tip.y, 5);
      g.fillStyle(c(0xffe08a), 1);
      star(g, tip.x, tip.y, 3.4, 5, 0.45, t);
      break;
    }
    case 'viking': {
      // Hauled back over the shoulder as it charges.
      const a = ang - 0.4 - state * 1.6;
      const head = at(hx, hy, a, 24);
      g.fillStyle(c(ERA_INK.woodDark), 1);
      bar(g, hx, hy, head.x, head.y, 3);
      g.fillStyle(c(ERA_INK.iron), 1);
      poly(g, [at(head.x, head.y, a, -5, -9), at(head.x, head.y, a, 5, -9), at(head.x, head.y, a, 5, 9), at(head.x, head.y, a, -5, 9)]);
      g.fillStyle(c(ERA_INK.steel), 1);
      poly(g, [at(head.x, head.y, a, 3, -9), at(head.x, head.y, a, 5, -9), at(head.x, head.y, a, 5, 9), at(head.x, head.y, a, 3, 9)]);
      if (state > 0) {
        g.fillStyle(c(tones.hot), 0.25 + 0.4 * state);
        g.fillCircle(head.x, head.y, 8 + 8 * state);
      }
      break;
    }
    case 'roman': {
      const tail = at(hx, hy, ang, -20), tip = at(hx, hy, ang, 34);
      g.fillStyle(c(ERA_INK.wood), 1);
      bar(g, tail.x, tail.y, tip.x, tip.y, 2.6);
      g.fillStyle(c(ERA_INK.steel), 1);
      poly(g, [at(tip.x, tip.y, ang, -2, -3), at(tip.x, tip.y, ang, 11, 0), at(tip.x, tip.y, ang, -2, 3)]);
      break;
    }
    case 'dynasty':
      drawShuriken(g, tint, tones, hx + Math.cos(ang) * 4, hy + Math.sin(ang) * 4, t * 3, 0.8);
      break;
    case 'renaissance': {
      const muzzle = at(hx, hy, ang, 18);
      g.fillStyle(c(ERA_INK.woodDark), 1);
      poly(g, [at(hx, hy, ang, -4, 0), at(hx, hy, ang, 2, -3), at(hx, hy, ang, -2, 7), at(hx, hy, ang, -7, 6)]);
      g.fillStyle(c(ERA_INK.brass), 1);
      bar(g, hx, hy, muzzle.x, muzzle.y, 4.4);
      g.lineStyle(1.2, c(0xb06a2a), 1);
      for (let i = 0; i < 4; i++) {
        const p = at(hx, hy, ang, 5 + i * 3);
        g.strokeCircle(p.x, p.y, 2.6);
      }
      if (Math.sin(t * 13) > 0.3) {
        g.lineStyle(1.2, c(0xaaf0ff), 0.9);
        const s = at(muzzle.x, muzzle.y, ang, 4, (Math.random() - 0.5) * 6);
        g.lineBetween(muzzle.x, muzzle.y, s.x, s.y);
      }
      break;
    }
    case 'cowboy': {
      const stock = at(hx, hy, ang, -14), muzzle = at(hx, hy, ang, 30);
      g.fillStyle(c(ERA_INK.wood), 1);
      poly(g, [at(stock.x, stock.y, ang, 0, -2.5), at(hx, hy, ang, 4, -2), at(hx, hy, ang, 4, 2.5), at(stock.x, stock.y, ang, -2, 5)]);
      g.fillStyle(c(ERA_INK.iron), 1);
      bar(g, hx, hy, muzzle.x, muzzle.y, 2.4);
      g.fillStyle(c(ERA_INK.brass), 1);
      const lever = at(hx, hy, ang, 2, 3);
      g.fillCircle(lever.x, lever.y, 1.8);
      break;
    }
    case 'worldwar': {
      if (rocketWind) {
        const back = at(hx, hy, ang, -16), front = at(hx, hy, ang, 24);
        g.fillStyle(c(0x56602e), 1);
        bar(g, back.x, back.y, front.x, front.y, 8);
        g.fillStyle(c(0x2a2a1a), 1);
        g.fillCircle(front.x, front.y, 4);
        break;
      }
      const muzzle = at(hx, hy, ang, 30);
      g.fillStyle(c(0x2a2a22), 1);
      bar(g, at(hx, hy, ang, -10).x, at(hx, hy, ang, -10).y, at(hx, hy, ang, 14).x, at(hx, hy, ang, 14).y, 7);
      g.fillStyle(c(0x56602e), 1);
      bar(g, at(hx, hy, ang, 10).x, at(hx, hy, ang, 10).y, muzzle.x, muzzle.y, 5);
      g.lineStyle(1, c(0x2a2a1a), 1);
      for (let i = 0; i < 5; i++) {
        const p = at(hx, hy, ang, 12 + i * 4 + (state > 0 ? (t * 60) % 4 : 0));
        g.lineBetween(p.x - Math.sin(ang) * 2.5, p.y + Math.cos(ang) * 2.5, p.x + Math.sin(ang) * 2.5, p.y - Math.cos(ang) * 2.5);
      }
      g.fillStyle(c(ERA_INK.brass), 1);
      const belt = at(hx, hy, ang, 0, 6);
      g.fillRect(belt.x - 2, belt.y - 2, 4, 6);
      if (state === 1) {
        g.lineStyle(1.5, c(tones.hot), 0.6);
        g.strokeCircle(muzzle.x, muzzle.y, 4 + (t * 30) % 4);
      }
      break;
    }
    case 'modern': {
      g.fillStyle(c(0x22262e), 1);
      g.fillRoundedRect(hx - 6, hy - 4, 12, 8, 2);
      g.fillStyle(c(tones.hot), 0.8);
      g.fillRect(hx - 4, hy - 2.5, 8, 4);
      break;
    }
    case 'future': {
      const back = at(hx, hy, ang, -12), muzzle = at(hx, hy, ang, 28);
      g.fillStyle(c(0xe8ecf4), 1);
      bar(g, back.x, back.y, muzzle.x, muzzle.y, 6);
      g.fillStyle(c(0x2a1a40), 1);
      bar(g, at(hx, hy, ang, 4).x, at(hx, hy, ang, 4).y, muzzle.x, muzzle.y, 3);
      for (let i = 0; i < 3; i++) {
        const p = at(hx, hy, ang, -6 + i * 5, -4);
        g.fillStyle(c(i < Math.round(state * 3) ? ERA_INK.laserPurple : 0x444455), 1);
        g.fillCircle(p.x, p.y, 1.8);
      }
      g.fillStyle(c(ERA_INK.laserPurple), 0.5 + 0.4 * Math.sin(t * 8));
      g.fillCircle(muzzle.x, muzzle.y, 2.6);
      break;
    }
  }
}

/** Roman scutum on the off hand (while it lasts) and the galea over the laurel (while it lasts). */
export function drawRomanGuard(g: G, tint: ColorFn, tones: TimeTones, x: number, y: number, ox: number, oy: number, ang: number, shield: number, helmet: number, t: number): void {
  const c = (v: number): number => tint(v);
  if (shield > 0) {
    const sx = x + Math.cos(ang) * 22 + (ox - x) * 0.3, sy = y + Math.sin(ang) * 22 + (oy - y) * 0.3;
    const perp = ang + Math.PI / 2;
    const corner = (d: number, s: number): Pt => ({ x: sx + Math.cos(ang) * d + Math.cos(perp) * s, y: sy + Math.sin(ang) * d + Math.sin(perp) * s });
    g.fillStyle(c(0x5a0e0e), 1);
    poly(g, [corner(-3, -15), corner(2, -16), corner(2, 16), corner(-3, 15)]);
    g.fillStyle(c(tones.lit), 1);
    poly(g, [corner(-1, -14), corner(3, -15), corner(3, 15), corner(-1, 14)]);
    g.fillStyle(c(ERA_INK.brassLit), 1);
    const boss = corner(3.5, 0);
    g.fillCircle(boss.x, boss.y, 3);
    for (let i = 0; i < 3; i++) {
      const crack = corner(3.4, -10 + i * 10);
      g.fillStyle(c(i < 3 - shield ? 0x2a0a0a : ERA_INK.brass), 1);
      g.fillCircle(crack.x, crack.y, 1.3);
    }
  }
  if (helmet > 0) {
    const top = y - 18;
    g.fillStyle(c(ERA_INK.brass), 1);
    g.beginPath();
    g.arc(x, top + 7, 16, Math.PI, 0);
    g.closePath();
    g.fillPath();
    g.fillStyle(c(ERA_INK.brassLit), 0.6);
    g.fillEllipse(x - 6, top + 1, 9, 4);
    g.fillStyle(c(ERA_INK.brass), 1);
    g.fillRect(x - 17, top + 5, 6, 10);
    g.fillRect(x + 11, top + 5, 6, 10);
    // The red crest, front to back.
    g.fillStyle(c(0xc0302a), 1);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 1.1 + (i / 8) * Math.PI * 0.8;
      g.fillEllipse(x + Math.cos(a) * 15, top + 7 + Math.sin(a) * 15 - 4, 5, 7 + Math.sin(t * 3 + i) * 0.6);
    }
    if (helmet < 3) {
      g.lineStyle(1, c(ERA_INK.night), 0.7);
      g.lineBetween(x + 2, top - 5, x + 6, top + 4);
    }
  }
}

export function drawScythe(g: G, tint: ColorFn, _tones: TimeTones, x: number, y: number, rot: number, thrown: boolean): void {
  const c = (v: number): number => tint(v);
  const len = thrown ? 18 : 22;
  const a = at(x, y, rot, -len), b = at(x, y, rot, len);
  g.fillStyle(c(ERA_INK.wood), 1);
  bar(g, a.x, a.y, b.x, b.y, 2.8);
  const blade: Pt[] = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    blade.push(at(b.x, b.y, rot + Math.PI / 2 + u * 1.4, 4 + 18 * Math.sin(u * Math.PI * 0.9)));
  }
  for (let i = 8; i >= 0; i--) {
    const u = i / 8;
    blade.push(at(b.x, b.y, rot + Math.PI / 2 + u * 1.3, 2 + 12 * Math.sin(u * Math.PI * 0.9)));
  }
  g.fillStyle(c(0xc8ccd4), 1);
  poly(g, blade);
  g.lineStyle(1, c(0xffffff), 0.7);
  g.beginPath();
  g.moveTo(blade[0].x, blade[0].y);
  for (let i = 1; i <= 8; i++) g.lineTo(blade[i].x, blade[i].y);
  g.strokePath();
  if (thrown) {
    g.lineStyle(2, c(0xffffff), 0.25);
    g.strokeCircle(x, y, 30);
  }
}

export function drawShuriken(g: G, tint: ColorFn, tones: TimeTones, x: number, y: number, rot: number, scale: number): void {
  g.fillStyle(tint(0x2a2a32), 0.5);
  star(g, x + 1, y + 1.5, 8 * scale, 4, 0.32, rot);
  g.fillStyle(tint(0xb8c0cc), 1);
  star(g, x, y, 8 * scale, 4, 0.32, rot);
  g.fillStyle(tint(tones.lit), 1);
  g.fillCircle(x, y, 2.2 * scale);
  g.fillStyle(tint(0xffffff), 0.8);
  g.fillCircle(x - 1, y - 1, 0.9 * scale);
}

export function drawSpear(g: G, tint: ColorFn, _tones: TimeTones, x: number, y: number, ang: number, alpha: number): void {
  const tail = at(x, y, ang, -34);
  g.fillStyle(tint(ERA_INK.wood), alpha);
  bar(g, tail.x, tail.y, x, y, 3);
  g.fillStyle(tint(0x6a6a72), alpha);
  poly(g, [at(x, y, ang, 0, -4), at(x, y, ang, 12, 0), at(x, y, ang, 0, 4)]);
  g.fillStyle(tint(0xd04030), alpha);
  const f1 = at(x, y, ang, -30);
  poly(g, [f1, at(f1.x, f1.y, ang, -7, -4), at(f1.x, f1.y, ang, -3, 0), at(f1.x, f1.y, ang, -7, 4)]);
}

export function drawRock(g: G, tint: ColorFn, x: number, y: number, seed: number): void {
  const s = (seed % 7) / 7;
  g.fillStyle(tint(0x4a4038), 1);
  g.fillCircle(x + 0.5, y + 1, 4.6);
  g.fillStyle(tint(0x8a7a68), 1);
  g.fillEllipse(x, y, 8 + s * 2, 7);
  g.fillStyle(tint(0xc0b098), 0.8);
  g.fillCircle(x - 1.5, y - 1.5, 1.6);
}

export function drawWandBolt(g: G, tint: ColorFn, tones: TimeTones, x: number, y: number, t: number): void {
  g.fillStyle(tint(tones.lit), 0.35);
  g.fillCircle(x, y, 9);
  g.fillStyle(tint(ERA_INK.hex), 0.9);
  star(g, x, y, 6, 4, 0.4, t * 6);
  g.fillStyle(tint(0xffffff), 1);
  g.fillCircle(x, y, 2.2);
}

export function drawCannonball(g: G, tint: ColorFn, x: number, y: number): void {
  g.fillStyle(tint(0x111114), 1);
  g.fillCircle(x, y, 6.5);
  g.fillStyle(tint(0x55555e), 1);
  g.fillCircle(x - 1.8, y - 1.8, 2.2);
}

export function drawRocket(g: G, tint: ColorFn, x: number, y: number, ang: number, t: number, s: number): void {
  const tail = at(x, y, ang, -14 * s);
  g.fillStyle(tint(0xffaa33), 0.6 + 0.3 * Math.sin(t * 40));
  poly(g, [at(tail.x, tail.y, ang, 0, -3 * s), at(tail.x, tail.y, ang, -10 * s - Math.random() * 6 * s, 0), at(tail.x, tail.y, ang, 0, 3 * s)]);
  g.fillStyle(tint(0x56602e), 1);
  bar(g, tail.x, tail.y, x, y, 6 * s);
  g.fillStyle(tint(0xc83a2a), 1);
  poly(g, [at(x, y, ang, 0, -3 * s), at(x, y, ang, 7 * s, 0), at(x, y, ang, 0, 3 * s)]);
  g.fillStyle(tint(0x3a3e22), 1);
  poly(g, [at(tail.x, tail.y, ang, 3 * s, -3 * s), at(tail.x, tail.y, ang, -1 * s, -7 * s), at(tail.x, tail.y, ang, -1 * s, -3 * s)]);
  poly(g, [at(tail.x, tail.y, ang, 3 * s, 3 * s), at(tail.x, tail.y, ang, -1 * s, 7 * s), at(tail.x, tail.y, ang, -1 * s, 3 * s)]);
}

export function drawShot(g: G, tint: ColorFn, _tones: TimeTones, x: number, y: number, ang: number, color: number): void {
  const tail = at(x, y, ang, -12);
  g.lineStyle(3, tint(color), 0.4);
  g.lineBetween(tail.x, tail.y, x, y);
  g.fillStyle(tint(0xffffff), 1);
  g.fillCircle(x, y, 2.4);
}

export function drawGrenade(g: G, x: number, y: number, t: number): void {
  g.fillStyle(0x2a1a40, 1);
  g.fillCircle(x, y, 6);
  g.fillStyle(ERA_INK.laserRed, 0.6 + 0.4 * Math.sin(t * 20));
  g.fillCircle(x, y, 2.6);
  g.lineStyle(1, 0x40f0ff, 0.8);
  g.strokeCircle(x, y, 7.5);
}

export function drawField(g: G, x: number, y: number, r: number, t: number, fade: number): void {
  g.fillStyle(ERA_INK.laserRed, 0.12 * fade);
  g.fillCircle(x, y, r);
  g.lineStyle(2, ERA_INK.laserRed, 0.5 * fade);
  g.strokeCircle(x, y, r);
  for (let i = 0; i < 6; i++) {
    const a = t * 2 + (i / 6) * TAU;
    const a2 = a + 0.6 + Math.sin(t * 9 + i) * 0.3;
    g.lineStyle(1.5, 0x40f0ff, 0.5 * fade);
    g.lineBetween(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3, x + Math.cos(a2) * r * 0.9, y + Math.sin(a2) * r * 0.9);
  }
}

export function drawCrack(g: G, tint: ColorFn, tones: TimeTones, pts: Pt[], fade: number, t: number): void {
  if (pts.length < 2 || fade <= 0) return;
  g.lineStyle(9, tint(tones.shell), 0.45 * fade);
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) g.lineTo(p.x, p.y);
  g.strokePath();
  g.lineStyle(4, tint(ERA_INK.night), 0.9 * fade);
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    const j = ((i * 37) % 7 - 3) * 0.9;
    g.lineTo(p.x + j, p.y - j);
  }
  g.strokePath();
  g.lineStyle(1.5, tint(tones.hot), 0.7 * fade * (0.6 + 0.4 * Math.sin(t * 8)));
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (const p of pts) g.lineTo(p.x, p.y);
  g.strokePath();
  // Side fractures every few points.
  for (let i = 2; i < pts.length; i += 3) {
    const p = pts[i], q = pts[i - 1];
    const a = Math.atan2(p.y - q.y, p.x - q.x) + (i % 2 ? 1 : -1) * 1.1;
    const e = at(p.x, p.y, a, 8 + (i % 4) * 2);
    g.lineStyle(2, tint(ERA_INK.night), 0.7 * fade);
    g.lineBetween(p.x, p.y, e.x, e.y);
  }
}

export function drawHorse(g: G, tint: ColorFn, x: number, y: number, ang: number, hp: number, t: number, rolling: boolean, burstK = -1): void {
  const c = (v: number): number => tint(v);
  if (burstK >= 0) {
    // Splinters of the horse flying apart.
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + i;
      const d = 10 + burstK * 60;
      const p = at(x, y, a, d);
      g.fillStyle(c(i % 2 ? ERA_INK.wood : ERA_INK.woodDark), 1 - burstK);
      poly(g, [at(p.x, p.y, a + burstK * 5, -4, -1.5), at(p.x, p.y, a + burstK * 5, 4, -1.5), at(p.x, p.y, a + burstK * 5, 4, 1.5), at(p.x, p.y, a + burstK * 5, -4, 1.5)]);
    }
    return;
  }
  const dir = Math.cos(ang) >= 0 ? 1 : -1;
  const bob = rolling ? Math.sin(t * 18) * 1.5 : 0;
  // Wheels.
  for (const wx of [-16, 16]) {
    g.fillStyle(c(ERA_INK.woodDark), 1);
    g.fillCircle(x + wx, y + 22, 6);
    g.lineStyle(1.2, c(ERA_INK.wood), 1);
    const r = rolling ? t * 12 * dir : 0;
    g.lineBetween(x + wx + Math.cos(r) * 5, y + 22 + Math.sin(r) * 5, x + wx - Math.cos(r) * 5, y + 22 - Math.sin(r) * 5);
  }
  g.fillStyle(c(ERA_INK.woodDark), 1);
  g.fillRect(x - 22, y + 14, 44, 5);
  // Body and legs.
  g.fillStyle(c(ERA_INK.wood), 1);
  g.fillRoundedRect(x - 24, y - 12 + bob, 48, 26, 8);
  for (const lx of [-16, -6, 6, 16]) g.fillRect(x + lx - 2.5, y + 10 + bob, 5, 7);
  // Neck and head.
  const nx = x + dir * 20;
  g.fillRoundedRect(nx - 6, y - 30 + bob, 12, 24, 4);
  g.fillRoundedRect(nx - 4 + dir * 6 - 6, y - 34 + bob, 18, 10, 4);
  g.fillStyle(c(ERA_INK.woodDark), 1);
  g.fillCircle(nx + dir * 7, y - 30 + bob, 1.6);
  for (let i = 0; i < 4; i++) g.fillRect(nx - dir * 6 - 1, y - 30 + i * 5 + bob, 3, 4);
  // Planks.
  g.lineStyle(1, c(ERA_INK.woodDark), 0.7);
  for (let i = -1; i <= 1; i++) g.lineBetween(x - 22, y + i * 7 + bob, x + 22, y + i * 7 + bob);
  // Damage: dark splits as the horse is battered.
  if (hp < 0.66) { g.lineStyle(1.6, c(ERA_INK.night), 0.8); g.lineBetween(x - 8, y - 10 + bob, x - 2, y + 4 + bob); }
  if (hp < 0.33) { g.lineBetween(x + 10, y - 8 + bob, x + 4, y + 8 + bob); }
}

export function drawTank(g: G, tint: ColorFn, x: number, y: number, ang: number, hp: number, spinning: boolean, t: number): void {
  const c = (v: number): number => tint(v);
  // Da Vinci's tank: a wooden cone shell with gun ports round its skirt.
  g.fillStyle(c(ERA_INK.night), 0.35);
  g.fillEllipse(x + 2, y + 6, 66, 26);
  g.fillStyle(c(ERA_INK.woodDark), 1);
  g.fillCircle(x, y, 28);
  for (let i = 0; i < 8; i++) {
    const a = ang + (i / 8) * TAU;
    const p = at(x, y, a, 26);
    g.fillStyle(c(ERA_INK.iron), 1);
    g.fillCircle(p.x, p.y, 3.6);
    g.fillStyle(c(0x111111), 1);
    g.fillCircle(p.x, p.y, 1.8);
  }
  g.fillStyle(c(ERA_INK.wood), 1);
  g.fillCircle(x, y, 22);
  g.lineStyle(1.2, c(ERA_INK.woodDark), 0.9);
  for (let i = 0; i < 8; i++) {
    const a = ang * 0.5 + (i / 8) * TAU;
    g.lineBetween(x, y, x + Math.cos(a) * 22, y + Math.sin(a) * 22);
  }
  g.fillStyle(c(0xc8a060), 1);
  g.fillCircle(x, y, 8);
  g.fillStyle(c(ERA_INK.woodDark), 1);
  g.fillCircle(x, y, 3);
  if (spinning) {
    g.lineStyle(2, c(0xaaf0ff), 0.6 + 0.4 * Math.sin(t * 30));
    g.strokeCircle(x, y, 32);
  }
  // Health: a thin arc.
  g.lineStyle(2.5, c(0x44dd66), 0.8);
  g.beginPath();
  g.arc(x, y, 35, -Math.PI / 2, -Math.PI / 2 + TAU * Phaser.Math.Clamp(hp, 0, 1));
  g.strokePath();
}

export function drawKeg(g: G, tint: ColorFn, x: number, y: number, spin: number, focus: number, t: number): void {
  const c = (v: number): number => tint(v);
  g.fillStyle(c(ERA_INK.night), 0.35);
  g.fillEllipse(x + 1, y + 10, 26, 8);
  g.fillStyle(c(ERA_INK.wood), 1);
  g.fillRoundedRect(x - 12, y - 11, 24, 22, 7);
  g.fillStyle(c(ERA_INK.iron), 1);
  const o = Math.sin(spin) * 4;
  g.fillRect(x - 12, y - 6 + o * 0.3, 24, 2.5);
  g.fillRect(x - 12, y + 4 + o * 0.3, 24, 2.5);
  g.fillStyle(c(0x111111), 1);
  g.fillCircle(x + o, y, 2.4);
  // The fuse, and a focus ring filling round it.
  g.fillStyle(c(0xffaa33), 0.7 + 0.3 * Math.sin(t * 25));
  g.fillCircle(x + 6, y - 14, 2.2);
  if (focus > 0) {
    g.lineStyle(2.5, c(0xffdd88), 0.9);
    g.beginPath();
    g.arc(x, y, 18, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, focus));
    g.strokePath();
  }
}

export function drawDrone(g: G, tint: ColorFn, tones: TimeTones, x: number, y: number, ang: number, cone: number, range: number, t: number, showCone: boolean): void {
  const c = (v: number): number => tint(v);
  if (showCone) {
    g.fillStyle(c(0x39ffd0), 0.06);
    g.slice(x, y, range, ang - cone, ang + cone, false);
    g.fillPath();
    g.lineStyle(1, c(0x39ffd0), 0.25);
    g.lineBetween(x, y, x + Math.cos(ang - cone) * range, y + Math.sin(ang - cone) * range);
    g.lineBetween(x, y, x + Math.cos(ang + cone) * range, y + Math.sin(ang + cone) * range);
  }
  g.fillStyle(c(ERA_INK.night), 0.3);
  g.fillEllipse(x, y + 22, 30, 8);
  for (const [dx, dy] of [[-13, -9], [13, -9], [-13, 9], [13, 9]]) {
    g.lineStyle(2, c(0x22262e), 1);
    g.lineBetween(x, y, x + dx, y + dy);
    g.fillStyle(c(0xc0c8d8), 0.45);
    const spin = t * 40;
    g.fillEllipse(x + dx, y + dy, 14 * Math.abs(Math.cos(spin)), 3);
    g.fillStyle(c(0x22262e), 1);
    g.fillCircle(x + dx, y + dy, 2);
  }
  g.fillStyle(c(0x2c323c), 1);
  g.fillRoundedRect(x - 8, y - 6, 16, 12, 3);
  g.fillStyle(c(tones.lit), 1);
  g.fillRect(x - 5, y - 3, 10, 2);
  const eye = at(x, y, ang, 7);
  g.fillStyle(c(0x39ffd0), 1);
  g.fillCircle(eye.x, eye.y, 2.4);
}

export function drawThrust(g: G, tint: ColorFn, tones: TimeTones, x: number, y: number, ang: number, reach: number, k: number): void {
  const out = 18 + reach * Math.sin(Math.min(1, k * 1.8) * Math.PI * 0.5);
  const a = at(x, y, ang, 18), b = at(x, y, ang, out);
  g.lineStyle(3, tint(tones.hot), 0.6 * (1 - k));
  g.lineBetween(a.x, a.y, b.x, b.y);
  g.lineStyle(1.2, tint(0xffffff), 0.9 * (1 - k));
  g.lineBetween(a.x, a.y, b.x, b.y);
  g.fillStyle(tint(0xffffff), 0.8 * (1 - k));
  g.fillCircle(b.x, b.y, 3);
}

export function drawHammerArc(g: G, tint: ColorFn, tones: TimeTones, x: number, y: number, ang: number, reach: number, arc: number, k: number): void {
  const sweep = -arc + 2 * arc * Math.min(1, k * 1.6);
  g.lineStyle(14 * (1 - k), tint(tones.lit), 0.35 * (1 - k));
  g.beginPath();
  g.arc(x, y, reach * 0.8, ang - arc, ang + sweep);
  g.strokePath();
  g.lineStyle(4 * (1 - k), tint(0xffffff), 0.8 * (1 - k));
  g.beginPath();
  g.arc(x, y, reach * 0.8, ang + sweep - 0.3, ang + sweep);
  g.strokePath();
}

export function drawLightning(g: G, pts: Pt[], alpha: number, _t: number): void {
  if (pts.length < 2) return;
  for (const [w, c, a] of [[6, 0x2a9db0, 0.35], [2.4, 0xaaf0ff, 0.9], [1, 0xffffff, 1]] as const) {
    g.lineStyle(w, c, a * alpha);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i];
      const segs = Math.max(2, Math.round(Math.hypot(p1.x - p0.x, p1.y - p0.y) / 22));
      for (let s = 1; s <= segs; s++) {
        const u = s / segs;
        const j = s === segs ? 0 : (Math.random() - 0.5) * 14;
        const a2 = Math.atan2(p1.y - p0.y, p1.x - p0.x) + Math.PI / 2;
        g.lineTo(p0.x + (p1.x - p0.x) * u + Math.cos(a2) * j, p0.y + (p1.y - p0.y) * u + Math.sin(a2) * j);
      }
    }
    g.strokePath();
  }
}

export function drawTracer(g: G, x1: number, y1: number, x2: number, y2: number, alpha: number, color: number, width = 2.5): void {
  g.lineStyle(width * 2.4, color, 0.25 * alpha);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(width, color, 0.9 * alpha);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(1, 0xffffff, alpha);
  g.lineBetween(x1, y1, x2, y2);
}

export function drawSmokeCloud(g: G, x: number, y: number, k: number, _t: number): void {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + i * 0.7;
    const d = 8 + k * 34 + (i % 3) * 5;
    g.fillStyle(i % 2 ? 0x5a5a64 : 0x7a7a84, 0.55 * (1 - k));
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, 14 + k * 10);
  }
}
