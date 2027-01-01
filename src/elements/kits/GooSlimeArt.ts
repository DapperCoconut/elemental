import Phaser from 'phaser';
import { TAU, mixRgb, shadeDark, shadeLight } from './ElementVisuals';
import { GOO, GooColorFn, KIND_COLORS, MUT_COLOR, SlimeKind, SlimeMut, drawHeart } from './GooVisuals';

/**
 * Slime (id `goo`): the slimes themselves. Five kinds, told apart by what they carry (Slammy's mallet,
 * Sticky's honey drips, Stocky's cube, Sparky's bolts, Shreddy's saw), and four mutations, told apart by the
 * whole body: it takes the mutation's colour, wears its accessories and stands in its ring on the floor.
 * An evolved mutation (the Nursery) doubles the accessories and adds a turning star-burst and a crown.
 */

type G = Phaser.GameObjects.Graphics;

export interface SlimeLook {
  kind: SlimeKind;
  mut: SlimeMut | null;
  /** The mutation has been evolved in the Nursery. */
  evo?: boolean;
  /** Scale on a ~16px-radius slime. */
  size: number;
  /** 0 = round … 1 = squashed flat (landing / slamming); negative stretches it up (hopping). */
  squash: number;
  /** Where its eyes look. */
  look: number;
  /** Slammy's hammer: 0 rest … 1 raised overhead. */
  raise?: number;
  /** Stocky puffed into a big cube: 0…1. */
  puff?: number;
  /** Shreddy's saw at full tilt. */
  sawing?: boolean;
  /** Leave out the floor ring and star-burst (the shelf, where slots are close together). */
  bare?: boolean;
  alpha: number;
  seed: number;
}

/** A slime's three body colours: its own, or four fifths of the way to its mutation's. */
export function slimeSkin(kind: SlimeKind, mut: SlimeMut | null): { body: number; lit: number; dark: number } {
  const k = KIND_COLORS[kind];
  if (!mut) return k;
  const body = mixRgb(k.body, MUT_COLOR[mut], 0.8);
  return { body, lit: shadeLight(body, 0.55), dark: shadeDark(MUT_COLOR[mut], mut === 'frosty' ? 0.5 : 0.55) };
}

