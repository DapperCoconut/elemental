import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { GRAFT_HP_MULT, GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import { FISH_KINDS, FishKind, sigil } from '../../data/VoidSigils';
import type { KitArenaApi, Owner } from './KitModule';
import type { VoidColorFn } from './VoidVisuals';
import { drawBeam, drawHpPip, drawVoidPuff, drawVoidRing } from './VoidVisuals';
import { FISH_R, FISH_TINT, drawBarb, drawFish, drawFishShot, drawPost } from './VoidFishArt';

/**
 * Void's shoal: every fish it has called. At its post a fish is a tower that strips enemy shots; in the Primordial Sea
 * it leaves the post, swims for the enemy and destroys itself on them. Numbers are in `data/VoidSigils.ts`.
 *
 * Both machines run every tower (the enemy's own machine is where its shots really are). Who decides the rest online:
 * the owner's sim a bite, the enemy's sim the damage a fish takes. `VoidKit` carries the relays.
 */

const SHOT_SPEED = 520;
/** Invasion: husks fire no Projectiles, so a tower shoots the husk, for this much of what it would strip. */
const HUSK_SHARE = 0.7;
const JELLY_JUMPS = 4;
const JELLY_REACH = 110;
const JELLY_STUN = 700;
const FREEZE_MS = 2500;
const PUFF_POISON = { dps: 3, ms: 3000 };
const BARB_POISON = { dps: 3, ms: 4000 };
const BARB_MAX = 5;
const BARB_R = 12;
const PORPOISE_R = 135;
const WHALE_R = 95;
const PIRANHA_STEP = 0.25;
const PIRANHA_MAX = 3;
const NURSE_HEAL = 2;
const FROG_HUSK = 14;
/** How far the bite of the ones that burst reaches. */
const BURST_R: Partial<Record<FishKind, number>> = { puffer: 70, porpoise: 110, whale: 130 };
const HOME_SPEED = 190;
/** Whoever stands on a fish is hitting it, whatever their element's attacks look like. */
const BRAWL_DPS = 14;
const BRAWL_R = 34;

export interface Fish {
  id: number;
  owner: Owner;
  kind: FishKind;
  x: number; y: number;
  /** Its post. */
  hx: number; hy: number;
  born: number;
  hp: number; maxHp: number;
  ang: number;
  nextAt: number;
  charge: number;
  fire: number;
  flash: number;
  /** Barracuda: bolts still to come in this burst. */
  burst: number;
  /** Off its post, in the sea. */
  sea: boolean;
  seaAt: number;
  dark: boolean;
  shell: boolean;
  /** A split or a second piranha: gone when the sea is. */
  copy: boolean;
  /** Dark forms with a clock of their own (the eel's step, the jelly's zap, the toad's meal). */
  trickAt: number;
  /** It is on its target and waiting for the owner's machine to say so. */
  biteAt: number;
  sentAt: number;
}
interface Spit { owner: Owner; kind: FishKind; x: number; y: number; ang: number; amt: number; p: Projectile | null; f: Fighter | null; until: number }
interface Barb { owner: Owner; x: number; y: number; born: number; by: number }
interface Fx { kind: 'puff' | 'ring' | 'beam' | 'zap' | 'tongue' | 'heal' | 'burst'; owner: Owner; fish: FishKind; x: number; y: number; x1: number; y1: number; r: number; born: number; ms: number }

/** What the shoal needs from the kit. */
export interface ShoalHost {
  readonly api: KitArenaApi;
  readonly now: number;
  col(owner: Owner): VoidColorFn;
  fighter(owner: Owner): Fighter;
  simulates(owner: Owner): boolean;
  /** Whether this machine decides what hurts `owner`'s things. */
  canHurt(owner: Owner): boolean;
  hostileShots(owner: Owner): Projectile[];
  targetsOf(owner: Owner): Fighter[];
  nearestTarget(owner: Owner, x: number, y: number, max?: number): Fighter | null;
  bodyR(f: Fighter): number;
  projR(p: Projectile): number;
  /** Strip a shot. True if that killed it. `pay` scales the remnant. */
  strip(p: Projectile, amt: number, owner: Owner, pay?: number): boolean;
  holdShot(p: Projectile, ms: number): void;
  poisonShot(p: Projectile, owner: Owner, dps: number, ms: number): void;
  hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number): number;
  slowFoe(t: Fighter, mult: number, ms: number): void;
  poisonFoe(owner: Owner, t: Fighter, ms: number): void;
  healCrystal(owner: Owner, n: number): boolean;
  drag(f: Fighter, x: number, y: number, px: number): void;
  seaOf(owner: Owner): { dark: boolean } | null;
  towerMult(owner: Owner): number;
  swimMult(owner: Owner): number;
  send(id: string): void;
  sfx(owner: Owner, name: string, x: number, rate?: number, volume?: number): void;
}

