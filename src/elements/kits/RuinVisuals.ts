import Phaser from 'phaser';
import { ArmGesture, AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { ruinMaster } from './mastery/Looks3';

/**
 * Everything Ruin draws.
 *
 * The element is decay with a point on it, so every primitive here is built out of two things
 * and nothing else: a *spike* (tapered, barbed, never a clean cone) and a *crack* (a jagged
 * polyline that forks and thins as it runs). The wedge you throw is a spike; the skewer is a
 * spike; the F ring is a circle of spikes coming up through cracked ground; the character's
 * back is a row of them and his frame is cracked from crown to feet.
 *
 * The other rule: nothing Ruin owns has a smooth edge or a full-strength fill. Metal is drawn
 * dark and pitted, the red is a dry brick red rather than a hot one, and every silhouette gets
 * a bite taken out of it somewhere. If a shape looks intact, it isn't Ruin's.
 */

export type RuinColorFn = ColorFn;

export const RUI = {
  /** The dark under everything — pits, sockets, the inside of a crack. */
  voidDark: 0x140a09,
  ash: 0x3a2422,
  /** Pitted iron: the skewer's shaft, the padlock's body. */
  iron: 0x6b524a,
  rust: 0xa4552a,
  ember: 0xe07a33,
  /** The element colour — a dry brick red, not a hot one. */
  red: 0xc4392c,
  blood: 0x8f1f18,
  bright: 0xff6a4d,
  bone: 0xe6d8cf,
  /** Unstoppable Decay's sickly ochre — the one colour that isn't red. */
  decay: 0xb08a3a,
  /** Bedrock showing through a ruin crack, a shade colder than the iron. */
  stone: 0x574a49,
  /** Ruinic energy: the seam along a crack, the core of a charged crystal, the lightning. */
  ancient: 0x7fd6b4,
  /** The ruin crystals, and everything thrown out of one when it goes off. */
  ruby: 0xd8203c,
};

/** Deterministic 0–1 noise, so anything that has to break the same way every frame can. */
export function jitter(seed: number, i: number): number {
  const v = Math.sin(seed * 71.3 + i * 197.7) * 24137.351;
  return v - Math.floor(v);
}

/** Local (along-axis, across-axis) → world, for a shape rotated to `ang` about (x, y). */
function pt(x: number, y: number, ca: number, sa: number, u: number, v: number): Phaser.Geom.Point {
  return new Phaser.Geom.Point(x + ca * u - sa * v, y + sa * u + ca * v);
}

// ── Primitives ────────────────────────────────────────────────────────────

/**
 * A rusted spike, root at (x, y) and point out along `ang`.
 *
 * Not a triangle: the two flanks are sampled independently off `seed` so the silhouette is
 * bitten and uneven, and `barbs` hangs backward-facing hooks off the shaft. `wear` (0–1)
 * eats the metal — at 1 the flanks are ragged and the rust bleeds most of the way to the tip.
 */
export function rustySpike(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, ang: number,
  len: number, halfWidth: number, alpha: number,
  { seed = 0, wear = 0.5, barbs = 2, color = RUI.iron } = {},
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const P = (u: number, v: number) => pt(x, y, ca, sa, u, v);
  const steps = 6;

  const flank = (side: number): Phaser.Geom.Point[] => {
    const out: Phaser.Geom.Point[] = [];
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      // Taper is quadratic so the point stays needle-thin while the root stays broad.
      const w = halfWidth * (1 - s) * (1 - s * 0.35);
      const bite = (jitter(seed + side * 13, i) - 0.5) * halfWidth * 0.7 * wear * (1 - s * 0.6);
      out.push(P(len * s, side * (w + bite)));
    }
    return out;
  };

  const outline = [...flank(-1), ...flank(1).reverse()];

  // Cast shadow, offset down the screen rather than along the spike — the shaft floats above
  // whatever it is over.
  g.fillStyle(tint(RUI.voidDark), alpha * 0.5);
  g.fillPoints(outline.map((p) => new Phaser.Geom.Point(p.x, p.y + 3)), true);

  g.fillStyle(tint(color), alpha * 0.95);
  g.fillPoints(outline, true);

  // Rust bleeding up from the root, and a lit edge along one flank only.
  g.fillStyle(tint(RUI.rust), alpha * 0.55);
  g.fillPoints([...flank(-1).slice(0, 4), ...flank(1).slice(0, 4).reverse()], true);
  g.lineStyle(1.4, tint(RUI.bone), alpha * 0.35);
  const lit = flank(-1);
  for (let i = 1; i < lit.length; i++) g.lineBetween(lit[i - 1].x, lit[i - 1].y, lit[i].x, lit[i].y);

  // Pitting: holes eaten clean through the metal.
  g.fillStyle(tint(RUI.voidDark), alpha * 0.65);
  for (let i = 0; i < 4; i++) {
    const s = 0.12 + jitter(seed, 40 + i) * 0.6;
    const p = P(len * s, (jitter(seed, 50 + i) - 0.5) * halfWidth * (1 - s));
    g.fillCircle(p.x, p.y, (0.6 + jitter(seed, 60 + i) * 1.4) * (halfWidth / 8));
  }

  // Barbs — hooks raked backward, so the thing reads as impossible to pull out.
  for (let i = 0; i < barbs; i++) {
    const s = 0.34 + (i / Math.max(1, barbs)) * 0.42;
    const side = i % 2 === 0 ? 1 : -1;
    const w = halfWidth * (1 - s);
    const root = P(len * s, side * w);
    const tip = P(len * (s - 0.16), side * (w + halfWidth * 0.95));
    const back = P(len * (s - 0.05), side * w * 0.6);
    g.fillStyle(tint(color), alpha * 0.95);
    g.fillPoints([root, tip, back], true);
    g.lineStyle(1, tint(RUI.voidDark), alpha * 0.6);
    g.lineBetween(root.x, root.y, tip.x, tip.y);
  }
}

/**
 * The Shred Slice wedge: a saw-toothed head of torn metal with a hot slit burning down its spine,
 * two loose fangs grinding round it and three ragged wounds left hanging in the air behind.
 * Deliberately fatter than any other projectile in the game — the ability's whole promise is that
 * it goes *through* things, and a needle wouldn't read that way.
 */
export function shredWedge(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, ang: number, len: number, alpha: number, spin: number, seed = 0,
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const L = len * 1.3;
  const half = L * 0.52 * (0.9 + 0.1 * Math.cos(spin * 2));
  const P = (u: number, v: number) => pt(x, y, ca, sa, u, v);

  // Three torn streaks behind it, flickering in length, the middle one longest and hottest.
  for (const [v, reach, w, color, a] of [
    [-0.62, 1.7, 0.2, RUI.blood, 0.4], [0.62, 1.7, 0.2, RUI.blood, 0.4], [0, 2.5, 0.34, RUI.red, 0.34], [0, 1.7, 0.13, RUI.bright, 0.5],
  ]) {
    const far = -L * reach * (0.88 + 0.12 * Math.sin(spin * 9 + v * 4));
    g.fillStyle(tint(color), alpha * a);
    g.fillPoints([
      P(far, v * half * 0.7), P(far * 0.6, (v - w * 0.5) * half), P(-L * 0.1, (v - w) * half),
      P(-L * 0.1, (v + w) * half), P(far * 0.5, (v + w * 0.4) * half),
    ], true);
  }

  // One flank, nose to tail, cut into real teeth raked backward.
  const flank = (side: number, k: number): Phaser.Geom.Point[] => {
    const out: Phaser.Geom.Point[] = [];
    const teeth = 4;
    for (let i = 0; i < teeth; i++) {
      const s0 = (i + 0.35) / teeth;
      const s1 = (i + 1) / teeth;
      out.push(P(L * k * (0.62 - s0 * 0.86), side * half * k * s0 * 0.78));
      out.push(P(L * k * (0.62 - s1 * 1.04), side * half * k * (s1 * 0.92 + 0.12 + jitter(seed, i + side * 3) * 0.08)));
    }
    return out;
  };
  const body = (k: number) => [P(L * 0.62 * k, 0), ...flank(-1, k), P(-L * 0.12 * k, 0), ...flank(1, k).reverse()];

  const outer = body(1);
  g.fillStyle(tint(RUI.voidDark), alpha * 0.5);
  g.fillPoints(outer.map((p) => new Phaser.Geom.Point(p.x, p.y + 5)), true);
  g.fillStyle(tint(RUI.red), alpha);
  g.fillPoints(outer, true);
  // The far flank in shadow, so it reads as a ridged head rather than a flat arrow.
  g.fillStyle(tint(RUI.blood), alpha * 0.9);
  g.fillPoints([P(L * 0.62, 0), ...flank(1, 1), P(-L * 0.12, 0)], true);
  g.lineStyle(1.6, tint(RUI.voidDark), alpha * 0.85);
  g.strokePoints(outer, true, true);
  g.lineStyle(1.8, tint(RUI.bone), alpha * 0.8);
  const lit = [P(L * 0.62, 0), ...flank(-1, 1)];
  for (let i = 1; i < lit.length; i++) g.lineBetween(lit[i - 1].x, lit[i - 1].y, lit[i].x, lit[i].y);

  // The slit: white-hot at the nose, cooling toward the notch.
  g.fillStyle(tint(RUI.ember), alpha * 0.95);
  g.fillPoints([P(L * 0.52, 0), P(L * 0.12, -half * 0.17), P(-L * 0.1, 0), P(L * 0.12, half * 0.17)], true);
  g.fillStyle(tint(RUI.bone), alpha * 0.9);
  g.fillPoints([P(L * 0.5, 0), P(L * 0.2, -half * 0.07), P(L * 0.05, 0), P(L * 0.2, half * 0.07)], true);

  // Two loose fangs grinding round the head.
  for (let i = 0; i < 2; i++) {
    const a = spin * 3 + i * Math.PI;
    const c = P(L * 0.02 + Math.cos(a) * L * 0.36, Math.sin(a) * half * 1.12);
    const fa = ang + a + Math.PI / 2;
    const fc = Math.cos(fa), fs = Math.sin(fa);
    const F = (u: number, v: number) => pt(c.x, c.y, fc, fs, u, v);
    g.fillStyle(tint(RUI.iron), alpha);
    g.fillPoints([F(L * 0.24, 0), F(-L * 0.12, -L * 0.09), F(-L * 0.04, L * 0.07)], true);
    g.lineStyle(1.2, tint(RUI.bone), alpha * 0.75);
    g.lineBetween(F(L * 0.24, 0).x, F(L * 0.24, 0).y, F(-L * 0.12, -L * 0.09).x, F(-L * 0.12, -L * 0.09).y);
  }

  const tip = P(L * 0.62, 0);
  g.fillStyle(tint(RUI.bright), alpha * 0.3);
  g.fillCircle(tip.x, tip.y, 7 + Math.sin(spin * 5) * 1.5);
  g.fillStyle(tint(RUI.bright), alpha * 0.95);
  g.fillCircle(tip.x, tip.y, 2.6);
}

