import { Sfx } from '../../audio';
import { deed } from '../Deeds';
import { can } from '../Ladders';
import { xpAt } from '../Materials';
import { addMat, keep, matCount, SK } from '../Skills';
import { drawBar, drawGulper, type GulpKind } from './GulperArt';
import { flotsam, gulperLoot, halfAgain, leviLoot, moreGulpers, wreckDef, type WreckKind, wreckXp } from './Haul';
import { clamp, type Dot, type Foe, type G, gap, type Pt, type Sea, type SeaPart, TAU, turnTo, wrap } from './Parts';
import { SEA_H, SEA_W, seaAt, SIDE_SEAS, tierAt } from './Waters';
import type { Wreck } from './Wrecks';

/**
 * Gulpers. They go after whatever floats and swell with it, and give it all back, and half again, when they burst. Later ones come back
 * at the ship, eat wrecks, and, when the wreck was big enough, turn into Leviathans.
 */

type Mode = 'roam' | 'seek' | 'chum' | 'tell' | 'charge' | 'dazed' | 'wave' | 'suck' | 'spit' | 'rest';
export interface Gulper extends Pt {
  id: string; kind: GulpKind; a: number; r: number; hp: number; max: number; tier: number; seed: number;
  ate: string[]; mode: Mode; until: number; mouth: number; flash: number; wreck?: WreckKind; goal?: Pt;
  /** When it last hurt the ship, or was last shown to. */
  bit: number; shown: number; next: number; took: number; lock: number;
  guards?: string; gone?: true;
}
interface Ring extends Pt { r: number; gapAt: number; hit: boolean }

const CHUM_REST = 2.5;

export class Gulpers implements SeaPart {
  list: Gulper[] = [];
  private rings: Ring[] = [];
  private bait: { x: number; y: number; t: number } | null = null;
  private baited = 0;
  private n = 0;

  constructor(private s: Sea) {
    const r = s.rng(37), here = (x: number, y: number, kind: GulpKind, o: Partial<Gulper> = {}): void => { if (s.clear(x, y, 140) && Math.hypot(x - s.x, y - s.y) > 700) this.add(x, y, kind, o); };
    if (can('gulp')) {
      const kinds = (): GulpKind => (can('gulp-ram') && r() < 0.35 ? 'ram' : 'gulp');
      for (let i = 0, n = Math.round(20 * moreGulpers()); i < n; i++) here(r() * SEA_W, r() * SEA_H, kinds());
      for (const q of SIDE_SEAS) for (let i = 0; i < Math.round(4 * moreGulpers()); i++) here(q.box.x0 + r() * (q.box.x1 - q.box.x0), q.box.y0 + r() * (q.box.y1 - q.box.y0), kinds());
    }
    // Treasure ships and the King's Fleet are kept by something.
    for (const w of s.wrecks.list) if ((w.kind === 'gold' || w.kind === 'king') && !w.mirage && can(wreckDef(w.kind).rung)) this.add(w.x + 150, w.y, 'guard', { guards: w.id, r: w.kind === 'king' ? 58 : 46 });
    if (can('gulp-old') && !s.done.has('old')) { const b = SIDE_SEAS.find((q) => q.id === 'dark')!.box; this.add(b.x0 + 1100, b.y1 - 900, 'old', { id: 'old' }); }
    this.list = this.list.filter((g) => !s.done.has(g.id));
  }

  private add(x: number, y: number, kind: GulpKind, o: Partial<Gulper> = {}): Gulper {
    const t = kind === 'old' ? 5 : tierAt(x, y), r = o.r ?? { gulp: 28, ram: 32, guard: 46, wraith: 34, levi: 128, old: 168 }[kind], max = { gulp: 6 + t * 3, ram: 9 + t * 4, guard: 26 + t * 5, wraith: 12, levi: 200, old: 480 }[kind];
    const g: Gulper = { id: o.id ?? `gu${this.n++}`, kind, x, y, a: Math.random() * TAU, r, hp: max, max, tier: t, seed: Math.floor(Math.random() * 99), ate: [], mode: 'roam', until: 0, mouth: 0, flash: 0, bit: -9, shown: -99, next: 3, took: 0, lock: 0, ...o };
    this.list.push(g);
    return g;
  }
  /** What a mirage was hiding. */
  wraith(x: number, y: number): void { this.add(x, y, 'wraith', { mode: 'roam' }); }
  guarding(w: Wreck): boolean { return this.list.some((g) => g.guards === w.id); }
  private big(g: Gulper): boolean { return g.kind === 'levi' || g.kind === 'old'; }

