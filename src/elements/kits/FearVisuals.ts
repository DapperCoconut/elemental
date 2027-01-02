import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';
import { drawDreadBack, drawDreadFront, drawScream, drawWail } from './FearDreadVisuals';
import type { MasterLook } from './mastery/Brush';
import { fearMaster } from './mastery/Looks2';

/**
 * Fear's drawing kit (element id `silence`): a black shadow that drips goo, hidden behind a cracked
 * white mask — long angular nose, hollow eyes, a small open mouth, a black strap round the back.
 *
 * The primitive is still the **shadow blob** — a wobbling ink silhouette whose rim never holds
 * still. The body, the creep cloak and the smoke are built from it. The mask is the face: the
 * jumpscare's beam comes out of its mouth, and its eyes light purple while it winds up.
 */

export type FearColorFn = ColorFn;
type G = Phaser.GameObjects.Graphics;

const F = Object.freeze({
  ink: 0x050506,
  shade: 0x0b0a10,
  shadeLit: 0x3a3350,
  shadeMid: 0x1d1a26,
  smoke: 0x121317,
  smokeLit: 0x24262d,
  maw: 0x000000,
  mask: 0xebe7df,
  maskLit: 0xfbf9f4,
  maskShade: 0xbcb6ab,
  maskDeep: 0x8f887c,
  crack: 0x4a4540,
  strap: 0x17161a,
  strapLit: 0x34323a,
  purple: 0x9a3cff,
  purpleHot: 0xe6c4ff,
  purpleDeep: 0x3c0a78,
  purpleGlow: 0x6a1fd0,
  rust: 0x8a4a22,
  rustDeep: 0x4a2410,
  rustLit: 0xc0743a,
  iron: 0x3a3b41,
  steel: 0xb4bcc5,
  steelLit: 0xeef3f7,
  red: 0xff2a2a,
  redHot: 0xffd2c4,
  redDeep: 0x6a0610,
  can: 0x1a1a1e,
  canLit: 0x44444c,
  heart: 0xd0182c,
  heartDeep: 0x6a0612,
  heartHot: 0xff8a94,
  white: 0xf4f0e8,
  haze: 0x2a1a22,
});

/** Fear's palette. Every colour drawn by this file is one of these, passed through the owner's `tint`. */
export const FEAR: { readonly [k: string]: number } = F;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Deterministic 0..1 noise — art that must not boil from frame to frame is seeded with this. */
export const hash = (seed: number, i: number): number => {
  const s = Math.sin(seed * 127.1 + i * 311.7 + 17.3) * 43758.5453;
  return s - Math.floor(s);
};

export function poly(g: G, p: number[]): void {
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
  g.fillPath();
}

function droplet(g: G, x: number, y: number, ang: number, r: number, tail: number, color: number, alpha: number): void {
  const nx = -Math.sin(ang) * r * 0.85;
  const ny = Math.cos(ang) * r * 0.85;
  g.fillStyle(color, alpha);
  g.fillTriangle(x + nx, y + ny, x - nx, y - ny, x - Math.cos(ang) * tail, y - Math.sin(ang) * tail);
  g.fillCircle(x, y, r);
}

/**
 * The primitive: a silhouette whose rim is pushed in and out by its seed and the clock, so it
 * never quite holds still. `wob` is how far the rim swims (0 = a fixed ragged pool).
 */
export function shadowBlob(g: G, x: number, y: number, rx: number, ry: number, seed: number, t: number, wob: number, color: number, alpha: number): void {
  const n = 22;
  const p: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 + (hash(seed, i) - 0.5) * 0.16 + Math.sin(t * 3.1 + i * 1.7 + seed) * wob;
    p.push(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k);
  }
  g.fillStyle(color, alpha);
  poly(g, p);
}

/** A jagged bolt from (x1, y1) to (x2, y2): `seed` fixes its kinks, `jag` how far they wander. */
export function bolt(g: G, x1: number, y1: number, x2: number, y2: number, seed: number, jag: number, width: number, color: number, alpha: number): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const n = Math.max(3, Math.round(len / 16));
  g.lineStyle(width, color, alpha);
  g.beginPath();
  g.moveTo(x1, y1);
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const off = (hash(seed, i) - 0.5) * 2 * jag * Math.sin(Math.PI * u);
    g.lineTo(x1 + dx * u + nx * off, y1 + dy * u + ny * off);
  }
  g.lineTo(x2, y2);
  g.strokePath();
}

// ── Ground ───────────────────────────────────────────────────────────────

/** A drop of black goo left on the floor. `k` 0..1 is its age: it spreads a little, then dries away. */
export function drawGooDrip(g: G, tint: FearColorFn, x: number, y: number, r: number, seed: number, k: number): void {
  const a = k < 0.7 ? 1 : (1 - k) / 0.3;
  const s = r * (0.7 + 0.3 * easeOut(Math.min(1, k * 4)));
  shadowBlob(g, x, y, s * 1.25, s * 0.8, seed, 0, 0, tint(F.ink), 0.82 * a);
  g.fillStyle(tint(F.shadeLit), 0.35 * a);
  g.fillEllipse(x - s * 0.35, y - s * 0.25, s * 0.6, s * 0.3);
  if (hash(seed, 9) > 0.5) {
    g.fillStyle(tint(F.ink), 0.7 * a);
    g.fillCircle(x + s * 1.5 * (hash(seed, 3) - 0.3), y + s * 0.8, s * 0.32);
  }
}

// ── The mask ─────────────────────────────────────────────────────────────

/**
 * The porcelain mask, centred on (x, y), `s` its scale (1 = on the body), turned toward `facing`.
 * `glow` 0..1 lights the eye holes and the mouth purple (the jumpscare winding up); `open` 0..1
 * stretches the mouth (the beam coming out of it).
 */
