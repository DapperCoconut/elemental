import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Space's art — space as the concept (what things take up), not the place. Everything is red and
 * white, and everything is built out of *hollow squares*: the rig wears a drift of them, the daggers
 * are cut from them, the cluster is a knot of them, and the arena slice is a seam of them. Every
 * function here is a Graphics painter called each frame by `SpaceKit`; nothing owns state but the rig.
 */

export type SpaceColorFn = ColorFn;

/** Palette. Run every colour through the owner's `SpaceColorFn` so skins can recolour it. */
export const SPACE = {
  red: 0xe3202f,
  crimson: 0xb3121f,
  deep: 0x6e0a13,
  rose: 0xff6b75,
  blush: 0xffc4c8,
  white: 0xfdf7f7,
  paper: 0xf1e4e4,
  ink: 0x24060a,
  bolt: 0xfff1f1,
};

/** Lerp red → white: 0 is the dagger at the hand (blood red), 1 the far one (nearly white). */
export function redToWhite(k: number): number {
  const a = Phaser.Display.Color.ValueToColor(SPACE.red);
  const b = Phaser.Display.Color.ValueToColor(SPACE.blush);
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(a, b, 100, Math.round(Phaser.Math.Clamp(k, 0, 1) * 100));
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
}

// ── Shapes ────────────────────────────────────────────────────────────────────

/** A hollow (outline-only) square centred on (x, y), `s` wide, turned by `rot`. */
export function hollowSquare(
  g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, rot: number, color: number, alpha: number, lw = 1.6,
): void {
  if (alpha <= 0.01 || s <= 0.2) return;
  const h = s / 2;
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  const pts: Array<[number, number]> = [[-h, -h], [h, -h], [h, h], [-h, h]];
  g.lineStyle(lw, color, alpha);
  g.beginPath();
  pts.forEach(([px, py], i) => {
    const wx = x + px * c - py * sn;
    const wy = y + px * sn + py * c;
    if (i === 0) g.moveTo(wx, wy); else g.lineTo(wx, wy);
  });
  g.closePath();
  g.strokePath();
}

function filledSquare(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, rot: number, color: number, alpha: number): void {
  const h = s / 2;
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  const pts = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([px, py]) => new Phaser.Math.Vector2(x + px * c - py * sn, y + px * sn + py * c));
  g.fillStyle(color, alpha);
  g.fillPoints(pts, true);
}

/** A cheap deterministic noise in [0, 1). */
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** A jagged bolt from (x1, y1) to (x2, y2): a white core inside a red glow. */
export function drawBolt(
  g: Phaser.GameObjects.Graphics, col: SpaceColorFn, x1: number, y1: number, x2: number, y2: number,
  seed: number, jag: number, alpha: number, width = 2,
): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 2 || alpha <= 0.01) return;
  const n = Math.max(3, Math.round(len / 14));
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const off = i === 0 || i === n ? 0 : (hash(seed * 13 + i * 7.3) - 0.5) * 2 * jag;
    pts.push([x1 + (x2 - x1) * k + nx * off, y1 + (y2 - y1) * k + ny * off]);
  }
  for (const [w, c, a] of [[width * 3.2, SPACE.red, 0.35], [width * 1.6, SPACE.rose, 0.7], [width * 0.7, SPACE.bolt, 1]] as const) {
    g.lineStyle(w, col(c), a * alpha);
    g.beginPath();
    pts.forEach(([px, py], i) => { if (i === 0) g.moveTo(px, py); else g.lineTo(px, py); });
    g.strokePath();
  }
}

// ── The rig ───────────────────────────────────────────────────────────────────

const SPACE_AVATAR: AvatarSpec = {
  // Square-cut hands read as discs at this size; a red disc rimmed in white with a hard white pip.
  hands: [
    { r: 8.5, color: SPACE.white, alpha: 0.95 },
    { r: 6.6, color: SPACE.red, alpha: 1 },
    { r: 2.4, color: SPACE.white, alpha: 0.9, ox: -2, oy: -2 },
  ],
  eyeWhite: SPACE.white,
  eyePupil: SPACE.ink,
  squash: { div: 13, x: 0.45, y: 0.25 },
};

