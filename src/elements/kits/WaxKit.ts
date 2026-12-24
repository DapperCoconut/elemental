import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { TroopBody } from '../../entities/TroopBody';
import { CastContext } from '../Ability';
import { Sfx } from '../../audio';
import { WAX_ID } from '../wax';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import type { FormRevertTarget } from '../../combat/FormRevert';
import {
  WAX, WaxColorFn, WaxFx, drawBee, drawComb, drawCombShard, drawFallenBee, drawHoneyShell, drawHoneyTrail, drawQueen, inHex,
} from './WaxVisuals';

type Body = Phaser.Physics.Arcade.Body;
type Pt = { x: number; y: number };

const BOTH: Owner[] = ['player', 'npc'];
const WAX_IDS = new Set<string>(Object.values(WAX_ID));

// ── The swarm ──
const BEES = 25;
/** Health per bee for a fighter on the player's standard 400. Scaled with whatever max the body starts on. */
const BEE_HP = 25;
const BASE_MAX_HP = 400;
/** Cluster Comb tops a bee up this far past its normal health. */
const BONUS_HP = 5;
const BEE_R = 9;
const BEE_SPEED = 560;
/** A hit on the body itself lands on the bee nearest its source — if one is this close to the anchor. */
const REDIRECT_R = 120;
const CONTACT_TICK_MS = 250;
/** Formation sting: damage per touching bee per tick, and how many bees one target can feel at once. */
const CONTACT_PER_BEE = 0.5;
const CONTACT_CAP = 12;

// ── Formation (Space) ──
const FORMATIONS = ['Cluster', 'Halo', 'Lance', 'Scatter'] as const;
const FORM_SPEED = [1, 0.95, 1.08, 0.9];
const FORM_STING = [1, 1.3, 1, 0.8];
const FORM_SWITCH_MS = 300;
const NPC_FORM_MS = 1600;

// ── Swarm (Click) ──
const SORTIE_BEES = 5;
const SORTIE_RANGE = 520;
const SORTIE_HOVER_MS = 3000;
const SORTIE_TRAVEL_MS = 1400;
const SORTIE_R = 46;
const SORTIE_PER_BEE = 1;
const SORTIE_SPEED = 640;

// ── Pincher (E) ──
const PINCER_OPEN_MS = 220;
const PINCER_SNAP_MS = 320;
const PINCER_HOLD_MS = 220;
const PINCER_DMG = 5;
const PINCER_SPEED = 1600;
const PINCER_GUARDS = 18;
const PINCER_MIN_REACH = 110;
const PINCER_MAX_REACH = 240;
/** How far past the reach the tips travel as they shut, so whatever stood at the cursor is inside the bite. */
const PINCER_OVERSHOOT = 40;

// ── Cluster Comb (R) ──
const COMB_RANGE = 420;
const COMB_R = 30;
const COMB_HP = 25;
const COMB_MS = 14000;
const COMB_CELLS = 6;
const COMB_HEAL = 9;
const HONEY_MAX = 60;
const HONEY_PER_HP = 0.4;
const HONEY_PER_BEE_S = 0.3;
/** Honey it takes for the blast to split once, twice and three times. */
const HONEY_TIERS = [20, 40, 60];
const RUSH_MS = 9000;
const RUSH_DMG = 1.5;
const RUSH_SPEED = 1.35;
/** Generation 0 is the comb's own blast; 1–3 are the smaller combs it splits into. */
const BLASTS = [
  { r: 95, dmg: 24, speed: 0, ms: 0, size: 0 },
  { r: 56, dmg: 12, speed: 330, ms: 380, size: 7 },
  { r: 36, dmg: 7, speed: 260, ms: 300, size: 5 },
  { r: 24, dmg: 4, speed: 200, ms: 240, size: 3.4 },
];
const SHARD_CAP = 300;

// ── Flee (F) ──
const FLEE_OUT_SPEED = 780;
const FLEE_WAIT_MS = 1300;
const FLEE_GAP_MS = 110;
const FLEE_BACK_SPEED = 680;
const FLEE_DMG = 7;
const FLEE_INSET = 18;
const FLEE_GUARDS = 16;

// ── Queen Bee (Q) ──
const QUEEN_MS = 10000;
const QUEEN_TAKEN = 0.75;
const QUEEN_R = 30;
const QUEEN_STING = 3;
const QUEEN_SPEED = 0.85;
const GUARD_MULT = 1.6;

// Focuses
/** Drone: bigger parties that chase whoever is near where they were sent. */
const DRONE_BEES = 8;
const DRONE_CHASE_R = 150;
const DRONE_CHASE_SPEED = 150;
const DRONE_PINCER_DMG = 3;
const DRONE_STING_MULT = 0.6;
/** Honeypot: thick honey, a tough comb, and every burst splits. */
const HONEYPOT_BREW = 2;
const HONEYPOT_COMB_HP = 50;
/** Monarch: a long reign, and the dead hatch through it. */
const MONARCH_QUEEN_MS = 15000;
const MONARCH_HATCH_MS = 1500;
const MONARCH_BEES = 3;

// ── Mastery: Honey Shell ──
const SHELL_REGROW_MS = 8000;

type BeeState = 'swarm' | 'sortie' | 'pincer' | 'out' | 'perch' | 'back' | 'comb' | 'queen' | 'dead';

/**
 * One bee's body: a real hit body (registered wherever the swarm's enemies look for targets), so
 * every damage path in the game reaches each bee on its own — and a blast reaches every bee it
 * covers. What it takes runs through the owner's whole damage pipeline (armour, shields, the
 * Honey Shell…) with this bee's health as the most the hit can cost, so the owner's health is
 * always the swarm's total.
 */
class WaxBeeBody extends TroopBody {
  constructor(
    scene: Phaser.Scene, readonly owner: Fighter,
    private readonly gate: (b: WaxBeeBody, amount: number) => boolean,
    private readonly onLost: (b: WaxBeeBody, lost: number) => void,
  ) {
    super(scene, owner.x, owner.y, 'bee', owner.element.color, BEE_HP, BEE_R);
  }

  takeDamage(amount: number, opts?: DamageOpts): void {
    if (amount <= 0 || !this.active || this.hp <= 0) return;
    const o = this.owner;
    if (!o.active || o.hp <= 0) return;
    if (!this.gate(this, amount)) return;
    if (this.lastDamageOwner) o.lastDamageOwner = this.lastDamageOwner;
    const before = o.hp;
    const prev = o.damageBudget;
    o.damageBudget = prev >= 0 ? Math.min(prev, this.hp) : this.hp;
    try {
      o.takeDamage(amount, { ...opts, waxBee: true });
    } finally {
      const lost = Math.max(0, before - o.hp);
      o.damageBudget = prev >= 0 ? Math.max(0, prev - lost) : -1;
      this.lastIncomingDamage = o.lastIncomingDamage;
      this.onLost(this, lost);
    }
  }

  setIncomingCritContext(chance: number, mult: number): void { this.owner.setIncomingCritContext(chance, mult); }
  rollDodge(): boolean { return this.owner.rollDodge(); }
  heal(): void { /* the swarm heals through its owner */ }
}

interface Bee {
  id: number;
  /** The Queen's red guard: no body, no health. Gone once it gets home. */
  guard: boolean;
  body: WaxBeeBody | null;
  registered: boolean;
  hp: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  state: BeeState;
  tx: number;
  ty: number;
  /** Sortie: when the hover ends (0 until it arrives). Flee: when it left the wall. */
  until: number;
  t0: number;
  hit: Set<Fighter>;
  rushUntil: number;
  trail: Pt[];
  seed: number;
  cell: number;
}

interface Comb {
  body: TroopBody;
  x: number;
  y: number;
  born: number;
  honey: number;
  cells: Array<Bee | null>;
  seed: number;
  hpMax: number;
}

interface Shard { x: number; y: number; vx: number; vy: number; gen: number; left: number; born: number; rot: number }