  // ── Chum ─────────────────────────────────────────────────────────────

  throwChum(): void {
    const s = this.s;
    if (!can('gulp-bait')) { s.say(['Chum needs Seafaring 22'], '#ffd9a0'); return; }
    if (this.bait || s.t < this.baited) return;
    if (!matCount('chum')) { s.say(['No Chum. Any workbench makes it from Barnacle Salt'], '#ffd9a0'); Sfx.play('ui-denied'); return; }
    addMat('chum', -1);
    const a = s.heading + Math.PI * 0.5 * (Math.random() < 0.5 ? 1 : -1);
    this.bait = { x: s.x + Math.cos(a) * 190, y: s.y + Math.sin(a) * 190, t: 16 }; this.baited = s.t + CHUM_REST;
    Sfx.play('splash'); s.spray(this.bait.x, this.bait.y, 20, 0xe08a7a, 150);
    // The nearest comes. If there is none near, one comes up that nobody had seen.
    const near = this.list.filter((g) => !this.big(g) && !g.guards && gap(g, this.bait!) < 1300).sort((p, q) => gap(p, this.bait!) - gap(q, this.bait!))[0]
      ?? this.add(this.bait.x + Math.cos(a) * 640, this.bait.y + Math.sin(a) * 640, can('gulp-ram') && Math.random() < 0.3 ? 'ram' : 'gulp');
    if (near.ate.length < 2) near.ate.push(...flotsam(near.tier), ...flotsam(near.tier));
    near.mode = 'chum'; near.until = s.t + 18;
  }

  // ── Each frame ───────────────────────────────────────────────────────

  step(dt: number): void {
    const s = this.s;
    if (this.bait && (this.bait.t -= dt) <= 0) this.bait = null;
    for (const g of this.list) {
      g.flash = Math.max(0, g.flash - dt * 5);
      const d = gap(g, s);
      if (d > 1500) { if (d < 2600 && Math.random() < dt * 0.25) this.graze(g); continue; }
      if (this.big(g)) this.giant(g, dt, d); else this.live(g, dt, d);
      if (d < g.r * 0.8 + s.deck.halfBeam && s.t - g.bit > 2 && g.mode !== 'dazed' && !s.ghostly) { g.bit = s.t; g.mouth = 1; s.hit(this.big(g) ? 3 : g.kind === 'guard' || g.kind === 'ram' ? 2 : 1); this.shove(g); }
    }
    for (const w of this.rings) {
      w.r += 250 * dt;
      const d = gap(w, s), a = Math.atan2(s.y - w.y, s.x - w.x);
      if (!w.hit && Math.abs(d - w.r) < 26) { w.hit = true; if (Math.abs(wrap(a - w.gapAt)) > 0.5 && !s.ghostly) s.hit(1); }
    }
    this.rings = this.rings.filter((w) => w.r < 620);
    this.list = this.list.filter((g) => !g.gone);
  }

  private shove(g: Gulper): void { const s = this.s, a = Math.atan2(s.y - g.y, s.x - g.x); s.x += Math.cos(a) * 26; s.y += Math.sin(a) * 26; }
  /** Far off, they still eat: what was not picked up is somewhere. */
  private graze(g: Gulper): void { if (!this.big(g) && g.ate.length < 14) { g.ate.push(...flotsam(g.tier)); this.swell(g); } }
  private swell(g: Gulper): void { if (g.guards) return; g.r = Math.min(64, g.r + 2.2); g.hp += 1; g.max += 1; }

  private go(g: Gulper, p: Pt, v: number, dt: number, turn = 1.9): void {
    g.a = turnTo(g.a, Math.atan2(p.y - g.y, p.x - g.x), turn * dt);
    const nx = g.x + Math.cos(g.a) * v * dt, ny = g.y + Math.sin(g.a) * v * dt;
    if (this.s.clear(nx, ny, g.r * 0.6)) { g.x = nx; g.y = ny; } else { g.a += 2.4 * dt; g.goal = undefined; }
  }

