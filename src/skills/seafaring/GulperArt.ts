import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, shadeDark, shadeLight } from '../../elements/kits/ElementVisuals';
import { drawWreck } from './WreckArt';
import { type G, type Pt, TAU } from './Parts';
import type { WreckKind } from './Haul';

export type GulpKind = 'gulp' | 'ram' | 'guard' | 'wraith' | 'levi' | 'old';
export interface GulpPose {
  x: number; y: number; a: number; r: number; kind: GulpKind; t: number; seed: number;
  /** 0 shut, 1 as wide as it goes. */
  mouth: number; flash: number; dazed: boolean; angry: boolean; wreck?: WreckKind; charge: number;
}
const HUE: Record<GulpKind, [body: number, belly: number, fin: number]> = {
  gulp: [0x4a9ab8, 0xd8ecd8, 0x2f6f92], ram: [0xa85a4a, 0xf0d8c0, 0x7a3230], guard: [0x8a7a3a, 0xf4e6b0, 0x5a4a1e], wraith: [0x8ad8cc, 0xe8fff8, 0x5aa8a0], levi: [0x3a5a8a, 0xc0d4e0, 0x22385e], old: [0x3a2a52, 0x9a8ab8, 0x1e1430],
};

/** A Gulper: a ball of a fish with ball fins, and a mouth it was mostly built round. */
export function drawGulper(g: G, p: GulpPose): void {
  const [c, belly, fin] = HUE[p.kind], col = p.flash > 0 ? shadeLight(c, 0.6 * p.flash) : c, { x, r, t } = p, big = p.kind === 'levi' || p.kind === 'old', al = p.kind === 'wraith' ? 0.75 : 1;
  const y = p.y + Math.sin(t * 1.6 + p.seed) * (big ? 6 : 3), ca = Math.cos(p.a), sa = Math.sin(p.a), wag = Math.sin(t * (p.charge > 0 ? 16 : 5) + p.seed) * 0.35;
  const at = (d: number, side: number): Pt => ({ x: x + (ca * d - sa * side) * r, y: y + (sa * d + ca * side) * r * 0.86 });
  // Wash round it, and its shadow going down.
  g.fillStyle(0x000000, 0.25 * al); g.fillEllipse(x + r * 0.12, y + r * 0.5, r * 2.3, r * 1.7);
  for (let i = 0; i < 2; i++) { const q = (t * 0.5 + i / 2) % 1; g.lineStyle(big ? 5 : 2.5, 0xffffff, 0.35 * (1 - q) * al); g.strokeEllipse(x, y + r * 0.35, r * (2.1 + q * 0.9), r * (1.7 + q * 0.7)); }
  // Tail: two balls on a narrowing chain of them, so it swishes.
  for (let i = 3; i >= 1; i--) { const b = at(-0.72 - i * 0.24, wag * i * 0.5); drawCritterBall(g, b.x, b.y, r * (0.4 - i * 0.07), fin, al); }
  for (const k of [-1, 1]) { const b = at(-1.66, wag * 1.9 + k * 0.3); drawCritterBall(g, b.x, b.y, r * 0.24, fin, al); }
  for (const k of [-1, 1]) { const b = at(-0.1, k * (1.02 + 0.1 * Math.sin(t * 4 + k))); drawCritterBall(g, b.x, b.y, r * 0.3, fin, al); }
  if (p.wreck) drawWreck(g, p.wreck, x - ca * r * 0.1, y - r * 0.9, p.a + 0.5, r * 1.3, p.seed, t, 0.5, al, false);
  drawCritterOrb(g, x, y, r, col, al);
  // Spots along the back, a pale belly toward the front.
  const e = at(0.3, 0); g.fillStyle(belly, 0.5 * al); g.fillEllipse(e.x, e.y + r * 0.26, r * 1.1, r * 0.7);
  for (let i = 0; i < (big ? 9 : 5); i++) { const b = at(-0.25 - (i % 3) * 0.2, ((i * 0.37) % 1 - 0.5) * 1.3); g.fillStyle(shadeDark(c, 0.35), 0.55 * al); g.fillCircle(b.x, b.y, r * (0.06 + (i % 3) * 0.03)); }
  // Barnacles on the old ones, a horn on a rammer, a collar on a guard, a crown of spines on the eldest.
  if (big || p.kind === 'guard') for (let i = 0; i < 6; i++) { const b = at(-0.5 + i * 0.13, (i % 2 ? 1 : -1) * (0.5 + (i % 3) * 0.1)); g.fillStyle(0xd0dcd8, al); g.fillCircle(b.x, b.y, r * 0.07); g.fillStyle(0x4a5a56, al); g.fillCircle(b.x, b.y, r * 0.03); }
  if (p.kind === 'ram') { const a = at(1.5, 0), b = at(0.8, -0.24), d = at(0.8, 0.24); g.fillStyle(0x2a1a14, 1); g.fillTriangle(a.x + ca * 4, a.y + sa * 4, b.x, b.y - 2, d.x, d.y + 2); g.fillStyle(0xf4e4c8, 1); g.fillTriangle(a.x, a.y, b.x, b.y, d.x, d.y); g.lineStyle(2, 0xb89a78, 1); for (const k of [0.95, 1.15]) { const m = at(k, -0.14 * (1.6 - k)), n = at(k, 0.14 * (1.6 - k)); g.lineBetween(m.x, m.y, n.x, n.y); } }
  if (p.kind === 'guard') { g.lineStyle(r * 0.14, 0x3a3a44, 1); g.strokeEllipse(x - ca * r * 0.5, y - sa * r * 0.4, r * 1.2, r * 1.5); g.lineStyle(r * 0.07, 0xffc83a, 1); g.strokeEllipse(x - ca * r * 0.5, y - sa * r * 0.4, r * 1.2, r * 1.5); }
  if (p.kind === 'old') for (let i = -2; i <= 2; i++) { const a = at(-0.3, i * 0.32), b = at(-0.75, i * 0.5); drawCritterBall(g, a.x, a.y - r * 0.5, r * 0.13, 0xb88aff, 1); drawCritterBall(g, b.x, b.y - r * 0.62, r * 0.09, 0xffe08a, 1); g.fillStyle(0xffe08a, 0.12 + 0.08 * Math.sin(t * 3 + i)); g.fillCircle(b.x, b.y - r * 0.62, r * 0.28); }
  // The mouth, on the side it is going.
  const m = at(0.66, 0), w = r * (0.62 + p.mouth * 0.5), h = r * (0.1 + p.mouth * 0.72);
  g.fillStyle(shadeDark(c, 0.62), al); g.fillEllipse(m.x, m.y + r * 0.2, w * 1.16, h * 1.2 + r * 0.08); g.fillStyle(0x2a0a18, al); g.fillEllipse(m.x, m.y + r * 0.2, w, h);
  if (p.mouth > 0.2) { g.fillStyle(0xe06a8a, al); g.fillEllipse(m.x, m.y + r * 0.2 + h * 0.26, w * 0.6, h * 0.4); for (let i = -1; i <= 1; i++) { g.fillStyle(0xffffff, al); g.fillRoundedRect(m.x + i * w * 0.27 - r * 0.06, m.y + r * 0.2 - h * 0.5, r * 0.12, r * 0.15 * Math.min(1, p.mouth * 2), 2); } }
  if (p.dazed) { for (let i = 0; i < 4; i++) { const a = t * 4 + i * TAU / 4, sx = x + Math.cos(a) * r * 0.9, sy = y - r * 0.95 + Math.sin(a) * r * 0.26; g.fillStyle(0xffe08a, 1); g.fillCircle(sx, sy, Math.max(3, r * 0.09)); } }
  drawCritterEyes(g, x - ca * r * 0.05, y - r * 0.24, r * 0.92, p.a, al, { squint: p.dazed ? 0.9 : 0, brow: p.angry ? 0.9 : 0, browColor: fin, ...(p.kind === 'old' ? { glow: 0xffc04a } : {}) });
  drawCritterGlint(g, x, y, r, al * 0.9);
}

