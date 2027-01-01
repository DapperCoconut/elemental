import Phaser from 'phaser';
import { TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from './ElementVisuals';
import { SND, SandColorFn, SandFx, coin, grains, jitter } from './SandVisuals';

/** Sand's magic: the djinn's eye, the scarabs and their tentacles, the smuggler's wares, the wheel they are sold from and the soul sand bar. */

type G = Phaser.GameObjects.Graphics;
const P = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);

/** The eye of the djinn. `open` 0…1 parts the lids; `look` is where the slit points. */
export function djinnEye(g: G, tint: SandColorFn, x: number, y: number, r: number, open: number, look: number, t: number, alpha: number, white = 0): void {
  if (alpha <= 0.01) return;
  const h = r * 0.62 * Math.max(0.04, open);
  // Smoke curling off the corners.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + t * 0.35, w = r * (1.06 + 0.1 * Math.sin(t * 2.4 + i * 1.9));
    g.fillStyle(tint(i % 2 ? SND.djinnDeep : SND.djinn), alpha * 0.16); g.fillCircle(x + Math.cos(a) * w, y + Math.sin(a) * (h + r * 0.16), r * 0.24);
  }
  const lid: Phaser.Geom.Point[] = [];
  for (let i = 0; i <= 18; i++) { const u = i / 18; lid.push(P(x - r + u * r * 2, y - Math.sin(u * Math.PI) * h)); }
  for (let i = 18; i >= 0; i--) { const u = i / 18; lid.push(P(x - r + u * r * 2, y + Math.sin(u * Math.PI) * h)); }
  g.fillStyle(tint(SND.djinnDeep), alpha * 0.94); g.fillPoints(lid, true);
  const ix = x + Math.cos(look) * r * 0.2, iy = y + Math.sin(look) * h * 0.24, ir = Math.min(h * 0.92, r * 0.52);
  g.fillStyle(tint(SND.djinn), alpha); g.fillCircle(ix, iy, ir);
  g.lineStyle(Math.max(1, r * 0.02), tint(SND.djinnLit), alpha * 0.7);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + Math.sin(t) * 0.2, q = 0.55 + 0.2 * jitter(i, 3); g.lineBetween(ix + Math.cos(a) * ir * q, iy + Math.sin(a) * ir * q, ix + Math.cos(a) * ir * 0.95, iy + Math.sin(a) * ir * 0.95); }
  g.lineStyle(Math.max(1, r * 0.03), tint(SND.gold), alpha * 0.9); g.strokeCircle(ix, iy, ir);
  const pw = ir * (0.3 + 0.1 * Math.sin(t * 3.1));
  g.fillStyle(tint(0x050208), alpha); g.fillEllipse(ix, iy, pw * 2, ir * 1.72);
  if (white > 0) { g.fillStyle(tint(SND.soul), alpha * white); g.fillEllipse(ix, iy, pw * 1.5, ir * 1.4); }
  g.fillStyle(tint(0xffffff), alpha * 0.85); g.fillCircle(ix - ir * 0.34, iy - ir * 0.36, Math.max(1, ir * 0.13));
  // Kohl: the heavy gold-edged lids and the two strokes under the eye.
  g.lineStyle(Math.max(1.5, r * 0.075), tint(SND.djinnDeep), alpha); g.strokePoints(lid, true);
  g.lineStyle(Math.max(1, r * 0.026), tint(SND.gold), alpha); g.strokePoints(lid, true);
  g.lineStyle(Math.max(1, r * 0.045), tint(SND.gold), alpha * 0.9);
  g.lineBetween(x - r * 0.14, y + h * 1.05, x - r * 0.26, y + h + r * 0.34);
  g.beginPath(); g.moveTo(x + r * 0.16, y + h * 1.04);
  for (let i = 0; i <= 12; i++) { const a = -0.6 + (i / 12) * 4.6, q = r * 0.17 * (1 - i / 16); g.lineTo(x + r * 0.44 + Math.cos(a) * q, y + h + r * 0.2 + Math.sin(a) * q); }
  g.strokePath();
}

export interface SellCoin { a: number; d: number; spin: number; delay: number }

