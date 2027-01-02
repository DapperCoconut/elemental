import Phaser from 'phaser';
import { Sfx } from '../audio';
import type { Fighter } from '../entities/Fighter';
import { hash } from '../boss/venom/VenomShapes';
import type { Cut } from './CutFx';

/**
 * Everything that flies, lands, sweeps or goes off in the mountain's fights, whoever threw it. Damage is counted in
 * hundredths of the player's full health, so a turn is as dangerous to one element as to the next, and somebody who has
 * just been hurt is let be for a moment.
 */
export type G = Phaser.GameObjects.Graphics;
export const TAU = Math.PI * 2;
export const { cos, sin, hypot, floor, random, abs, max, min, PI } = Math;
export const clamp = Phaser.Math.Clamp;
/** Where the player can stand. The tray lies under it. */
export const ROOM = { l: 46, r: 914, t: 52, b: 552, cx: 480, cy: 302 };
const BODY = 13, MERCY = 0.55;
export interface Pt { x: number; y: number }

export interface Haz { step(dt: number): boolean; low?(g: G): void; high?(g: G): void }
export interface Shot { x: number; y: number; a: number; v: number; r: number; hurt: number; age: number; life: number; dead: boolean; art: (g: G, s: Shot) => void; tick?: (s: Shot, dt: number) => void; end?: (s: Shot) => void; /** Flies through the player. */ keep?: boolean; /** Seconds it hangs harmless before it is off. */ wait: number; spin: number; n: number }

export class Field {
  /** Seconds, by the field's own clock. */
  t = 0;
  shots: Shot[] = []; hazards: Haz[] = [];
  /** Nothing hurts. */
  truce = false;
  /** Everything thrown runs at this speed. */
  pace = 1;
  /** Every wound is multiplied by this. */
  bite = 1;
  /** The colour of a warning on the ground. */
  warn = 0xff2448;
  /** How often the player was hurt, and how much of their health it cost. */
  hits = 0; lost = 0;
  /** Where the picture itself is cut, for whoever owns the camera. */
  cuts: Cut[] = [];
  onHurt: ((n: number) => void) | null = null;
  private tasks: { at: number; run: () => void }[] = []; private sparks: { x: number; y: number; vx: number; vy: number; c: number; r: number; at: number; life: number; kind: number }[] = [];
  private safeUntil = 0; private drag = { x: 0, y: 0 }; private count = 0;

  constructor(readonly scene: Phaser.Scene, private who: () => Fighter) {}
  get p(): Fighter { return this.who(); }

  add(h: Haz): Haz { this.hazards.push(h); return h; }
  after(sec: number, run: () => void): void { this.tasks.push({ at: this.t + sec, run }); }
  every(n: number, gap: number, run: (i: number) => void): void { for (let i = 0; i < n; i++) this.after(i * gap, () => run(i)); }
  clear(): void { for (const s of this.shots) this.burst(s.x, s.y, 3, 90, 0xffffff, 3); this.shots = []; this.hazards = []; this.tasks = []; this.cuts = []; }
  get busy(): boolean { return this.shots.length + this.hazards.length + this.tasks.length > 0; }
  aim(x: number, y: number): number { return Math.atan2(this.p.y - y, this.p.x - x); }
  inside(x: number, y: number, m = 20): Pt { return { x: clamp(x, ROOM.l + m, ROOM.r - m), y: clamp(y, ROOM.t + m, ROOM.b - m) }; }
  sound(name: string, x = 480, o: { rate?: number; volume?: number } = {}): void { Sfx.playAt(name, x, o); }
  shake(ms: number, k: number): void { this.scene.cameras.main.shake(ms, k); }
  /** Draws the player along this fast, for this frame. */
  pull(vx: number, vy: number): void { this.drag.x += vx; this.drag.y += vy; }

