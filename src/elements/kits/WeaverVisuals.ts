import Phaser from 'phaser';
import { AvatarSpec, ArmHold, ArmPose, BaseAvatar, ColorFn, FxBase, TAU, easeOut } from './ElementVisuals';
import { CardModId, MOD_BY_ID, TAROT_BY_ID, TarotId } from './FateCards';
import { FATE } from './FateVisuals';

/**
 * Everything Fate draws outside the poker table: clover leaves, the luck and karma bars, the red
 * cutting cards, and the whole Fateweaver — the hooded scribe, eleven illustrated tarot cards and
 * the things those cards put on the field.
 */

type G = Phaser.GameObjects.Graphics;
interface Pt { x: number; y: number }

export const WEAVE = {
  robe: 0x2b1740, robeDark: 0x170b25, robeLit: 0x4a2a6b, trim: 0xe0b04a, glint: 0xffe9b0,
  ink: 0x0c0714, eye: 0xffd76a, karma: 0xe0162b, karmaHot: 0xff6a5a, karmaDark: 0x4a0610,
  dark: 0x1a0d26, plague: 0x8fe05a, plagueDark: 0x2f5a1c, vellum: 0xf0dfb8, bone: 0xf4efe0,
} as const;

const poly = (g: G, pts: Pt[], stroke = false): void => {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  if (stroke) g.strokePath(); else g.fillPath();
};

/** Points given along (`x`) and across (`y`) a heading, in world space. */
const along = (x: number, y: number, ang: number, pts: [number, number][]): Pt[] => {
  const c = Math.cos(ang), s = Math.sin(ang);
  return pts.map(([a, b]) => ({ x: x + a * c - b * s, y: y + a * s + b * c }));
};

const mix = (a: number, b: number, t: number): number => {
  const ch = (sh: number) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

// ── Clover ────────────────────────────────────────────────────────────────────

export type CloverKind = 'good' | 'bad' | 'jackpot';
export const CLOVER_COLORS: Record<CloverKind, { leaf: number; dark: number; lit: number }> = {
  good: { leaf: 0x4fd35a, dark: 0x1d6b2c, lit: 0xc4ffb0 },
  bad: { leaf: 0xe03a3f, dark: 0x6e0f18, lit: 0xffb0a0 },
  jackpot: { leaf: 0xffcc33, dark: 0x9a6410, lit: 0xfffbd0 },
};

/** One heart-shaped leaflet with a midrib, its point at (x, y) and opening along `ang`. */
export function drawCloverLeaf(g: G, tint: ColorFn, x: number, y: number, ang: number, size: number, kind: CloverKind, alpha = 1): void {
  const c = CLOVER_COLORS[kind];
  const lobe = (col: number, k: number, off: number, a: number) => {
    g.fillStyle(tint(col), a);
    const s = size * k;
    const l = along(x, y, ang, [[size * 0.62 + off, -s * 0.34], [size * 0.62 + off, s * 0.34]]);
    for (const p of l) g.fillCircle(p.x, p.y, s * 0.37);
    poly(g, along(x, y, ang, [[size * (1 - k) * 0.5, 0], [size * 0.5, -s * 0.66], [size * 0.82, -s * 0.1], [size * 0.82, s * 0.1], [size * 0.5, s * 0.66]]));
  };
  lobe(c.dark, 1.14, 0, alpha);
  lobe(c.leaf, 0.98, 0, alpha);
  lobe(mix(c.leaf, c.lit, 0.45), 0.58, size * 0.05, alpha * 0.8);
  const rib = along(x, y, ang, [[size * 0.08, 0], [size * 0.8, 0], [size * 0.4, 0], [size * 0.62, -size * 0.32], [size * 0.62, size * 0.32]]);
  g.lineStyle(Math.max(1, size * 0.07), tint(c.dark), alpha * 0.75);
  g.lineBetween(rib[0].x, rib[0].y, rib[1].x, rib[1].y);
  g.lineBetween(rib[2].x, rib[2].y, rib[3].x, rib[3].y);
  g.lineBetween(rib[2].x, rib[2].y, rib[4].x, rib[4].y);
  if (kind === 'jackpot') {
    const p = along(x, y, ang, [[size * 0.74, -size * 0.26]])[0];
    g.fillStyle(tint(0xffffff), alpha);
    g.fillCircle(p.x, p.y, size * 0.12);
  }
}

/** A whole four-leaf clover, for a mark or an icon. */
export function drawClover(g: G, tint: ColorFn, x: number, y: number, size: number, spin: number, kind: CloverKind, alpha = 1): void {
  g.lineStyle(Math.max(1, size * 0.16), tint(CLOVER_COLORS[kind].dark), alpha);
  g.lineBetween(x, y, x + Math.sin(spin) * size * 0.3 + size * 0.25, y + size * 1.15);
  for (let i = 0; i < 4; i++) drawCloverLeaf(g, tint, x, y, spin + Math.PI / 4 + (i / 4) * TAU, size, kind, alpha);
}

// ── Red cutting cards ─────────────────────────────────────────────────────────

/** A card gone red and razor-edged, spinning flat as it flies. `heat` 0–1: how far it has turned. */
export function drawCutter(g: G, tint: ColorFn, x: number, y: number, ang: number, spin: number, heat = 1, scale = 1, alpha = 1): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  if (heat >= 1) {
    for (let k = 1; k <= 4; k++) {
      g.fillStyle(tint(0xff2a3a), alpha * (0.26 - k * 0.05));
      g.fillTriangle(x - c * k * 9 - s * 5, y - s * k * 9 + c * 5, x - c * k * 9 + s * 5, y - s * k * 9 - c * 5, x + c * 4, y + s * 4);
    }
  }
  const w = 8 * scale, h = 11 * scale;
  const body = along(x, y, spin, [[-w, -h], [w, -h], [w, h], [-w, h]]);
  g.fillStyle(tint(0x240409), alpha);
  poly(g, along(x + 1.5, y + 2.5, spin, [[-w, -h], [w, -h], [w, h], [-w, h]]));
  g.fillStyle(tint(mix(FATE.back, 0xd01528, heat)), alpha);
  poly(g, body);
  g.lineStyle(1.8, tint(mix(FATE.backLine, 0xffc2b0, heat)), alpha);
  poly(g, body, true);
  g.lineStyle(1.2, tint(mix(FATE.backLine, 0x5a0610, heat)), alpha);
  poly(g, along(x, y, spin, [[0, -h * 0.6], [w * 0.55, 0], [0, h * 0.6], [-w * 0.55, 0]]), true);
}

// ── The bars ──────────────────────────────────────────────────────────────────

export interface FateBarOpts {
  x: number; y: number; w: number; h: number;
  /** 0–1 in the bar, and (luck) 0–1 already poured out for the next attack. */
  value: number; staked: number;
  karma: boolean; t: number;
}