/** Sellout, `k` 0…1: the eye opens round the seller, the coins wind down into its pupil, and come out as soul sand. */
export function sellout(g: G, tint: SandColorFn, x: number, y: number, coins: SellCoin[], k: number, t: number): void {
  const open = k < 0.18 ? k / 0.18 : k > 0.82 ? Math.max(0, (1 - k) / 0.18) : 1, r = 104 * (0.7 + 0.3 * Math.min(1, k * 5));
  djinnEye(g, tint, x, y, r, open, Math.sin(t * 2) * 0.6 + Math.PI / 2, t, Math.min(1, open * 1.4) * 0.88, Phaser.Math.Clamp((k - 0.3) * 1.6, 0, 1));
  for (let i = 0; i < 3; i++) {
    g.lineStyle(2, tint(i ? SND.djinnLit : SND.gold), 0.5 * open);
    g.beginPath(); g.arc(x, y, r * (1.06 + i * 0.07), t * (i % 2 ? -2 : 1.6) + i * 2, t * (i % 2 ? -2 : 1.6) + i * 2 + 3.6); g.strokePath();
  }
  for (const c of coins) {
    const u = Phaser.Math.Clamp((k - 0.1 - c.delay * 0.45) / 0.4, 0, 1);
    if (u >= 1) continue;
    const out = Math.min(1, k * 7), a = c.a + u * u * 9, d = c.d * out * (1 - u * u);
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.82;
    if (u > 0.05) { g.lineStyle(2, tint(u > 0.5 ? SND.soulMid : SND.gold), 0.45 * (1 - u)); g.lineBetween(px, py, x + Math.cos(a - 0.34) * d * 1.05, y + Math.sin(a - 0.34) * d * 0.86); }
    coin(g, tint, px, py, 5.4 * (1 - u * 0.5), c.spin + t * 9, 1, u > 0.55 ? 1 : 0);
  }
  // White sand fountaining back up into the seller.
  if (k > 0.34) for (let i = 0; i < 34; i++) {
    const u = (t * 1.3 + jitter(4, i)) % 1, a = jitter(5, i) * TAU, q = 34 * (1 - u) + 5;
    g.fillStyle(tint(i % 3 ? SND.soul : SND.soulDeep), (1 - u) * 0.95 * open); g.fillRect(x + Math.cos(a + u * 4) * q, y + Math.sin(a + u * 4) * q * 0.7 - u * 48, 2.4, 2.8);
  }
}

// ── Scarabs ───────────────────────────────────────────────────────────────

/** A tentacle of running sand between two points. `sway` bows it; `fade` 0…1 lets it fall apart into grains. */
export function sandTentacle(g: G, tint: SandColorFn, x0: number, y0: number, x1: number, y1: number, sway: number, w: number, t: number, fade: number, seed: number, alpha = 1): void {
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, n = 14, L: Phaser.Geom.Point[] = [], R: Phaser.Geom.Point[] = [], M: Phaser.Geom.Point[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, b = Math.sin(u * Math.PI) * sway + Math.sin(u * 7 - t * 9 + seed) * 5 * Math.sin(u * Math.PI), q = w * (1 - u * 0.62);
    const px = x0 + dx * u + nx * b, py = y0 + dy * u + ny * b;
    L.push(P(px + nx * q, py + ny * q)); R.unshift(P(px - nx * q, py - ny * q)); M.push(P(px + nx * q * 0.3, py + ny * q * 0.3));
  }
  const a = alpha * (1 - fade);
  if (a > 0.02) {
    g.fillStyle(tint(SND.deep), a * (1 - fade)); g.fillPoints([...L, ...R], true);
    g.lineStyle(Math.max(1, w * 0.5), tint(SND.stoneWarmLit), a * 0.8 * (1 - fade)); g.strokePoints(M);
    g.lineStyle(1, tint(SND.goldDeep), a * 0.7 * (1 - fade)); g.strokePoints(L); g.strokePoints(R);
  }
  for (let i = 0; i < 26; i++) {
    const p = M[Math.floor(((jitter(seed, i) + t * 0.8 * (1 - fade)) % 1) * n)], s = (jitter(seed, i + 30) - 0.5) * w * (2.4 + fade * 9);
    g.fillStyle(tint(i % 5 === 0 ? SND.goldHot : SND.sand), a * 0.95); g.fillRect(p.x + nx * s, p.y + ny * s + fade * fade * 46 * (0.4 + jitter(seed, i + 60)), 2.2, 3);
  }
}

