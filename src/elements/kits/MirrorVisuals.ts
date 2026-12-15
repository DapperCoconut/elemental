import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Mirror — a being of silvered glass held in bands of dark metal with gilded trim, an ornate hand
 * mirror in its right hand. Everything MirrorKit puts on screen is painted here: the glass of the
 * Distorted Fractal, the gilded Copycat / Alterations cards, the shatter and reform of Positional
 * Reflect, the alteration reflections, and the House of Mirrors (standing panes, funhouse frames,
 * the darkness the enemy sees through).
 */

export const MR = {
  glass: 0xc9d4de,
  glassLit: 0xf2f7fb,
  glassDeep: 0x7d8b99,
  silver: 0xe3e9ef,
  metal: 0x4a5462,
  metalLit: 0xaab6c4,
  gold: 0xd8b45a,
  goldLit: 0xfbe7a4,
  goldDeep: 0x7a5a1c,
  crack: 0x1b2027,
  ink: 0x10141a,
  velvet: 0x2a1530,
  white: 0xffffff,
};

const MIRROR_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.2, color: MR.metal, alpha: 0.95 },
    { r: 5.8, color: MR.glassDeep, alpha: 0.95 },
    { r: 4.6, color: MR.glass, alpha: 0.95, ox: -0.4, oy: -0.4 },
    { r: 1.5, color: MR.white, alpha: 0.95, ox: -1.8, oy: -1.8 },
  ],
  eyeWhite: 0xe8eef4,
  eyePupil: 0x101418,
  squash: { div: 18, x: 0.14, y: 0.1 },
};

/** Deterministic 0..1 noise. */
export function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

const P = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);

/** A jagged crack from (x, y) along `ang`, branching once. Deterministic per seed. */
export function drawCrackLine(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, seed: number,
  color: number, alpha: number, width = 1,
): void {
  let px = x, py = y, a = ang;
  const steps = 5;
  g.lineStyle(width, color, alpha);
  for (let i = 0; i < steps; i++) {
    a += (rnd(seed, i) - 0.5) * 0.9;
    const seg = len / steps;
    const nx = px + Math.cos(a) * seg, ny = py + Math.sin(a) * seg;
    g.lineBetween(px, py, nx, ny);
    if (i === 2) {
      const ba = a + (rnd(seed, 9) > 0.5 ? 0.8 : -0.8);
      g.lineStyle(width * 0.7, color, alpha * 0.8);
      g.lineBetween(nx, ny, nx + Math.cos(ba) * seg * 1.2, ny + Math.sin(ba) * seg * 1.2);
      g.lineStyle(width, color, alpha);
    }
    px = nx; py = ny;
  }
}

