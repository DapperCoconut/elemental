import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Code — a black orb with a neon-green rim and glowing green eyes, wrapped in drifting code glyphs
 * and two or three small translucent screens scrolling code. Everything CodeKit puts on the field
 * is painted here: the terminal's chrome, the code bolts (green, red for Bad Processing, the
 * Mod Editor's own colours), the String Splicer's code sword, Force Quit's red block, the firewall,
 * the editor cocoon. Glyphs are a 3×5 pixel font drawn with rects, so they read as code at any
 * size and need no Text objects.
 */

export const CD = {
  black: 0x060a07,
  body: 0x0b140e,
  bodyLit: 0x16261b,
  green: 0x22ff66,
  greenLit: 0xa8ffc4,
  greenDim: 0x138a3a,
  red: 0xff3344,
  redLit: 0xffa0a8,
  amber: 0xffc23d,
  cyan: 0x4ee6ff,
  violet: 0xc77dff,
  white: 0xffffff,
  screen: 0x020604,
};

/** Syntax colours for the fake code lines (keyword, string, number, plain). */
const SYNTAX = [CD.green, CD.cyan, CD.amber, CD.violet, CD.greenLit];

const CODE_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.2, color: CD.greenDim, alpha: 0.95 },
    { r: 6, color: CD.black, alpha: 0.95 },
    { r: 3.6, color: CD.green, alpha: 0.9, ox: -0.3, oy: -0.3 },
    { r: 1.3, color: CD.white, alpha: 0.9, ox: -1.6, oy: -1.6 },
  ],
  eyeWhite: 0x9dffb8,
  eyePupil: 0x031a0a,
  squash: { div: 18, x: 0.14, y: 0.1 },
};

export function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

// ── 3×5 pixel glyphs ────────────────────────────────────────────────────────
// Each row is 3 bits, top row first.
const FONT: Record<string, number[]> = {
  '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '{': [3, 2, 6, 2, 3], '}': [6, 2, 3, 2, 6],
  '<': [1, 2, 4, 2, 1], '>': [4, 2, 1, 2, 4], '/': [1, 1, 2, 4, 4], '(': [1, 2, 2, 2, 1],
  ')': [4, 2, 2, 2, 4], ';': [0, 2, 0, 2, 4], '=': [0, 7, 0, 7, 0], '[': [3, 2, 2, 2, 3],
  ']': [6, 2, 2, 2, 6], 'i': [2, 0, 2, 2, 2], 'f': [3, 4, 6, 4, 4], '#': [5, 7, 5, 7, 5],
  '+': [0, 2, 7, 2, 0], '*': [5, 2, 7, 2, 5], '.': [0, 0, 0, 0, 2], '!': [2, 2, 2, 0, 2],
  'x': [0, 5, 2, 5, 0], '$': [3, 6, 2, 3, 6], '_': [0, 0, 0, 0, 7], '?': [7, 1, 2, 0, 2],
};
export const SNIPPETS = ['{}', '</>', 'if()', '0101', ';', '[]', '#!', '=>', '++', 'f()', '1', '0'];

/** One glyph, top-left at (x, y), each pixel `px` square. */
export function drawGlyph(g: Phaser.GameObjects.Graphics, ch: string, x: number, y: number, px: number, color: number, alpha: number): void {
  const rows = FONT[ch];
  if (!rows) return;
  g.fillStyle(color, alpha);
  for (let r = 0; r < 5; r++) {
    const bits = rows[r];
    for (let c = 0; c < 3; c++) if (bits & (4 >> c)) g.fillRect(x + c * px, y + r * px, px, px);
  }
}

/** A string of glyphs, centred on (x, y). */
export function drawGlyphs(g: Phaser.GameObjects.Graphics, s: string, x: number, y: number, px: number, color: number, alpha: number): void {
  const w = s.length * 4 * px - px;
  let cx = x - w / 2;
  for (const ch of s) { drawGlyph(g, ch, cx, y - 2.5 * px, px, color, alpha); cx += 4 * px; }
}

/**
 * Fake code: rows of syntax-coloured dashes inside (x, y, w, h), scrolling up with `scroll`
 * (rows per second × time). Deterministic per seed, so a screen keeps its own program.
 */
