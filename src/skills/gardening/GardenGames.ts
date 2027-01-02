import type Phaser from 'phaser';
import { Sfx } from '../../audio';
import type { Pt } from '../../isles/IslesTypes';
import { drawBees } from '../../hub/GardenArt';
import { drawBellows } from '../../isles/trades/TradeArt';
import { dim, lit } from '../../isles/art/IsleArt';
import { drawGrub } from './BedArt';
import type { Flights } from './Flights';

/**
 * The little games of a garden. Each is played with one button (E, SPACE or a click) and none of them can cost anything: the worst that happens is that
 * the grub, the giant or the coals are still there. `step` returns true when it is over.
 */

export interface GameKit {
  scene: Phaser.Scene;
  /** On the screen, and in the world over everything. */
  hud: Phaser.GameObjects.Graphics; over: Phaser.GameObjects.Graphics;
  fx: Flights;
  now(): number;
  tell(text: string, dx?: number, y?: number): void;
  shake(n: number): void;
}
export interface Press { act: boolean; hold: boolean; cancel: boolean }
export interface GardenGame { kind: 'squash' | 'walk' | 'stoke' | 'hive' | 'bloom'; beds?: string[]; step(dt: number, p: Press): boolean }
const TAU = Math.PI * 2;
/** Seconds the world holds still after a blow lands. */
const STOP = 0.07;

// ── Squash ─────────────────────────────────────────────────────────────

