import Phaser from 'phaser';
import { ArmHold, ArmPose, AvatarSpec, BaseAvatar, ColorFn, TAU } from './ElementVisuals';
import type { MasterLook } from './mastery/Brush';
import { painMaster } from './mastery/Looks3';

type Gfx = Phaser.GameObjects.Graphics;

/** Pain's palette: a red boxer, hair a shade hotter, black leather, purple bruises, red lightning. */
export const PN = {
  ink: 0x1c0406,
  deep: 0x6e0f16,
  body: 0xc9303a,
  lit: 0xf0686a,
  hairDark: 0x8a0a10,
  hair: 0xff2420,
  hairTip: 0xff8a4a,
  patch: 0x17131a,
  strap: 0x2c2430,
  bruise: 0x5a2a72,
  bruiseLit: 0x8a4a9a,
  cut: 0x4a060c,
  tape: 0xefe2cc,
  tapeShade: 0xb8a890,
  glove: 0xd81f2a,
  gloveDark: 0x7a0c14,
  bolt: 0xff2a2a,
  boltHot: 0xffd0c4,
  dirt: 0x5b4030,
  dirtDark: 0x35241a,
  steel: 0xd5dbe2,
};

const PAIN_AVATAR: AvatarSpec = {
  hands: [
    { r: 9, color: PN.gloveDark, alpha: 1 },
    { r: 7.8, color: PN.glove, alpha: 1 },
    { r: 2.6, color: 0xffb0a8, alpha: 0.8, ox: -2.2, oy: -2.8 },
  ],
  eyeWhite: 0xffffff,
  eyePupil: 0x1a0608,
  squash: { div: 10, x: 0.6, y: 0.32 },
};

/** Deterministic 0..1 noise: both machines get the same crooked punch from the same count. */
export function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** A jagged lightning line from a to b: a red sheath with a hot core (fresh zigzag every call). */
export function redBolt(g: Gfx, col: ColorFn, ax: number, ay: number, bx: number, by: number, width: number, alpha: number, jag = 6): void {
  const segs = 5;
  const dx = bx - ax, dy = by - ay;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len, ny = dx / len;
  const pts: { x: number; y: number }[] = [{ x: ax, y: ay }];
  for (let i = 1; i < segs; i++) {
    const k = i / segs;
    const off = (Math.random() - 0.5) * 2 * jag;
    pts.push({ x: ax + dx * k + nx * off, y: ay + dy * k + ny * off });
  }
  pts.push({ x: bx, y: by });
  for (const [w, c, a] of [[width * 2.4, PN.bolt, 0.3], [width, PN.bolt, 0.95], [width * 0.4, PN.boltHot, 1]] as const) {
    g.lineStyle(w, col(c), a * alpha);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.strokePath();
  }
}

/** `n` short bolts crawling over a body of radius `r`. */
export function crackle(g: Gfx, col: ColorFn, x: number, y: number, r: number, n: number, alpha: number, reach = 12, width = 1.3): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const b = a + (Math.random() - 0.5) * 1.2;
    const r1 = r + Math.random() * reach;
    redBolt(g, col, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r1, y + Math.sin(b) * r1, width, alpha, 4 + width);
  }
}

/** One hair spike: a bent triangle from the scalp out. */
function spike(g: Gfx, c: number, a: number, bx: number, by: number, ang: number, len: number, w: number, bend: number): void {
  const nx = -Math.sin(ang), ny = Math.cos(ang);
  const mx = bx + Math.cos(ang) * len * 0.55 + nx * bend, my = by + Math.sin(ang) * len * 0.55 + ny * bend;
  const tx = bx + Math.cos(ang) * len + nx * bend * 2.2, ty = by + Math.sin(ang) * len + ny * bend * 2.2;
  g.fillStyle(c, a);
  g.fillPoints([
    { x: bx - nx * w, y: by - ny * w }, { x: mx - nx * w * 0.6, y: my - ny * w * 0.6 }, { x: tx, y: ty },
    { x: mx + nx * w * 0.6, y: my + ny * w * 0.6 }, { x: bx + nx * w, y: by + ny * w },
  ] as Phaser.Math.Vector2[], true);
}

