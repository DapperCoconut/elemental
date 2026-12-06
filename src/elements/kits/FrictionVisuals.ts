import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Friction — a street thug on flint ice skates. A charcoal face under a backwards snapback, a
 * red bandana over the mouth, taped knuckles, and two knapped-flint blades that throw sparks on
 * every stride. Everything the kit casts is drawn here: the scratch trail, the loop blasts and
 * the hot ground they leave, the sparks, the wall grind, the Figure 8 blur and the Final Fault.
 */

export type FrictionColorFn = ColorFn;

export const FRIC = {
  coal: 0x4b4d55,
  coalLit: 0x6c6f79,
  coalDark: 0x2c2d33,
  coalDeep: 0x17181c,
  cap: 0x1d1e22,
  capLit: 0x34363d,
  bandana: 0xc8282d,
  bandanaDark: 0x861a1e,
  bandanaDot: 0xf3e6d8,
  tape: 0xe9e2d2,
  boot: 0x24201d,
  bootLit: 0x3a332d,
  flint: 0x3d4250,
  flintLit: 0x7d8494,
  flintEdge: 0xb9c0cc,
  spark: 0xffd25a,
  sparkHot: 0xfff6d0,
  sparkOrange: 0xff8a1e,
  ember: 0xff4b14,
  heat: 0xb3200c,
  heatDeep: 0x4a0a04,
  scratch: 0x16161a,
  fault: 0x08080a,
  faultRed: 0xff2a10,
  chain: 0xd9b440,
};

/** The Final Fault's carnival of colours, for the barrage off the fault line. */
export const RAINBOW = [0xff3b3b, 0xff9a1e, 0xffe14a, 0x5bff6a, 0x38d6ff, 0x5a7bff, 0xc45bff, 0xff5fc8];

const FRICTION_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.6, color: FRIC.coalDeep, alpha: 1 },
    { r: 6.4, color: FRIC.coalDark, alpha: 1 },
    { r: 4.8, color: FRIC.coal, alpha: 1, ox: -0.6, oy: -0.6 },
    // Knuckle tape: a pale band across the fist.
    { r: 2.2, color: FRIC.tape, alpha: 0.95, ox: 1.4, oy: -1.2 },
  ],
  eyeWhite: 0xf4efe6,
  eyePupil: 0x1b1410,
  squash: { div: 14, x: 0.34, y: 0.2 },
};

interface AvSpark { x: number; y: number; vx: number; vy: number; life: number; max: number; hot: boolean }

function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

// ── The skater ──────────────────────────────────────────────────────────────

export class FrictionAvatar extends BaseAvatar {
  /** 0…1 momentum (Build-up): the blades glow hotter and the stride lengthens. */
  momentum = 0;
  /** Airborne height 0…1 (Spark Dance): the rig floats, spins, and the shadow shrinks. */
  air = 0;
  /** Spin angle while airborne. */
  spin = 0;
  /** A blur (Figure 8): the rig thins to a smear. */
  blur = false;
  /** Grinding along a wall: a steady fountain of sparks off the leading blade. */
  grinding = false;

  private lastX = NaN;
  private lastY = NaN;
  private velX = 0;
  private velY = 0;
  private stride = 0;
  private lastStrideSide = 0;
  private sparks: AvSpark[] = [];

  constructor(scene: Phaser.Scene, tint: FrictionColorFn, depth = 6) {
    super(scene, tint, depth, FRICTION_AVATAR);
  }

  private get speed(): number { return Math.hypot(this.velX, this.velY); }