export function drawMask(g: G, tint: FearColorFn, x: number, y: number, s: number, facing: number, glow: number, open: number, alpha: number, t: number): void {
  const turn = Math.cos(facing);
  const tilt = Math.sin(facing);
  const sq = 1 - Math.abs(turn) * 0.16;
  const w = 12.5 * s * sq;
  const h = 16.5 * s;
  const fx = x + turn * 3.2 * s;
  const fy = y + tilt * 1.4 * s - 1.5 * s;
  const P = (u: number, v: number): [number, number] => [fx + u * w + turn * (1 - Math.abs(u)) * 1.6 * s, fy + v * h];
  const pts = (uv: number[]): number[] => {
    const o: number[] = [];
    for (let i = 0; i < uv.length; i += 2) { const p = P(uv[i], uv[i + 1]); o.push(p[0], p[1]); }
    return o;
  };
  // The strap: a black band round the back of the head, on the side the face turns from.
  const back = turn >= 0 ? -1 : 1;
  g.lineStyle(3.4 * s, tint(F.strap), alpha);
  g.beginPath();
  g.arc(x, fy - h * 0.12, 18 * s, Math.PI + back * 0.15 - 0.5, Math.PI + back * 0.15 + 0.5, false);
  g.strokePath();
  const sx = P(back, -0.18);
  g.fillStyle(tint(F.strap), alpha);
  g.fillRect(sx[0] - 2.5 * s, sx[1] - 3 * s, 5 * s, 6 * s);
  g.fillStyle(tint(F.strapLit), alpha * 0.7);
  g.fillRect(sx[0] - 2 * s, sx[1] - 2.6 * s, 4 * s, 1.2 * s);
  // The shell: a long face, wide brow, narrowing to a pointed chin, the jaw a separate plate.
  const outline = [-0.92, -0.62, -0.62, -0.98, 0, -1.08, 0.62, -0.98, 0.92, -0.62, 1, -0.1, 0.86, 0.38, 0.5, 0.86, 0, 1.02, -0.5, 0.86, -0.86, 0.38, -1, -0.1];
  g.fillStyle(tint(F.maskDeep), alpha);
  poly(g, pts(outline.map((v, i) => v * (i % 2 ? 1.04 : 1.05))));
  g.fillStyle(tint(F.mask), alpha);
  poly(g, pts(outline));
  // Shading on the side away from the light (light from the upper left).
  g.fillStyle(tint(F.maskShade), alpha * 0.9);
  poly(g, pts([0.3, -1.0, 0.62, -0.98, 0.92, -0.62, 1, -0.1, 0.86, 0.38, 0.5, 0.86, 0.2, 0.96, 0.5, 0.3, 0.55, -0.4]));
  g.fillStyle(tint(F.maskLit), alpha * 0.85);
  poly(g, pts([-0.78, -0.62, -0.5, -0.9, -0.2, -0.96, -0.45, -0.6, -0.7, -0.2]));
  // Brow ridge: two shallow hollows over the eyes.
  g.fillStyle(tint(F.maskShade), alpha * 0.8);
  poly(g, pts([-0.78, -0.42, -0.5, -0.6, -0.12, -0.5, -0.18, -0.36, -0.6, -0.36]));
  poly(g, pts([0.78, -0.42, 0.5, -0.6, 0.12, -0.5, 0.18, -0.36, 0.6, -0.36]));
  // Eye holes: hollow almonds, a little downcast.
  for (const sd of [-1, 1]) {
    const eye = pts([sd * 0.18, -0.3, sd * 0.44, -0.42, sd * 0.72, -0.32, sd * 0.6, -0.2, sd * 0.36, -0.18]);
    g.fillStyle(tint(F.maw), alpha);
    poly(g, eye);
    if (glow > 0.01) {
      const c = P(sd * 0.45, -0.3);
      g.fillStyle(tint(F.purple), alpha * glow * 0.45);
      g.fillCircle(c[0], c[1], 6 * s * (0.6 + 0.4 * glow));
      g.fillStyle(tint(F.purpleHot), alpha * glow);
      g.fillEllipse(c[0], c[1], 5 * s, 2.4 * s);
    } else {
      // A faint glint deep in the hole, so the dark has something in it.
      const c = P(sd * 0.47 + turn * 0.06, -0.3);
      g.fillStyle(tint(F.purpleDeep), alpha * (0.5 + 0.3 * Math.sin(t * 2 + sd)));
      g.fillCircle(c[0], c[1], 0.9 * s);
    }
  }
  // The nose: long and angular, its shadow cast down one side.
  g.fillStyle(tint(F.maskShade), alpha);
  poly(g, pts([0, -0.4, 0.12, 0.2, 0.2, 0.34, 0, 0.38]));
  g.fillStyle(tint(F.maskLit), alpha);
  poly(g, pts([-0.02, -0.42, 0, 0.36, -0.14, 0.32, -0.08, 0.1]));
  g.fillStyle(tint(F.maskDeep), alpha);
  poly(g, pts([-0.1, 0.34, 0.2, 0.34, 0.05, 0.42]));
  // The mouth: a small open hole, lips parted.
  const mo = 0.1 + 0.18 * open;
  g.fillStyle(tint(F.maskShade), alpha);
  g.fillEllipse(P(0, 0.6)[0], P(0, 0.6)[1], w * 0.62, h * (mo + 0.1));
  g.fillStyle(tint(F.maw), alpha);
  g.fillEllipse(P(0, 0.61)[0], P(0, 0.61)[1], w * 0.48, h * mo);
  if (glow > 0.01 || open > 0.01) {
    const m = P(0, 0.61);
    const k = Math.max(glow, open);
    g.fillStyle(tint(F.purple), alpha * k * 0.6);
    g.fillEllipse(m[0], m[1], w * 0.4, h * mo * 0.8);
    g.fillStyle(tint(F.purpleHot), alpha * k);
    g.fillEllipse(m[0], m[1], w * 0.2, h * mo * 0.4);
  }
  // The jaw seam and the cracks.
  g.lineStyle(Math.max(0.7, 0.8 * s), tint(F.crack), alpha * 0.85);
  const seam = pts([-0.86, 0.38, -0.5, 0.48, -0.3, 0.78, 0, 0.8, 0.16, 0.9, 0.5, 0.86]);
  g.beginPath(); g.moveTo(seam[0], seam[1]);
  for (let i = 2; i < seam.length; i += 2) g.lineTo(seam[i], seam[i + 1]);
  g.strokePath();
  const cracks = [
    [-0.3, -1.04, -0.36, -0.82, -0.22, -0.7, -0.3, -0.56],
    [0.42, -0.98, 0.32, -0.8, 0.46, -0.62],
    [0.62, -0.2, 0.74, 0.02, 0.66, 0.22],
  ];
  for (const c of cracks) {
    const p = pts(c);
    g.beginPath(); g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.strokePath();
  }
}