  private live(g: Gulper, dt: number, d: number): void {
    const s = this.s, t = s.t;
    if (g.mode === 'dazed' || g.mode === 'rest') { g.mouth = Math.max(0, g.mouth - dt * 2); if (t > g.until) g.mode = 'roam'; return; }
    if (g.mode === 'tell') {
      g.a = turnTo(g.a, Math.atan2(s.y - g.y, s.x - g.x), (t < g.until - 0.35 ? 3 : 0) * dt); g.mouth = 0.2; g.lock = g.a;
      g.x -= Math.cos(g.a) * 26 * dt; g.y -= Math.sin(g.a) * 26 * dt;
      if (t > g.until) { g.mode = 'charge'; g.until = t + 1.25; Sfx.play('dash'); }
      return;
    }
    if (g.mode === 'charge') {
      const nx = g.x + Math.cos(g.lock) * 430 * dt, ny = g.y + Math.sin(g.lock) * 430 * dt, rock = s.things.find((h) => !h.gone && (h.kind === 'rock' || h.kind === 'reef') && Math.hypot(h.x - nx, h.y - ny) < h.r + g.r * 0.6);
      if (rock) { s.smash(rock); this.hurt(g, 6); }
      if (rock || !s.clear(nx, ny, 10) || t > g.until) { g.mode = 'dazed'; g.until = t + (rock ? 4 : 2.6); Sfx.play(rock ? 'stone-slam' : 'splash'); return; }
      g.x = nx; g.y = ny;
      return;
    }
    if (g.mode === 'chum') {
      if (!this.bait) { g.mode = t > g.until ? 'roam' : 'rest'; g.until = t + 1; return; }
      const q = gap(g, this.bait);
      if (q > 16) { this.go(g, this.bait, 165, dt, 3.5); g.mouth = clamp(1.5 - q / 200, 0, 1); } else { g.mouth = 0.6 + 0.4 * Math.sin(t * 9); if (Math.random() < dt * 3) s.spray(g.x, g.y, 4, 0xe08a7a, 80); }
      return;
    }
    const mad = (g.kind === 'ram' || g.kind === 'guard' || g.kind === 'wraith') && d < (g.kind === 'wraith' ? 700 : 430) && !s.ghostly;
    if (mad && t > g.next) { g.mode = 'tell'; g.until = t + (g.kind === 'guard' ? 1.05 : 0.9); g.next = t + 5.5; Sfx.play('roar', { rate: 1.5, volume: 0.45 }); return; }
    if (g.guards) { const w = s.wrecks.list.find((q) => q.id === g.guards); if (!w || w.gone) { g.guards = undefined; return; } const a = Math.atan2(g.y - w.y, g.x - w.x) + 0.5; this.go(g, { x: w.x + Math.cos(a) * 170, y: w.y + Math.sin(a) * 170 }, 72, dt); return; }
    // Hurt, it makes off; otherwise it goes for the nearest thing adrift, or for a wreck.
    if (g.hp < g.max * 0.55 && g.kind === 'gulp' && d < 420) { this.go(g, { x: g.x * 2 - s.x, y: g.y * 2 - s.y }, 96, dt); g.mouth = Math.max(0, g.mouth - dt * 3); return; }
    const food = s.things.filter((h) => !h.gone && (h.kind === 'crate' || h.kind === 'barrel') && Math.hypot(h.x - g.x, h.y - g.y) < 620).sort((p, q) => gap(p, g) - gap(q, g))[0];
    if (food) {
      const q = gap(food, g);
      g.mode = 'seek'; g.mouth = clamp(1.7 - q / 90, 0, 1); this.go(g, food, 78, dt, 2.6);
      if (q < g.r * 0.95) { food.gone = true; g.ate.push(...(food.tokens ?? flotsam(g.tier))); this.swell(g); g.mode = 'rest'; g.until = t + 0.9; if (s.inView(g.x, g.y, 0)) Sfx.play('bubble'); }
      return;
    }
    const wreck = can('gulp-wreck') && g.seed % 3 === 0 && !g.wreck ? s.wrecks.list.filter((w) => !w.gone && !w.ice && !w.mirage && !w.hourly && w.kind !== 'king' && w.kind !== 'ghost' && !this.guarding(w) && gap(w, g) < 1100).sort((p, q) => gap(p, g) - gap(q, g))[0] : undefined;
    if (wreck && !s.anchored) { this.go(g, wreck, 70, dt); g.mouth = clamp(1.6 - gap(wreck, g) / 160, 0, 1); if (gap(wreck, g) < 40) this.eatWreck(g, wreck); return; }
    if (!g.goal || gap(g, g.goal) < 60) { const a = Math.random() * TAU; g.goal = { x: g.x + Math.cos(a) * 420, y: g.y + Math.sin(a) * 420 }; if (seaAt(g.goal.x, g.goal.y)?.id !== seaAt(g.x, g.y)?.id) g.goal = undefined; }
    g.mode = 'roam'; g.mouth = Math.max(0, g.mouth - dt * 2);
    if (g.goal) this.go(g, g.goal, 44, dt, 1);
  }

