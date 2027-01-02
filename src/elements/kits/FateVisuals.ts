import Phaser from 'phaser';
import { AvatarSpec, ArmHold, ArmPose, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { fateMaster } from './mastery/Looks1';

/**
 * Shared drawing kit for everything Fate renders: the card-sharp avatar (chip ball hands, a fan
 * of cards worn as a crown, eyes), the luck auras, and the one-shot effects every card fires off.
 *
 * The generic halves — the tween-backed animation runner and the character rig itself — live in
 * ElementVisuals.ts and are shared with the other elements. What stays here is what makes fate
 * fate: the card, the suits, the chips, and the effects built out of them.
 *
 * Structural colours must come from the FATE palette below. The one deliberate exception is a
 * card's *face* colour, which is gameplay data — `FATE_CARD_DEFS` gives each of the eighteen
 * cards its own hue so a hand is readable at a glance, and those hues are passed in by the
 * caller. Everything else (stock, ink, rim, gold, felt, sheen) is palette.
 *
 * Fate has no skin yet, but every call still routes through the owner's
 * `fateColor` mapper, so the day one lands it is a table edit in SkinsKit rather than a
 * sweep through this file.
 */

/** `(base) => displayed` — SkinsKit.fateColor bound to one owner. */
export type FateColorFn = ColorFn;

export type { ArmGesture, ArmHold } from './ElementVisuals';

export const FATE = {
  /** The table everything is played on. */
  felt: 0x0d3b2e,
  shade: 0x061c15,
  /** The element's own mint. */
  mint: 0x88eecc,
  jade: 0x44bb99,
  teal: 0x2a8870,
  /** Card stock. */
  bone: 0xf2eddd,
  ivory: 0xfffdf4,
  /** Card edge and back. */
  ash: 0x191922,
  back: 0x2b2140,
  backLine: 0x6a4fa8,
  /** Gilding — rims, chips, the winning side of every roll. */
  gold: 0xffcc44,
  brass: 0xa07018,
  glint: 0xfff3c4,
  /** Suit inks. */
  ink: 0x14141c,
  blood: 0xcc2233,
  /** Enchant, great enchant (Tarot) and the curses that ride along with it. */
  enchant: 0xaa44ff,
  great: 0xff33cc,
  curse: 0x7733cc,
  white: 0xffffff,
} as const;

/** One coherent set of card-stock shades. */
export interface CardTones {
  /** Drop shadow under the card. */
  shadow: number;
  /** Cut edge / border of the card. */
  edge: number;
  /** Blank stock, when no face colour is given. */
  stock: number;
  /** Gilded rim inside the edge. */
  rim: number;
  /** Specular sweep across the face. */
  sheen: number;
}

/** The player deals crisp, gilt-edged cards. */
export const HOUSE_TONES: CardTones = {
  shadow: FATE.shade, edge: FATE.ash, stock: FATE.bone, rim: FATE.gold, sheen: FATE.ivory,
};
/** The NPC's deck is darker stock with a cold rim, so two fate fighters never blur together. */
export const NPC_TONES: CardTones = {
  shadow: 0x0a0a12, edge: 0x0d0d14, stock: 0x9fb0c8, rim: FATE.mint, sheen: 0xdff3ff,
};
/** Tarot: a greatly-enchanted card is visibly a different object, not a brighter one. */
export const TAROT_TONES: CardTones = {
  shadow: 0x1a0022, edge: 0x3a0a4a, stock: 0x2a1040, rim: FATE.great, sheen: 0xffb3ec,
};

export const tonesFor = (owner: 'player' | 'npc'): CardTones =>
  (owner === 'player' ? HOUSE_TONES : NPC_TONES);

// ── The primitive ─────────────────────────────────────────────────────────

export interface Pt { x: number; y: number }

export type Suit = 'spade' | 'heart' | 'diamond' | 'club';
export const SUITS: readonly Suit[] = ['spade', 'heart', 'diamond', 'club'] as const;
/** Hearts and diamonds are red; spades and clubs are black. Real decks, real rule. */
export const suitInk = (s: Suit): number => (s === 'heart' || s === 'diamond' ? FATE.blood : FATE.ink);

/**
 * The corner points of a card: a chamfered rectangle, rotated, and narrowed by `spin`.
 *
 * `spin` is the whole trick. It runs -1 → 1 and scales the card's *width* only, so a card
 * animating its spin from 1 through 0 to -1 turns edge-on and comes back showing its other face.
 * Without it a thrown card is a rectangle sliding across the screen; with it, it tumbles, and
 * that tumble is the entire identity of this element's projectiles.
 */
export function cardPoly(
  cx: number, cy: number, angle: number, w: number, h: number, spin = 1,
): Pt[] {
  const hw = (w / 2) * Math.abs(spin);
  const hh = h / 2;
  // Chamfer scales with the card so small pips don't lose their corners entirely.
  const c = Math.min(hw, hh) * 0.26;
  const local: Pt[] = [
    { x: -hw + c, y: -hh }, { x: hw - c, y: -hh },
    { x: hw, y: -hh + c }, { x: hw, y: hh - c },
    { x: hw - c, y: hh }, { x: -hw + c, y: hh },
    { x: -hw, y: hh - c }, { x: -hw, y: -hh + c },
  ];
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return local.map((p) => ({
    x: cx + p.x * cos - p.y * sin,
    y: cy + p.x * sin + p.y * cos,
  }));
}

function fillPoly(g: Phaser.GameObjects.Graphics, pts: Pt[]): void {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fillPath();
}

function strokePoly(g: Phaser.GameObjects.Graphics, pts: Pt[]): void {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.strokePath();
}

/** A suit glyph, drawn as a real shape rather than a text pip so it scales and rotates cleanly. */
export function suitGlyph(
  g: Phaser.GameObjects.Graphics, suit: Suit, cx: number, cy: number, size: number, angle = 0,
): void {
  const s = size;
  const at = (lx: number, ly: number): Pt => {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    return { x: cx + lx * cos - ly * sin, y: cy + lx * sin + ly * cos };
  };
  const disc = (lx: number, ly: number, r: number) => {
    const p = at(lx, ly);
    g.fillCircle(p.x, p.y, r);
  };
  const tri = (a: Pt, b: Pt, c: Pt) => {
    g.beginPath();
    g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y);
    g.closePath(); g.fillPath();
  };

  switch (suit) {
    case 'diamond':
      tri(at(0, -s), at(s * 0.62, 0), at(0, s));
      tri(at(0, -s), at(-s * 0.62, 0), at(0, s));
      break;
    case 'heart':
      disc(-s * 0.34, -s * 0.26, s * 0.42);
      disc(s * 0.34, -s * 0.26, s * 0.42);
      tri(at(-s * 0.74, -s * 0.06), at(s * 0.74, -s * 0.06), at(0, s));
      break;
    case 'spade':
      // A heart stood on its head, plus a stem — which is exactly what a spade is.
      disc(-s * 0.34, s * 0.22, s * 0.42);
      disc(s * 0.34, s * 0.22, s * 0.42);
      tri(at(-s * 0.74, s * 0.04), at(s * 0.74, s * 0.04), at(0, -s));
      tri(at(-s * 0.3, s), at(s * 0.3, s), at(0, s * 0.34));
      break;
    case 'club':
      disc(0, -s * 0.38, s * 0.4);
      disc(-s * 0.42, s * 0.16, s * 0.4);
      disc(s * 0.42, s * 0.16, s * 0.4);
      tri(at(-s * 0.28, s), at(s * 0.28, s), at(0, s * 0.16));
      break;
  }
}

export interface CardLayerOpts {
  /** Face colour — the card's gameplay identity. Falls back to blank stock. */
  face?: number;
  /** Suit printed on the face. Omit for a blank/back card. */
  suit?: Suit;
  /** Draw the patterned back instead of a face. Used for cards turned edge-past-on. */
  faceDown?: boolean;
  /** Gilded rim. Default true. */
  rim?: boolean;
  /** Drop shadow beneath. Default true. */
  shadow?: boolean;
}

/**
 * A layered card: shadow, cut edge, face stock, gilded rim, suit pip, and a specular sweep.
 *
 * The sweep is what stops a card reading as a coloured tile. A real card is glossy, so the light
 * runs across it as it turns, and that highlight moving is most of what sells the tumble.
 */
