import Phaser from 'phaser';
import { TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from './ElementVisuals';
import { GUNPOWDER, GunpowderColorFn, mixColor, musket, shako, smokePuff } from './GunpowderVisuals';

/**
 * Per-frame painters for the Napoleonic half of Gunpowder (the 2026-12-14 revamp): the mortar
 * battery and its shells, the field cannon and its roundshot, the powder soldiers of Fire at
 * Will!, the musket ball, a powder-coated enemy, stun stars and the Self-Destruct glow.
 *
 * Every one of these is drawn into a Graphics the kit owns and clears each frame, because each
 * rides on live state (a barrel's aim, a shell's flight, a soldier's fuse). Colours route through
 * the owner's `tint`. One-shot bursts (muzzle petals, booms, smoke) stay in `GunpowderFx`.
 */

const P = GUNPOWDER;

/** Powder-grey for the soldiers: the same black powder as the clouds they are made of. */
export const POWDER_SOLDIER = 0x5d5662;

function poly(g: Phaser.GameObjects.Graphics, pts: Array<[number, number]>): void {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fillPath();
}

/** Local → world along `ang` at (cx, cy). */
function at(cx: number, cy: number, ang: number, lx: number, ly: number): [number, number] {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [cx + lx * c - ly * s, cy + lx * s + ly * c];
}

// ── Musket ball ─────────────────────────────────────────────────────────────

/** A lead ball on a wake of powder smoke. `trail` is how far behind the smoke reaches. */
export function drawMusketBall(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, ang: number, t: number, trail = 70,
): void {
  const bx = -Math.cos(ang), by = -Math.sin(ang);
  for (let k = 6; k >= 1; k--) {
    const u = k / 6;
    const wob = Math.sin(t * 20 + k) * 2.5 * u;
    smokePuff(g, tint, x + bx * trail * u - by * wob, y + by * trail * u + bx * wob, 2 + 6 * u, k * 1.3 + t, P.smoke, 0.32 * (1 - u) + 0.05);
  }
  g.lineStyle(3, tint(P.blaze), 0.5);
  g.lineBetween(x, y, x + bx * 18, y + by * 18);
  g.fillStyle(tint(P.void), 1);
  g.fillCircle(x, y, 4.6);
  g.fillStyle(tint(P.steel), 1);
  g.fillCircle(x - 1, y - 1, 3.2);
  g.fillStyle(tint(P.chrome), 0.9);
  g.fillCircle(x - 1.6, y - 1.8, 1.2);
}

// ── Mortar ──────────────────────────────────────────────────────────────────

/**
 * A Napoleonic siege mortar: a squat bronze tube on a heavy oak bed, iron-strapped, cocked up at
 * the sky. `ang` turns the bed toward the target; `kick` (0→1) is the recoil just after a shot;
 * `ready` (0→1) glows the touch-hole as the next shot comes due.
 */
export function drawMortar(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn,
  x: number, y: number, ang: number, kick: number, ready: number, t: number, alpha = 1,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const ox = -c * kick * 5, oy = -s * kick * 5 + kick * 2;
  const X = x + ox, Y = y + oy;
  g.fillStyle(tint(P.void), 0.35 * alpha);
  g.fillEllipse(x, y + 10, 46, 16);
  // The bed: two oak cheeks joined by transoms, iron straps and bolt heads.
  g.fillStyle(tint(P.stock), alpha);
  poly(g, [at(X, Y + 4, ang, -17, -12), at(X, Y + 4, ang, 15, -10), at(X, Y + 4, ang, 15, 10), at(X, Y + 4, ang, -17, 12)]);
  g.fillStyle(tint(P.wood), alpha);
  poly(g, [at(X, Y + 2, ang, -16, -11), at(X, Y + 2, ang, 14, -9), at(X, Y + 2, ang, 14, -4), at(X, Y + 2, ang, -16, -5)]);
  poly(g, [at(X, Y + 2, ang, -16, 5), at(X, Y + 2, ang, 14, 4), at(X, Y + 2, ang, 14, 9), at(X, Y + 2, ang, -16, 11)]);
  g.fillStyle(tint(P.char), alpha);
  for (const lx of [-10, 6]) poly(g, [at(X, Y + 2, ang, lx, -11), at(X, Y + 2, ang, lx + 3, -11), at(X, Y + 2, ang, lx + 3, 11), at(X, Y + 2, ang, lx, 11)]);
  g.fillStyle(tint(P.brass), alpha);
  for (const [lx, ly] of [[-13, -8], [-13, 8], [11, -7], [11, 7]]) {
    const p = at(X, Y + 2, ang, lx, ly);
    g.fillCircle(p[0], p[1], 1.4);
  }
  // The tube: a fat bronze barrel raised steeply, so from above it reads as a short squat
  // cylinder whose bore faces the target and the sky.
  const tx = X + c * 4, ty = Y - 6;
  g.fillStyle(tint(mixColor(P.brass, P.stock, 0.35)), alpha);
  g.fillEllipse(tx - c * 3, ty + 4, 24, 20);
  g.fillStyle(tint(P.brass), alpha);
  g.fillEllipse(tx, ty, 22, 18);
  g.fillStyle(tint(P.gold), alpha * 0.55);
  g.fillEllipse(tx - 4, ty - 4, 10, 6);
  // Reinforcing ring and the muzzle lip, then the dark bore.
  g.lineStyle(2, tint(mixColor(P.brass, P.char, 0.4)), alpha);
  g.strokeEllipse(tx + c * 2, ty - 2, 18, 14);
  g.fillStyle(tint(P.void), alpha);
  g.fillEllipse(tx + c * 3, ty - 3, 11, 8);
  g.fillStyle(tint(P.char), alpha);
  g.fillEllipse(tx + c * 3.6, ty - 3.4, 7, 4.6);
  // Dolphins (lifting handles) on the tube.
  g.lineStyle(1.6, tint(P.gold), alpha);
  for (const sd of [-1, 1]) {
    const hx = tx - s * sd * 8, hy = ty + c * sd * 5;
    g.beginPath();
    g.arc(hx, hy, 3, 0, Math.PI, true);
    g.strokePath();
  }
  // Touch-hole: a spark that brightens as the next shot comes due.
  const th = at(tx, ty, ang, -9, 0);
  if (ready > 0.6) {
    const k = (ready - 0.6) / 0.4;
    g.fillStyle(tint(P.ember), alpha * 0.35 * k);
    g.fillCircle(th[0], th[1], 4 + 2 * Math.sin(t * 30));
    g.fillStyle(tint(P.glow), alpha * k);
    g.fillCircle(th[0], th[1], 1.6);
  }
}

/** Where a mortar is aiming: a scorched ring on the ground that closes in as the shell falls. */
export function drawMortarMark(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn,
  x: number, y: number, r: number, k: number, t: number, alpha = 1,
): void {
  g.fillStyle(tint(P.ember), alpha * (0.05 + 0.14 * k));
  g.fillEllipse(x, y, r * 2, r * 1.3);
  g.lineStyle(1.5, tint(P.blaze), alpha * (0.35 + 0.5 * k));
  g.strokeEllipse(x, y, r * 2, r * 1.3);
  const rr = r * (1 - 0.75 * k);
  g.lineStyle(2, tint(P.ember), alpha * (0.3 + 0.6 * k));
  g.strokeEllipse(x, y, rr * 2, rr * 1.3);
  for (let i = 0; i < 4; i++) {
    const a = t * 0.8 + (i * Math.PI) / 2;
    g.lineBetween(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.49, x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 0.68);
  }
}

/** A planned aim (Mortar Battery's re-aim): a dashed ghost ring with crossed lines. */
export function drawAimGhost(g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, r: number, t: number): void {
  g.lineStyle(1.5, tint(P.gold), 0.75);
  const n = 18;
  for (let i = 0; i < n; i += 2) {
    const a0 = (i / n) * TAU + t, a1 = ((i + 1) / n) * TAU + t;
    g.lineBetween(x + Math.cos(a0) * r, y + Math.sin(a0) * r * 0.65, x + Math.cos(a1) * r, y + Math.sin(a1) * r * 0.65);
  }
  g.lineBetween(x - 8, y, x + 8, y);
  g.lineBetween(x, y - 6, x, y + 6);
}

/**
 * A mortar shell in flight: a black iron bomb with a lit fuse, swelling toward the top of its arc.
 * (x, y) is the ground point under it; `h` how high it is, `u` 0→1 along the flight.
 */
export function drawShell(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, h: number, t: number,
): void {
  const sc = 1 + h / 220;
  g.fillStyle(tint(P.void), 0.3 * (1 - Math.min(0.7, h / 300)));
  g.fillEllipse(x, y, 16 / sc, 7 / sc);
  const by = y - h;
  g.fillStyle(tint(P.void), 1);
  g.fillCircle(x, by, 6.5 * sc);
  g.fillStyle(tint(P.char), 1);
  g.fillCircle(x - 1.2 * sc, by - 1.2 * sc, 4.8 * sc);
  g.fillStyle(tint(P.steel), 0.7);
  g.fillCircle(x - 2.4 * sc, by - 2.6 * sc, 1.6 * sc);
  // The fuse spitting sparks.
  const fx = x + 3 * sc, fy = by - 6 * sc;
  g.lineStyle(1.5, tint(P.stock), 1);
  g.lineBetween(x + 1.5 * sc, by - 5 * sc, fx, fy);
  g.fillStyle(tint(P.glow), 0.95);
  g.fillCircle(fx, fy, 1.8 + Math.sin(t * 40) * 0.6);
  for (let k = 0; k < 3; k++) {
    const a = t * 9 + k * 2.1;
    g.fillStyle(tint(k % 2 ? P.blaze : P.gold), 0.7);
    g.fillCircle(fx + Math.cos(a) * 4, fy + Math.sin(a) * 4, 0.9);
  }
}

// ── Cannon ──────────────────────────────────────────────────────────────────

/**
 * A Napoleonic field gun from above: a bronze barrel (cascabel knob, reinforcing rings, swelled
 * muzzle) on a split oak carriage, two big spoked wheels across the axle and the trail dragging
 * behind. `kick` (0→1) rolls it back after a shot; `fade` drops it out once it is spent.
 */
export function drawCannon(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn,
  x: number, y: number, ang: number, kick: number, t: number, alpha = 1, lit = 0,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const X = x - c * kick * 10, Y = y - s * kick * 10;
  g.fillStyle(tint(P.void), 0.3 * alpha);
  g.fillEllipse(x, y + 12, 70, 22);
  // Trail: the long split beam behind the axle.
  g.fillStyle(tint(P.stock), alpha);
  poly(g, [at(X, Y, ang, 6, -7), at(X, Y, ang, -34, -3), at(X, Y, ang, -38, 0), at(X, Y, ang, -34, 3), at(X, Y, ang, 6, 7)]);
  g.fillStyle(tint(P.wood), alpha);
  poly(g, [at(X, Y, ang, 4, -5.5), at(X, Y, ang, -32, -2), at(X, Y, ang, -32, -0.5), at(X, Y, ang, 4, -2)]);
  g.fillStyle(tint(P.char), alpha);
  const ring = at(X, Y, ang, -36, 0);
  g.fillCircle(ring[0], ring[1], 2.4);
  // Wheels: across the axle, seen from above as long spoked ellipses.
  for (const sd of [-1, 1]) {
    const wc = at(X, Y, ang, 2, sd * 15);
    const rot = (t * 2 + sd) % TAU;
    // Rim (thick dark oval) with an iron tyre.
    g.lineStyle(4, tint(P.char), alpha);
    g.strokeEllipse(wc[0], wc[1], 24 * Math.abs(c) + 6 * Math.abs(s), 24 * Math.abs(s) + 6 * Math.abs(c));
    g.lineStyle(2.2, tint(P.wood), alpha);
    g.strokeEllipse(wc[0], wc[1], 22 * Math.abs(c) + 4.5 * Math.abs(s), 22 * Math.abs(s) + 4.5 * Math.abs(c));
    // Spokes, foreshortened along the barrel axis.
    g.lineStyle(1.4, tint(P.wood), alpha);
    for (let k = 0; k < 6; k++) {
      const a = rot + (k * Math.PI) / 3;
      const along = Math.cos(a) * 11, across = Math.sin(a) * 2.5;
      g.lineBetween(wc[0], wc[1], wc[0] + c * along - s * across, wc[1] + s * along + c * across);
    }
    g.fillStyle(tint(P.brass), alpha);
    g.fillCircle(wc[0], wc[1], 2.2);
  }
  // Barrel: knob, breech, reinforce rings, chase, swelled muzzle.
  const B = (lx: number, ly: number): [number, number] => at(X, Y - 3, ang, lx, ly);
  g.fillStyle(tint(mixColor(P.brass, P.stock, 0.3)), alpha);
  poly(g, [B(-14, -6.5), B(30, -4.2), B(30, 4.2), B(-14, 6.5)]);
  g.fillStyle(tint(P.brass), alpha);
  poly(g, [B(-14, -5.5), B(30, -3.4), B(30, 1), B(-14, 1.5)]);
  g.fillStyle(tint(P.gold), alpha * 0.6);
  poly(g, [B(-12, -4.4), B(28, -2.8), B(28, -1.4), B(-12, -2)]);
  const knob = B(-18, 0);
  g.fillStyle(tint(P.brass), alpha);
  g.fillCircle(knob[0], knob[1], 3.2);
  g.lineStyle(2, tint(mixColor(P.brass, P.char, 0.45)), alpha);
  for (const lx of [-8, 4, 16]) {
    const a0 = B(lx, -6), a1 = B(lx, 6);
    g.lineBetween(a0[0], a0[1], a1[0], a1[1]);
  }
  const mz = B(31, 0);
  g.fillStyle(tint(P.brass), alpha);
  g.fillCircle(mz[0], mz[1], 5.4);
  g.fillStyle(tint(P.void), alpha);
  g.fillCircle(mz[0], mz[1], 3);
  // Vent at the breech: lit when the gunner is about to touch it off.
  const vent = B(-10, 0);
  g.fillStyle(tint(P.char), alpha);
  g.fillCircle(vent[0], vent[1], 1.5);
  if (lit > 0) {
    g.fillStyle(tint(P.ember), alpha * 0.4 * lit);
    g.fillCircle(vent[0], vent[1], 5 + Math.sin(t * 34) * 1.5);
    g.fillStyle(tint(P.glow), alpha * lit);
    g.fillCircle(vent[0], vent[1], 2);
  }
}

/** A roundshot: a big black iron ball, a motion streak and a skid of dust behind it. */
export function drawRoundshot(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, ang: number, t: number,
): void {
  const bx = -Math.cos(ang), by = -Math.sin(ang);
  for (let k = 5; k >= 1; k--) {
    const u = k / 5;
    smokePuff(g, tint, x + bx * 60 * u, y + by * 60 * u + 4, 3 + 7 * u, k * 1.7 + t, P.ash, 0.22 * (1 - u) + 0.04);
  }
  g.fillStyle(tint(P.char), 0.4);
  poly(g, [at(x, y, ang, 0, -9), at(x, y, ang, -46, -3), at(x, y, ang, -46, 3), at(x, y, ang, 0, 9)]);
  g.fillStyle(tint(P.void), 0.35);
  g.fillEllipse(x, y + 9, 18, 6);
  g.fillStyle(tint(P.void), 1);
  g.fillCircle(x, y, 9.5);
  g.fillStyle(tint(P.char), 1);
  g.fillCircle(x - 1.5, y - 1.5, 7.2);
  g.fillStyle(tint(P.steel), 0.75);
  g.fillCircle(x - 3.5, y - 3.8, 2.4);
}

// ── Powder soldiers ─────────────────────────────────────────────────────────

/**
 * A powder soldier of Fire at Will!: a critter-plan orb of packed black powder in a little shako,
 * ball feet and hands, big round eyes, musket shouldered or levelled. `form` 0→1 is how far the
 * cloud has coalesced; `aim` the musket's angle; `level` 0 (shouldered) → 1 (presented); `fuse`
 * 0→1 how close it is to going off (flashes, then a lit wick on the crown).
 */
export function drawPowderSoldier(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn,
  x: number, y: number, aim: number, form: number, level: number, fuse: number, t: number, seed: number,
): void {
  if (form < 1) {
    // Still a cloud boiling in on itself.
    const k = 1 - form;
    for (let i = 0; i < 5; i++) {
      const a = seed + i * 1.3 + t * 2.2;
      smokePuff(g, tint, x + Math.cos(a) * 18 * k, y + Math.sin(a) * 12 * k - 4, 6 + 6 * k, seed + i, P.ash, 0.4 * (0.4 + 0.6 * k));
    }
    if (form < 0.45) return;
  }
  const a = Phaser.Math.Clamp((form - 0.45) / 0.55, 0, 1);
  const bob = Math.sin(t * 5 + seed) * 0.8;
  const r = 10;
  const flash = fuse > 0 ? (Math.sin(t * (10 + fuse * 40)) > 0.2 ? fuse : 0) : 0;
  const body = mixColor(POWDER_SOLDIER, P.ember, flash * 0.8);
  // Feet.
  for (const sd of [-1, 1]) drawCritterBall(g, x + sd * 5, y + r * 0.85, 3.6, tint(mixColor(POWDER_SOLDIER, P.void, 0.4)), a);
  drawCritterOrb(g, x, y + bob, r, tint(body), a);
  // Cross-belts — a soldier, not a blob.
  g.lineStyle(1.6, tint(P.belt), a * 0.85);
  g.lineBetween(x - 7, y - 3 + bob, x + 5, y + 7 + bob);
  g.lineBetween(x + 7, y - 3 + bob, x - 5, y + 7 + bob);
  drawCritterGlint(g, x, y + bob, r, a);
  drawCritterEyes(g, x, y - 2 + bob, r, aim, a, { glow: fuse > 0.4 ? tint(P.blaze) : undefined });
  shako(g, tint, x, y - r - 3 + bob, Math.cos(aim) * 1.2, 0.62, a, t + seed, fuse < 0.01, false);
  // Musket: shouldered (up and back) → presented (along the aim).
  const shoulder = -Math.PI / 2 + Math.sign(Math.cos(aim) || 1) * 0.35;
  let d = aim - shoulder;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  const ma = shoulder + d * level;
  const hx = x + Math.cos(ma) * 9, hy = y + 3 + Math.sin(ma) * 6 + bob;
  musket(g, tint, hx + Math.cos(ma) * 6, hy + Math.sin(ma) * 6, ma, 28, 0, a, true);
  drawCritterBall(g, hx, hy, 3.4, tint(POWDER_SOLDIER), a);
  // The lit wick in the crown once the soldier has fired.
  if (fuse > 0) {
    const wx = x + 3, wy = y - r - 16 + bob;
    g.fillStyle(tint(P.ember), 0.35 * a);
    g.fillCircle(wx, wy, 4 + fuse * 3);
    g.fillStyle(tint(P.glow), a);
    g.fillCircle(wx, wy, 1.8 + Math.sin(t * 36) * 0.6);
  }
}

// ── Status painters ─────────────────────────────────────────────────────────

/** A body coated in black powder: a dusty halo, grains crawling over it, a glint of saltpetre. */
export function drawPowderCoat(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, r: number, k: number, t: number,
): void {
  g.fillStyle(tint(P.soot), 0.22 * k);
  g.fillCircle(x, y, r + 7);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.399 + t * (0.6 + (i % 3) * 0.25);
    const d = r * (0.4 + ((i * 0.37) % 1) * 0.75);
    g.fillStyle(tint(i % 4 === 0 ? P.ash : P.void), 0.85 * k);
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, 1.2 + (i % 3) * 0.5);
  }
  for (let i = 0; i < 3; i++) {
    const a = t * 2 + i * 2.1;
    const tw = 0.5 + 0.5 * Math.sin(t * 9 + i * 3);
    g.fillStyle(tint(P.glow), 0.7 * k * tw);
    g.fillCircle(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.6, 1.1);
  }
  // A smouldering ring at the feet: it is waiting for a spark.
  g.lineStyle(1.4, tint(P.ember), 0.35 * k);
  g.strokeEllipse(x, y + r * 0.8, r * 2.2, r * 0.7);
}

