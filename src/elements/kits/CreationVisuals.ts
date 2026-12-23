import Phaser from 'phaser';
import { ArmHold, ArmPose, AvatarSpec, BaseAvatar, ColorFn, FxBase, TAU, easeIn, easeOut } from './ElementVisuals';

/**
 * Shared drawing kit for everything Creation renders: the artisan avatar (forge-hot ball
 * hands, a hammer it actually grips, and a gear crown), the Nexus machine sitting at the
 * centre of the arena, the persistent workshop aura, and every one-shot effect its abilities
 * throw off.
 *
 * The generic halves — the tween-backed animation runner and the character rig — live in
 * ElementVisuals.ts and are shared with the other elements. What stays here is what makes
 * Creation Creation: the forged shard, the riveted plank, the gear, and the palette.
 *
 * Colours must come from the CREATION palette below. The Witch skin swaps whole painters (see
 * skins/WitchFx.ts); everything else still routes through the owner's `creationColor` mapper, so a
 * palette skin is a table edit in SkinsKit rather than a sweep through this file.
 *
 * The one deliberate exception is the six potion colours: those are recipe identity (they key
 * the status tray and the info panel too), not element palette, so they are passed through raw.
 */

/** `(base) => displayed` — SkinsKit.creationColor bound to one owner. */
export type CreationColorFn = ColorFn;

export type { ArmGesture, ArmHold } from './ElementVisuals';

export const CREATION = {
  soot:     0x2a1206,
  iron:     0x4a2c14,
  timber:   0x6b4a2a,
  bronze:   0x8a4a1c,
  wood:     0x8a5a2a,
  rust:     0xa8551f,
  copper:   0xcc6622,
  tan:      0xcc8844,
  ember:    0xee8833,
  brass:    0xffaa44,
  gold:     0xffdd22,
  spark:    0xffee99,
  steel:    0x8891a8,
  silver:   0xccccdd,
  nexus:    0xff3399,
  nexusLit: 0xff88cc,
  white:    0xffffff,
} as const;

/** Bolt tier → the metal it was forged from. */
export const CREATION_TIER_COLORS: Record<'copper' | 'silver' | 'gold', number> = {
  copper: CREATION.copper,
  silver: CREATION.silver,
  gold: CREATION.gold,
};

// ── Primitives ────────────────────────────────────────────────────────────

/**
 * A forged shard: a chamfered metal splinter, squared off and riveted at the root, drawn out
 * to a chisel point. This is the primitive every Creation shape is built from — dagger blades,
 * shrapnel, sparks off the anvil, the wreath spikes and the avatar's crown all call it.
 *
 * `bend` pushes the tip sideways so a ring of shards reads as scattered debris rather than a
 * mechanically perfect starburst.
 */
export function forgedShard(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number,
  angle: number, len: number, halfW: number,
  bend = 0,
): void {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const px = -sin, py = cos;
  const at = (f: number, off: number) => ({
    x: cx + cos * len * f + px * (off + bend * f * f),
    y: cy + sin * len * f + py * (off + bend * f * f),
  });

  // Chamfered root, straight flanks, chisel tip. Six points a side, so the silhouette reads
  // as something that was cut and ground rather than something that grew.
  const pts = [
    at(0, halfW * 0.5), at(0.12, halfW), at(0.58, halfW * 0.78), at(0.9, halfW * 0.24),
    at(1, 0),
    at(0.9, -halfW * 0.24), at(0.58, -halfW * 0.78), at(0.12, -halfW), at(0, -halfW * 0.5),
  ];
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fillPath();
}

/** Layered shard: sooty iron shell, copper body, and a hot bevel along one ground edge. */
export function forgedShardLayered(
  g: Phaser.GameObjects.Graphics,
  tint: CreationColorFn,
  cx: number, cy: number,
  angle: number, len: number, halfW: number,
  bend: number, alpha: number,
): void {
  g.fillStyle(tint(CREATION.soot), alpha * 0.6);
  forgedShard(g, cx, cy, angle, len, halfW, bend);
  g.fillStyle(tint(CREATION.copper), alpha * 0.9);
  forgedShard(g, cx, cy, angle, len * 0.88, halfW * 0.7, bend * 0.8);
  // The bevel: a thin bright wedge along the upper flank. Without it a shard is a grey lump;
  // with it, it catches the forge light and reads as ground steel.
  const px = -Math.sin(angle), py = Math.cos(angle);
  g.fillStyle(tint(CREATION.spark), alpha * 0.85);
  forgedShard(
    g, cx + px * halfW * 0.34, cy + py * halfW * 0.34,
    angle, len * 0.72, halfW * 0.2, bend * 0.5,
  );
}

/** A stud with a lit corner — the punctuation that makes anything read as fabricated. */
export function rivet(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x: number, y: number, r: number, alpha = 1,
): void {
  g.fillStyle(tint(CREATION.soot), alpha * 0.9);
  g.fillCircle(x, y, r);
  g.fillStyle(tint(CREATION.brass), alpha);
  g.fillCircle(x, y, r * 0.72);
  g.fillStyle(tint(CREATION.spark), alpha * 0.9);
  g.fillCircle(x - r * 0.26, y - r * 0.28, r * 0.3);
}

/** A beveled bar with a rivet at each end — the stock Creation builds walls out of. */
export function craftPlank(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  cx: number, cy: number, angle: number, len: number, halfW: number, alpha = 1,
): void {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const px = -sin, py = cos;
  const quad = (f0: number, f1: number, w0: number, w1: number) => {
    g.beginPath();
    g.moveTo(cx + cos * len * f0 + px * w0, cy + sin * len * f0 + py * w0);
    g.lineTo(cx + cos * len * f1 + px * w1, cy + sin * len * f1 + py * w1);
    g.lineTo(cx + cos * len * f1 - px * w1, cy + sin * len * f1 - py * w1);
    g.lineTo(cx + cos * len * f0 - px * w0, cy + sin * len * f0 - py * w0);
    g.closePath();
    g.fillPath();
  };
  g.fillStyle(tint(CREATION.timber), alpha);
  quad(-0.5, 0.5, halfW, halfW);
  // Lit top edge, shadowed underside — a flat bar has no weight without both.
  g.fillStyle(tint(CREATION.tan), alpha * 0.9);
  quad(-0.5, 0.5, halfW, halfW * 0.55);
  g.fillStyle(tint(CREATION.soot), alpha * 0.5);
  quad(-0.5, 0.5, -halfW * 0.62, -halfW);
  rivet(g, tint, cx - cos * len * 0.4, cy - sin * len * 0.4, halfW * 0.42, alpha);
  rivet(g, tint, cx + cos * len * 0.4, cy + sin * len * 0.4, halfW * 0.42, alpha);
}

/** Toothed circle. Used by the avatar's crown, the Nexus rings and every gear-flavoured pulse. */
export function gearPath(
  g: Phaser.GameObjects.Graphics,
  cx: number, cy: number, r: number, teeth: number, rot: number,
  toothDepth = 0.26,
): void {
  const outer = r * (1 + toothDepth);
  const step = TAU / teeth;
  g.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = rot + i * step;
    // Root → tooth flank → tooth crown → flank → root: a square-ish tooth profile.
    const pts: Array<[number, number]> = [
      [a0, r], [a0 + step * 0.18, outer], [a0 + step * 0.38, outer], [a0 + step * 0.56, r],
      [a0 + step, r],
    ];
    for (const [a, rr] of pts) {
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      if (i === 0 && a === a0) g.moveTo(x, y); else g.lineTo(x, y);
    }
  }
  g.closePath();
}

/** Filled gear with a bore and a lit rim. */
export function drawGear(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  cx: number, cy: number, r: number, teeth: number, rot: number,
  body: number, rim: number, alpha = 1,
): void {
  g.fillStyle(tint(body), alpha);
  gearPath(g, cx, cy, r, teeth, rot);
  g.fillPath();
  g.lineStyle(Math.max(1, r * 0.1), tint(rim), alpha * 0.95);
  gearPath(g, cx, cy, r, teeth, rot);
  g.strokePath();
  g.fillStyle(tint(CREATION.soot), alpha * 0.85);
  g.fillCircle(cx, cy, r * 0.3);
  g.lineStyle(Math.max(1, r * 0.08), tint(rim), alpha * 0.7);
  g.strokeCircle(cx, cy, r * 0.52);
}

/**
 * A wall face built out of riveted planks: backing board, horizontal boards with grain and a
 * lit top bevel each, corner studs, and a copper frame. Drawn centred on the origin so the
 * caller can hold one Graphics per wall and just move it.
 */
export function plankPanel(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  w: number, h: number, alpha = 1,
  opts: { boardH?: number; frame?: number; steel?: boolean } = {},
): void {
  const hw = w / 2, hh = h / 2;
  g.fillStyle(tint(CREATION.soot), alpha * 0.95);
  g.fillRect(-hw, -hh, w, h);

  // Steel plating (built while an Overclock arm is running): the same panel construction in
  // plate rather than board — no grain, a hard specular bevel, and a silver frame.
  const steel = opts.steel === true;
  const boardH = opts.boardH ?? (steel ? 20 : 15);
  const rows = Phaser.Math.Clamp(Math.round(h / boardH), 1, 12);
  const bh = h / rows;
  for (let i = 0; i < rows; i++) {
    const y = -hh + i * bh;
    const tone = steel
      ? (i % 2 === 0 ? CREATION.steel : CREATION.iron)
      : (i % 2 === 0 ? CREATION.wood : CREATION.timber);
    g.fillStyle(tint(tone), alpha);
    g.fillRect(-hw + 1.5, y + 1, w - 3, bh - 2);
    // Lit bevel across the top of the board, shadow under it.
    g.fillStyle(tint(steel ? CREATION.silver : CREATION.tan), alpha * (steel ? 0.9 : 0.75));
    g.fillRect(-hw + 1.5, y + 1, w - 3, Math.min(2.5, bh * 0.22));
    g.fillStyle(tint(CREATION.soot), alpha * 0.45);
    g.fillRect(-hw + 1.5, y + bh - 2.5, w - 3, 1.5);
    if (steel) {
      // Weld seam down each plate join instead of grain.
      g.lineStyle(1.4, tint(CREATION.soot), alpha * 0.5);
      g.lineBetween(-hw + 3, y + bh - 1, hw - 3, y + bh - 1);
      continue;
    }
    // Two grain runs per board, offset so no two rows look stamped from the same die.
    g.lineStyle(1, tint(CREATION.soot), alpha * 0.3);
    for (let k = 0; k < 2; k++) {
      const gy = y + bh * (0.36 + k * 0.3);
      g.lineBetween(-hw + 4 + (i % 3) * 6, gy, hw - 4 - ((i + k) % 3) * 7, gy);
    }
  }

  g.lineStyle(opts.frame ?? (steel ? 3 : 2), tint(steel ? CREATION.silver : CREATION.copper), alpha * 0.95);
  g.strokeRect(-hw, -hh, w, h);
  const rr = Math.min(3.4, Math.min(w, h) * 0.16);
  if (rr > 1.2) {
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        rivet(g, tint, sx * (hw - rr - 2), sy * (hh - rr - 2), rr, alpha);
      }
    }
  }
}

/**
 * The dashed drafting frame every Creation build starts life as: corner brackets, a faint
 * grid, dimension ticks along two edges, and a marching-ants outline. `phase` animates the
 * dashes so a held preview looks like it is being drawn rather than sitting there.
 */
export function blueprintFrame(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  w: number, h: number, alpha: number, phase: number,
): void {
  const hw = w / 2, hh = h / 2;
  g.fillStyle(tint(CREATION.copper), alpha * 0.12);
  g.fillRect(-hw, -hh, w, h);

  // Grid: a drafting sheet under the shape being sized.
  g.lineStyle(1, tint(CREATION.brass), alpha * 0.18);
  for (let x = -hw + 16; x < hw; x += 16) g.lineBetween(x, -hh, x, hh);
  for (let y = -hh + 16; y < hh; y += 16) g.lineBetween(-hw, y, hw, y);

  // Marching dashes around the perimeter.
  g.lineStyle(2, tint(CREATION.gold), alpha * 0.85);
  const per = 2 * (w + h);
  const dash = 9, gap = 7;
  for (let d = (phase * (dash + gap)) % (dash + gap); d < per; d += dash + gap) {
    const p0 = perimeterPoint(d, w, h), p1 = perimeterPoint(Math.min(d + dash, per), w, h);
    // Skip the segment that wraps a corner — a straight line across it looks like a crack.
    if (Math.abs(p0.side - p1.side) < 0.5) g.lineBetween(p0.x, p0.y, p1.x, p1.y);
  }

  // Corner brackets and dimension ticks.
  const arm = Math.min(12, Math.min(w, h) * 0.35);
  g.lineStyle(2.5, tint(CREATION.spark), alpha * 0.9);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      g.lineBetween(sx * hw, sy * hh, sx * (hw - arm), sy * hh);
      g.lineBetween(sx * hw, sy * hh, sx * hw, sy * (hh - arm));
    }
  }
  g.lineStyle(1.5, tint(CREATION.brass), alpha * 0.6);
  g.lineBetween(-hw, hh + 5, hw, hh + 5);
  g.lineBetween(-hw, hh + 2, -hw, hh + 8);
  g.lineBetween(hw, hh + 2, hw, hh + 8);
  g.lineBetween(hw + 5, -hh, hw + 5, hh);
  g.lineBetween(hw + 2, -hh, hw + 8, -hh);
  g.lineBetween(hw + 2, hh, hw + 8, hh);
}

/** Walks a centred rectangle's perimeter; `side` identifies which edge so dashes never wrap. */
function perimeterPoint(d: number, w: number, h: number): { x: number; y: number; side: number } {
  const hw = w / 2, hh = h / 2;
  if (d < w) return { x: -hw + d, y: -hh, side: 0 };
  if (d < w + h) return { x: hw, y: -hh + (d - w), side: 1 };
  if (d < 2 * w + h) return { x: hw - (d - w - h), y: hh, side: 2 };
  return { x: -hw, y: hh - (d - 2 * w - h), side: 3 };
}

// ── Part painters ─────────────────────────────────────────────────────────
//
// Each draws one persistent world object into a Graphics at the local origin, pointing along
// +x where direction matters, so the kit can hold one Graphics per object and just move and
// rotate it. Redrawing every frame would be wasted work — these shapes never change.

/** A throwing dagger: ground blade with a fuller, brass crossguard, wrapped grip, pommel. */
export function drawDagger(g: Phaser.GameObjects.Graphics, tint: CreationColorFn): void {
  g.clear();
  g.fillStyle(tint(CREATION.soot), 0.9);
  forgedShard(g, -2, 0, 0, 20, 3.4);
  g.fillStyle(tint(CREATION.silver), 1);
  forgedShard(g, -2, 0, 0, 19, 2.8);
  // The fuller — the groove down the middle of the blade.
  g.fillStyle(tint(CREATION.steel), 0.95);
  g.fillRect(1, -0.7, 12, 1.4);
  g.fillStyle(tint(CREATION.white), 0.85);
  g.fillRect(0, -2.2, 14, 0.9);
  // Crossguard, grip, pommel.
  g.fillStyle(tint(CREATION.brass), 1);
  g.fillRect(-4, -4.5, 2.6, 9);
  g.fillStyle(tint(CREATION.iron), 1);
  g.fillRect(-9, -2, 5.2, 4);
  g.lineStyle(1, tint(CREATION.soot), 0.8);
  g.lineBetween(-8, -2, -8, 2);
  g.lineBetween(-6.2, -2, -6.2, 2);
  rivet(g, tint, -10, 0, 2.2);
}