/** A flat sliver of silvered glass pointing along `ang`, with a lit edge and a dark one. */
export function drawGlassShard(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, alpha: number, col: ColorFn = (c) => c,
  tint?: number,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const w = len * 0.34;
  const pts = [
    P(x + c * len * 0.6, y + s * len * 0.6),
    P(x - s * w - c * len * 0.2, y + c * w - s * len * 0.2),
    P(x - c * len * 0.4, y - s * len * 0.4),
    P(x + s * w * 0.5 - c * len * 0.1, y - c * w * 0.5 - s * len * 0.1),
  ];
  g.fillStyle(col(MR.glass), 0.85 * alpha);
  g.fillPoints(pts, true);
  if (tint !== undefined) {
    // What the shard is reflecting: the enemy's colour in the glass.
    g.fillStyle(tint, 0.35 * alpha);
    g.fillTriangle(pts[0].x, pts[0].y, pts[1].x, pts[1].y, pts[2].x, pts[2].y);
  }
  g.lineStyle(1, col(MR.glassLit), 0.9 * alpha);
  g.lineBetween(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
  g.lineStyle(0.8, col(MR.metal), 0.7 * alpha);
  g.lineBetween(pts[1].x, pts[1].y, pts[2].x, pts[2].y);
}

/**
 * The ornate hand mirror, held by its handle at (x, y) and pointing along `ang`: a gilded oval
 * frame with scrollwork knobs, silvered glass with a sweep of light, and a turned gold handle.
 * `glow` 0..1 flashes the glass on a cast; `reflect` is a colour seen in it (a borrowed kit).
 */
export function drawHandMirror(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, alpha: number, col: ColorFn,
  glow = 0, reflect: number | null = null,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const hl = 9;
  const hx = x + c * hl, hy = y + s * hl;
  // The handle: a turned gold rod with a knob at the end.
  g.lineStyle(3.2, col(MR.goldDeep), alpha);
  g.lineBetween(x - c * 2, y - s * 2, hx, hy);
  g.lineStyle(1.6, col(MR.gold), alpha);
  g.lineBetween(x - c * 2, y - s * 2, hx, hy);
  g.fillStyle(col(MR.gold), alpha);
  g.fillCircle(x - c * 3, y - s * 3, 2.2);
  g.fillCircle(x + c * 4, y + s * 4, 1.8);
  // The head: an oval along the aim.
  const cx = hx + c * 9, cy = hy + s * 9;
  const pts = (rx: number, ry: number): Phaser.Geom.Point[] => {
    const out: Phaser.Geom.Point[] = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      const lx = Math.cos(a) * rx, ly = Math.sin(a) * ry;
      out.push(P(cx + lx * c - ly * s, cy + lx * s + ly * c));
    }
    return out;
  };
  g.fillStyle(col(MR.goldDeep), alpha);
  g.fillPoints(pts(11, 8.6), true);
  g.fillStyle(col(MR.gold), alpha);
  g.fillPoints(pts(10, 7.6), true);
  g.fillStyle(col(MR.glassDeep), alpha);
  g.fillPoints(pts(7.8, 5.6), true);
  g.fillStyle(col(MR.silver), alpha);
  g.fillPoints(pts(7, 4.9), true);
  if (reflect !== null) {
    g.fillStyle(reflect, 0.45 * alpha);
    g.fillPoints(pts(6.2, 4.2), true);
  }
  // Sweep of light across the glass.
  g.fillStyle(col(MR.white), (0.55 + glow * 0.45) * alpha);
  g.fillTriangle(cx - s * 3 - c * 4, cy + c * 3 - s * 4, cx - s * 1 - c * 1, cy + c * 1 - s * 1, cx + s * 2 - c * 5, cy - c * 2 - s * 5);
  // Scrollwork knobs round the rim.
  g.fillStyle(col(MR.goldLit), alpha);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    const lx = Math.cos(a) * 10.6, ly = Math.sin(a) * 8.2;
    g.fillCircle(cx + lx * c - ly * s, cy + lx * s + ly * c, 1.2);
  }
  // The crest at the top of the head.
  g.fillCircle(cx + c * 11.5, cy + s * 11.5, 2);
  if (glow > 0.05) {
    g.lineStyle(2, col(MR.white), 0.6 * glow * alpha);
    g.strokePoints(pts(12.5 + glow * 3, 10 + glow * 3), true);
  }
}

// ── The rig ──────────────────────────────────────────────────────────────────