/**
 * The Pain rig: a battered red boxer. Wild red spikes of hair, a patch over the missing eye, a
 * black eye round the other, cuts, bruises and a strip of tape, and two boxing gloves. `pain`
 * (0..1) stands the hair up and sets lightning crawling over him. Mastered: the hair burns to
 * white-hot tips, the good eye glows, and he wears a champion's belt.
 */
export class PainAvatar extends BaseAvatar {
  protected readonly masterForm: MasterLook | null = painMaster;
  protected formPower(): number { return this.consumed ? 1 : this.pain * 0.8; }

  protected drawLive(layer: 'glow' | 'body' | 'extras', g: Phaser.GameObjects.Graphics, x: number, y: number, a: number, alpha: number): void {
    void a;
    if (layer === 'extras') this.drawFists(g, x, y, alpha);
  }
  /** 0..1 of the pain bar. */
  pain = 0;
  /** Final Stand: consumed. */
  consumed = false;
  /** The knife is out (Torture). */
  stabbing = false;
  /** 1 on a hit given or taken, decays: the body squashes. */
  jolt = 0;

  constructor(scene: Phaser.Scene, tint: ColorFn, depth = 6) {
    super(scene, tint, depth, PAIN_AVATAR);
  }

  update(delta: number, x: number, y: number, alpha: number): void {
    this.jolt = Math.max(0, this.jolt - delta / 240);
    super.update(delta, x, y, alpha);
  }

  protected applyMastery(on: boolean): void { this.setEyeWhite(on ? 0xffb09a : 0xffffff); }

  protected extraHoldPose(hold: ArmHold, side: number, idle: ArmPose): ArmPose | null {
    // Torture: the gloves drive into his own chest, one after the other.
    if (hold === 'brace') {
      const p = 0.5 + 0.5 * Math.sin(this.t * 26 + (side > 0 ? 0 : Math.PI));
      return { ang: this.facing + side * (0.5 + p * 0.5), dist: 7 + p * 26, scale: idle.scale * 1.1 };
    }
    // Shoulder Check: gloves tucked in tight behind the shoulder.
    if (hold === 'reach') return { ang: this.holdAngle + Math.PI + side * 0.9, dist: 17, scale: idle.scale * 0.95 };
    // Final Stand: arms wide, shaking.
    if (hold === 'ride') return { ang: Math.PI / 2 - side * 1.25, dist: 31 + Math.random() * 3, scale: idle.scale * 1.2 };
    return null;
  }

  protected drawGlow(g: Gfx, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    g.fillStyle(0x000000, 0.28 * alpha);
    g.fillEllipse(x, y + 19, 38, 10);
    const heat = this.consumed ? 1 : this.pain * 0.6;
    if (heat > 0.05) {
      g.fillStyle(col(PN.bolt), 0.1 * heat * alpha);
      g.fillCircle(x, y, 36 + Math.sin(this.t * 11) * 3);
      g.fillStyle(col(PN.bolt), 0.16 * heat * alpha);
      g.fillCircle(x, y, 27 + Math.sin(this.t * 17) * 2);
    }
  }

