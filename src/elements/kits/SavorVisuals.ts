import Phaser from 'phaser';
import {
  AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb,
  easeOut, shadeDark,
} from './ElementVisuals';

/**
 * Savor's look (id `gum`) — a line cook. A soft pink orb in a white chef's toque with a red
 * neckerchief, a butcher's cleaver in the right hand, and a plate balanced on top of the toque that
 * carries whatever food it is holding. Everything the kit puts on the field is drawn here: the
 * cleavers (the element's primitive), the grey paste they carve off, the six foods, the oven, the
 * customers waiting in line (critter body plan) with their order bubbles, the star sign, and the
 * season cone.
 *
 * Every painter takes a `ColorFn` so a skin can recolour it.
 */

export const SAVOR = {
  body: 0xf7b2d0,
  bodyLit: 0xffd8e8,
  bodyDark: 0xc0708f,
  ink: 0x1a1216,
  white: 0xffffff,
  toque: 0xf6f3ee,
  toqueShade: 0xd8d2c8,
  scarf: 0xd8343e,
  scarfDark: 0x8e1a24,
  plate: 0xf2f4f6,
  plateRim: 0xa9b3bd,
  steel: 0xc9d1d9,
  steelLit: 0xf2f6fa,
  steelDark: 0x6d7782,
  handle: 0x5a3420,
  handleLit: 0x8a5a3a,
  rivet: 0xe8d38a,
  paste: 0x8f9296,
  pasteLit: 0xc4c7ca,
  pasteDark: 0x55585c,
  wheat: 0xe8c45a,
  wheatDark: 0xa98428,
  bread: 0xc98a3e,
  breadLit: 0xeab774,
  breadDark: 0x7a4a1c,
  rawMeat: 0xe2566a,
  rawMeatLit: 0xffa3ae,
  meat: 0x8a4a2a,
  meatLit: 0xc07a4a,
  meatDark: 0x4a2412,
  fat: 0xfff0ea,
  carrot: 0xff8a2a,
  carrotDark: 0xb85412,
  leaf: 0x4fbf4a,
  leafDark: 0x247a2a,
  vegCooked: 0x3f9a3a,
  steam: 0xf4f4f4,
  oven: 0x4a4f57,
  ovenLit: 0x7a828c,
  ovenDark: 0x23262b,
  fire: 0xff7a1a,
  fireHot: 0xffd25a,
  star: 0xffcf3a,
  starDim: 0x5a5040,
  bubble: 0xfffdf6,
  timerOk: 0x5fd35a,
  timerMid: 0xf2c93a,
  timerLow: 0xe0402f,
  pepper: 0x3a2e2a,
  salt: 0xf4f0ea,
  herb: 0x6fbf4a,
  gold: 0xffd34a,
};

export type FoodKind = 'wheat' | 'meat' | 'veg';
export interface Food { kind: FoodKind; cooked: boolean }

