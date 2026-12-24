import { voidFight, voidReach, voidTint } from '../../voidboss/VoidHooks';
import Phaser from 'phaser';
import { splashOf } from '../../entities/Fighter';
import type { DamageOpts, Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import { FONT_DISPLAY } from '../../ui/Theme';
import { getEnhancement } from '../../data/Mastery';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, KitObjective, Owner } from './KitModule';
import { earthElement } from '../earth';
import {
  EARTH, EarthAvatar, EarthColorFn, EarthFx, ErosionAura, StoneShield, drawRegrowBar, drawRushRam, drawScrapPile,
  drawSharpRock, drawShieldRegrow, drawWallPin, stoneChunkLayered,
} from './EarthVisuals';
import { EarthTitan, TitanAttack } from './EarthTitan';

const BOTH: Owner[] = ['player', 'npc'];

export const EARTH_ELEMENT_ID = 'earth';
export const EARTH_ID = { click: 'bash', e: 'shield-strike', r: 'rock-dance', f: 'bull-rush', q: 'earth-titan' } as const;
/** Mastery bindable. */
export const TECTONIC_SHIFT_ID = 'tectonic-shift';

/** What `ArenaScene.registerKits()` lays on top of the shared adapter for this kit. */
export interface EarthExtras {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  addMasteryStat(key: string, amount: number): void;
  npcMasteryBind(slot: string): string | null;
  hasPerk(owner: Owner, perkId: string): boolean;
  /** The ability tray's original abilities (restored after the Titan's cards). */
  playerAbilities(): Array<{ id: string; name: string; description: string; displayKey: string }>;
}

// ── The shield ──────────────────────────────────────────────────────────────
const SHIELD_HP = 75;
const OBSIDIAN_HP = 100;
const BACKUP_HP = 25;
const OBSIDIAN_BACKUP_HP = 35;
const REGROW_MS = 8000;
/** Click+: the backup plate grows back 50% faster. */
const BACKUP_REGROW_MS = REGROW_MS / 1.5;
/** E+ Ouroboros: the plate grows back 50% faster after it was thrown. */
const OUROBOROS = 1 / 1.5;
/** A plate covers this much either side of where it faces. */
const FRONT_ARC = Math.PI / 2;
const SHIELD_DIST = 28;
/** Q+ Salvage spikes. */
const THORNS = 0.35;
const SPIKE_MULT = 1.35;

// ── Click: Bash ─────────────────────────────────────────────────────────────
const CHARGE_MS = 900;

// ── Focuses (data/Focuses.ts) ─────────────────────────────────────────────
/** Rockslide: rocks raised, how fast they spin, and what a launched one bursts for. */
const SLIDE_ROCKS = 7;
const SLIDE_ORBIT = 1.5;
const SLIDE_BURST_R = 84;
const SLIDE_BURST_DMG = 22;
/** Stampede: the rush's pace, its turn, how long it can run, and when it may trample a body again. */
const STAMPEDE_SPEED = 1.25;
const STAMPEDE_TURN = 1.7;
const STAMPEDE_MAX_MS = 9000;
const TRAMPLE_AGAIN_MS = 900;
const STAMPEDE_CHARGE = 0.6;
const BASH_HIT_R = 70;
const BASH_STUN_MS = 700;

// ── E: Shield Strike ────────────────────────────────────────────────────────
const STRIKE_SPEED = 760;
const STRIKE_RANGE = 560;
const STRIKE_R = 30;
const STRIKE_BASE = 12;
const STRIKE_PER_HP = 0.55;
/** Tectonic Shift: the two halves leave in a tight V. */
const STRIKE_V = 0.09;

// ── R: Rock Dance / R+ Last Dance ────────────────────────────────────────────
const ROCKS = 4;
const ORBIT_R = 52;
const ORBIT_SPEED = 2.8;
const LD_ORBIT = 2.2;
const LD_BOOST = 3.3;
const LD_BOOST_MS = 1200;
const ROCK_TOUCH = 8;
const LD_TOUCH = 10;
const ROCK_TOUCH_CD = 500;
const LAUNCH_SPEED = 500;
const LD_LAUNCH_SPEED = 680;
const LAUNCH_DMG = 40;
const BIG_ROCK_MULT = 4;
const LAUNCH_STUN_MS = 3000;
const LAUNCH_LIFE_MS = 1200;
const KNOCK_SPEED = 640;
const KNOCK_MS = 300;
const PIN_MS = 1600;
const PIN_DMG = 12;

// ── F: Bull Rush / F+ Dredge ─────────────────────────────────────────────────
const RUSH_SPEED = 600;
const RUSH_START = 320;
const RUSH_RAMP_MS = 250;
const RUSH_TURN = 1.8;
const RUSH_HIT_R = 40;
const RUSH_DMG = 38;
const RUSH_STUN_MS = 400;
const RUSH_MAX_MS = 4500;
const DREDGE_HOLD = 46;
const DREDGE_PER_PX = 0.05;
const DREDGE_RAMP = 0.00012;
const DREDGE_BURST = 18;
const DREDGE_BURST_PER_PX = 0.04;
const DREDGE_RELEASE_STUN = 600;

// ── Q: Titan / Q+ Salvage ────────────────────────────────────────────────────
const SCRAP_PILES = 3;
const SCRAP_R = 34;
const SCRAP_HEAL = 25;
const SCRAP_LIFE_MS = 25000;

// ── Mastery ──────────────────────────────────────────────────────────────────
const UNBREAKABLE_CAP = 30;
const SHIFT_CD_MS = 1200;
/** Split shields grow back 50% slower. */
const HALF_REGROW_MS = REGROW_MS * 1.5;
/** Each half is held this far round from the aim, and guards this far either side of itself. */
const HALF_OFFSET = 1.1;
const HALF_ARC = 0.8;
const JAB_MS = 170;
const JAB_RANGE = 72;
const JAB_ARC = 0.9;
const JAB_DMG = 6;

interface Pt { x: number; y: number }
type PlateKind = 'main' | 'back' | 'left' | 'right';
interface Plate {
  kind: PlateKind;
  hp: number;
  max: number;
  broken: boolean;
  regrowAt: number;
  regrowMs: number;
  spiked: boolean;
  sprite: StoneShield | null;
  belt: ErosionAura | null;
  label: Phaser.GameObjects.Text | null;
}
interface Dash { until: number; vx: number; vy: number; hit: boolean; shieldDmg: number; stabDmg: number; full: boolean; sx: number; sy: number }
interface Rush {
  ang: number; speed: number; born: number;
  carried: Fighter | null; carriedDist: number; dmgAccum: number;
  lastX: number; lastY: number;
  /** Stampede focus: when each trampled body may be trampled again. */
  trampled: Map<Fighter, number>;
}
interface Landing { sx: number; sy: number; lx: number; ly: number; start: number; end: number }
interface Rock { g: Phaser.GameObjects.Graphics; hitCdUntil: number; sharp: boolean; /** One of Perfect Void's great rocks. */ big?: boolean }
interface Side {
  main: Plate; back: Plate; left: Plate; right: Plate;
  split: boolean; shiftAt: number;
  angle: number;
  netAim: number | null;
  charging: boolean; chargeStart: number; charge: number; chargeGoal: number; pendingCharge: number;
  dash: Dash | null;
  jabbing: boolean; nextJabAt: number; jabSide: 1 | -1;
  rocks: Rock[]; orbit: number; boostUntil: number;
  rush: Rush | null; dredgeHold: boolean;
  titan: EarthTitan | null; piloting: boolean; titanLive: boolean; preHp: number; landing: Landing | null;
  /** Subterfuge's Dark Treachery borrowed the Titan: it pilots itself and drops no scrap. */
  foreign: boolean;
  /** The plates have been filled to their (perk-dependent) max for this match. */
  inited: boolean;
  ptrWasDown: boolean;
  lastSync: string; lastSyncAt: number; lastAimSent: number; lastAimAt: number;
}
interface Launched { owner: Owner; g: Phaser.GameObjects.Graphics; x: number; y: number; vx: number; vy: number; born: number; sharp: boolean; big?: boolean; trail: number }
interface Thrown { owner: Owner; sprite: StoneShield; x: number; y: number; vx: number; vy: number; dist: number; dmg: number; spin: number; spiked: boolean }
interface Shove { by: Owner; vx: number; vy: number; until: number; relayed: boolean }
interface Pin { by: Owner; until: number; x: number; y: number; wallAng: number; relayed: boolean }
interface Pile { id: number; owner: Owner; x: number; y: number; seed: number; until: number }
interface QuakeWave { owner: Owner; g: Phaser.GameObjects.Graphics; vx: number; vy: number; until: number }

function plate(kind: PlateKind, max: number): Plate {
  return { kind, hp: max, max, broken: false, regrowAt: 0, regrowMs: REGROW_MS, spiked: false, sprite: null, belt: null, label: null };
}
function makeSide(): Side {
  return {
    main: plate('main', SHIELD_HP), back: plate('back', BACKUP_HP), left: plate('left', SHIELD_HP / 2), right: plate('right', SHIELD_HP / 2),
    split: false, shiftAt: -99999, angle: 0, netAim: null,
    charging: false, chargeStart: 0, charge: 0, chargeGoal: 0, pendingCharge: 0,
    dash: null, jabbing: false, nextJabAt: 0, jabSide: 1,
    rocks: [], orbit: 0, boostUntil: 0, rush: null, dredgeHold: false,
    titan: null, piloting: false, titanLive: false, preHp: 0, landing: null, foreign: false, inited: false,
    ptrWasDown: false, lastSync: '', lastSyncAt: -99999, lastAimSent: 99, lastAimAt: -99999,
  };
}

const PLAQUE_TEXT: Phaser.Types.GameObjects.Text.TextStyle = {
  fontSize: '10px', fontFamily: FONT_DISPLAY, stroke: '#1c1409', strokeThickness: 3,
};

const TITAN_CARDS: Array<[string, string]> = [
  ['[Click] Titan Smash', 'Hand slam: 22 dmg, 3 rocks fall'],
  ['[E] Titan Tremor', 'Rift splits arena: 15 dmg/1s'],
  ['[R] Landslide', 'Earth wall pins to the wall'],
  ['[F] Magma Breath', '5s beam + molten ground'],
  ['[Q] Eruption', 'End it: 20 blasts'],
];
const TITAN_KEYS: Record<string, Exclude<TitanAttack, 'erupt'> | 'erupt'> = {
  [EARTH_ID.click]: 'smash', [EARTH_ID.e]: 'tremor', [EARTH_ID.r]: 'slide', [EARTH_ID.f]: 'breath', [EARTH_ID.q]: 'erupt',
};

/**
 * Earth (element id `earth`) — reworked 2026-12-20 onto the kit registry. Repair, Quake, Biome
 * Builder, Shield Splinter, Lava Rocks, Tectonic Quake, Symbiosis and Dust Screen are gone.
 *
 * - The shield (passive): a standing plate facing your aim with its own HP (75; Obsidian 100).
 *   It guards the half of the circle you face. Broken or thrown, it grows back over 8s — the
 *   stones rise out of the floor into its outline and a bar fills where its HP plaque was.
 *   Click+ (Backup Shield): a short grey 25 HP plate on your back; it grows back 50% faster and,
 *   while the main plate is down, swings round to the front. Erosion (divine perk) turns the
 *   plates into one all-round belt carrying both.
 * - Click, Bash: hold to charge, release to dash. A rock in front of the plate is launched instead.
 * - E, Shield Strike: throw the plate. Damage grows with its HP; in the air it smashes enemy
 *   shots. E+ (Ouroboros): a thrown plate grows back 50% faster.
 * - R, Rock Dance: four rocks orbit you; Bash one to launch it. R+ (Last Dance): sharp grey
 *   rocks, a much faster orbit that spins faster still after a Click; launched rocks knock the
 *   target back, pinning them for a moment if that drives them into a wall.
 * - F, Bull Rush: a skidding charge that turns wide and only stops on an enemy or a wall. F+
 *   (Dredge): hold F to hold a hand out — a foe you hit is scooped up and carried, hurt more the
 *   further they go, and slammed into the wall that ends the rush.
 * - Q, Titan: the old Titan Form (see EarthTitan). Q+ (Salvage): the titan falls into scrap piles;
 *   walking over one heals the plate 25 (past its max) and spikes it — thorns, and Bash and
 *   Strike hit harder — until that plate breaks or is thrown.
 * - Mastery: Unbreakable (passive: immovable, immune to slows and stuns, no hit over 30) and
 *   Tectonic Shift (bindable: the plate splits into one half per hand, Click becomes a held flurry
 *   of strikes, E throws both in a tight V; your front is open, and split halves regrow 50% slower).
 *
 * Online: the owner's sim decides every hit and owns the plates (the absorber runs on the
 * victim's own sim). Relays, all `ert-`: `am` aim, `bc` bash charge, `rl` rock launch, `sh`
 * plate state, `kb` / `st` a shove or stun on the receiver, `dg` carried by a Dredge, `dh` hand
 * out, `re` rush over, `sp` shift toggle, `jb` a strike, `tk` / `te` titan key / end, `sd` / `su`
 * scrap dropped / picked up.
 */
