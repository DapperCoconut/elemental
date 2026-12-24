import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import type { Owner } from './KitModule';
import type { ArcanaHost } from './ArcanaKit';
import type { BaseAvatar } from './ElementVisuals';
import { elementBodyTexture, makeElementAvatar } from './ElementAvatars';
import { AR, School, drawDesertTornado, drawWisp } from './ArcanaVisuals';
import { FireWreath, bombMarker } from './FireVisuals';
import { LifeFx } from './LifeVisuals';
import { StoneGolem, StoneShield, stoneChunkLayered } from './EarthVisuals';
import { coverBurst, drawBey, drawCloud, drawCover, knockBlast, pierceBurst, beyBurst } from './AirBladeVisuals';

const BOTH: Owner[] = ['player', 'npc'];
const ID = (c: number): number => c;

// ── The familiar ─────────────────────────────────────────────────────────────
export const FAM_HP = 100;
/** The familiar is drawn (and hit) at ¾ of a fighter. */
const FAM_SCALE = 0.75;
const FAM_R = 16;
const FAM_SPEED = 190;
const WISP_MS = 20000;
/** How far from its caster the familiar will stray to fight. */
const LEASH = 330;
const FIRST_ULT_MS = 8000;
const ULT_MS = 25000;

/** Best Friend focus. Its damage is weighed in `ArcanaKit`. */
const FRIEND_HP = 150;
const FRIEND_ULT_MS = 16000;

// Every damage number below is half the real element's (the familiar's rule).
// ── Fire ─────────────────────────────────────────────────────────────────────
const F_BALL_CD = 900, F_BALL_DMG = 10, F_BALL_SPEED = 520, F_BALL_RANGE = 520;
const F_DASH_CD = 6000, F_DASH_DIST = 150, F_DASH_MS = 180, F_DASH_R = 60, F_DASH_DMG = 8;
const F_BOMB_CD = 7000, F_BOMB_FUSE = 1500, F_BOMB_R = 80, F_BOMB_DMG = 12;
const F_BODY_SPEED = 1.5, F_BODY_DPS = 2;
const F_NUKE_CHANNEL = 2000, F_NUKE_R = 170, F_NUKE_DMG = 30;
/** Standing on the volcano realm's lava. */
const LAVA_DMG_MULT = 1.35, LAVA_CD_MULT = 0.65;
// ── Water ────────────────────────────────────────────────────────────────────
const W_CUT_CD = 450, W_CUT_DMG = 4, W_CUT_SPEED = 620, W_CUT_RANGE = 560;
const W_SPLASH_CD = 6000, W_SPLASH_R = 60, W_SPLASH_MS = 2500, W_SPLASH_TICK = 500, W_SPLASH_DMG = 3;
const W_DAGGER_CD = 6000, W_DAGGER_CHARGE = 800, W_DAGGER_DMG = 12, W_DAGGER_SPEED = 900;
const W_RAIN_MS = 3000, W_RAIN_EVERY = 50, W_RAIN_R = 26, W_RAIN_DMG = 3, W_RAIN_SPREAD = 160;
// ── Life ─────────────────────────────────────────────────────────────────────
const L_PETAL_CD = 900, L_PETAL_DMG = 4, L_PETAL_SPEED = 480, L_PETAL_SPREAD = 15 * Math.PI / 180;
const L_PLANT_CD = 6000, L_PLANT_MAX = 3, L_PLANT_HP = 40, L_PLANT_SHOT_MS = 1400, L_PLANT_DMG = 4, L_PLANT_RANGE = 320;
const L_FERT_CD = 10000, L_FERT_MS = 5000;
const L_THRIVE_MS = 5000;
/** The jungle realm: plants are tougher and heal. */
const JUNGLE_PLANT_HP_MULT = 1.5, JUNGLE_PLANT_REGEN = 3;
// ── Air ──────────────────────────────────────────────────────────────────────
const A_STAB_CD = 1000, A_STAB_DMG = 7, A_STAB_PER_STEALTH = 0.18, A_STAB_REACH = 62, A_STAB_LUNGE = 40, A_STAB_LUNGE_PER = 0.8;
const A_STEALTH_PS = 12, A_DODGE = 0.33;
const A_KNOCK_CD = 9000, A_KNOCK_RANGE = 100, A_KNOCK_HALF = 0.62, A_KNOCK_DMG = 5, A_KNOCK_SHOVE = 380;
const A_COVER_CD = 18000, A_COVER_HP = 15, A_COVER_DECAY = 5, A_COVER_DECAY_MS = 3000;
const A_BEY_MS = 5000, A_BEY_R = 30, A_BEY_TICK = 150, A_BEY_DMG = 3, A_BEY_SPEED = 300;
/** Air's Q merged with the desert's tornado. */
const A_BEY_BIG_MS = 8000, A_BEY_BIG_R = 52;
const A_CLOUDS = 2, A_CLOUD_R = 70;
// ── Earth ────────────────────────────────────────────────────────────────────
const E_SHIELD_HP = 25, E_SHIELD_HP_CAVE = 60, E_SHIELD_REGROW = 6000;
const E_BASH_CD = 2400, E_BASH_CHARGE = 500, E_BASH_DIST = 150, E_BASH_MS = 160, E_BASH_DMG = 12, E_BASH_STUN = 400;
const E_ROCK_CD = 12000, E_ROCK_MS = 8000, E_ROCK_R = 36, E_ROCK_DMG = 4, E_ROCK_HIT_MS = 500;
const E_QUAKE_CD = 10000, E_QUAKE_R = 110, E_QUAKE_MS = 5000, E_QUAKE_TICK = 600, E_QUAKE_TRIP = 0.35, E_QUAKE_DMG = 3, E_QUAKE_STUN = 500;
const E_GOLEM_MS = 8000, E_GOLEM_HP = 50, E_GOLEM_PUNCH_MS = 900, E_GOLEM_R = 55, E_GOLEM_DMG = 10;
/** Cave realm: odds an Earth familiar attack shakes a stalagmite loose. */
const CAVE_STALAG_CHANCE = 0.35;

interface FDash { sx: number; sy: number; ex: number; ey: number; t0: number; dur: number; kind: 'flame' | 'bash' | 'stab'; hit: Set<Fighter>; dmg: number }

export interface Fam {
  owner: Owner;
  el: School;
  x: number; y: number;
  facing: number;
  hp: number;
  wispUntil: number;
  cd: Map<string, number>;
  qReadyAt: number;
  busyUntil: number;
  lock: School | null;
  hitKeys: WeakSet<object>;
  hurtAt: number;
  // Fire
  flameBody: boolean;
  nukeAt: number;
  dash: FDash | null;
  // Water
  daggerAt: number;
  daggerAng: number;
  rainUntil: number;
  rainNext: number;
  rainTarget: Fighter | null;
  // Life
  thriveUntil: number;
  // Air
  stealth: number;
  coverHp: number;
  coverDecayAt: number;
  bey: { until: number; big: boolean; nextTick: number; vx: number; vy: number; spin: number } | null;
  // Earth
  shieldHp: number;
  shieldBrokeAt: number;
  bashAt: number;
  rocksUntil: number;
  rockHitAt: Map<Fighter, number>;
  golemUntil: number;
  golemHp: number;
  golemPunchAt: number;
  orbit: { hp: number[]; max: number; until: number; phase: number } | null;
  // Visuals
  avatar: BaseAvatar | null;
  body: Phaser.GameObjects.Image | null;
  shownEl: School | null;
  wreath: FireWreath | null;
  golem: StoneGolem | null;
  shield: StoneShield | null;
  orbitObjs: StoneShield[];
}

interface Plant { owner: Owner; x: number; y: number; hp: number; max: number; nextShot: number; fertUntil: number; born: number; aim: number }
interface Puddle { owner: Owner; x: number; y: number; until: number; nextTick: number; born: number }
interface Bomb { owner: Owner; x: number; y: number; at: number; g: Phaser.GameObjects.Graphics; born: number }
interface Quake { owner: Owner; x: number; y: number; until: number; nextTick: number; born: number; seed: number }
interface Cloud { owner: Owner; x: number; y: number; vx: number; vy: number; r: number; seed: number }
interface Drop { owner: Owner; x: number; y: number; at: number }

