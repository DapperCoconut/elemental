import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU, mixRgb } from './ElementVisuals';

/** Forsake's palette: black infernal iron, molten seams, old horn, a red-hot drill. */
export const FK = {
  ironDeep: 0x0e090b,
  iron: 0x2a2226,
  ironLit: 0x4a3c42,
  seam: 0xff4a1a,
  seamLit: 0xffb060,
  horn: 0x3a2e28,
  hornLit: 0x6a5646,
  drill: 0x34323a,
  drillLit: 0x6a6876,
  hot: 0xff3a1a,
  ember: 0xff7a2a,
  eyeDim: 0x5a0e0e,
  eye: 0xff1a0a,
  ore: 0xffb428,
  oreLit: 0xfff0a0,
  rail: 0x5a5a62,
  tie: 0x4a2e1a,
  cart: 0x4a3a32,
  cartRim: 0x8a8a92,
  dyn: 0xc81e1e,
  dynLit: 0xff6a5a,
  fire: 0xff5a1a,
  fireLit: 0xffd27a,
};

/** Floor colour by dig depth 1..9: rust red to black-red. */
export function depthColor(d: number): number {
  const k = Phaser.Math.Clamp((d - 1) / 8, 0, 1);
  return mixRgb(0x7a3420, 0x160000, k);
}

