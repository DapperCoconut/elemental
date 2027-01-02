import Phaser from 'phaser';
import { dim, lit, mixC, mulberry } from '../../isles/art/IsleArt';
import { getMat } from '../Materials';
import { drawKeg, drawMat } from '../MatArt';
import { BOX, H, type FloorPlan, LIFT, W } from './DigFloor';
import type { G, Thing } from './DigTypes';
import type { MineDef, RockStyle } from './Mines';

/** What the mines look like: each has its own floor, walls and rock. Floors are painted once and kept; the rest is drawn every frame. */

type P = { x: number; y: number };
const TAU = Math.PI * 2, INK = 0x120d12;
const poly = (g: G, pts: P[], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts as Phaser.Math.Vector2[], true, true); };

// ── The floor ──────────────────────────────────────────────────────────

export function paintFloor(scene: Phaser.Scene, m: MineDef, plan: FloorPlan): Phaser.GameObjects.RenderTexture {
  const g = scene.make.graphics({}, false), r = mulberry(plan.floor * 977 + m.id.length * 31 + m.tier), L = m.look, deep = Math.min(0.42, (plan.floor - 1) * (m.special === 'trial' ? 0.016 : 0.032));
  const ground = dim(L.ground, deep), dark = dim(L.dark, deep), light = dim(L.light, deep), rock = dim(L.rock, deep * 0.7);
  g.fillStyle(dim(dark, 0.6), 1); g.fillRect(0, 0, W, H); g.fillStyle(ground, 1); g.fillRoundedRect(26, 26, W - 52, H - 52, m.look.style === 'block' || m.look.style === 'marble' || m.look.style === 'gold' ? 12 : 64);
  for (let i = 0; i < 190; i++) { g.fillStyle(r() < 0.5 ? light : dark, 0.28); g.fillEllipse(40 + r() * (W - 80), 40 + r() * (H - 80), 50 + r() * 150, 16 + r() * 46); }
  FLOORS[L.style](g, r, { ground, dark, light, rock, glow: L.glow });
  for (let i = 0; i < 70; i++) { const x = 50 + r() * (W - 100), y = 60 + r() * (H - 130), q = 2 + r() * 5; g.fillStyle(INK, 0.4); g.fillEllipse(x + 1, y + 2, q * 2.3, q * 1.3); g.fillStyle(r() < 0.5 ? rock : light, 0.9); g.fillEllipse(x, y, q * 2, q * 1.2); }
  for (const b of plan.belts) paintBelt(g, b.x, b.y, b.w);
  // Walls: three ranks of the mine's own rock, the nearest lightest.
  const wall = (x: number, y: number, q: number, k: number): void => drawBody(g, L.style, x, y, q, dim(rock, 0.55 - k * 0.2), Math.floor(r() * 999), false);
  for (let k = 0; k < 2; k++) {
    for (let x = -10; x < W + 40; x += 46) { wall(x + r() * 20, 2 + k * 20 + r() * 12, 38 + r() * 12, k); wall(x + r() * 20, H - 6 - k * 16 - r() * 8, 38 + r() * 12, k); }
    for (let y = 20; y < H; y += 46) { wall(0 + k * 17 + r() * 10, y + r() * 16, 36 + r() * 12, k); wall(W - k * 17 - r() * 10, y + r() * 16, 36 + r() * 12, k); }
  }
  for (let i = 0; i < 6; i++) { g.fillStyle(0x000000, 0.07); g.fillRect(0, 0, W, 90 - i * 13); g.fillRect(0, 0, 70 - i * 11, H); g.fillRect(W - 70 + i * 11, 0, 70, H); }
  const rt = scene.add.renderTexture(0, 0, W, H).setOrigin(0, 0).setDepth(-100);
  rt.draw(g); g.destroy();
  return rt;
}

