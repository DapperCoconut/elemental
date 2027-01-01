import Phaser from 'phaser';
import type { Infusable } from '../../combat/Infusables';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Ability, CastContext } from '../Ability';
import type { CustomStatus } from './StatusHudKit';
import type { ProjectileRegistry, RegisteredProjectile } from '../../combat/ProjectileRegistry';
import { Sfx } from '../../audio';
import { FONT_UI } from '../../ui/Theme';
import { BanterLine, BanterSet, banterFor } from '../../data/MythBanter';
import {
  GunKind, MYTH, MythAvatar, MythColorFn, MythFx, bubble as paintBubble, cloud as paintCloud,
  jitter, pinpricks, redBlast, buttImpact, spentGrenade, stunCrown, rift as paintRift, shard as paintShard, spear, star, voidDisc,
  lastStandAura, mythRealm, realmBolt, realmBrute, realmCaptive, realmLancer, realmSpearman, realmStalker,
  trapPortal, wormDisc,
} from './MythVisuals';
import { MythArms, SHATTER_DMG, STONE_HP, GAZE_R } from './MythArms';
import { MythCrowd } from './MythCrowd';
import { MythView, ViewBody, ViewEntity, ViewProp, ViewThreat, ViewTracer } from './MythView';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { bfgBall, doomBanter, doomLine } from './skins/DoomFx';
import { getEnhancement } from '../../data/Mastery';

type Owner = 'player' | 'npc';
const BOTH: Owner[] = ['player', 'npc'];

// ── The Crowd (passive) ──────────────────────────────────────────────────────
const CROWD_WINDOW_MS = 4000;
/** Damage dealt inside the window that earns an Echo Shard… */
const CHEER_DEALT = 45;
/** …and damage taken inside it that gets you jeered. */
const BOO_TAKEN = 50;
const SHARD_MAX = 3;
const CHEER_MS = 2600;
const BOO_MS = 2600;
const CHEER_SLEEP_MS = 5000;
const BOO_SLEEP_MS = 6000;
const JEER_MS = 4000;

/** The bot's cue: a foe this close, or a hostile shot this close and closing. */
const PARRY_CUE_MELEE = 95;
const PARRY_CUE_SHOT = 120;
/** A cooldown this fresh cannot be bought back yet, so a double tap never burns a shard. */
const ECHO_GAP_MS = 400;
/** A tap of E still holds the blade up this long. */
const GUARD_TAP_MS = 250;
/** The three keys a shard can buy back. */
const ECHO_IDS = ['myth-excalibur', 'myth-gorgon', 'myth-horus'];

// ── Shop upgrades ────────────────────────────────────────────────────────────
/** Click+ Unquenched: the bigger hand, and the crowd's frenzy. */
const SHARD_MAX_UP = 5;
const FRENZY_CHAIN_MS = 10000;
const FRENZY_MS = 6000;
const FRENZY_THROW_MS = 450;
const CROWD_STAR_SPEED = 400;
const CROWD_STAR_DAMAGE = 3;
const CROWD_STAR_LIFE_MS = 1800;
/** E+ World Shatter: rifts in the floor where Excalibur cuts. */
const RIFT_MAX = 4;
const RIFT_TOUCH = 16;
const RIFT_BUFF_MS = 3000;
const RIFT_RECHARGE_MS = 8000;
const RIFT_SPEED = 1.3;
/** Q+ Slayer: the five shard acts inside Final Destiny. */
const RAPID_MS = 5000;
const BUTT_R = 78;
const BUTT_HALF = Phaser.Math.DegToRad(50);
const BUTT_DAMAGE = 8;
const BUTT_STUN_MS = 3000;
const REGREN_R = 104;
const REGREN_DAMAGE = 18;
const REGREN_WINDOW_MS = 5000;
const REAIM_SPEED_MULT = 2;
/** First person: the butt swing on the gun, the impact flash on the target, the red blast. */
const BUTT_ANIM_MS = 420;
const BUTT_FX_MS = 380;
const BLAST_FPS_MS = 700;
/** First person: how long a tracer hangs, and which cooldown each gun waits on. */
const TRACER_MS = 200;
const GUN_ABILITY: Record<GunKind, string> = { pistol: 'myth-pistol', shotgun: 'myth-shotgun', launcher: 'myth-grenades', rifle: 'myth-rifle', rocket: 'myth-rocket' };
/** First-person mouse look: radians of yaw per pixel the mouse travels. */
const LOOK_SENS = 0.0042;
/** First-person mouse look: pixels the horizon moves per pixel of vertical mouse travel. */
const PITCH_SENS = 2;
/** Unlocked fallback: the cursor parked within this fraction of an edge keeps turning. */
const EDGE_K = 0.9;
/** First person: how long a kit message stays in the frame. */
const TOAST_MS = 1400;
/** Unlocked fallback: px/s the horizon moves with the cursor parked at the top or bottom edge. */
const EDGE_PITCH_RATE = 420;

// ── Final Destiny (Q) ────────────────────────────────────────────────────────
const DESTINY_MS = 15000;
const TURN_RATE = 3.1;
const PISTOL_DAMAGE = 8;
const PISTOL_SPEED = 980;
const PISTOL_LIFE_MS = 1100;
const PISTOL_HIT_R = 20;
const VULN_PER_STACK = 0.05;
const VULN_MAX = 4;
const VULN_MS = 5000;
const SHOT_PELLETS = 7;
const SHOT_DAMAGE = 6;
const SHOT_RANGE = 200;
const SHOT_HALF = Phaser.Math.DegToRad(14);
const SHOT_RAY_W = 14;
const GREN_COUNT = 3;
const GREN_HALF = Phaser.Math.DegToRad(20);
const GREN_RANGE = 230;
const GREN_FLIGHT_MS = 700;
const GREN_R = 72;
const GREN_DAMAGE = 14;
const GREN_STACK = [1, 1.25, 1.5];
const RIFLE_DAMAGE = 26;
const RIFLE_RANGE = 900;
const RIFLE_HALF_W = 16;
const HEADSHOT_R = 9;
const HEADSHOT_MULT = 1.5;
const ROCKET_SPEED = 190;
const ROCKET_R = 150;
const ROCKET_DAMAGE = 30;
const ROCKET_DIRECT = 20;
const ROCKET_HIT_R = 22;
const CLOUD_R = 110;
const CLOUD_TICK_MS = 500;
const CLOUD_TICK_DAMAGE = 2.5;
const CLOUD_MS = 5000;

const FIGHTER_R = 20;

// Focuses
/** High Noon: more time behind the guns, and more out of each. */
const NOON_MS = 22000;
const NOON_VULN_MAX = 6;
const NOON_HEADSHOT = 2;

// ── Mastery ──────────────────────────────────────────────────────────────────
/** The passive's enhancement id (its name is Indomitable) and the bindable's. */
export const LAST_STAND_ID = 'myth-last-stand';
export const WORMHOLE_ID = 'myth-wormhole';
/** Indomitable: eight seconds at 1 HP, and the damage that buys the crowd's second breath. */
const STAND_MS = 8000;
const STAND_GOAL = 75;
/** Wormhole: the portal thrown forward, and the eight seconds a catch spends in the Lands of Myth. */
const WORM_CD_MS = 20000;
const WORM_SPEED = 440;
const WORM_RANGE = 520;
const WORM_R = 24;
const WORM_FADE_MS = 520;
const TRAP_MS = 8000;
/** How close its Myth must stand to the red portal to see inside. */
const PEER_R = 110;
/** The realm is its own 960×640 space; the floor starts at the horizon. */
const REALM_W = 960;
const REALM_H = 640;
const REALM_HORIZON = 150;
const REALM_KEEP = 4;
const REALM_MAX = 7;
const REALM_SPAWN_MS = 700;
const REALM_EXTRA_MS = 2600;
const CAPTIVE_SPEED_HUMAN = 210;
const CAPTIVE_SPEED_AI = 175;
const CAPTIVE_SHOT_MS = 280;
const CAPTIVE_SHOT_MS_AI = 520;
const CAPTIVE_SHOT_SPEED = 560;
const CAPTIVE_SHOT_DAMAGE = 10;
const LANCE_SPEED = 380;
const LANCE_DAMAGE = 6;
type RealmKind = 'brute' | 'stalker' | 'lancer' | 'spearman';
/** The things that live there: tanky slow beasts, fast small ones, and beyonders mounted and on foot. */
const REALM_STATS: Record<RealmKind, { hp: number; speed: number; reach: number; damage: number; gapMs: number; r: number }> = {
  brute: { hp: 70, speed: 55, reach: 50, damage: 12, gapMs: 1300, r: 30 },
  stalker: { hp: 14, speed: 190, reach: 26, damage: 4, gapMs: 550, r: 14 },
  lancer: { hp: 34, speed: 150, reach: 0, damage: LANCE_DAMAGE, gapMs: 1800, r: 24 },
  spearman: { hp: 28, speed: 105, reach: 58, damage: 8, gapMs: 1000, r: 16 },
};

/** The ids the kit relays for presses that never touch a cooldown. `myth-excal-end` carries its cuts as `:n`. */
export const MYTH_NET_IDS = [
  'myth-echo', 'myth-excal-end', 'myth-gorgon-end', 'myth-stone', 'myth-stone-break',
  'myth-rapid', 'myth-butt', 'myth-regrenade', 'myth-rifle-refresh', 'myth-reaim',
] as const;

export interface MythArenaApi {
  /** That side fights with this focus (data/Focuses.ts); its plain numbers are already applied. */
  hasFocus(owner: 'player' | 'npc', focusId: string): boolean;
  get scene(): Phaser.Scene;
  get player(): Fighter;
  get npc(): Fighter;
  get enemies(): Fighter[];
  get projectiles(): Phaser.Physics.Arcade.Group;
  get projectileRegistry(): ProjectileRegistry;
  get eKey(): Phaser.Input.Keyboard.Key;
  get rKey(): Phaser.Input.Keyboard.Key;
  get fKey(): Phaser.Input.Keyboard.Key;
  get qKey(): Phaser.Input.Keyboard.Key;
  /** The mastery ability's own key. */
  get masteryKey(): Phaser.Input.Keyboard.Key;
  get wKey(): Phaser.Input.Keyboard.Key;
  get aKey(): Phaser.Input.Keyboard.Key;
  get sKey(): Phaser.Input.Keyboard.Key;
  get dKey(): Phaser.Input.Keyboard.Key;
  get elementId(): string;
  get npcElementId(): string;
  get width(): number;
  get height(): number;
  get bounds(): Phaser.Geom.Rectangle;
  /** The arena's edge is its own plain border, not a place some mode has painted. */
  get plainEdge(): boolean;
  get isOnline(): boolean;
  get isInvasion(): boolean;
  get playerAbilities(): Ability[];
  get abilityBars(): Array<{ abilityId: string; lbl?: Phaser.GameObjects.Text; desc?: Phaser.GameObjects.Text }>;
  /** Skins: maps a Myth visual colour through that side's equipped skin. */
  mythColor(owner: Owner, base: number): number;
  /** The skin id equipped on that side, or null. */
  skinId(owner: Owner): string | null;
  spawnHitFlash(x: number, y: number, color: number): void;
  showFloatingText(x: number, y: number, text: string, color: string): void;
  buildPlayerContext(x: number, y: number): CastContext;
  setStatusIndicator(id: string, status: CustomStatus | null): void;
  /** Online: relay a press that never touches a cooldown (see `MYTH_NET_IDS`). */
  broadcastMasteryCast(id: string): void;
  /** The shop upgrade on `slot` is equipped for that side (online: the opponent's loadout). */
  hasUpgrade(owner: Owner, slot: string): boolean;
  get masteryActive(): boolean;
  get npcMasteryActive(): boolean;
  /** The mastery ability on `slot` (only `'shift'` has one), or null. */
  masteryBindFor(slot: string): string | null;
  npcMasteryBindFor(slot: string): string | null;
  /** Credits the local player's mastery progress (the adapter only counts it while they are Myth). */
  recordMasteryStat(key: string, amount: number): void;
  /** Lift every debuff off a body; answers how many there were. */
  purgeDebuffs(f: Fighter): number;
  /** Every solid thing on the field that is not a fighter, whoever made it. First person stands them up. */
  fieldThings(): Infusable[];
}

interface Tally { at: number; amount: number }

interface Bullet { owner: Owner; x: number; y: number; vx: number; vy: number; born: number; reg: RegisteredProjectile | null }
interface Grenade { owner: Owner; x0: number; y0: number; tx: number; ty: number; start: number; until: number; salvo: number }
interface Rocket { owner: Owner; x: number; y: number; vx: number; vy: number; reg: RegisteredProjectile | null; seed: number }
interface Cloud { owner: Owner; x: number; y: number; until: number; nextTickAt: number; seed: number }
/** Click+: a star a spectator threw over the wall. */
interface CrowdStar { owner: Owner; x: number; y: number; vx: number; vy: number; born: number; seed: number }
/** E+: a crack Excalibur left in the floor. */
interface Rift { owner: Owner; x0: number; y0: number; x1: number; y1: number; readyAt: number; born: number; seed: number }
/** Q+: a salvo's landing points, still smoking, for the red second blast. */
interface SpentSalvo { points: { x: number; y: number }[]; until: number }

/** Mastery: the wormhole, flying, then standing red over whoever it caught. */
interface Worm {
  owner: Owner;
  x: number; y: number; vx: number; vy: number;
  travelled: number;
  seed: number;
  trap: Trap | null;
  /** The moment it fizzled or let its captive go; it fades for `WORM_FADE_MS` after. */
  doneAt: number;
}

/** Something living in the Lands of Myth. */
interface RealmFoe {
  kind: RealmKind;
  x: number; y: number;
  hp: number;
  nextAt: number;
  /** When it last swung or threw, and when it was last hit — both 0 → 1 cues for the painters. */
  atkAt: number; hitAt: number;
  face: number;
  seed: number;
}

/** A shot in the realm: the captive's bolts at the foes, the mounted beyonders' spears at the captive. */
interface RealmShot { x: number; y: number; vx: number; vy: number; born: number; mine: boolean }

/**
 * Mastery: somebody the wormhole took. Out of the arena — hidden, untouchable and held at the
 * portal — and fighting for eight seconds in the realm, which is simulated here in its own space.
 */
interface Trap {
  owner: Owner;
  victim: Fighter;
  worm: Worm;
  start: number; until: number;
  /** The captive's position in the realm, and where it last moved. */
  rx: number; ry: number; face: number;
  foes: RealmFoe[];
  shots: RealmShot[];
  puffs: { x: number; y: number; at: number }[];
  nextSpawnAt: number; nextExtraAt: number; nextShotAt: number;
  hurtAt: number;
  kills: number;
  /** The captive is the local player: a full-screen realm and their own hands on it. */
  local: boolean;
  /** The captive is an online replica: their own machine runs their realm; this one only draws it. */
  display: boolean;
  /** The local captive's input, latched by `handleTrappedInput`. */
  aimX: number; aimY: number; fire: boolean;
  color: number;
  seed: number;
}

interface Side {
  aimX: number; aimY: number;
  shards: number;
  dealt: Tally[];
  taken: Tally[];
  lastRawTaken: number;
  cheerSleepUntil: number;
  booSleepUntil: number;
  /** Immune to stuns and slows (a rift's 3s). `unstoppable` saved and restored. */
  indomitableUntil: number;
  indomLive: boolean;
  indomHadUnstoppable: boolean;
  /** Who this side stunned, held still until the clock runs out. */
  stunHeld: Map<Fighter, number>;
  destinyUntil: number;
  destinyLive: boolean;
  yaw: number;
  gun: GunKind;
  gunRecoil: number;
  bob: number;
  hurt: number;
  salvo: number;
  /** The last time each key was pressed for real, so an echo cannot follow on its heels. */
  castAt: Record<string, number>;
  /** Bot only: the next moment it may spend a shard. */
  nextRecastAt: number;
  // Click+ Unquenched
  lastCheerAt: number;
  frenzyUntil: number;
  nextThrowAt: number;
  // E+ World Shatter
  riftSpeedUntil: number;
  // Q+ Slayer
  rapidUntil: number;
  spent: SpentSalvo | null;
  /** A shard refreshed the rifle: every headshot from here refreshes it again. */
  rifleChain: boolean;
  /** First person: a hit marker (any gun hit) and the headshot cue, both 1 → 0. */
  hitMark: number;
  headMark: number;
  /** First person: how far the horizon sits below its rest line, in px — positive is looking up. */
  pitch: number;
  /** Q+ Slayer: when the last butt slam and the last second blast went off, for the frame's cues. */
  buttAt: number;
  blastAt: number;
  // Mastery
  /** Indomitable: owed, being lived, or spent for the match. */
  stand: 'armed' | 'live' | 'spent';
  standUntil: number;
  standDealt: number;
  /** This kit holds the death floor on the body (so it only ever takes back its own). */
  floored: boolean;
  wormLastAt: number;
}

function makeSide(): Side {
  return {
    aimX: 0, aimY: 0, shards: 0, dealt: [], taken: [], lastRawTaken: NaN,
    cheerSleepUntil: 0, booSleepUntil: 0,
    indomitableUntil: 0, indomLive: false, indomHadUnstoppable: false,
    stunHeld: new Map(),
    destinyUntil: 0, destinyLive: false, yaw: 0, gun: 'pistol', gunRecoil: 0, bob: 0, hurt: 0, salvo: 0,
    castAt: {}, nextRecastAt: 0,
    lastCheerAt: -Infinity, frenzyUntil: 0, nextThrowAt: 0,
    riftSpeedUntil: 0,
    rapidUntil: 0, spent: null, rifleChain: false, hitMark: 0, headMark: 0, pitch: 0, buttAt: -Infinity, blastAt: -Infinity,
    stand: 'armed', standUntil: 0, standDealt: 0, floored: false, wormLastAt: -Infinity,
  };
}


interface Bubble { who: 'myth' | 'foe'; text: string; until: number }

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): { d: number; k: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const k = l2 === 0 ? 0 : Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return { d: Math.hypot(px - (ax + dx * k), py - (ay + dy * k)), k };
}

/**
 * Myth: an amalgam of the world's legends. A test element, reachable only from a cheat-mode save for now.
 *
 * Four of the five keys are legends carried in the hand (`MythArms`): Mjolnir on a boomerang loop,
 * Excalibur held out as a wall and swung with what it blocked, the Gorgon's head, and the Eye of
 * Horus. The fifth is Final Destiny: fifteen seconds in first person with five guns on the five keys,
 * drawn by `MythView` while the arena carries on in two dimensions underneath.
 *
 * Round it all is the **crowd**: deal 45 inside four seconds and it throws an **Echo Shard** (take 50
 * and it jeers, 10% more damage taken for 4s). A shard buys back whichever of E, R and F is pressed
 * while still on cooldown, and with Slayer it buys each gun's second act in first person.
 *
 * Both sides are mirrored. A press that never touches a cooldown (an echo, putting the Gorgon's head away,
 * letting go of Excalibur) never reaches `castAbility`, so `updateBotRecasts` makes those for the bot, and
 * `replayNet` for an online opponent.
 *
 * Myth also talks: three exchanges a match, written per opponent in `MythBanter.ts`, as speech
 * bubbles over the two heads.
 */
