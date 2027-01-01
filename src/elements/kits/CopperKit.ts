import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { GRAFT_HP_MULT, GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import {
  CopperAvatar, CopperColorFn, HEAD_CAP, PYLON_CAP, PylonView,
  drawArc, drawChainLink, drawPlaceGhost, drawPulse, drawPylon, drawPylonWreck, drawShock, drawSkyBolt, drawStunSparks,
} from './CopperVisuals';
import {
  drawCardCurrent, drawCrossKnot, drawField, drawMiniStorm, drawNextToGo, drawSparkBeam, drawSparkStrike,
} from './CopperUpgradeVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const COPPER_ELEMENT_ID = 'copper';
export const COPPER_ID = {
  pylon: 'copper-pylon',
  chain: 'copper-chain',
  emp: 'copper-emp',
  short: 'copper-short',
  overload: 'copper-overload',
};
export const COPPER_SPARK_ID = 'copper-spark';

// ── Pylons (Click) ────────────────────────────────────────────────────────────
const PYLON_HP = 40;
/** Collision radius of a pylon (shots, other pylons, bodies). */
const PYLON_R = 19;
/** Each side keeps this many up; one more brings its oldest down. */
const MAX_PYLONS = 6;
const DROP_MS = 260;
/** Landing on somebody. */
const LAND_DMG = 8;
/** The death blast. */
const DEATH_R = 75;
const DEATH_DMG = 10;
/** Sliding friction on a loose pylon (per second, exponential). */
const FRICTION = 2.4;
const WALL_RESTITUTION = 0.5;

// ── Chain (E) ─────────────────────────────────────────────────────────────────
const CHAIN_MS = 3000;
const CHAIN_TICK_MS = 200;
const CHAIN_DMG = 4;
/** How close to a link (beyond the body's radius) still counts as caught in it. */
const CHAIN_WIDTH = 12;
const CHAIN_SLOW = 0.65;
const CHAIN_SLOW_LINGER_MS = 450;

// ── Electromagnetic Pulse (R) ─────────────────────────────────────────────────
const PULSE_SPEED = 780;
const PULSE_RANGE = 560;
const PULSE_HALF = 0.34;
const PULSE_DMG = 10;
const STUN_MS = 900;
const LAUNCH_SPEED = 640;
/** A pylon struck by another flies at least this fast. */
const KNOCK_MIN_SPEED = 430;
const KNOCK_KEEP = 0.9;
/** While a pylon is faster than this it stays charged. */
const CHARGED_SPEED = 120;
const CHARGED_MIN_MS = 320;
const RAM_DMG = 12;

// ── Short Circuit (F) ─────────────────────────────────────────────────────────
const SHORT_R = 85;
const SHORT_DMG = 11;

// ── System Overload (Q) ───────────────────────────────────────────────────────
const OVERLOAD_DELAY_MS = 380;
const OVERLOAD_STAGGER_MS = 80;
const OVERLOAD_R = 140;
const OVERLOAD_DMG = 26;

// ── Online ───────────────────────────────────────────────────────────────────
const SYNC_MS = 150;

// Focuses
/** Live Grid: every pylon wired to its nearest few, for longer. */
const GRID_LINKS = 3;
const GRID_MS = 4500;
const GRID_SHORT_DMG = 7;
const GRID_STUN_MS = 400;
/** Bank Shot: launched pylons slide twice as far, come off walls hard and ram again. */
const BANKSHOT_FRICTION = 1.2;
const BANKSHOT_RESTITUTION = 0.95;
const BANKSHOT_RAM_DMG = 18;
const BANKSHOT_REHITS = 3;
/** Pylon-on-pylon knocks in one launch; past this they only shove, or a full field never settles. */
const BANKSHOT_HOPS = 6;
const BANKSHOT_HP = 24;
const BANKSHOT_SLOW = 0.35;
/** Overcurrent: a dying pylon takes its neighbours with it. */
const OVERCURRENT_DEATH_DMG = 18;
const OVERCURRENT_SPLASH = 20;
const OVERCURRENT_SHARE = 1 / 2;

// ── Upgrades ──────────────────────────────────────────────────────────────────
/** Pylon Mk2 (Click+): slow repair, and a small storm round every wired pylon while Chain runs. */
const MK2_HEAL_PER_S = 2.5;
const MK2_STORM_R = 62;
const MK2_STORM_DMG = 2;
const MK2_STORM_MS = 400;
/** Cross-chain (E+): what a link that crosses another gets. */
const CROSS_EXTRA_MS = 1500;
const CROSS_DMG = 7;
const CROSS_WIDTH = 24;
/** Electromagnet (R+): pylons caught by the wave slide to spots this far apart, staggered this deep. */
const MAG_GAP = 130;
const MAG_SPAN = 560;
const MAG_DEPTH = 42;
const MAG_REACH = 330;
const MAG_PULL = 3.4;
const MAG_MAX_SPEED = 1000;
/** A pylon thrown at someone, or a Bank Shot one, only heads for its spot once it is this slow. */
const MAG_SETTLE_SPEED = 320;
/** Super-static (Q+). */
const FIELD_R = 72;
const FIELD_MS = 8000;
const FIELD_TICK_MS = 500;
const FIELD_DMG = 3;
const FIELD_BOOST = 1.75;
const FIELD_WEAR = 2.5;

// ── Mastery ───────────────────────────────────────────────────────────────────
/** Node id of the pylon on the robot's head (real pylons count from 1). */
const HEAD_ID = 0;
/** Standing in your own field: cooldowns run this much extra, and it bites. */
const STEP_COOLDOWN_EXTRA = 0.75;
const STEP_SPEED = 1.3;
const STEP_SELF_DMG = 2;
/** Living Spark: the beam turns (rad/s) until a strike misses, and every strike that lands speeds it up, so one will. */
const SPARK_CD_MS = 14000;
const SPARK_SPIN = 2.1;
const SPARK_SPIN_STEP = 0.35;
const SPARK_SPIN_MAX = 9;
const SPARK_REACH = 720;
const SPARK_WIDTH = 14;
const SPARK_DMG = 14;
const SPARK_DMG_STEP = 2;
const SPARK_DMG_MAX = 26;
const SPARK_WAIT_MS = 6000;
const SPARK_GAP_MS = 220;
/** How far off a pylon's middle the beam may be and still be caught by it. */
const SPARK_CATCH = 9;

export interface CopperArenaApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
}

interface Pt { x: number; y: number }

/** Anything the lightning treats as a pylon: the ones on the field, and the one on a mastered robot's head. */
interface CuNode { id: number; x: number; y: number; cap: number; pylon: Pylon | null }
interface Link { a: CuNode; c: CuNode; crossed: boolean }
interface Field { owner: Owner; x: number; y: number; r: number; born: number; until: number; seed: number }
interface Spark { at: number; ang: number; hops: number; until: number; readyAt: number; eyed: boolean; /** The bot has seen its chance and pulls the trigger then (0 = not yet). */ pullAt: number }
interface Strike { owner: Owner; ax: number; ay: number; bx: number; by: number; born: number; seed: number; caught: boolean }

interface Pylon {
  id: number;
  owner: Owner;
  x: number; y: number; vx: number; vy: number;
  hp: number;
  /** Max health (PYLON_HP unless grafted). */
  maxHp?: number;
  born: number;
  hitAt: number;
  /** Charged (electrified, ramming) while moving fast, and at least until this time. */
  chargedUntil: number;
  /** Enemies this launch has already rammed. */
  rammed: Set<Fighter>;
  /** Bank Shot: walls this launch has come off, and how many knocks from the pulse it is. */
  bounces: number;
  hops: number;
  /** Overload: the lightning lands at this time (0 = not doomed). */
  doomAt: number;
  seed: number;
  dirty: boolean;
  /** It has come down (and hit whatever was under it). */
  down: boolean;
  /** Electromagnet: the spot it is sliding to, and whether it is steering there yet. */
  slot: Pt | null;
  homing: boolean;
  /** Electromagnet: wired to the robot while it moves. */
  tether: boolean;
}

interface Pulse {
  owner: Owner;
  x: number; y: number; ang: number;
  born: number;
  r: number;
  hit: Set<number>;
  done: boolean;
  /** Electromagnet: where each pylon this wave catches should end up. */
  plan: Map<number, Pt>;
}

interface Shock { owner: Owner; x: number; y: number; r: number; born: number; ms: number; big: boolean; seed: number }
interface Arc { owner: Owner; ax: number; ay: number; bx: number; by: number; born: number }
interface Bolt { owner: Owner; x: number; y: number; born: number; seed: number }
interface Wreck { owner: Owner; x: number; y: number; born: number; seed: number }
interface Slow { pct: number; until: number }

interface Side {
  chainUntil: number;
  chainTickAt: number;
  nextId: number;
  stormAt: number;
  fieldAt: number;
  /** Overload: when the bolt lands on the robot's own pylon (0 = none coming). */
  headDoomAt: number;
  spark: Spark | null;
  sparkReadyAt: number;
}
const makeSide = (): Side => ({ chainUntil: 0, chainTickAt: 0, nextId: 1, stormAt: 0, fieldAt: 0, headDoomAt: 0, spark: null, sparkReadyAt: 0 });

/**
 * Copper — a steampunk robot that fights through its pylons. See `src/elements/copper.ts`.
 *
 * - **Pylons** are kit-owned bodies with health and their own sliding physics, `MAX_PYLONS` a side.
 *   They hurt what they land on and soak enemy shots and blasts; one that dies bursts (`DEATH_R`).
 * - **Chain** wires every pylon together for 3s along the shortest wiring (a minimum spanning
 *   tree, recomputed every frame as pylons move): bodies touching a link take ticking damage and
 *   a heavy slow.
 * - **Electromagnetic Pulse** is an expanding arc of lightning. A pylon it touches is charged and
 *   launched straight away from the caster; a charged pylon rams enemies and knocks any pylon it
 *   hits away along the line of impact, charging it too. An enemy it touches is hurt and stunned,
 *   the pulse ends, and an arc jumps to the caster's nearest pylon and launches it at that enemy.
 * - **Short Circuit**: every pylon blasts, then loses a third of its max health (and may die).
 * - **System Overload**: a bolt strikes every pylon in turn; each explodes big and is gone.
 *
 * Upgrades: **Pylon Mk2** (repair, a storm round each wired pylon), **Cross-chain** (`links` adds the
 * wires in the order the pylons were placed, since the shortest wiring never crosses itself),
 * **Electromagnet** (`planSlots`, `tether`), **Restart** (Short Circuit restarts a running Chain) and
 * **Super-static** (`fields`). Mastery: the head pylon is a `CuNode` like any other, so wiring, blasts
 * and Overload read `nodes()`, never `mine()`; **Living Spark** is `tickSpark` / `strike`.
 *
 * Online, casts replay on both machines; the owner's sim alone deals damage, decides pylon health
 * and launches. Relays, all `cpr-`: `ln:id:x:y:vx:vy` (launch), `dx:id` (destroyed), `ps:…`
 * (positions/health of moving or hurt pylons), `st:ms` (stun) and `sl:pct:ms` (slow) for the
 * victim's own sim, `rm:id` (taken down at the limit) and `ls:node:ang` / `lz:ang:node` (Living Spark
 * lit / struck, node -1 = missed). Each player sees the arena flipped, so every x is mirrored on
 * arrival. Invasion: `api.enemies`, Husk.moveSpeed reads `copperSlowMult`.
 */
