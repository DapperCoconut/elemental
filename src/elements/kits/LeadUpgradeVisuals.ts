import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { grain } from './mastery/Brush';
import { LD, LeadColorFn, drawGun, drawSlug, gunFrame, gunPoly } from './LeadVisuals';

/**
 * Art for Lead's upgrades and mastery: laced lead, the headache's veins, Lead Guide's cone, the dark market's ordnance,
 * molten lead, the two floating pistols and the needle.
 */

type Gfx = Phaser.GameObjects.Graphics;

export const LX = {
  violet: 0x9a5cff,
  violetLit: 0xd9b8ff,
  violetDark: 0x3c1a70,
  vein: 0x7a2ad8,
  hot: 0xff7a1a,
  hotLit: 0xffe2a0,
  hotDark: 0x9a1c08,
  slag: 0x3a3238,
};

/** Lead Lacing: the same art with its greys turned purple. */
const LACED: Record<number, number> = { [LD.lead]: 0x8456d8, [LD.leadLit]: 0xdcc0ff, [LD.leadDark]: 0x42207c, [LD.magic]: 0xb06aff };
export const lacedColor = (col: LeadColorFn): LeadColorFn => (base) => col(LACED[base] ?? base);
/** What laced and red-hot rounds are tinted. */
export const LACED_TINT = 0xb78cff;
export const MOLTEN_TINT = 0xff9a4a;

/**
 * The headache: cracks like veins breaking out round the body, longer and more branched the more it holds (`k` 0…1).
 * `left` 1…0 is the time until it goes off; they throb harder as it runs out.
 */
export function drawVeins(g: Gfx, col: LeadColorFn, x: number, y: number, bodyR: number, k: number, left: number, t: number, seed: number, alpha: number): void {
  const beat = 0.5 + 0.5 * Math.sin(t * (6 + 16 * (1 - left)));
  const n = 5 + Math.round(k * 8), reach = 7 + k * 44;
  g.fillStyle(col(LX.violet), (0.05 + 0.13 * k * beat) * alpha);
  g.fillCircle(x, y, bodyR + reach * 0.7);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const long = 0.55 + 0.45 * grain(seed, i), len = reach * long;
      let a = (i / n) * TAU + grain(seed, i + 40) * 0.5, px = x + Math.cos(a) * bodyR * 0.72, py = y + Math.sin(a) * bodyR * 0.72;
      const segs = 4;
      for (let j = 0; j < segs; j++) {
        a += (grain(seed + i, j) - 0.5) * 1.1;
        const q = (bodyR * 0.28 + len) / segs, nx = px + Math.cos(a) * q, ny = py + Math.sin(a) * q;
        const w = (1 - j / segs) * (1.6 + 2.4 * k);
        g.lineStyle(pass ? Math.max(0.7, w * 0.45) : w + 1.8, col(pass ? (beat > 0.6 ? LX.violetLit : LX.violet) : LX.violetDark), (pass ? 0.95 : 0.7) * alpha);
        g.lineBetween(px, py, nx, ny);
        // Side branches come in as it grows.
        if (j > 0 && k > 0.2 && grain(seed + i * 3, j) < 0.25 + k * 0.6) {
          const b = a + (grain(seed + i, j + 9) > 0.5 ? 0.95 : -0.95), bl = q * (0.5 + k * 0.6);
          g.lineBetween(nx, ny, nx + Math.cos(b) * bl, ny + Math.sin(b) * bl);
        }
        px = nx; py = ny;
      }
    }
  }
  // What time it has: a thin ring running out.
  if (left < 1) {
    g.lineStyle(2, col(LX.violetLit), (0.35 + 0.3 * beat) * alpha);
    g.beginPath(); g.arc(x, y, bodyR + 5, -Math.PI / 2, -Math.PI / 2 + TAU * left); g.strokePath();
  }
}