/** A charged bolt: a forged cartridge with a tier-coloured jacket and a hot tail. */
export function drawBolt(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  tier: 'copper' | 'silver' | 'gold',
): void {
  g.clear();
  const metal = CREATION_TIER_COLORS[tier];
  g.fillStyle(tint(CREATION.soot), 0.85);
  forgedShard(g, -8, 0, 0, 18, 5.4);
  g.fillStyle(tint(metal), 1);
  forgedShard(g, -8, 0, 0, 17, 4.4);
  // Driving bands, then the lit crown along the top flank.
  g.fillStyle(tint(CREATION.iron), 0.9);
  g.fillRect(-6, -4.2, 1.8, 8.4);
  g.fillRect(-2.5, -3.8, 1.6, 7.6);
  g.fillStyle(tint(CREATION.white), 0.55);
  forgedShard(g, -7, -1.3, 0, 13, 1.1);
  // Hot tail where the charge is still burning off.
  g.fillStyle(tint(CREATION.ember), 0.8);
  g.fillCircle(-8.5, 0, 3);
  g.fillStyle(tint(CREATION.spark), 0.9);
  g.fillCircle(-8.5, 0, 1.5);
}

/**
 * A combination wrench, drawn centred on its balance point so it spins end over end: a box
 * ring at one end, an open jaw at the other, and a knurled shaft between them. Redrawn once
 * into a Graphics the kit then rotates — the shape never changes, only its angle.
 */
export function wrenchShape(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  cx: number, cy: number, angle: number, scale = 1, alpha = 1,
): void {
  const cos = Math.cos(angle) * scale, sin = Math.sin(angle) * scale;
  const px = -sin, py = cos;
  /** Local (along-shaft, across-shaft) → world. */
  const at = (f: number, o: number) => ({ x: cx + cos * f + px * o, y: cy + sin * f + py * o });
  const slab = (f0: number, f1: number, halfW: number, color: number, alp: number) => {
    g.fillStyle(tint(color), alp * alpha);
    const a = at(f0, halfW), b = at(f1, halfW), c = at(f1, -halfW), d = at(f0, -halfW);
    g.beginPath();
    g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y);
    g.closePath();
    g.fillPath();
  };

  // Shaft, with a lit top face and three knurled grip notches.
  slab(-12, 12, 4, CREATION.soot, 0.9);
  slab(-12, 12, 3.2, CREATION.steel, 1);
  g.fillStyle(tint(CREATION.silver), 0.9 * alpha);
  const lit0 = at(-12, -3.2), lit1 = at(12, -3.2), lit2 = at(12, -1.8), lit3 = at(-12, -1.8);
  g.beginPath();
  g.moveTo(lit0.x, lit0.y); g.lineTo(lit1.x, lit1.y); g.lineTo(lit2.x, lit2.y); g.lineTo(lit3.x, lit3.y);
  g.closePath();
  g.fillPath();
  for (let i = 0; i < 3; i++) slab(-4 + i * 4, -2.6 + i * 4, 2.6, CREATION.soot, 0.5);

  // Box end: a ring with a hex bore.
  const box = at(-15, 0);
  g.fillStyle(tint(CREATION.soot), 0.9 * alpha);
  g.fillCircle(box.x, box.y, 8 * scale);
  g.fillStyle(tint(CREATION.steel), alpha);
  g.fillCircle(box.x, box.y, 6.8 * scale);
  g.fillStyle(tint(CREATION.silver), 0.85 * alpha);
  g.fillCircle(box.x - px * 1.2 * scale, box.y - py * 1.2 * scale, 5.4 * scale);
  g.fillStyle(tint(CREATION.soot), alpha);
  g.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6 + angle;
    const hx = box.x + Math.cos(a) * 3.6 * scale, hy = box.y + Math.sin(a) * 3.6 * scale;
    if (i === 0) g.moveTo(hx, hy); else g.lineTo(hx, hy);
  }
  g.closePath();
  g.fillPath();

  // Open end: a throat with two jaws splayed off it, like a real spanner head.
  const throat = at(10, 0);
  g.fillStyle(tint(CREATION.soot), 0.9 * alpha);
  g.fillCircle(throat.x, throat.y, 6.4 * scale);
  for (const s of [-1, 1]) {
    const root = at(9, s * 2.6);
    g.fillStyle(tint(CREATION.soot), 0.9 * alpha);
    forgedShard(g, root.x, root.y, angle + s * 0.3, 13 * scale, 5 * scale);
  }
  g.fillStyle(tint(CREATION.steel), alpha);
  g.fillCircle(throat.x, throat.y, 5.2 * scale);
  for (const s of [-1, 1]) {
    const root = at(9, s * 2.6);
    g.fillStyle(tint(CREATION.steel), alpha);
    forgedShard(g, root.x, root.y, angle + s * 0.3, 11.6 * scale, 3.8 * scale);
    // The bright ground face on the inside of each jaw — where a spanner actually shines.
    g.fillStyle(tint(CREATION.white), 0.55 * alpha);
    forgedShard(g, root.x, root.y, angle + s * 0.3, 9 * scale, 1 * scale);
  }
  rivet(g, tint, throat.x, throat.y, 2 * scale, alpha);
}

/** The thrown wrench, drawn once at the local origin — the kit rotates the Graphics. */
export function drawWrench(g: Phaser.GameObjects.Graphics, tint: CreationColorFn): void {
  g.clear();
  wrenchShape(g, tint, 0, 0, 0, 1, 1);
}

/**
 * An Automaton: a squat clockwork drum on two stubby legs, with a single lit eye and a
 * wind-up key turning on its back. Redrawn each frame — `t` drives the waddle and the key.
 */
export function drawAutomaton(g: Phaser.GameObjects.Graphics, tint: CreationColorFn, t: number): void {
  g.clear();
  const step = Math.sin(t * 7);
  // Legs, waddling out of phase.
  g.fillStyle(tint(CREATION.iron), 1);
  for (const sx of [-1, 1]) {
    const lift = Math.max(0, sx * step) * 3;
    g.fillRect(sx * 5 - 2.4, 8 - lift, 4.8, 6);
    g.fillRect(sx * 5 - 4, 13 - lift, 8, 3);
  }
  // Wind-up key, always turning.
  drawGear(g, tint, 0, -13, 5.5, 6, t * 4, CREATION.bronze, CREATION.brass, 1);
  // Drum body with hoops.
  g.fillStyle(tint(CREATION.soot), 1);
  g.fillRoundedRect(-11, -10 + step * 0.8, 22, 20, 5);
  g.fillStyle(tint(CREATION.bronze), 1);
  g.fillRoundedRect(-9.5, -8.5 + step * 0.8, 19, 17, 4);
  g.fillStyle(tint(CREATION.copper), 1);
  g.fillRect(-9.5, -8.5 + step * 0.8, 19, 4);
  g.lineStyle(1.4, tint(CREATION.soot), 0.5);
  g.strokeRoundedRect(-9.5, -8.5 + step * 0.8, 19, 17, 4);
  // Eye, and the rivets holding the plate on.
  g.fillStyle(tint(CREATION.soot), 1);
  g.fillCircle(0, -1 + step * 0.8, 5);
  g.fillStyle(tint(CREATION.nexus), 0.95);
  g.fillCircle(0, -1 + step * 0.8, 3.4);
  g.fillStyle(tint(CREATION.white), 0.9);
  g.fillCircle(-1, -2 + step * 0.8, 1.3);
  for (const sx of [-1, 1]) rivet(g, tint, sx * 7, 5 + step * 0.8, 2);
}

/** A Springboard / speed pad: a sprung steel plate with launch chevrons and end coils. */
export function drawSpeedPad(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn, w: number, h: number,
): void {
  g.clear();
  const hw = w / 2, hh = h / 2;
  g.fillStyle(tint(CREATION.soot), 0.95);
  g.fillRect(-hw, -hh, w, h);
  g.fillStyle(tint(CREATION.steel), 0.95);
  g.fillRect(-hw + 1.5, -hh + 1.5, w - 3, h - 3);
  g.fillStyle(tint(CREATION.silver), 0.9);
  g.fillRect(-hw + 1.5, -hh + 1.5, w - 3, Math.max(2, h * 0.22));
  // Chevrons pointing along the pad — the read for "this throws you".
  const rows = Math.max(1, Math.floor(w / 14));
  g.lineStyle(2.2, tint(CREATION.spark), 0.9);
  for (let i = 0; i < rows; i++) {
    const x = -hw + 6 + i * (w - 10) / rows;
    g.lineBetween(x, hh - 3, x + 5, 0);
    g.lineBetween(x + 5, 0, x, -hh + 3);
  }
  // Compression coils under each end.
  g.lineStyle(1.6, tint(CREATION.brass), 0.9);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      g.lineBetween(sx * (hw - 5), -hh + 2 + i * (h - 4) / 3, sx * (hw - 1), -hh + 4 + i * (h - 4) / 3);
    }
  }
  g.lineStyle(2, tint(CREATION.copper), 0.95);
  g.strokeRect(-hw, -hh, w, h);
}

/** A spiked block: a plank crate with ground spikes driven out through every face. */
export function drawSpikedPanel(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn, w: number, h: number,
  invincible: boolean, steel = false,
): void {
  g.clear();
  const hw = w / 2, hh = h / 2;
  // Spikes first so their roots vanish under the crate face.
  const perSide = Math.max(2, Math.round(w / 18));
  for (let i = 0; i < perSide; i++) {
    const f = (i + 0.5) / perSide;
    const spikes: Array<[number, number, number]> = [
      [-hw + f * w, -hh, -Math.PI / 2],
      [-hw + f * w, hh, Math.PI / 2],
      [-hw, -hh + f * h, Math.PI],
      [hw, -hh + f * h, 0],
    ];
    for (const [sx, sy, sa] of spikes) {
      g.fillStyle(tint(CREATION.soot), 0.9);
      forgedShard(g, sx, sy, sa, 13, 3.4);
      g.fillStyle(tint(CREATION.silver), 1);
      forgedShard(g, sx, sy, sa, 11, 2.4);
      g.fillStyle(tint(CREATION.white), 0.7);
      forgedShard(g, sx, sy, sa, 7, 0.9);
    }
  }
  plankPanel(g, tint, w, h, 1, { boardH: 17, steel });
  // Hazard banding across the face. Drawn as a staircase of clipped slices rather than true
  // diagonals — Graphics does not clip, and honest diagonals spill out past the crate.
  g.fillStyle(tint(invincible ? CREATION.nexus : CREATION.rust), invincible ? 0.55 : 0.45);
  const slices = 8;
  const sh = h / slices;
  for (let r = 0; r < slices; r++) {
    for (let x = -hw - h + r * sh; x < hw; x += 15) {
      const x0 = Math.max(-hw, x), x1 = Math.min(hw, x + 7);
      if (x1 > x0) g.fillRect(x0, hh - (r + 1) * sh, x1 - x0, sh);
    }
  }
  g.lineStyle(2, tint(invincible ? CREATION.nexusLit : CREATION.ember), 0.95);
  g.strokeRect(-hw, -hh, w, h);
}


// ── Q — Self-Destruct ─────────────────────────────────────────────────────

/**
 * The comical remote, centred on 0,0 and standing upright: a chunky steel brick with a
 * hazard-striped skirt, a whip antenna with a blinking tip, two little knobs, and one enormous
 * red dome button under a brass collar. `press` 0→1 drives the dome down into the collar.
 */
export function drawSelfDestructRemote(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn, press: number, t: number, alpha = 1,
): void {
  const w = 22, h = 30;
  // Antenna first so the body overlaps its root.
  g.lineStyle(1.6, tint(CREATION.silver), alpha);
  g.lineBetween(-w / 2 + 4, -h / 2 + 2, -w / 2 - 2, -h / 2 - 16);
  const tip = Math.sin(t * 14) > 0 ? 1 : 0.4;
  g.fillStyle(tint(0xff2233), alpha * tip);
  g.fillCircle(-w / 2 - 2, -h / 2 - 16, 2.6);
  // Body: sooty shell, steel face, lit top edge.
  g.fillStyle(tint(0x000000), alpha * 0.35);
  g.fillRoundedRect(-w / 2 + 2, -h / 2 + 3, w, h, 4);
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillRoundedRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2, 5);
  g.fillStyle(tint(CREATION.steel), alpha);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, 4);
  g.fillStyle(tint(CREATION.silver), alpha * 0.7);
  g.fillRect(-w / 2 + 2, -h / 2 + 1.5, w - 4, 1.5);
  // Hazard skirt along the bottom.
  for (let i = 0; i < 6; i++) {
    const x0 = -w / 2 + i * (w / 5) - 2;
    g.fillStyle(tint(i % 2 === 0 ? CREATION.gold : CREATION.soot), alpha);
    g.beginPath();
    g.moveTo(Math.max(-w / 2, x0), h / 2 - 7);
    g.lineTo(Math.min(w / 2, x0 + 4.4), h / 2 - 7);
    g.lineTo(Math.min(w / 2, x0 + 2), h / 2 - 1.5);
    g.lineTo(Math.max(-w / 2, x0 - 2.4), h / 2 - 1.5);
    g.closePath();
    g.fillPath();
  }
  // Knobs and a status LED.
  rivet(g, tint, -w / 2 + 5, h / 2 - 11, 2, alpha);
  rivet(g, tint, w / 2 - 5, h / 2 - 11, 2, alpha);
  g.fillStyle(tint(press > 0.5 ? 0xff3344 : 0x66ff66), alpha);
  g.fillCircle(0, h / 2 - 11, 1.6);
  // The button: brass collar, red dome that sinks and darkens as it is pushed.
  const by = -3;
  g.fillStyle(tint(CREATION.bronze), alpha);
  g.fillCircle(0, by, 9);
  g.fillStyle(tint(CREATION.brass), alpha);
  g.fillCircle(0, by, 7.6);
  const sink = press * 2.2;
  g.fillStyle(tint(press > 0.5 ? 0xaa1111 : 0xdd1a1a), alpha);
  g.fillCircle(0, by + sink, 6.6 - press * 0.8);
  g.fillStyle(tint(0xff5555), alpha * (1 - press * 0.6));
  g.fillCircle(-1.6, by - 1.6 + sink, 3);
  g.fillStyle(tint(CREATION.white), alpha * 0.8 * (1 - press));
  g.fillCircle(-2.4, by - 2.6 + sink, 1.3);
}

/** Fixed crack paths for the ruined Nexus, so they don't crawl from frame to frame. */
const NEXUS_RUIN_CRACKS = [0.35, 1.6, 2.7, 3.9, 5.2].map((a, i) => ({
  a,
  pts: [0, 0.35, 0.6, 0.85, 1].map((f, k) => ({ f, off: k === 0 ? 0 : ((i * 7 + k * 3) % 5 - 2) * 2.4 })),
}));

