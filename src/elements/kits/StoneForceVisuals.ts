import Phaser from 'phaser';
import { STONE, StoneColorFn, glowGlyph, GLYPH_COUNT } from './StoneVisuals';

/**
 * Stone Force — the art for Stone's side-on kit: lobbed rocks, dragged slabs, the statue,
 * Earth-rend's geyser, the Catacombs' stalactites, and the dust and quakes of things landing.
 * The shaman himself is still `StoneAvatar` (StoneVisuals.ts).
 */

type G = Phaser.GameObjects.Graphics;

const WATER = {
  deep: 0x2f7fb8,
  mid: 0x5fb6e8,
  lit: 0xbfe6ff,
  foam: 0xf2fbff,
};

function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** A lumpy rock outline: `n` points round a circle of radius r, each pushed in or out by the seed. */
function rockPoints(x: number, y: number, r: number, seed: number, rot: number, n = 7): Phaser.Math.Vector2[] {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const rr = r * (0.78 + 0.32 * rnd(seed, i));
    pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
  }
  return pts;
}

/**
 * A thrown rock: dark rim, granite body, a lit facet top-left, a moss fleck, and a faint rune
 * scratch. `fall` 0…1 adds a speed streak above it as it gathers its drop.
 */
export function drawLobRock(g: G, col: StoneColorFn, x: number, y: number, r: number, spin: number, seed: number, fall: number): void {
  if (fall > 0.05) {
    g.fillStyle(col(STONE.rockLit), 0.18 * fall);
    g.fillTriangle(x - r * 0.8, y - 2, x + r * 0.8, y - 2, x, y - r * (2 + 4 * fall));
  }
  g.fillStyle(col(STONE.rockDeep), 0.35);
  g.fillEllipse(x + 2, y + r * 0.9, r * 1.6, r * 0.5);
  g.fillStyle(col(STONE.rockDeep), 1);
  g.fillPoints(rockPoints(x, y, r + 1.5, seed, spin), true);
  g.fillStyle(col(STONE.rock), 1);
  g.fillPoints(rockPoints(x, y, r, seed, spin), true);
  g.fillStyle(col(STONE.rockLit), 0.9);
  g.fillPoints(rockPoints(x - r * 0.3, y - r * 0.3, r * 0.45, seed + 3, spin), true);
  if (r >= 9) {
    g.fillStyle(col(STONE.moss), 0.9);
    g.fillCircle(x + Math.cos(spin + 2) * r * 0.45, y + Math.sin(spin + 2) * r * 0.45, r * 0.22);
    g.lineStyle(1.2, col(STONE.purple), 0.55);
    g.lineBetween(x + Math.cos(spin) * r * 0.1, y + Math.sin(spin) * r * 0.1, x + Math.cos(spin + 0.6) * r * 0.6, y + Math.sin(spin + 0.6) * r * 0.6);
  }
}

/**
 * A stone slab: a dark outline, strata bands, a lit mossy top edge, a carved rune in the middle,
 * cracks that spread with `dmg` 0…1. `rise` grows it out of a seam; `crumble` 0…1 breaks it apart.
 */
