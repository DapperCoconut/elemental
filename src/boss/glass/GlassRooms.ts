import type Phaser from 'phaser';
import { MOSAIC } from '../../elements/kits/GlassVisuals';
import { darken, lighten, mix } from '../../ui';
import { FLOOR_Y, W, type Storey } from './GlassCourses';
import type { Pane } from './GlassMove';
import { GOLD, LEAD, LEAD_LIT, drawTiles, edge, hash, mosaic, poly, pool, splinter, type G, type Pt } from './GlassTiles';

/** The inside of the tower: four storeys and the hall at the top, each painted once, and the floor of the hall whenever it changes. */

const H = 640;
interface Mood { low: number; high: number; stone: number; light: number; pal: number[] }
/** Buried in the dark at the bottom, in the morning at the top. */
const MOODS: Mood[] = [
  { low: 0x120d12, high: 0x33231f, stone: 0x6a4a32, light: 0xffb765, pal: [0xc8683a, 0xe09a3d, 0x8a3e4a, 0x4a7a86, 0xd8b860] },
  { low: 0x0b1420, high: 0x1c4654, stone: 0x3f6070, light: 0x9df0e4, pal: [0x3f9fc8, 0x48d6c8, 0x5a78d8, 0x7fd8a0, 0xbfe9e6] },
  { low: 0x140f26, high: 0x3d2a5c, stone: 0x594a78, light: 0xe6a8ff, pal: [0xa86fe0, 0xf07ab8, 0x5a6ae0, 0x4fb3e8, 0xe8c45a] },
  { low: 0x2a1626, high: 0x8c4a4a, stone: 0x93685c, light: 0xffe0a8, pal: [0xe8504a, 0xf2b33d, 0xf07ab8, 0xffd98a, 0x4fb3e8] },
  { low: 0x0d1220, high: 0x2c3f66, stone: 0x51648a, light: 0xfff0d0, pal: [...MOSAIC] },
];

const arch = (x: number, y: number, w: number, h: number): Pt[] => { const p: Pt[] = [[x - w / 2, y + h]]; for (let i = 0; i <= 14; i++) { const a = Math.PI + (Math.PI * i) / 14; p.push([x + Math.cos(a) * (w / 2), y + w * 0.62 + Math.sin(a) * w * 0.62]); } p.push([x + w / 2, y + h]); return p; };
const grown = (p: Pt[], x: number, y: number, d: number): Pt[] => p.map(([a, b]) => { const k = Math.hypot(a - x, b - y) || 1; return [a + ((a - x) / k) * d, b + ((b - y) / k) * d]; });

function wall(g: G, m: Mood): void {
  for (let i = 0; i < 64; i++) { g.fillStyle(mix(m.high, m.low, i / 63), 1); g.fillRect(0, i * 10, W, 11); }
  for (let r = 0; r < 17; r++) {
    let x = -hash(r * 3) * 90;
    while (x < W) {
      const w = 58 + hash(r * 31 + x) * 62, k = hash(r * 7 + x * 1.7), c = mix(mix(m.high, m.low, r / 17), m.stone, 0.16 + k * 0.16);
      g.fillStyle(c, 0.85); g.fillRoundedRect(x + 1.5, r * 40 + 1.5, w - 3, 37, 3);
      g.fillStyle(lighten(c, 0.16), 0.35); g.fillRect(x + 4, r * 40 + 3, w - 9, 2); g.fillStyle(darken(c, 0.4), 0.4); g.fillRect(x + 4, r * 40 + 34, w - 9, 3);
      // Sand that lightning ran through, set in the stone.
      if (k > 0.86) { g.lineStyle(2.4, mix(m.light, 0x9fd8d0, 0.5), 0.28); let px = x + 8, py = r * 40 + 8; for (let i = 0; i < 4; i++) { const nx = px + 9 + hash(x + i) * 9, ny = py + 3 + hash(x * 2 + i) * 7; g.lineBetween(px, py, nx, ny); px = nx; py = ny; } }
      x += w;
    }
  }
}

