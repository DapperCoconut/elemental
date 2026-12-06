import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Gas — a body of glass and steel, the glass dome on top full of churning green gas. Everything the
 * kit casts is drawn here: the clouds, the flicked match, the chain explosions, the gas ghouls, the
 * glass gas bar, and the fuzzy screen of someone who has breathed too much of it.
 */

export type GasColorFn = ColorFn;

export const GAS = {
  gas: 0xa8d84e,
  gasLit: 0xdcf58a,
  gasDeep: 0x5e8f2a,
  gasShade: 0x3c5e1c,
  murk: 0x7a8a3a,
  glass: 0xcfe9f2,
  glassEdge: 0xf4fbff,
  steel: 0x8a939c,
  steelLit: 0xc7cfd6,
  steelDark: 0x4d545c,
  steelDeep: 0x23272c,
  rivet: 0xdfe5ea,
  fire: 0xff7a1a,
  fireLit: 0xffb43a,
  fireCore: 0xfff0b0,
  fireRed: 0xd8361a,
  smoke: 0x3a3a34,
  wood: 0xc9a46a,
  matchHead: 0xc81e1e,
  ghoulEye: 0xfff7c2,
};

const GAS_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.8, color: GAS.gas, alpha: 0.3 },
    { r: 6.2, color: GAS.steelDark, alpha: 1 },
    { r: 4.9, color: GAS.steel, alpha: 1, ox: -0.5, oy: -0.5 },
    { r: 1.6, color: GAS.rivet, alpha: 0.9, ox: -1.5, oy: -1.6 },
  ],
  eyeWhite: GAS.gasLit,
  eyePupil: GAS.gasShade,
  squash: { div: 15, x: 0.3, y: 0.18 },
};

export function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** Churning gas swirls inside a circle (the dome, a cloud core, a ghoul's body). */
function swirls(
  g: Phaser.GameObjects.Graphics, col: GasColorFn, x: number, y: number, r: number, t: number, seed: number, alpha: number, n = 5,
): void {
  for (let i = 0; i < n; i++) {
    const a = t * (0.7 + rnd(seed, i) * 0.6) * (i % 2 ? 1 : -1) + rnd(seed, i + 9) * TAU;
    const d = r * (0.25 + 0.45 * rnd(seed, i + 3));
    const br = r * (0.35 + 0.25 * rnd(seed, i + 5));
    g.fillStyle(col(i % 3 === 0 ? GAS.gasLit : i % 3 === 1 ? GAS.gas : GAS.gasDeep), alpha * (0.35 + 0.2 * rnd(seed, i + 7)));
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, br);
  }
}

// ── The glass-and-steel body ───────────────────────────────────────────────

export class GasAvatar extends BaseAvatar {
  /** 0…1 gas held — how full the dome looks. */
  fill = 1;
  /** Full of Gas: exhaust jets under the body. */
  pushing = false;
  /** 0…1 how far open the lid is (Rapid Release). */
  lid = 0;
  private lidTarget = 0;
  /** 0…1 puff on a cast. Decays on its own. */
  puff = 0;

  constructor(scene: Phaser.Scene, tint: GasColorFn, depth = 6) {
    super(scene, tint, depth, GAS_AVATAR);
  }