export function drawSlab(
  g: G, col: StoneColorFn, x: number, y: number, w: number, h: number, dmg: number, seed: number, t: number,
  alpha: number, rise: number, hurt: number, crumble = 0,
): void {
  if (alpha <= 0) return;
  const a = Math.max(0, Math.min(1, alpha));
  if (crumble > 0) {
    // Broken into blocks that tumble and fade.
    const cols = Math.max(2, Math.round(w / 28));
    const rows = Math.max(1, Math.round(h / 22));
    const bw = w / cols;
    const bh = h / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const k = i * rows + j;
        const dx = (rnd(seed, k) - 0.5) * 40 * crumble;
        const dy = (rnd(seed, k + 50) * 30 + 10) * crumble * crumble;
        const bx = x + i * bw + dx;
        const by = y + j * bh + dy;
        g.fillStyle(col(STONE.rockDeep), a);
        g.fillRect(bx, by, bw - 2, bh - 2);
        g.fillStyle(col(STONE.rock), a);
        g.fillRect(bx + 1, by + 1, bw - 4, bh - 5);
      }
    }
    return;
  }
  const hh = h * rise;
  const yy = y + (h - hh) / 2;
  const sx = hurt > 0 ? Math.sin(t * 90) * 1.5 * hurt : 0;
  const X = x + sx;
  // Shadow, outline, body.
  g.fillStyle(0x000000, 0.18 * a);
  g.fillRect(X + 4, yy + 5, w, hh);
  g.fillStyle(col(STONE.rockDeep), a);
  g.fillRoundedRect(X - 1.5, yy - 1.5, w + 3, hh + 3, Math.min(6, hh / 3));
  g.fillStyle(col(STONE.rock), a);
  g.fillRoundedRect(X, yy, w, hh, Math.min(5, hh / 3));
  // Strata: darker bands every so often, slightly wavy.
  g.lineStyle(1, col(STONE.rockDark), 0.6 * a);
  for (let by = yy + 9; by < yy + hh - 4; by += 9 + rnd(seed, by) * 5) {
    const wob = (rnd(seed, by + 3) - 0.5) * 3;
    g.lineBetween(X + 3, by, X + w * 0.5, by + wob);
    g.lineBetween(X + w * 0.5, by + wob, X + w - 3, by);
  }
  // Lit top edge with a fringe of moss.
  g.fillStyle(col(STONE.rockLit), 0.95 * a);
  g.fillRect(X + 2, yy, w - 4, Math.min(4, hh * 0.25));
  g.fillStyle(col(STONE.moss), 0.9 * a);
  for (let mx = X + 4; mx < X + w - 4; mx += 7) {
    const mh = 2 + rnd(seed, mx) * 3;
    if (rnd(seed, mx + 9) < 0.55) g.fillEllipse(mx, yy + 1, 7, mh);
  }
  // The carved rune, glowing faintly.
  if (hh > 16 && w > 26) {
    const size = Math.min(hh * 0.6, 18);
    glowGlyph(g, col, Math.floor(seed * 7) % GLYPH_COUNT, X + w / 2, yy + hh / 2 + 1, size, (0.35 + 0.15 * Math.sin(t * 2 + seed)) * a);
  }
  // Cracks.
  if (dmg > 0.05) {
    g.lineStyle(1.4, col(STONE.rockDeep), 0.9 * a);
    const n = Math.ceil(dmg * 5);
    for (let i = 0; i < n; i++) {
      let cx = X + w * (0.15 + 0.7 * rnd(seed, i + 20));
      let cy = yy + (i % 2 ? hh : 0);
      for (let s = 0; s < 3; s++) {
        const nx = cx + (rnd(seed, i * 7 + s) - 0.5) * 16;
        const ny = cy + (i % 2 ? -1 : 1) * hh * 0.22;
        g.lineBetween(cx, cy, nx, ny);
        cx = nx;
        cy = ny;
      }
    }
  }
  if (hurt > 0) {
    g.fillStyle(0xffffff, 0.18 * hurt * a);
    g.fillRect(X, yy, w, hh);
  }
}

/** The slab being dragged out: a dashed outline, clamped the way it will be raised. */
export function drawDragPreview(g: G, col: StoneColorFn, x1: number, y1: number, x2: number, y2: number, maxW: number, maxH: number, t: number): void {
  const w = Math.min(maxW, Math.abs(x2 - x1));
  const h = Math.min(maxH, Math.abs(y2 - y1));
  const x = x2 >= x1 ? x1 : x1 - w;
  const y = y2 >= y1 ? y1 : y1 - h;
  g.fillStyle(col(STONE.rock), 0.18);
  g.fillRect(x, y, w, h);
  const dash = 8;
  const off = (t * 30) % (dash * 2);
  g.lineStyle(2, col(STONE.purpleLit), 0.85);
  const edge = (ax: number, ay: number, bx: number, by: number): void => {
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1) return;
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    for (let d = -off; d < len; d += dash * 2) {
      const s = Math.max(0, d);
      const e = Math.min(len, d + dash);
      if (e > s) g.lineBetween(ax + ux * s, ay + uy * s, ax + ux * e, ay + uy * e);
    }
  };
  edge(x, y, x + w, y);
  edge(x + w, y, x + w, y + h);
  edge(x + w, y + h, x, y + h);
  edge(x, y + h, x, y);
  g.fillStyle(col(STONE.purpleLit), 0.9);
  g.fillCircle(x1, y1, 3);
}