  private eatWreck(g: Gulper, w: Wreck): void {
    const s = this.s, near = s.inView(w.x, w.y, 300);
    g.ate.push(...s.wrecks.swallow(w)); g.wreck = w.kind;
    if (near) { Sfx.play('roar'); s.cameras.main.shake(260, 0.006); s.spray(w.x, w.y, 50, 0xdff6ff, 260); }
    // A ship and not a boat: what swallowed it is not a Gulper any more.
    if (w.kind !== 'small' && can('gulp-levi')) { g.kind = 'levi'; g.r = 128; g.hp = g.max = 200; g.mode = 'roam'; g.next = s.t + 3; if (near || gap(g, s) < 1600) s.say(['A Leviathan'], '#ffb07a'); Sfx.play('boss-phase'); } else { g.r += 22; g.max += 14; g.hp += 14; if (near) s.say(['It ate the wreck. It is worth one now'], '#ffe08a'); }
    g.mode = g.kind === 'levi' ? 'roam' : 'rest'; g.until = s.t + 1.5;
  }

  /** A Leviathan: rings with a way through, a pull toward its mouth, and a rain of what it could not keep down. */
  private giant(g: Gulper, dt: number, d: number): void {
    const s = this.s, t = s.t;
    if (d > 900) { if (!g.goal || gap(g, g.goal) < 90) g.goal = { x: g.x + (Math.random() - 0.5) * 900, y: g.y + (Math.random() - 0.5) * 900 }; this.go(g, g.goal, 30, dt, 0.5); g.mouth = Math.max(0, g.mouth - dt); return; }
    if (t - g.shown > 30) { s.say([g.kind === 'old' ? 'THE OLD LEVIATHAN' : 'A Leviathan'], '#ffb07a'); Sfx.play('boss-intro'); s.cameras.main.shake(500, 0.006); g.next = t + 2; }
    g.shown = t;
    if (g.mode === 'dazed') { g.mouth = 0.35; if (t > g.until) { g.mode = 'roam'; g.next = t + 1.2; } return; }
    if (g.mode === 'suck') {
      g.a = turnTo(g.a, Math.atan2(s.y - g.y, s.x - g.x), 1.4 * dt); g.mouth = 1;
      if (!s.ghostly) { const k = (g.kind === 'old' ? 175 : 140) * clamp(1.5 - d / 900, 0.3, 1); s.push.x += (g.x - s.x) / d * k; s.push.y += (g.y - s.y) / d * k; }
      for (const h of s.things) if (!h.gone && Math.hypot(h.x - g.x, h.y - g.y) < 620) { const q = Math.hypot(h.x - g.x, h.y - g.y) || 1; h.x += (g.x - h.x) / q * 170 * dt; h.y += (g.y - h.y) / q * 170 * dt; if (q < g.r * 0.8) { h.gone = true; if (h.kind === 'mine' || h.kind === 'rock') { this.hurt(g, 8); this.choke(g); return; } g.ate.push(...flotsam(g.tier)); } }
      if (this.bait && gap(this.bait, g) < 560) { this.bait = null; this.choke(g); return; }
      if (g.took > (g.kind === 'old' ? 22 : 14)) { this.choke(g); return; }
      if (t > g.until) { g.mode = 'roam'; g.next = t + 2.4; }
      return;
    }
    if (g.mode === 'spit' || g.mode === 'wave') {
      g.mouth = g.mode === 'spit' ? 0.9 : 0.2;
      if (t < g.until) return;
      if (g.mode === 'wave') { for (let i = 0; i < (g.kind === 'old' ? 2 : 1); i++) this.rings.push({ x: g.x, y: g.y, r: g.r * 0.8 - i * 150, gapAt: Math.atan2(s.y - g.y, s.x - g.x) + (Math.random() - 0.5) * 2.2, hit: false }); Sfx.play('geyser'); s.cameras.main.shake(220, 0.005); } else { for (let i = 0; i < (g.kind === 'old' ? 8 : 5); i++) s.weather.strike(s.x + Math.cos(s.heading) * s.v * 1.2 + (Math.random() - 0.5) * 340, s.y + Math.sin(s.heading) * s.v * 1.2 + (Math.random() - 0.5) * 340, 54, 1.15 + i * 0.16, 'spit'); Sfx.play('mortar-launch'); }
      g.mode = 'roam'; g.next = t + (g.hp < g.max * 0.4 ? 1.6 : 2.8);
      return;
    }
    g.mouth = Math.max(0.1, g.mouth - dt); this.go(g, s, d > 330 ? 46 : 16, dt, 0.7);
    if (t < g.next) return;
    const pick = Math.random(); g.took = 0;
    if (pick < 0.36) { g.mode = 'wave'; g.until = t + 0.8; Sfx.play('quake', { volume: 0.7 }); } else if (pick < 0.7) { g.mode = 'suck'; g.until = t + 4.2; Sfx.play('roar'); s.say(['It is drinking the sea. Hit it, or give it something else'], '#ffd9a0'); } else { g.mode = 'spit'; g.until = t + 0.7; Sfx.play('slime-splat'); }
  }
  private choke(g: Gulper): void { g.mode = 'dazed'; g.until = this.s.t + 3.4; Sfx.play('status-stun'); this.s.spray(g.x, g.y, 30, 0xffe08a, 260); this.s.cameras.main.shake(200, 0.006); }

