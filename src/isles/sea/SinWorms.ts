import Phaser from 'phaser';
import type { StrikeTarget, StrikeTargetDef } from '../../boss/framework/StrikeTargets';
import { Sfx } from '../../audio';
import type { Pt } from '../IslesTypes';
import type { Sin } from './Runes';
import type { ShipDeck } from './ShipDeck';
import { coat, drawRiches, drawWorm, drawWormling, Riches, WormSkin } from './SinWormArt';

type G = Phaser.GameObjects.Graphics;

/**
 * The seven worms, fought on the deck of the player's own ship. `SeaVoyageKit` owns the ship, the sea and how it ends;
 * this file is the worms. `SinFight` is the shared body: a worm that swims round the ship, rears, lunges over it and
 * rests with its head on the planks (the opening for anyone who fights up close), and the marked ground, thrown things
 * and puddles they all use. Each sin is a subclass with its own rules, at the bottom.
 */

/** What the fight needs from the ship. */
export interface SinHost {
  readonly deck: ShipDeck;
  readonly you: Pt;
  target(def: StrikeTargetDef): StrikeTarget;
  /** Real damage. False if the crew was already flinching. */
  hurt(amount: number): boolean;
  slow(mult: number, secs: number): void;
  /** Drag the crew this many pixels. */
  drag(dx: number, dy: number): void;
  shake(ms: number, k: number): void;
  banner(text: string, color: string): void;
  float(x: number, y: number, text: string, color: string): void;
  /** Coins straight into the purse. */
  earn(n: number, x: number, y: number): void;
  readonly coins: number;
}

const BASE_HP = 1800;
const CX = 480;
const TAU = Math.PI * 2;
const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp = Phaser.Math.Clamp;
/** Distance from `p` to the segment a–b. */
const toLine = (p: Pt, a: Pt, b: Pt): number => {
  const dx = b.x - a.x, dy = b.y - a.y, k = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k);
};

type Mode = 'rise' | 'swim' | 'aim' | 'lunge' | 'rest' | 'hold' | 'dying';

class Worm {
  pts: Pt[] = [];
  ang = Math.PI / 2;
  mode: Mode = 'rise';
  /** Seconds in this mode. */
  t = 0;
  /** How long it aims, rests or holds. */
  span = 0;
  /** Where on its circuit it is, and which way round it goes. */
  th = 0;
  dir = 1;
  speed = 150;
  dash = 700;
  from: Pt = { x: 0, y: 0 };
  to: Pt = { x: 0, y: 0 };
  /** Seconds of rest a lunge ends in, lying across the deck. 0: it goes over the other side. */
  restAfter = 0;
  gape = 0;
  hit = 0;
  fury = 0;
  up = 0;
  dead = false;
  shielded = false;
  targets: StrikeTarget[] = [];
  /** Two blows of one swing on two parts of it count as the bigger one. */
  private tick = -1;
  private most = 0;

  constructor(readonly skin: WormSkin, readonly n: number, readonly size: number, public hp: number, public maxHp: number, th: number) { this.th = th; }

  get head(): Pt { return this.pts[0]; }
  get gap(): number { return this.size * 0.92; }
  /** Leaving the deck after a rest or a lunge: still on top of the planks until the last of it is over the rail. */
  slide = false;
  get over(): boolean { return this.mode === 'lunge' || this.mode === 'rest' || this.slide; }

  /** How much of this blow is news. */
  fresh(amount: number, now: number): number {
    if (now !== this.tick) { this.tick = now; this.most = 0; }
    const d = Math.max(0, amount - this.most);
    this.most = Math.max(this.most, amount);
    return d;
  }

  go(m: Mode, span = 0): void { this.mode = m; this.t = 0; this.span = span; }
}

interface Zone { shape: 'spot' | 'lane' | 'cone'; x: number; y: number; r: number; x2: number; y2: number; warn: number; t: number; dmg: number; color: number; done: boolean; slow?: number; land?: () => void }
interface Shot { x: number; y: number; vx: number; vy: number; r: number; dmg: number; life: number; color: number; hp?: number; riches?: Riches; worth?: number; spin: number; target?: StrikeTarget; dead: boolean }
interface Puddle { x: number; y: number; r: number; t: number; life: number; dps: number; color: number; bite: number }

export abstract class SinFight {
  readonly worms: Worm[] = [];
  protected zones: Zone[] = [];
  protected shots: Shot[] = [];
  protected puddles: Puddle[] = [];
  private later: { at: number; fn: () => void }[] = [];
  protected t = 0;
  protected next = 2.4;
  protected dmg = 1;
  /** Set once the last worm has gone under. */
  won = false;
  private ending = 0;

  constructor(protected host: SinHost, protected sin: Sin, protected hard: boolean) { this.dmg = hard ? 1.25 : 1; }

  /** Everything the sin does by itself, once a frame. */
  protected abstract think(dt: number): void;
  /** How much of a blow gets through. */
  protected taken(_w: Worm, amount: number): number { return amount; }
  protected drawExtra(_g: G, _t: number): void { /* most have nothing more */ }
  protected drawOver(_g: G, _t: number): void { /* nor here */ }
  /** Share of the fight left, 0–1, and a second bar if there is one. */
  bars(): { k: number; color: number }[] { return this.worms.map((w) => ({ k: clamp(w.hp / w.maxHp, 0, 1), color: coat(w.skin).glow })); }
  /** A meter under the bar. */
  meter(): { k: number; label: string; color: number } | null { return null; }

  protected add(skin: WormSkin, n: number, size: number, hpK: number, th = -Math.PI / 2): Worm {
    const hp = Math.round(BASE_HP * hpK * (this.hard ? 1.3 : 1)), w = new Worm(skin, n, size, hp, hp, th);
    const p = this.orbit(th);
    for (let i = 0; i < n; i++) w.pts.push({ x: p.x - Math.cos(th + Math.PI / 2) * i * w.gap, y: p.y - 10 - i * 2 });
    this.worms.push(w);
    return w;
  }

  // ── The ground it swims ──────────────────────────────────────────────

  /** A point on the circuit round the ship: close enough to the rail to hit from the deck. */
  protected orbit(th: number, out = 0): Pt {
    const d = this.host.deck, rx = d.halfBeam + 74 + out, ry = d.length / 2 + 54 + out, c = Math.cos(th), s = Math.sin(th);
    return { x: clamp(CX + rx * Math.sign(c) * Math.pow(Math.abs(c), 0.7), 46, 914), y: clamp(d.cy + ry * Math.sign(s) * Math.pow(Math.abs(s), 0.7), 84, 596) };
  }

  protected pick<T>(o: [number, T][]): T {
    let r = Math.random() * o.reduce((n, x) => n + x[0], 0);
    for (const [w, x] of o) { r -= w; if (r <= 0) return x; }
    return o[o.length - 1][1];
  }
  protected after(secs: number, fn: () => void): void { this.later.push({ at: this.t + secs, fn }); }
  /** Is this worm swimming, with nothing on its mind? */
  protected idle(w: Worm): boolean { return !w.dead && w.mode === 'swim' && this.clearOf(w.head, w.size * 0.6); }
  /** Is this out from under the ship, where it can be seen and hit? */
  private clearOf(p: Pt, by: number): boolean { return this.host.deck.dist(p.x, p.y) > by; }

  // ── Moves ────────────────────────────────────────────────────────────