/**
 * The shaman turned to stone: a weathered grey carving of him (hood, beard, folded hands) with
 * dead runes, a seam of purple through the cracks, and wind-streaks behind it as it drops.
 */
export function drawStatue(g: G, col: StoneColorFn, x: number, y: number, r: number, speed: number, t: number): void {
  if (speed > 0.15) {
    g.lineStyle(2, col(STONE.rockLit), 0.25 * speed);
    for (let i = -2; i <= 2; i++) g.lineBetween(x + i * 7, y - r - 6, x + i * 7, y - r - 18 - 40 * speed);
  }
  // Plinth-dark outline and body.
  g.fillStyle(col(STONE.rockDeep), 1);
  g.fillCircle(x, y, r + 2);
  g.fillStyle(col(STONE.rockDark), 1);
  g.fillCircle(x, y, r);
  // Hood: a heavier cowl over the top half.
  g.fillStyle(col(STONE.rock), 1);
  g.slice(x, y + 2, r * 0.98, Math.PI * 1.05, Math.PI * 1.95, false);
  g.fillPath();
  // Face in the cowl, eyes shut.
  g.fillStyle(col(STONE.rockLit), 0.85);
  g.fillEllipse(x, y + 1, r * 1.0, r * 0.8);
  g.lineStyle(1.6, col(STONE.rockDeep), 0.9);
  g.lineBetween(x - 8, y - 1, x - 3, y);
  g.lineBetween(x + 3, y, x + 8, y - 1);
  // Beard as carved wedges.
  g.fillStyle(col(STONE.rock), 1);
  g.fillTriangle(x - 9, y + 5, x + 9, y + 5, x, y + r + 6);
  g.lineStyle(1, col(STONE.rockDeep), 0.7);
  g.lineBetween(x - 3, y + 7, x - 1, y + r + 2);
  g.lineBetween(x + 3, y + 7, x + 1, y + r + 2);
  // Folded stone hands.
  g.fillStyle(col(STONE.rockDark), 1);
  g.fillCircle(x - r + 2, y + r * 0.5, 6);
  g.fillCircle(x + r - 2, y + r * 0.5, 6);
  // Cracks with the curse glowing through.
  const glow = 0.45 + 0.25 * Math.sin(t * 6);
  g.lineStyle(2.2, col(STONE.purple), glow * 0.5);
  g.lineBetween(x - r * 0.7, y - r * 0.4, x - r * 0.3, y + r * 0.1);
  g.lineBetween(x - r * 0.3, y + r * 0.1, x - r * 0.45, y + r * 0.6);
  g.lineBetween(x + r * 0.6, y - r * 0.2, x + r * 0.25, y + r * 0.3);
  g.lineStyle(1, col(STONE.purpleLit), glow);
  g.lineBetween(x - r * 0.7, y - r * 0.4, x - r * 0.3, y + r * 0.1);
  g.lineBetween(x - r * 0.3, y + r * 0.1, x - r * 0.45, y + r * 0.6);
  g.lineBetween(x + r * 0.6, y - r * 0.2, x + r * 0.25, y + r * 0.3);
}

