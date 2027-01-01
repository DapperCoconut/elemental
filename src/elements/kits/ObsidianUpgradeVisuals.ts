import Phaser from 'phaser';
import { ColorFn, TAU } from './ElementVisuals';
import { OB, drawShard } from './ObsidianVisuals';

/**
 * Art for Obsidian's upgrades and mastery: the quiver's three arrowheads, the net, shards left for Recall, the Animorph's
 * wings and its own perch line, the crow mask, the weak spot and the brood's small birds.
 */

type G = Phaser.GameObjects.Graphics;

/** What an arrowhead (and the shard an eagle takes from it) carries. */
export type Tip = 'plain' | 'scorch' | 'shrapnel' | 'trap';
export const QUIVER: readonly Tip[] = ['scorch', 'shrapnel', 'trap'];

export const OBU = {
  ember: 0xff7a1e, emberHot: 0xffd27a, emberDeep: 0xb02a08,
  rope: 0xd9c08a, ropeDark: 0x7a5a30,
  red: 0xff2a3a, redHot: 0xffb0a8, redDeep: 0x7a0812,
};
/** Plain numbers: this file and `ObsidianVisuals` import each other, so `OB` is not there yet when this runs. */
export const TIP_COLOR: Record<Tip, number> = { plain: 0xb8a0ff, scorch: OBU.ember, shrapnel: 0xe2d8ff, trap: OBU.rope };

/** The arrowhead's extra, drawn over a flying arrow or shard whose point is at (x, y), heading `ang`. */
export function drawTip(g: G, col: ColorFn, tip: Tip, x: number, y: number, ang: number, sc: number, t: number, alpha = 1): void {
  if (tip === 'plain') return;
  const c = Math.cos(ang), s = Math.sin(ang);
  if (tip === 'scorch') {
    g.fillStyle(col(OBU.ember), 0.3 * alpha);
    g.fillCircle(x, y, 9 * sc);
    for (let i = 0; i < 4; i++) {
      const k = (t * 4 + i / 4) % 1, w = Math.sin(t * 22 + i * 2.1) * 3 * k * sc;
      g.fillStyle(col(k < 0.4 ? OBU.emberHot : OBU.ember), (1 - k) * 0.85 * alpha);
      g.fillCircle(x - c * k * 20 * sc - s * w, y - s * k * 20 * sc + c * w, (4 - 2.6 * k) * sc);
    }
    g.fillStyle(col(OBU.emberHot), alpha);
    g.fillTriangle(x + c * 6 * sc, y + s * 6 * sc, x - s * 3 * sc - c * 2, y + c * 3 * sc - s * 2, x + s * 3 * sc - c * 2, y - c * 3 * sc - s * 2);
  } else if (tip === 'shrapnel') {
    for (const off of [-0.55, 0, 0.55]) drawShard(g, col, x - c * 4 * sc, y - s * 4 * sc, ang + off, 9 * sc, alpha);
  } else {
    // A net, bundled and roped behind the head.
    g.fillStyle(col(OBU.ropeDark), alpha);
    g.fillCircle(x - c * 3 * sc, y - s * 3 * sc, 5.2 * sc);
    g.lineStyle(1.1 * sc, col(OBU.rope), alpha);
    g.strokeCircle(x - c * 3 * sc, y - s * 3 * sc, 5.2 * sc);
    for (const o of [-2, 0, 2]) g.lineBetween(x - c * 7 * sc - s * o * sc, y - s * 7 * sc + c * o * sc, x + c * sc - s * o * sc, y + s * sc + c * o * sc);
    for (const o of [-1, 1]) { g.fillStyle(col(OB.edge), alpha); g.fillCircle(x - c * 9 * sc - s * o * 4 * sc, y - s * 9 * sc + c * o * 4 * sc, 1.6 * sc); }
  }
}

