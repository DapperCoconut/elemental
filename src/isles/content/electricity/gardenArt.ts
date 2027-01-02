import type { Pt, Rect } from '../../IslesTypes';
import { dim, type G, glow, lit, mixC, shadow } from '../../art/IsleArt';
import { drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../../elements/kits/ElementVisuals';
import { dial, INK, poly, rod, slab } from './courtArt';

/** Voltreach's two gardens: the lead-kerbed beds of Halflife, and the rubber grove at Bounce. */

const STEEL = 0xa8b0bc;

/** Dug ground in furrows with a walk between the two rows of beds, inside a kerb of cast lead pigs or of fat rubber hose. Open at both ends of the walk. */
export function gardenGround(g: G, r: Rect, o: { soil: number; kerb: number; path: number; fleck: number; hose?: boolean }, rng: () => number): void {
  g.fillStyle(0x000000, 0.28); g.fillRoundedRect(r.x - 10, r.y - 6, r.w + 20, r.h + 20, 22);
  g.fillStyle(dim(o.soil, 0.35), 1); g.fillRoundedRect(r.x - 5, r.y - 5, r.w + 10, r.h + 10, 16); g.fillStyle(o.soil, 1); g.fillRoundedRect(r.x, r.y, r.w, r.h, 12);
  for (let y = r.y + 12; y < r.y + r.h - 6; y += 11) { g.lineStyle(3, dim(o.soil, 0.24), 0.8); g.beginPath(); g.moveTo(r.x + 9, y); for (let x = r.x + 9; x <= r.x + r.w - 9; x += 24) g.lineTo(x, y + Math.sin(x * 0.05 + y) * 2); g.strokePath(); }
  for (let i = 0; i < r.w * r.h / 460; i++) { g.fillStyle(rng() < 0.5 ? lit(o.soil, 0.16) : dim(o.soil, 0.3), 0.8); g.fillEllipse(r.x + 8 + rng() * (r.w - 16), r.y + 8 + rng() * (r.h - 16), 3 + rng() * 5, 2 + rng() * 2.4); }
  for (let i = 0; i < 46; i++) { g.fillStyle(o.fleck, 0.25 + rng() * 0.45); g.fillCircle(r.x + 10 + rng() * (r.w - 20), r.y + 10 + rng() * (r.h - 20), 0.8 + rng() * 1.3); }
  const mid = r.y + r.h / 2;
  g.fillStyle(dim(o.path, 0.3), 0.8); g.fillRoundedRect(r.x + 4, mid - 12, r.w - 8, 25, 9);
  for (let x = r.x + 10; x < r.x + r.w - 26; x += 27) { g.fillStyle(INK, 0.5); g.fillRoundedRect(x - 1, mid - 9, 25, 20, 4); g.fillStyle(mixC(o.path, 0xffffff, rng() * 0.12), 1); g.fillRoundedRect(x, mid - 9, 23, 17, 4); g.fillStyle(lit(o.path, 0.3), 0.6); g.fillRect(x + 3, mid - 7, 17, 2); }
  const gap = (y: number): boolean => Math.abs(y - mid) < 24;
  if (o.hose) {
    for (const [w, c] of [[15, INK], [11, o.kerb]] as const) { g.lineStyle(w, c, 1); for (const y of [r.y - 3, r.y + r.h + 3]) g.lineBetween(r.x + 4, y, r.x + r.w - 4, y); for (const x of [r.x - 3, r.x + r.w + 3]) { g.lineBetween(x, r.y + 2, x, mid - 26); g.lineBetween(x, mid + 26, x, r.y + r.h - 2); } }
    for (const x of [r.x - 1, r.x + r.w + 1]) for (const y of [r.y - 1, r.y + r.h + 1, mid - 26, mid + 26]) { g.fillStyle(INK, 1); g.fillCircle(x, y, 9); g.fillStyle(lit(o.kerb, 0.18), 1); g.fillCircle(x, y, 6.6); g.fillStyle(0xffffff, 0.5); g.fillCircle(x - 2, y - 2.4, 1.8); }
    g.lineStyle(2.4, lit(o.kerb, 0.5), 0.75); for (const y of [r.y - 6, r.y + r.h]) g.lineBetween(r.x + 12, y, r.x + r.w - 12, y);
    for (let x = r.x + 34; x < r.x + r.w - 20; x += 44) for (const y of [r.y - 3, r.y + r.h + 3]) { g.fillStyle(0xf2ead2, 0.9); g.fillRect(x, y - 5.5, 5, 11); }
    return;
  }
  const pig = (x: number, y: number, w: number, h: number): void => { g.fillStyle(INK, 0.95); g.fillRoundedRect(x - 1.5, y - 1.5, w + 3, h + 3, 4); g.fillStyle(mixC(o.kerb, rng() < 0.5 ? 0x000000 : 0xffffff, rng() * 0.12), 1); g.fillRoundedRect(x, y, w, h, 3); g.fillStyle(lit(o.kerb, 0.4), 0.75); g.fillRect(x + 2, y + 1, w - 4, 2); g.fillStyle(dim(o.kerb, 0.3), 1); g.fillCircle(x + w / 2, y + h / 2 + 1, 1.8); };
  for (let x = r.x - 4; x < r.x + r.w - 14; x += 32) { pig(x, r.y - 9, 29, 12); pig(x + 4, r.y + r.h - 2, 29, 12); }
  for (const x of [r.x - 10, r.x + r.w - 3]) for (let y = r.y + 6; y < r.y + r.h - 14; y += 18) if (!gap(y + 8)) pig(x, y, 13, 16);
}

/** Lead sheets hung on iron posts, low enough to lean on, with the odd warning painted by somebody who meant it. */
export function leadFence(g: G, x: number, y: number, w: number, lead: number, sign: number): void {
  const n = Math.max(1, Math.round(w / 46)), s = w / n;
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x + w / 2, y + 2, w + 10, 10);
  for (let i = 0; i < n; i++) { const px = x + i * s; slab(g, px + 4, y - 27, s - 8, 22, i % 2 ? lead : dim(lead, 0.12), 2); for (const k of [8, s - 10]) { g.fillStyle(lit(lead, 0.5), 1); g.fillCircle(px + k, y - 23, 1.3); }
    if (i % 3 === 1) { const cx = px + s / 2; poly(g, [{ x: cx, y: y - 25 }, { x: cx + 9, y: y - 9 }, { x: cx - 9, y: y - 9 }], INK); poly(g, [{ x: cx, y: y - 22 }, { x: cx + 6.4, y: y - 10.5 }, { x: cx - 6.4, y: y - 10.5 }], sign); g.fillStyle(INK, 1); g.fillCircle(cx, y - 13.6, 1.8); } }
  for (let i = 0; i <= n; i++) { slab(g, x + i * s - 2.5, y - 33, 5, 34, 0x4a4a4e, 1); g.fillStyle(0xd8d4c8, 1); g.fillCircle(x + i * s, y - 35, 2.6); }
}

