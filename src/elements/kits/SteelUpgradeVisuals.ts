import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { GUN, RAM, ROCKET } from './SteelParts';
import { Paint, STL, Sheen, SteelColorFn, TurretView, quad, rnd, rot } from './SteelVisuals';

/**
 * Steel's upgrades and mastery: what is bolted onto a turret besides its guns (rocket racks, the Destroyer's plough,
 * the shotgun, the flamethrower), the Mecha it can stand on, Bashers' bumper, the marks Tinker leaves, and the
 * shields. `drawTurret` calls these; the kit calls the ones that are not part of a turret.
 */

type G = Phaser.GameObjects.Graphics;

const poly = (g: G, x: number, y: number, a: number, pts: [number, number][]): void => {
  g.fillPoints(pts.map(([u, v]) => { const [px, py] = rot(x, y, a, u, v); return new Phaser.Geom.Point(px, py); }), true);
};

// ── Punisher ─────────────────────────────────────────────────────────────────

/** A rack of `n` rocket tubes. `u` is how far along the aim its middle sits; `loaded` 0…1 slides the rockets forward. */
function drawRack(g: G, col: SteelColorFn, p: Paint, x: number, y: number, a: number, u: number, n: number, size: number, loaded: number, recoil: number): void {
  const len = 13 * size, pitch = 7.2 * size, half = (n * pitch) / 2 + 1.5;
  const back = u - recoil * 1.6;
  g.fillStyle(p.bodyDark, 1);
  quad(g, x, y, a, back - len - 1, back + len + 1, -half - 1, half + 1);
  g.fillStyle(p.body, 1);
  quad(g, x, y, a, back - len, back + len, -half, half);
  g.fillStyle(p.bodyLit, 0.6);
  quad(g, x, y, a, back - len, back + len, -half, -half + 1.8);
  // A red band, and hazard ticks down the rear.
  g.fillStyle(col(STL.red), 1);
  quad(g, x, y, a, back - len * 0.35, back - len * 0.1, -half, half);
  g.fillStyle(col(STL.hazard), 1);
  for (let i = 0; i < n + 1; i++) quad(g, x, y, a, back - len, back - len + 2.4, -half + i * pitch, -half + i * pitch + 2.4);
  for (let i = 0; i < n; i++) {
    const v = -half + 1.5 + pitch * (i + 0.5);
    g.fillStyle(0x060606, 1);
    quad(g, x, y, a, back + len * 0.1, back + len + 2, v - pitch * 0.36, v + pitch * 0.36);
    if (loaded <= 0.15) continue;
    const nose = back + len * (0.2 + 0.95 * loaded);
    g.fillStyle(col(STL.steelLit), 1);
    quad(g, x, y, a, back + len * 0.1, nose, v - pitch * 0.24, v + pitch * 0.24);
    g.fillStyle(col(STL.red), 1);
    poly(g, x, y, a, [[nose, v - pitch * 0.28], [nose + 5 * size, v], [nose, v + pitch * 0.28]]);
  }
}

// ── Destroyer ────────────────────────────────────────────────────────────────

/** A steel plough on the front, toothed, with two pistons behind it. `wind` pulls it back, `charge` throws it forward. */
function drawPlough(g: G, col: SteelColorFn, p: Paint, v: TurretView, r: number): void {
  const a = v.aim, w = r * 1.02, out = r * 0.95 - v.wind * 6 + v.charge * 7;
  g.fillStyle(col(STL.steel), 1);
  for (const s of [-1, 1]) quad(g, v.x, v.y, a, r * 0.3, out, s * w * 0.45 - 1.8, s * w * 0.45 + 1.8);
  g.fillStyle(p.bodyDark, 1);
  poly(g, v.x, v.y, a, [[out - 3, -w - 2], [out + 4, -w - 3], [out + 9, 0], [out + 4, w + 3], [out - 3, w + 2], [out + 1, 0]]);
  g.fillStyle(col(STL.red), 1);
  poly(g, v.x, v.y, a, [[out - 1, -w], [out + 3.4, -w - 1], [out + 7.4, 0], [out + 3.4, w + 1], [out - 1, w], [out + 2.6, 0]]);
  // Teeth.
  const n = 3 + v.tier;
  for (let i = 0; i < n; i++) {
    const q = (i + 0.5) / n * 2 - 1, u = out + 7 - Math.abs(q) * 4;
    g.fillStyle(col(STL.steelLit), 1);
    poly(g, v.x, v.y, a, [[u - 1, q * w - 3], [u + 7 + v.tier, q * w], [u - 1, q * w + 3]]);
    g.fillStyle(col(STL.gun), 0.8);
    poly(g, v.x, v.y, a, [[u - 1, q * w + 0.4], [u + 7 + v.tier, q * w], [u - 1, q * w + 3]]);
  }
}

