import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Debt — a ruthless bounty hunter in a long leather duster and a wide-brimmed hat whose shadow
 * swallows his eyes completely. He carries a bolt-action rifle with a shotgun tube slung under
 * the barrel. Everything the kit draws lives here: the rifle (bolt, braced, one-handed spin),
 * the debt tab over a debtor's head, the bolt-reload widget, the claw grabber and the Hessians
 * (hitmen, the helicopter, the tank).
 */

export type DebtColorFn = ColorFn;

export const DB = {
  coat: 0x4a3524,
  coatLit: 0x6b4d33,
  coatDark: 0x24180f,
  hat: 0x2b1f16,
  hatLit: 0x4a3626,
  band: 0x8a6a2e,
  shadow: 0x050506,
  skin: 0x8c6a52,
  skinDark: 0x5a4232,
  bandana: 0x7a1c1c,
  bandanaLit: 0xa83030,
  wood: 0x6b4423,
  woodLit: 0x95633a,
  steel: 0x3a3d42,
  steelLit: 0x7c828b,
  steelDark: 0x1c1e21,
  brass: 0xc9a24a,
  brassLit: 0xf0d27a,
  money: 0x5fbf5a,
  moneyLit: 0xb8f0a8,
  moneyDark: 0x2a5e2a,
  red: 0xd8343a,
  flash: 0xffe6a0,
  fire: 0xff9a3a,
  smoke: 0x55504a,
  olive: 0x5a6136,
  oliveLit: 0x7f8850,
  oliveDark: 0x343a1e,
  suit: 0x1d1f24,
  suitLit: 0x3a3e47,
};

const DEBT_AVATAR: AvatarSpec = {
  hands: [
    { r: 6.2, color: DB.coatDark, alpha: 1 },
    { r: 5, color: DB.coat, alpha: 1, ox: -0.4, oy: -0.4 },
    { r: 1.7, color: DB.coatLit, alpha: 0.9, ox: -1.6, oy: -1.8 },
  ],
  // The eyes are there for the rig, but they sit in the brim's shadow: black on black.
  eyeWhite: DB.shadow,
  eyePupil: DB.shadow,
  squash: { div: 15, x: 0.3, y: 0.18 },
};

// ── The bounty hunter ───────────────────────────────────────────────────────

export class DebtAvatar extends BaseAvatar {
  /** 0…1 flare on a shot. Decays on its own. */
  flare = 0;
  /** 0…1: Death and Taxes — the darkness closes in. */
  dark = 0;

