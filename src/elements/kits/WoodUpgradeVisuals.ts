import Phaser from 'phaser';
import { TAU, easeOut, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, shadeDark } from './ElementVisuals';
import { WOOD, WoodColorFn, leafPair, wjit } from './GluttonyVisuals';
import { BREW_LOOK, BrewKind } from './WoodVisuals';

/**
 * What Wood's upgrades and mastery put on the field: the mandrakes, the elder tree and the log it leaves,
 * Root Loft's bed, ambrosia berries, Adaptation's thorns and the root wall of Root Protect.
 */

type G = Phaser.GameObjects.Graphics;
type Pt = { x: number; y: number };
const P = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);

/** A tapering, bending root from `a` to `b`: ink, bark, a lit ridge. `bow` pushes its middle sideways. */
export function rootStrand(g: G, tint: WoodColorFn, a: Pt, b: Pt, w0: number, w1: number, bow: number, alpha: number): void {
  const n = 9, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
  const at = (u: number): Pt => { const k = Math.sin(u * Math.PI) * bow; return { x: a.x + dx * u - (dy / d) * k, y: a.y + dy * u + (dx / d) * k }; };
  for (const [grow, c, oy, al] of [[2.4, WOOD.barkDark, 0, 1], [0, WOOD.wood, 0, 1], [-99, WOOD.woodLit, -0.18, 0.85]] as const) {
    for (let i = 0; i < n; i++) {
      const u = i / n, p = at(u), q = at((i + 1) / n), w = w0 + (w1 - w0) * u;
      g.lineStyle(grow === -99 ? Math.max(0.8, w * 0.28) : Math.max(1, w + grow), tint(c), alpha * al);
      g.lineBetween(p.x, p.y + oy * w, q.x, q.y + oy * w);
    }
  }
}

/** A soft clump of leaves: dark under, lit on top. */
export function leafClump(g: G, tint: WoodColorFn, x: number, y: number, r: number, alpha: number, gold: boolean, t: number, seed: number): void {
  const [d, m, l] = gold ? [WOOD.amberDeep, WOOD.autumn, WOOD.autumnLit] : [WOOD.leafDark, WOOD.leaf, WOOD.leafLit];
  for (const [c, k, lift] of [[d, 1, 0], [m, 0.78, 0.18], [l, 0.42, 0.42]] as const) {
    g.fillStyle(tint(c), alpha);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + seed + Math.sin(t * 1.3 + seed) * 0.06;
      g.fillCircle(x + Math.cos(a) * r * 0.5 * k, y - r * lift + Math.sin(a) * r * 0.36 * k, r * 0.55 * k);
    }
  }
}

// ── Click+: Adaptation ───────────────────────────────────────────────────────

/** Snipe: a long living lance, a corkscrew of leaves behind it. */
export function snipeThorn(g: G, tint: WoodColorFn, x: number, y: number, ang: number, t: number, briar: boolean): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (f: number, k: number): Phaser.Geom.Point => P(x + c * f - s * k, y + s * f + c * k);
  g.fillStyle(tint(briar ? 0xff6a4a : WOOD.leafLit), 0.14); g.fillPoints([at(24, 0), at(-10, 9), at(-78, 0), at(-10, -9)], true);
  g.fillStyle(tint(WOOD.sapGlow), 0.3); g.fillPoints([at(20, 0), at(-8, 4), at(-52, 0), at(-8, -4)], true);
  g.fillStyle(tint(briar ? 0x3a1f16 : WOOD.leafDark), 1); g.fillPoints([at(26, 0), at(2, 5.4), at(-18, 2.4), at(-18, -2.4), at(2, -5.4)], true);
  g.fillStyle(tint(briar ? 0x9a3a2a : WOOD.leaf), 1); g.fillPoints([at(24, 0), at(2, 3), at(-14, 0), at(2, -1.4)], true);
  g.fillStyle(tint(WOOD.birchLit), 1); g.fillPoints([at(27, 0), at(15, 2.2), at(15, -2.2)], true);
  for (let i = 0; i < 5; i++) {
    const f = -20 - i * 11, k = Math.sin(t * 22 + i * 1.3) * (4 + i);
    const p = at(f, k); leafPair(g, tint, p.x, p.y, 2.6 - i * 0.3, ang + t * 9 + i, 0.9 - i * 0.16);
  }
}