export class CopperKit implements KitModule {
  readonly id = COPPER_ELEMENT_ID;
  private api: CopperArenaApi;
  private readonly pcol: CopperColorFn;
  private readonly ncol: CopperColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private pylonGfx: Phaser.GameObjects.Graphics | null = null;
  private fxGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  /** Over the ability cards. */
  private barGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private pylons: Pylon[] = [];
  private pulses: Pulse[] = [];
  private shocks: Shock[] = [];
  private arcs: Arc[] = [];
  private bolts: Bolt[] = [];
  private wrecks: Wreck[] = [];
  fields: Field[] = [];
  private strikes: Strike[] = [];
  private slows = new Map<Fighter, Slow>();
  private stuns = new Map<Fighter, number>();
  private ptrWas = false;
  private syncAt = 0;
  private t = 0;

  constructor(api: CopperArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): CopperColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private up(owner: Owner, slot: string): boolean { return this.isCu(owner) && this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isCu(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasSpark(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === COPPER_SPARK_ID;
  }
  private stat(owner: Owner, key: string): void { if (owner === 'player' && this.isCu('player')) this.api.addMasteryStat(key, 1); }
  /** An online opponent sees the arena the other way round. */
  private mirrorX(x: number): number { return this.api.width - x; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }

  private focus(owner: Owner, name: 'grid' | 'bankshot' | 'overcurrent'): boolean {
    return this.api.hasFocus(owner, `copper-${name}`);
  }
  private chainMs(owner: Owner): number { return this.focus(owner, 'grid') ? GRID_MS : CHAIN_MS; }
  private friction(owner: Owner): number { return this.focus(owner, 'bankshot') ? BANKSHOT_FRICTION : FRICTION; }
  private ramDmg(p: Pylon): number { return (this.focus(p.owner, 'bankshot') ? BANKSHOT_RAM_DMG : RAM_DMG) * this.pylonMult(p); }

  private isCu(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === COPPER_ELEMENT_ID : this.api.npcElementId === COPPER_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof CopperAvatar) av.flare = 1;
  }

  private clamp(x: number, y: number, pad: number): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  /** Distance from (px, py) to the segment a→b. */
  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const ex = bx - ax;
    const ey = by - ay;
    const len2 = ex * ex + ey * ey;
    const u = len2 > 0 ? Phaser.Math.Clamp(((px - ax) * ex + (py - ay) * ey) / len2, 0, 1) : 0;
    return Math.hypot(px - (ax + ex * u), py - (ay + ey * u));
  }

