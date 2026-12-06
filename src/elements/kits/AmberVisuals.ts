import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Amber — a paleontologist: an amber orb with a giant rune stone strapped to their back by string
 * and a brush on their belt (a mosquito is trapped in the amber). Everything the kit draws lives
 * here: the rune tablets, the digsites and the collect fanfare, the sling and its amber cube, the
 * Moskeeter drones, and the five bone dinosaurs — pterodactyl, raptor, triceratops, stegosaurus
 * tail and the T-Rex.
 */

export type AmberColorFn = ColorFn;
export type RuneKind = 'fly' | 'terror' | 'rush' | 'spike';

export const AM = {
  amber: 0xe89a2c,
  amberLit: 0xffc65a,
  amberDeep: 0xa85a12,
  amberGlow: 0xffdc8a,
  stone: 0x8a8478,
  stoneLit: 0xb3ad9f,
  stoneDark: 0x4f4a42,
  string: 0xd8c8a0,
  stringDark: 0x8a7a58,
  wood: 0x8a5a2e,
  woodLit: 0xb07a44,
  bristle: 0xe8d6a0,
  ferrule: 0xb0b4b8,
  bone: 0xeadfc4,
  boneLit: 0xfff6e2,
  boneShade: 0xb8a682,
  boneDark: 0x4a3c2a,
  socket: 0x160e06,
  eye: 0xffb030,
  dirt: 0x7a5a3a,
  dirtLit: 0x9c7a52,
  dirtDark: 0x45301c,
  metal: 0x7c8590,
  metalLit: 0xc4ccd6,
  metalDark: 0x343a42,
  led: 0xff3a3a,
  blood: 0xc0202a,
  ray: 0xfff2b0,
  shadow: 0x000000,
  fly: 0x7fc8ff,
  terror: 0xff5a4a,
  rush: 0x8ae060,
  spike: 0xc08aff,
};

export const RUNE_COLOR: Record<RuneKind, number> = { fly: AM.fly, terror: AM.terror, rush: AM.rush, spike: AM.spike };

const AMBER_AVATAR: AvatarSpec = {
  hands: [
    { r: 6.2, color: AM.amberDeep, alpha: 1 },
    { r: 5, color: AM.amber, alpha: 1, ox: -0.4, oy: -0.4 },
    { r: 1.8, color: AM.amberGlow, alpha: 0.9, ox: -1.6, oy: -1.8 },
  ],
  eyeWhite: 0xfff8ec,
  eyePupil: 0x3a2008,
  squash: { div: 15, x: 0.35, y: 0.2 },
};

// ── The paleontologist ──────────────────────────────────────────────────────

export class AmberAvatar extends BaseAvatar {
  /** 0…1 flare on a cast. Decays on its own. */
  flare = 0;
  /** 0…1: pondering — the rune on the back glows and the runes swim overhead. */
  ponder = 0;
  /** The kinds the sack holds, for the glyph on the back stone. */
  runes: RuneKind[] = [];