  update(delta: number, x: number, y: number, alpha: number): void {
    const dt = Math.max(0.001, delta / 1000);
    if (Number.isFinite(this.lastX)) {
      const k = Math.min(1, dt * 12);
      const jump = Math.hypot(x - this.lastX, y - this.lastY);
      // A teleport (match start, a dash snap) is not a velocity.
      if (jump < 120) {
        this.velX += ((x - this.lastX) / dt - this.velX) * k;
        this.velY += ((y - this.lastY) / dt - this.velY) * k;
      }
    }
    this.lastX = x;
    this.lastY = y;

    // The stride: each push-off swings one blade out behind; the faster, the quicker the cadence.
    const sp = this.speed;
    if (sp > 30 && this.air <= 0.05) {
      this.stride += dt * (2.2 + Math.min(4.5, sp / 90)) * (1 + this.momentum * 0.4);
      const side = Math.sin(this.stride * Math.PI) > 0 ? 1 : -1;
      if (side !== this.lastStrideSide) {
        this.lastStrideSide = side;
        this.burstAtBlade(side, 4 + Math.round(this.momentum * 6 + Math.min(5, sp / 80)));
      }
    } else {
      this.stride *= 0.9;
    }
    if (this.grinding && Math.random() < 0.9) this.burstAtBlade(Math.random() < 0.5 ? -1 : 1, 3);
    // Spinning in the air: sparks shed off both blades.
    if (this.air > 0.2 && Math.random() < 0.7) this.burstAtBlade(Math.random() < 0.5 ? -1 : 1, 2);

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) { this.sparks.splice(i, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - dt * 3;
      s.vy = s.vy * (1 - dt * 3) + 260 * dt;
    }
    if (this.sparks.length > 90) this.sparks.splice(0, this.sparks.length - 90);

    if (this.air > 0.05) {
      this.setFacing(this.spin);
      this.setRigScale(1 + this.air * 0.3);
    } else {
      this.setRigScale(1);
    }
    super.update(delta, x, y, this.blur ? alpha * 0.45 : alpha);
  }

  /** Where a blade sits right now (world space). */
  private bladePos(side: number): { x: number; y: number; ang: number } {
    const x = this.lastX;
    const y = this.lastY;
    const pose = this.footPose(side);
    return { x: x + pose.dx, y: y + pose.dy, ang: pose.ang };
  }

  private burstAtBlade(side: number, n: number): void {
    if (!Number.isFinite(this.lastX)) return;
    const b = this.bladePos(side);
    const back = Math.atan2(-this.velY, -this.velX);
    const base = this.speed > 30 ? back : b.ang + Math.PI;
    for (let i = 0; i < n; i++) {
      const a = base + (Math.random() - 0.5) * 1.6;
      const v = 90 + Math.random() * 220 + this.momentum * 90;
      this.sparks.push({
        x: b.x + (Math.random() - 0.5) * 6, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: 0.18 + Math.random() * 0.28, max: 0.46, hot: Math.random() < 0.35,
      });
    }
  }

