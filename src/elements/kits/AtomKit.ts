import Phaser from 'phaser';
import { type Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import type { Projectile } from '../../combat/Projectile';
import { BaseAvatar, ColorFn } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { findElementDef } from '../../data/ElementRoster';
import { ATOM_TEXT, type AtomTier } from '../../data/AtomForms';
import {
  AT, AtomAvatar, FLESH, RING_TILTS, drawAtom, drawBite, drawBlast, drawBond, drawCut, drawElectron, drawFleshCavity,
  drawFlyingElectron, drawGiant, drawHeart, drawInflated, drawRing, drawShard, drawSlam, drawSlash, drawSplitLaser,
  drawStomach, drawStomachView, drawStunStars, drawTinySelf, drawUnstable, drawVessel, orbitPoint,
} from './AtomVisuals';

const BOTH: Owner[] = ['player', 'npc'];
const TAU = Math.PI * 2;

export const ATOM_ELEMENT_ID = 'atom';
export const ATOM_ID = {
  click: 'atom-click',
  cut: 'atom-cut',
  r: 'atom-r',
  f: 'atom-f',
  q: 'atom-q',
};

export type { AtomTier } from '../../data/AtomForms';

// ── Massive (passive) ────────────────────────────────────────────────────────
export const SIZE_MIN = 0.5;
export const SIZE_MAX = 2;
const SIZE_START = 1;
/** Per second while space is held. */
const GROW_RATE = 0.45;
export const SMALL_BELOW = 0.85;
export const LARGE_FROM = 1.45;
/** How fast the body eases to its size. */
const SIZE_EASE = 9;
/** Online: at most one size relay this often. */
const SIZE_SEND_MS = 120;
/** Speed: +60% of the shrink below 1, −45% of the growth above it. */
const SMALL_SPEED = 0.6;
const BIG_SLOW = 0.45;
/** Damage taken: −40% of the growth above 1 (0.6× at the biggest). */
const BIG_ARMOR = 0.4;

// ── Click ────────────────────────────────────────────────────────────────────
/** The click's ability cooldown is the slam's; the others hand the difference back. */
const CLICK_CD = 1000;
const DASH_CD = 800;
const ELECTRON_CD = 380;
const DASH_RANGE = 150;
const DASH_MS = 140;
const DASH_DMG = 8;
const DASH_SLASH_R = 62;
const DASH_SLASH_HALF = 1.0;
const DASH_SLASH_DMG = 12;
/** Electron shells, like a real atom's. */
export const SHELLS = [2, 8, 18];
const SHELL_PAD = 14;
const SHELL_STEP = 15;
const ELECTRON_SPIN = 3.4;
const ELECTRON_DMG = 5;
const ELECTRON_FLY_MS = 220;
const MAGNET_R = 130;
const MAGNET_RATE = 3;
const SLAM_R = 80;
const SLAM_DMG = 20;
const SLAM_KNOCK = 220;

// ── E: Cut Down ──────────────────────────────────────────────────────────────
const CUT_SHARDS_MIN = 3;
const CUT_SHARDS_PER = 10;
const SHARD_SPEED = 430;
const SHARD_LIFE = 0.75;
const SHARD_DMG = 6;

// ── R ────────────────────────────────────────────────────────────────────────
const R_CD = 8000;
const TEAR_CD = 7000;
const BOND_CD = 6000;
const TEAR_RANGE = 210;
const TEAR_MS = 190;
const TEAR_SLASHES = 7;
const TEAR_GAP_MS = 95;
const TEAR_DMG = 4;
const TEAR_FRAIL = 30;
const TEAR_FRAIL_MS = 6000;
/** Bond order by size: single (long, weak), double, triple (short, strong). */
const BOND_LEN = { small: 140, medium: 105, large: 80 } as const;
const BOND_HP = { small: 20, medium: 40, large: 65 } as const;
const BOND_ORDER = { small: 1, medium: 2, large: 3 } as const;
const BOND_SPIN = 2.2;
const BOND_PICKUP_R = 230;
const BONDED_ELECTRONS = 4;
const RAM_DMG = 9;
const RAM_COST = 6;
const RAM_GAP_MS = 600;
const ATOM_E_DMG = 5;
const ATOM_HIT_GAP_MS = 300;
const NUC_R = 10;
const ATOM_ORBIT = 26;
const ATOM_BLAST_R = 75;
const ATOM_BLAST_DMG = 16;
const DROPPED_LIFE_MS = 14000;
const DROP_DAMP = 1.6;
const CLOBBER_R = 105;
const CLOBBER_HALF = 0.9;
const CLOBBER_DMG = 16;
const CLOBBER_STUN_MS = 900;
const CLOBBER_MS = 5000;
const CLOBBER_SLOW = 0.6;
const CLOBBER_INFLATE = 1.6;

// ── F ────────────────────────────────────────────────────────────────────────
const F_CD = 12000;
const DRAIN_CD = 8000;
const CONSUME_CD = 11000;
const SLIP_MS = 4000;
const SLIP_SIZE = 0.25;
/** The rest of the game runs at this speed during Atom Slip (offline); the slipper is compensated. */
const SLIP_GAME_SPEED = 1 / 3;
const SLIP_ZOOM = 0.75;
const DRAIN_RANGE = 180;
const DRAIN_MS = 170;
const DRAIN_DMG = 6;
const DRAIN_ELECTRONS = 3;
const UNSTABLE_MS = 6000;
const UNSTABLE_VULN = 1.25;
const SPIN_BOOST_MS = 3000;
const SPIN_FADE_MS = 2000;
const CONSUME_R = 95;
const CONSUME_HALF = 0.8;
const CONSUME_MS = 3500;
const ACID_DPS = 7;
const GUT_CUT = 0.2;
const SPIT_SPEED = 520;

// ── Q ────────────────────────────────────────────────────────────────────────
const INVADE_RANGE = 380;
const INVADE_AIM_SNAP = 160;
const LEAP_MS = 380;
const INSIDE_MAX_MS = 10000;
/** The body's inside, in its own coordinates (drawn centred on the screen at 1:1). */
const IR = 260;
const HEART_R = 46;
const VESSELS = 6;
const VESSEL_HP = 3;
const VESSEL_HIT_DMG = 3;
const VESSEL_SEVER_DMG = 8;
const HEART_HIT_DMG = 4;
const ALL_SEVERED_DMG = 45;
const HEART_FRAIL_MS = 1500;
const ME_R = 9;
const ME_SPEED = 240;
const INNER_SLASH_R = 36;
const INNER_SLASH_MS = 260;
/** Kicked out: the meter only starts after this, and fills with how fast the host moves. */
const EJECT_GRACE_MS = 2500;
const EJECT_SPEED_REF = 220;
const EJECT_FILL_S = 2.6;
const SPLIT_DMG = 20;
const SPLIT_LASER_W = 22;
const SPLIT_BLAST_R = 170;
const SPLIT_BLAST_DMG = 30;
const SPLIT_GAP = 46;
const TWIN_HP_FRAC = 0.35;
const TWIN_MERGE_MS = 380;
const GIANT_MOVE_MS = 450;
const GIANT_GROW_MS = 1400;
const GIANT_HOLD_MS = 350;
const GIANT_SHRINK_MS = 500;
const GIANT_TOUCH_DMG = 10;
const GIANT_SMASH_DMG = 30;
const GIANT_STUN_MS = 2500;
const GIANT_ARMOR = 0.5;

// Focuses
/** Quark: stay small. A Dash Cut that lands is ready again sooner. */
const QUARK_RANGE = 200;
const QUARK_HIT_CD = 500;
const QUARK_FRAIL = 50;
const QUARK_GROW = 0.6;
const QUARK_SHARD_DMG = 3;
/** Covalent: bonds feed the shells that hold them. */
const COVALENT_RAM_ELECTRONS = 2;
const COVALENT_BOND_CD = 3600;
const COVALENT_BLAST_DMG = 24;
const COVALENT_SLASH_DMG = 8;
const COVALENT_BOT_BONDS = 5;
/** Fission: grow fast, cut often, and every cut hurries the rest. */
const FISSION_GROW = 1.6;
const FISSION_SHARDS = 2;
const FISSION_REFUND_MS = 4000;
/** What a slam hits for in Fission and Covalent. */
const LIGHT_SLAM_DMG = 13;

interface Pt { x: number; y: number }

/** Where a cast comes from: the Atom itself, or (Atomic Split) its other half. */
type Who = 'main' | 'twin';

interface Electron { shell: number; ring: number; ph: number; born: number; fx: number; fy: number; pull: number; px: number; py: number }

interface Atom {
  owner: Owner;
  x: number; y: number; vx: number; vy: number;
  electrons: number[];
  spin: number;
  seed: number;
  /** Ram cooldown per enemy. */
  hits: Map<Fighter, number>;
  /** Electron-strip cooldown per enemy. */
  zaps: Map<Fighter, number>;
  bond: Bond | null;
  droppedAt: number;
  dead: boolean;
}

interface Bond { atom: Atom; hp: number; maxHp: number; slot: number; reel: number }

interface Dash {
  kind: 'click' | 'tear' | 'drain';
  sx: number; sy: number; ex: number; ey: number;
  t0: number; ms: number; ang: number;
  hit: Set<Fighter>;
  landed?: boolean;
}

interface Twin {
  x: number; y: number;
  hp: number; maxHp: number;
  lastFx: number; lastFy: number;
  merging: number;
  dash: Dash | null;
  avatar: BaseAvatar | null;
}

interface Flyer { owner: Owner; sx: number; sy: number; t0: number; ms: number }
interface Shard { owner: Owner; x: number; y: number; vx: number; vy: number; life: number; seed: number }
interface Barrage { owner: Owner; victim: Fighter; left: number; nextAt: number; seed: number }
interface Fx {
  kind: 'blast' | 'pop' | 'slash' | 'slam' | 'bite' | 'beam-fire' | 'cut';
  owner: Owner; x: number; y: number; r: number; ang: number; born: number; ms: number; seed: number; big: boolean;
}

interface Vessel { ang: number; hp: number; seed: number; hurtAt: number }
interface InnerFx { x: number; y: number; born: number; ang: number; kind: 'slash' | 'spray' }

interface Invasion {
  victim: Fighter;
  phase: 'leap' | 'inside';
  t0: number;
  sx: number; sy: number;
  body: number;
  me: { x: number; y: number; vx: number; vy: number; face: number };
  vessels: Vessel[];
  heartHurtAt: number;
  fx: InnerFx[];
  nextSlashAt: number;
  eject: number;
  lastVx: number; lastVy: number;
  inHeart: boolean;
  botThinkAt: number;
  botGoal: Pt | null;
  wasInvisible: boolean;
  hidden: boolean;
}

interface Stomach { victims: Array<{ f: Fighter; wasInvisible: boolean; seed: number }>; until: number; ang: number }

interface Giant {
  phase: 'move' | 'grow' | 'hold' | 'shrink';
  t0: number;
  sx: number; sy: number; cx: number; cy: number;
  r: number;
  touched: Set<Fighter>;
  smashed: Set<Fighter>;
}

interface Side {
  size: number;
  growing: boolean;
  applied: number;
  sentSize: number;
  sizeSentAt: number;
  electrons: Electron[];
  bonds: Bond[];
  bondTier: AtomTier;
  bondSpin: number;
  spinBoostAt: number;
  dash: Dash | null;
  slipUntil: number;
  stomach: Stomach | null;
  intr: Invasion | null;
  giant: Giant | null;
  twin: Twin | null;
}
const makeSide = (): Side => ({
  size: SIZE_START, growing: false, applied: 1, sentSize: SIZE_START, sizeSentAt: 0, electrons: [], bonds: [],
  bondTier: 'medium', bondSpin: 0, spinBoostAt: -1e9, dash: null, slipUntil: 0, stomach: null, intr: null, giant: null,
  twin: null,
});

interface Mark { owner: Owner; until: number }

/**
 * Atom — a fighter who is an atom, and whose size is its whole kit. See `src/elements/atom.ts`.
 *
 * - **Massive** (passive): hold space to grow (0.5×–2×; `Fighter.atomSizeMult`, the rig through
 *   `setRigScale`). Bigger is slower and takes less damage (`Fighter.atomArmorMult`). Below 0.85× the
 *   Atom is *small*, from 1.45× *large*, *medium* between; every slot but E changes with the size.
 * - **Click**: small Dash Cut (a dash that cuts, then a slash); medium Electron Shells (2 / 8 / 18,
 *   consumed on a hit); large Slam.
 * - **Cut Down** (E): half the size, the lost mass flung off as shards.
 * - **R**: small Muscle Tear (dash; a barrage of slashes; `Fighter.atomFrailHp`, blood-red health that
 *   takes 50% more); medium Bond (kit-owned bonded atoms orbiting on single/double/triple bonds by size,
 *   ramming and losing electrons; a broken bond drops the atom, a Bond near it picks it up again; as many
 *   bonds as electrons in the outer shell); large Clobber (stun, slow, `Fighter.atomInflateMult`).
 * - **F**: small Atom Slip (tiny, camera in, the world slowed offline); medium Fluorine Drain (dash, +3
 *   electrons a victim, Unstable: `Fighter.atomVulnMult` and homing electrons, a spin boost); large
 *   Consume (`Fighter.atomSwallowedBy`; acid; `Fighter.atomHitFilter` cuts hits from inside to 20%).
 * - **Q**: small Invade (`Fighter.atomInside`; heart, vessels and frail health inside; the host shakes
 *   the Atom out by moving); medium Atomic Split (a kit-owned twin that copies every cast it can; recast
 *   to recombine — no charge); large Super-Size Me (fills the arena, wall smash and stun).
 *
 * Online, casts replay on both machines; the owner's sim alone deals damage, and the victim's machine
 * moves the victim. Relays: `atm-sz:N` (size ×100), `atm-cl:ms`, `atm-fr:hp:ms`, `atm-un:ms`,
 * `atm-eat:ms`, `atm-spit`, `atm-ix`, `atm-rc`, `atm-tx`. Invasion: `api.enemies`.
 */
export class AtomKit implements KitModule {
  readonly id = ATOM_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: ColorFn;
  private readonly ncol: ColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private backGfx: Phaser.GameObjects.Graphics | null = null;
  private fxGfx: Phaser.GameObjects.Graphics | null = null;
  private topGfx: Phaser.GameObjects.Graphics | null = null;
  private overlay: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private atoms: Atom[] = [];
  private flyers: Flyer[] = [];
  private shards: Shard[] = [];
  private barrages: Barrage[] = [];
  private fx: Fx[] = [];
  private unstable = new Map<Fighter, Mark>();
  private clobbered = new Map<Fighter, Mark>();
  /** Every body this kit has written an `atom*` field on, to hand them back. */
  private touched = new Set<Fighter>();
  private t = 0;
  private barsTier = '';

  // Atom Slip's camera and clock.
  private camRef: Phaser.Cameras.Scene2D.Camera | null = null;
  private camZoomF = 1;
  private camDX = 0;
  private camDY = 0;
  private drama = 0;
  private slowed = false;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): ColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private atomAv(owner: Owner): AtomAvatar | null { const a = this.avatar(owner); return a instanceof AtomAvatar ? a : null; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }

  private focus(owner: Owner, name: 'quark' | 'covalent' | 'fission'): boolean {
    return this.api.hasFocus(owner, `atom-${name}`);
  }
  private growRate(owner: Owner): number {
    return GROW_RATE * (this.focus(owner, 'quark') ? QUARK_GROW : this.focus(owner, 'fission') ? FISSION_GROW : 1);
  }
  private dashRange(owner: Owner): number { return this.focus(owner, 'quark') ? QUARK_RANGE : DASH_RANGE; }
  private slamDmg(owner: Owner): number { return this.focus(owner, 'fission') || this.focus(owner, 'covalent') ? LIGHT_SLAM_DMG : SLAM_DMG; }

  private isAtom(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === ATOM_ELEMENT_ID : this.api.npcElementId === ATOM_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** The side that owns `f` as a duellist, if any. */
  private ownerOfFighter(f: Fighter): Owner | null {
    return f === this.api.player ? 'player' : f === this.api.npc ? 'npc' : null;
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f) && !f.glassAway && !f.atomInside && !f.atomSwallowedBy);
  }

  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.atomAv(owner);
    if (av) av.flare = 1;
  }

  private clamp(x: number, y: number, pad: number): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number, aoe = false, dot = false): void {
    if (!this.simulates(owner) || !this.alive(f) || dmg <= 0) return;
    f.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe, dot });
  }

  private addFx(kind: Fx['kind'], owner: Owner, x: number, y: number, r: number, ms: number, ang = 0, big = false): void {
    this.fx.push({ kind, owner, x, y, r, ang, born: this.now, ms, seed: Math.random() * TAU, big });
  }

  private blast(owner: Owner, x: number, y: number, baseR: number, dmg: number, big: boolean): void {
    const r = splashOf(this.fighter(owner), baseR);
    for (const e of this.targetsOf(owner)) {
      if (Math.hypot(e.x - x, e.y - y) <= r + this.bodyR(e) * 0.6) this.hurt(owner, e, dmg, x, y, true);
    }
    if (this.simulates(owner)) this.api.notifyAoe(x, y, r, owner, dmg);
    this.addFx('blast', owner, x, y, r, big ? 620 : 460, 0, big);
    this.sfx(owner, big ? 'explosion-medium' : 'explosion-small', x, big ? 1 : 1.2, big ? 0.6 : 0.45);
    this.api.scene.cameras.main.shake(big ? 160 : 90, big ? 0.005 : 0.003);
  }

  private nearestTarget(owner: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = within;
    for (const f of this.targetsOf(owner)) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private aimAt(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return { x: p.worldX, y: p.worldY };
    }
    const tg = this.nearestTarget(owner, f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    const a = this.aimAt(owner);
    return a.x === f.x && a.y === f.y ? f.facingAngle : Math.atan2(a.y - f.y, a.x - f.x);
  }

  private stun(f: Fighter, ms: number): void {
    if (!this.alive(f) || f.unstoppable) return;
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    if (f !== this.api.player) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
  }

  private stunned(f: Fighter): boolean { return Date.now() < f.stunnedUntil; }

  private makeFrail(f: Fighter, amount: number, ms: number): void {
    if (!this.alive(f)) return;
    f.atomFrailHp = Math.min(f.hp, Math.max(f.atomFrailHp, amount));
    f.atomFrailUntil = Math.max(f.atomFrailUntil, Date.now() + ms);
  }

  // ── Bodies (the Atom and its other half) ───────────────────────────────────

  private posOf(owner: Owner, who: Who): Pt {
    if (who === 'twin') { const tw = this.side(owner).twin; if (tw) return { x: tw.x, y: tw.y }; }
    const f = this.fighter(owner);
    return { x: f.x, y: f.y };
  }

  private moveBody(owner: Owner, who: Who, x: number, y: number): void {
    const f = this.fighter(owner);
    const p = this.clamp(x, y, this.bodyR(f) + 2);
    if (who === 'twin') {
      const tw = this.side(owner).twin;
      if (tw) { tw.x = p.x; tw.y = p.y; }
      return;
    }
    if (this.owns(f)) (f.body as Phaser.Physics.Arcade.Body | null)?.reset(p.x, p.y);
  }

  /** Every body a cast goes off from: the Atom, and its other half while split. */
  private bodiesOf(owner: Owner): Who[] {
    const tw = this.side(owner).twin;
    return tw && !tw.merging ? ['main', 'twin'] : ['main'];
  }

  // ── Size ───────────────────────────────────────────────────────────────────

  tier(owner: Owner): AtomTier {
    const s = this.side(owner).size;
    return s < SMALL_BELOW ? 'small' : s >= LARGE_FROM ? 'large' : 'medium';
  }

  /** Size × whatever is shrinking or swelling the body this moment (Slip, the leap into a body). */
  private shownSize(owner: Owner): number {
    const s = this.side(owner);
    if (s.intr?.phase === 'leap') return s.size * (1 - Math.min(1, (this.now - s.intr.t0) / LEAP_MS) * 0.85);
    if (this.now < s.slipUntil) return SLIP_SIZE;
    return s.size;
  }

  private sizeSpeed(owner: Owner): number {
    const s = this.side(owner).size;
    return s < 1 ? 1 + (1 - s) * SMALL_SPEED : 1 - (s - 1) * BIG_SLOW;
  }

  private sizeArmor(owner: Owner): number {
    const s = this.side(owner);
    let m = s.size > 1 ? 1 - (s.size - 1) * BIG_ARMOR : 1;
    if (s.giant) m *= GIANT_ARMOR;
    return m;
  }

  /** Set the size directly (the online relay). */
  setSize(owner: Owner, v: number): void {
    this.side(owner).size = Phaser.Math.Clamp(v, SIZE_MIN, SIZE_MAX);
  }

  /** Whether the body may grow right now. */
  private canGrow(owner: Owner): boolean {
    const s = this.side(owner);
    return !s.intr && !s.giant && !s.dash && this.now >= s.slipUntil;
  }

  private tickSize(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!f) return;
    const atom = this.isAtom(owner);
    if (atom && s.growing && this.canGrow(owner) && this.simulates(owner)) s.size = Math.min(SIZE_MAX, s.size + this.growRate(owner) * dt);
    const want = atom ? this.shownSize(owner) : 1;
    const eased = s.applied + (want - s.applied) * Math.min(1, SIZE_EASE * dt);
    const shown = Math.abs(want - eased) < 0.003 ? want : eased;
    if (Math.abs(shown - s.applied) > 0.003 || (shown === 1 && s.applied !== 1)) {
      s.applied = shown;
      f.atomSizeMult = shown;
      if (f.active && f.body) f.applySizeMult();
    }
    this.avatar(owner)?.setRigScale(shown);
    if (owner === 'player' && atom) this.syncSize(false);
  }

  /** Online: the size the other machine should see. `force` sends it now (before a cast). */
  private syncSize(force: boolean): void {
    const s = this.side('player');
    if (!this.online || !this.isAtom('player')) return;
    if (Math.abs(s.size - s.sentSize) <= 0.005) return;
    if (!force && this.now - s.sizeSentAt < SIZE_SEND_MS) return;
    s.sentSize = s.size;
    s.sizeSentAt = this.now;
    this.send(`atm-sz:${Math.round(s.size * 100)}`);
  }

  // ── State reads ────────────────────────────────────────────────────────────

  electronCount(owner: Owner): number { return this.side(owner).electrons.length; }
  private shellCount(owner: Owner, shell: number): number { return this.side(owner).electrons.filter((e) => e.shell === shell).length; }

  /** Electrons in the outermost shell that has any: the most bonds this side can hold (at least 1). */
  bondCap(owner: Owner): number {
    for (let i = SHELLS.length - 1; i >= 0; i--) {
      const n = this.shellCount(owner, i);
      if (n) return n;
    }
    return 1;
  }

  private shellR(owner: Owner, shell: number): number {
    const f = this.fighter(owner);
    return (f ? this.bodyR(f) : 20) + SHELL_PAD + SHELL_STEP * shell;
  }

  private spinMult(owner: Owner): number {
    const age = this.now - this.side(owner).spinBoostAt;
    if (age < SPIN_BOOST_MS) return 2;
    if (age < SPIN_BOOST_MS + SPIN_FADE_MS) return 2 - (age - SPIN_BOOST_MS) / SPIN_FADE_MS;
    return 1;
  }

  /** Busy with something that owns the body: no casting, no walking. */
  busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!(s.dash || s.intr || s.giant);
  }

  private shellsFull(owner: Owner): boolean { return this.electronCount(owner) >= SHELLS.reduce((a, b) => a + b, 0); }

  canClick(owner: Owner): boolean {
    if (this.busy(owner)) return false;
    return this.tier(owner) !== 'medium' || !this.shellsFull(owner);
  }

  canCut(owner: Owner): boolean { return !this.busy(owner) && this.side(owner).size > SIZE_MIN + 0.06; }

  isUnstable(f: Fighter): boolean { const m = this.unstable.get(f); return !!m && this.now < m.until; }
  isClobbered(f: Fighter): boolean { const m = this.clobbered.get(f); return !!m && this.now < m.until; }
  split(owner: Owner): boolean { return !!this.side(owner).twin; }

  /** Dropped atoms Bond could pick up from here. */
  private droppedNear(owner: Owner): Atom[] {
    const f = this.fighter(owner);
    return this.atoms.filter((a) => !a.dead && !a.bond && a.electrons.length && Math.hypot(a.x - f.x, a.y - f.y) <= BOND_PICKUP_R)
      .sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y));
  }

  /** Who Invade would jump into: the enemy nearest the aim, else nearest the caster, in reach. */
  invadeTarget(owner: Owner, tx: number, ty: number): Fighter | null {
    const f = this.fighter(owner);
    if (!this.alive(f)) return null;
    const inReach = this.targetsOf(owner).filter((e) => Math.hypot(e.x - f.x, e.y - f.y) <= INVADE_RANGE);
    let best: Fighter | null = null;
    let bd = INVADE_AIM_SNAP;
    for (const e of inReach) {
      const d = Math.hypot(e.x - tx, e.y - ty);
      if (d < bd) { bd = d; best = e; }
    }
    if (best) return best;
    bd = Infinity;
    for (const e of inReach) {
      const d = Math.hypot(e.x - f.x, e.y - f.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** Whether a Q press does anything now (Invade needs someone in reach; split recombines). */
  canQ(owner: Owner, tx: number, ty: number): boolean {
    if (this.busy(owner)) return false;
    const tier = this.tier(owner);
    if (tier === 'small') return !!this.invadeTarget(owner, tx, ty);
    return true;
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  private cdRefund(owner: Owner, id: string, full: number, want: number): void {
    if (want >= full || !this.simulates(owner)) return;
    const f = this.fighter(owner);
    f.reduceCooldown(id, (full - want) * (f.focusCooldown?.(id) ?? 1));
  }

  private beginCast(owner: Owner): boolean {
    if (owner === 'player') this.syncSize(true);
    return this.alive(this.fighter(owner));
  }

  /** Click. */
  doClick(owner: Owner, tx: number, ty: number): void {
    if (!this.beginCast(owner)) return;
    const tier = this.tier(owner);
    for (const who of this.bodiesOf(owner)) {
      const o = this.posOf(owner, who);
      const ang = Math.atan2(ty - o.y, tx - o.x);
      if (tier === 'small') this.startDash(owner, who, 'click', ang, this.dashRange(owner), DASH_MS);
      else if (tier === 'medium') this.addElectron(owner, who);
      else this.slam(owner, who);
    }
    if (tier === 'small') this.cdRefund(owner, ATOM_ID.click, CLICK_CD, DASH_CD);
    if (tier === 'medium') this.cdRefund(owner, ATOM_ID.click, CLICK_CD, ELECTRON_CD);
  }

  /** E: Cut Down. */
  doCut(owner: Owner): void {
    if (!this.beginCast(owner)) return;
    const s = this.side(owner);
    const before = s.size;
    s.size = Math.max(SIZE_MIN, s.size / 2);
    const lost = before - s.size;
    const fission = this.focus(owner, 'fission');
    const n = (CUT_SHARDS_MIN + Math.round(lost * CUT_SHARDS_PER)) * (fission ? FISSION_SHARDS : 1);
    if (fission && this.simulates(owner)) for (const id of [ATOM_ID.r, ATOM_ID.f]) this.fighter(owner).reduceCooldown(id, FISSION_REFUND_MS);
    for (const who of this.bodiesOf(owner)) {
      const o = this.posOf(owner, who);
      const r = this.bodyR(this.fighter(owner));
      const spin = Math.random() * TAU;
      for (let i = 0; i < n; i++) {
        const a = spin + (i / n) * TAU + (Math.random() - 0.5) * 0.3;
        const sp = SHARD_SPEED * (0.8 + Math.random() * 0.4);
        this.shards.push({ owner, x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: SHARD_LIFE, seed: Math.random() });
      }
      this.addFx('pop', owner, o.x, o.y, r + 14, 320, 0, true);
    }
    this.flare(owner);
    this.avatar(owner)?.play('flex');
    this.sfx(owner, 'crystal-shatter', this.fighter(owner).x, 1.4, 0.5);
    this.sfx(owner, 'whoosh', this.fighter(owner).x, 1.5, 0.35);
  }

  /** R. */
  doR(owner: Owner, tx: number, ty: number): void {
    if (!this.beginCast(owner)) return;
    const tier = this.tier(owner);
    if (tier === 'medium') { this.bond(owner); this.cdRefund(owner, ATOM_ID.r, R_CD, this.focus(owner, 'covalent') ? COVALENT_BOND_CD : BOND_CD); return; }
    for (const who of this.bodiesOf(owner)) {
      const o = this.posOf(owner, who);
      const ang = Math.atan2(ty - o.y, tx - o.x);
      if (tier === 'small') this.startDash(owner, who, 'tear', ang, TEAR_RANGE, TEAR_MS);
      else this.clobber(owner, who, ang);
    }
    if (tier === 'small') this.cdRefund(owner, ATOM_ID.r, R_CD, TEAR_CD);
  }

  /** F. */
  doF(owner: Owner, tx: number, ty: number): void {
    if (!this.beginCast(owner)) return;
    const tier = this.tier(owner);
    const f = this.fighter(owner);
    if (tier === 'small') {
      this.side(owner).slipUntil = this.now + SLIP_MS;
      this.flare(owner);
      this.addFx('pop', owner, f.x, f.y, 30, 360, 0, true);
      this.sfx(owner, 'teleport', f.x, 1.8, 0.45);
      return;
    }
    if (tier === 'large') {
      this.consume(owner, Math.atan2(ty - f.y, tx - f.x));
      this.cdRefund(owner, ATOM_ID.f, F_CD, CONSUME_CD);
      return;
    }
    for (const who of this.bodiesOf(owner)) {
      const o = this.posOf(owner, who);
      this.startDash(owner, who, 'drain', Math.atan2(ty - o.y, tx - o.x), DRAIN_RANGE, DRAIN_MS);
    }
    this.side(owner).spinBoostAt = this.now;
    this.cdRefund(owner, ATOM_ID.f, F_CD, DRAIN_CD);
  }

  /** Q. A split Atom's recast is `recombine`, never a cast. */
  doQ(owner: Owner, tx: number, ty: number): void {
    if (!this.beginCast(owner)) return;
    const tier = this.tier(owner);
    if (tier === 'small') this.invade(owner, tx, ty);
    else if (tier === 'medium') this.atomicSplit(owner);
    else this.superSize(owner);
  }

  // ── Click pieces ───────────────────────────────────────────────────────────

  private startDash(owner: Owner, who: Who, kind: Dash['kind'], ang: number, range: number, ms: number): void {
    const s = this.side(owner);
    const o = this.posOf(owner, who);
    const f = this.fighter(owner);
    const end = this.clamp(o.x + Math.cos(ang) * range, o.y + Math.sin(ang) * range, this.bodyR(f) + 2);
    const dash: Dash = { kind, sx: o.x, sy: o.y, ex: end.x, ey: end.y, t0: this.now, ms, ang, hit: new Set() };
    if (who === 'twin') { if (s.twin) s.twin.dash = dash; } else s.dash = dash;
    if (who === 'main') this.avatar(owner)?.play('dash', ang);
    this.flare(owner);
    this.sfx(owner, kind === 'drain' ? 'magnet-pull' : 'whoosh', o.x, kind === 'tear' ? 1.4 : 1.7, 0.45);
  }

  /** Quark: the first hit of a Dash Cut brings the next one forward. */
  private dashLanded(owner: Owner, who: Who, dash: Dash): void {
    if (dash.landed || who !== 'main') return;
    dash.landed = true;
    if (this.focus(owner, 'quark')) this.cdRefund(owner, ATOM_ID.click, DASH_CD, QUARK_HIT_CD);
  }

  private tickDash(owner: Owner, who: Who, dash: Dash): boolean {
    const k = Math.min(1, (this.now - dash.t0) / dash.ms);
    const e = 1 - (1 - k) * (1 - k);
    const x = dash.sx + (dash.ex - dash.sx) * e;
    const y = dash.sy + (dash.ey - dash.sy) * e;
    this.moveBody(owner, who, x, y);
    const me = this.bodyR(this.fighter(owner));
    for (const tg of this.targetsOf(owner)) {
      if (dash.hit.has(tg) || Math.hypot(tg.x - x, tg.y - y) > me + this.bodyR(tg) + 4) continue;
      dash.hit.add(tg);
      if (dash.kind === 'click') {
        this.hurt(owner, tg, DASH_DMG, x, y);
        this.dashLanded(owner, who, dash);
        this.addFx('cut', owner, tg.x, tg.y, this.bodyR(tg) * 2.4, 260, dash.ang + 0.5);
        this.sfx(owner, 'slash', tg.x, 1.5, 0.45);
      } else if (dash.kind === 'tear') {
        this.barrages.push({ owner, victim: tg, left: TEAR_SLASHES, nextAt: this.now, seed: Math.random() * TAU });
        if (this.simulates(owner)) {
          const frail = this.focus(owner, 'quark') ? QUARK_FRAIL : TEAR_FRAIL;
          this.makeFrail(tg, frail, TEAR_FRAIL_MS);
          if (tg === this.api.npc && owner === 'player') this.send(`atm-fr:${frail}:${TEAR_FRAIL_MS}`);
        }
        this.sfx(owner, 'slash', tg.x, 1.1, 0.55);
      } else {
        this.hurt(owner, tg, DRAIN_DMG, x, y);
        this.unstable.set(tg, { owner, until: this.now + UNSTABLE_MS });
        if (tg === this.api.npc && owner === 'player') this.send(`atm-un:${UNSTABLE_MS}`);
        for (let i = 0; i < DRAIN_ELECTRONS; i++) this.flyers.push({ owner, sx: tg.x + (Math.random() - 0.5) * 20, sy: tg.y + (Math.random() - 0.5) * 20, t0: this.now + i * 60, ms: 420 });
        this.sfx(owner, 'dark-drain', tg.x, 1.5, 0.45);
      }
    }
    if (k < 1) return true;
    if (dash.kind === 'click') {
      // The slash that ends the dash.
      for (const tg of this.targetsOf(owner)) {
        const d = Math.hypot(tg.x - x, tg.y - y);
        if (d > DASH_SLASH_R + this.bodyR(tg)) continue;
        if (d > 16 && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(tg.y - y, tg.x - x) - dash.ang)) > DASH_SLASH_HALF) continue;
        this.hurt(owner, tg, this.focus(owner, 'covalent') ? COVALENT_SLASH_DMG : DASH_SLASH_DMG, x, y);
        this.dashLanded(owner, who, dash);
      }
      this.addFx('slash', owner, x + Math.cos(dash.ang) * 14, y + Math.sin(dash.ang) * 14, DASH_SLASH_R * 0.8, 240, dash.ang);
      if (who === 'main') this.avatar(owner)?.play('sweep', dash.ang);
      this.sfx(owner, 'slash', x, 1.25, 0.5);
    }
    return false;
  }

  private addElectron(owner: Owner, who: Who): void {
    if (this.shellsFull(owner)) return;
    const s = this.side(owner);
    let shell = 0;
    while (shell < SHELLS.length - 1 && this.shellCount(owner, shell) >= SHELLS[shell]) shell++;
    const av = who === 'main' ? this.avatar(owner) : null;
    const o = this.posOf(owner, who);
    const hand = av ? av.castHand() : o;
    s.electrons.push({ shell, ring: s.electrons.length % 3, ph: Math.random() * TAU, born: this.now, fx: hand.x, fy: hand.y, pull: 0, px: hand.x, py: hand.y });
    av?.play('punch', this.aimOf(owner));
    this.flare(owner);
    this.sfx(owner, 'zap', o.x, 1.7 + shell * 0.15, 0.28);
  }

  private slam(owner: Owner, who: Who): void {
    const o = this.posOf(owner, who);
    const f = this.fighter(owner);
    const r = splashOf(f, SLAM_R * Math.max(1, this.side(owner).size * 0.75) + this.bodyR(f) * 0.4);
    for (const tg of this.targetsOf(owner)) {
      const d = Math.hypot(tg.x - o.x, tg.y - o.y);
      if (d > r + this.bodyR(tg) * 0.6) continue;
      this.hurt(owner, tg, this.slamDmg(owner), o.x, o.y, true);
      if (this.owns(tg) && d > 1) (tg.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(((tg.x - o.x) / d) * SLAM_KNOCK, ((tg.y - o.y) / d) * SLAM_KNOCK);
    }
    if (this.simulates(owner)) this.api.notifyAoe(o.x, o.y, r, owner, this.slamDmg(owner));
    this.addFx('slam', owner, o.x, o.y, r, 480);
    if (who === 'main') this.avatar(owner)?.play('slam', this.aimOf(owner));
    this.flare(owner);
    this.sfx(owner, 'stone-slam', o.x, 1.1, 0.55);
    this.api.scene.cameras.main.shake(110, 0.004);
  }

  // ── R pieces ───────────────────────────────────────────────────────────────

  private newAtom(owner: Owner, x: number, y: number): Atom {
    const electrons: number[] = [];
    for (let i = 0; i < BONDED_ELECTRONS; i++) electrons.push((i / BONDED_ELECTRONS) * TAU + Math.random() * 0.4);
    const a: Atom = { owner, x, y, vx: 0, vy: 0, electrons, spin: Math.random() * TAU, seed: Math.random() * 10, hits: new Map(), zaps: new Map(), bond: null, droppedAt: 0, dead: false };
    this.atoms.push(a);
    return a;
  }

  private attach(owner: Owner, a: Atom): void {
    const s = this.side(owner);
    const tier = this.tier(owner);
    const f = this.fighter(owner);
    const bond: Bond = { atom: a, hp: BOND_HP[tier], maxHp: BOND_HP[tier], slot: 0, reel: Math.hypot(a.x - f.x, a.y - f.y) };
    a.bond = bond;
    a.owner = owner;
    a.droppedAt = 0;
    s.bonds.push(bond);
    s.bondTier = tier;
  }

  /** Too many bonds for the outer shell: the oldest let go. */
  private enforceCap(owner: Owner): void {
    const s = this.side(owner);
    const cap = this.bondCap(owner);
    while (s.bonds.length > cap) this.detach(owner, s.bonds[0], false);
  }

  private bond(owner: Owner): void {
    const f = this.fighter(owner);
    const ang = this.aimOf(owner);
    const off = this.bodyR(f) + NUC_R + 8;
    const p = this.clamp(f.x + Math.cos(ang) * off, f.y + Math.sin(ang) * off, NUC_R + 2);
    // A dropped atom close by is picked up as well, room permitting.
    const pick = this.droppedNear(owner)[0] ?? null;
    if (pick && this.side(owner).bonds.length + 2 <= this.bondCap(owner)) this.attach(owner, pick);
    this.attach(owner, this.newAtom(owner, p.x, p.y));
    this.enforceCap(owner);
    this.avatar(owner)?.play('clap', ang);
    this.flare(owner);
    this.sfx(owner, 'chain', f.x, 1.4, 0.5);
    this.sfx(owner, 'electric-charge', f.x, 1.2, 0.35);
  }

  private detach(owner: Owner, bond: Bond, snapped: boolean): void {
    const s = this.side(owner);
    s.bonds = s.bonds.filter((b) => b !== bond);
    const a = bond.atom;
    if (a.bond === bond) a.bond = null;
    if (a.dead) return;
    const f = this.fighter(owner);
    const ang = Math.atan2(a.y - f.y, a.x - f.x);
    const sp = BOND_SPIN * this.spinMult(owner) * Math.hypot(a.x - f.x, a.y - f.y);
    a.vx = -Math.sin(ang) * sp;
    a.vy = Math.cos(ang) * sp;
    a.droppedAt = this.now;
    if (snapped) {
      this.addFx('pop', owner, a.x, a.y, 22, 320, 0, true);
      this.sfx(owner, 'snap-back', a.x, 1.3, 0.5);
    }
  }

  private explodeAtom(a: Atom): void {
    if (a.dead) return;
    a.dead = true;
    if (a.bond) this.detach(a.owner, a.bond, false);
    this.blast(a.owner, a.x, a.y, ATOM_BLAST_R, this.focus(a.owner, 'covalent') ? COVALENT_BLAST_DMG : ATOM_BLAST_DMG, false);
  }

  private clobber(owner: Owner, who: Who, ang: number): void {
    const o = this.posOf(owner, who);
    const r = CLOBBER_R * Math.max(1, this.side(owner).size * 0.7);
    for (const tg of this.targetsOf(owner)) {
      const d = Math.hypot(tg.x - o.x, tg.y - o.y);
      if (d > r + this.bodyR(tg)) continue;
      if (d > 18 && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(tg.y - o.y, tg.x - o.x) - ang)) > CLOBBER_HALF) continue;
      this.hurt(owner, tg, CLOBBER_DMG, o.x, o.y);
      this.clobbered.set(tg, { owner, until: this.now + CLOBBER_MS });
      if (this.simulates(owner)) this.stun(tg, CLOBBER_STUN_MS);
      if (tg === this.api.npc && owner === 'player') this.send(`atm-cl:${CLOBBER_STUN_MS}`);
      this.addFx('pop', owner, tg.x, tg.y, this.bodyR(tg) + 16, 360, 0, true);
    }
    this.addFx('slash', owner, o.x + Math.cos(ang) * r * 0.45, o.y + Math.sin(ang) * r * 0.45, r * 0.6, 300, ang, true);
    if (who === 'main') this.avatar(owner)?.play('sweep', ang);
    this.flare(owner);
    this.sfx(owner, 'hit-heavy', o.x, 0.9, 0.6);
  }

  // ── F pieces ───────────────────────────────────────────────────────────────

  private consume(owner: Owner, ang: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const r = CONSUME_R * Math.max(1, s.size * 0.7);
    this.addFx('bite', owner, f.x, f.y, r, 420, ang);
    this.avatar(owner)?.play('clap', ang);
    this.sfx(owner, 'trap-snap', f.x, 0.8, 0.6);
    if (!this.simulates(owner)) return;
    const caught: Fighter[] = [];
    for (const tg of this.targetsOf(owner)) {
      const d = Math.hypot(tg.x - f.x, tg.y - f.y);
      if (d > r + this.bodyR(tg)) continue;
      if (d > 18 && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(tg.y - f.y, tg.x - f.x) - ang)) > CONSUME_HALF) continue;
      caught.push(tg);
    }
    if (!caught.length) return;
    this.swallow(owner, caught, ang);
    if (owner === 'player' && caught.includes(this.api.npc)) this.send(`atm-eat:${CONSUME_MS}`);
  }

  private swallow(owner: Owner, victims: Fighter[], ang: number): void {
    const s = this.side(owner);
    if (!s.stomach) s.stomach = { victims: [], until: this.now + CONSUME_MS, ang };
    for (const v of victims) {
      if (s.stomach.victims.some((e) => e.f === v)) continue;
      s.stomach.victims.push({ f: v, wasInvisible: v.forceInvisible, seed: Math.random() * TAU });
      v.atomSwallowedBy = this.fighter(owner);
      v.forceInvisible = true;
      v.setAlpha(0);
      this.touched.add(v);
    }
    s.stomach.until = this.now + CONSUME_MS;
    this.sfx(owner, 'slime-splat', this.fighter(owner).x, 1, 0.6);
  }

  private spit(owner: Owner): void {
    const s = this.side(owner);
    const st = s.stomach;
    if (!st) return;
    s.stomach = null;
    const f = this.fighter(owner);
    const ang = this.alive(f) ? this.aimOf(owner) : st.ang;
    for (const e of st.victims) {
      const v = e.f;
      v.atomSwallowedBy = null;
      v.forceInvisible = e.wasInvisible;
      if (!v.active) continue;
      v.setAlpha(v.forceInvisible ? 0 : 1);
      if (!this.owns(v)) continue;
      const d = this.bodyR(f) + this.bodyR(v) + 12;
      const p = this.clamp(f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d, this.bodyR(v) + 2);
      const body = v.body as Phaser.Physics.Arcade.Body | null;
      body?.reset(p.x, p.y);
      body?.setVelocity(Math.cos(ang) * SPIT_SPEED, Math.sin(ang) * SPIT_SPEED);
    }
    this.addFx('pop', owner, f.x + Math.cos(ang) * this.bodyR(f), f.y + Math.sin(ang) * this.bodyR(f), 26, 360, 0, true);
    this.sfx(owner, 'slime-splat', f.x, 0.9, 0.55);
  }

  private tickStomach(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const st = s.stomach;
    const f = this.fighter(owner);
    if (f) f.atomHitFilter = null;
    if (!st) return;
    if (!this.alive(f) || this.now >= st.until) { this.spit(owner); return; }
    st.victims = st.victims.filter((e) => {
      if (e.f.active && e.f.hp > 0) return true;
      e.f.atomSwallowedBy = null;
      e.f.forceInvisible = e.wasInvisible;
      return false;
    });
    if (!st.victims.length) { s.stomach = null; return; }
    for (const e of st.victims) {
      const v = e.f;
      if (this.owns(v)) {
        const body = v.body as Phaser.Physics.Arcade.Body | null;
        body?.reset(f.x, f.y);
      }
      this.hurtDot(owner, v, ACID_DPS * dt);
    }
    // Their blows from inside barely land.
    const inside = st.victims.map((e) => e.f);
    f.atomHitFilter = (amount, opts) => {
      if (opts?.netApplied) return amount;
      const src = opts?.source;
      if (src && inside.some((v) => v === src)) return amount * GUT_CUT;
      if (!src && opts?.sourceX !== undefined && opts.sourceY !== undefined && Math.hypot(opts.sourceX - f.x, opts.sourceY - f.y) <= this.bodyR(f) + 8) return amount * GUT_CUT;
      if (!src && opts?.sourceX === undefined && !this.api.isInvasion) return amount * GUT_CUT;
      return amount;
    };
  }

  /** Damage over time, banked until it makes a whole point. */
  private dotBank = new Map<Fighter, number>();
  private hurtDot(owner: Owner, f: Fighter, amount: number): void {
    if (!this.simulates(owner)) return;
    const bank = (this.dotBank.get(f) ?? 0) + amount;
    const whole = Math.floor(bank);
    this.dotBank.set(f, bank - whole);
    if (whole > 0) this.hurt(owner, f, whole, f.x, f.y, false, true);
  }

  // ── Q pieces ───────────────────────────────────────────────────────────────

  private invade(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.intr || !this.alive(f)) return;
    const v = this.invadeTarget(owner, tx, ty);
    if (!v) return;
    for (const b of [...s.bonds]) this.detach(owner, b, false);
    const vessels: Vessel[] = [];
    const turn = Math.random() * TAU;
    for (let i = 0; i < VESSELS; i++) vessels.push({ ang: turn + (i / VESSELS) * TAU + (Math.random() - 0.5) * 0.3, hp: VESSEL_HP, seed: Math.random() * TAU, hurtAt: 0 });
    s.intr = {
      victim: v, phase: 'leap', t0: this.now, sx: f.x, sy: f.y, body: this.bodyColorOf(v),
      me: { x: 0, y: IR * 0.72, vx: 0, vy: 0, face: -Math.PI / 2 }, vessels, heartHurtAt: 0, fx: [],
      nextSlashAt: 0, eject: 0, lastVx: v.x, lastVy: v.y, inHeart: false, botThinkAt: 0, botGoal: null,
      wasInvisible: f.forceInvisible, hidden: false,
    };
    this.avatar(owner)?.play('dash', Math.atan2(v.y - f.y, v.x - f.x));
    this.flare(owner);
    this.sfx(owner, 'teleport', f.x, 1.5, 0.5);
    this.sfx(owner, 'boing', f.x, 1.6, 0.3);
  }

  private bodyColorOf(f: Fighter): number {
    const husk = (f as unknown as { variant?: { color?: number } }).variant;
    if (husk && typeof husk.color === 'number') return husk.color;
    const id = f === this.api.npc ? this.api.npcElementId : f === this.api.player ? this.api.elementId : null;
    return (id && findElementDef(id)?.color) || 0xc0506a;
  }

  private atomicSplit(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.twin) return;
    const b = this.api.bounds;
    // The laser: straight across the arena through the Atom.
    this.addFx('beam-fire', owner, b.left, f.y, b.right, 700);
    for (const tg of this.targetsOf(owner)) {
      if (Math.abs(tg.y - f.y) <= SPLIT_LASER_W + this.bodyR(tg)) this.hurt(owner, tg, SPLIT_DMG, tg.x, f.y);
    }
    this.blast(owner, f.x, f.y, SPLIT_BLAST_R, SPLIT_BLAST_DMG, true);
    const up = this.clamp(f.x, f.y - SPLIT_GAP, this.bodyR(f) + 2);
    const down = this.clamp(f.x, f.y + SPLIT_GAP, this.bodyR(f) + 2);
    this.moveBody(owner, 'main', up.x, up.y);
    const maxHp = Math.round(f.maxHp * TWIN_HP_FRAC);
    s.twin = { x: down.x, y: down.y, hp: maxHp, maxHp, lastFx: up.x, lastFy: up.y, merging: 0, dash: null, avatar: this.makeAvatar(owner) };
    this.avatar(owner)?.play('raise');
    this.flare(owner);
    this.sfx(owner, 'beam-fire', f.x, 1.2, 0.6);
    this.api.scene.cameras.main.shake(260, 0.008);
  }

  /** Recast Q while split: the halves come back together. No charge spent. */
  recombine(owner: Owner): void {
    const tw = this.side(owner).twin;
    if (!tw || tw.merging) return;
    tw.merging = this.now;
    tw.dash = null;
    this.sfx(owner, 'magnet-pull', tw.x, 1.4, 0.45);
    if (owner === 'player') this.send('atm-rc');
  }

  private killTwin(owner: Owner, pop: boolean): void {
    const s = this.side(owner);
    const tw = s.twin;
    if (!tw) return;
    s.twin = null;
    tw.avatar?.destroy();
    if (pop) {
      this.addFx('blast', owner, tw.x, tw.y, 40, 460);
      this.sfx(owner, 'explosion-small', tw.x, 1.3, 0.45);
    }
  }

  private superSize(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.giant) return;
    const b = this.api.bounds;
    for (const bd of [...s.bonds]) this.detach(owner, bd, false);
    s.giant = {
      phase: 'move', t0: this.now, sx: f.x, sy: f.y, cx: b.centerX, cy: b.centerY, r: this.bodyR(f),
      touched: new Set(), smashed: new Set(),
    };
    this.avatar(owner)?.play('raise');
    this.flare(owner);
    this.sfx(owner, 'robot-power', f.x, 0.7, 0.6);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) {
      const s = this.sides[owner];
      if (s.intr?.hidden) this.unhide(owner, s.intr, false);
      if (s.stomach) this.spit(owner);
      s.twin?.avatar?.destroy();
      const f = this.fighter(owner);
      // On a rematch these are the old, destroyed bodies: only write plain fields on them.
      if (f) { f.atomSizeMult = 1; f.atomInside = false; f.atomHitFilter = null; f.atomArmorMult = 1; if (f.active && f.body) f.applySizeMult(); }
    }
    for (const f of this.touched) this.handBack(f);
    this.touched.clear();
    this.restoreDrama();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.atoms = [];
    this.flyers = [];
    this.shards = [];
    this.barrages = [];
    this.fx = [];
    this.unstable.clear();
    this.clobbered.clear();
    this.dotBank.clear();
    this.t = 0;
    this.barsTier = '';
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private handBack(f: Fighter): void {
    f.atomVulnMult = 1;
    f.atomSlowMult = 1;
    f.atomSwallowedBy = null;
    f.atomFrailHp = 0;
    if (f.atomInflateMult !== 1) { f.atomInflateMult = 1; if (f.active && f.body) f.applySizeMult(); }
  }

  private destroyLayers(): void {
    for (const g of [this.backGfx, this.fxGfx, this.topGfx, this.overlay]) g?.destroy();
    this.backGfx = this.fxGfx = this.topGfx = this.overlay = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.backGfx) this.backGfx = scene.add.graphics().setDepth(5.7);
    if (!this.fxGfx) this.fxGfx = scene.add.graphics().setDepth(6.4);
    if (!this.topGfx) this.topGfx = scene.add.graphics().setDepth(9.4);
    // The inside of a body / a stomach: over the whole floor, under the HUD (depth 20+).
    if (!this.overlay) this.overlay = scene.add.graphics().setDepth(19.5).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new AtomAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isAtom('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isAtom('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isAtom('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isAtom('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isAtom('player') || this.isAtom('npc')) return false;
    if (this.playerAvatar || this.npcAvatar || this.slowed || this.camZoomF !== 1) return false;
    for (const owner of BOTH) {
      const s = this.sides[owner];
      if (s.intr || s.stomach || s.twin || s.giant || s.applied !== 1) return false;
    }
    if (this.touched.size) return false;
    return !(this.atoms.length || this.flyers.length || this.fx.length || this.shards.length || this.barrages.length);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.backGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();

    for (const owner of BOTH) {
      this.tickSize(owner, dt);
      this.tickDashes(owner);
      this.tickOrbit(owner, dt);
      this.tickBonds(owner, dt);
      this.tickStomach(owner, dt);
      this.tickInvasion(owner, dt);
      this.tickGiant(owner);
      this.tickTwin(owner, dt);
    }
    this.tickAtoms(dt);
    this.tickFlyers();
    this.tickShards(dt);
    this.tickBarrages();
    this.tickMarks();
    this.updateDrama(delta);

    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.draw();
    this.updateAvatars(delta);
    this.relabelBars();
    this.statusTray();
  }

  private tickDashes(owner: Owner): void {
    const s = this.side(owner);
    if (s.dash && !this.alive(this.fighter(owner))) s.dash = null;
    if (s.dash && !this.tickDash(owner, 'main', s.dash)) s.dash = null;
    const tw = s.twin;
    if (tw?.dash && !this.tickDash(owner, 'twin', tw.dash)) tw.dash = null;
  }

  /** Electrons round the Atom: spin on their shells, home in on the Unstable, strike what they touch. */
  private tickOrbit(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!s.electrons.length) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.electrons = []; return; }
    if (s.intr) return;
    const spin = this.spinMult(owner);
    const targets = this.targetsOf(owner);
    const tilt = this.t * 0.5;
    let lost = false;
    for (let i = s.electrons.length - 1; i >= 0; i--) {
      const e = s.electrons[i];
      e.ph += (ELECTRON_SPIN / (1 + e.shell * 0.35)) * spin * dt;
      const p = orbitPoint(f.x, f.y, this.shellR(owner, e.shell), RING_TILTS[e.ring] + tilt, e.ph);
      if (this.now - e.born < ELECTRON_FLY_MS) { e.px = p.x; e.py = p.y; continue; }
      // Magnetised: an Unstable enemy close by pulls the electron off its shell.
      let mag: Fighter | null = null;
      for (const tg of targets) if (this.isUnstable(tg) && Math.hypot(tg.x - p.x, tg.y - p.y) <= MAGNET_R) { mag = tg; break; }
      e.pull = Phaser.Math.Clamp(e.pull + (mag ? MAGNET_RATE : -MAGNET_RATE) * dt, 0, 1);
      e.px = mag ? p.x + (mag.x - p.x) * e.pull : p.x;
      e.py = mag ? p.y + (mag.y - p.y) * e.pull : p.y;
      for (const tg of targets) {
        if (Math.hypot(tg.x - e.px, tg.y - e.py) > this.bodyR(tg) + 4) continue;
        this.hurt(owner, tg, ELECTRON_DMG, e.px, e.py);
        s.electrons.splice(i, 1);
        lost = true;
        this.addFx('pop', owner, e.px, e.py, 14, 240);
        this.sfx(owner, 'zap', e.px, 2, 0.3);
        break;
      }
    }
    if (lost) this.enforceCap(owner);
  }

  private tickBonds(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!s.bonds.length) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { for (const b of [...s.bonds]) this.detach(owner, b, false); return; }
    // The bond order follows the size: hp keeps its share of the new maximum.
    const tier = this.tier(owner);
    if (tier !== s.bondTier) {
      s.bondTier = tier;
      for (const b of s.bonds) { const k = b.hp / b.maxHp; b.maxHp = BOND_HP[tier]; b.hp = k * b.maxHp; }
      this.sfx(owner, 'chain', f.x, tier === 'large' ? 0.9 : 1.5, 0.35);
    }
    s.bondSpin += BOND_SPIN * this.spinMult(owner) * dt;
    const len = BOND_LEN[tier] * (0.6 + 0.4 * Math.min(1.4, s.size));
    const n = s.bonds.length;
    s.bonds.forEach((b, i) => {
      const a = b.atom;
      b.reel += (len - b.reel) * Math.min(1, dt * 5);
      const ang = s.bondSpin + (i / n) * TAU;
      const p = this.clamp(f.x + Math.cos(ang) * b.reel, f.y + Math.sin(ang) * b.reel, NUC_R);
      a.vx = (p.x - a.x) / Math.max(dt, 1e-3);
      a.vy = (p.y - a.y) / Math.max(dt, 1e-3);
      a.x = p.x;
      a.y = p.y;
      for (const e of this.targetsOf(owner)) {
        if (this.now < (a.hits.get(e) ?? 0)) continue;
        if (Math.hypot(e.x - a.x, e.y - a.y) > this.bodyR(e) + NUC_R + 2) continue;
        a.hits.set(e, this.now + RAM_GAP_MS);
        this.hurt(owner, e, RAM_DMG, a.x, a.y);
        b.hp -= RAM_COST;
        if (this.focus(owner, 'covalent')) for (let j = 0; j < COVALENT_RAM_ELECTRONS; j++) this.flyers.push({ owner, sx: a.x, sy: a.y, t0: this.now + j * 60, ms: 320 });
        this.addFx('pop', owner, a.x, a.y, 20, 280, 0, true);
        this.sfx(owner, 'hit-medium', e.x, 1.2, 0.5);
      }
    });
    for (const b of [...s.bonds]) if (b.hp <= 0) this.detach(owner, b, true);
  }

  private tickAtoms(dt: number): void {
    const b = this.api.bounds;
    const now = this.now;
    for (const a of this.atoms) {
      if (a.dead) continue;
      a.spin += dt * 0.6 * this.spinMult(a.owner);
      for (let i = 0; i < a.electrons.length; i++) a.electrons[i] += dt * 4.2 * this.spinMult(a.owner) * (1 + (i % 3) * 0.1);
      if (!a.bond) {
        // Dropped: slides to a stop and waits to be picked up.
        const damp = Math.exp(-DROP_DAMP * dt);
        a.vx *= damp;
        a.vy *= damp;
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        if (a.x < b.left + NUC_R) { a.x = b.left + NUC_R; a.vx = Math.abs(a.vx); }
        if (a.x > b.right - NUC_R) { a.x = b.right - NUC_R; a.vx = -Math.abs(a.vx); }
        if (a.y < b.top + NUC_R) { a.y = b.top + NUC_R; a.vy = Math.abs(a.vy); }
        if (a.y > b.bottom - NUC_R) { a.y = b.bottom - NUC_R; a.vy = -Math.abs(a.vy); }
        if (now - a.droppedAt >= DROPPED_LIFE_MS) { this.explodeAtom(a); continue; }
        continue;
      }
      // Bonded: its electrons strike the owner's enemies and are used up.
      for (const e of this.targetsOf(a.owner)) {
        if (now < (a.zaps.get(e) ?? 0)) continue;
        let hitAt = -1;
        for (let i = 0; i < a.electrons.length; i++) {
          const p = orbitPoint(a.x, a.y, ATOM_ORBIT, RING_TILTS[i % 3] + a.spin, a.electrons[i]);
          if (Math.hypot(e.x - p.x, e.y - p.y) <= this.bodyR(e) + 4 + (this.isUnstable(e) ? 14 : 0)) { hitAt = i; break; }
        }
        if (hitAt < 0) continue;
        const p = orbitPoint(a.x, a.y, ATOM_ORBIT, RING_TILTS[hitAt % 3] + a.spin, a.electrons[hitAt]);
        a.electrons.splice(hitAt, 1);
        a.zaps.set(e, now + ATOM_HIT_GAP_MS);
        this.hurt(a.owner, e, ATOM_E_DMG, p.x, p.y);
        this.addFx('pop', a.owner, p.x, p.y, 14, 240);
        this.sfx(a.owner, 'zap', p.x, 1.8, 0.3);
        if (!a.electrons.length) break;
      }
      if (!a.electrons.length) this.explodeAtom(a);
    }
    this.atoms = this.atoms.filter((a) => !a.dead);
  }

  private tickFlyers(): void {
    const now = this.now;
    for (const fl of this.flyers) {
      if (now - fl.t0 < fl.ms) continue;
      const f = this.fighter(fl.owner);
      const s = this.side(fl.owner);
      if (this.alive(f) && !s.intr && !this.shellsFull(fl.owner)) {
        let shell = 0;
        while (shell < SHELLS.length - 1 && this.shellCount(fl.owner, shell) >= SHELLS[shell]) shell++;
        s.electrons.push({ shell, ring: s.electrons.length % 3, ph: Math.random() * TAU, born: now - ELECTRON_FLY_MS, fx: f.x, fy: f.y, pull: 0, px: f.x, py: f.y });
        this.sfx(fl.owner, 'cast-click', f.x, 1.6, 0.2);
      }
    }
    this.flyers = this.flyers.filter((fl) => now - fl.t0 < fl.ms);
  }

  private tickShards(dt: number): void {
    const b = this.api.bounds;
    for (const sh of this.shards) {
      sh.life -= dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      if (sh.x < b.left || sh.x > b.right || sh.y < b.top || sh.y > b.bottom) { sh.life = 0; continue; }
      for (const tg of this.targetsOf(sh.owner)) {
        if (Math.hypot(tg.x - sh.x, tg.y - sh.y) > this.bodyR(tg) + 5) continue;
        this.hurt(sh.owner, tg, this.focus(sh.owner, 'quark') ? QUARK_SHARD_DMG : SHARD_DMG, sh.x, sh.y);
        this.addFx('pop', sh.owner, sh.x, sh.y, 12, 220);
        sh.life = 0;
        break;
      }
    }
    this.shards = this.shards.filter((sh) => sh.life > 0);
  }

  private tickBarrages(): void {
    const now = this.now;
    for (const br of this.barrages) {
      if (now < br.nextAt || br.left <= 0) continue;
      const v = br.victim;
      if (!this.alive(v)) { br.left = 0; continue; }
      br.left--;
      br.nextAt = now + TEAR_GAP_MS;
      const ang = br.seed + br.left * 2.3;
      this.hurt(br.owner, v, TEAR_DMG, v.x - Math.cos(ang) * 30, v.y - Math.sin(ang) * 30);
      this.addFx('cut', br.owner, v.x, v.y, this.bodyR(v) * 2.6, 220, ang);
      this.sfx(br.owner, 'slash', v.x, 1.3 + Math.random() * 0.4, 0.35);
    }
    this.barrages = this.barrages.filter((br) => br.left > 0);
  }

  /** Unstable and Clobber on their victims, and every `atom*` field this kit writes. */
  private tickMarks(): void {
    const now = this.now;
    for (const [f, m] of this.unstable) if (now >= m.until || !f.active) this.unstable.delete(f);
    for (const [f, m] of this.clobbered) if (now >= m.until || !f.active) this.clobbered.delete(f);
    const all = new Set<Fighter>([...this.touched, ...this.unstable.keys(), ...this.clobbered.keys()]);
    for (const f of all) {
      if (!f.active) { this.touched.delete(f); continue; }
      this.touched.add(f);
      f.atomVulnMult = this.isUnstable(f) ? UNSTABLE_VULN : 1;
      const clob = this.isClobbered(f);
      f.atomSlowMult = clob && !this.ownerOfFighter(f) ? CLOBBER_SLOW : 1;
      const inflate = clob ? CLOBBER_INFLATE : 1;
      if (f.atomInflateMult !== inflate) { f.atomInflateMult = inflate; if (f.body) f.applySizeMult(); }
      if (!clob && !this.isUnstable(f) && !f.atomSwallowedBy && f.atomFrailHp <= 0) this.touched.delete(f);
    }
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f) continue;
      // The armour of a big body; a ghost's arrives in `dm` instead.
      f.atomArmorMult = this.isAtom(owner) && !f.netGhost ? this.sizeArmor(owner) : 1;
    }
  }

  // ── Invade ─────────────────────────────────────────────────────────────────

  private hide(owner: Owner, intr: Invasion): void {
    const f = this.fighter(owner);
    if (intr.hidden || !f) return;
    intr.hidden = true;
    intr.wasInvisible = f.forceInvisible;
    f.atomInside = true;
    f.forceInvisible = true;
    f.setAlpha(0);
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (body) { body.setVelocity(0, 0); body.enable = false; }
  }

  private unhide(owner: Owner, intr: Invasion, place: boolean): void {
    const f = this.fighter(owner);
    if (!intr.hidden || !f) return;
    intr.hidden = false;
    f.atomInside = false;
    f.forceInvisible = intr.wasInvisible;
    if (!f.active) return;
    f.setAlpha(f.forceInvisible ? 0 : 1);
    const body = f.body as Phaser.Physics.Arcade.Body | null;
    if (!body) return;
    body.enable = true;
    const v = intr.victim;
    if (place && this.owns(f) && v.active) {
      const ang = Math.atan2(intr.sy - v.y, intr.sx - v.x) + (Math.random() - 0.5) * 1.2;
      const d = this.bodyR(v) + 30;
      const p = this.clamp(v.x + Math.cos(ang) * d, v.y + Math.sin(ang) * d, 24);
      body.reset(p.x, p.y);
    } else {
      body.reset(f.x, f.y);
    }
  }

  private tickInvasion(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const intr = s.intr;
    if (!intr) return;
    const f = this.fighter(owner);
    const v = intr.victim;
    const now = this.now;
    if (!this.alive(f)) { this.endInvasion(owner, false); return; }
    if (intr.phase === 'leap') {
      const k = Math.min(1, (now - intr.t0) / LEAP_MS);
      if (this.owns(f) && v.active) {
        const arc = Math.sin(k * Math.PI) * 30;
        (f.body as Phaser.Physics.Arcade.Body | null)?.reset(intr.sx + (v.x - intr.sx) * k, intr.sy + (v.y - intr.sy) * k - arc);
      }
      if (!this.alive(v)) { s.intr = null; return; }
      if (k >= 1) {
        this.hide(owner, intr);
        intr.phase = 'inside';
        intr.t0 = now;
        intr.lastVx = v.x;
        intr.lastVy = v.y;
        this.addFx('pop', owner, v.x, v.y, 26, 360, 0, true);
        this.sfx(owner, 'slime-splat', v.x, 0.8, 0.55);
      }
      return;
    }
    // The host shakes the Atom loose by moving about: measured off its position, so it works on a ghost too.
    const moved = Math.hypot(v.x - intr.lastVx, v.y - intr.lastVy);
    intr.lastVx = v.x;
    intr.lastVy = v.y;
    if (now - intr.t0 >= EJECT_GRACE_MS && dt > 0) {
      const speed = Math.min(600, moved / dt);
      intr.eject = Math.min(1, intr.eject + (speed / EJECT_SPEED_REF) * dt / EJECT_FILL_S);
    }
    if (intr.inHeart && this.simulates(owner)) {
      this.makeFrail(v, v.hp, HEART_FRAIL_MS);
      if (v === this.api.npc && owner === 'player' && now >= (intr.botThinkAt || 0)) {
        intr.botThinkAt = now + 500;
        this.send(`atm-fr:${Math.round(v.hp)}:${HEART_FRAIL_MS}`);
      }
    }
    if (!this.simulates(owner)) return;
    if (!this.alive(v) || intr.eject >= 1 || now - intr.t0 >= INSIDE_MAX_MS) { this.endInvasion(owner, true); return; }
    this.tickInside(owner, intr, dt);
  }

  private endInvasion(owner: Owner, kicked: boolean): void {
    const s = this.side(owner);
    const intr = s.intr;
    if (!intr) return;
    s.intr = null;
    const v = intr.victim;
    if (kicked && v.active) {
      this.addFx('blast', owner, v.x, v.y, 40, 500);
      this.sfx(owner, 'slime-splat', v.x, 1.1, 0.55);
    }
    this.unhide(owner, intr, true);
    this.flare(owner);
    if (owner === 'player' && this.simulates(owner)) this.send('atm-ix');
  }

  /** The heart's middle is (0,0); a vessel runs from the heart's rim out to the wall. */
  private vesselEnds(vs: Vessel): { x0: number; y0: number; x1: number; y1: number } {
    return {
      x0: Math.cos(vs.ang) * HEART_R * 0.8, y0: Math.sin(vs.ang) * HEART_R * 0.8,
      x1: Math.cos(vs.ang) * IR, y1: Math.sin(vs.ang) * IR,
    };
  }

  /** Distance from a point to a vessel (its curve, sampled). */
  private vesselDist(vs: Vessel, x: number, y: number): number {
    const { x0, y0, x1, y1 } = this.vesselEnds(vs);
    const mx = (x0 + x1) / 2 + Math.sin(vs.seed) * 24;
    const my = (y0 + y1) / 2 + Math.cos(vs.seed) * 24;
    let best = Infinity;
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      const px = (1 - k) * (1 - k) * x0 + 2 * (1 - k) * k * mx + k * k * x1;
      const py = (1 - k) * (1 - k) * y0 + 2 * (1 - k) * k * my + k * k * y1;
      best = Math.min(best, Math.hypot(px - x, py - y));
    }
    return best;
  }

  /** The play inside a body: move about, cut vessels and the heart. The owner's sim only. */
  private tickInside(owner: Owner, intr: Invasion, dt: number): void {
    const me = intr.me;
    if (owner === 'player') {
      const { wKey, aKey, sKey, dKey } = this.api;
      let mx = (dKey.isDown ? 1 : 0) - (aKey.isDown ? 1 : 0);
      let my = (sKey.isDown ? 1 : 0) - (wKey.isDown ? 1 : 0);
      const m = Math.hypot(mx, my);
      if (m > 0) { mx /= m; my /= m; }
      me.vx = mx * ME_SPEED;
      me.vy = my * ME_SPEED;
      const p = this.api.pointer;
      const c = this.screenCentre();
      me.face = Math.atan2(p.worldY - c.y - me.y, p.worldX - c.x - me.x);
    } else {
      this.botInside(intr);
    }
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    const md = Math.hypot(me.x, me.y);
    if (md > IR - ME_R) { me.x *= (IR - ME_R) / md; me.y *= (IR - ME_R) / md; }
    intr.inHeart = Math.hypot(me.x, me.y) <= HEART_R + ME_R;
    intr.fx = intr.fx.filter((e) => this.now - e.born < 520);
  }

  /** A cut inside the body, toward `ang`: vessels in reach, then the heart. */
  private innerSlash(owner: Owner, intr: Invasion, ang: number): void {
    if (this.now < intr.nextSlashAt) return;
    intr.nextSlashAt = this.now + INNER_SLASH_MS;
    const me = intr.me;
    const v = intr.victim;
    const hx = me.x + Math.cos(ang) * INNER_SLASH_R * 0.6;
    const hy = me.y + Math.sin(ang) * INNER_SLASH_R * 0.6;
    intr.fx.push({ x: hx, y: hy, born: this.now, ang, kind: 'slash' });
    let hit = false;
    for (const vs of intr.vessels) {
      if (vs.hp <= 0 || this.vesselDist(vs, hx, hy) > INNER_SLASH_R) continue;
      vs.hp--;
      vs.hurtAt = this.now;
      hit = true;
      this.hurt(owner, v, vs.hp <= 0 ? VESSEL_SEVER_DMG : VESSEL_HIT_DMG, v.x, v.y);
      intr.fx.push({ x: hx, y: hy, born: this.now, ang, kind: 'spray' });
      this.sfx(owner, vs.hp <= 0 ? 'slime-splat' : 'slash', v.x, vs.hp <= 0 ? 0.8 : 1.5, 0.5);
      break;
    }
    if (!hit && Math.hypot(hx, hy) <= HEART_R + INNER_SLASH_R * 0.5) {
      intr.heartHurtAt = this.now;
      this.hurt(owner, v, HEART_HIT_DMG, v.x, v.y);
      this.sfx(owner, 'hit-medium', v.x, 0.7, 0.5);
      hit = true;
    }
    if (!hit) this.sfx(owner, 'whoosh', v.x, 1.9, 0.2);
    // Every vessel cut: the heart gives out — the payout, and out you come.
    if (intr.vessels.every((vs) => vs.hp <= 0)) {
      this.hurt(owner, v, ALL_SEVERED_DMG, v.x, v.y);
      this.api.scene.cameras.main.shake(260, 0.008);
      this.sfx(owner, 'explosion-large', v.x, 0.9, 0.6);
      this.endInvasion(owner, true);
    }
  }

  /** The bot inside a body: go for the nearest living vessel, and cut it. */
  private botInside(intr: Invasion): void {
    const me = intr.me;
    const now = this.now;
    const slack = this.api.npcSlack;
    if (now >= intr.botThinkAt) {
      intr.botThinkAt = now + 200 + slack * 400;
      let goal: Pt | null = null;
      let gd = Infinity;
      for (const vs of intr.vessels) {
        if (vs.hp <= 0) continue;
        const { x0, y0, x1, y1 } = this.vesselEnds(vs);
        const p = { x: (x0 + x1) / 2 + Math.sin(vs.seed) * 12, y: (y0 + y1) / 2 + Math.cos(vs.seed) * 12 };
        const d = Math.hypot(p.x - me.x, p.y - me.y);
        if (d < gd) { gd = d; goal = p; }
      }
      intr.botGoal = goal ?? { x: 0, y: 0 };
    }
    const g = intr.botGoal;
    if (!g) { me.vx = me.vy = 0; return; }
    const d = Math.hypot(g.x - me.x, g.y - me.y);
    const sp = ME_SPEED * (1 - slack * 0.4);
    me.face = Math.atan2(g.y - me.y, g.x - me.x);
    me.vx = d > INNER_SLASH_R * 0.6 ? Math.cos(me.face) * sp : 0;
    me.vy = d > INNER_SLASH_R * 0.6 ? Math.sin(me.face) * sp : 0;
    if (d <= INNER_SLASH_R * 1.2) this.innerSlash('npc', intr, me.face);
  }

  private screenCentre(): Pt { return { x: this.api.width / 2, y: this.api.height / 2 }; }

  // ── Super-Size Me / the twin ────────────────────────────────────────────────

  private tickGiant(owner: Owner): void {
    const s = this.side(owner);
    const gi = s.giant;
    if (!gi) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.giant = null; return; }
    const now = this.now;
    const b = this.api.bounds;
    const maxR = Math.hypot(b.width / 2, b.height / 2) + 20;
    const base = this.bodyR(f);
    const el = now - gi.t0;
    if (gi.phase === 'move') {
      const k = Math.min(1, el / GIANT_MOVE_MS);
      const e = k * k * (3 - 2 * k);
      this.moveBody(owner, 'main', gi.sx + (gi.cx - gi.sx) * e, gi.sy + (gi.cy - gi.sy) * e - Math.sin(k * Math.PI) * 40);
      gi.r = base * (1 + k * 0.6);
      if (k >= 1) { gi.phase = 'grow'; gi.t0 = now; this.sfx(owner, 'stretch', f.x, 0.6, 0.65); }
      return;
    }
    this.moveBody(owner, 'main', gi.cx, gi.cy);
    if (gi.phase === 'grow') {
      const k = Math.min(1, el / GIANT_GROW_MS);
      gi.r = base * 1.6 + (maxR - base * 1.6) * (k * k);
      this.giantPush(owner, gi);
      if (k >= 1) {
        gi.phase = 'hold';
        gi.t0 = now;
        // Everyone is against a wall now.
        for (const tg of this.targetsOf(owner)) this.giantSmash(owner, gi, tg);
        this.api.scene.cameras.main.shake(380, 0.014);
        this.sfx(owner, 'explosion-large', gi.cx, 0.6, 0.7);
      }
    } else if (gi.phase === 'hold') {
      this.giantPush(owner, gi);
      if (el >= GIANT_HOLD_MS) { gi.phase = 'shrink'; gi.t0 = now; this.sfx(owner, 'snap-back', f.x, 0.8, 0.55); }
    } else {
      const k = Math.min(1, el / GIANT_SHRINK_MS);
      gi.r = maxR + (base - maxR) * (1 - (1 - k) * (1 - k));
      if (k >= 1) s.giant = null;
    }
  }

  private giantPush(owner: Owner, gi: Giant): void {
    for (const tg of this.targetsOf(owner)) {
      const d = Math.hypot(tg.x - gi.cx, tg.y - gi.cy);
      const need = gi.r + this.bodyR(tg);
      if (d >= need) continue;
      if (!gi.touched.has(tg)) { gi.touched.add(tg); this.hurt(owner, tg, GIANT_TOUCH_DMG, gi.cx, gi.cy); }
      const ang = d > 1 ? Math.atan2(tg.y - gi.cy, tg.x - gi.cx) : Math.random() * TAU;
      const want = { x: gi.cx + Math.cos(ang) * need, y: gi.cy + Math.sin(ang) * need };
      const p = this.clamp(want.x, want.y, this.bodyR(tg));
      if (this.owns(tg)) (tg.body as Phaser.Physics.Arcade.Body | null)?.reset(p.x, p.y);
      // Pinned to the wall: smashed.
      if (Math.hypot(p.x - want.x, p.y - want.y) > 6) this.giantSmash(owner, gi, tg);
    }
  }

  private giantSmash(owner: Owner, gi: Giant, tg: Fighter): void {
    if (gi.smashed.has(tg)) return;
    gi.smashed.add(tg);
    this.hurt(owner, tg, GIANT_SMASH_DMG, gi.cx, gi.cy);
    // The stun lands where the body is moved: its own machine.
    if (this.owns(tg)) this.stun(tg, GIANT_STUN_MS);
    this.addFx('slam', owner, tg.x, tg.y, 50, 500);
    this.sfx(owner, 'hit-heavy', tg.x, 0.7, 0.65);
  }

  private tickTwin(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const tw = s.twin;
    if (!tw) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { this.killTwin(owner, false); return; }
    if (tw.merging) {
      const k = Math.min(1, (this.now - tw.merging) / TWIN_MERGE_MS);
      tw.x += (f.x - tw.x) * Math.min(1, k * 0.5 + dt * 8);
      tw.y += (f.y - tw.y) * Math.min(1, k * 0.5 + dt * 8);
      if (k >= 1) {
        this.killTwin(owner, false);
        this.addFx('pop', owner, f.x, f.y, 34, 380, 0, true);
        this.flare(owner);
        this.sfx(owner, 'robot-power', f.x, 1.4, 0.45);
      }
      return;
    }
    // It walks alongside, step for step.
    if (!tw.dash && !s.dash) {
      const p = this.clamp(tw.x + (f.x - tw.lastFx), tw.y + (f.y - tw.lastFy), this.bodyR(f) + 2);
      tw.x = p.x;
      tw.y = p.y;
    }
    tw.lastFx = f.x;
    tw.lastFy = f.y;
    // Hit by enemy shots: a body of its own with its own health.
    const r = this.bodyR(f);
    const fromPlayer = owner !== 'player';
    this.api.projectiles.getChildren().forEach((go) => {
      const pr = go as Projectile;
      if (!pr.active || pr.isFromPlayer !== fromPlayer || pr.isHeal) return;
      if (Math.hypot(pr.x - tw.x, pr.y - tw.y) > r + 6) return;
      tw.hp -= pr.damage;
      this.addFx('pop', owner, pr.x, pr.y, 14, 240);
      pr.destroy();
    });
    if (tw.hp <= 0 && this.simulates(owner)) {
      this.killTwin(owner, true);
      if (owner === 'player') this.send('atm-tx');
    }
  }

  // ── Atom Slip's camera and clock ────────────────────────────────────────────

  private slipping(owner: Owner): boolean { return this.isAtom(owner) && this.now < this.side(owner).slipUntil; }

  private updateDrama(delta: number): void {
    const scene = this.api.scene;
    const cam = scene.cameras.main;
    if (!cam) return;
    if (this.camRef !== cam) { this.camRef = cam; this.camZoomF = 1; this.camDX = 0; this.camDY = 0; }
    const mine = this.slipping('player');
    const goal = mine ? 1 : 0;
    if (this.drama === goal && !mine && this.camZoomF === 1) {
      this.tickSlow();
      return;
    }
    const k = 1 - Math.exp(-(delta / 1000) * 6);
    this.drama += (goal - this.drama) * k;
    if (Math.abs(goal - this.drama) < 0.004) this.drama = goal;
    const zf = 1 + SLIP_ZOOM * this.drama;
    cam.setZoom((cam.zoom / this.camZoomF) * zf);
    this.camZoomF = zf;
    cam.scrollX -= this.camDX;
    cam.scrollY -= this.camDY;
    const halfW = scene.scale.width / 2;
    const halfH = scene.scale.height / 2;
    const roomX = halfW * (1 - 1 / zf);
    const roomY = halfH * (1 - 1 / zf);
    const p = this.api.player;
    if (mine && p) {
      this.camDX = Phaser.Math.Clamp(p.x - (cam.scrollX + halfW), -roomX, roomX);
      this.camDY = Phaser.Math.Clamp(p.y - (cam.scrollY + halfH), -roomY, roomY);
    } else {
      this.camDX = Phaser.Math.Clamp(this.camDX, -roomX, roomX);
      this.camDY = Phaser.Math.Clamp(this.camDY, -roomY, roomY);
    }
    cam.scrollX += this.camDX;
    cam.scrollY += this.camDY;
    scene.input.activePointer.updateWorldPoint(cam);
    if (this.drama === 0 && this.camZoomF !== 1) { cam.setZoom(cam.zoom / this.camZoomF); this.camZoomF = 1; }
    this.tickSlow();
  }

  /** Offline, a slipping Atom slows the whole game but itself (one clock to keep, as Air's drama does). */
  private tickSlow(): void {
    const scene = this.api.scene;
    const want = !this.api.isOnline && BOTH.some((o) => this.slipping(o));
    if (want && !this.slowed) {
      this.slowed = true;
      scene.physics.world.timeScale = 1 / SLIP_GAME_SPEED;
      scene.tweens.timeScale = SLIP_GAME_SPEED;
    } else if (!want && this.slowed) {
      this.slowed = false;
      scene.physics.world.timeScale = 1;
      scene.tweens.timeScale = 1;
    }
  }

  private restoreDrama(): void {
    const scene = this.api.scene;
    const cam = scene?.cameras?.main;
    if (cam && cam === this.camRef) {
      if (this.camZoomF !== 1) cam.setZoom(cam.zoom / this.camZoomF);
      cam.scrollX -= this.camDX;
      cam.scrollY -= this.camDY;
    }
    if (this.slowed) {
      if (scene?.physics?.world) scene.physics.world.timeScale = 1;
      if (scene?.tweens) scene.tweens.timeScale = 1;
    }
    this.slowed = false;
    this.drama = 0;
    this.camZoomF = 1;
    this.camDX = 0;
    this.camDY = 0;
    this.camRef = null;
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private shownAlpha(f: Fighter): number { return f.forceInvisible || f.atomInside ? 0 : f.alpha; }

  private draw(): void {
    const bg = this.backGfx!;
    const fg = this.fxGfx!;
    const tg = this.topGfx!;
    const ov = this.overlay!;
    bg.clear();
    fg.clear();
    tg.clear();
    ov.clear();
    const now = this.now;
    const t = this.t;

    // Unstable: the red atom behind its victim. Clobbered: the swollen outline and stars.
    for (const [f] of this.unstable) {
      if (!this.alive(f) || !this.isUnstable(f)) continue;
      drawUnstable(bg, f.x, f.y, this.bodyR(f), t, Math.max(0.4, this.shownAlpha(f)));
    }
    for (const [f] of this.clobbered) {
      if (!this.alive(f) || !this.isClobbered(f)) continue;
      const a = Math.max(0.4, this.shownAlpha(f));
      drawInflated(tg, f.x, f.y, this.bodyR(f), t, a);
      if (this.stunned(f) || this.now < f.earthStunnedUntil) drawStunStars(tg, f.x, f.y - this.bodyR(f) - 8, t, a);
    }

    // Electron shells round each Atom.
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.alive(f) || !s.electrons.length) continue;
      const alpha = this.shownAlpha(f);
      if (alpha <= 0) continue;
      const col = this.col(owner);
      const tilt = t * 0.5;
      const rings = new Set(s.electrons.map((e) => `${e.shell}:${e.ring}`));
      for (const key of rings) {
        const [shell, ring] = key.split(':').map(Number);
        drawRing(bg, f.x, f.y, this.shellR(owner, shell), RING_TILTS[ring] + tilt, col(AT.ring), 0.18 * alpha);
      }
      s.electrons.forEach((e) => {
        const p = orbitPoint(f.x, f.y, this.shellR(owner, e.shell), RING_TILTS[e.ring] + tilt, e.ph);
        const k = Math.min(1, (now - e.born) / ELECTRON_FLY_MS);
        const x = k < 1 ? e.fx + (p.x - e.fx) * k : e.px;
        const y = k < 1 ? e.fy + (p.y - e.fy) * k : e.py;
        drawElectron(p.front || e.pull > 0.2 ? fg : bg, x, y, 3.2, col(AT.electron), alpha * (p.front ? 1 : 0.7), e.pull > 0.2 ? Math.atan2(y - p.y, x - p.x) : undefined);
      });
    }

    // Bonds under their atoms.
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!s.bonds.length || !this.alive(f)) continue;
      const order = BOND_ORDER[this.tier(owner)];
      for (const b of s.bonds) drawBond(bg, this.col(owner), f.x, f.y, b.atom.x, b.atom.y, b.hp / b.maxHp, t, this.shownAlpha(f) || 0.6, order);
    }
    for (const a of this.atoms) {
      const life = a.bond ? 1 : Math.min(1, (DROPPED_LIFE_MS - (now - a.droppedAt)) / 800);
      drawAtom(fg, this.col(a.owner), a.x, a.y, NUC_R, ATOM_ORBIT, a.electrons, a.spin, Math.max(0.25, a.bond ? 1 : 0.65 * life), t, a.seed, a.bond ? 0.5 : 0);
    }

    for (const fl of this.flyers) {
      const f = this.fighter(fl.owner);
      if (!f || now < fl.t0) continue;
      const k = Math.min(1, (now - fl.t0) / fl.ms);
      const e = k * k * (3 - 2 * k);
      const mx = (fl.sx + f.x) / 2 + (f.y - fl.sy) * 0.25;
      const my = (fl.sy + f.y) / 2 - (f.x - fl.sx) * 0.25;
      const x = (1 - e) * (1 - e) * fl.sx + 2 * (1 - e) * e * mx + e * e * f.x;
      const y = (1 - e) * (1 - e) * fl.sy + 2 * (1 - e) * e * my + e * e * f.y;
      drawFlyingElectron(tg, this.col(fl.owner), x, y, Math.atan2(f.y - y, f.x - x), 1);
    }
    for (const sh of this.shards) drawShard(tg, this.col(sh.owner), sh.x, sh.y, Math.atan2(sh.vy, sh.vx), sh.seed, Math.min(1, sh.life / 0.2));

    for (const e of this.fx) {
      const k = Phaser.Math.Clamp((now - e.born) / e.ms, 0, 1);
      const col = this.col(e.owner);
      if (e.kind === 'blast' || e.kind === 'pop') drawBlast(tg, col, e.x, e.y, e.r, k, e.seed, e.big);
      else if (e.kind === 'slash') drawSlash(tg, e.x, e.y, e.r, e.ang, k, col(e.big ? AT.bond : AT.cloudLit), e.big ? 5 : 3);
      else if (e.kind === 'cut') drawCut(tg, e.x, e.y, e.r, e.ang, k);
      else if (e.kind === 'slam') drawSlam(fg, col, e.x, e.y, e.r, k, e.seed);
      else if (e.kind === 'bite') drawBite(tg, col, e.x, e.y, e.r, e.ang, k);
      else if (e.kind === 'beam-fire') drawSplitLaser(tg, e.x, e.r, e.y, k, t);
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.alive(f)) continue;
      const col = this.col(owner);
      // Fluorine Drain's dash leaves a yellow-green wake.
      for (const d of [s.dash, s.twin?.dash]) {
        if (!d || d.kind === 'click') continue;
        const k = Math.min(1, (now - d.t0) / d.ms);
        const x = d.sx + (d.ex - d.sx) * k;
        const y = d.sy + (d.ey - d.sy) * k;
        tg.lineStyle(10, d.kind === 'drain' ? AT.fluorine : FLESH.vesselLit, 0.25);
        tg.lineBetween(d.sx, d.sy, x, y);
        tg.lineStyle(2.5, 0xffffff, 0.7);
        tg.lineBetween(d.sx, d.sy, x, y);
      }
      // The stomach, worn on the belly.
      if (s.stomach) {
        const r = this.bodyR(f) * 0.72;
        drawStomach(tg, f.x, f.y + this.bodyR(f) * 0.15, r, t, Math.max(0.5, this.shownAlpha(f)),
          s.stomach.victims.map((e) => ({ color: this.bodyColorOf(e.f), seed: e.seed })));
      }
      // The giant.
      if (s.giant && s.giant.phase !== 'move') drawGiant(fg, col, s.giant.cx, s.giant.cy, s.giant.r, this.aimOf(owner), t, 0.94);
      // Someone is inside this body: it squirms, and a meter shows how close it is to shaking them out.
      const intr = s.intr;
      if (intr && intr.phase === 'inside' && intr.victim.active) {
        const v = intr.victim;
        const va = this.shownAlpha(v) || 0.5;
        const r = this.bodyR(v);
        tg.lineStyle(2.5, FLESH.vesselLit, (0.45 + Math.sin(t * 12) * 0.2) * va);
        tg.strokeCircle(v.x + Math.sin(t * 20) * 1.5, v.y, r + 5);
        const ix = v.x + (intr.me.x / IR) * r * 0.85;
        const iy = v.y + (intr.me.y / IR) * r * 0.85;
        drawElectron(tg, ix, iy, 2.6, col(AT.electron), va);
        if (intr.eject > 0) {
          tg.lineStyle(3, 0xffffff, 0.8 * va);
          tg.beginPath();
          tg.arc(v.x, v.y, r + 11, -Math.PI / 2, -Math.PI / 2 + intr.eject * TAU);
          tg.strokePath();
        }
      }
    }

    // What the local player sees: the inside of a body, or the stomach they are in.
    const pi = this.sides.player.intr;
    if (pi && pi.phase === 'inside') this.drawInside(ov, pi);
    const eater = this.api.player?.atomSwallowedBy;
    if (eater && eater.active) {
      const cam = this.api.scene.cameras.main;
      const sx = (eater.x - cam.scrollX) * cam.zoom;
      const sy = (eater.y - cam.scrollY) * cam.zoom;
      drawStomachView(ov, this.api.width, this.api.height, sx, sy, (this.bodyR(eater) + 26) * cam.zoom, t, 1);
    }
  }

  private drawInside(g: Phaser.GameObjects.Graphics, intr: Invasion): void {
    const now = this.now;
    const t = this.t;
    const c = this.screenCentre();
    const fade = Math.min(1, (now - intr.t0) / 250);
    drawFleshCavity(g, this.api.width, this.api.height, c.x, c.y, IR, t, fade);
    for (const vs of intr.vessels) {
      const { x0, y0, x1, y1 } = this.vesselEnds(vs);
      const hurt = now - vs.hurtAt < 140 ? 0.6 : 1;
      drawVessel(g, c.x + x0, c.y + y0, c.x + x1, c.y + y1, vs.hp / VESSEL_HP, t, fade * hurt, vs.seed);
    }
    drawHeart(g, c.x, c.y, HEART_R, intr.body, t, fade, Math.max(0, 1 - (now - intr.heartHurtAt) / 200));
    if (intr.inHeart) {
      g.lineStyle(3, FLESH.vesselLit, (0.6 + Math.sin(t * 10) * 0.3) * fade);
      g.strokeCircle(c.x, c.y, HEART_R + 8);
    }
    for (const e of intr.fx) {
      const k = Math.min(1, (now - e.born) / 520);
      if (e.kind === 'slash') drawSlash(g, c.x + e.x, c.y + e.y, INNER_SLASH_R * 0.7, e.ang, k * 1.6, this.pcol(AT.cloudLit));
      else {
        for (let i = 0; i < 6; i++) {
          const a = e.ang + Math.PI + (i - 2.5) * 0.35;
          g.fillStyle(FLESH.blood, (1 - k) * fade);
          g.fillCircle(c.x + e.x + Math.cos(a) * 30 * k, c.y + e.y + Math.sin(a) * 30 * k, 3.5 - k * 2);
        }
      }
    }
    const me = intr.me;
    drawTinySelf(g, this.pcol, c.x + me.x, c.y + me.y, me.face, t, fade);
    // The eject meter: fills as the host moves; full and you are out.
    const left = Phaser.Math.Clamp(1 - (now - intr.t0) / INSIDE_MAX_MS, 0, 1);
    g.lineStyle(4, this.pcol(AT.cloudLit), 0.7 * fade);
    g.beginPath();
    g.arc(c.x, c.y, IR + 18, -Math.PI / 2, -Math.PI / 2 + left * TAU);
    g.strokePath();
    if (intr.eject > 0) {
      g.lineStyle(6, 0xffffff, 0.85 * fade);
      g.beginPath();
      g.arc(c.x, c.y, IR + 28, -Math.PI / 2, -Math.PI / 2 + intr.eject * TAU);
      g.strokePath();
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (av) {
        if (!this.alive(f)) {
          const g = f as Fighter | null;
          av.update(delta, g?.x ?? 0, g?.y ?? 0, 0);
        } else {
          const ang = this.aimOf(owner);
          av.setFacing(ang);
          av.setMastered(false);
          const aav = this.atomAv(owner);
          if (aav) {
            const age = this.now - s.spinBoostAt;
            aav.draining = age < SPIN_BOOST_MS ? 1 : 0;
            aav.leaping = s.intr?.phase === 'leap' ? Math.min(1, (this.now - s.intr.t0) / LEAP_MS) : 0;
          }
          av.setHold(s.stomach ? 'brace' : null, ang);
          // The giant is drawn by the kit; the rig steps aside while it is out.
          const hidden = s.giant && s.giant.phase !== 'move';
          av.update(delta, f.x, f.y, hidden ? 0 : this.shownAlpha(f));
        }
      }
      const tw = s.twin;
      if (tw?.avatar) {
        tw.avatar.setRigScale(s.applied);
        tw.avatar.setFacing(this.alive(f) ? this.aimOf(owner) : 0);
        const a = this.alive(f) ? this.shownAlpha(f) * (tw.merging ? 0.6 : 0.88) : 0;
        tw.avatar.update(delta, tw.x, tw.y, a);
      }
    }
  }

  /** The tray: every slot's name in the live size. */
  private relabelBars(): void {
    const tier = this.isAtom('player') ? this.tier('player') : '';
    if (tier === this.barsTier) return;
    this.barsTier = tier;
    if (!tier) return;
    const text = ATOM_TEXT[tier];
    this.api.abilityBars.forEach((bar) => {
      const tx = text[bar.abilityId];
      if (!tx) return;
      const key = bar.abilityId === ATOM_ID.click ? 'Click' : bar.abilityId === ATOM_ID.cut ? 'E' : bar.abilityId === ATOM_ID.r ? 'R' : bar.abilityId === ATOM_ID.f ? 'F' : 'Q';
      bar.lbl?.setText(`${key}  ${tx.name}`);
      bar.desc?.setText(tx.description);
    });
  }

  /** The local player's own Atom-made troubles, in the status tray. */
  private statusTray(): void {
    const p = this.api.player;
    if (!p) return;
    const um = this.unstable.get(p);
    this.api.setStatusIndicator('atm-unstable', um && this.now < um.until ? {
      name: 'Unstable', emoji: '⚛️', color: 0xff4a4a, until: um.until,
      description: 'You take 25% more damage, and the Atom\'s electrons home in on you.',
    } : null);
    const cm = this.clobbered.get(p);
    this.api.setStatusIndicator('atm-clobbered', cm && this.now < cm.until ? {
      name: 'Clobbered', emoji: '🎈', color: 0xffd060, until: cm.until,
      description: 'Slowed, and your hitbox is swollen much bigger.',
    } : null);
    const fr = p.atomFrailHp > 0;
    this.api.setStatusIndicator('atm-frail', fr ? {
      name: 'Frail', emoji: '🩸', color: 0xd8283c, until: this.now + Math.max(0, p.atomFrailUntil - Date.now()),
      description: 'The blood-red part of your health takes 50% more damage.',
    } : null);
    const eaten = this.sides.npc.stomach;
    this.api.setStatusIndicator('atm-eaten', eaten && p.atomSwallowedBy ? {
      name: 'Swallowed', emoji: '👄', color: FLESH.acid, until: eaten.until,
      description: 'Stomach acid! Your attacks hit the Atom from inside at 20%.',
    } : null);
    const inMe = this.sides.npc.intr;
    this.api.setStatusIndicator('atm-invaded', inMe && inMe.phase === 'inside' && inMe.victim === p ? {
      name: 'Invaded', emoji: '🫀', color: FLESH.vesselLit, until: inMe.t0 + INSIDE_MAX_MS,
      description: 'An Atom is inside you, cutting at your heart. Keep moving to shake it out!',
    } : null);
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  claimsSpace(): boolean { return this.isAtom('player'); }

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isAtom('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.side('player');
    s.growing = this.api.spaceKey.isDown;
    if (s.intr) {
      if (s.intr.phase === 'inside' && pointer.leftButtonDown()) this.innerSlash('player', s.intr, s.intr.me.face);
      return;
    }
    if (this.busy('player')) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    if (pointer.leftButtonDown() && this.canClick('player')) p.castAbility(ATOM_ID.click, ctx());
    if (just(eKey) && this.canCut('player')) p.castAbility(ATOM_ID.cut, ctx());
    if (just(rKey)) p.castAbility(ATOM_ID.r, ctx());
    if (just(fKey) && !(this.tier('player') === 'small' && this.now < s.slipUntil)) p.castAbility(ATOM_ID.f, ctx());
    if (just(qKey)) {
      if (s.twin && this.tier('player') === 'medium') this.recombine('player');
      else if (this.canQ('player', mouseX, mouseY)) p.castAbility(ATOM_ID.q, ctx());
    }
  }

  playerVelocity(speed: number): { vx: number; vy: number } | null {
    const s = this.sides.player;
    if (this.isAtom('player') && (s.intr || s.dash || s.giant)) return { vx: 0, vy: 0 };
    if (this.api.player?.atomSwallowedBy) return { vx: 0, vy: 0 };
    if (this.isPlayerControlLost()) return { vx: 0, vy: 0 };
    void speed;
    return null;
  }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    if (!p || p.unstoppable) return false;
    const m = this.clobbered.get(p);
    return !!m && this.stunned(p) && this.now < m.until;
  }

  private speedFor(owner: Owner): number {
    const f = this.fighter(owner);
    let m = 1;
    if (this.isAtom(owner)) {
      m *= this.sizeSpeed(owner);
      if (this.side(owner).stomach) m *= 0.85;
      // The slipper runs at full pace while the physics clock crawls.
      if (this.slowed && this.slipping(owner)) m /= SLIP_GAME_SPEED;
    }
    if (f && this.isClobbered(f)) m *= CLOBBER_SLOW;
    return m;
  }

  getPlayerSpeedMult(): number { return this.speedFor('player'); }
  getNpcSpeedMult(): number { return this.speedFor('npc'); }

  locksNpc(): boolean {
    const s = this.sides.npc;
    return !!(s.intr || s.dash || s.giant);
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (!this.isAtom('player')) return null;
    if (abilityId === ATOM_ID.q && s.intr?.phase === 'inside') return Math.max(0, 1 - s.intr.eject);
    if (abilityId === ATOM_ID.q && s.twin) return Math.max(0, s.twin.hp / s.twin.maxHp);
    if (abilityId === ATOM_ID.f && time < s.slipUntil) return Math.max(0, s.slipUntil - time) / SLIP_MS;
    if (abilityId === ATOM_ID.f && s.stomach) return Math.max(0, s.stomach.until - time) / CONSUME_MS;
    if (abilityId === ATOM_ID.click && this.tier('player') === 'medium' && this.shellsFull('player')) return 1;
    return null;
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    for (const owner of BOTH) {
      if (owner === attacker) continue;
      const s = this.side(owner);
      for (const b of [...s.bonds]) {
        if (Math.hypot(b.atom.x - x, b.atom.y - y) > radius + NUC_R) continue;
        b.hp -= damage;
        if (b.hp <= 0) this.detach(owner, b, true);
      }
      const tw = s.twin;
      if (tw && !tw.merging && Math.hypot(tw.x - x, tw.y - y) <= radius + 20) {
        tw.hp -= damage;
        if (tw.hp <= 0 && this.simulates(owner)) { this.killTwin(owner, true); if (owner === 'player') this.send('atm-tx'); }
      }
    }
  }

  /** Online pseudo-casts. Our `npc` side is the sender's Atom; `api.player` is its victim here. */
  replayNet(id: string): boolean {
    if (!id.startsWith('atm-')) return false;
    const [head, ...rest] = id.split(':');
    const me = this.api.player;
    const n = (i: number, d: number): number => { const v = Number(rest[i]); return Number.isFinite(v) ? v : d; };
    switch (head) {
      case 'atm-sz': this.setSize('npc', n(0, 100) / 100); break;
      case 'atm-cl':
        if (this.alive(me)) { this.clobbered.set(me, { owner: 'npc', until: this.now + CLOBBER_MS }); this.stun(me, n(0, CLOBBER_STUN_MS)); }
        break;
      case 'atm-fr': if (this.alive(me)) { this.makeFrail(me, n(0, TEAR_FRAIL), n(1, TEAR_FRAIL_MS)); this.touched.add(me); } break;
      case 'atm-un': if (this.alive(me)) this.unstable.set(me, { owner: 'npc', until: this.now + n(0, UNSTABLE_MS) }); break;
      case 'atm-eat':
        if (this.alive(me)) { this.swallow('npc', [me], this.aimOf('npc')); const st = this.sides.npc.stomach; if (st) st.until = this.now + n(0, CONSUME_MS); }
        break;
      case 'atm-spit': this.spit('npc'); break;
      case 'atm-ix': this.endInvasion('npc', true); break;
      case 'atm-rc': this.recombine('npc'); break;
      case 'atm-tx': this.killTwin('npc', true); break;
      default: break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), each read owner-side and side-effect free:
  //   Massive → every slot: the bot grows (space) toward the size whose kit it wants this moment and
  //     cuts down (E) when it wants to be small (`npcWantTier`); Cut Down's shards are only worth it
  //     with the target close (`npcCutHits`).
  //   Clobber → Consume / Slam: a stunned, swollen target is easy to bite and slam, so a large bot
  //     follows a Clobber straight up (`isClobbered`).
  //   Muscle Tear → big hits: frail health takes 50% more, so a bot that tore grows for the Slam.
  //   Fluorine Drain → electrons: Unstable pulls electrons home, so a drained target is walked into
  //     with full shells; a Drain is thrown first when the shells are low (it refills 3 a hit).
  //   Bond → dropped atoms: a Bond near a dropped atom picks it up, so the bot bonds when one lies
  //     in reach and the outer shell has room (`npcBondPickup`).
  //   Atomic Split → recast: recombine when the twin is nearly dead.

  /** The size the bot wants: small when hurt or the target is far, large up close with big slots ready. */
  npcWantTier(self: Fighter, target: Fighter): AtomTier {
    const hp = self.hp / Math.max(1, self.maxHp);
    const d = Math.hypot(target.x - self.x, target.y - self.y);
    const ready = (id: string): boolean => self.getCooldownRatio(id) >= 1;
    if (this.focus('npc', 'quark')) return 'small';
    if (this.focus('npc', 'covalent')) return 'medium';
    if (this.isClobbered(target) || target.atomFrailHp > 0) return 'large';
    if (hp < 0.3 && ready(ATOM_ID.f)) return 'small';
    if (d < 170 && (ready(ATOM_ID.r) || ready(ATOM_ID.f))) return 'large';
    if (d > 380) return 'small';
    return 'medium';
  }

  npcCutHits(self: Fighter, target: Fighter): boolean {
    return Math.hypot(target.x - self.x, target.y - self.y) < SHARD_SPEED * SHARD_LIFE * 0.45;
  }

  npcBondPickup(): boolean {
    return this.droppedNear('npc').length > 0 && this.side('npc').bonds.length + 2 <= this.bondCap('npc');
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const self = b.self;
    const tgt = b.target;
    const s = this.side('npc');
    if (this.busy('npc')) { s.growing = false; return null; }
    const ready = (id: string): boolean => self.getCooldownRatio(id) >= 1;
    const tier = this.tier('npc');
    const want = this.npcWantTier(self, tgt);
    const order = { small: 0, medium: 1, large: 2 } as const;
    s.growing = order[want] > order[tier];

    // Split: come back together before the other half dies.
    if (s.twin && !s.twin.merging && s.twin.hp < s.twin.maxHp * 0.3 && tier === 'medium') { this.recombine('npc'); return null; }

    if (order[want] < order[tier] && this.canCut('npc') && ready(ATOM_ID.cut) && !b.skipSpecials) {
      const c = cast(ATOM_ID.cut);
      if (c) return c;
    }

    if (!b.skipSpecials) {
      if (ready(ATOM_ID.q) && this.canQ('npc', tgt.x, tgt.y) && !(tier === 'medium' && s.twin)) {
        const go = tier === 'small' ? b.dist < INVADE_RANGE * 0.85 && tgt.hp > 25
          : tier === 'large' ? true
            : b.dist < SPLIT_BLAST_R + 40;
        if (go) { const c = cast(ATOM_ID.q, tgt.x, tgt.y); if (c) return c; }
      }
      if (tier === 'large') {
        if (ready(ATOM_ID.f) && b.dist < CONSUME_R * Math.max(1, s.size * 0.7) + 20 && (this.isClobbered(tgt) || !ready(ATOM_ID.r))) {
          const c = cast(ATOM_ID.f, tgt.x, tgt.y); if (c) return c;
        }
        if (ready(ATOM_ID.r) && b.dist < CLOBBER_R * Math.max(1, s.size * 0.7) + 20) { const c = cast(ATOM_ID.r, tgt.x, tgt.y); if (c) return c; }
      } else if (tier === 'medium') {
        if (ready(ATOM_ID.r) && (this.npcBondPickup() || s.bonds.length < Math.min(this.focus('npc', 'covalent') ? COVALENT_BOT_BONDS : 2, this.bondCap('npc')))) { const c = cast(ATOM_ID.r); if (c) return c; }
        if (ready(ATOM_ID.f) && b.dist < DRAIN_RANGE + 30 && (this.electronCount('npc') < 6 || !this.isUnstable(tgt))) {
          const c = cast(ATOM_ID.f, tgt.x, tgt.y); if (c) return c;
        }
      } else {
        if (ready(ATOM_ID.r) && b.dist < TEAR_RANGE) { const c = cast(ATOM_ID.r, tgt.x, tgt.y); if (c) return c; }
        if (ready(ATOM_ID.f) && b.hpRatio < 0.5 && b.dist < 260) { const c = cast(ATOM_ID.f); if (c) return c; }
      }
      if (ready(ATOM_ID.cut) && this.canCut('npc') && this.npcCutHits(self, tgt) && order[want] <= order[tier] && tier !== 'small') {
        const c = cast(ATOM_ID.cut); if (c) return c;
      }
    }

    if (this.canClick('npc')) {
      const inReach = tier === 'small' ? b.dist < this.dashRange('npc') + 40 : tier === 'large' ? b.dist < SLAM_R * Math.max(1, s.size * 0.75) + 30 : true;
      if (inReach) { const c = cast(ATOM_ID.click, tgt.x, tgt.y); if (c) return c; }
    }

    // Walk: in close when there is something to land, a gap otherwise.
    if (tier === 'medium') {
      const reach = this.shellR('npc', 1);
      if (this.electronCount('npc') >= 3 || s.bonds.length) b.moveToward(tgt.x, tgt.y, Math.max(20, reach - this.bodyR(tgt) * 0.5));
      else if (b.dist > 300) b.moveToward(tgt.x, tgt.y, 260);
    } else {
      b.moveToward(tgt.x, tgt.y, tier === 'large' ? 40 : DASH_RANGE * 0.7);
    }
    return null;
  }
}