/** The bar over the hand: molten gold for luck, a thorned red one for karma. */
export function drawFateBar(g: G, tint: ColorFn, o: FateBarOpts): void {
  const { x, y, w, h, t } = o;
  const l = x - w / 2, top = y - h / 2;
  const rim = o.karma ? WEAVE.karma : FATE.gold;
  g.fillStyle(0x000000, 0.45);
  g.fillRoundedRect(l - 4, top - 1, w + 8, h + 6, h / 2 + 3);
  g.fillStyle(tint(o.karma ? 0x1c060c : 0x2a1a04), 1);
  g.fillRoundedRect(l - 3, top - 3, w + 6, h + 6, h / 2 + 3);
  g.lineStyle(1.6, tint(rim), 0.95);
  g.strokeRoundedRect(l - 3, top - 3, w + 6, h + 6, h / 2 + 3);

  const fill = Math.max(0, Math.min(1, o.value)) * w;
  if (fill > 2) {
    g.fillStyle(tint(o.karma ? 0x9a0c1c : 0xd9921a), 1);
    g.fillRoundedRect(l, top, fill, h, Math.min(h / 2, fill / 2));
    g.fillStyle(tint(o.karma ? WEAVE.karma : 0xffcc33), 1);
    g.fillRoundedRect(l, top, fill, h * 0.66, Math.min(h / 3, fill / 2));
    // Light sliding along it.
    for (let i = 0; i < 3; i++) {
      const p = ((t * 0.22 + i / 3) % 1) * w;
      if (p > fill - 12) continue;
      g.fillStyle(tint(o.karma ? WEAVE.karmaHot : FATE.glint), 0.45);
      g.fillTriangle(l + p, top + 1, l + p + 9, top + 1, l + p + 3, top + h - 1);
    }
    g.fillStyle(tint(0xffffff), 0.35);
    g.fillRect(l + 3, top + 1.5, Math.max(0, fill - 6), 1.4);
  }
  if (o.staked > 0) {
    // What has been poured out, burning white from the left.
    const s = o.staked * w;
    g.fillStyle(tint(0xffffff), 0.75 + 0.25 * Math.sin(t * 14));
    g.fillRoundedRect(l, top + h - 3.4, s, 3.4, 1.6);
    for (let i = 0; i < 5; i++) {
      const p = (t * 1.3 + i * 0.21) % 1;
      g.fillStyle(tint(FATE.glint), 1 - p);
      g.fillCircle(l + s * ((i * 0.37 + 0.13) % 1), top - p * 12, 1.8 * (1 - p) + 0.4);
    }
  }
  // Where the good things start: luck's 60% and full, karma's lightning.
  for (const m of o.karma ? [0.7] : [0.6]) {
    g.lineStyle(1.4, tint(o.karma ? 0xffd0c0 : 0x5a3806), 0.9);
    g.lineBetween(l + w * m, top - 2, l + w * m, top + h + 2);
  }
  if (o.karma) {
    // Thorns along the rim, and a slit eye at each end.
    g.fillStyle(tint(WEAVE.karma), 0.9);
    for (let i = 0; i < 12; i++) {
      const px = l + 10 + (i / 11) * (w - 20);
      g.fillTriangle(px - 3, top - 3, px + 3, top - 3, px + (i % 2 ? 1.5 : -1.5), top - 7.5);
    }
    for (const s of [-1, 1]) {
      const ex = x + s * (w / 2 + 14);
      g.fillStyle(tint(WEAVE.karmaDark), 1);
      g.fillEllipse(ex, y, 19, 13);
      g.fillStyle(tint(o.value > 0.7 ? WEAVE.karmaHot : WEAVE.karma), 1);
      g.fillEllipse(ex, y, 14, 9);
      g.fillStyle(tint(WEAVE.ink), 1);
      g.fillEllipse(ex, y, 3.2, 9);
    }
  } else {
    drawClover(g, tint, l - 14, y - 1, 7.5, Math.sin(t * 1.4) * 0.15, 'jackpot');
    drawClover(g, tint, l + w + 14, y - 1, 7.5, -Math.sin(t * 1.4) * 0.15, 'jackpot');
  }
}

/** The hold-to-pour button under the luck bar. */
export function drawLuckButton(g: G, tint: ColorFn, x: number, y: number, w: number, h: number, hover: boolean, pouring: boolean, staked: number, usable: boolean): void {
  const dy = pouring ? 1.5 : 0;
  g.fillStyle(0x000000, 0.45);
  g.fillRoundedRect(x - w / 2, y - h / 2 + 3, w, h, h / 2);
  g.fillStyle(tint(!usable ? 0x4a4234 : pouring ? 0xffe28a : hover ? 0xffcf52 : 0xc98d1e), 1);
  g.fillRoundedRect(x - w / 2, y - h / 2 + dy, w, h, h / 2);
  if (staked > 0) {
    g.fillStyle(tint(0xffffff), 0.5);
    g.fillRoundedRect(x - w / 2, y - h / 2 + dy, Math.max(h, w * staked), h, h / 2);
  }
  g.lineStyle(1.5, tint(FATE.glint), usable ? 0.9 : 0.35);
  g.strokeRoundedRect(x - w / 2, y - h / 2 + dy, w, h, h / 2);
}

/** Modifier gems down a card's right edge, plus a coloured rim. Coordinates are card-local. */
export function drawModBadges(g: G, mods: readonly CardModId[], w: number, h: number, t = 0): void {
  if (!mods.length) return;
  mods.forEach((m, i) => {
    const col = MOD_BY_ID.get(m)!.color;
    g.lineStyle(2, col, 0.95);
    g.strokeRoundedRect(-w / 2 - 1.5 - i * 2.2, -h / 2 - 1.5 - i * 2.2, w + 3 + i * 4.4, h + 3 + i * 4.4, 6);
  });
  mods.forEach((m, i) => {
    const col = MOD_BY_ID.get(m)!.color;
    const x = w / 2 - 1, y = -h / 2 + 27 + i * 13;
    g.fillStyle(0x0c0c14, 1);
    g.fillCircle(x, y, 7.2);
    g.fillStyle(col, 1);
    g.fillCircle(x, y, 6);
    modGlyph(g, m, x, y, 3.4, t);
  });
}

/** A modifier's sign, in dark ink: two dots, an hourglass, a blade, a card, a slash, a cross. */
export function modGlyph(g: G, m: CardModId, x: number, y: number, s: number, _t = 0): void {
  const ink = 0x14101c;
  g.fillStyle(ink, 1);
  g.lineStyle(Math.max(1.2, s * 0.42), ink, 1);
  switch (m) {
    case 'twin': g.fillCircle(x - s * 0.55, y, s * 0.42); g.fillCircle(x + s * 0.55, y, s * 0.42); break;
    case 'lasting':
      g.fillTriangle(x - s * 0.8, y - s, x + s * 0.8, y - s, x, y);
      g.fillTriangle(x - s * 0.8, y + s, x + s * 0.8, y + s, x, y);
      break;
    case 'sharp': g.fillTriangle(x, y - s * 1.2, x - s * 0.6, y + s * 0.8, x + s * 0.6, y + s * 0.8); break;
    case 'drawing': g.fillRect(x - s * 0.62, y - s * 0.95, s * 1.24, s * 1.9); break;
    case 'slicing':
      g.lineBetween(x - s, y + s * 0.8, x + s * 0.5, y - s);
      g.lineBetween(x - s * 0.2, y + s, x + s, y - s * 0.4);
      break;
    case 'blessed':
      g.lineBetween(x, y - s, x, y + s);
      g.lineBetween(x - s * 0.7, y - s * 0.25, x + s * 0.7, y - s * 0.25);
      break;
  }
}

