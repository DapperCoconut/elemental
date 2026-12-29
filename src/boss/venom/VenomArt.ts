import type Phaser from 'phaser';
import { shadeDark, shadeLight } from '../../elements/kits/ElementVisuals';
import { blob, card, cog, cos, digit, eye, flame, gem, glow, hash, leaf, line, maw, mix, note, poly, sin, spike, zap } from './VenomShapes';
import { TAU, type G, type Pal } from './VenomTypes';

/** Venom himself, the room he keeps under the counter, and what is left of him at the end. */

const INK = 0x07050a, BRASS = 0xc8943a, BONE = 0xe8dcb8;

export interface Seg { x: number; y: number; a: number; r: number }
export interface Pose {
  segs: Seg[]; pal: Pal; id: string; now: number; hard: boolean;
  /** 0–1: jaws open, claws raised, light in his throat, just hit, coming apart. */
  open: number; claws: number; charge: number; hurt: number; rot: number;
  /** Where he is looking. */
  look: number;
  /** Down and panting. */
  spent: boolean;
  /** Growing out of nothing (the intro) or draining away. */
  grown: number;
}

// ── What an element does to his back ───────────────────────────────────

type Coat = (g: G, x: number, y: number, a: number, r: number, i: number, t: number, p: Pal) => void;
/** Two points on his back, either side of the spine. */
const sides = (x: number, y: number, a: number, r: number, k: number, fn: (px: number, py: number, out: number, s: number) => void): void => { for (const s of [-1, 1]) { const q = a + s * (Math.PI / 2); fn(x + cos(q) * r * k, y + sin(q) * r * k, q, s); } };