  // ── Hurting one ──────────────────────────────────────────────────────

  hurt(g: Gulper, n: number): void {
    const s = this.s, soft = g.mode === 'dazed' || g.mode === 'chum' ? 2 : 1;
    if (g.gone) return;
    g.hp -= n * soft; g.took += n; g.flash = 1;
    if (g.kind === 'ram' && g.mode === 'roam') g.next = Math.min(g.next, s.t + 0.6);
    if (g.hp > 0) { Sfx.play('hit-medium', { volume: 0.6 }); return; }
    this.burst(g);
  }

  private burst(g: Gulper): void {
    const s = this.s, big = this.big(g), isle = s.isleNear();
    g.gone = true; s.done.add(g.id);
    Sfx.play(big ? 'explosion-large' : 'explosion-medium'); Sfx.play('geyser');
    s.cameras.main.shake(big ? 700 : 220, big ? 0.014 : 0.006); if (big) s.cameras.main.flash(260, 255, 250, 220);
    s.spray(g.x, g.y, big ? 90 : 36, 0xdff6ff, big ? 420 : 260); s.spray(g.x, g.y, big ? 40 : 16, 0xffc07a, big ? 300 : 180);
    const loot = [...halfAgain(g.ate), ...(big ? leviLoot(g.kind === 'old') : gulperLoot(g.tier, g.r > 50 || !!g.guards || !!g.wreck))];
    s.award(loot, g.x, g.y, { xp: xpAt(g.tier, big ? (g.kind === 'old' ? 260 : 140) : g.guards ? 40 : g.kind === 'ram' ? 32 : 24) + (g.wreck ? wreckXp(g.wreck) : 0) });
    const k = SK(); k.n.bounty = (k.n.bounty ?? 0) + (big ? 5 : 1); keep();
    s.say([big ? `${g.kind === 'old' ? 'The Old Leviathan' : 'Leviathan'}: sunk` : `Gulper burst: ${g.ate.length ? 'everything it ate, and half again' : 'it was empty'}`, ...(big ? deed('leviathan', 1, isle) : []), ...deed('gulper', 1, isle)], '#9dffb0');
  }

