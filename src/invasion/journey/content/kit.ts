import { mixC, stroke, type G } from '../../../isles/art/IsleArt';
import type { Pt } from '../JourneyTypes';

/** Bits any isle's objectives may draw with. Shapes only: what they mean belongs to the isle. */

/** A rope that sags; `taut` 1 is a straight line. */
export function rope(g: G, a: Pt, b: Pt, color = 0xc8a874, w = 4, taut = 0.6, t = 0): void {
  const sag = (1 - taut) * Math.hypot(b.x - a.x, b.y - a.y) * 0.22, pts: Pt[] = [];
  for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * (sag + Math.sin(t * 3 + i) * (1 - taut) * 2) }); }
  stroke(g, pts, w + 3, 0x120c08, 0.8); stroke(g, pts, w, color); stroke(g, pts.map((p) => ({ x: p.x, y: p.y - w * 0.25 })), w * 0.3, mixC(color, 0xffffff, 0.5));
}

/** A hand wheel, seen a little from above, turned by `a`. */
export function handWheel(g: G, x: number, y: number, r: number, a: number, color: number): void {
  g.fillStyle(0x0a0808, 0.4); g.fillEllipse(x, y + r * 0.95, r * 2.1, r * 0.7);
  g.fillStyle(mixC(color, 0x000000, 0.65), 1); g.fillRect(x - r * 0.22, y, r * 0.44, r * 0.95);
  g.lineStyle(r * 0.34, 0x140e0c, 1); g.strokeCircle(x, y, r);
  g.lineStyle(r * 0.22, color, 1); g.strokeCircle(x, y, r);
  for (let i = 0; i < 6; i++) { const q = a + (i * Math.PI) / 3; g.lineStyle(r * 0.14, mixC(color, 0x000000, 0.2), 1); g.lineBetween(x, y, x + Math.cos(q) * r * 1.22, y + Math.sin(q) * r * 1.22); g.fillStyle(mixC(color, 0xffffff, 0.3), 1); g.fillCircle(x + Math.cos(q) * r * 1.22, y + Math.sin(q) * r * 1.22, r * 0.14); }
  g.fillStyle(mixC(color, 0xffffff, 0.35), 1); g.fillCircle(x, y, r * 0.22);
}

/** A stout post with a rope collar. */
export function post(g: G, x: number, y: number, h: number, wood: number, tied = false): void {
  g.fillStyle(0x0a0808, 0.4); g.fillEllipse(x, y + 3, 30, 11);
  g.fillStyle(0x140e0a, 1); g.fillRoundedRect(x - 9, y - h - 2, 18, h + 4, 4);
  g.fillStyle(wood, 1); g.fillRoundedRect(x - 7, y - h, 14, h, 3); g.fillStyle(mixC(wood, 0xffffff, 0.3), 1); g.fillRect(x - 5, y - h + 2, 3, h - 5);
  g.fillStyle(mixC(wood, 0xffffff, 0.2), 1); g.fillEllipse(x, y - h, 14, 6);
  if (tied) for (let i = 0; i < 3; i++) { g.fillStyle(i % 2 ? 0xb89058 : 0xd8b880, 1); g.fillRoundedRect(x - 9, y - h * 0.62 + i * 4, 18, 4, 2); }
}

/** A shape with a wandering edge: water, ink, slick. `k` scales it. */
export function wobble(x: number, y: number, rx: number, ry: number, t: number, seed: number, rough = 0.05): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2, q = 1 + Math.sin(a * 3 + seed) * rough + Math.sin(a * 5 - seed * 2 + t * 0.9) * rough * 0.7 + Math.sin(a * 9 + t * 1.6) * rough * 0.25; pts.push({ x: x + Math.cos(a) * rx * q, y: y + Math.sin(a) * ry * q }); }
  return pts;
}
export function fillPts(g: G, pts: Pt[], color: number, a: number): void {
  g.fillStyle(color, a); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const p of pts) g.lineTo(p.x, p.y); g.closePath(); g.fillPath();
}
export function edgePts(g: G, pts: Pt[], w: number, color: number, a: number): void {
  g.lineStyle(w, color, a); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const p of pts) g.lineTo(p.x, p.y); g.closePath(); g.strokePath();
}

/** Drops thrown up and out of a point: `k` 0–1 of its life. */
export function spray(g: G, x: number, y: number, k: number, r: number, n: number, color: number): void {
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + i, d = r * k * (0.5 + ((i * 37) % 10) / 14); g.fillStyle(color, (1 - k) * 0.9); g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6 - Math.sin(k * Math.PI) * r * 0.55, 5 * (1 - k * 0.7)); }
  g.lineStyle(4 * (1 - k), color, 0.8 * (1 - k)); g.strokeEllipse(x, y, r * 2 * k, r * 1.2 * k);
}