const SAVOR_AVATAR: AvatarSpec = {
  hands: [
    { r: 7.2, color: SAVOR.bodyDark, alpha: 0.9 },
    { r: 6.2, color: SAVOR.body, alpha: 0.95 },
    { r: 4.6, color: SAVOR.bodyLit, alpha: 0.95, ox: -0.5, oy: -0.5 },
    { r: 1.6, color: SAVOR.white, alpha: 0.95, ox: -1.6, oy: -1.6 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: SAVOR.ink,
  squash: { div: 14, x: 0.3, y: 0.2 },
};

// ── The cleaver (the element's primitive) ─────────────────────────────────────

/**
 * A butcher's cleaver pointing along `ang` from its handle end at (x, y): a broad steel blade
 * with a lit edge and a hanging hole, a riveted wooden handle. `paste` hangs a grey blob on it.
 */
export function drawCleaver(
  g: Phaser.GameObjects.Graphics, x: number, y: number, ang: number, scale: number, alpha: number,
  col: ColorFn, paste = false,
): void {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  // Local (u along the knife, v across it) → world.
  const P = (u: number, v: number): Phaser.Math.Vector2 =>
    new Phaser.Math.Vector2(x + (ca * u - sa * v) * scale, y + (sa * u + ca * v) * scale);
  const poly = (pts: [number, number][], c: number, a = alpha): void => {
    g.fillStyle(col(c), a);
    g.fillPoints(pts.map(([u, v]) => P(u, v)), true);
  };
  // Handle.
  poly([[0, -2.2], [10, -2.6], [10, 2.6], [0, 2.2]], SAVOR.handle);
  poly([[1, -1.4], [9.5, -1.6], [9.5, -0.2], [1, -0.1]], SAVOR.handleLit);
  for (const u of [3, 7]) {
    const p = P(u, 0);
    g.fillStyle(col(SAVOR.rivet), alpha);
    g.fillCircle(p.x, p.y, 0.9 * scale);
  }
  // Bolster.
  poly([[10, -3.4], [12, -3.4], [12, 3.4], [10, 3.4]], SAVOR.steelDark);
  // Blade: spine on the −v side, the edge bellies out on +v.
  poly([[12, -4], [30, -4.6], [31.5, -2], [31, 8.5], [12, 7]], SAVOR.steelDark);
  poly([[12.5, -3.4], [29.6, -4], [30.6, -1.8], [30.2, 7.4], [12.5, 6.2]], SAVOR.steel);
  poly([[13, 4.6], [30, 5.8], [30.1, 7.3], [12.8, 6.1]], SAVOR.steelLit);
  // The hole near the spine.
  const h = P(26.5, -1.3);
  g.fillStyle(col(SAVOR.steelDark), alpha);
  g.fillCircle(h.x, h.y, 1.5 * scale);
  if (paste) {
    const p = P(21, 2);
    drawPaste(g, p.x, p.y, 4.6 * scale, alpha, col, 1.7);
  }
}

/** A lump of grey squishy paste. */
export function drawPaste(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, alpha: number, col: ColorFn, seed = 0): void {
  g.fillStyle(col(SAVOR.pasteDark), alpha);
  g.fillEllipse(x, y + r * 0.2, r * 2.3, r * 1.7);
  g.fillStyle(col(SAVOR.paste), alpha);
  for (let i = 0; i < 4; i++) {
    const a = seed + i * 1.6;
    g.fillCircle(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.32, r * 0.62);
  }
  g.fillStyle(col(SAVOR.pasteLit), alpha * 0.8);
  g.fillCircle(x - r * 0.35, y - r * 0.3, r * 0.3);
}

// ── Foods ────────────────────────────────────────────────────────────────────

/** One food item, centred at (x, y), about 16px across at scale 1. */
export function drawFood(g: Phaser.GameObjects.Graphics, x: number, y: number, f: Food, scale: number, alpha: number, col: ColorFn): void {
  const s = scale;
  if (f.kind === 'wheat' && !f.cooked) {
    // A sheaf: stalks tied in the middle, ears fanned out on top.
    g.lineStyle(1.3 * s, col(SAVOR.wheatDark), alpha);
    for (const dx of [-3, -1, 1, 3]) g.lineBetween(x + dx * 0.4 * s, y + 7 * s, x + dx * s, y - 3 * s);
    for (const dx of [-3.5, 0, 3.5]) {
      g.fillStyle(col(SAVOR.wheatDark), alpha);
      g.fillEllipse(x + dx * s, y - 5 * s, 3.4 * s, 7 * s);
      g.fillStyle(col(SAVOR.wheat), alpha);
      g.fillEllipse(x + dx * s - 0.3 * s, y - 5.4 * s, 2.4 * s, 5.8 * s);
    }
    g.fillStyle(col(SAVOR.scarf), alpha);
    g.fillRect(x - 2.6 * s, y + 1.5 * s, 5.2 * s, 1.6 * s);
  } else if (f.kind === 'wheat') {
    // A loaf with three slashes.
    g.fillStyle(col(SAVOR.breadDark), alpha);
    g.fillEllipse(x, y + 0.8 * s, 17 * s, 10.5 * s);
    g.fillStyle(col(SAVOR.bread), alpha);
    g.fillEllipse(x, y, 15.5 * s, 9 * s);
    g.fillStyle(col(SAVOR.breadLit), alpha * 0.9);
    g.fillEllipse(x - 1.5 * s, y - 1.8 * s, 9 * s, 3.4 * s);
    g.lineStyle(1.1 * s, col(SAVOR.breadDark), alpha);
    for (const dx of [-4, 0, 4]) g.lineBetween(x + dx * s - 1.4 * s, y + 1.6 * s, x + dx * s + 1.4 * s, y - 2.2 * s);
  } else if (f.kind === 'meat') {
    // A steak with a bone: raw is pink with fat marbling, cooked is browned with grill bars.
    const base = f.cooked ? SAVOR.meat : SAVOR.rawMeat;
    const lit = f.cooked ? SAVOR.meatLit : SAVOR.rawMeatLit;
    g.fillStyle(col(f.cooked ? SAVOR.meatDark : shadeDark(SAVOR.rawMeat, 0.35)), alpha);
    g.fillEllipse(x - 1 * s, y + 0.6 * s, 15 * s, 11 * s);
    g.fillStyle(col(base), alpha);
    g.fillEllipse(x - 1 * s, y, 13.5 * s, 9.6 * s);
    g.fillStyle(col(lit), alpha * 0.8);
    g.fillEllipse(x - 3 * s, y - 2 * s, 6 * s, 3 * s);
    g.fillStyle(col(SAVOR.fat), alpha);
    g.fillCircle(x + 5.6 * s, y - 1 * s, 2 * s);
    g.fillCircle(x + 7.4 * s, y + 0.6 * s, 1.8 * s);
    if (f.cooked) {
      g.lineStyle(1.2 * s, col(SAVOR.meatDark), alpha);
      for (const dx of [-5, -1.5, 2]) g.lineBetween(x + dx * s - 1.5 * s, y + 3 * s, x + dx * s + 1.5 * s, y - 3 * s);
    } else {
      g.lineStyle(0.8 * s, col(SAVOR.fat), alpha * 0.8);
      g.lineBetween(x - 6 * s, y - 0.5 * s, x - 1 * s, y + 2 * s);
      g.lineBetween(x - 3 * s, y - 3 * s, x + 2 * s, y - 1 * s);
    }
  } else if (!f.cooked) {
    // Raw veg: a carrot and a leafy top.
    g.fillStyle(col(SAVOR.carrotDark), alpha);
    g.fillTriangle(x - 4 * s, y - 3 * s, x + 4 * s, y - 3 * s, x + 0.5 * s, y + 8 * s);
    g.fillStyle(col(SAVOR.carrot), alpha);
    g.fillTriangle(x - 3.2 * s, y - 2.6 * s, x + 3 * s, y - 2.6 * s, x + 0.2 * s, y + 6.6 * s);
    g.lineStyle(0.8 * s, col(SAVOR.carrotDark), alpha);
    g.lineBetween(x - 1.6 * s, y, x + 0.4 * s, y);
    g.lineBetween(x - 0.6 * s, y + 2.6 * s, x + 1.2 * s, y + 2.6 * s);
    g.fillStyle(col(SAVOR.leaf), alpha);
    g.fillEllipse(x - 2.4 * s, y - 5.5 * s, 3 * s, 5 * s);
    g.fillEllipse(x + 2.4 * s, y - 5.5 * s, 3 * s, 5 * s);
    g.fillStyle(col(SAVOR.leafDark), alpha);
    g.fillEllipse(x, y - 6.4 * s, 2.6 * s, 5.6 * s);
  } else {
    // Cooked veg: a little sauté — broccoli florets and carrot coins, glossy.
    g.fillStyle(col(SAVOR.carrotDark), alpha);
    g.fillEllipse(x + 3.8 * s, y + 2.6 * s, 6 * s, 3.8 * s);
    g.fillStyle(col(SAVOR.carrot), alpha);
    g.fillEllipse(x + 3.8 * s, y + 2.2 * s, 5 * s, 3 * s);
    g.fillStyle(col(SAVOR.leafDark), alpha);
    g.fillRect(x - 3.2 * s, y + 0.5 * s, 2.2 * s, 5 * s);
    for (const [dx, dy, r] of [[-4.4, -1.5, 3.2], [-1.4, -3.4, 3.4], [1.6, -1.2, 3]] as const) {
      g.fillStyle(col(SAVOR.leafDark), alpha);
      g.fillCircle(x + dx * s, y + dy * s, r * s);
      g.fillStyle(col(SAVOR.vegCooked), alpha);
      g.fillCircle(x + dx * s - 0.4 * s, y + dy * s - 0.4 * s, r * 0.72 * s);
    }
  }
}

// ── The oven ─────────────────────────────────────────────────────────────────

/**
 * The oven: a squat iron box on stubby feet with a glowing door window and a chimney. `open`
 * 0…1 swings the door down (swallowing an enemy, spitting it out); `heat` 0…1 brightens the fire.
 */
export function drawOven(
  g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, open: number, heat: number, alpha: number, col: ColorFn,
): void {
  // Shadow.
  g.fillStyle(0x000000, 0.28 * alpha);
  g.fillEllipse(x, y + 20, 56, 14);
  // Feet.
  g.fillStyle(col(SAVOR.ovenDark), alpha);
  g.fillRect(x - 20, y + 13, 6, 6);
  g.fillRect(x + 14, y + 13, 6, 6);
  // Chimney with smoke.
  g.fillStyle(col(SAVOR.ovenDark), alpha);
  g.fillRect(x + 10, y - 32, 8, 14);
  g.fillStyle(col(SAVOR.ovenLit), alpha);
  g.fillRect(x + 9, y - 34, 10, 3);
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.6 + i / 3) % 1;
    g.fillStyle(col(SAVOR.steam), 0.35 * (1 - k) * alpha);
    g.fillCircle(x + 14 + Math.sin(t * 2 + i) * 3, y - 36 - k * 22, 3 + k * 4);
  }
  // Body.
  g.fillStyle(col(SAVOR.ovenDark), alpha);
  g.fillRoundedRect(x - 25, y - 22, 50, 38, 6);
  g.fillStyle(col(SAVOR.oven), alpha);
  g.fillRoundedRect(x - 23, y - 20, 46, 34, 5);
  g.fillStyle(col(SAVOR.ovenLit), alpha * 0.7);
  g.fillRoundedRect(x - 21, y - 19, 42, 4, 2);
  // Knobs.
  for (const dx of [-14, -6, 2]) {
    g.fillStyle(col(SAVOR.ovenDark), alpha);
    g.fillCircle(x + dx, y - 12, 2.4);
    g.fillStyle(col(SAVOR.steel), alpha);
    g.fillCircle(x + dx - 0.5, y - 12.5, 1.2);
  }
  // Fire inside, glimpsed through the door.
  const fire = 0.55 + 0.45 * heat;
  g.fillStyle(col(SAVOR.ovenDark), alpha);
  g.fillRoundedRect(x - 17, y - 6, 34, 18, 3);
  for (let i = 0; i < 5; i++) {
    const fx = x - 12 + i * 6;
    const fh = (5 + 4 * Math.sin(t * 9 + i * 1.7)) * fire;
    g.fillStyle(col(SAVOR.fire), 0.9 * alpha);
    g.fillTriangle(fx - 3, y + 11, fx + 3, y + 11, fx, y + 11 - fh - 3);
    g.fillStyle(col(SAVOR.fireHot), 0.9 * alpha);
    g.fillTriangle(fx - 1.5, y + 11, fx + 1.5, y + 11, fx, y + 11 - fh * 0.6);
  }
  // The door: a window panel that swings down when open.
  if (open < 0.95) {
    const dh = 18 * (1 - open);
    g.fillStyle(col(SAVOR.ovenLit), alpha);
    g.fillRoundedRect(x - 18, y - 6 + (18 - dh), 36, dh, 3);
    g.fillStyle(col(SAVOR.fire), (0.35 + 0.3 * heat) * alpha);
    g.fillRoundedRect(x - 13, y - 3 + (18 - dh) * 1.0, 26, Math.max(0, dh - 6), 2);
    g.fillStyle(col(SAVOR.steel), alpha);
    g.fillRect(x - 8, y - 5 + (18 - dh), 16, 1.6);
  } else {
    g.fillStyle(col(SAVOR.ovenLit), alpha);
    g.fillRoundedRect(x - 18, y + 12, 36, 5, 2);
  }
  // Heat glow.
  g.fillStyle(col(SAVOR.fire), 0.12 * heat * alpha);
  g.fillCircle(x, y + 3, 34);
}

