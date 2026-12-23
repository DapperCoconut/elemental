import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';

/**
 * Everything Depths draws.
 *
 * The element is a stretch of water with things living in it, so almost nothing here is a
 * shape on its own — every primitive is a *body*: a spine with a taper, a tail that swishes
 * off its own phase, fins that catch the light on one side only. The one silhouette that
 * matters more than the rest is the fish, because five of Depths' abilities are literally
 * "which fish was it", and a player has to be able to tell an icefish from a bomb fish while
 * it is crossing the arena at 600 px/s. That is why `fishBody` takes a profile rather than a
 * colour: the barracuda is long and thin, the pufferfish is a ball, and the reads never
 * depend on hue alone.
 *
 * The other rule: light in the deep comes from the things in it, never from above. Every
 * body is filled dark and lit along its top edge only.
 */

export type DepthsColorFn = ColorFn;

export const DPT = {
  /** The water itself, darkest first. */
  abyss: 0x04141d,
  deep: 0x0a2b3a,
  trench: 0x11455a,
  /** The element colour. */
  teal: 0x0e8f9c,
  cyan: 0x3fd8e8,
  foam: 0xd8f6ff,
  /** Eutrophication — the algae bullets and what they leave stuck to people. */
  algae: 0x7ac64b,
  algaeDeep: 0x35701f,
  lure: 0xc8ffa4,
  blood: 0xc4243a,
  scale: 0x9fb4b8,
  /** Oxygen: the air bubbles, real and fake. */
  air: 0xbff4ff,
  airDeep: 0x5fb8d6,
  /** Sawtooth Shredder. */
  tooth: 0xf4efe2,
  toothRoot: 0xb59a6a,
  /** The Angler's catch. */
  ice: 0x9fe8ff,
  frost: 0xe6fbff,
  cat: 0x9a7444,
  lion: 0xe2703c,
  lionRay: 0xffd9a0,
  venom: 0x9be34a,
  jelly: 0xd889ff,
  jellyGlow: 0xffc4ff,
  spark: 0xfff3a0,
  chum: 0x9e2a35,
  chumFat: 0xf0c8b0,
  /** The kraken — its arms, its mantle and the eye. */
  kraken: 0x6e3f8f,
  krakenDeep: 0x2a1440,
  beak: 0x181510,
  eyeGreen: 0x4dff7a,
  eyeRed: 0xff2a3a,
  bone: 0xf2f7f2,
  /** Diving brass — the oxygen gauge. */
  brassDeep: 0x5e3f17,
  brass: 0xc08a3a,
  brassLit: 0xf3d58e,
};

/**
 * What Angler (R) can land. Three are fish and are drawn with `fishBody`; the jellyfish and the
 * chum are not fish at all and have painters of their own (`jellyfish`, `chumChunk`).
 */
export type FishKind = 'catfish' | 'jellyfish' | 'lionfish' | 'icefish' | 'chum';
export const FISH_KINDS: FishKind[] = ['catfish', 'jellyfish', 'lionfish', 'icefish', 'chum'];

export const FISH_LABEL: Record<FishKind, string> = {
  catfish: 'Catfish',
  jellyfish: 'Jellyfish',
  lionfish: 'Lionfish',
  icefish: 'Icefish',
  chum: 'Chum',
};

export const FISH_COLOR: Record<FishKind, number> = {
  catfish: DPT.cat,
  jellyfish: DPT.jelly,
  lionfish: DPT.lion,
  icefish: DPT.ice,
  chum: DPT.chum,
};

/** How each fish is built. One table so a thrown fish and a held fish never disagree. */
export interface FishProfile {
  /** Body height as a fraction of length. A barracuda is 0.34; a pufferfish is 1.5. */
  depth: number;
  /** Tail fin size, again relative to length. Eels barely have one. */
  tail: number;
  teeth: boolean;
  /** Spines around the whole body. */
  spines?: boolean;
  /** A lit stripe down the flank. */
  stripe?: boolean;
  /** A lit fuse. */
  fuse?: boolean;
  /** A toothed rostrum sticking out past the nose. */
  saw?: boolean;
  /** A bill ground to a single point. */
  bill?: boolean;
  /** Pale constellations across the flank. */
  spots?: boolean;
  /** Oversized pectorals held out like a glider's. */
  wings?: boolean;
  /** Barbels trailing off the snout. The catfish. */
  whiskers?: boolean;
  /** A fan of banded venomous rays standing off the back and flanks. The lionfish. */
  rays?: boolean;
  /** No flesh left: ribs, a spine and a hollow socket where the eye was. */
  bones?: boolean;
}

export type BodyFish = 'catfish' | 'lionfish' | 'icefish';
export const FISH_PROFILE: Record<BodyFish, FishProfile> = {
  catfish: { depth: 0.62, tail: 0.22, teeth: false, whiskers: true },
  lionfish: { depth: 0.66, tail: 0.26, teeth: false, stripe: true, rays: true },
  icefish: { depth: 0.5, tail: 0.3, teeth: false, stripe: true },
};

// ── Primitives ────────────────────────────────────────────────────────────

/** Deterministic 0–1 noise, so anything that has to wobble the same way every frame can. */
export function jitter(seed: number, i: number): number {
  const v = Math.sin(seed * 57.7 + i * 311.3) * 28643.129;
  return v - Math.floor(v);
}

/** Local (along-spine, across-spine) → world, for a body rotated to `ang` about (x, y). */
function pt(x: number, y: number, ca: number, sa: number, u: number, v: number): Phaser.Geom.Point {
  return new Phaser.Geom.Point(x + ca * u - sa * v, y + sa * u + ca * v);
}

/**
 * A fish, nose-first along `ang`.
 *
 * Built from a spine rather than an ellipse so the profile actually changes the silhouette:
 * the outline walks the top edge from nose to tail and comes back along the belly, and every
 * fin, tooth and spine is hung off the same two axes. `wiggle` is a free-running phase — the
 * tail swishes and the body bends with it, which is the only thing that separates a fish from
 * a dart at a distance.
 */