/** It looks out, which is the warning, and then it comes up to chew. Hit it while it is up. */
export class Squash implements GardenGame {
  readonly kind = 'squash';
  readonly beds: string[];
  hits = 0; left = 14; phase: 'down' | 'peek' | 'up' | 'flat' = 'down'; t = 0;
  private wait = 0.5; private at: Pt; private stop = 0; private swing = 9; private missed = false; private whacks: number;
  readonly need: number;
  constructor(private k: GameKit, key: string, private bed: Pt, private o: { fat: number; fatOne: boolean; full: boolean; slow: boolean; tier: number; done: (won: boolean) => void }) {
    this.beds = [key]; this.need = 2 + (o.fatOne ? 1 : 0) + (o.full ? 1 : 0); this.at = this.spot(); this.whacks = 0;
  }
  private spot(): Pt { const a = Math.random() * TAU; return { x: this.bed.x + Math.cos(a) * 30, y: this.bed.y + 6 + Math.sin(a) * 11 }; }
  private go(p: Squash['phase']): void { this.phase = p; this.t = 0; }
  /** How long it stays up: shorter as it learns what is coming. */
  get open(): number { return (this.o.slow ? 0.95 : 0.74) - this.hits * 0.07 - this.o.tier * 0.02; }
  step(dt: number, p: Press): boolean {
    const { k, o } = this;
    if (this.stop > 0) { this.stop -= dt; this.draw(0); return false; }
    this.t += dt; this.left -= dt; this.swing += dt;
    if (p.cancel || this.left <= 0) { o.done(false); return true; }
    if (p.act && this.phase !== 'flat' && this.swing > 0.2) {
      this.swing = 0; this.whacks++;
      if (this.phase === 'up') {
        this.hits++; this.stop = STOP; k.shake(0.004 + this.hits * 0.001); Sfx.play('stone-slam');
        k.fx.burst({ x: this.at.x, y: this.at.y - 8 }, 0xd8f07a, 14 + this.hits * 5, 150 + this.hits * 30);
        this.go('flat');
        if (this.hits >= this.need) { Sfx.play('bubble'); k.fx.burst({ x: this.at.x, y: this.at.y - 10 }, 0xfff07a, 34, 260, 150); this.draw(0); o.done(true); return true; }
      } else { Sfx.play('whoosh'); k.fx.burst(this.at, 0x6a4a30, 6, 70, 50); this.missed = true; if (this.phase === 'peek') { this.at = this.spot(); this.wait = 0.35; this.go('down'); } }
    }
    if (this.phase === 'down' && this.t > this.wait) { this.go('peek'); Sfx.play('ui-tab'); }
    else if (this.phase === 'peek' && this.t > (o.slow ? 0.5 : 0.4)) this.go('up');
    else if ((this.phase === 'up' && this.t > this.open) || (this.phase === 'flat' && this.t > 0.34)) { this.at = this.spot(); this.wait = 0.25 + Math.random() * 0.5; this.go('down'); }
    this.draw(dt);
    return false;
  }
  private draw(_dt: number): void {
    const { k, at } = this, g = k.over, t = k.now(), r = 11 + this.o.fat * 4; g.clear();
    // The soil moves before it does.
    const shiver = this.phase === 'down' ? Math.max(0, 1 - (this.wait - this.t) * 3) : 1;
    for (let i = 0; i < 7; i++) { const a = i * 0.9; g.fillStyle(i % 2 ? 0x6a4a30 : 0x4a3020, 1); g.fillEllipse(at.x + Math.cos(a) * r * 1.25 + Math.sin(t * 40 + i) * shiver, at.y + Math.sin(a) * r * 0.42 + 2, 11, 7); }
    if (this.phase === 'peek') { drawGrub(g, at.x, at.y + 2, r, this.o.fat, t, { up: 0.34 + Math.sin(this.t * 20) * 0.04 }); g.fillStyle(0xffffff, 0.9); g.fillRect(at.x - 2, at.y - r * 2.6, 4, 9); g.fillRect(at.x - 2, at.y - r * 2.6 + 12, 4, 4); } else if (this.phase === 'up') { const q = Math.min(1, this.t / 0.1); drawGrub(g, at.x, at.y, r, this.o.fat, t, { up: 0.4 + q * 0.6 + Math.sin(q * 3.14) * 0.25, squash: -Math.sin(q * 3.14) * 0.25 }); } else if (this.phase === 'flat') drawGrub(g, at.x, at.y, r, this.o.fat, t, { squash: Math.max(0.15, 1 - this.t * 2), hurt: true });
    // The mallet hangs over the bed and comes down on whatever is there.
    const s = Math.min(1, this.swing / 0.07), back = Math.max(0, Math.min(1, (this.swing - 0.12) / 0.2)), up = this.swing > 5 ? 1 : 1 - s + back * s, mx = at.x + 16 + up * 22, my = at.y - 12 - up * 46, an = -0.25 - up * 0.75;
    g.save(); g.translateCanvas(mx, my); g.rotateCanvas(an + 0.25); g.lineStyle(8, 0x3a2414, 1); g.lineBetween(0, 0, 52, -8); g.lineStyle(5, 0xa8743c, 1); g.lineBetween(0, 0, 52, -8); g.fillStyle(0x3a2414, 1); g.fillRoundedRect(-17, -17, 34, 28, 6); g.fillStyle(0xd8a05a, 1); g.fillRoundedRect(-14.5, -14.5, 29, 23, 5); g.fillStyle(0xf0c888, 1); g.fillRoundedRect(-14.5, -14.5, 29, 6, 4); g.fillStyle(0x8a5c34, 1); g.fillRect(-10, -14, 3, 22); g.fillRect(7, -14, 3, 22); g.restore();
    pips(k, this.need, this.hits, this.left / 14); k.tell(this.missed && this.hits === 0 ? 'Wait until it is right out' : 'E, SPACE or click when it comes up');
  }
}
/** The row of pips and the time left, at the top of the screen, clear of the toasts. */
function pips(k: GameKit, n: number, got: number, time: number, col = 0xd8f07a): void {
  const h = k.hud, W = k.scene.scale.width, w = Math.max(230, n * 30 + 40), x = W / 2 - w / 2, y = 58; h.clear();
  h.fillStyle(0x120c0a, 0.78); h.fillRoundedRect(x, y, w, 46, 14); h.lineStyle(2, col, 0.7); h.strokeRoundedRect(x, y, w, 46, 14);
  for (let i = 0; i < n; i++) { const px = W / 2 + (i - (n - 1) / 2) * 30; h.fillStyle(0x3a3430, 1); h.fillCircle(px, y + 18, 9); if (i < got) { h.fillStyle(col, 1); h.fillCircle(px, y + 18, 9); h.fillStyle(0xffffff, 0.8); h.fillCircle(px - 3, y + 15, 2.6); } }
  h.fillStyle(0x3a3430, 1); h.fillRoundedRect(x + 16, y + 34, w - 32, 5, 2); h.fillStyle(time < 0.3 ? 0xff6a4a : 0xffe08a, 1); if (time > 0.02) h.fillRoundedRect(x + 16, y + 34, (w - 32) * time, 5, 2);
}

