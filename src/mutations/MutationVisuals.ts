import Phaser from 'phaser';
import { getBranch, MutationBranch } from '../data/MutationTree';
import { darken, lighten, mix } from '../ui/Theme';

/**
 * Art for the mutation tree. Pure painters over a `Graphics`: `MutationKit` owns the layers, clears them every
 * frame and calls what the live bodies need.
 */

type G = Phaser.GameObjects.Graphics;
type Pt = [number, number];
const TAU = Math.PI * 2;

function poly(g: G, pts: Pt[], fill: number, alpha = 1): void {
  g.fillStyle(fill, alpha);
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillPath();
}
function path(g: G, pts: Pt[], w: number, color: number, alpha = 1): void {
  g.lineStyle(w, color, alpha);
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokePath();
}
const at = (x: number, y: number, a: number, r: number): Pt => [x + Math.cos(a) * r, y + Math.sin(a) * r];
/** A tapering spike growing out of (x, y) along `a`. */
function spike(g: G, x: number, y: number, a: number, len: number, w: number, color: number, tip: number): void {
  const [tx, ty] = at(x, y, a, len);
  poly(g, [at(x, y, a + Math.PI / 2, w), [tx, ty], at(x, y, a - Math.PI / 2, w)], color);
  const [mx, my] = at(x, y, a, len * 0.55);
  poly(g, [at(mx, my, a + Math.PI / 2, w * 0.45), [tx, ty], at(mx, my, a - Math.PI / 2, w * 0.45)], tip);
}

// ── What a mutated body wears ─────────────────────────────────────────────

/** Growths of one branch on a body at (x, y); `n` is how many of its nodes the body has. */
export function paintGrowth(back: G, top: G, branch: MutationBranch, n: number, x: number, y: number, s: number, t: number): void {
  const c = getBranch(branch).color;
  const big = Math.min(1, 0.45 + n * 0.09) * s;
  switch (branch) {
    case 'brawn': // Horns, curling up off the brow.
      for (const d of [-1, 1]) {
        const bx = x + d * 11 * s, by = y - 15 * s;
        spike(top, bx, by, -Math.PI / 2 + d * 0.75, 13 * big, 4.2 * big, darken(c, 0.35), lighten(c, 0.35));
        spike(top, bx + d * 7 * big, by - 8 * big, -Math.PI / 2 - d * 0.1, 10 * big, 2.8 * big, c, lighten(c, 0.6));
      }
      break;
    case 'swift': // Three wisps streaming round the body.
      for (let i = 0; i < 3; i++) {
        const a = t * 0.004 + i * TAU / 3;
        const pts: Pt[] = [];
        for (let k = 0; k < 7; k++) pts.push([x + Math.cos(a - k * 0.16) * (25 + k * 0.7) * s, y + Math.sin(a - k * 0.16) * (15 + k * 0.4) * s]);
        const layer = Math.sin(a) > 0 ? top : back;
        path(layer, pts, 3 * big, c, 0.55);
        path(layer, pts.slice(0, 4), 1.4 * big, 0xffffff, 0.8);
      }
      break;
    case 'mind': { // A lidded third eye, with motes above it.
      const ex = x, ey = y - 20 * s, open = Math.sin(t * 0.0013) > -0.92 ? 1 : 0.15;
      top.fillStyle(darken(c, 0.5), 1); top.fillEllipse(ex, ey, 15 * big, 11 * big * open + 2);
      top.fillStyle(0xfff6ff, 1); top.fillEllipse(ex, ey, 12 * big, 8 * big * open + 1);
      if (open === 1) { top.fillStyle(c, 1); top.fillCircle(ex, ey, 3.2 * big); top.fillStyle(0x140a24, 1); top.fillCircle(ex, ey, 1.6 * big); }
      for (let i = 0; i < 3; i++) {
        const a = t * 0.002 + i * 2.1;
        top.fillStyle(lighten(c, 0.4), 0.8);
        top.fillCircle(x + Math.cos(a) * 18 * s, y - 27 * s + Math.sin(a * 1.7) * 4, 1.8 * big);
      }
      break;
    }
    case 'blight': // Weeping blisters and spores coming off them.
      for (let i = 0; i < 4; i++) {
        const a = 0.5 + i * 1.62, [bx, by] = at(x, y, a, 17 * s), r = (3.4 + Math.sin(t * 0.004 + i * 2) * 0.9) * big * 1.4;
        top.fillStyle(darken(c, 0.55), 1); top.fillCircle(bx, by, r + 1.3);
        top.fillStyle(c, 1); top.fillCircle(bx, by, r);
        top.fillStyle(0xffffe0, 0.9); top.fillCircle(bx - r * 0.3, by - r * 0.35, r * 0.32);
        const up = (t * 0.02 + i * 9) % 30;
        top.fillStyle(c, 0.6 * (1 - up / 30)); top.fillCircle(bx + Math.sin(up * 0.4 + i) * 4, by - up, 1.6);
      }
      break;
    case 'vital': // A vine round the shoulders, in leaf.
      for (const d of [-1, 1]) {
        const pts: Pt[] = [];
        for (let k = 0; k <= 6; k++) pts.push([x + d * (6 + k * 3) * s, y + (18 - k * 4.6) * s + Math.sin(k * 1.4 + t * 0.002) * 2]);
        path(top, pts, 2.6 * big, darken(c, 0.5));
        path(top, pts, 1.1 * big, c);
        for (let k = 1; k < 6; k += 2) {
          const [lx, ly] = pts[k], la = d > 0 ? -0.5 : Math.PI + 0.5;
          poly(top, [[lx, ly], at(lx, ly, la - 0.45, 6 * big), at(lx, ly, la, 10 * big), at(lx, ly, la + 0.45, 6 * big)], mix(c, 0x1d5a2c, k * 0.09));
        }
      }
      break;
    case 'hide': // Slabs along the back and shoulders.
      for (let i = 0; i < 5; i++) {
        const a = Math.PI + 0.42 + i * (Math.PI - 0.84) / 4, [px, py] = at(x, y, a, 19 * s), w = (i === 2 ? 8 : 6.6) * big;
        const face: Pt[] = [at(px, py, a + 1.9, w), at(px, py, a + 0.7, w * 1.15), at(px, py, a - 0.7, w * 1.15), at(px, py, a - 1.9, w)];
        poly(back, face.map(([fx, fy]) => [fx + 1, fy + 2] as Pt), darken(c, 0.62));
        poly(back, face, i % 2 ? darken(c, 0.12) : c);
        path(back, [face[1], face[2]], 1.4, lighten(c, 0.5));
      }
      break;
  }
}

