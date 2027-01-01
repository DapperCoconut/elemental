import Phaser from 'phaser';
import { TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from './ElementVisuals';
import { FOR, FortuneColorFn, goldCoin, jitter, mix, statGlyph } from './FortuneVisuals';
import type { PassMachine, PassReward } from './FortunePass';
import {
  BELT_X0, BELT_X1, BELT_Y, CANNON_X, CAT_X, MINER_X, PAD_Y, TESLA_X, Tycoon, VAULT_X,
} from './FortuneTycoon';

/**
 * Gold's Battle Pass, drawn: the machines it bolts onto the tycoon, the strip of tiers under the
 * tycoon, and the things it adds to the fight (the cannon's shell, the black ball, the ingot).
 *
 * Every machine is painted by a function of `(x, y, s)`, so the same drawing at a different size is
 * its icon on the pass.
 */

type G = Phaser.GameObjects.Graphics;
const P = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);

const PV = {
  steel: 0x6c7482, steelLit: 0xaab2c0, dark: 0x1b1d22, plate: 0x2b2f38, plateLit: 0x3d4350,
  zap: 0x7fd8ff, zapLit: 0xe6fbff, blue: 0x4aa8ff, orange: 0xff9a3c, go: 0x3fc463, goLit: 0x9af0a8,
  no: 0x8a3a3a, noLit: 0xc26a6a, overall: 0x3a5fa8, cat: 0xfff4e0, flame: 0xff7a2a, flameLit: 0xffd27a,
  pass: 0x6a3fc0, passLit: 0xb79bff,
};

// ── The machines ─────────────────────────────────────────────────────────────

/** Golden Goose: an orb with a neck, a bill and ball feet, waddling; `lay` squashes it as an egg drops. */
function goose(g: G, tint: FortuneColorFn, x: number, y: number, s: number, dir: number, t: number, lay: number, alpha: number): void {
  const step = Math.sin(t * 9);
  const cy = y - 6 * s + lay * 1.4 * s;
  for (const k of [-1, 1]) drawCritterBall(g, x + k * 2.6 * s, y - 0.6 * s - Math.max(0, step * k) * 1.2 * s, 1.5 * s, tint(PV.orange), alpha);
  // Tail, then the body.
  g.fillStyle(tint(FOR.gold), alpha);
  g.fillPoints([P(x - dir * 4 * s, cy - 1 * s), P(x - dir * 8.4 * s, cy - 4 * s), P(x - dir * 5 * s, cy + 2 * s)], true);
  drawCritterOrb(g, x, cy, 5.4 * s, tint(FOR.gold), alpha);
  g.lineStyle(1.1 * s, tint(FOR.brass), alpha);
  g.beginPath();
  g.arc(x - dir * 0.6 * s, cy - 0.4 * s, 2.8 * s, dir > 0 ? 0.3 : Math.PI - 0.3, dir > 0 ? Math.PI - 0.5 : 0.5, dir < 0);
  g.strokePath();
  // Neck and head, nodding with the step.
  const hx = x + dir * (4.4 + step * 0.4) * s;
  const hy = cy - 7.2 * s;
  g.lineStyle(2.8 * s, tint(FOR.gold), alpha);
  g.lineBetween(x + dir * 2.8 * s, cy - 2 * s, hx, hy);
  drawCritterOrb(g, hx, hy, 2.9 * s, tint(FOR.goldLit), alpha);
  g.fillStyle(tint(PV.orange), alpha);
  g.fillPoints([P(hx + dir * 2.2 * s, hy - 1 * s), P(hx + dir * 5.4 * s, hy + 0.5 * s), P(hx + dir * 2.2 * s, hy + 1.4 * s)], true);
  g.fillStyle(tint(FOR.ink), alpha);
  g.fillCircle(hx + dir * 1.1 * s, hy - 0.6 * s, 0.75 * s);
}

