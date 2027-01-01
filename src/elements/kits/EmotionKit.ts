import Phaser from 'phaser';
import { Fighter, DamageOpts, splashOf } from '../../entities/Fighter';
import { TroopBody } from '../../entities/TroopBody';
import { Projectile } from '../../combat/Projectile';
import { graftBoost, graftDamageMult, graftStacks, GRAFT_HP_MULT, GRAFT_MAX_STACKS } from '../../combat/SummonGraft';
import { CastContext } from '../Ability';
import { Sfx } from '../../audio';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { WW2_CONQUEST_ART } from './skins/WarTwoFx';
import {
  EMO, EmotionAvatar, EmotionColorFn, EmotionFx, TroopKind, TROOP_SCALE,
  drawArrow, drawEuphoriaCharge, drawGrandStandard, drawMusterSeals, drawOrderLine, drawPickRing, drawRallyRing,
  drawEmber, drawTears, drawTroop, drawTroopHp, sideColor,
} from './EmotionVisuals';
import {
  drawDespair, drawFallen, drawForcefield, drawMendAura, drawMeteor, drawSpecialPip, drawThrownAxe, drawWhirl,
} from './EmotionUpgradeVisuals';
import { EmotionDespair } from './EmotionDespair';
import { MUSTER_COST, MUSTER_CREDITS, MusterRoll } from './EmotionMuster';
import { BodySection } from '../../entities/BodySection';
import { isStrikeTarget } from '../../boss/framework/StrikeTargets';

type Owner = 'player' | 'npc';
type Body = Phaser.Physics.Arcade.Body;
interface Pt { x: number; y: number }
const BOTH: Owner[] = ['player', 'npc'];

/** Emotion keeps Conquest's element id — saves, recipes, courts and campaign tables all know it by that name. */
export const EMOTION_ELEMENT_ID = 'conquest';

export const EMOTION_ID = {
  stab: 'emotion-stab',
  rile: 'emotion-rile',
  depress: 'emotion-depress',
  euphoria: 'emotion-euphoria',
  nationalism: 'emotion-nationalism',
} as const;

// ── Tuning ───────────────────────────────────────────────────────────────────

// Click — Stab
const STAB_REACH = 210;
const STAB_W = 9;
const STAB_DMG = 14;
const STAB_MS = 260;

// E — Rile
const RILE_COUNT = 3;
const RILE_WAVE_MS = 450;
const RILE_RING = 52;
const RISE_MS = 520;
/** Every soldier a side may have standing at once; a new one past it retires the oldest knight. */
const TROOP_CAP = 12;

// R — Depress
const DEPRESS_LEN = 250;
const DEPRESS_HALF = 0.52;
const DEPRESS_DMG = 8;
export const DEPRESS_MS = 8000;
/** Extra damage taken per point of health-fraction the Emotion has over them (up to +50% at a full bar against an empty one). */
const DEPRESS_AMP = 0.5;
/** How long a depressed shooter's projectile lasts before it gives up. */
const DEPRESS_SHOT_MS = 650;
const SHOOTER_NEAR = 80;

// F — Euphoria
const EUPHORIA_CHARGE_MS = 1000;
const EUPHORIA_LEN = 320;
const EUPHORIA_DASH_MS = 240;
const EUPHORIA_W = 24;
const EUPHORIA_DMG = 38;
const EUPHORIA_CHARGE_SPEED = 0.15;
const ECSTASY_R = 220;
const ECSTASY_MS = 4000;
const ECSTASY_HP = 10;
const ECSTASY_SPEED = 0.8;
const ECSTASY_HASTE = 0.8;

// Q — Maximum Nationalism
const STANCE_MAX_MS = 10000;
const STANCE_MIN_MS = 350;
const STANCE_TAKEN = 0.65;
const STANCE_SPEED = 1.3;
const RALLY_R = 230;
const RALLY_DMG = 0.5;
const RALLY_GUARD = 0.35;
const SLAM_R = 170;
const SLAM_DMG = 45;
const MUSTER: TroopKind[] = ['knight', 'knight', 'knight', 'archer', 'archer', 'barbarian'];
const MUSTER_EVERY_MS = 1000;
const MUSTER_LINGER_MS = 1500;
const MUSTER_RING = 44;

// Troops
interface TroopStats { hp: number; speed: number; dmg: number; atkMs: number; reach: number; aggro: number; r: number }
const TROOP: Record<TroopKind, TroopStats> = {
  knight:    { hp: 30, speed: 105, dmg: 4, atkMs: 800,  reach: 12,  aggro: 190, r: 10 },
  archer:    { hp: 8,  speed: 62,  dmg: 5, atkMs: 1500, reach: 290, aggro: 330, r: 9 },
  barbarian: { hp: 60, speed: 48,  dmg: 8, atkMs: 550,  reach: 14,  aggro: 230, r: 16 },
  paladin:   { hp: 110, speed: 62, dmg: 9, atkMs: 1300, reach: 18,  aggro: 200, r: 15 },
  mage:      { hp: 20, speed: 58,  dmg: 7, atkMs: 1700, reach: 280, aggro: 340, r: 10 },
};
const SWING_MS = 260;
const SWING_HIT_MS = 110;
const ARCHER_DRAW_MS = 450;
const ARROW_SPEED = 560;
const ARROW_LIFE_MS = 700;
const EMBER_SPEED = 400;
const EMBER_LIFE_MS = 950;
const LEASH_EXTRA = 50;
/** The barbarian doubles whatever it is given. */
const BARBARIAN_BUFF = 2;
const RAGE_AT = 0.25;
const RAGE_DRINK_MS = 600;
const RAGE_HASTE = 0.6;
const RAGE_REGEN = 3;
const PICK_PAD = 13;
/** Soldiers standing this close to one another are one squad: an order to any of them is an order to all. */
const SQUAD_LINK = 70;
const ORDER_SNAP = 20;

const NET_SNAP_MS = 120;
/** How long a soldier we cut down may still be reported alive before we believe it. */
const NET_DOWN_MS = 1000;
const NET_KINDS: TroopKind[] = ['knight', 'archer', 'barbarian', 'paladin', 'mage'];
const BOT_ORDER_MS = 900;

// Click+ — Commandeering
/** How long each kind of soldier needs before it can do its special again. */
const SPECIAL_CD: Record<TroopKind, number> = { knight: 10000, archer: 9000, barbarian: 10000, paladin: 14000, mage: 15000 };
/** An order's aim snaps to an enemy this close to the cursor. */
const SPECIAL_SNAP = 160;
const WHIRL_MS = 2500;
const WHIRL_TICK_MS = 200;
const WHIRL_R = 46;
const WHIRL_DMG = 2;
const WHIRL_SPEED = 1.35;
const VOLLEY_SHOTS = 8;
const VOLLEY_EVERY_MS = 100;
const VOLLEY_DMG = 3;
const VOLLEY_SPREAD = 0.13;
const AXE_DMG = 30;
const AXE_R = 22;
const AXE_SPEED = 430;
const AXE_RANGE = 430;
const MEND_MS = 5000;
const MEND_TICK_MS = 500;
const MEND_R = 110;
const MEND_TROOP = 3;
const MEND_COMMANDER = 1;
const METEORS = 7;
const METEOR_CAST_MS = 500;
const METEOR_EVERY_MS = 220;
const METEOR_FALL_MS = 800;
const METEOR_R = 48;
const METEOR_DMG = 12;
const METEOR_SCATTER = 80;
const METEOR_REACH = 460;

// E+ — Militarize
const FIELD_R = 85;
const FIELD_HP = 50;
const FIELD_DOWN_MS = 8000;
const FIELD_REST_MS = 3000;
const FIELD_REGEN = 6;

// F+ — Undying Loyalty
const LOYAL_HP = 0.2;

// Q+ — Rule Elantia!
/** However many answer, they are all there within the usual six seconds. */
const MUSTER_TOTAL_MS = 6000;

// Focuses
/** Despair: the pike keeps them crying, and a crying enemy is worth far more. */
const DESPAIR_AMP = 0.8;
const DESPAIR_STAB_MS = 1500;
const DESPAIR_KNIGHTS = 2;
/** Elation: a quick wind-up, and a charge that lands buys the next one. */
const ELATION_CHARGE_MS = 500;
const ELATION_CHAIN = 3;
const ELATION_DMG = 28;
const ELATION_KNIGHTS = 1;
/** Fervour: every fallen soldier sets off the ones beside it. */
const FERVOUR_KNIGHTS = 4;
const FERVOUR_R = 160;
const FERVOUR_STAB_DMG = 9;
const FERVOUR_DEPRESS_MS = 5000;

// ── State ────────────────────────────────────────────────────────────────────

interface Troop {
  id: number;
  owner: Owner;
  kind: TroopKind;
  body: TroopBody;
  x: number; y: number;
  /** Where it stands when there is nobody to fight. */
  postX: number; postY: number;
  /** Somebody it was sent at; it follows them wherever they go. */
  quarry: Fighter | null;
  foe: Fighter | null;
  facing: number;
  march: number;
  bornAt: number;
  nextAtkAt: number;
  /** A swing (or a draw) in progress: when it started and whether it has landed yet. */
  swingAt: number;
  swingLanded: boolean;
  ecstaticUntil: number;
  raged: boolean;
  drinkAt: number;
  regenCarry: number;
  rallied: boolean;
  /** Click+: when its special is ready again, and whatever part of one it is in the middle of. */
  specialAt: number;
  whirlUntil: number;
  whirlTickAt: number;
  volley: { left: number; nextAt: number; to: Aim } | null;
  mendUntil: number;
  mendAt: number;
  axeUntil: number;
  casting: { at: number; to: Aim } | null;
  /** The paladin's forcefield: what is left in it, when it comes back, when it was last hit. */
  field: number;
  fieldDownUntil: number;
  fieldHitAt: number;
  /** Replica only: the owner's attack counter, and when its last snapshot arrived. */
  netShots: number;
  netSeenAt: number;
  /** A replica only: when we first heard of it alive after cutting it down here; 0 if it is up. */
  netDownAt?: number;
  netX: number; netY: number;
}

/** Where a special goes: an enemy to follow, or a spot. */
interface Aim { foe: Fighter | null; x: number; y: number }

/** `turned`: loosed by a soldier in Total Despair, at its own side; the value is who drove it to that. */
interface Arrow { x: number; y: number; vx: number; vy: number; owner: Owner; dmg: number; until: number; live: boolean; ember: boolean; turned: Owner | null; from: Fighter }
interface Axe { x: number; y: number; ang: number; left: number; owner: Owner; dmg: number; struck: Set<Fighter>; live: boolean }
interface Meteor { x: number; y: number; at: number; owner: Owner; dmg: number; seed: number; live: boolean }
/** F+: a soldier that fell ecstatic, waiting to get up again. */
interface Fallen { tr: Troop; at: number; until: number; maxHp: number }

interface Side {
  troops: Troop[];
  nextId: number;
  aimX: number; aimY: number;
  wasLeft: boolean;
  drag: Troop | null;
  stab: { at: number; ang: number } | null;
  rile: { at: number; done: boolean } | null;
  charge: { at: number; ang: number } | null;
  /** Elation: charges landed in a row. */
  chain: number;
  dash: { at: number; ang: number; fromX: number; fromY: number; lastX: number; lastY: number; struck: Set<Fighter> } | null;
  stance: { since: number } | null;
  planted: { x: number; y: number; at: number; called: number; seed: number; list: TroopKind[] } | null;
  wasRight: boolean;
  fallen: Fallen[];
  /** Q+: who has been paid for while the standard is up. */
  picks: TroopKind[];
  botSpecialAt: number;
  botOrderAt: number;
  snapAt: number;
  snapHadTroops: boolean;
}

function makeSide(): Side {
  return {
    troops: [], nextId: 1, aimX: 0, aimY: 0, wasLeft: false, drag: null, stab: null, rile: null,
    charge: null, chain: 0, dash: null, stance: null, planted: null, botOrderAt: 0,
    wasRight: false, fallen: [], picks: [], botSpecialAt: 0, snapAt: 0, snapHadTroops: false,
  };
}

// ── Arena API ────────────────────────────────────────────────────────────────

