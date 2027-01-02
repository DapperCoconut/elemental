import Phaser from 'phaser';
import {
  AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut,
} from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { justiceMaster } from './mastery/Looks2';

/**
 * Everything Justice draws: the character rig (a wreathed spearman on the ground, winged in the air,
 * and the red Executioner), the persistent world objects, and the one-shot effects.
 *
 * Gold on the ground, white in the air, and one blue that always means Willpower. Every colour goes
 * through the owner's mapper: a skin remaps these keys, and Executioner turns the golds red with
 * {@link executionerTint}.
 */

export type JusticeColorFn = ColorFn;

export type { ArmGesture, ArmHold } from './ElementVisuals';

export const JUS = {
  /** Deep shadow under gilt — the outline colour for anything metal. */
  umber: 0x2b2010,
  bronze: 0x7d5f22,
  gold: 0xc9a13a,
  bright: 0xf0d68a,
  pale: 0xfff3cf,
  white: 0xffffff,
  /** Coliseum stone. */
  marble: 0xe6e1d2,
  stone: 0x9c9382,
  stoneDark: 0x5d564a,
  /** Willpower blue: Sheer Will, blue flame, reinforced evidence, Testament. */
  will: 0x2f7bff,
  willPale: 0xa8ccff,
  willDeep: 0x0b2a6b,
  /** Pillar of Flame. */
  flame: 0xff7a1f,
  flameCore: 0xffd24a,
  flameDeep: 0x8e2a05,
  /** The verdict itself. */
  damned: 0xff3344,
} as const;

const EXECUTIONER: Record<number, number> = {
  [JUS.umber]: 0x16040a, [JUS.bronze]: 0x4a0a14, [JUS.gold]: 0xb3142a, [JUS.bright]: 0xff4a3c,
  [JUS.pale]: 0xffb09a, [JUS.white]: 0xffe6dc, [JUS.marble]: 0x7d1d2a,
};
/** The palette of the angel of death: every gold runs red, the blues stay blue. */
export function executionerTint(tint: JusticeColorFn): JusticeColorFn {
  return (base) => EXECUTIONER[base] ?? tint(base);
}

const pt = (x: number, y: number): Phaser.Geom.Point => new Phaser.Geom.Point(x, y);

// ── Primitives ────────────────────────────────────────────────────────────

/**
 * The spear: a dark haft bound in gold, a round collar, and a long ridged leaf blade with one lit
 * face and one shaded. Drawn butt-first from `(cx, cy)` along `angle`. `lit` 0–1 runs Willpower
 * down the blade (Will Strike).
 */
export function spearShape(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn,
  cx: number, cy: number, angle: number, len: number, alpha = 1, scale = 1, lit = 0,
): void {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const at = (d: number, off = 0) => pt(cx + cos * d - sin * off, cy + sin * d + cos * off);
  const blade = Math.min(len * 0.46, 27 * scale);
  const shaft = len - blade;
  const w = 1.7 * scale;

  g.fillStyle(tint(JUS.umber), alpha);
  g.fillPoints([at(0, -w - 0.8), at(shaft, -w - 0.8), at(shaft, w + 0.8), at(0, w + 0.8)], true);
  g.fillStyle(tint(JUS.bronze), alpha);
  g.fillPoints([at(0.6, -w), at(shaft, -w), at(shaft, w * 0.5), at(0.6, w * 0.5)], true);
  g.fillStyle(tint(JUS.gold), alpha);
  for (const f of [0.02, 0.5, 0.58]) {
    const d = shaft * f;
    g.fillPoints([at(d, -w - 0.9), at(d + 2.4 * scale, -w - 0.9), at(d + 2.4 * scale, w + 0.9), at(d, w + 0.9)], true);
  }

  const bw = 5.2 * scale;
  const side = (s: number, k = 1) => [
    at(shaft - 1 * scale), at(shaft + blade * 0.1, s * bw * 0.62 * k), at(shaft + blade * 0.32, s * bw * k),
    at(shaft + blade * 0.62, s * bw * 0.66 * k), at(len + (k > 1 ? 2.4 * scale : 0)),
  ];
  if (lit > 0) {
    g.fillStyle(tint(JUS.will), alpha * 0.45 * lit);
    g.fillPoints([...side(-1, 2.1), ...side(1, 2.1).reverse()], true);
  }
  g.fillStyle(tint(JUS.umber), alpha);
  g.fillPoints([...side(-1, 1.28), ...side(1, 1.28).reverse()], true);
  g.fillStyle(tint(lit > 0.5 ? JUS.willPale : JUS.pale), alpha);
  g.fillPoints(side(-1), true);
  g.fillStyle(tint(lit > 0.5 ? JUS.will : JUS.gold), alpha);
  g.fillPoints(side(1), true);
  g.lineStyle(1.1 * scale, tint(JUS.white), alpha * 0.9);
  const r0 = at(shaft + 1 * scale), r1 = at(len - 1.5 * scale);
  g.lineBetween(r0.x, r0.y, r1.x, r1.y);
  const c = at(shaft - 1.5 * scale);
  g.fillStyle(tint(JUS.umber), alpha); g.fillCircle(c.x, c.y, 3.9 * scale);
  g.fillStyle(tint(JUS.bright), alpha); g.fillCircle(c.x, c.y, 3 * scale);
  g.fillStyle(tint(lit > 0 ? JUS.will : JUS.white), alpha); g.fillCircle(c.x, c.y, 1.4 * scale);
}

/** Light torn off behind something fast: a long tapered streak ending at `(x, y)`. */
export function lightStreak(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn,
  x: number, y: number, angle: number, len: number, w: number, alpha = 1, blue = false,
): void {
  const c = Math.cos(angle), s = Math.sin(angle);
  const layer = (color: number, a: number, k: number, l: number) => {
    g.fillStyle(tint(color), a * alpha);
    g.fillPoints([pt(x - s * w * k, y + c * w * k), pt(x + s * w * k, y - c * w * k), pt(x - c * len * l, y - s * len * l)], true);
  };
  layer(blue ? JUS.will : JUS.gold, 0.28, 1, 1);
  layer(blue ? JUS.willPale : JUS.bright, 0.45, 0.6, 0.72);
  layer(JUS.white, 0.8, 0.25, 0.45);
}

/**
 * An axe: a stubby haft and a broad crescent bit swept off one side of it.
 *
 * Same contract as {@link spearShape} — drawn head-first from `(cx, cy)` along `angle`, so the
 * caller positions the butt. The bit is deliberately off-axis: a spear is a line and an axe is
 * a weight on the end of a stick, and the silhouette has to say which one you are holding.
 */
export function axeShape(
  g: Phaser.GameObjects.Graphics,
  tint: JusticeColorFn,
  cx: number, cy: number,
  angle: number, len: number,
  alpha = 1,
  scale = 1,
): void {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const px = -sin, py = cos;
  const at = (d: number, off = 0) => ({ x: cx + cos * d + px * off, y: cy + sin * d + py * off });

  // Haft.
  const haftW = 2.4 * scale;
  const shaft = len * 0.74;
  const a = at(0, -haftW), b = at(shaft, -haftW), c = at(shaft, haftW), d = at(0, haftW);
  g.fillStyle(tint(JUS.bronze), alpha);
  g.fillPoints([a, b, c, d].map((p) => new Phaser.Geom.Point(p.x, p.y)), true);
  g.lineStyle(haftW * 0.5, tint(JUS.bright), alpha * 0.55);
  const h0 = at(0, -haftW * 0.4), h1 = at(shaft, -haftW * 0.4);
  g.lineBetween(h0.x, h0.y, h1.x, h1.y);

  // Bit — a crescent hung off the head, drawn as a fan of quads so the edge curves.
  const root = at(shaft - 3 * scale);
  const segs = 7;
  const reach = 13 * scale;
  const drop = 15 * scale;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    // A quarter turn of edge, biting forward at the top and hanging back at the heel.
    const sweep = -Math.PI * 0.42 + f * Math.PI * 0.84;
    pts.push(at(shaft - 3 * scale + Math.cos(sweep) * drop, -reach - Math.sin(sweep) * 3 * scale));
  }
  g.fillStyle(tint(JUS.stone), alpha);
  for (let i = 0; i < segs; i++) {
    g.fillTriangle(root.x, root.y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
  }
  // Lit edge along the outside of the crescent, and a gilt cheek where it meets the haft.
  g.lineStyle(2.2 * scale, tint(JUS.pale), alpha * 0.95);
  for (let i = 0; i < segs; i++) g.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
  g.fillStyle(tint(JUS.gold), alpha);
  g.fillCircle(root.x, root.y, 3.4 * scale);
  const butt = at(-2 * scale);
  g.fillStyle(tint(JUS.gold), alpha * 0.9);
  g.fillCircle(butt.x, butt.y, 2.4 * scale);
}

