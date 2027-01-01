import Phaser from 'phaser';
import { ColorFn, TAU } from './ElementVisuals';
import { MR, drawCrackLine, drawGlassShard, rnd } from './MirrorVisuals';

/** Art for the Mirror's dark self, its alterations on the field, and its upgrades. */

export const DARK = { ink: 0x0c0814, body: 0x2a2036, edge: 0x7a4fd0, lit: 0xb795ff, blood: 0xc0305a };

type G = Phaser.GameObjects.Graphics;

/** A colour as the dark self wears it: most of the light gone, a violet cast left. */
export function darkGlass(c: number): number {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const l = r * 0.3 + g * 0.55 + b * 0.15;
  return Phaser.Display.Color.GetColor(Math.round(l * 0.22 + 16), Math.round(l * 0.16 + 8), Math.round(l * 0.34 + 30));
}

/** Under the dark self: where a reflect will land. `awake` 0..1 lights it up. */
export function drawDarkSeat(g: G, x: number, y: number, t: number, awake: number, ready: boolean): void {
  g.fillStyle(DARK.ink, 0.35);
  g.fillEllipse(x, y + 19, 44, 13);
  g.lineStyle(1.5, ready ? DARK.lit : DARK.edge, ready ? 0.75 : 0.35);
  g.strokeEllipse(x, y + 19, 48 + Math.sin(t * 3) * 2, 15);
  if (awake <= 0) return;
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.9 + i / 3) % 1;
    g.lineStyle(2, DARK.lit, 0.55 * (1 - k) * awake);
    g.strokeEllipse(x, y + 19 - k * 40, 46 - k * 16, 15 - k * 6);
  }
}

/** Glass splinters circling the awakened self. */
export function drawAwake(g: G, x: number, y: number, t: number, left: number): void {
  for (let i = 0; i < 6; i++) {
    const a = t * 2.6 + (i / 6) * TAU;
    drawGlassShard(g, x + Math.cos(a) * 30, y + Math.sin(a) * 22, a + Math.PI / 2, 10, 0.9, darkGlass, DARK.edge);
  }
  g.lineStyle(3, DARK.lit, 0.8);
  g.beginPath();
  g.arc(x, y, 27, -Math.PI / 2, -Math.PI / 2 + TAU * left);
  g.strokePath();
}

/** The Prism: a cut-glass pyramid on the floor, a thread of light through it splitting into colours. */
export function drawPrism(g: G, x: number, y: number, t: number, dark: boolean, alpha: number, col: ColorFn): void {
  const R = 19;
  const p = [0, 1, 2].map((i) => {
    const a = -Math.PI / 2 + (i / 3) * TAU;
    return new Phaser.Geom.Point(x + Math.cos(a) * R, y + Math.sin(a) * R);
  });
  const hues = dark ? [0x5a2a9a, 0x7a2f8a, 0xa02a5a, 0x3a2a8a] : [0xff6a6a, 0xffd36a, 0x7affa0, 0x7ab8ff];
  hues.forEach((h, i) => {
    const a = 0.35 + i * 0.16 + Math.sin(t * 0.8) * 0.1;
    g.lineStyle(2.5, h, 0.55 * alpha);
    g.lineBetween(x + 6, y + 2, x + Math.cos(a) * 38, y + Math.sin(a) * 38);
  });
  g.lineStyle(2, dark ? DARK.lit : MR.white, 0.6 * alpha);
  g.lineBetween(x - 34, y - 6, x - 5, y);
  g.fillStyle(MR.ink, 0.25 * alpha);
  g.fillEllipse(x, y + R * 0.75, R * 2, 9);
  g.fillStyle(dark ? DARK.body : col(MR.glass), 0.82 * alpha);
  g.fillPoints(p, true);
  g.fillStyle(dark ? DARK.edge : col(MR.glassLit), 0.6 * alpha);
  g.fillTriangle(p[0].x, p[0].y, x, y + 3, p[2].x, p[2].y);
  g.lineStyle(2, dark ? DARK.lit : col(MR.white), 0.95 * alpha);
  g.strokePoints(p, true, true);
  g.lineBetween(p[0].x, p[0].y, x, y + 3);
  g.lineBetween(p[1].x, p[1].y, x, y + 3);
  g.lineBetween(p[2].x, p[2].y, x, y + 3);
}

/** Static sitting on a body: little forks of light crawling round it, one set for each charge. */
export function drawCharge(g: G, x: number, y: number, r: number, n: number, t: number, dark: boolean): void {
  const c = dark ? DARK.lit : 0xaee8ff;
  for (let i = 0; i < n * 2; i++) {
    const a = t * 1.8 + (i / (n * 2)) * TAU;
    drawBolt(g, x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4), x + Math.cos(a + 0.7) * (r + 9), y + Math.sin(a + 0.7) * (r + 9), Math.floor(t * 14) + i, c, 0.9, 3);
  }
}

/** A jagged bolt between two points: a wide glow and a white core. */
export function drawBolt(g: G, x0: number, y0: number, x1: number, y1: number, seed: number, color: number, alpha: number, jag = 9): void {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 14));
  const ang = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n, o = i === 0 || i === n ? 0 : (rnd(seed, i) - 0.5) * 2 * jag;
    return new Phaser.Geom.Point(x0 + (x1 - x0) * k + Math.cos(ang) * o, y0 + (y1 - y0) * k + Math.sin(ang) * o);
  });
  g.lineStyle(4, color, 0.35 * alpha);
  g.strokePoints(pts);
  g.lineStyle(1.5, MR.white, alpha);
  g.strokePoints(pts);
}

