import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { GRAFT_HP_MULT, graftBoost, graftDamageMult, graftStacks, GRAFT_MAX_STACKS } from '../../combat/SummonGraft';
import type { Owner } from './KitModule';
import { type AuthorityColorFn, drawHelicopter } from './AuthorityVisuals';
import { type CopKind, type VehicleKind, VEHICLE, copRadius, drawAngry, drawCop, drawStars, drawVehicle, finish } from './AuthorityUpgradeVisuals';

/**
 * Rap Sheet, Authority's mastery passive: what an enemy is wanted for, and who turns up because of it.
 *
 * Every offence puts heat on the enemy who did it. Heat is stars, one to five, and the worst star on the field is the
 * level the precinct answers: beat cops on foot, then a squad car, then a SWAT van, then a helicopter, then armour.
 * Keep quiet and the heat comes off; at no stars they all go home.
 *
 * The side that owns the officers decides their health and their hits. Its machine sends the whole precinct as a
 * snapshot (`wire` / `hear`), and the other one runs the same officers between snapshots so they move smoothly.
 */
export interface PrecinctHost {
  readonly now: number;
  readonly bounds: Phaser.Geom.Rectangle;
  simulates(owner: Owner): boolean;
  targetsOf(owner: Owner): Fighter[];
  bodyR(f: Fighter): number;
  hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number, fromKit?: boolean): void;
  shoot(owner: Owner, x: number, y: number, ang: number, speed: number, dmg: number, ms: number): void;
  sfx(owner: Owner, name: string, x: number, rate?: number, volume?: number): void;
  relay(owner: Owner, id: string): void;
  col(owner: Owner): AuthorityColorFn;
  edgePoint(): { x: number; y: number };
  /** Embolden, for everything on foot. */
  rageSpeed: number;
}

interface CopStats { hp: number; speed: number; reach: number; every: number; dmg: number; burst: number; gap: number; spread: number; bullet: number; /** Share of a hit it takes. */ armour: number }
export const COPS: Record<CopKind, CopStats> = {
  beat: { hp: 32, speed: 112, reach: 210, every: 1300, dmg: 4, burst: 1, gap: 0, spread: 0.12, bullet: 560, armour: 1 },
  swat: { hp: 60, speed: 104, reach: 250, every: 1700, dmg: 3, burst: 3, gap: 110, spread: 0.1, bullet: 640, armour: 1 },
  heavy: { hp: 150, speed: 62, reach: 230, every: 3000, dmg: 2, burst: 12, gap: 70, spread: 0.3, bullet: 600, armour: 0.6 },
  heli: { hp: 90, speed: 170, reach: 260, every: 2700, dmg: 3, burst: 5, gap: 80, spread: 0.16, bullet: 700, armour: 1 },
};
/** Who answers each wanted level. */
export const ROSTER: Record<CopKind, number>[] = [
  { beat: 0, swat: 0, heli: 0, heavy: 0 },
  { beat: 1, swat: 0, heli: 0, heavy: 0 },
  { beat: 2, swat: 0, heli: 0, heavy: 0 },
  { beat: 2, swat: 2, heli: 0, heavy: 0 },
  { beat: 2, swat: 2, heli: 1, heavy: 0 },
  { beat: 2, swat: 2, heli: 1, heavy: 1 },
];
/** Heat for each star: every one takes longer to earn than the last. */
export const STAR_HEAT = [2, 5, 9, 14, 20];
const HEAT_MAX = 24;
/** What each offence is worth, and how soon the same kind counts again. */
export const OFFENCE = { assault: 1, riot: 1, officer: 1, gas: 1.5, ultimate: 4, killing: 2 } as const;
export type Offence = keyof typeof OFFENCE;
const OFFENCE_GAP_MS = 800;
/** Keep your head down this long and the heat starts to come off. */
const COOL_AFTER_MS = 6000;
const COOL_PER_S = 1;
/** The precinct's own level falls a star at a time, so finishing off one wanted enemy does not send everyone home. */
const LEVEL_HOLD_MS = 4000;
const DISPATCH_MS = 2600;
const FADE_MS = 400;
const VEHICLE_SPEED = 430;
const VEHICLE_STOP_MS = 700;
const RAM_DMG = 12;
const MAX_COPS = 10;

