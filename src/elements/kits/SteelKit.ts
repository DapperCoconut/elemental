import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { GRAFT_HP_MULT, GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  Sheen, SteelAvatar, SteelColorFn, TurretView,
  drawBehemothShadow, drawBullet, drawCrate, drawCrosshair, drawExplosion, drawMergeFlash, drawRocket,
  drawScaffold, drawTurret, drawTurretWreck, drawWrenchArc,
} from './SteelVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const STEEL_ELEMENT_ID = 'steel';
export const STEEL_ID = {
  wrench: 'steel-wrench',
  construct: 'steel-construct',
  strapon: 'steel-strapon',
  wrangle: 'steel-wrangle',
  behemoth: 'steel-behemoth',
};

// ── Monkeying Around (Click) ──────────────────────────────────────────────────
const WRENCH_REACH = 78;
const WRENCH_HALF = 1.05;
const WRENCH_DMG = 11;
const WRENCH_PUSH_PX = 70;
const WRENCH_PUSH_MS = 180;
/** A turret the wrench catches leaves at this speed (heavier tiers a little slower). */
const LAUNCH_SPEED = 620;
const WRENCH_FX_MS = 260;

// ── Turrets ───────────────────────────────────────────────────────────────────
type Tier = 1 | 2 | 3 | 4;
interface TierStats {
  r: number; hp: number; range: number;
  /** Time between volleys (a single shell, or the start of a burst). */
  every: number;
  /** Rounds in a volley, and the gap between them. */
  burst: number; gap: number;
  dmg: number; speed: number; spread: number;
  kind: 'shell' | 'round';
}
const TIERS: Record<Tier, TierStats> = {
  1: { r: 14, hp: 30, range: 170, every: 1300, burst: 1, gap: 0, dmg: 8, speed: 260, spread: 0, kind: 'shell' },
  // "Fires 2.5 as quick."
  2: { r: 17, hp: 60, range: 190, every: 520, burst: 1, gap: 0, dmg: 8, speed: 280, spread: 0, kind: 'shell' },
  3: { r: 20, hp: 100, range: 220, every: 1500, burst: 12, gap: 60, dmg: 2.5, speed: 560, spread: 0.09, kind: 'round' },
  4: { r: 25, hp: 170, range: 250, every: 1400, burst: 16, gap: 50, dmg: 2.5, speed: 600, spread: 0.08, kind: 'round' },
};
/** Elite (Behemoth) and hybrid turrets reach this much farther. */
const ELITE_RANGE = 1.45;
const BUILD_MS = 2000;
const BUILD_REACH = 140;
const MAX_TURRETS = 10;
const GUN_TURN = 7;
/** Sliding friction on a loose turret (per second, exponential). */
const SLIDE_FRICTION = 2.6;
const WALL_RESTITUTION = 0.55;
/** A moving turret faster than this rams whoever it meets. */
const RAM_SPEED = 220;
const RAM_DMG = 12;
const RAM_PUSH_PX = 60;
const RAM_REARM_MS = 650;

// ── Destroyer rockets ────────────────────────────────────────────────────────
const ROCKETS = 4;
const ROCKET_GAP = 150;
const ROCKET_RELOAD_MS = 7000;
const ROCKET_SPEED = 430;
const ROCKET_DMG = 12;
const ROCKET_R = 58;

// ── Strap-on (R) ─────────────────────────────────────────────────────────────
const STRAP_REACH = 220;
const BOOST_MS = 5500;
const BOOST_ACCEL = 540;
const BOOST_DRAG = 1.35;
/** Spin picked up from hitting a wall, and how fast it bleeds off. */
const WALL_SPIN = 2.4;
const SPIN_DECAY = 1.4;
/** Torque that turns a booster pinned against a wall away from it, so nothing sticks in a corner. */
const PIN_TORQUE = 7;

// ── Wrangle (F) ──────────────────────────────────────────────────────────────
const WRANGLE_MS = 8000;
const WRANGLE_RANGE = 900;
const WRANGLE_RELAY_MS = 180;

// ── The Behemoth (Q) ─────────────────────────────────────────────────────────
const PLANE_MS = 2600;
const CRATES = 6;
const CRATE_FALL_MS = 1500;
const CRATE_OPEN_MS = 350;
const CRATE_SPREAD_X = 250;
const CRATE_SPREAD_Y = 80;

// ── Focuses ──────────────────────────────────────────────────────────────────
/** Percussive: hit it until it works. */
const PERC_DMG = 16;
const PERC_MS = 5000;
const PERC_REPAIR = 25;
const PERC_RATE = 0.5;
const PERC_LAUNCH = 0.5;
/** Derby: a booster for every turret in reach. */
const DERBY_BOOST_MS = 8000;
const DERBY_RAM_DMG = 16;
const DERBY_WRENCH_DMG = 7;
const DERBY_RATE = 1.4;
/** Overwatch: everything hangs on the joystick. */
const WATCH_MS = 12000;
const WATCH_RATE = 0.7;
const WATCH_RANGE = 0.7;

// ── Online ───────────────────────────────────────────────────────────────────
const SYNC_MS = 200;

interface Booster { ang: number; spin: number; until: number }

interface Turret {
  id: number;
  owner: Owner;
  tier: Tier;
  sheen: Sheen;
  x: number; y: number; vx: number; vy: number;
  hp: number; maxHp: number;
  /** 'build' assembling until `readyAt`; 'crate' falling/opening until `readyAt`; 'live'. */
  state: 'build' | 'crate' | 'live';
  readyAt: number;
  born: number;
  /** Crate: where it was thrown out of the plane, and when it lands. */
  dropAt: number;
  aim: number;
  nextShot: number;
  burstLeft: number; burstNext: number; barrel: number;
  rockets: number; rocketReloadAt: number;
  salvoLeft: number; salvoNext: number; salvoX: number; salvoY: number;
  booster: Booster | null;
  ramRearm: Map<Fighter, number>;
  seed: number;
  legT: number;
  flashAt: number;
  hitAt: number;
  /** Online: position/health changed since the last sync batch. */
  dirty: boolean;
  bounces: number;
  /** Percussive: firing twice as fast until this time. */
  tunedUntil: number;
}

interface Bullet {
  owner: Owner; sheen: Sheen;
  x: number; y: number; vx: number; vy: number;
  dmg: number; until: number; kind: 'shell' | 'round';
}

interface Rocket {
  owner: Owner; sheen: Sheen;
  x: number; y: number; sx: number; sy: number; tx: number; ty: number;
  born: number; ms: number;
  /** Damage multiplier of the turret that fired it (Graft). */
  mult?: number;
}

interface Boom { x: number; y: number; r: number; born: number; ms: number; big: boolean }
interface Swing { ang: number; born: number }
interface Merge { x: number; y: number; r: number; born: number; sheen: Sheen }
interface Wreck { x: number; y: number; tier: Tier; sheen: Sheen; born: number; seed: number }
interface Push { f: Fighter; dx: number; dy: number; born: number; ms: number; done: number }

interface Side {
  swings: Swing[];
  wrangleUntil: number;
  /** Wrangle: the crosshair is held down at (wx, wy). */
  wrangleHold: boolean;
  wx: number; wy: number;
  wrangleRelayAt: number;
  rmbWasDown: boolean;
  /** Behemoth: the plane's pass (0 = none). */
  planeBorn: number;
  planeY: number; planeDir: number; planeAng: number;
  nextId: number;
}