const COATS: Record<string, Coat> = {
  plain: (g, x, y, a, r, i, _t, p) => { sides(x, y, a, r, 0.5, (px, py, _o, s) => { g.fillStyle(p.dark, 0.7); g.fillCircle(px, py, r * (0.2 + 0.06 * hash(i + s))); g.fillStyle(p.glow, 0.9); g.fillCircle(px, py, r * 0.12); }); },
  fire: (g, x, y, a, r, i, t, p) => { sides(x, y, a, r, 0.55, (px, py, o) => flame(g, px, py, o * 0.4 - Math.PI / 2 * 0.6, r * 1.1, t + i, p.lit, p.glow, 0.9)); line(g, [[x - cos(a) * r * 0.7, y - sin(a) * r * 0.7], [x + sin(i * 9) * 5, y + cos(i * 7) * 5], [x + cos(a) * r * 0.7, y + sin(a) * r * 0.7]], 4, p.hot, 0.8 + 0.2 * sin(t * 6 + i)); },
  water: (g, x, y, a, r, i, t, p) => { sides(x, y, a, r, 0.85, (px, py, o, s) => { const w = o + sin(t * 5 - i) * 0.25 - s * 0.6; poly(g, px, py, w, [[0, -r * 0.4], [r * 1.05, -r * 0.1], [r * 0.7, r * 0.3], [0, r * 0.4]], p.glow, 0.75); line(g, [[px, py], [px + cos(w) * r * 0.9, py + sin(w) * r * 0.9]], 2, 0xffffff, 0.7); }); g.fillStyle(0xffffff, 0.35); g.fillEllipse(x - r * 0.2, y - r * 0.4, r * 0.9, r * 0.25); },
  life: (g, x, y, a, r, i, t, p) => { sides(x, y, a, r, 0.7, (px, py, o) => { leaf(g, px, py, o + 0.5 + sin(t * 2 + i) * 0.12, r * 0.85, p.lit); leaf(g, px, py, o - 0.5, r * 0.75, p.hide); }); if (i % 2 === 0) { for (let k = 0; k < 6; k++) { g.fillStyle(p.glow, 1); g.fillCircle(x + cos((k * TAU) / 6) * r * 0.26, y + sin((k * TAU) / 6) * r * 0.26, r * 0.16); } g.fillStyle(0xffe45a, 1); g.fillCircle(x, y, r * 0.15); } },
  air: (g, x, y, a, r, i, t, p) => { sides(x, y, a, r, 0.8, (px, py, o, s) => { const f = sin(t * 9 - i * 0.6) * 0.3; for (let k = 0; k < 3; k++) poly(g, px, py, o + (k - 1) * 0.42 + f * s, [[0, -r * 0.16], [r * (1.15 - k * 0.12), 0], [0, r * 0.16]], k % 2 ? p.lit : 0xffffff, 0.92); }); },
  earth: (g, x, y, a, r, i, _t, p) => { for (let k = 0; k < 4; k++) { const q = a + (k - 1.5) * 1.3 + hash(i) * 0.4, d = r * 0.42, w = r * (0.36 + hash(i + k) * 0.14), px = x + cos(q) * d, py = y + sin(q) * d; poly(g, px, py, q, [[-w, -w * 0.7], [w * 0.3, -w], [w, 0], [w * 0.4, w], [-w, w * 0.6]], p.dark); poly(g, px - 1.5, py - 2, q, [[-w * 0.8, -w * 0.5], [w * 0.2, -w * 0.8], [w * 0.8, 0], [w * 0.3, w * 0.7], [-w * 0.8, w * 0.4]], p.lit); } if (i % 3 === 0) gem(g, x, y, -Math.PI / 2, r * 0.8, r * 0.2, 0xc88aff); },
  oil: (g, x, y, _a, r, i, t, p) => { for (const [k, c] of [[0.8, 0x7a3aa0], [0.62, 0x2a8a8a], [0.44, 0xb08a2a]] as const) { g.lineStyle(2.4, c, 0.75); g.beginPath(); g.arc(x, y, r * k, 3.3 + sin(t + i) * 0.4, 5.6); g.strokePath(); } for (let k = 0; k < 2; k++) { const d = (t * 0.6 + hash(i + k)) % 1; g.fillStyle(0x020202, 1 - d); g.fillEllipse(x + (k - 0.5) * r, y + r * 0.7 + d * 16, 5, 9); } if (i % 3 === 1) flame(g, x, y - r * 0.4, -Math.PI / 2, r * 0.8, t, p.lit, p.glow, 0.8); },
  shadow: (g, x, y, a, r, i, t, p) => { sides(x, y, a, r, 0.7, (px, py, o, s) => { const w = sin(t * 4 + i + s) * 0.5; line(g, [[px, py], [px + cos(o + w) * r * 0.7, py + sin(o + w) * r * 0.7], [px + cos(o + w * 2) * r * 1.25, py + sin(o + w * 2) * r * 1.25]], r * 0.2, p.dark, 0.85); }); if (i % 2) eye(g, x, y, r * 0.24, a, p.glow, Math.min(1, Math.abs(sin(t * 0.9 + i)) * 2), 1, true); },
  ice: (g, x, y, a, r, i, _t, p) => { sides(x, y, a, r, 0.4, (px, py, o) => gem(g, px, py, o * 1 + (hash(i) - 0.5), r * 1, r * 0.24, p.glow)); gem(g, x, y, a + Math.PI, r * 0.9, r * 0.22, 0xffffff); },
  crystal: (g, x, y, a, r, i, t, p) => { for (let k = -1; k <= 1; k++) gem(g, x, y, a + Math.PI + k * 1.1, r * (1.15 - Math.abs(k) * 0.1), r * 0.28, [p.lit, p.glow, 0xa8ffd8][(i + k + 3) % 3], 0.95); g.fillStyle(0xffffff, 0.4 + 0.4 * sin(t * 4 + i * 2)); g.fillCircle(x, y, 3); },
  growth: (g, x, y, a, r, i, t, p) => { for (let k = 0; k < 4; k++) { const q = a + k * 1.6 + hash(i) * 3, s = r * (0.2 + hash(i * 2 + k) * 0.16) * (1 + sin(t * 3 + k + i) * 0.08), px = x + cos(q) * r * 0.55, py = y + sin(q) * r * 0.55; g.fillStyle(p.dark, 1); g.fillCircle(px, py, s + 2); g.fillStyle(p.glow, 1); g.fillCircle(px, py, s); g.fillStyle(0xffffff, 0.6); g.fillCircle(px - s * 0.3, py - s * 0.3, s * 0.3); } },
  hunt: (g, x, y, a, r, i, _t, p) => { for (let k = 0; k < 7; k++) { const q = a + Math.PI + (k - 3) * 0.42; spike(g, x + cos(q) * r * 0.35, y + sin(q) * r * 0.35, q + (hash(i + k) - 0.5) * 0.3, r * 0.95, r * 0.15, k % 2 ? p.lit : p.dark); } if (i % 2) sides(x, y, a, r, 0.4, (px, py) => line(g, [[px - 6, py - 4], [px + 6, py + 4]], 3, 0xffe0c0, 0.7)); },
  sand: (g, x, y, _a, r, i, t, p) => { cog(g, x, y, r * 0.72, t * (i % 2 ? 1.1 : -1.1), p.lit, 1, 10); g.fillStyle(BONE, 1); g.fillCircle(x, y, r * 0.4); g.lineStyle(2, INK, 1); g.lineBetween(x, y, x + cos(t * 2 + i) * r * 0.32, y + sin(t * 2 + i) * r * 0.32); g.lineBetween(x, y, x + cos(t * 0.3) * r * 0.2, y + sin(t * 0.3) * r * 0.2); },
  gravity: (g, x, y, _a, r, i, t, p) => { g.fillStyle(0x000000, 0.75); g.fillCircle(x, y, r * 0.5); g.lineStyle(2.6, p.glow, 0.9); g.strokeCircle(x, y, r * 0.5); for (let k = 0; k < 2; k++) { const q = t * 2.2 + i + k * Math.PI; g.fillStyle(p.hide, 1); g.fillCircle(x + cos(q) * r * 1.35, y + sin(q) * r * 0.9, r * 0.2); g.fillStyle(p.lit, 1); g.fillCircle(x + cos(q) * r * 1.35 - 2, y + sin(q) * r * 0.9 - 2, r * 0.12); } },
  soul: (g, x, y, _a, r, i, t, p) => { flame(g, x, y - r * 0.3, -Math.PI / 2, r * 1.2, t + i, p.lit, p.glow, 0.7); const o = 0.6 + 0.4 * sin(t * 3 + i); g.fillStyle(0xeef4ff, 0.9); g.fillEllipse(x, y, r * 0.8, r * 0.9); g.fillStyle(p.dark, 1); g.fillEllipse(x - r * 0.17, y - r * 0.1, r * 0.2, r * 0.28); g.fillEllipse(x + r * 0.17, y - r * 0.1, r * 0.2, r * 0.28); g.fillEllipse(x, y + r * 0.22, r * 0.2, r * 0.3 * o); },
  creation: (g, x, y, a, r, i, t, p) => { poly(g, x, y, a, [[-r * 0.5, -r * 0.8], [r * 0.5, -r * 0.8], [r * 0.5, r * 0.8], [-r * 0.5, r * 0.8]], 0x3a3a46); poly(g, x, y, a, [[-r * 0.4, -r * 0.7], [r * 0.4, -r * 0.7], [r * 0.4, r * 0.7], [-r * 0.4, r * 0.7]], p.hide); sides(x, y, a, r, 0.55, (px, py) => { g.fillStyle(0xf0d8a0, 1); g.fillCircle(px, py, 3); }); if (i % 2) cog(g, x, y, r * 0.42, t * 3, p.lit); else { g.fillStyle(p.hot, 0.6 + 0.4 * sin(t * 5)); g.fillCircle(x, y, r * 0.2); } },
  electricity: (g, x, y, a, r, i, t, p) => { sides(x, y, a, r, 0.7, (px, py, o) => { line(g, [[px, py], [px + cos(o) * r * 0.55, py + sin(o) * r * 0.55]], 5, 0x8a94a8); g.fillStyle(p.lit, 1); g.fillCircle(px + cos(o) * r * 0.6, py + sin(o) * r * 0.6, 4.6); }); if (Math.floor(t * 9 + i * 1.7) % 3 === 0) zap(g, x + cos(a + 1.57) * r * 1.3, y + sin(a + 1.57) * r * 1.3, x - cos(a + 1.57) * r * 1.3, y - sin(a + 1.57) * r * 1.3, t + i, p.glow, 2.4); },
  slime: (g, x, y, a, r, i, t, p) => { g.fillStyle(0xe0ffe8, 0.4); g.fillCircle(x, y, r * 0.55); g.fillStyle(p.glow, 1); g.fillCircle(x, y + 1, r * 0.42); g.fillStyle(0xffffff, 0.8); g.fillCircle(x - r * 0.15, y - r * 0.2 + sin(t * 3 + i) * 2, r * 0.1); g.lineStyle(3, BRASS, 1); g.strokeCircle(x, y, r * 0.55); sides(x, y, a, r, 0.8, (px, py, o) => line(g, [[px, py], [px + cos(o + 0.9) * r * 0.6, py + sin(o + 0.9) * r * 0.6]], 5, p.lit, 0.9)); },
  fate: (g, x, y, a, r, i, t, p) => { sides(x, y, a, r, 0.75, (px, py, o, s) => card(g, px, py, o + sin(t * 2 + i) * 0.15, r * 0.95, (i + s) % 2 ? 0xc42a3a : INK)); g.fillStyle(p.glow, 1); g.fillCircle(x, y, r * 0.26); g.lineStyle(2, p.dark, 1); g.strokeCircle(x, y, r * 0.18); },
  sound: (g, x, y, _a, r, i, t, p) => { const k = 1 + Math.max(0, sin(t * 8.5 - i * 0.7)) * 0.16; g.fillStyle(INK, 1); g.fillCircle(x, y, r * 0.7); g.fillStyle(0x4a4450, 1); g.fillCircle(x, y, r * 0.58 * k); g.fillStyle(p.lit, 1); g.fillCircle(x, y, r * 0.28 * k); g.lineStyle(2.5, p.glow, 0.9); g.strokeCircle(x, y, r * 0.7); if (i % 3 === 0) note(g, x + sin(t * 2 + i) * 12, y - r - ((t * 22) % 26), 7, p.glow, 0.8); },
  light: (g, x, y, a, r, i, t, p) => { glow(g, x, y, r * 1.7, p.lit, 0.3); sides(x, y, a, r, 0.7, (px, py, o, s) => { for (let k = 0; k < 3; k++) poly(g, px, py, o + (k - 1) * 0.38 + sin(t * 3 - i) * 0.12 * s, [[0, -r * 0.13], [r * 1.2, 0], [0, r * 0.13]], k === 1 ? 0xffffff : p.glow, 0.95); }); },
  magnet: (g, x, y, a, r, i, t, p) => { const c = i % 2 ? p.lit : 0x4a8aff; g.lineStyle(r * 0.34, INK, 1); g.beginPath(); g.arc(x, y, r * 0.55, a - 1.9, a + 1.9); g.strokePath(); g.lineStyle(r * 0.24, c, 1); g.beginPath(); g.arc(x, y, r * 0.55, a - 1.8, a + 1.8); g.strokePath(); for (let k = 0; k < 4; k++) { const q = t * 1.5 + k * 1.57 + i; spike(g, x + cos(q) * r * 1.15, y + sin(q) * r * 1.15, q + Math.PI / 2, 11, 2.6, 0xc8ccd8); } },
  metal: (g, x, y, a, r, _i, _t, p) => { poly(g, x, y, a, [[-r * 0.6, -r * 0.95], [r * 0.55, -r * 0.8], [r * 0.85, 0], [r * 0.55, r * 0.8], [-r * 0.6, r * 0.95], [-r * 0.3, 0]], INK); poly(g, x, y, a, [[-r * 0.45, -r * 0.8], [r * 0.45, -r * 0.68], [r * 0.7, 0], [r * 0.45, r * 0.68], [-r * 0.45, r * 0.8], [-r * 0.18, 0]], p.lit); poly(g, x, y, a, [[-r * 0.45, -r * 0.8], [r * 0.45, -r * 0.68], [r * 0.7, 0], [-r * 0.18, 0]], shadeLight(p.lit, 0.35)); line(g, [[x - cos(a) * r * 0.2, y - sin(a) * r * 0.2], [x + cos(a) * r * 0.66, y + sin(a) * r * 0.66]], 3, p.glow); },
  plasma: (g, x, y, _a, r, i, t, p) => { glow(g, x, y, r * 1.6, p.glow, 0.3); for (let k = 0; k < 2; k++) zap(g, x, y, x + cos(t * 3 + i + k * 3) * r * 1.4, y + sin(t * 3 + i + k * 3) * r * 1.4, t + k, p.glow, 2.4); g.fillStyle(0xffffff, 0.9); g.fillCircle(x, y, r * 0.24 + sin(t * 9 + i) * 2); },
  gunpowder: (g, x, y, a, r, i, t, p) => { sides(x, y, a, r, 0.6, (px, py, o) => { const q = o * 0.6 + a * 0.4; line(g, [[px, py], [px + cos(o) * r * 0.85, py + sin(o) * r * 0.85]], r * 0.42, INK); line(g, [[px, py], [px + cos(o) * r * 0.78, py + sin(o) * r * 0.78]], r * 0.28, 0x6a6474); void q; }); g.fillStyle(0x8a5a30, 1); g.fillCircle(x, y, r * 0.42); g.lineStyle(3, 0x3a3a44, 1); g.strokeCircle(x, y, r * 0.42); if (i % 2) flame(g, x, y, -Math.PI / 2, r * 0.5, t, p.glow, p.hot); },
  echo: (g, x, y, _a, r, i, t, p) => { for (let k = 0; k < 3; k++) { const u = (t * 0.8 + k / 3 + i * 0.13) % 1; g.lineStyle(3, k % 2 ? p.glow : p.lit, 0.8 * (1 - u)); g.strokeCircle(x, y, r * (0.4 + u * 1.2)); } g.fillStyle(p.glow, 1); g.fillCircle(x, y, r * 0.22); },
  rubber: (g, x, y, a, r, i, t, p) => { for (let k = 0; k < 3; k++) { const q = (k - 1) * 0.5; g.lineStyle(r * 0.22, [p.glow, 0xffffff, 0x5ac8ff][(i + k) % 3], 0.95); const u = q * r; g.lineBetween(x + cos(a) * u - sin(a) * r * 0.82, y + sin(a) * u + cos(a) * r * 0.82, x + cos(a) * u + sin(a) * r * 0.82, y + sin(a) * u - cos(a) * r * 0.82); } void t; },
  magic: (g, x, y, _a, r, i, t, p) => { g.fillStyle(p.dark, 0.9); g.fillRect(x - r * 0.55, y - r * 0.55, r * 1.1, r * 1.1); g.lineStyle(2, p.lit, 1); g.strokeRect(x - r * 0.55, y - r * 0.55, r * 1.1, r * 1.1); digit(g, x, y, Math.floor(t * 3 + i * 7) % 10, r * 0.66, p.glow); },
  technology: (g, x, y, a, r, i, t, p) => { poly(g, x, y, a, [[-r * 0.6, -r * 0.6], [r * 0.6, -r * 0.6], [r * 0.6, r * 0.6], [-r * 0.6, r * 0.6]], 0x0a1a1c); sides(x, y, a, r, 0.6, (px, py, o) => { for (let k = -1; k <= 1; k++) line(g, [[px + cos(a) * k * r * 0.35, py + sin(a) * k * r * 0.35], [px + cos(a) * k * r * 0.35 + cos(o) * r * 0.4, py + sin(a) * k * r * 0.35 + sin(o) * r * 0.4]], 3, 0xe8c850); }); g.fillStyle(Math.floor(t * 5 + i * 3) % 3 ? p.glow : 0xff5a5a, 1); g.fillRect(x - r * 0.24, y - r * 0.24, r * 0.48, r * 0.48); },
  silence: (g, x, y, a, r, i, t, p) => { sides(x, y, a, r, 0.7, (px, py, o, s) => { const w = o + sin(t * 2.5 + i + s) * 0.35; const hx = px + cos(w) * r * 0.75, hy = py + sin(w) * r * 0.75; line(g, [[px, py], [hx, hy]], 7, p.dark); for (let k = -1; k <= 1; k++) line(g, [[hx, hy], [hx + cos(w + k * 0.5) * 11, hy + sin(w + k * 0.5) * 11]], 2.6, 0xd8d0c8); }); if (i % 3 === 0) { g.fillStyle(0xf0ece4, 1); g.fillEllipse(x, y, r * 0.7, r * 0.9); g.fillStyle(INK, 1); g.fillEllipse(x - r * 0.15, y - r * 0.1, r * 0.18, r * 0.26); g.fillEllipse(x + r * 0.15, y - r * 0.1, r * 0.18, r * 0.26); g.fillEllipse(x, y + r * 0.22, r * 0.2, r * 0.3); } },
  subterfuge: (g, x, y, a, r, i, t, p) => { for (let k = -1; k <= 1; k++) line(g, [[x + cos(a) * k * r * 0.45 - sin(a) * r * 0.85, y + sin(a) * k * r * 0.45 + cos(a) * r * 0.85], [x + cos(a) * k * r * 0.45 + sin(a) * r * 0.85, y + sin(a) * k * r * 0.45 - cos(a) * r * 0.85]], 2, 0xe8d8d8, 0.55); poly(g, x, y, a, [[-r, 0], [-r * 0.2, -r * 0.18], [r * 0.5, -r * 0.1], [r * 0.5, r * 0.1], [-r * 0.2, r * 0.18]], p.lit); if (i % 3 === 0) { g.fillStyle(p.glow, 1); g.fillCircle(x, y, r * 0.2 + sin(t * 3) * 1); } },
  unstable: (g, x, y, a, r, i, t, p) => { blob(g, x + sin(i * 4) * r * 0.3, y + cos(i * 3) * r * 0.3, r * 0.4, r * 0.34, t * 6, i, INK, 0.8, 0.2); if (i % 2) { for (let k = -1; k <= 1; k++) line(g, [[x + cos(a) * k * r * 0.35 - sin(a) * r * 0.55, y + sin(a) * k * r * 0.35 + cos(a) * r * 0.55], [x + cos(a) * k * r * 0.35 + sin(a) * r * 0.55, y + sin(a) * k * r * 0.35 - cos(a) * r * 0.55]], 4, BONE, 0.9); } if (Math.floor(t * 10 + i * 2.3) % 3 === 0) zap(g, x, y, x + cos(t * 7 + i * 2) * r * 1.8, y + sin(t * 7 + i * 2) * r * 1.8, t + i, p.glow, 2.8); const d = (t * 0.9 + hash(i)) % 1; g.fillStyle(p.lit, 1 - d); g.fillEllipse(x + sin(i * 5) * r * 0.7, y + r * 0.7 + d * 22, 6, 10); },
  flesh: (g, x, y, a, r, i, t, p) => { for (let k = 0; k < 3; k++) { g.lineStyle(2.6, 0x8a1a2a, 0.75); g.beginPath(); g.arc(x + cos(k * 2 + i) * r * 0.4, y + sin(k * 2 + i) * r * 0.4, r * 0.42, k + i, k + i + 2.2); g.strokePath(); } if (i % 2 === 0) { eye(g, x + cos(i) * r * 0.2, y + sin(i) * r * 0.2, r * 0.34, t * 0.9 + i, p.glow, Math.min(1, Math.abs(sin(t * 0.8 + i * 2)) * 3), 1, true); eye(g, x + cos(i + 2.4) * r * 0.6, y + sin(i + 2.4) * r * 0.6, r * 0.17, t + i, 0xb8d84a, Math.min(1, Math.abs(sin(t * 1.3 + i)) * 3)); } else { maw(g, x, y, a + 1.57 + sin(i) * 0.5, r * 1.05, 0.3 + 0.5 * Math.abs(sin(t * 4 + i)), 0x6a121c); eye(g, x + cos(i + 1) * r * 0.65, y + sin(i + 1) * r * 0.65, r * 0.15, t * 1.4, p.glow, 1); } },
};