/** The Destroyer's own engine block: exhausts that glow as it rears back. */
function drawEngine(g: G, col: SteelColorFn, p: Paint, v: TurretView, r: number): void {
  const a = v.aim, hot = Math.max(v.wind, v.charge);
  g.fillStyle(p.bodyDark, 1);
  quad(g, v.x, v.y, a, -r * 0.55, r * 0.4, -r * 0.5, r * 0.5);
  g.fillStyle(p.body, 1);
  quad(g, v.x, v.y, a, -r * 0.48, r * 0.34, -r * 0.42, r * 0.42);
  // Cylinder heads.
  for (let i = 0; i < Math.min(4, 1 + v.tier); i++) for (const s of [-1, 1]) {
    const u = -r * 0.36 + i * r * 0.2;
    g.fillStyle(col(STL.steel), 1);
    quad(g, v.x, v.y, a, u, u + r * 0.13, s * r * 0.24 - 2.2, s * r * 0.24 + 2.2);
  }
  for (const s of [-1, 1]) {
    const [ex, ey] = rot(v.x, v.y, a, -r * 0.72, s * r * 0.34);
    g.fillStyle(col(STL.gunDark), 1);
    quad(g, v.x, v.y, a, -r * 0.78, -r * 0.4, s * r * 0.34 - 2.6, s * r * 0.34 + 2.6);
    g.fillStyle(col(STL.flame), 0.35 + 0.65 * hot);
    g.fillCircle(ex, ey, 2 + hot * 2);
    if (hot > 0.05) {
      const len = (8 + 16 * v.charge) * hot * (0.8 + 0.2 * Math.sin(v.t * 50 + s));
      g.fillStyle(col(STL.flame), 0.7 * hot);
      poly(g, ex, ey, a + Math.PI, [[0, -3], [len, 0], [0, 3]]);
    }
  }
  g.fillStyle(STL.laser, 0.6 + 0.4 * hot);
  g.fillCircle(...rot(v.x, v.y, a, r * 0.18, 0), 2.2 + hot);
}

/** Destroyer + guns: two fat flared barrels. */
function drawShotgun(g: G, col: SteelColorFn, p: Paint, v: TurretView, r: number, recoil: number): void {
  const a = v.aim, w = 3 + v.tier * 0.6, L = r + 5 - recoil;
  for (const s of [-1, 1]) {
    const o = s * (w + 0.8);
    g.fillStyle(p.bodyDark, 1);
    quad(g, v.x, v.y, a, 0, L, o - w, o + w);
    g.fillStyle(col(STL.steel), 1);
    quad(g, v.x, v.y, a, 2, L, o - w * 0.7, o - w * 0.1);
    g.fillStyle(col(STL.gun), 1);
    poly(g, v.x, v.y, a, [[L - 4, o - w], [L + 3, o - w * 1.35], [L + 3, o + w * 1.35], [L - 4, o + w]]);
    g.fillStyle(0x060606, 1);
    quad(g, v.x, v.y, a, L + 1, L + 3, o - w, o + w);
  }
  // A wooden pump under them, and shells on a belt.
  g.fillStyle(col(STL.wood), 1);
  quad(g, v.x, v.y, a, r * 0.35 - recoil * 2, r * 0.7 - recoil * 2, -w * 1.5, w * 1.5);
  g.fillStyle(col(STL.red), 1);
  for (let i = 0; i < 4; i++) quad(g, v.x, v.y, a, -r * 0.5 + i * 3.6, -r * 0.5 + i * 3.6 + 2.4, r * 0.3, r * 0.3 + 5);
  g.fillStyle(col(STL.hazard), 1);
  for (let i = 0; i < 4; i++) quad(g, v.x, v.y, a, -r * 0.5 + i * 3.6, -r * 0.5 + i * 3.6 + 2.4, r * 0.3 + 4, r * 0.3 + 5.6);
}

