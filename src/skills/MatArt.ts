import type Phaser from 'phaser';
import { drawGem } from '../hub/MineArt';
import { dim, hashStr, lit, mixC, mulberry } from '../isles/art/IsleArt';
import { getMat, type MatLook } from './Materials';
import { SOCKETS } from './Recipes';

/** A small picture of every material, supply and tool. Drawn round (x, y) inside a radius of `r`. */

type G = Phaser.GameObjects.Graphics;
type P = { x: number; y: number };
const TAU = Math.PI * 2, INK = 0x140e0c;
const poly = (g: G, pts: P[], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts, true); };
const grow = (pts: P[], x: number, y: number, k: number): P[] => pts.map((p) => ({ x: x + (p.x - x) * k, y: y + (p.y - y) * k }));

const LOOKS: Record<MatLook, (g: G, x: number, y: number, r: number, c: number, seed: number, t: number) => void> = {
  ore(g, x, y, r, c, seed) {
    const rng = mulberry(seed), pts = Array.from({ length: 8 }, (_, i) => { const a = i * TAU / 8 + rng() * 0.3, q = r * (0.72 + rng() * 0.3); return { x: x + Math.cos(a) * q, y: y + Math.sin(a) * q * 0.9 }; });
    poly(g, grow(pts, x, y, 1.12), INK); poly(g, pts, mixC(c, 0x3a3030, 0.62)); poly(g, grow(pts, x - r * 0.06, y - r * 0.08, 0.78), mixC(c, 0x3a3030, 0.45));
    for (let i = 0; i < 6; i++) {
      const a = rng() * TAU, q = r * 0.52 * rng(), s = r * (0.17 + rng() * 0.16), cx = x + Math.cos(a) * q, cy = y + Math.sin(a) * q;
      poly(g, [{ x: cx - s, y: cy }, { x: cx, y: cy - s }, { x: cx + s, y: cy + s * 0.2 }, { x: cx, y: cy + s }], dim(c, 0.3)); poly(g, [{ x: cx - s * 0.7, y: cy - s * 0.1 }, { x: cx, y: cy - s * 0.8 }, { x: cx + s * 0.6, y: cy }], c);
    }
    g.fillStyle(0xffffff, 0.6); g.fillCircle(x - r * 0.3, y - r * 0.36, r * 0.1);
  },
  gem(g, x, y, r, c, seed, t) { drawGem(g, x, y, r, c, 1, seed % 97, t * 1000); },
  comb(g, x, y, r, c) {
    const s = r * 0.44;
    for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0.5, -0.87], [-0.5, -0.87], [0.5, 0.87], [-0.5, 0.87]]) {
      const cx = x + u * s * 1.75, cy = y + v * s * 1.75, pts = Array.from({ length: 6 }, (_, i) => ({ x: cx + Math.sin(i * TAU / 6) * s, y: cy + Math.cos(i * TAU / 6) * s }));
      poly(g, pts, 0x2a1a10); poly(g, grow(pts, cx, cy, 0.76), u + v > 0.6 ? dim(c, 0.25) : c);
      g.fillStyle(0xffffff, 0.55); g.fillCircle(cx - s * 0.25, cy - s * 0.25, s * 0.17);
    }
  },
  jar(g, x, y, r, c) {
    g.fillStyle(0x1a120a, 0.8); g.fillRoundedRect(x - r * 0.62, y - r * 0.62, r * 1.24, r * 1.5, r * 0.3);
    g.fillStyle(0xe8f4f4, 0.5); g.fillRoundedRect(x - r * 0.54, y - r * 0.54, r * 1.08, r * 1.34, r * 0.26);
    g.fillStyle(c, 1); g.fillRoundedRect(x - r * 0.48, y - r * 0.16, r * 0.96, r * 0.9, r * 0.2); g.fillStyle(lit(c, 0.4), 1); g.fillEllipse(x, y - r * 0.14, r * 0.94, r * 0.2);
    g.fillStyle(0xc89a3a, 1); g.fillRoundedRect(x - r * 0.66, y - r * 0.9, r * 1.32, r * 0.34, r * 0.1); g.fillStyle(0xffffff, 0.7); g.fillRect(x - r * 0.36, y - r * 0.4, r * 0.12, r * 0.9);
  },
  oil(g, x, y, r, c, seed, t) {
    // A round-bellied flask with the oil lying in it.
    g.fillStyle(INK, 0.9); g.fillCircle(x, y + r * 0.22, r * 0.74); g.fillRoundedRect(x - r * 0.24, y - r * 0.9, r * 0.48, r * 0.7, r * 0.08);
    g.fillStyle(0xdcecf0, 0.45); g.fillCircle(x, y + r * 0.22, r * 0.66); g.fillRect(x - r * 0.16, y - r * 0.72, r * 0.32, r * 0.5);
    g.fillStyle(c, 1); g.slice(x, y + r * 0.22, r * 0.58, -0.15, Math.PI + 0.15, false); g.fillPath(); g.fillStyle(lit(c, 0.45), 1); g.fillEllipse(x, y + r * 0.17 + Math.sin(t * 2 + seed) * r * 0.02, r * 1.12, r * 0.2);
    g.fillStyle(0x9a6a3a, 1); g.fillRoundedRect(x - r * 0.2, y - r, r * 0.4, r * 0.32, r * 0.07); g.fillStyle(0xffffff, 0.75); g.fillEllipse(x - r * 0.34, y, r * 0.14, r * 0.4);
  },
  log(g, x, y, r, c, seed) {
    const rng = mulberry(seed);
    for (const [dx, dy] of [[-0.3, 0.34], [0.34, 0.36], [0.02, -0.26]]) {
      const cx = x + dx * r, cy = y + dy * r, q = r * 0.42;
      g.fillStyle(INK, 1); g.fillCircle(cx, cy, q * 1.14); g.fillStyle(dim(c, 0.35), 1); g.fillCircle(cx, cy, q); g.fillStyle(lit(c, 0.35), 1); g.fillCircle(cx, cy, q * 0.8);
      g.lineStyle(Math.max(1, r * 0.06), dim(c, 0.1), 0.9); g.strokeCircle(cx + rng() * q * 0.1, cy, q * 0.54); g.strokeCircle(cx, cy + rng() * q * 0.1, q * 0.28);
    }
  },
  cloth(g, x, y, r, c, seed) {
    // A bolt, with its end hanging.
    g.fillStyle(INK, 1); g.fillRoundedRect(x - r * 0.92, y - r * 0.62, r * 1.84, r * 0.86, r * 0.36); g.fillStyle(c, 1); g.fillRoundedRect(x - r * 0.84, y - r * 0.54, r * 1.68, r * 0.7, r * 0.3);
    poly(g, [{ x: x - r * 0.3, y: y - r * 0.1 }, { x: x + r * 0.62, y: y - r * 0.1 }, { x: x + r * 0.7, y: y + r * 0.86 }, { x: x + r * 0.3, y: y + r * 0.7 }, { x: x - r * 0.12, y: y + r * 0.9 }, { x: x - r * 0.38, y: y + r * 0.7 }], dim(c, 0.18));
    g.lineStyle(Math.max(1, r * 0.07), lit(c, 0.5), 0.8); for (let i = 0; i < 4; i++) { const k = -0.18 + i * 0.22 + (seed % 3) * 0.02; g.lineBetween(x + r * k, y - r * 0.02, x + r * (k + 0.03), y + r * 0.66); }
    g.fillStyle(lit(c, 0.55), 1); g.fillEllipse(x - r * 0.72, y - r * 0.19, r * 0.24, r * 0.56); g.lineStyle(Math.max(1, r * 0.05), dim(c, 0.3), 1); g.strokeEllipse(x - r * 0.72, y - r * 0.19, r * 0.12, r * 0.3);
  },
  leaf(g, x, y, r, c, seed, t) {
    const sway = Math.sin(t * 1.4 + seed) * 0.05;
    for (const a of [-0.75, 0.75, 0]) {
      const q = a + sway, L = r * (a ? 1.15 : 1.5), ox = x, oy = y + r * 0.72, at = (k: number, w: number): P => ({ x: ox + Math.sin(q) * L * k + Math.cos(q) * w, y: oy - Math.cos(q) * L * k + Math.sin(q) * w });
      const edge = [at(0, 0), at(0.25, r * 0.26), at(0.55, r * 0.34), at(0.8, r * 0.2), at(1, 0), at(0.8, -r * 0.2), at(0.55, -r * 0.34), at(0.25, -r * 0.26)];
      poly(g, grow(edge, at(0.5, 0).x, at(0.5, 0).y, 1.14), INK); poly(g, edge, a ? dim(c, 0.2) : c); poly(g, [at(0.1, 0), at(0.55, r * 0.3), at(0.95, 0)], lit(c, 0.25), 0.8);
      g.lineStyle(Math.max(1, r * 0.07), lit(c, 0.6), 0.9); const s = at(0.05, 0), e = at(0.9, 0); g.lineBetween(s.x, s.y, e.x, e.y);
    }
  },
  scale(g, x, y, r, c, seed, t) {
    for (const [dx, dy, k] of [[-0.36, 0.3, 0.6], [0.36, 0.34, 0.56], [0, -0.16, 0.8]]) {
      const cx = x + dx * r, cy = y + dy * r, q = r * k, pts = [{ x: cx, y: cy - q * 0.8 }, { x: cx + q * 0.72, y: cy - q * 0.3 }, { x: cx + q * 0.56, y: cy + q * 0.5 }, { x: cx, y: cy + q * 0.86 }, { x: cx - q * 0.56, y: cy + q * 0.5 }, { x: cx - q * 0.72, y: cy - q * 0.3 }];
      poly(g, grow(pts, cx, cy, 1.14), INK); poly(g, pts, dim(c, 0.15)); poly(g, grow(pts, cx, cy - q * 0.06, 0.7), c);
      g.fillStyle(0xffffff, 0.35 + 0.3 * Math.sin(t * 3 + dx * 5 + seed)); g.fillEllipse(cx - q * 0.2, cy - q * 0.3, q * 0.3, q * 0.18);
    }
  },
  hide(g, x, y, r, c, seed) {
    const rng = mulberry(seed), pts = Array.from({ length: 12 }, (_, i) => { const a = i * TAU / 12, q = r * (i % 3 === 0 ? 1 : 0.66 + rng() * 0.12); return { x: x + Math.cos(a) * q, y: y + Math.sin(a) * q }; });
    poly(g, grow(pts, x, y, 1.08), INK); poly(g, pts, dim(c, 0.2)); poly(g, grow(pts, x, y, 0.78), c);
    for (let i = 0; i < 7; i++) { const a = rng() * TAU, q = r * 0.5 * rng(); g.fillStyle(dim(c, 0.35), 0.7); g.fillCircle(x + Math.cos(a) * q, y + Math.sin(a) * q, r * (0.05 + rng() * 0.07)); }
    g.lineStyle(Math.max(1, r * 0.06), lit(c, 0.5), 0.9); for (let i = 0; i < 12; i += 3) { const p = pts[i]; g.strokeCircle(x + (p.x - x) * 0.84, y + (p.y - y) * 0.84, r * 0.07); }
  },
  tooth(g, x, y, r, c) {
    const pts = [{ x: x - r * 0.62, y: y - r * 0.72 }, { x: x - r * 0.1, y: y - r * 0.86 }, { x: x + r * 0.56, y: y - r * 0.66 }, { x: x + r * 0.5, y: y + r * 0.1 }, { x: x + r * 0.1, y: y + r * 0.96 }, { x: x - r * 0.2, y: y + r * 0.4 }, { x: x - r * 0.56, y: y }];
    poly(g, grow(pts, x, y, 1.13), INK); poly(g, pts, c); poly(g, [pts[2], pts[3], pts[4], { x: x + r * 0.16, y }], dim(c, 0.22));
    g.fillStyle(0xb07a5a, 1); g.fillEllipse(x - r * 0.03, y - r * 0.72, r * 1.2, r * 0.32); g.lineStyle(Math.max(1, r * 0.05), dim(c, 0.35), 0.8); g.lineBetween(x - r * 0.3, y - r * 0.4, x - r * 0.16, y + r * 0.14);
  },
  heart(g, x, y, r, c, seed, t) {
    const b = 1 + Math.max(0, Math.sin(t * 5 + seed)) * 0.07, q = r * b;
    g.fillStyle(c, 0.18); g.fillCircle(x, y, q * 1.25);
    const pts = [{ x, y: y + q * 0.9 }, { x: x - q * 0.84, y: y - q * 0.02 }, { x: x - q * 0.72, y: y - q * 0.62 }, { x: x - q * 0.3, y: y - q * 0.8 }, { x, y: y - q * 0.42 }, { x: x + q * 0.3, y: y - q * 0.8 }, { x: x + q * 0.72, y: y - q * 0.62 }, { x: x + q * 0.84, y: y - q * 0.02 }];
    poly(g, grow(pts, x, y, 1.13), INK); poly(g, pts, dim(c, 0.2));
    poly(g, [pts[1], pts[2], pts[3], pts[4], { x: x - q * 0.1, y: y + q * 0.1 }], c); poly(g, [pts[4], pts[5], pts[6], { x: x + q * 0.3, y: y - q * 0.1 }], lit(c, 0.3)); poly(g, [pts[0], pts[7], { x: x + q * 0.1, y: y + q * 0.1 }], dim(c, 0.35));
    g.fillStyle(0xffffff, 0.85); g.fillCircle(x - q * 0.4, y - q * 0.44, q * 0.12);
  },
  star(g, x, y, r, c, _s, t) {
    g.fillStyle(c, 0.16); g.fillCircle(x, y, r * (1.1 + Math.sin(t * 4) * 0.08));
    const pts = Array.from({ length: 10 }, (_, i) => { const a = i * TAU / 10 - TAU / 4, q = r * (i % 2 ? 0.46 : 1); return { x: x + Math.cos(a) * q, y: y + Math.sin(a) * q }; });
    poly(g, grow(pts, x, y, 1.14), INK); poly(g, pts, dim(c, 0.15)); for (let i = 0; i < 10; i += 2) poly(g, [pts[i], pts[i + 1], { x, y }], lit(c, 0.35)); g.fillStyle(0xffffff, 0.9); g.fillCircle(x, y, r * 0.17);
  },
  relic(g, x, y, r, c, seed) {
    // A cracked plate with somebody's crest on it.
    g.fillStyle(INK, 1); g.fillCircle(x, y, r * 0.96); g.fillStyle(dim(c, 0.3), 1); g.fillCircle(x, y, r * 0.86); g.fillStyle(c, 1); g.fillCircle(x, y, r * 0.68); g.lineStyle(Math.max(1, r * 0.08), lit(c, 0.4), 1); g.strokeCircle(x, y, r * 0.5);
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + (seed % 5) * 0.2; g.lineBetween(x, y, x + Math.cos(a) * r * 0.44, y + Math.sin(a) * r * 0.44); }
    poly(g, [{ x: x + r * 0.96, y: y - r * 0.5 }, { x: x + r * 0.44, y: y - r * 0.3 }, { x: x + r * 0.7, y: y + r * 0.04 }, { x: x + r, y: y + r * 0.1 }], INK); g.lineStyle(Math.max(1, r * 0.05), INK, 1); g.lineBetween(x + r * 0.44, y - r * 0.3, x - r * 0.1, y + r * 0.1); g.lineBetween(x - r * 0.1, y + r * 0.1, x - r * 0.34, y + r * 0.62);
  },
  dust(g, x, y, r, c, seed) {
    const rng = mulberry(seed);
    poly(g, [{ x: x - r, y: y + r * 0.66 }, { x: x - r * 0.3, y: y - r * 0.4 }, { x: x + r * 0.1, y: y - r * 0.62 }, { x: x + r * 0.5, y: y - r * 0.1 }, { x: x + r, y: y + r * 0.66 }], INK);
    poly(g, [{ x: x - r * 0.84, y: y + r * 0.58 }, { x: x - r * 0.24, y: y - r * 0.28 }, { x: x + r * 0.1, y: y - r * 0.48 }, { x: x + r * 0.42, y }, { x: x + r * 0.84, y: y + r * 0.58 }], c);
    for (let i = 0; i < 12; i++) { const k = rng(), w = (1 - Math.abs(k * 2 - 1)) * r; g.fillStyle(i % 2 ? lit(c, 0.5) : dim(c, 0.3), 1); g.fillCircle(x - r * 0.8 + k * r * 1.6, y + r * 0.5 - rng() * w * 0.8, r * 0.07); }
  },
  petal(g, x, y, r, _c, _s, t) {
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t * 0.3, h = [0xff6a8a, 0xffb04a, 0xffee6a, 0x7aff9a, 0x6ac8ff, 0xc08aff][i]; g.fillStyle(INK, 1); g.fillEllipse(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.86, r * 0.86); g.fillStyle(h, 1); g.fillEllipse(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.72, r * 0.72); }
    g.fillStyle(0xffffff, 1); g.fillCircle(x, y, r * 0.3); g.fillStyle(0xfff0a0, 1); g.fillCircle(x, y, r * 0.2);
  },
  glass(g, x, y, r, c, seed) {
    const rng = mulberry(seed);
    for (let i = 0; i < 4; i++) {
      const a = -TAU / 4 + (i - 1.5) * 0.5, L = r * (0.9 + rng() * 0.5), bx = x + (i - 1.5) * r * 0.26, by = y + r * 0.72, w = r * 0.24, tx = bx + Math.cos(a) * L, ty = by + Math.sin(a) * L;
      const pts = [{ x: bx - w, y: by }, { x: tx - w * 0.3, y: ty + w }, { x: tx, y: ty }, { x: tx + w * 0.5, y: ty + w }, { x: bx + w, y: by }];
      poly(g, grow(pts, bx, (by + ty) / 2, 1.14), INK); poly(g, pts, c, 0.9); poly(g, [pts[0], pts[1], pts[2], { x: bx, y: by }], lit(c, 0.45), 0.85);
    }
  },
  fossil(g, x, y, r, c) {
    g.fillStyle(INK, 1); g.fillCircle(x, y, r); g.fillStyle(0x8a7a64, 1); g.fillCircle(x, y, r * 0.9); g.lineStyle(r * 0.2, c, 1); g.beginPath();
    for (let i = 0; i <= 40; i++) { const k = i / 40, a = k * TAU * 2.1, q = r * (0.1 + k * 0.62), px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.strokePath();
    g.lineStyle(Math.max(1, r * 0.05), 0x6a5a48, 0.8); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.lineBetween(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); }
  },
};

