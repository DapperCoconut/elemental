import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';

/**
 * Fear's drawing kit (element id `silence`): a black shadow with no eyes, only a dark, toothless
 * mouth, that drips goo wherever it goes — and the things it is afraid of for you.
 *
 * The primitive is the **shadow blob** — a wobbling ink silhouette whose rim never holds still,
 * with a wet lit edge on one side and drops of goo forming under it. The body, the dark cloud,
 * the ghost that follows a stabbed enemy and the figures at the edge of the screen are all built
 * from it. Its companions are the **smile** (a black crescent with ten tooth sockets, filled one
 * pulled tooth at a time) and the **heart**.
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
  gum: 0x3a0a14,
  gumLit: 0x6a1424,
  tooth: 0xd9cc9e,
  toothShade: 0x9a8a5a,
  toothRot: 0x6b4a22,
  toothDead: 0x3a2814,
  nerve: 0x8a1a2a,
  blood: 0xb3121f,
  bloodDeep: 0x5c0710,
  bloodHot: 0xff3b46,
  rust: 0x8a4a22,
  rustDeep: 0x4a2410,
  rustLit: 0xc0743a,
  iron: 0x3a3b41,
  steel: 0xb4bcc5,
  steelLit: 0xeef3f7,
  thread: 0xd8d2c4,
  eye: 0xff2030,
  eyeHot: 0xffc0b0,
  chitin: 0x141018,
  chitinLit: 0x4a3f5a,
  heart: 0xd0182c,
  heartDeep: 0x6a0612,
  heartHot: 0xff8a94,
  white: 0xf4f0e8,
});

/** Fear's palette. Every colour drawn by this file is one of these, passed through the owner's `tint`. */
export const FEAR: { readonly [k: string]: number } = F;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Deterministic 0..1 noise — art that must not boil from frame to frame is seeded with this. */
const hash = (seed: number, i: number): number => {
  const s = Math.sin(seed * 127.1 + i * 311.7 + 17.3) * 43758.5453;
  return s - Math.floor(s);
};

function poly(g: G, p: number[]): void {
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

/** Blood on the floor from a pulled needle or a pincer wound. */
export function drawBloodSplat(g: G, tint: FearColorFn, x: number, y: number, r: number, seed: number, k: number): void {
  const a = k < 0.6 ? 1 : (1 - k) / 0.4;
  shadowBlob(g, x, y, r * 1.2, r * 0.75, seed, 0, 0, tint(F.bloodDeep), 0.75 * a);
  g.fillStyle(tint(F.blood), 0.7 * a);
  g.fillEllipse(x - r * 0.15, y - r * 0.1, r * 1.3, r * 0.7);
  for (let i = 0; i < 4; i++) {
    const ang = hash(seed, i) * TAU;
    const d = r * (1.3 + hash(seed, i + 4) * 0.9);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.6, r * (0.12 + 0.12 * hash(seed, i + 8)));
  }
}

/**
 * A tooth lying where it landed: a yellowed, cracked fang torn out by the root, the roots still
 * red and a ragged strand of nerve trailing off them into a smear of blood. A slow dark pulse
 * runs along the nerve, so it can be found — and so it looks like it is still alive.
 */
export function drawTooth(g: G, tint: FearColorFn, x: number, y: number, rot: number, t: number, alpha: number, scale = 1): void {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const P = (u: number, v: number): [number, number] => [x + (u * c - v * s) * scale, y + (u * s + v * c) * scale];
  const pts = (uv: number[]): number[] => {
    const o: number[] = [];
    for (let i = 0; i < uv.length; i += 2) { const p = P(uv[i], uv[i + 1]); o.push(p[0], p[1]); }
    return o;
  };
  const seed = Math.floor(x * 7 + y * 13);
  // The smear it slid in.
  g.fillStyle(tint(F.bloodDeep), alpha * 0.7);
  const sm = P(1, 9);
  g.fillEllipse(sm[0], sm[1], 15 * scale, 6 * scale);
  // The nerve: a wet red strand off the roots, twitching.
  const tw = Math.sin(t * 3 + seed) * 1.6;
  g.lineStyle(1.6 * scale, tint(F.nerve), alpha);
  g.beginPath();
  for (let i = 0; i <= 6; i++) {
    const u = i / 6;
    const q = P(-1 + Math.sin(u * 5 + seed) * 2.4 + tw * u, 6 + u * 12);
    if (i === 0) g.moveTo(q[0], q[1]); else g.lineTo(q[0], q[1]);
  }
  g.strokePath();
  const pulse = (t * 0.8 + hash(seed, 1)) % 1;
  const pq = P(-1 + Math.sin(pulse * 5 + seed) * 2.4 + tw * pulse, 6 + pulse * 12);
  g.fillStyle(tint(F.bloodHot), alpha * Math.sin(Math.PI * pulse));
  g.fillCircle(pq[0], pq[1], 1.5 * scale);
  // Roots: long, uneven, torn bloody at the ends.
  g.fillStyle(tint(F.toothShade), alpha);
  poly(g, pts([-4.6, 0, -1.4, 0, -2, 5, -3.2, 8.5, -4.4, 6]));
  poly(g, pts([1.2, 0, 4.8, 0, 4.4, 4.5, 2.8, 9.5, 2, 5]));
  g.fillStyle(tint(F.blood), alpha);
  poly(g, pts([-4.4, 4, -2, 4, -2, 5, -3.2, 8.5, -4.4, 6]));
  poly(g, pts([2, 4.4, 4.5, 4, 4.4, 4.5, 2.8, 9.5, 2, 5]));
  // Crown: a long, slightly hooked fang, yellow going brown at the neck.
  g.fillStyle(tint(F.toothDead), alpha);
  poly(g, pts([-5.6, 0.6, -6, -5, -3.6, -9.5, 0.4, -12, 3, -9, 5.8, -4.6, 5.6, 0.6]));
  g.fillStyle(tint(F.tooth), alpha);
  poly(g, pts([-5, 0, -5.3, -4.8, -3.2, -9, 0.4, -11, 2.6, -8.6, 5, -4.4, 5, 0]));
  g.fillStyle(tint(F.toothShade), alpha);
  poly(g, pts([1, -1, 5, -4.4, 5, 0]));
  // Rot at the gumline and a cavity.
  g.fillStyle(tint(F.toothRot), alpha);
  poly(g, pts([-5, 0, -5, -1.8, -1, -2.6, 2, -1.6, 5, -2.2, 5, 0]));
  const cav = P(-1.8, -5.5);
  g.fillStyle(tint(F.toothDead), alpha);
  g.fillEllipse(cav[0], cav[1], 2.6 * scale, 1.8 * scale);
  // The crack, down through the crown.
  g.lineStyle(0.9, tint(F.toothDead), alpha);
  g.beginPath();
  const k0 = P(0.4, -11); const k1 = P(1.6, -7); const k2 = P(0, -4.2); const k3 = P(1.2, -1);
  g.moveTo(k0[0], k0[1]); g.lineTo(k1[0], k1[1]); g.lineTo(k2[0], k2[1]); g.lineTo(k3[0], k3[1]);
  g.strokePath();
  // A wet shine, and blood beaded at the tip.
  const hl = P(-3, -6);
  g.fillStyle(tint(F.white), alpha * 0.7);
  g.fillEllipse(hl[0], hl[1], 1.2 * scale, 2.6 * scale);
  const tip = P(0.4, -11.4);
  g.fillStyle(tint(F.blood), alpha * 0.9);
  g.fillCircle(tip[0], tip[1], 1.1 * scale);
}


