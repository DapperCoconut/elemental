import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { sandElement } from '../sand';
import { TimeFx } from './TimeVisuals';
import { TIME_ERAS, TIME_ERA_COUNT, TIME_ID, erasUnlocked, eraProgress, type TimeEraId } from '../../data/TimeEras';
import * as PlayerData from '../../data/PlayerData';
import {
  ERA_INK, TimeEraAvatar, drawBomb, drawBubble, drawLaserMark, drawStopOverlay, drawTimingRing, drawToxin,
  drawWave, drawWaveCharge, eraTones,
} from './TimeEraVisuals';
import { TimeArsenal } from './TimeArsenal';

const BOTH: Owner[] = ['player', 'npc'];

export const TIME_ELEMENT_ID = 'sand';
export { TIME_ID };

/** What `ArenaScene.registerKits()` lays on top of the shared adapter for this kit. */
export interface TimeExtras {
  /** Time Mastery is on for the player. */
  masteryOn(): boolean;
  /** …for the opponent (a Nightmare bot, or the remote player online). */
  npcMasteryOn(): boolean;
  addMasteryStat(key: string, amount: number): void;
  /** The mastery ability the opponent's loadout binds over `slot`, or null. */
  npcMasteryBind(slot: string): string | null;
}

// ── R: Time Bubble ────────────────────────────────────────────────────────────
const BUBBLE_R = 100;
const BUBBLE_MAX_R = 160;
const BUBBLE_LIFE_MS = 18000;
const BUBBLE_MAX = 3;
const BLUE_SLOW = 0.5;
const BLUE_PROJ = 1 / 3;
const YELLOW_HASTE = 1.5;
const YELLOW_PROJ = 3;
const BUBBLE_CD_RATE = 0.5;
/** Medieval's bubbles hit harder; a hexed foe feels any bubble harder still. */
const MEDIEVAL_STRENGTH = 1.35;
const HEX_STRENGTH = 1.6;
const AURA_R = 72;
const AURA_MS = 6000;
const AURA_BLUE_SLOW = 0.75;
const AURA_BLUE_PROJ = 0.2;

// ── F: Anomaly ────────────────────────────────────────────────────────────────
const CUSP_MS = 2000;
const ARC_DMG = 12;
const ARC_SPEED = 520;
const ARC_RANGE = 440;
const ARC_HALF = 40;
const CUSP_DMG = 18;
const CUSP_SPEED = 780;
const CUSP_RANGE = 580;
const CUSP_HALF = 12;
const REWIND_MS = 2000;
const BUBBLE_KNOCK = 70;

// ── Time Toxin ────────────────────────────────────────────────────────────────
const TOX_BASE = 2;
const TOX_GROW = 1;
const TOX_MS = 5000;
const TOX_IVL = 1000;
const BLUE_TOX_DRAIN = 3;
const YELLOW_TOX_RATE = 2;
const RED_TOX_MULT = 1.5;

// ── Q: Full Stop ──────────────────────────────────────────────────────────────
const STOP_MS = 8000;
const STOP_BLAST_DMG = 15;

// ── Focuses ───────────────────────────────────────────────────────────────────
/** Epoch: the bubbles are the weapon. */
const EPOCH_MAX = 5;
const EPOCH_R_MULT = 1.25;
const EPOCH_STRENGTH = 1.25;
/** Five overlapping bubbles stop where three plain ones would: this slow, and this fast. */
const EPOCH_SPEED_FLOOR = 0.125;
const EPOCH_SPEED_CEIL = 3.4;
/** Decay: everything ends in Time Toxin. */
const DECAY_CUSP_MS = 1200;
const DECAY_ARC_TOX_MS = 3000;
const DECAY_TOX_BASE = 4;
const DECAY_BUBBLE_LIFE_MS = 10000;
/** Both of those leave the era's Click and E this much of their damage. */
const FOCUS_WEAPON_MULT = 0.7;
/** Standstill: what a Full Stop holds back lands harder. */
const STANDSTILL_BLAST_DMG = 28;
const STANDSTILL_HELD_MULT = 1.25;

// ── Evolution ─────────────────────────────────────────────────────────────────
const XP_FLUSH_MS = 2000;
const ERA_SWAP_CD = 600;
const ERA_SYNC_MS = 4000;

// ── Mastery: Reputation Repair (passive) ──────────────────────────────────────
const REPAIR_THRESHOLD = 75;
const REPAIR_WINDOW_MS = 2000;
const REPAIR_REWIND_MS = 3000;
const REPAIR_COOLDOWN_MS = 20000;

// ── Mastery: Time Bomb (bindable) ─────────────────────────────────────────────
const BOMB_ID = 'time-bomb';
const BOMB_SPEED = 430;
const BOMB_RANGE = 560;
const BOMB_STICK_RADIUS = 26;
const BOMB_BODY_RADIUS = 13;
const BOMB_BASE_DMG = 10;
const BOMB_MAX_DMG = 50;
const BOMB_RAMP_MS = 30000;
const BOMB_AOE_RADIUS = 72;
const BOMB_ARM_MS = 1400;
const BOMB_RING_START_R = 130;
const BOMB_PERFECT_TOL = 12;
const BOMB_PERFECT_MULT = 1.5;
const BOMB_COOLDOWN_MS = 14000;

export type BubbleKind = 'blue' | 'yellow';
export interface Pt { x: number; y: number }
export interface Bubble {
  id: number; owner: Owner; x: number; y: number; r: number; kind: BubbleKind;
  born: number; until: number; focus: number; flipAt: number;
  /** A knock in progress: glide to (tx, ty). */
  tx: number; ty: number;
}
interface Aura { owner: Owner; kind: BubbleKind; until: number; born: number }
interface Toxin { by: Owner; left: number; ivl: number; nextIn: number; ticks: number; total: number }
interface Mark { by: Owner; until: number }
interface LaserMark { by: Owner; kind: 'purple' | 'red'; until: number }
interface Wave {
  owner: Owner; x: number; y: number; ang: number; cusp: boolean; travelled: number; range: number;
  hit: Set<Fighter>; hitBubbles: Set<number>; live: boolean;
}
interface Snap { x: number; y: number; t: number; hp: number }
interface Yank { vx: number; vy: number; until: number }
interface Stop {
  owner: Owner; start: number; until: number;
  frozen: Map<Projectile, { vx: number; vy: number }>;
  pending: { t: Fighter; dmg: number; x: number; y: number; aoe: boolean }[];
}
interface Bomb {
  owner: Owner; phase: 'flight' | 'stuck' | 'armed'; x: number; y: number; vx: number; vy: number;
  travelled: number; stuckAt: number; armedAt: number; ox: number; oy: number; victim: Fighter | null;
}
interface Side {
  era: number;
  nextBubbleId: number;
  fChargeStart: number | null;
  pendingCusp: boolean | null;
  aura: Aura | null;
  lastEraSwap: number;
  ptrWasDown: boolean;
  bomb: Bomb | null;
  bombLastCastAt: number;
  // Bot bookkeeping.
  botHoldF: { until: number; x: number; y: number } | null;
}
function makeSide(): Side {
  return {
    era: 0, nextBubbleId: 1, fChargeStart: null, pendingCusp: null, aura: null, lastEraSwap: -99999,
    ptrWasDown: false, bomb: null, bombLastCastAt: -BOMB_COOLDOWN_MS, botHoldF: null,
  };
}

/**
 * Time (element id `sand`) — revamped 2026-12-14 into an evolving element on the kit registry.
 *
 * - Evolution: damage dealt as Time is banked in `PlayerData.timeEvolution` and unlocks the next
 *   era (`data/TimeEras.ts`). Space steps through the eras reached; a new unlock switches to it.
 *   Each era has its own body colour, headwear and weapon, and a stopwatch on its back.
 * - Click / E: the era's weapon and heavy attack, run by `TimeArsenal`.
 * - R, Time Bubble: blue bubbles slow the enemy, their cooldowns and their shots. Yellow ones
 *   (flipped by Anomaly) haste you, your cooldowns and your shots.
 * - F, Anomaly: hold to charge an arc; at 2s it sharpens into a cusp. Arcs rewind whoever they hit
 *   2s and flip/knock bubbles; cusps apply Time Toxin and burst bubbles into a personal aura.
 * - Q, Full Stop: 8s where the enemy is frozen; you act, but nothing you do moves or lands until
 *   time resumes. Then every bubble explodes and leaves Time Toxin.
 * - Mastery (carried over): Reputation Repair (passive) and Time Bomb (bindable).
 *
 * Online: the Time player's own sim decides every hit (`simulates`). Casts replay through the
 * normal relay; the rest rides `tmx-` pseudo-casts: `era:i` (era in hand), `fk:c` (the next F is
 * a cusp), `st:ms` / `kb:vx:vy:ms` / `rw` (stun, knockback, rewind — applied by the victim to its
 * own body), `tx:ms:ivl` (toxin shown on you), `bs:id` / `bb:id` / `bk:id:x:y` / `bm:id:x:y` /
 * `bg:id:r` (a bubble flipped, burst, knocked, moved, grown), `rb:x:y` (repair bubble), and the
 * arsenal's own `tmx-a*` (see `TimeArsenal`).
 */
export class TimeKit implements KitModule {
  readonly id = TIME_ELEMENT_ID;
  readonly api: KitArenaApi & TimeExtras;
  readonly arsenal: TimeArsenal;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  private fxBy: Record<Owner, TimeFx | null> = { player: null, npc: null };