  /** Rear up, show the line, then go over the deck along it. `rest`: end lying on the planks for that long. */
  protected lunge(w: Worm, warn: number, o: { at?: Pt; speed?: number; rest?: number; dmg?: number } = {}): void {
    const aim = o.at ?? this.host.you, a = Math.atan2(aim.y - w.head.y, aim.x - w.head.x), d = this.host.deck;
    w.from = { ...w.head };
    const far = Math.hypot(aim.x - w.head.x, aim.y - w.head.y) + Math.max(d.halfBeam, d.length / 2) + 130;
    w.to = o.rest ? { x: aim.x + Math.cos(a) * 26, y: aim.y + Math.sin(a) * 26 } : { x: w.head.x + Math.cos(a) * far, y: w.head.y + Math.sin(a) * far };
    w.ang = a; w.restAfter = o.rest ?? 0; w.dash = o.speed ?? 760;
    w.go('aim', warn);
    this.zones.push({ shape: 'lane', x: w.from.x, y: w.from.y, x2: w.to.x, y2: w.to.y, r: w.size * 1.35, warn, t: 0, dmg: 0, color: coat(w.skin).glow, done: false });
    this.bite.set(w, o.dmg ?? 45);
    Sfx.play('roar');
  }
  /** What touching each worm as it goes over costs. */
  private bite = new Map<Worm, number>();

  protected spot(x: number, y: number, r: number, warn: number, dmg: number, color: number, land?: () => void, slow?: number): void {
    this.zones.push({ shape: 'spot', x, y, r, x2: 0, y2: 0, warn, t: 0, dmg, color, done: false, land, slow });
  }
  protected lane(a: Pt, b: Pt, w: number, warn: number, dmg: number, color: number, land?: () => void): void {
    this.zones.push({ shape: 'lane', x: a.x, y: a.y, x2: b.x, y2: b.y, r: w, warn, t: 0, dmg, color, done: false, land });
  }
  protected fire(from: Pt, ang: number, speed: number, r: number, dmg: number, color: number, o: Partial<Shot> = {}): void {
    const s: Shot = { x: from.x, y: from.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r, dmg, life: 5, color, spin: rnd(0, 6), dead: false, ...o };
    if (s.hp) {
      s.target = this.host.target({
        x: s.x, y: s.y, r: s.r + 5, onStruck: (by, amount) => {
          if (by !== 'player' || s.dead) return;
          s.hp! -= amount;
          if (s.hp! <= 0) this.smash(s);
        },
      });
    }
    this.shots.push(s);
  }
  private smash(s: Shot): void {
    s.dead = true;
    Sfx.play('money');
    for (let i = 0; i < 6; i++) this.sparks.push({ x: s.x, y: s.y, a: (i / 6) * TAU, t: 0, color: s.color });
    if (s.worth) this.host.earn(s.worth, s.x, s.y);
  }
  protected fan(w: Worm, n: number, spread: number, speed: number, r: number, dmg: number, color: number): void {
    const a = Math.atan2(this.host.you.y - w.head.y, this.host.you.x - w.head.x);
    for (let i = 0; i < n; i++) this.fire(w.head, a + (i - (n - 1) / 2) * spread, speed, r, dmg, color);
  }
  /** A glob in the air (its shadow is the warning), then a puddle. Keeps the deck from filling up altogether. */
  protected lob(x: number, y: number, r: number, life: number, dps: number, color: number, warn = 1.1): void {
    const p = this.host.deck.stand(x, y);
    this.spot(p.x, p.y, r, warn, 22, color, () => {
      this.puddles.push({ x: p.x, y: p.y, r, t: 0, life, dps, color, bite: 0 });
      const max = Math.max(3, Math.round(this.host.deck.slabs.length * this.host.deck.cell ** 2 / 17000));
      while (this.puddles.length > max) this.puddles.shift();
      Sfx.play('slime-splat');
    });
  }
  protected near(spread: number): Pt { return { x: this.host.you.x + rnd(-spread, spread), y: this.host.you.y + rnd(-spread, spread) }; }

  private sparks: { x: number; y: number; a: number; t: number; color: number }[] = [];

  // ── Being hit ────────────────────────────────────────────────────────

  private struck(w: Worm, amount: number): void {
    if (w.dead || w.mode === 'rise' || this.won) return;
    const d = this.taken(w, w.fresh(amount, this.t));
    if (d <= 0) return;
    this.wound(w, d);
  }
  protected wound(w: Worm, d: number): void {
    if (w.dead) return;
    w.hp -= d; w.hit = 1;
    if (w.hp <= 0) this.fell(w);
  }
  protected fell(w: Worm): void {
    w.hp = 0; w.dead = true; w.go('dying');
    for (const t of w.targets) t.remove();
    w.targets = [];
    Sfx.play('roar'); this.host.shake(700, 0.012);
    if (this.worms.every((x) => x.dead)) { this.ending = this.t + 2.4; for (const s of this.shots) s.dead = true; this.zones = []; this.puddles = []; this.finish(); }
  }
  /** The last worm is dead: clear away whatever else the sin put out. */
  protected finish(): void { /* most have nothing out */ }