export function fishBody(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, ang: number,
  len: number,
  color: number,
  alpha: number,
  profile: FishProfile,
  wiggle = 0,
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const h = len * profile.depth * 0.5;
  const swish = Math.sin(wiggle) * len * 0.09;
  const bend = Math.sin(wiggle - 0.8) * len * 0.04;
  const P = (u: number, v: number) => pt(x, y, ca, sa, u, v);

  // The spine's own curve, sampled the same way on both edges so the body bends as one.
  const curve = (u: number): number => bend * (0.5 - u / len);

  const top: Array<[number, number]> = [
    [0.50, 0.00], [0.34, -0.62], [0.10, -0.98], [-0.14, -0.86], [-0.34, -0.52], [-0.44, -0.26],
  ];
  const pts: Phaser.Geom.Point[] = [];
  for (const [u, v] of top) pts.push(P(u * len, v * h + curve(u * len)));
  // Tail root, then the fin's two lobes, then back to the root on the underside.
  pts.push(P(-0.44 * len, 0.26 * h + curve(-0.44 * len)));
  for (let i = top.length - 1; i >= 1; i--) {
    const [u, v] = top[i];
    pts.push(P(u * len, -v * h + curve(u * len)));
  }

  // Belly shadow first, offset down — a body lit only along its back.
  g.fillStyle(tint(DPT.abyss), alpha * 0.6);
  g.fillPoints(pts.map((p) => new Phaser.Geom.Point(p.x - sa * -2.2, p.y + ca * 2.2)), true);

  g.fillStyle(tint(color), alpha * 0.92);
  g.fillPoints(pts, true);
  g.lineStyle(1.3, tint(DPT.foam), alpha * 0.5);
  // Only the top edge gets the highlight.
  for (let i = 1; i < top.length; i++) {
    const a = P(top[i - 1][0] * len, top[i - 1][1] * h + curve(top[i - 1][0] * len));
    const b = P(top[i][0] * len, top[i][1] * h + curve(top[i][0] * len));
    g.lineBetween(a.x, a.y, b.x, b.y);
  }

  // Tail fin — the swish lives here, so it always trails the body's own bend.
  const root = P(-0.44 * len, curve(-0.44 * len));
  const tl = len * profile.tail;
  const up = P(-0.44 * len - tl, -tl * 1.15 + swish);
  const dn = P(-0.44 * len - tl * 0.85, tl * 1.05 + swish);
  const mid = P(-0.44 * len - tl * 0.4, swish * 0.5);
  g.fillStyle(tint(color), alpha * 0.8);
  g.fillPoints([root, up, mid], true);
  g.fillPoints([root, dn, mid], true);
  g.lineStyle(1.1, tint(DPT.foam), alpha * 0.35);
  g.lineBetween(root.x, root.y, up.x, up.y);
  g.lineBetween(root.x, root.y, dn.x, dn.y);

  // Dorsal + pectoral.
  const dA = P(0.06 * len, -0.95 * h);
  const dB = P(-0.14 * len, -0.86 * h);
  const dC = P(-0.04 * len, -1.7 * h);
  g.fillStyle(tint(color), alpha * 0.7);
  g.fillPoints([dA, dB, dC], true);
  const fA = P(0.16 * len, 0.5 * h);
  const fB = P(0.02 * len, 0.55 * h);
  const fC = P(0.04 * len, 1.25 * h + Math.sin(wiggle * 1.7) * 2);
  g.fillStyle(tint(DPT.abyss), alpha * 0.75);
  g.fillPoints([fA, fB, fC], true);

  if (profile.stripe) {
    const s0 = P(0.34 * len, -0.18 * h);
    const s1 = P(-0.36 * len, -0.1 * h);
    g.lineStyle(Math.max(1.2, h * 0.22), tint(DPT.foam), alpha * 0.22);
    g.lineBetween(s0.x, s0.y, s1.x, s1.y);
  }

  if (profile.spines) {
    // A pufferfish reads as a ball of needles or it reads as nothing.
    g.lineStyle(1.6, tint(DPT.foam), alpha * 0.75);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + wiggle * 0.2;
      const r0 = len * 0.42;
      const r1 = r0 + len * (0.16 + 0.05 * Math.sin(wiggle * 3 + i));
      g.lineBetween(x + Math.cos(a) * r0, y + Math.sin(a) * r0,
        x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    }
  }

  if (profile.teeth) {
    g.fillStyle(tint(DPT.bone), alpha * 0.95);
    for (let i = 0; i < 5; i++) {
      const u = (0.46 - i * 0.075) * len;
      const t0 = P(u, 0.14 * h);
      const t1 = P(u - len * 0.035, 0.14 * h);
      const t2 = P(u - len * 0.017, 0.44 * h);
      g.fillPoints([t0, t1, t2], true);
    }
  }

  if (profile.saw) {
    // A rostrum half again as long as the head, with teeth down both edges. It is the whole
    // read on this fish — everything else about a saw fish is a plain grey body.
    const r0 = P(0.5 * len, curve(0.5 * len));
    const r1 = P(0.98 * len, 0);
    g.lineStyle(Math.max(2.4, h * 0.34), tint(DPT.bone), alpha * 0.9);
    g.lineBetween(r0.x, r0.y, r1.x, r1.y);
    g.lineStyle(1, tint(DPT.abyss), alpha * 0.5);
    g.lineBetween(r0.x, r0.y, r1.x, r1.y);
    for (let i = 0; i < 7; i++) {
      const u = (0.56 + i * 0.06) * len;
      for (const side of [-1, 1]) {
        const a = P(u, side * h * 0.08);
        const b = P(u + len * 0.022, side * h * 0.5);
        g.lineStyle(1.7, tint(DPT.bone), alpha * 0.95);
        g.lineBetween(a.x, a.y, b.x, b.y);
      }
    }
  }

  if (profile.bill) {
    // One spike, tapered to nothing. Long enough that the fish arrives point-first.
    const b0 = P(0.46 * len, -h * 0.16);
    const b1 = P(0.46 * len, h * 0.16);
    const b2 = P(1.1 * len, 0);
    g.fillStyle(tint(DPT.abyss), alpha * 0.5);
    g.fillPoints([new Phaser.Geom.Point(b0.x, b0.y + 2), new Phaser.Geom.Point(b1.x, b1.y + 2),
      new Phaser.Geom.Point(b2.x, b2.y + 2)], true);
    g.fillStyle(tint(DPT.bone), alpha * 0.95);
    g.fillPoints([b0, b1, b2], true);
    g.lineStyle(1.2, tint(DPT.foam), alpha * 0.7);
    g.lineBetween(b0.x, b0.y, b2.x, b2.y);
  }

  if (profile.spots) {
    // Two staggered rows of pale checks — the one marking everybody recognises on sight.
    g.fillStyle(tint(DPT.foam), alpha * 0.5);
    for (let i = 0; i < 20; i++) {
      const row = Math.floor(i / 10);
      const u = (0.38 - (i % 10) * 0.085) * len;
      const v = (row === 0 ? -1 : 1) * h * (0.24 + jitter(11, i) * 0.42);
      const s = P(u, v + curve(u));
      g.fillCircle(s.x, s.y, Math.max(1.3, len * 0.024));
    }
    // A vast, permanently open mouth. It is a filter feeder — it never closes.
    const m0 = P(0.5 * len, -h * 0.18);
    const m1 = P(0.34 * len, -h * 0.5);
    const m2 = P(0.34 * len, h * 0.5);
    const m3 = P(0.5 * len, h * 0.18);
    g.fillStyle(tint(DPT.abyss), alpha * 0.9);
    g.fillPoints([m0, m1, m2, m3], true);
    g.lineStyle(1.4, tint(DPT.foam), alpha * 0.4);
    for (let i = 0; i < 4; i++) {
      const u = (0.44 - i * 0.03) * len;
      g.lineBetween(P(u, -h * 0.42).x, P(u, -h * 0.42).y, P(u, h * 0.42).x, P(u, h * 0.42).y);
    }
  }

  if (profile.wings) {
    // Pectorals held out stiff and translucent, beating on their own slower phase. A flying
    // fish that folded them would just be an icefish.
    const beat = Math.sin(wiggle * 0.8) * 0.25;
    for (const side of [-1, 1]) {
      const w0 = P(0.2 * len, side * h * 0.3);
      const w1 = P(-0.24 * len, side * h * 0.45);
      const w2 = P(-0.02 * len, side * h * (2.6 + beat));
      g.fillStyle(tint(color), alpha * 0.45);
      g.fillPoints([w0, w1, w2], true);
      g.lineStyle(1.1, tint(DPT.foam), alpha * 0.55);
      g.lineBetween(w0.x, w0.y, w2.x, w2.y);
      g.lineBetween(w1.x, w1.y, w2.x, w2.y);
      // Two ribs, so the fin reads as a wing rather than a smear.
      const rib = P(-0.12 * len, side * h * (1.4 + beat * 0.5));
      g.lineStyle(0.9, tint(DPT.foam), alpha * 0.3);
      g.lineBetween(w0.x, w0.y, rib.x, rib.y);
    }
  }

  if (profile.whiskers) {
    // Four barbels dragging off the snout, each drawn as three segments so they hang.
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      const spread = 0.45 + (i % 2) * 0.4;
      const root = P(0.44 * len, side * h * 0.24);
      let px = root.x;
      let py = root.y;
      g.lineStyle(1.5, tint(DPT.abyss), alpha * 0.85);
      for (let j = 1; j <= 3; j++) {
        const a = ang + side * spread + Math.sin(wiggle * 0.9 + i * 1.7 + j) * 0.22;
        const d = len * 0.17 * j;
        const cx = root.x + Math.cos(a) * d;
        const cy = root.y + Math.sin(a) * d;
        g.lineBetween(px, py, cx, cy);
        px = cx;
        py = cy;
      }
    }
  }

  if (profile.rays) {
    // Thirteen banded rays standing off the back and flanks, each a shaft with a pale bead of
    // venom on the tip. It is the only fish in the element whose *outline* is a warning, so
    // the rays are drawn long enough to double the silhouette.
    for (let i = 0; i < 13; i++) {
      const along = 0.34 - (i % 7) * 0.11;
      const side = i < 7 ? -1 : 1;
      const root = P(along * len, side * h * 0.55 + curve(along * len));
      const lean = ang + side * (0.9 + (i % 3) * 0.16) + Math.sin(wiggle * 0.7 + i) * 0.1;
      const reach = len * (0.5 + ((i * 7) % 5) * 0.07);
      const tipX = root.x + Math.cos(lean) * reach;
      const tipY = root.y + Math.sin(lean) * reach;
      g.lineStyle(2.4, tint(DPT.lionRay), alpha * 0.85);
      g.lineBetween(root.x, root.y, tipX, tipY);
      // Two dark bands down each ray — the read that says "do not touch this".
      g.lineStyle(2.6, tint(DPT.abyss), alpha * 0.7);
      for (const s of [0.34, 0.68]) {
        g.lineBetween(
          root.x + (tipX - root.x) * s, root.y + (tipY - root.y) * s,
          root.x + (tipX - root.x) * (s + 0.11), root.y + (tipY - root.y) * (s + 0.11),
        );
      }
      g.fillStyle(tint(DPT.venom), alpha * 0.9);
      g.fillCircle(tipX, tipY, 1.8 + Math.sin(wiggle * 2 + i) * 0.4);
    }
  }

  if (profile.bones) {
    // The flesh is gone. Ribs hang off a spine, and the fill above is left as the dark of the
    // gap between them rather than a body — a fish drawn as the space it used to fill.
    const spineA = P(0.44 * len, curve(0.44 * len));
    const spineB = P(-0.44 * len, curve(-0.44 * len));
    g.lineStyle(2.6, tint(DPT.abyss), alpha * 0.8);
    g.lineBetween(spineA.x, spineA.y, spineB.x, spineB.y);
    g.lineStyle(1.8, tint(DPT.bone), alpha * 0.95);
    g.lineBetween(spineA.x, spineA.y, spineB.x, spineB.y);
    for (let i = 0; i < 8; i++) {
      const u = (0.36 - i * 0.095) * len;
      const bow = h * (1 - Math.abs(i - 3.5) / 5.5);
      for (const side of [-1, 1]) {
        const a = P(u, side * h * 0.12 + curve(u));
        const b = P(u - len * 0.05, side * bow * 0.92 + curve(u));
        g.lineStyle(1.5, tint(DPT.bone), alpha * 0.9);
        g.lineBetween(a.x, a.y, b.x, b.y);
      }
    }
    // A hollow socket instead of an eye, and a jaw hanging open under it.
    const skull = P(0.36 * len, -0.26 * h);
    g.fillStyle(tint(DPT.abyss), alpha);
    g.fillCircle(skull.x, skull.y, Math.max(2, len * 0.075));
    g.lineStyle(1.3, tint(DPT.bone), alpha * 0.9);
    g.strokeCircle(skull.x, skull.y, Math.max(2, len * 0.075));
    const jawHang = Math.abs(Math.sin(wiggle * 0.9)) * 0.3;
    g.lineStyle(1.6, tint(DPT.bone), alpha * 0.9);
    g.lineBetween(P(0.5 * len, 0).x, P(0.5 * len, 0).y,
      P(0.2 * len, h * (0.5 + jawHang)).x, P(0.2 * len, h * (0.5 + jawHang)).y);
  }

  if (profile.fuse) {
    // A lit fuse curling off the back, sparking at the tip.
    const f0 = P(-0.1 * len, -1.0 * h);
    const f1 = P(-0.3 * len, -1.9 * h + Math.sin(wiggle * 4) * 3);
    const f2 = P(-0.12 * len, -2.5 * h + Math.cos(wiggle * 3) * 3);
    g.lineStyle(2, tint(DPT.abyss), alpha * 0.9);
    g.lineBetween(f0.x, f0.y, f1.x, f1.y);
    g.lineBetween(f1.x, f1.y, f2.x, f2.y);
    g.fillStyle(tint(DPT.foam), alpha);
    g.fillCircle(f2.x, f2.y, 2.4 + Math.abs(Math.sin(wiggle * 8)) * 1.6);
    g.fillStyle(tint(DPT.lion), alpha * 0.5);
    g.fillCircle(f2.x, f2.y, 5.5 + Math.abs(Math.sin(wiggle * 8)) * 3);
  }

  // Eye last, so nothing paints over it. A skeleton has a socket instead, drawn above.
  if (profile.bones) return;
  const eye = P(0.33 * len, -0.28 * h);
  g.fillStyle(tint(DPT.foam), alpha * 0.95);
  g.fillCircle(eye.x, eye.y, Math.max(1.4, len * 0.055));
  g.fillStyle(tint(DPT.abyss), alpha);
  g.fillCircle(eye.x + ca * 0.8, eye.y + sa * 0.8, Math.max(0.8, len * 0.028));
}