// ── Jumpscare ────────────────────────────────────────────────────────────

/**
 * The wind-up: a thin flickering line along where the beam will go — locked the moment it was cast
 * — and a ball of purple gathering at the mask's mouth. `k` 0..1 through the wind-up.
 */
export function drawBeamTelegraph(g: G, tint: FearColorFn, x: number, y: number, ang: number, len: number, width: number, k: number, t: number): void {
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  const nx = -uy;
  const ny = ux;
  const flick = 0.55 + 0.45 * Math.sin(t * 40);
  // The lane it will burn, fading in.
  g.fillStyle(tint(F.purpleDeep), 0.18 * k);
  poly(g, [x + nx * width, y + ny * width, x + ux * len + nx * width, y + uy * len + ny * width, x + ux * len - nx * width, y + uy * len - ny * width, x - nx * width, y - ny * width]);
  for (const sd of [-1, 1]) {
    g.lineStyle(1.2, tint(F.purple), 0.55 * k * flick);
    g.lineBetween(x + nx * width * sd, y + ny * width * sd, x + ux * len + nx * width * sd, y + uy * len + ny * width * sd);
  }
  // A dashed centre line, crawling outward.
  const dash = 18;
  const off = (t * 220) % (dash * 2);
  g.lineStyle(2, tint(F.purpleHot), 0.75 * k);
  for (let d = off; d < len * k; d += dash * 2) {
    const e = Math.min(len, d + dash);
    g.lineBetween(x + ux * d, y + uy * d, x + ux * e, y + uy * e);
  }
  // The charge at the mouth.
  g.fillStyle(tint(F.purple), 0.35 * k);
  g.fillCircle(x, y, 6 + 10 * k);
  g.fillStyle(tint(F.purpleHot), 0.9 * k);
  g.fillCircle(x, y, 2 + 5 * k * flick);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t * 6;
    const r = 26 * (1 - ((t * 3 + i / 6) % 1));
    g.fillStyle(tint(F.purple), 0.7 * k);
    g.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.6);
  }
}

/**
 * The beam: a thin line of purple light along `ang` — a hot white-violet core in a faint glow.
 * `k` 0..1 through its short life. `width` is the hit width; the drawn line stays thin.
 */
export function drawBeam(g: G, tint: FearColorFn, x: number, y: number, ang: number, len: number, _width: number, k: number, t: number, seed: number): void {
  const ex = x + Math.cos(ang) * len;
  const ey = y + Math.sin(ang) * len;
  const a = k < 0.15 ? k / 0.15 : 1 - easeIn((k - 0.15) / 0.85);
  const line = (w: number, color: number, alpha: number): void => {
    g.lineStyle(w, tint(color), alpha);
    g.lineBetween(x, y, ex, ey);
  };
  line(5, F.purpleGlow, 0.25 * a);
  line(2.6, F.purple, 0.85 * a);
  line(1.1, F.purpleHot, a);
  // A faint crackle hugging the line.
  bolt(g, x, y, ex, ey, seed + Math.floor(t * 30), 1.5, 0.8, tint(F.white), 0.5 * a);
  // A small spark where it ends.
  g.fillStyle(tint(F.purpleHot), 0.7 * a);
  g.fillCircle(ex, ey, 2.5);
}

// ── Creep ────────────────────────────────────────────────────────────────

/** You, creeping: a faint ripple where the shadow should be — only you can see it. */
export function drawCreepGhost(g: G, tint: FearColorFn, x: number, y: number, t: number, k: number): void {
  g.lineStyle(1.4, tint(F.purple), 0.45 * k);
  g.strokeCircle(x, y, 23 + Math.sin(t * 5) * 1.5);
  for (let i = 0; i < 3; i++) {
    const f = (t * 0.8 + i / 3) % 1;
    g.lineStyle(1, tint(F.purpleHot), 0.3 * k * (1 - f));
    g.strokeCircle(x, y, 23 + f * 14);
  }
}

/** Uncloaking: the shadow tears back into being — ink thrown out, a ring of purple. */
export function drawUncloak(g: G, tint: FearColorFn, x: number, y: number, k: number, power: number): void {
  const e = easeOut(k);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.3;
    const d = 18 + (40 + 60 * power) * e;
    shadowBlob(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 7 * (1 - k) + 2, 6 * (1 - k) + 2, i, k, 0.1, tint(F.ink), 0.85 * (1 - k));
  }
  g.lineStyle(3 * (1 - k) + 0.5, tint(F.purple), (0.5 + 0.5 * power) * (1 - k));
  g.strokeCircle(x, y, 20 + (60 + 120 * power) * e);
}

// ── Claustrophobia ───────────────────────────────────────────────────────

