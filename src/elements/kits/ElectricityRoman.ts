import Phaser from 'phaser';
import { ArmHold, ArmPose, AvatarSpec, BaseAvatar, TAU } from './ElementVisuals';
import {
  BoltTones, ELECTRIC, ElectricColorFn, ElectricityFx, LIVE_TONES, Pt, boltLayered, boltPoints,
} from './ElectricityVisuals';
import type { MasterLook } from './mastery/Brush';
import { electricityMaster } from './mastery/Looks1';

/**
 * Electricity's Roman half: the soldier (Spartan helmet and breastplate, toga, Zeus Spear) and
 * everything his abilities put on the field. All of it is painted into caller-owned Graphics.
 */

type G = Phaser.GameObjects.Graphics;

export const ROMAN = {
  bronze: 0xb8813a,
  bronzeLit: 0xe8b868,
  bronzeDark: 0x6a4418,
  gold: 0xffc42e,
  goldLit: 0xfff0a0,
  goldDark: 0x9a6a10,
  toga: 0xf4efe2,
  togaShade: 0xc9bfae,
  crimson: 0xb0202a,
  crimsonDark: 0x6e1018,
  azure: 0x2b62c8,
  azureDark: 0x15306e,
  leather: 0x5a3018,
  wood: 0x7a4e24,
  /** The pale yellow of a conduit's aura. */
  aura: 0xfff6a8,
} as const;

/** Thread of gold: Theseus' Binds. */
const CORD_TONES: BoltTones = { shell: ROMAN.goldDark, glow: ROMAN.goldDark, body: ROMAN.gold, hot: ROMAN.goldLit, core: ELECTRIC.white };
/** The orange afterburn. */
const EMBER_TONES: BoltTones = { shell: 0x331000, glow: 0x993300, body: ELECTRIC.ember, hot: ELECTRIC.flare, core: ELECTRIC.neon };

const poly = (g: G, pts: Pt[], stroke = false): void => {
  const v = pts.map((p) => new Phaser.Geom.Point(p.x, p.y));
  g.fillPoints(v, true);
  if (stroke) g.strokePoints(v, true);
};

// ── Zeus Spear ───────────────────────────────────────────────────────────────

/** The spear, centred on (cx, cy): ash shaft, bronze fittings, butt spike, and a lightning bolt for a tip. */
export function drawZeusSpear(
  g: G, tint: ElectricColorFn, tones: BoltTones, cx: number, cy: number, ang: number, half: number, a: number, gold: boolean,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (u: number, v: number): Pt => ({ x: cx + c * u - s * v, y: cy + s * u + c * v });
  const metal = gold ? ROMAN.gold : ROMAN.bronze;
  const lit = gold ? ROMAN.goldLit : ROMAN.bronzeLit;
  const line = (u0: number, u1: number, w: number, col: number, v = 0): void => {
    const p = at(u0, v), q = at(u1, v);
    g.lineStyle(w, tint(col), a);
    g.lineBetween(p.x, p.y, q.x, q.y);
  };
  line(-half, half - 14, 3.6, ELECTRIC.tar);
  line(-half, half - 14, 2.2, gold ? ROMAN.goldDark : ROMAN.wood);
  line(-half, half - 14, 0.8, lit, -0.6);
  // Grip binding and collar.
  line(-5, 4, 3.4, ROMAN.leather);
  line(half - 18, half - 13, 4.6, metal);
  // Butt spike.
  g.fillStyle(tint(metal), a);
  poly(g, [at(-half - 7, 0), at(-half + 1, -2.2), at(-half + 1, 2.2)]);
  // The tip: a jagged bolt, not a leaf.
  const tip = [at(half - 14, -3.4), at(half - 4, -4.6), at(half - 6, -0.9), at(half + 4, -2.6), at(half + 14, 0.6),
    at(half + 1, 2.6), at(half + 2, 0.8), at(half - 9, 3.8), at(half - 7, 1)];
  g.fillStyle(tint(tones.glow), a * 0.35);
  const m = at(half, 0);
  g.fillCircle(m.x, m.y, 11);
  g.fillStyle(tint(tones.hot), a);
  g.lineStyle(1.2, tint(tones.shell), a * 0.8);
  poly(g, tip, true);
  g.lineStyle(1.3, tint(tones.core), a);
  const p0 = at(half - 11, 0.4), p1 = at(half - 3, -1.6), p2 = at(half + 1, 0.4), p3 = at(half + 10, 0.3);
  g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.lineTo(p3.x, p3.y); g.strokePath();
}

// ── Battery ──────────────────────────────────────────────────────────────────

/** The battery beside the body: five cells between bronze column caps, and two more stacked on top while overcharged. */
export function drawBattery(
  g: G, tint: ElectricColorFn, tones: BoltTones, x: number, y: number, charge: number, max: number, t: number, draining: boolean, gold: boolean, a: number,
): void {
  const w = 11, h = 7, gap = 2;
  const cells = Math.max(max, Math.ceil(charge - 0.001));
  const bottom = y + (max * (h + gap)) / 2;
  const top = bottom - cells * (h + gap);
  const metal = gold ? ROMAN.gold : ROMAN.bronze;
  const jx = draining ? (Math.random() - 0.5) * 1.4 : 0;
  const l = x - w / 2 + jx;
  if (charge >= 1) {
    g.fillStyle(tint(tones.glow), a * (0.14 + 0.05 * Math.sin(t * 5)));
    g.fillRoundedRect(l - 5, top - 5, w + 10, bottom - top + 8, 6);
  }
  g.fillStyle(tint(ELECTRIC.tar), a * 0.88);
  g.fillRoundedRect(l - 2.5, top - 1, w + 5, bottom - top + 1, 3);
  // Column caps and terminal.
  g.fillStyle(tint(metal), a);
  g.fillRect(l - 4, top - 3.5, w + 8, 3);
  g.fillRect(l - 4, bottom, w + 8, 3);
  g.fillRect(l + w / 2 - 2, top - 6, 4, 3);
  for (let i = 0; i < cells; i++) {
    const cy = bottom - (i + 1) * (h + gap) + gap;
    const k = Phaser.Math.Clamp(charge - i, 0, 1);
    g.fillStyle(tint(tones.shell), a * 0.9);
    g.fillRect(l, cy, w, h);
    if (k <= 0) continue;
    const over = i >= max;
    g.fillStyle(tint(over ? ELECTRIC.pale : k >= 1 ? tones.hot : tones.body), a * (k >= 1 ? 1 : 0.65));
    g.fillRect(l, cy + h * (1 - k), w, h * k);
    if (k >= 1) {
      g.fillStyle(tint(tones.core), a * 0.75);
      g.fillRect(l + 1, cy + 1, w - 2, 1.4);
    }
  }
  if (draining || charge > max + 0.05) {
    boltLayered(g, tint, tones, boltPoints(l - 2, bottom, l + w + 2, top, { segments: 6, amplitude: 7 }), 1.3, a * 0.8, { nodes: false });
  }
}

