import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Alcohol — a purple Greek god of wine in a white toga, a grape branch growing out of his head.
 * Everything the kit draws lives here: the god, the flask and the Molotov in flight, alcohol
 * puddles (plain and burning), splashes, Drunken Rage's flask whip, the poisoned wine glasses,
 * the drunk-screen overlay and the drunkenness meter.
 */

export type AlcoholColorFn = ColorFn;

export const AL = {
  body: 0x8a3fbf,
  bodyLit: 0xae6ce0,
  bodyDark: 0x5a2380,
  cheek: 0xe0559a,
  toga: 0xf3ecd9,
  togaShade: 0xc9bfa6,
  gold: 0xd8b04a,
  goldLit: 0xffe08a,
  grape: 0x5b2a86,
  grapeLit: 0x9d62d1,
  grapeDark: 0x34164f,
  leaf: 0x5d9a3a,
  leafLit: 0x8cc85a,
  leafDark: 0x3a6624,
  vine: 0x6b4a2a,
  wine: 0x8e1b3a,
  wineLit: 0xd2466c,
  booze: 0xd9a441,
  boozeLit: 0xffd98a,
  glass: 0xcfe9e4,
  cork: 0xa87a48,
  flame: 0xff8a2a,
  flameHot: 0xffe066,
  ember: 0xd2401c,
  rage: 0xe23a3a,
  poison: 0x5fd35a,
};

const ALCOHOL_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.2, color: AL.grapeLit, alpha: 0.16 },
    { r: 6, color: AL.bodyDark, alpha: 1 },
    { r: 4.8, color: AL.body, alpha: 1, ox: -0.5, oy: -0.5 },
    { r: 1.6, color: AL.bodyLit, alpha: 0.9, ox: -1.6, oy: -1.8 },
  ],
  eyeWhite: 0xf6eef8,
  eyePupil: 0x2a0f3a,
  squash: { div: 15, x: 0.3, y: 0.2 },
};

// ── The god ─────────────────────────────────────────────────────────────────

export class AlcoholAvatar extends BaseAvatar {
  /** 0…1 how drunk he is (rosier cheeks, a sway, the grapes swing). */
  drunk = 0;
  /** Drunken Rage is on. */
  raging = false;
  /** Auto-brewery is on: the grapes ferment and bubble. */
  brewing = false;
  /** 0…1 flare on a throw. Decays on its own. */
  flare = 0;