/** A golden scarab, emerald on its back: an orb like everyone else here, with ball feet and big eyes. */
export function scarab(g: G, tint: SandColorFn, x: number, y: number, ang: number, s: number, t: number, alpha: number): void {
  const ca = Math.cos(ang), sa = Math.sin(ang), at = (u: number, v: number): Phaser.Geom.Point => P(x + ca * u - sa * v, y + sa * u + ca * v), r = 9 * s, buzz = Math.sin(t * 60) * 0.35;
  g.fillStyle(tint(SND.gold), alpha * 0.2); g.fillCircle(x, y, r * 2);
  for (const q of [-1, 1]) {
    // Gauze wings out from under the case.
    g.fillStyle(tint(SND.emeraldLit), alpha * 0.45); g.fillPoints([at(1 * s, q * 4 * s), at(-7 * s, q * (17 + buzz * 6) * s), at(-15 * s, q * (11 + buzz * 4) * s), at(-7 * s, q * 3 * s)], true);
    for (let i = 0; i < 3; i++) { const f = at((5 - i * 5.5) * s, q * (r + 1.4 * s)); drawCritterBall(g, f.x, f.y, 2.3 * s, tint(SND.goldDeep), alpha); }
  }
  drawCritterOrb(g, x, y, r, tint(SND.gold), alpha);
  const e1 = at(-1 * s, 0), e2 = at(-r * 0.95, 0);
  g.fillStyle(tint(SND.emeraldDeep), alpha); g.fillPoints([at(1.5 * s, -5.6 * s), at(1.5 * s, 5.6 * s), at(-5 * s, 5.4 * s), e2, at(-5 * s, -5.4 * s)], true);
  g.fillStyle(tint(SND.emerald), alpha); g.fillPoints([at(0.6 * s, -4.3 * s), at(0.6 * s, 4.3 * s), at(-5 * s, 4 * s), at(-7.4 * s, 0), at(-5 * s, -4 * s)], true);
  g.fillStyle(tint(SND.emeraldLit), alpha * 0.9); g.fillPoints([at(0 * s, -3.4 * s), at(-4 * s, -3.2 * s), at(-3 * s, -1 * s), at(0, -1 * s)], true);
  g.lineStyle(1.3 * s, tint(SND.gold), alpha); g.lineBetween(e1.x, e1.y, e2.x, e2.y);
  for (const q of [-1, 1]) { const a = at(r * 0.8, q * 3 * s), b = at(r * 1.5, q * 4.6 * s), c = at(r * 1.8, q * 2 * s); g.lineStyle(1.8 * s, tint(SND.goldDeep), alpha); g.lineBetween(a.x, a.y, b.x, b.y); g.lineBetween(b.x, b.y, c.x, c.y); }
  const h = at(r * 0.5, 0); drawCritterEyes(g, h.x, h.y, r * 0.95, ang, alpha); drawCritterGlint(g, x, y, r, alpha);
}

// ── Wares ─────────────────────────────────────────────────────────────────

export type WareId = 'bomb' | 'whip' | 'tomb' | 'shield' | 'boots' | 'ankh';

