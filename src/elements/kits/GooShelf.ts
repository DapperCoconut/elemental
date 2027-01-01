import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { GOO, GooColorFn, KIND_COLORS, MUT_COLOR, SlimeKind, SlimeMut, drawHeart } from './GooVisuals';
import { SlimeLook, drawSlime } from './GooSlimeArt';

/**
 * Slime's shelf under the top health bar: a mossy wooden shelf hung on ropes with a string of warm lights,
 * where the slimes sit on their own cushions. Slime Time+ stands a garden bench to its right (two seats),
 * Nursery hangs a little lamplit house to its left. Every slot can be dragged onto any other.
 */

type G = Phaser.GameObjects.Graphics;
type Rect = Phaser.Geom.Rectangle;

export type ShelfZone = 'queue' | 'bench' | 'nursery';

export interface ShelfSlot {
  zone: ShelfZone;
  /** Null is an empty cushion. */
  kind: SlimeKind | null;
  mut: SlimeMut | null;
  evo: boolean;
  /** 'ready' | 'out' | 'shield' | 'ride' | 'tired' */
  state: string;
  /** 0…1 left of the exhaustion, when tired. */
  tired: number;
  /** 0…1 left of the mutation. */
  mutLeft: number;
  /** 0…1 grown in the Nursery. */
  power: number;
  /** 0…1 of the way to an evolved mutation. */
  brew: number;
}

const W = 42;
const H = 35;
const GAP = 7;
const APART = 26;

const WOOD = { dark: 0x3b2314, edge: 0x5e3a20, body: 0x8a5a34, lit: 0xb07a48, pale: 0xd9a468, hollow: 0x2c1a10, rope: 0xc9a56a };
const MOSS = { dark: 0x3c6b2c, body: 0x5f9a3c, lit: 0x93c85a };
const LAMP = 0xffc766;

/** Where every slot sits, in the same order as the kit's slots: queue, then bench, then nursery. */
export function shelfRects(cx: number, top: number, zones: ShelfZone[]): Rect[] {
  const n = zones.filter((z) => z === 'queue').length;
  const qw = n * W + (n - 1) * GAP;
  const left = cx - qw / 2;
  let q = 0;
  let b = 0;
  return zones.map((z) => {
    if (z === 'queue') return new Phaser.Geom.Rectangle(left + q++ * (W + GAP), top + 5, W, H);
    if (z === 'bench') return new Phaser.Geom.Rectangle(left + qw + APART + b++ * (W + 3), top + 5, W, H);
    return new Phaser.Geom.Rectangle(left - APART - W, top + 5, W, H);
  });
}

function planks(g: G, x: number, y: number, w: number, h: number): void {
  g.fillStyle(0x000000, 0.28);
  g.fillRoundedRect(x + 1, y + 3, w, h, 8);
  g.fillStyle(WOOD.dark, 1);
  g.fillRoundedRect(x - 1.5, y - 1.5, w + 3, h + 3, 9);
  g.fillStyle(WOOD.body, 1);
  g.fillRoundedRect(x, y, w, h, 7.5);
  g.fillStyle(WOOD.lit, 0.75);
  g.fillRoundedRect(x + 2, y + 1.5, w - 4, 4, 2);
  g.fillStyle(WOOD.edge, 1);
  g.fillRoundedRect(x, y + h - 6, w, 6, { tl: 0, tr: 0, bl: 7, br: 7 });
  // The grain: long lines, a knot here and there.
  g.lineStyle(0.8, WOOD.edge, 0.6);
  for (let i = 0; i < 3; i++) g.lineBetween(x + 6 + i * 5, y + 11 + i * 10, x + w - 8 - i * 7, y + 11.6 + i * 10);
  g.strokeEllipse(x + 6, y + h - 13, 5, 3.4);
  g.strokeEllipse(x + w - 6, y + 13, 4.4, 3);
}

function mossTuft(g: G, x: number, y: number, r: number): void {
  g.fillStyle(MOSS.dark, 1);
  g.fillEllipse(x, y + 1, r * 2.4, r * 1.3);
  g.fillStyle(MOSS.body, 1);
  g.fillCircle(x - r * 0.6, y, r * 0.7);
  g.fillCircle(x + r * 0.5, y - r * 0.1, r * 0.78);
  g.fillStyle(MOSS.lit, 1);
  g.fillCircle(x + r * 0.35, y - r * 0.35, r * 0.34);
}