  constructor(scene: Phaser.Scene, tint: DebtColorFn, depth = 6) {
    super(scene, tint, depth, DEBT_AVATAR);
    this.eyesShut = true;
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.flare = Math.max(0, this.flare - delta / 260);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    this.forEachHandLayer(1, (arc) => arc.setFillStyle(this.tint(on ? DB.brass : DB.coat), 1));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(col(DB.shadow), (0.4 + 0.25 * this.dark) * a);
    g.fillEllipse(x, y + 20, 40 + 14 * this.dark, 9 + 3 * this.dark);
    if (this.dark > 0) {
      // A shroud of darkness pooling round him, wisps curling off it.
      g.fillStyle(col(DB.shadow), 0.32 * this.dark * a);
      g.fillCircle(x, y, 32 + 3 * Math.sin(this.t * 3));
      for (let i = 0; i < 6; i++) {
        const ang = this.t * 0.7 + i * TAU / 6;
        const r = 26 + 6 * Math.sin(this.t * 2.1 + i * 1.3);
        g.fillStyle(col(DB.shadow), 0.35 * this.dark * a);
        g.fillCircle(x + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.7, 6 + 2 * Math.sin(this.t * 4 + i));
      }
    }
    if (this.flare > 0) {
      g.fillStyle(col(DB.flash), 0.12 * this.flare * a);
      g.fillCircle(x, y, 28);
    }
  }

  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // Weathered face across the orb.
    g.fillStyle(col(DB.skinDark), alpha);
    g.fillCircle(x, y, 17.5);
    g.fillStyle(col(DB.skin), alpha);
    g.fillCircle(x - 0.6, y - 1, 15.8);
    // The leather duster over the lower half, a high collar up either side.
    g.fillStyle(col(DB.coat), alpha);
    g.beginPath();
    g.arc(x, y, 17.5, 0.05, Math.PI - 0.05);
    g.lineTo(x - 17, y + 1);
    g.lineTo(x - 7, y + 5);
    g.lineTo(x, y + 14);
    g.lineTo(x + 7, y + 5);
    g.lineTo(x + 17, y + 1);
    g.closePath();
    g.fillPath();
    // A blood-red bandana tied over the mouth and chin.
    g.fillStyle(col(DB.bandana), alpha);
    g.beginPath();
    g.moveTo(x - 13, y + 1);
    g.lineTo(x + 13, y + 1);
    g.lineTo(x + 9, y + 7);
    g.lineTo(x, y + 12);
    g.lineTo(x - 9, y + 7);
    g.closePath();
    g.fillPath();
    g.fillStyle(col(DB.bandanaLit), 0.7 * alpha);
    g.fillTriangle(x - 11, y + 1.5, x - 2, y + 1.5, x - 7, y + 5.5);
    // Collar points and a bandolier strap across the chest.
    g.fillStyle(col(DB.coatLit), alpha);
    g.fillTriangle(x - 17, y - 1, x - 8, y + 5, x - 14, y - 7);
    g.fillTriangle(x + 17, y - 1, x + 8, y + 5, x + 14, y - 7);
    g.lineStyle(2.6, col(DB.coatDark), alpha);
    g.lineBetween(x - 14, y + 6, x + 6, y + 17);
    for (let i = 0; i < 4; i++) {
      const u = 0.2 + i * 0.2;
      g.fillStyle(col(DB.brass), alpha);
      g.fillRect(x - 14 + 20 * u - 1, y + 6 + 11 * u - 2, 2, 3.2);
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const tilt = Math.cos(this.facing) >= 0 ? 1 : -1;
    // The shadow of the brim: a band of black right across the eyes. Nothing shows through.
    g.fillStyle(col(DB.shadow), alpha);
    g.fillEllipse(x, y - 4.5, 30, 10.5);
    g.fillStyle(col(DB.shadow), 0.55 * alpha);
    g.fillEllipse(x, y - 1.5, 26, 6);
    // Wide, flat brim, tipped down at the front.
    const by = y - 9.5;
    g.fillStyle(col(DB.hat), alpha);
    g.fillEllipse(x + tilt, by, 48, 10);
    g.fillStyle(col(DB.hatLit), alpha);
    g.fillEllipse(x + tilt, by - 1.2, 43, 5);
    // Crown with a dented top.
    g.fillStyle(col(DB.hat), alpha);
    g.fillRoundedRect(x - 12 + tilt, by - 13, 24, 13, { tl: 7, tr: 7, bl: 1, br: 1 });
    g.fillStyle(col(DB.hatLit), 0.55 * alpha);
    g.fillRoundedRect(x - 10 + tilt, by - 12, 7, 10, 3);
    g.lineStyle(1, col(DB.coatDark), 0.9 * alpha);
    g.lineBetween(x - 3 + tilt, by - 12.5, x + tilt, by - 9);
    g.lineBetween(x + 3 + tilt, by - 12.5, x + tilt, by - 9);
    // A brass-studded band.
    g.fillStyle(col(DB.band), alpha);
    g.fillRect(x - 12 + tilt, by - 4.5, 24, 3);
    for (let i = 0; i < 3; i++) {
      g.fillStyle(col(DB.brassLit), alpha);
      g.fillCircle(x - 7 + i * 7 + tilt, by - 3, 0.9);
    }
    if (this.dark > 0) {
      // Death and Taxes: darkness laid over the whole figure.
      g.fillStyle(col(DB.shadow), 0.45 * this.dark * alpha);
      g.fillCircle(x, y, 18);
    }
  }
}

// ── Shared drawing ──────────────────────────────────────────────────────────

/** A point `u` along `ang` and `v` across it (flipped so the stock always hangs down). */
function frame(x: number, y: number, ang: number): (u: number, v: number) => Phaser.Types.Math.Vector2Like {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const flip = c < 0 ? -1 : 1;
  return (u, v) => ({ x: x + c * u - s * v * flip, y: y + s * u + c * v * flip });
}

function poly(g: Phaser.GameObjects.Graphics, P: (u: number, v: number) => Phaser.Types.Math.Vector2Like, pts: number[], color: number, alpha: number): void {
  const out: Phaser.Types.Math.Vector2Like[] = [];
  for (let i = 0; i < pts.length; i += 2) out.push(P(pts[i], pts[i + 1]));
  g.fillStyle(color, alpha);
  g.fillPoints(out as Phaser.Math.Vector2[], true);
}

function seg(g: Phaser.GameObjects.Graphics, P: (u: number, v: number) => Phaser.Types.Math.Vector2Like, u0: number, v0: number, u1: number, v1: number, w: number, color: number, alpha: number): void {
  const a = P(u0, v0);
  const b = P(u1, v1);
  g.lineStyle(w, color, alpha);
  g.lineBetween(a.x, a.y, b.x, b.y);
}