/** Dazed: three powder-burnt stars wheeling over the head. */
export function drawStunStars(g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, t: number, k: number): void {
  for (let i = 0; i < 3; i++) {
    const a = t * 4 + (i * TAU) / 3;
    const sx = x + Math.cos(a) * 15, sy = y + Math.sin(a) * 5;
    const pts: Array<[number, number]> = [];
    for (let j = 0; j < 10; j++) {
      const aa = -Math.PI / 2 + (j / 10) * TAU + t;
      const rr = j % 2 === 0 ? 4.2 : 1.8;
      pts.push([sx + Math.cos(aa) * rr, sy + Math.sin(aa) * rr]);
    }
    g.fillStyle(tint(i === 1 ? P.blaze : P.gold), 0.9 * k);
    poly(g, pts);
  }
}

/**
 * Self-Destruct: the body glowing white-hot from the inside, a corona of fuses and sparks, and a
 * shrinking ring that shows exactly how big the blast will be. `k` 0→1 through the fuse.
 */
export function drawSelfDestruct(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, radius: number, k: number, t: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(t * (8 + k * 30));
  g.fillStyle(tint(P.ember), 0.05 + 0.1 * k);
  g.fillCircle(x, y, radius);
  g.lineStyle(2, tint(P.blaze), 0.3 + 0.5 * k);
  g.strokeCircle(x, y, radius);
  g.lineStyle(1.4, tint(P.glow), 0.5 * pulse);
  g.strokeCircle(x, y, radius * (1 - k) + 26 * k);
  g.fillStyle(tint(P.flame), 0.25 + 0.35 * pulse);
  g.fillCircle(x, y, 24 + 10 * k);
  g.fillStyle(tint(P.glow), 0.35 + 0.45 * k * pulse);
  g.fillCircle(x, y, 16 + 6 * k);
  g.fillStyle(tint(P.white), 0.3 + 0.6 * k);
  g.fillCircle(x, y, 8 + 6 * k * pulse);
  for (let i = 0; i < 10; i++) {
    const a = i * 0.628 + t * 3;
    const u = (t * 2.5 + i * 0.17) % 1;
    const d = 18 + u * (30 + 30 * k);
    g.fillStyle(tint(i % 2 ? P.gold : P.blaze), (1 - u) * 0.9);
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.6);
  }
}