/** Shotgun: a stubby seed-dart with two leaf fins. */
export function dartThorn(g: G, tint: WoodColorFn, x: number, y: number, ang: number, fade: number, briar: boolean): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (f: number, k: number): Phaser.Geom.Point => P(x + c * f - s * k, y + s * f + c * k);
  g.fillStyle(tint(briar ? 0xff6a4a : WOOD.leafLit), 0.22 * fade); g.fillEllipse(x - c * 6, y - s * 6, 20, 9);
  g.fillStyle(tint(WOOD.leafDark), fade); g.fillPoints([at(-2, 0), at(-11, 6), at(-7, 0), at(-11, -6)], true);
  g.fillStyle(tint(briar ? 0x9a3a2a : WOOD.leaf), fade); g.fillPoints([at(9, 0), at(-2, 3.6), at(-6, 0), at(-2, -3.6)], true);
  g.fillStyle(tint(WOOD.sapGlow), fade); g.fillCircle(x, y, 1.8);
}

// ── E+: Mandrake ─────────────────────────────────────────────────────────────

export interface MandrakeLook {
  kind: BrewKind; x: number; y: number; r: number; facing: number; march: number; seed: number;
  /** 0 underground, 1 out. */ rise: number;
  /** 0 just struck, 1 at rest. */ swing: number;
  hp: number; fights: boolean; hurt: number;
}

/** The ground its aura covers, in the colour of the brew that raised it. */
export function mandrakeAura(g: G, tint: WoodColorFn, kind: BrewKind, x: number, y: number, r: number, t: number, alpha: number): void {
  const L = BREW_LOOK[kind];
  g.fillStyle(tint(L.liquid), alpha * 0.09); g.fillEllipse(x, y + 8, r * 2, r * 1.5);
  g.lineStyle(1.6, tint(L.glow), alpha * 0.4);
  for (let i = 0; i < 10; i++) {
    const a0 = (i / 10) * TAU + t * 0.25;
    g.beginPath();
    for (let s = 0; s <= 4; s++) { const a = a0 + (s / 4) * 0.36; const px = x + Math.cos(a) * r, py = y + 8 + Math.sin(a) * r * 0.75; if (s) g.lineTo(px, py); else g.moveTo(px, py); }
    g.strokePath();
  }
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.4 + i / 4) % 1, a = i * 2.4 + t * 0.3;
    g.fillStyle(tint(L.glow), alpha * 0.75 * Math.sin(u * Math.PI)); g.fillCircle(x + Math.cos(a) * r * 0.6, y + 8 + Math.sin(a) * r * 0.42 - u * 22, 1.7);
  }
}