// ── Customers ────────────────────────────────────────────────────────────────

const CUSTOMER_TINTS = [0x7fc8ff, 0xffb35a, 0x9be37a, 0xc9a2ff, 0xff8fa8, 0xffe07a, 0x7ae0d0, 0xd9b38c];

export interface CustomerLook {
  seed: number;
  /** Where they look. */
  look: number;
  /** 0 calm … 1 furious (timer running out). */
  mood: number;
  /** Walking: feet swing. */
  walk: number;
  /** 0…1 bounce of delight (just fed). */
  happy: number;
  alpha: number;
  scale?: number;
}

/** A customer: a critter orb with ball feet and big eyes; the seed picks colour and a hat. */
export function drawCustomer(g: Phaser.GameObjects.Graphics, x: number, y: number, c: CustomerLook, col: ColorFn): void {
  const s = c.scale ?? 1;
  const base = col(CUSTOMER_TINTS[Math.floor(c.seed) % CUSTOMER_TINTS.length]);
  const hop = -Math.abs(Math.sin(c.walk * 9)) * 3 * s - c.happy * 6 * s;
  const r = 11 * s;
  const by = y + hop;
  g.fillStyle(0x000000, 0.22 * c.alpha);
  g.fillEllipse(x, y + r + 2 * s, r * 1.8, r * 0.5);
  const sw = Math.sin(c.walk * 9) * 3 * s;
  drawCritterBall(g, x - r * 0.5 + sw, y + r * 0.9, 3.6 * s, shadeDark(base, 0.15), c.alpha);
  drawCritterBall(g, x + r * 0.5 - sw, y + r * 0.9, 3.6 * s, shadeDark(base, 0.15), c.alpha);
  drawCritterOrb(g, x, by, r, base, c.alpha);
  // Hats by seed: none, a cap, a bow, a top hat.
  const hat = Math.floor(c.seed * 7) % 4;
  if (hat === 1) {
    g.fillStyle(col(0x3a6ad8), c.alpha);
    g.fillEllipse(x, by - r * 0.78, r * 1.4, r * 0.7);
    g.fillRect(x, by - r * 0.86, r * 0.95, r * 0.24);
  } else if (hat === 2) {
    g.fillStyle(col(0xff4f8a), c.alpha);
    g.fillTriangle(x + r * 0.25, by - r * 0.8, x + r * 0.85, by - r * 1.05, x + r * 0.85, by - r * 0.5);
    g.fillTriangle(x + r * 0.25, by - r * 0.8, x - r * 0.3, by - r * 1.05, x - r * 0.3, by - r * 0.5);
    g.fillCircle(x + r * 0.25, by - r * 0.8, r * 0.18);
  } else if (hat === 3) {
    g.fillStyle(col(0x2a2228), c.alpha);
    g.fillRect(x - r * 0.75, by - r * 0.92, r * 1.5, r * 0.18);
    g.fillRect(x - r * 0.45, by - r * 1.6, r * 0.9, r * 0.72);
  }
  drawCritterEyes(g, x, by, r, c.look, c.alpha, { brow: c.mood > 0.6 ? 1 : 0, squint: c.happy > 0.2 ? 0.6 : 0 });
  drawCritterGlint(g, x, by, r, c.alpha);
  // Mouth: a smile when happy, a flat line when cross.
  g.lineStyle(1.2 * s, col(SAVOR.ink), c.alpha);
  g.beginPath();
  if (c.mood > 0.6) {
    g.arc(x, by + r * 0.65, r * 0.28, Math.PI * 1.15, Math.PI * 1.85);
  } else {
    g.arc(x, by + r * 0.25, r * 0.28, 0.25, Math.PI - 0.25);
  }
  g.strokePath();
}