function window(g: G, x: number, y: number, w: number, h: number, m: Mood, seed: number): void {
  const o = arch(x, y, w, h), my = y + h / 2;
  pool(g, x, my, w * 1.1, h * 0.72, m.light, 0.12);
  g.fillStyle(darken(m.stone, 0.5), 1); poly(g, grown(o, x, my, 15)); g.fillStyle(m.stone, 1); poly(g, grown(o, x, my, 12)); g.fillStyle(lighten(m.stone, 0.22), 1); poly(g, grown(o, x, my, 9.5)); g.fillStyle(LEAD, 1); poly(g, grown(o, x, my, 4));
  drawTiles(g, mosaic(o, Math.round((w * h) / 520), seed, m.pal), (a, b) => [a, b], { t: seed, alpha: 0.86, lead: 2.2, wash: m.low, washed: 0.5 });
  // Its spine and its bars.
  g.lineStyle(4, LEAD, 1); g.lineBetween(x, y, x, y + h); for (let i = 1; i < 4; i++) g.lineBetween(x - w / 2, y + (h * i) / 4 + 12, x + w / 2, y + (h * i) / 4 + 12); g.lineStyle(1.2, LEAD_LIT, 0.8); g.lineBetween(x - 1, y + 4, x - 1, y + h);
  g.fillStyle(lighten(m.stone, 0.12), 1); g.fillRect(x - w / 2 - 18, y + h, w + 36, 11); g.fillStyle(darken(m.stone, 0.35), 1); g.fillRect(x - w / 2 - 14, y + h + 11, w + 28, 5);
}

function shafts(g: G, m: Mood, at: number[], y: number, w: number): void { for (const x of at) for (let k = 0; k < 3; k++) { const s = 60 + k * 40; g.fillStyle(m.pal[(k * 2 + Math.round(x)) % m.pal.length], 0.05); poly(g, [[x - w / 2 + k * 18, y], [x - w / 2 + k * 18 + 26, y], [x + 40 + s + 40, H], [x - 40 + s - 20, H]]); } }

function column(g: G, x: number, w: number, m: Mood): void {
  g.fillStyle(LEAD, 1); g.fillRect(x - w / 2 - 2, 0, w + 4, H);
  for (let i = 0; i < 6; i++) { g.fillStyle(mix(darken(m.stone, 0.45), lighten(m.stone, 0.15), Math.sin((i + 0.5) / 6 * Math.PI)), 1); g.fillRect(x - w / 2 + (w * i) / 6, 0, w / 6 + 0.5, H); }
  for (const y of [96, 330, 560]) { g.fillStyle(darken(m.stone, 0.5), 1); g.fillRect(x - w / 2 - 5, y - 2, w + 10, 16); g.fillStyle(GOLD, 0.75); g.fillRect(x - w / 2 - 4, y, w + 8, 3); g.fillStyle(lighten(m.stone, 0.2), 1); g.fillRect(x - w / 2 - 4, y + 4, w + 8, 7); }
}

/** A stone shelf with a skin of melted glass on it. */
export function paintSlab(g: G, p: Pane, stone: number, light: number): void {
  const { x, y, w } = p, n = Math.max(1, Math.round(w / 44));
  g.fillStyle(LEAD, 1); g.fillRoundedRect(x - 2, y - 2, w + 4, 23, 4); g.fillStyle(darken(stone, 0.2), 1); g.fillRoundedRect(x, y, w, 19, 3);
  for (let i = 0; i < n; i++) { const c = lighten(stone, 0.04 + hash(x + i) * 0.14); g.fillStyle(c, 1); g.fillRoundedRect(x + (w * i) / n + 1.5, y + 5, w / n - 3, 12, 2); g.fillStyle(darken(c, 0.35), 0.8); g.fillRect(x + (w * i) / n + 3, y + 14, w / n - 6, 2); }
  g.fillStyle(mix(light, 0xbfe9e6, 0.6), 0.95); g.fillRoundedRect(x - 1, y - 1, w + 2, 6, 3); g.fillStyle(0xffffff, 0.75); g.fillRect(x + 4, y, w - 12, 1.8);
  for (let i = 0; i < w / 17; i++) { const d = 4 + hash(x * 3 + i) * 11; g.fillStyle(mix(light, 0xbfe9e6, 0.6), 0.75); g.fillTriangle(x + 5 + i * 17, y + 3, x + 12 + i * 17, y + 3, x + 8.5 + i * 17, y + 4 + d); }
  for (const bx of [x + 14, x + w - 14]) { if (bx < 30 || bx > W - 30) continue; g.fillStyle(LEAD, 1); g.fillTriangle(bx - 10, y + 20, bx + 10, y + 20, bx, y + 40); g.fillStyle(darken(stone, 0.12), 1); g.fillTriangle(bx - 7, y + 20, bx + 7, y + 20, bx, y + 35); }
}