/**
 * One of the lionfish's poison barbs, hanging in the water where it was shed.
 *
 * A shed ray rather than a dart: a hard shaft with the same two dark bands the living fish
 * wears, a hooked barb near the point and a bead of venom on the tip that is the part that
 * actually has to be visible from across the arena.
 */
export function poisonBarb(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, ang: number, len: number, alpha: number, wig = 0,
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const P = (u: number, v: number) => pt(x, y, ca, sa, u, v);
  const pulse = 0.75 + 0.25 * Math.sin(wig * 2.4);

  // The venom's glow first, so the shaft sits on top of it.
  g.fillStyle(tint(DPT.venom), alpha * 0.16);
  g.fillCircle(P(len * 0.5, 0).x, P(len * 0.5, 0).y, len * 0.5 * pulse);

  const tail = P(-len * 0.5, 0);
  const tip = P(len * 0.5, 0);
  g.lineStyle(3.4, tint(DPT.abyss), alpha * 0.6);
  g.lineBetween(tail.x, tail.y + 1.4, tip.x, tip.y + 1.4);
  g.lineStyle(2.6, tint(DPT.lionRay), alpha * 0.95);
  g.lineBetween(tail.x, tail.y, tip.x, tip.y);
  g.lineStyle(2.8, tint(DPT.abyss), alpha * 0.75);
  for (const s of [-0.16, 0.1]) {
    const a = P(len * s, 0);
    const b = P(len * (s + 0.12), 0);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }

  // The hook: a single backward-facing barb, so it reads as a thing that stays in.
  const hookRoot = P(len * 0.24, 0);
  const hookTip = P(len * 0.02, len * 0.22);
  g.lineStyle(1.8, tint(DPT.lionRay), alpha * 0.9);
  g.lineBetween(hookRoot.x, hookRoot.y, hookTip.x, hookTip.y);

  g.fillStyle(tint(DPT.venom), alpha);
  g.fillCircle(tip.x, tip.y, 2.2 * pulse + 0.8);
  g.fillStyle(tint(DPT.foam), alpha * 0.8);
  g.fillCircle(tip.x - ca * 0.6, tip.y - sa * 0.6, 0.9);
}

/**
 * One kraken arm, drawn from the mantle out to wherever its tip currently is.
 *
 * Built as a chain of tapering segments with suckers down the underside rather than a
 * tapered line, because the whole tell of this ability is *reach* — an arm that has gone out
 * and taken somebody has to look different from one that is still curled up at home, and the
 * only way to show that at a glance is for the segments to visibly stretch apart.
 */
export function krakenArm(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, tipX: number, tipY: number, t: number, alpha: number,
  thickness: number, phase: number, grabbed: boolean,
): void {
  const segs = 9;
  const dx = tipX - x;
  const dy = tipY - y;
  const ang = Math.atan2(dy, dx);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  // A curl that is deep while the arm is idle and pulled almost straight while it is holding
  // something — the arm's own posture is the readout for whether it is spent.
  const curl = (grabbed ? 0.16 : 0.62) * Math.hypot(dx, dy);

  let px = x;
  let py = y;
  for (let i = 1; i <= segs; i++) {
    const s = i / segs;
    const wave = Math.sin(s * Math.PI) * Math.sin(t * 2.4 + phase) * curl * 0.4;
    const cx = x + dx * s + nx * (Math.sin(s * Math.PI) * curl * 0.5 + wave);
    const cy = y + dy * s + ny * (Math.sin(s * Math.PI) * curl * 0.5 + wave);
    const w = thickness * (1 - s * 0.82);
    g.lineStyle(w + 2.2, tint(DPT.krakenDeep), alpha * 0.8);
    g.lineBetween(px, py, cx, cy);
    g.lineStyle(w, tint(DPT.kraken), alpha * 0.95);
    g.lineBetween(px, py, cx, cy);
    // Suckers, alternating down the near edge.
    if (i % 2 === 0) {
      g.fillStyle(tint(DPT.foam), alpha * 0.4);
      g.fillCircle(cx + nx * w * 0.35, cy + ny * w * 0.35, Math.max(0.9, w * 0.22));
    }
    px = cx;
    py = cy;
  }
  if (grabbed) {
    // The coil around whatever it caught.
    g.lineStyle(thickness * 0.5, tint(DPT.kraken), alpha * 0.9);
    for (let i = 0; i < 3; i++) {
      g.strokeCircle(tipX, tipY, 12 + i * 5 + Math.sin(t * 6 + i) * 1.2);
    }
  }
}

/**
 * The kraken's head: a mantle with two lamp eyes and, at the centre of it, the beak — two
 * hooked halves of chitin with a ring of teeth behind them, opening and shutting on its own
 * slow rhythm. The beak is the part the eye is meant to land on, so it is the only thing here
 * drawn in a colour that is not underwater purple.
 */
export function krakenHead(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, r: number, t: number, alpha: number, gape: number, seed = 0,
): void {
  // The mantle: a bulb sitting behind the beak, breathing on its own phase.
  const breathe = 1 + Math.sin(t * 1.6 + seed) * 0.05;
  g.fillStyle(tint(DPT.abyss), alpha * 0.5);
  g.fillEllipse(x, y + r * 0.34, r * 2.5, r * 1.5);
  g.fillStyle(tint(DPT.krakenDeep), alpha * 0.95);
  g.fillEllipse(x, y - r * 0.12, r * 2.3 * breathe, r * 2.5 * breathe);
  g.fillStyle(tint(DPT.kraken), alpha * 0.9);
  g.fillEllipse(x, y - r * 0.2, r * 1.9 * breathe, r * 2.1 * breathe);
  g.fillStyle(tint(DPT.foam), alpha * 0.1);
  g.fillEllipse(x - r * 0.3, y - r * 0.8, r * 0.9, r * 0.7);

  // Warts, so the mantle is not a smooth balloon.
  g.fillStyle(tint(DPT.krakenDeep), alpha * 0.6);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + seed;
    const d = r * (0.5 + jitter(seed, i) * 0.7);
    g.fillCircle(x + Math.cos(a) * d, y - r * 0.2 + Math.sin(a) * d * 0.9, 1.6 + jitter(seed, 20 + i) * 1.6);
  }

  // Two lamp eyes with slot pupils.
  for (const side of [-1, 1]) {
    const ex = x + side * r * 0.78;
    const ey = y - r * 0.5;
    g.fillStyle(tint(DPT.lure), alpha * 0.2);
    g.fillCircle(ex, ey, r * 0.5);
    g.fillStyle(tint(DPT.foam), alpha * 0.95);
    g.fillEllipse(ex, ey, r * 0.56, r * 0.44);
    g.fillStyle(tint(DPT.abyss), alpha);
    g.fillRect(ex - r * 0.22, ey - r * 0.05, r * 0.44, r * 0.1);
  }

  // The beak. Two hooked halves, hinged apart on `gape`.
  const open = r * (0.12 + gape * 0.42);
  for (const side of [-1, 1]) {
    const pts = [
      new Phaser.Geom.Point(x, y + r * 0.28 + side * open),
      new Phaser.Geom.Point(x - r * 0.46, y + r * 0.5 + side * open * 0.5),
      new Phaser.Geom.Point(x + r * 0.5, y + r * 0.42 + side * open * 0.7),
      new Phaser.Geom.Point(x + r * 0.16, y + r * 0.28 + side * open * 1.5),
    ];
    g.fillStyle(tint(DPT.abyss), alpha * 0.9);
    g.fillPoints(pts, true);
    g.fillStyle(tint(DPT.beak), alpha);
    g.fillPoints(pts.map((p) => new Phaser.Geom.Point(p.x, p.y - side * 1.2)), true);
  }
  // The throat behind them, and the ring of teeth around it.
  g.fillStyle(tint(DPT.abyss), alpha);
  g.fillEllipse(x + r * 0.05, y + r * 0.36, r * 0.8, open * 1.7);
  g.fillStyle(tint(DPT.bone), alpha * 0.95);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const tx = x + r * 0.05 + Math.cos(a) * r * 0.34;
    const ty = y + r * 0.36 + Math.sin(a) * open * 0.72;
    g.fillTriangle(tx - 1.5, ty, tx + 1.5, ty, x + r * 0.05, y + r * 0.36);
  }
  g.lineStyle(1.4, tint(DPT.bone), alpha * 0.6);
  g.strokeEllipse(x + r * 0.05, y + r * 0.36, r * 0.8, open * 1.7);
}

/**
 * A healing algae orb: a bead of light with fronds of weed streaming off it. Drawn the same
 * way whether it is real (Eutrophication) or a lie (the anglerfish lure) — which is the whole
 * point of the passive, so the two must not be told apart by their art.
 *
 * `poison` swaps the palette to red for Algae Trap. Only the shape survives the swap, and
 * deliberately so: the caller decides *whose screen* gets the red, and everybody else is
 * shown a heal.
 */
export function algaeOrb(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, r: number, t: number, alpha: number, seed = 0, poison = false,
): void {
  const pulse = 0.85 + 0.15 * Math.sin(t * 2.6 + seed);
  const bright = poison ? DPT.blood : DPT.algae;
  const dark = poison ? DPT.krakenDeep : DPT.algaeDeep;
  const lit = poison ? DPT.chumFat : DPT.lure;

  g.fillStyle(tint(bright), alpha * 0.13);
  g.fillCircle(x, y, r * 2.6 * pulse);
  g.fillStyle(tint(bright), alpha * 0.2);
  g.fillCircle(x, y, r * 1.7 * pulse);

  // Fronds: five weeds swaying on their own phases, rooted at the bead.
  g.lineStyle(2, tint(dark), alpha * 0.85);
  for (let i = 0; i < 5; i++) {
    const base = (i / 5) * TAU + seed;
    let px = x;
    let py = y;
    for (let s = 1; s <= 4; s++) {
      const a = base + Math.sin(t * 1.6 + i * 1.3 + s * 0.5) * 0.5;
      const d = r * 0.75 * s;
      const cx = x + Math.cos(a) * d;
      const cy = y + Math.sin(a) * d * 0.85;
      g.lineBetween(px, py, cx, cy);
      px = cx;
      py = cy;
    }
    g.fillStyle(tint(bright), alpha * 0.7);
    g.fillCircle(px, py, 1.8);
  }

  g.fillStyle(tint(dark), alpha * 0.95);
  g.fillCircle(x, y, r * pulse);
  g.fillStyle(tint(bright), alpha);
  g.fillCircle(x, y, r * 0.68 * pulse);
  g.fillStyle(tint(lit), alpha);
  g.fillCircle(x - r * 0.22, y - r * 0.24, r * 0.3 * pulse);
}