/** An order bubble under a customer: the foods they want and a patience bar. */
export function drawOrderBubble(
  g: Phaser.GameObjects.Graphics, x: number, y: number, order: Food[], strict: boolean[], timer: number, alpha: number, col: ColorFn,
): void {
  const w = 10 + order.length * 20;
  const h = 26;
  g.fillStyle(col(SAVOR.ink), 0.35 * alpha);
  g.fillRoundedRect(x - w / 2 + 1, y + 1, w, h, 7);
  g.fillStyle(col(SAVOR.bubble), 0.96 * alpha);
  g.fillRoundedRect(x - w / 2, y, w, h, 7);
  g.fillTriangle(x - 5, y + 1, x + 5, y + 1, x, y - 6);
  order.forEach((f, i) => {
    const fx = x - w / 2 + 15 + i * 20;
    drawFood(g, fx, y + 11, f, 0.82, alpha, col);
    if (!strict[i]) return;
    // "Has to be cooked": a little flame tag.
    g.fillStyle(col(SAVOR.fire), alpha);
    g.fillTriangle(fx + 5, y + 6, fx + 9, y + 6, fx + 7, y + 1);
  });
  // Patience bar.
  const bw = w - 10;
  const c = timer > 0.5 ? SAVOR.timerOk : timer > 0.25 ? SAVOR.timerMid : SAVOR.timerLow;
  g.fillStyle(col(SAVOR.ink), 0.5 * alpha);
  g.fillRoundedRect(x - bw / 2, y + h - 5, bw, 3.4, 1.7);
  g.fillStyle(col(c), alpha);
  g.fillRoundedRect(x - bw / 2, y + h - 5, Math.max(1, bw * Phaser.Math.Clamp(timer, 0, 1)), 3.4, 1.7);
}