/**
 * The Nexus after Self-Destruct: a scorch on the floor, a cracked ash-grey plinth, a gear
 * knocked off its axle, ember veins still glowing in the cracks, a dead core and smoke curling
 * off it. `repair` 0→1 is the rebuild: the embers cool, a brass progress ring closes round the
 * plinth, and the core starts to flicker pink again just before it powers back on.
 */
export function drawNexusRuin(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn, x: number, y: number, t: number, repair: number,
): void {
  const ash = 0x4a4440, ashLit = 0x6e6660, char = 0x1a1412;
  // Scorch.
  g.fillStyle(tint(char), 0.45);
  g.fillEllipse(x, y + 4, 128, 92);
  g.fillStyle(tint(char), 0.35);
  g.fillEllipse(x, y + 4, 96, 70);
  // Plinth, chipped: an octagon of ash with two bites taken out of the rim.
  const oct = (r: number) => {
    g.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const bite = i === 2 || i === 5 ? 0.78 : 1;
      const px = x + Math.cos(a) * r * bite, py = y + Math.sin(a) * r * bite;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
  };
  g.fillStyle(tint(char), 1); oct(40); g.fillPath();
  g.fillStyle(tint(ash), 1); oct(35); g.fillPath();
  g.lineStyle(2, tint(ashLit), 0.7); oct(37); g.strokePath();
  // The big gear lies knocked off-centre and tilted; the small one is gone entirely.
  drawGear(g, tint, x + 9, y + 6, 24, 14, 0.4, char, ash, 0.95);
  // Ember veins in the cracks.
  const glow = (0.55 + 0.35 * Math.sin(t * 5)) * (1 - repair * 0.75);
  for (const c of NEXUS_RUIN_CRACKS) {
    const cos = Math.cos(c.a), sin = Math.sin(c.a);
    g.lineStyle(2.2, tint(CREATION.ember), glow);
    g.beginPath();
    c.pts.forEach((p, k) => {
      const r = 6 + p.f * 30;
      const px = x + cos * r - sin * p.off, py = y + sin * r + cos * p.off;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    });
    g.strokePath();
  }
  // Dead core; it starts to flicker back to life over the last stretch of the rebuild.
  g.fillStyle(tint(char), 1);
  g.fillCircle(x, y, 9);
  g.fillStyle(tint(ashLit), 0.8);
  g.fillCircle(x - 2, y - 2, 3);
  if (repair > 0.7 && Math.random() < (repair - 0.7) * 3) {
    g.fillStyle(tint(CREATION.nexus), 0.7);
    g.fillCircle(x, y, 7);
    g.fillStyle(tint(CREATION.nexusLit), 0.8);
    g.fillCircle(x, y, 4);
  }
  // Smoke curling off it.
  for (let i = 0; i < 4; i++) {
    const k = ((t * 0.45 + i / 4) % 1);
    const sx = x + Math.sin(t * 1.3 + i * 2) * 8 + (i - 1.5) * 9;
    const sy = y - 8 - k * 70;
    g.fillStyle(tint(0x3a3634), 0.42 * (1 - k) * (1 - repair * 0.5));
    g.fillCircle(sx, sy, 6 + k * 14);
  }
  // Rebuild progress: a brass ring of dashes closing round the plinth.
  const dashes = 24;
  for (let i = 0; i < dashes; i++) {
    const a0 = -Math.PI / 2 + (i / dashes) * TAU;
    const on = i / dashes < repair;
    g.lineStyle(3, tint(on ? CREATION.brass : char), on ? 0.9 : 0.4);
    g.beginPath(); g.arc(x, y, 48, a0, a0 + (TAU / dashes) * 0.6, false); g.strokePath();
  }
}

/**
 * One bit of torn scrap — grey plate, not forge copper, so the shrapnel littering the floor
 * reads as wreckage rather than as Creation's own stock. Soot shell, steel body, silver bevel.
 */
export function scrapShard(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  cx: number, cy: number, angle: number, len: number, halfW: number, bend: number, alpha: number,
): void {
  g.fillStyle(tint(CREATION.soot), alpha * 0.85);
  forgedShard(g, cx, cy, angle, len, halfW, bend);
  g.fillStyle(tint(CREATION.steel), alpha);
  forgedShard(g, cx, cy, angle, len * 0.86, halfW * 0.68, bend * 0.8);
  const px = -Math.sin(angle), py = Math.cos(angle);
  g.fillStyle(tint(CREATION.silver), alpha * 0.9);
  forgedShard(g, cx + px * halfW * 0.3, cy + py * halfW * 0.3, angle, len * 0.66, halfW * 0.2, bend * 0.5);
}

/** A brewed potion resting on the Nexus: shouldered flask, cork, liquid line, bubbles. */
export function drawFlask(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn, color: number, t: number,
): void {
  g.clear();
  // Glass body.
  g.fillStyle(tint(CREATION.white), 0.16);
  g.fillCircle(0, 2, 11);
  g.fillRect(-3.6, -13, 7.2, 12);
  // Liquid, with a meniscus that rocks as the bottle bobs.
  g.fillStyle(color, 0.95);
  g.fillCircle(0, 2, 9.2);
  g.fillRect(-2.8, -5 + Math.sin(t * 2.4) * 0.8, 5.6, 8);
  g.fillStyle(color, 0.45);
  g.fillCircle(0, 2, 12.5);
  // Bubbles rising through it.
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.5 + i / 3) % 1;
    g.fillStyle(tint(CREATION.white), 0.5 * (1 - p));
    g.fillCircle(-3 + i * 3, 7 - p * 11, 1.4 * (1 - p * 0.5));
  }
  // Neck collar, cork, and the specular streak that makes it read as glass.
  g.fillStyle(tint(CREATION.brass), 1);
  g.fillRect(-4.6, -13.5, 9.2, 3);
  g.fillStyle(tint(CREATION.timber), 1);
  g.fillRect(-4, -18, 8, 5);
  g.fillStyle(tint(CREATION.tan), 1);
  g.fillRect(-4, -18, 8, 1.6);
  g.fillStyle(tint(CREATION.white), 0.7);
  g.fillEllipse(-4, 0, 3, 9);
  g.fillRect(-2.6, -11, 1.4, 6);
}

// ── CreationFx ────────────────────────────────────────────────────────────

export interface CreationExplosionOpts {
  /** Forged shrapnel flung outward. Defaults to radius/6. */
  shards?: number;
  /** Smoke puffs off the blast. Defaults to radius/26. */
  smoke?: number;
  /** Leave a scrap-litter mark on the ground. Default true. */
  debris?: boolean;
  depth?: number;
  duration?: number;
  /** Recolour the fireball core — mortar shells burn the potion's own colour. */
  core?: number;
}

/**
 * One-shot Creation effects. Cheap to construct — build one per owner and hand it that
 * owner's colour mapper.
 */
export class CreationFx extends FxBase {
  constructor(scene: Phaser.Scene, tint: CreationColorFn = (c) => c) {
    super(scene, tint);
  }

  /** Expanding shock front, stroked as a jittered polygon so it reads as dust, not as UI. */
  ring(x: number, y: number, fromR: number, toR: number, color: number, duration: number, width = 5, depth = 6): void {
    const c = this.tint(color);
    const segs = Phaser.Math.Clamp(Math.round(toR / 3.5), 36, 110);
    const jitter = Array.from({ length: segs }, () => 0.94 + Math.random() * 0.12);
    this.anim(depth, duration, (g, t) => {
      const r = fromR + (toR - fromR) * easeOut(t);
      g.lineStyle(Math.max(0.5, width * (1 - t)), c, 0.9 * (1 - t * t));
      g.beginPath();
      for (let i = 0; i <= segs; i++) {
        const a = (i % segs) / segs * TAU;
        const rr = r * (1 + (jitter[i % segs] - 1) * (1 - t * 0.6));
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.strokePath();
    });
  }

  /** Blown-out core — the first two frames of any real impact. */
  flash(x: number, y: number, radius: number, depth = 7): void {
    this.flashIn(x, y, radius, CREATION.white, CREATION.spark, depth);
  }

  /**
   * Forge sparks: white-hot chips that fly out fast, arc under gravity, cool through gold to
   * copper, and wink out. Each keeps a short streak behind it, which is what separates a spark
   * from a dot.
   */
  sparks(
    x: number, y: number, count: number,
    opts: { speed?: number; spread?: number; angle?: number; size?: number; life?: number; depth?: number; gravity?: number } = {},
  ): void {
    const speed = opts.speed ?? 150;
    const spread = opts.spread ?? Math.PI;
    const baseAngle = opts.angle ?? 0;
    const size = opts.size ?? 2.4;
    const life = opts.life ?? 480;
    const depth = opts.depth ?? 6;
    const grav = opts.gravity ?? 220;

    const parts = Array.from({ length: count }, () => {
      const a = baseAngle + (Math.random() - 0.5) * spread * 2;
      const v = speed * (0.4 + Math.random() * 0.95);
      return {
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        r: size * (0.55 + Math.random() * 0.8),
        hot: Math.random() < 0.5,
        delay: Math.random() * 0.16,
      };
    });

    this.anim(depth, life, (g, t) => {
      const secs = life / 1000;
      for (const p of parts) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        const tt = lt * secs;
        const ex = x + p.vx * tt;
        const ey = y + p.vy * tt + 0.5 * grav * tt * tt;
        // Streak: where it was two frames ago, drawn as a thinning tail.
        const bt = Math.max(0, tt - 0.045);
        const bx = x + p.vx * bt, by = y + p.vy * bt + 0.5 * grav * bt * bt;
        const fade = 1 - lt;
        g.lineStyle(p.r * fade, this.tint(p.hot ? CREATION.gold : CREATION.ember), 0.7 * fade);
        g.lineBetween(bx, by, ex, ey);
        g.fillStyle(this.tint(p.hot ? CREATION.spark : CREATION.brass), 0.95 * fade);
        g.fillCircle(ex, ey, p.r * fade);
        g.fillStyle(this.tint(CREATION.white), 0.6 * fade * fade);
        g.fillCircle(ex, ey, p.r * fade * 0.45);
      }
    });
  }

  /** Forge smoke: greasy puffs that swell and lift off the blast. */
  smoke(x: number, y: number, count: number, radius: number, depth = 4): void {
    const puffs = Array.from({ length: count }, () => ({
      ox: (Math.random() - 0.5) * radius * 1.2,
      oy: (Math.random() - 0.5) * radius * 0.8,
      r: radius * (0.25 + Math.random() * 0.3),
      drift: (Math.random() - 0.5) * 30,
      delay: Math.random() * 0.3,
    }));
    this.anim(depth, 1100, (g, t) => {
      for (const p of puffs) {
        const lt = (t - p.delay) / (1 - p.delay);
        if (lt <= 0) continue;
        g.fillStyle(this.tint(CREATION.soot), 0.32 * (1 - lt));
        g.fillCircle(x + p.ox + p.drift * lt, y + p.oy - 44 * lt, p.r * (0.6 + lt * 1.1));
      }
    });
  }

  /**
   * What a Creation blast leaves behind: scattered offcuts and bent nails, not a scorch. Reads
   * as "something was taken apart here" for a couple of seconds and then gets swept away.
   */
  debris(x: number, y: number, radius: number, depth = 1): void {
    const bits = Array.from({ length: 9 }, () => {
      const a = Math.random() * TAU;
      const d = Math.random() * radius * 0.8;
      return {
        x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7,
        ang: Math.random() * TAU,
        len: radius * (0.12 + Math.random() * 0.16),
      };
    });
    this.anim(depth, 2400, (g, t) => {
      const a = t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / 0.92;
      g.fillStyle(this.tint(CREATION.soot), 0.16 * a);
      g.fillEllipse(x, y, radius * 1.9, radius * 1.4);
      for (const b of bits) {
        g.fillStyle(this.tint(CREATION.timber), 0.5 * a);
        forgedShard(g, b.x, b.y, b.ang, b.len, b.len * 0.22);
      }
    });
  }

  /**
   * The body of a Creation detonation: a boiling ball of hot slag with overlapping lobes,
   * which reads as volume where one expanding disc always reads as placeholder.
   */
  slagball(x: number, y: number, radius: number, duration: number, core: number, depth = 6): void {
    const lobes = Array.from({ length: 9 }, (_, i) => ({
      ang: (i / 9) * TAU + Math.random() * 0.5,
      off: 0.25 + Math.random() * 0.4,
      r: 0.4 + Math.random() * 0.28,
      phase: Math.random() * TAU,
    }));
    this.anim(depth, duration, (g, t) => {
      const grow = 0.35 + easeOut(Math.min(1, t * 1.5)) * 0.75;
      const fade = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
      const wob = t * 9;
      const shell = [
        { c: CREATION.soot, s: 1.05, a: 0.5 },
        { c: CREATION.rust, s: 0.86, a: 0.78 },
        { c: CREATION.ember, s: 0.62, a: 0.85 },
        { c: core, s: 0.36, a: 0.9 },
      ];
      for (const layer of shell) {
        g.fillStyle(this.tint(layer.c), layer.a * fade);
        g.fillCircle(x, y, radius * grow * layer.s);
        for (const l of lobes) {
          const lr = radius * grow * layer.s * l.r * (0.85 + Math.sin(wob + l.phase) * 0.15);
          const ld = radius * grow * layer.s * l.off;
          g.fillCircle(x + Math.cos(l.ang) * ld, y + Math.sin(l.ang) * ld, lr);
        }
      }
      if (t < 0.5) {
        g.fillStyle(this.tint(CREATION.white), (1 - t / 0.5) * 0.85);
        g.fillCircle(x, y, radius * grow * 0.22);
      }
    });
  }

  /** Forged shrapnel: shards that spin as they fly and tumble to a stop. */
  shrapnel(x: number, y: number, count: number, radius: number, depth = 6, angle?: number, spread = Math.PI): void {
    const bits = Array.from({ length: count }, () => {
      const a = (angle ?? 0) + (Math.random() - 0.5) * spread * 2;
      return {
        ang: a,
        spin: (Math.random() - 0.5) * 22,
        dist: radius * (0.6 + Math.random() * 1.1),
        len: 7 + Math.random() * 9,
        w: 1.8 + Math.random() * 1.6,
        delay: Math.random() * 0.15,
      };
    });
    this.anim(depth, 620, (g, t) => {
      for (const b of bits) {
        const lt = (t - b.delay) / (1 - b.delay);
        if (lt <= 0) continue;
        const d = b.dist * easeOut(lt);
        const bx = x + Math.cos(b.ang) * d;
        const by = y + Math.sin(b.ang) * d + 40 * lt * lt;
        forgedShardLayered(g, this.tint, bx, by, b.ang + b.spin * lt, b.len, b.w, 0, 0.95 * (1 - lt));
      }
    });
  }