  openLid(on: boolean): void { this.lidTarget = on ? 1 : 0; }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.puff = Math.max(0, this.puff - delta / 420);
    const k = Math.min(1, delta / 120);
    this.lid += (this.lidTarget - this.lid) * k;
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? GAS.gasLit : GAS.gas), on ? 0.5 : 0.3));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(GAS.gas), (0.1 + 0.12 * this.fill + 0.15 * this.puff) * a);
    g.fillCircle(x, y - 4, 28 + 5 * this.puff);
    g.fillStyle(col(GAS.steelDeep), 0.35 * a);
    g.fillEllipse(x, y + 20, 36, 10);
    // Full of Gas: jets of gas hissing out from under the steel bowl.
    if (this.pushing) {
      const back = this.facing + Math.PI;
      for (let i = 0; i < 4; i++) {
        const ang = back + (i - 1.5) * 0.35 + Math.sin(this.t * 17 + i) * 0.1;
        const len = 16 + 8 * rnd(i, Math.floor(this.t * 14));
        g.fillStyle(col(i % 2 ? GAS.gasLit : GAS.gas), 0.35 * a);
        g.fillCircle(x + Math.cos(ang) * (12 + len * 0.6), y + 8 + Math.sin(ang) * (10 + len * 0.6), 4 + len * 0.18);
      }
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    // The glass dome: a round flask of a head, clear glass with the gas swirling inside.
    const dx = x;
    const dy = y - 4;
    const R = 16;
    g.fillStyle(col(GAS.glass), 0.22 * alpha);
    g.fillCircle(dx, dy, R);
    // The gas inside, filled to the level held.
    const level = dy + R - 2 * R * Phaser.Math.Clamp(0.15 + 0.85 * this.fill, 0, 1);
    g.fillStyle(col(GAS.gasDeep), 0.55 * alpha);
    for (let row = Math.ceil(level); row <= dy + R; row += 2) {
      const h = Math.sqrt(Math.max(0, R * R - (row - dy) * (row - dy)));
      g.fillRect(dx - h + 1, row, (h - 1) * 2, 2);
    }
    // The surface sloshes.
    if (this.fill > 0.02) {
      const hh = Math.sqrt(Math.max(0, R * R - (level - dy) * (level - dy)));
      g.lineStyle(1.4, col(GAS.gasLit), 0.7 * alpha);
      g.beginPath();
      for (let i = 0; i <= 8; i++) {
        const px = dx - hh + (i / 8) * hh * 2;
        const py = level + Math.sin(t * 5 + i * 0.9) * 1.1;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.strokePath();
      swirls(g, col, dx, Math.min(dy + R - 6, (level + dy + R) / 2), Math.min(R - 3, (dy + R - level) / 2 + 3), t, 3.1, alpha * 0.8, 4);
    }
    // Glass rim and reflections.
    g.lineStyle(1.6, col(GAS.glassEdge), 0.55 * alpha);
    g.strokeCircle(dx, dy, R);
    g.lineStyle(2, col(GAS.glassEdge), 0.6 * alpha);
    g.beginPath();
    g.arc(dx, dy, R - 4, Math.PI * 1.1, Math.PI * 1.45);
    g.strokePath();
    g.fillStyle(col(GAS.glassEdge), 0.7 * alpha);
    g.fillCircle(dx - 8, dy - 8, 1.6);
    // The steel bowl it sits in: a riveted collar round the lower half.
    g.fillStyle(col(GAS.steelDeep), alpha);
    g.beginPath();
    g.arc(x, y + 2, 19, 0.05, Math.PI - 0.05);
    g.closePath();
    g.fillPath();
    g.fillStyle(col(GAS.steel), alpha);
    g.beginPath();
    g.arc(x, y + 2, 17, 0.12, Math.PI - 0.12);
    g.closePath();
    g.fillPath();
    g.fillStyle(col(GAS.steelLit), 0.5 * alpha);
    g.fillRect(x - 15, y + 4, 30, 1.6);
    // The collar band where glass meets steel.
    g.fillStyle(col(GAS.steelDark), alpha);
    g.fillRoundedRect(x - 19, y, 38, 5, 2);
    g.fillStyle(col(GAS.rivet), alpha);
    for (const rx of [-15, -8, 0, 8, 15]) g.fillCircle(x + rx, y + 2.5, 1.1);
    // A pressure gauge on the bowl: its needle reads the gas held.
    g.fillStyle(col(GAS.steelDeep), alpha);
    g.fillCircle(x + 8, y + 11, 4);
    g.fillStyle(col(GAS.glass), alpha);
    g.fillCircle(x + 8, y + 11, 3);
    const na = Math.PI * 0.8 + this.fill * Math.PI * 1.4;
    g.lineStyle(1, col(GAS.fireRed), alpha);
    g.lineBetween(x + 8, y + 11, x + 8 + Math.cos(na) * 2.6, y + 11 + Math.sin(na) * 2.6);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    const top = y - 20;
    // The steel lid on the dome, hinged at its right. Rapid Release swings it open.
    const hingeX = x + 8;
    const hingeY = top + 1;
    // Closed it lies flat back over the dome; opening swings its far end up and over.
    const open = this.lid * 1.9;
    const tipX = hingeX + Math.cos(Math.PI + open) * 16;
    const tipY = hingeY + Math.sin(Math.PI + open) * 16;
    g.lineStyle(5, col(GAS.steelDeep), alpha);
    g.lineBetween(hingeX, hingeY, tipX, tipY);
    g.lineStyle(3, col(GAS.steel), alpha);
    g.lineBetween(hingeX, hingeY, tipX, tipY);
    g.fillStyle(col(GAS.steelDark), alpha);
    g.fillCircle(hingeX, hingeY, 2.4);
    // A little valve wheel on the lid.
    const vx = (hingeX + tipX) / 2 + Math.cos(Math.PI / 2 + open) * -3;
    const vy = (hingeY + tipY) / 2 - 3 - Math.sin(open) * 1;
    g.lineStyle(1.2, col(GAS.fireRed), alpha);
    g.strokeCircle(vx, vy, 2.6);
    g.lineBetween(vx - 2.6, vy, vx + 2.6, vy);
    g.lineBetween(vx, vy - 2.6, vx, vy + 2.6);
    // Gas leaking up from the open top.
    if (this.lid > 0.08) {
      for (let i = 0; i < 6; i++) {
        const k = ((t * 1.6 + i / 6) % 1);
        const px = x - 2 + Math.sin(t * 3 + i * 2) * (4 + k * 10);
        const py = top - k * 34 * this.lid;
        g.fillStyle(col(i % 2 ? GAS.gasLit : GAS.gas), (0.55 - k * 0.5) * this.lid * alpha);
        g.fillCircle(px, py, 3 + k * 8);
      }
    } else if (this.fill > 0.6) {
      // A full dome seeps a wisp from under the lid.
      const k = (t * 0.7) % 1;
      g.fillStyle(col(GAS.gas), (0.35 - k * 0.3) * alpha);
      g.fillCircle(x - 6 + Math.sin(t * 2) * 3, top - 2 - k * 12, 2 + k * 4);
    }
    // Cast puff.
    if (this.puff > 0) {
      g.fillStyle(col(GAS.gasLit), 0.35 * this.puff * alpha);
      g.fillCircle(x, top - 6, 8 + (1 - this.puff) * 10);
    }
  }
}

