import { mixC, stroke, type G } from '../../../../isles/art/IsleArt';
import type { Pt } from '../../JourneyTypes';
import { fillPts } from '../kit';

/** Stone, timber and dust: what Bedrock Hold is made of. */
export const TIMBER = 0x9a6c3c, SAND = 0xd8b880, STONE = 0x9a8c78, INK = 0x140e0a;

/** A ragged lump, turned by `a`. The same `seed` is always the same lump. */
export function slabOf(g: G, x: number, y: number, r: number, seed: number, color: number, a = 0, alpha = 1): void {
  const pts = (k: number, dy = 0): Pt[] => { const o: Pt[] = []; for (let i = 0; i < 8; i++) { const q = a + (i / 8) * 6.283, s = 0.78 + (Math.abs(Math.sin(seed * 1.7 + i * 2.3)) * 0.3); o.push({ x: x + Math.cos(q) * r * s * k, y: y + dy + Math.sin(q) * r * s * k * 0.86 }); } return o; };
  fillPts(g, pts(1.12), INK, alpha); fillPts(g, pts(1), mixC(color, 0x000000, 0.22), alpha); fillPts(g, pts(0.82, -r * 0.13), color, alpha); fillPts(g, pts(0.45, -r * 0.3), mixC(color, 0xffffff, 0.28), alpha * 0.8);
  g.lineStyle(1.6, 0x2a1e16, 0.6 * alpha); g.lineBetween(x - r * 0.3, y - r * 0.1, x + r * 0.1, y + r * 0.25); g.lineBetween(x + r * 0.1, y + r * 0.25, x + r * 0.42, y + r * 0.1);
}

/** Cut stone: `x` the middle, `y` the foot. The Regent's mark on the front. */
export function block(g: G, x: number, y: number, w: number, h: number, color = STONE, mark = true, alpha = 1): void {
  const top = h * 0.36;
  g.fillStyle(INK, alpha); g.fillRoundedRect(x - w / 2 - 3, y - h - 3, w + 6, h + 6, 4);
  g.fillStyle(mixC(color, 0x000000, 0.18), alpha); g.fillRect(x - w / 2, y - h + top, w, h - top); g.fillStyle(mixC(color, 0xffffff, 0.22), alpha); g.fillRect(x - w / 2, y - h, w, top); g.fillStyle(mixC(color, 0xffffff, 0.42), alpha); g.fillRect(x - w / 2, y - h, w, 2.5);
  g.fillStyle(mixC(color, 0x000000, 0.4), alpha); g.fillRect(x + w / 2 - 4, y - h + top, 4, h - top);
  for (let i = 0; i < 4; i++) g.fillRect(x - w * 0.36 + ((i * 41) % (w * 0.7)), y - h + 4 + ((i * 7) % Math.max(4, top - 5)), 4, 1.6);
  if (mark) { const cy = y - (h - top) / 2, r = Math.min(w, h) * 0.13; g.lineStyle(2, 0x8a2a1a, alpha); g.strokeCircle(x, cy, r); g.lineBetween(x, cy - r, x, cy + r); g.lineBetween(x - r, cy, x + r, cy); }
}

/** Dust coming down in a thread to (x, y), from `h` above. */
export function dustFall(g: G, x: number, y: number, t: number, h: number, a: number, color = SAND): void {
  g.lineStyle(3.5, color, 0.16 * a); g.lineBetween(x, y - h, x + Math.sin(t) * 2, y);
  for (let i = 0; i < 6; i++) { const u = (t * 0.9 + i / 6) % 1; g.fillStyle(color, a * (0.35 + 0.65 * u)); g.fillCircle(x + Math.sin(i * 5 + t * 2) * 3.5, y - h * (1 - u * u), 1.6 + u * 1.7); }
  g.fillStyle(color, 0.3 * a); g.fillEllipse(x, y, 22, 8);
}

/** A pit prop, standing: post, cap, wedge. `k` how far it has been driven in. */
export function prop(g: G, hi: G, x: number, y: number, k = 1, h = 104): void {
  g.fillStyle(0x0a0604, 0.45); g.fillEllipse(x, y + 3, 44, 15); g.fillStyle(INK, 1); g.fillRoundedRect(x - 20, y - 7, 40, 13, 3); g.fillStyle(mixC(TIMBER, 0x000000, 0.2), 1); g.fillRoundedRect(x - 17, y - 5, 34, 8, 2);
  const lean = (1 - k) * 22, top = y - h;
  stroke(hi, [{ x, y: y - 4 }, { x: x + lean, y: top }], 19, INK); stroke(hi, [{ x, y: y - 4 }, { x: x + lean, y: top }], 13, TIMBER); stroke(hi, [{ x: x - 3, y: y - 6 }, { x: x + lean - 3, y: top }], 3, 0xc89a60);
  for (let i = 1; i < 4; i++) { const u = i / 4; hi.fillStyle(0x6a4522, 1); hi.fillEllipse(x + lean * u + 2, y - h * u, 5, 3); }
  hi.fillStyle(INK, 1); hi.fillRoundedRect(x + lean - 37, top - 13, 74, 16, 3); hi.fillStyle(0xa87846, 1); hi.fillRoundedRect(x + lean - 34, top - 10, 68, 10, 2); hi.fillStyle(0xd0a468, 1); hi.fillRect(x + lean - 34, top - 10, 68, 3);
  if (k >= 1) { hi.fillStyle(0xe8d0a0, 1); hi.fillTriangle(x - 13, top + 3, x + 2, top + 3, x - 13, top + 12); }
}