const FORSAKE_AVATAR: AvatarSpec = {
  hands: [
    { r: 8.4, color: FK.ironDeep, alpha: 1 },
    { r: 7, color: FK.iron, alpha: 1 },
    { r: 2.4, color: FK.ember, alpha: 0.9, ox: -2, oy: -2.2 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: 0x1a1210,
  squash: { div: 12, x: 0.4, y: 0.22 },
};

/**
 * The Forsake rig: a round black-iron knight. A spiked helm with a T-shaped visor where two red
 * eyes burn (redder with every attack the enemy has missed — `rage` 0..1), goat horns curling
 * back off the helm, molten seams in the armour, and a huge dark drill held out along the aim
 * (`spin` 0..1 revs it up; `drilling` throws sparks).
 */
export class ForsakeAvatar extends BaseAvatar {
  rage = 0;
  spin = 0;
  drilling = false;
  /** 1 on a slam / blast, decays: the body squashes. */
  punch = 0;
  private drillPhase = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, FORSAKE_AVATAR);
    this.eyesHidden = true;
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.punch = Math.max(0, this.punch - delta / 260);
    this.drillPhase += (delta / 1000) * (2 + this.spin * 26);
    this.eyesHidden = true;
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(_on: boolean): void {}

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    g.fillStyle(col(FK.hot), (0.16 + this.rage * 0.2) * alpha);
    g.fillEllipse(x, y + 19, 44, 12);
    g.fillStyle(0x000000, 0.35 * alpha);
    g.fillEllipse(x, y + 19, 34, 9);
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const R = 18;
    const sq = this.punch * 0.1;
    g.fillStyle(col(FK.ironDeep), alpha);
    g.fillEllipse(x, y + 0.8, (R + 1.2) * 2 * (1 + sq), (R + 1.2) * 2 * (1 - sq));
    g.fillStyle(col(FK.iron), alpha);
    g.fillEllipse(x, y, R * 2 * (1 + sq), R * 2 * (1 - sq));
    g.fillStyle(col(FK.ironLit), 0.6 * alpha);
    g.fillEllipse(x - 6, y - 8, 13, 6);
    // Plate seams with hellfire showing through.
    const pulse = 0.55 + Math.sin(this.t * 4) * 0.2 + this.rage * 0.25;
    g.lineStyle(1.6, col(FK.seam), pulse * alpha);
    g.beginPath();
    g.arc(x, y + 2, R - 3, 0.35, Math.PI - 0.35, false);
    g.strokePath();
    g.lineBetween(x, y + 4, x, y + R - 2);
    g.lineBetween(x - 9, y + 8, x - 4, y + 15);
    g.lineBetween(x + 9, y + 8, x + 4, y + 15);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const f = this.facing;
    const ca = Math.cos(f), sa = Math.sin(f);

    // Goat horns: thick ridged horns sweeping back off the helm and curling down.
    for (const side of [-1, 1]) {
      const bx = x + side * 11, by = y - 13;
      let px = bx, py = by;
      const n = 9;
      for (let i = 1; i <= n; i++) {
        const k = i / n;
        const ang = -Math.PI / 2 + side * (0.6 + k * 2.6);
        const r = 4 + k * 13;
        const nx = bx + side * k * 6 + Math.cos(ang) * r * 0.9;
        const ny = by - 6 + Math.sin(ang) * r * 0.75 + k * 4;
        const w = 6.5 * (1 - k * 0.75);
        g.lineStyle(w + 1.6, col(FK.ironDeep), alpha);
        g.lineBetween(px, py, nx, ny);
        g.lineStyle(w, col(i % 2 ? FK.horn : FK.hornLit), alpha);
        g.lineBetween(px, py, nx, ny);
        px = nx; py = ny;
      }
    }

    // The helm's crown of spikes.
    for (let i = -2; i <= 2; i++) {
      const sx = x + i * 5.5;
      const h = 7 + (i === 0 ? 5 : Math.abs(i) === 1 ? 2 : 0);
      g.fillStyle(col(FK.ironDeep), alpha);
      g.fillTriangle(sx - 3, y - 14 + Math.abs(i), sx + 3, y - 14 + Math.abs(i), sx, y - 14 - h + Math.abs(i));
      g.fillStyle(col(FK.ironLit), 0.7 * alpha);
      g.fillTriangle(sx - 1, y - 14 + Math.abs(i), sx + 0.6, y - 14 + Math.abs(i), sx, y - 13 - h + Math.abs(i));
    }

    // Visor plate and the T-slit; the eyes burn inside it, nudged toward the aim.
    const vx = x + ca * 3, vy = y - 4 + sa * 1.5;
    g.fillStyle(col(FK.ironDeep), alpha);
    g.fillRoundedRect(vx - 12, vy - 7, 24, 13, 4);
    g.fillStyle(0x000000, alpha);
    g.fillRect(vx - 10, vy - 3, 20, 3.4);
    g.fillRect(vx - 1.6, vy - 3, 3.2, 9);
    const eyeCol = mixRgb(FK.eyeDim, FK.eye, Phaser.Math.Clamp(0.35 + this.rage * 0.65, 0, 1));
    const er = 2 + this.rage * 1.6;
    for (const side of [-1, 1]) {
      const ex = vx + side * 5 + ca * 1.2, ey = vy - 1.4;
      g.fillStyle(eyeCol, (0.25 + this.rage * 0.35) * alpha);
      g.fillEllipse(ex, ey, er * 4, er * 2.4);
      g.fillStyle(eyeCol, alpha);
      g.fillEllipse(ex, ey, er * 2, er * 1.1);
      g.fillStyle(0xffffff, (0.3 + this.rage * 0.6) * alpha);
      g.fillCircle(ex, ey, 0.8);
    }

    // The drill, held out of the lead hand along the aim.
    const h = this.handPos(0);
    drawDrill(g, col, h.x + ca * 4, h.y + sa * 4, f, 44, this.drillPhase, this.spin, alpha);
    if (this.drilling && Math.random() < 0.7) {
      const tx = h.x + ca * 50, ty = h.y + sa * 50;
      for (let k = 0; k < 3; k++) {
        const a = f + Math.PI + (Math.random() - 0.5) * 2.2;
        const r = 6 + Math.random() * 12;
        g.lineStyle(1.4, col(k ? FK.ember : FK.fireLit), 0.9 * alpha);
        g.lineBetween(tx, ty, tx + Math.cos(a) * r, ty + Math.sin(a) * r);
      }
    }
  }

  protected emitTrail(x: number, y: number): void {
    if (Math.random() > 0.1) return;
    const s = this.scene;
    const d = s.add.circle(x + (Math.random() - 0.5) * 16, y + 10, 1.6, FK.ember, 0.9).setDepth(3.2);
    s.tweens.add({ targets: d, y: y - 6, alpha: 0, duration: 520, onComplete: () => d.destroy() });
  }
}