/** Destroyer + rockets: two fuel tanks feeding a nozzle with a pilot light. */
function drawFlamer(g: G, col: SteelColorFn, p: Paint, v: TurretView, r: number, off: number): void {
  const a = v.aim, L = r + 7;
  for (const s of [-1, 1]) {
    const [tx, ty] = rot(v.x, v.y, a, -r * 0.3, off + s * 5.6);
    g.fillStyle(col(STL.gunDark), 1);
    quad(g, tx, ty, a, -7.5, 7.5, -4.6, 4.6);
    g.fillStyle(col(STL.red), 1);
    quad(g, tx, ty, a, -6.5, 6.5, -3.7, 3.7);
    g.fillStyle(0xffffff, 0.45);
    quad(g, tx, ty, a, -6.5, 6.5, -3, -1.8);
    g.fillStyle(col(STL.hazard), 1);
    quad(g, tx, ty, a, -1.2, 1.2, -3.7, 3.7);
  }
  g.fillStyle(p.bodyDark, 1);
  quad(g, v.x, v.y, a, 2, L, off - 3, off + 3);
  g.fillStyle(col(STL.steel), 1);
  quad(g, v.x, v.y, a, 4, L, off - 2, off - 0.4);
  g.fillStyle(col(STL.gun), 1);
  poly(g, v.x, v.y, a, [[L - 3, off - 3], [L + 4, off - 5.4], [L + 4, off + 5.4], [L - 3, off + 3]]);
  const fl = 0.7 + 0.3 * Math.sin(v.t * 31 + v.seed);
  g.fillStyle(STL.flame, 0.9);
  g.fillCircle(...rot(v.x, v.y, a, L + 5, off), 2.4 * fl);
  g.fillStyle(STL.flameHot, 1);
  g.fillCircle(...rot(v.x, v.y, a, L + 5, off), 1.2 * fl);
}

/** Everything on the ring that is not the plain guns. Returns true when it has drawn all there is, guns included. */
export function drawArms(g: G, col: SteelColorFn, main: Paint, armour: Paint, v: TurretView, r: number, recoil: number): boolean {
  if (!v.arms) return true;
  if (v.arms & RAM) {
    drawPlough(g, col, armour, v, r);
    if (v.arms === RAM) { drawEngine(g, col, main, v, r); return true; }
    if (v.arms & ROCKET) drawFlamer(g, col, main, v, r, v.arms & GUN ? r * 0.55 : 0);
    if (v.arms & GUN) drawShotgun(g, col, main, v, r, recoil);
    return true;
  }
  if (v.arms === ROCKET) { drawRack(g, col, main, v.x, v.y, v.aim, 2, v.tier, 0.78 + r * 0.014, v.loaded, recoil); return true; }
  return false;
}

/** Guns and rockets in one package: a small rack over the guns, toward the back. */
export function drawTopRack(g: G, col: SteelColorFn, armour: Paint, v: TurretView, r: number): void {
  drawRack(g, col, armour, v.x, v.y - 3, v.aim, -r * 0.42, v.tier, 0.56 + r * 0.006, v.loaded, 0);
}

// ── Bashers ──────────────────────────────────────────────────────────────────

