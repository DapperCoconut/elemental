import { MOSAIC } from '../../elements/kits/GlassVisuals';
import { darken, lighten, mix } from '../../ui';
import { GOLD, LEAD, PALE, cracks, drawTiles, edge, hash, mosaic, poly, pool, splinter, type G, type Pt, type Tile } from './GlassTiles';

/**
 * Glass themselves: a figure of stained glass three fighters tall with a sword as long as they are high. Built like a puppet out
 * of plates (torso, pauldrons, limbs, tabard, head), each a mosaic cut once. Measured from between the feet, `x` toward
 * whoever they face, so the same drawing does both sides, the reflection, and the wreck (`shards`).
 */

export type PoseName = 'idle' | 'back' | 'sweep' | 'raise' | 'down' | 'point' | 'spread' | 'stun' | 'reel' | 'form';
interface Pose { hand: Pt; blade: number; off: Pt; kneel: number; lean: number }
const POSES: Record<PoseName, Pose> = {
  idle: { hand: [92, -142], blade: -1.28, off: [-62, -148], kneel: 0, lean: 0 },
  back: { hand: [-84, -132], blade: 2.86, off: [64, -196], kneel: 0.16, lean: -10 },
  sweep: { hand: [86, -64], blade: 0.26, off: [-76, -170], kneel: 0.3, lean: 22 },
  raise: { hand: [14, -376], blade: -1.62, off: [-20, -358], kneel: 0, lean: -8 },
  down: { hand: [92, -92], blade: 0.42, off: [70, -110], kneel: 0.3, lean: 24 },
  point: { hand: [-66, -132], blade: 2.15, off: [122, -236], kneel: 0.05, lean: 8 },
  spread: { hand: [-112, -262], blade: -2.35, off: [116, -276], kneel: 0, lean: -4 },
  stun: { hand: [84, -20], blade: 0.03, off: [-58, -30], kneel: 1, lean: 16 },
  reel: { hand: [-60, -210], blade: -2.6, off: [-86, -220], kneel: 0.25, lean: -26 },
  form: { hand: [20, -150], blade: 1.54, off: [-20, -150], kneel: 0.1, lean: 0 },
};

export interface KnightLook {
  x: number; floor: number; /** 1 faces right. */ dir: 1 | -1; t: number;
  /** 0–1 of them gone, and how far the light has gone out of the rest. */
  broken: number;
  /** 1 as something bounces off them, fading. */
  sheen: number; flash: number;
  stunned: boolean; lookX: number; lookY: number;
  /** 0–1: how much has come together yet. */
  formed: number;
  /** A reflection only. */
  ghost?: number;
}
export interface Anchors { head: Pt; chest: Pt; hips: Pt; tip: Pt; off: Pt; top: number }
export interface Shard { pts: Pt[]; x: number; y: number; c: number }

const HEAD_R = 43;
const round = (r: number, n = 20): Pt[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);
const limb = (len: number, w0: number, w1: number): Pt[] => [[0, -w0], [len * 0.35, -w0 * 1.12], [len, -w1], [len + 3, 0], [len, w1], [len * 0.35, w0 * 1.12], [0, w0]];
const WARM = [0xe8504a, 0xf2b33d, 0xf07ab8, 0xffd98a], COOL = [0x4fb3e8, 0x48d6c8, 0x7f9df0, 0x3f86c8], NIGHT = [0x3b4fa8, 0x5a4ab0, 0x7a55c8, 0x2f6fae, 0x4a3a8a], ROBE = [0xa86fe0, 0xe8504a, 0xf07ab8, 0xc04a7a, 0xf2b33d], STEEL = [0xdffaff, 0xa8dcf0, 0xbfe9e6, 0xc8c0ff, 0xffffff];

