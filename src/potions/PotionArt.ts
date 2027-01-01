import Phaser from 'phaser';
import { mix } from '../ui/Theme';
import { bottleColors, getPotion, parseBottle, PotionEmblem, PotionSize } from './PotionDefs';
import { CRATES } from './Crates';
import type { CrateId } from './PotionSave';

/**
 * Bottles, emblems and crates, drawn in code. A Lesser potion is a small vial, a Basic one a chemical flask, a Greater
 * one a metal canteen; an X-potion is a flask with a glowing X struck across its emblem. `r` is half the height.
 */

type G = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;

/** The mark on the label, about `r` across. */
export function drawEmblem(g: G, id: PotionEmblem, x: number, y: number, r: number, c: number, back: number): void {
  const w = Math.max(1, r * 0.24);
  g.fillStyle(c, 1); g.lineStyle(w, c, 1);
  const tri = (...p: number[]): void => { g.fillTriangle(x + p[0] * r, y + p[1] * r, x + p[2] * r, y + p[3] * r, x + p[4] * r, y + p[5] * r); };
  const line = (...p: number[]): void => { for (let i = 0; i + 3 < p.length; i += 2) g.lineBetween(x + p[i] * r, y + p[i + 1] * r, x + p[i + 2] * r, y + p[i + 3] * r); };
  const dot = (px: number, py: number, pr: number, col = c): void => { g.fillStyle(col, 1); g.fillCircle(x + px * r, y + py * r, pr * r); g.fillStyle(c, 1); };
  switch (id) {
    case 'skull': dot(0, -0.2, 0.72); g.fillRect(x - r * 0.42, y + r * 0.2, r * 0.84, r * 0.6); dot(-0.3, -0.18, 0.2, back); dot(0.3, -0.18, 0.2, back); g.fillStyle(back, 1); g.fillTriangle(x, y + r * 0.05, x - r * 0.12, y + r * 0.28, x + r * 0.12, y + r * 0.28); g.lineStyle(w * 0.6, back, 1); line(-0.16, 0.45, -0.16, 0.8); line(0.16, 0.45, 0.16, 0.8); break;
    case 'plus': g.fillRect(x - r * 0.24, y - r * 0.8, r * 0.48, r * 1.6); g.fillRect(x - r * 0.8, y - r * 0.24, r * 1.6, r * 0.48); break;
    case 'wing': for (let i = 0; i < 3; i++) tri(-0.75, 0.55 - i * 0.18, 0.9 - i * 0.12, -0.75 + i * 0.42, -0.1, 0.65 - i * 0.05); break;
    case 'cog': for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.fillCircle(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68, r * 0.2); } dot(0, 0, 0.62); dot(0, 0, 0.26, back); break;
    case 'flame': dot(0, 0.3, 0.55); tri(-0.54, 0.22, 0.54, 0.22, 0.08, -0.95); tri(-0.55, 0.3, -0.05, 0.1, -0.5, -0.45); dot(0.04, 0.42, 0.26, back); break;
    case 'fish': g.fillEllipse(x - r * 0.12, y, r * 1.3, r * 0.8); tri(0.35, 0, 0.9, -0.45, 0.9, 0.45); dot(-0.45, -0.08, 0.11, back); break;
    case 'leaf': tri(0, 0.85, -0.1, -0.1, 0.1, -0.1); g.fillEllipse(x - r * 0.4, y - r * 0.2, r * 0.8, r * 0.5); g.fillEllipse(x + r * 0.4, y - r * 0.45, r * 0.8, r * 0.5); line(0, 0.85, 0, -0.35); break;
    case 'feather': line(-0.65, 0.85, 0.5, -0.6); for (let i = 0; i < 4; i++) tri(-0.4 + i * 0.25, 0.55 - i * 0.32, -0.55 + i * 0.28, -0.05 - i * 0.24, 0.05 + i * 0.24, 0.35 - i * 0.34); break;
    case 'fist': g.fillRoundedRect(x - r * 0.68, y - r * 0.5, r * 1.36, r * 0.95, r * 0.26); g.fillRect(x - r * 0.38, y + r * 0.4, r * 0.76, r * 0.42); g.lineStyle(w * 0.55, back, 1); for (const k of [-0.33, 0, 0.33]) line(k, -0.42, k, 0.02); line(-0.6, 0.1, 0.25, 0.1); break;
    case 'bolt': tri(0.25, -0.95, -0.55, 0.15, 0.05, 0.15); tri(-0.25, 0.95, 0.55, -0.15, -0.05, -0.15); break;
    case 'fang': tri(-0.75, -0.6, -0.15, -0.6, -0.45, 0.75); tri(0.75, -0.6, 0.15, -0.6, 0.45, 0.75); g.fillRect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 0.26); break;
    case 'dice': g.fillRoundedRect(x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4, r * 0.28); for (const [a, b] of [[-0.34, -0.34], [0.34, 0.34], [0, 0], [-0.34, 0.34], [0.34, -0.34]]) dot(a, b, 0.14, back); break;
    case 'note': dot(-0.4, 0.55, 0.28); dot(0.48, 0.38, 0.28); line(-0.16, 0.5, -0.16, -0.65); line(0.72, 0.34, 0.72, -0.8); line(-0.16, -0.65, 0.72, -0.8); break;
    case 'halo': g.strokeEllipse(x, y - r * 0.6, r * 1.3, r * 0.5); tri(-0.1, -0.1, -0.9, 0.05, -0.2, 0.75); tri(0.1, -0.1, 0.9, 0.05, 0.2, 0.75); break;
    case 'hook': line(0.2, -0.85, 0.2, 0.25); g.beginPath(); g.arc(x - r * 0.15, y + r * 0.25, r * 0.35, 0, Math.PI); g.strokePath(); tri(-0.5, 0.3, -0.72, 0.1, -0.3, -0.05); break;
    case 'pick': line(-0.55, 0.8, 0.35, -0.35); g.beginPath(); g.arc(x - r * 0.1, y + r * 0.25, r * 0.95, -Math.PI * 0.62, -Math.PI * 0.02); g.strokePath(); break;
    case 'coin': dot(0, 0, 0.75); g.lineStyle(w * 0.6, back, 1); g.strokeCircle(x, y, r * 0.52); line(0, -0.28, 0, 0.28); break;
    case 'arrow': tri(0, -0.9, -0.7, -0.1, 0.7, -0.1); g.fillRect(x - r * 0.26, y - r * 0.2, r * 0.52, r * 1.02); break;
    case 'sword': tri(0.75, -0.85, -0.4, 0.1, -0.1, 0.4); line(-0.6, 0.1, -0.05, 0.65); line(-0.3, 0.4, -0.7, 0.8); break;
    case 'heart': dot(-0.33, -0.25, 0.4); dot(0.33, -0.25, 0.4); tri(-0.7, -0.08, 0.7, -0.08, 0, 0.8); break;
    case 'eye': g.fillEllipse(x, y, r * 1.7, r * 0.95); dot(0, 0, 0.34, back); dot(0.06, -0.06, 0.12); break;
    case 'pumpkin': g.fillEllipse(x - r * 0.42, y + r * 0.14, r * 0.8, r * 1.15); g.fillEllipse(x + r * 0.42, y + r * 0.14, r * 0.8, r * 1.15); g.fillEllipse(x, y + r * 0.14, r * 0.8, r * 1.25); line(0, -0.4, 0.14, -0.85); g.fillStyle(back, 1); tri(-0.52, 0.08, -0.16, 0.08, -0.34, -0.24); tri(0.52, 0.08, 0.16, 0.08, 0.34, -0.24); tri(-0.5, 0.28, 0.5, 0.28, 0, 0.6); break;
    case 'cauldron': g.fillEllipse(x, y + r * 0.22, r * 1.5, r * 1.15); g.fillRoundedRect(x - r * 0.84, y - r * 0.42, r * 1.68, r * 0.26, r * 0.1); line(-0.45, 0.6, -0.58, 0.9); line(0.45, 0.6, 0.58, 0.9); dot(-0.25, -0.68, 0.15); dot(0.22, -0.8, 0.12); break;
    case 'mug': g.fillRoundedRect(x - r * 0.7, y - r * 0.25, r * 1.1, r * 1.05, r * 0.16); g.strokeCircle(x + r * 0.46, y + r * 0.24, r * 0.3); g.lineStyle(w * 0.7, c, 1); for (const k of [-0.42, -0.02]) line(k, -0.42, k + 0.12, -0.6, k, -0.76, k + 0.12, -0.94); break;
    case 'snowflake': g.lineStyle(w * 0.75, c, 1); for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + Math.PI / 6, C = Math.cos(q), S = Math.sin(q); line(0, 0, C * 0.92, S * 0.92); for (const k of [-0.6, 0.6]) line(C * 0.52, S * 0.52, C * 0.52 + Math.cos(q + k) * 0.32, S * 0.52 + Math.sin(q + k) * 0.32); } break;
    case 'burst': for (let i = 0; i < 8; i++) { const a = i * TAU / 8, l = i % 2 ? 0.62 : 0.98; tri(Math.cos(a) * l, Math.sin(a) * l, Math.cos(a + 0.6) * 0.36, Math.sin(a + 0.6) * 0.36, Math.cos(a - 0.6) * 0.36, Math.sin(a - 0.6) * 0.36); } dot(0, 0, 0.4); dot(0, 0, 0.2, back); break;
    case 'wilt': tri(0, 0.9, -0.66, 0.16, 0.66, 0.16); g.fillRect(x - r * 0.25, y - r * 0.9, r * 0.5, r * 1.12); g.lineStyle(w * 0.6, back, 1); line(-0.3, -0.5, 0.05, -0.3, -0.05, -0.12, 0.3, 0.08); break;
    case 'bee': for (const k of [-1, 1]) { g.fillEllipse(x + k * r * 0.42, y - r * 0.52, r * 0.62, r * 0.5); } g.fillEllipse(x, y + r * 0.2, r * 1.05, r * 1.35); g.lineStyle(w * 0.7, back, 1); line(-0.44, 0.02, 0.44, 0.02); line(-0.5, 0.36, 0.5, 0.36); tri(-0.14, 0.82, 0.14, 0.82, 0, 1.05); break;
    case 'cup': g.fillRect(x - r * 0.55, y - r * 0.7, r * 1.1, r * 0.45); tri(-0.55, -0.27, 0.55, -0.27, 0, 0.45); line(0, 0.2, 0, 0.7); g.fillRect(x - r * 0.42, y + r * 0.66, r * 0.84, r * 0.2); break;
  }
}