// ── A giant that will not stand still ──────────────────────────────────

const HOPS = 5, PEGS = 3;
/** It crouches, jumps, and comes down. Drive a peg as it lands. */
export class WalkingGiant implements GardenGame {
  readonly kind = 'walk';
  hop = 0; pegs = 0; phase: 'sit' | 'crouch' | 'air' | 'land' = 'sit'; t = 0;
  x: number; private from = 0; private to = 0; private pressed = false; private stop = 0; private marks: Pt[] = []; private first = true;
  constructor(private k: GameKit, readonly beds: string[], private at: Pt, private paint: (g: Phaser.GameObjects.Graphics, x: number, y: number, sx: number, sy: number) => void, private done: (held: boolean) => void) { this.x = at.x; this.from = this.to = at.x; }
  get crouch(): number { return Math.max(0.3, 0.62 - this.hop * 0.07); }
  get air(): number { return Math.max(0.5, 0.78 - this.hop * 0.06); }
  /** How far off the landing a press may be. */
  static readonly GRACE = 0.17;
  step(dt: number, p: Press): boolean {
    const { k } = this;
    if (this.stop > 0) { this.stop -= dt; return false; }
    if (p.cancel) { this.done(false); return true; }
    this.t += dt;
    const hit = (): void => { this.pressed = true; this.pegs++; this.stop = STOP; k.shake(0.007); Sfx.play('stone-slam'); this.marks.push({ x: this.at.x + [0, -104, 104, 0][this.pegs], y: this.at.y + (this.pegs === 3 ? 34 : 14) }); k.fx.burst({ x: this.to, y: this.at.y + 6 }, 0xffd88a, 22, 220, 110); };
    if (p.act && !this.pressed) {
      if (this.phase === 'air' && this.air - this.t < WalkingGiant.GRACE) { this.phase = 'land'; this.t = 0; this.x = this.to; hit(); } else if (this.phase === 'land' && this.t < WalkingGiant.GRACE) hit();
      else if (this.phase === 'air') { this.pressed = true; Sfx.play('whoosh'); }
    }
    if (this.phase === 'sit' && this.t > (this.first ? 0.7 : 0.3)) { this.first = false; this.phase = 'crouch'; this.t = 0; this.pressed = false; this.from = this.x; const d = this.x > this.at.x ? -1 : 1; this.to = this.at.x + d * (18 + Math.random() * 44); Sfx.play('vine-grow'); } else if (this.phase === 'crouch' && this.t > this.crouch) { this.phase = 'air'; this.t = 0; Sfx.play('whoosh'); k.fx.burst({ x: this.x, y: this.at.y + 6 }, 0x6a4a30, 10, 130, 60); } else if (this.phase === 'air' && this.t >= this.air) { this.phase = 'land'; this.t = 0; this.x = this.to; k.shake(0.004); Sfx.play('quake'); k.fx.burst({ x: this.x, y: this.at.y + 6 }, 0x6a4a30, 14, 190, 50); } else if (this.phase === 'land' && this.t > 0.34) {
      this.hop++; this.phase = 'sit'; this.t = 0;
      if (this.pegs >= PEGS || this.hop >= HOPS || PEGS - this.pegs > HOPS - this.hop) { this.done(this.pegs >= PEGS); return true; }
    }
    this.draw();
    return false;
  }
  private draw(): void {
    const { k, at } = this, g = k.over, q = this.phase === 'air' ? Math.min(1, this.t / this.air) : 0, h = Math.sin(q * Math.PI) * 92, x = this.phase === 'air' ? this.from + (this.to - this.from) * q : this.x; g.clear();
    let sx = 1, sy = 1; if (this.phase === 'crouch') { const e = Math.min(1, this.t / this.crouch); sx = 1 + e * 0.16; sy = 1 - e * 0.2; } else if (this.phase === 'air') { sx = 0.93; sy = 1.08; } else if (this.phase === 'land') { const e = Math.max(0, 1 - this.t * 4); sx = 1 + e * 0.22; sy = 1 - e * 0.24; }
    // Where it will land, with a ring that shuts as it comes down.
    if (this.phase === 'air') { g.fillStyle(0x000000, 0.2 + q * 0.2); g.fillEllipse(this.to, at.y + 6, 70 + q * 60, 20 + q * 18); const rr = 1 + (1 - q) * 1.5; g.lineStyle(4, q > 1 - WalkingGiant.GRACE / this.air ? 0x8aff9a : 0xffffff, 0.9); g.strokeEllipse(this.to, at.y + 6, 120 * rr, 38 * rr); g.lineStyle(3, 0xffd88a, 0.9); g.strokeEllipse(this.to, at.y + 6, 120, 38); }
    this.paint(g, x, at.y - h, sx, sy);
    for (const m of this.marks) { g.lineStyle(2.5, 0xe8dcc0, 1); g.lineBetween(m.x, m.y - 16, x + (m.x > x ? 14 : -14), at.y - 30 - h); g.fillStyle(0x3a2414, 1); g.fillRect(m.x - 5, m.y - 20, 10, 24); g.fillStyle(0xc89458, 1); g.fillRect(m.x - 3.4, m.y - 19, 6, 21); }
    pips(k, PEGS, this.pegs, 1 - this.hop / HOPS, 0xffd88a); k.tell('Press as it lands to peg it down');
  }
}