type Plate = 'torso' | 'heart' | 'skirt' | 'head' | 'pad' | 'arm' | 'fore' | 'thigh' | 'shin' | 'sword';
/** Every plate, cut the first time they are drawn. */
let cut: Record<Plate, Tile[]> | null = null;
const OUT: Record<Plate, Pt[]> = {
  torso: [[-54, -40], [-22, -54], [22, -54], [54, -40], [47, 14], [27, 54], [-27, 54], [-47, 14]],
  heart: round(21, 16), head: round(HEAD_R, 24),
  skirt: [[-34, -8], [34, -8], [50, 46], [44, 74], [22, 62], [0, 92], [-22, 62], [-44, 74], [-50, 46]],
  pad: [[-34, 12], [-32, -12], [-16, -29], [6, -32], [27, -20], [36, 4], [30, 16], [0, 8]],
  arm: limb(66, 14, 11), fore: limb(64, 15, 9), thigh: limb(70, 19, 14), shin: limb(72, 17, 11),
  sword: [[14, -11], [32, -15], [150, -13], [196, 0], [150, 13], [32, 15], [14, 11]],
};
const plates = (): NonNullable<typeof cut> => (cut ??= {
  torso: mosaic(OUT.torso, 26, 5, NIGHT), heart: mosaic(OUT.heart, 9, 8, WARM), skirt: mosaic(OUT.skirt, 20, 11, ROBE), head: mosaic(OUT.head, 21, 14, [0x4fb3e8, 0x48d6c8, 0xa86fe0, 0xf07ab8, 0xf2b33d]),
  pad: mosaic(OUT.pad, 10, 17, [0xf2b33d, 0xffd98a, 0xe89a3a, 0xe8504a]), arm: mosaic(OUT.arm, 7, 20, NIGHT), fore: mosaic(OUT.fore, 7, 23, COOL), thigh: mosaic(OUT.thigh, 8, 26, NIGHT), shin: mosaic(OUT.shin, 8, 29, COOL), sword: mosaic(OUT.sword, 15, 32, STEEL),
});

export class GlassKnight {
  private p: Pose = { ...POSES.form, hand: [...POSES.form.hand], off: [...POSES.form.off] };
  private to: PoseName = 'form';
  private rate = 6;

  /** `rate`: how quickly, in tenths of the way there a second and up. */
  pose(name: PoseName, rate = 7): void { this.to = name; this.rate = rate; }
  get posed(): PoseName { return this.to; }

  update(dt: number): void {
    const q = POSES[this.to], p = this.p, k = 1 - Math.exp(-this.rate * dt), turn = Math.atan2(Math.sin(q.blade - p.blade), Math.cos(q.blade - p.blade));
    p.hand = [p.hand[0] + (q.hand[0] - p.hand[0]) * k, p.hand[1] + (q.hand[1] - p.hand[1]) * k]; p.off = [p.off[0] + (q.off[0] - p.off[0]) * k, p.off[1] + (q.off[1] - p.off[1]) * k];
    p.kneel += (q.kneel - p.kneel) * k; p.lean += (q.lean - p.lean) * k; p.blade += turn * k;
  }

  private bones(o: KnightLook): { hips: Pt; chest: Pt; head: Pt; hand: Pt; off: Pt } {
    const p = this.p, breath = o.stunned ? Math.sin(o.t * 3.1) * 2.5 : Math.sin(o.t * 1.7) * 2.5, hy = -132 + p.kneel * 72, cy = -212 + p.kneel * 74 + breath;
    return { hips: [p.lean * 0.2, hy], chest: [p.lean * 0.7, cy], head: [p.lean * 1.25 + 4, cy - 88 + p.kneel * 6 + breath * 0.4], hand: [p.hand[0], p.hand[1] + breath * 0.6], off: [p.off[0], p.off[1] + breath] };
  }

  anchors(o: KnightLook): Anchors {
    const b = this.bones(o), s = (q: Pt): Pt => [o.x + q[0] * o.dir, o.floor + q[1]], a = this.p.blade;
    return { head: s(b.head), chest: s(b.chest), hips: s(b.hips), tip: s([b.hand[0] + Math.cos(a) * 196, b.hand[1] + Math.sin(a) * 196]), off: s(b.off), top: o.floor + b.head[1] - HEAD_R };
  }

  /** All of them, in pieces, where they stand. */
  shards(o: KnightLook): Shard[] { const out: Shard[] = []; this.draw(null, o, out); return out; }