  /**
   * One skate's pose. At rest the feet sit side by side under the body; skating, the pushing
   * foot sweeps out and back along a diagonal while the gliding foot stays under the body.
   */
  private footPose(side: number): { dx: number; dy: number; ang: number } {
    const sp = this.speed;
    const move = sp > 30 ? Math.atan2(this.velY, this.velX) : 0;
    const push = sp > 30 ? Math.max(0, Math.sin(this.stride * Math.PI) * side) : 0;
    const reach = (7 + this.momentum * 5) * push;
    // The push goes out to the side and behind: 45° off the direction of travel.
    const out = move + Math.PI + side * 0.8;
    const lift = this.air * 6;
    return {
      dx: side * 7 + Math.cos(out) * reach,
      dy: 19 - lift + Math.sin(out) * reach * 0.5,
      ang: sp > 30 ? move + side * 0.25 * push : 0,
    };
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(3, (arc) => arc.setFillStyle(this.tint(on ? FRIC.spark : FRIC.tape), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    // Ground shadow (shrinks as he leaves the ice).
    const sh = 1 - this.air * 0.45;
    g.fillStyle(0x000000, 0.3 * a);
    g.fillEllipse(x, y + 24, 36 * sh, 9 * sh);
    // Momentum heat under the blades.
    if (this.momentum > 0.05) {
      g.fillStyle(col(FRIC.sparkOrange), 0.18 * this.momentum * a);
      g.fillEllipse(x, y + 22, 44, 12);
    }
    // The skates sit under the body: drawn here so the orb overlaps the boot tops.
    for (const side of [-1, 1]) this.drawSkate(g, side, x, y, a);
  }

  private drawSkate(g: Phaser.GameObjects.Graphics, side: number, x: number, y: number, a: number): void {
    const col = this.tint;
    const p = this.footPose(side);
    const fx = x + p.dx;
    const fy = y + p.dy;
    const c = Math.cos(p.ang);
    const s = Math.sin(p.ang);
    const pt = (u: number, v: number): [number, number] => [fx + u * c - v * s, fy + u * s + v * c];
    // Boot: a squat high-top.
    g.fillStyle(col(FRIC.boot), a);
    g.fillRoundedRect(fx - 5, fy - 9, 10, 9, 2.5);
    g.fillStyle(col(FRIC.bootLit), a);
    g.fillRect(fx - 4, fy - 8, 3, 6);
    // Laces.
    g.lineStyle(0.8, col(FRIC.tape), 0.8 * a);
    g.lineBetween(fx - 2, fy - 7, fx + 2, fy - 6);
    g.lineBetween(fx - 2, fy - 4.5, fx + 2, fy - 3.5);
    // The blade: a long knapped flint edge, conchoidal facets and a pale cutting edge.
    const [ax, ay] = pt(-9, 0);
    const [bx, by] = pt(-4, 3.5);
    const [cx, cy] = pt(4, 3.8);
    const [dx, dy] = pt(10, 1);
    const [ex, ey] = pt(8, -1);
    const [hx, hy] = pt(-7, -1);
    g.fillStyle(col(FRIC.flint), a);
    g.beginPath();
    g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.lineTo(dx, dy); g.lineTo(ex, ey); g.lineTo(hx, hy);
    g.closePath();
    g.fillPath();
    // Facets.
    g.fillStyle(col(FRIC.flintLit), 0.8 * a);
    const [f1x, f1y] = pt(-3, 0.5);
    const [f2x, f2y] = pt(2, 0.2);
    g.fillCircle(f1x, f1y, 1.4);
    g.fillCircle(f2x, f2y, 1.1);
    // Edge: hot when momentum runs high.
    const hot = Math.min(1, this.momentum * 1.2);
    g.lineStyle(1, Phaser.Display.Color.GetColor(
      Math.round(185 + 70 * hot), Math.round(192 - 30 * hot), Math.round(204 - 170 * hot),
    ), a);
    g.lineBetween(bx, by, cx, cy);
    g.lineBetween(cx, cy, dx, dy);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;
    const look = this.facing;
    const cosL = Math.cos(look);

    // ── Bandana over the mouth: red, knotted behind, with a pale dot print. ──
    g.fillStyle(col(FRIC.bandanaDark), alpha);
    g.beginPath();
    g.moveTo(x - 17, y + 1);
    g.lineTo(x + 17, y + 1);
    g.lineTo(x + 14, y + 10);
    g.lineTo(x, y + 19);
    g.lineTo(x - 14, y + 10);
    g.closePath();
    g.fillPath();
    g.fillStyle(col(FRIC.bandana), alpha);
    g.beginPath();
    g.moveTo(x - 15, y + 2);
    g.lineTo(x + 15, y + 2);
    g.lineTo(x + 12, y + 9);
    g.lineTo(x, y + 16.5);
    g.lineTo(x - 12, y + 9);
    g.closePath();
    g.fillPath();
    g.fillStyle(col(FRIC.bandanaDot), 0.85 * alpha);
    for (let i = 0; i < 7; i++) {
      const u = rnd(3.1, i);
      const v = rnd(7.7, i);
      const px = x - 10 + u * 20;
      const py = y + 4 + v * 7 * (1 - Math.abs(px - x) / 16);
      g.fillCircle(px, py, 0.9);
    }
    // Fold line, breathing.
    g.lineStyle(0.8, col(FRIC.bandanaDark), 0.8 * alpha);
    g.lineBetween(x - 11, y + 6 + Math.sin(t * 3) * 0.4, x + 11, y + 6 + Math.sin(t * 3) * 0.4);
    // The knot's tails flap behind him (opposite the facing).
    const tail = look + Math.PI;
    const flap = Math.sin(t * 9) * 0.25 * (0.4 + Math.min(1, this.speed / 200));
    g.fillStyle(col(FRIC.bandana), alpha);
    for (const off of [-0.25, 0.2]) {
      const ang = tail + off + flap;
      const sx = x + Math.cos(tail) * 14;
      const sy = y + 3;
      g.fillTriangle(sx, sy - 2, sx, sy + 2, sx + Math.cos(ang) * 11, sy + Math.sin(ang) * 5 + 2);
    }

    // ── A scar across the left brow. ──
    g.lineStyle(1.1, col(FRIC.coalDeep), 0.8 * alpha);
    g.lineBetween(x - 13, y - 12, x - 7, y - 6);
    g.lineStyle(0.6, col(FRIC.coalLit), 0.5 * alpha);
    g.lineBetween(x - 12, y - 10, x - 10, y - 11);

    // ── Backwards snapback: a black crown with the flat brim jutting out the back. ──
    const brim = -cosL; // the brim points away from where he looks
    g.fillStyle(col(FRIC.cap), alpha);
    g.beginPath();
    g.arc(x, y - 12, 18, Math.PI + 0.12, TAU - 0.12);
    g.closePath();
    g.fillPath();
    // Brim, flat, sticking out behind (side-on), with a pale sticker on its underside.
    const bx = x + brim * 14;
    g.fillStyle(col(FRIC.capLit), alpha);
    g.fillRoundedRect(Math.min(bx, bx + brim * 14) - 1, y - 16, Math.abs(brim) * 14 + 6, 4, 1.5);
    // Snap strap at the front (backwards cap: the strap arch sits on the forehead).
    g.lineStyle(1.2, col(FRIC.capLit), alpha);
    g.beginPath();
    g.arc(x + cosL * 3, y - 13, 5, Math.PI + 0.3, TAU - 0.3);
    g.strokePath();
    g.fillStyle(col(FRIC.chain), alpha);
    g.fillCircle(x + cosL * 3, y - 18, 1);
    // Panel seams and a button on top.
    g.lineStyle(0.8, col(FRIC.capLit), 0.7 * alpha);
    g.lineBetween(x, y - 30, x - 8, y - 13);
    g.lineBetween(x, y - 30, x + 8, y - 13);
    g.fillStyle(col(FRIC.capLit), alpha);
    g.fillCircle(x, y - 29.5, 1.8);

    // ── A cheap gold chain peeking under the bandana. ──
    g.lineStyle(1.2, col(FRIC.chain), 0.9 * alpha);
    g.beginPath();
    g.arc(x, y + 6, 18, 0.45, Math.PI - 0.45);
    g.strokePath();
    g.fillStyle(col(FRIC.chain), alpha);
    g.fillCircle(x + 6, y + 23, 2.2);

    // ── Sparks off the blades. ──
    for (const s of this.sparks) {
      const k = s.life / s.max;
      g.lineStyle(s.hot ? 1.4 : 1, col(s.hot ? FRIC.sparkHot : (k > 0.5 ? FRIC.spark : FRIC.sparkOrange)), Math.min(1, k * 2) * alpha);
      g.lineBetween(s.x, s.y, s.x - s.vx * 0.022, s.y - s.vy * 0.022);
    }

    // Grinding: the leading blade glows white-hot.
    if (this.grinding) {
      g.fillStyle(col(FRIC.sparkHot), 0.7 * alpha);
      g.fillCircle(x, y + 21, 4 + Math.random() * 2);
    }
  }
}

// ── The scratch trail ───────────────────────────────────────────────────────

export interface TrailPt { x: number; y: number; born: number }

/**
 * Dark gouges in the floor: two or three thin jagged scratches per segment, the freshest few
 * still glowing orange from the blade.
 */
export function drawScratches(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, pts: TrailPt[], now: number, life: number): void {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (Math.hypot(b.x - a.x, b.y - a.y) > 80) continue; // a break (dash snap, death)
    const ageMs = now - b.born;
    const age = ageMs / life;
    // Full strength for most of its life; fades over the last quarter.
    const alpha = Math.max(0, Math.min(1, (1 - age) * 4));
    if (alpha <= 0) continue;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    // A wide scuffed band under the gouges, so the trail reads as a path at a glance.
    g.lineStyle(11, col(FRIC.scratch), 0.38 * alpha);
    g.lineBetween(a.x, a.y, b.x, b.y);
    // Pale scraped-up flint dust along one edge: contrast on dark floors.
    g.lineStyle(1.4, col(FRIC.flintEdge), 0.55 * alpha);
    g.lineBetween(a.x - nx * 5.5, a.y - ny * 5.5, b.x - nx * 5.5, b.y - ny * 5.5);
    // The gouges themselves.
    for (let k = -1; k <= 1; k++) {
      const off = k * 3.2 + (rnd(b.born * 0.001, k + 3) - 0.5) * 1.4;
      g.lineStyle(k === 0 ? 2.8 : 2, col(FRIC.scratch), 0.95 * alpha);
      g.lineBetween(a.x + nx * off, a.y + ny * off, b.x + nx * off, b.y + ny * off);
    }
    // Heat in the centre gouge: bright orange when fresh, cooling to a dull ember that lasts.
    const fresh = 1 - Math.min(1, ageMs / 1800);
    g.lineStyle(1.3, col(fresh > 0 ? FRIC.sparkOrange : FRIC.heat), (0.35 + 0.6 * fresh) * alpha);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }
}

/** The enclosed loop blowing: a white-hot fill, its outline flaring, shards flying from the edge. */
export function drawLoopBlast(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, poly: Phaser.Geom.Point[], cx: number, cy: number, k: number, seed: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  g.fillStyle(col(FRIC.sparkHot), 0.75 * a * a);
  g.fillPoints(poly, true);
  g.fillStyle(col(FRIC.sparkOrange), 0.5 * a);
  // A second, swelling copy of the shape.
  const grow = 1 + k * 0.25;
  g.fillPoints(poly.map((p) => new Phaser.Geom.Point(cx + (p.x - cx) * grow, cy + (p.y - cy) * grow)), true);
  g.lineStyle(3 * a + 1, col(FRIC.ember), a);
  g.strokePoints(poly, true);
  // Shards and sparks shooting off the outline.
  const n = Math.min(28, poly.length);
  for (let i = 0; i < n; i++) {
    const p = poly[Math.floor((i / n) * poly.length)];
    const ang = Math.atan2(p.y - cy, p.x - cx) + (rnd(seed, i) - 0.5) * 0.8;
    const d = 10 + k * (40 + rnd(seed, i + 40) * 40);
    g.lineStyle(1.5, col(i % 3 ? FRIC.spark : FRIC.sparkHot), a);
    g.lineBetween(p.x + Math.cos(ang) * d * 0.6, p.y + Math.sin(ang) * d * 0.6, p.x + Math.cos(ang) * d, p.y + Math.sin(ang) * d);
  }
}

/** Ground left burning by a blast: a dark-red glowing plate with crawling embers and heat cracks. */
export function drawHotZone(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, poly: Phaser.Geom.Point[], cx: number, cy: number, t: number, a: number, seed: number): void {
  const pulse = 0.85 + 0.15 * Math.sin(t * 5 + seed);
  g.fillStyle(col(FRIC.heatDeep), 0.55 * a);
  g.fillPoints(poly, true);
  g.fillStyle(col(FRIC.heat), 0.28 * a * pulse);
  g.fillPoints(poly.map((p) => new Phaser.Geom.Point(cx + (p.x - cx) * 0.75, cy + (p.y - cy) * 0.75)), true);
  g.lineStyle(2, col(FRIC.ember), 0.6 * a * pulse);
  g.strokePoints(poly, true);
  // Heat cracks from the centre.
  g.lineStyle(1, col(FRIC.sparkOrange), 0.5 * a);
  for (let i = 0; i < 5; i++) {
    const p = poly[Math.floor(rnd(seed, i) * poly.length)];
    const mx = cx + (p.x - cx) * 0.5 + (rnd(seed, i + 9) - 0.5) * 10;
    const my = cy + (p.y - cy) * 0.5 + (rnd(seed, i + 19) - 0.5) * 10;
    g.lineBetween(cx, cy, mx, my);
    g.lineBetween(mx, my, cx + (p.x - cx) * 0.8, cy + (p.y - cy) * 0.8);
  }
  // Embers rising.
  for (let i = 0; i < 8; i++) {
    const p = poly[Math.floor(rnd(seed, i + 30) * poly.length)];
    const u = 0.2 + rnd(seed, i + 50) * 0.6;
    const ex = cx + (p.x - cx) * u;
    const rise = ((t * 0.6 + rnd(seed, i + 70)) % 1);
    const ey = cy + (p.y - cy) * u - rise * 16;
    g.fillStyle(col(i % 2 ? FRIC.ember : FRIC.spark), (1 - rise) * a);
    g.fillCircle(ex, ey, 1.3);
  }
}

// ── Sparks ──────────────────────────────────────────────────────────────────

/** One flying spark: a short bright streak with a hot head. */
export function drawSpark(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, x: number, y: number, vx: number, vy: number, k: number, color: number, size = 1): void {
  const a = Math.min(1, (1 - k) * 2);
  const len = 0.03 * size;
  g.lineStyle(2.4 * size, col(color), 0.35 * a);
  g.lineBetween(x, y, x - vx * len * 1.6, y - vy * len * 1.6);
  g.lineStyle(1.2 * size, col(color), a);
  g.lineBetween(x, y, x - vx * len, y - vy * len);
  g.fillStyle(col(FRIC.sparkHot), a);
  g.fillCircle(x, y, 1.2 * size);
}

/** A lingering spark streak on the floor (Spark Slide): fizzing points along a line. */
export function drawSparkStreak(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, x1: number, y1: number, x2: number, y2: number, t: number, a: number, seed: number): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const n = Math.max(2, Math.floor(len / 9));
  g.lineStyle(3, col(FRIC.sparkOrange), 0.25 * a);
  g.lineBetween(x1, y1, x2, y2);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const px = x1 + (x2 - x1) * u + (rnd(seed, i) - 0.5) * 10;
    const py = y1 + (y2 - y1) * u + (rnd(seed, i + 30) - 0.5) * 10;
    const fl = 0.5 + 0.5 * Math.sin(t * 30 + i * 2.1 + seed);
    g.fillStyle(col(fl > 0.6 ? FRIC.sparkHot : FRIC.spark), a * fl);
    g.fillCircle(px, py, 1 + fl);
    if (fl > 0.8) {
      const ang = rnd(seed, i + 60) * TAU;
      g.lineStyle(1, col(FRIC.spark), a * 0.8);
      g.lineBetween(px, py, px + Math.cos(ang) * 5, py + Math.sin(ang) * 5 - 2);
    }
  }
}