  /** The ship's own guns: something to shoot at, and what a ball does when it gets there. */
  aim(from: Pt): Pt | null {
    let best: Pt | null = null, bd = 640;
    for (const w of this.worms) if (!w.dead && w.up > 0.8) for (const p of [w.pts[0], w.pts[Math.floor(w.n / 3)]]) { const d = Math.hypot(p.x - from.x, p.y - from.y); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  ball(x: number, y: number, dmg: number): boolean {
    for (const s of this.shots) if (s.hp && !s.dead && Math.hypot(s.x - x, s.y - y) < s.r + 8) { s.hp -= dmg; if (s.hp <= 0) this.smash(s); return true; }
    for (const w of this.worms) if (!w.dead) for (const p of w.pts) if (Math.hypot(p.x - x, p.y - y) < w.size + 4) { const d = this.taken(w, dmg); if (d > 0) this.wound(w, d); return true; }
    return false;
  }

  // ── Each frame ───────────────────────────────────────────────────────

  update(dt: number): void {
    this.t += dt;
    for (const w of this.worms) this.move(w, dt);
    if (this.ending) { if (this.t > this.ending) this.won = true; this.tidy(dt); return; }
    this.next -= dt;
    for (const l of this.later.filter((x) => x.at <= this.t)) { this.later.splice(this.later.indexOf(l), 1); l.fn(); if (this.ending) return; }
    if (this.worms.some((w) => w.mode !== 'rise')) this.think(dt);
    this.tidy(dt);
  }

  private move(w: Worm, dt: number): void {
    w.t += dt; w.hit = Math.max(0, w.hit - dt * 5);
    const h = w.head, you = this.host.you;
    if (w.mode === 'dying') { w.up = Math.max(0, 1 - w.t / 2.2); w.gape = 1; h.y += 22 * dt; this.trail(w); return; }
    if (w.mode === 'rise') {
      w.up = Math.min(1, w.t / 1.6);
      if (w.t > 1.7) w.go('swim');
    }
    if (w.mode === 'swim' || w.mode === 'rise') {
      const d = this.host.deck;
      w.th += w.dir * w.speed / ((d.halfBeam + d.length / 2) / 2 + 70) * dt;
      const to = this.orbit(w.th + w.dir * 0.25), a = Math.atan2(to.y - h.y, to.x - h.x);
      w.ang = Phaser.Math.Angle.RotateTo(w.ang, a, dt * (3 + w.speed / 90));
      const v = Math.min(w.speed * 1.35, Math.hypot(to.x - h.x, to.y - h.y) * 4);
      h.x += Math.cos(w.ang) * v * dt; h.y += Math.sin(w.ang) * v * dt;
      // Swimming breathes a little side to side, so the body never lies in a straight line.
      h.x += Math.cos(w.ang + Math.PI / 2) * Math.sin(this.t * 4) * 26 * dt; h.y += Math.sin(w.ang + Math.PI / 2) * Math.sin(this.t * 4) * 26 * dt;
      w.gape = Math.max(0, w.gape - dt * 3);
    } else if (w.mode === 'hold') {
      w.ang = Phaser.Math.Angle.RotateTo(w.ang, Math.atan2(you.y - h.y, you.x - h.x), dt * 4);
      w.gape = Math.min(1, w.gape + dt * 4);
      if (w.t > w.span) w.go('swim');
    } else if (w.mode === 'aim') {
      // Draws back along the line it is about to take.
      const k = Math.min(1, w.t / w.span);
      h.x = w.from.x - Math.cos(w.ang) * 26 * k; h.y = w.from.y - Math.sin(w.ang) * 26 * k; w.gape = k;
      if (w.t >= w.span) { w.go('lunge'); Sfx.play('whoosh'); }
    } else if (w.mode === 'lunge') {
      const left = Math.hypot(w.to.x - h.x, w.to.y - h.y), step = Math.min(left, w.dash * dt);
      h.x += Math.cos(w.ang) * step; h.y += Math.sin(w.ang) * step;
      const reach = Math.ceil(w.n * 0.7);
      for (let i = 0; i < reach; i++) if (Math.hypot(w.pts[i].x - you.x, w.pts[i].y - you.y) < w.size + 13) { if (this.host.hurt((this.bite.get(w) ?? 45) * this.dmg)) this.host.drag(-Math.sin(w.ang) * 30 * w.dir, Math.cos(w.ang) * 30 * w.dir); break; }
      if (left <= step + 1) {
        if (w.restAfter > 0) { w.go('rest', w.restAfter); this.host.shake(260, 0.01); Sfx.play('stone-slam'); this.landed(w); }
        else { w.go('swim'); w.slide = true; w.th = Math.atan2((h.y - this.host.deck.cy) / this.host.deck.length, (h.x - CX) / (this.host.deck.halfBeam * 2)); w.dir = Math.random() < 0.5 ? -1 : 1; Sfx.play('splash'); this.landed(w); }
      }
    } else if (w.mode === 'rest') {
      w.gape = 0.25 + 0.1 * Math.sin(this.t * 5);
      if (w.t > w.span) { w.go('swim'); w.slide = true; w.th = Math.atan2((h.y - this.host.deck.cy) / this.host.deck.length, (h.x - CX) / (this.host.deck.halfBeam * 2)); }
    }
    this.trail(w);
    if (w.slide && (w.t > 5 || w.pts.every((q) => this.clearOf(q, 0)))) w.slide = false;
    // Bodies for every ability in the game to land on: the head and a few places along the back.
    if (!w.targets.length && w.mode !== 'rise') for (let i = 0; i < w.n; i += 3) w.targets.push(this.host.target({ x: w.pts[i].x, y: w.pts[i].y, r: w.size * (i ? 1 : 1.35), onStruck: (by, amount) => { if (by === 'player') this.struck(w, amount); } }));
    w.targets.forEach((t, j) => { const p = w.pts[j * 3]; t.moveTo(p.x, p.y); });
  }
  /** A lunge has ended, in the sea or on the deck. */
  protected landed(_w: Worm): void { /* some leave something behind */ }

  private trail(w: Worm): void {
    for (let i = 1; i < w.n; i++) {
      const a = w.pts[i - 1], b = w.pts[i], d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      if (d > w.gap) { b.x = a.x + (b.x - a.x) / d * w.gap; b.y = a.y + (b.y - a.y) / d * w.gap; }
    }
  }

  private tidy(dt: number): void {
    const you = this.host.you;
    for (const z of this.zones) {
      z.t += dt;
      if (z.done || z.t < z.warn) continue;
      z.done = true;
      let hit = false;
      if (z.shape === 'spot') hit = Math.hypot(you.x - z.x, you.y - z.y) < z.r + 8;
      else if (z.shape === 'lane') hit = toLine(you, z, { x: z.x2, y: z.y2 }) < z.r + 8;
      else { const a = Math.atan2(you.y - z.y, you.x - z.x); hit = Math.hypot(you.x - z.x, you.y - z.y) < z.r && Math.abs(Phaser.Math.Angle.Wrap(a - z.x2)) < z.y2; }
      if (hit && z.dmg && this.host.hurt(z.dmg * this.dmg) && z.slow) this.host.slow(z.slow, 3);
      z.land?.();
    }
    this.zones = this.zones.filter((z) => z.t < z.warn + 0.28);
    for (const s of this.shots) {
      if (s.dead) continue;
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; s.spin += dt * 4;
      s.target?.moveTo(s.x, s.y);
      if (s.life <= 0 || s.x < -60 || s.x > 1020 || s.y < -60 || s.y > 720) { s.dead = true; continue; }
      if (Math.hypot(s.x - you.x, s.y - you.y) < s.r + 12) { this.host.hurt(s.dmg * this.dmg); s.dead = true; }
    }
    for (const s of this.shots) if (s.dead) s.target?.remove();
    this.shots = this.shots.filter((s) => !s.dead);
    for (const p of this.puddles) {
      p.t += dt; p.bite -= dt;
      const e = Math.hypot((you.x - p.x) / p.r, (you.y - p.y) / (p.r * 0.8));
      if (e < 1 && p.t < p.life - 0.6) { this.host.slow(0.7, 0.2); if (p.bite <= 0) { p.bite = 0.5; this.host.hurt(p.dps * 0.5 * this.dmg); } }
    }
    this.puddles = this.puddles.filter((p) => p.t < p.life);
    for (const s of this.sparks) s.t += dt;
    this.sparks = this.sparks.filter((s) => s.t < 0.5);
  }

  /** Everything off the field at once (the crew went overboard). */
  clear(): void {
    for (const w of this.worms) { for (const t of w.targets) t.remove(); w.targets = []; }
    for (const s of this.shots) s.target?.remove();
    this.shots = [];
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  private pose(w: Worm, wet: boolean) { return { pts: w.pts, size: w.size, ang: w.ang, gape: w.gape, hit: w.hit, fury: w.fury, wet, up: w.up, asleep: w.skin === 'sloth' && w.mode === 'rest', shielded: w.shielded }; }

  /** In the water, before the ship is drawn. */
  drawUnder(g: G, t: number): void { for (const w of this.worms) if (!w.over) drawWorm(g, w.skin, this.pose(w, true), t); }

  /** On the planks: puddles and the marks of what is coming. */
  drawDeck(g: G, t: number): void {
    for (const p of this.puddles) {
      const k = Math.min(1, p.t / 0.25) * Math.min(1, (p.life - p.t) / 0.8);
      g.fillStyle(0x000000, 0.25 * k); g.fillEllipse(p.x, p.y + 3, p.r * 2.1 * k, p.r * 1.7 * k);
      g.fillStyle(p.color, 0.6 * k); g.fillEllipse(p.x, p.y, p.r * 2 * k, p.r * 1.6 * k);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + p.x, q = (t * 0.9 + i * 0.17) % 1; g.fillStyle(p.color, 0.5 * k); g.fillCircle(p.x + Math.cos(a) * p.r * 0.95 * k, p.y + Math.sin(a) * p.r * 0.74 * k, p.r * 0.2); g.lineStyle(1.5, 0xffffff, 0.6 * (1 - q) * k); g.strokeCircle(p.x + Math.cos(a * 2) * p.r * 0.5, p.y + Math.sin(a * 2) * p.r * 0.4, 2 + q * 7); }
      g.fillStyle(0xffffff, 0.22 * k); g.fillEllipse(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.7, p.r * 0.28);
    }
    for (const z of this.zones) {
      const k = Math.min(1, z.t / z.warn), hot = z.t >= z.warn, a = hot ? 1 - (z.t - z.warn) / 0.28 : 0.2 + 0.3 * k;
      if (z.shape === 'spot') {
        g.fillStyle(hot ? 0xffffff : z.color, hot ? 0.6 * a : a * 0.6); g.fillCircle(z.x, z.y, hot ? z.r : z.r * k);
        g.lineStyle(3, z.color, hot ? a : 0.85); g.strokeCircle(z.x, z.y, z.r * (hot ? 1 + (1 - a) * 0.3 : 1));
        if (!hot) { g.fillStyle(0x000000, 0.3 * k); g.fillEllipse(z.x, z.y, z.r * 0.8 * k, z.r * 0.5 * k); }
      } else if (z.shape === 'lane') {
        const d = Math.atan2(z.y2 - z.y, z.x2 - z.x), nx = -Math.sin(d) * z.r, ny = Math.cos(d) * z.r, q = (w: number): Phaser.Geom.Point[] => [new Phaser.Geom.Point(z.x + nx * w, z.y + ny * w), new Phaser.Geom.Point(z.x2 + nx * w, z.y2 + ny * w), new Phaser.Geom.Point(z.x2 - nx * w, z.y2 - ny * w), new Phaser.Geom.Point(z.x - nx * w, z.y - ny * w)];
        if (hot && !z.dmg) continue;
        g.fillStyle(z.color, hot ? 0.85 * a : a * 0.5); g.fillPoints(q(1), true);
        if (hot) { g.fillStyle(0xffffff, a); g.fillPoints(q(0.45), true); } else { g.fillStyle(z.color, a * 0.6); g.fillPoints(q(k), true); g.lineStyle(2, z.color, 0.8); g.strokePoints(q(1), true); }
      } else {
        g.fillStyle(z.color, hot ? 0.7 * a : a * 0.55); g.slice(z.x, z.y, hot ? z.r : z.r * (0.3 + 0.7 * k), z.x2 - z.y2, z.x2 + z.y2, false); g.fillPath();
        g.lineStyle(2, z.color, 0.8 * (hot ? a : 1)); g.slice(z.x, z.y, z.r, z.x2 - z.y2, z.x2 + z.y2, false); g.strokePath();
      }
    }
    this.drawExtra(g, t);
  }

  /** Over the deck and everyone on it. */
  drawAir(g: G, t: number): void {
    for (const w of this.worms) if (w.over) drawWorm(g, w.skin, this.pose(w, false), t);
    for (const s of this.shots) {
      if (s.riches) { drawRiches(g, s.riches, s.x, s.y, s.r, s.spin); continue; }
      for (let i = 3; i > 0; i--) { g.fillStyle(s.color, 0.16); g.fillCircle(s.x - s.vx * 0.022 * i, s.y - s.vy * 0.022 * i, s.r * (1.1 - i * 0.18)); }
      g.fillStyle(s.color, 0.35); g.fillCircle(s.x, s.y, s.r * 1.5); g.fillStyle(s.color, 1); g.fillCircle(s.x, s.y, s.r); g.fillStyle(0xffffff, 0.85); g.fillCircle(s.x - s.r * 0.2, s.y - s.r * 0.2, s.r * 0.45);
    }
    for (const s of this.sparks) { const k = s.t / 0.5; g.fillStyle(s.color, 1 - k); g.fillCircle(s.x + Math.cos(s.a) * k * 34, s.y + Math.sin(s.a) * k * 34 + k * k * 18, 4 * (1 - k) + 1); }
    this.drawOver(g, t);
  }
}

// ── Wrath ──────────────────────────────────────────────────────────────

/** Fast, and faster for every wound. At a fifth of its health it stops circling and does nothing but come at you. */
class Wrath extends SinFight {
  private w = this.add('wrath', 17, 22, 1);
  private stand = false;
  private chain = 0;
  protected think(): void {
    const w = this.w, rage = 1 - w.hp / w.maxHp, pace = 1 + 1.15 * rage;
    w.fury = this.stand ? 1 : rage * 0.85; w.speed = 200 * pace;
    if (!this.stand && w.hp <= w.maxHp * 0.2) { this.stand = true; this.chain = 0; this.next = 0.8; this.host.banner('LAST STAND', '#ff6a3a'); this.host.shake(600, 0.012); Sfx.play('boss-phase'); }
    if (this.next > 0 || !this.idle(w)) return;
    if (this.stand) {
      // One after another, each from wherever the last one left it. Every sixth it has to breathe.
      this.chain++;
      const spent = this.chain % 6 === 0;
      this.lunge(w, spent ? 0.7 : 0.42, { speed: 1000, rest: spent ? 2.2 : 0, dmg: 48 });
      this.next = 0.1;
      return;
    }
    if (this.chain > 0) { this.chain--; this.lunge(w, 0.6 / pace, { speed: 700 * Math.sqrt(pace), rest: this.chain ? 0 : 1.7, dmg: 42 }); this.next = 0.15; return; }
    this.pick<() => void>([
      [5, () => { this.chain = rage > 0.35 ? 2 : 1; this.next = 0; }],
      [2.5, () => { w.go('hold', 0.9); this.after(0.45, () => { this.fan(w, 5 + Math.round(rage * 4), 0.2, 250 + 90 * rage, 10, 30, 0xff7a2a); Sfx.play('flame-burst'); }); this.next = 1.5 / pace; }],
      [2, () => { w.go('hold', 1); for (let i = 0; i < 3 + Math.round(rage * 3); i++) { const p = i ? this.near(130) : this.host.you; this.spot(p.x, p.y, 50, 0.85 / Math.sqrt(pace) + i * 0.13, 40, 0xff4a1a, () => Sfx.play('explosion-small')); } this.next = 1.7 / pace; }],
    ])();
  }
  protected landed(w: Worm): void { if (this.stand && w.mode === 'swim') for (const k of [0.35, 0.65]) this.spot(w.from.x + (w.to.x - w.from.x) * k, w.from.y + (w.to.y - w.from.y) * k, 40, 0.55, 30, 0xff7a2a); }
}

// ── Sloth ──────────────────────────────────────────────────────────────

/** Barely moves, and takes for ever to kill. Toxic puddles take the deck away while the cold takes your legs. */
class Sloth extends SinFight {
  private w = this.add('sloth', 15, 31, 2.2);
  private last = '';
  protected think(): void {
    const w = this.w;
    w.speed = 58;
    if (this.next > 0 || !this.idle(w)) return;
    const wounded = 1 - w.hp / w.maxHp;
    const move = this.pick<string>([[4, 'spew'], [3, 'breath'], [2.5, 'icicles'], [2, 'roll']].filter((m) => m[1] !== this.last) as [number, string][]);
    this.last = move;
    if (move === 'spew') {
      w.go('hold', 1.6);
      for (let i = 0; i < 3 + Math.round(wounded * 2); i++) this.after(0.5 + i * 0.22, () => { const p = i ? this.near(150) : this.host.you; this.lob(p.x, p.y, 50, 13, 40, 0x8ac83a, 1.2); });
      this.after(0.5, () => Sfx.play('slime-splat'));
      this.next = 3.4;
    } else if (move === 'breath') {
      w.go('hold', 2);
      const a = Math.atan2(this.host.you.y - w.head.y, this.host.you.x - w.head.x);
      this.zones.push({ shape: 'cone', x: w.head.x, y: w.head.y, r: 640, x2: a, y2: 0.42, warn: 1.35, t: 0, dmg: 32, color: 0xc8f0ff, done: false, slow: 0.5, land: () => Sfx.play('frost-blast') });
      this.next = 3.2;
    } else if (move === 'icicles') {
      for (let i = 0; i < 7; i++) { const p = i < 2 ? this.near(40) : this.host.deck.spot(Math.random); this.spot(p.x, p.y, 38, 1.05 + i * 0.16, 28, 0xd8f4ff, () => Sfx.play('ice-shatter'), 0.6); }
      this.next = 3;
    } else {
      // It heaves itself aboard and falls asleep there.
      this.lunge(w, 1.7, { speed: 330, rest: 4.2, dmg: 62 });
      this.next = 2.4;
    }
  }
  /** Asleep on the deck it is easier to hurt. */
  protected taken(w: Worm, amount: number): number { return w.mode === 'rest' ? amount * 1.35 : amount; }
  protected drawOver(g: G, t: number): void {
    for (let i = 0; i < 70; i++) { const s = 0.5 + (i % 5) * 0.2, x = ((i * 137 + t * 26 * s + Math.sin(t + i) * 22) % 980 + 980) % 980 - 10, y = (i * 91 + t * 62 * s) % 660 - 10; g.fillStyle(0xffffff, 0.5 + 0.1 * (i % 5)); g.fillCircle(x, y, 1.2 + s); }
  }
}

// ── Envy ───────────────────────────────────────────────────────────────

/** Two that hunt as one. Keep them level: the one left behind goes wild, and the one left alive takes everything. */
class Envy extends SinFight {
  private b = this.add('envy', 13, 20, 0.62, -Math.PI / 2);
  private c = this.add('envy-white', 13, 20, 0.62, Math.PI / 2);
  private mad = 0;
  private alone = false;
  protected think(dt: number): void {
    const { b, c } = this, both = !b.dead && !c.dead;
    this.mad = Math.max(0, this.mad - dt);
    if (both) {
      const gap = (b.hp - c.hp) / b.maxHp;
      if (Math.abs(gap) > 0.25 && this.mad <= 0) { this.mad = 7; this.host.banner(gap > 0 ? 'THE WHITE ONE WANTS WHAT THE BLACK ONE HAS' : 'THE BLACK ONE WANTS WHAT THE WHITE ONE HAS', '#7af0a8'); Sfx.play('screech'); }
      b.fury = this.mad > 0 && gap < 0 ? 1 : 0; c.fury = this.mad > 0 && gap > 0 ? 1 : 0;
    } else if (!this.alone) {
      this.alone = true;
      const w = b.dead ? c : b;
      w.fury = 1; w.hp = Math.min(w.maxHp, w.hp + w.maxHp * 0.2);
      this.host.banner('IT TAKES HER SHARE', '#7af0a8'); Sfx.play('dark-drain');
    }
    // Opposite each other, always, unless one of them is busy.
    b.speed = b.fury ? 260 : 165; c.speed = c.fury ? 260 : 165;
    if (both && this.idle(b) && this.idle(c)) { c.dir = b.dir; c.th += clamp(Phaser.Math.Angle.Wrap(b.th + Math.PI - c.th), -1, 1) * dt * 1.5; }
    const angry = b.fury ? b : c.fury ? c : null;
    if (angry && this.idle(angry) && Math.random() < dt * 0.9) { this.lunge(angry, 0.6, { speed: 860, dmg: 38 }); return; }
    if (this.next > 0) return;
    if (!both) {
      const w = b.dead ? c : b;
      if (!this.idle(w)) return;
      this.pick<() => void>([[3, () => this.lunge(w, 0.6, { speed: 860, rest: 1.6, dmg: 42 })], [2, () => this.beam(w)], [2, () => this.rain(w)]])();
      this.next = 1.5;
      return;
    }
    if (!this.idle(b) || !this.idle(c)) return;
    const you = this.host.you;
    this.pick<() => void>([
      // One across the other: standing still is safe from neither.
      [3, () => { this.lunge(b, 0.85, { dmg: 40 }); this.after(0.4, () => { if (this.idle(c)) this.lunge(c, 0.75, { dmg: 40, rest: 1.8 }); }); }],
      // White pens you in with light while Black drops the dark on the gaps.
      [2.5, () => { this.beam(c); this.rain(b); }],
      // Answering shots, one for one.
      [2.5, () => { b.go('hold', 2); c.go('hold', 2); for (let i = 0; i < 6; i++) this.after(0.3 + i * 0.26, () => { const w = i % 2 ? c : b; if (!w.dead) { this.fan(w, 3, 0.26, 270, 9, 26, i % 2 ? 0xffffff : 0x8a5af0); Sfx.play('dark-drain'); } }); }],
      [1.2, () => { this.lunge(b, 1, { at: { x: you.x, y: you.y - 60 }, dmg: 40 }); this.lunge(c, 1, { at: { x: you.x, y: you.y + 60 }, dmg: 40 }); }],
    ])();
    this.next = 2.5;
  }
  private beam(w: Worm): void {
    w.go('hold', 1.6);
    const n = w.fury ? 3 : 2;
    for (let i = 0; i < n; i++) this.after(0.1 + i * 0.35, () => { const a = Math.atan2(this.host.you.y - w.head.y, this.host.you.x - w.head.x); this.lane({ ...w.head }, { x: w.head.x + Math.cos(a) * 1100, y: w.head.y + Math.sin(a) * 1100 }, 19, 0.8, 38, 0xf4f4ff, () => Sfx.play('light-beam')); });
  }
  private rain(w: Worm): void { w.go('hold', 1.2); for (let i = 0; i < 4; i++) { const p = i ? this.near(140) : this.host.you; this.lob(p.x, p.y, 44, 6, 34, 0x5a3a9a, 0.95 + i * 0.12); } }
}

// ── Greed ──────────────────────────────────────────────────────────────

/** Coins that make it as rich as it gets. */
const RICH = 5000;
/** The most its treasure pays in one fight. */
const PURSE = 350;
/** Everything it throws can be broken, and pays. It was as strong as your purse was heavy when it came up. */
class Greed extends SinFight {
  private rich = Math.min(1, this.host.coins / RICH);
  private w = this.add('greed', 15, 25, 0.9 + 1.1 * this.rich);
  private had = this.host.coins;
  private lifted = false;
  protected think(): void {
    const w = this.w;
    if (!this.lifted) { this.lifted = true; this.dmg *= 0.9 + 0.6 * this.rich; w.fury = this.rich; }
    w.speed = 125;
    if (this.next > 0 || !this.idle(w)) return;
    this.pick<() => void>([
      [4, () => { w.go('hold', 1.8); for (let i = 0; i < 3; i++) this.after(0.4 + i * 0.4, () => this.toss(w, 3, 'small')); this.next = 2.6; }],
      [3, () => { w.go('hold', 1.5); this.after(0.6, () => this.toss(w, 3, 'big')); this.next = 2.8; }],
      // A seam of coin bursting up through the planks, straight at you.
      [2, () => { const a = this.host.you, d = Math.atan2(a.y - w.head.y, a.x - w.head.x); for (let i = 0; i < 6; i++) { const p = { x: a.x + Math.cos(d) * (i - 2.5) * 74, y: a.y + Math.sin(d) * (i - 2.5) * 74 }; this.spot(p.x, p.y, 42, 0.8 + i * 0.12, 36, 0xffc83a, () => Sfx.play('money')); } this.next = 2.4; }],
      [2, () => { this.lunge(w, 0.95, { rest: 2.2, dmg: 46 }); this.next = 1.6; }],
    ])();
  }
  private toss(w: Worm, n: number, size: 'small' | 'big'): void {
    const a = Math.atan2(this.host.you.y - w.head.y, this.host.you.x - w.head.x);
    for (let i = 0; i < n; i++) {
      const kind = (size === 'small' ? ['coin', 'pearl', 'goblet'] : ['chest', 'anchor', 'chest'])[Math.floor(Math.random() * 3)] as Riches, big = size === 'big';
      const worth = Math.min(PURSE - (this.host.coins - this.had), { coin: 3, pearl: 6, goblet: 9, chest: 22, anchor: 14 }[kind]);
      this.fire(w.head, a + (i - (n - 1) / 2) * (big ? 0.5 : 0.24) + rnd(-0.05, 0.05), big ? 130 : 215, big ? 21 : 12, big ? 50 : 26, 0xffc83a, { riches: kind, hp: big ? 60 : 16, worth: Math.max(0, worth), life: 7 });
    }
    Sfx.play('money');
  }
}

// ── Lust ───────────────────────────────────────────────────────────────

interface Node { th: number; hp: number; max: number; hit: number; target: StrikeTarget; x: number; y: number }
interface Laser { x: number; y: number; vx: number; vy: number; trail: Pt[]; life: number; wait: number }
const ROOM = { x0: 14, x1: 946, y0: 66, y1: 626 };
/** Untouchable while any of its three field nodes stands. Its lasers come back off every wall. */
class Lust extends SinFight {
  private w = this.add('lust', 15, 22, 1.05);
  private nodes: Node[] = [];
  private lasers: Laser[] = [];
  private round = 0;
  private open = 0;
  protected think(dt: number): void {
    const w = this.w;
    w.speed = 155; w.shielded = this.nodes.length > 0;
    if (this.open > 0) { this.open -= dt; }
    if (!this.nodes.length && this.open <= 0) this.raise();
    for (const n of this.nodes) {
      n.th += dt * 0.32; n.hit = Math.max(0, n.hit - dt * 5);
      const p = this.orbit(n.th, -34); n.x = p.x; n.y = p.y; n.target.moveTo(p.x, p.y);
    }
    this.beams(dt);
    if (this.next > 0 || !this.idle(w)) return;
    this.pick<() => void>([
      [5, () => { w.go('hold', 1.3); for (let i = 0; i < Math.min(4, 1 + this.round); i++) this.after(0.2 + i * 0.2, () => this.shoot(w, (i - 1) * 0.35)); this.next = 3.4; }],
      // Three bars of light, and two gaps.
      [2.5, () => { w.go('hold', 1.3); const d = this.host.deck, flat = Math.random() < 0.5, o = rnd(-30, 30); for (let i = -1; i <= 1; i++) { if (flat) { const y = d.cy + o + i * d.length * 0.33; this.lane({ x: 0, y }, { x: 960, y }, 17, 1.05, 38, 0xff4fc0); } else { const x = CX + o + i * d.halfBeam * 0.68; this.lane({ x, y: 60 }, { x, y: 640 }, 17, 1.05, 38, 0xff4fc0); } } this.after(1.05, () => Sfx.play('beam-fire')); this.next = 2.4; }],
      [2, () => { this.lunge(w, 0.8, { speed: 860, dmg: 42, rest: this.open > 0 ? 1.8 : 0 }); this.next = 1.6; }],
    ])();
  }
  protected taken(w: Worm, amount: number): number { if (!this.nodes.length) return amount; if (w.hit <= 0) { w.hit = 0.35; Sfx.play('shield-block'); } return 0; }
  meter(): { k: number; label: string; color: number } | null {
    return this.nodes.length ? { k: this.nodes.reduce((s, n) => s + n.hp / n.max, 0) / 3, label: `FORCE FIELD · ${this.nodes.length} NODE${this.nodes.length > 1 ? 'S' : ''}`, color: 0xff4fc0 } : { k: this.open / 12, label: 'FIELD DOWN', color: 0x7affc8 };
  }
  aim(from: Pt): Pt | null { const n = [...this.nodes].sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0]; return n ?? super.aim(from); }
  ball(x: number, y: number, dmg: number): boolean { for (const n of this.nodes) if (Math.hypot(n.x - x, n.y - y) < 26) { this.crack(n, dmg); return true; } return super.ball(x, y, dmg); }
  private raise(): void {
    this.round++;
    const hp = 90 + this.round * 20;
    for (let i = 0; i < 3; i++) {
      const th = (i / 3) * TAU + 0.5, p = this.orbit(th, -34), n: Node = { th, hp, max: hp, hit: 0, x: p.x, y: p.y, target: null as unknown as StrikeTarget };
      n.target = this.host.target({ x: p.x, y: p.y, r: 20, onStruck: (by, a) => { if (by === 'player') this.crack(n, a); } });
      this.nodes.push(n);
    }
    this.host.banner('FORCE FIELD UP: BREAK THE NODES', '#ff8ad8'); Sfx.play('shield-up');
  }
  private crack(n: Node, d: number): void {
    if (n.hp <= 0) return;
    n.hp -= d; n.hit = 1;
    if (n.hp > 0) return;
    n.target.remove(); this.nodes = this.nodes.filter((x) => x !== n);
    this.host.shake(200, 0.006); Sfx.play('shield-break');
    if (this.nodes.length) return;
    this.open = 12; this.w.shielded = false;
    this.host.banner('FIELD DOWN', '#7affc8');
  }
  private shoot(w: Worm, off: number): void {
    const a = Math.atan2(this.host.you.y - w.head.y, this.host.you.x - w.head.x) + off;
    this.lasers.push({ x: clamp(w.head.x, ROOM.x0 + 2, ROOM.x1 - 2), y: clamp(w.head.y, ROOM.y0 + 2, ROOM.y1 - 2), vx: Math.cos(a) * 400, vy: Math.sin(a) * 400, trail: [], life: 6.5, wait: 0.6 });
    Sfx.play('beam-charge');
  }
  private beams(dt: number): void {
    const you = this.host.you;
    for (const l of this.lasers) {
      if (l.wait > 0) { l.wait -= dt; if (l.wait <= 0) { l.trail = [{ x: l.x, y: l.y }]; Sfx.play('beam-fire'); } continue; }
      l.life -= dt; l.x += l.vx * dt; l.y += l.vy * dt;
      if (l.x < ROOM.x0 || l.x > ROOM.x1) { l.x = clamp(l.x, ROOM.x0, ROOM.x1); l.vx = -l.vx; l.trail.push({ x: l.x, y: l.y }); Sfx.play('prism'); }
      if (l.y < ROOM.y0 || l.y > ROOM.y1) { l.y = clamp(l.y, ROOM.y0, ROOM.y1); l.vy = -l.vy; l.trail.push({ x: l.x, y: l.y }); Sfx.play('prism'); }
      // Keep 170 px of light behind the tip, corners and all.
      let left = 170, p: Pt = l;
      for (let i = l.trail.length - 1; i >= 0; i--) {
        const q = l.trail[i], d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d >= left) { l.trail[i] = { x: p.x + (q.x - p.x) * left / d, y: p.y + (q.y - p.y) * left / d }; l.trail.splice(0, i); break; }
        left -= d; p = q;
      }
      const line = [...l.trail, l];
      for (let i = 1; i < line.length; i++) if (toLine(you, line[i - 1], line[i]) < 14) { this.host.hurt(32 * this.dmg); break; }
    }
    this.lasers = this.lasers.filter((l) => l.life > 0);
  }
  protected finish(): void { this.clearNodes(); }
  clear(): void { super.clear(); this.clearNodes(); }
  private clearNodes(): void { for (const n of this.nodes) n.target.remove(); this.nodes = []; this.lasers = []; }
  protected drawOver(g: G, t: number): void {
    g.lineStyle(2, 0xff4fc0, 0.35); g.strokeRect(ROOM.x0, ROOM.y0, ROOM.x1 - ROOM.x0, ROOM.y1 - ROOM.y0);
    for (const n of this.nodes) {
      // A tether of field from each node to the head it is shielding.
      const h = this.w.head;
      g.lineStyle(5, 0xff4fc0, 0.12); g.lineBetween(n.x, n.y, h.x, h.y); g.lineStyle(1.5, 0xffb0e4, 0.35 + 0.25 * Math.sin(t * 9 + n.th)); g.lineBetween(n.x, n.y, h.x, h.y);
      g.fillStyle(0x140c1a, 1); g.fillCircle(n.x, n.y, 20); g.lineStyle(3, n.hit > 0 ? 0xffffff : 0xc8b8d8, 1); g.strokeCircle(n.x, n.y, 18);
      for (let i = 0; i < 3; i++) { const a = t * 2.4 + i * TAU / 3; g.fillStyle(0xff4fc0, 1); g.fillCircle(n.x + Math.cos(a) * 18, n.y + Math.sin(a) * 18, 4); }
      g.fillStyle(0xff4fc0, 0.7 + 0.3 * Math.sin(t * 8)); g.fillCircle(n.x, n.y, 10 * (0.4 + 0.6 * n.hp / n.max)); g.fillStyle(0xffffff, 0.9); g.fillCircle(n.x - 3, n.y - 3, 3);
      g.fillStyle(0x000000, 0.7); g.fillRect(n.x - 20, n.y - 32, 40, 6); g.fillStyle(0xff8ad8, 1); g.fillRect(n.x - 19, n.y - 31, 38 * n.hp / n.max, 4);
    }
    for (const l of this.lasers) {
      if (l.wait > 0) {
        // Where it will go, as far as its first corner and one beyond.
        let x = l.x, y = l.y, vx = l.vx, vy = l.vy;
        for (let i = 0; i < 2; i++) { const kx = vx > 0 ? (ROOM.x1 - x) / vx : (ROOM.x0 - x) / vx, ky = vy > 0 ? (ROOM.y1 - y) / vy : (ROOM.y0 - y) / vy, k = Math.min(Math.abs(kx), Math.abs(ky)); g.lineStyle(2, 0xff8ad8, i ? 0.3 : 0.6); g.lineBetween(x, y, x + vx * k, y + vy * k); x += vx * k; y += vy * k; if (Math.abs(kx) < Math.abs(ky)) vx = -vx; else vy = -vy; }
        continue;
      }
      const line = [...l.trail, l];
      for (const [w, c, a] of [[13, 0xff4fc0, 0.25], [6, 0xff4fc0, 0.95], [2.4, 0xffffff, 1]] as const) for (let i = 1; i < line.length; i++) { g.lineStyle(w, c, a); g.lineBetween(line[i - 1].x, line[i - 1].y, line[i].x, line[i].y); }
      g.fillStyle(0xffffff, 1); g.fillCircle(l.x, l.y, 5);
    }
  }
}