/** The quiver fanned out over the archer's head for a moment after a switch. `k` 0…1 through it. */
export function drawQuiverFan(g: G, col: ColorFn, x: number, y: number, on: Tip, k: number, t: number): void {
  const a = Math.min(1, k * 8, (1 - k) * 4);
  QUIVER.forEach((tip, i) => {
    const ang = -Math.PI / 2 + (i - 1) * 0.62, lit = tip === on, r = 74 + (lit ? 7 : 0), sc = lit ? 1.25 : 0.8, al = a * (lit ? 1 : 0.45);
    const c = Math.cos(ang), s = Math.sin(ang), hx = x + c * r, hy = y + s * r;
    if (lit) { g.fillStyle(col(TIP_COLOR[tip]), 0.22 * a); g.fillCircle(hx - c * 6, hy - s * 6, 17); }
    g.lineStyle(2 * sc, col(OB.wood), al);
    g.lineBetween(hx - c * 22 * sc, hy - s * 22 * sc, hx, hy);
    for (const o of [-1, 1]) {
      g.fillStyle(col(OB.cream), al);
      g.fillTriangle(hx - c * 22 * sc, hy - s * 22 * sc, hx - c * 16 * sc, hy - s * 16 * sc, hx - c * 22 * sc - s * o * 4 * sc, hy - s * 22 * sc + c * o * 4 * sc);
    }
    drawShard(g, col, hx, hy, ang, 8 * sc, al);
    drawTip(g, col, tip, hx + c * 3, hy + s * 3, ang, sc, t, al);
  });
}

/** A square net thrown over the ground: knotted cords, weighted corners. `k` 0…1 through its life. */
export function drawNet(g: G, col: ColorFn, x: number, y: number, half: number, k: number, age: number): void {
  const open = Math.min(1, age / 160), h = half * (0.3 + 0.7 * open), a = Math.min(1, (1 - k) * 5), n = 6;
  g.fillStyle(col(OBU.ropeDark), 0.16 * a);
  g.fillRect(x - h, y - h, h * 2, h * 2);
  const sag = (u: number, v: number): number => Math.sin((u * 3 + v) * 2.3) * 2.2;
  for (const [w, c, al] of [[3, OBU.ropeDark, 0.75], [1.4, OBU.rope, 0.95]] as const) {
    g.lineStyle(w, col(c), al * a);
    for (let i = 0; i <= n; i++) {
      const p = -h + (2 * h * i) / n, row: Phaser.Types.Math.Vector2Like[] = [], up: Phaser.Types.Math.Vector2Like[] = [];
      for (let j = 0; j <= n; j++) {
        const q = -h + (2 * h * j) / n;
        row.push({ x: x + q, y: y + p + sag(i, j) }); up.push({ x: x + p + sag(j, i), y: y + q });
      }
      g.strokePoints(row, false); g.strokePoints(up, false);
    }
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    g.fillStyle(col(OB.glassDeep), a); g.fillCircle(x + sx * h, y + sy * h, 5.5);
    g.fillStyle(col(OB.sheen), 0.9 * a); g.fillCircle(x + sx * h - 1.5, y + sy * h - 1.5, 1.8);
  }
}

/** A shard left standing where it came down: point buried, a glint of red to say it will answer. `k` 0…1 through its life. */
export function drawStray(g: G, col: ColorFn, x: number, y: number, ang: number, k: number, t: number, ready: boolean): void {
  const a = Math.min(1, (1 - k) * 4);
  g.fillStyle(col(OB.shadow), 0.25 * a); g.fillEllipse(x, y + 3, 15, 5);
  g.lineStyle(1, col(OB.sheen), 0.45 * a);
  for (const o of [-0.7, 0.1, 0.8]) g.lineBetween(x + Math.cos(ang) * 4, y + Math.sin(ang) * 4, x + Math.cos(ang + o) * 10, y + Math.sin(ang + o) * 10);
  drawShard(g, col, x - Math.cos(ang) * 4, y - Math.sin(ang) * 4, ang, 10, a);
  if (ready) { g.fillStyle(col(OBU.red), (0.6 + 0.35 * Math.sin(t * 6 + x)) * a); g.fillCircle(x - Math.cos(ang) * 5, y - Math.sin(ang) * 5, 1.9); }
}

/** A shard on its way home, streaking. */
export function drawHoming(g: G, col: ColorFn, x: number, y: number, ang: number, speed: number): void {
  const l = Math.min(40, speed / 16), c = Math.cos(ang), s = Math.sin(ang);
  g.lineStyle(3.5, col(OBU.red), 0.25); g.lineBetween(x - c * l, y - s * l, x, y);
  g.lineStyle(1.3, col(OB.edge), 0.8); g.lineBetween(x - c * l * 0.7, y - s * l * 0.7, x, y);
  drawShard(g, col, x, y, ang, 11, 1);
}