  private hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number, dot = false): void {
    if (!this.simulates(owner) || !this.alive(f) || dmg <= 0) return;
    f.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, dot });
  }

  /** An electric blast at (x, y): bodies, then every kit's field objects (enemy pylons included). */
  private blast(owner: Owner, x: number, y: number, baseR: number, dmg: number, big: boolean): void {
    const r = splashOf(this.fighter(owner), baseR);
    this.shocks.push({ owner, x, y, r, born: this.now, ms: big ? 520 : 360, big, seed: Math.floor(Math.random() * 1000) });
    if (!this.simulates(owner)) return;
    for (const e of this.targetsOf(owner)) {
      if (Math.hypot(e.x - x, e.y - y) > r + this.bodyR(e) * 0.5) continue;
      this.hurt(owner, e, dmg, x, y);
    }
    this.api.notifyAoe(x, y, r, owner, dmg);
  }

  private slow(t: Fighter, pct: number, ms: number): void {
    if (!this.alive(t)) return;
    if (!this.owns(t)) { this.send(`cpr-sl:${Math.round(pct * 100)}:${Math.round(ms)}`); return; }
    if (t.unstoppable) return;
    const cur = this.slows.get(t);
    const live = cur && this.now < cur.until;
    this.slows.set(t, { pct: Math.max(pct, live ? cur.pct : 0), until: Math.max(this.now + ms, cur?.until ?? 0) });
  }

  private stun(t: Fighter, ms: number): void {
    if (!this.alive(t)) return;
    if (!this.owns(t)) { this.send(`cpr-st:${Math.round(ms)}`); return; }
    if (t.unstoppable) return;
    const until = this.now + ms;
    this.stuns.set(t, Math.max(this.stuns.get(t) ?? 0, until));
    t.applyDisarm(ms);
    if (t !== this.api.player) t.earthStunnedUntil = Math.max(t.earthStunnedUntil, until);
    (t.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  private tickStatus(): void {
    const now = this.now;
    for (const [f, s] of [...this.slows]) {
      if (!f.active || now >= s.until || f.unstoppable) {
        f.copperSlowMult = 1;
        this.slows.delete(f);
        continue;
      }
      f.copperSlowMult = 1 - s.pct;
    }
    for (const [f, until] of [...this.stuns]) {
      if (!f.active || now >= until || f.unstoppable) this.stuns.delete(f);
    }
  }

  private stunned(f: Fighter): boolean { return (this.stuns.get(f) ?? 0) > this.now; }

  // ── Pylons ─────────────────────────────────────────────────────────────────

  private mine(owner: Owner): Pylon[] { return this.pylons.filter((p) => p.owner === owner && !p.doomAt); }
  private speedOf(p: Pylon): number { return Math.hypot(p.vx, p.vy); }
  private charged(p: Pylon): boolean { return this.now < p.chargedUntil; }
  private landed(p: Pylon): boolean { return this.now - p.born >= DROP_MS; }

  private findPylon(owner: Owner, id: number): Pylon | undefined {
    return this.pylons.find((p) => p.owner === owner && p.id === id);
  }

  private destroyPylon(p: Pylon, cause: 'death' | 'overload' | 'silent'): void {
    const i = this.pylons.indexOf(p);
    if (i < 0) return;
    this.pylons.splice(i, 1);
    this.wrecks.push({ owner: p.owner, x: p.x, y: p.y, born: this.now, seed: p.seed });
    if (cause === 'death') {
      const over = this.focus(p.owner, 'overcurrent');
      this.blast(p.owner, p.x, p.y, DEATH_R, (over ? OVERCURRENT_DEATH_DMG : DEATH_DMG) * this.pylonMult(p), false);
      this.sfx(p.owner, 'explosion-small', p.x, 1.25, 0.45);
      this.sfx(p.owner, 'status-shock', p.x, 1.1, 0.4);
      if (this.simulates(p.owner)) this.sendFor(p.owner, `cpr-dx:${p.id}`);
      if (over) {
        const r = splashOf(this.fighter(p.owner), DEATH_R) + PYLON_R;
        for (const o of this.mine(p.owner)) if (this.landed(o) && Math.hypot(o.x - p.x, o.y - p.y) <= r) this.damagePylon(o, OVERCURRENT_SPLASH);
      }
    } else if (cause === 'overload') {
      this.blast(p.owner, p.x, p.y, OVERLOAD_R, OVERLOAD_DMG * this.pylonMult(p), true);
      this.layField(p.owner, p.x, p.y);
      this.stat(p.owner, 'overloads');
      this.sfx(p.owner, 'explosion-medium', p.x, 1.1, 0.55);
    }
  }

  // ── Nodes: whatever the lightning can use as a pylon ─────────────────────────

  private headNode(owner: Owner): CuNode | null {
    const f = this.fighter(owner);
    return this.mastered(owner) && this.alive(f) ? { id: HEAD_ID, x: f.x, y: f.y, cap: HEAD_CAP, pylon: null } : null;
  }

  private nodes(owner: Owner): CuNode[] {
    const out: CuNode[] = this.mine(owner).filter((p) => this.landed(p)).map((p) => ({ id: p.id, x: p.x, y: p.y, cap: PYLON_CAP, pylon: p }));
    const head = this.headNode(owner);
    if (head) out.push(head);
    return out;
  }

  /** Super-static: is this spot inside one of `owner`'s lightning fields? */
  private inField(owner: Owner, x: number, y: number): boolean {
    return this.fields.some((fl) => fl.owner === owner && Math.hypot(fl.x - x, fl.y - y) <= fl.r);
  }

  private boost(owner: Owner, at: Pt): number { return this.inField(owner, at.x, at.y) ? FIELD_BOOST : 1; }
  private pylonMult(p: Pylon): number { return graftDamageMult(p) * this.boost(p.owner, p); }

  /** The mastered robot is standing in its own field. */
  private charging(owner: Owner): boolean {
    const f = this.fighter(owner);
    return this.mastered(owner) && this.alive(f) && this.inField(owner, f.x, f.y);
  }

  /** Relay about one side's own pylons: only the local player's side is ever sent. */
  private sendFor(owner: Owner, id: string): void {
    if (owner === 'player') this.send(id);
  }

  /** Pylon health is decided by the owner's sim only. */
  private damagePylon(p: Pylon, dmg: number): void {
    if (!this.simulates(p.owner) || dmg <= 0 || !this.pylons.includes(p)) return;
    p.hp -= dmg;
    p.hitAt = this.now;
    p.dirty = true;
    if (p.hp <= 0) this.destroyPylon(p, 'death');
  }

  private launch(p: Pylon, vx: number, vy: number, hops = 0, slot: Pt | null = null, glide = false): void {
    p.vx = vx;
    p.vy = vy;
    p.chargedUntil = this.now + CHARGED_MIN_MS;
    p.rammed = new Set();
    p.bounces = 0;
    p.hops = hops;
    p.dirty = true;
    p.slot = slot;
    p.homing = !!slot && glide;
    p.tether = this.up(p.owner, 'r');
    if (this.simulates(p.owner)) {
      this.sendFor(p.owner, `cpr-ln:${p.id}:${Math.round(p.x)}:${Math.round(p.y)}:${Math.round(vx)}:${Math.round(vy)}`);
    }
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: a pylon at the cursor. */
  doPylon(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const p = this.clamp(tx, ty, PYLON_R + 6);
    const bankshot = this.focus(owner, 'bankshot');
    // At the limit the oldest comes down quietly. Its owner's machine decides which.
    if (this.simulates(owner)) {
      for (let old = this.oldest(owner); old; old = this.oldest(owner)) {
        this.sendFor(owner, `cpr-rm:${old.id}`);
        this.destroyPylon(old, 'silent');
      }
    }
    this.pylons.push({
      id: s.nextId++, owner, x: p.x, y: p.y, vx: 0, vy: 0, hp: bankshot ? BANKSHOT_HP : PYLON_HP, maxHp: bankshot ? BANKSHOT_HP : undefined, born: this.now, hitAt: 0,
      chargedUntil: 0, rammed: new Set(), bounces: 0, hops: 0, doomAt: 0, seed: Math.random() * 10, dirty: false,
      down: false, slot: null, homing: false, tether: false,
    });
    const f = this.fighter(owner);
    this.avatar(owner)?.play('punch', Math.atan2(ty - f.y, tx - f.x));
    this.sfx(owner, 'clang', p.x, 1.3, 0.35);
    this.sfx(owner, 'gear-turn', p.x, 1.2, 0.35);
  }

  /** The pylon that makes room for the next one, or null while there is room. */
  private oldest(owner: Owner): Pylon | null {
    const list = this.mine(owner);
    return list.length >= MAX_PYLONS ? list.reduce((a, c) => (c.born < a.born ? c : a)) : null;
  }

  /** E: every pylon wired together for three seconds. */
  doChain(owner: Owner): void {
    const s = this.side(owner);
    s.chainUntil = this.now + this.chainMs(owner);
    s.chainTickAt = this.now;
    const f = this.fighter(owner);
    this.avatar(owner)?.play('raise');
    this.flare(owner);
    this.sfx(owner, 'electric-charge', f.x, 1, 0.55);
  }

  /** R: an expanding arc of lightning from the hand. */
  doPulse(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const plan = this.up(owner, 'r') && this.simulates(owner) ? this.planSlots(owner, ang) : new Map<number, Pt>();
    this.pulses.push({ owner, x: f.x + Math.cos(ang) * 14, y: f.y + Math.sin(ang) * 14, ang, born: this.now, r: 0, hit: new Set(), done: false, plan });
    this.avatar(owner)?.play('punch', ang);
    this.flare(owner);
    this.sfx(owner, 'zap', f.x, 0.8, 0.6);
    this.sfx(owner, 'thunder', f.x, 1.6, 0.25);
  }

  /** Is (x, y) somewhere a wave from `f` aimed along `ang` would pass? */
  private inCone(f: Fighter, ang: number, x: number, y: number, pad: number): boolean {
    const d = Math.hypot(x - f.x, y - f.y);
    return d <= PULSE_RANGE && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - f.y, x - f.x) - ang)) <= PULSE_HALF + Math.atan2(pad, Math.max(d, 1));
  }

  /**
   * Electromagnet: where the pylons a wave is about to catch should end up. They spread out evenly
   * across the aim, staggered near and far, round the enemy it points at (or a point out in front),
   * so the wires between them run past that spot and nobody is left bunched up.
   */
  private planSlots(owner: Owner, ang: number): Map<number, Pt> {
    const f = this.fighter(owner);
    const out = new Map<number, Pt>();
    const list = this.mine(owner).filter((p) => this.landed(p) && this.inCone(f, ang, p.x, p.y, PYLON_R));
    if (!list.length) return out;
    const foes = this.targetsOf(owner).filter((e) => this.inCone(f, ang, e.x, e.y, 60));
    const foe = foes.sort((a, c) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(c.x - f.x, c.y - f.y))[0];
    const at: Pt = foe ? { x: foe.x, y: foe.y } : { x: f.x + Math.cos(ang) * MAG_REACH, y: f.y + Math.sin(ang) * MAG_REACH };
    const [ux, uy] = [Math.cos(ang), Math.sin(ang)];
    const side = (p: Pt): number => (p.x - f.x) * -uy + (p.y - f.y) * ux;
    list.sort((a, c) => side(a) - side(c));
    const n = list.length;
    const gap = Math.min(MAG_GAP, MAG_SPAN / Math.max(1, n - 1));
    list.forEach((p, i) => {
      // An odd count shifts half a gap over, so the middle of a wire (not a pylon) is on the enemy.
      const lat = n === 1 ? 0 : (i - (n - 1) / 2 + (n % 2 ? 0.5 : 0)) * gap;
      const deep = n === 1 ? MAG_DEPTH * 2 : (i % 2 ? MAG_DEPTH : -MAG_DEPTH);
      out.set(p.id, this.clamp(at.x - uy * lat + ux * deep, at.y + ux * lat + uy * deep, PYLON_R + 6));
    });
    return out;
  }

  /** F: every pylon blasts, and pays a third of its max health for it. */
  doShortCircuit(owner: Owner): void {
    const f = this.fighter(owner);
    this.avatar(owner)?.play('clap');
    this.flare(owner);
    // Restart: shorting a running Chain starts it over.
    if (this.up(owner, 'f') && this.chainRunning(owner)) {
      this.side(owner).chainUntil = this.now + this.chainMs(owner);
      this.sfx(owner, 'electric-charge', f.x, 1.3, 0.5);
    }
    const list = this.mine(owner).filter((p) => this.landed(p));
    const dmg = this.focus(owner, 'grid') ? GRID_SHORT_DMG : SHORT_DMG;
    for (const p of list) this.blast(owner, p.x, p.y, SHORT_R, dmg * this.pylonMult(p), false);
    const head = this.headNode(owner);
    if (head) this.blast(owner, head.x, head.y, SHORT_R, dmg * this.boost(owner, head), false);
    for (const p of list) {
      if (!this.pylons.includes(p)) continue;
      p.hp -= (p.maxHp ?? PYLON_HP) * (this.focus(owner, 'overcurrent') ? OVERCURRENT_SHARE : 1 / 3);
      p.hitAt = this.now;
      p.dirty = true;
      // The owner's sim decides who dies; the other copy waits for its `cpr-dx`.
      if (p.hp <= 0.01) {
        if (this.simulates(owner)) this.destroyPylon(p, 'death');
        else p.hp = 0;
      }
    }
    this.sfx(owner, 'status-shock', f.x, 0.9, 0.6);
  }

  /** Q: a bolt for every pylon, nearest the caster first. */
  doOverload(owner: Owner): void {
    const f = this.fighter(owner);
    const list = this.mine(owner).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y));
    // The robot's own pylon is the nearest of all, and it is not destroyed.
    const first = this.headNode(owner) ? 1 : 0;
    if (first) this.side(owner).headDoomAt = this.now + OVERLOAD_DELAY_MS;
    list.forEach((p, i) => { p.doomAt = this.now + OVERLOAD_DELAY_MS + (i + first) * OVERLOAD_STAGGER_MS; });
    this.avatar(owner)?.play('raise');
    this.flare(owner);
    this.sfx(owner, 'electric-charge', f.x, 0.7, 0.7);
    this.api.scene.cameras.main.shake(200, 0.003);
  }

  /** Super-static: a bolt leaves its field behind. */
  private layField(owner: Owner, x: number, y: number): void {
    if (!this.up(owner, 'q')) return;
    this.fields.push({ owner, x, y, r: splashOf(this.fighter(owner), FIELD_R), born: this.now, until: this.now + FIELD_MS, seed: Math.random() * 10 });
  }

  // ── Living Spark (C) ───────────────────────────────────────────────────────

  private nodeById(owner: Owner, id: number): CuNode | null { return this.nodes(owner).find((n) => n.id === id) ?? null; }

  /** C: light the beam on the nearest pylon; the robot's own only when there is no other. */
  doSpark(owner: Owner): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.hasSpark(owner) || s.spark || this.now < s.sparkReadyAt || !this.alive(f)) return false;
    const node = this.nextNode(owner, f.x, f.y);
    if (!node) return false;
    this.lightSpark(owner, node.id, -Math.PI / 2);
    this.sendFor(owner, `cpr-ls:${node.id}:${(-Math.PI / 2).toFixed(2)}`);
    return true;
  }

  private nextNode(owner: Owner, x: number, y: number): CuNode | null {
    let best: CuNode | null = null;
    let bd = Infinity;
    for (const n of this.nodes(owner)) {
      const d = n.pylon ? Math.hypot(n.x - x, n.y - y) : 1e6;
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  private lightSpark(owner: Owner, at: number, ang: number): void {
    const s = this.side(owner);
    s.spark = { at, ang, hops: 0, until: this.now + SPARK_WAIT_MS, readyAt: this.now + SPARK_GAP_MS, eyed: false, pullAt: 0 };
    const f = this.fighter(owner);
    this.avatar(owner)?.play('raise');
    this.flare(owner);
    this.sfx(owner, 'electric-charge', f.x, 1.5, 0.6);
  }

  private endSpark(owner: Owner): void {
    const s = this.side(owner);
    if (!s.spark) return;
    s.spark = null;
    s.sparkReadyAt = this.now + SPARK_CD_MS;
  }

  /** What a strike along the beam would do now: where it stops, which pylon takes it and who is in the way. */
  private aimSpark(owner: Owner, from: CuNode, ang: number): { x: number; y: number; to: CuNode | null; hit: Fighter[] } {
    const [ux, uy] = [Math.cos(ang), Math.sin(ang)];
    let reach = SPARK_REACH;
    let to: CuNode | null = null;
    for (const n of this.nodes(owner)) {
      if (n.id === from.id) continue;
      const along = (n.x - from.x) * ux + (n.y - from.y) * uy;
      const off = Math.abs((n.x - from.x) * -uy + (n.y - from.y) * ux);
      if (along <= PYLON_R || along >= reach || off > PYLON_R + SPARK_CATCH) continue;
      reach = along;
      to = n;
    }
    const x = to ? to.x : from.x + ux * reach;
    const y = to ? to.y : from.y + uy * reach;
    const hit = this.targetsOf(owner).filter((e) => this.segDist(e.x, e.y, from.x, from.y, x, y) <= this.bodyR(e) + SPARK_WIDTH);
    return { x, y, to, hit };
  }

  /** Click while the beam is lit. A pylon takes it on; an enemy hit keeps it here; anything else ends it. */
  private strike(owner: Owner): boolean {
    const sp = this.side(owner).spark;
    const from = sp && this.nodeById(owner, sp.at);
    if (!sp || !from || this.now < sp.readyAt) return false;
    const shot = this.aimSpark(owner, from, sp.ang);
    const dmg = Math.min(SPARK_DMG_MAX, SPARK_DMG + sp.hops * SPARK_DMG_STEP) * (from.pylon ? this.pylonMult(from.pylon) : this.boost(owner, from));
    for (const e of shot.hit) {
      this.hurt(owner, e, dmg, from.x, from.y);
      this.shocks.push({ owner, x: e.x, y: e.y, r: 36, born: this.now, ms: 260, big: false, seed: sp.hops + 5 });
    }
    this.sendFor(owner, `cpr-lz:${sp.ang.toFixed(3)}:${shot.to ? shot.to.id : shot.hit.length ? sp.at : -1}`);
    this.showStrike(owner, from, shot.x, shot.y, !!shot.to);
    this.avatar(owner)?.play('punch', sp.ang);
    if (shot.to || shot.hit.length) this.passSpark(sp, shot.to?.id ?? sp.at);
    else {
      this.endSpark(owner);
      this.sfx(owner, 'status-shock', from.x, 0.6, 0.5);
    }
    return true;
  }

  private passSpark(sp: Spark, to: number): void {
    sp.hops++;
    sp.at = to;
    sp.until = this.now + SPARK_WAIT_MS;
    sp.readyAt = this.now + SPARK_GAP_MS;
    sp.eyed = false;
    sp.pullAt = 0;
  }

  private showStrike(owner: Owner, from: Pt, x: number, y: number, caught: boolean): void {
    this.strikes.push({ owner, ax: from.x, ay: from.y, bx: x, by: y, born: this.now, seed: Math.floor(Math.random() * 1000), caught });
    this.sfx(owner, 'thunder', from.x, 1.5, 0.45);
    this.sfx(owner, 'zap', x, caught ? 1.4 : 0.9, 0.5);
  }

  private tickSpark(dt: number): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const sp = s.spark;
      if (!sp) continue;
      if (!this.hasSpark(owner) || !this.alive(this.fighter(owner))) { this.endSpark(owner); continue; }
      let from = this.nodeById(owner, sp.at);
      // Its pylon is gone: the nearest one left picks the beam up.
      if (!from) {
        const f = this.fighter(owner);
        from = this.nextNode(owner, f.x, f.y);
        if (!from) { this.endSpark(owner); continue; }
        sp.at = from.id;
      }
      // Flipped arena, flipped spin: an online opponent's beam turns the other way here.
      const dir = this.simulates(owner) ? 1 : -1;
      sp.ang = Phaser.Math.Angle.Wrap(sp.ang + dir * Math.min(SPARK_SPIN_MAX, SPARK_SPIN + sp.hops * SPARK_SPIN_STEP) * dt);
      if (this.now >= sp.until) { this.endSpark(owner); continue; }
      if (owner === 'npc' && this.simulates('npc')) this.botStrike(sp, from);
    }
  }

  /** The bot's trigger finger: one look each time something swings into line, and a human delay that a fast beam outruns. */
  private botStrike(sp: Spark, from: CuNode): void {
    if (sp.pullAt) { if (this.now >= sp.pullAt) { sp.pullAt = 0; this.strike('npc'); } return; }
    const shot = this.aimSpark('npc', from, sp.ang);
    const waited = SPARK_WAIT_MS - (sp.until - this.now);
    // Someone in the way is always worth it; an empty pass only to keep the beam alive or bring it closer to them.
    const tgt = this.nearestTarget('npc', from.x, from.y);
    const nearer = !!shot.to && !!tgt && Math.hypot(shot.to.x - tgt.x, shot.to.y - tgt.y) < Math.hypot(from.x - tgt.x, from.y - tgt.y) - 30;
    const good = shot.hit.length > 0 || (!!shot.to && (nearer || waited > 2600));
    if (!good) { sp.eyed = false; return; }
    if (sp.eyed || this.now < sp.readyAt) return;
    sp.eyed = true;
    if (Math.random() > this.api.npcSlack) sp.pullAt = this.now + 10 + Math.random() * (35 + this.api.npcSlack * 160);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.slows.keys()) f.copperSlowMult = 1;
    this.sides = { player: makeSide(), npc: makeSide() };
    this.pylons = [];
    this.pulses = [];
    this.shocks = [];
    this.arcs = [];
    this.bolts = [];
    this.wrecks = [];
    this.fields = [];
    this.strikes = [];
    this.slows = new Map();
    this.stuns = new Map();
    this.ptrWas = false;
    this.syncAt = 0;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.pylonGfx, this.fxGfx, this.hudGfx, this.barGfx]) g?.destroy();
    this.groundGfx = this.pylonGfx = this.fxGfx = this.hudGfx = this.barGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.pylonGfx) this.pylonGfx = scene.add.graphics().setDepth(4.8);
    if (!this.fxGfx) this.fxGfx = scene.add.graphics().setDepth(6.4);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(9.5);
    if (!this.barGfx) this.barGfx = scene.add.graphics().setDepth(22.5);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new CopperAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isCu('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isCu('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isCu('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isCu('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isCu('player') || this.isCu('npc')) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.pylons.length || this.pulses.length || this.shocks.length || this.arcs.length || this.bolts.length
      || this.fields.length || this.strikes.length || this.wrecks.length || this.slows.size || this.stuns.size);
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

    this.tickLandings(dt);
    this.tickPylons(dt);
    this.tickCollisions();
    this.tickSoak();
    this.tickPulses(dt);
    this.tickChains();
    this.tickOverload();
    this.tickFields(delta);
    this.tickSpark(dt);
    this.tickStatus();
    this.tickSync();

    this.shocks = this.shocks.filter((s) => now - s.born < s.ms);
    this.arcs = this.arcs.filter((a) => now - a.born < 260);
    this.bolts = this.bolts.filter((b) => now - b.born < 320);
    this.wrecks = this.wrecks.filter((w) => now - w.born < 2400);
    this.strikes = this.strikes.filter((k) => now - k.born < 360);
    this.draw();
    this.updateAvatars(delta);
    this.showStatus();
  }

  /** A pylon coming down on somebody hurts them. Mk2 ones then mend, on both machines alike. */
  private tickLandings(dt: number): void {
    for (const p of [...this.pylons]) {
      if (!this.landed(p) || !this.pylons.includes(p)) continue;
      if (!p.down) {
        p.down = true;
        this.shocks.push({ owner: p.owner, x: p.x, y: p.y + 8, r: PYLON_R + 12, born: this.now, ms: 220, big: false, seed: p.id * 3 });
        this.sfx(p.owner, 'clang', p.x, 0.8, 0.4);
        if (this.simulates(p.owner)) {
          for (const e of this.targetsOf(p.owner)) {
            if (Math.hypot(e.x - p.x, e.y - p.y) > PYLON_R + this.bodyR(e)) continue;
            this.hurt(p.owner, e, LAND_DMG * this.pylonMult(p), p.x, p.y);
            this.stat(p.owner, 'landings');
          }
          this.api.notifyAoe(p.x, p.y, PYLON_R, p.owner, LAND_DMG);
        }
      }
      const max = p.maxHp ?? PYLON_HP;
      if (p.hp > 0 && p.hp < max && !p.doomAt && this.up(p.owner, 'click')) p.hp = Math.min(max, p.hp + MK2_HEAL_PER_S * dt);
    }
  }

  /** Super-static: fields bite enemies, feed and wear down the pylons on them, and drive a mastered robot. */
  private tickFields(delta: number): void {
    const now = this.now;
    this.fields = this.fields.filter((fl) => now < fl.until);
    if (!this.fields.length) return;
    for (const owner of BOTH) {
      if (!this.simulates(owner)) continue;
      const f = this.fighter(owner);
      const on = this.charging(owner);
      if (on) {
        const extra = delta * STEP_COOLDOWN_EXTRA;
        // Not the ultimate: fields come from it, and would pay for the next one.
        for (const id of [COPPER_ID.pylon, COPPER_ID.chain, COPPER_ID.emp, COPPER_ID.short]) if (f.getCooldownRatio(id) < 1) f.reduceCooldown(id, extra);
        this.side(owner).sparkReadyAt -= extra;
      }
      const s = this.side(owner);
      if (now < s.fieldAt) continue;
      s.fieldAt = now + FIELD_TICK_MS;
      for (const e of this.targetsOf(owner)) {
        const fl = this.fields.find((o) => o.owner === owner && Math.hypot(o.x - e.x, o.y - e.y) <= o.r + this.bodyR(e) * 0.5);
        if (fl) this.hurt(owner, e, FIELD_DMG, fl.x, fl.y, true);
      }
      for (const p of this.mine(owner)) if (this.landed(p) && this.inField(owner, p.x, p.y)) this.damagePylon(p, FIELD_WEAR);
      // Its own bite never finishes the robot off.
      if (on && f.hp > STEP_SELF_DMG) Fighter.asNonAllyDamage(() => f.takeDamage(STEP_SELF_DMG, { selfInflicted: true, dot: true }));
    }
  }

  private showStatus(): void {
    const s = this.side('player');
    const on = this.charging('player');
    this.api.setStatusIndicator('cpr-field', on ? {
      name: 'Super-static', emoji: '⚡', color: 0x9ff3ff, until: this.now + 400,
      description: 'Your cooldowns run 75% faster and you move 30% faster, but the field hurts you.',
    } : null);
    this.api.setStatusIndicator('cpr-spark', s.spark ? {
      name: 'Living Spark', emoji: '🌀', color: 0x3fb8e8, until: s.spark.until,
      description: 'Click to strike along the beam. Another pylon takes it on; a miss ends it.',
    } : null);
  }

  private tickPylons(dt: number): void {
    const b = this.api.bounds;
    const now = this.now;
    for (const p of this.pylons) {
      if (p.slot && !p.homing && this.speedOf(p) < MAG_SETTLE_SPEED) p.homing = true;
      if (p.slot && p.homing) {
        const dx = p.slot.x - p.x, dy = p.slot.y - p.y, d = Math.hypot(dx, dy);
        if (d < 3) { p.slot = null; p.vx = p.vy = 0; }
        else { const sp = Math.min(MAG_MAX_SPEED, d * MAG_PULL + 14) / d; p.vx = dx * sp; p.vy = dy * sp; }
        p.dirty = true;
      }
      if (p.vx === 0 && p.vy === 0) { p.tether = false; continue; }
      const bankshot = this.focus(p.owner, 'bankshot');
      const k = p.slot && p.homing ? 1 : Math.exp(-this.friction(p.owner) * dt);
      p.vx *= k;
      p.vy *= k;
      if (Math.hypot(p.vx, p.vy) < 8) { p.vx = 0; p.vy = 0; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.dirty = true;
      const r = PYLON_R;
      const spring = bankshot ? BANKSHOT_RESTITUTION : WALL_RESTITUTION;
      const [vx0, vy0] = [p.vx, p.vy];
      if (p.x < b.left + r) { p.x = b.left + r; if (p.vx < 0) p.vx = -p.vx * spring; }
      if (p.x > b.right - r) { p.x = b.right - r; if (p.vx > 0) p.vx = -p.vx * spring; }
      if (p.y < b.top + r) { p.y = b.top + r; if (p.vy < 0) p.vy = -p.vy * spring; }
      if (p.y > b.bottom - r) { p.y = b.bottom - r; if (p.vy > 0) p.vy = -p.vy * spring; }
      if (bankshot && (p.vx * vx0 < 0 || p.vy * vy0 < 0) && p.bounces < BANKSHOT_REHITS) {
        p.bounces++;
        p.rammed.clear();
      }
      // Charge holds while it is moving fast.
      if (p.chargedUntil > 0 && this.speedOf(p) > CHARGED_SPEED) p.chargedUntil = Math.max(p.chargedUntil, now + 60);
    }
    // A charged pylon rams the enemies it meets.
    for (const p of [...this.pylons]) {
      if (!this.charged(p) || !this.pylons.includes(p)) continue;
      for (const e of this.targetsOf(p.owner)) {
        if (p.rammed.has(e)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) > PYLON_R + this.bodyR(e)) continue;
        p.rammed.add(e);
        this.hurt(p.owner, e, this.ramDmg(p), p.x, p.y);
        this.stat(p.owner, 'ramHits');
        this.shocks.push({ owner: p.owner, x: e.x, y: e.y, r: 34, born: now, ms: 240, big: false, seed: p.id * 7 });
        this.sfx(p.owner, 'zap', e.x, 1.3, 0.45);
      }
      this.deflect(p);
    }
  }

  /** Mastery: a charged pylon that runs into the robot's own is knocked on, toward where the robot is aiming. */
  private deflect(p: Pylon): void {
    const f = this.fighter(p.owner);
    if (!this.simulates(p.owner) || !this.headNode(p.owner) || p.slot || p.hops >= BANKSHOT_HOPS) return;
    const dx = f.x - p.x, dy = f.y - p.y;
    if (Math.hypot(dx, dy) > PYLON_R + this.bodyR(f) || dx * p.vx + dy * p.vy <= 0) return;
    const a = this.aimOf(p.owner);
    const sp = Math.max(this.speedOf(p), LAUNCH_SPEED);
    this.launch(p, Math.cos(a) * sp, Math.sin(a) * sp, p.hops + 1);
    this.bolts.push({ owner: p.owner, x: p.x, y: p.y, born: this.now, seed: p.id });
    this.avatar(p.owner)?.play('punch', a);
    this.sfx(p.owner, 'clang', p.x, 1.2, 0.5);
  }

  /**
   * Pylon on pylon. A charged one knocks the other away along the line of impact and charges it
   * (on the owner's sim, relayed as a launch); anything else just shoves apart.
   */
  private tickCollisions(): void {
    const list = this.pylons;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const c = list[j];
        const d = Math.hypot(c.x - a.x, c.y - a.y);
        if (d >= PYLON_R * 2) continue;
        // Electromagnet: pylons on their way to their spots slip past their own.
        if (a.owner === c.owner && (a.slot || c.slot)) continue;
        const nx = d > 0.01 ? (c.x - a.x) / d : 1;
        const ny = d > 0.01 ? (c.y - a.y) / d : 0;
        const ach = this.charged(a);
        const cch = this.charged(c);
        // Separate first.
        const overlap = PYLON_R * 2 - d;
        a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
        c.x += nx * overlap / 2; c.y += ny * overlap / 2;
        const spent = (ach ? a : c).hops >= BANKSHOT_HOPS && this.focus(a.owner, 'bankshot') && a.owner === c.owner;
        if (ach === cch || spent) {
          // Same state: an even bounce.
          const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
          if (rel < 0) { a.vx += rel * nx; a.vy += rel * ny; c.vx -= rel * nx; c.vy -= rel * ny; }
          continue;
        }
        const [hitter, struck, sx, sy] = ach ? [a, c, nx, ny] : [c, a, -nx, -ny];
        // Pylons of the other side just take the hit.
        if (struck.owner !== hitter.owner) {
          this.damagePylon(struck, this.ramDmg(hitter));
          const v = this.speedOf(hitter);
          hitter.vx *= 0.4; hitter.vy *= 0.4;
          if (this.simulates(struck.owner) && this.pylons.includes(struck)) { struck.vx = sx * v * 0.6; struck.vy = sy * v * 0.6; struck.dirty = true; }
          continue;
        }
        if (!this.simulates(hitter.owner)) continue;
        const sp = Math.max(this.speedOf(hitter) * KNOCK_KEEP, KNOCK_MIN_SPEED);
        this.launch(struck, sx * sp, sy * sp, hitter.hops + 1);
        hitter.vx *= 0.35;
        hitter.vy *= 0.35;
        this.bolts.push({ owner: hitter.owner, x: struck.x, y: struck.y, born: this.now, seed: struck.id });
        this.sfx(hitter.owner, 'clang', struck.x, 1.4, 0.4);
        this.sfx(hitter.owner, 'zap', struck.x, 1.5, 0.3);
      }
    }
  }

  /** Enemy shots that cross a pylon are stopped by it (both sims); only the owner's sim counts the damage. */
  private tickSoak(): void {
    if (this.api.isInvasion || !this.pylons.length) return;
    const group = this.api.projectiles;
    if (!group) return;
    for (const obj of group.getChildren()) {
      const pr = obj as Projectile;
      if (!pr.active || pr.isHeal) continue;
      const from: Owner = pr.isFromPlayer ? 'player' : 'npc';
      for (const p of this.pylons) {
        if (p.owner === from || p.doomAt || !this.landed(p)) continue;
        const r = PYLON_R + 4;
        if (Math.abs(pr.x - p.x) > r || Math.abs(pr.y - p.y) > r) continue;
        if (Math.hypot(pr.x - p.x, pr.y - p.y) > r) continue;
        p.hitAt = this.now;
        this.damagePylon(p, pr.damage);
        pr.destroy();
        break;
      }
    }
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    if (this.api.isInvasion) return;
    for (const p of [...this.pylons]) {
      if (p.owner === attacker || p.doomAt) continue;
      if (Math.hypot(p.x - x, p.y - y) > radius + PYLON_R) continue;
      this.damagePylon(p, damage);
    }
  }

  private tickPulses(dt: number): void {
    const now = this.now;
    for (const pu of this.pulses) {
      if (pu.done) continue;
      const prev = pu.r;
      pu.r = Math.min(PULSE_RANGE, pu.r + PULSE_SPEED * dt);
      if (pu.r >= PULSE_RANGE) pu.done = true;
      // Only the owner's sim decides what it touches; the other copy just draws it.
      if (!this.simulates(pu.owner)) continue;
      const inFront = (x: number, y: number, pad: number): boolean => {
        const d = Math.hypot(x - pu.x, y - pu.y);
        if (d < prev - pad - 4 || d > pu.r + pad) return false;
        const half = PULSE_HALF + Math.atan2(pad, Math.max(d, 1));
        return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - pu.y, x - pu.x) - pu.ang)) <= half;
      };
      for (const p of this.mine(pu.owner)) {
        if (pu.hit.has(p.id) || !this.landed(p) || !inFront(p.x, p.y, PYLON_R)) continue;
        pu.hit.add(p.id);
        const a = Math.atan2(p.y - pu.y, p.x - pu.x);
        const slot = pu.plan.get(p.id) ?? null;
        const glide = slot && !this.focus(pu.owner, 'bankshot') ? slot : null;
        if (glide) this.launch(p, (glide.x - p.x) * MAG_PULL, (glide.y - p.y) * MAG_PULL, 0, slot, true);
        else this.launch(p, Math.cos(a) * LAUNCH_SPEED, Math.sin(a) * LAUNCH_SPEED, 0, slot);
        this.bolts.push({ owner: pu.owner, x: p.x, y: p.y, born: now, seed: p.id });
        this.sfx(pu.owner, 'zap', p.x, 1.2, 0.45);
      }
      for (const e of this.targetsOf(pu.owner)) {
        if (!inFront(e.x, e.y, this.bodyR(e))) continue;
        this.hurt(pu.owner, e, PULSE_DMG, e.x, e.y);
        this.stun(e, this.focus(pu.owner, 'grid') ? GRID_STUN_MS : STUN_MS);
        this.shocks.push({ owner: pu.owner, x: e.x, y: e.y, r: 40, born: now, ms: 280, big: false, seed: 99 });
        this.sfx(pu.owner, 'status-shock', e.x, 1, 0.55);
        // The lightning arcs to the nearest pylon and throws it at them.
        let best: Pylon | null = null;
        let bd = Infinity;
        for (const p of this.mine(pu.owner)) {
          if (!this.landed(p)) continue;
          const d = Math.hypot(p.x - e.x, p.y - e.y);
          if (d < bd) { bd = d; best = p; }
        }
        if (best) {
          const a = Math.atan2(e.y - best.y, e.x - best.x);
          // Fast enough to reach them before it slides to a stop.
          const sp = Math.max(LAUNCH_SPEED, Math.min(1100, bd * this.friction(pu.owner) * 1.3));
          // Electromagnet: it goes through them first, then slides back to its spot.
          this.launch(best, Math.cos(a) * sp, Math.sin(a) * sp, 0, pu.plan.get(best.id) ?? null);
          this.arcs.push({ owner: pu.owner, ax: e.x, ay: e.y, bx: best.x, by: best.y, born: now });
          this.sendFor(pu.owner, `cpr-arc:${Math.round(e.x)}:${Math.round(e.y)}:${best.id}`);
        }
        pu.done = true;
        break;
      }
    }
    this.pulses = this.pulses.filter((pu) => !pu.done || now - pu.born < 120);
  }

  /** The shortest wiring through every one of `list` (Prim's). */
  private wiring(list: CuNode[]): Array<[CuNode, CuNode]> {
    const n = list.length;
    if (n < 2) return [];
    const inTree = new Array<boolean>(n).fill(false);
    const best = new Array<number>(n).fill(Infinity);
    const from = new Array<number>(n).fill(-1);
    best[0] = 0;
    const out: Array<[CuNode, CuNode]> = [];
    for (let k = 0; k < n; k++) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!inTree[i] && (u < 0 || best[i] < best[u])) u = i;
      inTree[u] = true;
      if (from[u] >= 0) out.push([list[from[u]], list[u]]);
      for (let v = 0; v < n; v++) {
        if (inTree[v]) continue;
        const d = Math.hypot(list[u].x - list[v].x, list[u].y - list[v].y);
        if (d < best[v]) { best[v] = d; from[v] = u; }
      }
    }
    return out;
  }

  private chaining(owner: Owner): boolean { return this.now < this.side(owner).chainUntil; }

  /** Anything of Chain still live, the crossed links that outlast the rest included. */
  private chainRunning(owner: Owner): boolean {
    return this.chaining(owner) || (this.now < this.side(owner).chainUntil + CROSS_EXTRA_MS && this.up(owner, 'e') && this.links(owner).some((l) => l.crossed));
  }

  /** The wiring of `owner`'s pylons, live or not. */
  private links(owner: Owner): Link[] {
    const list = this.nodes(owner);
    const out = this.wiring(list);
    const key = (a: CuNode, c: CuNode): string => (a.id < c.id ? `${a.id}:${c.id}` : `${c.id}:${a.id}`);
    const seen = new Set(out.map(([a, c]) => key(a, c)));
    const add = (a: CuNode, c: CuNode): void => { if (!seen.has(key(a, c))) { seen.add(key(a, c)); out.push([a, c]); } };
    if (this.focus(owner, 'grid')) {
      for (const p of list) {
        const near = list.filter((o) => o !== p).sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y)).slice(0, GRID_LINKS);
        for (const o of near) add(p, o);
      }
    }
    const cross = this.up(owner, 'e');
    // Cross-chain also wires them in the order they went up, the robot last: the wiring a player can make cross on purpose.
    if (cross) {
      const order = [...list].sort((a, c) => (a.id || Infinity) - (c.id || Infinity));
      for (let i = 1; i < order.length; i++) add(order[i - 1], order[i]);
    }
    const links = out.map(([a, c]): Link => ({ a, c, crossed: false }));
    if (cross) {
      for (let i = 0; i < links.length; i++) {
        for (let j = i + 1; j < links.length; j++) if (this.crossing(links[i], links[j])) links[i].crossed = links[j].crossed = true;
      }
    }
    return links;
  }

  /** Where two links cross (sharing an end is not crossing), or null. */
  private crossing(p: Link, q: Link): Pt | null {
    if (p.a.id === q.a.id || p.a.id === q.c.id || p.c.id === q.a.id || p.c.id === q.c.id) return null;
    const rx = p.c.x - p.a.x, ry = p.c.y - p.a.y, sx = q.c.x - q.a.x, sy = q.c.y - q.a.y;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 0.001) return null;
    const u = ((q.a.x - p.a.x) * sy - (q.a.y - p.a.y) * sx) / den;
    const v = ((q.a.x - p.a.x) * ry - (q.a.y - p.a.y) * rx) / den;
    return u > 0 && u < 1 && v > 0 && v < 1 ? { x: p.a.x + rx * u, y: p.a.y + ry * u } : null;
  }

  /** The links that are hot right now: Chain's, then (Cross-chain) only the crossed ones for a while longer. */
  private liveLinks(owner: Owner): Link[] {
    if (this.chaining(owner)) return this.links(owner);
    if (this.now >= this.side(owner).chainUntil + CROSS_EXTRA_MS || !this.up(owner, 'e')) return [];
    return this.links(owner).filter((l) => l.crossed);
  }

  /** Electromagnet: lightning from the robot to every launched pylon while it moves. */
  private tethers(owner: Owner): Link[] {
    const f = this.fighter(owner);
    const list = this.mine(owner).filter((p) => p.tether);
    if (!list.length || !this.alive(f)) return [];
    const a: CuNode = { id: HEAD_ID, x: f.x, y: f.y, cap: this.mastered(owner) ? HEAD_CAP : 0, pylon: null };
    return list.map((p) => ({ a, c: { id: p.id, x: p.x, y: p.y, cap: PYLON_CAP, pylon: p }, crossed: false }));
  }

  /** What a link does to someone standing at (x, y), 0 if it misses them. */
  private linkDmg(owner: Owner, l: Link, x: number, y: number, bodyR: number): number {
    const reach = bodyR + (l.crossed ? CROSS_WIDTH : CHAIN_WIDTH);
    if (this.segDist(x, y, l.a.x, l.a.y, l.c.x, l.c.y) > reach
      && this.segDist(x, y, l.a.x, l.a.y - l.a.cap, l.c.x, l.c.y - l.c.cap) > reach) return 0;
    return (l.crossed ? CROSS_DMG : CHAIN_DMG) * Math.max(this.boost(owner, l.a), this.boost(owner, l.c));
  }

  private tickChains(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (now < s.chainTickAt) continue;
      const wired = this.liveLinks(owner);
      const links = [...wired, ...this.tethers(owner)];
      if (!links.length) continue;
      s.chainTickAt = now + CHAIN_TICK_MS;
      let zapped = false;
      for (const e of this.targetsOf(owner)) {
        // Several links at once count as the strongest of them.
        const dmg = links.reduce((m, l) => Math.max(m, this.linkDmg(owner, l, e.x, e.y, this.bodyR(e))), 0);
        if (!dmg) continue;
        if (this.simulates(owner)) {
          this.hurt(owner, e, dmg, e.x, e.y, true);
          this.slow(e, this.focus(owner, 'bankshot') ? BANKSHOT_SLOW : CHAIN_SLOW, CHAIN_TICK_MS + CHAIN_SLOW_LINGER_MS);
          this.stat(owner, 'chainHits');
        }
        zapped = true;
      }
      if (zapped) this.sfx(owner, 'zap', this.fighter(owner).x, 1.6 + Math.random() * 0.3, 0.25);
      if (wired.length && now >= s.stormAt && this.up(owner, 'click') && this.simulates(owner)) {
        s.stormAt = now + MK2_STORM_MS;
        this.stormTick(owner, wired);
      }
    }
  }

  /** Mk2: a small storm round every wired pylon. One bite a tick, however many storms overlap. */
  private stormTick(owner: Owner, wired: Link[]): void {
    const r = splashOf(this.fighter(owner), MK2_STORM_R);
    const ends = this.endsOf(wired);
    for (const e of this.targetsOf(owner)) {
      let best = 0;
      for (const n of ends) if (Math.hypot(n.x - e.x, n.y - e.y) <= r + this.bodyR(e) * 0.5) best = Math.max(best, MK2_STORM_DMG * this.boost(owner, n));
      if (best) this.hurt(owner, e, best, e.x, e.y, true);
    }
  }

  private endsOf(links: Link[]): CuNode[] {
    const by = new Map<number, CuNode>();
    for (const l of links) { by.set(l.a.id, l.a); by.set(l.c.id, l.c); }
    return [...by.values()];
  }

  private tickOverload(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.headDoomAt || now < s.headDoomAt) continue;
      s.headDoomAt = 0;
      const head = this.headNode(owner);
      if (!head) continue;
      this.bolts.push({ owner, x: head.x, y: head.y, born: now, seed: 77 });
      this.blast(owner, head.x, head.y, OVERLOAD_R, OVERLOAD_DMG * this.boost(owner, head), true);
      this.layField(owner, head.x, head.y);
      this.flare(owner);
      this.sfx(owner, 'thunder', head.x, 1.1, 0.45);
    }
    for (const p of [...this.pylons]) {
      if (!p.doomAt || now < p.doomAt) continue;
      this.bolts.push({ owner: p.owner, x: p.x, y: p.y, born: now, seed: p.id * 13 });
      this.sfx(p.owner, 'thunder', p.x, 1.1, 0.45);
      // Both sims strike it on the same schedule; only the owner's deals the damage.
      this.destroyPylon(p, 'overload');
    }
  }

  /** Online: the owner sends where its moving or hurt pylons are, a few times a second. */
  private tickSync(): void {
    if (!this.online) return;
    const now = this.now;
    if (now < this.syncAt) return;
    this.syncAt = now + SYNC_MS;
    const dirty = this.pylons.filter((p) => p.owner === 'player' && p.dirty);
    if (!dirty.length) return;
    const r = (v: number): number => Math.round(v);
    const body = dirty.slice(0, 14).map((p) => {
      p.dirty = this.speedOf(p) > 0;
      return `${p.id},${r(p.x)},${r(p.y)},${r(p.vx)},${r(p.vy)},${r(p.hp)}`;
    }).join(';');
    this.api.broadcast(`cpr-ps:${body}`);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const pg = this.pylonGfx!;
    const fg = this.fxGfx!;
    const hg = this.hudGfx!;
    gg.clear();
    pg.clear();
    fg.clear();
    hg.clear();
    const now = this.now;
    const t = this.t;
    const b = this.api.bounds;

    for (const w of this.wrecks) drawPylonWreck(gg, this.col(w.owner), w.x, w.y, Math.min(1, (2400 - (now - w.born)) / 600), w.seed);

    for (const fl of this.fields) drawField(gg, this.col(fl.owner), fl.x, fl.y, fl.r, t, fl.seed, Math.min(1, (now - fl.born) / 200, (fl.until - now) / 600));

    const liveLinks = new Set<Pylon>();
    for (const owner of BOTH) {
      const col = this.col(owner);
      const wired = this.liveLinks(owner);
      const end = this.side(owner).chainUntil;
      for (const l of wired) {
        const fade = Math.min(1, (end + (l.crossed ? CROSS_EXTRA_MS : 0) - now) / 200);
        drawChainLink(fg, l.a.x, l.a.y - l.a.cap, l.c.x, l.c.y - l.c.cap, t, l.a.id + l.c.id, fade, col, l.crossed);
      }
      for (let i = 0; i < wired.length; i++) {
        for (let j = i + 1; j < wired.length; j++) {
          // On the wires as drawn, cap to cap.
          const lift = (l: Link): Link => ({ ...l, a: { ...l.a, y: l.a.y - l.a.cap }, c: { ...l.c, y: l.c.y - l.c.cap } });
          const at = wired[i].crossed && wired[j].crossed ? this.crossing(lift(wired[i]), lift(wired[j])) : null;
          if (at) drawCrossKnot(fg, col, at.x, at.y, t, Math.min(1, (end + CROSS_EXTRA_MS - now) / 200));
        }
      }
      const storm = this.up(owner, 'click') ? splashOf(this.fighter(owner), MK2_STORM_R) : 0;
      for (const n of this.endsOf(wired)) {
        if (n.pylon) liveLinks.add(n.pylon);
        if (storm) drawMiniStorm(gg, col, n.x, n.y, storm, t, n.id * 0.37, 1);
      }
      for (const l of this.tethers(owner)) drawChainLink(fg, l.a.x, l.a.y - l.a.cap, l.c.x, l.c.y - l.c.cap, t, l.c.id + 50, 0.9, col);
    }

    // Back to front so lower pylons overlap higher ones.
    const sorted = [...this.pylons].sort((a, c) => a.y - c.y);
    for (const p of sorted) {
      const view: PylonView = {
        x: p.x, y: p.y, t, seed: p.seed,
        hpFrac: Math.max(0, Math.min(1, p.hp / (p.maxHp ?? PYLON_HP))),
        hit: Math.max(0, 1 - (now - p.hitAt) / 180),
        charged: this.charged(p) ? 1 : 0,
        born: Math.min(1, (now - p.born) / DROP_MS),
        doomed: p.doomAt ? Phaser.Math.Clamp(1 - (p.doomAt - now) / OVERLOAD_DELAY_MS, 0, 1) : 0,
        live: liveLinks.has(p),
        mk2: this.up(p.owner, 'click'),
        boosted: this.landed(p) && this.inField(p.owner, p.x, p.y),
      };
      drawPylon(pg, gg, this.col(p.owner), view);
      if (p.doomAt) drawSkyBolt(fg, p.x, p.y, b.top - 20, view.doomed, 0, p.id, this.col(p.owner));
    }

    for (const pu of this.pulses) drawPulse(fg, pu.x, pu.y, pu.ang, pu.r, PULSE_HALF, t, pu.done ? Math.max(0, 1 - (now - pu.born) / 900) : 1, this.col(pu.owner));
    for (const a of this.arcs) drawArc(fg, a.ax, a.ay, a.bx, a.by - PYLON_CAP, t, 1 - (now - a.born) / 260, this.col(a.owner));
    for (const bo of this.bolts) drawSkyBolt(fg, bo.x, bo.y, b.top - 20, 1, Math.max(0.01, (now - bo.born) / 320), bo.seed, this.col(bo.owner));
    for (const s of this.shocks) drawShock(fg, s.x, s.y, s.r, (now - s.born) / s.ms, s.seed, s.big, this.col(s.owner));
    for (const owner of BOTH) {
      const s = this.side(owner);
      const head = s.headDoomAt ? this.headNode(owner) : null;
      if (head) drawSkyBolt(fg, head.x, head.y, b.top - 20, Phaser.Math.Clamp(1 - (s.headDoomAt - now) / OVERLOAD_DELAY_MS, 0, 1), 0, 77, this.col(owner));
      const from = s.spark && this.nodeById(owner, s.spark.at);
      if (!s.spark || !from) continue;
      const shot = this.aimSpark(owner, from, s.spark.ang);
      drawSparkBeam(fg, this.col(owner), from.x, from.y, s.spark.ang, Math.hypot(shot.x - from.x, shot.y - from.y), t, !!shot.to, Math.max(0, s.spark.until - now) / SPARK_WAIT_MS);
    }
    for (const k of this.strikes) drawSparkStrike(fg, this.col(k.owner), k.ax, k.ay, k.bx, k.by, (now - k.born) / 360, k.seed, k.caught);
    for (const [f, until] of this.stuns) {
      if (this.alive(f) && until > now) drawStunSparks(fg, f.x, f.y, t, Math.min(1, (until - now) / 200));
    }

    // The player's placement ghost.
    if (this.isCu('player') && this.alive(this.api.player)) {
      const ptr = this.api.pointer;
      const ready = this.api.player.getCooldownRatio(COPPER_ID.pylon) >= 1;
      if (!this.sides.player.spark) {
        drawPlaceGhost(hg, this.pcol, ptr.worldX, ptr.worldY, ready);
        const old = this.oldest('player');
        if (old) drawNextToGo(hg, this.pcol, old.x, old.y, t);
      }
    }
    const bars = this.barGfx!;
    bars.clear();
    if (this.charging('player')) {
      this.api.abilityBars.forEach((bar, i) => {
        if (bar.abilityId !== COPPER_ID.overload && bar.fill?.visible && bar.maxWidth) drawCardCurrent(bars, this.pcol, bar.fill.x, bar.fill.y - bar.fill.height / 2, bar.maxWidth, bar.fill.height, t, i);
      });
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { const g = f as Fighter | null; av.update(delta, g?.x ?? 0, g?.y ?? 0, 0); continue; }
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(this.mastered(owner));
      if (av instanceof CopperAvatar) av.mk2 = this.up(owner, 'click');
      const ch = this.chaining(owner) || this.charging(owner);
      av.setHold(ch ? 'charge' : null, ang);
      if (av instanceof CopperAvatar) av.charging = ch ? 1 : 0;
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    const tg = this.nearestTarget(owner, f.x, f.y);
    return tg ? Math.atan2(tg.y - f.y, tg.x - f.x) : f.facingAngle;
  }

  private nearestTarget(owner: Owner, x: number, y: number): Fighter | null {
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const f of this.targetsOf(owner)) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isCu('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey, masteryKey } = this.api;
    // One pylon per click.
    const down = pointer.leftButtonDown();
    if (down && !this.ptrWas) {
      // While the beam is lit the click is its trigger.
      if (!this.sides.player.spark) p.castAbility(COPPER_ID.pylon, ctx());
      else if (Date.now() >= p.disarmedUntil && !this.stunned(p)) this.strike('player');
    }
    this.ptrWas = down;
    if (just(eKey)) p.castAbility(COPPER_ID.chain, ctx());
    if (just(rKey)) p.castAbility(COPPER_ID.emp, ctx());
    if (just(fKey)) p.castAbility(COPPER_ID.short, ctx());
    if (just(qKey)) p.castAbility(COPPER_ID.overload, ctx());
    if (this.hasSpark('player') && just(masteryKey) && (Date.now() < Math.max(p.disarmedUntil, p.silencedUntil) || !this.doSpark('player'))) Sfx.play('ui-denied', { volume: 0.3 });
  }

  private speedMult(owner: Owner): number {
    const f = this.fighter(owner);
    return this.alive(f) ? f.copperSlowMult * (this.charging(owner) ? STEP_SPEED : 1) : 1;
  }
  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    return !!p && this.stunned(p);
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === COPPER_ID.chain && time < s.chainUntil) return Math.max(0, s.chainUntil - time) / this.chainMs('player');
    if (abilityId === COPPER_SPARK_ID && this.isCu('player')) return s.spark ? Math.max(0, s.spark.until - time) / SPARK_WAIT_MS : Phaser.Math.Clamp(1 - (s.sparkReadyAt - time) / SPARK_CD_MS, 0, 1);
    return null;
  }

  /** A purge wipes enemy pylons inside the circle (no death blast). */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    for (const p of [...this.pylons]) {
      if (p.owner === exceptOwner || Math.hypot(p.x - x, p.y - y) > radius + PYLON_R) continue;
      report?.(p.x, p.y);
      this.destroyPylon(p, 'silent');
      n++;
    }
    return n;
  }

  /**
   * Splice's Graft: enemy pylons in the circle become the caster's (fresh id on the caster's side,
   * any Overload doom or charge cleared); the caster's own pylons are grafted (more health, and
   * their ram / death / Short Circuit / Overload blasts hit harder).
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    for (const p of [...this.pylons]) {
      if (Math.hypot(p.x - x, p.y - y) > radius + PYLON_R) continue;
      if (p.owner !== caster) {
        if (!dryRun) {
          p.owner = caster;
          p.id = this.side(caster).nextId++;
          p.doomAt = 0;
          p.chargedUntil = 0;
          p.slot = null;
          p.tether = false;
          p.rammed = new Set();
          p.dirty = true;
        }
        report?.(p.x, p.y, true);
        n++;
      } else if (dryRun) {
        if (graftStacks(p) >= GRAFT_MAX_STACKS) continue;
        report?.(p.x, p.y, false);
        n++;
      } else if (graftBoost(p)) {
        p.maxHp = (p.maxHp ?? PYLON_HP) * GRAFT_HP_MULT;
        p.hp *= GRAFT_HP_MULT;
        p.dirty = true;
        report?.(p.x, p.y, false);
        n++;
      }
    }
    return n;
  }

  /** Online pseudo-casts: anything `cpr-`. Pylon ones describe the sender's own pylons — our `npc` side. */
  replayNet(id: string): boolean {
    if (!id.startsWith('cpr-')) return false;
    const [head, ...rest] = id.split(':');
    const me = this.api.player;
    const n = (i: number): number => Number(rest[i]) || 0;
    switch (head) {
      case 'cpr-ln': {
        const p = this.findPylon('npc', n(0));
        if (!p) break;
        p.x = this.mirrorX(n(1)); p.y = n(2);
        p.vx = -Phaser.Math.Clamp(n(3), -2000, 2000);
        p.vy = Phaser.Math.Clamp(n(4), -2000, 2000);
        p.chargedUntil = this.now + CHARGED_MIN_MS;
        p.rammed = new Set();
        p.bounces = 0;
        p.tether = this.up('npc', 'r');
        this.bolts.push({ owner: 'npc', x: p.x, y: p.y, born: this.now, seed: p.id });
        break;
      }
      case 'cpr-dx': {
        const p = this.findPylon('npc', n(0));
        if (p) this.destroyPylon(p, 'death');
        break;
      }
      case 'cpr-ps': {
        for (const rec of (rest[0] ?? '').split(';')) {
          const v = rec.split(',').map(Number);
          const p = this.findPylon('npc', v[0]);
          if (!p || v.length < 6) continue;
          p.x = this.mirrorX(v[1]); p.y = v[2]; p.vx = -v[3]; p.vy = v[4]; p.hp = v[5];
        }
        break;
      }
      case 'cpr-arc': {
        const p = this.findPylon('npc', n(2));
        if (p) this.arcs.push({ owner: 'npc', ax: this.mirrorX(n(0)), ay: n(1), bx: p.x, by: p.y, born: this.now });
        break;
      }
      case 'cpr-rm': {
        const p = this.findPylon('npc', n(0));
        if (p) this.destroyPylon(p, 'silent');
        break;
      }
      case 'cpr-ls':
        this.lightSpark('npc', n(0), Math.PI - n(1));
        break;
      case 'cpr-lz': {
        const sp = this.sides.npc.spark;
        const from = sp && this.nodeById('npc', sp.at);
        if (!sp || !from) break;
        sp.ang = Math.PI - n(0);
        const to = n(1);
        const next = to >= 0 && to !== sp.at ? this.nodeById('npc', to) : null;
        const at = next ?? { x: from.x + Math.cos(sp.ang) * SPARK_REACH, y: from.y + Math.sin(sp.ang) * SPARK_REACH };
        this.showStrike('npc', from, at.x, at.y, !!next);
        if (to < 0) this.endSpark('npc');
        else this.passSpark(sp, next ? next.id : sp.at);
        break;
      }
      case 'cpr-st':
        if (me) this.stun(me, Phaser.Math.Clamp(n(0), 0, 3000));
        break;
      case 'cpr-sl':
        if (me) this.slow(me, Phaser.Math.Clamp(n(0) / 100, 0, 0.9), Phaser.Math.Clamp(n(1), 0, 3000));
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), each read owner-side and side-effect free:
  //   Pylon → Chain: `npcPylonSpot` mirrors an existing pylon across the target, so the new link
  //     runs straight through them; `npcChainHits` says a link already crosses them → E.
  //   Pylon → Pulse: `npcPulseAim` finds an aim whose wave launches a pylon into the target (or,
  //     failing that, a direct hit that stuns them and arcs a pylon at them) → R.
  //   Pylon → Short Circuit / Overload: `npcPylonsNear` counts pylons in blast range of them → F / Q.
  //   Chain → Pulse: a target slowed in the chain is the easiest one to ram.
  //   Chain → landing: a target already on a wire has the next pylon dropped on their head.
  // With upgrades and mastery:
  //   Pylon → Cross-chain: `npcPylonSpot` mirrors the *last* pylon placed, so the newest wire crosses the others on them.
  //   Chain → Restart: `npcRestartNow` holds Short Circuit for the last moments of a Chain that is still biting.
  //   Pylon → Electromagnet: `npcMagnetAim` sends the wave at them when it would spread 2+ pylons round them.
  //   Super-static → pylons: `npcFieldSpot` plants in a field beside them; the mastered robot walks into its own field
  //     (`npcChargeSpot`) while it has cooldowns to run down and health to pay with.
  //   Pylon → Living Spark: `npcSparkReady` wants 3+ pylons to pass it between; `botStrike` pulls the trigger.

  /** Whether a link of the npc's wiring (live or not) touches `f` right now. */
  npcChainHits(f: Fighter): boolean {
    const reach = this.bodyR(f) + CHAIN_WIDTH;
    return this.links('npc').some(({ a, c }) => this.segDist(f.x, f.y, a.x, a.y, c.x, c.y) <= reach);
  }

  /** How many of the npc's landed pylons are within `r` of `f`. */
  npcPylonsNear(f: Fighter, r: number): number {
    return this.mine('npc').filter((p) => this.landed(p) && Math.hypot(p.x - f.x, p.y - f.y) <= r + this.bodyR(f) * 0.5).length;
  }

  /** Where the next pylon should go so the wiring crosses `f`: the nearest pylon mirrored across them. */
  npcPylonSpot(f: Fighter): Pt {
    const list = this.mine('npc');
    let best: Pylon | null = null;
    let bd = Infinity;
    for (const p of list) {
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (this.up('npc', 'e') && list.length >= 2) {
      const last = list.reduce((a, c) => (c.id > a.id ? c : a));
      const d = Math.hypot(last.x - f.x, last.y - f.y);
      if (d > 30 && d < 260) { best = last; bd = d; }
    }
    if (!best || bd > 260) {
      // Start a pair beside them.
      const n = this.api.npc;
      const a = Math.atan2(f.y - n.y, f.x - n.x) + Math.PI / 2;
      return this.clamp(f.x + Math.cos(a) * 70, f.y + Math.sin(a) * 70, PYLON_R + 6);
    }
    const dx = f.x - best.x;
    const dy = f.y - best.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const far = Math.max(60, Math.min(140, d));
    return this.clamp(f.x + (dx / d) * far, f.y + (dy / d) * far, PYLON_R + 6);
  }

  /** Restart: Chain is about to run out while a hot link is on `f`. */
  npcRestartNow(f: Fighter): boolean {
    const left = this.side('npc').chainUntil - this.now;
    return this.up('npc', 'f') && left > 0 && left < 700 && this.liveLinks('npc').some((l) => this.linkDmg('npc', l, f.x, f.y, this.bodyR(f)) > 0);
  }

  /** Electromagnet: the wave would spread two or more pylons round `f`. */
  npcMagnetAim(f: Fighter): Pt | null {
    const n = this.api.npc;
    if (!this.up('npc', 'r') || Math.hypot(f.x - n.x, f.y - n.y) > PULSE_RANGE - 40) return null;
    return this.planSlots('npc', Math.atan2(f.y - n.y, f.x - n.x)).size >= 2 ? { x: f.x, y: f.y } : null;
  }

  /** Super-static: an empty field of the npc's near enough to `f` for a pylon in it to matter. */
  npcFieldSpot(f: Fighter): Pt | null {
    const fl = this.fields.find((o) => o.owner === 'npc' && o.until - this.now > 1800 && Math.hypot(o.x - f.x, o.y - f.y) < 200
      && !this.mine('npc').some((p) => Math.hypot(p.x - o.x, p.y - o.y) <= o.r));
    return fl ? { x: fl.x, y: fl.y } : null;
  }

  /** Mastery: a field worth standing in: near, with cooldowns to run down and health to spare. */
  npcChargeSpot(): Pt | null {
    const n = this.api.npc;
    if (!this.mastered('npc') || n.hp < n.maxHp * 0.45) return null;
    const waiting = [COPPER_ID.chain, COPPER_ID.emp, COPPER_ID.short].filter((id) => n.getCooldownRatio(id) < 0.8).length;
    if (!waiting) return null;
    const fl = this.fields.filter((o) => o.owner === 'npc' && o.until - this.now > 1200).sort((a, c) => Math.hypot(a.x - n.x, a.y - n.y) - Math.hypot(c.x - n.x, c.y - n.y))[0];
    return fl && Math.hypot(fl.x - n.x, fl.y - n.y) < 260 ? { x: fl.x, y: fl.y } : null;
  }

  npcSparkReady(f: Fighter): boolean {
    const s = this.side('npc');
    return this.hasSpark('npc') && !s.spark && this.now >= s.sparkReadyAt && this.mine('npc').filter((p) => this.landed(p)).length >= 3 && this.npcPylonsNear(f, 320) >= 1;
  }

  /** An aim for the pulse that sends a pylon through `f`, else one that hits them directly (with a pylon to arc). */
  npcPulseAim(f: Fighter): Pt | null {
    const n = this.api.npc;
    const pylons = this.mine('npc').filter((p) => this.landed(p));
    if (!pylons.length) return null;
    const slide = LAUNCH_SPEED / this.friction('npc');
    for (const p of pylons) {
      const d = Math.hypot(p.x - n.x, p.y - n.y);
      if (d > PULSE_RANGE - 20 || d < 10) continue;
      const ux = (p.x - n.x) / d;
      const uy = (p.y - n.y) / d;
      const ex = p.x + ux * slide;
      const ey = p.y + uy * slide;
      // The target must be further along than the pylon, not between caster and pylon (the wave would stop on them).
      const along = (f.x - p.x) * ux + (f.y - p.y) * uy;
      if (along <= 0) continue;
      if (this.segDist(f.x, f.y, p.x, p.y, ex, ey) <= PYLON_R + this.bodyR(f)) return { x: p.x, y: p.y };
    }
    if (Math.hypot(f.x - n.x, f.y - n.y) < PULSE_RANGE - 40) return { x: f.x, y: f.y };
    return null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const self = b.self;
    const tgt = b.target;
    const count = this.mine('npc').length;

    if (!b.skipSpecials) {
      // Overload: enough pylons round them to be worth losing the field.
      if (self.getCooldownRatio(COPPER_ID.overload) >= 1 && (this.npcPylonsNear(tgt, OVERLOAD_R) >= 2 || (count >= 4 && this.npcPylonsNear(tgt, OVERLOAD_R) >= 1))) {
        const c = cast(COPPER_ID.overload);
        if (c) return c;
      }
      // Chain: a link already crosses them.
      if (self.getCooldownRatio(COPPER_ID.chain) >= 1 && !this.chaining('npc') && count >= 2 && this.npcChainHits(tgt)) {
        const c = cast(COPPER_ID.chain);
        if (c) return c;
      }
      if (this.npcRestartNow(tgt)) {
        const c = cast(COPPER_ID.short);
        if (c) return c;
      }
      if (this.npcSparkReady(tgt) && Date.now() >= Math.max(self.silencedUntil, self.disarmedUntil) && this.doSpark('npc')) return COPPER_SPARK_ID;
      // Pulse: launch a pylon into them (best while they are slowed in the chain), or stun-and-arc.
      if (self.getCooldownRatio(COPPER_ID.emp) >= 1) {
        const aim = this.npcMagnetAim(tgt) ?? this.npcPulseAim(tgt);
        if (aim) {
          const c = cast(COPPER_ID.emp, aim.x, aim.y);
          if (c) return c;
        }
      }
      // Short Circuit: pylons standing next to them.
      if (self.getCooldownRatio(COPPER_ID.short) >= 1 && this.npcPylonsNear(tgt, SHORT_R) >= 1
        && !(this.up('npc', 'f') && this.chaining('npc'))) {
        const c = cast(COPPER_ID.short);
        if (c) return c;
      }
    }

    // Plant: on the far side of the target from a pylon, so the wiring runs through them.
    // With a wire already on them, straight onto their head. At the limit, only to bring the field to where they are.
    if ((count < MAX_PYLONS || this.npcPylonsNear(tgt, 220) < 2) && !this.sides.npc.spark && self.getCooldownRatio(COPPER_ID.pylon) >= 1) {
      const spot = this.npcFieldSpot(tgt) ?? (count >= 2 && this.npcChainHits(tgt) ? { x: tgt.x, y: tgt.y } : this.npcPylonSpot(tgt));
      const c = cast(COPPER_ID.pylon, spot.x, spot.y);
      if (c) return c;
    }

    const charge = this.npcChargeSpot();
    if (charge) { b.moveToward(charge.x, charge.y, 24); return null; }
    // Keep a middle distance: close enough to pulse, out of their reach.
    if (b.dist > 320) b.moveToward(tgt.x, tgt.y, 260);
    else if (b.dist < 150) {
      const a = Math.atan2(self.y - tgt.y, self.x - tgt.x);
      b.moveToward(self.x + Math.cos(a) * 120, self.y + Math.sin(a) * 120, 10);
    }
    return null;
  }
}
