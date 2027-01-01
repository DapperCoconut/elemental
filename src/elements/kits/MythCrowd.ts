import Phaser from 'phaser';
import { MYTH, MythColorFn, jitter, mix, star } from './MythVisuals';

/**
 * Myth's crowd in the ordinary, top-down view: the people first person shows (`fan` in MythViewShader),
 * in stands round the arena's edge. The people are painted once into a sheet and shown as images; only
 * the flames and the confetti are drawn every frame.
 */

/** How the crowd feels, and the spot it is watching. */
export interface CrowdMood { cheer: boolean; boo: boolean; frenzy: boolean; watch: { x: number; y: number } | null }
export interface CrowdLayout {
  /** The arena. The stands go just outside it. */
  x: number; y: number; right: number; bottom: number;
  /** Top and bottom rows only, one deep: the codex window. */
  strip?: boolean;
  /** Where the screen's own words sit over the top stands: a cloth is hung there for them. */
  signs?: number[];
  /** Paint the stands, the parapet and the torches, not just the people. */
  stands: boolean;
}

type Pose = 'sit' | 'upA' | 'upB' | 'boo';
const POSES: Pose[] = ['sit', 'upA', 'upB', 'boo'];
/** Egypt, Greece, a knight and the north. */
const PEOPLES = 4;
/** One cell of the sheet in fan units, the fan's feet in it, and pixels per unit. */
const CW = 34, CH = 42, FEET = 38, K = 3;
/** World px per fan unit. */
const SIZE = 0.76;

interface Seat { x: number; y: number; seed: number; people: number; back: boolean; dim: number; look: number; img: Phaser.GameObjects.Image }

export class MythCrowd {
  /** Everything it draws, for a caller that adopts or hides it. */
  readonly root: Phaser.GameObjects.Container;
  readonly seats: Seat[] = [];
  private live: Phaser.GameObjects.Graphics;
  private torches: { x: number; y: number }[] = [];
  private up = 0;
  private down = 0;
  private t = 0;

  constructor(private scene: Phaser.Scene, private tint: MythColorFn, private at: CrowdLayout, depth = 2) {
    this.root = scene.add.container(0, 0).setDepth(depth);
    const behind = scene.add.graphics(), front = scene.add.graphics();
    this.live = scene.add.graphics();
    if (at.stands) { this.paintStands(behind); this.paintParapet(front); for (const x of at.signs ?? []) this.paintCloth(front, x); }
    this.root.add(behind);
    this.fill(sheet(scene, tint));
    this.root.add([front, this.live]);
  }

  /** Whether it was built round this arena. A journey's rooms and a hub's floors change under a match. */
  fits(l: CrowdLayout): boolean {
    const a = this.at;
    return a.x === l.x && a.y === l.y && a.right === l.right && a.bottom === l.bottom && a.stands === l.stands;
  }

  destroy(): void { this.root.destroy(); }

  private fill(key: string): void {
    const { x, y, right, bottom, strip } = this.at;
    const rows: { x: number; y: number; back: boolean; dim: number; look: number }[] = [];
    const across = (yy: number, off: number, back: boolean, dim: number): void => {
      for (let xx = x + 8 + off; xx < right - 4; xx += 14.5) rows.push({ x: xx, y: yy, back, dim, look: 0 });
    };
    if (!strip) across(y - 14, 7, false, 0.5);
    across(y - 2, 0, false, 0.84);
    if (!strip) {
      // The sides look in across the sand. Rows go down the screen so the nearer overlaps the further.
      for (let yy = y + 14, i = 0; yy < bottom + 6; yy += 10, i++) {
        const outer = i % 2 === 1, d = outer ? 25 : 12.5, dim = outer ? 0.48 : 0.82;
        rows.push({ x: x - d, y: yy, back: false, dim, look: 1 }, { x: right + d, y: yy, back: false, dim, look: -1 });
      }
    }
    across(bottom + 21, 0, true, 0.8);
    if (!strip) across(bottom + 32, 7, true, 0.62);
    rows.forEach((r, i) => {
      if (jitter(41, i) < 0.06) return;
      const img = this.scene.add.image(0, 0, key).setOrigin(0.5, FEET / CH).setScale(SIZE / K);
      this.root.add(img);
      this.seats.push({ ...r, x: r.x + (jitter(1, i) - 0.5) * 3, y: r.y + (jitter(2, i) - 0.5) * 2, seed: i, people: Math.floor(jitter(17, i) * PEOPLES), img });
    });
  }