// ── Gas clouds ─────────────────────────────────────────────────────────────

/**
 * A drifting cloud of gas. `fuse` 0…1 (from the moment a chain reaches it until it blows) flushes it
 * orange from the middle out. `fade` 0…1 thins it as it dissipates.
 */
export function drawCloud(
  g: Phaser.GameObjects.Graphics, col: GasColorFn, x: number, y: number, r: number, t: number, seed: number,
  fade: number, fuse: number,
): void {
  if (fade <= 0.01) return;
  const n = Math.min(11, 5 + Math.floor(r / 14));
  // Shade underneath.
  g.fillStyle(col(GAS.gasShade), 0.12 * fade);
  g.fillEllipse(x, y + r * 0.25, r * 2.1, r * 1.1);
  for (let layer = 0; layer < 3; layer++) {
    const c = layer === 0 ? GAS.gasDeep : layer === 1 ? GAS.gas : GAS.gasLit;
    const a = (layer === 0 ? 0.16 : layer === 1 ? 0.14 : 0.1) * fade;
    for (let i = 0; i < n; i++) {
      const ang = rnd(seed, i) * TAU + t * 0.25 * (i % 2 ? 1 : -1);
      const d = r * (0.2 + 0.5 * rnd(seed, i + 20)) * (1 - layer * 0.18);
      const br = r * (0.42 + 0.22 * rnd(seed, i + 40)) * (1 - layer * 0.22) * (1 + 0.06 * Math.sin(t * 1.7 + i));
      const bx = x + Math.cos(ang) * d;
      const by = y + Math.sin(ang) * d * 0.75 - layer * 3;
      g.fillStyle(col(c), a);
      g.fillCircle(bx, by, br);
    }
  }
  if (fuse > 0) {
    g.fillStyle(col(GAS.fire), 0.45 * fuse * fade);
    g.fillCircle(x, y, r * 0.9 * fuse);
    g.fillStyle(col(GAS.fireCore), 0.55 * fuse * fade);
    g.fillCircle(x, y, r * 0.45 * fuse);
  }
}