  groundGfx: Phaser.GameObjects.Graphics | null = null;
  bodyGfx: Phaser.GameObjects.Graphics | null = null;
  airGfx: Phaser.GameObjects.Graphics | null = null;
  uiGfx: Phaser.GameObjects.Graphics | null = null;
  private overlayGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  bubbles: Bubble[] = [];
  private waves: Wave[] = [];
  private toxins = new Map<Fighter, Toxin>();
  private hexes = new Map<Fighter, Mark>();
  private lasers = new Map<Fighter, LaserMark>();
  private stuns = new Map<Fighter, { until: number; by: Owner }>();
  private yanks = new Map<Fighter, Yank>();
  private history = new Map<Fighter, Snap[]>();
  private projMults = new Map<Projectile, number>();
  private stop: Stop | null = null;
  private historyAt = 0;
  t = 0;

  // Evolution.
  private xpBank = 0;
  private xpPending = 0;
  private xpFlushAt = 0;
  private unlocked = 1;
  private eraSyncAt = 0;
  private barsMode = '';

  // Mastery passive ledger.
  private repairHits: { at: number; amount: number }[] = [];
  private repairLastFiredAt = -REPAIR_COOLDOWN_MS;
  private lastPlayerHp = -1;

  constructor(api: KitArenaApi & TimeExtras) {
    this.api = api;
    this.arsenal = new TimeArsenal(this);
    // The first match runs on a fresh kit with no reset() before it.
    this.loadEvolution();
    // Leaving the arena mid-fight still banks what was dealt since the last flush.
    api.scene.events.on('shutdown', () => this.bankXpQuietly());
  }

  private bankXpQuietly(): void {
    if (this.xpPending <= 0) return;
    const add = this.xpPending;
    this.xpPending = 0;
    this.xpBank += add;
    if (this.isTime('player')) this.api.addMasteryStat('eraDamage', Math.round(add));
    const n = erasUnlocked(this.xpBank);
    if (n > this.unlocked) { this.unlocked = n; this.sides.player.era = n - 1; }
    PlayerData.saveTimeEvolution(add, this.sides.player.era);
  }

  // ── Small helpers (the arsenal uses these too) ─────────────────────────────

  get now(): number { return this.api.scene.time.now; }
  side(owner: Owner): Side { return this.sides[owner]; }
  fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  owns(f: Fighter): boolean { return !f.netGhost; }
  get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  mx(x: number): number { return this.api.width - x; }
  ma(a: number): number { return Math.PI - a; }
  send(id: string): void { if (this.online) this.api.broadcast(id); }

  isTime(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === TIME_ELEMENT_ID : this.api.npcElementId === TIME_ELEMENT_ID;
  }

  /** This sim decides `owner`'s hits: always our own; the npc's only when it is a local bot. */
  simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  /** Which side a body fights for (null for anyone neither duellist owns). */
  sideOf(f: Fighter): Owner | null {
    if (f === this.api.player) return 'player';
    if (f === this.api.npc && !this.api.isInvasion) return 'npc';
    if (this.api.isInvasion && f !== this.api.player) return 'npc';
    return null;
  }

  eraOf(owner: Owner): TimeEraId { return TIME_ERAS[this.side(owner).era].id; }

  gfx(owner: Owner): TimeFx {
    let fx = this.fxBy[owner];
    if (!fx) { fx = new TimeFx(this.api.scene, (c) => this.api.color(owner, c)); this.fxBy[owner] = fx; }
    return fx;
  }

  col(owner: Owner): (base: number) => number { return (base) => this.api.color(owner, base); }
  tones(owner: Owner) { return eraTones(this.side(owner).era); }

  sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  shake(owner: Owner, ms: number, k: number): void {
    if (owner === 'player' || !this.api.isInvasion) this.api.scene.cameras.main.shake(ms, k);
  }

  aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  aimAngle(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
  }

  nearest(list: Fighter[], x: number, y: number, max = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = max;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  clamp(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const u = l2 > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (ax + dx * u), py - (ay + dy * u));
  }

  angDiff(a: number, b: number): number {
    let d = a - b;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return d;
  }

  stat(owner: Owner, key: string, n = 1): void {
    if (owner === 'player' && this.isTime('player')) this.api.addMasteryStat(key, n);
  }

  avatarOf(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }

  // ── Damage, stun, knockback ────────────────────────────────────────────────