  protected drawBody(g: Gfx, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    const R = 17;
    const sq = this.jolt * 0.14;
    g.fillStyle(col(PN.deep), alpha);
    g.fillEllipse(x, y + 0.8, (R + 1.2) * 2 * (1 + sq), (R + 1.2) * 2 * (1 - sq));
    g.fillStyle(col(PN.body), alpha);
    g.fillEllipse(x, y, R * 2 * (1 + sq), R * 2 * (1 - sq));
    g.fillStyle(col(PN.lit), 0.45 * alpha);
    g.fillEllipse(x - 5, y - 8, 13, 6);
    // Bruises: purple blots, a lighter bloom in each.
    for (const [bx, by, br] of [[-9, 7, 4.2], [10, 10, 3.2]] as const) {
      g.fillStyle(col(PN.bruise), 0.55 * alpha);
      g.fillEllipse(x + bx, y + by, br * 2.3, br * 1.7);
      g.fillStyle(col(PN.bruiseLit), 0.5 * alpha);
      g.fillEllipse(x + bx - 0.8, y + by - 0.6, br * 1.1, br * 0.8);
    }
    // The black eye, under the good eye itself.
    const e = this.eye(1, x, y);
    g.fillStyle(col(PN.bruise), 0.9 * alpha);
    g.fillEllipse(e.x + 0.6, e.y + 1, 14, 13);
    g.fillStyle(col(PN.bruiseLit), 0.6 * alpha);
    g.fillEllipse(e.x + 1.2, e.y + 4, 9, 4);
    // Cuts, each with a couple of stitches.
    g.lineStyle(1.7, col(PN.cut), 0.95 * alpha);
    g.lineBetween(x + 1, y + 9, x + 8, y + 4.5);
    g.lineBetween(x - 14, y - 1, x - 9, y + 3);
    g.lineStyle(1, col(PN.cut), 0.9 * alpha);
    g.lineBetween(x + 2.6, y + 6, x + 4.4, y + 9);
    g.lineBetween(x + 5.2, y + 4.4, x + 7, y + 7.4);
    // A strip of tape on the jaw.
    g.lineStyle(4, col(PN.tapeShade), alpha);
    g.lineBetween(x - 5, y + 12.6, x + 1.5, y + 14);
    g.lineStyle(3, col(PN.tape), alpha);
    g.lineBetween(x - 5, y + 12.2, x + 1.5, y + 13.6);
    if (this.mastered) {
      // The champion's belt.
      g.lineStyle(4.4, col(PN.patch), alpha);
      g.beginPath(); g.arc(x, y - 6, 22, 0.72, Math.PI - 0.72, false); g.strokePath();
      g.fillStyle(0xffc83a, alpha);
      g.fillEllipse(x, y + 16, 11, 7.5);
      g.fillStyle(col(PN.bolt), alpha);
      g.fillCircle(x, y + 16, 2);
    }
  }

  /** Where the rig puts one eye this frame (the maths of `BaseAvatar.update`). */
  private eye(side: 1 | -1, x: number, y: number): { x: number; y: number } {
    return {
      x: x + side * 7.2 + Math.cos(this.facing) * 2.4,
      y: y - 4 + Math.sin(this.facing) * 2 + Math.sin(this.t * 2.6) * 1.1,
    };
  }