export function drawCodeLines(
  g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, seed: number, scroll: number,
  alpha: number, col: ColorFn = (c) => c, rowH = 3, tint?: number,
): void {
  const rows = Math.floor(h / rowH);
  const base = Math.floor(scroll);
  const frac = scroll - base;
  for (let r = 0; r < rows; r++) {
    const line = base + r;
    const yy = y + (r - frac) * rowH + rowH * 0.5;
    if (yy < y || yy > y + h - 1) continue;
    let xx = x + 1 + Math.floor(rnd(seed, line * 7) * 3) * Math.max(1, rowH * 0.8);
    const words = 1 + Math.floor(rnd(seed, line * 7 + 1) * 4);
    for (let k = 0; k < words && xx < x + w - 2; k++) {
      const len = Math.min(x + w - 1 - xx, (2 + rnd(seed, line * 7 + k + 2) * 7) * (rowH / 3));
      const c = tint ?? SYNTAX[Math.floor(rnd(seed, line * 13 + k) * SYNTAX.length)];
      g.fillStyle(col(c), alpha);
      g.fillRect(xx, yy - Math.max(0.6, rowH * 0.22), len, Math.max(1, rowH * 0.42));
      xx += len + Math.max(1.5, rowH * 0.6);
    }
  }
}

/** A translucent floating screen: dark glass, green bezel, scrolling code. */
export function drawMiniScreen(
  g: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number, seed: number, t: number,
  alpha: number, col: ColorFn = (c) => c, red = false,
): void {
  const x = cx - w / 2, y = cy - h / 2;
  g.fillStyle(col(CD.screen), 0.42 * alpha);
  g.fillRect(x, y, w, h);
  drawCodeLines(g, x + 1, y + 1, w - 2, h - 2, seed, t * 2.2, 0.75 * alpha, col, 2.4, red ? CD.red : undefined);
  g.lineStyle(1, col(red ? CD.red : CD.green), 0.8 * alpha);
  g.strokeRect(x, y, w, h);
  g.fillStyle(col(red ? CD.redLit : CD.greenLit), 0.35 * alpha);
  g.fillRect(x, y, w, 1.2);
}

// ── The character ───────────────────────────────────────────────────────────