  /**
   * Every hit Time's own sim decides. Held in the caster's own Full Stop and delivered when time
   * resumes. Banks evolution damage for the player. Returns what landed (0 while held).
   */
  hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    if (this.stop && this.stop.owner === owner) {
      this.stop.pending.push({ t, dmg: base, x, y, aoe });
      return 0;
    }
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(base)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe, dot });
    const landed = Math.max(0, t.lastIncomingDamage);
    if (landed > 0 && owner === 'player' && this.isTime('player')) this.xpPending += landed;
    return landed;
  }

  private focus(owner: Owner, name: 'epoch' | 'decay' | 'standstill'): boolean {
    return this.api.hasFocus(owner, `sand-${name}`);
  }
  private cuspMs(owner: Owner): number { return this.focus(owner, 'decay') ? DECAY_CUSP_MS : CUSP_MS; }
  private toxBase(owner: Owner): number { return this.focus(owner, 'decay') ? DECAY_TOX_BASE : TOX_BASE; }
  private weaponMult(owner: Owner): number {
    return this.focus(owner, 'epoch') || this.focus(owner, 'decay') ? FOCUS_WEAPON_MULT : 1;
  }
  /** Blue and yellow mean opposite things, so a focus's one hue must not reach the bubbles. */
  private bubbleTint(owner: Owner): (c: number) => number {
    const f = this.focus(owner, 'epoch') || this.focus(owner, 'decay') || this.focus(owner, 'standstill');
    return f ? (c) => c : this.col(owner);
  }

  /** A hit from the era's Click or E, as a focus leaves it. */
  weaponHurt(owner: Owner, t: Fighter, base: number, x: number, y: number): number {
    return this.hurt(owner, t, base * this.weaponMult(owner), x, y);
  }
  weaponBlast(owner: Owner, x: number, y: number, r: number, dmg: number, except?: Fighter): Fighter[] {
    return this.blast(owner, x, y, r, dmg * this.weaponMult(owner), except);
  }

  /** A blast radius as this side's splash charms make it. `blast` takes it already scaled. */
  splash(owner: Owner, r: number): number { return splashOf(this.fighter(owner), r); }

  /** Hit every foe of `owner` within `r` of (x, y). Returns the bodies it reached. */
  blast(owner: Owner, x: number, y: number, r: number, dmg: number, except?: Fighter): Fighter[] {
    const hit: Fighter[] = [];
    for (const t of this.targetsOf(owner)) {
      if (t === except) continue;
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t) * 0.5) continue;
      this.hurt(owner, t, dmg, x, y, true);
      hit.push(t);
    }
    if (this.simulates(owner)) this.api.notifyAoe(x, y, r, owner, dmg);
    return hit;
  }

  stun(f: Fighter, ms: number, by: Owner): void {
    if (ms <= 0 || f.unstoppable) return;
    if (f.netGhost) {
      if (by === 'player' && f === this.api.npc) this.send(`tmx-st:${Math.round(ms)}`);
      return;
    }
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    const cur = this.stuns.get(f);
    this.stuns.set(f, { until: Math.max(cur?.until ?? 0, this.now + ms), by });
  }

  isStunned(f: Fighter): boolean {
    const s = this.stuns.get(f);
    return (!!s && this.now < s.until) || f.earthStunnedUntil > this.now || f.stunnedUntil > Date.now();
  }

  knock(f: Fighter, vx: number, vy: number, ms: number, by: Owner): void {
    if (f.unstoppable) return;
    if (f.netGhost) {
      if (by === 'player' && f === this.api.npc) this.send(`tmx-kb:${Math.round(-vx)}:${Math.round(vy)}:${Math.round(ms)}`);
      return;
    }
    this.yanks.set(f, { vx, vy, until: this.now + ms });
  }

  /** Send a body `ms` back along its own history. */
  rewind(f: Fighter, by: Owner, ms = REWIND_MS): void {
    if (f.unstoppable || !this.alive(f)) return;
    if (f.netGhost) {
      if (by === 'player' && f === this.api.npc) this.send('tmx-rw');
      return;
    }
    const h = this.history.get(f);
    if (!h || h.length === 0) return;
    const want = this.now - ms;
    let best = h[0];
    for (const s of h) if (Math.abs(s.t - want) < Math.abs(best.t - want)) best = s;
    const fromX = f.x, fromY = f.y;
    const p = this.clamp(best.x, best.y, this.bodyR(f));
    f.setPosition(p.x, p.y);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    this.gfx(by).rewind(fromX, fromY, p.x, p.y, 6, this.tones(by));
    this.sfx(by, 'rewind', p.x, 1.1, 0.6);
  }

  private tickHistory(): void {
    const now = this.now;
    if (now < this.historyAt) return;
    this.historyAt = now + 100;
    const bodies = new Set<Fighter>([this.api.player, ...this.api.enemies]);
    if (this.api.npc && !this.api.isInvasion) bodies.add(this.api.npc);
    for (const f of bodies) {
      if (!this.alive(f)) continue;
      let h = this.history.get(f);
      if (!h) { h = []; this.history.set(f, h); }
      h.push({ x: f.x, y: f.y, t: now, hp: f.hp });
      while (h.length && now - h[0].t > 3300) h.shift();
    }
    for (const f of [...this.history.keys()]) if (!f.active) this.history.delete(f);
  }

  private tickStuns(): void {
    const now = this.now;
    for (const [f, s] of this.stuns) if (!f.active || now >= s.until) this.stuns.delete(f);
  }

  private tickYanks(dt: number): void {
    const now = this.now;
    for (const [f, y] of this.yanks) {
      if (!f.active || now >= y.until) { this.yanks.delete(f); continue; }
      if (f === this.api.player) continue; // the player's is a ridden velocity
      const p = this.clamp(f.x + y.vx * dt, f.y + y.vy * dt, this.bodyR(f));
      f.setPosition(p.x, p.y);
    }
  }

  // ── Marks: hex, lasers ─────────────────────────────────────────────────────

  hex(f: Fighter, by: Owner, ms: number): void {
    const cur = this.hexes.get(f);
    this.hexes.set(f, { by, until: Math.max(cur?.until ?? 0, this.now + ms) });
  }

  isHexedBy(f: Fighter, by: Owner): boolean {
    const h = this.hexes.get(f);
    return !!h && h.by === by && this.now < h.until;
  }

  laser(f: Fighter, by: Owner, kind: 'purple' | 'red', ms: number): void {
    const cur = this.lasers.get(f);
    if (cur && cur.kind === 'red' && kind === 'purple' && cur.until > this.now) {
      cur.until = Math.max(cur.until, this.now + ms * 0.5);
      return;
    }
    this.lasers.set(f, { by, kind, until: Math.max(cur?.until ?? 0, this.now + ms) });
  }

  private laserOn(f: Fighter): LaserMark | null {
    const l = this.lasers.get(f);
    return l && this.now < l.until ? l : null;
  }

  // ── R: Time Bubble ─────────────────────────────────────────────────────────

  doR(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const p = this.clamp(tx, ty, 30);
    this.spawnBubble(owner, p.x, p.y, 'blue');
    const av = this.avatarOf(owner);
    if (av) av.play('flex');
  }

  spawnBubble(owner: Owner, x: number, y: number, kind: BubbleKind, baseR = BUBBLE_R): Bubble {
    const s = this.side(owner);
    const epoch = this.focus(owner, 'epoch');
    const r = splashOf(this.fighter(owner), baseR * (epoch ? EPOCH_R_MULT : 1));
    const mine = this.bubbles.filter((b) => b.owner === owner);
    if (mine.length >= (epoch ? EPOCH_MAX : BUBBLE_MAX)) this.removeBubble(mine[0], false);
    const b: Bubble = {
      id: s.nextBubbleId++, owner, x, y, r, kind, born: this.now, until: this.now + (this.focus(owner, 'decay') ? DECAY_BUBBLE_LIFE_MS : BUBBLE_LIFE_MS),
      focus: 0, flipAt: -99999, tx: x, ty: y,
    };
    this.bubbles.push(b);
    this.gfx(owner).ring(x, y, 10, r, kind === 'blue' ? ERA_INK.blue : ERA_INK.yellow, 360, 3, 3);
    this.sfx(owner, 'bubble', x, 0.7, 0.55);
    this.sfx(owner, 'clock-tick', x, 0.9, 0.4);
    return b;
  }

  bubbleById(owner: Owner, id: number): Bubble | undefined {
    return this.bubbles.find((b) => b.owner === owner && b.id === id);
  }

  removeBubble(b: Bubble, pop = true): void {
    const i = this.bubbles.indexOf(b);
    if (i < 0) return;
    this.bubbles.splice(i, 1);
    if (pop) this.gfx(b.owner).ring(b.x, b.y, b.r * 0.6, b.r * 1.2, b.kind === 'blue' ? ERA_INK.blue : ERA_INK.yellow, 320, 2, 3);
  }

  flipBubble(b: Bubble, relay = true): void {
    b.kind = b.kind === 'blue' ? 'yellow' : 'blue';
    b.flipAt = this.now;
    b.until = Math.max(b.until, this.now + 6000);
    this.gfx(b.owner).ring(b.x, b.y, b.r * 0.4, b.r, b.kind === 'blue' ? ERA_INK.blue : ERA_INK.yellow, 300, 3, 3);
    this.sfx(b.owner, 'time-warp', b.x, b.kind === 'yellow' ? 1.3 : 0.8, 0.5);
    this.stat(b.owner, 'bubbleFlips');
    if (relay && b.owner === 'player') this.send(`tmx-bs:${b.id}`);
  }

  knockBubble(b: Bubble, ang: number, dist: number, relay = true): void {
    const p = this.clamp(b.x + Math.cos(ang) * dist, b.y + Math.sin(ang) * dist, 30);
    b.tx = p.x; b.ty = p.y;
    if (relay && b.owner === 'player') this.send(`tmx-bk:${b.id}:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
  }

  moveBubble(b: Bubble, x: number, y: number, relay = true): void {
    const p = this.clamp(x, y, 30);
    this.gfx(b.owner).rewind(b.x, b.y, p.x, p.y, 3, this.tones(b.owner));
    b.x = b.tx = p.x; b.y = b.ty = p.y;
    b.until = Math.max(b.until, this.now + 4000);
    if (relay && b.owner === 'player') this.send(`tmx-bm:${b.id}:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
  }

  growBubble(b: Bubble, dr: number, relay = true): void {
    const r = Math.min(splashOf(this.fighter(b.owner), BUBBLE_MAX_R), b.r + dr);
    if (r === b.r) return;
    b.r = r;
    if (relay && b.owner === 'player') this.send(`tmx-bg:${b.id}:${Math.round(r)}`);
  }

  /** Burst a bubble into a small copy of itself around its owner (cusps, Cowboy focus, Medieval E). */
  burstBubble(b: Bubble, relay = true): void {
    this.removeBubble(b);
    this.giveAura(b.owner, b.kind);
    this.gfx(b.owner).hands(b.x, b.y, 10, { speed: 160, size: 3, life: 520, depth: 8, tones: this.tones(b.owner) });
    this.sfx(b.owner, 'bubble', b.x, 1.4, 0.7);
    if (relay && b.owner === 'player') this.send(`tmx-bb:${b.id}`);
  }

  giveAura(owner: Owner, kind: BubbleKind): void {
    this.side(owner).aura = { owner, kind, until: this.now + AURA_MS, born: this.now };
    const f = this.fighter(owner);
    if (f) this.gfx(owner).ring(f.x, f.y, 20, AURA_R, kind === 'blue' ? ERA_INK.blue : ERA_INK.yellow, 300, 3, 7);
  }

  private auraOf(owner: Owner): Aura | null {
    const a = this.side(owner).aura;
    if (!a) return null;
    if (this.now >= a.until || !this.isTime(owner)) { this.side(owner).aura = null; return null; }
    return a;
  }

  inside(x: number, y: number, b: Bubble, pad = 0): boolean {
    return Math.hypot(x - b.x, y - b.y) <= b.r + pad;
  }

  /** How hard a bubble of `b.owner` bites on `f`. */
  private strength(b: { owner: Owner }, f: Fighter | null): number {
    let k = 1;
    if (this.eraOf(b.owner) === 'medieval' && this.isTime(b.owner)) k *= MEDIEVAL_STRENGTH;
    if (this.focus(b.owner, 'epoch')) k *= EPOCH_STRENGTH;
    if (f && this.isHexedBy(f, b.owner)) k *= HEX_STRENGTH;
    return k;
  }

  /** Movement multiplier the bubbles and auras put on a body. */
  private bubbleSpeed(f: Fighter): number {
    const s = this.sideOf(f);
    if (!s || !this.alive(f)) return 1;
    let m = 1;
    for (const b of this.bubbles) {
      if (!this.inside(f.x, f.y, b, this.bodyR(f) * 0.4)) continue;
      if (b.kind === 'blue' && b.owner !== s) m *= 1 - Math.min(0.85, BLUE_SLOW * this.strength(b, f));
      else if (b.kind === 'yellow' && b.owner === s && this.isTime(s)) m *= 1 + (YELLOW_HASTE - 1) * this.strength(b, null);
    }
    if (this.focus('player', 'epoch') || this.focus('npc', 'epoch')) m = Phaser.Math.Clamp(m, EPOCH_SPEED_FLOOR, EPOCH_SPEED_CEIL);
    for (const o of BOTH) {
      const a = this.auraOf(o);
      if (!a) continue;
      if (a.kind === 'yellow' && o === s) m *= YELLOW_HASTE;
      else if (a.kind === 'blue' && o !== s) {
        const c = this.fighter(o);
        if (c && Math.hypot(f.x - c.x, f.y - c.y) <= AURA_R + this.bodyR(f)) m *= 1 - AURA_BLUE_SLOW;
      }
    }
    return m;
  }

  /** Speed multiplier for a Time projectile of `owner` at (x, y) — kit shots and shared ones. */
  projMult(owner: Owner, x: number, y: number): number {
    let m = 1;
    for (const b of this.bubbles) {
      if (!this.inside(x, y, b)) continue;
      if (b.kind === 'yellow' && b.owner === owner) m *= YELLOW_PROJ;
      else if (b.kind === 'blue' && b.owner !== owner) m *= Math.pow(BLUE_PROJ, this.strength(b, null));
    }
    for (const o of BOTH) {
      const a = this.auraOf(o);
      if (!a) continue;
      const c = this.fighter(o);
      if (!c || Math.hypot(x - c.x, y - c.y) > AURA_R) continue;
      if (a.kind === 'yellow' && o === owner) m *= YELLOW_PROJ;
      else if (a.kind === 'blue' && o !== owner) m *= AURA_BLUE_PROJ;
    }
    return m;
  }

  /** True while any Full Stop holds the world (every kit shot hangs where it is). */
  frozen(): boolean { return !!this.stop; }

  /** `owner`'s body is held still by someone else's Full Stop. */
  stoppedOut(owner: Owner): boolean { return !!this.stop && this.stop.owner !== owner; }

  /** Is `f` inside a bubble of `owner` of this kind? (Cowboy's slow lock decay, WW spin-up.) */
  inBubble(f: Fighter, owner: Owner | null, kind: BubbleKind): boolean {
    return this.bubbles.some((b) => b.kind === kind && (owner === null || b.owner === owner) && this.inside(f.x, f.y, b, this.bodyR(f) * 0.4));
  }

  /** Is the body of `owner` inside one of its own yellow bubbles (or wearing a yellow aura)? */
  inOwnYellow(owner: Owner): boolean {
    const f = this.fighter(owner);
    if (!f) return false;
    return this.inBubble(f, owner, 'yellow') || this.auraOf(owner)?.kind === 'yellow';
  }

  private tickBubbles(dt: number): void {
    const now = this.now;
    const dms = dt * 1000;
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (!this.stop && now >= b.until) { this.removeBubble(b); continue; }
      if (b.tx !== b.x || b.ty !== b.y) {
        const k = Math.min(1, dt * 8);
        b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k;
        if (Math.hypot(b.tx - b.x, b.ty - b.y) < 0.5) { b.x = b.tx; b.y = b.ty; }
      }
    }
    if (this.stop) return;
    // Cooldowns run at half speed for enemies in blue, 1.5x for Time in yellow.
    const bodies = new Set<Fighter>([this.api.player, ...this.api.enemies]);
    if (this.api.npc && !this.api.isInvasion) bodies.add(this.api.npc);
    for (const f of bodies) {
      if (!this.alive(f) || !this.owns(f)) continue;
      const s = this.sideOf(f);
      if (!s) continue;
      let slow = 0, haste = 0;
      for (const b of this.bubbles) {
        if (!this.inside(f.x, f.y, b, this.bodyR(f) * 0.4)) continue;
        if (b.kind === 'blue' && b.owner !== s) slow = Math.max(slow, BUBBLE_CD_RATE * this.strength(b, f));
        else if (b.kind === 'yellow' && b.owner === s && this.isTime(s)) haste = Math.max(haste, BUBBLE_CD_RATE * this.strength(b, null));
      }
      const a = this.auraOf(s);
      if (a && a.kind === 'yellow') haste = Math.max(haste, BUBBLE_CD_RATE);
      if (slow > 0 && typeof f.delayCooldowns === 'function') f.delayCooldowns(dms * Math.min(0.9, slow));
      if (haste > 0 && typeof f.reduceCooldowns === 'function') f.reduceCooldowns(dms * haste);
      // Husks walk on their own chain: hand them the slow as a field.
      if (this.api.isInvasion && f !== this.api.player) f.timeSlowMult = this.bubbleSpeed(f);
    }
  }

  /** Shared-group shots: scale their speed by the bubbles they are in. */
  private tickSharedProjectiles(): void {
    if (this.stop) return;
    for (const [p] of this.projMults) if (!p.active) this.projMults.delete(p);
    if (this.bubbles.length === 0 && !this.sides.player.aura && !this.sides.npc.aura && this.projMults.size === 0) return;
    for (const child of this.api.projectiles.getChildren()) {
      const p = child as Projectile;
      if (!p.active) continue;
      const body = p.body as Phaser.Physics.Arcade.Body | null;
      if (!body) continue;
      const want = this.projMult(p.isFromPlayer ? 'player' : 'npc', p.x, p.y);
      const had = this.projMults.get(p) ?? 1;
      if (Math.abs(want - had) < 0.001) continue;
      body.velocity.x *= want / had;
      body.velocity.y *= want / had;
      if (want === 1) this.projMults.delete(p); else this.projMults.set(p, want);
    }
  }

  private restoreSharedProjectiles(): void {
    for (const [p, m] of this.projMults) {
      const body = p.body as Phaser.Physics.Arcade.Body | null;
      if (p.active && body && m > 0) { body.velocity.x /= m; body.velocity.y /= m; }
    }
    this.projMults.clear();
  }

  // ── F: Anomaly ─────────────────────────────────────────────────────────────

  /** Start gathering the arc (player key-down, or the bot). */
  beginAnomaly(owner: Owner): void {
    const s = this.side(owner);
    if (s.fChargeStart === null) s.fChargeStart = this.now;
  }

  chargeOf(owner: Owner): number {
    const s = this.side(owner);
    return s.fChargeStart === null ? 0 : Phaser.Math.Clamp((this.now - s.fChargeStart) / this.cuspMs(owner), 0, 1);
  }

  doF(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    let cusp: boolean;
    if (s.pendingCusp !== null) cusp = s.pendingCusp;
    else cusp = s.fChargeStart !== null && this.now - s.fChargeStart >= this.cuspMs(owner);
    s.pendingCusp = null;
    s.fChargeStart = null;
    if (!this.alive(f)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.waves.push({
      owner, x: f.x + Math.cos(ang) * 24, y: f.y + Math.sin(ang) * 24, ang, cusp, travelled: 0,
      range: cusp ? CUSP_RANGE : ARC_RANGE, hit: new Set(), hitBubbles: new Set(), live: this.simulates(owner),
    });
    this.sfx(owner, cusp ? 'space-slash' : 'time-warp', f.x, cusp ? 1.2 : 1, 0.65);
    const av = this.avatarOf(owner);
    if (av) av.play(cusp ? 'punch' : 'sweep', ang);
  }

  private tickWaves(dt: number): void {
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      if (this.frozen()) continue;
      const sp = (w.cusp ? CUSP_SPEED : ARC_SPEED) * this.projMult(w.owner, w.x, w.y);
      const ox = w.x, oy = w.y;
      w.x += Math.cos(w.ang) * sp * dt;
      w.y += Math.sin(w.ang) * sp * dt;
      w.travelled += sp * dt;
      const half = w.cusp ? CUSP_HALF : ARC_HALF;
      // Bodies.
      for (const t of this.targetsOf(w.owner)) {
        if (w.hit.has(t)) continue;
        if (!this.waveTouches(w, ox, oy, t.x, t.y, this.bodyR(t) + half)) continue;
        w.hit.add(t);
        if (w.live) this.waveHit(w, t);
        this.gfx(w.owner).flash(t.x, t.y, 18, 9, this.tones(w.owner));
      }
      // Bubbles (only the caster's sim decides; the replica hears it by relay).
      if (w.live) {
        for (const b of [...this.bubbles]) {
          if (w.hitBubbles.has(b.id)) continue;
          if (b.owner !== w.owner) continue;
          if (!this.waveTouches(w, ox, oy, b.x, b.y, b.r * 0.85 + half)) continue;
          w.hitBubbles.add(b.id);
          if (w.cusp) this.burstBubble(b);
          else { this.flipBubble(b); this.knockBubble(b, w.ang, BUBBLE_KNOCK); }
        }
      }
      if (w.travelled >= w.range || !this.api.bounds.contains(w.x, w.y)) this.waves.splice(i, 1);
    }
  }

  private waveTouches(w: Wave, ox: number, oy: number, x: number, y: number, reach: number): boolean {
    return this.segDist(x, y, ox, oy, w.x, w.y) <= reach;
  }

  private waveHit(w: Wave, t: Fighter): void {
    this.hurt(w.owner, t, w.cusp ? CUSP_DMG : ARC_DMG, t.x, t.y);
    this.rewind(t, w.owner);
    if (w.cusp) this.poison(t, w.owner, TOX_MS, TOX_IVL);
    else if (this.focus(w.owner, 'decay')) this.poison(t, w.owner, DECAY_ARC_TOX_MS, TOX_IVL);
  }

  // ── Time Toxin ─────────────────────────────────────────────────────────────

  poison(t: Fighter, by: Owner, ms: number, ivl: number, relayed = false): void {
    if (!this.alive(t)) return;
    if (!relayed) ms *= t.statusDurMult;
    const cur = this.toxins.get(t);
    if (cur) {
      cur.left = Math.max(cur.left, ms);
      cur.ivl = Math.min(cur.ivl, ivl);
      cur.by = by;
    } else {
      this.toxins.set(t, { by, left: ms, ivl, nextIn: ivl, ticks: 0, total: 0 });
    }
    if (t.netGhost && by === 'player' && t === this.api.npc) this.send(`tmx-tx:${Math.round(ms)}:${Math.round(ivl)}`);
  }

  private tickToxins(dt: number): void {
    if (this.stop) return;
    const dms = dt * 1000;
    for (const [t, x] of this.toxins) {
      if (!this.alive(t)) { this.toxins.delete(t); continue; }
      const blue = this.inBubble(t, x.by, 'blue');
      const yellow = this.inBubble(t, x.by, 'yellow');
      const mark = this.laserOn(t);
      if (!mark) x.left -= dms * (blue ? BLUE_TOX_DRAIN : 1);
      x.nextIn -= dms * (yellow ? YELLOW_TOX_RATE : 1);
      while (x.nextIn <= 0 && x.left > 0) {
        x.nextIn += x.ivl;
        const dmg = (this.toxBase(x.by) + TOX_GROW * x.ticks) * (mark?.kind === 'red' ? RED_TOX_MULT : 1);
        x.ticks++;
        if (this.simulates(x.by)) {
          this.hurt(x.by, t, dmg, t.x, t.y, false, true);
          this.stat(x.by, 'toxinTicks');
        }
        this.gfx(x.by).hands(t.x, t.y - 6, 2, { speed: 40, size: 2.2, life: 420, depth: 9, fall: 10, tones: this.tones(x.by) });
      }
      if (x.left <= 0) this.toxins.delete(t);
    }
    // Statuses shown to the local player.
    const me = this.api.player;
    const tx = this.toxins.get(me);
    this.api.setStatusIndicator('time-toxin', tx ? {
      name: 'Time Toxin', emoji: '☠️', color: ERA_INK.toxin, priority: 108, count: this.toxBase(tx.by) + TOX_GROW * tx.ticks, suffix: '/tick',
      description: 'Each tick hits harder than the last. A yellow bubble ticks it twice as often; a blue one burns it out 3x faster.',
    } : null);
    const lm = this.laserOn(me);
    this.api.setStatusIndicator('time-laser', lm ? {
      name: lm.kind === 'red' ? 'Red Laser' : 'Purple Laser', emoji: '🔆', color: lm.kind === 'red' ? 0xff3355 : 0xb050ff,
      until: lm.until, priority: 109,
      description: lm.kind === 'red' ? 'Your damage over time does not run out and hits 50% harder.' : 'Your damage over time does not run out.',
    } : null);
  }

  // ── Q: Full Stop ───────────────────────────────────────────────────────────

  doQ(owner: Owner, _tx: number, _ty: number, forced = false): void {
    const f = this.fighter(owner);
    if (!this.alive(f) || this.stop) return;
    void forced;
    this.stop = { owner, start: this.now, until: this.now + STOP_MS, frozen: new Map(), pending: [] };
    // The victims: every body of the other side that this sim owns is held for the full stop.
    for (const t of this.targetsOf(owner)) {
      if (!this.owns(t)) continue;
      t.applyDisarm(STOP_MS);
      t.stunnedUntil = Math.max(t.stunnedUntil, Date.now() + STOP_MS);
      if (t !== this.api.player) t.earthStunnedUntil = Math.max(t.earthStunnedUntil, this.now + STOP_MS);
    }
    const av = this.avatarOf(owner);
    if (av) av.play('raise');
    this.gfx(owner).sunstop(f.x, f.y, 170, 12, this.tones(owner));
    this.sfx(owner, 'time-halt', f.x, 0.8, 1);
    this.sfx(owner, 'clock-tick', f.x, 0.5, 0.8);
    this.shake(owner, 280, 0.006);
  }

  /** Subterfuge's borrowed Time ult. */
  forceFullStop(owner: Owner): void { this.doQ(owner, 0, 0, true); }

  private tickStop(): void {
    const st = this.stop;
    if (!st) return;
    const now = this.now;
    // Every shot of the stopped side hangs in the air (new ones too).
    for (const child of this.api.projectiles.getChildren()) {
      const p = child as Projectile;
      if (!p.active) continue;
      const pOwner: Owner = p.isFromPlayer ? 'player' : 'npc';
      if (pOwner === st.owner) continue;
      const body = p.body as Phaser.Physics.Arcade.Body | null;
      if (!body) continue;
      if (!st.frozen.has(p)) st.frozen.set(p, { vx: body.velocity.x, vy: body.velocity.y });
      body.setVelocity(0, 0);
    }
    for (const t of this.targetsOf(st.owner)) {
      if (this.owns(t)) (t.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
    if (st.owner === 'player') {
      this.api.setStatusIndicator('time-stop', {
        name: 'Full Stop', emoji: '⏸️', color: 0xcccccc, until: st.until, priority: 110,
        description: 'Time is stopped. Nothing you do moves or lands until it resumes — then every bubble explodes.',
      });
    }
    if (now < st.until) return;
    this.resume();
  }

  private resume(): void {
    const st = this.stop;
    if (!st) return;
    this.stop = null;
    if (st.owner === 'player') this.api.setStatusIndicator('time-stop', null);
    for (const [p, v] of st.frozen) {
      const body = p.body as Phaser.Physics.Arcade.Body | null;
      if (p.active && body) body.setVelocity(v.vx, v.vy);
    }
    // Everything held lands at once.
    const still = this.focus(st.owner, 'standstill');
    for (const h of st.pending) this.hurt(st.owner, h.t, h.dmg * (still ? STANDSTILL_HELD_MULT : 1), h.x, h.y, h.aoe);
    // And every bubble goes off.
    const fx = this.gfx(st.owner);
    for (const b of this.bubbles.filter((x) => x.owner === st.owner)) {
      const hit = this.blast(st.owner, b.x, b.y, b.r, still ? STANDSTILL_BLAST_DMG : STOP_BLAST_DMG);
      for (const t of hit) {
        if (!this.simulates(st.owner)) continue;
        if (b.kind === 'yellow') this.poison(t, st.owner, 5000, 500);
        else this.poison(t, st.owner, 10000, 1000);
        this.stat(st.owner, 'stopBlasts');
      }
      fx.detonate(b.x, b.y, b.r, { tones: this.tones(st.owner), shells: 3, smoke: 2, duration: 520 });
      fx.ring(b.x, b.y, b.r * 0.3, b.r * 1.3, b.kind === 'blue' ? ERA_INK.blue : ERA_INK.yellow, 480, 5, 9);
      this.removeBubble(b, false);
    }
    const f = this.fighter(st.owner);
    if (f) this.sfx(st.owner, 'explosion-medium', f.x, 0.9, 0.8);
    this.shake(st.owner, 260, 0.009);
  }

  // ── Evolution ──────────────────────────────────────────────────────────────

  private loadEvolution(): void {
    const ev = PlayerData.getTimeEvolution();
    this.xpBank = ev.xp;
    this.xpPending = 0;
    this.unlocked = erasUnlocked(ev.xp);
    this.sides.player.era = Phaser.Math.Clamp(ev.selected, 0, this.unlocked - 1);
  }

  private flushXp(): void {
    if (this.xpPending <= 0 || this.now < this.xpFlushAt) return;
    this.xpFlushAt = this.now + XP_FLUSH_MS;
    const add = this.xpPending;
    this.xpPending = 0;
    this.xpBank += add;
    this.stat('player', 'eraDamage', Math.round(add));
    const n = erasUnlocked(this.xpBank);
    if (n > this.unlocked) {
      this.unlocked = n;
      this.setEra('player', n - 1, true);
    }
    PlayerData.saveTimeEvolution(add, this.sides.player.era);
  }

  /** Switch `owner` into era `i` (a cosmetic + weapon swap; the arsenal clears the old era's kit). */
  setEra(owner: Owner, i: number, fanfare = false, relay = true): void {
    const s = this.side(owner);
    i = Phaser.Math.Clamp(Math.round(i), 0, TIME_ERA_COUNT - 1);
    if (s.era === i) return;
    this.arsenal.leaveEra(owner);
    s.era = i;
    this.arsenal.enterEra(owner);
    this.barsMode = '';
    const av = this.avatarOf(owner);
    if (av instanceof TimeEraAvatar) av.setEra(i);
    const f = this.fighter(owner);
    if (f && this.isTime(owner)) {
      const fx = this.gfx(owner);
      fx.ring(f.x, f.y, 10, fanfare ? 140 : 70, eraTones(i).lit, fanfare ? 620 : 360, fanfare ? 5 : 3, 9);
      fx.hands(f.x, f.y, fanfare ? 12 : 5, { speed: 140, size: 3, life: 520, depth: 9, tones: eraTones(i) });
      this.sfx(owner, fanfare ? 'level-up' : 'clock-tick', f.x, 1, fanfare ? 0.7 : 0.5);
      if (av) av.play(fanfare ? 'raise' : 'flex');
    }
    if (owner === 'player') {
      if (relay) this.send(`tmx-era:${i}`);
      PlayerData.saveTimeEvolution(0, i);
    }
  }

  /** Space: the next era already reached (wrapping). */
  cycleEra(): void {
    const s = this.side('player');
    if (this.now - s.lastEraSwap < ERA_SWAP_CD || this.unlocked <= 1) return;
    if (this.arsenal.busy('player')) return;
    s.lastEraSwap = this.now;
    this.setEra('player', (s.era + 1) % this.unlocked);
  }

  private showEraStatus(): void {
    if (!this.isTime('player')) { this.api.setStatusIndicator('time-era', null); return; }
    const era = TIME_ERAS[this.sides.player.era];
    const total = this.xpBank + this.xpPending;
    const n = erasUnlocked(total);
    const next = n < TIME_ERA_COUNT ? TIME_ERAS[n].name : null;
    this.api.setStatusIndicator('time-era', {
      name: `${era.name} Era`, emoji: '⏱️', color: era.tones.mid, priority: 100,
      count: next ? Math.floor(eraProgress(total) * 100) : n, suffix: next ? '%' : '/11',
      description: next
        ? `Damage you deal fills toward the ${next} era (${Math.floor(eraProgress(total) * 100)}%). Space steps through the ${this.unlocked} eras you have reached.`
        : 'Every era reached. Space steps through all eleven.',
    });
  }

  // ── Mastery: Reputation Repair (passive) ───────────────────────────────────

  private masteryFor(owner: Owner): boolean {
    return this.isTime(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn());
  }

  private tickRepair(): void {
    const me = this.api.player;
    if (!this.masteryFor('player') || !this.alive(me)) {
      this.repairHits = [];
      this.lastPlayerHp = me?.hp ?? -1;
      this.api.setStatusIndicator('time-repair', null);
      return;
    }
    const now = this.now;
    if (this.lastPlayerHp >= 0 && me.hp < this.lastPlayerHp) this.repairHits.push({ at: now, amount: this.lastPlayerHp - me.hp });
    this.lastPlayerHp = me.hp;
    while (this.repairHits.length && this.repairHits[0].at < now - REPAIR_WINDOW_MS) this.repairHits.shift();
    const ready = now - this.repairLastFiredAt >= REPAIR_COOLDOWN_MS;
    const total = this.repairHits.reduce((s, h) => s + h.amount, 0);
    this.api.setStatusIndicator('time-repair', ready ? {
      name: 'Reputation Repair', emoji: '⏪', color: 0xffdd44, priority: 107, count: Math.round(total), suffix: `/${REPAIR_THRESHOLD}`,
      description: 'Take more than 75 damage inside two seconds and the last three seconds are undone — health, position and all.',
    } : {
      name: 'Reputation Repair', emoji: '⏪', color: 0x88aaff, priority: 107, until: this.repairLastFiredAt + REPAIR_COOLDOWN_MS,
      description: 'Your rewind has been spent. Once it recovers, the next 75 damage inside two seconds is undone.',
    });
    if (ready && total > REPAIR_THRESHOLD) this.fireRepair();
  }

  private fireRepair(): void {
    const me = this.api.player;
    const h = this.history.get(me);
    if (!h || h.length === 0) return;
    const want = this.now - REPAIR_REWIND_MS;
    let snap = h[0];
    for (const s of h) if (Math.abs(s.t - want) < Math.abs(snap.t - want)) snap = s;
    const fromX = me.x, fromY = me.y;
    this.repairLastFiredAt = this.now;
    this.repairHits = [];
    if (snap.hp > me.hp) me.heal(Math.round(snap.hp - me.hp));
    this.lastPlayerHp = me.hp;
    const p = this.clamp(snap.x, snap.y, this.bodyR(me));
    me.setPosition(p.x, p.y);
    (me.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    // The ground you are hauled back off comes up as a blue bubble.
    const at = this.clamp(fromX, fromY, 30);
    this.spawnBubble('player', at.x, at.y, 'blue', BUBBLE_R * 0.8);
    this.send(`tmx-rb:${Math.round(this.mx(at.x))}:${Math.round(at.y)}`);
    this.playerAvatar?.play('raise');
    const fx = this.gfx('player');
    fx.rewind(fromX, fromY, p.x, p.y, 6, this.tones('player'));
    fx.sunstop(p.x, p.y, 110, 12, this.tones('player'));
    this.api.scene.cameras.main.shake(200, 0.005);
  }

  // ── Mastery: Time Bomb (bindable) ──────────────────────────────────────────

  bombSlotFor(owner: Owner): string | null {
    if (!this.masteryFor(owner)) return null;
    for (const s of ['e', 'r', 'f', 'q']) {
      const bind = owner === 'player' ? this.api.masteryBind(s) : this.api.npcMasteryBind(s);
      if (bind === BOMB_ID) return s;
    }
    return null;
  }

  private bombDamage(b: Bomb): number {
    if (b.phase === 'flight') return BOMB_BASE_DMG;
    const k = Phaser.Math.Clamp((this.now - b.stuckAt) / BOMB_RAMP_MS, 0, 1);
    return Math.round(BOMB_BASE_DMG + (BOMB_MAX_DMG - BOMB_BASE_DMG) * k);
  }

  private bombRing(b: Bomb): number {
    const k = Phaser.Math.Clamp((this.now - b.armedAt) / BOMB_ARM_MS, 0, 1);
    return BOMB_RING_START_R + (BOMB_BODY_RADIUS - BOMB_RING_START_R) * k;
  }

  private bombOnBeat(b: Bomb): boolean {
    return b.phase === 'armed' && Math.abs(this.bombRing(b) - BOMB_BODY_RADIUS) <= BOMB_PERFECT_TOL;
  }

  /** One press of the bomb key: throw, arm, or detonate. */
  pressBomb(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const b = s.bomb;
    if (b) {
      if (b.phase === 'flight') return;
      if (b.phase === 'stuck') {
        this.armBomb(owner);
        if (owner === 'player') this.api.broadcast('time-bomb-arm');
        return;
      }
      const beat = this.bombOnBeat(b);
      this.detonateBomb(owner, beat);
      return;
    }
    if (this.now - s.bombLastCastAt < BOMB_COOLDOWN_MS) return;
    s.bombLastCastAt = this.now;
    this.throwBomb(owner, tx, ty);
    if (owner === 'player') this.api.broadcast('time-bomb');
  }

  /** Online replay entry points (`NpcMasteryReplay`). */
  replayBomb(kind: 'throw' | 'arm' | 'boom' | 'beat', tx: number, ty: number): void {
    const s = this.side('npc');
    if (kind === 'throw') { s.bomb = null; this.throwBomb('npc', tx, ty); return; }
    if (kind === 'arm') { if (s.bomb && s.bomb.phase === 'stuck') this.armBomb('npc'); return; }
    if (s.bomb) this.detonateBomb('npc', kind === 'beat', false);
  }

  private throwBomb(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.side(owner).bomb = {
      owner, phase: 'flight', x: f.x + Math.cos(ang) * 20, y: f.y + Math.sin(ang) * 20,
      vx: Math.cos(ang) * BOMB_SPEED, vy: Math.sin(ang) * BOMB_SPEED, travelled: 0, stuckAt: this.now, armedAt: 0,
      ox: 0, oy: 0, victim: null,
    };
    this.avatarOf(owner)?.play('punch', ang);
    this.sfx(owner, 'grenade-throw', f.x, 1, 0.6);
  }

  private armBomb(owner: Owner): void {
    const b = this.side(owner).bomb;
    if (!b) return;
    b.phase = 'armed';
    b.armedAt = this.now;
    this.avatarOf(owner)?.play('flex');
    this.gfx(owner).ring(b.x, b.y, BOMB_RING_START_R, BOMB_RING_START_R + 20, 0xffffff, 260, 2, 12);
    this.sfx(owner, 'clock-tick', b.x, 1.4, 0.7);
  }

  private tickBombs(dt: number): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const b = s.bomb;
      if (!b) continue;
      if (b.phase === 'flight') {
        if (this.frozen()) continue;
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.travelled += BOMB_SPEED * dt;
        const v = this.nearest(this.targetsOf(owner), b.x, b.y, BOMB_STICK_RADIUS + 10);
        if (v) {
          b.phase = 'stuck'; b.stuckAt = this.now; b.victim = v;
          const a = Math.atan2(b.y - v.y, b.x - v.x);
          b.ox = Math.cos(a) * 14; b.oy = Math.sin(a) * 14 - 6;
          this.gfx(owner).flash(b.x, b.y, 16, 11, this.tones(owner));
          this.sfx(owner, 'trap-snap', b.x, 1.2, 0.6);
        } else if (b.travelled >= BOMB_RANGE) {
          s.bomb = null;
          continue;
        }
      } else {
        const v = b.victim;
        if (!this.alive(v)) { s.bomb = null; continue; }
        b.x = v.x + b.ox; b.y = v.y + b.oy;
        if (b.phase === 'armed' && this.now - b.armedAt >= BOMB_ARM_MS) { this.detonateBomb(owner, false); continue; }
        if (owner === 'npc' && v === this.api.player) {
          this.api.setStatusIndicator('time-bomb', {
            name: 'Time Bomb', emoji: '⏱️', color: 0xff4422, priority: 108, count: this.bombDamage(b), suffix: ' dmg',
            description: 'A time bomb is strapped to you. The longer it rides, the harder it hits when it goes off.',
          });
        }
      }
    }
    if (!this.sides.npc.bomb) this.api.setStatusIndicator('time-bomb', null);
  }

  private detonateBomb(owner: Owner, onBeat: boolean, relay = true): void {
    const s = this.side(owner);
    const b = s.bomb;
    if (!b) return;
    const dmg = Math.round(this.bombDamage(b) * (onBeat ? BOMB_PERFECT_MULT : 1));
    this.blast(owner, b.x, b.y, splashOf(this.fighter(owner), BOMB_AOE_RADIUS), dmg);
    const fx = this.gfx(owner);
    fx.detonate(b.x, b.y, splashOf(this.fighter(owner), BOMB_AOE_RADIUS), { tones: this.tones(owner), shells: 3, smoke: 2, duration: 520 });
    if (onBeat) fx.ring(b.x, b.y, BOMB_BODY_RADIUS, splashOf(this.fighter(owner), BOMB_AOE_RADIUS) * 1.5, 0xffffff, 420, 5, 13);
    this.sfx(owner, 'explosion-medium', b.x, onBeat ? 1.2 : 1, 0.8);
    this.shake(owner, 180, 0.007);
    s.bomb = null;
    if (relay && owner === 'player') this.api.broadcast(onBeat ? 'time-bomb-boom-perfect' : 'time-bomb-boom');
  }

  private bombRatio(owner: Owner): number {
    const s = this.side(owner);
    if (s.bomb) return 1;
    return Math.min(1, (this.now - s.bombLastCastAt) / BOMB_COOLDOWN_MS);
  }

  // ── Click / E (the arsenal does the work) ──────────────────────────────────

  doClick(owner: Owner, tx: number, ty: number): void {
    if (!this.alive(this.fighter(owner))) return;
    this.arsenal.click(owner, tx, ty);
  }

  doE(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.arsenal.heavy(owner, tx, ty);
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    this.bankXpQuietly();
    this.restoreSharedProjectiles();
    if (this.stop) {
      for (const [p, v] of this.stop.frozen) {
        const body = p.body as Phaser.Physics.Arcade.Body | null;
        if (p.active && body) body.setVelocity(v.vx, v.vy);
      }
    }
    this.arsenal.reset();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.bubbles = [];
    this.waves = [];
    this.toxins.clear();
    this.hexes.clear();
    this.lasers.clear();
    this.stuns.clear();
    this.yanks.clear();
    this.history.clear();
    this.stop = null;
    this.historyAt = 0;
    this.t = 0;
    this.barsMode = '';
    this.repairHits = [];
    this.repairLastFiredAt = -REPAIR_COOLDOWN_MS;
    this.lastPlayerHp = -1;
    this.eraSyncAt = 0;
    this.fxBy = { player: null, npc: null };
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
    this.loadEvolution();
    this.npcEraChosen = false;
  }

  private npcEraChosen = false;

  /** A bot picks an era by difficulty; a remote player's arrives by relay. */
  private chooseNpcEra(): void {
    if (this.npcEraChosen || !this.isTime('npc')) return;
    this.npcEraChosen = true;
    if (this.api.isOnline) return;
    const top = Math.min(TIME_ERA_COUNT - 1, 3 + this.api.npcLevel * 2);
    this.sides.npc.era = Phaser.Math.Between(0, top);
    this.arsenal.enterEra('npc');
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.bodyGfx, this.airGfx, this.uiGfx, this.overlayGfx]) g?.destroy();
    this.groundGfx = this.bodyGfx = this.airGfx = this.uiGfx = this.overlayGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(9.6);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(10.2);
    if (!this.overlayGfx) this.overlayGfx = scene.add.graphics().setDepth(8.8).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene)
      ?? new TimeEraAvatar(this.api.scene, this.col(owner), this.side(owner).era);
  }

  private ensureAvatars(): void {
    if (this.isTime('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isTime('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isTime('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isTime('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatarOf(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      const ang = this.aimAngle(owner);
      av.setFacing(ang);
      av.setMastered(this.masteryFor(owner));
      if (av instanceof TimeEraAvatar) {
        av.setEra(this.side(owner).era);
        av.setFrozen(this.stoppedOut(owner));
        av.setHidden(this.arsenal.hidden(owner));
      }
      const hold = this.side(owner).fChargeStart !== null ? 'charge' : this.arsenal.hold(owner);
      av.setHold(hold, ang);
      const vis = this.alive(f) && !this.arsenal.hidden(owner) ? 1 : 0;
      av.update(delta, f?.x ?? 0, f?.y ?? 0, vis);
    }
  }

  private anyTime(): boolean { return BOTH.some((o) => this.isTime(o)); }

  private idle(): boolean {
    if (this.anyTime()) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.bubbles.length || this.waves.length || this.toxins.size || this.stuns.size || this.yanks.size
      || this.stop || this.arsenal.active() || this.sides.player.bomb || this.sides.npc.bomb);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) {
        this.destroyLayers();
        for (const id of ['time-era', 'time-toxin', 'time-laser', 'time-stop', 'time-repair', 'time-bomb', 'time-drone']) this.api.setStatusIndicator(id, null);
      }
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.chooseNpcEra();
    this.ensureAvatars();
    this.tickHistory();
    this.tickStop();
    this.tickBubbles(dt);
    this.tickSharedProjectiles();
    this.tickWaves(dt);
    this.arsenal.tick(dt);
    this.tickToxins(dt);
    this.tickBombs(dt);
    this.tickStuns();
    this.tickYanks(dt);
    this.tickRepair();
    for (const [f, h] of this.hexes) if (!f.active || this.now >= h.until) this.hexes.delete(f);
    for (const [f, l] of this.lasers) if (!f.active || this.now >= l.until) this.lasers.delete(f);
    for (const o of BOTH) this.auraOf(o);
    if (this.isTime('player')) {
      this.flushXp();
      if (this.online && this.now >= this.eraSyncAt) {
        this.eraSyncAt = this.now + ERA_SYNC_MS;
        this.send(`tmx-era:${this.sides.player.era}`);
      }
    }
    this.showEraStatus();
    this.relabelBars();
    this.draw();
    this.updateAvatars(delta);
  }

  /** The tray: Click and E carry the era's weapon names. */
  private relabelBars(): void {
    if (!this.isTime('player')) { this.barsMode = ''; return; }
    const era = TIME_ERAS[this.sides.player.era];
    const mode = `${era.id}|${this.arsenal.label('player') ?? ''}`;
    if (mode === this.barsMode) return;
    this.barsMode = mode;
    this.api.abilityBars.forEach((bar) => {
      const ab = sandElement.abilities.find((a) => a.id === bar.abilityId);
      if (!ab) return;
      let name = ab.name;
      if (ab.id === TIME_ID.click) name = `${era.click}`;
      if (ab.id === TIME_ID.e) name = this.arsenal.label('player') ?? era.e;
      bar.lbl?.setText(`${ab.displayKey}  ${name}`);
      if (ab.id === TIME_ID.click) bar.desc?.setText(era.clickText);
      if (ab.id === TIME_ID.e) bar.desc?.setText(era.eText);
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx, bg = this.bodyGfx, ag = this.airGfx, ug = this.uiGfx, og = this.overlayGfx;
    if (!gg || !bg || !ag || !ug || !og) return;
    gg.clear(); bg.clear(); ag.clear(); ug.clear(); og.clear();
    const now = this.now;
    const t = this.t;

    for (const b of this.bubbles) {
      const age = (now - b.born) / 300;
      const fade = this.stop ? 1 : Phaser.Math.Clamp((b.until - now) / 800, 0, 1);
      const flip = Phaser.Math.Clamp(1 - (now - b.flipAt) / 400, 0, 1);
      drawBubble(gg, ag, this.bubbleTint(b.owner), b.x, b.y, b.r * Math.min(1, age), b.kind, t, fade, flip, b.focus / 50, this.stop?.owner === b.owner);
    }
    for (const o of BOTH) {
      const a = this.auraOf(o);
      const f = this.fighter(o);
      if (!a || !f || !this.alive(f)) continue;
      const fade = Phaser.Math.Clamp((a.until - now) / 600, 0, 1);
      drawBubble(gg, ag, this.bubbleTint(o), f.x, f.y, AURA_R, a.kind, t, fade, 0, 0, false, true);
    }

    this.arsenal.draw(gg, bg, ag, ug);

    for (const w of this.waves) {
      const k = Phaser.Math.Clamp(w.travelled / w.range, 0, 1);
      drawWave(ag, this.col(w.owner), this.tones(w.owner), w.x, w.y, w.ang, w.cusp, k, t);
    }
    for (const o of BOTH) {
      const s = this.side(o);
      const f = this.fighter(o);
      if (s.fChargeStart === null || !this.alive(f)) continue;
      const av = this.avatarOf(o);
      const hand = av ? av.handPos(1) : { x: f.x, y: f.y };
      drawWaveCharge(ag, this.col(o), this.tones(o), hand.x, hand.y, this.aimAngle(o), this.chargeOf(o), t);
    }

    for (const [f, x] of this.toxins) {
      if (!this.alive(f) || f.forceInvisible) continue;
      drawToxin(ag, f.x, f.y, this.bodyR(f), x.ticks, t);
    }
    for (const [f, l] of this.lasers) {
      if (!this.alive(f) || f.forceInvisible || now >= l.until) continue;
      drawLaserMark(ag, f.x, f.y, this.bodyR(f), l.kind, t);
    }
    for (const [f, h] of this.hexes) {
      if (!this.alive(f) || f.forceInvisible || now >= h.until) continue;
      ag.lineStyle(1.5, ERA_INK.hex, 0.7);
      for (let i = 0; i < 3; i++) {
        const a = t * 2 + (i / 3) * TAU;
        ag.strokeCircle(f.x + Math.cos(a) * (this.bodyR(f) + 6), f.y - 4 + Math.sin(a) * 6, 2.4);
      }
    }

    for (const o of BOTH) {
      const b = this.side(o).bomb;
      if (!b) continue;
      const heat = b.phase === 'flight' ? 0 : Phaser.Math.Clamp((now - b.stuckAt) / BOMB_RAMP_MS, 0, 1);
      drawBomb(ag, this.col(o), b.x, b.y, BOMB_BODY_RADIUS, t, heat);
      if (b.phase === 'armed') drawTimingRing(ug, b.x, b.y, this.bombRing(b), t, this.bombOnBeat(b));
    }

    if (this.stop) {
      const k = Math.min(Phaser.Math.Clamp((now - this.stop.start) / 300, 0, 1), Phaser.Math.Clamp((this.stop.until - now) / 400, 0, 1));
      drawStopOverlay(og, this.api.width, this.api.height, k, (now - this.stop.start) / STOP_MS);
    }
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  claimsSpace(): boolean { return this.isTime('player'); }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isTime('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    const down = pointer.leftButtonDown();
    const pressed = down && !s.ptrWasDown;
    const released = !down && s.ptrWasDown;
    s.ptrWasDown = down;
    if (!this.alive(p)) { s.fChargeStart = null; return; }
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey, spaceKey } = this.api;
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });
    const bombSlot = this.bombSlotFor('player');

    if (just(spaceKey)) this.cycleEra();

    this.arsenal.pointer('player', down, pressed, released, ctx, mouseX, mouseY);
    const locked = this.arsenal.locksAbilities('player');

    const slot = (key: Phaser.Input.Keyboard.Key, name: string, cast: () => void): void => {
      if (!just(key)) return;
      if (bombSlot === name) { this.pressBomb('player', mouseX, mouseY); return; }
      if (locked) { denied(); return; }
      cast();
    };

    slot(eKey, 'e', () => {
      if (this.arsenal.recastE('player', mouseX, mouseY)) return;
      if (!p.castAbility(TIME_ID.e, ctx())) denied();
    });
    slot(rKey, 'r', () => { if (!p.castAbility(TIME_ID.r, ctx())) denied(); });
    slot(qKey, 'q', () => { if (!p.castAbility(TIME_ID.q, ctx())) denied(); });

    // F: hold to gather, release to throw.
    if (bombSlot === 'f') {
      if (just(fKey)) this.pressBomb('player', mouseX, mouseY);
    } else if (fKey.isDown) {
      if (s.fChargeStart === null && just(fKey)) {
        if (locked || p.getCooldownRatio(TIME_ID.f) < 1) denied();
        else this.beginAnomaly('player');
      }
    } else if (s.fChargeStart !== null) {
      const cusp = this.now - s.fChargeStart >= this.cuspMs('player');
      this.send(`tmx-fk:${cusp ? 1 : 0}`);
      if (!p.castAbility(TIME_ID.f, ctx())) { s.fChargeStart = null; denied(); }
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  private moveOf(owner: Owner): Yank | 'held' | null {
    const f = this.fighter(owner);
    if (!f) return null;
    if (this.stoppedOut(owner)) return 'held';
    const st = this.stuns.get(f);
    if (st && this.now < st.until) return 'held';
    if (this.isTime(owner)) {
      const m = this.arsenal.moveOf(owner);
      if (m) return m;
    }
    return this.yanks.get(f) ?? null;
  }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const m = this.moveOf('player');
    if (!m) return null;
    if (m === 'held') return { vx: 0, vy: 0 };
    return { vx: m.vx, vy: m.vy };
  }

  isPlayerControlLost(): boolean { return !!this.moveOf('player'); }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || !this.owns(n)) return false;
    return !!this.moveOf('npc');
  }

  npcBlinded(): boolean { return this.arsenal.hidden('player'); }

  getPlayerSpeedMult(): number {
    const p = this.api.player;
    if (!p) return 1;
    let m = this.bubbleSpeed(p);
    if (this.isTime('player')) m *= this.arsenal.speedMult('player');
    return m;
  }

  getNpcSpeedMult(): number {
    const n = this.api.npc;
    if (!n || this.api.isInvasion) return 1;
    let m = this.bubbleSpeed(n);
    if (this.isTime('npc')) m *= this.arsenal.speedMult('npc');
    return m;
  }

  blocksProjectile(proj: Projectile): boolean { return this.arsenal.blocksProjectile(proj); }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    this.arsenal.notifyAoe(x, y, radius, attacker, damage);
  }

  getBarRatio(abilityId: string, _time: number): number | null {
    if (!this.isTime('player')) return null;
    if (abilityId === BOMB_ID) return this.bombRatio('player');
    if (abilityId === TIME_ID.f && this.sides.player.fChargeStart !== null) return this.chargeOf('player');
    return this.arsenal.barRatio('player', abilityId);
  }

  cancelCharges(f: Fighter): string[] {
    const out: string[] = [];
    for (const o of BOTH) {
      if (this.fighter(o) !== f) continue;
      const s = this.side(o);
      if (s.fChargeStart !== null) { s.fChargeStart = null; out.push('Anomaly'); }
      out.push(...this.arsenal.cancel(o));
    }
    return out;
  }

  /** Online pseudo-casts, all `tmx-`. Coordinates arrive in the sender's frame (mirrored here). */
  replayNet(id: string): boolean {
    if (!id.startsWith('tmx-')) return false;
    if (id.startsWith('tmx-a')) return this.arsenal.replayNet(id);
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const me = this.api.player;
    const bub = (): Bubble | undefined => this.bubbleById('npc', n(0));
    switch (head) {
      case 'tmx-era': this.setEra('npc', n(0), false, false); break;
      case 'tmx-fk': this.side('npc').pendingCusp = n(0) === 1; break;
      case 'tmx-bs': { const b = bub(); if (b) this.flipBubble(b, false); break; }
      case 'tmx-bb': { const b = bub(); if (b) this.burstBubble(b, false); break; }
      case 'tmx-bk': { const b = bub(); if (b) { const p = this.clamp(this.mx(n(1)), n(2), 30); b.tx = p.x; b.ty = p.y; } break; }
      case 'tmx-bm': { const b = bub(); if (b) this.moveBubble(b, this.mx(n(1)), n(2), false); break; }
      case 'tmx-bg': { const b = bub(); if (b) b.r = Math.min(splashOf(this.fighter(b.owner), BUBBLE_MAX_R), n(1)); break; }
      case 'tmx-rb': this.spawnBubble('npc', this.mx(n(0)), n(1), 'blue', BUBBLE_R * 0.8); break;
      // Applied by our own sim to our own body.
      case 'tmx-st': if (this.alive(me)) this.stun(me, n(0), 'npc'); break;
      case 'tmx-kb': if (this.alive(me)) this.knock(me, n(0), n(1), n(2), 'npc'); break;
      case 'tmx-rw': if (this.alive(me)) this.rewind(me, 'npc'); break;
      case 'tmx-tx': if (this.alive(me)) this.poison(me, 'npc', n(0), n(1) || TOX_IVL, true); break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every geometry check kit-side:
  //   Bubble → Full Stop: Q when the target stands in our bubbles, and drop more bubbles on the
  //     frozen target while time is stopped (they all go off on resume) — `npcStopValue`.
  //   Cusp → toxin → yellow: once the target is poisoned, flip the bubble it stands in to yellow
  //     with an arc so the toxin ticks twice as fast — `npcFlipForToxin`.
  //   Arc → yellow haste: a blue bubble we are fighting inside is flipped to yellow for us —
  //     `npcFlipForSelf`.
  //   Cusp → aura: with the target near a bubble of ours, charge a cusp through it to burst it into
  //     a personal aura — `npcBurstLine`.
  //   Era kits (arsenal.bot): Medieval hexes then bubbles; Cowboy kegs into bubbles; Renaissance
  //     shocks its tank near the target; Modern parks the drone on itself when hurt; Future marks
  //     before toxin.

  /** Bubbles of ours the target stands in (the value of a Full Stop now). */
  npcStopValue(target: Fighter): number {
    return this.bubbles.filter((b) => b.owner === 'npc' && this.inside(target.x, target.y, b, this.bodyR(target))).length;
  }

  /** A blue bubble of ours holding a poisoned target: flip it yellow. Returns the bubble. */
  npcFlipForToxin(target: Fighter): Bubble | null {
    const x = this.toxins.get(target);
    if (!x || x.by !== 'npc') return null;
    return this.bubbles.find((b) => b.owner === 'npc' && b.kind === 'blue' && this.inside(target.x, target.y, b, this.bodyR(target))) ?? null;
  }

  /** A blue bubble of ours we stand in while the target does not: flip it yellow for the haste. */
  npcFlipForSelf(target: Fighter): Bubble | null {
    const me = this.fighter('npc');
    return this.bubbles.find((b) => b.owner === 'npc' && b.kind === 'blue'
      && this.inside(me.x, me.y, b) && !this.inside(target.x, target.y, b, this.bodyR(target))) ?? null;
  }

  /** A bubble of ours roughly on the line to the target, to burst with a cusp on the way. */
  npcBurstLine(target: Fighter): Bubble | null {
    const me = this.fighter('npc');
    return this.bubbles.find((b) => b.owner === 'npc'
      && this.segDist(b.x, b.y, me.x, me.y, target.x, target.y) < b.r * 0.7) ?? null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    const now = this.now;
    if (this.stoppedOut('npc')) return null;
    const ready = (id: string): boolean => b.self.getCooldownRatio(id) >= 1;
    const bombSlot = this.bombSlotFor('npc');

    // A held F: release it on schedule.
    if (s.fChargeStart !== null) {
      const hold = s.botHoldF;
      if (!hold || now >= hold.until) {
        const x = hold?.x ?? tgt.x, y = hold?.y ?? tgt.y;
        s.botHoldF = null;
        if (b.cast(TIME_ID.f, x, y)) return TIME_ID.f;
        s.fChargeStart = null;
      }
      return this.arsenal.bot('npc', b, true);
    }

    if (this.arsenal.locksAbilities('npc')) return this.arsenal.bot('npc', b, true);

    if (!b.skipSpecials) {
      // Time Bomb, when bound.
      if (bombSlot && !s.bomb && now - s.bombLastCastAt >= BOMB_COOLDOWN_MS && b.dist < 420) {
        this.pressBomb('npc', tgt.x, tgt.y);
        return null;
      }
      if (bombSlot && s.bomb?.phase === 'stuck' && now - s.bomb.stuckAt > 6000) { this.pressBomb('npc', tgt.x, tgt.y); return null; }
      if (bombSlot && s.bomb?.phase === 'armed' && this.bombOnBeat(s.bomb)) { this.pressBomb('npc', tgt.x, tgt.y); return null; }

      // Full Stop: worth most with the target in our bubbles.
      if (bombSlot !== 'q' && ready(TIME_ID.q) && (this.npcStopValue(tgt) >= 1 || b.hpRatio < 0.3) && b.dist < 600) {
        const c = cast(TIME_ID.q); if (c) return c;
      }
      // During our own stop: pile bubbles onto the frozen target.
      if (this.stop?.owner === 'npc' && bombSlot !== 'r' && ready(TIME_ID.r) && this.npcStopValue(tgt) < 2) {
        const c = cast(TIME_ID.r, tgt.x, tgt.y); if (c) return c;
      }
      if (bombSlot !== 'f' && ready(TIME_ID.f)) {
        const flip = this.npcFlipForToxin(tgt) ?? this.npcFlipForSelf(tgt);
        if (flip) { this.beginAnomaly('npc'); s.botHoldF = { until: now + 150, x: flip.x, y: flip.y }; return null; }
        const line = this.npcBurstLine(tgt);
        if (line || (b.dist > 220 && b.dist < 560)) {
          this.beginAnomaly('npc');
          s.botHoldF = { until: now + this.cuspMs('npc') + 120, x: tgt.x, y: tgt.y };
          return null;
        }
        if (b.dist < 200) { this.beginAnomaly('npc'); s.botHoldF = { until: now + 120, x: b.aimX, y: b.aimY }; return null; }
      }
      if (bombSlot !== 'r' && ready(TIME_ID.r) && b.dist < 620 && this.npcStopValue(tgt) === 0) {
        const tv = (tgt.body as Phaser.Physics.Arcade.Body | null)?.velocity;
        const c = cast(TIME_ID.r, tgt.x + (tv?.x ?? 0) * 0.4, tgt.y + (tv?.y ?? 0) * 0.4);
        if (c) return c;
      }
    }
    return this.arsenal.bot('npc', b, false);
  }
}
