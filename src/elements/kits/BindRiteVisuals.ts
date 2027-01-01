import Phaser from 'phaser';
import { TAU } from './ElementVisuals';
import { BND, BindColorFn, chainLink, chainRun, idolStatue, jitter, soulCore } from './BindVisuals';

/**
 * What the soul-linking Bind draws beyond the old relics in `BindVisuals`: corpses, soul bars, the five kinds of
 * bind, the hanging claw, the flog, the little idols and the faith bar.
 */

type G = Phaser.GameObjects.Graphics;
type Pt = { x: number; y: number };

export const RITE = { blood: 0xc4101c, bloodLit: 0xff4a52, bloodDeep: 0x4d0409, ash: 0x54607a, spark: 0xffd27a };

/** The little bar over a soul: how much of it is left. */
export function drawSoulBar(g: G, col: BindColorFn, x: number, y: number, frac: number, linked: boolean, hurt: number): void {
  const w = linked ? 26 : 20, h = linked ? 4 : 3, a = linked ? 1 : 0.65;
  g.fillStyle(col(BND.void), 0.8 * a);
  g.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
  g.fillStyle(col(hurt > 0 ? RITE.bloodLit : frac < 0.3 ? BND.runeLit : BND.soul), a);
  g.fillRect(x - w / 2, y, w * Phaser.Math.Clamp(frac, 0, 1), h);
  if (linked) { g.lineStyle(1, col(BND.gold), 0.8); g.strokeRect(x - w / 2 - 1, y - 1, w + 2, h + 2); }
}

/** A soul that has died: the same wisp, sunk to the floor with its light nearly out. `fade` 0…1 as it goes. */
export function drawCorpse(g: G, col: BindColorFn, x: number, y: number, fade: number, t: number, seed: number, marked: boolean): void {
  const a = 1 - fade, flip = jitter(seed, 1) > 0.5 ? 1 : -1;
  g.fillStyle(col(BND.void), 0.35 * a); g.fillEllipse(x, y + 5, 30, 9);
  if (marked) { g.lineStyle(1.4, col(BND.gold), (0.5 + 0.3 * Math.sin(t * 4 + seed)) * a); g.strokeEllipse(x, y + 4, 38, 14); }
  // The tail, lying along the floor.
  const pts: Pt[] = [], back: Pt[] = [];
  for (let i = 0; i <= 7; i++) {
    const u = i / 7, px = x + flip * u * 24, py = y + 3 + Math.sin(u * 5 + seed) * 2.2, w = 6 * (1 - u) + 0.5;
    pts.push({ x: px, y: py - w }); back.push({ x: px, y: py + w * 0.5 });
  }
  g.fillStyle(col(RITE.ash), 0.75 * a); g.fillPoints([...pts, ...back.reverse()] as Phaser.Math.Vector2[], true);
  g.fillStyle(col(RITE.ash), 0.95 * a); g.fillEllipse(x, y, 17, 13);
  g.fillStyle(col(BND.soulDeep), 0.55 * a); g.fillEllipse(x - flip * 1.5, y - 1.5, 12, 8);
  // Crossed-out eyes.
  g.lineStyle(1.4, col(BND.void), 0.9 * a);
  for (const o of [-3.4, 2.2]) { g.lineBetween(x + o - 1.6, y - 2.4, x + o + 1.6, y + 0.8); g.lineBetween(x + o + 1.6, y - 2.4, x + o - 1.6, y + 0.8); }
  // What is left of its light, leaving.
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.45 + jitter(seed, i + 3)) % 1;
    g.fillStyle(col(BND.soul), 0.6 * (1 - u) * a);
    g.fillCircle(x + (jitter(seed, i + 8) - 0.5) * 18 + Math.sin(t * 2 + i) * 3, y - u * 26, 1.8 * (1 - u) + 0.5);
  }
}

export type BondLook = 'soul' | 'shield' | 'flog' | 'taut' | 'final';

function cord(g: G, col: BindColorFn, a: Pt, b: Pt, amp: number, waves: number, phase: number, w: number, c: number, al: number): void {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len, n = Phaser.Math.Clamp(Math.round(len / 12), 4, 40);
  g.lineStyle(w, col(c), al);
  g.beginPath(); g.moveTo(a.x, a.y);
  for (let i = 1; i <= n; i++) {
    const u = i / n, o = Math.sin(u * waves * Math.PI + phase) * amp * Math.sin(u * Math.PI);
    g.lineTo(a.x + (b.x - a.x) * u + nx * o, a.y + (b.y - a.y) * u + ny * o);
  }
  g.strokePath();
}