export function paintApexCrown(g: G, x: number, y: number, s: number, t: number): void {
  const cy = y - 31 * s, bob = Math.sin(t * 0.004) * 1.5;
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10 + t * 0.0012;
    path(g, [at(x, y, a, 27 * s), at(x, y, a, (33 + 5 * Math.sin(t * 0.006 + i * 1.9)) * s)], 2, 0xffe08a, 0.55);
  }
  poly(g, [[x - 12, cy + bob + 5], [x - 14, cy + bob - 7], [x - 6, cy + bob - 1], [x, cy + bob - 11], [x + 6, cy + bob - 1], [x + 14, cy + bob - 7], [x + 12, cy + bob + 5]], 0xffcf4a);
  path(g, [[x - 12, cy + bob + 5], [x + 12, cy + bob + 5]], 2.4, 0xa86a10);
  g.fillStyle(0xff5a6a, 1); g.fillCircle(x, cy + bob + 1, 2);
}

/** A MEGA body: a cracked ring of its own colours grinding round it, embers lifting off, and a shadow far too big. */
export function paintMega(back: G, top: G, x: number, y: number, s: number, t: number, colors: number[]): void {
  const beat = 0.5 + 0.5 * Math.sin(t * 0.0035);
  back.fillStyle(0x000000, 0.28); back.fillEllipse(x, y + 24 * s, 78 * s, 26 * s);
  for (let k = 4; k >= 1; k--) { back.fillStyle(colors[k % colors.length], 0.05 + 0.025 * beat); back.fillCircle(x, y, (25 + k * 6 + beat * 3) * s); }
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9 + t * 0.0007, c = colors[i % colors.length], r = (39 + 2 * Math.sin(t * 0.004 + i * 2.3)) * s;
    // Slabs of the ring, each with a lit inner edge.
    poly(back, [at(x, y, a - 0.24, r), at(x, y, a - 0.2, r + 7 * s), at(x, y, a + 0.16, r + 8 * s), at(x, y, a + 0.24, r)], darken(c, 0.35), 0.95);
    path(back, [at(x, y, a - 0.24, r), at(x, y, a, r - 1.5 * s), at(x, y, a + 0.24, r)], 1.8, lighten(c, 0.55), 0.6 + 0.4 * beat);
  }
  for (let i = 0; i < 7; i++) {
    const k = ((t * 0.0006 + i * 0.37) % 1), a = i * 2.4, c = colors[i % colors.length];
    const [ex, ey] = at(x, y, a, (18 + 14 * k) * s);
    top.fillStyle(lighten(c, 0.5), (1 - k) * 0.9);
    top.fillCircle(ex + Math.sin(t * 0.005 + i) * 3, ey - k * 34 * s, (2.6 - 1.8 * k) * s);
  }
}