// ── Trypanophobia ────────────────────────────────────────────────────────

/** A hypodermic needle pointing along `ang`: steel shaft, glass barrel, black plunger. */
export function drawNeedle(g: G, tint: FearColorFn, x: number, y: number, ang: number, alpha: number, bloody = 0): void {
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  const nx = -uy;
  const ny = ux;
  const P = (u: number, v: number): [number, number] => [x + ux * u + nx * v, y + uy * u + ny * v];
  // Shaft: from the tip (u = 0) back.
  const a = P(0, 0); const b = P(-11, 0);
  g.lineStyle(1.4, tint(F.steel), alpha);
  g.lineBetween(a[0], a[1], b[0], b[1]);
  g.lineStyle(0.7, tint(F.steelLit), alpha);
  g.lineBetween(a[0], a[1], P(-8, -0.4)[0], P(-8, -0.4)[1]);
  if (bloody > 0) {
    g.lineStyle(1.6, tint(F.blood), alpha * bloody);
    g.lineBetween(a[0], a[1], P(-5, 0)[0], P(-5, 0)[1]);
  }
  // Barrel.
  const barrel = [P(-11, -2.6), P(-24, -2.6), P(-24, 2.6), P(-11, 2.6)].flat();
  g.fillStyle(tint(F.thread), alpha * 0.55);
  poly(g, barrel);
  g.fillStyle(tint(F.blood), alpha * (0.35 + 0.4 * bloody));
  poly(g, [P(-12, -1.8), P(-18, -1.8), P(-18, 1.8), P(-12, 1.8)].flat());
  g.lineStyle(0.8, tint(F.steelLit), alpha * 0.8);
  g.lineBetween(P(-12, -2)[0], P(-12, -2)[1], P(-23, -2)[0], P(-23, -2)[1]);
  // Flange and plunger.
  g.lineStyle(1.6, tint(F.iron), alpha);
  g.lineBetween(P(-24, -4.2)[0], P(-24, -4.2)[1], P(-24, 4.2)[0], P(-24, 4.2)[1]);
  g.lineStyle(1.6, tint(F.ink), alpha);
  g.lineBetween(P(-24, 0)[0], P(-24, 0)[1], P(-30, 0)[0], P(-30, 0)[1]);
  g.lineBetween(P(-30, -2.6)[0], P(-30, -2.6)[1], P(-30, 2.6)[0], P(-30, 2.6)[1]);
}

/** The thin string from your mouth to the needle: it sags when slack, snaps straight when taut. */
export function drawThread(g: G, tint: FearColorFn, x1: number, y1: number, x2: number, y2: number, slack: number, t: number, alpha: number): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const sag = slack * Math.min(28, len * 0.12);
  g.lineStyle(1, tint(F.thread), alpha * 0.85);
  g.beginPath();
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const bow = Math.sin(Math.PI * u) * (sag + Math.sin(t * 7 + u * 9) * 1.2 * slack);
    const px = x1 + dx * u + nx * bow;
    const py = y1 + dy * u + ny * bow + Math.sin(Math.PI * u) * sag * 0.5;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.strokePath();
}

// ── Claustrophobia ───────────────────────────────────────────────────────

/**
 * The rusty cage: a flat square, straight down from above. A heavy riveted frame, posts at the
 * corners and down every side, and bars across the top in a grid you can see the floor through.
 * `half` is half its side. `k` 0..1 its life (the rust spreads as it shrinks), `drop` 0..1 the slam
 * (it falls in big and settles).
 */