export function drawMat(g: G, id: string, x: number, y: number, r: number, t = 0, dimmed = false): void {
  const m = getMat(id);
  if (!m) { drawSupply(g, id, x, y, r); return; }
  LOOKS[m.look](g, x, y, r * 0.92, dimmed ? 0x3a3644 : m.color, hashStr(id) % 997, t);
}

/** Kegs, bait, kits and socket stones. */
export function drawSupply(g: G, id: string, x: number, y: number, r: number): void {
  const stone = id.startsWith('stone-') ? SOCKETS.find((s) => `stone-${s.id}` === id) : undefined;
  if (stone) {
    const pts = Array.from({ length: 6 }, (_, i) => ({ x: x + Math.cos(i * TAU / 6) * r * 0.8, y: y + Math.sin(i * TAU / 6) * r * 0.8 }));
    poly(g, grow(pts, x, y, 1.16), 0xc8a040); poly(g, pts, stone.color); poly(g, grow(pts, x, y, 0.55), lit(stone.color, 0.45)); g.fillStyle(0xffffff, 0.9); g.fillCircle(x - r * 0.24, y - r * 0.28, r * 0.11);
    return;
  }
  if (id === 'keg') { drawKeg(g, x, y, r); return; }
  if (id === 'patch') {
    g.fillStyle(INK, 1); g.fillRoundedRect(x - r, y - r * 0.5, r * 2, r, r * 0.1); g.fillStyle(0xa08058, 1); g.fillRect(x - r * 0.9, y - r * 0.4, r * 1.8, r * 0.36); g.fillStyle(0x8a6a44, 1); g.fillRect(x - r * 0.9, y + r * 0.02, r * 1.8, r * 0.36);
    g.fillStyle(0xd0d4da, 1); for (const k of [-0.7, 0.7]) { g.fillCircle(x + k * r, y - r * 0.22, r * 0.08); g.fillCircle(x + k * r, y + r * 0.2, r * 0.08); }
    return;
  }
  // A cloth bag of something, tied at the neck.
  const c = ({ groundbait: 0xc8b088, sweetbait: 0xff9ac8, nightbait: 0x8a7af0, bloodbait: 0xd03040, goldbait: 0xffcc3a, lureleaf: 0x9ae05a, feed: 0xb0c84a, chum: 0xc07a6a } as Record<string, number>)[id] ?? 0xaaaaaa;
  g.fillStyle(INK, 1); g.fillEllipse(x, y + r * 0.26, r * 1.7, r * 1.4); g.fillTriangle(x - r * 0.5, y - r * 0.9, x + r * 0.5, y - r * 0.9, x, y);
  g.fillStyle(0xb89a70, 1); g.fillEllipse(x, y + r * 0.26, r * 1.52, r * 1.22); g.fillTriangle(x - r * 0.38, y - r * 0.8, x + r * 0.38, y - r * 0.8, x, y); g.fillStyle(0x8a2a2a, 1); g.fillRoundedRect(x - r * 0.26, y - r * 0.44, r * 0.52, r * 0.16, r * 0.06);
  g.fillStyle(c, 1); g.fillCircle(x, y + r * 0.28, r * 0.42); g.fillStyle(lit(c, 0.5), 1); g.fillCircle(x - r * 0.12, y + r * 0.16, r * 0.13);
}