/** A timber over somebody's shoulder. */
export function timber(g: G, x: number, y: number, a = -0.12, l = 104): void {
  const c = Math.cos(a) * l / 2, s = Math.sin(a) * l / 2, A = { x: x - c, y: y - s }, B = { x: x + c, y: y + s };
  stroke(g, [A, B], 17, INK); stroke(g, [A, B], 12, TIMBER); stroke(g, [{ x: A.x, y: A.y - 3 }, { x: B.x, y: B.y - 3 }], 3, 0xc89a60);
  for (const e of [A, B]) { g.fillStyle(0xe0bc84, 1); g.fillEllipse(e.x, e.y, 9, 12); g.lineStyle(1.2, 0x8a5c30, 1); g.strokeEllipse(e.x, e.y, 5, 7); }
}

/** A wicker basket; `full` of spoil. */
export function basket(g: G, x: number, y: number, full = true): void {
  g.fillStyle(0x0a0604, 0.4); g.fillEllipse(x, y + 12, 40, 12);
  g.fillStyle(INK, 1); g.beginPath(); g.moveTo(x - 21, y - 8); g.lineTo(x + 21, y - 8); g.lineTo(x + 15, y + 14); g.lineTo(x - 15, y + 14); g.closePath(); g.fillPath();
  g.fillStyle(0xb88444, 1); g.beginPath(); g.moveTo(x - 18, y - 6); g.lineTo(x + 18, y - 6); g.lineTo(x + 13, y + 11); g.lineTo(x - 13, y + 11); g.closePath(); g.fillPath();
  for (let r = 0; r < 3; r++) for (let i = -2; i <= 2; i++) { g.fillStyle((i + r) % 2 ? 0x8a5c2c : 0xd8a864, 1); g.fillRect(x + i * 6.4 - 2.4, y - 4 + r * 5, 5, 3.4); }
  if (full) for (const [dx, dy, r] of [[-9, -11, 8], [8, -11, 8], [0, -15, 9]]) slabOf(g, x + dx, y + dy, r, dx + 3, 0x9a8468);
  g.lineStyle(4, INK, 1); g.strokeEllipse(x, y - 7, 40, 11); g.lineStyle(2.4, 0xd8a864, 1); g.strokeEllipse(x, y - 7, 40, 11);
}

/** A powder keg with a red band. */
export function keg(g: G, x: number, y: number): void {
  g.fillStyle(INK, 1); g.fillRoundedRect(x - 15, y - 17, 30, 36, 8); g.fillStyle(0x9a5a2c, 1); g.fillRoundedRect(x - 12, y - 14, 24, 30, 6); g.fillStyle(0xc8844a, 1); g.fillRect(x - 8, y - 12, 4, 26);
  g.fillStyle(0xc83a24, 1); g.fillRect(x - 12, y - 4, 24, 9); g.fillStyle(0x3a3634, 1); g.fillRect(x - 13, y - 11, 26, 3.5); g.fillRect(x - 13, y + 9, 26, 3.5);
  g.fillStyle(0xffe0a0, 1); g.fillTriangle(x - 4, y + 3, x + 4, y + 3, x, y - 3); g.fillStyle(INK, 1); g.fillEllipse(x, y - 14, 9, 4);
}

/** Straight work: floor of big worn flags, each a little different. */
export function flags(g: G, x: number, y: number, w: number, h: number, base: number, r: () => number, sw = 104, sh = 46): void {
  g.fillStyle(mixC(base, 0x000000, 0.45), 1); g.fillRect(x, y, w, h);
  for (let yy = 0, n = 0; yy < h; yy += sh, n++) for (let xx = n % 2 ? -sw / 2 : 0; xx < w; xx += sw) {
    const x0 = Math.max(x, x + xx + 1.5), x1 = Math.min(x + w, x + xx + sw - 1.5), y1 = Math.min(y + h, y + yy + sh - 1.5);
    if (x1 - x0 < 4) continue;
    const c = mixC(base, r() < 0.5 ? 0xffffff : 0x000000, r() * 0.14);
    g.fillStyle(c, 1); g.fillRect(x0, y + yy + 1.5, x1 - x0, y1 - y - yy - 1.5); g.fillStyle(mixC(c, 0xffffff, 0.2), 0.8); g.fillRect(x0, y + yy + 1.5, x1 - x0, 2);
    if (r() < 0.3) { g.lineStyle(1.5, 0x1a120c, 0.5); const cx = x0 + r() * (x1 - x0) * 0.8, cy = y + yy + 6; g.lineBetween(cx, cy, cx + 12 + r() * 14, cy + 14); g.lineBetween(cx + 14, cy + 12, cx + 20, cy + 26); }
    if (r() < 0.5) { g.fillStyle(0x1a120c, 0.25); g.fillEllipse(x0 + r() * (x1 - x0), y + yy + r() * sh, 14 + r() * 20, 6); }
  }
}
