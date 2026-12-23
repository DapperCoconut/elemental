import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { GRAVITY, GravityColorFn, GravityTones, gravArm, plume, rnd, rockPath } from './GravityVisuals';

/**
 * Painters for the 2026-12-23 Gravity kit: the four metal tentacles it stands on, Gravity Reap's
 * scythe, the jet the tentacles fold into, weightless and wallbound bodies, uprooted summons and
 * the Gravity Fields wind.
 *
 * Every colour goes through the owner's `tint` (skins), like the rest of GravityVisuals.
 */

type G = Phaser.GameObjects.Graphics;
interface Pt { x: number; y: number }

/** Cold plate over a lit seam: what the tentacles, the scythe's haft and the jet are made of. */
export const STEEL = { edge: 0x120c1e, dark: 0x2b2440, mid: 0x5a5278, lit: 0x9a92b8, shine: 0xe4e0f4 } as const;
/** Unbounded with its upgrade: the same plate, painted for war. */
export const RED_STEEL = { edge: 0x1c0508, dark: 0x4a0d16, mid: 0x9c1c2a, lit: 0xe0424a, shine: 0xffd0c8 } as const;
type Plate = { edge: number; dark: number; mid: number; lit: number; shine: number };

// ── Tentacles ───────────────────────────────────────────────────────────────

const SEGS = 11;

/** A tentacle's spine: out of the back, up over an elbow, and down onto its tip. */
function spine(rx: number, ry: number, tx: number, ty: number, arch: number, sway: number): Pt[] {
  const mx = (rx + tx) / 2, my = (ry + ty) / 2;
  const dx = tx - rx, dy = ty - ry;
  const d = Math.hypot(dx, dy) || 1;
  // The elbow rises (toward the viewer) and leans out to the side it stands on.
  const c1 = { x: rx + dx * 0.18 - (dy / d) * sway, y: ry + dy * 0.18 - arch };
  const c2 = { x: mx + dx * 0.32 + (dy / d) * sway * 0.6, y: my + dy * 0.32 - arch * 1.05 };
  const out: Pt[] = [];
  for (let i = 0; i <= SEGS; i++) {
    const t = i / SEGS, u = 1 - t;
    out.push({
      x: u * u * u * rx + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * tx,
      y: u * u * u * ry + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * ty,
    });
  }
  return out;
}

/**
 * One tentacle. `strike` 0…1 is how hard it is being thrust right now: the arch flattens into a
 * straight lance and the seams burn. `planted` draws the claw dug in, with its scuff on the floor.
 */