/** An explosion: a fireball blooming out, a hot core, a ring of flame, then smoke rolling away. */
export function drawBlast(
  g: Phaser.GameObjects.Graphics, col: GasColorFn, x: number, y: number, r: number, k: number, seed: number,
): void {
  const e = 1 - (1 - k) * (1 - k);
  const fireA = Math.max(0, 1 - k * 1.4);
  // Smoke rolling outward as it cools.
  if (k > 0.25) {
    const sk = (k - 0.25) / 0.75;
    for (let i = 0; i < 7; i++) {
      const ang = rnd(seed, i) * TAU;
      const d = r * (0.4 + 0.6 * sk) * (0.6 + 0.4 * rnd(seed, i + 3));
      g.fillStyle(col(GAS.smoke), 0.35 * (1 - sk));
      g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d - sk * 10, r * (0.25 + 0.2 * sk));
    }
  }
  g.fillStyle(col(GAS.fireRed), 0.5 * fireA);
  g.fillCircle(x, y, r * e);
  g.fillStyle(col(GAS.fire), 0.6 * fireA);
  for (let i = 0; i < 8; i++) {
    const ang = rnd(seed, i + 10) * TAU;
    const d = r * e * 0.55 * rnd(seed, i + 12);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d, r * e * (0.3 + 0.2 * rnd(seed, i + 14)));
  }
  g.fillStyle(col(GAS.fireLit), 0.75 * fireA);
  g.fillCircle(x, y, r * e * 0.5);
  g.fillStyle(col(GAS.fireCore), 0.9 * fireA);
  g.fillCircle(x, y, r * e * 0.25);
  g.lineStyle(3, col(GAS.fireLit), 0.7 * fireA);
  g.strokeCircle(x, y, r * (0.6 + 0.5 * e));
}

// ── The match ──────────────────────────────────────────────────────────────

/** A lit match tumbling through the air. `lift` is its height above its ground point. */
export function drawMatch(
  g: Phaser.GameObjects.Graphics, col: GasColorFn, x: number, y: number, lift: number, spin: number, t: number, alpha = 1,
): void {
  // Its shadow on the ground.
  g.fillStyle(0x000000, 0.25 * alpha * Math.max(0.3, 1 - lift / 120));
  g.fillEllipse(x, y + 2, 10, 4);
  const hy = y - lift;
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  const ax = x - c * 7;
  const ay = hy - s * 7;
  const bx = x + c * 7;
  const by = hy + s * 7;
  g.lineStyle(2.2, col(GAS.wood), alpha);
  g.lineBetween(ax, ay, bx, by);
  g.fillStyle(col(GAS.matchHead), alpha);
  g.fillCircle(bx, by, 2.4);
  // The flame on its head.
  const fl = 1 + 0.25 * Math.sin(t * 30);
  g.fillStyle(col(GAS.fire), 0.7 * alpha);
  g.fillCircle(bx, by - 2, 4 * fl);
  g.fillStyle(col(GAS.fireLit), 0.85 * alpha);
  g.fillCircle(bx, by - 2.5, 2.6 * fl);
  g.fillStyle(col(GAS.fireCore), alpha);
  g.fillCircle(bx, by - 2.8, 1.3);
}

// ── Gas ghouls ─────────────────────────────────────────────────────────────

