import Phaser from 'phaser';
import { AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';

/**
 * Joviality's art: the elf rig, and everything its kit puts on the floor — glass ornaments and
 * their shards, wrapped gifts (one colour per buff), the lure trail to a gift, Pacify's
 * candy-cane spin, the thrown gift, the Christmas tree and its presents, and the wishlist scroll.
 * Everything is a Graphics painter called every frame by `JovialityKit`; nothing here owns state
 * beyond the rig.
 */

export type JovialityColorFn = ColorFn;

/** Palette. Run every colour through the owner's `JovialityColorFn` so skins can recolour it. */
export const JOV = {
  skin: 0xffd2b0,
  skinShade: 0xe8a988,
  cheek: 0xff8f8f,
  hat: 0x2fa84f,
  hatDark: 0x1b6e31,
  hatStripe: 0xd92b2b,
  trim: 0xf6f1e6,
  trimShade: 0xd8d0bd,
  bell: 0xffd34d,
  bellDark: 0xb98a17,
  collar: 0xd92b2b,
  collarDark: 0x8e1717,
  mitten: 0xd92b2b,
  gold: 0xffd75e,
  green: 0x2fa84f,
  red: 0xd92b2b,
  white: 0xffffff,
  glass: 0xe9f6ff,
  needle: 0x1f7a3a,
  needleDark: 0x124d24,
  needleLit: 0x47b864,
  trunk: 0x6b3f1f,
  trunkDark: 0x3f2410,
  paper: 0xf3e2b8,
  paperDark: 0xc9ad74,
  ink: 0x3a2412,
  candy: 0xff3b3b,
  smile: 0x8a3a2a,
};

/** Ornament hues — the bauble picks one at random; its shards keep it. */
export const ORNAMENT_HUES = [0xd92b2b, 0x2f8ad9, 0xffc93c, 0x9b4fd9, 0x2fa84f, 0xe85fb0];

const JOV_AVATAR: AvatarSpec = {
  // Red mittens with a white fur cuff.
  hands: [
    { r: 8.5, color: JOV.trim, alpha: 0.95 },
    { r: 7, color: JOV.mitten, alpha: 1 },
    { r: 2.8, color: 0xff8a8a, alpha: 0.6, ox: -2, oy: -2 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: 0x2a1a10,
  squash: { div: 12, x: 0.42, y: 0.24 },
};

/**
 * The elf. The peach orb is the face; around it sit pointed ears, a jingle-bell collar and a
 * long striped elf hat whose bell-tipped end flops away from where they are going. Rosy cheeks
 * and a grin. Mastered (no mastery yet): a gold hat trim and a star on the bell.
 */
export class JovialityAvatar extends BaseAvatar {
  private lastX = NaN;
  private lastY = NaN;
  private velAng = 0;
  private speed = 0;
  /** 0…1: Pacify's spin — the whole rig whirls. */
  spin = 0;
  /** The next ornament's colour, worn as the hat (null: the plain green-and-red hat, e.g. a portrait). */
  hatRed: boolean | null = null;
  /** The hat's colour says which ornament is next, so a focus may leave it untinted. */
  hatTint: JovialityColorFn | null = null;

  constructor(scene: Phaser.Scene, tint: JovialityColorFn, depth = 6) {
    super(scene, tint, depth, JOV_AVATAR);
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
    if (this.spin > 0) this.setFacing(this.facing + (delta / 1000) * 18 * this.spin);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void {
    const c = on ? JOV.gold : JOV.trim;
    this.forEachHandLayer(0, (arc) => arc.setFillStyle(this.tint(c), 0.95));
  }

  protected drawGlow(g: Phaser.GameObjects.Graphics, x: number, y: number, a: number): void {
    g.fillStyle(this.tint(JOV.gold), 0.12 * a);
    g.fillCircle(x, y, 27);
    g.fillStyle(this.tint(JOV.hatDark), 0.22 * a);
    g.fillEllipse(x, y + 19, 34, 9);
  }

  protected drawExtras(g: Phaser.GameObjects.Graphics, x: number, y: number, _a: number, alpha: number): void {
    const t = this.t;
    const col = this.tint;
    const look = this.facing;

    // ── Pointed ears either side of the face, tips flicking. ──
    for (const sgn of [-1, 1]) {
      const flick = Math.sin(t * 3 + sgn) * 0.08;
      const bx = x + sgn * 15;
      const by = y - 2;
      const tipA = (sgn < 0 ? Math.PI + 0.45 : -0.45) + flick * sgn;
      const tx = bx + Math.cos(tipA) * 13;
      const ty = by + Math.sin(tipA) * 13;
      g.fillStyle(col(JOV.skinShade), alpha);
      g.fillTriangle(bx, by - 5, bx, by + 5, tx, ty);
      g.fillStyle(col(JOV.skin), alpha);
      g.fillTriangle(bx + sgn * -0.5, by - 3.6, bx + sgn * -0.5, by + 3.6, tx - sgn * 1.4, ty + 0.6);
      g.fillStyle(col(JOV.cheek), 0.45 * alpha);
      g.fillTriangle(bx + sgn * 1, by - 1.6, bx + sgn * 1, by + 2, bx + (tx - bx) * 0.55, by + (ty - by) * 0.55);
    }

    // ── Rosy cheeks and a grin that leans toward the aim. ──
    const lx = Math.cos(look) * 1.6;
    const ly = Math.sin(look) * 1.2;
    g.fillStyle(col(JOV.cheek), 0.55 * alpha);
    g.fillCircle(x - 8 + lx, y + 3 + ly, 3.4);
    g.fillCircle(x + 8 + lx, y + 3 + ly, 3.4);
    g.lineStyle(1.6, col(JOV.smile), alpha);
    g.beginPath();
    g.arc(x + lx, y + 2 + ly, 5, 0.25, Math.PI - 0.25, false);
    g.strokePath();

    // ── Jingle-bell collar: a red band with points, a bell on each point. ──
    const cy = y + 13;
    g.fillStyle(col(JOV.collarDark), alpha);
    g.fillEllipse(x, cy + 1.5, 34, 8);
    g.fillStyle(col(JOV.collar), alpha);
    g.fillEllipse(x, cy, 32, 6.5);
    for (let i = -2; i <= 2; i++) {
      const px = x + i * 6.4;
      g.fillStyle(col(JOV.collar), alpha);
      g.fillTriangle(px - 3.2, cy + 1, px + 3.2, cy + 1, px, cy + 6.5);
      const jig = Math.sin(t * 9 + i * 1.7) * (0.6 + Math.min(1, this.speed / 140));
      g.fillStyle(col(JOV.bell), alpha);
      g.fillCircle(px + jig * 0.6, cy + 7.6, 1.9);
      g.fillStyle(col(JOV.bellDark), alpha);
      g.fillCircle(px + jig * 0.6, cy + 8.3, 0.7);
    }

    // ── The hat: fur brim at the crown, a long striped cone flopping away from travel. ──
    const moving = Math.min(1, this.speed / 140);
    const flopAng = moving > 0.15 ? this.velAng + Math.PI : -Math.PI / 2 + 0.9 + Math.sin(t * 1.6) * 0.12;
    const baseY = y - 14;
    const pts: { x: number; y: number; w: number }[] = [];
    const segs = 7;
    const len = 30;
    for (let i = 0; i <= segs; i++) {
      const k = i / segs;
      // Straight up for the first third, then bending toward the flop.
      const bend = Phaser.Math.Clamp((k - 0.25) / 0.75, 0, 1);
      const sway = Math.sin(t * 4 + k * 3) * 0.12 * k;
      const up = -Math.PI / 2;
      const d = Phaser.Math.Angle.Wrap(flopAng - up);
      const ang = up + d * bend * 0.85 + sway;
      const prev = pts[i - 1];
      const step = len / segs;
      const px = i === 0 ? x : prev.x + Math.cos(ang) * step;
      const py = i === 0 ? baseY : prev.y + Math.sin(ang) * step;
      pts.push({ x: px, y: py, w: 12 * (1 - k) + 1.2 });
    }
    // The hat is the colour of the next ornament (red or green, white stripes).
    const hc = this.hatTint ?? col;
    const worn = this.hatRed;
    const hatCol = worn === null ? JOV.hat : worn ? JOV.red : JOV.green;
    const hatDark = worn === null ? JOV.hatDark : worn ? 0x8e1717 : JOV.hatDark;
    const stripe = worn === null ? JOV.hatStripe : JOV.trim;
    const stripeDark = worn === null ? 0xa31d1d : JOV.trimShade;
    for (let i = 0; i < segs; i++) {
      const p = pts[i];
      const q = pts[i + 1];
      const nAng = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
      const c = i % 2 === 1 ? stripe : hatCol;
      g.fillStyle(hc(i % 2 === 1 ? stripeDark : hatDark), alpha);
      g.fillTriangle(
        p.x + Math.cos(nAng) * (p.w + 1), p.y + Math.sin(nAng) * (p.w + 1),
        p.x - Math.cos(nAng) * (p.w + 1), p.y - Math.sin(nAng) * (p.w + 1),
        q.x + Math.cos(nAng) * (q.w + 1), q.y + Math.sin(nAng) * (q.w + 1),
      );
      g.fillStyle(hc(c), alpha);
      g.fillPoints([
        { x: p.x + Math.cos(nAng) * p.w, y: p.y + Math.sin(nAng) * p.w },
        { x: q.x + Math.cos(nAng) * q.w, y: q.y + Math.sin(nAng) * q.w },
        { x: q.x - Math.cos(nAng) * q.w, y: q.y - Math.sin(nAng) * q.w },
        { x: p.x - Math.cos(nAng) * p.w, y: p.y - Math.sin(nAng) * p.w },
      ], true);
    }
    // Fur brim.
    const trim = this.mastered ? JOV.gold : JOV.trim;
    g.fillStyle(hc(JOV.trimShade), alpha);
    g.fillRoundedRect(x - 16, baseY - 1, 32, 7.5, 3.6);
    g.fillStyle(hc(trim), alpha);
    g.fillRoundedRect(x - 16, baseY - 2, 32, 6.5, 3.2);
    g.fillStyle(hc(JOV.white), 0.7 * alpha);
    for (let i = -5; i <= 5; i++) g.fillCircle(x + i * 2.8, baseY - 1 + (i % 2) * 1.2, 1.1);
    // The bell at the tip, jingling.
    const tip = pts[pts.length - 1];
    const ring = Math.sin(t * 11) * (1 + moving * 1.5);
    g.fillStyle(hc(JOV.bellDark), alpha);
    g.fillCircle(tip.x + ring * 0.4, tip.y + 1, 4.3);
    g.fillStyle(hc(JOV.bell), alpha);
    g.fillCircle(tip.x + ring * 0.4, tip.y, 3.8);
    g.fillStyle(hc(JOV.white), 0.8 * alpha);
    g.fillCircle(tip.x + ring * 0.4 - 1.3, tip.y - 1.3, 1.1);
    g.lineStyle(0.9, hc(JOV.bellDark), alpha);
    g.lineBetween(tip.x + ring * 0.4 - 2.4, tip.y + 0.8, tip.x + ring * 0.4 + 2.4, tip.y + 0.8);
    if (this.mastered) {
      g.fillStyle(hc(JOV.gold), alpha);
      star(g, tip.x, tip.y - 7, 4.5, 1.9, t);
    }

    // Pacify: candy-striped streaks whirl round the elf.
    if (this.spin > 0.01) {
      for (let i = 0; i < 3; i++) {
        const a0 = this.facing * 1.3 + (i / 3) * TAU;
        g.lineStyle(3, col(i % 2 ? JOV.white : JOV.candy), 0.7 * this.spin * alpha);
        g.beginPath();
        g.arc(x, y, 26 + i * 2, a0, a0 + 1.2, false);
        g.strokePath();
      }
    }
  }

  protected emitTrail(x: number, y: number): void {
    const c = Math.random() < 0.5 ? JOV.gold : JOV.white;
    const s = this.scene.add.star(x, y, 4, 1, 2.6, this.tint(c), 0.85).setDepth(5.5);
    this.scene.tweens.add({ targets: s, y: y + 8, angle: 90, alpha: 0, duration: 460, onComplete: () => s.destroy() });
  }
}

// ── Small shapes ─────────────────────────────────────────────────────────────

export function star(g: Phaser.GameObjects.Graphics, x: number, y: number, ro: number, ri: number, rot: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? ro : ri;
    const a = rot + (i / 10) * TAU - Math.PI / 2;
    if (i === 0) g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
  g.fillPath();
}

function shade(c: number, k: number): number {
  const r = Math.round(((c >> 16) & 255) * k);
  const gg = Math.round(((c >> 8) & 255) * k);
  const b = Math.round((c & 255) * k);
  return (Math.min(255, r) << 16) | (Math.min(255, gg) << 8) | Math.min(255, b);
}

function lighten(c: number, k: number): number {
  const r = (c >> 16) & 255;
  const gg = (c >> 8) & 255;
  const b = c & 255;
  return (Math.round(r + (255 - r) * k) << 16) | (Math.round(gg + (255 - gg) * k) << 8) | Math.round(b + (255 - b) * k);
}

// ── Ornament (Click) ────────────────────────────────────────────────────────

/** A glass bauble: a gold cap and hook, a band of frost, and a hard window highlight. */
/** Beside the head bauble while aiming at yourself: a little arrow curling back down onto the elf. */
export function drawAimTag(g: Phaser.GameObjects.Graphics, col: JovialityColorFn, x: number, y: number): void {
  g.lineStyle(3.4, col(JOV.ink), 0.55);
  g.beginPath();
  g.arc(x, y + 4, 5, -Math.PI * 0.9, Math.PI * 0.35, false);
  g.strokePath();
  g.lineStyle(2, col(JOV.gold), 1);
  g.beginPath();
  g.arc(x, y + 4, 5, -Math.PI * 0.9, Math.PI * 0.35, false);
  g.strokePath();
  const ax = x + Math.cos(Math.PI * 0.35) * 5;
  const ay = y + 4 + Math.sin(Math.PI * 0.35) * 5;
  g.fillStyle(col(JOV.gold), 1);
  g.fillTriangle(ax - 4, ay - 1, ax + 3, ay - 2, ax - 1, ay + 4);
}

export function drawOrnament(
  g: Phaser.GameObjects.Graphics, col: JovialityColorFn, x: number, y: number, r: number, hue: number, spin: number,
): void {
  const h = col(hue);
  g.fillStyle(shade(h, 0.55), 0.95);
  g.fillCircle(x, y + 0.8, r + 0.8);
  g.fillStyle(h, 1);
  g.fillCircle(x, y, r);
  g.fillStyle(lighten(h, 0.3), 0.9);
  g.fillCircle(x - r * 0.2, y - r * 0.2, r * 0.68);
  // A frosted band that turns as it flies.
  const bw = Math.cos(spin) * r * 0.9;
  g.lineStyle(1.6, col(JOV.white), 0.75);
  g.beginPath();
  g.moveTo(x - r * 0.92, y);
  g.lineTo(x - bw * 0.4, y - 2);
  g.lineTo(x + bw * 0.3, y + 2);
  g.lineTo(x + r * 0.92, y);
  g.strokePath();
  g.fillStyle(col(JOV.white), 0.9);
  g.fillEllipse(x - r * 0.38, y - r * 0.42, r * 0.45, r * 0.28);
  g.fillStyle(col(JOV.white), 0.6);
  g.fillCircle(x + r * 0.35, y + r * 0.4, r * 0.12);
  // Cap and hook.
  g.fillStyle(col(JOV.bellDark), 1);
  g.fillRect(x - r * 0.32, y - r - 3, r * 0.64, 4);
  g.fillStyle(col(JOV.gold), 1);
  g.fillRect(x - r * 0.28, y - r - 3, r * 0.56, 2.6);
  g.lineStyle(1.2, col(JOV.gold), 1);
  g.beginPath();
  g.arc(x, y - r - 5, 2.2, Math.PI * 0.1, Math.PI * 1.9, true);
  g.strokePath();
}

/** One glass shard: a thin bright sliver with a streak behind it. */
export function drawShard(
  g: Phaser.GameObjects.Graphics, col: JovialityColorFn, x: number, y: number, ang: number, rot: number, hue: number, a: number,
): void {
  const h = col(hue);
  g.lineStyle(2, lighten(h, 0.4), 0.3 * a);
  g.lineBetween(x, y, x - Math.cos(ang) * 22, y - Math.sin(ang) * 22);
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const p = (px: number, py: number): { x: number; y: number } => ({ x: x + px * c - py * s, y: y + px * s + py * c });
  g.fillStyle(h, a);
  g.fillPoints([p(7, 0), p(-1, 3.2), p(-5, -0.6), p(0, -2.6)], true);
  g.fillStyle(col(JOV.white), 0.85 * a);
  g.fillTriangle(p(6, 0).x, p(6, 0).y, p(0, -2).x, p(0, -2).y, p(-1, 0.6).x, p(-1, 0.6).y);
}

/** The burst where an ornament breaks: a ring of glitter. */
export function drawShatter(g: Phaser.GameObjects.Graphics, col: JovialityColorFn, x: number, y: number, k: number, hue: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  g.lineStyle(2.2 * a + 0.5, col(lighten(hue, 0.4)), 0.8 * a);
  g.strokeCircle(x, y, 6 + 26 * k);
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * TAU + i * 0.4;
    const d = 6 + 34 * k * (0.6 + ((i * 37) % 10) / 25);
    g.fillStyle(col(i % 2 ? JOV.white : hue), a);
    g.fillCircle(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 1.6 * a + 0.4);
  }
}

// ── Gifts ───────────────────────────────────────────────────────────────────

/**
 * A wrapped gift: the box in the buff's colour, a white-edged ribbon cross and a bow. `pop` (0…1)
 * swells it as it lands; `lid` lifts the lid as it is opened.
 */
export function drawGift(
  g: Phaser.GameObjects.Graphics, col: JovialityColorFn, x: number, y: number, size: number, color: number,
  ribbon: number, t: number, a: number, lid = 0,
): void {
  const s = size;
  const c = col(color);
  const rb = col(ribbon);
  // Shadow.
  g.fillStyle(0x000000, 0.22 * a);
  g.fillEllipse(x, y + s * 0.55, s * 1.2, s * 0.32);
  // Box.
  g.fillStyle(shade(c, 0.62), a);
  g.fillRect(x - s / 2, y - s * 0.32, s, s * 0.82);
  g.fillStyle(c, a);
  g.fillRect(x - s / 2, y - s * 0.32, s * 0.82, s * 0.82);
  // Ribbon down the front.
  g.fillStyle(rb, a);
  g.fillRect(x - s * 0.09, y - s * 0.32, s * 0.18, s * 0.82);
  g.fillStyle(lighten(rb, 0.35), 0.6 * a);
  g.fillRect(x - s * 0.09, y - s * 0.32, s * 0.06, s * 0.82);
  // Lid (lifts when opened).
  const ly = y - s * 0.32 - lid * s * 0.6;
  const tilt = lid * 0.5;
  g.fillStyle(shade(c, 0.8), a);
  g.fillRect(x - s * 0.58, ly - s * 0.2, s * 1.16, s * 0.22);
  g.fillStyle(lighten(c, 0.2), a);
  g.fillRect(x - s * 0.58, ly - s * 0.2, s * 1.16, s * 0.08);
  g.fillStyle(rb, a);
  g.fillRect(x - s * 0.09, ly - s * 0.2, s * 0.18, s * 0.22);
  // Bow: two loops and two tails, wiggling.
  const wig = Math.sin(t * 5) * 0.12;
  const bx = x;
  const by = ly - s * 0.22;
  g.fillStyle(shade(rb, 0.75), a);
  g.fillEllipse(bx - s * 0.2, by - s * 0.1 - tilt * 3, s * 0.34, s * 0.22);
  g.fillEllipse(bx + s * 0.2, by - s * 0.1 + tilt * 3, s * 0.34, s * 0.22);
  g.fillStyle(rb, a);
  g.fillEllipse(bx - s * 0.2, by - s * 0.13 - tilt * 3, s * 0.26, s * 0.16);
  g.fillEllipse(bx + s * 0.2, by - s * 0.13 + tilt * 3, s * 0.26, s * 0.16);
  g.lineStyle(Math.max(1, s * 0.07), rb, a);
  g.lineBetween(bx, by, bx - s * (0.16 + wig), by + s * 0.2);
  g.lineBetween(bx, by, bx + s * (0.16 - wig), by + s * 0.2);
  g.fillStyle(lighten(rb, 0.3), a);
  g.fillCircle(bx, by - s * 0.06, s * 0.08);
}

/** The path a lured enemy is walking: a line of twinkling gold motes ending at the gift. */
export function drawLure(
  g: Phaser.GameObjects.Graphics, col: JovialityColorFn, fx: number, fy: number, gx: number, gy: number, t: number, a: number,
): void {
  const d = Math.hypot(gx - fx, gy - fy);
  if (d < 4) return;
  const n = Math.max(2, Math.floor(d / 16));
  for (let i = 0; i <= n; i++) {
    const k = ((i + t * 3) % n) / n;
    const px = fx + (gx - fx) * k;
    const py = fy + (gy - fy) * k + Math.sin(k * 12 + t * 6) * 2;
    const tw = 0.5 + 0.5 * Math.sin(t * 9 + i * 1.7);
    g.fillStyle(col(i % 3 === 0 ? JOV.white : JOV.gold), (0.35 + 0.45 * tw) * a);
    g.fillCircle(px, py, 1.4 + tw * 1.1);
  }
}

/** A gift being opened on someone: confetti, and a ring in the buff's colour. */
export function drawUnwrap(g: Phaser.GameObjects.Graphics, col: JovialityColorFn, x: number, y: number, k: number, color: number): void {
  if (k >= 1) return;
  const a = 1 - k;
  g.lineStyle(3 * a + 0.6, col(color), 0.8 * a);
  g.strokeCircle(x, y, 10 + 34 * k);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * TAU + i;
    const d = 8 + 46 * k * (0.5 + ((i * 29) % 10) / 20);
    const px = x + Math.cos(ang) * d;
    const py = y + Math.sin(ang) * d - 12 * k + 18 * k * k;
    g.fillStyle(col([color, JOV.gold, JOV.white, JOV.red, JOV.green][i % 5]), a);
    g.fillRect(px - 1.6, py - 1, 3.2, 2);
  }
}

// ── Pacify (F) ──────────────────────────────────────────────────────────────

/** A candy-cane ring spinning round the elf; it flashes gold when it turns a hit away. */
export function drawPacify(
  g: Phaser.GameObjects.Graphics, col: JovialityColorFn, x: number, y: number, t: number, a: number, flash: number,
): void {
  const r = 34;
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a0 = t * 7 + (i / n) * TAU;
    g.lineStyle(5, col(i % 2 ? JOV.white : JOV.candy), 0.75 * a);
    g.beginPath();
    g.arc(x, y, r, a0, a0 + TAU / n * 0.92, false);
    g.strokePath();
  }
  g.lineStyle(1.2, col(JOV.gold), 0.4 * a);
  g.strokeCircle(x, y, r + 5);
  if (flash > 0) {
    g.fillStyle(col(JOV.gold), 0.25 * flash * a);
    g.fillCircle(x, y, r + 4);
  }
}

// ── Christmas tree (Q) ──────────────────────────────────────────────────────

/** A fir tree: trunk, three tiers of needles, a garland, twinkling lights and a star. `grow` 0…1. */
export function drawTree(
  g: Phaser.GameObjects.Graphics, col: JovialityColorFn, x: number, y: number, t: number, grow: number, a: number,
): void {
  const s = Phaser.Math.Easing.Back.Out(Math.min(1, grow));
  if (s <= 0) return;
  const H = 120 * s;
  const W = 92 * s;
  const base = y + 24 * s;
  // Shadow and skirt.
  g.fillStyle(0x000000, 0.25 * a);
  g.fillEllipse(x, base + 4, W * 1.2, 16 * s);
  g.fillStyle(col(JOV.red), 0.9 * a);
  g.fillEllipse(x, base + 2, W * 0.9, 12 * s);
  g.fillStyle(col(JOV.trim), 0.8 * a);
  g.fillEllipse(x, base, W * 0.7, 7 * s);
  // Trunk.
  g.fillStyle(col(JOV.trunkDark), a);
  g.fillRect(x - 7 * s, base - 16 * s, 14 * s, 16 * s);
  g.fillStyle(col(JOV.trunk), a);
  g.fillRect(x - 7 * s, base - 16 * s, 8 * s, 16 * s);
  // Tiers, bottom up.
  const tiers = [
    { w: 1, top: 0.42, bot: 0.12 },
    { w: 0.78, top: 0.68, bot: 0.36 },
    { w: 0.55, top: 1, bot: 0.6 },
  ];
  const lights: { x: number; y: number }[] = [];
  for (const [ti, tr] of tiers.entries()) {
    const by = base - H * tr.bot;
    const ty = base - H * tr.top;
    const hw = (W / 2) * tr.w;
    g.fillStyle(col(JOV.needleDark), a);
    g.fillTriangle(x - hw - 3 * s, by + 2, x + hw + 3 * s, by + 2, x, ty - 2);
    g.fillStyle(col(JOV.needle), a);
    g.fillTriangle(x - hw, by, x + hw, by, x, ty);
    g.fillStyle(col(JOV.needleLit), 0.8 * a);
    g.fillTriangle(x - hw * 0.85, by - 1, x - hw * 0.1, by - 1, x, ty + 4);
    // Scalloped bottom edge.
    g.fillStyle(col(JOV.needle), a);
    for (let i = -3; i <= 3; i++) g.fillCircle(x + (i / 3.4) * hw, by, 4 * s);
    // Garland across the tier.
    g.lineStyle(2 * s, col(JOV.gold), 0.9 * a);
    g.beginPath();
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const gy = by - (by - ty) * 0.35 + Math.sin(k * Math.PI) * 6 * s;
      const gx = x - hw * 0.8 + hw * 1.6 * k;
      if (i === 0) g.moveTo(gx, gy); else g.lineTo(gx, gy);
      if (i % 3 === 1) lights.push({ x: gx, y: gy + 2 });
    }
    g.strokePath();
    // Baubles on each tier.
    for (let i = 0; i < 3 - ti; i++) {
      const k = (i + 0.5) / (3 - ti);
      const bx = x - hw * 0.65 + hw * 1.3 * k;
      const byy = by - 6 * s;
      g.fillStyle(col(ORNAMENT_HUES[(i + ti * 2) % ORNAMENT_HUES.length]), a);
      g.fillCircle(bx, byy, 3.6 * s);
      g.fillStyle(col(JOV.white), 0.7 * a);
      g.fillCircle(bx - 1.1 * s, byy - 1.1 * s, 1.1 * s);
    }
  }
  // Twinkling lights.
  for (const [i, l] of lights.entries()) {
    const tw = 0.5 + 0.5 * Math.sin(t * 5 + i * 2.1);
    const c = [JOV.red, JOV.gold, 0x6fc8ff, JOV.white][i % 4];
    g.fillStyle(col(c), 0.25 * tw * a);
    g.fillCircle(l.x, l.y, 5 * s);
    g.fillStyle(col(c), (0.55 + 0.45 * tw) * a);
    g.fillCircle(l.x, l.y, 1.8 * s);
  }
  // The star on top.
  const sy = base - H - 4 * s;
  g.fillStyle(col(JOV.gold), 0.25 * a);
  g.fillCircle(x, sy, 14 * s);
  g.fillStyle(col(JOV.gold), a);
  star(g, x, sy, 10 * s, 4.2 * s, Math.sin(t) * 0.1);
  g.fillStyle(col(JOV.white), 0.85 * a);
  g.fillCircle(x - 2 * s, sy - 2 * s, 2 * s);
}