  protected drawExtras(g: Gfx, x: number, y: number, _a: number, alpha: number): void {
    const col = this.tint;
    // Crazy hair: two rows of spikes fanned over the crown, higher with pain.
    const up = 1 + this.pain * 0.35 + (this.consumed ? 0.3 : 0) + (this.mastered ? 0.15 : 0);
    const shake = this.consumed ? 0.09 : 0.03 + this.pain * 0.03;
    for (const [row, n, len, w, c] of [[0, 9, 19, 5, PN.hairDark], [1, 8, 15, 4.2, PN.hair]] as const) {
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1) - 0.5;
        const root = -Math.PI / 2 + k * 2.35;
        const ang = root + k * 0.25 + (hash01(i * 3.7 + row * 11) - 0.5) * 0.5 + Math.sin(this.t * (7 + i) + i * 2) * shake;
        const L = len * (0.75 + hash01(i * 5.3 + row * 7) * 0.65) * up;
        const bx = x + Math.cos(root) * 14.5, by = y - 1 + Math.sin(root) * 14.5;
        const bend = (hash01(i + row * 19) - 0.5) * 6;
        spike(g, col(c), alpha, bx, by, ang, L, w, bend);
        if (row === 1) spike(g, col(this.mastered ? 0xfff0dc : PN.hairTip), 0.9 * alpha, bx + Math.cos(ang) * L * 0.5 + -Math.sin(ang) * bend * 0.9,
          by + Math.sin(ang) * L * 0.5 + Math.cos(ang) * bend * 0.9, ang, L * 0.42, w * 0.38, bend * 0.4);
      }
    }
    // The eyepatch over the missing eye, its strap round the head under the hair.
    const e = this.eye(-1, x, y);
    g.lineStyle(2.4, col(PN.strap), alpha);
    g.lineBetween(x - 16.4, y - 1, e.x, e.y - 1);
    g.lineBetween(e.x, e.y - 2, x + 11, y - 13);
    g.fillStyle(col(PN.patch), alpha);
    g.fillEllipse(e.x, e.y + 0.4, 12.5, 11.5);
    g.fillStyle(0xffffff, 0.16 * alpha);
    g.fillEllipse(e.x - 1.8, e.y - 2, 5, 2.6);
    // An angry brow over the good one.
    const o = this.eye(1, x, y);
    g.lineStyle(2.6, col(PN.hairDark), alpha);
    g.lineBetween(o.x - 5, o.y - 3.6, o.x + 5, o.y - 7);

    this.drawFists(g, x, y, alpha);
  }

  private drawFists(g: Phaser.GameObjects.Graphics, x: number, y: number, alpha: number): void {
    const col = this.tint;
    // White tape cuffs on the gloves.
    for (const i of [0, 1] as const) {
      const h = this.handPos(i);
      const a = Math.atan2(h.y - y, h.x - x);
      const cx = h.x - Math.cos(a) * 7, cy = h.y - Math.sin(a) * 7;
      const nx = -Math.sin(a) * 5.4, ny = Math.cos(a) * 5.4;
      g.lineStyle(3.4, col(PN.tapeShade), alpha);
      g.lineBetween(cx - nx, cy - ny, cx + nx, cy + ny);
      g.lineStyle(2, col(PN.tape), alpha);
      g.lineBetween(cx - nx, cy - ny, cx + nx, cy + ny);
    }
    if (this.stabbing) {
      // A short blade held in the right glove, point toward his own chest.
      const h = this.handPos(1);
      const a = Math.atan2(y + 4 - h.y, x - h.x);
      const tx = h.x + Math.cos(a) * 17, ty = h.y + Math.sin(a) * 17;
      const nx = -Math.sin(a) * 2.6, ny = Math.cos(a) * 2.6;
      g.fillStyle(col(PN.steel), alpha);
      g.fillTriangle(h.x + Math.cos(a) * 5 + nx, h.y + Math.sin(a) * 5 + ny, h.x + Math.cos(a) * 5 - nx, h.y + Math.sin(a) * 5 - ny, tx, ty);
    }
    // Lightning crawling over him: more with more pain.
    const n = (this.consumed ? 4 : 0) + (Math.random() < this.pain * 0.9 ? 1 : 0) + (Math.random() < this.pain - 0.5 ? 1 : 0);
    if (n) crackle(g, col, x, y, 17, n, 0.9 * alpha, this.consumed ? 20 : 11);
  }

  protected emitTrail(x: number, y: number): void {
    if (Math.random() > 0.2) return;
    const s = this.scene;
    const d = s.add.circle(x, y, 2, this.tint(PN.bolt), 0.9).setDepth(3.2);
    s.tweens.add({ targets: d, y: y - 8, alpha: 0, duration: 300, onComplete: () => d.destroy() });
  }
}

/** Crackling glow and speed streaks laid over a fist in flight (the glove itself is its texture). */
export function drawFistAura(g: Gfx, col: ColorFn, x: number, y: number, ang: number, k: number, alpha = 1): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  g.fillStyle(col(PN.bolt), 0.22 * alpha);
  g.fillCircle(x, y, 13 * k);
  for (const o of [-6, 0, 6]) {
    const px = x - s * o * k, py = y + c * o * k;
    const L = (o === 0 ? 30 : 20) * k;
    g.lineStyle(2 * k, col(PN.bolt), 0.45 * alpha);
    g.lineBetween(px - c * 8 * k, py - s * 8 * k, px - c * L, py - s * L);
  }
  crackle(g, col, x, y, 8 * k, k > 1.3 ? 3 : 1, alpha, 9 * k);
}

