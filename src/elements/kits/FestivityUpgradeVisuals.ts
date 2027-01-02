import Phaser from 'phaser';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, TAU } from './ElementVisuals';
import { drawGift, drawOrnament, drawTree, JOV, JovialityColorFn, ORNAMENT_HUES, star } from './JovialityVisuals';

/**
 * Festivity's second sheet: the rolling wrapping paper and the giant present (F), the sleigh and its confetti (E upgrade),
 * refunds (click upgrade), the grand tree (Q upgrade), and Krampus's own things: horned ornaments, mimics and
 * the sharpened cane. Painters only, called every frame by `JovialityKit`.
 */

type Gfx = Phaser.GameObjects.Graphics;
type Col = JovialityColorFn;

const KR = { coal: 0x17100f, hide: 0x3a221c, hideLit: 0x6b4030, horn: 0xcbb488, hornDark: 0x6e5836, ember: 0xff7a1e, hot: 0xffe08a, blood: 0xb3121c, bloodDark: 0x5a060c, bone: 0xf1e6cc };

// ── Wrap (F) ────────────────────────────────────────────────────────────────

/** The bundle, seen from above as it rolls: a fat striped tube across the way it goes, its loose sheet trailing behind. */
export function drawPaperRoll(g: Gfx, col: Col, x: number, y: number, ang: number, r: number, roll: number, t: number, a: number): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const at = (f: number, s: number): { x: number; y: number } => ({ x: x + ca * f - sa * s, y: y + sa * f + ca * s });
  const len = r * 1.25;
  // The sheet it leaves: waving, striped, thinning out.
  const n = 9;
  for (let i = n - 1; i >= 0; i--) {
    const b0 = -i * 11, b1 = -(i + 1) * 11, w = len * (1 - i * 0.05), wob = (k: number): number => Math.sin(t * 9 + k * 0.9) * 2.4;
    g.fillStyle(col(i % 2 ? JOV.trim : JOV.red), a * (1 - i / n) * 0.9);
    g.fillPoints([at(b0, -w + wob(i)), at(b0, w + wob(i)), at(b1, w + wob(i + 1)), at(b1, -w + wob(i + 1))], true);
  }
  g.fillStyle(0x000000, 0.26 * a);
  g.fillEllipse(x, y + r * 0.7, r * 2.5, r * 0.8);
  // The tube: dark rim, body, and bands of pattern turning over the top.
  const quad = (f0: number, f1: number, s: number): Phaser.Math.Vector2[] => [at(f0, -s), at(f0, s), at(f1, s), at(f1, -s)].map((p) => new Phaser.Math.Vector2(p.x, p.y));
  g.fillStyle(col(JOV.collarDark), a); g.fillPoints(quad(-r * 0.62, r * 0.62, len + 2), true);
  g.fillStyle(col(JOV.red), a); g.fillPoints(quad(-r * 0.5, r * 0.5, len), true);
  for (let i = 0; i < 4; i++) {
    const k = ((roll / TAU + i / 4) % 1 + 1) % 1, f = Math.cos(k * Math.PI) * r * 0.48, h = Math.sin(k * Math.PI);
    g.fillStyle(col(i % 2 ? JOV.green : JOV.trim), a * (0.35 + 0.65 * h)); g.fillPoints(quad(f - r * 0.09 * h - 0.6, f + r * 0.09 * h + 0.6, len), true);
    for (let s = -2; s <= 2; s++) { const p = at(f + r * 0.2 * h, s * len * 0.38); g.fillStyle(col(JOV.gold), a * h); star(g, p.x, p.y, 3.2, 1.4, roll); }
  }
  g.fillStyle(col(JOV.white), 0.3 * a); g.fillPoints(quad(-r * 0.2, -r * 0.02, len - 1), true);
  // The ends: paper wound on its card core.
  for (const s of [-1, 1]) {
    const p = at(0, s * (len + 1));
    g.fillStyle(col(JOV.trimShade), a); g.fillCircle(p.x, p.y, r * 0.5);
    g.lineStyle(1.2, col(JOV.red), 0.9 * a); g.strokeCircle(p.x, p.y, r * 0.36);
    g.fillStyle(col(JOV.trunk), a); g.fillCircle(p.x, p.y, r * 0.2);
  }
}