/** Ground shockwave: a cracking ring that spreads along the surface, and a flash at the centre. */
export function drawQuake(g: G, col: StoneColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  const rr = r * Phaser.Math.Easing.Cubic.Out(Math.min(1, k * 1.6));
  // The ring, squashed flat (it runs along the ground) with a full faint circle for the hit area.
  g.lineStyle(3, col(STONE.rockLit), 0.5 * a);
  g.strokeEllipse(x, y, rr * 2, rr * 0.7);
  g.lineStyle(1.5, col(STONE.purple), 0.25 * a);
  g.strokeCircle(x, y, rr);
  // Cracks radiating out along the surface.
  g.lineStyle(2, col(STONE.rockDeep), 0.8 * a);
  for (let i = 0; i < 7; i++) {
    const dir = rnd(seed, i) < 0.5 ? -1 : 1;
    const len = rr * (0.4 + 0.6 * rnd(seed, i + 10));
    let px = x;
    let py = y;
    for (let s = 1; s <= 3; s++) {
      const nx = x + dir * len * (s / 3);
      const ny = y - Math.abs(Math.sin(seed + i * 3 + s)) * 8 * (s / 3);
      g.lineBetween(px, py, nx, ny);
      px = nx;
      py = ny;
    }
  }
  if (k < 0.3) {
    g.fillStyle(col(STONE.purpleLit), 0.5 * (1 - k / 0.3));
    g.fillEllipse(x, y, r * 0.7, r * 0.25);
  }
}

/** A cloud of grey dust rolling out along the ground. */
export function drawDust(g: G, col: StoneColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  if (k >= 1) return;
  const a = (1 - k) * 0.55;
  for (let i = 0; i < 9; i++) {
    const dir = (rnd(seed, i) - 0.5) * 2;
    const px = x + dir * r * (0.3 + k);
    const py = y - 6 - k * 22 * rnd(seed, i + 4);
    const pr = (6 + 10 * rnd(seed, i + 8)) * (0.6 + k);
    g.fillStyle(col(i % 3 ? STONE.rockLit : STONE.rock), a * (0.6 + 0.4 * rnd(seed, i + 2)));
    g.fillCircle(px, py, pr);
  }
}

/** A rock bursting into chips. */
export function drawShatter(g: G, col: StoneColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  for (let i = 0; i < 8; i++) {
    const ang = -Math.PI * (0.1 + 0.8 * rnd(seed, i));
    const d = r * (0.4 + 1.1 * k) * (0.6 + 0.4 * rnd(seed, i + 3));
    const px = x + Math.cos(ang) * d;
    const py = y + Math.sin(ang) * d + 30 * k * k;
    g.fillStyle(col(i % 2 ? STONE.rock : STONE.rockDark), a);
    g.fillPoints(rockPoints(px, py, 2 + 2.5 * rnd(seed, i + 6), seed + i, k * 6, 5), true);
  }
  g.fillStyle(col(STONE.rockLit), 0.3 * a);
  g.fillEllipse(x, y, r * 1.6 * (0.5 + k), r * 0.5);
}

/** A splash of water off a geyser's cap or base: droplets in a crown, a foam ring. */
export function drawSplash(g: G, col: StoneColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  g.lineStyle(2, col(WATER.foam), 0.7 * a);
  g.strokeEllipse(x, y, r * 2 * (0.5 + k), r * 0.5 * (0.5 + k));
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI * (0.08 + 0.84 * (i / 9)) + (rnd(seed, i) - 0.5) * 0.3;
    const sp = r * (1.1 + 0.8 * rnd(seed, i + 2));
    const px = x + Math.cos(ang) * sp * k * 1.4;
    const py = y + Math.sin(ang) * sp * k * 1.4 + 70 * k * k;
    g.fillStyle(col(i % 3 ? WATER.lit : WATER.mid), 0.85 * a);
    g.fillCircle(px, py, 2.5 + 2 * rnd(seed, i + 5));
  }
}

/**
 * Earth-rend's geyser: a cracked vent in the surface, a column of water whose edges churn, and a
 * foaming crown at its cap throwing up droplets. `cap` is the water's current top.
 */