export class MythKit {
  readonly api: MythArenaApi;
  private readonly arms = new MythArms(this);
  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private bullets: Bullet[] = [];
  private grenades: Grenade[] = [];
  private rockets: Rocket[] = [];
  private clouds: Cloud[] = [];
  private crowdStars: CrowdStar[] = [];
  private rifts: Rift[] = [];
  /** Mastery: wormholes in flight or standing red, and the captives they hold. */
  private worms: Worm[] = [];
  private traps: Trap[] = [];
  private realmGfx: Phaser.GameObjects.Graphics | null = null;
  private realmFrameGfx: Phaser.GameObjects.Graphics | null = null;
  private realmText: Phaser.GameObjects.Text | null = null;
  private rageGfx: Phaser.GameObjects.Graphics | null = null;
  /** The crowd's frenzy, whoever earned it — a paint state, like `cheerUntil`. */
  private frenzyUntil = 0;
  /** First person: mouse travel since the last frame, read off raw `movementX`. */
  private lookDX = 0;
  private lookDY = 0;
  /** First person: Slayer's hits as billboards — a butt impact (riding its victim) or a second blast. */
  private fpsBursts: { kind: 'butt' | 'blast'; x: number; y: number; at: number; t: Fighter | null; r?: number }[] = [];
  /** First person: the last thing the kit said to the player, shown in the frame (world text is under it). */
  private fpsToast: { text: string; color: number; at: number } | null = null;
  /** First person: the player's own muzzle and tracer art, which the frame redraws from the gun and so leaves out of its picture. */
  private ownShotsFx = new Set<Phaser.GameObjects.GameObject>();
  private gunFx: MythFx;
  private tracers: { x: number; y: number; at: number; wide: number }[] = [];
  private shotTrail = new Map<RegisteredProjectile, { x: number; y: number }>();
  private hurtFrom = 0;
  /**
   * The things on the field, looked up again every few frames; where they are is read live. Kept in a
   * closure on purpose: the search walks every kit's fields, and would find its own last answer here.
   */
  private things = ((): (() => Infusable[]) => {
    let list: Infusable[] = [], wait = 0;
    return () => {
      if (--wait > 0) return list;
      wait = 6;
      list = this.api.fieldThings().filter((q) => !q.flat && q.r < 60 && !/^(projectile|shield|myth\.(bullets|grenades|rockets|crowdStars))$/.test(q.name));
      return list;
    };
  })();
  private lookListener: ((e: MouseEvent) => void) | null = null;
  private pointerWasDown = false;
  private rightWasDown = false;
  private vizT = 0;
  private matchT = 0;
  private cheerUntil = 0;
  private booUntil = 0;

  private pcol: MythColorFn;
  private ncol: MythColorFn;
  private pfx: MythFx;
  private nfx: MythFx;
  private playerAvatar: MythAvatar | null = null;
  private npcAvatar: MythAvatar | null = null;
  /** Named as an effect so Blast Infuse and first person do not count the audience as things on the field. */
  private crowdFx: MythCrowd | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private headGfx: Phaser.GameObjects.Graphics | null = null;
  private view: MythView | null = null;

  // Banter
  private banter: BanterSet | null = null;
  private banterStage = 0;
  private banterQueue: BanterLine[] = [];
  private banterNextAt = 0;
  private bubble: Bubble | null = null;
  private bubbleGfx: Phaser.GameObjects.Graphics | null = null;
  private bubbleText: Phaser.GameObjects.Text | null = null;

  constructor(api: MythArenaApi) {
    this.api = api;
    this.pcol = (base) => api.mythColor('player', base);
    this.ncol = (base) => api.mythColor('npc', base);
    this.pfx = new MythFx(api.scene, this.pcol);
    this.nfx = new MythFx(api.scene, this.ncol);
    this.gunFx = new MythFx(api.scene, this.pcol).setSink((o) => { this.ownShotsFx.add(o); o.once('destroy', () => this.ownShotsFx.delete(o)); });
    this.arms.hook();
    // A match can end mid-Destiny; the cursor must never stay captured on the next screen.
    api.scene.events.on('shutdown', () => this.stopLook());
  }

  // ── First-person mouse look ────────────────────────────────────────────────

  /** Capture the mouse for Final Destiny: the cursor vanishes and its travel turns the camera. */
  private startLook(): void {
    if (!this.lookListener) {
      this.lookListener = (e: MouseEvent) => { this.lookDX += e.movementX || 0; this.lookDY += e.movementY || 0; };
      document.addEventListener('mousemove', this.lookListener);
    }
    this.lookDX = 0;
    this.lookDY = 0;
    this.requestLock();
  }

  private requestLock(): void {
    const canvas = this.api.scene.game.canvas as HTMLCanvasElement & { requestPointerLock(): unknown };
    if (!canvas || document.pointerLockElement === canvas) return;
    try {
      const r = canvas.requestPointerLock();
      // Newer browsers return a promise that rejects without a recent gesture; the unlocked
      // fallback (edge turning) covers that, and a click asks again.
      if (r instanceof Promise) r.catch(() => {});
    } catch { /* no pointer lock here: the fallback runs */ }
  }

  private stopLook(): void {
    if (this.lookListener) {
      document.removeEventListener('mousemove', this.lookListener);
      this.lookListener = null;
    }
    this.lookDX = 0;
    this.lookDY = 0;
    this.fpsToast = null;
    if (document.pointerLockElement === this.api.scene.game.canvas) {
      try { document.exitPointerLock(); } catch { /* already gone */ }
    }
  }