export function drawCage(ground: G, air: G, tint: FearColorFn, x: number, y: number, half: number, t: number, k: number, drop: number, alpha: number): void {
  const e = easeIn(drop);
  const h = half * (1.35 - 0.35 * e);
  const a = alpha * (0.35 + 0.65 * e);
  const x0 = x - h; const y0 = y - h; const side = h * 2;
  // Shadow on the floor.
  ground.fillStyle(tint(F.ink), 0.3 * a);
  ground.fillRect(x0 + 5, y0 + 7, side, side);
  // The roof grid: thin bars across, both ways.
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
  // Rust blooms creep over the bars as it ages.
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
  // Frame: a thick dark beam, a lit inner edge.
  air.lineStyle(7, tint(F.rustDeep), a);
  air.strokeRect(x0, y0, side, side);
  air.lineStyle(3, tint(F.iron), a);
  air.strokeRect(x0, y0, side, side);
  air.lineStyle(1.2, tint(F.rustLit), a * 0.7);
  air.strokeRect(x0 + 2.5, y0 + 2.5, side - 5, side - 5);
  // Posts down every side, as square studs on the frame, with rivets.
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
  // The slam: a hard flash on the frame as it lands.
  if (drop < 1) {
    air.lineStyle(2, tint(F.rustLit), (1 - drop) * alpha);
    air.strokeRect(x0 - 6, y0 - 6, side + 12, side + 12);
  }
  void t;
}

// ── Nyctophobia ──────────────────────────────────────────────────────────

/** The grenade in flight: a black ball with a pair of painted red eyes and a fizzing fuse. */
export function drawSmokeGrenade(g: G, tint: FearColorFn, x: number, y: number, spin: number, t: number): void {
  g.fillStyle(tint(F.ink), 0.3);
  g.fillEllipse(x, y + 10, 14, 5);
  g.fillStyle(tint(F.smoke), 1);
  g.fillCircle(x, y, 8);
  g.fillStyle(tint(F.smokeLit), 1);
  g.fillCircle(x - 2, y - 2, 5);
  for (const sd of [-1, 1]) {
    const ex = x + Math.cos(spin) * 3 * sd;
    g.fillStyle(tint(F.eye), Math.abs(Math.sin(spin)) * 0.4 + 0.6);
    g.fillEllipse(ex, y - 1, 3.2, 2);
  }
  g.fillStyle(tint(F.eyeHot), 0.5 + 0.5 * Math.sin(t * 30));
  g.fillCircle(x + 6, y - 7, 1.6);
}

/**
 * The dark cloud: a heap of billowing shadow blobs whose outer ones roll slowly round. `life`
 * fades it in and out.
 */
export function drawDarkCloud(g: G, tint: FearColorFn, x: number, y: number, r: number, t: number, seed: number, life: number): void {
  if (r <= 1) return;
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + t * 0.12 + hash(seed, i) * 0.6;
    const d = r * (0.62 + 0.12 * Math.sin(t * 0.8 + i));
    const pr = r * (0.42 + 0.14 * hash(seed, i + 20));
    shadowBlob(g, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.82, pr, pr * 0.85, seed + i, t, 0.05, tint(F.smoke), 0.75 * life);
  }
  shadowBlob(g, x, y, r * 0.86, r * 0.74, seed, t, 0.04, tint(F.ink), 0.93 * life);
  for (let i = 0; i < 6; i++) {
    const a = hash(seed, i + 40) * TAU + t * 0.2;
    const d = r * 0.4 * hash(seed, i + 50);
    shadowBlob(g, x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.3, r * 0.24, seed + 60 + i, t, 0.08, tint(F.shade), 0.8 * life);
  }
}

/** Red eyes opening and closing in the dark, each on its own slow cycle, all of them on `look`. */
export function drawCloudEyes(g: G, tint: FearColorFn, x: number, y: number, r: number, t: number, seed: number, life: number, lookX: number, lookY: number): void {
  const n = Math.min(9, 2 + Math.floor(r / 26));
  for (let i = 0; i < n; i++) {
    const per = 2.6 + hash(seed, i) * 2.4;
    const ph = (t / per + hash(seed, i + 9)) % 1;
    const open = ph < 0.1 ? ph / 0.1 : ph < 0.7 ? 1 : ph < 0.8 ? 1 - (ph - 0.7) / 0.1 : 0;
    if (open <= 0.02) continue;
    const a = hash(seed, i + 30) * TAU;
    const d = r * (0.2 + 0.6 * hash(seed, i + 31));
    const ex = x + Math.cos(a) * d;
    const ey = y + Math.sin(a) * d * 0.8;
    const look = Math.atan2(lookY - ey, lookX - ex);
    const s = 0.8 + hash(seed, i + 32) * 0.7;
    for (const sd of [-1, 1]) {
      const px = ex + sd * 5.5 * s;
      g.fillStyle(tint(F.eye), 0.35 * open * life);
      g.fillEllipse(px, ey, 10 * s, 7 * s * open);
      g.fillStyle(tint(F.eye), 0.95 * life);
      g.fillEllipse(px, ey, 6 * s, 3.4 * s * open);
      g.fillStyle(tint(F.ink), life);
      g.fillCircle(px + Math.cos(look) * 1.3 * s, ey + Math.sin(look) * 0.6 * s, 1.2 * s * open);
    }
  }
}

/** You, inside your own dark: no face, no hands, only a thicker knot of cloud that drifts with you. */
export function drawCloaked(g: G, tint: FearColorFn, x: number, y: number, t: number, seed: number): void {
  shadowBlob(g, x, y, 30, 27, seed, t, 0.08, tint(F.smoke), 0.9);
  shadowBlob(g, x + Math.sin(t * 1.4) * 3, y - 3, 24, 21, seed + 3, t, 0.1, tint(F.ink), 0.95);
}

// ── Spectrophobia ────────────────────────────────────────────────────────