// ── The World Bloom ────────────────────────────────────────────────────

/** Six petals. A ring closes on each: pull as it meets the flower. */
export class PullBloom implements GardenGame {
  readonly kind = 'bloom';
  t = 0; private stop = 0; private shrug = 0;
  constructor(private k: GameKit, private at: Pt, public left: number, private petal: (i: number) => void, private done: (all: boolean) => void) {}
  get beat(): number { return 1.15 - (6 - this.left) * 0.09; }
  static readonly GRACE = 0.16;
  step(dt: number, p: Press): boolean {
    const { k } = this, hx = this.at.x, hy = this.at.y - 128;
    if (this.stop > 0) { this.stop -= dt; return false; }
    if (p.cancel) { this.done(false); return true; }
    this.t += dt; this.shrug = Math.max(0, this.shrug - dt * 2);
    if (p.act && this.t > 0.25) {
      if (Math.abs(this.t - this.beat) < PullBloom.GRACE) { const i = 6 - this.left; this.left--; this.t = -0.35; this.stop = STOP * 1.3; k.shake(0.006 + i * 0.001); Sfx.play('jackpot'); k.fx.burst({ x: hx, y: hy }, [0xff6a9a, 0xffb04a, 0xfff07a, 0x7af0a0, 0x6ac8ff, 0xc08aff][5 - i] ?? 0xffffff, 40, 330, 120); this.petal(i); if (this.left <= 0) { Sfx.play('victory'); this.done(true); return true; } } else { this.t = -0.45; this.shrug = 1; Sfx.play('whoosh'); k.shake(0.002); }
    }
    if (this.t > this.beat + PullBloom.GRACE + 0.05) this.t = -0.2;
    const g = k.over, q = Math.max(0, this.t) / this.beat; g.clear();
    if (this.t > 0) { const r = 54 + Math.max(0, 1 - q) * 150; g.lineStyle(7, 0x1a1210, 0.5); g.strokeCircle(hx, hy, r); g.lineStyle(4.5, Math.abs(this.t - this.beat) < PullBloom.GRACE ? 0x8aff9a : 0xffffff, 1); g.strokeCircle(hx, hy, r); }
    g.lineStyle(3, 0xffe08a, 0.9); g.strokeCircle(hx, hy, 54 + Math.sin(this.shrug * 30) * 6);
    pips(k, 6, 6 - this.left, 1, 0xff9ac0); k.tell('Pull when the ring meets the flower');
    return false;
  }
}