  constructor(scene: Phaser.Scene, tint: AlcoholColorFn, depth = 6) {
    super(scene, tint, depth, ALCOHOL_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 260);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? AL.goldLit : AL.grapeLit), on ? 0.38 : 0.16));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(AL.bodyDark), 0.4 * a);
    g.fillEllipse(x, y + 20, 38, 9);
    if (this.raging) {
      const p = 0.5 + 0.5 * Math.sin(this.t * 12);
      g.fillStyle(col(AL.rage), (0.16 + 0.12 * p) * a);
      g.fillCircle(x, y, 30 + p * 3);
    }
    g.fillStyle(col(AL.grapeLit), (0.05 + 0.08 * this.drunk + 0.2 * this.flare) * a);
    g.fillCircle(x, y, 27);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const sway = Math.sin(this.t * 2.1) * 1.6 * this.drunk;
    const cx = x + sway;
    // The purple god.
    g.fillStyle(col(AL.bodyDark), alpha);
    g.fillCircle(cx, y, 17.5);
    g.fillStyle(col(AL.body), alpha);
    g.fillCircle(cx - 0.6, y - 1, 15.8);
    g.fillStyle(col(AL.bodyLit), 0.5 * alpha);
    g.fillEllipse(cx - 5, y - 8, 10, 6);
    // Cheeks flush with drink.
    const flush = 0.15 + 0.65 * this.drunk;
    g.fillStyle(col(AL.cheek), flush * alpha);
    g.fillEllipse(cx - 9, y + 1, 6, 3.6);
    g.fillEllipse(cx + 9, y + 1, 6, 3.6);
    // The toga: white cloth over the lower half, slung over the left shoulder.
    g.fillStyle(col(AL.toga), alpha);
    g.beginPath();
    g.arc(cx, y, 17.5, 0.05, Math.PI - 0.05);
    g.lineTo(cx - 17, y + 2);
    g.lineTo(cx - 13, y - 7);
    g.lineTo(cx - 8, y - 9);
    g.lineTo(cx + 9, y + 5);
    g.lineTo(cx + 17, y + 3);
    g.closePath();
    g.fillPath();
    // Folds.
    g.lineStyle(1.1, col(AL.togaShade), 0.85 * alpha);
    g.lineBetween(cx - 10, y - 5, cx + 4, y + 15);
    g.lineBetween(cx - 4, y - 3, cx + 9, y + 12);
    g.lineBetween(cx - 14, y + 3, cx - 7, y + 15);
    // Gold hem and the shoulder brooch.
    g.lineStyle(1.4, col(AL.gold), alpha);
    g.beginPath();
    g.moveTo(cx - 8, y - 9);
    g.lineTo(cx + 9, y + 5);
    g.lineTo(cx + 17, y + 3);
    g.strokePath();
    g.fillStyle(col(AL.gold), alpha);
    g.fillCircle(cx - 10, y - 7.5, 2.4);
    g.fillStyle(col(AL.goldLit), alpha);
    g.fillCircle(cx - 10.6, y - 8.1, 0.9);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const sway = Math.sin(this.t * 2.1) * 1.6 * this.drunk;
    const cx = x + sway;
    const top = y - 15;
    // A grape branch out of the crown: a curling vine, two leaves, a hanging bunch.
    const lean = Math.sin(this.t * 1.7) * (0.12 + 0.3 * this.drunk);
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 8;
      const a = -Math.PI / 2 + lean * k + Math.sin(k * 3.2) * 0.45;
      const prev = pts[i - 1] ?? { x: cx + 1, y: top };
      pts.push(i === 0 ? prev : { x: prev.x + Math.cos(a) * 2.6, y: prev.y + Math.sin(a) * 2.6 });
    }
    g.lineStyle(2.4, col(AL.vine), alpha);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (const p of pts) g.lineTo(p.x, p.y);
    g.strokePath();
    // A curly tendril.
    const tip = pts[8];
    g.lineStyle(1, col(AL.leafDark), 0.9 * alpha);
    g.beginPath();
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const r = 4 * (1 - k * 0.7);
      const a = k * TAU * 1.2 + this.t * 0.5;
      const px = tip.x + 2 + Math.cos(a) * r;
      const py = tip.y - 2 + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokePath();
    // Leaves.
    drawLeaf(g, col, pts[3].x - 1, pts[3].y, -2.4 + lean, 7, alpha);
    drawLeaf(g, col, pts[6].x + 1, pts[6].y, -0.6 + lean, 6, alpha);
    // The bunch hangs off the branch and swings.
    const hang = pts[5];
    const swing = Math.sin(this.t * 2.3) * (0.2 + 0.5 * this.drunk);
    const bx = hang.x + 6 + Math.sin(swing) * 4;
    const by = hang.y + 3;
    g.lineStyle(1, col(AL.vine), alpha);
    g.lineBetween(hang.x, hang.y, bx, by - 2);
    drawGrapes(g, col, bx, by, 1, alpha, this.brewing ? this.t : 0);
    // Brewing: little bubbles rise off the bunch.
    if (this.brewing) {
      for (let i = 0; i < 4; i++) {
        const ph = (this.t * 0.9 + i / 4) % 1;
        g.fillStyle(col(AL.boozeLit), (1 - ph) * 0.7 * alpha);
        g.fillCircle(bx + Math.sin(ph * 9 + i) * 3, by - ph * 18, 0.8 + ph * 1.1);
      }
    }
    // A laurel of gold when mastered.
    if (this.mastered) {
      for (let s = -1; s <= 1; s += 2) {
        for (let i = 0; i < 4; i++) {
          const a = -Math.PI / 2 + s * (0.5 + i * 0.32);
          drawLeaf(g, (c) => col(c === AL.leaf ? AL.gold : c === AL.leafLit ? AL.goldLit : AL.gold), cx + Math.cos(a) * 16, y - 2 + Math.sin(a) * 15, a + s * 1.3, 4, alpha);
        }
      }
    }
  }
}