/**
 * One tapered, kinked split in the ground: broad at (x, y), a hair at the far end. A *filled* gash
 * with a lit lip on one side, where `crackWeb` is only lines — this is the one to use for ground
 * that has really come open. `glow` burns a seam of that colour down the middle.
 */
export function chasm(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, ang: number, len: number, halfWidth: number, alpha: number,
  { seed = 0, grow = 1, glow = -1, heat = 1 } = {},
): void {
  const reach = len * grow;
  if (reach < 2) return;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const steps = 6;
  const spine = Array.from({ length: steps + 1 }, (_, i) => {
    const s = i / steps;
    return { u: reach * s, v: i === 0 ? 0 : (jitter(seed, i) - 0.5) * len * 0.2, w: halfWidth * Math.pow(1 - s, 0.8) * (0.75 + jitter(seed, 20 + i) * 0.5) };
  });
  const shape = (k: number, dy = 0): Phaser.Geom.Point[] => [
    ...spine.map((p) => pt(x, y + dy, ca, sa, p.u, p.v - p.w * k)),
    ...spine.map((p) => pt(x, y + dy, ca, sa, p.u, p.v + p.w * k)).reverse(),
  ];
  // The lifted lip, then the drop.
  g.fillStyle(tint(RUI.stone), alpha * 0.75);
  g.fillPoints(shape(1.35, -1.5), true);
  g.fillStyle(tint(RUI.voidDark), alpha);
  g.fillPoints(shape(1), true);
  if (glow < 0) return;
  g.fillStyle(tint(glow), alpha * 0.4 * heat);
  g.fillPoints(shape(0.62), true);
  g.fillStyle(tint(glow), alpha * 0.95 * heat);
  g.fillPoints(shape(0.24), true);
}

/** A lump of broken masonry, lit from above. */
function rubble(
  g: Phaser.GameObjects.Graphics, tint: RuinColorFn,
  x: number, y: number, size: number, rot: number, alpha: number, seed: number, color: number = RUI.stone,
): void {
  const pts = Array.from({ length: 6 }, (_, k) => {
    const a = rot + (k / 6) * TAU;
    const d = size * (0.7 + jitter(seed, k) * 0.45);
    return new Phaser.Geom.Point(x + Math.cos(a) * d, y + Math.sin(a) * d);
  });
  g.fillStyle(tint(RUI.voidDark), alpha * 0.6);
  g.fillPoints(pts.map((p) => new Phaser.Geom.Point(p.x, p.y + size * 0.4)), true);
  g.fillStyle(tint(color), alpha);
  g.fillPoints(pts, true);
  g.fillStyle(tint(RUI.bone), alpha * 0.22);
  g.fillPoints(pts.map((p) => new Phaser.Geom.Point(x + (p.x - x) * 0.6 - size * 0.12, y + (p.y - y) * 0.6 - size * 0.18)), true);
}

/**
 * A ruin crack: a round sinkhole with the arena's floor torn open around it. `r` is exactly the
 * radius that hurts, marked by the ring of tipped slabs; the splits run on past it as decoration.
 * `open` (0–1) tears it open on the frame it is made.
 */
export function ruinFissure(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, r: number, t: number, alpha: number, seed = 0, open = 1,
): void {
  const beat = 0.75 + Math.sin(t * 2.6 + seed) * 0.25;
  const rr = r * open;

  // Scorched floor out to the edge, and the ruinic light coming up off it.
  g.fillStyle(tint(RUI.voidDark), alpha * 0.42);
  g.fillCircle(x, y, rr * 1.06);
  g.fillStyle(tint(RUI.ancient), alpha * (0.1 + beat * 0.1));
  g.fillCircle(x, y, rr);

  // The splits. Every other one is a long one that runs well out into the arena.
  const arms = 9;
  for (let i = 0; i < arms; i++) {
    const a = seed + (i / arms) * TAU + (jitter(seed, i) - 0.5) * 0.45;
    const long = i % 2 === 0;
    chasm(g, tint, x + Math.cos(a) * rr * 0.3, y + Math.sin(a) * rr * 0.3, a,
      r * (long ? 1.75 : 0.95) * (0.85 + jitter(seed, 30 + i) * 0.35), r * (long ? 0.23 : 0.15), alpha,
      { seed: seed + i * 7, grow: open, glow: RUI.ancient, heat: 0.8 + 0.2 * Math.sin(t * 3 - i) });
  }

  // Slabs tipped up round the rim of the reach.
  for (let i = 0; i < 14; i++) {
    const a = seed * 2 + (i / 14) * TAU + (jitter(seed, 50 + i) - 0.5) * 0.25;
    rubble(g, tint, x + Math.cos(a) * rr * 0.97, y + Math.sin(a) * rr * 0.97,
      r * (0.09 + jitter(seed, 70 + i) * 0.08), a, alpha * 0.95, seed + i, i % 4 === 0 ? RUI.iron : RUI.stone);
  }

  // The hole: three broken terraces going down to a lit floor.
  for (const [k, color, a] of [
    [0.6, RUI.stone, 0.95], [0.53, RUI.ash, 1], [0.44, RUI.voidDark, 1],
  ]) {
    const pts = Array.from({ length: 14 }, (_, i) => {
      const an = (i / 14) * TAU;
      const d = rr * k * (0.86 + jitter(seed, 90 + i) * 0.28);
      return new Phaser.Geom.Point(x + Math.cos(an) * d, y + Math.sin(an) * d + (0.6 - k) * r * 0.25);
    });
    g.fillStyle(tint(color), alpha * a);
    g.fillPoints(pts, true);
  }
  g.fillStyle(tint(RUI.ancient), alpha * 0.45 * beat);
  g.fillCircle(x, y + r * 0.04, rr * 0.36);
  g.fillStyle(tint(RUI.ancient), alpha * 0.85 * beat);
  g.fillCircle(x, y + r * 0.05, rr * 0.24);
  g.fillStyle(tint(RUI.bone), alpha * 0.75 * beat);
  g.fillCircle(x, y + r * 0.05, rr * 0.11);

  // Grit lifted out of it.
  for (let i = 0; i < 8; i++) {
    const ph = (t * 0.45 + jitter(seed, 110 + i)) % 1;
    const a = jitter(seed, 120 + i) * TAU;
    const d = rr * 0.45 * jitter(seed, 130 + i);
    g.fillStyle(tint(i % 2 ? RUI.ancient : RUI.stone), alpha * (1 - ph) * 0.9);
    const sz = r * 0.06 * (1 - ph * 0.5);
    g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d - ph * r * 0.75, sz, sz);
  }
}

/**
 * Screeching Steel's rusty aura: a **circular ruin** — the round foundation of a fallen tower,
 * turning slowly under him. A broken course of masonry stands exactly on the aura's edge, a
 * rusted iron saw-band grinds the other way just inside it, and a carved ring sits inside that.
 * `open` (0–1) throws the stones out from his feet when the shriek goes off.
 */
export function ruinCircle(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, r: number, t: number, alpha: number, open = 1,
): void {
  const R = r * easeOut(open);
  if (R < 4) return;
  const rot = t * 0.12;
  const at = (a: number, d: number) => new Phaser.Geom.Point(x + Math.cos(a) * d, y + Math.sin(a) * d);

  // The floor of it.
  g.fillStyle(tint(RUI.voidDark), alpha * 0.2);
  g.fillCircle(x, y, R);
  g.fillStyle(tint(RUI.rust), alpha * 0.1);
  g.fillCircle(x, y, R * 0.86);

  // Old cracks from the middle to the wall.
  for (let i = 0; i < 6; i++) {
    const a = rot + (i / 6) * TAU + jitter(i, 5) * 0.5;
    const p = at(a, R * 0.36);
    chasm(g, tint, p.x, p.y, a, R * 0.46, 2.6, alpha * 0.55, { seed: i * 11, glow: RUI.ember, heat: 0.45 + 0.35 * Math.sin(t * 3 + i) });
  }

  // The carved ring: two scored lines with worn marks between them.
  g.lineStyle(1.6, tint(RUI.rust), alpha * 0.6);
  g.strokeCircle(x, y, R * 0.6);
  g.strokeCircle(x, y, R * 0.7);
  for (let i = 0; i < 16; i++) {
    const a = rot * 1.6 + (i / 16) * TAU;
    const lit = 0.35 + 0.5 * Math.max(0, Math.sin(t * 2.4 - (i / 16) * TAU));
    g.lineStyle(2, tint(RUI.ember), alpha * lit);
    const kind = i % 4;
    const a0 = at(a, R * 0.625), a1 = at(a + (kind === 1 ? 0.07 : 0), R * 0.68);
    g.lineBetween(a0.x, a0.y, a1.x, a1.y);
    if (kind === 0) continue;
    const b0 = at(a - 0.05, R * 0.65), b1 = at(a + 0.05, R * (kind === 3 ? 0.63 : 0.67));
    g.lineBetween(b0.x, b0.y, b1.x, b1.y);
  }

  // The saw-band, teeth inward, grinding against the stones.
  const teeth = 40;
  const saw: Phaser.Geom.Point[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = -t * 0.55 + (i / teeth) * TAU;
    saw.push(at(a, R * 0.84), at(a + (TAU / teeth) * 0.75, R * 0.765));
  }
  g.lineStyle(4, tint(RUI.voidDark), alpha * 0.45);
  g.strokePoints(saw.map((p) => new Phaser.Geom.Point(p.x, p.y + 2)), true, true);
  g.lineStyle(2.4, tint(RUI.iron), alpha * 0.9);
  g.strokePoints(saw, true, true);
  g.lineStyle(3, tint(RUI.rust), alpha * 0.8);
  g.strokeCircle(x, y, R * 0.85);

  // The wall: arc blocks on the true edge. Some are broken short, a few are gone.
  const blocks = 22;
  for (let i = 0; i < blocks; i++) {
    const wear = jitter(i, 31);
    if (wear > 0.86) {
      const p = at(rot + ((i + 0.5) / blocks) * TAU, R * 0.95);
      rubble(g, tint, p.x - 4, p.y, 4.5, i, alpha * 0.9, i);
      rubble(g, tint, p.x + 5, p.y + 3, 3, i * 2, alpha * 0.9, i + 9);
      continue;
    }
    const a0 = rot + ((i + 0.06) / blocks) * TAU;
    const a1 = rot + ((i + 0.94) / blocks) * TAU;
    const inner = R * (0.895 + jitter(i, 33) * 0.015);
    const outer = R * (wear > 0.6 ? 0.965 : 1);
    const mid = (a0 + a1) / 2;
    // One corner of every block is bitten off.
    const face = [at(a0, inner), at(mid, inner), at(a1, inner), at(a1, outer - R * 0.03 * jitter(i, 35)), at(mid, outer), at(a0 + (a1 - a0) * 0.18 * jitter(i, 37), outer)];
    g.fillStyle(tint(RUI.voidDark), alpha * 0.6);
    g.fillPoints(face.map((p) => new Phaser.Geom.Point(p.x, p.y + 4)), true);
    g.fillStyle(tint(i % 3 === 0 ? RUI.iron : RUI.stone), alpha * 0.95);
    g.fillPoints(face, true);
    // Rust running down out of the band, and a worn bright edge on top.
    g.fillStyle(tint(RUI.rust), alpha * 0.45);
    g.fillPoints([face[0], face[1], at(mid, inner + R * 0.035), at(a0, inner + R * 0.055)], true);
    g.lineStyle(1.4, tint(RUI.bone), alpha * 0.4);
    g.lineBetween(face[4].x, face[4].y, face[5].x, face[5].y);
    g.lineBetween(face[4].x, face[4].y, face[3].x, face[3].y);
    g.lineStyle(1.2, tint(RUI.voidDark), alpha * 0.8);
    const c0 = at(mid + 0.02, outer), c1 = at(mid - 0.02, (inner + outer) / 2);
    g.lineBetween(c0.x, c0.y, c1.x, c1.y);
  }

  // Rust circling in toward him.
  for (let i = 0; i < 24; i++) {
    const ph = (jitter(i, 9) + t * 0.15) % 1;
    const p = at(jitter(i, 3) * TAU + t * 0.5 + ph * 1.4, R * (1 - ph * 0.8));
    g.fillStyle(tint(i % 3 ? RUI.rust : RUI.ember), alpha * 0.75 * Math.sin(ph * Math.PI));
    g.fillRect(p.x, p.y, 3, 3);
  }
}