export function drawKeg(g: G, x: number, y: number, r: number, band = 0x3a3a42, wood = 0xb0783a): void {
  g.fillStyle(INK, 1); g.fillRoundedRect(x - r * 0.7, y - r * 0.8, r * 1.4, r * 1.66, r * 0.34); g.fillStyle(wood, 1); g.fillRoundedRect(x - r * 0.6, y - r * 0.7, r * 1.2, r * 1.46, r * 0.28);
  g.fillStyle(lit(wood, 0.25), 1); g.fillRect(x - r * 0.34, y - r * 0.66, r * 0.2, r * 1.38); g.fillStyle(dim(wood, 0.25), 1); g.fillRect(x + r * 0.26, y - r * 0.66, r * 0.2, r * 1.38);
  g.fillStyle(band, 1); g.fillRect(x - r * 0.64, y - r * 0.42, r * 1.28, r * 0.17); g.fillRect(x - r * 0.64, y + r * 0.32, r * 1.28, r * 0.17);
  g.lineStyle(Math.max(1, r * 0.1), 0xe8dcc0, 1); g.beginPath(); g.moveTo(x, y - r * 0.7); g.lineTo(x + r * 0.18, y - r * 1.02); g.strokePath(); g.fillStyle(0xffc84a, 1); g.fillCircle(x + r * 0.18, y - r * 1.04, r * 0.13);
}