  draw(g: G | null, o: KnightLook, sink?: Shard[]): void {
    const P = plates(), b = this.bones(o), { t } = o, A = o.ghost ?? 1, lean = this.p.lean * 0.006;
    const S = (x: number, y: number): Pt => [o.x + x * o.dir, o.floor + y];
    const sweep = o.sheen > 0 ? 260 - o.sheen * 700 : ((t * 210) % 1300) - 900;
    /** One plate: at `x`, `y`, turned by `r`. The pieces of a body still forming fly in from about it. */
    const plate = (name: Plate, x: number, y: number, r: number, k = 1, seed = 0): void => {
      const tiles = P[name];
      const c = Math.cos(r), s = Math.sin(r), f = 1 - o.formed, fx = (hash(seed + 3) - 0.5) * 520 * f * f, fy = -hash(seed + 7) * 300 * f * f, at = (u: number, v: number): Pt => S(x + fx + (u * c - v * s) * k, y + fy + (u * s + v * c) * k);
      if (sink) { for (const q of tiles) sink.push({ pts: q.pts.map(([u, v]) => { const m = at(q.x, q.y), n = at(u, v); return [n[0] - m[0], n[1] - m[1]]; }), x: at(q.x, q.y)[0], y: at(q.x, q.y)[1], c: q.c }); return; }
      if (g) drawTiles(g, tiles, at, { t: t + seed, alpha: A * Math.min(1, o.formed * 1.6), broken: o.broken, flash: Math.max(o.flash * 0.7, o.sheen * 0.32), gleam: sweep - x * 0.6 - y, wash: o.ghost ? 0xcfe8ff : o.stunned ? 0x2a3050 : undefined, washed: o.ghost ? 0.55 : 0.22 });
      // A heavy lead round the whole of it, and a lit edge inside that: what keeps one plate apart from the next.
      if (g && o.formed > 0.6) { const rim = OUT[name].map(([u, v]) => at(u, v)); g.lineStyle(4.6, LEAD, A); edge(g, rim); g.lineStyle(1.3, o.stunned ? 0xffd08a : 0xcfefff, (0.55 + o.sheen * 0.45) * A); edge(g, OUT[name].map(([u, v]) => at(u * 0.95, v * 0.93))); }
    };
    const bone = (tiles: Plate, a: Pt, c: Pt, len: number, seed: number): void => plate(tiles, a[0], a[1], Math.atan2(c[1] - a[1], c[0] - a[0]), Math.hypot(c[0] - a[0], c[1] - a[1]) / len, seed);
    /** Where the joint between two bones goes, bent to one side. */
    const joint = (a: Pt, c: Pt, l0: number, l1: number, side: number): Pt => { const d = Math.max(1, Math.hypot(c[0] - a[0], c[1] - a[1])), k = Math.max(1, d / (l0 + l1 - 1)), p = l0 * k, q = l1 * k, u = (p * p - q * q + d * d) / (2 * d), h = Math.sqrt(Math.max(0, p * p - u * u)) * side, nx = (c[0] - a[0]) / d, ny = (c[1] - a[1]) / d; return [a[0] + nx * u - ny * h, a[1] + ny * u + nx * h]; };
    const dot = (p: Pt, r: number, c: number): void => { if (!g || o.formed < 0.9) return; const [x, y] = S(...p); g.fillStyle(LEAD, A); g.fillCircle(x, y, r + 2); g.fillStyle(c, A); g.fillCircle(x, y, r); g.fillStyle(0xffffff, 0.7 * A); g.fillCircle(x - r * 0.3, y - r * 0.35, r * 0.3); };

    const [cx, cy] = b.chest, [hx, hy] = b.hips, near: Pt = [cx + 40, cy - 36], far: Pt = [cx - 40, cy - 38], [px, py] = b.head;
    if (g && !sink) {
      const [fx, fy] = S(0, 4); pool(g, fx, fy, 118, 15, o.ghost ? 0xcfe8ff : 0x000000, 0.42 * A * o.formed);
      for (let i = 0; i < 5; i++) { g.fillStyle(MOSAIC[i], 0.13 * A * o.formed); g.fillEllipse(fx - 64 + i * 32, fy + 3, 46, 9); }
      // The halo, a wheel of its own behind the head.
      const [ax, ay] = S(px - 8, py - 4), H = 66; g.lineStyle(7, LEAD, 0.9 * A * o.formed); g.strokeCircle(ax, ay, H); g.lineStyle(3.4, GOLD, A * o.formed); g.strokeCircle(ax, ay, H);
      for (let i = 0; i < 12; i++) { if (hash(i + 60) < o.broken * 0.6) continue; const q = (i / 12) * Math.PI * 2 + (o.stunned ? 0 : t * 0.25); splinter(g, ax + Math.cos(q) * (H + 13), ay + Math.sin(q) * (H + 13), q, 25, MOSAIC[i % 7], A * o.formed); g.lineStyle(2, GOLD, 0.6 * A * o.formed); g.lineBetween(ax + Math.cos(q) * 46, ay + Math.sin(q) * 46, ax + Math.cos(q) * H, ay + Math.sin(q) * H); }
      // The cloak: long splinters on threads, never quite still.
      for (let i = 0; i < 9; i++) { if (hash(i + 30) < o.broken * 0.55) continue; const u = i / 8, sway = Math.sin(t * 1.5 + i * 0.8) * (5 + i), [sx, sy] = S(cx - 50 + u * 74, cy - 34), L = 96 + (i % 3) * 26 - this.p.kneel * 34, [ex, ey] = S(cx - 74 + u * 82 - sway, cy - 34 + L); g.lineStyle(1.4, LEAD, 0.7 * A); g.lineBetween(sx, sy, ex, ey); splinter(g, ex, ey + 14, Math.atan2(ey - sy, ex - sx), 74, darken(MOSAIC[(i * 3) % 7], 0.18), 0.92 * A * o.formed); }
    }
    // Behind: the far leg and the arm without the sword.
    const kn = this.p.kneel, ff: Pt = [-34 - kn * 26, 0], fn: Pt = [36 + kn * 16, 0], hf: Pt = [hx - 18, hy], hn: Pt = [hx + 18, hy];
    const kf = joint(hf, ff, 70, 72, -1), ka = joint(hn, fn, 70, 72, -1), ef = joint(far, b.off, 66, 64, b.off[0] > cx ? 1 : -1), en = joint(near, b.hand, 66, 64, 1);
    bone('thigh', hf, kf, 70, 1); bone('shin', kf, ff, 72, 2); dot(kf, 9, GOLD);
    bone('arm', far, ef, 66, 3); bone('fore', ef, b.off, 64, 4); dot(ef, 8, GOLD); plate('pad', far[0] - 6, far[1] - 2, -0.35, 0.92, 5); this.hand(g, S(...b.off), A * o.formed);
    bone('thigh', hn, ka, 70, 6); bone('shin', ka, fn, 72, 7); dot(ka, 10, GOLD);
    plate('skirt', hx, hy, lean + Math.sin(t * 1.3) * 0.02, 1, 8);
    if (g && !sink && o.formed > 0.9) {
      // The waist, and the belt over the join.
      const w: Pt[] = [S(cx - 25, cy + 46), S(cx + 25, cy + 46), S(hx + 34, hy + 4), S(hx - 34, hy + 4)]; g.fillStyle(LEAD, A); poly(g, w); g.fillStyle(0x3b4fa8, A); poly(g, [S(cx - 20, cy + 46), S(cx + 20, cy + 46), S(hx + 28, hy), S(hx - 28, hy)]);
    }
    plate('torso', cx, cy, lean, 1, 9);
    if (g && !sink && o.formed > 0.9) { const belt: Pt[] = [S(hx - 38, hy - 11), S(hx + 38, hy - 11), S(hx + 40, hy + 3), S(hx, hy + 10), S(hx - 40, hy + 3)]; g.fillStyle(GOLD, A); poly(g, belt); g.lineStyle(2.4, LEAD, A); edge(g, belt); const [ux, uy] = S(hx, hy - 2); g.fillStyle(LEAD, A); g.fillCircle(ux, uy, 9); g.fillStyle(0x48d6c8, A); g.fillCircle(ux, uy, 6.4); g.fillStyle(0xffffff, 0.8 * A); g.fillCircle(ux - 2, uy - 2.4, 1.8); }
    if (g && !sink && o.formed > 0.9) this.breast(g, P.heart, S, cx, cy, o, A);
    else if (sink) plate('heart', cx, cy, 0, 1, 10);
    // The head: an orb like every fighter's, with a face on it.
    plate('head', px, py, lean * 2, 1, 11);
    if (g && !sink && o.formed > 0.85) this.face(g, S(px, py), o, A);
    // In front: the sword and the arm that swings it.
    const a = this.p.blade;
    plate('sword', b.hand[0], b.hand[1], a, 1, 12);
    if (g && !sink && o.formed > 0.9) {
      const at = (u: number, v: number): Pt => S(b.hand[0] + Math.cos(a) * u - Math.sin(a) * v, b.hand[1] + Math.sin(a) * u + Math.cos(a) * v);
      g.lineStyle(2, 0xffffff, 0.95 * A); g.lineBetween(...at(32, -15), ...at(150, -13)); g.lineBetween(...at(150, -13), ...at(196, 0)); g.lineStyle(1.4, 0xffffff, 0.4 * A); g.lineBetween(...at(24, 0), ...at(188, 0));
      const bar: Pt[] = [at(8, -30), at(17, -27), at(15, 0), at(17, 27), at(8, 30), at(3, 0)]; g.fillStyle(LEAD, A); poly(g, bar.map(([x, y]) => [x, y + 1.5])); g.fillStyle(GOLD, A); poly(g, bar); g.lineStyle(1.6, LEAD, A); edge(g, bar);
      g.lineStyle(9, LEAD, A); g.lineBetween(...at(4, 0), ...at(-24, 0)); g.lineStyle(5, 0x8a5a28, A); g.lineBetween(...at(4, 0), ...at(-22, 0)); const [qx, qy] = at(-27, 0); g.fillStyle(LEAD, A); g.fillCircle(qx, qy, 8); g.fillStyle(0xe8504a, A); g.fillCircle(qx, qy, 5.5);
    }
    bone('arm', near, en, 66, 13); bone('fore', en, b.hand, 64, 14); dot(en, 9, GOLD); plate('pad', near[0] + 6, near[1] - 4, 0.28, 1.08, 15); this.hand(g, S(...b.hand), A * o.formed);
    // Cracks, more with every wound, and light coming out of them while they are down.
    if (g && !sink && !o.ghost && o.broken > 0.03) {
      const n = Math.ceil(o.broken * 9), spots: Pt[] = [[cx - 20, cy - 20], [px + 14, py - 12], [cx + 26, cy + 18], [hx - 10, hy + 28], [near[0] + 4, near[1]], [px - 20, py + 14], [cx - 6, cy + 40], [ka[0], ka[1] + 30], [far[0], far[1]]];
      for (let i = 0; i < Math.min(n, 9); i++) { const [x, y] = S(...spots[i]), r = 22 + o.broken * 26; if (o.stunned) { cracks(g, x, y, r, 5, i * 7, 5, 0xffb04a, 0.28 + Math.sin(t * 6 + i) * 0.1); cracks(g, x, y, r, 5, i * 7, 1.8, 0xfff0c0, 1); } else cracks(g, x, y, r, 5, i * 7, 1.6, 0xffffff, 0.85); }
    }
  }