function drawLeaf(g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, x: number, y: number, ang: number, s: number, alpha: number): void {
  const c = Math.cos(ang);
  const sn = Math.sin(ang);
  const P = (u: number, v: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + c * u - sn * v, y + sn * u + c * v);
  // A three-lobed vine leaf.
  g.fillStyle(col(AL.leaf), alpha);
  g.fillPoints([P(0, 0), P(s * 0.4, -s * 0.5), P(s * 0.55, -s * 0.2), P(s, -s * 0.35), P(s * 0.85, 0), P(s, s * 0.35), P(s * 0.55, s * 0.2), P(s * 0.4, s * 0.5)], true);
  g.lineStyle(0.8, col(AL.leafDark), 0.9 * alpha);
  const a = P(0, 0);
  const b = P(s * 0.85, 0);
  g.lineBetween(a.x, a.y, b.x, b.y);
  g.fillStyle(col(AL.leafLit), 0.6 * alpha);
  const h = P(s * 0.45, -s * 0.18);
  g.fillCircle(h.x, h.y, s * 0.12);
}

/** A bunch of grapes, `s` its scale. `bubble` (seconds) makes them wobble as they ferment. */
export function drawGrapes(
  g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, x: number, y: number, s: number, alpha: number, bubble = 0,
): void {
  const rows = [3, 3, 2, 1];
  let yy = y;
  for (let r = 0; r < rows.length; r++) {
    const n = rows[r];
    for (let i = 0; i < n; i++) {
      const wob = bubble ? Math.sin(bubble * 6 + r * 2 + i) * 0.4 : 0;
      const gx = x + (i - (n - 1) / 2) * 3.3 * s;
      const gy = yy;
      g.fillStyle(col(AL.grapeDark), alpha);
      g.fillCircle(gx, gy, (2.1 + wob * 0.2) * s);
      g.fillStyle(col(AL.grape), alpha);
      g.fillCircle(gx - 0.2 * s, gy - 0.2 * s, (1.8 + wob * 0.2) * s);
      g.fillStyle(col(AL.grapeLit), 0.85 * alpha);
      g.fillCircle(gx - 0.7 * s, gy - 0.7 * s, 0.55 * s);
    }
    yy += 2.8 * s;
  }
}

// ── Bottles ─────────────────────────────────────────────────────────────────

/** A round-bellied flask of liquor, spinning at `rot`. */
export function drawFlask(
  g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, x: number, y: number, rot: number, s: number, alpha: number,
): void {
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  const P = (u: number, v: number): { x: number; y: number } => ({ x: x + c * u - sn * v, y: y + sn * u + c * v });
  // Belly.
  const b = P(0, 2 * s);
  g.fillStyle(col(AL.glass), 0.55 * alpha);
  g.fillCircle(b.x, b.y, 5.6 * s);
  g.fillStyle(col(AL.booze), 0.95 * alpha);
  g.fillCircle(b.x, b.y + 0.6 * s, 4.6 * s);
  g.fillStyle(col(AL.boozeLit), 0.8 * alpha);
  g.fillCircle(b.x - 1.6 * s, b.y - 0.8 * s, 1.4 * s);
  // Neck and cork.
  const n0 = P(0, -3 * s);
  const n1 = P(0, -7 * s);
  g.lineStyle(3 * s, col(AL.glass), 0.75 * alpha);
  g.lineBetween(n0.x, n0.y, n1.x, n1.y);
  const k = P(0, -8.4 * s);
  g.fillStyle(col(AL.cork), alpha);
  g.fillCircle(k.x, k.y, 1.9 * s);
  // Glint.
  g.fillStyle(0xffffff, 0.7 * alpha);
  const gl = P(-3 * s, 0);
  g.fillCircle(gl.x, gl.y, 0.9 * s);
}