function flower(g: G, x: number, y: number, r: number, petal: number): void {
  g.fillStyle(petal, 1);
  for (let i = 0; i < 5; i++) g.fillCircle(x + Math.cos((i * TAU) / 5 - 1.57) * r, y + Math.sin((i * TAU) / 5 - 1.57) * r, r * 0.72);
  g.fillStyle(0xffe27a, 1);
  g.fillCircle(x, y, r * 0.6);
}

/** A vine off the end of the shelf, swaying. */
function vine(g: G, x: number, y: number, len: number, t: number, dir: number): void {
  let px = x;
  let py = y;
  for (let i = 1; i <= 5; i++) {
    const nx = x + dir * i * 1.1 + Math.sin(t * 1.4 + i * 0.7) * i * 0.7;
    const ny = y + (len * i) / 5;
    g.lineStyle(1.4, MOSS.dark, 1);
    g.lineBetween(px, py, nx, ny);
    g.fillStyle(i % 2 ? MOSS.body : MOSS.lit, 1);
    g.fillEllipse(nx + (i % 2 ? 2.6 : -2.6), ny - 1, 4.6, 2.6);
    px = nx;
    py = ny;
  }
}

/** Little lights on a drooping string. */
function lights(g: G, x0: number, x1: number, y: number, t: number): void {
  const n = Math.max(3, Math.round((x1 - x0) / 23));
  const at = (k: number): { x: number; y: number } => ({ x: x0 + (x1 - x0) * k, y: y + Math.abs(Math.sin(k * n * Math.PI / 2)) * 3.4 });
  g.lineStyle(1, WOOD.dark, 0.95);
  g.beginPath();
  for (let i = 0; i <= n * 4; i++) {
    const p = at(i / (n * 4));
    if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
  }
  g.strokePath();
  const hues = [LAMP, 0xff9fb8, 0xb6f08a, 0x9fd8ff];
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.5) / n);
    const on = 0.65 + 0.35 * Math.sin(t * 2.2 + i * 1.9);
    g.fillStyle(hues[i % 4], 0.24 * on);
    g.fillCircle(p.x, p.y + 2.4, 6);
    g.fillStyle(hues[i % 4], 0.6 + 0.4 * on);
    g.fillCircle(p.x, p.y + 2.4, 2);
  }
}

/** A slot's hollow and its lamplight. The next slime up sits in a honey-gold glow. */
function hollow(g: G, r: Rect, next: boolean, hover: boolean, t: number): void {
  g.fillStyle(WOOD.hollow, 1);
  g.fillRoundedRect(r.x, r.y, r.width, r.height, 9);
  g.fillStyle(LAMP, next ? 0.2 + 0.05 * Math.sin(t * 3) : 0.07);
  g.fillEllipse(r.centerX, r.y + r.height * 0.62, r.width * 0.94, r.height * 0.74);
  if (next) {
    g.fillStyle(LAMP, 0.18);
    g.fillEllipse(r.centerX, r.y + r.height * 0.55, r.width * 0.62, r.height * 0.56);
  }
  g.lineStyle(next || hover ? 2.2 : 1.4, hover ? GOO.treat : next ? LAMP : WOOD.pale, next || hover ? 1 : 0.6);
  g.strokeRoundedRect(r.x, r.y, r.width, r.height, 9);
}

function cushion(g: G, x: number, y: number, color: number, a: number): void {
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(x, y + 2, 34, 9);
  g.fillStyle(Phaser.Display.Color.IntegerToColor(color).darken(38).color, a);
  g.fillEllipse(x, y + 0.6, 33, 9.4);
  g.fillStyle(color, a);
  g.fillEllipse(x, y - 1, 31, 7);
  g.fillStyle(0xffffff, 0.3 * a);
  g.fillEllipse(x - 6, y - 2.2, 11, 2);
  g.fillStyle(WOOD.pale, a);
  g.fillCircle(x - 16, y + 0.4, 1.7);
  g.fillCircle(x + 16, y + 0.4, 1.7);
}