export class EarthKit implements KitModule {
  readonly id = EARTH_ELEMENT_ID;
  private api: KitArenaApi & EarthExtras;
  private avatars: Record<Owner, BaseAvatar | null> = { player: null, npc: null };
  private fxBy: Record<Owner, EarthFx | null> = { player: null, npc: null };
  private groundG: Phaser.GameObjects.Graphics | null = null;
  private bodyG: Phaser.GameObjects.Graphics | null = null;
  private plaqueG: Phaser.GameObjects.Graphics | null = null;
  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private launched: Launched[] = [];
  private thrown: Thrown[] = [];
  private shoves = new Map<Fighter, Shove>();
  private pins = new Map<Fighter, Pin>();
  /** Fighters a Dredge is carrying (the receiving sim's copy of a remote's carry). */
  private carriedBy = new Map<Fighter, Owner>();
  private piles: Pile[] = [];
  private pileSeq = 0;
  private waves: QuakeWave[] = [];
  /** Fighters whose Unbreakable flags we wrote, so they can be put back. */
  private unbreakable = new Set<Fighter>();
  /** Fighters carrying our shield absorber. */
  private absorbing = new Set<Fighter>();
  private thornDepth = 0;
  private cardsSwapped = false;
  private t = 0;

  constructor(api: KitArenaApi & EarthExtras) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private other(owner: Owner): Owner { return owner === 'player' ? 'npc' : 'player'; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private body(f: Fighter): Phaser.Physics.Arcade.Body | null { return f.body as Phaser.Physics.Arcade.Body | null; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private ma(a: number): number { return Math.PI - a; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): EarthColorFn { return (base) => this.api.color(owner, base); }
  /** Against Perfect Void the plates run purple. */
  private shieldCol(owner: Owner): EarthColorFn { const c = this.col(owner); return voidFight ? voidTint(c) : c; }
  private up(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }
  private isReplica(owner: Owner): boolean { return owner === 'npc' && this.online; }

  isEarth(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === EARTH_ELEMENT_ID : this.api.npcElementId === EARTH_ELEMENT_ID;
  }

  /** This sim decides `owner`'s hits: always our own; the npc's only when it is a local bot. */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private fx(owner: Owner): EarthFx {
    let fx = this.fxBy[owner];
    if (!fx) { fx = new EarthFx(this.api.scene, this.col(owner)); this.fxBy[owner] = fx; }
    return fx;
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private shake(owner: Owner, ms: number, k: number): void {
    if (owner === 'player' || !this.api.isInvasion) this.api.scene.cameras.main.shake(ms, k);
  }

  private record(owner: Owner, key: string, n = 1): void {
    if (owner === 'player' && this.isEarth('player')) this.api.addMasteryStat(key, n);
  }

  private masteryFor(owner: Owner): boolean {
    return this.isEarth(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn());
  }

  /** The slot Tectonic Shift is bound over for this owner, or null. */
  shiftSlot(owner: Owner): string | null {
    if (!this.masteryFor(owner)) return null;
    for (const s of ['r', 'f', 'q']) {
      const b = owner === 'player' ? this.api.masteryBind(s) : this.api.npcMasteryBind(s);
      if (b === TECTONIC_SHIFT_ID) return s;
    }
    return null;
  }

  private nearest(list: Fighter[], x: number, y: number, max = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = max;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  /** Where `owner` is aiming: the cursor, the bot's target, or a remote's relayed aim. */
  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const s = this.side(owner);
    if (this.isReplica(owner) && s.netAim !== null) return { x: f.x + Math.cos(s.netAim) * 100, y: f.y + Math.sin(s.netAim) * 100 };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  /** Every hit an Earth's own sim decides. Spikes add their share to the shield's blows. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(base)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe, dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  /** A stun. A remote's body is stunned by its own sim, so it is relayed there. */
  private stun(by: Owner, t: Fighter, ms: number): void {
    if (t.unstoppable || ms <= 0) return;
    if (t.netGhost) { if (this.simulates(by)) this.send(`ert-st:${Math.round(ms)}`); return; }
    t.stunnedUntil = Math.max(t.stunnedUntil, Date.now() + ms);
    t.applyDisarm(ms);
    if (t !== this.api.player) t.earthStunnedUntil = Math.max(t.earthStunnedUntil, this.now + ms);
  }

  private immovable(t: Fighter): boolean { return t.knockbackImmune || t.unstoppable; }

  /** A wall `x, y` is pressed against while moving along `ang`: the wall's outward angle, or null. */
  private wallAt(x: number, y: number, ang: number, margin: number): number | null {
    const b = this.api.bounds;
    const c = Math.cos(ang), s = Math.sin(ang);
    if (x - b.left <= margin && c < -0.15) return Math.PI;
    if (b.right - x <= margin && c > 0.15) return 0;
    if (y - b.top <= margin && s < -0.15) return -Math.PI / 2;
    if (b.bottom - y <= margin && s > 0.15) return Math.PI / 2;
    return null;
  }

  private shots(): Projectile[] { return this.api.projectiles.getChildren() as Projectile[]; }
  /** A shot fired at `owner`'s side. */
  private isFoeShot(owner: Owner, p: Projectile): boolean {
    return p.active && !p.isHeal && (owner === 'player' ? !p.isFromPlayer : p.isFromPlayer);
  }
  private spend(p: Projectile): void {
    p.setActive(false).setVisible(false);
    (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
  }

  // ── The shield ─────────────────────────────────────────────────────────────

  private erosion(owner: Owner): boolean { return this.api.hasPerk(owner, 'erosion'); }

  /** The main plate's full HP (Obsidian thickens it); under Erosion the belt carries the backup too. */
  private mainMax(owner: Owner): number {
    const base = Math.round((this.api.hasPerk(owner, 'obsidian') ? OBSIDIAN_HP : SHIELD_HP) * this.plateHpMult(owner));
    return this.erosion(owner) && this.up(owner, 'click') ? base + this.backMax(owner) : base;
  }
  private backMax(owner: Owner): number {
    return Math.round((this.api.hasPerk(owner, 'obsidian') ? OBSIDIAN_BACKUP_HP : BACKUP_HP) * this.plateHpMult(owner));
  }
  private plateHpMult(owner: Owner): number {
    return this.api.hasFocus(owner, 'earth-bulwark') ? 1.6 : this.api.hasFocus(owner, 'earth-rockslide') ? 0.55 : 1;
  }
  private regrowMult(owner: Owner): number {
    return this.api.hasFocus(owner, 'earth-bulwark') ? 0.6 : this.api.hasFocus(owner, 'earth-stampede') ? 1.6 : 1;
  }
  private chargeMs(owner: Owner): number {
    return CHARGE_MS * (this.api.hasFocus(owner, 'earth-stampede') ? STAMPEDE_CHARGE : 1);
  }
  private hasBack(owner: Owner): boolean { return this.up(owner, 'click') && !this.erosion(owner); }

  private plates(owner: Owner): Plate[] {
    const s = this.side(owner);
    return [s.main, s.back, s.left, s.right];
  }

  /** The plates standing in front of the fighter right now, in the order they take hits. */
  private livePlates(owner: Owner): Plate[] {
    const s = this.side(owner);
    const out: Plate[] = [];
    if (s.split) { if (!s.left.broken) out.push(s.left); if (!s.right.broken) out.push(s.right); }
    else if (!s.main.broken) out.push(s.main);
    if (this.hasBack(owner) && !s.back.broken) out.push(s.back);
    return out;
  }

  /** Where a plate sits round its owner, as an angle. The backup swings to the front while the main is down. */
  private plateAngle(owner: Owner, p: Plate): number {
    const s = this.side(owner);
    switch (p.kind) {
      case 'main': return s.angle;
      case 'left': return s.angle - HALF_OFFSET;
      case 'right': return s.angle + HALF_OFFSET;
      case 'back': return this.backFront(owner) ? s.angle : s.angle + Math.PI;
    }
  }
  private backFront(owner: Owner): boolean {
    const s = this.side(owner);
    return s.split ? s.left.broken && s.right.broken : s.main.broken;
  }
  private plateArc(p: Plate): number { return p.kind === 'left' || p.kind === 'right' ? HALF_ARC : FRONT_ARC; }

  /** The main plate's HP, for the bot and for Bash. */
  shieldHp(owner: Owner): number {
    const s = this.side(owner);
    if (s.split) return (s.left.broken ? 0 : s.left.hp) + (s.right.broken ? 0 : s.right.hp);
    return s.main.broken ? 0 : s.main.hp;
  }
  /** Perfect Void: a hit on somebody standing in your forcefield. Returns what the shield did not stop. */
  guardAlly(n: number): number { return this.absorb('player', n, undefined); }
  shieldFull(): number { return Math.max(1, this.side('player').main.max); }
  /** Perfect Void: one of the great rocks he drops, up off the floor and into the dance. */
  takeBigRock(x: number, y: number): boolean {
    const s = this.side('player');
    if (!this.isEarth('player') || s.piloting || !this.alive(this.api.player) || s.rocks.filter((r) => r.big).length >= 2) return false;
    const g = this.api.scene.add.graphics().setDepth(8);
    EarthFx.drawRock(g, voidTint(this.col('player')), 21, Math.random(), false);
    g.setPosition(x, y);
    s.rocks.push({ g, hitCdUntil: 0, sharp: false, big: true });
    this.fx('player').debris(x, y, 12, { speed: 170, size: 4, life: 520, fall: 120, depth: 7 });
    this.sfx('player', 'stone-rise', x, 1, 0.7);
    return true;
  }
  private frontUp(owner: Owner): boolean { return this.shieldHp(owner) > 0; }
  private spikedFront(owner: Owner): boolean {
    const s = this.side(owner);
    return s.split ? (!s.left.broken && s.left.spiked) || (!s.right.broken && s.right.spiked) : !s.main.broken && s.main.spiked;
  }

  private breakPlate(owner: Owner, p: Plate, ms: number, shatter: boolean): void {
    p.broken = true;
    p.hp = 0;
    p.spiked = false;
    p.regrowMs = ms;
    p.regrowAt = this.now + ms;
    if (shatter) {
      const fx = this.fx(owner);
      if (p.sprite) p.sprite.shatter(fx);
      if (p.belt) p.belt.shatter(fx);
      const f = this.fighter(owner);
      this.sfx(owner, 'shield-break', f.x, 0.8, 0.6);
      if (p.kind !== 'back') this.shake(owner, 200, 0.01);
    }
    p.sprite?.destroy(); p.sprite = null;
    p.belt?.destroy(); p.belt = null;
  }

  private regrowPlate(owner: Owner, p: Plate): void {
    p.broken = false;
    p.hp = p.max;
    p.regrowAt = 0;
    const f = this.fighter(owner);
    const a = this.plateAngle(owner, p);
    const fx = this.fx(owner);
    fx.pillar(f.x + Math.cos(a) * SHIELD_DIST, f.y + Math.sin(a) * SHIELD_DIST, 12, 26, 8);
    fx.ring(f.x, f.y, 10, 42, p.kind === 'back' ? EARTH.chrome : EARTH.dust, 320, 3, 6);
    this.sfx(owner, 'stone-rise', f.x, p.kind === 'main' ? 1.1 : 1.4, 0.45);
  }

  /** Per frame: maxima, regrowth, and the absorber on the body. */
  private tickShields(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.main.max = this.mainMax(owner);
    s.left.max = s.right.max = Math.round(s.main.max / 2);
    s.back.max = this.backMax(owner);
    if (!s.inited && this.isEarth(owner)) {
      s.inited = true;
      for (const p of this.plates(owner)) p.hp = p.max;
    }
    // A replica's plates arrive over the wire.
    if (!this.isReplica(owner)) {
      for (const p of this.plates(owner)) {
        if (p.broken && p.regrowAt > 0 && this.now >= p.regrowAt) this.regrowPlate(owner, p);
      }
    }
    const want = this.isEarth(owner) && !s.piloting && !f.netGhost;
    if (want) {
      f.earthShieldAbsorb = (amount, opts) => this.absorb(owner, amount, opts);
      this.absorbing.add(f);
    } else if (this.absorbing.has(f)) {
      f.earthShieldAbsorb = null;
      this.absorbing.delete(f);
    }
  }

  /** Which way a hit came from: the source if the hit says, else the nearest shot or foe. */
  private hitFrom(owner: Owner, opts?: DamageOpts): number | null {
    const f = this.fighter(owner);
    if (opts?.sourceX !== undefined && opts.sourceY !== undefined) {
      if (Math.hypot(opts.sourceX - f.x, opts.sourceY - f.y) > 2) return Math.atan2(opts.sourceY - f.y, opts.sourceX - f.x);
    }
    const src = opts?.source as { x?: number; y?: number } | undefined;
    if (src && typeof src.x === 'number' && typeof src.y === 'number' && src !== f) return Math.atan2(src.y - f.y, src.x - f.x);
    let best: Projectile | null = null, bd = 70;
    for (const p of this.shots()) {
      if (!this.isFoeShot(owner, p)) continue;
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (best) {
      const v = (best.body as Phaser.Physics.Arcade.Body | null)?.velocity;
      const bx = best.x - (v?.x ?? 0) * 0.1, by = best.y - (v?.y ?? 0) * 0.1;
      return Math.atan2(by - f.y, bx - f.x);
    }
    const foes = owner === 'player' ? this.api.enemies : [this.api.player];
    const n = this.nearest(foes.filter((e) => this.alive(e)), f.x, f.y);
    return n ? Math.atan2(n.y - f.y, n.x - f.x) : null;
  }

  /** The plates' share of a hit. Returns what still gets through. */
  private absorb(owner: Owner, amount: number, opts?: DamageOpts): number {
    const s = this.side(owner);
    if (s.piloting || amount <= 0) return amount;
    const live = this.livePlates(owner);
    if (live.length === 0) return amount;
    let p: Plate | null = null;
    if (this.erosion(owner)) {
      // The belt covers every side.
      p = live[0];
    } else {
      const from = this.hitFrom(owner, opts);
      if (from === null) p = live[0];
      else {
        let bestDiff = Infinity;
        for (const c of live) {
          const diff = Math.abs(Phaser.Math.Angle.Wrap(from - this.plateAngle(owner, c)));
          if (diff <= this.plateArc(c) && diff < bestDiff) { bestDiff = diff; p = c; }
        }
      }
    }
    if (!p) return amount;
    const blocked = Math.min(amount, p.hp);
    p.hp -= blocked;
    const f = this.fighter(owner);
    Sfx.playAt('shield-absorb', f.x, { rate: 0.8, volume: 0.6 });
    if (owner === 'player') this.record(owner, 'shieldBlocked', blocked);
    // Q+ Salvage spikes, or the Bulwark focus on any plate: the attacker gets a share of the hit back.
    const src = opts?.source as Fighter | undefined;
    if ((p.spiked || this.api.hasFocus(owner, 'earth-bulwark')) && blocked > 0 && this.thornDepth === 0 && src && src !== f && (src as Fighter).takeDamage) {
      this.thornDepth++;
      try { this.hurt(owner, src, blocked * THORNS, f.x, f.y); } finally { this.thornDepth--; }
    }
    if (p.hp <= 0) {
      const ms = p.kind === 'back' ? BACKUP_REGROW_MS : p.kind === 'main' ? REGROW_MS : HALF_REGROW_MS;
      this.breakPlate(owner, p, ms * this.regrowMult(owner), true);
    }
    return amount - blocked;
  }

  /** Relay the plates whenever they change (the owner's sim is the only one that hurts them). */
  private syncShields(): void {
    if (!this.online || !this.isEarth('player')) return;
    const s = this.side('player');
    // A growing plate is sent to the half second, so the message only changes twice a second.
    const enc = (p: Plate) => `${p.broken ? -Math.max(500, Math.ceil((p.regrowAt - this.now) / 500) * 500) : Math.round(p.hp)}${p.spiked ? 's' : ''}`;
    const msg = `ert-sh:${enc(s.main)}:${enc(s.back)}:${enc(s.left)}:${enc(s.right)}:${s.split ? 1 : 0}`;
    if (msg === s.lastSync && this.now - s.lastSyncAt < 2000) return;
    if (this.now - s.lastSyncAt < 120) return;
    s.lastSync = msg;
    s.lastSyncAt = this.now;
    this.send(msg);
  }

  // ── Click: Bash ────────────────────────────────────────────────────────────

  /** A rock in front of the plate — the Click launches it instead of dashing. */
  private rockInFront(owner: Owner, ang: number): number {
    const s = this.side(owner);
    const f = this.fighter(owner);
    for (let i = s.rocks.length - 1; i >= 0; i--) {
      const r = s.rocks[i].g;
      const ra = Math.atan2(r.y - f.y, r.x - f.x);
      if (Math.abs(Phaser.Math.Angle.Wrap(ra - ang)) <= Math.PI / 4) return i;
    }
    return -1;
  }

  private launchRock(owner: Owner, idx: number, ang: number): void {
    const s = this.side(owner);
    const rock = s.rocks[idx];
    if (!rock) return;
    s.rocks.splice(idx, 1);
    const speed = rock.sharp ? LD_LAUNCH_SPEED : LAUNCH_SPEED;
    this.launched.push({
      owner, g: rock.g, x: rock.g.x, y: rock.g.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      born: this.now, sharp: rock.sharp, big: rock.big, trail: 0,
    });
    s.boostUntil = this.now + LD_BOOST_MS;
    this.fx(owner).muzzleRubble(rock.g.x, rock.g.y, ang, 1, 8, false);
    this.avatars[owner]?.play('punch', ang);
    this.sfx(owner, 'rock-throw', rock.g.x, rock.sharp ? 1.3 : 1, 0.6);
  }

  /** Called from the cast; the charge was set by the hold (or relayed). */
  doBash(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.piloting) return;
    const ratio = Phaser.Math.Clamp(s.pendingCharge, 0, 1);
    s.pendingCharge = 0;
    s.charging = false;
    s.charge = 0;
    const a = Math.atan2(ty - f.y, tx - f.x);
    const speed = 550 + 250 * ratio;
    const ms = 200 + 120 * ratio;
    s.dash = {
      until: this.now + ms, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, hit: false,
      shieldDmg: Math.round(30 + 15 * ratio), stabDmg: Math.round(15 + 15 * ratio), full: ratio >= 0.95, sx: f.x, sy: f.y,
    };
    s.boostUntil = this.now + LD_BOOST_MS;
    if (owner === 'player') f.chargeRatio = 0;
    this.avatars[owner]?.play('dash', a);
    this.fx(owner).debris(f.x, f.y, 5 + Math.round(ratio * 6), {
      angle: a + Math.PI, spread: 0.8, speed: 130 + ratio * 130, size: 3.4, life: 480, fall: 90, depth: 6,
    });
    if (ratio >= 0.95) this.fx(owner).ring(f.x, f.y, 10, 56, EARTH.gold, 340, 4, 6);
  }

  private tickDash(owner: Owner): void {
    const s = this.side(owner);
    const d = s.dash;
    if (!d) return;
    const f = this.fighter(owner);
    if (!this.alive(f) || this.now >= d.until) {
      s.dash = null;
      if (f.active && !f.netGhost) this.body(f)?.setVelocity(0, 0);
      if (f.active) this.fx(owner).furrow(d.sx, d.sy, f.x, f.y);
      return;
    }
    if (owner === 'npc' && !f.netGhost) this.body(f)?.setVelocity(d.vx, d.vy);
    if (d.hit) return;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - f.x, t.y - f.y) > BASH_HIT_R) continue;
      d.hit = true;
      const shielded = this.frontUp(owner);
      const spike = this.spikedFront(owner) ? SPIKE_MULT : 1;
      this.hurt(owner, t, (shielded ? d.shieldDmg : d.stabDmg) * spike, f.x, f.y);
      const ang = Math.atan2(t.y - f.y, t.x - f.x);
      const power = d.full ? 1 : 0.55;
      const fx = this.fx(owner);
      fx.impact(t.x, t.y, (shielded ? 62 : 44) * (0.7 + power * 0.5), { shards: shielded ? 10 : 6, dust: 2, crater: false, depth: 7 });
      fx.debris(t.x, t.y, shielded ? 8 : 5, { angle: ang, spread: 0.8, speed: 260 * power, size: 4, life: 560, fall: 130, depth: 7 });
      this.shake(owner, 140 + power * 110, 0.006 + power * 0.006);
      this.sfx(owner, 'stone-slam', t.x, 1.2, 0.7);
      if (d.full) {
        this.stun(owner, t, BASH_STUN_MS);
        this.record(owner, 'bashStuns');
        fx.pillar(t.x, t.y, 16, 40, 7);
        fx.ring(t.x, t.y, 12, 92, EARTH.gold, 420, 5, 7);
      }
      break;
    }
  }

  /** The bot's wind-up: it holds the charge for a while, then lets go. */
  private tickNpcCharge(): void {
    const s = this.side('npc');
    if (!s.charging || this.isReplica('npc')) return;
    const n = this.api.npc;
    s.charge = Phaser.Math.Clamp((this.now - s.chargeStart) / this.chargeMs('npc'), 0, 1);
    this.avatars.npc?.setHold('brace', s.angle);
    if (this.now - s.chargeStart < s.chargeGoal) return;
    s.charging = false;
    this.avatars.npc?.setHold(null);
    const p = this.aimPoint('npc');
    s.pendingCharge = s.charge;
    if (!n.castAbility(EARTH_ID.click, this.api.buildNpcContext(p.x, p.y))) s.pendingCharge = 0;
  }

  // ── Tectonic Shift (mastery): the strikes ──────────────────────────────────

  private tickJabs(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.split || s.piloting || !this.alive(f)) return;
    // The bot jabs whenever a foe is inside reach; a replica's jabs come over the wire.
    if (owner === 'npc' && !this.isReplica(owner)) {
      const tg = this.nearest(this.targetsOf('npc'), f.x, f.y, JAB_RANGE + 30);
      s.jabbing = !!tg;
    }
    if (!s.jabbing || this.now < s.nextJabAt || this.isReplica(owner)) return;
    if (Date.now() < f.disarmedUntil) return;
    s.nextJabAt = this.now + JAB_MS;
    s.jabSide = s.jabSide > 0 ? -1 : 1;
    this.jab(owner, s.jabSide);
    if (owner === 'player') this.send(`ert-jb:${s.jabSide}`);
  }

  private jab(owner: Owner, sideSign: 1 | -1): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const half = sideSign < 0 ? s.left : s.right;
    const a = s.angle;
    const spike = !half.broken && half.spiked ? SPIKE_MULT : 1;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d > JAB_RANGE + this.bodyR(t)) continue;
      if (Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(t.y - f.y, t.x - f.x) - a)) > JAB_ARC) continue;
      this.hurt(owner, t, JAB_DMG * spike, f.x, f.y);
    }
    const hx = f.x + Math.cos(a + sideSign * 0.35) * 46, hy = f.y + Math.sin(a + sideSign * 0.35) * 46;
    this.fx(owner).grit(hx, hy, 3, { angle: a, spread: 0.6, speed: 120, size: 2.4, life: 300, fall: 40, depth: 8 });
    this.avatars[owner]?.play('punch', a + sideSign * 0.25, 150);
    this.sfx(owner, 'stone-slam', hx, 1.7 + Math.random() * 0.2, 0.25);
  }

  private toggleShift(owner: Owner): void {
    const s = this.side(owner);
    if (this.now - s.shiftAt < SHIFT_CD_MS || s.piloting) return;
    s.shiftAt = this.now;
    s.charging = false;
    const f = this.fighter(owner);
    if (!s.split) {
      const m = s.main;
      for (const h of [s.left, s.right]) {
        h.max = Math.round(m.max / 2);
        h.spiked = m.spiked;
        if (m.broken) {
          h.broken = true; h.hp = 0;
          h.regrowMs = HALF_REGROW_MS * this.regrowMult(owner);
          h.regrowAt = this.now + Math.max(500, (m.regrowAt - this.now) * 1.5);
        } else {
          h.broken = false; h.hp = m.hp / 2; h.regrowAt = 0;
        }
      }
      m.sprite?.destroy(); m.sprite = null;
      m.belt?.destroy(); m.belt = null;
      s.split = true;
      this.fx(owner).shatter(f.x + Math.cos(s.angle) * SHIELD_DIST, f.y + Math.sin(s.angle) * SHIELD_DIST, s.angle, EARTH.rock, 6, 8);
      this.avatars[owner]?.play('flex', s.angle);
      this.sfx(owner, 'stone-slam', f.x, 0.9, 0.5);
    } else {
      const m = s.main;
      const live = [s.left, s.right].filter((h) => !h.broken);
      if (live.length > 0) {
        m.broken = false; m.regrowAt = 0;
        m.hp = live.reduce((n, h) => n + h.hp, 0);
        m.spiked = live.some((h) => h.spiked);
      } else {
        const soonest = Math.min(s.left.regrowAt, s.right.regrowAt);
        m.broken = true; m.hp = 0; m.spiked = false;
        m.regrowMs = REGROW_MS * this.regrowMult(owner);
        m.regrowAt = this.now + Math.max(500, Math.min(m.regrowMs, soonest - this.now));
      }
      for (const h of [s.left, s.right]) { h.sprite?.destroy(); h.sprite = null; h.broken = false; h.regrowAt = 0; }
      s.split = false;
      s.jabbing = false;
      this.fx(owner).ring(f.x, f.y, 34, 12, EARTH.dust, 300, 4, 8);
      this.avatars[owner]?.play('clap', s.angle);
      this.sfx(owner, 'stone-rise', f.x, 1, 0.5);
    }
    if (owner === 'player') this.send(`ert-sp:${s.split ? 1 : 0}`);
  }

  // ── E: Shield Strike ───────────────────────────────────────────────────────

  canStrike(owner: Owner): boolean {
    const s = this.side(owner);
    return !s.piloting && this.frontUp(owner);
  }

  doStrike(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || !this.canStrike(owner)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const ouro = this.up(owner, 'e') ? OUROBOROS : 1;
    const throwPlate = (p: Plate, a: number): void => {
      if (p.broken || p.hp <= 0) return;
      const spike = p.spiked ? SPIKE_MULT : 1;
      const dmg = (STRIKE_BASE + p.hp * STRIKE_PER_HP) * spike;
      const scale = p.kind === 'main' ? 1 : 0.72;
      // The plate that was on the arm is the one that flies.
      const sprite = p.sprite ?? new StoneShield(this.api.scene, this.shieldCol(owner), { depth: 8, scale, spiked: p.spiked });
      p.sprite = null;
      const sx = f.x + Math.cos(a) * SHIELD_DIST, sy = f.y + Math.sin(a) * SHIELD_DIST;
      this.thrown.push({
        owner, sprite, x: sx, y: sy, vx: Math.cos(a) * STRIKE_SPEED, vy: Math.sin(a) * STRIKE_SPEED,
        dist: 0, dmg, spin: (Math.random() < 0.5 ? -1 : 1) * 14, spiked: p.spiked,
      });
      const base = p.kind === 'main' ? REGROW_MS : HALF_REGROW_MS;
      this.breakPlate(owner, p, base * ouro * this.regrowMult(owner), false);
    };
    if (s.split) {
      throwPlate(s.left, ang - STRIKE_V);
      throwPlate(s.right, ang + STRIKE_V);
    } else {
      throwPlate(s.main, ang);
    }
    this.avatars[owner]?.play('punch', ang);
    this.fx(owner).muzzleRubble(f.x + Math.cos(ang) * 30, f.y + Math.sin(ang) * 30, ang, 1.1, 8, false);
    this.sfx(owner, 'rock-throw', f.x, 0.75, 0.7);
  }

  private tickThrown(dt: number): void {
    for (let i = this.thrown.length - 1; i >= 0; i--) {
      const th = this.thrown[i];
      const step = Math.hypot(th.vx, th.vy) * dt;
      th.x += th.vx * dt; th.y += th.vy * dt; th.dist += step;
      const ang = Math.atan2(th.vy, th.vx);
      th.sprite.setPose(th.x, th.y, ang + this.t * th.spin);
      th.sprite.update(dt * 1000);
      // Shots it passes through are smashed out of the air.
      for (const p of this.shots()) {
        if (!this.isFoeShot(th.owner, p)) continue;
        if (Math.hypot(p.x - th.x, p.y - th.y) > STRIKE_R) continue;
        this.spend(p);
        this.fx(th.owner).grit(p.x, p.y, 4, { speed: 120, size: 2.2, life: 320, fall: 50, depth: 8 });
        Sfx.playAt('shield-block', p.x, { rate: 1.2, volume: 0.35 });
      }
      let done = false;
      for (const t of this.targetsOf(th.owner)) {
        if (Math.hypot(t.x - th.x, t.y - th.y) > STRIKE_R + this.bodyR(t)) continue;
        const was = this.alive(t);
        this.hurt(th.owner, t, th.dmg, th.x, th.y);
        if (was && t.hp <= 0) this.record(th.owner, 'strikeKills');
        this.shake(th.owner, 200, 0.012);
        done = true;
        break;
      }
      const b = this.api.bounds;
      const out = th.x < b.left + 10 || th.x > b.right - 10 || th.y < b.top + 10 || th.y > b.bottom - 10;
      if (done || out || th.dist >= STRIKE_RANGE) {
        const fx = this.fx(th.owner);
        th.sprite.shatter(fx);
        fx.impact(th.x, th.y, done ? 70 : 44, { shards: done ? 10 : 6, dust: 2, crater: false, depth: 7, duration: 360 });
        this.sfx(th.owner, done ? 'stone-slam' : 'shield-break', th.x, 1, 0.6);
        th.sprite.destroy();
        this.thrown.splice(i, 1);
      }
    }
  }

  // ── R: Rock Dance ──────────────────────────────────────────────────────────

  doRocks(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const sharp = this.up(owner, 'r');
    const count = this.api.hasFocus(owner, 'earth-rockslide') ? SLIDE_ROCKS : ROCKS;
    while (s.rocks.length < count) {
      const g = this.api.scene.add.graphics().setDepth(8);
      if (sharp) drawSharpRock(g, this.col(owner), 0, 0, 0, 8);
      else EarthFx.drawRock(g, this.col(owner), 9, Math.random(), false);
      g.setPosition(f.x, f.y);
      s.rocks.push({ g, hitCdUntil: 0, sharp });
    }
    const fx = this.fx(owner);
    fx.dust(f.x, f.y, 3, 40, 4);
    fx.debris(f.x, f.y, 8, { speed: 150, size: 3.5, life: 520, fall: 120, depth: 7 });
    this.avatars[owner]?.play('flex', s.angle);
  }

  private tickRocks(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.rocks.length === 0) return;
    if (!this.alive(f) || !this.isEarth(owner)) {
      for (const r of s.rocks) r.g.destroy();
      s.rocks = [];
      return;
    }
    const sharp = s.rocks[0].sharp;
    const speed = ORBIT_SPEED * (sharp ? (this.now < s.boostUntil ? LD_BOOST : LD_ORBIT) : 1)
      * (this.api.hasFocus(owner, 'earth-rockslide') ? SLIDE_ORBIT : 1);
    s.orbit += speed * dt;
    const n = s.rocks.length;
    const hidden = s.piloting || f.forceInvisible;
    s.rocks.forEach((rock, i) => {
      const a = s.orbit + (i / n) * Math.PI * 2;
      rock.g.setPosition(f.x + Math.cos(a) * ORBIT_R, f.y + Math.sin(a) * ORBIT_R);
      rock.g.setRotation(rock.sharp ? a + Math.PI / 2 : a * 1.7 + i);
      rock.g.setAlpha(hidden ? 0 : f.alpha);
      if (hidden || this.now < rock.hitCdUntil) return;
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(rock.g.x - t.x, rock.g.y - t.y) > 22) continue;
        this.hurt(owner, t, rock.sharp ? LD_TOUCH : ROCK_TOUCH, rock.g.x, rock.g.y);
        this.fx(owner).debris(rock.g.x, rock.g.y, 4, { angle: a, spread: 1.1, speed: 130, size: 2.6, life: 420, fall: 70, depth: 8 });
        rock.hitCdUntil = this.now + ROCK_TOUCH_CD;
        break;
      }
    });
  }

  /** Rockslide focus: the rock comes apart where it lands and catches everyone round it. */
  private burstRock(owner: Owner, x: number, y: number, struck: Fighter | null): void {
    const r = splashOf(this.fighter(owner), SLIDE_BURST_R);
    this.fx(owner).impact(x, y, r, { shards: 16, dust: 4, depth: 7, duration: 460 });
    this.sfx(owner, 'stone-slam', x, 0.9, 0.7);
    for (const t of this.targetsOf(owner)) {
      if (t === struck || Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t)) continue;
      this.hurt(owner, t, SLIDE_BURST_DMG, x, y, true);
    }
  }

  private tickLaunched(dt: number): void {
    for (let i = this.launched.length - 1; i >= 0; i--) {
      const lr = this.launched[i];
      lr.x += lr.vx * dt; lr.y += lr.vy * dt;
      lr.g.setPosition(lr.x, lr.y);
      lr.g.setAlpha(1);
      lr.g.rotation = lr.sharp ? Math.atan2(lr.vy, lr.vx) : lr.g.rotation + dt * 9;
      lr.trail += dt;
      if (lr.trail >= 0.045) {
        lr.trail = 0;
        this.fx(lr.owner).grit(lr.x, lr.y, 1, { angle: Math.atan2(-lr.vy, -lr.vx), spread: 0.5, speed: 40, size: 2.4, life: 380, fall: 24, depth: 7 });
      }
      const slide = this.api.hasFocus(lr.owner, 'earth-rockslide');
      let hit: Fighter | null = null;
      for (const t of this.targetsOf(lr.owner)) {
        if (Math.hypot(lr.x - t.x, lr.y - t.y) > voidReach(t, 28) + (lr.big ? 14 : 0)) continue;
        hit = t;
        const blow = (): void => { this.hurt(lr.owner, t, LAUNCH_DMG * (lr.big ? BIG_ROCK_MULT : 1), lr.x, lr.y); };
        if (voidFight) voidFight.asRock(blow); else blow();
        const fx = this.fx(lr.owner);
        fx.impact(t.x, t.y, 74, { shards: 11, dust: 3, depth: 7, duration: 420 });
        this.shake(lr.owner, 190, 0.011);
        if (lr.sharp) this.knock(lr.owner, t, Math.atan2(lr.vy, lr.vx));
        else this.stun(lr.owner, t, LAUNCH_STUN_MS * (slide ? 0.5 : 1));
        break;
      }
      const b = this.api.bounds;
      const wall = lr.x < b.left + 12 || lr.x > b.right - 12 || lr.y < b.top + 12 || lr.y > b.bottom - 12;
      if (hit || wall || this.now - lr.born > LAUNCH_LIFE_MS) {
        if (!hit) this.fx(lr.owner).impact(lr.x, lr.y, 40, { shards: 6, dust: 1, crater: false, depth: 7, duration: 300 });
        if (slide) this.burstRock(lr.owner, lr.x, lr.y, hit);
        lr.g.destroy();
        this.launched.splice(i, 1);
      }
    }
  }

  // ── R+ Last Dance: knockback and wall pins ─────────────────────────────────

  private knock(by: Owner, t: Fighter, ang: number): void {
    if (this.immovable(t)) return;
    if (t.netGhost) {
      // Their sim flies its own body.
      if (this.simulates(by)) this.send(`ert-kb:${ang.toFixed(3)}`);
      return;
    }
    this.shoves.set(t, { by, vx: Math.cos(ang) * KNOCK_SPEED, vy: Math.sin(ang) * KNOCK_SPEED, until: this.now + KNOCK_MS, relayed: false });
  }

  private tickShoves(): void {
    for (const [t, sh] of this.shoves) {
      if (!this.alive(t) || this.now >= sh.until || this.immovable(t)) { this.shoves.delete(t); continue; }
      const ang = Math.atan2(sh.vy, sh.vx);
      const wall = this.wallAt(t.x, t.y, ang, this.bodyR(t) + 8);
      if (wall !== null) {
        this.shoves.delete(t);
        this.pins.set(t, { by: sh.by, until: this.now + PIN_MS, x: t.x, y: t.y, wallAng: wall, relayed: sh.relayed });
        this.body(t)?.setVelocity(0, 0);
        if (sh.relayed) {
          // Our own body hit the wall on a remote's shove: the wall's damage is ours to land.
          t.takeDamage(PIN_DMG, { source: this.fighter(sh.by), sourceX: t.x, sourceY: t.y, netApplied: true });
        } else {
          this.hurt(sh.by, t, PIN_DMG, t.x, t.y);
        }
        this.stun(sh.by, t, PIN_MS);
        this.fx(sh.by).impact(t.x + Math.cos(wall) * 18, t.y + Math.sin(wall) * 18, 70, { shards: 10, dust: 2, crater: false, depth: 7 });
        this.shake(sh.by, 260, 0.016);
        this.sfx(sh.by, 'stone-slam', t.x, 0.8, 0.8);
        continue;
      }
      if (t !== this.api.player) this.body(t)?.setVelocity(sh.vx, sh.vy);
    }
    for (const [t, pin] of this.pins) {
      if (!this.alive(t) || this.now >= pin.until) { this.pins.delete(t); continue; }
      if (t.unstoppable) { this.pins.delete(t); continue; }
      t.setPosition(pin.x, pin.y);
      this.body(t)?.reset(pin.x, pin.y);
    }
  }

  // ── F: Bull Rush / F+ Dredge ───────────────────────────────────────────────

  doRush(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.piloting || s.rush) return;
    s.charging = false;
    s.dash = null;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.rush = { ang, speed: RUSH_START, born: this.now, carried: null, carriedDist: 0, dmgAccum: 0, lastX: f.x, lastY: f.y, trampled: new Map() };
    this.avatars[owner]?.setHold('brace', ang);
    this.fx(owner).dust(f.x, f.y, 4, 46, 4);
    this.sfx(owner, 'stone-slam', f.x, 0.6, 0.6);
  }

  private dredgeOut(owner: Owner): boolean {
    if (!this.up(owner, 'f')) return false;
    const s = this.side(owner);
    if (owner === 'player') return this.shiftSlot('player') !== 'f' && this.api.fKey.isDown;
    return s.dredgeHold;
  }

  private endRush(owner: Owner, why: 'hit' | 'wall' | 'time' | 'cancel'): void {
    const s = this.side(owner);
    const r = s.rush;
    if (!r) return;
    if (r.carried) this.dropCarried(owner, false);
    s.rush = null;
    const f = this.fighter(owner);
    if (f.active && !f.netGhost) this.body(f)?.setVelocity(0, 0);
    this.avatars[owner]?.setHold(null);
    if (why === 'wall' && f.active) {
      this.fx(owner).impact(f.x + Math.cos(r.ang) * 20, f.y + Math.sin(r.ang) * 20, 60, { shards: 8, dust: 2, crater: false, depth: 7 });
      this.shake(owner, 180, 0.01);
    }
    if (owner === 'player') this.send('ert-re');
  }

  private dropCarried(owner: Owner, slammed: boolean): void {
    const s = this.side(owner);
    const r = s.rush;
    if (!r || !r.carried) return;
    const v = r.carried;
    r.carried = null;
    if (v.netGhost) this.send('ert-dg:0');
    if (!slammed) this.stun(owner, v, 300);
  }

  private tickRush(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const r = s.rush;
    if (!r) return;
    const f = this.fighter(owner);
    if (!this.alive(f) || !this.isEarth(owner)) { this.endRush(owner, 'cancel'); return; }
    if (f.netGhost) {
      // A replica's rush: their sim drives the body; ours only paints it.
      const v = this.body(f)?.velocity;
      if (v && Math.hypot(v.x, v.y) > 40) r.ang = Math.atan2(v.y, v.x);
      const max = this.api.hasFocus(owner, 'earth-stampede') ? STAMPEDE_MAX_MS : RUSH_MAX_MS;
      if (this.now - r.born > max + 1000) s.rush = null;
      return;
    }
    // Steer — a heavy turn toward the aim, no faster than RUSH_TURN.
    const aim = this.aimPoint(owner);
    const want = Math.atan2(aim.y - f.y, aim.x - f.x);
    const diff = Phaser.Math.Angle.Wrap(want - r.ang);
    const herd = this.api.hasFocus(owner, 'earth-stampede');
    const turn = RUSH_TURN * (herd ? STAMPEDE_TURN : 1) * dt;
    r.ang += Phaser.Math.Clamp(diff, -turn, turn);
    const k = Phaser.Math.Clamp((this.now - r.born) / RUSH_RAMP_MS, 0, 1);
    r.speed = (RUSH_START + (RUSH_SPEED - RUSH_START) * k) * (herd ? STAMPEDE_SPEED : 1);
    const vx = Math.cos(r.ang) * r.speed, vy = Math.sin(r.ang) * r.speed;
    if (owner === 'npc') this.body(f)?.setVelocity(vx, vy);
    if (Math.random() < 0.5) this.fx(owner).grit(f.x, f.y + 10, 1, { angle: r.ang + Math.PI, spread: 0.7, speed: 70, size: 2.6, life: 420, fall: 30, depth: 4 });
    const hand = this.dredgeOut(owner);
    if (owner === 'player' && this.online && hand !== s.dredgeHold) { s.dredgeHold = hand; this.send(`ert-dh:${hand ? 1 : 0}`); }
    if (owner === 'player') s.dredgeHold = hand;
    this.avatars[owner]?.setHold(hand ? 'reach' : 'brace', r.ang);

    const moved = Math.hypot(f.x - r.lastX, f.y - r.lastY);
    r.lastX = f.x; r.lastY = f.y;

    if (r.carried) {
      const v = r.carried;
      if (!hand || !this.alive(v) || this.immovable(v)) { this.dropCarried(owner, false); }
      else {
        const hx = f.x + Math.cos(r.ang) * DREDGE_HOLD, hy = f.y + Math.sin(r.ang) * DREDGE_HOLD;
        if (!v.netGhost) {
          v.setPosition(hx, hy);
          this.body(v)?.reset(hx, hy);
          this.stun(owner, v, 160);
        }
        r.dmgAccum += moved * (DREDGE_PER_PX + DREDGE_RAMP * r.carriedDist);
        r.carriedDist += moved;
        if (r.dmgAccum >= 3) {
          const n = Math.floor(r.dmgAccum);
          r.dmgAccum -= n;
          this.hurt(owner, v, n, f.x, f.y);
        }
        const wall = this.wallAt(hx, hy, r.ang, this.bodyR(v) + 6);
        if (wall !== null) {
          this.hurt(owner, v, DREDGE_BURST + DREDGE_BURST_PER_PX * r.carriedDist, hx, hy);
          this.stun(owner, v, DREDGE_RELEASE_STUN);
          this.fx(owner).impact(hx + Math.cos(wall) * 14, hy + Math.sin(wall) * 14, 96, { shards: 14, dust: 3, crater: false, depth: 7, duration: 480 });
          this.shake(owner, 360, 0.024);
          this.sfx(owner, 'stone-slam', hx, 0.6, 1);
          this.dropCarried(owner, true);
          this.endRush(owner, 'hit');
          return;
        }
      }
    } else {
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - f.x, t.y - f.y) > RUSH_HIT_R + this.bodyR(t)) continue;
        if (herd && this.now < (r.trampled.get(t) ?? 0)) continue;
        this.record(owner, 'rushHits');
        if (hand && !this.immovable(t)) {
          r.carried = t;
          r.carriedDist = 0;
          r.dmgAccum = 0;
          this.hurt(owner, t, 8, f.x, f.y);
          if (t.netGhost) this.send('ert-dg:1');
          this.fx(owner).debris(t.x, t.y, 6, { angle: r.ang, spread: 0.9, speed: 160, size: 3, life: 420, fall: 80, depth: 8 });
          this.sfx(owner, 'stone-slam', t.x, 1.1, 0.6);
          break;
        }
        this.hurt(owner, t, RUSH_DMG, f.x, f.y);
        this.stun(owner, t, RUSH_STUN_MS);
        this.fx(owner).impact(t.x, t.y, 80, { shards: 12, dust: 3, crater: false, depth: 7, duration: 420 });
        this.shake(owner, 240, 0.016);
        this.sfx(owner, 'stone-slam', t.x, 0.85, 0.9);
        // Stampede: over the top of them and on. Only a wall stops it.
        if (herd) { r.trampled.set(t, this.now + TRAMPLE_AGAIN_MS); continue; }
        this.endRush(owner, 'hit');
        return;
      }
    }
    if (this.wallAt(f.x, f.y, r.ang, this.bodyR(f) + 4) !== null) { this.endRush(owner, 'wall'); return; }
    if (this.now - r.born > (herd ? STAMPEDE_MAX_MS : RUSH_MAX_MS)) this.endRush(owner, 'time');
  }

  /** The receiving sim's copy of a remote's Dredge: our own body rides in front of their hand. */
  private tickCarriedHere(): void {
    for (const [v, by] of this.carriedBy) {
      const f = this.fighter(by);
      const r = this.side(by).rush;
      if (!this.alive(v) || !this.alive(f) || !r) { this.carriedBy.delete(v); continue; }
      const hx = f.x + Math.cos(r.ang) * DREDGE_HOLD, hy = f.y + Math.sin(r.ang) * DREDGE_HOLD;
      v.setPosition(hx, hy);
      this.body(v)?.reset(hx, hy);
    }
  }

  // ── Q: Titan / Q+ Salvage ──────────────────────────────────────────────────

  doTitan(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.piloting) return;
    this.cancelOwn(owner);
    s.titan?.destroy();
    s.titan = new EarthTitan({
      scene: this.api.scene,
      width: this.api.width,
      height: voidFight?.bottom ?? this.api.height,
      tint: this.col(owner),
      fx: this.fx(owner),
      targets: () => this.targetsOf(owner),
      splash: (r) => splashOf(this.fighter(owner), r),
      hit: (t, dmg, x, y, dot) => {
        const was = this.alive(t);
        this.hurt(owner, t, dmg, x, y, true, dot);
        if (was && t.hp <= 0) this.record(owner, 'titanKills');
      },
      stun: (t, ms) => this.stun(owner, t, ms),
      carry: (t, x) => {
        // Our sim moves only bodies it owns; a remote's body is carried by its own sim.
        if (t.netGhost || this.immovable(t)) return;
        t.setPosition(x, t.y);
        this.body(t)?.reset(x, t.y);
      },
      shake: (ms, k) => this.shake(owner, ms, k),
    }, owner === 'npc' || !!voidFight, this.now);
    s.piloting = true;
    s.titanLive = true;
    s.preHp = f.hp;
    s.landing = null;
    s.foreign = !this.isEarth(owner);
    this.hidePilot(f);
    if (owner === 'player' && !s.foreign) this.swapCards(true);
    this.avatars[owner]?.play('raise', -Math.PI / 2, 1200);
    this.sfx(owner, 'golem-ritual', f.x, 0.8, 1);
  }

  private hidePilot(f: Fighter): void {
    f.forceInvisible = true;
    f.setAlpha(0);
    f.setHealthBarVisible(false);
    f.isInvincible = true;
    f.damageAbsorber = () => true;
    if (!f.netGhost) this.body(f)?.setVelocity(0, 0);
  }

  private restorePilot(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.piloting = false;
    s.landing = null;
    s.foreign = false;
    if (owner === 'player') this.swapCards(false);
    if (!f?.active) return;
    f.forceInvisible = false;
    f.setAlpha(1);
    f.setHealthBarVisible(true);
    f.isInvincible = false;
    f.damageAbsorber = null;
    // A detour, not a heal — but it never costs you anything either.
    if (!f.netGhost) f.hp = Math.max(1, Math.min(f.maxHp, s.preHp));
  }

  /** The titan's body fell (time, Eruption, or torn off). Salvage drops its scrap. */
  private titanFell(owner: Owner, erupt: boolean): void {
    const s = this.side(owner);
    const titan = s.titan;
    s.titanLive = false;
    if (owner === 'player') this.send('ert-te');
    const f = this.fighter(owner);
    // Where the pilot comes down (flung out by an Eruption, or simply where they stood).
    const land = erupt && titan ? titan.landingSpot(140) : { x: f.x, y: f.y };
    if (titan && !s.foreign && this.up(owner, 'q') && this.simulates(owner)) {
      // Scrap lands clear of the pilot, so it is something to walk to rather than a free pickup.
      const spots: Pt[] = [];
      for (let i = 0; i < SCRAP_PILES; i++) {
        let p = titan.landingSpot(300);
        for (let tries = 0; tries < 12 && (Math.hypot(p.x - land.x, p.y - land.y) < 140
          || spots.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 70)); tries++) p = titan.landingSpot(300);
        spots.push(p);
      }
      for (const p of spots) this.addPile(owner, p.x, p.y);
      if (owner === 'player') this.send(`ert-sd:${spots.map((p) => `${Math.round(this.mx(p.x))},${Math.round(p.y)}`).join(';')}`);
    }
    if (erupt && titan && f.active) {
      // Flung out of the collapsing golem: a stone arcing down to a spot in the middle.
      const from = titan.mouthWorld();
      if (!f.netGhost) {
        f.setPosition(land.x, land.y);
        this.body(f)?.reset(land.x, land.y);
      }
      s.landing = { sx: from.x, sy: from.y, lx: f.x, ly: f.y, start: this.now, end: this.now + 620 };
      if (owner === 'player') this.swapCards(false);
    } else {
      this.restorePilot(owner);
    }
  }

  private addPile(owner: Owner, x: number, y: number): void {
    this.piles.push({ id: ++this.pileSeq, owner, x, y, seed: Math.random() * 10, until: this.now + SCRAP_LIFE_MS });
  }

  private titanKey(owner: Owner, a: TitanAttack, x: number, y: number): void {
    const s = this.side(owner);
    if (!s.titan?.active || !s.titan.use(a, this.now, x, y)) return;
    if (owner === 'player') this.send(`ert-tk:${a}:${Math.round(this.mx(x))}:${Math.round(y)}`);
    if (a === 'erupt') this.titanFell(owner, true);
  }

  private tickTitans(delta: number): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (s.titan) {
        if (s.titan.active && this.simulates(owner) && (s.foreign || owner === 'npc')) this.autoPilot(owner, s.titan);
        const aim = this.aimPoint(owner);
        s.titan.update(this.now, delta, aim.x, aim.y);
        if (s.titanLive && !s.titan.active) this.titanFell(owner, false);
        if (s.titan.done) { s.titan.destroy(); s.titan = null; }
      }
      if (s.piloting && f) {
        if (!f.active) { this.restorePilot(owner); continue; }
        this.hidePilot(f);
        if (s.landing && this.now >= s.landing.end) {
          this.restorePilot(owner);
          this.fx(owner).impact(f.x, f.y, 84, { shards: 12, dust: 3, depth: 6, duration: 460 });
          this.shake(owner, 320, 0.02);
        }
      }
    }
  }

  /** Dark Treachery's copy: the titan rises with no rite, and pilots itself. */
  castForeignTitan(owner: Owner): void { this.doTitan(owner); }

  /** The bot's (or a borrowed titan's) hands: smash where the target is going, the rest on cooldown. */
  private autoPilot(owner: Owner, titan: EarthTitan): void {
    const me = this.fighter(owner);
    const p = this.nearest(this.targetsOf(owner), me.x, me.y);
    if (!this.alive(p)) return;
    const now = this.now;
    const v = this.body(p)?.velocity;
    const lead = { x: p.x + (v?.x ?? 0) * 0.31, y: p.y + (v?.y ?? 0) * 0.31 };
    if (titan.until - now < 1200) { this.titanKey(owner, 'erupt', p.x, p.y); return; }
    if (titan.ready('smash', now)) this.titanKey(owner, 'smash', lead.x, lead.y);
    if (titan.ready('tremor', now)) this.titanKey(owner, 'tremor', lead.x, lead.y);
    if (titan.ready('breath', now)) this.titanKey(owner, 'breath', p.x, p.y);
    if (titan.ready('slide', now) && now > titan.until - 14000) this.titanKey(owner, 'slide', p.x, p.y);
  }

  private tickPiles(): void {
    for (let i = this.piles.length - 1; i >= 0; i--) {
      const pile = this.piles[i];
      if (this.now >= pile.until) { this.piles.splice(i, 1); continue; }
      if (!this.simulates(pile.owner)) continue;
      const f = this.fighter(pile.owner);
      if (!this.alive(f) || this.side(pile.owner).piloting) continue;
      if (Math.hypot(f.x - pile.x, f.y - pile.y) > SCRAP_R + this.bodyR(f)) continue;
      this.piles.splice(i, 1);
      this.salvage(pile.owner);
      if (pile.owner === 'player') this.send(`ert-su:${Math.round(this.mx(pile.x))},${Math.round(pile.y)}`);
    }
  }

  /** A scrap pile picked up: the plate takes 25 (past its max) and grows spikes. */
  private salvage(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const targets = s.split ? [s.left, s.right] : [s.main];
    const share = SCRAP_HEAL / targets.length;
    for (const p of targets) {
      if (p.broken) { p.broken = false; p.regrowAt = 0; p.hp = share; }
      else p.hp = Math.min(p.max * 2, p.hp + share);
      p.spiked = true;
      p.sprite?.setSpiked(true);
    }
    const fx = this.fx(owner);
    fx.ring(f.x, f.y, 40, 12, EARTH.gold, 360, 4, 8);
    fx.debris(f.x, f.y, 8, { speed: 120, size: 3, life: 420, fall: -40, depth: 8 });
    this.sfx(owner, 'stone-rise', f.x, 1.5, 0.6);
  }

  // ── Quake perk (Gravity and friends) ───────────────────────────────────────

  /**
   * A ridge of upheaved ground rolling away from an impact, painted in the perk's violet. Public —
   * another element's perk code calls it (GravityKit's meteors).
   */
  spawnQuakeWave(owner: Owner, impactX: number, impactY: number): void {
    const W = this.api.width, H = this.api.height;
    const horizontal = Math.random() < 0.5;
    const speed = 300;
    const vx = horizontal ? (impactX < W / 2 ? speed : -speed) : 0;
    const vy = horizontal ? 0 : (impactY < H / 2 ? speed : -speed);
    const own = this.col(owner);
    const violet: EarthColorFn = (base) => own(base === EARTH.stone ? 0x8844cc
      : base === EARTH.sand ? 0xcc88ff : base === EARTH.umber ? 0x3a1a55 : base === EARTH.dust ? 0xe0b8ff : base);
    const g = this.api.scene.add.graphics().setDepth(5);
    const along = horizontal ? Math.PI / 2 : 0;
    for (let i = -3; i <= 3; i++) {
      const f = i / 3;
      stoneChunkLayered(g, violet, Math.cos(along) * i * 22, Math.sin(along) * i * 22, Math.atan2(vy, vx),
        30 + (1 - Math.abs(f)) * 22, 11 + (1 - Math.abs(f)) * 5, 0.85, i * 0.7);
    }
    g.setPosition(impactX, impactY);
    this.waves.push({ owner, g, vx, vy, until: this.now + 3000 });
  }

  private tickWaves(dt: number): void {
    const W = this.api.width, H = this.api.height;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.g.x += w.vx * dt; w.g.y += w.vy * dt;
      if (this.now >= w.until || w.g.x < -100 || w.g.x > W + 100 || w.g.y < -100 || w.g.y > H + 100) {
        w.g.destroy(); this.waves.splice(i, 1); continue;
      }
      for (const t of this.targetsOf(w.owner)) {
        if (Math.hypot(w.g.x - t.x, w.g.y - t.y) > 40) continue;
        this.hurt(w.owner, t, 12, w.g.x, w.g.y);
        this.fx(w.owner).impact(t.x, t.y, 52, { shards: 7, dust: 1, crater: false, depth: 7, duration: 340 });
        if (!this.immovable(t) && !t.netGhost && t !== this.api.player) this.body(t)?.setVelocity(w.vx * 0.8, w.vy * 0.8);
        this.stun(w.owner, t, 500);
        w.g.destroy();
        this.waves.splice(i, 1);
        break;
      }
    }
  }

  // ── Mastery: Unbreakable ───────────────────────────────────────────────────

  private tickUnbreakable(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f) continue;
      if (this.masteryFor(owner) && f.active) {
        f.knockbackImmune = true;
        f.unstoppable = true;
        f.hardDamageCap = UNBREAKABLE_CAP;
        this.unbreakable.add(f);
      } else if (this.unbreakable.has(f)) {
        f.knockbackImmune = false;
        f.unstoppable = false;
        f.hardDamageCap = 0;
        this.unbreakable.delete(f);
      }
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) {
      const s = this.sides[owner];
      for (const p of [s.main, s.back, s.left, s.right]) { p.sprite?.destroy(); p.belt?.destroy(); p.label?.destroy(); }
      for (const r of s.rocks) r.g.destroy();
      s.titan?.destroy();
      this.sides[owner] = makeSide();
    }
    for (const l of this.launched) l.g.destroy();
    for (const th of this.thrown) th.sprite.destroy();
    for (const w of this.waves) w.g.destroy();
    this.launched = [];
    this.thrown = [];
    this.waves = [];
    this.shoves.clear();
    this.pins.clear();
    this.carriedBy.clear();
    this.piles = [];
    for (const f of this.unbreakable) { f.knockbackImmune = false; f.unstoppable = false; f.hardDamageCap = 0; }
    this.unbreakable.clear();
    for (const f of this.absorbing) f.earthShieldAbsorb = null;
    this.absorbing.clear();
    this.avatars.player?.destroy(); this.avatars.player = null;
    this.avatars.npc?.destroy(); this.avatars.npc = null;
    this.fxBy = { player: null, npc: null };
    this.cardsSwapped = false;
    this.t = 0;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundG, this.bodyG, this.plaqueG]) g?.destroy();
    this.groundG = this.bodyG = this.plaqueG = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundG) this.groundG = scene.add.graphics().setDepth(2.8);
    if (!this.bodyG) this.bodyG = scene.add.graphics().setDepth(8.2);
    if (!this.plaqueG) this.plaqueG = scene.add.graphics().setDepth(10.5);
  }

  private idle(): boolean {
    if (BOTH.some((o) => this.isEarth(o)) || this.avatars.player || this.avatars.npc) return false;
    return !(this.launched.length || this.thrown.length || this.waves.length || this.shoves.size || this.pins.size
      || this.piles.length || this.unbreakable.size || this.absorbing.size
      || BOTH.some((o) => this.sides[o].titan || this.sides[o].rocks.length));
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundG) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.tickUnbreakable();
    for (const owner of BOTH) {
      if (this.isEarth(owner)) {
        const p = this.aimPoint(owner);
        const f = this.fighter(owner);
        this.side(owner).angle = Math.atan2(p.y - f.y, p.x - f.x);
      }
      this.tickShields(owner);
      this.tickDash(owner);
      this.tickJabs(owner);
      this.tickRocks(owner, dt);
      this.tickRush(owner, dt);
    }
    this.tickNpcCharge();
    this.tickLaunched(dt);
    this.tickThrown(dt);
    this.tickShoves();
    this.tickCarriedHere();
    this.tickTitans(delta);
    this.tickPiles();
    this.tickWaves(dt);
    this.syncShields();
    this.syncAim();
    this.draw(delta);
    this.updateAvatars(delta);
    this.statusTray();
  }

  private syncAim(): void {
    if (!this.online || !this.isEarth('player')) return;
    const s = this.side('player');
    if (this.now - s.lastAimAt < 120 || Math.abs(Phaser.Math.Angle.Wrap(s.angle - s.lastAimSent)) < 0.08) return;
    s.lastAimAt = this.now;
    s.lastAimSent = s.angle;
    this.send(`ert-am:${s.angle.toFixed(2)}`);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(delta: number): void {
    const gg = this.groundG, bg = this.bodyG, pg = this.plaqueG;
    if (!gg || !bg || !pg) return;
    gg.clear(); bg.clear(); pg.clear();
    const t = this.t;

    for (const pile of this.piles) drawScrapPile(gg, this.col(pile.owner), pile.x, pile.y, pile.seed, t, Phaser.Math.Clamp((pile.until - this.now) / 1500, 0, 1));

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      const c = this.col(owner);
      const labels = [s.main, s.back, s.left, s.right];
      if (!this.isEarth(owner) || !f?.active || s.piloting) {
        for (const p of labels) { p.sprite?.setAlpha(0); p.sprite?.update(delta); p.belt?.update(delta, 0); p.label?.setVisible(false); }
        if (s.landing) {
          // The pilot, flung out of the titan's jaw as a boulder.
          const k = Phaser.Math.Clamp((this.now - s.landing.start) / (s.landing.end - s.landing.start), 0, 1);
          const x = Phaser.Math.Linear(s.landing.sx, s.landing.lx, k);
          const y = Phaser.Math.Linear(s.landing.sy, s.landing.ly, k) - Math.sin(k * Math.PI) * 160;
          stoneChunkLayered(bg, c, x, y, k * 8, 30, 20, 1, 3, EARTH.magma);
        }
        continue;
      }
      const alpha = f.forceInvisible ? 0 : f.alpha;
      // Rush ram (and Dredge's held-out hand).
      if (s.rush) drawRushRam(bg, c, f.x, f.y, s.rush.ang, t, this.dredgeShown(owner) ? 1 : 0, alpha);
      const shown = (p: Plate): boolean => {
        if (p.kind === 'main') return !s.split;
        if (p.kind === 'back') return this.hasBack(owner);
        return s.split;
      };
      for (const p of labels) {
        if (!shown(p)) {
          p.sprite?.destroy(); p.sprite = null; p.belt?.destroy(); p.belt = null; p.label?.setVisible(false);
          continue;
        }
        const a = this.plateAngle(owner, p);
        const scale = p.kind === 'back' ? 0.7 : p.kind === 'main' ? 1 : 0.72;
        const px = f.x + Math.cos(a) * SHIELD_DIST, py = f.y + Math.sin(a) * SHIELD_DIST;
        if (p.broken) {
          p.sprite?.destroy(); p.sprite = null; p.belt?.destroy(); p.belt = null;
          const k = p.regrowAt > 0 ? 1 - Phaser.Math.Clamp((p.regrowAt - this.now) / Math.max(1, p.regrowMs), 0, 1) : 0;
          drawShieldRegrow(bg, c, px, py, a, k, t, scale, p.kind === 'back', alpha);
          // Under the fighter, clear of the overhead health bar: main (or a half) first, backup below.
          const row = p.kind === 'back' ? 1 : 0;
          const lx = f.x + (p.kind === 'left' ? -18 : p.kind === 'right' ? 18 : 0);
          drawRegrowBar(pg, c, lx + 4, f.y + 34 + row * 10, p.kind === 'main' || p.kind === 'back' ? 40 : 26, k, t, p.kind === 'back', alpha);
          p.label?.setVisible(false);
          continue;
        }
        if (p.kind === 'main' && this.erosion(owner)) {
          if (!p.belt) p.belt = new ErosionAura(this.api.scene, c, 44, 7);
          p.belt.setPose(f.x, f.y);
          p.belt.setHp(p.hp / Math.max(1, p.max));
          p.belt.update(delta, alpha);
        } else {
          if (!p.sprite) {
            p.sprite = new StoneShield(this.api.scene, this.shieldCol(owner), {
              steel: p.kind === 'back', depth: p.kind === 'back' ? 6 : 7, scale, spiked: p.spiked,
            });
          }
          p.sprite.setSpiked(p.spiked);
          p.sprite.setPose(px, py, a);
          p.sprite.setHp(Math.min(1, p.hp / Math.max(1, p.max)));
          p.sprite.setCharge(p.kind === 'main' && s.charging ? s.charge : 0);
          p.sprite.setAlpha(alpha);
          p.sprite.update(delta);
        }
        if (p.kind === 'main' || p.kind === 'back') this.placeLabel(owner, p, f, a, alpha);
        else p.label?.setVisible(false);
      }
    }

    // Launched-rock streaks behind the stones and pinned victims.
    for (const [v, pin] of this.pins) {
      const left = Phaser.Math.Clamp((pin.until - this.now) / PIN_MS, 0, 1);
      drawWallPin(bg, this.col(pin.by), v.x, v.y, pin.wallAng, t, left, 1);
    }
  }

  private dredgeShown(owner: Owner): boolean {
    return this.up(owner, 'f') && (owner === 'player' ? this.dredgeOut('player') : this.side(owner).dredgeHold);
  }

  /** The stone HP plaque over a plate: carved slab, glyph, and a seam that fills with the HP left. */
  private placeLabel(owner: Owner, p: Plate, f: Fighter, a: number, alpha: number): void {
    const g = this.plaqueG;
    if (!g) return;
    if (!p.label) {
      p.label = this.api.scene.add.text(f.x, f.y, '', {
        ...PLAQUE_TEXT, fontSize: p.kind === 'back' ? '9px' : '10px', color: p.kind === 'back' ? '#e0e0e0' : '#f0dcae',
      }).setOrigin(0.5).setDepth(11);
    }
    const label = p.label;
    const x = f.x + Math.cos(a) * 36, y = f.y + Math.sin(a) * 36 - (p.kind === 'back' ? 14 : 16);
    label.setText(`${Math.floor(p.hp)}/${p.max}`);
    label.setVisible(alpha > 0.05);
    label.setAlpha(alpha);
    label.setColor(p.spiked ? '#ffd070' : p.kind === 'back' ? '#e0e0e0' : '#f0dcae');
    if (alpha <= 0.05) return;
    const c = this.col(owner);
    const ratio = Phaser.Math.Clamp(p.hp / Math.max(1, p.max), 0, 1);
    const w = Math.max(44, label.width + 24), h = 17;
    label.setPosition(x + 6, y - 1.5);
    const x0 = x + 6 - w / 2 - 6, y0 = y - h / 2;
    const metal = p.kind === 'back';
    const face = metal ? EARTH.iron : EARTH.stone;
    g.fillStyle(0x000000, 0.3 * alpha);
    g.fillRoundedRect(x0 + 1, y0 + 2, w, h, 3);
    g.fillStyle(c(EARTH.umber), 0.95 * alpha);
    g.fillRoundedRect(x0, y0, w, h, 3);
    g.fillStyle(c(face), 0.95 * alpha);
    g.fillRoundedRect(x0 + 1, y0 + 1, w - 2, h - 3.5, 2.5);
    g.fillStyle(c(metal ? EARTH.chrome : EARTH.pale), 0.35 * alpha);
    g.fillRect(x0 + 3, y0 + 1.5, w - 6, 1.2);
    const sx = x0 + 15, sw = w - 19, sy = y0 + h - 4.2;
    g.fillStyle(c(EARTH.crevice), 0.95 * alpha);
    g.fillRect(sx, sy, sw, 2.6);
    const fillC = ratio > 0.5 ? (metal ? EARTH.chrome : EARTH.dust) : ratio > 0.25 ? EARTH.magma : EARTH.ember;
    g.fillStyle(c(fillC), alpha);
    g.fillRect(sx, sy, sw * ratio, 2.6);
    // Carved heater-shield glyph (spiked: a gold one).
    const ix = x0 + 8, iy = y0 + h / 2 - 0.8;
    g.fillStyle(c(EARTH.umber), alpha);
    g.fillCircle(ix, iy, 6);
    g.fillStyle(c(p.spiked ? EARTH.gold : metal ? EARTH.chrome : EARTH.dust), alpha);
    g.fillTriangle(ix - 3.8, iy - 3.8, ix + 3.8, iy - 3.8, ix, iy + 4.4);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new EarthAvatar(this.api.scene, this.col(owner));
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      const want = this.isEarth(owner) && !!f?.active;
      if (want && !this.avatars[owner]) this.avatars[owner] = this.makeAvatar(owner);
      if (!want && this.avatars[owner]) { this.avatars[owner]!.destroy(); this.avatars[owner] = null; }
      const av = this.avatars[owner];
      if (!av) continue;
      const s = this.side(owner);
      av.setFacing(s.angle);
      av.setMastered(this.masteryFor(owner));
      av.setIntensity(s.split ? 1.12 : 1);
      if (s.charging) av.setHold('brace', s.angle);
      else if (s.split && !s.rush) av.setHold('draw', s.angle);
      else if (!s.rush) av.setHold(null);
      av.update(delta, f.x, f.y, f.forceInvisible || s.piloting ? 0 : this.alive(f) ? f.alpha : 0);
    }
  }

  private statusTray(): void {
    const s = this.side('player');
    const on = this.isEarth('player');
    this.api.setStatusIndicator('earth-titan', on && s.piloting && s.titan?.active ? {
      name: 'Titan', emoji: '🗿', color: EARTH.magma, priority: 149, until: s.titan.until,
      description: 'You are the titan: untouchable and rooted. Click smash, E tremor, R landslide, F magma breath, Q erupt.',
    } : null);
    this.api.setStatusIndicator('earth-spikes', on && this.spikedFront('player') ? {
      name: 'Salvage Spikes', emoji: '🦔', color: EARTH.gold,
      description: `Your shield is spiked: attackers take ${Math.round(THORNS * 100)}% of what it blocks, and Bash and Shield Strike hit ${Math.round((SPIKE_MULT - 1) * 100)}% harder. Lost when the plate breaks or is thrown.`,
    } : null);
    const me = this.api.player;
    const pinned = this.pins.get(me);
    this.api.setStatusIndicator('earth-pinned', pinned ? {
      name: 'Pinned', emoji: '📌', color: EARTH.steel, until: pinned.until,
      description: 'Driven into the wall by a Last Dance rock: you cannot move or act until it lets go.',
    } : null);
  }

  // ── The tray during the Titan ──────────────────────────────────────────────

  private swapCards(on: boolean): void {
    if (on === this.cardsSwapped) return;
    this.cardsSwapped = on;
    const original = this.api.playerAbilities();
    this.api.abilityBars.forEach((bar, idx) => {
      if (on) {
        if (idx >= TITAN_CARDS.length) return;
        bar.lbl?.setText(TITAN_CARDS[idx][0]);
        bar.desc?.setText(TITAN_CARDS[idx][1]);
      } else {
        if (idx >= original.length) return;
        const ab = original[idx];
        const slot = ab.displayKey.toLowerCase();
        const enh = this.shiftSlot('player') === slot ? getEnhancement('earth', TECTONIC_SHIFT_ID) : undefined;
        bar.lbl?.setText(`[${ab.displayKey}] ${enh ? enh.name : ab.name}`);
        bar.desc?.setText(enh ? enh.hudDescription ?? enh.description : ab.description);
      }
    });
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isEarth('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    const down = pointer.leftButtonDown();
    const pressed = down && !s.ptrWasDown;
    s.ptrWasDown = down;
    if (!this.alive(p)) return;
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });
    const ctx = () => this.api.buildPlayerContext(mouseX, mouseY);

    if (s.piloting) {
      if (s.titan?.active) {
        if (pressed) this.titanKey('player', 'smash', mouseX, mouseY);
        if (just(eKey)) this.titanKey('player', 'tremor', mouseX, mouseY);
        if (just(rKey)) this.titanKey('player', 'slide', mouseX, mouseY);
        if (just(fKey)) this.titanKey('player', 'breath', mouseX, mouseY);
        if (just(qKey)) this.titanKey('player', 'erupt', mouseX, mouseY);
      }
      return;
    }
    const bound = this.shiftSlot('player');
    const busy = !!s.dash || !!s.rush;

    // Click: the flurry when split; otherwise Bash (or a rock launch).
    if (s.split) {
      s.jabbing = down && !busy;
    } else if (!busy) {
      if (pressed && !s.charging && p.getCooldownRatio(EARTH_ID.click) >= 1 && Date.now() >= p.disarmedUntil) {
        const idx = this.frontUp('player') ? this.rockInFront('player', s.angle) : -1;
        if (idx >= 0) {
          this.launchRock('player', idx, s.angle);
          p.triggerCooldown(EARTH_ID.click);
          this.send(`ert-rl:${this.ma(s.angle).toFixed(3)}`);
        } else {
          s.charging = true;
          s.chargeStart = this.now;
          s.charge = 0;
        }
      }
      if (s.charging) {
        if (down) {
          const was = s.charge;
          s.charge = Phaser.Math.Clamp((this.now - s.chargeStart) / this.chargeMs('player'), 0, 1);
          p.chargeRatio = s.charge;
          if (was < 1 && s.charge >= 1) {
            this.fx('player').ring(p.x + Math.cos(s.angle) * 28, p.y + Math.sin(s.angle) * 28, 30, 8, EARTH.gold, 300, 4, 9);
          }
        } else {
          s.pendingCharge = s.charge;
          this.send(`ert-bc:${s.charge.toFixed(2)}`);
          if (!p.castAbility(EARTH_ID.click, ctx())) { s.charging = false; s.charge = 0; p.chargeRatio = 0; }
        }
      }
    }

    if (just(eKey)) {
      if (!this.canStrike('player') || !p.castAbility(EARTH_ID.e, ctx())) denied();
    }
    if (bound !== 'r' && just(rKey) && !p.castAbility(EARTH_ID.r, ctx())) denied();
    if (bound !== 'f' && just(fKey) && !s.rush && !p.castAbility(EARTH_ID.f, ctx())) denied();
    if (bound !== 'q' && just(qKey) && !p.castAbility(EARTH_ID.q, ctx())) denied();
    if (bound) {
      const key = bound === 'r' ? rKey : bound === 'f' ? fKey : qKey;
      if (just(key)) this.toggleShift('player');
    }
  }

  getPlayerSpeedMult(): number {
    if (!this.isEarth('player')) return 1;
    let m = this.api.hasPerk('player', 'obsidian') ? 0.85 : 1;
    if (this.side('player').charging) m *= 0.7;
    return m;
  }

  getNpcSpeedMult(): number {
    if (!this.isEarth('npc')) return 1;
    let m = this.api.hasPerk('npc', 'obsidian') ? 0.85 : 1;
    if (this.side('npc').charging) m *= 0.7;
    return m;
  }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const me = this.api.player;
    if (this.pins.has(me) || this.carriedBy.has(me)) return { vx: 0, vy: 0 };
    const sh = this.shoves.get(me);
    if (sh) return { vx: sh.vx, vy: sh.vy };
    if (this.isOwnerCarrying(me)) return { vx: 0, vy: 0 };
    if (!this.isEarth('player')) return null;
    const s = this.side('player');
    if (s.piloting) return { vx: 0, vy: 0 };
    if (s.dash) return { vx: s.dash.vx, vy: s.dash.vy };
    if (s.rush) return { vx: Math.cos(s.rush.ang) * s.rush.speed, vy: Math.sin(s.rush.ang) * s.rush.speed };
    return null;
  }

  /** The local bot's Dredge is carrying `f`. */
  private isOwnerCarrying(f: Fighter): boolean {
    return BOTH.some((o) => this.side(o).rush?.carried === f);
  }

  isPlayerControlLost(): boolean {
    const me = this.api.player;
    if (this.pins.has(me) || this.shoves.has(me) || this.carriedBy.has(me) || this.isOwnerCarrying(me)) return true;
    if (!this.isEarth('player')) return false;
    const s = this.side('player');
    return s.piloting || !!s.dash || !!s.rush;
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || n.netGhost) return false;
    if (this.pins.has(n) || this.shoves.has(n) || this.isOwnerCarrying(n)) return true;
    if (!this.isEarth('npc')) return false;
    const s = this.side('npc');
    return s.piloting || !!s.dash || !!s.rush;
  }

  npcObjective(): KitObjective | null {
    if (!this.isEarth('npc') || this.isReplica('npc') || this.side('npc').piloting) return null;
    const n = this.api.npc;
    let best: Pile | null = null, bd = Infinity;
    for (const p of this.piles) {
      if (p.owner !== 'npc') continue;
      const d = Math.hypot(p.x - n.x, p.y - n.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  getBarRatio(abilityId: string): number | null {
    if (!this.isEarth('player')) return null;
    const s = this.side('player');
    if (s.piloting && s.titan?.active) {
      const k = TITAN_KEYS[abilityId];
      if (!k) return null;
      if (k === 'erupt') return Phaser.Math.Clamp((s.titan.until - this.now) / s.titan.duration, 0, 1);
      return s.titan.readyRatio(k, this.now);
    }
    if (abilityId === EARTH_ID.e && !this.frontUp('player')) {
      // The card fills as the plate grows back.
      const p = s.split ? (s.left.regrowAt < s.right.regrowAt ? s.left : s.right) : s.main;
      return p.regrowAt > 0 ? 1 - Phaser.Math.Clamp((p.regrowAt - this.now) / Math.max(1, p.regrowMs), 0, 0.999) - 0.001 : 0;
    }
    if (abilityId === EARTH_ID.click && s.charging) return s.charge;
    if (abilityId === TECTONIC_SHIFT_ID) return Phaser.Math.Clamp((this.now - s.shiftAt) / SHIFT_CD_MS, 0, 1);
    return null;
  }

  /** Clears whatever `owner` is in the middle of (a charge, a dash, a rush). */
  private cancelOwn(owner: Owner): string[] {
    const s = this.side(owner);
    const out: string[] = [];
    if (s.charging) { s.charging = false; s.charge = 0; out.push('Bash'); }
    if (s.rush) { this.endRush(owner, 'cancel'); out.push('Bull Rush'); }
    s.dash = null;
    if (owner === 'player') this.api.player.chargeRatio = 0;
    return out;
  }

  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) if (this.fighter(owner) === f) return this.cancelOwn(owner);
    return [];
  }

  /** Ruin (Second Skin): the titan is a body, so it can be torn off. */
  revertForms(f: Fighter): string[] {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (this.fighter(owner) !== f || !s.piloting || !s.titan?.active) continue;
      s.titan.end(this.now, false);
      this.titanFell(owner, false);
      return ['Titan'];
    }
    return [];
  }

  /** Online pseudo-casts, all `ert-`. Coordinates arrive in the sender's frame (mirrored here). */
  replayNet(id: string): boolean {
    if (!id.startsWith('ert-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const s = this.side('npc');
    const me = this.api.player;
    switch (head) {
      case 'ert-am': s.netAim = this.ma(n(0)); break;
      case 'ert-bc': s.pendingCharge = Phaser.Math.Clamp(n(0), 0, 1); break;
      case 'ert-rl': {
        const ang = n(0);
        const idx = this.rockInFront('npc', ang);
        if (idx >= 0) this.launchRock('npc', idx, ang);
        break;
      }
      case 'ert-sh': {
        const dec = (p: Plate, v: string | undefined): void => {
          if (!v) return;
          p.spiked = v.endsWith('s');
          const num = Number(v.replace('s', '')) || 0;
          if (num < 0) {
            if (!p.broken) this.breakPlate('npc', p, -num, true);
            p.regrowAt = this.now - num;
          } else {
            if (p.broken) this.regrowPlate('npc', p);
            p.hp = num;
          }
        };
        if (rest[4] !== undefined && (rest[4] === '1') !== s.split) s.split = rest[4] === '1';
        dec(s.main, rest[0]); dec(s.back, rest[1]); dec(s.left, rest[2]); dec(s.right, rest[3]);
        break;
      }
      case 'ert-kb': {
        if (!this.alive(me) || this.immovable(me)) break;
        const ang = this.ma(n(0));
        this.shoves.set(me, { by: 'npc', vx: Math.cos(ang) * KNOCK_SPEED, vy: Math.sin(ang) * KNOCK_SPEED, until: this.now + KNOCK_MS, relayed: true });
        break;
      }
      case 'ert-st': if (this.alive(me)) this.stun('npc', me, n(0)); break;
      case 'ert-dg': if (rest[0] === '1') { if (this.alive(me) && !this.immovable(me)) this.carriedBy.set(me, 'npc'); } else this.carriedBy.delete(me); break;
      case 'ert-dh': s.dredgeHold = rest[0] === '1'; break;
      case 'ert-re': s.rush = null; this.carriedBy.delete(me); this.avatars.npc?.setHold(null); break;
      case 'ert-sp': if ((rest[0] === '1') !== s.split) { s.shiftAt = -99999; this.toggleShift('npc'); } break;
      case 'ert-jb': this.jab('npc', n(0) < 0 ? -1 : 1); break;
      case 'ert-tk': {
        const a = rest[0] as TitanAttack;
        if (s.titan?.active && s.titan.use(a, this.now, this.mx(n(1)), n(2)) && a === 'erupt') this.titanFell('npc', true);
        break;
      }
      case 'ert-te': if (s.titan?.active) { s.titan.end(this.now, false); this.titanFell('npc', false); } break;
      case 'ert-sd': {
        for (const part of (rest[0] ?? '').split(';')) {
          const [x, y] = part.split(',').map(Number);
          if (Number.isFinite(x) && Number.isFinite(y)) this.addPile('npc', this.mx(x), y);
        }
        break;
      }
      case 'ert-su': {
        const [x, y] = (rest[0] ?? '').split(',').map(Number);
        const px = this.mx(x);
        const i = this.piles.findIndex((p) => p.owner === 'npc' && Math.hypot(p.x - px, p.y - y) < 20);
        if (i >= 0) this.piles.splice(i, 1);
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every geometry check kit-side:
  //   Rock Dance → Bash: a rock in front of the plate, lined up on the target, is launched
  //     rather than dashing (`npcRockShot`). Last Dance: preferred when a wall is behind the
  //     target, so the knockback ends in a pin.
  //   Bull Rush → wall: the rush is aimed when the target stands between the bot and a wall
  //     (`npcRushLane`) — with Dredge the hand goes out and the carry ends in the slam.
  //   Shield Strike → shots: thrown to smash an enemy shot about to land, or while the plate is
  //     healthy (it hits for more). Ouroboros: the regrow is short, so it throws more freely.
  //   Titan → Salvage: after the titan, the bot walks over its own scrap (`npcObjective`).
  //   Tectonic Shift: split up close for the flurry, rejoin at range.

  /** A rock in front of the plate lined up on the target. Side-effect free. */
  npcRockShot(target: Fighter): boolean {
    const n = this.api.npc;
    const s = this.side('npc');
    if (s.rocks.length === 0 || !this.frontUp('npc')) return false;
    const ang = Math.atan2(target.y - n.y, target.x - n.x);
    return this.rockInFront('npc', ang) >= 0 && Math.hypot(target.x - n.x, target.y - n.y) < 560;
  }

  /** The target has a wall behind them, as seen from the bot. Side-effect free. */
  npcWallBehind(target: Fighter, within: number): boolean {
    const n = this.api.npc;
    const ang = Math.atan2(target.y - n.y, target.x - n.x);
    return this.wallAt(target.x, target.y, ang, within) !== null;
  }

  /** A foe shot about to land on the bot's front. Side-effect free. */
  npcShotIncoming(): Pt | null {
    const n = this.api.npc;
    for (const p of this.shots()) {
      if (!this.isFoeShot('npc', p)) continue;
      const d = Math.hypot(p.x - n.x, p.y - n.y);
      if (d > 220 || d < 40) continue;
      const v = (p.body as Phaser.Physics.Arcade.Body | null)?.velocity;
      if (!v) continue;
      const toward = (n.x - p.x) * v.x + (n.y - p.y) * v.y;
      if (toward > 0) return { x: p.x, y: p.y };
    }
    return null;
  }

  bot(b: KitBot): string | null {
    const s = this.side('npc');
    if (s.piloting || s.rush || s.dash || s.charging) return null;
    const tgt = b.target;
    const ready = (id: string): boolean => b.self.getCooldownRatio(id) >= 1;
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);

    const bound = this.shiftSlot('npc');
    if (bound && this.now - s.shiftAt > 2500) {
      if (!s.split && b.dist < 120 && this.frontUp('npc')) this.toggleShift('npc');
      else if (s.split && b.dist > 260) this.toggleShift('npc');
    }

    if (!b.skipSpecials) {
      { const c = cast(EARTH_ID.q, tgt.x, tgt.y); if (c) return c; }
      // Shield Strike into an incoming shot, or while the plate is fat.
      if (ready(EARTH_ID.e) && this.canStrike('npc')) {
        const shot = this.npcShotIncoming();
        if (shot) { const c = cast(EARTH_ID.e, shot.x, shot.y); if (c) return c; }
        const full = this.shieldHp('npc') >= this.side('npc').main.max * (this.up('npc', 'e') ? 0.4 : 0.65);
        if (full && b.dist < 460 && b.dist > 90) { const c = cast(EARTH_ID.e, b.aimX, b.aimY); if (c) return c; }
      }
      // Bull Rush when the target has a wall at their back (Dredge: the hand goes out).
      if (ready(EARTH_ID.f) && b.dist > 120 && b.dist < 460 && bound !== 'f') {
        const lane = this.npcWallBehind(tgt, 240);
        if (lane || this.up('npc', 'f') || b.dist < 260) {
          s.dredgeHold = this.up('npc', 'f');
          const c = cast(EARTH_ID.f, tgt.x, tgt.y); if (c) return c;
        }
      }
      if (ready(EARTH_ID.r) && s.rocks.length === 0 && bound !== 'r') { const c = cast(EARTH_ID.r); if (c) return c; }
    }

    // Rock shot: launched off the plate instead of a Bash.
    if (!s.split && ready(EARTH_ID.click) && this.npcRockShot(tgt)) {
      const pin = this.up('npc', 'r') && this.npcWallBehind(tgt, 220);
      if (pin || Math.random() < 0.6) {
        const ang = Math.atan2(tgt.y - b.self.y, tgt.x - b.self.x);
        const idx = this.rockInFront('npc', ang);
        if (idx >= 0) {
          this.launchRock('npc', idx, ang);
          b.self.triggerCooldown(EARTH_ID.click);
          return null;
        }
      }
    }

    // Bash: a wind-up, longer and more often full on harder bots.
    if (!s.split && ready(EARTH_ID.click) && b.dist < 180) {
      s.charging = true;
      s.chargeStart = this.now;
      s.charge = 0;
      const full = Math.random() < 0.25 + this.api.npcLevel * 0.15;
      s.chargeGoal = full ? this.chargeMs('npc') + 40 : 250 + Math.random() * 450;
    }
    return null;
  }
}
