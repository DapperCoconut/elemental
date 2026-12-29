import Phaser from 'phaser';
import { Sfx } from '../../audio';
import type { Fighter } from '../../entities/Fighter';
import { mixRgb } from '../../elements/kits/ElementVisuals';
import type { SecretApi } from '../secret/SecretBoss';
import { hash } from '../venom/VenomShapes';

/**
 * Everything loose in the arena, the Virus's and (after the swap) yours: a list of `Haz`, each with its own clock, step and
 * drawing. The helpers under it are the shapes most attacks are made of. Whatever hurts is announced in one colour, `WARN`,
 * and drawn torn into three by `torn`, so a corrupted thing never looks like the real element's.
 */

export type G = Phaser.GameObjects.Graphics;
export const TAU = Math.PI * 2, WARN = 0xff2a6a, CYAN = 0x3affe8, PINK = 0xff3ab0, GREEN = 0x62ff9a;
export const FLOOR = { l: 44, r: 916, t: 44, b: 556 };
const PR = 14;
export const { cos, sin, hypot, floor, random } = Math;
export const clamp = Phaser.Math.Clamp, mix = mixRgb;

/** `step` says whether it lives on. `draw` is on the floor, `air` over everybody. A `frozen` world steps nothing hostile. */
export interface Haz { step(dt: number, f: VirusField): boolean; draw?(g: G, f: VirusField): void; air?(g: G, f: VirusField): void; mine?: boolean; born?: number }
export interface Shot { x: number; y: number; a: number; v: number; r: number; dmg: number; life: number; age: number; turn: number; mine: boolean; dead: boolean; art: (g: G, x: number, y: number, a: number, t: number, c: Tone) => void; tick?: (s: Shot, dt: number) => void; end?: (s: Shot) => void; pierce?: boolean; key?: string }
/** Runs a colour through the tear: the two ghosts are one flat colour, the picture itself its own. */
export type Tone = (c: number) => number;
const own: Tone = (c) => c, ghosts: readonly [number, number][] = [[-1, CYAN], [1, PINK]];

export class VirusField {
  now = 0; hazards: Haz[] = []; shots: Shot[] = [];
  /** Nothing of the Virus's hurts while this is up: the entrance, the swap, the end. */
  truce = true;
  /** The world's own things stand still until then. */
  frozenUntil = 0;
  bx = 480; by = 210;
  private tasks: { at: number; fn: () => void; mine: boolean }[] = []; private sparks: { x: number; y: number; r: number; c: number; born: number }[] = [];
  private shotN = 0; private slowTo = 1; private slowUntil = 0; private hurtAt = new Map<string, number>(); private drag = { x: 0, y: 0 };

  constructor(readonly api: SecretApi) {}
  get p(): Fighter { return this.api.player; }
  get boss(): Fighter { return this.api.npc; }
  get frozen(): boolean { return this.now < this.frozenUntil; }
  get t(): number { return this.now / 1000; }

  add(h: Haz): Haz { h.born = this.now; this.hazards.push(h); return h; }
  after(ms: number, fn: () => void, mine = false): void { this.tasks.push({ at: this.now + ms, fn, mine }); }
  aim(x = this.bx, y = this.by): number { return Math.atan2(this.p.y - y, this.p.x - x); }
  sound(name: string, x = 480, o: { rate?: number; volume?: number } = {}): void { Sfx.playAt(name, x, o); }
  shake(ms: number, k: number): void { this.api.scene.cameras.main.shake(ms, k); }
  spark(x: number, y: number, r: number, c: number): void { this.sparks.push({ x, y, r, c, born: this.now }); }
  slow(k: number, ms: number): void { this.slowTo = this.now < this.slowUntil ? Math.min(this.slowTo, k) : k; this.slowUntil = this.now + ms; }
  get speed(): number { return this.now < this.slowUntil ? this.slowTo : 1; }
  /** Draws the player this fast, in px a second, for this frame. */
  pull(vx: number, vy: number): void { this.drag.x += vx; this.drag.y += vy; }
  inside(x: number, y: number, m = 24): { x: number; y: number } { return { x: clamp(x, FLOOR.l + m, FLOOR.r - m), y: clamp(y, FLOOR.t + m, FLOOR.b - m) }; }
  clear(mine = true): void { this.hazards = this.hazards.filter((h) => h.mine && !mine); this.shots = this.shots.filter((s) => s.mine && !mine); this.tasks = this.tasks.filter((t) => t.mine && !mine); this.frozenUntil = 0; this.slowUntil = 0; }