  /** Flash + slagball + stacked rings + shrapnel + sparks + smoke + debris. The whole package. */
  explosion(x: number, y: number, radius: number, opts: CreationExplosionOpts = {}): void {
    const shards = opts.shards ?? Math.round(radius / 6);
    const smokeCount = opts.smoke ?? Math.round(radius / 26);
    const dur = opts.duration ?? Math.round(320 + radius * 1.5);
    const depth = opts.depth ?? 6;
    const core = opts.core ?? CREATION.gold;

    if (opts.debris !== false) this.debris(x, y, radius * 0.6);
    this.slagball(x, y, radius * 0.72, dur, core, depth);
    this.flash(x, y, radius * 0.4, depth + 1);
    this.ring(x, y, radius * 0.2, radius * 1.12, CREATION.spark, Math.round(dur * 0.75), 6, depth);
    this.scene.time.delayedCall(70, () => this.ring(x, y, radius * 0.15, radius * 1.35, CREATION.brass, dur, 4, depth));
    this.scene.time.delayedCall(150, () => this.ring(x, y, radius * 0.1, radius * 1.5, CREATION.copper, dur, 3, depth));
    this.shrapnel(x, y, shards, radius * 0.9, depth);
    this.sparks(x, y, shards + 4, { speed: radius * 2.2, size: 2.6 + radius / 60, life: Math.round(dur * 1.3), depth });
    if (smokeCount > 0) this.smoke(x, y, smokeCount, radius * 0.85, depth - 2);
  }

  /**
   * A hammer head swinging down onto a point and throwing a spray of sparks off the strike.
   * Everything Creation "makes" lands on one of these — it is the element's punctuation mark.
   */
  hammerStrike(x: number, y: number, angle: number, scale = 1, depth = 7): void {
    const swing = 1.15;
    this.anim(depth, 260, (g, t) => {
      // Falls fast through the first third, then rebounds and fades.
      const drop = t < 0.35 ? easeIn(t / 0.35) : 1;
      const lift = t < 0.35 ? 0 : easeOut((t - 0.35) / 0.65) * 0.45;
      const a = angle - swing * (1 - drop) + swing * 0.4 * lift;
      const d = (34 - 20 * drop + 16 * lift) * scale;
      const hx = x + Math.cos(a) * d, hy = y + Math.sin(a) * d;
      const fade = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
      // Haft.
      g.lineStyle(4 * scale, this.tint(CREATION.timber), fade);
      g.lineBetween(hx + Math.cos(a) * 22 * scale, hy + Math.sin(a) * 22 * scale, hx, hy);
      // Head: a chamfered block with a lit face and a peen on the back.
      g.fillStyle(this.tint(CREATION.soot), fade);
      forgedShard(g, hx + Math.cos(a) * 9 * scale, hy + Math.sin(a) * 9 * scale, a + Math.PI, 20 * scale, 8 * scale);
      g.fillStyle(this.tint(CREATION.steel), fade);
      forgedShard(g, hx + Math.cos(a) * 8 * scale, hy + Math.sin(a) * 8 * scale, a + Math.PI, 17 * scale, 6.4 * scale);
      g.fillStyle(this.tint(CREATION.silver), fade * 0.9);
      forgedShard(g, hx + Math.cos(a) * 6 * scale, hy + Math.sin(a) * 6 * scale, a + Math.PI, 11 * scale, 2.4 * scale);
      if (t >= 0.3 && t < 0.5) {
        g.fillStyle(this.tint(CREATION.white), (1 - (t - 0.3) / 0.2) * 0.8);
        g.fillCircle(x, y, 11 * scale);
      }
    });
    this.scene.time.delayedCall(92, () => {
      this.sparks(x, y, Math.round(8 * scale), { speed: 190 * scale, size: 2.4 * scale, life: 420, depth });
      this.ring(x, y, 4 * scale, 26 * scale, CREATION.spark, 260, 3, depth - 1);
    });
  }

  /** Recoil flare at the barrel — sells that a bolt was actually thrown. */
  muzzleFlash(x: number, y: number, angle: number, scale = 1, depth = 6): void {
    this.anim(depth, 140, (g, t) => {
      const fade = 1 - t;
      g.fillStyle(this.tint(CREATION.spark), 0.75 * fade);
      forgedShard(g, x, y, angle, 24 * scale * (0.6 + t * 0.9), 8 * scale * fade);
      for (const s of [-1, 1]) {
        g.fillStyle(this.tint(CREATION.brass), 0.6 * fade);
        forgedShard(g, x, y, angle + s * 0.8, 13 * scale * (0.6 + t), 4 * scale * fade);
      }
      g.fillStyle(this.tint(CREATION.white), 0.85 * fade);
      g.fillCircle(x, y, 5.5 * scale * (1 - t * 0.4));
    });
    this.sparks(x, y, 4, { angle, spread: 0.6, speed: 140, size: 2, life: 320, depth });
  }

  /** Comet streak left behind a dash: sawdust and sparks kicked up along the path. */
  dashTrail(x1: number, y1: number, x2: number, y2: number, depth = 4): void {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    const puffs = Math.max(3, Math.round(dist / 26));
    this.anim(depth, 380, (g, t) => {
      const fade = 1 - t;
      for (let i = 0; i < puffs; i++) {
        const f = i / (puffs - 1 || 1);
        const px = x1 + (x2 - x1) * f, py = y1 + (y2 - y1) * f;
        const local = Math.max(0, fade - f * 0.35);
        const r = (4 + (1 - f) * 11) * local;
        if (r <= 0) continue;
        g.fillStyle(this.tint(CREATION.timber), 0.45 * local);
        g.fillCircle(px, py, r * 1.3);
        g.fillStyle(this.tint(CREATION.tan), 0.55 * local);
        g.fillCircle(px, py, r * 0.7);
      }
    });
    this.sparks(x1, y1, 8, { angle: angle + Math.PI, spread: 0.8, speed: 170, size: 2.4, life: 460, depth });
  }

  /**
   * Something coming apart into its parts: a ring of shards and planks thrown outward from a
   * point, over a settling dust pool. Used where a construct breaks or a burst erupts.
   */
  bloom(x: number, y: number, radius: number, petals = 10, depth = 4): void {
    const seeds = Array.from({ length: petals }, (_, i) => ({
      // Uneven lengths, staggered roots and per-petal delays: a ring of identical shards fired
      // from one point at one length reads as a starburst, so every one is out of step.
      ang: (i / petals) * TAU + (Math.random() - 0.5) * 0.9,
      root: radius * (0.1 + Math.random() * 0.3),
      len: radius * (0.32 + Math.random() * 0.6),
      w: radius * (0.09 + Math.random() * 0.08),
      bend: (Math.random() - 0.5) * radius * 0.35,
      delay: Math.random() * 0.3,
      plank: Math.random() < 0.35,
    }));
    this.anim(depth, 460, (g, t) => {
      const pool = 1 - easeIn(t);
      g.fillStyle(this.tint(CREATION.rust), 0.4 * pool);
      g.fillCircle(x, y, radius * 0.42 * easeOut(t));
      g.fillStyle(this.tint(CREATION.brass), 0.45 * pool);
      g.fillCircle(x, y, radius * 0.26 * easeOut(t));
      for (const s of seeds) {
        const lt = Math.max(0, (t - s.delay) / (1 - s.delay));
        const grow = easeOut(lt);
        const fade = 1 - easeIn(lt);
        const rx = x + Math.cos(s.ang) * s.root * grow;
        const ry = y + Math.sin(s.ang) * s.root * grow;
        if (s.plank) craftPlank(g, this.tint, rx, ry, s.ang, s.len * grow, s.w, 0.8 * fade);
        else forgedShardLayered(g, this.tint, rx, ry, s.ang, s.len * grow, s.w * (1 - lt * 0.4), s.bend * lt, 0.85 * fade);
      }
    });
    this.ring(x, y, radius * 0.15, radius, CREATION.brass, 400, 4, depth);
  }

  /**
   * Winding up: raw stock spirals inward onto a swelling ingot while a containment ring closes,
   * and a gear turns behind the whole thing. `follow` lets it track a moving caster.
   */
  channelCharge(
    x: number, y: number, radius: number, duration: number,
    follow?: () => { x: number; y: number } | null,
    depth = 6,
  ): void {
    const streaks = Array.from({ length: 12 }, (_, i) => ({
      ang: (i / 12) * TAU,
      spin: 1.5 + Math.random() * 1.3,
      phase: Math.random(),
      len: 8 + Math.random() * 7,
    }));
    this.anim(depth, duration, (g, t) => {
      const pos = follow?.() ?? null;
      const cx = pos ? pos.x : x;
      const cy = pos ? pos.y : y;
      const pulse = 0.86 + Math.sin(t * 30) * 0.14;

      drawGear(g, this.tint, cx, cy, radius * 0.8, 10, t * 3, CREATION.iron, CREATION.bronze, 0.35);

      for (const s of streaks) {
        const lt = (t * (1 + s.phase) + s.phase) % 1;
        const r = radius * (1 - easeIn(lt));
        const a = s.ang + t * s.spin * TAU;
        g.fillStyle(this.tint(CREATION.brass), 0.8 * (1 - lt * 0.6));
        forgedShard(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r, a + Math.PI, s.len * (1 - lt * 0.4), 2.2 * (1 - lt));
      }

      // The ingot taking shape at the centre.
      const cr = radius * (0.1 + easeIn(t) * 0.34) * pulse;
      g.fillStyle(this.tint(CREATION.soot), 0.55);
      g.fillCircle(cx, cy, cr * 1.4);
      g.fillStyle(this.tint(CREATION.rust), 0.8);
      g.fillCircle(cx, cy, cr);
      g.fillStyle(this.tint(CREATION.brass), 0.9);
      g.fillCircle(cx, cy, cr * 0.6);
      g.fillStyle(this.tint(CREATION.spark), 0.9 * easeIn(t));
      g.fillCircle(cx, cy, cr * 0.28);

      g.lineStyle(3, this.tint(CREATION.copper), 0.5 + 0.4 * easeIn(t));
      g.strokeCircle(cx, cy, radius * (1 - easeIn(t) * 0.55) * pulse);
    });
  }

  /**
   * Assembly: a blueprint frame snaps in, then boards drop into it one by one and a rivet is
   * driven at each corner. This is what "I built that" looks like — the alternative, a rect
   * that fades in, looks like a rendering bug.
   */
  assemble(x: number, y: number, w: number, h: number, duration = 340, depth = 5): void {
    const rows = Phaser.Math.Clamp(Math.round(h / 15), 1, 12);
    const order = Array.from({ length: rows }, (_, i) => i).sort(() => Math.random() - 0.5);
    this.anim(depth, duration, (g, t) => {
      g.setPosition(x, y);
      const frame = t < 0.25 ? t / 0.25 : 1 - Math.max(0, (t - 0.6) / 0.4);
      blueprintFrame(g, this.tint, w, h, frame * 0.9, t * 26);
      const bh = h / rows;
      for (let i = 0; i < rows; i++) {
        const slot = order.indexOf(i);
        const lt = Phaser.Math.Clamp((t - 0.15 - slot / rows * 0.6) / 0.3, 0, 1);
        if (lt <= 0) continue;
        // Board slides in from whichever side it is nearer, and settles.
        const from = (i % 2 === 0 ? -1 : 1) * w * (1 - easeOut(lt));
        craftPlank(g, this.tint, from, -h / 2 + i * bh + bh / 2, 0, w - 3, bh * 0.42, lt);
      }
      if (t > 0.75) {
        const rr = Math.min(3.4, Math.min(w, h) * 0.16);
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) rivet(g, this.tint, sx * (w / 2 - rr - 2), sy * (h / 2 - rr - 2), rr);
        }
      }
    });
    this.scene.time.delayedCall(Math.round(duration * 0.7), () => {
      this.sparks(x, y, 6, { speed: Math.max(w, h) * 1.6, size: 2.2, life: 380, depth: depth + 1 });
    });
  }

  /** A gear that spins up out of nothing and fades — a machine turning over somewhere. */
  gearPulse(x: number, y: number, radius: number, duration = 520, color: number = CREATION.brass, depth = 6): void {
    const teeth = Phaser.Math.Clamp(Math.round(radius / 4), 8, 20);
    this.anim(depth, duration, (g, t) => {
      const grow = easeOut(Math.min(1, t * 1.6));
      const fade = 1 - easeIn(t);
      drawGear(g, this.tint, x, y, radius * grow, teeth, t * 5, CREATION.iron, color, 0.75 * fade);
      g.lineStyle(2, this.tint(color), 0.5 * fade);
      g.strokeCircle(x, y, radius * grow * 1.5);
    });
  }

  /**
   * A short spark plume out of the back of a moving thing. Called on an accumulator from the
   * kit's update so a projectile leaves a live trail rather than a static streak.
   */
  emberTrail(x: number, y: number, angle: number, color: number, depth = 5): void {
    this.anim(depth, 260, (g, t) => {
      const fade = 1 - t;
      g.fillStyle(this.tint(color), 0.55 * fade);
      forgedShard(g, x, y, angle, 14 * (0.5 + t), 3 * fade);
      g.fillStyle(this.tint(CREATION.spark), 0.7 * fade * fade);
      g.fillCircle(x, y, 2.4 * fade);
    });
  }

  /** Launch chevrons pointing where a stack of built things is about to be thrown. */
  launchMarker(x: number, y: number, angle: number, duration: number, depth = 12): void {
    this.anim(depth, duration, (g, t) => {
      const pulse = 0.5 + 0.5 * Math.sin(t * 40);
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const px = -sin, py = cos;
      for (let i = 0; i < 3; i++) {
        const f = ((t * 2 + i / 3) % 1);
        const d = -6 + f * 22;
        g.lineStyle(3, this.tint(CREATION.gold), (0.4 + pulse * 0.5) * (1 - f * 0.5));
        g.beginPath();
        g.moveTo(x + cos * d - px * 8, y + sin * d - py * 8);
        g.lineTo(x + cos * (d + 9), y + sin * (d + 9));
        g.lineTo(x + cos * d + px * 8, y + sin * d + py * 8);
        g.strokePath();
      }
    });
  }

  /** A shell tumbling through the air toward a target — the mortar's flight body. */
  mortarShell(
    fromX: number, fromY: number, toX: number, toY: number,
    color: number, duration: number, depth = 9,
  ): void {
    const spin = 9 + Math.random() * 6;
    const arc = 70 + Phaser.Math.Distance.Between(fromX, fromY, toX, toY) * 0.22;
    this.anim(depth, duration, (g, t) => {
      const x = fromX + (toX - fromX) * t;
      // Parabolic lob, so a mortar reads as lobbed rather than fired flat.
      const y = fromY + (toY - fromY) * t - arc * Math.sin(Math.PI * t);
      const a = t * spin;
      g.fillStyle(this.tint(CREATION.soot), 0.85);
      forgedShard(g, x, y, a, 17, 6);
      g.fillStyle(color, 0.95);
      forgedShard(g, x, y, a, 14, 4.6);
      g.fillStyle(this.tint(CREATION.brass), 0.95);
      g.fillRect(x - 6, y - 2, 3, 4);
      g.fillStyle(this.tint(CREATION.white), 0.6);
      g.fillCircle(x - 2, y - 2, 1.6);
      // Smoke thread hanging behind it.
      for (let i = 1; i <= 4; i++) {
        const bt = Math.max(0, t - i * 0.05);
        const bx = fromX + (toX - fromX) * bt;
        const by = fromY + (toY - fromY) * bt - arc * Math.sin(Math.PI * bt);
        g.fillStyle(this.tint(CREATION.soot), 0.22 * (1 - i / 5));
        g.fillCircle(bx, by, 3 + i * 1.4);
      }
    });
  }

  /**
   * Q — Self-Destruct's orbital strike on one target. Two acts on one Graphics: first the lock
   * (counter-rotating brackets closing in, a crosshair and a blinking red pip, a hair-thin
   * guide laser dropping from the top of the screen), then the beam itself — a fat column of
   * nexus light slamming down with a white core, scan bands racing down it and a splash ring
   * where it meets the floor. The kit detonates the target exactly when the lock ends. `at` is
   * read every frame, so the strike follows a target that is still moving.
   */
  orbitalStrike(at: () => { x: number; y: number }, radius: number, lockMs: number, beamMs: number, depth = 12): void {
    const total = lockMs + beamMs;
    const lockT = lockMs / total;
    const top = -40;
    this.anim(depth, total, (g, t) => {
      const { x, y } = at();
      if (t < lockT) {
        const lt = t / lockT;
        const r = radius * (1.5 - easeOut(lt) * 0.85);
        const blink = Math.sin(lt * 34) > 0 ? 1 : 0.35;
        // Guide laser, flickering harder as the lock closes.
        g.lineStyle(1.2 + lt * 1.6, this.tint(0xff3344), (0.25 + lt * 0.45) * (0.7 + Math.random() * 0.3));
        g.lineBetween(x, top, x, y);
        // Brackets: four arcs that rotate one way while the inner four rotate the other.
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU + lt * 2.4;
          g.lineStyle(2.4, this.tint(0xff3344), 0.85);
          g.beginPath(); g.arc(x, y, r, a, a + 0.9, false); g.strokePath();
          const b = (k / 4) * TAU - lt * 3.1 + 0.4;
          g.lineStyle(1.4, this.tint(CREATION.gold), 0.7);
          g.beginPath(); g.arc(x, y, r * 0.62, b, b + 0.6, false); g.strokePath();
        }
        // Crosshair ticks and the pip.
        g.lineStyle(1.6, this.tint(0xff3344), 0.8);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU;
          g.lineBetween(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3,
            x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15);
        }
        g.fillStyle(this.tint(0xff2233), blink);
        g.fillCircle(x, y, 3.5);
        g.fillStyle(this.tint(CREATION.white), blink * 0.8);
        g.fillCircle(x - 1, y - 1, 1.3);
        return;
      }
      const bt = (t - lockT) / (1 - lockT);
      // Slams in at full width, then thins and fades out.
      const slam = bt < 0.12 ? bt / 0.12 : 1;
      const fade = bt < 0.55 ? 1 : 1 - (bt - 0.55) / 0.45;
      const w = radius * (0.95 - bt * 0.55) * slam;
      g.fillStyle(this.tint(CREATION.nexus), 0.28 * fade);
      g.fillRect(x - w * 1.5, top, w * 3, y - top);
      g.fillStyle(this.tint(CREATION.nexusLit), 0.65 * fade);
      g.fillRect(x - w * 0.75, top, w * 1.5, y - top);
      g.fillStyle(this.tint(CREATION.white), 0.95 * fade);
      g.fillRect(x - w * 0.28, top, w * 0.56, y - top);
      // Scan bands racing down the column.
      for (let k = 0; k < 4; k++) {
        const by = top + (((bt * 3.2 + k / 4) % 1) * (y - top));
        g.fillStyle(this.tint(CREATION.white), 0.55 * fade);
        g.fillRect(x - w * 0.9, by, w * 1.8, 3);
      }
      // Where it meets the floor: a squashed splash and a hot ring rolling out.
      g.fillStyle(this.tint(CREATION.nexusLit), 0.6 * fade);
      g.fillEllipse(x, y, w * 3.4, w * 1.3);
      g.fillStyle(this.tint(CREATION.white), 0.85 * fade);
      g.fillEllipse(x, y, w * 1.6, w * 0.6);
      g.lineStyle(3 * fade, this.tint(CREATION.spark), 0.8 * fade);
      g.strokeEllipse(x, y, radius * (1 + bt * 1.6) * 2, radius * (1 + bt * 1.6) * 0.8);
    });
  }
}