/** The Pain Amplifier wave: a crescent of red lightning `half` px to either side of its aim. */
export function drawWave(g: Gfx, col: ColorFn, x: number, y: number, ang: number, half: number, alpha: number): void {
  const at = (k: number, back: number): { x: number; y: number } => {
    const px = -Math.sin(ang) * half * k, py = Math.cos(ang) * half * k;
    const b = back + k * k * 22;
    return { x: x + px - Math.cos(ang) * b, y: y + py - Math.sin(ang) * b };
  };
  const front: Phaser.Math.Vector2[] = [], rear: Phaser.Math.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const k = i / 6 - 1;
    front.push(at(k, 0) as Phaser.Math.Vector2);
    rear.push(at(k * 0.94, 20 * (1 - k * k)) as Phaser.Math.Vector2);
  }
  g.fillStyle(col(PN.bolt), 0.4 * alpha);
  g.fillPoints([...front, ...rear.reverse()], true);
  for (let i = 0; i < 6; i++) {
    const a = at(i / 3 - 1, 0), b = at((i + 1) / 3 - 1, 0);
    redBolt(g, col, a.x, a.y, b.x, b.y, 2.4, alpha, 6);
  }
}

/** A body stuck in the ground to the chest: a dirt mound and cracks over its lower half. */
export function drawBuried(under: Gfx, over: Gfx, x: number, y: number, seed: number, alpha: number): void {
  under.lineStyle(2.2, PN.dirtDark, 0.8 * alpha);
  for (let i = 0; i < 8; i++) {
    const a = i * (TAU / 8) + hash01(seed + i) * 0.5;
    const r = 34 + hash01(seed + i * 3) * 22;
    const mx = x + Math.cos(a + 0.18) * r * 0.55, my = y + 14 + Math.sin(a + 0.18) * r * 0.32;
    under.lineBetween(x + Math.cos(a) * 14, y + 14 + Math.sin(a) * 8, mx, my);
    under.lineBetween(mx, my, x + Math.cos(a) * r, y + 14 + Math.sin(a) * r * 0.55);
  }
  over.fillStyle(PN.dirtDark, alpha);
  over.fillEllipse(x, y + 17, 58, 26);
  over.fillStyle(PN.dirt, alpha);
  over.fillEllipse(x, y + 15, 52, 21);
  for (let i = 0; i < 9; i++) {
    const a = i * (TAU / 9) + seed;
    const s = 4 + hash01(seed + i * 7) * 5;
    const px = x + Math.cos(a) * 25, py = y + 15 + Math.sin(a) * 9;
    over.fillStyle(PN.dirtDark, alpha);
    over.fillTriangle(px - s, py + s * 0.6, px + s, py + s * 0.7, px + (hash01(i + seed) - 0.5) * s, py - s);
    over.fillStyle(PN.dirt, alpha);
    over.fillTriangle(px - s * 0.7, py + s * 0.4, px + s * 0.5, py + s * 0.5, px, py - s * 0.7);
  }
}

/** The pain bar under a fighter: black trough, crackling red fill, a notch at every 50. */
export function drawPainBar(g: Gfx, col: ColorFn, x: number, y: number, pain: number, max: number): void {
  const w = 52, h = 5;
  const bx = x - w / 2;
  g.fillStyle(PN.ink, 0.9);
  g.fillRect(bx - 1, y - 1, w + 2, h + 2);
  const f = Phaser.Math.Clamp(pain / max, 0, 1) * w;
  if (f > 0) {
    g.fillStyle(col(PN.deep), 1);
    g.fillRect(bx, y, f, h);
    g.fillStyle(col(PN.bolt), 1);
    g.fillRect(bx, y + 0.8, f, h - 2);
    g.lineStyle(1, col(PN.boltHot), 0.95);
    g.beginPath();
    g.moveTo(bx, y + h / 2);
    for (let sx = 4; sx < f; sx += 4) g.lineTo(bx + sx, y + h / 2 + (Math.random() - 0.5) * h);
    g.lineTo(bx + f, y + h / 2);
    g.strokePath();
  }
  g.fillStyle(PN.ink, 0.9);
  for (let p = 50; p < max; p += 50) g.fillRect(bx + (p / max) * w - 0.5, y, 1, h);
}
