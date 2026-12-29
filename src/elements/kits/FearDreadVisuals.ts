import Phaser from 'phaser';
import { TAU, easeOut } from './ElementVisuals';
import { FEAR, FearColorFn, bolt, drawMask, hash, shadowBlob } from './FearVisuals';

/**
 * What Fear's upgrades and mastery look like: the phantom that shoots, the chain on the cage, the scream trap, the
 * wail with the soul it tears out, and the thing Fear turns into when nobody is near enough to see it clearly.
 */

type G = Phaser.GameObjects.Graphics;
export const DREAD = Object.freeze({
  ghast: 0x4fc4ff, ghastHot: 0xdcf6ff, ghastDeep: 0x0f3f78, ghastMist: 0x2a7fc0,
  flesh: 0x24123a, fleshLit: 0x7a4ab4, sac: 0x3b1450, sacLit: 0x7a3a94, sacHot: 0xc98ad8, iris: 0x7fe0ff, pupil: 0x05030a,
});
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** One tapering arm of it, from (x, y) out along `ang`, curling as it goes, suckers on the inside. */
export function tentacle(g: G, tint: FearColorFn, x: number, y: number, ang: number, len: number, w: number, t: number, seed: number, alpha: number): void {
  if (len < 3) return;
  const n = 11, curl = Math.sin(t * 0.9 + seed * 5) * 0.8 + (hash(seed, 3) - 0.5) * 1.6;
  let px = x, py = y, a = ang; const pts: [number, number, number, number][] = [[x, y, ang, w]];
  for (let i = 1; i <= n; i++) { const k = i / n; a = ang + curl * k * k + Math.sin(t * 2.3 + seed * 9 - k * 4.5) * 0.42 * k; px += Math.cos(a) * (len / n); py += Math.sin(a) * (len / n); pts.push([px, py, a, w * (1 - k * 0.88)]); }
  for (const [color, grow] of [[FEAR.ink, 1.6], [DREAD.flesh, 0]] as const) for (let i = 1; i < pts.length; i++) { const [ax, ay, , aw] = pts[i - 1], [bx, by] = pts[i]; g.lineStyle(aw + grow, tint(color), alpha); g.lineBetween(ax, ay, bx, by); g.fillStyle(tint(color), alpha); g.fillCircle(bx, by, (pts[i][3] + grow) / 2); }
  for (let i = 1; i < pts.length - 1; i++) { const [bx, by, ba, bw] = pts[i]; g.lineStyle(Math.max(1, bw * 0.26), tint(DREAD.fleshLit), 0.95 * alpha); g.lineBetween(pts[i - 1][0] + Math.sin(pts[i - 1][2]) * bw * 0.28, pts[i - 1][1] - Math.cos(pts[i - 1][2]) * bw * 0.28, bx + Math.sin(ba) * bw * 0.28, by - Math.cos(ba) * bw * 0.28); if (bw > 2.6 && i % 2 === 0) { g.fillStyle(tint(DREAD.sacLit), 0.9 * alpha); g.fillCircle(bx - Math.sin(ba) * bw * 0.3, by + Math.cos(ba) * bw * 0.3, bw * 0.17); } }
}