/**
 * A row of electrified holy spikes standing off a wall.
 *
 * `(x, y)` is the midpoint of the wall face, `nx`/`ny` the inward normal the spikes point
 * along, and `span` how much wall to cover. Every third spike carries an arc of charge across
 * to its neighbour, which is the whole tell that touching them is going to cost something.
 */
export function holySpikes(
  g: Phaser.GameObjects.Graphics,
  tint: JusticeColorFn,
  o: {
    x: number; y: number; vertical: boolean; span: number;
    nx: number; ny: number;
    /** Seconds, for the charge arcs. */
    t: number;
    alpha?: number;
  },
): void {
  const { x, y, vertical, span, nx, ny, t } = o;
  const alpha = o.alpha ?? 1;
  const step = 26;
  const n = Math.max(2, Math.round(span / step));
  const tips: { x: number; y: number }[] = [];

  for (let i = 0; i <= n; i++) {
    const f = i / n - 0.5;
    const bx = vertical ? x : x + f * span;
    const by = vertical ? y + f * span : y;
    // Alternating lengths, so the row reads as iron teeth rather than a comb.
    const len = (i % 2 === 0 ? 15 : 10) * (1 + 0.08 * Math.sin(t * 3 + i));
    const half = 5.5;
    const tipX = bx + nx * len;
    const tipY = by + ny * len;
    // Base is broad along the wall, tip is a point off it.
    const px = vertical ? 0 : 1, py = vertical ? 1 : 0;
    g.fillStyle(tint(JUS.stoneDark), 0.95 * alpha);
    g.fillTriangle(bx - px * half, by - py * half, bx + px * half, by + py * half, tipX, tipY);
    g.fillStyle(tint(JUS.stone), 0.9 * alpha);
    g.fillTriangle(bx - px * half * 0.5, by - py * half * 0.5, bx + px * half * 0.3, by + py * half * 0.3, tipX, tipY);
    g.fillStyle(tint(JUS.pale), (0.6 + 0.4 * Math.sin(t * 7 + i * 1.3)) * alpha);
    g.fillCircle(tipX, tipY, 2.1);
    tips.push({ x: tipX, y: tipY });
  }

  // Charge crawling between the tips — three live arcs at a time, walking along the row.
  const lit = Math.floor(t * 6);
  for (let k = 0; k < 3; k++) {
    const i = (lit + k * Math.max(1, Math.floor(n / 3))) % n;
    const a = tips[i], b = tips[i + 1];
    if (!a || !b) continue;
    const mx = (a.x + b.x) / 2 + (Math.random() - 0.5) * 6;
    const my = (a.y + b.y) / 2 + (Math.random() - 0.5) * 6;
    g.lineStyle(1.8, tint(JUS.willPale), 0.85 * alpha);
    g.lineBetween(a.x, a.y, mx, my);
    g.lineBetween(mx, my, b.x, b.y);
    g.fillStyle(tint(JUS.white), 0.7 * alpha);
    g.fillCircle(mx, my, 1.6);
  }
}

/**
 * A run of interlocking chain links between two points. Alternating links are drawn
 * edge-on (a short bar) so the run reads as a twisted chain rather than a string of beads.
 */
export function chainRun(
  g: Phaser.GameObjects.Graphics,
  tint: JusticeColorFn,
  x1: number, y1: number, x2: number, y2: number,
  alpha = 1,
  linkLen = 11,
  thick = 2.2,
  sag = 0,
): void {
  const dx = x2 - x1, dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;
  const n = Math.max(1, Math.round(dist / linkLen));
  const ang = Math.atan2(dy, dx);
  const px = -Math.sin(ang), py = Math.cos(ang);

  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    // Catenary-ish droop, strongest at the middle of the run.
    const droop = sag * Math.sin(t * Math.PI);
    const cx = x1 + dx * t + px * droop;
    const cy = y1 + dy * t + py * droop;
    const flat = i % 2 === 0;
    g.lineStyle(thick, tint(JUS.umber), alpha);
    if (flat) g.strokeEllipse(cx, cy, linkLen * 0.95, thick * 2.6);
    else g.strokeEllipse(cx, cy, linkLen * 0.45, thick * 3.4);
    g.lineStyle(thick * 0.5, tint(JUS.gold), alpha);
    if (flat) g.strokeEllipse(cx, cy - thick * 0.4, linkLen * 0.9, thick * 2.2);
    else g.strokeEllipse(cx - thick * 0.3, cy, linkLen * 0.4, thick * 3);
  }
}

/**
 * A padlock — the tell that a chain is a *sentence* and not just a rope. Drawn upright
 * regardless of the chain's angle, because a lock hangs.
 */
export function padlock(
  g: Phaser.GameObjects.Graphics,
  tint: JusticeColorFn,
  x: number, y: number, r: number, alpha = 1,
): void {
  g.lineStyle(r * 0.34, tint(JUS.bronze), alpha);
  g.beginPath();
  g.arc(x, y - r * 0.55, r * 0.5, Math.PI, 0);
  g.strokePath();
  g.fillStyle(tint(JUS.gold), alpha);
  g.fillRoundedRect(x - r * 0.75, y - r * 0.35, r * 1.5, r * 1.35, r * 0.28);
  g.fillStyle(tint(JUS.umber), alpha);
  g.fillCircle(x, y + r * 0.25, r * 0.24);
}

/**
 * The grapple head on the leading end of a live chain: two swept barbs and a bright tip.
 * Drawn pointing along `angle`, so the caller passes the chain's own heading.
 */
export function chainHead(
  g: Phaser.GameObjects.Graphics,
  tint: JusticeColorFn,
  x: number, y: number, angle: number, alpha = 1,
): void {
  g.fillStyle(tint(JUS.gold), alpha);
  for (let i = -1; i <= 1; i += 2) {
    const a = angle + i * 0.8;
    g.fillTriangle(
      x, y,
      x - Math.cos(a) * 12, y - Math.sin(a) * 12,
      x - Math.cos(angle) * 9, y - Math.sin(angle) * 9,
    );
  }
  g.fillStyle(tint(JUS.pale), alpha);
  g.fillCircle(x, y, 3);
}

/**
 * A ripped-out arena wall on its way across the map: two-tone masonry with courses cut along
 * its length and dust boiling off the leading face. `(x, y)` is the centre of the slab and
 * `nx`/`ny` is the direction of travel, which is the only thing that says which face is leading.
 */
export function wallSlab(
  g: Phaser.GameObjects.Graphics,
  tint: JusticeColorFn,
  o: {
    x: number; y: number; vertical: boolean;
    span: number; thick: number;
    nx: number; ny: number;
    /** Seconds, for the dust shimmer. */
    t: number;
  },
): void {
  const { x, y, vertical, span, thick, nx, ny, t } = o;
  const halfLen = span / 2;

  g.fillStyle(tint(JUS.stoneDark), 0.95);
  if (vertical) g.fillRect(x - thick / 2, y - halfLen, thick, span);
  else g.fillRect(x - halfLen, y - thick / 2, span, thick);
  g.fillStyle(tint(JUS.stone), 0.95);
  if (vertical) g.fillRect(x - thick / 2, y - halfLen, thick * 0.55, span);
  else g.fillRect(x - halfLen, y - thick / 2, span, thick * 0.55);

  // Masonry courses along its length, so a slab this big isn't a flat bar.
  g.lineStyle(1.2, tint(JUS.stoneDark), 0.8);
  const courses = Math.round(span / 34);
  for (let i = 1; i < courses; i++) {
    const f = -halfLen + (i / courses) * span;
    if (vertical) g.lineBetween(x - thick / 2, y + f, x + thick / 2, y + f);
    else g.lineBetween(x + f, y - thick / 2, x + f, y + thick / 2);
  }
  // Dust boiling off the leading face.
  g.fillStyle(tint(JUS.stone), 0.2 + 0.08 * Math.sin(t * 12));
  if (vertical) g.fillRect(x + nx * thick * 0.6, y - halfLen, 10, span);
  else g.fillRect(x - halfLen, y + ny * thick * 0.6, span, 10);
}

/** Balance scales, as a mark: a post, a beam that tips by `tilt` radians, and two hanging pans. */
export function scalesMark(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn, x: number, y: number, r: number, tilt = 0, alpha = 1,
): void {
  g.fillStyle(tint(JUS.gold), alpha);
  g.fillRect(x - r * 0.05, y - r * 0.7, r * 0.1, r * 1.4);
  g.fillTriangle(x - r * 0.42, y + r * 0.8, x + r * 0.42, y + r * 0.8, x, y + r * 0.52);
  g.fillStyle(tint(JUS.pale), alpha);
  g.fillCircle(x, y - r * 0.74, r * 0.12);
  const bx = Math.cos(tilt) * r * 0.82, by = Math.sin(tilt) * r * 0.82;
  g.lineStyle(Math.max(1.4, r * 0.09), tint(JUS.bright), alpha);
  g.lineBetween(x - bx, y - r * 0.55 - by, x + bx, y - r * 0.55 + by);
  for (const s of [-1, 1]) {
    const px = x + s * bx, py = y - r * 0.55 + s * by, drop = r * 0.72;
    g.lineStyle(Math.max(0.8, r * 0.035), tint(JUS.bright), alpha * 0.9);
    g.lineBetween(px, py, px - r * 0.27, py + drop);
    g.lineBetween(px, py, px + r * 0.27, py + drop);
    g.fillStyle(tint(JUS.gold), alpha);
    g.slice(px, py + drop, r * 0.32, 0, Math.PI, false);
    g.fillPath();
    g.fillStyle(tint(JUS.pale), alpha * 0.9);
    g.fillRect(px - r * 0.32, py + drop - r * 0.03, r * 0.64, r * 0.06);
  }
}