export class MirrorAvatar extends BaseAvatar {
  /** 1 on a cast, decays: the cracks and the hand mirror light up. */
  flare = 0;
  /** A borrowed kit's colour, seen in the glass of the body and the hand mirror (null when none). */
  reflect: number | null = null;
  /** 0..1 how glassy and ghostly the body is drawn (House of Mirrors reflections are partly see-through). */
  ghost = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, MIRROR_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 380);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(on ? MR.gold : MR.metal), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(MR.ink), 0.28 * a);
    g.fillEllipse(x, y + 20, 36, 9);
    if (this.reflect !== null) {
      g.fillStyle(this.reflect, (0.16 + Math.sin(this.t * 4) * 0.04) * a);
      g.fillCircle(x, y, 25);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const R = 17;
    const k = alpha * (1 - this.ghost * 0.35);
    // Silvered glass orb.
    g.fillStyle(col(MR.glassDeep), k);
    g.fillCircle(x, y, R + 0.6);
    g.fillStyle(col(MR.glass), k);
    g.fillCircle(x - 0.4, y - 0.6, R - 0.8);
    // Whatever the glass is reflecting right now.
    if (this.reflect !== null) {
      g.fillStyle(this.reflect, 0.32 * k);
      g.fillEllipse(x + 2, y + 4, R * 1.4, R * 0.9);
    }
    // The reflection band: a darker sweep with a bright edge, like the room behind you.
    g.fillStyle(col(MR.glassDeep), 0.45 * k);
    g.fillEllipse(x + 3, y + 5, R * 1.3, R * 0.7);
    g.fillStyle(col(MR.glassLit), 0.75 * k);
    g.fillEllipse(x - 6, y - 8, 9, 5);
    // Metal rim with a gilded inner line, and a gilded waist band.
    g.lineStyle(2.4, col(MR.metal), k);
    g.strokeCircle(x, y, R);
    g.lineStyle(1, col(MR.gold), 0.85 * k);
    g.beginPath();
    g.arc(x, y, R - 1.4, Math.PI * 1.05, Math.PI * 1.7);
    g.strokePath();
    g.lineStyle(3, col(MR.goldDeep), k);
    g.beginPath();
    g.arc(x, y + 2, R - 0.5, Math.PI * 0.12, Math.PI * 0.88);
    g.strokePath();
    g.lineStyle(1.2, col(MR.gold), k);
    g.beginPath();
    g.arc(x, y + 2, R - 0.5, Math.PI * 0.16, Math.PI * 0.84);
    g.strokePath();
    g.fillStyle(col(MR.goldLit), k);
    g.fillCircle(x - 11, y + 11, 1.5);
    g.fillCircle(x + 11, y + 11, 1.5);
    g.fillCircle(x, y + 18.6, 1.8);
    // Hairline cracks — they light up on a cast.
    const lit = this.flare;
    for (let i = 0; i < 4; i++) {
      const a0 = rnd(7, i) * TAU;
      const sx = x + Math.cos(a0) * R * 0.95, sy = y + Math.sin(a0) * R * 0.95;
      drawCrackLine(g, sx, sy, a0 + Math.PI + (rnd(3, i) - 0.5) * 0.8, R * (0.5 + rnd(5, i) * 0.4), i * 3.1,
        col(lit > 0.05 ? MR.white : MR.crack), (0.5 + lit * 0.5) * k, 1);
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    const h = this.handPos(1);
    if (!Number.isFinite(h.x)) return;
    const ang = this.facing + (this.hold ? 0 : 0.5);
    drawHandMirror(g, h.x - Math.cos(ang) * 4, h.y - Math.sin(ang) * 4, ang, alpha, this.tint, this.flare, this.reflect);
    if (this.flare > 0.1) {
      // Glints thrown off the glass.
      for (let i = 0; i < 4; i++) {
        const k = (this.t * 2 + i / 4) % 1;
        const ga = ang + (i - 1.5) * 0.5;
        g.fillStyle(this.tint(MR.white), (1 - k) * this.flare * a * 0.9);
        g.fillCircle(h.x + Math.cos(ga) * (24 + k * 22), h.y + Math.sin(ga) * (24 + k * 22), 2.2 - k * 1.6);
      }
    }
    void x; void y;
  }
}

// ── Field painters ───────────────────────────────────────────────────────────

/** A burst of glass flying apart from (x, y): `k` 0..1 through it. */
export function drawShatter(
  g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, k: number, seed: number, col: ColorFn, inward = false,
): void {
  const n = 12;
  const kk = inward ? 1 - k : k;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(seed, i) * 0.6;
    const d = r * (0.25 + kk * (0.75 + rnd(seed, i + 20) * 0.4));
    drawGlassShard(g, x + Math.cos(a) * d, y + Math.sin(a) * d, a + k * 3 * (rnd(seed, i + 40) - 0.5), 7 + rnd(seed, i + 60) * 6, 1 - k * 0.8, col);
  }
  g.lineStyle(2, col(MR.white), 0.7 * (1 - k));
  g.strokeCircle(x, y, r * (inward ? 1 - k * 0.8 : 0.3 + k * 0.7));
}

/** The gilded mirror frame a reflection stands in for a moment (Reflection alteration, reform). */
export function drawStandingMirror(
  g: Phaser.GameObjects.Graphics, x: number, y: number, h: number, alpha: number, t: number, col: ColorFn,
): void {
  const w = h * 0.55;
  g.fillStyle(col(MR.goldDeep), alpha);
  g.fillRoundedRect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, w * 0.45);
  g.fillStyle(col(MR.gold), alpha);
  g.fillRoundedRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, w * 0.42);
  g.fillStyle(col(MR.glassDeep), alpha);
  g.fillRoundedRect(x - w / 2 + 1, y - h / 2 + 1, w - 2, h - 2, w * 0.38);
  g.fillStyle(col(MR.silver), 0.7 * alpha);
  g.fillRoundedRect(x - w / 2 + 2.5, y - h / 2 + 2.5, w - 5, h - 5, w * 0.34);
  // A moving sweep of light.
  const sw = ((t * 0.6) % 1) * (w + 10) - w / 2 - 5;
  g.fillStyle(col(MR.white), 0.35 * alpha);
  g.fillTriangle(x + sw, y - h / 2 + 3, x + sw + 6, y - h / 2 + 3, x + sw - 8, y + h / 2 - 3);
  g.fillStyle(col(MR.goldLit), alpha);
  g.fillCircle(x, y - h / 2 - 4, 3);
}