/** A Molotov: a tall bottle, a rag stuffed in the neck, burning. */
export function drawMolotov(
  g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, x: number, y: number, rot: number, s: number, t: number, alpha: number,
): void {
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  const P = (u: number, v: number): { x: number; y: number } => ({ x: x + c * u - sn * v, y: y + sn * u + c * v });
  const pts = [P(-3.6 * s, 6 * s), P(3.6 * s, 6 * s), P(3.6 * s, -1 * s), P(1.6 * s, -4 * s), P(1.6 * s, -7 * s), P(-1.6 * s, -7 * s), P(-1.6 * s, -4 * s), P(-3.6 * s, -1 * s)];
  g.fillStyle(col(AL.wine), 0.9 * alpha);
  g.fillPoints(pts as Phaser.Math.Vector2[], true);
  const lit = [P(-2.6 * s, 5 * s), P(-0.8 * s, 5 * s), P(-0.8 * s, -1 * s), P(-2.6 * s, -1 * s)];
  g.fillStyle(col(AL.wineLit), 0.6 * alpha);
  g.fillPoints(lit as Phaser.Math.Vector2[], true);
  // The rag.
  const r0 = P(0, -7 * s);
  const r1 = P(1.5 * s, -10.5 * s);
  g.lineStyle(2.4 * s, col(AL.toga), alpha);
  g.lineBetween(r0.x, r0.y, r1.x, r1.y);
  // Its flame, flickering upward regardless of spin.
  const f = Math.sin(t * 30) * 0.25 + 1;
  g.fillStyle(col(AL.flame), 0.85 * alpha);
  g.fillEllipse(r1.x, r1.y - 3 * s * f, 5 * s, 8 * s * f);
  g.fillStyle(col(AL.flameHot), 0.9 * alpha);
  g.fillEllipse(r1.x, r1.y - 2 * s * f, 2.6 * s, 4.5 * s * f);
}

/** A flask on its way: shadow on the ground, the bottle up on its arc. */
export function drawLob(
  g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, x: number, y: number, h: number, rot: number, t: number, molotov: boolean, alpha = 1,
): void {
  g.fillStyle(0x000000, 0.22 * alpha * Math.max(0.3, 1 - h / 160));
  g.fillEllipse(x, y + 2, 12 - Math.min(6, h / 25), 4);
  if (molotov) drawMolotov(g, col, x, y - h, rot, 1.05, t, alpha);
  else drawFlask(g, col, x, y - h, rot, 1, alpha);
}

/** Where a lob will land: a faint ring, tightening as it falls. */
export function drawLandingMark(g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, x: number, y: number, r: number, k: number, fire: boolean): void {
  g.lineStyle(1.2, col(fire ? AL.flame : AL.booze), 0.25 + 0.35 * k);
  g.strokeCircle(x, y, r * (1.15 - 0.15 * k));
}

// ── Puddles ─────────────────────────────────────────────────────────────────

/** An alcohol puddle. `burn` 0…1 sets it alight. */
export function drawPuddle(
  g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, x: number, y: number, r: number, seed: number, t: number, alpha: number, burn: number,
): void {
  if (alpha <= 0.01) return;
  const n = 14;
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const rr = r * (0.82 + 0.18 * Math.sin(a * 3 + seed * 2.3) + 0.04 * Math.sin(t * 2 + i + seed));
    pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.62));
  }
  g.fillStyle(col(burn > 0 ? AL.ember : AL.booze), (burn > 0 ? 0.5 : 0.42) * alpha);
  g.fillPoints(pts, true);
  g.fillStyle(col(AL.boozeLit), 0.28 * alpha);
  g.fillEllipse(x - r * 0.25, y - r * 0.12, r * 0.7, r * 0.22);
  g.lineStyle(1, col(AL.wine), 0.35 * alpha);
  g.strokePoints(pts, true);
  if (burn <= 0) {
    // A slow ripple.
    const ph = (t * 0.5 + seed) % 1;
    g.lineStyle(0.8, col(AL.boozeLit), (1 - ph) * 0.35 * alpha);
    g.strokeEllipse(x + Math.sin(seed * 5) * r * 0.3, y, r * ph * 0.9, r * ph * 0.55);
    return;
  }
  // Flames dancing across it.
  const flames = Math.max(3, Math.round(r / 7));
  for (let i = 0; i < flames; i++) {
    const a = seed * 7 + i * 2.39;
    const d = r * 0.7 * ((i * 0.618 + seed) % 1);
    const fx = x + Math.cos(a) * d;
    const fy = y + Math.sin(a) * d * 0.6;
    const flick = 0.75 + 0.35 * Math.sin(t * 17 + i * 1.7 + seed);
    const h = (7 + (i % 3) * 3) * flick * burn;
    g.fillStyle(col(AL.ember), 0.7 * alpha);
    g.fillEllipse(fx, fy - h * 0.4, 6, h);
    g.fillStyle(col(AL.flame), 0.85 * alpha);
    g.fillEllipse(fx, fy - h * 0.45, 4, h * 0.75);
    g.fillStyle(col(AL.flameHot), 0.9 * alpha);
    g.fillEllipse(fx, fy - h * 0.3, 2, h * 0.4);
  }
}

