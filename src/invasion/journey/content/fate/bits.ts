import { glow, mixC, shadow, type G } from '../../../../isles/art/IsleArt';
import { BAIZE, CARD_BLACK, CARD_RED, chipStack, GILT, GILT_DARK, GILT_LIT, IVORY, IVORY_SHADE, MAHOGANY, MAHOGANY_DEEP, MAHOGANY_LIT, PIPS } from '../../../../isles/content/fate/isle/house/art';
import type { Pt } from '../../JourneyTypes';

/** Things this isle's objectives draw with. The House's own art does the cards, chips and wheels. */

/** One flat face of a die, `w`×`h` about (x, y), with its pips squashed to fit. */
export function dieFace(g: G, x: number, y: number, w: number, h: number, n: number, shade = 0, gold = false): void {
  if (w < 2 || h < 2) return;
  g.fillStyle(0x1a1408, 1); g.fillRoundedRect(x - w / 2 - 2.5, y - h / 2 - 2.5, w + 5, h + 5, Math.min(12, w / 4, h / 4));
  g.fillStyle(mixC(gold ? GILT : IVORY, 0x2a1c10, shade), 1); g.fillRoundedRect(x - w / 2, y - h / 2, w, h, Math.min(10, w / 4, h / 4));
  if (shade < 0.2) { g.fillStyle(0xffffff, 0.45); g.fillRoundedRect(x - w / 2 + 4, y - h / 2 + 3, w - 8, Math.max(1, h * 0.09), Math.min(4, h * 0.04)); }
  for (const [px, py] of PIPS[n]) {
    const q = n === 1 ? 0.15 : 0.095, cx = x + px * w * 0.4, cy = y + py * h * 0.4;
    g.fillStyle(mixC(n === 1 ? CARD_RED : CARD_BLACK, 0x000000, shade), 1); g.fillEllipse(cx, cy, w * q * 2, h * q * 2);
    g.fillStyle(0xffffff, 0.35 * (1 - shade)); g.fillEllipse(cx - w * 0.025, cy - h * 0.03, w * 0.05, h * 0.05);
  }
}

/** A polygon with an outline. */
export function slab(g: G, pts: Pt[], fill: number, line = 0x140c08, w = 3, a = 1): void {
  g.fillStyle(fill, a); g.fillPoints(pts, true, true); if (w) { g.lineStyle(w, line, a); g.strokePoints(pts, true, true); }
}

/** A wedge of a ring, seen from above: `sq` flattens it. */
export function wedge(g: G, x: number, y: number, r0: number, r1: number, a0: number, a1: number, color: number, a = 1, sq = 1): void {
  const pts: Pt[] = [], n = Math.max(3, Math.ceil((a1 - a0) / 0.14));
  for (let i = 0; i <= n; i++) { const q = a0 + ((a1 - a0) * i) / n; pts.push({ x: x + Math.cos(q) * r1, y: y + Math.sin(q) * r1 * sq }); }
  if (r0 > 0.5) for (let i = n; i >= 0; i--) { const q = a0 + ((a1 - a0) * i) / n; pts.push({ x: x + Math.cos(q) * r0, y: y + Math.sin(q) * r0 * sq }); } else pts.push({ x, y });
  g.fillStyle(color, a); g.fillPoints(pts, true, true);
}

/** Red and black rope posts, chips for feet. */
export function chipPile(g: G, x: number, y: number, seed: number): void {
  const c = [CARD_RED, CARD_BLACK, GILT, 0x2a5ab8];
  for (let i = 0; i < 5; i++) chipStack(g, x + [-22, 20, -4, 26, -28][i], y + [-10, -14, 4, 14, 14][i], 4 + ((seed * 7 + i * 5) % 6), c[(seed + i) % 4], 12);
}

/** An ivory ticket with a stub torn off one end. The number goes on top, as text. */
export function ticket(g: G, x: number, y: number, s: number, hot: boolean): void {
  const w = 40 * s, h = 22 * s;
  g.fillStyle(0x140c08, 1); g.fillRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4);
  g.fillStyle(hot ? GILT_LIT : IVORY, 1); g.fillRect(x - w / 2, y - h / 2, w, h); g.fillStyle(hot ? CARD_RED : IVORY_SHADE, 1); g.fillRect(x + w / 2 - 7 * s, y - h / 2, 2 * s, h);
  g.fillStyle(0x140c08, 1); for (const e of [-1, 1]) for (let i = -1; i <= 1; i++) g.fillCircle(x + (e * w) / 2, y + i * 7 * s, 2 * s);
}

