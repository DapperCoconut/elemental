import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { GRAVITY, GravityColorFn, GravityTones, gravArm, gravArmLayered, plume, rnd, rockPath } from './GravityVisuals';

/**
 * Gravity's meteor painters: rocks that come in at an angle onto a closing target reticle, the
 * scorch they leave, a held shot's halo, the slam's grip, and Apocalypse's budget and placement
 * ghosts. The tentacles, scythe and jet are in GravityBoundVisuals.
 *
 * Every colour goes through the owner's `tint` (skins), like the rest of GravityVisuals.
 */

/** Where a meteor comes in from: down-and-across, so the trail reads as a real entry, not a drop. */
export const METEOR_ENTRY = Math.PI / 2 - 0.62;

/**
 * The ground under an incoming meteor. `p` runs 0 → 1 to impact: the shadow darkens and tightens,
 * four brackets close in on the centre, and the last third glows molten as the heat arrives.
 * `held` is an Apocalypse mark that is waiting for the signal: it breathes instead of closing.
 */
export function drawMeteorMark(
  g: Phaser.GameObjects.Graphics, tint: GravityColorFn, tones: GravityTones,
  x: number, y: number, r: number, p: number, t: number, held = false,
): void {
  const k = Phaser.Math.Clamp(p, 0, 1);
  const breathe = held ? 0.5 + 0.5 * Math.sin(t * 3 + x * 0.01) : k;
  // Shadow: the rock blotting out the light, growing as it comes.
  g.fillStyle(tint(GRAVITY.void), 0.18 + breathe * 0.4);
  g.fillEllipse(x, y, r * 2 * (0.55 + breathe * 0.45), r * 1.3 * (0.55 + breathe * 0.45));
  // The circle that will be hit.
  g.lineStyle(1.6, tint(tones.lit), 0.35 + breathe * 0.45);
  g.strokeEllipse(x, y, r * 2, r * 1.3);
  g.lineStyle(1, tint(tones.dark), 0.5);
  g.strokeEllipse(x, y, r * 2 + 5, r * 1.3 + 4);
  // Brackets closing on the centre, turning as they come.
  const spin = t * (held ? 0.8 : 1.6) + x * 0.003;
  const close = held ? 0.85 : 1 - k * 0.55;
  for (let i = 0; i < 4; i++) {
    const a = spin + (i / 4) * TAU;
    const rr = r * close;
    const cx = x + Math.cos(a) * rr, cy = y + Math.sin(a) * rr * 0.65;
    g.lineStyle(2.4, tint(held ? tones.hot : tones.lit), 0.6 + breathe * 0.35);
    g.beginPath();
    g.arc(x, y, rr, a - 0.22, a + 0.22, false);
    g.strokePath();
    g.fillStyle(tint(tones.spark), 0.75);
    g.fillCircle(cx, cy, 1.6);
  }
  // Heat arriving: a molten core blooming in the last third of the fall.
  const heat = held ? 0 : Phaser.Math.Clamp((k - 0.62) / 0.38, 0, 1);
  if (heat > 0) {
    g.fillStyle(tint(GRAVITY.magma), 0.22 * heat);
    g.fillEllipse(x, y, r * 1.5 * heat, r * 1 * heat);
    g.fillStyle(tint(GRAVITY.ember), 0.3 * heat * (0.7 + 0.3 * Math.sin(t * 22)));
    g.fillEllipse(x, y, r * 0.6 * heat, r * 0.4 * heat);
  }
  g.fillStyle(tint(tones.hot), 0.8);
  g.fillCircle(x, y, held ? 2.2 : 1.6 + k * 1.6);
}