/** Hired Miner: orb body, hard hat with a lamp, and a pick that swings when a piece splits. */
function miner(g: G, tint: FortuneColorFn, x: number, y: number, s: number, t: number, hit: number, alpha: number): void {
  const bob = Math.sin(t * 3) * 0.4 * s;
  const cy = y - 1 * s + bob;
  for (const k of [-1, 1]) drawCritterBall(g, x + k * 2.6 * s, y + 5 * s, 1.6 * s, tint(FOR.leather), alpha);
  drawCritterOrb(g, x, cy, 5 * s, tint(PV.overall), alpha);
  drawCritterEyes(g, x, cy, 5 * s, -Math.PI / 2 + 0.3, alpha);
  g.fillStyle(tint(FOR.gold), alpha);
  g.fillPoints([P(x - 5 * s, cy - 2.6 * s), P(x - 3.4 * s, cy - 6 * s), P(x + 3.4 * s, cy - 6 * s), P(x + 5 * s, cy - 2.6 * s)], true);
  g.fillStyle(tint(FOR.brass), alpha);
  g.fillRect(x - 5.8 * s, cy - 3.2 * s, 11.6 * s, 1.1 * s);
  g.fillStyle(tint(FOR.hot), alpha);
  g.fillCircle(x, cy - 4.6 * s, 1.1 * s);
  // The pick, over the shoulder at rest and down on the belt with the hit.
  const a = -0.5 - (1 - hit) * 0.5 + Math.sin(t * 3) * 0.06;
  const hx = x + 5 * s, hy = cy - 0.5 * s;
  const tx = hx + Math.cos(a) * 7 * s, ty = hy + Math.sin(a) * 7 * s;
  g.lineStyle(1.3 * s, tint(FOR.leatherLit), alpha);
  g.lineBetween(hx, hy, tx, ty);
  g.lineStyle(1.7 * s, tint(PV.steelLit), alpha);
  g.lineBetween(tx - Math.sin(a) * 3.4 * s - Math.cos(a) * s, ty + Math.cos(a) * 3.4 * s - Math.sin(a) * s, tx, ty);
  g.lineBetween(tx, ty, tx + Math.sin(a) * 3.4 * s - Math.cos(a) * s, ty - Math.cos(a) * 3.4 * s - Math.sin(a) * s);
  drawCritterBall(g, hx, hy, 1.5 * s, tint(FOR.leatherLit), alpha);
}

/** Lucky Cat: a waving orb on a cushion. The paw flies up and the coin flares on a jackpot. */
function cat(g: G, tint: FortuneColorFn, x: number, y: number, s: number, t: number, win: number, alpha: number): void {
  g.fillStyle(tint(FOR.blood), alpha);
  g.fillEllipse(x, y + 5.4 * s, 13 * s, 4 * s);
  g.fillStyle(tint(FOR.gold), alpha);
  g.fillEllipse(x, y + 4.7 * s, 10.6 * s, 1.6 * s);
  for (const k of [-1, 1]) {
    g.fillStyle(tint(PV.cat), alpha);
    g.fillPoints([P(x + k * 1.4 * s, y - 4 * s), P(x + k * 4.6 * s, y - 7.8 * s), P(x + k * 4.9 * s, y - 2 * s)], true);
    g.fillStyle(tint(FOR.bloodLit), alpha);
    g.fillPoints([P(x + k * 2.6 * s, y - 4.4 * s), P(x + k * 4.1 * s, y - 6.4 * s), P(x + k * 4.3 * s, y - 3.4 * s)], true);
  }
  drawCritterOrb(g, x, y, 5.2 * s, tint(PV.cat), alpha);
  drawCritterEyes(g, x, y, 5.2 * s, -Math.PI / 2, alpha, { squint: win > 0 ? 1 : 0.2 });
  g.fillStyle(tint(FOR.blood), alpha);
  g.fillRect(x - 3.6 * s, y + 2.4 * s, 7.2 * s, 1.2 * s);
  goldCoin(g, tint, x, y + 4 * s, (1.9 + win * 1.4) * s, 0, alpha);
  const wave = win > 0 ? Math.sin(t * 30) : Math.sin(t * 3.2);
  drawCritterBall(g, x + 5.4 * s, y - (3 + wave * 1.6) * s, 1.8 * s, tint(PV.cat), alpha);
}

