import type Phaser from 'phaser';
import type { FishDef } from '../../isles/IslesTypes';
import { dim, lit } from '../../isles/art/IsleArt';

/** What each Legend wears over its fish, and what a thief and a spirit look like. All side on and facing left, in units of `r` round (x, y), as `drawFish` is. */

type G = Phaser.GameObjects.Graphics;
type Kit = {
  t: number; f: FishDef;
  dot(u: number, v: number, q: number, c: number, a?: number): void;
  ell(u: number, v: number, w: number, h: number, c: number, a?: number): void;
  tri(a: number, b: number, c: number, d: number, e: number, h: number, col: number, al?: number): void;
  poly(pts: number[], c: number, a?: number): void;
  line(pts: number[], w: number, c: number, a?: number): void;
  ring(u: number, v: number, q: number, w: number, c: number, a?: number): void;
};
const TAU = Math.PI * 2;

const UNDER: Record<string, (k: Kit) => void> = {
  'legend-heliora': ({ dot, tri, t }) => { dot(0, 0, 1.15, 0xffe07a, 0.16); for (let i = 0; i < 14; i++) { const a = i * TAU / 14 + t * 0.35, l = i % 2 ? 1.16 : 0.92; tri(Math.cos(a - 0.11) * 0.5, Math.sin(a - 0.11) * 0.5, Math.cos(a + 0.11) * 0.5, Math.sin(a + 0.11) * 0.5, Math.cos(a) * l, Math.sin(a) * l, i % 2 ? 0xffb02a : 0xff7a2a, 0.85); } },
  'legend-nimbus': ({ dot, line, t }) => { for (const [u, v, q] of [[-0.3, -0.3, 0.4], [0.2, -0.42, 0.46], [0.6, -0.2, 0.34], [-0.62, -0.06, 0.28], [0.1, 0.16, 0.44], [0.5, 0.2, 0.3]]) dot(u, v + Math.sin(t * 1.4 + u * 4) * 0.03, q, 0xffffff, 0.85); for (let i = 0; i < 7; i++) { const q = (t * 1.1 + i * 0.37) % 1, u = -0.6 + i * 0.2; line([u, 0.5 + q * 0.5, u - 0.04, 0.62 + q * 0.5], 0.05, 0x6aa8f0, 1 - q); } },
  'legend-both-at-once': ({ ell, tri, dot }) => { ell(0.34, 0.1, 1.1, 0.62, 0x50f0d8, 0.55); tri(1, 0.05, 1.3, -0.2, 1.3, 0.32, 0x50f0d8, 0.5); ell(0.86, 0.04, 0.5, 0.5, 0x50f0d8, 1); dot(1, -0.06, 0.11, 0xffffff); dot(1.03, -0.06, 0.055, 0x101018); },
  'legend-arachne': ({ line, t }) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const u = s * (0.86 + i * 0.1), lift = Math.sin(t * 3 + i * 1.4 + s) * 0.06; line([s * 0.3, 0, u * 0.8, -0.56 + i * 0.3 + lift, u * 1.16, -0.1 + i * 0.3], 0.09, 0x2e1c40); } },
  'legend-nobody': ({ ell, t }) => { for (let i = 0; i < 6; i++) ell(0.1 + i * 0.17, Math.sin(t * 2.2 + i) * 0.1 - 0.06, 1.3 - i * 0.14, 0.7 - i * 0.05, 0x3a2a5a, 0.16); },
  'legend-merrow': ({ dot, t }) => { for (let i = 0; i < 7; i++) { const a = t * 0.9 + i * TAU / 7; dot(Math.cos(a) * 1.02, Math.sin(a) * 0.56, 0.05 + (i % 2) * 0.03, [0xffe070, 0xff90f0, 0x80f0ff][i % 3]); } },
};
const OVER: Record<string, (k: Kit) => void> = {
  'legend-heliora': ({ tri, dot }) => { for (let i = 0; i < 5; i++) tri(-0.62 + i * 0.12, -0.2, -0.52 + i * 0.12, -0.2, -0.57 + i * 0.12, -0.44 - (i === 2 ? 0.14 : 0), 0xfff2a8); dot(-0.33, -0.28, 0.05, 0xff4a2a); },
  'legend-grandfather-slag': ({ poly, tri, line, dot, t }) => {
    // A small volcano, working.
    poly([-0.5, -0.36, -0.14, -1.0, 0.18, -1.0, 0.56, -0.34, 0.1, -0.24], 0x2a1a18); poly([-0.38, -0.4, -0.1, -0.94, 0.0, -0.94, -0.1, -0.4], 0x4a3028); tri(-0.14, -1, 0.18, -1, 0.02, -0.84, 0xffb03a);
    line([0.04, -0.96, 0.1, -0.76, 0.02, -0.62, 0.14, -0.42], 0.08, 0xff7a1a); line([-0.06, -0.94, -0.16, -0.7, -0.1, -0.5], 0.05, 0xffb03a);
    for (let i = 0; i < 4; i++) { const q = (t * 0.5 + i / 4) % 1; dot(0.02 + Math.sin(i * 3 + q * 4) * 0.12, -1.04 - q * 0.5, 0.07 + q * 0.1, i % 2 ? 0x6a5a58 : 0xff8a3a, 0.8 * (1 - q)); }
    line([-0.5, 0.1, -0.3, 0.2, -0.1, 0.08, 0.14, 0.24], 0.05, 0xff7a1a); line([-0.82, 0.16, -0.72, 0.42, -0.6, 0.18], 0.06, 0xc8b8a8);
  },
  'legend-queen-limpet': ({ poly, tri, dot, line }) => {
    poly([-0.44, -0.16, -0.4, -0.72, 0.4, -0.72, 0.44, -0.16], 0xe8c8a8); poly([-0.16, -0.7, -0.14, -1.08, 0.14, -1.08, 0.16, -0.7], 0xf4dcc0);
    for (let i = 0; i < 4; i++) poly([-0.44 + i * 0.25, -0.72, -0.44 + i * 0.25, -0.84, -0.32 + i * 0.25, -0.84, -0.32 + i * 0.25, -0.72], 0xe8c8a8); tri(-0.2, -1.06, 0.2, -1.06, 0, -1.36, 0xff6a6a); line([0, -1.36, 0, -1.52], 0.04, 0x8a5a3a); tri(0, -1.52, 0.22, -1.46, 0, -1.4, 0xffd24a);
    dot(0, -0.38, 0.11, 0x5a3a2a); dot(-0.26, -0.54, 0.05, 0x5a3a2a); dot(0.26, -0.54, 0.05, 0x5a3a2a); dot(0, -0.9, 0.05, 0x5a3a2a);
  },
  'legend-boreas': ({ tri, line, dot, t }) => { for (let i = 0; i < 8; i++) { const u = -0.56 + i * 0.17, h = 0.28 + (i % 3) * 0.14; tri(u - 0.07, -0.18, u + 0.07, -0.18, u + 0.05, -0.18 - h, i % 2 ? 0xffffff : 0xb8ecff); } for (let i = 0; i < 5; i++) tri(-0.66 + i * 0.1, 0.12, -0.58 + i * 0.1, 0.12, -0.63 + i * 0.1, 0.34 + (i % 2) * 0.12, 0xf0fcff); line([-1, 0.02, -1.24, 0.02], 0.04, 0xffffff, 0.5); for (let i = 0; i < 5; i++) { const q = (t * 0.6 + i / 5) % 1; dot(-1.05 - q * 0.4, Math.sin(i * 2) * 0.12 * (1 + q), 0.04, 0xffffff, 1 - q); } },
  'legend-mother-fathom': ({ line, dot, t }) => { for (const [u, v, c] of [[-0.3, -0.98, 0x6af0ff], [0.06, -1.1, 0xffd86a], [0.42, -0.96, 0xff8ab0], [0.72, -0.72, 0x9aff8a]] as const) { const s = Math.sin(t * 1.5 + u * 5) * 0.06; line([u * 0.6, -0.34, u * 0.9 + s, v * 0.74, u + s, v], 0.04, 0x3a4a70); dot(u + s, v, 0.2, c, 0.25); dot(u + s, v, 0.09, c); } for (let i = 0; i < 5; i++) dot(-0.2 + i * 0.16, 0.16 + (i % 2) * 0.08, 0.035, 0x6af0ff); },
  'legend-hartwater': ({ line, dot }) => { for (const s of [0, 0.16]) { const c = s ? 0xb89a60 : 0xf0e0b0; line([-0.46 + s, -0.16, -0.38 + s, -0.5, -0.6 + s, -0.8, -0.56 + s, -1.06], 0.09, c); line([-0.4 + s, -0.48, -0.1 + s, -0.66, 0.0 + s, -0.94], 0.08, c); line([-0.14 + s, -0.64, 0.14 + s, -0.7], 0.06, c); line([-0.58 + s, -0.78, -0.82 + s, -0.84], 0.06, c); } line([0.1, -0.06, 0.34, 0.06], 0.05, 0x3a2a1a); line([0.34, -0.04, 0.52, -0.3], 0.05, 0xd8a040); dot(0.53, -0.32, 0.05, 0xff5a4a); },
  'legend-duke-butterscotch': ({ ell, dot, poly, line }) => { ell(-0.04, -0.36, 1.1, 0.42, 0xfff4ec); for (const [u, v] of [[-0.46, -0.2], [-0.2, -0.1], [0.1, -0.16], [0.36, -0.06]]) ell(u, v, 0.18, 0.34, 0xfff4ec); for (let i = 0; i < 8; i++) { const u = -0.4 + i * 0.11; line([u, -0.42 + (i % 3) * 0.08, u + 0.05, -0.38 + (i % 3) * 0.08], 0.05, [0xff6a8a, 0x6ac8ff, 0x8ae06a, 0xffd24a][i % 4]); } poly([-0.26, -0.54, -0.3, -0.84, -0.16, -0.7, -0.04, -0.92, 0.08, -0.7, 0.22, -0.84, 0.18, -0.54], 0xffcc3a); dot(-0.04, -0.98, 0.11, 0xe03048); line([-0.82, 0.08, -0.72, 0.02, -0.62, 0.08, -0.52, 0.02], 0.05, 0x6a3a1a); },
  'legend-nimbus': ({ poly, dot }) => { poly([0.3, -0.18, 0.12, 0.12, 0.26, 0.1, 0.14, 0.42, 0.46, 0.02, 0.3, 0.04, 0.44, -0.18], 0xffe45a); dot(-0.56, 0.06, 0.07, 0xffb0c0, 0.8); },
  'legend-ozymandias': ({ poly, line, dot, tri }) => { for (const [i, v] of [-0.34, -0.2, -0.06, 0.08, 0.22].entries()) poly([-0.94, v, -0.6, v - 0.04, -0.56, v + 0.1, -0.94, v + 0.12], i % 2 ? 0x3060c0 : 0xffd24a); dot(-0.98, -0.02, 0.17, 0xe0b040); dot(-1.03, -0.06, 0.06, 0xffffff); dot(-1.05, -0.06, 0.03, 0x101018); line([-1.06, 0.12, -1.04, 0.36], 0.08, 0x3060c0); line([-1, -0.22, -1.08, -0.42, -0.98, -0.52], 0.06, 0x40a060); tri(-0.84, -0.3, -0.66, -0.34, -0.74, -0.56, 0xffd24a); },
  'legend-kilowatt': ({ line, dot, poly, t }) => { const on = Math.sin(t * 9) > -0.6; for (let i = 0; i < 6; i++) line([-0.24 + i * 0.13, -0.24, -0.18 + i * 0.13, 0.26], 0.06, 0xd8803a); dot(-0.42, -0.58, 0.34, 0xfff04a, on ? 0.25 : 0.05); dot(-0.42, -0.58, 0.19, on ? 0xfff8b0 : 0x8a8a70); poly([-0.5, -0.42, -0.34, -0.42, -0.36, -0.26, -0.48, -0.26], 0x8a94a0); line([-0.48, -0.58, -0.44, -0.66, -0.4, -0.56, -0.36, -0.64], 0.03, 0xff9a2a); if (on) for (const s of [-1, 1]) line([0.86, s * 0.1, 1.02, s * 0.3, 0.94, s * 0.34, 1.16, s * 0.56], 0.05, 0xfff04a); },
  'legend-both-at-once': ({ line, t }) => { const s = Math.sin(t * 2) * 0.04; line([0.1, -0.5, 0.2 + s, -0.2, 0.08 - s, 0.1, 0.18, 0.46], 0.05, 0xffffff, 0.9); },
  'legend-nobody': ({ dot, line, t }) => { dot(-0.48, -0.06, 0.12, 0xffffff); dot(-0.5 + Math.sin(t) * 0.03, -0.06, 0.04, 0x0e0a16); for (let i = 0; i < 5; i++) { const q = (t * 0.45 + i / 5) % 1; dot(0.3 + i * 0.12, -0.1 - q * 0.6, 0.05 * (1 - q), 0x9a7ae0, 0.9 * (1 - q)); } line([-0.7, 0.1, -0.4, 0.14], 0.03, 0xffffff, 0.9); },
  'legend-arachne': ({ dot, line, ring }) => { for (const [u, v, q] of [[-0.3, -0.12, 0.06], [0.3, -0.12, 0.06], [-0.1, -0.24, 0.05], [0.1, -0.24, 0.05]]) { dot(u, v, q, 0xffffff); dot(u, v, q * 0.5, 0x301040); } for (const q of [0.12, 0.22, 0.32]) ring(0, 0.1, q, 0.03, 0xf0e8ff, 0.9); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; line([0, 0.1, Math.cos(a) * 0.36, 0.1 + Math.sin(a) * 0.3], 0.025, 0xf0e8ff, 0.9); } line([0, 0.4, 0, 1.0], 0.025, 0xf0e8ff, 0.7); },
  'legend-lady-luck': ({ poly, dot, tri, line, t }) => { for (let i = 0; i < 4; i++) { const a = -2.3 + i * 0.34, u = 0.12 + Math.cos(a) * 0.72, v = -0.1 + Math.sin(a) * 0.72, ca = Math.cos(a + 1.57) * 0.13, sa = Math.sin(a + 1.57) * 0.13, ux = Math.cos(a) * 0.2, uy = Math.sin(a) * 0.2; poly([u - ca - ux, v - sa - uy, u + ca - ux, v + sa - uy, u + ca + ux, v + sa + uy, u - ca + ux, v - sa + uy], 0xfff8e8); dot(u + ux * 0.2, v + uy * 0.2, 0.06, i % 2 ? 0x1a1a22 : 0xd82a3a); } const b = Math.sin(t * 2) * 0.03; poly([0.02, 0.06 + b, 0.28, 0.06 + b, 0.28, 0.32 + b, 0.02, 0.32 + b], 0xffffff); for (const [u, v] of [[0.08, 0.12], [0.15, 0.19], [0.22, 0.26]]) dot(u, v + b, 0.03, 0x1a1a22); tri(-0.62, 0.1, -0.5, 0.06, -0.52, 0.18, 0xff2a4a); line([-0.6, -0.26, -0.72, -0.34], 0.03, 0x1a1a22); },
  'legend-whats-his-name': ({ poly, line, dot, t }) => { poly([-0.24, -0.1, 0.36, -0.16, 0.38, 0.18, -0.22, 0.24], 0xffffff); poly([-0.24, -0.1, 0.36, -0.16, 0.37, -0.06, -0.23, 0.0], 0xe04a4a); line([-0.14, 0.12, 0.28, 0.08], 0.04, 0x8a8aa0, 0.8); for (let i = 0; i < 3; i++) { const q = (t * 0.4 + i / 3) % 1; line([-0.5 + i * 0.2, -0.6 - q * 0.3, -0.42 + i * 0.2, -0.72 - q * 0.3, -0.34 + i * 0.2, -0.62 - q * 0.3, -0.42 + i * 0.2, -0.54 - q * 0.3], 0.04, 0x7a88c0, 1 - q); dot(-0.42 + i * 0.2, -0.44 - q * 0.3, 0.028, 0x7a88c0, 1 - q); } },
  'legend-the-librarian': ({ ring, line, poly, ell, dot }) => { ring(-0.46, -0.08, 0.17, 0.05, 0xffd86a); ring(-0.1, -0.1, 0.17, 0.05, 0xffd86a); line([-0.29, -0.1, -0.27, -0.1], 0.05, 0xffd86a); ell(0.02, -0.5, 0.7, 0.26, 0xc8c0d0); dot(0.18, -0.72, 0.18, 0xc8c0d0); line([0.0, -0.84, 0.36, -0.58], 0.05, 0x8a5a3a); poly([0.14, 0.12, 0.5, 0.06, 0.54, 0.44, 0.18, 0.5], 0x8a2a3a); poly([0.18, 0.16, 0.24, 0.15, 0.28, 0.48, 0.22, 0.49], 0xffe8b0); line([-0.66, 0.24, -0.5, 0.2], 0.05, 0x2a1a2a); },
  'legend-thousandth-lantern': ({ ell, line, poly, dot, t }) => { const k = 0.75 + Math.sin(t * 3) * 0.15; ell(0.06, 0, 0.94, 0.82, 0xffd060, 0.55 * k); for (let i = -2; i <= 2; i++) line([0.06 + i * 0.2, -0.4 + Math.abs(i) * 0.05, 0.06 + i * 0.24, 0, 0.06 + i * 0.2, 0.4 - Math.abs(i) * 0.05], 0.03, 0xc84a2a, 0.9); poly([-0.16, -0.52, 0.28, -0.52, 0.24, -0.4, -0.12, -0.4], 0x8a2a1a); poly([-0.12, 0.4, 0.24, 0.4, 0.28, 0.52, -0.16, 0.52], 0x8a2a1a); for (const u of [-0.06, 0.06, 0.18]) line([u, 0.52, u + Math.sin(t * 2 + u * 9) * 0.04, 0.82], 0.035, 0xffd24a); dot(0.06, 0.04, 0.12, 0xffffff, k); },
  'legend-merrow': ({ tri, ell, dot, line }) => { ell(-0.34, -0.3, 0.72, 0.16, 0x2a1a6a); tri(-0.58, -0.32, -0.1, -0.32, -0.12, -0.98, 0x4a30b0); tri(-0.12, -0.98, -0.24, -0.72, 0.1, -0.8, 0x4a30b0); line([-0.56, -0.38, -0.12, -0.38], 0.07, 0xffe070); for (const [u, v] of [[-0.34, -0.52], [-0.2, -0.7]]) dot(u, v, 0.045, 0xffe070); for (const [i, u] of [-0.62, -0.52, -0.42].entries()) line([u, 0.14, u + 0.02, 0.5 + (i % 2) * 0.14], 0.07, 0xf0f0ff); },
};