/** Its health, once it has lost any. */
export function drawBar(g: G, x: number, y: number, w: number, k: number, c: number): void {
  g.fillStyle(0x000000, 0.65); g.fillRoundedRect(x - w / 2 - 2, y - 2, w + 4, 9, 4); g.fillStyle(0x3a2024, 1); g.fillRoundedRect(x - w / 2, y, w, 5, 2); g.fillStyle(c, 1); g.fillRect(x - w / 2, y, w * Math.max(0, k), 5);
}

/** A crewman or a patrolman: an orb, two hands, a hat. */
export function drawSailor(g: G, x: number, y: number, r: number, body: number, hat: number, a: number, t: number, work = 0, captain = false): void {
  const bob = Math.sin(t * 5 + x) * 0.6, hx = Math.cos(a), hy = Math.sin(a) * 0.6, reach = 0.95 + work * 0.3 * Math.sin(t * 9);
  g.fillStyle(0x000000, 0.25); g.fillEllipse(x, y + r * 0.85, r * 1.7, r * 0.6);
  for (const k of [-1, 1]) drawCritterBall(g, x + k * r * 0.45, y + r * 0.85, r * 0.3, shadeDark(body, 0.3), 1);
  drawCritterOrb(g, x, y + bob, r, body, 1);
  for (const k of [-1, 1]) drawCritterBall(g, x + hx * r * reach - hy * k * r * 0.6, y + bob + hy * r * reach + Math.abs(hx) * k * r * 0.42 + r * 0.1, r * 0.3, body, 1);
  drawCritterEyes(g, x, y + bob, r, a, 1);
  const top = y + bob - r * 0.72;
  if (captain) { g.fillStyle(0x14121c, 1); g.fillPoints([{ x: x - r * 1.15, y: top + r * 0.1 }, { x: x - r * 0.3, y: top - r * 0.75 }, { x: x + r * 0.3, y: top - r * 0.75 }, { x: x + r * 1.15, y: top + r * 0.1 }, { x, y: top + r * 0.28 }] as Phaser.Geom.Point[], true); g.lineStyle(Math.max(1, r * 0.14), 0xffd24a, 1); g.lineBetween(x - r * 1.1, top + r * 0.1, x, top + r * 0.28); g.lineBetween(x, top + r * 0.28, x + r * 1.1, top + r * 0.1); g.fillStyle(hat, 1); g.fillCircle(x, top - r * 0.24, r * 0.2); } else { g.fillStyle(0x1a1620, 1); g.fillEllipse(x, top + r * 0.12, r * 1.56, r * 0.5); g.fillStyle(hat, 1); g.fillEllipse(x, top - r * 0.1, r * 1.16, r * 0.62); g.fillStyle(0xffffff, 1); g.fillRect(x - r * 0.62, top + r * 0.02, r * 1.24, r * 0.16); }
  drawCritterGlint(g, x, y + bob, r, 0.8);
}
