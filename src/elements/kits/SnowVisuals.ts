import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';
import { BLACK_ICE, icicle } from './SnowUpgradeVisuals';

/**
 * Snow's art: the bundled-up snowman rig, and everything its kit puts on the floor — drifting
 * piles, snowballs that swell in flight, the shovel's swing and its cone of wet snow, the
 * snowblower, the snow machines, Frost's Bite's fangs and the blizzard itself. Everything is a
 * Graphics painter called every frame by `SnowKit`; nothing here owns state beyond the rig.
 */

export type SnowColorFn = ColorFn;

/** Palette. Run every colour through the owner's `SnowColorFn` so skins can recolour it. */
export const SNOW = {
  white: 0xf7fbff,
  snow: 0xe6f0fb,
  shade: 0xb9cde4,
  deep: 0x8fa9c8,
  ice: 0x9fd8ff,
  frost: 0x5fb4ee,
  night: 0x1a2c5a,
  fang: 0x203f86,
  fangLit: 0x6fa8ff,
  coal: 0x15161c,
  carrot: 0xff8a2a,
  carrotDark: 0xc4581a,
  beanie: 0xd2343f,
  beanieDark: 0x8e1c27,
  knit: 0xf2e6d2,
  scarf: 0x2f8a55,
  scarfDark: 0x1c5a36,
  mitten: 0xd2343f,
  machine: 0x2f74c9,
  machineDark: 0x173e78,
  machineRim: 0x9cc8ff,
  lightOn: 0xfff27a,
  lightOff: 0x4a5566,
  blower: 0xe0472c,
  blowerDark: 0x8a2412,
  steel: 0x9aa4b0,
  steelDark: 0x4d5560,
  gold: 0xffd75e,
};

const SNOW_AVATAR: AvatarSpec = {
  // Knitted red mittens with a cream cuff.
  hands: [
    { r: 8.5, color: SNOW.knit, alpha: 0.95 },
    { r: 7, color: SNOW.mitten, alpha: 1 },
    { r: 3, color: 0xff7a80, alpha: 0.6, ox: -2, oy: -2 },
  ],
  eyeWhite: SNOW.coal,
  eyePupil: 0x4a5266,
  squash: { div: 12, x: 0.42, y: 0.24 },
};

/**
 * The snowman. The white orb is the body; on it sit a knitted beanie (the one accessory) and a
 * scarf whose loose end streams away from where he is going, plus a carrot nose that points at the
 * aim. Mastered: the cheer is gone. A body of cracked black ice, slanted glowing eyes, a jagged frown, an
 * icicle where the carrot was, a crushed black top hat with icicles off its brim and a torn black scarf.
 */
export class SnowAvatar extends BaseAvatar {
  private lastX = NaN;
  private lastY = NaN;
  private velAng = 0;
  private speed = 0;