// ── Conduit ──────────────────────────────────────────────────────────────────

export interface ConduitView {
  x: number; y: number; seed: number; t: number;
  /** 0→1 as it drives in. */
  born: number;
  charges: number;
  /** 0–1 of its life left. */
  life: number;
  /** Shock Seek: aura radius, or 0. */
  aura: number;
  /** Theseus' field: 0–1 while it runs. */
  field: number;
  fieldR: number;
  gold: boolean;
}

export function drawConduit(ground: G, g: G, tint: ElectricColorFn, tones: BoltTones, v: ConduitView): void {
  const { x, y, t } = v;
  const a = Math.min(1, v.life * 8);
  if (v.aura > 0) {
    ground.fillStyle(tint(ROMAN.aura), 0.07 * a);
    ground.fillCircle(x, y, v.aura);
    // A Greek-key rim: dashes stepping in and out as they turn.
    const n = 28;
    for (let i = 0; i < n; i++) {
      const p = (i / n) * TAU + t * 0.25, q = p + TAU / n * 0.55;
      const r = v.aura - (i % 2 ? 5 : 0);
      ground.lineStyle(1.8, tint(ROMAN.aura), 0.42 * a);
      ground.lineBetween(x + Math.cos(p) * r, y + Math.sin(p) * r, x + Math.cos(q) * r, y + Math.sin(q) * r);
    }
  }
  if (v.field > 0) {
    ground.fillStyle(tint(tones.glow), 0.16 * v.field);
    ground.fillCircle(x, y, v.fieldR);
    for (let i = 0; i < 7; i++) {
      const p = t * 1.3 + (i / 7) * TAU;
      const r = v.fieldR * (0.75 + 0.25 * Math.sin(t * 5 + i * 2));
      boltLayered(g, tint, CORD_TONES, boltPoints(x, y - 14, x + Math.cos(p) * r, y + Math.sin(p) * r), 2, 0.75 * v.field, { nodes: false });
    }
  }
  // Scorched, cracked ground where it went in.
  ground.fillStyle(0x000000, 0.3 * a);
  ground.fillEllipse(x, y + 2, 34, 14);
  for (let i = 0; i < 6; i++) {
    const p = v.seed + (i / 6) * TAU;
    const len = 11 + ((i * 7 + v.seed * 13) % 8);
    ground.lineStyle(1.6, tint(tones.hot), (0.35 + 0.3 * Math.sin(t * 6 + i)) * a);
    ground.lineBetween(x + Math.cos(p) * 3, y + 2 + Math.sin(p) * 1.4, x + Math.cos(p) * len, y + 2 + Math.sin(p) * len * 0.42);
  }
  const lean = Math.PI / 2 + Math.sin(v.seed * 5) * 0.16;
  const drop = (1 - v.born) * -120;
  const cx = x - Math.cos(lean) * 24, cy = y - Math.sin(lean) * 24 + drop;
  drawZeusSpear(g, tint, tones, cx, cy, lean, 24, a, v.gold);
  // Stored charges circle the shaft.
  for (let i = 0; i < v.charges; i++) {
    const p = t * 4 + (i / Math.max(1, v.charges)) * TAU;
    const px = cx + Math.cos(p) * 13, py = cy - 8 + Math.sin(p) * 5;
    g.fillStyle(tint(tones.glow), 0.45 * a);
    g.fillCircle(px, py, 6);
    g.fillStyle(tint(tones.core), a);
    g.fillCircle(px, py, 2.4);
  }
  if (v.charges > 0 || Math.random() < 0.12) {
    boltLayered(g, tint, tones, boltPoints(x, y, cx, cy - 26, { segments: 6, amplitude: 6 + v.charges * 2 }), 1.6, 0.85 * a, { nodes: false });
  }
}

/** Where a strike is about to land: a closing ring of laurel ticks. */
export function drawStrikeMark(g: G, tint: ElectricColorFn, tones: BoltTones, x: number, y: number, r: number, k: number, t: number): void {
  g.lineStyle(2, tint(tones.hot), 0.35 + 0.5 * k);
  g.strokeCircle(x, y, r * (1.5 - 0.5 * k));
  for (let i = 0; i < 10; i++) {
    const p = (i / 10) * TAU + t;
    const q = r * (1.5 - 0.5 * k);
    g.fillStyle(tint(tones.core), 0.3 + 0.6 * k);
    g.fillEllipse(x + Math.cos(p) * q, y + Math.sin(p) * q, 7, 3);
  }
}

// ── Lightning Ball ───────────────────────────────────────────────────────────