interface Tones { ground: number; dark: number; light: number; rock: number; glow: number }
const scatter = (r: () => number, n: number, f: (x: number, y: number, i: number) => void): void => { for (let i = 0; i < n; i++) f(60 + r() * (W - 120), 80 + r() * (H - 170), i); };
const FLOORS: Record<RockStyle, (g: G, r: () => number, c: Tones) => void> = {
  strata(g, r, c) {
    for (let y = 40; y < H; y += 30) { const k = r(); g.lineStyle(7 + k * 14, [lit(c.ground, 0.1), c.dark, mixC(c.ground, 0xd08a50, 0.35)][Math.floor(k * 3)], 0.4); g.beginPath(); for (let x = 20; x <= W; x += 40) { const yy = y + Math.sin(x * 0.008 + y) * 16; if (x === 20) g.moveTo(x, yy); else g.lineTo(x, yy); } g.strokePath(); }
    // Rope lifts and rails.
    for (const y of [220, 560]) { for (let x = 40; x < W; x += 26) { g.fillStyle(0x4a3220, 0.9); g.fillRect(x, y - 15, 10, 34); } for (const d of [-8, 10]) { g.fillStyle(0x2a2422, 1); g.fillRect(30, y + d, W - 60, 5); g.fillStyle(0x9a948c, 0.8); g.fillRect(30, y + d, W - 60, 2); } }
    scatter(r, 9, (x, y) => { g.fillStyle(0x17100c, 0.5); g.fillEllipse(x, y, 60 + r() * 50, 22); });
  },
  gloss(g, r, c) {
    scatter(r, 26, (x, y, i) => { const w = 90 + r() * 150; g.fillStyle(0x05080c, 0.5); g.fillEllipse(x, y, w, w * 0.34); g.fillStyle([0x6a4aff, 0x2ad0c0, 0xff6ac0][i % 3], 0.09); g.fillEllipse(x - 8, y - 4, w * 0.76, w * 0.2); g.fillStyle(0xffffff, 0.07); g.fillEllipse(x - w * 0.2, y - 6, w * 0.3, 5); });
    for (let i = 0; i < 9; i++) { const x = 90 + r() * (W - 180), y = 110 + r() * 480; g.lineStyle(3, lit(c.rock, 0.3), 0.3); g.strokeEllipse(x, y, 70, 22); g.strokeEllipse(x, y, 110, 36); }
    for (const x of [180, 1010]) { g.fillStyle(INK, 1); g.fillRect(x - 5, 60, 10, 90); g.fillStyle(0x6a5a40, 1); g.fillRect(x - 3, 60, 6, 88); g.fillStyle(0xd8a03a, 1); g.fillCircle(x, 152, 8); g.fillStyle(0xfff0a0, 0.14); g.fillCircle(x, 152, 46); }
  },
  bone(g, r, c) {
    // The ribs of whatever it was, arching over the whole floor.
    for (let i = 0; i < 7; i++) { const x = 130 + i * 156; for (const s of [-1, 1]) { g.lineStyle(30, dim(c.rock, 0.5), 0.55); g.beginPath(); g.arc(x, H / 2, 300, s < 0 ? -2.2 : 0.94, s < 0 ? -0.94 : 2.2); g.strokePath(); g.lineStyle(20, c.rock, 0.5); g.beginPath(); g.arc(x - 3, H / 2 - 3, 300, s < 0 ? -2.2 : 0.94, s < 0 ? -0.94 : 2.2); g.strokePath(); } }
    for (let i = 0; i < 15; i++) { const x = 60 + i * 78; g.fillStyle(dim(c.rock, 0.5), 0.9); g.fillEllipse(x, H / 2 + 3, 54, 42); g.fillStyle(c.rock, 0.85); g.fillEllipse(x, H / 2, 48, 36); g.fillStyle(dim(c.rock, 0.25), 1); g.fillEllipse(x, H / 2, 16, 24); }
    for (let i = 0; i < 16; i++) { let x = r() * W, y = r() * H; g.lineStyle(3, 0xa83444, 0.35); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.strokePath(); }
  },
  moon(g, r, c) {
    g.fillStyle(0x060718, 1); g.fillRoundedRect(40, 40, W - 80, H - 80, 60); scatter(r, 170, (x, y) => { g.fillStyle(lit(c.glow, r()), 0.3 + r() * 0.6); g.fillCircle(x, y, r() * 1.8); });
    // Slabs of it, with the sky showing between.
    for (let y = 70; y < H - 60; y += 118) for (let x = 60 + ((y / 118) % 2) * 60; x < W - 50; x += 150) { const pts = Array.from({ length: 8 }, (_, i) => { const a = i * TAU / 8 + r() * 0.3, q = 0.86 + r() * 0.24; return { x: x + 40 + Math.cos(a) * 82 * q, y: y + 30 + Math.sin(a) * 62 * q }; }); poly(g, pts.map((p) => ({ x: p.x, y: p.y + 9 })), dim(c.ground, 0.55)); poly(g, pts, c.ground); poly(g, pts.map((p) => ({ x: x + 40 + (p.x - x - 40) * 0.8, y: y + 26 + (p.y - y - 30) * 0.76 })), c.light, 0.5); for (let k = 0; k < 2; k++) { const cx = x + 20 + r() * 50, cy = y + 10 + r() * 40, q = 6 + r() * 11; g.fillStyle(c.dark, 0.8); g.fillEllipse(cx, cy, q * 2, q * 1.5); g.fillStyle(lit(c.ground, 0.2), 0.7); g.fillEllipse(cx + 2, cy + 2, q * 1.5, q); } }
  },
  crater(g, r, c) {
    for (const [x, y, q] of [[330, 280, 170], [850, 480, 200], [760, 190, 96], [260, 590, 86]]) { for (let k = 5; k > 0; k--) { g.fillStyle(k % 2 ? c.dark : mixC(c.ground, c.glow, 0.12), 0.55); g.fillEllipse(x, y, q * 2 * k / 5, q * 1.5 * k / 5); } g.fillStyle(c.glow, 0.12); g.fillEllipse(x, y, q * 0.7, q * 0.5); g.lineStyle(5, lit(c.ground, 0.24), 0.6); g.strokeEllipse(x, y, q * 2, q * 1.5); for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + r() * 0.2; g.lineStyle(4, c.light, 0.35); g.lineBetween(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.75, x + Math.cos(a) * q * 1.35, y + Math.sin(a) * q); } }
    scatter(r, 60, (x, y) => { g.fillStyle(c.glow, 0.25 + r() * 0.4); g.fillCircle(x, y, 1 + r() * 2); });
  },
  block(g, r, c) {
    for (let y = 40, k = 0; y < H - 40; y += 84, k++) for (let x = 36 - (k % 2) * 70; x < W - 36; x += 140) { const l = Math.max(36, x), w = Math.min(W - 36, x + 136) - l; if (w < 8) continue; g.fillStyle(mixC(c.ground, r() < 0.5 ? c.light : c.dark, r() * 0.6), 1); g.fillRect(l, y, w, 80); g.fillStyle(0xffffff, 0.05); g.fillRect(l, y, w, 4); g.fillStyle(0x000000, 0.16); g.fillRect(l, y + 76, w, 4); }
    for (const x of [250, 950]) { g.fillStyle(dim(c.rock, 0.5), 0.6); g.fillRect(x - 46, 40, 92, H - 80); g.fillStyle(c.rock, 0.3); g.fillRect(x - 38, 40, 76, H - 80); for (let y = 80; y < H - 60; y += 120) { g.lineStyle(4, c.glow, 0.28); g.strokeRect(x - 24, y, 48, 48); g.strokeCircle(x, y + 24, 13); } }
  },
  crystal(g, r, c) {
    scatter(r, 30, (x, y, i) => { const col = [0xff8ae8, 0x8affff, 0xb07aff, 0xfff08a][i % 4], a = r() * 3, q = 60 + r() * 110; g.fillStyle(col, 0.07); poly(g, [{ x, y }, { x: x + Math.cos(a) * q * 2, y: y + Math.sin(a) * q }, { x: x + Math.cos(a + 0.5) * q * 2, y: y + Math.sin(a + 0.5) * q }], col, 0.08); });
    scatter(r, 46, (x, y, i) => { const col = [0xff8ae8, 0x8affff, 0xb07aff][i % 3], h = 9 + r() * 20, w = 4 + r() * 5, t = (r() - 0.5) * 12; poly(g, [{ x: x - w, y }, { x: x + t, y: y - h }, { x: x + w, y }], dim(col, 0.45)); poly(g, [{ x: x - w, y }, { x: x + t, y: y - h }, { x, y }], col, 0.8); });
    void c;
  },
  brick(g, r, c) {
    for (let y = 40, k = 0; y < H - 40; y += 24, k++) for (let x = 34 - (k % 2) * 22; x < W - 34; x += 44) { const l = Math.max(34, x), w = Math.min(W - 34, x + 42) - l; if (w < 4 || r() < 0.08) continue; g.fillStyle(mixC(c.ground, r() < 0.5 ? c.light : c.dark, r() * 0.55), 0.85); g.fillRoundedRect(l, y, w, 22, 5); }
    // A street, with its doorsteps and what is left of its windows.
    g.fillStyle(c.dark, 0.55); g.fillRect(40, 330, W - 80, 120); for (let x = 80; x < W - 90; x += 92) { g.fillStyle(0xe8d8a8, 0.3); g.fillRect(x, 386, 46, 8); }
    for (let i = 0; i < 6; i++) { const x = 130 + i * 176; g.fillStyle(INK, 0.9); g.fillRect(x - 30, 56, 60, 48); g.fillStyle(mixC(c.rock, 0x000000, 0.35), 1); g.fillRect(x - 26, 60, 52, 44); g.fillStyle(i % 2 ? 0xffd27a : 0x2a2a34, i % 2 ? 0.75 : 1); g.fillRect(x - 18, 66, 15, 17); g.fillRect(x + 4, 66, 15, 17); }
  },
  board(g, r, c) {
    for (let i = 0; i < 46; i++) { let x = 50 + Math.floor(r() * 27) * 40, y = 60 + Math.floor(r() * 16) * 40; g.lineStyle(4, i % 4 ? dim(0xd88a4a, 0.15) : c.glow, i % 4 ? 0.45 : 0.3); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { const d = Math.floor(r() * 4), s = 40 * (1 + Math.floor(r() * 3)); x = Math.max(50, Math.min(W - 50, x + [s, -s, 0, 0][d])); y = Math.max(60, Math.min(H - 60, y + [0, 0, s, -s][d])); g.lineTo(x, y); } g.strokePath(); g.fillStyle(0xe8a86a, 0.7); g.fillCircle(x, y, 7); g.fillStyle(c.dark, 1); g.fillCircle(x, y, 3); }
    for (let i = 0; i < 9; i++) { const x = 110 + r() * (W - 260), y = 100 + r() * (H - 260); g.fillStyle(0x0e1412, 0.85); g.fillRoundedRect(x, y, 86, 52, 5); g.fillStyle(0xb8c0c0, 0.7); for (let k = 0; k < 6; k++) { g.fillRect(x + 7 + k * 13, y - 7, 6, 7); g.fillRect(x + 7 + k * 13, y + 52, 6, 7); } g.fillStyle(0xffffff, 0.14); g.fillCircle(x + 12, y + 12, 4); }
  },
  chained(g, r, c) {
    for (let i = 0; i < 11; i++) { let x = r() * W, y = 40; const a = 0.9 + r() * 1.3; for (let k = 0; k < 24 && y < H - 40; k++) { g.lineStyle(7, INK, 0.7); g.strokeEllipse(x, y, k % 2 ? 11 : 24, k % 2 ? 24 : 14); g.lineStyle(3.5, mixC(c.rock, 0xa0a0b0, 0.5), 0.75); g.strokeEllipse(x, y, k % 2 ? 11 : 24, k % 2 ? 24 : 14); x += Math.cos(a) * 21; y += Math.sin(a) * 21; } }
    scatter(r, 12, (x, y) => { g.fillStyle(INK, 0.8); g.fillCircle(x, y, 17); g.lineStyle(5, 0x8a8a98, 0.8); g.strokeCircle(x, y, 13); g.fillStyle(0xff5a3a, 0.16); g.fillCircle(x, y, 30); });
    for (let i = 0; i < 9; i++) { const x = 90 + r() * (W - 180), y = 100 + r() * (H - 220); for (let k = 0; k < 4; k++) { g.lineStyle(5, c.dark, 0.8); g.lineBetween(x + k * 15, y, x + k * 15 - 20, y + 58); } }
  },
  gold(g, r, c) {
    for (let y = 38, k = 0; y < H - 38; y += 46, k++) for (let x = 38; x < W - 38; x += 46) { g.fillStyle((k + Math.floor(x / 46)) % 2 ? c.ground : mixC(c.ground, c.dark, 0.6), 1); g.fillRect(x, y, 44, 44); g.fillStyle(0xffffff, 0.04); g.fillRect(x, y, 44, 3); }
    g.lineStyle(7, 0xd8a83a, 0.5); g.strokeCircle(W / 2, 330, 176); g.lineStyle(3, 0xffe08a, 0.5); g.strokeCircle(W / 2, 330, 160); for (let i = 0; i < 24; i++) { const a = i * TAU / 24; g.lineStyle(4, 0xffe08a, 0.4); g.lineBetween(W / 2 + Math.cos(a) * 160, 330 + Math.sin(a) * 160, W / 2 + Math.cos(a) * (i % 6 ? 148 : 130), 330 + Math.sin(a) * (i % 6 ? 148 : 130)); }
    scatter(r, 90, (x, y) => { const q = 4 + r() * 4; g.fillStyle(0x5a3a10, 0.9); g.fillEllipse(x, y + 2, q * 2, q * 1.3); g.fillStyle(0xffcf4a, 1); g.fillEllipse(x, y, q * 2, q * 1.2); g.fillStyle(0xfff0a8, 1); g.fillEllipse(x - 1, y - 1, q, q * 0.5); });
  },
  pipe(g, r, c) {
    for (let i = 0; i < 15; i++) { const x = 50 + i * 78, h = 90 + Math.abs(Math.sin(i * 0.9)) * 170; for (const [yy, s] of [[36, 1], [H - 40, -1]]) { const top = s > 0 ? yy : yy - h * 0.5, hh = s > 0 ? h : h * 0.5; g.fillStyle(INK, 0.75); g.fillRect(x - 21, top, 42, hh); g.fillStyle(mixC(c.rock, c.dark, 0.35), 0.85); g.fillRect(x - 18, top, 36, hh); g.fillStyle(lit(c.rock, 0.3), 0.6); g.fillRect(x - 12, top, 7, hh); g.fillStyle(INK, 0.9); g.fillEllipse(x, s > 0 ? top + hh - 26 : top + 22, 21, 12); } }
    for (let i = 0; i < 5; i++) { g.lineStyle(2.5, c.glow, 0.17); g.beginPath(); for (let x = 50; x <= W - 50; x += 30) { const y = 330 + i * 15 + Math.sin(x * 0.009) * 50; if (x === 50) g.moveTo(x, y); else g.lineTo(x, y); } g.strokePath(); }
    scatter(r, 14, (x) => { const y = 330 + Math.floor(r() * 5) * 15 + Math.sin(x * 0.009) * 50; g.fillStyle(c.glow, 0.35); g.fillEllipse(x, y, 17, 12); g.fillRect(x + 6, y - 40, 2.5, 40); });
  },
  wave(g, r, c) {
    for (const [x, y] of [[240, 210], [880, 300], [480, 590], [1040, 620]]) for (let k = 1; k < 8; k++) { g.lineStyle(5 - k * 0.4, c.glow, 0.17 - k * 0.018); g.strokeEllipse(x, y, k * 62, k * 46); }
    for (let i = 0; i < 34; i++) { const x = 60 + r() * (W - 120), y = 70 + r() * (H - 150), h = 22 + r() * 44; poly(g, [{ x: x - 9, y }, { x: x + 1, y: y - h }, { x: x + 9, y }], dim(c.rock, 0.5)); poly(g, [{ x: x - 9, y }, { x: x + 1, y: y - h }, { x, y }], dim(c.rock, 0.2), 0.8); }
  },
  marble(g, r, c) {
    for (let y = 40; y < H - 40; y += 90) for (let x = 40; x < W - 40; x += 90) { g.fillStyle(((x + y) / 90 | 0) % 2 ? c.ground : mixC(c.ground, c.light, 0.6), 1); g.fillRect(x, y, Math.min(88, W - 40 - x), Math.min(88, H - 40 - y)); }
    for (let i = 0; i < 34; i++) { let x = r() * W, y = r() * H; g.lineStyle(1 + r() * 2, r() < 0.3 ? 0xc89a3a : dim(c.ground, 0.35), 0.35); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.3) * 60; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.strokePath(); }
    for (const x of [150, W - 150]) for (let y = 130; y < H - 90; y += 190) { g.fillStyle(0x000000, 0.25); g.fillEllipse(x + 6, y + 10, 92, 76); g.fillStyle(dim(c.rock, 0.3), 1); g.fillCircle(x, y, 40); g.fillStyle(c.rock, 1); g.fillCircle(x - 2, y - 4, 35); for (let i = 0; i < 10; i++) { const a = i * TAU / 10; g.lineStyle(3, dim(c.rock, 0.2), 1); g.lineBetween(x - 2 + Math.cos(a) * 18, y - 4 + Math.sin(a) * 18, x - 2 + Math.cos(a) * 33, y - 4 + Math.sin(a) * 33); } }
    g.fillStyle(0xd8a030, 0.28); g.fillRect(W / 2 - 46, 40, 92, H - 80); g.fillStyle(0xa83040, 0.34); g.fillRect(W / 2 - 36, 40, 72, H - 80);
  },
};
function paintBelt(g: G, x: number, y: number, w: number): void { g.fillStyle(INK, 0.9); g.fillRect(x - 6, y - 32, w + 12, 64); g.fillStyle(0x2a3234, 1); g.fillRect(x, y - 26, w, 52); for (const s of [-1, 1]) { g.fillStyle(0xd8a03a, 0.9); g.fillRect(x, y + s * 28 - 2, w, 4); } }
export function drawBelts(g: G, plan: FloorPlan, t: number): void {
  for (const b of plan.belts) {
    const off = ((t * 62 * b.dir) % 44 + 44) % 44; g.lineStyle(4, 0x4a5654, 1); for (let x = b.x + off; x < b.x + b.w; x += 44) { g.beginPath(); g.moveTo(x - 8 * b.dir, y0(b.y)); g.lineTo(x + 8 * b.dir, b.y); g.lineTo(x - 8 * b.dir, b.y + 20); g.strokePath(); }
    // The crusher at the end of it.
    const cx = b.dir > 0 ? b.x + b.w : b.x, sq = Math.abs(Math.sin(t * 3)) * 9; g.fillStyle(INK, 1); g.fillRoundedRect(cx - 42, b.y - 52, 84, 104, 10); g.fillStyle(0xd8a03a, 1); g.fillRoundedRect(cx - 37, b.y - 47, 74, 94, 8); g.fillStyle(0x17141a, 1); g.fillRect(cx - 27, b.y - 30, 54, 60);
    for (let i = 0; i < 5; i++) { g.fillStyle(0xc8d0d4, 1); g.fillTriangle(cx - 27 + i * 11, b.y - 30 + sq, cx - 16 + i * 11, b.y - 30 + sq, cx - 21 + i * 11, b.y - 14 + sq); g.fillTriangle(cx - 27 + i * 11, b.y + 30 - sq, cx - 16 + i * 11, b.y + 30 - sq, cx - 21 + i * 11, b.y + 14 - sq); } g.fillStyle(Math.sin(t * 8) > 0 ? 0x6aff8a : 0x1a5a2a, 1); g.fillCircle(cx, b.y - 40, 4);
  }
}
const y0 = (y: number): number => y - 20;