/** Poisoned, with nothing stored yet: a few dull beads of lead sweating out. */
export function drawPoisoned(g: Gfx, col: LeadColorFn, x: number, y: number, bodyR: number, t: number, alpha: number): void {
  for (let i = 0; i < 4; i++) {
    const ph = (t * 0.7 + i / 4) % 1, a = i * 1.9 + 0.6;
    g.fillStyle(col(i % 2 ? LX.violet : LD.lead), (1 - ph) * 0.85 * alpha);
    g.fillCircle(x + Math.cos(a) * bodyR * 0.8, y - 4 + ph * 20, 2.4 * (1 - ph * 0.5));
  }
}

/** The headache going off: everything it held, out through the skull. */
export function drawHeadache(g: Gfx, col: LeadColorFn, x: number, y: number, k: number, size: number, seed: number): void {
  const f = 1 - k, r = 34 + size * 62;
  g.fillStyle(col(LX.violetDark), 0.4 * f); g.fillCircle(x, y, r * (0.5 + 0.6 * k));
  g.fillStyle(col(LX.violet), 0.55 * f * f); g.fillCircle(x, y, r * (0.3 + 0.5 * k));
  g.fillStyle(0xffffff, 0.85 * f * f * f); g.fillCircle(x, y, r * 0.3 * f);
  const n = 9 + Math.round(size * 9);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + grain(seed, i) * 0.5, d0 = r * (0.25 + 0.7 * k), d1 = d0 + r * 0.42 * f, m = (d0 + d1) / 2, off = (grain(seed, i + 20) - 0.5) * 0.3;
    g.lineStyle(3.6 * f + 1, col(LX.vein), 0.9 * f);
    g.lineBetween(x + Math.cos(a) * d0, y + Math.sin(a) * d0, x + Math.cos(a + off) * m, y + Math.sin(a + off) * m);
    g.lineStyle(1.6, col(LX.violetLit), f);
    g.lineBetween(x + Math.cos(a + off) * m, y + Math.sin(a + off) * m, x + Math.cos(a) * d1, y + Math.sin(a) * d1);
  }
  g.lineStyle(3 * f + 0.5, col(LX.violetLit), 0.8 * f); g.strokeCircle(x, y, r * (0.35 + 0.85 * k));
}

/** Lead Guide: the cone closing in (`half` radians either side) until it is one line. `k` 0…1 how steady. */
export function drawGuideCone(g: Gfx, col: LeadColorFn, x: number, y: number, ang: number, half: number, len: number, k: number, t: number): void {
  if (half > 0.004) {
    g.fillStyle(col(LX.violet), 0.05 + 0.1 * k);
    g.slice(x, y, len, ang - half, ang + half, false); g.fillPath();
    for (let i = 1; i <= 3; i++) {
      const r = len * ((i / 3 + t * 0.35) % 1);
      g.lineStyle(1, col(LD.magic), 0.3 * (1 - r / len));
      g.beginPath(); g.arc(x, y, r, ang - half, ang + half); g.strokePath();
    }
  }
  const edge = k >= 1 ? LX.violetLit : LD.magic;
  for (const e of k >= 1 ? [0] : [-1, 1]) {
    const a = ang + e * half;
    for (let d = 26; d < len; d += 20) {
      const o = (d + t * 90) % len, f = 1 - o / len;
      g.lineStyle(k >= 1 ? 2.6 : 1.6, col(edge), (0.3 + 0.5 * k) * (0.35 + 0.65 * f));
      g.lineBetween(x + Math.cos(a) * o, y + Math.sin(a) * o, x + Math.cos(a) * Math.min(len, o + 11), y + Math.sin(a) * Math.min(len, o + 11));
    }
  }
  if (k >= 1) { g.lineStyle(7, col(LX.violet), 0.12 + 0.06 * Math.sin(t * 20)); g.lineBetween(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len); }
}

/** One gout of flame, `k` 0…1 through its life. */
export function drawFlameGout(g: Gfx, col: LeadColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  const f = 1 - k;
  g.fillStyle(col(k > 0.6 ? LX.slag : LX.hotDark), 0.35 * f); g.fillCircle(x, y, r * 1.15);
  for (let i = 0; i < 3; i++) {
    const a = seed + i * 2.1 + k * 3, d = r * 0.4;
    g.fillStyle(col(i ? LX.hot : LD.fire), 0.62 * f); g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.62 - 0.1 * i));
  }
  g.fillStyle(col(LX.hotLit), 0.85 * f * f); g.fillCircle(x, y, r * 0.42 * f + 1);
}