/** Where the rifle's main barrel and the shotgun tube end. */
export function rifleMuzzle(x: number, y: number, ang: number, s = 1): { x: number; y: number; sx: number; sy: number } {
  const P = frame(x, y, ang);
  const m = P(30 * s, -1.2 * s);
  const t = P(24 * s, 2.2 * s);
  return { x: m.x, y: m.y, sx: t.x, sy: t.y };
}

/**
 * The bolt-action rifle with a shotgun tube under the barrel, gripped at (x, y) and pointing
 * along `ang`. `bolt` 0 = closed, 1 = racked fully back (the handle slides along the receiver).
 */
export function drawRifle(
  g: Phaser.GameObjects.Graphics, col: DebtColorFn, x: number, y: number, ang: number, s: number, bolt: number, alpha: number,
): void {
  if (alpha <= 0) return;
  const P = frame(x, y, ang);
  // Stock.
  poly(g, P, [-16 * s, -2.5 * s, -2 * s, -2.5 * s, 0, 2.2 * s, -9 * s, 3.2 * s, -17 * s, 4.6 * s], col(DB.wood), alpha);
  poly(g, P, [-17 * s, -2.5 * s, -15 * s, -2.5 * s, -15.5 * s, 4.4 * s, -17 * s, 4.6 * s], col(DB.coatDark), alpha);
  seg(g, P, -14 * s, -1.6 * s, -3 * s, -1.6 * s, 0.9 * s, col(DB.woodLit), 0.8 * alpha);
  // Fore-end.
  poly(g, P, [2 * s, -1 * s, 18 * s, -1 * s, 18 * s, 1.6 * s, 2 * s, 2.2 * s], col(DB.wood), alpha);
  // Receiver.
  poly(g, P, [-3 * s, -3.4 * s, 9 * s, -3.4 * s, 9 * s, 0.4 * s, -3 * s, 0.4 * s], col(DB.steel), alpha);
  seg(g, P, -2 * s, -3 * s, 8 * s, -3 * s, 0.8 * s, col(DB.steelLit), 0.8 * alpha);
  // Barrel and the shotgun tube slung under it.
  seg(g, P, 9 * s, -1.6 * s, 30 * s, -1.2 * s, 2.2 * s, col(DB.steelDark), alpha);
  seg(g, P, 9 * s, -2 * s, 29 * s, -1.7 * s, 0.7 * s, col(DB.steelLit), 0.6 * alpha);
  seg(g, P, 6 * s, 2.2 * s, 24 * s, 2.2 * s, 2.6 * s, col(DB.steel), alpha);
  seg(g, P, 23 * s, 2.2 * s, 24.5 * s, 2.2 * s, 2.8 * s, col(DB.brass), alpha);
  // Scope.
  poly(g, P, [-1 * s, -6.6 * s, 10 * s, -6.6 * s, 10 * s, -4.4 * s, -1 * s, -4.4 * s], col(DB.steelDark), alpha);
  g.fillStyle(col(DB.brassLit), 0.7 * alpha);
  const lens = P(10 * s, -5.5 * s);
  g.fillCircle(lens.x, lens.y, 1 * s);
  // Trigger guard.
  const tg = P(-0.5 * s, 2.6 * s);
  g.lineStyle(0.9 * s, col(DB.steelDark), alpha);
  g.strokeCircle(tg.x, tg.y, 1.6 * s);
  // The bolt: the handle slides back along the receiver, lifted while it travels.
  const bu = 6 * s - bolt * 9 * s;
  const lift = bolt > 0.02 && bolt < 0.98 ? -1.5 * s : 0;
  seg(g, P, bu, -1.4 * s, bu - 1 * s, 3.8 * s + lift, 1.3 * s, col(DB.steelLit), alpha);
  const knob = P(bu - 1 * s, 4.4 * s + lift);
  g.fillStyle(col(DB.steelLit), alpha);
  g.fillCircle(knob.x, knob.y, 1.5 * s);
  if (bolt > 0.15) {
    // The breach open: a glint of brass inside.
    const br = P(4 * s, -1.6 * s);
    g.fillStyle(col(DB.brass), 0.8 * Math.min(1, bolt * 2) * alpha);
    g.fillRect(br.x - 1.2 * s, br.y - 0.8 * s, 2.4 * s, 1.6 * s);
  }
}

export function drawMuzzleFlash(g: Phaser.GameObjects.Graphics, col: DebtColorFn, x: number, y: number, ang: number, k: number, s: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  const P = frame(x, y, ang);
  poly(g, P, [0, -3 * s, 12 * s * a + 4, 0, 0, 3 * s], col(DB.fire), 0.85 * a);
  poly(g, P, [0, -1.8 * s, 8 * s * a + 3, 0, 0, 1.8 * s], col(DB.flash), a);
  g.fillStyle(col(DB.flash), 0.4 * a);
  g.fillCircle(x, y, 5 * s * a + 2);
}