/** Bank Vault: a steel box with a wheel. The wheel spins and light spills out as interest is paid. */
function vault(g: G, tint: FortuneColorFn, x: number, y: number, s: number, t: number, pay: number, alpha: number): void {
  g.fillStyle(tint(FOR.ink), alpha * 0.5);
  g.fillRoundedRect(x - 7 * s, y - 6 * s, 16 * s, 14 * s, 2 * s);
  g.fillStyle(tint(PV.steel), alpha);
  g.fillRoundedRect(x - 8 * s, y - 7 * s, 16 * s, 14 * s, 2 * s);
  g.fillStyle(tint(PV.steelLit), alpha);
  g.fillRect(x - 6.6 * s, y - 6 * s, 13.2 * s, 1.2 * s);
  g.fillStyle(tint(mix(PV.plate, FOR.gold, 0.25 + pay * 0.75)), alpha);
  g.fillCircle(x, y + 0.6 * s, 4.8 * s);
  g.lineStyle(1.2 * s, tint(FOR.gold), alpha);
  g.strokeCircle(x, y + 0.6 * s, 4.8 * s);
  const a = t * 0.5 + pay * 6;
  for (let i = 0; i < 3; i++) {
    const c = Math.cos(a + (i * Math.PI) / 3) * 3.6 * s, d = Math.sin(a + (i * Math.PI) / 3) * 3.6 * s;
    g.lineBetween(x - c, y + 0.6 * s - d, x + c, y + 0.6 * s + d);
  }
  g.fillStyle(tint(FOR.hot), alpha);
  g.fillCircle(x, y + 0.6 * s, 1.3 * s);
}

/** Tesla Coil: a wound post under a ball. */
function tesla(g: G, tint: FortuneColorFn, x: number, y: number, s: number, t: number, zap: number, alpha: number): void {
  g.fillStyle(tint(PV.steel), alpha);
  g.fillPoints([P(x - 4 * s, y + 12 * s), P(x + 4 * s, y + 12 * s), P(x + 1.6 * s, y - 6 * s), P(x - 1.6 * s, y - 6 * s)], true);
  g.lineStyle(1.3 * s, tint(FOR.gold), alpha);
  for (let i = 0; i < 6; i++) {
    const w = (1.9 + i * 0.36) * s;
    g.lineBetween(x - w, y + (-4 + i * 2.5) * s, x + w, y + (-3.1 + i * 2.5) * s);
  }
  drawCritterBall(g, x, y - 8 * s, 3.6 * s, tint(mix(PV.steelLit, PV.zap, 0.3 + zap * 0.7)), alpha);
  const live = 0.35 + zap * 0.65;
  g.lineStyle(1 * s, tint(PV.zapLit), alpha * live);
  for (let i = 0; i < 3; i++) {
    const a = Math.floor(t * 12) * 2.4 + i * 2.1;
    const r = (6 + zap * 3) * s;
    g.lineBetween(x + Math.cos(a) * 3.4 * s, y - 8 * s + Math.sin(a) * 3.4 * s, x + Math.cos(a + 0.35) * r, y - 8 * s + Math.sin(a + 0.35) * r);
  }
}

/** Refinery Cannon: a brass barrel on a wheel, kicking back as it fires. `load` fills its gauge. */
function cannon(g: G, tint: FortuneColorFn, x: number, y: number, s: number, load: number, fire: number, alpha: number): void {
  const a = 0.45;
  const bx = x - Math.cos(a) * fire * 3 * s, by = y - 3 * s - Math.sin(a) * fire * 3 * s;
  const c = Math.cos(a), d = Math.sin(a);
  const at = (f: number, l: number): Phaser.Geom.Point => P(bx + (c * f - d * l) * s, by + (d * f + c * l) * s);
  g.fillStyle(tint(FOR.brass), alpha);
  g.fillPoints([at(-4, -3), at(9, -2.3), at(9, 2.3), at(-4, 3)], true);
  g.fillCircle(at(-4, 0).x, at(-4, 0).y, 3 * s);
  g.fillStyle(tint(FOR.goldLit), alpha * 0.9);
  g.fillPoints([at(-4, -2.2), at(8, -1.6), at(8, -0.6), at(-4, -1)], true);
  g.fillStyle(tint(FOR.gold), alpha);
  g.fillPoints([at(7.4, -3.1), at(9.8, -3.1), at(9.8, 3.1), at(7.4, 3.1)], true);
  g.fillStyle(tint(mix(PV.dark, FOR.bloodLit, load)), alpha);
  g.fillCircle(at(1.5, 0).x, at(1.5, 0).y, 1.5 * s);
  g.fillStyle(tint(FOR.leather), alpha);
  g.fillCircle(x, y, 3 * s);
  g.fillStyle(tint(FOR.leatherLit), alpha);
  g.fillCircle(x, y, 1.2 * s);
  if (fire > 0.4) {
    const m = at(13, 0);
    g.fillStyle(tint(PV.flameLit), alpha * fire);
    g.fillCircle(m.x, m.y, 4.4 * fire * s);
  }
}

