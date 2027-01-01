import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import type { Ability } from '../Ability';
import { Sfx } from '../../audio';
import { EchoDoubles, nearest } from './EchoDouble';
import {
  ArmGesture, ECHO, EchoAura, EchoAuraStyle, EchoAvatar, EchoColorFn, EchoFx,
  chirpRing, echoChirpLayered, eyeGlyph, shockwaveHits,
} from './EchoVisuals';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { drawAmethystCluster, drawAmethystDart, drawSonicBoom } from './skins/WardenFx';

// ── Arena API ────────────────────────────────────────────────────────────────

export interface EchoArenaApi {
  get player(): Fighter;
  get npc(): Fighter;
  get scene(): Phaser.Scene;
  get pointer(): Phaser.Input.Pointer;
  get eKey(): Phaser.Input.Keyboard.Key;
  get rKey(): Phaser.Input.Keyboard.Key;
  get fKey(): Phaser.Input.Keyboard.Key;
  get qKey(): Phaser.Input.Keyboard.Key;
  /** The mastery ability's own key. */
  get masteryKey(): Phaser.Input.Keyboard.Key;
  get spaceKey(): Phaser.Input.Keyboard.Key;
  get projectiles(): Phaser.Physics.Arcade.Group;
  /** Everything the player can hit: the opponent in a duel, the husks in reach in an Invasion. */
  get enemies(): Fighter[];
  get isInvasion(): boolean;
  /** The element a body fights with, for the double torn off it. */
  elementOf(f: Fighter): string;
  /** The registered kit `owner`'s opponent plays, for shots that never enter the shared group. */
  foeKit(owner: 'player' | 'npc'): object | null;
  /** Tell the other kits' field objects (Void's crystal, a pylon) about a blast that landed here. */
  notifyAoe(owner: 'player' | 'npc', x: number, y: number, r: number, damage: number): void;
  /** Cast `ability` for `owner` as if stood at (fx, fy), leaving the owner's own body as it was. */
  castFrom(owner: 'player' | 'npc', ability: Ability, fx: number, fy: number, tx: number, ty: number): void;
  hasNpcUpgrade(slot: string): boolean;
  get nukeChanneling(): boolean;
  get npcElementId(): string;
  /** The ability id the NPC cast this frame, or null. Drives Vibration Detection's cast pings. */
  get npcCastId(): string | null;
  /** Echo Mastery is on for the local player this match. */
  get masteryActive(): boolean;
  masteryBindFor(slot: string): string | null;
  recordMasteryStat(key: string, amount: number): void;
  broadcastMasteryCast(enhId: string): void;
  /** `(owner, base) => displayed` — the owner's skin, or the identity. */
  echoColor(owner: 'player' | 'npc', base: number): number;
  /** The owner's equipped skin id, or null. */
  skinId(owner: 'player' | 'npc'): string | null;
  spawnHitFlash(x: number, y: number, color: number): void;
  showFloatingText(x: number, y: number, text: string, color: string): void;
  dealAoeDamageToNpc(cx: number, cy: number, radius: number, damage: number): void;
  dealAoeDamageToPlayer(cx: number, cy: number, radius: number, damage: number): void;
  lockCaster(owner: 'player' | 'npc', durationMs: number): void;
  healCaster(owner: 'player' | 'npc', amount: number): void;
  startCooldown(owner: 'player' | 'npc', abilityId: string): void;
  getSceneWidth(): number;
  getSceneHeight(): number;
  isEclipseRevealActive(): boolean;
  hasUpgrade(slot: string): boolean;
  hasPerk(owner: 'player' | 'npc', perkId: string): boolean;
  hasFocus(owner: 'player' | 'npc', focusId: string): boolean;
}

// ── Internal types ───────────────────────────────────────────────────────────

interface EchoProj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounceCount: number;
  lastBounceAt: number;
  owner: 'player' | 'npc';
  active: boolean;
  /** 1, or less for the shouts an Alpha Bat squeaks out. */
  scale: number;
}

interface GuessReveal {
  x: number;
  y: number;
  expiresAt: number;
}

interface EclipseLine {
  cx: number;
  cy: number;
  angle: number;
  len: number;
  detonateAt: number;
  owner: 'player' | 'npc';
}

interface BatAttach {
  targetRef: Fighter;
  nextBiteAt: number;
  endsAt: number;
  owner: 'player' | 'npc';
}

type Owner = 'player' | 'npc';

/** A body lashed by a sonic whip, and the welts hanging in the air round it. */
interface Lashed {
  f: Fighter;
  owner: Owner;
  until: number;
  marks: { ox: number; oy: number; a: number; len: number; bornAt: number }[];
}

/** A pool of light spilt by a carried lantern (R+). */
interface Spill { x: number; y: number; owner: Owner; bornAt: number; seed: number }

/** What each side has running of the things both sides can do. */
interface SideState {
  lantern: { on: boolean; hp: number; hits: number; hitAt: number; litMs: number; lastX: number; lastY: number };
  /** Hypersense is ready again at this time. */
  senseAt: number;
  whipAt: number;
  clawAt: number;
  relayAt: number;
  swing: number;
  /** The untouchable moment after a latch lets go. */
  safeUntil: number;
  /** This side is the one stood in the dark (the other's Q+). */
  darkUntil: number;
}

interface BatTracker {
  targetRef: Fighter;
  expiresAt: number;
  lastPingAt: number;
}

// ── Hypersense, whips and claws ──────────────────────────────────────────────

const SENSE_MS = 3000;
/** In bat form the ears do the work. */
const SENSE_BAT_MS = 1000;
/** A bullet is dodged once it is this long from landing, if it would land within this far of the middle of you. */
const SENSE_LEAD_S = 0.3;
const SENSE_WIDTH = 34;
const SENSE_DASH_SPEED = 520, SENSE_DASH_MS = 280;

const EXPOSE_MS = 2000;

const WHIP_MS = 400;
const WHIP_DAMAGE = 10;
const WHIP_RANGE = 340;
/** How near the cursor has to be to somebody to count as holding it over them. */
const WHIP_HOLD_R = 42;
const LASH_MS = 5000;
const LASH_AREA = 95;
const LASH_CLAW_MULT = 1.5;

const CLAW_MS = 160;
const CLAW_DAMAGE = 4;
const CLAW_REACH = 62, ALPHA_CLAW_REACH = 98;
const CLAW_HALF = 1.0;

const ALPHA_SHOUT_SCALE = 0.6, ALPHA_SHOUT_DAMAGE = 0.55;
/** Knocked off the shout's 2s cooldown when it is an Alpha Bat's. */
const ALPHA_SHOUT_REFUND_MS = 1100;

const BITE_MS = 500;
const BITE = 5;
const LATCH_SAFE_MS = 2000;

const LANTERN_HITS = 3;
/** Two losses of health closer together than this are one shot. */
const LANTERN_HIT_GAP_MS = 120;
const SPILL_MS = 5000, SPILL_STEP = 24, SPILL_R = 48;

/** Guess: right on them, and the wash round it. */
const GUESS_DIRECT_R = 44, GUESS_AOE_R = 90;

/** The radius an Echo sees by, and what its Q+ leaves the enemy with. */
const SIGHT_R = 90;
const FLASH_MS = 4000;
const LINES = 8, LINES_AT_CURSOR = 6;

const makeSide = (): SideState => ({
  lantern: { on: false, hp: 0, hits: 0, hitAt: 0, litMs: 0, lastX: 0, lastY: 0 },
  senseAt: 0, whipAt: 0, clawAt: 0, relayAt: 0, swing: 1, safeUntil: 0, darkUntil: 0,
});

// ── Mastery: Echo Bloom ──────────────────────────────────────────────────────

const BLOOM_COOLDOWN_MS = 12000;
/** Blooms one owner may keep planted. Planting past this replaces the oldest. */
const BLOOM_MAX = 3;
const BLOOM_SEED_SPEED = 540;
/** Hold C this long to open the bloom's eye instead of planting a seed. */
const BLOOM_HOLD_MS = 220;
/** A bloom sees by a thin beam at your cursor, with a glimmer round its own petals. */
const BLOOM_BEAM = 300, TERROR_BEAM = 210;
const BLOOM_BEAM_HALF = Phaser.Math.DegToRad(12);
const BLOOM_GLIMMER = 20;
/** The beam's cell: how long it burns, how long it takes to fill again unwatched, and when a dead one relights. */
const BLOOM_CELL_MS = 7000, BLOOM_REFILL_MS = 11000, BLOOM_RELIGHT = 0.3;
/** Total Eclipse makes blooms flourish: bigger, and spitting on their own. */
const FLOURISH_MS = 8000, FLOURISH_SIZE = 1.7, FLOURISH_SHOT_MS = 850, FLOURISH_RANGE = 460;
const BLOOM_SHOT_COOLDOWN_MS = 350;
const BLOOM_SHOT_SPEED = 620;
const BLOOM_SHOT_DAMAGE = 5;
const TERROR_SHOT_DAMAGE = 10;
const BLOOM_SHOT_LIFETIME_MS = 2200;
const TERROR_LIFETIME_MS = 15000;
/** Outgoing-damage multiplier applied to whoever a terror bloom is rooted in. */
const TERROR_WEAKEN_MULT = 0.75;
const VIEW_SHIELD_HP = 100;
const VIEW_SELF_SHOT_SHIELD = 25;
const TERROR_WARP_WEAK_HP = 100;
const BIOLUM_MS = 8000;
const BIOLUM_RADIUS_MULT = 1.25;

/** Torch (divine perk): raw damage taken at which the flame has burned down to its floor. */
const TORCH_FADE_DAMAGE = 350;
/** How far back the heat trail a terror bloom paints reaches. */
const HEAT_TRAIL_MS = 6000;
const HEAT_TRAIL_SAMPLE_MS = 70;
const ECHO_BLOOM_COLOR = ECHO.pale;
const TERROR_BLOOM_COLOR = ECHO.terror;

interface Blossom {
  kind: 'echo' | 'terror';
  x: number;
  y: number;
  /** Blooms rooted in a fighter ride under it; planted ones sit above the fog. */
  onHost: boolean;
  /** Fighter the bloom is rooted in; null once it is planted in scenery (or its host died). */
  host: Fighter | null;
  offX: number;
  offY: number;
  bornAt: number;
  /** Infinity for echo blooms — they only ever leave by being replaced or spent. */
  expiresAt: number;
  owner: 'player' | 'npc';
  /** True while this bloom's 25% weaken is folded into its host's outgoingDamageMult. */
  weakenApplied: boolean;
  swaySeed: number;
  /** What is left in its beam's cell, 0–1. */
  charge: number;
  /** Ran dry: dark until the cell is back to `BLOOM_RELIGHT`. */
  flat: boolean;
  flourishUntil: number;
  nextShotAt: number;
}

interface BloomSeed {
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: 'player' | 'npc';
  trail: { x: number; y: number }[];
}

interface BloomBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  kind: 'echo' | 'terror';
  owner: 'player' | 'npc';
  bornAt: number;
}

/** One quadrant flare of the Vibration Detection ring. */
interface VibeArc {
  quadrant: number;
  bornAt: number;
  strong: boolean;
}

/** How long a footstep's flare and a cast's stay on the ring. */
const VIBE_STEP_MS = 420, VIBE_CAST_MS = 700;

interface HeatSample {
  x: number;
  y: number;
  at: number;
}

// ── EchoKit ──────────────────────────────────────────────────────────────────

// ── Focuses ───────────────────────────────────────────────────────────────

/** Resonance: a shout that grows on every wall (it dies after five). */
const RESONANCE_BASE = 12;
const RESONANCE_PER_BOUNCE = 8;
const RESONANCE_SPEED = 1.3;
/** Oracle: a surer, sharper Guess. */
const ORACLE_DIRECT = 38;
const ORACLE_REACH = 62;
/** Vampire: a longer, deeper latch. */
const VAMPIRE_DRAIN = 8;
const VAMPIRE_LATCH_MS = 4000;
const VAMPIRE_FLIGHT_MS = 8000;

/** Every ability drives an arm gesture, on the NPC rig as well as the player's. */
const CAST_GESTURES: Record<string, ArmGesture> = {
  'echo-shot': 'punch',
  'echo-guess': 'sweep',
  'echo-lantern': 'flex',
  'echo-bat': 'dash',
  'echo-eclipse': 'raise',
};

export class EchoKit {
  private arena: EchoArenaApi;

  // ── Visuals ────────────────────────────────────────────────────────────
  /** Colour mappers + effect painters, one per owner so a skin recolours one side. */
  private readonly pcol: EchoColorFn;
  private readonly ncol: EchoColorFn;
  private readonly pfx: EchoFx;
  private readonly nfx: EchoFx;
  /** The bat-thing rig (membrane hands, eyes, crown wings) for each echo fighter. */
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  /** Stance tells, per side where both can run one. */
  private auras: Partial<Record<`${'player' | 'npc'}:${EchoAuraStyle}`, EchoAura>> = {};
  /**
   * Two layers, because these objects are not all in the same place. Blooms rooted in a fighter,
   * listening marks and summon light lie under the fog and under the fighters; bolts, lines,
   * doubles and blooms are thrown out in front and must clear it.
   */
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  /** Shared animation clock for every per-frame painter in this kit. */
  private vizT = 0;
  /** Last cursor position, cached in handleInput — `update` has no pointer. */
  private lastAimX = 0;
  private lastAimY = 0;

  // Fog
  private fogOverlayRT: Phaser.GameObjects.RenderTexture | null = null;
  private fogEraser: Phaser.GameObjects.Graphics | null = null;
  private fogInitialized = false;
  private _eclipseRevealActive = false;
  private eclipseRevealUntil = 0;

  // Echolocation projectiles
  private echoProjs: EchoProj[] = [];

  // Guess
  private guessReveals: GuessReveal[] = [];
  private playerGuessSlowUntil = 0;
  private npcGuessSlowUntil = 0;

  private sides: Record<Owner, SideState> = { player: makeSide(), npc: makeSide() };
  /** Bodies a shout has found, and until when their outline shows. */
  private exposed = new Map<Fighter, { owner: Owner; until: number }>();
  private lashed: Lashed[] = [];
  /** Bodies whose eyes are full of a Total Eclipse. */
  private flashed = new Map<Fighter, { owner: Owner; until: number }>();
  private spills: Spill[] = [];
  /** The bot's held buttons: how long it goes on lashing or clawing, and a Hypersense dash in flight. */
  private npcWhipUntil = 0;
  private npcWhipNextAt = 0;
  private npcClawUntil = 0;
  private npcDash: { vx: number; vy: number; until: number } | null = null;

  /** The doubles torn off enemies by a direct Lantern. */
  private readonly doubles: EchoDoubles;

  // Bat form
  private playerBatFormActive = false;
  private playerBatFormEndsAt = 0;
  private playerBatAttach: BatAttach | null = null;
  private npcBatFormActive = false;
  private npcBatFormEndsAt = 0;
  private npcBatAttach: BatAttach | null = null;

  // Eclipse lines
  private eclipseLines: EclipseLine[] = [];

  // NPC cooldown tracking
  private npcShotAt = 0;
  private npcGuessAt = 0;
  private npcLanternAt = 0;
  private npcBatAt = 0;
  private npcEclipseAt = 0;