/** The big dark drill: a fluted cone, grooves running down it as it spins, a red-hot point. */
export function drawDrill(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, len: number,
  phase: number, spin: number, alpha: number,
): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const nx = -sa, ny = ca;
  const W = 9.5;
  const tx = x + ca * len, ty = y + sa * len;
  // Collar.
  g.fillStyle(col(FK.ironDeep), alpha);
  g.fillCircle(x, y, W + 1.5);
  g.fillStyle(col(FK.drill), alpha);
  g.fillCircle(x, y, W);
  // Cone.
  g.fillStyle(col(FK.ironDeep), alpha);
  g.fillTriangle(x + nx * (W + 1.4), y + ny * (W + 1.4), x - nx * (W + 1.4), y - ny * (W + 1.4), tx + ca * 2, ty + sa * 2);
  g.fillStyle(col(FK.drill), alpha);
  g.fillTriangle(x + nx * W, y + ny * W, x - nx * W, y - ny * W, tx, ty);
  g.fillStyle(col(FK.drillLit), 0.55 * alpha);
  g.fillTriangle(x + nx * W * 0.8, y + ny * W * 0.8, x + nx * W * 0.1, y + ny * W * 0.1, tx, ty);
  // Spiral grooves sliding down the cone.
  g.lineStyle(1.4, col(FK.ironDeep), 0.9 * alpha);
  for (let i = 0; i < 5; i++) {
    const u = ((i + phase) % 5) / 5;
    const w = W * (1 - u);
    const cx = x + ca * len * u, cy = y + sa * len * u;
    const skew = len * 0.08;
    g.lineBetween(cx + nx * w, cy + ny * w, cx - nx * w + ca * skew, cy - ny * w + sa * skew);
  }
  // Heat at the point, hotter as it revs.
  const heat = 0.25 + spin * 0.75;
  g.fillStyle(col(FK.hot), heat * 0.5 * alpha);
  g.fillCircle(tx - ca * 5, ty - sa * 5, 5 + spin * 4);
  g.fillStyle(col(FK.fireLit), heat * alpha);
  g.fillCircle(tx - ca * 3, ty - sa * 3, 2 + spin * 1.5);
  // Rivets on the collar.
  g.fillStyle(col(FK.drillLit), alpha);
  for (let k = 0; k < 4; k++) {
    const a = k * (TAU / 4) + phase * 0.6;
    g.fillCircle(x + Math.cos(a) * W * 0.65, y + Math.sin(a) * W * 0.65, 1.3);
  }
}