// ── Him ────────────────────────────────────────────────────────────────

/** Arms with claws, from the first segment behind his head. */
function claws(g: G, p: Pose): void {
  const s = p.segs[1], h = p.segs[0]; if (!s) return;
  const t = p.now / 1000, hot = p.id === 'earth' ? 1.35 : 1;
  for (const e of [-1, 1]) {
    const up = p.claws, base = h.a + e * (1.5 - up * 0.45), ex = s.x + cos(base) * s.r * 1.45, ey = s.y + sin(base) * s.r * 1.45, w = h.a + e * (0.55 - up * 0.75) + sin(t * 2.4 + e) * 0.08, hx = ex + cos(w) * s.r * (0.8 + up * 0.35), hy = ey + sin(w) * s.r * (0.8 + up * 0.35);
    line(g, [[s.x, s.y], [ex, ey], [hx, hy]], 17 * hot, p.pal.dark); line(g, [[s.x, s.y], [ex, ey], [hx, hy]], 11 * hot, p.pal.hide);
    g.fillStyle(p.pal.dark, 1); g.fillCircle(ex, ey, 9 * hot); g.fillCircle(hx, hy, 12.5 * hot); g.fillStyle(p.pal.lit, 1); g.fillCircle(hx, hy, 10 * hot);
    for (let k = -1; k <= 1; k++) { const q = w + k * 0.42 - e * 0.2; spike(g, hx + cos(q) * 7, hy + sin(q) * 7, q, (24 + up * 13) * hot, 4.6 * hot, BONE); }
    if (up > 0.6) for (let k = 0; k < 3; k++) { g.lineStyle(3, 0xffffff, (up - 0.6) * 1.6); g.beginPath(); g.arc(s.x, s.y, s.r * 2.2 + k * 9, w - 0.7, w + 0.5); g.strokePath(); }
  }
}

