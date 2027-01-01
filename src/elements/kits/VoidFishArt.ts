import Phaser from 'phaser';
import type { FishKind } from '../../data/VoidSigils';
import { TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, shadeDark, shadeLight } from './ElementVisuals';
import type { ColorFn } from './ElementVisuals';

/**
 * Void's fish. Critter style: an orb body with round eyes, and the fins, tail, teeth or tentacles that say which
 * one it is. All of them are near-black with one accent of their own. `dark` is the form Return to Void gives them,
 * which keeps the size and the accent and not much else.
 */

type G = Phaser.GameObjects.Graphics;

const INK = 0x07030e, HIDE = 0x1c1030, SKIN = 0x34205a, BELLY = 0x5a3f86, BONE = 0xe6dcf4;

/** The one colour each fish has that the others do not. */
export const FISH_TINT: Record<FishKind, number> = {
  snapper: 0xff6a8a, barracuda: 0x5ad0ff, eel: 0xb4ff6a, puffer: 0xd0e04a, jelly: 0xd88aff, thrasher: 0xdfe6ff,
  piranha: 0xff4a4a, icefish: 0x9aeaff, nurse: 0xff9ac8, lionfish: 0xffa04a, whale: 0x5a7aff, porpoise: 0x6ae0d0, frog: 0x6ae08a,
};
/** Body radius, in the water and at its post. The hit circle too. */
export const FISH_R: Record<FishKind, number> = {
  snapper: 10, barracuda: 10, eel: 9, puffer: 11, jelly: 11, thrasher: 19,
  piranha: 7, icefish: 10, nurse: 14, lionfish: 11, whale: 24, porpoise: 13, frog: 11,
};

export interface FishPose {
  /** Where it is looking. */
  ang: number;
  t: number;
  alpha?: number;
  scale?: number;
  /** 0–1: winding up (the eel's charge, the puffer's breath, the frog's hunger). */
  charge?: number;
  /** 0–1: it just struck. */
  fire?: number;
  flash?: number;
  dark?: boolean;
  /** 0–1: how far under the goop it is. */
  under?: number;
  /** Icefish's shell of ice. */
  shell?: boolean;
  /** Its own offset in the bobbing, so a shoal does not move as one. */
  seed?: number;
}

/** A pen that draws in the fish's own space: +x is where it faces, scaled. */
class Pen {
  constructor(readonly g: G, readonly col: ColorFn, readonly x: number, readonly y: number, readonly f: number, readonly s: number, readonly a: number) {}
  px(dx: number): number { return this.x + dx * this.f * this.s; }
  py(dy: number): number { return this.y + dy * this.s; }
  poly(c: number, p: number[], alpha = 1): this {
    this.g.fillStyle(this.col(c), this.a * alpha);
    this.g.beginPath();
    this.g.moveTo(this.px(p[0]), this.py(p[1]));
    for (let i = 2; i < p.length; i += 2) this.g.lineTo(this.px(p[i]), this.py(p[i + 1]));
    this.g.closePath();
    this.g.fillPath();
    return this;
  }
  line(c: number, w: number, p: number[], alpha = 1): this {
    this.g.lineStyle(Math.max(0.8, w * this.s), this.col(c), this.a * alpha);
    this.g.beginPath();
    this.g.moveTo(this.px(p[0]), this.py(p[1]));
    for (let i = 2; i < p.length; i += 2) this.g.lineTo(this.px(p[i]), this.py(p[i + 1]));
    this.g.strokePath();
    return this;
  }
  dot(c: number, dx: number, dy: number, r: number, alpha = 1): this {
    this.g.fillStyle(this.col(c), this.a * alpha);
    this.g.fillCircle(this.px(dx), this.py(dy), r * this.s);
    return this;
  }
  oval(c: number, dx: number, dy: number, w: number, h: number, alpha = 1): this {
    this.g.fillStyle(this.col(c), this.a * alpha);
    this.g.fillEllipse(this.px(dx), this.py(dy), w * this.s, h * this.s);
    return this;
  }
  orb(c: number, dx: number, dy: number, r: number): this { drawCritterOrb(this.g, this.px(dx), this.py(dy), r * this.s, this.col(c), this.a); return this; }
  ball(c: number, dx: number, dy: number, r: number): this { drawCritterBall(this.g, this.px(dx), this.py(dy), r * this.s, this.col(c), this.a); return this; }
  eyes(dx: number, dy: number, r: number, ang: number, o: { glow?: number; squint?: number; brow?: number } = {}): this {
    drawCritterEyes(this.g, this.px(dx), this.py(dy), r * this.s, ang, this.a, { ...o, glow: o.glow === undefined ? undefined : this.col(o.glow), browColor: this.col(INK) });
    return this;
  }
  glint(dx: number, dy: number, r: number): this { drawCritterGlint(this.g, this.px(dx), this.py(dy), r * this.s, this.a); return this; }
  /** A row of teeth along a line, `n` of them, pointing by `h` (negative: up). */
  teeth(x0: number, x1: number, y: number, n: number, h: number, c = BONE): this {
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) this.poly(c, [x0 + i * w, y, x0 + (i + 1) * w, y, x0 + (i + 0.5) * w, y + h]);
    return this;
  }
}

