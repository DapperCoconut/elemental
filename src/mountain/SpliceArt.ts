import { drawCritterBall, mixRgb } from '../elements/kits/ElementVisuals';
import { glow, line, poly } from '../boss/venom/VenomShapes';
import { PI, TAU, abs, clamp, cos, hash, hypot, max, min, quad, sin, v, type G, type Pt } from './Field';

/**
 * Splice, as he is on the mountain: an ink-black body cut in two and held together by nothing but the light in the cut, a
 * helm whose crest is a pair of open shears, a torn banner for a cloak, and a sword longer than he is.
 */
export const INK = 0x140e1c, SEAM = 0x5dff8a, PALE = 0xd8ffe4, ROSE = 0xff5f98, BLOOD = 0x8c0a24, STEEL = 0xe6ecf4;

export type Hold = 'idle' | 'sheathe' | 'dash' | 'swing' | 'raise' | 'cast' | 'roar' | 'kneel' | 'plunge' | 'down' | 'back' | 'guard';
export interface Look {
  x: number; y: number; /** Which way he faces. */ a: number; t: number; hold: Hold; /** 0 to 1 through the pose. */ k: number; size?: number; alpha?: number;
  /** How far the two halves have slid apart. */ part?: number; /** Flat in one colour: an after-image, or struck. */ flat?: number;
  /** 0 his eyes are shut, 1 they are wide open. */ eyes?: number; cloak?: number; /** Colour in the seam. */ seam?: number; /** The sword is not in his hand. */ bare?: boolean; /** Draw no shadow: he is in the air. */ air?: boolean;
}

/** The long sword from its grip: guard at (x, y), point along `a`. */
export function drawBlade(g: G, x: number, y: number, a: number, len: number, o: { w?: number; alpha?: number; flat?: number; edge?: number; glow?: number } = {}): void {
  const w = o.w ?? 5, al = o.alpha ?? 1, c = (n: number): number => o.flat ?? n;
  if (o.glow) { g.fillStyle(o.edge ?? SEAM, 0.24 * o.glow * al); g.fillPoints(quad(x, y, a, len, w * 5), true); }
  poly(g, x, y, a, [[-len * 0.22, -2.2], [0, -2.6], [0, 2.6], [-len * 0.22, 2.2]], c(0x2a1020), al);
  if (o.flat === undefined) for (let i = 0; i < 4; i++) { const u = -len * 0.03 - i * len * 0.05; poly(g, x, y, a, [[u, -2], [u - 3, 0], [u, 2], [u + 3, 0]], ROSE, al); }
  poly(g, x, y, a, [[-2, -w * 1.7], [3, -w * 1.7], [3, w * 1.7], [-2, w * 1.7]], c(0xd9a441), al);
  // Single-edged and very slightly curved.
  const back: [number, number][] = [], edge: [number, number][] = [], n = 7; for (let i = 0; i <= n; i++) { const u = i / n, b = -(u ** 2) * len * 0.045; back.push([u * len * 0.97, b - w * 0.55]); edge.unshift([u * len * 0.95, b + w * 0.6 * (1 - u * 0.25)]); }
  poly(g, x, y, a, [...back, [len * 1.03, -len * 0.055], ...edge], c(0x3a4254), al); if (o.flat !== undefined) return;
  poly(g, x, y, a, [...back.map(([p, q]) => [p, q + w * 0.45] as [number, number]), [len * 1.03, -len * 0.055], ...edge], STEEL, al); const ca = cos(a), sa = sin(a);
  line(g, edge.map(([p, q]) => [x + p * ca - q * sa, y + p * sa + q * ca] as const), 1.4, o.edge ?? SEAM, al);
}