/** Speed lines behind a dash. */
export function drawDashLines(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, x: number, y: number, ang: number, a: number): void {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  for (let i = -2; i <= 2; i++) {
    const off = i * 7;
    const len = 26 + (2 - Math.abs(i)) * 10;
    g.lineStyle(1.4, col(i === 0 ? FRIC.sparkHot : FRIC.spark), a * (1 - Math.abs(i) * 0.2));
    g.lineBetween(x - c * 16 - s * off, y - s * 16 + c * off, x - c * (16 + len) - s * off, y - s * (16 + len) + c * off);
  }
}

/** A burst of radiating sparks and a shock ring (the wall-grind's corner, the flip's landing). */
export function drawBurst(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  g.fillStyle(col(FRIC.sparkHot), 0.6 * a * a);
  g.fillCircle(x, y, r * 0.35 * (1 - k * 0.5));
  g.lineStyle(4 * a + 1, col(FRIC.sparkOrange), a);
  g.strokeCircle(x, y, r * (0.3 + k * 0.7));
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * TAU + rnd(seed, i) * 0.3;
    const d1 = r * (0.15 + k * 0.7);
    const d2 = d1 + 10 + rnd(seed, i + 20) * 18;
    g.lineStyle(1.4, col(i % 4 ? FRIC.spark : FRIC.sparkHot), a);
    g.lineBetween(x + Math.cos(ang) * d1, y + Math.sin(ang) * d1, x + Math.cos(ang) * d2, y + Math.sin(ang) * d2);
  }
}