/** One fish, centred on (x, y). */
export function drawFish(g: G, col: ColorFn, kind: FishKind, x: number, y: number, o: FishPose): void {
  const a = (o.alpha ?? 1) * (1 - 0.7 * (o.under ?? 0));
  if (a <= 0.01) return;
  const t = o.t + (o.seed ?? 0), f = Math.cos(o.ang) < -0.02 ? -1 : 1, c = FISH_TINT[kind], ch = o.charge ?? 0, fire = o.fire ?? 0;
  const p = new Pen(g, col, x, y + Math.sin(t * 2.2) * 1.6, f, o.scale ?? 1, a);
  // The tail beat, and a slower sway for anything loose.
  const w = Math.sin(t * 7) * 2.4, sw = Math.sin(t * 3);
  if (o.dark) drawDark(p, kind, c, o.ang, t, w, sw, ch, fire);
  else drawPlain(p, kind, c, o.ang, t, w, sw, ch, fire);
  const r = FISH_R[kind];
  if (o.shell) {
    g.lineStyle(2, col(0xdff8ff), 0.9 * a);
    g.fillStyle(col(0x9aeaff), 0.22 * a);
    const pts = Array.from({ length: 6 }, (_, i) => new Phaser.Math.Vector2(p.px(0) + Math.cos(i * TAU / 6 + 0.3) * (r + 7) * p.s, p.py(0) + Math.sin(i * TAU / 6 + 0.3) * (r + 7) * p.s));
    g.fillPoints(pts, true, true);
    g.strokePoints(pts, true, true);
  }
  if ((o.flash ?? 0) > 0) { g.fillStyle(0xffffff, 0.55 * o.flash! * a); g.fillCircle(p.px(0), p.py(0), r * p.s); }
}