  constructor(scene: Phaser.Scene, tint: AmberColorFn, depth = 6) {
    super(scene, tint, depth, AMBER_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 300);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(1, (arc) => arc.setFillStyle(this.tint(on ? AM.amberGlow : AM.amber), 1));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    const col = this.tint;
    g.fillStyle(col(AM.shadow), 0.3 * alpha);
    g.fillEllipse(x, y + 21, 42, 9);
    // The great rune stone on the back: a slab standing up behind the orb, its top above the head.
    const sx = x - 3;
    const sy = y - 6;
    g.fillStyle(col(AM.stoneDark), alpha);
    g.fillRoundedRect(sx - 19, sy - 22, 38, 42, 7);
    g.fillStyle(col(AM.stone), alpha);
    g.fillRoundedRect(sx - 17, sy - 21, 34, 39, 6);
    g.fillStyle(col(AM.stoneLit), 0.8 * alpha);
    g.fillRoundedRect(sx - 15, sy - 20, 12, 10, 4);
    // Chips knocked out of the edge.
    g.fillStyle(col(AM.stoneDark), alpha);
    g.fillTriangle(sx + 17, sy - 12, sx + 12, sy - 9, sx + 17, sy - 5);
    g.fillTriangle(sx - 17, sy + 6, sx - 13, sy + 9, sx - 17, sy + 12);
    // The carved glyph peeking over the head: the last rune dug, or the king's crown mark.
    const kind = this.runes[this.runes.length - 1];
    const glow = 0.35 + 0.65 * Math.max(this.ponder, this.flare);
    const gc = kind ? RUNE_COLOR[kind] : AM.amberLit;
    g.fillStyle(col(gc), 0.18 * glow * a * 2);
    g.fillCircle(sx, sy - 14, 9 + 4 * glow);
    if (kind) drawRuneGlyph(g, col(gc), kind, sx, sy - 14, 6.5, (0.55 + 0.45 * glow) * alpha);
    else drawCrownGlyph(g, col(gc), sx, sy - 14, 6.5, (0.55 + 0.45 * glow) * alpha);
    if (this.ponder > 0) {
      // Pondering: an amber haze round the whole figure.
      g.fillStyle(col(AM.amberGlow), 0.12 * this.ponder * alpha);
      g.fillCircle(x, y, 34 + 3 * Math.sin(this.t * 3));
    }
    if (this.flare > 0) {
      g.fillStyle(col(AM.amberGlow), 0.14 * this.flare * alpha);
      g.fillCircle(x, y, 30);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // A mosquito caught in the amber, faint inside the orb.
    const mx = x + 6;
    const my = y + 5;
    g.fillStyle(col(AM.amberDeep), 0.55 * alpha);
    g.fillEllipse(mx, my, 6, 2.6);
    g.fillEllipse(mx - 4.4, my - 0.4, 3.6, 3);
    g.lineStyle(0.8, col(AM.amberDeep), 0.5 * alpha);
    g.lineBetween(mx - 6, my, mx - 9.5, my + 1.2);
    for (let i = -1; i <= 1; i++) g.lineBetween(mx - 1 + i * 2, my + 1, mx - 2 + i * 3, my + 4);
    g.fillStyle(col(AM.amberGlow), 0.3 * alpha);
    g.fillEllipse(mx - 1, my - 2.4, 6, 2.2);
    // The string lashing the stone on: two straps crossing the front.
    g.lineStyle(2.2, col(AM.stringDark), alpha);
    g.lineBetween(x - 15, y - 9, x + 11, y + 13);
    g.lineBetween(x + 15, y - 9, x - 11, y + 13);
    g.lineStyle(1.1, col(AM.string), alpha);
    g.lineBetween(x - 15, y - 9.6, x + 11, y + 12.4);
    g.lineBetween(x + 15, y - 9.6, x - 11, y + 12.4);
    g.fillStyle(col(AM.string), alpha);
    g.fillCircle(x, y + 2, 2.4);
    g.fillStyle(col(AM.stringDark), alpha);
    g.fillCircle(x, y + 2, 1.1);
    // A belt round the bottom with the brush hanging off the hip.
    g.lineStyle(2.4, col(AM.wood), alpha);
    g.beginPath();
    g.arc(x, y - 2, 17.2, 0.55, Math.PI - 0.55);
    g.strokePath();
    const bx = x + 12;
    const by = y + 12;
    g.fillStyle(col(AM.wood), alpha);
    g.fillRoundedRect(bx - 1.4, by - 2, 2.8, 9, 1.2);
    g.fillStyle(col(AM.woodLit), alpha);
    g.fillRect(bx - 0.6, by - 1.5, 1, 7);
    g.fillStyle(col(AM.ferrule), alpha);
    g.fillRect(bx - 2, by + 6.5, 4, 2);
    g.fillStyle(col(AM.bristle), alpha);
    g.fillTriangle(bx - 2.4, by + 8.5, bx + 2.4, by + 8.5, bx, by + 14);
    g.fillRect(bx - 2.4, by + 8.5, 4.8, 3);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // The knot of string over the shoulder where the straps meet the stone.
    g.fillStyle(col(AM.string), alpha);
    g.fillCircle(x - 15, y - 10, 2.2);
    g.fillCircle(x + 15, y - 10, 2.2);
    g.lineStyle(1, col(AM.stringDark), alpha);
    g.lineBetween(x - 15, y - 10, x - 18, y - 4);
    g.lineBetween(x + 15, y - 10, x + 18, y - 4);
    if (this.ponder > 0.05) {
      // Pondering: the runes of the sack swim round the head.
      const n = Math.max(1, this.runes.length);
      for (let i = 0; i < this.runes.length; i++) {
        const ang = this.t * 1.4 + i * TAU / n;
        const rx = x + Math.cos(ang) * 22;
        const ry = y - 30 + Math.sin(ang) * 6;
        drawRuneTablet(g, col, this.runes[i], rx, ry, 6, this.ponder * alpha, 1);
      }
    }
  }
}

// ── Shared drawing ──────────────────────────────────────────────────────────

type P2 = Phaser.Types.Math.Vector2Like;
type Frame = (u: number, v: number) => P2;

/** Side-view frame: `u` along the facing (`dir` ±1), `v` down; positive tilt dips the nose. */
function sideFrame(x: number, y: number, dir: number, tilt: number, scale: number): Frame {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  return (u, v) => ({ x: x + dir * (u * c - v * s) * scale, y: y + (u * s + v * c) * scale });
}

/** Rotated frame: `u` along `ang`, `v` to its right. */
function rotFrame(x: number, y: number, ang: number, scale: number): Frame {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return (u, v) => ({ x: x + (u * c - v * s) * scale, y: y + (u * s + v * c) * scale });
}

function poly(g: Phaser.GameObjects.Graphics, P: Frame, pts: number[], color: number, alpha: number): void {
  const out: P2[] = [];
  for (let i = 0; i < pts.length; i += 2) out.push(P(pts[i], pts[i + 1]));
  g.fillStyle(color, alpha);
  g.fillPoints(out as Phaser.Math.Vector2[], true);
}

function polyLine(g: Phaser.GameObjects.Graphics, P: Frame, pts: number[], w: number, color: number, alpha: number, closed = false): void {
  const out: P2[] = [];
  for (let i = 0; i < pts.length; i += 2) out.push(P(pts[i], pts[i + 1]));
  g.lineStyle(w, color, alpha);
  g.strokePoints(out as Phaser.Math.Vector2[], closed, closed);
}

/** A long bone: dark outline, ivory shaft, knobbed ends and a lit edge. `w` in frame units. */
function bone(g: Phaser.GameObjects.Graphics, col: AmberColorFn, P: Frame, sc: number, u0: number, v0: number, u1: number, v1: number, w: number, alpha: number): void {
  const a = P(u0, v0);
  const b = P(u1, v1);
  const W = Math.max(1, w * sc);
  g.lineStyle(W + 2, col(AM.boneDark), alpha);
  g.lineBetween(a.x, a.y, b.x, b.y);
  g.fillStyle(col(AM.boneDark), alpha);
  g.fillCircle(a.x, a.y, W * 0.75 + 1);
  g.fillCircle(b.x, b.y, W * 0.75 + 1);
  g.lineStyle(W, col(AM.bone), alpha);
  g.lineBetween(a.x, a.y, b.x, b.y);
  g.fillStyle(col(AM.bone), alpha);
  g.fillCircle(a.x, a.y, W * 0.75);
  g.fillCircle(b.x, b.y, W * 0.75);
  if (W >= 3) {
    g.lineStyle(Math.max(1, W * 0.3), col(AM.boneLit), 0.8 * alpha);
    g.lineBetween(a.x, a.y - W * 0.2, b.x, b.y - W * 0.2);
  }
}

/** One vertebra: a centrum with a neural spine standing off it (`spine` frame units, along -v). */
function vertebra(g: Phaser.GameObjects.Graphics, col: AmberColorFn, P: Frame, sc: number, u: number, v: number, r: number, spine: number, alpha: number, lean = -0.3): void {
  const c = P(u, v);
  if (spine > 0) {
    const tip = P(u + spine * lean, v - spine - r);
    g.lineStyle(Math.max(1, r * sc * 0.7) + 1.5, col(AM.boneDark), alpha);
    g.lineBetween(c.x, c.y, tip.x, tip.y);
    g.lineStyle(Math.max(1, r * sc * 0.7), col(AM.boneShade), alpha);
    g.lineBetween(c.x, c.y, tip.x, tip.y);
  }
  const R = Math.max(1, r * sc);
  g.fillStyle(col(AM.boneDark), alpha);
  g.fillCircle(c.x, c.y, R + 1);
  g.fillStyle(col(AM.bone), alpha);
  g.fillCircle(c.x, c.y, R);
  if (R > 2.5) {
    g.fillStyle(col(AM.boneLit), 0.8 * alpha);
    g.fillCircle(c.x - R * 0.3, c.y - R * 0.3, R * 0.4);
  }
}

/** Vertebrae along a polyline of (u, v) points, radius easing r0 → r1 and spines s0 → s1. */
function spineChain(g: Phaser.GameObjects.Graphics, col: AmberColorFn, P: Frame, sc: number, pts: number[], n: number, r0: number, r1: number, s0: number, s1: number, alpha: number): void {
  const segs: number[] = [];
  let total = 0;
  for (let i = 2; i < pts.length; i += 2) {
    const d = Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
    segs.push(d);
    total += d;
  }
  for (let k = 0; k < n; k++) {
    const want = (k / Math.max(1, n - 1)) * total;
    let acc = 0;
    let u = pts[0];
    let v = pts[1];
    for (let i = 0; i < segs.length; i++) {
      if (acc + segs[i] >= want || i === segs.length - 1) {
        const f = segs[i] > 0 ? Phaser.Math.Clamp((want - acc) / segs[i], 0, 1) : 0;
        u = pts[i * 2] + (pts[i * 2 + 2] - pts[i * 2]) * f;
        v = pts[i * 2 + 1] + (pts[i * 2 + 3] - pts[i * 2 + 1]) * f;
        break;
      }
      acc += segs[i];
    }
    const e = k / Math.max(1, n - 1);
    vertebra(g, col, P, sc, u, v, r0 + (r1 - r0) * e, s0 + (s1 - s0) * e, alpha);
  }
}

/** A rib: a curved bone from the spine hanging down and back. */
function rib(g: Phaser.GameObjects.Graphics, col: AmberColorFn, P: Frame, sc: number, u: number, v: number, len: number, w: number, alpha: number, sweep = -0.35): void {
  const pts: number[] = [];
  for (let i = 0; i <= 6; i++) {
    const k = i / 6;
    pts.push(u + Math.sin(k * 1.6) * len * 0.35 + sweep * len * k * k, v + k * len);
  }
  polyLine(g, P, pts, Math.max(1, w * sc) + 2, col(AM.boneDark), alpha);
  polyLine(g, P, pts, Math.max(1, w * sc), col(AM.boneShade), alpha);
}

/** A tooth: a small cone pointing along `down` (+1 down, -1 up). */
function tooth(g: Phaser.GameObjects.Graphics, col: AmberColorFn, P: Frame, u: number, v: number, w: number, len: number, down: number, alpha: number, lean = 0.25): void {
  poly(g, P, [u - w / 2, v, u + w / 2, v, u + lean * len, v + len * down], col(AM.boneDark), alpha);
  poly(g, P, [u - w / 2 + 0.4, v, u + w / 2 - 0.4, v, u + lean * len, v + (len - 0.8) * down], col(AM.boneLit), alpha);
}

/** A glowing ember in an eye socket: the bones are animated by amber. */
function eyeEmber(g: Phaser.GameObjects.Graphics, col: AmberColorFn, p: P2, r: number, alpha: number, t: number): void {
  const pulse = 0.75 + 0.25 * Math.sin(t * 6);
  g.fillStyle(col(AM.eye), 0.25 * alpha * pulse);
  g.fillCircle(p.x, p.y, r * 2.2);
  g.fillStyle(col(AM.eye), alpha);
  g.fillCircle(p.x, p.y, r);
  g.fillStyle(col(AM.boneLit), alpha * pulse);
  g.fillCircle(p.x - r * 0.25, p.y - r * 0.25, r * 0.4);
}

// ── Runes ───────────────────────────────────────────────────────────────────

/** The carved mark of a rune, in `color`, centred at (x, y), about `s` px in radius. */
export function drawRuneGlyph(g: Phaser.GameObjects.Graphics, color: number, kind: RuneKind, x: number, y: number, s: number, alpha: number): void {
  g.lineStyle(Math.max(1.2, s * 0.26), color, alpha);
  switch (kind) {
    case 'fly':
      // A wing: two swept chevrons.
      g.beginPath();
      g.moveTo(x - s, y + s * 0.2);
      g.lineTo(x, y - s * 0.6);
      g.lineTo(x + s, y + s * 0.2);
      g.moveTo(x - s * 0.7, y + s * 0.8);
      g.lineTo(x, y + s * 0.1);
      g.lineTo(x + s * 0.7, y + s * 0.8);
      g.strokePath();
      break;
    case 'terror':
      // Three claw rakes.
      for (let i = -1; i <= 1; i++) g.lineBetween(x + i * s * 0.55 - s * 0.25, y - s, x + i * s * 0.55 + s * 0.25, y + s);
      break;
    case 'rush':
      // A horn driving forward.
      g.beginPath();
      g.moveTo(x - s, y + s * 0.7);
      g.lineTo(x + s, y);
      g.lineTo(x - s, y - s * 0.7);
      g.moveTo(x - s * 0.9, y);
      g.lineTo(x + s * 0.2, y);
      g.strokePath();
      break;
    case 'spike':
      // A row of spikes.
      g.beginPath();
      g.moveTo(x - s, y + s * 0.6);
      g.lineTo(x - s * 0.5, y - s * 0.8);
      g.lineTo(x, y + s * 0.6);
      g.lineTo(x + s * 0.5, y - s * 0.8);
      g.lineTo(x + s, y + s * 0.6);
      g.strokePath();
      break;
  }
}

/** The T-Rex's crown mark (the King Rune). */
export function drawCrownGlyph(g: Phaser.GameObjects.Graphics, color: number, x: number, y: number, s: number, alpha: number): void {
  g.lineStyle(Math.max(1.2, s * 0.26), color, alpha);
  g.beginPath();
  g.moveTo(x - s, y + s * 0.6);
  g.lineTo(x - s, y - s * 0.5);
  g.lineTo(x - s * 0.4, y);
  g.lineTo(x, y - s * 0.8);
  g.lineTo(x + s * 0.4, y);
  g.lineTo(x + s, y - s * 0.5);
  g.lineTo(x + s, y + s * 0.6);
  g.closePath();
  g.strokePath();
}

/** A rune: a little standing stone with its glyph glowing. */
export function drawRuneTablet(g: Phaser.GameObjects.Graphics, col: AmberColorFn, kind: RuneKind, x: number, y: number, s: number, alpha: number, glow: number): void {
  const rc = col(RUNE_COLOR[kind]);
  if (glow > 0) {
    g.fillStyle(rc, 0.22 * glow * alpha);
    g.fillCircle(x, y, s * 1.9);
  }
  g.fillStyle(col(AM.stoneDark), alpha);
  g.fillRoundedRect(x - s - 1, y - s * 1.25 - 1, s * 2 + 2, s * 2.5 + 2, s * 0.45);
  g.fillStyle(col(AM.stone), alpha);
  g.fillRoundedRect(x - s, y - s * 1.25, s * 2, s * 2.5, s * 0.4);
  g.fillStyle(col(AM.stoneLit), 0.7 * alpha);
  g.fillRect(x - s * 0.8, y - s * 1.1, s * 0.6, s * 0.7);
  drawRuneGlyph(g, rc, kind, x, y, s * 0.62, alpha);
}

/** The sack: one tablet per rune in a row under the digger's feet. */
export function drawRuneSack(g: Phaser.GameObjects.Graphics, col: AmberColorFn, runes: RuneKind[], x: number, y: number, alpha: number, popAt: number, now: number): void {
  if (!runes.length) return;
  const gap = 12;
  const x0 = x - (runes.length - 1) * gap / 2;
  for (let i = 0; i < runes.length; i++) {
    const pop = i === runes.length - 1 ? Math.max(0, 1 - (now - popAt) / 300) : 0;
    drawRuneTablet(g, col, runes[i], x0 + i * gap, y - pop * 6, 4.4 * (1 + pop * 0.4), alpha, 0.6 + pop);
  }
}

/**
 * The backpack HUD: a leather pack centred at (cx, top) with `slots` pockets, a rune glowing in
 * each one held. The newest rune pops in. Drawn in screen space.
 */
export function drawBackpack(g: Phaser.GameObjects.Graphics, col: AmberColorFn, runes: RuneKind[], slots: number, cx: number, top: number, popAt: number, now: number, t: number): void {
  const pocket = 26;
  const gap = 5;
  const inner = slots * pocket + (slots - 1) * gap;
  const w = inner + 52;
  const h = 40;
  const x = cx - w / 2;
  const y = top;
  // Shoulder straps behind the pack.
  g.fillStyle(col(AM.dirtDark), 0.95);
  g.fillRoundedRect(x + 14, y - 7, 9, 14, 3);
  g.fillRoundedRect(x + w - 23, y - 7, 9, 14, 3);
  // The pack: dark seam, leather body, a lit top edge and stitching.
  g.fillStyle(col(AM.shadow), 0.35);
  g.fillRoundedRect(x + 2, y + 3, w, h, 10);
  g.fillStyle(col(AM.dirtDark), 1);
  g.fillRoundedRect(x - 1, y - 1, w + 2, h + 2, 10);
  g.fillStyle(col(AM.wood), 1);
  g.fillRoundedRect(x, y, w, h, 9);
  g.fillStyle(col(AM.woodLit), 0.55);
  g.fillRoundedRect(x + 4, y + 2, w - 8, 6, 4);
  g.lineStyle(1, col(AM.string), 0.45);
  g.strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, 6);
  // A buckle flap on the left, the brush tucked down the right side.
  g.fillStyle(col(AM.dirtDark), 1);
  g.fillRoundedRect(x + 6, y + 9, 16, 22, 4);
  g.fillStyle(col(AM.ferrule), 1);
  g.fillRect(x + 10, y + 17, 8, 6);
  g.fillStyle(col(AM.dirtDark), 1);
  g.fillRect(x + 12, y + 19, 4, 2);
  const bx = x + w - 14;
  g.fillStyle(col(AM.wood), 1);
  g.fillRect(bx - 1.5, y - 8, 3, 18);
  g.fillStyle(col(AM.ferrule), 1);
  g.fillRect(bx - 2.5, y - 11, 5, 3);
  g.fillStyle(col(AM.bristle), 1);
  g.fillTriangle(bx - 3, y - 11, bx + 3, y - 11, bx, y - 19);
  // Pockets.
  const px0 = cx - inner / 2;
  for (let i = 0; i < slots; i++) {
    const px = px0 + i * (pocket + gap);
    const py = y + 6;
    g.fillStyle(col(AM.dirtDark), 1);
    g.fillRoundedRect(px, py, pocket, h - 12, 5);
    g.fillStyle(col(AM.shadow), 0.35);
    g.fillRoundedRect(px + 2, py + 2, pocket - 4, 6, 3);
    const kind = runes[i];
    if (!kind) {
      g.lineStyle(1, col(AM.string), 0.25);
      g.strokeRoundedRect(px + 3, py + 3, pocket - 6, h - 18, 4);
      continue;
    }
    const pop = i === runes.length - 1 ? Math.max(0, 1 - (now - popAt) / 350) : 0;
    const bob = Math.sin(t * 2.4 + i * 0.9) * 0.8;
    drawRuneTablet(g, col, kind, px + pocket / 2, py + (h - 12) / 2 + bob - pop * 5, 7 * (1 + pop * 0.35), 1, 0.7 + pop);
  }
}