// ── Capstones ─────────────────────────────────────────────────────────────

/** A lane about to be charged down: chevrons running along it, filling as `k` reaches 1. */
export function paintLane(g: G, x1: number, y1: number, x2: number, y2: number, half: number, k: number, t: number, color: number): void {
  const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1), n = a + Math.PI / 2;
  const quad = (l: number): Pt[] => {
    const [ex, ey] = at(x1, y1, a, l);
    return [at(x1, y1, n, half), at(ex, ey, n, half), at(ex, ey, n, -half), at(x1, y1, n, -half)];
  };
  poly(g, quad(len), color, 0.13);
  poly(g, quad(len * k), color, 0.2);
  for (const d of [half, -half]) path(g, [at(x1, y1, n, d), at(x2, y2, n, d)], 2, lighten(color, 0.3), 0.8);
  for (let p = (t * 0.25) % 44; p < len - 12; p += 44) {
    const [cx, cy] = at(x1, y1, a, p);
    path(g, [at(cx, cy, n, half * 0.55), at(cx, cy, a, 14), at(cx, cy, n, -half * 0.55)], 4, color, 0.55);
  }
}

/** Stars wheeling over a winded body. */
export function paintWinded(g: G, x: number, y: number, t: number): void {
  for (let i = 0; i < 4; i++) {
    const a = t * 0.006 + i * TAU / 4, sx = x + Math.cos(a) * 18, sy = y - 30 + Math.sin(a) * 5;
    const pts: Pt[] = [];
    for (let k = 0; k < 10; k++) pts.push(at(sx, sy, -Math.PI / 2 + k * TAU / 10, k % 2 ? 2 : 4.6));
    poly(g, pts, 0xffe27a);
  }
}