/** A gas ghoul: a hooded wisp of gas with glowing eyes and a ragged trailing tail. */
export function drawGhoul(
  g: Phaser.GameObjects.Graphics, col: GasColorFn, x: number, y: number, ang: number, t: number, seed: number, alpha = 1,
): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  // The tail, streaming back and wavering.
  for (let i = 6; i >= 1; i--) {
    const back = i * 5.5;
    const wav = Math.sin(t * 10 + i * 0.9 + seed) * i * 0.9;
    const px = x - c * back - s * wav;
    const py = y - s * back + c * wav;
    g.fillStyle(col(i % 2 ? GAS.gasDeep : GAS.gas), (0.5 - i * 0.06) * alpha);
    g.fillCircle(px, py, 8 - i * 0.9);
  }
  // The head.
  g.fillStyle(col(GAS.gasDeep), 0.75 * alpha);
  g.fillCircle(x, y, 10);
  g.fillStyle(col(GAS.gas), 0.8 * alpha);
  g.fillCircle(x + c * 1.5, y + s * 1.5 - 1, 8);
  g.fillStyle(col(GAS.gasLit), 0.5 * alpha);
  g.fillCircle(x + c * 2.5 - 2, y + s * 2.5 - 3, 4);
  // A gaping mouth and two hollow glowing eyes, looking where it flies.
  const px = -s;
  const py = c;
  const ex = x + c * 4;
  const ey = y + s * 4 - 2;
  g.fillStyle(col(GAS.gasShade), 0.9 * alpha);
  g.fillEllipse(ex + c * 2, ey + 5, 5, 4 + 1.5 * Math.sin(t * 8 + seed));
  g.fillStyle(col(GAS.ghoulEye), alpha);
  g.fillCircle(ex + px * 3.2, ey + py * 3.2 * 0.5, 1.8);
  g.fillCircle(ex - px * 3.2, ey - py * 3.2 * 0.5, 1.8);
}

// ── HUD ────────────────────────────────────────────────────────────────────

/**
 * The glass gas bar: a steel-capped glass tube with gas sloshing inside. `surge` 0…1 lights it while
 * the regen is boosted after a beating; `pushing` streams bubbles while Full of Gas drains it.
 */
export function drawGasBar(
  g: Phaser.GameObjects.Graphics, col: GasColorFn, cx: number, top: number, w: number, frac: number,
  t: number, surge: number, pushing: boolean, flash: number,
): void {
  const h = 12;
  const x0 = cx - w / 2;
  // Steel end caps and backing.
  g.fillStyle(col(GAS.steelDeep), 0.9);
  g.fillRoundedRect(x0 - 6, top - 2, w + 12, h + 4, 5);
  g.fillStyle(col(GAS.steel), 1);
  g.fillRoundedRect(x0 - 6, top - 1, 6, h + 2, 2);
  g.fillRoundedRect(x0 + w, top - 1, 6, h + 2, 2);
  g.fillStyle(col(GAS.rivet), 1);
  g.fillCircle(x0 - 3, top + h / 2, 1.2);
  g.fillCircle(x0 + w + 3, top + h / 2, 1.2);
  // Glass.
  g.fillStyle(col(GAS.glass), 0.18);
  g.fillRect(x0, top, w, h);
  // Gas.
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 0.5) {
    g.fillStyle(col(GAS.gasDeep), 0.85);
    g.fillRect(x0, top + 1, fw, h - 2);
    g.fillStyle(col(GAS.gas), 0.75);
    g.fillRect(x0, top + 2, fw, h - 6);
    // Churn inside the tube.
    for (let i = 0; i < Math.floor(fw / 9); i++) {
      const bx = x0 + ((i * 9 + t * 14) % Math.max(1, fw));
      const by = top + h / 2 + Math.sin(t * 3 + i) * 2;
      g.fillStyle(col(GAS.gasLit), 0.35);
      g.fillCircle(bx, by, 2 + rnd(i, 1));
    }
    // The meniscus.
    g.fillStyle(col(GAS.gasLit), 0.9);
    g.fillRect(x0 + fw - 1.5, top + 1, 1.5, h - 2);
    if (pushing) {
      for (let i = 0; i < 4; i++) {
        const k = (t * 2 + i / 4) % 1;
        g.fillStyle(col(GAS.glassEdge), 0.6 * (1 - k));
        g.fillCircle(x0 + fw - 4 - k * 20, top + h / 2 + Math.sin(i * 3 + t * 9) * 3, 1.2);
      }
    }
  }
  if (surge > 0) {
    g.lineStyle(2, col(GAS.gasLit), 0.5 * surge * (0.6 + 0.4 * Math.sin(t * 12)));
    g.strokeRect(x0 - 1, top - 1, w + 2, h + 2);
  }
  if (flash > 0) {
    g.fillStyle(col(GAS.fireRed), 0.4 * flash);
    g.fillRect(x0, top, w, h);
  }
  // Tick marks every quarter, and the glass's shine.
  g.lineStyle(1, col(GAS.steelDark), 0.7);
  for (let i = 1; i < 4; i++) g.lineBetween(x0 + (w * i) / 4, top + h - 3, x0 + (w * i) / 4, top + h);
  g.fillStyle(col(GAS.glassEdge), 0.35);
  g.fillRect(x0 + 2, top + 1.5, w - 4, 1.5);
}