/** A run of bubbles rising from a point — used raw by the Fx and by the avatar's gills. */
export function bubbleColumn(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, t: number, count: number, spread: number, rise: number, alpha: number,
  seed = 0,
): void {
  for (let i = 0; i < count; i++) {
    const ph = (t * 0.7 + jitter(seed, i)) % 1;
    const bx = x + Math.sin(t * 2 + i * 2.3) * spread * (0.3 + ph);
    const by = y - ph * rise;
    g.lineStyle(1.2, tint(DPT.foam), alpha * (1 - ph) * 0.7);
    g.strokeCircle(bx, by, 1.4 + jitter(seed, 40 + i) * 3 * (0.5 + ph));
  }
}

/**
 * The oxygen bar over a drowning fighter. Deliberately not the shared HealthBar: it has to sit
 * *above* the health bar, empty right-to-left, and go red-and-shaking in its last second, none
 * of which the shared bar does.
 */
export function oxygenBar(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, w: number, ratio: number, t: number, alpha: number,
): void {
  // A diver's air supply: a brass pressure dial on the left, plumbed into a glass-fronted
  // tank that drains as the victim drowns, with bubbles rising in what is left.
  const h = 8;
  const r = Phaser.Math.Clamp(ratio, 0, 1);
  const panic = r <= 0.2;
  const shake = panic ? Math.sin(t * 40) * 1.4 : 0;
  const bx = x - w / 2 + 6 + shake;
  const tw = w - 6;

  // Tank: brass shell, deep glass, then the air column.
  g.fillStyle(tint(DPT.abyss), alpha * 0.85);
  g.fillRoundedRect(bx - 2, y - 2, tw + 4, h + 4, (h + 4) / 2);
  g.fillStyle(tint(DPT.brassDeep), alpha);
  g.fillRoundedRect(bx - 1, y - 1, tw + 2, h + 2, (h + 2) / 2);
  g.fillStyle(tint(DPT.deep), alpha * 0.95);
  g.fillRoundedRect(bx + 1, y + 1, tw - 2, h - 2, (h - 2) / 2);
  const fillCol = r > 0.5 ? DPT.cyan : r > 0.2 ? DPT.teal : DPT.blood;
  const fw = (tw - 2) * r;
  if (fw > 1) {
    g.fillStyle(tint(fillCol), alpha);
    g.fillRoundedRect(bx + 1, y + 1, fw, h - 2, Math.min((h - 2) / 2, fw / 2));
    g.fillStyle(tint(DPT.foam), alpha * 0.45);
    g.fillRect(bx + 3, y + 1.6, Math.max(0, fw - 4), 1.4);
    // Bubbles drifting along inside the air that is left.
    for (let i = 0; i < 4; i++) {
      const px = bx + 3 + (((i * 13 + t * 11) % Math.max(1, fw - 4)));
      const py = y + h / 2 + Math.sin(t * 4 + i * 2) * 1.4;
      g.lineStyle(0.7, tint(DPT.foam), alpha * 0.75);
      g.strokeCircle(px, py, 0.9 + (i % 2) * 0.5);
    }
  }
  // Brass bands round the tank.
  g.fillStyle(tint(DPT.brass), alpha);
  for (const f of [0.33, 0.66]) g.fillRect(bx + tw * f - 1, y - 1, 2, h + 2);
  g.lineStyle(1, tint(DPT.brassLit), alpha * 0.7);
  g.strokeRoundedRect(bx - 1, y - 1, tw + 2, h + 2, (h + 2) / 2);

  // The pressure dial: brass bezel, pale face, a red zone and a needle that shivers in it.
  const dx = bx - 7, dy = y + h / 2, dr = 7;
  g.fillStyle(tint(DPT.abyss), alpha * 0.9);
  g.fillCircle(dx, dy, dr + 1.6);
  g.fillStyle(tint(DPT.brass), alpha);
  g.fillCircle(dx, dy, dr + 0.6);
  g.fillStyle(tint(DPT.brassLit), alpha * 0.8);
  g.fillCircle(dx - 1.5, dy - 1.5, dr * 0.5);
  g.fillStyle(tint(DPT.foam), alpha);
  g.fillCircle(dx, dy, dr - 1.4);
  const a0 = Math.PI * 0.75, sweep = Math.PI * 1.5;
  g.lineStyle(1.6, tint(DPT.blood), alpha * 0.9);
  g.beginPath();
  g.arc(dx, dy, dr - 2.6, a0, a0 + sweep * 0.2, false);
  g.strokePath();
  const na = a0 + sweep * r + (panic ? Math.sin(t * 50) * 0.08 : 0);
  g.lineStyle(1.2, tint(r <= 0 ? DPT.blood : DPT.abyss), alpha);
  g.lineBetween(dx, dy, dx + Math.cos(na) * (dr - 2), dy + Math.sin(na) * (dr - 2));
  g.fillStyle(tint(DPT.brassDeep), alpha);
  g.fillCircle(dx, dy, 1.2);
}

/** The lure's stalk: the illicium arcing over the crown with the esca on the end. */
export function illicium(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, reach: number, t: number, alpha: number,
): { x: number; y: number } {
  const sway = Math.sin(t * 1.7) * 0.22;
  const segs = 7;
  let px = x;
  let py = y;
  let ex = x;
  let ey = y;
  // Teal rather than the abyss colour, so the rod still reads against a dark floor.
  g.lineStyle(2.6, tint(DPT.trench), alpha * 0.95);
  for (let i = 1; i <= segs; i++) {
    const s = i / segs;
    // An arc that leans forward as it rises, so the bulb dangles in front of the face.
    const a = -Math.PI / 2 + sway + s * (1.15 + Math.sin(t * 2.1) * 0.1);
    const d = reach * s;
    const cx = x + Math.cos(a) * d * 0.85;
    const cy = y + Math.sin(a) * d;
    g.lineBetween(px, py, cx, cy);
    px = cx;
    py = cy;
    ex = cx;
    ey = cy;
  }
  return { x: ex, y: ey };
}

// ── The rework's painters ─────────────────────────────────────────────────

/**
 * An air bubble — the Drown passive's oxygen, and the lure's fake. Both are drawn by this one
 * function with the same arguments, which is the whole of the passive: nothing on screen tells
 * the real one from the bait.
 */
export function o2Bubble(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, r: number, t: number, alpha: number, seed = 0,
): void {
  const wob = Math.sin(t * 3.1 + seed) * 0.06;
  const bob = Math.sin(t * 1.9 + seed * 2) * 3;
  const cy = y + bob;
  // A soft halo so it reads from across a dark arena.
  g.fillStyle(tint(DPT.air), alpha * 0.1);
  g.fillCircle(x, cy, r * 1.9);
  // The film: a nearly clear body with a bright rim, wobbling as it rises against the water.
  g.fillStyle(tint(DPT.airDeep), alpha * 0.22);
  g.fillEllipse(x, cy, r * 2 * (1 + wob), r * 2 * (1 - wob));
  g.lineStyle(2.2, tint(DPT.air), alpha * 0.9);
  g.strokeEllipse(x, cy, r * 2 * (1 + wob), r * 2 * (1 - wob));
  g.lineStyle(1, tint(DPT.foam), alpha * 0.5);
  g.strokeEllipse(x, cy, r * 1.6 * (1 + wob), r * 1.6 * (1 - wob));
  // Window highlight, and a crescent of reflected light on the underside.
  g.fillStyle(tint(DPT.foam), alpha * 0.95);
  g.fillEllipse(x - r * 0.38, cy - r * 0.42, r * 0.5, r * 0.32);
  g.fillStyle(tint(DPT.foam), alpha * 0.6);
  g.fillCircle(x - r * 0.05, cy - r * 0.62, r * 0.1);
  g.lineStyle(1.6, tint(DPT.foam), alpha * 0.45);
  g.beginPath();
  g.arc(x, cy, r * 0.72, Math.PI * 0.2, Math.PI * 0.75, false);
  g.strokePath();
  // Two little bubbles orbiting inside, so it is clearly full of *air*.
  for (let i = 0; i < 2; i++) {
    const a = t * (1.4 + i * 0.6) + seed + i * 2.6;
    g.lineStyle(1, tint(DPT.foam), alpha * 0.7);
    g.strokeCircle(x + Math.cos(a) * r * 0.38, cy + Math.sin(a) * r * 0.3, r * (0.13 + i * 0.05));
  }
}

/** One algae bullet in flight: a wet green clot with weed streaming off the back of it. */
export function algaeBullet(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, ang: number, size: number, t: number, alpha: number, seed = 0,
): void {
  const back = ang + Math.PI;
  g.lineStyle(1.6, tint(DPT.algaeDeep), alpha * 0.85);
  for (let i = 0; i < 3; i++) {
    const spread = (i - 1) * 0.45;
    let px = x;
    let py = y;
    for (let s = 1; s <= 3; s++) {
      const a = back + spread + Math.sin(t * 14 + seed + i * 2 + s) * 0.35;
      const cx = px + Math.cos(a) * size * 0.8;
      const cy = py + Math.sin(a) * size * 0.8;
      g.lineBetween(px, py, cx, cy);
      px = cx;
      py = cy;
    }
  }
  g.fillStyle(tint(DPT.algae), alpha * 0.25);
  g.fillCircle(x, y, size * 1.6);
  g.fillStyle(tint(DPT.algaeDeep), alpha);
  g.fillCircle(x, y, size);
  g.fillStyle(tint(DPT.algae), alpha);
  g.fillCircle(x + Math.cos(ang) * size * 0.2, y + Math.sin(ang) * size * 0.2, size * 0.7);
  g.fillStyle(tint(DPT.lure), alpha * 0.9);
  g.fillCircle(x - size * 0.25, y - size * 0.3, size * 0.25);
}