export function fateCardLayered(
  g: Phaser.GameObjects.Graphics,
  tint: FateColorFn, tones: CardTones,
  cx: number, cy: number, angle: number, w: number, h: number, spin: number,
  alpha: number,
  opts: CardLayerOpts = {},
): void {
  const narrow = Math.abs(spin);
  if (narrow < 0.03) {
    // Dead edge-on: a bright sliver, which is all a real card shows at that angle.
    const pts = cardPoly(cx, cy, angle, Math.max(1.2, w * 0.06), h, 1);
    g.fillStyle(tint(tones.rim), alpha);
    fillPoly(g, pts);
    return;
  }

  if (opts.shadow !== false) {
    g.fillStyle(tint(tones.shadow), alpha * 0.35);
    fillPoly(g, cardPoly(cx + 2, cy + 3, angle, w, h, spin));
  }

  g.fillStyle(tint(tones.edge), alpha * 0.95);
  fillPoly(g, cardPoly(cx, cy, angle, w, h, spin));

  // Turned past edge-on we are looking at the back of the card, which is patterned, not blank.
  const showingBack = opts.faceDown ?? spin < 0;
  if (showingBack) {
    g.fillStyle(tint(FATE.back), alpha);
    fillPoly(g, cardPoly(cx, cy, angle, w * 0.86, h * 0.88, spin));
    g.lineStyle(1.1, tint(FATE.backLine), alpha * 0.85);
    strokePoly(g, cardPoly(cx, cy, angle, w * 0.62, h * 0.74, spin));
    strokePoly(g, cardPoly(cx, cy, angle, w * 0.34, h * 0.5, spin));
  } else {
    g.fillStyle(tint(opts.face ?? tones.stock), alpha);
    fillPoly(g, cardPoly(cx, cy, angle, w * 0.86, h * 0.88, spin));
    if (opts.rim !== false) {
      g.lineStyle(1.2, tint(tones.rim), alpha * 0.85);
      strokePoly(g, cardPoly(cx, cy, angle, w * 0.7, h * 0.78, spin));
    }
    if (opts.suit && narrow > 0.35) {
      g.fillStyle(tint(suitInk(opts.suit)), alpha * 0.95);
      suitGlyph(g, opts.suit, cx, cy, Math.min(w, h) * 0.24 * narrow, angle);
    }
  }

  // Specular sweep across the upper flank, riding the card's own rotation.
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const hw = (w / 2) * narrow, hh = h / 2;
  const sheen: Pt[] = [
    { x: -hw * 0.7, y: -hh * 0.9 }, { x: hw * 0.15, y: -hh * 0.9 },
    { x: -hw * 0.35, y: hh * 0.9 }, { x: -hw * 0.85, y: hh * 0.9 },
  ].map((p) => ({ x: cx + p.x * cos - p.y * sin, y: cy + p.x * sin + p.y * cos }));
  g.fillStyle(tint(tones.sheen), alpha * 0.22);
  fillPoly(g, sheen);
}

// ── The hand: real playing cards that wear out ───────────────────────────

export interface PlayingCardOpts {
  w: number;
  h: number;
  suit: Suit;
  /** The card's gameplay colour — its frame and court panel. */
  face: number;
  /** Rim colour: gilt when preserved, violet when enchanted, magenta under Tarot. */
  border: number;
  borderWidth: number;
  /** Throws made with the card. 0 is mint; every throw tears it further. */
  wear: number;
  /** Fixes where the tears fall, so a card keeps its own damage between redraws. */
  seed: number;
  selected: boolean;
  /** Throws left, shown as pips along the foot. */
  uses: number;
}

/** What tearing took with it — the caller hides any index text that no longer has card under it. */
export interface PlayingCardDamage { topLeftGone: boolean; bottomRightGone: boolean }

/** Wear stops getting visibly worse past this — a card can't lose more than it has. */
const MAX_VISIBLE_WEAR = 7;

