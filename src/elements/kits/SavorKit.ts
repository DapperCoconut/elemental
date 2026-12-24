import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  Food, FoodKind, SAVOR, SavorAvatar, SavorFx,
  drawCleaver, drawCustomer, drawFood, drawOrderBubble, drawOven, drawPaste, drawStarSign, foodColor,
} from './SavorVisuals';

const BOTH: Owner[] = ['player', 'npc'];
const KINDS: FoodKind[] = ['wheat', 'meat', 'veg'];

export const SAVOR_ELEMENT_ID = 'gum';
export const SAVOR_ID = {
  cleave: 'savor-cleave',
  serve: 'savor-serve',
  season: 'savor-season',
  cook: 'savor-cook',
  rush: 'savor-lunch-rush',
};

// ── Order Up (passive) ───────────────────────────────────────────────────────
const LINE_SIZE = 4;
const LINE_GAP = 40;
const LINE_INSET = 26;
const LINE_REFILL_MS = 1400;
const WALK_SPEED = 120;
const PATIENCE_MS = 18000;
const PATIENCE_PER_EXTRA_MS = 7000;
const PATIENCE_PER_COOKED_MS = 4000;
/** A meal reaching the customers' wall this close (x) to the front of the line is caught. */
const CATCH_SPAN = 150;
const CATCH_R = 46;
const STARS_START = 1;
const STARS_MAX = 5;
const STAR_SERVED = 0.3;
const STAR_SERVED_FAST = 0.4;
const STAR_WRONG = -0.2;
const STAR_TIMEOUT = -0.4;
const STAR_RUSH_ITEM = 0.15;
/** A mix's every ingredient buff is raised this much per extra ingredient asked for. */
const COMBO_STEP = 0.3;
/** A meal that does not match the order still gets eaten, at this fraction. */
const WRONG_MEAL = 0.4;
const BUFF_MS = 10000;
const RESIST_CAP = 0.45;
const DMG_CAP = 0.6;
const SPEED_CAP = 0.6;
/** Per item eaten: [resist, damage, speed, heal]. */
const EAT: Record<string, [number, number, number, number]> = {
  wheat: [0.08, 0, 0, 3],
  bread: [0.15, 0, 0, 8],
  rawMeat: [0, 0.1, 0, 0],
  meat: [0, 0.16, 0, 8],
  rawVeg: [0, 0, 0.1, 3],
  veg: [0, 0, 0.18, 8],
};
const RAW_MEAT_SELF_DMG = 6;

// ── Cleave (Click) ───────────────────────────────────────────────────────────
const KNIVES = 3;
const KNIFE_SPEED = 860;
const KNIFE_DMG = 22;
const KNIFE_R = 12;
const KNIFE_PICK_R = 30;
const BLOB_MS = 15000;

// ── Serve (E) ────────────────────────────────────────────────────────────────
const STACK_MAX = 5;
const MEAL_SPEED = 600;
const MEAL_RANGE = 900;
const MEAL_R = 12;
const MEAL_DMG = 4;
const MEAL_DMG_PER_ITEM = 3;
const DEBUFF_MS = 5000;
/** Per item thrown at an enemy: [vulnerability, damage nerf, slow]. */
const THROWN: Record<string, [number, number, number]> = {
  wheat: [0.06, 0, 0],
  bread: [0.12, 0, 0],
  rawMeat: [0, 0.08, 0],
  meat: [0, 0.14, 0],
  rawVeg: [0, 0, 0.15],
  veg: [0, 0, 0.25],
};
const POISON_DPS = 4;
const POISON_MS = 4000;
const VULN_CAP = 0.5;
const NERF_CAP = 0.5;
const SLOW_CAP = 0.6;

// ── Season (R) ───────────────────────────────────────────────────────────────
const SEASON_RANGE = 180;
const SEASON_HALF = 0.62;
const SEASON_CUT = 0.08;
const SEASON_MS = 4000;
const SEASON_WOUND = 0.25;
const WOUND_WINDOW_MS = 3000;
/** A paste lump rolls the front customer's ingredients this many times as often. */
const ORDER_WEIGHT = 3;

// ── Cook (F) ─────────────────────────────────────────────────────────────────
const OVEN_AHEAD = 56;
const OVEN_MS = 12000;
const OVEN_SLAM_R = 72;
const OVEN_SLAM_DMG = 20;
const OVEN_KNOCK = 150;
const OVEN_DEPOSIT_R = 48;
const OVEN_SLOTS = 4;
const COOK_MS = 2400;
const OVEN_GRAB_R = 30;
const OVEN_HOLD_MS = 2000;
const OVEN_BURN_DMG = 5;
const OVEN_BURN_TICK = 400;
const OVEN_SPIT_PX = 150;
const OVEN_IMMUNE_MS = 4000;
const HOMING_SPEED = 420;

// ── Lunch Rush (Q) ───────────────────────────────────────────────────────────
const RUSH_BASE = 3;
const RUSH_PER_STAR = 2;
const RUSH_SPEED = 620;
const RUSH_STAGGER_MS = 900;
const RUSH_DMG = 10;
const RUSH_DMG_PER_STAR = 2;
const RUSH_R = 16;
const RUSH_KNOCK = 70;
const RUSH_REFILL_MS = 3000;

// Focuses
/** Butcher: a fourth cleaver, and every one comes back off the first wall. */
const BUTCHER_KNIVES = 4;
const BUTCHER_BOUNCE_DMG = 12;
const BUTCHER_STACK = 3;
/** Five Star: the customers are the build. */
const FIVE_STAR_MEAL = 1.4;
const FIVE_STAR_PATIENCE = 1.5;
const FIVE_STAR_KNIFE_DMG = 15;
/** Slow Roast: the oven drags people in and keeps them. */
const ROAST_PULL_R = 140;
const ROAST_PULL_SPEED = 80;
const ROAST_HOLD_MS = 3000;
const ROAST_KNIVES = 2;
const ROAST_PATIENCE = 0.6;

interface Pt { x: number; y: number }

interface Knife {
  state: 'held' | 'fly' | 'stuck';
  x: number; y: number; vx: number; vy: number; ang: number;
  paste: boolean; hits: Set<Fighter>; traveled: number;
  /** Butcher focus: it has already come back off a wall. */
  bounced: boolean;
}
interface Blob { id: number; x: number; y: number; until: number; seed: number }
interface Customer {
  order: Food[];
  patience: number;
  /** `now` when this customer reached the front (0 while waiting behind). */
  frontAt: number;
  x: number; y: number;
  seed: number;
  happy: number;
  leaving: { vx: number; until: number } | null;
}
interface Meal { x: number; y: number; vx: number; vy: number; items: Food[]; traveled: number; spin: number }
interface Cooking { food: Food; done: number }
interface Oven {
  x: number; y: number; born: number; until: number;
  cooking: Cooking[];
  victim: Fighter | null; victimUntil: number; nextBurn: number;
  immune: Map<Fighter, number>;
  open: number;
}
interface Homing { food: Food; x: number; y: number }
interface Runner { x: number; y: number; vx: number; startAt: number; hits: Set<Fighter>; seed: number; gone: boolean }
interface Buffs { resist: number; dmg: number; speed: number; resistUntil: number; dmgUntil: number; speedUntil: number }

interface Side {
  knives: Knife[];
  blobs: Blob[];
  stack: Food[];
  queue: Customer[];
  stars: number;
  refillAt: number;
  meals: Meal[];
  oven: Oven | null;
  homing: Homing[];
  runners: Runner[];
  buffs: Buffs;
  nextBlob: number;
}

interface Debuff { kind: 'vuln' | 'nerf' | 'slow'; v: number; until: number }
interface Victim {
  debuffs: Debuff[];
  poison: { until: number; acc: number; by: Owner } | null;
  hpLog: { t: number; d: number }[];
  lastHp: number;
}
interface Knock { f: Fighter; vx: number; vy: number; until: number }

const makeKnife = (): Knife => ({ state: 'held', x: 0, y: 0, vx: 0, vy: 0, ang: 0, paste: false, hits: new Set(), traveled: 0, bounced: false });
const makeBuffs = (): Buffs => ({ resist: 0, dmg: 0, speed: 0, resistUntil: 0, dmgUntil: 0, speedUntil: 0 });
const makeSide = (): Side => ({
  knives: Array.from({ length: KNIVES }, makeKnife), blobs: [], stack: [], queue: [], stars: STARS_START,
  refillAt: 0, meals: [], oven: null, homing: [], runners: [], buffs: makeBuffs(), nextBlob: 1,
});

/** The table key for a food: wheat / bread / rawMeat / meat / rawVeg / veg. */
function foodKey(f: Food): string {
  if (f.kind === 'wheat') return f.cooked ? 'bread' : 'wheat';
  if (f.kind === 'meat') return f.cooked ? 'meat' : 'rawMeat';
  return f.cooked ? 'veg' : 'rawVeg';
}