/** Second Pass: a ring of light, seen nearly edge-on. */
function portal(g: G, tint: FortuneColorFn, x: number, y: number, s: number, color: number, t: number, flash: number, alpha: number): void {
  g.fillStyle(tint(color), alpha * (0.22 + flash * 0.5));
  g.fillEllipse(x, y, 7 * s, 19 * s);
  g.lineStyle((1.6 + flash) * s, tint(color), alpha);
  g.strokeEllipse(x, y, 7 * s, 19 * s);
  g.fillStyle(tint(FOR.hot), alpha);
  for (let i = 0; i < 3; i++) {
    const a = t * 3 + (i / 3) * TAU;
    g.fillCircle(x + Math.cos(a) * 3.5 * s, y + Math.sin(a) * 9.5 * s, 0.9 * s);
  }
}

function meteorRock(g: G, tint: FortuneColorFn, x: number, y: number, s: number, t: number, alpha: number): void {
  for (let i = 4; i >= 1; i--) {
    g.fillStyle(tint(i > 2 ? PV.flame : PV.flameLit), alpha * (0.8 - i * 0.14));
    g.fillCircle(x + i * 2.2 * s + Math.sin(t * 20 + i) * 0.5 * s, y - i * 2.6 * s, (4.4 - i * 0.7) * s);
  }
  drawCritterBall(g, x, y, 4.2 * s, tint(FOR.gold), alpha);
  g.fillStyle(tint(FOR.brass), alpha);
  g.fillCircle(x + 1.3 * s, y + 1.2 * s, 1 * s);
  g.fillCircle(x - 1.7 * s, y + 1.4 * s, 0.7 * s);
}

/** An egg on the belt. Meteors ride as the nugget they land as. */
export function eggPiece(g: G, tint: FortuneColorFn, x: number, y: number, alpha: number): void {
  g.fillStyle(tint(FOR.brass), alpha);
  g.fillEllipse(x, y, 7.4, 9.4);
  g.fillStyle(tint(FOR.goldLit), alpha);
  g.fillEllipse(x - 0.5, y - 0.6, 5.6, 7.4);
  g.fillStyle(tint(FOR.hot), alpha);
  g.fillEllipse(x - 1.3, y - 2, 1.8, 2.6);
}

export function meteorPiece(g: G, tint: FortuneColorFn, x: number, y: number, t: number, alpha: number): void {
  meteorRock(g, tint, x, y, 1.3, t, alpha);
}

/** Everything the pass has built that stands behind the ore: portals, and the coil's lightning goes over it. */
export function passBehind(g: G, tint: FortuneColorFn, ty: Tycoon, x: number, y: number, t: number, alpha: number): void {
  if (!ty.level('portal')) return;
  const f = ty.passFlash.portal ?? 0;
  portal(g, tint, x + BELT_X0 + 2, y + BELT_Y - 5, 1, PV.orange, t, f, alpha);
  portal(g, tint, x + BELT_X1 - 3, y + BELT_Y - 5, 1, PV.blue, t, f, alpha);
}