/** Flames licking up off a body that is alight. */
export function drawAlight(g: Gfx, col: LeadColorFn, x: number, y: number, bodyR: number, t: number, alpha: number): void {
  for (let i = 0; i < 6; i++) {
    const ph = (t * 1.5 + i * 0.37) % 1, px = x + Math.sin(i * 2.4 + t) * bodyR * 0.8, py = y + bodyR * 0.6 - ph * bodyR * 2, r = (1 - ph) * 5.4 + 1;
    g.fillStyle(col(LX.hot), 0.6 * (1 - ph) * alpha); g.fillCircle(px, py, r);
    g.fillStyle(col(LX.hotLit), 0.8 * (1 - ph) * alpha); g.fillCircle(px, py + 1, r * 0.45);
  }
}

/** A rocket: finned, banded, riding a hot tail. */
export function drawLeadRocket(g: Gfx, col: LeadColorFn, x: number, y: number, ang: number, s: number, t: number, lit: boolean, alpha = 1): void {
  const P = gunFrame(x, y, ang), S = (p: number[]): number[] => p.map((v) => v * s);
  if (lit) {
    for (let i = 0; i < 7; i++) {
      const u = -11 - i * 5, p = P(u * s, Math.sin(t * 34 + i * 1.4) * (1 + i * 0.6) * s);
      g.fillStyle(col(i < 2 ? LX.hotLit : i < 4 ? LX.hot : LX.slag), (0.85 - i * 0.11) * alpha); g.fillCircle(p.x, p.y, (4.4 - i * 0.2 + (i > 3 ? i * 0.5 : 0)) * s);
    }
  }
  gunPoly(g, P, S([-10, -2, -14, -6.4, -6, -3]), col(LD.band), alpha); gunPoly(g, P, S([-10, 2, -14, 6.4, -6, 3]), col(LD.band), alpha);
  gunPoly(g, P, S([-10, -3, 6, -3, 6, 3, -10, 3]), col(0x4a5a3a), alpha); gunPoly(g, P, S([-10, -3, 6, -3, 6, -1, -10, -1]), col(0x7f9464), alpha);
  gunPoly(g, P, S([1, -3, 3, -3, 3, 3, 1, 3]), col(LD.brass), alpha);
  gunPoly(g, P, S([6, -3, 10, -1.8, 13, 0, 10, 1.8, 6, 3]), col(LD.band), alpha);
}

/** A grenade, `z` px off the floor, its fuse (`k` 0…1 burnt) blinking faster. */
export function drawLeadGrenade(g: Gfx, shade: Gfx, col: LeadColorFn, x: number, y: number, z: number, spin: number, s: number, k: number, t: number, alpha = 1): void {
  shade.fillStyle(0x000000, 0.32 * alpha * (1 - Math.min(0.6, z / 90)));
  shade.fillEllipse(x, y + 5 * s, 15 * s * (1 - Math.min(0.5, z / 110)), 5 * s);
  const cy = y - z, P = gunFrame(x, cy, spin);
  g.fillStyle(col(0x23301c), alpha); g.fillCircle(x, cy, 7 * s);
  g.fillStyle(col(0x566b40), alpha); g.fillCircle(x - 0.6 * s, cy - 0.7 * s, 5.8 * s);
  g.lineStyle(1.1 * s, col(0x23301c), 0.9 * alpha);
  for (const o of [-2.4, 0, 2.4]) { const a = P(-5 * s, o * s), b = P(5 * s, o * s), c = P(o * s, -5 * s), d = P(o * s, 5 * s); g.lineBetween(a.x, a.y, b.x, b.y); g.lineBetween(c.x, c.y, d.x, d.y); }
  gunPoly(g, P, [-2 * s, -9.6 * s, 2 * s, -9.6 * s, 2.4 * s, -6 * s, -2.4 * s, -6 * s], col(LD.brass), alpha);
  const blink = Math.sin(t * (8 + k * 46)) > 0;
  const p = P(0, -9.6 * s);
  g.fillStyle(col(blink ? LX.hotLit : LD.band), alpha); g.fillCircle(p.x, p.y, (blink ? 2.6 : 1.7) * s);
}