// ── Rock ───────────────────────────────────────────────────────────────

/** One lump of a mine's own stone. */
export function drawBody(g: G, style: RockStyle, x: number, y: number, r: number, c: number, seed: number, ground = true): void {
  const rng = mulberry(seed + 7), ring = (n: number, k: number, sq = 0.88, oy = 0): P[] => { const q = mulberry(seed + 11); return Array.from({ length: n }, (_, i) => { const a = i * TAU / n + (seed % 7) * 0.3, w = 0.86 + q() * 0.26; return { x: x + Math.cos(a) * r * k * w, y: y + oy + Math.sin(a) * r * k * w * sq }; }); };
  if (ground) { g.fillStyle(0x000000, 0.36); g.fillEllipse(x + 2, y + r * 0.72, r * 2.3, r * 0.7); }
  const box = (w: number, h: number): void => { g.fillStyle(INK, 1); g.fillRoundedRect(x - w - 2.5, y - h - 2.5, w * 2 + 5, h * 2 + 5, 6); g.fillStyle(dim(c, 0.28), 1); g.fillRoundedRect(x - w, y - h, w * 2, h * 2, 4); g.fillStyle(c, 1); g.fillRoundedRect(x - w, y - h, w * 2, h * 1.45, 4); g.fillStyle(lit(c, 0.28), 1); g.fillRect(x - w + 3, y - h + 2, w * 2 - 6, 4); };
  switch (style) {
    case 'strata': poly(g, ring(9, 1.1), INK); poly(g, ring(9, 1), dim(c, 0.3)); poly(g, ring(9, 0.94, 0.8, -r * 0.1), c); for (let i = -2; i < 3; i++) { const w = Math.sqrt(Math.max(0, 1 - (i * 0.3) ** 2)) * r * 0.78; g.lineStyle(r * 0.1, i % 2 ? lit(c, 0.3) : dim(c, 0.28), 0.8); g.beginPath(); g.moveTo(x - w, y + i * r * 0.25 - r * 0.08); g.lineTo(x, y + i * r * 0.25 - r * 0.15); g.lineTo(x + w, y + i * r * 0.25 - r * 0.04); g.strokePath(); } break;
    case 'gloss': poly(g, ring(7, 1.1), INK); poly(g, ring(7, 1), dim(c, 0.4)); poly(g, ring(7, 0.86, 0.8, -r * 0.1), c); poly(g, ring(7, 0.5, 0.6, -r * 0.3), lit(c, 0.3)); g.lineStyle(r * 0.1, [0x8a6aff, 0x4ae0d0, 0xff8ad0][seed % 3], 0.55); g.beginPath(); g.arc(x, y - r * 0.05, r * 0.62, 2.6, 4.4); g.strokePath(); g.fillStyle(0xffffff, 0.8); g.fillEllipse(x - r * 0.3, y - r * 0.44, r * 0.34, r * 0.12); break;
    case 'bone': for (const [dx, dy, q] of [[-0.5, 0.2, 0.6], [0.52, 0.22, 0.56], [0, -0.16, 0.8]]) { const bx = x + dx * r, by = y + dy * r; g.fillStyle(INK, 1); g.fillEllipse(bx, by, r * q * 2.16, r * q * 1.9); g.fillStyle(dim(c, 0.25), 1); g.fillEllipse(bx, by, r * q * 2, r * q * 1.74); g.fillStyle(c, 1); g.fillEllipse(bx - r * 0.04, by - r * 0.08, r * q * 1.7, r * q * 1.4); g.fillStyle(dim(c, 0.45), 1); for (let i = 0; i < 4; i++) g.fillCircle(bx + (rng() - 0.5) * r * q, by + (rng() - 0.5) * r * q * 0.8, r * (0.05 + rng() * 0.06)); } break;
    case 'moon': case 'crater': poly(g, ring(10, 1.1, 0.94), INK); poly(g, ring(10, 1, 0.94), dim(c, 0.34)); poly(g, ring(10, 0.9, 0.86, -r * 0.08), c); for (let i = 0; i < 4; i++) { const a = rng() * TAU, d = rng() * r * 0.55, q = r * (0.1 + rng() * 0.14), cx = x + Math.cos(a) * d, cy = y - r * 0.08 + Math.sin(a) * d * 0.8; g.fillStyle(dim(c, 0.35), 1); g.fillEllipse(cx, cy, q * 2, q * 1.7); g.fillStyle(lit(c, 0.18), 1); g.fillEllipse(cx + q * 0.16, cy + q * 0.2, q * 1.5, q * 1.1); } break;
    case 'block': box(r * 0.92, r * 0.84); g.lineStyle(2, dim(c, 0.36), 1); g.strokeRect(x - r * 0.56, y - r * 0.5, r * 1.12, r * 0.84); g.lineBetween(x - r * 0.56, y - r * 0.08, x + r * 0.56, y - r * 0.08); break;
    case 'crystal': for (const [dx, h, w, t] of [[-0.56, 1.1, 0.26, -0.3], [0.58, 1.2, 0.28, 0.32], [0, 1.74, 0.42, 0.04], [-0.28, 0.9, 0.22, -0.1], [0.32, 0.8, 0.2, 0.12]]) { const bx = x + dx * r, by = y + r * 0.72, tx = bx + t * r, ty = by - h * r, s = ty + w * r * 1.1, pts = [{ x: bx - w * r, y: by }, { x: tx - w * r, y: s }, { x: tx, y: ty }, { x: tx + w * r, y: s }, { x: bx + w * r, y: by }]; poly(g, pts.map((p) => ({ x: bx + (p.x - bx) * 1.16, y: p.y - (p.y < by ? 2 : -2) })), INK); poly(g, pts, dim(c, 0.12)); poly(g, [pts[0], pts[1], pts[2], { x: bx, y: by }], lit(c, 0.35)); poly(g, [pts[1], pts[2], pts[3], { x: tx, y: s + w * r * 0.4 }], lit(c, 0.6)); } break;
    case 'brick': for (let k = 0; k < 4; k++) for (let i = 0; i < (k % 2 ? 2 : 3); i++) { const w = r * 0.62, h = r * 0.42, bx = x - (k % 2 ? w : w * 1.5) + i * w + (rng() - 0.5) * 3, by = y + r * 0.64 - (k + 1) * h; if (k === 3 && i === seed % 3) continue; g.fillStyle(INK, 1); g.fillRect(bx - 2, by - 2, w + 3, h + 3); g.fillStyle(i % 2 === k % 2 ? c : dim(c, 0.16), 1); g.fillRect(bx, by, w - 1, h - 1); g.fillStyle(lit(c, 0.25), 1); g.fillRect(bx, by, w - 1, 3); } break;
    case 'board': box(r * 0.94, r * 0.8); g.lineStyle(2.5, 0xe0a05a, 0.9); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - r * 0.8, y - r * 0.5 + i * r * 0.36); g.lineTo(x - r * 0.1, y - r * 0.5 + i * r * 0.36); g.lineTo(x + r * 0.2, y - r * 0.2 + i * r * 0.3); g.strokePath(); } g.fillStyle(0xffdf9a, 1); for (let i = 0; i < 3; i++) g.fillCircle(x + r * 0.2, y - r * 0.2 + i * r * 0.3, r * 0.08); break;
    case 'chained': poly(g, ring(7, 1.1), INK); poly(g, ring(7, 1), dim(c, 0.34)); poly(g, ring(7, 0.88, 0.8, -r * 0.08), c); for (let i = -3; i < 4; i++) { const a = i * 0.26; g.lineStyle(r * 0.17, INK, 1); g.strokeEllipse(x + a * r, y + Math.cos(i) * 3 + a * r * 0.4, i % 2 ? r * 0.16 : r * 0.34, r * 0.24); g.lineStyle(r * 0.08, 0xb4b4c0, 1); g.strokeEllipse(x + a * r, y + Math.cos(i) * 3 + a * r * 0.4, i % 2 ? r * 0.16 : r * 0.34, r * 0.24); } break;
    case 'gold': for (let k = 0; k < 3; k++) for (let i = 0; i < 3 - k; i++) { const w = r * 0.66, h = r * 0.42, bx = x - (3 - k) * w * 0.5 + i * w, by = y + r * 0.62 - (k + 1) * h; poly(g, [{ x: bx - 1, y: by + h + 1 }, { x: bx + w * 0.12, y: by - 2 }, { x: bx + w * 0.88, y: by - 2 }, { x: bx + w + 1, y: by + h + 1 }], INK); poly(g, [{ x: bx + 2, y: by + h - 1 }, { x: bx + w * 0.16, y: by }, { x: bx + w * 0.84, y: by }, { x: bx + w - 2, y: by + h - 1 }], c); g.fillStyle(lit(c, 0.45), 1); g.fillRect(bx + w * 0.2, by + 1, w * 0.6, 3.5); } break;
    case 'pipe': for (const [dx, h] of [[-0.62, 1.0], [0.62, 1.16], [-0.2, 1.62], [0.24, 1.36]]) { const w = r * 0.21, bx = x + dx * r, top = y + r * 0.7 - h * r; g.fillStyle(INK, 1); g.fillRect(bx - w - 2, top - 2, w * 2 + 4, h * r + 4); g.fillStyle(dim(c, 0.2), 1); g.fillRect(bx - w, top, w * 2, h * r); g.fillStyle(c, 1); g.fillRect(bx - w, top, w * 1.3, h * r); g.fillStyle(lit(c, 0.45), 1); g.fillRect(bx - w * 0.6, top, w * 0.4, h * r); g.fillStyle(INK, 1); g.fillEllipse(bx, top + h * r * 0.66, w * 1.4, w * 0.8); g.fillEllipse(bx, top + 2, w * 1.6, w * 0.7); } break;
    case 'wave': poly(g, ring(9, 1.1), INK); poly(g, ring(9, 1), dim(c, 0.36)); poly(g, ring(9, 0.9, 0.82, -r * 0.08), c); for (let i = 1; i < 4; i++) { g.lineStyle(r * 0.07, lit(c, 0.34), 0.7); g.beginPath(); g.arc(x - r * 0.5, y + r * 0.4, r * 0.34 * i, -1.5, 0.1); g.strokePath(); } break;
    case 'marble': poly(g, ring(6, 1.1, 0.9), INK); poly(g, ring(6, 1, 0.9), dim(c, 0.3)); poly(g, ring(6, 0.9, 0.82, -r * 0.1), c); g.lineStyle(r * 0.07, 0xc8a050, 0.9); g.beginPath(); g.moveTo(x - r * 0.6, y - r * 0.4); g.lineTo(x - r * 0.1, y - r * 0.05); g.lineTo(x + r * 0.1, y - r * 0.3); g.lineTo(x + r * 0.5, y + r * 0.26); g.strokePath(); g.lineStyle(r * 0.04, dim(c, 0.35), 0.8); g.lineBetween(x - r * 0.1, y - r * 0.05, x - r * 0.3, y + r * 0.44); break;
  }
}
function cracks(g: G, x: number, y: number, r: number, left: number, seed: number): void {
  const rng = mulberry(seed * 13 + 5);
  for (let i = 0; i < Math.floor((1 - left) * 8); i++) { let px = x + (rng() - 0.5) * r * 0.7, py = y - r * 0.5 + rng() * r * 0.7; g.lineStyle(2.4, INK, 0.9); g.beginPath(); g.moveTo(px, py); for (let k = 0; k < 3; k++) { px += (rng() - 0.5) * r * 0.6; py += (rng() - 0.3) * r * 0.36; g.lineTo(px, py); } g.strokePath(); }
}