/** A Figure 8 ghost: a smeared, fading charcoal orb with a spark rim. */
export function drawBlurGhost(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, x: number, y: number, a: number): void {
  g.fillStyle(col(FRIC.coal), 0.35 * a);
  g.fillCircle(x, y, 18);
  g.lineStyle(1.5, col(FRIC.spark), 0.55 * a);
  g.strokeCircle(x, y, 18);
  g.fillStyle(col(FRIC.bandana), 0.4 * a);
  g.fillRect(x - 10, y + 2, 20, 5);
}

/** The figure-8 path itself, scored into the floor as it is traced. */
export function drawEightTrace(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, pts: { x: number; y: number }[], a: number): void {
  if (pts.length < 2) return;
  g.lineStyle(5, col(FRIC.sparkOrange), 0.25 * a);
  g.strokePoints(pts.map((p) => new Phaser.Geom.Point(p.x, p.y)), false);
  g.lineStyle(1.6, col(FRIC.sparkHot), 0.8 * a);
  g.strokePoints(pts.map((p) => new Phaser.Geom.Point(p.x, p.y)), false);
}

// ── The Final Fault ─────────────────────────────────────────────────────────

/**
 * The transform boundary: a jagged black crack down the arena. `k` 0…1 is the build — black,
 * then glowing redder and redder with sparks spitting off it. Once `slipped`, the two plates
 * have shifted (`shift` px along the line) and it glows a dull magma red as a riding lane.
 */