/**
 * The rusty cage: a flat square, straight down from above. A heavy riveted frame, posts at the
 * corners and down every side, and bars across the top in a grid you can see the floor through.
 * `half` is half its side. `k` 0..1 its life (the rust spreads as it shrinks), `drop` 0..1 the slam
 * (it falls in big and settles).
 */
export function drawCage(ground: G, air: G, tint: FearColorFn, x: number, y: number, half: number, k: number, drop: number, alpha: number): void {
  const e = easeIn(drop);
  const h = half * (1.35 - 0.35 * e);
  const a = alpha * (0.35 + 0.65 * e);
  const x0 = x - h; const y0 = y - h; const side = h * 2;
  ground.fillStyle(tint(F.ink), 0.3 * a);
  ground.fillRect(x0 + 5, y0 + 7, side, side);
  const n = Math.max(3, Math.round(side / 26));
  for (let i = 1; i < n; i++) {
    const u = x0 + (side * i) / n;
    const v = y0 + (side * i) / n;
    air.lineStyle(2.4, tint(F.rustDeep), a * 0.8);
    air.lineBetween(u, y0, u, y0 + side);
    air.lineBetween(x0, v, x0 + side, v);
    air.lineStyle(0.8, tint(F.rustLit), a * 0.45);
    air.lineBetween(u - 0.8, y0, u - 0.8, y0 + side);
    air.lineBetween(x0, v - 0.8, x0 + side, v - 0.8);
  }
  const blooms = Math.round(4 + 14 * k);
  for (let i = 0; i < blooms; i++) {
    const along = hash(i, 3);
    const line = 1 + Math.floor(hash(i, 4) * (n - 1));
    const vert = hash(i, 5) < 0.5;
    const bx = vert ? x0 + (side * line) / n : x0 + side * along;
    const by = vert ? y0 + side * along : y0 + (side * line) / n;
    air.fillStyle(tint(hash(i, 6) < 0.5 ? F.rust : F.rustLit), a * 0.75);
    air.fillEllipse(bx, by, 4 + hash(i, 7) * 4, 3 + hash(i, 8) * 3);
  }
  air.lineStyle(7, tint(F.rustDeep), a);
  air.strokeRect(x0, y0, side, side);
  air.lineStyle(3, tint(F.iron), a);
  air.strokeRect(x0, y0, side, side);
  air.lineStyle(1.2, tint(F.rustLit), a * 0.7);
  air.strokeRect(x0 + 2.5, y0 + 2.5, side - 5, side - 5);
  const posts = Math.max(2, Math.round(side / 22));
  for (let i = 0; i <= posts; i++) {
    const u = (side * i) / posts;
    for (const [px, py] of [[x0 + u, y0], [x0 + u, y0 + side], [x0, y0 + u], [x0 + side, y0 + u]] as const) {
      const corner = (i === 0 || i === posts);
      const s2 = corner ? 6 : 3.6;
      air.fillStyle(tint(F.rustDeep), a);
      air.fillRect(px - s2, py - s2, s2 * 2, s2 * 2);
      air.fillStyle(tint(corner ? F.iron : F.rust), a);
      air.fillRect(px - s2 + 1, py - s2 + 1, s2 * 2 - 2, s2 * 2 - 2);
      if (corner) {
        air.fillStyle(tint(F.steel), a * 0.6);
        air.fillCircle(px - 1.5, py - 1.5, 1.4);
      }
    }
  }
  if (drop < 1) {
    air.lineStyle(2, tint(F.rustLit), (1 - drop) * alpha);
    air.strokeRect(x0 - 6, y0 - 6, side + 12, side + 12);
  }
}

// ── Panic Attack ─────────────────────────────────────────────────────────

/**
 * The device: a squat black smoke canister with a red band, a spoon and pin on top, a red light
 * that blinks faster as it fuses. `shake` 0..1 rattles it; `fuse` 0..1 how far through the second.
 */
export function drawPanicCanister(g: G, tint: FearColorFn, x: number, y: number, spin: number, shake: number, fuse: number, t: number, lifted: number): void {
  const jx = (Math.random() - 0.5) * 3 * shake;
  const jy = (Math.random() - 0.5) * 3 * shake;
  const cx = x + jx;
  const cy = y + jy - lifted;
  g.fillStyle(tint(F.ink), 0.35);
  g.fillEllipse(x, y + 9, 18 - lifted * 0.1, 6);
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  const P = (u: number, v: number): [number, number] => [cx + u * c - v * s, cy + u * s + v * c];
  const rect = (u0: number, v0: number, u1: number, v1: number): number[] => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)].flat();
  g.fillStyle(tint(F.ink), 1);
  poly(g, rect(-10.5, -7, 10.5, 7));
  g.fillStyle(tint(F.can), 1);
  poly(g, rect(-9.5, -6, 9.5, 6));
  g.fillStyle(tint(F.canLit), 1);
  poly(g, rect(-9.5, -6, 9.5, -3.5));
  g.fillStyle(tint(F.red), 1);
  poly(g, rect(-3, -6, 0, 6));
  // Vent holes along the body.
  for (const u of [-7, -4.5, 4, 7]) {
    const p = P(u, 1.5);
    g.fillStyle(tint(F.maw), 1);
    g.fillCircle(p[0], p[1], 1.1);
  }
  // Spoon and pin on the cap end.
  const cap = P(11, 0);
  g.fillStyle(tint(F.steel), 1);
  g.fillCircle(cap[0], cap[1], 3.2);
  g.lineStyle(1.4, tint(F.steelLit), 1);
  g.strokeCircle(P(14, -3)[0], P(14, -3)[1], 2.2);
  // The light.
  const rate = 3 + fuse * 22;
  const on = Math.sin(t * rate * TAU) > 0 ? 1 : 0.25;
  const lp = P(-6, -4.5);
  g.fillStyle(tint(F.red), 0.35 * on);
  g.fillCircle(lp[0], lp[1], 5);
  g.fillStyle(tint(F.redHot), on);
  g.fillCircle(lp[0], lp[1], 1.8);
}

