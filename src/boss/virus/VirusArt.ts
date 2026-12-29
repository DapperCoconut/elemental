import Phaser from 'phaser';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../../elements/kits/ElementVisuals';
import { bolt, brick, eyeOf } from './VirusShapes';
import { cog, flame, gem, hash, leaf, zap } from '../venom/VenomShapes';
import { CYAN, FLOOR, GREEN, PINK, TAU, cos, floor, mix, sin, type G } from './VirusField';

/** The room nobody finished, the Virus itself, and the thing you are after it has had your element. */

const DEV = 0x3a3f4c, LINE = 0x5a6274;
type Pt = [number, number];
/** The checks that stand in for a picture that is not there. Dimmed on the floor, so that nothing is lost against them. */
export function missing(g: G, x: number, y: number, w: number, h: number, s: number, k = 1, a = 1): void { for (let i = 0; i * s < w; i++) for (let j = 0; j * s < h; j++) { g.fillStyle(mix(0x101014, (i + j) % 2 ? 0xff00e0 : 0x08080a, k), a); g.fillRect(x + i * s, y + j * s, Math.min(s, w - i * s), Math.min(s, h - j * s)); } }
function wire(g: G, x: number, y: number, w: number, h: number, d: number, c: number, a: number): void { g.lineStyle(1.5, c, a); g.strokeRect(x, y, w, h); g.strokeRect(x + d, y - d, w, h); for (const [i, j] of [[0, 0], [w, 0], [0, h], [w, h]] as Pt[]) g.lineBetween(x + i, y + j, x + i + d, y + j - d); g.lineBetween(x, y, x + w, y + h); g.lineBetween(x + w, y - d, x + w + d, y + h - d); }