/** The black ghost of a stabbed enemy: their outline in ink, hollow white eyes, a torn tail. */
export function drawShade(g: G, tint: FearColorFn, x: number, y: number, r: number, t: number, look: number, alpha: number, seed: number): void {
  for (let i = 0; i < 4; i++) {
    const tx = x - Math.cos(look) * (8 + i * 7);
    const ty = y - Math.sin(look) * (8 + i * 7) + Math.sin(t * 6 + i) * 2;
    shadowBlob(g, tx, ty, r * (0.7 - i * 0.13), r * (0.6 - i * 0.11), seed + i, t, 0.12, tint(F.shade), alpha * (0.6 - i * 0.12));
  }
  shadowBlob(g, x, y, r * 1.02, r, seed, t, 0.07, tint(F.ink), alpha * 0.92);
  g.lineStyle(1.5, tint(F.shadeLit), alpha * 0.6);
  g.strokeCircle(x, y, r * 0.98);
  for (const sd of [-1, 1]) {
    const ex = x + sd * r * 0.33 + Math.cos(look) * r * 0.12;
    const ey = y - r * 0.2 + Math.sin(look) * r * 0.1;
    g.fillStyle(tint(F.white), alpha * 0.85);
    g.fillEllipse(ex, ey, r * 0.26, r * 0.34);
    g.fillStyle(tint(F.ink), alpha);
    g.fillEllipse(ex, ey + r * 0.02, r * 0.14, r * 0.2);
  }
  g.fillStyle(tint(F.maw), alpha);
  g.fillEllipse(x, y + r * 0.32, r * 0.36, r * 0.2 + Math.sin(t * 4) * r * 0.05);
}

/** Bleeding: drops running down off the body, a thin trail under it. */
export function drawBleeding(g: G, tint: FearColorFn, x: number, y: number, r: number, t: number, seed: number, k: number): void {
  for (let i = 0; i < 4; i++) {
    const f = (t * (0.9 + hash(seed, i) * 0.6) + hash(seed, i + 5)) % 1;
    const ox = (hash(seed, i + 10) - 0.5) * r * 1.3;
    droplet(g, x + ox, y - r * 0.3 + f * r * 1.4, Math.PI / 2, 1.6 + hash(seed, i) * 1.2, 5, tint(F.blood), k * (1 - f * 0.7));
  }
  g.lineStyle(2, tint(F.bloodDeep), 0.7 * k);
  g.lineBetween(x - r * 0.4, y - r * 0.1, x - r * 0.1, y + r * 0.4);
  g.lineStyle(1, tint(F.bloodHot), 0.6 * k);
  g.lineBetween(x - r * 0.38, y - r * 0.12, x - r * 0.12, y + r * 0.36);
}

/** The pincer's lunge, drawn over the avatar's own claw: the tip shoots along `ang` to `reach`. */
export function drawPincerStab(g: G, tint: FearColorFn, x: number, y: number, ang: number, reach: number, k: number): void {
  const out = k < 0.35 ? easeOut(k / 0.35) : 1 - easeIn((k - 0.35) / 0.65);
  const len = reach * out;
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  const nx = -uy;
  const ny = ux;
  // The jointed limb: three plates and a hooked point.
  const segs = 4;
  for (let i = 0; i < segs; i++) {
    const u0 = (len * i) / segs;
    const u1 = (len * (i + 1)) / segs;
    const w0 = 7 - i * 1.3;
    const w1 = 7 - (i + 1) * 1.3;
    g.fillStyle(tint(i % 2 ? F.chitin : F.shade), 1);
    poly(g, [
      x + ux * u0 + nx * w0, y + uy * u0 + ny * w0, x + ux * u1 + nx * w1, y + uy * u1 + ny * w1,
      x + ux * u1 - nx * w1, y + uy * u1 - ny * w1, x + ux * u0 - nx * w0, y + uy * u0 - ny * w0,
    ]);
    g.lineStyle(1.2, tint(F.chitinLit), 0.8);
    g.lineBetween(x + ux * u0 + nx * w0, y + uy * u0 + ny * w0, x + ux * u1 + nx * w1, y + uy * u1 + ny * w1);
  }
  const tx = x + ux * len;
  const ty = y + uy * len;
  g.fillStyle(tint(F.chitin), 1);
  poly(g, [tx + nx * 3, ty + ny * 3, tx + ux * 22 + nx * 6, ty + uy * 22 + ny * 6, tx + ux * 13 - nx * 2, ty + uy * 13 - ny * 2, tx - nx * 3, ty - ny * 3]);
  g.lineStyle(1.2, tint(F.chitinLit), 1);
  g.lineBetween(tx + nx * 3, ty + ny * 3, tx + ux * 22 + nx * 6, ty + uy * 22 + ny * 6);
  if (k > 0.3 && k < 0.6) {
    g.lineStyle(2, tint(F.white), 0.5 * (1 - Math.abs(k - 0.45) / 0.15));
    g.lineBetween(x + ux * 20, y + uy * 20, tx + ux * 22, ty + uy * 22);
  }
}

// ── The heart ────────────────────────────────────────────────────────────