/**
 * The familiar: a small copy of the selected school's fighter that tags along and fights with that
 * element's own abilities at half damage. It is kit-owned (not a Fighter): it wears the real element's
 * rig — `makeElementAvatar` over the element's `elem-` body texture, both at ¾ scale, eyes on its
 * target — and its attacks are the real elements' projectiles and Fx painters. That body-plus-rig pair
 * is the light adapter: `BaseAvatar.update(delta, x, y, alpha)` is fed the familiar's own position
 * instead of a Fighter's, so no element Visuals needed changing.
 *
 * Each school's set is a simplified copy of the real kit:
 *   Fire — Fireball, Flame Dash, Pressure Bomb, Flame Body (auto while chasing), Q Flame Nuke.
 *   Water — Water Cut, Splash, Pressure Dagger, Q Pain Rain.
 *   Life — Petal Shotgun, Plant (up to 3 sunflowers that shoot), Fertilize, Q Thrive!.
 *   Air — Pierce the Skies (stealth banked in its two clouds), Knock, Cloud Cover, Q Tornado Blade.
 *   Earth — a front Shield, Bash, Rock Dance, Quake, Q Golem.
 */
export class ArcanaFamiliars {
  private fams: Record<Owner, Fam | null> = { player: null, npc: null };
  private plants: Plant[] = [];
  private puddles: Puddle[] = [];
  private bombs: Bomb[] = [];
  private quakes: Quake[] = [];
  private clouds: Cloud[] = [];
  private drops: Drop[] = [];

  constructor(private h: ArcanaHost) {}

  private friend(owner: Owner): boolean { return this.h.api.hasFocus(owner, 'arcana-friend'); }
  private maxHp(owner: Owner): number { return this.friend(owner) ? FRIEND_HP : FAM_HP; }

  get busy(): boolean {
    return !!(this.fams.player || this.fams.npc) || this.plants.length + this.puddles.length + this.bombs.length + this.quakes.length + this.clouds.length + this.drops.length > 0;
  }

  reset(): void {
    for (const o of BOTH) this.destroyFam(this.fams[o]);
    for (const b of this.bombs) b.g.destroy();
    this.fams = { player: null, npc: null };
    this.plants = [];
    this.puddles = [];
    this.bombs = [];
    this.quakes = [];
    this.clouds = [];
    this.drops = [];
  }

  private destroyFam(f: Fam | null): void {
    if (!f) return;
    f.avatar?.destroy();
    f.body?.destroy();
    f.wreath?.destroy();
    f.golem?.destroy();
    f.shield?.destroy();
    for (const o of f.orbitObjs) o.destroy();
  }

  private make(owner: Owner): Fam {
    const c = this.h.fighter(owner);
    return {
      owner, el: this.h.school(owner), x: c.x - 40, y: c.y + 30, facing: 0, hp: this.maxHp(owner), wispUntil: 0,
      cd: new Map(), qReadyAt: this.h.now + FIRST_ULT_MS, busyUntil: 0, lock: null, hitKeys: new WeakSet(), hurtAt: -1e9,
      flameBody: false, nukeAt: 0, dash: null,
      daggerAt: 0, daggerAng: 0, rainUntil: 0, rainNext: 0, rainTarget: null,
      thriveUntil: 0,
      stealth: 0, coverHp: 0, coverDecayAt: 0, bey: null,
      shieldHp: E_SHIELD_HP, shieldBrokeAt: -1e9, bashAt: 0, rocksUntil: 0, rockHitAt: new Map(), golemUntil: 0, golemHp: 0, golemPunchAt: 0,
      orbit: null,
      avatar: null, body: null, shownEl: null, wreath: null, golem: null, shield: null, orbitObjs: [],
    };
  }

  // ── Reads (all side-effect free) ─────────────────────────────────────────

  state(owner: Owner): Fam | null { return this.fams[owner]; }
  private now(): number { return this.h.now; }
  isWisp(owner: Owner): boolean { const f = this.fams[owner]; return !!f && this.now() < f.wispUntil; }
  hpOf(owner: Owner): number { return this.fams[owner]?.hp ?? 0; }
  ultReady(owner: Owner): boolean { const f = this.fams[owner]; return !!f && this.now() >= f.qReadyAt && !(f.el === 'earth' && this.h.realms.realmOf(owner) === 'earth'); }

  /** Where the familiar stands, if it is a familiar right now (not a wisp). */
  bodyOf(owner: Owner): { x: number; y: number } | null {
    const f = this.fams[owner];
    if (!f || this.isWisp(owner)) return null;
    return { x: f.x, y: f.y };
  }

  /** Can it be hit? A wisp or a meditating familiar is out of reach. */
  private hittable(f: Fam | null): f is Fam {
    return !!f && this.now() >= f.wispUntil && !this.h.meditating(f.owner);
  }

  private radius(f: Fam): number {
    if (this.now() < f.golemUntil) return 30;
    if (f.bey) return f.bey.big ? A_BEY_BIG_R : A_BEY_R;
    return FAM_R;
  }

  // ── Damage and healing ───────────────────────────────────────────────────

  /**
   * Hurt `owner`'s familiar. `by` is the side that dealt it (undefined: the owner's own Phoenix
   * Flight); it lands on the dealer's sim, and an online hit on the opponent's familiar is relayed.
   */
  damage(owner: Owner, amt: number, x: number, y: number, fromNet: boolean, by?: Owner): void {
    const f = this.fams[owner];
    if (!this.hittable(f) || amt <= 0) return;
    const h = this.h;
    if (!fromNet) {
      const decider = by ?? owner;
      if (!h.simulates(decider)) return;
      if (by === 'player' && owner === 'npc' && h.api.isOnline && !h.api.isInvasion) h.api.broadcast(`arc-fd:${Math.round(amt)}`);
    }
    const now = this.now();
    // Life's Q in the jungle: untouchable.
    if (now < f.thriveUntil && h.realms.realmOf(owner) === 'life') return;
    // Air: a stealthy familiar slips some hits; cloud cover soaks the rest.
    if (f.el === 'air' && Math.random() < (f.stealth / 100) * A_DODGE) { h.fx[owner].air.flash(f.x, f.y, 14); return; }
    if (f.el === 'air' && f.coverHp > 0) {
      const soak = Math.min(f.coverHp, amt);
      f.coverHp -= soak;
      amt -= soak;
      if (f.coverHp <= 0) coverBurst(h.fx[owner].air, ID, f.x, f.y, true);
      if (amt <= 0) return;
    }
    // Earth E shared shields, then the golem's extra stone.
    if (f.orbit) {
      for (let i = 0; i < f.orbit.hp.length && amt > 0; i++) {
        if (f.orbit.hp[i] <= 0) continue;
        const soak = Math.min(f.orbit.hp[i], amt);
        f.orbit.hp[i] -= soak;
        amt -= soak;
        if (f.orbit.hp[i] <= 0) h.fx[owner].earth.shatter(f.x, f.y, i * 2, 0x6d5c45, 6);
      }
      if (amt <= 0) return;
    }
    if (now < f.golemUntil && f.golemHp > 0) {
      const soak = Math.min(f.golemHp, amt);
      f.golemHp -= soak;
      amt -= soak;
      if (amt <= 0) return;
    }
    // Thrive!: the hit is split over the plants instead.
    if (now < f.thriveUntil) {
      const mine = this.plants.filter((p) => p.owner === owner);
      if (mine.length) {
        for (const p of mine) p.hp -= amt / mine.length;
        return;
      }
    }
    f.hp -= amt;
    f.hurtAt = now;
    if (f.hp <= 0) this.die(f);
  }

  private die(f: Fam): void {
    f.hp = 0;
    f.wispUntil = this.now() + WISP_MS;
    f.bey = null;
    f.dash = null;
    f.nukeAt = 0;
    f.golemUntil = 0;
    f.orbit = null;
    f.flameBody = false;
    this.h.fx[f.owner].life.healBloom(f.x, f.y, 26, 6, AR.mana);
    this.h.sfx(f.owner, 'ghost-wail', f.x, 1.6, 0.35);
  }

  heal(owner: Owner, amt: number): void {
    const f = this.fams[owner];
    if (!f || this.isWisp(owner)) return;
    f.hp = Math.min(this.maxHp(owner), f.hp + amt);
  }