function kit(g: G, f: FishDef, x: number, y: number, r: number, t: number): Kit {
  const px = (u: number): number => x + u * r, py = (v: number): number => y + v * r, pts = (a: number[]): { x: number; y: number }[] => Array.from({ length: a.length / 2 }, (_, i) => ({ x: px(a[i * 2]), y: py(a[i * 2 + 1]) }));
  return {
    t, f,
    dot: (u, v, q, c, a = 1) => { g.fillStyle(c, a); g.fillCircle(px(u), py(v), q * r); },
    ell: (u, v, w, h, c, a = 1) => { g.fillStyle(c, a); g.fillEllipse(px(u), py(v), w * r, h * r); },
    tri: (a, b, c, d, e, h, col, al = 1) => { g.fillStyle(col, al); g.fillTriangle(px(a), py(b), px(c), py(d), px(e), py(h)); },
    poly: (p, c, a = 1) => { g.fillStyle(c, a); g.fillPoints(pts(p), true); },
    line: (p, w, c, a = 1) => { g.lineStyle(Math.max(1, w * r), c, a); g.strokePoints(pts(p), false); },
    ring: (u, v, q, w, c, a = 1) => { g.lineStyle(Math.max(1, w * r), c, a); g.strokeCircle(px(u), py(v), q * r); },
  };
}