/** A pointed leaf or feather: a lens from `(x, y)` along `angle`, widest at `belly` of its length. */
export function blade(
  g: Phaser.GameObjects.Graphics, x: number, y: number, angle: number, len: number, w: number, belly = 0.45, bend = 0,
): void {
  const c = Math.cos(angle), s = Math.sin(angle);
  const at = (d: number, off: number) => pt(x + c * d - s * off, y + s * d + c * off);
  const b = (f: number) => bend * f * f;
  g.fillPoints([
    at(0, 0), at(len * belly * 0.4, -w * 0.72 + b(belly * 0.4)), at(len * belly, -w + b(belly)), at(len * 0.8, -w * 0.62 + b(0.8)),
    at(len, b(1)), at(len * 0.8, w * 0.5 + b(0.8)), at(len * belly, w * 0.85 + b(belly)), at(len * belly * 0.4, w * 0.6 + b(belly * 0.4)),
  ], true);
}

/** A laurel wreath worn low on the brow, open at the front. `(x, y)` is the middle of the brow. */
export function laurelCrown(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn, x: number, y: number, w: number, alpha = 1,
): void {
  for (const s of [-1, 1]) {
    for (let i = 4; i >= 0; i--) {
      const f = i / 4;
      const lx = x + s * w * (0.14 + f * 0.66), ly = y + f * f * w * 0.42;
      const a = s > 0 ? -0.95 + f * 0.95 : Math.PI + 0.95 - f * 0.95;
      const len = w * (0.46 - f * 0.08);
      g.fillStyle(tint(JUS.umber), alpha * 0.75);
      blade(g, lx, ly + 1.2, a, len + 1.4, w * 0.125);
      g.fillStyle(tint(i % 2 ? JUS.gold : JUS.bright), alpha);
      blade(g, lx, ly, a, len, w * 0.1);
    }
  }
}

/**
 * One wing, spread to the side and swept up: long primaries under a row of short coverts, on a
 * thick leading arm. `beat` −1…1 raises and drops it. `ragged` breaks every other feather short.
 */
export function wing(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn,
  x: number, y: number, span: number, side: number, beat: number, alpha = 1, ragged = false,
): void {
  const lift = -0.5 - beat * 0.3;
  const dir = (a: number) => (side > 0 ? a : Math.PI - a);
  const elbow = { x: x + Math.cos(dir(lift - 0.35)) * span * 0.42, y: y + Math.sin(dir(lift - 0.35)) * span * 0.42 };
  const n = 7;
  for (let i = n - 1; i >= 0; i--) {
    const f = i / (n - 1);
    const a = lift - 0.12 + f * 1.45;
    const rx = Phaser.Math.Linear(elbow.x, x, f * 0.85), ry = Phaser.Math.Linear(elbow.y, y, f * 0.85);
    const len = span * (0.86 - f * 0.4) * (ragged && i % 2 ? 0.72 : 1);
    g.fillStyle(tint(JUS.umber), alpha * (ragged ? 0.9 : 0.35));
    blade(g, rx, ry + 1.4, dir(a), len + 2, span * 0.1, 0.6, side * span * 0.05);
    g.fillStyle(ragged ? tint(i % 2 ? JUS.umber : JUS.bronze) : tint(i % 2 ? JUS.marble : JUS.white), alpha);
    blade(g, rx, ry, dir(a), len, span * 0.085, 0.6, side * span * 0.05);
  }
  for (let i = 4; i >= 0; i--) {
    const f = i / 4;
    const a = lift + 0.05 + f * 1.25;
    const rx = Phaser.Math.Linear(elbow.x, x, f * 0.8), ry = Phaser.Math.Linear(elbow.y, y, f * 0.8);
    g.fillStyle(tint(ragged ? JUS.gold : JUS.pale), alpha);
    blade(g, rx, ry, dir(a), span * (0.4 - f * 0.12), span * 0.075, 0.5);
  }
  g.lineStyle(span * 0.085, tint(ragged ? JUS.bronze : JUS.bright), alpha);
  g.lineBetween(x, y, elbow.x, elbow.y);
  g.fillStyle(tint(ragged ? JUS.bright : JUS.white), alpha);
  g.fillCircle(elbow.x, elbow.y, span * 0.055);
}

// ── Blue flame ────────────────────────────────────────────────────────────

const BLUE_FIRE: [number, number, number] = [JUS.willDeep, JUS.will, JUS.willPale];
const RED_FIRE: [number, number, number] = [JUS.flameDeep, JUS.flame, JUS.flameCore];

/** One tuft of fire standing on `(x, y)`: a tall tongue with a smaller one either side of it. */
function fireTuft(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn, x: number, y: number, h: number, w: number, lean: number, alpha: number,
  fire = BLUE_FIRE,
): void {
  const layers: [number, number, number][] = [[fire[0], 1.16, 0.85], [fire[1], 0.92, 1], [fire[2], 0.52, 1]];
  for (const [color, k, a] of layers) {
    const H = h * k, W = w * k;
    const at = (px: number, py: number) => pt(x + px * W + lean * py * py, y - py * H);
    g.fillStyle(tint(color), a * alpha);
    g.fillPoints([
      at(-1, 0), at(-1.08, 0.22), at(-0.92, 0.56), at(-0.5, 0.36), at(-0.34, 0.66), at(0.06, 1.04), at(0.18, 0.68), at(0.42, 0.42),
      at(0.86, 0.7), at(1.04, 0.28), at(1, 0), at(0.5, -0.12), at(-0.5, -0.12),
    ], true);
  }
}

/** Will Strike: somebody burning blue. It stands up off their shoulders and feet and leaves the face clear. */
export function blueFlames(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn, x: number, y: number, r: number, t: number, k = 1,
): void {
  g.fillStyle(tint(JUS.will), 0.22 * k);
  g.fillCircle(x, y, r * 1.5);
  // Round the outside from shoulder to shoulder, tallest at the sides; the front ones are drawn last.
  for (const i of [-4, 4, -3, 3, -2, 2, -1, 1, 0]) {
    const f = i / 4;
    const a = Math.PI / 2 - f * Math.PI * 0.56;
    const flick = 1 + 0.22 * Math.sin(t * 11 + i * 2.3) + 0.1 * Math.sin(t * 19 + i);
    const h = r * (0.55 + Math.abs(f) * 0.95) * flick * k;
    fireTuft(g, tint, x + Math.cos(a) * r * 1.02, y + Math.sin(a) * r * 1.06 + 2, h, r * (0.34 - Math.abs(f) * 0.08), f * r * 0.2 + Math.sin(t * 7 + i) * r * 0.12, k);
  }
  // Scraps torn off the top.
  for (let i = 0; i < 3; i++) {
    const p = (t * 1.5 + i / 3) % 1;
    g.fillStyle(tint(i % 2 ? JUS.willPale : JUS.will), (1 - p) * k);
    blade(g, x + Math.sin(i * 2.4 + t) * r * 0.9, y - r * (0.9 + p * 0.9), -Math.PI / 2, r * 0.42 * (1 - p) + 2, r * 0.1, 0.4);
  }
}

/** The blazing puddle an aerial Will Strike leaves. */
export function blazePuddle(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn, x: number, y: number, r: number, t: number, k = 1,
): void {
  const blob = (color: number, a: number, s: number, ph: number) => {
    const pts: Phaser.Geom.Point[] = [];
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * TAU;
      const rr = r * s * k * (1 + 0.07 * Math.sin(ang * 3 + ph) + 0.05 * Math.sin(ang * 5 - ph * 1.4 + t * 1.6));
      pts.push(pt(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr * 0.72));
    }
    g.fillStyle(tint(color), a);
    g.fillPoints(pts, true);
  };
  blob(JUS.willDeep, 0.75, 1.06, x);
  blob(JUS.will, 0.6, 0.88, x + 1);
  blob(JUS.willPale, 0.3 + 0.08 * Math.sin(t * 6), 0.52, x + 2);
  // Tufts, back to front, so the near ones stand over the far ones.
  const spots = Array.from({ length: 11 }, (_, i) => {
    const a = i * 2.4, d = Math.sqrt((i + 0.5) / 11) * r * 0.84 * k;
    return { i, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.72 };
  }).sort((p, q) => p.y - q.y);
  for (const { i, x: fx, y: fy } of spots) {
    const flick = 1 + 0.25 * Math.sin(t * 10 + i * 1.9);
    fireTuft(g, tint, fx, fy, (17 + (i % 3) * 7) * flick * k, 6.5 + (i % 2) * 2, Math.sin(t * 5 + i) * 4, 0.95);
  }
}