/** Baked once: everything that does not move. Labels are texts, handed back so they can be taken down. */
export function paintRoom(scene: Phaser.Scene, g: G): Phaser.GameObjects.Text[] {
  g.fillStyle(0x07070b, 1); g.fillRect(0, 0, 960, 640);
  // The grid a floor starts out as.
  g.fillStyle(DEV, 1); g.fillRect(FLOOR.l - 14, FLOOR.t - 14, 900, 540); for (let i = 0; i < 15; i++) for (let j = 0; j < 9; j++) { g.fillStyle((i + j) % 2 ? 0x353a47 : 0x3e4452, 1); g.fillRect(30 + i * 60, 30 + j * 60, 60, 60); g.fillStyle(LINE, 0.4); g.fillRect(30 + i * 60 + 28, 30 + j * 60 + 26, 4, 8); g.fillRect(30 + i * 60 + 26, 30 + j * 60 + 28, 8, 4); }
  g.lineStyle(1, LINE, 0.7); for (let i = 0; i <= 15; i++) g.lineBetween(30 + i * 60, 30, 30 + i * 60, 570); for (let j = 0; j <= 9; j++) g.lineBetween(30, 30 + j * 60, 930, 30 + j * 60);
  // Bits of other places that were meant to go somewhere, and stop where the tile stops.
  const patch = (tiles: Pt[], base: number, dots: number, dot: (x: number, y: number, r: number) => void): void => { for (const [i, j] of tiles) { const x = 30 + i * 60, y = 30 + j * 60; g.fillStyle(base, 1); g.fillRect(x, y, 60, 60); g.fillStyle(dots, 0.5); for (let k = 0; k < 9; k++) dot(x + 5 + hash(i * 31 + j * 7 + k) * 50, y + 5 + hash(i * 5 + j * 17 + k * 3) * 50, 2 + hash(k + i) * 4); g.fillStyle(0x000000, 0.25); g.fillRect(x, y + 57, 60, 3); } };
  patch([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [0, 2]], 0x35543a, 0x5c8a52, (x, y, r) => { g.fillTriangle(x - r * 0.5, y, x + r * 0.5, y, x + r * 0.4, y - r * 2); });
  patch([[14, 6], [13, 7], [14, 7], [12, 8], [13, 8], [14, 8]], 0x4a2c28, 0xd8603a, (x, y, r) => g.fillRect(x - r, y, r * 2, 1.6));
  patch([[13, 0], [14, 0], [14, 1]], 0x5b7690, 0xb8dcf0, (x, y, r) => g.fillTriangle(x, y - r, x + r, y, x - r * 0.6, y + r * 0.5));
  patch([[0, 7], [0, 8], [1, 8], [2, 8]], 0x6e5e42, 0xb09668, (x, y, r) => g.fillEllipse(x, y, r * 2.4, r * 0.7));
  for (const [x, y, w, h] of [[330, 30, 120, 60], [810, 270, 60, 120], [150, 330, 60, 60], [570, 510, 120, 60]]) missing(g, x, y, w, h, 15, 0.3);
  // Tiles that never arrived: a hole, and the frame of what should be over it.
  for (const [i, j] of [[4, 5], [10, 1], [7, 8], [11, 5]] as Pt[]) { const x = 30 + i * 60, y = 30 + j * 60; g.fillStyle(0x15171f, 1); g.fillRect(x, y, 60, 60); g.lineStyle(1.5, CYAN, 0.35); g.strokeRect(x + 1, y + 1, 58, 58); g.lineBetween(x, y, x + 60, y + 60); }
  // Walls: one side is there, one is a wire, one is a placeholder.
  g.fillStyle(0x2a2d38, 1); g.fillRect(16, 16, 928, 16); g.fillStyle(0x6a7288, 1); g.fillRect(16, 16, 560, 4); missing(g, 576, 16, 180, 16, 8, 0.75); g.fillStyle(0x07070b, 1); g.fillRect(756, 16, 188, 16); g.lineStyle(1.5, CYAN, 0.7); g.strokeRect(756, 17, 187, 14); for (let x = 756; x < 940; x += 23) g.lineBetween(x, 31, x + 23, 17);
  g.fillStyle(0x2a2d38, 1); g.fillRect(14, 30, 16, 300); g.lineStyle(1.5, CYAN, 0.6); for (let y = 330; y < 560; y += 30) { g.strokeRect(15, y, 14, 30); g.lineBetween(15, y, 29, y + 30); } missing(g, 930, 30, 16, 210, 8, 0.75); g.fillStyle(0x2a2d38, 1); g.fillRect(930, 240, 16, 330); g.fillStyle(0x3a3e4c, 1); g.fillRect(16, 570, 930, 12);
  wire(g, 846, 452, 44, 40, 14, CYAN, 0.4); wire(g, 66, 96, 34, 54, 12, 0xffe04a, 0.35); wire(g, 690, 60, 60, 26, 14, CYAN, 0.32);
  const say = (x: number, y: number, s: string, c: string, a: number, size = 11): Phaser.GameObjects.Text => scene.add.text(x, y, s, { fontFamily: '"Consolas", "Courier New", monospace', fontSize: `${size}px`, color: c }).setAlpha(a).setDepth(-45);
  return [say(334, 52, 'floor_04.png\nnot found', '#ffffff', 0.55, 12), say(700, 92, 'TODO: put a crate here', '#7afff0', 0.55), say(62, 158, 'tree (placeholder)', '#ffe27a', 0.5), say(274, 338, 'null', '#7afff0', 0.6), say(634, 98, 'null', '#7afff0', 0.6), say(762, 18, 'wall_n (2 of 3)', '#7afff0', 0.8), say(812, 276, 'floor_\n04.png', '#ffffff', 0.45), say(836, 498, 'x: NaN  y: 452', '#7afff0', 0.5), say(150, 398, '[object Object]', '#ffffff', 0.4), say(574, 548, 'do not ship this room', '#ffe27a', 0.55), say(430, 300, '0,0', '#ffffff', 0.4, 13), say(48, 520, 'sand (temp)', '#ffe9b8', 0.5)];
}
/** What flickers: two floors fighting for the same place, a tile that comes and goes, a line running down the picture. */
export function drawRoom(g: G, t: number, sick: number): void {
  for (let i = 0; i < 12; i++) { const a = floor(t * 10 + i * 3) % 3; g.fillStyle(a ? 0x4a5a78 : 0x6a4a5a, 0.5); g.fillTriangle(510 + i * 10, 330, 520 + i * 10, 330, 510 + i * 10 + a * 6, 390); }
  for (let i = 0; i < 3 + sick * 4; i++) { const k = floor(t * (1.3 + sick) + i * 0.37), x = 30 + floor(hash(k + i * 9) * 15) * 60, y = 30 + floor(hash(k * 3 + i) * 9) * 60, f = (t * (1.3 + sick) + i * 0.37) % 1; if (f < 0.12) missing(g, x, y, 60, 60, 15, 0.45); else if (f < 0.4) { g.lineStyle(1.5, CYAN, 0.35); g.strokeRect(x + 1, y + 1, 58, 58); } }
  g.fillStyle(0xffffff, 0.02); g.fillRect(30, 30 + ((t * 70) % 540), 900, 26);
}
/** Over everything: thin lines, and strips of the picture sliding when it is hurt. `k` 0 to 1. */
export function drawTear(g: G, t: number, k: number): void {
  for (let y = 0; y < 566; y += 4) { g.fillStyle(0x000000, 0.07); g.fillRect(0, y, 960, 1.4); }
  if (k <= 0.02) return;
  for (let i = 0; i < 4 + k * 22; i++) { const s = floor(t * 20) + i * 13, y = hash(s) * 640, h = 3 + hash(s + 1) * 26 * k, c = [CYAN, PINK, GREEN, 0xffffff, 0x000000][floor(hash(s + 2) * 5)]; g.fillStyle(c, 0.16 + 0.6 * k * hash(s + 3)); g.fillRect(hash(s + 4) * 500 - 100, y, 200 + hash(s + 5) * 760, h); }
}