/** Before the body goes down, and after it. Does nothing for an ordinary fish. */
export function dressFish(g: G, f: FishDef, x: number, y: number, r: number, t: number, over: boolean): void {
  if (f.legend) { (over ? OVER : UNDER)[f.id]?.(kit(g, f, x, y, r, t)); return; }
  if (f.home === 'spirit') {
    const k = kit(g, f, x, y, r, t);
    if (!over) { k.dot(0, 0, 1.02, f.fin, 0.1); k.dot(0, 0, 0.78, f.color, 0.14); return; }
    for (let i = 0; i < 5; i++) { const q = (t * 0.5 + i / 5) % 1; k.dot(-0.5 + i * 0.26, -0.3 - q * 0.6, 0.05 * (1 - q) + 0.02, f.color, 0.9 * (1 - q)); }
  }
}

/** A Snatcher: all mouth, with what it has eaten showing in its belly. `full` 0 to 1. Faces left, like the rest. */
export function drawThief(g: G, f: FishDef, x: number, y: number, r: number, t: number, full: number, gape = 0.5): void {
  const k = kit(g, f, x, y, r, t), old = f.id === 'fish-old-gorger', fat = 0.62 + full * 0.34, c = f.color, d = dim(c, 0.45), wag = Math.sin(t * 6) * 0.08;
  k.tri(0.62, 0, 1.18, -0.44 + wag, 1.0, 0.04 + wag, f.fin); k.tri(0.62, 0, 1.18, 0.46 + wag, 1.0, 0.04 + wag, f.fin); k.tri(0.66, 0, 1.1, -0.34 + wag, 1, 0, dim(f.fin, 0.3));
  for (let i = 0; i < 4; i++) k.tri(-0.1 + i * 0.2, -fat * 0.8, 0.08 + i * 0.2, -fat * 0.74, 0.12 + i * 0.2, -fat - 0.22 + (i % 2) * 0.1, f.fin);
  k.ell(0.1, 0.02, 1.5, fat * 2, d); k.ell(0.08, 0.05, 1.38, fat * 1.84, c); k.ell(0.14, fat * 0.46, 1.06, fat * 0.94, lit(c, 0.4), 0.85);
  // Lumps of other people's fish.
  for (let i = 0; i < Math.round(full * 5); i++) { const u = -0.16 + (i % 3) * 0.28, v = fat * (0.3 + Math.floor(i / 3) * 0.26); k.ell(u, v, 0.24, 0.13, dim(c, 0.15), 0.8); k.tri(u + 0.1, v, u + 0.19, v - 0.07, u + 0.19, v + 0.07, dim(c, 0.15), 0.8); }
  const m = 0.16 + gape * 0.24; k.ell(-0.52, 0.1, 0.72, m * 2 + 0.16, d); k.ell(-0.56, 0.1, 0.6, m * 2, 0x1c0a14); k.ell(-0.46, 0.1 + m * 0.5, 0.34, m * 0.8, 0xd05a6a);
  for (let i = 0; i < 5; i++) { const u = -0.78 + i * 0.11, e = Math.sqrt(Math.max(0, 1 - ((u + 0.56) / 0.31) ** 2)) * m; k.tri(u - 0.05, 0.1 - e, u + 0.05, 0.1 - e, u, 0.1 - e + 0.15, 0xfff8e8); k.tri(u - 0.05, 0.1 + e, u + 0.05, 0.1 + e, u, 0.1 + e - 0.13, 0xfff8e8); }
  k.dot(-0.3, -0.36, 0.17, 0xffffff); k.dot(-0.35, -0.35, 0.09, 0x140c14); k.dot(-0.38, -0.4, 0.035, 0xffffff); k.line([-0.5, -0.56, -0.16, -0.46], 0.07, d); k.ell(0.2, 0.1, 0.3, 0.24, f.fin, 0.9);
  if (old) { k.poly([-0.36, -fat * 0.84, -0.4, -fat - 0.28, -0.26, -fat - 0.1, -0.14, -fat - 0.36, -0.02, -fat - 0.1, 0.12, -fat - 0.28, 0.08, -fat * 0.84], 0xd8a83a); for (const [u, v] of [[0.36, -0.2], [0.52, 0.08], [0.3, 0.02]]) k.line([u, v, u + 0.16, v - 0.14], 0.045, lit(c, 0.55)); for (let i = 0; i < 4; i++) k.line([-0.66 + i * 0.1, 0.1 + m, -0.68 + i * 0.1, 0.5 + m + (i % 2) * 0.12], 0.05, 0xe0d8c8); }
}