/** Two rubber bands between sprung posts. Leaning on it is how everybody in Bounce spends their break. */
export function bandFence(g: G, x: number, y: number, w: number, colors: readonly number[]): void {
  const n = Math.max(1, Math.round(w / 52)), s = w / n;
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x + w / 2, y + 2, w + 10, 9);
  for (let i = 0; i < n; i++) for (const k of [0, 1]) { const a = x + i * s, yy = y - 13 - k * 13; for (const [lw, c] of [[7, INK], [4.4, colors[(i + k) % colors.length]], [1.3, 0xffffff]] as const) { g.lineStyle(lw, c, lw < 2 ? 0.45 : 1); g.beginPath(); g.moveTo(a, yy - (lw < 2 ? 1.2 : 0)); for (let j = 1; j <= 6; j++) g.lineTo(a + s * j / 6, yy + Math.sin(j / 6 * Math.PI) * 3.4 - (lw < 2 ? 1.2 : 0)); g.strokePath(); } }
  for (let i = 0; i <= n; i++) { const px = x + i * s; for (let k = 0; k < 7; k++) { g.lineStyle(3.4, INK, 1); g.strokeEllipse(px, y - 2 - k * 4.8, 9, 3.4); g.lineStyle(1.8, k % 2 ? 0xa8b0bc : 0x6a7482, 1); g.strokeEllipse(px, y - 2 - k * 4.8, 9, 3.4); } g.fillStyle(INK, 1); g.fillCircle(px, y - 37, 6); g.fillStyle(colors[i % colors.length], 1); g.fillCircle(px, y - 37, 4.4); g.fillStyle(0xffffff, 0.6); g.fillCircle(px - 1.4, y - 38.4, 1.3); }
}