/** The bumper a Bashers booster wears in front: a ribbed bar in hazard stripes on two struts. */
export function drawBumper(g: G, col: SteelColorFn, v: TurretView, r: number): void {
  if (!v.booster) return;
  const a = v.booster.ang, al = v.booster.fade, w = r * 1.05, u = r + 5;
  g.fillStyle(col(STL.steel), al);
  for (const s of [-1, 1]) quad(g, v.x, v.y, a, r * 0.5, u, s * w * 0.5 - 1.4, s * w * 0.5 + 1.4);
  g.fillStyle(col(STL.grease), al);
  poly(g, v.x, v.y, a, [[u - 5, -w - 2], [u + 2, -w], [u + 6, -w * 0.5], [u + 6, w * 0.5], [u + 2, w], [u - 5, w + 2], [u - 5, w - 2], [u, w * 0.5], [u, -w * 0.5], [u - 5, -w + 2]]);
  for (let i = 0; i < 4; i++) {
    const q = -w * 0.5 + (i + 0.1) * w / 4;
    g.fillStyle(col(i % 2 ? STL.red : STL.hazard), al);
    quad(g, v.x, v.y, a, u + 1, u + 5, q, q + w / 4 - 0.6);
  }
}

// ── Mecha ────────────────────────────────────────────────────────────────────

/** The Mecha's legs and hull. `r` is the whole machine's; a merged turret's ring and guns are drawn over it. */
export function drawMecha(g: G, v: TurretView, r: number): void {
  const a = v.aim, step = v.moving ? Math.sin(v.legT * 5) : 0;
  for (const s of [-1, 1]) {
    // Hip, a backward knee, and a broad three-toed foot that lifts as it steps.
    const st = step * s, hx = v.x + s * r * 0.62, hy = v.y + r * 0.12;
    const kx = v.x + s * r * 1.18, ky = v.y + r * 0.1 - 7 - Math.max(0, st) * 4;
    const fx = v.x + s * r * 1.08, fy = v.y + r * 0.95 + st * 3 - Math.max(0, st) * 3;
    g.lineStyle(9, 0x08090a, 1); g.lineBetween(hx, hy, kx, ky); g.lineBetween(kx, ky, fx, fy);
    g.lineStyle(5.4, STL.blackLit, 1); g.lineBetween(hx, hy, kx, ky); g.lineBetween(kx, ky, fx, fy);
    g.lineStyle(1.6, STL.red, 1); g.lineBetween(kx - 1, ky + 3, fx - 1, fy - 5);
    g.fillStyle(0x08090a, 1); g.fillCircle(kx, ky, 5.6);
    g.fillStyle(0x7a838d, 1); g.fillCircle(kx, ky, 3.6);
    g.fillStyle(0x08090a, 1);
    g.fillPoints([[-9, 4], [-7, -3], [7, -3], [9, 4], [4, 6], [0, 3.6], [-4, 6]].map(([px, py]) => new Phaser.Geom.Point(fx + px, fy + py)), true);
    g.fillStyle(0x585e66, 1);
    g.fillPoints([[-7, 2.6], [-5.4, -1.8], [5.4, -1.8], [7, 2.6]].map(([px, py]) => new Phaser.Geom.Point(fx + px, fy + py)), true);
  }
  // The hull: an eight-sided slab, red trim, vents.
  const oct = (k: number): Phaser.Geom.Point[] => Array.from({ length: 8 }, (_, i) => { const q = TAU * (i + 0.5) / 8; return new Phaser.Geom.Point(v.x + Math.cos(q) * r * k, v.y + Math.sin(q) * r * k * 0.94); });
  g.fillStyle(0x050506, 1); g.fillPoints(oct(1.02), true);
  g.fillStyle(STL.red, 1); g.fillPoints(oct(0.95), true);
  g.fillStyle(STL.black, 1); g.fillPoints(oct(0.88), true);
  g.fillStyle(STL.blackLit, 1);
  g.fillPoints([[-0.72, -0.34], [-0.36, -0.72], [0.36, -0.72], [0.72, -0.34], [0.5, -0.24], [-0.5, -0.24]].map(([px, py]) => new Phaser.Geom.Point(v.x + px * r, v.y + py * r)), true);
  g.fillStyle(0x585e66, 1);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) g.fillRect(v.x + s * r * 0.52 - 4, v.y + r * 0.2 + i * 4, 8, 1.6);
  // The visor, always on its target.
  const [vx, vy] = rot(v.x, v.y, a, r * 0.72, 0);
  g.fillStyle(0x050506, 1); quad(g, vx, vy, a, -4, 5, -r * 0.34, r * 0.34);
  g.fillStyle(STL.laser, 0.75 + 0.25 * Math.sin(v.t * 5)); quad(g, vx, vy, a, 0.6, 3.4, -r * 0.26, r * 0.26);
  if (v.arms) return;
  // Alone: an arm cannon on each shoulder, and a socket on top waiting for a turret.
  const k = v.flash * 3;
  for (const s of [-1, 1]) {
    g.fillStyle(0x050506, 1); quad(g, v.x, v.y, a, -8 - k, 24 - k, s * 15 - 5.4, s * 15 + 5.4);
    g.fillStyle(STL.blackLit, 1); quad(g, v.x, v.y, a, -7 - k, 15 - k, s * 15 - 4.2, s * 15 + 4.2);
    g.fillStyle(0x7a838d, 1); quad(g, v.x, v.y, a, 19 - k, 24 - k, s * 15 - 5, s * 15 + 5);
    g.fillStyle(STL.red, 1); quad(g, v.x, v.y, a, 2 - k, 4.4 - k, s * 15 - 4.2, s * 15 + 4.2);
  }
  g.fillStyle(0x050506, 1); g.fillCircle(v.x, v.y, 8);
  g.lineStyle(1.6, STL.red, 0.5 + 0.5 * Math.sin(v.t * 4)); g.strokeCircle(v.x, v.y, 6);
  g.fillStyle(0x585e66, 1); for (let i = 0; i < 4; i++) g.fillCircle(v.x + Math.cos(i * TAU / 4) * 3.4, v.y + Math.sin(i * TAU / 4) * 3.4, 1.1);
}