export interface Cop {
  id: number; owner: Owner; kind: CopKind; x: number; y: number; hp: number; maxHp: number; facing: number;
  target: Fighter | null; retargetAt: number; nextAttack: number; burstLeft: number; burstNext: number; attackAt: number;
  stunUntil: number; rageUntil: number; born: number; seed: number; walkT: number; hitAt: number; diedAt: number;
  /** Grafted over by Splice: it stays whatever the wanted level is. */
  turned: boolean;
}
interface Unit { owner: Owner; kind: VehicleKind; x: number; y: number; ang: number; stopX: number; stopAt: number; drops: CopKind[]; hit: Set<Fighter>; born: number; out: boolean }
interface Heat { v: number; lastAt: number; stars: number; popAt: number; seen: Map<Offence, number> }

export const starsFor = (heat: number): number => STAR_HEAT.filter((h) => heat >= h).length;

export class AuthorityPrecinct {
  cops: Cop[] = [];
  private units: Unit[] = [];
  private heat: Record<Owner, Map<Fighter, Heat>> = { player: new Map(), npc: new Map() };
  private level: Record<Owner, { stars: number; fallAt: number; dispatchAt: number }> = { player: { stars: 0, fallAt: 0, dispatchAt: 0 }, npc: { stars: 0, fallAt: 0, dispatchAt: 0 } };
  private nextId = 1;
  private told = '';

  constructor(private h: PrecinctHost) {}

  reset(): void {
    this.cops = []; this.units = []; this.nextId = 1; this.told = '';
    this.heat = { player: new Map(), npc: new Map() };
    this.level = { player: { stars: 0, fallAt: 0, dispatchAt: 0 }, npc: { stars: 0, fallAt: 0, dispatchAt: 0 } };
  }

  get busy(): boolean { return !!(this.cops.length || this.units.length || this.heat.player.size || this.heat.npc.size); }
  live(): Cop[] { return this.cops.filter((c) => !c.diedAt); }
  starsOn(owner: Owner, f: Fighter): number { return this.heat[owner].get(f)?.stars ?? 0; }
  levelOf(owner: Owner): number { return this.level[owner].stars; }

  /** `f` broke the law in front of `owner`. Only the owner's machine keeps the sheet. */
  offend(owner: Owner, f: Fighter, what: Offence): void {
    if (!this.h.simulates(owner)) return;
    const now = this.h.now;
    let e = this.heat[owner].get(f);
    if (!e) this.heat[owner].set(f, (e = { v: 0, lastAt: now, stars: 0, popAt: 0, seen: new Map() }));
    if (now - (e.seen.get(what) ?? -1e9) < OFFENCE_GAP_MS) return;
    e.seen.set(what, now);
    e.lastAt = now;
    e.v = Math.min(HEAT_MAX, e.v + OFFENCE[what]);
    this.restar(owner, f, e);
  }