// ── Upgrades and Blast Infuse (2026-12-27) ──────────────────────────────────

/** The pistol's ball: smaller, brighter, on a thread of smoke. */
export function drawPistolBall(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, ang: number, t: number, trail: number,
): void {
  const bx = -Math.cos(ang), by = -Math.sin(ang);
  for (let k = 3; k >= 1; k--) smokePuff(g, tint, x + bx * trail * (k / 3), y + by * trail * (k / 3), 1.5 + k, k + t, P.smoke, 0.24 * (1 - k / 4));
  g.lineStyle(2, tint(P.gold), 0.6);
  g.lineBetween(x, y, x + bx * 12, y + by * 12);
  g.fillStyle(tint(P.void), 1);
  g.fillCircle(x, y, 3.2);
  g.fillStyle(tint(P.chrome), 1);
  g.fillCircle(x - 0.8, y - 0.8, 1.7);
}

/** One ball out of a tin of canister. */
export function drawCanisterBall(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, ang: number, trail: number,
): void {
  if (trail > 0) {
    g.lineStyle(1.6, tint(P.blaze), 0.45);
    g.lineBetween(x, y, x - Math.cos(ang) * trail, y - Math.sin(ang) * trail);
  }
  g.fillStyle(tint(P.void), 1);
  g.fillCircle(x, y, 2.9);
  g.fillStyle(tint(P.steel), 1);
  g.fillCircle(x - 0.6, y - 0.7, 1.7);
}