/** A spent casing tumbling out of the breach. */
export function drawCasing(g: Phaser.GameObjects.Graphics, col: DebtColorFn, x: number, y: number, spin: number, alpha: number): void {
  const P = frame(x, y, spin);
  poly(g, P, [-2.5, -1, 2.5, -1, 2.5, 1, -2.5, 1], col(DB.brass), alpha);
  poly(g, P, [1.5, -1, 2.5, -1, 2.5, 1, 1.5, 1], col(DB.brassLit), alpha);
}

/** A rifle round (or a gunman's bullet) in flight. */
export function drawBullet(
  g: Phaser.GameObjects.Graphics, col: DebtColorFn, x: number, y: number, ang: number, len: number, w: number, color: number, alpha: number,
): void {
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  g.lineStyle(w * 2.4, col(color), 0.22 * alpha);
  g.lineBetween(x - dx * len * 1.4, y - dy * len * 1.4, x, y);
  g.lineStyle(w, col(DB.flash), alpha);
  g.lineBetween(x - dx * len, y - dy * len, x, y);
  g.fillStyle(col(DB.brassLit), alpha);
  g.fillCircle(x, y, w * 0.7);
}

/** A shotgun pellet. */
export function drawPellet(g: Phaser.GameObjects.Graphics, col: DebtColorFn, x: number, y: number, ang: number, alpha: number): void {
  g.lineStyle(1.2, col(DB.fire), 0.4 * alpha);
  g.lineBetween(x - Math.cos(ang) * 6, y - Math.sin(ang) * 6, x, y);
  g.fillStyle(col(DB.steelLit), alpha);
  g.fillCircle(x, y, 1.6);
}

/**
 * The debt tab over a debtor's head: a ledger slip with a green fill. `full` is the debt that
 * fills the slip (it grows past that — the number keeps counting).
 */
export function drawDebtTab(
  g: Phaser.GameObjects.Graphics, col: DebtColorFn, x: number, y: number, debt: number, full: number, pop: number, alpha: number,
): void {
  const w = 46;
  const h = 6;
  const k = Math.min(1, debt / full);
  g.fillStyle(0x000000, 0.55 * alpha);
  g.fillRoundedRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, 3);
  g.fillStyle(col(DB.moneyDark), 0.9 * alpha);
  g.fillRect(x - w / 2, y - h / 2, w, h);
  g.fillStyle(col(debt > full ? DB.red : DB.money), alpha);
  g.fillRect(x - w / 2, y - h / 2, w * k, h);
  g.fillStyle(col(DB.moneyLit), 0.5 * alpha);
  g.fillRect(x - w / 2, y - h / 2, w * k, 2);
  // Overdrawn: the slip keeps going — notches for every extra fill.
  const over = Math.floor(debt / full);
  for (let i = 0; i < Math.min(over, 5); i++) {
    g.fillStyle(col(DB.red), alpha);
    g.fillRect(x + w / 2 + 3 + i * 3, y - h / 2, 2, h);
  }
  if (pop > 0) {
    g.lineStyle(1.5, col(DB.moneyLit), pop * alpha);
    g.strokeRoundedRect(x - w / 2 - 3 - pop * 3, y - h / 2 - 3 - pop * 2, w + 6 + pop * 6, h + 6 + pop * 4, 4);
  }
}

/**
 * The bolt-reload widget: a big receiver drawn beside the hunter, the handle tracking the drag.
 * `dir` is +1 when the muzzle points right (the bolt pulls back to the left), −1 otherwise.
 * `bolt` 0…1 is how far back the handle sits; `open` says the breach has been opened this cycle.
 */