// ── The sentence ──────────────────────────────────────────────────────────

/** A convict: gold chains crossed over the body and locked. `held` 0–1 adds the chains staked to the floor. */
export function convictChains(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn, x: number, y: number, r: number, t: number, held: number, alpha = 1,
): void {
  if (held > 0.02) {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const ex = x + Math.cos(a) * r * 2.7, ey = y + Math.sin(a) * r * 2;
      chainRun(g, tint, x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, ex, ey, alpha * held, 9, 2.2, Math.sin(t * 16 + i) * 2);
      g.fillStyle(tint(JUS.umber), alpha * held); g.fillCircle(ex, ey, 5.5);
      g.fillStyle(tint(JUS.bright), alpha * held); g.fillCircle(ex, ey, 3.6);
    }
  }
  const s = Math.sin(t * 3) * 1.5;
  chainRun(g, tint, x - r * 0.98, y - r * 0.5 + s, x + r * 0.98, y + r * 0.62 + s, alpha, 9, 2.5, 3);
  chainRun(g, tint, x + r * 0.98, y - r * 0.5 - s, x - r * 0.98, y + r * 0.62 - s, alpha, 9, 2.5, 3);
  padlock(g, tint, x, y + r * 0.2, r * 0.36, alpha);
}

// ── HUD ───────────────────────────────────────────────────────────────────

const shear = (x: number, y: number, w: number, h: number, k: number): Phaser.Geom.Point[] =>
  [pt(x + k, y), pt(x + w, y), pt(x + w - k, y + h), pt(x, y + h)];

/** The Willpower bar: one slanted blue bar in a dark plate, gold along its foot. Red when nearly dry. */
export function willMeter(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn,
  x: number, y: number, w: number, h: number, ratio: number, t = 0,
): void {
  ratio = Phaser.Math.Clamp(ratio, 0, 1);
  const low = ratio < 0.25;
  const k = h * 0.6;
  g.fillStyle(0x05070f, 0.85); g.fillPoints(shear(x - 5, y - 4, w + 10, h + 8, k + 2), true);
  g.fillStyle(tint(JUS.willDeep), 0.9); g.fillPoints(shear(x, y, w, h, k), true);
  const fw = w * ratio;
  if (fw > k) {
    g.fillStyle(tint(low ? JUS.damned : JUS.will), low ? 0.75 + 0.25 * Math.sin(t * 9) : 1); g.fillPoints(shear(x, y, fw, h, k), true);
    g.fillStyle(tint(JUS.willPale), 0.55); g.fillPoints(shear(x + k * 0.62, y, fw - k * 0.62, h * 0.38, k * 0.38), true);
  }
  g.fillStyle(tint(JUS.gold), 1); g.fillRect(x - 5, y + h + 4, w + 6, 2);
}

/** The style bar: the same plate, in the colour of the rank. `heat` lights it, `bleeding` reddens the tail. */
export function styleMeter(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn,
  x: number, y: number, w: number, h: number,
  ratio: number, color: number, heat: number, bleeding: boolean, t: number,
): void {
  const k = h * 0.6;
  if (heat > 0.01) { g.fillStyle(tint(color), 0.25 * heat); g.fillPoints(shear(x - 10, y - 9, w + 20, h + 18, k + 5), true); }
  g.fillStyle(0x05070f, 0.85); g.fillPoints(shear(x - 5, y - 4, w + 10, h + 8, k + 2), true);
  const fw = w * Phaser.Math.Clamp(ratio, 0, 1);
  if (fw > k) {
    g.fillStyle(tint(bleeding ? JUS.damned : color), bleeding ? 0.7 + 0.3 * Math.sin(t * 12) : 1); g.fillPoints(shear(x, y, fw, h, k), true);
    g.fillStyle(tint(JUS.white), 0.35); g.fillPoints(shear(x + k * 0.62, y, fw - k * 0.62, h * 0.38, k * 0.38), true);
  }
  g.fillStyle(tint(color), 1); g.fillRect(x - 5, y + h + 4, w + 6, 2);
}

// ── Testament ─────────────────────────────────────────────────────────────

/** One of the small spears of Testament: a sliver of blue light with a white edge, point at `(x, y)`. */
export function testamentSpear(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn, x: number, y: number, angle: number, len: number, alpha = 1,
): void {
  const c = Math.cos(angle), s = Math.sin(angle);
  const bx = x - c * len, by = y - s * len;
  g.lineStyle(2.6, tint(JUS.willDeep), alpha * 0.8); g.lineBetween(bx, by, x - c * len * 0.4, y - s * len * 0.4);
  g.lineStyle(1.3, tint(JUS.willPale), alpha); g.lineBetween(bx, by, x - c * len * 0.4, y - s * len * 0.4);
  g.fillStyle(tint(JUS.will), alpha); blade(g, x - c * len * 0.5, y - s * len * 0.5, angle, len * 0.54, 4);
  g.fillStyle(tint(JUS.white), alpha); blade(g, x - c * len * 0.42, y - s * len * 0.42, angle, len * 0.4, 1.7);
}

/** Testament on the ground: the aura underfoot, and the spears it has gathered fanned out behind. */
export function testamentAura(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn, x: number, y: number, t: number, count: number, left: number,
): void {
  g.fillStyle(tint(JUS.will), 0.16 + 0.05 * Math.sin(t * 6)); g.fillEllipse(x, y + 12, 104, 64);
  g.lineStyle(2.5, tint(JUS.willPale), 0.85); g.strokeEllipse(x, y + 12, 96, 58);
  g.lineStyle(1.2, tint(JUS.will), 0.9); g.strokeEllipse(x, y + 12, 78, 46);
  // The time that is left, burning down round the rim.
  g.fillStyle(tint(JUS.white), 1);
  for (let i = 0; i < 24 * left; i++) { const a = -Math.PI / 2 + (i / 24) * TAU; g.fillCircle(x + Math.cos(a) * 48, y + 12 + Math.sin(a) * 29, 1.7); }
  for (let i = 0; i < count; i++) {
    const p = testamentSeat(x, y, i, t);
    testamentSpear(g, tint, p.x, p.y, p.a, 20);
  }
}

/** Where the `i`th gathered spear hangs: three fans of light behind the shoulders, points out. */
export function testamentSeat(x: number, y: number, i: number, t: number): { x: number; y: number; a: number } {
  const row = Math.floor(i / 16), n = i % 16;
  // Fill from the middle outward, alternating sides.
  const step = Math.ceil(n / 2) * (n % 2 ? 1 : -1);
  const a = -Math.PI / 2 + step * 0.19 + (row % 2) * 0.095;
  const d = 50 + row * 17 + Math.sin(t * 3 + i) * 1.6;
  return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.94, a };
}

/** Testament in the air: the crest of the wave at `(x, y)`, with currents streaming back off it. */
export function testamentWave(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn, x: number, y: number, angle: number, half: number, t: number, k = 1,
): void {
  const c = Math.cos(angle), s = Math.sin(angle);
  const at = (d: number, off: number) => pt(x + c * d - s * off, y + s * d + c * off);
  for (let i = 0; i < 9; i++) {
    const off = (i / 4 - 1) * half * 0.94;
    const len = (120 - Math.abs(off) * 0.7) * k;
    const pts: Phaser.Geom.Point[] = [];
    for (let j = 0; j <= 8; j++) pts.push(at(18 - Math.abs(off) * 0.32 - (j / 8) * len, off + Math.sin(t * 15 + i * 1.7 + j * 0.8) * 6 * (j / 8)));
    for (let j = 0; j < 8; j++) {
      g.lineStyle((i % 2 ? 6 : 3.4) * (1 - j / 8.5), tint(i % 3 === 0 ? JUS.willPale : JUS.will), (0.85 - j * 0.09) * k);
      g.lineBetween(pts[j].x, pts[j].y, pts[j + 1].x, pts[j + 1].y);
    }
  }
  const crest = (lead: number, back: number, color: number, a: number) => {
    const out: Phaser.Geom.Point[] = [], inn: Phaser.Geom.Point[] = [];
    for (let i = 0; i <= 12; i++) {
      const f = i / 6 - 1;
      const curl = Math.cos(f * Math.PI * 0.5);
      out.push(at(lead * curl - 20 * f * f + Math.sin(t * 20 + i) * 1.5, f * half));
      inn.push(at(back * curl - 24 * f * f, f * half * 0.96));
    }
    g.fillStyle(tint(color), a * k);
    g.fillPoints([...out, ...inn.reverse()], true);
  };
  crest(38, 4, JUS.willDeep, 0.8);
  crest(35, 13, JUS.will, 0.95);
  crest(32, 24, JUS.willPale, 1);
  crest(33, 29, JUS.white, 1);
}

// ── Stone ─────────────────────────────────────────────────────────────────