// ── The Virus ──────────────────────────────────────────────────────────

export interface Pose { t: number; /** Where it looks. */ a: number; /** 0–1: about to do something. */ charge: number; hurt: number; /** Not responding. */ hung: number; /** 0–1 how far gone. */ sick: number; /** 0–1 at the end. */ gone: number; reach: number }
const PIECES: ((g: G, x: number, y: number, a: number, r: number, t: number) => void)[] = [
  (g, x, y, a, r, t) => { flame(g, x, y, a, r * 2.1, t, 0xff5a1e, 0xffd24a); drawCritterBall(g, x, y, r * 0.62, 0xc83a1a, 1); },
  (g, x, y, a, r) => { for (const d of [-0.5, 0.5, 0]) gem(g, x, y, a + d, r * (d ? 1.3 : 1.9), r * 0.42, 0x8ad8ff); },
  (g, x, y, a, r, t) => { cog(g, x, y, r * 1.1, t * 2, 0xa8b0bc); for (const d of [-0.4, 0.4]) brick(g, x + cos(a + d) * r * 1.4, y + sin(a + d) * r * 1.4, a + d, r * 0.9, r * 0.34, 0x7a8290); },
  (g, x, y, a, r, t) => { for (let i = 0; i < 4; i++) leaf(g, x, y, a + (i - 1.5) * 0.5 + sin(t * 3 + i) * 0.1, r * 1.8, 0x4ab04a); drawCritterBall(g, x, y, r * 0.5, 0x6a4a2a, 1); },
  (g, x, y, a, r) => { drawCritterBall(g, x, y, r * 0.9, 0xb06a3c, 1); for (let i = 0; i < 3; i++) drawCritterBall(g, x + cos(a + (i - 1) * 0.6) * r, y + sin(a + (i - 1) * 0.6) * r, r * 0.4, 0xc98250, 1); },
  (g, x, y, a, r, t) => { drawCritterBall(g, x, y, r * 0.55, 0x2a3a8a, 1); for (let i = -1; i <= 1; i++) zap(g, x, y, x + cos(a + i * 0.5) * r * 2, y + sin(a + i * 0.5) * r * 2, t + i, 0xffe04a, 2); },
  (g, x, y, a, r, t) => { for (let i = 0; i < 5; i++) { g.fillStyle(i % 2 ? 0x4a2a6a : 0x6a4a9a, 1); g.fillCircle(x + cos(a + sin(t * 4 + i) * 0.3) * i * r * 0.42, y + sin(a + sin(t * 4 + i) * 0.3) * i * r * 0.42, r * (0.62 - i * 0.09)); } },
  (g, x, y, a, r) => { missing(g, x - r, y - r, r * 2, r * 2, r * 0.5); brick(g, x + cos(a) * r * 1.3, y + sin(a) * r * 1.3, a, r, r * 0.3, 0xff00e0); },
];
/** Drawn about (0, 0) into a small picture of its own, which `VirusBody` then cuts into strips. Feet at about y 62. */
export function drawVirus(g: G, p: Pose): void {
  const { t } = p, slot = (i: number): number => floor(hash(floor(t * (0.42 + p.sick * 0.7) + i * 0.37) * 7 + i * 31) * PIECES.length), bob = p.hung ? 0 : sin(t * 2.2) * 4, lx = cos(p.a), ly = sin(p.a);
  // What it stands on: a tail that ends in loose squares.
  for (let i = 0; i < 7; i++) { const k = i / 7, x = sin(t * 2.6 + i * 0.7) * (5 + i * 2.4), y = 24 + i * 7 + bob * (1 - k), s = 25 * (1 - k * 0.72); g.fillStyle([0x1c2430, 0x26313f][i % 2], 1); g.fillRect(x - s / 2, y - s / 2, s, s); g.fillStyle(i % 3 ? GREEN : PINK, 0.75); g.fillRect(x - s / 2, y - s / 2, s, 2); }
  for (let i = 0; i < 9; i++) { const f = (t * 0.7 + i / 9) % 1, w = 7 * (1 - f); g.fillStyle([GREEN, PINK, CYAN][i % 3], 0.9 * (1 - f)); g.fillRect(sin(i * 5.1) * 26 - w / 2, 40 + f * 46, w, w); }
  // Arms: whatever it has taken, held on by cable.
  for (const s of [-1, 1]) {
    const up = p.charge * 1.5 + p.reach * 0.4, base = s > 0 ? 0.35 - up : Math.PI - 0.35 + up, sway = p.hung ? 0.5 * s : sin(t * 2 + s) * 0.14, ex = s * 38 + cos(base) * 12, ey = -4 + sin(base) * 14 + 10, hx = ex + cos(base + sway) * (24 + p.reach * 16), hy = ey + sin(base + sway) * 26 - p.charge * 8 + bob;
    for (let q = 0; q < 3; q++) { g.lineStyle(3, [0x12161f, 0x3a4658, 0x26303e][q], 1); g.beginPath(); g.moveTo(s * 24, -4 + q * 4 + bob); g.lineTo(ex + q * 2 - 2, ey + q * 3); g.lineTo(hx, hy); g.strokePath(); }
    drawCritterBall(g, s * 27, -6 + bob, 9, 0x3a4658, 1); PIECES[slot(s > 0 ? 1 : 2)](g, hx, hy, base + sway * 2, 13 + p.charge * 3, t);
  }
  // The body: a ball with a wedge that never loaded, and a cog where another wedge should be.
  drawCritterOrb(g, 0, bob, 35, 0x24303e, 1); bolt(g, -14, 8 + bob, 0x62ff9a, t); cog(g, 19, 17 + bob, 11, -t * 1.6, 0x9aa4b4); PIECES[slot(3)](g, -22, 20 + bob, 2.3, 8, t);
  g.lineStyle(2, GREEN, 0.7); for (const [a, b, c, d] of [[-30, -8, -16, -14], [-16, -14, -12, 2], [8, 26, 2, 14], [28, -2, 18, 6]]) g.lineBetween(a, b + bob, c, d + bob);
  // The head, in two halves that do not meet.
  const gap = 3 + p.charge * 7 + p.hurt * 6 + p.gone * 20, off = p.hung ? 5 : sin(t * 7) * 1.6 + (hash(floor(t * 9)) > 0.85 ? 7 : 0), hy = -46 + bob * 1.2;
  const half = (s: number, col: number): void => { g.fillStyle(mix(col, 0x000000, 0.5), 1); g.slice(s * off, hy + (s * gap) / 2, 31, s < 0 ? Math.PI : 0, s < 0 ? TAU : Math.PI, false); g.fillPath(); g.fillStyle(col, 1); g.slice(s * off, hy + (s * gap) / 2 + s * 1.4, 27.5, s < 0 ? Math.PI : 0, s < 0 ? TAU : Math.PI, false); g.fillPath(); };
  g.fillStyle(0x040608, 1); g.fillRect(-26, hy - gap / 2, 52, gap); g.fillStyle(p.charge > 0.5 ? 0xffffff : GREEN, 0.9); for (let i = 0; i < 6; i++) g.fillRect(-23 + i * 8 + hash(i + floor(t * 12)) * 3, hy - gap / 2, 2.4, gap);
  half(1, 0x2c3a4a); half(-1, 0x3a4a5e); missing(g, 8 - off, hy - gap / 2 - 24, 16, 16, 4);
  // One eye it was born with, and one that is a hole with something typed in it.
  const ex = -11 - off, ey = hy - gap / 2 - 9; if (p.hung) { g.lineStyle(3.4, 0xffffff, 1); for (const s of [-1, 1]) g.lineBetween(ex - 7, ey - 7 * s, ex + 7, ey + 7 * s); } else eyeOf(g, ex + lx * 2, ey + ly * 1.5, 12.5, p.a, p.charge > 0.6 ? 0xff2a6a : GREEN);
  g.fillStyle(0x040608, 1); g.fillRect(6 - off, ey - 8, 21, 17); g.fillStyle(p.hung ? 0xffffff : 0xff2a6a, 1); if (p.hung) { for (let i = 0; i < 3; i++) if (floor(t * 3) % 4 > i) g.fillRect(9 - off + i * 6, ey + 2, 3, 3); } else { const k = floor(t * 2.6) % 4; if (k === 0) { g.fillRect(9 - off, ey - 4, 15, 3); g.fillRect(9 - off, ey + 2, 15, 3); } else if (k === 1) { g.fillTriangle(10 - off, ey - 5, 10 - off, ey + 6, 24 - off, ey); } else { g.fillRect(14 - off + lx * 4, ey - 5 + ly * 2, 6, 11); } }
  // A mouth of keys.
  const my = hy + gap / 2 + 11, open = p.charge * 9 + (p.hung ? 5 : 0); g.fillStyle(0x040608, 1); g.fillRect(-17 + off, my - open / 2 - 3, 34, 7 + open); for (let i = 0; i < 6; i++) { const w = 4.4; g.fillStyle(i === floor(t * 6) % 6 ? GREEN : 0xe4e8d8, 1); g.fillRect(-16 + off + i * 5.5, my - open / 2 - 3, w, 4); g.fillRect(-16 + off + i * 5.5, my + open / 2 + 1, w, 3.4); }
  // Horns: an aerial, and a stone.
  g.lineStyle(2.4, 0x9aa4b4, 1); g.lineBetween(-16 - off, hy - 26, -30 - off, hy - 48); g.fillStyle(floor(t * 4) % 2 ? 0xff2a6a : 0x5a1026, 1); g.fillCircle(-30 - off, hy - 49, 3.6); gem(g, 17 - off, hy - 30, -1.05, 22, 6, 0xb06aff); drawCritterGlint(g, -off - 4, hy - 8, 24, 0.7);
}