/** The pass machines that stand in front, the goose on the roof, and the coil's bolts to each piece. */
export function passFront(g: G, tint: FortuneColorFn, ty: Tycoon, x: number, y: number, t: number, alpha: number): void {
  const flash = (id: PassMachine): number => ty.passFlash[id] ?? 0;
  if (ty.level('goose')) goose(g, tint, x + ty.gooseX, y + 1, 1, ty.gooseDir, t, flash('goose'), alpha);
  if (ty.level('miner')) miner(g, tint, x + MINER_X, y + PAD_Y, 1.1, t, flash('miner'), alpha);
  if (ty.level('cat')) cat(g, tint, x + CAT_X, y + PAD_Y, 1.1, t, flash('cat'), alpha);
  if (ty.level('vault')) vault(g, tint, x + VAULT_X, y + PAD_Y, 1, t, flash('vault'), alpha);
  if (ty.level('tesla')) {
    const z = flash('tesla');
    tesla(g, tint, x + TESLA_X, y + BELT_Y - 13, 1, t, z, alpha);
    if (z > 0.35) {
      const tx = x + TESLA_X, tyy = y + BELT_Y - 21;
      for (const o of ty.ores) {
        const p = Tycoon.orePos(o);
        const n = 5;
        g.lineStyle(1.3, tint(PV.zapLit), alpha * z);
        g.beginPath();
        g.moveTo(tx, tyy);
        for (let i = 1; i <= n; i++) {
          const u = i / n;
          const j = i < n ? (jitter(o.seed + Math.floor(t * 20), i) - 0.5) * 9 : 0;
          g.lineTo(tx + (x + p.x - tx) * u, tyy + (y + p.y - tyy) * u + j);
        }
        g.strokePath();
      }
    }
  }
  if (ty.level('cannon')) cannon(g, tint, x + CANNON_X, y + 11, 0.95, Math.min(1, ty.cannonLoad / 8), flash('cannon'), alpha);
  if (ty.jet) {
    // Two burners under the head of the belt.
    for (let i = 0; i < 2; i++) {
      const fx = x + BELT_X0 - 6;
      const fy = y + BELT_Y + 2 + i * 4;
      const l = 5 + Math.abs(Math.sin(t * 22 + i * 2)) * 5;
      g.fillStyle(tint(PV.flame), alpha * 0.9);
      g.fillPoints([P(fx + 2, fy - 2), P(fx + 2, fy + 2), P(fx - l, fy)], true);
      g.fillStyle(tint(PV.flameLit), alpha);
      g.fillPoints([P(fx + 2, fy - 1), P(fx + 2, fy + 1), P(fx - l * 0.5, fy)], true);
    }
  }
}

// ── Icons ────────────────────────────────────────────────────────────────────