/** One coliseum column: a round marble drum, lit from the left, with a square capital and base. */
export function column(
  g: Phaser.GameObjects.Graphics, tint: JusticeColorFn, x: number, y: number, h: number, w: number, alpha = 1,
): void {
  const r = w / 2;
  g.fillStyle(0x000000, alpha * 0.28); g.fillEllipse(x + 3, y + 3, w * 1.9, w * 0.7);
  g.fillStyle(tint(JUS.stoneDark), alpha); g.fillRect(x - r * 1.45, y - w * 0.28, w * 1.45, w * 0.42);
  g.fillStyle(tint(JUS.marble), alpha); g.fillRect(x - r * 1.45, y - w * 0.36, w * 1.45, w * 0.26);
  if (h <= w * 0.5) return;
  g.fillStyle(tint(JUS.stoneDark), alpha); g.fillRect(x - r, y - h, w, h - w * 0.3);
  g.fillStyle(tint(JUS.stone), alpha); g.fillRect(x - r, y - h, w * 0.8, h - w * 0.3);
  g.fillStyle(tint(JUS.marble), alpha); g.fillRect(x - r * 0.8, y - h, w * 0.4, h - w * 0.3);
  g.fillStyle(tint(JUS.white), alpha * 0.7); g.fillRect(x - r * 0.62, y - h, w * 0.12, h - w * 0.3);
  g.fillStyle(tint(JUS.stoneDark), alpha); g.fillRect(x - r * 1.4, y - h, w * 1.4, w * 0.16);
  g.fillStyle(tint(JUS.marble), alpha); g.fillRect(x - r * 1.5, y - h - w * 0.34, w * 1.5, w * 0.36);
  g.fillStyle(tint(JUS.gold), alpha); g.fillRect(x - r * 1.5, y - h - w * 0.34, w * 1.5, w * 0.11);
}

/** Rising tongue of flame for the pillar — narrow, licking, and always pointed up. */
export function flameLick(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number, len: number, halfW: number, lean: number,
): void {
  g.beginPath();
  g.moveTo(cx - halfW, cy);
  g.lineTo(cx - halfW * 0.55 + lean * 0.4, cy - len * 0.55);
  g.lineTo(cx + lean, cy - len);
  g.lineTo(cx + halfW * 0.55 + lean * 0.4, cy - len * 0.55);
  g.lineTo(cx + halfW, cy);
  g.closePath();
  g.fillPath();
  g.fillCircle(cx, cy, halfW * 0.9);
}

// ── JusticeFx ─────────────────────────────────────────────────────────────