/** What a benched slime does for you, as a small badge. */
function boostBadge(g: G, x: number, y: number, kind: SlimeKind, col: GooColorFn, on: boolean): void {
  const a = on ? 1 : 0.35;
  g.fillStyle(WOOD.dark, a);
  g.fillCircle(x, y, 6.6);
  g.fillStyle(col(KIND_COLORS[kind].body), a);
  g.fillCircle(x, y, 5.4);
  g.fillStyle(0xffffff, a);
  g.lineStyle(1.5, 0xffffff, a);
  if (kind === 'slammy') { // stronger hits: a fist-up arrow
    g.fillTriangle(x - 3.4, y, x + 3.4, y, x, y - 3.8);
    g.fillRect(x - 1.2, y - 0.4, 2.4, 3.6);
  } else if (kind === 'sticky') { // a drip
    g.fillCircle(x, y + 1, 2.4);
    g.fillTriangle(x - 2.1, y, x + 2.1, y, x, y - 4);
  } else if (kind === 'stocky') { // a shield
    g.fillRect(x - 2.8, y - 3, 5.6, 3);
    g.fillTriangle(x - 2.8, y, x + 2.8, y, x, y + 3.8);
  } else if (kind === 'sparky') { // a bolt
    g.lineBetween(x + 1.4, y - 3.6, x - 1.6, y + 0.4);
    g.lineBetween(x - 1.6, y + 0.4, x + 1.6, y - 0.4);
    g.lineBetween(x + 1.6, y - 0.4, x - 1.2, y + 3.6);
  } else { // three cuts
    for (let i = -1; i <= 1; i++) g.lineBetween(x + i * 2.3 + 1, y - 3, x + i * 2.3 - 1, y + 3);
  }
}

/** The garden bench: backrest slats, two arms, legs. */
function drawBench(g: G, first: Rect, last: Rect, t: number): void {
  const x = first.x - 5;
  const w = last.right - first.x + 10;
  g.fillStyle(0x000000, 0.28);
  g.fillEllipse(x + w / 2, first.bottom + 9, w * 0.96, 7);
  for (const lx of [x + 4, x + w - 9]) {
    g.fillStyle(WOOD.dark, 1);
    g.fillRoundedRect(lx - 1, first.y - 5, 7, H + 15, 2.4);
    g.fillStyle(WOOD.body, 1);
    g.fillRoundedRect(lx, first.y - 4, 5, H + 13, 2);
  }
  for (let i = 0; i < 3; i++) {
    const y = first.y - 2 + i * 9;
    g.fillStyle(WOOD.dark, 1);
    g.fillRoundedRect(x - 1, y - 1, w + 2, 8.6, 3);
    g.fillStyle(i ? WOOD.body : WOOD.lit, 1);
    g.fillRoundedRect(x, y, w, 6.6, 2.6);
    g.lineStyle(0.7, WOOD.edge, 0.7);
    g.lineBetween(x + 8, y + 3.4, x + w - 12, y + 3.8);
  }
  // A heart cut in the top slat.
  drawHeart(g, WOOD.dark, x + w / 2, first.y + 1.2, 2.8, 1);
  // The seat.
  g.fillStyle(WOOD.dark, 1);
  g.fillRoundedRect(x - 4, first.bottom - 6, w + 8, 9, 3.4);
  g.fillStyle(WOOD.lit, 1);
  g.fillRoundedRect(x - 3, first.bottom - 5, w + 6, 5, 2.6);
  g.fillStyle(WOOD.edge, 1);
  g.fillRect(x - 2, first.bottom + 0.4, w + 4, 1.8);
  mossTuft(g, x + 1, first.bottom + 9, 3.4);
  flower(g, x + w - 1, first.bottom + 7 + Math.sin(t * 1.6) * 0.5, 2, 0xfff3f8);
}

/** The nursery: a little house with a round window, a lamp in the gable and a warm straw nest. */
function drawNursery(g: G, r: Rect, s: ShelfSlot, hover: boolean, t: number): void {
  const x = r.x - 4;
  const w = r.width + 8;
  const cx = r.centerX;
  planks(g, x, r.y - 1, w, r.height + 7);
  hollow(g, r, !!s.kind, hover, t);
  // Straw.
  g.fillStyle(GOO.strawDark, 1);
  g.fillEllipse(cx, r.bottom - 5, 37, 10);
  g.fillStyle(GOO.straw, 1);
  g.fillEllipse(cx, r.bottom - 6.4, 34, 7.4);
  g.lineStyle(1, GOO.strawDark, 0.9);
  for (let i = 0; i < 9; i++) g.lineBetween(cx - 16 + i * 4, r.bottom - 4, cx - 18 + i * 4.6, r.bottom - 9.4 + (i % 3));
}