/** A roundshot out of the furnace: a white-hot heart, a cracked crust, and flame streaming off the back. */
export function drawHotShot(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, ang: number, t: number, scale = 1, streak = true,
): void {
  const bx = -Math.cos(ang), by = -Math.sin(ang);
  if (streak) {
    for (let k = 7; k >= 1; k--) {
      const u = k / 7;
      const w = Math.sin(t * 34 + k * 1.7) * 5 * u;
      g.fillStyle(tint(k > 5 ? P.char : k > 3 ? P.ember : k > 1 ? P.flame : P.blaze), 0.75 * (1 - u) + 0.12);
      g.fillCircle(x + bx * 58 * u - by * w, y + by * 58 * u + bx * w, 9 * (1 - u * 0.65));
    }
  }
  g.fillStyle(tint(P.ember), 0.3);
  g.fillCircle(x, y, (15 + Math.sin(t * 22) * 1.5) * scale);
  g.fillStyle(tint(P.ember), 1);
  g.fillCircle(x, y, 9.5 * scale);
  g.fillStyle(tint(P.blaze), 1);
  g.fillCircle(x - 0.8 * scale, y - 0.8 * scale, 7 * scale);
  g.fillStyle(tint(P.glow), 1);
  g.fillCircle(x - 1.6 * scale, y - 1.6 * scale, 4 * scale);
  g.lineStyle(1.3 * scale, tint(P.char), 0.7);
  for (let i = 0; i < 3; i++) {
    const a = t * 7 + i * 2.1;
    g.lineBetween(x + Math.cos(a) * 9 * scale, y + Math.sin(a) * 9 * scale, x + Math.cos(a + 0.5) * 4.5 * scale, y + Math.sin(a + 0.5) * 4.5 * scale);
  }
}