// ── The bellows ────────────────────────────────────────────────────────

/** Five pumps: hold to draw, and let go on the green. */
export class Stoke implements GardenGame {
  readonly kind = 'stoke';
  left = 5; good = 0; fill = 0; mark = 0.72; band = 0.1; private holding = false; private flash = 0; private hit = false;
  constructor(private k: GameKit, private done: (good: number, begun: boolean) => void) {}
  step(dt: number, p: Press): boolean {
    const drop = (hit: boolean): void => { this.hit = hit; this.flash = 1; this.holding = false; this.left--; if (hit) { this.good++; Sfx.play('flame-burst'); this.k.shake(0.002); } else Sfx.play('smoke'); this.mark = 0.42 + Math.random() * 0.46; this.band = 0.1 - (5 - this.left) * 0.008; };
    this.flash = Math.max(0, this.flash - dt * 2.2);
    if (p.hold && this.left > 0 && (this.holding || this.fill <= 0.02)) { this.holding = true; this.fill += (0.62 + (5 - this.left) * 0.13) * dt; if (this.fill >= 1) { this.fill = 1; drop(false); } } else { if (this.holding) drop(Math.abs(this.fill - this.mark) <= this.band); this.fill = Math.max(0, this.fill - dt * 3.4); }
    if ((this.left <= 0 && this.flash <= 0) || p.cancel) { this.done(this.good, this.left < 5); return true; }
    const h = this.k.hud, W = this.k.scene.scale.width, H = this.k.scene.scale.height, x = W / 2 - 190, y = H - 150, w = 380; h.clear();
    h.fillStyle(0x000000, 0.6); h.fillRoundedRect(x - 26, y - 128, w + 52, 220, 16); h.lineStyle(2, 0xff9a4a, 0.8); h.strokeRoundedRect(x - 26, y - 128, w + 52, 220, 16);
    h.save(); h.translateCanvas(W / 2, y - 20); h.scaleCanvas(1.5, 1.5); drawBellows(h, 0, 0, this.fill, this.hit ? this.flash : 0, this.k.now()); h.restore();
    h.fillStyle(0x1a100c, 1); h.fillRoundedRect(x, y + 20, w, 24, 8); h.fillStyle(0x6aff9a, 0.75); h.fillRect(x + (this.mark - this.band) * w, y + 20, this.band * 2 * w, 24); h.fillStyle(0xffffff, 0.8); h.fillRect(x + this.mark * w - 1, y + 20, 2, 24);
    h.fillStyle(this.fill > this.mark + this.band ? 0xff4a3a : 0xffb04a, 0.8); h.fillRoundedRect(x, y + 26, Math.max(4, this.fill * w), 12, 5); h.fillStyle(0xffffff, 1); h.fillRect(x + this.fill * w - 2, y + 15, 4, 34);
    if (this.flash > 0) { h.lineStyle(4, this.hit ? 0x6aff9a : 0xff5a4a, this.flash); h.strokeRoundedRect(x - 4, y + 16, w + 8, 32, 10); }
    for (let i = 0; i < 5; i++) { h.fillStyle(i < this.left ? 0x5a4a40 : 0xffb04a, 1); h.fillCircle(x + 14 + i * 20, y + 66, 6); }
    this.k.tell('Hold to draw. Let go on the green.', 60, y + 66);
    return false;
  }
}

