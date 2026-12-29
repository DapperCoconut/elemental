import type { AbilityCharges } from '../../data/AbilityTags';
import Phaser from 'phaser';
import { splashOf, type Fighter } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { cloneProjectile } from '../../combat/CloneProjectile';
import { Sfx } from '../../audio';
import type { Ability, CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { mirrorElement } from '../mirror';
import { ELEMENT_MAP } from '../ElementRegistry';
import { RENDER_SCALE, sceneView } from '../../render/SuperSample';
import { abilityTags } from '../../data/AbilityTags';
import { getElementCodex } from '../../data/AbilityCodex';
import {
  MR, MirrorAvatar, drawCardRail, drawFunhouseFrame, drawGlassShard, drawHousePane, drawOrnateCard, drawPaneSheen,
  drawShatter, drawSightFog, drawStandingMirror, rnd,
} from './MirrorVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const MIRROR_ELEMENT_ID = 'mirror';
export const MIRROR_ID = {
  click: 'mir-flare',
  e: 'mir-slam',
  r: 'mir-leech',
  f: 'mir-swap',
  q: 'mir-fortunes',
};

/**
 * What the Mirror needs beyond the shared adapter: the player side borrows a kit through
 * `ArenaScene.borrowElement` (Quantum's re-keying) and rides a borrowed R/F on E with
 * `setBorrowKeySwap`; the npc side simply changes element.
 */
export interface MirrorExtras {
  borrowElement(id: string, carry: string[], upgrades: Record<string, string[]>): void;
  setBorrowKeySwap(slot: 'r' | 'f' | null): void;
  applyNpcElement(id: string): void;
  /** What the player picked at the menu (the borrowing element stays 'mirror' whatever is live). */
  playerSelected(): string;
  /** The element the player's input really goes to right now (`api.elementId` reports a carried kit as itself). */
  playerLive(): string;
  npcSelected(): string;
  npcUpgrades(): string[];
  stripTop(): number;
}

// ── Distorted Fractal (click) ────────────────────────────────────────────────
/** The fractal's cooldown is the copied click's, stretched, inside these bounds. */
const FRACTAL_CD_MULT = 1.8;
const FRACTAL_MIN_CD = 900;
const FRACTAL_MAX_CD = 2600;
/** No click to copy (a Mirror, a husk with no kit): the glass fractal alone, at this pace. */
const FRACTAL_BARE_CD = 1000;
/**
 * The fractal tree. A branch at level L flies on, shedding two side branches (±`fan`) at each of
 * `sheds` (px along it), and ends at `end`. Level 0 is the copied cast itself. 1 → 4 → 16 → 32.
 * `dmg` scales a split-off projectile against the trunk's own damage; `glass` is a glass shard's.
 */
const BRANCH: Array<{ sheds: number[]; end: number; fan: number; dmg: number; glass: number; speed: number }> = [
  { sheds: [90, 180], end: 240, fan: 0.5, dmg: 0.15, glass: 4, speed: 640 },
  { sheds: [70, 140], end: 175, fan: 0.45, dmg: 0.05, glass: 3, speed: 610 },
  { sheds: [60], end: 120, fan: 0.4, dmg: 0.03, glass: 2, speed: 580 },
  { sheds: [], end: 95, fan: 0, dmg: 0.015, glass: 1, speed: 560 },
];
/** A share that rounds below 1 lands as 1 that often (0.3 → 1 dmg 30% of the time), so tiny stays tiny. */
function chanceRound(x: number): number {
  const n = Math.floor(x);
  return n + (Math.random() < x - n ? 1 : 0);
}
/** Live split-offs per side, at most. */
const MAX_SPLITS = 120;
/** Delayed projectiles (a wind-up before the shot) are still adopted as trunks for this long. */
const ADOPT_MS = 120;
/** Re-casts of a melee / area click happen at the trunk's sheds and each first-level branch's first shed. */
const RECAST_LEVELS = 2;
/** A re-cast deals this share of its damage, for this long after the last one. */
const RECAST_DMG = 0.12;
const RECAST_WINDOW_MS = 450;

// ── Copycat (E) ──────────────────────────────────────────────────────────────
const HOLD_PICK_MS = 450;
/** Copy mode comes home on its own once the stolen ability has been quiet this long with E up. */
const COPY_IDLE_MS = 2500;
/** A borrowed kit stays carried (its forms and summons keep running) this long after a stolen cast. */
const CARRY_MS = 5000;
const PICKER_MS = 9000;
/** Bot: after a stolen cast its body stays the enemy's element this long (with everything else locked). */
const NPC_BORROW_MS = 2500;

// ── Positional Reflect (R) ───────────────────────────────────────────────────
const REFLECT_CD = 7000;
const REFLECT_R = 70;
const REFLECT_DMG = 8;
/** Too close to the vertical centre line: reflect across the horizontal one instead. */
const REFLECT_MIN_MOVE = 90;

// ── Mirror Alterations (F) ───────────────────────────────────────────────────
const ALTER_CD = 15000;
const MAX_ALTS = 3;
const ECHO_DELAY = 450;
const KALEIDO_SPREAD = 0.5;
const KALEIDO_CD = 1.35;
const REFLECTION_DELAY = 160;
const SILVER_MULT = 1.35;
const SILVER_MS = 3000;
/** A held or recast ability cannot be repeated: each repeating alteration cuts its cooldown instead. */
const NONPLAIN_CUT = 0.8;

export type AltId = 'quick' | 'echo' | 'kaleido' | 'reflect' | 'twin' | 'silver';
export const ALTERATIONS: Array<{ id: AltId; name: string; desc: string; accent: number }> = [
  { id: 'quick', name: 'Quicksilver', desc: 'Half the cooldown', accent: 0x9ad8ff },
  { id: 'echo', name: 'Echo', desc: 'Casts again 0.45s later', accent: 0xc6a8ff },
  { id: 'kaleido', name: 'Kaleidoscope', desc: '+2 refracted copies\n35% longer cooldown', accent: 0xff9ad0 },
  { id: 'reflect', name: 'Reflection', desc: 'Your mirror image\ncasts it too', accent: 0xa8ffd8 },
  { id: 'twin', name: 'Twin Pane', desc: 'Holds a second charge', accent: 0xffe08a },
  { id: 'silver', name: 'Silvered', desc: '+35% damage for 3s\nafter each cast', accent: 0xe8eef4 },
];

// ── House of Mirrors (Q) ─────────────────────────────────────────────────────
const HOUSE_MS = 10000;
const SIGHT_R = 150;
const PANES = 11;

// Focuses
/** Fractal: every branch splits three ways. */
const FRACTAL_WAYS = [-1.3, 0.45, 1.3];
/** Fractal: what it copies takes this much longer to come back. */
const FRACTAL_COPY_CD = 1.3;
const FRACTAL_REFLECT_CD = 11000;
/** Looking Glass: Positional Reflect as the weapon; both ends throw glass out in a ring. */
const GLASS_REFLECT_CD = 3500;
const GLASS_REFLECT_R = 95;
const GLASS_REFLECT_DMG = 18;
const GLASS_RING = 6;
const GLASS_HOUSE_MS = 7000;
/** Gilded: a fourth alteration, and Quicksilver from the first second. */
const GILDED_ALTS = 4;
const GILDED_ALTER_CD = 9000;
/** Looking Glass and Gilded both let the click go. */
const SLOW_CLICK = 1.4;

// ── HUD cards ────────────────────────────────────────────────────────────────
const CARD_GAP = 8;
const CARD_H = 74;

type Pt = { x: number; y: number };
type Slot = 'e' | 'r' | 'f';

interface Steal { el: string; id: string; slot: Slot }

interface Split {
  owner: Owner;
  p: Projectile;
  lvl: number;
  ox: number;
  oy: number;
  ang: number;
  speed: number;
  shed: number;
  base: number;
  lx: number;
  ly: number;
  /** The copied cast itself (never destroyed by the kit) or a split-off (the kit's). */
  trunk: boolean;
}

interface Shard {
  owner: Owner;
  lvl: number;
  x: number;
  y: number;
  ox: number;
  oy: number;
  ang: number;
  shed: number;
  dead: boolean;
  tint: number;
  /** The copied click to re-cast at this branch's sheds (null: glass only). */
  recast: Ability | null;
  reach: number;
}

interface Extra { at: number; owner: Owner; ability: Ability; fx: number | null; fy: number | null; tx: number; ty: number; mirrorFx: boolean }

interface Fx { kind: 'shatter' | 'reform' | 'mirror' | 'glint' | 'ring'; x: number; y: number; r: number; born: number; ms: number; seed: number; owner: Owner }

interface House { born: number; until: number; el: string | null; panes: Array<{ x: number; y: number; ang: number; len: number; seed: number }> }

interface Picker {
  kind: 'copy' | 'alter';
  openAt: number;
  options: Array<{ key: string; title: string; sub: string; accent?: number; dim?: boolean }>;
  hover: number;
}

interface Side {
  readyAt: Record<string, number>;
  steal: Steal | null;
  alts: AltId[];
  twin: Map<string, { bank: number; refillAt: number }>;
  silverUntil: number;
  weakUntil: number;
  /** Scene time of the last stolen cast — keeps the borrowed kit carried. */
  lastStolenAt: number;
  house: House | null;
  /** Bot: the body is the enemy's element until then (a stolen cast's tail). */
  npcBorrowUntil: number;
  /** Bot: how often it has seen each of the target's abilities cast (Copycat picks the favourite). */
  seen: Map<string, number>;
  /** Cooldown-mult ids this side has written onto its fighter, to take back off. */
  cdTouched: Set<string>;
  adoptUntil: number;
  /** Gilded: the alteration it starts with has been laid on. */
  gilded: boolean;
}

function makeSide(): Side {
  return {
    readyAt: {}, steal: null, alts: [], twin: new Map(), silverUntil: 0, weakUntil: 0, lastStolenAt: -1e9,
    house: null, npcBorrowUntil: 0, seen: new Map(), cdTouched: new Set(), adoptUntil: 0, gilded: false,
  };
}

/** Every ability in the game by id (extras replay online by id alone). Built on first use. */
let ABILITY_INDEX: Map<string, { ability: Ability; el: string }> | null = null;
function abilityById(id: string): { ability: Ability; el: string } | null {
  if (!ABILITY_INDEX) {
    ABILITY_INDEX = new Map();
    for (const [el, def] of Object.entries(ELEMENT_MAP)) {
      for (const a of def.abilities) if (!ABILITY_INDEX.has(a.id)) ABILITY_INDEX.set(a.id, { ability: a, el });
    }
  }
  return ABILITY_INDEX.get(id) ?? null;
}

/** Abilities whose codex says they move the caster — never cast from somewhere else, never fanned. */
const MOVE_CACHE = new Map<string, boolean>();
function movesCaster(el: string, id: string): boolean {
  const key = `${el}:${id}`;
  let v = MOVE_CACHE.get(key);
  if (v === undefined) {
    const entry = getElementCodex(el)?.abilities?.[id];
    v = !!entry && [...entry.effects, ...(entry.upgrade?.effects ?? [])].some((e) => e.tag === 'movement');
    MOVE_CACHE.set(key, v);
  }
  return v;
}

/**
 * MirrorKit — the Mirror fights with the enemy's kit.
 *
 * - **Distorted Fractal** (click): the enemy's click is cast for real (`ability.cast` through the
 *   Mirror's own context). Every shared-group projectile it makes is adopted as a *trunk*: it sheds
 *   split-offs — clones of it, same texture, flags, hit override and primitive/callback extras, so
 *   every on-hit effect keyed off them still runs — and each split-off sheds its own (1 → 4 → 16 →
 *   32). A click that makes no projectile (melee, an area, a kit-local shot) gets a glass fractal
 *   instead: kit-drawn shards that cut, and at the first two levels' branch points the click is
 *   re-cast *from there* (the body is moved for the synchronous call and put back before physics
 *   runs), at 35% damage (`Fighter.mirrorOutgoingMult`).
 * - **Copycat** (E): the gilded picker offers the enemy's E/R/F. The pick rides on E: a press
 *   re-keys the player onto the enemy's element (`borrowElement`) with that slot's key swapped onto
 *   E, so the stolen ability runs through its own kit's input — holds, recasts and right-clicks
 *   included. Any other key or click comes home first. The borrowed element stays carried
 *   (`playerIs`) a few seconds after each stolen cast, so forms and summons keep running.
 * - **Positional Reflect** (R): to the mirror image of where you stand, across the centre line.
 * - **Mirror Alterations** (F): six twists on what is stolen (Quicksilver, Echo, Kaleidoscope,
 *   Reflection, Twin Pane, Silvered); three at most, the oldest replaced. Fighter's `'cast'` event
 *   is the hook — every ability passes through it.
 * - **House of Mirrors** (Q): the Mirror *is* the enemy's element for 10s (its Q locked); the
 *   alterations apply to every ability. Standing panes, two funhouse mirrors (cameras, as the old
 *   great mirror was), glass reflections of the Mirror at its mirror points, and the enemy sees
 *   only 150px round themselves.
 *
 * The npc side: a bot changes element outright (`applyNpcElement`) for a stolen cast's tail or the
 * House. Online, the Mirror's sim decides everything; the borrow travels as a Quantum swap, casts
 * as ordinary casts, alteration re-casts as `mrx-x`, the House as `mrx-q`.
 */
export class MirrorKit implements KitModule {
  readonly id = MIRROR_ELEMENT_ID;
  private api: KitArenaApi & MirrorExtras;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  private decoys: BaseAvatar[] = [];
  private decoyOwner: Owner | null = null;

  private floorGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private darkGfx: Phaser.GameObjects.Graphics | null = null;
  private frameGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private sheenGfx: Phaser.GameObjects.Graphics | null = null;
  private paneCams: Phaser.Cameras.Scene2D.Camera[] = [];
  private filterTick = 0;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private splits: Split[] = [];
  private shards: Shard[] = [];
  private extras: Extra[] = [];
  private fx: Fx[] = [];
  /** Projectiles already on the field when a fractal was cast, so only new ones are adopted. */
  private known = new WeakSet<Projectile>();
  /** Fighters wired to `'cast'`, so a restart never double-subscribes. */
  private wired = new WeakSet<Fighter>();
  /** Keys a plain Projectile is born with — anything else on a trunk is a kit's extra, and copied. */
  /** >0 while the kit itself is casting (a re-cast or an alteration's extra) — those are not stolen casts. */
  private selfCasting = 0;

  // Player-side input state.
  private copyLive = false;
  private carrying: string | null = null;
  private eDownAt = -1;
  private picker: Picker | null = null;
  private pickerTexts: Phaser.GameObjects.Text[] = [];
  private headerText: Phaser.GameObjects.Text | null = null;
  private clickLatch = false;
  private prevLeft = false;
  private numKeys: Phaser.Input.Keyboard.Key[] = [];
  private barsMode = '';
  private t = 0;

  constructor(api: KitArenaApi & MirrorExtras) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private focus(owner: Owner, name: 'fractal' | 'looking-glass' | 'gilded'): boolean {
    return this.api.hasFocus(owner, `mirror-${name}`);
  }
  private reflectCd(owner: Owner): number {
    return this.focus(owner, 'looking-glass') ? GLASS_REFLECT_CD : this.focus(owner, 'fractal') ? FRACTAL_REFLECT_CD : REFLECT_CD;
  }
  private houseMs(owner: Owner): number { return this.focus(owner, 'looking-glass') ? GLASS_HOUSE_MS : HOUSE_MS; }
  private alterCd(owner: Owner): number { return this.focus(owner, 'gilded') ? GILDED_ALTER_CD : ALTER_CD; }
  private maxAlts(owner: Owner): number { return this.focus(owner, 'gilded') ? GILDED_ALTS : MAX_ALTS; }
  /** Which ways a branch splits, as shares of its fan. The near one swaps sides at each shed. */
  private ways(owner: Owner, shed: number): number[] {
    if (!this.focus(owner, 'fractal')) return [-1, 1];
    return shed % 2 ? FRACTAL_WAYS : FRACTAL_WAYS.map((w) => -w);
  }

  /** A Mirror at heart, whatever kit it has borrowed. */
  private isHost(owner: Owner): boolean {
    if (owner === 'npc') return !this.api.isInvasion && this.api.npcSelected() === MIRROR_ELEMENT_ID;
    return this.api.playerSelected() === MIRROR_ELEMENT_ID;
  }

  /** The element whose input is live: the Mirror's own, or a borrowed one. */
  private liveOf(owner: Owner): string { return owner === 'player' ? this.api.playerLive() : this.api.npcElementId; }

  /** True while this side's body is wearing (or carrying) another element's kit. */
  private borrowing(owner: Owner): boolean {
    if (!this.isHost(owner)) return false;
    if (owner === 'player') return this.liveOf('player') !== MIRROR_ELEMENT_ID || this.carrying !== null;
    return this.api.npcElementId !== MIRROR_ELEMENT_ID;
  }

  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearest(list: Fighter[], x: number, y: number): Fighter | null {
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private ready(owner: Owner, key: string): boolean { return this.now >= (this.side(owner).readyAt[key] ?? 0); }
  private spend(owner: Owner, key: string, ms: number): void { this.side(owner).readyAt[key] = this.now + ms; }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    if (av instanceof MirrorAvatar) av.flare = 1;
  }

  private addFx(kind: Fx['kind'], owner: Owner, x: number, y: number, r = 40, ms = 360): void {
    this.fx.push({ kind, owner, x, y, r, ms, born: this.now, seed: Math.random() * 100 });
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private clampIn(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  /** The point the arena's mirror puts you: across the vertical centre line (the horizontal one when you stand on it). */
  mirrorPoint(owner: Owner, at?: Pt): Pt {
    const f = this.fighter(owner);
    const p = at ?? { x: f.x, y: f.y };
    let cx = this.api.bounds.centerX, cy = this.api.bounds.centerY;
    if (this.api.isInvasion) {
      // A room or a city street is no arena: the mirror is the screen's middle.
      const view = this.api.scene.cameras.main.worldView;
      cx = view.centerX; cy = view.centerY;
    }
    const x = 2 * cx - p.x;
    if (Math.abs(x - p.x) >= REFLECT_MIN_MOVE) return this.clampIn(x, p.y);
    return this.clampIn(p.x, 2 * cy - p.y);
  }

  // ── Who is being reflected ─────────────────────────────────────────────────

  /** The element a side copies: the duel's other fighter, or in Invasion the nearest husk's. */
  foeElement(owner: Owner): string | null {
    let el: string | null = null;
    if (owner === 'npc') el = this.api.playerLive();
    else if (this.api.isInvasion) {
      const p = this.api.player;
      const h = this.nearest(this.targetsOf('player'), p.x, p.y) as (Fighter & { variant?: { elementId?: string } }) | null;
      el = h?.variant?.elementId ?? null;
    } else el = this.api.npcElementId;
    if (!el || el === MIRROR_ELEMENT_ID || el === 'quantum' || !ELEMENT_MAP[el]) return null;
    return el;
  }

  private abilityOn(el: string, key: string): Ability | null {
    return ELEMENT_MAP[el]?.abilities.find((a) => a.displayKey === key) ?? null;
  }

  private upgradesFor(el: string): Record<string, string[]> {
    return { [el]: this.api.npcSelected() === el ? [...this.api.npcUpgrades()] : [] };
  }

  /** A held or recast ability: the repeating alterations cannot repeat it. */
  private plain(id: string): boolean {
    const tags = abilityTags(id);
    return !tags.includes('hold') && !tags.includes('recast');
  }

  // ── Damage ─────────────────────────────────────────────────────────────────

  private silverMult(owner: Owner): number { return this.now < this.side(owner).silverUntil ? SILVER_MULT : 1; }

  /** A glass shard / reflect cut, decided on the Mirror's own sim. Re-cast weakening does not apply to it. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number): void {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return;
    const f = this.fighter(owner);
    const keep = f.mirrorOutgoingMult;
    f.mirrorOutgoingMult = this.silverMult(owner);
    t.lastDamageOwner = owner;
    try {
      t.takeDamage(Math.max(1, Math.round(base)), { source: f, sourceX: x, sourceY: y });
    } finally {
      f.mirrorOutgoingMult = keep;
    }
  }

  // ── Casting someone else's ability ─────────────────────────────────────────

  /**
   * Run `ability.cast` for `owner` aimed at (tx, ty), optionally *from* (fx, fy): the body is
   * moved there for the synchronous call and put straight back, so the physics body never sees it
   * and every position the cast reads (`casterX`, the fighter's x/y) is the branch point.
   */
  private castAs(owner: Owner, ability: Ability, tx: number, ty: number, fx: number | null = null, fy: number | null = null): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const ox = f.x, oy = f.y;
    const moved = fx !== null && fy !== null && Math.hypot(fx - ox, fy - oy) > 1;
    if (moved) f.setPosition(fx, fy);
    this.selfCasting++;
    try {
      const ctx: CastContext = owner === 'player' ? this.api.buildPlayerContext(tx, ty) : this.api.buildNpcContext(tx, ty);
      ability.cast(ctx);
    } catch (err) {
      console.warn('[Mirror] borrowed cast failed', ability.id, err);
    } finally {
      this.selfCasting--;
      if (moved && f.active) f.setPosition(ox, oy);
    }
  }

  // ── Distorted Fractal (click) ──────────────────────────────────────────────

  private clickAbility(owner: Owner): Ability | null {
    const el = this.foeElement(owner);
    return el ? this.abilityOn(el, 'Click') : null;
  }

  private fractalCd(owner: Owner): number {
    const ab = this.clickAbility(owner);
    const slow = this.focus(owner, 'looking-glass') || this.focus(owner, 'gilded') ? SLOW_CLICK : 1;
    if (!ab) return FRACTAL_BARE_CD * slow;
    return Phaser.Math.Clamp(ab.cooldown * FRACTAL_CD_MULT, FRACTAL_MIN_CD, FRACTAL_MAX_CD) * slow;
  }

  clickReady(owner: Owner): boolean { return this.ready(owner, 'click'); }

  doClick(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.simulates(owner)) {
      if (!this.clickReady(owner)) return;
      this.spend(owner, 'click', this.fractalCd(owner));
    }
    const s = this.side(owner);
    const el = this.foeElement(owner);
    const ab = this.clickAbility(owner);
    const tint = el ? ELEMENT_MAP[el].color : MR.glassLit;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.flare(owner);
    this.avatar(owner)?.play('punch', ang, 220);
    this.sfx(owner, 'crystal-shatter', f.x, 1.5, 0.3);

    // Everything already flying is not ours to split.
    const group = this.api.projectiles;
    for (const go of group.getChildren() as Projectile[]) this.known.add(go);

    let adopted = 0;
    if (ab) {
      // A melee or area click lands right now: at the re-cast's sliver, like the rest of the fractal.
      s.weakUntil = this.now + RECAST_WINDOW_MS;
      this.applyOutgoing(owner);
      this.castAs(owner, ab, tx, ty);
      adopted = this.adoptNew(owner);
      if (adopted > 0) {
        // A shot carries its own (already cut) damage; don't cut it twice if it lands quickly.
        s.weakUntil = 0;
        this.applyOutgoing(owner);
      }
    }
    if (adopted === 0) {
      // A melee, area or kit-drawn click: a glass fractal carries it, re-casting it at the branches.
      const reach = Phaser.Math.Clamp(Math.hypot(tx - f.x, ty - f.y), 70, 220);
      const recast = ab && el && !movesCaster(el, ab.id) ? ab : null;
      this.spawnShard(owner, 0, f.x + Math.cos(ang) * 16, f.y + Math.sin(ang) * 16, ang, tint, recast, reach);
    }
    // A shot that comes out after a wind-up is still the trunk.
    s.adoptUntil = this.now + ADOPT_MS;
  }

  /** Adopt every projectile of `owner`'s side that appeared since the snapshot. Returns how many. */
  private adoptNew(owner: Owner): number {
    let n = 0;
    const mine = owner === 'player';
    for (const go of this.api.projectiles.getChildren() as Projectile[]) {
      if (this.known.has(go)) continue;
      this.known.add(go);
      if (!go.active || go.isFromPlayer !== mine) continue;
      const body = go.body as Phaser.Physics.Arcade.Body | null;
      const vx = body?.velocity.x ?? 0, vy = body?.velocity.y ?? 0;
      const speed = Math.hypot(vx, vy);
      if (speed < 30) continue;
      const base = go.damage;
      // The copied shot itself hits for only a sliver of the enemy's damage too.
      go.damage = chanceRound(base * BRANCH[0].dmg);
      this.splits.push({
        owner, p: go, lvl: 0, ox: go.x, oy: go.y, ang: Math.atan2(vy, vx), speed, shed: 0,
        base, lx: go.x, ly: go.y, trunk: true,
      });
      n++;
    }
    return n;
  }

  private liveSplits(owner: Owner): number {
    let n = 0;
    for (const sp of this.splits) if (sp.owner === owner && !sp.trunk) n++;
    return n + this.shards.filter((s) => s.owner === owner && !s.dead).length;
  }

  /** A split-off: the trunk's look, flags, hit override and extras, flying along `ang`. */
  private cloneProjectile(src: Projectile, x: number, y: number, ang: number, speed: number, damage: number): Projectile | null {
    const c = cloneProjectile(this.api.scene, this.api.projectiles, src, x, y, ang, speed, chanceRound(damage), 0.85);
    if (c) this.known.add(c);
    return c;
  }

  /** A split's sheds: two side branches at its position. */
  private shedSplit(sp: Split, x: number, y: number): void {
    const next = sp.lvl + 1;
    const spec = BRANCH[next];
    if (!spec) return;
    if (this.liveSplits(sp.owner) >= MAX_SPLITS) return;
    const fan = BRANCH[sp.lvl].fan;
    for (const way of this.ways(sp.owner, sp.shed)) {
      const a = sp.ang + way * fan;
      const cx = x + Math.cos(a) * 8, cy = y + Math.sin(a) * 8;
      const c = this.cloneProjectile(sp.p, cx, cy, a, Math.max(260, sp.speed), sp.base * spec.dmg);
      if (!c) continue;
      this.splits.push({ owner: sp.owner, p: c, lvl: next, ox: cx, oy: cy, ang: a, speed: Math.max(260, sp.speed), shed: 0, base: sp.base, lx: cx, ly: cy, trunk: false });
    }
    this.addFx('glint', sp.owner, x, y, 10, 220);
  }

  private tickSplits(): void {
    const b = this.api.bounds;
    for (const s of BOTH) {
      const side = this.side(s);
      if (this.now < side.adoptUntil) this.adoptNew(s);
    }
    const keep: Split[] = [];
    // Sheds push onto `this.splits` while it is walked: those are kept as they are, after the walk.
    const list = this.splits;
    const n0 = list.length;
    for (const sp of list.slice(0, n0)) {
      const p = sp.p;
      const gone = !p.scene || !p.active;
      const x = gone ? sp.lx : p.x, y = gone ? sp.ly : p.y;
      const spec = BRANCH[sp.lvl];
      const inside = x > b.left && x < b.right && y > b.top && y < b.bottom;
      if (gone) {
        // It hit something (or ran out): every shed still owed bursts right here.
        if (inside) while (sp.shed < spec.sheds.length) { sp.shed++; this.shedSplit(sp, x, y); }
        continue;
      }
      sp.lx = x; sp.ly = y;
      const d = Math.hypot(x - sp.ox, y - sp.oy);
      while (sp.shed < spec.sheds.length && d >= spec.sheds[sp.shed]) { sp.shed++; this.shedSplit(sp, x, y); }
      if (!sp.trunk && (d >= spec.end || !inside)) {
        p.setActive(false).setVisible(false);
        (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
        p.destroy();
        continue;
      }
      // A trunk past its last shed is no longer ours to watch.
      if (sp.trunk && sp.shed >= spec.sheds.length) continue;
      keep.push(sp);
    }
    this.splits = [...keep, ...list.slice(n0)];
  }

  private spawnShard(owner: Owner, lvl: number, x: number, y: number, ang: number, tint: number, recast: Ability | null, reach: number): void {
    if (lvl > 0 && this.liveSplits(owner) >= MAX_SPLITS) return;
    this.shards.push({ owner, lvl, x, y, ox: x, oy: y, ang, shed: 0, dead: false, tint, recast: lvl < RECAST_LEVELS ? recast : null, reach });
  }

  private shedShard(sh: Shard): void {
    const spec = BRANCH[sh.lvl];
    const next = sh.lvl + 1;
    // The copied click, cast again from this branch point along the branch (the first shed of a
    // first-level branch, and both of the trunk's).
    if (sh.recast && (sh.lvl === 0 || sh.shed === 1)) {
      const s = this.side(sh.owner);
      s.weakUntil = this.now + RECAST_WINDOW_MS;
      s.adoptUntil = 0;
      this.applyOutgoing(sh.owner);
      this.castAs(sh.owner, sh.recast, sh.x + Math.cos(sh.ang) * sh.reach, sh.y + Math.sin(sh.ang) * sh.reach, sh.x, sh.y);
    }
    if (!BRANCH[next]) return;
    for (const way of this.ways(sh.owner, sh.shed)) this.spawnShard(sh.owner, next, sh.x, sh.y, sh.ang + way * spec.fan, sh.tint, sh.recast, sh.reach * 0.85);
    this.addFx('glint', sh.owner, sh.x, sh.y, 9, 200);
  }

  private tickShards(dt: number): void {
    const b = this.api.bounds;
    for (const sh of this.shards) {
      if (sh.dead) continue;
      const spec = BRANCH[sh.lvl];
      const step = spec.speed * dt;
      sh.x += Math.cos(sh.ang) * step;
      sh.y += Math.sin(sh.ang) * step;
      const d = Math.hypot(sh.x - sh.ox, sh.y - sh.oy);
      while (sh.shed < spec.sheds.length && d >= spec.sheds[sh.shed]) { sh.shed++; this.shedShard(sh); }
      if (d >= spec.end || sh.x < b.left || sh.x > b.right || sh.y < b.top || sh.y > b.bottom) { sh.dead = true; continue; }
      for (const t of this.targetsOf(sh.owner)) {
        if (Math.hypot(t.x - sh.x, t.y - sh.y) > this.bodyR(t) + 4) continue;
        this.hurt(sh.owner, t, spec.glass, sh.x, sh.y);
        // A shard that cuts bursts: whatever it still owed sheds here.
        while (sh.shed < spec.sheds.length) { sh.shed++; this.shedShard(sh); }
        sh.dead = true;
        this.addFx('glint', sh.owner, sh.x, sh.y, 14, 240);
        break;
      }
    }
    this.shards = this.shards.filter((s) => !s.dead);
  }

  /** The owner's outgoing multiplier: Silvered's boost, the re-cast cut. */
  private applyOutgoing(owner: Owner): void {
    const f = this.fighter(owner);
    if (!f) return;
    if (!this.isHost(owner)) { if (f.mirrorOutgoingMult !== 1) f.mirrorOutgoingMult = 1; return; }
    const s = this.side(owner);
    f.mirrorOutgoingMult = this.silverMult(owner) * (this.now < s.weakUntil ? RECAST_DMG : 1);
  }

  // ── Copycat (E) ────────────────────────────────────────────────────────────

  /** The enemy's E / R / F a side may copy. */
  copyOptions(owner: Owner): Steal[] {
    const el = this.foeElement(owner);
    if (!el) return [];
    const out: Steal[] = [];
    for (const [slot, key] of [['e', 'E'], ['r', 'R'], ['f', 'F']] as const) {
      const ab = this.abilityOn(el, key);
      if (ab) out.push({ el, id: ab.id, slot });
    }
    return out;
  }

  stolenAbility(owner: Owner): Ability | null {
    const st = this.side(owner).steal;
    return st ? abilityById(st.id)?.ability ?? null : null;
  }

  private choose(owner: Owner, st: Steal): void {
    const s = this.side(owner);
    if (owner === 'player' && this.copyLive) this.goHome();
    s.steal = st;
    this.flare(owner);
    const f = this.fighter(owner);
    if (f) {
      this.addFx('mirror', owner, f.x, f.y - 46, 26, 700);
      this.sfx(owner, 'crystal-chime', f.x, 1.1, 0.6);
    }
  }

  /** Bot (and the replay of a bot's E): copy or use the copy. */
  doE(owner: Owner, tx: number, ty: number): void {
    if (owner !== 'npc' || !this.simulates('npc')) return;
    const s = this.side('npc');
    if (!s.steal) {
      const opts = this.copyOptions('npc');
      if (!opts.length) return;
      opts.sort((a, b) => (s.seen.get(b.id) ?? 0) - (s.seen.get(a.id) ?? 0));
      this.choose('npc', opts[0]);
      return;
    }
    const st = s.steal;
    const ab = this.stolenAbility('npc');
    if (!ab || !ELEMENT_MAP[st.el]) return;
    const npc = this.api.npc;
    if (this.api.npcElementId !== st.el) this.api.applyNpcElement(st.el);
    // The tail: the body is theirs, but only the stolen ability may go off.
    for (const a of ELEMENT_MAP[st.el].abilities) if (a.id !== st.id) npc.lockAbility(a.id, NPC_BORROW_MS);
    s.npcBorrowUntil = this.now + NPC_BORROW_MS;
    npc.castAbility(st.id, this.api.buildNpcContext(tx, ty));
  }

  // ── Player routing ─────────────────────────────────────────────────────────

  private rawKey(code: number): Phaser.Input.Keyboard.Key | null {
    return this.api.scene.input.keyboard?.addKey(code, false) ?? null;
  }

  private peek(k: Phaser.Input.Keyboard.Key | null): boolean { return !!k && (k as unknown as { _justDown: boolean })._justDown; }

  /** Become the stolen element, with its key riding on E. */
  private goCopy(): void {
    const st = this.side('player').steal;
    if (!st) return;
    this.api.borrowElement(st.el, [MIRROR_ELEMENT_ID, st.el], this.upgradesFor(st.el));
    this.api.setBorrowKeySwap(st.slot === 'e' ? null : st.slot);
    this.copyLive = true;
    this.carrying = st.el;
    // Picking the copy up counts as using it: copy mode and the carry run from here.
    this.side('player').lastStolenAt = this.now;
  }

  /** Back to the Mirror's own input; the borrowed kit stays carried a while. */
  private goHome(): void {
    this.api.setBorrowKeySwap(null);
    this.copyLive = false;
    const carry = this.carrying;
    this.api.borrowElement(MIRROR_ELEMENT_ID, carry ? [MIRROR_ELEMENT_ID, carry] : [], carry ? this.upgradesFor(carry) : {});
  }

  /** Drop the carried kit (and the house's body) entirely. */
  private dropCarry(): void {
    this.api.setBorrowKeySwap(null);
    this.copyLive = false;
    this.carrying = null;
    this.api.borrowElement(MIRROR_ELEMENT_ID, [], {});
  }

  routeInput(pointer: Phaser.Input.Pointer): void {
    if (!this.isHost('player')) return;
    const s = this.side('player');
    const p = this.api.player;
    const KC = Phaser.Input.Keyboard.KeyCodes;
    const E = this.rawKey(KC.E), R = this.rawKey(KC.R), F = this.rawKey(KC.F), Q = this.rawKey(KC.Q);
    if (!this.alive(p)) {
      if (this.copyLive || this.carrying) this.dropCarry();
      this.closePicker();
      return;
    }
    // The House: the body is theirs for the whole of it.
    if (s.house) {
      const el = s.house.el;
      if (el && this.liveOf('player') !== el) this.api.borrowElement(el, [MIRROR_ELEMENT_ID, el], this.upgradesFor(el));
      return;
    }
    const left = pointer.leftButtonDown();
    const clicked = left && !this.prevLeft;
    this.prevLeft = left;

    if (this.picker) {
      // E (for Copycat) or F (for Alterations) again closes it; a number picks.
      const closer = this.picker.kind === 'copy' ? E : F;
      if (this.peek(closer)) { Phaser.Input.Keyboard.JustDown(closer!); this.closePicker(); return; }
      this.pickerKeys();
      return;
    }

    // Any other key or a click comes home first, so the Mirror's own kit sees it.
    if (this.copyLive && (clicked || this.peek(R) || this.peek(F) || this.peek(Q))) this.goHome();

    if (this.peek(E)) {
      if (!s.steal) {
        Phaser.Input.Keyboard.JustDown(E!);
        this.openPicker('copy');
        this.eDownAt = -1;
        return;
      }
      this.eDownAt = this.now;
      if (!this.copyLive || this.liveOf('player') !== s.steal.el) this.goCopy();
    }
    // Hold E: copy something else. A held stolen ability keeps E while it is ready, so the menu
    // only comes up from a hold when the copy has nothing to charge.
    if (E?.isDown && this.eDownAt >= 0 && this.now - this.eDownAt >= HOLD_PICK_MS) {
      const st = s.steal;
      const def = st ? abilityById(st.id)?.ability : null;
      const holdy = st ? abilityTags(st.id).includes('hold') : false;
      const onCd = !!def && p.getCooldownRatio(def.id, def) < 1;
      if (!holdy || onCd) {
        this.eDownAt = -1;
        if (this.copyLive) this.goHome();
        this.openPicker('copy');
        return;
      }
    }
    if (!E?.isDown) this.eDownAt = -1;

    // A quiet copy comes home; a long-quiet carried kit is dropped.
    if (this.copyLive && !E?.isDown && this.now - s.lastStolenAt > COPY_IDLE_MS) this.goHome();
    if (!this.copyLive && this.carrying && this.now - s.lastStolenAt > CARRY_MS) this.dropCarry();
  }

  // ── The gilded picker (Copycat / Alterations) ──────────────────────────────

  private openPicker(kind: Picker['kind']): void {
    this.closePicker();
    const owner: Owner = 'player';
    const s = this.side(owner);
    let options: Picker['options'];
    if (kind === 'copy') {
      const opts = this.copyOptions(owner);
      options = opts.map((o, i) => {
        const ab = abilityById(o.id)?.ability;
        const tags = abilityTags(o.id).map((t) => t.toUpperCase());
        return {
          key: `${i + 1}`,
          title: ab?.name ?? o.id,
          sub: `their ${o.slot.toUpperCase()}${tags.length ? ` · ${tags.join(' ')}` : ''}${ab && ab.cooldown >= 500 ? ` · ${(ab.cooldown / 1000).toFixed(ab.cooldown < 10000 ? 1 : 0)}s` : ''}`,
          accent: ELEMENT_MAP[o.el]?.color,
          dim: s.steal?.id === o.id,
        };
      });
      if (!options.length) options = [{ key: '-', title: 'Nothing to reflect', sub: 'no kit in the glass', dim: true }];
    } else {
      const st = s.steal;
      const plain = st ? this.plain(st.id) : true;
      options = ALTERATIONS.map((a, i) => {
        const owned = s.alts.includes(a.id);
        const repeats = a.id === 'echo' || a.id === 'kaleido' || a.id === 'reflect';
        const sub = owned ? 'ACTIVE' : !plain && repeats ? '−20% cooldown\n(held ability)' : a.desc;
        return { key: `${i + 1}`, title: a.name, sub, accent: a.accent, dim: owned };
      });
    }
    this.picker = { kind, openAt: this.now, options, hover: -1 };
    this.sfx(owner, 'crystal-chime', this.api.player.x, kind === 'copy' ? 0.9 : 1.2, 0.5);
  }

  private closePicker(): void {
    this.picker = null;
    for (const t of this.pickerTexts) t.destroy();
    this.pickerTexts = [];
    this.headerText?.destroy();
    this.headerText = null;
  }

  private cardRects(): Array<{ x: number; y: number; w: number; h: number }> {
    const pk = this.picker;
    if (!pk) return [];
    const n = pk.options.length;
    const w = n <= 3 ? 168 : 138;
    const cx = this.api.width / 2;
    const y = this.api.stripTop() + 40 + CARD_H / 2;
    const total = n * w + (n - 1) * CARD_GAP;
    return pk.options.map((_, i) => ({ x: cx - total / 2 + w / 2 + i * (w + CARD_GAP), y, w, h: CARD_H }));
  }

  private pickerKeys(): void {
    const pk = this.picker;
    if (!pk) return;
    if (this.now - pk.openAt > PICKER_MS) { this.closePicker(); return; }
    if (!this.numKeys.length) {
      const KC = Phaser.Input.Keyboard.KeyCodes;
      for (const c of [KC.ONE, KC.TWO, KC.THREE, KC.FOUR, KC.FIVE, KC.SIX]) {
        const k = this.rawKey(c);
        if (k) this.numKeys.push(k);
      }
    }
    this.numKeys.forEach((k, i) => {
      if (this.picker && i < this.picker.options.length && Phaser.Input.Keyboard.JustDown(k)) this.pick(i);
    });
  }

  private pick(i: number): void {
    const pk = this.picker;
    if (!pk) return;
    const opt = pk.options[i];
    if (!opt || opt.dim && pk.kind === 'alter') { Sfx.play('ui-denied', { volume: 0.3 }); return; }
    const owner: Owner = 'player';
    if (pk.kind === 'copy') {
      const st = this.copyOptions(owner)[i];
      if (!st) { this.closePicker(); return; }
      this.choose(owner, st);
    } else {
      this.addAlteration(owner, ALTERATIONS[i].id);
      const p = this.api.player;
      p.castAbility(MIRROR_ID.f, this.api.buildPlayerContext(p.x, p.y));
    }
    this.closePicker();
  }

  capturesPointer(pointer: Phaser.Input.Pointer): boolean {
    if (!this.isHost('player')) return false;
    const left = pointer.leftButtonDown();
    if (!this.picker) {
      if (this.clickLatch) { if (!left) this.clickLatch = false; return left; }
      return false;
    }
    const cam = this.api.scene.cameras.main;
    const sx = pointer.worldX - cam.scrollX, sy = pointer.worldY - cam.scrollY;
    const rects = this.cardRects();
    const hover = rects.findIndex((r) => Math.abs(sx - r.x) <= r.w / 2 && Math.abs(sy - r.y) <= r.h / 2);
    this.picker.hover = hover;
    if (pointer.rightButtonDown()) { this.closePicker(); this.clickLatch = true; return true; }
    if (left && !this.clickLatch) {
      this.clickLatch = true;
      if (hover >= 0) this.pick(hover);
      else this.closePicker();
    }
    if (!left) this.clickLatch = false;
    return true;
  }

  // ── Positional Reflect (R) ─────────────────────────────────────────────────

  reflectReady(owner: Owner): boolean { return this.ready(owner, 'reflect'); }

  doR(owner: Owner, _tx: number, _ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const from = { x: f.x, y: f.y };
    const to = this.mirrorPoint(owner);
    this.addFx('shatter', owner, from.x, from.y, splashOf(f, 46), 420);
    this.addFx('reform', owner, to.x, to.y, splashOf(f, 46), 420);
    this.sfx(owner, 'crystal-shatter', from.x, 1, 0.7);
    this.flare(owner);
    const glass = this.focus(owner, 'looking-glass');
    if (glass) {
      for (const end of [from, to]) {
        for (let i = 0; i < GLASS_RING; i++) {
          const a = (i / GLASS_RING) * TAU;
          this.spawnShard(owner, 1, end.x + Math.cos(a) * 14, end.y + Math.sin(a) * 14, a, this.api.color(owner, MR.glassDeep), null, 0);
        }
      }
    }
    if (!this.simulates(owner)) return;
    this.spend(owner, 'reflect', this.reflectCd(owner));
    const reflectR = splashOf(f, glass ? GLASS_REFLECT_R : REFLECT_R);
    // Gilded: the glass is for framing, not cutting.
    const cut = glass ? GLASS_REFLECT_DMG : this.focus(owner, 'gilded') ? 0 : REFLECT_DMG;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - from.x, t.y - from.y) <= reflectR + this.bodyR(t)) this.hurt(owner, t, cut, from.x, from.y);
      else if (Math.hypot(t.x - to.x, t.y - to.y) <= reflectR + this.bodyR(t)) this.hurt(owner, t, cut, to.x, to.y);
    }
    f.setPosition(to.x, to.y);
    (f.body as Phaser.Physics.Arcade.Body | null)?.reset(to.x, to.y);
  }

  // ── Mirror Alterations (F) ─────────────────────────────────────────────────

  alterReady(owner: Owner): boolean { return this.ready(owner, 'alter'); }

  private addAlteration(owner: Owner, id: AltId): void {
    const s = this.side(owner);
    if (s.alts.includes(id)) return;
    s.alts.push(id);
    while (s.alts.length > this.maxAlts(owner)) s.alts.shift();
    this.spend(owner, 'alter', this.alterCd(owner));
    this.flare(owner);
    const f = this.fighter(owner);
    if (f) { this.addFx('ring', owner, f.x, f.y, 60, 500); this.sfx(owner, 'crystal-chime', f.x, 1.4, 0.6); }
  }

  /** Bot: an alteration, picked for the kit it copied. The player's F opens the picker instead. */
  doF(owner: Owner, _tx: number, _ty: number): void {
    if (owner !== 'npc' || !this.simulates('npc')) return;
    const s = this.side('npc');
    const plain = s.steal ? this.plain(s.steal.id) : true;
    const order: AltId[] = plain ? ['echo', 'quick', 'reflect', 'twin', 'kaleido', 'silver'] : ['quick', 'twin', 'silver', 'echo', 'reflect', 'kaleido'];
    const next = order.find((a) => !s.alts.includes(a));
    if (next) this.addAlteration('npc', next);
  }

  /** Which ability ids the alterations apply to right now. */
  private alteredIds(owner: Owner): string[] {
    const s = this.side(owner);
    if (s.house?.el) return ELEMENT_MAP[s.house.el].abilities.filter((a) => a.displayKey !== 'Q').map((a) => a.id);
    return s.steal ? [s.steal.id] : [];
  }

  /** Quicksilver, Kaleidoscope's price and the held-ability cuts, onto the fighter's per-ability cooldowns. */
  private syncCooldowns(owner: Owner): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    if (!f) return;
    const want = new Map<string, number>();
    const slow = this.focus(owner, 'fractal') ? FRACTAL_COPY_CD : 1;
    if (this.isHost(owner) && (s.alts.length || slow !== 1)) {
      for (const id of this.alteredIds(owner)) {
        let m = slow * (s.alts.includes('quick') ? 0.5 : 1);
        if (this.plain(id)) { if (s.alts.includes('kaleido')) m *= KALEIDO_CD; } else {
          for (const a of ['echo', 'kaleido', 'reflect'] as AltId[]) if (s.alts.includes(a)) m *= NONPLAIN_CUT;
        }
        if (m !== 1) want.set(id, m);
      }
    }
    for (const id of s.cdTouched) if (!want.has(id)) f.abilityCooldownMults.delete(id);
    for (const [id, m] of want) f.abilityCooldownMults.set(id, m);
    s.cdTouched = new Set(want.keys());
  }

  /** Every cast either duellist makes passes here (Fighter's `'cast'` event). */
  private onCast(owner: Owner, abilityId: string): void {
    const f = this.fighter(owner);
    // The bot watches what its target uses, to know what is worth copying.
    const other: Owner = owner === 'player' ? 'npc' : 'player';
    if (this.isHost(other)) this.side(other).seen.set(abilityId, (this.side(other).seen.get(abilityId) ?? 0) + 1);
    if (!this.isHost(owner) || this.selfCasting > 0 || !this.simulates(owner)) return;
    if (!this.alteredIds(owner).includes(abilityId)) return;
    const s = this.side(owner);
    s.lastStolenAt = this.now;
    const found = abilityById(abilityId);
    if (!found) return;
    const ab = found.ability;
    const aim = this.aimPoint(owner);
    const plain = this.plain(abilityId);
    const moves = movesCaster(found.el, abilityId);
    if (s.alts.includes('twin')) {
      const tw = s.twin.get(abilityId) ?? { bank: 1, refillAt: 0 };
      if (tw.bank > 0) {
        tw.bank--;
        tw.refillAt = this.now + ab.cooldown * (f.abilityCooldownMults.get(abilityId) ?? 1);
        f.resetCooldown(abilityId);
      }
      s.twin.set(abilityId, tw);
    }
    if (s.alts.includes('silver')) s.silverUntil = this.now + SILVER_MS;
    if (!plain || ab.isUltimate) return;
    if (s.alts.includes('echo')) this.extras.push({ at: this.now + ECHO_DELAY, owner, ability: ab, fx: null, fy: null, tx: aim.x, ty: aim.y, mirrorFx: false });
    if (s.alts.includes('kaleido') && !moves) {
      const a0 = Math.atan2(aim.y - f.y, aim.x - f.x);
      const d = Math.hypot(aim.x - f.x, aim.y - f.y);
      for (const off of [-KALEIDO_SPREAD, KALEIDO_SPREAD]) {
        this.extras.push({ at: this.now + 60, owner, ability: ab, fx: null, fy: null, tx: f.x + Math.cos(a0 + off) * d, ty: f.y + Math.sin(a0 + off) * d, mirrorFx: false });
      }
    }
    if (s.alts.includes('reflect') && !moves) {
      this.extras.push({ at: this.now + REFLECTION_DELAY, owner, ability: ab, fx: NaN, fy: NaN, tx: aim.x, ty: aim.y, mirrorFx: true });
    }
  }

  private tickExtras(): void {
    if (!this.extras.length) return;
    const due = this.extras.filter((e) => this.now >= e.at);
    this.extras = this.extras.filter((e) => this.now < e.at);
    for (const e of due) {
      const f = this.fighter(e.owner);
      if (!this.alive(f) || !this.isHost(e.owner)) continue;
      let fx = e.fx, fy = e.fy, tx = e.tx, ty = e.ty;
      if (e.mirrorFx) {
        // The reflection stands at the mirror point and casts at the mirror of the aim.
        const from = this.mirrorPoint(e.owner);
        const aimM = this.mirrorPoint(e.owner, { x: e.tx, y: e.ty });
        fx = from.x; fy = from.y; tx = aimM.x; ty = aimM.y;
        this.addFx('mirror', e.owner, from.x, from.y, 30, 600);
      } else {
        this.addFx('glint', e.owner, f.x, f.y, 26, 260);
      }
      this.castAs(e.owner, e.ability, tx, ty, fx, fy);
      Sfx.ability(e.ability.id, abilityById(e.ability.id)?.el, e.ability.displayKey, { isPlayer: e.owner === 'player', x: fx ?? f.x });
      if (this.online && e.owner === 'player') {
        this.send(`mrx-x:${e.ability.id}:${fx === null ? 'n' : Math.round(fx)}:${fy === null ? 'n' : Math.round(fy)}:${Math.round(tx)}:${Math.round(ty)}`);
      }
    }
  }

  private tickTwin(owner: Owner): void {
    const s = this.side(owner);
    for (const tw of s.twin.values()) if (tw.bank < 1 && this.now >= tw.refillAt) tw.bank = 1;
  }

  // ── House of Mirrors (Q) ───────────────────────────────────────────────────

  doQ(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const el = this.simulates(owner) ? this.foeElement(owner) : null;
    const ms = this.houseMs(owner);
    this.startHouse(owner, el, ms);
    this.flare(owner);
    this.sfx(owner, 'crystal-shatter', f.x, 0.6, 0.9);
    if (!this.simulates(owner)) return;
    this.send(`mrx-q:${ms}`);
    if (!el) return;
    if (owner === 'player') {
      this.api.setBorrowKeySwap(null);
      this.copyLive = false;
      this.carrying = el;
      this.api.borrowElement(el, [MIRROR_ELEMENT_ID, el], this.upgradesFor(el));
    } else {
      this.api.applyNpcElement(el);
    }
    // Every Q they could have (an alternate ultimate included) is shut for the House.
    for (const a of [...f.element.abilities, ...ELEMENT_MAP[el].abilities]) {
      if (a.displayKey === 'Q' && a.id !== MIRROR_ID.q) f.lockAbility(a.id, ms + 200);
    }
    s.lastStolenAt = this.now;
  }

  private startHouse(owner: Owner, el: string | null, ms: number): void {
    const b = this.api.bounds;
    const seed = Math.random() * 1000;
    const panes: House['panes'] = [];
    for (let i = 0; i < PANES; i++) {
      panes.push({
        x: b.left + 70 + rnd(seed, i) * (b.width - 140),
        y: b.top + 150 + rnd(seed, i + 30) * (b.height - 200),
        ang: rnd(seed, i + 60) > 0.5 ? 0 : Math.PI / 2 + (rnd(seed, i + 90) - 0.5) * 0.3,
        len: 70 + rnd(seed, i + 120) * 70,
        seed: seed + i,
      });
    }
    this.side(owner).house = { born: this.now, until: this.now + ms, el, panes };
    this.closePicker();
  }

  private endHouse(owner: Owner): void {
    const s = this.side(owner);
    if (!s.house) return;
    s.house = null;
    const f = this.fighter(owner);
    if (f) this.addFx('shatter', owner, f.x, f.y, 70, 500);
    if (!this.simulates(owner)) return;
    this.send('mrx-qe');
    if (owner === 'player') { this.carrying = null; this.dropCarry(); }
    else if (this.api.npcElementId !== MIRROR_ELEMENT_ID) this.api.applyNpcElement(MIRROR_ELEMENT_ID);
  }

  private houseOwner(): Owner | null {
    for (const o of BOTH) if (this.side(o).house) return o;
    return null;
  }

  /** The four mirror points of a body (itself, and across each centre line and both). */
  private reflections(owner: Owner): Pt[] {
    const f = this.fighter(owner);
    const b = this.api.bounds;
    const cx = b.centerX, cy = b.centerY;
    return [
      this.clampIn(2 * cx - f.x, f.y),
      this.clampIn(f.x, 2 * cy - f.y),
      this.clampIn(2 * cx - f.x, 2 * cy - f.y),
    ];
  }

  private tickHouses(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.house && (this.now >= s.house.until || !this.alive(this.fighter(owner)))) this.endHouse(owner);
    }
    // Bot: a stolen cast's tail ends.
    const n = this.side('npc');
    if (this.simulates('npc') && this.isHost('npc') && !n.house && n.npcBorrowUntil && this.now >= n.npcBorrowUntil) {
      n.npcBorrowUntil = 0;
      if (this.api.npcElementId !== MIRROR_ELEMENT_ID) this.api.applyNpcElement(MIRROR_ELEMENT_ID);
    }
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner) as Fighter | undefined;
      if (f) {
        f.mirrorOutgoingMult = 1;
        for (const id of this.side(owner).cdTouched) f.abilityCooldownMults.delete(id);
      }
    }
    for (const sp of this.splits) if (!sp.trunk && sp.p.scene) sp.p.destroy();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.splits = [];
    this.shards = [];
    this.extras = [];
    this.fx = [];
    this.known = new WeakSet();
    this.wired = new WeakSet();
    this.selfCasting = 0;
    this.copyLive = false;
    this.carrying = null;
    this.eDownAt = -1;
    this.closePicker();
    this.clickLatch = false;
    this.prevLeft = false;
    this.numKeys = [];
    this.barsMode = '';
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.dropDecoys();
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.floorGfx, this.airGfx, this.darkGfx, this.frameGfx, this.hudGfx]) g?.destroy();
    this.floorGfx = this.airGfx = this.darkGfx = this.frameGfx = this.hudGfx = null;
    this.dropPaneCams();
    this.closePicker();
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.floorGfx) this.floorGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    // Above the House's darkness: the funhouse glass shows through it, so its frame must too.
    if (!this.frameGfx) this.frameGfx = scene.add.graphics().setDepth(15.5);
    if (!this.darkGfx) this.darkGfx = scene.add.graphics().setDepth(15);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(23).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new MirrorAvatar(this.api.scene, (c) => this.api.color(owner, c));
  }

  avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }

  private ensureAvatars(): void {
    const want = (o: Owner): boolean => this.isHost(o);
    if (want('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!want('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (want('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!want('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private reflectColor(owner: Owner): number | null {
    const s = this.side(owner);
    const el = s.house?.el ?? (this.borrowing(owner) ? this.liveOf(owner) : null)
      ?? (owner === 'player' ? this.carrying : null);
    if (!el || el === MIRROR_ELEMENT_ID) return null;
    return ELEMENT_MAP[el]?.color ?? null;
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      const aim = this.aimPoint(owner);
      if (av instanceof MirrorAvatar) av.reflect = this.reflectColor(owner);
      av.setFacing(Math.atan2(aim.y - f.y, aim.x - f.x));
      av.setMastered(false);
      const show = this.alive(f);
      av.update(delta, f?.x ?? 0, f?.y ?? 0, show ? (f.forceInvisible ? 0 : f.alpha) : 0);
    }
    // House of Mirrors: glass reflections of the Mirror at its mirror points, moving as it moves.
    const ho = this.houseOwner();
    if (ho !== this.decoyOwner) this.dropDecoys();
    if (!ho) return;
    const f = this.fighter(ho);
    if (!this.alive(f)) { this.dropDecoys(); return; }
    this.decoyOwner = ho;
    const pts = this.reflections(ho);
    while (this.decoys.length < pts.length) this.decoys.push(this.makeAvatar(ho));
    const aim = this.aimPoint(ho);
    const a = Math.atan2(aim.y - f.y, aim.x - f.x);
    const facings = [Math.PI - a, -a, a + Math.PI];
    pts.forEach((p, i) => {
      const av = this.decoys[i];
      if (av instanceof MirrorAvatar) { av.reflect = this.reflectColor(ho); av.ghost = 0.15; }
      av.setFacing(facings[i]);
      av.setMastered(false);
      // A reflection that lands on the Mirror itself (standing on a centre line) is not drawn twice.
      const onSelf = Math.hypot(p.x - f.x, p.y - f.y) < 50;
      av.update(delta, p.x, p.y, onSelf ? 0 : f.alpha * 0.92);
    });
  }

  private dropDecoys(): void {
    for (const d of this.decoys) d.destroy();
    this.decoys = [];
    this.decoyOwner = null;
  }

  /** `BaseAvatar.rigFilter`: the Mirror's glass body always shows; a borrowed kit's rig on it never does. */
  rigVeto(av: BaseAvatar, x: number, y: number): boolean | null {
    if (av === this.playerAvatar || av === this.npcAvatar || this.decoys.includes(av)) return true;
    for (const owner of BOTH) {
      if (!this.borrowing(owner)) continue;
      const f = this.fighter(owner);
      if (f?.active && Math.abs(x - f.x) <= 3 && Math.abs(y - f.y) <= 48) return false;
    }
    return null;
  }

  private wire(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner) as Fighter | undefined;
      if (!f || this.wired.has(f)) continue;
      this.wired.add(f);
      f.on('cast', (id: string) => {
        if (this.fighter(owner) === f) this.onCast(owner, id);
      });
    }
  }

  private anyHost(): boolean { return BOTH.some((o) => this.isHost(o)); }

  private idle(): boolean {
    if (this.anyHost()) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.splits.length || this.shards.length || this.fx.length || this.extras.length);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.airGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.wire();
    this.tickHouses();
    this.tickSplits();
    this.tickShards(dt);
    this.tickExtras();
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.gilded && this.isHost(owner) && this.focus(owner, 'gilded')) {
        s.gilded = true;
        if (!s.alts.includes('quick')) s.alts.push('quick');
      }
      this.tickTwin(owner);
      this.syncCooldowns(owner);
      this.applyOutgoing(owner);
    }
    if (this.picker && (!this.isHost('player') || this.side('player').house)) this.closePicker();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.relabelBars();
    this.draw();
    this.syncPaneCams();
    this.updateAvatars(delta);
  }

  /** The tray: the stolen ability's name on E; in the House, the enemy's whole kit. */
  private relabelBars(): void {
    if (!this.isHost('player')) return;
    const s = this.side('player');
    const mode = s.house?.el ? `house:${s.house.el}` : s.steal ? `steal:${s.steal.id}` : 'mirror';
    if (mode === this.barsMode) return;
    this.barsMode = mode;
    const own = mirrorElement.abilities;
    const houseEl = s.house?.el ? ELEMENT_MAP[s.house.el] : null;
    const stolen = this.stolenAbility('player');
    this.api.abilityBars.forEach((bar) => {
      const ab = own.find((a) => a.id === bar.abilityId);
      if (!ab) return;
      let name = ab.name, desc = ab.description;
      if (houseEl && ab.displayKey !== 'Q') {
        const theirs = houseEl.abilities.find((a) => a.displayKey === ab.displayKey);
        if (theirs) { name = theirs.name; desc = theirs.description; }
      } else if (ab.id === MIRROR_ID.e && stolen) {
        name = stolen.name;
        desc = `Copycat: ${stolen.description}`;
      }
      bar.lbl?.setText(`${ab.displayKey}  ${name}`);
      bar.desc?.setText(desc);
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const fg = this.floorGfx!, ag = this.airGfx!, dg = this.darkGfx!, frame = this.frameGfx!, hg = this.hudGfx!;
    fg.clear(); ag.clear(); dg.clear(); frame.clear(); hg.clear();
    const now = this.now;
    const t = this.t;
    const col = (owner: Owner) => (c: number): number => this.api.color(owner, c);

    // The House: standing panes on the floor.
    const ho = this.houseOwner();
    if (ho) {
      const h = this.side(ho).house!;
      const k = Math.min(1, (now - h.born) / 400) * Math.min(1, (h.until - now) / 400);
      for (const p of h.panes) drawHousePane(fg, p.x, p.y, p.ang, p.len, k, t, p.seed);
    }

    // Distorted Fractal: glass shards, and a silver glint riding every split-off.
    for (const sh of this.shards) {
      const len = 16 - sh.lvl * 3;
      drawGlassShard(ag, sh.x, sh.y, sh.ang, len, 1, col(sh.owner), sh.tint);
      ag.lineStyle(1.2, MR.white, 0.35);
      ag.lineBetween(sh.x, sh.y, sh.x - Math.cos(sh.ang) * len * 1.6, sh.y - Math.sin(sh.ang) * len * 1.6);
    }
    for (const sp of this.splits) {
      if (sp.trunk || !sp.p.active) continue;
      ag.lineStyle(1.5, MR.silver, 0.5);
      ag.strokeCircle(sp.p.x, sp.p.y, 6 + Math.sin(t * 20 + sp.ox) * 1.5);
    }

    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      const c = col(e.owner);
      switch (e.kind) {
        case 'shatter': drawShatter(ag, e.x, e.y, e.r, k, e.seed, c); break;
        case 'reform': drawShatter(ag, e.x, e.y, e.r, k, e.seed, c, true); break;
        case 'mirror': drawStandingMirror(ag, e.x, e.y, 56, Math.sin(Math.min(1, k) * Math.PI), t, c); break;
        case 'glint':
          ag.fillStyle(MR.white, 0.8 * (1 - k));
          ag.fillCircle(e.x, e.y, e.r * (0.4 + k * 0.6));
          ag.lineStyle(1, MR.silver, 0.8 * (1 - k));
          ag.lineBetween(e.x - e.r * 1.4, e.y, e.x + e.r * 1.4, e.y);
          ag.lineBetween(e.x, e.y - e.r * 1.4, e.x, e.y + e.r * 1.4);
          break;
        case 'ring':
          ag.lineStyle(3, c(MR.gold), 0.8 * (1 - k));
          ag.strokeCircle(e.x, e.y, e.r * (0.3 + k));
          ag.lineStyle(1.5, MR.white, 0.7 * (1 - k));
          ag.strokeCircle(e.x, e.y, e.r * (0.25 + k * 0.9));
          break;
      }
    }

    // The House: whoever is not the Mirror sees only a little way round themselves.
    if (ho) {
      const victimLocal = ho === 'npc' && this.alive(this.api.player);
      const h = this.side(ho).house!;
      const k = Math.min(1, (now - h.born) / 500) * Math.min(1, (h.until - now) / 500);
      if (victimLocal) drawSightFog(dg, this.api.player.x, this.api.player.y, SIGHT_R, k);
      for (const r of this.paneRects()) drawFunhouseFrame(frame, r.x, r.y, r.w, r.h, t);
    }

    this.drawPicker(hg);
  }

  private drawPicker(hg: Phaser.GameObjects.Graphics): void {
    const pk = this.picker;
    if (!pk) return;
    const rects = this.cardRects();
    if (!rects.length) return;
    const k = Math.min(1, (this.now - pk.openAt) / 180);
    const x0 = rects[0].x - rects[0].w / 2 - 10, x1 = rects[rects.length - 1].x + rects[rects.length - 1].w / 2 + 10;
    const railY = rects[0].y - CARD_H / 2 - 20;
    drawCardRail(hg, x0, x1, railY, k);
    const scene = this.api.scene;
    if (!this.headerText) {
      this.headerText = scene.add.text(0, 0, '', {
        fontFamily: 'Georgia, serif', fontSize: '12px', color: '#fbe7a4', stroke: '#2a1530', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(23.5).setScrollFactor(0);
    }
    const st = this.side('player').steal;
    const header = pk.kind === 'copy'
      ? 'COPYCAT — choose what to reflect (1-3 / click)'
      : `MIRROR ALTERATIONS${st ? ` — ${abilityById(st.id)?.ability.name ?? ''}` : ''} (1-6 / click)`;
    if (this.headerText.text !== header) this.headerText.setText(header);
    this.headerText.setPosition((x0 + x1) / 2, railY).setAlpha(k);
    while (this.pickerTexts.length < pk.options.length * 2) {
      const title = this.pickerTexts.length % 2 === 0;
      this.pickerTexts.push(scene.add.text(0, 0, '', {
        fontFamily: title ? 'Georgia, serif' : 'Arial', fontSize: title ? '13px' : '10px',
        color: title ? '#1d2129' : '#3a4250', align: 'center', fontStyle: title ? 'bold' : 'normal',
      }).setOrigin(0.5).setDepth(23.5).setScrollFactor(0));
    }
    pk.options.forEach((o, i) => {
      const r = rects[i];
      const drop = Phaser.Math.Clamp((this.now - pk.openAt - i * 40) / 200, 0, 1);
      drawOrnateCard(hg, r.x, r.y, r.w, r.h, this.t, { hover: pk.hover === i, dim: o.dim, accent: o.accent, drop });
      const lift = (1 - drop) * 12 + (pk.hover === i ? 3 : 0);
      const title = this.pickerTexts[i * 2], sub = this.pickerTexts[i * 2 + 1];
      const tt = `${o.key}  ${o.title}`;
      if (title.text !== tt) title.setText(tt);
      if (sub.text !== o.sub) sub.setText(o.sub);
      title.setPosition(r.x, r.y - 14 - lift).setAlpha(drop * (o.dim ? 0.6 : 1));
      sub.setPosition(r.x, r.y + 12 - lift).setAlpha(drop * (o.dim ? 0.6 : 1));
    });
  }

  // ── House of Mirrors: the funhouse panes (cameras) ─────────────────────────

  private paneRects(): Array<{ x: number; y: number; w: number; h: number; zx: number; zy: number }> {
    const b = this.api.bounds;
    if (this.api.isInvasion) return [];
    // One tall and thin, one wide and squat: the same arena, stretched two ways, upside down.
    return [
      { x: b.left + 40, y: b.top + 16, w: 92, h: 120, zx: 92 / b.width, zy: -120 / b.height },
      { x: b.right - 40 - 190, y: b.top + 16, w: 190, h: 70, zx: 190 / b.width, zy: -70 / b.height },
    ];
  }

  private syncPaneCams(): void {
    const scene = this.api.scene;
    const rects = this.houseOwner() ? this.paneRects() : [];
    if (!rects.length || scene.sys.renderer?.type !== Phaser.WEBGL) { this.dropPaneCams(); return; }
    const b = this.api.bounds;
    const S = RENDER_SCALE * sceneView(scene);
    while (this.paneCams.length < rects.length) {
      const r = rects[this.paneCams.length];
      const cam = scene.cameras.add(r.x * S, r.y * S, r.w * S, r.h * S, false, `mirror-pane-${this.paneCams.length}`);
      cam.setBackgroundColor(0x2a3038);
      cam.disableCull = true;
      try {
        const cm = cam.postFX.addColorMatrix();
        cm.saturate(-0.2);
        cm.brightness(1.1, true);
      } catch { /* no FX pipeline */ }
      this.paneCams.push(cam);
    }
    if (!this.sheenGfx) {
      this.sheenGfx = scene.add.graphics().setDepth(9.7);
      for (const cam of this.paneCams) this.sheenGfx.cameraFilter |= cam.id;
    }
    this.sheenGfx.clear();
    rects.forEach((r, i) => {
      const cam = this.paneCams[i];
      cam.zoomX = r.zx;
      cam.zoomY = r.zy;
      cam.setScroll(b.centerX - r.w / 2, b.centerY - r.h / 2);
      drawPaneSheen(this.sheenGfx!, r.x, r.y, r.w, r.h);
    });
    // Keep the HUD, the frames, the fog and screen overlays out of the glass.
    if (++this.filterTick % 6 === 1) {
      for (const cam of this.paneCams) {
        const bit = cam.id;
        for (const o of scene.children.list) {
          const d = (o as unknown as { depth?: number }).depth ?? 0;
          const sf = (o as unknown as { scrollFactorX?: number }).scrollFactorX ?? 1;
          if (d >= 9.5 || sf === 0) o.cameraFilter |= bit;
          else o.cameraFilter &= ~bit;
        }
      }
      // The sheen draws in world space, over the glass on the main camera only.
    }
  }

  private dropPaneCams(): void {
    const scene = this.api.scene;
    for (const cam of this.paneCams) {
      const bit = cam.id;
      for (const o of scene.children?.list ?? []) o.cameraFilter &= ~bit;
      try { scene.cameras?.remove(cam, true); } catch { /* gone */ }
    }
    this.paneCams = [];
    this.sheenGfx?.destroy();
    this.sheenGfx = null;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isHost('player') || this.liveOf('player') !== MIRROR_ELEMENT_ID) return;
    const p = this.api.player;
    if (!this.alive(p) || this.picker) return;
    const s = this.side('player');
    if (s.house) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { rKey, fKey, qKey } = this.api;
    if (pointer.leftButtonDown() && !this.clickLatch && this.clickReady('player')) p.castAbility(MIRROR_ID.click, ctx());
    if (just(rKey)) {
      if (this.reflectReady('player')) p.castAbility(MIRROR_ID.r, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(fKey)) {
      if (this.alterReady('player')) this.openPicker('alter');
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(qKey)) p.castAbility(MIRROR_ID.q, ctx());
  }

  /** The enemy ability standing on one of the Mirror's cards right now: Copycat's, or the House's. */
  borrowedOn(abilityId: string): Ability | null {
    if (!this.isHost('player')) return null;
    const own = mirrorElement.abilities.find((a) => a.id === abilityId);
    if (!own || own.id === MIRROR_ID.q) return null;
    const house = this.side('player').house?.el;
    if (house) return ELEMENT_MAP[house]?.abilities.find((a) => a.displayKey === own.displayKey) ?? null;
    return own.id === MIRROR_ID.e ? this.stolenAbility('player') : null;
  }

  /** Twin Pane: the copy holds a second charge on top of its cooldown. */
  getCharges(abilityId: string, time: number): AbilityCharges | null {
    const ab = this.borrowedOn(abilityId);
    const s = this.side('player');
    if (!ab || !s.alts.includes('twin') || !this.alteredIds('player').includes(ab.id)) return null;
    const tw = s.twin.get(ab.id) ?? { bank: 1, refillAt: 0 };
    const p = this.api.player;
    const cd = p.getCooldownRatio(ab.id, ab);
    const ready = cd >= 1;
    const bank = 1 - Phaser.Math.Clamp((tw.refillAt - time) / Math.max(1, ab.cooldown * (p.abilityCooldownMults.get(ab.id) ?? 1)), 0, 1);
    return { have: (ready ? 1 : 0) + tw.bank, max: 2, next: !ready ? cd : tw.bank < 1 ? bank : 0 };
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isHost('player')) return null;
    const s = this.side('player');
    const p = this.api.player;
    const own = mirrorElement.abilities.find((a) => a.id === abilityId);
    if (!own) return null;
    const r = (key: string, ms: number): number => Phaser.Math.Clamp(1 - ((s.readyAt[key] ?? 0) - time) / ms, 0, 1);
    // Charge is read off the Mirror's own Q definition: while a borrowed kit is live, the fighter's
    // element is theirs, and a lookup by id would find nothing and call the card ready.
    if (abilityId === MIRROR_ID.q) return s.house ? Math.max(0, s.house.until - time) / this.houseMs('player') : p.getCooldownRatio(own.id, own);
    if (s.house?.el) {
      const theirs = ELEMENT_MAP[s.house.el]?.abilities.find((a) => a.displayKey === own.displayKey);
      return theirs ? p.getCooldownRatio(theirs.id, theirs) : 1;
    }
    switch (abilityId) {
      case MIRROR_ID.click: return r('click', this.fractalCd('player'));
      case MIRROR_ID.e: {
        const ab = this.stolenAbility('player');
        return ab ? p.getCooldownRatio(ab.id, ab) : 1;
      }
      case MIRROR_ID.r: return r('reflect', this.reflectCd('player'));
      case MIRROR_ID.f: return r('alter', this.alterCd('player'));
    }
    return null;
  }

  /** In the House, a bot that has lost sight of the Mirror wanders. */
  npcBlinded(): boolean {
    if (!this.side('player').house || !this.isHost('player')) return false;
    const p = this.api.player, n = this.api.npc;
    return this.alive(p) && this.alive(n) && Math.hypot(p.x - n.x, p.y - n.y) > SIGHT_R;
  }

  /** The House is a form (its owner became another element's kit): Second Skin and the like end it. */
  revertForms(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f || !this.side(owner).house) continue;
      if (!this.simulates(owner)) return [];
      this.endHouse(owner);
      return ['House of Mirrors'];
    }
    return [];
  }

  /** Online pseudo-casts, all `mrx-`. They describe the sender's Mirror — our npc. */
  replayNet(id: string): boolean {
    if (!id.startsWith('mrx-')) return false;
    const [head, ...rest] = id.split(':');
    const num = (i: number): number => Number(rest[i]) || 0;
    switch (head) {
      case 'mrx-q':
        this.startHouse('npc', null, num(0) || HOUSE_MS);
        break;
      case 'mrx-qe':
        this.side('npc').house = null;
        break;
      case 'mrx-x': {
        const found = abilityById(rest[0]);
        if (!found) break;
        const fx = rest[1] === 'n' ? null : this.mx(num(1));
        const fy = rest[2] === 'n' ? null : num(2);
        if (fx !== null && fy !== null) this.addFx('mirror', 'npc', fx, fy, 30, 600);
        this.castAs('npc', found.ability, this.mx(num(3)), num(4), fx, fy);
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every read kit-side and side-effect free:
  //   Copycat → Alterations: once it has copied, it spends F on alterations suited to the copy
  //     (`doF` picks repeating ones for plain abilities, cooldown ones for held ones).
  //   Alterations → House of Mirrors: the House carries the alterations to the whole kit, so it
  //     waits for at least one before casting Q (or goes early when losing).
  //   Reflection ↔ Positional Reflect: with Reflection, a target nearer the bot's mirror image than
  //     the bot is struck from there (`npcReflectionEdge`); without it, R escapes to the far side.
  //   Distorted Fractal: the split-offs fan out with distance, so it fights from the fractal's
  //     sweet spot (`npcFractalBand`) rather than point blank.
  //   Copycat's choice: the ability it has seen the target use most.

  /** The target sits nearer the bot's mirror image than the bot: Reflection strikes from there. */
  npcReflectionEdge(target: Fighter): boolean {
    const s = this.side('npc');
    if (!s.alts.includes('reflect') || !s.steal || !this.plain(s.steal.id)) return false;
    const n = this.api.npc;
    const m = this.mirrorPoint('npc');
    return Math.hypot(target.x - m.x, target.y - m.y) + 60 < Math.hypot(target.x - n.x, target.y - n.y);
  }

  /** The range band the fractal does best from: past the trunk's first sheds. */
  npcFractalBand(): { min: number; max: number } { return { min: 170, max: 320 }; }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    const stolen = this.stolenAbility('npc');
    const stolenReady = !!stolen && b.self.getCooldownRatio(stolen.id, stolen) >= 1;

    if (!b.skipSpecials) {
      if (!s.steal && this.copyOptions('npc').length) { const c = cast(MIRROR_ID.e); if (c) return c; }
      if (s.steal && s.alts.length < this.maxAlts('npc') && this.alterReady('npc')) { const c = cast(MIRROR_ID.f); if (c) return c; }
      if (b.self.getCooldownRatio(MIRROR_ID.q) >= 1 && b.dist < 460 && (s.alts.length > 0 || b.hpRatio < 0.5) && this.foeElement('npc')) {
        const c = cast(MIRROR_ID.q);
        if (c) return c;
      }
      if (stolenReady && this.npcReflectionEdge(tgt)) { const c = cast(MIRROR_ID.e, tgt.x, tgt.y); if (c) return c; }
      if (this.reflectReady('npc')) {
        const m = this.mirrorPoint('npc');
        const far = Math.hypot(m.x - tgt.x, m.y - tgt.y);
        // Looking Glass: the reflect is the attack, whenever either end of it is on them.
        if (this.focus('npc', 'looking-glass') && Math.min(b.dist, far) < GLASS_REFLECT_R) { const c = cast(MIRROR_ID.r); if (c) return c; }
        if (b.hpRatio < 0.45 && b.dist < 180 && far > b.dist + 150) { const c = cast(MIRROR_ID.r); if (c) return c; }
        // Flank: the mirror image is right beside them.
        if (b.dist > 380 && far < 140) { const c = cast(MIRROR_ID.r); if (c) return c; }
      }
      if (stolenReady && b.dist < 420) { const c = cast(MIRROR_ID.e, b.aimX, b.aimY); if (c) return c; }
    }

    const band = this.npcFractalBand();
    if (b.dist > band.max) b.moveToward(tgt.x, tgt.y, band.max - 20);
    else if (b.dist < band.min) {
      const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x);
      b.moveToward(b.self.x + Math.cos(a) * 120, b.self.y + Math.sin(a) * 120, 10);
    }

    if (this.clickReady('npc') && b.dist < band.max + 140) return cast(MIRROR_ID.click, b.aimX, b.aimY);
    return null;
  }
}