  setHp(owner: Owner, hp: number): void {
    const f = this.fams[owner];
    if (!f) return;
    if (hp <= 0 && !this.isWisp(owner)) this.die(f);
    else if (hp > 0) { if (this.isWisp(owner)) f.wispUntil = 0; f.hp = hp; }
  }

  shortenWisp(owner: Owner, ms: number): void {
    const f = this.fams[owner];
    if (f && this.isWisp(owner)) f.wispUntil -= ms;
  }

  moveTo(owner: Owner, x: number, y: number): void {
    const f = this.fams[owner];
    if (!f) return;
    f.x = x; f.y = y;
  }

  giveOrbit(owner: Owner, n: number, hp: number, ms: number): void {
    const f = this.fams[owner];
    if (!f || this.isWisp(owner)) return;
    f.orbit = { hp: Array.from({ length: n }, () => hp), max: hp, until: this.now() + ms, phase: 0 };
  }

  /** Teleportation: the familiar comes back whole, in the realm's form, and stays in it. */
  onRealm(owner: Owner, sc: School): void {
    let f = this.fams[owner];
    if (!f) { f = this.make(owner); this.fams[owner] = f; }
    f.wispUntil = 0;
    f.hp = this.maxHp(owner);
    f.lock = sc;
    this.setEl(f, sc);
    this.h.fx[owner].life.healBloom(f.x, f.y, 30, 6, AR.mana);
  }

  /** A blast from the side opposite `owner` reaching the familiar or its plants. */
  aoeHit(owner: Owner, x: number, y: number, r: number, dmg: number): void {
    const f = this.fams[owner];
    const by: Owner = owner === 'player' ? 'npc' : 'player';
    if (this.hittable(f) && Math.hypot(f.x - x, f.y - y) <= r + this.radius(f)) this.damage(owner, dmg, x, y, false, by);
    if (!this.h.simulates(by)) return;
    for (const p of this.plants) if (p.owner === owner && Math.hypot(p.x - x, p.y - y) <= r + 12) this.hurtPlant(p, dmg);
  }

  /** A line strike (a knife, a dash, a beam) from the side opposite `owner`. `key` hits once. */
  lineHit(owner: Owner, x0: number, y0: number, x1: number, y1: number, halfW: number, dmg: number, key?: object | string): void {
    const f = this.fams[owner];
    if (!this.hittable(f)) return;
    if (this.h.segDist(f.x, f.y, x0, y0, x1, y1) > halfW + this.radius(f)) return;
    if (key && typeof key === 'object') {
      if (f.hitKeys.has(key)) return;
      f.hitKeys.add(key);
    }
    this.damage(owner, dmg, x1, y1, false, owner === 'player' ? 'npc' : 'player');
  }

  pointHit(owner: Owner, x: number, y: number, r: number): boolean {
    const f = this.fams[owner];
    return this.hittable(f) && Math.hypot(f.x - x, f.y - y) <= r + this.radius(f);
  }

  private hurtPlant(p: Plant, dmg: number): void {
    // Thrive! in the jungle keeps the plants safe too.
    const f = this.fams[p.owner];
    if (f && this.now() < f.thriveUntil && this.h.realms.realmOf(p.owner) === 'life') return;
    p.hp -= dmg;
  }

  // ── Frame ────────────────────────────────────────────────────────────────

  update(dt: number, delta: number): void {
    const h = this.h;
    for (const owner of BOTH) {
      const live = h.isArcana(owner) && h.alive(h.fighter(owner));
      let f = this.fams[owner];
      if (!h.isArcana(owner)) {
        if (f) { this.destroyFam(f); this.fams[owner] = null; }
        continue;
      }
      if (!f) { f = this.make(owner); this.fams[owner] = f; }
      if (!h.realms.realmOf(owner)) f.lock = null;
      this.setEl(f, f.lock ?? h.school(owner));
      if (!live) continue;
      this.updateFam(f, dt);
    }
    this.scanProjectiles();
    this.updatePlants(dt);
    this.updateZones();
    this.updateClouds(dt);
    for (const o of BOTH) this.updateVisual(this.fams[o], delta);
  }

  private setEl(f: Fam, el: School): void {
    if (f.el === el) return;
    f.el = el;
    f.flameBody = false;
    f.bey = null;
    f.dash = null;
    f.nukeAt = 0;
    f.daggerAt = 0;
    f.golemUntil = 0;
    f.stealth = 0;
    f.coverHp = 0;
    f.shieldHp = this.h.realms.realmOf(f.owner) === 'earth' ? E_SHIELD_HP_CAVE : E_SHIELD_HP;
  }

  private ready(f: Fam, key: string): boolean { return this.now() >= (f.cd.get(`${f.el}:${key}`) ?? 0); }

  private spend(f: Fam, key: string, ms: number): void {
    const lava = this.lava(f);
    f.cd.set(`${f.el}:${key}`, this.now() + ms * (lava ? LAVA_CD_MULT : 1));
  }

  private lava(f: Fam): boolean { return f.el === 'fire' && this.h.realms.onLava(f.owner, f.x, f.y); }
  private dmg(f: Fam, base: number): number { return base * (this.lava(f) ? LAVA_DMG_MULT : 1); }