// ── Digsites ────────────────────────────────────────────────────────────────

/**
 * A digsite: a mound of dirt with a bone poking out and stakes and string round it. `progress`
 * 0…1 fills its bar; `ready` false is a dug-out pit refilling (`refill` 0…1).
 */
export function drawDigsite(
  g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number,
  ready: boolean, progress: number, refill: number, near: boolean, t: number, seed: number,
): void {
  // The stakes and string marking the square.
  const w = 34;
  const h = 22;
  g.lineStyle(1, col(AM.string), 0.7);
  g.strokeRect(x - w, y - h, w * 2, h * 2);
  for (const [sx, sy] of [[-w, -h], [w, -h], [-w, h], [w, h]]) {
    g.fillStyle(col(AM.wood), 1);
    g.fillRect(x + sx - 1.5, y + sy - 7, 3, 9);
    g.fillStyle(col(AM.woodLit), 1);
    g.fillRect(x + sx - 1.5, y + sy - 7, 1.2, 9);
  }
  if (!ready) {
    // The dug pit, filling back in.
    g.fillStyle(col(AM.dirtDark), 0.9);
    g.fillEllipse(x, y + 2, 46, 22);
    g.fillStyle(col(AM.dirt), 0.9);
    g.fillEllipse(x, y + 2, 46 * refill, 22 * refill);
    g.lineStyle(2, col(AM.dirtLit), 0.5);
    g.beginPath();
    g.arc(x, y - 14, 9, -Math.PI / 2, -Math.PI / 2 + TAU * refill);
    g.strokePath();
    return;
  }
  // The mound.
  g.fillStyle(col(AM.shadow), 0.25);
  g.fillEllipse(x, y + 9, 56, 14);
  g.fillStyle(col(AM.dirtDark), 1);
  g.fillEllipse(x, y + 3, 54, 24);
  g.fillStyle(col(AM.dirt), 1);
  g.fillEllipse(x, y + 1, 50, 20);
  g.fillStyle(col(AM.dirtLit), 1);
  g.fillEllipse(x - 6, y - 3, 26, 9);
  // Pebbles.
  for (let i = 0; i < 5; i++) {
    const a = seed + i * 1.9;
    g.fillStyle(col(i % 2 ? AM.stoneLit : AM.stone), 1);
    g.fillCircle(x + Math.cos(a) * 18, y + 2 + Math.sin(a) * 6, 1.6 + (i % 3) * 0.6);
  }
  // A bone poking out of the dirt, and the corner of a rune stone.
  const bob = 1 - progress;
  g.lineStyle(5, col(AM.boneDark), 1);
  g.lineBetween(x + 4, y - 1 + bob * 2, x + 16, y - 9 + bob * 3);
  g.lineStyle(3.4, col(AM.bone), 1);
  g.lineBetween(x + 4, y - 1 + bob * 2, x + 16, y - 9 + bob * 3);
  g.fillStyle(col(AM.bone), 1);
  g.fillCircle(x + 16.5, y - 10 + bob * 3, 2.6);
  g.fillCircle(x + 14.5, y - 11 + bob * 3, 2.2);
  const peek = 2 + progress * 10;
  g.fillStyle(col(AM.stoneDark), 1);
  g.fillRoundedRect(x - 14, y - peek, 13, peek + 2, 2);
  g.fillStyle(col(AM.stone), 1);
  g.fillRoundedRect(x - 13, y - peek + 1, 11, peek, 2);
  if (progress > 0.3) {
    g.fillStyle(col(AM.amberGlow), 0.25 + 0.25 * Math.sin(t * 6));
    g.fillCircle(x - 7.5, y - peek + 5, 4 + progress * 3);
  }
  // A shimmer so it reads as something to go for.
  const sp = (t * 0.7 + seed) % 1;
  g.fillStyle(col(AM.ray), 0.7 * Math.sin(sp * Math.PI));
  g.fillCircle(x - 18 + sp * 36, y - 6 - Math.sin(sp * Math.PI) * 4, 1.4);
  // The dig bar.
  if (near || progress > 0) {
    const bw = 44;
    const by = y - 32;
    g.fillStyle(col(AM.shadow), 0.6);
    g.fillRoundedRect(x - bw / 2 - 2, by - 2, bw + 4, 8, 3);
    g.fillStyle(col(AM.dirtDark), 1);
    g.fillRoundedRect(x - bw / 2, by, bw, 4, 2);
    if (progress > 0) {
      g.fillStyle(col(AM.amberLit), 1);
      g.fillRoundedRect(x - bw / 2, by, Math.max(4, bw * progress), 4, 2);
    }
    if (near && progress === 0) {
      g.lineStyle(1.5, col(AM.amberLit), 0.5 + 0.4 * Math.sin(t * 7));
      g.strokeRoundedRect(x - bw / 2 - 2, by - 2, bw + 4, 8, 3);
    }
  }
}