/**
 * A web of cracks spreading from a point. `grow` (0–1) sweeps how far along each run has got,
 * so the same call animates a fracture opening; `fork` splits a share of the runs partway.
 * Used for the F ring's floor, the decay on a rotting fighter, and the avatar's own frame.
 */
export function crackWeb(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, r: number, seed: number, alpha: number, grow = 1,
  { runs = 7, color = RUI.voidDark, width = 2, squash = 1 } = {},
): void {
  for (let i = 0; i < runs; i++) {
    const base = (i / runs) * TAU + jitter(seed, i) * 0.8;
    const reach = r * (0.55 + jitter(seed, 10 + i) * 0.45) * grow;
    const segs = 5;
    let px = x;
    let py = y;
    g.lineStyle(width, tint(color), alpha * 0.9);
    for (let s = 1; s <= segs; s++) {
      // Each segment kinks off the last rather than following a smooth arc: a crack that
      // curves is a river, and a crack that zig-zags is a break.
      const a = base + (jitter(seed, i * 7 + s) - 0.5) * 1.1;
      const d = (reach / segs) * s;
      const cx = x + Math.cos(a) * d;
      const cy = y + Math.sin(a) * d * squash;
      g.lineStyle(Math.max(0.6, width * (1 - s / (segs + 1))), tint(color), alpha * (1 - s / (segs + 2)));
      g.lineBetween(px, py, cx, cy);
      // A fork off the midpoint, thinner and shorter — cracks branch, they don't just run.
      if (s === 3 && jitter(seed, 90 + i) > 0.45) {
        const fa = a + (jitter(seed, 120 + i) - 0.5) * 2.2;
        const fl = reach * 0.28;
        g.lineBetween(cx, cy, cx + Math.cos(fa) * fl, cy + Math.sin(fa) * fl * squash);
      }
      px = cx;
      py = cy;
    }
  }
}

/**
 * The Spikes of Ruin ring on the floor — a true circle, so what you see is exactly what the
 * eruption catches. `charge` (0–1) is the two-second fuse, read three ways off the one shape:
 * a burning arc sweeps round the rim like a clock hand, the cracks spread in from the edge, and
 * the crown of spike tips pushes up out of the ground in the last third.
 */
export function ruinRing(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, r: number, t: number, alpha: number, charge: number, seed = 0,
): void {
  const steps = 72;
  const circle = (rad: number, wobble = 0): Phaser.Geom.Point[] => {
    const pts: Phaser.Geom.Point[] = [];
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * TAU;
      const rr = rad * (1 + (jitter(seed, i) - 0.5) * wobble + Math.sin(t * 2 + i * 0.5) * wobble * 0.15);
      pts.push(new Phaser.Geom.Point(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
    }
    return pts;
  };

  // The floor inside, darkening toward the rim so the disc reads as a pit opening up.
  g.fillStyle(tint(RUI.voidDark), alpha * (0.06 + charge * 0.1));
  g.fillCircle(x, y, r);
  g.fillStyle(tint(RUI.blood), alpha * (0.06 + charge * 0.12));
  g.fillPoints(circle(r * 0.86, 0.02), true);
  g.fillStyle(tint(RUI.red), alpha * (0.03 + charge * 0.07));
  g.fillCircle(x, y, r * 0.5);

  // Real splits, running in from the rim and lighting up from below as the fuse burns down.
  for (let i = 0; i < 12; i++) {
    const a = seed + (i / 12) * TAU;
    chasm(g, tint, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, a + Math.PI, r * (i % 2 ? 0.45 : 0.72),
      3 + charge * 4, alpha * (0.35 + charge * 0.6),
      { seed: seed + i * 5, grow: easeOut(charge), glow: RUI.bright, heat: charge * (0.7 + 0.3 * Math.sin(t * 9 + i)) });
  }
  // Rubble shaken loose and hanging over the floor, higher the closer it is.
  for (let i = 0; i < 14; i++) {
    const a = jitter(seed, 300 + i) * TAU + t * 0.2;
    const d = r * (0.3 + jitter(seed, 320 + i) * 0.55);
    const lift = charge * (10 + jitter(seed, 340 + i) * 22) + Math.sin(t * 6 + i) * 2 * charge;
    rubble(g, tint, x + Math.cos(a) * d, y + Math.sin(a) * d - lift, 2 + jitter(seed, 360 + i) * 3, t * 2 + i, alpha * charge, seed + i);
  }

  // The rune band: a broken outer rim and a clean inner one, with notches between them that
  // drift slowly round, so the ring looks carved rather than painted.
  const rim = circle(r, 0.025);
  g.lineStyle(2.5 + charge * 2.5, tint(RUI.red), alpha * (0.6 + charge * 0.4));
  g.strokePoints(rim, true, true);
  g.lineStyle(1.2, tint(RUI.rust), alpha * (0.45 + charge * 0.35));
  g.strokeCircle(x, y, r * 0.86);
  const rot = seed + t * 0.25;
  const notches = 36;
  for (let i = 0; i < notches; i++) {
    const a = rot + (i / notches) * TAU;
    const c = Math.cos(a), s = Math.sin(a);
    const long = i % 3 === 0;
    const r0 = r * (long ? 0.86 : 0.9);
    const r1 = r * (long ? 0.99 : 0.95);
    g.lineStyle(long ? 2 : 1.2, tint(long ? RUI.ash : RUI.rust), alpha * (0.35 + charge * 0.45));
    g.lineBetween(x + c * r0, y + s * r0, x + c * r1, y + s * r1);
  }

  // The fuse: a burning arc that sweeps a full turn round the band as the two seconds run out.
  if (charge > 0.01) {
    const a0 = -Math.PI / 2;
    const a1 = a0 + charge * TAU;
    g.lineStyle(5 + charge * 2, tint(RUI.red), alpha * 0.85);
    g.beginPath();
    g.arc(x, y, r * 0.93, a0, a1, false);
    g.strokePath();
    g.lineStyle(2, tint(RUI.bright), alpha * (0.5 + charge * 0.5));
    g.beginPath();
    g.arc(x, y, r * 0.93, a0, a1, false);
    g.strokePath();
    // The lit head of the fuse.
    const hx = x + Math.cos(a1) * r * 0.93;
    const hy = y + Math.sin(a1) * r * 0.93;
    g.fillStyle(tint(RUI.bright), alpha * 0.9);
    g.fillCircle(hx, hy, 3.5 + Math.sin(t * 20) * 0.8);
    g.fillStyle(tint(RUI.red), alpha * 0.35);
    g.fillCircle(hx, hy, 8);
  }

  // Spike tips coming up — an even crown on the rim and a looser inner ring. They only clear
  // the ground in the last third of the fuse, which is the tell that it's about to go off.
  const push = Math.max(0, charge - 0.62) / 0.38;
  if (push <= 0) return;
  const crown = 24;
  for (let i = 0; i < crown; i++) {
    const a = (i / crown) * TAU + seed;
    const sx = x + Math.cos(a) * r * 0.93;
    const sy = y + Math.sin(a) * r * 0.93;
    rustySpike(g, tint, sx, sy + 4, -Math.PI / 2, 8 + push * 24 * (0.75 + jitter(seed, 220 + i) * 0.5), 6,
      alpha * 0.95, { seed: seed + i, wear: 0.8, barbs: 0, color: RUI.iron });
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + seed + 0.3;
    const rr = r * (0.48 + jitter(seed, 200 + i) * 0.14);
    rustySpike(g, tint, x + Math.cos(a) * rr, y + Math.sin(a) * rr + 4, -Math.PI / 2,
      6 + push * 10 * (0.6 + jitter(seed, 240 + i) * 0.8), 3.5,
      alpha * 0.8, { seed: seed + 50 + i, wear: 0.8, barbs: 0, color: RUI.ash });
  }
}

/**
 * A rusted padlock, hanging under whatever it has been snapped onto. `shackle` (0–1) closes
 * the hoop, so the moment of locking is the shape itself rather than a flash over it.
 */
export function padlock(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, size: number, alpha: number, shackle = 1, wobble = 0,
): void {
  const tilt = Math.sin(wobble) * 0.16;
  const ca = Math.cos(tilt);
  const sa = Math.sin(tilt);
  const P = (u: number, v: number) => pt(x, y, ca, sa, u, v);

  // Shackle: an open hoop that swings shut as `shackle` goes to 1.
  const open = (1 - shackle) * 0.9;
  g.lineStyle(size * 0.22, tint(RUI.iron), alpha * 0.95);
  g.beginPath();
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * (Math.PI - open);
    const p = P(Math.cos(a) * size * 0.42, -size * 0.55 + Math.sin(a) * size * 0.42);
    if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
  }
  g.strokePath();
  // A lit ridge along the shackle so the hoop reads as forged round bar.
  g.lineStyle(size * 0.07, tint(RUI.bone), alpha * 0.35);
  g.beginPath();
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * (Math.PI - open);
    const p = P(Math.cos(a) * size * 0.42 - size * 0.03, -size * 0.58 + Math.sin(a) * size * 0.42);
    if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
  }
  g.strokePath();

  const bodyPts = [
    P(-size * 0.6, -size * 0.5), P(size * 0.6, -size * 0.5),
    P(size * 0.68, size * 0.55), P(-size * 0.68, size * 0.55),
  ];
  g.fillStyle(tint(RUI.voidDark), alpha * 0.55);
  g.fillPoints(bodyPts.map((p) => new Phaser.Geom.Point(p.x, p.y + 2.5)), true);
  g.fillStyle(tint(RUI.rust), alpha * 0.95);
  g.fillPoints(bodyPts, true);
  g.lineStyle(1.4, tint(RUI.ash), alpha * 0.9);
  g.strokePoints(bodyPts, true, true);
  // Pitting and the keyhole.
  g.fillStyle(tint(RUI.ash), alpha * 0.7);
  for (let i = 0; i < 4; i++) {
    const p = P((jitter(i, 3) - 0.5) * size, (jitter(i, 9) - 0.5) * size * 0.8);
    g.fillCircle(p.x, p.y, size * 0.07);
  }
  // Bevel: a lit top lip, a sunk bottom lip, rivets in the corners.
  const lip0 = P(-size * 0.56, -size * 0.42), lip1 = P(size * 0.56, -size * 0.42);
  g.lineStyle(1.4, tint(RUI.ember), alpha * 0.55);
  g.lineBetween(lip0.x, lip0.y, lip1.x, lip1.y);
  const bot0 = P(-size * 0.62, size * 0.47), bot1 = P(size * 0.62, size * 0.47);
  g.lineStyle(1.4, tint(RUI.blood), alpha * 0.7);
  g.lineBetween(bot0.x, bot0.y, bot1.x, bot1.y);
  g.fillStyle(tint(RUI.iron), alpha);
  for (const [u, v] of [[-0.46, -0.32], [0.46, -0.32], [-0.5, 0.36], [0.5, 0.36]]) {
    const r = P(u * size, v * size);
    g.fillCircle(r.x, r.y, size * 0.075);
  }
  // A ruinic seam cracked across the face, breathing the ancient green.
  const seam = [P(-size * 0.6, -size * 0.12), P(-size * 0.3, size * 0.02), P(-size * 0.22, -size * 0.18), P(0, -size * 0.06)];
  g.lineStyle(2.2, tint(RUI.ancient), alpha * (0.18 + 0.12 * Math.sin(wobble * 3)));
  for (let i = 0; i < seam.length - 1; i++) g.lineBetween(seam[i].x, seam[i].y, seam[i + 1].x, seam[i + 1].y);
  g.lineStyle(0.9, tint(RUI.ancient), alpha * 0.85);
  for (let i = 0; i < seam.length - 1; i++) g.lineBetween(seam[i].x, seam[i].y, seam[i + 1].x, seam[i + 1].y);
  const key = P(0, size * 0.02);
  g.fillStyle(tint(RUI.voidDark), alpha);
  g.fillCircle(key.x, key.y, size * 0.2);
  g.fillPoints([P(-size * 0.1, size * 0.05), P(size * 0.1, size * 0.05), P(size * 0.06, size * 0.42), P(-size * 0.06, size * 0.42)], true);
}