  constructor(scene: Phaser.Scene, tint: SnowColorFn, depth = 6) {
    super(scene, tint, depth, SNOW_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    if (Number.isFinite(this.lastX) && delta > 0) {
      const dx = x - this.lastX;
      const dy = y - this.lastY;
      const sp = Math.hypot(dx, dy) / (delta / 1000);
      this.speed += (sp - this.speed) * 0.2;
      if (sp > 10) this.velAng = Math.atan2(dy, dx);
    }
    this.lastX = x;
    this.lastY = y;
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    const layers = on ? [BLACK_ICE.edge, BLACK_ICE.body, BLACK_ICE.sheen] : [SNOW.knit, SNOW.mitten, 0xff7a80];
    layers.forEach((c, i) => this.forEachHandLayer(i, (arc) => arc.setFillStyle(this.tint(c), [0.95, 1, 0.6][i])));
    this.setEyeWhite(on ? BLACK_ICE.eye : SNOW.coal);
  }

  /** Mastered: a boulder of black ice over the white orb. */
  protected drawBody(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    if (!this.mastered) return;
    const col = this.tint, R = 21;
    const pt = (i: number, d: number): Phaser.Math.Vector2 => { const a = (i / 11) * TAU - 0.4; return new Phaser.Math.Vector2(x + Math.cos(a) * R * d, y + Math.sin(a) * R * d); };
    const rim = Array.from({ length: 11 }, (_, i) => pt(i, i % 2 ? 1.05 : 0.98));
    g.fillStyle(col(BLACK_ICE.body), alpha);
    g.fillPoints(rim, true);
    // Facets catch what light there is, upper left.
    for (const [i, shade] of [[6, BLACK_ICE.facet], [7, BLACK_ICE.sheen], [8, BLACK_ICE.facet], [2, 0x182034], [4, 0x1c263c]] as const) {
      g.fillStyle(col(shade), (shade === BLACK_ICE.sheen ? 0.55 : 0.9) * alpha);
      g.fillPoints([rim[i], rim[(i + 1) % 11], pt(i + 0.5, 0.55)], true);
    }
    g.lineStyle(1.5, col(BLACK_ICE.edge), 0.8 * alpha);
    g.strokePoints(rim, true);
    // Cracks with cold light in them.
    g.lineStyle(1.3, col(BLACK_ICE.eye), (0.45 + 0.25 * Math.sin(this.t * 3)) * alpha);
    for (const i of [1.2, 4.6, 9.4]) { const a = pt(i, 1), b = pt(i + 0.35, 0.7), c = pt(i - 0.2, 0.48); g.lineBetween(a.x, a.y, b.x, b.y); g.lineBetween(b.x, b.y, c.x, c.y); }
  }

  /** The mastered face, scarf and hat. */
  private drawEvil(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const t = this.t, col = this.tint, look = this.facing, bob = Math.sin(t * 2.6) * 1.1;
    const lx = Math.cos(look), ly = Math.sin(look);
    // A torn scarf: a dark band, and two ragged tails blown behind.
    g.fillStyle(col(BLACK_ICE.cloth), alpha); g.fillEllipse(x, y + 10, 35, 9);
    g.fillStyle(col(BLACK_ICE.clothLit), alpha); g.fillEllipse(x, y + 8.6, 32, 5);
    const tail = this.speed > 22 ? this.velAng + Math.PI : 0.6;
    for (const k of [0, 1]) {
      const a = tail + k * 0.4 - 0.2 + Math.sin(t * 6 + k * 2) * 0.2, bx = x + 8 - k * 4, by = y + 10, len = 23 - k * 6;
      const at = (f: number, o: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(bx + Math.cos(a) * f - Math.sin(a) * o, by + Math.sin(a) * f + Math.cos(a) * o);
      g.fillStyle(col(k ? BLACK_ICE.cloth : BLACK_ICE.clothLit), alpha);
      g.fillPoints([at(0, -4), at(len, -5), at(len - 6, -2), at(len + 1, 0), at(len - 5, 2), at(len - 1, 5), at(0, 4)], true);
    }
    // Brows slammed down over the eyes.
    g.lineStyle(3.4, col(BLACK_ICE.cloth), alpha);
    for (const s of [-1, 1]) g.lineBetween(x + s * 13 + lx * 2.4, y - 10.5 + ly * 2 + bob, x + s * 3 + lx * 2.4, y - 5.5 + ly * 2 + bob);
    // A jagged frown.
    const mx = x + lx * 2, my = y + 6 + ly * 1.4;
    g.lineStyle(1.8, col(BLACK_ICE.eye), 0.95 * alpha);
    const teeth = [[-9, 3.6], [-6, -0.6], [-3.4, 2], [0, -1.6], [3.4, 2], [6, -0.6], [9, 3.6]];
    for (let i = 1; i < teeth.length; i++) g.lineBetween(mx + teeth[i - 1][0], my + teeth[i - 1][1], mx + teeth[i][0], my + teeth[i][1]);
    // The carrot froze off long ago.
    icicle(g, col, x + lx * 4, y - 0.5 + ly * 3, look, 13, 2.8, alpha);
    // A crushed top hat, leaning, icicles off the brim.
    const hy = y - 16 + bob, lean = 3.5;
    const P = (dx: number, dy: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + dx, hy + dy);
    g.fillStyle(col(BLACK_ICE.cloth), alpha); g.fillEllipse(x, hy, 38, 9);
    g.fillPoints([P(-12, 0), P(-13 + lean, -11), P(-9 + lean, -20), P(-1 + lean, -16), P(6 + lean, -21), P(13 + lean, -17), P(12, 0)], true);
    g.fillStyle(col(BLACK_ICE.clothLit), alpha); g.fillPoints([P(-9, -5), P(-10 + lean, -11), P(-7 + lean, -17), P(-4 + lean, -15), P(-5, -5)], true);
    g.fillStyle(col(SNOW.fang), alpha); g.fillPoints([P(-12, -1), P(-12.4, -6), P(13, -6), P(12, -1)], true);
    g.lineStyle(1.2, col(BLACK_ICE.edge), 0.7 * alpha); g.strokeEllipse(x, hy, 38, 9);
    for (const [dx, l] of [[-15, 8], [-10, 5], [11, 6], [16, 9]] as const) icicle(g, col, x + dx, hy + 2, Math.PI / 2, l, 1.9, alpha);
    // Black snow circling him.
    for (let i = 0; i < 6; i++) { const a = this.orbit * 2 + (i / 6) * TAU; flake(g, x + Math.cos(a) * 31, y + Math.sin(a) * 23, 3.6, a * 2, col(i % 2 ? BLACK_ICE.body : BLACK_ICE.sheen), 0.95 * alpha); }
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    g.fillStyle(this.tint(SNOW.ice), 0.18 * a);
    g.fillCircle(x, y, 27);
    g.fillStyle(this.tint(SNOW.white), 0.12 * a);
    g.fillCircle(x, y, 23);
    // A soft blue ground shadow, so he sits in the snow rather than on it.
    g.fillStyle(this.tint(SNOW.deep), 0.25 * a);
    g.fillEllipse(x, y + 19, 34, 9);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const t = this.t;
    const col = this.tint;
    const look = this.facing;
    if (this.mastered) { this.drawEvil(g, x, y, alpha); return; }

    // ── Scarf: a band round the neck (the bottom of the face) and a tail streaming away. ──
    const ny = y + 6;
    g.fillStyle(col(SNOW.scarfDark), alpha);
    g.fillEllipse(x, ny + 1.5, 34, 9);
    g.fillStyle(col(SNOW.scarf), alpha);
    g.fillEllipse(x, ny, 33, 7.5);
    // Knit ribs.
    g.lineStyle(1, col(SNOW.scarfDark), 0.7 * alpha);
    for (let i = -3; i <= 3; i++) g.lineBetween(x + i * 4.4, ny - 3, x + i * 4.4 + 1, ny + 3);
    // The tail trails behind the way he is moving (or hangs and flutters when still).
    const moving = Math.min(1, this.speed / 140);
    const tailAng = moving > 0.15 ? this.velAng + Math.PI : Math.PI / 2 + 0.5;
    const flap = Math.sin(t * (6 + moving * 8)) * (0.18 + moving * 0.22);
    const baseX = x + 9;
    const baseY = ny + 1;
    const len = 15 + moving * 9;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 4; i++) {
      const k = i / 4;
      const ang = tailAng + flap * k * Math.sin(t * 7 + k * 3);
      pts.push({ x: baseX + Math.cos(ang) * len * k, y: baseY + Math.sin(ang) * len * k + k * k * 2 });
    }
    const w = 4.2;
    g.fillStyle(col(SNOW.scarf), alpha);
    g.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[Math.min(pts.length - 1, i + 1)];
      const nAng = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
      const ww = w * (1 - i * 0.08);
      if (i === 0) g.moveTo(p.x + Math.cos(nAng) * ww, p.y + Math.sin(nAng) * ww);
      else g.lineTo(p.x + Math.cos(nAng) * ww, p.y + Math.sin(nAng) * ww);
    }
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      const q = pts[Math.min(pts.length - 1, i + 1)];
      const nAng = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
      const ww = w * (1 - i * 0.08);
      g.lineTo(p.x - Math.cos(nAng) * ww, p.y - Math.sin(nAng) * ww);
    }
    g.closePath();
    g.fillPath();
    // Stripes and fringe on the tail.
    g.lineStyle(1.6, col(SNOW.white), 0.8 * alpha);
    for (const k of [2, 3]) {
      const p = pts[k];
      g.lineBetween(p.x - 3, p.y - 3, p.x + 3, p.y + 3);
    }
    const end = pts[pts.length - 1];
    g.lineStyle(1.2, col(SNOW.scarfDark), alpha);
    for (let i = -1; i <= 1; i++) g.lineBetween(end.x + i * 2.4, end.y, end.x + i * 2.4 + Math.cos(tailAng) * 4, end.y + Math.sin(tailAng) * 4 + 1);