  private hand(g: G | null, [x, y]: Pt, a: number): void {
    if (!g) return;
    g.fillStyle(LEAD, a); g.fillCircle(x, y, 18); g.fillStyle(0x5fa9a8, a); g.fillCircle(x, y, 16); g.fillStyle(0xbfe9e6, a); g.fillCircle(x - 1, y - 1.5, 13); g.fillStyle(0xeafffb, 0.8 * a); g.fillEllipse(x - 4, y - 6, 12, 7); g.fillStyle(0xffffff, a); g.fillCircle(x - 6, y - 7, 2.6);
  }

  /** The rose in the middle of them: their light. It gutters when they are down. */
  private breast(g: G, heart: Tile[], S: (x: number, y: number) => Pt, cx: number, cy: number, o: KnightLook, A: number): void {
    const [x, y] = S(cx, cy), beat = o.stunned ? 0.35 + Math.abs(Math.sin(o.t * 5)) * 0.65 : 0.6 + Math.sin(o.t * 2.4) * 0.2;
    pool(g, x, y, 46, 46, o.stunned ? 0xffb04a : 0xfff0c0, 0.36 * beat * A); g.fillStyle(LEAD, A); g.fillCircle(x, y, 27); g.fillStyle(GOLD, A); g.fillCircle(x, y, 25); g.fillStyle(LEAD, A); g.fillCircle(x, y, 22.5);
    drawTiles(g, heart, (u, v) => [x + (u * Math.cos(o.t * 0.4) - v * Math.sin(o.t * 0.4)), y + (u * Math.sin(o.t * 0.4) + v * Math.cos(o.t * 0.4))], { t: o.t * 3, alpha: A, flash: beat * 0.35 });
    for (let i = 0; i < 8; i++) { const q = (i / 8) * Math.PI * 2; g.fillStyle(LEAD, A); g.fillCircle(x + Math.cos(q) * 24, y + Math.sin(q) * 24, 2.4); }
  }