// ── CreationNexus ─────────────────────────────────────────────────────────

/**
 * The Nexus: the brewing machine parked at the arena centre for the whole match. A riveted
 * iron plinth carrying two counter-rotating gears around a caged energy core, with arcs that
 * crackle between the cage bars while it is brewing.
 *
 * It is on screen every second of a Creation match, so it is the one thing that has to hold up
 * to being looked at — hence its own class with its own clock rather than a stack of tweens.
 */
export class CreationNexus {
  protected g: Phaser.GameObjects.Graphics;
  protected t = 0;
  protected brewing = false;
  protected load = 0;
  protected awakened = false;
  protected arcSeeds = Array.from({ length: 6 }, () => Math.random());

  constructor(
    scene: Phaser.Scene,
    protected tint: CreationColorFn,
    public readonly x: number,
    public readonly y: number,
    depth = 3,
  ) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  /** Brewing spins the gears up and lights the cage. */
  setBrewing(on: boolean): void { this.brewing = on; }
  /** 0–2 bolts loaded — the core burns brighter as the recipe fills up. */
  setLoad(n: number): void { this.load = n; }
  /**
   * R+ Nexus Awakening: the core runs charged red instead of nexus pink, breathing hard and
   * throwing heat off the cage. It is the whole tell for "a wrench thrown at this becomes a
   * mech", so it has to be unmistakable from across the arena.
   */
  setAwakened(on: boolean): void { this.awakened = on; }

  update(delta: number): void {
    if (!this.g.active) return;
    const speed = this.brewing ? 3.4 : 1;
    this.t += (delta / 1000) * speed;
    const g = this.g;
    const { x, y } = this;
    g.clear();

    // Plinth: an octagonal iron base with a copper bevel and four corner studs.
    g.fillStyle(this.tint(CREATION.soot), 1);
    this.octagon(g, x, y, 40);
    g.fillPath();
    g.fillStyle(this.tint(CREATION.iron), 1);
    this.octagon(g, x, y, 35);
    g.fillPath();
    g.lineStyle(3, this.tint(CREATION.copper), 0.95);
    this.octagon(g, x, y, 37);
    g.strokePath();
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) rivet(g, this.tint, x + sx * 26, y + sy * 26, 4);
    }

    // Counter-rotating gears — the machine is visibly running even when idle.
    drawGear(g, this.tint, x, y, 28, 14, this.t * 0.9, CREATION.bronze, CREATION.brass, 0.95);
    drawGear(g, this.tint, x, y, 18, 10, -this.t * 1.5, CREATION.iron, CREATION.copper, 0.95);

    // Cage bars standing around the core.
    const glow = 0.5 + this.load * 0.2 + (this.brewing ? 0.3 : 0) + Math.sin(this.t * 6) * 0.1;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + this.t * 0.3;
      craftPlank(g, this.tint, x + Math.cos(a) * 13, y + Math.sin(a) * 13, a + Math.PI / 2, 13, 2.2, 0.9);
    }

    // The core. Awakened it runs on the hot half of the palette and beats harder — a heart
    // rather than a lamp — with a containment ring counting the charge down around it.
    const beat = this.awakened
      ? Math.pow(0.5 + 0.5 * Math.sin(this.t * 4.4), 2.2)
      : 0;
    const cr = 8 + this.load * 1.6 + Math.sin(this.t * 7) * 1.4 + beat * 3.4;
    const hot = this.awakened ? CREATION.rust : CREATION.nexus;
    const lit = this.awakened ? CREATION.ember : CREATION.nexusLit;
    g.fillStyle(this.tint(hot), (this.awakened ? 0.5 + beat * 0.3 : 0.35) * glow);
    g.fillCircle(x, y, cr * (this.awakened ? 2.6 : 2.1));
    g.fillStyle(this.tint(hot), 0.95);
    g.fillCircle(x, y, cr);
    g.fillStyle(this.tint(lit), 0.95);
    g.fillCircle(x, y, cr * 0.62);
    g.fillStyle(this.tint(CREATION.white), 0.9);
    g.fillCircle(x - cr * 0.2, y - cr * 0.24, cr * 0.28);
    if (this.awakened) {
      // Ring pulse rolling outward off every beat, plus veins of charge crawling up the cage.
      const roll = (this.t * 0.55) % 1;
      g.lineStyle(2.4 * (1 - roll), this.tint(CREATION.ember), 0.7 * (1 - roll));
      g.strokeCircle(x, y, 12 + roll * 30);
      g.lineStyle(1.8, this.tint(CREATION.spark), 0.45 + beat * 0.5);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + this.t * 0.3;
        g.lineBetween(x + Math.cos(a) * cr, y + Math.sin(a) * cr,
          x + Math.cos(a) * (13 + beat * 3), y + Math.sin(a) * (13 + beat * 3));
      }
    }

    // Arcs crackling between cage and core while a brew runs.
    if (this.brewing) {
      g.lineStyle(1.6, this.tint(CREATION.nexusLit), 0.85);
      for (let i = 0; i < this.arcSeeds.length; i++) {
        const a = this.arcSeeds[i] * TAU + this.t * 1.3;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 1; k <= 3; k++) {
          const r = (13 / 3) * k;
          const jitter = (Math.random() - 0.5) * 5;
          g.lineTo(x + Math.cos(a + jitter * 0.06) * r, y + Math.sin(a + jitter * 0.06) * r);
        }
        g.strokePath();
      }
    }
  }

  private octagon(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number): void {
    g.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
  }

  destroy(): void {
    this.g.destroy();
  }
}

// ── CreationMechRig ───────────────────────────────────────────────────────

/** What a potion welded onto one of the mech's arms turned it into. */
export type MechArmKind = 'chainsaw' | 'medcore' | 'grabber' | 'shield' | 'barrage' | 'overclock';

/** Signature colour for each attachment — its glow, its pips and its status chip. */
export const MECH_ARM_TONES: Record<MechArmKind, number> = {
  chainsaw: 0xff4466,
  medcore: 0x33dd66,
  grabber: 0xffcc22,
  shield: 0x66aaff,
  barrage: 0x99ff66,
  overclock: 0xcc88ff,
};

/** Everything the rig needs to know about one arm to draw it this frame. */
export interface MechArmView {
  kind: MechArmKind | null;
  /** Overclocked by the other arm — heavier housing, brighter coils. */
  boosted: boolean;
  /** 0–1 reach along the arm: the grabber lunging, the saw thrusting. */
  extend: number;
  /** 0–1 close: claw fingers shutting, shield bracing flat. */
  grip: number;
  /** Free-running phase — chain links marching, turbine blades turning. */
  spin: number;
  /** 0–1 overheat. Reddens the saw and vents steam off the housing. */
  heat: number;
  /** 0–1 recoil flash, decayed by the kit after each volley. */
  fire: number;
}

export function emptyMechArm(): MechArmView {
  return { kind: null, boosted: false, extend: 0, grip: 0, spin: 0, heat: 0, fire: 0 };
}

/** A tapered riveted beam between two points — every limb segment on the mech is one of these. */
function mechStrut(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x0: number, y0: number, x1: number, y1: number,
  halfW: number, body: number, alpha = 1,
): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const cos = Math.cos(a), sin = Math.sin(a);
  const px = -sin, py = cos;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  // Tapers toward the far end — a limb of constant width reads as a pipe, not a machine.
  const quad = (w0: number, w1: number, color: number, alp: number) => {
    g.fillStyle(tint(color), alp);
    g.beginPath();
    g.moveTo(cx - cos * len / 2 + px * w0, cy - sin * len / 2 + py * w0);
    g.lineTo(cx + cos * len / 2 + px * w1, cy + sin * len / 2 + py * w1);
    g.lineTo(cx + cos * len / 2 - px * w1, cy + sin * len / 2 - py * w1);
    g.lineTo(cx - cos * len / 2 - px * w0, cy - sin * len / 2 - py * w0);
    g.closePath();
    g.fillPath();
  };
  quad(halfW + 1.3, halfW * 0.78 + 1.3, CREATION.soot, alpha * 0.9);
  quad(halfW, halfW * 0.78, body, alpha);
  // Lit flank and shadowed flank: without both, the beam is a flat silhouette.
  g.lineStyle(Math.max(1, halfW * 0.46), tint(CREATION.tan), alpha * 0.55);
  g.lineBetween(x0 + px * halfW * 0.52, y0 + py * halfW * 0.52, x1 + px * halfW * 0.42, y1 + py * halfW * 0.42);
  g.lineStyle(Math.max(1, halfW * 0.36), tint(CREATION.soot), alpha * 0.45);
  g.lineBetween(x0 - px * halfW * 0.62, y0 - py * halfW * 0.62, x1 - px * halfW * 0.5, y1 - py * halfW * 0.5);
  rivet(g, tint, x0, y0, Math.max(1.6, halfW * 0.42), alpha);
}

/** A hydraulic ram alongside a limb segment: cylinder plus a rod that slides with `push`. */
function mechPiston(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x0: number, y0: number, x1: number, y1: number, push: number, alpha = 1,
): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  const cos = Math.cos(a), sin = Math.sin(a);
  g.lineStyle(4.4, tint(CREATION.iron), alpha);
  g.lineBetween(x0, y0, x0 + cos * len * 0.55, y0 + sin * len * 0.55);
  g.lineStyle(2.2, tint(CREATION.silver), alpha);
  const rodEnd = 0.5 + push * 0.5;
  g.lineBetween(x0 + cos * len * 0.5, y0 + sin * len * 0.5,
    x0 + cos * len * rodEnd, y0 + sin * len * rodEnd);
  g.lineStyle(1, tint(CREATION.spark), alpha * 0.5);
  g.lineBetween(x0 - sin * 1.4, y0 + cos * 1.4,
    x0 + cos * len * 0.5 - sin * 1.4, y0 + sin * len * 0.5 + cos * 1.4);
}

/** The default hand when a slot has no potion welded to it: a three-plate clamp fist. */
function mechFist(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x: number, y: number, ang: number, alpha: number,
): void {
  const cos = Math.cos(ang), sin = Math.sin(ang);
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillCircle(x, y, 8.4);
  g.fillStyle(tint(CREATION.bronze), alpha);
  g.fillCircle(x, y, 7);
  g.fillStyle(tint(CREATION.copper), alpha * 0.9);
  g.fillCircle(x - sin * 2, y + cos * 2, 4.6);
  for (const s of [-1, 0, 1]) {
    g.fillStyle(tint(CREATION.iron), alpha);
    forgedShard(g, x + cos * 4, y + sin * 4, ang + s * 0.5, 8, 2.4);
  }
  rivet(g, tint, x, y, 2.2, alpha);
}

/**
 * Chainsaw arm: a guide bar with a chain of teeth marching round it, a drive sprocket at the
 * root and a motor housing behind that. The chain is the whole point, so it is drawn as real
 * teeth walking the perimeter rather than a hatched band.
 */