/** A cut hanging in the air: thin and shaking until `k` is 1, then `burst` opens it. */
export function paintCut(g: G, x1: number, y1: number, x2: number, y2: number, k: number, burst: number, t: number): void {
  const a = Math.atan2(y2 - y1, x2 - x1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2, half = Math.hypot(x2 - x1, y2 - y1) / 2, n = a + Math.PI / 2;
  const w = burst > 0 ? 26 * Math.sin(Math.min(1, burst) * Math.PI) + 1 : 2 + k * 3 + Math.sin(t * 0.06) * k * 1.6;
  const alpha = burst > 0 ? 1 - burst * 0.6 : 0.45 + k * 0.5;
  const lens = (hw: number, hl: number): Pt[] => [at(mx, my, a, -hl), at(mx, my, n, hw), at(mx, my, a, hl), at(mx, my, n, -hw)];
  poly(g, lens(w * 1.9, half), 0x5ad8ff, alpha * 0.35);
  poly(g, lens(w, half), 0xbdf2ff, alpha);
  poly(g, lens(w * 0.4, half * 0.92), 0xffffff, alpha);
  if (burst > 0) for (let i = 0; i < 8; i++) {
    const [sx, sy] = at(mx, my, a, -half + (i + 0.5) * half / 4), d = i % 2 ? 1 : -1;
    path(g, [at(sx, sy, n, d * (10 + burst * 22)), at(sx, sy, n, d * (18 + burst * 40))], 2, 0xdff9ff, 1 - burst);
  }
}

export function paintWindBand(g: G, cx: number, cy: number, a: number, half: number, len: number, t: number, color: number): void {
  const n = a + Math.PI / 2;
  const [ax, ay] = at(cx, cy, a, -len), [bx, by] = at(cx, cy, a, len);
  poly(g, [at(ax, ay, n, half), at(bx, by, n, half), at(bx, by, n, -half), at(ax, ay, n, -half)], color, 0.1);
  for (const d of [half, -half]) path(g, [at(ax, ay, n, d), at(bx, by, n, d)], 1.5, color, 0.35);
  for (let i = 0; i < 22; i++) {
    const row = -half + ((i * 37) % 100) / 100 * half * 2, run = (t * (0.24 + (i % 5) * 0.03) + i * 131) % (len * 2) - len;
    const pts: Pt[] = [];
    for (let k = 0; k < 6; k++) {
      const [px, py] = at(cx, cy, a, run + k * 11);
      pts.push(at(px, py, n, row + Math.sin(k * 0.9 + t * 0.005 + i) * 4));
    }
    path(g, pts, 1.6, i % 3 ? lighten(color, 0.45) : 0xffffff, 0.5);
  }
}

/** One of the eyes on the wall. `aim` 0–1 as it takes aim; `look` is where. */
export function paintWatcher(g: G, x: number, y: number, look: number, aim: number, t: number, color: number): void {
  const lid = 0.55 + aim * 0.45;
  for (let i = 0; i < 9; i++) { // lashes of root holding it to the wall
    const a = i * TAU / 9 + Math.sin(t * 0.001 + i) * 0.1;
    path(g, [at(x, y, a, 15), at(x, y, a + 0.18, 23), at(x, y, a + 0.05, 29)], 2.6, darken(color, 0.55));
  }
  g.fillStyle(darken(color, 0.6), 1); g.fillCircle(x, y, 19);
  g.fillStyle(0xfdf4ff, 1); g.fillEllipse(x, y, 31, 31 * lid);
  for (let i = 0; i < 5; i++) path(g, [at(x, y, i * 1.3, 14), at(x, y, i * 1.3 + 0.2, 9)], 1, 0xe08aa8, 0.7);
  const [px, py] = at(x, y, look, 6);
  g.fillStyle(aim > 0 ? mix(color, 0xff3a6a, aim) : color, 1); g.fillCircle(px, py, 7.5);
  g.fillStyle(0x120818, 1); g.fillEllipse(px, py, 4.5, 9);
  g.fillStyle(0xffffff, 1); g.fillCircle(px - 2.4, py - 2.6, 1.6);
}

export function paintGaze(g: G, x: number, y: number, a: number, len: number, aim: number, fire: number, color: number): void {
  const [ex, ey] = at(x, y, a, len);
  if (fire > 0) {
    path(g, [[x, y], [ex, ey]], 22 * fire, color, 0.35);
    path(g, [[x, y], [ex, ey]], 11 * fire, lighten(color, 0.5), 0.9);
    path(g, [[x, y], [ex, ey]], 4 * fire, 0xffffff, 1);
    return;
  }
  path(g, [[x, y], [ex, ey]], 1.5 + aim * 1.5, 0xff3a6a, 0.3 + aim * 0.5);
  for (const d of [-1, 1]) path(g, [at(x, y, a + d * 0.22 * (1 - aim), 20), at(x, y, a + d * 0.22 * (1 - aim), len)], 1, 0xff3a6a, 0.25);
}

/** Lit floor, cracking as it fills; `burst` 0–1 once it goes up. */
export function paintVent(g: G, x: number, y: number, r: number, k: number, burst: number, seed: number, t: number): void {
  const c = 0xd8d23a, hot = 0xff8a2a;
  if (burst > 0) {
    g.fillStyle(hot, 0.45 * (1 - burst)); g.fillCircle(x, y, r * (0.9 + burst * 0.25));
    for (let i = 0; i < 11; i++) {
      const a = seed + i * TAU / 11, d = r * (0.2 + 0.72 * ((i * 7) % 11) / 11), h = (34 + (i % 4) * 16) * Math.sin(Math.min(1, burst * 1.15) * Math.PI);
      const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d * 0.8;
      if (h > 0) { spike(g, bx, by, -Math.PI / 2, h, 8, i % 2 ? hot : c, 0xfff3b0); }
    }
    return;
  }
  g.fillStyle(c, 0.08 + k * 0.12); g.fillCircle(x, y, r);
  g.fillStyle(hot, 0.22); g.fillCircle(x, y, r * k);
  g.lineStyle(2.5, mix(c, hot, k), 0.95); g.strokeCircle(x, y, r);
  for (let i = 0; i < 6; i++) {
    const a = seed + i * TAU / 6;
    path(g, [[x, y], at(x, y, a + 0.2, r * 0.35 * k + 4), at(x, y, a - 0.08, r * 0.65 * k + 5), at(x, y, a + 0.12, r * 0.95 * k + 5)], 2 + k * 1.5, mix(c, 0xffffff, 0.3 + 0.3 * Math.sin(t * 0.02 + i)), 0.85);
  }
}

export function paintThornRing(g: G, x: number, y: number, r: number, t: number): void {
  const wood = 0x4a3a1c, tip = 0xf0e6a0;
  g.lineStyle(700, 0x2a2a08, 0.3); g.strokeCircle(x, y, r + 350);
  for (const [off, w, c] of [[0, 9, wood], [2, 5, 0x6d5a2a]] as const) {
    const pts: Pt[] = [];
    for (let i = 0; i <= 72; i++) pts.push(at(x, y, i * TAU / 72, r + off + Math.sin(i * 1.9 + t * 0.001) * 5));
    path(g, pts, w, c);
  }
  const count = Math.max(18, Math.round(r / 7));
  for (let i = 0; i < count; i++) {
    const a = i * TAU / count + Math.sin(t * 0.0008) * 0.03, inward = i % 2 === 0;
    const [sx, sy] = at(x, y, a, r);
    spike(g, sx, sy, inward ? a + Math.PI + 0.35 : a - 0.35, inward ? 17 : 12, 3.4, wood, tip);
  }
}

/** A beating heart in roots; `tear` 0–1 while someone stands on it. */
export function paintHeartroot(g: G, x: number, y: number, tear: number, age: number, t: number): void {
  const c = 0x5fe07a, grow = Math.min(1, age / 500), beat = 1 + Math.max(0, Math.sin(t * 0.008)) * 0.14, s = grow * (1 - tear * 0.25);
  g.lineStyle(2, c, 0.45); g.strokeCircle(x, y, 34);
  if (tear > 0) { g.lineStyle(5, 0xffffff, 0.95); g.beginPath(); g.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + TAU * tear); g.strokePath(); }
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7 + 0.3;
    path(g, [at(x, y, a, 8 * s), at(x, y, a + 0.3, 17 * s), at(x, y, a + 0.12, 27 * s)], 4 * s, 0x3d2c17);
    path(g, [at(x, y, a, 8 * s), at(x, y, a + 0.3, 17 * s)], 1.6 * s, c, 0.8);
  }
  const h = 10 * beat * s, dx = tear > 0 ? Math.sin(t * 0.07) * 2 : 0;
  for (const [k, col] of [[1.25, 0x12331c], [1, c]] as const) {
    g.fillStyle(col, 1);
    g.fillCircle(x + dx - h * 0.48, y - h * 0.3, h * 0.62 * k); g.fillCircle(x + dx + h * 0.48, y - h * 0.3, h * 0.62 * k);
    poly(g, [[x + dx - h * 1.05 * k, y - h * 0.08], [x + dx + h * 1.05 * k, y - h * 0.08], [x + dx, y + h * 1.12 * k]], col);
  }
  g.fillStyle(0xe6ffe8, 0.9); g.fillEllipse(x + dx - h * 0.5, y - h * 0.5, h * 0.4, h * 0.25);
}