/** Somebody shut in a present: the box stands over them, kicks when it is struck, and tears open as its health goes. */
export function drawGiantGift(g: Gfx, col: Col, x: number, y: number, k: number, hurt: number, t: number, pop: number, a: number): void {
  const s = 62 * (0.3 + 0.7 * Phaser.Math.Easing.Back.Out(Math.min(1, pop)));
  const jx = Math.sin(t * 60) * 3.5 * hurt, hop = Math.abs(Math.sin(t * 7)) * 1.6;
  const bx = x + jx, by = y + 4 - hop;
  drawGift(g, col, bx, by, s, JOV.red, JOV.trim, t, a, hurt * 0.25);
  // Printed stars, and a tag with their name left blank.
  g.fillStyle(col(JOV.gold), 0.85 * a);
  for (const [ox, oy] of [[-0.32, -0.12], [0.3, 0.02], [-0.28, 0.3], [0.27, 0.34]]) star(g, bx + ox * s, by + oy * s, 4, 1.7, ox);
  g.fillStyle(col(JOV.paper), a); g.fillRoundedRect(bx + s * 0.16, by - s * 0.36, 15, 9, 2);
  g.lineStyle(1, col(JOV.ink), 0.7 * a); g.lineBetween(bx + s * 0.16 + 3, by - s * 0.36 + 4.5, bx + s * 0.16 + 12, by - s * 0.36 + 4.5);
  // Rips: dark gaps with a white torn edge, more and longer the weaker it is, eyes peering out of the widest.
  const rips = Math.ceil((1 - k) * 6);
  for (let i = 0; i < rips; i++) {
    const rx = bx + ((i * 0.37 + 0.13) % 1 - 0.5) * s * 0.84, ry = by - s * 0.2 + ((i * 0.53) % 1) * s * 0.5, len = 7 + (1 - k) * 12, d = i % 2 ? 1 : -1;
    const p = [{ x: rx, y: ry - len / 2 }, { x: rx + 4 * d, y: ry - 1 }, { x: rx + 1 * d, y: ry + len / 2 }, { x: rx - 3 * d, y: ry + 2 }];
    g.fillStyle(col(JOV.white), a); g.fillPoints(p.map((q) => ({ x: rx + (q.x - rx) * 1.5, y: ry + (q.y - ry) * 1.15 })), true);
    g.fillStyle(0x1a0c0c, a); g.fillPoints(p, true);
  }
  // Its health, as a ribbon along the foot.
  g.fillStyle(0x000000, 0.55 * a); g.fillRoundedRect(x - 27, y + s * 0.62, 54, 6, 3);
  g.fillStyle(col(k > 0.35 ? JOV.green : JOV.red), a); g.fillRoundedRect(x - 26, y + s * 0.62 + 1, Math.max(2, 52 * k), 4, 2);
}

/** Paper, ribbon and card flying off a burst present. */
export function drawPaperBurst(g: Gfx, col: Col, x: number, y: number, k: number, r = 90): void {
  if (k >= 1) return;
  const a = 1 - k, out = 1 - (1 - k) ** 2;
  g.lineStyle(7 * a, col(JOV.gold), 0.7 * a); g.strokeCircle(x, y, r * out * 0.8);
  for (let i = 0; i < 22; i++) {
    const ang = i * 2.39996, d = r * out * (0.45 + ((i * 41) % 10) / 16), px = x + Math.cos(ang) * d, py = y + Math.sin(ang) * d - 20 * Math.sin(k * Math.PI), w = 5 + (i % 4) * 2, rot = ang + k * 7;
    const c = Math.cos(rot) * w, s = Math.sin(rot) * w;
    g.fillStyle(col([JOV.red, JOV.trim, JOV.green, JOV.gold][i % 4]), a);
    g.fillTriangle(px + c, py + s, px - s * 0.7, py + c * 0.7, px - c * 0.6, py - s);
  }
}

// ── Kill of Kindness (E upgrade) ─────────────────────────────────────────────