interface Side {
  ready: boolean;
  bees: Bee[];
  guards: Bee[];
  nextGuard: number;
  /** Health of one bee at full, for this body. */
  base: number;
  formation: number;
  formAt: number;
  spin: number;
  aimX: number;
  aimY: number;
  /** `reach`: how far out the jaw tips meet (the cursor, within limits). */
  pincer: { start: number; ang: number; reach: number; snapped: boolean } | null;
  flee: { start: number; queue: Bee[]; nextAt: number; launched: boolean } | null;
  comb: Comb | null;
  lastBurstAt: number;
  shards: Shard[];
  queen: { start: number; until: number; hatchAt: number } | null;
  contactAt: number;
  struckFrame: number;
  struckAmounts: number[];
  redirFrame: number;
  redirBee: Bee | null;
  redirAmount: number;
  lastHit: Bee | null;
  hidSprite: boolean;
  falls: Array<{ x: number; y: number; at: number }>;
  shellAt: number;
  shellPops: number;
  /** The shell as drawn (the other machine's, online). */
  shellShown: boolean;
  queenMs: number;
  stingPulse: number;
}

function makeSide(): Side {
  return {
    ready: false, bees: [], guards: [], nextGuard: -1, base: BEE_HP, formation: 0, formAt: 0, spin: 0,
    aimX: 0, aimY: 0, pincer: null, flee: null, comb: null, lastBurstAt: -1e9, shards: [], queen: null,
    contactAt: 0, struckFrame: -1, struckAmounts: [], redirFrame: -1, redirBee: null, redirAmount: 0,
    lastHit: null, hidSprite: false, falls: [], shellAt: 0, shellPops: 0, shellShown: false, queenMs: 0, stingPulse: 0,
  };
}

/** Wax's adapter: the shared one, plus the mastery hooks and where its bodies are registered. */
export interface WaxArenaApi extends KitArenaApi {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  addMasteryStat(key: string, amount: number): void;
  /** The npc's bees and comb, where the player's attacks look for targets. */
  addEnemyBody(f: Fighter): void;
  removeEnemyBody(f: Fighter): void;
  /** The player's bees and comb, in the group the npc's shots are tested against. */
  addPlayerPart(f: Fighter): void;
  removePlayerPart(f: Fighter): void;
}

/**
 * Wax — the swarm (2026-12-18 revamp).
 *
 * **Swarm Mentality** (passive): no body — twenty-five bees with their own health and hitboxes,
 * drawn as a honeycomb bar of twenty-five cells. A blast hits every bee it covers.
 * **Formation** (passive, Space): whatever touches the swarm is stung; Space cycles Cluster →
 * Halo → Lance → Scatter.
 *
 * - **Swarm** (click) — five bees to the cursor, hovering 3s and stinging what is near them.
 * - **Pincher** (E) — the swarm becomes a claw and snaps shut; every bee that reaches an enemy smashes it.
 * - **Cluster Comb** (R) — a honeycomb that heals six bees past full (then a rush), brews honey,
 *   and bursts in a hex blast — on recast or when broken — that splits into smaller combs.
 * - **Flee** (F) — every bee to its own spot on the wall, then home one at a time through whatever is in the way.
 * - **Queen Bee** (Q) — one body, 25% armour; attacks are red guard bees with no body at all.
 *
 * Each side has its own state. Online the owner's sim decides every hit; what the other machine
 * cannot derive travels as `wxb-*` pseudo-casts (formation, comb burst, comb hits, the shell).
 */
export class WaxKit implements KitModule, FormRevertTarget {
  readonly id = 'wax';
  private api: WaxArenaApi;
  private readonly pcol: WaxColorFn;
  private readonly ncol: WaxColorFn;
  private readonly pfx: WaxFx;
  private readonly nfx: WaxFx;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private vizT = 0;

  constructor(api: WaxArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
    this.pfx = new WaxFx(api.scene, this.pcol);
    this.nfx = new WaxFx(api.scene, this.ncol);
  }