/**
 * A run of forged chain. Links lie along the line and alternate face-on and edge-on, which is what
 * stops a chain reading as a dotted line.
 */
export function chainRun(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x0: number, y0: number, x1: number, y1: number, alpha: number, sag = 14, seed = 0,
): void {
  const links = Math.max(3, Math.round(Phaser.Math.Distance.Between(x0, y0, x1, y1) / 9));
  const at = (s: number) => ({ x: x0 + (x1 - x0) * s, y: y0 + (y1 - y0) * s + Math.sin(s * Math.PI) * sag });
  for (let i = 0; i < links; i++) {
    const s = i / (links - 1);
    const c = at(s), n = at(Math.min(1, s + 0.01)), b = at(Math.max(0, s - 0.01));
    const a = Math.atan2(n.y - b.y, n.x - b.x);
    const ca = Math.cos(a), sa = Math.sin(a);
    const wide = i % 2 === 0;
    const hw = wide ? 4.2 : 1.4;
    const loop = Array.from({ length: 10 }, (_, k) => pt(c.x, c.y, ca, sa, Math.cos((k / 10) * TAU) * 7, Math.sin((k / 10) * TAU) * hw));
    g.lineStyle(4.6, tint(RUI.voidDark), alpha * 0.7);
    g.strokePoints(loop, true, true);
    g.lineStyle(2.8, tint(jitter(seed, i) > 0.7 ? RUI.rust : RUI.iron), alpha);
    g.strokePoints(loop, true, true);
    g.lineStyle(1, tint(RUI.bone), alpha * 0.5);
    g.strokePoints(loop.slice(5, 10), false, false);
  }
}

/**
 * The Rusty Skewer in flight: the spike itself, ribbed like a drill so its spin shows, dragging a
 * snapped length of chain and a wake of red. `fed` is the Transfusion spike — ruby growing out of
 * the shaft and its whole length alight.
 */
export function ruinSkewer(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, ang: number, len: number, halfWidth: number, t: number,
  { seed = 0, fed = false } = {},
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const P = (u: number, v: number) => pt(x, y, ca, sa, u, v);
  const hot = fed ? RUI.ruby : RUI.red;

  // The wake: ragged ribbons off the butt.
  for (let i = -1; i <= 1; i++) {
    const back = -len * (i === 0 ? 0.8 : 0.5) * (0.85 + 0.15 * Math.sin(t * 30 + i * 2));
    g.fillStyle(tint(i === 0 ? hot : RUI.blood), 0.32);
    g.fillPoints([P(back, i * halfWidth * 0.8), P(len * 0.05, i * halfWidth * 0.6 - halfWidth * 0.35), P(len * 0.05, i * halfWidth * 0.6 + halfWidth * 0.35)], true);
  }
  const c0 = P(-len * 0.34, Math.sin(t * 16) * 9), c1 = P(0, 0);
  chainRun(g, tint, c0.x, c0.y, c1.x, c1.y, 0.9, 4, seed);

  if (fed) {
    g.lineStyle(halfWidth * 2.4, tint(RUI.ruby), 0.2 + Math.sin(t * 11) * 0.07);
    g.lineBetween(x, y, P(len, 0).x, P(len, 0).y);
  }
  rustySpike(g, tint, x, y, ang, len, halfWidth * 1.2, 1, { seed, wear: 0.85, barbs: 6 });

  // Ribs winding up the shaft, crawling toward the point.
  for (let i = 0; i < 7; i++) {
    const s = ((i / 7) + t * 0.9) % 1 * 0.8;
    const w = halfWidth * 1.15 * (1 - s) * (1 - s * 0.35);
    const a = P(len * s, -w), b = P(len * (s + 0.07), w);
    g.lineStyle(3, tint(RUI.voidDark), 0.7);
    g.lineBetween(a.x, a.y, b.x, b.y);
    g.lineStyle(1.4, tint(fed ? RUI.bright : RUI.ember), 0.8);
    g.lineBetween(a.x + ca * 2, a.y + sa * 2, b.x + ca * 2, b.y + sa * 2);
  }
  // Fed: splinters of the crystal it drank, grown out of the metal.
  if (fed) {
    for (let i = 0; i < 6; i++) {
      const s = 0.1 + i * 0.12;
      const side = i % 2 ? 1 : -1;
      const p = P(len * s, side * halfWidth * (1 - s) * 0.6);
      crystalSpire(g, tint, p.x, p.y, ang + side * 0.9, 17 - i, 4, 0.95, 0.8);
    }
  }
  const tip = P(len * 0.97, 0);
  g.fillStyle(tint(fed ? RUI.ruby : RUI.bright), 0.35);
  g.fillCircle(tip.x, tip.y, 10 + Math.sin(t * 20) * 2);
  g.fillStyle(tint(RUI.bone), 0.9);
  g.fillCircle(tip.x, tip.y, 2.6);
}

/**
 * The rot on a decayed fighter: blighted patches eating in from the edge of the body, cracks
 * crawling across it and flakes falling off the bottom. `stacks` drives how far gone they are.
 */
export function decayCoat(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, r: number, t: number, alpha: number, stacks: number, _seed = 0,
): void {
  const depth = Math.min(1, stacks / 6);
  g.fillStyle(tint(RUI.decay), alpha * (0.08 + depth * 0.18));
  g.fillCircle(x, y, r * 1.05);

  // Patches round the rim, one more each stack. Placed by index, not by seed: callers seed this
  // off the body's position, so anything read from it would jump about as they walk.
  const patches = 3 + Math.min(7, stacks);
  for (let i = 0; i < patches; i++) {
    const a = i * 2.399 + 0.4;
    const d = r * (0.72 + jitter(i, 1) * 0.2);
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d;
    const sz = r * (0.2 + jitter(i, 2) * 0.14 + depth * 0.08) * (1 + Math.sin(t * 2.2 + i) * 0.08);
    g.fillStyle(tint(RUI.voidDark), alpha * 0.7);
    g.fillCircle(px, py, sz * 1.2);
    g.fillStyle(tint(i % 3 === 0 ? RUI.rust : RUI.decay), alpha * 0.9);
    g.fillCircle(px, py, sz);
    g.fillStyle(tint(RUI.voidDark), alpha * 0.75);
    g.fillCircle(px + sz * 0.25, py + sz * 0.2, sz * 0.4);
    g.fillStyle(tint(RUI.bone), alpha * 0.4);
    g.fillCircle(px - sz * 0.35, py - sz * 0.4, sz * 0.2);
    // Every other one weeps.
    if (i % 2) continue;
    const run = ((t * 0.5 + jitter(i, 3)) % 1);
    g.lineStyle(2, tint(RUI.decay), alpha * 0.7 * (1 - run));
    g.lineBetween(px, py + sz * 0.6, px, py + sz * 0.6 + run * r * 0.8);
    g.fillStyle(tint(RUI.decay), alpha * (1 - run));
    g.fillCircle(px, py + sz * 0.6 + run * r * 0.8, 2);
  }
  crackWeb(g, tint, x, y, r * 1.05, 17, alpha * (0.4 + depth * 0.5), 1,
    { runs: 3 + Math.min(6, stacks), color: RUI.voidDark, width: 2.2 });

  // Flakes coming off — the visible half of "they are falling apart".
  for (let i = 0; i < 4 + Math.min(8, stacks); i++) {
    const ph = (t * 0.6 + jitter(i, 300)) % 1;
    const fx = x + (jitter(i, 310) - 0.5) * r * 1.9 + Math.sin(t * 3 + i) * 2;
    const fy = y - r * 0.4 + ph * r * 2;
    g.fillStyle(tint(i % 3 === 0 ? RUI.rust : RUI.decay), alpha * (1 - ph) * 0.9);
    const sz = 2 + jitter(i, 320) * 2.4;
    g.fillRect(fx, fy, sz, sz);
  }
}