/**
 * Algae stuck to a body: `n` clumps (up to 8) in fixed seats around it, each a little mat of
 * weed with fronds waving off it. The count is readable at a glance, which is the point — it is
 * how fast you are drowning.
 */
export function algaeCling(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, n: number, bodyR: number, t: number, alpha: number,
): void {
  for (let i = 0; i < n; i++) {
    const a = (i / 8) * TAU + 0.4;
    const cx = x + Math.cos(a) * bodyR * 0.78;
    const cy = y + Math.sin(a) * bodyR * 0.78;
    g.lineStyle(1.4, tint(DPT.algaeDeep), alpha * 0.9);
    for (let k = 0; k < 3; k++) {
      const fa = a + (k - 1) * 0.5 + Math.sin(t * 3 + i + k) * 0.3;
      g.lineBetween(cx, cy, cx + Math.cos(fa) * 9, cy + Math.sin(fa) * 9);
    }
    g.fillStyle(tint(DPT.algaeDeep), alpha);
    g.fillEllipse(cx, cy, 9, 7);
    g.fillStyle(tint(DPT.algae), alpha);
    g.fillEllipse(cx - 0.8, cy - 0.8, 6, 4.4);
  }
}

/**
 * A shark's tooth, point first along `ang`: a broad cream blade with serrated edges and a dark
 * root. `grind` > 0 while it is chewing into somebody — the edge shivers and throws sparks of
 * blood off the serrations.
 */
export function sharkTooth(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, ang: number, len: number, alpha: number, t: number, grind = 0,
): void {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const shiver = grind > 0 ? Math.sin(t * 70) * 1.6 : 0;
  const P = (u: number, v: number) => pt(x - sa * shiver, y + ca * shiver, ca, sa, u, v);
  const half = len * 0.42;
  // Serrated outline: tip, down one edge in teeth, the root, back up the other edge.
  const outline: Phaser.Geom.Point[] = [P(len * 0.6, 0)];
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const s = i / steps;
    const u = len * (0.6 - s * 1.0);
    const v = half * s;
    outline.push(P(u + len * 0.04, -(v - (i % 2 ? 0 : 2.2))));
  }
  outline.push(P(-len * 0.5, -half * 0.7), P(-len * 0.55, 0), P(-len * 0.5, half * 0.7));
  for (let i = steps; i >= 1; i--) {
    const s = i / steps;
    const u = len * (0.6 - s * 1.0);
    const v = half * s;
    outline.push(P(u + len * 0.04, v - (i % 2 ? 0 : 2.2)));
  }
  g.fillStyle(tint(DPT.abyss), alpha * 0.5);
  g.fillPoints(outline.map((p) => new Phaser.Geom.Point(p.x, p.y + 2)), true);
  g.fillStyle(tint(DPT.tooth), alpha);
  g.fillPoints(outline, true);
  // The root, stained dark where it sat in the gum.
  g.fillStyle(tint(DPT.toothRoot), alpha * 0.9);
  g.fillPoints([P(-len * 0.3, -half * 0.55), P(-len * 0.5, -half * 0.7), P(-len * 0.55, 0),
    P(-len * 0.5, half * 0.7), P(-len * 0.3, half * 0.55)], true);
  // A lit ridge down the blade.
  g.lineStyle(1.4, tint(DPT.foam), alpha * 0.85);
  const r0 = P(len * 0.5, 0);
  const r1 = P(-len * 0.2, -half * 0.25);
  g.lineBetween(r0.x, r0.y, r1.x, r1.y);
  if (grind > 0) {
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1;
      const ph = (t * 6 + i * 0.27) % 1;
      const e = P(len * (0.1 + 0.1 * i), side * half * (0.5 + ph));
      g.fillStyle(tint(DPT.blood), alpha * (1 - ph) * grind);
      g.fillCircle(e.x, e.y, 2.2 * (1 - ph) + 0.6);
    }
  }
}

/**
 * The Angler's whirlpool: a dark funnel in the floor with spiral arms of foam turning into it.
 * The arms rotate inward, which is the read that it pulls.
 */
export function whirlpool(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, r: number, t: number, alpha: number,
): void {
  const sq = 0.62;
  g.fillStyle(tint(DPT.trench), alpha * 0.35);
  g.fillEllipse(x, y, r * 2, r * 2 * sq);
  g.fillStyle(tint(DPT.deep), alpha * 0.5);
  g.fillEllipse(x, y, r * 1.35, r * 1.35 * sq);
  g.fillStyle(tint(DPT.abyss), alpha * 0.85);
  g.fillEllipse(x, y, r * 0.55, r * 0.55 * sq);
  const arms = 5;
  for (let k = 0; k < arms; k++) {
    const base = (k / arms) * TAU - t * 2.4;
    for (const [w, c, al] of [[4.2, DPT.teal, 0.55], [1.8, DPT.foam, 0.85]] as [number, number, number][]) {
      g.lineStyle(w, tint(c), alpha * al);
      g.beginPath();
      for (let i = 0; i <= 16; i++) {
        const s = i / 16;
        const a = base + s * 3.2;
        const rr = r * (1 - s * 0.82);
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr * sq;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.strokePath();
    }
  }
  g.lineStyle(2, tint(DPT.cyan), alpha * 0.6);
  g.strokeEllipse(x, y, r * 2, r * 2 * sq);
  // Flotsam circling the drain.
  for (let i = 0; i < 6; i++) {
    const a = -t * (1.6 + i * 0.2) + i * 1.1;
    const rr = r * (0.35 + jitter(7, i) * 0.55);
    g.fillStyle(tint(DPT.foam), alpha * 0.7);
    g.fillCircle(x + Math.cos(a) * rr, y + Math.sin(a) * rr * sq, 1.6);
  }
}

/**
 * A jellyfish: a translucent bell with a frilled rim and a curtain of trailing tentacles. While
 * `charged` (it just stung somebody) the bell flashes and sparks crawl down the tentacles.
 */
export function jellyfish(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, size: number, t: number, alpha: number, seed = 0, charged = 0,
): void {
  const pulse = 1 + Math.sin(t * 3.2 + seed) * 0.08;
  const bw = size * 1.2 * pulse;
  const bh = size * 0.85 / pulse;
  const rimY = y + bh * 0.1;
  // Glow.
  g.fillStyle(tint(DPT.jellyGlow), alpha * (0.14 + charged * 0.3));
  g.fillCircle(x, y, size * 1.6);
  // Tentacles first so the bell sits over their roots.
  for (let i = 0; i < 7; i++) {
    const rx = x + (i / 6 - 0.5) * bw * 1.6;
    let px = rx;
    let py = rimY;
    const len = size * (1.1 + jitter(seed, i) * 0.6);
    g.lineStyle(i % 2 ? 1.2 : 2, tint(i % 2 ? DPT.jellyGlow : DPT.jelly), alpha * 0.75);
    for (let s = 1; s <= 5; s++) {
      const cx = rx + Math.sin(t * 2.6 + i + s * 0.9 + seed) * size * 0.16 * s / 5;
      const cy = rimY + len * (s / 5);
      g.lineBetween(px, py, cx, cy);
      if (charged > 0 && (s + i + Math.floor(t * 20)) % 3 === 0) {
        g.fillStyle(tint(DPT.spark), alpha * charged);
        g.fillCircle(cx, cy, 1.8);
      }
      px = cx;
      py = cy;
    }
  }
  // Bell: a dome (top half ellipse) with a frilled skirt.
  const dome: Phaser.Geom.Point[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI + (i / 14) * Math.PI;
    dome.push(new Phaser.Geom.Point(x + Math.cos(a) * bw, rimY + Math.sin(a) * bh));
  }
  for (let i = 8; i >= 0; i--) {
    const u = i / 8;
    dome.push(new Phaser.Geom.Point(x - bw + u * bw * 2, rimY + (i % 2 ? size * 0.14 : 0)));
  }
  g.fillStyle(tint(DPT.jelly), alpha * (0.55 + charged * 0.3));
  g.fillPoints(dome, true);
  g.lineStyle(1.4, tint(DPT.jellyGlow), alpha * 0.9);
  g.strokePoints(dome, true, true);
  // Inner organs — four horseshoe gonads glowing through the bell.
  for (let i = 0; i < 4; i++) {
    const ox = x + (i - 1.5) * bw * 0.32;
    g.lineStyle(1.6, tint(DPT.jellyGlow), alpha * 0.8);
    g.beginPath();
    g.arc(ox, rimY - bh * 0.4, size * 0.12, Math.PI, 0, false);
    g.strokePath();
  }
  g.fillStyle(tint(DPT.foam), alpha * 0.7);
  g.fillEllipse(x - bw * 0.35, rimY - bh * 0.62, bw * 0.4, bh * 0.22);
  if (charged > 0) {
    // Arcing crackle round the bell.
    g.lineStyle(1.6, tint(DPT.spark), alpha * charged);
    for (let k = 0; k < 3; k++) {
      const a0 = t * 9 + k * 2.1;
      let px = x + Math.cos(a0) * bw * 1.1;
      let py = rimY - bh * 0.3 + Math.sin(a0) * bh * 1.1;
      for (let s = 0; s < 3; s++) {
        const nx = px + (jitter(t * 30 + k, s) - 0.5) * 12;
        const ny = py + (jitter(t * 30 + k, s + 9) - 0.5) * 12;
        g.lineBetween(px, py, nx, ny);
        px = nx; py = ny;
      }
    }
  }
}

/** A gobbet of chum: raw red meat marbled with fat, a white knuckle of bone sticking out. */
export function chumChunk(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, size: number, alpha: number, seed = 0,
): void {
  const pts: Phaser.Geom.Point[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const rr = size * (0.75 + jitter(seed, i) * 0.4);
    pts.push(new Phaser.Geom.Point(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8));
  }
  g.fillStyle(tint(DPT.abyss), alpha * 0.5);
  g.fillPoints(pts.map((p) => new Phaser.Geom.Point(p.x, p.y + 2)), true);
  g.fillStyle(tint(DPT.chum), alpha);
  g.fillPoints(pts, true);
  g.lineStyle(1.6, tint(DPT.chumFat), alpha * 0.8);
  g.lineBetween(x - size * 0.5, y - size * 0.1, x + size * 0.3, y + size * 0.25);
  g.lineBetween(x - size * 0.2, y - size * 0.45, x + size * 0.15, y - size * 0.1);
  // The bone.
  g.fillStyle(tint(DPT.bone), alpha);
  g.fillRect(x + size * 0.35, y - size * 0.2, size * 0.7, size * 0.22);
  g.fillCircle(x + size * 1.05, y - size * 0.24, size * 0.16);
  g.fillCircle(x + size * 1.05, y + size * 0.02, size * 0.16);
  // Blood clouding off it.
  g.fillStyle(tint(DPT.blood), alpha * 0.25);
  g.fillCircle(x - size * 0.4, y + size * 0.6, size * 0.5);
}

/** A slick of frost on the floor (icefish trail, and its burst). Pale, cracked and glinting. */
export function frostPatch(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, r: number, t: number, alpha: number, seed = 0,
): void {
  const pts: Phaser.Geom.Point[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const rr = r * (0.82 + jitter(seed, i) * 0.3);
    pts.push(new Phaser.Geom.Point(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.62));
  }
  g.fillStyle(tint(DPT.ice), alpha * 0.28);
  g.fillPoints(pts, true);
  g.lineStyle(1.4, tint(DPT.frost), alpha * 0.6);
  g.strokePoints(pts, true, true);
  // Crystal spokes.
  g.lineStyle(1, tint(DPT.frost), alpha * 0.55);
  for (let i = 0; i < 5; i++) {
    const a = jitter(seed, 30 + i) * TAU;
    const l = r * (0.4 + jitter(seed, 40 + i) * 0.5);
    g.lineBetween(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l * 0.62);
  }
  const glint = (t * 0.8 + jitter(seed, 50)) % 1;
  g.fillStyle(tint(DPT.foam), alpha * Math.sin(glint * Math.PI) * 0.9);
  g.fillCircle(x + (jitter(seed, 51) - 0.5) * r, y + (jitter(seed, 52) - 0.5) * r * 0.5, 1.8);
}

/**
 * One tentacle standing up out of the floor (Tentacle Thrash, and Chum's arms). The base is a
 * ragged hole; the arm rises from it in tapering segments with a row of suckers, swaying on its
 * own phase. `slam` 0→1 lays it over along `slamAng`, so a recast reads as every arm in the
 * wall coming down the same way at once.
 */
export function floorTentacle(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, h: number, t: number, alpha: number, phase: number,
  slam = 0, slamAng = 0, grow = 1, thickness = 11,
): void {
  // The hole it came out of.
  g.fillStyle(tint(DPT.abyss), alpha * 0.85);
  g.fillEllipse(x, y, thickness * 2.6, thickness * 1.2);
  g.lineStyle(1.6, tint(DPT.trench), alpha * 0.8);
  g.strokeEllipse(x, y, thickness * 2.8, thickness * 1.3);
  if (grow <= 0) return;
  const up = -Math.PI / 2;
  // Ease the angle from straight up toward the slam direction (shortest way round).
  let d = slamAng - up;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  const ang = up + d * slam;
  const len = h * grow * (1 + slam * 0.35);
  const segs = 8;
  let px = x;
  let py = y;
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);
  for (let i = 1; i <= segs; i++) {
    const s = i / segs;
    const sway = Math.sin(t * 2.6 + phase + s * 2.4) * len * 0.12 * s * (1 - slam);
    const curl = s > 0.75 ? Math.sin((s - 0.75) * 4 * Math.PI * 0.5) * len * 0.12 * (1 - slam) : 0;
    const cx = x + Math.cos(ang) * len * s + nx * (sway + curl);
    const cy = y + Math.sin(ang) * len * s + ny * (sway + curl);
    const w = thickness * (1 - s * 0.8);
    g.lineStyle(w + 2.4, tint(DPT.krakenDeep), alpha * 0.85);
    g.lineBetween(px, py, cx, cy);
    g.lineStyle(w, tint(DPT.kraken), alpha);
    g.lineBetween(px, py, cx, cy);
    if (i % 2 === 0 && w > 2.5) {
      g.fillStyle(tint(DPT.jellyGlow), alpha * 0.45);
      g.fillCircle(cx + nx * w * 0.3, cy + ny * w * 0.3, Math.max(1, w * 0.2));
    }
    px = cx;
    py = cy;
  }
  // A highlight down the lit side.
  g.lineStyle(1, tint(DPT.foam), alpha * 0.25);
  g.lineBetween(x - nx * thickness * 0.25, y - ny * thickness * 0.25, px, py);
}