interface Floater { ph: number; r: number; spd: number; size: number; red: boolean; over: boolean; spin: number }

/**
 * A white orb rimmed in red, and the thing that makes it Space: hollow red and white squares that
 * drift around the body and across it, each turning slowly, as if the room were made of them and
 * kept rearranging. A small tilted square frame floats above the crown. Mastered: the frame doubles
 * and the drifting squares turn gold-edged.
 */
export class SpaceAvatar extends BaseAvatar {
  private floaters: Floater[] = [];
  private gold = false;
  /** 0–1: how hard the squares are flickering (the kit raises it during Crumple). */
  frenzy = 0;

  constructor(scene: Phaser.Scene, tint: SpaceColorFn, depth = 6) {
    super(scene, tint, depth, SPACE_AVATAR);
    for (let i = 0; i < 9; i++) {
      this.floaters.push({
        ph: Math.random() * TAU,
        r: i < 3 ? 4 + Math.random() * 10 : 22 + Math.random() * 16,
        spd: (0.35 + Math.random() * 0.5) * (Math.random() < 0.5 ? -1 : 1),
        size: i < 3 ? 5 + Math.random() * 3 : 4 + Math.random() * 6,
        red: i % 2 === 0,
        over: i < 3,
        spin: (Math.random() - 0.5) * 2.4,
      });
    }
  }

  protected applyMastery(on: boolean): void {
    this.gold = on;
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    g.fillStyle(this.tint(SPACE.red), 0.14 * a);
    g.fillCircle(x, y, 28);
    g.fillStyle(this.tint(SPACE.white), 0.1 * a);
    g.fillCircle(x, y, 23);
    g.fillStyle(this.tint(SPACE.deep), 0.25 * a);
    g.fillEllipse(x, y + 19, 34, 9);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const t = this.t;
    const col = this.tint;
    const jitter = this.frenzy;

    // The crown frame: one tilted square hovering over the head, a second inside it when mastered.
    const cy = y - 27 + Math.sin(t * 2.1) * 1.5;
    hollowSquare(g, x, cy, 11, t * 0.6 + Math.PI / 4, col(SPACE.red), 0.95 * alpha, 2);
    hollowSquare(g, x, cy, 6, -t * 0.9, col(SPACE.white), 0.9 * alpha, 1.4);
    if (this.gold) hollowSquare(g, x, cy, 16, -t * 0.4, col(0xffd75e), 0.8 * alpha, 1.2);

    // The drift: squares wandering around the body, three of them across it.
    for (const f of this.floaters) {
      const ang = f.ph + t * f.spd;
      const wob = Math.sin(t * 1.3 + f.ph * 3) * 3;
      const rr = f.r + wob + jitter * (hash(f.ph + Math.floor(t * 18)) - 0.5) * 14;
      const fx = x + Math.cos(ang) * rr;
      const fy = y + Math.sin(ang) * rr * 0.85;
      const flick = f.over ? 0.55 + 0.25 * Math.sin(t * 3 + f.ph) : 0.85;
      const c = f.red ? SPACE.red : SPACE.white;
      hollowSquare(g, fx, fy, f.size, f.ph + t * f.spin, col(c), flick * alpha, f.over ? 1.2 : 1.5);
      if (!f.red && !f.over) hollowSquare(g, fx, fy, f.size + 2.5, f.ph + t * f.spin, col(SPACE.red), 0.25 * alpha, 1);
      if (this.gold && !f.over) hollowSquare(g, fx, fy, f.size + 3, -(f.ph + t * f.spin), col(0xffd75e), 0.5 * alpha, 1);
    }
  }

  protected emitTrail(x: number, y: number): void {
    const s = this.scene.add.rectangle(x, y, 5, 5).setStrokeStyle(1.2, this.tint(SPACE.red), 0.9).setDepth(5.5);
    s.setRotation(Math.random() * TAU);
    this.scene.tweens.add({ targets: s, angle: s.angle + 90, alpha: 0, scale: 0.3, duration: 380, onComplete: () => s.destroy() });
  }
}

// ── Spatial Slice (Click) ─────────────────────────────────────────────────────

