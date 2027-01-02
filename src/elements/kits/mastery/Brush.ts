import Phaser from 'phaser';
import type { ColorFn } from '../ElementVisuals';

type Gfx = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;

/** What a mastered character looks like: it replaces everything the element's ordinary rig paints. */
export interface MasterLook {
  /** Ball hands: glow, shell, core. Left out, the element paints its own. */
  hands?: readonly [number, number, number];
  /** Eye white and pupil. Left out with `ownEyes`. */
  eye?: number;
  pupil?: number;
  /** The look paints its own eyes (sockets, slits, a visor), so the rig's two are not shown. */
  ownEyes?: boolean;
  /** Under the body: wings, capes, tails. */
  under?(b: Brush): void;
  /** Over the sprite, under the eyes. It must cover the sprite, a disc of radius 22. */
  body(b: Brush): void;
  /** Over the eyes: brows, masks, horns. */
  over?(b: Brush): void;
}

/** Deterministic 0…1 noise, so a jagged edge keeps its shape from frame to frame. */
export const grain = (seed: number, i: number): number => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };

/**
 * A pen for drawing characters. Every coordinate is relative to the fighter's centre (y down, body radius 22); `push`
 * moves, turns and scales what follows until `pop`. The last arguments of most strokes are `s` (-1 mirrors it to the
 * left side) and the opacity.
 */
export class Brush {
  /** Where the face has slid to: it follows the aim exactly as the rig's own eyes do. */
  fx = 0; fy = 0;
  /** -1 or 1: the side it faces. */
  side: 1 | -1 = 1;
  private c = 1; private n = 0; private ox = 0; private oy = 0; private z = 1;
  private stack: number[][] = [];

  constructor(
    readonly g: Gfx, private tint: ColorFn, x: number, y: number, readonly alpha: number,
    /** Seconds since the rig was made. */ readonly t: number,
    /** The aim, in radians. */ readonly look: number,
    /** Whatever the element turns up as it goes: pain, speed, dose, doom. 0…1. */ readonly k: number,
    /** The element's own changing colour (an open book, the paint on the brush), or 0. */ readonly accent: number,
  ) {
    this.ox = x; this.oy = y;
    this.fx = Math.cos(look) * 2.4; this.fy = Math.sin(look) * 2 + Math.sin(t * 2.6) * 1.1;
    this.side = Math.cos(look) < 0 ? -1 : 1;
  }

  push(x: number, y: number, rot = 0, scale = 1): this {
    this.stack.push([this.c, this.n, this.ox, this.oy, this.z]);
    const p = this.at(x, y), c = Math.cos(rot), n = Math.sin(rot);
    [this.c, this.n, this.ox, this.oy, this.z] = [this.c * c - this.n * n, this.n * c + this.c * n, p.x, p.y, this.z * scale];
    return this;
  }
  pop(): this { [this.c, this.n, this.ox, this.oy, this.z] = this.stack.pop()!; return this; }
  /** Draw with the face: everything inside follows the aim. */
  face(draw: () => void): void { this.push(this.fx, this.fy); draw(); this.pop(); }
  both(draw: (s: 1 | -1) => void): this { draw(-1); draw(1); return this; }
  wave(speed: number, phase = 0): number { return Math.sin(this.t * speed + phase); }

  private at(x: number, y: number): Phaser.Math.Vector2 { return new Phaser.Math.Vector2(this.ox + (x * this.c - y * this.n) * this.z, this.oy + (x * this.n + y * this.c) * this.z); }
  private fill(c: number, al: number): void { this.g.fillStyle(this.tint(c), al * this.alpha); }
  private pts(p: readonly number[], s: number): Phaser.Math.Vector2[] { const out = []; for (let i = 0; i < p.length; i += 2) out.push(this.at(p[i] * s, p[i + 1])); return out; }