/** Points of a flask: narrow neck, sloped shoulders. */
const flask = (x: number, y: number, r: number, grow = 0): Phaser.Math.Vector2[] => {
  const v = (a: number, b: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + a * r + Math.sign(a) * grow, y + b * r + (b > 0 ? grow : -grow));
  return [v(-0.24, -0.72), v(0.24, -0.72), v(0.24, -0.26), v(0.74, 0.62), v(0.6, 0.9), v(-0.6, 0.9), v(-0.74, 0.62), v(-0.24, -0.26)];
};

export function drawBottle(g: G, key: string, x: number, y: number, r: number, o: { t?: number; dim?: boolean } = {}): void {
  const b = parseBottle(key);
  if (!b) return;
  const def = getPotion(b.parts[0])!, cols = bottleColors(key).map((c) => (o.dim ? mix(c, 0x1a1824, 0.6) : c));
  if (b.parts[0] === 'chalice') { drawChalice(g, x, y, r, o.t ?? 0); return; }
  const splash = def.use === 'splash';
  if (splash) drawGlobe(g, cols[0], b.size === 'x', x, y, r, o.t ?? 0); else drawVessel(g, b.size, cols, x, y, r, o.t ?? 0);
  const cy = y + r * (splash ? 0.26 : { l: 0.24, b: 0.38, g: 0.16, x: 0.38 }[b.size]), er = r * (splash ? 0.34 : { l: 0.25, b: 0.33, g: 0.36, x: 0.33 }[b.size]);
  const badge = mix(cols[0], 0x0c0814, 0.72);
  if (b.parts.length > 1) {
    b.parts.forEach((p, i) => { const ex = x + (i ? 1 : -1) * er * 0.85; g.fillStyle(badge, 0.92); g.fillCircle(ex, cy, er * 0.88); drawEmblem(g, getPotion(p)!.emblem, ex, cy, er * 0.56, 0xffffff, badge); });
  } else { g.fillStyle(badge, 0.92); g.fillCircle(x, cy, er * 1.28); drawEmblem(g, def.emblem, x, cy, er * 0.86, 0xffffff, badge); }
  if (b.size === 'x') {
    for (const [w, c, a] of [[r * 0.24, 0x14081c, 0.9], [r * 0.13, 0xffffff, 1]] as const) { g.lineStyle(w, c, a); g.lineBetween(x - r * 0.62, y - r * 0.22, x - r * 0.2, y - r * 0.64); g.lineBetween(x - r * 0.62, y - r * 0.64, x - r * 0.2, y - r * 0.22); }
  }
}