/** One of the caretaker's slimes, ready to draw anywhere (the field, the shelf, the rain). */
export function drawSlime(g: G, col: GooColorFn, x: number, y: number, s: SlimeLook, t: number): void {
  const a = s.alpha;
  if (a <= 0.01) return;
  // A mutated body keeps its true colour through a skin or focus: the colour is the message.
  const paint: GooColorFn = s.mut ? (c) => c : col;
  const k = slimeSkin(s.kind, s.mut);
  const own = KIND_COLORS[s.kind];
  const sz = s.size;
  if (s.mut === 'furious') x += Math.sin(t * 46 + s.seed) * 0.9 * sz;
  const sq = Phaser.Math.Clamp(s.squash, -0.6, 0.8);
  const w = 16 * sz * (1 + sq * 0.45);
  const h = 15 * sz * (1 - sq * 0.4);
  const wob = Math.sin(t * 6 + s.seed) * 0.6 * sz;

  if (s.mut && !s.bare) drawMutGround(g, x, y + 11 * sz, sz, s.mut, !!s.evo, a, t + s.seed);
  g.fillStyle(0x000000, 0.22 * a);
  g.fillEllipse(x, y + 12 * sz, w * 1.8, 5 * sz);
  if (s.mut) drawMutBehind(g, x, y, sz, s, t);

  if (s.kind === 'stocky') {
    const puff = s.puff ?? 0;
    const side = (22 + puff * 30) * sz * (1 + sq * 0.2);
    const top = y + 11 * sz - side;
    g.fillStyle(paint(k.dark), 0.95 * a);
    g.fillRoundedRect(x - side / 2 - 1.4, top - 1.4, side + 2.8, side + 2.8, 5 * sz);
    g.fillStyle(paint(k.body), 0.94 * a);
    g.fillRoundedRect(x - side / 2, top, side, side, 4.5 * sz);
    g.fillStyle(paint(k.lit), 0.6 * a);
    g.fillRoundedRect(x - side / 2 + 2, top + 2, side - 4, side * 0.22, 3 * sz);
    g.lineStyle(1, paint(k.dark), 0.5 * a);
    g.strokeRoundedRect(x - side / 2 + side * 0.14, top + side * 0.14, side * 0.72, side * 0.72, 3 * sz);
    if (s.mut) {
      g.fillStyle(col(own.body), 0.9 * a);
      g.fillRect(x - side / 2 + 1, top + side * 0.83, side - 2, side * 0.12);
    }
    if (puff > 0.3) {
      g.fillStyle(GOO.white, 0.3 * a);
      g.fillCircle(x - side * 0.3, top + side * 0.3, side * 0.08);
    }
    drawFace(g, x, top + side * 0.52, sz * (1 + puff * 0.7), s, a, true, t);
  } else {
    if (s.kind === 'shreddy') drawSaw(g, col, x, y - h * 0.72, 11 * sz, t * (s.sawing ? 26 : 7) + s.seed, a);
    if (s.kind === 'sparky') drawBolts(g, col, x, y - h * 0.8, sz, t + s.seed, a);
    g.fillStyle(paint(k.dark), 0.95 * a);
    g.fillEllipse(x, y + 2 * sz, w * 2 + 2.6, h * 2 + 2.6);
    g.fillStyle(paint(k.body), 0.95 * a);
    g.beginPath();
    const pts = 14;
    for (let i = 0; i <= pts; i++) {
      const ang = (i / pts) * TAU;
      const bottom = Math.sin(ang) > 0.2;
      const r = bottom ? 1 + Math.sin(ang * 3 + t * 4 + s.seed) * 0.05 : 1;
      const px = x + Math.cos(ang) * w * r + (bottom ? 0 : wob * Math.cos(ang) * 0.3);
      const py = y + 2 * sz + Math.sin(ang) * h * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fillPath();
    if (s.mut) {
      // A mutated slime keeps a skirt of its own colour, so you can still say who it is.
      g.fillStyle(col(own.body), 0.9 * a);
      g.fillEllipse(x, y + h * 0.86 + 1 * sz, w * 1.3, h * 0.42);
    }
    g.fillStyle(paint(k.lit), 0.55 * a);
    g.fillEllipse(x - w * 0.35, y - h * 0.35, w * 0.6, h * 0.4);
    g.fillStyle(GOO.white, 0.8 * a);
    g.fillCircle(x - w * 0.45, y - h * 0.45, 1.6 * sz);
    if (s.kind === 'sticky') {
      for (let i = 0; i < 3; i++) {
        const dx = (-0.5 + i * 0.5) * w;
        const len = (3 + ((t * 0.8 + i * 0.31 + s.seed) % 1) * 6) * sz;
        g.fillStyle(col(own.body), 0.95 * a);
        g.fillRoundedRect(x + dx - 1.4 * sz, y + h * 0.7, 2.8 * sz, len, 1.4 * sz);
        g.fillCircle(x + dx, y + h * 0.7 + len, 1.9 * sz);
      }
    }
    if (s.kind === 'shreddy') {
      // A riveted steel jaw.
      g.lineStyle(1.2 * sz, col(own.dark), 0.8 * a);
      g.beginPath();
      g.arc(x, y + 1 * sz, w * 0.86, 0.5, Math.PI - 0.5);
      g.strokePath();
      g.fillStyle(col(own.lit), 0.95 * a);
      for (const dx of [-0.62, 0.62]) g.fillCircle(x + dx * w, y + h * 0.5, 1.5 * sz);
    }
    drawFace(g, x, y + 1 * sz, sz, s, a, false, t);
    if (s.kind === 'slammy') drawHammerHead(g, col, x, y - h * 0.9, sz, s.raise ?? 0, s.look, a);
  }
  if (s.mut) drawMutFront(g, x, y, sz, s, t);
}

function drawFace(g: G, x: number, y: number, sz: number, s: SlimeLook, a: number, square: boolean, t: number): void {
  const lx = Math.cos(s.look) * 1.4 * sz;
  const ly = Math.sin(s.look) * 1.1 * sz;
  const ex = 4.4 * sz;
  const mad = s.mut === 'furious' || s.kind === 'shreddy';
  const blink = Math.sin(t * 1.3 + s.seed * 5) > 0.985;
  for (const side of [-1, 1]) {
    if (blink && !mad) {
      g.lineStyle(1.4 * sz, GOO.eye, a);
      g.lineBetween(x + side * ex - 2.4 * sz, y - 2 * sz, x + side * ex + 2.4 * sz, y - 2 * sz);
      continue;
    }
    g.fillStyle(s.mut === 'furious' ? 0xffe28a : GOO.white, 0.97 * a);
    g.fillCircle(x + side * ex, y - 2 * sz, 2.9 * sz);
    g.fillStyle(GOO.eye, a);
    g.fillCircle(x + side * ex + lx, y - 2 * sz + ly, 1.6 * sz);
    g.fillStyle(GOO.white, 0.9 * a);
    g.fillCircle(x + side * ex + lx - 0.6 * sz, y - 2.6 * sz + ly, 0.55 * sz);
  }
  if (mad) {
    g.lineStyle(1.8 * sz, s.mut === 'furious' ? GOO.furiousDark : GOO.shreddyDark, a);
    g.lineBetween(x - ex - 3 * sz, y - 6.8 * sz, x - ex + 2.7 * sz, y - 4.4 * sz);
    g.lineBetween(x + ex + 3 * sz, y - 6.8 * sz, x + ex - 2.7 * sz, y - 4.4 * sz);
  }
  if (s.mut === 'furious') {
    // A gritted mouthful of teeth.
    g.fillStyle(GOO.furiousDark, a);
    g.fillRoundedRect(x - 4 * sz, y + 1.8 * sz, 8 * sz, 3.8 * sz, 1.2 * sz);
    g.fillStyle(GOO.white, a);
    for (let i = 0; i < 4; i++) g.fillRect(x - 3.4 * sz + i * 1.8 * sz, y + 2.4 * sz, 1.3 * sz, 2.6 * sz);
    return;
  }
  if (s.mut === 'friendly' || !s.mut) {
    g.fillStyle(GOO.friendly, (s.mut ? 0.95 : 0.35) * a);
    g.fillEllipse(x - 7.4 * sz, y + 1.6 * sz, 3.6 * sz, 2.2 * sz);
    g.fillEllipse(x + 7.4 * sz, y + 1.6 * sz, 3.6 * sz, 2.2 * sz);
  }
  g.lineStyle(1.2 * sz, GOO.eye, 0.85 * a);
  g.beginPath();
  g.arc(x, y + 1.6 * sz, (square ? 2.4 : 2.8) * sz, 0.35, Math.PI - 0.35);
  g.strokePath();
}

/** Slammy's hammer head: a steel mallet on a stubby handle growing out of the crown. */
function drawHammerHead(g: G, col: GooColorFn, x: number, y: number, sz: number, raise: number, look: number, a: number): void {
  const swing = -0.2 + raise * 1.3;
  const dir = Math.cos(look) >= 0 ? 1 : -1;
  const hx = x + Math.sin(swing) * 6 * sz * dir;
  const hy = y - 4 * sz - raise * 6 * sz;
  g.lineStyle(3 * sz, col(GOO.handle), a);
  g.lineBetween(x, y + 2 * sz, hx, hy);
  g.fillStyle(col(GOO.hammer), a);
  g.fillRoundedRect(hx - 8 * sz, hy - 5 * sz, 16 * sz, 9 * sz, 2 * sz);
  g.fillStyle(col(GOO.hammerLit), a);
  g.fillRect(hx - 7 * sz, hy - 4 * sz, 14 * sz, 2.2 * sz);
  g.fillStyle(col(GOO.slammyDark), a);
  g.fillRect(hx - 8 * sz, hy - 5 * sz, 2.4 * sz, 9 * sz);
  g.fillRect(hx + 5.6 * sz, hy - 5 * sz, 2.4 * sz, 9 * sz);
}

/** Shreddy's circular saw: toothed steel with a red hub. */
export function drawSaw(g: G, col: GooColorFn, x: number, y: number, r: number, spin: number, a: number): void {
  const n = 10;
  g.fillStyle(col(GOO.shreddyDark), a);
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const p = spin + (i * TAU) / n;
    g.lineTo(x + Math.cos(p) * r * 1.12, y + Math.sin(p) * r * 1.12);
    g.lineTo(x + Math.cos(p + 0.42) * r * 0.78, y + Math.sin(p + 0.42) * r * 0.78);
  }
  g.closePath();
  g.fillPath();
  g.fillStyle(col(GOO.shreddyLit), a);
  g.fillCircle(x, y, r * 0.74);
  g.fillStyle(col(GOO.shreddy), a);
  g.fillCircle(x, y, r * 0.52);
  g.lineStyle(1, col(GOO.white), 0.7 * a);
  g.beginPath();
  g.arc(x, y, r * 0.64, spin, spin + 1.2);
  g.strokePath();
  g.fillStyle(col(GOO.saw), a);
  g.fillCircle(x, y, r * 0.24);
}