export function drawGeyser(g: G, col: StoneColorFn, x: number, base: number, cap: number, w: number, t: number, seed: number, alpha: number): void {
  const a = Math.max(0, Math.min(1, alpha));
  if (a <= 0) return;
  const hw = w / 2;
  // The vent: a dark split with lit lips.
  g.fillStyle(col(STONE.rockDeep), 0.9 * a);
  g.fillEllipse(x, base, w * 1.3, 10);
  g.fillStyle(col(STONE.rock), a);
  g.fillTriangle(x - w * 0.75, base + 1, x - hw * 0.5, base - 6, x - hw * 0.2, base + 1);
  g.fillTriangle(x + w * 0.75, base + 1, x + hw * 0.5, base - 7, x + hw * 0.2, base + 1);
  const h = base - cap;
  if (h < 2) return;
  // The column: built from stacked wobbling slices, darker at the core.
  const steps = Math.max(4, Math.floor(h / 10));
  for (let i = 0; i < steps; i++) {
    const y0 = base - (h * i) / steps;
    const y1 = base - (h * (i + 1)) / steps;
    const wob0 = Math.sin(t * 14 + i * 0.9 + seed) * 3;
    const wob1 = Math.sin(t * 14 + (i + 1) * 0.9 + seed) * 3;
    const flare = 1 + 0.25 * (i / steps);
    g.fillStyle(col(WATER.mid), 0.72 * a);
    g.fillPoints([
      new Phaser.Math.Vector2(x - hw + wob0, y0), new Phaser.Math.Vector2(x + hw + wob0, y0),
      new Phaser.Math.Vector2(x + hw * flare + wob1, y1), new Phaser.Math.Vector2(x - hw * flare + wob1, y1),
    ], true);
  }
  g.fillStyle(col(WATER.deep), 0.45 * a);
  g.fillRect(x - hw * 0.35, cap, hw * 0.7, h);
  // Bright streaks rushing up.
  g.lineStyle(2, col(WATER.lit), 0.75 * a);
  for (let i = 0; i < 4; i++) {
    const lx = x + (rnd(seed, i) - 0.5) * w * 0.7;
    const ph = ((t * 3 + rnd(seed, i + 9)) % 1);
    const sy = base - ph * h;
    g.lineBetween(lx, sy, lx, Math.max(cap, sy - 26));
  }
  // The foaming crown.
  g.fillStyle(col(WATER.foam), 0.9 * a);
  for (let i = 0; i < 7; i++) {
    const ang = Math.PI + (i / 6) * Math.PI;
    const bob = Math.sin(t * 10 + i * 1.7) * 3;
    g.fillCircle(x + Math.cos(ang) * hw * 1.1, cap + Math.sin(ang) * 8 + bob + 4, 6 + 2 * rnd(seed, i));
  }
  g.fillStyle(col(WATER.lit), 0.85 * a);
  for (let i = 0; i < 6; i++) {
    const ph = (t * 1.6 + rnd(seed, i + 20)) % 1;
    const dir = (rnd(seed, i + 30) - 0.5) * 2;
    g.fillCircle(x + dir * hw * (1 + ph * 1.5), cap - 30 * Math.sin(ph * Math.PI) + ph * 10, 2.5);
  }
}

/**
 * A stalactite: a tapered fang of rock hanging from (x, topY), `len` long. `glow` 0…1 is the
 * Catacombs' charge (purple veins brighten); `speed` 0…1 adds a fall streak.
 */
export function drawStalactite(g: G, col: StoneColorFn, x: number, topY: number, len: number, glow: number, t: number, speed: number): void {
  if (len < 2) return;
  const w = Math.max(6, len * 0.36);
  if (speed > 0.1) {
    g.fillStyle(col(STONE.rockLit), 0.2 * speed);
    g.fillTriangle(x - w * 0.5, topY, x + w * 0.5, topY, x, topY - 50 * speed);
  }
  g.fillStyle(col(STONE.rockDeep), 1);
  g.fillTriangle(x - w / 2 - 1.5, topY - 1, x + w / 2 + 1.5, topY - 1, x, topY + len + 2);
  g.fillStyle(col(STONE.rockDark), 1);
  g.fillTriangle(x - w / 2, topY, x + w / 2, topY, x, topY + len);
  g.fillStyle(col(STONE.rock), 1);
  g.fillTriangle(x - w / 2 + 1, topY, x - w * 0.05, topY, x - w * 0.05, topY + len * 0.85);
  // Rings of growth.
  g.lineStyle(1, col(STONE.rockDeep), 0.6);
  for (let i = 1; i <= 3; i++) {
    const yy = topY + len * (i / 4);
    const hw = (w / 2) * (1 - i / 4);
    g.lineBetween(x - hw, yy, x + hw, yy);
  }
  if (glow > 0) {
    const a = glow * (0.6 + 0.4 * Math.sin(t * 8 + x * 0.05));
    g.lineStyle(3, col(STONE.purple), 0.35 * a);
    g.lineBetween(x, topY + 2, x, topY + len * 0.8);
    g.lineStyle(1.2, col(STONE.purpleLit), a);
    g.lineBetween(x, topY + 2, x, topY + len * 0.8);
  }
}