/** The nursery's roof goes on last, over its slime. */
function drawRoof(g: G, r: Rect, s: ShelfSlot, t: number): void {
  const cx = r.centerX;
  const y = r.y + 1;
  const poly = (pts: number[][]): Phaser.Math.Vector2[] => pts.map(([px, py]) => new Phaser.Math.Vector2(cx + px, y + py));
  g.fillStyle(0x5a1f1c, 1);
  g.fillPoints(poly([[-32, 3], [-20, -13], [20, -13], [32, 3]]), true);
  g.fillStyle(0xb8483c, 1);
  g.fillPoints(poly([[-29, 1], [-18.6, -11.4], [18.6, -11.4], [29, 1]]), true);
  g.fillStyle(0xe0705c, 1);
  for (let i = 0; i < 6; i++) g.fillEllipse(cx - 21 + i * 8.4, y - 0.4, 8, 4.4);
  g.fillStyle(0xcc5a4a, 1);
  for (let i = 0; i < 5; i++) g.fillEllipse(cx - 15 + i * 7.6, y - 5.4, 7.6, 4);
  drawHeart(g, 0xffe2c0, cx, y - 6.4, 4.2, 1);
  mossTuft(g, cx - 21, y - 9, 3);
  if (!s.kind) return;
  // Growing: a sprout of stars out of the chimney; the rail along the foot is how far along it is.
  const k = (t * 0.6) % 1;
  drawHeart(g, s.mut ? MUT_COLOR[s.mut] : 0xffb8d0, cx + 14 + Math.sin(t * 3) * 2, y - 12 - k * 5, 2.6, 1 - k);
}

function rail(g: G, r: Rect, y: number, k: number, color: number): void {
  g.fillStyle(WOOD.dark, 1);
  g.fillRoundedRect(r.x + 4, y - 0.8, r.width - 8, 4.6, 2.2);
  if (k <= 0.02) return;
  g.fillStyle(color, 1);
  g.fillRoundedRect(r.x + 5, y, (r.width - 10) * Math.min(1, k), 3, 1.4);
}

function slotState(g: G, r: Rect, s: ShelfSlot, t: number): void {
  const x = r.right - 7;
  const y = r.y + 7;
  if (s.state === 'tired') {
    // Fast asleep under a dial that fills as it wakes.
    g.fillStyle(WOOD.hollow, 0.5);
    g.fillRoundedRect(r.x + 1, r.y + 1, r.width - 2, r.height - 2, 8);
    g.lineStyle(3, WOOD.dark, 0.9);
    g.strokeCircle(r.centerX, r.centerY, 11.5);
    g.lineStyle(3, LAMP, 1);
    g.beginPath();
    g.arc(r.centerX, r.centerY, 11.5, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - s.tired));
    g.strokePath();
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.5 + i * 0.5) % 1;
      const zx = r.right - 13 + k * 5;
      const zy = r.y + 12 - k * 9;
      const q = 2 + k * 2;
      g.lineStyle(1.3, 0xfff3d8, 1 - k);
      g.lineBetween(zx, zy, zx + q, zy);
      g.lineBetween(zx + q, zy, zx, zy + q);
      g.lineBetween(zx, zy + q, zx + q, zy + q);
    }
  } else if (s.state === 'out') {
    g.fillStyle(LAMP, 1);
    g.fillTriangle(x - 4, y + 2, x + 4, y + 2, x, y - 4);
  } else if (s.state === 'shield') {
    g.fillStyle(LAMP, 1);
    g.fillRect(x - 3.6, y - 4, 7.2, 4);
    g.fillTriangle(x - 3.6, y, x + 3.6, y, x, y + 5);
  } else if (s.state === 'ride') {
    g.lineStyle(1.8, LAMP, 1);
    for (let i = 0; i < 3; i++) g.lineBetween(r.x + 4, r.bottom - 8 - i * 4, r.x + 12 - i * 2, r.bottom - 8 - i * 4);
  }
}

export interface ShelfDrag { index: number; x: number; y: number; hover: number }