/** An unstable orb in a cage of arcs. `power` (0–1) is how far it was charged: more wires, hotter core. */
export function drawLightningBall(
  g: G, tint: ElectricColorFn, tones: BoltTones, x: number, y: number, radius: number, t: number, power: number, reach = 0,
): void {
  if (reach > 0) {
    g.lineStyle(1.4, tint(tones.hot), 0.2 + 0.08 * Math.sin(t * 6));
    g.strokeCircle(x, y, reach);
    g.fillStyle(tint(tones.glow), 0.05);
    g.fillCircle(x, y, reach);
  }
  const beat = 0.86 + 0.14 * Math.sin(t * 11);
  g.fillStyle(tint(tones.glow), 0.18);
  g.fillCircle(x, y, radius * 2.1 * beat);
  g.fillStyle(tint(tones.shell), 0.5);
  g.fillCircle(x, y, radius * 1.15);
  g.fillStyle(tint(tones.body), 0.8);
  g.fillCircle(x, y, radius * 0.85 * beat);
  g.fillStyle(tint(tones.hot), 0.9);
  g.fillCircle(x, y, radius * 0.52 * beat);
  g.fillStyle(tint(tones.core), 0.65 + 0.35 * Math.sin(t * 17));
  g.fillCircle(x, y, radius * 0.24);
  const wires = 3 + Math.round(power * 4);
  for (let i = 0; i < wires; i++) {
    const p = t * (1.4 + (i % 3) * 0.4 + power) + (i / wires) * TAU;
    const r = radius * (1.05 + 0.25 * Math.sin(t * 3 + i));
    boltLayered(g, tint, tones,
      boltPoints(x + Math.cos(p) * r, y + Math.sin(p) * r, x - Math.cos(p) * r, y - Math.sin(p) * r, { segments: 5, amplitude: radius * 0.5 }),
      1.4 + power * 0.8, 0.75, { nodes: false });
  }
}

// ── Sparks ───────────────────────────────────────────────────────────────────

/** One discharge spark: a hot bead dragging the jagged path it just jumped along. */
export function drawSpark(g: G, tint: ElectricColorFn, tones: BoltTones, trail: Pt[], x: number, y: number, a: number): void {
  let px = x, py = y;
  for (let i = trail.length - 1; i >= 0; i--) {
    const k = (i + 1) / trail.length;
    g.lineStyle(3.2 * k, tint(tones.body), a * 0.4 * k);
    g.lineBetween(px, py, trail[i].x, trail[i].y);
    g.lineStyle(1.3 * k, tint(tones.core), a * 0.9 * k);
    g.lineBetween(px, py, trail[i].x, trail[i].y);
    px = trail[i].x; py = trail[i].y;
  }
  g.fillStyle(tint(tones.glow), a * 0.45);
  g.fillCircle(x, y, 6);
  g.fillStyle(tint(tones.hot), a);
  g.fillCircle(x, y, 3.2);
  g.fillStyle(tint(tones.core), a);
  g.fillCircle(x, y, 1.5);
}

// ── Status on bodies ─────────────────────────────────────────────────────────

/** A body holding `n` shocks: arcs crawling round it, more of them the more it holds. */
export function drawShocked(g: G, tint: ElectricColorFn, tones: BoltTones, x: number, y: number, r: number, n: number, t: number): void {
  const arcs = Math.min(5, 1 + n);
  g.lineStyle(1.6, tint(tones.hot), 0.35 + 0.2 * Math.sin(t * 20));
  g.strokeCircle(x, y, r + 5);
  for (let i = 0; i < arcs; i++) {
    const p = Math.random() * TAU, q = p + 0.8 + Math.random() * 1.2;
    boltLayered(g, tint, tones,
      boltPoints(x + Math.cos(p) * (r + 4), y + Math.sin(p) * (r + 4), x + Math.cos(q) * (r + 4), y + Math.sin(q) * (r + 4), { segments: 4, amplitude: 9 }),
      1.5, 0.9, { nodes: false });
  }
}

export function drawEmberBurn(g: G, tint: ElectricColorFn, x: number, y: number, r: number, n: number, t: number): void {
  for (let i = 0; i < Math.min(6, 1 + n); i++) {
    const k = (t * 1.6 + i * 0.37) % 1;
    const px = x + Math.sin(i * 2.4 + t * 3) * r * 0.9;
    const py = y + r * 0.7 - k * r * 1.9;
    boltLayered(g, tint, EMBER_TONES, boltPoints(px, py, px + (Math.random() - 0.5) * 9, py - 11, { segments: 3, amplitude: 4 }), 1.5, 1 - k, { nodes: false });
  }
}

/** Theseus' cord, from the hand through every body it has hold of, looped round each. */
export function drawCord(g: G, tint: ElectricColorFn, pts: Pt[], t: number, loops: boolean, live: boolean): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1];
    const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const nx = -(q.y - p.y) / d, ny = (q.x - p.x) / d;
    // Two strands twisting round each other.
    const n = Math.max(6, Math.round(d / 9));
    for (const side of [0, Math.PI]) {
      g.lineStyle(2.4, tint(side ? ROMAN.gold : ROMAN.goldDark), 0.95);
      g.beginPath();
      for (let k = 0; k <= n; k++) {
        const u = k / n;
        const o = Math.sin(u * d * 0.16 - t * 14 + side) * 3 * Math.sin(Math.PI * Math.min(1, u * 6));
        const px = p.x + (q.x - p.x) * u + nx * o, py = p.y + (q.y - p.y) * u + ny * o;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.strokePath();
    }
    if (live) boltLayered(g, tint, CORD_TONES, boltPoints(p.x, p.y, q.x, q.y, { amplitude: 9 }), 1.6, 0.75, { nodes: false });
  }
  if (!loops) return;
  for (let i = 1; i < pts.length; i++) {
    for (let k = 0; k < 3; k++) {
      g.lineStyle(2.4, tint(k === 1 ? ROMAN.goldLit : ROMAN.gold), 0.95);
      g.strokeEllipse(pts[i].x, pts[i].y - 8 + k * 8, 48 - Math.abs(k - 1) * 6, 12);
    }
  }
}