/** A flick of dirt off the brush. */
export function drawDirtFleck(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, k: number): void {
  g.fillStyle(col(k < 0.5 ? AM.dirtLit : AM.dirt), 1 - k);
  g.fillCircle(x, y, 2 - k);
}

/** The brush in the hand, mid-stroke. */
export function drawBrush(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, ang: number, alpha: number): void {
  const P = rotFrame(x, y, ang, 1);
  poly(g, P, [-8, -1.6, 4, -1.6, 4, 1.6, -8, 1.6], col(AM.wood), alpha);
  poly(g, P, [4, -2.2, 7, -2.2, 7, 2.2, 4, 2.2], col(AM.ferrule), alpha);
  poly(g, P, [7, -2.8, 13, -3.8, 13, 3.8, 7, 2.8], col(AM.bristle), alpha);
}

/** The collect fanfare: the rune held up over the head, light pouring off it. `k` 0…1. */
export function drawCollect(g: Phaser.GameObjects.Graphics, col: AmberColorFn, kind: RuneKind, x: number, y: number, k: number, t: number): void {
  const rise = Math.min(1, k * 4);
  const fade = k > 0.8 ? (1 - k) / 0.2 : 1;
  const ry = y - 30 - rise * 16;
  const rc = col(RUNE_COLOR[kind]);
  // Rays wheeling behind it.
  for (let i = 0; i < 10; i++) {
    const a = t * 0.9 + i * TAU / 10;
    const len = (34 + 10 * Math.sin(t * 5 + i)) * rise;
    g.fillStyle(col(AM.ray), 0.3 * fade);
    g.fillTriangle(
      x + Math.cos(a - 0.09) * 6, ry + Math.sin(a - 0.09) * 6,
      x + Math.cos(a + 0.09) * 6, ry + Math.sin(a + 0.09) * 6,
      x + Math.cos(a) * len, ry + Math.sin(a) * len,
    );
  }
  g.fillStyle(rc, 0.3 * fade);
  g.fillCircle(x, ry, 16 * rise);
  drawRuneTablet(g, col, kind, x, ry, 8 * (0.6 + 0.4 * rise), fade, 1.5);
  // Sparkles.
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + t * 2;
    const r = 18 + k * 26;
    const s = 2.2 * (1 - k);
    const sx = x + Math.cos(a) * r;
    const sy = ry + Math.sin(a) * r * 0.7;
    g.fillStyle(col(AM.ray), fade);
    g.fillTriangle(sx - s, sy, sx + s, sy, sx, sy - s * 2.4);
    g.fillTriangle(sx - s, sy, sx + s, sy, sx, sy + s * 2.4);
  }
}

// ── Amber Sling ─────────────────────────────────────────────────────────────

/** A cube of amber with a bug trapped in it, turned by `spin`. `size` is the half-edge. */
export function drawAmberCube(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, size: number, spin: number, alpha: number, glow: number): void {
  if (glow > 0) {
    g.fillStyle(col(AM.amberGlow), 0.25 * glow * alpha);
    g.fillCircle(x, y, size * 2.2);
  }
  // An isometric cube: three faces round a centre vertex, the whole thing turning.
  const v: P2[] = [];
  for (let i = 0; i < 6; i++) {
    const a = spin + i * TAU / 6;
    v.push({ x: x + Math.cos(a) * size * 1.25, y: y + Math.sin(a) * size * 1.25 });
  }
  const faces: Array<[number, number, number]> = [[0, 1, 2], [2, 3, 4], [4, 5, 0]];
  const shades = [AM.amberLit, AM.amber, AM.amberDeep];
  faces.forEach(([a, b, c], i) => {
    g.fillStyle(col(shades[i]), 0.92 * alpha);
    g.fillPoints([{ x, y }, v[a], v[b], v[c]] as Phaser.Math.Vector2[], true);
  });
  g.lineStyle(1, col(AM.amberDeep), alpha);
  g.strokePoints(v as Phaser.Math.Vector2[], true, true);
  g.lineStyle(0.8, col(AM.amberGlow), 0.7 * alpha);
  for (const i of [0, 2, 4]) g.lineBetween(x, y, v[i].x, v[i].y);
  // The trapped bug.
  g.fillStyle(col(AM.dirtDark), 0.6 * alpha);
  g.fillEllipse(x + size * 0.1, y + size * 0.1, size * 0.7, size * 0.35);
  g.fillStyle(col(AM.boneLit), 0.8 * alpha);
  g.fillCircle(x - size * 0.45, y - size * 0.5, size * 0.18);
}