  private updateFam(f: Fam, dt: number): void {
    const h = this.h;
    const now = this.now();
    const c = h.fighter(f.owner);
    const wisp = now < f.wispUntil;
    const med = h.meditating(f.owner);
    if (wisp || med) {
      // Drift beside the caster.
      const gx = c.x - 34, gy = c.y - 30;
      f.x += (gx - f.x) * Math.min(1, dt * 4);
      f.y += (gy - f.y) * Math.min(1, dt * 4);
      f.facing = Math.atan2(c.y - f.y, c.x - f.x);
      f.flameBody = false;
      return;
    }
    if (f.wispUntil > 0 && now >= f.wispUntil) { f.wispUntil = 0; f.hp = this.maxHp(f.owner); h.fx[f.owner].life.healBloom(f.x, f.y, 26, 6, AR.mana); }

    const target = h.nearestTarget(f.owner, c.x, c.y, 700) ?? h.nearestTarget(f.owner, f.x, f.y, 500);
    if (target) f.facing = Math.atan2(target.y - f.y, target.x - f.x);
    const sim = h.simulates(f.owner);

    // Ongoing moves own the body first.
    if (f.dash) { this.stepDash(f); return; }
    if (f.bey) { this.stepBey(f, target, dt); return; }
    if (f.orbit && (now >= f.orbit.until || f.orbit.hp.every((x) => x <= 0))) f.orbit = null;
    if (f.orbit) f.orbit.phase += dt * 2.2;

    // Flame Body: on while chasing; it costs HP except in the volcano.
    if (f.el === 'fire') {
      f.flameBody = !!target && Math.hypot(target.x - f.x, target.y - f.y) > 280;
      if (f.flameBody && h.realms.realmOf(f.owner) !== 'fire' && sim) f.hp = Math.max(1, f.hp - F_BODY_DPS * dt);
    }
    // Air: stealth banks in clouds; cover wears down (not in the desert).
    if (f.el === 'air') {
      const desert = h.realms.realmOf(f.owner) === 'air';
      if (this.inCloud(f) || h.realms.inCloud(f.owner, f.x, f.y)) {
        f.stealth = Math.min(100, f.stealth + A_STEALTH_PS * (f.coverHp > 0 ? 2 : 1) * (desert ? 2 : 1) * dt);
      }
      if (f.coverHp > 0 && !desert && now >= f.coverDecayAt) {
        f.coverDecayAt = now + A_COVER_DECAY_MS;
        f.coverHp = Math.max(0, f.coverHp - A_COVER_DECAY);
      }
    }
    if (f.el === 'earth') {
      const max = h.realms.realmOf(f.owner) === 'earth' ? E_SHIELD_HP_CAVE : E_SHIELD_HP;
      if (f.shieldHp <= 0 && now - f.shieldBrokeAt > E_SHIELD_REGROW) f.shieldHp = max;
      if (f.shieldHp > max) f.shieldHp = max;
    }

    // Channels.
    if (f.nukeAt > 0) {
      if (now >= f.nukeAt) this.nukeGo(f, target);
      return;
    }
    if (f.daggerAt > 0) {
      if (now >= f.daggerAt) {
        f.daggerAt = 0;
        const a = target ? Math.atan2(target.y - f.y, target.x - f.x) : f.daggerAng;
        h.shoot(f.owner, 'proj-water', f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 20, a, W_DAGGER_SPEED, W_DAGGER_DMG, 1.7);
        h.fx[f.owner].water.muzzleSpray(f.x, f.y, a, 1.2);
        h.sfx(f.owner, 'water-jet', f.x, 0.9, 0.4);
        f.avatar?.play('punch', a);
      }
      return;
    }
    if (f.bashAt > 0) {
      if (now >= f.bashAt) {
        f.bashAt = 0;
        const a = f.facing;
        const end = h.clamp(f.x + Math.cos(a) * E_BASH_DIST, f.y + Math.sin(a) * E_BASH_DIST);
        f.dash = { sx: f.x, sy: f.y, ex: end.x, ey: end.y, t0: now, dur: E_BASH_MS, kind: 'bash', hit: new Set(), dmg: E_BASH_DMG };
        h.sfx(f.owner, 'stone-slam', f.x, 1.3, 0.4);
        f.avatar?.play('dash', a);
      }
      return;
    }
    if (now < f.busyUntil) return;

    // Movement.
    const range = f.el === 'air' ? 50 : f.el === 'earth' ? 80 : f.el === 'life' ? 240 : 280;
    let gx: number, gy: number;
    if (target && Math.hypot(target.x - c.x, target.y - c.y) < 650) {
      const away = Math.atan2(f.y - target.y, f.x - target.x);
      gx = target.x + Math.cos(away) * range;
      gy = target.y + Math.sin(away) * range;
      const dc = Math.hypot(gx - c.x, gy - c.y);
      if (dc > LEASH) { gx = c.x + (gx - c.x) * LEASH / dc; gy = c.y + (gy - c.y) * LEASH / dc; }
    } else {
      const side = f.owner === 'player' ? -1 : 1;
      gx = c.x + side * 46;
      gy = c.y + 34;
    }
    const sp = FAM_SPEED * (f.flameBody ? F_BODY_SPEED : 1);
    const d = Math.hypot(gx - f.x, gy - f.y);
    if (d > 6) {
      const step = Math.min(d, sp * dt);
      f.x += (gx - f.x) / d * step;
      f.y += (gy - f.y) / d * step;
      if (!target) f.facing = Math.atan2(gy - f.y, gx - f.x);
    }
    const cl = h.clamp(f.x, f.y, 14);
    f.x = cl.x; f.y = cl.y;

    if (!sim || !target) return;
    const dist = Math.hypot(target.x - f.x, target.y - f.y);
    switch (f.el) {
      case 'fire': this.aiFire(f, target, dist); break;
      case 'water': this.aiWater(f, target, dist); break;
      case 'life': this.aiLife(f, target, dist); break;
      case 'air': this.aiAir(f, target, dist); break;
      case 'earth': this.aiEarth(f, target, dist); break;
    }
  }

  private ultGo(f: Fam): void { f.qReadyAt = this.now() + (this.friend(f.owner) ? FRIEND_ULT_MS : ULT_MS); }

  // ── Fire ─────────────────────────────────────────────────────────────────

  private aiFire(f: Fam, t: Fighter, dist: number): void {
    const h = this.h;
    const now = this.now();
    const a = Math.atan2(t.y - f.y, t.x - f.x);
    if (now >= f.qReadyAt && dist < 200) {
      this.ultGo(f);
      f.nukeAt = now + F_NUKE_CHANNEL;
      h.sfx(f.owner, 'inferno', f.x, 1.2, 0.45);
      f.avatar?.play('raise', a, F_NUKE_CHANNEL);
      return;
    }
    if (this.ready(f, 'dash') && dist < 200 && dist > 60) {
      this.spend(f, 'dash', F_DASH_CD);
      const end = h.clamp(f.x + Math.cos(a) * F_DASH_DIST, f.y + Math.sin(a) * F_DASH_DIST);
      f.dash = { sx: f.x, sy: f.y, ex: end.x, ey: end.y, t0: now, dur: F_DASH_MS, kind: 'flame', hit: new Set(), dmg: this.dmg(f, F_DASH_DMG) };
      h.sfx(f.owner, 'dash', f.x, 1.2, 0.35);
      f.avatar?.play('dash', a);
      return;
    }
    if (this.ready(f, 'bomb') && dist < 380) {
      this.spend(f, 'bomb', F_BOMB_CD);
      this.bombs.push({ owner: f.owner, x: t.x, y: t.y, at: now + F_BOMB_FUSE, g: h.api.scene.add.graphics().setDepth(3.6), born: now });
      f.avatar?.play('slam', a);
      h.sfx(f.owner, 'trap-set', t.x, 1.2, 0.3);
      if (h.realms.realmOf(f.owner) === 'earth') this.maybeStalag(f, t);
      return;
    }
    if (this.ready(f, 'ball') && dist < F_BALL_RANGE) {
      this.spend(f, 'ball', F_BALL_CD);
      const sx = f.x + Math.cos(a) * 24, sy = f.y + Math.sin(a) * 24;
      h.shoot(f.owner, 'proj-fire', sx, sy, a, F_BALL_SPEED, this.dmg(f, F_BALL_DMG));
      h.fx[f.owner].fire.muzzleFlash(sx, sy, a, 0.7);
      h.sfx(f.owner, 'fireball', f.x, 1.3, 0.3);
      f.avatar?.play('punch', a);
    }
  }

  private nukeGo(f: Fam, t: Fighter | null): void {
    const h = this.h;
    f.nukeAt = 0;
    h.aoe(f.owner, f.x, f.y, h.splash(f.owner, F_NUKE_R), this.dmg(f, F_NUKE_DMG));
    h.fx[f.owner].fire.explosion(f.x, f.y, h.splash(f.owner, F_NUKE_R), { shards: 20, smoke: 6 });
    h.fx[f.owner].fire.firePillar(f.x, f.y, 40, 140);
    h.api.scene.cameras.main.shake(220, 0.006);
    h.sfx(f.owner, 'explosion-large', f.x, 1.1, 0.55);
    // The volcano answers Fire's Q.
    if (h.realms.realmOf(f.owner) === 'fire') h.realms.erupt(f.owner, t);
  }

  // ── Water ────────────────────────────────────────────────────────────────

  private aiWater(f: Fam, t: Fighter, dist: number): void {
    const h = this.h;
    const now = this.now();
    const a = Math.atan2(t.y - f.y, t.x - f.x);
    if (now >= f.qReadyAt && dist < 450) {
      this.ultGo(f);
      f.rainUntil = now + W_RAIN_MS;
      f.rainNext = now;
      f.rainTarget = t;
      f.avatar?.play('raise', a);
      h.sfx(f.owner, 'rain', t.x, 1, 0.5);
      if (h.realms.realmOf(f.owner) === 'water') h.realms.spawnPiranhas(f.owner, t);
      return;
    }
    if (this.ready(f, 'splash') && dist < 420) {
      this.spend(f, 'splash', W_SPLASH_CD);
      this.puddles.push({ owner: f.owner, x: t.x, y: t.y, until: now + W_SPLASH_MS, nextTick: now + 200, born: now });
      h.fx[f.owner].water.splash(t.x, t.y, h.splash(f.owner, W_SPLASH_R), { drops: 10 });
      h.sfx(f.owner, 'splash', t.x, 1.1, 0.35);
      f.avatar?.play('slam', a);
      return;
    }
    if (this.ready(f, 'dagger') && dist < 520) {
      this.spend(f, 'dagger', W_DAGGER_CD);
      f.daggerAt = now + W_DAGGER_CHARGE;
      f.daggerAng = a;
      return;
    }
    if (this.ready(f, 'cut') && dist < W_CUT_RANGE) {
      this.spend(f, 'cut', W_CUT_CD);
      const sx = f.x + Math.cos(a) * 24, sy = f.y + Math.sin(a) * 24;
      h.shoot(f.owner, 'proj-water', sx, sy, a, W_CUT_SPEED, W_CUT_DMG, 0.8);
      h.fx[f.owner].water.muzzleSpray(sx, sy, a, 0.6);
      f.avatar?.play('punch', a);
    }
  }