/** The body as you see it: strips of the picture above, a few of them out of place, with two flat ghosts behind. */
export class VirusBody {
  private rt: Phaser.GameObjects.RenderTexture; private pen: G; private cuts: Phaser.GameObjects.Image[] = []; private key = 'virus-body';
  private static N = 11; private static S = 230;
  constructor(private scene: Phaser.Scene) {
    const { S, N } = VirusBody; if (scene.textures.exists(this.key)) scene.textures.remove(this.key); this.pen = scene.make.graphics({}, false); this.rt = scene.make.renderTexture({ width: S * 2, height: S * 2 }, false); this.rt.saveTexture(this.key); this.rt.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    for (const tint of [CYAN, PINK, 0]) for (let i = 0; i < N; i++) { const im = scene.add.image(0, 0, this.key).setScale(0.5).setDepth(tint ? 6 : 6.1).setCrop(0, (i * S * 2) / N, S * 2, (S * 2) / N + 1); if (tint) im.setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.4); this.cuts.push(im); }
  }
  draw(x: number, y: number, p: Pose): void {
    const { N, S } = VirusBody, g = this.pen; g.clear(); g.save(); g.translateCanvas(S, S * 1.12); g.scaleCanvas(2, 2); drawVirus(g, p); g.restore(); this.rt.clear(); this.rt.draw(g);
    const wild = Math.min(1, 0.12 + p.sick * 0.16 + p.hurt * 0.7 + p.charge * 0.2 + p.gone);
    this.cuts.forEach((im, j) => { const i = j % N, k = floor(p.t * 15) + i * 5, slip = hash(k) < wild * 0.75 ? (hash(k + 1) - 0.5) * 70 * wild : 0, side = j < N ? -3 : j < N * 2 ? 3 : 0, lost = p.gone > 0 && hash(i * 3.7) < p.gone * 1.2 - 0.1; im.setVisible(!lost).setPosition(x + slip + side * (1 + wild * 2), y + (p.gone ? (hash(i) - 0.5) * 60 * p.gone : 0)); if (j >= N * 2) im.setAlpha(p.hung ? 0.75 : 1); });
  }
  show(v: boolean): void { for (const c of this.cuts) c.setVisible(v); }
  destroy(): void { for (const c of this.cuts) c.destroy(); this.rt.destroy(); this.pen.destroy(); if (this.scene.textures.exists(this.key)) this.scene.textures.remove(this.key); }
}