export function drawBoltWidget(
  g: Phaser.GameObjects.Graphics, col: DebtColorFn, x: number, y: number, dir: number, bolt: number, open: boolean, held: boolean, t: number,
): void {
  const w = 96;
  const h = 26;
  g.fillStyle(0x000000, 0.55);
  g.fillRoundedRect(x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12, 6);
  g.lineStyle(1.5, col(DB.brass), 0.8);
  g.strokeRoundedRect(x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12, 6);
  // The receiver and its slot.
  g.fillStyle(col(DB.steel), 1);
  g.fillRect(x - w / 2, y - 6, w, 12);
  g.fillStyle(col(DB.steelDark), 1);
  g.fillRect(x - w / 2 + 8, y - 2, w - 16, 4);
  g.lineStyle(1, col(DB.steelLit), 0.8);
  g.lineBetween(x - w / 2, y - 6, x + w / 2, y - 6);
  // Handle travels from the front end to the back end.
  const front = x + dir * (w / 2 - 14);
  const back = x - dir * (w / 2 - 14);
  const hx = front + (back - front) * bolt;
  g.lineStyle(3, col(DB.steelLit), 1);
  g.lineBetween(hx, y, hx, y + 12);
  g.fillStyle(col(held ? DB.brassLit : DB.steelLit), 1);
  g.fillCircle(hx, y + 14, 4.5);
  // An arrow saying which way to push next.
  const pulse = 0.5 + 0.5 * Math.sin(t * 9);
  const toward = open ? front : back;
  const ad = Math.sign(toward - hx) || dir;
  const ax = hx + ad * 18;
  g.fillStyle(col(open ? DB.money : DB.brassLit), 0.5 + 0.5 * pulse);
  g.fillTriangle(ax + ad * 7, y - 13, ax, y - 18, ax, y - 8);
  g.fillRect(Math.min(ax, ax - ad * 10), y - 14.5, 10, 3);
}

/** The claw grabber on the end of its cable. */
export function drawClaw(
  g: Phaser.GameObjects.Graphics, col: DebtColorFn, x0: number, y0: number, x: number, y: number, ang: number, shut: boolean,
): void {
  g.lineStyle(2, col(DB.steelDark), 1);
  g.lineBetween(x0, y0, x, y);
  g.lineStyle(0.8, col(DB.steelLit), 0.7);
  g.lineBetween(x0, y0, x, y);
  const P = frame(x, y, ang);
  poly(g, P, [-4, -3, 3, -3, 3, 3, -4, 3], col(DB.steel), 1);
  const open = shut ? 0.25 : 1;
  for (const sgn of [-1, 1]) {
    seg(g, P, 2, sgn * 2.5, 8, sgn * (4 + 3 * open), 2, col(DB.steelLit), 1);
    seg(g, P, 8, sgn * (4 + 3 * open), 11, sgn * (1 + 2 * open), 2, col(DB.steelLit), 1);
  }
  g.fillStyle(col(DB.brass), 1);
  const hub = P(-1, 0);
  g.fillCircle(hub.x, hub.y, 1.6);
}

/** A thin health strip over a Hessian. */
export function drawUnitHp(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, k: number): void {
  g.fillStyle(0x000000, 0.6);
  g.fillRect(x - w / 2 - 1, y - 1, w + 2, 5);
  g.fillStyle(0x3a1010, 1);
  g.fillRect(x - w / 2, y, w, 3);
  g.fillStyle(k > 0.35 ? 0xd8d24a : 0xd8343a, 1);
  g.fillRect(x - w / 2, y, w * Math.max(0, k), 3);
}

/** Hitman body radius, and how far his gun hand sits out from his centre. */
export const HITMAN_BODY_R = 14;
const HITMAN_GUN_REACH = 21;

/** Where a hanging hitman's gun hand is, and the muzzle of the SMG in it. */
export function hitmanMuzzle(x: number, y: number, ang: number): { hx: number; hy: number; x: number; y: number } {
  const hx = x + Math.cos(ang) * HITMAN_GUN_REACH;
  const hy = y + 3 + Math.sin(ang) * HITMAN_GUN_REACH;
  return { hx, hy, x: hx + Math.cos(ang) * 11, y: hy + Math.sin(ang) * 11 };
}

/**
 * A hitman — a round-bodied little character like the elements themselves, in a black suit,
 * slicked hair and dark glasses. He hangs off the arena border by one arm (the ball hand
 * clamped on the edge at `wallX`, the sleeve stretched taut, the body swinging under it) and
 * sprays a submachine gun with the other.
 */