/** Halflife's scarecrow: an inspector's old lead apron and counter on a pole. The crows here have learned to read the dial. */
export function inspectorCrow(g: G, x: number, y: number, o: { lead: number; sign: number; glow: number }): void {
  shadow(g, x, y + 2, 50, 12);
  rod(g, { x, y }, { x, y: y - 64 }, 6, 0x6a5440); rod(g, { x: x - 34, y: y - 49 }, { x: x + 34, y: y - 53 }, 5, 0x6a5440);
  for (const s of [-1, 1]) { poly(g, [{ x: x + s * 24, y: y - 58 }, { x: x + s * 40, y: y - 58 }, { x: x + s * 44, y: y - 42 }, { x: x + s * 36, y: y - 36 }, { x: x + s * 26, y: y - 44 }], INK); poly(g, [{ x: x + s * 26, y: y - 55 }, { x: x + s * 38, y: y - 55 }, { x: x + s * 41, y: y - 43 }, { x: x + s * 36, y: y - 39 }, { x: x + s * 28, y: y - 46 }], 0xe0a030); }
  poly(g, [{ x: x - 19, y: y - 62 }, { x: x + 19, y: y - 62 }, { x: x + 24, y: y - 11 }, { x: x - 24, y: y - 11 }], INK); poly(g, [{ x: x - 16, y: y - 59 }, { x: x + 16, y: y - 59 }, { x: x + 21, y: y - 14 }, { x: x - 21, y: y - 14 }], o.lead); poly(g, [{ x: x + 2, y: y - 59 }, { x: x + 16, y: y - 59 }, { x: x + 21, y: y - 14 }, { x: x + 4, y: y - 14 }], dim(o.lead, 0.16));
  for (let i = -3; i <= 3; i++) { g.fillStyle(i % 2 ? o.sign : INK, 1); g.fillRect(x + i * 5.6 - 2.8, y - 18, 5.6, 4); }
  dial(g, x + 1, y - 39, 9, 0.86, o.sign); g.lineStyle(2, INK, 1); g.beginPath(); g.moveTo(x + 9, y - 36); g.lineTo(x + 18, y - 28); g.lineTo(x + 31, y - 40); g.strokePath();
  const hy = y - 76, r = 15; drawCritterOrb(g, x, hy, r, 0xe8dcc0, 1); drawCritterEyes(g, x, hy, r, -0.3, 1, { brow: -0.6 }); g.lineStyle(1.8, INK, 1); g.lineBetween(x - 5, hy + 8, x + 6, hy + 7); for (const k of [-3, 1, 5]) g.lineBetween(x + k, hy + 5.4, x + k, hy + 10); drawCritterGlint(g, x, hy, r, 0.8);
  slab(g, x - 17, hy - 15, 34, 6, 0x4a4a4e, 2); g.fillStyle(INK, 1); g.slice(x, hy - 14, 14, Math.PI, 0, false); g.fillPath(); g.fillStyle(0x5e6670, 1); g.slice(x, hy - 14.5, 11.5, Math.PI, 0, false); g.fillPath();
  g.fillStyle(o.glow, 1); g.fillCircle(x, hy - 24, 4); glow(g, x, hy - 24, 20, o.glow, 0.07, 3);
}