/**
 * A cut gem, set in a pitted iron claw — the one clean, uncracked thing Ruin owns, which is
 * exactly why it draws the eye. It burns in the core of a charged ruin crystal. Cut as an
 * octahedron seen face-on so the facets can catch light independently.
 */
export function rubyJewel(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, r: number, t: number, alpha: number, seed = 0,
): void {
  const pulse = 1 + Math.sin(t * 3.4 + seed) * 0.06;
  const rr = r * pulse;
  const setting = [
    new Phaser.Geom.Point(x - rr * 0.9, y), new Phaser.Geom.Point(x, y - rr * 0.9),
    new Phaser.Geom.Point(x + rr * 0.9, y), new Phaser.Geom.Point(x, y + rr * 0.9),
  ];
  // A pitted iron claw holding it, so the gem reads as *set into* the shaft.
  g.fillStyle(tint(RUI.iron), alpha * 0.9);
  g.fillPoints(setting.map((p) => new Phaser.Geom.Point(
    x + (p.x - x) * 1.35, y + (p.y - y) * 1.35)), true);

  const gem = [
    new Phaser.Geom.Point(x, y - rr), new Phaser.Geom.Point(x + rr * 0.78, y),
    new Phaser.Geom.Point(x, y + rr), new Phaser.Geom.Point(x - rr * 0.78, y),
  ];
  g.fillStyle(tint(RUI.blood), alpha * 0.95);
  g.fillPoints(gem, true);
  // Four facets, two lit and two in shadow — the split is what makes it read as cut.
  g.fillStyle(tint(RUI.ruby), alpha * 0.95);
  g.fillPoints([gem[0], gem[1], new Phaser.Geom.Point(x, y)], true);
  g.fillStyle(tint(RUI.red), alpha * 0.8);
  g.fillPoints([gem[3], gem[0], new Phaser.Geom.Point(x, y)], true);
  g.lineStyle(1, tint(RUI.voidDark), alpha * 0.7);
  g.strokePoints(gem, true, true);
  g.lineBetween(gem[0].x, gem[0].y, gem[2].x, gem[2].y);
  g.lineBetween(gem[1].x, gem[1].y, gem[3].x, gem[3].y);

  // Highlight and halo — the whole point is that this catches the eye across the arena.
  g.fillStyle(tint(RUI.bone), alpha * 0.8);
  g.fillCircle(x - rr * 0.24, y - rr * 0.3, rr * 0.17);
  g.fillStyle(tint(RUI.ruby), alpha * 0.18 * pulse);
  g.fillCircle(x, y, rr * 2.1);
}

/** One faceted ruby prism, root at (x, y): a lit face, a shadowed one and a bright cut cap. */
export function crystalSpire(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, ang: number, len: number, w: number, alpha: number, hot: number,
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const P = (u: number, v: number) => pt(x, y, ca, sa, u, v);
  const tip = P(len, 0);
  const ridge0 = P(0, w * 0.15), ridge1 = P(len * 0.68, w * 0.2);
  const l0 = P(0, -w * 0.7), l1 = P(len * 0.3, -w), l2 = P(len * 0.74, -w * 0.75);
  const r0 = P(0, w * 0.7), r1 = P(len * 0.3, w), r2 = P(len * 0.74, w * 0.75);
  g.fillStyle(tint(RUI.blood), alpha);
  g.fillPoints([ridge0, ridge1, tip, r2, r1, r0], true);
  g.fillStyle(tint(RUI.ruby), alpha);
  g.fillPoints([l0, l1, l2, tip, ridge1, ridge0], true);
  // Light trapped in the root, and the cut cap catching it.
  g.fillStyle(tint(RUI.bright), alpha * (0.35 + hot * 0.55));
  g.fillPoints([l2, tip, ridge1], true);
  g.fillStyle(tint(RUI.bright), alpha * (0.18 + hot * 0.6));
  g.fillPoints([l0, P(len * 0.42, -w * 0.3), ridge0], true);
  g.lineStyle(1.5, tint(RUI.voidDark), alpha * 0.85);
  g.strokePoints([l0, l1, l2, tip, r2, r1, r0], true, true);
  g.lineStyle(1.3, tint(RUI.bone), alpha * (0.6 + hot * 0.4));
  g.lineBetween(l1.x, l1.y, l2.x, l2.y);
  g.lineBetween(l2.x, l2.y, tip.x, tip.y);
  g.lineBetween(ridge1.x, ridge1.y, tip.x, tip.y);
}

/**
 * A ruin crystal: a stand of ruby prisms that has punched up through the floor where Shred Slice
 * tore a shot out of the air. `charge` (0–1) is the fuse — the stand heaves up and lights from
 * inside, so a crystal about to go off is the shape swelling rather than a number over it.
 */
export function ruinCluster(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, r: number, charge: number, t: number, alpha: number, seed = 0,
): void {
  const grow = easeOut(Math.min(1, charge * 1.6));
  const hot = charge * charge;
  const beat = 0.5 + 0.5 * Math.sin(t * 3 + seed);

  // Broken ground, and the red light it throws on the floor.
  g.fillStyle(tint(RUI.ruby), alpha * (0.1 + beat * 0.07 + hot * 0.3));
  g.fillCircle(x, y, r * 1.5 * grow);
  for (let i = 0; i < 5; i++) {
    const a = seed + (i / 5) * TAU + jitter(seed, 60 + i) * 0.6;
    chasm(g, tint, x, y, a, r * (1.05 + jitter(seed, 70 + i) * 0.45), r * 0.13, alpha * 0.9,
      { seed: seed + i * 3, grow, glow: RUI.ruby, heat: 0.4 + beat * 0.25 + hot * 0.35 });
  }
  g.fillStyle(tint(RUI.voidDark), alpha * 0.6);
  g.fillEllipse(x, y + r * 0.12, r * 1.7 * grow, r * 0.75 * grow);

  // The stand: tall in the middle, splayed at the sides, painted back to front.
  const heave = 1 + hot * 0.25 + (hot > 0.2 ? Math.sin(t * 50) * 0.03 : 0);
  const stand = [
    [-0.34, -0.12, -0.3, 1.25, 0.2], [0.36, -0.1, 0.34, 1.35, 0.21], [0, -0.05, 0.03, 2, 0.33],
    [-0.52, 0.08, -0.72, 1.05, 0.2], [0.55, 0.1, 0.78, 0.95, 0.19], [-0.2, 0.2, -0.24, 0.95, 0.22], [0.24, 0.24, 0.3, 0.8, 0.2],
  ];
  stand.forEach(([dx, dy, lean, len, w], i) => {
    const v = 0.85 + jitter(seed, i) * 0.3;
    crystalSpire(g, tint, x + dx * r * grow, y + dy * r, -Math.PI / 2 + lean + (jitter(seed, 20 + i) - 0.5) * 0.18,
      r * len * v * grow * heave, r * w * (0.9 + hot * 0.2), alpha, Math.max(hot, beat * 0.35));
  });

  // Rubble thrown up round the foot.
  for (let i = 0; i < 6; i++) {
    const a = seed * 3 + (i / 6) * TAU;
    rubble(g, tint, x + Math.cos(a) * r * 0.85 * grow, y + r * 0.2 + Math.sin(a) * r * 0.38 * grow,
      r * (0.1 + jitter(seed, 80 + i) * 0.08), a, alpha, seed + i);
  }

  // A glint walking up the tall one.
  const gl = (t * 0.5 + jitter(seed, 99)) % 1;
  if (gl < 0.4) {
    const k = gl / 0.4, sz = r * 0.22 * Math.sin(k * Math.PI);
    const gx = x - r * 0.12, gy = y - r * (0.4 + k * 1.1) * grow;
    g.lineStyle(1.6, tint(RUI.bone), alpha * 0.95);
    g.lineBetween(gx - sz, gy, gx + sz, gy);
    g.lineBetween(gx, gy - sz, gx, gy + sz);
  }
}

/** One flying ruin spike, thrown out of a crystal that has just gone off. */
export function shrapnelShard(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, ang: number, len: number, alpha: number, seed = 0,
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const P = (u: number, v: number) => pt(x, y, ca, sa, u, v);
  const w = len * 0.28;
  g.fillStyle(tint(RUI.blood), alpha * 0.35);
  g.fillPoints([P(-len * 2.2, 0), P(0, -w * 0.7), P(0, w * 0.7)], true);
  const body = [P(len * 0.6, 0), P(-len * 0.4, -w), P(-len * 0.2, 0), P(-len * 0.4, w)];
  g.fillStyle(tint(RUI.ruby), alpha * 0.95);
  g.fillPoints(body, true);
  g.lineStyle(1, tint(RUI.bone), alpha * (0.4 + jitter(seed, 1) * 0.3));
  g.lineBetween(P(len * 0.6, 0).x, P(len * 0.6, 0).y, P(-len * 0.4, -w).x, P(-len * 0.4, -w).y);
}

/**
 * A triangular plate of shed skin, in flight. Ruin Mastery's Second Skin throws twenty-five of
 * them at once, so the read has to survive being one of a crowd: a hard three-cornered
 * silhouette (nothing else in the element is a clean triangle), pale bone on the outer face
 * because that is the side that was weathering, and raw red on the inner one because that side
 * was attached to somebody a moment ago.
 *
 * `spin` tumbles it about its own centre, and the two faces are drawn as a fold along the
 * spin axis so the plate reads as a flat thing turning over rather than a solid dart.
 */