  // ── Small helpers ──────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private get frame(): number { return this.api.scene.game.loop.frame; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private fx(owner: Owner): WaxFx { return owner === 'player' ? this.pfx : this.nfx; }
  private col(owner: Owner): WaxColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private bodyR(f: Fighter): number { return (f.body as Body | null)?.radius || 20; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private dist(ax: number, ay: number, bx: number, by: number): number { return Math.hypot(ax - bx, ay - by); }

  private isWax(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === 'wax' : this.api.npcElementId === 'wax';
  }

  private focus(owner: Owner, name: 'drone' | 'honeypot' | 'monarch'): boolean {
    return this.api.hasFocus(owner, `wax-${name}`);
  }
  private queenMs(owner: Owner): number { return this.focus(owner, 'monarch') ? MONARCH_QUEEN_MS : QUEEN_MS; }
  private pincerDmg(owner: Owner): number { return this.focus(owner, 'drone') ? DRONE_PINCER_DMG : PINCER_DMG; }
  /** Bees in one Swarm. The Queen's guards are always the full party. */
  private sortieBees(owner: Owner): number {
    if (this.focus(owner, 'drone')) return DRONE_BEES;
    return this.focus(owner, 'monarch') && !this.side(owner).queen ? MONARCH_BEES : SORTIE_BEES;
  }
  private brew(owner: Owner): number { return this.focus(owner, 'honeypot') ? HONEYPOT_BREW : 1; }
  /** How many times a comb holding this much honey splits when it bursts. */
  private combTier(owner: Owner, honey: number): number {
    const n = HONEY_TIERS.filter((h) => honey >= h - 0.01).length;
    return this.focus(owner, 'honeypot') ? Math.min(BLASTS.length - 1, n + 1) : n;
  }

  /** Whether this sim decides what this side does (the online opponent's swarm is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private masteryOn(owner: Owner): boolean {
    return owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn();
  }

  private stat(owner: Owner, key: string, amount = 1): void {
    if (owner === 'player') this.api.addMasteryStat(key, amount);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  /** What this side may sting: never a swarm's own anchor (its bees are the targets). */
  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && !f.waxSwarm && this.api.isTargetable(f));
  }

  private clampToArena(x: number, y: number, m = 14): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + m, b.right - m), y: Phaser.Math.Clamp(y, b.top + m, b.bottom - m) };
  }

  private within(f: Fighter, tx: number, ty: number, range: number): Pt {
    const d = this.dist(f.x, f.y, tx, ty);
    if (d <= range) return this.clampToArena(tx, ty, 30);
    return this.clampToArena(f.x + ((tx - f.x) / d) * range, f.y + ((ty - f.y) / d) * range, 30);
  }

  private hit(owner: Owner, t: Fighter, dmg: number): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y });
  }

  private mult(b: Bee): number {
    return (b.guard ? GUARD_MULT : 1) * (this.now < b.rushUntil ? RUSH_DMG : 1);
  }

  /** Bees of this side that are flying about (not dead, not in the comb, not inside the Queen). */
  private flying(owner: Owner): Bee[] {
    const s = this.side(owner);
    return [...s.bees.filter((b) => b.state !== 'dead' && b.state !== 'comb' && b.state !== 'queen'), ...s.guards];
  }

  private livingBees(owner: Owner): Bee[] { return this.side(owner).bees.filter((b) => b.state !== 'dead'); }

  // ── The swarm's bodies ─────────────────────────────────────────────────

  private setupSide(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const startMax = Math.max(1, f.maxHp);
    const ratio = Phaser.Math.Clamp(f.hp / startMax, 0, 1);
    s.base = (BEE_HP * startMax) / BASE_MAX_HP;
    s.bees = [];
    s.guards = [];
    for (let i = 0; i < BEES; i++) {
      const ang = Math.random() * Math.PI * 2;
      const b: Bee = {
        id: i, guard: false, body: null, registered: false, hp: s.base * ratio,
        x: f.x + Math.cos(ang) * 30, y: f.y + Math.sin(ang) * 30, vx: 0, vy: 0, heading: ang,
        state: 'swarm', tx: 0, ty: 0, until: 0, t0: 0, hit: new Set(), rushUntil: 0, trail: [], seed: Math.random() * 100, cell: -1,
      };
      b.body = new WaxBeeBody(this.api.scene, f, (body, amount) => this.gate(owner, body, amount), (body, lost) => this.onBeeLost(owner, body, lost));
      b.body.hp = b.hp;
      b.body.maxHp = s.base + BONUS_HP;
      b.body.place(b.x, b.y);
      s.bees.push(b);
      this.register(owner, b);
    }
    f.maxHp = s.base * BEES;
    f.hp = s.base * BEES * ratio;
    f.waxSwarm = true;
    f.waxRedirect = (amount, opts) => this.redirect(owner, amount, opts);
    s.aimX = f.x + (owner === 'player' ? 1 : -1) * 100;
    s.aimY = f.y;
    s.ready = true;
  }

  private teardownSide(owner: Owner, f: Fighter | null): void {
    const s = this.side(owner);
    for (const b of s.bees) {
      this.unregister(owner, b);
      if (b.body?.active) b.body.destroy();
    }
    if (s.comb) this.removeComb(owner);
    if (f) {
      f.waxSwarm = false;
      f.waxCells = null;
      f.waxFormation = '';
      f.waxRedirect = null;
      f.waxIncomingMult = 1;
      f.waxHoneyShell = false;
      if (s.hidSprite && f.active) f.setVisible(true);
    }
    this.sides[owner] = makeSide();
  }

  private register(owner: Owner, b: Bee): void {
    if (b.registered || !b.body || !b.body.active) return;
    if (owner === 'npc' && this.api.isInvasion) return;
    b.registered = true;
    if (owner === 'npc') this.api.addEnemyBody(b.body);
    else { this.api.player.bodySections.push(b.body); this.api.addPlayerPart(b.body); }
  }

  private unregister(owner: Owner, b: Bee): void {
    if (!b.registered || !b.body) return;
    b.registered = false;
    if (owner === 'npc') this.api.removeEnemyBody(b.body);
    else {
      const p = this.api.player;
      if (p) p.bodySections = p.bodySections.filter((x) => x !== b.body);
      this.api.removePlayerPart(b.body);
    }
  }

  private beeOf(owner: Owner, body: Fighter): Bee | undefined {
    return this.side(owner).bees.find((b) => b.body === body);
  }

  /**
   * A bee is about to forward a hit. One blast can reach the swarm twice — once on a bee, and once
   * on the anchor, which the redirect then puts on a bee — so the bee the redirect chose sits out
   * the rest of the same blast.
   */
  private gate(owner: Owner, body: WaxBeeBody, amount: number): boolean {
    const s = this.side(owner);
    const frame = this.frame;
    const b = this.beeOf(owner, body);
    if (!b || !b.registered) return false;
    if (s.redirFrame === frame && s.redirBee === b && s.redirAmount === amount && this.side(owner).struckFrame === frame) {
      s.redirFrame = -1;
      return false;
    }
    if (s.struckFrame !== frame) { s.struckFrame = frame; s.struckAmounts = []; }
    s.struckAmounts.push(amount);
    s.lastHit = b;
    return true;
  }

  private onBeeLost(owner: Owner, body: WaxBeeBody, lost: number): void {
    const b = this.beeOf(owner, body);
    if (!b || lost <= 0) return;
    b.hp = Math.max(0, b.hp - lost);
    body.hp = b.hp;
    if (b.hp <= 0.01) this.killBee(owner, b);
  }

  private killBee(owner: Owner, b: Bee): void {
    const s = this.side(owner);
    if (b.state === 'comb' && s.comb && b.cell >= 0) s.comb.cells[b.cell] = null;
    b.state = 'dead';
    b.hp = 0;
    b.cell = -1;
    b.trail = [];
    if (b.body) b.body.hp = 0;
    this.unregister(owner, b);
    s.falls.push({ x: b.x, y: b.y, at: this.now });
    if (s.falls.length > 30) s.falls.shift();
  }

  private reviveBee(owner: Owner, b: Bee, hp: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    b.hp = hp;
    if (b.body) b.body.hp = hp;
    b.x = f.x + (Math.random() - 0.5) * 20;
    b.y = f.y + (Math.random() - 0.5) * 20;
    b.vx = b.vy = 0;
    b.state = s.queen ? 'queen' : 'swarm';
    if (b.state === 'swarm') this.register(owner, b);
  }

  /**
   * Any hit that reaches the body itself. A shot on one of the player's parts lands on that part;
   * the Queen is hit as herself; anything else lands on the bee nearest where it came from.
   */
  private redirect(owner: Owner, amount: number, opts?: DamageOpts): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const part = f.waxHitPart;
    if (part) {
      if (s.comb && part === s.comb.body) { s.comb.body.takeDamage(amount, opts); return true; }
      const pb = this.beeOf(owner, part);
      if (pb?.registered && pb.body) { pb.body.takeDamage(amount, opts); return true; }
    }
    if (!f.waxSwarm) return false;
    const frame = this.frame;
    if (s.struckFrame === frame && s.struckAmounts.includes(amount)) return true;
    let sx: number | undefined = opts?.sourceX;
    let sy: number | undefined = opts?.sourceY;
    if (sx === undefined || sy === undefined) {
      const src = opts?.source instanceof Fighter ? opts.source : this.fighter(owner === 'player' ? 'npc' : 'player');
      sx = src?.x ?? f.x;
      sy = src?.y ?? f.y;
    }
    let best: Bee | null = null;
    let bestD = Infinity;
    for (const b of s.bees) {
      if (!b.registered || this.dist(b.x, b.y, f.x, f.y) > REDIRECT_R) continue;
      const d = this.dist(b.x, b.y, sx, sy);
      if (d < bestD) { bestD = d; best = b; }
    }
    // The swarm is somewhere else (on the walls, out on a job): there is nothing here to hit.
    if (!best || !best.body) return true;
    best.body.takeDamage(amount, opts);
    s.redirFrame = frame;
    s.redirBee = best;
    s.redirAmount = amount;
    return true;
  }

  /**
   * The owner's health is the swarm's total. Anything that moved it without going through a bee —
   * a heal, a direct drain, the network — is shared out here: a heal mends wounded bees first and
   * then brings dead ones back; a loss comes off the bee hit last, then the weakest.
   */
  private reconcile(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const living = this.livingBees(owner);
    const total = living.reduce((n, b) => n + b.hp, 0);
    let delta = f.hp - total;
    if (delta > 0.01) {
      for (const b of [...living].sort((a, c) => a.hp - c.hp)) {
        if (delta <= 0.01) break;
        const room = s.base - b.hp;
        if (room <= 0) continue;
        const add = Math.min(room, delta);
        b.hp += add;
        if (b.body) b.body.hp = b.hp;
        delta -= add;
      }
      for (const b of s.bees) {
        if (delta < 1 || b.state !== 'dead') continue;
        const add = Math.min(s.base, delta);
        this.reviveBee(owner, b, add);
        delta -= add;
      }
    } else if (delta < -0.01) {
      let loss = -delta;
      if (s.queen) {
        // One body: the loss is shared evenly, so bees go only when the Queen is all but spent.
        let pool = living.filter((b) => b.hp > 0);
        while (loss > 0.01 && pool.length) {
          const each = loss / pool.length;
          for (const b of pool) {
            const take = Math.min(b.hp, each);
            b.hp -= take;
            loss -= take;
          }
          pool = pool.filter((b) => b.hp > 0.01);
        }
      } else {
        const order = [...living].sort((a, c) => a.hp - c.hp);
        if (s.lastHit && s.lastHit.state !== 'dead') order.unshift(s.lastHit);
        for (const b of order) {
          if (loss <= 0.01) break;
          if (b.hp <= 0) continue;
          const take = Math.min(b.hp, loss);
          b.hp -= take;
          loss -= take;
        }
      }
      for (const b of living) {
        if (b.body) b.body.hp = b.hp;
        if (b.hp <= 0.01) this.killBee(owner, b);
      }
    }
    f.maxHp = s.bees.reduce((n, b) => n + Math.max(s.base, b.hp), 0);
  }

  // ── Formation (Space) ──────────────────────────────────────────────────

  /** Space: the next formation. */
  cycleFormation(owner: Owner, to?: number): void {
    const s = this.side(owner);
    if (this.now - s.formAt < FORM_SWITCH_MS && to === undefined) return;
    s.formation = to ?? (s.formation + 1) % FORMATIONS.length;
    s.formAt = this.now;
    const f = this.fighter(owner);
    this.fx(owner).regroup(f.x, f.y, 70);
    this.sfx(owner, 'whoosh', f.x, 1.8, 0.35);
    this.relay(owner, `wxb-fm:${s.formation}`);
  }

  /** Where the `k`th of `n` swarming bees sits in the current formation. */
  private slot(owner: Owner, k: number, n: number, seed: number): Pt {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const t = this.vizT;
    const aim = Math.atan2(s.aimY - f.y, s.aimX - f.x);
    let x = f.x;
    let y = f.y;
    switch (s.formation) {
      case 1: { // Halo: a spinning ring with nothing in the middle.
        const R = 70 + n * 1.2;
        const a = (k / Math.max(1, n)) * Math.PI * 2 + s.spin;
        x += Math.cos(a) * R; y += Math.sin(a) * R * 0.92;
        break;
      }
      case 2: { // Lance: a two-wide column along the aim.
        const row = Math.floor(k / 2);
        const lane = k % 2 ? 1 : -1;
        const d = 26 + row * 17;
        const off = lane * 7 + Math.sin(t * 7 + row * 0.8) * 4;
        x += Math.cos(aim) * d - Math.sin(aim) * off;
        y += Math.sin(aim) * d + Math.cos(aim) * off;
        break;
      }
      case 3: { // Scatter: loose and wide, every bee drifting on its own.
        const R = 30 * Math.sqrt(n) + 10;
        const r = R * Math.sqrt((k + 0.5) / Math.max(1, n));
        const a = k * 2.39996 + t * 0.15;
        x += Math.cos(a) * r + Math.sin(t * 0.7 + seed) * 16;
        y += Math.sin(a) * r * 0.9 + Math.cos(t * 0.6 + seed * 1.3) * 14;
        break;
      }
      default: { // Cluster: a slowly turning ball.
        const R = 11 * Math.sqrt(n) + 6;
        const r = R * Math.sqrt((k + 0.5) / Math.max(1, n));
        const a = k * 2.39996 + t * 0.5;
        x += Math.cos(a) * r; y += Math.sin(a) * r * 0.9;
      }
    }
    return this.clampToArena(x, y, 10);
  }

  // ── Abilities ──────────────────────────────────────────────────────────

  /** Click works only while there is a bee to send (or the Queen, who sends guards). */
  canSwarm(owner: Owner): boolean {
    const s = this.side(owner);
    if (!s.ready) return false;
    return !!s.queen || s.bees.some((b) => b.state === 'swarm');
  }

  private spawnGuard(owner: Owner, state: BeeState): Bee {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const ang = Math.random() * Math.PI * 2;
    const g: Bee = {
      id: s.nextGuard--, guard: true, body: null, registered: false, hp: 1,
      x: f.x + Math.cos(ang) * 16, y: f.y + Math.sin(ang) * 16, vx: Math.cos(ang) * 200, vy: Math.sin(ang) * 200, heading: ang,
      state, tx: f.x, ty: f.y, until: 0, t0: this.now, hit: new Set(), rushUntil: 0, trail: [], seed: Math.random() * 100, cell: -1,
    };
    s.guards.push(g);
    return g;
  }

  doSwarm(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.ready || !this.alive(f)) return;
    const at = this.within(f, tx, ty, SORTIE_RANGE);
    let team: Bee[];
    if (s.queen) team = Array.from({ length: this.sortieBees(owner) }, () => this.spawnGuard(owner, 'sortie'));
    else {
      team = s.bees.filter((b) => b.state === 'swarm')
        .sort((a, c) => this.dist(a.x, a.y, at.x, at.y) - this.dist(c.x, c.y, at.x, at.y))
        .slice(0, this.sortieBees(owner));
    }
    for (const b of team) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 20;
      b.state = 'sortie';
      b.tx = at.x + Math.cos(a) * r;
      b.ty = at.y + Math.sin(a) * r;
      b.until = 0;
      b.t0 = this.now;
    }
    if (team.length) this.sfx(owner, 'whoosh', f.x, 2.1, 0.3);
  }

  doPincher(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.ready || !this.alive(f)) return;
    const team = s.queen
      ? Array.from({ length: PINCER_GUARDS }, () => this.spawnGuard(owner, 'pincer'))
      : s.bees.filter((b) => b.state === 'swarm');
    if (!team.length) return;
    for (const b of team) { b.state = 'pincer'; b.hit.clear(); }
    const reach = Phaser.Math.Clamp(this.dist(f.x, f.y, tx, ty), PINCER_MIN_REACH, PINCER_MAX_REACH);
    s.pincer = { start: this.now, ang: Math.atan2(ty - f.y, tx - f.x), reach, snapped: false };
    this.sfx(owner, 'whoosh', f.x, 1.3, 0.5);
  }

  doComb(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.ready || !this.alive(f)) return;
    if (s.comb) { this.burst(owner); return; }
    if (this.now - s.lastBurstAt < 50) return;
    const at = this.within(f, tx, ty, COMB_RANGE);
    const hpMax = (this.focus(owner, 'honeypot') ? HONEYPOT_COMB_HP : COMB_HP) * (s.base / BEE_HP);
    const body = new TroopBody(this.api.scene, at.x, at.y, 'comb', f.element.color, hpMax, COMB_R);
    body.netAuthoritativeDamage = owner === 'player' && this.api.isOnline && !this.api.isInvasion;
    body.onStruck = (lost) => {
      // The other machine owns this comb: tell it what we took off it.
      if (owner === 'npc' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(`wxb-ch:${Math.round(lost)}`);
    };
    s.comb = { body, x: at.x, y: at.y, born: this.now, honey: 0, cells: Array(COMB_CELLS).fill(null), seed: Math.random() * 100, hpMax };
    if (owner === 'npc') { if (!this.api.isInvasion) this.api.addEnemyBody(body); }
    else { this.api.player.bodySections.push(body); this.api.addPlayerPart(body); }
    this.fx(owner).honeyBurst(at.x, at.y, 46);
    this.sfx(owner, 'stone-rise', at.x, 1.5, 0.5);
  }

  private removeComb(owner: Owner): void {
    const s = this.side(owner);
    const c = s.comb;
    if (!c) return;
    s.comb = null;
    if (owner === 'npc') this.api.removeEnemyBody(c.body);
    else {
      const p = this.api.player;
      if (p) p.bodySections = p.bodySections.filter((x) => x !== c.body);
      this.api.removePlayerPart(c.body);
    }
    if (c.body.active) c.body.destroy();
  }

  /** The comb goes up: every bee inside thrown out, a hex blast, and smaller combs if it held honey. */
  burst(owner: Owner): void {
    const s = this.side(owner);
    const c = s.comb;
    if (!c) return;
    for (const b of c.cells) {
      if (!b) continue;
      b.cell = -1;
      b.state = s.queen ? 'queen' : 'swarm';
      b.x = c.x; b.y = c.y;
      const a = Math.random() * Math.PI * 2;
      b.vx = Math.cos(a) * 300; b.vy = Math.sin(a) * 300;
      if (b.state === 'swarm') this.register(owner, b);
    }
    const tier = this.combTier(owner, c.honey);
    this.removeComb(owner);
    s.lastBurstAt = this.now;
    this.blast(owner, c.x, c.y, 0);
    if (tier > 0) {
      this.splitShards(owner, c.x, c.y, 1, tier - 1, 0);
      if (this.simulates(owner)) this.stat(owner, 'combSplits');
    }
    this.relay(owner, 'wxb-cb');
  }

  private splitShards(owner: Owner, x: number, y: number, gen: number, left: number, rot: number): void {
    const s = this.side(owner);
    const spec = BLASTS[gen];
    for (let i = 0; i < 6; i++) {
      if (s.shards.length >= SHARD_CAP) return;
      const a = rot + i * Math.PI / 3;
      s.shards.push({ x, y, vx: Math.cos(a) * spec.speed, vy: Math.sin(a) * spec.speed, gen, left, born: this.now, rot: a });
    }
  }

  private blast(owner: Owner, x: number, y: number, gen: number): void {
    const spec = BLASTS[gen];
    const r = splashOf(this.fighter(owner), spec.r);
    this.fx(owner).hexBlast(x, y, r);
    if (gen <= 1) this.sfx(owner, gen === 0 ? 'grenade-launch' : 'stone-rise', x, gen === 0 ? 0.8 : 1.6, gen === 0 ? 0.6 : 0.25);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (inHex(t.x, t.y, x, y, r + this.bodyR(t) * 0.6)) this.hit(owner, t, spec.dmg);
    }
    this.api.notifyAoe(x, y, r, owner, spec.dmg);
  }

  doFlee(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.ready || !this.alive(f)) return;
    const team = s.queen
      ? Array.from({ length: FLEE_GUARDS }, () => this.spawnGuard(owner, 'out'))
      : s.bees.filter((b) => b.state === 'swarm' || b.state === 'sortie' || b.state === 'pincer');
    if (!team.length) return;
    const b0 = Math.random() * Math.PI * 2;
    const bounds = this.api.bounds;
    team.forEach((b, i) => {
      const a = b0 + (i / team.length) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Ray from the anchor to the wall, stopped just short of it.
      const tx = ca > 0 ? (bounds.right - FLEE_INSET - f.x) / ca : ca < 0 ? (bounds.left + FLEE_INSET - f.x) / ca : Infinity;
      const ty = sa > 0 ? (bounds.bottom - FLEE_INSET - f.y) / sa : sa < 0 ? (bounds.top + FLEE_INSET - f.y) / sa : Infinity;
      const d = Math.max(0, Math.min(tx, ty));
      b.state = 'out';
      b.tx = f.x + ca * d;
      b.ty = f.y + sa * d;
      b.hit.clear();
    });
    if (s.pincer && !s.bees.some((b) => b.state === 'pincer')) s.pincer = null;
    s.flee = { start: this.now, queue: [], nextAt: 0, launched: false };
    this.fx(owner).regroup(f.x, f.y, 90);
    this.sfx(owner, 'whoosh', f.x, 0.9, 0.55);
  }

  doQueen(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.ready || !this.alive(f) || s.queen) return;
    s.queen = { start: this.now, until: this.now + this.queenMs(owner), hatchAt: this.now + MONARCH_HATCH_MS };
    for (const b of s.bees) {
      if (b.state === 'dead' || b.state === 'comb') continue;
      b.state = 'queen';
      this.unregister(owner, b);
    }
    s.guards = [];
    s.pincer = null;
    s.flee = null;
    f.waxSwarm = false;
    this.fx(owner).queenBurst(f.x, f.y, true);
    this.sfx(owner, 'holy-chord', f.x, 1.2, 0.6);
  }

  private endQueen(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.queen) return;
    s.queen = null;
    for (const b of s.bees) {
      if (b.state !== 'queen') continue;
      const a = Math.random() * Math.PI * 2;
      b.state = 'swarm';
      b.x = f.x; b.y = f.y;
      b.vx = Math.cos(a) * 420; b.vy = Math.sin(a) * 420;
      this.register(owner, b);
    }
    for (const g of s.guards) this.fx(owner).sting(g.x, g.y, true);
    s.guards = [];
    if (s.pincer && !s.bees.some((b) => b.state === 'pincer')) s.pincer = null;
    f.waxSwarm = true;
    this.fx(owner).queenBurst(f.x, f.y, false);
    this.sfx(owner, 'whoosh', f.x, 1.2, 0.5);
  }

  revertForms(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f || !this.side(owner).queen) continue;
      this.endQueen(owner);
      return ['Queen Bee'];
    }
    return [];
  }

  // ── Per frame ──────────────────────────────────────────────────────────

  private updateSide(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const now = this.now;
    // The body is the bees: the fighter's own sprite never shows.
    if (f.visible) f.setVisible(false);
    s.hidSprite = true;
    s.spin += dt * 2.4;

    if (owner === 'npc' && this.alive(this.api.player)) { s.aimX = this.api.player.x; s.aimY = this.api.player.y; }
    if (owner === 'player') f.facingAngle = Math.atan2(s.aimY - f.y, s.aimX - f.x);

    // The Queen.
    if (s.queen) {
      s.queenMs += dt * 1000;
      if (s.queenMs >= 1000) { this.stat(owner, 'queenSeconds', Math.floor(s.queenMs / 1000)); s.queenMs %= 1000; }
      if (this.focus(owner, 'monarch') && this.simulates(owner) && now >= s.queen.hatchAt) {
        s.queen.hatchAt += MONARCH_HATCH_MS;
        const egg = s.bees.find((b) => b.state === 'dead');
        if (egg) {
          this.reviveBee(owner, egg, s.base / 2);
          f.hp += s.base / 2;
          this.fx(owner).sting(f.x, f.y, true);
        }
      }
      if (now >= s.queen.until) this.endQueen(owner);
    }
    f.waxIncomingMult = s.queen ? QUEEN_TAKEN : 1;
    f.waxSwarm = !s.queen;

    this.updateComb(owner, dt);
    this.updatePincer(owner);
    this.updateFlee(owner);
    this.moveBees(owner, dt);
    this.updateShards(owner, dt);
    this.sting(owner);
    this.updateShell(owner);
    this.reconcile(owner);
    for (const b of s.bees) if (b.body?.active && b.state !== 'dead') b.body.place(b.x, b.y);
    // The top-of-screen health bar is a honeycomb: one cell per bee (`arena/SwarmHpBar.ts`).
    f.waxCells = s.bees.map((b) => ({
      frac: b.hp / s.base, bonus: b.hp > s.base + 0.5, dead: b.state === 'dead',
      away: b.state !== 'swarm' && b.state !== 'queen',
    }));
    f.waxFormation = s.queen ? 'Queen' : FORMATIONS[s.formation];
    s.guards = s.guards.filter((g) => g.state !== 'swarm');
    while (s.falls.length && now - s.falls[0].at > 700) s.falls.shift();
  }

  private moveBees(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const now = this.now;
    const swarming = s.bees.filter((b) => b.state === 'swarm');
    const n = swarming.length;
    const prey = this.focus(owner, 'drone') ? this.targetsOf(owner) : [];
    const pincers = [...s.bees, ...s.guards].filter((b) => b.state === 'pincer');
    const jaw = (b: Bee): Pt => {
      const p = s.pincer;
      if (!p) return { x: f.x, y: f.y };
      const idx = pincers.indexOf(b);
      const side = idx % 2 ? 1 : -1;
      const inJaw = Math.ceil(pincers.length / 2);
      const u = (Math.floor(idx / 2) + 0.5) / Math.max(1, inJaw);
      const e = now - p.start;
      const pr = Phaser.Math.Clamp((e - PINCER_OPEN_MS) / PINCER_SNAP_MS, 0, 1);
      const snap = pr * pr;
      const open = 1 - snap;
      // Each jaw runs from beside the anchor out to the tips; open, the tips are 0.55 rad apart
      // either side; shut, they meet just past the reach and the jaw curves in to them.
      const d = 30 + u * (p.reach + PINCER_OVERSHOOT * snap - 30);
      const off = side * (open * (0.95 - 0.4 * u) + snap * 0.38 * (1 - u));
      return this.clampToArena(f.x + Math.cos(p.ang + off) * d, f.y + Math.sin(p.ang + off) * d, 8);
    };
    const steer = (b: Bee, tx: number, ty: number, speed: number, stiff = 14): void => {
      const dx = tx - b.x, dy = ty - b.y;
      const d = Math.hypot(dx, dy);
      const sp = speed * (now < b.rushUntil ? RUSH_SPEED : 1);
      const want = Math.min(sp, d * 9);
      const wx = d > 0.01 ? (dx / d) * want : 0;
      const wy = d > 0.01 ? (dy / d) * want : 0;
      const k = 1 - Math.exp(-dt * stiff);
      b.vx += (wx - b.vx) * k;
      b.vy += (wy - b.vy) * k;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.hypot(b.vx, b.vy) > 30) b.heading = Math.atan2(b.vy, b.vx);
    };
    for (const b of [...s.bees, ...s.guards]) {
      const wob = Math.sin(this.vizT * 5 + b.seed) * 3;
      switch (b.state) {
        case 'swarm': {
          const p = this.slot(owner, swarming.indexOf(b), n, b.seed);
          steer(b, p.x + wob, p.y + Math.cos(this.vizT * 4 + b.seed) * 3, BEE_SPEED);
          break;
        }
        case 'sortie': {
          const dHome = this.dist(b.x, b.y, b.tx, b.ty);
          if (!b.until && (dHome < 16 || now - b.t0 > SORTIE_TRAVEL_MS)) b.until = now + SORTIE_HOVER_MS;
          if (b.until) {
            for (const t of prey) {
              const d = this.dist(b.tx, b.ty, t.x, t.y);
              if (d > DRONE_CHASE_R || d < 6) continue;
              const go = Math.min(d, DRONE_CHASE_SPEED * dt) / d;
              b.tx += (t.x - b.tx) * go;
              b.ty += (t.y - b.ty) * go;
              break;
            }
          }
          const a = this.vizT * 6 + b.seed;
          steer(b, b.tx + Math.cos(a) * 12, b.ty + Math.sin(a) * 10, SORTIE_SPEED);
          if (b.until && now >= b.until) this.goHome(owner, b);
          break;
        }
        case 'pincer': {
          // The claw is one shape: its bees hold their places in it tightly rather than flying there.
          const p = jaw(b);
          const k = 1 - Math.exp(-dt * 22);
          const nx = b.x + (p.x - b.x) * k;
          const ny = b.y + (p.y - b.y) * k;
          const step = Math.hypot(nx - b.x, ny - b.y);
          const cap = PINCER_SPEED * dt;
          const m = step > cap ? cap / step : 1;
          b.vx = ((nx - b.x) * m) / Math.max(dt, 1e-4);
          b.vy = ((ny - b.y) * m) / Math.max(dt, 1e-4);
          b.x += (nx - b.x) * m;
          b.y += (ny - b.y) * m;
          if (step > 0.5) b.heading = Math.atan2(b.vy, b.vx);
          break;
        }
        case 'out':
          steer(b, b.tx, b.ty, FLEE_OUT_SPEED, 10);
          if (this.dist(b.x, b.y, b.tx, b.ty) < 8) b.state = 'perch';
          break;
        case 'perch':
          b.vx = b.vy = 0;
          b.x = b.tx + wob * 0.5; b.y = b.ty;
          break;
        case 'back':
          steer(b, f.x, f.y, FLEE_BACK_SPEED, 12);
          if (this.dist(b.x, b.y, f.x, f.y) < 26) {
            b.state = b.guard ? 'swarm' : s.queen ? 'queen' : 'swarm';
            if (s.queen && !b.guard) this.unregister(owner, b);
          }
          break;
        case 'queen':
          b.x = f.x; b.y = f.y; b.vx = b.vy = 0;
          break;
        default:
          break;
      }
      // A honey-fed bee draws a golden ribbon.
      if (now < b.rushUntil && b.state !== 'comb' && b.state !== 'queen') {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 9) b.trail.shift();
      } else if (b.trail.length) b.trail.shift();
    }
  }

  /** A job is done: home to the swarm (a guard home to the Queen, where it disappears). */
  private goHome(owner: Owner, b: Bee): void {
    b.state = b.guard ? 'back' : 'swarm';
    b.until = 0;
    if (!b.guard && this.side(owner).queen) b.state = 'back';
  }

  private updatePincer(owner: Owner): void {
    const s = this.side(owner);
    const p = s.pincer;
    if (!p) return;
    const f = this.fighter(owner);
    const e = this.now - p.start;
    const team = [...s.bees, ...s.guards].filter((b) => b.state === 'pincer');
    if (e >= PINCER_OPEN_MS * 0.5 && this.simulates(owner)) {
      const dmg = new Map<Fighter, number>();
      for (const t of this.targetsOf(owner)) {
        const reach = BEE_R + this.bodyR(t) + 4;
        for (const b of team) {
          if (b.hit.has(t) || this.dist(b.x, b.y, t.x, t.y) > reach) continue;
          b.hit.add(t);
          dmg.set(t, (dmg.get(t) ?? 0) + this.pincerDmg(owner) * this.mult(b));
        }
      }
      for (const [t, d] of dmg) {
        this.hit(owner, t, d);
        this.fx(owner).sting(t.x, t.y - 6, false);
        this.stat(owner, 'pincerSmashes', Math.round(d / this.pincerDmg(owner)));
      }
    }
    if (!p.snapped && e >= PINCER_OPEN_MS + PINCER_SNAP_MS) {
      p.snapped = true;
      const tip = { x: f.x + Math.cos(p.ang) * (p.reach + PINCER_OVERSHOOT), y: f.y + Math.sin(p.ang) * (p.reach + PINCER_OVERSHOOT) };
      this.fx(owner).snap(tip.x, tip.y, p.ang);
      this.sfx(owner, 'clang', tip.x, 1.6, 0.4);
    }
    if (e >= PINCER_OPEN_MS + PINCER_SNAP_MS + PINCER_HOLD_MS || !team.length) {
      for (const b of team) this.goHome(owner, b);
      s.pincer = null;
    }
  }

  private updateFlee(owner: Owner): void {
    const s = this.side(owner);
    const fl = s.flee;
    if (!fl) return;
    const now = this.now;
    const team = [...s.bees, ...s.guards].filter((b) => b.state === 'out' || b.state === 'perch');
    if (!fl.launched && (now - fl.start >= FLEE_WAIT_MS || team.every((b) => b.state === 'perch'))) {
      fl.launched = true;
      fl.queue = Phaser.Utils.Array.Shuffle([...team]);
      fl.nextAt = now;
    }
    if (fl.launched) {
      while (fl.queue.length && now >= fl.nextAt) {
        const b = fl.queue.shift()!;
        if (b.state === 'out' || b.state === 'perch') { b.state = 'back'; b.hit.clear(); }
        fl.nextAt += FLEE_GAP_MS;
      }
      if (!fl.queue.length && !team.length) s.flee = null;
    }
    // The way home goes through whatever is in it.
    if (!this.simulates(owner)) return;
    const back = [...s.bees, ...s.guards].filter((b) => b.state === 'back');
    if (!back.length) return;
    for (const t of this.targetsOf(owner)) {
      const reach = BEE_R + this.bodyR(t);
      for (const b of back) {
        if (b.hit.has(t) || this.dist(b.x, b.y, t.x, t.y) > reach) continue;
        b.hit.add(t);
        this.hit(owner, t, FLEE_DMG * this.mult(b));
        this.fx(owner).sting(b.x, b.y, b.guard);
      }
    }
  }

  private updateComb(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const c = s.comb;
    if (!c) return;
    const f = this.fighter(owner);
    const now = this.now;
    const cap = s.base + BONUS_HP;
    if (!c.body.active || c.body.hp <= 0 || now - c.born >= COMB_MS) {
      this.burst(owner);
      return;
    }
    c.body.place(c.x, c.y);
    // Bees that touch it go in while there is room and they have room to fill.
    for (const b of s.bees) {
      if (b.state !== 'swarm' && b.state !== 'back') continue;
      if (b.hp >= cap - 0.01 || this.dist(b.x, b.y, c.x, c.y) > COMB_R + BEE_R) continue;
      const cell = c.cells.indexOf(null);
      if (cell < 0) break;
      c.cells[cell] = b;
      b.cell = cell;
      b.state = 'comb';
      b.trail = [];
      this.unregister(owner, b);
    }
    const step = COMB_R * 0.8 * Math.sqrt(3);
    for (let i = 0; i < COMB_CELLS; i++) {
      const b = c.cells[i];
      if (!b) continue;
      const ang = i * Math.PI / 3;
      b.x = c.x + Math.cos(ang) * step * 0.7;
      b.y = c.y + Math.sin(ang) * step * 0.7;
      b.vx = b.vy = 0;
      c.honey = Math.min(HONEY_MAX, c.honey + HONEY_PER_BEE_S * this.brew(owner) * dt);
      if (this.simulates(owner)) {
        const h = Math.min(COMB_HEAL * dt, cap - b.hp);
        if (h > 0) {
          b.hp += h;
          if (b.body) b.body.hp = b.hp;
          f.maxHp = s.bees.reduce((n, x) => n + Math.max(s.base, x.hp), 0);
          f.hp = Math.min(f.maxHp, f.hp + h);
          c.honey = Math.min(HONEY_MAX, c.honey + h * HONEY_PER_HP * this.brew(owner));
        }
      }
      if (b.hp >= cap - 0.01) {
        // Full, and then some: out it goes, on a honey rush, to make room for the next.
        c.cells[i] = null;
        b.cell = -1;
        b.rushUntil = now + RUSH_MS;
        const a = ang + (Math.random() - 0.5) * 0.6;
        b.vx = Math.cos(a) * 260; b.vy = Math.sin(a) * 260;
        if (s.queen) b.state = 'queen';
        else { b.state = 'swarm'; this.register(owner, b); }
        this.fx(owner).sting(b.x, b.y, false);
      }
    }
  }

  private updateShards(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!s.shards.length) return;
    const now = this.now;
    const keep: Shard[] = [];
    for (const sh of s.shards) {
      const spec = BLASTS[sh.gen];
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += dt * 8;
      const b = this.api.bounds;
      const hitWall = sh.x < b.left + 6 || sh.x > b.right - 6 || sh.y < b.top + 6 || sh.y > b.bottom - 6;
      if (now - sh.born < spec.ms && !hitWall) { keep.push(sh); continue; }
      const at = this.clampToArena(sh.x, sh.y, 6);
      this.blast(owner, at.x, at.y, sh.gen);
      if (sh.left > 0) {
        const before = s.shards;
        s.shards = keep;
        this.splitShards(owner, at.x, at.y, sh.gen + 1, sh.left - 1, sh.rot);
        s.shards = before;
      }
    }
    s.shards = keep;
  }

  /** Formation sting, the sortie's sting and the Queen's aura: one hit per target per tick. */
  private sting(owner: Owner): void {
    const s = this.side(owner);
    if (this.now < s.contactAt) return;
    s.contactAt = this.now + CONTACT_TICK_MS;
    if (!this.simulates(owner)) return;
    const f = this.fighter(owner);
    const form = FORM_STING[s.formation] * (this.focus(owner, 'drone') ? DRONE_STING_MULT : 1);
    const swarm = s.bees.filter((b) => b.state === 'swarm');
    const sortie = [...s.bees, ...s.guards].filter((b) => b.state === 'sortie' && b.until > 0);
    let any = false;
    for (const t of this.targetsOf(owner)) {
      const reach = BEE_R + this.bodyR(t);
      let sum = 0;
      let count = 0;
      for (const b of swarm) {
        if (count >= CONTACT_CAP) break;
        if (this.dist(b.x, b.y, t.x, t.y) > reach) continue;
        sum += CONTACT_PER_BEE * form * this.mult(b);
        count++;
      }
      for (const b of sortie) {
        if (this.dist(b.x, b.y, t.x, t.y) > SORTIE_R + this.bodyR(t) * 0.5) continue;
        sum += SORTIE_PER_BEE * this.mult(b);
      }
      if (s.queen && this.dist(f.x, f.y, t.x, t.y) <= QUEEN_R + this.bodyR(t)) sum += QUEEN_STING;
      if (sum <= 0) continue;
      this.hit(owner, t, sum);
      this.fx(owner).sting(t.x + (Math.random() - 0.5) * 16, t.y + (Math.random() - 0.5) * 16, !!s.queen);
      this.stat(owner, 'stings');
      any = true;
    }
    s.stingPulse = any ? 1 : s.stingPulse;
  }

  // ── Mastery: Honey Shell ───────────────────────────────────────────────

  private updateShell(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.simulates(owner)) return;
    if (!this.masteryOn(owner)) { f.waxHoneyShell = false; s.shellShown = false; return; }
    if (f.waxHoneyShellPops > s.shellPops) {
      s.shellPops = f.waxHoneyShellPops;
      s.shellAt = this.now + SHELL_REGROW_MS;
      s.shellShown = false;
      this.fx(owner).shellCrack(f.x, f.y);
      this.sfx(owner, 'shield-break', f.x, 1.3, 0.55);
      this.relay(owner, 'wxb-sh:0');
    }
    if (!f.waxHoneyShell && this.now >= s.shellAt) {
      f.waxHoneyShell = true;
      s.shellShown = true;
      this.fx(owner).shellForm(f.x, f.y);
      this.relay(owner, 'wxb-sh:1');
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    let anyone = false;
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      const s = this.side(owner);
      const wax = this.isWax(owner) && this.alive(f);
      if (wax && !s.ready) this.setupSide(owner);
      if (!this.isWax(owner) && s.ready) this.teardownSide(owner, f ?? null);
      if (wax && s.ready) { this.updateSide(owner, dt); anyone = true; }
      else if (s.ready) {
        // Dead: the last bee has fallen. Nothing of it can be hit any more; the comb's shards
        // still finish their flight.
        for (const b of s.bees) if (b.state !== 'dead') this.killBee(owner, b);
        if (s.comb) this.removeComb(owner);
        this.updateShards(owner, dt);
        anyone = true;
      }
      if (s.shards.length || s.falls.length) anyone = true;
    }
    if (!anyone && !this.groundGfx) return;
    this.vizT += dt;
    this.ensureLayers();
    this.paint();
  }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (this.api.elementId !== 'wax') return;
    const p = this.api.player;
    const s = this.sides.player;
    if (!this.alive(p) || !s.ready) return;
    s.aimX = mouseX;
    s.aimY = mouseY;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey, spaceKey } = this.api;
    if (just(spaceKey)) this.cycleFormation('player');
    if (pointer.leftButtonDown() && this.canSwarm('player')) p.castAbility(WAX_ID.swarm, ctx());
    if (just(eKey)) p.castAbility(WAX_ID.pincher, ctx());
    if (just(rKey)) {
      if (s.comb) this.burst('player');
      else p.castAbility(WAX_ID.comb, ctx());
    }
    if (just(fKey)) p.castAbility(WAX_ID.flee, ctx());
    if (just(qKey)) p.castAbility(WAX_ID.queen, ctx());
  }

  claimsSpace(): boolean { return this.isWax('player') && this.sides.player.ready; }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private speedMult(owner: Owner): number {
    const s = this.side(owner);
    if (!this.isWax(owner) || !s.ready) return 1;
    return s.queen ? QUEEN_SPEED : FORM_SPEED[s.formation];
  }

  getBarRatio(abilityId: string): number | null {
    if (!WAX_IDS.has(abilityId) || !this.isWax('player')) return null;
    const s = this.sides.player;
    if (abilityId === WAX_ID.comb && s.comb) return Phaser.Math.Clamp(s.comb.honey / HONEY_MAX, 0, 1);
    if (abilityId === WAX_ID.queen && s.queen) return Phaser.Math.Clamp((s.queen.until - this.now) / this.queenMs('player'), 0, 1);
    if (abilityId === WAX_ID.swarm && s.ready && !this.canSwarm('player')) return 0;
    return null;
  }

  replayNet(id: string): boolean {
    if (!id.startsWith('wxb-')) return false;
    const [head, arg] = id.split(':');
    if (head === 'wxb-fm') {
      const s = this.sides.npc;
      if (s.ready) { s.formation = Phaser.Math.Clamp(Number(arg) || 0, 0, FORMATIONS.length - 1); s.formAt = this.now; }
    } else if (head === 'wxb-cb') {
      if (this.sides.npc.comb) this.burst('npc');
    } else if (head === 'wxb-ch') {
      // Our comb, hit on the other machine.
      const c = this.sides.player.comb;
      if (c) c.body.hp = Math.max(0, c.body.hp - (Number(arg) || 0));
    } else if (head === 'wxb-sh') {
      const s = this.sides.npc;
      const on = arg === '1';
      const f = this.api.npc;
      if (this.alive(f) && on !== s.shellShown) {
        if (on) this.nfx.shellForm(f.x, f.y); else this.nfx.shellCrack(f.x, f.y);
      }
      s.shellShown = on;
    }
    return true;
  }

  // ── The bot ────────────────────────────────────────────────────────────

  /** Bees of this side that are hurt (below their normal health). */
  private woundedShare(owner: Owner): number {
    const s = this.side(owner);
    const living = this.livingBees(owner);
    if (!living.length) return 0;
    return living.filter((b) => b.hp < s.base * 0.75).length / living.length;
  }

  /** Synergy: a comb with room is where a wounded swarm should be standing. Side-effect-free. */
  npcCombHealSpot(): Pt | null {
    const s = this.sides.npc;
    const c = s.comb;
    if (!c || s.queen) return null;
    if (!c.cells.includes(null)) return null;
    if (!s.bees.some((b) => b.state === 'swarm' && b.hp < s.base + BONUS_HP - 0.5)) return null;
    return { x: c.x, y: c.y };
  }

  /** Synergy: the comb is worth bursting now (the target is in the hex, it is about to break, or it is full). */
  npcCombBurstReady(t: Fighter): boolean {
    const c = this.sides.npc.comb;
    if (!c) return false;
    if (inHex(t.x, t.y, c.x, c.y, BLASTS[0].r * 0.85)) return true;
    if (c.body.hp < c.hpMax * 0.3) return true;
    const tier = this.combTier('npc', c.honey);
    return tier >= 2 && this.dist(t.x, t.y, c.x, c.y) < 220;
  }

  /** Synergy: bees fresh from the comb hit half again as hard — spend them in a Pincher. */
  npcRushing(): number {
    return this.sides.npc.bees.filter((b) => b.state === 'swarm' && this.now < b.rushUntil).length;
  }

  private botFormation(b: KitBot): void {
    const s = this.sides.npc;
    if (this.now - s.formAt < NPC_FORM_MS || s.queen) return;
    let want = 0;
    if (b.hpRatio < 0.35) want = 3;
    else if (b.dist < 95) want = 1;
    else if (b.dist > 120 && b.dist < 240) want = 2;
    if (want !== s.formation) this.cycleFormation('npc', want);
  }

  bot(b: KitBot): string | null {
    const s = this.sides.npc;
    if (!s.ready) return null;
    const t = b.target;
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    this.botFormation(b);

    // Cluster Comb → the burst: in the hex, about to break, or full of honey.
    if (s.comb && this.npcCombBurstReady(t)) { this.burst('npc'); return WAX_ID.comb; }
    // Cluster Comb → healing: a wounded swarm goes and sits on it.
    const spot = this.npcCombHealSpot();
    if (spot) b.moveToward(spot.x, spot.y, 18);

    if (!b.skipSpecials) {
      // A comb at its own feet once the swarm is worn: the bees heal and the honey brews.
      // (Honeypot: it always splits, so it is also dropped straight on whoever is near.)
      if (!s.comb && this.focus('npc', 'honeypot') && b.dist < 300) { const c = cast(WAX_ID.comb, t.x, t.y); if (c) return c; }
      if (!s.comb && !s.queen && this.woundedShare('npc') > 0.3) { const c = cast(WAX_ID.comb, b.self.x, b.self.y); if (c) return c; }
      // Honey rush → Pincher: the fed bees smash half again as hard.
      if (this.npcRushing() >= 4 && b.dist < 240) { const c = cast(WAX_ID.pincher, t.x, t.y); if (c) return c; }
      // A thin swarm in a close fight is one blast from gone: be the Queen instead.
      const alive = this.livingBees('npc').length;
      const reign = this.focus('npc', 'monarch');
      if (!s.queen && (b.hpRatio < (reign ? 0.8 : 0.5) || alive < (reign ? 20 : 12)) && b.dist < 320) { const c = cast(WAX_ID.queen); if (c) return c; }
      // Target on top of the swarm: scatter to the walls and come back through them.
      if (b.dist < 110 && b.hpRatio < 0.75) { const c = cast(WAX_ID.flee); if (c) return c; }
      if (b.dist > 60 && b.dist < 230) { const c = cast(WAX_ID.pincher, t.x, t.y); if (c) return c; }
    }
    if (b.dist < SORTIE_RANGE && this.canSwarm('npc')) return cast(WAX_ID.swarm, t.x, t.y);
    return null;
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────

  reset(): void {
    // `reset()` runs before the new fighters exist: plain fields only, and our own bodies.
    for (const owner of BOTH) {
      const s = this.side(owner);
      for (const b of s.bees) if (b.body?.active) b.body.destroy();
      if (s.comb?.body.active) s.comb.body.destroy();
    }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.vizT = 0;
    for (const g of [this.groundGfx, this.airGfx]) g?.destroy();
    this.groundGfx = this.airGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(8.4);
  }

  // ── Painting ───────────────────────────────────────────────────────────

  private paint(): void {
    const ground = this.groundGfx!;
    const air = this.airGfx!;
    ground.clear(); air.clear();
    const t = this.vizT;
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const tint = this.col(owner);
      const f = this.fighter(owner);
      const royal = this.masteryOn(owner);
      for (const fl of s.falls) drawFallenBee(ground, tint, fl.x, fl.y, (now - fl.at) / 700);
      if (s.comb) {
        const c = s.comb;
        drawComb(ground, tint, c.x, c.y, t, {
          occupied: c.cells.map((x) => !!x), honey: c.honey / HONEY_MAX, hp: c.body.hp / c.hpMax, seed: c.seed,
          alpha: Math.min(1, (now - c.born) / 200),
        });
      }
      for (const sh of s.shards) drawCombShard(air, tint, sh.x, sh.y, BLASTS[sh.gen].size, sh.rot);
      if (!s.ready || !this.alive(f)) continue;
      s.stingPulse = Math.max(0, s.stingPulse - 0.08);
      const fade = f.forceInvisible ? (owner === 'player' ? 0.4 : 0) : 1;
      if (fade <= 0) continue;
      if (s.queen) {
        drawQueen(air, tint, f.x, f.y, f.facingAngle ?? 0, t, fade, royal, s.stingPulse);
      }
      const all = [...s.bees, ...s.guards];
      for (const b of all) if (b.trail.length > 1) drawHoneyTrail(air, tint, b.trail, fade);
      for (const b of all) {
        if (b.state === 'dead' || b.state === 'comb' || b.state === 'queen') continue;
        const heading = b.state === 'perch' ? Math.atan2(f.y - b.y, f.x - b.x) : b.heading;
        drawBee(air, tint, b.x, b.y, heading, t, b.seed, {
          guard: b.guard, honey: now < b.rushUntil, hurt: b.guard ? 0 : 1 - b.hp / s.base, alpha: fade, royal,
          scale: b.guard ? 1.05 : 1,
        });
      }
      if (s.shellShown && !s.queen) drawHoneyShell(air, tint, f.x, f.y, 84, t, 0.7 * fade);
      else if (s.shellShown) drawHoneyShell(air, tint, f.x, f.y, 44, t, 0.7 * fade);
    }
  }
}

export { WAX };