/** A sword on its own, flying or waiting, centred at (x, y). */
export function drawSword(g: G, x: number, y: number, a: number, len: number, alpha = 1, hot = 0, flat?: number): void { const gx = x - cos(a) * len * 0.34, gy = y - sin(a) * len * 0.34; drawBlade(g, gx, gy, a, len * 0.84, { w: max(4, len * 0.07), alpha, glow: hot, edge: hot ? 0xff3a6a : ROSE, flat }); }

/** Half of him, from one side of the cut: the points of a circle on that side. */
function half(x: number, y: number, r: number, cut: number, s: 1 | -1): ReturnType<typeof v>[] { const out = []; for (let i = 0; i <= 18; i++) { const a = cut + (s > 0 ? 0 : PI) + (i / 18) * PI; out.push(v(x + cos(a) * r, y + sin(a) * r)); } return out; }

export function drawSplice(g: G, o: Look): void {
  const { t, k, hold } = o, S = o.size ?? 1, al = o.alpha ?? 1, r = 30 * S, seam = o.seam ?? SEAM, one = o.flat, c = (n: number): number => one ?? n, dir = cos(o.a) >= 0 ? 1 : -1;
  const lying = hold === 'down', kneel = hold === 'kneel' || hold === 'plunge', bob = lying || kneel ? 0 : sin(t * 2.3) * 3.5 * S, x = o.x, y = o.y + bob + (kneel ? 9 * S : 0) + (lying ? 14 * S : 0);
  const cut = -0.62 + (lying ? 0.5 * dir : 0), part = (o.part ?? 0) * S + 1.6 * S, px = -sin(cut), py = cos(cut), face = hold !== 'back';
  if (!o.air && one === undefined) { g.fillStyle(0x1a0414, 0.32 * al); g.fillEllipse(o.x, o.y + 37 * S, 74 * S, 20 * S); }
  // The cloak: two torn strips of banner, streaming away from where he is going.
  const wind = o.cloak ?? 1, back = hold === 'dash' ? o.a + PI : PI / 2 + dir * (0.55 + 0.12 * sin(t * 1.7)) * (kneel || lying ? 0.35 : 1);
  for (const [off, col, len, ph] of [[-11, 0x3a1030, 74, 0], [9, 0x5c1744, 62, 1.3], [0, c(INK), 50, 2.2]] as const) {
    const L = len * S * (0.8 + wind * 0.3) * (hold === 'dash' ? 1.5 : 1), n = 7, up: [number, number][] = [], dn: [number, number][] = []; const bx = x + cos(back + PI / 2) * off * S - cos(back) * -8 * S, by = y + sin(back + PI / 2) * off * S + 6 * S;
    for (let i = 0; i <= n; i++) { const u = i / n, s = sin(t * 5.2 * (0.6 + wind * 0.5) - i * 0.85 + ph) * 10 * u * S, w = (11 - u * 3.4) * S; up.push([u * L, s - w]); dn.unshift([u * L - (i === n ? 0 : 0), s + w]); }
    const tip = up[n]; poly(g, bx, by, back, [...up, [tip[0] - 9 * S, tip[1] + 6 * S], [tip[0] + 9 * S, tip[1] + 10 * S], [tip[0] - 7 * S, tip[1] + 15 * S], ...dn], c(col), al * (one === undefined ? 0.97 : 0.8)); if (one === undefined) line(g, up.map(([u, q]) => [bx + cos(back) * u - sin(back) * q, by + sin(back) * u + cos(back) * q] as const), 1.5 * S, ROSE, al * 0.75);
  }
  // Where the hands and the sword are in each pose.
  const A = o.a, at = (ang: number, d: number): Pt => ({ x: x + cos(ang) * d * S, y: y + sin(ang) * d * S }); let h1 = at(A + 0.5, 37), h2 = at(A - 0.9, 34), sa = A + 0.5, len = 104 * S, grip = h1;
  switch (hold) {
    case 'back': h1 = at(0.35, 36); h2 = at(PI - 0.35, 36); grip = h1; sa = PI / 2 + 0.35; break;
    case 'sheathe': case 'guard': h1 = at(A + PI * 0.72, 30); h2 = at(A + 0.5, 30); grip = h1; sa = A + PI * (hold === 'guard' ? 0.5 : 0.92) + sin(t * 46) * 0.02 * k; break;
    case 'dash': h1 = at(A + 0.1, 46); h2 = at(A + PI * 0.8, 30); grip = h1; sa = A - 0.06; break;
    case 'swing': { const e = 1 - (1 - k) ** 4; sa = A - 2.2 + e * 4.1; h1 = at(sa - 0.1, 44); h2 = at(sa - 0.5, 36); grip = h1; break; }
    case 'raise': case 'cast': h1 = at(-PI / 2 + dir * 0.25, 48); h2 = at(hold === 'cast' ? A : -PI / 2 - dir * 0.2, hold === 'cast' ? 44 : 46); grip = h1; sa = -PI / 2 + dir * 0.06 + sin(t * 30) * 0.015; len *= 1.05; break;
    case 'roar': h1 = at(0.25 + sin(t * 40) * 0.04, 52); h2 = at(PI - 0.25 + sin(t * 37) * 0.04, 52); grip = h1; sa = -0.5; break;
    case 'kneel': h1 = at(PI / 2 - dir * 0.9, 36); h2 = at(PI / 2 + dir * 0.8, 34); grip = { x: x + dir * 46 * S, y: y - 30 * S }; h1 = { ...grip }; sa = PI / 2; break;
    case 'plunge': { const d = 70 - 62 * k; grip = { x: x + dir * d * 1.25 * S, y: y + 10 * S }; h1 = { x: grip.x + dir * 3 * S, y: grip.y - 6 * S }; h2 = { x: grip.x + dir * 5 * S, y: grip.y + 7 * S }; sa = dir > 0 ? PI : 0; len = 84 * S; break; }
    case 'down': h1 = at(PI * 0.1, 40); h2 = at(PI * 0.86, 38); break;
  }
  const blade = (): void => { if (!o.bare && hold !== 'down') drawBlade(g, grip.x, grip.y, sa, len, { w: 5.4 * S, alpha: al, flat: one, edge: seam, glow: hold === 'sheathe' || hold === 'raise' ? k : hold === 'swing' ? 1 - k : 0 }); };
  if (hold === 'back' || hold === 'sheathe') blade();
  // The body: two halves of an orb, and the light between.
  if (one === undefined) { glow(g, x, y, r * 1.5, seam, 0.16 * al); g.fillStyle(seam, al); g.fillPoints(quad(x - cos(cut) * r * 0.97, y - sin(cut) * r * 0.97, cut, r * 1.94, part * 2 + 2 * S), true); g.fillStyle(0xffffff, al * 0.9); g.fillPoints(quad(x - cos(cut) * r * 0.9, y - sin(cut) * r * 0.9, cut, r * 1.8, part * 0.9), true); }
  for (const s of [1, -1] as const) {
    const bx = x + px * part * s + cos(cut) * part * 0.7 * s, by = y + py * part * s + sin(cut) * part * 0.7 * s;
    g.fillStyle(c(0x08050c), al); g.fillPoints(half(bx, by, r + 1.6 * S, cut, s), true); g.fillStyle(c(s > 0 ? 0x1c1428 : 0x241a34), al); g.fillPoints(half(bx, by, r - 1 * S, cut, s), true); if (one !== undefined) continue;
    g.fillStyle(s > 0 ? 0x2a1d3a : 0x3c2c54, al); g.fillPoints(half(bx - 3 * S, by - 3 * S, r * 0.74, cut, s), true); g.lineStyle(2 * S, s > 0 ? ROSE : 0x9a86c8, al * 0.7); g.beginPath(); const q = s > 0 ? [0.25, 1.25] : [PI + 0.25, PI + 1.35]; g.arc(bx, by, r - 1.5 * S, q[0], q[1]); g.strokePath();
  }
  // The face: long eyes that narrow, set where he is looking.
  if (face && one === undefined) {
    const e = o.eyes ?? 1, fx = cos(A) * 8 * S, fy = sin(A) * 6 * S - 1 * S;
    for (const s of [-1, 1]) { const ex = x + fx + s * 10.5 * S, ey = y + fy, w = 7.4 * S, h = max(0.9 * S, 8.8 * S * e); if (e < 0.12) { g.lineStyle(2 * S, PALE, al); g.lineBetween(ex - w * 0.8, ey, ex + w * 0.8, ey + S); continue; } g.fillStyle(0xffffff, al); g.fillEllipse(ex, ey, w * 2, h * 2); g.fillStyle(seam, al); g.fillEllipse(ex + cos(A) * 2.8 * S, ey + sin(A) * 2.2 * S, w * 1.05, h * 1.5); g.fillStyle(0x06140c, al); g.fillEllipse(ex + cos(A) * 3.3 * S, ey + sin(A) * 2.6 * S, w * 0.5, h * 1.2); poly(g, ex, ey - h * 0.72, 0, [[-w * 1.3, -h * 0.9], [w * 1.3, -h * 0.9], [w * 1.25, s * -h * 0.28 * e], [-w * 1.25, s * h * 0.28 * e]], 0x241a34, al); }
  }
  // The helm: a brow, and the shears standing open on it.
  const hx = x + cos(cut) * -part * 0.5, hy = y - r * 0.76, tip = lying ? 0.9 * dir : sin(t * 1.3) * 0.02; poly(g, hx, hy, tip, [[-25 * S, 9 * S], [-22 * S, -4 * S], [-10 * S, -12 * S], [10 * S, -12 * S], [22 * S, -4 * S], [25 * S, 9 * S], [12 * S, 3 * S], [0, 6 * S], [-12 * S, 3 * S]], c(0x0c0812), al); if (one === undefined) { line(g, [[hx - 22 * S, hy + 4 * S], [hx - 10 * S, hy - 2 * S], [hx, hy + 1 * S], [hx + 10 * S, hy - 2 * S], [hx + 22 * S, hy + 4 * S]], 2 * S, 0xd9a441, al); }
  const open = 0.44 + (hold === 'roar' ? 0.34 : 0) + sin(t * 1.9) * 0.03; for (const s of [-1, 1]) { const ba = -PI / 2 + tip + s * open; poly(g, hx, hy - 7 * S, ba, [[-3 * S, -4 * S], [18 * S, -5.5 * S], [45 * S, s * 3 * S], [18 * S, 4.5 * S], [-3 * S, 4 * S]], c(0x3a4254), al); if (one === undefined) poly(g, hx, hy - 7 * S, ba, [[2 * S, s * -3.4 * S], [18 * S, s * -4.6 * S], [44 * S, s * 3 * S], [18 * S, 0]], STEEL, al); } g.fillStyle(c(0xd9a441), al); g.fillCircle(hx, hy - 7 * S, 4.4 * S); if (one === undefined) { g.fillStyle(seam, al); g.fillCircle(hx, hy - 7 * S, 2 * S); }
  if (hold !== 'back' && hold !== 'sheathe') blade();
  for (const h of [h2, h1]) { if (one !== undefined) { g.fillStyle(one, al); g.fillCircle(h.x, h.y, 8.4 * S); } else drawCritterBall(g, h.x, h.y, 8.6 * S, 0x2c2040, al); }
}