/** The little picture of a ware, in a 30px box. */
export function wareIcon(g: G, tint: SandColorFn, id: WareId, x: number, y: number, t: number, alpha: number, s = 1): void {
  if (id === 'bomb') { sandBomb(g, tint, x, y + 2 * s, 10 * s, t, alpha); return; }
  if (id === 'ankh') { ankh(g, tint, x, y, 13 * s, 0, t, alpha); return; }
  if (id === 'whip') {
    const pts: Phaser.Geom.Point[] = []; for (let i = 0; i <= 16; i++) { const u = i / 16, a = u * 5.4 - 0.6; pts.push(P(x - 2 * s + Math.cos(a) * (12 - u * 8) * s, y + Math.sin(a) * (11 - u * 7) * s)); }
    g.lineStyle(5 * s, tint(SND.deep), alpha); g.strokePoints(pts); g.lineStyle(2.4 * s, tint(SND.stoneWarmLit), alpha); g.strokePoints(pts);
    g.fillStyle(tint(SND.goldHot), alpha); g.fillTriangle(x + 7 * s, y - 12 * s, x + 15 * s, y - 15 * s, x + 11 * s, y - 5 * s);
  } else if (id === 'tomb') {
    g.fillStyle(tint(SND.dark), alpha); g.fillEllipse(x, y + 6 * s, 30 * s, 15 * s); g.fillStyle(tint(SND.sand), alpha); g.fillEllipse(x, y + 5 * s, 23 * s, 10 * s);
    for (let i = -1; i <= 1; i++) { const h = (13 + (i ? 0 : 6)) * s; g.fillStyle(tint(SND.stoneWarmLit), alpha); g.fillTriangle(x + i * 8 * s - 4 * s, y + 6 * s, x + i * 8 * s + 4 * s, y + 6 * s, x + i * 8 * s, y + 6 * s - h); g.fillStyle(tint(SND.deep), alpha); g.fillTriangle(x + i * 8 * s, y + 6 * s, x + i * 8 * s + 4 * s, y + 6 * s, x + i * 8 * s, y + 6 * s - h); }
  } else if (id === 'shield') {
    for (const [q, c] of [[14, SND.goldDeep], [12, SND.sand], [8, SND.deep]] as const) { g.fillStyle(tint(c), alpha); g.fillPoints([P(x - q * s, y - q * 0.75 * s), P(x, y - q * s), P(x + q * s, y - q * 0.75 * s), P(x + q * 0.8 * s, y + q * 0.35 * s), P(x, y + q * 1.1 * s), P(x - q * 0.8 * s, y + q * 0.35 * s)], true); }
    g.fillStyle(tint(SND.goldHot), alpha); g.fillCircle(x, y - 1 * s, 3.4 * s);
  } else {
    g.fillStyle(tint(SND.wood), alpha); g.fillPoints([P(x - 7 * s, y - 11 * s), P(x + 2 * s, y - 11 * s), P(x + 3 * s, y + 1 * s), P(x + 12 * s, y + 5 * s), P(x + 12 * s, y + 10 * s), P(x - 7 * s, y + 10 * s)], true);
    g.fillStyle(tint(SND.gold), alpha); g.fillRect(x - 8 * s, y - 12 * s, 11 * s, 3 * s); g.fillRect(x - 7 * s, y + 9 * s, 19 * s, 2.4 * s);
    g.fillStyle(tint(SND.soul), alpha); const f = Math.sin(t * 8) * 2 * s;
    for (let i = 0; i < 3; i++) g.fillTriangle(x - 5 * s, y - 4 * s + i * 4 * s, x - (18 - i * 3) * s, y - 11 * s + i * 5 * s - f, x - 5 * s, y + i * 4 * s);
  }
}

export function sandBomb(g: G, tint: SandColorFn, x: number, y: number, r: number, t: number, alpha: number): void {
  g.fillStyle(tint(SND.dark), alpha); g.fillCircle(x, y, r); g.fillStyle(tint(SND.deep), alpha); g.fillCircle(x, y, r * 0.86); g.fillStyle(tint(SND.sand), alpha); g.fillCircle(x - r * 0.12, y - r * 0.14, r * 0.62);
  grains(g, tint, x, y, r * 0.8, 9, alpha * 0.8, { seed: 4, color: SND.dark });
  g.lineStyle(Math.max(1, r * 0.18), tint(SND.goldDeep), alpha); g.strokeEllipse(x, y, r * 1.9, r * 0.66);
  g.fillStyle(tint(SND.iron), alpha); g.fillRect(x - r * 0.28, y - r * 1.2, r * 0.56, r * 0.4);
  const fx = x + r * 0.5, fy = y - r * 1.55; g.lineStyle(1.6, tint(SND.stoneWarmLit), alpha); g.lineBetween(x, y - r * 1.15, fx, fy);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + t * 9; g.lineStyle(1.5, tint(i % 2 ? SND.flame : SND.flameHot), alpha); g.lineBetween(fx, fy, fx + Math.cos(a) * r * 0.5, fy + Math.sin(a) * r * 0.5); }
}