/** The plague doctor's mask, still on him, sunk into what he turned into. */
function mask(g: G, p: Pose): void {
  const h = p.segs[0], { r, a } = h, c = cos(a), s = sin(a), t = p.now / 1000, P = p.pal, at = (u: number, v: number): [number, number] => [h.x + (u * c - v * s) * r, h.y + (u * s + v * c) * r];
  const flesh = p.id === 'flesh', rot = p.rot;
  // Eyestalks: a slug's, not a man's.
  for (const e of [-1, 1]) {
    const sway = sin(t * 2.2 + e) * 0.12, [bx, by] = at(0.1, e * 0.55), [mx, my] = at(0.45, e * (1.15 + sway)), [ex, ey] = at(0.95, e * (1.2 + sway * 2));
    line(g, [[bx, by], [mx, my], [ex, ey]], r * 0.24, P.dark); line(g, [[bx, by], [mx, my], [ex, ey]], r * 0.15, P.lit);
    eye(g, ex, ey, r * 0.2, p.look, P.glow, p.spent ? 0.25 : (t + e * 0.1) % 4.3 < 0.13 ? 0 : 1, 1, true);
  }
  // His mouth is under the beak: it opens to spit and glows before the laser.
  const [jx, jy] = at(0.72, 0);
  maw(g, jx, jy, a, r * (1.15 + p.open * 0.35), p.open, flesh ? 0x8a1a2a : P.dark);
  if (p.charge > 0.02) { glow(g, jx, jy, r * (0.5 + p.charge * 1.1), P.glow, 0.7 * p.charge); g.fillStyle(0xffffff, p.charge); g.fillCircle(jx, jy, r * 0.32 * p.charge); for (let k = 0; k < 7; k++) { const u = 1 - ((t * 1.8 + k / 7) % 1), q = k * 0.9 + t; g.fillStyle(P.hot, p.charge * (1 - u)); g.fillCircle(jx + cos(q) * r * 2.4 * u, jy + sin(q) * r * 2.4 * u, 3.4); } }
  // Leather across the brow.
  poly(g, h.x, h.y, a, ([[-0.35, -0.72], [0.3, -0.62], [0.52, -0.2], [0.52, 0.2], [0.3, 0.62], [-0.35, 0.72], [-0.5, 0]] as [number, number][]).map(([u, v]) => [u * r, v * r] as const), INK);
  poly(g, h.x, h.y, a, ([[-0.28, -0.62], [0.26, -0.54], [0.44, -0.16], [0.44, 0.16], [0.26, 0.54], [-0.28, 0.62], [-0.4, 0]] as [number, number][]).map(([u, v]) => [u * r, v * r] as const), rot > 0.4 || flesh ? mix(0x4a3a30, P.hide, 0.4) : 0x4a3a30);
  for (const e of [-1, 1]) line(g, [at(-0.3, e * 0.6), at(-0.75, e * 0.72)], 5, 0x2a201a);
  // The beak lifts as he opens up.
  const lift = 1 - p.open * 0.35;
  poly(g, h.x, h.y, a, ([[0.2, -0.3], [1.02 * lift, -0.17], [1.62 * lift, 0], [1.02 * lift, 0.17], [0.2, 0.3]] as [number, number][]).map(([u, v]) => [u * r, v * r] as const), INK);
  poly(g, h.x, h.y, a, ([[0.24, -0.23], [1 * lift, -0.11], [1.5 * lift, 0], [1 * lift, 0.11], [0.24, 0.23]] as [number, number][]).map(([u, v]) => [u * r, v * r] as const), BONE);
  poly(g, h.x, h.y, a, ([[0.24, -0.23], [1 * lift, -0.11], [1.5 * lift, 0], [0.24, 0]] as [number, number][]).map(([u, v]) => [u * r, v * r] as const), shadeLight(BONE, 0.3));
  for (let k = 0; k < 3; k++) { const [x, y] = at((0.45 + k * 0.22) * lift, 0.07); g.fillStyle(0x4a3a30, 1); g.fillCircle(x, y, 1.8); }
  if (rot > 0.3) line(g, [at(0.3, -0.18), at(0.62, 0.05), at(0.8, -0.08), at(1.15, 0.03)], 2.4, INK);
  // Goggles.
  for (const e of [-1, 1]) {
    const [x, y] = at(0.12, e * 0.34), broken = (rot > 0.4 || flesh) && e > 0;
    g.fillStyle(INK, 1); g.fillCircle(x, y, r * 0.3); g.fillStyle(BRASS, 1); g.fillCircle(x, y, r * 0.26); g.fillStyle(shadeLight(BRASS, 0.4), 1); g.fillCircle(x - r * 0.05, y - r * 0.06, r * 0.2);
    if (broken) eye(g, x, y, r * 0.2, p.look, flesh ? 0xff3040 : P.glow, p.spent ? 0.3 : 1);
    else { g.fillStyle(P.dark, 1); g.fillCircle(x, y, r * 0.19); g.fillStyle(P.glow, p.spent ? 0.25 : 0.95); g.fillCircle(x + cos(p.look) * r * 0.05, y + sin(p.look) * r * 0.05, r * 0.13); g.fillStyle(0xffffff, 0.8); g.fillCircle(x - r * 0.06, y - r * 0.07, r * 0.05); }
  }
}