export function drawHitman(
  g: Phaser.GameObjects.Graphics, col: DebtColorFn, x: number, y: number, wallX: number, ang: number, flash: number, t: number, alpha: number,
): void {
  const R = HITMAN_BODY_R;
  const side = wallX >= x ? 1 : -1;
  // The grip: up and out on the border, a little above the body he hangs from.
  const gx = wallX - side * 3;
  const gy = y - R - 6;
  // The border he is clinging to — a scuffed lip of the arena wall under his fingers.
  g.fillStyle(0x000000, 0.35 * alpha);
  g.fillRect(gx - 3, gy - 7, 6, 14);
  // The hanging arm: a sleeve from the shoulder to the clamped hand, pulled taut.
  const sx = x + side * R * 0.62;
  const sy = y - R * 0.62;
  g.lineStyle(6.5, col(DB.suit), alpha);
  g.lineBetween(sx, sy, gx, gy);
  g.lineStyle(2, col(DB.suitLit), 0.7 * alpha);
  g.lineBetween(sx - side * 1.5, sy - 1, gx - side * 1.5, gy - 1);
  // White cuff and the ball hand, fingers hooked over the edge.
  g.fillStyle(0xe8e8e8, alpha);
  g.fillCircle(gx - side * 3.5, gy + 1.5, 3.4);
  g.fillStyle(col(DB.skinDark), alpha);
  g.fillCircle(gx, gy, 5);
  g.fillStyle(col(DB.skin), alpha);
  g.fillCircle(gx - 0.6, gy - 0.6, 3.9);
  for (let i = -1; i <= 1; i++) {
    g.fillStyle(col(DB.skinDark), alpha);
    g.fillCircle(gx + side * 3.2, gy + i * 2.4, 1.4);
  }
  // Legs dangling over nothing, kicking a little.
  const kick = Math.sin(t * 5 + x) * 2;
  g.lineStyle(4, col(DB.suit), alpha);
  g.lineBetween(x - 4, y + R - 3, x - 5 + kick, y + R + 7);
  g.lineBetween(x + 4, y + R - 3, x + 5 - kick, y + R + 7);
  g.fillStyle(0x0a0a0c, alpha);
  g.fillEllipse(x - 5 + kick, y + R + 8, 6, 3.5);
  g.fillEllipse(x + 5 - kick, y + R + 8, 6, 3.5);
  // The round body: a face on top, the black suit over the lower half.
  g.fillStyle(col(DB.skinDark), alpha);
  g.fillCircle(x, y, R);
  g.fillStyle(col(DB.skin), alpha);
  g.fillCircle(x - 0.5, y - 0.8, R - 1.6);
  g.fillStyle(col(DB.suit), alpha);
  g.beginPath();
  g.arc(x, y, R, 0.1, Math.PI - 0.1);
  g.lineTo(x - R + 1, y + 1.5);
  g.lineTo(x - 5, y + 2.5);
  g.lineTo(x, y + R * 0.7);
  g.lineTo(x + 5, y + 2.5);
  g.lineTo(x + R - 1, y + 1.5);
  g.closePath();
  g.fillPath();
  g.fillStyle(0xe8e8e8, alpha);
  g.fillTriangle(x - 4, y + 2.5, x + 4, y + 2.5, x, y + R * 0.68);
  g.fillStyle(col(DB.red), alpha);
  g.fillTriangle(x - 1.1, y + 3.5, x + 1.1, y + 3.5, x, y + R * 0.72);
  g.fillStyle(col(DB.suitLit), alpha);
  g.fillTriangle(x - R + 1.5, y + 1, x - 5, y + 3, x - R + 4, y + 7);
  g.fillTriangle(x + R - 1.5, y + 1, x + 5, y + 3, x + R - 4, y + 7);
  // Slicked-back hair and a pair of black shades turned toward the target.
  g.fillStyle(0x15120f, alpha);
  g.beginPath();
  g.arc(x, y - 1, R - 0.5, Math.PI + 0.2, -0.2);
  g.closePath();
  g.fillPath();
  g.fillStyle(0x2a2420, 0.8 * alpha);
  g.fillEllipse(x - 3, y - R + 4, 8, 2.4);
  const lk = Math.cos(ang) * 2;
  g.fillStyle(0x050506, alpha);
  g.fillRoundedRect(x - 9 + lk, y - 6, 7.5, 4.2, 1.5);
  g.fillRoundedRect(x + 1.5 + lk, y - 6, 7.5, 4.2, 1.5);
  g.fillRect(x - 2 + lk, y - 5, 4, 1.2);
  g.fillStyle(0xffffff, 0.35 * alpha);
  g.fillRect(x - 8 + lk, y - 5.4, 2.2, 1);
  g.fillRect(x + 2.5 + lk, y - 5.4, 2.2, 1);
  // The gun hand: a ball hand out along the aim, the SMG in it, bucking while it fires.
  const m = hitmanMuzzle(x, y, ang);
  const buck = flash > 0 ? Math.sin(t * 70) * 1.3 : 0;
  const P = frame(m.hx - Math.cos(ang) * buck, m.hy - Math.sin(ang) * buck, ang);
  poly(g, P, [-3, -2.4, 11, -2.4, 11, 0.8, -3, 0.8], col(DB.steelDark), alpha);
  poly(g, P, [1, 0.8, 3.6, 0.8, 3, 7, 0.4, 7], col(DB.steelDark), alpha);
  poly(g, P, [5, 0.8, 6.8, 0.8, 7.4, 5, 5.6, 5], col(DB.steel), alpha);
  seg(g, P, -2, -2.2, 10, -2.2, 0.7, col(DB.steelLit), 0.7 * alpha);
  const hand = P(0, 0);
  g.fillStyle(0xe8e8e8, alpha);
  const cuff = P(-4, 0);
  g.fillCircle(cuff.x, cuff.y, 3.2);
  g.fillStyle(col(DB.skinDark), alpha);
  g.fillCircle(hand.x, hand.y, 4.8);
  g.fillStyle(col(DB.skin), alpha);
  g.fillCircle(hand.x - 0.6, hand.y - 0.6, 3.7);
  if (flash > 0) {
    const mz = P(12, -0.8);
    drawMuzzleFlash(g, col, mz.x, mz.y, ang, 1 - flash, 0.7);
  }
}