  near(x: number, y: number, r: number): boolean { return hypot(this.p.x - x, this.p.y - y) < r + PR; }
  nearBoss(x: number, y: number, r: number): boolean { return hypot(this.bx - x, this.by - y) < r + 34; }
  /** `key` keeps one thing from hurting twice within `gap` ms. */
  /** A burst that lands together counts once: nobody loses a third of their health in one frame. */
  private nextShot = 0;
  hurt(n: number, key = '', gap = 450): void {
    const { p } = this; if (n <= 0 || this.truce || !p.active || p.hp <= 0 || this.api.gameEnded()) return;
    if (key) { if (this.now < (this.hurtAt.get(key) ?? 0)) return; this.hurtAt.set(key, this.now + gap); }
    p.takeDamage(n); this.spark(p.x, p.y, 26, WARN);
  }
  clearKey(...keys: string[]): void { for (const k of keys) this.hurtAt.delete(k); }
  /** Yours, on the Virus. */
  harm(n: number, key = '', gap = 450): boolean {
    const { boss } = this; if (boss.isInvincible || boss.hp <= 0 || this.api.gameEnded()) return false;
    if (key) { if (this.now < (this.hurtAt.get(key) ?? 0)) return false; this.hurtAt.set(key, this.now + gap); }
    boss.takeDamage(n); this.spark(this.bx, this.by, 30, GREEN); return true;
  }

  // ── Shapes ───────────────────────────────────────────────────────────

  /** Something that flies. It hurts whoever is not its owner. */
  shot(o: Partial<Shot> & Pick<Shot, 'x' | 'y' | 'a' | 'art'>): Shot { const s: Shot = { v: 260, r: 10, dmg: 14, life: 6, age: 0, turn: 0, mine: false, dead: false, key: `shot${this.shotN++}`, ...o }; this.shots.push(s); return s; }
  /** A round mark that goes off after `warn` ms. `then` draws the bang for `ms`. */
  blast(x: number, y: number, r: number, warn: number, dmg: number, o: { ms?: number; mine?: boolean; hold?: (g: G, k: number) => void; bang?: (g: G, k: number) => void; hit?: () => void } = {}): void {
    let age = 0, done = false; const ms = o.ms ?? 320, mine = !!o.mine;
    this.add({
      mine,
      step: (dt) => { age += dt * 1000; if (!done && age >= warn) { done = true; o.hit?.(); if (mine) { if (this.nearBoss(x, y, r)) this.harm(dmg); } else if (this.near(x, y, r)) this.hurt(dmg); } return age < warn + ms; },
      draw: (g) => { if (age < warn) this.mark(g, x, y, r, age / warn, mine); }, air: (g) => { if (age < warn) o.hold?.(g, age / warn); else o.bang?.(g, (age - warn) / ms); },
    });
  }
  /** A strip that goes off, along `a` from (x, y). */
  lane(x: number, y: number, a: number, len: number, w: number, warn: number, ms: number, dmg: number, art: (g: G, k: number, c: Tone, dx: number) => void, at?: () => void): void {
    let age = 0, on = false; const key = `lane${this.now}${x}${y}${a}`;
    this.add({
      step: (dt) => { age += dt * 1000; if (age >= warn) { if (!on) { on = true; at?.(); } const { p } = this, u = (p.x - x) * cos(a) + (p.y - y) * sin(a), v = -(p.x - x) * sin(a) + (p.y - y) * cos(a); if (u > 0 && u < len && Math.abs(v) < w / 2 + PR * 0.7) this.hurt(dmg, key, 9e9); } return age < warn + ms; },
      draw: (g) => { if (age < warn) this.strip(g, x, y, a, len, w, age / warn); }, air: (g) => { if (age >= warn) torn(this.t, 5, (dx, c) => art(g, (age - warn) / ms, c, dx)); },
    });
  }