/** Anything standing on the floor to be broken. `glint`: the next piece of a vein. `sealed`: a Heart whose vein has not been followed. */
export function drawNode(g: G, m: MineDef, o: Thing, t: number, glint: boolean, sealed: boolean, locked: string | null): void {
  const n = o.node!, x = o.x + Math.sin(t * 60) * o.shake * 3.4, y = o.y + (n.drift ? Math.sin(t * 1.6 + n.seed) * 5 - 6 : 0), r = o.r, S = m.look.style, c = m.look.rock, col = n.mat ? getMat(n.mat)?.color ?? c : c;
  const lumps = (k: number, q: number): void => { const spots = [[-0.34, -0.3], [0.36, -0.08], [-0.08, 0.3], [0.06, -0.56], [-0.56, 0.1]]; for (let i = 0; i < Math.min(5, k); i++) drawMat(g, n.mat!, x + spots[i][0] * r, y + spots[i][1] * r, r * q); };
  if (glint) { const q = (t * 0.9) % 1; g.lineStyle(3, lit(col, 0.5), 1 - q); g.strokeCircle(x, y, r * (1 + q * 0.7)); g.fillStyle(lit(col, 0.4), 0.14 + Math.sin(t * 6) * 0.06); g.fillCircle(x, y, r * 1.5); }
  switch (n.kind) {
    case 'rock': drawBody(g, S, x, y, r, c, n.seed); break;
    case 'ore': if (n.high) { g.fillStyle(0xffe08a, 0.16); g.fillCircle(x, y, r * 1.5); } drawBody(g, S, x, y, r, n.vein ? mixC(c, col, 0.4) : mixC(c, 0x17141c, 0.14), n.seed); lumps(n.n + 1 + (n.high ? 1 : 0), 0.34); break;
    case 'heart': {
      const beat = 1 + Math.max(0, Math.sin(t * 5)) ** 8 * 0.14; g.fillStyle(0xff4a6a, 0.12 + (beat - 1)); g.fillCircle(x, y, r * 1.7 * beat); drawBody(g, S, x, y + r * 0.2, r, dim(c, 0.3), n.seed); drawMat(g, n.mat ?? 'smallheart', x, y - r * 0.14, r * 0.7 * beat);
      if (sealed) for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; poly(g, [{ x: x + Math.cos(a - 0.34) * r * 1.12, y: y + Math.sin(a - 0.34) * r }, { x: x + Math.cos(a) * r * 0.42, y: y + Math.sin(a) * r * 0.4 }, { x: x + Math.cos(a + 0.34) * r * 1.12, y: y + Math.sin(a + 0.34) * r }], dim(c, 0.15 + (i % 2) * 0.14), 0.95); }
      break;
    }
    case 'fossil': drawBody(g, S, x, y, r, mixC(c, 0xb8a888, 0.5), n.seed); drawMat(g, 'fossil', x, y - 2, r * 0.66); break;
    case 'geode': { g.fillStyle(0x000000, 0.36); g.fillEllipse(x, y + r * 0.7, r * 2.2, r * 0.7); g.fillStyle(INK, 1); g.fillCircle(x, y, r * 1.06); g.fillStyle(0x7a7078, 1); g.fillCircle(x, y, r * 0.98); g.fillStyle(0x9a90a0, 1); g.fillCircle(x - r * 0.1, y - r * 0.14, r * 0.78); const k = 1 - o.shown; if (k > 0.1) { g.fillStyle(0x2a1236, 1); g.fillEllipse(x, y, r * 1.5 * k, r * 1.24 * k); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; poly(g, [{ x: x + Math.cos(a - 0.3) * r * 0.74 * k, y: y + Math.sin(a - 0.3) * r * 0.6 * k }, { x: x + Math.cos(a) * r * 0.26 * k, y: y + Math.sin(a) * r * 0.2 * k }, { x: x + Math.cos(a + 0.3) * r * 0.74 * k, y: y + Math.sin(a + 0.3) * r * 0.6 * k }], [0xff9af0, 0xd070e0, 0xa0f0ff][i % 3]); } } break; }
    case 'shadow': {
      // A smudge, until light finds it.
      const a = n.solid; for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + t * 0.7; g.fillStyle(0x0c0614, 0.5 - a * 0.3); g.fillCircle(x + Math.cos(q) * r * 0.5, y + Math.sin(q * 1.3) * r * 0.36, r * 0.6); }
      if (a > 0.06) { drawBody(g, S, x, y, r * (0.7 + a * 0.3), mixC(0x1a1026, 0x3a2a5a, a), n.seed, a > 0.5); for (let i = 0; i < 3; i++) { const q = i * 2.1 + n.seed; g.fillStyle(0xb48aff, a); g.fillCircle(x + Math.cos(q) * r * 0.42, y - r * 0.08 + Math.sin(q) * r * 0.34, r * 0.15 * a); g.fillStyle(0xf0e0ff, a); g.fillCircle(x + Math.cos(q) * r * 0.42 - 2, y - r * 0.12 + Math.sin(q) * r * 0.34, r * 0.06); } }
      break;
    }
    case 'barrel': { const hot = n.fuse > 0 && Math.sin(t * 50) > 0; g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + r * 0.8, r * 2, r * 0.7); drawKeg(g, x, y, r * (hot ? 1.18 : 1), 0x3a3a42, hot ? 0xffd08a : 0xb0783a); g.fillStyle(0xe03a2a, 1); g.fillTriangle(x - 7, y + 6, x + 7, y + 6, x, y - 7); break; }
    case 'door': { const w = r * 0.9, h = r * 1.3; g.fillStyle(0x000000, 0.4); g.fillEllipse(x, y + h * 0.7, w * 2.5, r * 0.6); g.fillStyle(INK, 1); g.fillRoundedRect(x - w - 7, y - h * 0.9 - 7, w * 2 + 14, h * 1.6 + 10, { tl: 20, tr: 20, bl: 2, br: 2 }); g.fillStyle(c, 1); g.fillRoundedRect(x - w - 4, y - h * 0.9 - 4, w * 2 + 8, h * 1.6 + 5, { tl: 18, tr: 18, bl: 2, br: 2 }); g.fillStyle(0x5a3826, 1); g.fillRoundedRect(x - w * 0.8, y - h * 0.76, w * 1.6, h * 1.42, { tl: 13, tr: 13, bl: 0, br: 0 }); g.fillStyle(0x7a5236, 1); for (const k of [-0.5, 0.06]) g.fillRect(x + k * w, y - h * 0.66, w * 0.42, h * 1.24); g.fillStyle(0xd8a83a, 1); g.fillCircle(x + w * 0.56, y, 4.5); g.fillRect(x - w * 0.8, y - h * 0.4, w * 1.6, 5); g.fillRect(x - w * 0.8, y + h * 0.3, w * 1.6, 5); break; }
    case 'sleeper': { const b = Math.sin(t * 1.5 + n.seed) * 0.03; drawBody(g, S, x, y, r * (1 + b), mixC(c, col, 0.3), n.seed); lumps(3, 0.32); g.lineStyle(3, INK, 1); for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * 0.3, y + r * 0.08, r * 0.15, 0.2, Math.PI - 0.2); g.strokePath(); } break; }
    case 'star': { const h = n.heat; for (let k = 4; k > 0; k--) { g.fillStyle(mixC(0x4a8ad0, 0xff8a3a, h), 0.07 + h * 0.05); g.fillCircle(x, y, r * (0.9 + k * 0.3)); } g.fillStyle(0x17141c, 0.6); g.fillEllipse(x, y + r * 0.5, r * 2.6, r * 1.1); drawMat(g, 'starmetal', x, y, r * 0.95, t); if (h > 0) { g.lineStyle(5, INK, 0.7); g.strokeCircle(x, y, r * 1.34); g.lineStyle(4, mixC(0x6ae0ff, 0xffa04a, h), 1); g.beginPath(); g.arc(x, y, r * 1.34, -TAU / 4, -TAU / 4 + TAU * h); g.strokePath(); } break; }
    case 'gate': { const w = r * 1.15, h = r * 1.5; g.fillStyle(0xffe08a, 0.1 + Math.sin(t * 2) * 0.04); g.fillCircle(x, y, r * 2.3); g.fillStyle(INK, 1); g.fillRoundedRect(x - w, y - h * 0.8, w * 2, h * 1.6, { tl: 26, tr: 26, bl: 4, br: 4 }); g.fillStyle(0xffe9a0, 0.5); g.fillRoundedRect(x - w * 0.84, y - h * 0.7, w * 1.68, h * 1.5, { tl: 22, tr: 22, bl: 0, br: 0 }); for (let i = -2; i < 3; i++) { g.fillStyle(INK, 1); g.fillRect(x + i * w * 0.36 - 5, y - h * 0.74, 10, h * 1.54); g.fillStyle(locked ? 0x8a8a98 : 0xffd24a, 1); g.fillRect(x + i * w * 0.36 - 3, y - h * 0.74, 5, h * 1.54); } g.fillStyle(0xd8a83a, 1); g.fillRect(x - w * 0.9, y - 7, w * 1.8, 10); drawMat(g, 'prism', x, y - 2, r * 0.3); break; }
    case 'chest': { const w = r * 1.1, h = r * 0.7; g.fillStyle(0xffe08a, 0.1); g.fillCircle(x, y, r * 1.8); g.fillStyle(0x000000, 0.36); g.fillEllipse(x, y + h, w * 2.4, r * 0.6); g.fillStyle(INK, 1); g.fillRoundedRect(x - w - 3, y - h - 3, w * 2 + 6, h * 2 + 6, 8); g.fillStyle(0x8a5430, 1); g.fillRoundedRect(x - w, y - h, w * 2, h * 2, 6); g.fillStyle(0xb0744a, 1); g.fillRoundedRect(x - w, y - h, w * 2, h * 0.9, 6); g.fillStyle(0xe8b84a, 1); for (const k of [-0.66, 0.5]) g.fillRect(x + k * w, y - h, w * 0.18, h * 2); g.fillRect(x - w, y - h * 0.14, w * 2, 5); g.fillRoundedRect(x - 7, y - h * 0.24, 14, 15, 3); g.fillStyle(INK, 1); g.fillCircle(x, y + 1, 3); break; }
    case 'post': { g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + 16, 34, 11); g.fillStyle(INK, 1); g.fillRect(x - 5, y - 40, 10, 58); g.fillStyle(0x4a5a5a, 1); g.fillRect(x - 3, y - 40, 5, 56); const on = n.lit > 0; if (on) for (let k = 4; k > 0; k--) { g.fillStyle(0xffd27a, 0.07); g.fillCircle(x, y - 50, 15 * k); } g.fillStyle(INK, 1); g.fillRoundedRect(x - 12, y - 66, 24, 30, 5); g.fillStyle(on ? 0xffe9a0 : 0x3a4244, 1); g.fillRect(x - 8, y - 62, 16, 21); break; }
  }
  if (n.kind !== 'barrel' && n.kind !== 'gate' && n.kind !== 'chest' && n.kind !== 'post' && n.kind !== 'geode') cracks(g, x, y, r, o.shown, n.seed);
  if (o.shown < 0.995 && n.kind !== 'gate' && n.kind !== 'post' && n.kind !== 'barrel') { const w = r * 1.7, by = o.y + r + 9; g.fillStyle(0x0b0812, 0.8); g.fillRoundedRect(x - w / 2 - 2, by - 2, w + 4, 8, 3); g.fillStyle(lit(col, 0.25), 1); g.fillRect(x - w / 2, by, Math.max(2, w * o.shown), 4); }
}