export function ankh(g: G, tint: SandColorFn, x: number, y: number, s: number, lean: number, t: number, alpha: number, charge = 0): void {
  const ca = Math.cos(lean), sa = Math.sin(lean), at = (u: number, v: number): Phaser.Geom.Point => P(x + u * ca - v * sa, y + u * sa + v * ca);
  g.fillStyle(tint(SND.emerald), alpha * (0.14 + charge * 0.2)); g.fillCircle(x, y, s * 1.35);
  const loop: Phaser.Geom.Point[] = []; for (let i = 0; i <= 18; i++) { const a = Math.PI / 2 + (i / 18) * TAU, q = 1 - 0.28 * Math.max(0, Math.sin(a)); loop.push(at(Math.cos(a) * s * 0.4 * q, -s * 0.46 + Math.sin(a) * s * 0.46)); }
  const stroke = (w: number, c: number): void => { g.lineStyle(w, tint(c), alpha); g.strokePoints(loop, true); const a = at(0, 0), b = at(0, s), l = at(-s * 0.56, s * 0.12), r = at(s * 0.56, s * 0.12); g.lineBetween(a.x, a.y, b.x, b.y); g.lineBetween(l.x, l.y, r.x, r.y); };
  stroke(s * 0.36, SND.goldDeep); stroke(s * 0.23, SND.gold); stroke(s * 0.07, SND.goldHot);
  const c = at(0, s * 0.1); g.fillStyle(tint(SND.emeraldDeep), alpha); g.fillCircle(c.x, c.y, s * 0.19); g.fillStyle(tint(charge > 0.7 ? 0xffffff : SND.emeraldLit), alpha); g.fillCircle(c.x, c.y, s * (0.1 + 0.05 * Math.sin(t * 5)));
}

/** The sand shield: three bands of sand turning round the body, thinner as it is worn down. */
export function sandShield(g: G, tint: SandColorFn, x: number, y: number, left: number, t: number, alpha: number): void {
  const r = 33, n = Math.round(26 + left * 40);
  g.fillStyle(tint(SND.sand), alpha * (0.07 + left * 0.1)); g.fillCircle(x, y, r);
  for (let b = 0; b < 3; b++) { const s = t * (b === 1 ? -2.2 : 2) + b * 2.1, tilt = (b - 1) * 0.5; g.lineStyle(2 + left * 3, tint(b === 1 ? SND.stoneWarmLit : SND.deep), alpha * (0.3 + left * 0.4));
    const pts: Phaser.Geom.Point[] = []; for (let i = 0; i <= 16; i++) { const a = s + (i / 16) * 4.2, u = Math.cos(a) * r, v = Math.sin(a) * r * 0.42; pts.push(P(x + u * Math.cos(tilt) - v * Math.sin(tilt), y + u * Math.sin(tilt) + v * Math.cos(tilt))); } g.strokePoints(pts); }
  for (let i = 0; i < n; i++) { const a = jitter(2, i) * TAU + t * (1.5 + jitter(3, i)), q = r + (jitter(5, i) - 0.5) * 9; g.fillStyle(tint(i % 6 ? SND.sand : SND.goldHot), alpha * 0.9); g.fillRect(x + Math.cos(a) * q, y + Math.sin(a) * q, 2.3, 2.3); }
}

/** The tomb's ground: a sunken ring of sand turning inward, carved stones at its rim. */
export function tombFloor(g: G, tint: SandColorFn, x: number, y: number, r: number, t: number, alpha: number): void {
  g.fillStyle(tint(SND.dark), alpha * 0.5); g.fillCircle(x, y, r); g.fillStyle(tint(SND.deep), alpha * 0.5); g.fillCircle(x, y, r * 0.88);
  for (let arm = 0; arm < 4; arm++) { const pts: Phaser.Geom.Point[] = []; for (let i = 0; i <= 18; i++) { const u = i / 18, a = arm * TAU / 4 + t * 1.7 + u * 2.7; pts.push(P(x + Math.cos(a) * r * (1 - u) * 0.94, y + Math.sin(a) * r * (1 - u) * 0.94)); } g.lineStyle(6, tint(arm % 2 ? SND.sand : SND.stoneWarmLit), alpha * 0.5); g.strokePoints(pts); }
  grains(g, tint, x, y, r * 0.92, 34, alpha * 0.8, { seed: Math.floor(t * 9), color: SND.stoneWarmLit });
  g.lineStyle(3, tint(SND.goldDeep), alpha * 0.9); g.strokeCircle(x, y, r);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; g.fillStyle(tint(SND.shadow), alpha * 0.4); g.fillEllipse(px + 2, py + 5, 18, 7); g.fillStyle(tint(SND.dark), alpha); g.fillRect(px - 6, py - 13, 12, 17); g.fillStyle(tint(SND.stoneWarm), alpha); g.fillRect(px - 6, py - 15, 12, 5); g.fillStyle(tint(SND.gold), alpha * 0.9); g.fillRect(px - 2, py - 7, 4, 6); }
}