/** A swollen sac of night sky, veined, breathing, and now and then an eye opens in it. */
export function goitre(g: G, tint: FearColorFn, x: number, y: number, r: number, t: number, seed: number, look: number, alpha: number): void {
  if (r < 1.5) return;
  const b = r * (1 + 0.07 * Math.sin(t * 2.1 + seed * 7));
  g.fillStyle(tint(FEAR.ink), alpha); g.fillCircle(x, y, b + 1.3); g.fillStyle(tint(DREAD.sac), alpha); g.fillCircle(x, y, b);
  g.fillStyle(tint(DREAD.sacLit), 0.55 * alpha); g.fillCircle(x - b * 0.22, y - b * 0.26, b * 0.62); g.fillStyle(tint(DREAD.sacHot), 0.55 * alpha); g.fillCircle(x - b * 0.4, y - b * 0.45, b * 0.2);
  for (let i = 0; i < 4; i++) { const a = hash(seed, i) * TAU; g.lineStyle(0.9, tint(DREAD.flesh), 0.8 * alpha); g.lineBetween(x + Math.cos(a) * b * 0.95, y + Math.sin(a) * b * 0.95, x + Math.cos(a + 0.5) * b * 0.45, y + Math.sin(a + 0.5) * b * 0.45); }
  for (let i = 0; i < 5; i++) { const tw = 0.5 + 0.5 * Math.sin(t * 3 + i * 2.1 + seed); g.fillStyle(tint(DREAD.ghastHot), 0.75 * tw * alpha); g.fillCircle(x + (hash(seed, i + 10) - 0.5) * b * 1.3, y + (hash(seed, i + 20) - 0.5) * b * 1.3, 0.8); }
  const open = clamp01(Math.sin(t * 0.8 + seed * 11) * 2.2 + 0.7); if (open < 0.05 || b < 5) return;
  const ew = b * 0.6, eh = b * 0.42 * open; g.fillStyle(tint(FEAR.mask), alpha); g.fillEllipse(x, y, ew * 2, eh * 2); g.fillStyle(tint(DREAD.iris), alpha); g.fillCircle(x + Math.cos(look) * ew * 0.35, y + Math.sin(look) * eh * 0.3, Math.min(eh, ew * 0.5)); g.fillStyle(tint(DREAD.pupil), alpha); g.fillEllipse(x + Math.cos(look) * ew * 0.4, y + Math.sin(look) * eh * 0.3, ew * 0.24, eh * 1.3);
}

/** Behind the body: the arms, and the dark they come out of. `k` 0 beside them, 1 far away. */
export function drawDreadBack(g: G, tint: FearColorFn, x: number, y: number, k: number, t: number, seed: number, alpha: number): void {
  shadowBlob(g, x, y, 30 + 24 * k, 28 + 22 * k, seed + 5, t, 0.09, tint(FEAR.ink), (0.24 + 0.3 * k) * alpha);
  const n = 5 + Math.round(k * 5);
  for (let i = 0; i < n; i++) { const grown = i < 5 ? 1 : clamp01(k * 6 - (i - 5) * 0.8), a = (i / n) * TAU + 0.3 + Math.sin(t * 0.5 + i) * 0.16; tentacle(g, tint, x + Math.cos(a) * 13, y + Math.sin(a) * 12, a, (19 + 47 * k + hash(seed, i) * 13) * grown, 6 + 5.5 * k, t, seed + i * 1.7, alpha); }
}
/** On the body: the swellings. */
export function drawDreadFront(g: G, tint: FearColorFn, x: number, y: number, k: number, t: number, seed: number, look: number, alpha: number): void {
  const spots: [number, number, number][] = [[2.5, 19, 6.5], [0.65, 18, 4.5], [3.75, 19, 4.5], [5.5, 19, 4], [1.65, 21, 4], [4.6, 22, 3.5]];
  spots.forEach(([a, d, r], i) => goitre(g, tint, x + Math.cos(a) * (d + 3 * k), y + Math.sin(a) * (d + 3 * k), i < 2 ? r + 5 * k : (r + 5.5 * k) * clamp01(k * 3 - (i - 2) * 0.5), t, seed + i * 3.1, look, alpha));
}

