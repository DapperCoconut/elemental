import { voidFight } from '../../voidboss/VoidHooks';
import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import type { CastContext } from '../Ability';
import { Sfx } from '../../audio';
import { extendBuffs } from '../../combat/StatusEffects';
import { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { GluttonyAvatar, WOOD, WoodColorFn, WoodFx, birchTree } from './GluttonyVisuals';
import {
  BREW_KINDS, BREW_LOOK, BrewKind, WoodHealFx, ambrosiaCloud, brewCauldron, brewMenu, corpseWisp, escapeRoot,
  hollowGlow, mendThorn, rootCircle, sprigAura, woodFairy,
} from './WoodVisuals';

type Body = Phaser.Physics.Arcade.Body;
type Pt = { x: number; y: number };

export const WOOD_ELEMENT_ID = 'gluttony';
const BOTH: Owner[] = ['player', 'npc'];

export const WOOD_ID = {
  mend: 'wood-mend',
  brew: 'wood-oakbrew',
  root: 'wood-escape-root',
  regrowth: 'wood-eternal-regrowth',
  sprite: 'wood-woodland-sprite',
} as const;
const WOOD_ABILITY_IDS = new Set<string>(Object.values(WOOD_ID));

// ── Sap HP ───────────────────────────────────────────────────────────────────
/** The ent walks in with this much. */
const START_SAP = 150;
/** Each source's own ceiling on the Sap HP it can be holding up on one body. */
const SAP_CAP = { mend: 50, brew: 100, root: 25, ambrosia: 50, roots: 50, sprite: 100 } as const;
type SapSource = keyof typeof SAP_CAP | 'innate';

// ── Cycle of Life ────────────────────────────────────────────────────────────
const ROOTS_R = 115;
const ROOTS_HPS = 8;
const ROOTS_TICK_MS = 500;
const ROOTS_ARMOR = 0.8;
const ROOTS_HASTE = 1.2;
const ROOTS_ATTACK = 0.8;

// ── Click: Mend ──────────────────────────────────────────────────────────────
const MEND_SPEED = 640;
const MEND_RANGE = 540;
const MEND_HEAL = 12;
/** Up to this much more on an ally at no health (scales with what they are missing). */
const MEND_LOW_BONUS = 0.9;
/** On an ally already regenerating from Wood. */
const MEND_REGEN_BONUS = 1.35;
const MEND_REGEN_HPS = 4;
const MEND_REGEN_MS = 3000;
const THORN_HIT_PAD = 8;
// The sprite's bramble thorn.
const BRAMBLE_DAMAGE = 9;
const BRAMBLE_SPEED = 720;
const BRAMBLE_RANGE = 480;

// ── E: Oakbrew ───────────────────────────────────────────────────────────────
const COOK_MAX_MS = 3000;
const BREW_R = 170;
const BREW_MS = 8000;
/** Potency at no cook and at a full cook. */
const POT_MIN = 0.35;
const BREW_SAP = 100;
const BARK_ARMOR = 0.25;
const SWIFT_HASTE = 0.3;
const SWIFT_CDR = 0.3;
const FURY_DAMAGE = 0.3;
const FURY_ATTACK = 0.3;
/** Ult points a second on a full-strength Ambermead. */
const CHARGE_PPS = 14;
/** A spilt brew leaves this much of the cooldown to wait out. */
const SPILL_LEFT_MS = 4000;

// ── R: Escape Root ───────────────────────────────────────────────────────────
const ROOT_SPEED = 720;
const ROOT_LEN = 580;
const ROOT_TURN = 6.5;
const ROOT_STEP = 14;
const ROOT_CATCH = 30;
const ROOT_HEAL = 15;
const ESCAPE_HASTE = 0.45;
const ESCAPE_MS = 3000;
/** The sprite's root stands this long once grown, waiting for R to ride it. */
const ROOT_STAND_MS = 3000;

// ── F: Eternal Regrowth ──────────────────────────────────────────────────────
const DUST_RANGE = 440;
const DUST_MS = 450;
const DUST_R = 120;
const DUST_SAP = 50;
const REVIVE_FRAC = 0.4;
/** The sprite's sprinkle: positive effects on its ally last this much longer. */
const BLESS_EXTEND_MS = 4000;

// ── Q: Woodland Sprite ───────────────────────────────────────────────────────
const SPRITE_MS = 10000;
const SPRITE_PICK_R = 560;
const SPRITE_REVIVE_SAP = 100;

// ── Bot ──────────────────────────────────────────────────────────────────────
const NPC_SAFE_DIST = 240;

// ── Focuses ──────────────────────────────────────────────────────────────────
/** Brewmaster: quick cooks, and every pour is two cups. */
const BREWMASTER_COOK_MS = 1800;
const BREWMASTER_SECOND = 0.5;
const BREWMASTER_SAP = 100;
const BREWMASTER_MEND = 8;
/** Briar: the healing thorn goes through everyone, and only friends enjoy it. */
const BRIAR_DAMAGE = 10;
const BRIAR_REGEN_MS = 1500;
/** Deep Roots: the root stops at the cursor and grows a circle there. */
const DEEP_CIRCLE_MS = 8000;
const DEEP_CIRCLES = 2;
const DEEP_BREW_MS = 5000;

// ── Gifts ────────────────────────────────────────────────────────────────────

export type WoodBuffKind = BrewKind | 'escape' | 'roots';

/**
 * Everything Wood can do to an ally, as one plain packet. Applied straight to a body this machine
 * owns; sent with `Net.sendTo` to a co-op teammate, whose machine applies it to its own player.
 */
export interface WoodGift {
  /** Health, then Sap HP once full — `m` of it, from source `src` (with that source's cap). */
  m?: number;
  src?: string;
  /** Regeneration: `rg` a second for `rgMs`. */
  rg?: number;
  rgMs?: number;
  /** A buff: kind, potency 0..1, duration. */
  b?: WoodBuffKind;
  p?: number;
  ms?: number;
  /** Strip every debuff. */
  pg?: 1;
  /** Make every positive effect last this many ms longer. */
  ext?: number;
  /** Move to here. */
  tx?: number;
  ty?: number;
  /** Wear the sprite's wings for this long (0 takes them off). */
  fy?: number;
}

interface Buff { kind: WoodBuffKind; pot: number; until: number }
interface Regen { perSec: number; until: number; acc: number }

/** Someone Wood can help: a body here, and the co-op slot whose machine owns it (null = ours). */
interface Ally { f: Fighter; slot: number | null }

interface Thorn {
  owner: Owner;
  x: number;
  y: number;
  vx: number;
  vy: number;
  flown: number;
  range: number;
  harmful: boolean;
  dead: boolean;
  /** Briar focus: who it has already been through. */
  hits: Set<Fighter>;
}

interface Root {
  owner: Owner;
  pts: Pt[];
  ang: number;
  len: number;
  aimX: number;
  aimY: number;
  /** The sprite's root: grows the whole way, then waits to be ridden. */
  ride: boolean;
  grownAt: number;
  dieAt: number;
  diedAt: number;
  seed: number;
}

interface Dust { owner: Owner; sx: number; sy: number; tx: number; ty: number; start: number; seed: number }

/** `until` is Infinity for the roots a death leaves; Deep Roots' own wither. */
interface RootCircle { x: number; y: number; owner: Owner; seed: number; acc: number; until: number }

interface Sprite {
  ally: Ally;
  treeX: number;
  treeY: number;
  start: number;
  until: number;
}

interface Side {
  brewKind: BrewKind;
  cook: { start: number; kind: BrewKind; base: number } | null;
  sprite: Sprite | null;
  /** A remote sprite: where its tree stands (visual only). */
  netTree: Pt | null;
  aimX: number;
  aimY: number;
  wasAlive: boolean;
  rooted: boolean;
}

const makeSide = (): Side => ({
  brewKind: 'bark', cook: null, sprite: null, netTree: null, aimX: 0, aimY: 0, wasAlive: false, rooted: false,
});

/** What WoodKit needs beyond the shared adapter. */
export interface WoodArenaApi extends KitArenaApi {
  /** Online co-op: teammates standing in our room, with the slot whose machine owns each body. */
  coopTeammates(): { slot: number; fighter: Fighter }[];
  /** Online co-op: teammates lying downed in our room. */
  coopDowned(): { slot: number; fighter: Fighter }[];
  sendGift(slot: number, g: WoodGift): void;
  reviveCoop(slot: number): void;
  /** City bots in our room, standing and downed. */
  companions(): Fighter[];
  reviveCompanion(f: Fighter, frac: number): void;
  purgeDebuffs(f: Fighter): number;
  /** Tag team: where earlier Woods of this bout fell. */
  carriedRoots(): Pt[];
  stripTop(): number;
}

/**
 * Wood (element id `gluttony`) — the birch ent as a healer.
 *
 * - **Sap HP** — `Fighter.sapHp`, spent before health at 75% (it takes 25% less damage). Every
 *   source has its own cap on what it can be holding up on a body (`SAP_CAP`); the kit keeps a
 *   bucket per source per body and squares them with `sapHp` whenever it reads them. Sap only
 *   forms once a body is at full health: every heal fills health first.
 * - **Cycle of Life** — the ent's death leaves a circle of roots for the rest of the match (and
 *   the rest of a tag-team bout): it heals, then gives up to 50 Sap HP, and while you stand in it
 *   you take 20% less damage and move and attack 20% faster.
 * - **Mend** (Click), **Oakbrew** (E, four brews from the menu at the top), **Escape Root** (R),
 *   **Eternal Regrowth** (F) and **Woodland Sprite** (Q, the fairy that rides an ally).
 *
 * Buffs: this kit is the one writer of `woodIncomingMult` / `woodSpeedMult` / `woodCooldownMult` /
 * `woodClickCooldownMult` / `woodDamageMult` on every body it has touched. Thornwine's damage is
 * also folded into the *victims'* incoming factor (Joviality's arrangement), so it needs no
 * outgoing hook for the duellists; City bots read `woodDamageMult` themselves.
 *
 * Online: only the owner's sim decides anything. A co-op teammate's share arrives as a
 * `WoodGift` (`receiveGift`); what the other machine draws travels as `wdx-*` relays.
 */
export class WoodKit implements KitModule {
  readonly id = WOOD_ELEMENT_ID;
  private api: WoodArenaApi;
  private readonly pcol: WoodColorFn;
  private readonly ncol: WoodColorFn;
  private readonly pfx: WoodFx;
  private readonly nfx: WoodFx;
  private readonly phx: WoodHealFx;
  private readonly nhx: WoodHealFx;
  private playerAvatar: GluttonyAvatar | null = null;
  private npcAvatar: GluttonyAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private midGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private menuGfx: Phaser.GameObjects.Graphics | null = null;
  private menuLabel: Phaser.GameObjects.Text | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private thorns: Thorn[] = [];
  private roots: Root[] = [];
  private dusts: Dust[] = [];
  private circles: RootCircle[] = [];
  private circlesLoaded = false;
  private buckets = new Map<Fighter, Map<string, number>>();
  private buffs = new Map<Fighter, Buff[]>();
  private regens = new Map<Fighter, Regen>();
  /** Bodies wearing the sprite's wings (scene time they come off). */
  private wings = new Map<Fighter, number>();
  /** Bodies whose wood fields are not 1 — reset when they stop being touched. */
  private written = new Set<Fighter>();
  private menuSlots: { x: number; y: number; r: number }[] = [];
  private menuHover = -1;
  private menuLatched = false;
  private trayIds = new Set<string>();
  private barMode = '';
  private vizT = 0;

  constructor(api: WoodArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
    this.pfx = new WoodFx(api.scene, this.pcol);
    this.nfx = new WoodFx(api.scene, this.ncol);
    this.phx = new WoodHealFx(api.scene, this.pcol);
    this.nhx = new WoodHealFx(api.scene, this.ncol);
  }

  // ── Small helpers ──────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private fx(owner: Owner): WoodFx { return owner === 'player' ? this.pfx : this.nfx; }
  private hx(owner: Owner): WoodHealFx { return owner === 'player' ? this.phx : this.nhx; }
  private col(owner: Owner): WoodColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): GluttonyAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private bodyR(f: Fighter): number { return (f.body as Body | null)?.radius || 20; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0 && !f.downed; }
  private dist(ax: number, ay: number, bx: number, by: number): number { return Math.hypot(ax - bx, ay - by); }

  private isWood(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === WOOD_ELEMENT_ID : this.api.npcElementId === WOOD_ELEMENT_ID;
  }

  private focus(owner: Owner, name: 'brewmaster' | 'briar' | 'deep-roots'): boolean {
    return this.api.hasFocus(owner, `gluttony-${name}`);
  }
  /** The four brews are told apart by colour, so a focus's one hue must not reach them. */
  private brewCol(owner: Owner): WoodColorFn {
    return this.focus(owner, 'brewmaster') || this.focus(owner, 'briar') || this.focus(owner, 'deep-roots') ? (c) => c : this.col(owner);
  }
  private cookMs(owner: Owner): number { return this.focus(owner, 'brewmaster') ? BREWMASTER_COOK_MS : COOK_MAX_MS; }
  private brewMs(owner: Owner): number { return this.focus(owner, 'deep-roots') ? DEEP_BREW_MS : BREW_MS; }
  private startSap(owner: Owner): number { return this.focus(owner, 'brewmaster') ? BREWMASTER_SAP : START_SAP; }

  /** Whether this sim decides what this side's kit does (an online body is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** PvP mirrors the arena; co-op shares one. */
  private netX(x: number): number { return this.api.isInvasion ? x : this.api.width - x; }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  spriteOn(owner: Owner): boolean { return this.side(owner).sprite !== null; }

  /** The sprite is out — here or, for a remote ent, on its own machine (what to draw). */
  private spriting(owner: Owner): boolean { return this.spriteOn(owner) || !!this.side(owner).netTree; }

  /**
   * Who `owner` can help. Only the player has allies anywhere: an online co-op teammate (their
   * body lives on their machine) and the City's bots. The npc slot is an enemy in a duel and the
   * co-op teammate itself in an Invasion — it never has allies of its own.
   */
  private alliesOf(owner: Owner): Ally[] {
    if (owner !== 'player' || !(this.api.isInvasion || voidFight)) return [];
    const out: Ally[] = [];
    if (this.api.isOnline || voidFight) {
      for (const t of this.api.coopTeammates()) if (t.fighter.active) out.push({ f: t.fighter, slot: t.slot });
    }
    for (const c of this.api.companions()) if (this.alive(c)) out.push({ f: c, slot: null });
    return out;
  }

  /** Fallen allies in reach of a revive. */
  private corpsesOf(owner: Owner): Ally[] {
    if (owner !== 'player' || !(this.api.isInvasion || voidFight)) return [];
    const out: Ally[] = [];
    if (this.api.isOnline || voidFight) for (const t of this.api.coopDowned()) out.push({ f: t.fighter, slot: t.slot });
    for (const c of this.api.companions()) if (c.active && (c.downed || c.hp <= 0)) out.push({ f: c, slot: null });
    return out;
  }

  /** The ent plus its allies: who a brew and the roots reach. */
  private friendsOf(owner: Owner): Ally[] {
    const self = this.fighter(owner);
    const out = this.alliesOf(owner);
    if (this.alive(self)) out.unshift({ f: self, slot: null });
    return out;
  }

  private enemiesOf(owner: Owner): Fighter[] {
    if (owner === 'npc') return this.api.isInvasion ? [] : this.alive(this.api.player) ? [this.api.player] : [];
    return this.api.enemies.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  // ── Sap HP ─────────────────────────────────────────────────────────────

  /** This body's per-source sap, squared with whatever `sapHp` has lost since (spent evenly). */
  private bucketsOf(f: Fighter): Map<string, number> {
    let b = this.buckets.get(f);
    if (!b) { b = new Map(); this.buckets.set(f, b); }
    let sum = 0;
    for (const v of b.values()) sum += v;
    const have = Math.max(0, f.sapHp);
    if (sum > have + 0.01) {
      const k = sum > 0 ? have / sum : 0;
      for (const [key, v] of b) b.set(key, v * k);
    } else if (have > sum + 0.01) {
      // Sap from somewhere else (an old save of the layer, a gift's rounding): an uncapped share.
      b.set('other', (b.get('other') ?? 0) + (have - sum));
    }
    return b;
  }

  /**
   * Heal `f` by `amount`: health first, and once they are at full health what is left becomes Sap
   * HP, as far as `src`'s own cap allows on this body. Returns what was actually given.
   */
  private mendBody(f: Fighter, amount: number, src: string): number {
    if (!(amount > 0) || !f.active || f.hp <= 0 || f.netGhost) return 0;
    const before = f.hp;
    f.heal(amount);
    const healed = Math.max(0, f.hp - before);
    const left = amount - healed;
    if (left <= 0.01 || f.hp < f.maxHp - f.clottedHp - 0.5) return healed;
    const cap = (SAP_CAP as Record<string, number>)[src] ?? 0;
    const b = this.bucketsOf(f);
    const hold = b.get(src) ?? 0;
    const add = Math.max(0, Math.min(left, cap - hold));
    if (add > 0) {
      b.set(src, hold + add);
      f.sapHp += add;
    }
    return healed + add;
  }

  // ── Giving ─────────────────────────────────────────────────────────────

  /** Hand `g` to an ally: on a body we own it lands now; a teammate's machine is sent it. */
  private give(owner: Owner, a: Ally, g: WoodGift): void {
    if (!this.simulates(owner)) return;
    const caster = this.fighter(owner);
    if (a.slot !== null) {
      this.api.sendGift(a.slot, g);
      if (g.m) caster.addUltCharge(g.m * 0.5);
      return;
    }
    const given = this.applyGift(a.f, g);
    if (given > 0 && a.f !== caster) caster.addUltCharge(given);
  }

  /** Apply a gift to a body this machine owns. Returns the health and sap it gave. */
  private applyGift(f: Fighter, g: WoodGift): number {
    if (!f.active || f.netGhost) return 0;
    if (g.tx !== undefined && g.ty !== undefined) this.teleport(f, g.tx, g.ty);
    if (g.pg) this.api.purgeDebuffs(f);
    let given = 0;
    if (g.m) given += this.mendBody(f, g.m, g.src ?? 'other');
    if (g.rg && g.rgMs) this.regens.set(f, { perSec: g.rg, until: this.now + g.rgMs, acc: 0 });
    if (g.b && g.ms) this.addBuff(f, g.b, g.p ?? 1, g.ms);
    if (g.ext) this.extendGoodThings(f, g.ext);
    if (g.fy !== undefined) {
      if (g.fy > 0) this.wings.set(f, this.now + g.fy);
      else this.wings.delete(f);
    }
    return given;
  }

  /** A Wood teammate's gift reached our machine. */
  receiveGift(g: WoodGift): void {
    const p = this.api.player;
    if (!p || !p.active) return;
    this.applyGift(p, g);
    this.phx.mendHit(p.x, p.y);
  }

  /** Perfect Void: a Wood player elsewhere gave this to a bot that lives here. */
  giveTo(f: Fighter, g: WoodGift): void { this.applyGift(f, g); this.phx.mendHit(f.x, f.y); }

  private teleport(f: Fighter, x: number, y: number): void {
    const b = this.api.bounds;
    const nx = Phaser.Math.Clamp(x, b.x + 20, b.right - 20);
    const ny = Phaser.Math.Clamp(y, b.y + 20, b.bottom - 20);
    const body = f.body as Body | null;
    if (body) body.reset(nx, ny);
    else f.setPosition(nx, ny);
  }

  private addBuff(f: Fighter, kind: WoodBuffKind, pot: number, ms: number): void {
    let list = this.buffs.get(f);
    if (!list) { list = []; this.buffs.set(f, list); }
    const until = this.now + ms;
    const have = list.find((b) => b.kind === kind);
    if (have) {
      // The stronger cup wins; a fresh one at least resets the clock.
      if (pot >= have.pot) { have.pot = pot; have.until = Math.max(have.until, until); }
      else have.until = Math.max(have.until, until);
    } else list.push({ kind, pot, until });
  }

  private extendGoodThings(f: Fighter, ms: number): void {
    for (const b of this.buffs.get(f) ?? []) b.until += ms;
    const r = this.regens.get(f);
    if (r) r.until += ms;
    extendBuffs(f, ms, Date.now(), this.now);
  }

  private potOf(f: Fighter, kind: WoodBuffKind): number {
    let best = 0;
    for (const b of this.buffs.get(f) ?? []) if (b.kind === kind && this.now < b.until) best = Math.max(best, b.pot);
    return best;
  }

  // ── Casts ──────────────────────────────────────────────────────────────

  /** Click: a healing thorn — or, with the sprite out, a bramble thorn at an enemy. */
  doMend(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f) && !this.spriting(owner)) return;
    const harmful = this.spriting(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const speed = harmful ? BRAMBLE_SPEED : MEND_SPEED;
    this.thorns.push({
      owner, x: f.x + Math.cos(ang) * 18, y: f.y + Math.sin(ang) * 18,
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, flown: 0,
      range: harmful ? BRAMBLE_RANGE : MEND_RANGE, harmful, dead: false, hits: new Set(),
    });
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, harmful ? 'whoosh' : 'vine-grow', f.x, harmful ? 1.6 : 1.8, 0.35);
  }

  /** E released (or the bot serving): the brew goes round everyone near. */
  doOakbrew(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const at = this.brewCentre(owner);
    const cook = s.cook ? Phaser.Math.Clamp((this.now - s.cook.start) / this.cookMs(owner), 0, 1) : 0.2;
    const kind = s.cook?.kind ?? s.brewKind;
    s.cook = null;
    this.avatar(owner)?.setCooking(null);
    this.avatar(owner)?.drink();
    const pot = POT_MIN + (1 - POT_MIN) * cook;
    const cups: [BrewKind, number][] = [[kind, pot]];
    // Brewmaster focus: the next brew on the menu comes with it.
    if (this.focus(owner, 'brewmaster')) {
      cups.push([BREW_KINDS[(BREW_KINDS.indexOf(kind) + 1) % BREW_KINDS.length], pot * BREWMASTER_SECOND]);
    }
    cups.forEach(([k], i) => this.hx(owner).brewServe(k, at.x, at.y, BREW_R * (1 - i * 0.3)));
    this.sfx(owner, 'heal', f.x, 0.8 + cook * 0.4, 0.5);
    if (!this.simulates(owner)) return;
    for (const a of this.friendsOf(owner)) {
      if (this.dist(a.f.x, a.f.y, at.x, at.y) > BREW_R + this.bodyR(a.f)) continue;
      for (const [k, p] of cups) {
        const g: WoodGift = { b: k, p, ms: this.brewMs(owner) };
        if (k === 'bark') { g.m = BREW_SAP * p; g.src = 'brew'; }
        this.give(owner, a, g);
      }
    }
  }

  /** R: a root that grows toward the cursor. */
  doEscapeRoot(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    // One root per side at a time: a new one replaces a waiting sprite root.
    for (const r of this.roots) if (r.owner === owner && !r.diedAt) r.diedAt = this.now;
    this.roots.push({
      owner, pts: [{ x: f.x, y: f.y + 10 }], ang, len: 0, aimX: tx, aimY: ty, ride: this.spriting(owner),
      grownAt: 0, dieAt: 0, diedAt: 0, seed: Math.random() * 99,
    });
    this.avatar(owner)?.play('slam', ang);
    this.sfx(owner, 'vine-grow', f.x, 0.9, 0.6);
  }

  /** F: ambrosia — thrown at the cursor, or with the sprite out, sprinkled straight on its ally. */
  doRegrowth(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    if (s.sprite) {
      const a = s.sprite.ally;
      this.hx(owner).ambrosiaBurst(a.f.x, a.f.y, 40);
      this.sfx(owner, 'heal', a.f.x, 1.3, 0.6);
      this.give(owner, a, { m: DUST_SAP, src: 'ambrosia', pg: 1, ext: BLESS_EXTEND_MS });
      return;
    }
    if (!this.alive(f) || s.netTree) return;
    const d = this.dist(f.x, f.y, tx, ty);
    const k = d > DUST_RANGE ? DUST_RANGE / d : 1;
    this.dusts.push({
      owner, sx: f.x, sy: f.y - 10, tx: f.x + (tx - f.x) * k, ty: f.y + (ty - f.y) * k, start: this.now,
      seed: Math.random() * 99,
    });
    this.avatar(owner)?.play('punch', Math.atan2(ty - f.y, tx - f.x));
    this.sfx(owner, 'whoosh', f.x, 1.3, 0.4);
  }

  /** Q: the sprite rides the ally nearest the cursor — or, with it already out, comes home. */
  doSprite(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (s.sprite) { this.endSprite(owner); return; }
    const f = this.fighter(owner);
    if (!this.simulates(owner)) {
      // A remote ent: its machine decides who it rides; here the tree stands where it was.
      return;
    }
    const ally = this.pickSpriteAlly(owner, tx, ty);
    if (!ally) { f.resetCooldown(WOOD_ID.sprite); return; }
    s.sprite = { ally, treeX: f.x, treeY: f.y, start: this.now, until: this.now + SPRITE_MS };
    f.woodTreeForm = true;
    const body = f.body as Body | null;
    if (body) body.checkCollision.none = true;
    this.give(owner, ally, { fy: SPRITE_MS });
    this.hx(owner).spriteBurst(f.x, f.y - 20);
    this.sfx(owner, 'heal', f.x, 1.6, 0.7);
    this.relay(owner, `wdx-q1:${Math.round(this.netX(f.x))}:${Math.round(f.y)}`);
  }

  /** The ally nearest the cursor the sprite could reach, or null (and Q is refused). */
  pickSpriteAlly(owner: Owner, tx: number, ty: number): Ally | null {
    const f = this.fighter(owner);
    let best: Ally | null = null;
    let bestD = Infinity;
    for (const a of this.alliesOf(owner)) {
      if (this.dist(f.x, f.y, a.f.x, a.f.y) > SPRITE_PICK_R) continue;
      const d = this.dist(tx, ty, a.f.x, a.f.y);
      if (d < bestD) { bestD = d; best = a; }
    }
    return best;
  }

  private endSprite(owner: Owner): void {
    const s = this.side(owner);
    const sp = s.sprite;
    if (!sp) return;
    s.sprite = null;
    const f = this.fighter(owner);
    f.woodTreeForm = false;
    const body = f.body as Body | null;
    if (body) body.checkCollision.none = false;
    this.hx(owner).spriteBurst(f.x, f.y);
    this.teleport(f, sp.treeX, sp.treeY);
    this.hx(owner).spriteBurst(sp.treeX, sp.treeY - 20);
    this.give(owner, sp.ally, { fy: 0 });
    for (const r of this.roots) if (r.owner === owner && r.ride && !r.diedAt) r.diedAt = this.now;
    this.relay(owner, 'wdx-q0');
  }

  // ── Cooking (E is a hold) ──────────────────────────────────────────────

  startCook(owner: Owner): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.cook || !this.alive(f) && !s.sprite) return false;
    if (f.getCooldownRatio(WOOD_ID.brew) < 1) return false;
    s.cook = { start: this.now, kind: s.brewKind, base: Math.max(0, f.hp) + f.sapHp };
    this.avatar(owner)?.setCooking(0);
    this.sfx(owner, 'vine-grow', f.x, 0.6, 0.35);
    this.relay(owner, `wdx-ck:${BREW_KINDS.indexOf(s.brewKind)}`);
    return true;
  }

  private spill(owner: Owner): void {
    const s = this.side(owner);
    if (!s.cook) return;
    const f = this.fighter(owner);
    const at = this.brewCentre(owner);
    this.hx(owner).brewSpill(at.x, at.y, s.cook.kind);
    s.cook = null;
    this.avatar(owner)?.setCooking(null);
    this.sfx(owner, 'hit', f.x, 0.7, 0.4);
    if (this.simulates(owner)) {
      f.startCooldown(WOOD_ID.brew);
      const def = f.element.abilities.find((a) => a.id === WOOD_ID.brew);
      if (def) f.reduceCooldown(WOOD_ID.brew, Math.max(0, def.cooldown - SPILL_LEFT_MS));
    }
    this.relay(owner, 'wdx-sp');
  }

  private updateCooking(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.cook) continue;
      const f = this.fighter(owner);
      const cook = Phaser.Math.Clamp((this.now - s.cook.start) / this.cookMs(owner), 0, 1);
      s.cook.kind = s.brewKind;
      this.avatar(owner)?.setCooking(cook);
      if (!this.simulates(owner)) continue;
      if (!this.alive(f) && !s.sprite) { this.spill(owner); continue; }
      const total = Math.max(0, f.hp) + f.sapHp;
      // Getting hit ruins the brew — except the sprite's, which nothing can upset.
      if (!s.sprite && total < s.cook.base - 0.5) { this.spill(owner); continue; }
      s.cook.base = Math.max(s.cook.base, total);
      if (owner === 'player' && !this.api.eKey.isDown) this.serve(owner);
      else if (cook >= 1) this.serve(owner);
    }
  }

  private serve(owner: Owner): void {
    const f = this.fighter(owner);
    const ctx: CastContext = owner === 'player'
      ? this.api.buildPlayerContext(this.side(owner).aimX, this.side(owner).aimY)
      : this.api.buildNpcContext(f.x, f.y);
    if (!f.castAbility(WOOD_ID.brew, ctx)) {
      this.side(owner).cook = null;
      this.avatar(owner)?.setCooking(null);
    }
  }

  private brewCentre(owner: Owner): Pt {
    const f = this.fighter(owner);
    return { x: f.x, y: f.y };
  }

  // ── Per-frame simulation ───────────────────────────────────────────────

  private updateThorns(dt: number): void {
    for (const t of this.thorns) {
      if (t.dead) continue;
      const step = Math.hypot(t.vx, t.vy) * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.flown += step;
      if (t.flown >= t.range) { t.dead = true; continue; }
      if (t.harmful) {
        // The sprite's bramble: the first enemy it touches.
        const targets = this.simulates(t.owner) ? this.enemiesOf(t.owner)
          : (this.alive(this.api.player) && !this.api.isInvasion ? [this.api.player] : []);
        for (const e of targets) {
          if (this.dist(t.x, t.y, e.x, e.y) > this.bodyR(e) + THORN_HIT_PAD) continue;
          t.dead = true;
          this.hx(t.owner).thornHit(t.x, t.y, Math.atan2(t.vy, t.vx));
          if (this.simulates(t.owner)) e.takeDamage(BRAMBLE_DAMAGE, { source: this.fighter(t.owner) });
          break;
        }
        continue;
      }
      // The healing thorn passes through enemies and stops in the first ally (Briar: in nobody).
      const briar = this.focus(t.owner, 'briar');
      if (briar) {
        const foes = this.simulates(t.owner) ? this.enemiesOf(t.owner)
          : this.alive(this.api.player) && !this.api.isInvasion ? [this.api.player] : [];
        for (const e of foes) {
          if (t.hits.has(e) || this.dist(t.x, t.y, e.x, e.y) > this.bodyR(e) + THORN_HIT_PAD) continue;
          t.hits.add(e);
          this.hx(t.owner).thornHit(t.x, t.y, Math.atan2(t.vy, t.vx));
          if (this.simulates(t.owner)) e.takeDamage(BRIAR_DAMAGE, { source: this.fighter(t.owner) });
        }
      }
      if (this.simulates(t.owner)) {
        for (const a of this.alliesOf(t.owner)) {
          if (t.hits.has(a.f) || this.dist(t.x, t.y, a.f.x, a.f.y) > this.bodyR(a.f) + THORN_HIT_PAD) continue;
          t.hits.add(a.f);
          this.landMend(t.owner, a);
          if (briar) continue;
          t.dead = true;
          break;
        }
      } else if (this.api.isInvasion && !briar) {
        // A teammate's thorn: it stops in us (the heal itself arrives as their gift).
        const p = this.api.player;
        if (this.alive(p) && this.dist(t.x, t.y, p.x, p.y) <= this.bodyR(p) + THORN_HIT_PAD) t.dead = true;
      }
    }
    this.thorns = this.thorns.filter((t) => !t.dead);
  }

  private landMend(owner: Owner, a: Ally): void {
    const f = a.f;
    this.hx(owner).mendHit(f.x, f.y);
    this.sfx(owner, 'heal', f.x, 1.5, 0.35);
    const missing = 1 - Phaser.Math.Clamp(f.hp / Math.max(1, f.maxHp), 0, 1);
    const regenerating = a.slot === null ? this.now < (this.regens.get(f)?.until ?? 0) : false;
    const amount = (this.focus(owner, 'brewmaster') ? BREWMASTER_MEND : MEND_HEAL) * (1 + MEND_LOW_BONUS * missing) * (regenerating ? MEND_REGEN_BONUS : 1);
    this.give(owner, a, { m: amount, src: 'mend', rg: MEND_REGEN_HPS, rgMs: this.focus(owner, 'briar') ? BRIAR_REGEN_MS : MEND_REGEN_MS });
  }

  private updateRoots(dt: number): void {
    for (const r of this.roots) {
      if (r.diedAt) continue;
      const tip = r.pts[r.pts.length - 1];
      if (!r.grownAt) {
        // Steer the tip toward the cursor (the player's live one; a bot's, or a replica's, fixed).
        if (r.owner === 'player') { r.aimX = this.side('player').aimX; r.aimY = this.side('player').aimY; }
        const want = Math.atan2(r.aimY - tip.y, r.aimX - tip.x);
        const diff = Phaser.Math.Angle.Wrap(want - r.ang);
        r.ang += Phaser.Math.Clamp(diff, -ROOT_TURN * dt, ROOT_TURN * dt);
        const step = ROOT_SPEED * dt;
        const nx = tip.x + Math.cos(r.ang) * step;
        const ny = tip.y + Math.sin(r.ang) * step;
        const b = this.api.bounds;
        const out = nx < b.x + 8 || nx > b.right - 8 || ny < b.y + 8 || ny > b.bottom - 8;
        r.len += step;
        const last = r.pts[r.pts.length - 1];
        if (r.pts.length < 2 || this.dist(last.x, last.y, r.pts[r.pts.length - 2]?.x ?? last.x, r.pts[r.pts.length - 2]?.y ?? last.y) >= ROOT_STEP) {
          r.pts.push({ x: nx, y: ny });
        } else {
          last.x = nx;
          last.y = ny;
        }
        const deep = !r.ride && this.focus(r.owner, 'deep-roots');
        if (r.len >= ROOT_LEN || out || (deep && this.dist(nx, ny, r.aimX, r.aimY) <= step + 6)) {
          r.grownAt = this.now;
          r.dieAt = this.now + (r.ride ? ROOT_STAND_MS : 350);
          if (r.ride) this.sfx(r.owner, 'heal', nx, 1.8, 0.4);
        }
        // An ally at the tip trades places with the ent (not the sprite's root: that one is ridden).
        if (!r.ride && this.simulates(r.owner)) {
          const t = r.pts[r.pts.length - 1];
          for (const a of this.alliesOf(r.owner)) {
            if (this.dist(t.x, t.y, a.f.x, a.f.y) > this.bodyR(a.f) + ROOT_CATCH) continue;
            this.swapWith(r.owner, a);
            r.grownAt = this.now;
            r.dieAt = this.now + 400;
            break;
          }
          if (deep && r.grownAt) this.deepCircle(r.owner, t.x, t.y);
        }
      } else if (this.now >= r.dieAt) {
        r.diedAt = this.now;
      }
    }
    this.roots = this.roots.filter((r) => !r.diedAt || this.now - r.diedAt < 450);
  }

  private swapWith(owner: Owner, a: Ally): void {
    const f = this.fighter(owner);
    const fx = f.x, fy = f.y, ax = a.f.x, ay = a.f.y;
    this.hx(owner).swap(fx, fy, ax, ay);
    this.sfx(owner, 'whoosh', fx, 0.8, 0.6);
    this.teleport(f, ax, ay);
    this.give(owner, a, { tx: fx, ty: fy, m: ROOT_HEAL, src: 'root', b: 'escape', p: 1, ms: ESCAPE_MS });
  }

  /** The sprite's root is grown: ride it — the ally and the sprite go to its tip. */
  rideRoot(owner: Owner): boolean {
    const s = this.side(owner);
    if (!s.sprite) return false;
    const r = this.roots.find((q) => q.owner === owner && q.ride && q.grownAt && !q.diedAt);
    if (!r) return false;
    const tip = r.pts[r.pts.length - 1];
    const a = s.sprite.ally;
    this.hx(owner).swap(a.f.x, a.f.y, tip.x, tip.y);
    this.sfx(owner, 'whoosh', tip.x, 0.9, 0.6);
    if (a.slot === null) this.teleport(a.f, tip.x, tip.y);
    this.give(owner, a, {
      ...(a.slot !== null ? { tx: tip.x, ty: tip.y } : {}), m: ROOT_HEAL, src: 'root', b: 'escape', p: 1, ms: ESCAPE_MS,
    });
    r.diedAt = this.now;
    this.relay(owner, `wdx-rd:${Math.round(this.netX(tip.x))}:${Math.round(tip.y)}`);
    return true;
  }

  private updateDusts(): void {
    for (const d of this.dusts) {
      if (this.now - d.start < DUST_MS) continue;
      this.hx(d.owner).ambrosiaBurst(d.tx, d.ty, DUST_R);
      this.sfx(d.owner, 'heal', d.tx, 1.2, 0.6);
      d.start = -1;
      if (!this.simulates(d.owner)) continue;
      for (const a of this.alliesOf(d.owner)) {
        if (this.dist(d.tx, d.ty, a.f.x, a.f.y) > DUST_R + this.bodyR(a.f)) continue;
        this.give(d.owner, a, { m: DUST_SAP, src: 'ambrosia', pg: 1 });
      }
      for (const c of this.corpsesOf(d.owner)) {
        if (this.dist(d.tx, d.ty, c.f.x, c.f.y) > DUST_R + this.bodyR(c.f)) continue;
        this.revive(d.owner, c, DUST_SAP, 'ambrosia');
      }
    }
    this.dusts = this.dusts.filter((d) => d.start >= 0);
  }

  private revive(owner: Owner, c: Ally, sap: number, src: string): void {
    this.hx(owner).revive(c.f.x, c.f.y);
    if (c.slot !== null) this.api.reviveCoop(c.slot);
    else this.api.reviveCompanion(c.f, REVIVE_FRAC);
    // Health first, so a revived ally fills up before any of it turns to sap.
    this.give(owner, c, { m: sap + c.f.maxHp, src, pg: 1 });
  }

  /** Cycle of Life: the circles heal, sap and buff every friendly body standing in them. */
  private updateCircles(delta: number): void {
    this.circles = this.circles.filter((c) => this.now < c.until);
    for (const c of this.circles) {
      c.acc += delta;
      if (c.acc < ROOTS_TICK_MS) continue;
      c.acc -= ROOTS_TICK_MS;
      if (!this.simulates(c.owner)) continue;
      const heal = ROOTS_HPS * (ROOTS_TICK_MS / 1000);
      // The local player is always a friend of their own side's roots — whatever they are now.
      const friends: Ally[] = [];
      const self = this.fighter(c.owner);
      if (this.alive(self)) friends.push({ f: self, slot: null });
      for (const a of this.alliesOf(c.owner)) friends.push(a);
      for (const a of friends) {
        if (this.dist(c.x, c.y, a.f.x, a.f.y) > ROOTS_R) continue;
        this.give(c.owner, a, { m: heal, src: 'roots', b: 'roots', p: 1, ms: ROOTS_TICK_MS + 250 });
      }
    }
  }

  /** The ent fell: its roots go down where it lay. */
  private updateDeaths(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      const live = this.alive(f);
      if (this.isWood(owner) && this.simulates(owner) && s.wasAlive && !live && !s.rooted && f) {
        s.rooted = true;
        this.plantCircle(owner, f.x, f.y);
        this.relay(owner, `wdx-rt:${Math.round(this.netX(f.x))}:${Math.round(f.y)}`);
      }
      if (live) s.rooted = false;
      s.wasAlive = live && this.isWood(owner);
    }
  }

  /** Deep Roots focus: a small life of its own where the root came up, the oldest making room. */
  private deepCircle(owner: Owner, x: number, y: number): void {
    const mine = this.circles.filter((c) => c.owner === owner && c.until !== Infinity);
    if (mine.length >= DEEP_CIRCLES) this.circles.splice(this.circles.indexOf(mine[0]), 1);
    this.plantCircle(owner, x, y, this.now + DEEP_CIRCLE_MS);
    this.relay(owner, `wdx-rg:${Math.round(this.netX(x))}:${Math.round(y)}`);
  }

  private plantCircle(owner: Owner, x: number, y: number, until = Infinity): void {
    this.circles.push({ x, y, owner, seed: Math.random() * 99, acc: 0, until });
    this.pfx.leaves(x, y, 14, 60, 1200, 9, true);
    Sfx.playAt('vine-grow', x, { rate: 0.7, volume: 0.6 });
  }

  /** Tag team: where this bout's Woods fell, this one included if it is lying there now. */
  rootsForCarry(): Pt[] {
    const out: Pt[] = this.circles.filter((c) => c.owner === 'player' && c.until === Infinity).map((c) => ({ x: c.x, y: c.y }));
    const p = this.api.player;
    if (this.isWood('player') && p && !this.alive(p) && !this.sides.player.rooted) out.push({ x: p.x, y: p.y });
    return out;
  }

  private updateSprites(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const sp = s.sprite;
      if (!sp) continue;
      const f = this.fighter(owner);
      const a = sp.ally;
      const fallen = !a.f.active || a.f.hp <= 0 || a.f.downed;
      if (fallen) {
        this.revive(owner, a, SPRITE_REVIVE_SAP, 'sprite');
        this.endSprite(owner);
        continue;
      }
      if (this.now >= sp.until || !f.active) { this.endSprite(owner); continue; }
      // Ride on the ally's shoulder, leaning toward the cursor.
      const aim = Math.atan2(s.aimY - a.f.y, s.aimX - a.f.x);
      this.teleport(f, a.f.x + Math.cos(aim) * 24, a.f.y + Math.sin(aim) * 14 - 28);
      const body = f.body as Body | null;
      body?.setVelocity(0, 0);
    }
  }

  /** Single writer of every wood field on every body this kit has touched. */
  private writeFields(dt: number): void {
    const touched = new Set<Fighter>(this.written);
    for (const f of this.buffs.keys()) touched.add(f);
    const p = this.api.player;
    const n = this.api.npc;
    const pFury = p ? this.potOf(p, 'fury') : 0;
    const nFury = n && !this.api.isInvasion ? this.potOf(n, 'fury') : 0;
    if (pFury > 0) for (const e of this.api.enemies) touched.add(e);
    if (nFury > 0 && p) touched.add(p);
    const next = new Set<Fighter>();
    for (const f of touched) {
      if (!f || !f.active) { this.buffs.delete(f); continue; }
      const list = (this.buffs.get(f) ?? []).filter((b) => this.now < b.until);
      if (list.length) this.buffs.set(f, list); else this.buffs.delete(f);
      const pot = (k: WoodBuffKind): number => list.reduce((m, b) => (b.kind === k ? Math.max(m, b.pot) : m), 0);
      const inRoots = pot('roots') > 0;
      let incoming = (1 - BARK_ARMOR * pot('bark')) * (inRoots ? ROOTS_ARMOR : 1);
      if (f === p && nFury > 0) incoming *= 1 + FURY_DAMAGE * nFury;
      else if (f !== p && f !== n && pFury > 0) incoming *= 1 + FURY_DAMAGE * pFury;
      else if (f === n && !this.api.isInvasion && pFury > 0) incoming *= 1 + FURY_DAMAGE * pFury;
      const speed = (1 + SWIFT_HASTE * pot('swift')) * (1 + ESCAPE_HASTE * pot('escape')) * (inRoots ? ROOTS_HASTE : 1);
      const cdr = 1 - SWIFT_CDR * pot('swift');
      const attack = (1 - FURY_ATTACK * pot('fury')) * (inRoots ? ROOTS_ATTACK : 1);
      const dmg = 1 + FURY_DAMAGE * pot('fury');
      f.woodIncomingMult = incoming;
      f.woodSpeedMult = speed;
      f.woodCooldownMult = cdr;
      f.woodClickCooldownMult = attack;
      f.woodDamageMult = dmg;
      const charge = pot('charge');
      if (charge > 0 && !f.netGhost) f.addUltCharge(CHARGE_PPS * charge * dt);
      if (incoming !== 1 || speed !== 1 || cdr !== 1 || attack !== 1 || dmg !== 1) next.add(f);
    }
    this.written = next;
  }

  private updateRegens(dt: number): void {
    for (const [f, r] of this.regens) {
      if (!f.active || this.now >= r.until || f.netGhost) { this.regens.delete(f); continue; }
      r.acc += r.perSec * dt;
      if (r.acc >= 1) {
        const whole = Math.floor(r.acc);
        r.acc -= whole;
        this.mendBody(f, whole, 'mend');
      }
    }
  }

  // ── Online ─────────────────────────────────────────────────────────────

  replayNet(id: string): boolean {
    if (!id.startsWith('wdx-')) return false;
    const parts = id.split(':');
    const num = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const s = this.sides.npc;
    switch (parts[0]) {
      case 'wdx-ck':
        s.brewKind = BREW_KINDS[num(1)] ?? 'bark';
        s.cook = { start: this.now, kind: s.brewKind, base: 0 };
        this.avatar('npc')?.setCooking(0);
        break;
      case 'wdx-sp':
        if (s.cook) {
          const n = this.api.npc;
          this.nhx.brewSpill(n.x, n.y, s.cook.kind);
          s.cook = null;
          this.avatar('npc')?.setCooking(null);
        }
        break;
      case 'wdx-rt':
        this.plantCircle('npc', this.netX(num(1)), num(2));
        break;
      case 'wdx-rg':
        this.deepCircle('npc', this.netX(num(1)), num(2));
        break;
      case 'wdx-q1':
        s.netTree = { x: this.netX(num(1)), y: num(2) };
        this.nhx.spriteBurst(s.netTree.x, s.netTree.y - 20);
        break;
      case 'wdx-q0':
        if (s.netTree) this.nhx.spriteBurst(s.netTree.x, s.netTree.y - 20);
        s.netTree = null;
        break;
      case 'wdx-rd':
        this.nhx.swap(this.api.npc.x, this.api.npc.y, this.netX(num(1)), num(2));
        for (const r of this.roots) if (r.owner === 'npc' && !r.diedAt) r.diedAt = this.now;
        break;
    }
    return true;
  }

  // ── Input ──────────────────────────────────────────────────────────────

  /** A press on the brew menu picks a brew and never fires a thorn. */
  capturesPointer(pointer: Phaser.Input.Pointer): boolean {
    if (!this.isWood('player') || !this.menuSlots.length) { this.menuHover = -1; return false; }
    const x = pointer.worldX, y = pointer.worldY;
    const hit = this.menuSlots.findIndex((m) => this.dist(x, y, m.x, m.y) <= m.r + 4);
    this.menuHover = hit;
    if (!pointer.leftButtonDown()) { this.menuLatched = false; return false; }
    if (this.menuLatched) return true;
    if (hit < 0) return false;
    this.menuLatched = true;
    this.sides.player.brewKind = BREW_KINDS[hit];
    Sfx.play('ui-click', { volume: 0.5 });
    return true;
  }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (this.api.elementId !== WOOD_ELEMENT_ID) return;
    const p = this.api.player;
    const s = this.sides.player;
    s.aimX = mouseX;
    s.aimY = mouseY;
    if (!this.alive(p) && !s.sprite) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    if (pointer.leftButtonDown() && !this.menuLatched) p.castAbility(WOOD_ID.mend, ctx());
    if (just(eKey)) this.startCook('player');
    if (just(rKey)) {
      if (!this.rideRoot('player')) p.castAbility(WOOD_ID.root, ctx());
    }
    if (just(fKey)) p.castAbility(WOOD_ID.regrowth, ctx());
    if (just(qKey)) {
      if (s.sprite) this.endSprite('player');
      else if (this.pickSpriteAlly('player', mouseX, mouseY)) p.castAbility(WOOD_ID.sprite, ctx());
      else Sfx.play('ui-click', { volume: 0.4, rate: 0.6 });
    }
  }

  // ── What ArenaScene asks ───────────────────────────────────────────────

  /** The sprite rides its ally: no walking, no dodging. */
  isPlayerControlLost(): boolean { return this.isWood('player') && this.spriteOn('player'); }

  playerVelocity(): { vx: number; vy: number } | null {
    return this.isWood('player') && this.spriteOn('player') ? { vx: 0, vy: 0 } : null;
  }

  locksNpc(): boolean { return this.spriteOn('npc'); }

  getBarRatio(abilityId: string): number | null {
    if (!WOOD_ABILITY_IDS.has(abilityId) || !this.isWood('player')) return null;
    const s = this.sides.player;
    if (abilityId === WOOD_ID.brew && s.cook) return Phaser.Math.Clamp((this.now - s.cook.start) / this.cookMs('player'), 0, 1);
    if (abilityId === WOOD_ID.sprite && s.sprite) return Phaser.Math.Clamp((s.sprite.until - this.now) / SPRITE_MS, 0, 1);
    if (abilityId === WOOD_ID.root && s.sprite && this.roots.some((r) => r.owner === 'player' && r.ride && r.grownAt && !r.diedAt)) return 1;
    return null;
  }

  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f || !this.side(owner).cook || this.side(owner).sprite) continue;
      this.spill(owner);
      return ['Oakbrew'];
    }
    return [];
  }

  revertForms(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f || !this.side(owner).sprite) continue;
      this.endSprite(owner);
      return ['Woodland Sprite'];
    }
    return [];
  }

  /** The cards say what each key does while the sprite is out. */
  private relabelBars(): void {
    const on = this.isWood('player') && this.spriteOn('player');
    const mode = on ? 'sprite' : '';
    if (mode === this.barMode) return;
    this.barMode = mode;
    const alt: Record<string, [string, string]> = {
      [WOOD_ID.mend]: ['Bramble Thorn', 'Throw a bramble thorn at an enemy for 9.'],
      [WOOD_ID.brew]: ['Oakbrew', 'Cook and serve as usual — nothing can spill it while you ride.'],
      [WOOD_ID.root]: ['Root Road', 'Grow a root; once it is grown, R again to carry your ally to its tip (heal and speed boost).'],
      [WOOD_ID.regrowth]: ['Blessing', 'Sprinkle ambrosia on your ally: Sap HP, debuffs gone, and their buffs last 4s longer.'],
      [WOOD_ID.sprite]: ['Back to the Tree', 'End the Woodland Sprite early.'],
    };
    const p = this.api.player;
    for (const bar of this.api.abilityBars) {
      const def = p.element.abilities.find((a) => a.id === bar.abilityId);
      if (!def || !WOOD_ABILITY_IDS.has(def.id)) continue;
      const a = on ? alt[def.id] : null;
      bar.lbl?.setText(`${def.displayKey}  ${a ? a[0] : def.name}`);
      bar.desc?.setText(a ? a[1] : def.description);
    }
  }

  // ── Bot ────────────────────────────────────────────────────────────────
  //
  // A duel gives the bot no allies, so its kit is the brew it serves itself. Synergies it plays on
  // purpose: Barkbrew stacks Sap HP on top of the 150 it starts with (sap takes 25% less), so it
  // re-brews when hurt; and since a hit spills the cup, it cooks only out of reach and serves
  // early the moment the enemy closes in.

  /** Cooking: whether to serve now (a full cook, or the enemy is about to spill it). */
  npcServeNow(t: Fighter): boolean {
    const s = this.sides.npc;
    if (!s.cook) return false;
    const n = this.api.npc;
    const cook = (this.now - s.cook.start) / this.cookMs('npc');
    return cook >= 0.95 || (cook >= 0.25 && this.dist(n.x, n.y, t.x, t.y) < NPC_SAFE_DIST * 0.75);
  }

  /** The brew the bot wants: armour and sap when hurt, otherwise speed to keep its distance. */
  npcBrewChoice(hpRatio: number): BrewKind {
    return hpRatio < 0.9 || this.api.npc.sapHp < 60 ? 'bark' : 'swift';
  }

  /** Deep Roots focus: a hurt bot's own steps are turned toward its circle, after the AI has moved it. */
  private npcStayHome(): void {
    const n = this.api.npc;
    if (!this.focus('npc', 'deep-roots') || !this.simulates('npc') || !this.alive(n) || n.hp > n.maxHp * 0.85) return;
    const c = this.circles.find((q) => q.owner === 'npc');
    const v = (n.body as Body | null)?.velocity;
    if (!c || !v) return;
    const d = this.dist(n.x, n.y, c.x, c.y);
    const speed = d < ROOTS_R * 0.5 ? 0 : v.length();
    v.set(((c.x - n.x) / Math.max(1, d)) * speed, ((c.y - n.y) / Math.max(1, d)) * speed);
  }

  bot(b: KitBot): string | null {
    const s = this.sides.npc;
    const t = b.target;
    if (s.cook) {
      if (this.npcServeNow(t)) { this.serve('npc'); return WOOD_ID.brew; }
      // Back away while it boils.
      const n = b.self;
      const ang = Math.atan2(n.y - t.y, n.x - t.x);
      b.moveToward(n.x + Math.cos(ang) * 120, n.y + Math.sin(ang) * 120, 10);
      return null;
    }
    // Briar focus: the thorn is a weapon now.
    if (this.focus('npc', 'briar') && b.dist < MEND_RANGE - 60 && b.cast(WOOD_ID.mend, b.aimX, b.aimY)) return WOOD_ID.mend;
    if (b.skipSpecials) return null;
    // Deep Roots focus: grow a circle a step behind it when hurt (`npcStayHome` keeps it there).
    if (this.focus('npc', 'deep-roots') && b.hpRatio < 0.85 && !this.circles.some((c) => c.owner === 'npc')) {
      const ang = Math.atan2(b.self.y - t.y, b.self.x - t.x);
      if (b.cast(WOOD_ID.root, b.self.x + Math.cos(ang) * 70, b.self.y + 10 + Math.sin(ang) * 70)) return WOOD_ID.root;
    }
    if (b.self.getCooldownRatio(WOOD_ID.brew) >= 1 && (b.dist > NPC_SAFE_DIST || b.hpRatio < 0.5)) {
      s.brewKind = this.npcBrewChoice(b.hpRatio);
      if (this.startCook('npc')) return null;
    }
    return null;
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────

  reset(): void {
    // `reset()` runs before the new fighters exist: plain fields only on whatever is still here.
    for (const f of this.written) this.clearFields(f);
    for (const owner of BOTH) {
      const f = this.side(owner).sprite ? this.fighter(owner) : null;
      if (f) f.woodTreeForm = false;
    }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.thorns = [];
    this.roots = [];
    this.dusts = [];
    this.circles = [];
    this.circlesLoaded = false;
    this.buckets.clear();
    this.buffs.clear();
    this.regens.clear();
    this.wings.clear();
    this.written.clear();
    this.menuSlots = [];
    this.menuHover = -1;
    this.menuLatched = false;
    for (const id of this.trayIds) this.api.setStatusIndicator(id, null);
    this.trayIds.clear();
    this.barMode = '';
    this.vizT = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.groundGfx, this.midGfx, this.airGfx, this.menuGfx]) g?.destroy();
    this.groundGfx = this.midGfx = this.airGfx = this.menuGfx = null;
    this.menuLabel?.destroy(); this.menuLabel = null;
    this.startSapGiven = { player: null, npc: null };
  }

  private startSapGiven: Record<Owner, Fighter | null> = { player: null, npc: null };

  private clearFields(f: Fighter): void {
    f.woodIncomingMult = 1;
    f.woodSpeedMult = 1;
    f.woodCooldownMult = 1;
    f.woodClickCooldownMult = 1;
    f.woodDamageMult = 1;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.2);
    if (!this.midGfx) this.midGfx = scene.add.graphics().setDepth(5.5);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(8.6);
  }

  private ensureMenu(on: boolean): void {
    if (!on) {
      this.menuGfx?.setVisible(false);
      this.menuLabel?.setVisible(false);
      this.menuSlots = [];
      return;
    }
    const { scene } = this.api;
    if (!this.menuGfx) this.menuGfx = scene.add.graphics().setDepth(40).setScrollFactor(0);
    if (!this.menuLabel) {
      this.menuLabel = scene.add.text(0, 0, '', {
        fontSize: '11px', fontFamily: 'monospace', color: '#f4f0e4', stroke: '#000000', strokeThickness: 3,
      }).setOrigin(0.5, 0).setDepth(40).setScrollFactor(0);
    }
    this.menuGfx.setVisible(true);
    this.menuLabel.setVisible(true);
  }

  private ensureAvatars(): void {
    const { scene } = this.api;
    if (this.isWood('player') && !this.playerAvatar) this.playerAvatar = new GluttonyAvatar(scene, this.pcol);
    if (!this.isWood('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isWood('npc') && !this.npcAvatar) this.npcAvatar = new GluttonyAvatar(scene, this.ncol);
    if (!this.isWood('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  /** The ent walks in with 150 Sap HP — once per body per match. */
  private grantStartSap(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f || !this.isWood(owner) || this.startSapGiven[owner] === f || f.netGhost) continue;
      if (!f.active || f.hp <= 0) continue;
      this.startSapGiven[owner] = f;
      const sap = this.startSap(owner);
      f.sapHp += sap;
      this.bucketsOf(f).set('innate', (this.bucketsOf(f).get('innate') ?? 0) + sap);
    }
  }

  private loadCarriedRoots(): void {
    if (this.circlesLoaded) return;
    this.circlesLoaded = true;
    for (const r of this.api.carriedRoots()) this.circles.push({ x: r.x, y: r.y, owner: 'player', seed: Math.random() * 99, acc: 0, until: Infinity });
  }

  private idle(): boolean {
    if (this.isWood('player') || this.isWood('npc')) return false;
    return !this.circles.length && !this.buffs.size && !this.regens.size && !this.written.size && !this.wings.size
      && !this.thorns.length && !this.roots.length && !this.dusts.length && !this.playerAvatar && !this.npcAvatar
      && !this.trayIds.size && this.circlesLoaded;
  }

  update(_time: number, delta: number): void {
    if (!this.api.player) return;
    this.loadCarriedRoots();
    if (this.idle()) return;
    const dt = delta / 1000;
    this.vizT += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.grantStartSap();
    // Squaring the buckets also forgets bodies that have gone.
    for (const f of this.buckets.keys()) if (!f.active) this.buckets.delete(f);

    this.updateDeaths();
    this.updateCooking();
    this.updateThorns(dt);
    this.updateRoots(dt);
    this.updateDusts();
    this.updateCircles(delta);
    this.npcStayHome();
    this.updateSprites();
    this.updateRegens(dt);
    this.writeFields(dt);
    for (const [f, until] of this.wings) if (!f.active || this.now >= until) this.wings.delete(f);

    this.paint();
    this.updateAvatars(delta);
    this.relabelBars();
    this.updateTray();
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  private paint(): void {
    const gg = this.groundGfx!;
    const mg = this.midGfx!;
    const ag = this.airGfx!;
    gg.clear(); mg.clear(); ag.clear();
    const t = this.vizT;

    for (const c of this.circles) rootCircle(gg, this.col(c.owner), c.x, c.y, ROOTS_R, t, 0.95 * Phaser.Math.Clamp((c.until - this.now) / 700, 0, 1), c.seed);

    for (const r of this.roots) {
      const life = r.diedAt ? Math.max(0, 1 - (this.now - r.diedAt) / 450) : 1;
      escapeRoot(gg, this.col(r.owner), r.pts, t, 1, life, r.seed, r.ride && !!r.grownAt);
    }

    // Cooking pots.
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.cook) continue;
      const f = this.fighter(owner);
      const cook = Phaser.Math.Clamp((this.now - s.cook.start) / this.cookMs(owner), 0, 1);
      brewCauldron(mg, this.brewCol(owner), s.cook.kind, f.x + 22, f.y + 14, cook, t, 1, !!s.sprite);
      mg.lineStyle(1.5, this.brewCol(owner)(BREW_LOOK[s.cook.kind].glow), 0.25 + 0.2 * cook);
      mg.strokeEllipse(f.x, f.y + 10, BREW_R * 2, BREW_R * 1.5);
    }

    // The sprite: the tree where the ent stood, the fairy on its ally, the wings it lends.
    for (const owner of BOTH) {
      const s = this.side(owner);
      const tree = s.sprite ? { x: s.sprite.treeX, y: s.sprite.treeY } : s.netTree;
      if (!tree) continue;
      birchTree(mg, this.col(owner), tree.x, tree.y + 18, 120, 7, t, 1, {});
      hollowGlow(mg, this.col(owner), tree.x, tree.y - 30, t, 1);
      const f = this.fighter(owner);
      const ang = owner === 'player' ? Math.atan2(s.aimY - f.y, s.aimX - f.x) : f.facingAngle;
      woodFairy(ag, this.col(owner), f.x, f.y, ang, t, 1);
      if (s.sprite) sprigAura(mg, this.col(owner), s.sprite.ally.f.x, s.sprite.ally.f.y, t, 1);
    }
    for (const [f, until] of this.wings) {
      if (!f.active || this.now >= until) continue;
      if (this.sides.player.sprite?.ally.f === f) continue;
      sprigAura(mg, this.pcol, f.x, f.y, t, 1);
    }

    for (const th of this.thorns) mendThorn(ag, this.col(th.owner), th.x, th.y, Math.atan2(th.vy, th.vx), 1, th.harmful || this.focus(th.owner, 'briar'), t);

    for (const d of this.dusts) {
      const u = Phaser.Math.Clamp((this.now - d.start) / DUST_MS, 0, 1);
      const x = d.sx + (d.tx - d.sx) * u;
      const y = d.sy + (d.ty - d.sy) * u - Math.sin(u * Math.PI) * 70;
      ambrosiaCloud(ag, this.col(d.owner), x, y, t, 1, d.seed);
      gg.lineStyle(1.5, this.col(d.owner)(WOOD.autumnLit), 0.35);
      gg.strokeEllipse(d.tx, d.ty, DUST_R * 2, DUST_R * 1.5);
    }

    // The fallen, as only the ent sees them.
    if (this.isWood('player')) {
      for (const c of this.corpsesOf('player')) if (c.f.visible || c.slot !== null) corpseWisp(ag, this.pcol, c.f.x, c.f.y, t, 0.9);
    }

    this.paintMenu();
  }

  private paintMenu(): void {
    const on = this.isWood('player') && (this.alive(this.api.player) || this.spriteOn('player'));
    this.ensureMenu(on);
    if (!on || !this.menuGfx) return;
    const g = this.menuGfx;
    g.clear();
    const s = this.sides.player;
    const cx = this.api.width / 2;
    const y = this.api.stripTop() + 24;
    const cook = s.cook ? Phaser.Math.Clamp((this.now - s.cook.start) / this.cookMs('player'), 0, 1) : null;
    const ready = this.api.player.getCooldownRatio(WOOD_ID.brew) >= 1;
    this.menuSlots = brewMenu(g, this.brewCol('player'), cx, y, s.brewKind, cook, ready, this.vizT, this.menuHover);
    const look = BREW_LOOK[s.brewKind];
    this.menuLabel?.setPosition(cx, y + 26).setText(`${look.name}${cook !== null ? `  ${Math.round(cook * 100)}%` : ''}`)
      .setColor(`#${look.glow.toString(16).padStart(6, '0')}`);
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      const hidden = !!s.sprite || !!s.netTree;
      if (!this.alive(f) || hidden) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const ang = owner === 'player' ? Math.atan2(s.aimY - f.y, s.aimX - f.x) : f.facingAngle;
      av.setFacing(ang);
      av.setSap(f.sapHp / Math.max(1, f.maxHp));
      av.update(delta, f.x, f.y, f.alpha);
    }
  }

  /** The local player's tray: whatever Wood has given them, whatever they are playing. */
  private updateTray(): void {
    const p = this.api.player;
    const live = new Set<string>();
    const set = (id: string, st: Parameters<KitArenaApi['setStatusIndicator']>[1]): void => {
      if (!st) return;
      live.add(id);
      this.api.setStatusIndicator(id, st);
    };
    if (p && p.active) {
      const pct = (v: number): string => `${Math.round(v * 100)}%`;
      for (const b of this.buffs.get(p) ?? []) {
        if (this.now >= b.until) continue;
        const k = b.kind;
        const until = b.until;
        if (k === 'roots') {
          set('wood-roots', { name: 'Cycle of Life', emoji: '🌱', color: WOOD.leafLit, priority: 150,
            description: 'In the roots: healing, 20% less damage taken, 20% faster moves and attacks.' });
        } else if (k === 'escape') {
          set('wood-escape', { name: 'Escape Root', emoji: '🌿', color: WOOD.leafLit, priority: 151,
            description: `${pct(ESCAPE_HASTE * b.pot)} faster.`, until });
        } else {
          const look = BREW_LOOK[k];
          const desc = k === 'bark' ? `You take ${pct(BARK_ARMOR * b.pot)} less damage.`
            : k === 'swift' ? `${pct(SWIFT_HASTE * b.pot)} faster, cooldowns ${pct(SWIFT_CDR * b.pot)} shorter.`
              : k === 'fury' ? `${pct(FURY_DAMAGE * b.pot)} more damage, attacks ${pct(FURY_ATTACK * b.pot)} faster.`
                : `Your ultimate charges ${Math.round(CHARGE_PPS * b.pot)} a second.`;
          set(`wood-${k}`, { name: look.name, emoji: '🍵', color: look.glow, priority: 152, description: desc, until });
        }
      }
      const rg = this.regens.get(p);
      if (rg && this.now < rg.until) {
        set('wood-regen', { name: 'Mending', emoji: '🌿', color: WOOD.leaf, priority: 153,
          description: `Regenerating ${rg.perSec} a second.`, until: rg.until });
      }
      if (this.wings.has(p)) {
        set('wood-wings', { name: 'Woodland Sprite', emoji: '🧚', color: WOOD.autumnLit, priority: 149,
          description: 'A Wood\'s fairy is riding with you. If you fall, you come back with 100 Sap HP.', until: this.wings.get(p) });
      }
      const s = this.sides.player;
      if (this.isWood('player') && s.sprite) {
        set('wood-sprite', { name: 'Woodland Sprite', emoji: '🧚', color: WOOD.autumnLit, priority: 148,
          description: 'You are a tree; your fairy rides your ally. Q to come home.', until: s.sprite.until });
      }
    }
    for (const id of this.trayIds) if (!live.has(id)) this.api.setStatusIndicator(id, null);
    this.trayIds = live;
  }
}