/** The sling whirling: cords from the hand to the pouch at (px, py), and the arc of the swing. */
export function drawSling(g: Phaser.GameObjects.Graphics, col: AmberColorFn, hx: number, hy: number, px: number, py: number, swingAng: number, cx: number, cy: number, radius: number, charge: number, t: number, alpha: number): void {
  // The swing trail: a fading arc behind the pouch, hotter as it charges.
  const trail = 1.1 + charge * 1.6;
  for (let i = 0; i < 8; i++) {
    const a0 = swingAng - (i / 8) * trail;
    const a1 = swingAng - ((i + 1) / 8) * trail;
    g.lineStyle(2 + charge * 4 * (1 - i / 8), col(charge > 0.6 ? AM.amberGlow : AM.amberLit), (0.35 + 0.35 * charge) * (1 - i / 8) * alpha);
    g.beginPath();
    g.arc(cx, cy, radius, Math.min(a0, a1), Math.max(a0, a1));
    g.strokePath();
  }
  // Two cords.
  const perp = swingAng + Math.PI / 2;
  g.lineStyle(1.2, col(AM.stringDark), alpha);
  g.lineBetween(hx, hy, px + Math.cos(perp) * 4, py + Math.sin(perp) * 4);
  g.lineBetween(hx, hy, px - Math.cos(perp) * 4, py - Math.sin(perp) * 4);
  // The leather pouch cradling the cube.
  g.fillStyle(col(AM.wood), alpha);
  g.fillCircle(px, py, 6);
  drawAmberCube(g, col, px, py, 4.5 + charge * 2, t * 6, alpha, charge);
}

// ── Moskeeters ──────────────────────────────────────────────────────────────

/** A mechanical mosquito drone, heading `ang`. `fill` 0…1 is how much it has drunk. */
export function drawMoskeeter(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, ang: number, t: number, fill: number, alpha: number, phase: number): void {
  const P = rotFrame(x, y, ang, 1);
  // Shadow.
  g.fillStyle(col(AM.shadow), 0.2 * alpha);
  g.fillEllipse(x, y + 12, 14, 4);
  // Wings: blurred ovals buzzing.
  const buzz = Math.sin(t * 70 + phase);
  for (const side of [-1, 1]) {
    const w = P(-1, side * (6 + buzz * 1.5));
    g.fillStyle(col(AM.metalLit), 0.28 * alpha);
    g.fillEllipse(w.x, w.y, 13, 7);
    g.lineStyle(0.6, col(AM.metalLit), 0.5 * alpha);
    g.strokeEllipse(w.x, w.y, 13, 7);
  }
  // Legs: thin struts.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      polyLine(g, P, [1 - i * 2.5, 0, 0 - i * 3, side * 4, -2 - i * 3, side * 7], 0.7, col(AM.metalDark), alpha);
    }
  }
  // Abdomen: a glass capsule filling with red.
  poly(g, P, [-1, -2.6, -11, -2.2, -13, 0, -11, 2.2, -1, 2.6], col(AM.metalDark), alpha);
  poly(g, P, [-2, -1.8, -10.5, -1.5, -12, 0, -10.5, 1.5, -2, 1.8], col(AM.metal), 0.6 * alpha);
  if (fill > 0) {
    const e = -2 - fill * 9;
    poly(g, P, [-2, -1.6, e, -1.4, e - 0.5, 0, e, 1.4, -2, 1.6], col(AM.blood), 0.95 * alpha);
  }
  g.lineStyle(0.6, col(AM.metalLit), 0.6 * alpha);
  for (let i = 0; i < 3; i++) {
    const a = P(-3.5 - i * 3, -2.2);
    const b = P(-3.5 - i * 3, 2.2);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }
  // Thorax and head, a red sensor eye, and the needle.
  const th = P(1, 0);
  g.fillStyle(col(AM.metalDark), alpha);
  g.fillCircle(th.x, th.y, 3.4);
  g.fillStyle(col(AM.metal), alpha);
  g.fillCircle(th.x, th.y, 2.6);
  const hd = P(4.6, 0);
  g.fillStyle(col(AM.metalDark), alpha);
  g.fillCircle(hd.x, hd.y, 2.2);
  const ey = P(5.2, 0.4);
  g.fillStyle(col(AM.led), alpha);
  g.fillCircle(ey.x, ey.y, 1.1);
  const n0 = P(6, 0);
  const n1 = P(14, 0);
  g.lineStyle(1, col(AM.metalLit), alpha);
  g.lineBetween(n0.x, n0.y, n1.x, n1.y);
}

// ── The bone dinosaurs ──────────────────────────────────────────────────────

/** Dust and bone chips where a skeleton rises or crumbles. */
export function drawBoneDust(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  const fade = 1 - k;
  g.fillStyle(col(AM.dirtLit), 0.35 * fade);
  g.fillEllipse(x, y, r * 2 * (0.6 + k), r * 0.8 * (0.6 + k));
  for (let i = 0; i < 8; i++) {
    const a = seed + i * TAU / 8;
    const d = r * (0.3 + k * 0.9);
    g.fillStyle(col(i % 2 ? AM.bone : AM.boneShade), fade);
    g.fillRect(x + Math.cos(a) * d - 1.5, y + Math.sin(a) * d * 0.5 - k * r * 0.4 - 1, 3, 2);
  }
}

/** A pterodactyl skeleton seen from above, wings spread, heading `ang`. `flap` is the wing phase. */
export function drawPterodactyl(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, ang: number, flap: number, scale: number, alpha: number, t: number): void {
  // Shadow cast on the arena far below.
  g.fillStyle(col(AM.shadow), 0.14 * alpha);
  g.fillEllipse(x, y + 60 * scale, 120 * scale * (0.6 + 0.4 * Math.abs(Math.cos(flap))), 18 * scale);
  const P = rotFrame(x, y, ang, scale);
  const span = 0.45 + 0.55 * Math.abs(Math.cos(flap));
  const sweep = Math.sin(flap) * 6;
  for (const side of [-1, 1]) {
    const W = (u: number, v: number): [number, number] => [u + sweep * (Math.abs(v) / 90), v * span * side];
    const sh = W(4, 4);
    const el = W(8, 20);
    const wr = W(2, 36);
    const kn = W(8, 46);
    const f1 = W(-6, 64);
    const f2 = W(-20, 82);
    const tip = W(-38, 96);
    // The membrane is long gone: only a faint ghost of it in amber light.
    poly(g, P, [sh[0], sh[1], wr[0], wr[1], kn[0], kn[1], f1[0], f1[1], f2[0], f2[1], tip[0], tip[1], -26, side * 10 * span, -14, side * 6 * span], col(AM.amberGlow), 0.07 * alpha);
    bone(g, col, P, scale, sh[0], sh[1], el[0], el[1], 3.2, alpha);
    bone(g, col, P, scale, el[0], el[1], wr[0], wr[1], 2.8, alpha);
    bone(g, col, P, scale, wr[0], wr[1], kn[0], kn[1], 2.4, alpha);
    bone(g, col, P, scale, kn[0], kn[1], f1[0], f1[1], 2.2, alpha);
    bone(g, col, P, scale, f1[0], f1[1], f2[0], f2[1], 1.8, alpha);
    bone(g, col, P, scale, f2[0], f2[1], tip[0], tip[1], 1.3, alpha);
    // Three little clawed fingers at the wrist.
    for (let i = 0; i < 3; i++) {
      const c = W(wr[0] + 7 + i * 1.5, Math.abs(wr[1] / span) - 3 + i * 2);
      polyLine(g, P, [wr[0], wr[1], c[0], c[1], c[0] + 2, c[1] + side * -1.5], Math.max(1, 1.1 * scale), col(AM.boneShade), alpha);
    }
    // Hind legs trailing.
    bone(g, col, P, scale, -16, side * 4, -26, side * 9, 1.8, alpha);
    bone(g, col, P, scale, -26, side * 9, -34, side * 8, 1.4, alpha);
  }
  // Spine, ribs and a short tail.
  spineChain(g, col, P, scale, [8, 0, -4, 0, -18, 0, -30, 0], 9, 2.6, 1, 0, 0, alpha);
  for (let i = 0; i < 4; i++) {
    for (const side of [-1, 1]) polyLine(g, P, [2 - i * 4, 0, -1 - i * 4, side * 5, -4 - i * 4, side * 6], Math.max(1, 1.4 * scale), col(AM.boneShade), alpha);
  }
  // Neck and the long-beaked, crested skull.
  spineChain(g, col, P, scale, [8, 0, 16, 0, 22, 0], 4, 2.4, 2, 0, 0, alpha);
  poly(g, P, [18, -5, 28, -6, 58, -1, 58, 1, 28, 6, 18, 5], col(AM.boneDark), alpha);
  poly(g, P, [19, -4, 28, -5, 56, -0.6, 56, 0.6, 28, 5, 19, 4], col(AM.bone), alpha);
  poly(g, P, [20, -2, 6, -1.5, 2, 0, 6, 1.5, 20, 2], col(AM.boneShade), alpha);
  polyLine(g, P, [30, 0, 54, 0], Math.max(1, 0.8 * scale), col(AM.boneDark), alpha);
  for (const side of [-1, 1]) {
    const e = P(24, side * 3.6);
    g.fillStyle(col(AM.socket), alpha);
    g.fillCircle(e.x, e.y, 2.4 * scale);
    eyeEmber(g, col, e, 1.1 * scale, alpha, t);
  }
}