const makeSide = (): Side => ({
  swings: [], wrangleUntil: 0, wrangleHold: false, wx: 0, wy: 0, wrangleRelayAt: 0, rmbWasDown: false,
  planeBorn: 0, planeY: 0, planeDir: 1, planeAng: 0, nextId: 1,
});

/**
 * Steel — a military mechanic with a giant wrench. See `src/elements/steel.ts` for the keys.
 *
 * - **Turrets** — kit-owned bodies with their own physics: a loose turret slides to a stop, a
 *   boosted one is pushed by real thrust, both bounce off the arena walls. Two of the owner's live
 *   turrets of the same tier that touch merge into the next tier (1 single → 2 double → 3 minigun
 *   → 4 destroyer). Elite (Behemoth) turrets reach farther and pass it on: elite + elite stays
 *   black, elite + ordinary is a hybrid. Turrets soak enemy shots and blasts and can be destroyed.
 * - **Monkeying Around** — a wrench arc: damage + knockback; any turret it catches is launched
 *   along the swing.
 * - **Construct** — a scaffold near the cursor that becomes a single turret after 2s.
 * - **Strap-on** — a booster on the turret nearest the cursor, thrusting from it toward the cursor. Wall hits
 *   reflect the turret and spin it (so the thrust changes direction); a booster pinned against a
 *   wall is torqued away from it, so it can never stick in a corner.
 * - **Wrangle** — 8s: holding click aims every turret at the cursor at any range; right-click
 *   launches every loaded destroyer missile at it. Rockets wait for the order while wrangling.
 * - **The Behemoth** — a cargo plane's shadow sweeps the arena and 6 crates parachute down,
 *   each opening into an elite single.
 *
 * Online, casts replay on both machines; the owner's sim is the only one that deals damage, merges
 * turrets or decides their health. `stl-mg` (merge), `stl-dx` (destroyed), `stl-ps` (positions +
 * health of moving/damaged turrets), `stl-wr` (the wrangle crosshair) and `stl-rk` (missile order)
 * keep the other machine's copy honest. Invasion: `api.enemies`, no projectile soaking.
 */