export function drawFault(
  g: Phaser.GameObjects.Graphics, col: FrictionColorFn, x: number, top: number, bottom: number,
  k: number, slipped: boolean, shift: number, t: number, seed: number, fade: number,
): void {
  const segs = 26;
  const pts: Phaser.Geom.Point[] = [];
  for (let i = 0; i <= segs; i++) {
    const y = top + ((bottom - top) * i) / segs;
    const jag = (rnd(seed, i) - 0.5) * 16;
    pts.push(new Phaser.Geom.Point(x + jag, y));
  }
  const heat = slipped ? 0.75 + 0.25 * Math.sin(t * 4) : k;
  const glowCol = Phaser.Display.Color.GetColor(Math.round(80 + 175 * heat), Math.round(20 + 40 * heat), 10);
  // The shoulders of the plates: shaded strips either side, offset after the slip.
  if (slipped) {
    g.fillStyle(col(0x000000), 0.18 * fade);
    g.fillRect(x - 34, top, 26, bottom - top);
    g.fillStyle(col(0xffffff), 0.05 * fade);
    g.fillRect(x + 8, top, 26, bottom - top);
    // Offset scratch marks across the plates show they've moved.
    g.lineStyle(1.2, col(FRIC.scratch), 0.6 * fade);
    for (let y = top + 20; y < bottom; y += 46) {
      g.lineBetween(x - 34, y, x - 8, y);
      g.lineBetween(x + 8, y + shift, x + 34, y + shift);
    }
  }
  // Glow.
  g.lineStyle(18 + heat * 10, glowCol, (0.12 + 0.25 * heat) * fade);
  g.strokePoints(pts, false);
  g.lineStyle(7, glowCol, (0.35 + 0.45 * heat) * fade);
  g.strokePoints(pts, false);
  // The black crack.
  g.lineStyle(3.5, col(FRIC.fault), fade);
  g.strokePoints(pts, false);
  // A hot seam inside it.
  if (heat > 0.3) {
    g.lineStyle(1.2, col(FRIC.sparkHot), (heat - 0.3) * fade);
    g.strokePoints(pts, false);
  }
  // Branch cracks.
  g.lineStyle(1.5, col(FRIC.fault), 0.8 * fade);
  for (let i = 2; i < segs; i += 4) {
    const p = pts[i];
    const dir = rnd(seed, i + 100) < 0.5 ? -1 : 1;
    const l = 10 + rnd(seed, i + 200) * 18 * (0.5 + k * 0.5);
    g.lineBetween(p.x, p.y, p.x + dir * l, p.y + (rnd(seed, i + 300) - 0.5) * 16);
  }
}