function mechArmChainsaw(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x: number, y: number, ang: number, v: MechArmView, alpha: number,
): void {
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const px = -sin, py = cos;
  const barLen = v.boosted ? 34 : 28;
  const halfH = v.boosted ? 5.4 : 4.6;
  const at = (f: number, off: number) => ({ x: x + cos * f + px * off, y: y + sin * f + py * off });

  // Motor housing: a riveted drum with a pull-cord boss and cooling fins.
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillCircle(x, y, 9.6);
  g.fillStyle(tint(v.boosted ? CREATION.brass : CREATION.bronze), alpha);
  g.fillCircle(x, y, 8);
  for (let i = 0; i < 5; i++) {
    const a = ang + Math.PI / 2 + (i - 2) * 0.42;
    g.lineStyle(1.6, tint(CREATION.soot), alpha * 0.6);
    g.lineBetween(x + Math.cos(a) * 4, y + Math.sin(a) * 4, x + Math.cos(a) * 8, y + Math.sin(a) * 8);
  }
  rivet(g, tint, x, y, 2.6, alpha);

  // Guide bar: a flat blade plate with a rounded nose.
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillCircle(at(barLen, 0).x, at(barLen, 0).y, halfH + 1.6);
  g.beginPath();
  g.moveTo(at(4, halfH + 1.6).x, at(4, halfH + 1.6).y);
  g.lineTo(at(barLen, halfH + 1.6).x, at(barLen, halfH + 1.6).y);
  g.lineTo(at(barLen, -halfH - 1.6).x, at(barLen, -halfH - 1.6).y);
  g.lineTo(at(4, -halfH - 1.6).x, at(4, -halfH - 1.6).y);
  g.closePath();
  g.fillPath();
  g.fillStyle(tint(CREATION.steel), alpha);
  g.fillCircle(at(barLen, 0).x, at(barLen, 0).y, halfH);
  g.beginPath();
  g.moveTo(at(4, halfH).x, at(4, halfH).y);
  g.lineTo(at(barLen, halfH).x, at(barLen, halfH).y);
  g.lineTo(at(barLen, -halfH).x, at(barLen, -halfH).y);
  g.lineTo(at(4, -halfH).x, at(4, -halfH).y);
  g.closePath();
  g.fillPath();
  // Groove down the middle of the bar.
  g.lineStyle(1.4, tint(CREATION.soot), alpha * 0.7);
  g.lineBetween(at(6, 0).x, at(6, 0).y, at(barLen - 2, 0).x, at(barLen - 2, 0).y);

  // The chain. Teeth run out along one flank and back along the other, one continuous loop.
  const teeth = 11;
  const hot = Phaser.Display.Color.Interpolate.ColorWithColor(
    Phaser.Display.Color.ValueToColor(tint(CREATION.silver)),
    Phaser.Display.Color.ValueToColor(tint(CREATION.rust)), 100, Math.round(v.heat * 100),
  );
  const chainColor = Phaser.Display.Color.GetColor(hot.r, hot.g, hot.b);
  for (let i = 0; i < teeth * 2; i++) {
    const p = ((i / (teeth * 2)) + v.spin) % 1;
    // First half of the loop runs out along the +offset flank; the rest comes back on the −.
    const out = p < 0.5;
    const f = out ? 4 + (p * 2) * (barLen - 4) : barLen - ((p - 0.5) * 2) * (barLen - 4);
    const off = (out ? 1 : -1) * (halfH + 1.2);
    const root = at(f, off);
    g.fillStyle(chainColor, alpha);
    forgedShard(g, root.x, root.y, ang + (out ? 0.9 : -0.9), 5.2, 1.8);
    g.fillStyle(tint(CREATION.soot), alpha * 0.7);
    g.fillCircle(root.x, root.y, 1.3);
  }

  // Overheat: the bar glows and vents.
  if (v.heat > 0.02) {
    g.fillStyle(tint(CREATION.ember), 0.35 * v.heat * alpha);
    g.fillCircle(at(barLen * 0.6, 0).x, at(barLen * 0.6, 0).y, 11 * v.heat + 4);
    g.fillStyle(tint(CREATION.spark), 0.5 * v.heat * alpha);
    g.fillCircle(x, y, 4 + v.heat * 3);
  }
}

/**
 * Med core arm: a glass canister of green brew in a brass cage, with a cross plate on the
 * front and three dispensing ports that light up as the next batch comes due.
 */
function mechArmMedcore(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x: number, y: number, ang: number, v: MechArmView, alpha: number,
): void {
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const px = -sin, py = cos;
  const tone = MECH_ARM_TONES.medcore;
  const at = (f: number, off: number) => ({ x: x + cos * f + px * off, y: y + sin * f + py * off });

  // Cage frame.
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillCircle(x, y, 10);
  g.fillCircle(at(18, 0).x, at(18, 0).y, 9);
  g.lineStyle(11, tint(CREATION.soot), alpha);
  g.lineBetween(x, y, at(18, 0).x, at(18, 0).y);
  g.lineStyle(8.4, tint(v.boosted ? CREATION.brass : CREATION.bronze), alpha);
  g.lineBetween(x, y, at(18, 0).x, at(18, 0).y);

  // Glass canister with a liquid line that sloshes and a bubble column.
  g.fillStyle(tone, alpha * 0.85);
  g.fillCircle(at(9, 0).x, at(9, 0).y, 6.4);
  g.fillStyle(tint(CREATION.white), alpha * 0.35);
  g.fillCircle(at(8, -2.4).x, at(8, -2.4).y, 2.6);
  for (let i = 0; i < 3; i++) {
    const p = (v.spin * 1.4 + i / 3) % 1;
    g.fillStyle(tint(CREATION.white), alpha * 0.55 * (1 - p));
    const b = at(6 + p * 7, -2 + i * 2);
    g.fillCircle(b.x, b.y, 1.5 * (1 - p * 0.4));
  }
  // Cage bars over the glass.
  g.lineStyle(1.6, tint(CREATION.brass), alpha * 0.9);
  for (const o of [-4, 0, 4]) {
    g.lineBetween(at(3, o).x, at(3, o).y, at(15, o).x, at(15, o).y);
  }

  // Cross plate on the nose — the read for "this is the healing one".
  const nose = at(19, 0);
  g.fillStyle(tint(CREATION.silver), alpha);
  g.fillCircle(nose.x, nose.y, 6.6);
  g.fillStyle(tone, alpha);
  g.fillRect(nose.x - 4.8, nose.y - 1.6, 9.6, 3.2);
  g.fillRect(nose.x - 1.6, nose.y - 4.8, 3.2, 9.6);
  // Ports charging toward the next batch.
  const charge = 0.5 + 0.5 * Math.sin(v.spin * TAU);
  for (const s of [-1, 1]) {
    const p = at(15, s * 7);
    g.fillStyle(tone, alpha * (0.4 + charge * 0.6));
    g.fillCircle(p.x, p.y, 2.4 + charge * 1.2);
  }
  if (v.fire > 0.02) {
    g.fillStyle(tone, alpha * 0.45 * v.fire);
    g.fillCircle(nose.x, nose.y, 10 + v.fire * 14);
  }
  rivet(g, tint, x, y, 2.6, alpha);
}

/**
 * Grabber arm: a hydraulic ram carrying three hooked fingers. `grip` shuts them, `extend`
 * shoots the whole assembly out on its rail — the two together are the entire read.
 */
function mechArmGrabber(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x: number, y: number, ang: number, v: MechArmView, alpha: number,
): void {
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const px = -sin, py = cos;
  const at = (f: number, off: number) => ({ x: x + cos * f + px * off, y: y + sin * f + py * off });
  const reach = 10 + v.extend * 22;

  // Rail the claw rides out on, with the ram alongside it.
  g.lineStyle(7, tint(CREATION.soot), alpha);
  g.lineBetween(x, y, at(reach, 0).x, at(reach, 0).y);
  g.lineStyle(4.6, tint(CREATION.iron), alpha);
  g.lineBetween(x, y, at(reach, 0).x, at(reach, 0).y);
  mechPiston(g, tint, at(0, 5).x, at(0, 5).y, at(reach, 5).x, at(reach, 5).y, v.extend, alpha);
  mechPiston(g, tint, at(0, -5).x, at(0, -5).y, at(reach, -5).x, at(reach, -5).y, v.extend, alpha);

  // Wrist boss.
  const wrist = at(reach, 0);
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillCircle(wrist.x, wrist.y, 7.4);
  g.fillStyle(tint(v.boosted ? CREATION.brass : CREATION.bronze), alpha);
  g.fillCircle(wrist.x, wrist.y, 6);

  // Three hooked fingers: a straight knuckle segment, then a hook that curls with `grip`.
  const fingers = [-1, 0, 1];
  for (const s of fingers) {
    const spread = (1 - v.grip) * 0.62 + 0.12;
    const a0 = ang + s * spread;
    const k = { x: wrist.x + Math.cos(a0) * 11, y: wrist.y + Math.sin(a0) * 11 };
    const a1 = a0 - s * (0.5 + v.grip * 1.15) - (s === 0 ? v.grip * 0.35 : 0);
    const tipX = k.x + Math.cos(a1) * 9, tipY = k.y + Math.sin(a1) * 9;
    mechStrut(g, tint, wrist.x, wrist.y, k.x, k.y, 3, CREATION.steel, alpha);
    mechStrut(g, tint, k.x, k.y, tipX, tipY, 2.4, CREATION.silver, alpha);
    // Ground point on the inside of the hook.
    g.fillStyle(tint(CREATION.white), alpha * 0.7);
    forgedShard(g, tipX, tipY, a1, 4.4, 1.2);
  }
  rivet(g, tint, wrist.x, wrist.y, 2.4, alpha);
  if (v.grip > 0.6) {
    // Hydraulics under load.
    g.fillStyle(tint(MECH_ARM_TONES.grabber), alpha * 0.3 * (v.grip - 0.6) / 0.4);
    g.fillCircle(wrist.x + cos * 12, wrist.y + sin * 12, 14);
  }
}

/**
 * Shield arm: a riveted tower plate on a forearm mount, with a domed boss and a hazard band.
 * It angles to face outward and flattens as `grip` rises, which is how a block reads.
 */
function mechArmShield(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x: number, y: number, ang: number, v: MechArmView, alpha: number,
): void {
  const face = ang + (1 - v.grip) * 0.35;
  const cos = Math.cos(face), sin = Math.sin(face);
  const px = -sin, py = cos;
  const h = v.boosted ? 24 : 20;
  const d = 9;
  const corner = (f: number, off: number) => ({ x: x + cos * f + px * off, y: y + sin * f + py * off });

  // Mount block behind the plate.
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillCircle(x, y, 8);
  g.fillStyle(tint(CREATION.iron), alpha);
  g.fillCircle(x, y, 6.4);

  // The plate itself: a kite, wider at the top, drawn as one polygon so it holds an edge.
  const pts = [
    corner(d, -h * 0.62), corner(d + 3, -h * 0.2), corner(d + 2, h * 0.2), corner(d, h * 0.62),
    corner(d - 5, h * 0.5), corner(d - 6, 0), corner(d - 5, -h * 0.5),
  ];
  const plate = (inset: number, color: number, alp: number) => {
    g.fillStyle(tint(color), alp);
    g.beginPath();
    pts.forEach((p, i) => {
      const sx = x + (p.x - x) * inset, sy = y + (p.y - y) * inset;
      if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy);
    });
    g.closePath();
    g.fillPath();
  };
  plate(1.06, CREATION.soot, alpha * 0.95);
  plate(1, v.boosted ? CREATION.silver : CREATION.steel, alpha);
  plate(0.82, CREATION.iron, alpha * 0.7);
  // Hazard band across the face, plus the boss.
  g.lineStyle(3, tint(MECH_ARM_TONES.shield), alpha * 0.85);
  g.lineBetween(corner(d + 1, -h * 0.34).x, corner(d + 1, -h * 0.34).y,
    corner(d + 1, h * 0.34).x, corner(d + 1, h * 0.34).y);
  const boss = corner(d + 1, 0);
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillCircle(boss.x, boss.y, 5.4);
  g.fillStyle(tint(CREATION.brass), alpha);
  g.fillCircle(boss.x, boss.y, 4.2);
  g.fillStyle(tint(CREATION.white), alpha * 0.8);
  g.fillCircle(boss.x - 1.2, boss.y - 1.2, 1.6);
  for (const s of [-1, 1]) {
    const r = corner(d, s * h * 0.48);
    rivet(g, tint, r.x, r.y, 2.2, alpha);
  }
  // Charge ring counting down to the next free block.
  if (v.fire > 0.02) {
    g.lineStyle(3 * v.fire, tint(MECH_ARM_TONES.shield), alpha * v.fire);
    g.strokeCircle(boss.x, boss.y, 12 + (1 - v.fire) * 20);
  }
}

/**
 * Barrage arm: a three-tube rocket pod with loaded warheads showing at the muzzles, blast
 * doors down the flank and a targeting fin on top.
 */
function mechArmBarrage(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x: number, y: number, ang: number, v: MechArmView, alpha: number,
): void {
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const px = -sin, py = cos;
  const at = (f: number, off: number) => ({ x: x + cos * f + px * off, y: y + sin * f + py * off });
  const tubes = v.boosted ? [-6, 0, 6] : [-5, 5];
  const len = v.boosted ? 24 : 21;

  // Pod body.
  const body = (inset: number, color: number, alp: number) => {
    g.fillStyle(tint(color), alp);
    g.beginPath();
    const w = (v.boosted ? 11 : 9) * inset;
    g.moveTo(at(-4, w).x, at(-4, w).y);
    g.lineTo(at(len, w * 0.85).x, at(len, w * 0.85).y);
    g.lineTo(at(len, -w * 0.85).x, at(len, -w * 0.85).y);
    g.lineTo(at(-4, -w).x, at(-4, -w).y);
    g.closePath();
    g.fillPath();
  };
  body(1.15, CREATION.soot, alpha);
  body(1, v.boosted ? CREATION.brass : CREATION.bronze, alpha);
  g.fillStyle(tint(CREATION.copper), alpha * 0.8);
  body(0.42, CREATION.copper, alpha * 0.8);

  // Tubes with warheads sitting in them.
  for (const off of tubes) {
    const m = at(len, off * 0.7);
    g.fillStyle(tint(CREATION.soot), alpha);
    g.fillCircle(m.x, m.y, 4.4);
    g.fillStyle(tint(CREATION.iron), alpha);
    g.fillCircle(m.x, m.y, 3.4);
    g.fillStyle(tint(v.fire > 0.02 ? CREATION.spark : CREATION.rust), alpha);
    forgedShard(g, m.x - cos * 2, m.y - sin * 2, ang, 6, 2.4);
    if (v.fire > 0.02) {
      g.fillStyle(tint(CREATION.ember), alpha * 0.8 * v.fire);
      forgedShard(g, m.x, m.y, ang, 16 * v.fire, 4 * v.fire);
    }
  }
  // Blast doors and the targeting fin.
  g.lineStyle(1.4, tint(CREATION.soot), alpha * 0.6);
  for (let i = 0; i < 4; i++) {
    const f = 0 + i * 5;
    g.lineBetween(at(f, 9).x, at(f, 9).y, at(f, -9).x, at(f, -9).y);
  }
  g.fillStyle(tint(CREATION.steel), alpha);
  forgedShard(g, at(6, 0).x, at(6, 0).y, ang + Math.PI / 2, 12, 2.6);
  g.fillStyle(tint(MECH_ARM_TONES.barrage), alpha * 0.9);
  g.fillCircle(at(6, 11).x, at(6, 11).y, 2);
  rivet(g, tint, x, y, 2.6, alpha);
}