// ── Tarot cards ───────────────────────────────────────────────────────────────

export interface TarotPaint { w: number; h: number; selected?: boolean; mods?: readonly CardModId[]; plague?: boolean; back?: boolean; dim?: boolean }

/** A tarot card centred on (0, 0): gilt frame, arched window, its own picture, no text. */
export function drawTarotCard(g: G, id: TarotId, o: TarotPaint): void {
  const u = o.w / 46;
  const hw = o.w / 2, hh = o.h / 2;
  const def = TAROT_BY_ID.get(id)!;
  if (o.selected) {
    g.fillStyle(def.color, 0.3);
    g.fillRoundedRect(-hw - 5 * u, -hh - 5 * u, o.w + 10 * u, o.h + 10 * u, 8 * u);
  }
  g.fillStyle(0x000000, 0.45);
  g.fillRoundedRect(-hw + 2 * u, -hh + 3 * u, o.w, o.h, 5 * u);
  g.fillStyle(WEAVE.robeDark, 1);
  g.fillRoundedRect(-hw, -hh, o.w, o.h, 5 * u);
  g.lineStyle(1.6 * u, o.selected ? WEAVE.glint : WEAVE.trim, 1);
  g.strokeRoundedRect(-hw, -hh, o.w, o.h, 5 * u);

  if (o.back) {
    g.lineStyle(1 * u, WEAVE.trim, 0.7);
    g.strokeRoundedRect(-hw + 4 * u, -hh + 4 * u, o.w - 8 * u, o.h - 8 * u, 3 * u);
    g.fillStyle(WEAVE.robeLit, 1);
    poly(g, [{ x: 0, y: -hh * 0.6 }, { x: hw * 0.6, y: 0 }, { x: 0, y: hh * 0.6 }, { x: -hw * 0.6, y: 0 }]);
    g.fillStyle(WEAVE.eye, 1);
    g.fillEllipse(0, 0, 17 * u, 10 * u);
    g.fillStyle(WEAVE.ink, 1);
    g.fillCircle(0, 0, 3.6 * u);
    return;
  }

  // The window: an arch of sky, stars or rays, and a ground line.
  const l = -hw + 4 * u, wTop = -hh + 5 * u, ww = o.w - 8 * u, wh = o.h - 17 * u;
  g.fillStyle(def.sky, 1);
  g.fillRoundedRect(l, wTop, ww, wh, { tl: 15 * u, tr: 15 * u, bl: 2 * u, br: 2 * u });
  g.fillStyle(mix(def.sky, def.color, 0.28), 1);
  g.fillCircle(0, -3 * u, 14.5 * u);
  g.fillStyle(mix(def.sky, 0x000000, 0.45), 1);
  g.fillRoundedRect(l, wTop + wh - 9 * u, ww, 9 * u, { tl: 0, tr: 0, bl: 2 * u, br: 2 * u });
  // The plate under it that says which one: a bar of its colour between two studs.
  g.fillStyle(def.color, 1);
  g.fillRoundedRect(-hw + 8 * u, hh - 8.6 * u, o.w - 16 * u, 4 * u, 2 * u);
  g.fillStyle(WEAVE.trim, 1);
  g.fillCircle(-hw + 5 * u, hh - 6.6 * u, 1.6 * u);
  g.fillCircle(hw - 5 * u, hh - 6.6 * u, 1.6 * u);

  paintTarot(g, id, u, def.color);

  g.lineStyle(1.2 * u, WEAVE.trim, 0.9);
  g.strokeRoundedRect(l, wTop, ww, wh, { tl: 15 * u, tr: 15 * u, bl: 2 * u, br: 2 * u });
  if (o.plague) {
    g.fillStyle(WEAVE.plague, 0.3);
    g.fillRoundedRect(-hw, -hh, o.w, o.h, 5 * u);
    g.fillStyle(WEAVE.plague, 0.95);
    for (const [px, len] of [[-13, 9], [-5, 5], [4, 11], [12, 6]] as const) {
      g.fillRoundedRect((px - 1.6) * u, -hh, 3.2 * u, len * u, 1.6 * u);
    }
  }
  drawModBadges(g, o.mods ?? [], o.w, o.h);
  if (o.dim) {
    g.fillStyle(0x08040c, 0.72);
    g.fillRoundedRect(-hw, -hh, o.w, o.h, 5 * u);
  }
}