/** The picture of a reward, about `16 * s` pixels across. */
export function passIcon(g: G, tint: FortuneColorFn, r: PassReward, x: number, y: number, s: number, t: number, alpha: number): void {
  switch (r.type) {
    case 'stat': statGlyph(g, tint, r.kind, x, y, 7.4 * s, alpha); return;
    case 'machine':
      switch (r.id) {
        case 'goose': goose(g, tint, x - s, y + 8 * s, 1.1 * s, 1, 0, 0, alpha); return;
        case 'miner': miner(g, tint, x - 2 * s, y + 1.5 * s, 1.1 * s, 0, 0.4, alpha); return;
        case 'cat': cat(g, tint, x, y + s, 1.15 * s, t, 0, alpha); return;
        case 'vault': vault(g, tint, x, y, 1.05 * s, t, 0, alpha); return;
        case 'tesla': tesla(g, tint, x, y + s, 0.8 * s, t, 0.4, alpha); return;
        case 'cannon': cannon(g, tint, x - 2 * s, y + 3 * s, 1.1 * s, 1, 0, alpha); return;
        case 'portal':
          portal(g, tint, x - 4.5 * s, y, 0.85 * s, PV.orange, t, 0, alpha);
          portal(g, tint, x + 4.5 * s, y, 0.85 * s, PV.blue, t, 0, alpha);
          return;
        case 'meteor': meteorRock(g, tint, x - 3 * s, y + 4 * s, 1.1 * s, t, alpha); return;
      }
      return;
    case 'gear':
      if (r.id === 'ingot') ingot(g, tint, x, y, 0.35, 0.95 * s, alpha);
      else if (r.id === 'eight') eightBall(g, tint, x, y, 7.4 * s, t, alpha);
      else {
        g.lineStyle(1 * s, tint(FOR.dust), alpha);
        for (const k of [-1, -0.35, 0.35, 1]) g.lineBetween(x + k * 7 * s, y - 1.6 * s, x, y + 7 * s);
        g.fillStyle(tint(FOR.gold), alpha);
        g.slice(x, y - 1 * s, 8 * s, Math.PI, TAU, false);
        g.fillPath();
        g.fillStyle(tint(FOR.goldLit), alpha);
        g.fillEllipse(x, y - 3.4 * s, 4.4 * s, 9 * s - 4 * s);
        drawCritterBall(g, x, y + 7 * s, 2 * s, tint(FOR.leatherLit), alpha);
      }
      return;
    case 'jet':
      g.fillStyle(tint(PV.steel), alpha);
      g.fillRoundedRect(x - 3 * s, y - 4 * s, 11 * s, 8 * s, 3 * s);
      g.fillStyle(tint(PV.steelLit), alpha);
      g.fillRect(x - 1 * s, y - 3 * s, 7 * s, 1.4 * s);
      g.fillStyle(tint(PV.flame), alpha);
      g.fillPoints([P(x - 3 * s, y - 3 * s), P(x - 3 * s, y + 3 * s), P(x - (8 + Math.sin(t * 18)) * s, y)], true);
      g.fillStyle(tint(PV.flameLit), alpha);
      g.fillPoints([P(x - 3 * s, y - 1.6 * s), P(x - 3 * s, y + 1.6 * s), P(x - 6 * s, y)], true);
      return;
    case 'overclock': {
      g.lineStyle(1.8 * s, tint(PV.steelLit), alpha);
      g.beginPath();
      g.arc(x, y + 1.5 * s, 7 * s, Math.PI * 0.85, Math.PI * 2.15, false);
      g.strokePath();
      const a = -0.6 + Math.sin(t * 9) * 0.12;
      g.lineStyle(1.8 * s, tint(FOR.bloodLit), alpha);
      g.lineBetween(x, y + 1.5 * s, x + Math.cos(a) * 6 * s, y + 1.5 * s + Math.sin(a) * 6 * s);
      g.fillStyle(tint(FOR.hot), alpha);
      g.fillCircle(x, y + 1.5 * s, 1.6 * s);
      return;
    }
    case 'polish':
      ingot(g, tint, x, y + 2 * s, 0, 0.9 * s, alpha);
      g.fillStyle(tint(FOR.hot), alpha * (0.6 + 0.4 * Math.sin(t * 5)));
      g.fillPoints([P(x + 5 * s, y - 8 * s), P(x + 6 * s, y - 5 * s), P(x + 9 * s, y - 4 * s), P(x + 6 * s, y - 3 * s),
        P(x + 5 * s, y), P(x + 4 * s, y - 3 * s), P(x + s, y - 4 * s), P(x + 4 * s, y - 5 * s)], true);
      return;
    case 'coupon':
      g.fillStyle(tint(FOR.hot), alpha);
      g.fillRoundedRect(x - 8 * s, y - 5 * s, 16 * s, 10 * s, 1.5 * s);
      g.fillStyle(tint(FOR.blood), alpha);
      g.fillCircle(x - 1.4 * s, y - 2 * s, 1.5 * s);
      g.fillCircle(x + 4.4 * s, y + 2 * s, 1.5 * s);
      g.lineStyle(1.3 * s, tint(FOR.blood), alpha);
      g.lineBetween(x + 4 * s, y - 3 * s, x - 1 * s, y + 3 * s);
      g.lineStyle(0.9 * s, tint(FOR.brass), alpha);
      for (let i = 0; i < 4; i++) g.lineBetween(x - 4.6 * s, y + (-4 + i * 2.4) * s, x - 4.6 * s, y + (-2.8 + i * 2.4) * s);
      return;
    case 'headstart':
      g.lineStyle(1.4 * s, tint(FOR.leatherLit), alpha);
      g.lineBetween(x - 6 * s, y - 7 * s, x - 6 * s, y + 8 * s);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        g.fillStyle(tint((i + j) % 2 ? FOR.ink : FOR.hot), alpha);
        g.fillRect(x + (-5.4 + i * 3.2) * s, y + (-7 + j * 3.2 + Math.sin(t * 5 + i) * 0.4) * s, 3.2 * s, 3.2 * s);
      }
      return;
    case 'goldhp':
      g.fillStyle(tint(FOR.brass), alpha);
      g.fillCircle(x - 3.4 * s, y - 2 * s, 4.4 * s); g.fillCircle(x + 3.4 * s, y - 2 * s, 4.4 * s);
      g.fillPoints([P(x - 7.4 * s, y), P(x + 7.4 * s, y), P(x, y + 8 * s)], true);
      g.fillStyle(tint(FOR.gold), alpha);
      g.fillCircle(x - 3.2 * s, y - 2 * s, 3.3 * s); g.fillCircle(x + 3.2 * s, y - 2 * s, 3.3 * s);
      g.fillPoints([P(x - 6 * s, y - 0.4 * s), P(x + 6 * s, y - 0.4 * s), P(x, y + 6 * s)], true);
      drawCritterGlint(g, x - 2 * s, y - 1 * s, 5 * s, alpha);
      return;
    case 'token':
      goldCoin(g, tint, x, y, 7.4 * s, 0, alpha);
      g.fillStyle(tint(FOR.hot), alpha);
      g.fillPoints([P(x - 4.4 * s, y + 3 * s), P(x - 4.8 * s, y - 3 * s), P(x - 2 * s, y - 0.4 * s), P(x, y - 4 * s),
        P(x + 2 * s, y - 0.4 * s), P(x + 4.8 * s, y - 3 * s), P(x + 4.4 * s, y + 3 * s)], true);
  }
}