function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mixColor(a: number, b: number, t: number): number {
  const ch = (sh: number) => Math.round(((a >> sh) & 0xff) * (1 - t) + ((b >> sh) & 0xff) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/**
 * A playing card from the hand bar, drawn around (0, 0): torn outline, index pips in two corners,
 * a court panel in the card's colour, and the damage of every throw it has survived — frayed
 * edges first, then bites out of the rim, rips running into the face, creases and stains, the
 * stock yellowing as it goes. Text (rank, art, curse) is the caller's; this paints the paper.
 */
export function fatePlayingCard(g: Phaser.GameObjects.Graphics, o: PlayingCardOpts): PlayingCardDamage {
  const { w, h } = o;
  const hw = w / 2, hh = h / 2;
  const wear = Math.min(o.wear, MAX_VISIBLE_WEAR);
  const rnd = seededRng(o.seed);

  // ── The outline: a chamfered rectangle walked in short steps, each pushed inward by fray + bites.
  const c = 5;
  const corners: Pt[] = [
    { x: -hw + c, y: -hh }, { x: hw - c, y: -hh }, { x: hw, y: -hh + c }, { x: hw, y: hh - c },
    { x: hw - c, y: hh }, { x: -hw + c, y: hh }, { x: -hw, y: hh - c }, { x: -hw, y: -hh + c },
  ];
  const base: { p: Pt; n: Pt; u: number }[] = [];
  let perim = 0;
  const segs: number[] = [];
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i], b = corners[(i + 1) % corners.length];
    segs.push(Math.hypot(b.x - a.x, b.y - a.y));
    perim += segs[i];
  }
  let run = 0;
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i], b = corners[(i + 1) % corners.length];
    const len = segs[i];
    const steps = Math.max(1, Math.round(len / 3));
    // Inward normal of a clockwise (screen-space) outline.
    const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      base.push({ p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, n, u: (run + len * t) / perim });
    }
    run += len;
  }

  const bites: { u: number; half: number; depth: number }[] = [];
  const biteCount = Math.min(5, Math.max(0, wear - 1));
  for (let i = 0; i < biteCount; i++) {
    bites.push({
      u: rnd(),
      half: (3 + rnd() * 4 + wear) / perim,
      depth: Math.min(11, 3 + wear * 1.4 + rnd() * 2.5),
    });
  }
  const fray = wear * 0.45;
  const disp = base.map((b) => {
    let d = wear > 0 ? rnd() * fray : 0;
    for (const bite of bites) {
      let du = Math.abs(b.u - bite.u);
      du = Math.min(du, 1 - du);
      if (du < bite.half) d = Math.max(d, bite.depth * (1 - du / bite.half) * (0.6 + rnd() * 0.4));
    }
    return d;
  });
  const at = (i: number, inset: number): Pt => {
    const b = base[i];
    const d = Math.max(inset, disp[i] + (inset > 0 ? 1.5 : 0));
    return { x: b.p.x + b.n.x * d, y: b.p.y + b.n.y * d };
  };
  const ring = (inset: number): Pt[] => base.map((_, i) => at(i, inset));
  const outline = ring(0);

  // A corner index is gone once the tearing near it runs deeper than the index sits.
  const cornerGone = (cx: number, cy: number): boolean => {
    let worst = 0;
    base.forEach((b, i) => { if (Math.hypot(b.p.x - cx, b.p.y - cy) < 11) worst = Math.max(worst, disp[i]); });
    return worst > 5;
  };
  const damage: PlayingCardDamage = {
    topLeftGone: cornerGone(-hw, -hh),
    bottomRightGone: cornerGone(hw, hh),
  };

  // ── Paper.
  if (o.selected) {
    g.lineStyle(6, o.face, 0.35);
    strokePoly(g, outline);
  }
  g.fillStyle(FATE.shade, 0.45);
  fillPoly(g, outline.map((p) => ({ x: p.x + 2, y: p.y + 3 })));
  const stock = mixColor(FATE.ivory, 0xd8c99c, Math.min(1, wear / MAX_VISIBLE_WEAR) * 0.75);
  g.fillStyle(stock, 1);
  fillPoly(g, outline);
  g.lineStyle(o.borderWidth, o.border, 1);
  strokePoly(g, outline);

  // Inner frame in the card's colour, following the tears so it never hangs over a missing bite.
  g.lineStyle(1, o.face, 0.75 - wear * 0.05);
  strokePoly(g, ring(4));

  // Court panel: the card's art sits on this.
  const px = hw - 10, py = hh - 16;
  g.fillStyle(o.face, 0.2);
  g.fillRect(-px, -py, px * 2, py * 2);
  g.lineStyle(1.2, o.face, 0.9);
  g.strokeRect(-px, -py, px * 2, py * 2);
  g.lineStyle(0.8, o.face, 0.5);
  g.strokeRect(-px + 2, -py + 2, px * 2 - 4, py * 2 - 4);
  // A faint watermark suit behind the art.
  g.fillStyle(suitInk(o.suit), 0.12);
  suitGlyph(g, o.suit, 0, 0, Math.min(px, py) * 0.85);

  // Corner pips under the rank text.
  g.fillStyle(suitInk(o.suit), 1);
  if (!damage.topLeftGone) suitGlyph(g, o.suit, -hw + 7, -hh + 19, 3.4);
  if (!damage.bottomRightGone) suitGlyph(g, o.suit, hw - 7, hh - 19, 3.4, Math.PI);

  // Throws left, as pips along the foot. Past six it is a number, drawn by nobody — six reads fine.
  const shown = Math.min(o.uses, 6);
  for (let i = 0; i < shown; i++) {
    const x = -hw + 8 + i * 5, y = hh - 7;
    g.fillStyle(FATE.ink, 0.8);
    g.fillCircle(x, y, 2.1);
    g.fillStyle(o.face, 1);
    g.fillCircle(x, y, 1.5);
  }

  if (wear <= 0) return damage;

  // ── Damage, worst last.
  // Creases: a dark fold line with a lit ridge beside it.
  const creases = Math.min(4, wear);
  for (let i = 0; i < creases; i++) {
    const a = outline[Math.floor(rnd() * outline.length)];
    const b = outline[Math.floor(rnd() * outline.length)];
    if (Math.hypot(a.x - b.x, a.y - b.y) < w * 0.6) continue;
    g.lineStyle(1, 0x000000, 0.14);
    g.lineBetween(a.x, a.y, b.x, b.y);
    g.lineStyle(1, 0xffffff, 0.35);
    g.lineBetween(a.x + 1, a.y + 1, b.x + 1, b.y + 1);
  }

  // Stains from being handled.
  const stains = Math.min(3, Math.max(0, wear - 2));
  for (let i = 0; i < stains; i++) {
    const sx = (rnd() - 0.5) * w * 0.6, sy = (rnd() - 0.5) * h * 0.6, r = 3 + rnd() * 4;
    g.fillStyle(0x7a5a30, 0.16);
    g.fillCircle(sx, sy, r);
    g.fillCircle(sx + r * 0.6, sy + r * 0.3, r * 0.6);
  }

  // Rips: jagged dark splits running in from the rim, fibres catching the light along one side.
  const rips = Math.min(4, Math.floor((wear + 1) / 2));
  for (let i = 0; i < rips; i++) {
    const start = Math.floor(rnd() * outline.length);
    let p = { ...outline[start] };
    const n = base[start].n;
    let ang = Math.atan2(n.y, n.x) + (rnd() - 0.5) * 1.1;
    const len = h * (0.12 + 0.07 * wear) * (0.7 + rnd() * 0.5);
    const pts: Pt[] = [p];
    for (let d = 0; d < len; d += 3) {
      ang += (rnd() - 0.5) * 0.9;
      p = { x: p.x + Math.cos(ang) * 3, y: p.y + Math.sin(ang) * 3 };
      if (Math.abs(p.x) > hw - 2 || Math.abs(p.y) > hh - 2) break;
      pts.push(p);
    }
    if (pts.length < 2) continue;
    // Gape: the split is widest where it starts.
    for (let k = 1; k < pts.length; k++) {
      const gape = 2.2 * (1 - k / pts.length) + 0.6;
      g.lineStyle(gape + 0.8, FATE.ash, 0.85);
      g.lineBetween(pts[k - 1].x, pts[k - 1].y, pts[k].x, pts[k].y);
      g.lineStyle(0.8, 0xffffff, 0.7);
      g.lineBetween(pts[k - 1].x + 1, pts[k - 1].y - 1, pts[k].x + 1, pts[k].y - 1);
    }
  }
  return damage;
}

/** A casino chip: notched rim, inset face, centre pip. Fate's other unit of currency. */
export function fateChip(
  g: Phaser.GameObjects.Graphics, tint: FateColorFn,
  cx: number, cy: number, r: number, color: number, alpha: number, spin = 0,
): void {
  g.fillStyle(tint(FATE.shade), alpha * 0.35);
  g.fillCircle(cx + 1, cy + 2, r);
  g.fillStyle(tint(color), alpha);
  g.fillCircle(cx, cy, r);
  // Six notches around the rim — the read that says "chip" rather than "coin".
  for (let i = 0; i < 6; i++) {
    const a = spin + (i / 6) * TAU;
    g.fillStyle(tint(FATE.ivory), alpha * 0.9);
    g.fillCircle(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82, r * 0.19);
  }
  g.lineStyle(Math.max(0.8, r * 0.16), tint(FATE.ivory), alpha * 0.8);
  g.strokeCircle(cx, cy, r * 0.6);
  g.fillStyle(tint(FATE.ivory), alpha * 0.55);
  g.fillCircle(cx, cy, r * 0.34);
  g.fillStyle(tint(color), alpha);
  g.fillCircle(cx, cy, r * 0.24);
}

export interface CardBurstOpts {
  speed?: number;
  spread?: number;
  angle?: number;
  size?: number;
  life?: number;
  depth?: number;
  fall?: number;
  face?: number;
  tones?: CardTones;
}

export interface DealtHandOpts {
  /** Cards flung out of the blast. Defaults to radius/12. */
  cards?: number;
  /** Chips flung clear. Defaults to radius/16. */
  chips?: number;
  /** Leave scattered cards face-down on the floor. Default true. */
  litter?: boolean;
  depth?: number;
  duration?: number;
  face?: number;
  tones?: CardTones;
}

// ── FateFx ────────────────────────────────────────────────────────────────

/**
 * One-shot fate effects. Cheap to construct — build one per owner and hand it that owner's
 * colour mapper.
 */