/** The helicopter: an olive gunship with a door gunner, rotor blurred. */
export function drawHelicopter(
  g: Phaser.GameObjects.Graphics, col: DebtColorFn, x: number, y: number, dir: number, tilt: number, gunAng: number, flash: number, t: number, alpha: number, smoke: number,
): void {
  // Shadow on the ground far below.
  g.fillStyle(0x000000, 0.18 * alpha);
  g.fillEllipse(x, y + 70, 80, 14);
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const P = (u: number, v: number): Phaser.Types.Math.Vector2Like => ({ x: x + (u * dir) * c - v * s, y: y + (u * dir) * s + v * c });
  const fill = (pts: number[], color: number, a = 1): void => {
    const out: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < pts.length; i += 2) out.push(P(pts[i], pts[i + 1]));
    g.fillStyle(color, a * alpha);
    g.fillPoints(out as Phaser.Math.Vector2[], true);
  };
  // Tail boom and fin.
  fill([-14, -4, -52, -3, -52, 1, -14, 4], col(DB.olive));
  fill([-48, -3, -56, -14, -52, -14, -46, -3], col(DB.oliveDark));
  // Tail rotor.
  const tr = P(-54, -6);
  g.lineStyle(1.5, col(DB.steelLit), 0.6 * alpha);
  const ta = t * 40;
  g.lineBetween(tr.x + Math.cos(ta) * 7, tr.y + Math.sin(ta) * 7, tr.x - Math.cos(ta) * 7, tr.y - Math.sin(ta) * 7);
  // Fuselage.
  fill([-18, -10, 14, -12, 30, -4, 32, 6, 20, 12, -16, 12, -22, 4], col(DB.olive));
  fill([-16, 6, 22, 6, 20, 12, -16, 12], col(DB.oliveDark));
  fill([12, -10, 28, -3, 29, 3, 14, 2], col(0x9fc6d8), 0.9);
  fill([14, -8, 22, -4, 15, -2], col(0xdff2fa), 0.6);
  // Skids.
  const s0 = P(-14, 18);
  const s1 = P(22, 18);
  g.lineStyle(2, col(DB.steelDark), alpha);
  g.lineBetween(s0.x, s0.y, s1.x, s1.y);
  const k0 = P(-8, 12);
  const k1 = P(-8, 18);
  const k2 = P(14, 12);
  const k3 = P(14, 18);
  g.lineBetween(k0.x, k0.y, k1.x, k1.y);
  g.lineBetween(k2.x, k2.y, k3.x, k3.y);
  // Open door with the gunner and his machine gun.
  fill([-8, -6, 6, -7, 6, 6, -8, 6], col(0x1a1c14));
  const gp = P(-1, -1);
  g.fillStyle(col(DB.suitLit), alpha);
  g.fillCircle(gp.x, gp.y - 2, 3);
  g.fillStyle(col(DB.oliveDark), alpha);
  g.fillCircle(gp.x, gp.y - 3.5, 3.2);
  const gx2 = gp.x + Math.cos(gunAng) * 14;
  const gy2 = gp.y + Math.sin(gunAng) * 14;
  g.lineStyle(2.4, col(DB.steelDark), alpha);
  g.lineBetween(gp.x, gp.y, gx2, gy2);
  if (flash > 0) drawMuzzleFlash(g, col, gx2, gy2, gunAng, 1 - flash, 0.9);
  // Main rotor: a blurred disc and two blades.
  const hub = P(0, -14);
  g.fillStyle(col(DB.steelLit), 0.12 * alpha);
  g.fillEllipse(hub.x, hub.y, 120, 14);
  const ra = t * 30;
  g.lineStyle(2.2, col(DB.steelDark), 0.75 * alpha);
  for (let i = 0; i < 2; i++) {
    const a = ra + i * Math.PI;
    g.lineBetween(hub.x - Math.cos(a) * 60, hub.y - Math.sin(a) * 6, hub.x + Math.cos(a) * 60, hub.y + Math.sin(a) * 6);
  }
  g.fillStyle(col(DB.steelDark), alpha);
  g.fillCircle(hub.x, hub.y, 3);
  if (smoke > 0) {
    for (let i = 0; i < 5; i++) {
      const ph = (t * 1.5 + i / 5) % 1;
      g.fillStyle(col(DB.smoke), 0.45 * (1 - ph) * smoke * alpha);
      g.fillCircle(P(-10 - ph * 30, -8).x, P(-10, -8 - ph * 26).y, 5 + ph * 9);
    }
  }
}