/** One purple bullet of the curse. */
export function curseBullet(g: G, tint: SandColorFn, x: number, y: number, ang: number, t: number, alpha: number): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  for (let i = 4; i >= 1; i--) { g.fillStyle(tint(SND.djinn), alpha * 0.16 * (5 - i)); g.fillCircle(x - ca * i * 7, y - sa * i * 7, 6 - i); }
  g.fillStyle(tint(SND.djinn), alpha); g.fillPoints([P(x + ca * 12, y + sa * 12), P(x - sa * 5, y + ca * 5), P(x - ca * 7, y - sa * 7), P(x + sa * 5, y - ca * 5)], true);
  g.fillStyle(tint(SND.djinnLit), alpha); g.fillCircle(x + ca * 2, y + sa * 2, 2.7 + Math.sin(t * 20) * 0.5);
}

// ── HUD ───────────────────────────────────────────────────────────────────

/** The soul sand bar: an hourglass laid on its side, white sand running along it, and a mark at each ware's price. */
export function soulBar(g: G, tint: SandColorFn, x: number, y: number, w: number, h: number, have: number, max: number, t: number, flash: number, marks: number[]): void {
  g.fillStyle(0x120d08, 0.85); g.fillRoundedRect(x - 3, y - 3, w + 6, h + 6, (h + 6) / 2);
  g.lineStyle(2, tint(SND.goldDeep), 1); g.strokeRoundedRect(x - 3, y - 3, w + 6, h + 6, (h + 6) / 2);
  const fw = w * Phaser.Math.Clamp(have / max, 0, 1);
  if (fw > 2) {
    const pts = [P(x + 1, y + h - 1), P(x + 1, y + 2)]; const n = Math.max(3, Math.round(fw / 7));
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push(P(x + 1 + u * (fw - 2), y + 2 + Math.sin(t * 2.4 + i * 0.9) * 1.1 + (u > 0.9 ? (u - 0.9) * h * 4 : 0))); }
    pts.push(P(x + fw - 1, y + h - 1));
    g.fillStyle(tint(SND.soulDeep), 1); g.fillPoints(pts, true);
    g.fillStyle(tint(SND.soul), 0.9); g.fillRect(x + 2, y + 3, Math.max(0, fw - 6), h * 0.44);
    for (let i = 0; i < Math.round(fw / 6); i++) { const u = (jitter(8, i) + t * 0.06 * (1 + jitter(9, i))) % 1; g.fillStyle(tint(i % 3 ? SND.soul : SND.soulDeep), 1); g.fillRect(x + u * (fw - 3), y + 3 + jitter(10, i) * (h - 6), 2, 1.6); }
  }
  for (const m of marks) { const mx = x + w * m / max, on = have >= m; g.fillStyle(tint(on ? SND.gold : SND.iron), on ? 1 : 0.9); g.fillTriangle(mx - 3, y + h + 5, mx + 3, y + h + 5, mx, y + h); }
  if (flash > 0) { g.lineStyle(3, tint(SND.soul), flash); g.strokeRoundedRect(x - 5, y - 5, w + 10, h + 10, (h + 10) / 2); }
  for (const q of [x - 6, x + w + 6]) { g.fillStyle(tint(SND.goldDeep), 1); g.fillRoundedRect(q - 4, y - 5, 8, h + 10, 2); g.fillStyle(tint(SND.gold), 1); g.fillRoundedRect(q - 3, y - 4, 5, h + 8, 2); }
}

export interface WheelSlot { id: WareId; cost: number; afford: boolean }
export const WHEEL_R = 92;
/** The middle of a slot, as an angle. The first is at the top. */
export const wheelAngle = (i: number, n: number): number => -Math.PI / 2 + (i / n) * TAU;