// ── What stands about ──────────────────────────────────────────────────

export function drawProp(g: G, x: number, y: number, t: number, warn: boolean): void {
  if (warn) { g.fillStyle(0x6aff9a, 0.1 + Math.sin(t * 9) * 0.05); g.fillEllipse(x, y, 224, 196); g.lineStyle(3, 0x6aff9a, 0.7); g.strokeEllipse(x, y, 224, 196); }
  g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + 14, 92, 24);
  for (const s of [-1, 1]) { g.fillStyle(INK, 1); g.fillRect(x + s * 30 - 8, y - 66, 16, 82); g.fillStyle(0x8a5c34, 1); g.fillRect(x + s * 30 - 5, y - 64, 10, 78); g.fillStyle(0xb8834e, 1); g.fillRect(x + s * 30 - 5, y - 64, 3, 78); }
  g.fillStyle(INK, 1); g.fillRect(x - 52, y - 82, 104, 20); g.fillStyle(0xa8743c, 1); g.fillRect(x - 49, y - 79, 98, 14); g.fillStyle(0xc8935a, 1); g.fillRect(x - 49, y - 79, 98, 4); g.fillStyle(0x3a3a42, 1); for (const s of [-1, 1]) g.fillCircle(x + s * 30, y - 72, 4);
}