  // ── Life ─────────────────────────────────────────────────────────────────

  private plantMax(owner: Owner): number { return L_PLANT_HP * (this.h.realms.realmOf(owner) === 'life' ? JUNGLE_PLANT_HP_MULT : 1); }

  private aiLife(f: Fam, t: Fighter, dist: number): void {
    const h = this.h;
    const now = this.now();
    const a = Math.atan2(t.y - f.y, t.x - f.x);
    const mine = this.plants.filter((p) => p.owner === f.owner);
    if (now >= f.qReadyAt && (f.hp < 70 || dist < 220)) {
      this.ultGo(f);
      f.thriveUntil = now + L_THRIVE_MS;
      h.fx[f.owner].life.bloomBurst(f.x, f.y, 60, 12);
      h.sfx(f.owner, 'vine-grow', f.x, 1, 0.45);
      f.avatar?.play('raise', a);
      return;
    }
    if (this.ready(f, 'plant') && mine.length < L_PLANT_MAX) {
      this.spend(f, 'plant', L_PLANT_CD);
      const p = h.clamp(f.x + Math.cos(a) * 60 + (Math.random() - 0.5) * 60, f.y + Math.sin(a) * 60 + (Math.random() - 0.5) * 60, 30);
      const max = this.plantMax(f.owner);
      this.plants.push({ owner: f.owner, x: p.x, y: p.y, hp: max, max, nextShot: now + 600, fertUntil: 0, born: now, aim: a });
      h.fx[f.owner].life.bloomBurst(p.x, p.y, 26, 6);
      h.sfx(f.owner, 'vine-grow', p.x, 1.3, 0.3);
      f.avatar?.play('slam', a);
      return;
    }
    if (this.ready(f, 'fert') && mine.length >= 2) {
      this.spend(f, 'fert', L_FERT_CD);
      for (const p of mine) {
        p.hp = Math.min(p.max, p.hp + p.max * 0.5);
        p.fertUntil = now + L_FERT_MS;
        h.fx[f.owner].life.healBloom(p.x, p.y, 22, 6, 0xffe98a);
      }
      h.sfx(f.owner, 'bloom', f.x, 1.1, 0.35);
      return;
    }
    if (this.ready(f, 'petal') && dist < 420) {
      this.spend(f, 'petal', L_PETAL_CD);
      for (const off of [-L_PETAL_SPREAD, 0, L_PETAL_SPREAD]) {
        const aa = a + off;
        const sx = f.x + Math.cos(aa) * 22, sy = f.y + Math.sin(aa) * 22;
        h.shoot(f.owner, 'proj-life', sx, sy, aa, L_PETAL_SPEED, L_PETAL_DMG);
        h.fx[f.owner].life.petalMuzzle(sx, sy, aa, 0.6);
      }
      f.avatar?.play('punch', a);
    }
  }

  private updatePlants(dt: number): void {
    const h = this.h;
    const now = this.now();
    for (let i = this.plants.length - 1; i >= 0; i--) {
      const p = this.plants[i];
      const jungle = h.realms.realmOf(p.owner) === 'life';
      if (jungle) {
        p.max = Math.max(p.max, L_PLANT_HP * JUNGLE_PLANT_HP_MULT);
        p.hp = Math.min(p.max, p.hp + JUNGLE_PLANT_REGEN * dt);
      }
      if (p.hp <= 0 || !h.isArcana(p.owner)) {
        h.fx[p.owner].life.wilt(p.x, p.y, 20);
        this.plants.splice(i, 1);
        continue;
      }
      const t = h.nearestTarget(p.owner, p.x, p.y, L_PLANT_RANGE);
      if (t) p.aim = Math.atan2(t.y - p.y, t.x - p.x);
      if (!t || now < p.nextShot || !h.simulates(p.owner)) continue;
      const fert = jungle || now < p.fertUntil;
      p.nextShot = now + L_PLANT_SHOT_MS * (fert ? 0.5 : 1);
      h.shoot(p.owner, 'proj-life', p.x + Math.cos(p.aim) * 14, p.y - 8 + Math.sin(p.aim) * 14, p.aim, L_PETAL_SPEED, L_PLANT_DMG);
    }
  }

  // ── Air ──────────────────────────────────────────────────────────────────

  private inCloud(f: Fam): boolean {
    return this.clouds.some((c) => c.owner === f.owner && Math.hypot((f.x - c.x) / 1, (f.y - c.y) / 0.62) < c.r);
  }