export interface EmotionArenaApi {
  /** That side fights with this focus (data/Focuses.ts); its plain numbers are already applied. */
  hasFocus(owner: 'player' | 'npc', focusId: string): boolean;
  get scene(): Phaser.Scene;
  get player(): Fighter;
  get npc(): Fighter;
  /** The player's enemies: `[npc]` in a duel, the husks in an Invasion. */
  get enemies(): Fighter[];
  get projectiles(): Phaser.Physics.Arcade.Group;
  get eKey(): Phaser.Input.Keyboard.Key;
  get rKey(): Phaser.Input.Keyboard.Key;
  get fKey(): Phaser.Input.Keyboard.Key;
  get qKey(): Phaser.Input.Keyboard.Key;
  /** The player's live element as this kit sees it (Quantum reports a carried Emotion as itself). */
  get elementId(): string;
  get npcElementId(): string;
  get bounds(): Phaser.Geom.Rectangle;
  get isOnline(): boolean;
  /** Invasion: the npc slot is a placeholder or a co-op *ally*, never an enemy. */
  get isInvasion(): boolean;
  get width(): number;
  /** 0 (flawless) … ~0.5 (easy): the bot's `castSkipChance`. */
  get npcSlack(): number;
  isTargetable(f: Fighter): boolean;
  hasUpgrade(owner: Owner, slot: string): boolean;
  /** 2V2: the player's second. */
  allies(): Fighter[];
  /** Where `victim`'s summons without a body stand, within `r` of a point. */
  summonsOf(victim: Owner, x: number, y: number, r: number): Pt[];
  razeSummons(victim: Owner, x: number, y: number, r: number): void;
  emotionColor(owner: Owner, base: number): number;
  skinId(owner: Owner): string | null;
  buildPlayerContext(x: number, y: number): CastContext;
  /** While in the future, WASD is blocked and whatever velocity the kit set stands. */
  setPlayerYankUntil(t: number): void;
  /** Put an npc-owned soldier's body where the player's attacks look for targets, and take it out again. */
  addEnemyBody(f: Fighter): void;
  removeEnemyBody(f: Fighter): void;
  /** Online: relay something only the owner's sim decides as a pseudo-cast. */
  broadcast(id: string): void;
}

// ── EmotionKit ───────────────────────────────────────────────────────────────

/**
 * Emotion — a commander with a flag, and the army that feels what he tells it to.
 *
 * - **Stab** (click) — a pike thrust with the flag on it, through everything on the line.
 * - **Rile** (E) — wave the flag and three knights climb out of the floor: 30 HP, red eyes, swords.
 *   A soldier holds its post and cuts down whoever comes near; **click one and drag** to move the
 *   post, or drop it on an enemy to send it after them.
 * - **Depress** (R) — the cape throws a cone of cold. Whoever it catches cries for eight seconds:
 *   slower, their shots give up early, and they take more the healthier you are than they are.
 * - **Euphoria** (F) — a second's wind-up, then a charge with the pike out, through everything.
 *   Soldiers near you when you go turn ecstatic for four seconds: a yellow outline, health over
 *   their maximum, and much faster feet and blades.
 * - **Maximum Nationalism** (Q) — the grand standard, held overhead: no attacking, but you take less
 *   and move faster and the soldiers round you hit harder and take less. Q again drives it into
 *   the floor — a big blast — and it stays there calling six more over six seconds: three knights,
 *   two archers, and the barbarian.
 *
 * Upgrades: **Commandeering** (right click with a squad in hand: each does its special), **Militarize**
 * (two knights, two archers and a paladin with a forcefield), **Total Despair** (`EmotionDespair.ts`),
 * **Undying Loyalty** (an ecstatic soldier that dies gets up again) and **Rule Elantia!**
 * (`EmotionMuster.ts`: credits buy who the standard calls).
 *
 * A soldier is a real body (`TroopBody`): registered where its owner's enemies look for targets,
 * so every element's attacks reach it without knowing soldiers exist. This kit walks them, swings
 * for them, draws them and buries them.
 *
 * Each side has its own state. Online the owner's sim decides every soldier's move and every hit;
 * the other machine gets the army as a snapshot and bills what it does to it (`emx-*` pseudo-casts,
 * see `replayNet`).
 */
export class EmotionKit {
  private api: EmotionArenaApi;
  private readonly pcol: EmotionColorFn;
  private readonly ncol: EmotionColorFn;
  private readonly pfx: EmotionFx;
  private readonly nfx: EmotionFx;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private unitGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private arrows: Arrow[] = [];
  private axes: Axe[] = [];
  private meteors: Meteor[] = [];
  private readonly despair: EmotionDespair;
  /** Bodies whose crying was put on by this machine. */
  private authored = new Set<Fighter>();
  private roll: MusterRoll | null = null;
  /** Who made each body cry. */
  private depressedBy = new Map<Fighter, Owner>();
  /** Bodies whose `conquestIncomingMult` this kit wrote last frame. */
  private weighed = new Set<Fighter>();
  /** Shots in the air: when each will give up, if its shooter was crying when it left. */
  private shots = new Map<Projectile, number>();
  private npcYankUntil = 0;
  private vizT = 0;
  /** OnlineKit drops a cast id it has just sent; every relay carries a number so no two are alike. */
  private netSeq = 0;
  /** The squad in the player's hand this frame (empty when nothing is held). */
  private heldSquad: Troop[] = [];