/** The tank, hull and turret, rolling along `dir` (±1), the turret turned to `turretAng`. */
export function drawTank(
  g: Phaser.GameObjects.Graphics, col: DebtColorFn, x: number, y: number, dir: number, turretAng: number, recoil: number, mgFlash: number, t: number, alpha: number,
): void {
  const L = 58;
  const W = 26;
  g.fillStyle(0x000000, 0.3 * alpha);
  g.fillEllipse(x, y + W + 6, L * 2.1, 14);
  // Tracks, the treads rolling.
  for (const side of [-1, 1]) {
    const ty = y + side * (W - 4);
    g.fillStyle(col(DB.steelDark), alpha);
    g.fillRoundedRect(x - L, ty - 6, L * 2, 12, 5);
    const off = ((t * 70 * dir) % 10 + 10) % 10;
    g.fillStyle(col(DB.steel), alpha);
    for (let u = -L + 3 + off; u < L - 3; u += 10) g.fillRect(x + u - 1.5, ty - 6, 3, 12);
  }
  // Hull.
  g.fillStyle(col(DB.oliveDark), alpha);
  g.fillRoundedRect(x - L + 6, y - W + 3, (L - 6) * 2, (W - 3) * 2, 4);
  g.fillStyle(col(DB.olive), alpha);
  g.fillRoundedRect(x - L + 9, y - W + 6, (L - 9) * 2, (W - 6) * 2, 3);
  g.fillStyle(col(DB.oliveLit), 0.6 * alpha);
  g.fillRect(x + dir * (L - 16) - 5, y - W + 7, 10, (W - 7) * 2);
  // Turret.
  const tx = x - dir * 4;
  const c = Math.cos(turretAng);
  const s = Math.sin(turretAng);
  const bx = tx + c * (14 - recoil * 6);
  const by = y + s * (14 - recoil * 6);
  g.lineStyle(6, col(DB.oliveDark), alpha);
  g.lineBetween(bx, by, bx + c * 44, by + s * 44);
  g.lineStyle(3, col(DB.oliveLit), 0.5 * alpha);
  g.lineBetween(bx, by - 1, bx + c * 42, by + s * 42 - 1);
  g.fillStyle(col(DB.steelDark), alpha);
  g.fillCircle(bx + c * 45, by + s * 45, 4);
  g.fillStyle(col(DB.oliveDark), alpha);
  g.fillEllipse(tx, y, 46, 34);
  g.fillStyle(col(DB.olive), alpha);
  g.fillEllipse(tx - 1, y - 1, 40, 28);
  // Commander's hatch with the machine gun on it.
  const hx = tx - c * 6;
  const hy = y - s * 6;
  g.fillStyle(col(DB.oliveDark), alpha);
  g.fillCircle(hx, hy, 6);
  g.lineStyle(2, col(DB.steelDark), alpha);
  g.lineBetween(hx, hy, hx + c * 16, hy + s * 16);
  if (mgFlash > 0) drawMuzzleFlash(g, col, hx + c * 17, hy + s * 17, turretAng, 1 - mgFlash, 0.6);
  if (recoil > 0.6) drawMuzzleFlash(g, col, bx + c * 48, by + s * 48, turretAng, (1 - recoil) * 2.5, 2.2);
}

/** A cannon shell or the explosion of something big going down. */
export function drawBoom(g: Phaser.GameObjects.Graphics, col: DebtColorFn, x: number, y: number, r: number, k: number, seed: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  g.fillStyle(col(DB.smoke), 0.5 * a);
  for (let i = 0; i < 7; i++) {
    const ang = seed + i * TAU / 7;
    g.fillCircle(x + Math.cos(ang) * r * 0.6 * k, y + Math.sin(ang) * r * 0.6 * k, r * 0.35 * (0.5 + k));
  }
  g.fillStyle(col(DB.fire), 0.85 * a);
  g.fillCircle(x, y, r * (0.4 + 0.6 * k));
  g.fillStyle(col(DB.flash), a);
  g.fillCircle(x, y, r * 0.45 * (1 - k * 0.6));
  g.lineStyle(2, col(DB.flash), 0.6 * a);
  g.strokeCircle(x, y, r * (0.6 + 0.6 * k));
}