/** The smuggler's wheel: one cut of carpet per ware, round a djinn's eye. `k` opens it. */
export function smuggleWheel(g: G, tint: SandColorFn, x: number, y: number, slots: WheelSlot[], over: number, k: number, t: number): void {
  const n = slots.length, e = 1 - (1 - k) ** 3, R1 = 128 * e, R0 = 50 * e;
  g.fillStyle(0x0a0604, 0.5 * k); g.fillCircle(x, y, R1 + 16);
  for (let i = 0; i < n; i++) {
    const s = slots[i], mid = wheelAngle(i, n), half = Math.PI / n - 0.035, on = i === over, r1 = R1 + (on ? 9 : 0), pts: Phaser.Geom.Point[] = [];
    for (let j = 0; j <= 10; j++) { const a = mid - half + (j / 10) * half * 2; pts.push(P(x + Math.cos(a) * r1, y + Math.sin(a) * r1)); }
    for (let j = 10; j >= 0; j--) { const a = mid - half + (j / 10) * half * 2; pts.push(P(x + Math.cos(a) * R0, y + Math.sin(a) * R0)); }
    g.fillStyle(tint(s.afford ? (on ? 0x6a3aa8 : 0x3a2352) : 0x26221f), 0.95 * k); g.fillPoints(pts, true);
    g.lineStyle(on ? 3.4 : 2, tint(s.afford ? (on ? SND.goldHot : SND.gold) : SND.iron), k); g.strokePoints(pts, true);
    // A woven edge.
    g.fillStyle(tint(s.afford ? SND.gold : SND.iron), 0.75 * k);
    for (let j = 0; j < 7; j++) { const a = mid - half + ((j + 0.5) / 7) * half * 2; g.fillCircle(x + Math.cos(a) * (r1 - 7), y + Math.sin(a) * (r1 - 7), 1.7); }
    wareIcon(g, tint, s.id, x + Math.cos(mid) * WHEEL_R * e, y + Math.sin(mid) * WHEEL_R * e - 7, t, k * (s.afford ? 1 : 0.35), on ? 1.2 : 1);
  }
  g.fillStyle(tint(SND.djinnDeep), 0.3 * k); g.fillCircle(x, y, R0 - 3); g.lineStyle(2, tint(SND.gold), 0.9 * k); g.strokeCircle(x, y, R0 - 3);
}

// ── Fx ────────────────────────────────────────────────────────────────────

export class SandMagicFx extends SandFx {
  /** A scarab landing: petals of gold round an emerald heart, gems and grains thrown out. */
  scry(x: number, y: number, r: number, power: number): void {
    const seed = Math.random() * 999, s = r * (0.9 + power * 0.35);
    this.flashIn(x, y, s * 0.34, 0xffffff, SND.emeraldLit, 10);
    this.anim(9, 560, (g, t) => {
      const e = 1 - (1 - t) ** 3, a = 1 - t;
      for (let i = 0; i < 8; i++) {
        const b = (i / 8) * TAU + seed, l = s * (0.35 + e * 0.65), w = 0.2 * a + 0.05, c = i % 2 ? SND.gold : SND.emerald;
        g.fillStyle(this.tint(c), a * 0.75); g.fillPoints([P(x, y), P(x + Math.cos(b - w) * l * 0.6, y + Math.sin(b - w) * l * 0.6), P(x + Math.cos(b) * l, y + Math.sin(b) * l), P(x + Math.cos(b + w) * l * 0.6, y + Math.sin(b + w) * l * 0.6)], true);
      }
      g.lineStyle(5 * a, this.tint(SND.emerald), a); g.strokeCircle(x, y, s * e * 0.86); g.lineStyle(2.4 * a, this.tint(SND.goldHot), a); g.strokeCircle(x, y, s * e);
      for (let i = 0; i < 9; i++) { const b = jitter(seed, i) * TAU, d = s * e * (0.6 + jitter(seed, i + 9) * 0.7), q = (3 + jitter(seed, i + 20) * 4) * a; g.fillStyle(this.tint(i % 2 ? SND.emeraldLit : SND.goldHot), a); g.fillPoints([P(x + Math.cos(b) * d, y + Math.sin(b) * d - q), P(x + Math.cos(b) * d + q * 0.6, y + Math.sin(b) * d), P(x + Math.cos(b) * d, y + Math.sin(b) * d + q), P(x + Math.cos(b) * d - q * 0.6, y + Math.sin(b) * d)], true); }
      grains(g, this.tint, x, y + t * 16, s * (0.4 + e), 16, a * 0.9, { seed, color: SND.sand, size: 2.4 });
    });
  }

  /** The tentacle left behind when its scarab has gone off. */
  tentacleFade(x0: number, y0: number, x1: number, y1: number, sway: number, seed: number): void {
    this.anim(7, 620, (g, t) => sandTentacle(g, this.tint, x0, y0, x1, y1, sway, 5.5, seed + t * 0.5, t, seed));
  }