  private aiAir(f: Fam, t: Fighter, dist: number): void {
    const h = this.h;
    const now = this.now();
    const a = Math.atan2(t.y - f.y, t.x - f.x);
    if (now >= f.qReadyAt && dist < 360) {
      this.ultGo(f);
      const big = h.realms.consumeTornado(f.owner);
      f.bey = { until: now + (big ? A_BEY_BIG_MS : A_BEY_MS) + f.stealth * 20, big, nextTick: now, vx: 0, vy: 0, spin: 0 };
      beyBurst(h.fx[f.owner].air, ID, f.x, f.y, false);
      h.sfx(f.owner, 'tornado', f.x, big ? 0.8 : 1.1, 0.5);
      return;
    }
    if (this.ready(f, 'cover') && (f.hp < 70 || Math.random() < 0.01)) {
      this.spend(f, 'cover', A_COVER_CD);
      f.coverHp = A_COVER_HP;
      f.coverDecayAt = now + A_COVER_DECAY_MS;
      coverBurst(h.fx[f.owner].air, ID, f.x, f.y, false);
      h.sfx(f.owner, 'rain', f.x, 1.5, 0.3);
      return;
    }
    if (this.ready(f, 'knock') && dist < A_KNOCK_RANGE) {
      this.spend(f, 'knock', A_KNOCK_CD);
      for (const e of h.targetsOf(f.owner)) {
        if (Math.hypot(e.x - f.x, e.y - f.y) > A_KNOCK_RANGE + h.bodyR(e)) continue;
        if (Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(e.y - f.y, e.x - f.x) - a)) > A_KNOCK_HALF) continue;
        h.hurt(f.owner, e, A_KNOCK_DMG, f.x, f.y);
        h.push(e, Math.cos(a) * A_KNOCK_SHOVE, Math.sin(a) * A_KNOCK_SHOVE, 170);
      }
      knockBlast(h.fx[f.owner].air, ID, f.x, f.y, a, A_KNOCK_RANGE, A_KNOCK_HALF);
      h.sfx(f.owner, 'gust', f.x, 1.2, 0.35);
      f.avatar?.play('clap', a);
      return;
    }
    const lunge = A_STAB_LUNGE + f.stealth * A_STAB_LUNGE_PER;
    if (this.ready(f, 'stab') && dist < lunge + A_STAB_REACH) {
      this.spend(f, 'stab', A_STAB_CD);
      const go = Math.max(0, Math.min(lunge, dist - 26));
      const end = h.clamp(f.x + Math.cos(a) * go, f.y + Math.sin(a) * go, 14);
      f.dash = { sx: f.x, sy: f.y, ex: end.x, ey: end.y, t0: now, dur: 90, kind: 'stab', hit: new Set(), dmg: A_STAB_DMG + f.stealth * A_STAB_PER_STEALTH };
      pierceBurst(h.fx[f.owner].air, ID, f.x, f.y, a, go + A_STAB_REACH, f.stealth / 100, false);
      f.stealth = 0;
      h.sfx(f.owner, 'stab', f.x, 1.3, 0.35);
      f.avatar?.play('punch', a, 200);
    }
  }

  private stepBey(f: Fam, t: Fighter | null, dt: number): void {
    const h = this.h;
    const now = this.now();
    const b = f.bey!;
    if (now >= b.until) {
      beyBurst(h.fx[f.owner].air, ID, f.x, f.y, true);
      f.bey = null;
      return;
    }
    const tx = t?.x ?? h.fighter(f.owner).x, ty = t?.y ?? h.fighter(f.owner).y;
    const a = Math.atan2(ty - f.y, tx - f.x);
    b.vx += Math.cos(a) * 900 * dt;
    b.vy += Math.sin(a) * 900 * dt;
    const sp = Math.hypot(b.vx, b.vy);
    const max = A_BEY_SPEED * (b.big ? 1.15 : 1);
    if (sp > max) { b.vx *= max / sp; b.vy *= max / sp; }
    f.x += b.vx * dt;
    f.y += b.vy * dt;
    const bd = h.api.bounds;
    if (f.x < bd.left + 20 || f.x > bd.right - 20) b.vx *= -0.8;
    if (f.y < bd.top + 20 || f.y > bd.bottom - 20) b.vy *= -0.8;
    const cl = h.clamp(f.x, f.y, 20);
    f.x = cl.x; f.y = cl.y;
    b.spin += dt * 20;
    if (now >= b.nextTick && h.simulates(f.owner)) {
      b.nextTick = now + A_BEY_TICK;
      const r = b.big ? A_BEY_BIG_R : A_BEY_R;
      for (const e of h.targetsOf(f.owner)) {
        if (Math.hypot(e.x - f.x, e.y - f.y) <= r + h.bodyR(e)) h.hurt(f.owner, e, A_BEY_DMG, f.x, f.y);
      }
    }
  }

  // ── Earth ────────────────────────────────────────────────────────────────

  private aiEarth(f: Fam, t: Fighter, dist: number): void {
    const h = this.h;
    const now = this.now();
    const a = Math.atan2(t.y - f.y, t.x - f.x);
    const cave = h.realms.realmOf(f.owner) === 'earth';
    if (now < f.golemUntil) {
      if (now >= f.golemPunchAt && dist < E_GOLEM_R + h.bodyR(t) + 20) {
        f.golemPunchAt = now + E_GOLEM_PUNCH_MS;
        h.aoe(f.owner, f.x + Math.cos(a) * 30, f.y + Math.sin(a) * 30, h.splash(f.owner, E_GOLEM_R), E_GOLEM_DMG);
        f.golem?.swing(Math.random() < 0.5 ? 'punch' : 'pound');
        h.fx[f.owner].earth.impact(f.x + Math.cos(a) * 40, f.y + Math.sin(a) * 40, 34, { crater: false });
        h.sfx(f.owner, 'stone-slam', f.x, 0.9, 0.45);
      }
      return;
    }
    // Earth has no Q in the cave.
    if (!cave && now >= f.qReadyAt && dist < 300) {
      this.ultGo(f);
      f.golemUntil = now + E_GOLEM_MS;
      f.golemHp = E_GOLEM_HP;
      f.golemPunchAt = now + 400;
      f.shieldHp = 0;
      f.shieldBrokeAt = now;
      h.fx[f.owner].earth.impact(f.x, f.y, 60, { shards: 10 });
      h.sfx(f.owner, 'golem-ritual', f.x, 1.2, 0.5);
      return;
    }
    if (this.ready(f, 'quake') && dist < 300) {
      this.spend(f, 'quake', E_QUAKE_CD);
      this.quakes.push({ owner: f.owner, x: t.x, y: t.y, until: now + E_QUAKE_MS, nextTick: now + E_QUAKE_TICK, born: now, seed: Math.random() * 10 });
      h.fx[f.owner].earth.crater(t.x, t.y, h.splash(f.owner, E_QUAKE_R) * 0.6);
      h.sfx(f.owner, 'quake', t.x, 1.2, 0.45);
      f.avatar?.play('slam', a);
      // Quake is what shakes the cave's stalagmites loose.
      if (cave) for (let i = 0; i < 3; i++) h.realms.stalagmite(f.owner, t.x + (Math.random() - 0.5) * 140, t.y + (Math.random() - 0.5) * 140);
      return;
    }
    if (this.ready(f, 'rocks')) {
      this.spend(f, 'rocks', E_ROCK_CD);
      f.rocksUntil = now + E_ROCK_MS;
      h.sfx(f.owner, 'stone-rise', f.x, 1.3, 0.35);
      f.avatar?.play('flex', a);
      return;
    }
    if (this.ready(f, 'bash') && dist < 180) {
      this.spend(f, 'bash', E_BASH_CD);
      f.bashAt = now + E_BASH_CHARGE;
      f.facing = a;
      if (cave) this.maybeStalag(f, t);
    }
  }

  private maybeStalag(f: Fam, t: Fighter): void {
    if (Math.random() < CAVE_STALAG_CHANCE) this.h.realms.stalagmite(f.owner, t.x + (Math.random() - 0.5) * 80, t.y + (Math.random() - 0.5) * 80);
  }

  private stepDash(f: Fam): void {
    const h = this.h;
    const d = f.dash!;
    const k = Math.min(1, (this.now() - d.t0) / d.dur);
    f.x = d.sx + (d.ex - d.sx) * k;
    f.y = d.sy + (d.ey - d.sy) * k;
    if (h.simulates(f.owner) && d.kind !== 'flame') {
      for (const t of h.targetsOf(f.owner)) {
        if (d.hit.has(t)) continue;
        const reach = d.kind === 'stab' ? A_STAB_REACH : 26;
        const a = Math.atan2(d.ey - d.sy, d.ex - d.sx);
        if (h.segDist(t.x, t.y, d.sx, d.sy, f.x + Math.cos(a) * reach, f.y + Math.sin(a) * reach) > h.bodyR(t) + 18) continue;
        d.hit.add(t);
        h.hurt(f.owner, t, d.dmg, f.x, f.y);
        if (d.kind === 'bash') {
          h.stun(f.owner, t, E_BASH_STUN);
          h.fx[f.owner].earth.impact(t.x, t.y, 28, { crater: false });
          d.ex = f.x; d.ey = f.y; d.dur = Math.max(1, this.now() - d.t0);
        }
      }
    }
    if (k >= 1) {
      if (d.kind === 'flame') {
        h.aoe(f.owner, f.x, f.y, h.splash(f.owner, F_DASH_R), d.dmg);
        h.fx[f.owner].fire.dashTrail(d.sx, d.sy, d.ex, d.ey);
        h.fx[f.owner].fire.explosion(f.x, f.y, h.splash(f.owner, F_DASH_R), { shards: 6, smoke: 1 });
      }
      f.dash = null;
    }
  }

  // ── Zones: puddles, bombs, quakes, rain ──────────────────────────────────

  private updateZones(): void {
    const h = this.h;
    const now = this.now();
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const p = this.puddles[i];
      if (now >= p.until) { this.puddles.splice(i, 1); continue; }
      if (now >= p.nextTick) { p.nextTick = now + W_SPLASH_TICK; h.aoe(p.owner, p.x, p.y, h.splash(p.owner, W_SPLASH_R), W_SPLASH_DMG, { dot: true }); }
    }
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      if (now < b.at) continue;
      h.aoe(b.owner, b.x, b.y, h.splash(b.owner, F_BOMB_R), F_BOMB_DMG);
      h.fx[b.owner].fire.explosion(b.x, b.y, h.splash(b.owner, F_BOMB_R), { shards: 10, smoke: 3 });
      h.sfx(b.owner, 'explosion-medium', b.x, 1.2, 0.4);
      b.g.destroy();
      this.bombs.splice(i, 1);
    }
    for (let i = this.quakes.length - 1; i >= 0; i--) {
      const q = this.quakes[i];
      if (now >= q.until) { this.quakes.splice(i, 1); continue; }
      if (now < q.nextTick) continue;
      q.nextTick = now + E_QUAKE_TICK;
      for (const t of h.targetsOf(q.owner)) {
        if (Math.hypot(t.x - q.x, t.y - q.y) > h.splash(q.owner, E_QUAKE_R) || Math.random() > E_QUAKE_TRIP) continue;
        h.hurt(q.owner, t, E_QUAKE_DMG, q.x, q.y, true);
        h.stun(q.owner, t, E_QUAKE_STUN);
        h.fx[q.owner].earth.grit(t.x, t.y + 12, 6);
        if (h.realms.realmOf(q.owner) === 'earth') h.realms.stalagmite(q.owner, t.x + (Math.random() - 0.5) * 50, t.y + (Math.random() - 0.5) * 50);
      }
    }
    // Pain Rain: drops fall round the target, each a little splash.
    for (const o of BOTH) {
      const f = this.fams[o];
      if (!f || now >= f.rainUntil) continue;
      while (now >= f.rainNext && now < f.rainUntil) {
        f.rainNext += W_RAIN_EVERY;
        const t = f.rainTarget && h.alive(f.rainTarget) ? f.rainTarget : null;
        const cx = t?.x ?? f.x, cy = t?.y ?? f.y;
        const a = Math.random() * Math.PI * 2, r = Math.random() * W_RAIN_SPREAD;
        const p = h.clamp(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 6);
        this.drops.push({ owner: o, x: p.x, y: p.y, at: now + 250 });
      }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (now < d.at) continue;
      h.aoe(d.owner, d.x, d.y, h.splash(d.owner, W_RAIN_R), W_RAIN_DMG);
      h.fx[d.owner].water.dropImpact(d.x, d.y, 12);
      this.drops.splice(i, 1);
    }
    // Rock Dance contact.
    for (const o of BOTH) {
      const f = this.fams[o];
      if (!f || f.el !== 'earth' || now >= f.rocksUntil || this.isWisp(o) || !h.simulates(o)) continue;
      for (let k = 0; k < 2; k++) {
        const a = now * 0.004 + k * Math.PI;
        const rx = f.x + Math.cos(a) * E_ROCK_R, ry = f.y + Math.sin(a) * E_ROCK_R;
        for (const t of h.targetsOf(o)) {
          if (Math.hypot(t.x - rx, t.y - ry) > h.bodyR(t) + 10) continue;
          if ((f.rockHitAt.get(t) ?? -1e9) + E_ROCK_HIT_MS > now) continue;
          f.rockHitAt.set(t, now);
          h.hurt(o, t, E_ROCK_DMG, rx, ry);
          if (h.realms.realmOf(o) === 'earth') this.maybeStalag(f, t);
        }
      }
    }
  }

  private updateClouds(dt: number): void {
    const h = this.h;
    const b = h.api.bounds;
    for (const o of BOTH) {
      const f = this.fams[o];
      const want = f && f.el === 'air' && !this.isWisp(o) ? A_CLOUDS : 0;
      const have = this.clouds.filter((c) => c.owner === o).length;
      if (have < want) {
        for (let i = have; i < want; i++) {
          const a = Math.random() * Math.PI * 2;
          this.clouds.push({
            owner: o, x: b.left + 80 + Math.random() * (b.width - 160), y: b.top + 80 + Math.random() * (b.height - 160),
            vx: Math.cos(a) * 18, vy: Math.sin(a) * 12, r: A_CLOUD_R, seed: Math.random() * 10,
          });
        }
      } else if (have > want) {
        this.clouds = this.clouds.filter((c) => c.owner !== o);
      }
    }
    for (const c of this.clouds) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.x < b.left + 40 || c.x > b.right - 40) c.vx *= -1;
      if (c.y < b.top + 40 || c.y > b.bottom - 40) c.vy *= -1;
    }
  }

  // ── Enemy shots against the familiar, its shield, its plants; the beyblade's catch ─

  private scanProjectiles(): void {
    const h = this.h;
    const fams = BOTH.map((o) => this.fams[o]).filter((f): f is Fam => this.hittable(f));
    if (!fams.length && !this.plants.length) return;
    const now = this.now();
    for (const o of h.api.projectiles.getChildren()) {
      const p = o as Projectile;
      if (!p.active || p.isHeal) continue;
      const po = h.projOwner(p);
      let spent = false;
      for (const f of fams) {
        if (f.owner === po) continue;
        const d = Math.hypot(p.x - f.x, p.y - f.y);
        // The beyblade swallows shots and throws them back.
        if (f.bey && d < (f.bey.big ? A_BEY_BIG_R : A_BEY_R) + 22) {
          const tex = p.texture.key, dmg = p.damage;
          h.spend(p);
          const t = h.nearestTarget(f.owner, f.x, f.y);
          const a = t ? Math.atan2(t.y - f.y, t.x - f.x) : Math.random() * Math.PI * 2;
          h.shoot(f.owner, tex, f.x + Math.cos(a) * 30, f.y + Math.sin(a) * 30, a, 560, dmg);
          h.fx[f.owner].air.flash(f.x, f.y, 20);
          spent = true;
          break;
        }
        // Earth's shield takes shots from the front.
        if (f.el === 'earth' && f.shieldHp > 0 && now >= f.golemUntil && d < 34) {
          const a = Math.atan2(p.y - f.y, p.x - f.x);
          if (Math.abs(Phaser.Math.Angle.Wrap(a - f.facing)) < Math.PI / 3) {
            f.shieldHp -= p.damage;
            if (f.shieldHp <= 0) { f.shieldHp = 0; f.shieldBrokeAt = now; f.shield?.shatter(h.fx[f.owner].earth); h.sfx(f.owner, 'shield-break', f.x, 1.3, 0.35); }
            h.spend(p);
            spent = true;
            break;
          }
        }
        if (d < this.radius(f) + 6) {
          this.damage(f.owner, p.damage, p.x, p.y, false, po);
          h.spend(p);
          spent = true;
          break;
        }
      }
      if (spent) continue;
      for (const pl of this.plants) {
        if (pl.owner === po || Math.hypot(p.x - pl.x, p.y - pl.y) > 16) continue;
        if (h.simulates(po)) this.hurtPlant(pl, p.damage);
        h.spend(p);
        break;
      }
    }
  }

  /** Nothing to do at the body overlap: the familiar has no body. Kept for the registry call. */
  catchProjectile(_proj: Projectile): boolean { return false; }

  // ── Visuals ──────────────────────────────────────────────────────────────

  private updateVisual(f: Fam | null, delta: number): void {
    if (!f) return;
    const h = this.h;
    const scene = h.api.scene;
    const now = this.now();
    const shown = h.isArcana(f.owner) && h.alive(h.fighter(f.owner));
    const wisp = now < f.wispUntil;
    const med = h.meditating(f.owner);
    const golem = now < f.golemUntil;
    const asBody = shown && !wisp && !med && !golem && !f.bey;
    if (f.shownEl !== f.el || (f.avatar && !(f.body?.active ?? false))) {
      f.avatar?.destroy();
      f.body?.destroy();
      f.shownEl = f.el;
      const tex = elementBodyTexture(scene, f.el);
      f.body = tex ? scene.add.image(f.x, f.y, tex).setDepth(5).setScale(FAM_SCALE) : null;
      f.avatar = makeElementAvatar(f.el, scene, ID);
      f.avatar?.setRigScale(FAM_SCALE);
    }
    const covered = f.el === 'air' && f.coverHp > 0;
    const alpha = asBody ? (covered ? 0.45 : 1) : 0;
    f.body?.setPosition(f.x, f.y).setAlpha(alpha).setVisible(alpha > 0);
    if (f.body && now - f.hurtAt < 120) f.body.setTintFill(0xffffff); else f.body?.clearTint();
    if (f.avatar) {
      f.avatar.setFacing(f.facing);
      f.avatar.setIntensity(f.flameBody ? 1.25 : 1);
      f.avatar.setHold(f.nukeAt > 0 || f.daggerAt > 0 || f.bashAt > 0 ? 'charge' : null, f.facing);
      f.avatar.update(delta, f.x, f.y, alpha);
    }
    // Flame Body's wreath.
    const wreathOn = asBody && f.el === 'fire' && f.flameBody;
    if (wreathOn && !f.wreath) f.wreath = new FireWreath(scene, ID, 22, 1, 4.5, 9);
    if (!wreathOn && f.wreath) { f.wreath.destroy(); f.wreath = null; }
    f.wreath?.update(delta, f.x, f.y, 1);
    // The golem.
    if (golem && shown && !wisp) {
      if (!f.golem) f.golem = new StoneGolem(scene, ID, 6);
      f.golem.update(delta, f.x, f.y, f.golemHp / E_GOLEM_HP, f.facing);
    } else if (f.golem) { f.golem.destroy(); f.golem = null; }
    // Earth's shield.
    const shieldOn = asBody && f.el === 'earth' && f.shieldHp > 0;
    if (shieldOn) {
      if (!f.shield) f.shield = new StoneShield(scene, ID, { depth: 7 });
      const cave = h.realms.realmOf(f.owner) === 'earth';
      f.shield.setEnhanced(cave);
      f.shield.setHp(f.shieldHp / (cave ? E_SHIELD_HP_CAVE : E_SHIELD_HP));
      f.shield.setCharge(f.bashAt > 0 ? 1 - (f.bashAt - now) / E_BASH_CHARGE : 0);
      f.shield.setPose(f.x + Math.cos(f.facing) * 20, f.y + Math.sin(f.facing) * 20, f.facing);
      f.shield.update(delta);
    } else if (f.shield) { f.shield.destroy(); f.shield = null; }
    // Shared Earth Spellbook shields.
    const orbitN = f.orbit && !wisp ? f.orbit.hp.filter((x) => x > 0).length : 0;
    while (f.orbitObjs.length > orbitN) f.orbitObjs.pop()!.destroy();
    while (f.orbitObjs.length < orbitN) f.orbitObjs.push(new StoneShield(scene, ID, { depth: 7 }));
    f.orbitObjs.forEach((o, i) => {
      const a = (f.orbit?.phase ?? 0) + (i / Math.max(1, orbitN)) * Math.PI * 2;
      o.setPose(f.x + Math.cos(a) * 34, f.y + Math.sin(a) * 34, a);
      o.setHp(1);
      o.update(delta);
    });
  }

  draw(): void {
    const h = this.h;
    const gg = h.groundGfx;
    const ag = h.airGfx;
    const sg = h.skyGfx;
    const now = this.now();
    const t = h.t;
    // Air familiars' clouds (Air's own art).
    for (const c of this.clouds) drawCloud(ag, ID, c.x, c.y, c.r, t, c.seed, false, 0.55);
    // Puddles, quakes.
    for (const p of this.puddles) {
      const k = Math.min(1, (now - p.born) / 200) * Math.min(1, (p.until - now) / 400);
      gg.fillStyle(0x0066bb, 0.35 * k);
      gg.fillEllipse(p.x, p.y, this.h.splash(p.owner, W_SPLASH_R) * 2, this.h.splash(p.owner, W_SPLASH_R) * 1.3);
      gg.lineStyle(2, 0x88ddff, 0.6 * k);
      gg.strokeEllipse(p.x, p.y, this.h.splash(p.owner, W_SPLASH_R) * 2 * (0.8 + 0.2 * Math.sin(t * 5)), this.h.splash(p.owner, W_SPLASH_R) * 1.3 * (0.8 + 0.2 * Math.sin(t * 5)));
    }
    for (const q of this.quakes) {
      const k = Math.min(1, (q.until - now) / 500);
      gg.lineStyle(2.4, 0x1c1409, 0.8 * k);
      for (let i = 0; i < 7; i++) {
        const a = q.seed + (i / 7) * Math.PI * 2;
        const m = this.h.splash(q.owner, E_QUAKE_R) * (0.5 + 0.1 * Math.sin(i * 3 + q.seed));
        gg.lineBetween(q.x, q.y, q.x + Math.cos(a) * m, q.y + Math.sin(a) * m);
        gg.lineBetween(q.x + Math.cos(a) * m, q.y + Math.sin(a) * m, q.x + Math.cos(a + 0.3) * this.h.splash(q.owner, E_QUAKE_R), q.y + Math.sin(a + 0.3) * this.h.splash(q.owner, E_QUAKE_R));
      }
      gg.lineStyle(1.5, 0xccaa66, 0.5 * k);
      gg.strokeCircle(q.x, q.y, this.h.splash(q.owner, E_QUAKE_R));
    }
    for (const b of this.bombs) bombMarker(b.g, ID, b.x, b.y, (now - b.born) / F_BOMB_FUSE, 1);
    for (const d of this.drops) {
      const k = 1 - (d.at - now) / 250;
      ag.lineStyle(2, 0x88ddff, 0.8);
      ag.lineBetween(d.x, d.y - 60 * (1 - k) - 14, d.x, d.y - 60 * (1 - k));
    }
    // Plants (Life's own plant art).
    for (const p of this.plants) {
      const fert = h.realms.realmOf(p.owner) === 'life' || now < p.fertUntil;
      LifeFx.drawPlant(gg, ID, 'sunflower', p.x, p.y, t, { hp: p.hp / p.max, fert, aim: p.aim, scale: 0.8 });
    }
    for (const o of BOTH) {
      const f = this.fams[o];
      if (!f || !h.isArcana(o) || !h.alive(h.fighter(o))) continue;
      const wisp = now < f.wispUntil;
      if (wisp || h.meditating(o)) {
        drawWisp(ag, h.col(o), f.x, f.y, t, f.facing, 1, wisp ? 0.55 : 1);
        if (wisp) {
          const k = (f.wispUntil - now) / WISP_MS;
          sg.lineStyle(2, AR.lilac, 0.7);
          sg.beginPath();
          sg.arc(f.x, f.y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Phaser.Math.Clamp(k, 0, 1));
          sg.strokePath();
        }
        continue;
      }
      if (f.bey) {
        // Merged with the desert's tornado: the funnel towers over the top.
        if (f.bey.big) drawDesertTornado(ag, f.x, f.y, A_BEY_BIG_R * 0.7, t, 0.8);
        drawBey(ag, ID, f.x, f.y, f.bey.spin, t, (f.bey.until - now) / (f.bey.big ? A_BEY_BIG_MS : A_BEY_MS), 0, 0, f.bey.big ? 1 : 0.8);
      }
      if (f.el === 'air' && f.coverHp > 0) drawCover(ag, ID, f.x, f.y, t, f.coverHp / A_COVER_HP, 0.9);
      if (f.el === 'earth' && now < f.rocksUntil) {
        for (let k = 0; k < 2; k++) {
          const a = now * 0.004 + k * Math.PI;
          stoneChunkLayered(ag, ID, f.x + Math.cos(a) * E_ROCK_R, f.y + Math.sin(a) * E_ROCK_R, a, 12, 7, 1, k);
        }
      }
      if (now < f.thriveUntil) {
        ag.lineStyle(2, 0x44ff88, 0.6);
        for (const p of this.plants) if (p.owner === o) ag.lineBetween(f.x, f.y, p.x, p.y - 6);
        if (h.realms.realmOf(o) === 'life') { ag.lineStyle(3, 0xe8ffd0, 0.7); ag.strokeCircle(f.x, f.y, 24 + Math.sin(t * 8) * 2); }
      }
      if (f.nukeAt > 0) {
        const k = 1 - (f.nukeAt - now) / F_NUKE_CHANNEL;
        ag.lineStyle(3, 0xff6600, 0.8);
        ag.strokeCircle(f.x, f.y, this.h.splash(f.owner, F_NUKE_R) * (1 - k) + 20);
        ag.fillStyle(0xffdd33, 0.2 + 0.3 * k);
        ag.fillCircle(f.x, f.y, 14 + 10 * k);
      }
      if (f.daggerAt > 0) {
        ag.fillStyle(0x88ddff, 0.7);
        ag.fillCircle(f.x + Math.cos(f.facing) * 18, f.y + Math.sin(f.facing) * 18, 4 + 4 * (1 - (f.daggerAt - now) / W_DAGGER_CHARGE));
      }
      if (this.lava(f)) {
        ag.fillStyle(0xff8800, 0.25 + 0.1 * Math.sin(t * 9));
        ag.fillCircle(f.x, f.y, 24);
      }
      // HP bar, and the familiar's tag so it reads as yours or theirs.
      const y = f.y - (now < f.golemUntil ? 52 : 30);
      sg.fillStyle(0x000000, 0.55);
      sg.fillRoundedRect(f.x - 17, y - 3, 34, 6, 3);
      sg.fillStyle(o === 'player' ? 0x7cff8a : 0xff6a6a, 0.95);
      sg.fillRoundedRect(f.x - 16, y - 2, 32 * Phaser.Math.Clamp(f.hp / this.maxHp(o), 0, 1), 4, 2);
      sg.fillStyle(h.col(o)(AR.mana), 0.9);
      sg.fillCircle(f.x - 21, y, 2.6);
      if (f.el === 'air' && f.stealth > 1) {
        sg.fillStyle(0xe4f2ff, 0.8);
        sg.fillRect(f.x - 16, y + 4, 32 * f.stealth / 100, 1.6);
      }
    }
  }
}