/** A velociraptor skeleton side-on, facing `dir`. `run` is the stride phase, `bite` 0…1 opens the jaw. */
export function drawRaptor(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, dir: number, run: number, bite: number, scale: number, alpha: number, t: number): void {
  g.fillStyle(col(AM.shadow), 0.25 * alpha);
  g.fillEllipse(x, y + 26 * scale, 70 * scale, 9 * scale);
  const P = sideFrame(x, y, dir, 0, scale);
  const legs = (p: number, far: boolean): void => {
    const a = far ? 0.8 : 1;
    const kx = 6 + 7 * Math.sin(p);
    const lift = Math.max(0, Math.cos(p));
    const ax = kx - 9 + 4 * Math.sin(p);
    const ay = 20 - 4 * lift;
    const fx = ax + 7 + 6 * Math.sin(p);
    const fy = 26 - 4 * lift;
    bone(g, col, P, scale, 0, 2, kx, 12, 3.4, alpha * a);
    bone(g, col, P, scale, kx, 12, ax, ay, 2.6, alpha * a);
    bone(g, col, P, scale, ax, ay, fx - 3, fy, 2, alpha * a);
    polyLine(g, P, [fx - 3, fy, fx + 3, fy + 0.5], Math.max(1, 1.4 * scale), col(AM.boneShade), alpha * a);
    // The killing claw, held up off the ground.
    polyLine(g, P, [fx - 3, fy, fx - 1, fy - 4, fx + 2, fy - 4.5], Math.max(1, 1.5 * scale), col(AM.boneLit), alpha * a);
  };
  legs(run + Math.PI, true);
  // Tail: stiff and straight out behind.
  spineChain(g, col, P, scale, [-2, -1, -20, -4, -40, -5, -58, -3], 12, 2.6, 0.9, 2.2, 0.4, alpha);
  // Pelvis.
  poly(g, P, [-8, -5, 6, -5, 4, 1, -6, 1], col(AM.boneDark), alpha);
  poly(g, P, [-7, -4.2, 5, -4.2, 3.4, 0.4, -5.4, 0.4], col(AM.boneShade), alpha);
  bone(g, col, P, scale, 0, 0, 5, 10, 1.8, alpha);
  // Ribs under the back, then the back itself.
  for (let i = 0; i < 5; i++) rib(g, col, P, scale, 5 + i * 3.6, -3, 9 + i * 1.6, 1.2, alpha, -0.2);
  spineChain(g, col, P, scale, [0, -1, 12, -3, 22, -4], 6, 2.4, 2.2, 2.5, 2, alpha);
  // Arms with three claws.
  bone(g, col, P, scale, 22, 1, 27, 8, 1.8, alpha);
  bone(g, col, P, scale, 27, 8, 33, 6, 1.5, alpha);
  for (let i = 0; i < 3; i++) polyLine(g, P, [33, 6, 36 + i, 7 + i * 1.2, 36 + i, 10 + i], Math.max(1, 1 * scale), col(AM.boneShade), alpha);
  legs(run, false);
  // Neck: an S of vertebrae up to the skull.
  spineChain(g, col, P, scale, [22, -4, 28, -10, 30, -16, 34, -20], 5, 2.2, 1.8, 1, 0.6, alpha);
  // The skull: long and low, the jaw dropping open to bite.
  const jaw = bite * 0.5;
  const JP = sideFrame(P(36, -16).x, P(36, -16).y, dir, jaw, scale);
  poly(g, JP, [0, 0, 18, -0.5, 18, 1.5, 0, 3], col(AM.boneDark), alpha);
  poly(g, JP, [0.5, 0.4, 17.4, 0, 17.4, 1.2, 0.5, 2.4], col(AM.boneShade), alpha);
  for (let i = 0; i < 6; i++) tooth(g, col, JP, 3 + i * 2.6, 0, 1.4, 2, -1, alpha, 0.2);
  poly(g, P, [31, -24, 40, -26, 51, -23, 57, -20, 56, -16.5, 36, -15.5, 31, -18], col(AM.boneDark), alpha);
  poly(g, P, [31.8, -23.3, 40, -25.2, 50.6, -22.4, 56, -19.6, 55.2, -17.2, 36.4, -16.3, 32, -18.4], col(AM.bone), alpha);
  for (let i = 0; i < 7; i++) tooth(g, col, P, 38 + i * 2.6, -16.4, 1.4, 2.2, 1, alpha, 0.2);
  // Openings: the eye socket (with its ember), the big antorbital window, the nostril.
  const eye = P(39.5, -21.5);
  g.fillStyle(col(AM.socket), alpha);
  g.fillCircle(eye.x, eye.y, 2.5 * scale);
  eyeEmber(g, col, eye, 1.1 * scale, alpha, t);
  poly(g, P, [43, -22, 49, -21.4, 48, -18.4, 43.4, -18.8], col(AM.socket), alpha);
  poly(g, P, [52.5, -21.2, 55, -20, 53.5, -19], col(AM.socket), alpha);
  poly(g, P, [32, -22, 36, -22.5, 35.5, -19.5, 32.4, -19.5], col(AM.socket), 0.8 * alpha);
}

/**
 * A triceratops skeleton side-on charging toward `dir`, its skull centred at (x, y). At the
 * scales used only the front of the beast fits on screen — the body runs off behind.
 */