/** A small gas gauge over a bot's head. */
export function drawGasPip(g: Phaser.GameObjects.Graphics, col: GasColorFn, x: number, y: number, frac: number): void {
  const w = 30;
  g.fillStyle(col(GAS.steelDeep), 0.85);
  g.fillRoundedRect(x - w / 2 - 2, y - 2, w + 4, 6, 2);
  g.fillStyle(col(GAS.gas), 0.9);
  g.fillRect(x - w / 2, y - 0.5, w * Math.max(0, Math.min(1, frac)), 3);
}

/**
 * The fuzzy screen of someone who breathed too much gas: smog drifting across the whole view, a
 * crawl of static, and the edges closing in. Drawn in screen space; `k` 0…1 is its strength.
 */
export function drawHaze(g: Phaser.GameObjects.Graphics, col: GasColorFn, w: number, h: number, t: number, k: number): void {
  if (k <= 0.01) return;
  // Smog banks drifting across.
  for (let i = 0; i < 9; i++) {
    const sp = 18 + 14 * rnd(i, 2);
    const bx = ((rnd(i, 1) * (w + 400) + t * sp) % (w + 400)) - 200;
    const by = rnd(i, 3) * h + Math.sin(t * 0.6 + i) * 30;
    const br = 120 + 90 * rnd(i, 4);
    g.fillStyle(col(i % 2 ? GAS.gas : GAS.murk), 0.13 * k);
    g.fillCircle(bx, by, br);
    g.fillStyle(col(GAS.gasLit), 0.05 * k);
    g.fillCircle(bx + 20, by - 15, br * 0.6);
  }
  // Static: a fresh crawl of specks every frame.
  const n = Math.floor(260 * k);
  for (let i = 0; i < n; i++) {
    const sx = Math.random() * w;
    const sy = Math.random() * h;
    g.fillStyle(Math.random() < 0.5 ? 0xffffff : 0x1a1f10, 0.22 * k);
    g.fillRect(sx, sy, 2, 2);
  }
  // Scan bands rolling down.
  for (let i = 0; i < 3; i++) {
    const by = ((t * 90 + i * h / 3) % h);
    g.fillStyle(col(GAS.gasLit), 0.06 * k);
    g.fillRect(0, by, w, 10);
  }
  // The edges close in.
  for (let i = 0; i < 6; i++) {
    const e = 14 + i * 14;
    g.lineStyle(28, col(GAS.gasShade), 0.08 * k);
    g.strokeRect(-14 + e - 14, -14 + e - 14, w + 28 - (e - 14) * 2, h + 28 - (e - 14) * 2);
  }
}