/** The lift you came by, and the way down. `fill`: how far through being used. */
export function drawLift(g: G, x: number, y: number, fill: number, t: number, glow: number): void {
  for (let k = 3; k > 0; k--) { g.fillStyle(0xfff0c0, 0.05); g.fillEllipse(x, y + 8, k * 50, k * 24); }
  g.fillStyle(0xfff0c0, 0.07); g.fillPoints([{ x: x - 30, y: y - 130 }, { x: x + 30, y: y - 130 }, { x: x + 44, y: y + 14 }, { x: x - 44, y: y + 14 }] as Phaser.Math.Vector2[], true, true);
  for (const s of [-1, 1]) { g.lineStyle(3, 0x8a7a60, 1); g.lineBetween(x + s * 26, y - 130, x + s * 32, y - 4); }
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 42, y - 14, 84, 36, 6); g.fillStyle(0x8a5c34, 1); g.fillRect(x - 38, y - 10, 76, 24); g.fillStyle(0xa8743c, 1); for (let i = 0; i < 5; i++) g.fillRect(x - 37 + i * 15, y - 10, 12, 24); g.fillStyle(0xd8a83a, 1); g.fillRect(x - 42, y + 12, 84, 5);
  if (fill > 0) { g.lineStyle(7, INK, 0.8); g.strokeCircle(x, y - 54, 20); g.lineStyle(5, 0xffe08a, 1); g.beginPath(); g.arc(x, y - 54, 20, -TAU / 4, -TAU / 4 + TAU * fill); g.strokePath(); }
  const k = (t * 1.2) % 1; g.fillStyle(glow, 1 - k); g.fillTriangle(x - 9, y - 20 - k * 20, x + 9, y - 20 - k * 20, x, y - 32 - k * 20);
}
export function drawHatch(g: G, x: number, y: number, fill: number, t: number, locked: boolean): void {
  g.fillStyle(0x000000, 0.35); g.fillEllipse(x, y + 4, 96, 62); g.fillStyle(INK, 1); g.fillEllipse(x, y, 86, 56); g.fillStyle(0x6a4a30, 1); g.fillEllipse(x, y, 78, 49); g.fillStyle(0x07040a, 1); g.fillEllipse(x, y + 2, 64, 39);
  for (const s of [-1, 1]) { g.fillStyle(0x8a5c34, 1); g.fillRect(x + s * 13 - 3, y - 26, 6, 38); } for (let i = 0; i < 3; i++) { g.fillStyle(0xb08256, 1); g.fillRect(x - 13, y - 20 + i * 11, 26, 4); }
  if (locked) { g.lineStyle(7, INK, 1); g.lineBetween(x - 30, y - 16, x + 30, y + 16); g.lineBetween(x + 30, y - 16, x - 30, y + 16); g.lineStyle(4, 0x9a9aa4, 1); g.lineBetween(x - 30, y - 16, x + 30, y + 16); g.lineBetween(x + 30, y - 16, x - 30, y + 16); return; }
  const k = (t * 1.2) % 1; g.fillStyle(0xffe08a, 1 - k); g.fillTriangle(x - 10, y - 66 + k * 18, x + 10, y - 66 + k * 18, x, y - 52 + k * 18);
  if (fill > 0) { g.lineStyle(7, INK, 0.8); g.strokeCircle(x, y, 46); g.lineStyle(5, 0xffe08a, 1); g.beginPath(); g.arc(x, y, 46, -TAU / 4, -TAU / 4 + TAU * fill); g.strokePath(); }
}
export const LIFT_AT = LIFT, FLOOR_BOX = BOX;