export function skinShard(
  g: Phaser.GameObjects.Graphics,
  tint: RuinColorFn,
  x: number, y: number, ang: number, size: number, alpha: number, spin: number, seed = 0,
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const P = (u: number, v: number) => pt(x, y, ca, sa, u, v);
  // A plate seen edge-on is a line; seen flat it is the full triangle. That is the tumble.
  const flat = 0.25 + Math.abs(Math.cos(spin)) * 0.75;
  const nose = size * 0.95;
  const back = -size * 0.5;
  const half = size * 0.62 * flat;
  // The fold runs nose-to-tail, so the two halves are the two faces of the same plate.
  const tip = P(nose + (jitter(seed, 1) - 0.5) * size * 0.2, 0);
  const tail = P(back, 0);
  const wingA = P(back - jitter(seed, 2) * size * 0.25, -half);
  const wingB = P(back - jitter(seed, 3) * size * 0.25, half);

  // The streak of raw flesh it is trailing.
  g.fillStyle(tint(RUI.blood), alpha * 0.22);
  g.fillPoints([P(-size * 2.4, 0), P(back, -half * 0.5), P(back, half * 0.5)], true);

  // Outer face: weathered bone. Inner face: what was underneath.
  g.fillStyle(tint(RUI.bone), alpha * 0.92);
  g.fillPoints([tip, wingA, tail], true);
  g.fillStyle(tint(RUI.blood), alpha * 0.85);
  g.fillPoints([tip, wingB, tail], true);
  // The crease along the fold, and a dry rusted rim on the leading edge.
  g.lineStyle(1.4, tint(RUI.rust), alpha * 0.8);
  g.lineBetween(tip.x, tip.y, tail.x, tail.y);
  g.lineStyle(1, tint(RUI.ash), alpha * 0.55);
  g.strokePoints([tip, wingA, tail, wingB], true, true);
}

// ── Fx ────────────────────────────────────────────────────────────────────

export class RuinFx extends FxBase {
  /**
   * A layer coming off. The caster's own outline, drawn as a ring of triangular plates that
   * lifts away from the body and breaks apart — and, behind it, the smaller silhouette that was
   * underneath, so the permanent shrink is legible on the frame it happens.
   */
  shed(x: number, y: number, r: number, ms = 620, depth = 11): void {
    const seed = Math.random() * 999;
    const plates = 25;
    this.anim(depth, ms, (g, t) => {
      const e = easeOut(t);
      // What is left behind: a body one fifth smaller, fading up as the husk fades out.
      g.lineStyle(2, this.tint(RUI.red), t * 0.7);
      g.strokeCircle(x, y, r * 0.8);
      for (let i = 0; i < plates; i++) {
        const a = (i / plates) * TAU + jitter(seed, i) * 0.16;
        const d = r * (0.9 + e * (1.1 + jitter(seed, 40 + i) * 0.9));
        skinShard(g, this.tint, x + Math.cos(a) * d, y + Math.sin(a) * d,
          a, r * 0.34, (1 - t) * 0.95, jitter(seed, 80 + i) * TAU + t * 7, seed + i);
      }
    });
  }