function drawPlain(p: Pen, kind: FishKind, c: number, ang: number, t: number, w: number, sw: number, ch: number, fire: number): void {
  const lit = shadeLight(c, 0.45);
  switch (kind) {
    case 'snapper':
      // A round reef fish: forked tail, spiny back, an underbite.
      p.poly(HIDE, [-7, 0, -19, -8 + w, -15, w * 0.5, -19, 8 + w]).line(c, 1.2, [-19, -8 + w, -15, w * 0.5, -19, 8 + w], 0.9);
      p.poly(SKIN, [-7, -6, -3, -16 - sw, 1, -9, 4, -15 - sw, 6, -7]).line(c, 1, [-3, -16 - sw, -1, -8], 0.8).line(c, 1, [4, -15 - sw, 4, -8], 0.8);
      p.orb(SKIN, 0, 0, 10).oval(c, -3, 1, 5, 11, 0.35).poly(HIDE, [-1, 5, -7, 11 + w * 0.5, 3, 8]);
      p.line(INK, 1.4, [3, 5, 9, 4]).teeth(4, 8.6, 4.8, 2, -2.6);
      p.eyes(2, -1, 9.5, ang).glint(0, 0, 10);
      if (fire > 0) p.dot(lit, 12, 2, 3 * fire, 0.8);
      break;
    case 'barracuda': {
      // A long body: three orbs in a row behind a spear of a snout.
      p.poly(HIDE, [-18, 0, -27, -7 + w, -23, w * 0.5, -27, 7 + w]).line(c, 1.1, [-27, -7 + w, -23, w * 0.5, -27, 7 + w], 0.9);
      p.orb(HIDE, -15, w * 0.3, 5).orb(SKIN, -8, w * 0.15, 7).orb(SKIN, 0, 0, 8);
      p.poly(SKIN, [4, -5, 19 + fire * 3, -1, 5, 1]).poly(HIDE, [4, 1.5, 17, 2.4, 5, 6]).teeth(8, 17, -0.4, 4, 2.4);
      p.poly(HIDE, [-10, -6, -15, -14, -5, -7]).line(c, 1.3, [-20, 0, -8, -1, 4, -2], 0.8);
      for (let i = 0; i < 3; i++) p.dot(c, -14 + i * 5, 2, 1.1, 0.8);
      p.eyes(1, -1.5, 7.6, ang, { squint: 0.3 }).glint(0, 0, 8);
      if (fire > 0) p.dot(lit, 21, 0, 3 * fire);
      break;
    }
    case 'eel': {
      // Coiled up off the floor, the head swaying, a light climbing the spine as it charges.
      const at = (i: number): [number, number] => [-2 + Math.cos(i * 0.75 + t * 1.3) * (13 - i * 0.9) * 0.75, 12 - i * 2.6];
      for (let i = 0; i < 6; i++) { const [ex, ey] = at(i); p.orb(i % 2 ? HIDE : SKIN, ex, ey, 6 - i * 0.2); if (ch * 6 > i) p.dot(c, ex, ey, 2.4, 0.9); }
      p.poly(HIDE, [-4, -9, -9, -18 - sw, 2, -12]).orb(SKIN, 2, -7, 8.5);
      p.line(c, 1.3, [-6, -14, -2, -13, 3, -15], 0.9).line(INK, 1.3, [5, -4, 11, -5]);
      p.eyes(3, -8, 8, ang, { glow: ch > 0.05 ? c : undefined }).glint(2, -7, 8.5);
      if (ch > 0.05) p.dot(c, 11, -6, 2 + 5 * ch, 0.3).dot(lit, 11, -6, 1 + 2.4 * ch);
      if (fire > 0) p.dot(0xffffff, 12, -6, 5 * fire, 0.9);
      break;
    }
    case 'puffer': {
      // Swells as it breathes in; the spines stand up with it.
      const r = 8 + 4 * ch + 6 * fire, n = 12;
      p.poly(HIDE, [-r, 0, -r - 8, -5 + w, -r - 6, w * 0.4, -r - 8, 5 + w]);
      for (let i = 0; i < n; i++) {
        const q = i / n * TAU + 0.2, l = r + 2 + 5 * (ch * 0.6 + fire);
        p.poly(c, [Math.cos(q - 0.16) * r, Math.sin(q - 0.16) * r, Math.cos(q) * l, Math.sin(q) * l, Math.cos(q + 0.16) * r, Math.sin(q + 0.16) * r], 0.9);
      }
      p.orb(SKIN, 0, 0, r).oval(BELLY, 1, r * 0.45, r * 1.3, r * 0.8, 0.7);
      for (const [q, s] of [[2.4, 0.5], [3.4, 0.62], [4.3, 0.55]]) p.dot(c, Math.cos(q) * r * s, Math.sin(q) * r * s, 1.5, 0.75);
      p.poly(HIDE, [-1, 3, -5, 8 + w * 0.6, 3, 7]).dot(INK, r * 0.62, r * 0.32, 1.8 + fire);
      p.eyes(1, -1, r, ang).glint(0, 0, r);
      break;
    }
    case 'jelly': {
      // A bell that squeezes, with lights round its hem and ribbons under it.
      const k = 0.5 + 0.5 * Math.sin(t * 3.4), W = 12 + 2.4 * k;
      for (let i = -3; i <= 3; i++) {
        const n = 5, pts: number[] = [];
        for (let j = 0; j <= n; j++) pts.push(i * 3 + Math.sin(t * 3 + i + j * 0.9) * (1 + j * 0.7), 2 + j * (3.6 + k * 0.7));
        p.line(i % 2 ? c : BELLY, i % 2 ? 1.2 : 2, pts, 0.8);
      }
      p.orb(SKIN, 0, -2, 9);
      p.g.fillStyle(p.col(c), 0.3 * p.a); p.g.slice(p.px(0), p.py(0), W * p.s, Math.PI, TAU, false); p.g.fillPath();
      p.g.lineStyle(1.5, p.col(c), 0.9 * p.a); p.g.beginPath(); p.g.arc(p.px(0), p.py(0), W * p.s, Math.PI, TAU); p.g.strokePath();
      for (let i = 0; i < 5; i++) p.dot(lit, (i - 2) * W * 0.45, 0.6, 1.5 + ch, 0.45 + 0.55 * ch);
      p.eyes(0, -1, 9, ang).glint(0, -3, 9);
      if (fire > 0) for (let i = 0; i < 4; i++) { const q = i * 1.7 + t * 30; p.line(0xffffff, 1.3, [0, -2, Math.cos(q) * 9, Math.sin(q) * 8, Math.cos(q + 0.4) * 18, Math.sin(q + 0.4) * 16], fire); }
      break;
    }
    case 'thrasher': {
      // The great shark: a tall fin, a crescent tail, and a jaw that never shuts.
      const bite = fire > 0 ? 5 * fire : 1.4 + Math.abs(sw);
      p.poly(HIDE, [-15, 0, -34, -15 + w * 1.4, -27, w, -33, 12 + w * 1.4]).line(c, 1.4, [-34, -15 + w * 1.4, -27, w, -33, 12 + w * 1.4], 0.8);
      p.poly(HIDE, [-9, -13, -8, -32, 6, -15]).line(c, 1.4, [-8, -32, 6, -15], 0.8);
      p.orb(HIDE, -13, w * 0.2, 12).orb(SKIN, 0, 0, 18).oval(BELLY, 3, 10, 24, 12, 0.8);
      p.poly(SKIN, [8, -11, 28, -2, 12, 3]).poly(HIDE, [4, 11, -8, 24 + w, 10, 14]);
      p.poly(INK, [7, 3, 25, 0, 21, 5 + bite, 9, 10 + bite]).teeth(9, 24, 1, 6, 4).teeth(10, 21, 9.4 + bite * 0.8, 4, -3.6);
      for (let i = 0; i < 3; i++) p.line(c, 1.3, [-3 - i * 4, -3, -5 - i * 4, 4], 0.7);
      p.eyes(3, -5, 13, ang, { squint: 0.25, brow: 1 }).glint(-2, -1, 18);
      break;
    }
    case 'piranha': {
      const j = 1 + 1.8 * (fire || Math.max(0, Math.sin(t * 11)) * 0.6);
      p.poly(HIDE, [-5, 0, -13, -6 + w, -10, 0, -13, 6 + w]).poly(HIDE, [-3, -5, -4, -11, 3, -6]);
      p.orb(SKIN, 0, 0, 7).oval(c, 0, 3.4, 9, 6, 0.75);
      p.poly(INK, [2, 1, 8, 0.4, 7.5, 3 + j, 2, 4 + j]).teeth(2.4, 8, 0.8, 3, 2.4).teeth(2.6, 7.4, 4 + j * 0.8, 3, -2.2);
      p.eyes(0.6, -2, 6.4, ang, { brow: 0.8 }).glint(-1, 0, 7);
      break;
    }
    case 'icefish': {
      // Glassy: ribs of light showing through, icicle fins.
      p.poly(0x8ad8f4, [-7, 0, -17, -8 + w, -12, w * 0.4, -18, 7 + w], 0.75);
      for (const [q, h] of [[-5, 13], [0, 17], [5, 12]]) p.poly(c, [q - 2, -7, q, -h - ch * 2, q + 2, -7], 0.85);
      p.orb(0x2c4a72, 0, 0, 10);
      for (let i = 0; i < 3; i++) p.line(lit, 1, [-5 + i * 2.6, -4, -6 + i * 2.6, 5], 0.6);
      p.poly(c, [-1, 6, -4, 13, 3, 8], 0.75).line(INK, 1.2, [4, 4.6, 9, 4]);
      p.eyes(2, -1, 9.5, ang).glint(0, 0, 10);
      if (ch > 0.4) p.dot(0xffffff, 12, 2, 3 * ch, 0.55);
      break;
    }
    case 'nurse': {
      // Broad and sleepy: whiskers, round fins, a pink heart of light in its chest.
      const k = 0.5 + 0.5 * Math.sin(t * 2.6);
      p.poly(HIDE, [-11, 0, -29, -11 + w, -23, 0, -28, 5 + w]).poly(HIDE, [-8, -9, -9, -20, 3, -11]);
      p.orb(HIDE, -10, w * 0.2, 9).orb(SKIN, 0, 0, 13).oval(BELLY, 2, 7, 18, 9, 0.8);
      p.oval(HIDE, -2, 13 + sw, 12, 6).oval(HIDE, 6, 12 - sw, 9, 5);
      p.dot(c, -3, 4, 5 + 2 * k + 3 * fire, 0.22).dot(c, -4.4, 3.2, 2).dot(c, -1.6, 3.2, 2).poly(c, [-6.3, 3.8, 0.3, 3.8, -3, 7.6]);
      p.line(BELLY, 1.4, [11, 3, 15, 8 + sw]).line(BELLY, 1.4, [9, 5, 11, 11 + sw]).line(INK, 1.3, [5, 5, 8, 6.4, 11, 5]);
      p.eyes(3, -2, 11, ang, { squint: 0.55 }).glint(0, 0, 13);
      break;
    }
    case 'lionfish': {
      // Striped, with a fan of long poisoned quills.
      for (let i = 0; i < 7; i++) {
        const q = -2.75 + i * 0.36, l = 19 + (i % 2) * 4 + sw;
        p.line(i % 2 ? c : BONE, 1.6, [Math.cos(q) * 7, Math.sin(q) * 7, Math.cos(q) * l, Math.sin(q) * l], 0.9).dot(c, Math.cos(q) * l, Math.sin(q) * l, 1.7 + ch);
      }
      p.poly(HIDE, [-7, 1, -18, -4 + w, -15, 2, -18, 9 + w]);
      for (const q of [0.4, 0.9, 1.5]) p.line(c, 1.4, [Math.cos(q) * 7, Math.sin(q) * 7, -2 + Math.cos(q) * 13, Math.sin(q) * 17 + sw], 0.8);
      p.orb(SKIN, 0, 0, 10);
      for (let i = 0; i < 3; i++) p.oval(i % 2 ? BONE : c, -6 + i * 3.6, 0, 2, 13 - i, 0.55);
      p.line(INK, 1.3, [5, 5, 9, 4]).eyes(2, -1, 9.5, ang).glint(0, 0, 10);
      break;
    }
    case 'porpoise': {
      const hop = fire * 5;
      p.poly(HIDE, [-11, -hop, -26, -7 + w - hop, -21, -hop, -26, 7 + w - hop]).poly(HIDE, [-6, -9 - hop, -10, -19 - hop, 4, -11 - hop]);
      p.orb(HIDE, -9, w * 0.2 - hop, 8).orb(SKIN, 0, -hop, 12).oval(shadeLight(BELLY, 0.3), 3, 5 - hop, 16, 9, 0.85);
      p.poly(SKIN, [8, -2 - hop, 19, 2 - hop, 9, 6 - hop]).line(INK, 1.2, [9, 3 - hop, 18, 2.4 - hop]);
      p.poly(HIDE, [-2, 7 - hop, -8, 16 + sw - hop, 4, 10 - hop]).line(c, 1.5, [-9, -5 - hop, 0, -10 - hop, 7, -7 - hop], 0.8);
      p.eyes(2, -1 - hop, 11, ang).glint(0, -hop, 12);
      for (let i = 0; i < 2; i++) { const k = (t * 0.9 + i * 0.5) % 1; p.g.lineStyle(1.4, p.col(c), (1 - k) * (0.3 + ch * 0.6) * p.a); p.g.strokeCircle(p.px(16), p.py(1), (4 + 12 * k) * p.s); }
      break;
    }
    case 'frog': {
      // The odd one out: haunches, a pale throat, and a tongue for shots.
      const puff = 2 * ch + sw * 0.6;
      p.ball(HIDE, -9, 9, 5).ball(HIDE, 8, 9, 5).oval(HIDE, -10, 6, 10, 11).oval(HIDE, 9, 6, 9, 10);
      p.orb(SKIN, 0, 1, 11).oval(shadeLight(BELLY, 0.35), 0, 7, 15 + puff, 8 + puff, 0.9);
      p.ball(SKIN, -5, -8, 5).ball(SKIN, 5, -8, 5);
      for (const [dx, dy] of [[-6, 0], [-2, -4], [5, 2]]) p.dot(c, dx, dy, 1.4, 0.8);
      p.line(INK, 1.5, [-8, 3.6, -3, 5.4, 3, 5.4, 8, 3.6]);
      if (fire > 0) p.oval(INK, 0, 5, 13, 7 * fire).dot(0xff6a9a, 0, 6, 3 * fire);
      p.eyes(0, -6.5, 13, ang).glint(0, 1, 11);
      break;
    }
    case 'whale': {
      const k = (t * 0.6) % 1;
      p.poly(HIDE, [-22, 0, -44, -15 + w * 1.5, -36, w, -43, 11 + w * 1.5]).line(c, 1.5, [-44, -15 + w * 1.5, -36, w, -43, 11 + w * 1.5], 0.7);
      p.orb(HIDE, -19, w * 0.2, 15).orb(SKIN, 0, 0, 24).oval(BELLY, 5, 12, 34, 18, 0.85);
      for (let i = 0; i < 5; i++) p.line(HIDE, 1.4, [-8 + i * 6, 8, -9 + i * 6, 19 - Math.abs(i - 2)], 0.8);
      p.poly(HIDE, [-6, 14, -18, 31 + sw * 2, 6, 20]).line(INK, 1.8, [6, 7, 15, 9, 23, 5]);
      for (let i = 0; i < 5; i++) p.dot(c, -14 + i * 5, -11 - Math.sin(i * 0.9) * 5, 1.7, 0.8);
      p.eyes(6, -2, 15, ang).glint(-2, -2, 24);
      // The spout, higher as it is about to go.
      for (let i = 0; i < 5; i++) { const q = (k + i / 5) % 1; p.dot(i % 2 ? c : lit, -3 + (i - 2) * 4 * q, -25 - 15 * q * (0.6 + ch), 2.2 * (1 - q * 0.5), 1 - q); }
      if (fire > 0) p.oval(INK, 17, 9, 14, 9 * fire).dot(c, 20, 9, 5 * fire, 0.8);
      break;
    }
  }
}