const HEADS = [0x8a8a92, 0xa8a8b4, 0xd8a84a, 0xe8dcc0, 0xff8a4a, 0x8a6ad8, 0xfff0a0];
/** The pickaxe as it comes down, out from the middle of whoever holds it. */
export function drawSwing(g: G, x: number, y: number, a: number, lvl: number, alpha: number): void {
  const c = Math.cos(a), s = Math.sin(a), at = (d: number, off: number): { x: number; y: number } => ({ x: x + c * d - s * off, y: y + s * d + c * off });
  const line = (w: number, col: number, p: { x: number; y: number }, q: { x: number; y: number }): void => { g.lineStyle(w, col, alpha); g.lineBetween(p.x, p.y, q.x, q.y); };
  line(8, 0x1a1210, at(16, 0), at(55, 0)); line(4.5, 0x9a6a3a, at(16, 0), at(55, 0));
  const head = [at(56, -24), at(62, -9), at(62, 9), at(56, 24), at(51, 9), at(51, -9)];
  g.fillStyle(HEADS[Math.min(6, lvl)], alpha); g.fillPoints(head, true); g.lineStyle(2.5, 0x1a1210, alpha); g.strokePoints(head, true, true);
  line(2, 0xffffff, at(60, -13), at(61, 6));
}