/** The thread of life between a root and whoever it feeds. */
export function paintThread(g: G, x1: number, y1: number, x2: number, y2: number, t: number): void {
  for (let i = 0; i < 5; i++) {
    const k = (t * 0.0007 + i / 5) % 1;
    g.fillStyle(0xaaffba, 0.75 * Math.sin(k * Math.PI));
    g.fillCircle(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k + Math.sin(k * 9 + i) * 5, 2.6);
  }
}

/** A cocoon over the body; `k` 0–1 as it nears hatching. */
export function paintCocoon(g: G, x: number, y: number, k: number, t: number): void {
  const shake = k > 0.7 ? Math.sin(t * 0.05) * 2.5 * (k - 0.6) * 2 : 0, cx = x + shake;
  g.fillStyle(0x1e3a22, 0.95); g.fillEllipse(cx, y, 50, 66);
  g.fillStyle(0x9fd8a0, 1); g.fillEllipse(cx, y, 44, 60);
  g.fillStyle(mix(0xcff5c8, 0xfff2a0, k), 0.55 + 0.35 * Math.sin(t * 0.01) * k); g.fillEllipse(cx - 4, y - 5, 26, 40);
  for (let i = 0; i < 6; i++) {
    const yy = y - 24 + i * 9.5, w = 21 * Math.sqrt(Math.max(0, 1 - ((yy - y) / 31) ** 2));
    path(g, [[cx - w, yy], [cx - w * 0.3, yy + 5], [cx + w * 0.4, yy + 4], [cx + w, yy - 2]], 2, 0xf2fff0, 0.8);
  }
  for (let i = 0; i < Math.floor(k * 5); i++) path(g, [[cx - 12 + i * 6, y - 18 + i * 8], [cx - 7 + i * 6, y - 10 + i * 8], [cx - 13 + i * 6, y - 3 + i * 8]], 2, 0xfff2a0);
  g.lineStyle(3, 0xfff2a0, 0.9); g.beginPath(); g.arc(x, y, 42, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.strokePath();
}

export function paintPlates(g: G, x: number, y: number, plates: number, exposed: boolean, t: number): void {
  const c = 0xd0a468;
  if (exposed) {
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.4; path(g, [at(x, y, a, 18), at(x, y, a + 0.2, 25), at(x, y, a, 31)], 2, 0xff6a5a, 0.6 + 0.4 * Math.sin(t * 0.02)); }
    return;
  }
  for (let i = 0; i < plates; i++) {
    const a = t * 0.0009 + i * TAU / 4, w = 0.62;
    const face: Pt[] = [at(x, y, a - w, 31), at(x, y, a - w * 0.5, 37), at(x, y, a + w * 0.5, 37), at(x, y, a + w, 31), at(x, y, a + w * 0.7, 26), at(x, y, a - w * 0.7, 26)];
    poly(g, face.map(([px, py]) => [px + 1.5, py + 2.5] as Pt), 0x3a2811, 0.8);
    poly(g, face, c);
    path(g, [face[0], face[1], face[2], face[3]], 2, 0xffe6b8);
    path(g, [at(x, y, a - 0.25, 27), at(x, y, a - 0.12, 35)], 1.5, 0x8a6232); path(g, [at(x, y, a + 0.25, 27), at(x, y, a + 0.12, 35)], 1.5, 0x8a6232);
  }
}