/** A lick of flame standing at (x, y), leaning and flickering. */
function tongue(g: Phaser.GameObjects.Graphics, x: number, y: number, h: number, w: number, lean: number): void {
  g.beginPath();
  g.moveTo(x - w, y);
  g.lineTo(x - w * 0.7 + lean * 0.3, y - h * 0.45);
  g.lineTo(x + lean, y - h);
  g.lineTo(x + w * 0.8 + lean * 0.4, y - h * 0.4);
  g.lineTo(x + w, y);
  g.closePath();
  g.fillPath();
}

/** Floor set alight by hot shot: a scorched patch with tongues of flame. */
export function drawFloorFire(g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, r: number, k: number, t: number): void {
  if (k <= 0) return;
  g.fillStyle(tint(P.soot), 0.4 * k);
  g.fillEllipse(x, y, r * 2, r * 1.3);
  g.fillStyle(tint(P.ember), (0.2 + 0.06 * Math.sin(t * 11)) * k);
  g.fillEllipse(x, y, r * 1.7, r * 1.05);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.6;
    const px = x + Math.cos(a) * r * 0.5, py = y + Math.sin(a) * r * 0.3 + 3;
    const f = 0.7 + 0.3 * Math.sin(t * 14 + i * 2.3);
    const lean = Math.sin(t * 6 + i) * 3;
    g.fillStyle(tint(P.ember), 0.85 * k);
    tongue(g, px, py, 17 * f * k, 4.6, lean);
    g.fillStyle(tint(P.blaze), 0.95 * k);
    tongue(g, px, py, 10 * f * k, 2.8, lean * 0.6);
    g.fillStyle(tint(P.glow), 0.95 * k);
    tongue(g, px, py, 5 * f * k, 1.5, lean * 0.3);
  }
}