function pit(g: G, m: Mood, x0 = 0, x1 = W, top = 582): void {
  g.fillStyle(darken(m.low, 0.5), 1); g.fillRect(x0, top, x1 - x0, H - top);
  for (let i = 0; i < (x1 - x0) / 11; i++) { const x = x0 + i * 11 + hash(i + x0) * 8, h = 16 + hash(i * 3 + 1) * 34; splinter(g, x, top + 14, -Math.PI / 2 + (hash(i * 5) - 0.5) * 0.7, h, mix(m.pal[i % m.pal.length], m.low, 0.35), 0.95); }
}

function door(g: G, x: number, y: number, m: Mood, grand: boolean): void {
  const w = grand ? 58 : 42, h = grand ? 76 : 60, o = arch(x, y - h, w, h);
  g.fillStyle(LEAD, 1); poly(g, grown(o, x, y - h / 2, 10)); g.fillStyle(lighten(m.stone, 0.2), 1); poly(g, grown(o, x, y - h / 2, 8)); g.fillStyle(GOLD, 0.9); poly(g, grown(o, x, y - h / 2, 3)); g.fillStyle(0x0a0b14, 1); poly(g, o);
  drawTiles(g, mosaic(o, grand ? 26 : 13, 77 + x, grand ? MOSAIC : m.pal), (a, b) => [a, b], { t: 4, alpha: 0.55, lead: 1.6 });
}

const bake = (scene: Phaser.Scene, depth: number, paint: (g: G) => void): Phaser.GameObjects.RenderTexture => {
  const g = scene.make.graphics({}, false); paint(g);
  const rt = scene.add.renderTexture(0, 0, W, H).setOrigin(0).setDepth(depth); rt.draw(g); g.destroy(); return rt;
};

export const moodOf = (storey: number): { stone: number; light: number } => MOODS[Math.min(storey, 4)];

export function paintStorey(scene: Phaser.Scene, i: number, s: Storey): Phaser.GameObjects.RenderTexture {
  const m = MOODS[i];
  return bake(scene, -50, (g) => {
    wall(g, m);
    const at = [[212, 480, 748], [300, 660], [180, 480, 780], [240, 720]][i], w = [92, 150, 96, 176][i], h = [210, 300, 250, 320][i], y = [150, 110, 130, 90][i];
    at.forEach((x, k) => window(g, x, y, w, h, m, 3 + i * 10 + k)); shafts(g, m, at, y + h, w);
    if (i === 0) {
      // The dune has come in through the far wall, and it has not stopped.
      for (let k = 0; k < 3; k++) { g.fillStyle(mix(0xb4823e, 0x3a2418, 0.2 + k * 0.22), 1); const p: Pt[] = [[W, 470 + k * 34]]; for (let j = 0; j <= 20; j++) p.push([W - j * 30, 470 + k * 34 + j * (4.8 - k * 0.6) + Math.sin(j * 0.9 + k) * 5]); p.push([W - 600, H], [W, H]); poly(g, p); }
      for (let k = 0; k < 160; k++) { g.fillStyle(0xf2d496, 0.35); g.fillRect(560 + hash(k) * 400, 505 + hash(k + 300) * 100, 1.5, 1.5); }
    }
    pit(g, m); column(g, 8, 34, m); column(g, W - 8, 34, m);
    for (const p of s.panes) if (p.kind === 'slab') paintSlab(g, p, m.stone, m.light);
    door(g, s.door.x, s.door.y, m, i === 3);
    // The post of the lantern: its light is drawn live.
    const { x, y: ly } = s.lantern; g.fillStyle(LEAD, 1); g.fillRect(x - 3.5, ly - 44, 7, 44); g.fillRect(x - 9, ly - 5, 18, 5); g.fillStyle(GOLD, 1); g.fillRect(x - 2, ly - 43, 3, 40); g.fillRect(x - 7, ly - 4, 14, 2);
  });
}