    // ── Coal smile under the eyes. ──
    g.fillStyle(col(SNOW.coal), alpha);
    for (let i = -2; i <= 2; i++) {
      const sx = x + i * 3.2 + Math.cos(look) * 1.6;
      const sy = y + 2 + Math.abs(i) * -0.8 + Math.sin(look) * 1.2;
      g.fillCircle(sx, sy, 1.1);
    }

    // ── Carrot nose, pointing along the aim. ──
    const nx = x + Math.cos(look) * 3;
    const nyy = y - 1 + Math.sin(look) * 2;
    const tip = 10;
    g.fillStyle(col(SNOW.carrot), alpha);
    g.fillTriangle(
      nx + Math.cos(look + Math.PI / 2) * 2.4, nyy + Math.sin(look + Math.PI / 2) * 2.4,
      nx - Math.cos(look + Math.PI / 2) * 2.4, nyy - Math.sin(look + Math.PI / 2) * 2.4,
      nx + Math.cos(look) * tip, nyy + Math.sin(look) * tip,
    );
    g.lineStyle(0.8, col(SNOW.carrotDark), alpha);
    for (const k of [0.35, 0.6]) {
      const cx = nx + Math.cos(look) * tip * k;
      const cy = nyy + Math.sin(look) * tip * k;
      const half = 2.4 * (1 - k);
      g.lineBetween(cx + Math.cos(look + Math.PI / 2) * half, cy + Math.sin(look + Math.PI / 2) * half,
        cx - Math.cos(look + Math.PI / 2) * half * 0.4, cy - Math.sin(look + Math.PI / 2) * half * 0.4);
    }

    // ── Beanie at the crown. ──
    const by = y - 15;
    const bob = Math.sin(t * 2.6) * 1.1;
    g.fillStyle(col(SNOW.beanieDark), alpha);
    g.fillEllipse(x, by + bob - 3, 30, 18);
    g.fillStyle(col(SNOW.beanie), alpha);
    g.fillEllipse(x, by + bob - 4.5, 28, 16);
    // Knit stripe.
    g.fillStyle(col(SNOW.white), 0.85 * alpha);
    g.fillRect(x - 12, by + bob - 6, 24, 2.4);
    // Folded cuff.
    g.fillStyle(col(SNOW.knit), alpha);
    g.fillRoundedRect(x - 15, by + bob + 1, 30, 6, 3);
    g.lineStyle(1, col(SNOW.shade), 0.8 * alpha);
    for (let i = -6; i <= 6; i++) g.lineBetween(x + i * 2.2, by + bob + 2, x + i * 2.2, by + bob + 6);
    // Pompom, swaying.
    const px = x + Math.sin(t * 3.1) * 1.6;
    const py = by + bob - 13;
    g.fillStyle(col(SNOW.knit), alpha);
    g.fillCircle(px, py, 5);
    g.fillStyle(col(SNOW.white), alpha);
    g.fillCircle(px - 1.2, py - 1.2, 2.4);
  }

  protected emitTrail(x: number, y: number): void {
    const s = this.scene.add.circle(x, y, 2.2, this.tint(this.mastered ? BLACK_ICE.body : SNOW.white), 0.8).setDepth(5.5);
    this.scene.tweens.add({ targets: s, y: y + 10, alpha: 0, duration: 420, onComplete: () => s.destroy() });
  }
}