/** The mark of Apocalypse's massive meteor: an eclipse over the whole view, `rx` by `ry`. */
export function drawMassiveMark(
  g: Phaser.GameObjects.Graphics, tint: GravityColorFn, tones: GravityTones,
  x: number, y: number, rx: number, ry: number, p: number, t: number,
): void {
  const k = Phaser.Math.Clamp(p, 0, 1);
  const N = 96;
  // The shade deepens in steps toward the middle.
  for (let i = 0; i < 4; i++) {
    const f = (1 - i * 0.2) * (0.6 + k * 0.4);
    g.fillStyle(tint(GRAVITY.void), 0.1 + k * 0.12);
    g.fillEllipse(x, y, rx * 2 * f, ry * 2 * f, N);
  }
  g.fillStyle(tint(GRAVITY.magma), 0.16 * k * k);
  g.fillEllipse(x, y, rx * 1.5 * k, ry * 1.5 * k, N);
  g.lineStyle(4, tint(tones.lit), 0.5 + k * 0.4);
  g.strokeEllipse(x, y, rx * 2 - 6, ry * 2 - 6, N);
  g.lineStyle(1.5, tint(tones.hot), 0.6);
  g.strokeEllipse(x, y, rx * 2 - 22, ry * 2 - 22, N);
  // Teeth round the rim, walking, and a second rim closing on the middle.
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU + t * 0.25;
    const c = Math.cos(a), s = Math.sin(a), len = i % 4 ? 0.035 : 0.075;
    g.lineStyle(i % 4 ? 2 : 4, tint(tones.lit), 0.75);
    g.lineBetween(x + c * rx * 0.975, y + s * ry * 0.975, x + c * rx * (0.975 - len), y + s * ry * (0.975 - len));
  }
  const close = 1 - k * 0.8;
  g.lineStyle(3, tint(GRAVITY.fire), 0.35 + k * 0.5);
  g.strokeEllipse(x, y, rx * 2 * close, ry * 2 * close, N);
}

/** What only shows at that size: craters with lit rims, and the lava seams between them. */
export function drawMassiveCrust(
  g: Phaser.GameObjects.Graphics, tint: GravityColorFn, x: number, y: number, r: number, t: number, seed: number,
): void {
  const at = (i: number): { x: number; y: number; s: number } => {
    const a = i * 2.4 + seed, d = r * (0.16 + 0.56 * Math.sqrt((i + 0.5) / 11));
    return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, s: r * (0.07 + rnd(seed + i * 3) * 0.12) };
  };
  for (let i = 0; i < 10; i++) {
    const a = at(i), b = at(i + 1);
    const mx = (a.x + b.x) / 2 + (rnd(seed + i) - 0.5) * r * 0.3, my = (a.y + b.y) / 2 + (rnd(seed + i * 7) - 0.5) * r * 0.3;
    const glow = 0.45 + 0.35 * Math.sin(t * 5 + i);
    for (const [w, c] of [[r * 0.045, GRAVITY.magma], [r * 0.018, GRAVITY.ember]] as const) {
      g.lineStyle(w, tint(c), glow);
      g.lineBetween(a.x, a.y, mx, my);
      g.lineBetween(mx, my, b.x, b.y);
    }
  }
  for (let i = 0; i < 11; i++) {
    const c = at(i);
    g.fillStyle(tint(GRAVITY.ash), 0.95);
    g.fillEllipse(c.x, c.y, c.s * 2.4, c.s * 2.1);
    g.fillStyle(tint(GRAVITY.void), 0.9);
    g.fillEllipse(c.x - c.s * 0.12, c.y - c.s * 0.12, c.s * 1.9, c.s * 1.6);
    g.lineStyle(Math.max(1, c.s * 0.14), tint(GRAVITY.ember), 0.5);
    g.beginPath(); g.arc(c.x, c.y, c.s * 1.08, 0.1, 1.7, false); g.strokePath();
  }
}

/** Where the rock is drawn at fall progress `p` (it accelerates in), and how big. */
export function meteorPos(
  tx: number, ty: number, dist: number, p: number,
): { x: number; y: number; scale: number } {
  const f = Phaser.Math.Clamp(p, 0, 1);
  const left = (1 - f * f) * dist;
  return {
    x: tx - Math.cos(METEOR_ENTRY) * left,
    y: ty - Math.sin(METEOR_ENTRY) * left,
    scale: 0.55 + f * 0.45,
  };
}

/**
 * The meteor itself, travelling at `ang`. A tumbling crust split by molten fissures, an ablating
 * white-hot nose on the leading face, and a long torn plume — smoke outside, fire inside, an ember
 * core — streaming back along the entry path. A sheath of the owner's own violet hugs the plume:
 * it is falling because gravity *called* it, and that colour says whose it is.
 */