/** The empty shape and what is in it. Two colours are poured side by side. */
function drawVessel(g: G, size: PotionSize, cols: number[], x: number, y: number, r: number, t: number): void {
  const a = cols[0], b = cols[1] ?? a, rim = 0x120c1c;
  if (size === 'g') {
    // A canteen: steel, a coloured band round the belly, a strap and a screw cap.
    g.lineStyle(r * 0.1, 0x5a4030, 1); g.beginPath(); g.arc(x, y - r * 0.28, r * 0.62, Math.PI * 1.08, Math.PI * 1.92); g.strokePath();
    g.fillStyle(rim, 1); g.fillCircle(x, y + r * 0.16, r * 0.82); g.fillRoundedRect(x - r * 0.26, y - r * 0.96, r * 0.52, r * 0.42, r * 0.1);
    g.fillStyle(0x8a94a8, 1); g.fillCircle(x, y + r * 0.16, r * 0.74); g.fillStyle(0xb8c2d4, 1); g.fillEllipse(x - r * 0.18, y - r * 0.12, r * 0.9, r * 0.8);
    g.fillStyle(a, 1); g.fillCircle(x, y + r * 0.16, r * 0.56); if (b !== a) { g.fillStyle(b, 1); g.slice(x, y + r * 0.16, r * 0.56, -Math.PI / 2, Math.PI / 2, false); g.fillPath(); }
    g.lineStyle(r * 0.06, 0xe4eaf4, 0.9); g.strokeCircle(x, y + r * 0.16, r * 0.56);
    g.fillStyle(0x6a7284, 1); g.fillRoundedRect(x - r * 0.2, y - r * 0.9, r * 0.4, r * 0.32, r * 0.07); g.lineStyle(r * 0.04, 0xc8d0e0, 0.8); for (const k of [-0.1, 0, 0.1]) g.lineBetween(x + k * r, y - r * 0.86, x + k * r, y - r * 0.62);
    g.fillStyle(0xffffff, 0.55); g.fillEllipse(x - r * 0.44, y - r * 0.2, r * 0.16, r * 0.3);
    return;
  }
  if (size === 'l') {
    const w = r * 0.34, top = y - r * 0.5, bot = y + r * 0.72;
    g.fillStyle(rim, 1); g.fillRoundedRect(x - w - r * 0.07, top - r * 0.07, w * 2 + r * 0.14, bot - top + r * 0.14, w);
    g.fillStyle(0xdfeaf6, 0.35); g.fillRoundedRect(x - w, top, w * 2, bot - top, w * 0.9);
    g.fillStyle(a, 1); g.fillRoundedRect(x - w, top + r * 0.3, w * 2, bot - top - r * 0.3, { tl: 0, tr: 0, bl: w * 0.9, br: w * 0.9 });
    if (b !== a) { g.fillStyle(b, 1); g.fillRoundedRect(x, top + r * 0.3, w, bot - top - r * 0.3, { tl: 0, tr: 0, bl: 0, br: w * 0.9 }); }
    g.fillStyle(mix(a, 0xffffff, 0.45), 1); g.fillEllipse(x, top + r * 0.3, w * 2, r * 0.12);
    g.fillStyle(0x8a5a34, 1); g.fillRoundedRect(x - w * 0.8, top - r * 0.24, w * 1.6, r * 0.28, r * 0.05);
    g.fillStyle(0xffffff, 0.6); g.fillRoundedRect(x - w * 0.72, top + r * 0.16, r * 0.08, r * 0.62, r * 0.04);
    return;
  }
  // A flask. The X kind glows.
  if (size === 'x') { const p = 0.5 + 0.5 * Math.sin(t / 380); g.fillStyle(a, 0.12 + 0.08 * p); g.fillCircle(x, y + r * 0.2, r * 1.2); g.fillStyle(b, 0.16 + 0.08 * p); g.fillCircle(x, y + r * 0.25, r * 0.95); }
  g.fillStyle(rim, 1); g.fillPoints(flask(x, y, r, r * 0.08), true, true);
  g.fillStyle(0xdfeaf6, 0.35); g.fillPoints(flask(x, y, r), true, true);
  const v = (p: number, q: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + p * r, y + q * r);
  g.fillStyle(a, 1); g.fillPoints([v(-0.44, 0.08), v(0.44, 0.08), v(0.74, 0.62), v(0.6, 0.9), v(-0.6, 0.9), v(-0.74, 0.62)], true, true);
  if (b !== a) { g.fillStyle(b, 1); g.fillPoints([v(0, 0.08), v(0.44, 0.08), v(0.74, 0.62), v(0.6, 0.9), v(0, 0.9)], true, true); }
  g.fillStyle(mix(a, 0xffffff, 0.45), 1); g.fillEllipse(x, y + r * 0.08, r * 0.9, r * 0.13);
  for (let i = 0; i < 3; i++) { const k = ((t / 1600 + i * 0.37) % 1); g.fillStyle(0xffffff, 0.5 * (1 - k)); g.fillCircle(x + (i - 1) * r * 0.3, y + r * (0.82 - k * 0.7), r * 0.05); }
  g.fillStyle(0xc8d4e4, 1); g.fillRoundedRect(x - r * 0.32, y - r * 0.8, r * 0.64, r * 0.14, r * 0.05);
  g.fillStyle(0x8a5a34, 1); g.fillRoundedRect(x - r * 0.2, y - r * 1.0, r * 0.4, r * 0.24, r * 0.05);
  g.lineStyle(r * 0.07, 0xffffff, 0.6); g.lineBetween(x - r * 0.3, y - r * 0.02, x - r * 0.56, y + r * 0.48);
}