/** A root-child: a pale tuber of an orb on ball feet, root whiskers, and a leafy topknot with its brew's bud in it. */
export function mandrake(g: G, tint: WoodColorFn, m: MandrakeLook, t: number): void {
  const L = BREW_LOOK[m.kind], up = easeOut(m.rise), r = m.r;
  const hop = Math.abs(Math.sin(m.march)) * 3.4;
  const y = m.y - hop + (1 - up) * r * 1.9, x = m.x + (m.rise < 1 ? Math.sin(t * 50) * 1.4 : 0);
  const base = tint(m.hurt > 0 ? 0xffd9c0 : 0xc9925a), dark = shadeDark(base, 0.45);
  g.fillStyle(tint(WOOD.ink), 0.32); g.fillEllipse(m.x, m.y + r + 2, r * 2.1, r * 0.7);
  if (m.rise < 1) {
    // Clods thrown up round the hole.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + m.seed, d = r * (0.8 + m.rise * 0.9);
      g.fillStyle(tint(i % 2 ? WOOD.woodDark : WOOD.barkDark), 1 - m.rise * 0.7);
      g.fillCircle(m.x + Math.cos(a) * d, m.y + r + Math.sin(a) * d * 0.4 - Math.sin(m.rise * Math.PI) * 12, 2.6);
    }
  }
  const step = Math.sin(m.march) * 3;
  if (m.rise > 0.7) for (const s of [-1, 1]) drawCritterBall(g, x + s * r * 0.45, m.y + r - 1 + s * step * 0.4, r * 0.32, dark, 1);
  // The root tail and whiskers.
  for (const s of [-1, 1]) {
    g.lineStyle(2.2, dark, 1); g.lineBetween(x + s * r * 0.75, y + r * 0.35, x + s * (r * 1.15), y + r * 0.62 + Math.sin(t * 5 + s) * 1.4);
  }
  drawCritterOrb(g, x, y, r, base, 1);
  // Growth creases across the belly.
  g.lineStyle(1.1, dark, 0.6);
  for (const k of [0.42, 0.66]) { const w = Math.sqrt(1 - k * k) * r * 0.62; g.lineBetween(x - w, y + r * k, x + w * 0.4, y + r * k + 1); }
  // Hands: up in front, and out on a swipe.
  const jab = Math.sin(Math.min(1, m.swing) * Math.PI) * (m.swing < 1 ? 1 : 0);
  for (const s of [-1, 1]) {
    const a = m.facing + s * (1.05 - jab * 0.8), d = r * (1.02 + jab * 0.85);
    const hx = x + Math.cos(a) * d, hy = y + Math.sin(a) * d * 0.8 + r * 0.15;
    drawCritterBall(g, hx, hy, r * 0.28, base, 1);
    if (m.fights) {
      // Briar's: three thorns for claws.
      g.fillStyle(tint(0x6a1a22), 1);
      for (const k of [-0.5, 0, 0.5]) {
        const c = m.facing + k, q = 5 + jab * 3;
        g.fillTriangle(hx + Math.cos(c + 1.4) * 1.8, hy + Math.sin(c + 1.4) * 1.8, hx + Math.cos(c - 1.4) * 1.8, hy + Math.sin(c - 1.4) * 1.8, hx + Math.cos(c) * (q + 2), hy + Math.sin(c) * (q + 2));
      }
    }
  }
  drawCritterEyes(g, x, y, r, m.facing, 1, m.fights ? { brow: 1, browColor: dark } : {});
  if (jab > 0.1) { g.fillStyle(tint(WOOD.ink), 1); g.fillEllipse(x + Math.cos(m.facing) * r * 0.3, y + r * 0.42, r * 0.5, r * 0.44 * jab + 1); }
  drawCritterGlint(g, x, y, r, 1);
  // The topknot.
  const sway = Math.sin(t * 2.6 + m.seed) * 0.16;
  for (const k of [-1, 1, -0.45, 0.45]) {
    const a = -Math.PI / 2 + k * 0.8 + sway, len = r * (Math.abs(k) < 0.5 ? 1.25 : 1);
    const ex = x + Math.cos(a) * len, ey = y - r * 0.75 + Math.sin(a) * len, nx = -Math.sin(a) * r * 0.24, ny = Math.cos(a) * r * 0.24;
    const mx = (x + ex) / 2, my = (y - r * 0.75 + ey) / 2;
    g.fillStyle(tint(WOOD.leafDark), 1); g.fillPoints([P(x, y - r * 0.7), P(mx + nx * 1.3, my + ny * 1.3), P(ex, ey), P(mx - nx * 1.3, my - ny * 1.3)], true);
    g.fillStyle(tint(WOOD.leafLit), 1); g.fillPoints([P(x, y - r * 0.75), P(mx + nx * 0.7, my + ny * 0.7), P(ex, ey), P(mx - nx * 0.2, my - ny * 0.2)], true);
  }
  const by = y - r * 1.25;
  g.fillStyle(tint(L.glow), 0.35); g.fillCircle(x, by, r * 0.55 + Math.sin(t * 5) * 0.8);
  g.fillStyle(tint(L.liquid), 1); g.fillCircle(x, by, r * 0.32);
  g.fillStyle(tint(L.glow), 1); g.fillCircle(x - 1, by - 1, r * 0.14);
  if (m.hp < 0.999) {
    g.fillStyle(0x000000, 0.6); g.fillRect(x - r - 1, y - r * 2.35, r * 2 + 2, 4);
    g.fillStyle(tint(L.glow), 1); g.fillRect(x - r, y - r * 2.35 + 1, r * 2 * Math.max(0, m.hp), 2);
  }
}

// ── Q: the elder tree, and Q+ Sanctuary ──────────────────────────────────────