/** A heart at (x, y), `size` its half-width, `beat` 0..1 the squeeze. `crack` 0..1 splits it. */
export function drawHeart(g: G, tint: FearColorFn, x: number, y: number, size: number, beat: number, alpha: number, crack = 0): void {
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
  if (crack > 0.01) {
    g.lineStyle(Math.max(1.2, s * 0.08), tint(F.ink), alpha * crack);
    g.beginPath();
    g.moveTo(x, y - s * 0.3);
    g.lineTo(x - s * 0.14, y);
    g.lineTo(x + s * 0.1, y + s * 0.25);
    g.lineTo(x - s * 0.04, y + s * 0.6);
    g.strokePath();
  }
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
export function drawHeartHud(g: G, tint: FearColorFn, x: number, y: number, fear: number, phase: number, t: number, alpha: number): void {
  const k = clamp01(fear / 100);
  const b = beatShape(phase);
  g.fillStyle(tint(F.ink), 0.55 * alpha);
  g.fillCircle(x, y, 34);
  g.lineStyle(4, tint(F.heartDeep), 0.6 * alpha);
  g.strokeCircle(x, y, 30);
  if (k > 0) {
    g.lineStyle(4, tint(F.heart), alpha);
    g.beginPath();
    g.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * k, false);
    g.strokePath();
  }
  const shake = k * k * 2.5;
  drawHeart(g, tint, x + (Math.random() - 0.5) * shake, y + (Math.random() - 0.5) * shake, 13, b, alpha);
  // The trace.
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
  void t;
}

/** Agoraphobia: the circle the heart must stay in, red and thin when it is out. */
export function drawHeartRing(g: G, tint: FearColorFn, x: number, y: number, r: number, out: number, t: number, alpha: number): void {
  g.lineStyle(10, tint(F.ink), 0.45 * alpha);
  g.strokeCircle(x, y, r);
  g.lineStyle(3, tint(out > 0 ? F.bloodHot : F.white), (0.7 + 0.3 * Math.sin(t * 8) * out) * alpha);
  g.strokeCircle(x, y, r);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU + t * 0.3;
    g.lineStyle(1, tint(F.white), 0.35 * alpha);
    g.lineBetween(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5), x + Math.cos(a) * (r + 5), y + Math.sin(a) * (r + 5));
  }
}

// ── The edges of the screen ──────────────────────────────────────────────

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
 * Agoraphobia's crowd: shadowy figures shoulder to shoulder all the way round the view, fog
 * between them, every pair of eyes on (`lookX`, `lookY`). `k` 0..1 brings them in.
 */
export function drawWatchers(g: G, tint: FearColorFn, vx: number, vy: number, w: number, h: number, lookX: number, lookY: number, t: number, k: number): void {
  if (k <= 0.01) return;
  drawVignette(g, vx, vy, w, h, 0.9 * k, tint(F.ink));
  const spots: Array<[number, number, number]> = [];
  const step = 58;
  for (let x = vx + 20; x < vx + w; x += step) { spots.push([x, vy + 8, Math.PI / 2]); spots.push([x + step / 2, vy + h - 8, -Math.PI / 2]); }
  for (let y = vy + 50; y < vy + h - 30; y += step) { spots.push([vx + 8, y, 0]); spots.push([vx + w - 8, y + step / 2, Math.PI]); }
  spots.forEach(([x, y, inward], i) => {
    const sway = Math.sin(t * 1.2 + i * 1.9) * 3;
    const lean = 26 * k;
    const cx = x + Math.cos(inward) * (lean - 30 + sway);
    const cy = y + Math.sin(inward) * (lean - 30 + sway);
    const tall = 34 + hash(i, 4) * 16;
    // Body: a tall shadow leaning in from beyond the edge.
    shadowBlob(g, cx - Math.cos(inward) * tall * 0.4, cy - Math.sin(inward) * tall * 0.4, 20, 22, i, t, 0.06, tint(F.smoke), 0.85 * k);
    shadowBlob(g, cx, cy, 15, 15, i + 50, t, 0.08, tint(F.ink), 0.95 * k);
    const look = Math.atan2(lookY - cy, lookX - cx);
    const blink = (t * 0.7 + hash(i, 2) * 5) % 5 < 0.12 ? 0.15 : 1;
    for (const sd of [-1, 1]) {
      const ex = cx + Math.cos(inward + Math.PI / 2) * sd * 5;
      const ey = cy + Math.sin(inward + Math.PI / 2) * sd * 5;
      g.fillStyle(tint(F.eye), 0.3 * k);
      g.fillEllipse(ex, ey, 9, 7 * blink);
      g.fillStyle(tint(F.eye), 0.95 * k);
      g.fillEllipse(ex, ey, 5, 3 * blink);
      g.fillStyle(tint(F.ink), k);
      g.fillCircle(ex + Math.cos(look) * 1.2, ey + Math.sin(look) * 0.8, 1.1 * blink);
    }
  });
  // Fog rolling between them.
  for (let i = 0; i < 16; i++) {
    const u = ((t * 0.03 + i / 16) % 1);
    const along = u * 2 * (w + h);
    let fx: number; let fy: number;
    if (along < w) { fx = vx + along; fy = vy + 26; }
    else if (along < w + h) { fx = vx + w - 26; fy = vy + along - w; }
    else if (along < 2 * w + h) { fx = vx + w - (along - w - h); fy = vy + h - 26; }
    else { fx = vx + 26; fy = vy + h - (along - 2 * w - h); }
    shadowBlob(g, fx, fy, 46, 26, i + 80, t, 0.05, tint(F.smoke), 0.35 * k);
  }
}

/**
 * The jumpscare, in your face: the black shape fills the screen and the mouth opens and opens,
 * gums and gaps where teeth should be. `k` 0..1 through it.
 */