  update(delta: number, mood: CrowdMood): void {
    this.t += delta / 1000;
    const t = this.t, ease = Math.min(1, delta / 160);
    const cheer = mood.cheer || mood.frenzy, boo = mood.boo && !cheer;
    this.up += ((cheer ? 1 : 0) - this.up) * ease;
    this.down += ((boo ? 1 : 0) - this.down) * ease;
    const cx = (this.at.x + this.at.right) / 2, cy = (this.at.y + this.at.bottom) / 2;
    for (const s of this.seats) {
      const j = jitter(23, s.seed);
      // A wave runs round the ring; in a frenzy everyone jumps to their own beat.
      const beat = mood.frenzy ? t * 13 + j * 6.28 : t * 8 - Math.atan2(s.y - cy, s.x - cx) * 3 + j * 1.2;
      const wave = Math.max(0, Math.sin(beat));
      const hop = this.up * wave * (mood.frenzy ? 8 : 5) + 0.5 * Math.sin(t * 2 + j * 30);
      const sway = this.down * 1.3 * Math.sin(t * 9 + j * 20);
      let pose: Pose = 'sit';
      if (this.up > 0.4) pose = mood.frenzy || wave > 0.15 ? (Math.sin(t * 11 + j * 9) > 0 ? 'upA' : 'upB') : 'sit';
      else if (this.down > 0.4 && j > 0.35) pose = 'boo';
      s.img.setPosition(s.x + sway, s.y - hop).setFrame(`${s.people}-${pose}-${s.back ? 1 : 0}`);
      const look = s.look || (mood.watch ? Math.sign(mood.watch.x - s.x) : 1);
      s.img.setFlipX(look < 0);
      // Shadow over the back rows, torchlight when they are up, a red cast when they turn on you.
      const lit = Math.min(1, s.dim + this.up * 0.3), r = lit, gb = lit * (1 - this.down * 0.38);
      s.img.setTint(Phaser.Display.Color.GetColor(r * 255, gb * 255, gb * 255));
    }
    this.paintLive(mood);
  }

  private paintLive(mood: CrowdMood): void {
    const g = this.live, t = this.t, { x, y, right, bottom } = this.at;
    g.clear();
    this.torches.forEach((q, i) => {
      const f = 1 + 0.14 * Math.sin(t * 11 + i * 2.1) + 0.1 * Math.sin(t * 17 + i) + this.up * 0.35;
      const lean = Math.sin(t * 6 + i * 1.7) * 1.2;
      // Many faint rings, so the light has no edge.
      g.fillStyle(this.tint(0xff9a3c), 0.016);
      for (let r = 1; r <= 9; r++) g.fillCircle(q.x, q.y - 3, r * 4.2 * f);
      for (const [c, w, h] of [[0xff7a2c, 3.6, 11], [0xffb347, 2.5, 8], [MYTH.star, 1.3, 4.6]]) {
        g.fillStyle(this.tint(c), 0.95);
        g.fillCircle(q.x, q.y - 2, w * 0.9);
        g.fillTriangle(q.x - w * 0.85, q.y - 2.4, q.x + w * 0.85, q.y - 2.4, q.x + lean, q.y - 2 - h * f);
      }
    });
    if (this.up < 0.05) return;
    // Confetti and petals thrown over the parapet, tumbling as they fall in.
    const n = mood.frenzy ? 70 : 36, colors = [MYTH.gold, MYTH.star, MYTH.haze, MYTH.red, MYTH.shard];
    for (let i = 0; i < n; i++) {
      const k = (t * (0.45 + jitter(37, i) * 0.4) + jitter(29, i)) % 1, u = jitter(31, i), reach = 8 + jitter(43, i) * 44;
      const side = this.at.strip ? i % 2 : i % 4, drift = Math.sin(t * 3 + i) * 4, d = -14 + k * reach;
      const px = side < 2 ? x + u * (right - x) + drift : side === 2 ? x + d : right - d;
      const py = side === 0 ? y + d : side === 1 ? bottom - d : y + u * (bottom - y) + drift + k * 10;
      const a = this.up * Math.min(1, (1 - k) * 2.2), c = this.tint(colors[i % colors.length]);
      if (i % 5 === 0) { star(g, px, py, 2.8, c, a, { points: 4, rot: k * 6 }); continue; }
      const w = 2.6 * Math.abs(Math.cos(t * 7 + i)) + 0.5;
      g.fillStyle(c, a); g.fillRect(px - w / 2, py - 1.1, w, 2.2);
    }
  }