/**
 * A kraken arm lying along a stretch of the arena's border, coiled and breathing, suckers
 * turned inward. Release the Kraken lines the left, top and right walls with these.
 */
export function borderTentacle(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x0: number, y0: number, x1: number, y1: number, inX: number, inY: number,
  t: number, alpha: number, thickness: number, phase: number,
): void {
  const segs = 22;
  const dx = x1 - x0;
  const dy = y1 - y0;
  let px = x0;
  let py = y0;
  for (let i = 1; i <= segs; i++) {
    const s = i / segs;
    const wave = Math.sin(s * 9 + t * 2.2 + phase) * thickness * 0.55;
    const cx = x0 + dx * s + inX * wave;
    const cy = y0 + dy * s + inY * wave;
    const w = thickness * (0.55 + 0.45 * Math.sin(s * Math.PI));
    g.lineStyle(w + 3, tint(DPT.krakenDeep), alpha * 0.9);
    g.lineBetween(px, py, cx, cy);
    g.lineStyle(w, tint(DPT.kraken), alpha);
    g.lineBetween(px, py, cx, cy);
    if (i % 2 === 0) {
      g.fillStyle(tint(DPT.jellyGlow), alpha * 0.4);
      g.fillCircle(cx + inX * w * 0.4, cy + inY * w * 0.4, Math.max(1.2, w * 0.18));
    }
    px = cx;
    py = cy;
  }
}

/**
 * The Kraken itself, at the top of the arena: a vast mantle mostly above the screen, and in the
 * middle of it the one giant eye. `col` is the eye's current light (green or red); `blink`
 * 0→1 squeezes the lids shut for the change, `warn` 0→1 is the beat between going red and
 * striking, drawn as the pupil narrowing to a slit.
 */
export function krakenGiant(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, r: number, t: number, alpha: number, col: number, blink = 0, warn = 0,
): void {
  const breathe = 1 + Math.sin(t * 1.3) * 0.03;
  // The mantle, a dome hanging down from above the screen.
  g.fillStyle(tint(DPT.abyss), alpha * 0.55);
  g.fillEllipse(x, y + r * 0.2, r * 3.4, r * 2.2);
  g.fillStyle(tint(DPT.krakenDeep), alpha);
  g.fillEllipse(x, y - r * 0.15, r * 3.1 * breathe, r * 2.1 * breathe);
  g.fillStyle(tint(DPT.kraken), alpha * 0.9);
  g.fillEllipse(x, y - r * 0.3, r * 2.6 * breathe, r * 1.7 * breathe);
  // Warts.
  g.fillStyle(tint(DPT.krakenDeep), alpha * 0.7);
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * (0.05 + jitter(3, i) * 0.9);
    const d = r * (0.6 + jitter(4, i) * 0.6);
    g.fillCircle(x + Math.cos(a) * d * 1.3, y - r * 0.3 + Math.sin(a) * d * 0.5, 2 + jitter(5, i) * 2.6);
  }
  // Light thrown by the eye onto the mantle around it.
  g.fillStyle(tint(col), alpha * 0.16);
  g.fillCircle(x, y + r * 0.1, r * 1.3);
  // The eye: socket, sclera, iris in the eye colour, pupil.
  const er = r * 0.62;
  const ey = y + r * 0.12;
  g.fillStyle(tint(DPT.abyss), alpha);
  g.fillEllipse(x, ey, er * 2.4, er * 1.7);
  g.fillStyle(tint(0xf3eccd), alpha);
  g.fillEllipse(x, ey, er * 2.1, er * 1.45);
  // Bloodshot veins.
  g.lineStyle(1, tint(DPT.blood), alpha * 0.5);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    g.lineBetween(x + Math.cos(a) * er, ey + Math.sin(a) * er * 0.68,
      x + Math.cos(a + 0.2) * er * 0.6, ey + Math.sin(a + 0.2) * er * 0.4);
  }
  const look = Math.sin(t * 0.9) * er * 0.12;
  g.fillStyle(tint(col), alpha * 0.35);
  g.fillCircle(x + look, ey, er * 0.78);
  g.fillStyle(tint(col), alpha);
  g.fillCircle(x + look, ey, er * 0.6);
  g.fillStyle(tint(DPT.foam), alpha * 0.4);
  g.fillCircle(x + look, ey, er * 0.36);
  // Pupil: a wide oval at rest, a thin vertical slit in the warning beat.
  const pw = er * (0.3 - warn * 0.22);
  g.fillStyle(tint(DPT.abyss), alpha);
  g.fillEllipse(x + look, ey, pw * 2, er * 1.05);
  g.fillStyle(tint(DPT.foam), alpha * 0.9);
  g.fillCircle(x + look - er * 0.28, ey - er * 0.28, er * 0.12);
  // Lids, closing from top and bottom for a blink.
  if (blink > 0) {
    g.fillStyle(tint(DPT.krakenDeep), alpha);
    g.fillEllipse(x, ey - er * 0.72 * (1 - blink) - er * 0.4, er * 2.5, er * 1.5 * blink + er * 0.2);
    g.fillEllipse(x, ey + er * 0.72 * (1 - blink) + er * 0.4, er * 2.5, er * 1.5 * blink + er * 0.2);
  }
  g.lineStyle(3, tint(DPT.krakenDeep), alpha);
  g.strokeEllipse(x, ey, er * 2.15, er * 1.5);
}

/**
 * The eye's searchlight: a cone of its colour from the eye across the whole arena. Drawn as
 * nested wedges so it is bright along the centre line and soft at the edges, with motes of
 * light drifting in it.
 */