/** Rags and drips off the back of a corrupted fish. */
function rot(p: Pen, r: number, t: number, n = 5): void {
  for (let i = 0; i < n; i++) {
    const y = (i / (n - 1) - 0.5) * r * 1.5, l = r * (1.5 + 0.35 * Math.sin(i * 2.1)), pts = [-r * 0.5, y];
    for (let j = 1; j <= 4; j++) pts.push(-r * 0.5 - l * j / 4, y * (1 + j * 0.12) + Math.sin(t * 5 + i + j) * j * 0.9);
    p.line(i % 2 ? INK : HIDE, r * 0.24, pts);
  }
  for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i / 3) % 1; p.dot(INK, (i - 1) * r * 0.5, r * (0.7 + k), r * 0.14 * (1 - k * 0.6), 1 - k); }
}

/** A gaping mouth with teeth all the way round. */
function maw(p: Pen, dx: number, dy: number, w: number, h: number, n: number, c: number): void {
  p.oval(INK, dx, dy, w, h).oval(c, dx, dy, w * 0.5, h * 0.4, 0.55);
  for (let i = 0; i < n; i++) {
    const q = i / n * TAU, x0 = dx + Math.cos(q) * w * 0.5, y0 = dy + Math.sin(q) * h * 0.5;
    p.poly(BONE, [x0 - Math.sin(q) * w * 0.1, y0 + Math.cos(q) * h * 0.1, x0 + Math.sin(q) * w * 0.1, y0 - Math.cos(q) * h * 0.1, dx + Math.cos(q) * w * 0.24, dy + Math.sin(q) * h * 0.24]);
  }
}

