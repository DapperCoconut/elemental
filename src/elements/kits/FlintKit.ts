import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  FlintAvatar, FlintColorFn,
  drawBurn, drawEruption, drawHeatCounter, drawMoltenLines, drawShard, drawSlashRing, drawSplinter, drawStrike,
} from './FlintVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const FLINT_ELEMENT_ID = 'flint';
export const FLINT_ID = {
  starter: 'flint-starter',
  hands: 'flint-hands',
  fractile: 'flint-fractile',
  refine: 'flint-refine',
  shock: 'flint-shock',
};

// ── Arson (the burn) ──────────────────────────────────────────────────────────
/** Burn damage per second by Refining Fire level 0…3. */
const BURN_DPS = [3, 5, 7, 10];
const BURN_MS = 5000;
/** A burn never has more than this long left, however often it is stoked. */
const BURN_CAP_MS = 15000;
const BURN_TICK_MS = 500;

// ── Flame Starter (Click) ─────────────────────────────────────────────────────
const STARTER_DMG = 8;
const STARTER_SPEED = 640;
const STARTER_RANGE = 560;
/** Hitting a body that is already burning stokes it this much longer. */
const STARTER_EXT_MS = 1000;

// ── Flaming Hands (E) ─────────────────────────────────────────────────────────
const HANDS_MS = 6000;
const BARRAGE_EVERY_MS = 85;
const BARRAGE_DMG = 2;
const BARRAGE_SPEED = 760;
const BARRAGE_RANGE = 470;
/** A barrage shard on a fresh body lights a shorter burn; on a burning one it stokes a little. */
const BARRAGE_BURN_MS = 3000;
const BARRAGE_EXT_MS = 300;
/** The barrage's spread, walked in a fixed order so both machines throw the same fan. */
const BARRAGE_FAN = [0, 0.09, -0.07, 0.13, -0.11, 0.04, -0.02, 0.1, -0.13, 0.06];

// ── Flint Fractile (R) ────────────────────────────────────────────────────────
const BIG_DMG = 8;
const BIG_SPEED = 430;
/** The big shard bursts at each of these distances; the last burst is its end. */
const BIG_BURSTS = [110, 220, 330];
const MID_DMG = 4;
const MID_SPEED = 520;
const MID_SPLIT_AT = 90;
const MID_FAN = 0.5;
const SMALL_DMG = 2;
const SMALL_SPEED = 560;
const SMALL_RANGE = 140;
const SMALL_FAN = 0.45;
const FRACTILE_EXT_MS = 500;

// ── Refining Fire (F) ─────────────────────────────────────────────────────────
const REFINE_MAX = 3;
const BACKFIRE_CHANCE = 0.15;
const SELF_BURN_DPS = 5;
const SELF_BURN_MS = 3000;
/** An enemy that hurts a burning Flint user has their own burn stoked this much. */
const RETALIATE_MS = 2000;
const RETALIATE_EVERY_MS = 250;

// ── Thermal Shock (Q) ─────────────────────────────────────────────────────────
const SHOCK_R = 125;
const SHOCK_DMG = 10;
const SHOCK_STUN_MS = 1500;
const ERUPT_BASE = 12;
const SLASH_MS = 420;
const ERUPT_FX_MS = 650;

// Focuses
/** Blur: longer hands, and their shards come back off the walls. */
const BLUR_HANDS_MS = 9000;
const BLUR_STARTER_DMG = 5;
/** Backdraft: be on fire. It suits you. */
const BACKDRAFT_DMG = 1.6;
const BACKDRAFT_RETALIATE_MS = 4000;
/** Flashpoint: a wide blade whose eruption leaves half the burn alight. */
const FLASHPOINT_R = 170;
const FLASHPOINT_KEEP = 0.5;
const FLASHPOINT_HANDS_MS = 4000;

const FX_MS = 360;

type ShardKind = 'starter' | 'barrage' | 'big' | 'mid' | 'small';

interface Shard {
  kind: ShardKind;
  x: number;
  y: number;
  ang: number;
  speed: number;
  traveled: number;
  range: number;
  refine: number;
  seed: number;
  /** Big: bursts already thrown. */
  bursts: number;
  /** Bodies this shard (and its parent) already went through. */
  skip: Set<Fighter>;
}