/**
 * One of the five daggers. `shade` 0 is the blood-red one by the hand, 1 the near-white one at the
 * end of the chain. `k` runs 0→1 over its life: it stabs out, holds, and fades.
 */
export function drawDagger(
  g: Phaser.GameObjects.Graphics, col: SpaceColorFn, x: number, y: number, ang: number, len: number, shade: number, k: number,
): void {
  if (k < 0 || k > 1) return;
  const thrust = k < 0.25 ? Phaser.Math.Easing.Back.Out(k / 0.25) : 1;
  const a = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const L = len * thrust;
  const bx = x - c * len * 0.5;
  const by = y - s * len * 0.5;
  const tip = { x: bx + c * L, y: by + s * L };
  const w = 4.2;
  const blade = col(redToWhite(shade));
  // Blade: a long kite from the guard to the point.
  g.fillStyle(blade, a);
  g.fillTriangle(bx - s * w, by + c * w, bx + s * w, by - c * w, tip.x, tip.y);
  // Fuller: a thin pale line down the middle.
  g.lineStyle(1, col(SPACE.white), 0.75 * a);
  g.lineBetween(bx, by, bx + c * L * 0.75, by + s * L * 0.75);
  // Edge glint.
  g.lineStyle(1.2, col(SPACE.white), (0.4 + 0.5 * shade) * a);
  g.lineBetween(bx + s * w, by - c * w, tip.x, tip.y);
  // Guard: a short hollow square bar, then a hilt.
  hollowSquare(g, bx, by, 7, ang, col(shade < 0.5 ? SPACE.white : SPACE.red), a, 1.6);
  g.lineStyle(3, col(SPACE.deep), a);
  g.lineBetween(bx, by, bx - c * 8, by - s * 8);
  // A spark of squares off the point as it lands.
  if (k < 0.35) {
    for (let i = 0; i < 3; i++) {
      const sa = ang + (i - 1) * 0.8;
      const d = 6 + k * 30;
      hollowSquare(g, tip.x + Math.cos(sa) * d, tip.y + Math.sin(sa) * d, 3.5, k * 8 + i, blade, (1 - k / 0.35) * a, 1);
    }
  }
}

// ── Constrict (E) ─────────────────────────────────────────────────────────────

export interface CutGeom { nx: number; ny: number; c: number }

/** The arena rectangle clipped to the half-plane `n·p > c` (the cut-off side). */
export function cutPolygon(rect: Phaser.Geom.Rectangle, cut: CutGeom): Array<{ x: number; y: number }> {
  const poly = [
    { x: rect.left, y: rect.top }, { x: rect.right, y: rect.top },
    { x: rect.right, y: rect.bottom }, { x: rect.left, y: rect.bottom },
  ];
  const side = (p: { x: number; y: number }): number => cut.nx * p.x + cut.ny * p.y - cut.c;
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sa = side(a);
    const sb = side(b);
    if (sa > 0) out.push(a);
    if ((sa > 0) !== (sb > 0)) {
      const k = sa / (sa - sb);
      out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    }
  }
  return out;
}

/** Where the cut line crosses the arena: its two ends, or null if it misses. */
export function cutSegment(rect: Phaser.Geom.Rectangle, cut: CutGeom): [{ x: number; y: number }, { x: number; y: number }] | null {
  const poly = cutPolygon(rect, cut);
  const on = poly.filter((p) => Math.abs(cut.nx * p.x + cut.ny * p.y - cut.c) < 0.5);
  if (on.length < 2) return null;
  return [on[0], on[on.length - 1]];
}

/**
 * A severed slice of the arena: the cut-off side shaded red and crosshatched with hollow squares,
 * and the seam itself a white-hot line with red lightning crawling along it. `appear` opens it
 * (the slash), `fade` closes it.
 */