/** The picture on each card, drawn in a box about 30 wide and 38 tall centred on (0, -4). */
function paintTarot(g: G, id: TarotId, u: number, col: number): void {
  const c = (x: number, y: number, r: number, color: number, a = 1) => { g.fillStyle(color, a); g.fillCircle(x * u, y * u, r * u); };
  const p = (color: number, pts: [number, number][], a = 1) => { g.fillStyle(color, a); poly(g, pts.map(([x, y]) => ({ x: x * u, y: y * u }))); };
  const ln = (color: number, w: number, pts: [number, number][]) => {
    g.lineStyle(w * u, color, 1);
    for (let i = 1; i < pts.length; i++) g.lineBetween(pts[i - 1][0] * u, pts[i - 1][1] * u, pts[i][0] * u, pts[i][1] * u);
  };
  const face = (x: number, y: number, r: number, skin: number, eye: number = WEAVE.ink) => {
    c(x, y, r, skin);
    c(x - r * 0.36, y, r * 0.17, eye);
    c(x + r * 0.36, y, r * 0.17, eye);
  };
  switch (id) {
    case 'fool': {
      const balls: [number, number, number][] = [[-10, -15, 0xff5a5a], [0, -20, 0x5fd0ff], [10, -15, 0x8fe07a]];
      for (const [x, y, k] of balls) { c(x, y, 3.4, 0x141020); c(x, y, 2.8, k); c(x - 0.8, y - 1, 0.8, 0xffffff); }
      p(0xd9364a, [[-1, -5], [-13, -7], [-11, 0], [-6, 4], [0, 2]]);
      p(0x3f7ae0, [[1, -5], [13, -7], [11, 0], [6, 4], [0, 2]]);
      p(col, [[-5, -1], [0, -10], [5, -1]]);
      c(-13, -6, 1.8, col); c(13, -6, 1.8, col); c(0, -10, 1.8, col);
      face(0, 5, 6.2, WEAVE.bone);
      ln(0xb0203a, 1.1, [[-2.6, 7.6], [0, 9], [2.6, 7.6]]);
      break;
    }
    case 'king':
      for (const [x, top] of [[-9, -10], [9, -10], [0, -14]] as const) {
        p(0xdfe8f2, [[x, top], [x + 2.2, top + 4], [x + 2.2, 11], [x - 2.2, 11], [x - 2.2, top + 4]]);
        p(0x8b9ab0, [[x, top], [x + 2.2, top + 4], [x + 2.2, 11], [x, 11]]);
        ln(col, 2.2, [[x - 5, 11], [x + 5, 11]]);
        ln(0x7a4a1a, 2.2, [[x, 11], [x, 15]]);
      }
      p(col, [[-11, 4], [-13, -7], [-6, -2], [0, -10], [6, -2], [13, -7], [11, 4]]);
      p(0xb8761a, [[-11, 1.5], [11, 1.5], [11, 5], [-11, 5]]);
      c(0, 3, 1.8, 0xe0283c); c(-6.5, 3, 1.3, 0x5fd0ff); c(6.5, 3, 1.3, 0x5fd0ff);
      break;
    case 'angel':
      for (const s of [-1, 1]) {
        p(0xffffff, [[s * 3, 0], [s * 16, -13], [s * 15, -3], [s * 12, 3], [s * 9, 8], [s * 3, 9]]);
        p(0xbcd8f0, [[s * 3, 3], [s * 13, -4], [s * 11, 3], [s * 8, 8], [s * 3, 9]]);
        ln(0x8fb4d8, 0.9, [[s * 5, 2], [s * 14, -6]]);
      }
      p(0xfff2b8, [[-5, 3], [5, 3], [8, 14], [-8, 14]]);
      face(0, -2, 5.6, WEAVE.bone);
      g.lineStyle(1.8 * u, col, 1);
      g.strokeEllipse(0, -11 * u, 13 * u, 5 * u);
      break;
    case 'martyr':
      c(-5, -6, 6.4, 0xd8283c); c(5, -6, 6.4, 0xd8283c);
      p(0xd8283c, [[-11, -4], [11, -4], [0, 11]]);
      c(-6, -8, 2, 0xff9aa0);
      for (const [x0, y0, x1, y1] of [[-15, -17, 4, 2], [15, -15, -4, 1], [14, 5, -2, -3]] as const) {
        ln(0xe8d8b0, 1.5, [[x0, y0], [x1, y1]]);
        c(x0, y0, 2, col);
      }
      for (const [x, y] of [[0, 14], [-4, 11], [5, 10]] as const) { c(x, y, 1.7, 0xff5a6a); p(0xff5a6a, [[x - 1.4, y - 0.6], [x + 1.4, y - 0.6], [x, y - 4]]); }
      break;
    case 'stick':
      g.lineStyle(2.2 * u, col, 0.55);
      g.beginPath(); g.arc(0, -3 * u, 13 * u, -2.6, 1.3); g.strokePath();
      g.lineStyle(1.2 * u, 0xe8ffd8, 0.7);
      g.beginPath(); g.arc(0, -3 * u, 10 * u, -2.2, 0.9); g.strokePath();
      ln(0x4a2c12, 5, [[-10, 13], [-3, 3], [1, -4], [9, -16]]);
      ln(0xa8713a, 3, [[-10, 13], [-3, 3], [1, -4], [9, -16]]);
      c(9.5, -16, 3, 0xa8713a); c(-3, 3, 2.4, 0x8a5828);
      p(col, [[2, -5], [9, -7], [7, -1]]);
      p(0x5fb04a, [[-4, 3], [-11, 1], [-8, 7]]);
      break;
    case 'flame':
      p(0xe0381a, [[0, -21], [6, -11], [13, -8], [12, 6], [6, 14], [-6, 14], [-12, 6], [-11, -4], [-6, -9]]);
      p(col, [[1, -13], [5, -5], [9, -2], [8, 7], [4, 13], [-4, 13], [-8, 7], [-7, 0], [-3, -4]]);
      p(0xffe26a, [[0, -4], [4, 3], [4, 9], [0, 13], [-4, 9], [-4, 3]]);
      c(-3, 4, 1.3, WEAVE.ink); c(3, 4, 1.3, WEAVE.ink);
      break;
    case 'demon':
      ln(0x2a0a10, 4, [[11, 14], [11, -12]]); ln(0xc8a050, 2.2, [[11, 14], [11, -12]]);
      ln(0xe8e0d0, 2, [[6, -18], [6, -11], [16, -11], [16, -18]]); ln(0xe8e0d0, 2, [[11, -12], [11, -20]]);
      p(0xf0e6cc, [[-11, -5], [-15, -17], [-5, -9]]); p(0xf0e6cc, [[3, -5], [7, -17], [-3, -9]]);
      c(-4, 1, 9, 0x5a0a18); c(-4, 0.5, 8, col);
      p(0xffe26a, [[-9, -2], [-5, 0], [-9, 1.5]]); p(0xffe26a, [[1, -2], [-3, 0], [1, 1.5]]);
      p(0xffffff, [[-7, 4], [-5, 4], [-6, 7]]); p(0xffffff, [[-3, 4], [-1, 4], [-2, 7]]);
      break;
    case 'queen':
      c(0, 4, 10, 0x5a1a4a); c(0, 4, 8.8, col); c(0, 4, 6, 0xffc4ea); c(-3, 0.5, 2, 0xffffff);
      p(0xffffff, [[0, -1], [1.3, 2.7], [5, 4], [1.3, 5.3], [0, 9], [-1.3, 5.3], [-5, 4], [-1.3, 2.7]]);
      p(0xffd24a, [[-9, -9], [-11, -17], [-5, -13], [0, -21], [5, -13], [11, -17], [9, -9]]);
      c(0, -21, 1.7, 0xffffff); c(-11, -17, 1.4, col); c(11, -17, 1.4, col); c(0, -12, 1.8, 0xe0283c);
      break;
    case 'executioner':
      ln(0x3a2412, 4, [[-8, 14], [5, -17]]); ln(0x9a6a3a, 2.3, [[-8, 14], [5, -17]]);
      p(0x59636f, [[2, -11], [-10, -19], [-15, -8], [-11, 2], [-1, -4]]);
      p(col, [[2, -11], [-10, -17], [-13.4, -8], [-10, 0], [-1, -4]]);
      p(0xffffff, [[-10, -19], [-15, -8], [-11, 2], [-12.4, -8]]);
      p(0x59636f, [[5, -11], [13, -14], [12, -4], [2.5, -5]]);
      c(-11, 5, 1.3, 0xe0283c); c(-10, 9, 1, 0xe0283c); c(-13, 8, 0.9, 0xe0283c);
      break;
    case 'traitor':
      for (const s of [-1, 1]) {
        p(0xdfe4ec, [[s * 14, -19], [s * 12.4, -12], [s * -4, 8], [s * -7, 6], [s * 10, -14]]);
        ln(0x7a1420, 2.6, [[s * -3, 11], [s * -10, 5]]); ln(col, 2.2, [[s * -6.5, 8], [s * -10, 13]]);
      }
      p(0xf0ece0, [[-8, -9], [0, -11], [0, 9], [-6, 4]]);
      p(0x1a1a26, [[8, -9], [0, -11], [0, 9], [6, 4]]);
      p(0x1a1a26, [[-6, -4], [-1.6, -2.6], [-5, -1]]); p(col, [[6, -4], [1.6, -2.6], [5, -1]]);
      ln(col, 1, [[-3, 4], [0, 3], [3, 5]]);
      break;
    case 'reaper':
      ln(0x4a3418, 2.4, [[12, 14], [8, -17]]);
      p(0xcfd8cf, [[9, -18], [-4, -20], [-14, -12], [-4, -15.5], [8.6, -13.5]]);
      p(0x0a120c, [[-13, 14], [-10, -6], [-3, -13], [4, -6], [7, 14]]);
      p(0x24402a, [[-11, 14], [-8.6, -5], [-3, -10.6], [2.6, -5], [5, 14]]);
      c(-3, -2, 5, WEAVE.bone); p(WEAVE.bone, [[-6, 1], [0, 1], [-1, 5], [-5, 5]]);
      c(-5, -2, 1.4, WEAVE.ink); c(-1, -2, 1.4, WEAVE.ink);
      c(-5, -2, 0.6, col); c(-1, -2, 0.6, col);
      c(-11, 9, 2.4, col, 0.8); c(8, 6, 1.8, col, 0.8); c(-9, 4, 1.4, col, 0.7);
      break;
  }
}