export function drawTriceratops(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, dir: number, run: number, scale: number, alpha: number, t: number): void {
  const P = sideFrame(x, y, dir, Math.sin(run * 2) * 0.03, scale);
  const ground = 112;
  const sh = P(-150, ground + 6);
  g.fillStyle(col(AM.shadow), 0.22 * alpha);
  g.fillEllipse(sh.x, sh.y, 380 * scale, 22 * scale);
  const leg = (hipU: number, hipV: number, p: number, far: boolean, front: boolean): void => {
    const a = far ? 0.75 : 1;
    const sw = Math.sin(p) * 16;
    const lift = Math.max(0, Math.cos(p)) * 10;
    const kneeU = hipU + (front ? 6 : -6) + sw * 0.5;
    const kneeV = hipV + (ground - hipV) * 0.5;
    const footU = hipU + sw;
    const footV = ground - lift;
    bone(g, col, P, scale, hipU, hipV, kneeU, kneeV, front ? 9 : 11, alpha * a);
    bone(g, col, P, scale, kneeU, kneeV, footU, footV - 6, front ? 7 : 8, alpha * a);
    for (let i = 0; i < 3; i++) bone(g, col, P, scale, footU, footV - 6, footU + 6 + i * 4, footV, 2.6, alpha * a);
  };
  leg(-62, 20, run + Math.PI, true, true);
  leg(-210, 0, run, true, false);
  // Tail.
  spineChain(g, col, P, scale, [-240, -8, -290, 0, -340, 14, -390, 30], 14, 7, 2.6, 10, 2, alpha);
  // Pelvis and hip.
  poly(g, P, [-236, -26, -178, -30, -184, 6, -228, 6], col(AM.boneDark), alpha);
  poly(g, P, [-233, -23, -181, -27, -186, 3, -226, 3], col(AM.boneShade), alpha);
  // Ribs, then the long back with tall spines.
  for (let i = 0; i < 9; i++) rib(g, col, P, scale, -78 - i * 13, -14 + i * 0.6, 62 - Math.abs(i - 3) * 4, 3.4, alpha, -0.15);
  spineChain(g, col, P, scale, [-30, 0, -80, -18, -140, -26, -200, -22, -240, -8], 18, 6.5, 6, 14, 10, alpha);
  // Shoulder blade.
  poly(g, P, [-74, -22, -50, -8, -54, 22, -70, 18], col(AM.boneDark), alpha);
  poly(g, P, [-72, -19, -52, -7, -55.5, 19, -68.6, 16], col(AM.bone), alpha);
  leg(-62, 20, run, false, true);
  leg(-210, 0, run + Math.PI, false, false);
  // Neck.
  spineChain(g, col, P, scale, [-6, 6, -20, 2, -34, 0], 4, 6.5, 6.5, 6, 6, alpha);
  // The frill: a great bony shield sweeping up and back, with windows and a scalloped rim.
  const frill = [-6, -14, -30, -40, -52, -78, -40, -96, -18, -94, 2, -66, 10, -30];
  poly(g, P, frill.map((n) => n - 3), col(AM.boneDark), alpha);
  poly(g, P, frill, col(AM.bone), alpha);
  poly(g, P, [-8, -22, -26, -44, -38, -76, -22, -82, -4, -52], col(AM.boneShade), 0.6 * alpha);
  poly(g, P, [-20, -44, -34, -68, -24, -74, -12, -50], col(AM.socket), 0.9 * alpha);
  poly(g, P, [-6, -36, -14, -56, -6, -60, 2, -40], col(AM.socket), 0.9 * alpha);
  // Scalloped bumps along the rim.
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    const u = Phaser.Math.Linear(-52, 2, k);
    const v = k < 0.25 ? Phaser.Math.Linear(-78, -96, k / 0.25) : k < 0.5 ? Phaser.Math.Linear(-96, -94, (k - 0.25) / 0.25) : Phaser.Math.Linear(-94, -66, (k - 0.5) / 0.5);
    const c = P(u - 2, v - 3);
    g.fillStyle(col(AM.boneDark), alpha);
    g.fillCircle(c.x, c.y, 4.4 * scale);
    g.fillStyle(col(AM.boneShade), alpha);
    g.fillCircle(c.x, c.y, 3.4 * scale);
  }
  // The skull, with its parrot beak.
  const skull = [-10, -20, 12, -24, 36, -10, 50, 4, 54, 10, 46, 16, 22, 18, 0, 20, -12, 8];
  poly(g, P, skull.map((n, i) => (i % 2 ? n + 2 : n + 1)), col(AM.boneDark), alpha);
  poly(g, P, skull, col(AM.bone), alpha);
  poly(g, P, [-6, -16, 12, -20, 30, -8, 20, 0, 0, 0], col(AM.boneLit), 0.5 * alpha);
  poly(g, P, [50, 4, 60, 12, 54, 18, 46, 16, 54, 10], col(AM.boneShade), alpha);
  polyLine(g, P, [0, 14, 24, 12, 46, 14], Math.max(1, 1.6 * scale), col(AM.boneDark), alpha);
  // Openings.
  const eye = P(8, -10);
  g.fillStyle(col(AM.socket), alpha);
  g.fillCircle(eye.x, eye.y, 6 * scale);
  eyeEmber(g, col, eye, 2.6 * scale, alpha, t);
  poly(g, P, [30, -2, 40, 2, 36, 8, 28, 6], col(AM.socket), alpha);
  poly(g, P, [14, 2, 24, 4, 20, 10, 12, 8], col(AM.socket), 0.8 * alpha);
  // The horns: two long brow horns and a stubby nose horn.
  const horn = (bu: number, bv: number, tu: number, tv: number, w: number): void => {
    poly(g, P, [bu - w, bv + 1, bu + w, bv - 1, tu, tv], col(AM.boneDark), alpha);
    poly(g, P, [bu - w + 1.2, bv + 0.4, bu + w - 1.2, bv - 0.6, tu - 1, tv + 0.5], col(AM.boneLit), alpha);
  };
  horn(4, -20, 72, -48, 6);
  horn(36, -8, 44, -22, 4);
}

/**
 * A stegosaurus tail lashing in from the arena edge at `edgeX` (pointing `dir`) along `y`.
 * `reach` is how far the tip has come in, in px. Plates show where it meets the edge.
 */
export function drawStegoTail(g: Phaser.GameObjects.Graphics, col: AmberColorFn, edgeX: number, y: number, dir: number, reach: number, scale: number, alpha: number, t: number): void {
  const len = reach / scale;
  const sway = Math.sin(t * 3) * 3;
  const P = sideFrame(edgeX, y, dir, 0, scale);
  const at = (u: number): number => Math.sin((u / Math.max(1, len)) * Math.PI) * sway;
  // Plates rising off the root of the tail, at the edge.
  for (let i = 0; i < 3; i++) {
    const u = -10 + i * 22;
    if (u > len - 30) break;
    const h = 34 - i * 7;
    poly(g, P, [u - 12, at(u) - 4, u, at(u) - 4 - h, u + 12, at(u) - 4], col(AM.boneDark), alpha);
    poly(g, P, [u - 9.5, at(u) - 5, u, at(u) - 2 - h, u + 9.5, at(u) - 5], col(AM.boneShade), alpha);
    poly(g, P, [u - 3, at(u) - 8, u, at(u) - h * 0.6, u + 3, at(u) - 8], col(AM.socket), 0.35 * alpha);
  }
  // The tail: vertebrae tapering to the tip, chevrons hanging under.
  const pts: number[] = [];
  for (let i = 0; i <= 8; i++) {
    const u = -30 + (len + 30) * (i / 8);
    pts.push(u, at(u));
  }
  const n = Math.max(4, Math.round((len + 30) / 9));
  for (let i = 0; i < n; i += 2) {
    const u = -30 + (len + 30) * (i / n);
    const r = 7 - 4 * (i / n);
    const a = P(u, at(u) + r);
    const b = P(u - 3, at(u) + r + 6 - 3 * (i / n));
    g.lineStyle(Math.max(1, 1.6 * scale), col(AM.boneShade), alpha);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }
  spineChain(g, col, P, scale, pts, n, 7, 3, 4, 1.5, alpha);
  // The thagomizer: four long spikes splayed off the tip.
  const tipU = len;
  const spike = (bu: number, ang: number, l: number): void => {
    const bv = at(bu);
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const w = 3.6;
    const pu = -s * w;
    const pv = c * w;
    poly(g, P, [bu + pu, bv + pv, bu - pu, bv - pv, bu + c * l, bv + s * l], col(AM.boneDark), alpha);
    poly(g, P, [bu + pu * 0.6, bv + pv * 0.6, bu - pu * 0.6, bv - pv * 0.6, bu + c * (l - 2), bv + s * (l - 2)], col(AM.boneLit), alpha);
  };
  spike(tipU - 4, -0.75, 40);
  spike(tipU - 4, 0.75, 40);
  spike(tipU - 18, -1.15, 34);
  spike(tipU - 18, 1.15, 34);
}