/** A flask (or Molotov) bursting: a splash ring and flying droplets, `k` 0…1. */
export function drawSplash(
  g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, x: number, y: number, r: number, k: number, seed: number, fire: boolean,
): void {
  const a = 1 - k;
  if (fire) {
    g.fillStyle(col(AL.flameHot), 0.55 * a * a);
    g.fillCircle(x, y, r * (0.3 + 0.7 * k));
    g.fillStyle(col(AL.flame), 0.4 * a);
    g.fillCircle(x, y, r * (0.5 + 0.5 * k));
  }
  g.lineStyle(3 * a + 0.5, col(fire ? AL.flame : AL.booze), 0.8 * a);
  g.strokeEllipse(x, y, r * 2 * (0.3 + 0.7 * k), r * 1.25 * (0.3 + 0.7 * k));
  for (let i = 0; i < 12; i++) {
    const ang = seed * 3 + i * 0.52;
    const d = r * (0.25 + 0.85 * k) * (0.7 + 0.3 * Math.sin(i * 2.1 + seed));
    const up = Math.sin(k * Math.PI) * (10 + (i % 4) * 5);
    g.fillStyle(col(i % 3 === 0 ? AL.boozeLit : fire ? AL.flame : AL.booze), 0.9 * a);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.62 - up, 1.2 + (i % 3) * 0.6);
  }
  // Glass shards.
  for (let i = 0; i < 5; i++) {
    const ang = seed * 5 + i * 1.26;
    const d = r * 0.8 * k;
    g.fillStyle(col(AL.glass), 0.8 * a);
    g.fillTriangle(
      x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.6,
      x + Math.cos(ang) * d + 2, y + Math.sin(ang) * d * 0.6 + 1,
      x + Math.cos(ang) * d - 1, y + Math.sin(ang) * d * 0.6 + 2,
    );
  }
}

/** Drunken Rage's whip: a lash of liquor flung out of the flask along `ang`, `k` 0…1 of the swing. */
export function drawWhip(
  g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, sx: number, sy: number, ang: number, len: number, k: number, seed: number,
): void {
  const out = Math.min(1, k * 2.2);
  const fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
  const swing = (0.5 - k) * 0.9;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const d = len * out * u;
    const a = ang + swing * u + Math.sin(u * 7 + seed + k * 10) * 0.08 * u;
    pts.push({ x: sx + Math.cos(a) * d, y: sy + Math.sin(a) * d });
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const u = i / 14;
    g.lineStyle((6 - u * 4.5) * fade + 0.5, col(u > 0.8 ? AL.boozeLit : AL.booze), 0.85 * fade);
    g.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
  }
  const tip = pts[pts.length - 1];
  for (let i = 0; i < 5; i++) {
    const a = ang + (i - 2) * 0.4;
    const d = 4 + k * 14 + i;
    g.fillStyle(col(AL.boozeLit), 0.8 * fade);
    g.fillCircle(tip.x + Math.cos(a) * d, tip.y + Math.sin(a) * d, 1.4);
  }
  drawFlask(g, col, sx, sy, ang + Math.PI / 2, 0.8, Math.min(1, fade * 1.5));
}