/** Great glass wings behind the archer. `beat` −1…1; `on` 0…1 grows them. */
export function drawWings(g: G, col: ColorFn, x: number, y: number, beat: number, on: number, alpha: number): void {
  if (on <= 0.02) return;
  for (const side of [-1, 1]) {
    const lift = beat * 9, P = (u: number, v: number): Phaser.Types.Math.Vector2Like => ({ x: x + side * u * on, y: y + v * on });
    const wrist = P(33, -23 + lift * 0.6), root = P(8, -4);
    // Long primaries fanning off the wing's bone, then a second, lighter row over them.
    for (let i = 0; i < 7; i++) {
      const k = i / 6, bx = Phaser.Math.Linear(33, 12, k), by = Phaser.Math.Linear(-22 + lift * 0.6, 0, k);
      const tip = P(bx + 27 - k * 23, by + 13 + k * 15 + lift * (1 - k)), a0 = P(bx + 3.5, by - 3), a1 = P(bx - 4.5, by + 4);
      g.fillStyle(col(i % 2 ? OB.glass : OB.glassDeep), alpha); g.fillTriangle(a0.x!, a0.y!, tip.x!, tip.y!, a1.x!, a1.y!);
      g.lineStyle(1, col(OB.sheen), 0.7 * alpha); g.lineBetween(a0.x!, a0.y!, tip.x!, tip.y!);
    }
    for (let i = 0; i < 5; i++) {
      const k = i / 4, bx = Phaser.Math.Linear(31, 11, k), by = Phaser.Math.Linear(-21 + lift * 0.6, -3, k), tip = P(bx + 9 - k * 8, by + 13), a0 = P(bx + 3, by - 2), a1 = P(bx - 4, by + 2);
      g.fillStyle(col(OB.glassLit), 0.95 * alpha); g.fillTriangle(a0.x!, a0.y!, tip.x!, tip.y!, a1.x!, a1.y!);
    }
    g.lineStyle(5, col(OB.glassDeep), alpha); g.lineBetween(root.x!, root.y!, wrist.x!, wrist.y!);
    g.lineStyle(1.6, col(OB.edge), 0.9 * alpha); g.lineBetween(root.x!, root.y! - 2, wrist.x!, wrist.y! - 2);
  }
}

/** The hybrid's tail fan and talons, under the body. */
export function drawHybridTail(g: G, col: ColorFn, x: number, y: number, on: number, alpha: number): void {
  if (on <= 0.02) return;
  for (let i = -2; i <= 2; i++) drawShard(g, col, x + i * 4, y + 15, Math.PI / 2 + -i * 0.24, 17 * on, alpha);
  for (const side of [-1, 1]) for (const o of [-1, 0, 1]) {
    g.lineStyle(2.4, col(OB.talon), alpha);
    g.lineBetween(x + side * 9, y + 17, x + side * 9 + o * 4, y + 17 + 8 * on);
  }
}

/** The crow mask: a black glass hood and a long beak along the aim, two burning red eyes. */
export function drawCrowMask(g: G, col: ColorFn, x: number, y: number, facing: number, on: number, t: number, alpha: number): void {
  if (on <= 0.02) return;
  const a = alpha * on, c = Math.cos(facing), s = Math.sin(facing), cx = x + c * 2.4, cy = y - 5 + s * 2 - (1 - on) * 8;
  // Crest feathers.
  for (let i = -2; i <= 2; i++) drawShard(g, col, cx + i * 5, cy - 10 + Math.abs(i) * 1.6, -Math.PI / 2 + i * 0.36 - c * 0.35, 13 - Math.abs(i) * 2, a);
  g.fillStyle(col(OB.glassDeep), a); g.fillEllipse(cx, cy, 33, 23);
  g.fillStyle(col(OB.glass), a); g.fillEllipse(cx, cy - 1.5, 28, 16);
  g.lineStyle(1.3, col(OB.sheen), 0.75 * a); g.lineBetween(cx - 13, cy - 4, cx - 5, cy - 9); g.lineBetween(cx + 6, cy - 9, cx + 13, cy - 4);
  // The beak, longer the more it is seen side on.
  const len = 16 + 10 * Math.abs(c), bx = cx + c * 6, by = cy + 5 + s * 2, tx = bx + c * len, ty = by + 7 + s * 6, nl = Math.hypot(tx - bx, ty - by) || 1, nx = -(ty - by) / nl, ny = (tx - bx) / nl;
  const beak = (w: number, k: number, color: number, al: number): void => {
    g.fillStyle(col(color), al * a);
    g.fillTriangle(bx + nx * w, by + ny * w, bx - nx * w, by - ny * w, bx + (tx - bx) * k, by + (ty - by) * k);
  };
  beak(8, 1.12, OB.glassDeep, 1);
  beak(6, 1, OB.sheen, 1);
  beak(3.4, 0.9, OB.edge, 0.9);
  g.lineStyle(1.4, col(OB.glassDeep), a); g.lineBetween(bx, by, tx, ty);
  // The eyes.
  for (const side of [-1, 1]) {
    const ex = cx + side * 7.4, ey = cy - 0.5;
    g.fillStyle(col(OBU.red), (0.26 + 0.08 * Math.sin(t * 6)) * a); g.fillCircle(ex, ey, 7);
    g.fillStyle(col(OBU.red), a); g.fillTriangle(ex - side * 4.6, ey + 2.6, ex + side * 5, ey - 3.6, ex + side * 2.6, ey + 3);
    g.fillStyle(col(OBU.redHot), a); g.fillCircle(ex + c * 1.2, ey + s * 0.8, 1.5);
  }
}

