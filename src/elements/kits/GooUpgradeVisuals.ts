import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { GOO, GooColorFn, KIND_COLORS, SlimeKind, SlimeMut } from './GooVisuals';
import { drawBolt, drawSaw, slimeSkin } from './GooSlimeArt';

/** Slime's upgrades: Sparky's zaps, the charged slime overhead, a body being swallowed, and the King Slime. */

type G = Phaser.GameObjects.Graphics;

/** Sparky was there and is now here: a jagged streak with its own afterimages. */
export function drawZapLine(g: G, col: GooColorFn, x0: number, y0: number, x1: number, y1: number, k: number, seed: number): void {
  const a = 1 - k;
  drawBolt(g, col(GOO.sparky), x0, y0, x1, y1, 9 * a, 0.35 * a, seed);
  drawBolt(g, col(GOO.bolt), x0, y0, x1, y1, 4 * a, 0.9 * a, seed);
  drawBolt(g, GOO.white, x0, y0, x1, y1, 1.6 * a, a, seed);
  for (let i = 1; i < 4; i++) {
    g.fillStyle(col(GOO.sparky), 0.35 * a);
    g.fillCircle(x0 + ((x1 - x0) * i) / 4, y0 + ((y1 - y0) * i) / 4, 9 * a);
  }
}

export function drawZapRing(g: G, col: GooColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  const a = 1 - k;
  g.fillStyle(col(GOO.sparky), 0.22 * a);
  g.fillCircle(x, y, r * (0.5 + 0.5 * k));
  g.lineStyle(2.4 * a, col(GOO.bolt), a);
  g.strokeCircle(x, y, r * (0.5 + 0.5 * k));
  for (let i = 0; i < 5; i++) {
    const p = seed + (i * TAU) / 5;
    drawBolt(g, col(i % 2 ? GOO.bolt : GOO.white), x, y, x + Math.cos(p) * r, y + Math.sin(p) * r, 2.2 * a, a, seed + i);
  }
}

/** Shreddy at work: metal sparks thrown off the cut. */
export function drawShredSparks(g: G, col: GooColorFn, x: number, y: number, t: number): void {
  for (let i = 0; i < 7; i++) {
    const k = (t * 3.4 + i * 0.143) % 1;
    const p = i * 2.4 + Math.floor(t * 3.4 + i * 0.143) * 1.7;
    const d = 8 + k * 26;
    g.lineStyle(1.8 * (1 - k), i % 3 ? col(GOO.fieryLit) : GOO.white, 1 - k);
    g.lineBetween(x + Math.cos(p) * d, y + Math.sin(p) * d + k * k * 10, x + Math.cos(p) * (d + 7), y + Math.sin(p) * (d + 7) + k * k * 12);
  }
}

/** The saw cut a sliding Shreddy leaves: a scored line in the floor, lit for a moment. */
export function drawCut(g: G, col: GooColorFn, x0: number, y0: number, x1: number, y1: number, k: number): void {
  const a = 1 - k;
  g.lineStyle(7, col(GOO.shreddyDark), 0.55 * a);
  g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(2.4, col(k < 0.4 ? GOO.fieryLit : GOO.shreddyLit), a);
  g.lineBetween(x0, y0, x1, y1);
}

/** Holding F: rings of slime pulled into the slime held overhead, and a dial of how much is in. */
export function drawCharging(g: G, col: GooColorFn, x: number, y: number, kind: SlimeKind, mut: SlimeMut | null, k: number, t: number): void {
  const c = mut ? slimeSkin(kind, mut).body : col(KIND_COLORS[kind].body);
  const full = k >= 1;
  g.fillStyle(c, 0.16 + 0.14 * k + (full ? 0.08 * Math.sin(t * 18) : 0));
  g.fillCircle(x, y, 20 + 16 * k);
  for (let i = 0; i < 8; i++) {
    const q = 1 - ((t * 1.8 + i / 8) % 1);
    const p = i * 2.3 + t * 2;
    g.fillStyle(c, (1 - q) * 0.9);
    g.fillCircle(x + Math.cos(p) * (14 + q * 34), y + Math.sin(p) * (14 + q * 34), 1.5 + 2.4 * (1 - q));
  }
  g.lineStyle(3.4, 0x10240f, 0.6);
  g.strokeCircle(x, y, 25 + 8 * k);
  g.lineStyle(3.4, full ? GOO.white : c, 0.95);
  g.beginPath();
  g.arc(x, y, 25 + 8 * k, -Math.PI / 2, -Math.PI / 2 + TAU * k);
  g.strokePath();
}