export function eyeBeam(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  ex: number, ey: number, reach: number, spread: number, col: number, t: number, alpha: number,
  sweep = 0,
): void {
  const dir = Math.PI / 2 + sweep;
  for (const [k, al] of [[1, 0.06], [0.7, 0.07], [0.4, 0.09]] as [number, number][]) {
    const a0 = dir - spread * k;
    const a1 = dir + spread * k;
    g.fillStyle(tint(col), alpha * al);
    g.fillTriangle(ex, ey, ex + Math.cos(a0) * reach, ey + Math.sin(a0) * reach,
      ex + Math.cos(a1) * reach, ey + Math.sin(a1) * reach);
  }
  for (let i = 0; i < 14; i++) {
    const ph = (t * 0.25 + jitter(11, i)) % 1;
    const a = dir + (jitter(12, i) - 0.5) * spread * 1.6;
    const d = reach * (0.15 + ph * 0.8);
    g.fillStyle(tint(col), alpha * 0.5 * Math.sin(ph * Math.PI));
    g.fillCircle(ex + Math.cos(a) * d, ey + Math.sin(a) * d, 1.6);
  }
}

/**
 * The arena under water: a teal wash over the floor, slanting shafts of light from the surface
 * swaying slowly, and a net of caustic ripples crawling across everything.
 */