/** Silver Backing: a tall gilded pane carried on the back, facing `ang`. One notch a hit it can still turn. */
export function drawBacking(g: G, x: number, y: number, ang: number, t: number, left: number, dark: boolean, col: ColorFn): void {
  const cx = x + Math.cos(ang) * 28, cy = y + Math.sin(ang) * 28;
  const px = -Math.sin(ang), py = Math.cos(ang);
  const L = 22;
  const bar = (w: number, c: number, a: number, l = L): void => { g.lineStyle(w, c, a); g.lineBetween(cx - px * l, cy - py * l, cx + px * l, cy + py * l); };
  bar(9, dark ? DARK.ink : col(MR.goldDeep), 1);
  bar(6, dark ? DARK.edge : col(MR.gold), 1);
  bar(3.5, dark ? DARK.body : col(MR.silver), 1, L - 2);
  const k = ((t * 0.8) % 1) * 2 - 1;
  g.lineStyle(3, dark ? DARK.lit : MR.white, 0.9);
  g.lineBetween(cx + px * (k * L * 0.7 - 3), cy + py * (k * L * 0.7 - 3), cx + px * (k * L * 0.7 + 3), cy + py * (k * L * 0.7 + 3));
  g.fillStyle(dark ? DARK.lit : col(MR.goldLit), 1);
  g.fillCircle(cx - px * L, cy - py * L, 3.2);
  g.fillCircle(cx + px * L, cy + py * L, 3.2);
  for (let i = 0; i < left; i++) g.fillCircle(cx + Math.cos(ang) * 7 + px * (i - (left - 1) / 2) * 7, cy + Math.sin(ang) * 7 + py * (i - (left - 1) / 2) * 7, 1.8);
}

/** Symmetry: the ring round the dark self where a stolen hit lands harder. */
export function drawSymmetry(g: G, x: number, y: number, r: number, t: number, dark: boolean, hot: boolean): void {
  const c = dark ? DARK.lit : 0xa8ffd8;
  g.fillStyle(c, hot ? 0.1 : 0.04);
  g.fillCircle(x, y, r);
  const n = 20;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + t * 0.25;
    g.lineStyle(hot ? 2.5 : 1.5, c, hot ? 0.8 : 0.35);
    g.beginPath();
    g.arc(x, y, r, a, a + (TAU / n) * 0.55);
    g.strokePath();
  }
}

/** Inversion: the cast coming the wrong way out of the glass, a swirl with arrows running back to the caster. */
export function drawInversion(g: G, x: number, y: number, tx: number, ty: number, k: number, dark: boolean): void {
  const c = dark ? DARK.lit : 0xff9ad0;
  const a = Math.atan2(ty - y, tx - x), d = Math.hypot(tx - x, ty - y);
  for (let i = 0; i < 3; i++) {
    g.lineStyle(2.5 - i * 0.5, c, 0.9 * (1 - k));
    g.beginPath();
    g.arc(x, y, 12 + i * 8 + k * 10, -k * 9 + i, -k * 9 + i + 3.6);
    g.strokePath();
  }
  for (let i = 0; i < 4; i++) {
    const q = Math.min(1, k * 1.2) * d * (0.35 + i * 0.2);
    const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q;
    g.lineStyle(2, c, 0.7 * (1 - k));
    g.lineBetween(px, py, px - Math.cos(a - 0.6) * 9, py - Math.sin(a - 0.6) * 9);
    g.lineBetween(px, py, px - Math.cos(a + 0.6) * 9, py - Math.sin(a + 0.6) * 9);
  }
}

/** A coloured pane of Stained Glass bursting on a body: leaded wedges of the ability's colour. */
export function drawStain(g: G, x: number, y: number, r: number, k: number, seed: number, color: number): void {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU + rnd(seed, i) * 0.3, a1 = a0 + (TAU / n) * 0.8;
    const d = r * k * 0.7, q = r * (0.55 + rnd(seed, i + 9) * 0.45);
    const ox = x + Math.cos((a0 + a1) / 2) * d, oy = y + Math.sin((a0 + a1) / 2) * d;
    g.fillStyle(i % 2 ? color : Phaser.Display.Color.ValueToColor(color).lighten(25).color, 0.75 * (1 - k));
    g.fillTriangle(ox, oy, ox + Math.cos(a0) * q, oy + Math.sin(a0) * q, ox + Math.cos(a1) * q, oy + Math.sin(a1) * q);
    g.lineStyle(2, MR.ink, 0.9 * (1 - k));
    g.strokeTriangle(ox, oy, ox + Math.cos(a0) * q, oy + Math.sin(a0) * q, ox + Math.cos(a1) * q, oy + Math.sin(a1) * q);
  }
}

/** The dark side of an alteration card: smoked glass, violet cracks. */
export function drawDarkCard(g: G, x: number, y: number, w: number, h: number, t: number, a: number): void {
  g.fillStyle(DARK.ink, 0.88 * a);
  g.fillRoundedRect(x - w / 2 + 7, y - h / 2 + 7, w - 14, h - 14, 5);
  for (let i = 0; i < 4; i++) drawCrackLine(g, x + (i - 1.5) * w * 0.24, y + (i % 2 ? h / 2 - 9 : -h / 2 + 9), i % 2 ? -Math.PI / 2 : Math.PI / 2, h * 0.5, 3 + i, DARK.edge, (0.5 + Math.sin(t * 3 + i) * 0.2) * a, 1.2);
}
