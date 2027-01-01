import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { SIL, SilenceColorFn } from './SilenceVisuals';

type Gfx = Phaser.GameObjects.Graphics;

/** Art for Silence's upgrades and mastery: suppressor, strong strikes, Restock, panic, the quiet weapons, Oppression. */

function poly(g: Gfx, x: number, y: number, ang: number, pts: number[][]): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  g.fillPoints(pts.map(([px, py]) => new Phaser.Geom.Point(x + px * c - py * s, y + px * s + py * c)), true, true);
}
const at = (x: number, y: number, ang: number, px: number, py: number): { x: number; y: number } =>
  ({ x: x + px * Math.cos(ang) - py * Math.sin(ang), y: y + px * Math.sin(ang) + py * Math.cos(ang) });

/** The can on the end of the pistol; `k` 0…1 is how far it is screwed on. */
export function drawSuppressor(g: Gfx, col: SilenceColorFn, x: number, y: number, ang: number, a: number, k: number): void {
  const flip = Math.cos(ang) < 0 ? -1 : 1;
  const off = 15 + (1 - k) * 10;
  g.fillStyle(col(SIL.ink), a * Math.min(1, k * 3));
  poly(g, x, y, ang, [[off, -6.2 * flip], [off + 15, -6.2 * flip], [off + 15, 0.4 * flip], [off, 0.4 * flip]]);
  g.fillStyle(col(SIL.greyDark), a * Math.min(1, k * 3));
  poly(g, x, y, ang, [[off + 1, -5.2 * flip], [off + 14, -5.2 * flip], [off + 14, -3.6 * flip], [off + 1, -3.6 * flip]]);
  g.lineStyle(1, col(SIL.gunmetal), a * k);
  for (const d of [4, 8, 12]) {
    // The knurling turns as it is screwed on.
    const j = k < 1 ? ((1 - k) * 12 + d) % 13 : d;
    const p = at(x, y, ang, off + j, -6 * flip), q = at(x, y, ang, off + j, 0);
    g.lineBetween(p.x, p.y, q.x, q.y);
  }
}

/** The submachine gun: long shroud, curved magazine, folded stock. `mag` 0…1 is what is left in it, `load` a reload. */
export function drawSmg(g: Gfx, col: SilenceColorFn, x: number, y: number, ang: number, a: number, mag: number, load: number): void {
  const f = Math.cos(ang) < 0 ? -1 : 1;
  const P = (pts: number[][]): void => poly(g, x, y, ang, pts.map(([px, py]) => [px, py * f]));
  // Stock.
  g.fillStyle(col(SIL.ink), a);
  P([[-19, -5], [-6, -5], [-6, -2], [-15, -1], [-15, 5], [-19, 5]]);
  // Magazine, dropped out while it is changed.
  const drop = load > 0 && load < 0.75 ? Math.sin((load / 0.75) * Math.PI) * 14 : 0;
  g.fillStyle(col(SIL.ink), a);
  P([[7, 0 + drop], [13, 0 + drop], [16, 17 + drop], [10, 18 + drop]]);
  g.fillStyle(col(SIL.red), a);
  const fill = load > 0 ? Math.max(0, (load - 0.75) * 4) : mag;
  P([[9.2 + 3 * (1 - fill), 16 - 14 * fill + drop], [12.2 + 2 * (1 - fill), 16 - 14 * fill + drop], [14.4, 16 + drop], [11.4, 16.6 + drop]]);
  // Body, grip, shroud with its cooling slots, muzzle.
  g.fillStyle(col(SIL.ink), a);
  P([[-8, -7], [21, -7], [21, 1], [-8, 1]]);
  P([[-4, 0], [2, 0], [0, 10], [-6, 10]]);
  P([[20, -6], [37, -6], [37, -0.4], [20, -0.4]]);
  g.fillStyle(col(SIL.gunmetal), a);
  P([[-7, -6], [20, -6], [20, -2.4], [-7, -2.4]]);
  P([[21, -5], [36, -5], [36, -1.4], [21, -1.4]]);
  g.fillStyle(col(SIL.ink), a);
  for (let i = 0; i < 4; i++) P([[23 + i * 3.4, -4.4], [24.8 + i * 3.4, -4.4], [24.8 + i * 3.4, -2], [23 + i * 3.4, -2]]);
  g.fillStyle(col(SIL.greyDark), a);
  P([[37, -7], [40, -7], [40, 0.6], [37, 0.6]]);
  g.lineStyle(1, col(SIL.chalk), a * 0.8);
  const p = at(x, y, ang, -6, -6 * f), q = at(x, y, ang, 34, -5.6 * f);
  g.lineBetween(p.x, p.y, q.x, q.y);
}