  /** Stone steps behind the people, darker the further back. */
  private paintStands(g: Phaser.GameObjects.Graphics): void {
    const { x, y, right, bottom, strip } = this.at, w = right - x, h = bottom - y, T = this.tint;
    const dusk = T(MYTH.dusk), iris = T(MYTH.iris);
    const ring = (d: number, c: number): void => {
      g.fillStyle(c, 1);
      g.fillRect(x - d, y - d, w + d * 2, d); g.fillRect(x - d, bottom, w + d * 2, d);
      if (!strip) { g.fillRect(x - d, y, d, h); g.fillRect(right, y, d, h); }
    };
    ring(40, mix(T(MYTH.void), dusk, 0.35));
    ring(31, mix(T(MYTH.void), dusk, 0.8));
    ring(19, mix(dusk, iris, 0.1));
    // The lit lip of each step.
    g.lineStyle(1, mix(dusk, iris, 0.35), 0.8);
    for (const d of [19, 31]) {
      g.lineBetween(x - d, y - d, right + d, y - d); g.lineBetween(x - d, bottom + d, right + d, bottom + d);
      if (!strip) { g.lineBetween(x - d, y - d, x - d, bottom + d); g.lineBetween(right + d, y - d, right + d, bottom + d); }
    }
  }

  /** A dark banner over the rail, gold at the hem. */
  private paintCloth(g: Phaser.GameObjects.Graphics, x: number): void {
    const T = this.tint, top = this.at.y - 25, w = 84, h = 24;
    g.fillStyle(T(MYTH.void), 0.5); g.fillRoundedRect(x - w / 2 - 1.5, top - 1, w + 3, h + 3, 3);
    g.fillStyle(mix(T(MYTH.void), T(MYTH.dusk), 0.75), 1); g.fillRoundedRect(x - w / 2, top, w, h, 2.5);
    g.lineStyle(1, T(MYTH.gold), 0.85); g.strokeRoundedRect(x - w / 2, top, w, h, 2.5);
    g.lineStyle(0.8, T(MYTH.iris), 0.6); g.strokeRoundedRect(x - w / 2 + 2.5, top + 2.5, w - 5, h - 5, 1.5);
  }