/** A sleigh and two reindeer crossing overhead along `dir` (±1), with its shadow on the floor below. */
export function drawSleigh(g: Gfx, ground: Gfx, col: Col, x: number, floorY: number, dir: number, t: number, a: number, evil: boolean): void {
  const y = floorY - 128 + Math.sin(t * 4) * 3;
  ground.fillStyle(0x000000, 0.2 * a); ground.fillEllipse(x, floorY + 10, 86, 20); ground.fillEllipse(x + dir * 74, floorY + 10, 62, 14);
  const X = (v: number): number => x + dir * v;
  // A wake of stars.
  for (let i = 0; i < 9; i++) { const u = (i / 9 + t * 1.4) % 1; g.fillStyle(col(evil ? KR.ember : i % 2 ? JOV.gold : JOV.white), (1 - u) * 0.8 * a); star(g, X(-34 - u * 90), y + 8 + Math.sin(i * 2.3 + t * 3) * 9, 3.4 * (1 - u) + 1, 1.3, t * 3 + i); }
  g.lineStyle(2, col(evil ? KR.hornDark : JOV.trunkDark), a); g.lineBetween(X(26), y + 2, X(100), y - 8);
  // Reindeer: round bodies, ball hooves galloping, antlers, a nose.
  for (let d = 0; d < 2; d++) {
    const dx = X(58 + d * 36), dy = y - 7 + Math.sin(t * 9 + d * 2) * 3, hide = col(evil ? KR.coal : 0x9a6a3c);
    for (let i = 0; i < 4; i++) { const st = Math.sin(t * 16 + i * 1.6 + d); drawCritterBall(g, dx + dir * (i < 2 ? 7 : -7) + st * 4, dy + 12 - Math.max(0, Math.cos(t * 16 + i * 1.6 + d)) * 3, 2.7, hide, a); }
    drawCritterOrb(g, dx, dy, 11, hide, a);
    const hx = dx + dir * 10, hy = dy - 9;
    g.lineStyle(2, col(evil ? KR.horn : 0xd8bd8c), a);
    for (const s of [-1, 1]) { g.lineBetween(hx + s * 3, hy - 5, hx + s * 7, hy - 15); g.lineBetween(hx + s * 5.4, hy - 10.5, hx + s * 11, hy - 13); }
    drawCritterOrb(g, hx, hy, 7.6, hide, a);
    drawCritterEyes(g, hx, hy, 8.6, dir > 0 ? 0 : Math.PI, a, evil ? { glow: KR.ember } : {});
    g.fillStyle(col(d === 1 ? JOV.red : KR.coal), a); g.fillCircle(hx + dir * 7.4, hy + 2.6, 2.4);
  }
  // The sleigh: curled prow, runners, a sack.
  const body = col(evil ? KR.coal : JOV.red), trim = col(evil ? KR.blood : JOV.gold);
  drawCritterBall(g, X(-15), y - 15, 13, col(evil ? KR.hide : 0xa5682f), a);
  drawGift(g, col, X(-20), y - 25, 10, evil ? KR.blood : JOV.green, JOV.gold, t, a);
  g.fillStyle(trim, a); g.fillPoints([[-34, -19], [-28, 7], [22, 7], [34, -12], [28, -13], [18, -3], [-12, -4], [-25, -19]].map(([px, py]) => ({ x: X(px), y: y + py })), true);
  g.fillStyle(body, a); g.fillPoints([[-31, -16], [-26, 4], [20, 4], [28, -7], [18, 0], [-14, -1], [-26, -16]].map(([px, py]) => ({ x: X(px), y: y + py })), true);
  g.lineStyle(3, trim, a); g.lineBetween(X(-30), y + 14, X(26), y + 14); g.lineBetween(X(-20), y + 6, X(-22), y + 14); g.lineBetween(X(14), y + 6, X(16), y + 14);
  g.beginPath(); g.arc(X(26), y + 7, 7, dir > 0 ? Math.PI / 2 : Math.PI / 2, dir > 0 ? -Math.PI / 2 : Math.PI * 1.5, dir > 0); g.strokePath();
}

/** Where the sleigh's gift will come down and how wide it goes off. */
export function drawDropMark(g: Gfx, col: Col, x: number, y: number, r: number, k: number, t: number): void {
  g.lineStyle(2, col(JOV.gold), 0.35 + 0.4 * k); g.strokeCircle(x, y, r);
  g.fillStyle(col(JOV.red), 0.06 + 0.1 * k); g.fillCircle(x, y, r * k);
  for (let i = 0; i < 12; i++) { const a = t * 1.5 + (i / 12) * TAU; g.fillStyle(col(i % 2 ? JOV.red : JOV.white), 0.8); g.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, 2.4); }
}