// ── Small shapes ─────────────────────────────────────────────────────────────

/** A six-armed snowflake. */
export function flake(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, rot: number, color: number, alpha: number): void {
  g.lineStyle(Math.max(0.8, r * 0.28), color, alpha);
  for (let i = 0; i < 3; i++) {
    const a = rot + (i / 3) * Math.PI;
    g.lineBetween(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  if (r >= 3) {
    for (let i = 0; i < 6; i++) {
      const a = rot + (i / 6) * TAU;
      const mx = x + Math.cos(a) * r * 0.6;
      const my = y + Math.sin(a) * r * 0.6;
      g.lineBetween(mx, my, mx + Math.cos(a + 0.7) * r * 0.3, my + Math.sin(a + 0.7) * r * 0.3);
      g.lineBetween(mx, my, mx + Math.cos(a - 0.7) * r * 0.3, my + Math.sin(a - 0.7) * r * 0.3);
    }
  }
}

/** Deterministic 0..1 noise from a seed and an index. */
export function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

// ── Floor ────────────────────────────────────────────────────────────────────

/**
 * A snow pile: a lumpy mound of radius `r`, shaded from blue underneath to a white crest, with
 * glints. `pop` is 0→1 over its birth (it rises out of the floor) and dips briefly when it grows.
 */
export function drawPile(
  g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, r: number, t: number, seed: number, pop: number,
): void {
  const h = Phaser.Math.Clamp(pop, 0, 1);
  const rr = r * (0.5 + h * 0.5);
  g.fillStyle(col(SNOW.deep), 0.35);
  g.fillEllipse(x + 2, y + rr * 0.42, rr * 2.3, rr * 0.9);
  // Base and lumps.
  const lumps = 5;
  g.fillStyle(col(SNOW.shade), 1);
  g.fillEllipse(x, y + rr * 0.15, rr * 2.1, rr * 1.2);
  for (let i = 0; i < lumps; i++) {
    const a = (i / lumps) * TAU + seed;
    const lx = x + Math.cos(a) * rr * 0.55;
    const ly = y + Math.sin(a) * rr * 0.28;
    g.fillCircle(lx, ly, rr * (0.42 + rnd(seed, i) * 0.18));
  }
  g.fillStyle(col(SNOW.snow), 1);
  g.fillEllipse(x - rr * 0.08, y - rr * 0.08 * h, rr * 1.7, rr * (0.9 + 0.25 * h));
  for (let i = 0; i < lumps; i++) {
    const a = (i / lumps) * TAU + seed + 0.4;
    g.fillCircle(x + Math.cos(a) * rr * 0.38, y - rr * 0.12 + Math.sin(a) * rr * 0.2, rr * (0.3 + rnd(seed, i + 9) * 0.14));
  }
  g.fillStyle(col(SNOW.white), 1);
  g.fillEllipse(x - rr * 0.22, y - rr * 0.3 * h, rr * 0.95, rr * 0.5);
  // Glints that wink in and out.
  for (let i = 0; i < 3; i++) {
    const tw = 0.5 + 0.5 * Math.sin(t * 3 + seed * 5 + i * 2.1);
    if (tw < 0.55) continue;
    const gx = x + (rnd(seed, i + 20) - 0.5) * rr * 1.3;
    const gy = y - rr * 0.1 + (rnd(seed, i + 30) - 0.5) * rr * 0.6;
    flake(g, gx, gy, 1.6 + tw * 1.4, t + i, col(SNOW.ice), tw);
  }
  // Size rings: one faint ring per stage of growth, so a pile's worth reads at a glance.
  g.lineStyle(1, col(SNOW.deep), 0.25);
  g.strokeEllipse(x, y + rr * 0.15, rr * 2.15, rr * 1.25);
}

/** A snowball; `r` grows in flight. Packed lumps, a blue underside and a spin highlight. */
export function drawSnowball(
  g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, r: number, rot: number, seed: number,
): void {
  g.fillStyle(col(SNOW.deep), 0.25);
  g.fillEllipse(x + 2, y + r + 4, r * 1.8, r * 0.6);
  g.fillStyle(col(SNOW.shade), 1);
  g.fillCircle(x, y, r);
  g.fillStyle(col(SNOW.snow), 1);
  g.fillCircle(x - r * 0.15, y - r * 0.15, r * 0.82);
  g.fillStyle(col(SNOW.white), 1);
  g.fillCircle(x - r * 0.35, y - r * 0.35, r * 0.38);
  g.fillStyle(col(SNOW.shade), 0.8);
  for (let i = 0; i < 4; i++) {
    const a = rot + (i / 4) * TAU + seed;
    const d = r * 0.55;
    g.fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.16);
  }
}

/** A powdery trail puff behind a snowball. */
export function drawPuff(g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, r: number, a: number): void {
  g.fillStyle(col(SNOW.white), 0.5 * a);
  g.fillCircle(x, y, r);
}

/** The shovel's swing: a flat steel blade on a wooden haft sweeping across the arc. */
export function drawShovelSwing(
  g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, ang: number, k: number, reach: number, half: number,
): void {
  const sweep = ang - half + half * 2 * Phaser.Math.Easing.Cubic.Out(Math.min(1, k * 1.4));
  const fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  // The arc it cut.
  g.fillStyle(col(SNOW.white), 0.18 * fade);
  g.slice(x, y, reach, ang - half, sweep, false);
  g.fillPath();
  // Haft.
  const hx = x + Math.cos(sweep) * reach * 0.72;
  const hy = y + Math.sin(sweep) * reach * 0.72;
  g.lineStyle(4, col(0x7a4d26), fade);
  g.lineBetween(x + Math.cos(sweep) * 10, y + Math.sin(sweep) * 10, hx, hy);
  // Blade: a wide flat scoop across the end of the haft.
  const px = Math.cos(sweep + Math.PI / 2);
  const py = Math.sin(sweep + Math.PI / 2);
  const bx = x + Math.cos(sweep) * reach;
  const by = y + Math.sin(sweep) * reach;
  g.fillStyle(col(SNOW.steelDark), fade);
  g.fillTriangle(hx + px * 10, hy + py * 10, hx - px * 10, hy - py * 10, bx - px * 12, by - py * 12);
  g.fillTriangle(hx + px * 10, hy + py * 10, bx + px * 12, by + py * 12, bx - px * 12, by - py * 12);
  g.lineStyle(2, col(SNOW.steel), fade);
  g.lineBetween(bx + px * 12, by + py * 12, bx - px * 12, by - py * 12);
}

/**
 * Wet snow flung from the shovel: heavy clumps and slush spraying out along a cone, the bigger
 * the pile the wider and denser. `k` is 0→1 over the throw.
 */
export function drawWetCone(
  g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, ang: number, len: number, half: number,
  k: number, seed: number, size: number,
): void {
  const fade = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
  const reach = len * Phaser.Math.Easing.Cubic.Out(Math.min(1, k * 1.8));
  g.fillStyle(col(SNOW.ice), 0.16 * fade);
  g.slice(x, y, reach, ang - half, ang + half, false);
  g.fillPath();
  g.lineStyle(1.5, col(SNOW.white), 0.35 * fade);
  g.beginPath();
  g.arc(x, y, reach, ang - half, ang + half, false);
  g.strokePath();
  const n = 18 + Math.round(size * 26);
  for (let i = 0; i < n; i++) {
    const a = ang + (rnd(seed, i) * 2 - 1) * half;
    const d = reach * (0.25 + rnd(seed, i + 50) * 0.75);
    const cx = x + Math.cos(a) * d;
    const cy = y + Math.sin(a) * d;
    const r = 2 + rnd(seed, i + 90) * (3 + size * 4);
    g.fillStyle(col(i % 3 === 0 ? SNOW.shade : SNOW.snow), 0.9 * fade);
    g.fillCircle(cx, cy, r);
    if (i % 4 === 0) {
      g.fillStyle(col(SNOW.ice), 0.6 * fade);
      g.fillCircle(cx - r * 0.3, cy - r * 0.3, r * 0.4);
    }
  }
}

/** Slush left on a victim of the wet snow: drips while their slow lasts. */
export function drawSlush(g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, t: number, a: number): void {
  for (let i = 0; i < 5; i++) {
    const ph = (t * 1.4 + i * 0.21) % 1;
    const dx = (i - 2) * 6;
    g.fillStyle(col(SNOW.shade), a * (1 - ph));
    g.fillCircle(x + dx, y - 6 + ph * 22, 2.4 - ph);
  }
  g.fillStyle(col(SNOW.snow), 0.55 * a);
  g.fillEllipse(x, y - 14, 26, 8);
}

/**
 * The snowblower, ridden in front of the snowman. A red two-stage machine: housing, spinning
 * auger in the mouth, a chute on the right throwing a plume of snow, and handles back to him.
 */
export function drawBlower(
  g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, ang: number, t: number,
): void {
  const fx = Math.cos(ang);
  const fy = Math.sin(ang);
  const px = -fy;
  const py = fx;
  const at = (f: number, s: number): [number, number] => [x + fx * f + px * s, y + fy * f + py * s];
  const quad = (pts: Array<[number, number]>, color: number, a = 1): void => {
    g.fillStyle(col(color), a);
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fillPath();
  };
  // Shadow.
  const [sx, sy] = at(30, 0);
  g.fillStyle(col(SNOW.deep), 0.3);
  g.fillEllipse(sx, sy + 8, 46, 20);
  // Handles back to the snowman's mittens.
  g.lineStyle(3, col(SNOW.steelDark), 1);
  const [h1x, h1y] = at(8, -12);
  const [h2x, h2y] = at(8, 12);
  const [b1x, b1y] = at(22, -11);
  const [b2x, b2y] = at(22, 11);
  g.lineBetween(h1x, h1y, b1x, b1y);
  g.lineBetween(h2x, h2y, b2x, b2y);
  g.lineBetween(h1x, h1y, h2x, h2y);
  // Body.
  quad([at(20, -15), at(36, -17), at(36, 17), at(20, 15)], SNOW.blowerDark);
  quad([at(21, -13), at(34, -15), at(34, 15), at(21, 13)], SNOW.blower);
  // Housing mouth.
  quad([at(34, -20), at(50, -20), at(50, 20), at(34, 20)], SNOW.steelDark);
  quad([at(36, -18), at(49, -18), at(49, 18), at(36, 18)], 0x2a2f36);
  // The auger: a spiral of blades sliding along the mouth.
  g.lineStyle(2.4, col(SNOW.steel), 1);
  for (let i = 0; i < 5; i++) {
    const s = -16 + ((i * 8 + t * 90) % 32);
    const [ax, ay] = at(38, s);
    const [bx, by] = at(47, s + 5);
    g.lineBetween(ax, ay, bx, by);
  }
  // Chute on the right, with its throw.
  const [c0x, c0y] = at(28, 14);
  const [c1x, c1y] = at(24, 28);
  g.lineStyle(6, col(SNOW.blowerDark), 1);
  g.lineBetween(c0x, c0y, c1x, c1y);
  g.lineStyle(4, col(SNOW.blower), 1);
  g.lineBetween(c0x, c0y, c1x, c1y);
  for (let i = 0; i < 9; i++) {
    const ph = (t * 3.2 + i / 9) % 1;
    const d = 6 + ph * 58;
    const wob = Math.sin(i * 2.3 + t * 9) * 6 * ph;
    const qx = c1x + px * d - fx * d * 0.15 + fx * wob;
    const qy = c1y + py * d - fy * d * 0.15 + fy * wob;
    g.fillStyle(col(SNOW.white), 0.85 * (1 - ph));
    g.fillCircle(qx, qy, 2 + ph * 3.5);
  }
  // Headlight.
  const [lx, ly] = at(33, -9);
  g.fillStyle(col(SNOW.lightOn), 0.9);
  g.fillCircle(lx, ly, 2.6);
  // Spray thrown up in front by the auger.
  for (let i = 0; i < 6; i++) {
    const ph = (t * 4 + i / 6) % 1;
    const [mx, my] = at(52 + ph * 16, (rnd(7, i) - 0.5) * 36);
    g.fillStyle(col(SNOW.snow), 0.7 * (1 - ph));
    g.fillCircle(mx, my, 2 + ph * 2);
  }
}

/**
 * A snow machine: a round blue housing with a fan grille, a ring of lights (out when it has run
 * dry), and — while it runs — a swirl of snow out to its aura radius. `fade` is 1→0 as it dies.
 */
export function drawMachine(
  g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, t: number, lit: boolean,
  fade: number, auraR: number, born: number, seed: number,
): void {
  const grow = Phaser.Math.Clamp(born, 0, 1);
  const a = fade;
  if (lit) {
    // Aura: a dashed frosty edge and snow swirling inward.
    g.fillStyle(col(SNOW.ice), 0.08 * a * grow);
    g.fillCircle(x, y, auraR * grow);
    g.lineStyle(1.5, col(SNOW.white), 0.4 * a);
    const dashes = 28;
    for (let i = 0; i < dashes; i++) {
      if (i % 2) continue;
      const a0 = (i / dashes) * TAU + t * 0.3;
      g.beginPath();
      g.arc(x, y, auraR * grow, a0, a0 + TAU / dashes, false);
      g.strokePath();
    }
    for (let i = 0; i < 16; i++) {
      const ph = (t * 0.45 + rnd(seed, i)) % 1;
      const ang = rnd(seed, i + 40) * TAU + ph * 2.2;
      const d = auraR * grow * (1 - ph * 0.8);
      flake(g, x + Math.cos(ang) * d, y + Math.sin(ang) * d, 2 + rnd(seed, i + 70) * 2, t * 2 + i, col(SNOW.white), 0.75 * a * Math.sin(ph * Math.PI));
    }
  }
  const r = 17 * (0.6 + grow * 0.4);
  g.fillStyle(col(SNOW.deep), 0.35 * a);
  g.fillEllipse(x + 2, y + r * 0.8, r * 2.4, r * 0.8);
  // Legs.
  g.lineStyle(3, col(SNOW.steelDark), a);
  for (const s of [-1, 1]) g.lineBetween(x + s * r * 0.6, y + r * 0.5, x + s * r * 0.9, y + r * 1.05);
  // Housing.
  g.fillStyle(col(SNOW.machineDark), a);
  g.fillCircle(x, y, r + 2);
  g.fillStyle(col(SNOW.machine), a);
  g.fillCircle(x, y, r);
  g.lineStyle(2, col(SNOW.machineRim), a);
  g.strokeCircle(x, y, r - 1);
  // Grille and fan.
  g.fillStyle(col(0x10203a), a);
  g.fillCircle(x, y, r * 0.62);
  const spin = lit ? t * 14 : t * 0.6;
  g.fillStyle(col(SNOW.steel), a);
  for (let i = 0; i < 4; i++) {
    const ang = spin + (i / 4) * TAU;
    const tipX = x + Math.cos(ang) * r * 0.55;
    const tipY = y + Math.sin(ang) * r * 0.55;
    g.fillTriangle(x, y, tipX, tipY, x + Math.cos(ang + 0.55) * r * 0.45, y + Math.sin(ang + 0.55) * r * 0.45);
  }
  g.fillStyle(col(SNOW.machineRim), a);
  g.fillCircle(x, y, 2.6);
  g.lineStyle(1, col(SNOW.machineRim), 0.6 * a);
  g.strokeCircle(x, y, r * 0.62);
  // Ring of lights.
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU - Math.PI / 2;
    const lx = x + Math.cos(ang) * (r + 0.5);
    const ly = y + Math.sin(ang) * (r + 0.5);
    if (lit) {
      const blink = 0.6 + 0.4 * Math.sin(t * 6 + i * 0.8);
      g.fillStyle(col(SNOW.lightOn), 0.35 * a * blink);
      g.fillCircle(lx, ly, 4);
      g.fillStyle(col(SNOW.lightOn), a);
      g.fillCircle(lx, ly, 1.9);
    } else {
      g.fillStyle(col(SNOW.lightOff), a);
      g.fillCircle(lx, ly, 1.8);
    }
  }
  // A puff from the top while it runs.
  if (lit) {
    for (let i = 0; i < 4; i++) {
      const ph = (t * 1.6 + i / 4) % 1;
      g.fillStyle(col(SNOW.white), 0.6 * (1 - ph) * a);
      g.fillCircle(x + Math.sin(ph * 6 + i) * 4, y - r - ph * 18, 2.5 + ph * 4);
    }
  }
}