/**
 * One of the House of Mirrors' standing panes: a tall gilded pane seen edge-on from above — a
 * long sliver of silvered glass with gold caps, a sheen that slides along it.
 */
export function drawHousePane(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, len: number, alpha: number, t: number, seed: number,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const ax = x - c * len / 2, ay = y - s * len / 2, bx = x + c * len / 2, by = y + s * len / 2;
  // The pane's shadow on the floor.
  g.lineStyle(9, MR.ink, 0.22 * alpha);
  g.lineBetween(ax + 3, ay + 6, bx + 3, by + 6);
  g.lineStyle(7, MR.glassDeep, 0.85 * alpha);
  g.lineBetween(ax, ay, bx, by);
  g.lineStyle(4, MR.silver, 0.9 * alpha);
  g.lineBetween(ax, ay, bx, by);
  const k = (t * 0.35 + rnd(seed, 1)) % 1;
  const sx = ax + (bx - ax) * k, sy = ay + (by - ay) * k;
  g.lineStyle(4, MR.white, 0.8 * alpha);
  g.lineBetween(sx - c * 10, sy - s * 10, sx + c * 10, sy + s * 10);
  g.fillStyle(MR.gold, alpha);
  g.fillCircle(ax, ay, 4.2);
  g.fillCircle(bx, by, 4.2);
  g.fillStyle(MR.goldLit, alpha);
  g.fillCircle(ax - 1, ay - 1, 1.6);
  g.fillCircle(bx - 1, by - 1, 1.6);
}

/** A funhouse frame round one of the House of Mirrors' reflecting panes. */
export function drawFunhouseFrame(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, t: number): void {
  const b = 7;
  g.fillStyle(MR.goldDeep, 1);
  g.fillRoundedRect(x - b - 2, y - b - 2, w + (b + 2) * 2, h + (b + 2) * 2, 10);
  g.fillStyle(MR.gold, 1);
  g.fillRoundedRect(x - b, y - b, w + b * 2, h + b * 2, 8);
  g.lineStyle(1.5, MR.goldLit, 0.9);
  g.strokeRoundedRect(x - b + 2, y - b + 2, w + b * 2 - 4, h + b * 2 - 4, 6);
  // Bulbs round the frame, chasing.
  const per = 2 * (w + h);
  const n = Math.max(8, Math.round(per / 22));
  for (let i = 0; i < n; i++) {
    let d = (i / n) * per;
    let px: number, py: number;
    if (d < w) { px = x + d; py = y - b + 1; } else if ((d -= w) < h) { px = x + w + b - 1; py = y + d; } else if ((d -= h) < w) { px = x + w - d; py = y + h + b - 1; } else { d -= w; px = x - b + 1; py = y + h - d; }
    const on = (Math.floor(t * 6) + i) % 3 === 0;
    g.fillStyle(on ? 0xfff6c8 : 0x8a6a2a, 1);
    g.fillCircle(px, py, on ? 2.2 : 1.6);
  }
  g.fillStyle(MR.goldLit, 1);
  g.fillCircle(x + w / 2, y - b - 4, 5);
}

/** The sheen over a funhouse pane's glass (drawn on top of the camera's reflection). */
export function drawPaneSheen(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number): void {
  g.fillStyle(0xffffff, 0.07);
  g.fillTriangle(x + w * 0.1, y, x + w * 0.35, y, x, y + h * 0.7);
  g.fillStyle(0xffffff, 0.05);
  g.fillTriangle(x + w * 0.55, y, x + w * 0.66, y, x + w * 0.25, y + h);
}

/**
 * The enemy's sight inside the House of Mirrors: everything beyond `r` round (x, y) is dark, with
 * a soft edge. Drawn as nested thick rings, which is cheap and needs no mask.
 */