/** A splash potion: thin round glass, made to break, with a rag tied at the neck. */
function drawGlobe(g: G, c: number, strong: boolean, x: number, y: number, r: number, t: number): void {
  const cy = y + r * 0.26, rim = 0x120c1c;
  if (strong) { const p = 0.5 + 0.5 * Math.sin(t / 380); g.fillStyle(c, 0.14 + 0.1 * p); g.fillCircle(x, cy, r * 1.15); }
  g.fillStyle(rim, 1); g.fillCircle(x, cy, r * 0.76); g.fillRoundedRect(x - r * 0.26, y - r * 0.86, r * 0.52, r * 0.6, r * 0.08);
  g.fillStyle(0xdfeaf6, 0.4); g.fillCircle(x, cy, r * 0.68); g.fillRect(x - r * 0.18, y - r * 0.7, r * 0.36, r * 0.4);
  g.fillStyle(c, 1); g.slice(x, cy, r * 0.66, -0.28, Math.PI + 0.28, false); g.fillPath();
  const wob = Math.sin(t / 300) * r * 0.03;
  g.fillStyle(mix(c, 0xffffff, 0.45), 1); g.fillEllipse(x, cy - r * 0.18 + wob, r * 1.24, r * 0.15);
  g.fillStyle(0xe8d8b8, 1); g.fillRoundedRect(x - r * 0.28, y - r * 0.56, r * 0.56, r * 0.16, r * 0.05); g.fillTriangle(x + r * 0.2, y - r * 0.5, x + r * 0.62, y - r * 0.62, x + r * 0.52, y - r * 0.3);
  g.fillStyle(0x8a5a34, 1); g.fillRoundedRect(x - r * 0.2, y - r * 0.98, r * 0.4, r * 0.28, r * 0.05);
  g.fillStyle(0xffffff, 0.65); g.fillEllipse(x - r * 0.4, cy - r * 0.34, r * 0.16, r * 0.28);
}