/** A strong strike held: a small red blade under the body, where hollow rounds sit. */
export function drawStrikePip(g: Gfx, col: SilenceColorFn, x: number, y: number, t: number, i: number): void {
  const b = y + Math.sin(t * 4 + i) * 0.8;
  g.fillStyle(col(SIL.ink), 0.9);
  g.fillPoints([[0, -8.5], [3.8, -1.5], [2.6, 3], [2, 8], [-2, 8], [-2.6, 3], [-3.8, -1.5]].map(([a, c]) => new Phaser.Geom.Point(x + a, b + c)), true, true);
  g.fillStyle(col(SIL.red), 1);
  g.fillTriangle(x, b - 7, x + 2.6, b + 1.4, x - 2.6, b + 1.4);
  g.fillStyle(col(SIL.hollow), 0.9);
  g.fillTriangle(x, b - 7, x + 0.4, b + 1.4, x - 2.6, b + 1.4);
  g.fillStyle(col(SIL.grey), 1);
  g.fillRect(x - 3, b + 2, 6, 1.4);
}

/** A strong strike landing: a wide double cut, ink outside and red inside, with the metal running through it. */
export function drawStrongStab(g: Gfx, col: SilenceColorFn, x: number, y: number, ang: number, k: number, seed: number): void {
  const a = 1 - k, e = Phaser.Math.Easing.Cubic.Out(Math.min(1, k * 2));
  for (const [r, w, c] of [[52, 15, SIL.ink], [50, 9, SIL.red], [47, 3.5, SIL.hollow]] as const) {
    g.lineStyle(w * a, col(c), a);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(x + Math.cos(ang) * -16, y + Math.sin(ang) * -16, r + s * 7, ang - 0.95 * e * (s > 0 ? 1 : 0.7), ang + 0.95 * e * (s > 0 ? 0.7 : 1));
      g.strokePath();
    }
  }
  g.fillStyle(col(SIL.hollow), a);
  poly(g, x, y, ang, [[6, -5 * a], [84 * e, 0], [6, 5 * a]]);
  for (let i = 0; i < 7; i++) {
    const q = ang + (i - 3) * 0.24 + Math.sin(seed + i) * 0.1, d = 44 + 44 * e * (0.6 + 0.4 * Math.abs(Math.sin(seed * 3 + i)));
    g.fillStyle(col(i % 2 ? SIL.red : SIL.ink), a);
    poly(g, x + Math.cos(q) * d, y + Math.sin(q) * d, q, [[-6, -1.6], [7, 0], [-6, 1.6]]);
  }
}

/** Restock's landing in the circle: a ring of cuts and spent cases, and the knife pulled back out of the floor. */
export function drawRestock(g: Gfx, col: SilenceColorFn, x: number, y: number, k: number, seed: number): void {
  const a = 1 - k, e = Phaser.Math.Easing.Cubic.Out(k);
  for (let i = 0; i < 3; i++) {
    const q = seed + i * TAU / 3 + e * 1.6;
    g.lineStyle(8 * a, col(SIL.ink), a);
    g.beginPath(); g.arc(x, y, 34 + e * 22, q, q + 1.5); g.strokePath();
    g.lineStyle(3 * a, col(SIL.chalk), a);
    g.beginPath(); g.arc(x, y, 34 + e * 22, q + 0.1, q + 1.4); g.strokePath();
  }
  for (let i = 0; i < 6; i++) {
    const q = seed * 2 + i * 1.05, d = 14 + e * 40;
    g.fillStyle(col(SIL.hollow), a);
    poly(g, x + Math.cos(q) * d, y + Math.sin(q) * d * 0.7 - Math.sin(k * Math.PI) * 16, q + k * 12, [[-3.4, -1.4], [2, -1.4], [3.6, 0], [2, 1.4], [-3.4, 1.4]]);
  }
}

