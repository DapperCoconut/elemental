import Phaser from 'phaser';
import { GunKind, MYTH, MythColorFn, mix, star } from './MythVisuals';

/**
 * Final Destiny's guns as solid models: boxes, barrels and balls in gun space (x right, y down, z down
 * the barrel, in centimetres), lit, sorted and projected in software onto one Graphics. The hands are
 * the ball hands of whoever is holding them.
 */

type V3 = [number, number, number];
interface Face { pts: V3[]; c: number; depth: number; glow?: boolean; over?: boolean }
interface Ball { at: V3; r: number; c: number; depth: number; glow?: boolean }

const LIGHT: V3 = [-0.42, -0.78, -0.46];
const FOV = 600;

export interface GunPose {
  /** 1 right after a shot, falling to 0. */
  recoil: number;
  /** The gun's own cooldown, 0 to 1. */
  cool: number;
  t: number;
  /** Walk sway in px. */
  swayX: number; swayY: number;
  /** Slayer's butt slam, 0 to 1 to 0. */
  swing: number;
  /** Turning the camera drags the gun behind it. */
  lag: number;
}

class Model {
  faces: Face[] = [];
  balls: Ball[] = [];

  /** A box with its long edges cut back, so each one catches the light. `over`: sits on what is already there. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number, o: { taper?: number; tilt?: number; glow?: boolean; over?: boolean } = {}): void {
    const k = 1 - (o.taper ?? 0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, b = Math.min(x1 - x0, y1 - y0) * 0.24;
    const lean = (y: number, z: number): number => z - (y - y0) * (o.tilt ?? 0);
    const rim: [number, number][] = [[x0 + b, y0], [x1 - b, y0], [x1, y0 + b], [x1, y1 - b], [x1 - b, y1], [x0 + b, y1], [x0, y1 - b], [x0, y0 + b]];
    // Cut into short lengths, so the painter's sort holds along a long gun.
    const n = Math.max(1, Math.ceil((z1 - z0) / 4));
    const at = (i: number): V3[] => {
      const u = i / n, z = z0 + (z1 - z0) * u, f = 1 + (k - 1) * u;
      return rim.map(([x, y]): V3 => { const Y = cy + (y - cy) * f; return [cx + (x - cx) * f, Y, lean(Y, z)]; });
    };
    for (let i = 0; i < n; i++) {
      const a = at(i), d = at(i + 1);
      for (let e = 0; e < 8; e++) this.face([a[e], a[(e + 1) % 8], d[(e + 1) % 8], d[e]], c, o.glow, o.over);
      if (i === 0) this.face([...a].reverse(), c, o.glow, o.over);
      if (i === n - 1) this.face(d, c, o.glow, o.over);
    }
  }

  tube(cx: number, cy: number, r: number, z0: number, z1: number, c: number, o: { r1?: number; n?: number; bore?: number; glow?: boolean; spin?: number } = {}): void {
    const n = o.n ?? 12, r1 = o.r1 ?? r, cuts = Math.max(1, Math.ceil((z1 - z0) / 7));
    const ring = (i: number): V3[] => {
      const u = i / cuts, rr = r + (r1 - r) * u;
      return Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2 + (o.spin ?? 0); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z0 + (z1 - z0) * u] as V3; });
    };
    for (let i = 0; i < cuts; i++) {
      const a = ring(i), b = ring(i + 1);
      for (let k = 0; k < n; k++) this.face([a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]], c, o.glow);
    }
    this.face(ring(0).reverse(), o.bore ?? c, o.glow);
    this.face(ring(cuts), c, o.glow);
  }

  ball(x: number, y: number, z: number, r: number, c: number, glow = false): void { this.balls.push({ at: [x, y, z], r, c, depth: 0, glow }); }
  private face(pts: V3[], c: number, glow?: boolean, over?: boolean): void { this.faces.push({ pts, c, depth: 0, glow, over }); }
}

interface Coat { dark: number; mid: number; light: number; trim: number; grip: number; core: number; hot: number; hand: number; handLit: number }

function build(m: Model, kind: GunKind, k: Coat, p: GunPose, doom: boolean): V3 {
  const kick = p.recoil, c = p.cool;
  const beat = (a: number, b: number): number => (c > a && c < b ? Math.sin(((c - a) / (b - a)) * Math.PI) : 0);
  const hand = (x: number, y: number, z: number, r = 3.1): void => { m.ball(x, y, z, r, k.hand); };
  switch (kind) {
    case 'pistol': {
      if (doom) {
        m.box(-3, 3, -3, 3.4, -4, 14, k.mid); m.box(-1.2, 1.2, -5.4, -3, 0, 10, k.dark);
        m.tube(-4.6, 2, 3.2, 2, 9, k.trim);
        const spin = p.t * 5 + kick * 14;
        for (let i = 0; i < 6; i++) m.tube(Math.cos(spin + i * 1.047) * 1.9, Math.sin(spin + i * 1.047) * 1.9, 0.85, 14, 34, i % 2 ? k.light : k.dark, { n: 7 });
        m.tube(0, 0, 3.2, 18, 20, k.mid); m.tube(0, 0, 3.2, 29, 31, k.mid);
        hand(0.4, 6, -1); hand(-1, 5, 14, 2.9);
        return [0, 0, 36];
      }
      const slide = kick * 4.4;
      m.box(-1.5, 1.5, 0.6, 3.4, -5, 15, k.dark);
      m.box(-1.75, 1.75, -2.6, 0.7, -6 - slide, 16 - slide, k.mid, { taper: 0.05 });
      for (let i = 0; i < 4; i++) m.box(-1.86, 1.86, -2.2, 0.3, -4.6 + i * 1.7 - slide, -3.9 + i * 1.7 - slide, k.dark, { over: true });
      m.box(-1.9, 1.9, -1.4, -0.7, 2 - slide, 14 - slide, k.trim, { over: true });
      m.tube(0, -1, 0.95, 15 - slide * 0.3, 18, k.light, { n: 8 });
      m.box(-0.35, 0.35, -3.5, -2.6, 13.6 - slide, 14.8 - slide, k.core, { glow: true, over: true });
      m.box(-1, -0.45, -3.4, -2.6, -5 - slide, -4 - slide, k.light, { over: true }); m.box(0.45, 1, -3.4, -2.6, -5 - slide, -4 - slide, k.light, { over: true });
      m.box(-1.4, 1.4, 3, 10, -4.4, 0.6, k.grip, { tilt: 0.24 });
      m.ball(0, 5.6, -4.4, 0.9, k.trim);
      hand(0.6, 7, -1.6, 3.3); hand(-2.1, 7.6, -0.4, 3);
      return [0, -1, 19];
    }
    case 'shotgun': {
      const pump = beat(0.16, 0.46) * 7;
      m.box(-1.6, 1.6, 0, 5.4, -20, -6, k.grip, { tilt: 0.12 });
      m.box(-2.1, 2.1, -2.6, 3.6, -7, 9, k.mid); m.box(-2.3, 2.3, -0.6, 0.5, -6, 8, k.trim, { over: true });
      m.box(-0.6, 0.6, -3.3, -2.6, -6, 34, k.dark);
      for (const x of [-1.35, 1.35]) m.tube(x, -1.4, 1.42, 9, 36, k.dark, { n: 10, bore: 0x050409 });
      m.box(-2.9, 2.9, -2.9, 0.2, 33, 35.4, k.trim, { over: true });
      m.tube(0, 1.7, 1.1, 9, 30, k.light, { n: 8 });
      m.box(-2.3, 2.3, 0.4, 3.8, 14 - pump, 25 - pump, k.grip);
      for (let i = 0; i < 4; i++) m.box(-2.45, 2.45, 0.7, 3.9, 15.4 + i * 2.5 - pump, 16.2 + i * 2.5 - pump, k.dark, { over: true });
      m.ball(0, -3.7, 34, 0.55, k.core, true);
      hand(0.6, 5.4, -5, 3.3); hand(-0.6, 4.7, 19 - pump, 3.2);
      return [0, -1.4, 37];
    }
    case 'launcher': {
      const spin = Math.min(1, c * 5) * (Math.PI / 3);
      m.box(-1.5, 1.5, 0.4, 5, -19, -6, k.grip, { tilt: 0.12 }); m.box(-2, 2, -3.6, 2.8, -7, 0, k.mid);
      m.tube(0, 0, 5, 0, 10, k.dark, { n: 6, spin }); m.tube(0, 0, 5.3, 1.2, 2.4, k.trim, { n: 12 }); m.tube(0, 0, 5.3, 7.8, 9, k.trim, { n: 12 });
      for (let i = 0; i < 6; i++) { const a = spin + i * 1.047 + 0.52; m.ball(Math.cos(a) * 3.4, Math.sin(a) * 3.4, -0.4, 1.35, c > 0.98 || i > Math.floor(c * 6) ? k.core : k.dark, true); }
      m.box(-1.3, 1.3, -5, -3.4, -5, 20, k.mid);
      m.tube(0, -1, 2.7, 10, 28, k.mid, { bore: 0x050409 }); m.tube(0, -1, 3.2, 25, 28.4, k.trim);
      m.box(-0.4, 0.4, -7, -5, 17, 18, k.core, { glow: true });
      m.box(-1.2, 1.2, 2.5, 9, -5, -1.6, k.grip, { tilt: 0.2 }); m.box(-1.1, 1.1, 1.6, 6.4, 16, 19, k.grip);
      hand(0.6, 6.6, -4.4, 3.3); hand(-0.4, 6, 17.6, 3.1);
      return [0, -1, 30];
    }
    case 'rifle': {
      const bolt = beat(0.12, 0.34) * 5;
      m.box(-1.5, 1.5, 0.2, 5.6, -21, -6, k.grip, { tilt: 0.1 }); m.box(-1.7, 1.7, -2, 2.8, -7, 13, k.mid);
      m.box(-1.85, 1.85, -0.5, 0.2, -5, 12, k.trim, { over: true });
      m.box(-1.4, 1.4, 0.4, 2.9, 12, 28, k.grip, { taper: 0.25 });
      m.tube(0, -0.7, 0.95, 13, 50, k.dark, { n: 9 }); m.tube(0, -0.7, 1.6, 48, 53, k.trim, { n: 9 });
      for (const z of [0, 10]) m.box(-0.5, 0.5, -3.6, -2, z, z + 1.4, k.dark);
      m.tube(0, -5, 1.9, -5, 14, k.dark); m.tube(0, -5, 2.5, 10, 16, k.mid, { r1: 2.8 }); m.tube(0, -5, 2.3, -8, -4, k.mid);
      m.tube(0, -5, 1.75, -8.3, -8, k.core, { glow: true });
      m.box(1.6, 4, -1.2, -0.4, 1 - bolt, 2 - bolt, k.light); m.ball(4.4, -0.8, 1.5 - bolt, 0.9, k.trim);
      m.box(-1, 1, 2.6, 7, 3, 7, k.dark); m.box(-1.2, 1.2, 2.5, 8.6, -5, -1.6, k.grip, { tilt: 0.2 });
      if (doom) for (let i = 0; i < 4; i++) m.ball(-1.9, 1, 1 + i * 3, 1.1, k.core, true);
      hand(0.6, 6.4, -4.2, 3.2); hand(-0.4, 4.6, 21, 3.1);
      return [0, -0.7, 55];
    }
    default: {
      if (doom) {
        m.box(-5.4, 5.4, -5, 5.6, -10, 22, k.dark); m.box(-6, 6, -6.4, -4, -8, 18, k.mid); m.tube(0, 0, 4.6, 22, 30, k.mid, { bore: 0x061006 });
        for (let i = 0; i < 4; i++) m.box(-5.7, 5.7, -3, 4, -6 + i * 6, -4.6 + i * 6, k.light);
        m.ball(0, -6.8, 2, 3.4, k.core, true); m.ball(0, 0, 29, 3.2 * c, k.hot, true);
        hand(3, 8, -4, 3.4); hand(-4.6, 7, 14, 3.2);
        return [0, 0, 33];
      }
      m.tube(0, 0, 3.9, -16, 30, k.dark, { n: 14 });
      for (const z of [-16, -4, 14]) m.tube(0, 0, 4.4, z, z + 2.2, k.trim, { n: 14 });
      m.tube(0, 0, 4, 26, 32, k.mid, { r1: 5.4, n: 14, bore: 0x050409 });
      // The rocket itself, sliding up the tube as it comes off cooldown: a dragon's head.
      if (c > 0.55) { const z = 24 + 9 * Math.min(1, (c - 0.55) / 0.4); m.tube(0, 0, 2.9, z, z + 7, k.hot, { r1: 0.3, n: 10 }); m.ball(-1.5, -1.6, z + 2.4, 0.7, k.core, true); m.ball(1.5, -1.6, z + 2.4, 0.7, k.core, true); }
      m.box(-5.8, -3.8, -5.6, -1.6, 2, 9, k.mid); m.box(-5.5, -4.1, -5.2, -2, 0.9, 2, k.core, { glow: true });
      m.box(-1.1, 1.1, 3.4, 10, -4, -0.8, k.grip, { tilt: 0.18 }); m.box(-1.1, 1.1, 3.4, 8.4, 13, 16, k.grip);
      hand(0.4, 7.8, -3, 3.3); hand(-0.4, 7.4, 14.6, 3.2);
      return [0, 0, 36];
    }
  }
}

/** Draw the gun into the lower right of a `W × H` frame. Answers with the muzzle in screen px. */
export function paintGun3D(g: Phaser.GameObjects.Graphics, tint: MythColorFn, kind: GunKind, W: number, H: number, p: GunPose, doom: boolean): { x: number; y: number } {
  const coat: Coat = doom
    ? { dark: 0x3b4038, mid: 0x6d7466, light: 0xa9b09c, trim: 0xd9a024, grip: 0x5b3d22, core: kind === 'rifle' ? 0x53d4ff : 0x7dff4a, hot: 0x9cff5c, hand: 0x4d7f36, handLit: 0x9ad070 }
    : { dark: tint(0x2c2745), mid: tint(0x57508a), light: tint(0xa79fd6), trim: tint(MYTH.gold), grip: tint(0x5c3626), core: tint(MYTH.shard), hot: tint(MYTH.red), hand: tint(0x2a1f58), handLit: tint(MYTH.haze) };
  const m = new Model();
  const muzzle = build(m, kind, coat, p, doom);
  // Gun space to camera space: a little turned in toward the crosshair, thrown back and up by the shot.
  const heavy = kind === 'pistol' ? 0.7 : kind === 'rocket' ? 1.15 : 1;
  const yaw = (kind === 'pistol' ? -0.2 : -0.15) - p.lag * 0.05 - p.swing * 1.5, pitch = 0.015 - p.recoil * 0.17 * heavy + p.swing * 0.35, roll = -0.05 + p.lag * 0.05 - p.swing * 0.5;
  const ox = (kind === 'pistol' && !doom ? 10 : doom ? 14 : 12.4) + p.swayX * 0.05 + p.lag * 1.5 - p.swing * 9, oy = (kind === 'pistol' ? 4.6 : 7) + p.swayY * 0.05 - p.swing * 4 + p.recoil * 0.5, oz = (kind === 'pistol' ? 31 : 36) - p.recoil * 4.5 * heavy + p.swing * 6;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const cam = ([x, y, z]: V3): V3 => {
    const x1 = x * cr - y * sr, y1 = x * sr + y * cr;
    const y2 = y1 * cp - z * -sp, z2 = y1 * -sp + z * cp;
    const x3 = x1 * cy + z2 * sy, z3 = -x1 * sy + z2 * cy;
    return [x3 + ox, y2 + oy, z3 + oz];
  };
  const out = (v: V3): Phaser.Geom.Point => new Phaser.Geom.Point(W / 2 + (v[0] / Math.max(4, v[2])) * FOV, H / 2 + (v[1] / Math.max(4, v[2])) * FOV);
  const all: (Face | Ball)[] = [];
  for (const f of m.faces) {
    f.pts = f.pts.map(cam);
    const [a, b, c] = f.pts;
    const n: V3 = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    const l = Math.hypot(...n) || 1, mid: V3 = [0, 1, 2].map((i) => f.pts.reduce((s, q) => s + q[i], 0) / f.pts.length) as V3;
    if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] >= 0) continue;
    const lit = Math.max(0, (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / l);
    if (!f.glow) f.c = lit > 0.8 ? mix(f.c, 0xffffff, (lit - 0.8) * 1.5) : mix(0x05030c, f.c, 0.36 + lit * 0.8);
    f.depth = Math.hypot(...mid) - (f.over ? 9 : 0); all.push(f);
  }
  for (const b of m.balls) { b.at = cam(b.at); b.depth = Math.hypot(...b.at) - b.r * 0.6; all.push(b); }
  all.sort((a, b) => b.depth - a.depth);
  for (const o of all) {
    if ('pts' in o) {
      const pts = o.pts.map(out);
      g.fillStyle(o.c, 1); g.fillPoints(pts, true);
      g.lineStyle(1, o.c, 1); g.strokePoints(pts, true, true);
      continue;
    }
    const q = out(o.at), r = (o.r / Math.max(4, o.at[2])) * FOV;
    if (o.glow) {
      g.fillStyle(o.c, 0.22); g.fillCircle(q.x, q.y, r * 1.8); g.fillStyle(o.c, 1); g.fillCircle(q.x, q.y, r); g.fillStyle(0xffffff, 0.75); g.fillCircle(q.x - r * 0.25, q.y - r * 0.25, r * 0.4);
      continue;
    }
    const metal = o.c !== coat.hand, lit = metal ? mix(o.c, 0xffffff, 0.5) : coat.handLit;
    for (let i = 0; i < 6; i++) { const u = i / 5; g.fillStyle(mix(mix(0x05030c, o.c, 0.6), mix(o.c, lit, 0.62), u), 1); g.fillCircle(q.x - r * 0.24 * u, q.y - r * 0.3 * u, r * (1 - u * 0.72)); }
    if (!metal && !doom) { g.lineStyle(1.6, tint(MYTH.gold), 0.9); g.strokeCircle(q.x, q.y, r); star(g, q.x + r * 0.34, q.y + r * 0.3, r * 0.2, tint(MYTH.star), 0.95, { points: 4, rot: p.t }); }
  }
  return out(cam(muzzle));
}