/** The weak spot: a red crack on the rim of a body at (x, y), at `ang` off its centre. */
export function drawWeakSpot(g: G, col: ColorFn, x: number, y: number, bodyR: number, ang: number, half: number, t: number, alpha: number): void {
  const r = bodyR + 5, px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r, pulse = 0.75 + 0.25 * Math.sin(t * 7);
  g.lineStyle(6, col(OBU.red), 0.28 * pulse * alpha); g.beginPath(); g.arc(x, y, r, ang - half, ang + half); g.strokePath();
  g.lineStyle(2.4, col(OBU.red), alpha); g.beginPath(); g.arc(x, y, r, ang - half, ang + half); g.strokePath();
  for (const o of [-half, half]) { const c = Math.cos(ang + o), s = Math.sin(ang + o); g.lineBetween(x + c * (r - 5), y + s * (r - 5), x + c * (r + 5), y + s * (r + 5)); }
  g.fillStyle(col(OBU.redDeep), 0.9 * alpha); g.fillCircle(px, py, 6);
  g.fillStyle(col(OBU.red), alpha); g.fillCircle(px, py, 4.2 * pulse + 0.6);
  g.fillStyle(col(OBU.redHot), alpha); g.fillCircle(px, py, 1.6);
}

/** One of the brood: a small, quick bird of prey, red eyed. */
export function drawBroodBird(g: G, col: ColorFn, x: number, y: number, dir: number, flap: number, dive: boolean, hot: boolean, alpha: number): void {
  const c = Math.cos(dir), s = Math.sin(dir), P = (u: number, v: number): Phaser.Types.Math.Vector2Like => ({ x: x + c * u - s * v, y: y + s * u + c * v });
  const poly = (color: number, a: number, pts: [number, number][]): void => { g.fillStyle(col(color), a * alpha); g.fillPoints(pts.map(([u, v]) => P(u, v)), true); };
  const span = dive ? 0.5 : 0.8 + 0.2 * Math.sin(flap * TAU), back = dive ? 9 : 2;
  g.fillStyle(col(OB.shadow), 0.18 * alpha); g.fillEllipse(x + 3, y + 18, 22 * span + 6, 5);
  for (const side of [-1, 1]) {
    poly(OB.glassDeep, 1, [[5, side * 2], [4 - back * 0.4, side * 11 * span], [-5 - back, side * 20 * span], [-5, side * 11 * span], [-7, side * 7 * span], [-4, side * 2]]);
    poly(OB.glassLit, 0.95, [[4, side * 2.4], [3 - back * 0.4, side * 10 * span], [-3 - back, side * 16 * span], [-1, side * 6 * span]]);
    const a = P(5, side * 2.4), b = P(4 - back * 0.4, side * 11 * span);
    g.lineStyle(1, col(OB.edge), 0.85 * alpha); g.lineBetween(a.x!, a.y!, b.x!, b.y!);
  }
  poly(OB.glassDeep, 1, [[-6, -1.6], [-15, -4.5], [-12, 0], [-15, 4.5], [-6, 1.6]]);
  poly(OB.glassDeep, 1, [[10, 0], [6, 3.6], [-6, 3], [-9, 0], [-6, -3], [6, -3.6]]);
  poly(OB.sheen, 0.7, [[8, -1], [-6, -1.6], [-6, -0.5]]);
  poly(OB.beak, 1, [[10, -1.7], [15.5, 0], [10, 1.7]]);
  for (const side of [-1, 1]) { const e = P(7.5, side * 2); g.fillStyle(col(OBU.red), alpha); g.fillCircle(e.x!, e.y!, hot ? 1.9 : 1.3); }
}