export function drawChalice(g: G, x: number, y: number, r: number, t: number): void {
  const p = 0.5 + 0.5 * Math.sin(t / 420), gold = 0xe8b030, lit = 0xfff0b0, dark = 0x8a5a14;
  g.fillStyle(gold, 0.12 + 0.08 * p); g.fillCircle(x, y, r * 1.15);
  g.lineStyle(r * 0.13, gold, 1); g.strokeEllipse(x - r * 0.62, y - r * 0.38, r * 0.42, r * 0.56); g.strokeEllipse(x + r * 0.62, y - r * 0.38, r * 0.42, r * 0.56);
  g.fillStyle(dark, 1); g.fillRect(x - r * 0.12, y + r * 0.1, r * 0.24, r * 0.6); g.fillEllipse(x, y + r * 0.8, r * 1.1, r * 0.3);
  g.fillStyle(gold, 1); g.fillEllipse(x, y + r * 0.74, r * 1.0, r * 0.24); g.fillCircle(x, y + r * 0.36, r * 0.17);
  g.slice(x, y - r * 0.62, r * 0.62, 0, Math.PI, false); g.fillPath();
  g.fillStyle(lit, 0.7); g.slice(x - r * 0.12, y - r * 0.6, r * 0.42, Math.PI * 0.55, Math.PI, false); g.fillPath();
  g.fillStyle(dark, 1); g.fillEllipse(x, y - r * 0.62, r * 1.28, r * 0.34);
  g.fillStyle(mix(0x9a5cff, 0xffffff, 0.3 * p), 1); g.fillEllipse(x, y - r * 0.6, r * 1.06, r * 0.22);
  for (let i = 0; i < 3; i++) { g.fillStyle([0xe2374a, 0x3f8cf0, 0x43c463][i], 1); g.fillCircle(x + (i - 1) * r * 0.28, y - r * 0.26, r * 0.08); }
}