/** The mark on the ground under a Flash Step: it tightens as the bolt comes back down. */
export function drawLanding(g: G, tint: ElectricColorFn, tones: BoltTones, x: number, y: number, r: number, k: number, t: number): void {
  g.fillStyle(tint(tones.glow), 0.08 + 0.14 * k);
  g.fillCircle(x, y, r);
  g.lineStyle(2.4, tint(tones.hot), 0.45 + 0.5 * k);
  g.strokeCircle(x, y, r);
  g.strokeCircle(x, y, Math.max(6, r * (1 - k)));
  for (let i = 0; i < 6; i++) {
    const p = (i / 6) * TAU + t * (0.6 + k * 2);
    boltLayered(g, tint, tones,
      boltPoints(x + Math.cos(p) * r, y + Math.sin(p) * r, x + Math.cos(p) * r * (1 - k), y + Math.sin(p) * r * (1 - k), { segments: 5 }),
      1.4, 0.3 + 0.6 * k, { nodes: false });
  }
}

/** The leader feeling its way down to where he is about to land: `k` 0–1 is how far it has got. */
export function drawLeader(g: G, tint: ElectricColorFn, tones: BoltTones, x: number, y: number, k: number): void {
  const top = Math.min(-20, y - 460);
  for (let i = 0; i < 2; i++) {
    const sx = x + (i ? 34 : -22);
    boltLayered(g, tint, tones,
      boltPoints(sx, top, sx + (x - sx) * k, top + (y - top) * k, { amplitude: 16 }),
      1.1 + k * 0.8, (0.2 + 0.4 * k) * (0.5 + Math.random() * 0.5), { branches: 2, nodes: false });
  }
}

// ── The dragon ───────────────────────────────────────────────────────────────

export interface DragonView {
  /** Spine, head first. */
  spine: Pt[];
  ang: number;
  t: number;
  /** 0–1: fades in and out. */
  a: number;
  charges: number;
  /** A shimmer under Space range. */
  ridable: boolean;
}