/**
 * Overclock arm: a supercharger — an intake ring with blades turning inside it, a coil pack
 * wrapped round the housing and a heat haze coming off the top.
 */
function mechArmOverclock(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x: number, y: number, ang: number, v: MechArmView, alpha: number,
): void {
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const px = -sin, py = cos;
  const at = (f: number, off: number) => ({ x: x + cos * f + px * off, y: y + sin * f + py * off });
  const tone = MECH_ARM_TONES.overclock;
  const hub = at(16, 0);

  // Housing barrel.
  g.lineStyle(17, tint(CREATION.soot), alpha);
  g.lineBetween(x, y, hub.x, hub.y);
  g.lineStyle(14, tint(CREATION.iron), alpha);
  g.lineBetween(x, y, hub.x, hub.y);
  // Coil pack wound round it — the tell that this arm is feeding the other one.
  for (let i = 0; i < 5; i++) {
    const f = 2 + i * 3;
    const glow = 0.4 + 0.6 * Math.max(0, Math.sin(v.spin * TAU * 2 - i * 0.8));
    g.lineStyle(2.4, tone, alpha * glow);
    g.lineBetween(at(f, 7).x, at(f, 7).y, at(f + 1.5, -7).x, at(f + 1.5, -7).y);
  }

  // Intake ring and blades.
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillCircle(hub.x, hub.y, 12);
  g.fillStyle(tint(v.boosted ? CREATION.brass : CREATION.bronze), alpha);
  g.fillCircle(hub.x, hub.y, 10.4);
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillCircle(hub.x, hub.y, 8.6);
  const blades = 7;
  for (let i = 0; i < blades; i++) {
    const a = v.spin * TAU * 3 + (i / blades) * TAU;
    g.fillStyle(tint(CREATION.silver), alpha * 0.9);
    forgedShard(g, hub.x + Math.cos(a) * 2.4, hub.y + Math.sin(a) * 2.4, a + 1.1, 6.8, 2.2, 2.4);
  }
  g.fillStyle(tone, alpha * 0.85);
  g.fillCircle(hub.x, hub.y, 3);
  g.fillStyle(tint(CREATION.white), alpha * 0.8);
  g.fillCircle(hub.x - 0.8, hub.y - 0.9, 1.3);
  drawGear(g, tint, hub.x, hub.y, 11.6, 12, -v.spin * TAU, CREATION.iron, tone, alpha * 0.9);

  // Heat haze lifting off the housing.
  for (let i = 0; i < 3; i++) {
    const p = (v.spin * 1.6 + i / 3) % 1;
    g.lineStyle(1.6, tone, alpha * 0.28 * (1 - p));
    const s = at(4 + i * 4, -9 - p * 9);
    g.strokeCircle(s.x, s.y, 2 + p * 4);
  }
  rivet(g, tint, x, y, 2.8, alpha);
}

function drawMechArmHand(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x: number, y: number, ang: number, v: MechArmView, alpha: number,
): void {
  switch (v.kind) {
    case 'chainsaw':  mechArmChainsaw(g, tint, x, y, ang, v, alpha); break;
    case 'medcore':   mechArmMedcore(g, tint, x, y, ang, v, alpha); break;
    case 'grabber':   mechArmGrabber(g, tint, x, y, ang, v, alpha); break;
    case 'shield':    mechArmShield(g, tint, x, y, ang, v, alpha); break;
    case 'barrage':   mechArmBarrage(g, tint, x, y, ang, v, alpha); break;
    case 'overclock': mechArmOverclock(g, tint, x, y, ang, v, alpha); break;
    default:          mechFist(g, tint, x, y, ang, alpha); break;
  }
}

/**
 * The R+ mech: a two-legged walker the pilot actually sits inside.
 *
 * It is drawn across two Graphics rather than one, because the whole illusion depends on the
 * fighter sprite being *between* them — the chassis, legs and seat go behind at `depth - 2`,
 * the roll cage, harness and both arms in front at `depth + 4`. One layer would leave the
 * pilot either floating on top of a decal or buried under a box.
 *
 * Everything animates off two inputs: `gait` (how fast it is walking, which drives the stride
 * and the exhaust) and `aim` (where the pilot is looking, which swings both arms).
 */
export class CreationMechRig {
  protected back: Phaser.GameObjects.Graphics;
  protected front: Phaser.GameObjects.Graphics;
  protected fx: CreationFx;
  protected t = 0;
  protected stride = 0;
  protected gait = 0;
  protected aim = 0;
  protected mounted = false;
  /** 0 = standing ready, 1 = folded down dormant. Eased, so waking up is a movement. */
  protected crouch = 1;
  protected smokeAccum = 0;
  protected arms: [MechArmView, MechArmView] = [emptyMechArm(), emptyMechArm()];

  constructor(
    protected scene: Phaser.Scene,
    protected tint: CreationColorFn,
    depth = 5,
  ) {
    this.back = scene.add.graphics().setDepth(depth - 2);
    this.front = scene.add.graphics().setDepth(depth + 4);
    this.fx = new CreationFx(scene, tint);
  }

  /** Index 0 is the right arm (the first potion), index 1 the left. */
  arm(i: 0 | 1): MechArmView { return this.arms[i]; }

  setMounted(on: boolean): void { this.mounted = on; }
  setAim(angle: number): void { this.aim = angle; }

  update(delta: number, x: number, y: number, alpha: number, speed: number): void {
    if (!this.back.active || !this.front.active) return;
    const dt = delta / 1000;
    this.t += dt;
    // Gait eases toward how fast the chassis is actually travelling, so it doesn't snap
    // between standing and running on a single frame of stick input.
    const wanted = this.mounted ? Phaser.Math.Clamp(speed / 190, 0, 1) : 0;
    this.gait += (wanted - this.gait) * Math.min(1, dt * 7);
    this.stride += dt * (2.6 + this.gait * 7.5);
    const wantCrouch = this.mounted ? 0 : 1;
    this.crouch += (wantCrouch - this.crouch) * Math.min(1, dt * 4);

    const b = this.back, f = this.front;
    b.clear();
    f.clear();
    if (alpha <= 0.02) return;

    const tint = this.tint;
    const sink = this.crouch * 9;
    const bounce = Math.sin(this.stride * 2) * this.gait * 2.2;
    const cy = y + sink + bounce;

    // ── Legs (behind everything) ─────────────────────────────────────
    for (const side of [-1, 1] as const) {
      const ph = this.stride + (side < 0 ? Math.PI : 0);
      const lift = Math.max(0, Math.sin(ph)) * 7 * this.gait;
      const swing = Math.cos(ph) * 9 * this.gait;
      const hipX = x + side * 13, hipY = cy + 12;
      // Folded knees while dormant — a mech at rest sits on its haunches.
      const kneeX = hipX + side * (7 + this.crouch * 5) + swing * 0.5;
      const kneeY = cy + 30 - lift - this.crouch * 6;
      const ankleX = kneeX + swing - side * this.crouch * 3;
      const ankleY = cy + 46 - lift - this.crouch * 9;
      mechStrut(b, tint, hipX, hipY, kneeX, kneeY, 6.4, CREATION.bronze, alpha);
      mechPiston(b, tint, hipX + side * 5, hipY, kneeX + side * 4, kneeY, 0.4 + lift / 14, alpha);
      mechStrut(b, tint, kneeX, kneeY, ankleX, ankleY, 5, CREATION.iron, alpha);
      // Foot: a tread plate with a toe bevel and cleats.
      b.fillStyle(tint(CREATION.soot), alpha);
      b.fillRect(ankleX - 12, ankleY - 1, 24, 7);
      b.fillStyle(tint(CREATION.steel), alpha);
      b.fillRect(ankleX - 10.5, ankleY, 21, 4.6);
      b.fillStyle(tint(CREATION.silver), alpha * 0.6);
      b.fillRect(ankleX - 10.5, ankleY, 21, 1.4);
      b.fillStyle(tint(CREATION.soot), alpha * 0.7);
      for (let i = 0; i < 4; i++) b.fillRect(ankleX - 9 + i * 5, ankleY + 3.4, 2.6, 2.6);
      rivet(b, tint, ankleX, ankleY + 1, 2.2, alpha);
    }

    // ── Hip block ────────────────────────────────────────────────────
    b.fillStyle(tint(CREATION.soot), alpha);
    b.fillRoundedRect(x - 19, cy + 4, 38, 16, 5);
    b.fillStyle(tint(CREATION.iron), alpha);
    b.fillRoundedRect(x - 17, cy + 5.5, 34, 13, 4);
    b.fillStyle(tint(CREATION.copper), alpha * 0.9);
    b.fillRect(x - 17, cy + 5.5, 34, 3.4);
    for (const s of [-1, 1]) rivet(b, tint, x + s * 13, cy + 12, 2.4, alpha);

    // ── Torso + seat back ────────────────────────────────────────────
    b.fillStyle(tint(CREATION.soot), alpha);
    b.fillRoundedRect(x - 27, cy - 30, 54, 40, 8);
    b.fillStyle(tint(CREATION.bronze), alpha);
    b.fillRoundedRect(x - 24.5, cy - 28, 49, 36, 7);
    b.fillStyle(tint(CREATION.copper), alpha);
    b.fillRoundedRect(x - 24.5, cy - 28, 49, 9, 4);
    // Radiator slats down the back plate.
    b.fillStyle(tint(CREATION.soot), alpha * 0.55);
    for (let i = 0; i < 4; i++) b.fillRect(x - 20, cy - 15 + i * 6, 40, 2.6);
    // A gear stamped into the plate — maker's mark, and it keeps turning.
    drawGear(b, tint, x, cy - 6, 9, 10, this.t * 0.9, CREATION.iron, CREATION.brass, alpha * 0.75);
    for (const s of [-1, 1]) {
      for (const sy of [-1, 1]) rivet(b, tint, x + s * 21, cy - 24 + (sy > 0 ? 28 : 0), 2.6, alpha);
    }

    // Exhaust stacks over the shoulders.
    for (const s of [-1, 1]) {
      const sx = x + s * 19;
      b.fillStyle(tint(CREATION.soot), alpha);
      b.fillRect(sx - 4.4, cy - 42, 8.8, 14);
      b.fillStyle(tint(CREATION.iron), alpha);
      b.fillRect(sx - 3.4, cy - 41, 6.8, 13);
      b.fillStyle(tint(CREATION.brass), alpha * 0.9);
      b.fillRect(sx - 4.8, cy - 42, 9.6, 2.6);
      b.fillStyle(tint(CREATION.soot), alpha);
      b.fillEllipse(sx, cy - 42, 8, 3.4);
    }

    // Shoulder pauldrons, behind the arms so the arms read as hanging off them.
    for (const s of [-1, 1]) {
      const sx = x + s * 29, sy = cy - 18;
      b.fillStyle(tint(CREATION.soot), alpha);
      b.fillCircle(sx, sy, 13);
      b.fillStyle(tint(CREATION.bronze), alpha);
      b.fillCircle(sx, sy, 11.2);
      b.fillStyle(tint(CREATION.copper), alpha);
      b.fillCircle(sx, sy - 2.4, 7.4);
      b.fillStyle(tint(CREATION.tan), alpha * 0.7);
      b.fillCircle(sx - s * 2, sy - 4.6, 3.4);
      rivet(b, tint, sx, sy + 6, 2.4, alpha);
    }

    // ── Arms (in front) ──────────────────────────────────────────────
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const v = this.arms[i];
      const sx = x + side * 29, sy = cy - 18;
      // Dormant arms hang; mounted arms track the aim with the far one held wider.
      const rest = Math.PI / 2 - side * 0.2;
      const live = this.aim + side * 0.62;
      const a0 = Phaser.Math.Angle.RotateTo(live, rest, this.crouch * Math.PI);
      const ex = sx + Math.cos(a0) * 17, ey = sy + Math.sin(a0) * 17;
      const a1 = Phaser.Math.Angle.RotateTo(this.aim + side * 0.2, rest, this.crouch * Math.PI);
      const fore = 15 + v.extend * 4;
      const hx = ex + Math.cos(a1) * fore, hy = ey + Math.sin(a1) * fore;
      mechStrut(f, tint, sx, sy, ex, ey, 6, CREATION.iron, alpha);
      mechPiston(f, tint, sx, sy + 6, ex, ey + 4, 0.5 + v.extend * 0.5, alpha);
      f.fillStyle(tint(CREATION.soot), alpha);
      f.fillCircle(ex, ey, 6.6);
      f.fillStyle(tint(CREATION.brass), alpha);
      f.fillCircle(ex, ey, 5);
      mechStrut(f, tint, ex, ey, hx, hy, 5, CREATION.steel, alpha);
      drawMechArmHand(f, tint, hx, hy, a1, v, alpha);
    }

    // ── Roll cage + harness, over the pilot ──────────────────────────
    const cageA = alpha * (0.55 + this.crouch * 0.35);
    for (const s of [-1, 1]) {
      f.lineStyle(4.6, tint(CREATION.soot), cageA);
      f.lineBetween(x + s * 22, cy + 6, x + s * 18, cy - 30);
      f.lineStyle(2.8, tint(CREATION.brass), cageA);
      f.lineBetween(x + s * 22, cy + 6, x + s * 18, cy - 30);
    }
    // Top arch, drawn as a shallow curve so the cage has a roof.
    f.lineStyle(3.6, tint(CREATION.soot), cageA);
    f.beginPath();
    f.moveTo(x - 18, cy - 30);
    for (let i = 1; i <= 8; i++) {
      const p = i / 8;
      f.lineTo(x - 18 + p * 36, cy - 30 - Math.sin(p * Math.PI) * 7);
    }
    f.strokePath();
    f.lineStyle(2, tint(CREATION.copper), cageA);
    f.beginPath();
    f.moveTo(x - 18, cy - 30);
    for (let i = 1; i <= 8; i++) {
      const p = i / 8;
      f.lineTo(x - 18 + p * 36, cy - 30 - Math.sin(p * Math.PI) * 7);
    }
    f.strokePath();
    // Harness across the pilot's chest, and the canopy pane on the aim side.
    if (this.mounted) {
      f.lineStyle(3, tint(CREATION.iron), alpha * 0.85);
      f.lineBetween(x - 17, cy + 2, x + 17, cy + 2);
      f.lineStyle(1.6, tint(CREATION.brass), alpha * 0.9);
      f.lineBetween(x - 17, cy + 1, x + 17, cy + 1);
      rivet(f, tint, x, cy + 2, 3, alpha);
      const px = Math.cos(this.aim), py = Math.sin(this.aim);
      f.fillStyle(tint(CREATION.white), alpha * 0.1);
      f.fillEllipse(x + px * 20, cy + py * 16 - 8, 26, 22);
      f.lineStyle(1.6, tint(CREATION.spark), alpha * 0.4);
      f.strokeEllipse(x + px * 20, cy + py * 16 - 8, 26, 22);
    }
    // Brow crest with a running light — dark and slow while dormant, hot while crewed.
    const lampOn = this.mounted ? 0.7 + 0.3 * Math.sin(this.t * 5) : 0.25 + 0.25 * Math.sin(this.t * 1.6);
    f.fillStyle(tint(CREATION.soot), alpha);
    forgedShard(f, x, cy - 38, -Math.PI / 2, 8, 9);
    f.fillStyle(tint(CREATION.iron), alpha);
    forgedShard(f, x, cy - 38, -Math.PI / 2, 6.4, 7.4);
    f.fillStyle(tint(this.mounted ? CREATION.nexus : CREATION.rust), alpha * lampOn);
    f.fillCircle(x, cy - 41, 3.4);
    f.fillStyle(tint(CREATION.white), alpha * lampOn * 0.8);
    f.fillCircle(x - 0.8, cy - 41.8, 1.4);