export function drawCut(
  g: Phaser.GameObjects.Graphics, col: SpaceColorFn, rect: Phaser.Geom.Rectangle, cut: CutGeom,
  t: number, appear: number, fade: number, seed: number,
): void {
  const poly = cutPolygon(rect, cut);
  const seg = cutSegment(rect, cut);
  if (poly.length < 3 || !seg) return;
  const a = Math.min(appear, fade);
  // The dead zone.
  g.fillStyle(col(SPACE.deep), 0.38 * a);
  g.fillPoints(poly.map((p) => new Phaser.Math.Vector2(p.x, p.y)), true);
  g.fillStyle(col(SPACE.red), 0.1 * a * (0.7 + 0.3 * Math.sin(t * 4)));
  g.fillPoints(poly.map((p) => new Phaser.Math.Vector2(p.x, p.y)), true);
  // A lattice of hollow squares in the dead zone, sliding slowly away from the seam.
  const [p0, p1] = seg;
  const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const ux = (p1.x - p0.x) / len;
  const uy = (p1.y - p0.y) / len;
  for (let row = 0; row < 7; row++) {
    const depth = 22 + row * 38 + ((t * 14) % 38);
    for (let i = 0; i * 44 < len; i++) {
      const along = i * 44 + (row % 2) * 22 + 10;
      const px = p0.x + ux * along + cut.nx * depth;
      const py = p0.y + uy * along + cut.ny * depth;
      if (!rect.contains(px, py)) continue;
      const fadeOut = 1 - row / 7;
      hollowSquare(g, px, py, 12 - row * 0.8, Math.atan2(uy, ux) + Math.PI / 4 + row * 0.2,
        col(row % 2 ? SPACE.white : SPACE.rose), 0.35 * a * fadeOut, 1.2);
    }
  }
  // The seam: a wide red glow, a white core, and lightning crawling along it.
  const slash = Phaser.Math.Clamp(appear * 1.4, 0, 1);
  const ex = p0.x + (p1.x - p0.x) * slash;
  const ey = p0.y + (p1.y - p0.y) * slash;
  g.lineStyle(10, col(SPACE.red), 0.3 * fade);
  g.lineBetween(p0.x, p0.y, ex, ey);
  g.lineStyle(4, col(SPACE.rose), 0.7 * fade);
  g.lineBetween(p0.x, p0.y, ex, ey);
  g.lineStyle(1.8, col(SPACE.white), fade);
  g.lineBetween(p0.x, p0.y, ex, ey);
  const sparks = Math.floor(len / 90);
  for (let i = 0; i < sparks; i++) {
    const k0 = (i + hash(seed + i + Math.floor(t * 9))) / sparks;
    const k1 = Math.min(1, k0 + 0.08);
    if (k0 > slash) continue;
    const off = (hash(seed * 3 + i + Math.floor(t * 11)) - 0.5) * 14;
    drawBolt(g, col, p0.x + (p1.x - p0.x) * k0 + cut.nx * off, p0.y + (p1.y - p0.y) * k0 + cut.ny * off,
      p0.x + (p1.x - p0.x) * k1, p0.y + (p1.y - p0.y) * k1, seed + i + Math.floor(t * 15), 6, 0.8 * fade, 1.4);
  }
  // Squares ride the seam.
  for (let i = 0; i < len / 60; i++) {
    const k = ((i * 60 + t * 40) % len) / len;
    if (k > slash) continue;
    hollowSquare(g, p0.x + (p1.x - p0.x) * k, p0.y + (p1.y - p0.y) * k, 8, t * 2 + i, col(i % 2 ? SPACE.white : SPACE.red), 0.9 * fade, 1.6);
  }
}

/** The line a held E will cut: dashed, from the press point through the cursor. */
export function drawCutPreview(g: Phaser.GameObjects.Graphics, col: SpaceColorFn, rect: Phaser.Geom.Rectangle, cut: CutGeom, t: number): void {
  const seg = cutSegment(rect, cut);
  if (!seg) return;
  const poly = cutPolygon(rect, cut);
  if (poly.length >= 3) {
    g.fillStyle(col(SPACE.red), 0.08 + 0.04 * Math.sin(t * 6));
    g.fillPoints(poly.map((p) => new Phaser.Math.Vector2(p.x, p.y)), true);
  }
  const [p0, p1] = seg;
  const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const dash = 14;
  g.lineStyle(2, col(SPACE.white), 0.75);
  for (let d = (t * 40) % (dash * 2); d < len; d += dash * 2) {
    const k0 = d / len;
    const k1 = Math.min(1, (d + dash) / len);
    g.lineBetween(p0.x + (p1.x - p0.x) * k0, p0.y + (p1.y - p0.y) * k0, p0.x + (p1.x - p0.x) * k1, p0.y + (p1.y - p0.y) * k1);
  }
}