/** One bind, end to end. Overlapping (`hot`) binds crackle, whatever they are made of. */
export function drawBond(g: G, col: BindColorFn, look: BondLook, a: Pt, b: Pt, t: number, hot: boolean): void {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 4) return;
  if (hot) { cord(g, col, a, b, 2, 3, t * 5, 15, RITE.blood, 0.18); cord(g, col, a, b, 2, 3, t * 5, 8, RITE.spark, 0.2); }
  if (look === 'final') {
    // Blood, thick as a wrist, beating toward whoever is about to be hurt.
    cord(g, col, a, b, 5, 4, t * 6, 11, RITE.bloodDeep, 0.9);
    cord(g, col, a, b, 5, 4, t * 6, 7, RITE.blood, 0.95);
    cord(g, col, a, b, 6, 4, t * 6 + 0.4, 2, RITE.bloodLit, 0.9);
    for (let i = 0; i < 5; i++) {
      const u = (t * 0.9 + i / 5) % 1, px = a.x + (b.x - a.x) * u, py = a.y + (b.y - a.y) * u;
      g.fillStyle(col(RITE.bloodLit), 0.85 * Math.sin(u * Math.PI)); g.fillCircle(px, py, 6.5);
      g.fillStyle(col(RITE.blood), 0.8); g.fillEllipse(px + jitter(i, 3) * 6, py + 6 + ((t * 40 + i * 13) % 18), 2.6, 5);
    }
  } else if (look === 'soul' || look === 'shield') {
    const wide = look === 'shield' ? 1.6 : 1;
    if (look === 'shield') { cord(g, col, a, b, 3, 2, t * 3, 20, BND.soul, 0.14); cord(g, col, a, b, 3, 2, t * 3, 11, BND.soul, 0.22); }
    cord(g, col, a, b, 5, 5, t * 4, 3.4 * wide, BND.soulDeep, 0.65);
    cord(g, col, a, b, 5, 5, t * 4 + Math.PI, 2.2 * wide, BND.soul, 0.8);
    chainRun(g, col, a.x, a.y, b.x, b.y, look === 'shield' ? 0.95 : 0.6, look === 'shield' ? 1 : 0.7, t, 5);
  } else {
    if (look === 'taut') { g.lineStyle(6, col(BND.gold), 0.28); g.lineBetween(a.x, a.y, b.x, b.y); }
    chainRun(g, col, a.x, a.y, b.x, b.y, 0.95, look === 'taut' ? 1 : 0.55, look === 'taut' ? 0 : t, 7);
  }
  if (hot) {
    // Jagged arcs jumping along it, redrawn several times a second.
    const k = Math.floor(t * 18), nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len, n = Math.max(4, Math.round(len / 22));
    for (const [w, c] of [[3, RITE.bloodLit], [1.2, RITE.spark]] as const) {
      g.lineStyle(w, col(c), 0.9); g.beginPath(); g.moveTo(a.x, a.y);
      for (let i = 1; i < n; i++) { const o = (jitter(k, i) - 0.5) * 26; g.lineTo(a.x + (b.x - a.x) * i / n + nx * o, a.y + (b.y - a.y) * i / n + ny * o); }
      g.lineTo(b.x, b.y); g.strokePath();
    }
  }
}