/** The one that stays behind and screams. */
export function drawPhantom(g: G, tint: FearColorFn, x: number, y: number, ang: number, glow: number, open: number, t: number, alpha: number): void {
  for (let i = 0; i < 5; i++) { const f = (t * 0.6 + i / 5) % 1; shadowBlob(g, x + Math.sin(t * 2 + i * 2) * 8, y + 4 - f * 34, 9 * (1 - f) + 2, 8 * (1 - f) + 2, i, t, 0.1, tint(FEAR.purpleDeep), 0.5 * (1 - f) * alpha); }
  shadowBlob(g, x, y + 2, 21, 20, 4, t * 1.6, 0.1, tint(FEAR.purpleDeep), 0.55 * alpha); shadowBlob(g, x, y + 1, 16, 15, 9, t * 1.6, 0.1, tint(FEAR.ink), 0.6 * alpha);
  drawMask(g, tint, x, y, 1.05, ang, glow, open, 0.82 * alpha, t);
}

/** Links from the hand to the cage's roof, hanging slack unless it is being pulled. */
export function drawChain(g: G, tint: FearColorFn, x1: number, y1: number, x2: number, y2: number, taut: number, alpha: number): void {
  const d = Math.hypot(x2 - x1, y2 - y1), n = Math.max(3, Math.round(d / 11)), sag = (1 - taut) * Math.min(60, d * 0.2) + 3; let px = x1, py = y1;
  for (let i = 1; i <= n; i++) { const k = i / n, x = x1 + (x2 - x1) * k, y = y1 + (y2 - y1) * k + Math.sin(Math.PI * k) * sag; g.lineStyle(i % 2 ? 5 : 3.4, tint(FEAR.ink), alpha); g.lineBetween(px, py, x, y); g.lineStyle(i % 2 ? 2.8 : 1.6, tint(i % 2 ? FEAR.rustLit : FEAR.steel), alpha); g.lineBetween(px, py, x, y); px = x; py = y; }
  g.lineStyle(3, tint(FEAR.steel), alpha); g.strokeCircle(x2, y2, 6);
}

/** The scream trap, waiting: a face stretched over the floor with its mouth just shut. */
export function drawScreamTrap(ground: G, tint: FearColorFn, x: number, y: number, r: number, t: number, born: number): void {
  const k = easeOut(clamp01(born / 300)), p = 0.5 + 0.5 * Math.sin(t * 4);
  ground.fillStyle(tint(FEAR.purpleDeep), 0.1 * k); ground.fillCircle(x, y, r * k); ground.lineStyle(1.5, tint(FEAR.purple), (0.25 + 0.2 * p) * k); ground.strokeCircle(x, y, r * k);
  shadowBlob(ground, x, y, 34 * k, 27 * k, 3, t, 0.12, tint(FEAR.ink), 0.92);
  ground.fillStyle(tint(FEAR.purple), 0.85 * k); for (const s of [-1, 1]) ground.fillEllipse(x + s * 11, y - 7, 7, 4 + 5 * p);
  ground.fillStyle(tint(FEAR.purpleGlow), k); ground.fillEllipse(x, y + 9, 22, 4 + 5 * p); ground.fillStyle(tint(FEAR.maw), k); ground.fillEllipse(x, y + 9, 17, 1.5 + 4 * p);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + t * 0.4; bolt(ground, x + Math.cos(a) * 32, y + Math.sin(a) * 25, x + Math.cos(a) * (50 + 8 * p), y + Math.sin(a) * (42 + 8 * p), i + Math.floor(t * 6), 5, 1.4, tint(FEAR.purple), 0.6 * k); }
}
/** It goes off. `k` 0 to 1. */
export function drawScream(g: G, tint: FearColorFn, x: number, y: number, r: number, k: number): void {
  for (let i = 0; i < 5; i++) { const f = clamp01(k * 1.7 - i * 0.14); if (f <= 0 || f >= 1) continue; const e = easeOut(f); g.lineStyle(9 * (1 - f) + 1, tint(i % 2 ? FEAR.purple : FEAR.purpleHot), 0.85 * (1 - f)); g.beginPath(); for (let j = 0; j <= 48; j++) { const a = (j / 48) * TAU, w = r * e * (1 + 0.035 * Math.sin(a * 14 + i * 2 + k * 20)); if (j) g.lineTo(x + Math.cos(a) * w, y + Math.sin(a) * w); else g.moveTo(x + Math.cos(a) * w, y + Math.sin(a) * w); } g.strokePath(); }
  const s = 1.7 + 1.6 * easeOut(k), a = clamp01(1.5 - k * 1.6); g.fillStyle(tint(FEAR.ink), 0.85 * a); g.fillEllipse(x, y, 46 * s, 58 * s); g.fillStyle(tint(FEAR.purpleHot), a); for (const q of [-1, 1]) g.fillEllipse(x + q * 11 * s, y - 13 * s, 8 * s, 12 * s); g.fillStyle(tint(FEAR.purple), a); g.fillEllipse(x, y + 12 * s, 17 * s, 26 * s); g.fillStyle(tint(FEAR.maw), a); g.fillEllipse(x, y + 12 * s, 12 * s, 21 * s);
}