/** A tool, in the metal of its level. */
export const TIER_COLOR = [0x6a6a70, 0xd8a83a, 0xe0d2b8, 0x9ab0d0, 0xc89a3a, 0xffe07a, 0xff2a9a];
export function drawToolIcon(g: G, id: string, x: number, y: number, r: number, lvl = 1): void {
  const c = TIER_COLOR[Math.max(0, Math.min(6, lvl))], wood = 0x8a5a34, w = Math.max(2, r * 0.17);
  const line = (x0: number, y0: number, x1: number, y1: number, col: number, k = 1): void => { g.lineStyle(w * k + 2, INK, 1); g.lineBetween(x + x0 * r, y + y0 * r, x + x1 * r, y + y1 * r); g.lineStyle(w * k, col, 1); g.lineBetween(x + x0 * r, y + y0 * r, x + x1 * r, y + y1 * r); };
  const disc = (dx: number, dy: number, q: number, col: number): void => { g.fillStyle(INK, 1); g.fillCircle(x + dx * r, y + dy * r, q * r + 1.5); g.fillStyle(col, 1); g.fillCircle(x + dx * r, y + dy * r, q * r); };
  switch (id) {
    case 'pickaxe': line(-0.6, 0.8, 0.45, -0.45, wood); g.lineStyle(w * 1.5 + 2, INK, 1); g.beginPath(); g.arc(x - r * 0.02, y + r * 0.1, r * 0.92, -1.5, -0.1); g.strokePath(); g.lineStyle(w * 1.5, c, 1); g.beginPath(); g.arc(x - r * 0.02, y + r * 0.1, r * 0.92, -1.5, -0.1); g.strokePath(); break;
    case 'lamp': case 'shiplamp': disc(0, 0.1, 0.62, dim(c, 0.3)); g.fillStyle(0xfff0a0, 1); g.fillCircle(x, y + r * 0.1, r * 0.42); g.fillStyle(0xffffff, 1); g.fillCircle(x, y + r * 0.1, r * 0.2); g.lineStyle(w, c, 1); g.beginPath(); g.arc(x, y - r * 0.5, r * 0.32, Math.PI, 0); g.strokePath(); g.fillStyle(c, 1); g.fillRect(x - r * 0.5, y + r * 0.66, r, r * 0.22); g.fillRect(x - r * 0.36, y - r * 0.62, r * 0.72, r * 0.16); break;
    case 'pouch': LOOKS.hide(g, x, y + r * 0.1, r * 0.9, 0xb07a5a, 3, 0); drawKeg(g, x, y + r * 0.12, r * 0.44); break;
    case 'collar': g.lineStyle(w * 2 + 2, INK, 1); g.strokeCircle(x, y, r * 0.62); g.lineStyle(w * 2, c, 1); g.strokeCircle(x, y, r * 0.62); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; disc(Math.cos(a) * 0.84, Math.sin(a) * 0.84, 0.09, 0xf0f0f4); } break;
    case 'reel': disc(0, 0, 0.78, dim(c, 0.35)); disc(0, 0, 0.5, c); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; g.fillStyle(INK, 1); g.fillCircle(x + Math.cos(a) * r * 0.63, y + Math.sin(a) * r * 0.63, r * 0.08); } line(0, 0, 0.9, -0.5, c); disc(0.9, -0.5, 0.15, wood); disc(0, 0, 0.13, 0xffffff); break;
    case 'line': g.lineStyle(w * 0.8, lit(c, 0.2), 1); for (const q of [0.35, 0.55, 0.75]) g.strokeEllipse(x, y, r * q * 2, r * q * 1.3); line(0.6, 0.1, 0.5, 0.86, c, 0.5); g.lineStyle(w * 0.8, 0xe8ecf0, 1); g.beginPath(); g.arc(x + r * 0.34, y + r * 0.78, r * 0.17, 0, Math.PI); g.strokePath(); break;
    case 'trap': g.fillStyle(INK, 1); g.fillRoundedRect(x - r * 0.9, y - r * 0.5, r * 1.8, r * 1.2, r * 0.3); for (let i = 0; i < 6; i++) line(-0.75 + i * 0.3, -0.36, -0.75 + i * 0.3, 0.56, i % 2 ? wood : lit(wood, 0.25), 0.7); g.fillStyle(c, 1); g.fillRect(x - r * 0.86, y - r * 0.5, r * 1.72, r * 0.15); g.fillRect(x - r * 0.86, y + r * 0.52, r * 1.72, r * 0.15); disc(0, 0.1, 0.24, 0x1a1a22); break;
    case 'net': g.lineStyle(w * 0.5, lit(c, 0.2), 1); for (let i = -3; i <= 3; i++) { g.lineBetween(x + i * r * 0.28, y - r * 0.7, x + i * r * 0.14, y + r * 0.9); } for (let j = 0; j < 5; j++) { const k = j / 4, hw = 0.86 - k * 0.42; g.lineBetween(x - r * hw, y - r * 0.7 + k * r * 1.5, x + r * hw, y - r * 0.7 + k * r * 1.5); } line(-0.9, -0.72, 0.9, -0.72, wood); break;
    case 'trowel': line(0.5, -0.8, 0.12, -0.14, wood, 1.3); poly(g, [{ x: x + r * 0.34, y: y - r * 0.02 }, { x: x - r * 0.14, y: y - r * 0.3 }, { x: x - r * 0.72, y: y + r * 0.9 }].map((p) => p), INK); poly(g, [{ x: x + r * 0.26, y }, { x: x - r * 0.1, y: y - r * 0.2 }, { x: x - r * 0.6, y: y + r * 0.76 }], c); line(0.1, -0.06, -0.4, 0.5, lit(c, 0.5), 0.3); break;
    case 'can': g.fillStyle(INK, 1); g.fillRoundedRect(x - r * 0.6, y - r * 0.4, r * 1.06, r * 1.16, r * 0.12); g.fillStyle(c, 1); g.fillRoundedRect(x - r * 0.52, y - r * 0.32, r * 0.9, r, r * 0.1); line(0.4, 0.36, 0.94, -0.4, c, 0.9); disc(0.94, -0.44, 0.16, lit(c, 0.3)); g.lineStyle(w, c, 1); g.beginPath(); g.arc(x - r * 0.08, y - r * 0.34, r * 0.42, Math.PI, 0); g.strokePath(); g.fillStyle(0x7ad0ff, 1); for (let i = 0; i < 3; i++) g.fillCircle(x + r * (0.84 + i * 0.1), y + r * (0.02 + i * 0.22), r * 0.07); break;
    case 'jar': LOOKS.jar(g, x, y, r, 0xbfe08a, 0, 0); disc(0, 0.3, 0.26, 0xf0f4d0); g.fillStyle(INK, 1); g.fillCircle(x - r * 0.08, y + r * 0.26, r * 0.05); g.fillCircle(x + r * 0.1, y + r * 0.26, r * 0.05); break;
    case 'sprinkler': line(0, 0.9, 0, -0.1, c, 1.2); line(-0.5, -0.1, 0.5, -0.1, c); for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 9; g.fillStyle(0x8ad8ff, 1); g.fillCircle(x + Math.cos(a) * r * 0.8, y - r * 0.1 + Math.sin(a) * r * 0.72, r * 0.07); } disc(0, -0.12, 0.16, lit(c, 0.4)); break;
    case 'winch': disc(0, 0, 0.66, wood); g.lineStyle(w * 0.7, 0xe0d0a8, 1); for (const q of [0.28, 0.42, 0.56]) g.strokeCircle(x, y, r * q); disc(0, 0, 0.2, c); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4; line(Math.cos(a) * 0.2, Math.sin(a) * 0.2, Math.cos(a) * 0.95, Math.sin(a) * 0.95, c, 0.7); } break;
    case 'compass': disc(0, 0, 0.88, c); disc(0, 0, 0.7, 0xf4ecd8); poly(g, [{ x, y: y - r * 0.58 }, { x: x + r * 0.15, y }, { x: x - r * 0.15, y }], 0xe03a3a); poly(g, [{ x, y: y + r * 0.58 }, { x: x + r * 0.15, y }, { x: x - r * 0.15, y }], 0x3a4a6a); disc(0, 0, 0.08, 0xffffff); break;
    case 'rigging': line(0, 0.95, 0, -0.95, wood); line(-0.7, -0.62, 0.7, -0.62, wood, 0.7); poly(g, [{ x: x - r * 0.62, y: y - r * 0.5 }, { x: x + r * 0.62, y: y - r * 0.5 }, { x: x + r * 0.5, y: y + r * 0.5 }, { x, y: y + r * 0.34 }, { x: x - r * 0.5, y: y + r * 0.5 }], 0x8ab0d8); g.lineStyle(w * 0.5, 0xffe14a, 1); g.beginPath(); g.moveTo(x + r * 0.1, y - r * 0.4); g.lineTo(x - r * 0.14, y); g.lineTo(x + r * 0.12, y - r * 0.02); g.lineTo(x - r * 0.08, y + r * 0.34); g.strokePath(); break;
    case 'bow': case 'cutter': poly(g, [{ x: x - r * 0.9, y: y - r * 0.5 }, { x: x + r, y: y - r * 0.5 }, { x: x - r * 0.1, y: y + r * 0.9 }, { x: x - r * 0.9, y: y + r * 0.5 }], INK); poly(g, [{ x: x - r * 0.8, y: y - r * 0.4 }, { x: x + r * 0.8, y: y - r * 0.4 }, { x: x - r * 0.12, y: y + r * 0.74 }, { x: x - r * 0.8, y: y + r * 0.42 }], id === 'bow' ? 0x9ab0d0 : 0xa08058); line(-0.7, 0, 0.3, 0, id === 'bow' ? 0xe0f0ff : 0x7a7a80, 0.6); break;
    case 'boiler': g.fillStyle(INK, 1); g.fillRoundedRect(x - r * 0.8, y - r * 0.3, r * 1.6, r * 1.1, r * 0.3); g.fillStyle(0xb06a3a, 1); g.fillRoundedRect(x - r * 0.7, y - r * 0.2, r * 1.4, r * 0.9, r * 0.24); line(0.3, -0.3, 0.3, -0.9, 0x6a6a70, 1.4); disc(-0.2, 0.24, 0.26, 0xff8a2a); g.fillStyle(0xd8dce0, 0.8); g.fillCircle(x + r * 0.5, y - r * 0.86, r * 0.16); g.fillCircle(x + r * 0.72, y - r * 0.72, r * 0.12); break;
    default: disc(0, 0, 0.7, c);
  }
}