/** The arc a swing leaves in the air: `k` 0 to 1. */
export function drawArc(g: G, x: number, y: number, a: number, r: number, k: number, c0 = ROSE, sweep = 2): void {
  const u = 1 - k, n = 16, e = min(1, k * 3.2); for (const [c, in0, al] of [[INK, 0.5, 0.9], [c0, 0.62, 1], [0xffffff, 0.8, 1]] as const) { const out: ReturnType<typeof v>[] = [], inn: ReturnType<typeof v>[] = []; for (let i = 0; i <= n; i++) { const q = a - sweep / 2 + sweep * e * (i / n), w = sin((i / n) * PI) ** 0.7; out.push(v(x + cos(q) * r, y + sin(q) * r)); inn.unshift(v(x + cos(q) * r * (1 - (1 - in0) * w * u), y + sin(q) * r * (1 - (1 - in0) * w * u))); } g.fillStyle(c, al * u); g.fillPoints([...out, ...inn], true); }
}
/** A cut hanging in the air from one point to another. */
export function drawSlit(g: G, x0: number, y0: number, x1: number, y1: number, k: number, w = 26, c0 = ROSE): void { const a = Math.atan2(y1 - y0, x1 - x0), L = hypot(x1 - x0, y1 - y0), u = (1 - k) ** 1.5; for (const [c, q] of [[INK, 1.5], [c0, 1], [0xffffff, 0.45]] as const) poly(g, x0, y0, a, [[0, 0], [L * 0.5, -w * 0.5 * u * q], [L, 0], [L * 0.5, w * 0.5 * u * q]], c, min(1, u * 2)); }