/** The scream seeping out of it while it fuses: grey smoke and open mouths rising. */
export function drawCanisterScream(g: G, tint: FearColorFn, x: number, y: number, fuse: number, t: number): void {
  for (let i = 0; i < 5; i++) {
    const f = (t * 1.3 + i / 5) % 1;
    const px = x + Math.sin(t * 3 + i * 2) * 8 * f;
    const py = y - 6 - f * 34;
    const r = 4 + f * 8;
    shadowBlob(g, px, py, r, r * 0.9, i * 7, t, 0.15, tint(F.smokeLit), 0.55 * (1 - f) * (0.4 + fuse));
    g.fillStyle(tint(F.maw), 0.6 * (1 - f) * fuse);
    g.fillEllipse(px, py + r * 0.15, r * 0.4, r * 0.55);
  }
  // Red rings pulsing out of it, faster toward the blast.
  const p = (t * (1.5 + fuse * 4)) % 1;
  g.lineStyle(2, tint(F.red), 0.6 * (1 - p) * fuse);
  g.strokeCircle(x, y, 10 + p * 30);
}

/** Where it will burst: a thin red circle on the floor, filling with the fuse. */
export function drawPanicMarker(g: G, tint: FearColorFn, x: number, y: number, r: number, fuse: number, t: number): void {
  g.fillStyle(tint(F.redDeep), 0.12 + 0.12 * fuse);
  g.fillCircle(x, y, r);
  g.lineStyle(1.5, tint(F.red), 0.35 + 0.4 * fuse + 0.15 * Math.sin(t * 20));
  g.strokeCircle(x, y, r);
  g.beginPath();
  g.lineStyle(3, tint(F.red), 0.8);
  g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * fuse, false);
  g.strokePath();
}

/**
 * A panicking body's heart, out where everyone can see it: big — the size of their swollen
 * hitbox — beating hard, with the hitbox drawn round it as a red ring.
 */
export function drawPanicHeart(g: G, tint: FearColorFn, x: number, y: number, r: number, beat: number, t: number, alpha: number): void {
  g.lineStyle(2, tint(F.red), 0.55 * alpha + 0.2 * beat * alpha);
  g.strokeCircle(x, y, r);
  g.lineStyle(1, tint(F.redHot), 0.35 * alpha);
  g.strokeCircle(x, y, r + 3 + beat * 3);
  drawHeart(g, tint, x, y + r * 0.05, r * 0.62, beat, alpha * 0.72);
  // Veins running off it.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.4;
    g.lineStyle(1.2, tint(F.heartDeep), 0.5 * alpha);
    bolt(g, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, i + Math.floor(t * 2), 3, 1.2, tint(F.heartDeep), 0.5 * alpha);
  }
}

/**
 * Panic on your own screen: the edges smear and swim — soft bands of murk layered at drifting
 * widths, red at the very rim, never sharp. `k` 0..1 its strength.
 */
export function drawPanicBlur(g: G, tint: FearColorFn, w: number, h: number, k: number, t: number): void {
  if (k <= 0.01) return;
  for (let i = 0; i < 5; i++) {
    const wob = Math.sin(t * (1.6 + i * 0.7) + i) * 0.04;
    const band = Math.min(w, h) * (0.12 + i * 0.07 + wob);
    const a = k * (0.22 - i * 0.03);
    const c = tint(i === 0 ? F.redDeep : F.haze);
    g.fillGradientStyle(c, c, c, c, a, a, 0, 0);
    g.fillRect(0, 0, w, band);
    g.fillGradientStyle(c, c, c, c, 0, 0, a, a);
    g.fillRect(0, h - band, w, band);
    g.fillGradientStyle(c, c, c, c, a, 0, a, 0);
    g.fillRect(0, 0, band, h);
    g.fillGradientStyle(c, c, c, c, 0, a, 0, a);
    g.fillRect(w - band, 0, band, h);
  }
  // Smears creeping in from the rim, the doubled ghost of the edge.
  for (let i = 0; i < 14; i++) {
    const u = (hash(i, 1) + t * 0.02 * (hash(i, 2) - 0.5)) % 1;
    const along = (u + 1) % 1;
    const side = i % 4;
    const depth = 30 + 40 * hash(i, 3) + Math.sin(t * 2 + i) * 12;
    const x = side === 0 ? along * w : side === 1 ? w - depth * 0.5 : side === 2 ? along * w : depth * 0.5;
    const y = side === 0 ? depth * 0.5 : side === 1 ? along * h : side === 2 ? h - depth * 0.5 : along * h;
    shadowBlob(g, x, y, depth * 1.4, depth, i, t * 0.6, 0.1, tint(F.haze), 0.12 * k);
  }
}

// ── The heart ────────────────────────────────────────────────────────────

/** A heart at (x, y), `size` its half-width, `beat` 0..1 the squeeze. */
export function drawHeart(g: G, tint: FearColorFn, x: number, y: number, size: number, beat: number, alpha: number): void {
  const s = size * (1 + 0.16 * beat);
  const lobe = s * 0.52;
  g.fillStyle(tint(F.heartDeep), alpha);
  g.fillCircle(x - s * 0.48, y - s * 0.22, lobe + 1.5);
  g.fillCircle(x + s * 0.48, y - s * 0.22, lobe + 1.5);
  g.fillTriangle(x - s * 1.02, y - s * 0.05, x + s * 1.02, y - s * 0.05, x, y + s * 1.05);
  g.fillStyle(tint(F.heart), alpha);
  g.fillCircle(x - s * 0.48, y - s * 0.22, lobe);
  g.fillCircle(x + s * 0.48, y - s * 0.22, lobe);
  g.fillTriangle(x - s * 0.96, y - s * 0.08, x + s * 0.96, y - s * 0.08, x, y + s * 0.95);
  g.fillStyle(tint(F.heartHot), alpha * (0.5 + 0.4 * beat));
  g.fillEllipse(x - s * 0.55, y - s * 0.38, s * 0.4, s * 0.26);
}