/** Bounce's scarecrow: blown up, tied to a spring, and enjoying it. Drawn live, leaning `k` from -1 to 1. */
export function blowUpCrow(g: G, x: number, y: number, k: number, c: number, trim: number): void {
  shadow(g, x, y + 2, 46, 12); const at = (h: number): Pt => ({ x: x + k * h * h * 0.0032, y: y - h });
  for (let i = 0; i < 7; i++) { const p = at(i * 3.6); g.lineStyle(4.6, INK, 1); g.strokeEllipse(p.x, p.y, 20, 6); g.lineStyle(2.4, i % 2 ? STEEL : 0x6a7482, 1); g.strokeEllipse(p.x, p.y, 20, 6); }
  const b = at(44), h = at(77), a = k * 0.5;
  for (const s of [-1, 1]) { const q = { x: b.x + s * 31, y: b.y - 13 + s * k * 9 }; g.lineStyle(15, INK, 1); g.lineBetween(b.x + s * 12, b.y - 3, q.x, q.y); g.lineStyle(10.5, lit(c, 0.08), 1); g.lineBetween(b.x + s * 12, b.y - 3, q.x, q.y); g.fillStyle(INK, 1); g.fillCircle(q.x + s * 3, q.y - 1, 9.4); g.fillStyle(0xf2ead2, 1); g.fillCircle(q.x + s * 3, q.y - 1, 7); }
  g.fillStyle(INK, 1); g.fillEllipse(b.x, b.y, 47, 45); g.fillStyle(c, 1); g.fillEllipse(b.x, b.y, 42, 40); g.fillStyle(dim(c, 0.2), 0.8); g.fillEllipse(b.x + 5, b.y + 11, 30, 15); g.fillStyle(trim, 1); for (const i of [-1, 0, 1]) g.fillCircle(b.x + i, b.y + i * 9, 2.8); g.fillStyle(0xffffff, 0.6); g.fillEllipse(b.x - 11, b.y - 10, 9, 6);
  g.fillStyle(INK, 1); g.fillRect(b.x + 18, b.y + 7, 8, 7); g.fillStyle(0xf2ead2, 1); g.fillRect(b.x + 19, b.y + 8.5, 6, 4);
  drawCritterOrb(g, h.x, h.y, 16, 0xf2ead2, 1); drawCritterEyes(g, h.x, h.y, 16, a, 0.2, {}); g.lineStyle(2, INK, 1); g.beginPath(); g.arc(h.x + a * 2, h.y + 3, 7, 0.25, Math.PI - 0.25); g.strokePath(); drawCritterGlint(g, h.x, h.y, 16, 0.8);
  poly(g, [{ x: h.x - 15, y: h.y - 9 }, { x: h.x + 15, y: h.y - 9 }, { x: h.x + 5 + k * 5, y: h.y - 35 }], INK); poly(g, [{ x: h.x - 11, y: h.y - 11.5 }, { x: h.x + 11, y: h.y - 11.5 }, { x: h.x + 4.4 + k * 5, y: h.y - 30 }], trim); g.fillStyle(INK, 1); g.fillCircle(h.x + 5 + k * 6, h.y - 35, 5.4); g.fillStyle(c, 1); g.fillCircle(h.x + 5 + k * 6, h.y - 35, 3.8);
}