/** The claw on its chain from the top of the screen. `grip` 0 open … 1 shut; `whisp` once a soul has died in it. */
export function drawClaw(g: G, col: BindColorFn, x: number, y: number, top: number, t: number, o: { drop: number; grip: number; whisp: boolean; hot: boolean; fade: number }): void {
  const sway = Math.sin(t * 1.6 + x) * 3, a = o.fade;
  let cy = top + (y - top) * o.drop;
  if (o.hot) { g.lineStyle(12, col(RITE.blood), 0.2 * a); g.lineBetween(x, top, x, cy - 20); }
  chainRun(g, col, x, top, x + sway * 0.4, cy - 18, a, 1, t, 2);
  g.fillStyle(col(BND.void), 0.28 * a); g.fillEllipse(x, y + 24, 40 * o.drop, 10 * o.drop);
  const cx = 0, wy = cy;
  g.save(); g.translateCanvas(x + sway, wy); g.scaleCanvas(1.35, 1.35);
  cy = 0;
  if (o.whisp) {
    for (const [r, al] of [[34, 0.12], [24, 0.18]] as const) { g.fillStyle(col(BND.soul), al * a); g.fillCircle(cx, cy, r + Math.sin(t * 5) * 2); }
    for (let i = 0; i < 4; i++) { const p = t * 2.6 + i * TAU / 4; g.fillStyle(col(BND.soul), 0.85 * a); g.fillCircle(cx + Math.cos(p) * 25, cy + Math.sin(p) * 14, 3); g.fillStyle(col(BND.soulDeep), 0.5 * a); g.fillCircle(cx + Math.cos(p - 0.35) * 25, cy + Math.sin(p - 0.35) * 14, 2); }
  }
  // Three hooked talons round a gold hub; the back one first.
  for (const s of [0, -1, 1]) {
    const spread = s * (15 - o.grip * 7), tipX = cx + s * (5 - o.grip * 4), pts: Pt[] = [
      { x: cx + s * 4 - 3, y: cy - 13 }, { x: cx + spread * 1.25 - (s ? 0 : 3), y: cy - 1 }, { x: tipX, y: cy + 19 },
      { x: cx + spread * 0.75 + (s ? 0 : 3), y: cy + 1 }, { x: cx + s * 4 + 3, y: cy - 13 },
    ];
    g.fillStyle(col(BND.void), a); g.fillPoints(pts.map((p) => ({ x: p.x, y: p.y + 1.5 })) as Phaser.Math.Vector2[], true);
    g.fillStyle(col(s ? BND.chain : 0x3c3844), a); g.fillPoints(pts as Phaser.Math.Vector2[], true);
    g.lineStyle(1.6, col(BND.chainLit), 0.95 * a); g.lineBetween(pts[0].x, pts[0].y, pts[1].x, pts[1].y); g.lineBetween(pts[1].x, pts[1].y, pts[2].x, pts[2].y);
  }
  g.fillStyle(col(BND.goldDeep), a); g.fillCircle(cx, cy - 14, 8.5);
  g.fillStyle(col(BND.gold), a); g.fillCircle(cx, cy - 14, 6.8);
  if (o.whisp) soulCore(g, col, cx, cy - 14, 4.4, a, t);
  else { g.fillStyle(col(BND.iris), a); g.fillEllipse(cx, cy - 14, 7, 4.6); g.fillStyle(col(BND.void), a); g.fillCircle(cx + Math.sin(t) * 1.2, cy - 14, 1.5); }
  g.restore();
}

/** The flog mid-swing: five barbed tails fanning through the arc. `u` 0…1. */
export function drawFlogSwing(g: G, col: BindColorFn, x: number, y: number, ang: number, reach: number, u: number, vile: boolean): void {
  const out = Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.5) * (u > 0.75 ? 1 - (u - 0.75) * 2.4 : 1), fade = u > 0.7 ? (1 - u) / 0.3 : 1;
  g.fillStyle(col(vile ? BND.soul : BND.gold), 0.12 * fade);
  g.slice(x, y, reach * out, ang - 0.78, ang + 0.78, false); g.fillPath();
  for (let i = 0; i < 5; i++) {
    const a0 = ang + (i - 2) * 0.33 * Math.min(1, u * 2.2), lash = (1 - u) * 1.3 * (i % 2 ? 1 : -1);
    let px = x + Math.cos(ang) * 16, py = y + Math.sin(ang) * 16;
    const n = 9;
    for (let k = 1; k <= n; k++) {
      const v = k / n, a = a0 + Math.sin(v * 3 + u * 9 + i) * 0.16 + lash * (1 - v) * 0.4, d = 16 + (reach * out - 16) * v;
      const qx = x + Math.cos(a) * d, qy = y + Math.sin(a) * d;
      g.lineStyle(5 - v * 2.6, col(BND.void), 0.8 * fade); g.lineBetween(px, py, qx, qy);
      g.lineStyle(2.8 - v * 1.4, col(vile ? BND.soulDeep : BND.chainLit), fade); g.lineBetween(px, py, qx, qy);
      px = qx; py = qy;
      if (k === n) {
        g.fillStyle(col(BND.goldLit), fade);
        g.fillTriangle(px + Math.cos(a) * 9, py + Math.sin(a) * 9, px - Math.sin(a) * 4, py + Math.cos(a) * 4, px + Math.sin(a) * 4, py - Math.cos(a) * 4);
      }
    }
  }
}