/** A five-pointed star. */
export function drawStar(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, alpha: number, rot = 0): void {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
  }
  g.fillStyle(color, alpha);
  g.fillPoints(pts, true);
}

/** The restaurant's star sign: five stars, filled to `stars` (0…5, halves shown). */
export function drawStarSign(g: Phaser.GameObjects.Graphics, x: number, y: number, stars: number, alpha: number, col: ColorFn): void {
  g.fillStyle(col(SAVOR.handle), 0.92 * alpha);
  g.fillRoundedRect(x - 46, y - 9, 92, 18, 5);
  g.lineStyle(1.2, col(SAVOR.handleLit), alpha);
  g.strokeRoundedRect(x - 46, y - 9, 92, 18, 5);
  for (let i = 0; i < 5; i++) {
    const sx = x - 34 + i * 17;
    drawStar(g, sx, y, 6.5, col(SAVOR.starDim), alpha);
    const fill = Phaser.Math.Clamp(stars - i, 0, 1);
    if (fill >= 0.99) drawStar(g, sx, y, 6.5, col(SAVOR.star), alpha);
    else if (fill > 0.01) drawStar(g, sx, y, 6.5 * (0.4 + 0.6 * fill), col(SAVOR.star), alpha);
  }
}

// ── One-shot effects ─────────────────────────────────────────────────────────