/** The gift lands and goes off: a flash, a ring out to the edge, and a whole box of confetti and streamers. */
export function drawConfetti(g: Gfx, col: Col, x: number, y: number, k: number, r: number): void {
  if (k >= 1) return;
  const a = 1 - k, out = 1 - (1 - k) ** 3;
  g.fillStyle(col(JOV.white), 0.55 * Math.max(0, 1 - k * 4)); g.fillCircle(x, y, r * 0.7);
  g.lineStyle(9 * a + 1, col(JOV.gold), 0.75 * a); g.strokeCircle(x, y, r * out);
  g.lineStyle(3 * a + 0.5, col(JOV.white), 0.9 * a); g.strokeCircle(x, y, r * out * 0.9);
  for (let i = 0; i < 46; i++) {
    const ang = i * 2.39996, d = r * out * (0.3 + ((i * 53) % 20) / 24), px = x + Math.cos(ang) * d, py = y + Math.sin(ang) * d - 34 * Math.sin(k * Math.PI) * (0.4 + (i % 3) * 0.3) + 20 * k * k, rot = i + k * 11;
    const w = 3.4, h = 2.2 * Math.abs(Math.cos(rot)) + 0.5, c = Math.cos(ang + rot), s = Math.sin(ang + rot);
    g.fillStyle(col([...ORNAMENT_HUES, JOV.white][i % 7]), Math.min(1, a * 1.6));
    g.fillPoints([{ x: px - c * w - s * h, y: py - s * w + c * h }, { x: px + c * w - s * h, y: py + s * w + c * h }, { x: px + c * w + s * h, y: py + s * w - c * h }, { x: px - c * w + s * h, y: py - s * w - c * h }], true);
  }
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * TAU + 0.3; g.lineStyle(2.4, col(ORNAMENT_HUES[i % 6]), a); g.beginPath();
    for (let j = 0; j <= 8; j++) { const d = r * out * (0.25 + j * 0.085), w = Math.sin(j * 1.6 + k * 9) * 5; const px = x + Math.cos(ang) * d - Math.sin(ang) * w, py = y + Math.sin(ang) * d + Math.cos(ang) * w; if (j) g.lineTo(px, py); else g.moveTo(px, py); }
    g.strokePath();
  }
}

// ── Refunds (Click upgrade) ──────────────────────────────────────────────────

/** A mistake undone: the broken glass runs back in to a whole ornament, a gold arrow winds round it, and it lifts away. */
export function drawRefund(g: Gfx, col: Col, x: number, y: number, k: number, hue: number, evil: boolean): void {
  if (k >= 1) return;
  const back = Math.min(1, k / 0.45), a = Math.min(1, (1 - k) * 3), oy = y - 10 - Math.max(0, k - 0.45) * 46;
  for (let i = 0; i < 16; i++) {
    const ang = i * 2.39996 + back * 2.2, d = (18 + (i * 23) % 24) * (1 - back) ** 1.5, px = x + Math.cos(ang) * d, py = oy + Math.sin(ang) * d, l = 6 * (1 - back) + 1.5;
    g.fillStyle(col(i % 3 ? hue : JOV.white), 1 - back * 0.7);
    g.fillTriangle(px + Math.cos(ang) * l, py + Math.sin(ang) * l, px - Math.sin(ang) * l * 0.45, py + Math.cos(ang) * l * 0.45, px + Math.sin(ang) * l * 0.45, py - Math.cos(ang) * l * 0.45);
  }
  g.fillStyle(col(JOV.gold), 0.22 * a); g.fillCircle(x, oy, 25);
  if (back > 0.5) (evil ? drawKrampusOrnament : drawOrnament)(g, col, x, oy, 13 * Math.min(1, (back - 0.5) * 2) * Math.min(1, (1 - k) * 4), hue, -k * 9);
  // The arrow runs anticlockwise: time the other way.
  const from = -Math.PI / 2 - k * 2, sweep = Math.PI * 1.6 * back, r = 23, end = from - sweep, ex = x + Math.cos(end) * r, ey = oy + Math.sin(end) * r, tx = Math.sin(end), ty = -Math.cos(end);
  for (const [w, c, al] of [[6, JOV.ink, 0.5], [3.4, JOV.gold, 1]] as const) { g.lineStyle(w, col(c), al * a); g.beginPath(); g.arc(x, oy, r, from, end, true); g.strokePath(); }
  g.fillStyle(col(JOV.gold), a); g.fillTriangle(ex + tx * 10, ey + ty * 10, ex + Math.cos(end) * 7, ey + Math.sin(end) * 7, ex - Math.cos(end) * 7, ey - Math.sin(end) * 7);
  for (let i = 0; i < 6; i++) { const q = i * 1.05 + k * 3; g.fillStyle(col(i % 2 ? JOV.gold : JOV.white), a * k); star(g, x + Math.cos(q) * (26 + k * 16), oy + Math.sin(q) * (26 + k * 16), 3.6, 1.4, q); }
}