/** The Mecha's own crate: twice the size, chained under two canopies. */
export function drawMechaCrate(ag: G, gg: G, x: number, y: number, fall: number, open: number, t: number, seed: number): void {
  const h = (1 - fall) * 320, cx = x + Math.sin(t * 1.8 + seed) * 8 * (1 - fall), cy = y - h, s = 23;
  gg.fillStyle(0x000000, 0.15 + 0.3 * fall); gg.fillEllipse(x, y + 14, 34 + 30 * fall, 12 + 10 * fall);
  if (fall < 1) {
    gg.lineStyle(2, STL.laser, 0.6);
    const q = 38 - 12 * fall;
    for (let i = 0; i < 4; i++) { gg.beginPath(); gg.arc(x, y, q, i * TAU / 4 + t, i * TAU / 4 + t + 1); gg.strokePath(); }
    for (const d of [-22, 22]) {
      const px = cx + d, py = cy - 74;
      ag.lineStyle(1, 0x2a2a2a, 0.9); for (const e of [-22, 0, 22]) ag.lineBetween(px + e, py + 4, cx + d * 0.7, cy - s);
      ag.fillStyle(0x08090a, 1); ag.slice(px, py + 6, 29, Math.PI, 0); ag.fillPath();
      ag.fillStyle(STL.red, 1); ag.slice(px, py + 6, 28, Math.PI * 1.36, Math.PI * 1.64); ag.fillPath();
    }
  }
  if (open >= 1) return;
  const tip = open * 18, al = 1 - open * 0.7;
  ag.fillStyle(0x050506, al); ag.fillRect(cx - s - tip - 1, cy - s - 1, s * 2 + tip * 2 + 2, s * 2 + tip + 2);
  ag.fillStyle(STL.blackLit, al); ag.fillRect(cx - s - tip, cy - s, s * 2 + tip * 2, s * 2 + tip);
  ag.fillStyle(STL.black, al); for (let i = 0; i < 4; i++) ag.fillRect(cx - s - tip, cy - s + 2 + i * 11.5, s * 2 + tip * 2, 8.6);
  ag.fillStyle(STL.hazard, al); for (let i = 0; i < 5; i++) ag.fillTriangle(cx - s + i * 9.6, cy + s, cx - s + i * 9.6 + 5, cy + s - 6, cx - s + i * 9.6 + 9.6, cy + s);
  ag.lineStyle(2.4, 0x7a838d, al); ag.lineBetween(cx - s, cy - s, cx + s, cy + s); ag.lineBetween(cx + s, cy - s, cx - s, cy + s);
  ag.fillStyle(STL.red, al); ag.fillCircle(cx, cy, 7);
  ag.fillStyle(0x050506, al); ag.fillRect(cx - 4, cy - 1.6, 8, 3.2);
}