/** The ceiling darkening and its runes waking while the Catacombs charge. */
export function drawCatacombGlow(g: G, col: StoneColorFn, left: number, right: number, top: number, k: number, t: number): void {
  const a = Math.min(1, k * 1.5);
  g.fillStyle(col(STONE.purpleInk), 0.35 * a);
  g.fillRect(left, top, right - left, 46);
  g.fillStyle(col(STONE.purpleInk), 0.18 * a);
  g.fillRect(left, top + 46, right - left, 40);
  const n = Math.floor((right - left) / 90);
  for (let i = 0; i < n; i++) {
    const x = left + (i + 0.5) * ((right - left) / n);
    glowGlyph(g, col, i, x, top + 22, 14, a * (0.5 + 0.5 * Math.sin(t * 5 + i)));
  }
  // Grit trickling down.
  g.fillStyle(col(STONE.rockLit), 0.7 * a);
  for (let i = 0; i < 14; i++) {
    const x = left + ((i * 137.5) % (right - left));
    const ph = (t * 1.3 + i * 0.37) % 1;
    g.fillCircle(x, top + ph * 120, 1.6);
  }
}

/** Crumbs knocked off the ceiling where a hanging shaman grips it. */
export function drawCeilingCrumbs(g: G, col: StoneColorFn, x: number, top: number, t: number): void {
  g.fillStyle(col(STONE.rockDark), 0.8);
  g.fillEllipse(x, top + 2, 26, 6);
  g.fillStyle(col(STONE.rockLit), 0.75);
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.9 + i / 3) % 1;
    g.fillCircle(x + (i - 1) * 7, top + 6 + ph * 40, 1.5 * (1 - ph) + 0.5);
  }
}

/**
 * The ground Stone stands on: a band of bedrock from `top` down to `bottom`, a lit grassy lip
 * along its top edge, strata lines and a few embedded pebbles (fixed by x, so it never shimmers).
 */
export function drawStoneFloor(g: G, col: StoneColorFn, left: number, right: number, top: number, bottom: number): void {
  const h = bottom - top;
  if (h <= 0) return;
  g.fillStyle(col(STONE.rockDeep), 1);
  g.fillRect(left, top, right - left, h);
  g.fillStyle(col(STONE.rock), 1);
  g.fillRect(left, top + 3, right - left, Math.min(h - 3, 10));
  // Strata.
  g.lineStyle(1, col(STONE.rockDeep), 0.8);
  for (let y = top + 16; y < bottom; y += 9) g.lineBetween(left, y, right, y);
  // Pebbles.
  for (let x = left + 14, i = 0; x < right - 8; x += 38, i++) {
    const py = top + 9 + rnd(7, i) * Math.max(1, h - 16);
    if (py > bottom - 4) continue;
    g.fillStyle(col(STONE.rock), 0.9);
    g.fillEllipse(x + rnd(3, i) * 16, py, 7 + rnd(5, i) * 6, 4 + rnd(9, i) * 3);
  }
  // The lip: moss over a lit edge.
  g.fillStyle(col(STONE.rockLit), 1);
  g.fillRect(left, top, right - left, 3);
  g.fillStyle(col(STONE.moss), 0.85);
  for (let x = left, i = 0; x < right; x += 12, i++) g.fillRect(x, top - 1, 6 + rnd(11, i) * 5, 2);
}