/** The receipts over the elf's head, one a slot: 1 is ready, less is how far a spent one has printed again. */
export function drawRefundSlips(g: Gfx, col: Col, x: number, y: number, slots: number[]): void {
  slots.forEach((k, i) => {
    const px = x + (i - (slots.length - 1) / 2) * 11, w = 8, h = 10, full = k >= 1, top = y - h / 2;
    g.fillStyle(col(JOV.ink), full ? 0.85 : 0.5); g.fillRoundedRect(px - w / 2 - 1, top - 1, w + 2, h + 2, 2);
    const ph = h * Math.max(0, Math.min(1, k));
    g.fillStyle(col(full ? JOV.paper : JOV.paperDark), full ? 1 : 0.7); g.fillRect(px - w / 2, top + h - ph, w, ph);
    if (!full) return;
    g.fillStyle(col(JOV.green), 1); g.fillRect(px - w / 2, top, w, 2.2);
    g.fillStyle(col(JOV.ink), 0.75); g.fillRect(px - 2.6, top + 4, 5.2, 1); g.fillRect(px - 2.6, top + 6, 3.4, 1);
    g.fillStyle(col(JOV.gold), 1); g.fillCircle(px + 1.8, top + 8, 1.2);
  });
}

// ── Ultimate Joy (Q upgrade) ─────────────────────────────────────────────────

/** The tree at its best: light under it, snow on every tier, candles, candy canes, a ribbon winding up, stars around it. */
export function drawGrandTree(g: Gfx, col: Col, x: number, y: number, t: number, grow: number, a: number): void {
  const s = Phaser.Math.Easing.Back.Out(Math.min(1, grow)) * 1.22;
  if (s <= 0) return;
  const top = y + 24 * s - 98 * s;
  for (let i = 0; i < 12; i++) { const an = t * 0.25 + (i / 12) * TAU, w = 0.09; g.fillStyle(col(i % 2 ? JOV.gold : JOV.white), 0.1 * a); g.fillTriangle(x, top, x + Math.cos(an - w) * 120 * s, top + Math.sin(an - w) * 120 * s, x + Math.cos(an + w) * 120 * s, top + Math.sin(an + w) * 120 * s); }
  g.fillStyle(col(JOV.gold), 0.12 * a); g.fillEllipse(x, y + 26 * s, 190 * s, 50 * s);
  // The plain tree, grown a fifth, and then everything else hung on it.
  drawTree(g, col, x, y + 5, t, grow, a);
  const base = y + 24 * s, H = 120 * s, W = 92 * s;
  const tiers: [number, number, number][] = [[1, 0.42, 0.12], [0.78, 0.68, 0.36], [0.55, 1, 0.6]];
  for (const [ti, [w, tp, bt]] of tiers.entries()) {
    const by = base - H * bt, ty = base - H * tp, hw = (W / 2) * w * 0.9;
    g.fillStyle(col(JOV.white), 0.95 * a);
    for (let i = -4; i <= 4; i++) g.fillEllipse(x + (i / 4.2) * hw, by - 1 - Math.abs(i % 2) * 2, 11 * s, 5 * s);
    g.fillTriangle(x - hw * 0.24, ty + (by - ty) * 0.3, x + hw * 0.2, ty + (by - ty) * 0.22, x, ty);
    // A red ribbon across, a candle at each end, a cane hooked between.
    g.lineStyle(3.4 * s, col(JOV.red), a); g.lineBetween(x - hw * 0.62, by - 9 * s, x + hw * 0.5, by - 17 * s);
    g.lineStyle(1.1 * s, col(JOV.gold), a); g.lineBetween(x - hw * 0.62, by - 9 * s, x + hw * 0.5, by - 17 * s);
    for (const sd of [-1, 1]) {
      const cx = x + sd * hw * 0.84, cy = by - 7 * s, fl = 1 + Math.sin(t * 13 + sd + ti) * 0.16;
      g.fillStyle(col(JOV.gold), 0.28 * a); g.fillCircle(cx, cy - 7 * s, 8 * s * fl);
      g.fillStyle(col(JOV.trim), a); g.fillRect(cx - 1.5 * s, cy - 5 * s, 3 * s, 8 * s);
      g.fillStyle(col(0xff9a2e), a); g.fillEllipse(cx, cy - 7.4 * s, 3 * s, 6 * s * fl); g.fillStyle(col(0xfff3b0), a); g.fillEllipse(cx, cy - 6.8 * s, 1.5 * s, 3 * s * fl);
    }
    const kx = x + (ti % 2 ? 1 : -1) * hw * 0.3, ky = by - 4 * s;
    for (let i = 0; i < 4; i++) { g.lineStyle(2.6 * s, col(i % 2 ? JOV.white : JOV.candy), a); g.lineBetween(kx, ky + i * 2.6 * s, kx, ky + (i + 1) * 2.6 * s); }
    g.lineStyle(2.6 * s, col(JOV.candy), a); g.beginPath(); g.arc(kx + 2.6 * s, ky, 2.6 * s, Math.PI, 0, false); g.strokePath();
  }
  const sy = base - H + 17 * s, pulse = 1 + Math.sin(t * 3) * 0.1;
  g.fillStyle(col(JOV.gold), 0.22 * a); g.fillCircle(x, sy, 26 * s * pulse);
  g.fillStyle(col(JOV.gold), a); star(g, x, sy, 15 * s * pulse, 6 * s, Math.sin(t) * 0.12); g.fillStyle(col(JOV.white), a); star(g, x, sy, 7 * s, 3 * s, Math.sin(t) * 0.12);
  for (let i = 0; i < 14; i++) { const u = (i / 14 + t * 0.16) % 1, an = u * TAU * 2 + i; g.fillStyle(col(i % 3 ? JOV.gold : JOV.white), a * Math.sin(u * Math.PI)); star(g, x + Math.cos(an) * W * 0.66 * (1 - u * 0.75), base - u * H, 3.6 * s, 1.4 * s, t * 2 + i); }
}