// ── Tinker ───────────────────────────────────────────────────────────────────

/** What the work leaves behind: patch plates, then bolted corner armour, then a glowing coil and steam. */
export function drawTinkerMarks(g: G, col: SteelColorFn, v: TurretView, r: number): void {
  if (v.tinker >= 1) {
    const x = v.x - r * 0.72, y = v.y + r * 0.34;
    g.fillStyle(col(STL.steel), 1); g.fillRect(x - 4, y - 3, 8, 6);
    g.fillStyle(col(STL.gunDark), 1); for (const [dx, dy] of [[-3, -2], [3, -2], [3, 2], [-3, 2]]) g.fillCircle(x + dx, y + dy, 0.8);
  }
  if (v.tinker >= 2) {
    const q = r * 0.86;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const cx = v.x + sx * q, cy = v.y + sy * q;
      g.fillStyle(col(STL.gunDark), 1); g.fillTriangle(cx + sx * 3, cy + sy * 3, cx - sx * 9, cy + sy * 3, cx + sx * 3, cy - sy * 9);
      g.fillStyle(col(STL.steelLit), 1); g.fillTriangle(cx + sx * 1.8, cy + sy * 1.8, cx - sx * 6, cy + sy * 1.8, cx + sx * 1.8, cy - sy * 6);
    }
  }
  if (v.tinker < 3) return;
  const heat = 0.6 + 0.4 * Math.sin(v.t * 13 + v.seed);
  g.lineStyle(3.4, col(STL.flame), 0.25 * heat); g.strokeCircle(v.x, v.y, r * 0.66);
  g.lineStyle(1.5, col(STL.flameHot), 0.9 * heat); g.strokeCircle(v.x, v.y, r * 0.66);
  for (let i = 0; i < 2; i++) {
    const k = (v.t * 0.9 + i * 0.5 + v.seed) % 1, s = i ? 1 : -1;
    g.fillStyle(0xe8e8e8, 0.4 * (1 - k)); g.fillCircle(v.x + s * r * 0.7 + Math.sin(k * 5) * 2, v.y - r * 0.5 - k * 18, 2 + k * 4);
  }
}