/** Food ⇄ one letter for the wire: w b m M v V. */
const FOOD_CODE: Record<string, string> = { wheat: 'w', bread: 'b', rawMeat: 'm', meat: 'M', rawVeg: 'v', veg: 'V' };
function encodeFoods(list: Food[]): string { return list.map((f) => FOOD_CODE[foodKey(f)]).join(''); }
function decodeFoods(s: string): Food[] {
  const out: Food[] = [];
  for (const ch of s) {
    if (ch === 'w') out.push({ kind: 'wheat', cooked: false });
    else if (ch === 'b') out.push({ kind: 'wheat', cooked: true });
    else if (ch === 'm') out.push({ kind: 'meat', cooked: false });
    else if (ch === 'M') out.push({ kind: 'meat', cooked: true });
    else if (ch === 'v') out.push({ kind: 'veg', cooked: false });
    else if (ch === 'V') out.push({ kind: 'veg', cooked: true });
  }
  return out;
}

/** A small seeded generator, so both machines can run the same rush from one number. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Savor (id `gum`) — a line cook with three butcher's cleavers and a plate on its head. See
 * `src/elements/gum.ts`.
 *
 * - **Order Up** (passive) — a line of customers stands along the top wall (the bot's along the
 *   bottom). The one at the front wants a food or a mix; a meal Served to them buffs the cook by
 *   what was in it (wheat/bread resist, meat damage — raw meat hurts —, veg speed, and heals),
 *   more the fuller their patience bar, and a full mix raises every ingredient it asked for. Served
 *   in time raises the restaurant's stars; a customer who gives up lowers them.
 * - **Cleave** — throw one of three cleavers. It pierces, sticks in the wall, and has to be walked
 *   over to pick up. A cleaver that went through an enemy carries a lump of grey paste.
 * - **Serve** — throw the whole plate. Customers eat it; enemies are debuffed by it.
 * - **Season** — a cone that trims every enemy stat and stings for 25% of their last 3s of
 *   damage; on paste it turns the paste into wheat, raw meat or raw veg on the plate (weighted to
 *   what the front customer wants).
 * - **Cook** — slam down an oven. Raw food carried (or served) into it is cooked and flies back;
 *   enemies who walk into it are swallowed, burned and spat out.
 * - **Lunch Rush** — the line stampedes across the arena (more customers the more stars), and
 *   the plate is eaten on the spot for perfect-order buffs and stars.
 *
 * Buffs and debuffs land on `Fighter.savorArmorMult` / `savorIncomingMult` (duels), plus
 * `savorOutgoingMult` / `savorSlowMult` on husks; this kit is the single writer. Online the owner's
 * sim decides orders, rolls, hits and captures; what the other machine cannot derive travels as
 * `svr-*` pseudo-casts (see `replayNet`), with x mirrored.
 */