/** The hall under the crown: one great rose window, and them in front of it. */
export function paintHall(scene: Phaser.Scene): Phaser.GameObjects.RenderTexture {
  const m = MOODS[4];
  return bake(scene, -50, (g) => {
    wall(g, m);
    const cx = 480, cy = 282, R = 196;
    pool(g, cx, cy, 420, 330, m.light, 0.16);
    g.fillStyle(LEAD, 1); g.fillCircle(cx, cy, R + 24); g.fillStyle(darken(m.stone, 0.1), 1); g.fillCircle(cx, cy, R + 21); g.fillStyle(lighten(m.stone, 0.24), 1); g.fillCircle(cx, cy, R + 15); g.fillStyle(LEAD, 1); g.fillCircle(cx, cy, R + 4);
    const wedge = (r0: number, r1: number, a0: number, a1: number): Pt[] => { const p: Pt[] = [], n = a1 - a0 > 3 ? 30 : 5; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; p.push([cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]); } if (r0 > 0) for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; p.push([cx + Math.cos(a) * r0, cy + Math.sin(a) * r0]); } return p; };
    const ring = (n: number, r0: number, r1: number, tiles: number, off: number): void => { for (let i = 0; i < n; i++) { const a0 = ((i + off) / n) * Math.PI * 2, a1 = ((i + 1 + off) / n) * Math.PI * 2, o = wedge(r0, r1, a0 + 0.012, a1 - 0.012), c = MOSAIC[i % MOSAIC.length]; drawTiles(g, mosaic(o, tiles, 40 + i + r0, [c, lighten(c, 0.3), darken(c, 0.25), MOSAIC[(i + 2) % MOSAIC.length]]), (a, b) => [a, b], { t: i, alpha: 0.88, lead: 1.8, wash: m.low, washed: 0.42 }); g.lineStyle(5, LEAD, 1); edge(g, o); g.lineStyle(1.4, LEAD_LIT, 0.7); edge(g, o); } };
    ring(14, 118, R, 7, 0); ring(14, 52, 112, 4, 0.5);
    drawTiles(g, mosaic(wedge(0, 46, 0, Math.PI * 1.999), 15, 9, [0xf2b33d, 0xffe08a, 0xe8504a]), (a, b) => [a, b], { t: 2, alpha: 0.95, lead: 2, wash: m.low, washed: 0.3 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; g.fillStyle(LEAD, 1); g.fillCircle(cx + Math.cos(a) * 115, cy + Math.sin(a) * 115, 7.5); g.fillStyle(GOLD, 1); g.fillCircle(cx + Math.cos(a) * 115, cy + Math.sin(a) * 115, 4.5); }
    window(g, 142, 170, 84, 240, m, 61); window(g, 818, 170, 84, 240, m, 62);
    shafts(g, m, [330, 480, 630], 480, 150);
    column(g, 236, 30, m); column(g, 724, 30, m); column(g, 6, 38, m); column(g, W - 6, 38, m);
    pit(g, m, 0, W, 584);
  });
}

/** The floor of the hall, one polished sheet or what is left of it. */
export function paintFloor(g: G, floor: Pane[]): void {
  const m = MOODS[4]; g.clear();
  for (const p of floor) {
    const y = FLOOR_Y, x1 = p.x + p.w, cutL = p.x > 0, cutR = x1 < W, jag = (x: number, s: number): Pt[] => [[x, y], [x + s * 7, y + 16], [x - s * 2, y + 28], [x + s * 9, y + 46], [x + s * 3, H]];
    const o: Pt[] = [...(cutL ? jag(p.x, 1).reverse() : [[p.x, H], [p.x, y]] as Pt[]), ...(cutR ? jag(x1, -1) : [[x1, y], [x1, H]] as Pt[])];
    g.fillStyle(LEAD, 1); poly(g, o); drawTiles(g, mosaic(o, Math.max(6, Math.round(p.w / 26)), 21 + p.x, [0x35507e, 0x456a94, 0x2d4468, 0x54609a, 0x3b6f86]), (a, b) => [a, b], { t: 3, lead: 1.5 });
    // What it mirrors of the window above.
    for (let i = 0; i < p.w / 34; i++) { g.fillStyle(MOSAIC[i % MOSAIC.length], 0.16); g.fillEllipse(p.x + 17 + i * 34, y + 14, 30, 13); }
    g.fillStyle(0xdffcff, 0.95); g.fillRect(p.x, y, p.w, 3); g.fillStyle(0xffffff, 0.5); g.fillRect(p.x + 6, y + 5, p.w - 12, 1.5);
    g.lineStyle(2, m.light, 0.5); if (cutL) g.lineBetween(p.x, y, p.x + 7, y + 16); if (cutR) g.lineBetween(x1, y, x1 - 7, y + 16);
    // Teeth along a broken edge, leaning over the drop.
    for (const [ex, d] of [[p.x, 1], [x1, -1]] as const) if (ex > 0 && ex < W) for (let i = 0; i < 4; i++) splinter(g, ex + d * (4 + i * 9), y - 2 + i, -Math.PI / 2 - d * (0.7 - i * 0.16), 22 - i * 4, MOSAIC[(i * 2 + 1) % 7]);
  }
}