/** A golden present: bigger shine, a crown of light, whatever wrapping it would have had gone gold. */
export function drawGoldenGift(g: Gfx, col: Col, x: number, y: number, size: number, t: number, a: number, big = false): void {
  for (let i = 0; i < 8; i++) { const an = t * 0.8 + (i / 8) * TAU, r = size * (1.25 + 0.2 * Math.sin(t * 4 + i)); g.fillStyle(col(JOV.gold), 0.26 * a); g.fillTriangle(x, y, x + Math.cos(an - 0.13) * r, y + Math.sin(an - 0.13) * r, x + Math.cos(an + 0.13) * r, y + Math.sin(an + 0.13) * r); }
  drawGift(g, col, x, y, size * (big ? 1.25 : 1), 0xffc21f, JOV.white, t, a);
  g.fillStyle(col(JOV.white), a * (0.5 + 0.5 * Math.sin(t * 6))); star(g, x - size * 0.34, y - size * 0.1, size * 0.2, size * 0.07, t);
}

/** Premium: a second ribbon and a pair of gold corners on an ordinary gift. */
export function drawPremiumTrim(g: Gfx, col: Col, x: number, y: number, size: number, t: number, a: number): void {
  const s = size; g.fillStyle(col(JOV.gold), a);
  g.fillRect(x - s / 2, y + s * 0.06, s, s * 0.14);
  for (const d of [-1, 1]) g.fillTriangle(x + d * s / 2, y + s * 0.5, x + d * s * 0.22, y + s * 0.5, x + d * s / 2, y + s * 0.24);
  g.fillStyle(col(JOV.white), 0.9 * a); star(g, x, y + s * 0.13, s * 0.17, s * 0.07, t);
}

// ── Krampus ─────────────────────────────────────────────────────────────────

/** His ornaments: a little horned skull of glass, sockets lit, a barbed hook where the cap was. */
export function drawKrampusOrnament(g: Gfx, col: Col, x: number, y: number, r: number, hue: number, spin: number): void {
  const lean = Math.sin(spin) * 0.3, c = Math.cos(lean), s = Math.sin(lean);
  const p = (px: number, py: number): { x: number; y: number } => ({ x: x + (px * c - py * s) * r, y: y + (px * s + py * c) * r });
  const poly = (color: number, a: number, ...q: number[]): void => { g.fillStyle(col(color), a); const o = []; for (let i = 0; i < q.length; i += 2) o.push(p(q[i], q[i + 1])); g.fillPoints(o, true); };
  for (const d of [-1, 1]) { poly(KR.coal, 1, 0.3 * d, -0.7, 0.95 * d, -1.05, 1.15 * d, -1.95, 1.5 * d, -0.9, 0.85 * d, -0.2); poly(KR.horn, 1, 0.45 * d, -0.7, 0.98 * d, -1, 1.14 * d, -1.7, 1.33 * d, -0.95, 0.85 * d, -0.4); }
  g.fillStyle(col(KR.coal), 1); g.fillCircle(x, y, r + 1.6);
  g.fillStyle(col(hue), 1); g.fillCircle(x, y, r);
  g.fillStyle(col(KR.coal), 0.34); g.fillEllipse(x, y + r * 0.5, r * 1.6, r * 0.95);
  poly(KR.coal, 1, 0.12, 0.02, 0.72, -0.34, 0.62, 0.2); poly(KR.coal, 1, -0.12, 0.02, -0.72, -0.34, -0.62, 0.2);
  for (const d of [-1, 1]) { const e = p(0.44 * d, -0.02); g.fillStyle(col(KR.hot), 1); g.fillCircle(e.x, e.y, Math.max(0.9, r * 0.13)); }
  poly(KR.coal, 1, -0.56, 0.42, 0.56, 0.42, 0.36, 0.76, -0.36, 0.76);
  for (let i = -1; i <= 1; i++) poly(KR.bone, 1, i * 0.32 - 0.15, 0.42, i * 0.32 + 0.15, 0.42, i * 0.32, 0.7);
  const h = p(-0.36, -0.52); g.fillStyle(col(JOV.white), 0.75); g.fillEllipse(h.x, h.y, r * 0.5, r * 0.24);
  const a0 = p(0, -1), a1 = p(0, -1.5); g.lineStyle(Math.max(1.2, r * 0.18), col(KR.hornDark), 1); g.lineBetween(a0.x, a0.y, a1.x, a1.y); g.lineBetween(a1.x, a1.y, a1.x + r * 0.34, a1.y + r * 0.2);
}