/** A desk bell, a lever, anything brass that wants pulling, on a turned mahogany pedestal. */
export function pedestal(g: G, x: number, y: number, h: number, w = 34): void {
  shadow(g, x, y + 4, w * 1.7);
  g.fillStyle(0x120806, 1); g.fillEllipse(x, y, w * 1.35, w * 0.55); g.fillRect(x - w * 0.28 - 2, y - h, w * 0.56 + 4, h); g.fillEllipse(x, y - h, w * 1.2, w * 0.5);
  g.fillStyle(MAHOGANY, 1); g.fillEllipse(x, y - 3, w * 1.2, w * 0.42); g.fillRect(x - w * 0.28, y - h, w * 0.56, h - 4); g.fillStyle(MAHOGANY_LIT, 1); g.fillRect(x - w * 0.2, y - h, w * 0.12, h - 5);
  g.fillStyle(GILT_DARK, 1); g.fillRect(x - w * 0.3, y - h * 0.5, w * 0.6, 4); g.fillStyle(MAHOGANY_LIT, 1); g.fillEllipse(x, y - h - 1, w * 1.08, w * 0.4); g.fillStyle(BAIZE, 1); g.fillEllipse(x, y - h - 2, w * 0.86, w * 0.29);
}

/** A brass bell, `k` of the way through a swing. */
export function brassBell(g: G, x: number, y: number, s: number, k: number): void {
  const a = Math.sin(k * 9) * 0.35, X = (dx: number, dy: number): Pt => ({ x: x + dx * s * Math.cos(a) - dy * s * Math.sin(a), y: y + dx * s * Math.sin(a) + dy * s * Math.cos(a) });
  const c = X(0, 23); g.fillStyle(0x140c04, 1); g.fillCircle(c.x, c.y, 5 * s);
  slab(g, [X(-7, 0), X(7, 0), X(12, 12), X(18, 20), X(-18, 20), X(-12, 12)], GILT, 0x1a1004, 3);
  slab(g, [X(-4, 2), X(-1, 2), X(-6, 17), X(-11, 17)], GILT_LIT, 0, 0); const q = X(0, -4); g.fillStyle(GILT_DARK, 1); g.fillCircle(q.x, q.y, 4 * s);
}

/** A big lever in a slot. `k` 0 up, 1 thrown. */
export function lever(g: G, x: number, y: number, k: number, knob: number): void {
  const a = -Math.PI / 2 - 0.7 + k * 1.4, ex = x + Math.cos(a) * 40, ey = y + Math.sin(a) * 40;
  g.fillStyle(0x140c04, 1); g.fillEllipse(x, y, 32, 15); g.fillStyle(GILT_DARK, 1); g.fillEllipse(x, y - 1, 27, 11);
  g.lineStyle(9, 0x140c04, 1); g.lineBetween(x, y, ex, ey); g.lineStyle(5, 0xc8ccd4, 1); g.lineBetween(x, y, ex, ey);
  g.fillStyle(0x140c04, 1); g.fillCircle(ex, ey, 11); g.fillStyle(knob, 1); g.fillCircle(ex, ey, 9); g.fillStyle(0xffffff, 0.7); g.fillCircle(ex - 3, ey - 3, 3);
}