// ── Spatial Swap (R) ──────────────────────────────────────────────────────────

/**
 * The cluster: a knot of red and white hollow squares turning around a hard white centre. While
 * it pulls, rings of squares fall inward from its reach; while it rests (after a stun) it dims and
 * the rings stop. `appear` grows it in.
 */
export function drawCluster(
  g: Phaser.GameObjects.Graphics, col: SpaceColorFn, x: number, y: number, t: number, pulling: boolean,
  reach: number, appear: number, seed: number, fade: number,
): void {
  const a = Math.min(1, appear) * fade;
  const dim = pulling ? 1 : 0.45;
  if (pulling) {
    // Inward rings: squares falling from the edge of its reach into the knot.
    for (let ring = 0; ring < 3; ring++) {
      const k = ((t * 0.55 + ring / 3) % 1);
      const r = reach * (1 - k);
      const n = 10;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * TAU + ring * 0.6 + t * 0.4;
        hollowSquare(g, x + Math.cos(ang) * r, y + Math.sin(ang) * r, 4 + 5 * k, ang + k * 3,
          col(i % 2 ? SPACE.white : SPACE.red), 0.35 * k * a, 1.1);
      }
    }
    g.lineStyle(1, col(SPACE.red), 0.18 * a);
    g.strokeCircle(x, y, reach);
  }
  g.fillStyle(col(SPACE.red), 0.18 * a * dim);
  g.fillCircle(x, y, 26);
  for (let i = 0; i < 9; i++) {
    const ang = seed + i * 2.399 + t * (i % 2 ? 1.1 : -0.8) * dim;
    const r = 6 + (i % 3) * 6 + Math.sin(t * 2 + i) * 1.5;
    const s = 6 + (i % 4) * 2.2;
    hollowSquare(g, x + Math.cos(ang) * r, y + Math.sin(ang) * r, s, ang * 1.7 + t * dim,
      col(i % 2 ? SPACE.white : SPACE.red), 0.95 * a * (pulling ? 1 : 0.6), 1.8);
  }
  filledSquare(g, x, y, 6, t * 2 * dim, col(SPACE.white), 0.95 * a);
  hollowSquare(g, x, y, 10, -t * 1.5 * dim, col(SPACE.red), a, 1.6);
}

/** A tightening tether of squares from a pulled body to the cluster; `k` 0–1 is how hard it pulls. */
export function drawTether(
  g: Phaser.GameObjects.Graphics, col: SpaceColorFn, fx: number, fy: number, cx: number, cy: number, k: number, t: number,
): void {
  const len = Math.hypot(cx - fx, cy - fy);
  if (len < 4) return;
  g.lineStyle(1 + 2.5 * k, col(SPACE.red), 0.25 + 0.4 * k);
  g.lineBetween(fx, fy, cx, cy);
  const n = Math.max(2, Math.floor(len / 26));
  for (let i = 0; i < n; i++) {
    const p = ((i / n) + t * (0.4 + 1.6 * k)) % 1;
    hollowSquare(g, fx + (cx - fx) * p, fy + (cy - fy) * p, 4 + 3 * k, t * 4 + i, col(i % 2 ? SPACE.white : SPACE.red), 0.7, 1.2);
  }
}

/** A large square left behind by a Spatial Swap teleport: a solid block for its 5 seconds. */
export function drawBlock(
  g: Phaser.GameObjects.Graphics, col: SpaceColorFn, x: number, y: number, size: number, rot: number,
  t: number, appear: number, fade: number, red: boolean,
): void {
  const a = Math.min(1, appear) * fade;
  const s = size * (0.6 + 0.4 * Math.min(1, appear));
  filledSquare(g, x + 3, y + 5, s, rot, col(SPACE.ink), 0.25 * a);
  filledSquare(g, x, y, s, rot, col(red ? SPACE.red : SPACE.white), 0.16 * a);
  hollowSquare(g, x, y, s, rot, col(red ? SPACE.red : SPACE.white), a, 3.2);
  hollowSquare(g, x, y, s - 8, rot, col(red ? SPACE.white : SPACE.red), 0.7 * a, 1.4);
  hollowSquare(g, x, y, s * 0.35, rot + t * 1.5, col(red ? SPACE.white : SPACE.red), 0.6 * a, 1.2);
}