export class FateFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: FateColorFn = (c) => c) {
    super(scene, tint);
  }

  /** Blown-out core — the first two frames of any real impact. */
  // `color: number` is spelled out on every one of these: without it TypeScript infers the
  // literal type of the FATE default and refuses every other palette entry at the call site.
  flash(x: number, y: number, radius: number, depth = 7, color: number = FATE.glint): void {
    this.flashIn(x, y, radius, FATE.ivory, color, depth);
  }

  /**
   * Expanding front, drawn as a ring of card edges standing on end that rotates as it grows —
   * a dealt circle rather than a shockwave. Fate's fronts are *arranged*, because everything
   * this element does is a hand being laid out.
   */
  ring(x: number, y: number, fromR: number, toR: number, color: number, duration: number, width = 4, depth = 6): void {
    const c = this.tint(color);
    const cards = Phaser.Math.Clamp(Math.round(toR / 14), 8, 30);
    this.anim(depth, duration, (g, t) => {
      const r = fromR + (toR - fromR) * easeOut(t);
      const fade = 1 - t * t;
      const spin = t * 1.2;
      for (let i = 0; i < cards; i++) {
        const a = spin + (i / cards) * TAU;
        const cx = x + Math.cos(a) * r, cy = y + Math.sin(a) * r;
        g.fillStyle(c, 0.7 * fade);
        fillPoly(g, cardPoly(cx, cy, a + Math.PI / 2, Math.max(2, width * 1.1), width * 3.4, 1));
      }
      g.lineStyle(Math.max(0.5, width * 0.5 * (1 - t * 0.6)), c, 0.5 * fade);
      g.strokeCircle(x, y, r);
    });
  }

  /** Gold sparkles — the tell for luck, enchantment and anything that just paid out. */
  sparkle(x: number, y: number, count: number, radius: number, depth = 9, color: number = FATE.gold): void {
    const motes = Array.from({ length: count }, () => ({
      ox: (Math.random() - 0.5) * radius * 1.6,
      oy: (Math.random() - 0.5) * radius * 1.3,
      drift: (Math.random() - 0.5) * 26,
      r: 1.6 + Math.random() * 2.4,
      phase: Math.random() * TAU,
      delay: Math.random() * 0.3,
    }));
    this.anim(depth, 900, (g, t) => {
      for (const m of motes) {
        const lt = (t - m.delay) / (1 - m.delay);
        if (lt <= 0) continue;
        const cx = x + m.ox + m.drift * lt;
        const cy = y + m.oy - 22 * lt;
        const tw = Math.max(0, Math.sin(t * 13 + m.phase));
        if (tw <= 0.02) continue;
        // Four-point star: two crossed slivers, which is what a highlight actually looks like.
        g.fillStyle(this.tint(color), 0.9 * (1 - lt) * tw);
        fillPoly(g, cardPoly(cx, cy, 0, m.r * 5 * tw, m.r * 0.7, 1));
        fillPoly(g, cardPoly(cx, cy, Math.PI / 2, m.r * 5 * tw, m.r * 0.7, 1));
        g.fillStyle(this.tint(FATE.ivory), (1 - lt) * tw);
        g.fillCircle(cx, cy, m.r * 0.5);
      }
    });
  }

  /** Cards flung out of something, tumbling end over end and sinking as they go. */
  cards(x: number, y: number, count: number, opts: CardBurstOpts = {}): void {
    const tones = opts.tones ?? HOUSE_TONES;
    const speed = opts.speed ?? 170;
    const spread = opts.spread ?? Math.PI;
    const baseAngle = opts.angle ?? 0;
    const size = opts.size ?? 9;
    const life = opts.life ?? 560;
    const fall = opts.fall ?? 46;
    const depth = opts.depth ?? 6;

    const parts = Array.from({ length: count }, (_, i) => {
      const a = baseAngle + (Math.random() - 0.5) * spread * 2;
      return {
        cos: Math.cos(a), sin: Math.sin(a),
        v: speed * (0.45 + Math.random() * 0.9),
        s: size * (0.7 + Math.random() * 0.6),
        tumble: (Math.random() - 0.5) * 22,
        lean: Math.random() * TAU,
        suit: SUITS[i % SUITS.length],
        delay: Math.random() * 0.2,
      };
    });

    this.anim(depth, life, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const d = p.v * easeOut(lt) * (life / 1000);
        const ex = x + p.cos * d;
        const ey = y + p.sin * d + fall * lt * lt;
        const fade = 1 - lt * lt;
        fateCardLayered(
          g, this.tint, tones, ex, ey, p.lean + p.tumble * lt * 0.4,
          p.s * 0.72, p.s, Math.cos(p.lean + p.tumble * lt), 0.92 * fade,
          { face: opts.face, suit: p.suit, shadow: false },
        );
      }
    });
  }

  /** Chips flung clear of a payout, bouncing once off the floor. */
  chips(x: number, y: number, count: number, radius: number, depth = 6, color: number = FATE.gold): void {
    const parts = Array.from({ length: count }, () => {
      const a = Math.random() * TAU;
      return {
        cos: Math.cos(a), sin: Math.sin(a),
        v: radius * (1.1 + Math.random() * 1.4),
        r: 3 + Math.random() * 2.6,
        spin: (Math.random() - 0.5) * 14,
        delay: Math.random() * 0.2,
      };
    });
    this.anim(depth, 620, (g, t) => {
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const d = p.v * easeOut(lt);
        // One bounce: the arc dips, kicks, and settles.
        const hop = Math.abs(Math.sin(lt * Math.PI * 1.6)) * (1 - lt) * 22;
        fateChip(g, this.tint, x + p.cos * d, y + p.sin * d * 0.7 + 26 * lt * lt - hop,
          p.r, color, 1 - lt * lt, p.spin * lt);
      }
    });
  }

  /** Cards left face-down on the floor where something happened, then swept away. */
  litter(x: number, y: number, radius: number, depth = 1, tones: CardTones = HOUSE_TONES): void {
    const bits = Array.from({ length: 9 }, () => {
      const a = Math.random() * TAU;
      const d = Math.random() * radius * 0.85;
      return {
        x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7,
        ang: Math.random() * TAU,
        s: radius * (0.13 + Math.random() * 0.1),
      };
    });
    this.anim(depth, 2000, (g, t) => {
      const a = t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / 0.92;
      g.fillStyle(this.tint(FATE.shade), 0.28 * a);
      g.fillEllipse(x, y, radius * 1.5, radius * 0.9);
      for (const b of bits) {
        fateCardLayered(g, this.tint, tones, b.x, b.y, b.ang, b.s * 0.72, b.s, 1, 0.8 * a,
          { faceDown: true, shadow: false });
      }
    });
  }

  /**
   * The body of a payout: a rosette of cards fanning out of the point, holding, then flying
   * apart. Reads as a hand being thrown down rather than as a disc being scaled.
   */
  fan(x: number, y: number, radius: number, duration: number, depth = 6, tones: CardTones = HOUSE_TONES, face?: number): void {
    const leaves = Array.from({ length: 12 }, (_, i) => ({
      ang: (i / 12) * TAU,
      len: 0.62 + (i % 3) * 0.14,
      suit: SUITS[i % SUITS.length],
      delay: (i % 4) * 0.05,
    }));
    this.anim(depth, duration, (g, t) => {
      const fade = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
      for (const l of leaves) {
        const lt = Math.max(0, (t - l.delay) / (1 - l.delay));
        const d = radius * l.len * easeOut(Math.min(1, lt * 2.2));
        if (d < 2) continue;
        fateCardLayered(
          g, this.tint, tones,
          x + Math.cos(l.ang) * d, y + Math.sin(l.ang) * d,
          l.ang + Math.PI / 2, radius * 0.22, radius * 0.32,
          Math.cos(lt * 5 + l.ang), 0.92 * fade,
          { face, suit: l.suit, shadow: false },
        );
      }
      if (t < 0.4) {
        g.fillStyle(this.tint(FATE.ivory), (1 - t / 0.4) * 0.85);
        g.fillCircle(x, y, radius * 0.15);
      }
    });
  }

  /** White core + card fan + rings + flung cards + chips + litter. Fate's full detonation. */
  payout(x: number, y: number, radius: number, opts: DealtHandOpts = {}): void {
    const tones = opts.tones ?? HOUSE_TONES;
    const cardCount = opts.cards ?? Math.max(6, Math.round(radius / 12));
    const chipCount = opts.chips ?? Math.max(3, Math.round(radius / 16));
    const dur = opts.duration ?? Math.round(340 + radius * 1.2);
    const depth = opts.depth ?? 6;

    if (opts.litter !== false) this.litter(x, y, radius * 0.6, 1, tones);
    this.fan(x, y, radius * 0.75, dur, depth, tones, opts.face);
    this.flash(x, y, radius * 0.3, depth + 2, opts.face ?? FATE.gold);
    this.ring(x, y, radius * 0.2, radius * 1.05, opts.face ?? FATE.gold, Math.round(dur * 0.72), 4.5, depth);
    this.scene.time.delayedCall(80, () =>
      this.ring(x, y, radius * 0.15, radius * 1.3, FATE.mint, dur, 3, depth));
    this.cards(x, y, cardCount, {
      speed: radius * 2.1, size: 8 + radius / 26,
      life: Math.round(dur * 1.3), fall: radius * 0.6, depth, tones, face: opts.face,
    });
    this.chips(x, y, chipCount, radius * 0.9, depth, opts.face ?? FATE.gold);
    this.sparkle(x, y, Math.max(3, Math.round(radius / 18)), radius * 0.8, depth + 1);
  }

  /**
   * A dealt line: cards streaming from one point to another along the beam, each turning as it
   * flies. Used for hitscan cards and coin reflections, so a beam still looks dealt rather than
   * fired.
   */
  dealtBeam(
    x1: number, y1: number, x2: number, y2: number,
    color: number, depth = 9, tones: CardTones = HOUSE_TONES, width = 4,
  ): void {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    const steps = Phaser.Math.Clamp(Math.round(dist / 34), 2, 26);
    this.anim(depth, 260, (g, t) => {
      const fade = 1 - easeIn(t);
      g.lineStyle(width * 2.2, this.tint(color), 0.18 * fade);
      g.lineBetween(x1, y1, x2, y2);
      g.lineStyle(width * 0.7, this.tint(FATE.ivory), 0.8 * fade);
      g.lineBetween(x1, y1, x2, y2);
      for (let i = 0; i < steps; i++) {
        const f = i / (steps - 1 || 1);
        // A wave of cards runs down the line from the caster to the target.
        const local = Phaser.Math.Clamp(1 - Math.abs(t * 1.7 - f) * 3.2, 0, 1);
        if (local <= 0) continue;
        fateCardLayered(
          g, this.tint, tones, x1 + (x2 - x1) * f, y1 + (y2 - y1) * f,
          ang, 12 * local, 16 * local, Math.cos(t * 16 + i), 0.9 * local,
          { face: color, suit: SUITS[i % SUITS.length], shadow: false },
        );
      }
    });
    this.sparkle(x2, y2, 5, 18, depth + 1, color);
  }

  /**
   * Recoil flourish at the throwing hand: the played card leading, two ghosts of it trailing,
   * all three tumbling. `suit` is the played card's own pip, so the thing that leaves your hand
   * is visibly the thing that was sitting in your hand.
   */
  flick(
    x: number, y: number, angle: number, color: number,
    scale = 1, depth = 8, tones: CardTones = HOUSE_TONES, suit: Suit = 'spade',
  ): void {
    this.anim(depth, 170, (g, t) => {
      const fade = 1 - t;
      for (const s of [-1, 1, 0]) {
        const a = angle + s * 0.4;
        // The real card flies furthest and fastest; the flanking pair are its wake.
        const lead = s === 0 ? 1.5 : 1;
        const d = 16 * scale * (0.4 + t * 1.3) * lead;
        fateCardLayered(
          g, this.tint, tones,
          x + Math.cos(a) * d, y + Math.sin(a) * d, a,
          11 * scale * lead, 15 * scale * lead, Math.cos(t * 9 + s),
          (s === 0 ? 0.95 : 0.5) * fade,
          { face: color, suit, shadow: false },
        );
      }
      g.fillStyle(this.tint(FATE.ivory), 0.75 * fade);
      g.fillCircle(x, y, 4 * scale * (1 - t * 0.4));
    });
  }

  /**
   * A riffle: the whole deck springing from one hand to the other in an arc. This is Reroll's
   * signature — nothing else in the game shuffles, so it only ever means "new hand".
   */
  riffle(x: number, y: number, radius = 46, depth = 10, tones: CardTones = HOUSE_TONES): void {
    const n = 16;
    this.anim(depth, 520, (g, t) => {
      const fade = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      for (let i = 0; i < n; i++) {
        // Each card leaves on its own beat and arcs over the top.
        const lt = Phaser.Math.Clamp(t * 1.5 - (i / n) * 0.5, 0, 1);
        if (lt <= 0) continue;
        const a = Math.PI * (0.15 + lt * 0.7);
        const cx = x + Math.cos(Math.PI - a) * radius;
        const cy = y - Math.sin(a) * radius * 0.8 - 6;
        fateCardLayered(
          g, this.tint, tones, cx, cy, -a * 0.7 + 0.4, 13, 18,
          Math.cos(lt * 7 + i), 0.95 * fade,
          { suit: SUITS[i % SUITS.length], faceDown: i % 3 === 0, shadow: false },
        );
      }
    });
    this.sparkle(x, y - 24, 6, 34, depth + 1, FATE.mint);
  }

  /**
   * Inward-gathering wager: cards spiralling in toward a growing pot while a ring of chips
   * closes around it. `follow` lets it track a caster who can still move.
   */
  ante(
    x: number, y: number, radius: number, duration: number,
    follow?: () => { x: number; y: number } | null,
    depth = 6, tones: CardTones = HOUSE_TONES,
  ): void {
    const feeds = Array.from({ length: 10 }, (_, i) => ({
      ang: (i / 10) * TAU,
      spin: 0.7 + (i % 3) * 0.3,
      phase: i / 10,
      suit: SUITS[i % SUITS.length],
    }));
    this.anim(depth, duration, (g, t) => {
      const pos = follow?.() ?? null;
      const cx = pos ? pos.x : x;
      const cy = pos ? pos.y : y;

      for (const f of feeds) {
        const lt = (t * (1 + f.phase) + f.phase) % 1;
        const r = radius * (1 - easeIn(lt));
        const a = f.ang + t * f.spin * TAU;
        fateCardLayered(
          g, this.tint, tones, cx + Math.cos(a) * r, cy + Math.sin(a) * r,
          a + Math.PI / 2, 11 * (1 - lt * 0.4), 15 * (1 - lt * 0.4),
          Math.cos(lt * 9), 0.85 * (1 - lt * 0.5),
          { suit: f.suit, shadow: false },
        );
      }

      // The pot in the middle, growing as the ante builds.
      const pot = radius * (0.1 + easeIn(t) * 0.28);
      for (let i = 0; i < 4; i++) {
        fateChip(g, this.tint, cx, cy - i * 3 * easeIn(t), pot * 0.6, FATE.gold, 0.95, t * 2 + i);
      }
      g.lineStyle(2.4, this.tint(FATE.mint), 0.4 + 0.45 * easeIn(t));
      g.strokeCircle(cx, cy, radius * (1 - easeIn(t) * 0.5));
    });
  }

  /**
   * A die, seen slightly from above: an ivory body with a darker side face for depth, rounded
   * corners and the pips of `face`. `spin` (radians) turns it in the plane, and `tumble` (0–1)
   * squashes it as though it were rolling over an edge — so a thrown die reads as rolling, not
   * sliding. `rim` gilds the outline for a die held above the head.
   */
  static drawDie(
    g: Phaser.GameObjects.Graphics, tint: FateColorFn,
    x: number, y: number, size: number, face: number, spin: number,
    opts: { tumble?: number; alpha?: number; rim?: number; shadow?: boolean } = {},
  ): void {
    const alpha = opts.alpha ?? 1;
    const tumble = opts.tumble ?? 0;
    const h = size / 2;
    const sq = 1 - Math.abs(Math.sin(tumble * Math.PI)) * 0.35;
    const c = Math.cos(spin), sn = Math.sin(spin);
    const pt = (px: number, py: number) => ({ x: x + px * c - py * sq * sn, y: y + px * sn + py * sq * c });
    const rounded = (ox: number, oy: number, half: number) => {
      const r = half * 0.32;
      const out: { x: number; y: number }[] = [];
      const corners: [number, number, number][] = [
        [half - r, -half + r, -Math.PI / 2], [half - r, half - r, 0], [-half + r, half - r, Math.PI / 2], [-half + r, -half + r, Math.PI],
      ];
      for (const [cx, cy, a0] of corners) {
        for (let k = 0; k <= 4; k++) {
          const a = a0 + (k / 4) * (Math.PI / 2);
          out.push(pt(ox + cx + Math.cos(a) * r, oy + cy + Math.sin(a) * r));
        }
      }
      return out;
    };
    if (opts.shadow !== false) {
      g.fillStyle(tint(FATE.shade), 0.3 * alpha);
      g.fillEllipse(x, y + size * 0.78, size * 1.1, size * 0.32);
    }
    // Side face first (offset down), then the top face over it.
    g.fillStyle(tint(0xc9c2ae), alpha);
    fillPoly(g, rounded(0, size * 0.12, h));
    g.fillStyle(tint(FATE.ivory), alpha);
    fillPoly(g, rounded(0, 0, h));
    g.lineStyle(opts.rim ? 2 : 1.2, tint(opts.rim ?? FATE.ash), alpha * 0.9);
    const outline = rounded(0, 0, h);
    g.beginPath();
    g.moveTo(outline[0].x, outline[0].y);
    for (let i = 1; i < outline.length; i++) g.lineTo(outline[i].x, outline[i].y);
    g.closePath();
    g.strokePath();
    // Pips — a 1 is the classic single red pip, everything else is ink.
    const o = h * 0.5;
    const layouts: Record<number, [number, number][]> = {
      1: [[0, 0]],
      2: [[-o, -o], [o, o]],
      3: [[-o, -o], [0, 0], [o, o]],
      4: [[-o, -o], [o, -o], [-o, o], [o, o]],
      5: [[-o, -o], [o, -o], [0, 0], [-o, o], [o, o]],
      6: [[-o, -o], [o, -o], [-o, 0], [o, 0], [-o, o], [o, o]],
    };
    const pips = layouts[Phaser.Math.Clamp(Math.round(face), 1, 6)];
    g.fillStyle(tint(face === 1 ? FATE.blood : FATE.ink), alpha);
    for (const [px, py] of pips) {
      const p = pt(px, py);
      g.fillCircle(p.x, p.y, size * (face === 1 ? 0.15 : 0.1));
    }
    // Glint on the upper-left corner.
    const gl = pt(-h * 0.55, -h * 0.6);
    g.fillStyle(tint(FATE.white), alpha * 0.55);
    g.fillCircle(gl.x, gl.y, size * 0.07);
  }

  /**
   * A paper talisman (ofuda): a tall strip of yellowed paper with a red seal and an inked
   * sigil, its tail fluttering. `crack` (0–1) is how close it is to tearing — the strip
   * darkens and splits as the cursed fighter shoots at it.
   */
  static drawTalisman(
    g: Phaser.GameObjects.Graphics, tint: FateColorFn,
    x: number, y: number, heading: number, t: number, crack = 0, alpha = 1, scale = 1,
  ): void {
    const w = 11 * scale, h = 24 * scale;
    // A violet haze it carries everywhere — the curse itself.
    g.fillStyle(tint(FATE.curse), 0.16 * alpha);
    g.fillCircle(x, y, 20 * scale);
    const wob = Math.sin(t * 7) * 0.12;
    const a = heading + wob;
    g.fillStyle(tint(crack > 0.6 ? 0xb8a26a : 0xf1dc95), alpha);
    fillPoly(g, cardPoly(x, y, a, w, h, 1));
    // Red seal across the top third and an inked sigil down the middle.
    const ux = Math.cos(a + Math.PI / 2), uy = Math.sin(a + Math.PI / 2);
    const top = { x: x - ux * h * 0.28, y: y - uy * h * 0.28 };
    g.fillStyle(tint(FATE.blood), alpha);
    g.fillCircle(top.x, top.y, w * 0.34);
    g.lineStyle(1.3 * scale, tint(FATE.ink), alpha * 0.9);
    for (let i = 0; i < 3; i++) {
      const f = -0.02 + i * 0.16;
      const cx = x + ux * h * f, cy = y + uy * h * f;
      const px = Math.cos(a) * w * 0.3, py = Math.sin(a) * w * 0.3;
      g.lineBetween(cx - px, cy - py, cx + px, cy + py);
    }
    g.lineBetween(x - ux * h * 0.1, y - uy * h * 0.1, x + ux * h * 0.38, y + uy * h * 0.38);
    // Tail streamers that flutter behind.
    for (let k = -1; k <= 1; k += 2) {
      const bx = x + ux * h * 0.5 + Math.cos(a) * w * 0.25 * k;
      const by = y + uy * h * 0.5 + Math.sin(a) * w * 0.25 * k;
      const fl = Math.sin(t * 9 + k) * 4 * scale;
      g.lineStyle(1.4 * scale, tint(FATE.great), alpha * 0.8);
      g.lineBetween(bx, by, bx + ux * 7 * scale + Math.cos(a) * fl, by + uy * 7 * scale + Math.sin(a) * fl);
    }
    // Cracks spreading as it takes damage.
    if (crack > 0.05) {
      g.lineStyle(1.2 * scale, tint(FATE.shade), alpha * Math.min(1, crack * 1.4));
      const n = Math.ceil(crack * 3);
      for (let i = 0; i < n; i++) {
        const sx = x + Math.cos(a) * w * (0.5 - i * 0.3), sy = y + Math.sin(a) * w * (0.5 - i * 0.3);
        g.lineBetween(sx, sy, sx - Math.cos(a) * w * 0.4 + ux * h * 0.18, sy - Math.sin(a) * w * 0.4 + uy * h * 0.18);
      }
    }
  }

  /**
   * A coin hanging in the air, turning on its vertical axis. The perspective narrowing is what
   * makes it read as a coin at all — an un-turning gold disc is just a dot.
   */
  static drawCoin(
    g: Phaser.GameObjects.Graphics, tint: FateColorFn,
    x: number, y: number, r: number, t: number, alpha = 1, paired = false,
  ): void {
    const spin = Math.cos(t * 5);
    const narrow = Math.abs(spin);

    g.fillStyle(tint(FATE.shade), 0.3 * alpha);
    g.fillEllipse(x, y + r * 1.6, r * 1.6, r * 0.5);

    // Rim, then face, then the milled edge showing when it turns away.
    g.fillStyle(tint(FATE.brass), alpha);
    g.fillEllipse(x, y, r * 2 * Math.max(0.14, narrow), r * 2);
    g.fillStyle(tint(FATE.gold), alpha);
    g.fillEllipse(x, y, r * 1.62 * Math.max(0.1, narrow), r * 1.62);
    if (narrow > 0.4) {
      g.fillStyle(tint(spin > 0 ? FATE.blood : FATE.ink), alpha * 0.9);
      suitGlyph(g, spin > 0 ? 'heart' : 'spade', x, y, r * 0.5 * narrow);
    }
    g.fillStyle(tint(FATE.glint), alpha * 0.8);
    g.fillEllipse(x - r * 0.3 * narrow, y - r * 0.4, r * 0.4 * narrow, r * 0.7);

    if (paired) {
      // A paired coin is worth 4×, so it wears a ring of sparks to say so.
      for (let i = 0; i < 4; i++) {
        const a = t * 2.4 + (i / 4) * TAU;
        g.fillStyle(tint(FATE.mint), alpha * 0.85);
        g.fillCircle(x + Math.cos(a) * r * 2.1, y + Math.sin(a) * r * 2.1, 1.8);
      }
    }
  }

  /**
   * The All In wheel: a roulette head with alternating red/black pockets, a ball riding the rim
   * and a ring that tightens as the bet comes due. `armed` swaps the whole thing to the
   * Cocky-curse red, because that version is wagering the entire health bar.
   */
  static drawWheel(
    g: Phaser.GameObjects.Graphics, tint: FateColorFn,
    x: number, y: number, r: number, t: number, ready: number, cocky: boolean, alpha = 1,
  ): void {
    const spin = t * (1 + ready * 4);
    const pockets = 16;

    g.fillStyle(tint(FATE.shade), 0.4 * alpha);
    g.fillCircle(x, y, r);
    for (let i = 0; i < pockets; i++) {
      const a0 = spin + (i / pockets) * TAU;
      const a1 = spin + ((i + 1) / pockets) * TAU;
      g.fillStyle(tint(i % 2 === 0 ? FATE.blood : FATE.ink), 0.85 * alpha);
      g.beginPath();
      g.moveTo(x, y);
      g.arc(x, y, r, a0, a1, false);
      g.closePath();
      g.fillPath();
    }
    // Hub and frets.
    g.fillStyle(tint(FATE.brass), alpha);
    g.fillCircle(x, y, r * 0.32);
    g.fillStyle(tint(FATE.gold), alpha);
    g.fillCircle(x, y, r * 0.2);
    g.lineStyle(2.4, tint(cocky ? FATE.blood : FATE.gold), 0.95 * alpha);
    g.strokeCircle(x, y, r);

    // The ball, running the rim faster the closer the wager is to resolving.
    const ba = -t * (4 + ready * 9);
    g.fillStyle(tint(FATE.ivory), alpha);
    g.fillCircle(x + Math.cos(ba) * r * 0.84, y + Math.sin(ba) * r * 0.84, r * 0.11);

    // Countdown ring closing in on the wheel.
    g.lineStyle(3, tint(cocky ? FATE.blood : FATE.mint), (0.35 + ready * 0.5) * alpha);
    g.beginPath();
    g.arc(x, y, r * 1.18, -Math.PI / 2, -Math.PI / 2 + TAU * Phaser.Math.Clamp(ready, 0, 1), false);
    g.strokePath();
  }

  /**
   * A tumbling card in flight — boomerangs, bombs and snowballs are all just cards with
   * different faces, which is exactly the read this element wants.
   */
  static drawFlyingCard(
    g: Phaser.GameObjects.Graphics, tint: FateColorFn, tones: CardTones,
    x: number, y: number, heading: number, size: number, t: number, face: number, suit: Suit, alpha = 1,
  ): void {
    g.fillStyle(tint(face), 0.18 * alpha);
    g.fillCircle(x, y, size * 1.5);
    fateCardLayered(g, tint, tones, x, y, heading, size * 0.74, size, Math.cos(t * 9), alpha,
      { face, suit });
  }

  /**
   * A curse bullet: a card sealed shut with a curse sigil, trailing violet smoke. Sealed, not
   * blank, because the whole point is that the player cannot see what is coming.
   */
  static drawCurseBullet(
    g: Phaser.GameObjects.Graphics, tint: FateColorFn,
    x: number, y: number, heading: number, t: number,
  ): void {
    g.fillStyle(tint(FATE.curse), 0.22);
    g.fillCircle(x, y, 13);
    fateCardLayered(g, tint, TAROT_TONES, x, y, heading, 9, 13, Math.cos(t * 7), 0.95,
      { faceDown: true, shadow: false });
    // Sigil: a slowly turning cross of slivers over the sealed back.
    for (let i = 0; i < 3; i++) {
      const a = t * 1.8 + (i / 3) * Math.PI;
      g.fillStyle(tint(FATE.great), 0.9);
      fillPoly(g, cardPoly(x, y, a, 11, 1.4, 1));
    }
  }
}