export function underwater(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  x: number, y: number, w: number, h: number, t: number, alpha: number,
): void {
  g.fillStyle(tint(DPT.teal), alpha * 0.13);
  g.fillRect(x, y, w, h);
  // Deeper toward the bottom.
  g.fillStyle(tint(DPT.deep), alpha * 0.12);
  g.fillRect(x, y + h * 0.55, w, h * 0.45);
  // Light shafts.
  for (let i = 0; i < 6; i++) {
    const cx = x + w * (0.08 + i * 0.17) + Math.sin(t * 0.3 + i * 1.7) * 30;
    const sw = 26 + jitter(21, i) * 40;
    const slant = 120;
    g.fillStyle(tint(DPT.foam), alpha * (0.035 + 0.02 * Math.sin(t * 0.7 + i)));
    g.fillPoints([
      new Phaser.Geom.Point(cx - sw, y), new Phaser.Geom.Point(cx + sw, y),
      new Phaser.Geom.Point(cx + sw * 1.8 + slant, y + h), new Phaser.Geom.Point(cx - sw * 0.6 + slant, y + h),
    ], true);
  }
  // Caustics: two families of wavy lines crossing each other.
  g.lineStyle(1.2, tint(DPT.cyan), alpha * 0.09);
  const rows = 9;
  for (let r = 0; r < rows; r++) {
    const by = y + (r + 0.5) * (h / rows);
    g.beginPath();
    for (let i = 0; i <= 24; i++) {
      const px = x + (i / 24) * w;
      const py = by + Math.sin(i * 0.9 + t * 1.1 + r * 1.3) * 9 + Math.sin(i * 0.37 - t * 0.7) * 6;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokePath();
  }
  const cols = 12;
  for (let c = 0; c < cols; c++) {
    const bx = x + (c + 0.5) * (w / cols);
    g.beginPath();
    for (let i = 0; i <= 16; i++) {
      const py = y + (i / 16) * h;
      const px = bx + Math.sin(i * 1.1 - t * 0.9 + c * 0.8) * 10;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.strokePath();
  }
  // Specks of drifting silt.
  for (let i = 0; i < 26; i++) {
    const ph = (t * (0.02 + jitter(31, i) * 0.03) + jitter(32, i)) % 1;
    const px = x + jitter(33, i) * w + Math.sin(t * 0.6 + i) * 12;
    const py = y + h - ph * h;
    g.fillStyle(tint(DPT.foam), alpha * 0.22 * Math.sin(ph * Math.PI));
    g.fillCircle(px, py, 1 + jitter(34, i) * 1.4);
  }
}

/** Whatever the angler is holding in its mouth, crosswise. */
export function heldCatch(
  g: Phaser.GameObjects.Graphics,
  tint: DepthsColorFn,
  kind: FishKind, x: number, y: number, t: number, alpha: number,
): void {
  const wig = t * 9;
  if (kind === 'jellyfish') { jellyfish(g, tint, x, y - 4, 10, t, alpha, 1); return; }
  if (kind === 'chum') { chumChunk(g, tint, x - 4, y, 8, alpha, 2); return; }
  fishBody(g, tint, x, y, 0.12 + Math.sin(wig) * 0.08, 30, FISH_COLOR[kind], alpha * 0.95, FISH_PROFILE[kind], wig);
}

// ── Fx ────────────────────────────────────────────────────────────────────

export class DepthsFx extends FxBase {
  /** Bubbles bursting off a point and rising. The element's default "something happened". */
  bubbles(x: number, y: number, count = 8, spread = 26, color = DPT.foam, ms = 620, depth = 9): void {
    const seeds = Array.from({ length: count }, (_, i) => ({
      a: Math.random() * TAU,
      d: spread * (0.3 + Math.random() * 0.7),
      r: 1.6 + Math.random() * 3.4,
      s: i * 13.7 + Math.random() * 50,
    }));
    this.anim(depth, ms, (g, t) => {
      const e = easeOut(t);
      for (const p of seeds) {
        const px = x + Math.cos(p.a) * p.d * e;
        const py = y + Math.sin(p.a) * p.d * e - e * 22;
        g.lineStyle(1.4, this.tint(color), (1 - t) * 0.8);
        g.strokeCircle(px, py, p.r * (0.6 + e * 0.8));
        g.fillStyle(this.tint(color), (1 - t) * 0.35);
        g.fillCircle(px - p.r * 0.3, py - p.r * 0.3, p.r * 0.32);
      }
    });
  }

  /** A bite: two arcs of teeth meeting, and blood in the water. */
  chomp(x: number, y: number, ang: number, size = 26, color = DPT.blood, depth = 10): void {
    this.anim(depth, 300, (g, t) => {
      const close = easeIn(t);
      const gape = (1 - close) * 0.9 + 0.05;
      for (const side of [-1, 1]) {
        const base = ang + side * gape;
        g.lineStyle(3, this.tint(DPT.bone), (1 - t) * 0.95);
        g.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = base + (i / 6 - 0.5) * 1.5 * side;
          const r = size * (i % 2 === 0 ? 1 : 0.82);
          const px = x + Math.cos(a) * r;
          const py = y + Math.sin(a) * r;
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.strokePath();
      }
      g.fillStyle(this.tint(color), (1 - t) * 0.4);
      g.fillCircle(x, y, size * (0.3 + close * 0.7));
    });
    this.bubbles(x, y, 5, size, DPT.foam, 420, depth);
  }

  /** A slash through water — the Lungfish Strike's own arc, with the wake it leaves. */
  slashArc(x: number, y: number, ang: number, reach: number, color = DPT.cyan, depth = 10): void {
    this.anim(depth, 320, (g, t) => {
      const sweep = 1.9;
      const a0 = ang - sweep / 2;
      const spanEnd = Phaser.Math.Clamp(t * 1.7, 0, 1);
      for (const [w, c, al] of [[7, DPT.foam, 0.35], [3.4, color, 0.95]] as [number, number, number][]) {
        g.lineStyle(w * (1 - t * 0.6), this.tint(c), (1 - t) * al);
        g.beginPath();
        for (let i = 0; i <= 18; i++) {
          const s = (i / 18) * spanEnd;
          const a = a0 + s * sweep;
          const r = reach * (0.55 + 0.45 * Math.sin(s * Math.PI));
          const px = x + Math.cos(a) * r;
          const py = y + Math.sin(a) * r;
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.strokePath();
      }
    });
    this.bubbles(x + Math.cos(ang) * reach * 0.6, y + Math.sin(ang) * reach * 0.6, 7, 30, DPT.foam, 500, depth);
  }

  /** An expanding ring of displaced water. Casts, expiries, spits. */
  ring(x: number, y: number, r0: number, r1: number, color = DPT.cyan, ms = 460, depth = 9): void {
    const seed = Math.random() * 999;
    this.anim(depth, ms, (g, t) => {
      const r = r0 + (r1 - r0) * easeOut(t);
      const steps = 24;
      const pts: Phaser.Geom.Point[] = [];
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * TAU;
        const rr = r * (1 + (jitter(seed, i) - 0.5) * 0.09);
        pts.push(new Phaser.Geom.Point(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.72));
      }
      g.lineStyle(3 * (1 - t) + 0.8, this.tint(color), (1 - t) * 0.8);
      g.strokePoints(pts, false, false);
      g.lineStyle(1.2, this.tint(DPT.foam), (1 - t) * 0.5);
      g.strokePoints(pts.map((p) => new Phaser.Geom.Point(
        x + (p.x - x) * 0.86, y + (p.y - y) * 0.86)), false, false);
    });
  }

  /** Something surfaced. A splash crown thrown up out of the point. */
  splash(x: number, y: number, size = 30, color = DPT.cyan, depth = 10): void {
    const seed = Math.random() * 999;
    this.flashIn(x, y, size * 0.5, DPT.foam, color, depth);
    this.anim(depth, 480, (g, t) => {
      const e = easeOut(t);
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (jitter(seed, i) - 0.5) * 2.6;
        const d = size * (0.5 + jitter(seed, 20 + i)) * e;
        const px = x + Math.cos(a) * d;
        const py = y + Math.sin(a) * d + e * e * size * 0.5;
        g.fillStyle(this.tint(i % 3 === 0 ? DPT.foam : color), (1 - t) * 0.85);
        g.fillCircle(px, py, 3.4 * (1 - t * 0.6));
      }
    });
  }

  /** A detonation underwater: the shock ring plus the cavity that collapses after it. */
  blast(x: number, y: number, r: number, color = DPT.cyan, depth = 11): void {
    this.flashIn(x, y, r * 0.5, DPT.foam, color, depth);
    this.anim(depth, 560, (g, t) => {
      const e = easeOut(t);
      g.fillStyle(this.tint(color), (1 - t) * 0.35);
      g.fillCircle(x, y, r * e);
      g.lineStyle(4 * (1 - t) + 1, this.tint(DPT.foam), (1 - t) * 0.9);
      g.strokeCircle(x, y, r * e);
      g.lineStyle(2, this.tint(color), (1 - t) * 0.6);
      g.strokeCircle(x, y, r * e * 0.62);
    });
    this.bubbles(x, y, 12, r * 0.8, DPT.foam, 700, depth);
  }
}

// ── Avatar ────────────────────────────────────────────────────────────────

const DEPTHS_AVATAR: AvatarSpec = {
  hands: [
    { r: 11, color: DPT.cyan, alpha: 0.2 },
    { r: 7, color: DPT.teal, alpha: 0.97 },
    { r: 2.8, color: DPT.foam, alpha: 0.9, ox: -1.6, oy: -1.6 },
  ],
  eyeWhite: DPT.foam,
  eyePupil: DPT.abyss,
  squash: { div: 13, x: 0.5, y: 0.3 },
};

/**
 * The angler: a clear deep-sea teal orb (the baked `elem-depths`) with one accessory — the
 * **illicium** arcing over the crown with the esca glowing on its end.
 *
 * The Lure fade is done to the whole rig through the fighter's alpha (the kit owns it), so the
 * esca goes with the body: the bait is a fake air bubble now, not the light. Whatever Angler
 * landed is held crosswise at the mouth — the player's one readout of what R will do next.
 */
export class DepthsAvatar extends BaseAvatar {
  /** What Angler landed, held at the mouth until it is used. */
  private fish: FishKind | null = null;
  /** 0–1 fishing progress, drawn as a taut line running off the illicium into the whirlpool. */
  private fishing = 0;
  private lineX = 0;
  private lineY = 0;
  /** The alpha handed in this frame — the fade, as the kit set it on the fighter. */
  private baseAlpha = 1;

  constructor(scene: Phaser.Scene, tint: DepthsColorFn, depth = 6) {
    super(scene, tint, depth, DEPTHS_AVATAR);
  }

  setFish(kind: FishKind | null): void { this.fish = kind; }
  /** Fishing progress, and where the line goes in (the whirlpool's centre). */
  setFishing(progress: number, x = 0, y = 0): void {
    this.fishing = Phaser.Math.Clamp(progress, 0, 1);
    this.lineX = x;
    this.lineY = y;
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.baseAlpha = alpha;
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? DPT.lure : DPT.foam);
    this.forEachHandLayer(0, (glow) => {
      glow.setRadius(on ? 15 : 11);
      glow.setFillStyle(this.tint(on ? DPT.lure : DPT.cyan), on ? 0.32 : 0.2);
    });
    this.forEachHandLayer(2, (core) => core.setFillStyle(this.tint(on ? DPT.lure : DPT.foam), 0.95));
  }

  /**
   * Anglerfish anatomy painted on the orb: a row of photophores along the flank that pulse in
   * sequence, a fringe of fine needle teeth along the jaw, and a ragged pectoral fin either
   * side. Everything here rides the faded alpha, so it vanishes with the body.
   */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const m = this.mastered;
    // Pectoral fins, fluttering.
    for (const side of [-1, 1]) {
      const fx = x + side * 17, fy = y + 6;
      const flap = Math.sin(this.t * 5 + side) * 2;
      g.fillStyle(this.tint(DPT.trench), alpha * 0.85);
      g.fillTriangle(fx, fy - 4, fx, fy + 4, fx + side * 9, fy + 6 + flap);
      g.lineStyle(0.8, this.tint(m ? DPT.lure : DPT.cyan), alpha * 0.6);
      g.lineBetween(fx, fy, fx + side * 8, fy + 5 + flap);
    }
    // Jaw line with needle teeth.
    g.lineStyle(1.2, this.tint(DPT.abyss), alpha * 0.8);
    g.beginPath();
    g.arc(x, y + 1, 11, Math.PI * 0.2, Math.PI * 0.8, false);
    g.strokePath();
    g.fillStyle(this.tint(DPT.bone), alpha * 0.9);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.25 + i * 0.1);
      const tx = x + Math.cos(a) * 11, ty = y + 1 + Math.sin(a) * 11;
      g.fillTriangle(tx - 1, ty, tx + 1, ty, tx, ty - (i % 2 ? 2.6 : 3.6));
    }
    // Photophores along the flank, a ripple of light travelling down the row.
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.95 + i * 0.13);
      const px = x + Math.cos(a) * 16, py = y + 2 + Math.sin(a) * -10 + i * 2.2;
      const p = 0.4 + 0.6 * Math.max(0, Math.sin(this.t * 3 - i * 0.9));
      g.fillStyle(this.tint(m ? DPT.lure : DPT.cyan), alpha * 0.3 * p);
      g.fillCircle(px, py, 3.2);
      g.fillStyle(this.tint(m ? DPT.lure : DPT.foam), alpha * (0.5 + 0.5 * p));
      g.fillCircle(px, py, 1.2);
    }
  }

  protected emitTrail(x: number, y: number): void {
    // A trail of bubbles behind an invisible body is a dotted line pointing at it.
    if (this.baseAlpha < 0.5) return;
    new DepthsFx(this.scene, this.tint).bubbles(x, y, 1, 5, DPT.foam, 420, 4);
  }

  /** A soft cold-water halo, so the teal orb separates from the dark floor. */
  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void alpha;
    const k = this.mastered ? 1.15 : 1;
    g.fillStyle(this.tint(DPT.cyan), a * 0.16 * k);
    g.fillCircle(x, y, 28 * k);
    // Mastery: a bioluminescent ring in the water round the angler, and three lanternfish
    // circling it. All on the faded alpha, so the Lure takes it all away.
    if (this.mastered) {
      g.lineStyle(1.5, this.tint(DPT.lure), alpha * (0.35 + 0.15 * Math.sin(this.t * 2.2)));
      g.strokeEllipse(x, y + 4, 70, 30);
      for (let i = 0; i < 3; i++) {
        const p = this.t * 0.8 + (i / 3) * TAU;
        const fx = x + Math.cos(p) * 34, fy = y + 4 + Math.sin(p) * 15;
        const head = p + Math.PI / 2;
        g.fillStyle(this.tint(DPT.lure), alpha * 0.25);
        g.fillCircle(fx, fy, 5.5);
        g.fillStyle(this.tint(DPT.cyan), alpha * 0.9);
        g.fillEllipse(fx, fy, 6, 6);
        g.fillTriangle(fx - Math.cos(head) * 3, fy - Math.sin(head) * 3,
          fx - Math.cos(head) * 7 - Math.sin(head) * 2.5, fy - Math.sin(head) * 7 + Math.cos(head) * 2.5,
          fx - Math.cos(head) * 7 + Math.sin(head) * 2.5, fy - Math.sin(head) * 7 - Math.cos(head) * 2.5);
        g.fillStyle(this.tint(DPT.lure), alpha);
        g.fillCircle(fx + Math.cos(head) * 2, fy + Math.sin(head) * 2, 1.3);
      }
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    const m = this.mastered;
    const lit = this.baseAlpha;

    // ── Mastery: a crest of abyssal spines along the crown, webbed and tipped with light ──
    if (m) {
      const fade = alpha;
      const spines = 5;
      const base: { x: number; y: number }[] = [];
      for (let i = 0; i < spines; i++) {
        const a = Math.PI + (i + 0.5) * (Math.PI / spines);
        const bx = x + Math.cos(a) * 15, by = y - 2 + Math.sin(a) * 15;
        const len = 9 + (i === 2 ? 5 : i % 2 === 0 ? 1 : 3) + Math.sin(this.t * 3 + i) * 1;
        base.push({ x: bx + Math.cos(a) * len, y: by + Math.sin(a) * len });
        g.lineStyle(1.6, this.tint(DPT.abyss), fade);
        g.lineBetween(bx, by, bx + Math.cos(a) * len, by + Math.sin(a) * len);
      }
      g.fillStyle(this.tint(DPT.trench), fade * 0.55);
      g.beginPath();
      g.moveTo(x - 15, y - 2);
      for (const b of base) g.lineTo(b.x, b.y);
      g.lineTo(x + 15, y - 2);
      g.closePath();
      g.fillPath();
      for (const b of base) {
        g.fillStyle(this.tint(DPT.lure), fade * 0.35);
        g.fillCircle(b.x, b.y, 3.6);
        g.fillStyle(this.tint(DPT.lure), fade);
        g.fillCircle(b.x, b.y, 1.5);
      }
    }

    // ── The illicium and its esca ──
    const tip = illicium(g, this.tint, x, y - 20, 26 + (m ? 6 : 0), this.t, lit);
    const pulse = 0.8 + 0.2 * Math.sin(this.t * 3.4);
    const er = m ? 1.35 : 1;
    g.fillStyle(this.tint(DPT.lure), lit * (m ? 0.24 : 0.16));
    g.fillCircle(tip.x, tip.y, 15 * pulse * er);
    g.fillStyle(this.tint(DPT.algae), lit * 0.4);
    g.fillCircle(tip.x, tip.y, 8 * pulse * er);
    g.fillStyle(this.tint(DPT.lure), lit);
    g.fillCircle(tip.x, tip.y, 4 * pulse * er);

    // A taut line off the esca while fishing, dipping into the floor in front.
    if (this.fishing > 0) {
      const endX = this.lineX;
      const endY = this.lineY;
      g.lineStyle(1.2, this.tint(DPT.foam), lit * 0.5);
      const segs = 8;
      let px = tip.x;
      let py = tip.y;
      for (let i = 1; i <= segs; i++) {
        const s = i / segs;
        const cx = tip.x + (endX - tip.x) * s;
        const cy = tip.y + (endY - tip.y) * s + Math.sin(s * Math.PI) * 9;
        g.lineBetween(px, py, cx, cy);
        px = cx;
        py = cy;
      }
      // The float bobbing where the line meets the floor, sinking as the catch nears.
      const bob = Math.sin(this.t * 9) * (1.5 + this.fishing * 3);
      g.fillStyle(this.tint(DPT.blood), lit * 0.9);
      g.fillCircle(endX, endY + bob, 3.4);
      g.fillStyle(this.tint(DPT.foam), lit * 0.9);
      g.fillCircle(endX, endY + bob - 1.4, 1.6);
    }

    // ── The catch, clamped crosswise at the mouth ──
    if (this.fish) heldCatch(g, this.tint, this.fish, x + 2, y + 9, this.t, lit);
  }
}