/** The second of work: a progress ring in three parts (the stage it will reach lit), and sparks off the wrench. */
export function drawTinker(g: G, col: SteelColorFn, x: number, y: number, r: number, k: number, stage: number, t: number): void {
  const R = r + 11;
  for (let i = 0; i < 3; i++) {
    const a0 = -Math.PI / 2 + i * TAU / 3 + 0.08, span = TAU / 3 - 0.16, on = i < stage - 1 ? 1 : i === stage - 1 ? k : 0;
    g.lineStyle(5, 0x000000, 0.45); g.beginPath(); g.arc(x, y, R, a0, a0 + span); g.strokePath();
    if (on <= 0) continue;
    g.lineStyle(3, col([STL.oliveLit, STL.steelLit, STL.flame][i]), 1); g.beginPath(); g.arc(x, y, R, a0, a0 + span * on); g.strokePath();
  }
  const beat = Math.floor(t * 7), p = (t * 7) % 1;
  for (let i = 0; i < 7; i++) {
    const a = rnd(beat, i) * TAU, d = r * 0.4 + p * (10 + rnd(beat, i + 9) * 16);
    g.lineStyle(1.6, i % 2 ? STL.flameHot : col(STL.flame), 1 - p);
    g.lineBetween(x + Math.cos(a) * d, y + Math.sin(a) * d + p * p * 8, x + Math.cos(a) * (d + 5), y + Math.sin(a) * (d + 5) + p * p * 8);
  }
}

// ── Shots ────────────────────────────────────────────────────────────────────

/** The flamethrower's cone: tongues that run down it, white at the nozzle, smoke at the end. */
export function drawFlame(g: G, col: SteelColorFn, x: number, y: number, a: number, r: number, reach: number, half: number, t: number, seed: number): void {
  const [ox, oy] = rot(x, y, a, r + 8, 0), L = reach - r - 8;
  for (let i = 0; i < 20; i++) {
    const k = (t * 2.6 + i / 20 + rnd(seed, i) * 0.05) % 1, turn = a + (rnd(seed, i + 30) - 0.5) * 2 * half * 0.86 + Math.sin(t * 15 + i) * 0.05;
    const d = k * L, sz = 3 + k * (L * 0.13);
    g.fillStyle(k > 0.82 ? 0x3a3530 : col(k > 0.45 ? 0xe8501a : STL.flame), (1 - k) * 0.55 + 0.12);
    g.fillCircle(ox + Math.cos(turn) * d, oy + Math.sin(turn) * d, sz);
  }
  for (let i = 0; i < 5; i++) {
    const q = (i / 4 - 0.5) * half * 1.3, len = L * (0.42 + 0.2 * Math.sin(t * 29 + i * 2.1));
    g.fillStyle(i === 2 ? STL.flameHot : col(STL.flame), 0.75);
    poly(g, ox, oy, a + q, [[0, -2.6], [len * 0.5, -len * 0.07], [len, 0], [len * 0.5, len * 0.07], [0, 2.6]]);
  }
}

/** A rocket coming straight down, and the marker where it lands. `k` 0…1 until it does. */
export function drawMortar(ag: G, gg: G, col: SteelColorFn, x: number, y: number, r: number, k: number, sheen: Sheen): void {
  const c = sheen === 'plain' ? col(STL.red) : STL.laser;
  gg.fillStyle(c, 0.08 + 0.14 * k); gg.fillCircle(x, y, r);
  gg.lineStyle(2, c, 0.75); gg.strokeCircle(x, y, r);
  gg.lineStyle(1.4, c, 0.9); gg.strokeCircle(x, y, r * (1 - k));
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4; gg.lineBetween(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)); }
  const down = Phaser.Math.Clamp((k - 0.55) / 0.45, 0, 1);
  if (down <= 0) return;
  const ry = y - (1 - down) * 420;
  for (let i = 1; i < 6; i++) { ag.fillStyle(0x9a9a9a, 0.34 - i * 0.05); ag.fillCircle(x + Math.sin(i * 2 + k * 9) * 2, ry - 12 - i * 9, 2.6 + i); }
  ag.fillStyle(col(STL.flame), 0.95); ag.fillTriangle(x - 4, ry - 10, x + 4, ry - 10, x, ry - 24);
  ag.fillStyle(sheen === 'plain' ? col(STL.olive) : STL.black, 1); ag.fillRect(x - 3.6, ry - 11, 7.2, 15);
  ag.fillStyle(col(STL.hazard), 1); ag.fillRect(x - 3.6, ry - 4, 7.2, 2.4);
  ag.fillStyle(col(STL.red), 1); ag.fillTriangle(x - 3.6, ry + 4, x + 3.6, ry + 4, x, ry + 12); ag.fillTriangle(x - 3.6, ry - 11, x - 8, ry - 14, x - 3.6, ry - 4); ag.fillTriangle(x + 3.6, ry - 11, x + 8, ry - 14, x + 3.6, ry - 4);
}