  foes(): Foe[] {
    const s = this.s;
    return this.list.filter((g) => !g.gone && gap(g, s) < 470 + g.r).map((g) => ({ x: g.x, y: g.y, r: g.r, worry: gap(g, s) * 0.3 - g.r, hit: (n) => this.hurt(g, n) }));
  }

  under(g: G, t: number): void {
    const s = this.s;
    if (this.bait) { const b = this.bait; for (let i = 0; i < 9; i++) { const a = i * 2.4 + t * 0.4, q = 8 + i * 5; g.fillStyle(i % 2 ? 0xd06a5a : 0xf0a08a, 0.75); g.fillEllipse(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q * 0.7, 9, 5); } g.fillStyle(0xc0503a, 0.2); g.fillEllipse(b.x, b.y, 130, 90); }
    for (const w of this.rings) { if (w.r < 10) continue; for (let i = 0; i < 64; i++) { const a = i / 64 * TAU; if (Math.abs(wrap(a - w.gapAt)) < 0.5) continue; g.fillStyle(i % 2 ? 0xffffff : 0x9ae0ff, 0.75 * clamp(1.4 - w.r / 500, 0, 1)); g.fillEllipse(w.x + Math.cos(a) * w.r, w.y + Math.sin(a) * w.r, 22, 15); } }
    for (const q of this.list) {
      if (!s.inView(q.x, q.y, q.r * 3)) continue;
      if (q.mode === 'tell') { const k = clamp(1 - (q.until - t) / 0.9, 0, 1); g.lineStyle(q.r * 1.5, 0xff5a4a, 0.1 + 0.18 * k); g.lineBetween(q.x, q.y, q.x + Math.cos(q.a) * 470 * k, q.y + Math.sin(q.a) * 470 * k); }
      if (q.mode === 'suck') for (let i = 0; i < 5; i++) { const k = 1 - ((t * 0.8 + i / 5) % 1); g.lineStyle(4, 0xbfeaff, 0.4 * (1 - k)); g.beginPath(); g.arc(q.x, q.y, q.r + k * 420, q.a - 0.6, q.a + 0.6); g.strokePath(); }
      if (q.mode === 'wave') { g.lineStyle(8, 0xffffff, 0.35 + 0.3 * Math.sin(t * 20)); g.strokeCircle(q.x, q.y, q.r * 1.25); }
      drawGulper(g, { x: q.x, y: q.y, a: q.a, r: q.r, kind: q.kind, t, seed: q.seed, mouth: q.mouth, flash: q.flash, dazed: q.mode === 'dazed', angry: q.kind !== 'gulp' || q.hp < q.max * 0.6, wreck: q.wreck, charge: q.mode === 'charge' ? 1 : 0 });
      if (q.hp < q.max && !this.big(q)) drawBar(g, q.x, q.y - q.r - 16, Math.min(90, q.r * 1.6), q.hp / q.max, q.mode === 'dazed' || q.mode === 'chum' ? 0xffe08a : 0xff6a5a);
    }
  }
  hud(g: G): void {
    const b = this.list.find((q) => this.big(q) && gap(q, this.s) < 900);
    if (!b) return;
    g.fillStyle(0x0a1622, 0.9); g.fillRoundedRect(250, 14, 460, 30, 8); g.fillStyle(0x3a1a20, 1); g.fillRoundedRect(258, 30, 444, 8, 3); g.fillStyle(b.mode === 'dazed' ? 0xffe08a : 0xff5a4a, 1); g.fillRect(258, 30, 444 * clamp(b.hp / b.max, 0, 1), 8);
    this.s.bossText(b.kind === 'old' ? 'THE OLD LEVIATHAN' : 'LEVIATHAN');
  }
  dots(): Dot[] { return this.list.map((g) => ({ x: g.x, y: g.y, kind: 'gulper', color: this.big(g) ? 0xff5a4a : 0x7ac8e8, name: this.big(g) ? (g.kind === 'old' ? 'The Old Leviathan' : 'Leviathan') : g.wreck ? 'Gulper with a wreck in it' : 'Gulper', far: g.kind === 'old' ? 3200 : this.big(g) ? 2600 : 1200 })); }
}