  /** A filled polygon: x, y, x, y… */
  poly(c: number, p: readonly number[], s = 1, al = 1): this { this.fill(c, al); this.g.fillPoints(this.pts(p, s), true, true); return this; }
  line(c: number, w: number, p: readonly number[], s = 1, al = 1, close = false): this { this.g.lineStyle(w * this.z, this.tint(c), al * this.alpha); this.g.strokePoints(this.pts(p, s), close, close); return this; }
  dot(c: number, x: number, y: number, r: number, al = 1): this { const p = this.at(x, y); this.fill(c, al); this.g.fillCircle(p.x, p.y, r * this.z); return this; }
  ell(c: number, x: number, y: number, w: number, h: number, al = 1): this {
    const p = this.at(x, y);
    if (Math.abs(this.n) < 0.01) { this.fill(c, al); this.g.fillEllipse(p.x, p.y, w * this.z, h * this.z); return this; }
    return this.poly(c, Array.from({ length: 40 }, (_, i) => (i % 2 ? y + Math.sin(((i - 1) / 40) * TAU) * h / 2 : x + Math.cos((i / 40) * TAU) * w / 2)), 1, al);
  }
  arc(c: number, w: number, x: number, y: number, rx: number, ry: number, from: number, to: number, al = 1): this {
    const n = Math.max(6, Math.ceil(Math.abs(to - from) * 5)), p: number[] = [];
    for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n; p.push(x + Math.cos(a) * rx, y + Math.sin(a) * ry); }
    return this.line(c, w, p, 1, al);
  }
  /** A shaded ball: dark rim to light heart, with a rim light on the upper left. */
  orb(c: readonly [number, number, number, number], r = 22.6, x = 0, y = 0): this {
    this.dot(c[0], x, y, r).dot(c[1], x - r * 0.03, y - r * 0.04, r * 0.88).dot(c[2], x, y + r * 0.08, r * 0.68).ell(c[3], x, y + r * 0.3, r * 0.86, r * 0.52, 0.8);
    return this.arc(c[3], 1.6, x, y, r * 0.86, r * 0.86, Math.PI * 1.1, Math.PI * 1.55, 0.6);
  }
  /** A lumpy disc of `n` corners, `rough` 0…1 uneven. */
  blob(c: number, x: number, y: number, rx: number, ry: number, n: number, rough: number, seed = 1, al = 1): this {
    const p: number[] = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, d = 1 - rough * grain(seed, i); p.push(x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d); }
    return this.poly(c, p, 1, al);
  }
  /** A curved shape grown from a root: `wide(u)` is its half width along the way. */
  private grow(c: number, x: number, y: number, ang: number, len: number, bend: number, s: number, al: number, wide: (u: number) => number): this {
    const l: number[] = [], r: number[] = [], n = 9;
    let px = x, py = y;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = ang + bend * u, w = wide(u);
      l.push(px - Math.sin(a) * w, py + Math.cos(a) * w); r.unshift(px + Math.sin(a) * w, py - Math.cos(a) * w);
      px += Math.cos(a) * len / n; py += Math.sin(a) * len / n;
    }
    return this.poly(c, [...l, ...r], s, al);
  }
  /** A tapering spike: horn, tentacle, claw, root. `bend` is how far it turns on the way, in radians. */
  horn(c: number, x: number, y: number, ang: number, len: number, w: number, bend = 0, s = 1, al = 1): this { return this.grow(c, x, y, ang, len, bend, s, al, (u) => w * (1 - u) ** 0.85); }
  /** Where a `horn` or `leaf` with these numbers ends, and which way it points there. */
  tip(x: number, y: number, ang: number, len: number, bend = 0): [number, number, number] {
    for (let i = 0; i < 9; i++) { const a = ang + bend * i / 9; x += Math.cos(a) * len / 9; y += Math.sin(a) * len / 9; }
    return [x, y, ang + bend];
  }
  /** Pointed at both ends with a belly: feather, flame, petal, leaf. */
  leaf(c: number, x: number, y: number, ang: number, len: number, w: number, bend = 0, s = 1, al = 1): this { return this.grow(c, x, y, ang, len, bend, s, al, (u) => w * Math.sin(Math.PI * Math.min(1, 0.14 + u * 0.86) ** 0.75)); }
  /** A cut gem growing out of `x`,`y`: one dark face, one lit, a bright edge. */
  shard(c: readonly [number, number, number], x: number, y: number, ang: number, len: number, w: number, s = 1, al = 1): this {
    const q = (f: number, o: number): [number, number] => [x + Math.cos(ang) * f - Math.sin(ang) * o, y + Math.sin(ang) * f + Math.cos(ang) * o];
    this.poly(c[0], [...q(0, w * 0.7), ...q(len * 0.72, w), ...q(len, 0), ...q(len * 0.72, -w), ...q(0, -w * 0.7)], s, al);
    this.poly(c[1], [...q(0, -w * 0.1), ...q(len * 0.66, -w * 0.15), ...q(len, 0), ...q(len * 0.72, -w), ...q(0, -w * 0.7)], s, al);
    return this.line(c[2], 1, [...q(0, -w * 0.1), ...q(len * 0.66, -w * 0.15), ...q(len, 0)], s, al * 0.9);
  }
  /** Lightning from one point to another, re-rolled about twelve times a second. */
  bolt(c: number, w: number, x0: number, y0: number, x1: number, y1: number, seed = 0, jag = 5, al = 1): this {
    const f = seed * 7 + Math.floor(this.t * 12), p = [x0, y0], dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1;
    for (let i = 1; i < 5; i++) { const o = (grain(f, i) - 0.5) * 2 * jag; p.push(x0 + dx * i / 5 - (dy / d) * o, y0 + dy * i / 5 + (dx / d) * o); }
    p.push(x1, y1);
    return this.line(c, w * 2.4, p, 1, al * 0.35).line(c, w, p, 1, al).line(0xffffff, w * 0.45, p, 1, al);
  }
  /** A row of `n` teeth from x0 to x1, `h` long (negative points up). `bow` sags the gum line. */
  teeth(c: number, x0: number, x1: number, y: number, h: number, n: number, bow = 0): this {
    const w = (x1 - x0) / n, gum = (x: number): number => y + bow * (1 - ((2 * (x - x0)) / (x1 - x0) - 1) ** 2);
    for (let i = 0; i < n; i++) { const a = x0 + i * w; this.poly(c, [a, gum(a), a + w, gum(a + w), a + w / 2, gum(a + w / 2) + h * (i % 2 ? 0.75 : 1)]); }
    return this;
  }
  /** Heavy brows cutting the eyes to a glare. Call inside `face`. `y` lowers them. */
  glare(c: number, y = 0, thick = 5): this { this.both((s) => this.poly(c, [1.2, -3.6 + y, 15, -10.5 + y, 15.5, -10.5 + y - thick, 1, -4.6 + y - thick], s)); return this; }
  /** A burning eye of its own, slanted, with a hot middle that follows the aim. Call inside `face`. */
  ember(c: number, hot: number, s: 1 | -1, x = 7.2, y = -4, w = 9, h = 5, slant = 0.35): this {
    this.dot(c, x * s, y, w * 0.72, 0.25);
    this.push(x * s, y, slant * s);
    this.poly(c, [-w / 2, 0, -w * 0.1, -h / 2, w / 2, -h * 0.28, w * 0.2, h / 2]);
    return this.pop().dot(hot, x * s + this.fx * 0.5, y + Math.sin(this.look) * 0.8, h * 0.24);
  }
  /** The soft shadow on the floor. */
  ground(w = 40, c = 0x000000): this { return this.ell(c, 0, 20, w, w * 0.26, 0.3); }
}