// ── The strip of tiers ───────────────────────────────────────────────────────

export const PASS_W = 342;
export const PASS_H = 42;
/** The first card is the tier for sale; the rest are what comes after it. */
export const PASS_SHOWN = 6;
const BADGE_W = 44;
const CARD_STEP = 49;
export const PASS_CARD_W = 46;

/** Centre of card `i`, from the strip's top-left corner. */
export function passCardAt(i: number): { x: number; y: number } {
  return { x: BADGE_W + 3 + PASS_CARD_W / 2 + i * CARD_STEP, y: PASS_H / 2 };
}

export interface PassCardView { reward: PassReward; highlight: boolean }

/**
 * The pass at the graphics' own origin: a purple badge, then the next six tiers. Only the first is
 * lit. `slide` (1 → 0) carries the row in from the right after a tier is bought.
 */
export function paintPass(
  g: G, tint: FortuneColorFn, cards: PassCardView[], canPay: boolean, hover: number, slide: number, t: number, alpha: number,
): void {
  if (alpha <= 0.01) return;
  g.fillStyle(tint(FOR.ink), alpha * 0.5);
  g.fillRoundedRect(-1, 2, PASS_W + 2, PASS_H + 1, 6);
  g.fillStyle(tint(PV.plate), alpha * 0.94);
  g.fillRoundedRect(0, 0, PASS_W, PASS_H, 5);
  g.lineStyle(1.2, tint(FOR.brass), alpha * 0.9);
  g.strokeRoundedRect(0, 0, PASS_W, PASS_H, 5);
  // The badge: a ribbon with a notch, for the tier count to sit on.
  g.fillStyle(tint(PV.pass), alpha);
  g.fillPoints([P(3, 3), P(BADGE_W - 5, 3), P(BADGE_W, PASS_H / 2), P(BADGE_W - 5, PASS_H - 3), P(3, PASS_H - 3)], true);
  g.lineStyle(1, tint(PV.passLit), alpha * 0.9);
  g.lineBetween(5, 5, BADGE_W - 6, 5);

  cards.forEach((card, i) => {
    const first = i === 0;
    const c = passCardAt(i);
    const x = c.x + slide * CARD_STEP;
    // Sliding, the last card has not come in under the edge yet.
    const a = alpha * (i === cards.length - 1 ? 1 - slide : 1) * (first ? 1 : 0.86 - i * 0.07);
    if (a <= 0.02) return;
    const l = x - PASS_CARD_W / 2;
    const h = PASS_H - 6;
    const base = !first ? PV.plateLit : canPay ? PV.go : PV.no;
    const lit = !first ? PV.steel : canPay ? PV.goLit : PV.noLit;
    g.fillStyle(tint(mix(base, FOR.ink, first ? 0.45 : 0.3)), a);
    g.fillRoundedRect(l, 3, PASS_CARD_W, h, 4);
    g.fillStyle(tint(base), a * (first ? 0.55 : 0.35));
    g.fillRoundedRect(l + 1.5, 4.5, PASS_CARD_W - 3, h * 0.5, 3);
    if (card.highlight) {
      // A machine or a new toy, rather than a stat: a gold plate behind it.
      g.fillStyle(tint(FOR.gold), a * (0.16 + 0.06 * Math.sin(t * 3 + i)));
      g.fillCircle(x, c.y - 1, 14);
    }
    passIcon(g, tint, card.reward, x, c.y - 2, 1, first ? t : 0, a);
    const pulse = first && canPay ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
    g.lineStyle(first || hover === i ? 1.6 : 1, tint(hover === i ? FOR.hot : lit), a * (first ? 0.6 + pulse * 0.4 : 0.6));
    g.strokeRoundedRect(l, 3, PASS_CARD_W, h, 4);
    if (first) return;
    // A little padlock: not until the one before it.
    const kx = l + PASS_CARD_W - 7;
    g.lineStyle(1, tint(PV.steelLit), a);
    g.strokeCircle(kx, 9, 2);
    g.fillStyle(tint(FOR.gold), a);
    g.fillRect(kx - 2.8, 9, 5.6, 4);
  });
}