  private lookLocked(): boolean {
    return document.pointerLockElement === this.api.scene.game.canvas;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  get now(): number { return this.api.scene.time.now; }
  side(owner: Owner): Side { return this.sides[owner]; }
  fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  fx(owner: Owner): MythFx { return owner === 'player' ? this.pfx : this.nfx; }
  col(owner: Owner): MythColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  avatar(owner: Owner): MythAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  is(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === 'myth' : this.api.npcElementId === 'myth';
  }
  alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private hex(color: number): string { return `#${color.toString(16).padStart(6, '0')}`; }
  body(f: Fighter): Phaser.Physics.Arcade.Body { return f.body as Phaser.Physics.Arcade.Body; }
  /** Online: the npc is the opponent's replica. Its control effects on us arrive by relay, not from here. */
  isReplica(owner: Owner): boolean { return owner === 'npc' && this.api.isOnline; }

  foes(owner: Owner): Fighter[] {
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f));
  }

  ownerOf(f: Fighter): Owner | null {
    if (f === this.api.player) return 'player';
    if (f === this.api.npc) return 'npc';
    return null;
  }

  refund(f: Fighter | null, abilityId: string): void {
    if (f?.active) f.resetCooldown(abilityId);
  }

  private deny(owner: Owner, abilityId: string | null, text: string): void {
    const f = this.fighter(owner);
    if (abilityId) this.refund(f, abilityId);
    if (owner !== 'player' || !this.alive(f)) return;
    text = this.voice(owner, text);
    this.api.showFloatingText(f.x, f.y - 46, text, this.hex(this.col(owner)(MYTH.haze)));
    this.toast(text, this.col(owner)(MYTH.haze));
    Sfx.playAt('ui-denied', f.x, { volume: 0.55 });
  }

  private text(owner: Owner, x: number, y: number, t: string, color = MYTH.haze): void {
    if (owner !== 'player') return;
    t = this.voice(owner, t);
    this.api.showFloatingText(x, y, t, this.hex(this.col(owner)(color)));
    this.toast(t, this.col(owner)(color));
  }

  /** Doom's skin re-says every line in the marine's voice (visual only). */
  private voice(owner: Owner, t: string): string {
    return this.doom(owner) ? doomLine(t) : t;
  }

  private doom(owner: Owner): boolean { return this.api.skinId(owner) === 'doom'; }

  /** Where a hit just came from: the shot that is touching, or the nearest foe. */
  private noteHurt(): void {
    const p = this.api.player, q = this.nearestShot('player', 70) ?? this.nearestFoe('player', p.x, p.y);
    if (q) this.hurtFrom = Math.atan2(q.y - p.y, q.x - p.x);
  }

  /** The player is looking through their own eyes: what the frame draws itself stays off the field. */
  inView(): boolean { return !!this.view?.isOpen(); }

  /** First person covers the world, so what the kit says to the player is printed in the frame. */
  private toast(t: string, color: number): void {
    if (this.sides.player.destinyLive) this.fpsToast = { text: t, color, at: this.now };
  }

  shake(ms: number, k: number): void { this.api.scene.cameras.main.shake(ms, k); }

  /** A shop upgrade, only while that side really is Myth. */
  up(owner: Owner, slot: string): boolean {
    return this.is(owner) && this.api.hasUpgrade(owner, slot);
  }

  focus(owner: Owner, name: 'morningstar' | 'duelist' | 'highnoon'): boolean {
    return this.is(owner) && this.api.hasFocus(owner, `myth-${name}`);
  }
  private headshotMult(owner: Owner): number { return this.focus(owner, 'highnoon') ? NOON_HEADSHOT : HEADSHOT_MULT; }

  /** Click+ Unquenched holds five. */
  private shardMax(owner: Owner): number {
    return this.up(owner, 'click') ? SHARD_MAX_UP : SHARD_MAX;
  }

  /**
   * The one place this kit lands damage. Tallies it for the crowd — except the crowd's own
   * stars (`noTally`), which would otherwise feed the frenzy that throws them.
   */
  hit(owner: Owner, t: Fighter, dmg: number, o: { trueDamage?: boolean; aoe?: boolean; noTally?: boolean; dot?: boolean } = {}): void {
    if (!this.alive(t) || dmg <= 0) return;
    t.takeDamage(Math.round(dmg), { pierce: o.trueDamage, trueDamage: o.trueDamage, aoe: o.aoe, dot: o.dot });
    if (!o.noTally) this.tally(owner, dmg);
    // Mastery stat: damage dealt from first person.
    if (owner === 'player' && this.sides.player.destinyLive) this.api.recordMasteryStat('fpsDamage', Math.round(dmg));
  }

  /** Damage this side dealt, for the crowd's cheer and for Indomitable's second breath. */
  private tally(owner: Owner, dmg: number): void {
    const s = this.side(owner);
    s.dealt.push({ at: this.now, amount: dmg });
    if (s.stand === 'live') s.standDealt += dmg;
  }

  /** A stun this kit owns. Skipped for a replica's effects on us — the relay carries them. */
  stun(owner: Owner, t: Fighter, ms: number): void {
    if (!this.alive(t) || t.unstoppable) return;
    if (this.isReplica(owner) && t === this.api.player) return;
    const wall = Date.now() + ms;
    t.stunnedUntil = Math.max(t.stunnedUntil, wall);
    t.disarmedUntil = Math.max(t.disarmedUntil, wall);
    this.side(owner).stunHeld.set(t, Math.max(this.side(owner).stunHeld.get(t) ?? 0, this.now + ms));
  }

  /** Spend a shard, or say why not. */
  private spend(owner: Owner): boolean {
    const s = this.side(owner);
    if (s.shards <= 0) { this.deny(owner, null, 'NO ECHO SHARD'); return false; }
    s.shards -= 1;
    if (owner === 'player') this.api.recordMasteryStat('shardsSpent', 1);
    const f = this.fighter(owner);
    if (this.alive(f)) {
      this.fx(owner).starSpray(f.x, f.y - 40, 6, 24, 380, 12, MYTH.shard);
      Sfx.playAt('shard-gain', f.x, { rate: 1.35, volume: 0.5 });
    }
    // E+ World Shatter: any shard, on any key, mends every rift at once.
    if (this.up(owner, 'e')) {
      let any = false;
      for (const r of this.rifts) if (r.owner === owner && r.readyAt > this.now) { r.readyAt = this.now; any = true; }
      if (any && this.alive(f)) this.text(owner, f.x, f.y - 74, 'RIFTS RESET', MYTH.gold);
    }
    return true;
  }

  /** The nearest living foe to a point, or null. */
  nearestFoe(owner: Owner, x: number, y: number, maxD = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bestD = maxD;
    for (const t of this.foes(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestD) { best = t; bestD = d; }
    }
    return best;
  }

  relay(owner: Owner, id: string): void {
    if (owner === 'player') this.api.broadcastMasteryCast(id);
  }

  aimAt(owner: Owner, tx: number, ty: number): void { const s = this.side(owner); s.aimX = tx; s.aimY = ty; }

  /** Which way that side faces: the cursor, an online opponent's own facing, or a bot's target. */
  aimAngle(owner: Owner): number {
    const s = this.side(owner), f = this.fighter(owner);
    if (s.destinyLive) return s.yaw;
    if (owner === 'npc') {
      if (this.api.isOnline) return f.facingAngle;
      const t = this.foes('npc')[0];
      if (t) return Math.atan2(t.y - f.y, t.x - f.x);
    }
    return Math.atan2(s.aimY - f.y, s.aimX - f.x);
  }

  /** The nearest shot aimed against this side within `r` of it: the shared group, then other kits' own. */
  nearestShot(owner: Owner, r: number): { x: number; y: number } | null {
    const f = this.fighter(owner);
    let best: { x: number; y: number } | null = null, bestD = r;
    for (const child of this.api.projectiles.getChildren()) {
      const pr = child as Phaser.Physics.Arcade.Image & { isFromPlayer?: boolean };
      if (!pr.active || (owner === 'npc' ? !pr.isFromPlayer : pr.isFromPlayer)) continue;
      const d = Math.hypot(pr.x - f.x, pr.y - f.y);
      if (d < bestD) { best = pr; bestD = d; }
    }
    const reg = this.api.projectileRegistry.nearest(owner === 'player' ? 'npc' : 'player', f.x, f.y, bestD);
    return reg ? { x: reg.getX(), y: reg.getY() } : best;
  }

  giveShard(owner: Owner): void { const s = this.side(owner); s.shards = Math.min(this.shardMax(owner), s.shards + 1); }

  /** A shard for a key still on cooldown: it is ready again at once. False when there is nothing to buy back. */
  private echo(owner: Owner, id: string): boolean {
    const f = this.fighter(owner), s = this.side(owner);
    if (s.shards <= 0 || f.getCooldownRatio(id) >= 1 || this.now - (s.castAt[id] ?? -Infinity) < ECHO_GAP_MS) return false;
    if (!this.spend(owner)) return false;
    this.relay(owner, 'myth-echo');
    f.resetCooldown(id);
    this.fx(owner).ring(f.x, f.y, 10, 40, 320, MYTH.shard, 2.5, 10);
    return true;
  }

  /** The target's vulnerability from pistol stacks, 0–0.2. */
  private vulnOf(t: Fighter): number {
    return Date.now() < t.mythVulnUntil ? t.mythVulnStacks * VULN_PER_STACK : 0;
  }

  // ── Reset ──────────────────────────────────────────────────────────────────

  reset(): void {
    // Fighters are rebuilt per match, so only references are dropped here — nothing is
    // written back onto bodies that may already be gone.
    this.sides = { player: makeSide(), npc: makeSide() };
    this.stopLook();
    for (const b of this.bullets) if (b.reg) this.api.projectileRegistry.remove(b.reg);
    for (const r of this.rockets) if (r.reg) this.api.projectileRegistry.remove(r.reg);
    this.arms.reset();
    this.bullets = []; this.grenades = []; this.rockets = []; this.clouds = [];
    this.crowdStars = []; this.rifts = []; this.frenzyUntil = 0;
    this.fpsBursts = []; this.tracers = []; this.shotTrail.clear(); this.ownShotsFx.clear();
    // Captives belong to bodies rebuilt per match: forget them, never write back onto them.
    this.worms = []; this.traps = [];
    this.realmGfx?.destroy(); this.realmGfx = null;
    this.realmFrameGfx?.destroy(); this.realmFrameGfx = null;
    this.realmText?.destroy(); this.realmText = null;
    this.rageGfx?.destroy(); this.rageGfx = null;
    this.pointerWasDown = false; this.rightWasDown = false;
    this.vizT = 0; this.matchT = 0; this.cheerUntil = 0; this.booUntil = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.crowdFx?.destroy(); this.crowdFx = null;
    this.groundGfx?.destroy(); this.groundGfx = null;
    this.airGfx?.destroy(); this.airGfx = null;
    this.headGfx?.destroy(); this.headGfx = null;
    this.view?.destroy(); this.view = null;
    this.banter = null; this.banterStage = 0; this.banterQueue = []; this.banterNextAt = 0; this.bubble = null;
    this.bubbleGfx?.destroy(); this.bubbleGfx = null;
    this.bubbleText?.destroy(); this.bubbleText = null;
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  handleInput(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    void time;
    if (this.api.elementId !== 'myth') return;
    const s = this.sides.player;
    const p = this.api.player;
    this.lastMouseX = mouseX;
    this.lastMouseY = mouseY;
    const right = pointer.rightButtonDown();
    const down = pointer.isDown && !right;
    const rightClicked = right && !this.rightWasDown;
    this.pointerWasDown = down;
    this.rightWasDown = right;
    if (!this.alive(p)) return;

    if (s.destinyLive) {
      // First person: the crosshair is pinned to the centre of the screen and the mouse turns
      // the camera, like any shooter — every shot goes straight down the facing.
      if (!this.lookLocked() && (down || right) && !this.pointerWasDownBefore) this.requestLock();
      this.pointerWasDownBefore = down || right;
      s.aimX = p.x + Math.cos(s.yaw) * 320;
      s.aimY = p.y + Math.sin(s.yaw) * 320;
      const ctx = this.api.buildPlayerContext(s.aimX, s.aimY);
      const slayer = this.up('player', 'q');
      if (down) {
        // Q+ Slayer's rapid fire: the pistol's cooldown counts as done at half way.
        if (this.now < s.rapidUntil && p.getCooldownRatio('myth-pistol') >= 0.5) p.resetCooldown('myth-pistol');
        p.castAbility('myth-pistol', ctx);
      }
      if (rightClicked && slayer) this.doRapid('player');
      // Each gun key: ready, it fires; on cooldown, with Slayer and a shard, it is that gun's second act.
      const gunKey = (key: Phaser.Input.Keyboard.Key, id: string, recast: () => boolean): void => {
        if (!Phaser.Input.Keyboard.JustDown(key)) return;
        // No shard-count gate here: the recast itself says why it cannot go (no shard, nothing to re-aim).
        if (slayer && p.getCooldownRatio(id) < 1) { recast(); return; }
        p.castAbility(id, ctx);
      };
      gunKey(this.api.eKey, 'myth-shotgun', () => this.doButt('player'));
      gunKey(this.api.rKey, 'myth-grenades', () => this.doRegrenade('player'));
      gunKey(this.api.fKey, 'myth-rifle', () => this.doRifleRefresh('player'));
      gunKey(this.api.qKey, 'myth-rocket', () => this.doReaim('player', s.aimX, s.aimY));
      return;
    }
    this.pointerWasDownBefore = down || right;

    s.aimX = mouseX;
    s.aimY = mouseY;
    const ctx = this.api.buildPlayerContext(mouseX, mouseY);
    // Mastery: C throws the portal.
    if (this.hasWormhole('player') && Phaser.Input.Keyboard.JustDown(this.api.masteryKey)) this.doWormhole('player', mouseX, mouseY);
    /** Ready, it casts; on cooldown with a shard in hand, it is bought back and cast again. */
    const press = (id: string): void => {
      if (p.getCooldownRatio(id) < 1) this.echo('player', id);
      if (p.castAbility(id, ctx)) s.castAt[id] = this.now;
    };
    if (Phaser.Input.Keyboard.JustDown(this.api.eKey) && !this.arms.guarding('player')) press('myth-excalibur');
    if (this.arms.guarding('player')) {
      if (!this.api.eKey.isDown && this.arms.guardAge('player') >= GUARD_TAP_MS) this.arms.release('player');
      // Both hands are on the blade.
      return;
    }
    // Held: thrown again each time it is back in the hand.
    if (down && !this.arms.hammerOut('player')) p.castAbility('myth-mjolnir', ctx);
    if (Phaser.Input.Keyboard.JustDown(this.api.rKey) && !this.arms.lower('player')) press('myth-gorgon');
    if (Phaser.Input.Keyboard.JustDown(this.api.fKey)) press('myth-horus');
    if (Phaser.Input.Keyboard.JustDown(this.api.qKey)) p.castAbility('myth-destiny', ctx);
  }

  private pointerWasDownBefore = false;

  /** Online: where the local player is really aiming — the facing in first person, not the cursor. */
  netAim(): { x: number; y: number } | null {
    const s = this.sides.player;
    if (this.api.elementId !== 'myth' || !s.destinyLive) return null;
    return { x: s.aimX, y: s.aimY };
  }

  /** First person: WASD walks relative to where you look. ArenaScene hands over the body while this is true. */
  ownsPlayerMovement(): boolean {
    return (this.api.elementId === 'myth' && this.sides.player.destinyLive) || this.ownsPlayerInput();
  }

  /** The velocity for this frame, given the fighter's speed already multiplied through. */
  playerVelocity(speed: number): { vx: number; vy: number } {
    // A captive's body waits at the portal; WASD walks them through the realm instead.
    if (this.ownsPlayerInput()) return { vx: 0, vy: 0 };
    const s = this.sides.player;
    let fwd = 0;
    let strafe = 0;
    if (this.api.wKey.isDown) fwd += 1;
    if (this.api.sKey.isDown) fwd -= 1;
    if (this.api.dKey.isDown) strafe += 1;
    if (this.api.aKey.isDown) strafe -= 1;
    if (fwd !== 0 && strafe !== 0) { fwd *= 0.7071; strafe *= 0.7071; }
    const ca = Math.cos(s.yaw);
    const sa = Math.sin(s.yaw);
    return { vx: (ca * fwd - sa * strafe) * speed, vy: (sa * fwd + ca * strafe) * speed };
  }

  // ── The four legends (`MythArms`) ──────────────────────────────────────────

  doMjolnir(owner: Owner, tx: number, ty: number): void { this.arms.throwHammer(owner, tx, ty); }
  doExcalibur(owner: Owner, tx: number, ty: number): void { this.arms.raise(owner, tx, ty); }
  doGorgon(owner: Owner, tx: number, ty: number): void { this.arms.unveil(owner, tx, ty); }
  doHorus(owner: Owner): void { this.arms.openEye(owner); }

  /** E+: a new rift, ready at once; the oldest of that side's goes when there are too many. */
  addRift(owner: Owner, x0: number, y0: number, x1: number, y1: number): void {
    const b = this.api.bounds;
    const cx = (v: number) => Phaser.Math.Clamp(v, b.x + 8, b.right - 8);
    const cy = (v: number) => Phaser.Math.Clamp(v, b.y + 8, b.bottom - 8);
    this.rifts.push({ owner, x0: cx(x0), y0: cy(y0), x1: cx(x1), y1: cy(y1), readyAt: this.now, born: this.now, seed: Math.random() * 999 });
    const mine = this.rifts.filter((r) => r.owner === owner);
    if (mine.length > RIFT_MAX) this.rifts.splice(this.rifts.indexOf(mine[0]), 1);
    this.fx(owner).starSpray((x0 + x1) / 2, (y0 + y1) / 2, 8, 40, 420, 9, MYTH.gold);
    Sfx.playAt('hit-heavy', (x0 + x1) / 2, { rate: 0.6, volume: 0.5 });
  }

  /** Indomitable: `unstoppable` for as long as the clock runs, then whatever it was before. */
  private updateIndomitable(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!f || !f.active) continue;
      const want = this.now < s.indomitableUntil && this.alive(f);
      if (want && !s.indomLive) {
        s.indomLive = true;
        s.indomHadUnstoppable = f.unstoppable;
        f.unstoppable = true;
        // Whatever already had hold of us lets go.
        if (!this.isReplica(owner)) { f.stunnedUntil = 0; f.disarmedUntil = Math.min(f.disarmedUntil, Date.now()); }
        this.avatar(owner)?.setDetermined(true);
      } else if (!want && s.indomLive) {
        s.indomLive = false;
        f.unstoppable = s.indomHadUnstoppable;
        this.avatar(owner)?.setDetermined(false);
      } else if (want) {
        f.unstoppable = true;
      }
    }
  }

  // ── Q — Final Destiny ──────────────────────────────────────────────────────

  doDestiny(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) { this.refund(f, 'myth-destiny'); return; }
    const s = this.side(owner);
    if (s.destinyLive) { this.refund(f, 'myth-destiny'); return; }
    s.destinyLive = true;
    s.destinyUntil = this.now + (this.focus(owner, 'highnoon') ? NOON_MS : DESTINY_MS);
    s.yaw = Math.atan2(ty - f.y, tx - f.x);
    s.gun = 'pistol';
    s.gunRecoil = 0;
    s.bob = 0;
    s.hurt = 0;
    s.lastRawTaken = f.rawDamageTaken;
    s.rapidUntil = 0;
    s.spent = null;
    s.rifleChain = false;
    s.hitMark = 0;
    s.headMark = 0;
    s.pitch = 0;
    // Everything in the hands steps aside: five guns are the whole kit now.
    this.arms.sheathe(owner);
    const av = this.avatar(owner);
    av?.setGun('pistol');
    av?.setHold('brace');
    av?.setBlade(false);
    this.fx(owner).ring(f.x, f.y, 10, 70, 600, MYTH.gold, 3, 10);
    this.fx(owner).starSpray(f.x, f.y, 14, 60, 700, 10);
    Sfx.playAt('reload', f.x, { rate: 0.9, volume: 1 });
    if (owner === 'player') {
      this.ensureView().show();
      this.startLook();
      this.relabelBars(true);
      this.text(owner, f.x, f.y - 50, 'FINAL DESTINY', MYTH.gold);
    }
  }

  private endDestiny(owner: Owner): void {
    const s = this.side(owner);
    if (!s.destinyLive) return;
    s.destinyLive = false;
    const av = this.avatar(owner);
    av?.setGun(null);
    av?.setHold(null);
    const f = this.fighter(owner);
    if (this.alive(f)) {
      this.fx(owner).ring(f.x, f.y, 10, 50, 500, MYTH.haze, 2.5, 10);
      Sfx.playAt('reload', f.x, { rate: 1.2, volume: 0.6 });
    }
    s.rapidUntil = 0;
    s.rifleChain = false;
    if (owner === 'player') {
      this.view?.hide();
      this.stopLook();
      this.relabelBars(false);
    }
  }

  private gunArt(owner: Owner): MythFx { return owner === 'player' ? this.gunFx : this.nfx; }
  private trace(owner: Owner, wide: number, x0: number, y0: number, x1: number, y1: number): void {
    this.gunArt(owner).tracer(x0, y0, x1, y1);
    if (owner === 'player') this.tracers.push({ x: x1, y: y1, at: this.now, wide });
  }

  private gunReady(owner: Owner, kind: GunKind, abilityId: string): Fighter | null {
    const f = this.fighter(owner);
    const s = this.side(owner);
    if (!this.alive(f)) { this.refund(f, abilityId); return null; }
    if (!s.destinyLive) { this.deny(owner, abilityId, 'ONLY IN FINAL DESTINY'); return null; }
    s.gun = kind;
    s.gunRecoil = 1;
    this.avatar(owner)?.setGun(kind);
    this.avatar(owner)?.recoil();
    return f;
  }

  private aimOf(owner: Owner, f: Fighter, tx: number, ty: number): number {
    const s = this.side(owner);
    s.aimX = tx; s.aimY = ty;
    return Math.atan2(ty - f.y, tx - f.x);
  }

  doPistol(owner: Owner, tx: number, ty: number): void {
    const f = this.gunReady(owner, 'pistol', 'myth-pistol');
    if (!f) return;
    const ang = this.aimOf(owner, f, tx, ty);
    const b: Bullet = {
      owner, x: f.x + Math.cos(ang) * 22, y: f.y + Math.sin(ang) * 22,
      vx: Math.cos(ang) * PISTOL_SPEED, vy: Math.sin(ang) * PISTOL_SPEED, born: this.now, reg: null,
    };
    const reg: RegisteredProjectile = {
      owner, getX: () => b.x, getY: () => b.y, damage: PISTOL_DAMAGE,
      steal: () => { const i = this.bullets.indexOf(b); if (i >= 0) this.bullets.splice(i, 1); },
    };
    b.reg = reg;
    this.api.projectileRegistry.add(reg);
    this.bullets.push(b);
    this.gunArt(owner).muzzle(f.x, f.y, ang, 8);
  }

  doShotgun(owner: Owner, tx: number, ty: number): void {
    const f = this.gunReady(owner, 'shotgun', 'myth-shotgun');
    if (!f) return;
    const ang = this.aimOf(owner, f, tx, ty);
    const totals = new Map<Fighter, number>();
    const fx = this.fx(owner);
    for (let i = 0; i < SHOT_PELLETS; i++) {
      const a = ang + (i / (SHOT_PELLETS - 1) - 0.5) * 2 * SHOT_HALF;
      const x1 = f.x + Math.cos(a) * SHOT_RANGE;
      const y1 = f.y + Math.sin(a) * SHOT_RANGE;
      let best: Fighter | null = null;
      let bestK = 2;
      for (const t of this.foes(owner)) {
        const r = FIGHTER_R * (t.sizeMult || 1);
        const { d, k } = segDist(t.x, t.y, f.x, f.y, x1, y1);
        if (d <= SHOT_RAY_W + r && k < bestK) { best = t; bestK = k; }
      }
      const ex = best ? f.x + (x1 - f.x) * bestK : x1;
      const ey = best ? f.y + (y1 - f.y) * bestK : y1;
      this.trace(owner, 1.6, f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 20, ex, ey);
      if (best) totals.set(best, (totals.get(best) ?? 0) + SHOT_DAMAGE * (1 + 2 * this.vulnOf(best)));
    }
    for (const [t, dmg] of totals) {
      this.hit(owner, t, dmg);
      this.side(owner).hitMark = 1;
      this.api.spawnHitFlash(t.x, t.y, this.col(owner)(MYTH.star));
      if (this.vulnOf(t) > 0) this.text(owner, t.x, t.y - 44, `VULNERABLE ×${(1 + 2 * this.vulnOf(t)).toFixed(2)}`, MYTH.red);
    }
    this.gunArt(owner).muzzle(f.x, f.y, ang, 16);
    this.shake(120, 0.004);
    Sfx.playAt('shotgun', f.x, { volume: 1 });
  }

  doGrenades(owner: Owner, tx: number, ty: number): void {
    const f = this.gunReady(owner, 'launcher', 'myth-grenades');
    if (!f) return;
    const ang = this.aimOf(owner, f, tx, ty);
    const s = this.side(owner);
    s.salvo += 1;
    const b = this.api.bounds;
    const points: { x: number; y: number }[] = [];
    for (let i = 0; i < GREN_COUNT; i++) {
      const a = ang + (i - (GREN_COUNT - 1) / 2) * GREN_HALF;
      const lx = Phaser.Math.Clamp(f.x + Math.cos(a) * GREN_RANGE, b.x + 10, b.right - 10);
      const ly = Phaser.Math.Clamp(f.y + Math.sin(a) * GREN_RANGE, b.y + 10, b.bottom - 10);
      this.grenades.push({ owner, x0: f.x, y0: f.y, tx: lx, ty: ly, start: this.now + i * 60, until: this.now + i * 60 + GREN_FLIGHT_MS, salvo: s.salvo });
      points.push({ x: lx, y: ly });
    }
    // Q+ Slayer: where they will lie, smoking, for the red second blast.
    s.spent = { points, until: this.now + (GREN_COUNT - 1) * 60 + GREN_FLIGHT_MS + REGREN_WINDOW_MS };
    this.gunArt(owner).muzzle(f.x, f.y, ang, 10);
    Sfx.playAt('grenade-throw', f.x, { volume: 0.9 });
  }

  doRifle(owner: Owner, tx: number, ty: number): void {
    const f = this.gunReady(owner, 'rifle', 'myth-rifle');
    if (!f) return;
    const ang = this.aimOf(owner, f, tx, ty);
    const x1 = f.x + Math.cos(ang) * RIFLE_RANGE;
    const y1 = f.y + Math.sin(ang) * RIFLE_RANGE;
    const s = this.side(owner);
    let anyHead = false;
    for (const t of this.foes(owner)) {
      const r = FIGHTER_R * (t.sizeMult || 1);
      const { d } = segDist(t.x, t.y, f.x, f.y, x1, y1);
      if (d > RIFLE_HALF_W + r) continue;
      const head = d <= HEADSHOT_R;
      this.hit(owner, t, head ? RIFLE_DAMAGE * this.headshotMult(owner) : RIFLE_DAMAGE);
      this.api.spawnHitFlash(t.x, t.y, this.col(owner)(head ? MYTH.gold : MYTH.star));
      s.hitMark = 1;
      if (head) {
        anyHead = true;
        s.headMark = 1;
        this.fx(owner).headshot(t.x, t.y);
        this.text(owner, t.x, t.y - 46, `HEADSHOT ${Math.round(RIFLE_DAMAGE * this.headshotMult(owner))}`, MYTH.gold);
      }
    }
    if (anyHead) {
      Sfx.playAt('hit-heavy', f.x, { rate: 1.7, volume: 0.8 });
      Sfx.playAt('sparkle', f.x, { rate: 1.3, volume: 0.7 });
    }
    // Q+ Slayer: a shard-refreshed rifle stays hot for as long as the headshots keep coming.
    if (s.rifleChain) {
      if (anyHead) {
        this.refund(f, 'myth-rifle');
        this.text(owner, f.x, f.y - 60, 'CHAIN — RIFLE READY', MYTH.gold);
      } else {
        s.rifleChain = false;
      }
    }
    this.trace(owner, 3.4, f.x + Math.cos(ang) * 24, f.y + Math.sin(ang) * 24, x1, y1);
    this.gunArt(owner).muzzle(f.x, f.y, ang, 12);
    this.shake(100, 0.003);
    Sfx.playAt('air-snipe', f.x, { rate: 0.8, volume: 1 });
  }

  doRocket(owner: Owner, tx: number, ty: number): void {
    const f = this.gunReady(owner, 'rocket', 'myth-rocket');
    if (!f) return;
    const ang = this.aimOf(owner, f, tx, ty);
    const r: Rocket = {
      owner, x: f.x + Math.cos(ang) * 26, y: f.y + Math.sin(ang) * 26,
      vx: Math.cos(ang) * ROCKET_SPEED, vy: Math.sin(ang) * ROCKET_SPEED, reg: null, seed: Math.random() * 999,
    };
    const reg: RegisteredProjectile = {
      owner, getX: () => r.x, getY: () => r.y, damage: ROCKET_DAMAGE,
      steal: () => { const i = this.rockets.indexOf(r); if (i >= 0) this.rockets.splice(i, 1); },
    };
    r.reg = reg;
    this.api.projectileRegistry.add(reg);
    this.rockets.push(r);
    this.gunArt(owner).muzzle(f.x, f.y, ang, 18);
    this.shake(160, 0.004);
    Sfx.playAt('mortar-launch', f.x, { rate: 0.7, volume: 1 });
  }

  // ── Q+ Slayer: the guns' second acts ───────────────────────────────────────
  //
  // Each is a press on a gun that is cooling down (right-click for the pistol), costs a shard,
  // and touches no cooldown of its own. All refuse outside Final Destiny.

  private slayerReady(owner: Owner): Fighter | null {
    const f = this.fighter(owner);
    const s = this.side(owner);
    if (!this.alive(f) || !s.destinyLive || !this.up(owner, 'q')) return null;
    return f;
  }

  /** Right-click: a shard for five seconds of the pistol at double rate. */
  doRapid(owner: Owner): boolean {
    const f = this.slayerReady(owner);
    const s = this.side(owner);
    if (!f) return false;
    if (this.now < s.rapidUntil) { this.deny(owner, null, 'ALREADY RAPID'); return false; }
    if (!this.spend(owner)) return false;
    s.rapidUntil = this.now + RAPID_MS;
    this.relay(owner, 'myth-rapid');
    this.text(owner, f.x, f.y - 50, 'RAPID FIRE', MYTH.gold);
    Sfx.playAt('reload', f.x, { rate: 1.5, volume: 0.8 });
    return true;
  }

  /** The salvo still waiting for a second blast — landed, inside its window, with Slayer. */
  private liveSpent(owner: Owner): SpentSalvo | null {
    const s = this.side(owner);
    if (!s.spent || this.now >= s.spent.until || !s.destinyLive || !this.up(owner, 'q')) return null;
    if (this.grenades.some((g) => g.owner === owner)) return null;
    return s.spent;
  }

  /** E on cooldown: a shard to drive the shotgun's butt into whoever is in front — 8 and a 3s stun. */
  doButt(owner: Owner): boolean {
    const f = this.slayerReady(owner);
    if (!f) return false;
    if (!this.spend(owner)) return false;
    const s = this.side(owner);
    const ang = Math.atan2(s.aimY - f.y, s.aimX - f.x);
    s.gun = 'shotgun';
    s.buttAt = this.now;
    this.relay(owner, 'myth-butt');
    const fx = this.fx(owner);
    fx.cut(f.x, f.y, ang, BUTT_R, 1, 0);
    let any = false;
    for (const t of this.foes(owner)) {
      const r = FIGHTER_R * (t.sizeMult || 1);
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d > BUTT_R + r) continue;
      const da = Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - ang);
      if (Math.abs(da) > BUTT_HALF + r / Math.max(1, d)) continue;
      this.hit(owner, t, BUTT_DAMAGE);
      this.stun(owner, t, BUTT_STUN_MS);
      s.hitMark = 1;
      fx.tipHit(t.x, t.y);
      this.text(owner, t.x, t.y - 44, 'STUNNED 3s', MYTH.red);
      this.fpsBursts.push({ kind: 'butt', x: t.x, y: t.y, at: this.now, t });
      any = true;
    }
    if (!any) this.text(owner, f.x, f.y - 44, 'GUN BUTT — MISSED', MYTH.haze);
    this.avatar(owner)?.play('punch', ang, 220);
    Sfx.playAt(any ? 'hit-heavy' : 'slash', f.x, { rate: 0.7, volume: 0.9 });
    this.shake(120, any ? 0.006 : 0.002);
    return true;
  }

  /** R on cooldown: a shard to set the last salvo off again where it lies — bigger, and red. */
  doRegrenade(owner: Owner): boolean {
    const f = this.slayerReady(owner);
    const s = this.side(owner);
    if (!f) return false;
    const sp = s.spent;
    if (!sp || this.now >= sp.until || this.grenades.some((g) => g.owner === owner)) {
      this.deny(owner, null, 'NO SPENT GRENADES');
      return false;
    }
    if (!this.spend(owner)) return false;
    s.spent = null;
    s.blastAt = this.now;
    this.relay(owner, 'myth-regrenade');
    this.text(owner, f.x, f.y - 50, 'DETONATED AGAIN', MYTH.red);
    const fx = this.fx(owner);
    for (const pt of sp.points) {
      fx.redExplosion(pt.x, pt.y, splashOf(f, REGREN_R));
      this.fpsBursts.push({ kind: 'blast', x: pt.x, y: pt.y, at: this.now, t: null, r: splashOf(f, REGREN_R) });
      for (const t of this.foes(owner)) {
        const r = FIGHTER_R * (t.sizeMult || 1);
        if (Math.hypot(t.x - pt.x, t.y - pt.y) > splashOf(f, REGREN_R) + r) continue;
        this.hit(owner, t, REGREN_DAMAGE, { aoe: true });
        s.hitMark = 1;
      }
    }
    this.shake(260, 0.007);
    Sfx.playAt('explosion-large', f.x, { rate: 1.1, volume: 0.9 });
    return true;
  }

  /** F on cooldown: a shard for the rifle back now — and every headshot after refunds it again. */
  doRifleRefresh(owner: Owner): boolean {
    const f = this.slayerReady(owner);
    if (!f) return false;
    if (!this.spend(owner)) return false;
    this.refund(f, 'myth-rifle');
    this.side(owner).rifleChain = true;
    this.relay(owner, 'myth-rifle-refresh');
    this.text(owner, f.x, f.y - 50, 'RIFLE READY — HEADSHOTS CHAIN', MYTH.gold);
    Sfx.playAt('reload', f.x, { rate: 1.2, volume: 0.9 });
    return true;
  }

  /** Q on cooldown: a shard to turn every rocket in the air onto the aim, flying twice as fast. */
  doReaim(owner: Owner, tx: number, ty: number): boolean {
    const f = this.slayerReady(owner);
    if (!f) return false;
    const mine = this.rockets.filter((r) => r.owner === owner);
    if (mine.length === 0) { this.deny(owner, null, 'NO ROCKET IN THE AIR'); return false; }
    if (!this.spend(owner)) return false;
    this.relay(owner, 'myth-reaim');
    // The point the crosshair is on: down the aim from the caster, out to the wall.
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const b = this.api.bounds;
    const reach = (lim: number, p: number, d: number): number => (d === 0 ? Infinity : (lim - p) / d);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const k = Math.max(0, Math.min(
      ca > 0 ? reach(b.right - 8, f.x, ca) : reach(b.x + 8, f.x, ca),
      sa > 0 ? reach(b.bottom - 8, f.y, sa) : reach(b.y + 8, f.y, sa),
    ));
    const ax = f.x + ca * k;
    const ay = f.y + sa * k;
    for (const r of mine) {
      const a = Math.atan2(ay - r.y, ax - r.x);
      r.vx = Math.cos(a) * ROCKET_SPEED * REAIM_SPEED_MULT;
      r.vy = Math.sin(a) * ROCKET_SPEED * REAIM_SPEED_MULT;
      this.fx(owner).ring(r.x, r.y, 6, 34, 300, MYTH.red, 2.5, 10);
    }
    this.text(owner, f.x, f.y - 50, 'RE-AIMED', MYTH.red);
    Sfx.playAt('mortar-launch', f.x, { rate: 1.3, volume: 0.6 });
    return true;
  }

  // ── Mastery ────────────────────────────────────────────────────────────────

  excaliburStat(owner: Owner): void {
    if (owner === 'player') this.api.recordMasteryStat('excaliburSlashes', 1);
  }

  /** Which slot Wormhole was dropped on, or null. */
  private hasWormhole(owner: Owner): boolean {
    if (!this.is(owner) || !this.masteryOn(owner)) return false;
    return (owner === 'player' ? this.api.masteryBindFor('shift') : this.api.npcMasteryBindFor('shift')) === WORMHOLE_ID;
  }

  private wormReady(owner: Owner): boolean {
    return this.now - this.side(owner).wormLastAt >= WORM_CD_MS;
  }

  /**
   * Indomitable. While it is owed the kit holds a death floor of 1 on the body, written fresh
   * every frame so a mastery switched off — or a body that is not Myth any more — never keeps
   * it. The hit that should have killed is caught at 1 HP; that starts eight enraged seconds.
   * Deal 75 inside them and the crowd gives a second breath at full health. Fail, and the death
   * the floor held off arrives. Once a match.
   */
  private updateStand(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!f) continue;
      const owed = this.is(owner) && this.masteryOn(owner) && s.stand !== 'spent' && f.active;
      if (owed) {
        f.minHpFloor = Math.max(f.minHpFloor, 1);
        s.floored = true;
      } else if (s.floored) {
        if (f.active) f.minHpFloor = 0;
        s.floored = false;
      }
      if (s.stand === 'armed' && owed && f.hp > 0 && f.hp <= 1) this.beginStand(owner);
      if (s.stand !== 'live') continue;
      if (this.isReplica(owner)) {
        // Their own machine decides how it ends; this is only a fallback if the word never comes.
        if (this.now >= s.standUntil + 2500) s.stand = 'spent';
      } else if (this.now >= s.standUntil) {
        this.endStand(owner, s.standDealt >= STAND_GOAL);
      }
    }
  }

  private beginStand(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.stand !== 'armed') return;
    s.stand = 'live';
    s.standUntil = this.now + STAND_MS;
    s.standDealt = 0;
    this.relay(owner, 'myth-stand');
    this.avatar(owner)?.setDetermined(true);
    this.avatar(owner)?.play('flex', undefined, 500);
    const fx = this.fx(owner);
    fx.ring(f.x, f.y, 10, 90, 600, MYTH.red, 4, 10);
    fx.starSpray(f.x, f.y, 14, 60, 600, 10, MYTH.red);
    this.booUntil = 0;
    this.cheerUntil = this.now + CHEER_MS;
    this.shake(260, 0.006);
    Sfx.playAt('roar', f.x, { rate: 1.3, volume: 0.8 });
    Sfx.playAt('status-debuff', f.x, { rate: 0.6, volume: 0.8 });
    this.text(owner, f.x, f.y - 70, `INDOMITABLE — DEAL ${STAND_GOAL}`, MYTH.red);
  }

  /** The eight seconds are up: a second breath, or the death they were holding off. */
  private endStand(owner: Owner, breath: boolean): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.stand = 'spent';
    this.avatar(owner)?.setDetermined(this.now < s.indomitableUntil);
    if (f.active) f.minHpFloor = 0;
    s.floored = false;
    if (breath) {
      this.relay(owner, 'myth-stand-breath');
      if (f.active) f.hp = f.maxHp;
      const fx = this.fx(owner);
      fx.ring(f.x, f.y, 10, 110, 700, MYTH.gold, 4, 10);
      fx.starSpray(f.x, f.y, 18, 80, 800, 10, MYTH.gold);
      fx.shardGain(f.x, f.y);
      this.cheerUntil = this.now + CHEER_MS * 1.5;
      this.shake(200, 0.004);
      Sfx.playAt('reward-big', f.x, { rate: 1.0, volume: 0.9 });
      this.text(owner, f.x, f.y - 74, 'SECOND BREATH!', MYTH.gold);
      return;
    }
    this.relay(owner, 'myth-stand-fall');
    this.booUntil = this.now + BOO_MS;
    this.text(owner, f.x, f.y - 70, 'THE LEGEND FALLS', MYTH.red);
    // The death the floor held off. Nothing to resolve but the health itself.
    if (f.active && !f.immortal && f.hp > 0) {
      f.hp = 0;
      f.emit('defeated');
      Sfx.playAt(f.isPlayerFighter ? 'death-player' : 'death-npc', f.x);
    }
  }

  /**
   * Wormhole — a portal thrown straight ahead. It flies until it catches someone, hits a wall or
   * runs out of reach; a catch stands it upright and red where it is, with the foe inside. Its
   * own clock, so it is relayed rather than cast; `relayed` skips the clock (the peer checked it).
   */
  doWormhole(owner: Owner, tx: number, ty: number, relayed = false): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    if (!this.alive(f)) return;
    if (s.destinyLive) { this.deny(owner, null, 'NOT IN FINAL DESTINY'); return; }
    if (this.worms.some((w) => w.owner === owner && w.doneAt === 0)) { this.deny(owner, null, 'PORTAL ALREADY OPEN'); return; }
    if (!relayed && !this.wormReady(owner)) {
      this.deny(owner, null, `WORMHOLE ${Math.ceil((WORM_CD_MS - (this.now - s.wormLastAt)) / 1000)}s`);
      return;
    }
    s.wormLastAt = this.now;
    s.aimX = tx; s.aimY = ty;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    this.worms.push({
      owner, x: f.x + Math.cos(ang) * 24, y: f.y + Math.sin(ang) * 24,
      vx: Math.cos(ang) * WORM_SPEED, vy: Math.sin(ang) * WORM_SPEED,
      travelled: 0, seed: Math.random() * 999, trap: null, doneAt: 0,
    });
    this.relay(owner, WORMHOLE_ID);
    this.avatar(owner)?.play('punch', ang, 300);
    this.fx(owner).ring(f.x, f.y, 6, 44, 380, MYTH.iris, 3, 9);
    Sfx.playAt('portal', f.x, { rate: 1.2, volume: 0.9 });
    this.text(owner, f.x, f.y - 50, 'WORMHOLE', MYTH.iris);
  }

  private updateWorms(delta: number): void {
    const dt = delta / 1000;
    for (let i = this.worms.length - 1; i >= 0; i--) {
      const w = this.worms[i];
      if (w.doneAt > 0) {
        if (this.now - w.doneAt >= WORM_FADE_MS) this.worms.splice(i, 1);
        continue;
      }
      if (w.trap) continue;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.travelled += WORM_SPEED * dt;
      if (w.travelled >= WORM_RANGE || this.offArena(w.x, w.y)) {
        w.doneAt = this.now;
        this.fx(w.owner).ring(w.x, w.y, 24, 4, 320, MYTH.haze, 2.5, 9);
        Sfx.playAt('ghost-wail', w.x, { rate: 1.4, volume: 0.4 });
        continue;
      }
      // A replica's portal only catches us when its owner's machine says it did.
      if (this.isReplica(w.owner)) continue;
      const t = this.foes(w.owner).find((q) => !this.traps.some((tr) => tr.victim === q)
        && Math.hypot(q.x - w.x, q.y - w.y) <= WORM_R + FIGHTER_R * (q.sizeMult || 1));
      if (t) this.catchIn(w, t);
    }
  }

  /** The portal closes on a body. Anything that cannot be moved bounces it off instead. */
  private catchIn(w: Worm, t: Fighter): void {
    if (t.unstoppable || t.knockbackImmune) {
      w.doneAt = this.now;
      this.fx(w.owner).ring(w.x, w.y, 6, 40, 300, MYTH.haze, 2.5, 9);
      this.text(w.owner, t.x, t.y - 44, 'UNMOVABLE', MYTH.haze);
      return;
    }
    if (w.owner === 'player') this.api.broadcastMasteryCast('myth-wormhole-catch');
    const local = t === this.api.player;
    const display = this.isReplica('npc') && t === this.api.npc;
    const ownerF = this.fighter(w.owner);
    const trap: Trap = {
      owner: w.owner, victim: t, worm: w, start: this.now, until: this.now + TRAP_MS,
      rx: REALM_W / 2, ry: (REALM_HORIZON + REALM_H) / 2 + 40, face: 1,
      foes: [], shots: [], puffs: [],
      nextSpawnAt: this.now + 250, nextExtraAt: this.now + REALM_EXTRA_MS, nextShotAt: this.now + 400,
      hurtAt: -Infinity, kills: 0, local, display, aimX: REALM_W / 2 + 100, aimY: REALM_H / 2, fire: false,
      color: t.element?.color ?? 0xdddddd, seed: Math.random() * 999,
    };
    w.trap = trap;
    w.x = t.x; w.y = t.y;
    this.traps.push(trap);
    for (let i = 0; i < 3; i++) this.spawnRealmFoe(trap);
    this.hideCaptive(trap, true);
    const fx = this.fx(w.owner);
    fx.ring(w.x, w.y, 4, 70, 520, MYTH.red, 4, 10);
    fx.starSpray(w.x, w.y, 12, 50, 600, 10, MYTH.red);
    Sfx.playAt('portal', w.x, { rate: 0.7, volume: 1 });
    Sfx.playAt('roar', w.x, { rate: 0.8, volume: 0.6 });
    this.shake(200, 0.004);
    if (local) this.api.showFloatingText(t.x, t.y - 50, 'TAKEN TO THE LANDS OF MYTH', this.hex(MYTH.red));
    else this.text(w.owner, w.x, w.y - 60, 'TRAPPED IN THE LANDS OF MYTH', MYTH.red);
    if (this.alive(ownerF)) this.avatar(w.owner)?.play('flex', undefined, 400);
  }

  /**
   * The captive leaves the arena: hidden, untouchable (`isInvincible`, which the realm lifts
   * around its own hits) and, unless it is the local player or an online replica, stunned — the
   * one control every bot and husk already honours. Coming back undoes exactly that.
   */
  private hideCaptive(trap: Trap, on: boolean): void {
    const v = trap.victim;
    if (!v.active) return;
    if (on) {
      v.isInvincible = true;
      v.forceInvisible = true;
      v.setAlpha(0);
      v.setHealthBarVisible(false);
      const until = Date.now() + TRAP_MS;
      if (!trap.display) v.disarmedUntil = Math.max(v.disarmedUntil, until);
      if (!trap.local && !trap.display) v.stunnedUntil = Math.max(v.stunnedUntil, until);
      return;
    }
    v.isInvincible = false;
    v.forceInvisible = false;
    v.setAlpha(1);
    v.setHealthBarVisible(true);
    const now = Date.now();
    if (!trap.display) v.disarmedUntil = Math.min(v.disarmedUntil, now);
    if (!trap.local && !trap.display) v.stunnedUntil = Math.min(v.stunnedUntil, now);
  }

  private updateTraps(delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      const v = tr.victim;
      if (!v.active || v.hp <= 0) { this.endTrap(tr, false); continue; }
      if (this.now >= tr.until) { this.endTrap(tr, true); continue; }
      // Anything else that touched these flags this frame (a dodge ending, a flash) is overruled.
      v.isInvincible = true;
      v.forceInvisible = true;
      if (v.alpha !== 0) v.setAlpha(0);
      v.setHealthBarVisible(false);
      if (!tr.display) {
        const body = this.body(v);
        body.reset(tr.worm.x, tr.worm.y);
      }
      this.stepRealm(tr, dt);
    }
  }

  private endTrap(tr: Trap, escaped: boolean): void {
    const i = this.traps.indexOf(tr);
    if (i >= 0) this.traps.splice(i, 1);
    this.hideCaptive(tr, false);
    tr.worm.trap = null;
    tr.worm.doneAt = this.now;
    if (!escaped) return;
    const v = tr.victim;
    const fx = this.fx(tr.owner);
    fx.ring(tr.worm.x, tr.worm.y, 50, 6, 420, MYTH.red, 3, 10);
    fx.starSpray(tr.worm.x, tr.worm.y, 10, 44, 500, 10, MYTH.haze);
    Sfx.playAt('portal', tr.worm.x, { rate: 1.3, volume: 0.8 });
    if (tr.local) this.api.showFloatingText(v.x, v.y - 50, `BACK FROM THE LANDS OF MYTH (${tr.kills} slain)`, this.hex(MYTH.haze));
    else this.text(tr.owner, v.x, v.y - 56, 'BACK FROM THE LANDS OF MYTH', MYTH.haze);
  }

  /** A new thing out of the dark at the edge of the realm. */
  private spawnRealmFoe(tr: Trap): void {
    const r = Math.random();
    const kind: RealmKind = r < 0.2 ? 'brute' : r < 0.55 ? 'stalker' : r < 0.78 ? 'spearman' : 'lancer';
    const edge = Math.floor(Math.random() * 3);
    const x = edge === 0 ? 20 : edge === 1 ? REALM_W - 20 : Phaser.Math.FloatBetween(40, REALM_W - 40);
    const y = edge === 2 ? REALM_HORIZON + 24 : Phaser.Math.FloatBetween(REALM_HORIZON + 30, REALM_H - 30);
    tr.foes.push({
      kind, x, y, hp: REALM_STATS[kind].hp, nextAt: this.now + 500 + Math.random() * 600,
      atkAt: -Infinity, hitAt: -Infinity, face: x < tr.rx ? 1 : -1, seed: Math.random() * 999,
    });
  }

  /** One frame of the Lands of Myth. */
  private stepRealm(tr: Trap, dt: number): void {
    const near = (): RealmFoe | null => {
      let best: RealmFoe | null = null;
      let bd = Infinity;
      for (const q of tr.foes) {
        const d = Math.hypot(q.x - tr.rx, q.y - tr.ry);
        if (d < bd) { bd = d; best = q; }
      }
      return best;
    };
    // ── The captive ──
    let mx = 0;
    let my = 0;
    if (tr.local) {
      if (this.api.dKey.isDown) mx += 1;
      if (this.api.aKey.isDown) mx -= 1;
      if (this.api.sKey.isDown) my += 1;
      if (this.api.wKey.isDown) my -= 1;
      const l = Math.hypot(mx, my) || 1;
      mx = (mx / l) * CAPTIVE_SPEED_HUMAN;
      my = (my / l) * CAPTIVE_SPEED_HUMAN;
      if (tr.fire && this.now >= tr.nextShotAt) {
        tr.nextShotAt = this.now + CAPTIVE_SHOT_MS;
        this.realmShoot(tr, tr.aimX, tr.aimY);
      }
    } else {
      // A bot or a husk fights for itself: backs off from anything at its throat, closes on
      // anything far, circles anything in between, and shoots the nearest thing it can see.
      const q = near();
      if (q) {
        const d = Math.hypot(q.x - tr.rx, q.y - tr.ry) || 1;
        const ux = (tr.rx - q.x) / d;
        const uy = (tr.ry - q.y) / d;
        if (d < 90) { mx = ux; my = uy; } else if (d > 280) { mx = -ux; my = -uy; } else { mx = -uy; my = ux; }
        mx *= CAPTIVE_SPEED_AI;
        my *= CAPTIVE_SPEED_AI;
        if (this.now >= tr.nextShotAt) {
          tr.nextShotAt = this.now + CAPTIVE_SHOT_MS_AI;
          this.realmShoot(tr, q.x, q.y - 12);
        }
      }
    }
    tr.rx = Phaser.Math.Clamp(tr.rx + mx * dt, 30, REALM_W - 30);
    tr.ry = Phaser.Math.Clamp(tr.ry + my * dt, REALM_HORIZON + 30, REALM_H - 24);
    if (Math.abs(mx) > 1) tr.face = mx > 0 ? 1 : -1;

    // ── What lives there ──
    for (const q of tr.foes) {
      const st = REALM_STATS[q.kind];
      const dx = tr.rx - q.x;
      const dy = tr.ry - q.y;
      const d = Math.hypot(dx, dy) || 1;
      q.face = dx >= 0 ? 1 : -1;
      let vx = 0;
      let vy = 0;
      if (q.kind === 'lancer') {
        // Rides at a throwing distance and circles; the spear does the work.
        if (d < 200) { vx = -dx / d; vy = -dy / d; } else if (d > 290) { vx = dx / d; vy = dy / d; } else { vx = -dy / d; vy = dx / d; }
        if (this.now >= q.nextAt && d < 420) {
          q.nextAt = this.now + st.gapMs;
          q.atkAt = this.now;
          const a = Math.atan2(tr.ry - 6 - (q.y - 50), tr.rx - q.x);
          tr.shots.push({ x: q.x, y: q.y - 50, vx: Math.cos(a) * LANCE_SPEED, vy: Math.sin(a) * LANCE_SPEED, born: this.now, mine: false });
        }
      } else if (d > st.reach * 0.8) {
        vx = dx / d;
        vy = dy / d;
        if (q.kind === 'stalker') { const w = Math.sin(this.now / 120 + q.seed) * 0.6; vx -= vy * w; vy += (dx / d) * w; }
      }
      if (q.kind !== 'lancer' && d <= st.reach && this.now >= q.nextAt) {
        q.nextAt = this.now + st.gapMs;
        q.atkAt = this.now;
        this.realmHurt(tr, st.damage);
      }
      q.x = Phaser.Math.Clamp(q.x + vx * st.speed * dt, 16, REALM_W - 16);
      q.y = Phaser.Math.Clamp(q.y + vy * st.speed * dt, REALM_HORIZON + 20, REALM_H - 14);
    }

    // ── Shots ──
    for (let i = tr.shots.length - 1; i >= 0; i--) {
      const sh = tr.shots[i];
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      let gone = this.now - sh.born > 1400 || sh.x < -20 || sh.x > REALM_W + 20 || sh.y < 0 || sh.y > REALM_H + 20;
      if (!gone && sh.mine) {
        const q = tr.foes.find((f) => Math.hypot(f.x - sh.x, f.y - REALM_STATS[f.kind].r - sh.y) <= REALM_STATS[f.kind].r);
        if (q) {
          gone = true;
          q.hp -= CAPTIVE_SHOT_DAMAGE;
          q.hitAt = this.now;
          if (q.hp <= 0) {
            tr.foes.splice(tr.foes.indexOf(q), 1);
            tr.puffs.push({ x: q.x, y: q.y - REALM_STATS[q.kind].r, at: this.now });
            tr.kills += 1;
          }
        }
      } else if (!gone && Math.hypot(tr.rx - sh.x, tr.ry - sh.y) <= 18) {
        gone = true;
        this.realmHurt(tr, LANCE_DAMAGE);
      }
      if (gone) tr.shots.splice(i, 1);
    }
    tr.puffs = tr.puffs.filter((p) => this.now - p.at < 500);

    // ── More always come ──
    if (tr.foes.length < REALM_KEEP && this.now >= tr.nextSpawnAt) {
      tr.nextSpawnAt = this.now + REALM_SPAWN_MS;
      this.spawnRealmFoe(tr);
    }
    if (tr.foes.length < REALM_MAX && this.now >= tr.nextExtraAt) {
      tr.nextExtraAt = this.now + REALM_EXTRA_MS;
      this.spawnRealmFoe(tr);
    }
  }

  private realmShoot(tr: Trap, x: number, y: number): void {
    const a = Math.atan2(y - tr.ry, x - tr.rx);
    tr.shots.push({ x: tr.rx + Math.cos(a) * 18, y: tr.ry + Math.sin(a) * 18, vx: Math.cos(a) * CAPTIVE_SHOT_SPEED, vy: Math.sin(a) * CAPTIVE_SHOT_SPEED, born: this.now, mine: true });
  }

  /**
   * The realm hurts the captive for real. The captive is held `isInvincible` against the arena,
   * so the guard is lifted around this one hit. Online, the captive's own machine runs the realm:
   * a local captive takes it as self-inflicted (the attacker cannot see the realm to relay it),
   * and a replica captive is only drawn here.
   */
  private realmHurt(tr: Trap, dmg: number): void {
    tr.hurtAt = this.now;
    if (tr.display) return;
    const v = tr.victim;
    if (!this.alive(v)) return;
    v.isInvincible = false;
    v.takeDamage(dmg, tr.local && this.api.isOnline ? { selfInflicted: true } : undefined);
    v.isInvincible = true;
    if (!this.isReplica(tr.owner)) this.tally(tr.owner, dmg);
  }

  /** The local player is in the Lands of Myth: their keys and mouse are the realm's, not the arena's. */
  ownsPlayerInput(): boolean {
    return this.traps.some((t) => t.local);
  }

  /** Latch the captive's mouse each frame (WASD is read straight off the keys in the realm step). */
  handleTrappedInput(pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    const tr = this.traps.find((t) => t.local);
    if (!tr) return;
    const cam = this.api.scene.cameras.main;
    const vs = cam.worldView.width / this.api.width || 1;
    // Full screen, the realm is drawn 1:1 over the view.
    tr.aimX = (mouseX - cam.worldView.x) / vs;
    tr.aimY = (mouseY - cam.worldView.y) / vs;
    tr.fire = pointer.isDown;
  }

  /** Online: the opponent's wormhole and last stand, as their own machine decided them. */
  private replayMastery(id: string, tx: number, ty: number): boolean {
    const s = this.sides.npc;
    if (id === WORMHOLE_ID) { this.doWormhole('npc', tx, ty, true); return true; }
    if (id === 'myth-wormhole-catch') {
      let w = this.worms.find((q) => q.owner === 'npc' && q.doneAt === 0 && !q.trap) ?? null;
      const n = this.api.npc;
      if (!w && n) {
        w = { owner: 'npc', x: n.x, y: n.y, vx: 0, vy: 0, travelled: 0, seed: Math.random() * 999, trap: null, doneAt: 0 };
        this.worms.push(w);
      }
      if (w && this.alive(this.api.player) && !this.traps.some((t) => t.victim === this.api.player)) this.catchIn(w, this.api.player);
      return true;
    }
    if (id === 'myth-stand') { if (s.stand === 'armed') this.beginStand('npc'); return true; }
    if (id === 'myth-stand-breath' || id === 'myth-stand-fall') {
      const f = this.api.npc;
      if (s.stand === 'armed') this.beginStand('npc');
      s.stand = 'spent';
      if (f?.active) f.minHpFloor = 0;
      s.floored = false;
      this.avatar('npc')?.setDetermined(false);
      if (f && id === 'myth-stand-breath') {
        this.fx('npc').ring(f.x, f.y, 10, 110, 700, MYTH.gold, 4, 10);
        this.fx('npc').starSpray(f.x, f.y, 18, 80, 800, 10, MYTH.gold);
        this.cheerUntil = this.now + CHEER_MS * 1.5;
        Sfx.playAt('reward-big', f.x, { volume: 0.7 });
      }
      return true;
    }
    return false;
  }

  /**
   * The bot's wormhole, off the kit's own clock: at a foe in front of it and inside the throw,
   * and never during Final Destiny. Not online — there the npc is a person.
   */
  private updateBotWormhole(): void {
    if (this.api.isOnline || !this.hasWormhole('npc') || !this.wormReady('npc')) return;
    const s = this.sides.npc;
    const f = this.api.npc;
    if (!this.alive(f) || s.destinyLive || this.worms.some((w) => w.owner === 'npc' && w.doneAt === 0)) return;
    const t = this.foes('npc')[0];
    if (!t || t.unstoppable || t.knockbackImmune) return;
    const d = Math.hypot(t.x - f.x, t.y - f.y);
    if (d > WORM_RANGE * 0.8 || d < 60) return;
    // Lead the throw a little at range.
    const lead = d / WORM_SPEED;
    const tb = t.body as Phaser.Physics.Arcade.Body | null;
    this.doWormhole('npc', t.x + (tb?.velocity.x ?? 0) * lead * 0.6, t.y + (tb?.velocity.y ?? 0) * lead * 0.6);
  }

  // ── Mastery painting ───────────────────────────────────────────────────────

  private paintMastery(): void {
    const g = this.airGfx;
    if (!g) return;
    const t = this.vizT;
    for (const w of this.worms) {
      const fade = w.doneAt > 0 ? 1 - Phaser.Math.Clamp((this.now - w.doneAt) / WORM_FADE_MS, 0, 1) : 1;
      if (fade <= 0) continue;
      if (w.trap) {
        const tr = w.trap;
        const open = Phaser.Math.Clamp((this.now - tr.start) / 260, 0, 1);
        const remain = Phaser.Math.Clamp((tr.until - this.now) / TRAP_MS, 0, 1);
        trapPortal(g, this.col(w.owner), w.x, w.y, t, open, remain, this.peeking(tr));
      } else if (w.doneAt > 0) {
        trapPortal(g, this.col(w.owner), w.x, w.y, t, fade, 0, false);
      } else {
        wormDisc(g, this.col(w.owner), w.x, w.y, Math.atan2(w.vy, w.vx), t, w.seed, 1);
      }
    }
    // Indomitable: the red fire, and the breath meter.
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (s.stand !== 'live' || !this.alive(f)) continue;
      lastStandAura(g, this.col(owner), f.x, f.y, t, 1, s.standDealt / STAND_GOAL);
    }
  }

  /** The local player is the Myth who owns this trap and is standing close enough to look in. */
  private peeking(tr: Trap): boolean {
    const p = this.api.player;
    return tr.owner === 'player' && this.alive(p) && Math.hypot(p.x - tr.worm.x, p.y - tr.worm.y) <= PEER_R;
  }

  /**
   * The Lands of Myth, drawn for whoever should see them: full screen for a local captive, or a
   * window over the portal for its Myth peering in. Screen space, offset by the camera's view so
   * it holds still on a scrolling map, and over everything including Final Destiny's frame.
   */
  private paintRealm(): void {
    const local = this.traps.find((t) => t.local) ?? null;
    const peek = local ? null : (this.traps.find((t) => this.peeking(t)) ?? null);
    const tr = local ?? peek;
    // The last stand's red screen, for the local player.
    this.paintRage();
    if (!tr) {
      this.realmGfx?.setVisible(false);
      this.realmFrameGfx?.setVisible(false);
      this.realmText?.setVisible(false);
      return;
    }
    const { scene } = this.api;
    if (!this.realmGfx) this.realmGfx = scene.add.graphics().setDepth(19.95);
    if (!this.realmFrameGfx) this.realmFrameGfx = scene.add.graphics().setDepth(19.96);
    if (!this.realmText) {
      this.realmText = scene.add.text(0, 0, '', {
        fontFamily: FONT_UI, fontSize: '14px', color: '#ffd166', stroke: '#05030c', strokeThickness: 4,
      }).setOrigin(0.5, 0).setDepth(19.97);
    }
    const g = this.realmGfx.setVisible(true);
    const fg = this.realmFrameGfx.setVisible(true);
    const label = this.realmText.setVisible(true);
    const cam = scene.cameras.main;
    const vs = cam.worldView.width / this.api.width || 1;
    const W = this.api.width;
    const H = this.api.height;
    let ox = 0;
    let oy = 0;
    let sc = 1;
    if (!local) {
      // A window above the portal, a third of the screen across.
      sc = 0.34;
      const ww = REALM_W * sc;
      const wh = REALM_H * sc;
      const sx = (tr.worm.x - cam.worldView.x) / vs;
      const sy = (tr.worm.y - cam.worldView.y) / vs;
      ox = Phaser.Math.Clamp(sx - ww / 2, 8, W - ww - 8);
      oy = Phaser.Math.Clamp(sy - wh - 70, 8, H - wh - 8);
    } else {
      sc = W / REALM_W;
    }
    g.setPosition(cam.worldView.x + ox * vs, cam.worldView.y + oy * vs).setScale(sc * vs);
    fg.setPosition(cam.worldView.x, cam.worldView.y).setScale(vs);
    label.setScale(vs);
    g.clear();
    fg.clear();
    this.drawRealm(g, tr);

    const remain = Math.max(0, tr.until - this.now);
    const remainK = remain / TRAP_MS;
    const col = this.col(tr.owner);
    if (local) {
      // A vignette, a title, the time left and the captive's own health.
      for (let i = 0; i < 6; i++) {
        fg.lineStyle(26 - i * 4, col(MYTH.void), 0.16 + i * 0.05);
        fg.strokeRect(i * 4, i * 4, W - i * 8, H - i * 8);
      }
      fg.fillStyle(col(MYTH.void), 0.75);
      fg.fillRoundedRect(W / 2 - 170, 10, 340, 46, 10);
      fg.lineStyle(1.5, col(MYTH.red), 0.9);
      fg.strokeRoundedRect(W / 2 - 170, 10, 340, 46, 10);
      fg.fillStyle(col(MYTH.red), 0.9);
      fg.fillRect(W / 2 - 150, 44, 300 * remainK, 5);
      const v = tr.victim;
      const hpK = v.maxHp > 0 ? v.hp / v.maxHp : 0;
      fg.fillStyle(0x000000, 0.7);
      fg.fillRect(W / 2 - 101, H - 31, 202, 12);
      fg.fillStyle(0x6bdc6b, 1);
      fg.fillRect(W / 2 - 100, H - 30, 200 * hpK, 10);
      label.setPosition(cam.worldView.x + (W / 2) * vs, cam.worldView.y + 15 * vs);
      label.setText(`THE LANDS OF MYTH — ${(remain / 1000).toFixed(1)}s   ·   WASD move · Click strike · ${tr.kills} slain`);
      label.setFontSize(13);
    } else {
      const ww = REALM_W * sc;
      const wh = REALM_H * sc;
      fg.lineStyle(6, col(MYTH.void), 0.9);
      fg.strokeRoundedRect(ox - 3, oy - 3, ww + 6, wh + 6, 8);
      fg.lineStyle(2, col(MYTH.red), 0.95);
      fg.strokeRoundedRect(ox - 3, oy - 3, ww + 6, wh + 6, 8);
      fg.fillStyle(col(MYTH.red), 0.9);
      fg.fillRect(ox, oy + wh - 4, ww * remainK, 4);
      // A thread of red from the window down to the portal it looks through.
      const sx = (tr.worm.x - cam.worldView.x) / vs;
      const sy = (tr.worm.y - cam.worldView.y) / vs;
      fg.lineStyle(1.5, col(MYTH.red), 0.5);
      fg.lineBetween(Phaser.Math.Clamp(sx, ox, ox + ww), oy + wh + 3, sx, sy - 40);
      label.setPosition(cam.worldView.x + (ox + ww / 2) * vs, cam.worldView.y + (oy + 4) * vs);
      label.setText(`PEERING IN — ${(remain / 1000).toFixed(1)}s`);
      label.setFontSize(11);
    }
  }

  /** The realm itself, in its own 960×640 space (the Graphics carries the transform). */
  private drawRealm(g: Phaser.GameObjects.Graphics, tr: Trap): void {
    const t = this.vizT;
    const col = this.col(tr.owner);
    mythRealm(g, col, REALM_W, REALM_H, REALM_HORIZON, t, tr.seed);
    // Back to front by their feet, so nearer things overlap farther ones.
    const bodies: { y: number; draw: () => void }[] = [];
    for (const q of tr.foes) {
      const hit = Phaser.Math.Clamp(1 - (this.now - q.hitAt) / 160, 0, 1);
      const atk = Phaser.Math.Clamp(1 - (this.now - q.atkAt) / 320, 0, 1);
      const hp = q.hp / REALM_STATS[q.kind].hp;
      bodies.push({
        y: q.y,
        draw: () => {
          if (q.kind === 'brute') realmBrute(g, col, q.x, q.y, q.face, t + q.seed, hit, atk, hp);
          else if (q.kind === 'stalker') realmStalker(g, col, q.x, q.y, q.face, t + q.seed, hit, hp);
          else if (q.kind === 'lancer') realmLancer(g, col, q.x, q.y, q.face, t + q.seed, atk, hit, hp, Math.atan2(tr.ry - q.y, tr.rx - q.x));
          else realmSpearman(g, col, q.x, q.y, q.face, t + q.seed, atk, hit, hp);
        },
      });
    }
    const hurt = Phaser.Math.Clamp(1 - (this.now - tr.hurtAt) / 220, 0, 1);
    bodies.push({ y: tr.ry + 16, draw: () => realmCaptive(g, tr.rx, tr.ry, tr.color, tr.face, t, hurt) });
    bodies.sort((a, b) => a.y - b.y);
    for (const b of bodies) b.draw();
    for (const sh of tr.shots) {
      const a = Math.atan2(sh.vy, sh.vx);
      if (sh.mine) realmBolt(g, sh.x, sh.y, a, tr.color);
      else spear(g, col, sh.x, sh.y, a, 30, 1);
    }
    for (const p of tr.puffs) {
      const k = (this.now - p.at) / 500;
      g.fillStyle(col(MYTH.haze), (1 - k) * 0.6);
      g.fillCircle(p.x, p.y, 10 + k * 26);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        star(g, p.x + Math.cos(a) * (8 + k * 30), p.y + Math.sin(a) * (8 + k * 30), 3 * (1 - k), col(MYTH.star), 1 - k, { points: 4 });
      }
    }
    // Where the captive came in, behind them on the plain: the red portal back to the arena.
    trapPortal(g, col, REALM_W / 2, REALM_H / 2 + 40, t, 0.8, Phaser.Math.Clamp((tr.until - this.now) / TRAP_MS, 0, 1), false);
  }

  /** Indomitable on the local player: the edges of the screen run red with the time left. */
  private paintRage(): void {
    const s = this.sides.player;
    const on = this.is('player') && s.stand === 'live';
    if (!on) { this.rageGfx?.setVisible(false); return; }
    if (!this.rageGfx) this.rageGfx = this.api.scene.add.graphics().setDepth(19.94);
    const g = this.rageGfx.setVisible(true);
    const cam = this.api.scene.cameras.main;
    const vs = cam.worldView.width / this.api.width || 1;
    g.setPosition(cam.worldView.x, cam.worldView.y).setScale(vs);
    g.clear();
    const W = this.api.width;
    const H = this.api.height;
    const pulse = 0.5 + 0.5 * Math.sin(this.vizT * 7);
    g.fillStyle(this.col('player')(MYTH.red), 0.06 + pulse * 0.04);
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) {
      g.lineStyle(30 - i * 4, this.col('player')(MYTH.red), (0.05 + i * 0.03) * (0.7 + pulse * 0.3));
      g.strokeRect(i * 4, i * 4, W - i * 8, H - i * 8);
    }
    // The breath meter across the bottom: what is dealt, against the 75 that buys it.
    const k = Math.min(1, s.standDealt / STAND_GOAL);
    const left = Math.max(0, s.standUntil - this.now) / STAND_MS;
    g.fillStyle(0x000000, 0.6);
    g.fillRoundedRect(W / 2 - 132, H - 58, 264, 22, 8);
    g.fillStyle(this.col('player')(k >= 1 ? MYTH.gold : MYTH.red), 0.95);
    g.fillRoundedRect(W / 2 - 128, H - 54, 256 * k, 9, 4);
    g.fillStyle(this.col('player')(MYTH.haze), 0.8);
    g.fillRect(W / 2 - 128, H - 42, 256 * left, 3);
  }

  // ── Online replay ──────────────────────────────────────────────────────────

  /** The opponent pressed one of the shard recasts; the replica follows. */
  replayNet(id: string, tx: number, ty: number): void {
    // The replica's shards are its own tally and may lag; a relayed press is the truth.
    const s = this.sides.npc;
    if (this.replayMastery(id, tx, ty)) return;
    if (id.startsWith('myth-excal-end')) { this.arms.release('npc', Math.max(1, Number(id.split(':')[1]) || 1)); return; }
    if (id === 'myth-gorgon-end') { this.arms.lower('npc'); return; }
    if (id === 'myth-stone') { this.arms.petrify('npc', this.api.player, true); return; }
    if (id === 'myth-stone-break') { this.arms.shatterAll('npc'); return; }
    if (s.shards <= 0) s.shards = 1;
    switch (id) {
      case 'myth-echo': this.spend('npc'); break;
      case 'myth-rapid': this.doRapid('npc'); break;
      case 'myth-butt': s.aimX = tx; s.aimY = ty; this.doButt('npc'); break;
      case 'myth-regrenade': this.doRegrenade('npc'); break;
      case 'myth-rifle-refresh': this.doRifleRefresh('npc'); break;
      case 'myth-reaim': this.doReaim('npc', tx, ty); break;
      default: break;
    }
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    void time;
    const playerIs = this.is('player');
    const npcIs = this.is('npc');
    if (!playerIs && !npcIs && !this.hasLiveState()) return;
    this.vizT += delta / 1000;
    this.matchT += delta;
    this.ensureLayers();

    this.updateCrowd(delta);
    this.updateIndomitable();
    this.updateRifts();
    this.arms.update(delta);
    this.updateCrowdStars(delta);
    this.updateStuns();
    this.updateBullets(delta);
    this.updateGrenades();
    this.updateRockets(delta);
    this.updateClouds();
    this.updateDestiny(delta);
    this.updateStand();
    this.updateWorms(delta);
    this.updateTraps(delta);
    this.updateBotRecasts();
    this.updateBotWormhole();
    this.updateAvatars(delta, playerIs, npcIs);
    this.updateBanter(delta, playerIs, npcIs);

    this.paintCrowd(delta);
    this.paintGround();
    this.paintAir();
    this.paintMastery();
    this.paintHeads(playerIs, npcIs);
    this.paintView(delta);
    this.paintRealm();
    this.pushStatuses(playerIs);
  }

  private hasLiveState(): boolean {
    return this.arms.live() || this.bullets.length > 0 || this.grenades.length > 0
      || this.rockets.length > 0 || this.clouds.length > 0 || this.bubble !== null
      || this.crowdStars.length > 0 || this.rifts.length > 0
      || this.worms.length > 0 || this.traps.length > 0
      || BOTH.some((o) => this.sides[o].stand === 'live' || this.sides[o].floored)
      || BOTH.some((o) => this.sides[o].indomLive || this.sides[o].destinyLive || this.sides[o].stunHeld.size > 0);
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    // The crowd sits on the border under everything; fighters are depth 5; beasts and maces
    // ride just over them; shards and bubbles over the heads.
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(4);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(9);
    if (!this.headGfx) this.headGfx = scene.add.graphics().setDepth(12);
  }

  private ensureView(): MythView {
    if (!this.view) this.view = new MythView(this.api.scene, this.pcol, this.api.width, this.api.height);
    return this.view;
  }

  masteryOn(owner: Owner): boolean {
    return owner === 'player' ? this.api.masteryActive : this.api.npcMasteryActive;
  }

  // ── The crowd ──────────────────────────────────────────────────────────────

  private updateCrowd(delta: number): void {
    void delta;
    const now = this.now;
    for (const owner of BOTH) {
      if (!this.is(owner)) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      if (!f || !f.active) continue;
      // Damage taken, read off the fighter's raw tally (pre-mitigation, like "aimed at you").
      if (Number.isNaN(s.lastRawTaken)) s.lastRawTaken = f.rawDamageTaken;
      const dTaken = f.rawDamageTaken - s.lastRawTaken;
      s.lastRawTaken = f.rawDamageTaken;
      // Memory's Rebirth: a sealed Myth has no crowd — nothing is remembered to cheer or boo.
      if (f.passivesSealed()) { s.dealt = []; s.taken = []; continue; }
      if (dTaken > 0) { s.taken.push({ at: now, amount: dTaken }); s.hurt = 1; if (owner === 'player') this.noteHurt(); }
      s.dealt = s.dealt.filter((t) => now - t.at <= CROWD_WINDOW_MS);
      s.taken = s.taken.filter((t) => now - t.at <= CROWD_WINDOW_MS);
      const dealt = s.dealt.reduce((a, t) => a + t.amount, 0);
      const taken = s.taken.reduce((a, t) => a + t.amount, 0);
      if (dealt >= CHEER_DEALT && now >= s.cheerSleepUntil) {
        s.dealt = [];
        s.cheerSleepUntil = now + CHEER_SLEEP_MS;
        this.cheerUntil = now + CHEER_MS;
        // Click+ Unquenched: two cheers inside ten seconds and the crowd loses its mind.
        if (this.up(owner, 'click') && now - s.lastCheerAt <= FRENZY_CHAIN_MS) {
          if (now >= s.frenzyUntil) this.text(owner, f.x, f.y - 78, 'THE CROWD GOES WILD', MYTH.gold);
          s.frenzyUntil = now + FRENZY_MS;
          this.frenzyUntil = Math.max(this.frenzyUntil, s.frenzyUntil);
          Sfx.playAt('reward-big', f.x, { rate: 0.9, volume: 0.6 });
        }
        s.lastCheerAt = now;
        if (s.shards < this.shardMax(owner)) {
          s.shards += 1;
          if (this.alive(f)) {
            this.fx(owner).shardGain(f.x, f.y);
            this.text(owner, f.x, f.y - 62, 'ECHO SHARD', MYTH.shard);
          }
        } else {
          this.text(owner, f.x, f.y - 62, 'SHARDS FULL', MYTH.shard);
        }
        Sfx.playAt('reward-big', f.x, { rate: 1.2, volume: owner === 'player' ? 0.7 : 0.4 });
      }
      if (taken >= BOO_TAKEN && now >= s.booSleepUntil) {
        s.taken = [];
        s.booSleepUntil = now + BOO_SLEEP_MS;
        this.booUntil = now + BOO_MS;
        f.mythJeeredUntil = Date.now() + JEER_MS;
        this.text(owner, f.x, f.y - 62, 'JEERED', MYTH.red);
        Sfx.playAt('status-debuff', f.x, { rate: 0.7, volume: 0.7 });
      }
    }
  }

  /** The stands round the arena as it is now. */
  private ensureCrowd(): MythCrowd {
    const b = this.api.bounds, at = { x: b.x, y: b.y, right: b.right, bottom: b.bottom, stands: this.api.plainEdge, signs: [180, this.api.width - 180] };
    if (this.crowdFx && !this.crowdFx.fits(at)) { this.crowdFx.destroy(); this.crowdFx = null; }
    return (this.crowdFx ??= new MythCrowd(this.api.scene, this.is('player') ? this.pcol : this.ncol, at));
  }

  private paintCrowd(delta: number): void {
    if (!this.is('player') && !this.is('npc')) { this.crowdFx?.root.setVisible(false); return; }
    const crowd = this.ensureCrowd(), hidden = this.inView();
    // First person has a crowd of its own, in front of this one.
    crowd.root.setVisible(!hidden);
    if (hidden) return;
    const p = this.api.player, n = this.api.npc;
    crowd.update(delta, {
      cheer: this.now < this.cheerUntil, boo: this.now < this.booUntil, frenzy: this.now < this.frenzyUntil,
      watch: p && n ? { x: (p.x + n.x) / 2, y: (p.y + n.y) / 2 } : null,
    });
  }

  /** Bodies this kit stunned stay put until the clock runs out (after movement, so it wins). */
  private updateStuns(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      for (const [t, until] of s.stunHeld) {
        if (!this.alive(t) || this.now >= until || t.unstoppable) { s.stunHeld.delete(t); continue; }
        this.body(t).setVelocity(0, 0);
      }
    }
  }

  // ── Shop-upgrade world objects ─────────────────────────────────────────────

  /** E+: stepping on one of your own ready rifts — 3s of speed and Indomitable, then 8s to mend. */
  private updateRifts(): void {
    for (const r of this.rifts) {
      if (this.now < r.readyAt) continue;
      const f = this.fighter(r.owner);
      if (!this.alive(f) || !this.is(r.owner)) continue;
      const rad = FIGHTER_R * (f.sizeMult || 1);
      if (segDist(f.x, f.y, r.x0, r.y0, r.x1, r.y1).d > RIFT_TOUCH + rad * 0.5) continue;
      r.readyAt = this.now + RIFT_RECHARGE_MS;
      const s = this.side(r.owner);
      s.riftSpeedUntil = Math.max(s.riftSpeedUntil, this.now + RIFT_BUFF_MS);
      s.indomitableUntil = Math.max(s.indomitableUntil, this.now + RIFT_BUFF_MS);
      this.fx(r.owner).ring(f.x, f.y, 8, 44, 360, MYTH.gold, 2.5, 9);
      this.fx(r.owner).starSpray((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, 8, 36, 420, 9, MYTH.gold);
      this.text(r.owner, f.x, f.y - 56, 'RIFT  +30% SPEED  INDOMITABLE', MYTH.gold);
      Sfx.playAt('status-haste', f.x, { rate: 1.1, volume: 0.6 });
    }
  }

  /** Click+: in a frenzy the crowd throws stars over the wall at the foe. */
  private updateCrowdStars(delta: number): void {
    const dt = delta / 1000;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (this.now >= s.frenzyUntil || this.now < s.nextThrowAt || !this.is(owner)) continue;
      s.nextThrowAt = this.now + FRENZY_THROW_MS;
      const foes = this.foes(owner);
      if (foes.length === 0) continue;
      const { seats } = this.ensureCrowd();
      const t = foes[Math.floor(Math.random() * foes.length)];
      // The thrower: a spectator on the near side of the ring.
      let from = seats[0];
      let best = Infinity;
      for (let k = 0; k < 6; k++) {
        const sp = seats[Math.floor(Math.random() * seats.length)];
        const d = Math.hypot(sp.x - t.x, sp.y - t.y);
        if (d < best) { best = d; from = sp; }
      }
      if (!from) continue;
      const a = Math.atan2(t.y - from.y, t.x - from.x);
      this.crowdStars.push({ owner, x: from.x, y: from.y, vx: Math.cos(a) * CROWD_STAR_SPEED, vy: Math.sin(a) * CROWD_STAR_SPEED, born: this.now, seed: Math.random() * 9 });
    }
    for (let i = this.crowdStars.length - 1; i >= 0; i--) {
      const cs = this.crowdStars[i];
      cs.x += cs.vx * dt;
      cs.y += cs.vy * dt;
      let gone = this.now - cs.born > CROWD_STAR_LIFE_MS;
      if (!gone) {
        for (const t of this.foes(cs.owner)) {
          const r = FIGHTER_R * (t.sizeMult || 1);
          if (Math.hypot(t.x - cs.x, t.y - cs.y) > r + 5) continue;
          this.hit(cs.owner, t, CROWD_STAR_DAMAGE, { noTally: true });
          this.fx(cs.owner).graze(cs.x, cs.y);
          gone = true;
          break;
        }
      }
      if (gone) this.crowdStars.splice(i, 1);
    }
  }

  // ── Guns ───────────────────────────────────────────────────────────────────

  offArena(x: number, y: number): boolean {
    const b = this.api.bounds;
    return x < b.x || x > b.right || y < b.y || y > b.bottom;
  }

  private updateBullets(delta: number): void {
    const dt = delta / 1000;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bl = this.bullets[i];
      bl.x += bl.vx * dt;
      bl.y += bl.vy * dt;
      let gone = this.now - bl.born > PISTOL_LIFE_MS || this.offArena(bl.x, bl.y);
      if (!gone) {
        for (const t of this.foes(bl.owner)) {
          const r = FIGHTER_R * (t.sizeMult || 1);
          if (Math.hypot(t.x - bl.x, t.y - bl.y) > PISTOL_HIT_R + r - 8) continue;
          this.hit(bl.owner, t, PISTOL_DAMAGE);
          this.side(bl.owner).hitMark = 1;
          if (!(t.unstoppable)) {
            const live = Date.now() < t.mythVulnUntil ? t.mythVulnStacks : 0;
            t.mythVulnStacks = Math.min(this.focus(bl.owner, 'highnoon') ? NOON_VULN_MAX : VULN_MAX, live + 1);
            t.mythVulnUntil = Date.now() + VULN_MS;
          }
          this.api.spawnHitFlash(t.x, t.y, this.col(bl.owner)(MYTH.star));
          this.fx(bl.owner).graze(bl.x, bl.y);
          gone = true;
          break;
        }
      }
      if (gone) {
        if (bl.reg) this.api.projectileRegistry.remove(bl.reg);
        this.bullets.splice(i, 1);
      }
    }
  }

  private updateGrenades(): void {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const gr = this.grenades[i];
      if (this.now < gr.until) continue;
      this.grenades.splice(i, 1);
      this.fx(gr.owner).explosion(gr.tx, gr.ty, splashOf(this.fighter(gr.owner), GREN_R), 9);
      this.shake(90, 0.003);
      Sfx.playAt('explosion-small', gr.tx, { volume: 0.8 });
      for (const t of this.foes(gr.owner)) {
        const r = FIGHTER_R * (t.sizeMult || 1);
        if (Math.hypot(t.x - gr.tx, t.y - gr.ty) > splashOf(this.fighter(gr.owner), GREN_R) + r) continue;
        // The salvo counts its hits on each body: the second and third grenades hit harder.
        const key = `myth-salvo-${gr.salvo}`;
        const hits = (t.getData(key) as number | undefined) ?? 0;
        t.setData(key, hits + 1);
        const mult = GREN_STACK[Math.min(GREN_STACK.length - 1, hits)];
        this.hit(gr.owner, t, GREN_DAMAGE * mult, { aoe: true });
        if (hits > 0) this.text(gr.owner, t.x, t.y - 44, `×${mult.toFixed(2)}`, MYTH.gold);
      }
    }
  }

  private updateRockets(delta: number): void {
    const dt = delta / 1000;
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      let direct: Fighter | null = null;
      for (const t of this.foes(r.owner)) {
        const rr = FIGHTER_R * (t.sizeMult || 1);
        if (Math.hypot(t.x - r.x, t.y - r.y) <= ROCKET_HIT_R + rr - 6) { direct = t; break; }
      }
      const b = this.api.bounds;
      const wall = r.x < b.x + 6 || r.x > b.right - 6 || r.y < b.y + 6 || r.y > b.bottom - 6;
      if (!direct && !wall) continue;
      if (r.reg) this.api.projectileRegistry.remove(r.reg);
      this.rockets.splice(i, 1);
      const x = Phaser.Math.Clamp(r.x, b.x + 6, b.right - 6);
      const y = Phaser.Math.Clamp(r.y, b.y + 6, b.bottom - 6);
      this.fx(r.owner).explosion(x, y, splashOf(this.fighter(r.owner), ROCKET_R), 10);
      this.shake(320, 0.008);
      Sfx.playAt('explosion-large', x, { volume: 1 });
      for (const t of this.foes(r.owner)) {
        const rr = FIGHTER_R * (t.sizeMult || 1);
        if (Math.hypot(t.x - x, t.y - y) > splashOf(this.fighter(r.owner), ROCKET_R) + rr) continue;
        const dmg = ROCKET_DAMAGE + (t === direct ? ROCKET_DIRECT : 0);
        this.hit(r.owner, t, dmg, { aoe: true });
        if (t === direct) this.text(r.owner, t.x, t.y - 48, 'DIRECT HIT', MYTH.gold);
      }
      this.clouds.push({ owner: r.owner, x, y, until: this.now + CLOUD_MS, nextTickAt: this.now + CLOUD_TICK_MS, seed: Math.random() * 999 });
    }
  }

  private updateClouds(): void {
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i];
      if (this.now >= c.until) { this.clouds.splice(i, 1); continue; }
      if (this.now < c.nextTickAt) continue;
      c.nextTickAt = this.now + CLOUD_TICK_MS;
      for (const t of this.foes(c.owner)) {
        const r = FIGHTER_R * (t.sizeMult || 1);
        if (Math.hypot(t.x - c.x, t.y - c.y) > splashOf(this.fighter(c.owner), CLOUD_R) + r * 0.5) continue;
        if (t.airborne) continue;
        this.hit(c.owner, t, CLOUD_TICK_DAMAGE, { aoe: true, dot: true });
      }
    }
  }

  // ── Final Destiny ──────────────────────────────────────────────────────────

  private updateDestiny(delta: number): void {
    const dt = delta / 1000;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.destinyLive) continue;
      const f = this.fighter(owner);
      if (!this.alive(f) || this.now >= s.destinyUntil) { this.endDestiny(owner); continue; }
      s.gunRecoil = Math.max(0, s.gunRecoil - dt * 6);
      s.hurt = Math.max(0, s.hurt - dt * 2.5);
      s.hitMark = Math.max(0, s.hitMark - dt * 5);
      s.headMark = Math.max(0, s.headMark - dt * 1.4);
      if (owner === 'player') {
        // The turn: the mouse's own travel, captured or not. With the cursor free (no pointer
        // lock), parking it at an edge of the screen keeps turning that way too.
        s.yaw += this.lookDX * LOOK_SENS;
        s.pitch -= this.lookDY * PITCH_SENS;
        this.lookDX = 0;
        this.lookDY = 0;
        if (!this.lookLocked()) {
          const k = this.cursorK();
          if (Math.abs(k) > EDGE_K) s.yaw += Math.sign(k) * ((Math.abs(k) - EDGE_K) / (1 - EDGE_K)) * TURN_RATE * dt;
          const ky = this.cursorKY();
          if (Math.abs(ky) > EDGE_K) s.pitch -= Math.sign(ky) * ((Math.abs(ky) - EDGE_K) / (1 - EDGE_K)) * EDGE_PITCH_RATE * dt;
        }
        s.pitch = Phaser.Math.Clamp(s.pitch, -MythView.PITCH_DOWN, MythView.PITCH_UP);
        const v = this.body(f).velocity;
        const moving = Math.hypot(v.x, v.y) > 20;
        s.bob += dt * (moving ? 9 : 2.5);
      } else {
        // The bot looks straight at whoever it is shooting.
        const t = this.foes(owner)[0];
        if (t) s.yaw = Math.atan2(t.y - f.y, t.x - f.x);
      }
    }
  }

  /** The cursor, as `handleInput` last saw it (world == screen in the arena). */
  private lastMouseX = 0;
  private lastMouseY = 0;

  /** The cursor's screen offset, −1 at the left edge to +1 at the right. */
  private cursorK(): number {
    const W = this.api.width;
    return Phaser.Math.Clamp((this.lastMouseX - W / 2) / (W / 2), -1, 1);
  }

  /** The cursor's screen offset, −1 at the top edge to +1 at the bottom. */
  private cursorKY(): number {
    const H = this.api.height;
    return Phaser.Math.Clamp((this.lastMouseY - H / 2) / (H / 2), -1, 1);
  }

  private relabelBars(fps: boolean): void {
    const bars = this.api.abilityBars;
    if (fps) {
      const guns: [string, string][] = [
        ['Click  Pistol', '8 damage, stacks 5% vulnerability'],
        ['E  Shotgun', '7 × 6 close; doubles vulnerability'],
        ['R  Grenade Barrage', '3 × 14 in a cone, stack ×1.25 / ×1.5'],
        ['F  Hunter Rifle', '26 piercing; centre hit = 39'],
        ['Q  Shadow Rocket', '30 in 150px, +20 direct, cloud 5/s'],
      ];
      bars.forEach((bar, i) => {
        if (i >= guns.length) return;
        bar.lbl?.setText(guns[i][0]);
        bar.desc?.setText(guns[i][1]);
      });
      return;
    }
    // Back to the sword.
    const abs = this.api.playerAbilities;
    bars.forEach((bar, i) => {
      if (i >= abs.length || i >= 5) return;
      const ab = abs[i];
      bar.lbl?.setText(`${ab.displayKey}  ${ab.name}`);
      bar.desc?.setText(ab.description);
    });
  }

  private paintView(delta: number): void {
    const s = this.sides.player;
    if (this.is('player')) this.ensureView().prepare();
    if (!this.view || !this.view.isOpen()) return;
    const p = this.api.player;
    if (!s.destinyLive || !this.alive(p)) { this.view.hide(); return; }
    const entities: ViewEntity[] = [];
    const threats: ViewThreat[] = [];
    const skip = new Set<Phaser.GameObjects.GameObject>(this.ownShotsFx);
    if (this.crowdFx) skip.add(this.crowdFx.root);
    if (this.headGfx) skip.add(this.headGfx);
    skip.add(p.healthBarGfx).add(p);
    const seen = new Set<Fighter>();
    const bodies: ViewBody[] = [];
    for (const f of [this.api.npc, ...this.api.enemies]) {
      if (!f || seen.has(f) || f === p || !f.active) continue;
      seen.add(f);
      skip.add(f).add(f.healthBarGfx);
      if (!this.alive(f)) continue;
      const stone = this.arms.isStone(f);
      bodies.push({
        f, hpRatio: f.hp / Math.max(1, f.maxHp), label: f === this.api.npc || f.maxHp >= 60 ? f.element?.name : undefined,
        paint: stone ? (g) => this.arms.paintStone(g, f, this.vizT) : undefined,
      });
    }
    // Everyone's shots in the shared group, turned to fly the way the camera sees them go.
    for (const child of this.api.projectiles.getChildren()) {
      const pr = child as Phaser.Physics.Arcade.Image & { isFromPlayer?: boolean };
      if (!pr.active) continue;
      skip.add(pr);
      const v = (pr.body as Phaser.Physics.Arcade.Body | null)?.velocity ?? { x: 0, y: 0 };
      entities.push({
        kind: 'sprite', x: pr.x, y: pr.y, up: 24, texture: pr.texture.key, rot: pr.rotation - s.yaw - Math.PI / 2,
        height: Math.max(13, pr.displayHeight * 1.15), width: Math.max(13, pr.displayWidth * 1.15),
      });
      if (!pr.isFromPlayer) threats.push({ x: pr.x, y: pr.y, vx: v.x, vy: v.y });
    }
    const props: ViewProp[] = this.things().flatMap((q) => { const at = q.pos(); return at ? [{ x: at.x, y: at.y, r: q.r, shot: q.r < 12 }] : []; });
    // Shots kits keep for themselves are already in the picture; this is only the warning.
    const was = this.shotTrail;
    this.shotTrail = new Map();
    for (const r of this.api.projectileRegistry.within('npc', p.x, p.y, 700)) {
      const x = r.getX(), y = r.getY(), o = was.get(r), dt = Math.max(1, delta) / 1000;
      this.shotTrail.set(r, { x, y });
      threats.push({ x, y, vx: o ? (x - o.x) / dt : 0, vy: o ? (y - o.y) / dt : 0 });
    }
    const tint = this.pcol;
    const t = this.vizT;
    for (const bl of this.bullets) {
      entities.push({ kind: 'draw', x: bl.x, y: bl.y, height: 8, draw: (g, sx, sy, sc) => star(g, sx, sy - 30 * sc, Math.max(2, 4 * sc), tint(MYTH.star), 1, { points: 4, rot: t * 9 }) });
    }
    for (const r of this.rockets) {
      entities.push({ kind: 'draw', x: r.x, y: r.y, height: 20, draw: (g, sx, sy, sc) => {
        if (this.doom(r.owner)) { bfgBall(g, sx, sy - 26 * sc, Math.max(4, 11 * sc), t, 1, r.seed); return; }
        voidDisc(g, tint, sx, sy - 26 * sc, Math.max(4, 11 * sc), 1, r.seed, t, 5);
        star(g, sx, sy - 26 * sc, Math.max(3, 6 * sc), tint(MYTH.red), 0.9, { points: 4, rot: t * 6 });
      } });
    }
    for (const gr of this.grenades) {
      const k = Phaser.Math.Clamp((this.now - gr.start) / GREN_FLIGHT_MS, 0, 1);
      const gx = gr.x0 + (gr.tx - gr.x0) * k;
      const gy = gr.y0 + (gr.ty - gr.y0) * k;
      const lift = Math.sin(k * Math.PI) * 60;
      entities.push({ kind: 'draw', x: gx, y: gy, height: 10, draw: (g, sx, sy, sc) => voidDisc(g, tint, sx, sy - lift * sc, Math.max(3, 6 * sc), 1, gr.salvo, t, 3) });
    }
    for (const c of this.clouds) {
      entities.push({ kind: 'draw', x: c.x, y: c.y, height: 60, draw: (g, sx, sy, sc) => paintCloud(g, tint, sx, sy - 30 * sc, Math.max(10, splashOf(this.fighter(c.owner), CLOUD_R) * 0.55 * sc), t, c.seed, 0.55 * Phaser.Math.Clamp((c.until - this.now) / 800, 0, 1)) });
    }
    for (const cs of this.crowdStars) {
      entities.push({ kind: 'draw', x: cs.x, y: cs.y, height: 10, draw: (g, sx, sy, sc) => star(g, sx, sy - 34 * sc, Math.max(2.5, 6 * sc), tint(MYTH.gold), 1, { points: 5, rot: t * 10 }) });
    }
    for (const r of this.rifts) {
      const ready = this.now >= r.readyAt;
      entities.push({ kind: 'draw', x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, height: 6, draw: (g, sx, sy, sc) => {
        g.fillStyle(tint(ready ? MYTH.gold : MYTH.violet), ready ? 0.55 : 0.3);
        g.fillEllipse(sx, sy, Math.max(8, 60 * sc), Math.max(2, 8 * sc));
        if (ready) star(g, sx, sy - 6 * sc, Math.max(2, 7 * sc), tint(MYTH.star), 0.8 + 0.2 * Math.sin(t * 6), { points: 4, rot: t * 2 });
      } });
    }
    const spent = this.liveSpent('player');
    if (spent) {
      const a = Phaser.Math.Clamp((spent.until - this.now) / 600, 0, 1);
      spent.points.forEach((pt, i) => entities.push({ kind: 'draw', x: pt.x, y: pt.y, height: 14, draw: (g, sx, sy, sc) => spentGrenade(g, tint, sx, sy, t, a, i * 7 + 1, Math.max(0.4, sc * 1.6)) }));
    }
    this.fpsBursts = this.fpsBursts.filter((b) => this.now - b.at < (b.kind === 'butt' ? BUTT_STUN_MS : BLAST_FPS_MS));
    for (const b of this.fpsBursts) {
      const age = this.now - b.at;
      if (b.kind === 'blast') {
        entities.push({ kind: 'draw', x: b.x, y: b.y, height: (b.r ?? REGREN_R), draw: (g, sx, sy, sc) => redBlast(g, tint, sx, sy - (b.r ?? REGREN_R) * 0.45 * sc, Math.max(8, (b.r ?? REGREN_R) * 0.75 * sc), age / BLAST_FPS_MS) });
        continue;
      }
      const tgt = b.t && this.alive(b.t) ? b.t : null;
      const x = tgt ? tgt.x : b.x;
      const y = tgt ? tgt.y : b.y;
      const crown = tgt ? Phaser.Math.Clamp((tgt.stunnedUntil - Date.now()) / 300, 0, 1) : 0;
      entities.push({ kind: 'draw', x, y, height: 60, draw: (g, sx, sy, sc) => {
        if (age < BUTT_FX_MS) buttImpact(g, tint, sx, sy - 26 * sc, Math.max(10, 34 * sc), age / BUTT_FX_MS);
        if (crown > 0) stunCrown(g, tint, sx, sy - 62 * sc, Math.max(6, 20 * sc), t, crown);
      } });
    }
    this.tracers = this.tracers.filter((q) => this.now - q.at < TRACER_MS);
    const cheering = this.now < this.cheerUntil || this.now < this.frenzyUntil;
    this.view.setSkin(this.api.skinId('player'));
    this.view.render(delta, {
      x: p.x, y: p.y, yaw: s.yaw, pitch: s.pitch, bob: s.bob, bounds: this.api.bounds,
    }, bodies, props, entities, threats, skip, {
      gun: s.gun, cool: Phaser.Math.Clamp(p.getCooldownRatio(GUN_ABILITY[s.gun]), 0, 1), seconds: this.focus('player', 'highnoon') ? NOON_MS / 1000 : DESTINY_MS / 1000,
      jeering: this.now < this.booUntil, hurtFrom: s.hurt > 0.03 ? this.hurtFrom : null,
      tracers: this.tracers.map((q): ViewTracer => ({ x: q.x, y: q.y, wide: q.wide, k: (this.now - q.at) / TRACER_MS })),
      recoil: s.gunRecoil,
      secondsLeft: Math.max(0, (s.destinyUntil - this.now) / 1000),
      crowdBounce: this.now < this.frenzyUntil ? 2 : cheering ? 1 : 0, crowdArms: cheering ? 1 : 0, hurt: s.hurt,
      hitMark: s.hitMark, headMark: s.headMark, locked: this.lookLocked(),
      rapid: this.now < s.rapidUntil, chain: s.rifleChain,
      shards: s.shards, shardMax: this.shardMax('player'),
      butt: Phaser.Math.Clamp(1 - (this.now - s.buttAt) / BUTT_ANIM_MS, 0, 1),
      blast: Phaser.Math.Clamp(1 - (this.now - s.blastAt) / BLAST_FPS_MS, 0, 1),
      toast: this.fpsToast && this.now - this.fpsToast.at < TOAST_MS
        ? { text: this.fpsToast.text, color: this.fpsToast.color, a: 1 - Math.max(0, (this.now - this.fpsToast.at - TOAST_MS * 0.6) / (TOAST_MS * 0.4)) }
        : null,
    });
  }

  // ── Bot recasts ────────────────────────────────────────────────────────────

  /**
   * The bot spends its own shards. A recast is a press that never touches a cooldown, so it
   * never reaches `castAbility` and the AI routine cannot make it; the kit decides here, off
   * the same opportunities it publishes to the routine, on a human-ish beat.
   */
  private updateBotRecasts(): void {
    if (!this.is('npc') || this.api.isOnline) return;
    const s = this.sides.npc;
    const f = this.api.npc;
    if (!this.alive(f)) return;
    // Slayer's rapid fire for the bot: the pistol's cooldown counts as done at half way.
    if (s.destinyLive && this.now < s.rapidUntil && f.getCooldownRatio('myth-pistol') >= 0.5) f.resetCooldown('myth-pistol');
    const t = this.foes('npc')[0];
    if (!t) return;
    // Excalibur stays up while there is something to drink, and comes down when it has had enough.
    if (this.arms.guarding('npc') && this.arms.guardAge('npc') > 550
      && (this.arms.bankOf('npc') >= 60 || (this.arms.sinceBlock('npc') > 380 && !this.shotIncoming('npc')))) this.arms.release('npc');
    // The head has turned everyone it can: away with it, which frees the hands for Excalibur.
    if (this.arms.gazeSpent('npc')) this.arms.lower('npc');
    if (s.shards <= 0 || this.now < s.nextRecastAt) return;
    const dist = Math.hypot(t.x - f.x, t.y - f.y);
    const decide = (): boolean => {
      if (s.destinyLive) {
        // Q+ Slayer, off cooldown-bound guns.
        if (!this.up('npc', 'q')) return false;
        const cd = (id: string): boolean => f.getCooldownRatio(id) < 1;
        s.aimX = t.x; s.aimY = t.y;
        if (dist < BUTT_R + 10 && cd('myth-shotgun')) return this.doButt('npc');
        const mine = this.rockets.find((r) => r.owner === 'npc');
        if (mine && cd('myth-rocket')) {
          // The rocket is going wide of them: turn it.
          const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - mine.y, t.x - mine.x) - Math.atan2(mine.vy, mine.vx)));
          if (off > 0.5) return this.doReaim('npc', t.x, t.y);
        }
        if (s.spent && this.now < s.spent.until && cd('myth-grenades')
          && s.spent.points.some((pt) => Math.hypot(pt.x - t.x, pt.y - t.y) < splashOf(f, REGREN_R))) return this.doRegrenade('npc');
        if (dist > 220 && cd('myth-rifle') && !s.rifleChain && s.shards >= 2) return this.doRifleRefresh('npc');
        if (dist < 320 && this.now >= s.rapidUntil && s.shards >= 2) return this.doRapid('npc');
        return false;
      }
      // An echo: whichever answer fits the moment and is still cooling.
      const cooling = (id: string): boolean => f.getCooldownRatio(id) < 0.8;
      if (this.arms.guarding('npc') || this.arms.statueOf('npc')) return false;
      if (this.parryCue('npc') && dist > 60 && cooling('myth-excalibur')) return this.echo('npc', 'myth-excalibur');
      if (dist < GAZE_R - 50 && !this.arms.gorgonLive('npc') && !t.unstoppable && cooling('myth-gorgon')) return this.echo('npc', 'myth-gorgon');
      if (dist < 150 && s.shards >= 2 && cooling('myth-horus')) return this.echo('npc', 'myth-horus');
      return false;
    };
    if (decide()) s.nextRecastAt = this.now + 420;
  }

  // ── Avatars ────────────────────────────────────────────────────────────────

  private updateAvatars(delta: number, playerIs: boolean, npcIs: boolean): void {
    for (const owner of BOTH) {
      const is = owner === 'player' ? playerIs : npcIs;
      const f = this.fighter(owner);
      let av = this.avatar(owner);
      if (!is || !f || !f.active) {
        if (av) { av.destroy(); if (owner === 'player') this.playerAvatar = null; else this.npcAvatar = null; }
        continue;
      }
      if (!av) {
        const skinned = makeSkinAvatar(this.api.skinId(owner), this.api.scene);
        if (skinned && !(skinned instanceof MythAvatar)) skinned.destroy();
        av = skinned instanceof MythAvatar ? skinned : new MythAvatar(this.api.scene, this.col(owner));
        if (owner === 'player') this.playerAvatar = av; else this.npcAvatar = av;
        av.setEye(this.masteryOn(owner));
      }
      const s = this.side(owner);
      av.setFacing(this.aimAngle(owner));
      av.setMastered(this.masteryOn(owner));
      av.setHammer(!this.arms.hammerOut(owner));
      if (this.arms.guarding(owner) || this.arms.cutting(owner)) av.setBladePower(this.arms.bankOf(owner) / 84);
      av.update(delta, f.x, f.y, f.alpha);
    }
  }

  // ── Banter ─────────────────────────────────────────────────────────────────

  private banterSpeaker(who: 'myth' | 'foe', playerIs: boolean): Fighter | null {
    const mythOwner: Owner = playerIs ? 'player' : 'npc';
    const foeOwner: Owner = playerIs ? 'npc' : 'player';
    const f = this.fighter(who === 'myth' ? mythOwner : foeOwner);
    return f && f.active ? f : null;
  }

  private updateBanter(delta: number, playerIs: boolean, npcIs: boolean): void {
    void delta;
    if (!playerIs && !npcIs) return;
    if (this.api.isInvasion) return;
    const p = this.api.player;
    const n = this.api.npc;
    if (!p || !n || !p.active || !n.active) return;
    if (!this.banter) {
      const foeId = playerIs ? this.api.npcElementId : this.api.elementId;
      const mythOwner: Owner = playerIs ? 'player' : 'npc';
      this.banter = this.doom(mythOwner) ? doomBanter(foeId) : banterFor(playerIs && npcIs ? 'myth' : foeId);
    }
    // The three beats.
    const both = this.alive(p) && this.alive(n);
    const lowest = Math.min(p.hp / Math.max(1, p.maxHp), n.hp / Math.max(1, n.maxHp));
    if (this.banterStage === 0 && this.matchT > 2500 && both) { this.banterQueue = [...this.banter.opener]; this.banterStage = 1; this.banterNextAt = this.now; }
    else if (this.banterStage === 1 && this.banterQueue.length === 0 && !this.bubble && this.matchT > 14000 && lowest < 0.68 && both) { this.banterQueue = [...this.banter.mid]; this.banterStage = 2; this.banterNextAt = this.now; }
    else if (this.banterStage === 2 && this.banterQueue.length === 0 && !this.bubble && lowest < 0.3 && both) { this.banterQueue = [...this.banter.closer]; this.banterStage = 3; this.banterNextAt = this.now; }

    if (this.bubble && this.now >= this.bubble.until) { this.bubble = null; this.banterNextAt = this.now + 350; }
    if (!this.bubble && this.banterQueue.length > 0 && this.now >= this.banterNextAt) {
      const line = this.banterQueue.shift()!;
      const speaker = this.banterSpeaker(line.who, playerIs);
      if (!speaker || speaker.hp <= 0) { this.banterQueue = []; return; }
      this.bubble = { who: line.who, text: line.text, until: this.now + Math.min(4600, 1500 + line.text.length * 42) };
      Sfx.playAt('ui-type', speaker.x, { rate: line.who === 'myth' ? 0.8 : 1.1, volume: 0.35 });
    }
    this.paintBubble(playerIs);
  }

  private paintBubble(playerIs: boolean): void {
    const { scene } = this.api;
    if (!this.bubble) {
      this.bubbleGfx?.clear();
      this.bubbleText?.setVisible(false);
      return;
    }
    if (!this.bubbleGfx) this.bubbleGfx = scene.add.graphics().setDepth(19.92);
    if (!this.bubbleText) {
      this.bubbleText = scene.add.text(0, 0, '', {
        fontSize: '11px', fontFamily: FONT_UI, color: '#fff6d5', wordWrap: { width: 212 }, align: 'center',
      }).setOrigin(0.5).setDepth(19.93);
    }
    const speaker = this.banterSpeaker(this.bubble.who, playerIs);
    if (!speaker) return;
    const txt = this.bubbleText;
    txt.setText(this.bubble.text).setVisible(true);
    const w = Math.min(228, txt.width + 18);
    const h = txt.height + 14;
    const W = this.api.width;
    const H = this.api.height;
    let bx: number;
    let by: number;
    let tx: number;
    let ty: number;
    if (this.sides.player.destinyLive) {
      // In first person the heads are not where the screen says they are: pin the bubbles.
      const mine = this.bubble.who === (playerIs ? 'myth' : 'foe');
      bx = mine ? 150 : W - 150;
      by = mine ? H - 150 : 110;
      tx = mine ? 150 : W - 150;
      ty = mine ? H - 150 + h / 2 + 10 : 110 - h / 2 - 10;
    } else {
      bx = Phaser.Math.Clamp(speaker.x, w / 2 + 8, W - w / 2 - 8);
      by = Math.max(h / 2 + 40, speaker.y - 62 - h / 2);
      tx = speaker.x;
      ty = speaker.y - 34;
    }
    const isMyth = this.bubble.who === 'myth';
    const mc = this.col(playerIs ? 'player' : 'npc');
    const fill = isMyth ? mc(MYTH.deep) : 0x1a1a24;
    const stroke = isMyth ? mc(MYTH.iris) : 0xb9b9cc;
    const g = this.bubbleGfx;
    g.clear();
    paintBubble(g, bx, by, w, h, tx, ty, fill, stroke, 1);
    if (isMyth) pinpricks(g, this.pcol, bx, by, w / 2.4, 41, 5, this.vizT, 0.5);
    txt.setPosition(bx, by);
  }

  // ── Painting ───────────────────────────────────────────────────────────────

  private paintGround(): void {
    const g = this.groundGfx;
    if (!g) return;
    g.clear();
    const t = this.vizT;
    for (const c of this.clouds) {
      const a = Phaser.Math.Clamp((c.until - this.now) / 800, 0, 1) * 0.85;
      paintCloud(g, this.col(c.owner), c.x, c.y, splashOf(this.fighter(c.owner), CLOUD_R), t, c.seed, a);
    }
    this.arms.paintGround(g, t);
    // Q+ Slayer: the salvo's spent casings, smoking where they burst, for as long as they can go again.
    for (const owner of BOTH) {
      const sp = this.liveSpent(owner);
      if (!sp) continue;
      const a = Phaser.Math.Clamp((sp.until - this.now) / 600, 0, 1);
      sp.points.forEach((pt, i) => spentGrenade(g, this.col(owner), pt.x, pt.y, t, a, i * 7 + 1));
    }
    // E+ rifts: a jagged crack of starlight in the floor; gold and pulsing when ready, a dim
    // scar with a mending arc while it recharges.
    for (const r of this.rifts) {
      const ready = this.now >= r.readyAt;
      const k = ready ? 1 : 1 - (r.readyAt - this.now) / RIFT_RECHARGE_MS;
      paintRift(g, this.col(r.owner), r.x0, r.y0, r.x1, r.y1, r.seed, t, ready ? 1 : 0.35, ready, Math.min(1, (this.now - r.born) / 220));
      if (!ready) {
        const mx = (r.x0 + r.x1) / 2;
        const my = (r.y0 + r.y1) / 2;
        g.lineStyle(2, this.col(r.owner)(MYTH.gold), 0.6);
        g.beginPath();
        g.arc(mx, my, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k, false);
        g.strokePath();
      }
    }
    // Q+ spent grenades, still smoking where they lie, while the red second blast is on offer.
    for (const owner of BOTH) {
      const sp = this.side(owner).spent;
      if (!sp || this.now >= sp.until || !this.up(owner, 'q') || this.grenades.some((q) => q.owner === owner)) continue;
      for (const pt of sp.points) {
        g.fillStyle(this.col(owner)(MYTH.void), 0.8);
        g.fillCircle(pt.x, pt.y, 6);
        g.lineStyle(1.5, this.col(owner)(MYTH.red), 0.5 + 0.4 * Math.sin(t * 8 + pt.x));
        g.strokeCircle(pt.x, pt.y, 8);
      }
    }
    // The grenades' landing marks.
    for (const gr of this.grenades) {
      const k = Phaser.Math.Clamp((this.now - gr.start) / GREN_FLIGHT_MS, 0, 1);
      g.lineStyle(1.5, this.col(gr.owner)(MYTH.red), 0.3 + 0.5 * k);
      g.strokeCircle(gr.tx, gr.ty, splashOf(this.fighter(gr.owner), GREN_R) * (0.4 + 0.6 * k));
    }
  }

  private paintAir(): void {
    const g = this.airGfx;
    if (!g) return;
    g.clear();
    const t = this.vizT;
    this.arms.paintAir(g, t);
    for (const cs of this.crowdStars) {
      star(g, cs.x, cs.y, 5, this.col(cs.owner)(MYTH.gold), 0.95, { points: 5, rot: t * 10 + cs.seed });
      star(g, cs.x, cs.y, 2.5, this.col(cs.owner)(MYTH.white), 1, { points: 4, rot: -t * 6 });
    }
    for (const bl of this.inView() ? [] : this.bullets) {
      const a = Math.atan2(bl.vy, bl.vx);
      g.lineStyle(2, this.col(bl.owner)(MYTH.star), 0.9);
      g.lineBetween(bl.x - Math.cos(a) * 12, bl.y - Math.sin(a) * 12, bl.x, bl.y);
      star(g, bl.x, bl.y, 4, this.col(bl.owner)(MYTH.star), 1, { points: 4, rot: t * 9 });
    }
    for (const gr of this.inView() ? [] : this.grenades) {
      const k = Phaser.Math.Clamp((this.now - gr.start) / GREN_FLIGHT_MS, 0, 1);
      const gx = gr.x0 + (gr.tx - gr.x0) * k;
      const gy = gr.y0 + (gr.ty - gr.y0) * k - Math.sin(k * Math.PI) * 60;
      voidDisc(g, this.col(gr.owner), gx, gy, 6, 1, gr.salvo + k, t, 3);
    }
    for (const r of this.inView() ? [] : this.rockets) {
      const a = Math.atan2(r.vy, r.vx);
      if (this.doom(r.owner)) {
        // Doom: the rocket is a BFG ball trailing green sparks (same footprint and path).
        for (let i = 1; i <= 4; i++) {
          const k = i / 4;
          g.fillStyle(0x7dff4a, 0.6 - k * 0.45);
          g.fillCircle(r.x - Math.cos(a) * 14 * i, r.y - Math.sin(a) * 14 * i, 5 * (1 - k) + 1.5);
        }
        bfgBall(g, r.x, r.y, 11, t, 1, r.seed);
        continue;
      }
      // A fat void shell with a red star nose and a trail of stars behind it.
      for (let i = 1; i <= 4; i++) {
        const k = i / 4;
        star(g, r.x - Math.cos(a) * 16 * i, r.y - Math.sin(a) * 16 * i, 4 * (1 - k) + 1, this.col(r.owner)(MYTH.haze), 0.8 - k * 0.6, { points: 4, rot: t * 5 + i });
      }
      voidDisc(g, this.col(r.owner), r.x, r.y, 11, 1, r.seed, t, 5);
      star(g, r.x + Math.cos(a) * 10, r.y + Math.sin(a) * 10, 6, this.col(r.owner)(MYTH.red), 0.95, { points: 4, rot: a });
    }
  }

  /** Shards over the heads, and the open window's hint. */
  private paintHeads(playerIs: boolean, npcIs: boolean): void {
    const g = this.headGfx;
    if (!g) return;
    g.clear();
    const t = this.vizT;
    for (const owner of BOTH) {
      const is = owner === 'player' ? playerIs : npcIs;
      const f = this.fighter(owner);
      if (!is || !this.alive(f)) continue;
      const s = this.side(owner);
      const y = f.y - 46;
      const max = this.shardMax(owner);
      if (s.shards > 0) {
        // The crowd's gift, hung over the head as a little constellation: the full set of
        // sockets as faint star outlines, the shards held glowing in them, joined by threads
        // of starlight.
        const tint = this.col(owner);
        const slotX = (i: number) => f.x + (i - (max - 1) / 2) * 15;
        const slotY = (i: number) => y + Math.sin(t * 3 + i) * 2 - (i === Math.floor(max / 2) ? 3 : 0);
        g.fillStyle(tint(MYTH.void), 0.45);
        g.fillEllipse(f.x, y - 1, max * 15 + 14, 20);
        g.lineStyle(1, tint(this.now < s.frenzyUntil ? MYTH.gold : MYTH.haze), 0.35);
        g.strokeEllipse(f.x, y - 1, max * 15 + 14, 20);
        for (let i = 0; i < max - 1; i++) {
          const lit = i + 1 < s.shards;
          g.lineStyle(1, tint(lit ? MYTH.shard : MYTH.violet), lit ? 0.7 : 0.4);
          g.lineBetween(slotX(i), slotY(i), slotX(i + 1), slotY(i + 1));
        }
        for (let i = 0; i < max; i++) {
          if (i < s.shards) {
            paintShard(g, tint, slotX(i), slotY(i), 6, t * 2.4 + i * 1.2, 0.95);
          } else {
            star(g, slotX(i), slotY(i), 3, tint(MYTH.violet), 0.7, { points: 4, rot: t * 0.5 });
            g.fillStyle(tint(MYTH.void), 1);
            g.fillCircle(slotX(i), slotY(i), 1);
          }
        }
      }
    }
  }

  // ── Statuses ───────────────────────────────────────────────────────────────

  private pushStatuses(playerIs: boolean): void {
    const set = (id: string, st: CustomStatus | null): void => this.api.setStatusIndicator(id, st);
    const s = this.sides.player;
    set('myth-shards', playerIs && s.shards > 0 ? {
      name: 'Echo Shards', emoji: '💠', color: MYTH.shard,
      description: `The crowd's gift. Press E, R or F while it is still on cooldown to spend one and cast it again at once. ${this.shardMax('player')} at most.`,
      count: s.shards, priority: 150,
    } : null);
    set('myth-guard', playerIs && this.arms.guarding('player') ? {
      name: 'Excalibur Raised', emoji: '⚔️', color: MYTH.gold,
      description: `Everything from the front is blocked and stored. Let go of E to give it back in cuts: ${this.arms.cutsFor(this.arms.bankOf('player'))} so far.`,
      count: this.arms.cutsFor(this.arms.bankOf('player')),
    } : null);
    const stone = playerIs ? this.arms.statueOf('player') : null;
    set('myth-statue', stone ? {
      name: 'Turned to Stone', emoji: '🗿', color: MYTH.eye,
      description: `Deal ${STONE_HP} damage to it and it shatters for ${SHATTER_DMG} and a burst of shards. Left alone, it crumbles.`,
      until: stone.until,
    } : null);
    set('myth-petrified', this.arms.isStone(this.api.player) ? {
      name: 'Petrified', emoji: '🗿', color: MYTH.eye,
      description: 'Stone. You cannot act until it crumbles or is broken.', priority: 30,
    } : null);
    set('myth-indomitable', playerIs && s.indomLive ? {
      name: 'Indomitable', emoji: '🛡️', color: MYTH.gold,
      description: 'Stuns and slows do not work on you.',
      until: s.indomitableUntil,
    } : null);
    set('myth-rift', playerIs && this.now < s.riftSpeedUntil ? {
      name: 'World Shatter', emoji: '🌌', color: MYTH.gold,
      description: 'Stepped through your own rift: 30% faster and Indomitable.',
      until: s.riftSpeedUntil,
    } : null);
    set('myth-frenzy', playerIs && this.now < s.frenzyUntil ? {
      name: 'The Crowd Goes Wild', emoji: '🎉', color: MYTH.gold,
      description: `The crowd is throwing stars at your foe: ${CROWD_STAR_DAMAGE} each.`,
      until: s.frenzyUntil,
    } : null);
    set('myth-rapid', playerIs && s.destinyLive && this.now < s.rapidUntil ? {
      name: 'Rapid Fire', emoji: '⚡', color: MYTH.gold,
      description: 'The pistol fires twice as fast.',
      until: s.rapidUntil,
    } : null);
    set('myth-chain', playerIs && s.destinyLive && s.rifleChain ? {
      name: 'Headshot Chain', emoji: '🎯', color: MYTH.gold,
      description: 'Every rifle headshot refreshes the rifle. Miss the head and the chain ends.',
    } : null);
    set('myth-destiny', playerIs && s.destinyLive ? {
      name: 'Final Destiny', emoji: '🔫', color: MYTH.gold,
      description: 'First person. WASD walks where you look, the cursor turns you, and the five keys are five guns.',
      until: s.destinyUntil,
    } : null);
    set('myth-last-stand', playerIs && s.stand === 'live' ? {
      name: 'Indomitable', emoji: '🩸', color: MYTH.red,
      description: `You should be dead. Held at 1 HP — deal ${STAND_GOAL} damage before this runs out and the crowd gives you a second breath at full health. Fail and you fall.`,
      until: s.standUntil, count: Math.min(STAND_GOAL, Math.round(s.standDealt)), suffix: `/${STAND_GOAL}`, priority: 160,
    } : null);
    const myTrap = this.traps.find((t) => t.owner === 'player') ?? null;
    set('myth-wormhole', playerIs && myTrap ? {
      name: 'Wormhole', emoji: '🌀', color: MYTH.red,
      description: 'A foe is trapped in the Lands of Myth. Stand next to the red portal to peer in. They come out where it stands.',
      until: myTrap.until,
    } : null);
    // The player on the receiving end of a wormhole.
    const caught = this.traps.find((t) => t.local) ?? null;
    set('myth-trapped', caught ? {
      name: 'Lands of Myth', emoji: '🌀', color: MYTH.red,
      description: 'Trapped beyond the wormhole: beasts and beyonders keep coming. WASD to move, Click to strike. You are sent back when the portal lets go.',
      until: caught.until, priority: 40,
    } : null);
  }

  // ── Readers for ArenaScene ─────────────────────────────────────────────────

  /** Memory's Rebirth: the struck side loses part of what it has built up. Returns a label, or null. */
  rebirthDrain(owner: Owner): string | null {
    const s = this.side(owner);
    if (s.dealt.length === 0) return null;
    // The crowd forgets what it was cheering for.
    s.dealt = [];
    return '−CHEERS';
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private speedMult(owner: Owner): number {
    const s = this.side(owner);
    let m = this.arms.speedMult(owner);
    if (this.now < s.riftSpeedUntil) m *= RIFT_SPEED;
    return m;
  }

  getBarRatio(abilityId: string, time: number): number {
    void time;
    const p = this.api.player;
    const s = this.sides.player;
    if (abilityId === WORMHOLE_ID) {
      if (this.traps.some((t) => t.owner === 'player')) return 1;
      return Phaser.Math.Clamp(1 - (this.now - s.wormLastAt) / WORM_CD_MS, 0, 1);
    }
    if (s.destinyLive) {
      const gun: Record<string, string> = {
        'myth-mjolnir': 'myth-pistol', 'myth-excalibur': 'myth-shotgun', 'myth-gorgon': 'myth-grenades',
        'myth-horus': 'myth-rifle', 'myth-destiny': 'myth-rocket',
      };
      return p.getCooldownRatio(gun[abilityId] ?? abilityId);
    }
    if (abilityId === 'myth-excalibur' && this.arms.guarding('player')) return this.arms.guardLeft('player');
    if (abilityId === 'myth-gorgon' && this.arms.gorgonLive('player')) return this.arms.gorgonLeft('player');
    return p.getCooldownRatio(abilityId);
  }

  // ── Readers for the bot ────────────────────────────────────────────────────

  shardsOf(owner: Owner): number { return this.side(owner).shards; }

  hammerOut(owner: Owner): boolean { return this.arms.hammerOut(owner); }
  gorgonLive(owner: Owner): boolean { return this.arms.gorgonLive(owner); }
  statueUp(owner: Owner): boolean { return this.arms.statueOf(owner) !== null; }
  indomitable(owner: Owner): boolean { return this.side(owner).indomLive; }
  guarding(owner: Owner): boolean { return this.arms.guarding(owner); }

  /**
   * Something is about to land on this side: a foe in arm's reach, or a hostile shot close and
   * closing. The bot's cue to raise the sword. Read-only.
   */
  parryCue(owner: Owner): boolean {
    const f = this.fighter(owner);
    if (!this.alive(f)) return false;
    for (const t of this.foes(owner)) if (Math.hypot(t.x - f.x, t.y - f.y) <= PARRY_CUE_MELEE) return true;
    return this.shotIncoming(owner);
  }

  /** A hostile shot close and closing, from the shared group or a kit's own list. */
  private shotIncoming(owner: Owner): boolean {
    const f = this.fighter(owner);
    if (this.api.projectileRegistry.nearest(owner === 'player' ? 'npc' : 'player', f.x, f.y, PARRY_CUE_SHOT * 0.75)) return true;
    for (const child of this.api.projectiles.getChildren()) {
      const pr = child as Phaser.Physics.Arcade.Image & { isFromPlayer?: boolean };
      if (!pr.active || (owner === 'npc' ? !pr.isFromPlayer : pr.isFromPlayer)) continue;
      const dx = f.x - pr.x;
      const dy = f.y - pr.y;
      const d = Math.hypot(dx, dy);
      if (d > PARRY_CUE_SHOT) continue;
      const v = pr.body ? (pr.body as Phaser.Physics.Arcade.Body).velocity : null;
      if (!v || (v.x * dx + v.y * dy) > 0) return true;
    }
    return false;
  }
  destinyLive(owner: Owner): boolean { return this.side(owner).destinyLive; }

  /** Mastery: Indomitable's eight seconds are running — there is nothing left to retreat for. */
  standLive(owner: Owner): boolean { return this.side(owner).stand === 'live'; }
  /** This body is in the Lands of Myth: out of the arena, untouchable and not acting. */
  isTrapped(f: Fighter): boolean { return this.traps.some((t) => t.victim === f); }

  /**
   * Mastery synergy: this side's captive is about to come back out of its red portal. The point
   * beside the portal to be standing on when they do — Excalibur's arc is waiting there.
   */
  portalPoint(owner: Owner): { x: number; y: number } | null {
    const tr = this.traps.find((t) => t.owner === owner);
    const f = this.fighter(owner);
    if (!tr || !this.alive(f) || tr.until - this.now > 2600) return null;
    const a = Math.atan2(f.y - tr.worm.y, f.x - tr.worm.x);
    return { x: tr.worm.x + Math.cos(a) * 70, y: tr.worm.y + Math.sin(a) * 70 };
  }

  /** Damage taken by this side in the last 1.5s — the cue to press R. */
  takenRecent(owner: Owner): number {
    return this.side(owner).taken.filter((t) => this.now - t.at <= 1500).reduce((a, t) => a + t.amount, 0);
  }

  /** The crowd is close to cheering: a committed burst of damage now is a shard. */
  cheerClose(owner: Owner): boolean {
    const s = this.side(owner);
    if (this.now < s.cheerSleepUntil || s.shards >= SHARD_MAX) return false;
    return s.dealt.reduce((a, t) => a + t.amount, 0) >= CHEER_DEALT * 0.5;
  }

  /** Pistol stacks on this side's target, 0–4. */
  vulnStacksOn(t: Fighter): number { return Date.now() < t.mythVulnUntil ? t.mythVulnStacks : 0; }
}