  /** The wall between the sand and the seats: marble edged in gold with a Greek key, and a brazier on each post. */
  private paintParapet(g: Phaser.GameObjects.Graphics): void {
    const { x, y, right, bottom, strip } = this.at, T = this.tint, D = 7;
    const gold = T(MYTH.gold), stone = mix(T(MYTH.dusk), T(MYTH.iris), 0.2);
    const key = mix(gold, stone, 0.35);
    const run = (x0: number, y0: number, len: number, down: boolean): void => {
      const box = (a: number, b: number, la: number, lb: number): void => { if (down) g.fillRect(x0 + b, y0 + a, lb, la); else g.fillRect(x0 + a, y0 + b, la, lb); };
      g.fillStyle(T(MYTH.void), 0.45); box(0, -1.5, len, D + 3);
      g.fillStyle(stone, 1); box(0, 0, len, D);
      g.fillStyle(gold, 0.9); box(0, 0, len, 0.9); box(0, D - 0.9, len, 0.9);
      g.fillStyle(key, 0.85);
      const n = Math.floor(len / 9), step = len / n;
      for (let i = 0; i < n; i++) {
        const a = i * step + 1;
        box(a, 2, 5.6, 0.9); box(a, 2, 0.9, 3.2); box(a + 4.7, 2, 0.9, 2.2); box(a + 2.2, 4.2, 3.4, 0.9);
      }
    };
    run(x, y - D, right - x, false);
    run(x, bottom, right - x, false);
    if (!strip) { run(x - D, y - D, bottom - y + D * 2, true); run(right, y - D, bottom - y + D * 2, true); }
    const post = (px: number, py: number): void => {
      if (py < y && this.at.signs?.some((q) => Math.abs(q - px) < 50)) return;
      g.fillStyle(T(MYTH.void), 0.5); g.fillRoundedRect(px - 6.5, py - 5.5, 13, 13, 2.5);
      g.fillStyle(mix(stone, gold, 0.12), 1); g.fillRoundedRect(px - 5.5, py - 5.5, 11, 11, 2);
      g.lineStyle(1, gold, 0.9); g.strokeRoundedRect(px - 5.5, py - 5.5, 11, 11, 2);
      g.fillStyle(T(0x3a2a1c), 1); g.fillCircle(px, py, 3.8);
      g.lineStyle(1, gold, 1); g.strokeCircle(px, py, 3.8);
      this.torches.push({ x: px, y: py });
    };
    const posts = (a: number, b: number): number[] => { const n = Math.max(1, Math.round((b - a) / 190)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };
    const o = D / 2;
    for (const px of posts(x - o, right + o)) { post(px, y - o); post(px, bottom + o); }
    if (!strip) for (const py of posts(y - o, bottom + o).slice(1, -1)) { post(x - o, py); post(right + o, py); }
  }
}

/** The sheet of people in one palette, made the first time it is wanted. */
function sheet(scene: Phaser.Scene, tint: MythColorFn): string {
  const key = `myth-crowd-${[MYTH.iris, MYTH.gold, MYTH.red].map((c) => tint(c).toString(16)).join('-')}`;
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({}, false);
  const cells: [string, number, number][] = [];
  for (let people = 0; people < PEOPLES; people++) for (let back = 0; back < 2; back++) POSES.forEach((pose, i) => {
    const col = back * POSES.length + i;
    paintFan(g, tint, col * CW + CW / 2, people * CH + FEET, people, pose, back === 1);
    cells.push([`${people}-${pose}-${back}`, col * CW * K, people * CH * K]);
  });
  g.generateTexture(key, CW * POSES.length * 2 * K, CH * PEOPLES * K);
  g.destroy();
  const tex = scene.textures.get(key);
  for (const [name, x, y] of cells) tex.add(name, 0, x, y, CW * K, CH * K);
  return key;
}

/** One spectator, feet at `(x0, y0)` in fan units. They look to the right; a flip turns them. */
function paintFan(g: Phaser.GameObjects.Graphics, tint: MythColorFn, x0: number, y0: number, people: number, pose: Pose, back: boolean): void {
  const dusk = tint(MYTH.dusk), iris = tint(MYTH.iris), cream = tint(MYTH.star), gold = tint(MYTH.gold), red = tint(MYTH.red), ink = tint(MYTH.void);
  const steel = tint(0x9fb0c4);
  const robe = [mix(iris, cream, 0.12), mix(ink, gold, 0.74), mix(dusk, iris, 0.6), mix(red, dusk, 0.45)][people];
  const skin = mix(cream, robe, 0.36), shade = mix(robe, ink, 0.42);
  const X = (x: number): number => (x0 + x) * K, Y = (y: number): number => (y0 - y) * K;
  const dot = (c: number, x: number, y: number, r: number): void => { g.fillStyle(c, 1); g.fillCircle(X(x), Y(y), r * K); };
  const oval = (c: number, x: number, y: number, w: number, h: number): void => { g.fillStyle(c, 1); g.fillEllipse(X(x), Y(y), w * K, h * K); };
  const poly = (c: number, p: [number, number][]): void => { g.fillStyle(c, 1); g.fillPoints(p.map(([x, y]) => new Phaser.Math.Vector2(X(x), Y(y))), true); };
  const line = (c: number, w: number, a: [number, number], b: [number, number]): void => { g.lineStyle(w * K, c, 1); g.lineBetween(X(a[0]), Y(a[1]), X(b[0]), Y(b[1])); };

  const hands: [number, number][] = pose === 'upA' ? [[-11, 23], [9, 25.5]] : pose === 'upB' ? [[-9, 25.5], [11, 23]] : pose === 'boo' ? [[-9, 4], [12, 13]] : [[-8.5, 4], [8.5, 4]];
  const raised = pose === 'upA' || pose === 'upB';
  // An ink edge round the whole of them keeps each one apart in a packed row.
  oval(ink, 0, 5.4, 19, 19.4); dot(ink, 0, 16, 6.8);
  for (const [hx, hy] of hands) {
    if (raised || hx > 11) { const from: [number, number] = [Math.sign(hx) * 6.5, 9]; line(ink, 5, from, [hx, hy]); line(shade, 3, from, [hx, hy]); }
    dot(ink, hx, hy, 3.6);
  }
  oval(shade, 0, 5.2, 17, 17.4);
  oval(robe, -0.7, 6.4, 14.6, 14.4);
  oval(mix(robe, cream, 0.3), -3, 9.6, 5, 4.6);
  // A sash, in the colours of their own people.
  if (!back) line([gold, red, steel, gold][people], 1.7, [-6, 10], [5.5, 1.5]);
  for (const [hx, hy] of hands) { dot(skin, hx, hy, 2.6); dot(mix(skin, cream, 0.5), hx - 0.6, hy + 0.7, 1.1); }
  if (pose === 'boo') line(skin, 1.8, [12, 12], [12, 8.2]);

  const hair = [mix(dusk, ink, 0.4), mix(ink, 0x7a4a24, 0.8), steel, mix(gold, red, 0.35)][people];
  dot(back ? hair : skin, 0, 16, 5.6);
  if (!back) {
    dot(mix(skin, cream, 0.5), -1.6, 18, 2.2);
    for (const ex of [-1.2, 3.2]) { dot(tint(MYTH.white), ex, 16.2, 1.75); dot(ink, ex + 0.5, 16.1, 1.05); }
    if (pose === 'boo') { line(ink, 0.9, [-3, 19], [0, 17.9]); line(ink, 0.9, [5, 19], [2.2, 17.9]); line(ink, 0.9, [-0.2, 12.6], [2.2, 12.6]); }
    else if (raised) oval(ink, 1, 13, 2.8, 2.4);
  }
  if (people === 0) {
    // The striped headcloth of Egypt, a gold cobra at the brow.
    poly(gold, [[-6.4, 17.4], [-5, 21.6], [0, 23.2], [5, 21.6], [6.4, 17.4], [4.6, 18.8], [-4.6, 18.8]]);
    poly(gold, [[-6.4, 18], [-8.2, 9.6], [-5, 9.6], [-4.6, 17]]); poly(gold, [[6.4, 18], [8.2, 9.6], [5, 9.6], [4.6, 17]]);
    for (const s of [-1, 1]) { line(iris, 0.9, [s * 5.7, 15.6], [s * 7.2, 15]); line(iris, 0.9, [s * 5.9, 12.6], [s * 7.7, 12]); line(iris, 0.9, [s * 2.6, 19.4], [s * 3.2, 22]); }
    if (back) { poly(gold, [[-4.6, 19], [4.6, 19], [3, 8], [-3, 8]]); line(iris, 0.9, [-4, 15], [4, 15]); line(iris, 0.9, [-3.4, 11.5], [3.4, 11.5]); }
    else dot(red, 0, 20.4, 1.2);
  } else if (people === 1) {
    // A hoplite's bronze and his red brush.
    const bronze = mix(gold, 0x8a5a2a, 0.35);
    poly(red, [[-6.6, 19], [-5.8, 24.4], [-1, 27], [4.6, 25.6], [6, 22], [2, 23], [-3, 21.4]]);
    poly(bronze, [[-6.3, 15], [-5.6, 20.4], [0, 22.8], [5.6, 20.4], [6.3, 15], [4.4, 18.4], [-4.4, 18.4]]);
    if (back) dot(bronze, 0, 16.6, 5.4);
    line(mix(bronze, cream, 0.6), 0.9, [-4.6, 20], [-0.6, 21.9]);
  } else if (people === 2) {
    // A knight's helm with the visor up, and a plume.
    poly(iris, [[-1, 21.6], [-7.6, 26], [-9.4, 21.4], [-5, 20.4]]);
    poly(steel, [[-6.4, 13.6], [-6, 20], [-2.6, 22.8], [2.6, 22.8], [6, 20], [6.4, 13.6], [4.6, 18.8], [-4.6, 18.8]]);
    if (back) dot(steel, 0, 16.4, 5.6);
    line(mix(steel, cream, 0.7), 1, [-4.6, 20.4], [-1.6, 22]); line(gold, 0.9, [-5, 19], [5, 19]);
  } else {
    // Iron and horns from the north, and a beard under it if you can see his face.
    for (const s of [-1, 1]) poly(cream, [[s * 4.6, 19.4], [s * 8.8, 21], [s * 9.4, 26], [s * 6.6, 23.6], [s * 4, 21.8]]);
    poly(mix(steel, ink, 0.25), [[-6, 18], [-4.8, 21.4], [0, 23], [4.8, 21.4], [6, 18]]);
    line(gold, 1.3, [-5.8, 18.6], [5.8, 18.6]);
    if (!back) { poly(hair, [[-4.4, 13.8], [0.8, 13], [5, 13.8], [3.4, 9.4], [0.4, 7.4], [-2.8, 9.4]]); if (raised) oval(ink, 1, 12.2, 2.4, 1.8); }
  }
}