  private _prevRightDown = false;

  // Bat tracker (F+)
  private playerBatTracker: BatTracker | null = null;

  // Beacon perk (abstract-triple)
  private playerBeaconBatteries = 3;
  private playerBeaconRechargeAt: number[] = [0, 0, 0];
  /** One Graphics, repainted per frame: three brass-capped lantern cells over the head. */
  private playerBeaconBatteryIcons: Phaser.GameObjects.Graphics[] = [];
  private playerBeaconConeBoostUntil = 0;
  private playerBeaconIconsCreated = false;

  // ── Mastery: Echo Bloom ─────────────────────────────────────────────
  private playerBlossoms: Blossom[] = [];
  private npcBlossoms: Blossom[] = [];
  private bloomSeeds: BloomSeed[] = [];
  private bloomBullets: BloomBullet[] = [];
  private bloomLastCastAt = -BLOOM_COOLDOWN_MS;
  private bloomKeyDownAt = 0;
  /** Set once a hold has opened the eye, so the matching key-up doesn't also plant a seed. */
  private bloomHoldConsumed = false;
  private viewing = false;
  private viewIndex = 0;
  private lastBloomShotAt = -BLOOM_SHOT_COOLDOWN_MS;
  private playerBiolumUntil = 0;
  /** Which bloom the remote echo player is looking through, mirrored for their shots. */
  private npcViewIndex = 0;

  // ── Mastery: Vibration Detection ────────────────────────────────────
  private vibeGfx: Phaser.GameObjects.Graphics | null = null;
  private vibeArcs: VibeArc[] = [];
  private vibeLast = new Map<Fighter, { x: number; y: number }>();
  private vibeNextSampleAt = 0;
  /** Per quadrant, so a crowd on one side does not drown out the other three. */
  private vibeNextMoveArcAt = [0, 0, 0, 0];

  // Heat trail (painted only while looking through a terror bloom)
  private heatTrail: HeatSample[] = [];
  private heatNextSampleAt = 0;
  private heatGfx: Phaser.GameObjects.Graphics | null = null;

  constructor(arena: EchoArenaApi) {
    this.arena = arena;
    // Built here, not as field initialisers, so they see the injected arena.
    this.pcol = (base) => arena.echoColor('player', base);
    this.ncol = (base) => arena.echoColor('npc', base);
    this.pfx = new EchoFx(arena.scene, this.pcol);
    this.nfx = new EchoFx(arena.scene, this.ncol);
    this.doubles = new EchoDoubles({
      get scene() { return arena.scene; },
      get projectiles() { return arena.projectiles; },
      get width() { return arena.getSceneWidth(); },
      get height() { return arena.getSceneHeight(); },
      fighter: (o) => this.fighter(o),
      foes: (o) => this.foes(o),
      fx: (o) => this.fx(o),
      col: (o) => this.col(o),
      hitFlash: (x, y, c) => arena.spawnHitFlash(x, y, c),
      castFrom: (o, a, fx, fy, tx, ty) => arena.castFrom(o, a, fx, fy, tx, ty),
    });
  }

  // ── Who is there to hit ────────────────────────────────────────────────

  private foes(owner: Owner): Fighter[] {
    const list = owner === 'player' ? this.arena.enemies : [this.arena.player];
    return list.filter((f) => f.active && f.hp > 0);
  }
  /** Whoever of `owner`'s enemies is within `r` of a point (the cursor, usually), nearest first. */
  private foeAt(owner: Owner, x: number, y: number, r: number): Fighter | null {
    const f = nearest(this.foes(owner), x, y);
    return f && Phaser.Math.Distance.Between(x, y, f.x, f.y) <= r * Math.max(1, f.sizeMult) ? f : null;
  }
  private upgrade(owner: Owner, slot: string): boolean {
    return owner === 'player' ? this.arena.hasUpgrade(slot) : this.arena.hasNpcUpgrade(slot);
  }
  private isBat(owner: Owner): boolean { return owner === 'player' ? this.playerBatFormActive : this.npcBatFormActive; }
  private attachOf(owner: Owner): BatAttach | null { return owner === 'player' ? this.playerBatAttach : this.npcBatAttach; }

  // ── Visual helpers ─────────────────────────────────────────────────────