interface Heat {
  f: Fighter;
  by: Owner;
  /** The Flint user's own backfire. */
  self: boolean;
  dps: number;
  until: number;
  total: number;
  nextTick: number;
  acc: number;
  seed: number;
}

interface Shock { f: Fighter; by: Owner; start: number; seed: number }
interface Fx { kind: 'strike' | 'splinter' | 'slash' | 'erupt'; x: number; y: number; ang: number; born: number; seed: number; power: number }

interface Side {
  shards: Shard[];
  handsUntil: number;
  nextBarrage: number;
  fanIx: number;
  refine: number;
  fx: Fx[];
  hooked: Fighter | null;
  onHurt: ((amount: number) => void) | null;
  lastRetaliate: number;
}

const makeSide = (): Side => ({
  shards: [], handsUntil: 0, nextBarrage: 0, fanIx: 0, refine: 0, fx: [], hooked: null, onHurt: null, lastRetaliate: 0,
});

/**
 * Flint — a fire-starter in a flint mask. See `src/elements/flint.ts` for the keys.
 *
 * - **Arson** (passive) — every Flint burn is a kit-owned damage-over-time with a heat counter over
 *   the victim's head: a pepper that drains with the time left, a spice meter showing how hot it is.
 * - **Flame Starter** — a flaming shard: lights a 3/s burn for 5s, or stokes a lit one +1s.
 * - **Flaming Hands** — for 6s the click becomes a blur of weak shards that light or stoke burns.
 *   Each barrage shard is a real cast (the cooldown is reset on the kit's own beat) so it replays online.
 * - **Flint Fractile** — a big shard that bursts three times into three shards, each of which splits
 *   into three once more. Every shard stokes.
 * - **Refining Fire** — flint on steel: the next thrown shard burns hotter, up to three times. 15%
 *   of strikes set the user alight (5/s for 3s); an enemy that hurts them while they burn is stoked +2s.
 * - **Thermal Shock** — a flaming blade all the way round: hit enemies are stunned 1.5s while molten
 *   lines break out over them, then erupt, taking every second left on their burn at once.
 *
 * Online the owner's sim decides every hit and every tick. The victim's machine is told what to draw:
 * `flt-ht:dps:ms` (their burn), `flt-hx` (burn gone), `flt-sb` (the Flint user backfired) and `flt-ts`
 * (shocked). Invasion: everything hits husks through `api.enemies`.
 */