// ── Wishlist (R) ────────────────────────────────────────────────────────────

/**
 * A papyrus scroll, rolled at top and bottom; `unroll` (0…1) is how far it has opened. Returns
 * the inner writing area so the caller can lay the element list on it.
 */
export function drawScroll(
  g: Phaser.GameObjects.Graphics, col: JovialityColorFn, cx: number, cy: number, w: number, h: number, unroll: number,
): { x: number; y: number; w: number; h: number } {
  const k = Phaser.Math.Easing.Cubic.Out(Phaser.Math.Clamp(unroll, 0, 1));
  const hh = Math.max(8, h * k) / 2;
  // The sheet.
  g.fillStyle(0x000000, 0.35);
  g.fillRect(cx - w / 2 + 6, cy - hh + 8, w, hh * 2);
  g.fillStyle(col(JOV.paperDark), 1);
  g.fillRect(cx - w / 2, cy - hh, w, hh * 2);
  g.fillStyle(col(JOV.paper), 1);
  g.fillRect(cx - w / 2 + 6, cy - hh, w - 12, hh * 2);
  // Age stains and fibres.
  g.fillStyle(col(JOV.paperDark), 0.25);
  for (let i = 0; i < 9; i++) {
    const px = cx - w / 2 + 20 + ((i * 97) % (w - 40));
    const py = cy - hh + 12 + ((i * 61) % Math.max(1, hh * 2 - 24));
    if (py < cy + hh - 8) g.fillEllipse(px, py, 18 + (i % 3) * 8, 8 + (i % 2) * 5);
  }
  g.lineStyle(1, col(JOV.paperDark), 0.35);
  for (let yy = cy - hh + 10; yy < cy + hh - 6; yy += 7) g.lineBetween(cx - w / 2 + 8, yy, cx + w / 2 - 8, yy + 1);
  // The rolls.
  for (const ry of [cy - hh, cy + hh]) {
    g.fillStyle(col(JOV.paperDark), 1);
    g.fillRoundedRect(cx - w / 2 - 10, ry - 9, w + 20, 18, 9);
    g.fillStyle(col(JOV.paper), 1);
    g.fillRoundedRect(cx - w / 2 - 10, ry - 9, w + 20, 10, 6);
    g.fillStyle(col(JOV.red), 1);
    g.fillCircle(cx - w / 2 - 12, ry, 6);
    g.fillCircle(cx + w / 2 + 12, ry, 6);
    g.fillStyle(col(JOV.gold), 1);
    g.fillCircle(cx - w / 2 - 12, ry, 2.6);
    g.fillCircle(cx + w / 2 + 12, ry, 2.6);
  }
  return { x: cx - w / 2 + 14, y: cy - hh + 14, w: w - 28, h: hh * 2 - 28 };
}