/** The moment of the slip: a shock front racing out from the fault. */
export function drawSlipShock(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, x: number, top: number, bottom: number, k: number, w: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  const d = k * w * 0.5;
  g.lineStyle(10 * a + 2, col(FRIC.ember), 0.5 * a);
  g.lineBetween(x - d, top, x - d, bottom);
  g.lineBetween(x + d, top, x + d, bottom);
  g.fillStyle(col(FRIC.sparkHot), 0.25 * a * a);
  g.fillRect(x - 20, top, 40, bottom - top);
}

/** A tossed victim: dust kicked up and little impact stars. */
export function drawTossed(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, x: number, y: number, t: number, a: number): void {
  for (let i = 0; i < 3; i++) {
    const ang = t * 7 + (i * TAU) / 3;
    const px = x + Math.cos(ang) * 22;
    const py = y - 26 + Math.sin(ang) * 6;
    g.fillStyle(col(FRIC.spark), a);
    g.fillTriangle(px, py - 3, px - 2.5, py + 2, px + 2.5, py + 2);
  }
  g.fillStyle(col(0x7a6a5a), 0.3 * a);
  g.fillEllipse(x + Math.sin(t * 20) * 6, y + 20, 34, 9);
}

/** A momentum gauge under a skater's feet: a thin arc that fills and heats. */
export function drawMomentumArc(g: Phaser.GameObjects.Graphics, col: FrictionColorFn, x: number, y: number, m: number, a: number): void {
  if (m <= 0.02) return;
  const start = Math.PI * 0.15;
  const end = Math.PI * 0.85;
  g.lineStyle(3, col(FRIC.coalDeep), 0.5 * a);
  g.beginPath();
  g.arc(x, y, 30, start, end);
  g.strokePath();
  g.lineStyle(2, col(m > 0.85 ? FRIC.sparkHot : m > 0.5 ? FRIC.spark : FRIC.sparkOrange), 0.85 * a);
  g.beginPath();
  g.arc(x, y, 30, end - (end - start) * m, end);
  g.strokePath();
}