export function drawComet(
  g: Phaser.GameObjects.Graphics, tint: GravityColorFn, tones: GravityTones,
  x: number, y: number, r: number, ang: number, t: number, heat: number, seed: number,
): void {
  const back = ang + Math.PI;
  const flick = 0.72 + 0.28 * Math.sin(t * 19 + seed);
  const tail = r * (4 + heat * 5);
  const lw = (f: number): number => Math.max(0.6, r * f);
  const ca = Math.cos(ang), sa = Math.sin(ang);

  // The air around it is already burning.
  g.fillStyle(tint(GRAVITY.magma), 0.16 * flick);
  g.fillCircle(x, y, r * 2.2);
  g.fillStyle(tint(GRAVITY.fire), 0.12);
  g.fillCircle(x + ca * r * 0.3, y + sa * r * 0.3, r * 1.4);

  // Violet sheath: the well's own light wrapped round the wake.
  g.fillStyle(tint(tones.body), 0.22);
  plume(g, x, y, back, tail * 1.25, r * 1.25, r * 0.4, t * 2 + seed);
  // Smoke, then fire in three tightening layers.
  g.fillStyle(tint(GRAVITY.ash), 0.42);
  plume(g, x, y, back + 0.05, tail * 1.1, r * 1.0, r * 0.6, t * 3 + seed);
  g.fillStyle(tint(GRAVITY.magma), 0.78);
  plume(g, x, y, back, tail * 0.95, r * 0.78, r * 0.35, t * 4.6 + seed);
  g.fillStyle(tint(GRAVITY.fire), 0.85 * flick);
  plume(g, x, y, back - 0.03, tail * 0.7, r * 0.5, r * 0.25, t * 6 + seed * 2);
  g.fillStyle(tint(GRAVITY.ember), 0.9 * flick);
  plume(g, x, y, back, tail * 0.42, r * 0.24, r * 0.12, t * 8 + seed * 3);

  // Streaks of bent light flanking the path.
  for (const s of [-1, 1]) {
    const ox = -sa * s * r * 1.3, oy = ca * s * r * 1.3;
    g.lineStyle(lw(0.06), tint(tones.lit), 0.3 + heat * 0.3);
    g.lineBetween(x + ox, y + oy, x + ox - ca * tail * 0.8, y + oy - sa * tail * 0.8);
  }
  // Sparks and broken chunks shed down the wake.
  for (let i = 0; i < 9; i++) {
    const ph = (t * 1.9 + i / 9) % 1;
    const side = (rnd(seed + i) - 0.5) * r * 1.4 * ph;
    const px = x - ca * ph * tail - sa * side, py = y - sa * ph * tail + ca * side;
    g.fillStyle(tint(ph < 0.5 ? GRAVITY.ember : GRAVITY.fire), (1 - ph) * 0.9);
    g.fillCircle(px, py, r * 0.16 * (1 - ph) + 0.5);
  }
  for (let i = 0; i < 3; i++) {
    const ph = (t * 1.2 + i / 3) % 1;
    const side = (rnd(seed + 50 + i) - 0.5) * r * 2 * ph;
    const px = x - ca * (r + ph * tail * 0.6) - sa * side, py = y - sa * (r + ph * tail * 0.6) + ca * side;
    g.fillStyle(tint(GRAVITY.ash), 0.9 * (1 - ph));
    rockPath(g, px, py, r * 0.2 * (1 - ph * 0.5), t * 3 + i, seed + 60 + i);
    g.fillPath();
  }

  // The body.
  const spin = t * 1.1 + seed;
  g.fillStyle(tint(GRAVITY.void), 0.9);
  rockPath(g, x, y, r * 1.12, spin, seed);
  g.fillPath();
  g.fillStyle(tint(GRAVITY.ash), 1);
  rockPath(g, x, y, r, spin, seed);
  g.fillPath();
  g.fillStyle(tint(GRAVITY.rock), 1);
  rockPath(g, x - ca * r * 0.18, y - sa * r * 0.18, r * 0.78, spin, seed + 4, 0.36);
  g.fillPath();
  for (let i = 0; i < 4; i++) {
    const a = spin + rnd(seed + 30 + i) * TAU;
    const curl = (i % 2 === 0 ? 1 : -1) * (0.4 + rnd(seed + 40 + i) * 0.5);
    g.fillStyle(tint(GRAVITY.magma), 0.55 + 0.35 * Math.sin(t * 9 + i * 2));
    gravArm(g, x, y, a, r * 0.94, r * 0.08, r * 0.11, curl);
    g.fillStyle(tint(GRAVITY.ember), 0.6 * flick);
    gravArm(g, x, y, a, r * 0.66, r * 0.08, r * 0.045, curl);
  }
  // The leading face, ablating.
  g.lineStyle(lw(0.18), tint(GRAVITY.fire), 0.9 * flick);
  g.beginPath();
  g.arc(x, y, r * 0.96, ang - 1.1, ang + 1.1, false);
  g.strokePath();
  g.lineStyle(lw(0.08), tint(GRAVITY.ember), 1);
  g.beginPath();
  g.arc(x, y, r * 0.84, ang - 0.7, ang + 0.7, false);
  g.strokePath();
  g.fillStyle(tint(GRAVITY.ember), 0.9 * flick);
  g.fillCircle(x + ca * r * 0.8, y + sa * r * 0.8, r * 0.26);
  g.fillStyle(tint(GRAVITY.white), 0.7 * flick);
  g.fillCircle(x + ca * r * 0.82, y + sa * r * 0.82, r * 0.11);
  // Cold rim-light on the trailing shoulder.
  g.lineStyle(lw(0.07), tint(tones.lit), 0.55);
  g.beginPath();
  g.arc(x, y, r * 0.9, back - 0.9, back + 0.9, false);
  g.strokePath();
}