/** Spade, fork, hoe and a pail on a rail. */
export function toolRail(g: G, x: number, y: number, wood: number, pail: number): void {
  shadow(g, x, y + 2, 68, 12); for (const s of [-1, 1]) slab(g, x + s * 28 - 3, y - 42, 6, 44, dim(wood, 0.3)); slab(g, x - 33, y - 40, 66, 6, wood);
  rod(g, { x: x - 20, y: y - 4 }, { x: x - 15, y: y - 57 }, 3.4, 0xb08850); poly(g, [{ x: x - 28, y: y - 16 }, { x: x - 13, y: y - 15 }, { x: x - 16, y: y + 1 }, { x: x - 21, y: y + 5 }, { x: x - 27, y }], INK); poly(g, [{ x: x - 26, y: y - 14 }, { x: x - 15, y: y - 13 }, { x: x - 18, y }, { x: x - 21, y: y + 2 }, { x: x - 25, y: y - 1 }], STEEL);
  rod(g, { x: x + 1, y: y - 12 }, { x: x + 3, y: y - 59 }, 3.4, 0xa87c48); for (const k of [-1, 0, 1]) { g.lineStyle(4, INK, 1); g.lineBetween(x + 1 + k * 5, y - 13, x + k * 5, y + 3); g.lineStyle(2, STEEL, 1); g.lineBetween(x + 1 + k * 5, y - 13, x + k * 5, y + 2); } g.lineStyle(4, STEEL, 1); g.lineBetween(x - 5, y - 13, x + 7, y - 13);
  poly(g, [{ x: x + 15, y: y - 15 }, { x: x + 37, y: y - 15 }, { x: x + 34, y: y + 4 }, { x: x + 18, y: y + 4 }], INK); poly(g, [{ x: x + 17, y: y - 13 }, { x: x + 35, y: y - 13 }, { x: x + 32, y: y + 2 }, { x: x + 20, y: y + 2 }], pail); g.fillStyle(0x2a1a14, 1); g.fillEllipse(x + 26, y - 13, 17, 5); g.lineStyle(2, INK, 1); g.beginPath(); g.arc(x + 26, y - 14, 10, Math.PI, 0); g.strokePath();
}

/** A bell jar over a seedling, with its label. */
export function bellJar(g: G, x: number, y: number, leaf: number, head: number, tag: number): void {
  shadow(g, x, y + 1, 34, 9); g.fillStyle(INK, 1); g.fillEllipse(x, y - 1, 32, 11); g.fillStyle(0x4a3628, 1); g.fillEllipse(x, y - 2, 27, 7.6);
  g.lineStyle(3, leaf, 1); g.lineBetween(x, y - 3, x + 1, y - 16); for (const s of [-1, 1]) { g.fillStyle(leaf, 1); g.fillEllipse(x + s * 5, y - 11, 9, 5); } g.fillStyle(INK, 1); g.fillCircle(x + 1, y - 19, 5.6); g.fillStyle(head, 1); g.fillCircle(x + 1, y - 19, 4); glow(g, x + 1, y - 19, 13, head, 0.1, 2);
  g.fillStyle(0xbfe8e8, 0.2); g.fillRoundedRect(x - 13, y - 33, 26, 32, { tl: 13, tr: 13, bl: 2, br: 2 }); g.lineStyle(2, 0xe0f8f8, 0.75); g.strokeRoundedRect(x - 13, y - 33, 26, 32, { tl: 13, tr: 13, bl: 2, br: 2 }); g.fillStyle(0xffffff, 0.5); g.fillEllipse(x - 7, y - 21, 3.4, 13); g.fillStyle(INK, 1); g.fillCircle(x, y - 35, 3.6); g.fillStyle(0xe0f8f8, 1); g.fillCircle(x, y - 35.4, 2.2);
  slab(g, x + 14, y - 15, 12, 8, tag, 1); g.lineStyle(2, INK, 1); g.lineBetween(x + 20, y - 6, x + 20, y + 2);
}