/** A stick of dynamite: a red tube, a fuse spitting sparks. `h` lifts it off its shadow. */
export function drawDynamite(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, h: number, rot: number, power: number, t: number, alpha = 1,
): void {
  g.fillStyle(0x000000, 0.3 * alpha * Math.max(0.3, 1 - h / 260));
  g.fillEllipse(x, y + 4, 18 * Math.max(0.5, 1 - h / 300), 6);
  const cy = y - h;
  const ca = Math.cos(rot), sa = Math.sin(rot);
  const L = 11, W = 4.2;
  const nx = -sa * W, ny = ca * W;
  const ax = x - ca * L, ay = cy - sa * L, bx = x + ca * L, by = cy + sa * L;
  if (power > 1) {
    g.fillStyle(col(FK.fire), 0.25 * alpha * Math.min(1, power - 1));
    g.fillCircle(x, cy, 16 + Math.sin(t * 20) * 3);
  }
  g.fillStyle(col(0x6a0a0a), alpha);
  g.fillTriangle(ax + nx * 1.2, ay + ny * 1.2, ax - nx * 1.2, ay - ny * 1.2, bx + nx * 1.2, by + ny * 1.2);
  g.fillTriangle(ax - nx * 1.2, ay - ny * 1.2, bx - nx * 1.2, by - ny * 1.2, bx + nx * 1.2, by + ny * 1.2);
  g.fillStyle(col(FK.dyn), alpha);
  g.fillTriangle(ax + nx, ay + ny, ax - nx, ay - ny, bx + nx, by + ny);
  g.fillTriangle(ax - nx, ay - ny, bx - nx, by - ny, bx + nx, by + ny);
  g.lineStyle(1.5, col(FK.dynLit), 0.7 * alpha);
  g.lineBetween(ax + nx * 0.5, ay + ny * 0.5, bx + nx * 0.5, by + ny * 0.5);
  // A paper band.
  g.lineStyle(2.4, 0xe8dcc0, alpha);
  g.lineBetween(x + nx, cy + ny, x - nx, cy - ny);
  // Fuse and spark.
  const fx = bx + ca * 5 + nx * 0.3, fy = by + sa * 5 - 3;
  g.lineStyle(1.2, 0x3a3020, alpha);
  g.lineBetween(bx, by, fx, fy);
  const fl = 0.6 + Math.random() * 0.4;
  g.fillStyle(FK.fireLit, fl * alpha);
  g.fillCircle(fx, fy, 2.4 + Math.random() * 1.2);
  g.fillStyle(0xffffff, alpha);
  g.fillCircle(fx, fy, 1);
}

/** A minecart rail along points: two steel lines over wooden ties. `drawn` 0..1 of its length shown. */
export function drawRail(g: Phaser.GameObjects.Graphics, col: ColorFn, pts: { x: number; y: number }[], alpha: number, glow = 0): void {
  if (pts.length < 2) return;
  // Ties.
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (seg <= 0) continue;
    const ux = (b.x - a.x) / seg, uy = (b.y - a.y) / seg;
    const nx = -uy, ny = ux;
    for (let d = (14 - acc % 14) % 14; d < seg; d += 14) {
      const px = a.x + ux * d, py = a.y + uy * d;
      g.lineStyle(4, col(FK.tie), alpha);
      g.lineBetween(px + nx * 9, py + ny * 9, px - nx * 9, py - ny * 9);
    }
    acc += seg;
  }
  // Rails.
  for (const off of [-6, 6]) {
    g.lineStyle(2.4, col(FK.rail), alpha);
    g.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
      const dx = q.x - o.x, dy = q.y - o.y;
      const l = Math.max(1, Math.hypot(dx, dy));
      const x = p.x - (dy / l) * off, y = p.y + (dx / l) * off;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokePath();
  }
  if (glow > 0) {
    g.lineStyle(10, col(FK.hot), 0.12 * glow * alpha);
    g.beginPath();
    pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
    g.strokePath();
  }
}