/** What a dark-market gun leaves in the air or on the floor in place of plain shrapnel. */
export function drawMarketShard(
  g: Gfx, shade: Gfx, col: LeadColorFn, kind: 'flamer' | 'bazooka' | 'minigun' | 'sniper' | 'launcher', x: number, y: number, ang: number, spin: number,
  moving: boolean, t: number, alpha: number,
): void {
  if (moving) { g.fillStyle(col(LX.violet), 0.2 * alpha); g.fillCircle(x, y, 8); }
  const P = gunFrame(x, y, moving ? ang : spin);
  switch (kind) {
    case 'bazooka': drawLeadRocket(g, col, x, y, moving ? ang : spin, 0.8, t, moving, alpha); break;
    case 'launcher': drawLeadGrenade(g, shade, col, x, y, 0, spin, 0.75, moving ? 0.7 : 0.1, t + x, alpha); break;
    case 'sniper':
      // A whole rifle round, casing and all.
      gunPoly(g, P, [-10, -2.6, 2, -2.6, 2, 2.6, -10, 2.6], col(LD.brass), alpha); gunPoly(g, P, [-10, -2.6, 2, -2.6, 2, -1, -10, -1], col(LX.hotLit), 0.7 * alpha);
      gunPoly(g, P, [2, -2.2, 7, -1.6, 12, 0, 7, 1.6, 2, 2.2], col(LD.lead), alpha);
      break;
    case 'minigun':
      gunPoly(g, P, [-4, -1.2, 1.4, -1.2, 4.4, 0, 1.4, 1.2, -4, 1.2], col(LD.lead), alpha); gunPoly(g, P, [-4, -1.2, -1.6, -1.2, -1.6, 1.2, -4, 1.2], col(LD.brass), alpha);
      break;
    case 'flamer': {
      const w = Math.sin(t * 17 + x);
      gunPoly(g, P, [-4, -2.4, 1, -3.4, 4, 0, 1, 3, -3.4, 2.2], col(LX.hotDark), alpha);
      g.fillStyle(col(LX.hot), 0.7 * alpha); g.fillCircle(x, y - 3 - w, 3.6); g.fillStyle(col(LX.hotLit), 0.9 * alpha); g.fillCircle(x, y - 2.4 - w, 1.7);
      break;
    }
  }
}

/** A puddle: boiling lead (`lead`) or burning fuel. `k` 0…1 through its life. */
export function drawPuddle(g: Gfx, col: LeadColorFn, x: number, y: number, r: number, k: number, lead: boolean, t: number, seed: number): void {
  const f = Math.min(1, (1 - k) * 5) * Math.min(1, k * 24 + 0.25);
  const blob = (q: number, c: number, al: number): void => {
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < 18; i++) { const a = i * TAU / 18, d = r * q * (0.82 + 0.2 * grain(seed, i % 9) + 0.04 * Math.sin(t * 3 + i * 1.7)); pts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.72 }); }
    g.fillStyle(c, al * f); g.fillPoints(pts as Phaser.Math.Vector2[], true);
  };
  blob(1.18, col(LX.hotDark), 0.3);
  blob(1, col(lead ? LX.slag : LX.hotDark), 0.92);
  blob(0.84, col(lead ? LD.lead : LX.hot), 0.95);
  blob(0.62, col(LX.hot), lead ? 0.75 - 0.4 * k : 0.9);
  blob(0.36, col(LX.hotLit), 0.85 - 0.5 * k);
  // Bubbles coming up and bursting (or, on fuel, tongues of flame).
  for (let i = 0; i < 4; i++) {
    const ph = (t * (1.1 + i * 0.17) + grain(seed, i)) % 1, a = seed + i * 2.4, d = r * 0.55 * grain(seed, i + 12), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.7;
    if (lead) {
      g.fillStyle(col(LD.leadLit), 0.85 * f * (ph < 0.8 ? 1 : 0)); g.fillCircle(px, py, 1 + ph * 4);
      g.lineStyle(1, col(LX.hotLit), f * (ph < 0.8 ? 0.4 : 1 - (ph - 0.8) * 5)); g.strokeCircle(px, py, ph < 0.8 ? 1 + ph * 4 : 5 + (ph - 0.8) * 20);
    } else {
      g.fillStyle(col(LX.hot), 0.7 * f * (1 - ph)); g.fillCircle(px, py - ph * 15, (1 - ph) * 5); g.fillStyle(col(LX.hotLit), 0.8 * f * (1 - ph)); g.fillCircle(px, py - ph * 13, (1 - ph) * 2.4);
    }
  }
}