// ── Till Death Do We Drink ──────────────────────────────────────────────────

/** A wine glass of poisoned wine over a drinker's head. `fill` 0…1 left in it. */
export function drawWineGlass(
  g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, x: number, y: number, s: number, fill: number, t: number, alpha: number,
): void {
  // Bowl.
  g.fillStyle(col(AL.glass), 0.35 * alpha);
  g.fillEllipse(x, y, 11 * s, 12 * s);
  if (fill > 0.02) {
    const top = y + 5.5 * s - 10 * s * fill;
    g.fillStyle(col(AL.wine), 0.9 * alpha);
    g.beginPath();
    g.arc(x, y, 5.3 * s, 0, Math.PI);
    g.lineTo(x - 5.3 * s, Math.min(y, top));
    g.lineTo(x + 5.3 * s, Math.min(y, top));
    g.closePath();
    g.fillPath();
    // A green curl of poison rising off it.
    const ph = (t * 0.8) % 1;
    g.fillStyle(col(AL.poison), (1 - ph) * 0.7 * alpha);
    g.fillCircle(x + Math.sin(ph * 8) * 2 * s, top - ph * 10 * s, (0.8 + ph) * s);
  }
  g.lineStyle(1, col(AL.glass), 0.8 * alpha);
  g.strokeEllipse(x, y, 11 * s, 12 * s);
  // Stem and foot.
  g.lineStyle(1.4 * s, col(AL.glass), 0.8 * alpha);
  g.lineBetween(x, y + 6 * s, x, y + 12 * s);
  g.fillStyle(col(AL.glass), 0.7 * alpha);
  g.fillEllipse(x, y + 12.5 * s, 8 * s, 2.2 * s);
  g.fillStyle(0xffffff, 0.6 * alpha);
  g.fillCircle(x - 2.6 * s, y - 2 * s, 0.9 * s);
}

/**
 * The poison clock, over the middle of the screen: twelve skull-pips burning out one a second
 * around a wine glass.
 */
export function drawPoisonClock(
  g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, x: number, y: number, left: number, total: number, t: number,
): void {
  const k = Phaser.Math.Clamp(left / total, 0, 1);
  const urgent = left < 3000 ? 0.5 + 0.5 * Math.sin(t * 14) : 0;
  g.fillStyle(0x12061a, 0.6);
  g.fillCircle(x, y, 24);
  g.lineStyle(2, col(AL.poison), 0.5 + 0.4 * urgent);
  g.strokeCircle(x, y, 24);
  const n = Math.round(total / 1000);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * TAU;
    const on = i < Math.ceil(k * n);
    g.fillStyle(col(on ? AL.poison : AL.grapeDark), on ? 0.95 : 0.6);
    g.fillCircle(x + Math.cos(a) * 19, y + Math.sin(a) * 19, on ? 2.2 : 1.6);
  }
  drawWineGlass(g, col, x, y - 4, 1.2, k, t, 1);
}

// ── Screen + HUD ────────────────────────────────────────────────────────────

/**
 * The local player's drunk screen, `d` 0…1: a purple swim at the edges, a warm wash, and past
 * halfway, floating bubbles and a doubled ghost ring around the middle.
 */
export function drawDrunkScreen(g: Phaser.GameObjects.Graphics, w: number, h: number, t: number, d: number): void {
  if (d <= 0.01) return;
  const edge = 0.12 + 0.3 * d;
  for (let i = 0; i < 6; i++) {
    const inset = i * 14 + Math.sin(t * 1.7 + i) * 6 * d;
    g.lineStyle(16, AL.grape, edge * (1 - i / 6) * (0.7 + 0.3 * Math.sin(t * 2.3 + i)));
    g.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  }
  g.fillStyle(AL.booze, 0.04 + 0.08 * d * (0.6 + 0.4 * Math.sin(t * 1.1)));
  g.fillRect(0, 0, w, h);
  if (d < 0.45) return;
  const e = (d - 0.45) / 0.55;
  for (let i = 0; i < 14; i++) {
    const ph = (t * (0.12 + (i % 4) * 0.04) + i * 0.137) % 1;
    const bx = ((i * 197) % w) + Math.sin(t + i) * 30;
    const by = h * (1 - ph);
    g.lineStyle(1.5, AL.boozeLit, 0.25 * e * (1 - ph));
    g.strokeCircle(bx, by, 6 + (i % 5) * 4);
  }
  // Seeing double: a ghosted ring drifting round the middle.
  const gx = w / 2 + Math.cos(t * 0.9) * 26 * e;
  const gy = h / 2 + Math.sin(t * 1.3) * 18 * e;
  g.lineStyle(10, AL.grapeLit, 0.07 * e);
  g.strokeCircle(gx, gy, Math.min(w, h) * 0.36);
}