/** One-shot Justice effects. One per owner so a skin recolours the right side. */
export class JusticeFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: JusticeColorFn = (c) => c) {
    super(scene, tint);
  }

  flash(x: number, y: number, radius: number, depth = 7): void {
    this.flashIn(x, y, radius, JUS.white, JUS.pale, depth);
  }

  /** Expanding gilt ring — the punctuation on every Justice impact. */
  ring(x: number, y: number, fromR: number, toR: number, color: number, duration = 420, width = 4, depth = 6): void {
    const c = this.tint(color);
    this.anim(depth, duration, (g, t) => {
      const r = fromR + (toR - fromR) * easeOut(t);
      g.lineStyle(Math.max(0.5, width * (1 - t)), c, 0.9 * (1 - t * t));
      g.strokeCircle(x, y, r);
      g.lineStyle(Math.max(0.4, width * 0.4 * (1 - t)), this.tint(JUS.pale), 0.7 * (1 - t));
      g.strokeCircle(x, y, r * 0.86);
    });
  }

  /** Gold motes drifting up — the ambient tell that something was sanctified. */
  motes(x: number, y: number, count: number, spread = 26, life = 700, depth = 6): void {
    const seeds = Array.from({ length: count }, () => ({
      ox: (Math.random() - 0.5) * spread,
      oy: (Math.random() - 0.5) * spread * 0.6,
      rise: 16 + Math.random() * 26,
      r: 1.3 + Math.random() * 2.2,
      ph: Math.random() * TAU,
    }));
    this.anim(depth, life, (g, t) => {
      for (const s of seeds) {
        const a = (1 - t) * 0.9;
        const px = x + s.ox + Math.sin(s.ph + t * 6) * 3;
        const py = y + s.oy - s.rise * easeOut(t);
        g.fillStyle(this.tint(JUS.bright), a);
        g.fillCircle(px, py, s.r * (1 - t * 0.5));
        g.fillStyle(this.tint(JUS.pale), a * 0.8);
        g.fillCircle(px, py, s.r * 0.4);
      }
    });
  }

  /** Spear Thrust: a lance of light punched out along the aim, the spear riding its point. */
  thrust(x: number, y: number, angle: number, reach: number, blue = false, depth = 7): void {
    const c = Math.cos(angle), s = Math.sin(angle);
    this.anim(depth, 270, (g, t) => {
      const p = t < 0.3 ? easeOut(t / 0.3) : 1 - easeIn((t - 0.3) / 0.7) * 0.75;
      const fade = t < 0.3 ? 1 : 1 - (t - 0.3) / 0.7;
      const tip = 22 + reach * p;
      const w = (blue ? 17 : 13) * fade;
      lightStreak(g, this.tint, x + c * (tip + 6), y + s * (tip + 6), angle, reach * 1.05, w, fade, blue);
      spearShape(g, this.tint, x + c * (tip - 62), y + s * (tip - 62), angle, 66, Math.min(1, fade * 1.6), 1.15, blue ? 1 : 0);
      // The air it broke, opening in a cone off the point.
      if (t > 0.16) {
        const q = (t - 0.16) / 0.84;
        for (const side of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            const a = angle + side * (0.32 + i * 0.3);
            const d0 = 10 + q * 20, d1 = d0 + (22 - i * 5) * (1 - q);
            const ox = x + c * (24 + reach), oy = y + s * (24 + reach);
            g.lineStyle(3 * (1 - q), this.tint(blue ? JUS.willPale : JUS.pale), 0.9 * (1 - q));
            g.lineBetween(ox + Math.cos(a) * d0, oy + Math.sin(a) * d0, ox + Math.cos(a) * d1, oy + Math.sin(a) * d1);
          }
        }
      }
    });
  }

  /** A spear run home: a four-pointed star of light, and slivers thrown on past the wound. */
  pierce(x: number, y: number, angle: number, blue = false, depth = 8): void {
    const bits = Array.from({ length: 7 }, () => ({ a: angle + (Math.random() - 0.5) * 1.1, v: 60 + Math.random() * 90, l: 8 + Math.random() * 12 }));
    this.anim(depth, 300, (g, t) => {
      const k = 1 - t;
      for (let i = 0; i < 4; i++) {
        const a = angle + (i * Math.PI) / 2;
        const len = (i % 2 ? 24 : 46) * (0.5 + easeOut(t) * 0.6);
        g.fillStyle(this.tint(blue ? JUS.will : JUS.bright), k); blade(g, x, y, a, len, 6 * k, 0.2);
        g.fillStyle(this.tint(JUS.white), k); blade(g, x, y, a, len * 0.7, 3 * k, 0.2);
      }
      for (const b of bits) {
        const d = b.v * easeOut(t);
        g.fillStyle(this.tint(blue ? JUS.willPale : JUS.pale), k);
        blade(g, x + Math.cos(b.a) * d, y + Math.sin(b.a) * d, b.a, b.l * k, 1.8);
      }
    });
  }

  /** Spear of Heaven landing: a shaft of light, a burst of blades, and the ground split round it. */
  spearBurst(x: number, y: number, r: number, blue = false, depth = 8): void {
    const cracks = Array.from({ length: 7 }, (_, i) => ({ a: (i / 7) * TAU + Math.random() * 0.5, l: r * (0.7 + Math.random() * 0.4), k: (Math.random() - 0.5) * 0.7 }));
    this.anim(3, 900, (g, t) => {
      for (const c of cracks) {
        const l = c.l * Math.min(1, t * 6);
        const mx = x + Math.cos(c.a) * l * 0.5, my = y + Math.sin(c.a) * l * 0.5;
        g.lineStyle(3.4 * (1 - t), this.tint(blue ? JUS.will : JUS.gold), 0.9 * (1 - t));
        g.lineBetween(x, y, mx, my);
        g.lineStyle(2 * (1 - t), this.tint(blue ? JUS.will : JUS.gold), 0.8 * (1 - t));
        g.lineBetween(mx, my, mx + Math.cos(c.a + c.k) * l * 0.5, my + Math.sin(c.a + c.k) * l * 0.5);
      }
    });
    this.anim(depth, 420, (g, t) => {
      const k = 1 - t;
      g.fillStyle(this.tint(blue ? JUS.will : JUS.bright), 0.25 * k); g.fillCircle(x, y, r * easeOut(t));
      g.lineStyle(6 * k, this.tint(JUS.pale), k); g.strokeCircle(x, y, r * easeOut(t));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + 0.2;
        const d = r * 0.2 + r * 0.55 * easeOut(t);
        g.fillStyle(this.tint(i % 2 ? (blue ? JUS.will : JUS.gold) : (blue ? JUS.willPale : JUS.pale)), k);
        blade(g, x + Math.cos(a) * d, y + Math.sin(a) * d, a, r * (i % 2 ? 0.34 : 0.5) * k + 3, 5 * k + 0.5, 0.35);
      }
      const b = Math.max(0, 1 - t * 1.8);
      g.fillStyle(this.tint(blue ? JUS.willPale : JUS.bright), 0.35 * b); g.fillRect(x - 15 * b, y - 260, 30 * b, 262);
      g.fillStyle(this.tint(JUS.white), 0.85 * b); g.fillRect(x - 5 * b, y - 260, 10 * b, 262);
    });
    this.flash(x, y, r * 0.5, depth);
  }

  /** Something catching blue fire, or Willpower being driven into it. */
  ignite(x: number, y: number, r: number, depth = 7): void {
    const seeds = Array.from({ length: 12 }, (_, i) => ({ a: (i / 12) * TAU + Math.random() * 0.4, d: r * (0.8 + Math.random() * 0.7), l: 12 + Math.random() * 16 }));
    this.anim(depth, 460, (g, t) => {
      g.lineStyle(5 * (1 - t), this.tint(JUS.willPale), 1 - t); g.strokeCircle(x, y, r * (0.5 + easeOut(t)));
      for (const s of seeds) {
        const px = x + Math.cos(s.a) * s.d * easeOut(t), py = y + Math.sin(s.a) * s.d * easeOut(t) - t * 16;
        g.fillStyle(this.tint(JUS.will), 1 - t); flameLick(g, px, py, s.l * (1 - t), 4 * (1 - t) + 0.5, 0);
        g.fillStyle(this.tint(JUS.willPale), 1 - t); flameLick(g, px, py, s.l * 0.5 * (1 - t), 2 * (1 - t) + 0.3, 0);
      }
    });
  }

  /** Evidence knocked loose: the sealed bag tumbling up off the body to hang over its head. */
  evidence(x: number, y: number, toY: number, color: number, depth = 10): void {
    this.anim(depth, 340, (g, t) => {
      const py = y + (toY - y) * easeOut(t) - Math.sin(t * Math.PI) * 14;
      g.lineStyle(3 * (1 - t), this.tint(JUS.pale), 1 - t); g.strokeCircle(x, y, 12 + 34 * easeOut(t));
      const a = -Math.PI / 2 + (1 - t) * 5;
      g.fillStyle(this.tint(JUS.pale), 1 - t * 0.4); blade(g, x - Math.cos(a) * 11, py - Math.sin(a) * 11, a, 22, 8, 0.5);
      g.fillStyle(color, 1 - t * 0.4); g.fillCircle(x, py, 5);
    });
  }

  /** Executioner eating an exhibit: it burns up and is dragged into the angel. */
  devour(x: number, y: number, to: () => { x: number; y: number }, blue: boolean, depth = 10): void {
    this.anim(depth, 420, (g, t) => {
      const e = to(), k = easeIn(t);
      for (let i = 0; i < 9; i++) {
        const f = Math.max(0, k - i * 0.035);
        const px = Phaser.Math.Linear(x, e.x, f), py = Phaser.Math.Linear(y, e.y, f) - Math.sin(f * Math.PI) * 34;
        g.fillStyle(this.tint(blue ? JUS.will : JUS.bright), 0.9 - i * 0.09); g.fillCircle(px, py, 9 - i * 0.8);
        if (i < 4) { g.fillStyle(this.tint(JUS.white), 0.9 - i * 0.2); g.fillCircle(px, py, 4 - i * 0.6); }
      }
    });
  }

  /** The angel of death opening: black feathers and a red cross of light. */
  transform(x: number, y: number, depth = 9): void {
    const plumes = Array.from({ length: 22 }, () => ({ a: Math.random() * TAU, v: 60 + Math.random() * 150, l: 14 + Math.random() * 16, spin: (Math.random() - 0.5) * 5 }));
    this.anim(depth, 760, (g, t) => {
      const k = 1 - t, b = Math.max(0, 1 - t * 1.6);
      g.fillStyle(0xff2a2a, 0.3 * b); g.fillRect(x - 24 * b, y - 700, 48 * b, 1400); g.fillRect(x - 1000, y - 14 * b, 2000, 28 * b);
      g.fillStyle(0xffffff, 0.8 * b); g.fillRect(x - 6 * b, y - 700, 12 * b, 1400); g.fillRect(x - 1000, y - 3 * b, 2000, 6 * b);
      g.lineStyle(8 * k, 0xff3b3b, k); g.strokeCircle(x, y, 24 + 130 * easeOut(t));
      for (const p of plumes) {
        const d = p.v * easeOut(t);
        g.fillStyle(0x16040a, k); blade(g, x + Math.cos(p.a) * d, y + Math.sin(p.a) * d + t * t * 50, p.a + p.spin * t, p.l, 3.6, 0.55, 3);
      }
    });
  }

  /**
   * An axe chopped down through the aim. Much faster than {@link thrust} and swung on an arc
   * rather than punched along a line — Death from Above is a rhythm, and the eye has to be able
   * to tell one swing from the next at ten a second.
   */
  axeChop(x: number, y: number, angle: number, reach: number, depth = 7): void {
    // Over the top: starts a quarter turn back, lands a little past the aim.
    const from = angle - 1.15, to = angle + 0.34;
    this.anim(depth, 140, (g, t) => {
      const p = easeOut(t);
      const a = from + (to - from) * p;
      const d = reach * (0.45 + p * 0.55);
      axeShape(g, this.tint, x + Math.cos(a) * 8, y + Math.sin(a) * 8, a, d, 1 - t * 0.25, 0.95);
      // Arc of torn air behind the bit.
      g.lineStyle(4 * (1 - t), this.tint(JUS.pale), 0.55 * (1 - t));
      g.beginPath();
      g.arc(x, y, reach * 0.92, from, a);
      g.strokePath();
    });
  }

  /** Gilt shards thrown out of an impact. */
  shards(x: number, y: number, count: number, speed = 150, life = 520, depth = 6): void {
    const seeds = Array.from({ length: count }, () => {
      const a = Math.random() * TAU;
      return { a, v: speed * (0.5 + Math.random()), len: 5 + Math.random() * 9, w: 1 + Math.random() * 1.6 };
    });
    this.anim(depth, life, (g, t) => {
      for (const s of seeds) {
        const d = s.v * (life / 1000) * easeOut(t);
        const px = x + Math.cos(s.a) * d;
        const py = y + Math.sin(s.a) * d;
        const ex = px + Math.cos(s.a) * s.len * (1 - t);
        const ey = py + Math.sin(s.a) * s.len * (1 - t);
        g.lineStyle(s.w * (1 - t * 0.6), this.tint(t < 0.4 ? JUS.pale : JUS.gold), 0.9 * (1 - t));
        g.lineBetween(px, py, ex, ey);
      }
    });
  }

  /** Chunks of masonry knocked loose — used when a wall is ripped out or lands. */
  rubble(x: number, y: number, count: number, spread: number, depth = 6): void {
    const seeds = Array.from({ length: count }, () => {
      const a = Math.random() * TAU;
      return {
        a, v: 60 + Math.random() * 190, r: 2.5 + Math.random() * 5.5,
        spin: (Math.random() - 0.5) * 9, ox: (Math.random() - 0.5) * spread,
      };
    });
    this.anim(depth, 760, (g, t) => {
      for (const s of seeds) {
        const d = s.v * 0.76 * easeOut(t);
        const px = x + s.ox + Math.cos(s.a) * d;
        const py = y + Math.sin(s.a) * d + t * t * 90;
        const r = s.r * (1 - t * 0.35);
        const rot = s.spin * t;
        g.fillStyle(this.tint(JUS.stoneDark), (1 - t) * 0.9);
        g.fillTriangle(
          px + Math.cos(rot) * r, py + Math.sin(rot) * r,
          px + Math.cos(rot + 2.2) * r, py + Math.sin(rot + 2.2) * r,
          px + Math.cos(rot + 4.3) * r * 0.8, py + Math.sin(rot + 4.3) * r * 0.8,
        );
        g.fillStyle(this.tint(JUS.stone), (1 - t) * 0.8);
        g.fillCircle(px, py, r * 0.45);
      }
    });
  }

  /** A shaft of light dropped straight down onto a point — the verdict landing. */
  verdictBeam(x: number, y: number, color: number, height: number, duration = 900, depth = 8): void {
    const c = this.tint(color);
    this.anim(depth, duration, (g, t) => {
      const a = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      const w = 26 + Math.sin(t * 22) * 3;
      g.fillStyle(c, a * 0.16);
      g.fillRect(x - w, y - height, w * 2, height);
      g.fillStyle(c, a * 0.3);
      g.fillRect(x - w * 0.5, y - height, w, height);
      g.fillStyle(this.tint(JUS.white), a * 0.55);
      g.fillRect(x - w * 0.16, y - height, w * 0.32, height);
      g.fillStyle(c, a * 0.35);
      g.fillEllipse(x, y, w * 3.2, w * 0.9);
    });
  }

  /** Chains bursting off a body when a bind expires or is broken. */
  chainBurst(x: number, y: number, depth = 7): void {
    const seeds = Array.from({ length: 7 }, () => {
      const a = Math.random() * TAU;
      return { a, v: 90 + Math.random() * 150, len: 14 + Math.random() * 16 };
    });
    this.anim(depth, 620, (g, t) => {
      for (const s of seeds) {
        const d = s.v * 0.62 * easeOut(t);
        const px = x + Math.cos(s.a) * d;
        const py = y + Math.sin(s.a) * d + t * t * 60;
        chainRun(
          g, this.tint, px, py,
          px + Math.cos(s.a) * s.len, py + Math.sin(s.a) * s.len,
          (1 - t) * 0.95, 7, 1.7,
        );
      }
    });
  }
}