const spot = (p: Pen, c: number, list: Array<[number, number, number]>, t: number): void => {
  list.forEach(([x, y, r], i) => { const b = Math.sin(t * 1.7 + i * 2) > -0.93 ? 1 : 0.15; p.dot(c, x, y, r * 1.8, 0.3 * b).dot(c, x, y, r, b).dot(0xffffff, x, y, r * 0.4, b); });
};

function drawDark(p: Pen, kind: FishKind, c: number, ang: number, t: number, w: number, sw: number, ch: number, fire: number): void {
  const blk = shadeDark(HIDE, 0.45), r = FISH_R[kind], hot = shadeLight(c, 0.2);
  p.dot(c, 0, 0, r * 1.7, 0.09 + 0.05 * Math.sin(t * 4));
  switch (kind) {
    case 'snapper':
      // Two heads on one body, each looking its own way.
      rot(p, r, t);
      p.orb(blk, -2, 1, 9);
      for (const [q, dy] of [[-1, -8], [1, 7]]) { const n = Math.sin(t * 4 + q) * 2; p.line(blk, 6, [-1, 1, 6, dy * 0.5, 10, dy + n]); p.orb(HIDE, 11, dy + n, 6); maw(p, 15, dy + n + 1, 6, 6 + 2 * Math.abs(sw), 6, c); spot(p, hot, [[10, dy + n - 2.4, 1.6]], t + q); }
      break;
    case 'barracuda':
      // Blades, with a slit of light.
      for (const [q, l] of [[-1, 15], [1, 13]]) p.poly(blk, [-16, q * 2, 2, q * 5, -10, q * l + w * 0.4]).line(c, 1.2, [2, q * 5, -10, q * l + w * 0.4]);
      p.poly(INK, [-30, w * 1.6, -8, -6, 8, -4, 32, 0, 8, 4, -8, 6]).line(c, 1.5, [-24, w, -6, 0, 30, 0]).teeth(8, 28, -1.4, 7, -3.4).teeth(8, 28, 1.4, 7, 3.4);
      spot(p, hot, [[3, -1.4, 2], [-3, 1.6, 1.5]], t);
      break;
    case 'eel':
      // Broken into pieces that no longer touch, a rift between each.
      for (let i = 6; i >= 0; i--) { const ex = -i * 6.4 + 6, ey = Math.sin(t * 4 + i * 0.9) * (3 + i * 0.7); p.dot(c, ex, ey, 7 - i * 0.55, 0.35).orb(i % 2 ? INK : blk, ex, ey, 6 - i * 0.55); if (i) p.line(c, 1.2, [ex + 2, ey - 4, ex + 4, ey, ex + 2.4, ey + 4]); }
      p.poly(INK, [6, -6, 20, -8, 10, 0, 20, 8, 6, 6]).teeth(9, 17, -4.4, 3, 3).teeth(9, 17, 4.4, 3, -3);
      spot(p, hot, [[7, -2.6, 1.8], [7, 2.6, 1.8], [3, 0, 1.3]], t);
      break;
    case 'puffer': {
      // A bloated mine of boils.
      const R = 11 + 1.5 * Math.sin(t * 4);
      for (let i = 0; i < 14; i++) { const q = i / 14 * TAU + sw * 0.05, l = R + 7 + (i % 3) * 3; p.poly(INK, [Math.cos(q - 0.17) * R, Math.sin(q - 0.17) * R, Math.cos(q) * l, Math.sin(q) * l, Math.cos(q + 0.17) * R, Math.sin(q + 0.17) * R]); }
      p.orb(blk, 0, 0, R);
      for (let i = 0; i < 6; i++) { const q = i * 1.9, k = 0.5 + 0.5 * Math.sin(t * 5 + i * 2); p.dot(c, Math.cos(q) * R * 0.62, Math.sin(q) * R * 0.62, 1.8 + 1.6 * k, 0.85); }
      maw(p, 4, 2, 9, 7, 8, c); spot(p, 0xffffff, [[-1, -5, 1.5], [5, -5, 1.2], [-6, -1, 1.1]], t);
      break;
    }
    case 'jelly':
      // A hollow dome with one eye in it, dragging live wires.
      for (let i = -4; i <= 4; i++) { const pts: number[] = []; for (let j = 0; j <= 5; j++) pts.push(i * 3 + (j % 2 ? 3 : -3) * Math.sin(t * 9 + i * 2 + j), 2 + j * 5); p.line(i % 2 ? INK : c, i % 2 ? 2.4 : 1.3, pts, 0.95); }
      p.g.fillStyle(p.col(INK), p.a); p.g.slice(p.px(0), p.py(2), 16 * p.s, Math.PI, TAU, false); p.g.fillPath();
      p.poly(INK, [-16, 1, -12, 7, -8, 1, -4, 7, 0, 1, 4, 7, 8, 1, 12, 7, 16, 1]).g.lineStyle(1.6, p.col(c), 0.9 * p.a);
      p.g.beginPath(); p.g.arc(p.px(0), p.py(2), 16 * p.s, Math.PI, TAU); p.g.strokePath();
      p.dot(c, 0, -4, 7, 0.4).dot(0xffffff, 0, -4, 4.6).dot(c, Math.cos(ang) * 1.6 * p.f, -4 + Math.sin(ang) * 1.4, 2.8).dot(INK, Math.cos(ang) * 2 * p.f, -4 + Math.sin(ang) * 1.8, 1.4);
      break;
    case 'thrasher': {
      // Nearly all jaw, and scarred down to the light inside.
      const j = 6 + 5 * Math.abs(Math.sin(t * 8));
      rot(p, r, t, 7);
      p.poly(INK, [-9, -14, -16, -38, -2, -22, 2, -36, 9, -14]).line(c, 1.5, [-16, -38, -2, -22, 2, -36], 0.9);
      p.orb(blk, 0, 0, 19).poly(INK, [2, -7, 34, -8 - j * 0.4, 20, 1]).poly(INK, [1, 5, 30, 8 + j, 14, 15 + j * 0.5]);
      p.poly(c, [4, -2, 22, 0, 6, 5], 0.4).teeth(8, 32, -4 - j * 0.2, 7, 7).teeth(8, 27, 8 + j * 0.7, 6, -7);
      for (let i = 0; i < 3; i++) p.line(c, 2, [-14 + i * 5, -8, -10 + i * 4, 0, -14 + i * 5, 7], 0.9);
      spot(p, 0xff4a5a, [[5, -10, 2.4], [-1, -12, 1.7], [10, -11, 1.5]], t);
      break;
    }
    case 'piranha': {
      // Bone, and a jaw on a hinge.
      const j = 2.5 * Math.abs(Math.sin(t * 13));
      for (let i = 0; i < 3; i++) p.line(BONE, 1.3, [-4 - i * 3, -4 + i, -5 - i * 3, 4 - i]); p.line(BONE, 1.3, [-2, 0, -13, w]).poly(BONE, [-11, w, -16, -5 + w, -14, w, -16, 5 + w]);
      p.dot(INK, 0, 0, 7.2).dot(BONE, 0, -1, 6).poly(BONE, [1, 3 + j, 9, 1.6 + j, 8, 5 + j, 1, 6 + j]).teeth(2, 9, 1.4, 4, 2.6).teeth(2, 8.6, 3 + j, 4, -2.4);
      p.dot(INK, 1.6, -2.2, 2.6).dot(c, 1.6, -2.2, 1.5);
      break;
    }
    case 'icefish':
      // A wraith in a cloak of icicles.
      for (let i = 0; i < 7; i++) p.poly(i % 2 ? 0x2a5a80 : 0x9adcf4, [-13 + i * 3.6, -1, -9.4 + i * 3.6, -1, -15 + i * 3.6 + sw * 2, 13 + (i % 3) * 5], 0.85);
      p.poly(INK, [-13, 4, -9, -10, 1, -18, 10, -9, 12, 4]).line(c, 1.6, [-13, 4, -9, -10, 1, -18, 10, -9, 12, 4]);
      p.dot(0x0c1a2c, 2, -3, 7).eyes(2, -3, 9, ang, { glow: c, squint: 0.3 });
      for (let i = 0; i < 3; i++) { const q = t * 1.6 + i * TAU / 3; p.poly(0xdff8ff, [Math.cos(q) * 19 - 2, Math.sin(q) * 9, Math.cos(q) * 19, Math.sin(q) * 9 - 5, Math.cos(q) * 19 + 2, Math.sin(q) * 9, Math.cos(q) * 19, Math.sin(q) * 9 + 4], 0.9); }
      break;
    case 'nurse': {
      // A ring of a mouth, and a line out to everything it feeds.
      const k = 0.5 + 0.5 * Math.sin(t * 3);
      rot(p, r, t, 6);
      p.orb(blk, -3, 0, 14).orb(HIDE, 6, 1, 9); maw(p, 11, 1, 15, 17, 12, c);
      for (let i = 0; i < 4; i++) p.dot(c, -13 + i * 4, -6 + (i % 2) * 9, 2 + k * 1.4, 0.8);
      p.g.lineStyle(1.6, p.col(c), 0.5 * k * p.a); p.g.strokeCircle(p.px(0), p.py(0), (18 + 8 * k) * p.s);
      spot(p, hot, [[0, -9, 1.7], [5, -9, 1.4]], t);
      break;
    }
    case 'lionfish':
      // Every quill a stinger, all of them bending your way.
      for (let i = 0; i < 13; i++) { const q = i / 13 * TAU + Math.sin(t * 2 + i) * 0.06, l = 22 + (i % 3) * 5; p.line(INK, 3, [Math.cos(q) * 6, Math.sin(q) * 6, Math.cos(q + 0.12) * l * 0.6, Math.sin(q + 0.12) * l * 0.6, Math.cos(q + 0.3) * l, Math.sin(q + 0.3) * l]).dot(c, Math.cos(q + 0.3) * l, Math.sin(q + 0.3) * l, 2.1); }
      p.orb(blk, 0, 0, 9); maw(p, 2, 1, 10, 9, 8, c); spot(p, hot, [[-4, -5, 1.5], [1, -7, 1.6], [6, -5, 1.4]], t);
      break;
    case 'porpoise':
      // Ribs round a hollow, still swimming.
      rot(p, r, t);
      p.poly(blk, [-14, 0, -4, -13, 10, -9, 25, 0, 10, 8, -4, 12]).oval(c, -1, 0, 16, 14, 0.35);
      for (let i = 0; i < 4; i++) p.line(BONE, 1.6, [-8 + i * 4.4, -10, -10 + i * 4.4, 0, -8 + i * 4.4, 9]);
      p.teeth(12, 23, 0.6, 5, 3.4).poly(INK, [-6, -11, -14, -24, 3, -13]); p.dot(INK, 9, -4, 3.4); spot(p, hot, [[9, -4, 1.7]], t);
      break;
    case 'frog': {
      // A mouth that grew legs.
      const j = 1 + 0.25 * Math.sin(t * 5) + 0.4 * fire;
      for (const q of [-1, 1]) p.line(blk, 5, [q * 8, 4, q * 17, -3 + sw, q * 15, 13]).ball(INK, q * 15, 13, 4);
      p.orb(blk, 0, 0, 13); maw(p, 0, 3, 22, 15 * j, 14, c); p.poly(0xb03a6a, [-3, 6, 3, 6, 5 + sw * 2, 19, 0, 23 + sw * 2, -2, 15]);
      spot(p, hot, [[-8, -10, 2.4], [8, -10, 2.4], [-3, -12, 1.4], [3, -12, 1.4]], t);
      break;
    }
    case 'whale':
      // Leviathan.
      for (let i = 0; i < 6; i++) { const y = -14 + i * 6, pts = [-14, y]; for (let j = 1; j <= 5; j++) pts.push(-14 - j * 8, y * (1 + j * 0.2) + Math.sin(t * 2.6 + i * 1.3 + j * 0.8) * j * 2.2); p.line(i % 2 ? INK : blk, 6 - i % 2, pts); }
      p.poly(INK, [-15, -18, -12, -38, -3, -24, 3, -41, 9, -24, 17, -33, 17, -14]).line(c, 1.6, [-12, -38, -3, -24, 3, -41, 9, -24, 17, -33], 0.8);
      p.orb(blk, 0, 0, 26); maw(p, 13, 7, 27, 24 + 4 * sw, 16, c);
      for (let i = 0; i < 4; i++) p.line(c, 1.8, [-20 + i * 5, 4, -17 + i * 5, 11, -20 + i * 5, 18], 0.7);
      spot(p, hot, [[2, -13, 3.2], [-6, -15, 2.2], [9, -16, 2.2], [-12, -8, 1.8], [15, -11, 1.6]], t);
      break;
  }
  if (ch > 0.9 && kind !== 'whale') p.dot(c, r, 0, 2, 0.5);
}