/** A little zig-zag bolt from a to b. */
export function drawBolt(g: G, color: number, x0: number, y0: number, x1: number, y1: number, wide: number, a: number, seed: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const n = Math.max(3, Math.round(len / 18));
  const nx = -(y1 - y0) / len;
  const ny = (x1 - x0) / len;
  g.lineStyle(wide, color, a);
  g.beginPath();
  g.moveTo(x0, y0);
  for (let i = 1; i < n; i++) {
    const j = Math.sin(seed * 13.7 + i * 7.1) * Math.min(9, len * 0.2);
    g.lineTo(x0 + ((x1 - x0) * i) / n + nx * j, y0 + ((y1 - y0) * i) / n + ny * j);
  }
  g.lineTo(x1, y1);
  g.strokePath();
}

/** Sparky's two bolt antennae, and the static jumping between them. */
function drawBolts(g: G, col: GooColorFn, x: number, y: number, sz: number, t: number, a: number): void {
  for (const d of [-1, 1]) {
    g.fillStyle(col(GOO.sparkyDark), a);
    g.fillPoints([[2, 4], [9, -6], [6.4, -6], [12, -15], [3, -4.4], [5.4, -4.4], [-1, 3]].map(([px, py]) => new Phaser.Math.Vector2(x + d * px * sz * 1.08, y + py * sz * 1.06)), true);
    g.fillStyle(col(GOO.bolt), a);
    g.fillPoints([[2.4, 3], [8, -6.4], [5.6, -6.4], [10.6, -13], [3.4, -4.9], [5.8, -4.9], [0, 2.4]].map(([px, py]) => new Phaser.Math.Vector2(x + d * px * sz, y + py * sz)), true);
  }
  if (Math.sin(t * 17) > 0.2) drawBolt(g, col(GOO.white), x - 10 * sz, y - 13 * sz, x + 10 * sz, y - 13 * sz, 1.1 * sz, 0.85 * a, Math.floor(t * 20));
}