// ── ColiseumRing ──────────────────────────────────────────────────────────

/** The ring of columns raised by E: a sanded floor, a stepped kerb, and a lintel running round the tops. */
export class ColiseumRing {
  private g: Phaser.GameObjects.Graphics;
  private cols: { a: number; h: number }[];

  constructor(
    scene: Phaser.Scene, private tint: JusticeColorFn, private radius: number, count = 16, depth = 2,
  ) {
    this.g = scene.add.graphics().setDepth(depth);
    // Every fourth column is broken short, and the lintel stops for it.
    this.cols = Array.from({ length: count }, (_, i) => ({ a: ((i + 0.5) / count) * TAU, h: i % 4 === 2 ? 19 : 38 }));
  }

  /** `rise` 0→1 while the ring is coming out of the floor, `fade` 0→1 while it sinks. */
  update(_delta: number, cx: number, cy: number, rise: number, fade: number): void {
    const g = this.g;
    if (!g.active) return;
    g.clear();
    const alpha = Math.min(rise, 1 - fade);
    if (alpha <= 0.02) return;
    const R = this.radius;
    g.fillStyle(this.tint(JUS.bronze), alpha * 0.16); g.fillCircle(cx, cy, R);
    g.lineStyle(7, this.tint(JUS.stoneDark), alpha * 0.85); g.strokeCircle(cx, cy, R);
    g.lineStyle(3, this.tint(JUS.marble), alpha * 0.8); g.strokeCircle(cx, cy, R - 1.5);
    g.lineStyle(1.5, this.tint(JUS.gold), alpha * 0.6); g.strokeCircle(cx, cy, R - 12);
    const up = easeOut(Math.min(1, rise)) * (1 - fade);
    const seats = this.cols.map((c) => ({ x: cx + Math.cos(c.a) * R, y: cy + Math.sin(c.a) * R, h: c.h * up }));
    const order = seats.map((_, i) => i).sort((p, q) => seats[p].y - seats[q].y);
    for (const i of order) {
      const a = seats[i], b = seats[(i + 1) % seats.length];
      column(g, this.tint, a.x, a.y, a.h, 11, alpha);
      if (a.h < 30 * up || b.h < 30 * up || up < 0.9) continue;
      g.lineStyle(6, this.tint(JUS.stoneDark), alpha); g.lineBetween(a.x, a.y - a.h - 4, b.x, b.y - b.h - 4);
      g.lineStyle(3.4, this.tint(JUS.marble), alpha); g.lineBetween(a.x, a.y - a.h - 5, b.x, b.y - b.h - 5);
    }
  }

  destroy(): void { this.g.destroy(); }
}

// ── FlamePillar ───────────────────────────────────────────────────────────

/** The vertical wall of fire from the flight R. */
export class FlamePillar {
  private g: Phaser.GameObjects.Graphics;
  private t = 0;
  private licks: { y: number; ox: number; speed: number; scale: number; phase: number }[];

  constructor(
    scene: Phaser.Scene,
    private tint: JusticeColorFn,
    private halfWidth: number,
    private top: number,
    private bottom: number,
    depth = 4,
  ) {
    this.g = scene.add.graphics().setDepth(depth);
    const n = Math.max(10, Math.round((bottom - top) / 17));
    this.licks = Array.from({ length: n }, (_, i) => ({
      y: (i / n) * (bottom - top),
      ox: Math.sin(i * 2.4) * halfWidth * 0.62,
      speed: 90 + (i % 4) * 22,
      scale: 0.8 + ((i * 7) % 5) * 0.11,
      phase: i * 1.7,
    }));
  }

  update(delta: number, x: number, alpha: number): void {
    if (!this.g.active) return;
    this.t += delta / 1000;
    const g = this.g;
    g.clear();
    if (alpha <= 0.02) return;

    const h = this.bottom - this.top;
    // Body of the wall: one solid column with a rippling edge, hotter toward the middle.
    for (const [color, w, a] of [[JUS.flameDeep, 1.32, 0.5], [JUS.flame, 0.95, 0.62], [JUS.flameCore, 0.42, 0.7]] as const) {
      const rim = (side: number) => Array.from({ length: 33 }, (_, i) => {
        const y = this.top + (i / 32) * h;
        const wave = Math.sin(y * 0.055 + this.t * 9 + side) * 0.13 + Math.sin(y * 0.13 + this.t * 14) * 0.06;
        return pt(x + side * this.halfWidth * w * (1 + wave), y);
      });
      g.fillStyle(this.tint(color), alpha * a);
      g.fillPoints([...rim(-1), ...rim(1).reverse()], true);
    }
    // Tongues climbing it, and wrapping, so the wall is always moving upward.
    for (const l of this.licks) {
      const up = (l.y + this.t * l.speed) % h;
      const near = Math.min(1, up / 40, (h - up) / 40);
      const wob = Math.sin(this.t * 6 + l.phase);
      fireTuft(g, this.tint, x + l.ox + wob * 3, this.bottom - up, 34 * l.scale * near, 9.5 * l.scale, wob * 5, alpha * 0.92, RED_FIRE);
    }

    // Scorched edges, so the pillar has a footprint rather than floating.
    g.fillStyle(this.tint(JUS.flameDeep), alpha * 0.4);
    g.fillEllipse(x, this.bottom, this.halfWidth * 4, 12);
    g.fillEllipse(x, this.top, this.halfWidth * 3.4, 10);
  }

  destroy(): void { this.g.destroy(); }
}

// ── JusticeAvatar ─────────────────────────────────────────────────────────

const JUSTICE_AVATAR: AvatarSpec = {
  hands: [
    { r: 9, color: JUS.gold, alpha: 0.22 },
    { r: 7, color: JUS.bronze, alpha: 1 },
    { r: 5.8, color: JUS.bright, alpha: 1 },
    { r: 2, color: JUS.white, alpha: 0.9, ox: -1.6, oy: -1.8 },
  ],
  eyeWhite: JUS.white,
  eyePupil: 0x241a08,
  squash: { div: 15, x: 0.44, y: 0.24 },
};

/**
 * The Justice character: a plain gold orb with a laurel wreath and a spear in its hand.
 *
 * Each state changes one big thing. In the air: white wings. Sheer Will: blue eyes and a blue
 * afterimage. Mastered: the wreath gives way to a winged helm, and the spear flies a blue pennant.
 * Executioner: a red-black body, torn black wings and a ring of thorns.
 */