/** The little scroll the elf holds open while the wishlist is being written. */
export function drawHeldScroll(
  g: Phaser.GameObjects.Graphics, col: JovialityColorFn, x: number, y: number, ang: number, t: number,
): void {
  const fx = x + Math.cos(ang) * 22;
  const fy = y + Math.sin(ang) * 22;
  const px = -Math.sin(ang);
  const py = Math.cos(ang);
  const half = 14;
  g.fillStyle(col(JOV.paper), 0.95);
  g.fillPoints([
    { x: fx + px * half, y: fy + py * half },
    { x: fx + px * half + Math.cos(ang) * 6, y: fy + py * half + Math.sin(ang) * 6 + 10 },
    { x: fx - px * half + Math.cos(ang) * 6, y: fy - py * half + Math.sin(ang) * 6 + 10 },
    { x: fx - px * half, y: fy - py * half },
  ], true);
  g.lineStyle(0.8, col(JOV.ink), 0.6);
  for (let i = 0; i < 3; i++) {
    const k = 0.25 + i * 0.25;
    const wob = Math.sin(t * 6 + i) * 1.5;
    g.lineBetween(fx + px * half * 0.7 + Math.cos(ang) * 2, fy + py * half * 0.7 + 3 + i * 2.4 + wob * 0.2,
      fx - px * half * 0.7 * k + Math.cos(ang) * 2, fy - py * half * 0.7 * k + 3 + i * 2.4);
  }
  g.fillStyle(col(JOV.paperDark), 1);
  g.fillCircle(fx + px * half, fy + py * half, 3);
  g.fillCircle(fx - px * half, fy - py * half, 3);
}

/** Buff pips under a gifted fighter: one small wrapped box per gift, in its colour (at most 14). */
export function drawGiftPips(
  g: Phaser.GameObjects.Graphics, x: number, y: number, colors: number[], a: number,
): void {
  const n = Math.min(14, colors.length);
  if (!n) return;
  const step = 7;
  const x0 = x - ((n - 1) * step) / 2;
  for (let i = 0; i < n; i++) {
    const px = x0 + i * step;
    g.fillStyle(0x000000, 0.35 * a);
    g.fillRect(px - 3, y - 2, 6.5, 6.5);
    g.fillStyle(colors[i], a);
    g.fillRect(px - 3, y - 3, 6, 6);
    g.fillStyle(0xffffff, 0.85 * a);
    g.fillRect(px - 0.6, y - 3, 1.2, 6);
    g.fillRect(px - 3, y - 0.6, 6, 1.2);
  }
}