/** A mimic out in the open: a present with ball feet, round eyes under the lid, and a mouthful of teeth where it opens. */
export function drawMimic(g: Gfx, col: Col, x: number, y: number, size: number, color: number, ang: number, t: number, a: number, hop: number, latched: boolean): void {
  const c = col(color), s = size, open = latched ? 0.1 : 0.24 + 0.16 * Math.sin(t * 12), up = Math.abs(Math.sin(hop)) * (latched ? 0 : 9), by = y - up;
  g.fillStyle(0x000000, 0.25 * a); g.fillEllipse(x, y + s * 0.62, s * 1.2, s * 0.34);
  for (const d of [-1, 1]) drawCritterBall(g, x + d * s * 0.3, by + s * 0.56, s * 0.17, col(KR.hide), a);
  g.fillStyle(col(KR.coal), a); g.fillRoundedRect(x - s * 0.55, by - s * 0.16, s * 1.1, s * 0.74, s * 0.14);
  g.fillStyle(c, a); g.fillRoundedRect(x - s * 0.5, by - s * 0.12, s, s * 0.66, s * 0.12);
  g.fillStyle(col(KR.hot), a); g.fillRect(x - s * 0.08, by - s * 0.12, s * 0.16, s * 0.66);
  // The gullet between box and lid, toothed both ways, a tongue lolling out.
  const ly = by - s * 0.14 - open * s;
  g.fillStyle(col(KR.bloodDark), a); g.fillRect(x - s * 0.48, ly, s * 0.96, open * s + s * 0.1);
  g.fillStyle(col(KR.blood), a); g.fillEllipse(x + Math.cos(ang) * s * 0.2, by + s * 0.03, s * 0.36, s * 0.34);
  g.fillStyle(col(KR.bone), a);
  for (let i = 0; i < 5; i++) { const tx = x + (i - 2) * s * 0.2; g.fillTriangle(tx - s * 0.09, by - s * 0.1, tx + s * 0.09, by - s * 0.1, tx, by - s * 0.3); g.fillTriangle(tx - s * 0.09, ly, tx + s * 0.09, ly, tx, ly + s * 0.2); }
  g.fillStyle(col(KR.coal), a); g.fillRoundedRect(x - s * 0.62, ly - s * 0.42, s * 1.24, s * 0.46, s * 0.12);
  g.fillStyle(c, a); g.fillRoundedRect(x - s * 0.56, ly - s * 0.37, s * 1.12, s * 0.36, s * 0.1);
  drawCritterGlint(g, x, ly - s * 0.16, s * 0.5, a * 0.7);
  drawCritterEyes(g, x, ly - s * 0.12, s * 0.66, ang, a, { brow: 1 });
  for (const d of [-1, 1]) { g.fillStyle(col(KR.hot), a); g.fillEllipse(x + d * s * 0.17, ly - s * 0.5, s * 0.34, s * 0.2); }
  if (latched) for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; g.fillStyle(col(JOV.green), (1 - u) * a); const px = x + Math.sin(i * 2 + t * 3) * 7, py = by - s * 0.6 - u * 18; g.fillRect(px - 3, py - 1, 6, 2); g.fillRect(px - 1, py - 3, 2, 6); }
}