// ── In the fight ─────────────────────────────────────────────────────────────

/** A bar of gold, `ang` turned. */
export function ingot(g: G, tint: FortuneColorFn, x: number, y: number, ang: number, s: number, alpha: number): void {
  const c = Math.cos(ang), d = Math.sin(ang);
  const at = (a: number, b: number): Phaser.Geom.Point => P(x + (c * a - d * b) * s, y + (d * a + c * b) * s);
  g.fillStyle(tint(FOR.brass), alpha);
  g.fillPoints([at(-9, 5), at(-6, -5), at(6, -5), at(9, 5)], true);
  g.fillStyle(tint(FOR.gold), alpha);
  g.fillPoints([at(-7.4, 4), at(-5.6, -1), at(5.6, -1), at(7.4, 4)], true);
  g.fillStyle(tint(FOR.goldLit), alpha);
  g.fillPoints([at(-5.6, -1.6), at(-5, -4.2), at(5, -4.2), at(5.6, -1.6)], true);
}

/** Magic 8-Ball: black, with the white disc and a violet glow inside it. */
export function eightBall(g: G, tint: FortuneColorFn, x: number, y: number, r: number, t: number, alpha: number): void {
  if (alpha <= 0.01) return;
  g.fillStyle(tint(PV.passLit), alpha * (0.2 + 0.12 * Math.sin(t * 7)));
  g.fillCircle(x, y, r * 1.45);
  drawCritterBall(g, x, y, r, tint(PV.dark), alpha);
  g.fillStyle(tint(FOR.hot), alpha);
  g.fillCircle(x + r * 0.08, y, r * 0.46);
  g.lineStyle(Math.max(0.8, r * 0.15), tint(FOR.ink), alpha);
  g.strokeCircle(x + r * 0.08, y - r * 0.14, r * 0.13);
  g.strokeCircle(x + r * 0.08, y + r * 0.15, r * 0.16);
}

/** The refinery cannon's shell: a gold ball with a tail of sparks. */
export function cannonShell(g: G, tint: FortuneColorFn, x: number, y: number, vx: number, vy: number, t: number, alpha: number): void {
  const v = Math.hypot(vx, vy) || 1;
  for (let i = 5; i >= 1; i--) {
    g.fillStyle(tint(i > 3 ? PV.flame : PV.flameLit), alpha * (0.6 - i * 0.09));
    g.fillCircle(x - (vx / v) * i * 5 + Math.sin(t * 30 + i) * 1.2, y - (vy / v) * i * 5, 5.4 - i * 0.7);
  }
  drawCritterBall(g, x, y, 6.4, tint(FOR.gold), alpha);
}