export function drawTentacle(
  g: G, tint: GravityColorFn, tones: GravityTones,
  rx: number, ry: number, tx: number, ty: number, strike: number, planted: boolean, t: number, seed: number, alpha = 1,
): void {
  const d = Math.hypot(tx - rx, ty - ry);
  const arch = (22 + Math.min(34, d * 0.16)) * (1 - strike * 0.92);
  const sway = (Math.sin(t * 1.7 + seed * 2.1) * 6 + (seed % 2 ? 7 : -7)) * (1 - strike);
  const pts = spine(rx, ry, tx, ty, arch, sway);

  if (planted) {
    g.fillStyle(tint(GRAVITY.void), 0.35 * alpha);
    g.fillEllipse(tx, ty + 2, 20, 8);
    g.lineStyle(1, tint(tones.lit), 0.35 * alpha);
    g.strokeEllipse(tx, ty + 2, 24 + Math.sin(t * 3 + seed) * 2, 9);
  }
  // The dark core cable, then plates riding on it, each a touch smaller than the last.
  const wide = (f: number): number => 5.4 - f * 2.6;
  for (let i = 1; i < pts.length; i++) {
    const f = i / SEGS;
    g.lineStyle(wide(f) * 2 + 2.4, STEEL.edge, alpha);
    g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
  }
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], f = i / SEGS, w = wide(f);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const gap = 1.4;
    const ax = a.x + ca * gap, ay = a.y + sa * gap;
    g.lineStyle(w * 2, tint(STEEL.mid), alpha);
    g.lineBetween(ax, ay, b.x, b.y);
    // Shaded underside and a lit top edge: a tube, not a stripe.
    const up = ca >= 0 ? 1 : -1;
    g.lineStyle(w * 0.7, tint(STEEL.dark), 0.85 * alpha);
    g.lineBetween(ax - sa * w * 0.55 * up, ay + ca * w * 0.55 * up, b.x - sa * w * 0.55 * up, b.y + ca * w * 0.55 * up);
    g.lineStyle(Math.max(0.8, w * 0.34), tint(STEEL.shine), 0.75 * alpha);
    g.lineBetween(ax + sa * w * 0.5 * up, ay - ca * w * 0.5 * up, b.x + sa * w * 0.5 * up, b.y - ca * w * 0.5 * up);
    // The seam: violet light running down to the claw.
    const pulse = 0.4 + 0.6 * Math.max(0, Math.sin(t * 6 - i * 0.8 + seed));
    g.fillStyle(tint(strike > 0.3 ? tones.hot : tones.lit), Math.min(1, pulse + strike) * alpha);
    g.fillCircle(a.x, a.y, w * 0.55);
  }
  // The claw: a long centre spike with two hooked barbs.
  const e = pts[SEGS], p = pts[SEGS - 1];
  const ca0 = Math.atan2(e.y - p.y, e.x - p.x);
  const len = 13 + strike * 9;
  const blade = (ang: number, l: number, w: number): void => {
    const c = Math.cos(ang), s = Math.sin(ang);
    g.fillStyle(STEEL.edge, alpha);
    g.fillTriangle(e.x - s * (w + 1.2) - c * 3, e.y + c * (w + 1.2) - s * 3, e.x + s * (w + 1.2) - c * 3, e.y - c * (w + 1.2) - s * 3, e.x + c * (l + 2), e.y + s * (l + 2));
    g.fillStyle(tint(STEEL.lit), alpha);
    g.fillTriangle(e.x - s * w - c * 2, e.y + c * w - s * 2, e.x + s * w - c * 2, e.y - c * w - s * 2, e.x + c * l, e.y + s * l);
    g.fillStyle(tint(STEEL.shine), 0.9 * alpha);
    g.fillTriangle(e.x - s * w * 0.8, e.y + c * w * 0.8, e.x, e.y, e.x + c * l * 0.9, e.y + s * l * 0.9);
  };
  const splay = planted ? 0.75 : 0.4;
  blade(ca0 - splay, len * 0.62, 2.4);
  blade(ca0 + splay, len * 0.62, 2.4);
  blade(ca0, len, 3.2);
  g.fillStyle(tint(tones.hot), (0.7 + strike * 0.3) * alpha);
  g.fillCircle(e.x, e.y, 2.4 + strike * 1.6);

  if (strike > 0.05) {
    // Air torn along the lance.
    const ang = Math.atan2(ty - ry, tx - rx);
    const c = Math.cos(ang), s = Math.sin(ang);
    for (const k of [-1, 1]) {
      g.lineStyle(1.6, tint(tones.hot), 0.6 * strike * alpha);
      g.lineBetween(tx - c * d * 0.55 - s * 11 * k, ty - s * d * 0.55 + c * 11 * k, tx - c * 6 - s * 4 * k, ty - s * 6 + c * 4 * k);
    }
    g.fillStyle(tint(tones.lit), 0.35 * strike * alpha);
    g.fillCircle(tx, ty, 13 * strike);
  }
}

/** The shadow a hovering body throws, and the cushion of bent air it sits on. */
export function drawHoverShadow(g: G, tint: GravityColorFn, tones: GravityTones, x: number, y: number, lift: number, t: number): void {
  const k = 1 - Math.min(0.5, lift / 90);
  g.fillStyle(tint(GRAVITY.void), 0.34 * k);
  g.fillEllipse(x, y + lift, 40 * k, 15 * k);
  g.lineStyle(1.2, tint(tones.lit), 0.28);
  const r = 26 + ((t * 18) % 14);
  g.strokeEllipse(x, y + lift, r * 1.6, r * 0.6);
}