/** Red-hot metal: the tactical shotgun under Molten Lead. */
export function drawHotBarrel(g: Gfx, col: LeadColorFn, x: number, y: number, ang: number, s: number, t: number, alpha: number): void {
  const P = gunFrame(x, y, ang), hum = 0.75 + 0.25 * Math.sin(t * 9);
  gunPoly(g, P, [9, -4.2, 26, -4.2, 26, 3.6, 9, 3.6].map((v) => v * s), col(LX.hot), 0.28 * hum * alpha);
  gunPoly(g, P, [9, -3, 24, -3, 24, 0.2, 9, 0.2].map((v) => v * s), col(LX.hot), 0.85 * hum * alpha);
  gunPoly(g, P, [14, -2.4, 24, -2.4, 24, -0.6, 14, -0.6].map((v) => v * s), col(LX.hotLit), 0.85 * hum * alpha);
  for (let i = 0; i < 3; i++) { const ph = (t * 1.3 + i / 3) % 1, p = P((12 + i * 5) * s, 3 * s); g.fillStyle(col(LX.hot), 1 - ph); g.fillEllipse(p.x, p.y + ph * 13, 2.2, 3.6); }
}

/** Their steel, silvered by the magic that holds them: bright enough to pick out on a dark floor. */
const silvered = (col: LeadColorFn): LeadColorFn => (base) => {
  const c = Phaser.Display.Color.IntegerToColor(base), to = Phaser.Display.Color.IntegerToColor(0xd9b8ff), m = Phaser.Display.Color.Interpolate.ColorWithColor(c, to, 100, 62);
  return col(Phaser.Display.Color.GetColor(m.r, m.g, m.b));
};

/** One of the two pistols of Suppressing Fire, in the grip of a purple hand that is not there. */
export function drawFloatingPistol(g: Gfx, shade: Gfx, col: LeadColorFn, x: number, y: number, ang: number, recoil: number, heat: number, t: number, seed: number): void {
  const bob = Math.sin(t * 3 + seed) * 3, yy = y - 12 + bob;
  shade.fillStyle(0x000000, 0.22); shade.fillEllipse(x, y + 8, 18 - bob, 5);
  const P = gunFrame(x, yy, ang);
  g.fillStyle(col(LX.violet), 0.12 + 0.14 * heat); g.fillCircle(x, yy, 15 + heat * 4);
  // Wisps trailing out of the grip.
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.9 + i / 5) % 1, p = P(-5 - ph * 14, 5 + Math.sin(t * 5 + i * 2 + seed) * 4 * ph);
    g.fillStyle(col(i % 2 ? LX.violet : LX.violetLit), 0.6 * (1 - ph)); g.fillCircle(p.x, p.y, 3.2 * (1 - ph) + 0.6);
  }
  drawGun(g, silvered(col), 'pistol', x - Math.cos(ang) * recoil * 5, yy - Math.sin(ang) * recoil * 5, ang - recoil * 0.3 * (Math.cos(ang) < 0 ? -1 : 1), 1.3, 1, 0);
  // Ghostly fingers wrapped round it.
  for (let i = 0; i < 3; i++) { const p = P(-4.4 - i * 0.6, 1.8 + i * 2.3); g.fillStyle(col(LX.violetLit), 0.75); g.fillCircle(p.x, p.y, 2); g.fillStyle(0xffffff, 0.5); g.fillCircle(p.x - 0.5, p.y - 0.6, 0.7); }
  const e = P(2, -4.6); g.lineStyle(1.2, col(LX.violetLit), 0.5 + 0.3 * Math.sin(t * 7 + seed)); g.strokeEllipse(e.x, e.y + 6, 25, 9);
}