/** You, with your element taken out: a plain ball in its colour, patched where it was cut. */
export function drawPatched(g: G, x: number, y: number, r: number, a: number, col: number, t: number, step: number, throwK: number, alpha = 1): void {
  g.fillStyle(0x000000, 0.28 * alpha); g.fillEllipse(x, y + r * 1.2, r * 1.9, r * 0.6); const lift = (s: number): number => Math.max(0, sin(t * 11 + (s > 0 ? Math.PI : 0))) * step * 5;
  for (const s of [-1, 1]) drawCritterBall(g, x + s * r * 0.45, y + r * 1.02 - lift(s), r * 0.34, mix(col, 0x000000, 0.35), alpha);
  drawCritterOrb(g, x, y, r, mix(col, 0x808890, 0.25), alpha);
  const j = hash(floor(t * 8)) > 0.8 ? 2 : 0; missing(g, x + r * 0.2 + j, y + r * 0.02, r * 0.62, r * 0.62, r * 0.155, 1, alpha); g.lineStyle(1.4, 0x0a0c12, alpha); for (let i = 0; i < 3; i++) g.lineBetween(x + r * 0.08 + j, y + r * (0.1 + i * 0.2), x + r * 0.32 + j, y + r * (0.14 + i * 0.2));
  g.lineStyle(1.6, GREEN, 0.8 * alpha); g.lineBetween(x - r * 0.8, y + r * 0.2, x - r * 0.4, y + r * 0.4); g.lineBetween(x - r * 0.4, y + r * 0.4, x - r * 0.5, y + r * 0.75);
  drawCritterEyes(g, x + cos(a) * r * 0.18, y - r * 0.16 + sin(a) * r * 0.12, r * 0.74, a, alpha); drawCritterGlint(g, x, y, r, alpha);
  for (const s of [-1, 1]) { const q = a + s * (0.95 - throwK * 0.6), d = r * (1.12 + throwK * 0.45); drawCritterBall(g, x + cos(q) * d, y + r * 0.2 + sin(q) * d * 0.8, r * 0.3, col, alpha); g.lineStyle(1.4, GREEN, 0.6 * alpha); g.strokeCircle(x + cos(q) * d, y + r * 0.2 + sin(q) * d * 0.8, r * 0.36); }
}
