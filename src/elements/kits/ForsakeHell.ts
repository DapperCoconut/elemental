import Phaser from 'phaser';
import { TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from './ElementVisuals';

/**
 * Forsake's Q, below the arena: one ring of Dante's hell, as a little pit fight. The victim's soul
 * runs round a 600×380 pit fighting off sinners until it climbs out; each circle adds its own
 * punishment. `HellRun` is pure simulation + drawing — `ForsakeKit` decides who is down here, turns
 * the damage it reports into real damage on the real body, and puts the picture on screen
 * (full-screen for a local victim, a small window for everyone else).
 */

export const PIT_W = 600;
export const PIT_H = 380;
export const HELL_MS = 8000;

export interface Circle {
  name: string;
  /** The punishment, as the victim reads it. */
  rule: string;
  floor: number;
  rim: number;
  glow: number;
}

/** The nine circles, shallowest first (index 0 = Circle I). */
export const CIRCLES: Circle[] = [
  { name: 'Limbo', rule: 'A grey fog: you can barely see what is coming.', floor: 0x3a3438, rim: 0x1c181c, glow: 0x8a7f86 },
  { name: 'Lust', rule: 'A storm wind that never stops blows you round the pit.', floor: 0x4a2030, rim: 0x220c16, glow: 0xff5a8a },
  { name: 'Gluttony', rule: 'Filthy rain and muck: you wade at half speed.', floor: 0x3a3a22, rim: 0x1a1a0c, glow: 0x9a9a4a },
  { name: 'Greed', rule: 'Great boulders roll across the pit, forever.', floor: 0x4a3a1a, rim: 0x221a08, glow: 0xe0b040 },
  { name: 'Wrath', rule: 'The Styx: the wrathful are faster and hit harder.', floor: 0x2a2a3a, rim: 0x10101a, glow: 0xff3a2a },
  { name: 'Heresy', rule: 'Burning tombs burst open under your feet.', floor: 0x3a1a10, rim: 0x1a0804, glow: 0xff7a1a },
  { name: 'Violence', rule: 'A river of boiling blood, and arrows from the banks.', floor: 0x3a1010, rim: 0x1a0404, glow: 0xff2a2a },
  { name: 'Fraud', rule: 'Nothing is as it seems: your steps go the wrong way.', floor: 0x2a1a2a, rim: 0x120812, glow: 0xb04aff },
  { name: 'Treachery', rule: 'Cocytus: frozen ice. You slide, and the cold locks you still.', floor: 0x9ab4c8, rim: 0x3a4a5a, glow: 0xdff4ff },
];

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

export interface HellInput {
  /** Movement, -1..1 each (WASD). */
  ax: number;
  ay: number;
  /** A strike this frame, toward `ang`. */
  strike: boolean;
  ang: number;
}

interface Sinner { x: number; y: number; hp: number; hitCd: number; seed: number; flash: number; dying: number }
interface Boulder { x: number; y: number; vx: number; r: number; spin: number; hit: boolean }
interface Tomb { x: number; y: number; at: number; burst: boolean; burstAt: number }
interface Arrow { x: number; y: number; vx: number; vy: number }

const SOUL_R = 12;
const SOUL_SPEED = 210;
const SINNER_R = 11;
const STRIKE_R = 74;
const STRIKE_ARC = 0.95;
const STRIKE_CD = 0.3;
const CONTACT_DMG = 3;
const CONTACT_CD = 0.6;
const RIVER_TOP = PIT_H * 0.42;
const RIVER_BOT = PIT_H * 0.58;

export class HellRun {
  readonly circle: number;
  readonly def: Circle;
  t = 0;
  readonly dur: number;
  soul = { x: PIT_W / 2, y: PIT_H / 2, vx: 0, vy: 0, flash: 0, strikeAt: -9, strikeAng: 0, frozenUntil: -1, lastAng: 0 };
  sinners: Sinner[] = [];
  boulders: Boulder[] = [];
  tombs: Tomb[] = [];
  arrows: Arrow[] = [];
  private spawnIn = 0.5;
  private hazardIn = 1;
  private arrowIn = 1.2;
  private riverTick = 0;
  private freezeIn = 3;
  private windAng = Math.random() * TAU;
  /** Sinners struck down — a little score for the victim. */
  kills = 0;

  /** `circle` is 1..9. */
  constructor(circle: number, dur = HELL_MS / 1000) {
    this.circle = Phaser.Math.Clamp(Math.round(circle), 1, 9);
    this.def = CIRCLES[this.circle - 1];
    this.dur = dur;
  }

  get done(): boolean { return this.t >= this.dur; }
  get left(): number { return Math.max(0, this.dur - this.t); }
  frozen(): boolean { return this.circle === 9 && this.t < this.soul.frozenUntil; }

  /** One step. `input` null = the soul fights on its own (a bot). Returns the damage the soul took. */
  update(dt: number, input: HellInput | null): number {
    this.t += dt;
    const s = this.soul;
    let dmg = 0;
    const c = this.circle;
    s.flash = Math.max(0, s.flash - dt * 3);

    // ── The soul moves ──
    const inp = input ?? this.botInput();
    let ax = inp.ax, ay = inp.ay;
    if (c === 8 && input) { ax = -ax; ay = -ay; }
    const len = Math.hypot(ax, ay);
    if (len > 1) { ax /= len; ay /= len; }
    let speed = SOUL_SPEED * (c === 3 ? 0.55 : 1);
    if (c === 7 && s.y > RIVER_TOP && s.y < RIVER_BOT) speed *= 0.75;
    if (c === 9 && this.t >= s.frozenUntil) {
      this.freezeIn -= dt;
      if (this.freezeIn <= 0) { this.freezeIn = 3; s.frozenUntil = this.t + 0.7; }
    }
    const frozen = this.frozen();
    if (frozen) { ax = 0; ay = 0; }
    if (c === 9) {
      // Ice: speed builds and bleeds off slowly.
      const k = Math.min(1, dt * 2.2);
      s.vx += (ax * speed - s.vx) * k;
      s.vy += (ay * speed - s.vy) * k;
      if (frozen) { s.vx *= 0.9; s.vy *= 0.9; }
    } else {
      s.vx = ax * speed;
      s.vy = ay * speed;
    }
    let mvx = s.vx, mvy = s.vy;
    if (c === 2) {
      // Lust: a wind that turns and gusts.
      this.windAng += dt * 0.7;
      const gust = 140 + Math.sin(this.t * 2.3) * 90;
      mvx += Math.cos(this.windAng) * gust;
      mvy += Math.sin(this.windAng) * gust;
    }
    s.x = Phaser.Math.Clamp(s.x + mvx * dt, SOUL_R + 8, PIT_W - SOUL_R - 8);
    s.y = Phaser.Math.Clamp(s.y + mvy * dt, SOUL_R + 8, PIT_H - SOUL_R - 8);
    if (Math.hypot(mvx, mvy) > 10) s.lastAng = Math.atan2(mvy, mvx);

    // ── The soul strikes ──
    if (inp.strike && !frozen && this.t - s.strikeAt >= STRIKE_CD) {
      s.strikeAt = this.t;
      s.strikeAng = inp.ang;
      for (const sn of this.sinners) {
        if (sn.dying > 0) continue;
        const d = Math.hypot(sn.x - s.x, sn.y - s.y);
        if (d > STRIKE_R + SINNER_R) continue;
        const da = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(sn.y - s.y, sn.x - s.x) - inp.ang));
        if (da > STRIKE_ARC && d > SINNER_R + SOUL_R + 4) continue;
        sn.hp -= 1;
        sn.flash = 1;
        const k = 60 / Math.max(1, d);
        sn.x += (sn.x - s.x) * k;
        sn.y += (sn.y - s.y) * k;
        if (sn.hp <= 0) { sn.dying = 0.35; this.kills++; }
      }
    }

    // ── Sinners ──
    this.spawnIn -= dt;
    const cap = 4 + c;
    const alive = this.sinners.filter((sn) => sn.dying <= 0).length;
    if (this.spawnIn <= 0 && alive < cap) {
      this.spawnIn = Math.max(0.45, 1.1 - 0.06 * c);
      this.spawnSinner();
    }
    const wrath = c === 5;
    const sSpeed = (62 + 6 * c) * (wrath ? 1.6 : 1) * (c === 3 ? 0.7 : 1);
    for (const sn of this.sinners) {
      if (sn.dying > 0) { sn.dying -= dt; continue; }
      sn.flash = Math.max(0, sn.flash - dt * 4);
      sn.hitCd -= dt;
      const dx = s.x - sn.x, dy = s.y - sn.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      if (d > SOUL_R + SINNER_R - 2) {
        const wob = Math.sin(this.t * 3 + sn.seed) * 0.5;
        const a = Math.atan2(dy, dx) + wob;
        sn.x += Math.cos(a) * sSpeed * dt;
        sn.y += Math.sin(a) * sSpeed * dt;
      } else if (sn.hitCd <= 0) {
        sn.hitCd = CONTACT_CD;
        dmg += CONTACT_DMG * (wrath ? 1.4 : 1);
        s.flash = 1;
      }
    }
    // Sinners shoulder each other apart.
    for (let i = 0; i < this.sinners.length; i++) {
      for (let j = i + 1; j < this.sinners.length; j++) {
        const a = this.sinners[i], b = this.sinners[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < SINNER_R * 2) {
          const push = (SINNER_R * 2 - d) / 2;
          a.x -= (dx / d) * push; a.y -= (dy / d) * push;
          b.x += (dx / d) * push; b.y += (dy / d) * push;
        }
      }
    }
    this.sinners = this.sinners.filter((sn) => sn.hp > 0 || sn.dying > 0);

    // ── The circle's punishment ──
    if (c === 4) dmg += this.tickBoulders(dt);
    if (c === 6) dmg += this.tickTombs(dt);
    if (c === 7) dmg += this.tickViolence(dt);
    return dmg;
  }

  private spawnSinner(): void {
    // Out of the pit walls, away from the soul.
    let x = 0, y = 0;
    for (let tries = 0; tries < 6; tries++) {
      const side = Math.floor(Math.random() * 4);
      x = side === 0 ? 14 : side === 1 ? PIT_W - 14 : 20 + Math.random() * (PIT_W - 40);
      y = side === 2 ? 14 : side === 3 ? PIT_H - 14 : 20 + Math.random() * (PIT_H - 40);
      if (Math.hypot(x - this.soul.x, y - this.soul.y) > 160) break;
    }
    this.sinners.push({ x, y, hp: this.circle >= 7 ? 3 : 2, hitCd: 0.4, seed: Math.random() * 10, flash: 0, dying: 0 });
  }

  private tickBoulders(dt: number): number {
    let dmg = 0;
    this.hazardIn -= dt;
    if (this.hazardIn <= 0) {
      this.hazardIn = 1.4;
      const left = Math.random() < 0.5;
      this.boulders.push({ x: left ? -24 : PIT_W + 24, y: 30 + Math.random() * (PIT_H - 60), vx: (left ? 1 : -1) * 210, r: 22, spin: 0, hit: false });
    }
    const s = this.soul;
    for (const b of this.boulders) {
      b.x += b.vx * dt;
      b.spin += (b.vx / b.r) * dt;
      if (!b.hit && Math.hypot(b.x - s.x, b.y - s.y) < b.r + SOUL_R) {
        b.hit = true;
        dmg += 6;
        s.flash = 1;
        s.y = Phaser.Math.Clamp(s.y + (s.y < b.y ? -40 : 40), SOUL_R + 8, PIT_H - SOUL_R - 8);
      }
      // Boulders roll sinners flat too.
      for (const sn of this.sinners) {
        if (sn.dying <= 0 && Math.hypot(b.x - sn.x, b.y - sn.y) < b.r + SINNER_R) { sn.hp = 0; sn.dying = 0.35; }
      }
    }
    this.boulders = this.boulders.filter((b) => b.x > -60 && b.x < PIT_W + 60);
    return dmg;
  }

  private tickTombs(dt: number): number {
    let dmg = 0;
    this.hazardIn -= dt;
    const s = this.soul;
    if (this.hazardIn <= 0) {
      this.hazardIn = 0.75;
      const a = Math.random() * TAU, d = Math.random() * 140;
      this.tombs.push({
        x: Phaser.Math.Clamp(s.x + Math.cos(a) * d, 40, PIT_W - 40),
        y: Phaser.Math.Clamp(s.y + Math.sin(a) * d, 40, PIT_H - 40),
        at: this.t, burst: false, burstAt: 0,
      });
    }
    for (const tb of this.tombs) {
      if (!tb.burst && this.t - tb.at >= 0.8) {
        tb.burst = true;
        tb.burstAt = this.t;
        if (Math.hypot(tb.x - s.x, tb.y - s.y) < 38 + SOUL_R * 0.5) { dmg += 7; s.flash = 1; }
      }
    }
    this.tombs = this.tombs.filter((tb) => !tb.burst || this.t - tb.burstAt < 0.5);
    return dmg;
  }

  private tickViolence(dt: number): number {
    let dmg = 0;
    const s = this.soul;
    if (s.y > RIVER_TOP && s.y < RIVER_BOT) {
      this.riverTick -= dt;
      if (this.riverTick <= 0) { this.riverTick = 0.25; dmg += 2.5; s.flash = 1; }
    } else {
      this.riverTick = 0;
    }
    this.arrowIn -= dt;
    if (this.arrowIn <= 0) {
      this.arrowIn = 1.1;
      const left = Math.random() < 0.5;
      const x = left ? 8 : PIT_W - 8, y = 20 + Math.random() * (PIT_H - 40);
      const a = Math.atan2(s.y - y, s.x - x);
      this.arrows.push({ x, y, vx: Math.cos(a) * 360, vy: Math.sin(a) * 360 });
    }
    for (const ar of this.arrows) {
      ar.x += ar.vx * dt;
      ar.y += ar.vy * dt;
      if (Math.hypot(ar.x - s.x, ar.y - s.y) < SOUL_R + 3) { dmg += 4; s.flash = 1; ar.x = -999; }
    }
    this.arrows = this.arrows.filter((ar) => ar.x > -20 && ar.x < PIT_W + 20 && ar.y > -20 && ar.y < PIT_H + 20);
    return dmg;
  }

  /** The bot's soul: keep clear of the crowd and the hazards, swing at whatever gets close. */
  private botInput(): HellInput {
    const s = this.soul;
    let fx = (PIT_W / 2 - s.x) * 0.004, fy = (PIT_H / 2 - s.y) * 0.004;
    let near: Sinner | null = null;
    let nd = Infinity;
    for (const sn of this.sinners) {
      if (sn.dying > 0) continue;
      const dx = s.x - sn.x, dy = s.y - sn.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      if (d < nd) { nd = d; near = sn; }
      const w = 60 / (d * d) * 60;
      fx += (dx / d) * w; fy += (dy / d) * w;
    }
    for (const b of this.boulders) {
      if (Math.abs(b.y - s.y) < 50 && Math.sign(s.x - b.x) === Math.sign(b.vx)) fy += s.y < b.y ? -1.5 : 1.5;
    }
    for (const tb of this.tombs) {
      if (tb.burst) continue;
      const dx = s.x - tb.x, dy = s.y - tb.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      if (d < 60) { fx += (dx / d) * 1.4; fy += (dy / d) * 1.4; }
    }
    if (this.circle === 7 && s.y > RIVER_TOP - 10 && s.y < RIVER_BOT + 10) fy += s.y < PIT_H / 2 ? -1.5 : 1.5;
    const strike = !!near && nd < STRIKE_R;
    const ang = near ? Math.atan2(near.y - s.y, near.x - s.x) : 0;
    return { ax: Phaser.Math.Clamp(fx, -1, 1), ay: Phaser.Math.Clamp(fy, -1, 1), strike, ang };
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  /**
   * Paint the pit with its top-left at (ox, oy), scaled by k. `soulColor` is the victim's element
   * colour, `alpha` fades the whole thing in and out.
   */
  draw(g: Phaser.GameObjects.Graphics, ox: number, oy: number, k: number, soulColor: number, alpha = 1): void {
    const X = (x: number): number => ox + x * k;
    const Y = (y: number): number => oy + y * k;
    const c = this.circle;
    const d = this.def;
    const t = this.t;
    const s = this.soul;
    const vis = (x: number, y: number): number => {
      if (c !== 1) return 1;
      const dd = Math.hypot(x - s.x, y - s.y);
      return Phaser.Math.Clamp(1 - (dd - 80) / 70, 0, 1);
    };

    // The pit: a floor, rock walls, fire light round the rim.
    g.fillStyle(d.rim, alpha);
    g.fillRect(X(-14), Y(-14), (PIT_W + 28) * k, (PIT_H + 28) * k);
    g.fillStyle(d.floor, alpha);
    g.fillRect(X(0), Y(0), PIT_W * k, PIT_H * k);
    // Floor grit (fixed pattern).
    for (let i = 0; i < 70; i++) {
      const px = (i * 173) % PIT_W, py = (i * 97 + (i % 7) * 31) % PIT_H;
      g.fillStyle(i % 3 ? d.rim : d.glow, (i % 3 ? 0.35 : 0.12) * alpha);
      g.fillCircle(X(px), Y(py), (1.5 + (i % 4)) * k);
    }
    if (c === 7) {
      // Phlegethon: a river of boiling blood across the middle.
      g.fillStyle(0x7a0a0a, 0.95 * alpha);
      g.fillRect(X(0), Y(RIVER_TOP), PIT_W * k, (RIVER_BOT - RIVER_TOP) * k);
      for (let i = 0; i < 18; i++) {
        const bx = ((i * 71 + t * 40) % PIT_W);
        const by = RIVER_TOP + 8 + ((i * 37) % (RIVER_BOT - RIVER_TOP - 16));
        const pop = (Math.sin(t * 5 + i) + 1) / 2;
        g.fillStyle(0xff3a2a, 0.6 * pop * alpha);
        g.fillCircle(X(bx), Y(by), (2 + pop * 4) * k);
      }
      g.lineStyle(2 * k, 0xff5a3a, 0.6 * alpha);
      g.lineBetween(X(0), Y(RIVER_TOP), X(PIT_W), Y(RIVER_TOP));
      g.lineBetween(X(0), Y(RIVER_BOT), X(PIT_W), Y(RIVER_BOT));
    }
    if (c === 9) {
      // Cocytus: cracked ice with faces frozen under it.
      g.lineStyle(1.2 * k, 0xffffff, 0.5 * alpha);
      for (let i = 0; i < 14; i++) {
        const x0 = (i * 131) % PIT_W, y0 = (i * 83) % PIT_H;
        g.lineBetween(X(x0), Y(y0), X(x0 + 30 + (i % 3) * 12), Y(y0 + 18 - (i % 4) * 10));
      }
      for (let i = 0; i < 6; i++) {
        const fx = 60 + ((i * 211) % (PIT_W - 120)), fy = 50 + ((i * 127) % (PIT_H - 100));
        g.fillStyle(0x6a8aa0, 0.35 * alpha);
        g.fillCircle(X(fx), Y(fy), 10 * k);
      }
    }
    if (c === 3) {
      // Muck puddles.
      for (let i = 0; i < 8; i++) {
        g.fillStyle(0x2a2a14, 0.6 * alpha);
        g.fillEllipse(X((i * 157) % PIT_W), Y((i * 89 + 40) % PIT_H), 70 * k, 26 * k);
      }
    }
    // Rim flames.
    for (let i = 0; i < 24; i++) {
      const fx = (i + 0.5) * (PIT_W / 24);
      const h = (8 + Math.sin(t * 9 + i * 1.7) * 4) * k;
      g.fillStyle(d.glow, 0.5 * alpha);
      g.fillTriangle(X(fx) - 5 * k, Y(0), X(fx) + 5 * k, Y(0), X(fx), Y(0) + h);
      g.fillTriangle(X(fx) - 5 * k, Y(PIT_H), X(fx) + 5 * k, Y(PIT_H), X(fx), Y(PIT_H) - h);
    }
    g.lineStyle(3 * k, d.glow, 0.7 * alpha);
    g.strokeRect(X(0), Y(0), PIT_W * k, PIT_H * k);

    // Tombs (Heresy): an iron lid glowing, then a burst of fire.
    for (const tb of this.tombs) {
      const v = vis(tb.x, tb.y) * alpha;
      if (!tb.burst) {
        const p = (t - tb.at) / 0.8;
        g.fillStyle(0x2a1a14, v);
        g.fillRect(X(tb.x - 16), Y(tb.y - 10), 32 * k, 20 * k);
        g.lineStyle(2 * k, 0xff7a1a, (0.3 + p * 0.7) * v);
        g.strokeRect(X(tb.x - 16), Y(tb.y - 10), 32 * k, 20 * k);
        g.lineStyle(1.2 * k, 0xff7a1a, 0.5 * v);
        g.strokeCircle(X(tb.x), Y(tb.y), 38 * k);
      } else {
        const p = (t - tb.burstAt) / 0.5;
        g.fillStyle(0xff7a1a, 0.6 * (1 - p) * v);
        g.fillCircle(X(tb.x), Y(tb.y), 38 * (0.6 + p * 0.5) * k);
        g.fillStyle(0xffe08a, 0.8 * (1 - p) * v);
        g.fillTriangle(X(tb.x - 12), Y(tb.y), X(tb.x + 12), Y(tb.y), X(tb.x), Y(tb.y - 50 * (1 - p * 0.5)));
      }
    }

    // Boulders (Greed): a great rolling stone.
    for (const b of this.boulders) {
      const v = vis(b.x, b.y) * alpha;
      g.fillStyle(0x000000, 0.3 * v);
      g.fillEllipse(X(b.x), Y(b.y + b.r * 0.8), b.r * 2 * k, b.r * 0.6 * k);
      g.fillStyle(0x5a4a3a, v);
      g.fillCircle(X(b.x), Y(b.y), b.r * k);
      g.fillStyle(0x7a6a52, v);
      g.fillCircle(X(b.x - 4), Y(b.y - 5), b.r * 0.7 * k);
      g.lineStyle(2 * k, 0x2a2018, v);
      g.lineBetween(X(b.x), Y(b.y), X(b.x + Math.cos(b.spin) * b.r * 0.9), Y(b.y + Math.sin(b.spin) * b.r * 0.9));
      g.fillStyle(0xe0b040, 0.8 * v);
      g.fillCircle(X(b.x + Math.cos(b.spin + 2) * b.r * 0.5), Y(b.y + Math.sin(b.spin + 2) * b.r * 0.5), 3 * k);
    }

    // Sinners: grey ash souls with worried eyes (red-faced in Wrath).
    for (const sn of this.sinners) {
      const v = vis(sn.x, sn.y) * alpha * (sn.dying > 0 ? sn.dying / 0.35 : 1);
      if (v <= 0.02) continue;
      const base = c === 5 ? 0x8a3a30 : 0x6a5e5a;
      const bob = Math.sin(t * 8 + sn.seed) * 1.5;
      const ang = Math.atan2(s.y - sn.y, s.x - sn.x);
      g.fillStyle(0x000000, 0.3 * v);
      g.fillEllipse(X(sn.x), Y(sn.y + SINNER_R), SINNER_R * 1.8 * k, SINNER_R * 0.5 * k);
      // Ball hands, reaching.
      for (const side of [-1, 1]) {
        const ha = ang + side * 0.8;
        drawCritterBall(g, X(sn.x + Math.cos(ha) * 13), Y(sn.y + Math.sin(ha) * 13 + bob), 4 * k, base, v);
      }
      drawCritterOrb(g, X(sn.x), Y(sn.y + bob), SINNER_R * k, sn.flash > 0 ? 0xffffff : base, v);
      drawCritterEyes(g, X(sn.x), Y(sn.y + bob), SINNER_R * k, ang, v, c === 5 ? { glow: 0xff3a2a, brow: 1 } : { brow: -1, browColor: 0x2a2220 });
      drawCritterGlint(g, X(sn.x), Y(sn.y + bob), SINNER_R * k, v);
    }

    // Arrows (Violence).
    for (const ar of this.arrows) {
      const a = Math.atan2(ar.vy, ar.vx);
      g.lineStyle(2 * k, 0xd8c8a0, alpha);
      g.lineBetween(X(ar.x - Math.cos(a) * 14), Y(ar.y - Math.sin(a) * 14), X(ar.x), Y(ar.y));
      g.fillStyle(0xcccccc, alpha);
      g.fillTriangle(X(ar.x + Math.cos(a) * 5), Y(ar.y + Math.sin(a) * 5),
        X(ar.x + Math.cos(a + 2.5) * 4), Y(ar.y + Math.sin(a + 2.5) * 4),
        X(ar.x + Math.cos(a - 2.5) * 4), Y(ar.y + Math.sin(a - 2.5) * 4));
    }

    // The soul: a pale ghost of the victim in its own colour.
    const sa = 0.85 * alpha;
    const bob = Math.sin(t * 5) * 2;
    g.fillStyle(soulColor, 0.25 * alpha);
    g.fillCircle(X(s.x), Y(s.y + bob), (SOUL_R + 7) * k);
    // A wispy tail.
    g.fillStyle(soulColor, 0.4 * alpha);
    g.fillTriangle(X(s.x - 8), Y(s.y + bob + 4), X(s.x + 8), Y(s.y + bob + 4), X(s.x - Math.cos(s.lastAng) * 24), Y(s.y + bob - Math.sin(s.lastAng) * 24 + 6));
    drawCritterOrb(g, X(s.x), Y(s.y + bob), SOUL_R * k, s.flash > 0.5 ? 0xffffff : soulColor, sa);
    drawCritterEyes(g, X(s.x), Y(s.y + bob), SOUL_R * k, s.strikeAng, sa, { brow: 1 });
    drawCritterGlint(g, X(s.x), Y(s.y + bob), SOUL_R * k, sa);
    if (this.frozen()) {
      g.fillStyle(0xdff4ff, 0.55 * alpha);
      g.fillRect(X(s.x - 16), Y(s.y - 18), 32 * k, 34 * k);
      g.lineStyle(1.5 * k, 0xffffff, 0.9 * alpha);
      g.strokeRect(X(s.x - 16), Y(s.y - 18), 32 * k, 34 * k);
    }
    // The swing: a pale arc.
    const sp = (t - s.strikeAt) / 0.18;
    if (sp >= 0 && sp < 1) {
      g.lineStyle(5 * k, 0xffffff, 0.8 * (1 - sp) * alpha);
      g.beginPath();
      g.arc(X(s.x), Y(s.y), STRIKE_R * 0.8 * k, s.strikeAng - STRIKE_ARC, s.strikeAng + STRIKE_ARC, false);
      g.strokePath();
    }

    // Weather over everything.
    if (c === 2) {
      g.lineStyle(1.5 * k, 0xffc0d8, 0.4 * alpha);
      for (let i = 0; i < 16; i++) {
        const wx = (i * 97 + t * 300 * Math.cos(this.windAng)) % PIT_W;
        const wy = (i * 61 + t * 300 * Math.sin(this.windAng)) % PIT_H;
        const x0 = (wx + PIT_W) % PIT_W, y0 = (wy + PIT_H) % PIT_H;
        g.lineBetween(X(x0), Y(y0), X(x0 + Math.cos(this.windAng) * 26), Y(y0 + Math.sin(this.windAng) * 26));
      }
    }
    if (c === 3) {
      g.lineStyle(1.2 * k, 0x8a8a6a, 0.5 * alpha);
      for (let i = 0; i < 30; i++) {
        const rx = (i * 53) % PIT_W, ry = ((i * 79) + t * 420) % PIT_H;
        g.lineBetween(X(rx), Y(ry), X(rx - 3), Y(ry + 10));
      }
    }
    if (c === 1) {
      // A grey murk round the edge of sight.
      g.lineStyle(10 * k, 0x8a7f86, 0.12 * alpha);
      g.strokeCircle(X(s.x), Y(s.y), 120 * k);
    }
  }
}