    // Exhaust puffs, tied to how hard the legs are working.
    this.smokeAccum += delta * (0.4 + this.gait * 2.2) * (this.mounted ? 1 : 0.25);
    if (this.smokeAccum >= 420) {
      this.smokeAccum = 0;
      const s = Math.random() < 0.5 ? -1 : 1;
      this.fx.smoke(x + s * 19, cy - 44, 1, 12, 4);
    }
  }

  /** Comes apart into its own plating rather than blinking out. */
  wreck(x: number, y: number): void {
    this.fx.explosion(x, y, 92, { shards: 20, smoke: 5, core: CREATION.brass });
    this.fx.bloom(x, y + 10, 54, 12);
    this.fx.shrapnel(x, y + 24, 12, 46, 6);
    this.scene.cameras.main.shake(220, 0.008);
  }

  destroy(): void {
    this.back.destroy();
    this.front.destroy();
  }
}

// ── CreationAvatar ────────────────────────────────────────────────────────

/** Concentric discs of one forge-hot ball hand, outermost first. */
const CREATION_AVATAR: AvatarSpec = {
  hands: [
    { r: 10, color: CREATION.copper, alpha: 0.26 },
    { r: 6.6, color: CREATION.bronze, alpha: 0.95 },
    { r: 3.8, color: CREATION.ember, alpha: 1 },
    { r: 1.6, color: CREATION.spark, alpha: 0.95, ox: -1.4, oy: -1.4 },
  ],
  eyeWhite: CREATION.spark,
  eyePupil: 0x1c0d04,
  // Working hands: quick, and they smear along the swing.
  squash: { div: 12, x: 0.55, y: 0.3 },
};

/**
 * The Creation character rig: a plain forged-copper orb (the baked `elem-creation` texture),
 * two forge-hot ball hands, a pair of eyes, and one smith's gear turning over the crown. The
 * gear is the only accessory; the body alone says "creation".
 *
 * The orb carries a riveted belt seam with a glowing forge vent, and each hand wears a riveted
 * cuff. Mastery adds regalia: a fan of forged blades crowning the gear, a second pink-rimmed
 * gear meshed against the first, a nexus jewel set in the belt, nexus sparks circling the body,
 * white-hot eyes and a wider gold-rimmed corona on each hand.
 */
export class CreationAvatar extends BaseAvatar {
  private fx: CreationFx;
  /** 0…1: the Gear item has the crown gear spinning up in blue energy. Set by CreationKit. */
  gearBoost = 0;

  constructor(scene: Phaser.Scene, tint: CreationColorFn, depth = 6) {
    super(scene, tint, depth, CREATION_AVATAR);
    this.fx = new CreationFx(scene, tint);
  }

  /**
   * Mastery tell — white-hot eyes and a wider forge corona with a gold rim on each hand;
   * `drawExtras` enlarges the gear and runs it nexus-pink. Shape changes, not just a tint.
   */
  protected applyMastery(on: boolean): void {
    this.setEyeWhite(on ? CREATION.white : CREATION.spark);
    this.forEachHandLayer(0, (halo) => {
      halo.setRadius(on ? 14 : 10);
      halo.setFillStyle(this.tint(on ? CREATION.brass : CREATION.copper), on ? 0.34 : 0.26);
    });
    this.forEachHandLayer(1, (shell) => {
      if (on) shell.setStrokeStyle(1.6, this.tint(CREATION.gold), 0.9);
      else shell.setStrokeStyle();
    });
  }

  /**
   * `ride` (in the mech): both hands drop to the control yokes in front of the chest and
   * judder with the walk, instead of the arms-out-wide balancing pose the default gives —
   * the smith is driving this thing, not surfing on it.
   */
  protected extraHoldPose(hold: ArmHold, side: number, idle: ArmPose): ArmPose | null {
    if (hold !== 'ride') return null;
    const judder = Math.sin(this.t * 11 + side) * 0.05;
    return {
      ang: Math.PI / 2 - side * 0.62 + judder,
      dist: 19 + Math.sin(this.t * 9 + side * 2) * 1.4,
      scale: idle.scale * 0.95,
    };
  }

  /** Fast-moving hands throw sparks off whatever they are working. */
  protected emitTrail(x: number, y: number): void {
    this.fx.sparks(x, y, 1, { speed: 20, size: 2, life: 460, gravity: 40, depth: 5 });
  }

  /** Soft forge light pooled under the character. */
  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    const k = this.intensity * (this.mastered ? 1.15 : 1);
    g.fillStyle(this.tint(this.mastered ? CREATION.ember : CREATION.copper), a * (this.mastered ? 0.32 : 0.24) * k);
    g.fillCircle(x, y, 28 * k);
    g.fillStyle(this.tint(CREATION.soot), a * 0.22 * k);
    g.fillEllipse(x, y + 8, 36 * k, 14 * k);
    if (this.mastered) {
      // Nexus sparks circling the smith like filings round a magnet.
      for (let i = 0; i < 4; i++) {
        const ang = this.t * 2.1 + (i / 4) * TAU;
        const px = x + Math.cos(ang) * 29, py = y + 3 + Math.sin(ang) * 10;
        g.fillStyle(this.tint(CREATION.nexus), a * 0.4);
        g.fillCircle(px, py, 4);
        g.fillStyle(this.tint(CREATION.nexusLit), a * 1.2);
        forgedShard(g, px, py, ang + Math.PI / 2, 5, 1.3);
      }
    }
  }

  /**
   * Smithing on the orb: a riveted belt seam across the belly and a three-slot forge vent
   * glowing beneath it. Mastered, a nexus jewel is set in the buckle.
   */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const m = this.mastered;
    const by = y + 7;
    g.fillStyle(this.tint(CREATION.soot), 0.55 * alpha);
    g.fillRect(x - 17, by - 2, 34, 4.2);
    g.fillStyle(this.tint(CREATION.bronze), 0.9 * alpha);
    g.fillRect(x - 17, by - 2, 34, 3);
    g.fillStyle(this.tint(CREATION.brass), 0.55 * alpha);
    g.fillRect(x - 17, by - 2, 34, 0.9);
    for (const ox of [-13, -6, 6, 13]) rivet(g, this.tint, x + ox, by - 0.5, 1.4, alpha);
    // Buckle.
    g.fillStyle(this.tint(CREATION.soot), alpha);
    g.fillRect(x - 3.6, by - 3.2, 7.2, 5.6);
    g.fillStyle(this.tint(m ? CREATION.gold : CREATION.brass), alpha);
    g.fillRect(x - 2.8, by - 2.4, 5.6, 4);
    if (m) {
      g.fillStyle(this.tint(CREATION.nexus), alpha);
      g.fillCircle(x, by - 0.4, 1.7);
      g.fillStyle(this.tint(CREATION.white), 0.9 * alpha);
      g.fillCircle(x - 0.5, by - 1, 0.6);
    }
    // Forge vent: three slots breathing ember light.
    const breathe = 0.5 + 0.5 * Math.sin(this.t * 3.4);
    for (let i = -1; i <= 1; i++) {
      g.fillStyle(this.tint(CREATION.soot), 0.8 * alpha);
      g.fillRoundedRect(x + i * 4.6 - 1.4, y + 11, 2.8, 5, 1.2);
      g.fillStyle(this.tint(m ? CREATION.gold : CREATION.ember), (0.45 + 0.5 * breathe) * alpha);
      g.fillRoundedRect(x + i * 4.6 - 0.8, y + 12, 1.6, 3.4, 0.8);
    }
  }

  /**
   * The smith's gear, rooted at the crown (`y - 22`) and drawn over the sprite so its lower
   * teeth sit on the head. It turns faster the harder the character is working. Mastered, it is
   * larger, spins quicker, and its rim and bore burn nexus-pink.
   */
  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    const m = this.mastered;
    const rootY = y - (m ? 24 : 22);
    const scale = (m ? 1.18 : 1) * (0.95 + this.intensity * 0.08);
    const r = 9 * scale;
    const gx = x + Math.cos(this.facing) * 1.5;
    const boost = this.gearBoost;
    const spin = this.t * (m ? 2.2 : 1.4) * (1 + this.intensity * 0.4) * (1 + boost * 6);
    if (boost > 0) {
      // Blue energy crackling off the spun-up gear.
      g.fillStyle(0x3388ff, 0.22 * a * boost);
      g.fillCircle(gx, rootY, r * 2.1);
      g.fillStyle(0x88ccff, 0.3 * a * boost);
      g.fillCircle(gx, rootY, r * 1.35);
      for (let i = 0; i < 4; i++) {
        const ang = this.t * 9 + (i / 4) * TAU;
        g.lineStyle(1.4, 0xbbe4ff, 0.8 * a * boost);
        g.beginPath();
        g.moveTo(gx + Math.cos(ang) * r * 1.1, rootY + Math.sin(ang) * r * 1.1);
        g.lineTo(gx + Math.cos(ang + 0.3) * r * 1.6, rootY + Math.sin(ang + 0.3) * r * 1.6);
        g.lineTo(gx + Math.cos(ang + 0.15) * r * 2, rootY + Math.sin(ang + 0.15) * r * 2);
        g.strokePath();
      }
    }
    if (m) {
      g.fillStyle(this.tint(CREATION.nexus), 0.22 * a);
      g.fillCircle(gx, rootY, r * 1.75);
      // A fan of forged blades standing up behind the gear — the master smith's crown.
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI / 2 + (i - 2) * 0.42;
        const len = (i === 2 ? 15 : 11) * scale;
        forgedShardLayered(g, this.tint, gx + Math.cos(ang) * r * 0.9, rootY + Math.sin(ang) * r * 0.9,
          ang, len, 2.2 * scale, 0, alpha);
      }
      // Second gear meshed against the first, turning the other way.
      const r2 = r * 0.55;
      const mx = gx + r * 1.38, my = rootY + r * 0.5;
      drawGear(g, this.tint, mx, my, r2, 7, -spin * (9 / 7) + 0.2, CREATION.iron, CREATION.nexusLit, alpha * 0.97);
    }
    drawGear(g, this.tint, gx, rootY, r, 9, spin, boost > 0.5 ? 0x2a5a9a : CREATION.bronze,
      boost > 0.5 ? 0x9fd8ff : m ? CREATION.nexusLit : CREATION.brass, alpha * 0.97);
    // The bore lights up once mastered — the Nexus burning in the hub.
    if (m) {
      g.fillStyle(this.tint(CREATION.nexus), 0.95 * alpha);
      g.fillCircle(gx, rootY, r * 0.26);
      g.fillStyle(this.tint(CREATION.nexusLit), 0.9 * a);
      g.fillCircle(gx - r * 0.06, rootY - r * 0.06, r * 0.13);
    }

    // A riveted cuff round each hand.
    for (let i = 0; i < 2; i++) {
      const hx = this.armX[i], hy = this.armY[i];
      g.lineStyle(1.6, this.tint(m ? CREATION.gold : CREATION.iron), 0.9 * alpha);
      g.strokeCircle(hx, hy, 7.4);
      for (let k = 0; k < 3; k++) {
        const ang = this.t * (i === 0 ? 0.8 : -0.8) + (k / 3) * TAU;
        rivet(g, this.tint, hx + Math.cos(ang) * 7.4, hy + Math.sin(ang) * 7.4, 1.3, alpha);
      }
    }
  }
}

// ── In-match UI painters ──────────────────────────────────────────────────

/**
 * The mech's integrity as a riveted boiler gauge strip under its feet: soot backing plate,
 * brass frame with corner rivets, a segmented copper→brass fill with a lit top seam, notch
 * ticks every tenth, and a little gear cap on the left end that turns while it stands.
 */
export function drawMechHpGauge(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn,
  x: number, y: number, frac: number, t: number, alpha = 1,
): void {
  const f = Phaser.Math.Clamp(frac, 0, 1);
  const w = 64, h = 8;
  const l = x - w / 2, top = y - h / 2;
  g.fillStyle(tint(CREATION.soot), 0.55 * alpha);
  g.fillRoundedRect(l - 3, top - 2, w + 6, h + 6, 3);
  g.fillStyle(tint(CREATION.iron), 0.98 * alpha);
  g.fillRoundedRect(l - 3, top - 3, w + 6, h + 6, 3);
  g.fillStyle(tint(CREATION.soot), alpha);
  g.fillRect(l, top, w, h);
  if (f > 0) {
    const low = f < 0.3;
    const pulse = low ? 0.65 + 0.35 * Math.sin(t * 10) : 1;
    const segs = 10;
    const segW = w / segs;
    const lit = f * w;
    for (let i = 0; i < segs; i++) {
      const sx = l + i * segW;
      const sw = Math.min(segW, lit - i * segW);
      if (sw <= 0) break;
      g.fillStyle(tint(low ? CREATION.rust : i < segs / 2 ? CREATION.copper : CREATION.brass), pulse * alpha);
      g.fillRect(sx + 0.5, top + 0.5, Math.max(0, sw - 1), h - 1);
    }
    g.fillStyle(tint(CREATION.spark), 0.55 * pulse * alpha);
    g.fillRect(l + 0.5, top + 0.8, Math.max(0, lit - 1), 1.4);
    g.fillStyle(tint(CREATION.soot), 0.3 * alpha);
    g.fillRect(l + 0.5, top + h - 2, Math.max(0, lit - 1), 1.5);
  }
  g.lineStyle(1, tint(CREATION.brass), 0.9 * alpha);
  g.strokeRect(l - 0.5, top - 0.5, w + 1, h + 1);
  for (const [rx, ry] of [[l - 1, top - 1.5], [l + w + 1, top - 1.5], [l - 1, top + h + 1.5], [l + w + 1, top + h + 1.5]]) {
    rivet(g, tint, rx, ry, 1.3, alpha);
  }
  drawGear(g, tint, l - 6, y, 5, 7, t * 1.6, CREATION.bronze, CREATION.brass, alpha);
}

/** An engraved brass nameplate screwed to the floor under the Nexus. */
export function drawNexusPlaque(
  g: Phaser.GameObjects.Graphics, tint: CreationColorFn, x: number, y: number, w: number,
): void {
  const h = 14;
  g.fillStyle(tint(CREATION.soot), 0.6);
  g.fillRoundedRect(x - w / 2 + 1, y - h / 2 + 2, w, h, 3);
  g.fillStyle(tint(CREATION.bronze), 1);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 3);
  g.fillStyle(tint(CREATION.brass), 0.9);
  g.fillRoundedRect(x - w / 2 + 1.5, y - h / 2 + 1.5, w - 3, h - 3, 2);
  g.fillStyle(tint(CREATION.spark), 0.5);
  g.fillRect(x - w / 2 + 3, y - h / 2 + 2, w - 6, 1.2);
  rivet(g, tint, x - w / 2 + 4, y, 1.6, 1);
  rivet(g, tint, x + w / 2 - 4, y, 1.6, 1);
}