/**
 * Frost's Bite: two jaws of dark-blue ice fangs, one above and one below the victim, `gap` px
 * from them. `close` 0→1 (how far they have closed) pales the ice and shakes them.
 */
export function drawFangs(
  g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, gap: number, close: number, t: number, alpha: number,
): void {
  const shake = close > 0.7 ? Math.sin(t * 60) * (close - 0.7) * 6 : 0;
  for (const dir of [-1, 1]) {
    const jy = y + dir * gap + shake * dir;
    // Gum: a curved band of frozen dark blue.
    g.fillStyle(col(SNOW.night), 0.9 * alpha);
    g.beginPath();
    const w = 44;
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const px = x - w / 2 + w * k;
      const py = jy + dir * (6 + Math.sin(k * Math.PI) * -3);
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    for (let i = 10; i >= 0; i--) {
      const k = i / 10;
      g.lineTo(x - w / 2 + w * k, jy + dir * (14 + Math.sin(k * Math.PI) * 2));
    }
    g.closePath();
    g.fillPath();
    // Fangs pointing at the victim.
    const n = 5;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const fx = x - w / 2 + w * k;
      const big = i === 1 || i === 3;
      const len = big ? 16 : 10;
      const half = big ? 4.4 : 3.4;
      const baseY = jy + dir * 6;
      const tipY = baseY - dir * len;
      g.fillStyle(col(SNOW.fang), alpha);
      g.fillTriangle(fx - half, baseY, fx + half, baseY, fx, tipY);
      g.fillStyle(col(SNOW.fangLit), (0.55 + close * 0.45) * alpha);
      g.fillTriangle(fx - half * 0.2, baseY, fx + half * 0.7, baseY, fx, tipY + dir * 2);
    }
    // Frost breath curling off the jaw.
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.2 + i / 3) % 1;
      g.fillStyle(col(SNOW.ice), 0.3 * (1 - ph) * alpha);
      g.fillCircle(x - 20 + i * 20 + Math.sin(ph * 5) * 3, jy + dir * (16 + ph * 12), 2 + ph * 3);
    }
  }
}