  /** The whip: a blade of sand swung through an arc `half` either side of `ang`. */
  whip(x: number, y: number, ang: number, reach: number, half: number): void {
    const seed = Math.random() * 99;
    this.anim(8, 400, (g, t) => {
      const head = ang - half + Math.min(1, t * 2.3) * half * 2, a = t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55;
      for (let b = 0; b < 3; b++) {
        const outer: Phaser.Geom.Point[] = [], inner: Phaser.Geom.Point[] = [], n = 18;
        for (let i = 0; i <= n; i++) { const u = i / n, q = head - u * Math.min(half * 1.9, head - (ang - half) + 0.02), R = reach * (1 - b * 0.07), w = reach * (0.3 - b * 0.08) * Math.sin((1 - u) * Math.PI * 0.5) * a; outer.push(P(x + Math.cos(q) * R, y + Math.sin(q) * R)); inner.unshift(P(x + Math.cos(q) * (R - w), y + Math.sin(q) * (R - w))); }
        g.fillStyle(this.tint([SND.deep, SND.sand, 0xfff6dd][b]), a * [0.75, 0.9, 1][b]); g.fillPoints([...outer, ...inner], true);
      }
      // The lash itself, hand to edge.
      if (t < 0.5) { const pts: Phaser.Geom.Point[] = []; for (let i = 0; i <= 10; i++) { const u = i / 10, q = head - Math.sin(u * Math.PI) * 0.4; pts.push(P(x + Math.cos(q) * reach * u, y + Math.sin(q) * reach * u)); } g.lineStyle(7, this.tint(SND.deep), a); g.strokePoints(pts); g.lineStyle(3, this.tint(SND.stoneWarmLit), a); g.strokePoints(pts); }
      for (let i = 0; i < 30; i++) { const q = ang - half + jitter(seed, i) * (head - ang + half), d = reach * (0.7 + jitter(seed, i + 30) * 0.4 + t * 0.12); g.fillStyle(this.tint(i % 4 ? SND.sand : SND.goldHot), a); g.fillRect(x + Math.cos(q) * d, y + Math.sin(q) * d, 2.6, 2.6); }
    });
  }

  /** One blast out of the tomb: a spike of sand jumping up. */
  tombSpike(x: number, y: number, r: number): void {
    const seed = Math.random() * 99;
    this.anim(8, 420, (g, t) => {
      const h = 62 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.62) * (1 - t * 0.3), a = t < 0.5 ? 1 : 2 - t * 2;
      g.fillStyle(this.tint(SND.dark), a * 0.5); g.fillEllipse(x, y, r * 1.8, r);
      for (let i = -2; i <= 2; i++) { const q = h * (1 - Math.abs(i) * 0.26), px = x + i * r * 0.32, lean = i * 9; g.fillStyle(this.tint(SND.stoneWarmLit), a); g.fillTriangle(px - r * 0.24, y, px + r * 0.05, y, px + lean, y - q); g.fillStyle(this.tint(SND.deep), a); g.fillTriangle(px + r * 0.05, y, px + r * 0.26, y, px + lean, y - q); }
      grains(g, this.tint, x, y - h * 0.5, r * (0.6 + t), 20, a, { seed, color: SND.sand, size: 3 });
    });
  }

  zap(x1: number, y1: number, x2: number, y2: number): void {
    this.anim(8.4, 220, (g, t) => { const a = 1 - t; g.lineStyle(7 * a, this.tint(SND.emerald), a * 0.4); g.lineBetween(x1, y1, x2, y2); g.lineStyle(3 * a, this.tint(SND.emeraldLit), a); g.lineBetween(x1, y1, x2, y2); g.lineStyle(1.2, this.tint(0xffffff), a); g.lineBetween(x1, y1, x2, y2); g.strokeCircle(x2, y2, 4 + t * 14); });
  }

  /** A boast of coins and light: a big purchase, a god's favour. */
  riches(x: number, y: number, n: number): void {
    const seed = Math.random() * 99;
    this.anim(10, 1100, (g, t) => { for (let i = 0; i < n; i++) { const a = jitter(seed, i) * TAU, v = 60 + jitter(seed, i + 50) * 130, px = x + Math.cos(a) * v * t, py = y + Math.sin(a) * v * t * 0.6 - 130 * t + 210 * t * t; coin(g, this.tint, px, py, 5, t * 14 + i, t < 0.7 ? 1 : (1 - t) / 0.3); } });
  }
}