export function drawJumpscare(g: G, tint: FearColorFn, x: number, y: number, w: number, h: number, k: number, t: number, teeth: number): void {
  const flash = k < 0.06 ? 1 - k / 0.06 : 0;
  const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  const cx = x + w / 2 + (Math.random() - 0.5) * 14 * (1 - k);
  const cy = y + h / 2 + (Math.random() - 0.5) * 10 * (1 - k);
  const s = Math.min(w, h) * (0.55 + 0.5 * easeOut(Math.min(1, k * 3)));
  g.fillStyle(tint(F.ink), 0.6 * a);
  g.fillRect(x, y, w, h);
  shadowBlob(g, cx, cy, s, s * 0.95, 7, t * 4, 0.06, tint(F.shade), a);
  shadowBlob(g, cx, cy, s * 0.92, s * 0.86, 9, t * 4, 0.05, tint(F.ink), a);
  // Goo running off it.
  for (let i = 0; i < 9; i++) {
    const dx = cx + (hash(i, 1) - 0.5) * s * 1.4;
    const f = (k * 2 + hash(i, 2)) % 1;
    droplet(g, dx, cy + s * 0.5 + f * s * 0.5, Math.PI / 2, 6 + hash(i, 3) * 6, 26, tint(F.ink), a);
  }
  // The mouth.
  const open = easeOut(Math.min(1, k * 4));
  const mw = s * 1.1;
  const mh = s * (0.15 + 0.55 * open);
  g.fillStyle(tint(F.gum), a);
  g.fillEllipse(cx, cy + s * 0.12, mw, mh + 16);
  g.fillStyle(tint(F.maw), a);
  g.fillEllipse(cx, cy + s * 0.14, mw * 0.9, mh);
  // Whatever teeth it has: each at its own place in the jaw.
  for (let i = 0; i < Math.min(teeth, 10); i++) {
    const u = (i % 5 + 0.5) / 5 - 0.5;
    const top = i < 5;
    const tx = cx + u * mw * 0.75;
    const ty = cy + s * 0.14 + (top ? -mh * 0.46 : mh * 0.46);
    // Crooked yellow fangs, rotten at the root, blood running off the points.
    const dir = top ? 1 : -1;
    const len = (16 + hash(i, 21) * 16) * dir;
    const lean = (hash(i, 22) - 0.5) * 12;
    g.fillStyle(tint(F.toothDead), a);
    g.fillTriangle(tx - 11, ty, tx + 11, ty, tx + lean, ty + len * 1.06);
    g.fillStyle(tint(F.tooth), a);
    g.fillTriangle(tx - 9, ty, tx + 9, ty, tx + lean, ty + len);
    g.fillStyle(tint(F.toothRot), a);
    g.fillRect(tx - 9, ty - (top ? 0 : 4), 18, 4);
    g.fillStyle(tint(F.blood), a);
    droplet(g, tx + lean, ty + len + dir * 4 * k * 4, Math.PI / 2, 2.6, 8, tint(F.blood), a);
  }
  if (flash > 0) {
    g.fillStyle(tint(F.white), flash * 0.8);
    g.fillRect(x, y, w, h);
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

/** Where tooth `i` (0..9) sits in the smile, as a fraction across it: the middle fills first. */
const TOOTH_ORDER = [4, 5, 3, 6, 2, 7, 1, 8, 0, 9];

/**
 * The shadow itself. No eyes; a wide, dark crescent of a mouth that turns toward where it is
 * looking, gums and empty sockets until it pulls teeth of its own. Goo forms under it and drips.
 * The pincer, when grown, arches out of its back and over its shoulder.
 */
export class FearAvatar extends BaseAvatar {
  readonly owner: 'player' | 'npc';
  private teeth = 0;
  /** 0..1 grown. */
  private pincer = 0;
  private pincerTarget = 0;
  private stab: { ang: number; k: number } | null = null;
  private drops: Array<{ ox: number; y: number; v: number; r: number }> = [];
  private dropAt = 0;
  private seed = Math.random() * 100;

  constructor(scene: Phaser.Scene, tint: FearColorFn, owner: 'player' | 'npc', depth = 6) {
    super(scene, tint, depth, FEAR_AVATAR);
    this.owner = owner;
    this.eyesHidden = true;
  }

  /** How many teeth are in the smile (0..10). */
  setTeeth(n: number): void { this.teeth = Phaser.Math.Clamp(Math.floor(n), 0, 10); }

  setPincer(on: boolean): void { this.pincerTarget = on ? 1 : 0; }

  /** The pincer is mid-stab: `k` 0..1, or null. */
  setStab(ang: number, k: number | null): void { this.stab = k === null ? null : { ang, k }; }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.pincer += (this.pincerTarget - this.pincer) * Math.min(1, delta / 160);
    this.dropAt -= delta;
    if (this.dropAt <= 0) {
      this.dropAt = 260 + Math.random() * 380;
      this.drops.push({ ox: (Math.random() - 0.5) * 26, y: 0, v: 0, r: 1.6 + Math.random() * 1.8 });
    }
    for (const d of this.drops) { d.v += delta * 0.0006; d.y += d.v * delta * 0.06; }
    this.drops = this.drops.filter((d) => d.y < 16);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(_on: boolean): void { /* Fear has no mastery yet. */ }

  protected drawGlow(g: G, x: number, y: number, a: number, alpha: number): void {
    shadowBlob(g, x, y + 18, 26, 9, this.seed, this.t, 0.06, this.tint(F.ink), 0.5 * alpha);
    shadowBlob(g, x, y, 31, 29, this.seed + 1, this.t, 0.06, this.tint(F.ink), a * 0.25);
    // Pincer behind the body when it is the back that it grows from.
    if (this.pincer > 0.02 && Math.sin(this.facing) > 0) this.drawPincer(g, x, y, alpha);
  }

  protected drawBody(g: G, x: number, y: number, _a: number, alpha: number): void {
    const t = this.t;
    // Smoke peeling off the top.
    for (let i = 0; i < 4; i++) {
      const f = (t * 0.45 + i / 4) % 1;
      shadowBlob(g, x + Math.sin(t + i * 2) * 6, y - 16 - f * 18, 7 * (1 - f) + 2, 6 * (1 - f) + 2, this.seed + i, t, 0.1, this.tint(F.smoke), 0.55 * (1 - f) * alpha);
    }
    shadowBlob(g, x, y, 22, 21, this.seed, t, 0.05, this.tint(F.shade), alpha);
    shadowBlob(g, x - 2, y - 2, 19, 18, this.seed + 2, t, 0.05, this.tint(F.ink), alpha);
    // A wet lit edge on the upper left.
    g.lineStyle(1.6, this.tint(F.shadeLit), 0.7 * alpha);
    g.beginPath();
    g.arc(x, y, 20, Math.PI * 1.08, Math.PI * 1.42, false);
    g.strokePath();
    // Goo forming under it and letting go.
    for (const d of this.drops) {
      g.fillStyle(this.tint(F.ink), alpha);
      g.fillCircle(x + d.ox, y + 17 + d.y, d.r);
      g.lineStyle(d.r * 0.8, this.tint(F.ink), alpha);
      g.lineBetween(x + d.ox, y + 15, x + d.ox, y + 17 + d.y);
    }
    this.drawMouth(g, x, y, alpha);
  }

  /** The smile: turned a little toward where it is looking, so you can read its aim. */
  private drawMouth(g: G, x: number, y: number, alpha: number): void {
    const lx = Math.cos(this.facing) * 3.5;
    const ly = Math.sin(this.facing) * 2.5;
    const cx = x + lx;
    const cy = y + 3 + ly + Math.sin(this.t * 2.6) * 0.8;
    const w = 15;
    const h = 6.5;
    // Gum rim, then the black inside: a crescent (top edge curves less than the bottom).
    const crescent = (ww: number, top: number, bottom: number): number[] => {
      const p: number[] = [];
      for (let i = 0; i <= 12; i++) { const u = i / 12 - 0.5; p.push(cx + u * ww * 2, cy + top * (1 - 4 * u * u) - 1.5); }
      for (let i = 12; i >= 0; i--) { const u = i / 12 - 0.5; p.push(cx + u * ww * 2, cy + bottom * (1 - 4 * u * u)); }
      return p;
    };
    g.fillStyle(this.tint(F.gum), alpha);
    poly(g, crescent(w + 1.5, 1.2, h + 2));
    g.fillStyle(this.tint(F.maw), alpha);
    poly(g, crescent(w, 2, h));
    // Teeth from the middle out, along the top of the smile.
    for (let i = 0; i < this.teeth; i++) {
      const slot = TOOTH_ORDER[i];
      const u = (slot + 0.5) / 10 - 0.5;
      const tx = cx + u * w * 2;
      const ty = cy + 2 * (1 - 4 * u * u) - 1.2;
      // Crooked, uneven fangs, each its own length and lean; yellow, rotting at the gum, wet with blood.
      const len = 2.4 + hash(slot, 11) * 2.6;
      const lean = (hash(slot, 12) - 0.5) * 1.6;
      g.fillStyle(this.tint(F.toothDead), alpha);
      g.fillTriangle(tx - 1.6, ty - 0.4, tx + 1.6, ty - 0.4, tx + lean, ty + len + 0.5);
      g.fillStyle(this.tint(F.tooth), alpha);
      g.fillTriangle(tx - 1.2, ty, tx + 1.2, ty, tx + lean, ty + len);
      g.fillStyle(this.tint(F.toothRot), alpha);
      g.fillRect(tx - 1.2, ty - 0.2, 2.4, 0.8);
      if (hash(slot, 13) < 0.4) {
        g.fillStyle(this.tint(F.blood), alpha);
        g.fillCircle(tx + lean, ty + len, 0.6);
      }
    }
  }

  protected drawExtras(g: G, x: number, y: number, _a: number, alpha: number): void {
    if (this.pincer > 0.02 && Math.sin(this.facing) <= 0) this.drawPincer(g, x, y, alpha);
    if (this.stab) drawPincerStab(g, this.tint, x + Math.cos(this.stab.ang) * 14, y - 18 + Math.sin(this.stab.ang) * 10, this.stab.ang, 150, this.stab.k);
  }

  /** The pincer: three chitin plates arching up out of the back and hooking forward over the head. */
  private drawPincer(g: G, x: number, y: number, alpha: number): void {
    if (this.stab) return;
    const k = easeOut(this.pincer);
    const back = this.facing + Math.PI;
    const bx = x + Math.cos(back) * 12;
    const by = y + Math.sin(back) * 8 - 4;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 4; i++) {
      const u = i / 4;
      const arch = Math.sin(Math.PI * u * 0.85) * 46 * k;
      const fw = (u - 0.25) * 40 * k;
      pts.push([bx + Math.cos(this.facing) * fw, by - arch + Math.sin(this.facing) * fw * 0.6 + Math.sin(this.t * 3 + u * 2) * 1.5]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const wd = (6 - i * 1.1) * k;
      g.lineStyle(wd * 2 + 2, this.tint(F.ink), alpha);
      g.lineBetween(x0, y0, x1, y1);
      g.lineStyle(wd * 2, this.tint(i % 2 ? F.chitin : F.shade), alpha);
      g.lineBetween(x0, y0, x1, y1);
      g.fillStyle(this.tint(F.chitinLit), alpha * 0.8);
      g.fillCircle(x1, y1, wd * 0.55);
    }
    const [tx, ty] = pts[pts.length - 1];
    const ang = this.facing + 0.5;
    g.fillStyle(this.tint(F.chitin), alpha);
    g.fillTriangle(tx - 4, ty, tx + 4, ty, tx + Math.cos(ang) * 16 * k, ty + Math.sin(ang) * 16 * k + 6);
    g.lineStyle(1, this.tint(F.chitinLit), alpha);
    g.lineBetween(tx, ty, tx + Math.cos(ang) * 16 * k, ty + Math.sin(ang) * 16 * k + 6);
  }
}

// ── One-shot effects ─────────────────────────────────────────────────────

const GROUND = 3.2;
const AIR = 9;

export class FearFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: FearColorFn) {
    super(scene, tint);
  }

  /** The needle comes out: a spray of blood along the pull, and a tooth spinning out of them. */
  rip(x: number, y: number, ang: number, toothX: number, toothY: number): void {
    this.flashIn(x, y, 10, F.bloodHot, F.blood, AIR + 0.2);
    const drops = Array.from({ length: 16 }, () => ({ a: ang + (Math.random() - 0.5) * 1.4, v: 50 + Math.random() * 120, r: 1.4 + Math.random() * 2.4 }));
    this.anim(AIR, 520, (g, t) => {
      const e = easeOut(t);
      for (const d of drops) {
        const px = x + Math.cos(d.a) * d.v * e;
        const py = y + Math.sin(d.a) * d.v * e + 50 * t * t;
        droplet(g, px, py, Math.atan2(Math.sin(d.a) * d.v * (1 - t) + 100 * t, Math.cos(d.a) * d.v * (1 - t)), d.r, 7 * (1 - t) + 2, this.tint(d.r > 2.8 ? F.bloodDeep : F.blood), 1 - t * t);
      }
      // The tooth arcs out to where it will lie.
      const tx = x + (toothX - x) * e;
      const ty = y + (toothY - y) * e - Math.sin(Math.PI * t) * 30;
      drawTooth(g, this.tint, tx, ty, t * 9, 0, 1 - Math.max(0, t - 0.85) / 0.15, 1);
    });
  }

  /** A needle sinks in: a small puncture and a bead of blood. */
  prick(x: number, y: number): void {
    this.anim(AIR, 260, (g, t) => {
      g.fillStyle(this.tint(F.blood), 1 - t);
      g.fillCircle(x, y, 2 + 3 * t);
      g.lineStyle(1, this.tint(F.white), 1 - t);
      g.strokeCircle(x, y, 4 + 10 * t);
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

  /** The grenade bursts open: a ring of smoke rolling outward. */
  smokePop(x: number, y: number): void {
    this.anim(AIR, 600, (g, t) => {
      const e = easeOut(t);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        shadowBlob(g, x + Math.cos(a) * 50 * e, y + Math.sin(a) * 40 * e, 16 * (1 - t) + 6, 14 * (1 - t) + 5, i, t, 0.1, this.tint(F.smoke), 0.8 * (1 - t));
      }
    });
  }

  /** A jumpscare out of the dark: black hands lunge out around you and snap back. */
  scare(x: number, y: number, r: number): void {
    const n = 12;
    this.anim(AIR, 480, (g, t) => {
      const out = t < 0.35 ? easeOut(t / 0.35) : 1 - easeIn((t - 0.35) / 0.65);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + 0.2;
        const len = r * out * (0.8 + 0.2 * Math.sin(i * 3));
        g.lineStyle(9 * (1 - t * 0.5), this.tint(F.ink), 0.9);
        g.lineBetween(x + Math.cos(a) * 18, y + Math.sin(a) * 18, x + Math.cos(a) * len, y + Math.sin(a) * len);
        g.fillStyle(this.tint(F.ink), 0.95);
        g.fillCircle(x + Math.cos(a) * len, y + Math.sin(a) * len, 8 * (1 - t * 0.4));
      }
      g.lineStyle(3, this.tint(F.eye), 0.7 * (1 - t));
      g.strokeCircle(x, y, r * out);
    });
  }

  /** A pincer wound opening. */
  stabHit(x: number, y: number, ang: number): void {
    this.flashIn(x, y, 12, F.white, F.blood, AIR + 0.2);
    const drops = Array.from({ length: 12 }, () => ({ a: ang + (Math.random() - 0.5) * 1.1, v: 40 + Math.random() * 90, r: 1.5 + Math.random() * 2 }));
    this.anim(AIR, 420, (g, t) => {
      const e = easeOut(t);
      for (const d of drops) {
        droplet(g, x + Math.cos(d.a) * d.v * e, y + Math.sin(d.a) * d.v * e + 40 * t * t, d.a, d.r, 6 * (1 - t) + 2, this.tint(F.blood), 1 - t * t);
      }
    });
  }

  /** A ghost tears itself out of a wound and finds its feet. */
  shadeRise(x: number, y: number, r: number): void {
    this.anim(AIR, 500, (g, t) => {
      shadowBlob(g, x, y - (1 - t) * 10, r * (0.4 + 0.6 * easeOut(t)), r * (0.4 + 0.6 * easeOut(t)), 3, t, 0.2, this.tint(F.ink), 0.8 * (1 - t));
    });
  }

  /** The fear spent: a heart cracks and its pieces drop. */
  fearCrack(x: number, y: number, amount: number): void {
    const m = clamp01(amount / 40);
    this.anim(AIR, 520, (g, t) => {
      const e = easeOut(t);
      drawHeart(g, this.tint, x - 5 * e, y - 6 + 18 * t * t, 5 + 4 * m, 0, 1 - t, 1);
      drawHeart(g, this.tint, x + 5 * e, y - 6 + 22 * t * t, 5 + 4 * m, 0, 1 - t, 1);
    });
  }

  /** A tooth goes in your mouth: a glint. */
  toothIn(x: number, y: number): void {
    this.anim(AIR, 360, (g, t) => {
      g.lineStyle(2 * (1 - t), this.tint(F.white), 1 - t);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + t;
        g.lineBetween(x + Math.cos(a) * 4, y + Math.sin(a) * 4, x + Math.cos(a) * (8 + 12 * t), y + Math.sin(a) * (8 + 12 * t));
      }
    });
  }
}