/** The bite itself: the jaws slammed shut and a burst of ice shards. `k` 0→1. */
export function drawBiteSnap(g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, k: number, seed: number): void {
  const a = 1 - k;
  g.fillStyle(col(SNOW.fangLit), 0.35 * a);
  g.fillCircle(x, y, 18 + k * 26);
  for (let i = 0; i < 10; i++) {
    const ang = rnd(seed, i) * TAU;
    const d = 10 + k * (30 + rnd(seed, i + 10) * 30);
    const sx = x + Math.cos(ang) * d;
    const sy = y + Math.sin(ang) * d;
    g.fillStyle(col(i % 2 ? SNOW.fang : SNOW.ice), a);
    g.fillTriangle(sx, sy, sx + Math.cos(ang + 2.6) * 6, sy + Math.sin(ang + 2.6) * 6, sx + Math.cos(ang - 2.6) * 6, sy + Math.sin(ang - 2.6) * 6);
  }
}

/** Deep Freeze: a block of ice round the body, cracking as `left` (1 to 0) runs out. */
export function drawFrozen(g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, r: number, left: number): void {
  const R = r + 11;
  const pts = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2 - 1.3;
    const d = R * (i % 2 ? 1.12 : 0.94);
    return new Phaser.Math.Vector2(x + Math.cos(a) * d, y + Math.sin(a) * d);
  });
  g.fillStyle(col(0x9fd4ff), 0.45);
  g.fillPoints(pts, true);
  g.lineStyle(2.4, col(0xe6f6ff), 0.95);
  g.strokePoints(pts, true);
  g.lineStyle(1.6, col(0xffffff), 0.8);
  g.lineBetween(x - R * 0.5, y - R * 0.55, x - R * 0.1, y - R * 0.75);
  g.lineBetween(x - R * 0.6, y - R * 0.3, x - R * 0.35, y - R * 0.42);
  if (left > 0.45) return;
  g.lineStyle(1.4, col(0xffffff), 0.9);
  for (const a of [0.4, 2.2, 4.1]) {
    const mx = x + Math.cos(a) * R * 0.5, my = y + Math.sin(a) * R * 0.5;
    g.lineBetween(x + Math.cos(a) * R, y + Math.sin(a) * R, mx, my);
    g.lineBetween(mx, my, mx + Math.cos(a + 0.9) * R * 0.35, my + Math.sin(a + 0.9) * R * 0.35);
  }
}