/**
 * A fresh crater. `age` runs 0 → 1 over its life: the cracks glow molten and cool to ash, the
 * embers burn out, and the char fades last.
 */
export function drawScorch(
  g: Phaser.GameObjects.Graphics, tint: GravityColorFn,
  x: number, y: number, r: number, age: number, seed: number, t: number,
): void {
  const fade = 1 - Phaser.Math.Clamp(age, 0, 1);
  const hot = Phaser.Math.Clamp(1 - age * 2.2, 0, 1);
  g.fillStyle(tint(GRAVITY.void), 0.45 * fade);
  g.fillEllipse(x, y, r * 1.9, r * 1.25);
  g.fillStyle(tint(GRAVITY.ash), 0.55 * fade);
  rockPath(g, x, y, r * 0.62, seed, seed, 0.4, 11);
  g.fillPath();
  g.lineStyle(1.4, tint(GRAVITY.rock), 0.5 * fade);
  g.strokeEllipse(x, y, r * 1.5, r * 1);
  // Radial cracks, molten while it is hot.
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = seed + (i / n) * TAU + rnd(seed + i) * 0.5;
    const len = r * (0.7 + rnd(seed + 10 + i) * 0.5);
    const mx = x + Math.cos(a) * len * 0.55, my = y + Math.sin(a) * len * 0.36 + (rnd(seed + 20 + i) - 0.5) * 6;
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len * 0.66;
    g.lineStyle(2.2, tint(hot > 0 ? GRAVITY.magma : GRAVITY.ash), (0.35 + hot * 0.6) * fade);
    g.beginPath(); g.moveTo(x, y); g.lineTo(mx, my); g.lineTo(ex, ey); g.strokePath();
    if (hot > 0) {
      g.lineStyle(0.9, tint(GRAVITY.ember), hot * 0.9);
      g.beginPath(); g.moveTo(x, y); g.lineTo(mx, my); g.strokePath();
    }
  }
  if (hot > 0) {
    g.fillStyle(tint(GRAVITY.fire), 0.55 * hot);
    g.fillEllipse(x, y, r * 0.7, r * 0.45);
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.9 + i / 5) % 1;
      const a = seed * 3 + i * 1.3;
      g.fillStyle(tint(GRAVITY.ember), (1 - ph) * hot);
      g.fillCircle(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.25 - ph * 26, 1.6 * (1 - ph) + 0.4);
    }
  }
}

/** A captured shot in orbit: its own sprite inside a little violet cage of bent space. */
export function drawOrbitHalo(
  g: Phaser.GameObjects.Graphics, tint: GravityColorFn, tones: GravityTones, x: number, y: number, t: number,
): void {
  g.fillStyle(tint(tones.body), 0.22);
  g.fillCircle(x, y, 13);
  for (let i = 0; i < 3; i++) {
    const a = t * 2.6 + (i / 3) * TAU;
    gravArmLayered(g, tint, tones, x, y, a, 14, 6, 1.8, 0.7, { curl: 1.4, edge: false, head: false });
  }
  g.lineStyle(1.2, tint(tones.hot), 0.7);
  g.strokeCircle(x, y, 11 + Math.sin(t * 5) * 1);
}