/** One grave: a cut stone with a broken sword in it, and a ribbon in the colour of whoever lies there. `lit` is the energy coming up. */
export function drawGrave(g: G, x: number, y: number, seed: number, color: number, t: number, o: { rise?: number; lit?: number; gone?: number; dark?: boolean } = {}): void {
  const u = o.rise ?? 1, lit = o.lit ?? 0, H = 46 * u, lean = (hash(seed) - 0.5) * 0.3; g.fillStyle(0x3a0c28, 0.3); g.fillEllipse(x + 3, y + 3, 56, 18); g.fillStyle(o.dark ? 0x3c1630 : 0xc06a8c, 1); g.fillEllipse(x, y, 48, 15); g.fillStyle(o.dark ? 0x5a2246 : 0xf0a6c0, 1); g.fillEllipse(x - 2, y - 2, 38, 10);
  if (o.gone) { for (let i = 0; i < 5; i++) { const a = hash(seed + i) * TAU; poly(g, x + cos(a) * (10 + i * 5), y + sin(a) * 6 - 2, a, [[-6, -4], [5, -5], [7, 3], [-4, 5]], i % 2 ? 0x6a6478 : 0x8c8698); } return; }
  const a = -PI / 2 + lean * 0.5; poly(g, x - 7, y, a, [[0, -12], [H * 0.86, -12], [H, -6], [H, 7], [H * 0.84, 12], [0, 12]], 0x3c3848); poly(g, x - 8, y, a, [[2, -9], [H * 0.84, -9], [H * 0.95, -5], [H * 0.95, 4], [2, 6]], 0x8c8698); poly(g, x - 8, y, a, [[2, -9], [H * 0.84, -9], [H * 0.95, -5], [2, -3]], 0xb8b2c4);
  if (u > 0.9) { g.lineStyle(2, 0x3c3848, 0.9); g.lineBetween(x - 13, y - H * 0.3, x - 2, y - H * 0.62); g.lineBetween(x - 11, y - H * 0.66, x - 3, y - H * 0.32); }
  const ba = -PI / 2 + 0.34 + lean, bx = x + 13, by = y + 1, L = 42 * u; poly(g, bx, by, ba, [[0, -3], [L * 0.52, -3], [L * 0.52, 3], [0, 3]], 0xc6ccd8); poly(g, bx, by, ba, [[L * 0.52, -8], [L * 0.6, -8], [L * 0.6, 8], [L * 0.52, 8]], 0xd9a441); poly(g, bx, by, ba, [[L * 0.6, -2.4], [L, -2.4], [L, 2.4], [L * 0.6, 2.4]], 0x2a1020);
  const rx = bx + cos(ba) * L * 0.72, ry = by + sin(ba) * L * 0.72; for (const s of [0, 1]) { const pts: [number, number][] = []; for (let i = 0; i <= 5; i++) pts.push([rx + i * 5.4, ry + i * 1.4 + sin(t * 4 + i * 0.9 + seed + s) * 2.4 * (i / 5) + s * 4]); line(g, pts, 4.2, mixRgb(color, 0x000000, 0.25 * s), 1); }
  if (lit > 0) { glow(g, x, y - 18, 52 * lit, color, 0.7 * lit); for (let i = 0; i < 7; i++) { const q = (t * 1.6 + i / 7) % 1, s = sin(t * 6 + i * 2) * 13; g.fillStyle(i % 2 ? 0xffffff : color, lit * (1 - q)); g.fillEllipse(x + s * (1 - q * 0.4), y - q * 74, 7 * (1 - q), 18 * (1 - q * 0.5)); } }
}