// ── Pride ──────────────────────────────────────────────────────────────

interface Brood { x: number; y: number; ang: number; hp: number; hit: number; wind: number; rest: number; seed: number; air: number; from: Pt; target: StrikeTarget }
const BROOD = 42;
/** Nothing touches it. It has forty-two young, they are its health, and it throws them all at you. */
class Pride extends SinFight {
  private w = this.add('pride', 18, 27, 1);
  private brood: Brood[] = [];
  private left = BROOD;
  private spawnIn = 1.2;
  protected think(dt: number): void {
    const w = this.w;
    w.speed = 105;
    // How many at once goes up as they run out.
    const max = Math.min(this.left - this.brood.length, 5 + Math.round((BROOD - this.left) / 8) - this.brood.length);
    this.spawnIn -= dt;
    if (this.spawnIn <= 0 && max > 0) { for (let i = 0; i < Math.min(2, max); i++) this.hatch(); this.spawnIn = 1.15; }
    for (const b of this.brood) this.crawl(b, dt);
    for (const b of this.brood.filter((x) => x.hp <= 0)) {
      b.target.remove(); this.brood.splice(this.brood.indexOf(b), 1); this.left--;
      this.host.float(b.x, b.y - 18, `${this.left} left`, '#d8b8ff'); Sfx.play('boing');
      this.wound(w, w.maxHp / BROOD + (this.left <= 0 ? w.maxHp : 0));
      if (w.dead) return;
    }
    if (this.next > 0 || !this.idle(w)) return;
    this.pick<() => void>([
      [3, () => { this.lunge(w, 1.05, { speed: 700, dmg: 48 }); this.next = 3.6; }],
      [2, () => { w.go('hold', 1.4); this.after(0.7, () => { this.fan(w, 7, 0.24, 210, 11, 28, 0xffd24a); Sfx.play('holy-chord'); }); this.next = 3.4; }],
      [2, () => { w.go('hold', 1.2); this.host.banner('RISE', '#ffd24a'); for (let i = 0; i < Math.min(4, this.left - this.brood.length); i++) this.after(0.2 + i * 0.15, () => { if (this.left > this.brood.length) this.hatch(); }); Sfx.play('roar'); this.next = 5; }],
    ])();
  }
  protected taken(w: Worm, _amount: number): number { if (w.hit <= 0) { w.hit = 0.3; Sfx.play('shield-block'); } return 0; }
  bars(): { k: number; color: number }[] { return [{ k: this.left / BROOD, color: 0xffd24a }]; }
  meter(): { k: number; label: string; color: number } | null { return { k: this.left / BROOD, label: `${this.left} OF ITS BROOD LEFT`, color: 0xb88af0 }; }
  aim(from: Pt): Pt | null { return [...this.brood].filter((b) => b.air <= 0).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0] ?? null; }
  ball(x: number, y: number, dmg: number): boolean { for (const b of this.brood) if (b.air <= 0 && Math.hypot(b.x - x, b.y - y) < 20) { b.hp -= dmg; b.hit = 1; return true; } return false; }
  private hatch(): void {
    // Up out of the sea and over the rail.
    const th = rnd(0, TAU), from = this.orbit(th, -20), to = this.host.deck.stand(from.x, from.y, 18), hp = this.hard ? 42 : 34;
    const b: Brood = { x: from.x, y: from.y, ang: 0, hp, hit: 0, wind: 0, rest: 0, seed: rnd(0, 9), air: 0.6, from: { ...from }, target: null as unknown as StrikeTarget };
    b.target = this.host.target({ x: to.x, y: to.y, r: 17, onStruck: (by, a) => { if (by === 'player' && b.air <= 0) { b.hp -= a; b.hit = 1; } } });
    this.brood.push(b); Sfx.play('splash');
  }
  private crawl(b: Brood, dt: number): void {
    const you = this.host.you, d = this.host.deck;
    b.hit = Math.max(0, b.hit - dt * 6);
    if (b.air > 0) {
      b.air -= dt;
      const to = d.stand(b.from.x, b.from.y, 18), k = clamp(1 - b.air / 0.6, 0, 1);
      b.x = b.from.x + (to.x - b.from.x) * k; b.y = b.from.y + (to.y - b.from.y) * k - Math.sin(k * Math.PI) * 46;
      b.target.moveTo(b.x, b.y); return;
    }
    const dist = Math.hypot(you.x - b.x, you.y - b.y);
    b.ang = Phaser.Math.Angle.RotateTo(b.ang, Math.atan2(you.y - b.y, you.x - b.x), dt * 6);
    b.rest -= dt;
    if (b.wind > 0) { b.wind += dt / 0.45; if (b.wind >= 1) { b.wind = 0; b.rest = 1.1; if (dist < 44) this.host.hurt(20 * this.dmg); } }
    else if (dist < 34 && b.rest <= 0) b.wind = 0.01;
    else {
      const v = b.rest > 0 ? -50 : 108;
      b.x += Math.cos(b.ang) * v * dt; b.y += Math.sin(b.ang) * v * dt;
    }
    // Room for each other.
    for (const o of this.brood) if (o !== b) { const dx = b.x - o.x, dy = b.y - o.y, q = Math.hypot(dx, dy) || 1; if (q < 28) { b.x += dx / q * 60 * dt; b.y += dy / q * 60 * dt; } }
    const p = d.stand(b.x, b.y, 12); b.x = p.x; b.y = p.y; b.target.moveTo(b.x, b.y);
  }
  protected finish(): void { this.clearBrood(); }
  clear(): void { super.clear(); this.clearBrood(); }
  private clearBrood(): void { for (const b of this.brood) b.target.remove(); this.brood = []; }
  protected drawExtra(g: G, t: number): void {
    for (const b of [...this.brood].sort((p, q) => p.y - q.y)) {
      drawWormling(g, b.x, b.y, b.ang, 12, t + b.seed, b.hit, b.wind);
    }
  }
}