export function drawSightFog(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, alpha: number): void {
  const T = 2600;
  g.lineStyle(T, MR.ink, 0.94 * alpha);
  g.strokeCircle(x, y, r + 40 + T / 2);
  for (let i = 0; i < 5; i++) {
    g.lineStyle(9, MR.ink, (0.16 + i * 0.15) * alpha);
    g.strokeCircle(x, y, r + i * 8 + 4);
  }
  // Silver glints in the dark: the panes catching what little light there is.
  for (let i = 0; i < 6; i++) {
    const a = rnd(11, i) * TAU;
    const d = r + 60 + rnd(13, i) * 160;
    g.fillStyle(MR.silver, 0.22 * alpha);
    g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d - 8, 2, 16);
  }
}

/**
 * One gilded card of the Copycat / Alterations mirror: a frame of gold scrollwork round a pane of
 * silvered glass. `hover` lifts it, `chosen` fills it with light, `dim` greys it out.
 */
export function drawOrnateCard(
  g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, t: number,
  o: { hover?: boolean; chosen?: boolean; dim?: boolean; accent?: number; drop?: number },
): void {
  const k = o.drop ?? 1;
  const yy = y - (1 - k) * 12 - (o.hover ? 3 : 0);
  const a = k * (o.dim ? 0.55 : 1);
  const left = x - w / 2, top = yy - h / 2;
  // Shadow.
  g.fillStyle(MR.ink, 0.45 * a);
  g.fillRoundedRect(left + 3, top + 5, w, h, 10);
  // Gold frame, two tones.
  g.fillStyle(MR.goldDeep, a);
  g.fillRoundedRect(left, top, w, h, 10);
  g.fillStyle(o.hover ? MR.goldLit : MR.gold, a);
  g.fillRoundedRect(left + 2, top + 2, w - 4, h - 4, 9);
  // Silvered glass.
  g.fillStyle(MR.glassDeep, a);
  g.fillRoundedRect(left + 6, top + 6, w - 12, h - 12, 6);
  g.fillStyle(o.chosen ? MR.white : MR.silver, 0.92 * a);
  g.fillRoundedRect(left + 7, top + 7, w - 14, h - 14, 5);
  if (o.accent !== undefined) {
    g.fillStyle(o.accent, 0.22 * a);
    g.fillRoundedRect(left + 7, top + h * 0.55, w - 14, h * 0.45 - 7, { tl: 0, tr: 0, bl: 5, br: 5 });
  }
  // A sweep of light that travels across the glass.
  // Kept inside the glass: the triangle reaches 14px left and 10px right of `sw`.
  const sw = 21 + ((t * 0.45 + x * 0.003) % 1) * Math.max(0, w - 38);
  g.fillStyle(MR.white, 0.28 * a);
  g.fillTriangle(left + sw, top + 7, left + sw + 10, top + 7, left + sw - 14, top + h - 7);
  // Scrollwork: corner knobs and a crest.
  g.fillStyle(MR.goldLit, a);
  for (const [cx, cy] of [[left + 5, top + 5], [left + w - 5, top + 5], [left + 5, top + h - 5], [left + w - 5, top + h - 5]]) {
    g.fillCircle(cx, cy, 3);
  }
  g.fillStyle(MR.gold, a);
  g.fillEllipse(x, top - 1, 22, 9);
  g.fillStyle(MR.goldLit, a);
  g.fillCircle(x, top - 2, 2.6);
  if (o.hover) {
    g.lineStyle(2, MR.white, 0.6 * a);
    g.strokeRoundedRect(left - 2, top - 2, w + 4, h + 4, 11);
  }
}

/** The velvet-and-gold header plate the cards hang from. */
export function drawCardRail(g: Phaser.GameObjects.Graphics, x0: number, x1: number, y: number, alpha: number): void {
  g.fillStyle(MR.velvet, 0.92 * alpha);
  g.fillRoundedRect(x0, y - 11, x1 - x0, 22, 8);
  g.lineStyle(2, MR.gold, alpha);
  g.strokeRoundedRect(x0, y - 11, x1 - x0, 22, 8);
  g.fillStyle(MR.goldLit, alpha);
  g.fillCircle(x0 + 8, y, 2.5);
  g.fillCircle(x1 - 8, y, 2.5);
}