  constructor(api: EmotionArenaApi) {
    this.api = api;
    this.pcol = (base) => api.emotionColor('player', base);
    this.ncol = (base) => api.emotionColor('npc', base);
    this.pfx = new EmotionFx(api.scene, this.pcol);
    this.nfx = new EmotionFx(api.scene, this.ncol);
    this.despair = new EmotionDespair({
      scene: api.scene,
      now: () => this.now,
      teammates: (f) => this.teammates(this.sideOf(f), f),
      looseSummons: (victim, x, y, r) => this.looseSummons(victim, x, y, r),
      raze: (victim, x, y) => this.razeNear(victim, x, y),
      harm: (by, victim, dmg) => this.harm(by, victim, dmg),
      tell: (a, b) => {
        if (this.duelOnline) api.broadcast(`emx-sorrow:${Math.round(a.x)}:${Math.round(a.y)}:${Math.round(b.x)}:${Math.round(b.y)}:${this.netSeq++}`);
      },
      land: (x, y) => { this.pfx.fizzle(x, y); this.pfx.spark(x, y, EMO.gloom, 6); },
      sound: (x) => Sfx.playAt('ghost-wail', x, { rate: 1.4, volume: 0.3 }),
    });
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private fx(owner: Owner): EmotionFx { return owner === 'player' ? this.pfx : this.nfx; }
  private col(owner: Owner): EmotionColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private focus(owner: Owner, name: 'despair' | 'elation' | 'fervour'): boolean {
    return this.api.hasFocus(owner, `conquest-${name}`);
  }
  private knights(owner: Owner): number {
    return this.focus(owner, 'fervour') ? FERVOUR_KNIGHTS : this.focus(owner, 'despair') ? DESPAIR_KNIGHTS
      : this.focus(owner, 'elation') ? ELATION_KNIGHTS : RILE_COUNT;
  }
  private depressMs(owner: Owner): number { return this.focus(owner, 'fervour') ? FERVOUR_DEPRESS_MS : DEPRESS_MS; }
  private chargeMs(owner: Owner): number { return this.focus(owner, 'elation') ? ELATION_CHARGE_MS : EUPHORIA_CHARGE_MS; }
  private bodyR(f: Fighter): number { return (f.body as Body | null)?.radius || 20; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private dist(ax: number, ay: number, bx: number, by: number): number { return Math.hypot(ax - bx, ay - by); }
  /**
   * A coordinate off the wire. A duel is seen mirrored by each side; a co-op party shares one
   * arena, so there it is already ours.
   */
  private mirrorX(x: number): number { return this.api.isInvasion ? x : this.api.width - x; }

  private isEmotion(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === EMOTION_ELEMENT_ID : this.api.npcElementId === EMOTION_ELEMENT_ID;
  }

  /**
   * Whether this sim decides what this side's kit does. An online opponent (or a co-op ally in the
   * npc slot of an Invasion) is simulated on its own machine: here it is drawn, nothing more.
   */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** Another machine is on the other end of a one-on-one bout. */
  private get duelOnline(): boolean { return this.api.isOnline && !this.api.isInvasion; }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearestTarget(owner: Owner, x: number, y: number, max = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bestD = max;
    for (const t of this.targetsOf(owner)) {
      const d = this.dist(x, y, t.x, t.y) - this.bodyR(t);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  /** The other duellist (or the nearest thing to fight): where a bot's aim goes. */
  private mainTarget(owner: Owner): Fighter | null {
    const f = this.fighter(owner);
    const main = owner === 'npc' ? this.api.player : null;
    if (main && this.alive(main)) return main;
    return this.nearestTarget(owner, f.x, f.y);
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline) this.api.broadcast(id);
  }

  private refund(owner: Owner, id: string): void {
    if (this.simulates(owner)) this.fighter(owner).resetCooldown(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.7): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  /** Every Emotion hit goes through here — and only on the sim that decides it. */
  private hit(owner: Owner, t: Fighter, dmg: number, opts?: DamageOpts): void {
    if (!this.simulates(owner) || dmg <= 0) return;
    const f = this.fighter(owner);
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: f, sourceX: f.x, sourceY: f.y, ...opts });
  }

  private segDist(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const k = len2 > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1) : 0;
    return Math.hypot(px - (ax + dx * k), py - (ay + dy * k));
  }

  private inCone(ax: number, ay: number, ang: number, half: number, len: number, t: Fighter): boolean {
    const dx = t.x - ax, dy = t.y - ay;
    const d = Math.hypot(dx, dy);
    const r = this.bodyR(t);
    if (d > len + r) return false;
    if (d < r) return true;
    const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - ang));
    return off <= half + Math.asin(Math.min(1, r / d)) * 0.6;
  }

  private clampToArena(p: Pt, pad = 16): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(p.x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(p.y, b.top + pad, b.bottom - pad) };
  }

  /** Holding the standard, winding up or mid-charge: nothing else may be cast. */
  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!(s.stance || s.charge || s.dash);
  }

  /**
   * Take a body's legs for a moment and move it ourselves. Never on a replica: its position is
   * somebody else's stream.
   */
  private drive(owner: Owner, vx: number, vy: number, ms: number): void {
    const f = this.fighter(owner);
    if (f.netGhost) return;
    const body = f.body as Body | null;
    if (!body) return;
    if (owner === 'player') this.api.setPlayerYankUntil(this.now + ms);
    else this.npcYankUntil = Math.max(this.npcYankUntil, this.now + ms);
    body.setVelocity(vx, vy);
  }

  // ── R+ — Total Despair ─────────────────────────────────────────────────────

  private sideOf(f: Fighter): Owner {
    const p = this.api.player;
    return f === p || p.bodySections.includes(f) || this.api.allies().includes(f) ? 'player' : 'npc';
  }

  /** Everybody fighting on `side` who can be struck, `except` left out. */
  private teammates(side: Owner, except: Fighter | null): Fighter[] {
    const list = side === 'player' ? [...this.api.player.bodies(), ...this.api.allies()] : this.api.enemies;
    return list.filter((f) => f !== except && this.alive(f) && !f.downed && !(f instanceof BodySection)
      && !isStrikeTarget(f) && this.api.isTargetable(f));
  }

  /** Whoever has driven this body to turn on its own, or null. Only on the machine that decides it. */
  private turnedBy(f: Fighter): Owner | null {
    if (Date.now() >= f.emotionDepressedUntil) return null;
    const by: Owner = this.depressedBy.get(f) ?? (this.sideOf(f) === 'player' ? 'npc' : 'player');
    if (!this.isEmotion(by) || !this.api.hasUpgrade(by, 'r')) return null;
    if (this.api.isInvasion) return this.authored.has(f) ? by : null;
    if (this.duelOnline && this.sideOf(f) !== 'player') return null;
    return by;
  }

  private looseSummons(victim: Owner, x: number, y: number, r: number): Pt[] {
    const bodies = this.teammates(victim, null);
    return this.api.summonsOf(victim, x, y, r).filter((p) => !bodies.some((b) => this.dist(b.x, b.y, p.x, p.y) < 10));
  }

  /** A sorrow has landed where a summon was; it may have walked on since. */
  private razeNear(victim: Owner, x: number, y: number): void {
    let best: Pt | null = null, bd = Infinity;
    for (const p of this.looseSummons(victim, x, y, 90)) {
      const d = this.dist(x, y, p.x, p.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    this.api.razeSummons(victim, best.x, best.y, 4);
    if (this.duelOnline && victim === 'player') this.api.broadcast(`emx-raze:${Math.round(best.x)}:${Math.round(best.y)}:${this.netSeq++}`);
  }

  /** A blow struck in despair. Online it lands on our own side, and here is where that is decided. */
  private harm(by: Owner, victim: Fighter, dmg: number): void {
    if (!this.duelOnline) { this.hit(by, victim, dmg); return; }
    victim.lastDamageOwner = by;
    victim.takeDamage(Math.max(1, Math.round(dmg)), { netApplied: true });
  }

  private updateDespair(dt: number): void {
    const wall = Date.now();
    for (const f of this.everyone()) {
      if (wall >= f.emotionDepressedUntil) { this.authored.delete(f); continue; }
      // This kit's own soldiers use what they are holding (`pickFoe`).
      if (this.isSoldier(f) || !this.alive(f)) continue;
      const by = this.turnedBy(f);
      if (by) this.despair.torment(f, this.sideOf(f), by, f === this.api.player || (f === this.api.npc && !this.api.isInvasion));
    }
    this.despair.update(dt);
  }

  /** The duel bot, in Total Despair: who it turns on instead of the player. */
  npcDespairTarget(): Fighter | null {
    const npc = this.api.npc;
    if (this.api.isOnline || this.api.isInvasion || !this.alive(npc) || !this.turnedBy(npc)) return null;
    return this.despair.botTarget(npc);
  }

  /** Invasion: a despairing husk sees only the nearest other husk. */
  huskDespairView(h: Fighter): Fighter[] | null {
    if (!h.emotionDepressedUntil || !this.turnedBy(h)) return null;
    const mate = this.despair.nearest(h);
    return mate ? [mate] : null;
  }

  // ── Troops ─────────────────────────────────────────────────────────────────

  private isSoldier(f: Fighter): boolean { return BOTH.some((o) => this.side(o).troops.some((tr) => tr.body === f)); }

  /** Who this soldier's blows land on. */
  private foesOf(tr: Troop): Fighter[] {
    return this.turnedBy(tr.body) ? this.teammates(tr.owner, tr.body) : this.targetsOf(tr.owner);
  }

  private strike(tr: Troop, t: Fighter, dmg: number, opts?: DamageOpts): void {
    const by = this.turnedBy(tr.body);
    if (by) this.harm(by, t, dmg);
    else this.hit(tr.owner, t, dmg, opts);
  }

  private stats(tr: Troop): TroopStats { return TROOP[tr.kind]; }
  private buffScale(tr: Troop): number { return tr.kind === 'barbarian' ? BARBARIAN_BUFF : 1; }
  private ecstatic(tr: Troop): boolean { return this.now < tr.ecstaticUntil; }
  private rising(tr: Troop): boolean { return this.now < tr.bornAt + RISE_MS; }

  /** True for a soldier's body: ArenaScene asks before deciding what a shot that touched it does. */
  ownsBody(f: Fighter): boolean { return f instanceof TroopBody; }

  private spawn(owner: Owner, kind: TroopKind, x: number, y: number, id?: number): Troop {
    const s = this.side(owner);
    const st = TROOP[kind];
    const at = this.clampToArena({ x, y });
    const tr: Troop = {
      id: id ?? s.nextId++, owner, kind, body: this.makeBody(owner, kind, at, st.hp), x: at.x, y: at.y, postX: at.x, postY: at.y,
      quarry: null, foe: null, facing: owner === 'player' ? 0 : Math.PI, march: Math.random() * 6,
      bornAt: this.now, nextAtkAt: this.now + RISE_MS, swingAt: 0, swingLanded: true,
      ecstaticUntil: 0, raged: false, drinkAt: 0, regenCarry: 0, rallied: false,
      netShots: 0, netSeenAt: this.now, netX: at.x, netY: at.y,
      specialAt: 0, whirlUntil: 0, whirlTickAt: 0, volley: null, mendUntil: 0, mendAt: 0, axeUntil: 0, casting: null,
      field: FIELD_HP, fieldDownUntil: 0, fieldHitAt: 0,
    };
    this.enlist(tr);
    // Over the cap: the oldest knight stands down for the newcomer.
    if (this.simulates(owner) && s.troops.length > TROOP_CAP) {
      const old = s.troops.find((o) => o.kind === 'knight' && o !== tr) ?? s.troops[0];
      if (old !== tr) this.removeTroop(old, true);
    }
    return tr;
  }

  private makeBody(owner: Owner, kind: TroopKind, at: Pt, maxHp: number): TroopBody {
    const body = new TroopBody(this.api.scene, at.x, at.y, kind, sideColor(owner), maxHp, TROOP[kind].r);
    // Online our own soldiers only lose what the other machine says it took from them — its
    // attacks are replayed here too, and without this every blow would land twice.
    body.netAuthoritativeDamage = owner === 'player' && this.duelOnline;
    return body;
  }

  /** Put a soldier's body on the field and the soldier on its side's roll. */
  private enlist(tr: Troop): void {
    const { body, owner } = tr;
    body.guard = (n) => this.guard(tr, n);
    body.onStruck = (lost) => this.onTroopStruck(tr, lost);
    // A co-op ally's soldier is on our side: drawn here, and never something we can hit.
    if (owner === 'npc' && !this.api.isInvasion) this.api.addEnemyBody(body);
    else this.api.player.bodySections.push(body);
    this.side(owner).troops.push(tr);
    this.fx(owner).rise(tr.x, tr.y, this.stats(tr).r * 1.4);
  }

  // ── E+ — the paladin's forcefield ──────────────────────────────────────────

  private fieldUp(tr: Troop): boolean { return tr.kind === 'paladin' && tr.field > 0 && this.now >= tr.fieldDownUntil && !this.rising(tr); }

  /** A hit on a soldier: any forcefield it is standing in takes it first. Returns what gets through. */
  private guard(tr: Troop, amount: number): number {
    if (!this.simulates(tr.owner) || amount <= 0) return amount;
    let left = amount;
    for (const p of this.side(tr.owner).troops) {
      if (left <= 0) break;
      if (!this.fieldUp(p) || this.dist(p.x, p.y, tr.x, tr.y) > FIELD_R) continue;
      const took = Math.min(p.field, left);
      p.field -= took;
      left -= took;
      p.fieldHitAt = this.now;
      if (p.field <= 0) {
        p.fieldDownUntil = this.now + FIELD_DOWN_MS;
        this.fx(p.owner).joy(p.x, p.y, FIELD_R * 0.5);
        this.sfx(p.owner, 'shield-break', p.x, 0.9, 0.8);
      } else this.sfx(p.owner, 'shield-absorb', p.x, 1.1, 0.35);
    }
    return left;
  }

  private tickField(tr: Troop, dt: number): void {
    if (tr.kind !== 'paladin') return;
    if (tr.field <= 0) {
      if (this.now < tr.fieldDownUntil) return;
      tr.field = FIELD_HP;
      this.sfx(tr.owner, 'shield-up', tr.x, 0.9, 0.6);
    } else if (this.now - tr.fieldHitAt >= FIELD_REST_MS) tr.field = Math.min(FIELD_HP, tr.field + FIELD_REGEN * dt);
  }

  // ── F+ — Undying Loyalty ───────────────────────────────────────────────────

  /** It died ecstatic: it goes down where it stood, and gets up when the ecstasy would have ended. */
  private fallLoyal(tr: Troop): void {
    const until = tr.ecstaticUntil, maxHp = tr.body.maxHp;
    this.removeTroop(tr, true);
    this.side(tr.owner).fallen.push({ tr, at: this.now, until, maxHp });
  }

  private updateFallen(owner: Owner): void {
    const s = this.side(owner);
    if (!s.fallen.length) return;
    if (!this.simulates(owner)) { s.fallen = s.fallen.filter((f) => this.now < f.until + 500); return; }
    for (const { tr, maxHp } of s.fallen.filter((f) => this.now >= f.until)) {
      tr.body = this.makeBody(owner, tr.kind, tr, maxHp);
      tr.body.hp = Math.max(1, Math.ceil(maxHp * LOYAL_HP));
      Object.assign(tr, {
        bornAt: this.now, nextAtkAt: this.now + RISE_MS, swingAt: 0, swingLanded: true, ecstaticUntil: 0, foe: null,
        raged: false, drinkAt: 0, whirlUntil: 0, volley: null, mendUntil: 0, axeUntil: 0, casting: null, field: 0, fieldDownUntil: this.now + FIELD_DOWN_MS,
      });
      this.enlist(tr);
      this.fx(owner).joy(tr.x, tr.y, this.stats(tr).r * 1.3);
      this.sfx(owner, 'holy-chord', tr.x, 1.6, 0.4);
    }
    s.fallen = s.fallen.filter((f) => this.now < f.until);
  }

  // ── Click+ — Commandeering ─────────────────────────────────────────────────

  private canSpecial(tr: Troop): boolean {
    return this.now >= tr.specialAt && !this.rising(tr) && !(tr.drinkAt && !tr.raged) && !this.turnedBy(tr.body);
  }

  /** The buffs on a soldier, as a multiple of its plain blow: its special carries them too. */
  private might(tr: Troop): number { return this.troopDmg(tr) / this.stats(tr).dmg; }

  /** The right click while a squad is held: everyone in it who is ready does what its kind does. */
  doSpecials(owner: Owner, squad: Troop[], x: number, y: number): number {
    let foe: Fighter | null = null, bd = SPECIAL_SNAP;
    for (const t of this.targetsOf(owner)) {
      const d = this.dist(x, y, t.x, t.y) - this.bodyR(t);
      if (d < bd) { bd = d; foe = t; }
    }
    let n = 0;
    for (const tr of squad) if (this.canSpecial(tr)) { this.special(tr, { foe, x, y }); n++; }
    return n;
  }

  private aimPt(a: Aim): Pt { return a.foe && this.alive(a.foe) ? a.foe : a; }

  private special(tr: Troop, to: Aim): void {
    const { now } = this;
    tr.specialAt = now + SPECIAL_CD[tr.kind];
    const at = this.aimPt(to);
    const ang = Math.atan2(at.y - tr.y, at.x - tr.x);
    switch (tr.kind) {
      case 'knight':
        tr.whirlUntil = now + WHIRL_MS;
        tr.whirlTickAt = now;
        this.sfx(tr.owner, 'whoosh', tr.x, 1.2, 0.5);
        break;
      case 'archer':
        tr.volley = { left: VOLLEY_SHOTS, nextAt: now, to };
        break;
      case 'barbarian': {
        tr.facing = ang;
        tr.axeUntil = now + (AXE_RANGE / AXE_SPEED) * 1000;
        tr.swingAt = now;
        tr.swingLanded = true;
        this.axes.push({ x: tr.x, y: tr.y - 6, ang, left: AXE_RANGE, owner: tr.owner, dmg: AXE_DMG * this.might(tr), struck: new Set(), live: true });
        this.sfx(tr.owner, 'flail-swing', tr.x, 0.6, 0.9);
        this.relay(tr.owner, `emx-axe:${Math.round(tr.x)}:${Math.round(tr.y)}:${Math.round(ang * 100)}:${this.netSeq++}`);
        break;
      }
      case 'paladin':
        tr.mendUntil = now + MEND_MS;
        tr.mendAt = now;
        this.sfx(tr.owner, 'holy-chord', tr.x, 1, 0.6);
        break;
      case 'mage':
        tr.facing = ang;
        tr.casting = { at: now, to };
        this.sfx(tr.owner, 'incantation', tr.x, 1, 0.7);
        break;
    }
  }

  private tickSpecial(tr: Troop): void {
    const { now } = this;
    if (now < tr.whirlUntil && now >= tr.whirlTickAt) {
      tr.whirlTickAt = now + WHIRL_TICK_MS;
      for (const t of this.foesOf(tr)) {
        if (this.dist(tr.x, tr.y, t.x, t.y) - this.bodyR(t) <= WHIRL_R) this.strike(tr, t, WHIRL_DMG * this.might(tr), { aoe: true });
      }
      this.sfx(tr.owner, 'slash', tr.x, 1.6, 0.16);
    }
    const v = tr.volley;
    if (v && now >= v.nextAt) {
      const at = this.aimPt(v.to);
      tr.facing = Math.atan2(at.y - tr.y, at.x - tr.x);
      this.loose(tr, tr.facing + (Math.random() * 2 - 1) * VOLLEY_SPREAD, true, VOLLEY_DMG * this.might(tr));
      tr.swingAt = now - ARCHER_DRAW_MS * 0.6;
      tr.netShots = (tr.netShots + 1) % 100;
      v.nextAt = now + VOLLEY_EVERY_MS;
      if (--v.left <= 0) tr.volley = null;
    }
    if (now < tr.mendUntil && now >= tr.mendAt) {
      tr.mendAt = now + MEND_TICK_MS;
      for (const o of this.side(tr.owner).troops) {
        if (o === tr || o.body.hp >= o.body.maxHp || !this.alive(o.body) || this.dist(tr.x, tr.y, o.x, o.y) > MEND_R) continue;
        o.body.hp = Math.min(o.body.maxHp, o.body.hp + MEND_TROOP);
      }
      const f = this.fighter(tr.owner);
      if (this.alive(f) && f.hp < f.maxHp && this.dist(tr.x, tr.y, f.x, f.y) <= MEND_R) f.heal(MEND_COMMANDER);
    }
    const c = tr.casting;
    if (c && now - c.at >= METEOR_CAST_MS) {
      tr.casting = null;
      const aim = this.aimPt(c.to);
      const d = Math.min(METEOR_REACH, this.dist(tr.x, tr.y, aim.x, aim.y)), a = Math.atan2(aim.y - tr.y, aim.x - tr.x);
      const mid = { x: tr.x + Math.cos(a) * d, y: tr.y + Math.sin(a) * d };
      const row: string[] = [];
      for (let i = 0; i < METEORS; i++) {
        // The first is on the mark; the rest fall round it.
        const oa = Math.random() * Math.PI * 2, od = i ? Math.sqrt(Math.random()) * METEOR_SCATTER : 0;
        const p = this.clampToArena({ x: mid.x + Math.cos(oa) * od, y: mid.y + Math.sin(oa) * od });
        this.meteors.push({ x: p.x, y: p.y, at: now + i * METEOR_EVERY_MS, owner: tr.owner, dmg: METEOR_DMG * this.might(tr), seed: i * 3.7 + 1, live: true });
        row.push(`${Math.round(p.x)},${Math.round(p.y)},${i * METEOR_EVERY_MS}`);
      }
      this.relay(tr.owner, `emx-met:${this.netSeq++}:${row.join(';')}`);
    }
  }

  private tickSpecialShots(dt: number): void {
    const b = this.api.bounds;
    this.axes = this.axes.filter((a) => {
      const step = Math.min(a.left, AXE_SPEED * dt);
      const px = a.x, py = a.y;
      a.x += Math.cos(a.ang) * step;
      a.y += Math.sin(a.ang) * step;
      a.left -= step;
      for (const t of this.targetsOf(a.owner)) {
        if (a.struck.has(t) || this.segDist(px, py, a.x, a.y, t.x, t.y) > this.bodyR(t) + AXE_R) continue;
        a.struck.add(t);
        this.fx(a.owner).spark(t.x, t.y, EMO.steel, 9);
        if (!a.live) continue;
        this.hit(a.owner, t, a.dmg);
        this.sfx(a.owner, 'slash', t.x, 0.7, 0.8);
      }
      if (a.left > 0 && b.contains(a.x, a.y)) return true;
      this.fx(a.owner).spark(a.x, a.y, EMO.timber, 6);
      return false;
    });
    this.meteors = this.meteors.filter((m) => {
      if (this.now < m.at + METEOR_FALL_MS) return true;
      const r = splashOf(this.fighter(m.owner), METEOR_R);
      this.fx(m.owner).slam(m.x, m.y, r);
      this.sfx(m.owner, 'meteor', m.x, 1.2, 0.45);
      if (m.live) for (const t of this.targetsOf(m.owner)) {
        if (this.dist(m.x, m.y, t.x, t.y) - this.bodyR(t) <= r) this.hit(m.owner, t, m.dmg, { aoe: true });
      }
      return false;
    });
  }

  private onTroopStruck(tr: Troop, lost: number): void {
    this.fx(tr.owner).spark(tr.x, tr.y - 6, this.col(tr.owner)(EMO.steel), 3);
    // The other machine owns this soldier: tell it what we just took off it.
    if (tr.owner === 'npc' && this.duelOnline) this.api.broadcast(`emx-hit:${tr.id}:${Math.round(lost)}:${this.netSeq++}`);
  }

  private removeTroop(tr: Troop, loud: boolean): void {
    const s = this.side(tr.owner);
    const i = s.troops.indexOf(tr);
    if (i < 0) return;
    s.troops.splice(i, 1);
    if (s.drag === tr) s.drag = null;
    if (tr.owner === 'npc') this.api.removeEnemyBody(tr.body);
    else {
      const p = this.api.player;
      if (p) p.bodySections = p.bodySections.filter((b) => b !== tr.body);
    }
    if (loud) {
      this.fx(tr.owner).fall(tr.x, tr.y, sideColor(tr.owner), this.stats(tr).r);
      this.sfx(tr.owner, 'clang', tr.x, tr.kind === 'barbarian' || tr.kind === 'paladin' ? 0.7 : 1.3, 0.45);
    }
    if (tr.body.active) tr.body.destroy();
  }

  private clearTroops(owner: Owner): void {
    for (const tr of [...this.side(owner).troops]) this.removeTroop(tr, false);
  }

  private makeEcstatic(tr: Troop): void {
    const k = this.buffScale(tr);
    const was = this.ecstatic(tr);
    tr.ecstaticUntil = this.now + ECSTASY_MS;
    const cap = tr.body.maxHp + ECSTASY_HP * k;
    tr.body.hp = Math.max(tr.body.hp, Math.min(cap, tr.body.hp + ECSTASY_HP * k));
    if (!was) this.fx(tr.owner).joy(tr.x, tr.y - 4, this.stats(tr).r);
  }

  private troopSpeed(tr: Troop): number {
    let v = this.stats(tr).speed * tr.body.emotionSlowMult();
    if (this.ecstatic(tr)) v *= 1 + ECSTASY_SPEED * this.buffScale(tr);
    if (this.now < tr.whirlUntil) v *= WHIRL_SPEED;
    return v;
  }

  private troopAtkMs(tr: Troop): number {
    let haste = 1;
    if (this.ecstatic(tr)) haste *= 1 + ECSTASY_HASTE * this.buffScale(tr);
    if (tr.raged) haste *= 1 + RAGE_HASTE;
    return this.stats(tr).atkMs / haste;
  }

  private troopDmg(tr: Troop): number {
    return this.stats(tr).dmg * (tr.rallied ? 1 + RALLY_DMG * this.buffScale(tr) : 1) * graftDamageMult(tr);
  }

  /** Who this soldier should be fighting: whoever it was sent at, else whoever wanders near its post. */
  private pickFoe(tr: Troop): Fighter | null {
    // Total Despair: whoever of its own is nearest, orders or no orders.
    if (this.turnedBy(tr.body)) return this.despair.nearest(tr.body, Infinity);
    if (tr.quarry) {
      if (this.alive(tr.quarry) && this.api.isTargetable(tr.quarry)) return tr.quarry;
      // Its quarry is gone: where it stands now is its new post.
      tr.quarry = null;
      tr.postX = tr.x;
      tr.postY = tr.y;
    }
    const st = this.stats(tr);
    let best: Fighter | null = null;
    let bestD = Infinity;
    for (const t of this.targetsOf(tr.owner)) {
      const fromPost = this.dist(tr.postX, tr.postY, t.x, t.y) - this.bodyR(t);
      if (fromPost > st.aggro + (t === tr.foe ? LEASH_EXTRA : 0)) continue;
      const d = this.dist(tr.x, tr.y, t.x, t.y);
      if (d < bestD) { bestD = d; best = t; }
    }
    return best;
  }

  private tickTroop(tr: Troop, dt: number): void {
    const st = this.stats(tr);
    const now = this.now;
    const s = this.side(tr.owner);
    const f = this.fighter(tr.owner);

    // Under the grand standard?
    tr.rallied = !!s.stance && this.alive(f) && this.dist(f.x, f.y, tr.x, tr.y) <= RALLY_R;
    tr.body.takenMult = tr.rallied ? Math.max(0.1, 1 - RALLY_GUARD * this.buffScale(tr)) : 1;

    // Ecstasy wearing off takes the borrowed health with it.
    if (tr.ecstaticUntil && now >= tr.ecstaticUntil) {
      tr.ecstaticUntil = 0;
      tr.body.hp = Math.min(tr.body.hp, tr.body.maxHp);
    }
    // The barbarian's potion.
    if (tr.kind === 'barbarian' && !tr.raged && !tr.drinkAt && tr.body.hp <= tr.body.maxHp * RAGE_AT) {
      tr.drinkAt = now;
      this.sfx(tr.owner, 'potion-drink', tr.x, 0.9, 0.8);
    }
    if (tr.drinkAt && !tr.raged && now - tr.drinkAt >= RAGE_DRINK_MS) {
      tr.raged = true;
      this.fx(tr.owner).rage(tr.x, tr.y, st.r);
      this.sfx(tr.owner, 'roar', tr.x, 1.1, 0.8);
    }
    if (tr.raged && tr.body.hp < tr.body.maxHp) {
      tr.regenCarry += RAGE_REGEN * dt;
      const whole = Math.floor(tr.regenCarry);
      if (whole > 0) { tr.regenCarry -= whole; tr.body.hp = Math.min(tr.body.maxHp, tr.body.hp + whole); }
    }

    if (this.rising(tr)) return;
    const drinking = tr.drinkAt > 0 && !tr.raged;
    const foe = drinking ? null : this.pickFoe(tr);
    tr.foe = foe;

    this.tickSpecial(tr);
    const ranged = tr.kind === 'archer' || tr.kind === 'mage';
    const whirling = now < tr.whirlUntil;
    // Hands full: the special is the attack.
    const engaged = whirling || !!tr.volley || !!tr.casting || now < tr.axeUntil;

    // A blow already on its way lands (or misses) whatever else happens.
    if (!tr.swingLanded && tr.swingAt && now - tr.swingAt >= (ranged ? ARCHER_DRAW_MS : SWING_HIT_MS)) {
      tr.swingLanded = true;
      this.landBlow(tr);
    }

    let destX = tr.postX, destY = tr.postY;
    let stop = 3;
    if (foe) {
      const d = this.dist(tr.x, tr.y, foe.x, foe.y);
      const gap = this.bodyR(foe) + st.r;
      tr.facing = Math.atan2(foe.y - tr.y, foe.x - tr.x);
      const inReach = d <= gap + st.reach;
      destX = foe.x; destY = foe.y;
      stop = ranged ? st.reach * 0.86 + gap : gap + st.reach * 0.5;
      if (inReach && !engaged && now >= tr.nextAtkAt && tr.swingLanded) {
        tr.swingAt = now;
        tr.swingLanded = false;
        tr.nextAtkAt = now + this.troopAtkMs(tr);
        tr.netShots = (tr.netShots + 1) % 100;
      }
    }
    // An archer plants its feet to draw.
    const rooted = drinking || !!tr.volley || !!tr.casting || (ranged && !tr.swingLanded);
    const dd = this.dist(tr.x, tr.y, destX, destY);
    if (!rooted && dd > stop) {
      const step = Math.min(dd - stop, this.troopSpeed(tr) * dt);
      const a = Math.atan2(destY - tr.y, destX - tr.x);
      tr.x += Math.cos(a) * step;
      tr.y += Math.sin(a) * step;
      tr.march += dt * (7 + this.troopSpeed(tr) * 0.05);
      if (!foe) tr.facing = a;
    }
  }

  /** The moment a swing connects, or an arrow leaves the string. */
  private landBlow(tr: Troop): void {
    const st = this.stats(tr);
    if (tr.kind === 'archer' || tr.kind === 'mage') {
      const a = tr.foe && this.alive(tr.foe) ? Math.atan2(tr.foe.y - tr.y, tr.foe.x - tr.x) : tr.facing;
      this.loose(tr, a, true);
      return;
    }
    this.sfx(tr.owner, tr.kind === 'barbarian' || tr.kind === 'paladin' ? 'flail-swing' : 'slash', tr.x, tr.kind === 'barbarian' ? 0.8 : tr.kind === 'paladin' ? 0.65 : 1.35, 0.3);
    // "They slash nearby enemies": the cut takes everybody inside its arc, not just the one it chose.
    const reach = st.r + st.reach + 8;
    for (const t of this.foesOf(tr)) {
      const d = this.dist(tr.x, tr.y, t.x, t.y) - this.bodyR(t);
      if (d > reach) continue;
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - tr.y, t.x - tr.x) - tr.facing));
      if (d > 2 && off > 1.25) continue;
      this.strike(tr, t, this.troopDmg(tr));
    }
  }

  private loose(tr: Troop, ang: number, live: boolean, dmg = this.troopDmg(tr)): void {
    const r = this.stats(tr).r, ember = tr.kind === 'mage', v = ember ? EMBER_SPEED : ARROW_SPEED;
    this.arrows.push({
      x: tr.x + Math.cos(ang) * (r + 6), y: tr.y + Math.sin(ang) * (r + 6) - 2,
      vx: Math.cos(ang) * v, vy: Math.sin(ang) * v,
      owner: tr.owner, dmg, until: this.now + (ember ? EMBER_LIFE_MS : ARROW_LIFE_MS), live,
      ember, turned: live ? this.turnedBy(tr.body) : null, from: tr.body,
    });
    this.sfx(tr.owner, ember ? 'fireball' : 'crossbow', tr.x, 1.5, 0.3);
  }

  private tickArrows(dt: number): void {
    if (!this.arrows.length) return;
    const b = this.api.bounds;
    this.arrows = this.arrows.filter((a) => {
      const px = a.x, py = a.y;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (this.now >= a.until || !b.contains(a.x, a.y)) return false;
      for (const t of a.turned ? this.teammates(a.owner, a.from) : this.targetsOf(a.owner)) {
        if (this.segDist(px, py, a.x, a.y, t.x, t.y) > this.bodyR(t) + 4) continue;
        if (a.live) { if (a.turned) this.harm(a.turned, t, a.dmg); else this.hit(a.owner, t, a.dmg); }
        this.fx(a.owner).spark(a.x, a.y, a.ember ? EMO.ember : this.col(a.owner)(EMO.parchment), a.ember ? 7 : 3);
        return false;
      }
      return true;
    });
  }

  /** Keep a rank from standing in one spot, and everybody on the floor. */
  private separate(owner: Owner): void {
    const list = this.side(owner).troops;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const want = this.stats(a).r + this.stats(b).r + 2;
        let dx = b.x - a.x, dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= want) continue;
        if (d < 0.01) { dx = Math.cos(i * 2.4 + j); dy = Math.sin(i * 2.4 + j); d = 1; }
        const push = (want - d) / 2;
        a.x -= (dx / d) * push; a.y -= (dy / d) * push;
        b.x += (dx / d) * push; b.y += (dy / d) * push;
      }
    }
    for (const tr of list) {
      const p = this.clampToArena(tr, this.stats(tr).r + 4);
      tr.x = p.x; tr.y = p.y;
    }
  }

  /** The other side's shots, against the player's soldiers (the npc's are in the arena's own enemy group). */
  private tickIncomingShots(): void {
    const mine = this.sides.player.troops;
    if (!mine.length) return;
    for (const obj of this.api.projectiles?.getChildren?.() ?? []) {
      const p = obj as Projectile;
      if (!p.active || p.isFromPlayer || p.isHeal) continue;
      for (const tr of mine) {
        if (!this.alive(tr.body) || this.dist(p.x, p.y, tr.x, tr.y) > this.stats(tr).r + 8) continue;
        tr.body.lastDamageOwner = 'npc';
        tr.body.takeDamage(Math.max(1, p.damage));
        p.setActive(false).setVisible(false);
        (p.body as Body | null)?.stop();
        break;
      }
    }
  }

  private updateTroops(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const sim = this.simulates(owner);
    for (const tr of [...s.troops]) {
      if (sim) {
        if (!this.alive(tr.body)) {
          // Undying Loyalty: down, not dead, so nobody holds a funeral for it either.
          if (this.ecstatic(tr) && this.api.hasUpgrade(owner, 'f')) { this.fallLoyal(tr); continue; }
          this.removeTroop(tr, true);
          if (this.focus(owner, 'fervour')) {
            for (const o of s.troops) {
              if (this.alive(o.body) && !this.rising(o) && this.dist(tr.x, tr.y, o.x, o.y) <= FERVOUR_R) this.makeEcstatic(o);
            }
          }
          continue;
        }
        this.tickField(tr, dt);
        this.tickTroop(tr, dt);
      } else {
        // A replica: glide to where its owner last said it was. Struck down here, it stays down
        // out of sight until the owner agrees.
        const k = Math.min(1, dt * 14);
        if (this.dist(tr.x, tr.y, tr.netX, tr.netY) > 0.5) tr.march += dt * 9;
        tr.x += (tr.netX - tr.x) * k;
        tr.y += (tr.netY - tr.y) * k;
        if (this.now - tr.netSeenAt > 2500) { this.removeTroop(tr, false); continue; }
      }
    }
    if (sim) this.separate(owner);
    for (const tr of s.troops) {
      if (tr.body.active) tr.body.place(tr.x, tr.y);
      // String (or anything else) may have rewritten the list: a living soldier is always on it.
      if (owner === 'player' && tr.body.active && !this.api.player.bodySections.includes(tr.body)) {
        this.api.player.bodySections.push(tr.body);
      }
    }
  }

  // ── Click — Stab ───────────────────────────────────────────────────────────

  doStab(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (this.busy(owner)) { this.refund(owner, EMOTION_ID.stab); return; }
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.stab = { at: this.now, ang };
    this.fx(owner).thrust(f.x, f.y, ang, STAB_REACH, s.nextId * 7.3 + this.now * 0.001);
    const av = this.avatar(owner);
    if (av instanceof EmotionAvatar) av.hidePike(STAB_MS);
    av?.play('punch', ang);
    this.sfx(owner, 'stab', f.x, 1.05, 0.6);
    const ex = f.x + Math.cos(ang) * STAB_REACH, ey = f.y + Math.sin(ang) * STAB_REACH;
    for (const t of this.targetsOf(owner)) {
      if (this.segDist(f.x, f.y, ex, ey, t.x, t.y) > this.bodyR(t) + STAB_W) continue;
      this.hit(owner, t, this.focus(owner, 'fervour') ? FERVOUR_STAB_DMG : STAB_DMG);
      const wall = Date.now();
      if (this.focus(owner, 'despair') && this.simulates(owner) && this.alive(t) && !t.unstoppable && t.emotionDepressedUntil > wall) {
        t.emotionDepressedUntil = Math.max(t.emotionDepressedUntil, Math.min(wall + DEPRESS_MS, t.emotionDepressedUntil + DESPAIR_STAB_MS));
      }
    }
  }

  // ── E — Rile ───────────────────────────────────────────────────────────────

  doRile(owner: Owner): void {
    const s = this.side(owner);
    if (this.busy(owner)) { this.refund(owner, EMOTION_ID.rile); return; }
    const f = this.fighter(owner);
    s.rile = { at: this.now, done: false };
    this.avatar(owner)?.play('raise');
    this.fx(owner).call(f.x, f.y, RILE_RING + 34);
    this.sfx(owner, 'whoosh', f.x, 0.8, 0.6);
    this.sfx(owner, 'train-horn', f.x, 1.5, 0.35);
  }

  /** Who answers the flag, from one end of the rank to the other. Militarize trades a knight for two archers and a paladin. */
  private levy(owner: Owner): TroopKind[] {
    const knights = this.knights(owner);
    if (!this.api.hasUpgrade(owner, 'e')) return Array<TroopKind>(knights).fill('knight');
    const left = Math.ceil((knights - 1) / 2), right = knights - 1 - left;
    const k = (n: number): TroopKind[] => Array<TroopKind>(n).fill('knight');
    return ['archer', ...k(left), 'paladin', ...k(right), 'archer'];
  }

  private updateRile(owner: Owner): void {
    const s = this.side(owner);
    const r = s.rile;
    if (!r) return;
    if (!r.done && this.now - r.at >= RILE_WAVE_MS) {
      r.done = true;
      // Replicas get their knights from the owner's snapshot.
      if (this.simulates(owner)) {
        const f = this.fighter(owner);
        const t = this.mainTarget(owner);
        const toward = t ? Math.atan2(t.y - f.y, t.x - f.x) : (owner === 'player' ? 0 : Math.PI);
        const levy = this.levy(owner);
        for (let i = 0; i < levy.length; i++) {
          const a = toward + (i - (levy.length - 1) / 2) * 0.95;
          this.spawn(owner, levy[i], f.x + Math.cos(a) * RILE_RING, f.y + Math.sin(a) * RILE_RING);
        }
        this.sfx(owner, 'stone-rise', f.x, 1.2, 0.6);
      }
    }
    if (this.now - r.at > RILE_WAVE_MS + 200) s.rile = null;
  }

  // ── R — Depress ────────────────────────────────────────────────────────────

  doDepress(owner: Owner, tx: number, ty: number): void {
    if (this.busy(owner)) { this.refund(owner, EMOTION_ID.depress); return; }
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.fx(owner).coldBlast(f.x, f.y, ang, DEPRESS_HALF, DEPRESS_LEN);
    const av = this.avatar(owner);
    if (av instanceof EmotionAvatar) av.flareCape();
    av?.play('sweep', ang);
    this.sfx(owner, 'gust', f.x, 0.75, 0.7);
    this.sfx(owner, 'rain', f.x, 1.2, 0.35);
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (!this.inCone(f.x, f.y, ang, DEPRESS_HALF, DEPRESS_LEN, t)) continue;
      this.hit(owner, t, DEPRESS_DMG);
      this.depress(owner, t);
    }
  }

  private depress(owner: Owner, t: Fighter): void {
    if (!this.alive(t) || t.unstoppable) return;
    t.emotionDepressedUntil = Math.max(t.emotionDepressedUntil, Date.now() + this.depressMs(owner));
    this.depressedBy.set(t, owner);
    this.authored.add(t);
    // The other machine runs that soldier: it has to know.
    const theirs = this.duelOnline && owner === 'player' ? this.sides.npc.troops.find((tr) => tr.body === t) : null;
    if (theirs) this.api.broadcast(`emx-dep:${theirs.id}:${this.depressMs(owner)}:${this.netSeq++}`);
    this.fx(owner).gloom(t.x, t.y);
    this.sfx(owner, 'status-debuff', t.x, 0.8, 0.5);
  }

  /** Every body in play that could be crying. */
  private everyone(): Fighter[] {
    const out: Fighter[] = [];
    const add = (f: Fighter | null | undefined): void => { if (f && f.active && !out.includes(f)) out.push(f); };
    add(this.api.player);
    add(this.api.npc);
    for (const f of this.api.enemies) add(f);
    for (const o of BOTH) for (const tr of this.side(o).troops) add(tr.body);
    return out;
  }

  /**
   * What the kit does to incoming damage, rewritten from scratch each frame: less for whoever is
   * holding the standard, more for whoever is crying in front of a healthier Emotion.
   */
  private updateWeights(): void {
    for (const f of this.weighed) if (f.active) f.conquestIncomingMult = 1;
    this.weighed.clear();
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (this.isEmotion(owner) && this.alive(f) && this.side(owner).stance) {
        f.conquestIncomingMult = STANCE_TAKEN;
        this.weighed.add(f);
      }
    }
    const wall = Date.now();
    for (const t of this.everyone()) {
      if (wall >= t.emotionDepressedUntil) { this.depressedBy.delete(t); continue; }
      // A status that arrived over the wire has no author on this machine: it is the other side's.
      let by = this.depressedBy.get(t);
      if (!by) {
        by = t === this.api.player || this.api.player.bodySections.includes(t) ? 'npc' : 'player';
        this.depressedBy.set(t, by);
      }
      const src = this.fighter(by);
      if (!this.isEmotion(by) || !this.alive(src) || t.maxHp <= 0 || src.maxHp <= 0) continue;
      const edge = Phaser.Math.Clamp(src.hp / src.maxHp - Math.min(1, t.hp / t.maxHp), 0, 1);
      if (edge <= 0) continue;
      t.conquestIncomingMult *= 1 + (this.focus(by, 'despair') ? DESPAIR_AMP : DEPRESS_AMP) * edge;
      this.weighed.add(t);
    }
  }

  /** A crying shooter's shots give up early. */
  private updateShots(): void {
    const wall = Date.now();
    const anyone = this.everyone().some((f) => wall < f.emotionDepressedUntil);
    if (!anyone && !this.shots.size) return;
    const kids = (this.api.projectiles?.getChildren?.() ?? []) as Projectile[];
    for (const p of kids) {
      if (!p.active) { this.shots.delete(p); continue; }
      let dies = this.shots.get(p);
      if (dies === undefined) {
        // First sight of it: whoever on its side is standing where it left from fired it.
        const pool = p.isFromPlayer ? [this.api.player] : [this.api.npc, ...this.api.enemies];
        let shooter: Fighter | null = null;
        let best = SHOOTER_NEAR;
        for (const f of pool) {
          if (!this.alive(f) || f instanceof TroopBody) continue;
          const d = this.dist(p.x, p.y, f.x, f.y);
          if (d < best) { best = d; shooter = f; }
        }
        dies = shooter && wall < shooter.emotionDepressedUntil && !p.isHeal ? this.now + DEPRESS_SHOT_MS : 0;
        this.shots.set(p, dies);
      }
      if (dies > 0 && this.now >= dies) {
        this.pfx.fizzle(p.x, p.y);
        p.setActive(false).setVisible(false);
        (p.body as Body | null)?.stop();
        this.shots.delete(p);
      }
    }
    if (this.shots.size > 400) this.shots.clear();
  }

  // ── F — Euphoria ───────────────────────────────────────────────────────────

  doEuphoria(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (this.busy(owner)) { this.refund(owner, EMOTION_ID.euphoria); return; }
    const f = this.fighter(owner);
    s.charge = { at: this.now, ang: Math.atan2(ty - f.y, tx - f.x) };
    this.sfx(owner, 'beam-charge', f.x, 1.2, 0.6);
  }

  private updateEuphoria(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const c = s.charge;
    if (c) {
      // The aim follows until the moment it goes.
      if (owner === 'player') c.ang = Math.atan2(s.aimY - f.y, s.aimX - f.x);
      else if (this.simulates(owner)) {
        const t = this.mainTarget(owner);
        if (t) c.ang = Math.atan2(t.y - f.y, t.x - f.x);
      }
      if (this.now - c.at >= this.chargeMs(owner)) {
        s.charge = null;
        s.dash = { at: this.now, ang: c.ang, fromX: f.x, fromY: f.y, lastX: f.x, lastY: f.y, struck: new Set() };
        const v = (EUPHORIA_LEN / EUPHORIA_DASH_MS) * 1000;
        this.drive(owner, Math.cos(c.ang) * v, Math.sin(c.ang) * v, EUPHORIA_DASH_MS);
        this.avatar(owner)?.play('dash', c.ang);
        this.sfx(owner, 'dash', f.x, 0.9, 0.8);
        this.sfx(owner, 'holy-chord', f.x, 1.5, 0.4);
        // The army feels it.
        if (this.simulates(owner)) {
          for (const tr of s.troops) {
            if (this.dist(f.x, f.y, tr.x, tr.y) <= ECSTASY_R && !this.rising(tr)) this.makeEcstatic(tr);
          }
        }
      }
    }
    const d = s.dash;
    if (!d) return;
    for (const t of this.targetsOf(owner)) {
      if (d.struck.has(t)) continue;
      if (this.segDist(d.lastX, d.lastY, f.x, f.y, t.x, t.y) > this.bodyR(t) + EUPHORIA_W) continue;
      d.struck.add(t);
      this.hit(owner, t, this.focus(owner, 'elation') ? ELATION_DMG : EUPHORIA_DMG);
      this.fx(owner).spark(t.x, t.y, EMO.joy, 7);
      if (this.simulates(owner)) this.sfx(owner, 'stab', t.x, 0.8, 0.8);
    }
    d.lastX = f.x;
    d.lastY = f.y;
    if (this.now - d.at >= EUPHORIA_DASH_MS) {
      s.dash = null;
      if (this.focus(owner, 'elation')) {
        s.chain = d.struck.size ? s.chain + 1 : 0;
        if (s.chain >= ELATION_CHAIN) s.chain = 0;
        else if (s.chain) f.resetCooldown(EMOTION_ID.euphoria);
      }
      this.fx(owner).dashTrail(d.fromX, d.fromY, f.x, f.y);
      if (!f.netGhost) (f.body as Body | null)?.setVelocity(0, 0);
    }
  }

  // ── Q — Maximum Nationalism ────────────────────────────────────────────────

  doNationalism(owner: Owner): void {
    const s = this.side(owner);
    if (this.busy(owner)) { this.refund(owner, EMOTION_ID.nationalism); return; }
    const f = this.fighter(owner);
    s.stance = { since: this.now };
    s.picks = [];
    if (owner === 'player' && this.api.hasUpgrade(owner, 'q')) {
      this.roll?.destroy();
      this.roll = new MusterRoll(this.api.scene, this.pcol, s.picks, (ok) => Sfx.play(ok ? 'ui-equip' : 'ui-denied'));
    }
    this.avatar(owner)?.play('raise');
    this.fx(owner).call(f.x, f.y, RALLY_R);
    this.sfx(owner, 'holy-chord', f.x, 0.8, 0.8);
    this.sfx(owner, 'train-horn', f.x, 1.1, 0.4);
  }

  /** The recast: the standard goes into the floor. */
  private slam(owner: Owner, at?: Pt, calling?: TroopKind[]): void {
    const s = this.side(owner);
    if (!s.stance) return;
    const f = this.fighter(owner);
    const x = at?.x ?? f.x, y = at?.y ?? f.y;
    s.stance = null;
    this.finishMuster(owner);
    // Rule Elantia!: whoever was paid for. Nobody chosen: the usual six.
    const list = calling ?? (s.picks.length ? [...s.picks] : MUSTER);
    s.picks = [];
    if (owner === 'player') this.closeRoll();
    s.planted = { x, y: y + 14, at: this.now, called: 0, seed: Math.random() * 99, list };
    this.avatar(owner)?.play('slam');
    const slamR = splashOf(f, SLAM_R);
    this.fx(owner).slam(x, y + 14, slamR);
    this.sfx(owner, 'stone-slam', x, 0.8, 1);
    this.sfx(owner, 'quake', x, 1, 0.7);
    this.api.scene.cameras?.main?.shake(180, 0.006);
    for (const t of this.targetsOf(owner)) {
      if (this.dist(x, y, t.x, t.y) - this.bodyR(t) <= slamR) this.hit(owner, t, SLAM_DMG, { aoe: true });
    }
    this.relay(owner, `emx-slam:${Math.round(x)}:${Math.round(y)}:${this.netSeq++}:${list.length}`);
  }

  private closeRoll(): void { this.roll?.destroy(); this.roll = null; }

  private musterEvery(list: TroopKind[]): number { return Math.min(MUSTER_EVERY_MS, MUSTER_TOTAL_MS / list.length); }

  /** A standard already in the floor hands over whoever it still owed before a new one goes in. */
  private finishMuster(owner: Owner): void {
    const s = this.side(owner);
    const p = s.planted;
    if (!p) return;
    if (this.simulates(owner)) while (p.called < p.list.length) this.muster(owner);
    s.planted = null;
  }

  private muster(owner: Owner): void {
    const p = this.side(owner).planted;
    if (!p) return;
    const i = p.called++;
    if (!this.simulates(owner)) return;
    const a = -Math.PI / 2 + (i / p.list.length) * Math.PI * 2;
    const kind = p.list[i], big = kind === 'barbarian' || kind === 'paladin';
    this.spawn(owner, kind, p.x + Math.cos(a) * MUSTER_RING, p.y - 8 + Math.sin(a) * MUSTER_RING * 0.7);
    this.sfx(owner, kind === 'barbarian' ? 'roar' : 'stone-rise', p.x, big ? 0.8 : 1.3, 0.5);
  }

  private updateNationalism(owner: Owner): void {
    const s = this.side(owner);
    if (s.stance && this.simulates(owner) && this.now - s.stance.since >= STANCE_MAX_MS) this.slam(owner);
    const p = s.planted;
    if (!p) return;
    const every = this.musterEvery(p.list);
    while (p.called < p.list.length && this.now - p.at >= (p.called + 1) * every) this.muster(owner);
    if (this.now - p.at >= p.list.length * every + MUSTER_LINGER_MS) s.planted = null;
  }

  // ── Online ─────────────────────────────────────────────────────────────────

  /** Our army, for the machine that only draws it: `emx-t:seq:id,kind,x,y,hp,flags,shots,facing,field;…`. */
  private relayTroops(): void {
    const s = this.sides.player;
    if (!this.api.isOnline || this.now < s.snapAt) return;
    const any = s.troops.length + s.fallen.length > 0;
    if (!any && !s.snapHadTroops) return;
    s.snapAt = this.now + NET_SNAP_MS;
    s.snapHadTroops = any;
    const rows = s.troops.map((tr) => {
      const flags = (this.ecstatic(tr) ? 1 : 0) | (tr.raged ? 2 : 0) | (tr.drinkAt && !tr.raged ? 4 : 0) | (tr.rallied ? 8 : 0)
        | (this.now < tr.whirlUntil ? 16 : 0) | (this.now < tr.mendUntil ? 32 : 0) | (this.now < tr.axeUntil ? 64 : 0) | (tr.casting ? 128 : 0);
      return [tr.id, NET_KINDS.indexOf(tr.kind), Math.round(tr.x), Math.round(tr.y), Math.max(0, Math.round(tr.body.hp)), flags, tr.netShots, Math.round(tr.facing * 100),
        this.fieldUp(tr) ? Math.ceil((tr.field / FIELD_HP) * 100) : 0].join(',');
    });
    for (const f of s.fallen) rows.push([f.tr.id, NET_KINDS.indexOf(f.tr.kind), Math.round(f.tr.x), Math.round(f.tr.y), 0, 256, 0, 0, Math.max(1, Math.round((f.until - this.now) / 10))].join(','));
    this.api.broadcast(`emx-t:${this.netSeq++}:${rows.join(';')}`);
  }

  private applyTroopSnapshot(body: string): void {
    const s = this.sides.npc;
    const seen = new Set<number>();
    for (const row of body ? body.split(';') : []) {
      const v = row.split(',').map(Number);
      if (v.length < 9 || v.some((n) => !Number.isFinite(n))) continue;
      const [id, k, rx, y, hp, flags, shots, facing100, field] = v;
      const x = this.mirrorX(rx);
      const facing = this.api.isInvasion ? facing100 / 100 : Math.PI - facing100 / 100;
      const kind = NET_KINDS[k] ?? 'knight';
      if (flags & 256) {
        // Down and coming back: it is off the field, and only drawn.
        const was = s.fallen.find((o) => o.tr.id === id), live = s.troops.find((o) => o.id === id);
        if (was) was.until = this.now + field * 10;
        else if (live) s.fallen.push({ tr: live, at: this.now, until: this.now + field * 10, maxHp: live.body.maxHp });
        continue;
      }
      s.fallen = s.fallen.filter((o) => o.tr.id !== id);
      seen.add(id);
      let tr = s.troops.find((o) => o.id === id);
      if (!tr) {
        if (hp <= 0) continue;
        tr = this.spawn('npc', kind, x, y, id);
        tr.netShots = shots;
      }
      tr.netX = x; tr.netY = y;
      tr.netSeenAt = this.now;
      tr.facing = facing;
      // Their word on its health is final. One we have just cut down stays down until the blow has had
      // time to reach them; still standing after that, its paladin or a rally took the hit, and it is back.
      if (tr.body.hp > 0) tr.netDownAt = 0;
      else if (!tr.netDownAt) tr.netDownAt = this.now;
      if (tr.body.active && hp > 0 && (tr.body.hp > 0 || this.now - tr.netDownAt > NET_DOWN_MS)) tr.body.hp = hp;
      const wasEcstatic = this.ecstatic(tr);
      tr.ecstaticUntil = flags & 1 ? this.now + 400 : 0;
      if (flags & 1 && !wasEcstatic) this.fx('npc').joy(tr.x, tr.y - 4, this.stats(tr).r);
      if (flags & 2 && !tr.raged) this.fx('npc').rage(tr.x, tr.y, this.stats(tr).r);
      tr.raged = !!(flags & 2);
      if (flags & 4) { if (!tr.drinkAt) tr.drinkAt = this.now; } else if (!tr.raged) tr.drinkAt = 0;
      tr.rallied = !!(flags & 8);
      tr.whirlUntil = flags & 16 ? this.now + 300 : 0;
      tr.mendUntil = flags & 32 ? this.now + 300 : 0;
      tr.axeUntil = flags & 64 ? this.now + 300 : 0;
      if (flags & 128) tr.casting ??= { at: this.now, to: { foe: null, x, y } }; else tr.casting = null;
      const shield = (field / 100) * FIELD_HP;
      if (shield < tr.field) tr.fieldHitAt = this.now;
      tr.field = shield;
      tr.fieldDownUntil = 0;
      if (shots !== tr.netShots) {
        tr.netShots = shots;
        tr.swingAt = this.now;
        if (kind === 'archer' || kind === 'mage') this.loose(tr, facing, false);
      }
    }
    for (const tr of [...s.troops]) if (!seen.has(tr.id)) this.removeTroop(tr, true);
  }

  /** Something the other machine decided. */
  replayNet(id: string): void {
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    switch (parts[0]) {
      case 'emx-t':
        if (this.isEmotion('npc')) this.applyTroopSnapshot(parts[2] ?? '');
        break;
      case 'emx-hit': {
        // They hit one of ours: the damage is theirs to decide.
        const tr = this.sides.player.troops.find((o) => o.id === n(1));
        if (tr && this.alive(tr.body)) {
          tr.body.lastDamageOwner = 'npc';
          tr.body.takeDamage(Math.max(1, n(2)), { netApplied: true });
        }
        break;
      }
      case 'emx-slam':
        if (this.isEmotion('npc')) {
          if (!this.sides.npc.stance) this.sides.npc.stance = { since: this.now };
          this.slam('npc', { x: this.mirrorX(n(1)), y: n(2) }, Array<TroopKind>(Phaser.Math.Clamp(n(4) || MUSTER.length, 1, 12)).fill('knight'));
        }
        break;
      case 'emx-axe': {
        const a = n(3) / 100;
        this.axes.push({ x: this.mirrorX(n(1)), y: n(2) - 6, ang: this.api.isInvasion ? a : Math.PI - a, left: AXE_RANGE, owner: 'npc', dmg: 0, struck: new Set(), live: false });
        this.sfx('npc', 'flail-swing', this.mirrorX(n(1)), 0.6, 0.9);
        break;
      }
      case 'emx-met':
        for (const [i, row] of (parts[2] ?? '').split(';').slice(0, METEORS).entries()) {
          const [mx, my, wait] = row.split(',').map(Number);
          if (![mx, my, wait].every(Number.isFinite)) continue;
          this.meteors.push({ x: this.mirrorX(mx), y: my, at: this.now + wait, owner: 'npc', dmg: 0, seed: i * 3.7 + 1, live: false });
        }
        break;
      case 'emx-dep': {
        const tr = this.sides.player.troops.find((o) => o.id === n(1));
        if (tr && this.alive(tr.body)) {
          tr.body.emotionDepressedUntil = Date.now() + Phaser.Math.Clamp(n(2), 0, DEPRESS_MS);
          this.depressedBy.set(tr.body, 'npc');
        }
        break;
      }
      case 'emx-sorrow':
        this.despair.show({ x: this.mirrorX(n(1)), y: n(2) }, { x: this.mirrorX(n(3)), y: n(4) });
        break;
      case 'emx-raze':
        if (!this.api.isInvasion) this.razeNear('npc', this.mirrorX(n(1)), n(2));
        break;
    }
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  /** One of the player's own soldiers under the cursor. */
  private troopAt(x: number, y: number): Troop | null {
    let best: Troop | null = null;
    let bestD = Infinity;
    for (const tr of this.sides.player.troops) {
      const d = this.dist(x, y, tr.x, tr.y - 4);
      if (d <= this.stats(tr).r + PICK_PAD && d < bestD) { bestD = d; best = tr; }
    }
    return best;
  }

  /**
   * Everybody who takes an order given to `tr`: the soldiers standing close to it, and the ones
   * close to those, and so on down the rank. `tr` is always first.
   */
  private squadOf(tr: Troop): Troop[] {
    const all = this.side(tr.owner).troops;
    const squad = [tr];
    for (let i = 0; i < squad.length; i++) {
      for (const o of all) {
        if (squad.includes(o) || this.dist(squad[i].x, squad[i].y, o.x, o.y) > SQUAD_LINK) continue;
        squad.push(o);
      }
    }
    return squad;
  }

  /**
   * Let go of a soldier — and its squad with it. On an enemy they are all sent after them;
   * anywhere else each gets a new post, keeping the formation they were standing in.
   */
  private dropTroop(lead: Troop, x: number, y: number): void {
    const squad = this.squadOf(lead);
    const ox = lead.x, oy = lead.y;
    for (const tr of squad) this.orderTroop(tr, x + (tr.x - ox), y + (tr.y - oy), x, y);
    Sfx.play(lead.quarry ? 'ui-drop' : 'ui-drag');
  }

  /** One soldier's share of an order dropped at (dropX, dropY): its own post is (x, y). */
  private orderTroop(tr: Troop, x: number, y: number, dropX: number, dropY: number): void {
    let quarry: Fighter | null = null;
    let best = Infinity;
    for (const t of this.targetsOf('player')) {
      const d = this.dist(dropX, dropY, t.x, t.y) - this.bodyR(t);
      if (d <= ORDER_SNAP && d < best) { best = d; quarry = t; }
    }
    tr.quarry = quarry;
    if (!quarry) {
      const p = this.clampToArena({ x, y }, this.stats(tr).r + 4);
      tr.postX = p.x;
      tr.postY = p.y;
    }
  }

  handleInput(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    void time;
    if (this.api.elementId !== EMOTION_ELEMENT_ID) return;
    const s = this.sides.player;
    s.aimX = mouseX;
    s.aimY = mouseY;
    const p = this.api.player;
    const left = pointer.leftButtonDown();
    const leftJust = left && !s.wasLeft;
    s.wasLeft = left;
    const right = pointer.rightButtonDown();
    const rightJust = right && !s.wasRight;
    s.wasRight = right;
    if (!this.alive(p)) { s.drag = null; return; }

    // The drag: a press on a soldier picks it up, and the release is the order. The button
    // belongs to the soldier for as long as it is held.
    if (s.drag) {
      if (!left) { this.dropTroop(s.drag, mouseX, mouseY); s.drag = null; }
      // Commandeering: the other button, while they are in hand.
      else if (rightJust && this.api.hasUpgrade('player', 'click')) {
        if (!this.doSpecials('player', this.squadOf(s.drag), mouseX, mouseY)) Sfx.play('ui-denied');
      }
    } else if (leftJust && !this.roll?.hovered) {
      const tr = this.troopAt(mouseX, mouseY);
      if (tr) { s.drag = tr; Sfx.play('ui-drag'); }
    }

    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const { eKey, rKey, fKey, qKey } = this.api;
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const e = just(eKey), r = just(rKey), f = just(fKey), q = just(qKey);
    if (s.charge || s.dash) return;
    if (s.stance) {
      if (q && this.now - s.stance.since >= STANCE_MIN_MS) this.slam('player');
      return;
    }
    if (left && !s.drag) p.castAbility(EMOTION_ID.stab, ctx());
    if (e) p.castAbility(EMOTION_ID.rile, ctx());
    if (r) p.castAbility(EMOTION_ID.depress, ctx());
    if (f) p.castAbility(EMOTION_ID.euphoria, ctx());
    if (q) p.castAbility(EMOTION_ID.nationalism, ctx());
  }

  // ── What ArenaScene asks ───────────────────────────────────────────────────

  private speedFor(owner: Owner): number {
    if (!this.isEmotion(owner)) return 1;
    const s = this.side(owner);
    if (s.charge) return EUPHORIA_CHARGE_SPEED;
    if (s.stance) return STANCE_SPEED;
    return 1;
  }

  getPlayerSpeedMult(): number { return this.speedFor('player'); }
  getNpcSpeedMult(): number { return this.speedFor('npc'); }
  getNpcYankUntil(): number { return this.npcYankUntil; }

  getBarRatio(abilityId: string): number {
    const p = this.api.player;
    const s = this.sides.player;
    if (abilityId === EMOTION_ID.nationalism && s.stance) {
      return Phaser.Math.Clamp(1 - (this.now - s.stance.since) / STANCE_MAX_MS, 0, 1);
    }
    if (abilityId === EMOTION_ID.euphoria && s.charge) {
      return Phaser.Math.Clamp((this.now - s.charge.at) / this.chargeMs('player'), 0, 1);
    }
    // Holding the standard: every other card is dark.
    if (s.stance && abilityId !== EMOTION_ID.nationalism) return 0;
    return p.getCooldownRatio(abilityId);
  }

  /** Ruin's Spikes of Ruin (see `combat/SummonPurge.ts`): soldiers are summons, the commander is not. */
  purgeSummons(
    x: number, y: number, radius: number, exceptOwner: Owner,
    report?: (px: number, py: number) => void,
  ): number {
    let razed = 0;
    for (const owner of BOTH) {
      if (owner === exceptOwner || !this.simulates(owner)) continue;
      for (const tr of [...this.side(owner).troops]) {
        if (this.dist(x, y, tr.x, tr.y) > radius) continue;
        report?.(tr.x, tr.y);
        this.removeTroop(tr, true);
        razed++;
      }
    }
    return razed;
  }

  /**
   * Splice's Graft (see `combat/SummonGraft.ts`): the other side's soldiers inside the circle
   * change colours; the caster's own come back tougher. The commander is not a summon.
   */
  graftSummons(
    x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun = false,
  ): number {
    let n = 0;
    for (const owner of BOTH) {
      for (const tr of [...this.side(owner).troops]) {
        if (this.dist(x, y, tr.x, tr.y) > radius || !tr.body.active) continue;
        if (owner !== caster) {
          report?.(tr.x, tr.y, true);
          n++;
          if (!dryRun) this.turnTroop(tr, caster);
        } else if (dryRun) {
          if (graftStacks(tr) < GRAFT_MAX_STACKS) { report?.(tr.x, tr.y, false); n++; }
        } else if (graftBoost(tr)) {
          tr.body.maxHp *= GRAFT_HP_MULT;
          tr.body.hp *= GRAFT_HP_MULT;
          report?.(tr.x, tr.y, false);
          n++;
        }
      }
    }
    return n;
  }

  /** Hand a soldier to the other side: its list, its body's team and its orders all change. */
  private turnTroop(tr: Troop, to: Owner): void {
    const from = this.side(tr.owner);
    const i = from.troops.indexOf(tr);
    if (i >= 0) from.troops.splice(i, 1);
    if (from.drag === tr) from.drag = null;
    if (tr.owner === 'npc' && !this.api.isInvasion) this.api.removeEnemyBody(tr.body);
    else { const p = this.api.player; if (p) p.bodySections = p.bodySections.filter((b) => b !== tr.body); }
    const s = this.side(to);
    tr.owner = to;
    // Online the ids are per side; a fresh one keeps it from colliding with the new side's own.
    tr.id = s.nextId++;
    tr.quarry = null;
    tr.foe = null;
    tr.volley = null;
    tr.casting = null;
    tr.postX = tr.x; tr.postY = tr.y;
    tr.netSeenAt = this.now; tr.netX = tr.x; tr.netY = tr.y;
    tr.body.netAuthoritativeDamage = to === 'player' && this.duelOnline;
    if (to === 'npc' && !this.api.isInvasion) this.api.addEnemyBody(tr.body);
    else this.api.player.bodySections.push(tr.body);
    s.troops.push(tr);
    this.fx(to).rise(tr.x, tr.y, this.stats(tr).r * 1.4);
    if (this.simulates(to) && s.troops.length > TROOP_CAP) {
      const old = s.troops.find((o) => o.kind === 'knight' && o !== tr) ?? s.troops[0];
      if (old !== tr) this.removeTroop(old, true);
    }
  }

  /** Memory's Rebirth: the struck side loses part of what it has built up. Returns a label, or null. */
  rebirthDrain(owner: Owner): string | null {
    const s = this.side(owner);
    if (!this.simulates(owner) || !s.troops.length) return null;
    const take = Math.ceil(s.troops.length * 0.4);
    for (const tr of s.troops.slice(0, take)) this.removeTroop(tr, true);
    return `−${take}⚔️`;
  }

  // ── The bot ────────────────────────────────────────────────────────────────
  //
  // The army is board state the AI routine has no view of, so the kit plays it: every soldier
  // without a quarry is sent at whoever is nearest, and the standard goes into the floor when
  // somebody is standing where it will land. What `doEmotionAbilities` needs to decide its own
  // casts is published below; all of it is read-only.

  /** Winding up, charging or holding the standard: the bot may not cast (the kit would refuse it). */
  npcEmotionBusy(): boolean { return this.isEmotion('npc') && this.busy('npc'); }

  /** Holding the grand standard: walk it to them — the kit slams it when they are inside the blast. */
  npcEmotionStance(): boolean { return this.isEmotion('npc') && !!this.sides.npc.stance; }

  /** Rile → everything: how many soldiers the bot has standing. */
  npcEmotionTroops(): number { return this.isEmotion('npc') ? this.sides.npc.troops.length : 0; }

  /** Troops → Euphoria: how many would turn ecstatic if it charged right now. */
  npcEmotionEcstasyCount(): number {
    if (!this.isEmotion('npc')) return 0;
    const f = this.api.npc;
    // Undying Loyalty → Euphoria: a soldier about to die is worth two, since the charge will not let it.
    const loyal = this.api.hasUpgrade('npc', 'f');
    return this.sides.npc.troops.reduce((n, tr) => (
      this.rising(tr) || this.ecstatic(tr) || this.dist(f.x, f.y, tr.x, tr.y) > ECSTASY_R ? n
        : n + (loyal && tr.body.hp < tr.body.maxHp * 0.5 ? 2 : 1)), 0);
  }

  /** Troops → Maximum Nationalism: how many are close enough to fight under the standard. */
  npcEmotionRallyCount(): number {
    if (!this.isEmotion('npc')) return 0;
    const f = this.api.npc;
    return this.sides.npc.troops.filter((tr) => this.dist(f.x, f.y, tr.x, tr.y) <= RALLY_R).length;
  }

  /** Health lead → Depress: the bot is the healthier one, so a crying target takes more from everything. */
  npcEmotionDepressEdge(): boolean {
    if (!this.isEmotion('npc')) return false;
    const f = this.api.npc;
    const t = this.mainTarget('npc');
    if (!this.alive(f) || !t || Date.now() < t.emotionDepressedUntil - 1500) return false;
    if (this.dist(f.x, f.y, t.x, t.y) > DEPRESS_LEN) return false;
    // Total Despair → Depress: they have somebody of their own to turn on.
    if (this.api.hasUpgrade('npc', 'r') && this.despair.hasPrey(t, 'player')) return true;
    return f.hp / f.maxHp > t.hp / t.maxHp + 0.08;
  }

  /**
   * Commandeering, as a bot does it: one order every couple of seconds, and only to soldiers whose
   * special would do something from where they stand.
   */
  private botSpecials(): void {
    const s = this.sides.npc, f = this.api.npc;
    if (!this.api.hasUpgrade('npc', 'click') || this.now < s.botSpecialAt) return;
    const hurt = (tr: Troop): number => s.troops.filter((o) => o !== tr && o.body.hp < o.body.maxHp * 0.7 && this.dist(o.x, o.y, tr.x, tr.y) <= MEND_R).length
      + (f.hp < f.maxHp * 0.6 && this.dist(f.x, f.y, tr.x, tr.y) <= MEND_R ? 1 : 0);
    const useful = (tr: Troop): Fighter | null => {
      const t = this.nearestTarget('npc', tr.x, tr.y);
      if (!t || !this.canSpecial(tr)) return null;
      const d = this.dist(tr.x, tr.y, t.x, t.y) - this.bodyR(t);
      switch (tr.kind) {
        case 'knight': return d <= WHIRL_R + 10 ? t : null;
        case 'archer': return d <= 300 ? t : null;
        case 'barbarian': return d > 40 && d <= AXE_RANGE * 0.75 ? t : null;
        case 'paladin': return hurt(tr) ? t : null;
        // Depress → meteors: a slowed target cannot walk out from under them.
        case 'mage': return d <= METEOR_REACH && (Date.now() < t.emotionDepressedUntil || d < 260) ? t : null;
      }
    };
    for (const kind of ['mage', 'paladin', 'barbarian', 'archer', 'knight'] as TroopKind[]) {
      const squad = s.troops.filter((tr) => tr.kind === kind && useful(tr));
      const t = squad[0] && useful(squad[0]);
      if (!t) continue;
      this.doSpecials('npc', squad, t.x, t.y);
      s.botSpecialAt = this.now + 1800 + this.api.npcSlack * 5000;
      return;
    }
  }

  /** Rule Elantia!, as a bot plays it: hold the line when it is losing, mend an army it already has, otherwise go for damage. */
  private botPicks(): TroopKind[] {
    const f = this.api.npc, { troops } = this.sides.npc;
    const wants: TroopKind[] = f.hp / f.maxHp < 0.4 ? ['paladin', 'paladin', 'barbarian', 'archer']
      : troops.length >= 4 && !troops.some((tr) => tr.kind === 'paladin') ? ['paladin', 'mage', 'barbarian']
        : ['mage', 'mage', 'archer'];
    const out: TroopKind[] = [];
    let left = MUSTER_CREDITS;
    for (const k of wants) if (MUSTER_COST[k] <= left) { out.push(k); left -= MUSTER_COST[k]; }
    return out;
  }

  private updateBot(): void {
    if (!this.isEmotion('npc') || !this.simulates('npc')) return;
    const s = this.sides.npc;
    const f = this.api.npc;
    if (!this.alive(f)) return;
    // The drag, as a bot does it: everybody without a quarry is sent at whoever is nearest them.
    if (this.now >= s.botOrderAt) {
      s.botOrderAt = this.now + BOT_ORDER_MS + this.api.npcSlack * 1200;
      for (const tr of s.troops) {
        if (tr.quarry || this.rising(tr)) continue;
        tr.quarry = this.nearestTarget('npc', tr.x, tr.y);
      }
    }
    this.botSpecials();
    // Slam where it will land on somebody — or before the standard is knocked out of its hands.
    if (s.stance && this.now - s.stance.since >= STANCE_MIN_MS + 500) {
      const t = this.nearestTarget('npc', f.x, f.y);
      const d = t ? this.dist(f.x, f.y, t.x, t.y) - this.bodyR(t) : Infinity;
      const held = this.now - s.stance.since;
      if (d <= SLAM_R * 0.6 || (d <= SLAM_R * 0.92 && held > 2500) || f.hp / f.maxHp < 0.2 || held > STANCE_MAX_MS - 400) {
        this.slam('npc', undefined, this.api.hasUpgrade('npc', 'q') ? this.botPicks() : undefined);
      }
    }
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    // `reset()` runs before the new fighters exist: the old bodies went down with the old scene.
    for (const owner of BOTH) {
      for (const tr of this.side(owner).troops) if (tr.body.active) tr.body.destroy();
    }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.arrows = [];
    this.axes = [];
    this.meteors = [];
    this.authored.clear();
    this.despair.reset();
    // Its cards went with the old scene too.
    this.roll = null;
    this.depressedBy.clear();
    this.weighed.clear();
    this.shots.clear();
    this.npcYankUntil = 0;
    this.vizT = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    for (const g of [this.groundGfx, this.unitGfx, this.airGfx]) g?.destroy();
    this.groundGfx = this.unitGfx = this.airGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.unitGfx) this.unitGfx = scene.add.graphics().setDepth(5.4);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(9.2);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene)
      ?? new EmotionAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isEmotion('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isEmotion('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isEmotion('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isEmotion('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isEmotion('player') || this.isEmotion('npc')) return false;
    if (this.playerAvatar || this.npcAvatar || this.arrows.length || this.axes.length || this.meteors.length || this.despair.busy || this.weighed.size || this.shots.size) return false;
    if (BOTH.some((o) => this.side(o).troops.length)) return false;
    const wall = Date.now();
    return !this.depressedBy.size && !(wall < this.api.player?.emotionDepressedUntil);
  }

  update(time: number, delta: number): void {
    void time;
    if (this.idle()) {
      if (this.groundGfx) { this.groundGfx.clear(); this.unitGfx?.clear(); this.airGfx?.clear(); }
      return;
    }
    this.ensureLayers();
    this.ensureAvatars();
    const dt = delta / 1000;
    this.vizT += dt;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.isEmotion(owner) || !this.alive(f)) {
        // The commander is gone, and the army with him.
        s.stance = null; s.charge = null; s.dash = null; s.rile = null; s.planted = null; s.drag = null; s.fallen = [];
        if (owner === 'player') this.closeRoll();
        if (s.troops.length) this.clearTroops(owner);
        continue;
      }
      this.updateRile(owner);
      this.updateEuphoria(owner);
      this.updateNationalism(owner);
      if (s.stab && this.now - s.stab.at > STAB_MS) s.stab = null;
    }
    this.updateBot();
    for (const owner of BOTH) { this.updateTroops(owner, dt); this.updateFallen(owner); }
    this.tickIncomingShots();
    this.tickArrows(dt);
    this.tickSpecialShots(dt);
    this.updateDespair(dt);
    this.roll?.update(delta);
    this.updateWeights();
    this.updateShots();
    this.relayTroops();
    this.paint();
    this.updateAvatars(delta);
  }

  // ── Painting ───────────────────────────────────────────────────────────────

  private paintTroop(g: Phaser.GameObjects.Graphics, tr: Troop): void {
    const now = this.now;
    const col = this.col(tr.owner);
    const side = sideColor(tr.owner);
    const birth = Phaser.Math.Clamp((now - tr.bornAt) / RISE_MS, 0, 1);
    const swingMs = tr.kind === 'archer' || tr.kind === 'mage' ? ARCHER_DRAW_MS : SWING_MS;
    const whirling = now < tr.whirlUntil;
    if (whirling) drawWhirl(g, tr.x, tr.y, WHIRL_R, this.vizT + tr.id, side);
    const swing = tr.swingAt && now - tr.swingAt < swingMs ? Math.max(0.01, (now - tr.swingAt) / swingMs) : 0;
    const depressed = Date.now() < tr.body.emotionDepressedUntil;
    const held = this.heldSquad.includes(tr);
    const drinking = tr.drinkAt && !tr.raged ? Phaser.Math.Clamp((now - tr.drinkAt) / RAGE_DRINK_MS, 0.01, 0.99) : 0;
    if (this.api.skinId(tr.owner) === 'ww2') {
      // The WW2 skin's own soldiers (and a Sherman for the barbarian); the feelings are painted over them.
      const s = TROOP_SCALE[tr.kind] * (0.45 + 0.55 * birth);
      if (this.ecstatic(tr)) {
        g.lineStyle(2, EMO.joy, 0.95);
        g.strokeCircle(tr.x, tr.y - 2, this.stats(tr).r * 1.25);
      }
      if (tr.kind === 'barbarian') WW2_CONQUEST_ART.barbarianKing(g, col, tr.x, tr.y, side, tr.facing, tr.march, tr.raged, birth);
      else if (tr.kind === 'mage') WW2_CONQUEST_ART.wizardTroop(g, col, tr.x, tr.y, side, tr.facing, tr.march, false, birth);
      else WW2_CONQUEST_ART.soldier(g, col, tr.x, tr.y, side, tr.facing, tr.march, s, birth);
      if (depressed) drawTears(g, tr.x, tr.y - 2, this.stats(tr).r, this.vizT, 1);
      return;
    }
    drawTroop(g, col, tr.kind, tr.x, tr.y, side, {
      ang: whirling ? tr.facing + this.vizT * 17 : tr.facing, march: tr.march, swing: whirling ? 0.5 : swing, birth,
      unarmed: now < tr.axeUntil, casting: tr.casting ? Phaser.Math.Clamp((now - tr.casting.at) / METEOR_CAST_MS, 0, 1) : undefined, alpha: 1, t: this.vizT,
      ecstatic: this.ecstatic(tr), enraged: tr.raged, depressed, rallied: tr.rallied, drinking, held,
    });
  }

  private paint(): void {
    const lead = this.sides.player.drag;
    this.heldSquad = lead ? this.squadOf(lead) : [];
    const ground = this.groundGfx!;
    const unit = this.unitGfx!;
    const air = this.airGfx!;
    ground.clear();
    unit.clear();
    air.clear();
    const t = this.vizT;

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      const col = this.col(owner);
      if (this.isEmotion(owner) && this.alive(f)) {
        if (s.charge) {
          drawEuphoriaCharge(ground, f.x, f.y, s.charge.ang, EUPHORIA_LEN, Phaser.Math.Clamp((this.now - s.charge.at) / this.chargeMs(owner), 0, 1), t);
        }
        if (s.stance) drawRallyRing(ground, col, f.x, f.y, RALLY_R, t, 1);
      }
      const p = s.planted;
      if (p) {
        const since = this.now - p.at, every = this.musterEvery(p.list), total = p.list.length;
        const k = Phaser.Math.Clamp((since - p.called * every) / every, 0, 1);
        const out = Phaser.Math.Clamp(1 - (since - total * every) / MUSTER_LINGER_MS, 0, 1);
        if (p.called < total) drawMusterSeals(ground, col, p.x, p.y, p.called, total, k, t);
        drawGrandStandard(unit, col, p.x, p.y, 72, t, p.seed, 1, out, true);
      }
    }

    for (const owner of BOTH) {
      for (const f of this.side(owner).fallen) {
        const k = Phaser.Math.Clamp((this.now - f.at) / Math.max(1, f.until - f.at), 0, 1);
        drawFallen(ground, this.col(owner), f.tr.kind, f.tr.x, f.tr.y, this.stats(f.tr).r, sideColor(owner), k, t);
      }
    }

    // Soldiers, back to front.
    const all = [...this.sides.player.troops, ...this.sides.npc.troops].sort((a, b) => a.y - b.y);
    for (const tr of all) {
      if (!tr.body.active || tr.body.hp <= 0) continue;
      this.paintTroop(unit, tr);
      const st = this.stats(tr);
      const max = tr.body.maxHp;
      const w = tr.kind === 'barbarian' || tr.kind === 'paladin' ? 30 : 18;
      if (this.now < tr.mendUntil) drawMendAura(ground, tr.x, tr.y, MEND_R, t, (tr.mendUntil - this.now) / 1000);
      if (this.fieldUp(tr)) drawForcefield(air, tr.x, tr.y, FIELD_R, tr.field / FIELD_HP, t, this.now - tr.fieldHitAt);
      if (tr.owner === 'player' && this.now - tr.bornAt > RISE_MS && this.api.hasUpgrade('player', 'click')) {
        drawSpecialPip(air, tr.x + w / 2 + 7, tr.y - st.r * 2 - (tr.kind === 'knight' ? 14 : 10),
          1 - Phaser.Math.Clamp((tr.specialAt - this.now) / SPECIAL_CD[tr.kind], 0, 1));
      }
      if (this.now - tr.bornAt > RISE_MS * 0.6) {
        drawTroopHp(air, tr.x, tr.y - st.r * 2 - (tr.kind === 'knight' ? 16 : 12), w,
          Math.min(tr.body.hp, max) / max, Math.max(0, tr.body.hp - max) / max, sideColor(tr.owner), 0.95);
      }
    }

    for (const a of this.arrows) {
      if (a.ember) drawEmber(air, a.x, a.y, Math.atan2(a.vy, a.vx), t);
      else drawArrow(air, this.col(a.owner), a.x, a.y, Math.atan2(a.vy, a.vx), 1);
    }
    for (const a of this.axes) drawThrownAxe(air, this.col(a.owner), a.x, a.y, (AXE_RANGE - a.left) * 0.055);
    for (const m of this.meteors) {
      const k = (this.now - m.at) / METEOR_FALL_MS;
      if (k >= 0) drawMeteor(ground, air, m.x, m.y, splashOf(this.fighter(m.owner), METEOR_R), Math.min(1, k), t, m.seed);
    }
    this.despair.paint(air, t);

    // The order in the player's hand, and which soldier the cursor could pick up.
    const me = this.sides.player;
    if (this.isEmotion('player')) {
      if (me.drag) {
        // One line per soldier in the squad: to the enemy they are all being sent at, or each to its own new post.
        const lead = me.drag;
        const onEnemy = this.targetsOf('player').some((e) => this.dist(me.aimX, me.aimY, e.x, e.y) - this.bodyR(e) <= ORDER_SNAP);
        for (const tr of this.heldSquad) {
          const ex = onEnemy ? me.aimX : me.aimX + (tr.x - lead.x);
          const ey = onEnemy ? me.aimY : me.aimY + (tr.y - lead.y);
          drawOrderLine(air, tr.x, tr.y, ex, ey, t, onEnemy);
        }
      } else {
        const hover = this.troopAt(me.aimX, me.aimY);
        if (hover) for (const tr of this.squadOf(hover)) drawPickRing(ground, tr.x, tr.y, this.stats(tr).r, t);
      }
    }

    // Everybody who is crying.
    const wall = Date.now();
    for (const f of this.everyone()) {
      if (wall >= f.emotionDepressedUntil || !this.alive(f)) continue;
      const by = this.depressedBy.get(f);
      if (by && this.isEmotion(by) && this.api.hasUpgrade(by, 'r') && this.teammates(this.sideOf(f), f).length) drawDespair(air, f.x, f.y, this.bodyR(f), t);
      if (f instanceof TroopBody || f.forceInvisible) continue;
      drawTears(air, f.x, f.y - 2, this.bodyR(f) * 0.95, t, 0.95);
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      let ang: number;
      if (s.charge) ang = s.charge.ang;
      else if (s.dash) ang = s.dash.ang;
      else if (owner === 'player') {
        const ptr = this.api.scene.input.activePointer;
        ang = Math.atan2(ptr.worldY - f.y, ptr.worldX - f.x);
      } else {
        const t = this.mainTarget('npc') ?? this.api.player;
        ang = t ? Math.atan2(t.y - f.y, t.x - f.x) : Math.PI;
      }
      av.setFacing(ang);
      av.setMastered(false);
      av.setIntensity(s.stance ? 1.25 : 1);
      if (av instanceof EmotionAvatar) {
        av.setStandard(!!s.stance);
        av.setCharge(s.charge ? (this.now - s.charge.at) / this.chargeMs(owner) : s.dash ? 1 : 0);
      }
      av.setHold(s.stance ? 'ride' : s.charge ? 'brace' : s.dash ? 'reach' : null, ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }
}