export function drawSlug(g: G, p: Pose): void {
  const t = p.now / 1000, n = p.segs.length, P = p.pal, wob = p.id === 'unstable' || p.id === 'flesh' ? 0.13 : p.id === 'rubber' ? 0.1 : 0.05, coat = COATS[p.id] ?? COATS.plain, show = Math.max(1, Math.ceil(n * p.grown));
  g.fillStyle(INK, 0.4); for (let i = 0; i < show; i++) { const s = p.segs[i]; g.fillEllipse(s.x, s.y + s.r * 0.5, s.r * 2.4, s.r * 1.7); }
  // The skirt of the foot, rippling back along him.
  for (let i = show - 1; i >= 0; i--) { const s = p.segs[i], w = 1.17 + sin(t * 7 - i * 0.9) * 0.05; blob(g, s.x, s.y + 2, s.r * w + 3, s.r * w + 3, t * 3, i, INK, 1, wob); }
  for (let i = show - 1; i >= 0; i--) { const s = p.segs[i], w = 1.17 + sin(t * 7 - i * 0.9) * 0.05; blob(g, s.x, s.y + 2, s.r * w, s.r * w, t * 3, i, shadeDark(P.hide, 0.3), 1, wob); }
  if (show > 2) claws(g, p);
  for (let i = show - 1; i >= 0; i--) {
    const s = p.segs[i], hit = p.hurt, body = mix(i % 2 ? P.hide : mix(P.hide, P.lit, 0.22), 0xffffff, hit * 0.6);
    blob(g, s.x, s.y, s.r, s.r, t * 3, i, body, 1, wob);
    g.fillStyle(mix(P.lit, 0xffffff, hit * 0.5), 0.55); g.fillEllipse(s.x - s.r * 0.12, s.y - s.r * 0.24, s.r * 1.4, s.r * 1.1);
    g.fillStyle(P.glow, 0.28); g.fillEllipse(s.x - s.r * 0.2, s.y - s.r * 0.4, s.r * 0.9, s.r * 0.5);
    if (i > 0) coat(g, s.x, s.y, s.a, s.r, i, t, P);
  }
  mask(g, p);
  // The end of him: a stinger, or what is left of one.
  const e = p.segs[show - 1]; if (show === n) { const q = e.a + Math.PI + sin(t * 4) * 0.3; spike(g, e.x + cos(q) * e.r * 0.5, e.y + sin(q) * e.r * 0.5, q, 26, 7, p.id === 'flesh' ? P.lit : BONE); }
  if (p.spent) for (let k = 0; k < 4; k++) { const u = (t * 0.8 + k / 4) % 1, h = p.segs[0]; g.fillStyle(0xffffff, 0.5 * (1 - u)); g.fillCircle(h.x + cos(h.a) * h.r * (1.2 + u) + sin(k * 3) * 8, h.y + sin(h.a) * h.r * (1.2 + u) - u * 16, 4 + u * 7); }
}