  hurt(pct: number): boolean {
    const { p } = this; if (this.truce || this.t < this.safeUntil || !p.active || p.hp <= 0) return false;
    this.safeUntil = this.t + MERCY * max(1, this.pace); const n = max(1, Math.round(p.maxHp * pct * 0.01 * this.bite)), was = p.hp; p.takeDamage(n);
    if (p.hp < was) { this.hits++; this.lost += (was - p.hp) / p.maxHp; this.burst(p.x, p.y, 8, 190, 0xffffff, 4); this.shake(110, 0.005); this.onHurt?.(n); }
    return true;
  }
  spare(sec: number): void { this.safeUntil = max(this.safeUntil, this.t + sec); }
  near(x: number, y: number, r: number): boolean { return hypot(this.p.x - x, this.p.y - y) < r + BODY; }
  /** Whether the player stands within `w / 2` of the line of length `len` from (x, y). */
  onLine(x: number, y: number, a: number, len: number, w: number): boolean { const dx = this.p.x - x, dy = this.p.y - y, u = dx * cos(a) + dy * sin(a), v = dy * cos(a) - dx * sin(a); return u > -BODY && u < len + BODY && abs(v) < w / 2 + BODY * 0.75; }

  // ── What attacks are made of ─────────────────────────────────────────

  shot(o: Partial<Shot> & Pick<Shot, 'x' | 'y' | 'a' | 'art'>): Shot { const s: Shot = { v: 250, r: 9, hurt: 10, age: 0, life: 7, dead: false, wait: 0, spin: 0, n: this.count++, ...o }; this.shots.push(s); return s; }
  /** A ring on the ground that goes off after `warn` seconds and is drawn by `bang` for `sec`. */
  blast(x: number, y: number, r: number, warn: number, pct: number, o: { sec?: number; fall?: (g: G, k: number) => void; bang?: (g: G, k: number) => void; hit?: () => void } = {}): void {
    let age = 0, gone = false; const sec = o.sec ?? 0.35;
    this.add({
      step: (dt) => { age += dt; if (!gone && age >= warn) { gone = true; o.hit?.(); } if (gone && age < warn + 0.12 && this.near(x, y, r - 4)) this.hurt(pct); return age < warn + sec; },
      low: (g) => { if (!gone) this.ring(g, x, y, r, age / warn); }, high: (g) => { if (!gone) o.fall?.(g, age / warn); else o.bang?.(g, (age - warn) / sec); },
    });
  }
  /** A strip on the ground that goes off after `warn` seconds and hurts for `sec`. */
  lane(x: number, y: number, a: number, len: number, w: number, warn: number, sec: number, pct: number, art: (g: G, k: number) => void, hit?: () => void, thin = false): void {
    let age = 0, gone = false;
    this.add({
      step: (dt) => { age += dt; if (age >= warn) { if (!gone) { gone = true; hit?.(); } if (age < warn + sec * 0.7 && this.onLine(x, y, a, len, w)) this.hurt(pct); } return age < warn + sec; },
      low: (g) => { if (!gone) { if (thin) this.thread(g, x, y, a, len, age / warn); else this.strip(g, x, y, a, len, w, age / warn); } }, high: (g) => { if (gone) art(g, (age - warn) / sec); },
    });
  }

  ring(g: G, x: number, y: number, r: number, k: number): void {
    const c = this.warn; g.fillStyle(0x10040c, 0.16); g.fillEllipse(x, y, r * 2, r * 2); g.fillStyle(c, 0.16 + k * 0.16); g.fillCircle(x, y, r * k);
    g.lineStyle(5, 0x1a0610, 0.35); g.strokeCircle(x, y, r); g.lineStyle(2.5, c, 0.95); g.strokeCircle(x, y, r); g.lineStyle(1.5, 0xffffff, 0.5 + 0.4 * k); g.strokeCircle(x, y, r * k);
  }
  strip(g: G, x: number, y: number, a: number, len: number, w: number, k: number): void {
    const q = quad(x, y, a, len, w), i = quad(x, y, a, len, w * k); g.fillStyle(0x10040c, 0.14); g.fillPoints(q, true); g.fillStyle(this.warn, 0.14 + 0.16 * k); g.fillPoints(i, true);
    g.lineStyle(4, 0x1a0610, 0.3); g.strokePoints(q, true); g.lineStyle(2, this.warn, 0.95); g.strokePoints(q, true);
  }
  /** Where a blade is about to go: a hair's line that tightens. */
  thread(g: G, x: number, y: number, a: number, len: number, k: number): void {
    const x1 = x + cos(a) * len, y1 = y + sin(a) * len, w = 9 * (1 - k); g.lineStyle(6, 0x1a0610, 0.28); g.lineBetween(x, y, x1, y1); g.lineStyle(2, this.warn, 0.95); g.lineBetween(x, y, x1, y1);
    g.lineStyle(1.2, 0xffffff, 0.7); for (const s of [-1, 1]) g.lineBetween(x - sin(a) * w * s, y + cos(a) * w * s, x1 - sin(a) * w * s, y1 + cos(a) * w * s);
  }
  burst(x: number, y: number, n: number, v: number, c: number, r = 4, life = 0.45, kind = 0): void { for (let i = 0; i < n && this.sparks.length < 260; i++) { const a = random() * TAU, q = v * (0.35 + random() * 0.65); this.sparks.push({ x, y, vx: cos(a) * q, vy: sin(a) * q, c, r: r * (0.5 + random() * 0.7), at: this.t, life: life * (0.6 + random() * 0.6), kind }); } }