/** Frostbitten (Frost's Bite landed): rime crystals climbing the victim. */
export function drawFrostbite(g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, t: number, a: number): void {
  g.lineStyle(2, col(SNOW.fang), 0.55 * a);
  g.strokeCircle(x, y, 24 + Math.sin(t * 4) * 1.5);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU + t * 0.5;
    flake(g, x + Math.cos(ang) * 24, y + Math.sin(ang) * 24, 3.2, t + i, col(SNOW.fangLit), 0.85 * a);
  }
}

/**
 * The chill meter, under a fighter: frosted from pale to deep blue, with the 20% line where it
 * starts to bite. Only drawn while there is any chill.
 */
export function drawChillBar(g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, chill: number, t: number): void {
  const w = 44;
  const h = 5;
  const k = Phaser.Math.Clamp(chill / 100, 0, 1);
  g.fillStyle(0x0b1324, 0.75);
  g.fillRoundedRect(x - w / 2 - 1, y - 1, w + 2, h + 2, 2);
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(
    Phaser.Display.Color.ValueToColor(col(SNOW.ice)), Phaser.Display.Color.ValueToColor(col(SNOW.fang)), 100, Math.round(k * 100),
  );
  const fill = Phaser.Display.Color.GetColor(c.r, c.g, c.b);
  g.fillStyle(fill, 1);
  g.fillRoundedRect(x - w / 2, y, Math.max(1, w * k), h, 2);
  if (k > 0.2) {
    g.fillStyle(col(SNOW.white), 0.25 + 0.2 * Math.sin(t * 8));
    g.fillRect(x - w / 2, y, w * k, 1.5);
  }
  g.lineStyle(1, col(SNOW.white), 0.8);
  g.lineBetween(x - w / 2 + w * 0.2, y - 1, x - w / 2 + w * 0.2, y + h + 1);
  flake(g, x - w / 2 - 7, y + h / 2, 3.2, t * 0.8, col(k > 0.2 ? SNOW.fangLit : SNOW.white), 0.95);
}