/** Swallowed: the slime closed over a body, jelly to the brim, with the kind's own trouble going on inside. */
export function drawSwallow(
  g: G, col: GooColorFn, x: number, y: number, r: number, kind: SlimeKind, mut: SlimeMut | null, evo: boolean, left: number, t: number,
): void {
  const skin = slimeSkin(kind, mut);
  const c = (n: number): number => (mut ? n : col(n));
  const own = KIND_COLORS[kind];
  const gulp = 1 + Math.sin(t * 7) * 0.035;
  const w = (r + 15) * gulp;
  const h = (r + 13) / gulp;
  g.fillStyle(0x000000, 0.25);
  g.fillEllipse(x, y + h, w * 2.1, 10);
  const outline = (grow: number): void => {
    g.beginPath();
    for (let i = 0; i <= 26; i++) {
      const p = (i / 26) * TAU;
      let rx = w + grow;
      let ry = h + grow;
      if (kind === 'stocky') {
        // The cube, corners and all.
        const m = Math.max(Math.abs(Math.cos(p)), Math.abs(Math.sin(p)));
        rx = (w + grow) * Math.min(1.24, 0.96 / m);
        ry = (h + grow) * Math.min(1.24, 0.96 / m);
      }
      const j = Math.sin(p * 5 + t * 5) * 1.6;
      const px = x + Math.cos(p) * (rx + j);
      const py = y + Math.sin(p) * (ry + j);
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
  };
  g.fillStyle(c(skin.body), 0.42);
  outline(0);
  g.fillPath();
  g.lineStyle(4.4, c(skin.dark), 0.9);
  outline(1);
  g.strokePath();
  g.lineStyle(2.2, c(skin.lit), 0.95);
  outline(-1.6);
  g.strokePath();
  g.fillStyle(GOO.white, 0.6);
  g.fillEllipse(x - w * 0.42, y - h * 0.58, w * 0.42, h * 0.18);
  // Its own happy face, across its full belly: any higher and the victim's health bar covers it.
  const fy = y + h * 0.5;
  g.lineStyle(2.2, GOO.eye, 1);
  g.beginPath();
  g.arc(x, fy + 3.4, 4, 0.3, Math.PI - 0.3);
  g.strokePath();
  for (const d of [-1, 1]) {
    g.fillStyle(GOO.white, 1);
    g.fillCircle(x + d * 7, fy, 4.4);
    g.fillStyle(GOO.eye, 1);
    g.fillCircle(x + d * 7 + Math.sin(t * 3), fy + 1.2, 2.4);
  }
  for (let i = 0; i < 5; i++) {
    const k = (t * 0.6 + i * 0.2) % 1;
    g.lineStyle(1, c(skin.lit), 1 - k);
    g.strokeCircle(x + Math.sin(i * 2.1 + t) * w * 0.55, y + h * 0.7 - k * h * 1.3, 1.6 + i * 0.4);
  }
  if (kind === 'sticky') {
    for (let i = 0; i < 5; i++) {
      const dx = (i - 2) * w * 0.4;
      const l = 7 + ((t * 0.7 + i * 0.37) % 1) * 10;
      g.fillStyle(col(own.body), 0.95);
      g.fillRoundedRect(x + dx - 2, y + h * 0.72, 4, l, 2);
      g.fillCircle(x + dx, y + h * 0.72 + l, 2.8);
    }
  } else if (kind === 'slammy') {
    const p = t * 9;
    const hx = x + Math.cos(p) * w * 0.6;
    const hy = y + Math.sin(p) * h * 0.5;
    g.fillStyle(col(GOO.hammer), 1);
    g.fillRoundedRect(hx - 8, hy - 5, 16, 10, 2);
    g.fillStyle(col(GOO.hammerLit), 1);
    g.fillRect(hx - 7, hy - 4, 14, 2.4);
  } else if (kind === 'sparky') {
    for (let i = 0; i < 3; i++) {
      const p = Math.floor(t * 11 + i * 3) * 2.3 + i * 2;
      drawBolt(g, col(i ? GOO.bolt : GOO.white), x + Math.cos(p) * w, y + Math.sin(p) * h, x + Math.cos(p + 2.4) * w, y + Math.sin(p + 2.4) * h, 1.9, 0.95, i + Math.floor(t * 11));
    }
  } else if (kind === 'shreddy') {
    drawSaw(g, col, x + Math.cos(t * 5) * w * 0.8, y + Math.sin(t * 5) * h * 0.7, 11, t * 26, 1);
    drawShredSparks(g, col, x + Math.cos(t * 5) * w * 0.6, y + Math.sin(t * 5) * h * 0.55, t);
  }
  if (mut) {
    g.fillStyle(skin.lit, 0.9);
    for (let i = 0; i < (evo ? 8 : 5); i++) {
      const p = t * 1.4 + (i * TAU) / (evo ? 8 : 5);
      g.fillCircle(x + Math.cos(p) * (w + 7), y + Math.sin(p) * (h + 7), 2.2);
    }
  }
  g.lineStyle(3, 0x10240f, 0.6);
  g.beginPath();
  g.arc(x, y, r + 24, -Math.PI / 2, -Math.PI / 2 + TAU);
  g.strokePath();
  g.lineStyle(3, c(skin.lit), 0.95);
  g.beginPath();
  g.arc(x, y, r + 24, -Math.PI / 2, -Math.PI / 2 + TAU * Phaser.Math.Clamp(left, 0, 1));
  g.strokePath();
}

export interface CakeLayer { kind: SlimeKind; mut: SlimeMut | null; frac: number; hurt: number }

/**
 * Layer Cake: the shields as rings of jelly, innermost first. Three of them are the King Slime: the rings
 * run together into one great wobbling body with a crown, and the caretaker rides inside.
 */
export function drawCake(g: G, col: GooColorFn, x: number, y: number, layers: CakeLayer[], t: number): void {
  const king = layers.length >= 3;
  layers.forEach((l, i) => {
    const skin = slimeSkin(l.kind, l.mut);
    const c = (n: number): number => (l.mut ? n : col(n));
    const r = 30 + i * 9 + Math.sin(t * 4 + i) * 1.4 + l.hurt * 3;
    g.lineStyle(9, c(skin.body), 0.2 + 0.18 * l.frac + 0.2 * l.hurt);
    g.strokeCircle(x, y, r - 1);
    g.lineStyle(2.4, c(skin.dark), 0.8);
    g.beginPath();
    for (let j = 0; j <= 24; j++) {
      const p = (j / 24) * TAU;
      const rr = r + 3.4 + Math.sin(p * (4 + i) + t * 5) * 1.6;
      if (j === 0) g.moveTo(x + Math.cos(p) * rr, y + Math.sin(p) * rr); else g.lineTo(x + Math.cos(p) * rr, y + Math.sin(p) * rr);
    }
    g.strokePath();
    g.lineStyle(3, c(skin.lit), 0.95);
    g.beginPath();
    g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, l.frac));
    g.strokePath();
  });
  if (!king) return;
  const sway = Math.sin(t * 3) * 2;
  const top = y - 58;
  g.fillStyle(col(GOO.lime), 0.16);
  g.fillEllipse(x, y + 4, 118 + sway * 2, 112 - sway * 2);
  g.fillStyle(col(GOO.white), 0.45);
  g.fillEllipse(x - 27, y - 32, 22, 10);
  // Heavy drips along the hem.
  for (let i = 0; i < 6; i++) {
    const dx = -42 + i * 17;
    const l = 5 + ((t * 0.6 + i * 0.29) % 1) * 9;
    g.fillStyle(col(GOO.lime), 0.75);
    g.fillRoundedRect(x + dx - 2.4, y + 46 - Math.abs(dx) * 0.42, 4.8, l + 5, 2.4);
  }
  // The crown.
  const gold = 0xffd84a;
  g.fillStyle(0x8a5a10, 1);
  g.fillPoints([[-21, 9], [-23, -13], [-11, -3], [0, -19], [11, -3], [23, -13], [21, 9]].map(([px, py]) => new Phaser.Math.Vector2(x + sway + px, top + py)), true);
  g.fillStyle(gold, 1);
  g.fillPoints([[-19, 7], [-20.4, -9], [-10.4, -0.6], [0, -15.4], [10.4, -0.6], [20.4, -9], [19, 7]].map(([px, py]) => new Phaser.Math.Vector2(x + sway + px, top + py)), true);
  g.fillStyle(0xfff0a8, 1);
  g.fillRect(x + sway - 18, top + 1.6, 36, 1.8);
  layers.forEach((l, i) => {
    g.fillStyle(l.mut ? slimeSkin(l.kind, l.mut).body : col(KIND_COLORS[l.kind].body), 1);
    g.fillCircle(x + sway + (i - 1) * 11, top + 4.4, 2.8);
  });
}