// ── Gravity Reap ────────────────────────────────────────────────────────────

/** The scythe itself, haft from the hands out along `ang`, blade hooking the way it swings (`dir`). */
export function drawScythe(
  g: G, tint: GravityColorFn, tones: GravityTones,
  x: number, y: number, ang: number, reach: number, dir: number, alpha: number, t: number,
): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (along: number, side: number): Pt => ({ x: x + c * along - s * side * dir, y: y + s * along + c * side * dir });
  const butt = at(12, 0), neck = at(reach * 0.86, 0);
  // Haft.
  g.lineStyle(7, STEEL.edge, alpha);
  g.lineBetween(butt.x, butt.y, neck.x, neck.y);
  g.lineStyle(4, tint(STEEL.mid), alpha);
  g.lineBetween(butt.x, butt.y, neck.x, neck.y);
  g.lineStyle(1.2, tint(STEEL.shine), 0.8 * alpha);
  g.lineBetween(butt.x, butt.y - 1, neck.x, neck.y - 1);
  for (let i = 1; i < 5; i++) {
    const p = at(12 + (reach * 0.74 * i) / 5, 0);
    g.fillStyle(tint(tones.lit), alpha);
    g.fillCircle(p.x, p.y, 2.6);
  }
  // The blade: a long crescent, thick at the neck and needle-thin at the point, ahead of the swing.
  const crescent = (grow: number): void => {
    const N = 16;
    const outer: Pt[] = [], inner: Pt[] = [];
    for (let i = 0; i <= N; i++) {
      const f = i / N;
      const bow = Math.sin(f * Math.PI * 0.62);
      const side = f * reach * 0.66;
      const along = reach * (0.9 + 0.12 * bow - 0.42 * f * f);
      const w = (reach * 0.14 + grow) * Math.pow(1 - f, 0.75);
      outer.push(at(along + w * 0.65 + grow * 0.5, side));
      inner.push(at(along - w * 0.65 - grow * 0.4, side - w * 0.2));
    }
    g.beginPath();
    g.moveTo(outer[0].x, outer[0].y);
    for (const p of outer) g.lineTo(p.x, p.y);
    for (let i = N; i >= 0; i--) g.lineTo(inner[i].x, inner[i].y);
    g.closePath();
    g.fillPath();
  };
  g.fillStyle(tint(tones.lit), 0.22 * alpha); crescent(16);
  g.fillStyle(tint(tones.body), 0.55 * alpha); crescent(8);
  g.fillStyle(tint(tones.lit), 0.95 * alpha); crescent(1);
  g.fillStyle(tint(tones.hot), 0.9 * alpha); crescent(-5);
  g.fillStyle(tint(GRAVITY.white), 0.75 * alpha); crescent(-9);
  // The well it is hung on.
  g.fillStyle(tint(GRAVITY.void), alpha);
  g.fillCircle(neck.x, neck.y, 7);
  g.lineStyle(2, tint(tones.hot), alpha);
  g.strokeCircle(neck.x, neck.y, 7 + Math.sin(t * 14) * 0.8);
}

/** The swept air behind a swing: `from` → `to` around the caster, brightest at the blade. */
export function drawReapSweep(
  g: G, tint: GravityColorFn, tones: GravityTones,
  x: number, y: number, r: number, from: number, to: number, alpha: number,
): void {
  const N = 26;
  for (let i = 0; i < N; i++) {
    const f0 = i / N, f1 = (i + 1.03) / N;
    const a0 = from + (to - from) * f0, a1 = from + (to - from) * Math.min(1, f1);
    for (const [k0, k1, col, al] of [[0.42, 1.02, tones.body, 0.34], [0.72, 1, tones.lit, 0.42], [0.9, 0.99, tones.hot, 0.65]] as const) {
      g.fillStyle(tint(col), al * f1 * alpha);
      g.beginPath();
      g.moveTo(x + Math.cos(a0) * r * k0, y + Math.sin(a0) * r * k0);
      g.lineTo(x + Math.cos(a0) * r * k1, y + Math.sin(a0) * r * k1);
      g.lineTo(x + Math.cos(a1) * r * k1, y + Math.sin(a1) * r * k1);
      g.lineTo(x + Math.cos(a1) * r * k0, y + Math.sin(a1) * r * k0);
      g.closePath();
      g.fillPath();
    }
  }
}