// ── Mutations ───────────────────────────────────────────────────────────────

/** The floor under a mutated slime: rime, a scorch, a ring of hearts, cracked ground. */
function drawMutGround(g: G, x: number, y: number, sz: number, m: SlimeMut, evo: boolean, a: number, t: number): void {
  const c = MUT_COLOR[m];
  const r = (evo ? 30 : 23) * sz;
  g.fillStyle(c, (0.2 + 0.05 * Math.sin(t * 5)) * a);
  g.fillEllipse(x, y, r * 2.3, r * 0.95);
  g.lineStyle(1.6, c, 0.85 * a);
  g.strokeEllipse(x, y, r * 2, r * 0.8);
  if (evo) {
    // Rays turning in the floor ring: this one has been through the Nursery.
    g.fillStyle(c, 0.4 * a);
    for (let i = 0; i < 8; i++) {
      const p = t * 0.9 + (i * TAU) / 8;
      const px = (q: number, d: number): number => x + Math.cos(q) * d;
      const py = (q: number, d: number): number => y + Math.sin(q) * d * 0.4;
      g.fillTriangle(px(p - 0.13, r), py(p - 0.13, r), px(p + 0.13, r), py(p + 0.13, r), px(p, r * 1.42), py(p, r * 1.42));
    }
  }
  if (m === 'frosty') {
    g.lineStyle(1.2, GOO.white, 0.8 * a);
    for (let i = 0; i < 6; i++) {
      const p = (i * TAU) / 6 + 0.3;
      g.lineBetween(x + Math.cos(p) * r * 0.55, y + Math.sin(p) * r * 0.22, x + Math.cos(p) * r, y + Math.sin(p) * r * 0.4);
    }
  } else if (m === 'furious') {
    g.lineStyle(1.8, GOO.furiousDark, 0.85 * a);
    for (let i = 0; i < 5; i++) {
      const p = (i * TAU) / 5 + 0.5;
      const mx = x + Math.cos(p) * r * 0.7;
      const my = y + Math.sin(p) * r * 0.3;
      g.lineBetween(x + Math.cos(p) * r * 0.4, y + Math.sin(p) * r * 0.16, mx, my);
      g.lineBetween(mx, my, x + Math.cos(p + 0.25) * r * 1.1, y + Math.sin(p + 0.25) * r * 0.46);
    }
  }
}