export class CodeAvatar extends BaseAvatar {
  /** 1 on a cast, decays: the rim and glyphs flare. */
  flare = 0;
  /** 0..1 while writing in the Mod Editor: the code cocoon. */
  cocoon = 0;
  /** Red tint while Force Quit's snap plays. */
  redAt = -1e9;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, CODE_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 420);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? 0xd9b84a : CD.greenDim), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(CD.black), 0.35 * a);
    g.fillEllipse(x, y + 20, 36, 9);
    g.fillStyle(col(CD.green), (0.1 + this.flare * 0.15) * a);
    g.fillCircle(x, y, 26 + Math.sin(this.t * 3) * 1.5);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const R = 17;
    const red = this.t * 1000 - this.redAt < 0 ? 0 : Math.max(0, 1 - (this.t * 1000 - this.redAt) / 500);
    const rim = red > 0.05 ? CD.red : CD.green;
    g.fillStyle(col(CD.black), alpha);
    g.fillCircle(x, y, R + 0.8);
    g.fillStyle(col(CD.body), alpha);
    g.fillCircle(x - 0.4, y - 0.4, R - 1.4);
    // Matrix rain inside the glass: short green dashes falling down the body.
    for (let i = 0; i < 7; i++) {
      const cx = x - R * 0.7 + i * (R * 1.4 / 6);
      const span = Math.sqrt(Math.max(0, R * R - (cx - x) * (cx - x))) - 2;
      const fall = ((this.t * (18 + rnd(3, i) * 14) + rnd(5, i) * 40) % (span * 2 + 8)) - span - 4;
      const yy = y + fall;
      if (Math.abs(yy - y) > span - 2) continue;
      g.fillStyle(col(CD.green), 0.55 * alpha);
      g.fillRect(cx - 0.6, yy - 3, 1.2, 4);
      g.fillStyle(col(CD.greenLit), 0.8 * alpha);
      g.fillRect(cx - 0.6, yy + 1, 1.2, 1.2);
    }
    g.fillStyle(col(CD.bodyLit), 0.6 * alpha);
    g.fillEllipse(x - 5, y - 8, 11, 6);
    // The neon rim, brighter on a cast.
    g.lineStyle(2.2, col(rim), (0.8 + this.flare * 0.2) * alpha);
    g.strokeCircle(x, y, R);
    g.lineStyle(1, col(CD.greenLit), 0.45 * alpha);
    g.beginPath();
    g.arc(x, y, R - 2, Math.PI * 1.1, Math.PI * 1.65);
    g.strokePath();
    // A little prompt on the chest.
    drawGlyphs(g, '>_', x, y + 9, 1, col(rim), 0.85 * alpha);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    // Drifting code snippets orbiting loosely.
    for (let i = 0; i < 5; i++) {
      const ang = t * (0.35 + i * 0.05) + (i / 5) * TAU;
      const rr = 30 + Math.sin(t * 0.9 + i * 1.7) * 4;
      const sx = x + Math.cos(ang) * rr;
      const sy = y + Math.sin(ang) * rr * 0.72 - 2;
      const s = SNIPPETS[(i * 3 + Math.floor(t * 0.25 + i)) % SNIPPETS.length];
      drawGlyphs(g, s, sx, sy, 1, col(i % 2 ? CD.greenLit : CD.green), (0.55 + this.flare * 0.4) * alpha);
    }
    // Two (three mastered) translucent floating screens.
    const n = this.mastered ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (i - (n - 1) / 2) * 1.15 + Math.sin(t * 0.7 + i) * 0.08;
      const sx = x + Math.cos(ang) * 34;
      const sy = y + Math.sin(ang) * 30 - 6 + Math.sin(t * 1.3 + i * 2) * 2;
      drawMiniScreen(g, sx, sy, 17, 12, 11 + i * 7, t + i, 0.85 * alpha, col);
    }
    if (this.cocoon > 0) drawCocoon(g, x, y, t, this.cocoon * alpha, col);
  }
}

// ── Field art ────────────────────────────────────────────────────────────────

/** A code bolt: a glowing core with a trail of glyphs behind it. */
export function drawBolt(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, r: number, color: number, alpha: number,
  seed: number, col: ColorFn = (c) => c,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  g.fillStyle(col(color), 0.22 * alpha);
  g.fillCircle(x, y, r * 2);
  for (let i = 1; i <= 4; i++) {
    const tx = x - c * i * r * 1.5, ty = y - s * i * r * 1.5;
    const ch = SNIPPETS[Math.floor(rnd(seed, i) * SNIPPETS.length)][0];
    drawGlyph(g, ch, tx - 1.5, ty - 2.5, 1, col(color), (0.7 - i * 0.14) * alpha);
  }
  g.fillStyle(col(color), alpha);
  g.fillCircle(x, y, r);
  g.fillStyle(col(CD.white), 0.85 * alpha);
  g.fillCircle(x - c * 0.5, y - s * 0.5, r * 0.45);
}

/** String Splicer: a cone-shaped slash made of rows of code, swept by `prog` (0..1). */
export function drawSlash(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, range: number, half: number, prog: number,
  alpha: number, seed: number, col: ColorFn = (c) => c,
): void {
  const a0 = ang - half, sweep = half * 2 * Math.min(1, prog * 1.6);
  const fade = prog < 0.6 ? 1 : 1 - (prog - 0.6) / 0.4;
  g.fillStyle(col(CD.green), 0.12 * alpha * fade);
  g.slice(x, y, range, a0, a0 + sweep, false);
  g.fillPath();
  for (let ring = 0; ring < 6; ring++) {
    const rr = range * (0.3 + ring * 0.13);
    const steps = 6 + ring * 3;
    for (let k = 0; k <= steps; k++) {
      const a = a0 + (k / steps) * sweep;
      const ch = SNIPPETS[Math.floor(rnd(seed + ring, k) * SNIPPETS.length)][0];
      drawGlyph(g, ch, x + Math.cos(a) * rr - 1.5, y + Math.sin(a) * rr - 2.5, ring > 3 ? 1.4 : 1,
        col(ring === 5 ? CD.greenLit : CD.green), 0.85 * alpha * fade);
    }
  }
  // The blade's edge.
  const ea = a0 + sweep;
  g.lineStyle(2, col(CD.greenLit), 0.9 * alpha * fade);
  g.lineBetween(x, y, x + Math.cos(ea) * range, y + Math.sin(ea) * range);
}