export class SavorFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: ColorFn) { super(scene, tint); }

  /** Season: a cone of salt, pepper and herb flecks thrown off the hand. */
  seasonCone(x: number, y: number, ang: number, range: number, half: number): void {
    const col = this.tint;
    const flecks = Array.from({ length: 46 }, () => ({
      a: ang + (Math.random() * 2 - 1) * half,
      d: 0.35 + Math.random() * 0.65,
      c: [SAVOR.pepper, SAVOR.salt, SAVOR.herb, SAVOR.fire][Math.floor(Math.random() * 4)],
      r: 1 + Math.random() * 1.6,
    }));
    this.anim(7, 420, (g, t) => {
      const e = easeOut(t);
      g.fillStyle(col(SAVOR.salt), 0.14 * (1 - t));
      g.slice(x, y, range * e, ang - half, ang + half, false);
      g.fillPath();
      for (const f of flecks) {
        const d = range * f.d * e;
        g.fillStyle(col(f.c), (1 - t) * 0.95);
        g.fillCircle(x + Math.cos(f.a) * d, y + Math.sin(f.a) * d, f.r);
      }
    });
  }

  /** A paste lump turning into food: a poof of flecks and a sparkle. */
  transmute(x: number, y: number, color: number): void {
    const col = this.tint;
    this.flashIn(x, y, 14, SAVOR.white, color, 8);
    this.anim(8, 460, (g, t) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.4;
        const d = 6 + 20 * easeOut(t);
        g.fillStyle(col(i % 2 ? color : SAVOR.salt), 1 - t);
        g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 2 * (1 - t) + 0.6);
      }
    });
  }

  /** The oven slamming down: dust ring, cracks, a bang of heat. */
  ovenSlam(x: number, y: number, r: number): void {
    const col = this.tint;
    this.flashIn(x, y, r * 0.5, SAVOR.fireHot, SAVOR.fire, 6);
    this.anim(3.4, 520, (g, t) => {
      g.lineStyle(3 * (1 - t), col(SAVOR.ovenDark), 0.7 * (1 - t));
      g.strokeEllipse(x, y + 12, r * 2 * easeOut(t), r * 0.9 * easeOut(t));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.3;
        g.lineStyle(2, col(SAVOR.ovenDark), 0.6 * (1 - t));
        g.lineBetween(x + Math.cos(a) * 18, y + 12 + Math.sin(a) * 7, x + Math.cos(a) * (24 + r * 0.5 * t), y + 12 + Math.sin(a) * (9 + r * 0.2 * t));
      }
    });
    this.anim(6.5, 640, (g, t) => {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        const d = 14 + r * easeOut(t);
        g.fillStyle(col(SAVOR.steam), 0.45 * (1 - t));
        g.fillCircle(x + Math.cos(a) * d, y + 10 + Math.sin(a) * d * 0.4, 5 + 6 * t);
      }
    });
  }

  /** Something hot spat out of the oven: a puff of smoke and embers. */
  spit(x: number, y: number, ang: number): void {
    const col = this.tint;
    this.anim(6.5, 520, (g, t) => {
      for (let i = 0; i < 9; i++) {
        const a = ang + (i - 4) * 0.16;
        const d = 10 + 60 * easeOut(t) * (0.6 + (i % 3) * 0.2);
        g.fillStyle(col(i % 2 ? SAVOR.fire : SAVOR.fireHot), 1 - t);
        g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 2.2 * (1 - t) + 0.5);
        g.fillStyle(col(SAVOR.steam), 0.3 * (1 - t));
        g.fillCircle(x + Math.cos(a) * d * 0.7, y + Math.sin(a) * d * 0.7, 4 + 5 * t);
      }
    });
  }

  /** A meal landing: sauce splat and crumbs. */
  splat(x: number, y: number, color: number): void {
    const col = this.tint;
    this.anim(4, 700, (g, t) => {
      g.fillStyle(col(color), 0.6 * (1 - t));
      g.fillEllipse(x, y, 26 + 10 * t, 12 + 4 * t);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        const d = 8 + 18 * easeOut(t);
        g.fillStyle(col(color), 1 - t);
        g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, 2.2);
      }
    });
  }

  /** A served customer: hearts and a gold star popping up. */
  served(x: number, y: number, good: boolean): void {
    const col = this.tint;
    this.anim(9, 800, (g, t) => {
      const yy = y - 26 * easeOut(t);
      if (good) drawStar(g, x, yy - 8, 7 * (1 - t * 0.3), col(SAVOR.star), 1 - t, t * 3);
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI / 2 + (i - 1.5) * 0.6;
        const d = 10 + 18 * easeOut(t);
        g.fillStyle(col(good ? SAVOR.rawMeatLit : SAVOR.paste), 1 - t);
        g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 2.4);
      }
    });
  }

  /** A customer who gave up: an angry puff. */
  stormOff(x: number, y: number): void {
    const col = this.tint;
    this.anim(9, 600, (g, t) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        g.fillStyle(col(SAVOR.paste), 0.6 * (1 - t));
        g.fillCircle(x + Math.cos(a) * 14 * easeOut(t), y + Math.sin(a) * 10 * easeOut(t), 5 + 4 * t);
      }
      g.lineStyle(2, col(SAVOR.timerLow), 1 - t);
      g.lineBetween(x - 5, y - 20 - 6 * t, x + 5, y - 14 - 6 * t);
      g.lineBetween(x + 5, y - 20 - 6 * t, x - 5, y - 14 - 6 * t);
    });
  }

  /** A cleaver striking a wall: sparks. */
  clang(x: number, y: number, ang: number): void {
    const col = this.tint;
    this.anim(7, 260, (g, t) => {
      for (let i = 0; i < 6; i++) {
        const a = ang + Math.PI + (i - 2.5) * 0.4;
        const d = 4 + 16 * easeOut(t);
        g.lineStyle(1.4, col(i % 2 ? SAVOR.fireHot : SAVOR.steelLit), 1 - t);
        g.lineBetween(x + Math.cos(a) * d * 0.5, y + Math.sin(a) * d * 0.5, x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
    });
  }

  /** Feeding yourself (Lunch Rush): food dissolving into sparkles of each buff colour. */
  gulp(x: number, y: number, colors: number[]): void {
    const col = this.tint;
    this.anim(8, 700, (g, t) => {
      colors.forEach((c, i) => {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU + i;
          const d = 30 * (1 - easeOut(t));
          g.fillStyle(col(c), 1 - t * 0.7);
          g.fillCircle(x + Math.cos(a) * d, y - 30 * (1 - t) + Math.sin(a) * d * 0.5, 2.2);
        }
      });
    });
  }
}