export class FlintKit implements KitModule {
  readonly id = FLINT_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: FlintColorFn;
  private readonly ncol: FlintColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private heats: Heat[] = [];
  private shocks: Shock[] = [];
  /** Set while a burn ticks its own Flint user, so the retaliation hook ignores it. */
  private selfTicking = false;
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
  private col(owner: Owner): FlintColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'blur' | 'backdraft' | 'flashpoint'): boolean { return this.api.hasFocus(owner, `flint-${name}`); }
  private handsMs(owner: Owner): number {
    return this.focus(owner, 'blur') ? BLUR_HANDS_MS : this.focus(owner, 'flashpoint') ? FLASHPOINT_HANDS_MS : HANDS_MS;
  }
  private shockR(owner: Owner): number { return this.focus(owner, 'flashpoint') ? FLASHPOINT_R : SHOCK_R; }

  private isFlint(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === FLINT_ELEMENT_ID : this.api.npcElementId === FLINT_ELEMENT_ID;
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

  private hit(owner: Owner, t: Fighter, dmg: number, dot = false): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, dot });
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number, ang = 0, power = 1): void {
    this.side(owner).fx.push({ kind, x, y, ang, born: this.now, seed: Math.random() * 10, power });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof FlintAvatar) av.flare = 1;
  }

  // ── Arson ──────────────────────────────────────────────────────────────────

  private heatOn(f: Fighter, by: Owner, self = false): Heat | undefined {
    return this.heats.find((h) => h.f === f && h.by === by && h.self === self && this.now < h.until);
  }

  /** Whether `f` carries a live burn from `by`'s Flint. */
  isBurning(f: Fighter, by?: Owner): boolean {
    return this.heats.some((h) => h.f === f && !h.self && (by === undefined || h.by === by) && this.now < h.until);
  }

  /** The damage still to come from `by`'s burn on `f` — what Thermal Shock would detonate. */
  burnLeft(f: Fighter, by: Owner): number {
    const h = this.heatOn(f, by);
    return h ? h.dps * Math.max(0, h.until - this.now) / 1000 : 0;
  }

  /**
   * Light or stoke a burn. A fresh burn (or a hotter one) burns at `dps` for at least `ms`; a body
   * already burning at least that hot is stoked `ext` longer instead. Never past BURN_CAP_MS.
   */
  private ignite(by: Owner, t: Fighter, dps: number, ms: number, ext: number): void {
    const now = this.now;
    ms *= t.statusDurMult;
    ext *= t.statusDurMult;
    let h = this.heatOn(t, by);
    if (!h) {
      this.heats = this.heats.filter((x) => !(x.f === t && x.by === by && !x.self));
      h = { f: t, by, self: false, dps, until: now + ms, total: ms, nextTick: now + BURN_TICK_MS, acc: 0, seed: Math.random() * 10 };
      this.heats.push(h);
      this.sfx(by, 'status-burn', t.x, 1.1, 0.4);
    } else if (dps > h.dps) {
      h.dps = dps;
      h.until = Math.max(h.until, now + ms);
    } else {
      h.until += ext;
    }
    h.until = Math.min(h.until, now + BURN_CAP_MS * t.statusDurMult);
    h.total = Math.max(h.total, h.until - now);
    if (t === this.api.npc) this.relay(by, `flt-ht:${h.dps}:${Math.round(h.until - now)}`);
  }

  private clearHeat(by: Owner, t: Fighter): void {
    this.heats = this.heats.filter((h) => !(h.f === t && h.by === by && !h.self));
    if (t === this.api.npc) this.relay(by, 'flt-hx');
  }

  private setSelfBurn(owner: Owner): void {
    const f = this.fighter(owner);
    const now = this.now;
    this.heats = this.heats.filter((h) => !(h.f === f && h.self));
    this.heats.push({
      f, by: owner, self: true, dps: SELF_BURN_DPS, until: now + SELF_BURN_MS, total: SELF_BURN_MS,
      nextTick: now + BURN_TICK_MS, acc: 0, seed: Math.random() * 10,
    });
    this.sfx(owner, 'status-burn', f.x, 0.8, 0.6);
    this.relay(owner, 'flt-sb');
  }

  private tickHeats(): void {
    const now = this.now;
    for (const h of [...this.heats]) {
      if (!this.alive(h.f) || now >= h.until + BURN_TICK_MS) { this.heats.splice(this.heats.indexOf(h), 1); continue; }
      if (now < h.nextTick || now > h.until + BURN_TICK_MS) continue;
      h.nextTick += BURN_TICK_MS;
      h.acc += h.dps * (BURN_TICK_MS / 1000);
      const dmg = Math.floor(h.acc);
      if (dmg <= 0) continue;
      h.acc -= dmg;
      if (!this.simulates(h.by)) continue;
      if (h.self) {
        this.selfTicking = true;
        try { h.f.takeDamage(dmg, { selfInflicted: true }); } finally { this.selfTicking = false; }
      } else {
        this.hit(h.by, h.f, dmg, true);
      }
    }
    this.heats = this.heats.filter((h) => now < h.until);
  }

  /** The Flint user was hurt: if they are burning, their attacker's burn is stoked. */
  private onOwnerHurt(owner: Owner, amount: number): void {
    if (this.selfTicking || amount <= 0 || !this.simulates(owner)) return;
    const f = this.fighter(owner);
    if (!this.heatOn(f, owner, true)) return;
    const s = this.side(owner);
    if (this.now - s.lastRetaliate < RETALIATE_EVERY_MS) return;
    // In a duel the enemy is the one who hurt us; in Invasion, the nearest husk.
    let foe: Fighter | null = null;
    let best = 420;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (owner === 'npc' || d < best) { foe = t; best = d; }
    }
    if (!foe) return;
    s.lastRetaliate = this.now;
    const ms = this.focus(owner, 'backdraft') ? BACKDRAFT_RETALIATE_MS : RETALIATE_MS;
    this.ignite(owner, foe, BURN_DPS[0], ms, ms);
  }

  private hookOwner(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.hooked === f) return;
    this.unhook(owner);
    if (!f) return;
    s.hooked = f;
    s.onHurt = (amount: number) => this.onOwnerHurt(owner, amount);
    f.on('damaged', s.onHurt);
  }

  private unhook(owner: Owner): void {
    const s = this.side(owner);
    if (s.hooked && s.onHurt) s.hooked.off('damaged', s.onHurt);
    s.hooked = null;
    s.onHurt = null;
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  private takeRefine(owner: Owner): number {
    const s = this.side(owner);
    const r = s.refine;
    s.refine = 0;
    return r;
  }

  private launch(owner: Owner, kind: ShardKind, x: number, y: number, ang: number, refine: number, skip?: Set<Fighter>): void {
    const speed = kind === 'starter' ? STARTER_SPEED : kind === 'barrage' ? BARRAGE_SPEED
      : kind === 'big' ? BIG_SPEED : kind === 'mid' ? MID_SPEED : SMALL_SPEED;
    const range = kind === 'starter' ? STARTER_RANGE : kind === 'barrage' ? BARRAGE_RANGE
      : kind === 'big' ? BIG_BURSTS[BIG_BURSTS.length - 1] : kind === 'mid' ? MID_SPLIT_AT : SMALL_RANGE;
    this.side(owner).shards.push({
      kind, x, y, ang, speed, traveled: 0, range, refine, seed: Math.random() * 10, bursts: 0, skip: new Set(skip ?? []),
    });
  }

  /** Click: a flaming shard — or, under Flaming Hands, one shard of the barrage. */
  doStarter(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const av = this.avatar(owner);
    if (this.now < s.handsUntil) {
      const spread = BARRAGE_FAN[s.fanIx++ % BARRAGE_FAN.length];
      const hand = av ? av.handPos((s.fanIx % 2) as 0 | 1) : { x: f.x, y: f.y };
      this.launch(owner, 'barrage', hand.x, hand.y, ang + spread, this.takeRefine(owner));
      if (s.fanIx % 3 === 0) this.sfx(owner, 'whoosh', f.x, 1.9 + Math.random() * 0.2, 0.18);
      return;
    }
    this.launch(owner, 'starter', f.x + Math.cos(ang) * 18, f.y + Math.sin(ang) * 18, ang, this.takeRefine(owner));
    av?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'whoosh', f.x, 1.5, 0.4);
    this.sfx(owner, 'status-burn', f.x, 1.6, 0.2);
  }

  /** E: the hands become a blur of fire for six seconds. */
  doHands(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.handsUntil = this.now + this.handsMs(owner);
    s.nextBarrage = 0;
    this.avatar(owner)?.play('flex');
    this.flare(owner);
    this.sfx(owner, 'flame-burst', f.x, 1.1, 0.6);
  }

  /** R: the fractal shard. */
  doFractile(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.launch(owner, 'big', f.x + Math.cos(ang) * 20, f.y + Math.sin(ang) * 20, ang, this.takeRefine(owner));
    this.avatar(owner)?.play('slam', ang);
    this.flare(owner);
    this.sfx(owner, 'whoosh', f.x, 0.8, 0.55);
  }

  /** F: flint on steel. The next shard burns hotter; sometimes the striker catches. */
  doRefine(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.refine = Math.min(REFINE_MAX, s.refine + 1);
    const ang = f.facingAngle - Math.PI / 2;
    this.addFx(owner, 'strike', f.x + Math.cos(f.facingAngle) * 22, f.y + Math.sin(f.facingAngle) * 22 - 6, ang);
    this.avatar(owner)?.play('clap');
    this.flare(owner);
    this.sfx(owner, 'clang', f.x, 1.6, 0.4);
    this.sfx(owner, 'zap', f.x, 1.8, 0.2);
    // The backfire is rolled on the machine that owns the Flint user (`flt-sb` tells the other).
    if (this.simulates(owner) && (this.focus(owner, 'backdraft') || Math.random() < BACKFIRE_CHANCE)) this.setSelfBurn(owner);
  }

  /** Q: a flaming blade swept all the way round. Every enemy it cuts is stunned, then erupts. */
  doShock(owner: Owner): void {
    const f = this.fighter(owner);
    const ang = f.facingAngle;
    this.addFx(owner, 'slash', f.x, f.y, ang);
    const av = this.avatar(owner);
    if (av instanceof FlintAvatar) av.swing(ang);
    av?.play('sweep', ang);
    this.sfx(owner, 'flame-burst', f.x, 0.8, 0.8);
    this.sfx(owner, 'slash', f.x, 0.8, 0.6);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - f.x, t.y - f.y) > this.shockR(owner) + this.bodyR(t)) continue;
      this.hit(owner, t, SHOCK_DMG);
      this.shock(owner, t);
    }
  }

  private shock(owner: Owner, t: Fighter): void {
    this.shocks = this.shocks.filter((x) => x.f !== t);
    this.shocks.push({ f: t, by: owner, start: this.now, seed: Math.random() * 10 });
    this.stun(t, SHOCK_STUN_MS);
    if (t === this.api.npc) this.relay(owner, 'flt-ts');
  }

  /** A hard stun (mirrored online as `stunned`); the body is held still in `holdStunned`. */
  private stun(f: Fighter, ms: number): void {
    if (f.netGhost || f.unstoppable) return;
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const o of BOTH) this.unhook(o);
    this.sides = { player: makeSide(), npc: makeSide() };
    this.heats = [];
    this.shocks = [];
    this.selfTicking = false;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.hudGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(9.5);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new FlintAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isFlint('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isFlint('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isFlint('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isFlint('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isFlint('player') || this.isFlint('npc')) return false;
    if (this.heats.length || this.shocks.length || this.playerAvatar || this.npcAvatar) return false;
    return !BOTH.some((o) => this.side(o).shards.length || this.side(o).fx.length);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    for (const owner of BOTH) {
      if (this.isFlint(owner)) this.hookOwner(owner); else this.unhook(owner);
      if (!(this.isFlint(owner) && this.alive(this.fighter(owner)))) {
        const s = this.side(owner);
        s.handsUntil = 0;
        s.refine = 0;
      }
      this.tickShards(owner, dt);
      const s = this.side(owner);
      s.fx = s.fx.filter((e) => this.now - e.born < this.fxMs(e.kind));
    }
    this.tickHeats();
    this.tickShocks();
    this.holdStunned();
    this.draw();
    this.updateAvatars(delta);
  }

  private fxMs(kind: Fx['kind']): number {
    return kind === 'slash' ? SLASH_MS : kind === 'erupt' ? ERUPT_FX_MS : kind === 'strike' ? 520 : FX_MS;
  }

  private shardDmg(owner: Owner, kind: ShardKind): number {
    const mult = this.focus(owner, 'backdraft') && this.heatOn(this.fighter(owner), owner, true) ? BACKDRAFT_DMG : 1;
    return mult * this.shardBase(owner, kind);
  }

  private shardBase(owner: Owner, kind: ShardKind): number {
    return kind === 'starter' ? (this.focus(owner, 'blur') ? BLUR_STARTER_DMG : STARTER_DMG) : kind === 'barrage' ? BARRAGE_DMG
      : kind === 'big' ? BIG_DMG : kind === 'mid' ? MID_DMG : SMALL_DMG;
  }

  /** A shard lands on a body: its damage, and it lights or stokes the burn. */
  private shardHits(owner: Owner, sh: Shard, t: Fighter): void {
    if (!this.simulates(owner)) return;
    this.hit(owner, t, this.shardDmg(owner, sh.kind));
    const dps = BURN_DPS[sh.refine];
    if (sh.kind === 'starter') this.ignite(owner, t, dps, BURN_MS, STARTER_EXT_MS);
    else if (sh.kind === 'barrage') this.ignite(owner, t, dps, BARRAGE_BURN_MS, BARRAGE_EXT_MS);
    else this.ignite(owner, t, dps, BURN_MS, FRACTILE_EXT_MS);
    this.sfx(owner, 'stab', t.x, 1.5, sh.kind === 'barrage' || sh.kind === 'small' ? 0.15 : 0.35);
  }

  /** The big shard bursts into three; a mid shard splits into three smalls. */
  private burst(owner: Owner, sh: Shard, at: { x: number; y: number }): void {
    const child: ShardKind = sh.kind === 'big' ? 'mid' : 'small';
    const fan = sh.kind === 'big' ? MID_FAN : SMALL_FAN;
    for (const off of [-fan, 0, fan]) this.launch(owner, child, at.x, at.y, sh.ang + off, sh.refine, sh.skip);
    this.addFx(owner, 'splinter', at.x, at.y, sh.ang, sh.kind === 'big' ? 1 : 0.6);
    this.sfx(owner, 'crystal-shatter', at.x, sh.kind === 'big' ? 1.4 : 1.9, sh.kind === 'big' ? 0.35 : 0.15);
  }

  private tickShards(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const b = this.api.bounds;
    const targets = this.targetsOf(owner);
    for (const sh of [...s.shards]) {
      const step = sh.speed * dt;
      sh.x += Math.cos(sh.ang) * step;
      sh.y += Math.sin(sh.ang) * step;
      sh.traveled += step;
      const out = sh.x < b.left || sh.x > b.right || sh.y < b.top || sh.y > b.bottom;
      let dead = out;
      if (out && sh.kind === 'barrage' && !sh.bursts && this.focus(owner, 'blur')) {
        // Blur: off the wall once, with its full reach again.
        sh.bursts = 1;
        sh.traveled = 0;
        const across = sh.x < b.left || sh.x > b.right;
        sh.ang = across ? Math.PI - sh.ang : -sh.ang;
        sh.x = Phaser.Math.Clamp(sh.x, b.left, b.right);
        sh.y = Phaser.Math.Clamp(sh.y, b.top, b.bottom);
        dead = false;
      }
      // Bodies.
      if (!dead) {
        for (const t of targets) {
          if (sh.skip.has(t)) continue;
          const pad = sh.kind === 'big' ? 9 : sh.kind === 'small' || sh.kind === 'barrage' ? 3 : 5;
          if (Math.hypot(t.x - sh.x, t.y - sh.y) > this.bodyR(t) + pad) continue;
          sh.skip.add(t);
          this.shardHits(owner, sh, t);
          if (sh.kind === 'big') {
            // Every burst still owed goes off right here.
            while (sh.bursts < BIG_BURSTS.length) { sh.bursts++; this.burst(owner, sh, sh); }
          } else if (sh.kind === 'mid') {
            this.burst(owner, sh, sh);
          }
          dead = true;
          break;
        }
      }
      if (!dead && sh.kind === 'big') {
        while (sh.bursts < BIG_BURSTS.length && sh.traveled >= BIG_BURSTS[sh.bursts]) { sh.bursts++; this.burst(owner, sh, sh); }
        if (sh.bursts >= BIG_BURSTS.length) dead = true;
      } else if (!dead && sh.traveled >= sh.range) {
        if (sh.kind === 'mid') this.burst(owner, sh, sh);
        dead = true;
      }
      if (dead) {
        const i = s.shards.indexOf(sh);
        if (i >= 0) s.shards.splice(i, 1);
      }
    }
  }

  private tickShocks(): void {
    const now = this.now;
    for (const sh of [...this.shocks]) {
      if (now - sh.start < SHOCK_STUN_MS) continue;
      this.shocks.splice(this.shocks.indexOf(sh), 1);
      if (!this.alive(sh.f)) continue;
      // The eruption: every second left on the burn at once.
      const left = this.burnLeft(sh.f, sh.by);
      this.addFx(sh.by, 'erupt', sh.f.x, sh.f.y, 0, Math.min(1, 0.35 + left / 60));
      this.sfx(sh.by, 'explosion-medium', sh.f.x, 1.1, 0.65);
      this.sfx(sh.by, 'status-burn', sh.f.x, 0.7, 0.6);
      this.api.scene.cameras.main.shake(140, 0.004 + Math.min(0.006, left / 8000));
      const keep = this.focus(sh.by, 'flashpoint') ? this.heatOn(sh.f, sh.by) : undefined;
      if (this.simulates(sh.by)) this.hit(sh.by, sh.f, ERUPT_BASE + left);
      if (keep) {
        keep.until = now + (keep.until - now) * FLASHPOINT_KEEP;
        if (sh.f === this.api.npc) this.relay(sh.by, `flt-ht:${keep.dps}:${Math.round(keep.until - now)}`);
      } else if (this.simulates(sh.by)) {
        this.clearHeat(sh.by, sh.f);
      } else {
        // The owner detonated it; we only drew it.
        this.heats = this.heats.filter((h) => !(h.f === sh.f && h.by === sh.by && !h.self));
      }
    }
  }

  /** Stunned bodies this machine owns stand still (after movement). */
  private holdStunned(): void {
    const wall = Date.now();
    const bodies = new Set<Fighter>([this.api.player, this.api.npc, ...this.api.enemies]);
    for (const f of bodies) {
      if (!f?.active || f.netGhost || f.unstoppable || wall >= f.stunnedUntil) continue;
      if (!this.shocks.some((s) => s.f === f)) continue;
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const hg = this.hudGfx!;
    gg.clear();
    ag.clear();
    hg.clear();
    const now = this.now;
    const t = this.t;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      for (const sh of s.shards) {
        const size = sh.kind === 'big' ? 1.8 : sh.kind === 'starter' ? 1 : sh.kind === 'mid' ? 0.8 : sh.kind === 'barrage' ? 0.6 : 0.55;
        drawShard(ag, col, sh.x, sh.y, sh.ang, size, sh.refine, t, sh.seed);
      }
      for (const e of s.fx) {
        const k = (now - e.born) / this.fxMs(e.kind);
        if (e.kind === 'strike') drawStrike(ag, col, e.x, e.y, e.ang, k, e.seed);
        else if (e.kind === 'splinter') drawSplinter(ag, col, e.x, e.y, k, e.seed, 16 * e.power);
        else if (e.kind === 'slash') drawSlashRing(gg, col, e.x, e.y, this.shockR(owner), k, e.ang);
        else drawEruption(ag, col, e.x, e.y, 70, k, e.seed, e.power);
      }
    }

    // Molten lines on the stunned.
    for (const sh of this.shocks) {
      if (!this.alive(sh.f) || !sh.f.visible) continue;
      drawMoltenLines(ag, this.col(sh.by), sh.f.x, sh.f.y, this.bodyR(sh.f), (now - sh.start) / SHOCK_STUN_MS, sh.seed, t);
    }

    // Burns, and the heat counter over each burning head (the hottest burn on it).
    const shown = new Map<Fighter, Heat>();
    for (const h of this.heats) {
      if (now >= h.until || !this.alive(h.f) || !h.f.visible || h.f.alpha <= 0.1) continue;
      const fade = Math.min(1, (h.until - now) / 300);
      drawBurn(ag, this.col(h.by), h.f.x, h.f.y, this.bodyR(h.f), h.dps / BURN_DPS[REFINE_MAX], t, h.seed, fade);
      const cur = shown.get(h.f);
      if (!cur || h.dps * (h.until - now) > cur.dps * (cur.until - now)) shown.set(h.f, h);
    }
    for (const [f, h] of shown) {
      const left = (h.until - now) / Math.max(1, h.total);
      const fade = Math.min(1, (h.until - now) / 300);
      const shaking = this.shocks.some((s) => s.f === f);
      drawHeatCounter(hg, this.col(h.by), f.x, f.y - this.bodyR(f) - 34, left, h.dps / BURN_DPS[REFINE_MAX], t, fade, shaking);
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      const blazing = this.now < s.handsUntil;
      av.setHold(blazing ? 'spray' : null, ang);
      if (av instanceof FlintAvatar) {
        av.refine = s.refine;
        av.blazing = blazing;
        av.burning = !!this.heatOn(f, owner, true);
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
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d < bd) { bd = d; best = t; }
    }
    return best ? Math.atan2(best.y - f.y, best.x - f.x) : f.facingAngle;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isFlint('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const s = this.sides.player;

    if (pointer.leftButtonDown()) {
      if (this.now < s.handsUntil) {
        // The barrage: every shard is a real cast on the kit's own beat (so it replays online).
        if (time >= s.nextBarrage) {
          s.nextBarrage = time + BARRAGE_EVERY_MS;
          p.resetCooldown(FLINT_ID.starter);
          p.castAbility(FLINT_ID.starter, ctx());
        }
      } else {
        p.castAbility(FLINT_ID.starter, ctx());
      }
    }
    if (just(eKey)) p.castAbility(FLINT_ID.hands, ctx());
    if (just(rKey)) p.castAbility(FLINT_ID.fractile, ctx());
    if (just(fKey) && s.refine < REFINE_MAX) p.castAbility(FLINT_ID.refine, ctx());
    if (just(qKey)) p.castAbility(FLINT_ID.shock, ctx());
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    return !!me && Date.now() < me.stunnedUntil && this.shocks.some((s) => s.f === me);
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === FLINT_ID.hands && time < s.handsUntil) return (s.handsUntil - time) / this.handsMs('player');
    return null;
  }

  /** Online pseudo-casts: anything `flt-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('flt-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const me = this.api.player;
    const now = this.now;
    switch (parts[0]) {
      case 'flt-ht': {
        // The npc's Flint burns us: drawn here, ticked on their machine.
        if (!this.alive(me)) break;
        const dps = Math.max(1, n(1));
        const ms = Math.max(0, n(2));
        let h = this.heatOn(me, 'npc');
        if (!h) {
          h = { f: me, by: 'npc', self: false, dps, until: now + ms, total: ms, nextTick: now + BURN_TICK_MS, acc: 0, seed: Math.random() * 10 };
          this.heats.push(h);
        }
        h.dps = dps;
        h.until = now + ms;
        h.total = Math.max(h.total, ms);
        break;
      }
      case 'flt-hx':
        this.heats = this.heats.filter((h) => !(h.f === me && h.by === 'npc' && !h.self));
        break;
      case 'flt-sb': {
        const f = this.api.npc;
        this.heats = this.heats.filter((h) => !(h.f === f && h.self));
        this.heats.push({ f, by: 'npc', self: true, dps: SELF_BURN_DPS, until: now + SELF_BURN_MS, total: SELF_BURN_MS, nextTick: now + BURN_TICK_MS, acc: 0, seed: Math.random() * 10 });
        break;
      }
      case 'flt-ts':
        // Their blade caught us: our own machine holds us still and draws the molten lines.
        if (!this.alive(me)) break;
        this.shocks = this.shocks.filter((x) => x.f !== me);
        this.shocks.push({ f: me, by: 'npc', start: now, seed: Math.random() * 10 });
        this.stun(me, SHOCK_STUN_MS);
        break;
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Burn → Thermal Shock: only slash when the target near us carries a burn worth detonating.
  //   Refining Fire → the next shard: refine up before the Fractile (every one of its 37 shards
  //     carries the hotter burn), never waste a stack on a lone barrage shard.
  //   Flaming Hands → stoking: open the barrage on a target that is already burning, in range.
  //   Backfire → retaliation: while we are alight, press in — their hits on us stoke their burn.

  /** Thermal Shock would pay: the target is in the blade's reach with this much burn on it. */
  npcShockWorth(t: Fighter): boolean {
    const n = this.api.npc;
    if (Math.hypot(t.x - n.x, t.y - n.y) > this.shockR('npc') + this.bodyR(t) - 8) return false;
    return this.burnLeft(t, 'npc') >= 22;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    const self = b.self;
    const hands = this.now < s.handsUntil;
    const burning = this.isBurning(t, 'npc');
    const alight = !!this.heatOn(self, 'npc', true);

    if (!b.skipSpecials) {
      if (this.npcShockWorth(t)) { const c = cast(FLINT_ID.shock); if (c) return c; }
      const fractileReady = self.getCooldownRatio(FLINT_ID.fractile) >= 1;
      // Refine up to two stacks while the Fractile comes ready, then throw it.
      if (s.refine >= 2 && fractileReady && b.dist < 460) { const c = cast(FLINT_ID.fractile); if (c) return c; }
      if (s.refine < 2 && !hands && (fractileReady || self.getCooldownRatio(FLINT_ID.fractile) > 0.7) && b.dist > 140) {
        const c = cast(FLINT_ID.refine);
        if (c) return c;
      }
      // Backdraft: stay alight for as long as we can afford to.
      if (this.focus('npc', 'backdraft') && !alight && b.hpRatio > 0.4) { const c = cast(FLINT_ID.refine); if (c) return c; }
      if (burning && !hands && b.dist < BARRAGE_RANGE - 60) { const c = cast(FLINT_ID.hands); if (c) return c; }
    }
    // Close in for the slash while their burn builds (or while we are alight, to draw retaliation).
    const want = burning || alight ? this.shockR('npc') * 0.9 : STARTER_RANGE * 0.55;
    if (b.dist > want + 30) b.moveToward(t.x, t.y, want);
    if (hands) {
      if (this.now >= s.nextBarrage) {
        s.nextBarrage = this.now + BARRAGE_EVERY_MS * 1.3;
        self.resetCooldown(FLINT_ID.starter);
        return cast(FLINT_ID.starter);
      }
      return null;
    }
    if (b.dist < STARTER_RANGE) return cast(FLINT_ID.starter);
    return null;
  }
}