/** The beat: a sharp lub, a softer dub, then rest. `phase` 0..1 through one beat. */
export function beatShape(phase: number): number {
  const lub = Math.max(0, 1 - Math.abs(phase - 0.08) / 0.08);
  const dub = Math.max(0, 1 - Math.abs(phase - 0.3) / 0.09) * 0.6;
  return Math.max(lub, dub);
}

/**
 * The victim's own heart, pinned to their screen: it beats faster the more afraid they are, with a
 * ring that fills with the fear and a trace of the pulse under it.
 */
export function drawHeartHud(g: G, tint: FearColorFn, x: number, y: number, fear: number, phase: number, alpha: number): void {
  const k = clamp01(fear / 100);
  const b = beatShape(phase);
  g.fillStyle(tint(F.ink), 0.55 * alpha);
  g.fillCircle(x, y, 34);
  g.lineStyle(4, tint(F.heartDeep), 0.6 * alpha);
  g.strokeCircle(x, y, 30);
  if (k > 0) {
    g.lineStyle(4, tint(k >= 0.995 ? F.purple : F.heart), alpha);
    g.beginPath();
    g.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * k, false);
    g.strokePath();
  }
  const shake = k * k * 2.5;
  drawHeart(g, tint, x + (Math.random() - 0.5) * shake, y + (Math.random() - 0.5) * shake, 13, b, alpha);
  g.lineStyle(1.5, tint(F.heartHot), 0.75 * alpha);
  g.beginPath();
  const w = 58;
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    const p = (phase - (1 - u) * 0.9 + 3) % 1;
    const yy = y + 46 - beatShape(p) * 12 + (beatShape((p + 0.97) % 1) * 4);
    if (i === 0) g.moveTo(x - w / 2 + u * w, yy); else g.lineTo(x - w / 2 + u * w, yy);
  }
  g.strokePath();
}

/** Fear at the edges: a dark vignette whose strength is 0..1 — four gradient bands, no seams. */
export function drawVignette(g: G, x: number, y: number, w: number, h: number, strength: number, color: number): void {
  if (strength <= 0.01) return;
  const b = Math.min(w, h) * 0.3;
  const a = Math.min(1, strength);
  g.fillGradientStyle(color, color, color, color, a, a, 0, 0);
  g.fillRect(x, y, w, b);
  g.fillGradientStyle(color, color, color, color, 0, 0, a, a);
  g.fillRect(x, y + h - b, w, b);
  g.fillGradientStyle(color, color, color, color, a, 0, a, 0);
  g.fillRect(x, y, b, h);
  g.fillGradientStyle(color, color, color, color, 0, a, 0, a);
  g.fillRect(x + w - b, y, b, h);
}

/**
 * The mask in your face: it lunges out of the dark and fills the screen for a moment, eyes lit.
 * `k` 0..1 through it.
 */
export function drawMaskScare(g: G, tint: FearColorFn, w: number, h: number, k: number, t: number): void {
  const flash = k < 0.08 ? 1 - k / 0.08 : 0;
  const a = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
  g.fillStyle(tint(F.ink), 0.7 * a);
  g.fillRect(0, 0, w, h);
  const s = (Math.min(w, h) / 34) * (0.7 + 0.45 * easeOut(Math.min(1, k * 3)));
  const cx = w / 2 + (Math.random() - 0.5) * 16 * (1 - k);
  const cy = h / 2 + (Math.random() - 0.5) * 12 * (1 - k);
  shadowBlob(g, cx, cy + s * 2, s * 22, s * 21, 5, t * 4, 0.05, tint(F.shade), a);
  drawMask(g, tint, cx, cy, s, Math.PI / 2, 1, 0.6 + 0.4 * Math.sin(k * Math.PI), a, t);
  if (flash > 0) {
    g.fillStyle(tint(F.white), flash * 0.7);
    g.fillRect(0, 0, w, h);
  }
}

// ── The avatar ───────────────────────────────────────────────────────────

const FEAR_AVATAR: AvatarSpec = {
  hands: [
    { r: 9, color: F.ink, alpha: 0.3 },
    { r: 6.6, color: F.shade, alpha: 1 },
    { r: 5, color: F.shadeMid, alpha: 1 },
    { r: 1.7, color: F.shadeLit, alpha: 0.9, ox: -1.8, oy: -1.8 },
  ],
  eyeWhite: F.ink,
  eyePupil: F.ink,
  squash: { div: 10, x: 0.6, y: 0.34 },
};

/**
 * The shadow behind the mask. A wobbling ink body that drips goo and sheds smoke off its top, and
 * over the front a cracked white mask that turns toward where it is looking. While the jumpscare
 * winds up its eye holes and mouth light purple.
 */