// ── FateAura ──────────────────────────────────────────────────────────────

export type FateAuraStyle =
  | 'buff'     // Buff card: suits orbiting on a rising spiral
  | 'lucky'    // Enchanted hand: gold sparks and a gilt ring
  | 'tarot'    // Greatly enchanted: the Tarot ring, magenta and unmistakable
  | 'poison';  // Infect: a sickly drip clinging to the victim

/**
 * A persistent field riding on a fighter. One Graphics, driven by whoever owns it.
 *
 * The four styles differ in *shape*: buff climbs, lucky glitters, tarot rotates a sealed ring,
 * poison sags and drips. Two can be up at once, so they must stay distinguishable.
 */
export class FateAura {
  private g: Phaser.GameObjects.Graphics;
  private t = 0;
  private intensity = 1;

  constructor(
    scene: Phaser.Scene,
    private tint: FateColorFn,
    private style: FateAuraStyle,
    private radius: number,
    depth = 3,
  ) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  setIntensity(v: number): void { this.intensity = v; }

  update(delta: number, x: number, y: number, alpha = 1): void {
    if (!this.g.active) return;
    this.t += delta / 1000;
    const g = this.g;
    g.clear();
    if (alpha <= 0.02) return;
    const k = this.intensity;
    const r = this.radius;

    switch (this.style) {
      case 'buff': {
        g.fillStyle(this.tint(FATE.enchant), 0.1 * k * alpha);
        g.fillCircle(x, y, r);
        // Suits climbing a spiral around the body — a buff that visibly lifts you.
        for (let i = 0; i < 6; i++) {
          const p = (this.t * 0.7 + i / 6) % 1;
          const a = this.t * 2 + (i / 6) * TAU;
          const lift = (p - 0.5) * r * 1.7;
          const wide = Math.cos(a) * r * 0.75;
          g.fillStyle(this.tint(i % 2 === 0 ? FATE.enchant : FATE.mint), 0.85 * alpha * (1 - Math.abs(p - 0.5) * 1.4));
          suitGlyph(g, SUITS[i % SUITS.length], x + wide, y - lift, 4.4 * k);
        }
        break;
      }
      case 'lucky': {
        // A gilt ring with chips seated on it — the tell that the next card is worth double.
        g.lineStyle(2, this.tint(FATE.gold), (0.4 + 0.25 * Math.sin(this.t * 5)) * alpha);
        g.strokeCircle(x, y, r * (0.96 + 0.04 * Math.sin(this.t * 4)));
        for (let i = 0; i < 5; i++) {
          const a = this.t * 1.4 + (i / 5) * TAU;
          fateChip(g, this.tint, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6, 3.4, FATE.gold, 0.9 * alpha, a);
        }
        break;
      }
      case 'tarot': {
        // A sealed ring turning both ways at once: this card is loaded, and it will cost you.
        g.fillStyle(this.tint(FATE.great), 0.12 * alpha);
        g.fillCircle(x, y, r * 1.1);
        for (const [dir, col] of [[1, FATE.great], [-1, FATE.curse]] as const) {
          for (let i = 0; i < 6; i++) {
            const a = dir * this.t * 1.6 + (i / 6) * TAU;
            g.fillStyle(this.tint(col), 0.8 * alpha);
            fillPoly(g, cardPoly(
              x + Math.cos(a) * r * (dir > 0 ? 1 : 0.72),
              y + Math.sin(a) * r * (dir > 0 ? 1 : 0.72),
              a + Math.PI / 2, 4, 11, 1,
            ));
          }
        }
        break;
      }
      case 'poison': {
        // Sags and drips, so a poisoned fighter is readable between ticks rather than only on one.
        g.fillStyle(this.tint(0x55cc55), 0.18 * alpha);
        g.fillCircle(x, y, r * 0.9);
        for (let i = 0; i < 5; i++) {
          const p = (this.t * 0.9 + i / 5) % 1;
          const ox = Math.sin(i * 2.3) * r * 0.6;
          g.fillStyle(this.tint(0x77dd55), (1 - p) * 0.8 * alpha);
          g.fillEllipse(x + ox, y + r * 0.3 + p * r * 0.9, 3.4 * (1 - p * 0.5), 6 * (1 - p * 0.4));
        }
        break;
      }
    }
  }