// ── A hive ─────────────────────────────────────────────────────────────

/** How long the warning is, and how long they hum. */
const WARN = 0.55, HUM = 1;
export class CutComb implements GardenGame {
  readonly kind = 'hive';
  got = 0; cut = 0; anger = 0; hum = 0; next = 1.6; t = 0;
  constructor(private k: GameKit, private at: Pt, readonly ready: number, private done: (got: number, angry: boolean) => void) {}
  step(dt: number, p: Press): boolean {
    this.t += dt;
    if (this.t > this.next + WARN + HUM) this.next = this.t + 0.9 + Math.random() * 1.7;
    const warned = this.t > this.next, loud = this.t > this.next + WARN;
    if (loud && !this.hum) Sfx.play('ui-toast');
    this.hum = loud ? 1 : 0;
    if (p.hold) { this.cut += dt / 1.15; this.anger += dt * (loud ? 0.95 : 0.1); } else this.anger = Math.max(0, this.anger - dt * (loud ? 0 : 0.055));
    if (this.cut >= 1) { this.cut = 0; this.got++; Sfx.play('reward-big'); this.k.fx.burst({ x: this.at.x, y: this.at.y - 26 }, 0xffc43a, 20, 160); }
    if (this.anger >= 1) { this.done(this.got, true); return true; }
    if (p.cancel || this.got >= this.ready) { this.done(this.got, false); return true; }
    const h = this.k.hud, W = this.k.scene.scale.width, H = this.k.scene.scale.height, x = W / 2 - 170, y = H - 96, w = 340, t = this.k.now(); h.clear();
    h.fillStyle(0x000000, 0.6); h.fillRoundedRect(x - 60, y - 46, w + 120, 122, 14); h.lineStyle(loud ? 5 : 2, loud ? 0xff4a3a : warned ? 0xffc43a : 0x8a6a3a, 1); h.strokeRoundedRect(x - 60 + (loud ? Math.sin(t * 60) * 2 : 0), y - 46, w + 120, 122, 14);
    h.fillStyle(0x2a1a0a, 1); h.fillRoundedRect(x, y - 12, w, 16, 6); h.fillStyle(0xffc43a, 1); if (this.cut > 0.02) h.fillRoundedRect(x, y - 12, w * this.cut, 16, 6);
    h.fillStyle(0x2a1210, 1); h.fillRoundedRect(x, y + 14, w, 12, 5); h.fillStyle(this.anger > 0.7 ? 0xff3a2a : 0xff8a4a, 1); if (this.anger > 0.02) h.fillRoundedRect(x, y + 14, w * this.anger, 12, 5);
    for (let i = 0; i < this.ready; i++) { h.fillStyle(i < this.got ? 0xffc43a : 0x4a3a24, 1); h.fillCircle(x + 10 + i * 24, y + 48, 8); } drawBees(h, x - 32, y + 4, t * (loud ? 2.4 : 1)); drawBees(h, x + w + 32, y + 4, t * (loud ? 2.4 : 1) + 2);
    const o = this.k.over; o.clear();
    for (let i = 0; i < (loud ? 16 : warned ? 9 : 4); i++) { const a = t * (loud ? 9 : 4) + i * 2.4, r = 30 + (i % 4) * 12, c = loud ? 0xff7a3a : 0xffc93a, px = this.at.x + Math.cos(a) * r, py = this.at.y - 40 + Math.sin(a * 1.3) * r * 0.6; o.fillStyle(dim(c, 0.8), 1); o.fillCircle(px, py, 3.4); o.fillStyle(lit(c, 0.1), 1); o.fillCircle(px, py, 2.4); }
    this.k.tell(loud ? 'STOP! They are humming' : warned ? 'Easy…' : 'Hold to cut   [Esc] take what you have', 0, y - 30);
    return false;
  }
}