  /** Effect painter for a side. */
  private fx(owner: 'player' | 'npc'): EchoFx { return owner === 'player' ? this.pfx : this.nfx; }
  /** Colour mapper for a side. */
  private col(owner: 'player' | 'npc'): EchoColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private focus(owner: 'player' | 'npc', name: 'resonance' | 'oracle' | 'vampire'): boolean {
    return this.arena.hasFocus(owner, `echo-${name}`);
  }
  /**
   * Resonance's bot shouts at a wall: the target mirrored in it, so the bounce comes back through them.
   * The shortest such path, or null when it is not Resonance or every bank is too far round.
   */
  npcBankAim(): { x: number; y: number } | null {
    if (!this.focus('npc', 'resonance')) return null;
    const { player: p, npc: n } = this.arena;
    const m = 36, W = this.arena.getSceneWidth(), H = this.arena.getSceneHeight();
    const spots = [
      { x: 2 * m - p.x, y: p.y }, { x: 2 * (W - m) - p.x, y: p.y },
      { x: p.x, y: 2 * m - p.y }, { x: p.x, y: 2 * (H - m) - p.y },
    ];
    // A bank that runs straight through them first would land unbounced.
    const direct = Math.atan2(p.y - n.y, p.x - n.x);
    let best: { x: number; y: number } | null = null;
    let bestD = 900;
    for (const s of spots) {
      const d = Phaser.Math.Distance.Between(n.x, n.y, s.x, s.y);
      if (d >= bestD || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(s.y - n.y, s.x - n.x) - direct)) < 0.35) continue;
      bestD = d;
      best = s;
    }
    return best;
  }
  private shoutDamage(owner: 'player' | 'npc', bounces: number): number {
    if (this.focus(owner, 'resonance')) return RESONANCE_BASE + RESONANCE_PER_BOUNCE * bounces;
    return this.focus(owner, 'oracle') ? 11 : this.focus(owner, 'vampire') ? 13 : 18;
  }
  /** `direct` = right on them; otherwise the wash caught them. */
  private guessDamage(owner: 'player' | 'npc', direct: boolean): number {
    if (this.focus(owner, 'oracle')) return direct ? ORACLE_DIRECT : 15;
    const mult = this.focus(owner, 'resonance') ? 0.6 : this.focus(owner, 'vampire') ? 0.7 : 1;
    return Math.round((direct ? 30 : 15) * mult);
  }
  private latchMs(owner: 'player' | 'npc'): number { return this.focus(owner, 'vampire') ? VAMPIRE_LATCH_MS : 3000; }
  private flightMs(owner: 'player' | 'npc'): number { return this.focus(owner, 'vampire') ? VAMPIRE_FLIGHT_MS : 5000; }

  private fighter(owner: 'player' | 'npc'): Fighter {
    return owner === 'player' ? this.arena.player : this.arena.npc;
  }
  /** The rig for a side, if that side is playing Echo. */
  private avatarFor(owner: 'player' | 'npc'): BaseAvatar | null {
    return owner === 'player' ? this.playerAvatar : this.npcAvatar;
  }
  /** The owner's skin rig if one is equipped, else the bat-thing. */
  private makeAvatar(owner: 'player' | 'npc'): BaseAvatar {
    const { scene } = this.arena;
    return makeSkinAvatar(this.arena.skinId(owner), scene) ?? new EchoAvatar(scene, this.col(owner), owner);
  }
  /** True when this side wears the Warden skin — branches drawing only, never gameplay. */
  private isWarden(owner: 'player' | 'npc'): boolean {
    return this.arena.skinId(owner) === 'warden';
  }

  /**
   * The under-the-fog layer: over the fighters (so a bloom rooted in someone reads on top of
   * them) but under the fog itself, which is what makes a lit summon a *source* of light rather
   * than a thing you can see regardless.
   */
  private ground(): Phaser.GameObjects.Graphics {
    if (!this.groundGfx || !this.groundGfx.active) {
      this.groundGfx = this.arena.scene.add.graphics().setDepth(15);
    }
    return this.groundGfx;
  }

  /** The over-the-fog layer. Rebuilt lazily after a reset. */
  private air(): Phaser.GameObjects.Graphics {
    if (!this.airGfx || !this.airGfx.active) {
      this.airGfx = this.arena.scene.add.graphics().setDepth(17);
    }
    return this.airGfx;
  }

  /** Build/tear down one stance aura from a single "is it up?" flag. */
  private syncAura(
    owner: 'player' | 'npc', style: EchoAuraStyle, on: boolean,
    delta: number, intensity: number, angle: number, radius = 28,
  ): void {
    const key = `${owner}:${style}` as const;
    let aura = this.auras[key];
    const f = this.fighter(owner);
    if (!on || !f?.active) {
      if (aura) { aura.destroy(); delete this.auras[key]; }
      return;
    }
    if (!aura) {
      aura = new EchoAura(this.arena.scene, this.col(owner), style, radius, style === 'biolum' ? 3 : 5);
      this.auras[key] = aura;
    }
    aura.skin = this.arena.skinId(owner);
    aura.setIntensity(intensity);
    aura.setAngle(angle);
    aura.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
  }

  private destroyAuras(): void {
    for (const a of Object.values(this.auras)) a?.destroy();
    this.auras = {};
  }

  /**
   * Stand up (or tear down) the fog render texture. Echo owns the fog outright, so ArenaScene
   * only has to say whether anyone in this match is playing it.
   */
  reset(needed = false): void {
    // Visuals — every GameObject dies with the old scene run, so rebuild lazily in update().
    if (this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    this.destroyAuras();
    if (this.groundGfx) { this.groundGfx.destroy(); this.groundGfx = null; }
    if (this.airGfx) { this.airGfx.destroy(); this.airGfx = null; }
    this.vizT = 0;
    this.lastAimX = 0;
    this.lastAimY = 0;

    this.echoProjs = [];
    this.doubles.reset();
    this.eclipseLines = [];
    this.guessReveals = [];

    this.playerGuessSlowUntil = 0;
    this.npcGuessSlowUntil = 0;
    this.sides = { player: makeSide(), npc: makeSide() };
    this.exposed.clear();
    this.lashed = [];
    this.flashed.clear();
    this.spills = [];
    this.npcWhipUntil = 0;
    this.npcWhipNextAt = 0;
    this.npcClawUntil = 0;
    this.npcDash = null;
    this.playerBatFormActive = false;
    this.playerBatFormEndsAt = 0;
    this.playerBatAttach = null;
    this.npcBatFormActive = false;
    this.npcBatFormEndsAt = 0;
    this.npcBatAttach = null;
    this._eclipseRevealActive = false;
    this.eclipseRevealUntil = 0;

    this.playerBatTracker = null;

    // Beacon perk reset
    this.playerBeaconBatteries = 3;
    this.playerBeaconRechargeAt = [0, 0, 0];
    for (const icon of this.playerBeaconBatteryIcons) icon.destroy();
    this.playerBeaconBatteryIcons = [];
    this.playerBeaconConeBoostUntil = 0;
    this.playerBeaconIconsCreated = false;

    // Mastery — Echo Bloom
    for (const b of [...this.playerBlossoms, ...this.npcBlossoms]) this.releaseBlossom(b);
    this.playerBlossoms = [];
    this.npcBlossoms = [];
    this.bloomSeeds = [];
    this.bloomBullets = [];
    this.bloomLastCastAt = -BLOOM_COOLDOWN_MS;
    this.bloomKeyDownAt = 0;
    this.bloomHoldConsumed = false;
    this.viewing = false;
    this.viewIndex = 0;
    this.npcViewIndex = 0;
    this.lastBloomShotAt = -BLOOM_SHOT_COOLDOWN_MS;
    this.playerBiolumUntil = 0;

    // Mastery — Vibration Detection. Graphics are rebuilt lazily; a scene shutdown
    // destroys the old ones, so drop the stale handles rather than reusing them.
    this.vibeArcs = [];
    this.vibeNextSampleAt = 0;
    this.vibeNextMoveArcAt = [0, 0, 0, 0];
    this.vibeLast.clear();
    this.heatTrail = [];
    this.heatNextSampleAt = 0;
    for (const g of [this.vibeGfx, this.heatGfx]) g?.destroy();
    this.vibeGfx = null;
    this.heatGfx = null;

    // Initialize fog eraser — recreate if destroyed (scene shutdown destroys game objects)
    if (!this.fogEraser || !this.fogEraser.active) {
      this.fogEraser = this.arena.scene.add.graphics();
      this.fogEraser.setVisible(false);
    }
    this.fogInitialized = false;

    // The fog itself. Echo is the only element that darkens the arena, so the render texture
    // lives here rather than in ArenaScene.
    this.playerIsEcho = needed;
    if (needed) this.ensureFog();
    else this.dropFog();
  }

  private playerIsEcho = false;

  private ensureFog(): void {
    if (this.fogOverlayRT?.active) return;
    this.fogOverlayRT = this.arena.scene.add
      .renderTexture(0, 0, this.arena.getSceneWidth(), this.arena.getSceneHeight())
      .setDepth(16)
      .setScrollFactor(0)
      .setOrigin(0, 0);
  }

  private dropFog(): void {
    this.fogOverlayRT?.destroy();
    this.fogOverlayRT = null;
  }

  // Called by ArenaScene to know if eclipse is active (for NPC random aim)
  isEclipseRevealActive(): boolean {
    return this._eclipseRevealActive;
  }

  // ── Hypersense (passive) ───────────────────────────────────────────────

  /**
   * The way out of a bullet about to land on the player, or null. ArenaScene makes the dash and then
   * reports it with `onHypersenseDodge`.
   */
  hypersenseDodge(time: number): { dx: number; dy: number } | null {
    if (time < this.sides.player.senseAt || this.playerBatAttach || this.arena.player.isInvincible) return null;
    return this.dodgeFor('player');
  }

  onHypersenseDodge(time: number): void {
    this.sides.player.senseAt = time + (this.playerBatFormActive ? SENSE_BAT_MS : SENSE_MS);
    this.pingEars('player');
    this.arena.recordMasteryStat('hypersenseDodges', 1);
  }

  /** The tell that it was the ears and not you: they twitch, and a ring of sound goes out. */
  private pingEars(owner: Owner): void {
    const f = this.fighter(owner);
    this.fx(owner).sonar(f.x, f.y, 46, { pulses: 2, color: ECHO.sonar, duration: 420 });
    this.fx(owner).ring(f.x, f.y - 14, 6, 30, ECHO.white, 260, 18, 5);
  }

  private dodgeFor(owner: Owner): { dx: number; dy: number } | null {
    const me = this.fighter(owner);
    let soonest = SENSE_LEAD_S, out: { dx: number; dy: number } | null = null;
    const consider = (x: number, y: number, vx: number, vy: number): void => {
      const sp = Math.hypot(vx, vy);
      if (sp < 120) return;
      const ux = vx / sp, uy = vy / sp;
      const tx = me.x - x, ty = me.y - y;
      const along = tx * ux + ty * uy;
      const eta = along / sp;
      if (along <= 0 || eta > soonest) return;
      // Which side of its line we are already on, and how far off it.
      const off = tx * -uy + ty * ux;
      if (Math.abs(off) > SENSE_WIDTH) return;
      soonest = eta;
      let side = off < 0 ? -1 : 1;
      const reach = (SENSE_DASH_SPEED * SENSE_DASH_MS) / 1000;
      const ex = me.x - uy * side * reach, ey = me.y + ux * side * reach;
      const w = this.arena.getSceneWidth(), h = this.arena.getSceneHeight();
      // Not into a wall.
      if (ex < 36 || ex > w - 36 || ey < 36 || ey > h - 36) side = -side;
      out = { dx: -uy * side, dy: ux * side };
    };
    for (const go of this.arena.projectiles.getChildren()) {
      const p = go as Phaser.Physics.Arcade.Sprite & { isFromPlayer?: boolean; isHeal?: boolean };
      const body = p.body as Phaser.Physics.Arcade.Body | null;
      if (!p.active || !body || p.isHeal || p.isFromPlayer === (owner === 'player')) continue;
      consider(p.x, p.y, body.velocity.x, body.velocity.y);
    }
    // Plenty of kits fly their own shots: any record of the other side's with a place and a speed.
    const theirs: Owner = owner === 'player' ? 'npc' : 'player';
    const kit = this.arena.foeKit(owner);
    if (kit) for (const list of Object.values(kit)) {
      if (!Array.isArray(list)) continue;
      for (const r of list as Partial<{ x: number; y: number; vx: number; vy: number; owner: unknown }>[]) {
        if (!r || typeof r !== 'object' || r.owner !== theirs) continue;
        if (typeof r.x === 'number' && typeof r.y === 'number' && typeof r.vx === 'number' && typeof r.vy === 'number') consider(r.x, r.y, r.vx, r.vy);
      }
    }
    return out;
  }

  /** The bot has the same ears. Written over its footwork, so it runs after the AI. */
  private updateNpcSense(time: number): void {
    const npc = this.arena.npc;
    const body = npc.body as Phaser.Physics.Arcade.Body | null;
    if (npc.netGhost || !npc.active || !body) return;
    if (this.npcDash) {
      if (time < this.npcDash.until) {
        body.setVelocity(this.npcDash.vx, this.npcDash.vy);
        npc.isInvincible = true;
      } else {
        this.npcDash = null;
        if (!this.npcBatAttach) npc.isInvincible = false;
      }
      return;
    }
    const s = this.sides.npc;
    if (time < s.senseAt || this.npcBatAttach || npc.isInvincible || npc.hp <= 0) return;
    if (npc.frozenUntil > time || npc.earthStunnedUntil > time || npc.mobilityBlockedUntil > time) return;
    const way = this.dodgeFor('npc');
    if (!way) return;
    s.senseAt = time + (this.npcBatFormActive ? SENSE_BAT_MS : SENSE_MS);
    this.npcDash = { vx: way.dx * SENSE_DASH_SPEED, vy: way.dy * SENSE_DASH_SPEED, until: time + SENSE_DASH_MS };
    npc.isInvincible = true;
    this.pingEars('npc');
  }

  // ── What the bot reads ─────────────────────────────────────────────────

  /** A bot fighting an Echo's Q+ sees what an Echo sees: nothing past its own circle. */
  npcInDark(): boolean {
    const { player, npc } = this.arena;
    return this.arena.scene.time.now < this.sides.npc.darkUntil
      && Phaser.Math.Distance.Between(player.x, player.y, npc.x, npc.y) > SIGHT_R;
  }

  npcHunt(): { bat: boolean; alpha: boolean; inClaws: boolean; whip: boolean; lashed: boolean } {
    const { player, npc } = this.arena;
    const d = Phaser.Math.Distance.Between(player.x, player.y, npc.x, npc.y);
    const time = this.arena.scene.time.now;
    const alpha = this.upgrade('npc', 'f');
    return {
      bat: this.npcBatFormActive && !this.npcBatAttach, alpha,
      inClaws: d <= this.clawReach('npc') + 8,
      whip: !this.npcBatFormActive && time >= this.npcWhipNextAt && d <= WHIP_RANGE - 40,
      lashed: this.isLashed('npc', player),
    };
  }

  // Speed mults for ArenaScene to apply
  getPlayerSpeedMult(): number {
    const time = this.arena.scene.time.now;
    if (this.playerBatFormActive) return 2.0;
    if (this.playerBatAttach) return 0; // locked during attach
    if (this.playerGuessSlowUntil > time) return 0.5;
    return 1.0;
  }

  getNpcSpeedMult(): number {
    const time = this.arena.scene.time.now;
    if (this.npcBatFormActive) return 2.0;
    if (this.npcBatAttach) return 0;
    if (this.npcGuessSlowUntil > time) return 0.5;
    return 1.0;
  }

  isPlayerBatAttaching(): boolean {
    return this.playerBatAttach !== null;
  }

  isNpcBatAttaching(): boolean {
    return this.npcBatAttach !== null;
  }

  // ── Player input ─────────────────────────────────────────────────────────

  handleInput(time: number, _delta: number, pointer: Phaser.Input.Pointer, mx: number, my: number): void {
    const player = this.arena.player;
    // `update` has no pointer, and the rig has to keep facing the cursor between casts.
    this.lastAimX = mx;
    this.lastAimY = my;

    // Mastery — Echo Bloom. While its eye is
    // open it owns click/right-click/Space too. Run it before the bat-attach guard so
    // the eye can still be closed if something roots you mid-view.
    const bloom = this.arena.masteryActive ? this.hasBloom() : null;
    if (bloom) this.handleBloomInput(time, pointer, mx, my);
    const left = pointer.leftButtonDown(), right = pointer.rightButtonDown();
    const click = left && !this._prevPointerDown;
    this._prevPointerDown = left;
    this._prevRightDown = right;
    if (this.viewing) return;

    // Latched on: nothing to do but bite.
    if (this.playerBatAttach) return;
    const bat = this.playerBatFormActive;

    // Click — Echolocation. A bat is all claws, unless it is an Alpha.
    if (click && (!bat || this.arena.hasUpgrade('f')) && player.getCooldownRatio('echo-shot') >= 1) {
      this.doEcholocation(mx, my, 'player');
      player.startCooldown('echo-shot');
      if (bat) player.reduceCooldown('echo-shot', ALPHA_SHOUT_REFUND_MS);
    }

    // Right click, held — sonic whips on whoever is under the cursor; in bat form, claws.
    if (right && bat) this.claw('player', Math.atan2(my - player.y, mx - player.x), time);
    else if (right) {
      const f = this.foeAt('player', mx, my, WHIP_HOLD_R);
      if (f) this.whip('player', f, time);
    }

    if (!bat) {
      // E — Guess
      if (Phaser.Input.Keyboard.JustDown(this.arena.eKey) && player.getCooldownRatio('echo-guess') >= 1) {
        const hit = this.doGuess(mx, my, 'player');
        player.startCooldown('echo-guess');
        // E+ Paranoia: a correct guess drops the guess cooldown to 1s (base 5s).
        if (hit && this.arena.hasUpgrade('e')) player.reduceCooldown('echo-guess', 4000);
      }

      // R — Lantern (Beacon perk: battery-gated)
      if (Phaser.Input.Keyboard.JustDown(this.arena.rKey) && player.getCooldownRatio('echo-lantern') >= 1) {
        if (this.arena.hasPerk('player', 'beacon')) {
          const nearEnemy = !!this.foeAt('player', mx, my, 35);
          const need = nearEnemy ? 2 : 1;
          if (this.playerBeaconBatteries >= need) {
            const now = this.arena.scene.sys.game.loop.now;
            this._spendBeaconBatteries(need, now);
            if (!nearEnemy) this.playerBeaconConeBoostUntil = now + 2000;
            this.doLantern(mx, my, 'player');
            player.startCooldown('echo-lantern');
            this._updateBeaconIcons();
          }
        } else {
          this.doLantern(mx, my, 'player');
          player.startCooldown('echo-lantern');
        }
      }

      // Q — Eclipse
      if (Phaser.Input.Keyboard.JustDown(this.arena.qKey) && player.getCooldownRatio('echo-eclipse') >= 1) {
        this.doEclipse(mx, my, 'player');
        player.startCooldown('echo-eclipse');
      }
    }

    // F — Bat Form, and F again to drop it (free: the cooldown was paid going in).
    if (Phaser.Input.Keyboard.JustDown(this.arena.fKey)) {
      if (bat) {
        this.foldWings('player');
        this.arena.broadcastMasteryCast('echo-fold');
      } else if (player.getCooldownRatio('echo-bat') >= 1) {
        this.doBatForm(mx, my, 'player');
        player.startCooldown('echo-bat');
      }
    }
  }

  private _prevPointerDown = false;

  // ── Per-frame update ──────────────────────────────────────────────────────

  update(time: number, delta: number, isPlayer: boolean, isNpc: boolean): void {
    this.vizT += delta / 1000;
    this.pfx.skin = this.arena.skinId('player');
    this.nfx.skin = this.arena.skinId('npc');
    this.mirrorNpcCast();
    this.updateFog(time);
    this.updateEchoProjs(time, delta);
    this.doubles.update(time, delta);
    this.updateEclipseLines(time);
    this.updateMarks(time);
    this.updateGuessReveals(time);
    if (isPlayer) this.updateBatForm(time, 'player');
    if (isNpc) { this.updateBatForm(time, 'npc'); this.updateNpcHunt(time); this.updateNpcSense(time); }
    if (isPlayer) this.updateLantern(time, delta, 'player');
    if (isNpc) this.updateLantern(time, delta, 'npc');
    if (isPlayer) {
      this.updateBatTracker(time);
      this.updateBeaconBatteries(time);
    }
    // Mastery — the bloom sim runs for either side; the passive is player-only.
    if (isPlayer && this.arena.masteryActive) {
      this.updateVibrationDetection(time);
      this.updateHeatTrail(time);
    }
    this.updateBloomSeeds(time, delta);
    this.updateBlossoms(time, delta);
    this.updateBloomBullets(time, delta);
    if (isPlayer && this.arena.masteryActive) this.updateViewing();

    this.paintWorld(time, isPlayer);
    this.updateAuras(time, delta, isPlayer, isNpc);
    this.updateAvatars(time, delta, isPlayer, isNpc);
  }

  /** Mirror the player's gestures on the NPC rig, so an echo opponent visibly casts. */
  private mirrorNpcCast(): void {
    const id = this.arena.npcCastId;
    if (!id) return;
    // The bot's held buttons and its F again, returned from its decision like casts.
    const now = this.arena.scene.time.now;
    if (id === 'echo-whip') { this.npcWhipUntil = now + 1700; this.npcWhipNextAt = now + 4200; }
    else if (id === 'echo-claws') this.npcClawUntil = now + 700;
    else if (id === 'echo-fold') this.foldWings('npc');
    const gesture = CAST_GESTURES[id];
    if (!gesture) return;
    const { npc, player } = this.arena;
    this.npcAvatar?.play(gesture, Math.atan2(player.y - npc.y, player.x - npc.x));
  }

  /**
   * Every per-frame painter in one pass. Both layers are cleared and redrawn from live state, so
   * a bolt beats, a summon comes apart and an eclipse line marches rather than sitting there as a
   * sprite.
   */
  private paintWorld(time: number, isPlayer: boolean): void {
    const t = this.vizT;

    // ── Under the fog: spilt lantern light, and blooms rooted in a body ──
    const rooted = [...this.playerBlossoms, ...this.npcBlossoms].filter((b) => b.onHost);
    if (this.spills.length > 0 || rooted.length > 0 || this.groundGfx) {
      const g = this.ground();
      g.clear();
      for (const s of this.spills) {
        EchoFx.drawSpill(g, this.col(s.owner), s.x, s.y, Phaser.Math.Clamp(1 - (time - s.bornAt) / SPILL_MS, 0, 1), s.seed, t);
      }
      for (const b of rooted) this.drawBlossom(g, b, time, this.isViewedBlossom(b));
    }

    // ── Over the fog: everything thrown ──
    // The torch is the one *held* thing on this layer — it has to sit above the fog it is
    // burning a hole in, so it cannot ride the rig's own (under-fog) layer.
    const torch = isPlayer && this.arena.hasPerk('player', 'torch') && this.arena.player.active;
    const viewed = this.viewing ? this.activeBlossom() : null;
    const hasAir = torch || this.echoProjs.length > 0 || this.doubles.busy
      || this.eclipseLines.length > 0 || this.exposed.size > 0 || this.lashed.length > 0 || this.flashed.size > 0
      || this.bloomSeeds.length > 0 || this.bloomBullets.length > 0
      || this.playerBlossoms.some((b) => !b.onHost) || this.npcBlossoms.some((b) => !b.onHost);
    if (hasAir || this.airGfx) {
      const g = this.air();
      g.clear();

      if (torch) {
        const player = this.arena.player;
        const aim = Math.atan2((this.lastAimY || player.y) - player.y,
          (this.lastAimX || player.x + 1) - player.x);
        // vigour maps the light multiplier (1.5 → 0.3) back onto 0–1 so the flame shrinks with it.
        const vig = Phaser.Math.Clamp((this.torchVigour(time) - 0.3) / 1.2, 0, 1);
        EchoFx.drawTorch(g, this.pcol, player.x, player.y, aim, vig, t);
      }

      for (const p of this.echoProjs) {
        if (this.isWarden(p.owner)) {
          drawSonicBoom(g, p.x, p.y, Math.atan2(p.vy, p.vx), p.bounceCount, t);
          continue;
        }
        EchoFx.drawBolt(g, this.col(p.owner), p.x, p.y, Math.atan2(p.vy, p.vx), p.bounceCount, t, p.scale);
      }
      this.doubles.paint(g, t);
      for (const l of this.eclipseLines) {
        const left = l.detonateAt - time;
        EchoFx.drawEclipseLine(g, this.col(l.owner), l.cx, l.cy, l.angle, l.len,
          Phaser.Math.Clamp(1 - left / 3000, 0, 1), t);
      }
      for (const l of this.lashed) {
        for (const m of l.marks) {
          const age = time - m.bornAt;
          EchoFx.drawLashMark(g, this.col(l.owner), l.f.x + m.ox, l.f.y + m.oy, m.a, m.len * Math.min(1, age / 90),
            Phaser.Math.Clamp((LASH_MS - age) / 1200, 0, 1));
        }
      }
      for (const [f, e] of this.exposed) {
        EchoFx.drawSquiggle(g, this.col(e.owner), f.x, f.y, 21 * Math.max(0.6, f.sizeMult), Phaser.Math.Clamp((e.until - time) / 350, 0, 1), t);
      }
      for (const [f, e] of this.flashed) {
        EchoFx.drawEyeFlash(g, this.col(e.owner), f.x, f.y - 3, Phaser.Math.Clamp((e.until - time) / 700, 0, 1), t, Math.max(0.7, f.sizeMult));
      }
      for (const s of this.bloomSeeds) this.drawBloomSeed(g, s, t);
      for (const b of this.bloomBullets) this.drawBloomBullet(g, b, t);
      for (const b of [...this.playerBlossoms, ...this.npcBlossoms]) {
        if (b.onHost) continue;
        this.drawBlossom(g, b, time, this.isViewedBlossom(b));
      }
      if (viewed) EchoFx.drawBattery(g, this.pcol, viewed.x, viewed.y + (viewed.y > this.arena.getSceneHeight() - 80 ? -38 : 36), viewed.charge, t);
    }
  }

  /** True for the one bloom the local player currently has their eye open behind. */
  private isViewedBlossom(b: Blossom): boolean {
    return this.viewing && b.owner === 'player' && this.playerBlossoms[this.viewIndex] === b;
  }

  /** Stance tells for both sides, rebuilt from the flags that are already the source of truth. */
  private updateAuras(time: number, delta: number, isPlayer: boolean, isNpc: boolean): void {
    const { player, npc } = this.arena;
    const pAim = Math.atan2((this.lastAimY || player.y) - player.y, (this.lastAimX || player.x + 1) - player.x);
    const nAim = Math.atan2(player.y - npc.y, player.x - npc.x);

    this.syncAura('player', 'bat', isPlayer && this.playerBatFormActive && !this.playerBatAttach,
      delta, 1, pAim, 26);
    this.syncAura('player', 'drain', isPlayer && !!this.playerBatAttach, delta, 1, pAim, 30);
    this.syncAura('player', 'lantern', isPlayer && this.sides.player.lantern.on, delta, 1 - this.sides.player.lantern.hits / LANTERN_HITS, pAim, 34);
    this.syncAura('player', 'biolum', isPlayer && time < this.playerBiolumUntil,
      delta, Phaser.Math.Clamp((this.playerBiolumUntil - time) / 1200, 0, 1), pAim, 30);
    this.syncAura('player', 'view', isPlayer && this.viewing,
      delta, Phaser.Math.Clamp(player.shieldHp / 100, 0, 1), pAim, 28);

    this.syncAura('npc', 'bat', isNpc && this.npcBatFormActive && !this.npcBatAttach, delta, 1, nAim, 26);
    this.syncAura('npc', 'drain', isNpc && !!this.npcBatAttach, delta, 1, nAim, 30);
    this.syncAura('npc', 'lantern', isNpc && this.sides.npc.lantern.on, delta, 1 - this.sides.npc.lantern.hits / LANTERN_HITS, nAim, 34);
  }

  /** Drive the rig for whichever sides are playing Echo. Built lazily; torn down when they aren't. */
  private updateAvatars(time: number, delta: number, isPlayer: boolean, isNpc: boolean): void {
    const { player, npc } = this.arena;

    if (isPlayer && player?.active) {
      if (!this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
      const aim = Math.atan2((this.lastAimY || player.y) - player.y, (this.lastAimX || player.x + 1) - player.x);
      this.playerAvatar.setFacing(aim);
      // Bat form and a live lantern both visibly swell the rig, so the buff reads off the
      // character alone without hunting for the aura underneath it.
      this.playerAvatar.setIntensity(this.playerBatFormActive ? 1.5 : this.sides.player.lantern.on ? 1.25 : 1);
      this.playerAvatar.setMastered(this.arena.masteryActive);
      // Hold priority: listening through a bloom beats everything else this rig can be doing.
      this.playerAvatar.setHold(this.viewing ? 'brace' : this.playerBatAttach ? 'draw' : null, aim);
      // The Warden has no bat-thing to shrink: in bat form the pixel bat aura is the whole body.
      const pBat = this.isWarden('player') && (this.playerBatFormActive || !!this.playerBatAttach);
      this.playerAvatar.update(delta, player.x, player.y, player.forceInvisible || pBat ? 0 : player.alpha);
    } else if (this.playerAvatar) {
      this.playerAvatar.destroy();
      this.playerAvatar = null;
    }

    if (isNpc && npc?.active) {
      if (!this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
      const aim = Math.atan2(player.y - npc.y, player.x - npc.x);
      this.npcAvatar.setFacing(aim);
      this.npcAvatar.setIntensity(this.npcBatFormActive ? 1.5 : this.sides.npc.lantern.on ? 1.25 : 1);
      this.npcAvatar.setHold(this.npcBatAttach ? 'draw' : null, aim);
      const nBat = this.isWarden('npc') && (this.npcBatFormActive || !!this.npcBatAttach);
      this.npcAvatar.update(delta, npc.x, npc.y, npc.forceInvisible || nBat ? 0 : npc.alpha);
    } else if (this.npcAvatar) {
      this.npcAvatar.destroy();
      this.npcAvatar = null;
    }
    void time;
  }

  private updateBeaconBatteries(time: number): void {
    if (!this.arena.hasPerk('player', 'beacon')) return;
    const player = this.arena.player;
    // Lazy-create the battery gauge (one Graphics, repainted every frame)
    if (!this.playerBeaconIconsCreated) {
      this.playerBeaconIconsCreated = true;
      this.playerBeaconBatteryIcons.push(this.arena.scene.add.graphics().setDepth(20));
    }
    // Recharge spent batteries
    for (let i = 0; i < 3; i++) {
      if (this.playerBeaconRechargeAt[i] > 0 && time >= this.playerBeaconRechargeAt[i]) {
        this.playerBeaconRechargeAt[i] = 0;
        this.playerBeaconBatteries = Math.min(3, this.playerBeaconBatteries + 1);
        this.arena.showFloatingText(player.x, player.y - 50, '🔋 +1', '#ffee44');
        this._updateBeaconIcons();
      }
    }
    this.drawBeaconCells(time);
  }

  /**
   * Three little lantern cells above the head: a brass cap and foot around a glass tube.
   * A charged cell burns lamp-yellow with a flickering wick; a spent one is dark glass that
   * refills from the bottom as its 8 s recharge runs down.
   */
  private drawBeaconCells(time: number): void {
    const g = this.playerBeaconBatteryIcons[0];
    if (!g || !g.active) return;
    const player = this.arena.player;
    const c = this.pcol;
    g.clear();
    if (player.alpha < 0.05) return;
    const pending = this.playerBeaconRechargeAt.filter((t) => t > 0).sort((a, b) => a - b);
    const t = time / 1000;
    for (let i = 0; i < 3; i++) {
      const x = player.x + (i - 1) * 16;
      const y = player.y - 48;
      const lit = i < this.playerBeaconBatteries;
      // soft lamp halo behind a charged cell
      if (lit) {
        g.fillStyle(c(ECHO.lamp), 0.16 + 0.06 * Math.sin(t * 6 + i));
        g.fillCircle(x, y, 10);
      }
      // glass tube
      g.fillStyle(c(ECHO.voidBlack), 0.85);
      g.fillRoundedRect(x - 5, y - 6, 10, 13, 3);
      if (lit) {
        g.fillStyle(c(ECHO.amber), 0.95);
        g.fillRoundedRect(x - 4, y - 5, 8, 11, 2);
        g.fillStyle(c(ECHO.lampCore), 0.85 + 0.15 * Math.sin(t * 11 + i * 2));
        g.fillEllipse(x, y + 0.5, 4, 6 + Math.sin(t * 9 + i) * 1.2);
      } else {
        const idx = i - this.playerBeaconBatteries;
        const at = pending[idx];
        const frac = at ? Phaser.Math.Clamp(1 - (at - time) / 8000, 0, 1) : 0;
        const fh = 11 * frac;
        if (fh > 0.5) {
          g.fillStyle(c(ECHO.dusk), 0.9);
          g.fillRect(x - 4, y + 6 - fh, 8, fh);
          g.fillStyle(c(ECHO.pale), 0.7);
          g.fillRect(x - 4, y + 6 - fh, 8, 1);
        }
      }
      // glass glint
      g.fillStyle(c(ECHO.white), lit ? 0.55 : 0.22);
      g.fillRect(x - 3.5, y - 4, 1.4, 7);
      // brass cap + foot
      g.fillStyle(c(ECHO.gold), lit ? 1 : 0.5);
      g.fillRect(x - 5.5, y - 8, 11, 2.5);
      g.fillRect(x - 2, y - 10, 4, 2);
      g.fillRect(x - 5.5, y + 6.5, 11, 2);
      g.lineStyle(1, c(ECHO.umbra), 0.9);
      g.strokeRoundedRect(x - 5, y - 6, 10, 13, 3);
    }
  }

  private _spendBeaconBatteries(count: number, now: number): void {
    for (let spent = 0; spent < count; spent++) {
      this.playerBeaconBatteries = Math.max(0, this.playerBeaconBatteries - 1);
      // Fill lowest empty recharge slot
      for (let j = 0; j < 3; j++) {
        if (this.playerBeaconRechargeAt[j] === 0) {
          this.playerBeaconRechargeAt[j] = now + 8000;
          break;
        }
      }
    }
  }

  private _updateBeaconIcons(): void {
    // The gauge repaints itself every frame in drawBeaconCells.
  }

  // ── Fog of War ────────────────────────────────────────────────────────────

  private updateFog(time: number): void {
    // Their Q+ hands the player an Echo's eyes for as long as it lasts.
    const handed = !this.playerIsEcho && time < this.sides.player.darkUntil;
    if (handed) this.ensureFog();
    else if (!this.playerIsEcho && this.fogOverlayRT) this.dropFog();
    const rt = this.fogOverlayRT;
    if (!rt || !rt.active || !this.fogEraser) return;

    const player = this.arena.player;
    const W = this.arena.getSceneWidth();
    const H = this.arena.getSceneHeight();

    // Fill RT solid black
    rt.fill(0x000000, 0.95);

    // Build reveal circles on the eraser graphics
    this.fogEraser.clear();
    this.fogEraser.fillStyle(0xffffff, 1);

    if (handed) {
      this.fogEraser.fillCircle(player.x, player.y, SIGHT_R);
    } else if (this._eclipseRevealActive && time < this.eclipseRevealUntil) {
      // Full reveal
      this.fogEraser.fillRect(0, 0, W, H);
    } else {
      if (this._eclipseRevealActive) {
        this._eclipseRevealActive = false;
      }

      // Mastery — while an eye is open you see out of the bloom, not out of yourself.
      const viewed = this.viewing ? this.activeBlossom() : null;
      if (viewed) {
        this.fogEraser.fillCircle(viewed.x, viewed.y, BLOOM_GLIMMER * this.bloomSize(viewed, time));
        // A failing cell stutters before it goes.
        const stutter = viewed.charge < 0.2 && Math.sin(time / 31) * Math.sin(time / 83) > 0.25;
        if (!viewed.flat && !stutter) {
          const ptr = this.arena.pointer;
          const a = Math.atan2(ptr.worldY - viewed.y, ptr.worldX - viewed.x);
          const reach = viewed.kind === 'terror' ? TERROR_BEAM : BLOOM_BEAM;
          const pts: Phaser.Types.Math.Vector2Like[] = [{ x: viewed.x, y: viewed.y }];
          for (let i = 0; i <= 10; i++) {
            const b = a - BLOOM_BEAM_HALF + (2 * BLOOM_BEAM_HALF * i) / 10;
            pts.push({ x: viewed.x + Math.cos(b) * reach, y: viewed.y + Math.sin(b) * reach });
          }
          this.fogEraser.fillPoints(pts, true);
        }
      } else if (this.arena.hasPerk('player', 'beacon')) {
        const ptr = this.arena.pointer;
        const aimAngle = Math.atan2(ptr.worldY - player.y, ptr.worldX - player.x);
        let range = this.playerBatFormActive ? 60 : this.playerBeaconConeBoostUntil > time ? 156 : 130;
        if (time < this.playerBiolumUntil) range *= BIOLUM_RADIUS_MULT;
        const halfAngle = Phaser.Math.DegToRad(35);
        // An explicit fan anchored on the bearer — a moveTo+arc path let the cone's apex drift
        // off the player.
        const pts: Phaser.Types.Math.Vector2Like[] = [{ x: player.x, y: player.y }];
        const steps = 20;
        for (let i = 0; i <= steps; i++) {
          const a = aimAngle - halfAngle + (2 * halfAngle * i) / steps;
          pts.push({ x: player.x + Math.cos(a) * range, y: player.y + Math.sin(a) * range });
        }
        this.fogEraser.fillPoints(pts, true);
        // A small halo at the feet so the cone visibly starts from the bearer.
        this.fogEraser.fillCircle(player.x, player.y, 24);
      } else {
        let playerRadius = this.playerBatFormActive ? 45 : this.sides.player.lantern.on ? 128 : SIGHT_R;
        if (time < this.playerBiolumUntil) playerRadius *= BIOLUM_RADIUS_MULT;
        // Torch: no longer a steady lamp but a flame, half again as wide to start with and
        // guttering the whole way down as its bearer is worn out.
        if (this.arena.hasPerk('player', 'torch')) playerRadius *= this.torchVigour(time);
        this.fogEraser.fillCircle(player.x, player.y, playerRadius);
      }

      // Guess reveals (temporary)
      for (const r of this.guessReveals) {
        if (time < r.expiresAt) this.fogEraser.fillCircle(r.x, r.y, 80);
      }

      // A double shows itself, and with R+ the ground round it.
      for (const d of this.doubles.list) {
        if (d.owner === 'player') this.fogEraser.fillCircle(d.x, d.y, d.lit ? 62 : 30);
      }
      for (const s of this.spills) {
        if (s.owner === 'player') this.fogEraser.fillCircle(s.x, s.y, SPILL_R * Phaser.Math.Clamp((SPILL_MS - (time - s.bornAt)) / 900, 0, 1));
      }
    }

    rt.erase(this.fogEraser, 0, 0);
  }

  /**
   * Torch (divine perk): the multiplier on the plain echo-light — 1.5 fresh, 0.3 once the bearer
   * has soaked `TORCH_FADE_DAMAGE`. Read off `rawDamageTaken` rather than current HP so healing
   * cannot relight it: the torch burns down over the fight, it does not recover.
   */
  private torchVigour(time: number): number {
    const wear = Phaser.Math.Clamp(this.arena.player.rawDamageTaken / TORCH_FADE_DAMAGE, 0, 1);
    // Two out-of-step flickers so the light breathes like fire instead of pulsing like a lamp.
    const flick = 1 + Math.sin(time / 90) * 0.025 + Math.sin(time / 37) * 0.02;
    return Phaser.Math.Linear(1.5, 0.3, wear) * flick;
  }

  // ── Echolocation (Click) ──────────────────────────────────────────────────

  doEcholocation(tx: number, ty: number, owner: 'player' | 'npc'): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const angle = Math.atan2(ty - caster.y, tx - caster.x);
    const speed = 440 * (this.focus(owner, 'resonance') ? RESONANCE_SPEED : 1);
    const small = this.isBat(owner);
    // The shout leaving the mouth, and the arm that threw it.
    this.fx(owner).chirp(caster.x, caster.y, angle, { reach: small ? 28 : 44, color: ECHO.lilac });
    this.avatarFor(owner)?.play('punch', angle);
    this.echoProjs.push({
      x: caster.x,
      y: caster.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      bounceCount: 0,
      lastBounceAt: 0,
      owner,
      active: true,
      scale: small ? ALPHA_SHOUT_SCALE : 1,
    });
  }

  private updateEchoProjs(time: number, delta: number): void {
    const MARGIN = 36;
    const W = this.arena.getSceneWidth();
    const H = this.arena.getSceneHeight();
    const dt = delta / 1000;

    for (let i = this.echoProjs.length - 1; i >= 0; i--) {
      const p = this.echoProjs[i];
      if (!p.active) {
        this.echoProjs.splice(i, 1);
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Wall bounce (0.5s cooldown per bounce)
      if (time - p.lastBounceAt >= 500) {
        let bounced = false;
        if (p.x <= MARGIN || p.x >= W - MARGIN) { p.vx *= -1; bounced = true; }
        if (p.y <= MARGIN || p.y >= H - MARGIN) { p.vy *= -1; bounced = true; }
        if (bounced) {
          p.bounceCount++;
          p.lastBounceAt = time;
          // The wall answers: a chirp kicked back off it, and dust knocked loose.
          const off = Math.atan2(p.vy, p.vx);
          this.fx(p.owner).chirp(p.x, p.y, off, { reach: 26, color: ECHO.mist, waves: 2, duration: 260 });
          this.fx(p.owner).motes(p.x, p.y, 3, { speed: 70, angle: off, spread: 1.1, size: 1.8, life: 420 });
          if (p.bounceCount > 5) { p.active = false; continue; }
          // Click+ Re-location: bend toward cursor (player) or player position (NPC)
          if (this.upgrade(p.owner, 'click')) {
            const homeX = p.owner === 'player' ? this.arena.pointer.worldX : this.arena.player.x;
            const homeY = p.owner === 'player' ? this.arena.pointer.worldY : this.arena.player.y;
            const desiredAngle = Math.atan2(homeY - p.y, homeX - p.x);
            const currentAngle = Math.atan2(p.vy, p.vx);
            const spd = Math.hypot(p.vx, p.vy);
            const blended = Phaser.Math.Angle.RotateTo(currentAngle, desiredAngle, 0.6);
            p.vx = Math.cos(blended) * spd;
            p.vy = Math.sin(blended) * spd;
          }
        }
      }

      p.x = Phaser.Math.Clamp(p.x, MARGIN, W - MARGIN);
      p.y = Phaser.Math.Clamp(p.y, MARGIN, H - MARGIN);

      // Damage check — the whole crescent connects, not just its crest.
      const enemy = this.foes(p.owner).find((f) => shockwaveHits(p.x, p.y, Math.atan2(p.vy, p.vx), f.x, f.y, 14 * Math.max(1, f.sizeMult), p.scale));
      if (enemy) {
        enemy.takeDamage(Math.round(this.shoutDamage(p.owner, p.bounceCount) * (p.scale < 1 ? ALPHA_SHOUT_DAMAGE : 1)));
        // Found: the sound clings to their outline.
        this.exposed.set(enemy, { owner: p.owner, until: time + EXPOSE_MS });
        this.arena.spawnHitFlash(enemy.x, enemy.y, ECHO.lilac);
        // The wavefront collapses on them, harder the further it had travelled to get there.
        const angle = Math.atan2(p.vy, p.vx);
        this.fx(p.owner).boom(p.x, p.y, (46 + p.bounceCount * 6) * p.scale, {
          color: ECHO.lilac,
          arcs: 5 + p.bounceCount * 2,
          motes: 8 + p.bounceCount * 3,
          duration: 380 + p.bounceCount * 60,
          mark: false,
        });
        this.fx(p.owner).chirp(p.x, p.y, angle, { reach: 40, color: ECHO.white, duration: 260 });
        if (p.owner === 'player') this.arena.recordMasteryStat('echolocationHits', 1);
        p.active = false;
        continue;
      }
    }
  }

  // ── Guess (E) ─────────────────────────────────────────────────────────────

  /** Returns true if the guess correctly landed on the enemy (direct or AoE hit). */
  doGuess(tx: number, ty: number, owner: 'player' | 'npc'): boolean {
    const time = this.arena.scene.time.now;
    const caster = this.fighter(owner);
    const enemy = nearest(this.foes(owner), tx, ty);
    const dist = enemy ? Phaser.Math.Distance.Between(tx, ty, enemy.x, enemy.y) : Infinity;
    const directHit = dist <= (this.focus(owner, 'oracle') ? ORACLE_REACH : GUESS_DIRECT_R);
    const fx = this.fx(owner);
    const aim = Math.atan2(ty - caster.y, tx - caster.x);
    this.avatarFor(owner)?.play('sweep', aim);

    // The guess itself: a sonar wash thrown at a patch of dark, tight when it lands and loose
    // when it does not, so the shape alone tells you whether you were right.
    const aoeR = directHit ? 55 : splashOf(caster, GUESS_AOE_R);
    fx.sonar(tx, ty, aoeR, { pulses: directHit ? 4 : 2, color: directHit ? ECHO.ghost : ECHO.slate, duration: 640 });
    this.arena.notifyAoe(owner, tx, ty, aoeR, this.guessDamage(owner, false));

    if (enemy && directHit) {
      // Direct hit — the dark peels back off them.
      enemy.takeDamage(this.guessDamage(owner, true));
      this.arena.spawnHitFlash(enemy.x, enemy.y, ECHO.pale);
      fx.boom(enemy.x, enemy.y, 62, { color: ECHO.pale, arcs: 9, motes: 16 });
      this.guessReveals.push({ x: enemy.x, y: enemy.y, expiresAt: time + 500 });
      if (owner === 'player') this.arena.recordMasteryStat('correctGuesses', 1);
      return true;
    }

    // AoE check
    if (enemy && dist <= aoeR) {
      enemy.takeDamage(this.guessDamage(owner, false));
      this.arena.spawnHitFlash(enemy.x, enemy.y, ECHO.pale);
      fx.ring(enemy.x, enemy.y, 8, 44, ECHO.pale, 340, 18, 7);
      this.guessReveals.push({ x: enemy.x, y: enemy.y, expiresAt: time + 500 });
      if (owner === 'player') this.arena.recordMasteryStat('correctGuesses', 1);
      return true;
    }

    // Miss — the sound comes back empty, and the caster loses their footing in it.
    fx.mark(tx, ty, 30, 4, ECHO.dusk);
    fx.motes(caster.x, caster.y, 10, { speed: 60, size: 2, life: 900, color: ECHO.slate, drift: 6 });
    for (let i = 0; i < 3; i++) {
      this.arena.scene.time.delayedCall(i * 130, () =>
        fx.chirp(caster.x, caster.y, Math.random() * Math.PI * 2,
          { reach: 30, color: ECHO.dusk, waves: 1, duration: 420 }));
    }
    if (owner === 'player') {
      this.playerGuessSlowUntil = time + 3000;
    } else {
      this.npcGuessSlowUntil = time + 3000;
    }
    return false;
  }

  private updateGuessReveals(time: number): void {
    for (let i = this.guessReveals.length - 1; i >= 0; i--) {
      if (time > this.guessReveals[i].expiresAt) this.guessReveals.splice(i, 1);
    }
  }

  // ── Lantern (R) ───────────────────────────────────────────────────────────

  doLantern(tx: number, ty: number, owner: Owner): void {
    const caster = this.fighter(owner);
    const enemy = this.foeAt(owner, tx, ty, 35);
    const fx = this.fx(owner);
    if (enemy) {
      // Summon an Echo of the enemy — sound torn off a body and left standing next to it.
      this.avatarFor(owner)?.play('punch', Math.atan2(ty - caster.y, tx - caster.x));
      const side = enemy.x > this.arena.getSceneWidth() / 2 ? -46 : 46;
      fx.sonar(enemy.x, enemy.y, 70, { pulses: 3, color: ECHO.ghost, duration: 700 });
      fx.tether(enemy.x, enemy.y, enemy.x + side, enemy.y, ECHO.pale, 18);
      this.doubles.spawn(owner, this.arena.elementOf(enemy), enemy.x + side, enemy.y, this.upgrade(owner, 'r'), enemy.texture?.key);
      return;
    }
    const l = this.sides[owner].lantern;
    this.avatarFor(owner)?.play('flex');
    if (l.on) {
      l.on = false;
      fx.motes(caster.x, caster.y, 8, { speed: 60, size: 2, life: 700, color: ECHO.gold });
      return;
    }
    Object.assign(l, { on: true, hp: caster.hp, hits: 0, hitAt: 0, lastX: -999, lastY: -999 });
    // Ignition burst: the wick catching, and the dark shoved back off it.
    fx.flash(caster.x, caster.y - 30, 22, 19, ECHO.lamp);
    fx.ring(caster.x, caster.y, 14, 120, ECHO.lamp, 520, 15, 8);
    fx.motes(caster.x, caster.y - 26, 12, { speed: 80, size: 2.2, life: 900, color: ECHO.gold, drift: -30 });
  }

  /** The glass takes three shots, however hard they were. With R+ the light spills out behind it as it goes. */
  private updateLantern(time: number, delta: number, owner: Owner): void {
    for (let i = this.spills.length - 1; i >= 0; i--) if (time - this.spills[i].bornAt > SPILL_MS) this.spills.splice(i, 1);
    const l = this.sides[owner].lantern;
    if (!l.on) return;
    const f = this.fighter(owner);
    const fx = this.fx(owner);
    if (f.hp < l.hp && time - l.hitAt >= LANTERN_HIT_GAP_MS) {
      l.hits++;
      l.hitAt = time;
      this.arena.spawnHitFlash(f.x, f.y - 30, ECHO.lamp);
      if (l.hits >= LANTERN_HITS || f.hp <= 0) {
        l.on = false;
        // The glass goes: one hard flash, then the light rushes away and the dark closes in.
        fx.flash(f.x, f.y - 26, 26, 19, ECHO.lampCore);
        fx.motes(f.x, f.y - 26, 16, { speed: 210, size: 2.4, life: 780, color: ECHO.gold, drift: 40 });
        fx.ring(f.x, f.y, 90, 8, ECHO.umbra, 420, 15, 10);
        return;
      }
      fx.motes(f.x, f.y - 28, 6, { speed: 130, size: 2, life: 480, color: ECHO.gold, drift: 40 });
    }
    l.hp = f.hp;
    l.litMs += delta;
    if (l.litMs >= 1000) {
      l.litMs -= 1000;
      if (owner === 'player') this.arena.recordMasteryStat('lanternHealed', 1);
    }
    if (this.upgrade(owner, 'r') && Math.hypot(f.x - l.lastX, f.y - l.lastY) >= SPILL_STEP) {
      l.lastX = f.x;
      l.lastY = f.y;
      this.spills.push({ x: f.x, y: f.y, owner, bornAt: time, seed: Math.random() * 6 });
    }
  }

  // ── Sonic whips and claws (right click) ──────────────────────────────────

  private isLashed(owner: Owner, f: Fighter): boolean { return this.lashed.some((l) => l.f === f && l.owner === owner); }

  /** Another set of welts round `f`, and five more seconds of them. */
  private lash(owner: Owner, f: Fighter, n: number): void {
    const time = this.arena.scene.time.now;
    let l = this.lashed.find((o) => o.f === f && o.owner === owner);
    if (!l) this.lashed.push(l = { f, owner, until: 0, marks: [] });
    l.until = time + LASH_MS;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = LASH_AREA * Math.sqrt(Math.random());
      l.marks.push({ ox: Math.cos(a) * d, oy: Math.sin(a) * d, a: Math.random() * Math.PI, len: Phaser.Math.Between(26, 48), bornAt: time });
    }
    while (l.marks.length > 16) l.marks.shift();
  }

  /** One lash, if the whip is ready and they are in reach. */
  private whip(owner: Owner, f: Fighter, time: number): boolean {
    const s = this.sides[owner];
    const me = this.fighter(owner);
    if (time < s.whipAt || Phaser.Math.Distance.Between(me.x, me.y, f.x, f.y) > WHIP_RANGE) return false;
    s.whipAt = time + WHIP_MS;
    s.swing = -s.swing;
    this.fx(owner).whip(me.x, me.y, f.x, f.y, s.swing);
    this.avatarFor(owner)?.play('sweep', Math.atan2(f.y - me.y, f.x - me.x), 220);
    Sfx.playAt('whip', me.x, { volume: 0.4, rate: 1.25 });
    f.takeDamage(WHIP_DAMAGE, { source: me, sourceX: me.x, sourceY: me.y });
    this.arena.spawnHitFlash(f.x, f.y, ECHO.terrorHi);
    this.lash(owner, f, 3);
    if (owner === 'player') this.arena.broadcastMasteryCast('echo-whip');
    return true;
  }

  private clawReach(owner: Owner): number { return this.upgrade(owner, 'f') ? ALPHA_CLAW_REACH : CLAW_REACH; }

  /** One swipe of the barrage. Whoever is lashed is torn open worse. */
  private claw(owner: Owner, angle: number, time: number): void {
    const s = this.sides[owner];
    if (time < s.clawAt) return;
    s.clawAt = time + CLAW_MS;
    s.swing = -s.swing;
    const me = this.fighter(owner);
    const reach = this.clawReach(owner), alpha = this.upgrade(owner, 'f');
    this.fx(owner).claws(me.x, me.y, angle, reach, s.swing, alpha);
    this.avatarFor(owner)?.play('punch', angle, 140);
    if (s.swing > 0) Sfx.playAt('slash', me.x, { volume: 0.3, rate: 1.6 });
    this.arena.notifyAoe(owner, me.x + Math.cos(angle) * reach * 0.6, me.y + Math.sin(angle) * reach * 0.6, reach * 0.4, CLAW_DAMAGE);
    for (const f of this.foes(owner)) {
      const d = Phaser.Math.Distance.Between(me.x, me.y, f.x, f.y);
      if (d > reach + 14 * Math.max(1, f.sizeMult)) continue;
      const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(f.y - me.y, f.x - me.x) - angle));
      if (d > 26 && off > CLAW_HALF) continue;
      f.takeDamage(Math.round(CLAW_DAMAGE * (this.isLashed(owner, f) ? LASH_CLAW_MULT : 1)), { source: me, sourceX: me.x, sourceY: me.y });
      this.arena.spawnHitFlash(f.x, f.y, ECHO.lilac);
      if (alpha) this.lash(owner, f, 1);
    }
    if (owner === 'player' && time >= s.relayAt) {
      s.relayAt = time + 320;
      this.arena.broadcastMasteryCast('echo-claws');
    }
  }

  /** The bot's held right button. */
  private updateNpcHunt(time: number): void {
    const { player, npc } = this.arena;
    if (npc.netGhost || npc.hp <= 0 || player.hp <= 0 || npc.frozenUntil > time || npc.earthStunnedUntil > time) return;
    if (this.npcBatFormActive && !this.npcBatAttach && time < this.npcClawUntil) this.claw('npc', Math.atan2(player.y - npc.y, player.x - npc.x), time);
    else if (!this.npcBatFormActive && time < this.npcWhipUntil && time >= this.sides.npc.whipAt) {
      // It has to keep the cursor on them as you do, and slips off now and then.
      if (Math.random() < 0.25) this.sides.npc.whipAt = time + WHIP_MS;
      else this.whip('npc', player, time);
    }
  }

  /** Outlines, welts and dazzled eyes that have run out, or whose body has. */
  private updateMarks(time: number): void {
    for (const m of [this.exposed, this.flashed]) {
      for (const [f, e] of m) if (time > e.until || !f.active || f.hp <= 0) m.delete(f);
    }
    this.lashed = this.lashed.filter((l) => time < l.until && l.f.active && l.f.hp > 0);
    for (const l of this.lashed) l.marks = l.marks.filter((m) => time - m.bornAt < LASH_MS);
  }

  // ── Bat Form (F) ──────────────────────────────────────────────────────────

  doBatForm(tx: number, ty: number, owner: 'player' | 'npc'): void {
    const time = this.arena.scene.time.now;
    const caster = this.fighter(owner);
    const enemy = this.foeAt(owner, tx, ty, 35);
    const fx = this.fx(owner);
    const aim = Math.atan2(ty - caster.y, tx - caster.x);
    this.avatarFor(owner)?.play('dash', aim);
    // Turning into a bat is a shape change, so it gets one: the body scatters into a flock.
    fx.bats(caster.x, caster.y, 7, { speed: 230, angle: aim, spread: 1.5, size: 10, life: 620 });
    fx.ring(caster.x, caster.y, 10, 54, ECHO.umbra, 380, 15, 9);

    if (enemy) {
      // Attach mode — dash to enemy
      fx.dashTrail(caster.x, caster.y, enemy.x, enemy.y, { color: ECHO.mist });
      fx.tether(caster.x, caster.y, enemy.x, enemy.y, ECHO.terror, 17);
      if (owner === 'player') {
        this.playerBatAttach = { targetRef: enemy, nextBiteAt: time + BITE_MS, endsAt: time + this.latchMs('player'), owner: 'player' };
        caster.isInvincible = true;
        // Bug 1 fix: also show bat form visually during attach
        this.playerBatFormActive = true;
        this.playerBatFormEndsAt = time + this.latchMs('player');
        caster.setScale(0.5);
        if (this.arena.hasUpgrade('f')) {
          caster.setTint(0x888888);
          this.playerBatTracker = { targetRef: enemy, expiresAt: time + 8000, lastPingAt: time };
        }
      } else {
        this.npcBatAttach = { targetRef: enemy, nextBiteAt: time + BITE_MS, endsAt: time + this.latchMs('npc'), owner: 'npc' };
        caster.isInvincible = true;
        // Bug 1 fix (NPC mirror)
        this.npcBatFormActive = true;
        this.npcBatFormEndsAt = time + this.latchMs('npc');
        caster.setScale(0.5);
      }
    } else {
      // Bat form mode
      if (owner === 'player') {
        this.playerBatFormActive = true;
        this.playerBatFormEndsAt = time + this.flightMs('player');
        caster.setScale(0.5);
        if (this.arena.hasUpgrade('f')) caster.setTint(0x888888);
      } else {
        this.npcBatFormActive = true;
        this.npcBatFormEndsAt = time + this.flightMs('npc');
        caster.setScale(0.5);
      }
    }
  }

  private updateBatForm(time: number, owner: 'player' | 'npc'): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const attach = this.attachOf(owner);
    const s = this.sides[owner];

    // Handle attach
    if (attach) {
      const target = attach.targetRef;
      // Every half second a mouthful of them becomes a mouthful of you.
      if (target.hp > 0 && time >= attach.nextBiteAt) {
        attach.nextBiteAt += BITE_MS;
        const bite = this.focus(owner, 'vampire') ? VAMPIRE_DRAIN : BITE;
        target.takeDamage(bite, { source: caster, sourceX: caster.x, sourceY: caster.y, dot: true });
        this.arena.healCaster(owner, bite);
        this.arena.spawnHitFlash(target.x, target.y, ECHO.terror);
        // Each pull drags a thread of them back toward the thing on their shoulder.
        this.fx(owner).motes(target.x, target.y, 4, {
          speed: 70, angle: Math.atan2(caster.y - target.y, caster.x - target.x),
          spread: 0.7, size: 2, life: 380, color: ECHO.terrorHi, drift: 0,
        });
      }
      if (target.hp <= 0 || !target.active || time > attach.endsAt) {
        // Detach, still untouchable for a moment.
        s.safeUntil = time + LATCH_SAFE_MS;
        if (owner === 'player') {
          this.playerBatAttach = null;
          this.playerBatFormActive = false; // Bug 1 fix
        } else {
          this.npcBatAttach = null;
          this.npcBatFormActive = false; // Bug 1 fix
        }
        caster.setScale(1.0);
        caster.clearTint();
        return;
      }

      caster.isInvincible = true;
      // Move toward target
      const dist = Phaser.Math.Distance.Between(caster.x, caster.y, target.x, target.y);
      if (dist > 8) {
        const angle = Math.atan2(target.y - caster.y, target.x - caster.x);
        const body = caster.body as Phaser.Physics.Arcade.Body;
        body.setVelocity(Math.cos(angle) * 500, Math.sin(angle) * 500);
      } else {
        const body = caster.body as Phaser.Physics.Arcade.Body;
        body.setVelocity(0, 0);
      }

      return;
    }

    if (s.safeUntil > 0) {
      const on = time < s.safeUntil;
      if (on || !(owner === 'npc' && this.npcDash)) caster.isInvincible = on;
      if (!on) s.safeUntil = 0;
    }

    // Handle bat form timeout
    const batActive = owner === 'player' ? this.playerBatFormActive : this.npcBatFormActive;
    if (batActive && time > (owner === 'player' ? this.playerBatFormEndsAt : this.npcBatFormEndsAt)) {
      this.foldWings(owner);
    }

    // Speed boost is applied via getPlayerSpeedMult(), read by ArenaScene; invincibility during
    // the attach is on the Fighter. The stance tells themselves are EchoAura 'bat' / 'drain'.
  }

  /** Out of bat form: time up, or F again. */
  private foldWings(owner: Owner): void {
    if (!this.isBat(owner) || this.attachOf(owner)) return;
    const f = this.fighter(owner);
    f.setScale(1.0);
    f.clearTint();
    // The flock lands and puts itself back together.
    this.fx(owner).bats(f.x, f.y, 6, { speed: 130, size: 9, life: 480 });
    this.fx(owner).ring(f.x, f.y, 46, 8, ECHO.mist, 340, 15, 8);
    if (owner === 'player') { this.playerBatFormActive = false; this.playerBatFormEndsAt = 0; }
    else { this.npcBatFormActive = false; this.npcBatFormEndsAt = 0; }
  }

  // ── Eclipse (Q) ───────────────────────────────────────────────────────────

  doEclipse(tx: number, ty: number, owner: Owner): void {
    const time = this.arena.scene.time.now;
    const caster = this.fighter(owner);
    const enemy = this.foeAt(owner, tx, ty, 35);
    const W = this.arena.getSceneWidth();
    const H = this.arena.getSceneHeight();
    const plus = this.upgrade(owner, 'q');

    const fx = this.fx(owner);
    this.avatarFor(owner)?.play('raise', Math.atan2(ty - caster.y, tx - caster.x), 1100);

    // Either way the blooms drink it: bigger, and out for themselves.
    for (const b of owner === 'player' ? this.playerBlossoms : this.npcBlossoms) {
      b.flourishUntil = time + FLOURISH_MS;
      b.charge = 1;
      b.flat = false;
      fx.sonar(b.x, b.y, 60, { pulses: 2, color: ECHO.lamp, duration: 700 });
    }

    if (enemy) {
      // Line bombs — eight standing waves strung across the arena, each announcing itself.
      // With Q+ most of them cross where you pointed instead of anywhere at all.
      fx.channelCharge(caster.x, caster.y, 60, 600, { color: ECHO.ghost, depth: 18 });
      const len = Math.sqrt(W * W + H * H);
      for (let i = 0; i < LINES; i++) {
        const angle = Math.random() * Math.PI * 2;
        let cx = Phaser.Math.Between(80, W - 80), cy = Phaser.Math.Between(80, H - 80);
        if (plus && i < LINES_AT_CURSOR) {
          // Two run straight through it; the rest close in either side.
          const off = (i % 2 ? 1 : -1) * (i < 2 ? Phaser.Math.Between(0, 20) : Phaser.Math.Between(40, 130));
          cx = tx - Math.sin(angle) * off;
          cy = ty + Math.cos(angle) * off;
        }
        this.arena.scene.time.delayedCall(i * 60, () =>
          fx.chirp(cx, cy, angle, { reach: 60, spread: 1.1, color: ECHO.ghost, duration: 400 }));
        // Long enough to cross the arena from wherever its middle landed.
        this.eclipseLines.push({ cx, cy, angle, len: len * 2, detonateAt: time + 3000, owner });
      }
      return;
    }

    // Reveal mode — the dark is torn off the whole room at once, and into their eyes.
    if (owner === 'player' || !plus) {
      this._eclipseRevealActive = true;
      this.eclipseRevealUntil = time + FLASH_MS;
    }
    fx.sonar(caster.x, caster.y, Math.hypot(W, H) * 0.6, { pulses: 4, color: ECHO.lamp, duration: 1400 });
    fx.flash(caster.x, caster.y, 60, 19, ECHO.white);
    fx.bats(caster.x, caster.y, 12, { speed: 340, size: 11, life: 900 });
    this.arena.scene.cameras.main.shake(160, 0.004);
    // An ally's eclipse, replayed in an Invasion, is not aimed at you.
    if (owner === 'npc' && this.arena.isInvasion) return;
    for (const f of this.foes(owner)) {
      this.flashed.set(f, { owner, until: time + FLASH_MS });
      f.aimOffsetBonusDeg = 90;
      f.aimOffsetBonusUntil = time + FLASH_MS;
    }
    // Q+: and when the glare fades, all they have is your little circle.
    if (plus) this.sides[owner === 'player' ? 'npc' : 'player'].darkUntil = time + FLASH_MS;
  }

  private updateEclipseLines(time: number): void {

    for (let i = this.eclipseLines.length - 1; i >= 0; i--) {
      const l = this.eclipseLines[i];
      if (time >= l.detonateAt) {
        // Detonate — point-to-line-segment distance check
        const ax = l.cx - Math.cos(l.angle) * l.len / 2;
        const ay = l.cy - Math.sin(l.angle) * l.len / 2;
        const bx = l.cx + Math.cos(l.angle) * l.len / 2;
        const by = l.cy + Math.sin(l.angle) * l.len / 2;
        const ddx = bx - ax, ddy = by - ay;
        const lenSq = ddx * ddx + ddy * ddy;
        for (const enemy of this.foes(l.owner)) {
          const tt = Phaser.Math.Clamp(((enemy.x - ax) * ddx + (enemy.y - ay) * ddy) / lenSq, 0, 1);
          if (Phaser.Math.Distance.Between(enemy.x, enemy.y, ax + tt * ddx, ay + tt * ddy) > 35) continue;
          enemy.takeDamage(60);
          this.arena.spawnHitFlash(enemy.x, enemy.y, ECHO.white);
        }

        // Detonation: the standing wave lets go all along its length. Q+ lines hold their
        // afterimage a full two seconds longer, so the upgrade is visibly a bigger event.
        const fx = this.fx(l.owner);
        const lingering = this.upgrade(l.owner, 'q');
        const blasts = lingering ? 18 : 12;
        for (let k = 0; k < blasts; k++) {
          const u = (k + 0.5) / blasts;
          const px = ax + ddx * u, py = ay + ddy * u;
          this.arena.scene.time.delayedCall(k * 34, () => {
            fx.boom(px, py, lingering ? 62 : 48, {
              color: ECHO.white, arcs: lingering ? 9 : 6, motes: lingering ? 12 : 7,
              duration: lingering ? 520 : 360, mark: k % 2 === 0,
            });
          });
        }
        fx.dashTrail(ax, ay, bx, by, { color: ECHO.ghost, width: 26, duration: lingering ? 2400 : 500 });
        this.arena.scene.cameras.main.shake(lingering ? 200 : 120, lingering ? 0.006 : 0.003);
        this.eclipseLines.splice(i, 1);
        continue;
      }
    }
  }

  // ── Bat Tracker (F+) ────────────────────────────────────────────────────

  private updateBatTracker(time: number): void {
    if (!this.playerBatTracker) return;
    const t = this.playerBatTracker;
    if (time > t.expiresAt || t.targetRef.hp <= 0) {
      this.playerBatTracker = null;
      return;
    }
    if (time - t.lastPingAt >= 3000) {
      t.lastPingAt = time;
      // A tagged target answers the sound whether they like it or not.
      this.pfx.sonar(t.targetRef.x, t.targetRef.y, 42, { pulses: 2, color: ECHO.biolum, duration: 620 });
    }
  }

  // ── Mastery — Vibration Detection (passive) ───────────────────────────────

  /**
   * Quadrant the given world point falls into relative to the player: 0 = right,
   * 1 = down, 2 = left, 3 = up. Deliberately coarse — the ring is meant to say
   * "over there somewhere", never how far.
   */
  private quadrantOf(x: number, y: number): number {
    const player = this.arena.player;
    const a = Math.atan2(y - player.y, x - player.x) + Math.PI / 4;
    const norm = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(norm / (Math.PI / 2)) % 4;
  }

  private updateVibrationDetection(time: number): void {
    const enemy = this.arena.npc;
    if (!this.vibeGfx || !this.vibeGfx.active) {
      this.vibeGfx = this.arena.scene.add.graphics().setDepth(20);
    }

    // A cast is a much louder disturbance than a footstep — it always registers.
    if (this.arena.npcCastId && enemy.active && enemy.hp > 0) {
      this.vibeArcs.push({ quadrant: this.quadrantOf(enemy.x, enemy.y), bornAt: time, strong: true });
    }

    if (time >= this.vibeNextSampleAt) {
      this.vibeNextSampleAt = time + 90;
      const foes = this.foes('player');
      for (const f of foes) {
        const last = this.vibeLast.get(f);
        // The first sample of a body just seeds the baseline — a spawn is not a footstep.
        this.vibeLast.set(f, { x: f.x, y: f.y });
        if (!last || Phaser.Math.Distance.Between(last.x, last.y, f.x, f.y) <= 6) continue;
        const q = this.quadrantOf(f.x, f.y);
        if (time < this.vibeNextMoveArcAt[q]) continue;
        this.vibeNextMoveArcAt[q] = time + 220;
        this.vibeArcs.push({ quadrant: q, bornAt: time, strong: false });
      }
      for (const f of this.vibeLast.keys()) if (!foes.includes(f)) this.vibeLast.delete(f);
    }

    const player = this.arena.player;
    const g = this.vibeGfx;
    g.clear();
    for (let i = this.vibeArcs.length - 1; i >= 0; i--) {
      const arc = this.vibeArcs[i];
      const t = (time - arc.bornAt) / (arc.strong ? VIBE_CAST_MS : VIBE_STEP_MS);
      if (t >= 1) { this.vibeArcs.splice(i, 1); continue; }
      EchoFx.drawVibeArc(g, this.pcol, player.x, player.y, arc.quadrant * (Math.PI / 2),
        Phaser.Math.DegToRad(arc.strong ? 42 : 32), (arc.strong ? 40 : 34) + t * (arc.strong ? 9 : 5), arc.strong, 1 - t);
    }
  }

  /** Rolling record of where the enemy has been — painted by terror-bloom vision. */
  private updateHeatTrail(time: number): void {
    const enemy = this.arena.npc;
    if (time >= this.heatNextSampleAt) {
      this.heatNextSampleAt = time + HEAT_TRAIL_SAMPLE_MS;
      if (enemy.hp > 0) this.heatTrail.push({ x: enemy.x, y: enemy.y, at: time });
    }
    while (this.heatTrail.length > 0 && time - this.heatTrail[0].at > HEAT_TRAIL_MS) this.heatTrail.shift();

    if (!this.heatGfx || !this.heatGfx.active) {
      this.heatGfx = this.arena.scene.add.graphics().setDepth(18);
    }
    const g = this.heatGfx;
    g.clear();
    const viewed = this.viewing ? this.activeBlossom() : null;
    if (!viewed || viewed.kind !== 'terror') return;

    // Heat-seeker read: hot where they just were, cooling to deep red behind them. Each sample
    // is a chirp along the direction they were moving, so the trail reads as a path rather than
    // as a string of beads.
    for (let i = 0; i < this.heatTrail.length; i++) {
      const s = this.heatTrail[i];
      const heat = 1 - (time - s.at) / HEAT_TRAIL_MS;
      const nxt = this.heatTrail[i + 1] ?? s;
      const a = Math.atan2(nxt.y - s.y, nxt.x - s.x);
      echoChirpLayered(g, this.pcol, s.x, s.y, a, 4 + 9 * heat, 1.1, 6 + 8 * heat,
        heat > 0.55 ? ECHO.gold : heat > 0.25 ? ECHO.terror : ECHO.terrorDeep,
        0.16 + 0.5 * heat, 3, i * 0.4, false);
    }
  }

  // ── Mastery — Echo Bloom ──────────────────────────────────────────────────

  private hasBloom(): boolean {
    return this.arena.masteryBindFor('shift') === 'echo-bloom';
  }

  /** Ability-bar fill: full while the eye is open, otherwise the seed recharge. */
  getBloomCooldownRatio(time: number): number {
    if (this.viewing) return 1;
    return Math.min(1, (time - this.bloomLastCastAt) / BLOOM_COOLDOWN_MS);
  }

  /** True while the player is looking out of a bloom — ArenaScene suppresses aiming feedback. */
  isViewingThroughBloom(): boolean {
    return this.viewing;
  }

  private handleBloomInput(
    time: number,
    pointer: Phaser.Input.Pointer,
    mx: number,
    my: number,
  ): void {
    const key = this.arena.masteryKey;

    if (Phaser.Input.Keyboard.JustDown(key)) {
      this.bloomKeyDownAt = time;
      this.bloomHoldConsumed = false;
    }
    // Held past the threshold with something planted: open the eye instead of planting.
    if (key.isDown && !this.viewing && !this.bloomHoldConsumed
        && this.bloomKeyDownAt > 0 && time - this.bloomKeyDownAt >= BLOOM_HOLD_MS
        && this.playerBlossoms.length > 0) {
      this.enterViewing(time);
      this.bloomHoldConsumed = true;
    }
    if (Phaser.Input.Keyboard.JustUp(key)) {
      this.bloomKeyDownAt = 0;
      if (this.viewing) this.exitViewing('Eye Closed');
      else if (!this.bloomHoldConsumed) this.tryCastBloom(time, mx, my);
      this.bloomHoldConsumed = false;
      return;
    }

    if (!this.viewing) return;

    // Click — spit a bullet from the bloom toward the cursor.
    if (pointer.leftButtonDown() && !this._prevPointerDown) this.fireBloomBullet(time, mx, my, 'player');

    // Right-click — hop to the next bloom.
    const rightDown = pointer.rightButtonDown();
    if (rightDown && !this._prevRightDown) this.cycleView(1);

    // Space — teleport to the bloom, spending it. Consuming JustDown here stops
    // ArenaScene's dodge from also firing (it reads the same key later this frame).
    if (Phaser.Input.Keyboard.JustDown(this.arena.spaceKey)) this.warpToBlossom(time);
  }

  private tryCastBloom(time: number, mx: number, my: number): void {
    if (time - this.bloomLastCastAt < BLOOM_COOLDOWN_MS) return;
    this.bloomLastCastAt = time;
    this.castBloom(mx, my, 'player');
    this.arena.broadcastMasteryCast('echo-bloom');
  }

  /** Aimed straight at an enemy: a terror bloom erupts out of them. Otherwise: launch a seed. */
  private castBloom(tx: number, ty: number, owner: 'player' | 'npc'): void {
    const caster = owner === 'player' ? this.arena.player : this.arena.npc;
    const enemy = this.foeAt(owner, tx, ty, 35);

    if (enemy) {
      this.avatarFor(owner)?.play('slam', Math.atan2(ty - caster.y, tx - caster.x));
      // Something erupts out of them: a hard flash, thorn-red petals thrown clear, and a mark.
      this.fx(owner).boom(enemy.x, enemy.y, 58, { color: ECHO.terror, arcs: 8, motes: 14 });
      this.plantBlossom('terror', enemy.x, enemy.y, owner, enemy);
      return;
    }

    const angle = Math.atan2(ty - caster.y, tx - caster.x);
    this.avatarFor(owner)?.play('punch', angle);
    this.fx(owner).chirp(caster.x, caster.y, angle, { reach: 32, color: ECHO.pale, waves: 2 });
    this.bloomSeeds.push({
      x: caster.x, y: caster.y,
      vx: Math.cos(angle) * BLOOM_SEED_SPEED,
      vy: Math.sin(angle) * BLOOM_SEED_SPEED,
      owner,
      trail: [],
    });
    this.arena.showFloatingText(caster.x, caster.y - 36,
      this.isWarden(owner) ? '💎 Amethyst' : '🌱 Seed', this.isWarden(owner) ? '#c59bff' : '#ccd4ff');
  }

  private plantBlossom(
    kind: 'echo' | 'terror',
    x: number,
    y: number,
    owner: 'player' | 'npc',
    host: Fighter | null,
  ): void {
    const list = owner === 'player' ? this.playerBlossoms : this.npcBlossoms;
    // Blooms never wilt on their own — going over the cap is the only thing that
    // uproots an echo bloom, and it always takes the oldest.
    if (list.length >= BLOOM_MAX) this.dropBlossom(list, 0, owner);

    const time = this.arena.scene.time.now;
    const b: Blossom = {
      kind, x, y,
      onHost: !!host,
      host,
      offX: host ? x - host.x : 0,
      offY: host ? y - host.y : 0,
      bornAt: time,
      expiresAt: kind === 'terror' ? time + TERROR_LIFETIME_MS : Infinity,
      owner,
      weakenApplied: false,
      swaySeed: Math.random() * Math.PI * 2,
      charge: 1,
      flat: false,
      flourishUntil: 0,
      nextShotAt: 0,
    };
    if (kind === 'terror' && host) {
      host.outgoingDamageMult *= TERROR_WEAKEN_MULT;
      b.weakenApplied = true;
    }
    list.push(b);
    this.arena.spawnHitFlash(x, y, kind === 'terror' ? TERROR_BLOOM_COLOR : ECHO_BLOOM_COLOR);
  }

  /** Undo a bloom's lingering effects and free its graphics. Never touches the owning list. */
  private releaseBlossom(b: Blossom): void {
    if (b.weakenApplied && b.host) {
      b.host.outgoingDamageMult /= TERROR_WEAKEN_MULT;
      b.weakenApplied = false;
    }
  }

  /** Remove index `i` from `list`, keeping the owner's view cursor pointing somewhere sane. */
  private dropBlossom(list: Blossom[], i: number, owner: 'player' | 'npc'): void {
    this.releaseBlossom(list[i]);
    list.splice(i, 1);
    if (owner === 'player') {
      if (this.viewIndex > i) this.viewIndex--;
      if (this.viewIndex >= list.length) this.viewIndex = 0;
    } else {
      if (this.npcViewIndex > i) this.npcViewIndex--;
      if (this.npcViewIndex >= list.length) this.npcViewIndex = 0;
    }
  }

  private activeBlossom(): Blossom | null {
    return this.playerBlossoms[this.viewIndex] ?? null;
  }

  private enterViewing(time: number): void {
    if (this.playerBlossoms.length === 0) return;
    this.viewing = true;
    if (this.viewIndex >= this.playerBlossoms.length) this.viewIndex = 0;
    this.lastBloomShotAt = time - BLOOM_SHOT_COOLDOWN_MS;
    const player = this.arena.player;
    player.shieldHp += VIEW_SHIELD_HP;
    // Your sight leaves you and arrives somewhere else — drawn as exactly that, in that order.
    const b = this.activeBlossom();
    this.pfx.motes(player.x, player.y, 10, { speed: 90, size: 2.2, life: 620, color: ECHO.biolumHi });
    if (b) {
      this.pfx.tether(player.x, player.y, b.x, b.y, ECHO.biolum, 19);
      this.pfx.eyeOpen(b.x, b.y, 16, { color: ECHO.biolum, duration: 700 });
      this.pfx.sonar(b.x, b.y, 70, { pulses: 2, color: ECHO.biolumPale, duration: 640 });
    }
    this.arena.showFloatingText(player.x, player.y - 44, '👁 VIEWING', '#ccd4ff');
  }

  private exitViewing(reason: string): void {
    if (!this.viewing) return;
    this.viewing = false;
    const player = this.arena.player;
    // Whatever shield is left belongs to the eye, not to you.
    player.shieldHp = 0;
    const b = this.activeBlossom();
    if (b) this.pfx.tether(b.x, b.y, player.x, player.y, ECHO.slate, 19, 0.7);
    this.pfx.ring(player.x, player.y, 34, 8, ECHO.dusk, 340, 18, 6);
    this.arena.showFloatingText(player.x, player.y - 44, reason, '#8899cc');
  }

  private cycleView(step: number): void {
    if (this.playerBlossoms.length <= 1) return;
    const from = this.activeBlossom();
    this.viewIndex = (this.viewIndex + step + this.playerBlossoms.length) % this.playerBlossoms.length;
    const b = this.activeBlossom();
    if (b) {
      // The hop is visible as a hop: a line drawn from the eye you left to the one you took.
      if (from && from !== b) this.pfx.tether(from.x, from.y, b.x, b.y, ECHO.biolum, 19);
      this.arena.spawnHitFlash(b.x, b.y, b.kind === 'terror' ? TERROR_BLOOM_COLOR : ECHO_BLOOM_COLOR);
      this.pfx.eyeOpen(b.x, b.y, 13, { color: ECHO.biolum, duration: 520 });
    }
    this.arena.broadcastMasteryCast('echo-bloom-cycle');
  }

  private warpToBlossom(time: number): void {
    const b = this.activeBlossom();
    if (!b) return;
    const player = this.arena.player;
    const wasTerror = b.kind === 'terror';
    const tx = b.x, ty = b.y;

    this.dropBlossom(this.playerBlossoms, this.viewIndex, 'player');
    this.exitViewing('Warped');

    // You come apart where you stood and reassemble inside the flower.
    this.pfx.bats(player.x, player.y, 6, { speed: 200, size: 9, life: 520 });
    this.pfx.dashTrail(player.x, player.y, tx, ty, { color: ECHO.biolumHi, width: 16, duration: 460 });
    player.setPosition(tx, ty);
    (player.body as Phaser.Physics.Arcade.Body).reset(tx, ty);
    this.playerBiolumUntil = time + BIOLUM_MS;
    this.pfx.boom(tx, ty, 54, { color: ECHO.biolum, arcs: 7, motes: 14, mark: false });
    this.arena.spawnHitFlash(tx, ty, ECHO.biolumHi);
    this.arena.showFloatingText(tx, ty - 40, '✨ BIOLUMINESCENT', '#66ffcc');
    if (wasTerror) {
      player.weakHp += TERROR_WARP_WEAK_HP;
      this.arena.showFloatingText(tx, ty - 56, `+${TERROR_WARP_WEAK_HP} 🩶`, '#cccccc');
    }
    this.arena.broadcastMasteryCast('echo-bloom-warp');
  }

  private fireBloomBullet(time: number, tx: number, ty: number, owner: 'player' | 'npc'): void {
    if (owner === 'player' && time - this.lastBloomShotAt < BLOOM_SHOT_COOLDOWN_MS) return;
    const list = owner === 'player' ? this.playerBlossoms : this.npcBlossoms;
    const b = list[owner === 'player' ? this.viewIndex : this.npcViewIndex];
    if (!b) return;
    if (owner === 'player') this.lastBloomShotAt = time;

    this.spit(b, tx, ty, time);
    if (owner === 'player') this.arena.broadcastMasteryCast('echo-bloom-shot');
  }

  private spit(b: Blossom, tx: number, ty: number, time: number): void {
    const owner = b.owner;
    const angle = Math.atan2(ty - b.y, tx - b.x);
    this.fx(owner).chirp(b.x, b.y, angle, {
      reach: 22, color: b.kind === 'terror' ? ECHO.terror : ECHO.pale, waves: 2, duration: 240,
    });
    this.bloomBullets.push({
      x: b.x, y: b.y,
      vx: Math.cos(angle) * BLOOM_SHOT_SPEED,
      vy: Math.sin(angle) * BLOOM_SHOT_SPEED,
      damage: b.kind === 'terror' ? TERROR_SHOT_DAMAGE : BLOOM_SHOT_DAMAGE,
      kind: b.kind,
      owner,
      bornAt: time,
    });
  }

  /** 1, or up to `FLOURISH_SIZE` while it flourishes, swelling and settling at the ends. */
  private bloomSize(b: Blossom, time: number): number {
    const left = b.flourishUntil - time;
    if (left <= 0) return 1;
    return 1 + (FLOURISH_SIZE - 1) * Phaser.Math.Clamp(Math.min((FLOURISH_MS - left) / 400, left / 600), 0, 1);
  }

  private updateBloomSeeds(time: number, delta: number): void {
    const dt = delta / 1000;
    const MARGIN = 34;
    const W = this.arena.getSceneWidth();
    const H = this.arena.getSceneHeight();

    for (let i = this.bloomSeeds.length - 1; i >= 0; i--) {
      const s = this.bloomSeeds[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 8) s.trail.shift();

      const enemy = this.foeAt(s.owner, s.x, s.y, 26);
      if (enemy) {
        this.fx(s.owner).ring(enemy.x, enemy.y, 6, 40, ECHO.pale, 360, 18, 6);
        this.plantBlossom('echo', enemy.x, enemy.y, s.owner, enemy);
        this.bloomSeeds.splice(i, 1);
        continue;
      }
      if (s.x <= MARGIN || s.x >= W - MARGIN || s.y <= MARGIN || s.y >= H - MARGIN) {
        const px = Phaser.Math.Clamp(s.x, MARGIN, W - MARGIN);
        const py = Phaser.Math.Clamp(s.y, MARGIN, H - MARGIN);
        // It bites into the wall: dust off the impact, then the bloom unfurls out of it.
        this.fx(s.owner).motes(px, py, 8, {
          speed: 100, angle: Math.atan2(-s.vy, -s.vx), spread: 1.2, size: 2, life: 560, color: ECHO.pale,
        });
        this.fx(s.owner).ring(px, py, 4, 34, ECHO.pale, 420, 18, 6);
        this.plantBlossom('echo', px, py, s.owner, null);
        this.bloomSeeds.splice(i, 1);
        continue;
      }
    }
  }

  /** A seed in flight: a barbed dart with a fading wisp behind it. */
  private drawBloomSeed(g: Phaser.GameObjects.Graphics, s: BloomSeed, t: number): void {
    const col = this.col(s.owner);
    const a = Math.atan2(s.vy, s.vx);
    if (this.isWarden(s.owner)) { drawAmethystDart(g, s.x, s.y, a, 9, 0.95, t, s.trail); return; }
    for (let i = 0; i < s.trail.length; i++) {
      const p = s.trail[i];
      const u = i / s.trail.length;
      echoChirpLayered(g, col, p.x, p.y, a, 3 + u * 4, 0.9, 4 + u * 4,
        ECHO.pale, 0.08 + 0.22 * u, 3, i, false);
    }
    echoChirpLayered(g, col, s.x, s.y, a, 9, 0.66, 10, ECHO.ghost, 0.95, 3, 0);
    g.fillStyle(col(ECHO.white), 0.6 + 0.3 * Math.sin(t * 20));
    g.fillCircle(s.x, s.y, 2.6);
  }

  private updateBlossoms(time: number, delta: number): void {
    for (const owner of ['player', 'npc'] as const) {
      const list = owner === 'player' ? this.playerBlossoms : this.npcBlossoms;
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        if (time >= b.expiresAt) {
          this.fx(owner).motes(b.x, b.y, 10, { speed: 60, size: 2.2, life: 900, color: ECHO.terrorDeep, drift: 24 });
          this.arena.showFloatingText(b.x, b.y - 26, 'Wilted', '#886677');
          this.dropBlossom(list, i, owner);
          continue;
        }
        if (b.host) {
          // A dead host drops the bloom where it stood, weaken and all.
          if (b.host.hp <= 0 || !b.host.active) {
            if (b.weakenApplied) { b.host.outgoingDamageMult /= TERROR_WEAKEN_MULT; b.weakenApplied = false; }
            b.host = null;
            b.onHost = false;
          } else {
            b.x = b.host.x + b.offX;
            b.y = b.host.y + b.offY;
          }
        }
        // The cell runs down while you look through it and fills while you do not.
        if (this.isViewedBlossom(b)) {
          b.charge = Math.max(0, b.charge - delta / BLOOM_CELL_MS);
          if (b.charge === 0) b.flat = true;
        } else {
          b.charge = Math.min(1, b.charge + delta / BLOOM_REFILL_MS);
          if (b.charge >= BLOOM_RELIGHT) b.flat = false;
        }
        if (time < b.flourishUntil && time >= b.nextShotAt) {
          const f = nearest(this.foes(owner), b.x, b.y);
          if (f && Phaser.Math.Distance.Between(b.x, b.y, f.x, f.y) <= FLOURISH_RANGE) {
            b.nextShotAt = time + FLOURISH_SHOT_MS;
            this.spit(b, f.x, f.y, time);
          }
        }
      }
    }
  }

  /**
   * Six (terror: seven) tapered petals swaying around a central eye, opening as the
   * bloom grows in and pulsing a sonar ring once it is fully open.
   */
  private drawBlossom(g: Phaser.GameObjects.Graphics, b: Blossom, time: number, active: boolean): void {
    const tint = this.col(b.owner);
    const terror = b.kind === 'terror';
    const base = terror ? TERROR_BLOOM_COLOR : ECHO_BLOOM_COLOR;
    const deep = terror ? ECHO.terrorDeep : ECHO.dusk;
    const petals = terror ? 7 : 6;
    const age = time - b.bornAt;
    const grow = Phaser.Math.Clamp(age / 420, 0, 1);
    const size = this.bloomSize(b, time);
    const scale = (0.35 + 0.65 * grow) * (active ? 1.18 : 1) * size;
    const life = b.expiresAt === Infinity ? 1 : Phaser.Math.Clamp((b.expiresAt - time) / 1500, 0, 1);
    const alpha = 0.35 + 0.65 * life;

    if (this.isWarden(b.owner)) {
      const look = active
        ? Math.atan2(this.arena.pointer.worldY - b.y, this.arena.pointer.worldX - b.x)
        : null;
      drawAmethystCluster(g, b.x, b.y, scale, alpha, time, b.swaySeed, terror, grow, look);
      if (active) {
        g.lineStyle(2, tint(ECHO.white), 0.5);
        g.strokeCircle(b.x, b.y, 24 * scale);
      }
      return;
    }

    if (size > 1) {
      // In flourish: a crown of longer, paler petals stands up behind the usual ones.
      const k = (size - 1) / (FLOURISH_SIZE - 1);
      for (let i = 0; i < petals; i++) {
        echoChirpLayered(g, tint, b.x, b.y, ((i + 0.5) / petals) * Math.PI * 2 + time / 2400, 25 * scale, 0.32, 13 * scale,
          terror ? ECHO.terrorHi : ECHO.lamp, 0.55 * k * alpha, 3, i, false);
      }
    }

    g.fillStyle(tint(ECHO.voidBlack), 0.4 * alpha);
    g.fillEllipse(b.x, b.y + 11 * scale, 30 * scale, 10 * scale);

    // Petal outline in axis-local coords: fraction along the petal, fraction of its
    // half-width. Traced up one side and back down the other, so the silhouette is a
    // leaf that swells past halfway and tapers to a point.
    const OUTLINE: [number, number][] = [
      [0.14, 0.0], [0.30, 0.55], [0.58, 0.98], [0.84, 0.62], [1.0, 0.0],
      [0.84, -0.62], [0.58, -0.98], [0.30, -0.55],
    ];

    for (let i = 0; i < petals; i++) {
      const sway = Math.sin(time / 420 + b.swaySeed + i * 0.7) * 0.16;
      const a = (i / petals) * Math.PI * 2 + sway;
      // Each petal breathes on its own clock — a bloom that pulses in lockstep reads mechanical.
      const breathe = 1 + 0.07 * Math.sin(time / 330 + b.swaySeed * 2 + i);
      const len = (terror ? 23 : 20) * scale * breathe;
      const wid = (terror ? 6.5 : 9) * scale;
      const cos = Math.cos(a), sin = Math.sin(a);
      const pts = OUTLINE.map(([u, v]) => new Phaser.Geom.Point(
        b.x + cos * len * u - sin * wid * v,
        b.y + sin * len * u + cos * wid * v,
      ));
      g.fillStyle(tint(base), 0.72 * alpha);
      g.fillPoints(pts, true);
      g.lineStyle(1, tint(deep), 0.85 * alpha);
      g.strokePoints(pts, true);
      // Spine highlight — catches the light down the middle of each petal.
      g.lineStyle(1.4, tint(terror ? ECHO.terrorHi : ECHO.ghost), 0.5 * alpha);
      g.lineBetween(
        b.x + cos * len * 0.2, b.y + sin * len * 0.2,
        b.x + cos * len * 0.88, b.y + sin * len * 0.88,
      );
      if (terror) {
        // Barbed tips — a terror bloom is a hooked thing, not a flower.
        const tx = b.x + cos * len, ty = b.y + sin * len;
        g.fillStyle(tint(ECHO.terrorHi), 0.9 * alpha);
        g.fillTriangle(
          tx + cos * 5 * scale, ty + sin * 5 * scale,
          tx - sin * 2.5 * scale, ty + cos * 2.5 * scale,
          tx + sin * 2.5 * scale, ty - cos * 2.5 * scale,
        );
      }
    }

    // Calyx: a ring of short sepals tucked under the petals, hiding where they meet.
    for (let i = 0; i < petals; i++) {
      const a = ((i + 0.5) / petals) * Math.PI * 2 + Math.sin(time / 500 + b.swaySeed) * 0.1;
      const cos = Math.cos(a), sin = Math.sin(a);
      g.fillStyle(tint(deep), 0.85 * alpha);
      g.fillTriangle(
        b.x + cos * 12 * scale, b.y + sin * 12 * scale,
        b.x - sin * 3.5 * scale, b.y + cos * 3.5 * scale,
        b.x + sin * 3.5 * scale, b.y - cos * 3.5 * scale,
      );
    }

    // The eye. It tracks your cursor while you are behind it, and idles otherwise.
    const look = active
      ? Math.atan2(this.arena.pointer.worldY - b.y, this.arena.pointer.worldX - b.x)
      : time / 900 + b.swaySeed;
    eyeGlyph(g, tint, b.x, b.y, Math.sin(time / 700 + b.swaySeed) * 0.25, look, 8 * scale,
      terror ? ECHO.terror : ECHO.slate, 0.95 * alpha, grow);

    if (grow >= 1) {
      // The bloom listens on its own clock — one chirp ring every 1.6 s.
      const ping = (age % 1600) / 1600;
      chirpRing(g, tint, b.x, b.y, 12 + ping * 26, 5 * (1 - ping),
        base, (1 - ping) * 0.45 * alpha, 5, b.swaySeed, 3);
    }
    if (active) {
      // The one you are behind wears a hard rim so it never gets lost among the others.
      g.lineStyle(2, tint(ECHO.white), 0.5);
      g.strokeCircle(b.x, b.y, 24 * scale);
      for (let i = 0; i < 3; i++) {
        const ang = time / 600 + (i / 3) * Math.PI * 2;
        echoChirpLayered(g, tint, b.x, b.y, ang, 27 * scale, 0.3, 6, ECHO.biolumHi, 0.6, 2, 0, false);
      }
    }
  }

  private updateBloomBullets(time: number, delta: number): void {
    const dt = delta / 1000;
    const W = this.arena.getSceneWidth();
    const H = this.arena.getSceneHeight();

    for (let i = this.bloomBullets.length - 1; i >= 0; i--) {
      const p = this.bloomBullets[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const caster = this.fighter(p.owner);
      const enemy = this.foeAt(p.owner, p.x, p.y, 24);
      let done = false;

      const color = p.kind === 'terror' ? TERROR_BLOOM_COLOR : ECHO_BLOOM_COLOR;
      if (enemy) {
        enemy.takeDamage(p.damage);
        this.arena.spawnHitFlash(enemy.x, enemy.y, color);
        this.fx(p.owner).ring(p.x, p.y, 4, 30, color, 300, 18, 6);
        done = true;
      } else if (Phaser.Math.Distance.Between(p.x, p.y, caster.x, caster.y) <= 24) {
        // Shooting yourself feeds the eye instead of hurting you — but only while it is open.
        if (p.owner === 'player' && this.viewing) {
          caster.shieldHp += VIEW_SELF_SHOT_SHIELD;
          this.arena.showFloatingText(caster.x, caster.y - 40, `+${VIEW_SELF_SHOT_SHIELD} 💠`, '#44ccff');
          this.arena.spawnHitFlash(caster.x, caster.y, ECHO.biolum);
          this.pfx.ring(caster.x, caster.y, 30, 6, ECHO.biolum, 380, 18, 7);
          done = true;
        }
      }

      if (done || time - p.bornAt > BLOOM_SHOT_LIFETIME_MS
          || p.x < 0 || p.x > W || p.y < 0 || p.y > H) {
        this.bloomBullets.splice(i, 1);
        continue;
      }
    }
  }

  /** A bloom's spit: a small hard chirp with a tail, red and barbed if it came out of a terror. */
  private drawBloomBullet(g: Phaser.GameObjects.Graphics, p: BloomBullet, t: number): void {
    const tint = this.col(p.owner);
    const terror = p.kind === 'terror';
    const color = terror ? TERROR_BLOOM_COLOR : ECHO_BLOOM_COLOR;
    const a = Math.atan2(p.vy, p.vx);
    if (this.isWarden(p.owner)) { drawAmethystDart(g, p.x, p.y, a, 7, 0.95, t, [], terror); return; }
    for (let i = 2; i >= 1; i--) {
      echoChirpLayered(g, tint, p.x - Math.cos(a) * i * 7, p.y - Math.sin(a) * i * 7, a,
        4 + i * 2, 0.8, 5, color, 0.22 * (3 - i), 3, i, false);
    }
    echoChirpLayered(g, tint, p.x, p.y, a, 7, 0.7, 8, color, 0.95, terror ? 4 : 3, 0);
    g.fillStyle(tint(ECHO.white), 0.7 + 0.25 * Math.sin(t * 22));
    g.fillCircle(p.x, p.y, 2.2);
  }

  /** Close the eye when the bloom, the shield, or you run out. */
  private updateViewing(): void {
    if (!this.viewing) return;
    const player = this.arena.player;
    if (player.hp <= 0 || !player.active) { this.exitViewing('Eye Closed'); return; }
    if (this.playerBlossoms.length === 0) { this.exitViewing('Bloom Lost'); return; }
    if (player.shieldHp <= 0) {
      this.exitViewing('💠 SHIELD BROKEN');
      this.arena.spawnHitFlash(player.x, player.y, 0x44ccff);
      return;
    }
    if (this.viewIndex >= this.playerBlossoms.length) this.viewIndex = 0;
  }

  // ── NPC dispatchers ───────────────────────────────────────────────────────

  /** Online: one of the remote player's lashes or swipes, or their F again. */
  replayHunt(id: string, tx: number, ty: number): void {
    const npc = this.arena.npc, time = this.arena.scene.time.now;
    if (id === 'echo-fold') this.foldWings('npc');
    else if (id === 'echo-claws') { this.sides.npc.clawAt = 0; this.claw('npc', Math.atan2(ty - npc.y, tx - npc.x), time); }
    else if (id === 'echo-whip') { this.sides.npc.whipAt = 0; this.whip('npc', this.arena.player, time); }
  }

  /** Online: the remote echo player planted a bloom (seed or terror). */
  doNpcEchoBloom(tx: number, ty: number): void {
    this.castBloom(tx, ty, 'npc');
  }

  /** Online: the remote echo player spat a bullet out of the bloom they are behind. */
  doNpcBloomShot(tx: number, ty: number): void {
    this.fireBloomBullet(this.arena.scene.time.now, tx, ty, 'npc');
  }

  /** Online: the remote echo player hopped to their next bloom. */
  doNpcBloomCycle(): void {
    if (this.npcBlossoms.length <= 1) return;
    this.npcViewIndex = (this.npcViewIndex + 1) % this.npcBlossoms.length;
  }

  /** Online: the remote echo player warped to a bloom, spending it. Their position syncs itself. */
  doNpcBloomWarp(): void {
    if (this.npcBlossoms.length === 0) return;
    const b = this.npcBlossoms[this.npcViewIndex];
    if (b) this.arena.spawnHitFlash(b.x, b.y, 0x99ffdd);
    this.dropBlossom(this.npcBlossoms, this.npcViewIndex, 'npc');
  }

  doNpcEcholocation(tx: number, ty: number): void {
    this.doEcholocation(tx, ty, 'npc');
  }

  doNpcGuess(tx: number, ty: number): void {
    this.doGuess(tx, ty, 'npc');
  }

  doNpcLantern(tx: number, ty: number): void {
    this.doLantern(tx, ty, 'npc');
  }

  doNpcBatForm(tx: number, ty: number): void {
    this.doBatForm(tx, ty, 'npc');
  }

  doNpcEclipse(tx: number, ty: number): void {
    this.doEclipse(tx, ty, 'npc');
  }
}