/** Alight: flames up a body. `left` (powder only) is how much of the powder has still to burn, as a ring. */
export function drawBurning(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, r: number, k: number, t: number, left?: number,
): void {
  g.fillStyle(tint(P.ember), 0.16 * k);
  g.fillCircle(x, y, r + 5);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.05 + (i / 5) * 0.9);
    const px = x + Math.cos(a) * r * 0.95, py = y + Math.sin(a) * r * 0.65;
    const f = 0.65 + 0.35 * Math.sin(t * 15 + i * 1.9);
    g.fillStyle(tint(P.ember), 0.75 * k);
    tongue(g, px, py, 17 * f, 4, Math.sin(t * 7 + i) * 3);
    g.fillStyle(tint(P.gold), 0.9 * k);
    tongue(g, px, py, 8.5 * f, 2.2, Math.sin(t * 7 + i) * 1.5);
  }
  if (left === undefined) return;
  g.lineStyle(2.4, tint(P.blaze), 0.9 * k);
  g.beginPath();
  g.arc(x, y, r + 11, -Math.PI / 2, -Math.PI / 2 + TAU * Phaser.Math.Clamp(left, 0, 1), false);
  g.strokePath();
  const tip = -Math.PI / 2 + TAU * Phaser.Math.Clamp(left, 0, 1);
  g.fillStyle(tint(P.glow), k);
  g.fillCircle(x + Math.cos(tip) * (r + 11), y + Math.sin(tip) * (r + 11), 2.6 + Math.sin(t * 40) * 0.8);
}