export class FearAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = fearMaster;

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    if (layer === 'glow') this.drawGlow(g, x, y, a, alpha);
    if (layer === 'body') this.drawBody(g, x, y, a, alpha);
  }
  readonly owner: 'player' | 'npc';
  private glowK = 0;
  private glowTarget = 0;
  private openK = 0;
  private drops: Array<{ ox: number; y: number; v: number; r: number }> = [];
  private dropAt = 0;
  private seed = Math.random() * 100;
  private dreadK = 0;
  private dreadTarget = 0;

  constructor(scene: Phaser.Scene, tint: FearColorFn, owner: 'player' | 'npc', depth = 6) {
    super(scene, tint, depth, FEAR_AVATAR);
    this.owner = owner;
    this.eyesHidden = true;
  }

  /** The jumpscare: `glow` 0..1 winding up, `open` 0..1 the beam leaving the mouth. */
  setScare(glow: number, open: number): void { this.glowTarget = glow; this.openK = open; }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.glowK += (this.glowTarget - this.glowK) * Math.min(1, delta / 90);
    this.dreadK += (this.dreadTarget - this.dreadK) * Math.min(1, delta / 260);
    this.dropAt -= delta;
    if (this.dropAt <= 0) {
      this.dropAt = 260 + Math.random() * 380;
      this.drops.push({ ox: (Math.random() - 0.5) * 26, y: 0, v: 0, r: 1.6 + Math.random() * 1.8 });
    }
    for (const d of this.drops) { d.v += delta * 0.0006; d.y += d.v * delta * 0.06; }
    this.drops = this.drops.filter((d) => d.y < 16);
    super.update(delta, x, y, alpha);
  }

  /** The mastery's passive: 0 beside the enemy, 1 far away from them. */
  setDread(k: number): void { this.dreadTarget = k; }

  /** The rest is drawn every frame, from `mastered` and `dreadK`. Unmastered, the mask has no eyes. */
  protected applyMastery(on: boolean): void { this.eyesHidden = !on; }
  protected formPower(): number { return Math.min(1, Math.max(this.glowK, this.openK)); }

  protected drawGlow(g: G, x: number, y: number, a: number, alpha: number): void {
    if (this.mastered) drawDreadBack(g, this.tint, x, y, this.dreadK, this.t, this.seed, alpha);
    shadowBlob(g, x, y + 18, 26, 9, this.seed, this.t, 0.06, this.tint(F.ink), 0.5 * alpha);
    shadowBlob(g, x, y, 31, 29, this.seed + 1, this.t, 0.06, this.tint(F.ink), a * 0.25);
    if (this.glowK > 0.02) {
      g.fillStyle(this.tint(F.purple), 0.22 * this.glowK * alpha);
      g.fillCircle(x, y, 34 + 4 * Math.sin(this.t * 30));
    }
  }

  protected drawBody(g: G, x: number, y: number, _a: number, alpha: number): void {
    const t = this.t;
    for (let i = 0; i < 4; i++) {
      const f = (t * 0.45 + i / 4) % 1;
      shadowBlob(g, x + Math.sin(t + i * 2) * 6, y - 16 - f * 18, 7 * (1 - f) + 2, 6 * (1 - f) + 2, this.seed + i, t, 0.1, this.tint(F.smoke), 0.55 * (1 - f) * alpha);
    }
    shadowBlob(g, x, y, 22, 21, this.seed, t, 0.05, this.tint(F.shade), alpha);
    shadowBlob(g, x - 2, y - 2, 19, 18, this.seed + 2, t, 0.05, this.tint(F.ink), alpha);
    g.lineStyle(1.6, this.tint(F.shadeLit), 0.7 * alpha);
    g.beginPath();
    g.arc(x, y, 20, Math.PI * 1.08, Math.PI * 1.42, false);
    g.strokePath();
    for (const d of this.drops) {
      g.fillStyle(this.tint(F.ink), alpha);
      g.fillCircle(x + d.ox, y + 17 + d.y, d.r);
      g.lineStyle(d.r * 0.8, this.tint(F.ink), alpha);
      g.lineBetween(x + d.ox, y + 15, x + d.ox, y + 17 + d.y);
    }
    if (this.mastered) drawDreadFront(g, this.tint, x, y, this.dreadK, t, this.seed, this.facing, alpha);
    // The mask: it bobs a hair behind the body, so it reads as worn, not painted on.
    drawMask(g, this.tint, x, y + Math.sin(t * 2.6) * 0.6, 1, this.facing, this.glowK, this.openK, alpha, t);
  }

  protected drawExtras(_g: G, _x: number, _y: number, _a: number, _alpha: number): void { /* The mask is the face. */ }
}

// ── One-shot effects ─────────────────────────────────────────────────────

const GROUND = 3.2;
const AIR = 9;