/** A weightless body: a slow bubble of bent space, its shadow fallen away, motes drifting up. */
export function drawFloating(g: G, tint: GravityColorFn, tones: GravityTones, x: number, y: number, r: number, k: number, t: number): void {
  const a = Phaser.Math.Clamp(k, 0, 1);
  g.fillStyle(tint(GRAVITY.void), 0.32 * a);
  g.fillEllipse(x, y + r + 24, r * 1.7, r * 0.55);
  g.fillStyle(tint(tones.body), 0.16 * a);
  g.fillCircle(x, y, r + 13);
  g.lineStyle(2, tint(tones.lit), 0.75 * a);
  g.strokeCircle(x, y, r + 12 + Math.sin(t * 3) * 1.5);
  for (let i = 0; i < 3; i++) {
    const s = t * 0.9 + (i / 3) * TAU;
    g.lineStyle(1.6, tint(tones.hot), 0.7 * a);
    g.beginPath();
    g.arc(x, y, r + 16, s, s + 0.8, false);
    g.strokePath();
  }
  for (let i = 0; i < 7; i++) {
    const ph = (t * 0.6 + rnd(i * 4.4)) % 1;
    g.fillStyle(tint(tones.hot), 0.8 * (1 - ph) * a);
    g.fillCircle(x + (rnd(i * 1.9) - 0.5) * r * 2.6, y + r + 16 - ph * (r * 2 + 40), 1.7);
  }
}

/** The stretch of wall a body is held to: lit panels under its feet and gravity pointing the wrong way. */
export function drawWallFloor(
  g: G, tint: GravityColorFn, tones: GravityTones, x: number, y: number, nx: number, ny: number, k: number, t: number,
): void {
  const a = Phaser.Math.Clamp(k, 0, 1);
  const tx = -ny, ty = nx;
  for (let i = -4; i <= 4; i++) {
    const f = 1 - Math.abs(i) / 5;
    const cx = x + tx * i * 17, cy = y + ty * i * 17;
    g.lineStyle(5, tint(i % 2 ? tones.body : tones.lit), 0.75 * f * a);
    g.lineBetween(cx - tx * 7, cy - ty * 7, cx + tx * 7, cy + ty * 7);
    g.lineStyle(1.4, tint(tones.hot), 0.8 * f * a);
    g.lineBetween(cx - tx * 7 + nx * 4, cy - ty * 7 + ny * 4, cx + tx * 7 + nx * 4, cy + ty * 7 + ny * 4);
  }
  for (let i = 0; i < 6; i++) {
    const ph = (t * 1.6 + i / 6) % 1;
    const side = (rnd(i * 3.7) - 0.5) * 100;
    const h = 62 * (1 - ph);
    g.lineStyle(1.6, tint(tones.lit), 0.6 * Math.sin(ph * Math.PI) * a);
    g.lineBetween(x + tx * side + nx * h, y + ty * side + ny * h, x + tx * side + nx * (h + 12), y + ty * side + ny * (h + 12));
  }
}