/** The player's drunkenness meter: a wine bottle laid on its side under the top health bar. */
export function drawDrunkMeter(
  g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, cx: number, y: number, w: number, fill: number, t: number,
  brewing: boolean, raging: boolean, flash: number,
): void {
  const h = 9;
  const x0 = cx - w / 2;
  g.fillStyle(0x12061a, 0.7);
  g.fillRoundedRect(x0 - 2, y - 2, w + 4, h + 4, 5);
  const fw = Math.max(0, Math.min(1, fill)) * w;
  if (fw > 1) {
    g.fillStyle(col(raging ? AL.rage : AL.wine), 0.95);
    g.fillRoundedRect(x0, y, fw, h, 4);
    g.fillStyle(col(raging ? 0xff8a8a : AL.wineLit), 0.55);
    g.fillRect(x0 + 2, y + 1.5, Math.max(0, fw - 4), 2);
    if (brewing) {
      for (let i = 0; i < 5; i++) {
        const ph = (t * 0.7 + i / 5) % 1;
        g.fillStyle(col(AL.boozeLit), 0.7 * (1 - Math.abs(ph - 0.5) * 2));
        g.fillCircle(x0 + ph * fw, y + h / 2 + Math.sin(t * 5 + i) * 2, 1.3);
      }
    }
  }
  // Tick marks at the quarters — the stumbling gets worse past each.
  g.lineStyle(1, col(AL.toga), 0.35);
  for (let i = 1; i < 4; i++) g.lineBetween(x0 + (w * i) / 4, y + 1, x0 + (w * i) / 4, y + h - 1);
  g.lineStyle(1.4, col(flash > 0 ? AL.rage : AL.gold), flash > 0 ? 0.6 + 0.4 * flash : 0.8);
  g.strokeRoundedRect(x0 - 2, y - 2, w + 4, h + 4, 5);
  drawGrapes(g, col, x0 - 10, y - 1, 0.8, 1, brewing ? t : 0);
}

/** A bot's (or anyone's) drunkenness over its head: a short purple pip bar. */
export function drawDrunkPip(g: Phaser.GameObjects.Graphics, col: AlcoholColorFn, x: number, y: number, fill: number): void {
  g.fillStyle(0x12061a, 0.6);
  g.fillRoundedRect(x - 14, y - 2, 28, 4, 2);
  g.fillStyle(col(AL.wine), 0.95);
  g.fillRoundedRect(x - 14, y - 2, 28 * Math.max(0, Math.min(1, fill)), 4, 2);
}

/** Bubbles and a hiccup swirl over a drunk head, `d` 0…1. */
export function drawTipsy(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, d: number, seed: number): void {
  if (d <= 0.05) return;
  const n = 1 + Math.round(d * 3);
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.8 + i / n + seed) % 1;
    g.fillStyle(AL.boozeLit, (1 - ph) * 0.7);
    g.fillCircle(x + Math.sin(ph * 7 + i * 2 + seed) * 6, y - ph * 16, 1 + ph * 1.5);
  }
  if (d > 0.5) {
    // Little spinning stars once they're properly gone.
    for (let i = 0; i < 3; i++) {
      const a = t * 4 + i * TAU / 3;
      g.fillStyle(AL.grapeLit, 0.8 * (d - 0.5) * 2);
      g.fillCircle(x + Math.cos(a) * 11, y + 4 + Math.sin(a) * 4, 1.5);
    }
  }
}