export class FearFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: FearColorFn) {
    super(scene, tint);
  }

  /** The beam hits a body: a burst of violet sparks. */
  beamHit(x: number, y: number, ang: number): void {
    this.flashIn(x, y, 14, F.purpleHot, F.purple, AIR + 0.2);
    const bits = Array.from({ length: 12 }, () => ({ a: ang + (Math.random() - 0.5) * 1.6, v: 50 + Math.random() * 110 }));
    this.anim(AIR, 380, (g, t) => {
      const e = easeOut(t);
      for (const b of bits) {
        g.fillStyle(this.tint(F.purple), 1 - t);
        g.fillCircle(x + Math.cos(b.a) * b.v * e, y + Math.sin(b.a) * b.v * e, 2.4 * (1 - t) + 0.6);
      }
    });
  }

  /** Uncloaking, for everyone to see. `power` 0..1 how much fear it gave. */
  uncloak(x: number, y: number, power: number): void {
    this.anim(AIR, 480, (g, t) => drawUncloak(g, this.tint, x, y, t, power));
  }

  /** The trap's scream, out to its rim. */
  scream(x: number, y: number, r: number): void {
    this.anim(AIR, 900, (g, t) => drawScream(g, this.tint, x, y, r, t));
  }

  /** Banshee Wail. */
  wail(x: number, y: number, ang: number, half: number, range: number): void {
    this.anim(AIR, 750, (g, t) => drawWail(g, this.tint, x, y, ang, half, range, t, t * 0.75));
  }

  /** The body goes back to its soul: a streak between the two and a ring where they meet. */
  snap(x0: number, y0: number, x: number, y: number): void {
    this.flashIn(x, y, 26, 0xdcf6ff, 0x4fc4ff, AIR + 0.2);
    this.anim(AIR, 420, (g, t) => {
      g.lineStyle(14 * (1 - t), this.tint(0x4fc4ff), 0.6 * (1 - t));
      g.lineBetween(x0 + (x - x0) * t, y0 + (y - y0) * t, x, y);
      g.lineStyle(4 * (1 - t), this.tint(0xdcf6ff), 1 - t);
      g.strokeCircle(x, y, 16 + 40 * easeOut(t));
    });
  }

  /** Body and soul in one blow. */
  bothStruck(x0: number, y0: number, x: number, y: number): void {
    const seed = Math.random() * 100;
    this.anim(AIR, 300, (g, t) => {
      bolt(g, x0, y0, x, y, seed + Math.floor(t * 8), 14, 6, this.tint(0x4fc4ff), 0.5 * (1 - t));
      bolt(g, x0, y0, x, y, seed + Math.floor(t * 8), 14, 2.4, this.tint(0xdcf6ff), 1 - t);
    });
  }

  /** The cage lands: rust and dust thrown out from its floor ring. */
  cageSlam(x: number, y: number, r: number): void {
    const bits = Array.from({ length: 18 }, (_, i) => ({ a: (i / 18) * TAU + Math.random() * 0.3, v: 20 + Math.random() * 40 }));
    this.anim(GROUND, 520, (g, t) => {
      const e = easeOut(t);
      for (const b of bits) {
        g.fillStyle(this.tint(Math.random() < 0.5 ? F.rust : F.rustDeep), 1 - t);
        g.fillCircle(x + Math.cos(b.a) * (r + b.v * e), y + Math.sin(b.a) * (r + b.v * e) * 0.42, 2.4 * (1 - t) + 0.5);
      }
      g.lineStyle(3 * (1 - t), this.tint(F.rustLit), 0.8 * (1 - t));
      g.strokeEllipse(x, y, r * 2 * (1 + 0.15 * e), r * 0.84 * (1 + 0.15 * e));
    });
  }

  /** Red lightning, all at once, all round: forks to the rim, arcs along it, a hard flash. */
  redLightning(x: number, y: number, r: number): void {
    const seed = Math.random() * 1000;
    const forks = Array.from({ length: 11 }, (_, i) => ({ a: (i / 11) * TAU + Math.random() * 0.4, l: r * (0.75 + Math.random() * 0.3) }));
    this.flashIn(x, y, r * 0.6, F.redHot, F.red, AIR + 0.3);
    this.anim(GROUND, 600, (g, t) => {
      g.fillStyle(this.tint(F.redDeep), 0.35 * (1 - t));
      g.fillCircle(x, y, r * (0.9 + 0.1 * t));
      g.lineStyle(2, this.tint(F.ink), 0.6 * (1 - t));
      g.strokeCircle(x, y, r);
    });
    this.anim(AIR, 520, (g, t) => {
      const flick = Math.floor(t * 14);
      const a = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      for (const [i, f] of forks.entries()) {
        const ex = x + Math.cos(f.a) * f.l;
        const ey = y + Math.sin(f.a) * f.l;
        bolt(g, x, y, ex, ey, seed + i * 13 + flick, 14, 5, this.tint(F.red), 0.35 * a);
        bolt(g, x, y, ex, ey, seed + i * 13 + flick, 14, 2, this.tint(F.redHot), a);
        // A branch off each fork.
        const mx = x + Math.cos(f.a) * f.l * 0.55;
        const my = y + Math.sin(f.a) * f.l * 0.55;
        const ba = f.a + (hash(seed, i) - 0.5) * 1.4;
        bolt(g, mx, my, mx + Math.cos(ba) * f.l * 0.4, my + Math.sin(ba) * f.l * 0.4, seed + i * 7 + flick, 6, 1.3, this.tint(F.red), 0.8 * a);
      }
      // Arcs crawling round the rim.
      for (let i = 0; i < 5; i++) {
        const a0 = hash(seed + flick, i) * TAU;
        const a1 = a0 + 0.5 + hash(seed + flick, i + 9) * 0.6;
        bolt(g, x + Math.cos(a0) * r, y + Math.sin(a0) * r, x + Math.cos(a1) * r, y + Math.sin(a1) * r, seed + i + flick, 8, 1.6, this.tint(F.red), 0.9 * a);
      }
      g.fillStyle(this.tint(F.redHot), 0.8 * (1 - t));
      g.fillCircle(x, y, 10 * (1 - t) + 3);
    });
  }

  /** The fear spent: a heart cracks and its halves drop. */
  fearCrack(x: number, y: number, amount: number): void {
    const m = clamp01(amount / 40);
    this.anim(AIR, 520, (g, t) => {
      const e = easeOut(t);
      drawHeart(g, this.tint, x - 5 * e, y - 6 + 18 * t * t, 5 + 4 * m, 0, 1 - t);
      drawHeart(g, this.tint, x + 5 * e, y - 6 + 22 * t * t, 5 + 4 * m, 0, 1 - t);
      g.lineStyle(1.5, this.tint(F.ink), 1 - t);
      g.lineBetween(x - 1, y - 12, x + 1, y + 2);
    });
  }

  /** Running at full fear: a burst of sweat-white streaks behind them. */
  bolting(x: number, y: number, ang: number): void {
    this.anim(AIR, 420, (g, t) => {
      for (let i = 0; i < 6; i++) {
        const a = ang + Math.PI + (i - 2.5) * 0.22;
        const d0 = 14 + 30 * t;
        g.lineStyle(2 * (1 - t), this.tint(F.white), 0.8 * (1 - t));
        g.lineBetween(x + Math.cos(a) * d0, y + Math.sin(a) * d0, x + Math.cos(a) * (d0 + 14), y + Math.sin(a) * (d0 + 14));
      }
    });
  }
}

export { droplet };