/** A ground wave with a gap in it. */
export function paintQuakeRing(g: G, x: number, y: number, r: number, gap: number, halfGap: number, fade: number, t: number): void {
  const n = Math.max(14, Math.round(r / 9)), span = TAU - halfGap * 2;
  g.lineStyle(10, 0x6b4a24, 0.5 * fade); g.beginPath(); g.arc(x, y, r - 5, gap + halfGap, gap + halfGap + span); g.strokePath();
  g.lineStyle(3, 0xffe0a8, 0.9 * fade); g.beginPath(); g.arc(x, y, r + 3, gap + halfGap, gap + halfGap + span); g.strokePath();
  for (let i = 0; i <= n; i++) {
    const a = gap + halfGap + span * i / n, [px, py] = at(x, y, a, r), h = 8 + ((i * 5) % 7) + Math.sin(t * 0.03 + i) * 2;
    poly(g, [[px - 6, py + 3], [px - 1, py - h], [px + 6, py + 3]], i % 2 ? 0xa87a44 : 0xd0a468, fade);
  }
  for (const d of [halfGap, -halfGap]) { const [px, py] = at(x, y, gap + d, r); g.fillStyle(0x9dffb0, 0.9 * fade); g.fillCircle(px, py, 4); }
}

/** Heat coming off a frenzied body, one tongue a stack. */
export function paintFrenzy(g: G, x: number, y: number, stacks: number, t: number): void {
  for (let i = 0; i < stacks; i++) {
    const a = -Math.PI / 2 + (i - (stacks - 1) / 2) * 0.33, len = 9 + stacks * 0.9 + Math.sin(t * 0.02 + i * 2) * 3;
    const [bx, by] = at(x, y, a, 23);
    spike(g, bx, by, a, len, 4, 0xff5a2a, 0xffe07a);
  }
}