/** Drawing breath: motes run into the mouth, and the cone is marked out on the ground. */
export function drawWailCharge(ground: G, air: G, tint: FearColorFn, x: number, y: number, ang: number, half: number, range: number, k: number, t: number): void {
  ground.fillStyle(tint(DREAD.ghastDeep), 0.1 + 0.14 * k); ground.slice(x, y, range, ang - half, ang + half); ground.fillPath(); ground.fillStyle(tint(DREAD.ghast), 0.14 + 0.1 * k); ground.slice(x, y, range * k, ang - half, ang + half); ground.fillPath();
  ground.lineStyle(1.8, tint(DREAD.ghast), 0.55); for (const s of [-1, 1]) ground.lineBetween(x, y, x + Math.cos(ang + s * half) * range, y + Math.sin(ang + s * half) * range);
  for (let i = 0; i < 22; i++) { const f = (t * (0.8 + k) + hash(i, 1)) % 1, a = ang + (hash(i, 2) - 0.5) * 2.6 * half, d = 20 + (1 - f) * (90 + 130 * k); air.lineStyle(1.8, tint(i % 3 ? DREAD.ghast : DREAD.ghastHot), f * (0.4 + 0.6 * k)); air.lineBetween(x + Math.cos(a) * d, y + Math.sin(a) * d, x + Math.cos(a) * (d + 10 * f), y + Math.sin(a) * (d + 10 * f)); }
  const mx = x + Math.cos(ang) * 17, my = y + 4 + Math.sin(ang) * 14, r = 4 + 11 * k + Math.sin(t * 40) * k * 1.5; air.fillStyle(tint(DREAD.ghastMist), 0.35); air.fillCircle(mx, my, r * 1.8); air.fillStyle(tint(DREAD.ghast), 0.8); air.fillCircle(mx, my, r); air.fillStyle(tint(DREAD.ghastHot), 1); air.fillCircle(mx, my, r * 0.5);
}
/** The wail. Faces ride on the front of it. */
export function drawWail(g: G, tint: FearColorFn, x: number, y: number, ang: number, half: number, range: number, k: number, t: number): void {
  const e = easeOut(clamp01(k * 1.5)), a = clamp01(1.6 - k * 1.6); g.fillStyle(tint(DREAD.ghastDeep), 0.4 * a); g.slice(x, y, range * e, ang - half, ang + half); g.fillPath(); g.fillStyle(tint(DREAD.ghast), 0.22 * a); g.slice(x, y, range * e, ang - half * 0.66, ang + half * 0.66); g.fillPath(); g.fillStyle(tint(DREAD.ghastHot), 0.25 * a); g.slice(x, y, range * e * 0.9, ang - half * 0.28, ang + half * 0.28); g.fillPath();
  for (let i = 0; i < 7; i++) { const d = range * e * (1 - i * 0.13); if (d < 24) continue; g.lineStyle(6.5 - i * 0.7, tint(i % 2 ? DREAD.ghast : DREAD.ghastHot), (0.9 - i * 0.1) * a); g.beginPath(); for (let j = 0; j <= 18; j++) { const q = ang - half + (j / 18) * half * 2, w = d + Math.sin(j * 1.9 + t * 30 + i) * 5; if (j) g.lineTo(x + Math.cos(q) * w, y + Math.sin(q) * w); else g.moveTo(x + Math.cos(q) * w, y + Math.sin(q) * w); } g.strokePath(); }
  for (let i = -2; i <= 2; i++) { const q = ang + (i / 2.6) * half, d = range * e * (0.92 - Math.abs(i) * 0.07), fx = x + Math.cos(q) * d, fy = y + Math.sin(q) * d, s = 0.7 + 0.8 * e; g.fillStyle(tint(DREAD.ghastHot), 0.75 * a); g.fillEllipse(fx, fy, 22 * s, 28 * s); g.fillStyle(tint(DREAD.ghastDeep), a); for (const m of [-1, 1]) g.fillEllipse(fx + m * 5 * s, fy - 4 * s, 5 * s, 7 * s); g.fillEllipse(fx, fy + 7 * s, 6.5 * s, 11 * s); }
}