/** A crate, `w` wide, standing on `y`. `open` 0–1 throws the lid back; `shake` in pixels. */
export function drawCrate(g: G, id: CrateId, x: number, y: number, w: number, o: { open?: number; shake?: number; t?: number; dark?: boolean } = {}): void {
  const d = CRATES[id], open = o.open ?? 0, h = w * 0.62, c = o.dark ? mix(d.color, 0x1c0838, 0.72) : d.color, dark = mix(c, 0x140a08, 0.6), lit = mix(c, 0xffffff, 0.35), band = d.kind === 'item' ? 0xc8d0de : d.kind === 'vile' ? 0x3a2a4a : 0xe0b050;
  const sx = x + (o.shake ?? 0), top = y - h, L = sx - w / 2, lidH = w * 0.2, rich = d.tier === 'legend' || d.tier === 'epic';
  if (rich && !open) { const p = 0.5 + 0.5 * Math.sin((o.t ?? 0) / 400); g.fillStyle(c, 0.08 + 0.06 * p); g.fillCircle(sx, y - h * 0.6, w * 0.8); }
  g.fillStyle(0x000000, 0.3); g.fillEllipse(sx, y, w * 1.12, w * 0.16);
  // The light that comes out of it.
  if (open > 0) for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.22, l = w * (0.7 + 0.25 * Math.sin((o.t ?? 0) / 160 + i * 2)) * open; g.fillStyle(lit, 0.16 * open); g.fillTriangle(sx - w * 0.2, top + 4, sx + w * 0.2, top + 4, sx + Math.cos(a) * l, top + Math.sin(a) * l); }
  // The body: planks between two posts, cross-braced.
  g.fillStyle(0x100a0c, 1); g.fillRoundedRect(L - 2, top - 2, w + 4, h + 4, 5);
  for (let i = 0; i < 4; i++) { g.fillStyle(mix(c, dark, 0.12 + (i % 2) * 0.16), 1); g.fillRect(L, top + i * h / 4, w, h / 4 - 1); g.lineStyle(1, dark, 0.5); g.lineBetween(L + w * 0.2, top + (i + 0.55) * h / 4, L + w * 0.62, top + (i + 0.5) * h / 4); }
  g.lineStyle(w * 0.075, dark, 1); g.lineBetween(L + w * 0.1, top + h * 0.94, L + w * 0.9, top + h * 0.06); g.lineStyle(w * 0.05, lit, 0.9); g.lineBetween(L + w * 0.1, top + h * 0.94, L + w * 0.9, top + h * 0.06);
  for (const px of [L, L + w * 0.89]) { g.fillStyle(dark, 1); g.fillRect(px, top, w * 0.11, h); g.fillStyle(band, 1); g.fillRect(px + 1, top + 2, w * 0.11 - 2, h * 0.16); g.fillRect(px + 1, y - h * 0.18, w * 0.11 - 2, h * 0.16); }
  if (open > 0) { g.fillStyle(0x0a0608, 1); g.fillEllipse(sx, top + 2, w * 0.96, w * 0.16 * open); g.fillStyle(lit, 0.8 * open); g.fillEllipse(sx, top + 2, w * 0.8, w * 0.1 * open); }
  // The mark on the front says what sort it is.
  const badge = mix(c, 0x0c0814, 0.75), cy = top + h * 0.52, br = w * 0.17;
  g.fillStyle(band, 1); g.fillCircle(sx, cy, br * 1.18); g.fillStyle(badge, 1); g.fillCircle(sx, cy, br);
  if (d.kind === 'treasure') { g.fillStyle(0xfff2c8, 1); g.fillTriangle(sx, cy - br * 0.72, sx - br * 0.5, cy, sx + br * 0.5, cy); g.fillStyle(lit, 1); g.fillTriangle(sx, cy + br * 0.72, sx - br * 0.5, cy, sx + br * 0.5, cy); }
  else if (d.kind === 'item') { const s = br * 0.8; g.fillStyle(0xffffff, 1); g.fillRect(sx - s * 0.2, cy - s, s * 0.4, s * 0.7); g.fillTriangle(sx, cy - s * 0.6, sx - s * 0.75, cy + s * 0.8, sx + s * 0.75, cy + s * 0.8); }
  else drawEmblem(g, 'skull', sx, cy, br * 0.72, 0xd8ff8a, badge);
  // The lid, hinged at the back: it lifts, tips and shows its underside.
  const lift = open * w * 0.42, lean = open * w * 0.16, ly = top - lift, k = 1 - open * 0.45;
  const lid = [new Phaser.Math.Vector2(L - 4 + lean, ly - lidH * k), new Phaser.Math.Vector2(L + w + 4 + lean, ly - lidH * k), new Phaser.Math.Vector2(L + w + 5, ly + 2), new Phaser.Math.Vector2(L - 5, ly + 2)];
  g.fillStyle(open > 0.5 ? dark : c, 1); g.fillPoints(lid, true, true); g.lineStyle(2, 0x100a0c, 1); g.strokePoints(lid, true, true);
  g.lineStyle(w * 0.045, band, 1); for (const f of [0.18, 0.82]) g.lineBetween(L + w * f + lean, ly - lidH * k, L + w * f, ly + 2);
  g.fillStyle(lit, 0.6); g.fillRect(L + lean + 4, ly - lidH * k + 2, w - 8, 2);
  if (!open) { g.fillStyle(band, 1); g.fillRoundedRect(sx - w * 0.07, top - w * 0.05, w * 0.14, w * 0.15, 2); g.fillStyle(0x201418, 1); g.fillCircle(sx, top + w * 0.02, w * 0.022); }
  if (o.dark) corrupt(g, sx, top, y, w, h, open, o.t ?? 0);
}