/** The flash at both ends of a swap teleport: a square burst. */
export function drawSwapFlash(g: Phaser.GameObjects.Graphics, col: SpaceColorFn, x: number, y: number, k: number): void {
  if (k > 1) return;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU;
    const d = 8 + Phaser.Math.Easing.Cubic.Out(k) * 44;
    hollowSquare(g, x + Math.cos(ang) * d, y + Math.sin(ang) * d, 9 * (1 - k) + 2, ang + k * 3, col(i % 2 ? SPACE.white : SPACE.red), 1 - k, 1.8);
  }
  hollowSquare(g, x, y, 14 + 40 * k, k * 2, col(SPACE.white), (1 - k) * 0.9, 2.4);
}

/** Stunned on the cluster: a little ring of squares spinning over their head. */
export function drawStun(g: Phaser.GameObjects.Graphics, col: SpaceColorFn, x: number, y: number, t: number, a: number): void {
  for (let i = 0; i < 4; i++) {
    const ang = t * 6 + (i / 4) * TAU;
    hollowSquare(g, x + Math.cos(ang) * 14, y - 30 + Math.sin(ang) * 5, 5, ang, col(i % 2 ? SPACE.white : SPACE.red), a, 1.4);
  }
}

// ── Blitz (F) ─────────────────────────────────────────────────────────────────

/** Red and white lightning crackling behind the dash, along the path it has taken. */
export function drawBlitzTrail(
  g: Phaser.GameObjects.Graphics, col: SpaceColorFn, trail: Array<{ x: number; y: number }>, t: number, a: number,
): void {
  if (trail.length < 2) return;
  const flick = Math.floor(t * 24);
  for (let i = 0; i < trail.length - 1; i++) {
    const p = trail[i];
    const q = trail[i + 1];
    const k = 1 - i / trail.length;
    drawBolt(g, col, p.x, p.y, q.x, q.y, i * 3.1 + flick, 9 * k + 3, a * k, 1.6 + k);
    if (i % 2 === 0) {
      const side = hash(i + flick) < 0.5 ? -1 : 1;
      const ang = Math.atan2(q.y - p.y, q.x - p.x) + side * (0.9 + hash(i * 7 + flick) * 0.8);
      const l = 10 + 18 * hash(i * 11 + flick);
      drawBolt(g, col, p.x, p.y, p.x + Math.cos(ang) * l, p.y + Math.sin(ang) * l, i + flick * 2, 4, 0.7 * a * k, 1);
    }
  }
}

/**
 * The eruption off a wall: lightning blasting out all round from the impact, hollow squares
 * flung out with it. `power` 0–1 (how early in the dash the wall came) scales the whole thing.
 */
export function drawEruption(
  g: Phaser.GameObjects.Graphics, col: SpaceColorFn, x: number, y: number, r: number, k: number, power: number, seed: number,
): void {
  if (k > 1) return;
  const a = 1 - k;
  g.fillStyle(col(SPACE.white), 0.5 * a * a);
  g.fillCircle(x, y, r * 0.35 * (1 + k));
  g.fillStyle(col(SPACE.red), 0.22 * a);
  g.fillCircle(x, y, r * Phaser.Math.Easing.Cubic.Out(Math.min(1, k * 2)));
  g.lineStyle(3, col(SPACE.rose), 0.8 * a);
  g.strokeCircle(x, y, r * Phaser.Math.Easing.Cubic.Out(Math.min(1, k * 1.6)));
  const arms = 6 + Math.round(power * 8);
  for (let i = 0; i < arms; i++) {
    const ang = (i / arms) * TAU + hash(seed + i) * 0.5;
    const len = r * (0.55 + 0.45 * hash(seed * 2 + i)) * Math.min(1, k * 3);
    drawBolt(g, col, x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len, seed + i + Math.floor(k * 10), 8 + power * 8, a, 1.5 + power * 1.5);
  }
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * TAU + seed;
    const d = r * Phaser.Math.Easing.Cubic.Out(k) * (0.7 + 0.3 * hash(seed + i * 5));
    hollowSquare(g, x + Math.cos(ang) * d, y + Math.sin(ang) * d, 6 + 8 * power * a, ang + k * 6, col(i % 2 ? SPACE.white : SPACE.red), a, 2);
  }
}