/** The trunk both share: a thick birch bole on flared roots, with a lit hollow. Returns the hollow's middle. */
function bole(g: G, tint: WoodColorFn, x: number, baseY: number, h: number, w: number, t: number, alpha: number, seed: number): Pt {
  g.fillStyle(tint(WOOD.ink), alpha * 0.35); g.fillEllipse(x + 3, baseY + 3, w * 3.2, w * 0.95);
  for (const [dx, dy, bow] of [[-1.25, 0.12, 4], [1.3, 0.1, -4], [-0.75, 0.3, 3], [0.8, 0.32, -3]]) {
    rootStrand(g, tint, { x: x + dx * w * 0.3, y: baseY - 9 }, { x: x + dx * w, y: baseY + dy * w }, 7, 2, bow, alpha);
  }
  const side = (k: number, shrink: number): Phaser.Geom.Point[] => Array.from({ length: 9 }, (_, i) => {
    const u = i / 8, flare = Math.pow(1 - u, 3) * w * 0.28;
    return P(x + k * (w * (0.5 - u * 0.09) + flare + Math.sin(u * 7 + seed + k) * 1.1 - shrink), baseY - u * h);
  });
  for (const [shrink, c, off] of [[-1.8, WOOD.barkDark, 0], [0, WOOD.birchShadow, 0], [w * 0.12, WOOD.birch, -w * 0.06], [w * 0.33, WOOD.birchLit, -w * 0.13]] as const) {
    g.fillStyle(tint(c), alpha);
    g.fillPoints([...side(-1, shrink), ...side(1, shrink).reverse()].map((p) => P(p.x + off, p.y)), true);
  }
  for (let i = 0; i < 11; i++) {
    const y = baseY - 5 - ((i + wjit(seed, i) * 0.6) / 11) * (h - 8), len = w * (0.14 + wjit(seed, i + 9) * 0.24), dx = (wjit(seed, i + 20) - 0.5) * w * 0.6;
    g.lineStyle(1.6 + wjit(seed, i + 30), tint(WOOD.barkDark), alpha * 0.75); g.lineBetween(x + dx - len / 2, y, x + dx + len / 2, y + 0.6);
  }
  const hy = baseY - h * 0.45, glow = 0.55 + 0.25 * Math.sin(t * 3);
  g.fillStyle(tint(WOOD.sapGlow), alpha * 0.16 * glow); g.fillEllipse(x, hy, w * 1.5, w * 1.8);
  g.fillStyle(tint(WOOD.barkDark), alpha); g.fillEllipse(x, hy, w * 0.68, w * 0.92);
  g.fillStyle(tint(WOOD.amberDeep), alpha); g.fillEllipse(x, hy + 1.5, w * 0.52, w * 0.72);
  g.fillStyle(tint(WOOD.ink), alpha); g.fillEllipse(x, hy + 1, w * 0.46, w * 0.66);
  return { x, y: hy };
}

/** The ent while its sprite is out: a full-crowned old birch. */
export function elderTree(g: G, tint: WoodColorFn, x: number, baseY: number, t: number, alpha: number, gold: boolean): void {
  const h = 74, w = 30, top = baseY - h, sway = Math.sin(t * 0.9) * 2;
  const hole = bole(g, tint, x, baseY, h, w, t, alpha, 4);
  g.fillStyle(tint(WOOD.sapGlow), alpha * (0.5 + 0.2 * Math.sin(t * 4))); g.fillEllipse(hole.x, hole.y + 3, 8, 12);
  const boughs = [[-34, -18, 17], [33, -20, 17], [-19, -36, 18], [20, -37, 18], [0, -48, 20], [0, -24, 21]];
  for (const [bx, by] of boughs) rootStrand(g, tint, { x, y: top + 6 }, { x: x + bx * 0.85 + sway, y: top + by * 0.85 }, 6, 2, bx * 0.1, alpha);
  boughs.forEach(([bx, by, r], i) => leafClump(g, tint, x + bx + sway * (1 - by / 60), top + by, r, alpha, gold || i === 4, t, i * 1.7));
  for (let i = 0; i < 5; i++) {
    const u = (t * 0.22 + i / 5) % 1, sx = x - 36 + i * 18 + Math.sin(t * 2 + i * 2) * 7;
    leafPair(g, tint, sx, top - 16 + u * (h + 14), 2, t * 2 + i, alpha * Math.sin(u * Math.PI), i % 2 === 0);
  }
}