export class SteelKit implements KitModule {
  readonly id = STEEL_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: SteelColorFn;
  private readonly ncol: SteelColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private turrets: Turret[] = [];
  private bullets: Bullet[] = [];
  private rockets: Rocket[] = [];
  private booms: Boom[] = [];
  private merges: Merge[] = [];
  private wrecks: Wreck[] = [];
  private pushes: Push[] = [];
  private syncAt = 0;
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): SteelColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private isSteel(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === STEEL_ELEMENT_ID : this.api.npcElementId === STEEL_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private clamp(x: number, y: number, pad: number): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  /** Shove a body over `ms` (only the machine that owns the body moves it). */
  private push(f: Fighter, ang: number, px: number, ms: number): void {
    if (f.netGhost || f.knockbackImmune || f.unstoppable) return;
    this.pushes = this.pushes.filter((p) => p.f !== f);
    this.pushes.push({ f, dx: Math.cos(ang) * px, dy: Math.sin(ang) * px, born: this.now, ms, done: 0 });
  }

  private hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number): void {
    if (!this.simulates(owner) || !this.alive(f) || dmg <= 0) return;
    f.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y });
  }

  private mine(owner: Owner): Turret[] { return this.turrets.filter((t) => t.owner === owner); }
  private liveMine(owner: Owner): Turret[] { return this.turrets.filter((t) => t.owner === owner && t.state === 'live'); }
  private stats(t: Turret): TierStats { return TIERS[t.tier]; }
  private focus(owner: Owner, name: 'percussive' | 'derby' | 'overwatch'): boolean { return this.api.hasFocus(owner, `steel-${name}`); }
  private wrenchDmg(owner: Owner): number {
    return this.focus(owner, 'percussive') ? PERC_DMG : this.focus(owner, 'derby') ? DERBY_WRENCH_DMG : WRENCH_DMG;
  }
  private launchSpeed(owner: Owner, tier: Tier): number {
    return LAUNCH_SPEED * (1.15 - 0.15 * tier) * (this.focus(owner, 'percussive') ? PERC_LAUNCH : 1);
  }
  private wrangleMs(owner: Owner): number { return this.focus(owner, 'overwatch') ? WATCH_MS : WRANGLE_MS; }
  /** Multiplier on the time between a turret's shots. */
  private pace(t: Turret, wrangled: boolean): number {
    if (this.now < t.tunedUntil) return PERC_RATE;
    if (this.focus(t.owner, 'derby')) return DERBY_RATE;
    return wrangled && this.focus(t.owner, 'overwatch') ? WATCH_RATE : 1;
  }
  private range(t: Turret): number { return this.stats(t).range * (this.focus(t.owner, 'overwatch') ? WATCH_RANGE : 1) * (t.sheen === 'plain' ? 1 : ELITE_RANGE); }
  private speedOf(t: Turret): number { return Math.hypot(t.vx, t.vy); }

  wrangling(owner: Owner): boolean { return this.now < this.side(owner).wrangleUntil; }

  private makeTurret(owner: Owner, id: number, x: number, y: number, tier: Tier, sheen: Sheen, state: Turret['state'], readyAt: number): Turret {
    const st = TIERS[tier];
    return {
      id, owner, tier, sheen, x, y, vx: 0, vy: 0,
      hp: state === 'build' ? Math.round(st.hp * 0.6) : st.hp, maxHp: st.hp,
      state, readyAt, born: this.now, dropAt: this.now,
      aim: owner === 'player' ? -Math.PI / 2 : Math.PI / 2,
      nextShot: readyAt + 300, burstLeft: 0, burstNext: 0, barrel: 0,
      rockets: tier === 4 ? ROCKETS : 0, rocketReloadAt: 0,
      salvoLeft: 0, salvoNext: 0, salvoX: 0, salvoY: 0,
      booster: null, ramRearm: new Map(),
      seed: Math.random() * 10, legT: 0, flashAt: 0, hitAt: 0, dirty: false, bounces: 0, tunedUntil: 0,
    };
  }

  private allocId(owner: Owner): number { return this.side(owner).nextId++; }

  /** Over the cap: the oldest ordinary turret (else the oldest of all) is scrapped. */
  private enforceCap(owner: Owner): void {
    const mine = this.mine(owner);
    if (mine.length <= MAX_TURRETS) return;
    const pool = mine.filter((t) => t.sheen === 'plain');
    const victim = (pool.length ? pool : mine).reduce((a, b) => (a.born <= b.born ? a : b));
    this.destroyTurret(victim, false);
  }

  private destroyTurret(t: Turret, relay = true): void {
    const i = this.turrets.indexOf(t);
    if (i < 0) return;
    this.turrets.splice(i, 1);
    this.wrecks.push({ x: t.x, y: t.y, tier: t.tier, sheen: t.sheen, born: this.now, seed: t.seed });
    this.booms.push({ x: t.x, y: t.y, r: TIERS[t.tier].r * 2.2, born: this.now, ms: 420, big: t.tier >= 3 });
    this.sfx(t.owner, 'explosion-small', t.x, 1.1, 0.45);
    if (relay && this.simulates(t.owner)) this.relay(t.owner, `stl-dx:${t.id}`);
  }

  /** Turret health is decided by the owner's sim only. */
  private damageTurret(t: Turret, dmg: number): void {
    if (!this.simulates(t.owner) || dmg <= 0) return;
    t.hp -= dmg;
    t.hitAt = this.now;
    t.dirty = true;
    if (t.hp <= 0) this.destroyTurret(t);
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: the wrench arc. Bodies take damage and a shove; turrets are launched along the swing. */
  doWrench(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.side(owner).swings.push({ ang, born: this.now });
    this.avatar(owner)?.play('sweep', ang);
    const av = this.avatar(owner);
    if (av instanceof SteelAvatar) av.swing = 1;
    this.sfx(owner, 'whoosh', f.x, 0.8, 0.45);
    const inArc = (x: number, y: number, extra: number): boolean => {
      const d = Math.hypot(x - f.x, y - f.y);
      if (d > WRENCH_REACH + extra) return false;
      if (d < extra + 6) return true;
      return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - f.y, x - f.x) - ang)) <= WRENCH_HALF;
    };
    let clang = false;
    for (const e of this.targetsOf(owner)) {
      if (!inArc(e.x, e.y, this.bodyR(e))) continue;
      this.hurt(owner, e, this.wrenchDmg(owner), e.x, e.y);
      this.push(e, Math.atan2(e.y - f.y, e.x - f.x), WRENCH_PUSH_PX, WRENCH_PUSH_MS);
      this.sfx(owner, 'hit-heavy', e.x, 0.8, 0.5);
    }
    for (const t of this.turrets) {
      if (t.state === 'crate' || !inArc(t.x, t.y, TIERS[t.tier].r)) continue;
      if (t.state === 'build') continue;
      const sp = this.launchSpeed(owner, t.tier);
      t.vx = Math.cos(ang) * sp;
      t.vy = Math.sin(ang) * sp;
      // A boostered turret has its booster knocked round to thrust along the swing too.
      if (t.booster) {
        t.booster.ang = ang;
        t.booster.spin = 0;
      }
      t.flashAt = this.now;
      t.dirty = true;
      t.ramRearm.clear();
      if (t.owner !== owner) this.damageTurret(t, this.wrenchDmg(owner));
      else if (this.focus(owner, 'percussive')) {
        t.tunedUntil = this.now + PERC_MS;
        t.hp = Math.min(t.maxHp, t.hp + PERC_REPAIR);
      }
      clang = true;
    }
    if (clang) this.sfx(owner, 'clang', f.x, 1, 0.6);
  }

  /** E: a scaffold near the cursor; a single turret two seconds later. */
  doConstruct(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    let dx = tx - f.x;
    let dy = ty - f.y;
    const d = Math.hypot(dx, dy);
    if (d > BUILD_REACH) { dx *= BUILD_REACH / d; dy *= BUILD_REACH / d; }
    const p = this.clamp(f.x + dx, f.y + dy, TIERS[1].r + 4);
    const t = this.makeTurret(owner, this.allocId(owner), p.x, p.y, 1, 'plain', 'build', this.now + BUILD_MS);
    this.turrets.push(t);
    this.enforceCap(owner);
    this.avatar(owner)?.play('slam', Math.atan2(dy, dx));
    this.sfx(owner, 'gear-turn', p.x, 1, 0.5);
    this.sfx(owner, 'hammer-forge', p.x, 1.1, 0.35);
  }

  /** The turret a Strap-on cast at (tx, ty) would take: the live one nearest the cursor, within reach of the caster. */
  strapTarget(owner: Owner, tx: number, ty: number): Turret | null {
    const f = this.fighter(owner);
    let best: Turret | null = null;
    let bd = Infinity;
    for (const t of this.liveMine(owner)) {
      if (Math.hypot(t.x - f.x, t.y - f.y) > STRAP_REACH + TIERS[t.tier].r) continue;
      const d = Math.hypot(t.x - tx, t.y - ty);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  /** R: a booster on a nearby turret, thrusting toward the cursor. */
  doStrapOn(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const t = this.strapTarget(owner, tx, ty);
    this.avatar(owner)?.play('punch', Math.atan2(ty - f.y, tx - f.x));
    if (!t) return;
    // Thrust from the turret toward the cursor (from the caster, if the cursor is on the turret).
    const ang = Math.hypot(tx - t.x, ty - t.y) > 24 ? Math.atan2(ty - t.y, tx - t.x) : Math.atan2(ty - f.y, tx - f.x);
    const derby = this.focus(owner, 'derby');
    for (const u of derby ? this.liveMine(owner) : [t]) {
      if (Math.hypot(u.x - f.x, u.y - f.y) > STRAP_REACH + TIERS[u.tier].r) continue;
      u.booster = { ang: u === t ? ang : Math.atan2(ty - u.y, tx - u.x), spin: 0, until: this.now + (derby ? DERBY_BOOST_MS : BOOST_MS) };
      u.flashAt = this.now;
      u.dirty = true;
    }
    this.sfx(owner, 'mortar-launch', t.x, 1.2, 0.5);
  }

  /** F: the joystick comes out for 8 seconds. */
  doWrangle(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.wrangleUntil = this.now + this.wrangleMs(owner);
    s.wrangleHold = false;
    s.wx = f.x;
    s.wy = f.y;
    this.avatar(owner)?.play('flex');
    this.sfx(owner, 'digital-beep', f.x, 0.9, 0.5);
  }

  /** Q: the plane's pass and six crates. The crates are turrets in their 'crate' state. */
  doBehemoth(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const b = this.api.bounds;
    s.planeBorn = this.now;
    s.planeDir = tx >= f.x ? 1 : -1;
    s.planeY = f.y;
    s.planeAng = 0;
    const span = b.width + 1400;
    // Crates leave the plane as its belly passes their x.
    for (let i = 0; i < CRATES; i++) {
      const u = (i + 0.5) / CRATES;
      const jx = (((i * 37 + 11) % 17) / 17 - 0.5) * 50;
      const jy = (((i * 53 + 7) % 13) / 13 - 0.5) * 2 * CRATE_SPREAD_Y;
      const p = this.clamp(f.x + (u - 0.5) * 2 * CRATE_SPREAD_X * s.planeDir + jx, f.y + jy, TIERS[1].r + 6);
      const startX = s.planeDir > 0 ? b.left - 700 : b.right + 700;
      const over = Phaser.Math.Clamp(Math.abs(p.x - startX) / span, 0, 1);
      const dropAt = this.now + over * PLANE_MS;
      const t = this.makeTurret(owner, this.allocId(owner), p.x, p.y, 1, 'elite', 'crate', dropAt + CRATE_FALL_MS + CRATE_OPEN_MS);
      t.dropAt = dropAt;
      this.turrets.push(t);
    }
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'engine', f.x, 0.6, 0.9);
    this.api.scene.cameras.main.shake(PLANE_MS * 0.6, 0.0025);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
    this.turrets = [];
    this.bullets = [];
    this.rockets = [];
    this.booms = [];
    this.merges = [];
    this.wrecks = [];
    this.pushes = [];
    this.syncAt = 0;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.skyGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.skyGfx = this.hudGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.skyGfx) this.skyGfx = scene.add.graphics().setDepth(8.8);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(9.5);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new SteelAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isSteel('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isSteel('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isSteel('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isSteel('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isSteel('player') || this.isSteel('npc')) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.turrets.length || this.bullets.length || this.rockets.length || this.booms.length
      || this.merges.length || this.wrecks.length || this.pushes.length
      || BOTH.some((o) => this.side(o).planeBorn || this.side(o).swings.length));
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    const now = this.now;
    this.ensureLayers();
    this.ensureAvatars();

    for (const owner of BOTH) {
      const s = this.side(owner);
      s.swings = s.swings.filter((w) => now - w.born < WRENCH_FX_MS);
      if (s.planeBorn && now - s.planeBorn > PLANE_MS) s.planeBorn = 0;
      if (!this.wrangling(owner)) s.wrangleHold = false;
      // The bot's crosshair sits on its target.
      if (owner === 'npc' && this.simulates('npc') && this.wrangling('npc')) {
        const tg = this.nearestTarget('npc', this.api.npc.x, this.api.npc.y, Infinity);
        s.wrangleHold = !!tg;
        if (tg) { s.wx = tg.x; s.wy = tg.y; }
      }
    }

    this.tickTurrets(dt);
    this.tickMerges();
    this.tickSoak();
    this.tickBullets(dt);
    this.tickRockets();
    this.tickPushes();
    this.tickSync();

    this.booms = this.booms.filter((b) => now - b.born < b.ms);
    this.merges = this.merges.filter((m) => now - m.born < 420);
    this.wrecks = this.wrecks.filter((w) => now - w.born < 2600);
    this.draw();
    this.updateAvatars(delta);
  }

  private nearestTarget(owner: Owner, x: number, y: number, within: number): Fighter | null {
    let best: Fighter | null = null;
    let bd = within;
    for (const f of this.targetsOf(owner)) {
      const d = Math.hypot(f.x - x, f.y - y) - this.bodyR(f);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private tickTurrets(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (const t of [...this.turrets]) {
      if (!this.turrets.includes(t)) continue;
      const st = this.stats(t);
      if (t.state !== 'live') {
        if (now >= t.readyAt) {
          if (t.state === 'crate') this.sfx(t.owner, 'gear-turn', t.x, 1.3, 0.4);
          t.state = 'live';
          t.flashAt = now;
          if (t.sheen !== 'plain') this.enforceCap(t.owner);
        }
        continue;
      }

      // ── Motion ──
      if (t.booster && now >= t.booster.until) t.booster = null;
      if (t.booster) {
        const bo = t.booster;
        t.vx += Math.cos(bo.ang) * BOOST_ACCEL * dt;
        t.vy += Math.sin(bo.ang) * BOOST_ACCEL * dt;
        const k = Math.exp(-BOOST_DRAG * dt);
        t.vx *= k;
        t.vy *= k;
        bo.ang += bo.spin * dt;
        bo.spin *= Math.exp(-SPIN_DECAY * dt);
      } else {
        const k = Math.exp(-SLIDE_FRICTION * dt);
        t.vx *= k;
        t.vy *= k;
        if (Math.hypot(t.vx, t.vy) < 6) { t.vx = 0; t.vy = 0; }
      }
      const moving = t.vx !== 0 || t.vy !== 0;
      if (moving) {
        t.x += t.vx * dt;
        t.y += t.vy * dt;
        t.legT += this.speedOf(t) * dt * 0.06;
        t.dirty = true;
      }
      this.wallBounce(t, b, dt);

      // ── Ramming ──
      if (this.speedOf(t) > RAM_SPEED) {
        for (const e of this.targetsOf(t.owner)) {
          const d = Math.hypot(e.x - t.x, e.y - t.y);
          if (d > st.r + this.bodyR(e)) continue;
          if (now < (t.ramRearm.get(e) ?? 0)) continue;
          t.ramRearm.set(e, now + RAM_REARM_MS);
          const a = Math.atan2(e.y - t.y, e.x - t.x);
          this.hurt(t.owner, e, (this.focus(t.owner, 'derby') ? DERBY_RAM_DMG : RAM_DMG) * graftDamageMult(t), e.x, e.y);
          this.push(e, a, RAM_PUSH_PX, WRENCH_PUSH_MS);
          // The turret glances off.
          const vn = t.vx * Math.cos(a) + t.vy * Math.sin(a);
          if (vn > 0) { t.vx -= 1.4 * vn * Math.cos(a); t.vy -= 1.4 * vn * Math.sin(a); }
          if (t.booster) t.booster.spin += (t.bounces++ % 2 ? 1 : -1) * WALL_SPIN;
          t.flashAt = now;
          this.sfx(t.owner, 'clang', e.x, 0.8, 0.55);
        }
      }

      // ── Guns ──
      this.tickGun(t, st, dt);
    }
  }

  /**
   * Walls: reflect with restitution and pick up spin from the hit, so a booster's thrust changes
   * direction as it bounces. A booster still thrusting into a wall it is touching is turned away
   * from it every frame — corners cannot hold it.
   */
  private wallBounce(t: Turret, b: Phaser.Geom.Rectangle, dt: number): void {
    const r = this.stats(t).r;
    const hitNormals: { nx: number; ny: number }[] = [];
    if (t.x < b.left + r) { t.x = b.left + r; hitNormals.push({ nx: 1, ny: 0 }); }
    if (t.x > b.right - r) { t.x = b.right - r; hitNormals.push({ nx: -1, ny: 0 }); }
    if (t.y < b.top + r) { t.y = b.top + r; hitNormals.push({ nx: 0, ny: 1 }); }
    if (t.y > b.bottom - r) { t.y = b.bottom - r; hitNormals.push({ nx: 0, ny: -1 }); }
    for (const n of hitNormals) {
      const vn = t.vx * n.nx + t.vy * n.ny;
      if (vn < 0) {
        t.vx -= (1 + WALL_RESTITUTION) * vn * n.nx;
        t.vy -= (1 + WALL_RESTITUTION) * vn * n.ny;
        if (t.booster) {
          // Which way it spins: the side of the normal the thrust points to (head-on alternates).
          const cross = Math.cos(t.booster.ang) * n.ny - Math.sin(t.booster.ang) * n.nx;
          const sign = Math.abs(cross) > 0.08 ? Math.sign(cross) : (t.bounces % 2 ? 1 : -1);
          t.booster.spin += sign * WALL_SPIN * (0.6 + Math.min(1.4, -vn / 260));
        }
        t.bounces++;
        if (-vn > 120) this.sfx(t.owner, 'clang', t.x, 1.2, Math.min(0.5, -vn / 900));
      }
      if (t.booster) {
        const into = -(Math.cos(t.booster.ang) * n.nx + Math.sin(t.booster.ang) * n.ny);
        if (into > 0.05) {
          const cross = Math.cos(t.booster.ang) * n.ny - Math.sin(t.booster.ang) * n.nx;
          const sign = Math.abs(cross) > 0.02 ? Math.sign(cross) : (t.bounces % 2 ? 1 : -1);
          t.booster.ang += sign * PIN_TORQUE * into * dt;
        }
      }
    }
  }

  private tickGun(t: Turret, st: TierStats, dt: number): void {
    const now = this.now;
    const s = this.side(t.owner);
    let aimX: number | null = null;
    let aimY = 0;
    let held = false;
    const wrangled = this.wrangling(t.owner);
    if (wrangled && s.wrangleHold && Math.hypot(s.wx - t.x, s.wy - t.y) < WRANGLE_RANGE) {
      aimX = s.wx; aimY = s.wy;
      held = true;
    } else {
      const tg = this.nearestTarget(t.owner, t.x, t.y, this.range(t));
      if (tg) { aimX = tg.x; aimY = tg.y; }
    }
    const pace = this.pace(t, held);
    if (aimX !== null) {
      const want = Math.atan2(aimY - t.y, aimX - t.x);
      const diff = Phaser.Math.Angle.Wrap(want - t.aim);
      const step = GUN_TURN * dt;
      t.aim += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
      if (Math.abs(diff) < 0.35 && now >= t.nextShot && t.burstLeft === 0) {
        t.nextShot = now + st.every * pace;
        t.burstLeft = st.burst;
        t.burstNext = now;
      }
      // Missiles: on their own unless the joystick is out.
      if (t.tier === 4 && !wrangled && t.rockets === ROCKETS && t.salvoLeft === 0) this.orderSalvo(t, aimX, aimY);
    }
    while (t.burstLeft > 0 && now >= t.burstNext) {
      t.burstLeft--;
      t.burstNext += st.gap * pace;
      this.fireRound(t, st);
      if (st.gap === 0) break;
    }
    if (t.tier === 4) {
      if (t.rockets === 0 && t.salvoLeft === 0 && now >= t.rocketReloadAt) t.rockets = ROCKETS;
      if (t.salvoLeft > 0 && now >= t.salvoNext) {
        t.salvoLeft--;
        t.rockets--;
        t.salvoNext = now + ROCKET_GAP;
        this.fireRocket(t, 4 - t.salvoLeft - 1);
        if (t.salvoLeft === 0) t.rocketReloadAt = now + ROCKET_RELOAD_MS;
      }
    }
  }

  private orderSalvo(t: Turret, x: number, y: number): void {
    if (t.rockets <= 0 || t.salvoLeft > 0) return;
    t.salvoLeft = t.rockets;
    t.salvoNext = this.now;
    t.salvoX = x;
    t.salvoY = y;
  }

  private fireRound(t: Turret, st: TierStats): void {
    // Barrel offsets: doubles and the destroyer's two miniguns alternate sides.
    const twin = t.tier === 2 || t.tier === 4;
    const side = twin ? (t.barrel++ % 2 ? 1 : -1) : 0;
    const off = t.tier === 4 ? 11 : 6;
    const px = -Math.sin(t.aim) * off * side;
    const py = Math.cos(t.aim) * off * side;
    const muzzle = st.r + 8;
    const ang = t.aim + (Math.random() - 0.5) * 2 * st.spread;
    const x = t.x + Math.cos(t.aim) * muzzle + px;
    const y = t.y + Math.sin(t.aim) * muzzle + py;
    const reach = this.wrangling(t.owner) && this.side(t.owner).wrangleHold ? WRANGLE_RANGE : this.range(t) * 1.25;
    this.bullets.push({
      owner: t.owner, sheen: t.sheen, x, y, vx: Math.cos(ang) * st.speed, vy: Math.sin(ang) * st.speed,
      dmg: st.dmg * graftDamageMult(t), until: this.now + (reach / st.speed) * 1000, kind: st.kind,
    });
    t.flashAt = this.now;
    if (st.kind === 'shell') this.sfx(t.owner, 'musket', x, t.tier === 2 ? 1.25 : 1, 0.32);
    else if (t.burstLeft % 3 === 0) this.sfx(t.owner, 'musket', x, 1.7, 0.2);
  }

  private fireRocket(t: Turret, slot: number): void {
    // The 2×2 pod sits behind the guns; each tube is a little off-centre.
    const ox = (slot % 2 ? 1 : -1) * 5;
    const oy = (slot < 2 ? -1 : 1) * 5;
    const sx = t.x + ox;
    const sy = t.y + oy - 6;
    const tx = t.salvoX + (((t.seed * 100 + slot * 37) % 7) - 3) * 9;
    const ty = t.salvoY + (((t.seed * 100 + slot * 53) % 7) - 3) * 9;
    const d = Math.hypot(tx - sx, ty - sy);
    this.rockets.push({ owner: t.owner, sheen: t.sheen, x: sx, y: sy, sx, sy, tx, ty, born: this.now, ms: Math.max(220, d / ROCKET_SPEED * 1000), mult: graftDamageMult(t) });
    this.sfx(t.owner, 'mortar-launch', sx, 1.4, 0.35);
  }

  /** Same-tier live turrets that touch merge — on the owner's sim, relayed to the other. */
  private tickMerges(): void {
    for (let i = 0; i < this.turrets.length; i++) {
      for (let j = i + 1; j < this.turrets.length; j++) {
        const a = this.turrets[i];
        const c = this.turrets[j];
        if (a.state !== 'live' || c.state !== 'live') continue;
        const ra = this.stats(a).r;
        const rc = this.stats(c).r;
        const d = Math.hypot(a.x - c.x, a.y - c.y);
        if (d >= ra + rc) continue;
        if (a.owner === c.owner && a.tier === c.tier && a.tier < 4) {
          if (!this.simulates(a.owner)) continue;
          const id = this.allocId(a.owner);
          this.merge(a, c, id);
          this.relay(a.owner, `stl-mg:${a.id}:${c.id}:${id}`);
          return;
        }
        // Anything else bumps.
        const nx = d > 0.01 ? (c.x - a.x) / d : 1;
        const ny = d > 0.01 ? (c.y - a.y) / d : 0;
        const overlap = ra + rc - d;
        const ma = a.tier;
        const mc = c.tier;
        a.x -= nx * overlap * (mc / (ma + mc));
        a.y -= ny * overlap * (mc / (ma + mc));
        c.x += nx * overlap * (ma / (ma + mc));
        c.y += ny * overlap * (ma / (ma + mc));
        const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
        if (rel < 0) {
          const imp = (1.6 * rel) / (ma + mc);
          a.vx += imp * mc * nx; a.vy += imp * mc * ny;
          c.vx -= imp * ma * nx; c.vy -= imp * ma * ny;
        }
      }
    }
  }

  private merge(a: Turret, c: Turret, id: number): void {
    const tier = (a.tier + 1) as Tier;
    const sheen: Sheen = a.sheen === 'elite' && c.sheen === 'elite' ? 'elite'
      : a.sheen === 'plain' && c.sheen === 'plain' ? 'plain'
      : (a.sheen === 'elite' || c.sheen === 'elite') && (a.sheen !== 'plain' && c.sheen !== 'plain') ? 'elite' : 'hybrid';
    const x = (a.x + c.x) / 2;
    const y = (a.y + c.y) / 2;
    const n = this.makeTurret(a.owner, id, x, y, tier, sheen, 'live', this.now);
    n.vx = (a.vx + c.vx) / 2;
    n.vy = (a.vy + c.vy) / 2;
    n.aim = a.aim;
    n.nextShot = this.now + 400;
    const bo = [a.booster, c.booster].filter((q): q is Booster => !!q).sort((p, q) => q.until - p.until)[0];
    n.booster = bo ? { ...bo } : null;
    n.tunedUntil = Math.max(a.tunedUntil, c.tunedUntil);
    n.flashAt = this.now;
    n.dirty = true;
    // A grafted turret keeps its graft through a merge.
    for (let k = Math.max(graftStacks(a), graftStacks(c)); k > 0 && graftBoost(n); k--) {
      n.maxHp *= GRAFT_HP_MULT;
      n.hp *= GRAFT_HP_MULT;
    }
    this.turrets = this.turrets.filter((q) => q !== a && q !== c);
    this.turrets.push(n);
    this.merges.push({ x, y, r: TIERS[tier].r * 2, born: this.now, sheen });
    this.sfx(a.owner, 'clang', x, 0.7, 0.6);
    this.sfx(a.owner, 'gear-turn', x, 0.8, 0.5);
  }

  /** Enemy shots that cross a turret are stopped by it (both sims); only the owner's sim counts the damage. */
  private tickSoak(): void {
    if (this.api.isInvasion || !this.turrets.length) return;
    const group = this.api.projectiles;
    if (!group) return;
    for (const obj of group.getChildren()) {
      const p = obj as Projectile;
      if (!p.active || p.isHeal) continue;
      const from: Owner = p.isFromPlayer ? 'player' : 'npc';
      for (const t of this.turrets) {
        if (t.owner === from || t.state === 'crate') continue;
        const r = this.stats(t).r + 4;
        if (Math.abs(p.x - t.x) > r || Math.abs(p.y - t.y) > r) continue;
        if (Math.hypot(p.x - t.x, p.y - t.y) > r) continue;
        this.damageTurret(t, p.damage);
        t.hitAt = this.now;
        p.destroy();
        break;
      }
    }
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    if (this.api.isInvasion) return;
    for (const t of [...this.turrets]) {
      if (t.owner === attacker || t.state === 'crate') continue;
      if (Math.hypot(t.x - x, t.y - y) > radius + this.stats(t).r) continue;
      this.damageTurret(t, damage);
    }
  }

  private tickBullets(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    const keep: Bullet[] = [];
    for (const u of this.bullets) {
      u.x += u.vx * dt;
      u.y += u.vy * dt;
      if (now >= u.until || u.x < b.left || u.x > b.right || u.y < b.top || u.y > b.bottom) continue;
      let hit = false;
      for (const e of this.targetsOf(u.owner)) {
        const r = this.bodyR(e) + (u.kind === 'shell' ? 5 : 3);
        if (Math.abs(e.x - u.x) > r || Math.abs(e.y - u.y) > r) continue;
        if (Math.hypot(e.x - u.x, e.y - u.y) > r) continue;
        this.hurt(u.owner, e, u.dmg, u.x, u.y);
        this.booms.push({ x: u.x, y: u.y, r: u.kind === 'shell' ? 12 : 6, born: now, ms: 160, big: false });
        hit = true;
        break;
      }
      if (!hit) keep.push(u);
    }
    this.bullets = keep;
  }

  private tickRockets(): void {
    const now = this.now;
    const keep: Rocket[] = [];
    for (const r of this.rockets) {
      const k = Math.min(1, (now - r.born) / r.ms);
      const lift = Math.sin(k * Math.PI) * Math.min(60, Math.hypot(r.tx - r.sx, r.ty - r.sy) * 0.18);
      r.x = r.sx + (r.tx - r.sx) * k;
      r.y = r.sy + (r.ty - r.sy) * k - lift;
      let boom = k >= 1;
      if (!boom) {
        for (const e of this.targetsOf(r.owner)) {
          if (Math.hypot(e.x - r.x, e.y - (r.y + lift)) < this.bodyR(e)) { boom = true; break; }
        }
      }
      if (!boom) { keep.push(r); continue; }
      const gx = r.x;
      const gy = r.y + lift;
      const blastR = splashOf(this.fighter(r.owner), ROCKET_R);
      this.booms.push({ x: gx, y: gy, r: blastR, born: now, ms: 380, big: true });
      this.sfx(r.owner, 'explosion-medium', gx, 1.2, 0.45);
      for (const e of this.targetsOf(r.owner)) {
        if (Math.hypot(e.x - gx, e.y - gy) > blastR + this.bodyR(e) * 0.5) continue;
        this.hurt(r.owner, e, ROCKET_DMG * (r.mult ?? 1), gx, gy);
      }
      if (!this.api.isInvasion) {
        for (const t of [...this.turrets]) {
          if (t.owner === r.owner || t.state === 'crate') continue;
          if (Math.hypot(t.x - gx, t.y - gy) < blastR + this.stats(t).r) this.damageTurret(t, ROCKET_DMG * (r.mult ?? 1));
        }
      }
    }
    this.rockets = keep;
  }

  private tickPushes(): void {
    const now = this.now;
    for (let i = this.pushes.length - 1; i >= 0; i--) {
      const p = this.pushes[i];
      const k = Math.min(1, (now - p.born) / p.ms);
      const e = Phaser.Math.Easing.Quadratic.Out(k);
      const step = e - p.done;
      p.done = e;
      if (this.alive(p.f)) {
        const q = this.clamp(p.f.x + p.dx * step, p.f.y + p.dy * step, 24);
        p.f.setPosition(q.x, q.y);
      }
      if (k >= 1) this.pushes.splice(i, 1);
    }
  }

  /** Online: the owner sends where its moving or damaged turrets are, a few times a second. */
  private tickSync(): void {
    if (!this.api.isOnline || this.api.isInvasion) return;
    const now = this.now;
    if (now < this.syncAt) return;
    this.syncAt = now + SYNC_MS;
    const dirty = this.turrets.filter((t) => t.owner === 'player' && t.dirty && t.state === 'live');
    if (!dirty.length) return;
    const r = (v: number): number => Math.round(v);
    const body = dirty.slice(0, 10).map((t) => {
      t.dirty = this.speedOf(t) > 0;
      const h = t.booster ? t.booster.ang.toFixed(2) : 'x';
      return `${t.id},${r(t.x)},${r(t.y)},${r(t.vx)},${r(t.vy)},${r(t.hp)},${h}`;
    }).join(';');
    this.api.broadcast(`stl-ps:${body}`);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private view(t: Turret): TurretView {
    const now = this.now;
    return {
      x: t.x, y: t.y, tier: t.tier, sheen: t.sheen, aim: t.aim, t: this.t, seed: t.seed,
      legT: t.legT, moving: this.speedOf(t) > 8,
      flash: Math.max(now < t.tunedUntil ? 0.3 + 0.25 * Math.sin(this.t * 12) : 0, 1 - (now - t.flashAt) / 120),
      hit: Math.max(0, 1 - (now - t.hitAt) / 200),
      hpFrac: Math.max(0, t.hp / t.maxHp),
      booster: t.booster ? { ang: t.booster.ang, fade: Math.min(1, (t.booster.until - now) / 300) } : null,
      rockets: t.tier === 4 ? t.rockets : 0,
      sight: t.sheen !== 'plain' ? this.range(t) : 0,
    };
  }

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const sg = this.skyGfx!;
    const hg = this.hudGfx!;
    gg.clear();
    ag.clear();
    sg.clear();
    hg.clear();
    const now = this.now;
    const t = this.t;

    for (const w of this.wrecks) drawTurretWreck(gg, this.pcol, w.x, w.y, w.tier, w.sheen, Math.min(1, (2600 - (now - w.born)) / 600), w.seed);

    for (const tu of this.turrets) {
      const col = this.col(tu.owner);
      if (tu.state === 'build') {
        drawScaffold(gg, col, tu.x, tu.y, 1 - Math.max(0, tu.readyAt - now) / BUILD_MS, t, tu.seed);
      } else if (tu.state === 'crate') {
        if (now < tu.dropAt) continue;
        const fall = Math.min(1, (now - tu.dropAt) / CRATE_FALL_MS);
        const open = fall < 1 ? 0 : Math.min(1, (now - tu.dropAt - CRATE_FALL_MS) / CRATE_OPEN_MS);
        drawCrate(ag, gg, col, tu.x, tu.y, fall, open, t, tu.seed);
      } else {
        drawTurret(ag, gg, col, this.view(tu));
      }
    }

    for (const u of this.bullets) drawBullet(ag, this.col(u.owner), u.x, u.y, Math.atan2(u.vy, u.vx), u.kind, u.sheen);
    for (const r of this.rockets) {
      const k = Math.min(1, (now - r.born) / r.ms);
      drawRocket(ag, gg, this.col(r.owner), r, k);
    }
    for (const bm of this.booms) drawExplosion(ag, this.pcol, bm.x, bm.y, bm.r, (now - bm.born) / bm.ms, bm.big);
    for (const m of this.merges) drawMergeFlash(ag, this.pcol, m.x, m.y, m.r, (now - m.born) / 420, m.sheen);

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      const col = this.col(owner);
      for (const w of s.swings) {
        if (this.alive(f)) drawWrenchArc(ag, col, f.x, f.y, w.ang, WRENCH_REACH, WRENCH_HALF, (now - w.born) / WRENCH_FX_MS);
      }
      if (s.planeBorn) {
        const b = this.api.bounds;
        drawBehemothShadow(sg, col, b, s.planeY, s.planeDir, (now - s.planeBorn) / PLANE_MS, t);
      }
      // The crosshair: the player sees theirs at the cursor; an opponent's is drawn where it is held.
      if (this.wrangling(owner)) {
        const left = Math.min(1, (s.wrangleUntil - now) / 400);
        if (owner === 'player' && this.simulates('player')) {
          const p = this.api.pointer;
          drawCrosshair(hg, col, p.worldX, p.worldY, t, s.wrangleHold, left);
        } else if (s.wrangleHold) {
          drawCrosshair(hg, col, s.wx, s.wy, t, true, left * 0.8);
        }
      }
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const ang = this.aimOf(owner);
      const wr = this.wrangling(owner);
      av.setFacing(ang);
      av.setMastered(false);
      av.setHold(wr ? 'brace' : null, ang);
      if (av instanceof SteelAvatar) {
        av.joystick = wr ? 1 : 0;
        av.trigger = wr && this.side(owner).wrangleHold ? 1 : 0;
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    const tg = this.nearestTarget(owner, f.x, f.y, Infinity);
    return tg ? Math.atan2(tg.y - f.y, tg.x - f.x) : f.facingAngle;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isSteel('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.sides.player;

    if (this.wrangling('player')) {
      // The joystick has the mouse: hold to aim every turret, right-click for the missiles.
      const hold = pointer.leftButtonDown();
      s.wx = mouseX;
      s.wy = mouseY;
      if (hold !== s.wrangleHold || (hold && this.now >= s.wrangleRelayAt)) {
        s.wrangleRelayAt = this.now + WRANGLE_RELAY_MS;
        this.relay('player', hold ? `stl-wr:${Math.round(mouseX)}:${Math.round(mouseY)}` : 'stl-wr:off');
      }
      s.wrangleHold = hold;
      const rmb = pointer.rightButtonDown();
      if (rmb && !s.rmbWasDown) this.launchMissiles('player', mouseX, mouseY);
      s.rmbWasDown = rmb;
    } else {
      s.rmbWasDown = pointer.rightButtonDown();
      if (pointer.leftButtonDown()) p.castAbility(STEEL_ID.wrench, ctx());
    }
    if (just(eKey)) p.castAbility(STEEL_ID.construct, ctx());
    if (just(rKey) && this.strapTarget('player', mouseX, mouseY)) p.castAbility(STEEL_ID.strapon, ctx());
    if (just(fKey) && !this.wrangling('player')) p.castAbility(STEEL_ID.wrangle, ctx());
    if (just(qKey)) p.castAbility(STEEL_ID.behemoth, ctx());
  }

  /** Every loaded destroyer empties its pod at (x, y). */
  private launchMissiles(owner: Owner, x: number, y: number): boolean {
    let any = false;
    for (const t of this.liveMine(owner)) {
      if (t.tier !== 4 || t.rockets <= 0 || t.salvoLeft > 0) continue;
      this.orderSalvo(t, x, y);
      any = true;
    }
    if (any) {
      this.relay(owner, `stl-rk:${Math.round(x)}:${Math.round(y)}`);
      this.sfx(owner, 'digital-beep', x, 1.5, 0.4);
    }
    return any;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === STEEL_ID.wrangle && time < s.wrangleUntil) return Math.max(0, s.wrangleUntil - time) / this.wrangleMs('player');
    return null;
  }

  /** Online pseudo-casts: anything `stl-`. They always describe the sender's own turrets — our `npc` side. */
  /** Ruin's spikes and Gravity's Harvest: every enemy turret in the circle is wrecked. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    for (const t of [...this.turrets]) {
      if (t.owner === exceptOwner || t.hp <= 0 || Math.hypot(t.x - x, t.y - y) > radius + this.stats(t).r) continue;
      report?.(t.x, t.y);
      this.destroyTurret(t, false);
      n++;
    }
    return n;
  }

  /**
   * Splice's Graft: enemy turrets in the circle (scaffolds and landed crates too) become the
   * caster's, with a fresh id on the caster's side and any burst/salvo called off; the caster's own
   * get more health and hit harder (shells, rounds, rockets and rams).
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    for (const t of this.turrets) {
      if (t.hp <= 0 || Math.hypot(t.x - x, t.y - y) > radius + this.stats(t).r) continue;
      if (t.owner !== caster) {
        if (!dryRun) {
          t.owner = caster;
          t.id = this.allocId(caster);
          t.burstLeft = 0;
          t.salvoLeft = 0;
          t.ramRearm = new Map();
          t.dirty = true;
        }
        report?.(t.x, t.y, true);
        n++;
      } else if (dryRun) {
        if (graftStacks(t) >= GRAFT_MAX_STACKS) continue;
        report?.(t.x, t.y, false);
        n++;
      } else if (graftBoost(t)) {
        t.maxHp *= GRAFT_HP_MULT;
        t.hp *= GRAFT_HP_MULT;
        t.dirty = true;
        report?.(t.x, t.y, false);
        n++;
      }
    }
    return n;
  }

  replayNet(id: string): boolean {
    if (!id.startsWith('stl-')) return false;
    const [head, ...rest] = id.split(':');
    const s = this.sides.npc;
    const find = (n: number): Turret | undefined => this.turrets.find((t) => t.owner === 'npc' && t.id === n);
    switch (head) {
      case 'stl-mg': {
        const [a, c, n] = rest.map(Number);
        const ta = find(a);
        const tc = find(c);
        s.nextId = Math.max(s.nextId, n + 1);
        if (ta && tc) {
          ta.state = tc.state = 'live';
          this.merge(ta, tc, n);
        }
        break;
      }
      case 'stl-dx': {
        const t = find(Number(rest[0]));
        if (t) this.destroyTurret(t, false);
        break;
      }
      case 'stl-ps': {
        for (const rec of (rest[0] ?? '').split(';')) {
          const v = rec.split(',');
          const t = find(Number(v[0]));
          if (!t || v.length < 7) continue;
          t.x = Number(v[1]); t.y = Number(v[2]); t.vx = Number(v[3]); t.vy = Number(v[4]);
          t.hp = Number(v[5]);
          if (v[6] !== 'x' && t.booster) t.booster.ang = Number(v[6]);
        }
        break;
      }
      case 'stl-wr': {
        if (rest[0] === 'off') { s.wrangleHold = false; break; }
        s.wrangleHold = true;
        s.wx = Number(rest[0]);
        s.wy = Number(rest[1]);
        break;
      }
      case 'stl-rk': {
        this.launchMissiles('npc', Number(rest[0]), Number(rest[1]));
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Construct → merge: a new scaffold goes right on top of a live single, so the pair merges
  //     into a double the moment it finishes.
  //   Wrench → merge: `npcMergeShot` finds two same-tier turrets, the spot behind one of them, and
  //     the swing that launches it into the other; the bot walks there and swings.
  //   Strap-on → ram: a booster on the turret nearest the target, thrusting at the target.
  //   Wrangle → reach: when the target is outside the turrets' own range, take the joystick (the
  //     kit holds the crosshair on the target and empties the missile pods into it).
  //   Behemoth → merge: the elites land in pairs; the merge search picks them up like any others.

  /**
   * A wrench launch that merges two of the npc's turrets: where to stand and which way to swing.
   * Prefers the highest tier. Side-effect free.
   */
  npcMergeShot(): { standX: number; standY: number; ang: number; tier: number } | null {
    const live = this.liveMine('npc').filter((t) => t.tier < 4 && this.speedOf(t) < 40);
    let best: { standX: number; standY: number; ang: number; tier: number; d: number } | null = null;
    const n = this.api.npc;
    for (let i = 0; i < live.length; i++) {
      for (let j = 0; j < live.length; j++) {
        const a = live[i];
        const c = live[j];
        if (i === j || a.tier !== c.tier) continue;
        const gap = Math.hypot(c.x - a.x, c.y - a.y);
        // A launch slides ~ speed / friction; keep it to shots that will reach.
        const slide = this.launchSpeed('npc', a.tier) / SLIDE_FRICTION;
        if (gap > slide * 0.9) continue;
        const ang = Math.atan2(c.y - a.y, c.x - a.x);
        const p = this.clamp(a.x - Math.cos(ang) * (TIERS[a.tier].r + 26), a.y - Math.sin(ang) * (TIERS[a.tier].r + 26), 22);
        const d = Math.hypot(p.x - n.x, p.y - n.y);
        if (!best || a.tier > best.tier || (a.tier === best.tier && d < best.d)) best = { standX: p.x, standY: p.y, ang, tier: a.tier, d };
      }
    }
    return best ? { standX: best.standX, standY: best.standY, ang: best.ang, tier: best.tier } : null;
  }

  /** Where a new scaffold should go: on a live single within reach (it merges as it finishes), or null. */
  npcBuildSpot(): { x: number; y: number } | null {
    const n = this.api.npc;
    const singles = this.liveMine('npc').filter((t) => t.tier === 1 && Math.hypot(t.x - n.x, t.y - n.y) < BUILD_REACH);
    const building = this.mine('npc').filter((t) => t.state === 'build');
    for (const s of singles) {
      if (building.some((b) => Math.hypot(b.x - s.x, b.y - s.y) < 30)) continue;
      return { x: s.x, y: s.y };
    }
    return null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const self = b.self;
    const tgt = b.target;
    const live = this.liveMine('npc');
    const near = (t: Turret): boolean => Math.hypot(t.x - tgt.x, t.y - tgt.y) < this.range(t);

    // In the enemy's face: the wrench (knockback buys room for the turrets).
    if (b.dist < WRENCH_REACH + this.bodyR(tgt) - 6 && self.getCooldownRatio(STEEL_ID.wrench) >= 1) {
      return cast(STEEL_ID.wrench, tgt.x, tgt.y);
    }

    if (!b.skipSpecials) {
      // Behemoth: whenever charged.
      if (self.getCooldownRatio(STEEL_ID.behemoth) >= 1 && b.dist < 600) {
        const c = cast(STEEL_ID.behemoth, tgt.x, tgt.y);
        if (c) return c;
      }
      // Wrangle: turrets up, but the target is outside their reach.
      if (!this.wrangling('npc') && live.length >= 2 && (!live.some(near) || this.focus('npc', 'overwatch'))
        && live.some((t) => Math.hypot(t.x - tgt.x, t.y - tgt.y) < WRANGLE_RANGE * 0.7)) {
        const c = cast(STEEL_ID.wrangle);
        if (c) return c;
      }
      // Strap-on: the turret nearest the target, thrust aimed at the target.
      if (live.length && b.dist > 140) {
        const pick = this.strapTarget('npc', tgt.x, tgt.y);
        if (pick && !pick.booster && Math.hypot(pick.x - tgt.x, pick.y - tgt.y) > 90) {
          const c = cast(STEEL_ID.strapon, tgt.x, tgt.y);
          if (c) return c;
        }
      }
    }

    // Construct: on top of a single when one is within reach (instant merge), else toward the target.
    if (self.getCooldownRatio(STEEL_ID.construct) >= 1 && this.mine('npc').length < MAX_TURRETS) {
      const spot = this.npcBuildSpot();
      if (spot) return cast(STEEL_ID.construct, spot.x, spot.y);
      const ang = Math.atan2(tgt.y - self.y, tgt.x - self.x);
      return cast(STEEL_ID.construct, self.x + Math.cos(ang) * 90, self.y + Math.sin(ang) * 90);
    }

    // Wrench a turret into its twin.
    const shot = this.npcMergeShot();
    if (shot && b.dist > 160) {
      const d = Math.hypot(shot.standX - self.x, shot.standY - self.y);
      if (d > 14) { b.moveToward(shot.standX, shot.standY, 8); return null; }
      if (self.getCooldownRatio(STEEL_ID.wrench) >= 1) {
        return cast(STEEL_ID.wrench, self.x + Math.cos(shot.ang) * 60, self.y + Math.sin(shot.ang) * 60);
      }
      b.stop();
      return null;
    }

    // Percussive: give the nearest idle turret that can see them a knock.
    if (this.focus('npc', 'percussive')) {
      const dist = (t: Turret): number => Math.hypot(t.x - self.x, t.y - self.y);
      const idle = live.filter((t) => this.now >= t.tunedUntil && near(t)).sort((p, q) => dist(p) - dist(q))[0];
      if (idle) {
        if (dist(idle) > WRENCH_REACH - 10) { b.moveToward(idle.x, idle.y, 40); return null; }
        return cast(STEEL_ID.wrench, idle.x, idle.y);
      }
    }

    // Fight inside the turrets' cover: hold near them, let the target come.
    if (live.length) {
      let cx = 0;
      let cy = 0;
      for (const t of live) { cx += t.x; cy += t.y; }
      cx /= live.length;
      cy /= live.length;
      if (Math.hypot(cx - self.x, cy - self.y) > 90) b.moveToward(cx, cy, 60);
    } else if (b.dist > 160) {
      b.moveToward(tgt.x, tgt.y, 140);
    }
    return null;
  }
}