// ── The basement ───────────────────────────────────────────────────────

/** Painted once under everything: wet stone, the drain, his webs, and everybody he has already dealt with. */
export function paintBasement(g: G, W: number, H: number, hard: boolean): void {
  const stone = hard ? 0x1a1014 : 0x141a14, lit = hard ? 0x2c1a20 : 0x202a1e, slime = hard ? 0x8a2a3a : 0x5ab83a, silk = hard ? 0xc8a8a8 : 0xb8c8b0;
  g.fillStyle(0x060806, 1); g.fillRect(0, 0, W, H);
  for (let r = 0; r < 11; r++) for (let c = -1; c < 13; c++) { const x = c * 82 + (r % 2) * 41, y = r * 60, k = hash(r * 31 + c * 7); g.fillStyle(mix(stone, lit, k), 1); g.fillRoundedRect(x + 1.5, y + 1.5, 79, 57, 7); g.fillStyle(0xffffff, 0.02 + k * 0.02); g.fillRoundedRect(x + 4, y + 4, 73, 14, 6); if (k > 0.72) line(g, [[x + 12, y + 8], [x + 26 + k * 10, y + 28], [x + 20, y + 50]], 2, 0x070a07, 0.8); }
  // Old acid, soaked in.
  for (let i = 0; i < 15; i++) { const x = hash(i * 3) * W, y = 40 + hash(i * 7) * 530, r = 18 + hash(i) * 46; blob(g, x, y, r, r * 0.6, 0, i, 0x050a05, 0.6, 0.2); blob(g, x, y, r * 0.8, r * 0.46, 0, i, slime, 0.1, 0.2); }
  // The drain he came up through.
  g.fillStyle(0x030403, 1); g.fillEllipse(W / 2, 300, 176, 126); g.lineStyle(7, 0x2e3a30, 1); g.strokeEllipse(W / 2, 300, 176, 126); g.lineStyle(5, 0x2e3a30, 1); for (let i = -3; i <= 3; i++) { const h = 62 * Math.sqrt(1 - (i / 4) ** 2); g.lineBetween(W / 2 + i * 22, 300 - h, W / 2 + i * 22, 300 + h); }
  glow(g, W / 2, 300, 80, slime, 0.14);
  // Walls: brick, pipes, shelves of jars.
  g.fillStyle(0x0a0d0a, 1); g.fillRect(0, 0, W, 30); g.fillRect(0, H - 62, W, 62); g.fillRect(0, 0, 26, H); g.fillRect(W - 26, 0, 26, H);
  for (let x = 0; x < W; x += 34) for (let y = 0; y < 2; y++) { g.fillStyle(mix(lit, 0x000000, 0.25 + hash(x + y) * 0.3), 1); g.fillRect(x + (y % 2) * 17, y * 14 + 1, 31, 12); g.fillRect(x + (y % 2) * 17, H - 60 + y * 14, 31, 12); }
  for (let y = 30; y < H - 60; y += 20) for (const x of [1, W - 24]) { g.fillStyle(mix(lit, 0x000000, 0.25 + hash(x + y) * 0.3), 1); g.fillRect(x, y, 23, 18); }
  for (const [x, y, l, c] of [[90, 12, 250, 0x4a5a48], [560, 16, 300, 0x5a4a30]] as const) { g.fillStyle(INK, 1); g.fillRect(x, y - 6, l, 14); g.fillStyle(c, 1); g.fillRect(x, y - 5, l, 11); g.fillStyle(0xffffff, 0.18); g.fillRect(x, y - 4, l, 3); for (let k = 0; k <= l; k += l / 3) { g.fillStyle(mix(c, 0x000000, 0.3), 1); g.fillRect(x + k - 6, y - 8, 12, 17); } line(g, [[x + l * 0.5, y + 6], [x + l * 0.5, y + 24], [x + l * 0.5 + 2, y + 40]], 4, slime, 0.55); }
  // Webs across every corner, and a few strung over the floor.
  const web = (x: number, y: number, a0: number, a1: number, len: number, al: number): void => { const n = 6; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; line(g, [[x, y], [x + cos(a) * len, y + sin(a) * len]], 1.6, silk, al); } for (let k = 1; k < 8; k++) { const pts: [number, number][] = []; for (let i = 0; i <= n * 4; i++) { const a = a0 + ((a1 - a0) * i) / (n * 4), sag = 1 - 0.1 * Math.abs(sin((i / 4) * Math.PI)); pts.push([x + cos(a) * ((len * k) / 8) * sag, y + sin(a) * ((len * k) / 8) * sag]); } line(g, pts, 1.2, silk, al * 0.85); } };
  web(20, 24, 0, Math.PI / 2, 210, 0.4); web(W - 20, 24, Math.PI / 2, Math.PI, 230, 0.4); web(20, H - 60, -Math.PI / 2, 0, 190, 0.36); web(W - 20, H - 60, Math.PI, Math.PI * 1.5, 215, 0.36); web(W / 2, 24, 0.25, Math.PI - 0.25, 90, 0.26);
  // Bundles: one still has its hat on.
  const bundle = (x: number, y: number, h: number, tilt: number, hat: boolean): void => { line(g, [[x, y - h], [x, 22]], 1.4, silk, 0.5); const q = Math.PI / 2 + tilt; poly(g, x, y, q, [[-h * 0.9, 0], [-h * 0.6, -h * 0.34], [h * 0.4, -h * 0.4], [h * 0.9, 0], [h * 0.4, h * 0.4], [-h * 0.6, h * 0.34]], 0x3a4238); poly(g, x - 2, y, q, [[-h * 0.8, 0], [-h * 0.55, -h * 0.26], [h * 0.36, -h * 0.3], [h * 0.8, 0], [h * 0.36, h * 0.2], [-h * 0.55, h * 0.2]], 0x9aa694); for (let k = -3; k <= 3; k++) line(g, [[x - h * 0.34, y + k * h * 0.2 - 4], [x + h * 0.34, y + k * h * 0.2 + 5]], 1.5, 0x5a6656, 0.9); if (hat) { g.fillStyle(0x5a3a1e, 1); g.fillEllipse(x, y - h * 0.72, h * 1.1, h * 0.26); g.fillRect(x - h * 0.28, y - h * 1.06, h * 0.56, h * 0.36); } };
  bundle(66, 118, 30, 0.05, false); bundle(W - 74, 132, 34, -0.06, true); bundle(W - 122, 92, 22, 0.1, false); bundle(118, 84, 20, 0, false);
  // Bones, jars, a table he used to work at.
  for (let i = 0; i < 9; i++) { const x = 50 + hash(i * 11) * (W - 100), y = 70 + hash(i * 13) * 460, a = hash(i) * TAU; line(g, [[x, y], [x + cos(a) * 18, y + sin(a) * 18]], 4, 0x8a8a72, 0.6); g.fillStyle(0x8a8a72, 0.6); for (const [u, v] of [[x, y], [x + cos(a) * 18, y + sin(a) * 18]]) { g.fillCircle(u - 2, v - 2, 3); g.fillCircle(u + 2, v + 2, 3); } }
  for (const [x, y] of [[64, 520], [W - 70, 516], [W - 96, 528], [90, 530], [44, 508]] as const) { g.fillStyle(INK, 0.6); g.fillEllipse(x, y + 14, 26, 9); g.fillStyle(0x2a4a34, 0.9); g.fillRoundedRect(x - 10, y - 12, 20, 26, 5); g.fillStyle(slime, 0.8); g.fillRoundedRect(x - 8, y - 2, 16, 14, 4); g.fillStyle(0xffffff, 0.35); g.fillRect(x - 7, y - 9, 3, 18); g.fillStyle(0x6a4a2a, 1); g.fillRect(x - 6, y - 17, 12, 6); }
  if (hard) for (let i = 0; i < 6; i++) { const x = 60 + hash(i * 17) * (W - 120), y = 60 + hash(i * 19) * 480; eye(g, x, y, 6 + hash(i) * 5, i, 0xd84a4a, 0.7, 0.55, true); }
  // Edges fall away into the dark.
  for (let i = 0; i < 9; i++) { g.lineStyle(26, 0x000000, 0.075); g.strokeRect(i * 9, i * 7, W - i * 18, H - 40 - i * 14); }
}