/** Sanctuary: the trunk left standing, broken off at the top. Eyes look out of it while an ally is in there. */
export function sanctuaryLog(g: G, tint: WoodColorFn, x: number, baseY: number, hp: number, occupied: boolean, hurt: number, t: number): void {
  const h = 58, w = 40, dx = hurt > 0 ? Math.sin(t * 60) * 2 * hurt : 0, top = baseY - h;
  const hole = bole(g, tint, x + dx, baseY, h, w, t, 1, 2);
  // The cut face and its rings, with new shoots round the rim.
  g.fillStyle(tint(WOOD.barkDark), 1); g.fillEllipse(x + dx, top, w * 0.92, 14);
  g.fillStyle(tint(WOOD.woodLit), 1); g.fillEllipse(x + dx, top, w * 0.8, 10.5);
  g.lineStyle(1.2, tint(WOOD.wood), 1); g.strokeEllipse(x + dx, top, w * 0.55, 7); g.strokeEllipse(x + dx, top, w * 0.28, 3.6);
  for (const [k, l] of [[-0.42, 13], [0.4, 15], [0.18, 9]]) {
    const ex = x + dx + k * w * 1.25, ey = top - l + Math.sin(t * 2 + k * 9);
    g.lineStyle(2.2, tint(WOOD.bark), 1); g.lineBetween(x + dx + k * w * 0.9, top, ex, ey); leafPair(g, tint, ex, ey, 3.6, -Math.PI / 2 + k, 1);
  }
  if (occupied) {
    g.fillStyle(tint(WOOD.leafLit), 0.35 + 0.15 * Math.sin(t * 5)); g.fillEllipse(hole.x, hole.y + 2, w * 0.4, w * 0.56);
    for (const s of [-1, 1]) { g.fillStyle(0xffffff, 1); g.fillCircle(hole.x + s * 4.2, hole.y - 1, 3); g.fillStyle(0x16121e, 1); g.fillCircle(hole.x + s * 4.2 + Math.sin(t) * 1.1, hole.y - 0.6, 1.5); }
    for (let i = 0; i < 4; i++) { const u = (t * 0.7 + i / 4) % 1; leafPair(g, tint, x + Math.sin(i * 2.3 + t) * 24, baseY - u * 62, 2.3, -Math.PI / 2, Math.sin(u * Math.PI)); }
  }
  // Splits open as it takes damage.
  const cracks = Math.ceil((1 - hp) * 6);
  for (let i = 0; i < cracks; i++) {
    let px = x + (wjit(7, i) - 0.5) * w * 0.8, py = baseY - 8 - wjit(7, i + 5) * (h - 22);
    for (const [c, lw] of [[WOOD.ink, 2.6], [WOOD.amberLit, 1]] as const) {
      g.lineStyle(lw, tint(c), 0.95); let qx = px, qy = py;
      for (let k = 0; k < 3; k++) { const nx = qx + (wjit(i, k) - 0.5) * 11, ny = qy + 5; g.lineBetween(qx, qy, nx, ny); qx = nx; qy = ny; }
    }
    px = py = 0;
  }
  if (hp < 0.999) {
    g.fillStyle(0x000000, 0.6); g.fillRect(x - 24, top - 25, 48, 5);
    g.fillStyle(tint(WOOD.amberLit), 1); g.fillRect(x - 23, top - 24, 46 * Math.max(0, hp), 3);
  }
}

/** The log's root whipping out at somebody. `k` 0..1 is how far through the lash it is. */
export function logLash(g: G, tint: WoodColorFn, from: Pt, to: Pt, k: number, seed: number): void {
  const out = k < 0.35 ? easeOut(k / 0.35) : 1, a = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
  const tip = { x: from.x + (to.x - from.x) * out, y: from.y + (to.y - from.y) * out };
  rootStrand(g, tint, from, tip, 8, 2.4, (seed % 2 < 1 ? 1 : -1) * 32 * (1 - out * 0.6), a);
}