export class JusticeAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = justiceMaster;
  protected masterOff(): boolean { return this.execOn || this.exec > 0.05; }

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    if (layer === 'glow') this.drawGlow(g, x, y, a, alpha);
    if (layer === 'extras') this.drawSpear(g, this.tint, alpha);
  }
  private flying = 0;
  private flyTarget = 0;
  private will = 0;
  private willTarget = 0;
  private exec = 0;
  private execOn = false;
  private lit = false;
  /** The spear is out of the hand (thrown, or mid-thrust) until this runs out. */
  private away = 0;
  private spearA = -Math.PI / 2;
  private trail: { x: number; y: number }[] = [];
  private trailMs = 0;

  constructor(scene: Phaser.Scene, tint: JusticeColorFn, depth = 6) {
    super(scene, tint, depth, JUSTICE_AVATAR);
    // Hands at the sides, so the upright spear never crosses the face.
    this.restHands = [[-24, 8], [26, 8]];
  }

  setFlying(on: boolean): void { this.flyTarget = on ? 1 : 0; }
  setWilling(on: boolean): void {
    if ((on ? 1 : 0) === this.willTarget) return;
    this.willTarget = on ? 1 : 0;
    this.dress();
  }
  setExecutioner(on: boolean): void {
    if (on === this.execOn) return;
    this.execOn = on;
    this.dress();
  }
  /** Will Strike is loaded: the spear in the hand burns blue. */
  setCharged(on: boolean): void { this.lit = on; }
  /** The spear has left the hand. */
  loose(ms: number): void { this.away = Math.max(this.away, ms); }

  protected applyMastery(_on: boolean): void { this.dress(); }

  /** Eyes and hands for the state the character is in. */
  private dress(): void {
    const e = this.execOn, m = this.mastered;
    this.setEyeWhite(e ? JUS.damned : this.willTarget ? JUS.willPale : JUS.white);
    this.forEachHandLayer(0, (a) => { a.setRadius(m ? 12 : 9); a.setFillStyle(e ? 0xff2a2a : this.tint(m ? JUS.will : JUS.gold), m ? 0.34 : 0.22); });
    this.forEachHandLayer(1, (a) => a.setFillStyle(e ? 0x16040a : this.tint(JUS.bronze), 1));
    this.forEachHandLayer(2, (a) => a.setFillStyle(e ? 0xb3142a : this.tint(m ? JUS.white : JUS.bright), 1));
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    const k = Math.min(1, delta / 150);
    this.flying += (this.flyTarget - this.flying) * k;
    this.will += (this.willTarget - this.will) * k;
    this.exec += ((this.execOn ? 1 : 0) - this.exec) * k;
    this.away = Math.max(0, this.away - delta);
    this.trailMs += delta;
    if (this.trailMs >= 40) {
      this.trailMs = 0;
      this.trail.unshift({ x, y });
      if (this.trail.length > 6) this.trail.pop();
    }
    super.update(delta, x, y, alpha);
  }

  protected emitTrail(x: number, y: number): void {
    if (this.will > 0.5) new JusticeFx(this.scene, this.tint).motes(x, y, 1, 6, 420, 5);
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    if (this.will > 0.05) {
      for (let i = this.trail.length - 1; i >= 1; i--) {
        const p = this.trail[i];
        g.fillStyle(this.tint(JUS.will), alpha * this.will * (1 - i / this.trail.length) * 0.35);
        g.fillCircle(p.x, p.y, 21 - i);
      }
      g.fillStyle(this.tint(JUS.will), a * 0.35 * this.will);
      g.fillCircle(x, y, 29);
    }
    if (this.flying > 0.05) {
      g.fillStyle(0x000000, alpha * 0.22 * this.flying);
      g.fillEllipse(x, y + 32, 36, 9);
      const beat = Math.sin(this.t * (this.execOn ? 9 : 6.5));
      const span = (this.exec > 0.5 ? 62 : 50) * this.flying;
      const tint = this.execOn ? executionerTint(this.tint) : this.tint;
      for (const s of [-1, 1]) wing(g, tint, x + s * 11, y - 5, span, s, beat, alpha, this.execOn);
    }
    if (this.exec > 0.05) {
      // The ring of thorns, standing behind the head.
      const hy = y - 13, r = 25 * this.exec;
      g.lineStyle(3.4, 0x16040a, alpha); g.strokeCircle(x, hy, r);
      g.lineStyle(1.6, 0xff3b3b, alpha); g.strokeCircle(x, hy, r);
      for (let i = 0; i < 9; i++) {
        const an = -Math.PI / 2 + (i - 4) * 0.36;
        g.fillStyle(i % 2 ? 0xb3142a : 0xff3b3b, alpha);
        blade(g, x + Math.cos(an) * (r - 1), hy + Math.sin(an) * (r - 1), an, (i % 2 ? 9 : 16) * this.exec, 3.2, 0.2);
      }
    }
  }

  /** Executioner only: the gold orb goes black and red. */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    if (this.exec < 0.05) return;
    const k = alpha * this.exec;
    g.fillStyle(0x12030a, k); g.fillCircle(x, y, 24);
    g.fillStyle(0x4a0a14, k); g.fillCircle(x, y + 1, 19);
    g.fillStyle(0x8c1020, k); g.fillCircle(x, y + 3, 15);
    g.fillStyle(0xc9202c, k); g.fillCircle(x, y + 6, 10);
    g.fillStyle(0xff6a4a, k * 0.7); g.fillEllipse(x, y + 12, 18, 6);
    g.lineStyle(1.8, 0xff5a4a, k * 0.8); g.beginPath(); g.arc(x, y, 19, Math.PI * 1.15, Math.PI * 1.85); g.strokePath();
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const tint = this.execOn ? executionerTint(this.tint) : this.tint;
    if (this.exec > 0.4) {
      // Brows down over burning eyes.
      const lx = Math.cos(this.facing) * 2.4, ly = Math.sin(this.facing) * 2;
      g.lineStyle(3, 0x12030a, alpha);
      for (const s of [-1, 1]) g.lineBetween(x + s * 13 + lx, y - 13 + ly, x + s * 2.5 + lx, y - 7 + ly);
    } else if (this.mastered) {
      this.drawHelm(g, x, y, alpha);
    } else {
      laurelCrown(g, this.tint, x, y - 18, 17, alpha);
    }
    this.drawSpear(g, tint, alpha);
  }

  /** The mastered head: a gold cap to the brow, a blue stone, and a pair of wings standing off it. */
  private drawHelm(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const flap = Math.sin(this.t * 2.4) * 0.05;
    for (const s of [-1, 1]) {
      for (let i = 3; i >= 0; i--) {
        const a = -Math.PI / 2 + s * (0.3 + i * 0.3 + flap);
        const len = 27 - i * 5;
        g.fillStyle(this.tint(JUS.umber), alpha * 0.8); blade(g, x + s * 15, y - 13, a, len + 2, 4.8, 0.55);
        g.fillStyle(this.tint(i % 2 ? JUS.marble : JUS.white), alpha); blade(g, x + s * 15, y - 13, a, len, 3.8, 0.55);
      }
      g.fillStyle(this.tint(JUS.umber), alpha); g.fillCircle(x + s * 15, y - 12, 5);
      g.fillStyle(this.tint(JUS.bright), alpha); g.fillCircle(x + s * 15, y - 12, 3.8);
    }
    const cap = (r: number, color: number, dy: number) => {
      g.fillStyle(this.tint(color), alpha);
      g.slice(x, y - 10 + dy, r, Math.PI, TAU, false);
      g.fillPath();
    };
    cap(18.5, JUS.umber, 0); cap(17, JUS.gold, 0); cap(12.5, JUS.bright, -1.5);
    g.fillStyle(this.tint(JUS.umber), alpha); g.fillRect(x - 19, y - 11.5, 38, 5);
    g.fillStyle(this.tint(JUS.bright), alpha); g.fillRect(x - 18, y - 10.8, 36, 3);
    g.fillStyle(this.tint(JUS.willDeep), alpha); g.fillCircle(x, y - 12, 4.4);
    g.fillStyle(this.tint(JUS.will), alpha); g.fillCircle(x, y - 12, 3.3);
    g.fillStyle(this.tint(JUS.white), alpha); g.fillCircle(x - 1, y - 13, 1.1);
  }

  /** The spear, in the right hand: upright at rest, levelled while Will Strike is loaded. */
  private drawSpear(g: Phaser.GameObjects.Graphics, tint: JusticeColorFn, alpha: number): void {
    const want = this.lit ? this.facing : -Math.PI / 2 + Math.cos(this.facing) * 0.32;
    this.spearA = Phaser.Math.Angle.RotateTo(this.spearA, want, 0.18);
    if (this.away > 0) return;
    const p = this.handPos(1);
    const len = this.mastered ? 72 : 62;
    const c = Math.cos(this.spearA), s = Math.sin(this.spearA);
    const bx = p.x - c * len * 0.42, by = p.y - s * len * 0.42;
    if (this.lit) for (let i = 0; i < 5; i++) {
      const d = len * (0.62 + i * 0.09);
      g.fillStyle(this.tint(i % 2 ? JUS.willPale : JUS.will), alpha * 0.9);
      flameLick(g, bx + c * d, by + s * d + 3, 13 + Math.sin(this.t * 13 + i * 2) * 5, 3.4, Math.sin(this.t * 9 + i) * 3);
    }
    if (this.mastered && !this.execOn) {
      // The pennant.
      const kx = bx + c * len * 0.6, ky = by + s * len * 0.6;
      const wave = Math.sin(this.t * 5) * 3;
      const d = Math.cos(this.facing) >= 0 ? -1 : 1;
      g.fillStyle(this.tint(JUS.willDeep), alpha); g.fillTriangle(kx, ky - 1, kx - c * 13, ky - s * 13 + 1, kx + d * 21, ky + 9 + wave);
      g.fillStyle(this.tint(JUS.will), alpha); g.fillTriangle(kx, ky, kx - c * 10, ky - s * 10, kx + d * 18, ky + 7 + wave);
    }
    spearShape(g, tint, bx, by, this.spearA, len, alpha, this.mastered ? 1.15 : 1, this.lit ? 1 : 0);
    // A thumb over the haft, so it is held rather than pinned on.
    g.fillStyle(tint(JUS.bronze), alpha); g.fillCircle(p.x, p.y, 4.6);
    g.fillStyle(tint(this.mastered ? JUS.white : JUS.bright), alpha); g.fillCircle(p.x, p.y, 3.6);
  }
}