/** The clod of floor an uprooted summon comes up with (its own picture is laid over this). */
export function drawUprooted(
  g: G, tint: GravityColorFn, tones: GravityTones, x: number, y: number, r: number, spin: number, seed: number, t: number, flying: boolean,
): void {
  g.fillStyle(tint(tones.body), flying ? 0.35 : 0.2);
  g.fillCircle(x, y, r * 1.25);
  g.fillStyle(tint(GRAVITY.void), 0.95);
  rockPath(g, x, y + r * 0.45, r * 0.78, spin, seed, 0.4, 10); g.fillPath();
  g.fillStyle(tint(GRAVITY.rock), 1);
  rockPath(g, x, y + r * 0.4, r * 0.66, spin, seed, 0.4, 10); g.fillPath();
  g.fillStyle(tint(GRAVITY.ash), 0.7);
  rockPath(g, x + r * 0.1, y + r * 0.55, r * 0.44, spin, seed + 3, 0.4, 9); g.fillPath();
  for (let i = 0; i < 4; i++) {
    const a = t * 1.2 + (i / 4) * TAU;
    g.fillStyle(tint(GRAVITY.rock), 0.95);
    rockPath(g, x + Math.cos(a) * r * 1.15, y + r * 0.4 + Math.sin(a) * r * 0.42, 2.6 + rnd(seed + i) * 2.4, a, seed + i, 0.4, 6);
    g.fillPath();
  }
  g.lineStyle(1.5, tint(tones.hot), 0.7);
  g.strokeEllipse(x, y + r * 0.4, r * 2.5, r * 0.85);
}

/** Gravity Fields: long violet streaks all blowing one way across a soft disc. */
export function drawWind(g: G, tint: GravityColorFn, tones: GravityTones, x: number, y: number, r: number, ang: number, k: number, t: number): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  g.fillStyle(tint(tones.body), 0.07 * k);
  g.fillCircle(x, y, r);
  for (let i = 0; i < 16; i++) {
    const side = (rnd(i * 2.9) * 2 - 1) * r * 0.92;
    const half = Math.sqrt(Math.max(0, r * r - side * side));
    const ph = (t * (1.1 + rnd(i * 7.1) * 0.8) + rnd(i * 5.3)) % 1;
    const along = -half + ph * half * 2;
    const len = 26 + rnd(i) * 34;
    const fade = Math.sin(ph * Math.PI) * k;
    const px = x + c * along - s * side, py = y + s * along + c * side;
    const wob = Math.sin(ph * 9 + i) * 3;
    g.lineStyle(2.6, tint(tones.lit), 0.32 * fade);
    g.lineBetween(px - s * wob, py + c * wob, px + c * len, py + s * len);
    g.lineStyle(1, tint(tones.hot), 0.6 * fade);
    g.lineBetween(px + c * len * 0.4, py + s * len * 0.4, px + c * len, py + s * len);
  }
}

// ── Unbounded: the jet ──────────────────────────────────────────────────────

/** Wing tips in world space: where the guns and contrails sit. */
export function jetWingTips(x: number, y: number, ang: number, bank: number): [Pt, Pt] {
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (f: number, sd: number): Pt => ({ x: x + c * f - s * sd, y: y + s * f + c * sd });
  return [at(-20, -52 * (1 - bank * 0.3)), at(-20, 52 * (1 + bank * 0.3))];
}

/**
 * Everything of the jet that sits under the pilot: exhaust, the four tentacles folded into swept
 * wings and tail fins, and the hull. `bank` −1…1 rolls it; `burn` 0…1 is the afterburner.
 */