  private face(g: G, [x, y]: Pt, o: KnightLook, A: number): void {
    const d = o.dir, R = HEAD_R;
    g.lineStyle(3, LEAD, A); g.strokeCircle(x, y, R); g.lineStyle(1.4, PALE, 0.6 * A); g.strokeCircle(x, y, R - 2.5);
    // The band. Flat on top: something to land on.
    const band: Pt[] = [[-R - 1, -12], [-R * 0.86, -25], [-R * 0.5, -37], [0, -42], [R * 0.5, -37], [R * 0.86, -25], [R + 1, -12], [R * 0.8, -14], [R * 0.45, -26], [0, -30], [-R * 0.45, -26], [-R * 0.8, -14]].map(([u, v]) => [x + u, y + v] as Pt);
    g.fillStyle(GOLD, A); poly(g, band); g.lineStyle(2, LEAD, A); edge(g, band); g.fillStyle(lighten(GOLD, 0.45), 0.8 * A); g.fillEllipse(x - 12, y - 35, 22, 4);
    for (const [u, v, c] of [[0, -36, 0xe8504a], [-24, -28, 0x4fb3e8], [24, -28, 0x4fb3e8]] as const) { g.fillStyle(LEAD, A); g.fillCircle(x + u, y + v, 6); g.fillStyle(c, A); g.fillCircle(x + u, y + v, 4.4); g.fillStyle(0xffffff, 0.8 * A); g.fillCircle(x + u - 1.4, y + v - 1.6, 1.3); }
    for (const s of [-1, 1]) {
      const ex = x + d * 9 + s * 15, ey = y + 4;
      if (o.stunned) { g.fillStyle(0x10141c, 0.9 * A); g.fillCircle(ex, ey, 12); g.lineStyle(2.4, 0xfff0c0, A); g.beginPath(); for (let i = 0; i <= 26; i++) { const q = i * 0.5 + o.t * 7 * s, r = i * 0.37; if (i) g.lineTo(ex + Math.cos(q) * r, ey + Math.sin(q) * r); else g.moveTo(ex, ey); } g.strokePath(); continue; }
      const px = Math.max(-1, Math.min(1, (o.lookX - x) / 260)) * 4.6, py = Math.max(-1, Math.min(1, (o.lookY - y) / 220)) * 4.6;
      g.fillStyle(LEAD, A); g.fillCircle(ex, ey, 14.5); g.fillStyle(mix(0xf4ffff, 0xffd0a0, o.broken * 0.5), A); g.fillCircle(ex, ey, 12.5); g.fillStyle(0x1d3a72, A); g.fillCircle(ex + px, ey + py, 7.6); g.fillStyle(0x060a14, A); g.fillCircle(ex + px, ey + py, 4.4); g.fillStyle(0xffffff, A); g.fillCircle(ex + px - 2.6, ey + py - 2.8, 2.4);
      // Lids of dark glass, set lower the worse it has gone for them.
      const l = 6 - o.broken * 5; g.fillStyle(darken(0x4a5a9a, 0.2), A); poly(g, [[ex - 14.5, ey - 14.5], [ex + 14.5, ey - 14.5], [ex + 14.5, ey - (s * d > 0 ? 9 : 4) - l + 4], [ex - 14.5, ey - (s * d > 0 ? 4 : 9) - l + 4]]);
    }
    if (o.stunned) for (let i = 0; i < 5; i++) { const q = o.t * 3 + i * 1.257, z = Math.sin(q); splinter(g, x + Math.cos(q) * 62, y - 48 + z * 12, q * 2, 16 + z * 4, [GOLD, 0xf07ab8, 0x4fb3e8][i % 3], 0.65 + z * 0.35); }
  }
}