/** Eggs in the corners that breathe, drips, and eyes in the webs. Redrawn every frame, so it stays small. */
export function drawAmbience(g: G, W: number, now: number, p: Pal): void {
  const t = now / 1000;
  for (const [x, y, s] of [[40, 300, 1], [W - 42, 330, 1.2], [58, 410, 0.8], [W - 40, 228, 0.8]] as const) { const k = 1 + sin(t * 1.6 + x) * 0.05; g.fillStyle(INK, 0.8); g.fillEllipse(x, y, 28 * s * k, 36 * s * k); g.fillStyle(mix(0x9aa694, p.lit, 0.3), 0.75); g.fillEllipse(x, y, 23 * s * k, 31 * s * k); g.fillStyle(p.dark, 0.5); g.fillCircle(x + sin(t * 2 + y) * 3, y + 3, 7 * s); }
  for (let i = 0; i < 7; i++) { const k = (t * 0.45 + hash(i * 3)) % 1.4, x = 70 + hash(i) * (W - 140); if (k < 1) { g.fillStyle(p.lit, 0.55); g.fillEllipse(x, 28 + k * k * 90, 4, 9); } else { g.lineStyle(1.6, p.lit, 1.4 - k); g.strokeEllipse(x, 118, (k - 1) * 60, (k - 1) * 24); } }
  for (const [x, y] of [[74, 62], [W - 92, 66], [58, 540], [W - 60, 544]] as const) { const b = (t + x) % 5 < 0.2 ? 0 : 0.75; for (const [u, v] of [[-7, 0], [7, 0], [-3, -6], [3, -6]] as const) { g.fillStyle(p.glow, b * 0.8); g.fillCircle(x + u, y + v, 2.2); } }
}