const topOf = (y: number, sz: number, s: SlimeLook): number => (s.kind === 'stocky' ? y + 11 * sz - (22 + (s.puff ?? 0) * 30) * sz : y - 13 * sz);
const halfOf = (sz: number, s: SlimeLook): number => (s.kind === 'stocky' ? (11 + (s.puff ?? 0) * 15) * sz : 15 * sz);

function flame(g: G, x: number, y: number, w: number, h: number, lean: number, a: number, core: number): void {
  g.fillStyle(GOO.fiery, 0.95 * a);
  g.fillTriangle(x - w, y, x + w, y, x + lean, y - h);
  g.fillCircle(x, y - h * 0.12, w * 0.95);
  g.fillStyle(core, 0.95 * a);
  g.fillTriangle(x - w * 0.55, y, x + w * 0.55, y, x + lean * 0.6, y - h * 0.58);
}

/** What stands behind the body: ice crystals, a burning mane, two little friends, horns. */
function drawMutBehind(g: G, x: number, y: number, sz: number, s: SlimeLook, t: number): void {
  const a = s.alpha;
  const top = topOf(y, sz, s);
  const half = halfOf(sz, s);
  const evo = !!s.evo;
  if (s.mut === 'frosty') {
    const n = evo ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1) - 0.5;
      const bx = x + k * half * 1.9;
      const by = top + 5 * sz + Math.abs(k) * 11 * sz;
      const len = (evo ? 19 : 14) * sz * (1 - Math.abs(k) * 0.55);
      const p = -Math.PI / 2 + k * 1.7;
      const tx = bx + Math.cos(p) * len;
      const ty = by + Math.sin(p) * len;
      const nx = -Math.sin(p) * 3.6 * sz;
      const ny = Math.cos(p) * 3.6 * sz;
      g.fillStyle(GOO.frostyDeep, 0.95 * a);
      g.fillTriangle(bx - nx, by - ny, bx + nx, by + ny, tx, ty);
      g.fillStyle(GOO.white, 0.85 * a);
      g.fillTriangle(bx - nx, by - ny, bx, by, tx, ty);
    }
  } else if (s.mut === 'fiery') {
    const n = evo ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1) - 0.5;
      const lick = Math.sin(t * 13 + i * 1.9 + s.seed);
      flame(g, x + k * half * 2, top + 6 * sz + Math.abs(k) * 13 * sz, 5 * sz, (evo ? 25 : 18) * sz * (1 - Math.abs(k) * 0.5) + lick * 3 * sz, lick * 3 * sz + k * 9 * sz, a, evo ? GOO.white : GOO.fieryLit);
    }
  } else if (s.mut === 'friendly') {
    // The bits it will split into already bob along beside it.
    const n = evo ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const d = i % 2 ? 1 : -1;
      const bx = x + d * (half + (6 + Math.floor(i / 2) * 9) * sz);
      const by = y + 8 * sz - Math.abs(Math.sin(t * 6 + i * 1.4 + s.seed)) * 6 * sz;
      const r = (5.4 - Math.floor(i / 2)) * sz;
      g.fillStyle(shadeDark(GOO.friendly, 0.45), a);
      g.fillCircle(bx, by, r + 1);
      g.fillStyle(GOO.friendly, a);
      g.fillCircle(bx, by, r);
      g.fillStyle(GOO.eye, a);
      g.fillCircle(bx - 1.7 * sz, by - 0.5 * sz, 0.9 * sz);
      g.fillCircle(bx + 1.7 * sz, by - 0.5 * sz, 0.9 * sz);
    }
  } else {
    for (const d of [-1, 1]) {
      const bx = x + d * half * 0.62;
      const by = top + 5 * sz;
      const l = (evo ? 1.55 : 1.1) * sz;
      g.fillStyle(GOO.furiousDark, a);
      g.fillTriangle(bx - 5 * sz, by + 2 * sz, bx + 5 * sz, by + 2 * sz, bx + d * 11 * l, by - 13 * l);
      g.fillStyle(0xf5dcb0, a);
      g.fillTriangle(bx - 2.6 * sz, by, bx + 3 * sz, by, bx + d * 10 * l, by - 11 * l);
    }
  }
}