/** A purple trail behind a released shot (or a slammed body): oldest point first. */
export function drawTrail(
  g: Phaser.GameObjects.Graphics, tint: GravityColorFn, tones: GravityTones,
  pts: ReadonlyArray<{ x: number; y: number }>, width: number,
): void {
  const n = pts.length;
  if (n < 2) return;
  for (let i = 1; i < n; i++) {
    const f = i / (n - 1);
    g.lineStyle(width * f * 2.2, tint(tones.body), 0.25 * f);
    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    g.lineStyle(width * f, tint(tones.lit), 0.75 * f);
    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  }
  const h = pts[n - 1];
  g.fillStyle(tint(tones.hot), 0.8);
  g.fillCircle(h.x, h.y, width * 0.7);
}

/** Gravity Slam waiting for its direction: a grip of bent space round the enemy, pulsing. */
export function drawSlamGrip(
  g: Phaser.GameObjects.Graphics, tint: GravityColorFn, tones: GravityTones,
  x: number, y: number, r: number, t: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(t * 10);
  g.lineStyle(2.4, tint(tones.hot), 0.6 + pulse * 0.35);
  g.strokeCircle(x, y, r + 6 + pulse * 3);
  for (let i = 0; i < 4; i++) {
    const a = t * 2 + (i / 4) * TAU;
    gravArmLayered(g, tint, tones, x, y, a, r + 16, r * 0.5, 2.4, 0.8, { curl: 1.2, edge: false });
  }
}

/**
 * Apocalypse's budget while meteors are being set: a dark strip of sky that empties from the right,
 * with the cost of the size in hand marked off its end.
 */
export function drawSkyBar(
  g: Phaser.GameObjects.Graphics, tint: GravityColorFn,
  cx: number, top: number, w: number, frac: number, cost: number, t: number,
): void {
  const h = 10, x0 = cx - w / 2;
  const k = Phaser.Math.Clamp(frac, 0, 1);
  g.fillStyle(0x07040e, 0.85);
  g.fillRoundedRect(x0 - 4, top - 3, w + 8, h + 6, 5);
  g.fillStyle(tint(GRAVITY.abyss), 1);
  g.fillRect(x0, top, w, h);
  g.fillStyle(tint(GRAVITY.purple), 1);
  g.fillRect(x0, top, w * k, h);
  g.fillStyle(tint(GRAVITY.violet), 1);
  g.fillRect(x0, top + 2, w * k, h - 5);
  // What the size in hand would take.
  const c = Math.min(cost, k);
  g.fillStyle(tint(cost <= k + 0.001 ? GRAVITY.ember : GRAVITY.magma), 0.55 + 0.25 * Math.sin(t * 7));
  g.fillRect(x0 + w * (k - c), top, w * c, h);
  for (let i = 0; i < 14; i++) {
    g.fillStyle(tint(GRAVITY.white), 0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i * 1.9)));
    g.fillCircle(x0 + rnd(i * 2.3) * w, top + 2 + rnd(i * 5.1) * (h - 4), 0.8);
  }
}

/** An Apocalypse placement ghost at the cursor. */
export function drawCataGhost(
  g: Phaser.GameObjects.Graphics, tint: GravityColorFn, tones: GravityTones,
  x: number, y: number, r: number, t: number, affordable: boolean,
): void {
  const col = affordable ? tones.hot : GRAVITY.magma;
  g.fillStyle(tint(tones.dark), 0.18);
  g.fillEllipse(x, y, r * 2, r * 1.3);
  const segs = 24;
  g.lineStyle(2, tint(col), affordable ? 0.85 : 0.5);
  for (let i = 0; i < segs; i += 2) {
    const a0 = t * 0.8 + (i / segs) * TAU;
    g.beginPath();
    g.arc(x, y, r, a0, a0 + TAU / segs, false);
    g.strokePath();
  }
  g.lineStyle(1, tint(col), 0.6);
  g.lineBetween(x - 8, y, x + 8, y);
  g.lineBetween(x, y - 8, x, y + 8);
}