/** Frost on the screen's edges and the blizzard's flakes, in screen space. */
export interface BlizzardFlake { x: number; y: number; r: number; vx: number; vy: number; ph: number }

export function makeBlizzard(n: number, w: number, h: number): BlizzardFlake[] {
  const out: BlizzardFlake[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      x: Math.random() * w, y: Math.random() * h, r: 0.9 + Math.random() * 2.2,
      vx: -30 - Math.random() * 40, vy: 40 + Math.random() * 50, ph: Math.random() * TAU,
    });
  }
  return out;
}

export function drawBlizzard(
  g: Phaser.GameObjects.Graphics, col: SnowColorFn, flakes: BlizzardFlake[], w: number, h: number, dt: number, t: number, a: number,
): void {
  g.fillStyle(col(SNOW.ice), 0.045 * a);
  g.fillRect(0, 0, w, h);
  // Frosted corners.
  g.fillStyle(col(SNOW.white), 0.07 * a);
  for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) g.fillCircle(cx, cy, 120);
  for (const f of flakes) {
    f.x += (f.vx + Math.sin(t * 1.3 + f.ph) * 22) * dt;
    f.y += f.vy * dt;
    if (f.y > h + 6) { f.y = -6; f.x = Math.random() * (w + 80); }
    if (f.x < -6) f.x += w + 12;
    g.fillStyle(col(SNOW.white), (0.45 + f.r * 0.12) * a);
    g.fillCircle(f.x, f.y, f.r);
  }
}

/**
 * A scooped pile on the shovel: the haft held across the body, the blade out along `ang`, and a
 * heaped mound of wet snow on it sized by the pile (0–1), dripping.
 */
export function drawCarry(
  g: Phaser.GameObjects.Graphics, col: SnowColorFn, x: number, y: number, ang: number, size: number, t: number,
): void {
  const fx = Math.cos(ang);
  const fy = Math.sin(ang);
  const px = -fy;
  const py = fx;
  const bob = Math.sin(t * 5) * 1.2;
  const hx = x + fx * 8;
  const hy = y + fy * 8 + bob;
  const bx = x + fx * 38;
  const by = y + fy * 38 + bob;
  g.lineStyle(4, col(0x7a4d26), 1);
  g.lineBetween(hx, hy, bx, by);
  // Blade.
  g.fillStyle(col(SNOW.steelDark), 1);
  g.fillTriangle(bx + px * 11, by + py * 11, bx - px * 11, by - py * 11, bx + fx * 16 - px * 12, by + fy * 16 - py * 12);
  g.fillTriangle(bx + px * 11, by + py * 11, bx + fx * 16 + px * 12, by + fy * 16 + py * 12, bx + fx * 16 - px * 12, by + fy * 16 - py * 12);
  // The heap.
  const cx = bx + fx * 8;
  const cy = by + fy * 8 - 3;
  const r = 7 + size * 9;
  g.fillStyle(col(SNOW.shade), 1);
  g.fillEllipse(cx, cy + 2, r * 2.1, r * 1.3);
  g.fillStyle(col(SNOW.snow), 1);
  g.fillCircle(cx - r * 0.35, cy - r * 0.15, r * 0.65);
  g.fillCircle(cx + r * 0.35, cy - r * 0.05, r * 0.6);
  g.fillCircle(cx, cy - r * 0.45, r * 0.55);
  g.fillStyle(col(SNOW.white), 1);
  g.fillCircle(cx - r * 0.2, cy - r * 0.55, r * 0.3);
  for (let i = 0; i < 3; i++) {
    const ph = (t * 1.3 + i / 3) % 1;
    g.fillStyle(col(SNOW.shade), 0.8 * (1 - ph));
    g.fillCircle(cx + (i - 1) * r * 0.6, cy + r * 0.5 + ph * 14, 1.8);
  }
}