/** The long knife in the air, turning over, with a red edge behind it. */
export function drawThrownKnife(g: Gfx, col: SilenceColorFn, x: number, y: number, ang: number, t: number): void {
  g.lineStyle(5, col(SIL.ink), 0.35);
  g.lineBetween(x - Math.cos(ang) * 42, y - Math.sin(ang) * 42, x, y);
  g.lineStyle(1.8, col(SIL.red), 0.8);
  g.lineBetween(x - Math.cos(ang) * 38, y - Math.sin(ang) * 38, x, y);
  const r = ang + Math.sin(t * 40) * 0.12;
  g.fillStyle(col(SIL.ink), 1);
  poly(g, x, y, r, [[-14, -3], [-3, -3], [-3, -6], [0, -6], [0, -4.4], [15, -3.2], [23, 0.6], [0, 4.4], [0, 6], [-3, 6], [-3, 3], [-14, 3]]);
  g.fillStyle(col(SIL.steel), 1);
  poly(g, x, y, r, [[1, -3], [14, -2], [20, 0.4], [1, 3]]);
  g.fillStyle(col(SIL.hollow), 1);
  poly(g, x, y, r, [[1, -3], [14, -2], [20, 0.4], [1, -1.2]]);
  g.fillStyle(col(SIL.red), 1);
  poly(g, x, y, r, [[-12, -1.4], [-5, -1.4], [-5, 1.4], [-12, 1.4]]);
}

/** Panicked: the outline will not hold still, and sweat flies off it. */
export function drawPanic(g: Gfx, col: SilenceColorFn, x: number, y: number, r: number, t: number, k: number): void {
  const j = Math.floor(t * 18);
  for (let i = 0; i < 3; i++) {
    const ox = Math.sin(j * 3.1 + i * 2) * (2 + 3 * k), oy = Math.cos(j * 2.3 + i * 4) * (1.5 + 2 * k);
    g.lineStyle(1.4, col(i ? SIL.chalk : SIL.ink), 0.55);
    g.strokeCircle(x + ox, y + oy, r + 3 + i * 1.5);
  }
  for (let i = 0; i < 3 + Math.round(k * 4); i++) {
    const p = (t * 1.6 + i * 0.37) % 1, a = -Math.PI / 2 + (i % 2 ? 1 : -1) * (0.4 + (i % 4) * 0.3);
    const px = x + Math.cos(a) * (r + p * 18), py = y + Math.sin(a) * (r + p * 14) + p * p * 14;
    g.fillStyle(col(SIL.hollow), 0.9 * (1 - p));
    g.fillCircle(px, py, 2);
    g.fillTriangle(px - 1.6, py, px + 1.6, py, px, py - 4.4);
  }
}

/** Wounded: a deep open cut across the body. */
export function drawWound(g: Gfx, col: SilenceColorFn, x: number, y: number, r: number, t: number, a: number): void {
  const w = r * 0.72, ang = -0.6, open = 2.6 + Math.sin(t * 5) * 0.7;
  g.fillStyle(col(SIL.bloodDark), a);
  poly(g, x, y + 3, ang, [[-w, 0], [-w * 0.3, -open * 1.5], [w * 0.4, -open * 1.3], [w, 0], [w * 0.3, open * 1.5], [-w * 0.4, open * 1.3]]);
  g.fillStyle(col(SIL.red), a);
  poly(g, x, y + 3, ang, [[-w * 0.8, 0], [-w * 0.2, -open * 0.8], [w * 0.8, 0], [w * 0.2, open * 0.8]]);
}