  /**
   * Somebody has been dragged back into their own body. A cage of bone bars closing inward
   * around them — the visual opposite of every transformation flourish in the game.
   */
  unform(x: number, y: number, r = 40, ms = 480, depth = 12): void {
    const seed = Math.random() * 999;
    this.anim(depth, ms, (g, t) => {
      const e = 1 - easeOut(t);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + jitter(seed, i) * 0.3;
        const d = r * (0.4 + e * 1.5);
        rustySpike(g, this.tint, x + Math.cos(a) * d, y + Math.sin(a) * d,
          a + Math.PI, 18 + e * 10, 5, (1 - t) * 0.9,
          { seed: seed + i, wear: 0.9, barbs: 1, color: RUI.bone });
      }
      g.lineStyle(2.5, this.tint(RUI.bright), (1 - t) * 0.6);
      g.strokeCircle(x, y, r * (0.4 + e * 1.2));
    });
  }

  /**
   * Screeching Steel: metal tearing against metal, let out as sound. True circles racing out to
   * exactly the reach of the throw — a hard front with fine saw teeth on it, thin echoes behind —
   * with slivers of the steel itself flying out ahead of them.
   */
  screech(x: number, y: number, r: number, ms = 640, depth = 11): void {
    const seed = Math.random() * 999;
    this.flashIn(x, y, 46, RUI.bone, RUI.ember, depth);
    this.crack(x, y, r * 0.8, ms + 300);
    this.anim(depth, ms, (g, t) => {
      for (let w = 0; w < 3; w++) {
        const k = Phaser.Math.Clamp((t - w * 0.14) / 0.72, 0, 1);
        if (k <= 0 || k >= 1) continue;
        const rr = r * easeOut(k);
        const fade = 1 - k * k;
        // Pressure behind the front.
        g.lineStyle(26 * (1 - k) + 6, this.tint(RUI.rust), fade * 0.2);
        g.strokeCircle(x, y, Math.max(1, rr - 12));
        const teeth = 72;
        const pts: Phaser.Geom.Point[] = [];
        for (let i = 0; i < teeth; i++) {
          const a = seed + (i / teeth) * TAU + w * 0.05;
          pts.push(new Phaser.Geom.Point(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
          const b = a + (TAU / teeth) * 0.8;
          pts.push(new Phaser.Geom.Point(x + Math.cos(b) * Math.max(0, rr - 8), y + Math.sin(b) * Math.max(0, rr - 8)));
        }
        g.lineStyle(w === 0 ? 4 : 2.4, this.tint(w === 1 ? RUI.ember : RUI.bone), fade * 0.95);
        g.strokePoints(pts, true, true);
        g.lineStyle(1.4, this.tint(RUI.iron), fade * 0.8);
        for (let e = 1; e < 4; e++) g.strokeCircle(x, y, Math.max(1, rr - 8 - e * 7));
      }
      const e = easeOut(t);
      for (let i = 0; i < 18; i++) {
        const a = seed + (i / 18) * TAU + (jitter(seed, i) - 0.5) * 0.25;
        const d = r * (0.12 + e * (0.65 + jitter(seed, 40 + i) * 0.3));
        rustySpike(g, this.tint, x + Math.cos(a) * d, y + Math.sin(a) * d, a, 14 + jitter(seed, 60 + i) * 16, 4,
          (1 - t) * 0.95, { seed: seed + i, wear: 0.6, barbs: 0, color: i % 3 ? RUI.iron : RUI.rust });
      }
    });
  }

  /**
   * Unstoppable Decay going out: the floor splits under him, a column of rot goes up, and a broad
   * wave of it rolls outward with everything it passes flaking away behind the front.
   */
  decayPulse(x: number, y: number, r: number, ms = 1100): void {
    const seed = Math.random() * 999;
    this.flashIn(x, y, 54, RUI.bone, RUI.decay, 11);
    this.anim(4, ms + 300, (g, t) => {
      const fade = 1 - Math.max(0, (t - 0.5) / 0.5);
      for (let i = 0; i < 11; i++) {
        const a = seed + (i / 11) * TAU;
        chasm(g, this.tint, x, y, a, 120 + jitter(seed, i) * 90, 11, fade,
          { seed: seed + i, grow: easeOut(Math.min(1, t * 3)), glow: RUI.decay, heat: fade });
      }
    });
    this.anim(9, ms, (g, t) => {
      const rr = 20 + (r - 20) * easeOut(t);
      const n = 90;
      const edge = (d: number, wob: number) => Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU;
        const q = d + (jitter(seed, i) - 0.5) * wob;
        return new Phaser.Geom.Point(x + Math.cos(a) * q, y + Math.sin(a) * q);
      });
      g.lineStyle(46 * (1 - t) + 6, this.tint(RUI.decay), (1 - t) * 0.22);
      g.strokeCircle(x, y, Math.max(1, rr - 24));
      g.lineStyle(7 * (1 - t) + 2, this.tint(RUI.voidDark), (1 - t) * 0.8);
      g.strokePoints(edge(rr, 30), true, true);
      g.lineStyle(3.5 * (1 - t) + 1, this.tint(RUI.decay), (1 - t) * 0.95);
      g.strokePoints(edge(rr - 5, 30), true, true);
      for (let i = 0; i < 60; i++) {
        const a = jitter(seed, 200 + i) * TAU;
        const d = rr * (0.8 + jitter(seed, 300 + i) * 0.18);
        const sz = 2 + jitter(seed, 400 + i) * 5;
        g.fillStyle(this.tint(i % 3 ? RUI.decay : RUI.ash), (1 - t) * 0.85);
        g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d + t * 14, sz, sz);
      }
      // The column over him.
      for (let i = 0; i < 26; i++) {
        const ph = (t * 1.8 + jitter(seed, 500 + i)) % 1;
        const w = 30 * (1 - ph * 0.6);
        const sz = 7 * (1 - ph) + 2;
        g.fillStyle(this.tint(i % 4 === 0 ? RUI.bone : i % 2 ? RUI.decay : RUI.rust), (1 - ph) * (1 - t));
        g.fillRect(x + (jitter(seed, 520 + i) - 0.5) * 2 * w, y - ph * 110, sz, sz);
      }
    });
  }

  /** The rot taking hold of somebody: thorns of it closing on the body, then bursting in dust. */
  rotSeize(x: number, y: number, ms = 620, depth = 11): void {
    const seed = Math.random() * 999;
    this.anim(depth, ms, (g, t) => {
      const e = easeOut(Math.min(1, t * 2.2));
      const alpha = 1 - Math.max(0, (t - 0.45) / 0.55);
      for (let i = 0; i < 10; i++) {
        const a = seed + (i / 10) * TAU;
        const d = 78 - e * 44;
        rustySpike(g, this.tint, x + Math.cos(a) * d, y + Math.sin(a) * d, a + Math.PI, 26, 7, alpha,
          { seed: seed + i, wear: 0.9, barbs: 1, color: i % 2 ? RUI.decay : RUI.ash });
      }
      g.lineStyle(3, this.tint(RUI.decay), alpha * 0.8);
      g.strokeCircle(x, y, 78 - e * 48);
    });
    this.rustPuff(x, y, 14, 48, 800, depth);
  }

  /** A ruin crystal going off: blown-out core, boiling red lobes, and the prisms themselves flying. */
  crystalBlast(x: number, y: number, r: number, ms = 620): void {
    const seed = Math.random() * 999;
    this.flashIn(x, y, r * 0.42, RUI.bone, RUI.ruby, 12);
    this.crack(x, y, r * 0.85, ms + 500);
    this.ring(x, y, 16, r, RUI.ruby, ms);
    this.anim(11, ms, (g, t) => {
      const e = easeOut(t);
      for (let i = 0; i < 9; i++) {
        const a = seed + (i / 9) * TAU;
        const d = r * 0.42 * e;
        g.fillStyle(this.tint(i % 2 ? RUI.blood : RUI.ruby), (1 - t) * 0.5);
        g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.24 * (1 - t * 0.7));
      }
      g.fillStyle(this.tint(RUI.bright), (1 - t) * (1 - t) * 0.8);
      g.fillCircle(x, y, r * 0.3 * (1 - t));
      for (let i = 0; i < 12; i++) {
        const a = seed + 0.2 + (i / 12) * TAU;
        const d = r * e * (0.55 + jitter(seed, i) * 0.4);
        crystalSpire(g, this.tint, x + Math.cos(a) * d, y + Math.sin(a) * d - Math.sin(t * Math.PI) * 16,
          a + t * 6 * (i % 2 ? 1 : -1), 24 * (1 - t * 0.5), 6 * (1 - t * 0.5), 1 - t, 0.8);
      }
    });
  }

  /** Something broke. Shards thrown off a point on straight lines, tumbling as they go. */
  shatter(x: number, y: number, count = 8, spread = 34, color = RUI.red, ms = 460, depth = 10): void {
    const seeds = Array.from({ length: count }, (_, i) => ({
      a: Math.random() * TAU,
      d: spread * (0.4 + Math.random() * 0.8),
      s: 3 + Math.random() * 4,
      r: (Math.random() - 0.5) * 9,
      i,
    }));
    this.anim(depth, ms, (g, t) => {
      const e = easeOut(t);
      for (const p of seeds) {
        const px = x + Math.cos(p.a) * p.d * e;
        const py = y + Math.sin(p.a) * p.d * e + e * e * 14;
        const rot = p.a + p.r * t;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const P = (u: number, v: number) => pt(px, py, c, s, u, v);
        g.fillStyle(this.tint(p.i % 3 === 0 ? RUI.rust : color), (1 - t) * 0.9);
        g.fillPoints([P(p.s, 0), P(-p.s * 0.6, p.s * 0.7), P(-p.s * 0.4, -p.s * 0.8)], true);
      }
    });
  }

  /**
   * The F eruption: a full crown of spikes driving up round the rim of the circle, a looser
   * inner ring behind it and a few in the middle, all leaning outward. Out fast, back slowly.
   */
  spikeBurst(x: number, y: number, count = 10, r = 60, ms = 520, depth = 10, seed = 0): void {
    const rows = [
      { n: count, d: 0.92, lean: 0.4, len: 46, w: 10 },
      { n: Math.max(4, Math.round(count * 0.5)), d: 0.58, lean: 0.25, len: 38, w: 9 },
      { n: Math.max(3, Math.round(count * 0.2)), d: 0.22, lean: 0.12, len: 32, w: 9 },
    ];
    this.anim(depth, ms, (g, t) => {
      // Out fast, back slowly — the whole read is the moment they arrive. The outer crown lands
      // a beat after the middle, so the eruption visibly travels outward to the edge.
      rows.forEach((row, ri) => {
        const lag = (rows.length - 1 - ri) * 0.04;
        const lt = Phaser.Math.Clamp((t - lag) / (1 - lag), 0, 1);
        const up = lt < 0.28 ? easeOut(lt / 0.28) : 1 - easeIn((lt - 0.28) / 0.72);
        if (up <= 0) return;
        for (let i = 0; i < row.n; i++) {
          const a = (i / row.n + (jitter(seed, ri * 50 + i) - 0.5) * 0.2 / row.n) * TAU + seed + ri * 0.4;
          const d = r * row.d * (0.95 + jitter(seed, 20 + ri * 50 + i) * 0.1);
          const sx = x + Math.cos(a) * d;
          const sy = y + Math.sin(a) * d;
          // Lean outward, away from the centre.
          const lean = Math.cos(a) * row.lean;
          // The hole it came up through, lit from underneath.
          g.fillStyle(this.tint(RUI.voidDark), up * 0.8);
          g.fillEllipse(sx, sy + 6, row.w * 2.8, row.w * 1.3);
          g.fillStyle(this.tint(RUI.bright), up * 0.45);
          g.fillEllipse(sx, sy + 6, row.w * 1.9, row.w * 0.8);
          rustySpike(g, this.tint, sx, sy + 6, -Math.PI / 2 + lean,
            (row.len + jitter(seed, 60 + ri * 50 + i) * row.len * 0.8) * up, row.w * up, 1,
            { seed: seed + ri * 50 + i, wear: 0.7, barbs: 2, color: i % 3 === 0 ? RUI.rust : RUI.iron });
        }
      });
    });
  }

  /** An expanding ring of broken ground, round unless told otherwise: every reach Ruin has is a circle. */
  ring(x: number, y: number, r0: number, r1: number, color = RUI.red, ms = 460, depth = 9, squash = 1): void {
    const seed = Math.random() * 999;
    const n = Phaser.Math.Clamp(Math.round(r1 / 4), 28, 90);
    this.anim(depth, ms, (g, t) => {
      const r = r0 + (r1 - r0) * easeOut(t);
      const loop = (k: number) => Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU;
        const rr = r * k * (1 + (jitter(seed, i) - 0.5) * 0.05);
        return new Phaser.Geom.Point(x + Math.cos(a) * rr, y + Math.sin(a) * rr * squash);
      });
      g.lineStyle(Math.min(16, r1 * 0.14) * (1 - t) + 2, this.tint(color), (1 - t) * 0.25);
      g.strokePoints(loop(0.94), true, true);
      g.lineStyle(4.5 * (1 - t) + 1, this.tint(color), (1 - t) * 0.95);
      g.strokePoints(loop(1), true, true);
      g.lineStyle(1.4, this.tint(RUI.bone), (1 - t) * 0.6);
      g.strokePoints(loop(0.97), true, true);
      g.lineStyle(1.4, this.tint(RUI.rust), (1 - t) * 0.6);
      g.strokePoints(loop(0.84), true, true);
    });
  }

  /** Rust coming off something in a puff — the cheap "this got worse" beat. */
  rustPuff(x: number, y: number, count = 7, spread = 22, ms = 520, depth = 9): void {
    const seeds = Array.from({ length: count }, () => ({
      a: Math.random() * TAU, d: spread * (0.3 + Math.random() * 0.8), s: 1.6 + Math.random() * 2.6,
    }));
    this.anim(depth, ms, (g, t) => {
      const e = easeOut(t);
      for (const p of seeds) {
        const px = x + Math.cos(p.a) * p.d * e;
        const py = y + Math.sin(p.a) * p.d * e + e * 12;
        g.fillStyle(this.tint(RUI.rust), (1 - t) * 0.75);
        g.fillRect(px, py, p.s, p.s);
      }
    });
  }

  /** The floor splitting open in a round of real gashes, glowing while they are fresh, then closing. */
  crack(x: number, y: number, r = 50, ms = 620, depth = 4, squash = 1): void {
    void squash;
    const seed = Math.random() * 999;
    const arms = r > 90 ? 11 : 8;
    this.anim(depth, ms, (g, t) => {
      const fade = 1 - Math.max(0, (t - 0.35) / 0.65);
      const grow = easeOut(Math.min(1, t * 3.2));
      for (let i = 0; i < arms; i++) {
        const a = seed + (i / arms) * TAU + (jitter(seed, i) - 0.5) * 0.4;
        chasm(g, this.tint, x, y, a, r * (0.7 + jitter(seed, 20 + i) * 0.3), Math.min(9, r * 0.1) * fade, fade,
          { seed: seed + i * 7, grow, glow: RUI.bright, heat: Math.max(0, 1 - t * 1.6) });
      }
      // Chips kicked up and dropped again.
      for (let i = 0; i < arms; i++) {
        const a = seed * 2 + (i / arms) * TAU;
        const d = r * grow * (0.3 + jitter(seed, 40 + i) * 0.5);
        rubble(g, this.tint, x + Math.cos(a) * d, y + Math.sin(a) * d - Math.sin(Math.min(1, t * 1.6) * Math.PI) * 18,
          2.5 + jitter(seed, 60 + i) * 3, t * 8 + i, fade, seed + i);
      }
    });
  }

  /** The lock landing: a chain whipping out and a padlock snapping shut on the far end. */
  lockSnap(x0: number, y0: number, x1: number, y1: number, ms = 520, depth = 11): void {
    const seed = Math.random() * 999;
    this.anim(depth, ms, (g, t) => {
      const reach = Math.min(1, t * 3);
      const alpha = 1 - Math.max(0, (t - 0.55) / 0.45);
      chainRun(g, this.tint, x0, y0, x0 + (x1 - x0) * reach, y0 + (y1 - y0) * reach, alpha, 18 * (1 - reach), seed);
      // Three more lengths whipping in round the victim from every side.
      for (let i = 0; i < 3; i++) {
        const a = seed + (i / 3) * TAU;
        const far = 96 - 78 * easeOut(Math.min(1, t * 2.6));
        chainRun(g, this.tint, x1 + Math.cos(a) * (far + 34), y1 + Math.sin(a) * (far + 34),
          x1 + Math.cos(a) * far, y1 + Math.sin(a) * far, alpha * 0.9, 0, seed + i);
      }
      if (t > 0.28) {
        padlock(g, this.tint, x1, y1 - 44, 18 + (1 - alpha) * 4, alpha,
          Math.min(1, (t - 0.28) / 0.25), t * 20);
      }
    });
    this.flashIn(x1, y1, 26, RUI.ember, RUI.red, depth);
    this.ring(x1, y1, 60, 22, RUI.rust, 300, depth);
  }

  /** Impact — the standard "a Ruin thing hit you" beat: a flash, two crossed gashes and shards. */
  bite(x: number, y: number, size = 26, color = RUI.red, depth = 10): void {
    this.flashIn(x, y, size * 0.6, RUI.bone, color, depth);
    const rot = Math.random() * TAU;
    this.anim(depth + 1, 260, (g, t) => {
      const e = easeOut(Math.min(1, t * 2.5));
      for (const [k, w] of [[0, 1], [1.2, 0.75]]) {
        const ca = Math.cos(rot + k), sa = Math.sin(rot + k);
        const L = size * 1.7 * e * w, W = size * 0.2 * (1 - t) * w;
        const slash = (m: number) => [pt(x, y, ca, sa, -L, 0), pt(x, y, ca, sa, 0, -W * m), pt(x, y, ca, sa, L, 0), pt(x, y, ca, sa, 0, W * m)];
        g.fillStyle(this.tint(color), (1 - t) * 0.9);
        g.fillPoints(slash(1), true);
        g.fillStyle(this.tint(RUI.bone), (1 - t) * 0.95);
        g.fillPoints(slash(0.4), true);
      }
    });
    this.shatter(x, y, 9, size * 1.4, color, 460, depth);
  }
}