/** A mark over someone who takes more damage: a cracked crosshair. */
export function drawOpened(g: Gfx, col: LeadColorFn, x: number, y: number, t: number, big: boolean): void {
  const r = big ? 11 : 7, c = col(big ? 0xff4a5a : LX.violetLit), yy = y - 40 + Math.sin(t * 4) * 1.5;
  g.lineStyle(big ? 2.2 : 1.5, c, 0.9); g.strokeCircle(x, yy, r);
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + t * 1.2; g.lineBetween(x + Math.cos(a) * r * 0.5, yy + Math.sin(a) * r * 0.5, x + Math.cos(a) * r * 1.5, yy + Math.sin(a) * r * 1.5); }
  g.fillStyle(c, 1); g.fillCircle(x, yy, big ? 2.2 : 1.5);
}

/** The needle: a syringe of purple lead driven into his own side. `k` 0…1 pushed in; `held` how close to the plague. */
export function drawNeedle(g: Gfx, col: LeadColorFn, x: number, y: number, side: number, k: number, held: number, t: number, alpha: number): void {
  const hx = x + side * 13, hy = y + 6, ang = side > 0 ? Math.PI + 0.5 : -0.5;
  const P = gunFrame(hx - Math.cos(ang) * 22, hy - Math.sin(ang) * 22, ang), full = 1 - Math.max(k, held);
  gunPoly(g, P, [8, -0.7, 20, -0.5, 20, 0.5, 8, 0.7], col(LD.leadLit), alpha);
  gunPoly(g, P, [-10, -4.6, 8, -4.6, 8, 4.6, -10, 4.6], col(LD.coatDark), alpha);
  gunPoly(g, P, [-8.6, -3.2, 7, -3.2, 7, 3.2, -8.6, 3.2], col(0xdfe6f2), 0.75 * alpha);
  gunPoly(g, P, [7 - 15 * full, -3.2, 7, -3.2, 7, 3.2, 7 - 15 * full, 3.2], col(LX.violet), alpha);
  gunPoly(g, P, [-22 + 12 * (1 - full), -1.2, 7 - 15 * full, -1.2, 7 - 15 * full, 1.2, -22 + 12 * (1 - full), 1.2], col(LD.lead), alpha);
  gunPoly(g, P, [-23.6 + 12 * (1 - full), -5, -21 + 12 * (1 - full), -5, -21 + 12 * (1 - full), 5, -23.6 + 12 * (1 - full), 5], col(LD.brass), alpha);
  if (held <= 0) return;
  // Held: it climbs through him, and lead drips up out of the floor to meet it.
  drawVeins(g, col, x, y, 20, held * 0.8, 1, t, 4.2, 0.9 * alpha);
  g.lineStyle(3.4, col(LX.violetDark), 0.6 * alpha); g.strokeCircle(x, y, 36);
  g.lineStyle(3, col(LX.violetLit), 0.95 * alpha); g.beginPath(); g.arc(x, y, 36, -Math.PI / 2, -Math.PI / 2 + TAU * held); g.strokePath();
  for (let i = 0; i < 7; i++) { const ph = (t * 1.6 + i / 7) % 1, a = i * 0.9 + t; drawSlug(g, lacedColor(col), x + Math.cos(a) * 46 * (1 - ph), y + Math.sin(a) * 34 * (1 - ph), a + Math.PI, 0.75 * ph, alpha * ph); }
}

/** The plague's boost: a halo of bullets wheeling round him. */
export function drawBoost(g: Gfx, col: LeadColorFn, x: number, y: number, left: number, t: number, alpha: number): void {
  const n = Math.ceil(left * 8);
  g.lineStyle(1.4, col(LX.violetLit), 0.4 * alpha); g.strokeEllipse(x, y + 2, 84, 52);
  for (let i = 0; i < n; i++) { const a = t * 3.4 + i * TAU / 8; drawSlug(g, lacedColor(col), x + Math.cos(a) * 42, y + 2 + Math.sin(a) * 26, a + Math.PI / 2, 1.1, alpha); }
}