/** A corpse swung over on a chain and brought down. `u` 0…1, landing at 1. */
export function drawCorpseSlam(g: G, col: BindColorFn, from: Pt, hand: Pt, to: Pt, u: number, t: number, seed: number): void {
  const e = u * u, x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e - Math.sin(u * Math.PI) * 95;
  g.fillStyle(col(BND.void), 0.2 + 0.25 * u); g.fillEllipse(to.x, to.y, 90 * u, 34 * u);
  chainRun(g, col, hand.x, hand.y, x, y, 1, 0.8, t, 4);
  drawCorpse(g, col, x, y, 0, t, seed, false);
}

/** A small idol to hang binds on. */
export function drawBindIdol(g: G, col: BindColorFn, x: number, y: number, t: number, o: { rise: number; near: boolean; tied: boolean }): void {
  g.fillStyle(col(BND.void), 0.35); g.fillEllipse(x, y + 17, 34, 11);
  const glow = o.tied ? 1 : o.near ? 0.7 : 0.3;
  g.lineStyle(1.6, col(o.tied ? RITE.bloodLit : BND.gold), glow * (0.7 + 0.3 * Math.sin(t * 4)));
  g.strokeEllipse(x, y + 16, 46 + (o.near ? Math.sin(t * 7) * 4 : 0), 17);
  g.save(); g.translateCanvas(x, y + 16 * (1 - o.rise)); g.scaleCanvas(0.6, 0.6);
  idolStatue(g, col, 0, 0, o.rise, o.tied ? 6 : 1, 6, t);
  g.restore();
  if (o.tied) for (let i = 0; i < 7; i++) { const p = i / 7 * TAU + t * 0.8; chainLink(g, col, x + Math.cos(p) * 13, y + 5 + Math.sin(p) * 6, p + Math.PI / 2, 0.95, 0.7, 1); }
}

/** Faith: a long gold reliquary across the top. The notch in the middle is where the curse is gone. */
export function drawFaithBar(g: G, col: BindColorFn, cx: number, y: number, w: number, faith: number, awake: number, t: number): void {
  const h = 9, x = cx - w / 2;
  g.fillStyle(col(BND.goldDeep), 1); g.fillRoundedRect(x - 5, y - 4, w + 10, h + 8, 6);
  g.lineStyle(1.4, col(awake > 0 ? RITE.bloodLit : BND.gold), 1); g.strokeRoundedRect(x - 5, y - 4, w + 10, h + 8, 6);
  g.fillStyle(col(BND.void), 1); g.fillRect(x, y, w, h);
  const f = w * Phaser.Math.Clamp(awake > 0 ? awake : faith, 0, 1);
  g.fillStyle(col(awake > 0 ? RITE.blood : BND.iris), 1); g.fillRect(x, y, f, h);
  g.fillStyle(col(awake > 0 ? RITE.bloodLit : BND.goldLit), 0.85); g.fillRect(x, y, f, 3);
  for (let i = 0; i < 6 && f > 4; i++) { const u = (t * 0.25 + jitter(9, i)) % 1; g.fillStyle(col(BND.goldLit), 0.8 * (1 - u)); g.fillCircle(x + u * f, y + h / 2 + Math.sin(t * 3 + i) * 2, 1.3); }
  g.fillStyle(col(BND.goldLit), 0.9); g.fillRect(cx - 1, y - 3, 2, h + 6);
  // An eye at each end; they open as it fills.
  for (const s of [-1, 1]) {
    const ex = cx + s * (w / 2 + 14), open = 1.5 + 6 * (awake > 0 ? 1 : faith);
    g.fillStyle(col(BND.goldDeep), 1); g.fillEllipse(ex, y + h / 2, 21, 15);
    g.fillStyle(col(BND.goldLit), 1); g.fillEllipse(ex, y + h / 2, 16, open + 2);
    g.fillStyle(col(awake > 0 ? RITE.blood : BND.iris), 1); g.fillEllipse(ex, y + h / 2, 6, open);
  }
}