/** The minecart: an iron tub on four wheels, heading `ang`; `loaded` piles dynamite in it. */
export function drawCart(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, ang: number, loaded: boolean, carrying: boolean, t: number, alpha = 1,
): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const nx = -sa, ny = ca;
  const L = 20, W = 14;
  const corner = (u: number, v: number): [number, number] => [x + ca * u + nx * v, y + sa * u + ny * v];
  g.fillStyle(0x000000, 0.3 * alpha);
  g.fillEllipse(x, y + 10, L * 2.2, W * 1.2);
  // Wheels.
  for (const u of [-L * 0.6, L * 0.6]) {
    for (const v of [-W - 1, W + 1]) {
      const [wx, wy] = corner(u, v);
      g.fillStyle(0x1a1a1e, alpha);
      g.fillCircle(wx, wy, 4.6);
      g.lineStyle(1.2, col(FK.cartRim), alpha);
      const ra = t * 18;
      g.lineBetween(wx - Math.cos(ra) * 3.5, wy - Math.sin(ra) * 3.5, wx + Math.cos(ra) * 3.5, wy + Math.sin(ra) * 3.5);
    }
  }
  // Tub.
  const c = [corner(-L, -W), corner(L, -W), corner(L, W), corner(-L, W)];
  g.fillStyle(col(FK.cart), alpha);
  g.fillTriangle(c[0][0], c[0][1], c[1][0], c[1][1], c[2][0], c[2][1]);
  g.fillTriangle(c[0][0], c[0][1], c[2][0], c[2][1], c[3][0], c[3][1]);
  g.lineStyle(2.4, col(FK.cartRim), alpha);
  g.strokePoints(c.map(([px, py]) => new Phaser.Math.Vector2(px, py)), true, true);
  // Inside: dark, and a load.
  const ic = [corner(-L + 4, -W + 4), corner(L - 4, -W + 4), corner(L - 4, W - 4), corner(-L + 4, W - 4)];
  g.fillStyle(0x140c0a, alpha);
  g.fillTriangle(ic[0][0], ic[0][1], ic[1][0], ic[1][1], ic[2][0], ic[2][1]);
  g.fillTriangle(ic[0][0], ic[0][1], ic[2][0], ic[2][1], ic[3][0], ic[3][1]);
  if (loaded) {
    for (let i = 0; i < 5; i++) {
      const u = -L + 8 + i * 6, v = (i % 2 ? -3 : 3);
      const [dx, dy] = corner(u, v);
      g.fillStyle(col(FK.dyn), alpha);
      g.fillRect(dx - 2, dy - 5, 4, 10);
      if (Math.random() < 0.5) { g.fillStyle(FK.fireLit, alpha); g.fillCircle(dx, dy - 6, 1.6); }
    }
  }
  if (carrying) {
    g.lineStyle(2, col(FK.hot), 0.6 * alpha);
    g.strokeCircle(x, y, L + 4);
  }
}

/** A hellfire hand clawing up out of a crack: a burning arm and a ball fist with claw nubs. */
export function drawHand(
  g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, tx: number, ty: number, rise: number, grip: boolean, t: number, alpha = 1,
): void {
  // The crack it climbs out of.
  g.fillStyle(0x000000, 0.7 * alpha);
  g.fillEllipse(x, y + 4, 30, 10);
  g.fillStyle(col(FK.fire), 0.5 * alpha);
  g.fillEllipse(x, y + 4, 22, 6);
  if (rise <= 0) return;
  const hx = x + (tx - x) * rise, hy = y + (ty - y) * rise - 14 * rise;
  // The arm: a column of flame.
  for (let i = 0; i < 3; i++) {
    const w = 10 - i * 3;
    g.lineStyle(w, col(i === 0 ? 0x7a1206 : i === 1 ? FK.fire : FK.fireLit), (i === 2 ? 0.8 : 0.95) * alpha);
    const wob = Math.sin(t * 12 + i) * 2;
    g.lineBetween(x, y, hx + wob, hy);
  }
  // Flickers off the arm.
  for (let k = 0; k < 2; k++) {
    const u = Math.random();
    const px = x + (hx - x) * u, py = y + (hy - y) * u;
    g.fillStyle(FK.fireLit, 0.8 * alpha);
    g.fillTriangle(px - 2, py, px + 2, py, px + (Math.random() - 0.5) * 4, py - 8);
  }
  // The fist, with three claws.
  const r = grip ? 7.5 : 9;
  g.fillStyle(col(0x5a0a04), alpha);
  g.fillCircle(hx, hy, r + 1.6);
  g.fillStyle(col(FK.fire), alpha);
  g.fillCircle(hx, hy, r);
  g.fillStyle(col(FK.fireLit), alpha);
  g.fillCircle(hx - 2, hy - 2, r * 0.45);
  const a = Math.atan2(ty - y, tx - x);
  for (let k = -1; k <= 1; k++) {
    const ca = a + k * 0.55;
    const cl = grip ? 5 : 8;
    g.fillStyle(col(0x2a0402), alpha);
    g.fillTriangle(
      hx + Math.cos(ca + 0.25) * r, hy + Math.sin(ca + 0.25) * r,
      hx + Math.cos(ca - 0.25) * r, hy + Math.sin(ca - 0.25) * r,
      hx + Math.cos(ca) * (r + cl), hy + Math.sin(ca) * (r + cl),
    );
  }
}