/** Force Quit's red block of code, a rotated rectangle centred on (x, y). */
export function drawRedBlock(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, w: number, h: number, alpha: number,
  t: number, col: ColorFn = (c) => c,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const corner = (u: number, v: number): Phaser.Geom.Point => new Phaser.Geom.Point(x + c * u - s * v, y + s * u + c * v);
  const pts = [corner(-w / 2, -h / 2), corner(w / 2, -h / 2), corner(w / 2, h / 2), corner(-w / 2, h / 2)];
  g.fillStyle(col(0x2a0005), 0.7 * alpha);
  g.fillPoints(pts, true);
  for (let r = 0; r < 6; r++) {
    for (let k = 0; k < 5; k++) {
      if (rnd(r * 9 + Math.floor(t * 12), k) < 0.35) continue;
      const u = -w / 2 + 6 + k * (w - 12) / 4;
      const v = -h / 2 + 6 + r * (h - 12) / 5;
      const p = corner(u, v);
      drawGlyph(g, SNIPPETS[(r * 5 + k) % SNIPPETS.length][0], p.x - 1.5, p.y - 2.5, 1, col(CD.redLit), 0.9 * alpha);
    }
  }
  g.lineStyle(2, col(CD.red), alpha);
  g.strokePoints(pts, true);
}

/** A firewall: a line of burning red-orange code bricks from (x1, y1) to (x2, y2). */
export function drawFirewall(
  g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number, alpha: number, t: number,
  col: ColorFn = (c) => c,
): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const n = Math.max(2, Math.floor(len / 14));
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    const bx = x1 + (x2 - x1) * k, by = y1 + (y2 - y1) * k;
    const flick = 0.75 + Math.sin(t * 14 + i * 1.7) * 0.25;
    drawRedBlock(g, bx, by, ang, len / n - 1, 12, alpha * flick, t + i, col);
    g.fillStyle(col(CD.amber), 0.35 * alpha * flick);
    g.fillTriangle(bx - 5, by - 6, bx + 5, by - 6, bx + Math.sin(t * 9 + i) * 2, by - 16 - flick * 4);
  }
}

/** The Mod Editor's cocoon: rings of green code wrapped round the writer. */
export function drawCocoon(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, alpha: number, col: ColorFn = (c) => c): void {
  for (let ring = 0; ring < 3; ring++) {
    const rr = 24 + ring * 6;
    const n = 10 + ring * 4;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + t * (ring % 2 ? -1.2 : 0.9);
      const ch = SNIPPETS[(k + ring * 3) % SNIPPETS.length][0];
      drawGlyph(g, ch, x + Math.cos(a) * rr - 1.5, y + Math.sin(a) * rr * 0.9 - 2.5, 1, col(ring === 1 ? CD.greenLit : CD.green), 0.8 * alpha);
    }
  }
  g.lineStyle(1.5, col(CD.green), 0.5 * alpha);
  g.strokeCircle(x, y, 40 + Math.sin(t * 4) * 2);
}

/** A straight beam of code (the Mod Editor's Code Lance). */
export function drawBeam(
  g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number, w: number, alpha: number,
  color: number, col: ColorFn = (c) => c,
): void {
  g.lineStyle(w * 2, col(color), 0.2 * alpha);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(w, col(color), 0.75 * alpha);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(Math.max(1, w * 0.35), col(CD.white), 0.9 * alpha);
  g.lineBetween(x1, y1, x2, y2);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.floor(len / 18);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n;
    drawGlyph(g, SNIPPETS[i % SNIPPETS.length][0], x1 + (x2 - x1) * k - 1.5, y1 + (y2 - y1) * k - 2.5 - w, 1, col(color), 0.8 * alpha);
  }
}