  private restar(owner: Owner, f: Fighter, e: Heat): void {
    const n = starsFor(e.v);
    if (n > e.stars) { e.popAt = this.h.now; this.h.sfx(owner, n >= 3 ? 'train-horn' : 'whistle', f.x, 1.25, 0.3); }
    e.stars = n;
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  update(dt: number, working: (o: Owner) => boolean): void {
    const now = this.h.now;
    for (const owner of ['player', 'npc'] as const) this.tickHeat(owner, dt, working(owner));
    this.tickUnits(dt);
    for (const c of this.live()) this.tickCop(c, dt);
    this.cops = this.cops.filter((c) => !c.diedAt || now - c.diedAt < FADE_MS);
  }

  private tickHeat(owner: Owner, dt: number, working: boolean): void {
    const now = this.h.now, map = this.heat[owner], lv = this.level[owner], decides = this.h.simulates(owner);
    for (const [f, e] of map) {
      if (!f.active || f.hp <= 0 || !working) { map.delete(f); continue; }
      if (decides && now - e.lastAt > COOL_AFTER_MS) e.v = Math.max(0, e.v - COOL_PER_S * dt);
      if (decides) this.restar(owner, f, e);
      if (e.v <= 0) map.delete(f);
    }
    const worst = Math.max(0, ...[...map.values()].map((e) => e.stars));
    if (worst >= lv.stars) { lv.stars = worst; lv.fallAt = now + LEVEL_HOLD_MS; } else if (now >= lv.fallAt || !working) { lv.stars = working ? lv.stars - 1 : 0; lv.fallAt = now + LEVEL_HOLD_MS; }
    if (!decides) return;
    const mine = this.live().filter((c) => c.owner === owner && !c.turned);
    if (!lv.stars) { for (const c of mine) c.diedAt = now; this.units = this.units.filter((u) => u.owner !== owner || u.out); return; }
    if (now < lv.dispatchAt || !this.h.targetsOf(owner).length) return;
    lv.dispatchAt = now + DISPATCH_MS;
    this.dispatch(owner, lv.stars, mine);
  }

  /** Send whoever this level is short of: one lot at a time. */
  private dispatch(owner: Owner, stars: number, mine: Cop[]): void {
    const coming = this.units.filter((u) => u.owner === owner).flatMap((u) => u.drops);
    const short = (k: CopKind): number => ROSTER[stars][k] - mine.filter((c) => c.kind === k).length - coming.filter((d) => d === k).length;
    if (mine.length + coming.length >= MAX_COPS) return;
    const armour: CopKind[] = [...Array(Math.max(0, short('swat'))).fill('swat'), ...Array(Math.max(0, short('heavy'))).fill('heavy')];
    if (short('heli') > 0) {
      const b = this.h.bounds, left = Math.random() < 0.5;
      this.add(owner, 'heli', left ? b.left - 90 : b.right + 90, b.top + 40 + Math.random() * b.height * 0.5);
      this.h.sfx(owner, 'engine', b.centerX, 0.5, 0.4);
    } else if (armour.length) this.drive(owner, 'van', armour);
    else if (short('beat') > 0) {
      if (stars >= 2) this.drive(owner, 'car', Array(short('beat')).fill('beat'));
      else { const p = this.h.edgePoint(); this.add(owner, 'beat', p.x, p.y); }
    }
  }

  private add(owner: Owner, kind: CopKind, x: number, y: number, id = this.nextId++): Cop {
    const st = COPS[kind], now = this.h.now;
    const c: Cop = {
      id, owner, kind, x, y, hp: st.hp, maxHp: st.hp, facing: 0, target: null, retargetAt: 0, nextAttack: now + 600 + Math.random() * 500, burstLeft: 0, burstNext: 0,
      attackAt: -1e9, stunUntil: 0, rageUntil: 0, born: now, seed: Math.random() * 1000, walkT: Math.random() * 3, hitAt: -1e9, diedAt: 0, turned: false,
    };
    this.cops.push(c);
    return c;
  }

  // ── Cars and vans ──────────────────────────────────────────────────────────

  /** A vehicle from whichever side is farther from the wanted: in, doors open, out again. */
  private drive(owner: Owner, kind: VehicleKind, drops: CopKind[]): void {
    const b = this.h.bounds, tg = this.h.targetsOf(owner)[0], fromLeft = tg.x > b.centerX;
    const y = Phaser.Math.Clamp(b.top + 50 + Math.random() * (b.height - 100), b.top + 30, b.bottom - 30);
    this.arrive(owner, kind, fromLeft ? b.left - 60 : b.right + 60, y, fromLeft ? 0 : Math.PI, drops);
  }

  private arrive(owner: Owner, kind: VehicleKind, x: number, y: number, ang: number, drops: CopKind[]): void {
    const b = this.h.bounds;
    this.units.push({ owner, kind, x, y, ang, stopX: ang === 0 ? b.left + 95 : b.right - 95, stopAt: 0, drops, hit: new Set(), born: this.h.now, out: false });
    this.h.sfx(owner, 'engine', x, 1.1, 0.45);
    this.h.relay(owner, `ath-un:${kind},${Math.round(x)},${Math.round(y)},${ang === 0 ? 1 : -1}`);
  }

  private tickUnits(dt: number): void {
    const now = this.h.now, b = this.h.bounds;
    for (const u of this.units) {
      const d = u.ang === 0 ? 1 : -1;
      if (!u.stopAt) {
        const left = Math.abs(u.stopX - u.x);
        u.x += d * Math.min(left, Math.max(60, Math.min(VEHICLE_SPEED, left * 7)) * dt);
        const [hl, hw] = VEHICLE[u.kind];
        for (const f of this.h.targetsOf(u.owner)) {
          const r = this.h.bodyR(f);
          if (left < 30 || u.hit.has(f) || Math.abs(f.x - u.x) > hl + r || Math.abs(f.y - u.y) > hw + r) continue;
          u.hit.add(f);
          this.h.hurt(u.owner, f, RAM_DMG, u.x, u.y);
          this.h.sfx(u.owner, 'hit-heavy', f.x, 0.8, 0.5);
        }
        if (left < 2) {
          u.stopAt = now;
          this.h.sfx(u.owner, 'clang', u.x, 0.8, 0.3);
          if (this.h.simulates(u.owner)) u.drops.forEach((k, i) => this.add(u.owner, k, u.x - d * 8, u.y + (i % 2 ? 34 : -34) + (i > 1 ? 16 : 0)));
          u.drops = [];
        }
      } else if (now - u.stopAt > VEHICLE_STOP_MS) { u.out = true; u.x -= d * Math.min(VEHICLE_SPEED, (now - u.stopAt - VEHICLE_STOP_MS) * 0.7) * dt; }
    }
    this.units = this.units.filter((u) => !u.out || (u.x > b.left - 80 && u.x < b.right + 80));
  }

  // ── Officers ───────────────────────────────────────────────────────────────

  private tickCop(c: Cop, dt: number): void {
    const now = this.h.now, st = COPS[c.kind], air = c.kind === 'heli', list = this.h.targetsOf(c.owner);
    if (now >= c.retargetAt || !c.target || !list.includes(c.target)) {
      c.retargetAt = now + 500;
      // The most wanted first, then whoever is nearest.
      const score = (f: Fighter): number => Math.hypot(f.x - c.x, f.y - c.y) - this.starsOn(c.owner, f) * 130;
      c.target = list.length ? list.reduce((a, f) => (score(f) < score(a) ? f : a)) : null;
    }
    const tg = c.target;
    if (now < c.stunUntil || !tg) return;
    const d = Math.hypot(tg.x - c.x, tg.y - c.y) - this.h.bodyR(tg), a = Math.atan2(tg.y - c.y, tg.x - c.x);
    c.facing = a;
    let mx = 0, my = 0;
    if (air) {
      // Circles them, high up.
      const turn = now / 2600 + c.seed, gx = tg.x + Math.cos(turn) * 150, gy = tg.y + Math.sin(turn) * 110 - 30, g = Math.hypot(gx - c.x, gy - c.y);
      if (g > 6) { mx = (gx - c.x) / g; my = (gy - c.y) / g; }
    } else {
      if (d > st.reach * 0.8) { mx = Math.cos(a); my = Math.sin(a); } else if (d < st.reach * 0.4 && c.kind !== 'heavy') { mx = -Math.cos(a); my = -Math.sin(a); } else { const s = Math.sin(now / 1400 + c.seed) > 0 ? 0.5 : -0.5; mx = -Math.sin(a) * s; my = Math.cos(a) * s; }
      for (const q of this.cops) {
        if (q === c || q.diedAt || q.kind === 'heli') continue;
        const ex = c.x - q.x, ey = c.y - q.y, e = Math.hypot(ex, ey), room = copRadius(c.kind) + copRadius(q.kind) + 3;
        if (e > 0.01 && e < room) { mx += (ex / e) * 0.8; my += (ey / e) * 0.8; }
      }
    }
    const m = Math.hypot(mx, my);
    if (m > 0.05) {
      const v = st.speed * Math.min(1, m) * (now < c.rageUntil ? this.h.rageSpeed : 1) * (c.burstLeft > 0 && c.kind === 'heavy' ? 0.3 : 1), b = this.h.bounds, pad = air ? -100 : copRadius(c.kind);
      c.x = Phaser.Math.Clamp(c.x + (mx / m) * v * dt, b.left + pad, b.right - pad);
      c.y = Phaser.Math.Clamp(c.y + (my / m) * v * dt, b.top + pad, b.bottom - pad);
      c.walkT += dt * (v / 90);
    }
    if (now - c.born < FADE_MS) return;
    if (c.burstLeft > 0) { if (now >= c.burstNext) { c.burstLeft--; c.burstNext = now + st.gap; this.fire(c, a, st); } return; }
    if (now < c.nextAttack || d > st.reach) return;
    c.nextAttack = now + st.every * (0.85 + Math.random() * 0.3);
    c.burstLeft = st.burst - 1;
    c.burstNext = now + st.gap;
    this.fire(c, a, st);
  }

  private fire(c: Cop, a: number, st: CopStats): void {
    const out = c.kind === 'heli' ? 16 : copRadius(c.kind) + 16, an = a + (Math.random() - 0.5) * st.spread;
    c.attackAt = this.h.now;
    this.h.shoot(c.owner, c.x + Math.cos(a) * out, c.y + Math.sin(a) * out, an, st.bullet, st.dmg * graftDamageMult(c), ((st.reach + 90) / st.bullet) * 1000);
    this.h.sfx(c.owner, 'musket', c.x, c.kind === 'heavy' ? 1.9 : c.kind === 'beat' ? 1.3 : 1.6, c.kind === 'beat' ? 0.28 : 0.18);
  }

  // ── Being hit ──────────────────────────────────────────────────────────────

  damage(c: Cop, dmg: number, by: Fighter | null): void {
    if (c.diedAt || dmg <= 0) return;
    c.hitAt = this.h.now;
    if (!this.h.simulates(c.owner)) return;
    c.hp -= dmg * COPS[c.kind].armour;
    if (by) this.offend(c.owner, by, 'officer');
    if (c.hp > 0) return;
    this.kill(c);
    if (by) this.offend(c.owner, by, 'killing');
  }

  kill(c: Cop): void {
    if (c.diedAt) return;
    c.diedAt = this.h.now;
    this.h.sfx(c.owner, c.kind === 'heli' ? 'explosion-small' : 'hit-medium', c.x, 0.9, 0.4);
  }

  /** An enemy's shot that meets an officer stops there. Returns true if it did. */
  soak(pr: Projectile, by: (owner: Owner) => Fighter | null): boolean {
    for (const c of this.cops) {
      if (c.diedAt || (c.owner === 'player') === pr.isFromPlayer || Math.hypot(pr.x - c.x, pr.y - c.y) > copRadius(c.kind) + 5) continue;
      this.damage(c, pr.damage, by(c.owner));
      return true;
    }
    return false;
  }

  within(x: number, y: number, r: number): Cop[] { return this.live().filter((c) => Math.hypot(c.x - x, c.y - y) <= r + copRadius(c.kind)); }

  graft(c: Cop, caster: Owner, dry: boolean): 'turned' | 'boosted' | null {
    if (c.owner !== caster) { if (!dry) { c.owner = caster; c.id = this.nextId++; c.turned = true; c.target = null; c.burstLeft = 0; } return 'turned'; }
    if (dry) return graftStacks(c) < GRAFT_MAX_STACKS ? 'boosted' : null;
    if (!graftBoost(c)) return null;
    c.maxHp *= GRAFT_HP_MULT; c.hp *= GRAFT_HP_MULT;
    return 'boosted';
  }

  // ── The other machine ──────────────────────────────────────────────────────

  /** The player's precinct as one line, or null when there is nothing new to say. */
  wire(): string | null {
    const foe = [...this.heat.player.values()].reduce((a, e) => Math.max(a, e.v), 0);
    const mine = this.live().filter((c) => c.owner === 'player');
    const id = `ath-pc:${foe.toFixed(1)}:${mine.map((c) => `${c.id},${c.kind},${Math.round(c.x)},${Math.round(c.y)},${Math.round(c.hp)},${Math.round(c.maxHp)}`).join(';')}`;
    if (id === this.told) return null;
    this.told = id;
    return id;
  }

  /** The opponent's precinct (our `npc` side). `wanted` is who its heat is on, or null when it is an ally's. */
  hear(heat: number, list: string, mx: (x: number) => number, wanted: Fighter | null): void {
    const now = this.h.now, seen = new Set<number>();
    for (const rec of list.split(';')) {
      const [id, kind, x, y, hp, max] = rec.split(',');
      if (!id || !(kind in COPS)) continue;
      const n = Number(id), tx = mx(Number(x)), ty = Number(y);
      seen.add(n);
      const c = this.cops.find((q) => q.owner === 'npc' && q.id === n) ?? this.add('npc', kind as CopKind, tx, ty, n);
      // Ease onto small corrections; snap to big ones.
      const k = Math.hypot(c.x - tx, c.y - ty) > 90 ? 1 : 0.4;
      c.x += (tx - c.x) * k; c.y += (ty - c.y) * k;
      if (Number(hp) < c.hp) c.hitAt = now;
      c.hp = Number(hp); c.maxHp = Number(max) || c.maxHp;
    }
    for (const c of this.cops) if (c.owner === 'npc' && !c.diedAt && !seen.has(c.id)) c.diedAt = now;
    if (!wanted) return;
    const e = this.heat.npc.get(wanted) ?? { v: 0, lastAt: now, stars: 0, popAt: 0, seen: new Map() };
    if (heat >= e.v) e.lastAt = now;
    e.v = heat;
    if (heat > 0) { this.heat.npc.set(wanted, e); this.restar('npc', wanted, e); } else this.heat.npc.delete(wanted);
  }

  hearUnit(rec: string, mx: (x: number) => number, flip: boolean): void {
    const [kind, x, y, d] = rec.split(',');
    if (!(kind in VEHICLE)) return;
    this.arrive('npc', kind as VehicleKind, mx(Number(x)), Number(y), (Number(d) > 0) !== flip ? 0 : Math.PI, []);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  draw(gg: Phaser.GameObjects.Graphics, ag: Phaser.GameObjects.Graphics, sg: Phaser.GameObjects.Graphics, hg: Phaser.GameObjects.Graphics, t: number): void {
    const now = this.h.now;
    for (const u of this.units) drawVehicle(gg, ag, this.h.col(u.owner), u.kind, u.x, u.y, u.ang, t, 1, u.stopAt ? 0 : 1);
    for (const c of this.cops) {
      const alpha = c.diedAt ? Math.max(0, 1 - (now - c.diedAt) / FADE_MS) : Math.min(1, (now - c.born) / FADE_MS), hit = Math.max(0, 1 - (now - c.hitAt) / 160);
      const v = { x: c.x, y: c.y, kind: c.kind, facing: c.facing, seed: c.seed, walkT: c.walkT, attack: Math.max(0, 1 - (now - c.attackAt) / 130), hit, hpFrac: c.hp / c.maxHp, stunned: now < c.stunUntil, alpha, t };
      if (now < c.rageUntil && !c.diedAt) drawAngry(gg, ag, c.x, c.y, copRadius(c.kind), t, 1);
      if (c.kind !== 'heli') { drawCop(gg, ag, this.h.col(c.owner), v); continue; }
      drawHelicopter(sg, gg, c.x, c.y, c.facing, 0.8, t, alpha, 90);
      if (v.attack > 0.3) { sg.fillStyle(0xffe08a, alpha); sg.fillCircle(c.x + Math.cos(c.facing) * 24, c.y + Math.sin(c.facing) * 24, 5); }
      finish(sg, v, 26);
    }
    for (const owner of ['player', 'npc'] as const) for (const [f, e] of this.heat[owner]) {
      if (!f.active || f.forceInvisible) continue;
      drawStars(hg, f.x, f.y - this.h.bodyR(f) - 34, e.stars, now - e.lastAt > COOL_AFTER_MS, Math.max(0, 1 - (now - e.popAt) / 350), t);
    }
  }
}