/** The glimmer of teeth only the giver sees on a mimic still pretending. */
export function drawMimicTell(g: Gfx, col: Col, x: number, y: number, size: number, t: number, a: number): void {
  const s = size, on = a * (0.55 + 0.45 * Math.sin(t * 5 + x));
  g.fillStyle(col(KR.bloodDark), on); g.fillRect(x - s * 0.42, y - s * 0.3, s * 0.84, s * 0.2);
  g.fillStyle(col(KR.bone), on); for (let i = 0; i < 5; i++) g.fillTriangle(x + (i - 2.5) * s * 0.165, y - s * 0.3, x + (i - 1.5) * s * 0.165, y - s * 0.3, x + (i - 2) * s * 0.165, y - s * 0.12);
}

/** Sinner's Pierce: a cane licked down to a point, striped in blood, thicker and hotter with every boost behind it (`k`). */
export function drawCaneSpear(g: Gfx, col: Col, x: number, y: number, ang: number, k: number, t: number, a: number): void {
  const ca = Math.cos(ang), sa = Math.sin(ang), L = 64 + 26 * k, w = 4.6 + 3.4 * k;
  const at = (f: number, o: number): { x: number; y: number } => ({ x: x + ca * f - sa * o, y: y + sa * f + ca * o });
  for (let i = 0; i < 5; i++) { const o = Math.sin(t * 26 + i * 1.9) * (4 + 5 * k); g.lineStyle(2 + 3 * k, col(i % 2 ? KR.ember : KR.blood), (0.5 - i * 0.08) * a); const p = at(-L * 0.5, o), q = at(-L * (1.1 + i * 0.22), o * 1.6); g.lineBetween(p.x, p.y, q.x, q.y); }
  g.fillStyle(col(KR.ember), (0.12 + 0.2 * k) * a); g.fillEllipse(x, y, L * 0.9, w * 5);
  g.fillStyle(col(KR.coal), a); g.fillPoints([at(L * 0.56, 0), at(L * 0.18, w + 1.8), at(-L * 0.46, w * 0.9 + 1.6), at(-L * 0.46, -w * 0.9 - 1.6), at(L * 0.18, -w - 1.8)], true);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const f0 = -L * 0.45 + (i / n) * L * 0.66, f1 = f0 + (L * 0.66) / n, sl = w * 0.9;
    g.fillStyle(col(i % 2 ? KR.blood : KR.bone), a); g.fillPoints([at(f0 - sl * 0.5, -w), at(f0 + sl * 0.5, w), at(f1 + sl * 0.5, w), at(f1 - sl * 0.5, -w)], true);
  }
  g.fillStyle(col(KR.bone), a); g.fillPoints([at(L * 0.54, 0), at(L * 0.2, w), at(L * 0.2, -w)], true);
  g.fillStyle(col(KR.blood), a); g.fillPoints([at(L * 0.54, 0), at(L * 0.34, w * 0.6), at(L * 0.27, -w * 0.78)], true);
  // The crook at the butt.
  for (let i = 0; i < 6; i++) { const a0 = Math.PI / 2 + (i / 6) * Math.PI * 1.15, a1 = a0 + Math.PI * 0.2, r = 9 + 3 * k, c = (q: number): { x: number; y: number } => at(-L * 0.46 + Math.cos(q) * r, -r + Math.sin(q) * r); const p = c(a0), q = c(a1); g.lineStyle(w * 1.7, col(KR.coal), a); g.lineBetween(p.x, p.y, q.x, q.y); g.lineStyle(w * 1.2, col(i % 2 ? KR.bone : KR.blood), a); g.lineBetween(p.x, p.y, q.x, q.y); }
  g.fillStyle(col(JOV.white), 0.7 * a); g.fillPoints([at(L * 0.44, -w * 0.16), at(-L * 0.4, -w * 0.3), at(-L * 0.4, -w * 0.6)], true);
}

/** Cracks over somebody whose boosts have been broken, fading. */
export function drawSapped(g: Gfx, col: Col, x: number, y: number, k: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  g.lineStyle(3 * a + 1, col(KR.blood), a); g.strokeCircle(x, y, 22 + 26 * k);
  for (let i = 0; i < 7; i++) { const an = (i / 7) * TAU + 0.4, d = 18 + k * 34, px = x + Math.cos(an) * d, py = y + Math.sin(an) * d + 26 * k * k; g.fillStyle(col(i % 2 ? JOV.gold : KR.blood), a); g.fillTriangle(px, py - 5, px + 4, py + 3, px - 4, py + 2); g.fillStyle(col(KR.coal), a); g.fillRect(px - 0.6, py - 4, 1.2, 7); }
}