/** Signal Flare: a red star climbing off the spot on a crooked thread of smoke, lighting the ground under it. */
export function drawFlare(g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, k: number, t: number): void {
  const up = 1 - (1 - k) * (1 - k);
  const h = 74 * up, a = k > 0.7 ? (1 - k) / 0.3 : 1;
  g.fillStyle(tint(P.ember), 0.12 * a);
  g.fillEllipse(x, y, 110, 60);
  let px = x, py = y;
  for (let i = 1; i <= 7; i++) {
    const u = i / 7;
    const nx = x + Math.sin(u * 7 + x) * 4 * u, ny = y - h * u;
    g.lineStyle(3.4 * (1.2 - u * 0.6), tint(P.smoke), 0.4 * a);
    g.lineBetween(px, py, nx, ny);
    px = nx; py = ny;
  }
  g.fillStyle(tint(P.ember), 0.3 * a);
  g.fillCircle(px, py, 13 + Math.sin(t * 26) * 2);
  g.fillStyle(tint(P.ember), a);
  g.fillCircle(px, py, 5);
  g.fillStyle(tint(P.white), a);
  g.fillCircle(px, py, 2.4);
  g.lineStyle(1.5, tint(P.blaze), 0.8 * a);
  for (let i = 0; i < 6; i++) {
    const b = i * (TAU / 6) + t * 3;
    g.lineBetween(px + Math.cos(b) * 7, py + Math.sin(b) * 7, px + Math.cos(b) * 12, py + Math.sin(b) * 12);
  }
}