// ── Crumple (Q) ───────────────────────────────────────────────────────────────

export interface CrumpleSlash { ax: number; ay: number; bx: number; by: number; born: number }

/**
 * The Crumple circle: a ring of red and white squares, the floor inside it creased, and the
 * frenzy — slash after slash cutting chords across it, each with a ghost of the caster blinking
 * from one end to the other.
 */
export function drawCrumple(
  g: Phaser.GameObjects.Graphics, col: SpaceColorFn, x: number, y: number, r: number, t: number,
  slashes: CrumpleSlash[], now: number, slashMs: number, a: number,
): void {
  g.fillStyle(col(SPACE.deep), 0.22 * a);
  g.fillCircle(x, y, r);
  // Creases: the floor folding in on itself.
  g.lineStyle(1, col(SPACE.rose), 0.3 * a);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU + Math.sin(t * 0.7 + i) * 0.2;
    g.lineBetween(x, y, x + Math.cos(ang) * r, y + Math.sin(ang) * r);
  }
  // The rim.
  const n = 26;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + t * 0.6;
    hollowSquare(g, x + Math.cos(ang) * r, y + Math.sin(ang) * r, 9, ang + t, col(i % 2 ? SPACE.white : SPACE.red), 0.9 * a, 1.8);
  }
  g.lineStyle(2, col(SPACE.red), 0.6 * a);
  g.strokeCircle(x, y, r);
  // The slashes.
  for (const s of slashes) {
    const k = (now - s.born) / slashMs;
    if (k < 0 || k > 1) continue;
    const head = Math.min(1, k * 2.2);
    const tail = Math.max(0, k * 2.2 - 1);
    const hx = s.ax + (s.bx - s.ax) * head;
    const hy = s.ay + (s.by - s.ay) * head;
    const tx = s.ax + (s.bx - s.ax) * tail;
    const ty = s.ay + (s.by - s.ay) * tail;
    g.lineStyle(7, col(SPACE.red), 0.45 * a);
    g.lineBetween(tx, ty, hx, hy);
    g.lineStyle(2.4, col(SPACE.white), 0.95 * a);
    g.lineBetween(tx, ty, hx, hy);
    // The blinking ghost at the head.
    if (head < 1) {
      g.fillStyle(col(SPACE.white), 0.5 * a);
      g.fillCircle(hx, hy, 12);
      g.lineStyle(2, col(SPACE.red), 0.8 * a);
      g.strokeCircle(hx, hy, 12);
      hollowSquare(g, hx, hy, 18, t * 8, col(SPACE.red), 0.7 * a, 1.4);
    } else {
      hollowSquare(g, s.bx, s.by, 10 * (1 - k), k * 5, col(SPACE.white), (1 - k) * a, 1.6);
    }
  }
}

/** Crumpling: squares pressing in around a body whose hitbox is being folded smaller. `k` 0–1. */
export function drawCrumpled(g: Phaser.GameObjects.Graphics, col: SpaceColorFn, x: number, y: number, k: number, t: number): void {
  if (k <= 0.01) return;
  const r = 30 - 12 * k;
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * TAU + Math.PI / 4 + Math.sin(t * 5 + i) * 0.1;
    hollowSquare(g, x + Math.cos(ang) * r, y + Math.sin(ang) * r, 8, ang, col(i % 2 ? SPACE.white : SPACE.red), 0.85 * Math.min(1, k * 3), 1.6);
  }
  hollowSquare(g, x, y, 54 - 22 * k, t * 0.8, col(SPACE.red), 0.5 * Math.min(1, k * 3), 1.2);
}