// ── Things on the field ───────────────────────────────────────────────────────

export type WeaverShotKind = 'ball' | 'sword' | 'orb' | 'fork' | 'knife' | 'plague' | 'spark';

/** Painters for the Fateweaver's shots, one shape each. `ang` is the way it is going. */
export function drawWeaverShot(g: G, tint: ColorFn, kind: WeaverShotKind, x: number, y: number, ang: number, size: number, t: number, plagued: boolean, hue = 0): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  if (plagued) {
    g.fillStyle(tint(WEAVE.plague), 0.28);
    g.fillCircle(x, y, size * 1.7);
    for (let i = 0; i < 3; i++) {
      const p = (t * 2 + i / 3) % 1;
      g.fillStyle(tint(WEAVE.plague), 0.7 * (1 - p));
      g.fillCircle(x - c * p * 26 + Math.sin(i * 9) * 5, y - s * p * 26 + Math.cos(i * 7) * 5, 3 * (1 - p) + 1);
    }
  }
  switch (kind) {
    case 'ball': {
      const col = [0xff5a5a, 0x5fd0ff, 0x8fe07a][hue % 3];
      g.fillStyle(tint(0x120c1c), 1); g.fillCircle(x, y, size + 1.6);
      g.fillStyle(tint(col), 1); g.fillCircle(x, y, size);
      // Beach-ball stripes that roll.
      g.fillStyle(tint(0xffffff), 0.85);
      for (let i = 0; i < 3; i++) {
        const a = t * 9 + (i / 3) * TAU;
        g.slice(x, y, size * 0.94, a, a + 0.5); g.fillPath();
      }
      g.fillStyle(tint(0xffd24a), 1); g.fillCircle(x, y, size * 0.32);
      g.fillStyle(tint(0xffffff), 0.8); g.fillCircle(x - size * 0.35, y - size * 0.4, size * 0.2);
      break;
    }
    case 'sword': {
      g.fillStyle(tint(0xffd76a), 0.2);
      poly(g, along(x, y, ang, [[size * 1.5, 0], [-size * 2.6, -size * 0.45], [-size * 2.6, size * 0.45]]));
      const blade = (col: number, pts: [number, number][]) => { g.fillStyle(tint(col), 1); poly(g, along(x, y, ang, pts.map(([a, b]) => [a * size, b * size]))); };
      blade(0x3a4252, [[1.62, 0], [1.1, -0.34], [-0.62, -0.3], [-0.62, 0.3], [1.1, 0.34]]);
      blade(0xeaf2ff, [[1.5, 0], [1.05, -0.24], [-0.6, -0.2], [-0.6, 0]]);
      blade(0x9fb2cc, [[1.5, 0], [1.05, 0.24], [-0.6, 0.2], [-0.6, 0]]);
      blade(0xffb627, [[-0.5, -0.72], [-0.74, -0.72], [-0.74, 0.72], [-0.5, 0.72]]);
      blade(0x7a1a24, [[-0.74, -0.14], [-1.22, -0.14], [-1.22, 0.14], [-0.74, 0.14]]);
      const pm = along(x, y, ang, [[-1.32 * size, 0]])[0];
      g.fillStyle(tint(0xffd76a), 1); g.fillCircle(pm.x, pm.y, size * 0.2);
      break;
    }
    case 'orb': {
      for (let k = 3; k >= 1; k--) { g.fillStyle(tint(0xff5ac0), 0.1 * k); g.fillCircle(x - c * (4 - k) * 5, y - s * (4 - k) * 5, size * (1.7 - k * 0.12)); }
      g.fillStyle(tint(0x8a1a6a), 1); g.fillCircle(x, y, size);
      g.fillStyle(tint(0xff8ad0), 1); g.fillCircle(x, y, size * 0.84);
      g.fillStyle(tint(0xffd6f2), 1); g.fillCircle(x - size * 0.12, y - size * 0.12, size * 0.5);
      g.lineStyle(1.8, tint(0xffd24a), 0.95);
      for (let i = 0; i < 2; i++) g.strokeEllipse(x, y, size * (2.5 + Math.sin(t * 5 + i * 2) * 0.3), size * (0.7 + Math.abs(Math.sin(t * 4 + i * 1.6)) * 1.1));
      for (let i = 0; i < 5; i++) {
        const a = t * 4 + (i / 5) * TAU;
        g.fillStyle(tint(0xffffff), 0.95); g.fillCircle(x + Math.cos(a) * size * 1.35, y + Math.sin(a) * size * 1.35, 1.8);
      }
      break;
    }
    case 'fork': {
      const q = (pts: [number, number][]) => along(x, y, ang, pts.map(([a, b]) => [a * size, b * size]));
      const stroke = (col: number, w: number, pts: Pt[]) => { g.lineStyle(w, tint(col), 1); for (let i = 1; i < pts.length; i++) g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y); };
      for (const [col, w] of [[0x200408, 5.4], [0xd0283a, 3]] as const) {
        stroke(col, w, q([[-1.9, 0], [0.5, 0]]));
        stroke(col, w, q([[1.3, -0.62], [0.5, -0.62], [0.5, 0.62], [1.3, 0.62]]));
        stroke(col, w, q([[0.5, 0], [1.5, 0]]));
      }
      g.fillStyle(tint(0xffd0a0), 1);
      for (const [a, b] of [[1.75, 0], [1.55, -0.62], [1.55, 0.62]] as const) poly(g, q([[a, b], [a - 0.42, b - 0.22], [a - 0.42, b + 0.22]]));
      break;
    }
    case 'knife':
      g.fillStyle(tint(0xff2a3a), 0.25);
      poly(g, along(x, y, ang, [[size, 0], [-size * 3, -2.4], [-size * 3, 2.4]]));
      g.fillStyle(tint(0x3a0408), 1);
      poly(g, along(x, y, ang, [[size * 1.45, 0], [size * 0.2, -size * 0.46], [-size * 0.6, -size * 0.36], [-size * 0.6, size * 0.36], [size * 0.2, size * 0.36]]));
      g.fillStyle(tint(0xff3a48), 1);
      poly(g, along(x, y, ang, [[size * 1.25, 0], [size * 0.2, -size * 0.3], [-size * 0.5, -size * 0.2], [-size * 0.5, size * 0.2]]));
      g.lineStyle(2, tint(0x1a1018), 1);
      { const h = along(x, y, ang, [[-size * 0.6, 0], [-size * 1.2, 0]]); g.lineBetween(h[0].x, h[0].y, h[1].x, h[1].y); }
      break;
    case 'plague': {
      g.fillStyle(tint(WEAVE.plague), 0.16); g.fillCircle(x, y, size * 1.8);
      g.fillStyle(tint(WEAVE.plagueDark), 1); g.fillCircle(x, y, size);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + t * 1.6, r = size * (0.45 + 0.42 * Math.abs(Math.sin(i * 1.7 + t * 2)));
        g.fillStyle(tint(i % 2 ? 0x6fc03a : WEAVE.plague), 0.95);
        g.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, size * (0.2 + (i % 3) * 0.08));
      }
      // The skull rolling around inside.
      g.fillStyle(tint(WEAVE.bone), 0.95); g.fillCircle(x, y - size * 0.08, size * 0.42);
      g.fillRect(x - size * 0.22, y + size * 0.2, size * 0.44, size * 0.24);
      g.fillStyle(tint(WEAVE.ink), 1);
      g.fillCircle(x - size * 0.17, y - size * 0.06, size * 0.12); g.fillCircle(x + size * 0.17, y - size * 0.06, size * 0.12);
      break;
    }
    case 'spark':
      g.fillStyle(tint(0xff2a2a), 0.3); g.fillCircle(x, y, size * 1.8);
      g.fillStyle(tint(0xff4a4a), 1);
      poly(g, along(x, y, ang, [[size * 1.6, 0], [0, -size * 0.6], [-size * 1.6, 0], [0, size * 0.6]]));
      g.fillStyle(tint(0xffe0d0), 1); g.fillCircle(x, y, size * 0.4);
      break;
  }
}