/** Blast Infuse, on the way in: both palms out in front, glowing orange, streaming heat behind them. */
export function drawInfuseHands(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, ang: number, reach: number, t: number,
): void {
  for (const sd of [-1, 1]) {
    const [hx, hy] = at(x, y, ang, reach, sd * 9);
    for (let k = 4; k >= 1; k--) {
      const p = at(x, y, ang, reach - k * 9, sd * (9 + Math.sin(t * 30 + k) * 2));
      g.fillStyle(tint(k > 2 ? P.ember : P.flame), 0.5 - k * 0.09);
      g.fillCircle(p[0], p[1], 7 - k);
    }
    g.fillStyle(tint(P.ember), 0.35);
    g.fillCircle(hx, hy, 12 + Math.sin(t * 40 + sd) * 1.5);
    g.fillStyle(tint(P.flame), 1);
    g.fillCircle(hx, hy, 6.6);
    g.fillStyle(tint(P.glow), 1);
    g.fillCircle(hx - 1, hy - 1, 3.4);
  }
}

/**
 * Something with a blast in it. `k` 0→1 through the fuse: it glows orange, cracks, turns red and
 * shakes. `floor`: the ground itself, a disc of it swelling. The faint ring is how far it will reach.
 */
export function drawInfused(
  g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, r: number, k: number, t: number, blast: number, floor: boolean,
): void {
  const hot = mixColor(P.blaze, 0xff1a08, Phaser.Math.Clamp((k - 0.25) / 0.6, 0, 1));
  const beat = 0.5 + 0.5 * Math.sin(t * (7 + k * 34));
  const sh = k > 0.6 ? (k - 0.6) * 7 : 0;
  const X = x + Math.sin(t * 71) * sh, Y = y + Math.cos(t * 83) * sh;
  const sq = floor ? 0.62 : 1;
  g.lineStyle(1.6, tint(hot), 0.18 + 0.4 * k);
  g.strokeCircle(x, y, blast);
  g.fillStyle(tint(hot), 0.03 + 0.07 * k);
  g.fillCircle(x, y, blast);
  g.fillStyle(tint(hot), 0.18 + 0.12 * beat);
  g.fillEllipse(X, Y, (r + 16 + 8 * k) * 2, (r + 16 + 8 * k) * 2 * sq);
  g.fillStyle(tint(hot), 0.3 + 0.28 * k + 0.14 * beat);
  g.fillEllipse(X, Y, (r + 3) * 2, (r + 3) * 2 * sq);
  // Cracks opening from the middle, white at the root.
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + Math.floor(x + y) * 0.01;
    const len = r * (0.35 + 0.75 * k);
    const m = a + (i % 2 ? 0.28 : -0.28);
    const p1 = { x: X + Math.cos(m) * len * 0.5, y: Y + Math.sin(m) * len * 0.5 * sq };
    const p2 = { x: X + Math.cos(a) * len, y: Y + Math.sin(a) * len * sq };
    g.lineStyle(3, tint(hot), 0.9);
    g.lineBetween(X, Y, p1.x, p1.y); g.lineBetween(p1.x, p1.y, p2.x, p2.y);
    g.lineStyle(1.2, tint(P.glow), 0.95);
    g.lineBetween(X, Y, p1.x, p1.y); g.lineBetween(p1.x, p1.y, p2.x, p2.y);
  }
  g.fillStyle(tint(P.glow), 0.5 + 0.5 * k);
  g.fillEllipse(X, Y, (4 + 7 * k * beat) * 2, (4 + 7 * k * beat) * 2 * sq);
  // Sparks lifting off it, faster as it goes.
  for (let i = 0; i < 7; i++) {
    const u = (t * (0.9 + k * 1.6) + i / 7) % 1;
    const a = i * 2.4;
    g.fillStyle(tint(i % 2 ? P.gold : hot), 1 - u);
    g.fillCircle(X + Math.cos(a) * r * 0.8, Y + Math.sin(a) * r * 0.5 * sq - u * (22 + 26 * k), 1.7);
  }
}

/** The order to charge: a flash off the raised blade. */
export function drawSabreFlash(g: Phaser.GameObjects.Graphics, tint: GunpowderColorFn, x: number, y: number, k: number): void {
  if (k > 0.45) return;
  const u = k / 0.45;
  const yy = y - 52;
  g.lineStyle(2.4 * (1 - u), tint(P.white), 1 - u);
  const l = 10 + 26 * u;
  g.lineBetween(x - l, yy, x + l, yy);
  g.lineBetween(x, yy - l * 0.8, x, yy + l * 0.8);
  g.lineStyle(1.4 * (1 - u), tint(P.gold), 1 - u);
  g.strokeCircle(x, yy, 8 + 34 * u);
}