  // ── Every frame ──────────────────────────────────────────────────────

  step(real: number): void {
    const dt = real * this.pace; this.t += dt; this.drag.x = this.drag.y = 0;
    const due = this.tasks.filter((q) => q.at <= this.t); if (due.length) { this.tasks = this.tasks.filter((q) => q.at > this.t); for (const q of due) q.run(); }
    // Some of them leave others behind as they go, so the lists are swapped out first.
    const hz = this.hazards; this.hazards = []; const left = hz.filter((h) => h.step(dt)); this.hazards = [...left, ...this.hazards];
    const sh = this.shots; this.shots = []; const on: Shot[] = [];
    for (const s of sh) {
      s.age += dt; if (s.wait > 0) { s.wait -= dt; s.tick?.(s, dt); on.push(s); continue; }
      s.tick?.(s, dt); s.a += s.spin * dt; s.x += cos(s.a) * s.v * dt; s.y += sin(s.a) * s.v * dt;
      if (!s.dead && this.near(s.x, s.y, s.r * 0.75) && this.hurt(s.hurt) && !s.keep) s.dead = true;
      if (s.age > s.life || s.x < -90 || s.x > 1050 || s.y < -90 || s.y > 700) s.dead = true;
      if (s.dead) s.end?.(s); else on.push(s);
    }
    this.shots = [...on, ...this.shots];
    if (this.drag.x || this.drag.y) { const q = this.inside(this.p.x + this.drag.x * dt, this.p.y + this.drag.y * dt, 6); this.p.setPosition(q.x, q.y); }
    this.sparks = this.sparks.filter((s) => this.t - s.at < s.life); for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 1 - 2.4 * dt; s.vy *= 1 - 2.4 * dt; }
  }
  draw(low: G, high: G): void {
    for (const h of this.hazards) { h.low?.(low); h.high?.(high); }
    for (const s of this.shots) s.art(high, s);
    for (const s of this.sparks) { const k = 1 - (this.t - s.at) / s.life, r = s.r * k; high.fillStyle(s.c, 0.9 * k + 0.1); if (s.kind) { const a = s.at * 50 + this.t * 5; high.fillEllipse(s.x, s.y, r * 2.6 * abs(cos(a)) + 1, r * 1.5); } else high.fillPoints([v(s.x, s.y - r), v(s.x + r, s.y), v(s.x, s.y + r), v(s.x - r, s.y)], true); }
  }
}

export const v = (x: number, y: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x, y);
/** The four corners of a strip of length `len` from (x, y). */
export function quad(x: number, y: number, a: number, len: number, w: number): Phaser.Math.Vector2[] { const c = cos(a), s = sin(a), h = w / 2; return [v(x + s * h, y - c * h), v(x + c * len + s * h, y + s * len - c * h), v(x + c * len - s * h, y + s * len + c * h), v(x - s * h, y + c * h)]; }
export const pick = <T,>(l: readonly T[]): T => l[floor(random() * l.length)];
export function shuffled<T>(l: readonly T[]): T[] { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = floor(random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
export const ease = { out: (k: number): number => 1 - (1 - k) ** 3, in: (k: number): number => k ** 3, io: (k: number): number => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2) };
export { hash };