/** Bubble, bolt, ice or wave: what a fish spits. */
export function drawFishShot(g: G, col: ColorFn, kind: FishKind, x: number, y: number, ang: number, t: number): void {
  const c = col(FISH_TINT[kind]), ca = Math.cos(ang), sa = Math.sin(ang);
  if (kind === 'barracuda') {
    g.lineStyle(4, col(INK), 0.9); g.lineBetween(x - ca * 13, y - sa * 13, x, y);
    g.lineStyle(2, c, 1); g.lineBetween(x - ca * 9, y - sa * 9, x, y);
    return;
  }
  if (kind === 'icefish') {
    for (let i = 0; i < 3; i++) { const q = t * 5 + i * Math.PI / 3; g.lineStyle(1.8, i ? c : 0xffffff, 0.95); g.lineBetween(x - Math.cos(q) * 7, y - Math.sin(q) * 7, x + Math.cos(q) * 7, y + Math.sin(q) * 7); }
    return;
  }
  const r = kind === 'whale' ? 9 : 5;
  for (let i = 1; i <= 3; i++) { g.fillStyle(col(INK), 0.5 - i * 0.12); g.fillCircle(x - ca * i * r, y - sa * i * r, r * (1 - i * 0.2)); }
  g.fillStyle(col(INK), 1); g.fillCircle(x, y, r);
  g.lineStyle(1.6, c, 1); g.strokeCircle(x, y, r);
  g.fillStyle(0xffffff, 0.8); g.fillCircle(x - r * 0.35, y - r * 0.4, r * 0.24);
}