/** A lead cistern of coolant on a stand with a brass tap and a can under it. */
export function cistern(g: G, x: number, y: number, lead: number, water: number): void {
  shadow(g, x, y + 2, 66, 14); for (const s of [-1, 1]) slab(g, x + s * 21 - 4, y - 17, 8, 18, 0x4a4a4e);
  slab(g, x - 30, y - 52, 60, 37, lead, 3); for (const yy of [-42, -25]) { g.fillStyle(dim(lead, 0.3), 1); g.fillRect(x - 30, y + yy, 60, 2.4); for (let i = 0; i < 6; i++) { g.fillStyle(lit(lead, 0.4), 1); g.fillCircle(x - 25 + i * 10, y + yy + 1, 1.3); } }
  g.fillStyle(INK, 1); g.fillEllipse(x, y - 53, 60, 13); g.fillStyle(water, 1); g.fillEllipse(x, y - 53, 53, 8.6); g.fillStyle(0xffffff, 0.45); g.fillEllipse(x - 10, y - 54, 16, 2.4); glow(g, x, y - 53, 30, water, 0.05, 2);
  g.fillStyle(0xd0a040, 1); g.fillRect(x + 28, y - 25, 10, 4); g.fillRect(x + 34, y - 25, 4, 8); slab(g, x + 27, y - 10, 17, 12, 0x6a7a80, 3); g.lineStyle(2.6, INK, 1); g.lineBetween(x + 44, y - 4, x + 53, y - 12);
}

/** Rubber sheets pegged on a line to dry, each still swinging. Drawn live. */
export function sheetLine(g: G, a: Pt, b: Pt, t: number, colors: readonly number[]): void {
  for (const p of [a, b]) { shadow(g, p.x, p.y + 1, 18, 6); rod(g, p, { x: p.x, y: p.y - 58 }, 5, 0x6a5640); }
  const n = colors.length, y0 = a.y - 55; g.lineStyle(2, INK, 1); g.lineBetween(a.x, y0, b.x, y0);
  colors.forEach((c, i) => { const x = a.x + (b.x - a.x) * (i + 0.5) / n, w = (b.x - a.x) / n * 0.36, k = Math.sin(t * 1.5 + i * 0.8) * 5; const q = [{ x: x - w, y: y0 }, { x: x + w, y: y0 }, { x: x + w + k, y: y0 + 38 }, { x: x - w + k, y: y0 + 40 }]; poly(g, [{ x: q[0].x - 2, y: y0 - 2 }, { x: q[1].x + 2, y: y0 - 2 }, { x: q[2].x + 2, y: q[2].y + 2 }, { x: q[3].x - 2, y: q[3].y + 2 }], INK); poly(g, q, c); poly(g, [q[0], { x: x - w * 0.3, y: y0 }, { x: x - w * 0.3 + k, y: y0 + 39 }, q[3]], lit(c, 0.3), 0.6); for (const s of [-1, 1]) { g.fillStyle(0xd8a85a, 1); g.fillRect(x + s * w * 0.7 - 1.5, y0 - 4, 3, 8); } });
}

/** A drum of fresh latex on its side in a cradle, dripping into a pan. */
export function latexDrum(g: G, x: number, y: number, c: number, latex: number): void {
  shadow(g, x, y + 2, 66, 13); for (const s of [-1, 1]) poly(g, [{ x: x + s * 24 - 7, y: y + 1 }, { x: x + s * 24 + 7, y: y + 1 }, { x: x + s * 20, y: y - 17 }], 0x5a4430);
  slab(g, x - 29, y - 42, 56, 31, c, 8); for (const k of [-15, 12]) { g.fillStyle(dim(c, 0.3), 1); g.fillRect(x + k, y - 42, 4, 31); } g.fillStyle(INK, 1); g.fillEllipse(x + 27, y - 26.5, 15, 32); g.fillStyle(lit(c, 0.2), 1); g.fillEllipse(x + 27, y - 26.5, 11, 27); g.fillStyle(latex, 1); g.fillRoundedRect(x + 25, y - 19, 5, 17, 2.5); g.fillStyle(INK, 1); g.fillEllipse(x + 28, y, 27, 9); g.fillStyle(latex, 1); g.fillEllipse(x + 28, y - 1, 22, 5.6);
}