/** Won as Void: goop running down the planks, a crack of violet through them, and feelers out from under the lid. */
function corrupt(g: G, x: number, top: number, y: number, w: number, h: number, open: number, t: number): void {
  const L = x - w / 2, k = 0.5 + 0.5 * Math.sin(t / 300);
  for (let i = 0; i < 9; i++) { const px = L + w * (0.06 + i * 0.11), l = h * (0.24 + 0.34 * ((i * 0.618) % 1)) * (0.94 + 0.06 * Math.sin(t / 500 + i)); g.fillStyle(0x07030e, 1); g.fillRect(px - w * 0.026, top, w * 0.052, l); g.fillCircle(px, top + l, w * 0.036); g.fillStyle(0x9b5cff, 0.8); g.fillCircle(px - w * 0.01, top + l - w * 0.01, w * 0.011); }
  const crack = [[0.2, 0.98], [0.32, 0.72], [0.27, 0.56], [0.45, 0.4], [0.42, 0.24]].map(([a, b]) => new Phaser.Math.Vector2(L + w * a, top + h * b));
  g.lineStyle(w * 0.045, 0x07030e, 1); g.strokePoints(crack, false, false); g.lineStyle(w * 0.018, 0xd9b8ff, 0.6 + 0.4 * k); g.strokePoints(crack, false, false);
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, bx = x + s * w * (0.2 + 0.13 * i / 2), n = 6;
    for (let j = 0; j <= n; j++) { const q = j / n; g.fillStyle(i % 3 ? 0x07030e : 0x2a1450, 1); g.fillCircle(bx + s * q * w * 0.24 + Math.sin(t / 260 + i * 2 + j * 0.7) * w * 0.03 * q, top - Math.sin(q * 2.4) * w * (0.2 + 0.1 * open) + q * w * 0.1, w * 0.034 * (1.15 - q)); }
  }
  g.lineStyle(2, 0x9b5cff, 0.25 + 0.2 * k); g.strokeEllipse(x, y, w * (1.2 + 0.05 * k), w * 0.2);
}