export class VoidShoal {
  /** Changed in place: `VoidKit` keeps the same two lists so Blast Infuse can find what is in them. */
  readonly fish: Fish[] = [];
  readonly barbs: Barb[] = [];
  private spits: Spit[] = [];
  private fx: Fx[] = [];
  private seq = 0;

  constructor(private h: ShoalHost) {}

  reset(): void { this.fish.length = 0; this.barbs.length = 0; this.spits = []; this.fx = []; this.seq = 0; this.barbSeq = 0; }
  get idle(): boolean { return !this.fish.length && !this.barbs.length && !this.spits.length && !this.fx.length; }

  of(owner: Owner): Fish[] { return this.fish.filter((f) => f.owner === owner); }
  room(owner: Owner): number { return this.of(owner).reduce((n, f) => n + (f.copy ? 0 : sigil(f.kind).room), 0); }
  /** What the shoal would deal if every one of them got there. */
  menace(owner: Owner): number { return this.of(owner).reduce((n, f) => n + sigil(f.kind).sea.dmg, 0); }
  nearest(owner: Owner, x: number, y: number): Fish | null {
    let best: Fish | null = null, bd = Infinity;
    for (const f of this.fish) { if (f.owner !== owner || !f.sea) continue; const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = f; } }
    return best;
  }

  // ── Coming and going ───────────────────────────────────────────────────────

  /** A new fish at its post. The oldest leave if there is no room for it. */
  call(owner: Owner, kind: FishKind, x: number, y: number, room: number, id = ++this.seq): Fish {
    while (this.room(owner) + sigil(kind).room > room) {
      const old = this.fish.find((f) => f.owner === owner && !f.copy);
      if (!old) break;
      this.gone(old, 'puff');
    }
    const f = this.make(owner, kind, x, y, id);
    this.fish.push(f);
    this.fx.push(this.mark('ring', f, 44, 420));
    if (this.h.seaOf(owner)) this.launch(f);
    return f;
  }

  private make(owner: Owner, kind: FishKind, x: number, y: number, id: number): Fish {
    const now = this.h.now, hp = sigil(kind).sea.hp;
    return {
      id, owner, kind, x, y, hx: x, hy: y, born: now, hp, maxHp: hp, ang: owner === 'player' ? 0 : Math.PI, nextAt: now + 350, charge: 0, fire: 0, flash: 0,
      burst: 0, sea: false, seaAt: 0, dark: false, shell: false, copy: false, trickAt: 0, biteAt: 0, sentAt: 0,
    };
  }

  /** Off its post and into the sea, in its dark form if that is owned. */
  private launch(f: Fish): void {
    const now = this.h.now, base = sigil(f.kind).sea.hp * Math.pow(GRAFT_HP_MULT, graftStacks(f));
    f.sea = true; f.seaAt = now; f.dark = !!this.h.seaOf(f.owner)?.dark; f.biteAt = 0; f.charge = 0; f.trickAt = now + 1200;
    f.maxHp = f.hp = base * (f.dark && f.kind === 'barracuda' ? 0.6 : 1);
    f.shell = f.dark && f.kind === 'icefish';
    if (f.dark && f.kind === 'piranha' && !f.copy) {
      const two = this.make(f.owner, 'piranha', f.x, f.y + 16, f.id + 1000);
      two.copy = true;
      this.fish.push(two);
      this.launch(two);
    }
  }
  seaStarts(owner: Owner): void { for (const f of this.of(owner)) if (!f.sea) this.launch(f); }
  seaEnds(owner: Owner): void {
    for (const f of this.of(owner)) {
      if (f.copy) this.gone(f, 'puff');
      else { f.sea = false; f.dark = false; f.shell = false; f.hp = f.maxHp = sigil(f.kind).sea.hp * Math.pow(GRAFT_HP_MULT, graftStacks(f)); f.nextAt = this.h.now + 500; }
    }
  }

  private mark(kind: Fx['kind'], f: { owner: Owner; kind: FishKind; x: number; y: number }, r: number, ms: number, x1 = f.x, y1 = f.y): Fx {
    return { kind, owner: f.owner, fish: f.kind, x: f.x, y: f.y, x1, y1, r, born: this.h.now, ms };
  }
  private gone(f: Fish, how: 'puff' | 'burst', r = 40): void {
    const i = this.fish.indexOf(f);
    if (i >= 0) this.fish.splice(i, 1);
    this.fx.push(this.mark(how, f, r, how === 'burst' ? 480 : 380));
  }

  // ── Being hit ──────────────────────────────────────────────────────────────

  private safe(f: Fish): boolean { return !f.sea || this.under(f) > 0.5; }
  /** Drowned Porpoise: a second in every 2.4 below the surface. */
  private under(f: Fish): number {
    if (!f.dark || f.kind !== 'porpoise') return 0;
    const q = ((this.h.now - f.seaAt) % 2400) / 2400;
    return q < 0.54 ? 0 : Math.min(1, Math.min(q - 0.54, 1 - q) / 0.05);
  }

  /** An enemy shot at (x, y): true if a fish took it. */
  stops(p: Projectile, victim: Owner): boolean {
    const r = this.h.projR(p);
    for (const f of this.fish) {
      if (f.owner !== victim || this.safe(f) || Math.hypot(p.x - f.x, p.y - f.y) > FISH_R[f.kind] + r + 2) continue;
      if (this.h.canHurt(victim)) this.wound(f, p.damage || 0);
      return true;
    }
    return false;
  }
  blast(x: number, y: number, r: number, victim: Owner, dmg: number): void {
    if (!this.h.canHurt(victim)) return;
    for (const f of [...this.fish]) if (f.owner === victim && !this.safe(f) && Math.hypot(f.x - x, f.y - y) <= r + FISH_R[f.kind]) this.wound(f, Math.max(1, dmg));
  }

  private wound(f: Fish, dmg: number, quiet = false): void {
    if (!this.fish.includes(f) || dmg <= 0) return;
    if (f.shell) { f.shell = false; f.flash = 1; this.h.sfx(f.owner, 'ice-shatter', f.x, 1.4, 0.35); this.tell(f, true); return; }
    f.hp -= dmg;
    if (!quiet) { f.flash = 1; this.h.sfx(f.owner, 'hit-light', f.x, 1.2, 0.2); this.sting(f); }
    if (f.hp <= 0) { if (f.owner === 'npc') this.h.send(`vd-fk:${f.id}`); this.die(f); } else this.tell(f, !quiet);
  }
  private tell(f: Fish, now: boolean): void {
    if (f.owner !== 'npc' || (!now && this.h.now - f.sentAt < 250)) return;
    f.sentAt = this.h.now;
    this.h.send(`vd-fh:${f.id}:${Math.round(f.hp * 10) / 10}`);
  }
  /** Plague Lionfish: touch it and it has you too. */
  private sting(f: Fish): void {
    if (!f.dark || f.kind !== 'lionfish') return;
    const t = this.h.nearestTarget(f.owner, f.x, f.y);
    if (t) this.h.poisonFoe(f.owner, t, 2000);
  }

  /** Killed in the water, by the enemy. */
  private die(f: Fish): void {
    this.gone(f, 'puff');
    this.h.sfx(f.owner, 'dark-drain', f.x, 1.4, 0.35);
    if (!f.dark) return;
    if (f.kind === 'snapper' && !f.copy) {
      for (const q of [-1, 1]) {
        const s = this.make(f.owner, 'snapper', f.x, f.y + q * 16, f.id + (q < 0 ? 1000 : 2000));
        s.copy = true; s.sea = true; s.seaAt = this.h.now; s.hp = s.maxHp = 10;
        this.fish.push(s);
      }
    }
    if (f.kind === 'puffer') this.splash(f, sigil('puffer').sea.dmg * graftDamageMult(f), true);
  }

  private splash(f: Fish, dmg: number, poison: boolean): void {
    const r = splashOf(this.h.fighter(f.owner), BURST_R[f.kind] ?? 60);
    this.fx.push(this.mark('burst', f, r, 520));
    for (const t of this.h.targetsOf(f.owner)) {
      if (Math.hypot(t.x - f.x, t.y - f.y) > r + this.h.bodyR(t)) continue;
      this.h.hurt(f.owner, t, dmg, f.x, f.y);
      if (poison) this.h.poisonFoe(f.owner, t, 3000);
    }
  }

  /** It reached them. */
  private bite(f: Fish, t: Fighter): void {
    if (!this.h.simulates(f.owner)) { f.biteAt ||= this.h.now; if (this.h.now - f.biteAt > 1500) this.gone(f, 'burst'); return; }
    const dmg = (f.copy && f.kind === 'snapper' ? 8 : sigil(f.kind).sea.dmg) * graftDamageMult(f);
    if (BURST_R[f.kind]) this.splash(f, dmg, f.kind === 'puffer');
    else this.h.hurt(f.owner, t, dmg, f.x, f.y);
    if (f.kind === 'jelly') this.h.slowFoe(t, 0.05, 1200);
    if (f.kind === 'icefish') this.h.slowFoe(t, 0.1, 2000);
    if (f.kind === 'lionfish') this.h.poisonFoe(f.owner, t, 4000);
    if (f.owner === 'player') this.h.send(`vd-fb:${f.id}`);
    this.gone(f, 'burst', 46);
    this.h.sfx(f.owner, FISH_R[f.kind] > 15 ? 'explosion-medium' : 'claw', f.x, 0.8, 0.5);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  update(dt: number, shift: Record<Owner, { x: number; y: number }>): void {
    const h = this.h, now = h.now;
    const shots: Record<Owner, Projectile[]> = { player: this.fish.length || this.barbs.length ? h.hostileShots('player') : [], npc: this.fish.length || this.barbs.length ? h.hostileShots('npc') : [] };
    for (const f of [...this.fish]) {
      if (!this.fish.includes(f)) continue;
      f.fire = Math.max(0, f.fire - dt * 4); f.flash = Math.max(0, f.flash - dt * 5);
      f.hx += shift[f.owner].x; f.hy += shift[f.owner].y;
      if (f.sea) { this.swim(f, dt, shots[f.owner]); continue; }
      const d = Math.hypot(f.hx - f.x, f.hy - f.y);
      if (d > 2) { const st = Math.min(d, (h.api.isInvasion ? Math.max(HOME_SPEED, d * 4) : HOME_SPEED) * dt); f.x += (f.hx - f.x) / d * st; f.y += (f.hy - f.y) / d * st; if (d > 40 && !h.api.isInvasion) { f.ang = Math.atan2(f.hy - f.y, f.hx - f.x); continue; } }
      this.guard(f, dt, shots[f.owner].filter((p) => p.active));
    }
    this.updateSpits(dt);
    this.updateBarbs(shots);
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
  }

  /** The shot in reach that is nearest the crystal's side of things: nearest the fish will do. */
  private pick(f: Fish, shots: Projectile[], range: number): Projectile | null {
    let best: Projectile | null = null, bd = range;
    for (const p of shots) { if (!p.active || !(p.damage > 0)) continue; const d = Math.hypot(p.x - f.x, p.y - f.y); if (d < bd) { bd = d; best = p; } }
    return best;
  }

  /** At its post. */
  private guard(f: Fish, dt: number, shots: Projectile[]): void {
    const h = this.h, now = h.now, def = sigil(f.kind), { range, every } = def.tower;
    const amt = def.tower.dmg * h.towerMult(f.owner) * graftDamageMult(f) * (f.kind === 'piranha' ? 1 + PIRANHA_STEP * Math.min((PIRANHA_MAX - 1) / PIRANHA_STEP, this.of(f.owner).filter((o) => o.kind === 'piranha').length - 1) : 1);
    if (f.kind === 'nurse') {
      f.charge = Phaser.Math.Clamp(1 - (f.nextAt - now) / every, 0, 1);
      if (now >= f.nextAt) { f.nextAt = now + every; if (h.healCrystal(f.owner, NURSE_HEAL * graftDamageMult(f))) { f.fire = 1; this.fx.push(this.mark('heal', f, 20, 700)); } }
      return;
    }
    const husks = h.api.isInvasion && f.owner === 'player';
    const p = this.pick(f, shots, range), foe = p || !husks ? null : h.nearestTarget(f.owner, f.x, f.y, range);
    const at = p ?? foe;
    if (at) f.ang = Math.atan2(at.y - f.y, at.x - f.x);
    if (f.kind === 'lionfish') {
      f.charge = Phaser.Math.Clamp(1 - (f.nextAt - now) / every, 0, 1);
      if (now >= f.nextAt && this.barbs.filter((b) => b.by === f.id && b.owner === f.owner).length < BARB_MAX) {
        f.nextAt = now + every; f.fire = 1;
        // Laid between the fish and where the shots come from, in a fixed order so both machines agree.
        const k = this.barbSeq++ * 2.4, q = (f.owner === 'player' ? 0 : Math.PI) + Math.sin(k) * 1.1, r = 40 + (this.barbSeq * 37 % 80);
        this.barbs.push({ owner: f.owner, x: f.x + Math.cos(q) * r, y: f.y + Math.sin(q) * r, born: now, by: f.id });
        h.sfx(f.owner, 'thorn', f.x, 1.2, 0.18);
      }
      return;
    }
    if (f.kind === 'eel') {
      f.charge = at ? Math.min(1, f.charge + dt * 1000 / every) : Math.max(0, f.charge - dt * 0.6);
      if (at && f.charge >= 1) {
        f.charge = 0; f.fire = 1;
        this.fx.push(this.mark('beam', { ...f, y: f.y - 7 }, 0, 300, at.x, at.y));
        this.land(f, amt, p, foe);
        h.sfx(f.owner, 'beam-fire', f.x, 1.3, 0.3);
      }
      return;
    }
    if (f.kind === 'barracuda' && f.burst > 0) {
      if (now >= f.nextAt) { f.burst--; f.nextAt = now + (f.burst ? 85 : every); if (at) { f.fire = 1; this.spit(f, amt, p, foe, f.burst); } }
      return;
    }
    f.charge = Phaser.Math.Clamp(1 - (f.nextAt - now) / every, 0, 1);
    if (!at || now < f.nextAt) return;
    f.nextAt = now + every;
    f.fire = 1;
    switch (f.kind) {
      case 'barracuda': f.burst = 3; f.nextAt = now + 85; this.spit(f, amt, p, foe, 0); h.sfx(f.owner, 'crossbow', f.x, 1.6, 0.18); break;
      case 'puffer': {
        const r = splashOf(h.fighter(f.owner), range);
        this.fx.push(this.mark('ring', f, r, 380));
        for (const s of shots) if (s.active && Math.hypot(s.x - f.x, s.y - f.y) <= r && !h.strip(s, amt, f.owner)) h.poisonShot(s, f.owner, PUFF_POISON.dps * h.towerMult(f.owner), PUFF_POISON.ms);
        if (husks) for (const t of h.targetsOf(f.owner)) if (Math.hypot(t.x - f.x, t.y - f.y) <= r) { h.hurt(f.owner, t, amt * HUSK_SHARE, f.x, f.y); h.poisonFoe(f.owner, t, PUFF_POISON.ms); }
        h.sfx(f.owner, 'bubble', f.x, 0.6, 0.35);
        break;
      }
      case 'jelly': {
        let x = f.x, y = f.y - 4;
        const seen = new Set<object>();
        for (let i = 0; i < JELLY_JUMPS; i++) {
          const pool: Array<Projectile | Fighter> = p ? shots.filter((s) => s.active && s.damage > 0) : h.targetsOf(f.owner), reach = i ? JELLY_REACH : range;
          const next = pool.filter((s) => !seen.has(s) && Math.hypot(s.x - x, s.y - y) <= reach).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
          if (!next) break;
          seen.add(next);
          this.fx.push({ ...this.mark('zap', f, 0, 240, next.x, next.y), x, y });
          x = next.x; y = next.y;
          if (next instanceof Fighter) { h.hurt(f.owner, next, amt * HUSK_SHARE, f.x, f.y); h.slowFoe(next, 0.2, JELLY_STUN); } else if (!h.strip(next, amt, f.owner)) h.holdShot(next, JELLY_STUN);
        }
        h.sfx(f.owner, 'zap', f.x, 1.3, 0.25);
        break;
      }
      case 'frog':
        this.fx.push(this.mark('tongue', f, 0, 260, at.x, at.y));
        if (p) h.strip(p, Infinity, f.owner, 2); else if (foe) h.hurt(f.owner, foe, FROG_HUSK * graftDamageMult(f), f.x, f.y);
        h.sfx(f.owner, 'slime-splat', f.x, 1.5, 0.4);
        break;
      case 'porpoise': this.area(f, at.x, at.y, PORPOISE_R, amt, shots, husks); h.sfx(f.owner, 'splash', f.x, 1.2, 0.3); break;
      case 'thrasher': case 'piranha': {
        this.fx.push({ ...this.mark('zap', f, -1, 90, at.x, at.y), x: f.x + Math.cos(f.ang) * FISH_R[f.kind], y: f.y + Math.sin(f.ang) * FISH_R[f.kind] });
        this.land(f, amt, p, foe);
        if (Math.random() < 0.3) h.sfx(f.owner, 'claw', f.x, f.kind === 'thrasher' ? 0.9 : 1.9, 0.13);
        break;
      }
      default: this.spit(f, amt, p, foe, 0); h.sfx(f.owner, f.kind === 'whale' ? 'geyser' : 'bubble', f.x, f.kind === 'whale' ? 0.6 : 1.2, 0.25);
    }
  }
  private barbSeq = 0;

  private land(f: { owner: Owner; x: number; y: number }, amt: number, p: Projectile | null, foe: Fighter | null): void {
    if (p?.active) this.h.strip(p, amt, f.owner); else if (foe) this.h.hurt(f.owner, foe, amt * HUSK_SHARE, f.x, f.y);
  }
  private area(f: { owner: Owner; kind: FishKind }, x: number, y: number, r0: number, amt: number, shots: Projectile[], husks: boolean): void {
    const r = splashOf(this.h.fighter(f.owner), r0);
    this.fx.push(this.mark('burst', { owner: f.owner, kind: f.kind, x, y }, r, 460));
    for (const s of shots) if (s.active && Math.hypot(s.x - x, s.y - y) <= r) this.h.strip(s, amt, f.owner);
    if (husks) for (const t of this.h.targetsOf(f.owner)) if (Math.hypot(t.x - x, t.y - y) <= r) this.h.hurt(f.owner, t, amt * HUSK_SHARE, x, y);
  }

  private spit(f: Fish, amt: number, p: Projectile | null, foe: Fighter | null, n: number): void {
    this.spits.push({ owner: f.owner, kind: f.kind, x: f.x + Math.cos(f.ang) * FISH_R[f.kind], y: f.y + Math.sin(f.ang) * FISH_R[f.kind] + (n % 2 ? 4 : n ? -4 : 0), ang: f.ang, amt, p, f: foe, until: this.h.now + 1600 });
  }
  private updateSpits(dt: number): void {
    const h = this.h;
    this.spits = this.spits.filter((s) => {
      if (h.now >= s.until) return false;
      const live = s.p?.active && s.p.damage > 0 ? s.p : s.f?.active && s.f.hp > 0 ? s.f : null;
      if (!live) { s.p = this.pick({ x: s.x, y: s.y } as Fish, h.hostileShots(s.owner), 120); if (!s.p) return false; return true; }
      const d = Math.hypot(live.x - s.x, live.y - s.y), step = SHOT_SPEED * dt;
      s.ang = Math.atan2(live.y - s.y, live.x - s.x);
      if (d > step + 6) { s.x += Math.cos(s.ang) * step; s.y += Math.sin(s.ang) * step; return true; }
      if (s.kind === 'whale') { this.area(s, live.x, live.y, WHALE_R, s.amt, h.hostileShots(s.owner), h.api.isInvasion && s.owner === 'player'); h.sfx(s.owner, 'explosion-medium', s.x, 0.7, 0.35); }
      else if (s.p) { if (!h.strip(s.p, s.amt, s.owner) && s.kind === 'icefish') { h.holdShot(s.p, FREEZE_MS); h.sfx(s.owner, 'ice-shard', s.x, 1.1, 0.25); } }
      else if (s.f) { h.hurt(s.owner, s.f, s.amt * HUSK_SHARE, s.x, s.y); if (s.kind === 'icefish') h.slowFoe(s.f, 0.35, 2000); }
      return false;
    });
  }

  private updateBarbs(shots: Record<Owner, Projectile[]>): void {
    const h = this.h, amt = sigil('lionfish').tower.dmg;
    for (let i = this.barbs.length - 1; i >= 0; i--) {
      const b = this.barbs[i];
      // They go with the fish that laid them.
      if (!this.fish.some((f) => f.id === b.by && f.owner === b.owner)) { this.barbs.splice(i, 1); continue; }
      let used = false;
      for (const p of shots[b.owner]) {
        if (!p.active || Math.hypot(p.x - b.x, p.y - b.y) > BARB_R + h.projR(p)) continue;
        if (!h.strip(p, amt * h.towerMult(b.owner), b.owner)) h.poisonShot(p, b.owner, BARB_POISON.dps * h.towerMult(b.owner), BARB_POISON.ms);
        used = true;
        break;
      }
      if (!used && h.api.isInvasion && b.owner === 'player') {
        const t = h.nearestTarget('player', b.x, b.y, 30);
        if (t) { h.hurt('player', t, amt, b.x, b.y); h.poisonFoe('player', t, BARB_POISON.ms); used = true; }
      }
      if (used) { this.barbs.splice(i, 1); this.fx.push(this.mark('puff', { owner: b.owner, kind: 'lionfish', x: b.x, y: b.y }, 0, 300)); }
    }
  }

  /** In the sea: at them, and slowly. */
  private swim(f: Fish, dt: number, shots: Projectile[]): void {
    const h = this.h, now = h.now, def = sigil(f.kind), t = h.nearestTarget(f.owner, f.x, f.y), r = FISH_R[f.kind];
    if (f.dark) this.trick(f, dt, shots, t);
    if (h.canHurt(f.owner) && !this.safe(f)) {
      for (const e of h.targetsOf(f.owner)) if (Math.hypot(e.x - f.x, e.y - f.y) <= h.bodyR(e) + r + BRAWL_R) { this.wound(f, BRAWL_DPS * dt, true); break; }
      if (!this.fish.includes(f)) return;
    }
    if (!t) return;
    const d = Math.hypot(t.x - f.x, t.y - f.y), reach = h.bodyR(t) + r * 0.6;
    f.ang = Math.atan2(t.y - f.y, t.x - f.x);
    if (d <= reach) { this.bite(f, t); return; }
    let sp = (f.copy && f.kind === 'snapper' ? 75 : def.sea.speed) * h.swimMult(f.owner);
    if (f.dark && f.kind === 'barracuda') sp *= 1.7;
    if (f.dark && f.kind === 'thrasher') sp *= 2 - Phaser.Math.Clamp(f.hp / f.maxHp, 0, 1);
    if (f.kind === 'frog') sp *= Math.max(0.15, 2.1 * Math.sin((now - f.seaAt) / 260));
    // They weave, and give each other room.
    const a = f.ang + Math.sin(now / 600 + f.id * 1.7) * 0.3 * Math.min(1, d / 160);
    let px = 0, py = 0;
    for (const o of this.fish) if (o !== f && o.owner === f.owner && o.sea) { const q = Math.hypot(f.x - o.x, f.y - o.y), m = r + FISH_R[o.kind]; if (q < m) { px += (f.x - o.x) / (q || 1); py += (f.y - o.y || (f.id % 2 ? 0.5 : -0.5)) / (q || 1); } }
    f.x += (Math.cos(a) * sp + px * 26) * dt;
    f.y += (Math.sin(a) * sp + py * 26) * dt;
  }

  /** What a corrupted fish does on its way. */
  private trick(f: Fish, dt: number, shots: Projectile[], t: Fighter | null): void {
    const h = this.h, now = h.now;
    if (f.kind === 'nurse') { for (const o of this.fish) if (o !== f && o.owner === f.owner && o.sea && Math.hypot(o.x - f.x, o.y - f.y) < 130) o.hp = Math.min(o.maxHp, o.hp + 5 * dt); return; }
    if (f.kind === 'whale') { for (const e of h.targetsOf(f.owner)) if (Math.hypot(e.x - f.x, e.y - f.y) < 170) h.drag(e, f.x, f.y, 30 * dt); return; }
    if (now < f.trickAt) return;
    if (f.kind === 'eel' && t) {
      f.trickAt = now + 2400;
      const d = Math.hypot(t.x - f.x, t.y - f.y), st = Math.min(80, d - 30);
      if (st < 10) return;
      this.fx.push(this.mark('puff', f, 0, 320));
      f.x += Math.cos(f.ang) * st; f.y += Math.sin(f.ang) * st;
      this.fx.push(this.mark('ring', f, 26, 300));
      h.sfx(f.owner, 'blink', f.x, 0.7, 0.3);
    }
    const eat = f.kind === 'jelly' ? 120 : f.kind === 'frog' ? 110 : 0;
    if (!eat) return;
    const p = this.pick(f, shots, eat);
    if (!p) return;
    f.trickAt = now + (f.kind === 'jelly' ? 1600 : 3000);
    f.fire = 1;
    this.fx.push(this.mark(f.kind === 'jelly' ? 'zap' : 'tongue', f, 0, 240, p.x, p.y));
    h.strip(p, Infinity, f.owner);
    h.sfx(f.owner, f.kind === 'jelly' ? 'zap' : 'slime-splat', f.x, 1.2, 0.3);
  }

  // ── The other machine ──────────────────────────────────────────────────────

  /** `x` is already turned round. True if the relay was one of ours. */
  hear(tag: string, n: number[], x: number, room: number): boolean {
    switch (tag) {
      case 'vd-s': { const kind = FISH_KINDS[n[0]]; if (kind && Number.isFinite(x) && Number.isFinite(n[3])) this.call('npc', kind, x, n[3], room, n[1]); return true; }
      case 'vd-fb': { const f = this.fish.find((o) => o.owner === 'npc' && o.id === n[0]); if (f) this.gone(f, 'burst', BURST_R[f.kind] ?? 46); return true; }
      case 'vd-fk': { const f = this.fish.find((o) => o.owner === 'player' && o.id === n[0]); if (f) { this.sting(f); this.die(f); } return true; }
      case 'vd-fh': { const f = this.fish.find((o) => o.owner === 'player' && o.id === n[0]); if (f && Number.isFinite(n[1])) { if (n[1] < f.hp - 2) { f.flash = 1; this.sting(f); } f.hp = n[1]; if (f.shell) f.shell = false; } return true; }
    }
    return false;
  }

  purge(keep: (owner: Owner, x: number, y: number) => boolean): void {
    for (let i = this.fish.length - 1; i >= 0; i--) if (!keep(this.fish[i].owner, this.fish[i].x, this.fish[i].y)) this.fish.splice(i, 1);
  }
  /** Splice's Graft. A stolen fish keeps its spot and guards its new owner from there. */
  graft(x: number, y: number, radius: number, caster: Owner, report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    for (const f of [...this.fish]) {
      if (Math.hypot(f.x - x, f.y - y) > radius) continue;
      if (f.owner !== caster) {
        if (!dryRun) { f.owner = caster; f.id += 100000; f.hx = f.x; f.hy = f.y; f.sea = false; f.dark = false; f.shell = false; f.biteAt = 0; f.nextAt = this.h.now + 400; }
        n++; report?.(f.x, f.y, true);
      } else if (dryRun ? graftStacks(f) < GRAFT_MAX_STACKS : graftBoost(f)) {
        if (!dryRun) { f.hp *= GRAFT_HP_MULT; f.maxHp *= GRAFT_HP_MULT; }
        n++; report?.(f.x, f.y, false);
      }
    }
    return n;
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  draw(gg: Phaser.GameObjects.Graphics, bg: Phaser.GameObjects.Graphics, ag: Phaser.GameObjects.Graphics, t: number): void {
    const h = this.h, now = h.now;
    for (const b of this.barbs) drawBarb(gg, h.col(b.owner), b.x, b.y, t, Math.min(1, (now - b.born) / 250));
    for (const f of [...this.fish].sort((a, b) => a.y - b.y)) {
      const col = h.col(f.owner), a = Math.min(1, (now - f.born) / 260), r = FISH_R[f.kind];
      if (!f.sea) drawPost(gg, col, f.kind, f.hx, f.hy, t, a, f.fire);
      const tiny = f.copy && f.kind === 'snapper' ? 0.62 : 1, hop = f.sea && f.kind === 'frog' ? Math.max(0, Math.sin((now - f.seaAt) / 260)) * 12 : 0;
      drawFish(bg, col, f.kind, f.x, f.y - hop, { ang: f.ang, t, alpha: a, scale: tiny * (0.5 + 0.5 * a), charge: f.charge, fire: f.fire, flash: f.flash, dark: f.dark, under: this.under(f), shell: f.shell, seed: f.id * 1.3 });
      if (f.sea) drawHpPip(bg, col, f.x, f.y - r - 13, Math.max(18, r * 1.7), f.hp / f.maxHp, FISH_TINT[f.kind]);
    }
    for (const s of this.spits) drawFishShot(ag, h.col(s.owner), s.kind, s.x, s.y, s.ang, t);
    for (const e of this.fx) {
      const k = Math.min(1, (now - e.born) / e.ms), col = h.col(e.owner), c = col(FISH_TINT[e.fish]), a = 1 - k;
      switch (e.kind) {
        case 'puff': drawVoidPuff(ag, col, e.x, e.y, k); break;
        case 'ring': drawVoidRing(ag, col, e.x, e.y, e.r * Phaser.Math.Easing.Quadratic.Out(k), k, false); break;
        case 'beam': drawBeam(ag, col, e.x, e.y, e.x1, e.y1, k); break;
        case 'zap': {
          // A chain of light, or (r < 0) the three claw-marks of a bite.
          const dx = e.x1 - e.x, dy = e.y1 - e.y, d = Math.max(1, Math.hypot(dx, dy)), nx = -dy / d, ny = dx / d;
          if (e.r < 0) { for (let i = -1; i <= 1; i++) { ag.lineStyle(2.4, i ? c : 0xffffff, a); ag.lineBetween(e.x1 + nx * 9 + i * 5, e.y1 + ny * 9, e.x1 - nx * 9 + i * 5, e.y1 - ny * 9); } ag.lineStyle(1.4, c, 0.4 * a); ag.lineBetween(e.x, e.y, e.x1, e.y1); break; }
          for (const [w, cc] of [[5, c], [1.8, 0xffffff]] as const) { ag.lineStyle(w, cc, (w > 3 ? 0.4 : 1) * a); ag.beginPath(); ag.moveTo(e.x, e.y); for (let i = 1; i < 6; i++) { const o = Math.sin(i * 12.9 + e.born) * 9; ag.lineTo(e.x + dx * i / 6 + nx * o, e.y + dy * i / 6 + ny * o); } ag.lineTo(e.x1, e.y1); ag.strokePath(); }
          break;
        }
        case 'tongue': { const q = k < 0.4 ? k / 0.4 : 1 - (k - 0.4) / 0.6, x = e.x + (e.x1 - e.x) * q, y = e.y + 5 + (e.y1 - e.y - 5) * q; ag.lineStyle(5, col(0x7a2048), 1); ag.lineBetween(e.x, e.y + 5, x, y); ag.lineStyle(2.4, col(0xff6a9a), 1); ag.lineBetween(e.x, e.y + 5, x, y); ag.fillStyle(col(0xff6a9a), 1); ag.fillCircle(x, y, 5); break; }
        case 'heal': { const y = e.y - 14 - 22 * k; ag.fillStyle(c, a); ag.fillCircle(e.x - 3, y, 3.4); ag.fillCircle(e.x + 3, y, 3.4); ag.fillTriangle(e.x - 6.2, y + 1.4, e.x + 6.2, y + 1.4, e.x, y + 8); break; }
        case 'burst': {
          const r = e.r * Phaser.Math.Easing.Cubic.Out(k);
          ag.fillStyle(col(0x07030e), 0.5 * a); ag.fillCircle(e.x, e.y, r); ag.lineStyle(4 * a + 1, c, a); ag.strokeCircle(e.x, e.y, r);
          for (let i = 0; i < 14; i++) { const q = i * 2.4 + e.born, o = r * (0.55 + 0.6 * ((i * 0.618) % 1)); ag.fillStyle(i % 3 ? col(0x140a24) : c, a); ag.fillCircle(e.x + Math.cos(q) * o, e.y + Math.sin(q) * o - 10 * Math.sin(k * Math.PI), 5 * a + 1); }
          break;
        }
      }
    }
  }
}