/** The T-Rex skull from the front, looming down from the top. `jaw` 0…1 drops the lower jaw. */
export function drawTRexSkull(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, scale: number, jaw: number, roar: number, alpha: number, t: number): void {
  const P: Frame = (u, v) => ({ x: x + u * scale, y: y + v * scale });
  // The lower jaw, under the skull: a U of bone lined with teeth pointing up.
  const jy = 30 + jaw * 34;
  poly(g, P, [-56, jy - 6, 56, jy - 6, 46, jy + 10, 20, jy + 22, -20, jy + 22, -46, jy + 10], col(AM.boneDark), alpha);
  poly(g, P, [-53, jy - 4, 53, jy - 4, 44, jy + 8, 19, jy + 19, -19, jy + 19, -44, jy + 8], col(AM.boneShade), alpha);
  for (let i = 0; i < 10; i++) {
    const u = -42 + i * 9.3;
    tooth(g, col, P, u, jy - 3 + Math.abs(u) * 0.06, 5, 9 - Math.abs(u) * 0.05, -1, alpha, 0);
  }
  if (jaw > 0.05) {
    // The dark of the throat between the jaws.
    poly(g, P, [-44, 32, 44, 32, 40, jy - 5, -40, jy - 5], col(AM.socket), 0.85 * alpha);
    if (roar > 0) {
      g.fillStyle(col(AM.eye), 0.25 * roar * alpha);
      g.fillEllipse(x, y + (32 + jy) * 0.5 * scale, 70 * scale, (jy - 32) * scale);
    }
  }
  // The cranium: wide at the cheeks, the snout narrower in front.
  const back = [-36, -110, 36, -110, 62, -40, 64, -8, 56, 22, 46, 34, 0, 40, -46, 34, -56, 22, -64, -8, -62, -40];
  poly(g, P, back.map((n, i) => (i % 2 ? n + 3 : n * 1.04)), col(AM.boneDark), alpha);
  poly(g, P, back, col(AM.boneShade), alpha);
  // Cheek windows at the back corners.
  poly(g, P, [-60, -30, -50, -34, -46, -4, -56, 6], col(AM.socket), 0.85 * alpha);
  poly(g, P, [60, -30, 50, -34, 46, -4, 56, 6], col(AM.socket), 0.85 * alpha);
  // The snout, nearer and lit.
  const snout = [-26, -104, 26, -104, 34, -30, 40, 10, 38, 32, 0, 38, -38, 32, -40, 10, -34, -30];
  poly(g, P, snout, col(AM.bone), alpha);
  poly(g, P, [-20, -100, 4, -100, 2, -40, -24, -30], col(AM.boneLit), 0.45 * alpha);
  // Upper teeth hanging along the jaw line.
  for (let i = 0; i < 11; i++) {
    const u = -45 + i * 9;
    tooth(g, col, P, u, 32 + Math.abs(u) * -0.06 + 2, 5.4, 12 - Math.abs(u) * 0.08, 1, alpha, 0);
  }
  // Eye sockets with their embers, nostrils, sutures and cracks.
  for (const side of [-1, 1]) {
    poly(g, P, [side * 30, -52, side * 48, -48, side * 52, -26, side * 34, -22, side * 26, -36], col(AM.socket), alpha);
    const e = P(side * 39, -36);
    eyeEmber(g, col, e, (3 + roar * 2) * scale, alpha, t);
    poly(g, P, [side * 4, -86, side * 12, -84, side * 13, -62, side * 6, -64], col(AM.socket), 0.9 * alpha);
    poly(g, P, [side * 22, -8, side * 34, -4, side * 30, 12, side * 20, 8], col(AM.socket), 0.7 * alpha);
  }
  polyLine(g, P, [0, -104, 0, -70, -2, -50], Math.max(1, 1.2 * scale), col(AM.boneDark), 0.6 * alpha);
  polyLine(g, P, [-30, -18, -18, -8, -22, 6], Math.max(1, 1 * scale), col(AM.boneDark), 0.5 * alpha);
  polyLine(g, P, [24, -60, 30, -70, 26, -84], Math.max(1, 1 * scale), col(AM.boneDark), 0.5 * alpha);
}

/** One of the T-Rex's tiny arms: shoulder at (sx, sy), swung to `ang`. Two clawed fingers. */
export function drawTRexArm(g: Phaser.GameObjects.Graphics, col: AmberColorFn, sx: number, sy: number, ang: number, side: number, scale: number, alpha: number): void {
  const P = rotFrame(sx, sy, ang, scale);
  bone(g, col, P, scale, 0, 0, 22, side * 4, 5, alpha);
  bone(g, col, P, scale, 22, side * 4, 38, side * -2, 4, alpha);
  for (let i = 0; i < 2; i++) {
    const fu = 38;
    const fv = side * -2;
    bone(g, col, P, scale, fu, fv, fu + 9, fv + side * (i * 5 - 2), 2.2, alpha);
    polyLine(g, P, [fu + 9, fv + side * (i * 5 - 2), fu + 15, fv + side * (i * 5 + 1), fu + 15, fv + side * (i * 5 + 5)], Math.max(1, 2 * scale), col(AM.boneLit), alpha);
  }
}

/** Three claw rakes across (x, y) along `ang`, `len` long; `k` 0…1 draws them on then fades. */
export function drawClawRakes(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, ang: number, len: number, k: number): void {
  const draw = Math.min(1, k * 3);
  const fade = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  for (let i = -1; i <= 1; i++) {
    const ox = -s * i * 26;
    const oy = c * i * 26;
    const ax = x + ox - c * len / 2;
    const ay = y + oy - s * len / 2;
    const bx = ax + c * len * draw;
    const by = ay + s * len * draw;
    g.lineStyle(9, col(AM.eye), 0.25 * fade);
    g.lineBetween(ax, ay, bx, by);
    g.lineStyle(4, col(AM.boneLit), 0.9 * fade);
    g.lineBetween(ax, ay, bx, by);
  }
}

/**
 * The bite: two rows of giant teeth spanning the arena from top to bottom across `width`,
 * closing on the middle. `k` 0 (wide open, at the edges) … 1 (shut at `midY`).
 */
export function drawBiteJaws(g: Phaser.GameObjects.Graphics, col: AmberColorFn, cx: number, top: number, bottom: number, midY: number, width: number, k: number, alpha: number): void {
  const e = k * k;
  const upper = top + (midY - top) * e;
  const lower = bottom - (bottom - midY) * e;
  const half = width / 2;
  const teeth = 7;
  const tw = width / teeth;
  const tl = Math.min(70, (bottom - top) * 0.12);
  // Bone of the jaws.
  for (const [edge, dir] of [[upper, 1], [lower, -1]] as Array<[number, number]>) {
    const root = dir > 0 ? top - 40 : bottom + 40;
    g.fillStyle(col(AM.boneDark), alpha);
    g.fillRect(cx - half - 6, Math.min(root, edge - dir * 6), width + 12, Math.abs(edge - root) + 6);
    g.fillStyle(col(AM.boneShade), alpha);
    g.fillRect(cx - half, Math.min(root, edge - dir * 2), width, Math.abs(edge - root) - 2);
    g.fillStyle(col(AM.bone), alpha);
    g.fillRect(cx - half + 8, Math.min(root, edge - dir * 2), width - 16, Math.abs(edge - root) * 0.5);
    for (let i = 0; i < teeth; i++) {
      const tx = cx - half + tw * (i + 0.5) + (dir > 0 ? 0 : tw * 0.5) - (dir > 0 ? 0 : tw * 0.25);
      const len = tl * (0.75 + 0.25 * Math.sin(i * 2.1 + (dir > 0 ? 0 : 1)));
      g.fillStyle(col(AM.boneDark), alpha);
      g.fillTriangle(tx - tw * 0.36, edge, tx + tw * 0.36, edge, tx, edge + dir * len);
      g.fillStyle(col(AM.boneLit), alpha);
      g.fillTriangle(tx - tw * 0.28, edge, tx + tw * 0.2, edge, tx - tw * 0.04, edge + dir * (len - 4));
    }
  }
}

/** A warning band: where something huge is about to land. */
export function drawWarnBand(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, w: number, h: number, k: number, t: number): void {
  const pulse = 0.5 + 0.5 * Math.sin(t * 14);
  g.fillStyle(col(AM.eye), (0.06 + 0.08 * k) * (0.7 + 0.3 * pulse));
  g.fillRect(x, y, w, h);
  g.lineStyle(2, col(AM.eye), 0.25 + 0.35 * k);
  g.strokeRect(x, y, w, h);
}

/** The roar: rings of sound rolling out. */
export function drawRoar(g: Phaser.GameObjects.Graphics, col: AmberColorFn, x: number, y: number, k: number, maxR: number): void {
  for (let i = 0; i < 4; i++) {
    const kk = (k * 1.6 - i * 0.2);
    if (kk <= 0 || kk >= 1) continue;
    g.lineStyle(10 * (1 - kk), col(AM.amberGlow), 0.45 * (1 - kk));
    g.strokeCircle(x, y, 40 + kk * maxR);
  }
}