  /** The mark on the floor: a fill that grows to its edge, and an edge made of blocks. */
  mark(g: G, x: number, y: number, r: number, k: number, mine = false): void {
    const c = mine ? GREEN : WARN; g.fillStyle(c, 0.12); g.fillCircle(x, y, r); g.fillStyle(c, 0.2 + 0.1 * k); g.fillCircle(x, y, r * k);
    const n = Math.max(10, Math.round(r / 5)); g.fillStyle(c, 0.95); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + this.t * 0.6, j = hash(i + floor(this.t * 12)) > 0.86 ? 5 : 0; g.fillRect(x + cos(a) * (r + j) - 3, y + sin(a) * (r + j) - 2, 6, 4); }
  }
  strip(g: G, x: number, y: number, a: number, len: number, w: number, k: number): void {
    const c = cos(a), s = sin(a), q = (u: number, v: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x + u * c - v * s, y + u * s + v * c), box = (u0: number, u1: number, h: number): void => { g.fillPoints([q(u0, -h), q(u1, -h), q(u1, h), q(u0, h)], true); };
    g.fillStyle(WARN, 0.12); box(0, len, w / 2); g.fillStyle(WARN, 0.2 + 0.1 * k); box(0, len, (w / 2) * k);
    g.lineStyle(2.5, WARN, 0.95); for (let u = 0; u < len; u += 26) { const e = Math.min(len, u + 15); for (const v of [-w / 2, w / 2]) { const m = q(u, v), n = q(e, v); g.lineBetween(m.x, m.y, n.x, n.y); } }
  }

  // ── Every frame ──────────────────────────────────────────────────────

  step(dt: number): void {
    this.now += dt * 1000; const { frozen } = this;
    if (frozen) for (const t of this.tasks) if (!t.mine) t.at += dt * 1000;
    const due = this.tasks.filter((t) => t.at <= this.now); if (due.length) { this.tasks = this.tasks.filter((t) => t.at > this.now); for (const t of due) t.fn(); }
    this.drag.x = this.drag.y = 0;
    // Some of them leave others behind as they go, so the list is swapped out first.
    const all = this.hazards; this.hazards = []; const kept = all.filter((h) => (frozen && !h.mine) || h.step(dt, this)); this.hazards = [...kept, ...this.hazards];
    for (const s of this.shots) {
      if (frozen && !s.mine) continue;
      s.age += dt; s.tick?.(s, dt); if (s.turn) { const to = s.mine ? Math.atan2(this.by - s.y, this.bx - s.x) : this.aim(s.x, s.y); s.a += clamp(Phaser.Math.Angle.Wrap(to - s.a), -s.turn * dt, s.turn * dt); }
      s.x += cos(s.a) * s.v * dt; s.y += sin(s.a) * s.v * dt;
      if (s.mine ? this.nearBoss(s.x, s.y, s.r) && this.harm(s.dmg, s.pierce ? s.key : '', 9e9) : this.near(s.x, s.y, s.r * 0.8)) { if (!s.mine && this.now >= this.nextShot) { this.nextShot = this.now + 260; this.hurt(s.dmg); } if (!s.pierce) s.dead = true; }
      if (s.age > s.life || s.x < -60 || s.x > 1020 || s.y < -60 || s.y > 660) s.dead = true; if (s.dead) { s.end?.(s); if (s.x > 0 && s.x < 960) this.spark(s.x, s.y, s.r * 1.6, s.mine ? GREEN : PINK); }
    }
    this.shots = this.shots.filter((s) => !s.dead);
    if ((this.drag.x || this.drag.y) && !this.truce && this.p.active) { const q = this.inside(this.p.x + this.drag.x * dt, this.p.y + this.drag.y * dt, 14); this.p.setPosition(q.x, q.y); }
    this.sparks = this.sparks.filter((s) => this.now - s.born < 300);
  }
  draw(low: G, high: G): void {
    for (const h of this.hazards) { h.draw?.(low, this); h.air?.(high, this); }
    for (const s of this.shots) { torn(this.t + s.age, s.mine ? 2 : 3, (dx, c) => s.art(high, s.x + dx, s.y, s.a, this.t, c)); if (s.mine) { high.lineStyle(2, GREEN, 0.8); high.strokeCircle(s.x, s.y, s.r + 3); } }
    // Sparks are squares: nothing here breaks into round pieces.
    for (const s of this.sparks) { const k = (this.now - s.born) / 300; for (let i = 0; i < 7; i++) { const a = i * 2.4 + s.born, d = s.r * (0.3 + k), w = 9 * (1 - k); high.fillStyle(i % 3 ? s.c : 0xffffff, 1 - k); high.fillRect(s.x + cos(a) * d - w / 2, s.y + sin(a) * d - w / 2, w, w); } }
    if (this.frozen) { high.fillStyle(CYAN, 0.08); high.fillRect(0, 0, 960, 566); }
  }
}

/** Draws something three times: two flat ghosts either side, and itself. The gap jumps now and then. */
export function torn(t: number, d: number, fn: (dx: number, c: Tone) => void): void {
  const j = hash(floor(t * 14)) > 0.8 ? 2.6 : 1; for (const [s, col] of ghosts) fn(s * d * j, (c) => mix(c, col, 0.82)); fn(0, own);
}