/** Going quiet (or coming back): rings of sound close in on the body and stop. `k` 0…1 through the three seconds. */
export function drawHushCharge(g: Gfx, col: SilenceColorFn, x: number, y: number, k: number, out: boolean, t: number): void {
  for (let i = 0; i < 4; i++) {
    let p = (t * 0.7 + i / 4) % 1;
    if (!out) p = 1 - p;
    const amp = (out ? k : 1 - k) * 5, R = 26 + p * 62;
    g.lineStyle(2, col(i % 2 ? SIL.chalk : SIL.ink), 0.7 * (1 - p));
    g.beginPath();
    for (let j = 0; j <= 48; j++) {
      const a = (j / 48) * TAU, q = R + Math.sin(a * 12 + t * 10) * amp;
      if (j) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    g.strokePath();
  }
  g.lineStyle(6, col(SIL.ink), 0.7);
  g.strokeCircle(x, y, 32);
  g.lineStyle(3, col(SIL.red), 1);
  g.beginPath(); g.arc(x, y, 32, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.strokePath();
}

/** What is left in the magazine, on an arc under the body; a reload fills it in white. */
export function drawClip(g: Gfx, col: SilenceColorFn, x: number, y: number, have: number, max: number, load: number): void {
  const A0 = Math.PI * 0.82, A1 = Math.PI * 0.18, n = 20;
  const lit = load > 0 ? load * n : (have / max) * n;
  for (let i = 0; i < n; i++) {
    const a = A0 + (A1 - A0) * (i / (n - 1));
    const on = i < lit;
    g.lineStyle(4, col(SIL.ink), 0.75);
    g.lineBetween(x + Math.cos(a) * 34, y + Math.sin(a) * 34, x + Math.cos(a) * 41, y + Math.sin(a) * 41);
    g.lineStyle(2, col(on ? (load > 0 ? SIL.grey : SIL.red) : SIL.greyDark), on ? 1 : 0.5);
    g.lineBetween(x + Math.cos(a) * 34.6, y + Math.sin(a) * 34.6, x + Math.cos(a) * 40.4, y + Math.sin(a) * 40.4);
  }
}

/**
 * Oppression on a duellist: their four abilities as small stones under them, each in its colour while it is fresh and
 * draining from the top to white, then cracked black.
 */
export function drawOppression(g: Gfx, x: number, y: number, levels: number[], colors: number[], t: number): void {
  levels.forEach((lv, i) => {
    const cx = x + (i - (levels.length - 1) / 2) * 13, w = 5, h = 6;
    g.fillStyle(SIL.ink, 0.9);
    g.fillRect(cx - w - 1.4, y - h - 1.4, (w + 1.4) * 2, (h + 1.4) * 2);
    g.fillStyle(colors[i], 1);
    g.fillRect(cx - w, y - h, w * 2, h * 2);
    if (lv <= 0) return;
    g.fillStyle(SIL.chalk, 1);
    g.fillRect(cx - w, y - h, w * 2, h * 2 * lv);
    g.lineStyle(1, SIL.ink, 0.35 + 0.65 * lv);
    g.lineBetween(cx - w, y - h + 2, cx + 1, y - h + 2 + 7 * lv);
    if (lv > 0.5) g.lineBetween(cx + w, y - 2, cx - 1, y + 5);
    if (lv >= 1) { g.lineStyle(1.2, SIL.red, 0.6 + 0.4 * Math.sin(t * 6)); g.strokeRect(cx - w - 1, y - h - 1, w * 2 + 2, h * 2 + 2); }
  });
}

/** Mastered: a long torn scarf, red on the inside, blown back off the way they face. */
export function drawScarf(g: Gfx, col: SilenceColorFn, x: number, y: number, facing: number, t: number, a: number): void {
  const back = Math.cos(facing) < 0 ? 1 : -1;
  for (const [len, dy, ph, w] of [[46, 2, 0, 6.5], [35, 7, 1.7, 5]] as const) {
    for (const [c, k] of [[SIL.ink, 1], [SIL.red, 0.5]] as const) {
      const top: Phaser.Geom.Point[] = [], bot: Phaser.Geom.Point[] = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8, px = x + back * (10 + u * len), py = y + 11 + dy + u * 5 + Math.sin(t * 6 + ph - u * 4) * 5 * u;
        const h = w * (1 - u * 0.45) * k * (i === 8 ? 0.5 : i % 2 ? 1 : 0.86);
        top.push(new Phaser.Geom.Point(px, py - h));
        bot.unshift(new Phaser.Geom.Point(px, py + h));
      }
      g.fillStyle(col(c), a);
      g.fillPoints([...top, ...bot], true, true);
    }
  }
}

/** The wrap round the neck, over the body; in quiet mode it is pulled up over the mouth. `up` 0…1. */
export function drawCollar(g: Gfx, col: SilenceColorFn, x: number, y: number, a: number, up: number): void {
  const top = y + 11 - up * 8;
  g.fillStyle(col(SIL.ink), a);
  g.fillPoints([[-20, top + 1], [-9, top - 1], [0, top + 1.5], [9, top - 1], [20, top + 1], [16, y + 17], [0, y + 21], [-16, y + 17]].map(([px, py]) => new Phaser.Geom.Point(x + px, py)), true, true);
  g.lineStyle(1.8, col(SIL.red), a);
  g.beginPath(); g.moveTo(x - 19, top + 2); g.lineTo(x - 9, top); g.lineTo(x, top + 2.5); g.lineTo(x + 9, top); g.lineTo(x + 19, top + 2); g.strokePath();
}