// ── Avatar ────────────────────────────────────────────────────────────────

const RUIN_AVATAR: AvatarSpec = {
  hands: [
    { r: 11, color: RUI.red, alpha: 0.2 },
    { r: 7, color: RUI.red, alpha: 0.97 },
    { r: 2.6, color: RUI.bright, alpha: 0.9, ox: -1.6, oy: -1.6 },
  ],
  eyeWhite: RUI.bone,
  eyePupil: RUI.voidDark,
  squash: { div: 13, x: 0.5, y: 0.3 },
};

/**
 * Ruin himself: a plain brick-red orb (the baked `elem-ruin`) wearing one thing — a broken
 * **crown of rusted spikes** driven up out of the top of his head — plus one small touch, the
 * empty right eye socket.
 *
 * The socket is painted over the rig's right eye in `drawExtras`: the base rig always builds
 * two eyes, so the only way to be down one is to put a hole on top of it.
 *
 * `setRuinLevel` (his HP loss) eats the spikes' metal and deepens the red under-glow; a cast
 * flares the spike tips. Mastery: longer spikes with ember-hot tips and a ruby set at their
 * root, ruinic green burning in the body's cracks, a ring of broken masonry orbiting him, ember
 * eyes and wider hand coronas.
 */
export class RuinAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = ruinMaster;
  protected formPower(): number { return Math.max(this.ruinLevel, this.flare * 0.6); }
  /** 0–1 — how far gone the frame is. Driven off the fighter's own HP ratio. */
  private ruinLevel = 0;
  /** Ability tell: brightens the spike tips for a moment after a cast. */
  private flare = 0;
  private seed = Math.random() * 999;

  constructor(scene: Phaser.Scene, tint: RuinColorFn, depth = 6) {
    super(scene, tint, depth, RUIN_AVATAR);
  }

  /** 0 = intact, 1 = about to fall apart. */
  setRuinLevel(v: number): void { this.ruinLevel = Phaser.Math.Clamp(v, 0, 1); }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 420);
    super.update(delta, x, y, alpha);
  }

  play(gesture: ArmGesture, angle?: number, duration?: number): void {
    this.flare = 1;
    super.play(gesture, angle, duration);
  }

  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? RUI.ember : RUI.bone);
    this.forEachHandLayer(0, (glow) => {
      glow.setRadius(on ? 14.5 : 11);
      glow.setFillStyle(this.tint(on ? RUI.ember : RUI.red), on ? 0.3 : 0.2);
    });
    this.forEachHandLayer(2, (core) => core.setFillStyle(this.tint(on ? RUI.ancient : RUI.bright), 0.9));
  }

  protected emitTrail(x: number, y: number): void {
    new RuinFx(this.scene, this.tint).rustPuff(x, y, 2, 6, 380, 4);
  }

  /**
   * The frame coming apart: a fracture radiating from the empty socket and another from low on
   * the flank, both widening with `ruinLevel`, plus a riveted iron patch holding the worst of it
   * together. Mastered, ruinic green burns in the bottom of every crack.
   */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const m = this.mastered;
    const bob = Math.sin(this.t * 2.6) * 1.1;
    const ex = x + 7.2 + Math.cos(this.facing) * 2.4;
    const ey = y - 4 + Math.sin(this.facing) * 2.0 + bob;
    const grow = 0.55 + this.ruinLevel * 0.45;
    if (m) {
      const glow = 0.45 + 0.25 * Math.sin(this.t * 4);
      crackWeb(g, this.tint, ex, ey, 13, this.seed, alpha * glow, grow, { runs: 4, color: RUI.ancient, width: 3.6 });
      crackWeb(g, this.tint, x - 7, y + 9, 12, this.seed + 7, alpha * glow, grow, { runs: 4, color: RUI.ancient, width: 3.6 });
    }
    crackWeb(g, this.tint, ex, ey, 13, this.seed, alpha * 0.85, grow, { runs: 4, color: RUI.voidDark, width: 1.6 });
    crackWeb(g, this.tint, x - 7, y + 9, 12, this.seed + 7, alpha * 0.85, grow, { runs: 4, color: RUI.voidDark, width: 1.6 });
    // Iron patch, bolted over the lower-right.
    const px = x + 9, py = y + 10;
    g.fillStyle(this.tint(RUI.voidDark), alpha * 0.6);
    g.fillRect(px - 4.5, py - 3.5 + 1, 9, 7);
    g.fillStyle(this.tint(RUI.iron), alpha * 0.95);
    g.fillRect(px - 4.5, py - 3.5, 9, 7);
    g.fillStyle(this.tint(RUI.rust), alpha * 0.8);
    g.fillRect(px - 4.5, py + 1.5, 9, 2);
    g.fillStyle(this.tint(m ? RUI.ember : RUI.bone), alpha * 0.85);
    for (const [rx, ry] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) g.fillCircle(px + rx, py + ry, 0.8);
  }

  /** Mastery: a ring of broken masonry and rust orbiting him, held up by the ruin itself. */
  private drawDebris(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number, front: boolean): void {
    for (let i = 0; i < 6; i++) {
      const p = this.t * 0.7 + (i / 6) * TAU;
      const inFront = Math.sin(p) > 0;
      if (inFront !== front) continue;
      const cx = x + Math.cos(p) * 32;
      const cy = y + 2 + Math.sin(p) * 11 + Math.sin(this.t * 2 + i) * 2;
      const sz = 3 + jitter(this.seed, 40 + i) * 2.5;
      const rot = this.t * (0.8 + i * 0.2);
      const pts: Phaser.Geom.Point[] = [];
      for (let k = 0; k < 5; k++) {
        const a = rot + (k / 5) * TAU;
        const d = sz * (0.65 + jitter(this.seed, 60 + i * 5 + k) * 0.5);
        pts.push(new Phaser.Geom.Point(cx + Math.cos(a) * d, cy + Math.sin(a) * d));
      }
      const shade = front ? 1 : 0.65;
      g.fillStyle(this.tint(RUI.ancient), alpha * 0.18 * shade);
      g.fillCircle(cx, cy, sz + 3);
      g.fillStyle(this.tint(i % 2 === 0 ? RUI.stone : RUI.rust), alpha * shade);
      g.fillPoints(pts, true);
      g.lineStyle(0.8, this.tint(RUI.ancient), alpha * 0.7 * shade);
      g.strokePoints(pts, true);
    }
  }

  /** A soft red under-glow that deepens as he comes apart. */
  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    const k = this.mastered ? 1.15 : 1;
    g.fillStyle(this.tint(RUI.red), a * (0.14 + this.ruinLevel * 0.1) * k);
    g.fillCircle(x, y, 27 * k);
    if (this.mastered) {
      g.lineStyle(1.2, this.tint(RUI.ancient), a * 0.5);
      g.strokeEllipse(x, y + 2, 64, 22);
      this.drawDebris(g, x, y, alpha, false);
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    const m = this.mastered;
    const heat = 0.35 + this.flare * 0.65;
    const lean = Math.cos(this.facing) * 1.5;

    // ── The crown of spikes ──
    // Three rusted spikes fanned up out of the crown, the middle one tallest. Upright rather
    // than facing-relative so the silhouette is a crown from every angle.
    const spikes = [
      { dx: -7.5, ang: -Math.PI / 2 - 0.55, len: 10 },
      { dx: 0, ang: -Math.PI / 2, len: 13 },
      { dx: 7.5, ang: -Math.PI / 2 + 0.55, len: 10 },
    ];
    spikes.forEach((s, i) => {
      const len = s.len * (m ? 1.25 : 1) + Math.sin(this.t * 3 + i) * 0.6;
      const rx = x + lean + s.dx;
      // Rooted just inside the crown and kept short: the health bar sits at y - 30.
      const ry = y - 14 + Math.abs(s.dx) * 0.3;
      rustySpike(g, this.tint, rx, ry, s.ang, len, 5.4, alpha,
        { seed: this.seed + i * 3, wear: 0.3 + this.ruinLevel * 0.6, barbs: 0, color: RUI.iron });
      // Tips burn on a cast; mastered, they always do.
      const tx = rx + Math.cos(s.ang) * len * 0.9;
      const ty = ry + Math.sin(s.ang) * len * 0.9;
      const glow = m ? Math.max(heat, 0.7) : heat * 0.7;
      g.fillStyle(this.tint(m ? RUI.ember : RUI.bright), alpha * 0.35 * glow);
      g.fillCircle(tx, ty, m ? 4.5 : 3.2);
    });
    // An iron band binding the spikes at the root.
    g.lineStyle(2.2, this.tint(RUI.ash), alpha);
    g.lineBetween(x + lean - 10, y - 13, x + lean + 10, y - 13);
    g.lineStyle(1, this.tint(RUI.rust), alpha * 0.9);
    g.lineBetween(x + lean - 10, y - 14, x + lean + 10, y - 14);

    // Mastery: a ruby set at the root of the crown, and the debris passing in front of him.
    if (m) {
      rubyJewel(g, this.tint, x + lean, y - 15, 4.2, this.t, alpha, this.seed);
      this.drawDebris(g, x, y, alpha, true);
    }

    // ── The empty socket ──
    // Painted over the rig's right eye. Same maths as the base rig's eye placement.
    const bob = Math.sin(this.t * 2.6) * 1.1;
    const ex = x + 7.2 + Math.cos(this.facing) * 2.4;
    const ey = y - 4 + Math.sin(this.facing) * 2.0 + bob;
    g.fillStyle(this.tint(RUI.voidDark), alpha);
    g.fillCircle(ex, ey, 5.2);
    g.fillStyle(this.tint(RUI.blood), alpha * 0.6);
    g.fillCircle(ex + 0.8, ey + 0.8, 3.2);
  }
}