/** A lightning dragon of the long, wingless kind: one rippling ribbon with a head on it. */
export function drawDragon(g: G, tint: ElectricColorFn, tones: BoltTones, v: DragonView): void {
  const { t, a } = v;
  const n = v.spine.length;
  if (n < 3) return;
  const tan = (i: number): number => {
    const p = v.spine[Math.max(0, i - 1)], q = v.spine[Math.min(n - 1, i + 1)];
    return Math.atan2(p.y - q.y, p.x - q.x);
  };
  const width = (i: number): number => {
    const u = i / (n - 1);
    return 3 + 11 * Math.pow(1 - u, 0.65) * (i < 3 ? 0.78 + i * 0.07 : 1);
  };
  const edge = (i: number, side: number, k = 1): Pt => {
    const h = tan(i), w = width(i) * k;
    return { x: v.spine[i].x - Math.sin(h) * w * side, y: v.spine[i].y + Math.cos(h) * w * side };
  };
  const ribbon = (l: number, r: number): Pt[] => {
    const out: Pt[] = [];
    for (let i = 0; i < n; i++) out.push(edge(i, 1, l));
    for (let i = n - 1; i >= 0; i--) out.push(edge(i, 1, r));
    return out;
  };
  // Strip by strip: a coiled ribbon is a self-crossing polygon, which fills badly as one.
  const strips = (l: number, r: number, col: number, al: number): void => {
    const rb = ribbon(l, r);
    g.fillStyle(tint(col), al);
    for (let i = 0; i < n - 1; i++) poly(g, [rb[i], rb[i + 1], rb[2 * n - 2 - i], rb[2 * n - 1 - i]]);
  };
  // Shadow on the floor.
  g.fillStyle(0x000000, 0.16 * a);
  for (let i = 0; i < n; i += 2) g.fillEllipse(v.spine[i].x + 6, v.spine[i].y + 30, width(i) * 2.2, width(i));
  strips(1.55, -1.55, tones.glow, 0.13 * a);
  // Legs, two pairs, trailing.
  for (const at of [Math.round(n * 0.22), Math.round(n * 0.58)]) {
    for (const side of [-1, 1]) {
      const p = edge(at, side, 0.8);
      const h = tan(at) + Math.PI - side * (1 + 0.25 * Math.sin(t * 5 + at));
      const kx = p.x + Math.cos(h) * 12, ky = p.y + Math.sin(h) * 12;
      g.lineStyle(5, tint(tones.shell), a);
      g.lineBetween(p.x, p.y, kx, ky);
      g.lineStyle(3, tint(tones.body), a);
      g.lineBetween(p.x, p.y, kx, ky);
      for (const c of [-0.6, 0, 0.6]) {
        g.lineStyle(1.6, tint(ELECTRIC.pale), a);
        g.lineBetween(kx, ky, kx + Math.cos(h + c) * 6, ky + Math.sin(h + c) * 6);
      }
    }
  }
  strips(1.16, -1.16, tones.shell, a);
  strips(1, -1, tones.body, a);
  strips(0.45, -0.75, tones.hot, a * 0.9);
  // Belly plates and dorsal fins.
  for (let i = 2; i < n - 1; i++) {
    const p = edge(i, 1, 0.95), q = edge(i, 1, 0.3);
    g.lineStyle(1.2, tint(tones.shell), 0.55 * a);
    g.lineBetween(p.x, p.y, q.x, q.y);
    if (i % 2) continue;
    const h = tan(i), b = edge(i, -1, 0.9);
    const len = width(i) * 0.95 * (1 + 0.15 * Math.sin(t * 8 - i));
    g.fillStyle(tint(i % 4 ? tones.core : ROMAN.gold), a);
    poly(g, [
      { x: b.x + Math.cos(h) * 5, y: b.y + Math.sin(h) * 5 },
      { x: b.x - Math.cos(h) * 4, y: b.y - Math.sin(h) * 4 },
      { x: b.x + Math.sin(h) * len - Math.cos(h) * len * 0.7, y: b.y - Math.cos(h) * len - Math.sin(h) * len * 0.7 },
    ]);
  }
  // Tail: a tuft of forked bolts.
  const tail = v.spine[n - 1], th = tan(n - 1) + Math.PI;
  for (const o of [-0.5, 0, 0.5]) {
    const len = 24 + 5 * Math.sin(t * 9 + o * 4);
    boltLayered(g, tint, tones, boltPoints(tail.x, tail.y, tail.x + Math.cos(th + o) * len, tail.y + Math.sin(th + o) * len, { segments: 4 }), 2.4, a, { nodes: false });
  }
  // Current running nose to tail; harder when it is storing shocks.
  const runs = 1 + v.charges * 2;
  for (let k = 0; k < runs; k++) {
    const i = Math.floor(((t * 0.9 + k / runs) % 1) * (n - 4));
    const p = edge(i, -1, 1.2), q = edge(i + 3, 1, 1.2);
    boltLayered(g, tint, tones, boltPoints(p.x, p.y, q.x, q.y, { segments: 5, amplitude: 8 }), 1.7, a, { nodes: false });
  }
  if (v.ridable) {
    g.lineStyle(1.8, tint(ELECTRIC.white), (0.4 + 0.3 * Math.sin(t * 7)) * a);
    for (let i = 3; i < n - 3; i += 3) {
      const p = edge(i, 1, 1.5), q = edge(i + 1, 1, 1.5);
      g.lineBetween(p.x, p.y, q.x, q.y);
    }
  }

  // ── Head ──
  const hd = v.spine[0], c = Math.cos(v.ang), s = Math.sin(v.ang);
  // Keep the crown up whichever way it flies.
  const f = c >= 0 ? 1 : -1;
  const at = (u: number, w: number): Pt => ({ x: hd.x + c * u - s * w * f, y: hd.y + s * u + c * w * f });
  const jaw = 5 + 1.5 * Math.sin(t * 6);
  // Mane.
  for (let i = 0; i < 7; i++) {
    const w = -13 + i * 4.3;
    const len = 15 + 4 * Math.sin(t * 7 + i);
    g.fillStyle(tint(i % 2 ? tones.core : tones.hot), a);
    poly(g, [at(-4, w - 2.6), at(-4, w + 2.6), at(-4 - len, w * 1.35)]);
  }
  // Lower jaw, then the ball it carries, then the skull over it.
  g.fillStyle(tint(tones.body), a);
  g.lineStyle(1.8, tint(tones.shell), a);
  poly(g, [at(0, 6), at(12, 7 + jaw * 0.6), at(27, 7 + jaw), at(25, 11 + jaw), at(8, 13), at(-3, 10)], true);
  const mouth = at(28, 5);
  drawLightningBall(g, tint, tones, mouth.x, mouth.y, 9, t, 0.6);
  g.fillStyle(tint(tones.hot), a);
  g.lineStyle(1.8, tint(tones.shell), a);
  poly(g, [at(-8, 9), at(-9, -6), at(-1, -13), at(9, -11), at(17, -6), at(30, -6), at(34, -2), at(30, 2), at(12, 3), at(5, 9)], true);
  for (const u of [16, 21, 26]) {
    g.fillStyle(tint(ELECTRIC.white), a);
    poly(g, [at(u, 1), at(u + 3.4, 1), at(u + 1.7, 6)]);
  }
  // Nostril, brow, eye.
  const no = at(29, -3), ey = at(6, -4.5);
  g.fillStyle(tint(tones.shell), a);
  g.fillCircle(no.x, no.y, 1.4);
  g.fillStyle(tint(ELECTRIC.white), a);
  g.fillCircle(ey.x, ey.y, 4.6);
  const pu = at(7.6, -4.2);
  g.fillStyle(tint(ELECTRIC.tar), a);
  g.fillCircle(pu.x, pu.y, 2.3);
  const b0 = at(0, -9.5), b1 = at(12, -7.5);
  g.lineStyle(2.4, tint(tones.shell), a);
  g.lineBetween(b0.x, b0.y, b1.x, b1.y);
  // Antlers of lightning.
  for (const [u, w, du, dw] of [[-3, -11, -19, -17], [2, -12, -9, -20]] as const) {
    const p = at(u, w), q = at(u + du, w + dw), m = at(u + du * 0.5, w + dw * 0.5), e = at(u + du * 0.5 - 7, w + dw * 0.5 + 3);
    g.lineStyle(3.4, tint(tones.shell), a);
    g.lineBetween(p.x, p.y, q.x, q.y);
    g.lineStyle(2, tint(ELECTRIC.pale), a);
    g.lineBetween(p.x, p.y, q.x, q.y);
    g.lineBetween(m.x, m.y, e.x, e.y);
  }
  // Whiskers, streaming.
  for (const side of [0, 1]) {
    g.lineStyle(1.7, tint(tones.core), a);
    g.beginPath();
    const w0 = side ? 4 : -4;
    for (let k = 0; k <= 9; k++) {
      const u = k / 9;
      const p = at(29 - u * 44, w0 + (side ? 1 : -1) * u * 14 + Math.sin(u * 7 - t * 9 + side) * 5 * u);
      if (k === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
    }
    g.strokePath();
  }
}

// ── The soldier ──────────────────────────────────────────────────────────────

const ROMAN_AVATAR: AvatarSpec = {
  hands: [
    { r: 9.5, color: ELECTRIC.amber, alpha: 0.24 },
    { r: 6.6, color: ELECTRIC.current, alpha: 1 },
    { r: 4.2, color: ELECTRIC.volt, alpha: 1 },
    { r: 1.6, color: ELECTRIC.white, alpha: 1, ox: -1.8, oy: -1.9 },
  ],
  eyeWhite: ELECTRIC.white,
  eyePupil: ELECTRIC.tar,
  squash: { div: 13, x: 0.45, y: 0.26 },
};

/**
 * Electricity's character: a body of live current in Spartan harness — a crested Corinthian helmet
 * with a T-slit for the eyes, a muscled bronze breastplate over leather strips, a toga pinned at the
 * left shoulder and streaming behind him — with a Zeus Spear in his right hand. Mastery turns the
 * bronze to gold, the horsehair crest to standing lightning, and sets arcs crawling over the plate.
 */
export class ElectricityAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = electricityMaster;

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    if (layer === 'extras') this.drawBolts(g, x, y, alpha);
  }
  /** Whether he has a spear ready: 0 (empty-handed) to 1. Written by the kit off the battery. */
  spear = 1;
  /** Shocks held in his own body. */
  held = 0;
  private fx: ElectricityFx;
  private tones: BoltTones;
  private rival: boolean;
  /** Which way the crest sweeps, eased so a turn swings it round. */
  private turn = 1;
  private lastX = 0;
  private drag = 0;

  constructor(scene: Phaser.Scene, tint: ElectricColorFn, tones: BoltTones = LIVE_TONES, depth = 6) {
    super(scene, tint, depth, ROMAN_AVATAR);
    this.fx = new ElectricityFx(scene, tint);
    this.tones = tones;
    this.rival = tones !== LIVE_TONES;
    if (this.rival) {
      this.forEachHandLayer(1, (l) => l.setFillStyle(this.tint(tones.body), 1));
      this.forEachHandLayer(2, (l) => l.setFillStyle(this.tint(tones.hot), 1));
    }
  }

  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? ELECTRIC.neon : ELECTRIC.white);
    this.forEachHandLayer(0, (l) => { l.setRadius(on ? 13 : 9.5); l.setFillStyle(this.tint(on ? this.tones.hot : ELECTRIC.amber), on ? 0.32 : 0.24); });
    this.forEachHandLayer(1, (l) => { if (on) l.setStrokeStyle(1.8, this.tint(ROMAN.gold), 1); else l.setStrokeStyle(); });
  }

  protected emitTrail(x: number, y: number): void {
    this.fx.sparks(x, y, 2, { speed: 40, size: 1.7, life: 300, fall: 22, depth: 5, tones: this.tones });
  }

  protected extraHoldPose(hold: ArmHold, side: number, idle: ArmPose): ArmPose | null {
    if (hold !== 'brace') return null;
    return { ang: this.facing + side * 0.7, dist: 17 + Math.random() * 2, scale: idle.scale * 1.15 };
  }

  private get metal(): [number, number, number] {
    return this.mastered ? [ROMAN.gold, ROMAN.goldLit, ROMAN.goldDark] : [ROMAN.bronze, ROMAN.bronzeLit, ROMAN.bronzeDark];
  }
  private get plume(): [number, number] {
    return this.rival ? [ROMAN.azure, ROMAN.azureDark] : [ROMAN.crimson, ROMAN.crimsonDark];
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    const dt = Math.max(0.001, delta / 1000);
    const vx = Phaser.Math.Clamp((x - this.lastX) / dt / 220, -1, 1);
    this.lastX = x;
    this.drag += (vx - this.drag) * Math.min(1, dt * 7);
    this.turn += ((Math.cos(this.facing) >= 0 ? 1 : -1) - this.turn) * Math.min(1, dt * 11);
    super.update(delta, x, y, alpha);
  }

  /** The toga's fall, behind the body, and the light he throws on the floor. */
  protected drawGlow(g: G, x: number, y: number, a: number, alpha: number): void {
    const k = this.intensity;
    g.fillStyle(this.tint(this.tones.glow), a * 0.2 * k);
    g.fillEllipse(x, y + 12, 60 * k, 26 * k);
    if (this.mastered) {
      g.lineStyle(1.8, this.tint(ROMAN.gold), a * 0.75);
      g.strokeEllipse(x, y + 16, 68, 22);
      for (let i = 0; i < 4; i++) {
        const p = this.t * 1.1 + (i / 4) * TAU;
        const q = p + 0.9;
        boltLayered(g, this.tint, this.tones,
          boltPoints(x + Math.cos(p) * 34, y + 16 + Math.sin(p) * 11, x + Math.cos(q) * 34, y + 16 + Math.sin(q) * 11, { segments: 4, amplitude: 5 }),
          1.2, a, { nodes: false });
      }
    }
    const lag = -this.drag * 15;
    const w = (o: number, m: number): number => Math.sin(this.t * 3.2 + o) * m;
    const cloth: Pt[] = [
      { x: x - 21, y: y - 3 }, { x: x - 28 + lag * 0.4, y: y + 10 },
      { x: x - 29 + lag + w(0, 2), y: y + 29 }, { x: x - 17 + lag + w(1, 2), y: y + 33 + w(2, 1) },
      { x: x - 6 + lag * 0.9 + w(2, 2), y: y + 30 }, { x: x + 6 + lag * 0.8 + w(3, 2), y: y + 32 },
      { x: x + 17 + lag * 0.7 + w(4, 2), y: y + 27 }, { x: x + 20, y: y + 8 },
    ];
    g.fillStyle(this.tint(ROMAN.togaShade), alpha);
    poly(g, cloth);
    // The hem band.
    g.lineStyle(3, this.tint(this.mastered ? ROMAN.gold : this.plume[0]), alpha);
    g.beginPath();
    g.moveTo(cloth[2].x, cloth[2].y);
    for (let i = 3; i < 7; i++) g.lineTo(cloth[i].x, cloth[i].y);
    g.strokePath();
    g.lineStyle(1.2, this.tint(0x9a917f), alpha * 0.7);
    for (const i of [3, 4, 5]) g.lineBetween(x - 14 + (i - 3) * 11, y + 14, cloth[i].x, cloth[i].y - 3);
  }

  protected drawBody(g: G, x: number, y: number, _a: number, alpha: number): void {
    const [m, lit, dark] = this.metal;
    const T = this.tint;
    // Pteruges: the studded leather strips under the plate.
    for (let i = 0; i < 7; i++) {
      const u = (i - 3) / 3;
      const px = x + u * 14.5, py = y + 21 - Math.abs(u) * 6;
      const sw = -this.drag * 3 + Math.sin(this.t * 4 + i) * 0.6;
      g.fillStyle(T(ROMAN.leather), alpha);
      g.lineStyle(1, T(ELECTRIC.tar), alpha * 0.8);
      poly(g, [{ x: px - 2.4, y: py - 3 }, { x: px + 2.4, y: py - 3 }, { x: px + 2.2 + sw, y: py + 7 }, { x: px - 2.2 + sw, y: py + 7 }], true);
      g.fillStyle(T(lit), alpha);
      g.fillCircle(px + sw * 0.8, py + 4.5, 1.2);
    }
    // The body itself: current, glowing in the helmet's opening.
    g.fillStyle(T(this.tones.shell), alpha);
    g.fillCircle(x, y, 23);
    g.fillStyle(T(this.tones.body), alpha);
    g.fillCircle(x, y, 21.8);
    g.fillStyle(T(this.tones.hot), alpha * 0.92);
    g.fillCircle(x - 1.5, y - 4, 16.5);
    // Breastplate.
    const plate: Pt[] = [{ x: x - 21, y: y + 5 }, { x: x - 8, y: y + 5 }, { x, y: y + 8.5 }, { x: x + 8, y: y + 5 }, { x: x + 21, y: y + 5 }];
    for (let i = 0; i <= 10; i++) {
      const p = 0.09 * Math.PI + (i / 10) * 0.82 * Math.PI;
      plate.push({ x: x + Math.cos(p) * 22.4, y: y + Math.sin(p) * 22.4 });
    }
    g.fillStyle(T(m), alpha);
    g.lineStyle(1.6, T(dark), alpha);
    poly(g, plate, true);
    // Muscles beaten into the bronze.
    g.lineStyle(1.5, T(dark), alpha * 0.85);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(x + s * 7, y + 7.5, 6, s > 0 ? 0.1 : Math.PI * 0.15, s > 0 ? Math.PI * 0.85 : Math.PI * 0.9, false);
      g.strokePath();
    }
    g.lineBetween(x, y + 9, x, y + 21);
    g.lineBetween(x - 5, y + 17.5, x + 5, y + 17.5);
    g.lineStyle(1.3, T(lit), alpha * 0.95);
    g.lineBetween(x + 4, y + 8.5, x + 11, y + 7.5);
    g.lineBetween(x + 14, y + 8, x + 18, y + 8);
    // The toga: over the left shoulder, across the plate, tucked at the right hip.
    g.fillStyle(T(ROMAN.toga), alpha);
    g.lineStyle(1.1, T(ROMAN.togaShade), alpha);
    poly(g, [
      { x: x - 23, y: y - 1 }, { x: x - 15, y: y + 1 }, { x: x - 7, y: y + 7 }, { x: x + 3, y: y + 12 }, { x: x + 14, y: y + 14.5 },
      { x: x + 11, y: y + 19.5 }, { x: x + 1, y: y + 20.5 }, { x: x - 10, y: y + 18.5 }, { x: x - 18, y: y + 13 }, { x: x - 23, y: y + 6 },
    ], true);
    g.lineStyle(1.2, T(ROMAN.togaShade), alpha);
    for (const [ax, ay, bx, by] of [[-20, 3, -1, 16], [-20, 6.5, 2, 18.5], [-16, 3, 6, 15]] as const) g.lineBetween(x + ax, y + ay, x + bx, y + by);
    g.lineStyle(2.4, T(this.mastered ? ROMAN.gold : this.plume[0]), alpha);
    g.beginPath();
    g.moveTo(x - 23, y + 6); g.lineTo(x - 18, y + 13); g.lineTo(x - 10, y + 18.5); g.lineTo(x + 1, y + 20.5); g.lineTo(x + 11, y + 19.5);
    g.strokePath();
    // Fibula.
    g.fillStyle(T(dark), alpha);
    g.fillCircle(x - 17, y + 4, 4);
    g.fillStyle(T(this.mastered ? ELECTRIC.white : lit), alpha);
    g.fillCircle(x - 17, y + 4, 2.7);
  }

  protected drawExtras(g: G, x: number, y: number, a: number, alpha: number): void {
    const [m, lit, dark] = this.metal;
    const T = this.tint;
    this.drawCrest(g, x, y, a, alpha);

    // ── Corinthian helmet ──
    const R = 23.5;
    const dome: Pt[] = [];
    for (let i = 0; i <= 14; i++) {
      const p = Math.PI + (i / 14) * Math.PI;
      dome.push({ x: x + Math.cos(p) * R, y: y - 6 + Math.sin(p) * 20.5 });
    }
    // The brow, dropping to the nose guard.
    const brow: Pt[] = [
      { x: x + 15, y: y - 9.5 }, { x: x + 8, y: y - 11 }, { x: x + 2.6, y: y - 8.5 }, { x: x + 1.7, y: y + 1 }, { x, y: y + 5 },
      { x: x - 1.7, y: y + 1 }, { x: x - 2.6, y: y - 8.5 }, { x: x - 8, y: y - 11 }, { x: x - 15, y: y - 9.5 },
    ];
    g.fillStyle(T(m), alpha);
    g.lineStyle(1.5, T(dark), alpha);
    poly(g, [...dome, ...brow], true);
    for (const s of [-1, 1]) {
      poly(g, [
        { x: x + s * 23.4, y: y - 7 }, { x: x + s * 14.6, y: y - 9.6 }, { x: x + s * 14.8, y: y - 0.5 }, { x: x + s * 6.6, y: y + 4.6 },
        { x: x + s * 4.6, y: y + 12 }, { x: x + s * 9.5, y: y + 16 }, { x: x + s * 17.5, y: y + 11 }, { x: x + s * 22, y: y + 3 },
      ], true);
      // Cheek edging and rivets.
      g.lineStyle(1.3, T(lit), alpha * 0.95);
      g.beginPath();
      g.moveTo(x + s * 16.2, y - 8); g.lineTo(x + s * 16.4, y + 0.4); g.lineTo(x + s * 8.2, y + 5.6); g.lineTo(x + s * 6.6, y + 11.5);
      g.strokePath();
      g.fillStyle(T(lit), alpha);
      g.fillCircle(x + s * 19.5, y - 3, 1.2);
      g.fillCircle(x + s * 17.5, y + 5, 1.2);
      g.fillStyle(T(m), alpha);
      g.lineStyle(1.5, T(dark), alpha);
    }
    // Brow ridge and the light on the dome.
    g.lineStyle(2, T(lit), alpha);
    g.beginPath();
    g.moveTo(x - 20, y - 11); g.lineTo(x - 8, y - 13.4); g.lineTo(x, y - 10.4); g.lineTo(x + 8, y - 13.4); g.lineTo(x + 20, y - 11);
    g.strokePath();
    g.lineStyle(2.2, T(this.mastered ? ELECTRIC.white : lit), alpha * 0.7);
    g.beginPath();
    g.arc(x, y - 6, 18, Math.PI * 1.17, Math.PI * 1.38, false);
    g.strokePath();

    if (this.mastered) {
      // A laurel on the brow and arcs over the gold.
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const px = x + s * (6 + i * 4.3), py = y - 16.5 + i * 0.6;
          g.fillStyle(T(i % 2 ? ELECTRIC.neon : ELECTRIC.white), alpha);
          poly(g, [{ x: px - s * 2.4, y: py + 1.4 }, { x: px + s * 0.6, y: py - 3.2 }, { x: px + s * 3.4, y: py - 0.6 }]);
        }
      }
      if (Math.random() < 0.6) {
        const p = Math.random() * TAU, q = p + 1.2;
        boltLayered(g, T, this.tones,
          boltPoints(x + Math.cos(p) * 23, y + Math.sin(p) * 21, x + Math.cos(q) * 23, y + Math.sin(q) * 21, { segments: 5, amplitude: 9 }),
          1.6, alpha * 0.9, { nodes: false });
      }
    }

    this.drawBolts(g, x, y, alpha);
  }

  private drawBolts(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const T = this.tint;
    // Spear in the right hand, levelled along the aim.
    if (this.spear > 0.05) {
      const hx = this.armX[1], hy = this.armY[1];
      drawZeusSpear(g, T, this.tones, hx + Math.cos(this.facing) * 7, hy + Math.sin(this.facing) * 7, this.facing, 25, alpha * this.spear, this.mastered);
    }
    for (let i = 0; i < Math.min(6, this.held); i++) {
      const p = this.t * 5 + (i / Math.max(1, this.held)) * TAU;
      const px = x + Math.cos(p) * 32, py = y + Math.sin(p) * 13;
      boltLayered(g, T, this.tones, boltPoints(px, py, px - Math.cos(p + 0.6) * 9, py - Math.sin(p + 0.6) * 5, { segments: 3 }), 1.8, alpha, { nodes: false });
    }
  }

  /** Horsehair, swept back off the way he faces; mastered, it is standing lightning. */
  private drawCrest(g: G, x: number, y: number, a: number, alpha: number): void {
    const T = this.tint;
    const [hair, deep] = this.plume;
    const n = 13;
    const roots: Pt[] = [];
    const tips: Pt[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      // Front of the dome (0) over the top to the nape (1).
      const p = -Math.PI * (0.3 + u * 0.62);
      const cx = Math.cos(p) * this.turn, cy = Math.sin(p);
      roots.push({ x: x + cx * 22, y: y - 6 + cy * 19 });
      const len = (9 + 9 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.12)) + 5 * u) * (this.mastered ? 1.25 : 1);
      const back = (0.2 + 0.7 * u) * -this.turn;
      const wave = Math.sin(this.t * 5 - i * 0.5) * 1.6;
      tips.push({ x: x + cx * (22 + len) + back * 8 - this.drag * 7 * u + wave, y: y - 6 + cy * (19 + len) + u * 4 });
    }
    g.fillStyle(T(this.mastered ? this.tones.hot : hair), alpha);
    g.lineStyle(1.4, T(this.mastered ? this.tones.body : deep), alpha);
    for (let i = 0; i < n; i++) poly(g, [roots[i], tips[i], tips[i + 1], roots[i + 1]]);
    for (let i = 0; i <= n; i++) {
      g.lineStyle(i % 2 ? 1 : 1.6, T(this.mastered ? (i % 2 ? this.tones.core : this.tones.body) : deep), alpha * 0.85);
      g.lineBetween(roots[i].x, roots[i].y, tips[i].x, tips[i].y);
    }
    if (this.mastered) {
      for (let i = 1; i < n; i += 3) {
        const q = tips[i], r = roots[i];
        boltLayered(g, T, this.tones, boltPoints(r.x, r.y, q.x + (q.x - r.x) * 0.45, q.y + (q.y - r.y) * 0.45, { segments: 4, amplitude: 4 }), 1.8, a * 1.2, { nodes: false });
      }
    }
    // The holder it is set in.
    g.lineStyle(3.4, T(this.metal[2]), alpha);
    g.beginPath();
    roots.forEach((r, i) => (i ? g.lineTo(r.x, r.y) : g.moveTo(r.x, r.y)));
    g.strokePath();
  }
}