/** An element on its way into him. */
export function drawMorsel(g: G, x: number, y: number, r: number, p: Pal, id: string, now: number, picked: number): void {
  const t = now / 1000;
  glow(g, x, y, r * (1.8 + picked), p.glow, 0.35 + picked * 0.3); g.fillStyle(p.dark, 1); g.fillCircle(x, y, r + 3); g.fillStyle(p.hide, 1); g.fillCircle(x, y, r); g.fillStyle(p.lit, 0.7); g.fillEllipse(x - r * 0.15, y - r * 0.25, r * 1.3, r);
  (COATS[id] ?? COATS.plain)(g, x, y, -Math.PI / 2, r * 0.8, 2, t, p); g.lineStyle(2.4 + picked * 3, p.hot, 0.8); g.strokeCircle(x, y, r + 3 + picked * (3 + sin(t * 20) * 3));
}

// ── The end of the hard fight ──────────────────────────────────────────

/** Venom as he is upstairs, lying in it. `white` 0–1 as he is spared, `gone` 0–1 as he is not. */
export function drawFallen(g: G, x: number, y: number, now: number, k: number, white: number, gone: number): void {
  const t = now / 1000, coat = mix(0x2f7a22, 0xf4f6ff, white), dark = mix(0x123a10, 0xaab4d0, white), al = 1 - gone;
  blob(g, x, y + 24, 150 * k, 62 * k, t * 0.3, 1, 0x2a0406, 0.95 * (1 - white * 0.8), 0.14, 24); blob(g, x - 8, y + 22, 128 * k, 50 * k, t * 0.3, 1, 0x7a0e16, 0.95 * (1 - white * 0.8), 0.14, 24); blob(g, x - 24, y + 16, 60 * k, 16 * k, t * 0.4, 2, 0xc83040, 0.5 * (1 - white * 0.8), 0.2);
  for (let i = 0; i < 9; i++) { const q = i * 0.7, d = (150 + hash(i) * 70) * k; g.fillStyle(0x7a0e16, 0.8 * (1 - white * 0.8)); g.fillEllipse(x + cos(q) * d, y + 24 + sin(q) * d * 0.42, 6 + hash(i * 3) * 12, 4 + hash(i * 3) * 6); }
  if (al <= 0) return;
  const br = sin(t * 2.2) * 1.5, r = 27;
  g.fillStyle(INK, 0.4 * al); g.fillEllipse(x, y + 26, 84, 22);
  // Coat spread under him, one hand reaching, one holding his side.
  poly(g, x, y + 8, 0.12, [[-46, 16], [-22, -20], [24, -20], [46, 20], [16, 26], [-14, 28]], mix(0x1c1a22, 0xe8ecfa, white), al); poly(g, x, y + 6, 0.12, [[-36, 14], [-18, -16], [20, -16], [36, 16], [10, 20]], mix(0x33303c, 0xffffff, white), al);
  g.fillStyle(dark, al); g.fillCircle(x, y + br * 0.4, r + 2.5); g.fillStyle(coat, al); g.fillCircle(x, y + br * 0.4, r); g.fillStyle(0xffffff, 0.22 * al); g.fillEllipse(x - 8, y - 12, 24, 13);
  for (const [hx, hy] of [[x - 46, y + 20 + sin(t * 1.4) * 2], [x + 16, y + 18]] as const) { g.fillStyle(dark, al); g.fillCircle(hx, hy, 10); g.fillStyle(coat, al); g.fillCircle(hx, hy, 8); }
  if (white > 0.5) { const hood = (white - 0.5) * 2; g.fillStyle(0xe8ecfa, hood * al); g.slice(x, y - 4, r + 6, Math.PI * 1.02, -0.06, false); g.fillPath(); g.fillStyle(0x6ad88a, hood * al); g.fillCircle(x, y + 24, 5); }
  // The mask, cracked, one lens out.
  poly(g, x, y - 2, 0.35, [[2, -8], [30, -4], [46, 3], [30, 8], [2, 9]], INK, al); poly(g, x, y - 2, 0.35, [[4, -6], [30, -2], [42, 3], [30, 5], [4, 7]], mix(BONE, 0xffffff, white), al); line(g, [[x + 10, y - 1], [x + 20, y + 8], [x + 29, y + 5]], 2, INK, al * (1 - white));
  for (const e of [-1, 1]) { const ex = x + e * 10 - 1, ey = y - 6; g.fillStyle(INK, al); g.fillCircle(ex, ey, 9.4); g.fillStyle(mix(BRASS, 0xd8dcf0, white), al); g.fillCircle(ex, ey, 8); g.fillStyle(0x0a140a, al); g.fillCircle(ex, ey, 5.8); if (e < 0 || white > 0.6) { g.fillStyle(0x9cff4a, al * (0.45 + 0.35 * sin(t * 2))); g.fillCircle(ex, ey, 3.6); } else { g.lineStyle(1.5, 0xd8e0d0, al); g.lineBetween(ex - 5, ey - 3, ex + 4, ey + 4); g.lineBetween(ex + 3, ey - 5, ex - 1, ey + 5); } }
}
/** For the art check. */
export const COAT_IDS = Object.keys(COATS);
export type VenomLayer = Phaser.GameObjects.Graphics;