// ── Shield Force ─────────────────────────────────────────────────────────────

/** A dome of riveted hexagons. It clears and cracks as it wears down. */
export function drawShieldBubble(ag: G, gg: G, col: SteelColorFn, x: number, y: number, r: number, frac: number, hit: number, t: number, seed: number): void {
  const c = col(0x9fc2e0), lit = col(0xe6f4ff), worn = 1 - frac;
  gg.fillStyle(c, 0.07 + 0.05 * frac); gg.fillCircle(x, y, r);
  ag.fillStyle(lit, 0.05 + 0.25 * hit); ag.fillCircle(x, y, r);
  // Hexagons just inside the rim.
  const n = Math.max(6, Math.round(r / 5)), turn = t * 0.25 + seed;
  for (let i = 0; i < n; i++) {
    if (rnd(seed, i) < worn * 0.9) continue;
    const a = turn + i * TAU / n, hx = x + Math.cos(a) * r * 0.86, hy = y + Math.sin(a) * r * 0.86, s = Math.min(8, r * 0.17);
    const pts = Array.from({ length: 6 }, (_, j) => new Phaser.Geom.Point(hx + Math.cos(a + j * TAU / 6) * s, hy + Math.sin(a + j * TAU / 6) * s));
    ag.fillStyle(c, 0.12 + 0.3 * hit); ag.fillPoints(pts, true);
    ag.lineStyle(1, lit, 0.35 + 0.4 * hit); ag.strokePoints(pts, true, true);
  }
  ag.lineStyle(3.4, c, 0.28 + 0.3 * hit); ag.strokeCircle(x, y, r);
  ag.lineStyle(1.4, lit, 0.55 + 0.45 * hit); ag.strokeCircle(x, y, r);
  // The light catches it upper left.
  ag.lineStyle(2.6, 0xffffff, 0.5); ag.beginPath(); ag.arc(x, y, r * 0.93, Math.PI * 1.12, Math.PI * 1.42); ag.strokePath();
  for (let i = 0; i < Math.floor(worn * 6); i++) {
    const a = rnd(seed, i + 40) * TAU, b = a + 0.3, m = a - 0.16;
    ag.lineStyle(1.3, 0xffffff, 0.8);
    ag.lineBetween(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r * 0.76, y + Math.sin(b) * r * 0.76);
    ag.lineBetween(x + Math.cos(b) * r * 0.76, y + Math.sin(b) * r * 0.76, x + Math.cos(m) * r * 0.55, y + Math.sin(m) * r * 0.55);
  }
}

/** It shatters: the plates fly out. */
export function drawShatter(g: G, col: SteelColorFn, x: number, y: number, r: number, k: number): void {
  if (k >= 1) return;
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU + rnd(r, i), d = r * (0.9 + k * (0.5 + rnd(r, i + 7) * 0.5)), s = (3 + rnd(r, i + 3) * 5) * (1 - k * 0.5), q = a + k * 5;
    g.fillStyle(i % 3 ? col(0x9fc2e0) : 0xffffff, 0.85 * (1 - k));
    g.fillTriangle(x + Math.cos(a) * d + Math.cos(q) * s, y + Math.sin(a) * d + Math.sin(q) * s, x + Math.cos(a) * d + Math.cos(q + 2.2) * s, y + Math.sin(a) * d + Math.sin(q + 2.2) * s, x + Math.cos(a) * d + Math.cos(q + 4) * s * 0.7, y + Math.sin(a) * d + Math.sin(q + 4) * s * 0.7);
  }
  g.lineStyle(2, 0xffffff, 0.6 * (1 - k)); g.strokeCircle(x, y, r * (1 + k * 0.4));
}
