import type Phaser from 'phaser';
import type { FishDef } from '../../isles/IslesTypes';
import { drawFish } from '../../isles/art/FishArt';
import { dim, lit, mixC } from '../../isles/art/IsleArt';
import { SNATCHER } from './Kinds';
import { drawThief } from './LegendArt';
import { BEAM, gusting, gustIn, type Reel, SURGE, WARN } from './Reel';

/** The gauge a fish is fought on: a glass of its own water in a wooden frame, with the line filling beside it. */

type G = Phaser.GameObjects.Graphics;
export const GAUGE_H = 264;
const TUBE = 44, X = -TUBE / 2;

/** What it says over the gauge. */
export function reelText(r: Reel, wind: number): string {
  const till = r.surgeAt - r.t;
  if (r.thief) return 'A SNATCHER!';
  if (r.has('surge') && till < WARN) return 'LET GO!';
  if (r.has('heat') && r.heat > 0.6) return 'LET IT COOL';
  if (r.has('ice') && r.iceHi - r.iceLo < 0.5) return 'BREAK THE ICE!';
  if (r.lit) return 'IT CAN SEE THE LINE';
  if (r.has('gust') && gusting(wind)) return 'THE WIND HAS IT';
  return 'HOLD  [E / mouse]';
}

export function drawGauge(g: G, gx: number, gy: number, r: Reel, also: readonly FishDef[], tint: number, wind: number): void {
  const f = r.o.fish, H = GAUGE_H, t = r.t, yOf = (v: number): number => gy + H - v * H, shake = r.shock > 0 ? (Math.random() - 0.5) * 10 * r.shock : 0, on = r.caught && !r.lit, hot = r.progress > 0.8 ? 1 + Math.sin(t * 16) * 0.5 : 1;
  gx += shake;
  // The frame, pegged at the corners, and the water.
  g.fillStyle(0x000000, 0.42); g.fillRoundedRect(gx - 46, gy - 50, 124, H + 78, 16);
  g.fillStyle(0x24160e, 1); g.fillRoundedRect(gx + X - 9, gy - 9, TUBE + 18, H + 18, 15); g.fillStyle(0x7a5030, 1); g.fillRoundedRect(gx + X - 7, gy - 7, TUBE + 14, H + 14, 13); g.fillStyle(0xa87848, 1); g.fillRoundedRect(gx + X - 7, gy - 7, 4, H + 14, 3);
  g.fillStyle(dim(tint, 0.74), 1); g.fillRoundedRect(gx + X, gy, TUBE, H, 9);
  for (let i = 0; i < 7; i++) { g.fillStyle(dim(tint, 0.66 - i * 0.05), 0.55); g.fillRect(gx + X + 1, gy + H - 14 - (i + 1) * H / 8, TUBE - 2, H / 8 - 2 - i * 2); }
  for (let i = 0; i < 6; i++) { const q = (t * 0.22 + i * 0.173) % 1; g.lineStyle(1, lit(tint, 0.5), 0.4 * Math.sin(q * Math.PI)); g.strokeCircle(gx + Math.sin(i * 7 + t) * 13, gy + H - 8 - q * (H - 16), 1.6 + i % 3); }
  for (let i = 1; i < 8; i++) { g.fillStyle(0xf0e0c0, i % 4 ? 0.35 : 0.8); g.fillRect(gx + X - 7, gy + i * H / 8 - 0.7, i % 4 ? 5 : 8, 1.6); }

  // Light lying across it.
  if (r.has('light') && !r.o.hidden) { const y = yOf(r.beam), h = BEAM * H; for (let i = 0; i < 4; i++) { g.fillStyle(0xfff6c0, 0.13); g.fillRect(gx + X, y - h * (1 - i * 0.2), TUBE, h * 2 * (1 - i * 0.2)); } g.fillStyle(0xfffbe0, 0.9); g.fillCircle(gx + X - 20, y, 7); for (let i = 0; i < 6; i++) { const a = i * 1.047 + t * 0.4; g.lineStyle(1.6, 0xfff0a0, 0.8); g.lineBetween(gx + X - 20 + Math.cos(a) * 9, y + Math.sin(a) * 9, gx + X - 20 + Math.cos(a) * 13, y + Math.sin(a) * 13); } }

  // The band: a loop of net.
  const half = r.half, top = yOf(r.bandY + half), bh = half * 2 * H, bc = on ? 0x7affa8 : r.lit ? 0xfff0a0 : 0xbfe4ff;
  g.fillStyle(bc, on ? 0.34 : 0.2); g.fillRoundedRect(gx + X + 2, top, TUBE - 4, bh, 8);
  g.lineStyle(1, bc, 0.35); for (let y = 8; y < bh - 4; y += 9) g.lineBetween(gx + X + 4, top + y, gx - X - 4, top + y); for (let x = 9; x < TUBE - 6; x += 9) g.lineBetween(gx + X + 2 + x, top + 3, gx + X + 2 + x, top + bh - 3);
  g.lineStyle(3, 0x1a100a, 0.7); g.strokeRoundedRect(gx + X + 2, top + 1, TUBE - 4, bh, 8); g.lineStyle(2.4, on ? 0xffffff : bc, 1); g.strokeRoundedRect(gx + X + 2, top, TUBE - 4, bh, 8);

  if (r.has('gust')) {
    const blow = gusting(wind), k = blow ? 1 : Math.max(0, 1 - gustIn(wind) / 0.8);
    for (let i = 0; i < 6; i++) { const q = (t * (blow ? 1.9 : 0.4) + i / 6) % 1, x = gx + X + 6 + (i * 13) % (TUBE - 12), y = gy + H - q * H; g.lineStyle(2, 0xffffff, k * 0.75 * Math.sin(q * Math.PI)); g.lineBetween(x, y, x + Math.sin(t * 3 + i) * 2, y - (blow ? 26 : 9)); }
  }

  // The fish: seen, guessed at, or seen twice.
  const fy = yOf(r.fishY), left = r.fishV >= 0 ? -0.3 : 0.3;
  const fish = (d: FishDef, y: number, size: number, a = 0): void => { g.save(); g.translateCanvas(gx + a, y); g.rotateCanvas(left * Math.min(1, Math.abs(r.fishV) * 1.6)); if (d.id === SNATCHER.id || d.weight === 0 && !d.legend) drawThief(g, d, 0, 0, size, t, Math.min(1, (r.o.belly ?? 1) / 6), 0.4 + Math.sin(t * 5) * 0.3); else drawFish(g, d, 0, 0, size, t); g.restore(); };
  if (r.has('ripple')) { for (const p of r.ripples) { const q = (t - p.t) / 0.9, y = yOf(p.y); g.lineStyle(2.4 * (1 - q) + 0.4, lit(tint, 0.6), 1 - q); g.strokeEllipse(gx, y, 8 + q * 32, 4 + q * 16); } g.fillStyle(dim(tint, 0.2), 0.9); g.fillEllipse(gx, fy, 15, 6); g.fillStyle(lit(tint, 0.4), 0.9); g.fillEllipse(gx - 2, fy - 2, 9, 3); } else {
    if (r.has('twin')) { const y = yOf(r.falseY), a = 0.6 + Math.sin(t * 11) * 0.12; fish(f, y, 17); g.fillStyle(dim(tint, 0.6), 0.34 * a); g.fillEllipse(gx, y, 42, 24); for (let i = 0; i < 5; i++) { const q = (t * 1.3 + i / 5) % 1; g.fillStyle(0xffffff, 0.95 * (1 - q)); g.fillCircle(gx + 8 + Math.sin(i * 3 + t * 3) * 7, fy - 9 - q * 30, 3.2 * (1 - q * 0.5)); } }
    also.slice(0, 5).forEach((d, i) => fish(d, fy + 13 * ((i >> 1) + 1) * (i % 2 ? -1 : 1), 11, Math.sin(t * 4 + i) * 6));
    if (r.gone) { g.lineStyle(1.5, f.color, 0.5 + Math.sin(t * 22) * 0.3); g.strokeEllipse(gx, fy, 30, 14); } else fish(f, fy, r.o.belly !== undefined ? 20 : 18);
  }
  if (on && !r.gone) for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; g.fillStyle(0xffffff, 0.7); g.fillCircle(gx + Math.cos(a) * 17, fy + Math.sin(a) * 10, 1.7); }

  if (r.has('ice')) {
    const slab = (y: number, h: number, up: boolean): void => {
      if (h < 1) return;
      g.fillStyle(0x9fd4ee, 0.95); g.fillRect(gx + X + 1, y, TUBE - 2, h); g.fillStyle(0xe8fbff, 0.8); g.fillRect(gx + X + 1, up ? y + h - 4 : y, TUBE - 2, 4);
      for (let i = 0; i < 5; i++) { const x = gx + X + 4 + i * 8.6, l = 5 + (i * 7) % 8; g.fillStyle(i % 2 ? 0xe8fbff : 0xbfe8f8, 1); if (up) g.fillTriangle(x - 4, y + h - 1, x + 5, y + h - 1, x, y + h + l); else g.fillTriangle(x - 4, y + 1, x + 5, y + 1, x, y - l); }
      g.lineStyle(1, 0xffffff, 0.7); g.lineBetween(gx + X + 8, y + h * 0.2, gx + X + 18, y + h * 0.7); g.lineBetween(gx + 4, y + h * 0.5, gx + 15, y + h * 0.2);
    };
    slab(gy, (1 - r.iceHi) * H, true); slab(yOf(r.iceLo), r.iceLo * H, false);
    for (const c of r.chips) { const q = (t - c.t) / 0.5; if (q < 1) for (let i = 0; i < 9; i++) { const a = i * 0.7, d = q * (20 + (i % 3) * 14), x = gx + Math.cos(a) * d, y = yOf(c.y) + Math.sin(a) * d + q * q * 26; g.fillStyle(i % 2 ? 0xffffff : 0xa8e0f8, 1 - q); g.fillTriangle(x - 4, y + 3, x + 4, y + 2, x, y - 5); } }
  }
  if (r.thief) { const y = yOf(r.thief.y), k = Math.min(1, (t - r.thief.at) * 2); g.fillStyle(0x000000, 0.35 * k); g.fillEllipse(gx, y, 54, 34); g.save(); g.translateCanvas(gx + 2, y + 6); g.rotateCanvas(1.2); drawThief(g, SNATCHER, 0, 0, 23, t, 0.2, r.thief.jaw + 0.35); g.restore(); }

  // The line, filling.
  const lx = gx + 46, p = Math.max(0, Math.min(1, r.progress)), pc = p > 0.66 ? 0x6aff9a : p > 0.33 ? 0xffd27a : 0xff7a5a;
  g.fillStyle(0x1a100a, 1); g.fillRoundedRect(lx - 8, gy - 2, 17, H + 4, 8); g.fillStyle(0x38261a, 1); g.fillRoundedRect(lx - 6, gy, 13, H, 6);
  g.fillStyle(pc, 1); g.fillRoundedRect(lx - 6, gy + H * (1 - p), 13, Math.max(6, H * p), 6); g.fillStyle(lit(pc, 0.6), 0.8); g.fillRoundedRect(lx - 3, gy + H * (1 - p) + 3, 3.5, Math.max(2, H * p - 8), 2);
  if (on) { g.fillStyle(pc, 0.3 * hot); g.fillCircle(lx, gy + H * (1 - p), 13); g.fillStyle(0xffffff, 1); g.fillCircle(lx, gy + H * (1 - p), 3.5); }

  if (r.has('heat')) {
    // The line itself, glowing hotter down its length.
    const hx = gx - 60, c = r.heat > 0.75 ? 0xffffff : r.heat > 0.45 ? 0xffb03a : 0xd84a1a, sh = r.heat > 0.75 ? Math.sin(t * 60) * 2 : 0;
    g.fillStyle(0x000000, 0.42); g.fillRoundedRect(hx - 14, gy - 50, 30, H + 78, 12); g.fillStyle(0x2a1a14, 1); g.fillRoundedRect(hx - 5 + sh, gy, 12, H, 5); g.fillStyle(0xff3a1a, 0.3); g.fillRect(hx - 5 + sh, gy, 12, H * 0.22);
    g.fillStyle(c, 1); g.fillRoundedRect(hx - 5 + sh, gy + H * (1 - r.heat), 12, Math.max(4, H * r.heat), 5);
    for (let i = 0; i < 4; i++) { const q = (t * 0.9 + i / 4) % 1; g.fillStyle(0xffd27a, r.heat * (1 - q)); g.fillCircle(hx + 1 + Math.sin(i * 4 + t * 5) * 7, gy + H * (1 - r.heat) - q * 34, 2.4); }
  }
  const till = r.surgeAt - t;
  if (r.has('surge') && till < WARN) { const live = till <= 0 && till > -SURGE, k = live ? 1 : 1 - Math.max(0, till) / WARN, c = live ? 0xffffff : mixC(0xe8b0ff, 0xfff04a, k); g.lineStyle(live ? 6 : 3, c, live ? 1 : 0.4 + k * 0.6); g.strokeRoundedRect(gx - 46, gy - 50, 124, H + 78, 16); }
}