export function drawShelf(g: G, col: GooColorFn, rects: Rect[], slots: ShelfSlot[], barBottom: number, t: number, drag: ShelfDrag | null): void {
  const of = (z: ShelfZone): number[] => slots.map((_, i) => i).filter((i) => slots[i].zone === z);
  const queue = of('queue');
  const bench = of('bench');
  const nursery = of('nursery')[0];
  const first = rects[queue[0]];
  const last = rects[queue[queue.length - 1]];
  const x = first.x - 9;
  const w = last.right - first.x + 18;

  // Hung from the health bar on two ropes.
  for (const rx of [x + 12, x + w - 12]) {
    g.lineStyle(2.6, WOOD.dark, 0.9);
    g.lineBetween(rx, barBottom, rx, first.y);
    g.lineStyle(1.4, WOOD.rope, 1);
    g.lineBetween(rx, barBottom, rx, first.y);
  }
  planks(g, x, first.y - 5, w, H + 13);
  if (nursery !== undefined) drawNursery(g, rects[nursery], slots[nursery], drag?.hover === nursery && drag.index !== nursery, t);
  if (bench.length) drawBench(g, rects[bench[0]], rects[bench[bench.length - 1]], t);

  const nextUp = queue.find((i) => slots[i].kind && slots[i].state === 'ready');
  slots.forEach((s, i) => {
    const r = rects[i];
    const lifted = drag?.index === i;
    const hover = !!drag && drag.hover === i && !lifted;
    if (s.zone === 'queue') {
      hollow(g, r, i === nextUp, hover, t);
      cushion(g, r.centerX, r.bottom - 6, s.kind ? col(KIND_COLORS[s.kind].dark) : WOOD.edge, s.kind ? 1 : 0.6);
    } else if (s.zone === 'bench' && hover) {
      g.lineStyle(2.2, GOO.treat, 1);
      g.strokeRoundedRect(r.x, r.y, r.width, r.height, 9);
    }
    if (!s.kind || lifted) return;
    const ready = s.state === 'ready';
    const look: SlimeLook = {
      kind: s.kind, mut: s.mut, evo: s.evo, bare: true, size: 0.78 + (s.zone === 'nursery' ? 0.1 * s.power : 0),
      squash: ready ? Math.sin(t * (i === nextUp ? 5 : 2.2) + i) * 0.08 : 0.24, look: Math.PI / 2,
      alpha: ready ? 1 : s.state === 'tired' ? 0.75 : 0.28, seed: i * 2.1,
    };
    drawSlime(g, col, r.centerX, r.centerY + (s.zone === 'bench' ? 4 : 3), look, t);
    slotState(g, r, s, t);
    if (s.zone === 'bench') boostBadge(g, r.right - 5, r.bottom - 1, s.kind, col, ready);
    if (s.mut && s.zone !== 'nursery') rail(g, r, r.bottom + (s.zone === 'bench' ? 5 : 1), s.mutLeft, MUT_COLOR[s.mut]);
    if (s.zone !== 'nursery' && s.power > 0.05) {
      // Nursery-grown: leaves on its corner, one for every third of the way.
      for (let j = 0; j < Math.ceil(s.power * 3); j++) {
        g.fillStyle(MOSS.dark, 1);
        g.fillEllipse(r.x + 6 + j * 5, r.y + 6, 6, 8);
        g.fillStyle(MOSS.lit, 1);
        g.fillEllipse(r.x + 6 + j * 5, r.y + 6, 4, 6);
      }
    }
  });
  if (nursery !== undefined) {
    const s = slots[nursery];
    const r = rects[nursery];
    if (s.kind) {
      if (s.mut && !s.evo) rail(g, r, r.bottom - 2.6, s.brew, MUT_COLOR[s.mut]);
      rail(g, r, r.bottom + 1.8, s.power, MOSS.lit);
    }
    drawRoof(g, r, s, t);
  }

  // The trimmings, over the wood.
  lights(g, x + 14, x + w - 14, first.y - 4, t);
  mossTuft(g, x + 5, first.y - 4, 4.6);
  mossTuft(g, x + w - 5, first.y - 4, 4.6);
  flower(g, x + 9, first.y - 6, 2.2, 0xffb8d0);
  flower(g, x + w - 1, first.y - 5, 2, 0xfff3f8);
  vine(g, x + 1, first.y + H + 2, 17, t, -1);
  vine(g, x + w - 1, first.y + H + 2, 13, t + 2, 1);

  if (drag && slots[drag.index]?.kind) {
    const s = slots[drag.index];
    drawSlime(g, col, drag.x, drag.y, { kind: s.kind!, mut: s.mut, evo: s.evo, bare: true, size: 1, squash: -0.15 + Math.sin(t * 9) * 0.06, look: Math.PI / 2, alpha: 1, seed: 1 }, t);
  }
}

/** The queue as pips under a Slime user's own world health bar (the npc's). */
export function drawPips(g: G, col: GooColorFn, x: number, y: number, slots: ShelfSlot[]): void {
  const mine = slots.filter((s) => s.zone === 'queue' && s.kind);
  mine.forEach((s, i) => {
    const px = x + (i - (mine.length - 1) / 2) * 11;
    g.fillStyle(0x111111, 0.85);
    g.fillCircle(px, y, 4.4);
    g.fillStyle(col(KIND_COLORS[s.kind!].body), s.state === 'ready' ? 1 : 0.3);
    g.fillCircle(px, y, 3.2);
    if (!s.mut) return;
    g.lineStyle(s.evo ? 2.4 : 1.4, MUT_COLOR[s.mut], 1);
    g.strokeCircle(px, y, 5);
  });
}