/** A soul out of its body, tied to it by a thread. `left` 1 just torn out, 0 about to pull the body back. */
export function drawSoul(g: G, tint: FearColorFn, x: number, y: number, bx: number, by: number, r: number, t: number, left: number, struck: number): void {
  const fast = left < 0.22 ? 0.55 + 0.45 * Math.sin(t * 26) : 1, d = Math.hypot(bx - x, by - y), n = Math.max(4, Math.round(d / 16)); let px = x, py = y;
  for (let i = 1; i <= n; i++) { const k = i / n, w = Math.sin(k * 9 - t * 8) * 6 * Math.sin(Math.PI * k), nx = x + (bx - x) * k - ((by - y) / (d || 1)) * w, ny = y + (by - y) * k + ((bx - x) / (d || 1)) * w; g.lineStyle(4, tint(DREAD.ghastMist), 0.25); g.lineBetween(px, py, nx, ny); g.lineStyle(1.5, tint(DREAD.ghastHot), 0.7 * fast); g.lineBetween(px, py, nx, ny); px = nx; py = ny; }
  const yy = y + Math.sin(t * 2.4) * 3, a = 0.8 * fast; shadowBlob(g, x, yy, r * 1.35, r * 1.35, 6, t, 0.12, tint(DREAD.ghastMist), 0.28 * fast);
  for (let i = -1; i <= 1; i++) { const q = Math.sin(t * 4 + i * 2) * 4; g.fillStyle(tint(DREAD.ghast), 0.55 * a); g.fillTriangle(x + i * r * 0.55 - r * 0.3, yy + r * 0.5, x + i * r * 0.55 + r * 0.3, yy + r * 0.5, x + i * r * 0.6 + q, yy + r * 1.75); }
  g.fillStyle(tint(DREAD.ghast), 0.6 * a); g.fillCircle(x, yy, r); g.fillStyle(tint(DREAD.ghastHot), 0.55 * a); g.fillCircle(x - r * 0.2, yy - r * 0.25, r * 0.6); g.lineStyle(1.8, tint(DREAD.ghastHot), a); g.strokeCircle(x, yy, r);
  g.fillStyle(tint(DREAD.ghastDeep), 0.95 * fast); for (const s of [-1, 1]) g.fillEllipse(x + s * r * 0.34, yy - r * 0.14, r * 0.3, r * 0.44); g.fillEllipse(x, yy + r * 0.42, r * 0.34, r * (0.46 + 0.08 * Math.sin(t * 9)));
  g.lineStyle(2.4, tint(DREAD.ghastHot), 0.75); g.beginPath(); g.arc(x, yy, r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * clamp01(left), false); g.strokePath();
  if (struck > 0) { g.fillStyle(0xffffff, 0.65 * struck); g.fillCircle(x, yy, r * 1.1); }
}