// ── One-shots ─────────────────────────────────────────────────────────────────

export class WeaverFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: ColorFn = (c) => c) { super(scene, tint); }

  /** A turning seal of runes: rings, ticks and an inscribed star. Opens, holds, fades. */
  seal(x: number, y: number, radius: number, color: number, ms = 620, depth = 6, follow?: () => Pt | null): void {
    const c = this.tint(color);
    this.anim(depth, ms, (g, t) => {
      const at = follow?.() ?? { x, y };
      const r = radius * easeOut(Math.min(1, t * 2.4)), a = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4, spin = t * 2.2;
      g.fillStyle(c, 0.1 * a); g.fillCircle(at.x, at.y, r);
      g.lineStyle(2.4, c, 0.9 * a); g.strokeCircle(at.x, at.y, r);
      g.lineStyle(1.2, c, 0.7 * a); g.strokeCircle(at.x, at.y, r * 0.82);
      for (let i = 0; i < 12; i++) {
        const q = spin + (i / 12) * TAU;
        g.lineBetween(at.x + Math.cos(q) * r * 0.84, at.y + Math.sin(q) * r * 0.84, at.x + Math.cos(q + (i % 3 ? 0 : 0.09)) * r * 0.97, at.y + Math.sin(q + (i % 3 ? 0 : 0.09)) * r * 0.97);
      }
      const star = Array.from({ length: 5 }, (_, i) => ({ x: at.x + Math.cos(-spin + (i * 2 / 5) * TAU) * r * 0.8, y: at.y + Math.sin(-spin + (i * 2 / 5) * TAU) * r * 0.8 }));
      poly(g, star, true);
    });
  }

  /** The Stick: a gnarled staff sweeping a full turn, with the wind it drags. */
  staff(body: () => Pt, from: number, radius: number, plagued: boolean, ms = 300): void {
    this.anim(9, ms, (g, t) => {
      const b = body(), a = from + easeOut(t) * TAU, fade = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
      for (let i = 0; i < 16; i++) {
        const q = a - i * 0.13;
        if (q < from) break;
        g.lineStyle(9 * (1 - i / 16) + 1, this.tint(plagued ? WEAVE.plague : 0xc6f5a0), 0.42 * (1 - i / 16) * fade);
        g.beginPath(); g.arc(b.x, b.y, radius - 8, q - 0.14, q); g.strokePath();
      }
      for (const [w, col] of [[9, 0x3a2210], [5.5, 0xa8713a], [1.8, 0xd9a766]] as const) {
        g.lineStyle(w, this.tint(col), fade);
        const p = along(b.x, b.y, a, [[20, 0], [48, 3], [74, -3], [radius, 1]]);
        for (let i = 1; i < p.length; i++) g.lineBetween(p[i - 1].x, p[i - 1].y, p[i].x, p[i].y);
      }
      const tip = along(b.x, b.y, a, [[radius, 0]])[0];
      g.fillStyle(this.tint(0x7a4e22), fade); g.fillCircle(tip.x, tip.y, 7);
      g.fillStyle(this.tint(0x9fe07a), fade); g.fillCircle(tip.x, tip.y - 3, 4);
    });
  }

  /** The Executioner: a broad axe brought round in front, leaving a cold edge. */
  axe(body: () => Pt, aim: number, radius: number, plagued: boolean, heavy: boolean): void {
    this.anim(9, 320, (g, t) => {
      const b = body(), k = easeOut(Math.min(1, t * 1.5)), a = aim - 1.5 + k * 3, fade = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      for (let i = 0; i < 14; i++) {
        const q = a - i * 0.12;
        if (q < aim - 1.5) break;
        g.lineStyle(20 * (1 - i / 14) + 2, this.tint(plagued ? WEAVE.plague : heavy ? 0xff3a4a : 0xdfe8f2), 0.38 * (1 - i / 14) * fade);
        g.beginPath(); g.arc(b.x, b.y, radius * 0.82, q - 0.13, q); g.strokePath();
      }
      const q = (pts: [number, number][]) => along(b.x, b.y, a, pts);
      g.lineStyle(7, this.tint(0x2a1a0e), fade); { const h = q([[14, 0], [radius * 0.86, 0]]); g.lineBetween(h[0].x, h[0].y, h[1].x, h[1].y); }
      g.lineStyle(3.6, this.tint(0x9a6a3a), fade); { const h = q([[14, 0], [radius * 0.86, 0]]); g.lineBetween(h[0].x, h[0].y, h[1].x, h[1].y); }
      const r = radius;
      g.fillStyle(this.tint(0x3a4250), fade); poly(g, q([[r * 0.58, 2], [r * 0.5, 30], [r * 0.76, 40], [r * 1.04, 30], [r * 0.9, 2]]));
      g.fillStyle(this.tint(0xc9d3dd), fade); poly(g, q([[r * 0.61, 4], [r * 0.55, 27], [r * 0.76, 34], [r * 0.99, 27], [r * 0.87, 4]]));
      g.fillStyle(this.tint(0xffffff), fade); poly(g, q([[r * 0.5, 30], [r * 0.76, 40], [r * 1.04, 30], [r * 0.76, 34]]));
      g.fillStyle(this.tint(0x3a4250), fade); poly(g, q([[r * 0.62, -2], [r * 0.66, -14], [r * 0.84, -14], [r * 0.88, -2]]));
    });
  }

  /** Red lightning smashing down out of the ceiling. */
  bolt(x: number, y: number): void {
    const pts: Pt[] = [];
    for (let i = 0; i <= 11; i++) pts.push({ x: x + (i === 11 ? 0 : (Math.random() - 0.5) * 46 * (1 - i / 14)), y: y - 420 + (i / 11) * 420 });
    const forks = [3, 5, 8].map((i) => ({ from: pts[i], to: { x: pts[i].x + (Math.random() - 0.5) * 120, y: pts[i].y + 40 + Math.random() * 40 } }));
    this.anim(10, 320, (g, t) => {
      const a = 1 - t;
      for (const [w, col, k] of [[18, 0xff1a2a, 0.22], [8, 0xff3a3a, 0.75], [3, 0xffe0d8, 1]] as const) {
        g.lineStyle(w * (0.5 + a * 0.5), this.tint(col), k * a);
        for (let i = 1; i < pts.length; i++) g.lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
        for (const f of forks) g.lineBetween(f.from.x, f.from.y, f.to.x, f.to.y);
      }
      g.lineStyle(5 * a, this.tint(0xff3a3a), a); g.strokeCircle(x, y, 14 + easeOut(t) * 46);
      // Cracks in the floor.
      for (let i = 0; i < 7; i++) {
        const q = i * 0.9 + 0.3, r = 14 + easeOut(t) * (26 + (i % 3) * 12);
        g.lineStyle(2.4, this.tint(0x8a0a18), a);
        g.lineBetween(x + Math.cos(q) * 8, y + Math.sin(q) * 8, x + Math.cos(q + 0.16) * r, y + Math.sin(q + 0.16) * r * 0.8);
      }
    });
    this.flashIn(x, y, 40, 0xffffff, 0xff3a3a, 10);
  }

  /** Three claw-like cuts across a body: the Demon's fork, and red cards landing. */
  cuts(x: number, y: number, color: number, size = 22, n = 1): void {
    const lines = Array.from({ length: n }, () => ({ a: Math.random() * Math.PI, ox: (Math.random() - 0.5) * 12, oy: (Math.random() - 0.5) * 12 }));
    this.anim(9, 200, (g, t) => {
      for (const l of lines) {
        const c = Math.cos(l.a), s = Math.sin(l.a), k = Math.min(1, t * 3), w = 4.5 * (1 - t);
        const x0 = x + l.ox - c * size, y0 = y + l.oy - s * size;
        g.lineStyle(w * 2.2, this.tint(color), 0.4 * (1 - t)); g.lineBetween(x0, y0, x0 + c * size * 2 * k, y0 + s * size * 2 * k);
        g.lineStyle(w, this.tint(0xffffff), 1 - t); g.lineBetween(x0, y0, x0 + c * size * 2 * k, y0 + s * size * 2 * k);
      }
    });
  }

  /** Motes lifting off (`rise` > 0) or raining out of a body: healing, plague, spent karma. */
  motes(x: number, y: number, color: number, n: number, spread: number, rise: number, ms = 640): void {
    const m = Array.from({ length: n }, () => ({ x: (Math.random() - 0.5) * 2 * spread, y: (Math.random() - 0.5) * spread, r: 1.6 + Math.random() * 2.6, d: Math.random() * 0.3 }));
    this.anim(9, ms, (g, t) => {
      for (const p of m) {
        const k = Phaser.Math.Clamp((t - p.d) / (1 - p.d), 0, 1);
        if (k <= 0) continue;
        g.fillStyle(this.tint(color), 1 - k);
        g.fillCircle(x + p.x + Math.sin(k * 6 + p.x) * 3, y + p.y - rise * k, p.r * (1 - k * 0.5));
      }
    });
  }

  /** The change of form: the deck bursting into dark pages that wrap round into a hood. */
  unfold(x: number, y: number, inward: boolean): void {
    const pages = Array.from({ length: 22 }, (_, i) => ({ a: (i / 22) * TAU, r: 60 + (i % 4) * 22, spin: (i % 2 ? 1 : -1) * (3 + (i % 3)) }));
    this.anim(9, 760, (g, t) => {
      const k = inward ? 1 - easeOut(t) : easeOut(t);
      for (const p of pages) {
        const a = p.a + t * 3.2, r = 12 + p.r * k * 1.5;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.8;
        const sq = Math.abs(Math.cos(t * p.spin * 2 + p.a)) * 0.9 + 0.1;
        g.fillStyle(this.tint(WEAVE.robeDark), 1 - t * 0.6); poly(g, along(px, py, a, [[-10, -7 * sq], [10, -7 * sq], [10, 7 * sq], [-10, 7 * sq]]));
        g.lineStyle(1.4, this.tint(WEAVE.trim), 1 - t * 0.6); poly(g, along(px, py, a, [[-10, -7 * sq], [10, -7 * sq], [10, 7 * sq], [-10, 7 * sq]]), true);
      }
    });
    this.seal(x, y, 78, WEAVE.trim, 900, 3);
  }
}