/** The busted: a round croupier, his eye-shade, his sleeve garters, his black chip. The two big eyes find whoever is looking. */
export function croupierBody(g: G, x: number, y: number, r: number, vest: number, skin: number, look: number, t: number): void {
  const bob = Math.sin(t * 6 + x * 0.1) * 1.5;
  shadow(g, x, y + r * 0.95, r * 2.1);
  for (const s of [-1, 1]) { g.fillStyle(0x0c0808, 1); g.fillEllipse(x + s * r * 0.42, y + r * 0.9 + (s > 0 ? bob : -bob), r * 0.66, r * 0.42); g.fillStyle(0x2a2028, 1); g.fillEllipse(x + s * r * 0.42, y + r * 0.86 + (s > 0 ? bob : -bob), r * 0.52, r * 0.28); }
  g.fillStyle(0x0c0808, 1); g.fillCircle(x, y, r + 3); g.fillStyle(skin, 1); g.fillCircle(x, y, r); g.fillStyle(mixC(skin, 0xffffff, 0.22), 1); g.fillEllipse(x - r * 0.3, y - r * 0.5, r * 0.8, r * 0.45);
  // Shirt front, waistcoat, bow tie.
  slab(g, [{ x: x - r * 0.95, y: y + r * 0.28 }, { x: x - r * 0.2, y: y + r * 0.34 }, { x, y: y + r * 0.99 }, { x: x - r * 0.5, y: y + r * 0.84 }], vest, 0, 0); slab(g, [{ x: x + r * 0.95, y: y + r * 0.28 }, { x: x + r * 0.2, y: y + r * 0.34 }, { x, y: y + r * 0.99 }, { x: x + r * 0.5, y: y + r * 0.84 }], vest, 0, 0);
  slab(g, [{ x: x - r * 0.2, y: y + r * 0.34 }, { x: x + r * 0.2, y: y + r * 0.34 }, { x, y: y + r * 0.95 }], IVORY, 0, 0);
  for (const s of [-1, 1]) g.fillTriangle(x, y + r * 0.36, x + s * r * 0.3, y + r * 0.22, x + s * r * 0.3, y + r * 0.5);
  g.fillStyle(CARD_RED, 1); for (const s of [-1, 1]) g.fillTriangle(x, y + r * 0.36, x + s * r * 0.26, y + r * 0.25, x + s * r * 0.26, y + r * 0.47);
  g.fillStyle(GILT, 1); g.fillCircle(x, y + r * 0.62, r * 0.05); g.fillCircle(x, y + r * 0.78, r * 0.05);
  eyes(g, x, y - r * 0.12, r * 0.27, r * 0.33, look, 0xf4f4d0);
}
export function eyes(g: G, x: number, y: number, r: number, gap: number, look: number, white: number): void {
  for (const s of [-1, 1]) { g.fillStyle(0x0c0808, 1); g.fillCircle(x + s * gap, y, r + 2); g.fillStyle(white, 1); g.fillCircle(x + s * gap, y, r); g.fillStyle(0x0c0808, 1); g.fillCircle(x + s * gap + Math.cos(look) * r * 0.35, y + Math.sin(look) * r * 0.35, r * 0.46); g.fillStyle(0xffffff, 0.9); g.fillCircle(x + s * gap - r * 0.25, y - r * 0.3, r * 0.2); }
}
/** Ball hands. */
export function hand(g: G, x: number, y: number, r: number, color: number): void { g.fillStyle(0x0c0808, 1); g.fillCircle(x, y, r + 2); g.fillStyle(color, 1); g.fillCircle(x, y, r); g.fillStyle(0xffffff, 0.3); g.fillCircle(x - r * 0.3, y - r * 0.3, r * 0.35); }

/** Coins thrown up out of a point. `k` 0–1. */
export function coinBurst(g: G, x: number, y: number, k: number, n: number, r: number): void {
  for (let i = 0; i < n; i++) { const a = i * 2.399, d = r * k * (0.4 + ((i * 37) % 10) / 14), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.6 - Math.sin(k * Math.PI) * r * 0.7, w = Math.abs(Math.cos(k * 14 + i)) * 11 + 2; g.fillStyle(GILT_DARK, 1 - k * k); g.fillEllipse(px, py + 1.5, w + 2, 13); g.fillStyle(i % 3 ? GILT : GILT_LIT, 1 - k * k); g.fillEllipse(px, py, w, 11); }
  glow(g, x, y, r * 0.6 * (1 - k), GILT_LIT, 0.1, 3);
}

/** A card flying off, for losing hands. */
export function cardBurst(g: G, x: number, y: number, k: number, n: number, r: number): void {
  for (let i = 0; i < n; i++) { const a = i * 2.399 + 0.4, d = r * k, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.7 - Math.sin(k * Math.PI) * r * 0.4, q = k * 9 + i, w = 9, h = 13 * Math.abs(Math.cos(q * 0.7)) + 2, c = Math.cos(q), s = Math.sin(q); slab(g, [[-w, -h], [w, -h], [w, h], [-w, h]].map(([dx, dy]) => ({ x: px + dx * c - dy * s, y: py + dx * s + dy * c })), i % 2 ? CARD_RED : IVORY, 0x1a1008, 1.5, 1 - k); }
}