  destroy(): void { this.g.destroy(); }
}

// ── FateAvatar ────────────────────────────────────────────────────────────

/** Concentric discs of one chip ball hand, outermost first. */
const FATE_AVATAR: AvatarSpec = {
  hands: [
    { r: 10, color: FATE.teal, alpha: 0.28 },
    { r: 6.6, color: FATE.jade, alpha: 0.92 },
    { r: 3.6, color: FATE.mint, alpha: 1 },
    { r: 1.4, color: FATE.ivory, alpha: 1, ox: -2, oy: -2 },
  ],
  eyeWhite: FATE.bone,
  eyePupil: FATE.ink,
  // A dealer's hands are quick and precise — a fast snap, not much smear.
  squash: { div: 15, x: 0.4, y: 0.2 },
};

/**
 * The fate character rig: a plain jade orb (the baked `elem-fate` texture), two chip ball
 * hands, a pair of eyes, and a fan of three cards worn like a crown, each one turning on its
 * own beat. The fan is the only accessory; the body alone says "fate".
 *
 * Mastery enhances the fan rather than adding to it: the cards grow and lift in a gold halo,
 * the eyes go gold, the hands gain a gilded rim and wider glow, and the under-glow intensifies.
 */
export class FateAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = fateMaster;
  private fx: FateFx;
  private tones: CardTones;

  constructor(scene: Phaser.Scene, tint: FateColorFn, tones: CardTones = HOUSE_TONES, depth = 6) {
    super(scene, tint, depth, FATE_AVATAR);
    this.fx = new FateFx(scene, tint);
    this.tones = tones;
    if (tones !== HOUSE_TONES) {
      this.forEachHandLayer(1, (shell) => shell.setFillStyle(this.tint(0x5f7d9e), 0.92));
      this.forEachHandLayer(2, (core) => core.setFillStyle(this.tint(tones.stock), 1));
    }
  }

  /**
   * Mastery tell — gold eyes and a gilded rim with a wider glow on each hand; `drawExtras`
   * enlarges the fan, lights it gold, gilds the knuckle chips and tumbles two golden dice over
   * the head; `drawGlow` lays a gold-rimmed table with a ring of chips underfoot. Shape changes, not just brighter tints — a tint alone
   * vanishes at gameplay zoom.
   */
  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? FATE.gold : FATE.bone);
    this.forEachHandLayer(0, (halo) => {
      halo.setRadius(on ? 13.5 : 10);
      halo.setFillStyle(this.tint(on ? FATE.gold : FATE.teal), on ? 0.28 : 0.28);
    });
    this.forEachHandLayer(1, (shell) => {
      if (on) shell.setStrokeStyle(1.7, this.tint(FATE.gold), 0.95);
      else shell.setStrokeStyle();
    });
  }

  /** Fast-moving hands shed cards. */
  protected emitTrail(x: number, y: number): void {
    this.fx.cards(x, y, 1, { speed: 16, size: 7, life: 520, fall: 26, depth: 5, tones: this.tones });
  }

  /** Holding a hand of cards close to the chest, the way you would read one. */
  protected extraHoldPose(hold: ArmHold, side: number, idle: ArmPose): ArmPose | null {
    if (hold !== 'brace') return null;
    return {
      ang: this.facing + side * 1.1,
      dist: 19 + Math.sin(this.t * 3 + side) * 2,
      scale: idle.scale * 1.1,
    };
  }

  /** A soft felt-green glow pooled under the character. */
  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const k = this.intensity * (this.mastered ? 1.15 : 1);
    g.fillStyle(this.tint(this.mastered ? FATE.jade : FATE.teal), a * (this.mastered ? 0.3 : 0.24) * k);
    g.fillCircle(x, y, 28 * k);
    g.fillStyle(this.tint(FATE.felt), a * 0.28 * k);
    g.fillEllipse(x, y + 8, 38 * k, 14 * k);
    if (this.mastered) {
      // The high-roller's table: a gold-rimmed felt oval and a ring of stacked chips round it.
      g.lineStyle(2, this.tint(FATE.gold), a * 0.75);
      g.strokeEllipse(x, y + 10, 66, 22);
      const chips = [FATE.blood, FATE.gold, FATE.ink, FATE.jade, FATE.enchant, FATE.gold];
      for (let i = 0; i < chips.length; i++) {
        const ang = this.t * 0.6 + (i / chips.length) * TAU;
        fateChip(g, this.tint, x + Math.cos(ang) * 33, y + 10 + Math.sin(ang) * 11, 3.2, chips[i], a * 1.2, this.t * 2 + i);
      }
    }
  }

  /**
   * The dealer's orb: a faint harlequin lattice over the lower half and a little suit pin
   * under the face. Mastered, the lattice is gilt and the pin becomes a gold spade.
   */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const m = this.mastered;
    g.lineStyle(0.8, this.tint(m ? FATE.gold : FATE.felt), (m ? 0.6 : 0.45) * alpha);
    for (let i = -3; i <= 3; i++) {
      const ox = i * 6;
      // Diagonals clipped to a lens across the lower body.
      g.beginPath(); g.moveTo(x + ox - 6, y + 4); g.lineTo(x + ox + 6, y + 16); g.strokePath();
      g.beginPath(); g.moveTo(x + ox + 6, y + 4); g.lineTo(x + ox - 6, y + 16); g.strokePath();
    }
    // Lattice diamonds pick up one red pip each.
    for (let i = -2; i <= 2; i++) {
      g.fillStyle(this.tint(i % 2 === 0 ? FATE.blood : FATE.ink), 0.55 * alpha);
      g.fillCircle(x + i * 6, y + 10, 1);
    }
    g.fillStyle(this.tint(FATE.shade), 0.6 * alpha);
    suitGlyph(g, 'spade', x, y + 6.5, m ? 3.6 : 3);
    g.fillStyle(this.tint(m ? FATE.gold : FATE.bone), alpha);
    suitGlyph(g, 'spade', x, y + 6, m ? 3.2 : 2.6);
  }

  /**
   * The crown: a fan of three cards held above the head, each turning on its own beat so the
   * hand always looks live. Rooted at y - 9 so the fan sits on the crown above the eyes, and drawn over
   * the sprite so their faces show instead of only their dark edges clearing the body.
   * Mastered, the fan is larger and sits in a gold halo.
   */
  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void alpha;
    const m = this.mastered;
    // Low enough that the fan sits on the crown below the health bar, which hides anything
    // drawn above about y - 30.
    const rootY = y - 9;
    const count = 3;
    const scale = m ? 1.15 : 1;
    const spread = 0.55;

    if (m) {
      g.fillStyle(this.tint(FATE.gold), 0.24 * a);
      g.fillEllipse(x, rootY - 12 * this.intensity, 44, 22);
    }
    for (let i = 0; i < count; i++) {
      const side = (i - (count - 1) / 2) / Math.max(1, (count - 1) / 2);
      const lean = side * spread + Math.sin(this.t * 1.6 + i) * 0.05;
      const lift = 12 * this.intensity * scale * (1 - Math.abs(side) * 0.12);
      const cx = x + Math.sin(lean) * lift * 1.3;
      const cy = rootY - Math.cos(lean) * lift;
      fateCardLayered(
        g, this.tint, this.tones, cx, cy, lean,
        12 * scale, 17 * scale,
        // Each card in the fan turns on its own phase — a static fan reads as a paper hat.
        Math.cos(this.t * 1.6 + i * 1.4), a * 0.95,
        { suit: SUITS[i % SUITS.length], shadow: false },
      );
    }

    // A chip rolling round each hand's knuckles.
    for (let i = 0; i < 2; i++) {
      const ang = this.t * (i === 0 ? 2.6 : -2.6) + i;
      fateChip(g, this.tint, this.armX[i] + Math.cos(ang) * 8, this.armY[i] + Math.sin(ang) * 8, 2.6,
        m ? FATE.gold : (i === 0 ? FATE.blood : FATE.ink), alpha, this.t * 3);
    }

    // Mastery regalia: a pair of golden dice tumbling over the head, above the health bar.
    if (m) {
      for (let i = 0; i < 2; i++) {
        const p = this.t * 1.3 + i * Math.PI;
        const dx = x + Math.cos(p) * 13, dy = y - 50 + Math.sin(p * 2) * 2.5;
        this.die(g, dx, dy, 5.4, this.t * (i === 0 ? 1.8 : -2.1), 1 + ((Math.floor(this.t * 1.5) + i * 3) % 6), alpha);
      }
    }
  }

  /** A gilt die, rotated, with real pip layouts. */
  private die(g: Phaser.GameObjects.Graphics, cx: number, cy: number, half: number, rot: number, face: number, alpha: number): void {
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const at = (lx: number, ly: number) => ({ x: cx + lx * cos - ly * sin, y: cy + lx * sin + ly * cos });
    const corners = [at(-half, -half), at(half, -half), at(half, half), at(-half, half)];
    g.fillStyle(this.tint(FATE.gold), 0.3 * alpha);
    g.fillCircle(cx, cy, half * 2);
    g.fillStyle(this.tint(FATE.brass), alpha);
    g.fillPoints(corners.map((c) => new Phaser.Math.Vector2(c.x + 0.8, c.y + 1)), true);
    g.fillStyle(this.tint(FATE.gold), alpha);
    g.fillPoints(corners.map((c) => new Phaser.Math.Vector2(c.x, c.y)), true);
    g.lineStyle(1, this.tint(FATE.glint), 0.9 * alpha);
    g.strokePoints(corners.map((c) => new Phaser.Math.Vector2(c.x, c.y)), true);
    const q = half * 0.5;
    const layouts: Record<number, [number, number][]> = {
      1: [[0, 0]], 2: [[-q, -q], [q, q]], 3: [[-q, -q], [0, 0], [q, q]],
      4: [[-q, -q], [q, -q], [-q, q], [q, q]], 5: [[-q, -q], [q, -q], [0, 0], [-q, q], [q, q]],
      6: [[-q, -q], [q, -q], [-q, 0], [q, 0], [-q, q], [q, q]],
    };
    g.fillStyle(this.tint(FATE.ink), alpha);
    for (const [lx, ly] of layouts[face] ?? layouts[1]) {
      const p = at(lx, ly);
      g.fillCircle(p.x, p.y, half * 0.17);
    }
  }
}