/** Roots wound round whoever the log caught. `k` 1 → 0 as they let go. */
export function entrapped(g: G, tint: WoodColorFn, x: number, y: number, r: number, k: number, t: number): void {
  const a = Math.min(1, k * 4);
  for (let i = 0; i < 3; i++) {
    const yy = y + r * (0.75 - i * 0.5), w = r * (1.25 - i * 0.16), tilt = (i % 2 ? 1 : -1) * 4;
    rootStrand(g, tint, { x: x - w, y: yy + tilt }, { x: x + w, y: yy - tilt }, 5.5, 4, -7 - Math.sin(t * 9 + i), a);
  }
  for (const s of [-1, 1]) {
    rootStrand(g, tint, { x: x + s * r * 1.5, y: y + r * 1.15 }, { x: x + s * r * 0.8, y: y - r * 0.2 }, 6, 2, s * 6, a);
    leafPair(g, tint, x + s * r * 1.15, y + r * 0.3, 2.8, -Math.PI / 2 + s * 0.6, a);
  }
}

// ── R+: Root Loft ────────────────────────────────────────────────────────────

/** A woven bed of roots: a lattice that weaves itself outward, moss between the strands. */
export function loftBed(g: G, tint: WoodColorFn, x: number, y: number, r: number, born: number, alpha: number, t: number, seed: number): void {
  const k = easeOut(born), R = r * k;
  g.fillStyle(tint(WOOD.ink), alpha * 0.3); g.fillEllipse(x, y + 4, R * 2.06, R * 1.54);
  g.fillStyle(tint(WOOD.leafDark), alpha * 0.55); g.fillEllipse(x, y, R * 1.94, R * 1.44);
  g.fillStyle(tint(WOOD.leaf), alpha * 0.3); g.fillEllipse(x, y, R * 1.4, R * 1.02);
  // Two sets of chords crossing.
  for (const dir of [0.62, -0.62]) for (let i = -2; i <= 2; i++) {
    const off = i * 0.36, half = Math.sqrt(Math.max(0, 1 - off * off)) * 0.95, c = Math.cos(dir), s = Math.sin(dir);
    const e = (u: number): Pt => ({ x: x + (c * u - s * off) * R, y: y + (s * u + c * off) * R * 0.75 });
    rootStrand(g, tint, e(-half), e(half), 4.6, 3.4, (wjit(seed, i + 5) - 0.5) * 16, alpha);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + seed, b = a + 0.95;
    rootStrand(g, tint, { x: x + Math.cos(a) * R, y: y + Math.sin(a) * R * 0.75 }, { x: x + Math.cos(b) * R, y: y + Math.sin(b) * R * 0.75 }, 6, 3, -8, alpha);
    leafPair(g, tint, x + Math.cos(a) * R, y + Math.sin(a) * R * 0.75 - 3, 3 + Math.sin(t * 2 + i) * 0.3, a, alpha, i % 3 === 0);
  }
}

// ── F+: Ambrosia berries ─────────────────────────────────────────────────────

/** Up to three golden berries hanging off somebody on a sprig. */
export function ambrosiaBerries(g: G, tint: WoodColorFn, x: number, y: number, r: number, n: number, t: number): void {
  for (let i = 0; i < n; i++) {
    const a = 0.5 + i * 0.62, bx = x + Math.cos(a) * r * 1.18, by = y + Math.sin(a) * r * 1.05 + Math.sin(t * 2.6 + i) * 1.4;
    g.lineStyle(1.8, tint(WOOD.leafDark), 1); g.lineBetween(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.6, bx, by - 4);
    leafPair(g, tint, bx, by - 5, 2.4, -Math.PI / 2 + 0.5, 1);
    g.fillStyle(tint(WOOD.sapGlow), 0.28 + 0.1 * Math.sin(t * 4 + i)); g.fillCircle(bx, by, 9);
    g.fillStyle(tint(WOOD.amberDeep), 1); g.fillCircle(bx, by, 5.4);
    g.fillStyle(tint(WOOD.autumn), 1); g.fillCircle(bx, by, 4.4);
    g.fillStyle(tint(WOOD.autumnLit), 1); g.fillCircle(bx - 0.8, by - 0.9, 2.7);
    g.fillStyle(0xffffff, 0.95); g.fillCircle(bx - 1.6, by - 1.8, 1.1);
  }
}