/** The colour that stands for a food in effects. */
export function foodColor(f: Food): number {
  if (f.kind === 'wheat') return f.cooked ? SAVOR.bread : SAVOR.wheat;
  if (f.kind === 'meat') return f.cooked ? SAVOR.meat : SAVOR.rawMeat;
  return f.cooked ? SAVOR.vegCooked : SAVOR.carrot;
}

// ── The cook ─────────────────────────────────────────────────────────────────

export class SavorAvatar extends BaseAvatar {
  /** The food balanced on the plate, bottom first. */
  private stack: Food[] = [];
  /** Cleavers still in hand (0–3): the held one is drawn while any are left. */
  private knives = 3;
  private jiggle = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, SAVOR_AVATAR);
  }

  /** Set under a focus: food keeps its own colours, since they say what it is. */
  foodTint: ColorFn | null = null;

  setStack(stack: Food[]): void {
    if (stack.length !== this.stack.length) this.jiggle = 1;
    this.stack = stack.slice();
  }
  setKnives(n: number): void { this.knives = n; }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.jiggle = Math.max(0, this.jiggle - delta / 420);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    // No mastery yet; the tell is ready — gold glints on the hands.
    this.forEachHandLayer(3, (arc) => arc.setFillStyle(this.tint(on ? SAVOR.gold : SAVOR.white), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const col = this.tint;
    g.fillStyle(0x000000, 0.2 * a);
    g.fillEllipse(x, y + 20, 40, 10);
    g.fillStyle(col(SAVOR.body), 0.12 * a);
    g.fillCircle(x, y, 30);
    if (this.mastered) {
      g.lineStyle(1.6, col(SAVOR.gold), 0.6 * a);
      g.strokeEllipse(x, y + 19, 50, 13);
    }
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const t = this.t;

    // ── The neckerchief: a red scarf knotted at the chin, its tail flicking. ──
    g.fillStyle(col(SAVOR.scarfDark), alpha);
    g.fillEllipse(x, y + 16, 26, 7);
    g.fillStyle(col(SAVOR.scarf), alpha);
    g.fillEllipse(x, y + 15.2, 24, 5.4);
    g.fillStyle(col(SAVOR.scarf), alpha);
    const flick = Math.sin(t * 5) * 1.5;
    g.fillTriangle(x + 4, y + 16, x + 11 + flick, y + 24, x + 6, y + 23);
    g.fillStyle(col(SAVOR.scarfDark), alpha);
    g.fillCircle(x + 4, y + 16, 2.6);
    // A few white polka dots on the scarf.
    g.fillStyle(col(SAVOR.white), 0.85 * alpha);
    for (const dx of [-8, -3, 8]) g.fillCircle(x + dx, y + 15.4, 0.9);

    // ── The toque: a band, then a puffed crown. ──
    const ty = y - 17;
    g.fillStyle(col(SAVOR.toqueShade), alpha);
    g.fillRoundedRect(x - 12, ty - 4, 24, 7, 2);
    g.fillStyle(col(SAVOR.toque), alpha);
    g.fillRoundedRect(x - 11.5, ty - 4, 23, 5.5, 2);
    if (this.mastered) {
      g.fillStyle(col(SAVOR.gold), alpha);
      g.fillRect(x - 11.5, ty - 1.4, 23, 1.6);
    }
    for (const [dx, dy, r] of [[-8, -9, 6.5], [8, -9, 6.5], [0, -12, 7.5]] as const) {
      g.fillStyle(col(SAVOR.toqueShade), alpha);
      g.fillCircle(x + dx, ty + dy + 0.8, r);
    }
    for (const [dx, dy, r] of [[-8, -9, 5.6], [8, -9, 5.6], [0, -12, 6.6]] as const) {
      g.fillStyle(col(SAVOR.toque), alpha);
      g.fillCircle(x + dx, ty + dy, r);
    }
    g.lineStyle(0.8, col(SAVOR.toqueShade), 0.8 * alpha);
    g.lineBetween(x - 3.5, ty - 4, x - 4, ty - 12);
    g.lineBetween(x + 3.5, ty - 4, x + 4, ty - 12);

    // ── The plate on top, and whatever is on it. ──
    const sway = Math.sin(t * 2.4) * 1.2 + Math.sin(t * 14) * 1.6 * this.jiggle;
    const py = ty - 19;
    g.fillStyle(col(SAVOR.plateRim), alpha);
    g.fillEllipse(x + sway * 0.5, py + 1.2, 32, 8);
    g.fillStyle(col(SAVOR.plate), alpha);
    g.fillEllipse(x + sway * 0.5, py, 30, 6.4);
    g.lineStyle(0.9, col(this.mastered ? SAVOR.gold : SAVOR.plateRim), alpha);
    g.strokeEllipse(x + sway * 0.5, py, 21, 3.8);
    this.stack.forEach((f, i) => {
      drawFood(g, x + sway * (0.6 + i * 0.25), py - 5 - i * 8.5, f, 0.72, alpha, this.foodTint ?? col);
    });

    // ── The cleaver in the right hand (when there is one to hold). ──
    if (this.knives > 0) {
      const h = this.handPos(1);
      const ang = this.facing - 0.9 + Math.sin(t * 2) * 0.08;
      drawCleaver(g, h.x - Math.cos(ang) * 3, h.y - Math.sin(ang) * 3, ang, 0.62, alpha, col);
    }

    // ── Mastered: gold stars circling the plate. ──
    if (this.mastered) {
      for (let i = 0; i < 3; i++) {
        const a = t * 1.6 + (i * TAU) / 3;
        drawStar(g, x + Math.cos(a) * 22, py - 6 + Math.sin(a) * 6, 3.2, col(SAVOR.gold), alpha, t);
      }
    }

  }
}