export function drawJetUnder(
  g: G, tint: GravityColorFn, tones: GravityTones, x: number, y: number, ang: number, bank: number, burn: number, red: boolean, t: number,
): void {
  const m: Plate = red ? RED_STEEL : STEEL;
  const c = Math.cos(ang), s = Math.sin(ang);
  // Rolling narrows the wing that lifts and widens the one that drops.
  const at = (f: number, sd: number): Pt => {
    const w = sd * (1 + Math.sign(sd) * bank * 0.3);
    return { x: x + c * f - s * w, y: y + s * f + c * w };
  };
  const poly = (pts: [number, number][], col: number, a = 1): void => {
    g.fillStyle(col, a);
    g.beginPath();
    pts.forEach(([f, sd], i) => { const p = at(f, sd); if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
    g.closePath();
    g.fillPath();
  };
  // Shadow on the ground, far below.
  g.fillStyle(tint(GRAVITY.void), 0.22);
  g.beginPath();
  ([[44, 0], [-26, -50], [-16, 0], [-26, 50]] as [number, number][]).forEach(([f, sd], i) => {
    const p = at(f * 0.8, sd * 0.8); if (i === 0) g.moveTo(p.x + 14, p.y + 62); else g.lineTo(p.x + 14, p.y + 62);
  });
  g.closePath(); g.fillPath();

  // Exhaust: two violet cones with a white heart (red paint burns hotter).
  const flick = 0.8 + 0.2 * Math.sin(t * 40);
  for (const sd of [-10, 10]) {
    const p = at(-38, sd);
    const len = (46 + burn * 46) * flick;
    g.fillStyle(tint(red ? GRAVITY.magma : tones.body), 0.55); plume(g, p.x, p.y, ang + Math.PI, len * 1.35, 11, 5, t * 20 + sd);
    g.fillStyle(tint(red ? GRAVITY.fire : tones.lit), 0.85); plume(g, p.x, p.y, ang + Math.PI, len, 7, 3, t * 26 + sd);
    g.fillStyle(tint(GRAVITY.white), 0.9); plume(g, p.x, p.y, ang + Math.PI, len * 0.5, 3.4, 1, t * 30 + sd);
    // Shock diamonds.
    for (let i = 1; i <= 3; i++) {
      const q = at(-38 - i * len * 0.22, sd);
      g.fillStyle(tint(tones.hot), 0.5 * (1 - i / 4)); g.fillCircle(q.x, q.y, 3.4 - i * 0.6);
    }
  }
  for (const k of [-1, 1]) {
    // Main wing, the front tentacle folded flat: swept back, plated, lit along its leading edge.
    poly([[20, 12 * k], [-16, 56 * k], [-30, 56 * k], [-22, 12 * k]], m.edge);
    poly([[17, 13 * k], [-17, 53 * k], [-27, 53 * k], [-20, 13 * k]], tint(m.mid));
    poly([[6, 13 * k], [-20, 50 * k], [-27, 53 * k], [-20, 13 * k]], tint(m.dark));
    for (let i = 1; i <= 4; i++) {
      const f = i / 5;
      const a = at(17 - 34 * f, (13 + 40 * f) * k), b = at(-20 - 7 * f, (13 + 40 * f) * k);
      g.lineStyle(1.6, m.edge, 0.95); g.lineBetween(a.x, a.y, b.x, b.y);
      g.fillStyle(tint(tones.lit), 0.6 + 0.4 * Math.sin(t * 9 - i)); g.fillCircle(a.x, a.y, 1.8);
    }
    const l0 = at(18, 13 * k), l1 = at(-16, 54 * k);
    g.lineStyle(2.4, tint(m.shine), 0.9); g.lineBetween(l0.x, l0.y, l1.x, l1.y);
    // The claw at the wing tip is the gun.
    const m0 = at(-18, 52 * k), m1 = at(6, 52 * k);
    g.lineStyle(5, m.edge, 1); g.lineBetween(m0.x, m0.y, m1.x, m1.y);
    g.lineStyle(2.6, tint(m.lit), 1); g.lineBetween(m0.x, m0.y, m1.x, m1.y);
    g.fillStyle(tint(tones.hot), 0.95); g.fillCircle(m1.x, m1.y, 2.2);
    // Tail fin, the back tentacle.
    poly([[-22, 8 * k], [-46, 27 * k], [-53, 26 * k], [-40, 7 * k]], m.edge);
    poly([[-24, 9 * k], [-46, 24 * k], [-50, 24 * k], [-39, 8 * k]], tint(m.mid));
  }
  // Hull and nose.
  poly([[56, 0], [34, 11], [4, 21], [-34, 17], [-42, 8], [-42, -8], [-34, -17], [4, -21], [34, -11]], m.edge);
  poly([[53, 0], [33, 9], [4, 18], [-33, 14.5], [-39, 6], [-39, -6], [-33, -14.5], [4, -18], [33, -9]], tint(m.mid));
  poly([[53, 0], [33, 9], [4, 18], [-33, 14.5], [-39, 6], [-39, 0]], tint(m.dark), 0.7);
}

/** The cowl over the pilot: nose plates and a canopy rim, leaving the face looking out. */
export function drawJetOver(
  g: G, tint: GravityColorFn, tones: GravityTones, x: number, y: number, ang: number, red: boolean, t: number,
): void {
  const m: Plate = red ? RED_STEEL : STEEL;
  const c = Math.cos(ang), s = Math.sin(ang);
  const at = (f: number, sd: number): Pt => ({ x: x + c * f - s * sd, y: y + s * f + c * sd });
  const tri = (a: Pt, b: Pt, d: Pt, col: number, al = 1): void => { g.fillStyle(col, al); g.fillTriangle(a.x, a.y, b.x, b.y, d.x, d.y); };
  // Nose cone, two-tone.
  tri(at(58, 0), at(20, 12), at(20, -12), m.edge);
  tri(at(55, 0), at(22, 10), at(22, 0), tint(m.mid));
  tri(at(55, 0), at(22, 0), at(22, -10), tint(m.lit));
  // Two bands wrapped round the body like fingers.
  for (const k of [-1, 1]) {
    for (const f of [15, -15]) {
      const a = at(f, 22 * k), b = at(f * 0.7, 13 * k);
      g.lineStyle(7, m.edge, 1); g.lineBetween(a.x, a.y, b.x, b.y);
      g.lineStyle(4, tint(m.lit), 1); g.lineBetween(a.x, a.y, b.x, b.y);
      g.fillStyle(tint(tones.hot), 1); g.fillCircle(b.x, b.y, 2);
    }
  }
  // Canopy glass over the pilot.
  g.lineStyle(2.2, tint(m.shine), 0.85);
  g.beginPath(); g.arc(x, y, 21, ang - 1.1, ang + 1.1, false); g.strokePath();
  g.lineStyle(1.4, tint(tones.hot), 0.5 + 0.3 * Math.sin(t * 5));
  g.beginPath(); g.arc(x, y, 24, ang - 0.7, ang + 0.7, false); g.strokePath();
  // Air folding round the nose.
  for (const k of [-1, 1]) {
    g.fillStyle(tint(red ? GRAVITY.fire : tones.lit), 0.4);
    gravArm(g, x, y, ang + k * 0.06, 66, 40, 3, k * 1.5);
  }
}

/** A gun round: a short violet tracer. */
export function drawTracer(g: G, tint: GravityColorFn, tones: GravityTones, x: number, y: number, ang: number): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  g.lineStyle(5, tint(tones.body), 0.45); g.lineBetween(x - c * 20, y - s * 20, x, y);
  g.lineStyle(2.4, tint(tones.lit), 0.95); g.lineBetween(x - c * 14, y - s * 14, x, y);
  g.fillStyle(tint(GRAVITY.white), 1); g.fillCircle(x, y, 1.9);
}

/** A gravity rocket: a black warhead dragging a well behind it. */
export function drawRocket(g: G, tint: GravityColorFn, tones: GravityTones, x: number, y: number, ang: number, t: number): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  g.fillStyle(tint(tones.lit), 0.7); plume(g, x - c * 10, y - s * 10, ang + Math.PI, 40, 6, 5, t * 18);
  g.fillStyle(tint(GRAVITY.white), 0.8); plume(g, x - c * 10, y - s * 10, ang + Math.PI, 18, 2.6, 1, t * 24);
  g.lineStyle(10, STEEL.edge, 1); g.lineBetween(x - c * 11, y - s * 11, x + c * 6, y + s * 6);
  g.lineStyle(7, tint(STEEL.mid), 1); g.lineBetween(x - c * 10, y - s * 10, x + c * 5, y + s * 5);
  for (const k of [-1, 1]) {
    g.fillStyle(tint(STEEL.lit), 1);
    g.fillTriangle(x - c * 4 - s * 3 * k, y - s * 4 + c * 3 * k, x - c * 14 - s * 3 * k, y - s * 14 + c * 3 * k, x - c * 15 - s * 10 * k, y - s * 15 + c * 10 * k);
  }
  g.fillStyle(tint(GRAVITY.void), 1); g.fillCircle(x + c * 8, y + s * 8, 5.4);
  g.lineStyle(1.8, tint(tones.hot), 1); g.strokeCircle(x + c * 8, y + s * 8, 5.4 + Math.sin(t * 20));
}