// ── The Fateweaver ────────────────────────────────────────────────────────────

const WEAVER_AVATAR: AvatarSpec = {
  hands: [
    { r: 10.5, color: WEAVE.karma, alpha: 0.18 },
    { r: 6.8, color: WEAVE.trim, alpha: 1 },
    { r: 5.4, color: WEAVE.robeLit, alpha: 1 },
    { r: 2.2, color: WEAVE.eye, alpha: 1 },
  ],
  eyeWhite: WEAVE.eye,
  eyePupil: 0x3a0a14,
  squash: { div: 16, x: 0.35, y: 0.2 },
};

/**
 * A scribe under a deep gilt-hemmed hood: a plum orb whose face is a hollow of shadow with two lit
 * eyes in it. A quill rides beside one hand, an open book floats at the other, and karma shows as
 * red creeping up the hem.
 */
export class WeaverAvatar extends BaseAvatar {
  private karma = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) { super(scene, tint, depth, WEAVER_AVATAR); }

  setKarma(v: number): void { this.karma = v; }

  protected applyMastery(_on: boolean): void {}

  protected extraHoldPose(hold: ArmHold, side: number, idle: ArmPose): ArmPose | null {
    return hold === 'brace' ? { ang: this.facing + side * 0.5, dist: 26, scale: idle.scale * 1.15 } : null;
  }

  protected drawGlow(g: G, x: number, y: number, a: number): void {
    const col = this.karma > 0.05 ? mix(WEAVE.trim, WEAVE.karma, Math.min(1, this.karma * 1.4)) : WEAVE.trim;
    g.fillStyle(this.tint(col), a * 0.22);
    g.fillCircle(x, y, 32 + this.karma * 10);
    // A written circle on the floor, turning.
    g.lineStyle(1.6, this.tint(col), a * 0.8);
    g.strokeEllipse(x, y + 14, 72, 25);
    for (let i = 0; i < 9; i++) {
      const q = this.t * 0.7 + (i / 9) * TAU;
      const px = x + Math.cos(q) * 36, py = y + 14 + Math.sin(q) * 12.5;
      g.fillStyle(this.tint(i % 3 ? col : WEAVE.glint), a);
      g.fillRect(px - 1.4, py - 3, 2.8, 6);
    }
    // Robe tails trailing below the orb.
    for (let i = -2; i <= 2; i++) {
      const sway = Math.sin(this.t * 3 + i) * 3;
      g.fillStyle(this.tint(i % 2 ? WEAVE.robe : WEAVE.robeDark), a * 1.3);
      g.fillTriangle(x + i * 8 - 6, y + 12, x + i * 8 + 6, y + 12, x + i * 9 + sway, y + 31 - Math.abs(i) * 3);
    }
  }

  protected drawBody(g: G, x: number, y: number, _a: number, alpha: number): void {
    const f = (c: number, k = 1) => g.fillStyle(this.tint(c), alpha * k);
    f(WEAVE.robeDark); g.fillCircle(x, y, 23);
    f(WEAVE.robe); g.fillCircle(x, y, 21);
    f(WEAVE.robeLit, 0.7); g.fillEllipse(x - 7, y + 8, 15, 18);
    // Hem, script and the clasp.
    g.lineStyle(2, this.tint(mix(WEAVE.trim, WEAVE.karma, this.karma)), alpha);
    g.beginPath(); g.arc(x, y, 19.5, 0.35, Math.PI - 0.35); g.strokePath();
    g.lineStyle(1, this.tint(WEAVE.trim), alpha * 0.8);
    for (let i = -2; i <= 2; i++) g.lineBetween(x + i * 5.4 - 1.5, y + 13.5 - Math.abs(i), x + i * 5.4 + 1.5, y + 16 - Math.abs(i));
    f(WEAVE.trim); poly(g, [{ x, y: y + 6 }, { x: x + 4, y: y + 10 }, { x, y: y + 14 }, { x: x - 4, y: y + 10 }]);
    f(WEAVE.karma); g.fillCircle(x, y + 10, 1.9);
    // The hollow of the hood, where only the eyes are.
    f(WEAVE.ink); g.fillEllipse(x, y - 4, 31, 21);
    if (this.karma > 0.02) {
      const veins = Math.ceil(this.karma * 7);
      g.lineStyle(1.6, this.tint(WEAVE.karmaHot), alpha * 0.9);
      for (let i = 0; i < veins; i++) {
        const q = 0.4 + (i / 7) * 2.4;
        g.lineBetween(x + Math.cos(q) * 21, y + Math.sin(q) * 21, x + Math.cos(q + 0.16) * (20 - this.karma * 10), y + Math.sin(q + 0.16) * (20 - this.karma * 10));
      }
    }
  }

  protected drawExtras(g: G, x: number, y: number, _a: number, alpha: number): void {
    const f = (c: number, k = 1) => g.fillStyle(this.tint(c), alpha * k);
    const lean = Math.cos(this.facing) * -3 + Math.sin(this.t * 2) * 1.4;
    // The hood: a cowl round the face that comes to a drooping point behind.
    const cowl = (o: number): Pt[] => [
      { x: x - 21 - o, y: y + 3 }, { x: x - 20 - o, y: y - 10 }, { x: x - 12 - o * 0.6, y: y - 21 - o },
      { x: x + lean, y: y - 31 - o * 1.6 }, { x: x + 12 + o * 0.6, y: y - 21 - o }, { x: x + 20 + o, y: y - 10 }, { x: x + 21 + o, y: y + 3 },
      { x: x + 15, y: y + 1 }, { x: x + 14.5, y: y - 8 }, { x: x + 8, y: y - 14.5 }, { x, y: y - 16.5 },
      { x: x - 8, y: y - 14.5 }, { x: x - 14.5, y: y - 8 }, { x: x - 15, y: y + 1 },
    ];
    f(WEAVE.ink); poly(g, cowl(1.6));
    f(WEAVE.robe); poly(g, cowl(0));
    f(WEAVE.robeLit, 0.85); poly(g, [{ x: x - 18, y: y - 9 }, { x: x - 11, y: y - 19 }, { x: x + lean, y: y - 28 }, { x: x - 3, y: y - 18 }, { x: x - 13, y: y - 11 }]);
    g.lineStyle(2, this.tint(WEAVE.trim), alpha);
    const rim = cowl(0).slice(7);
    for (let i = 1; i < rim.length; i++) g.lineBetween(rim[i - 1].x, rim[i - 1].y, rim[i].x, rim[i].y);
    // An eye stitched on the brow.
    f(WEAVE.trim); g.fillEllipse(x, y - 21, 10, 5.4);
    f(WEAVE.ink); g.fillCircle(x, y - 21, 1.9);

    // The quill, writing in the air beside the right hand.
    const qx = this.armX[1], qy = this.armY[1], wr = Math.sin(this.t * 9) * 0.12 - 0.9;
    f(WEAVE.vellum); poly(g, along(qx, qy, wr, [[2, 0], [10, -3.6], [27, -2.4], [31, 1], [22, 3.4], [9, 2]]));
    f(WEAVE.karma, 0.9); poly(g, along(qx, qy, wr, [[20, -2.8], [27, -2.4], [31, 1], [24, 2.6]]));
    g.lineStyle(1.2, this.tint(WEAVE.ink), alpha);
    { const s = along(qx, qy, wr, [[-5, 0], [29, 0]]); g.lineBetween(s[0].x, s[0].y, s[1].x, s[1].y); }

    // The open book over the left hand, a page always turning.
    const bx = this.armX[0], by = this.armY[0] - 13 + Math.sin(this.t * 2.4) * 1.6;
    f(0x5a1420); poly(g, [{ x: bx - 13, y: by - 3 }, { x: bx, y: by + 1 }, { x: bx + 13, y: by - 3 }, { x: bx + 13, y: by + 7 }, { x: bx, y: by + 10 }, { x: bx - 13, y: by + 7 }]);
    f(WEAVE.vellum); poly(g, [{ x: bx - 11, y: by - 5 }, { x: bx, y: by - 1 }, { x: bx, y: by + 7 }, { x: bx - 11, y: by + 4 }]);
    f(0xdcc894); poly(g, [{ x: bx + 11, y: by - 5 }, { x: bx, y: by - 1 }, { x: bx, y: by + 7 }, { x: bx + 11, y: by + 4 }]);
    const turn = Math.cos((this.t * 1.7) % Math.PI);
    f(0xfff6dc); poly(g, [{ x: bx, y: by - 1 }, { x: bx + turn * 11, y: by - 7 - (1 - Math.abs(turn)) * 5 }, { x: bx + turn * 11, y: by + 2 - (1 - Math.abs(turn)) * 5 }, { x: bx, y: by + 7 }]);
    g.lineStyle(0.9, this.tint(0x7a3a2a), alpha * 0.8);
    for (let i = 0; i < 3; i++) g.lineBetween(bx - 9, by - 1.6 + i * 2.3, bx - 2, by + 0.6 + i * 2.3);
  }
}