// ── Mastery: Root Protect ────────────────────────────────────────────────────

/** The wall: a long palisade of roots bound with two braces. `ang` is which way it faces, `up` 0..1 its growth. */
export function rootWall(g: G, tint: WoodColorFn, x: number, y: number, ang: number, len: number, thick: number, up: number, hp: number, hurt: number, t: number): void {
  const nx = Math.cos(ang), ny = Math.sin(ang), ux = -ny, uy = nx, L = len * easeOut(up), h = 20 * easeOut(up);
  const at = (u: number, v: number, z = 0): Pt => ({ x: x + ux * u + nx * v, y: y + uy * u + ny * v - z });
  const quad = (pad: number, z: number, c: number, a: number): void => {
    const q = [at(-L / 2 - pad, -thick / 2 - pad, z), at(L / 2 + pad, -thick / 2 - pad, z), at(L / 2 + pad, thick / 2 + pad, z), at(-L / 2 - pad, thick / 2 + pad, z)];
    g.fillStyle(tint(c), a); g.fillPoints(q.map((p) => P(p.x, p.y)), true);
  };
  quad(5, -7, WOOD.ink, 0.3);
  quad(2.5, 0, WOOD.barkDark, 1);
  // Upright roots, back to front down the screen so the near ones cover the far.
  const n = 13, posts = Array.from({ length: n }, (_, i) => ({ i, u: (i / (n - 1) - 0.5) * L })).sort((a, b) => at(a.u, 0).y - at(b.u, 0).y);
  for (const { i, u } of posts) {
    const shake = hurt > 0 ? Math.sin(t * 70 + i) * 1.8 * hurt : 0, b = at(u + shake, 0), tall = h * (0.85 + wjit(5, i) * 0.4), r = thick * 0.5 + wjit(5, i + 20) * 1.6;
    const tx = b.x + (wjit(5, i + 40) - 0.5) * 4, ty = b.y - tall;
    for (const [w, c, ox] of [[r * 2 + 2.6, WOOD.barkDark, 0], [r * 2, WOOD.wood, 0], [r * 0.9, WOOD.woodLit, -r * 0.42]] as const) {
      g.lineStyle(w, tint(c), 1); g.lineBetween(b.x + ox, b.y, tx + ox, ty); g.fillStyle(tint(c), 1); g.fillCircle(tx + ox, ty, w / 2); g.fillCircle(b.x + ox, b.y, w / 2);
    }
    if (hurt > 0) { g.fillStyle(0xffffff, 0.4 * hurt); g.fillCircle(tx, ty, r); }
    if (i % 3 === 1) leafPair(g, tint, tx, ty - r, 3.8, -Math.PI / 2 + Math.sin(t * 2 + i) * 0.2, 1, i % 2 === 0);
  }
  for (const z of [h * 0.3, h * 0.78]) rootStrand(g, tint, at(-L / 2, 0, z), at(L / 2, 0, z), 4.5, 4.5, 5, 1);
  // Sap lights the splits as it gives way.
  const cracks = Math.ceil((1 - hp) * 9);
  for (let i = 0; i < cracks; i++) {
    const p = at((wjit(9, i) - 0.5) * L * 0.95, 0, wjit(9, i + 9) * h * 0.7);
    for (const [w, c] of [[4, WOOD.ink], [1.6, WOOD.amberLit]] as const) { g.lineStyle(w, tint(c), 1); g.lineBetween(p.x - 3, p.y - 7, p.x + 2, p.y - 1); g.lineBetween(p.x + 2, p.y - 1, p.x - 2, p.y + 6); }
  }
  // What it has left, along its foot.
  const e = (u: number): Pt => at(u, 0, -11);
  if (up >= 1) {
    const a = e(-L * 0.35), b = e(L * 0.35);
    g.lineStyle(5, 0x000000, 0.55); g.lineBetween(a.x, a.y, b.x, b.y);
    const m = e(-L * 0.35 + L * 0.7 * hp); g.lineStyle(3, tint(hp > 0.35 ? WOOD.leafLit : WOOD.amberLit), 1); g.lineBetween(a.x, a.y, m.x, m.y);
  }
}