// ── Gluttony ───────────────────────────────────────────────────────────

const MEAL = 8;
/** Hurt it enough before the belly bar runs out, or it eats. Acid takes the deck, and its breath pulls you in. */
class Gluttony extends SinFight {
  private w = this.add('gluttony', 14, 32, 1.35);
  private belly = MEAL;
  private fed = 0;
  private pull = 0;
  private bitten = false;
  private get need(): number { return this.w.maxHp * 0.05; }
  protected think(dt: number): void {
    const w = this.w;
    w.speed = 95;
    this.belly -= dt; w.fury = clamp(1 - this.belly / MEAL, 0, 1);
    if (this.belly <= 0) {
      if (this.fed < this.need) { const n = Math.min(w.maxHp - w.hp, w.maxHp * 0.09); w.hp += n; if (n > 0) this.host.float(w.head.x, w.head.y - 44, `+${Math.round(n)}`, '#9aff6a'); this.host.banner('IT EATS', '#b8f06a'); Sfx.play('heal'); w.gape = 1; }
      this.belly = MEAL; this.fed = 0;
    }
    if (this.pull > 0) {
      this.pull -= dt;
      const you = this.host.you, dx = w.head.x - you.x, dy = w.head.y - you.y, d = Math.hypot(dx, dy) || 1;
      this.host.drag(dx / d * 118 * dt, dy / d * 118 * dt);
      if (d < w.size * 1.5 + 34 && !this.bitten) { this.bitten = true; this.pull = 0; if (this.host.hurt(70 * this.dmg)) { const n = Math.min(w.maxHp - w.hp, w.maxHp * 0.04); w.hp += n; this.host.drag(-dx / d * 60, -dy / d * 60); } Sfx.play('claw'); }
    }
    if (this.next > 0 || !this.idle(w)) return;
    this.pick<() => void>([
      [4, () => { w.go('hold', 1.6); for (let i = 0; i < 4; i++) this.after(0.4 + i * 0.18, () => { const p = i ? this.near(150) : this.host.you; this.lob(p.x, p.y, 52, 9, 44, 0x9ae03a, 1.05); }); this.after(0.4, () => Sfx.play('acid-spray')); this.next = 3; }],
      [2.5, () => { w.go('hold', 3); this.bitten = false; this.host.banner('IT BREATHES IN', '#b8f06a'); this.after(0.7, () => { this.pull = 2.3; Sfx.play('gust'); }); this.next = 2; }],
      [2.5, () => { w.go('hold', 1.2); this.after(0.5, () => { this.fan(w, 6, 0.3, 200, 13, 30, 0xb8e84a); Sfx.play('acid-spray'); }); this.next = 2.2; }],
      [2, () => { this.lunge(w, 1.1, { speed: 560, rest: 2.6, dmg: 56 }); this.next = 1.6; }],
    ])();
  }
  protected wound(w: Worm, d: number): void { this.fed += d; super.wound(w, d); }
  meter(): { k: number; label: string; color: number } | null { const ok = this.fed >= this.need; return { k: this.belly / MEAL, label: ok ? 'TOO SORE TO EAT' : `HURT IT: ${Math.round(this.fed)} / ${Math.round(this.need)}`, color: ok ? 0x7affa0 : 0xffa03a }; }
  protected drawOver(g: G, t: number): void {
    if (this.pull <= 0) return;
    const h = this.w.head;
    for (let i = 0; i < 26; i++) { const k = 1 - (t * 1.5 + i / 26) % 1, a = i * 2.4 + t, r = 40 + k * 300; g.lineStyle(2, 0xe8ffc0, 0.5 * (1 - k)); g.lineBetween(h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, h.x + Math.cos(a + 0.12) * (r - 26), h.y + Math.sin(a + 0.12) * (r - 26)); }
  }
}

const KINDS: Record<Sin['id'], new (host: SinHost, sin: Sin, hard: boolean) => SinFight> = {
  wrath: Wrath, sloth: Sloth, envy: Envy, greed: Greed, lust: Lust, pride: Pride, gluttony: Gluttony,
};
export const startSin = (host: SinHost, sin: Sin, hard: boolean): SinFight => new KINDS[sin.id](host, sin, hard);