export class SavorKit implements KitModule {
  readonly id = SAVOR_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pfx: SavorFx;
  private readonly nfx: SavorFx;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private fieldGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private victims = new Map<Fighter, Victim>();
  private touched = new Set<Fighter>();
  private holds = new Map<Fighter, number>();
  private knocks: Knock[] = [];
  private lastQueueSig: Record<Owner, string> = { player: '', npc: '' };
  private lastStackSig: Record<Owner, string> = { player: '', npc: '' };
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pfx = new SavorFx(api.scene, (c) => api.color('player', c));
    this.nfx = new SavorFx(api.scene, (c) => api.color('npc', c));
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): (c: number) => number { return (c) => this.api.color(owner, c); }
  private fx(owner: Owner): SavorFx { return owner === 'player' ? this.pfx : this.nfx; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private isSavor(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === SAVOR_ELEMENT_ID : this.api.npcElementId === SAVOR_ELEMENT_ID;
  }

  private focus(owner: Owner, name: 'butcher' | 'five-star' | 'slow-roast'): boolean {
    return this.api.hasFocus(owner, `gum-${name}`);
  }
  private focused(owner: Owner): boolean {
    return this.focus(owner, 'butcher') || this.focus(owner, 'five-star') || this.focus(owner, 'slow-roast');
  }
  private knifeCap(owner: Owner): number {
    return this.focus(owner, 'butcher') ? BUTCHER_KNIVES : this.focus(owner, 'slow-roast') ? ROAST_KNIVES : KNIVES;
  }
  private knifeDmg(owner: Owner, k: Knife): number {
    return k.bounced ? BUTCHER_BOUNCE_DMG : this.focus(owner, 'five-star') ? FIVE_STAR_KNIFE_DMG : KNIFE_DMG;
  }
  private stackMax(owner: Owner): number { return this.focus(owner, 'butcher') ? BUTCHER_STACK : STACK_MAX; }
  private ovenHold(owner: Owner): number { return this.focus(owner, 'slow-roast') ? ROAST_HOLD_MS : OVEN_HOLD_MS; }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private owns(f: Fighter): boolean { return !f.netGhost; }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  /** x as the other machine sees it (online arenas are mirrored). */
  private mx(x: number): number { return Math.round(this.api.width - x); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0 || !this.alive(t)) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  private clampToArena(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private place(f: Fighter, x: number, y: number): void {
    if (!this.owns(f)) return;
    const p = this.clampToArena(x, y, this.bodyR(f));
    f.setPosition(p.x, p.y);
    (f.body as Phaser.Physics.Arcade.Body | null)?.updateFromGameObject?.();
  }

  private hold(f: Fighter, ms: number): void {
    if (!this.owns(f)) return;
    this.holds.set(f, Math.max(this.holds.get(f) ?? 0, this.now + ms));
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  private knock(owner: Owner, f: Fighter, dx: number, dy: number, ms = 240): void {
    if (f.netGhost) {
      if (f === this.api.npc) this.relay(owner, `svr-kb:${Math.round(-dx)}:${Math.round(dy)}`);
      return;
    }
    if (f.unstoppable) return;
    const sec = ms / 1000;
    this.knocks = this.knocks.filter((k) => k.f !== f);
    this.knocks.push({ f, vx: dx / sec, vy: dy / sec, until: this.now + ms });
  }

  private nearest(owner: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bestD = within;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    const t = this.nearest(owner, f.x, f.y);
    return t ? Math.atan2(t.y - f.y, t.x - f.x) : f.facingAngle;
  }

  private victim(f: Fighter): Victim {
    let v = this.victims.get(f);
    if (!v) { v = { debuffs: [], poison: null, hpLog: [], lastHp: f.hp }; this.victims.set(f, v); }
    return v;
  }

  // ── The line ───────────────────────────────────────────────────────────────

  /** The wall each side's customers stand against: the player's along the top, the bot's along the bottom. */
  private lineY(owner: Owner): number {
    const b = this.api.bounds;
    return owner === 'player' ? b.top + LINE_INSET : b.bottom - LINE_INSET;
  }

  private slotX(i: number): number {
    return this.api.bounds.centerX - 60 + i * LINE_GAP;
  }

  private newOrder(): Food[] {
    const r = Math.random();
    const n = r < 0.1 ? 3 : r < 0.42 ? 2 : 1;
    const kinds = Phaser.Utils.Array.Shuffle([...KINDS]).slice(0, n);
    return kinds.map((kind) => ({ kind, cooked: Math.random() < 0.3 }));
  }

  private patienceFor(owner: Owner, order: Food[]): number {
    const k = this.focus(owner, 'five-star') ? FIVE_STAR_PATIENCE : this.focus(owner, 'slow-roast') ? ROAST_PATIENCE : 1;
    return k * (PATIENCE_MS + (order.length - 1) * PATIENCE_PER_EXTRA_MS + order.filter((f) => f.cooked).length * PATIENCE_PER_COOKED_MS);
  }

  private addCustomer(owner: Owner, order: Food[], patience: number): void {
    const s = this.side(owner);
    s.queue.push({
      order, patience, frontAt: 0, x: this.api.bounds.right + 30, y: this.lineY(owner), seed: Math.random() * 97,
      happy: 0, leaving: null,
    });
  }

  private front(owner: Owner): Customer | null {
    return this.side(owner).queue.find((c) => !c.leaving) ?? null;
  }

  private waiting(owner: Owner): Customer[] {
    return this.side(owner).queue.filter((c) => !c.leaving);
  }

  /** 0…1 patience left on the front customer. */
  private patienceLeft(owner: Owner, c: Customer): number {
    if (!c.frontAt) return 1;
    return Phaser.Math.Clamp(1 - (this.now - c.frontAt) / c.patience, 0, 1);
  }

  /** Every item the order asks for is in the meal (a "cooked" ask needs the cooked form). */
  private matches(order: Food[], meal: Food[]): boolean {
    const pool = meal.slice();
    for (const want of order) {
      const i = pool.findIndex((f) => f.kind === want.kind && (!want.cooked || f.cooked));
      if (i < 0) return false;
      pool.splice(i, 1);
    }
    return true;
  }

  private leave(owner: Owner, c: Customer, good: boolean): void {
    c.leaving = { vx: good ? 160 : -160, until: this.now + 1800 };
    c.happy = good ? 1 : 0;
    if (good) this.fx(owner).served(c.x, c.y, true);
    else this.fx(owner).stormOff(c.x, c.y);
  }

  private bumpStars(owner: Owner, d: number): void {
    const s = this.side(owner);
    s.stars = Phaser.Math.Clamp(s.stars + d, 0, STARS_MAX);
  }

  private tickLine(owner: Owner, dt: number, up: boolean): void {
    const s = this.side(owner);
    const now = this.now;
    const ly = this.lineY(owner);
    // Walk everyone to their spot; leavers walk off.
    let i = 0;
    for (const c of s.queue) {
      c.happy = Math.max(0, c.happy - dt * 1.4);
      if (c.leaving) {
        c.x += c.leaving.vx * dt;
        continue;
      }
      const tx = this.slotX(i++);
      const d = tx - c.x;
      c.x += Math.sign(d) * Math.min(Math.abs(d), WALK_SPEED * 2 * dt);
      c.y = ly;
    }
    s.queue = s.queue.filter((c) => !c.leaving || now < c.leaving.until);
    if (!up || s.runners.length) return;
    const f = this.front(owner);
    if (f && !f.frontAt && Math.abs(f.x - this.slotX(0)) < 6) f.frontAt = now;
    if (!this.simulates(owner)) return;
    // The front customer gives up.
    if (f && f.frontAt && now - f.frontAt >= f.patience) {
      this.leave(owner, f, false);
      this.bumpStars(owner, STAR_TIMEOUT);
      this.sfx(owner, 'ui-denied', f.x, 0.9, 0.4);
    }
    // Refill.
    if (this.waiting(owner).length < LINE_SIZE && now >= s.refillAt) {
      const order = this.newOrder();
      this.addCustomer(owner, order, this.patienceFor(owner, order));
      s.refillAt = now + LINE_REFILL_MS;
    }
  }

  /** Online: the owner's line, stack and stars, whenever they change. */
  private syncOut(owner: Owner): void {
    if (owner !== 'player' || !this.api.isOnline || this.api.isInvasion) return;
    const s = this.side(owner);
    const q = this.waiting(owner);
    const fr = q[0];
    const left = fr ? Math.round(fr.frontAt ? fr.patience - (this.now - fr.frontAt) : fr.patience) : 0;
    const qSig = `${Math.round(s.stars * 100)}:${q.map((c) => `${c.order.map((o) => o.kind[0] + (o.cooked ? '1' : '0')).join('')}`).join('.')}:${fr ? Math.round(fr.patience) : 0}:${fr && fr.frontAt ? 1 : 0}`;
    if (qSig !== this.lastQueueSig[owner]) {
      this.lastQueueSig[owner] = qSig;
      this.relay(owner, `svr-q:${qSig}:${left}`);
    }
    const sSig = encodeFoods(s.stack);
    if (sSig !== this.lastStackSig[owner]) {
      this.lastStackSig[owner] = sSig;
      this.relay(owner, `svr-st:${sSig || '-'}`);
    }
  }

  // ── Buffs ──────────────────────────────────────────────────────────────────

  /**
   * The cook eats `items`. `factor` scales everything (patience left, a wrong meal); `combo`
   * names the ingredients a matched mix raises.
   */
  private eat(owner: Owner, items: Food[], factor: number, combo: FoodKind[]): void {
    if (!this.simulates(owner)) return;
    const f = this.fighter(owner);
    const s = this.side(owner);
    const b = s.buffs;
    const comboMult = 1 + COMBO_STEP * Math.max(0, combo.length - 1);
    const until = this.now + BUFF_MS;
    let heal = 0;
    let selfDmg = 0;
    for (const it of items) {
      const k = foodKey(it);
      const m = factor * (combo.includes(it.kind) ? comboMult : 1) * (this.focus(owner, 'five-star') ? FIVE_STAR_MEAL : 1);
      const [res, dmg, spd, hp] = EAT[k];
      if (res) { b.resist = Math.min(RESIST_CAP, (this.now < b.resistUntil ? b.resist : 0) + res * m); b.resistUntil = until; }
      if (dmg) { b.dmg = Math.min(DMG_CAP, (this.now < b.dmgUntil ? b.dmg : 0) + dmg * m); b.dmgUntil = until; }
      if (spd) { b.speed = Math.min(SPEED_CAP, (this.now < b.speedUntil ? b.speed : 0) + spd * m); b.speedUntil = until; }
      heal += hp * m;
      if (k === 'rawMeat') selfDmg += RAW_MEAT_SELF_DMG;
    }
    if (heal > 0 && this.alive(f)) f.heal(Math.round(heal));
    if (selfDmg > 0 && this.alive(f)) f.takeDamage(selfDmg, { selfInflicted: true, source: f });
    this.fx(owner).gulp(f.x, f.y, items.map(foodColor));
    this.sfx(owner, 'potion-drink', f.x, 1.1, 0.55);
  }

  /** The front customer catches a meal. */
  private feed(owner: Owner, items: Food[]): void {
    const c = this.front(owner);
    if (!c || !items.length) return;
    if (!this.simulates(owner)) { this.leave(owner, c, true); return; }
    const left = this.patienceLeft(owner, c);
    if (this.matches(c.order, items)) {
      this.eat(owner, items, 0.5 + 0.5 * left, c.order.map((o) => o.kind));
      // Five Star focus: a right order starts every buff's clock again.
      if (this.focus(owner, 'five-star')) {
        const b = this.side(owner).buffs;
        const until = this.now + BUFF_MS;
        if (this.now < b.resistUntil) b.resistUntil = until;
        if (this.now < b.dmgUntil) b.dmgUntil = until;
        if (this.now < b.speedUntil) b.speedUntil = until;
      }
      this.bumpStars(owner, STAR_SERVED + STAR_SERVED_FAST * left);
      this.leave(owner, c, true);
      this.sfx(owner, 'money', c.x, 1.2, 0.55);
    } else {
      this.eat(owner, items, WRONG_MEAL, []);
      this.bumpStars(owner, STAR_WRONG);
      this.leave(owner, c, false);
    }
  }

  // ── Debuffs ────────────────────────────────────────────────────────────────

  private debuff(owner: Owner, t: Fighter, kind: Debuff['kind'], v: number, ms: number): void {
    if (v <= 0) return;
    this.victim(t).debuffs.push({ kind, v, until: this.now + ms });
    this.touched.add(t);
    if (t.netGhost && t === this.api.npc && kind !== 'vuln') this.relay(owner, `svr-db:${kind[0]}:${Math.round(v * 1000)}:${ms}`);
  }

  private sumDebuff(f: Fighter, kind: Debuff['kind'], cap: number): number {
    const v = this.victims.get(f);
    if (!v) return 0;
    let sum = 0;
    for (const d of v.debuffs) if (d.kind === kind && this.now < d.until) sum += d.v;
    return Math.min(cap, sum);
  }

  private poison(owner: Owner, t: Fighter): void {
    if (!this.simulates(owner)) return;
    const v = this.victim(t);
    v.poison = { until: this.now + POISON_MS * t.statusDurMult, acc: v.poison?.acc ?? 0, by: owner };
  }

  /** Damage this body took in the last 3 seconds (every source). */
  private woundOf(f: Fighter): number {
    const v = this.victims.get(f);
    if (!v) return 0;
    const from = this.now - WOUND_WINDOW_MS;
    let sum = 0;
    for (const e of v.hpLog) if (e.t >= from) sum += e.d;
    return sum;
  }

  /** An enemy is hit by a served meal. */
  private mealHit(owner: Owner, t: Fighter, items: Food[]): void {
    this.fx(owner).splat(t.x, t.y, foodColor(items[0]));
    this.sfx(owner, 'slime-splat', t.x, 1.1, 0.55);
    if (!this.simulates(owner)) return;
    this.hit(owner, t, MEAL_DMG + MEAL_DMG_PER_ITEM * items.length);
    let vuln = 0, nerf = 0, slow = 0;
    let poison = false;
    for (const it of items) {
      const k = foodKey(it);
      const [a, b, c] = THROWN[k];
      vuln += a; nerf += b; slow += c;
      if (k === 'rawMeat') poison = true;
    }
    this.debuff(owner, t, 'vuln', vuln, DEBUFF_MS);
    this.debuff(owner, t, 'nerf', nerf, DEBUFF_MS);
    this.debuff(owner, t, 'slow', slow, DEBUFF_MS);
    if (poison) this.poison(owner, t);
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  knivesHeld(owner: Owner): number { return this.side(owner).knives.filter((k) => k.state === 'held').length; }
  stackSize(owner: Owner): number { return this.side(owner).stack.length; }

  /** Click: throw a cleaver. */
  doCleave(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const k = s.knives.find((kn) => kn.state === 'held');
    if (!k) return;
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    k.state = 'fly';
    k.x = f.x + Math.cos(ang) * 16;
    k.y = f.y + Math.sin(ang) * 16;
    k.vx = Math.cos(ang) * KNIFE_SPEED;
    k.vy = Math.sin(ang) * KNIFE_SPEED;
    k.ang = ang;
    k.paste = false;
    k.hits.clear();
    k.traveled = 0;
    k.bounced = false;
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, 'whoosh', f.x, 1.4, 0.45);
  }

  /** E: throw the whole plate. */
  doServe(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (!s.stack.length) return;
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.meals.push({
      x: f.x, y: f.y - 30, vx: Math.cos(ang) * MEAL_SPEED, vy: Math.sin(ang) * MEAL_SPEED,
      items: s.stack.slice(), traveled: 0, spin: 0,
    });
    s.stack = [];
    this.avatar(owner)?.play('dash', ang);
    this.sfx(owner, 'whoosh', f.x, 1, 0.5);
  }

  /** R: a cone of seasoning. */
  doSeason(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.fx(owner).seasonCone(f.x, f.y, ang, SEASON_RANGE, SEASON_HALF);
    this.avatar(owner)?.play('sweep', ang);
    this.sfx(owner, 'sparkle', f.x, 1.3, 0.5);
    const inCone = (x: number, y: number, pad = 0): boolean => {
      const d = Math.hypot(x - f.x, y - f.y);
      if (d > SEASON_RANGE + pad) return false;
      const da = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - f.y, x - f.x) - ang));
      return d < 18 || da <= SEASON_HALF;
    };
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (!inCone(t.x, t.y, this.bodyR(t))) continue;
      const wound = this.woundOf(t);
      this.debuff(owner, t, 'vuln', SEASON_CUT, SEASON_MS);
      this.debuff(owner, t, 'nerf', SEASON_CUT, SEASON_MS);
      this.debuff(owner, t, 'slow', SEASON_CUT, SEASON_MS);
      if (wound > 0) this.hit(owner, t, wound * SEASON_WOUND);
    }
    // Paste in the cone — on stuck cleavers and on the floor — turns into food.
    for (let i = 0; i < s.knives.length; i++) {
      const k = s.knives[i];
      if (k.state !== 'stuck' || !k.paste || !inCone(k.x, k.y)) continue;
      if (s.stack.length + s.homing.length >= this.stackMax(owner)) break;
      k.paste = false;
      this.transmute(owner, k.x, k.y);
      this.relay(owner, `svr-kn:${i}:${this.mx(k.x)}:${Math.round(k.y)}:0:${Math.round((Math.PI - k.ang) * 100) / 100}`);
    }
    for (const bl of s.blobs.slice()) {
      if (!inCone(bl.x, bl.y)) continue;
      if (s.stack.length + s.homing.length >= this.stackMax(owner)) break;
      s.blobs = s.blobs.filter((x) => x !== bl);
      this.transmute(owner, bl.x, bl.y);
      this.relay(owner, `svr-px:${bl.id}`);
    }
  }

  /** A lump of paste becomes wheat, raw meat or raw veg, and flies onto the plate. */
  private transmute(owner: Owner, x: number, y: number): void {
    const want = this.front(owner)?.order.map((o) => o.kind) ?? [];
    const weights = KINDS.map((k) => (want.includes(k) ? ORDER_WEIGHT : 1));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    let kind: FoodKind = 'wheat';
    for (let i = 0; i < KINDS.length; i++) { r -= weights[i]; if (r <= 0) { kind = KINDS[i]; break; } }
    const food: Food = { kind, cooked: false };
    this.fx(owner).transmute(x, y, foodColor(food));
    this.side(owner).homing.push({ food, x, y });
  }

  /** F: slam down an oven in front. */
  doCook(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const p = this.clampToArena(f.x + Math.cos(ang) * OVEN_AHEAD, f.y + Math.sin(ang) * OVEN_AHEAD, 30);
    if (s.oven) this.closeOven(owner);
    s.oven = {
      x: p.x, y: p.y, born: this.now, until: this.now + OVEN_MS, cooking: [], victim: null, victimUntil: 0,
      nextBurn: 0, immune: new Map(), open: 0,
    };
    this.fx(owner).ovenSlam(p.x, p.y, splashOf(f, OVEN_SLAM_R));
    this.avatar(owner)?.play('slam', ang);
    this.sfx(owner, 'stone-slam', p.x, 0.9, 0.7);
    this.api.scene.cameras.main.shake(120, 0.004);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      if (d > splashOf(f, OVEN_SLAM_R) + this.bodyR(t)) continue;
      this.hit(owner, t, OVEN_SLAM_DMG);
      const a = d > 1 ? Math.atan2(t.y - p.y, t.x - p.x) : ang;
      this.knock(owner, t, Math.cos(a) * OVEN_KNOCK, Math.sin(a) * OVEN_KNOCK, 220);
      // Knocked clear: not swallowed the instant it lands.
      s.oven.immune.set(t, this.now + 600);
    }
  }

  /** Q: the line stampedes; the plate is eaten. */
  doRush(owner: Owner): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    this.avatar(owner)?.play('raise');
    this.sfx(owner, 'roar', f.x, 1.1, 0.75);
    this.api.scene.cameras.main.shake(260, 0.005);
    // Eat the plate as a perfect order.
    if (s.stack.length && this.simulates(owner)) {
      const kinds = [...new Set(s.stack.map((it) => it.kind))];
      this.eat(owner, s.stack, 1, kinds);
      this.bumpStars(owner, STAR_RUSH_ITEM * s.stack.length);
    }
    if (this.simulates(owner)) s.stack = [];
    if (!this.simulates(owner)) return;
    const seed = Math.floor(Math.random() * 1e9);
    const t = this.nearest(owner, f.x, f.y);
    const ty = t ? t.y : f.y;
    const count = RUSH_BASE + Math.round(s.stars * RUSH_PER_STAR);
    this.spawnRush(owner, seed, count, ty, false);
    this.relay(owner, `svr-ru:${seed}:${count}:${Math.round(ty)}`);
  }

  private spawnRush(owner: Owner, seed: number, count: number, ty: number, mirror: boolean): void {
    const s = this.side(owner);
    const r = rng(seed);
    const b = this.api.bounds;
    const born = this.now;
    s.queue = [];
    s.refillAt = born + RUSH_REFILL_MS;
    for (let i = 0; i < count; i++) {
      let fromLeft = r() < 0.5;
      if (mirror) fromLeft = !fromLeft;
      const y = i % 2 === 0 ? ty + (r() - 0.5) * 140 : b.top + 30 + r() * (b.height - 60);
      s.runners.push({
        x: fromLeft ? b.left - 30 : b.right + 30,
        y: Phaser.Math.Clamp(y, b.top + 20, b.bottom - 20),
        vx: (fromLeft ? 1 : -1) * RUSH_SPEED * (0.85 + r() * 0.3),
        startAt: born + r() * RUSH_STAGGER_MS, hits: new Set(), seed: r() * 97, gone: false,
      });
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
    for (const f of this.touched) this.clearMods(f);
    for (const f of [this.api.player, this.api.npc]) if (f) this.clearMods(f);
    this.touched.clear();
    this.victims.clear();
    this.holds.clear();
    this.knocks = [];
    this.lastQueueSig = { player: '', npc: '' };
    this.lastStackSig = { player: '', npc: '' };
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private clearMods(f: Fighter): void {
    f.savorArmorMult = 1;
    f.savorIncomingMult = 1;
    f.savorOutgoingMult = 1;
    f.savorSlowMult = 1;
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.fieldGfx, this.airGfx]) g?.destroy();
    this.groundGfx = this.fieldGfx = this.airGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.fieldGfx) this.fieldGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new SavorAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isSavor('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isSavor('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isSavor('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isSavor('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!(s.meals.length || s.oven || s.runners.length || s.homing.length || s.blobs.length || s.queue.length
      || s.knives.some((k) => k.state !== 'held'));
  }

  private idle(): boolean {
    if (this.isSavor('player') || this.isSavor('npc')) return false;
    if (this.knocks.length || this.playerAvatar || this.npcAvatar) return false;
    for (const v of this.victims.values()) if (v.poison || v.debuffs.some((d) => this.now < d.until)) return false;
    return !BOTH.some((o) => this.busy(o));
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) {
        this.destroyLayers();
        for (const f of this.touched) this.clearMods(f);
        this.touched.clear();
        this.victims.clear();
      }
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.tickKnocks(dt);
    this.logWounds();

    for (const owner of BOTH) {
      const up = this.isSavor(owner) && this.alive(this.fighter(owner));
      if (!up && this.busy(owner)) this.dropSide(owner);
      this.tickLine(owner, dt, up);
      this.tickKnives(owner, dt, up);
      this.tickMeals(owner, dt);
      this.tickOven(owner, dt);
      this.tickHoming(owner, dt);
      this.tickRunners(owner, dt);
      const s = this.side(owner);
      s.blobs = s.blobs.filter((b) => this.now < b.until);
      if (up && this.simulates(owner)) this.syncOut(owner);
    }
    this.tickVictims(dt);
    this.writeMods();
    this.draw();
    this.updateAvatars(delta);
  }

  /** This side's cook is gone: its knives come home, the oven closes, the line empties. */
  private dropSide(owner: Owner): void {
    const s = this.side(owner);
    if (s.oven) this.closeOven(owner);
    s.stack = [];
    s.homing = [];
    for (const c of s.queue) if (!c.leaving) c.leaving = { vx: 160, until: this.now + 1500 };
    for (const k of s.knives) if (k.state === 'fly') k.state = 'held';
    s.buffs = makeBuffs();
  }

  private tickKnocks(dt: number): void {
    const now = this.now;
    this.knocks = this.knocks.filter((k) => now < k.until && this.alive(k.f));
    for (const k of this.knocks) {
      if (k.f !== this.api.player) k.f.earthStunnedUntil = Math.max(k.f.earthStunnedUntil, now + 80);
      (k.f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
      const p = this.clampToArena(k.f.x + k.vx * dt, k.f.y + k.vy * dt);
      k.f.setPosition(p.x, p.y);
    }
  }

  /** Every body's hp drops, for Season's sting. Only kept while a Savor is about. */
  private logWounds(): void {
    if (!this.isSavor('player') && !this.isSavor('npc')) return;
    const now = this.now;
    const bodies = new Set<Fighter>([...this.targetsOf('player'), ...this.targetsOf('npc')]);
    for (const f of bodies) {
      const v = this.victim(f);
      if (f.hp < v.lastHp) v.hpLog.push({ t: now, d: v.lastHp - f.hp });
      v.lastHp = f.hp;
      if (v.hpLog.length && v.hpLog[0].t < now - WOUND_WINDOW_MS) v.hpLog = v.hpLog.filter((e) => e.t >= now - WOUND_WINDOW_MS);
    }
  }

  private tickKnives(owner: Owner, dt: number, up: boolean): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const b = this.api.bounds;
    const cap = this.knifeCap(owner);
    while (s.knives.length < cap) s.knives.push(makeKnife());
    while (s.knives.length > cap && s.knives[s.knives.length - 1].state === 'held') s.knives.pop();
    for (let i = 0; i < s.knives.length; i++) {
      const k = s.knives[i];
      if (k.state === 'fly') {
        const step = KNIFE_SPEED * dt;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.traveled += step;
        if (this.simulates(owner)) {
          for (const t of this.targetsOf(owner)) {
            if (k.hits.has(t) || Math.hypot(t.x - k.x, t.y - k.y) > this.bodyR(t) + KNIFE_R) continue;
            k.hits.add(t);
            this.hit(owner, t, this.knifeDmg(owner, k));
            k.paste = true;
            this.sfx(owner, 'slash', t.x, 1.2, 0.55);
          }
        }
        const out = k.x < b.left + 6 || k.x > b.right - 6 || k.y < b.top + 6 || k.y > b.bottom - 6;
        if (out && !k.bounced && this.focus(owner, 'butcher')) {
          if (k.x < b.left + 6 || k.x > b.right - 6) k.vx = -k.vx;
          if (k.y < b.top + 6 || k.y > b.bottom - 6) k.vy = -k.vy;
          const p = this.clampToArena(k.x, k.y, 7);
          k.x = p.x; k.y = p.y;
          k.ang = Math.atan2(k.vy, k.vx);
          k.bounced = true;
          k.hits.clear();
          this.fx(owner).clang(k.x, k.y, k.ang);
          this.sfx(owner, 'clang', k.x, 1.6, 0.45);
        } else if (out) {
          const p = this.clampToArena(k.x, k.y, 6);
          k.x = p.x; k.y = p.y;
          k.state = 'stuck';
          this.fx(owner).clang(k.x, k.y, k.ang);
          this.sfx(owner, 'clang', k.x, 1.3, 0.45);
          this.relay(owner, `svr-kn:${i}:${this.mx(k.x)}:${Math.round(k.y)}:${k.paste ? 1 : 0}:${Math.round((Math.PI - k.ang) * 100) / 100}`);
        }
      } else if (k.state === 'stuck' && up && this.simulates(owner) && this.alive(f)) {
        if (Math.hypot(f.x - k.x, f.y - k.y) <= KNIFE_PICK_R + this.bodyR(f) * 0.5) {
          k.state = 'held';
          this.relay(owner, `svr-kp:${i}`);
          if (k.paste) {
            // The paste is scraped off where the cleaver was.
            const bl: Blob = { id: s.nextBlob++, x: k.x, y: k.y, until: this.now + BLOB_MS, seed: Math.random() * 6 };
            s.blobs.push(bl);
            this.relay(owner, `svr-pz:${bl.id}:${this.mx(bl.x)}:${Math.round(bl.y)}`);
            k.paste = false;
          }
          this.sfx(owner, 'ui-drop', f.x, 1.3, 0.4);
        }
      }
    }
  }

  private tickMeals(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const b = this.api.bounds;
    const ly = this.lineY(owner);
    const keep: Meal[] = [];
    for (const m of s.meals) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.traveled += MEAL_SPEED * dt;
      m.spin += dt * 6;
      let done = false;
      // The front customer.
      const c = this.front(owner);
      const reachedWall = owner === 'player' ? m.y <= ly + 6 : m.y >= ly - 6;
      if (c && (Math.hypot(m.x - c.x, m.y - c.y) <= CATCH_R || (reachedWall && Math.abs(m.x - c.x) <= CATCH_SPAN))) {
        this.feed(owner, m.items);
        done = true;
      }
      // The cook's own oven.
      const ov = s.oven;
      if (!done && ov && Math.hypot(m.x - ov.x, m.y - ov.y) <= 32) {
        this.deposit(owner, m.items);
        done = true;
      }
      // An enemy.
      if (!done) {
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - m.x, t.y - m.y) > this.bodyR(t) + MEAL_R) continue;
          this.mealHit(owner, t, m.items);
          done = true;
          break;
        }
      }
      if (!done && (m.traveled > MEAL_RANGE || m.x < b.left || m.x > b.right || m.y < b.top || m.y > b.bottom)) {
        this.fx(owner).splat(Phaser.Math.Clamp(m.x, b.left, b.right), Phaser.Math.Clamp(m.y, b.top, b.bottom), foodColor(m.items[0]));
        done = true;
      }
      if (!done) keep.push(m);
    }
    s.meals = keep;
  }

  /** Food into the oven: raw cooks, cooked flies straight back. */
  private deposit(owner: Owner, items: Food[]): void {
    const ov = this.side(owner).oven;
    if (!ov) return;
    for (const it of items) {
      if (ov.cooking.length >= OVEN_SLOTS) {
        this.side(owner).homing.push({ food: it, x: ov.x, y: ov.y - 20 });
        continue;
      }
      ov.cooking.push({ food: { kind: it.kind, cooked: it.cooked }, done: this.now + (it.cooked ? 0 : COOK_MS) });
    }
    this.sfx(owner, 'sizzle', ov.x, 1, 0.5);
  }

  private closeOven(owner: Owner): void {
    const s = this.side(owner);
    const ov = s.oven;
    if (!ov) return;
    // Whatever is inside comes home as it is.
    for (const c of ov.cooking) {
      const food = this.now >= c.done ? { kind: c.food.kind, cooked: true } : c.food;
      s.homing.push({ food, x: ov.x, y: ov.y - 20 });
    }
    if (ov.victim) this.spitOut(owner, ov);
    this.fx(owner).ovenSlam(ov.x, ov.y, 30);
    s.oven = null;
  }

  private spitOut(owner: Owner, ov: Oven): void {
    const v = ov.victim;
    ov.victim = null;
    if (!v) return;
    ov.immune.set(v, this.now + OVEN_IMMUNE_MS);
    const f = this.fighter(owner);
    const ang = Math.atan2(ov.y - f.y, ov.x - f.x);
    this.fx(owner).spit(ov.x, ov.y, ang);
    this.sfx(owner, 'explosion-small', ov.x, 1.4, 0.45);
    if (this.owns(v)) {
      v.setAlpha(1);
      this.place(v, ov.x + Math.cos(ang) * 30, ov.y + Math.sin(ang) * 30);
      if (!v.netGhost) {
        const sec = 0.28;
        this.knocks = this.knocks.filter((k) => k.f !== v);
        this.knocks.push({ f: v, vx: Math.cos(ang) * OVEN_SPIT_PX / sec, vy: Math.sin(ang) * OVEN_SPIT_PX / sec, until: this.now + sec * 1000 });
      }
    }
  }

  private tickOven(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const ov = s.oven;
    if (!ov) return;
    const now = this.now;
    if (now >= ov.until || !this.isSavor(owner)) { this.closeOven(owner); return; }
    const f = this.fighter(owner);
    // Walk-in deposit.
    if (this.simulates(owner) && this.alive(f) && Math.hypot(f.x - ov.x, f.y - ov.y) <= OVEN_DEPOSIT_R) {
      const raw = s.stack.filter((it) => !it.cooked);
      const room = OVEN_SLOTS - ov.cooking.length;
      if (raw.length && room > 0) {
        const put = raw.slice(0, room);
        for (const it of put) s.stack.splice(s.stack.indexOf(it), 1);
        this.deposit(owner, put);
      }
    }
    // Cooked food flies back while the plate has room.
    for (const c of ov.cooking.slice()) {
      if (now < c.done) continue;
      if (s.stack.length + s.homing.length >= this.stackMax(owner)) break;
      ov.cooking.splice(ov.cooking.indexOf(c), 1);
      s.homing.push({ food: { kind: c.food.kind, cooked: true }, x: ov.x, y: ov.y - 20 });
      this.sfx(owner, 'star', ov.x, 1.2, 0.4);
    }
    // Slow Roast focus: the draught drags people toward the door. Each sim moves the bodies it owns.
    if (!ov.victim && this.focus(owner, 'slow-roast')) {
      for (const t of this.targetsOf(owner)) {
        const d = Math.hypot(ov.x - t.x, ov.y - t.y);
        if (d < 4 || d > ROAST_PULL_R + this.bodyR(t) || t.unstoppable || (ov.immune.get(t) ?? 0) > now) continue;
        const step = Math.min(d, ROAST_PULL_SPEED * dt);
        // Not `place`: syncing the body mid-frame would make Arcade count the move twice.
        if (this.owns(t)) t.setPosition(t.x + ((ov.x - t.x) / d) * step, t.y + ((ov.y - t.y) / d) * step);
      }
    }
    // Swallow an enemy who walks in.
    if (!ov.victim && this.simulates(owner)) {
      for (const t of this.targetsOf(owner)) {
        if ((ov.immune.get(t) ?? 0) > now) continue;
        if (Math.hypot(t.x - ov.x, t.y - ov.y) > OVEN_GRAB_R + this.bodyR(t) * 0.5) continue;
        ov.victim = t;
        ov.victimUntil = now + this.ovenHold(owner);
        ov.nextBurn = now + OVEN_BURN_TICK;
        this.sfx(owner, 'trap-snap', ov.x, 0.9, 0.6);
        if (t.netGhost && t === this.api.npc) this.relay(owner, `svr-cap:${this.ovenHold(owner)}`);
        break;
      }
    }
    const v = ov.victim;
    // The door drops open to swallow, and again to spit.
    const gaping = !!v && (now < ov.victimUntil - this.ovenHold(owner) + 250 || now > ov.victimUntil - 250);
    ov.open = Phaser.Math.Clamp(ov.open + (gaping ? 0.2 : -0.08), 0, 1);
    if (v) {
      if (!this.alive(v)) { v.setAlpha(1); ov.victim = null; return; }
      if (this.owns(v)) {
        this.place(v, ov.x, ov.y);
        this.hold(v, 120);
        v.setAlpha(0.15);
      }
      if (this.simulates(owner) && now >= ov.nextBurn) {
        ov.nextBurn = now + OVEN_BURN_TICK;
        this.hit(owner, v, OVEN_BURN_DMG, { fireDot: true });
      }
      if (now >= ov.victimUntil) {
        ov.open = 1;
        this.spitOut(owner, ov);
      }
    }
  }

  private tickHoming(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.homing = []; return; }
    const tx = f.x;
    const ty = f.y - 40 - s.stack.length * 6;
    const keep: Homing[] = [];
    for (const h of s.homing) {
      const d = Math.hypot(tx - h.x, ty - h.y);
      const step = HOMING_SPEED * dt;
      if (d <= step + 4) {
        if (s.stack.length < this.stackMax(owner)) {
          if (this.simulates(owner)) s.stack.push(h.food);
          this.sfx(owner, 'bubble', f.x, 1.3, 0.35);
          continue;
        }
        keep.push(h);
        continue;
      }
      h.x += ((tx - h.x) / d) * step;
      h.y += ((ty - h.y) / d) * step;
      keep.push(h);
    }
    s.homing = keep;
  }

  private tickRunners(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!s.runners.length) return;
    const b = this.api.bounds;
    const now = this.now;
    const dmg = RUSH_DMG + RUSH_DMG_PER_STAR * s.stars;
    for (const r of s.runners) {
      if (now < r.startAt || r.gone) continue;
      r.x += r.vx * dt;
      if ((r.vx > 0 && r.x > b.right + 40) || (r.vx < 0 && r.x < b.left - 40)) { r.gone = true; continue; }
      if (!this.simulates(owner)) continue;
      for (const t of this.targetsOf(owner)) {
        if (r.hits.has(t) || Math.hypot(t.x - r.x, t.y - r.y) > this.bodyR(t) + RUSH_R) continue;
        r.hits.add(t);
        this.hit(owner, t, dmg);
        this.knock(owner, t, Math.sign(r.vx) * RUSH_KNOCK, (t.y >= r.y ? 1 : -1) * RUSH_KNOCK * 0.5, 180);
        this.sfx(owner, 'hit-medium', t.x, 1.2, 0.4);
      }
    }
    s.runners = s.runners.filter((r) => !r.gone);
  }

  private tickVictims(dt: number): void {
    const now = this.now;
    for (const [f, v] of this.victims) {
      v.debuffs = v.debuffs.filter((d) => now < d.until);
      if (v.poison) {
        if (now >= v.poison.until || !this.alive(f)) v.poison = null;
        else {
          v.poison.acc += POISON_DPS * dt;
          if (v.poison.acc >= 2) {
            const d = Math.floor(v.poison.acc);
            v.poison.acc -= d;
            this.hit(v.poison.by, f, d, { dot: true });
          }
        }
      }
      if (!this.alive(f) && !v.debuffs.length && !v.poison) this.victims.delete(f);
    }
  }

  private buffOf(owner: Owner, which: 'resist' | 'dmg' | 'speed'): number {
    if (!this.isSavor(owner)) return 0;
    const b = this.side(owner).buffs;
    const until = which === 'resist' ? b.resistUntil : which === 'dmg' ? b.dmgUntil : b.speedUntil;
    return this.now < until ? b[which] : 0;
  }

  /** What a duellist's hits are multiplied by: its meat boost, times any served-meat/Season nerf on it. */
  private outOf(owner: Owner): number {
    const f = this.fighter(owner);
    return (1 + this.buffOf(owner, 'dmg')) * (1 - this.sumDebuff(f, 'nerf', NERF_CAP));
  }

  /** Write every multiplier this frame. Single writer for the four savor fields. */
  private writeMods(): void {
    const p = this.api.player;
    const n = this.api.npc;
    const online = this.api.isOnline && !this.api.isInvasion;
    for (const f of [p, n]) if (f) this.touched.add(f);
    const husks = this.api.isInvasion ? this.api.enemies : [];
    for (const h of husks) if (this.victims.has(h)) this.touched.add(h);
    for (const f of this.touched) {
      if (!f || !f.active) continue;
      let armor = 1;
      let incoming = 1 + this.sumDebuff(f, 'vuln', VULN_CAP);
      let outgoing = 1;
      let slow = 1;
      if (f === p) {
        armor = 1 - this.buffOf('player', 'resist');
        incoming = online ? 1 : incoming * (this.api.isInvasion ? 1 : this.outOf('npc'));
      } else if (f === n) {
        armor = this.simulates('npc') ? 1 - this.buffOf('npc', 'resist') : 1;
        incoming *= this.api.isInvasion ? 1 : this.outOf('player');
      } else {
        // A husk: the player's meat boost on the way in; its own nerf and slow on the way out.
        incoming *= 1 + this.buffOf('player', 'dmg');
        outgoing = 1 - this.sumDebuff(f, 'nerf', NERF_CAP);
        slow = 1 - this.sumDebuff(f, 'slow', SLOW_CAP);
      }
      f.savorArmorMult = armor;
      f.savorIncomingMult = incoming;
      f.savorOutgoingMult = outgoing;
      f.savorSlowMult = slow;
    }
    for (const f of [...this.touched]) {
      if (f === p || f === n) continue;
      if (!f.active || (!this.victims.has(f) && f.savorIncomingMult === 1 && f.savorSlowMult === 1 && f.savorOutgoingMult === 1)) {
        this.touched.delete(f);
      }
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const fg = this.fieldGfx!;
    const ag = this.airGfx!;
    for (const g of [gg, fg, ag]) g.clear();
    const now = this.now;
    const t = this.t;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const food = this.focused(owner) ? (c: number): number => c : col;

      for (const bl of s.blobs) {
        const fade = Math.min(1, (bl.until - now) / 1500);
        drawPaste(gg, bl.x, bl.y, 6, 0.95 * fade, col, bl.seed);
      }

      if (s.oven) {
        const ov = s.oven;
        const fadeIn = Math.min(1, (now - ov.born) / 160);
        const heat = ov.cooking.some((c) => now < c.done) || ov.victim ? 1 : 0.4;
        if (this.focus(owner, 'slow-roast') && !ov.victim) {
          // The draught: arcs closing on the door.
          for (let i = 0; i < 3; i++) {
            const u = 1 - ((t * 0.7 + i / 3) % 1);
            gg.lineStyle(2, col(SAVOR.fire), 0.45 * (1 - u) + 0.12);
            for (let j = 0; j < 6; j++) {
              const a = (j / 6) * Math.PI * 2 + i * 0.5 + u * 1.2;
              gg.beginPath();
              gg.arc(ov.x, ov.y, 20 + u * (ROAST_PULL_R - 20), a, a + 0.55);
              gg.strokePath();
            }
          }
        }
        drawOven(fg, ov.x, ov.y - (1 - fadeIn) * 40, t, ov.open, heat, Math.min(1, (ov.until - now) / 400), col);
        // What is cooking shows above the oven with a little progress ring.
        ov.cooking.forEach((c, i) => {
          const x = ov.x - 18 + i * 12;
          const y = ov.y - 30;
          const k = Math.min(1, 1 - (c.done - now) / COOK_MS);
          drawFood(ag, x, y, { kind: c.food.kind, cooked: k >= 1 }, 0.55, 0.95, food);
          if (k < 1) {
            ag.lineStyle(1.6, col(SAVOR.fire), 0.9);
            ag.beginPath();
            ag.arc(x, y, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
            ag.strokePath();
          }
        });
      }

      for (const k of s.knives) {
        if (k.state === 'held') continue;
        const spin = k.state === 'fly' ? k.traveled * 0.05 : 0;
        const ang = k.ang + spin;
        // Stuck: the blade is buried in the wall, so draw it back from its tip.
        const bx = k.x - Math.cos(ang) * 22;
        const by = k.y - Math.sin(ang) * 22;
        if (k.state === 'stuck') {
          gg.fillStyle(0x000000, 0.25);
          gg.fillEllipse(k.x, k.y + 4, 18, 5);
        }
        drawCleaver(fg, bx, by, ang, 0.8, 1, col, k.paste);
        if (k.state === 'stuck' && owner === 'player' && this.isSavor('player')) {
          // A pick-me-up glint.
          const pulse = 0.4 + 0.3 * Math.sin(t * 5);
          fg.lineStyle(1.2, col(SAVOR.steelLit), pulse);
          fg.strokeCircle(k.x - Math.cos(ang) * 12, k.y - Math.sin(ang) * 12, 14);
        }
      }

      for (const m of s.meals) {
        // A plate in flight with its food on it.
        ag.fillStyle(0x000000, 0.2);
        ag.fillEllipse(m.x, m.y + 26, 22, 6);
        ag.fillStyle(col(SAVOR.plateRim), 1);
        ag.fillEllipse(m.x, m.y + 4, 26, 7);
        ag.fillStyle(col(SAVOR.plate), 1);
        ag.fillEllipse(m.x, m.y + 3, 24, 5.6);
        m.items.forEach((it, i) => drawFood(ag, m.x + Math.sin(m.spin + i) * 1.5, m.y - 2 - i * 7, it, 0.62, 1, food));
      }

      for (const h of s.homing) drawFood(ag, h.x, h.y, h.food, 0.62, 1, food);

      // The line.
      const front = this.front(owner);
      for (const c of s.queue) {
        const isFront = c === front;
        const left = isFront ? this.patienceLeft(owner, c) : 1;
        drawCustomer(fg, c.x, c.y, {
          seed: c.seed, look: owner === 'player' ? Math.PI / 2 : -Math.PI / 2, mood: 1 - left,
          walk: c.leaving || Math.abs(c.x - this.slotX(s.queue.indexOf(c))) > 4 ? t : 0, happy: c.happy, alpha: 1, scale: 0.95,
        }, col);
        if (isFront && !c.leaving) {
          const by = owner === 'player' ? c.y + 22 : c.y - 52;
          drawOrderBubble(ag, c.x, by, c.order, c.order.map((o) => o.cooked), left, 1, food);
        }
      }
      if (this.isSavor(owner) || s.queue.length) {
        const sy = owner === 'player' ? this.lineY(owner) - 6 : this.lineY(owner) + 6;
        drawStarSign(ag, this.slotX(0) - 92, sy, s.stars, 0.95, col);
      }

      for (const r of s.runners) {
        if (now < r.startAt || r.gone) continue;
        drawCustomer(fg, r.x, r.y, { seed: r.seed, look: r.vx > 0 ? 0 : Math.PI, mood: 1, walk: t * 2, happy: 0, alpha: 1 }, col);
        // Dust kicked up behind.
        for (let i = 0; i < 3; i++) {
          gg.fillStyle(col(SAVOR.steam), 0.25 - i * 0.07);
          gg.fillCircle(r.x - Math.sign(r.vx) * (14 + i * 10), r.y + 10, 5 + i * 2);
        }
      }
    }

    // Debuff tells on victims: seasoning flecks for vuln, a green tinge for poison.
    for (const [f, v] of this.victims) {
      if (!this.alive(f)) continue;
      const vuln = v.debuffs.some((d) => d.kind === 'vuln');
      const slow = v.debuffs.some((d) => d.kind === 'slow');
      const nerf = v.debuffs.some((d) => d.kind === 'nerf');
      if (vuln) {
        for (let i = 0; i < 4; i++) {
          const a = t * 2 + i * 1.57;
          ag.fillStyle(i % 2 ? SAVOR.pepper : SAVOR.salt, 0.9);
          ag.fillCircle(f.x + Math.cos(a) * 18, f.y - 22 + Math.sin(a) * 4, 1.6);
        }
      }
      if (slow) {
        gg.fillStyle(SAVOR.leaf, 0.25);
        gg.fillEllipse(f.x, f.y + 18, 40, 10);
      }
      if (nerf) {
        ag.lineStyle(1.4, SAVOR.meatDark, 0.8);
        ag.lineBetween(f.x + 12, f.y - 26, f.x + 18, f.y - 20);
        ag.lineBetween(f.x + 18, f.y - 26, f.x + 12, f.y - 20);
      }
      if (v.poison) {
        ag.fillStyle(SAVOR.leaf, 0.5);
        ag.fillCircle(f.x - 14 + Math.sin(t * 4) * 2, f.y - 20 - ((t * 20) % 10), 2);
      }
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      av.setFacing(this.aimOf(owner));
      av.setMastered(false);
      av.setIntensity(this.buffOf(owner, 'dmg') > 0 ? 1.15 : 1);
      if (av instanceof SavorAvatar) {
        av.foodTint = this.focused(owner) ? (c) => c : null;
        av.setStack(s.stack);
        av.setKnives(this.knivesHeld(owner));
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isSavor('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    // Hold to keep throwing while cleavers are left.
    if (pointer.leftButtonDown() && this.knivesHeld('player') > 0) p.castAbility(SAVOR_ID.cleave, ctx());
    if (just(eKey) && this.stackSize('player') > 0) p.castAbility(SAVOR_ID.serve, ctx());
    if (just(rKey)) p.castAbility(SAVOR_ID.season, ctx());
    if (just(fKey)) p.castAbility(SAVOR_ID.cook, ctx());
    if (just(qKey)) p.castAbility(SAVOR_ID.rush, ctx());
  }

  getPlayerSpeedMult(): number {
    const p = this.api.player;
    return (1 + this.buffOf('player', 'speed')) * (1 - this.sumDebuff(p, 'slow', SLOW_CAP));
  }

  getNpcSpeedMult(): number {
    const n = this.api.npc;
    if (!n || (this.api.isOnline && !this.api.isInvasion)) return 1;
    return (1 + this.buffOf('npc', 'speed')) * (1 - this.sumDebuff(n, 'slow', SLOW_CAP));
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    if (this.knocks.some((k) => k.f === me)) return true;
    const until = me ? this.holds.get(me) : undefined;
    return until !== undefined && this.now < until;
  }

  locksNpc(_time: number): boolean {
    const n = this.api.npc;
    const until = n ? this.holds.get(n) : undefined;
    return until !== undefined && this.now < until;
  }

  getBarRatio(abilityId: string, _time: number): number | null {
    if (!this.isSavor('player')) return null;
    if (abilityId === SAVOR_ID.cleave) return this.knivesHeld('player') > 0 ? null : 0;
    if (abilityId === SAVOR_ID.serve) return this.stackSize('player') > 0 ? null : 0;
    return null;
  }

  /** Online pseudo-casts: anything `svr-`. Positions arrive mirrored. */
  replayNet(id: string): boolean {
    if (!id.startsWith('svr-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const me = this.api.player;
    const s = this.sides.npc;
    switch (parts[0]) {
      case 'svr-q': {
        // stars : orders : front patience : front started : ms left
        s.stars = n(1) / 100;
        const orders = (parts[2] ?? '').split('.').filter(Boolean).map((code) => {
          const out: Food[] = [];
          for (let i = 0; i + 1 < code.length; i += 2) {
            const kind = KINDS.find((k) => k[0] === code[i]);
            if (kind) out.push({ kind, cooked: code[i + 1] === '1' });
          }
          return out;
        });
        const waiting = this.waiting('npc');
        // Whoever is no longer in the relayed line has left (fed or fed up).
        while (waiting.length > orders.length) {
          const c = waiting.shift()!;
          c.leaving = { vx: 160, until: this.now + 1800 };
        }
        orders.forEach((o, i) => {
          if (waiting[i]) waiting[i].order = o;
          else this.addCustomer('npc', o, PATIENCE_MS);
        });
        const fr = this.front('npc');
        if (fr) {
          fr.patience = n(3) || fr.patience;
          if (n(4)) fr.frontAt = this.now - (fr.patience - n(5));
        }
        break;
      }
      case 'svr-st':
        s.stack = parts[1] === '-' ? [] : decodeFoods(parts[1] ?? '');
        break;
      case 'svr-kn': {
        const k = s.knives[n(1)];
        if (k) { k.state = 'stuck'; k.x = n(2); k.y = n(3); k.paste = n(4) === 1; k.ang = n(5); }
        break;
      }
      case 'svr-kp': {
        const k = s.knives[n(1)];
        if (k) { k.state = 'held'; k.paste = false; }
        break;
      }
      case 'svr-pz':
        s.blobs.push({ id: n(1), x: n(2), y: n(3), until: this.now + BLOB_MS, seed: Math.random() * 6 });
        break;
      case 'svr-px':
        s.blobs = s.blobs.filter((b) => b.id !== n(1));
        break;
      case 'svr-db': {
        const kind = parts[1] === 'n' ? 'nerf' : parts[1] === 's' ? 'slow' : null;
        if (kind && this.alive(me)) this.debuff('npc', me, kind, n(2) / 1000, n(3));
        break;
      }
      case 'svr-kb':
        if (this.alive(me)) this.knock('npc', me, n(1), n(2), 220);
        break;
      case 'svr-cap': {
        const ov = s.oven;
        if (ov && this.alive(me)) { ov.victim = me; ov.victimUntil = this.now + n(1); }
        break;
      }
      case 'svr-ru':
        this.spawnRush('npc', n(1), n(2), n(3), true);
        break;
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Cleave → paste → Season: a cleaver that went through the target carries paste; seasoning it
  //     (on the wall or scraped onto the floor) is the only way to get food (`npcPasteSpot`).
  //   Season → order: paste rolls toward what the front customer wants, so the bot seasons with an
  //     order up, then Serves the plate the moment it matches (`npcServeAim`).
  //   Cook → cooked order: raw food walked into the oven comes back cooked for a "cooked" order
  //     (`npcWantsOven`); an enemy that walks into the oven gets swallowed, so the bot drops it
  //     between itself and a chasing target.
  //   Season → wound: Season stings for a quarter of the last 3s of damage — fired after a burst.
  //   Lunch Rush ← stars, plate: the stampede scales with stars and eats the plate, so the bot
  //     holds it for a good rating or a full plate.

  /** The nearest lump of this side's paste (on a stuck cleaver or the floor). */
  npcPasteSpot(): Pt | null {
    const n = this.api.npc;
    const s = this.sides.npc;
    let best: Pt | null = null;
    let bd = Infinity;
    for (const k of s.knives) {
      if (k.state !== 'stuck' || !k.paste) continue;
      const d = Math.hypot(k.x - n.x, k.y - n.y);
      if (d < bd) { bd = d; best = { x: k.x, y: k.y }; }
    }
    for (const b of s.blobs) {
      const d = Math.hypot(b.x - n.x, b.y - n.y);
      if (d < bd) { bd = d; best = { x: b.x, y: b.y }; }
    }
    return best;
  }

  /** Where to throw the plate to feed the front customer, when the plate matches their order. */
  npcServeAim(): Pt | null {
    const s = this.sides.npc;
    const c = this.front('npc');
    if (!c || !s.stack.length || !c.frontAt) return null;
    return this.matches(c.order, s.stack) ? { x: c.x, y: c.y } : null;
  }

  /** The front order wants something cooked that the plate only has raw. */
  npcWantsOven(): boolean {
    const s = this.sides.npc;
    const c = this.front('npc');
    if (!c) return false;
    return c.order.some((o) => o.cooked && !s.stack.some((f) => f.kind === o.kind && f.cooked) && s.stack.some((f) => f.kind === o.kind));
  }

  private npcNearestKnife(): Pt | null {
    const n = this.api.npc;
    let best: Pt | null = null;
    let bd = Infinity;
    for (const k of this.sides.npc.knives) {
      if (k.state !== 'stuck') continue;
      const d = Math.hypot(k.x - n.x, k.y - n.y);
      if (d < bd) { bd = d; best = { x: k.x, y: k.y }; }
    }
    return best;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const me = b.self;
    const s = this.sides.npc;

    if (!b.skipSpecials) {
      // Lunch Rush: on a good rating, or to cash in a full plate.
      if (s.stars >= 3 || s.stack.length >= Math.min(4, this.stackMax('npc'))) { const c = cast(SAVOR_ID.rush); if (c) return c; }
      // Serve a matching plate to the customer.
      const serve = this.npcServeAim();
      if (serve) { const c = cast(SAVOR_ID.serve, serve.x, serve.y); if (c) return c; }
      // Raw food for a cooked order: the oven.
      if (this.npcWantsOven()) {
        if (s.oven) { b.moveToward(s.oven.x, s.oven.y, 20); return null; }
        const c = cast(SAVOR_ID.cook, me.x + (t.x - me.x) * 0.3, me.y + (t.y - me.y) * 0.3);
        if (c) return c;
      }
      // A target on top of us: drop the oven in its path.
      if (b.dist < (this.focus('npc', 'slow-roast') ? 190 : 110) && !s.oven) { const c = cast(SAVOR_ID.cook, t.x, t.y); if (c) return c; }
      // Season a wound.
      if (b.dist < SEASON_RANGE - 10 && this.woundOf(t) >= 30) { const c = cast(SAVOR_ID.season, t.x, t.y); if (c) return c; }
      // Paste to season into food, if the plate has room.
      const paste = this.npcPasteSpot();
      if (paste && s.stack.length + s.homing.length < this.stackMax('npc')) {
        if (Math.hypot(paste.x - me.x, paste.y - me.y) < SEASON_RANGE - 30) {
          const c = cast(SAVOR_ID.season, paste.x, paste.y);
          if (c) return c;
        } else if (b.hpRatio > 0.35) {
          b.moveToward(paste.x, paste.y, SEASON_RANGE - 50);
        }
      }
      // A plate that will never match: throw it at the target for the debuffs.
      if (s.stack.length >= this.stackMax('npc') && !this.npcServeAim() && b.dist < 360) {
        const c = cast(SAVOR_ID.serve, b.aimX, b.aimY);
        if (c) return c;
      }
    }
    // Out of cleavers: go and fetch one.
    if (this.knivesHeld('npc') === 0) {
      const k = this.npcNearestKnife();
      if (k) b.moveToward(k.x, k.y, 6);
      return null;
    }
    if (b.dist < 560) return cast(SAVOR_ID.cleave, b.aimX, b.aimY);
    return null;
  }
}