/** What rides over the body: snow, lava cracks and embers, a bow and hearts, steam and a vein. */
function drawMutFront(g: G, x: number, y: number, sz: number, s: SlimeLook, t: number): void {
  const a = s.alpha;
  const top = topOf(y, sz, s);
  const half = halfOf(sz, s);
  const evo = !!s.evo;
  if (s.mut === 'frosty') {
    // A cap of snow running down in icicles, and flakes in the air.
    g.fillStyle(GOO.white, 0.92 * a);
    g.fillEllipse(x, top + 3.4 * sz, half * 1.35, 5 * sz);
    for (let i = -2; i <= 2; i++) g.fillTriangle(x + i * half * 0.28 - 2 * sz, top + 4 * sz, x + i * half * 0.28 + 2 * sz, top + 4 * sz, x + i * half * 0.28, top + (i % 2 ? 8 : 10) * sz);
    for (let i = 0; i < (evo ? 5 : 3); i++) {
      const k = (t * 0.45 + i / 3 + s.seed) % 1;
      const fx = x + Math.sin(i * 2.4 + t) * (half + 6 * sz);
      const fy = top - 8 * sz + k * 32 * sz;
      g.lineStyle(1.1 * sz, GOO.white, 0.95 * a * (1 - k));
      for (let q = 0; q < 3; q++) {
        const p = (q * Math.PI) / 3 + t;
        g.lineBetween(fx - Math.cos(p) * 2.8 * sz, fy - Math.sin(p) * 2.8 * sz, fx + Math.cos(p) * 2.8 * sz, fy + Math.sin(p) * 2.8 * sz);
      }
    }
  } else if (s.mut === 'fiery') {
    g.lineStyle(1.7 * sz, GOO.fieryLit, (0.75 + 0.25 * Math.sin(t * 9)) * a);
    g.lineBetween(x - half * 0.8, y + 4 * sz, x - half * 0.5, y + 7 * sz);
    g.lineBetween(x - half * 0.5, y + 7 * sz, x - half * 0.36, y + 11 * sz);
    g.lineBetween(x + half * 0.82, y + 3 * sz, x + half * 0.56, y + 7 * sz);
    g.lineBetween(x + half * 0.56, y + 7 * sz, x + half * 0.62, y + 10 * sz);
    for (let i = 0; i < (evo ? 6 : 3); i++) {
      const k = (t * 1.1 + i * 0.31 + s.seed) % 1;
      g.fillStyle(i % 2 ? GOO.fieryLit : GOO.fiery, a * (1 - k));
      g.fillCircle(x + Math.sin(i * 2.2 + t * 2) * half, top - k * 24 * sz, 1.7 * sz * (1 - k * 0.5));
    }
  } else if (s.mut === 'friendly') {
    const bx = x + half * 0.6;
    const by = top + 3 * sz;
    const bow = shadeDark(GOO.friendly, 0.3);
    g.fillStyle(bow, a);
    g.fillTriangle(bx, by, bx - 7 * sz, by - 4.5 * sz, bx - 7 * sz, by + 4.5 * sz);
    g.fillTriangle(bx, by, bx + 7 * sz, by - 4.5 * sz, bx + 7 * sz, by + 4.5 * sz);
    g.fillStyle(GOO.friendlyLit, a);
    g.fillCircle(bx, by, 2.4 * sz);
    for (let i = 0; i < (evo ? 4 : 2); i++) {
      const k = (t * 0.7 + i / (evo ? 4 : 2) + s.seed) % 1;
      drawHeart(g, i % 2 ? 0xff5fa8 : GOO.friendly, x + Math.sin(i * 2.6 + t * 1.5) * half * 1.1, top - k * 18 * sz, 4 * sz, a * (1 - k * 0.8));
    }
  } else {
    for (let i = 0; i < (evo ? 4 : 2); i++) {
      const k = (t * 1.7 + i * 0.5 + s.seed) % 1;
      const d = i % 2 ? 1 : -1;
      g.fillStyle(GOO.white, 0.7 * a * (1 - k));
      g.fillCircle(x + d * (half + k * 9 * sz), top + 6 * sz - k * 13 * sz, (2.2 + k * 3.2) * sz);
    }
    // The throbbing vein.
    const vx = x + half * 0.56;
    const vy = top + 4 * sz;
    const v = (2.6 + Math.sin(t * 10) * 0.7) * sz;
    g.lineStyle(1.5 * sz, GOO.furiousDark, a);
    g.lineBetween(vx - v, vy - v * 0.3, vx - v * 0.3, vy - v);
    g.lineBetween(vx + v, vy - v * 0.3, vx + v * 0.3, vy - v);
    g.lineBetween(vx - v, vy + v * 0.3, vx - v * 0.3, vy + v);
    g.lineBetween(vx + v, vy + v * 0.3, vx + v * 0.3, vy + v);
  }
  if (evo) {
    const cy = top - (s.kind === 'slammy' ? 13 : 5) * sz;
    g.fillStyle(0xffd84a, a);
    g.fillRect(x - 6 * sz, cy, 12 * sz, 3 * sz);
    for (let i = -1; i <= 1; i++) g.fillTriangle(x + i * 4.6 * sz - 2 * sz, cy, x + i * 4.6 * sz + 2 * sz, cy, x + i * 4.6 * sz, cy - 5.4 * sz);
    g.fillStyle(MUT_COLOR[s.mut!], a);
    g.fillCircle(x, cy + 1.4 * sz, 1.3 * sz);
  }
}

/** A slime mutating (or evolving): its colour thrown outward in two rings and a star of rays. */
export function drawMutBurst(g: G, x: number, y: number, k: number, color: number, big: boolean): void {
  const a = 1 - k;
  const r = (big ? 78 : 50) * (0.25 + 0.75 * k);
  g.fillStyle(color, 0.3 * a);
  g.fillCircle(x, y, r * 0.8);
  g.lineStyle(5 * a, color, a);
  g.strokeCircle(x, y, r);
  g.lineStyle(2 * a, GOO.white, a);
  g.strokeCircle(x, y, r * 0.72);
  const n = big ? 14 : 9;
  g.lineStyle(3 * a, color, a);
  for (let i = 0; i < n; i++) {
    const p = (i * TAU) / n + 0.2;
    g.lineBetween(x + Math.cos(p) * r * 0.9, y + Math.sin(p) * r * 0.9, x + Math.cos(p) * r * 1.3, y + Math.sin(p) * r * 1.3);
  }
}
