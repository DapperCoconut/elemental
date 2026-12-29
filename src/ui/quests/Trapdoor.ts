import Phaser from 'phaser';
import { mix } from '../Theme';

/** The trapdoor in the floor before Venom's counter, in the stall's own coordinates. */
export const TRAPDOOR = { x: 310, y: 578, w: 216, h: 76 };

type G = Phaser.GameObjects.Graphics;
const poly = (g: G, pts: [number, number][], c: number, a = 1): void => { g.fillStyle(c, a); g.fillPoints(pts.map(([x, y]) => new Phaser.Geom.Point(x, y)), true); };

/**
 * Drawn every frame. `locked`: a padlock, and something breathing in the cracks. `open`: the lock is off and the green
 * gets out. `forbidden`: the other key has been turned too, and the light is red with eyes in it.
 */
export function drawTrapdoor(g: G, t: number, state: 'locked' | 'open' | 'forbidden', hot: boolean): void {
  const { x, y, w, h } = TRAPDOOR, top = y - h / 2, bot = y + h / 2, lit = state !== 'locked', c = state === 'forbidden' ? 0xff3a5a : 0x7aff4a;
  const breath = 0.5 + 0.5 * Math.sin(t * 1.7), l = x - w / 2, r = x + w / 2, inset = 16;
  // Light spilling on to the flags round it.
  if (lit) for (let i = 4; i >= 1; i--) { g.fillStyle(c, (0.035 + 0.02 * breath) * (hot ? 1.8 : 1)); g.fillEllipse(x, y + 4, w + i * 34, h + i * 20); }
  // The frame, in the floor's perspective, and the hole.
  poly(g, [[l + inset - 9, top - 6], [r - inset + 9, top - 6], [r + 12, bot + 7], [l - 12, bot + 7]], 0x0a0e0a);
  poly(g, [[l + inset - 6, top - 4], [r - inset + 6, top - 4], [r + 8, bot + 4], [l - 8, bot + 4]], hot ? 0x7a8a7c : 0x4a5a4e);
  poly(g, [[l + inset, top], [r - inset, top], [r, bot], [l, bot]], lit ? mix(0x050805, c, 0.35 + 0.25 * breath) : 0x050805);
  if (state === 'forbidden') for (const [ex, ey, s] of [[-62, 4, 5], [18, -10, 4], [70, 14, 6]] as const) {
    if (Math.sin(t * 0.9 + ex) < -0.75) continue;
    g.fillStyle(0xfff0d0, 0.95); g.fillEllipse(x + ex, y + ey, s * 2.6, s * 1.7); g.fillStyle(0x2a0008, 1); g.fillEllipse(x + ex + Math.sin(t + ex) * 2, y + ey, s * 0.7, s * 1.6);
  }
  // Six planks with gaps the light gets through. They lift a little when somebody leans on it.
  const lift = hot && lit ? 7 : 0, n = 6;
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, gap = lit ? 2.6 : 1.6;
    const tx = (k: number): number => l + inset + (w - inset * 2) * k, bx = (k: number): number => l + w * k;
    const wood = mix(mix(0x5a3f26, 0x2a3a22, 0.35), 0x000000, (i % 3) * 0.12 + (lit ? 0 : 0.2));
    poly(g, [[tx(a) + gap / 2, top + 2 - lift], [tx(b) - gap / 2, top + 2 - lift], [bx(b) - gap / 2, bot - 2], [bx(a) + gap / 2, bot - 2]], wood);
    g.lineStyle(1, mix(wood, 0x000000, 0.45), 0.8); g.lineBetween((tx(a) + tx(b)) / 2 - 3, top + 6 - lift, (bx(a) + bx(b)) / 2 - 4, bot - 6);
    g.lineStyle(1, mix(wood, 0xffffff, 0.25), 0.5); g.lineBetween(tx(a) + gap, top + 3 - lift, bx(a) + gap + 1, bot - 3);
  }
  // Two iron straps, hinged at the back.
  for (const s of [0.2, 0.8]) {
    const at = (k: number): [number, number] => [l + inset * (1 - k) + (w - inset * 2 * (1 - k)) * s, top + 1 - lift * (1 - k) + (h - 4) * k];
    const [ax, ay] = at(0), [cx, cy] = at(1);
    g.lineStyle(9, 0x14181a, 1); g.lineBetween(ax, ay, cx, cy); g.lineStyle(5, 0x5a666c, 1); g.lineBetween(ax, ay, cx, cy);
    for (const k of [0.15, 0.5, 0.85]) { const [px, py] = at(k); g.fillStyle(0xa8b4ba, 1); g.fillCircle(px, py, 2.1); }
  }
  // Acid has been at one corner; webs hold the other.
  g.fillStyle(0x7ae84a, 0.75); g.fillEllipse(l + 30, bot - 8, 34, 9); g.fillEllipse(l + 14, bot + 3, 18, 6);
  g.lineStyle(1, 0xe8f0e8, 0.35);
  for (let i = 0; i < 4; i++) g.lineBetween(r - 20, top + 1, r - 8 + i * 5 - 14, top + 14 + i * 9);
  for (let i = 1; i < 4; i++) g.lineBetween(r - 22 - i, top + 3 + i * 8, r - 14 + i * 5, top + 2 + i * 7);
  if (lit) {
    // A ring to pull.
    g.lineStyle(4, 0x14181a, 1); g.strokeEllipse(x, bot - 15, 26, 13); g.lineStyle(2.4, hot ? 0xffe08a : 0xa8b4ba, 1); g.strokeEllipse(x, bot - 15.5, 26, 13);
    return;
  }
  // Chained and padlocked. Now and then it jumps.
  const jump = Math.sin(t * 0.7) > 0.96 ? Math.sin(t * 60) * 2 : 0, ly = y + 5 + jump;
  for (let i = 0; i < 15; i++) { const k = i / 14, px = l + 10 + (w - 20) * k; g.lineStyle(2.4, i % 2 ? 0x8a969c : 0x5a666c, 1); g.strokeEllipse(px, y - 4 + Math.sin(k * Math.PI) * 7 + jump, i % 2 ? 11 : 7, i % 2 ? 5 : 7); }
  g.lineStyle(4, 0x8a969c, 1); g.strokeEllipse(x, ly - 5, 17, 20);
  g.fillStyle(0x3a2a0a, 1); g.fillRoundedRect(x - 15, ly - 3, 30, 25, 5); g.fillStyle(hot ? 0xe8c050 : 0xb8923a, 1); g.fillRoundedRect(x - 13.5, ly - 1.5, 27, 22, 4);
  g.fillStyle(0x1a1206, 1); g.fillCircle(x, ly + 7, 3.6); g.fillTriangle(x - 2, ly + 8, x + 2, ly + 8, x, ly + 16);
}