/** A shield of cut air: two halves of a shell that never quite meet, and the pieces of it. */
export function drawShield(g: G, x: number, y: number, t: number, r = 62, crack = 0, color = SEAM): void {
  g.fillStyle(color, 0.13); g.fillCircle(x, y, r); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + t * 0.9, q = crack * 9 * hash(i + 3), pts = [0, 0.34, 0.68, 0.98].map((d) => v(x + cos(a + d) * (r + q), y + sin(a + d) * (r + q))), inn = [0.98, 0.68, 0.34, 0].map((d) => v(x + cos(a + d) * (r - 9 + q), y + sin(a + d) * (r - 9 + q))); g.fillStyle(color, 0.75); g.fillPoints([...pts, ...inn], true); g.lineStyle(2, 0xffffff, 0.95); g.strokePoints(pts); }
  const b = t * 1.9; g.lineStyle(3, 0xffffff, 0.35 + 0.25 * abs(sin(t * 3))); g.beginPath(); g.arc(x, y, r - 17, b, b + 1.2); g.strokePath(); g.beginPath(); g.arc(x, y, r - 17, b + PI, b + PI + 1.2); g.strokePath();
}

/** Petals in the wind over the whole picture. `way` is how they move; 0 pace hangs them where they are. */
export class Petals {
  private p: { x: number; y: number; z: number; s: number }[]; t = 0;
  constructor(n: number, private w = 960, private h = 640, private cols: readonly number[] = [0xffe2ec, 0xffb9d0, 0xf58fb2, 0xffffff]) { this.p = Array.from({ length: n }, (_, i) => ({ x: hash(i * 3.3) * w, y: hash(i * 7.7) * h, z: 0.45 + hash(i * 1.9) * 0.9, s: i })); }
  step(dt: number, vx = -34, vy = 42): void { this.t += dt; for (const q of this.p) { q.x += (vx + sin(this.t * 1.4 + q.s) * 24 * (dt ? 1 : 0)) * q.z * dt; q.y += vy * q.z * dt; const W = this.w + 40, H = this.h + 40; q.x = ((q.x + 20) % W + W) % W - 20; q.y = ((q.y + 20) % H + H) % H - 20; } }
  draw(g: G, alpha = 1, ox = 0): void { for (const q of this.p) { const a = this.t * (1.3 + (q.s % 5) * 0.3) + q.s, f = clamp(abs(cos(a)), 0.25, 1), r = 4.6 * q.z; g.fillStyle(this.cols[q.s % this.cols.length], alpha); poly(g, q.x - ox, q.y, a * 0.6 + q.s, [[-r, 0], [-r * 0.1, -r * 0.8 * f], [r, -r * 0.25 * f], [r * 0.7, 0], [r, r * 0.25 * f], [-r * 0.1, r * 0.8 * f]], this.cols[q.s % this.cols.length], alpha); } }
}