/** A poison barb lying in wait. */
export function drawBarb(g: G, col: ColorFn, x: number, y: number, t: number, a: number): void {
  const c = col(FISH_TINT.lionfish), n = 6, k = 0.5 + 0.5 * Math.sin(t * 4 + x);
  g.fillStyle(c, (0.1 + 0.08 * k) * a); g.fillCircle(x, y, 13);
  for (let i = 0; i < n; i++) { const q = i / n * TAU + 0.3; g.lineStyle(2.2, col(INK), a); g.lineBetween(x, y, x + Math.cos(q) * 9, y + Math.sin(q) * 9); g.fillStyle(c, a); g.fillCircle(x + Math.cos(q) * 9, y + Math.sin(q) * 9, 1.5); }
  g.fillStyle(col(SKIN), a); g.fillCircle(x, y, 4); g.fillStyle(c, a); g.fillCircle(x, y, 1.6 + 0.6 * k);
}

/** The post under a fish on guard: a rune of goop, brighter when it has just worked. */
export function drawPost(g: G, col: ColorFn, kind: FishKind, x: number, y: number, t: number, a: number, fire: number): void {
  const r = FISH_R[kind] + 5, c = col(FISH_TINT[kind]);
  g.fillStyle(col(INK), 0.55 * a); g.fillEllipse(x, y + FISH_R[kind] * 0.9 + 4, r * 2.3, r * 0.8);
  g.lineStyle(1.3, c, (0.35 + 0.5 * fire) * a); g.strokeEllipse(x, y + FISH_R[kind] * 0.9 + 4, r * 2.1 + Math.sin(t * 2) * 2, r * 0.68);
}