/** The way down: a black pit ringed with fire, embers rising out of it. `open` 0..1. */
export function drawHole(g: Phaser.GameObjects.Graphics, col: ColorFn, x: number, y: number, r: number, open: number, t: number, alpha = 1): void {
  if (open <= 0) return;
  const R = r * open;
  g.fillStyle(col(FK.fire), 0.18 * alpha);
  g.fillCircle(x, y, R * 1.25 + Math.sin(t * 6) * 3);
  g.fillStyle(0x2a0000, alpha);
  g.fillCircle(x, y, R);
  for (let i = 0; i < 4; i++) {
    g.fillStyle(mixRgb(0x2a0000, 0x000000, (i + 1) / 4), alpha);
    g.fillCircle(x, y + i * R * 0.06, R * (0.85 - i * 0.2));
  }
  // A far red glow at the bottom.
  g.fillStyle(col(FK.hot), (0.25 + Math.sin(t * 3) * 0.1) * alpha);
  g.fillCircle(x, y + R * 0.18, R * 0.22);
  // A ring of jagged rock and fire round the lip.
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const fl = 8 + Math.sin(t * 10 + i * 2.1) * 5;
    const px = x + Math.cos(a) * R, py = y + Math.sin(a) * R;
    g.fillStyle(col(i % 2 ? FK.fire : FK.fireLit), 0.85 * alpha);
    g.fillTriangle(px + Math.cos(a + 1.57) * 5, py + Math.sin(a + 1.57) * 5, px - Math.cos(a + 1.57) * 5, py - Math.sin(a + 1.57) * 5,
      px + Math.cos(a) * fl * 0.3, py - fl);
  }
  g.lineStyle(4, 0x1a0806, alpha);
  g.strokeCircle(x, y, R);
  // Embers climbing out.
  for (let i = 0; i < 10; i++) {
    const p = ((t * 0.6 + i * 0.137) % 1);
    const a = i * 2.4;
    const ex = x + Math.cos(a) * R * 0.6 * (1 - p * 0.3), ey = y + Math.sin(a) * R * 0.5 - p * 70;
    g.fillStyle(FK.ember, (1 - p) * alpha);
    g.fillCircle(ex, ey, 1.6 + (1 - p) * 1.4);
  }
}

/** A seam of ore in a dug tile: three glinting nuggets. */
export function drawOre(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, seed: number, t: number, alpha = 1): void {
  for (let i = 0; i < 3; i++) {
    const a = seed * 3.1 + i * 2.2;
    const px = x + Math.cos(a) * size * 0.25, py = y + Math.sin(a) * size * 0.22;
    const r = size * (0.11 + (i % 2) * 0.05);
    g.fillStyle(0x5a3a08, alpha);
    g.fillCircle(px, py + 1, r + 1);
    g.fillStyle(FK.ore, alpha);
    g.fillCircle(px, py, r);
    const tw = (Math.sin(t * 4 + seed * 7 + i) + 1) / 2;
    g.fillStyle(FK.oreLit, (0.4 + tw * 0.6) * alpha);
    g.fillCircle(px - r * 0.3, py - r * 0.3, r * 0.45);
  }
}
