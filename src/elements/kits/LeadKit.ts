import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { FONT_DISPLAY, FONT_UI } from '../../ui/Theme';
import {
  GunType, LD, LeadAvatar, LeadColorFn,
  drawBlast, drawFlyingSlug, drawGun, drawHoverSlug, drawIntake, drawMuzzleFlash, drawSelectRing, drawShard,
  drawTracer, gunMuzzle,
} from './LeadVisuals';
import {
  LACED_TINT, LX, MOLTEN_TINT, drawBoost, drawFlameGout, drawGuideCone, drawHotBarrel, drawLeadGrenade, drawLeadRocket, drawMarketShard,
  drawNeedle, drawPuddle, lacedColor,
} from './LeadUpgradeVisuals';
import { LEAD_GUNS, LEAD_GUN_TYPES, MARKET_GUNS, isLeadGun, isMarketGun } from './LeadGuns';
import { AilmentHost, LeadAilments } from './LeadAilments';
import { FloatingPistol, drawPistols, makePistols, pistolBarrage, updatePistols } from './LeadPistols';

const BOTH: Owner[] = ['player', 'npc'];

export const LEAD_ELEMENT_ID = 'lead';
export const LEAD_ID = {
  handgun: 'lead-handgun',
  barrage: 'lead-barrage',
  accumulate: 'lead-accumulate',
  disposal: 'lead-disposal',
  builder: 'lead-builder',
};
/** The mastery ability (C). */
export const LEAD_BITE_ID = 'lead-bite';

export interface LeadExtras {
  masteryOn(): boolean;
  npcMasteryOn(): boolean;
  npcMasteryBind(slot: string): string | null;
  addMasteryStat(key: string, amount: number): void;
}
type Api = KitArenaApi & LeadExtras;
type Stat = 'recallHits' | 'barrageHits' | 'shardHits' | 'builderHits';

// ── Hand Gun (Click) ──────────────────────────────────────────────────────────
const SLUG_SPEED = 950;
const SLUG_BACK_SPEED = 900;
const SLUG_DMG = 14;
const SLUG_BACK_DMG = 10;
const SLUG_HIT_PAD = 7;
/** The slug can't be recalled until it has flown this long. */
const SLUG_MIN_FLIGHT_MS = 120;
/** Off the screen: the gunman forms a new slug, and this long it takes, plus this for every other one he lost. */
const RELOAD_MS = 2000;
const RELOAD_EXTRA_MS = 1200;
/** Held: another bullet forms this often, and they all leave together, this far apart. */
const VOLLEY_MAX = 5;
const VOLLEY_STEP_MS = 320;
const VOLLEY_FAN = 0.075;
/** The return arc: a turn rate that tightens the longer it flies, so it always comes home. */
const BACK_TURN_MIN = 4.5;
const BACK_TURN_MAX = 15;
const BACK_TURN_RAMP_MS = 900;
const BACK_MAX_MS = 3500;
const CATCH_R = 24;

// ── Barrage of Lead (E) / Gun Accumulation (R) ────────────────────────────────
const ARSENAL_MAX = 4;
const BULLET_LIFE_MS = 2400;
const TEX_BULLET = 'proj-lead-bullet';
const TEX_PELLET = 'proj-lead-pellet';

const PISTOL_DMG = 14;
const AR_DMG = 7;
const AR_GAP_MS = 70;
const RIFLE_DMG = 32;
const RIFLE_LEN = 950;
const SHOTGUN_PELLETS = 7;
const SHOTGUN_DMG = 5;
const SHOTGUN_SPREAD = 0.35;
const SHOTGUN_LIFE_MS = 300;
const MG_ROUNDS = 12;
const MG_DMG = 4;
const MG_GAP_MS = 45;
const MG_SPREAD = 0.22;

// ── Disposal (F) ──────────────────────────────────────────────────────────────
const THROW_SPEED = 700;
const THROW_RANGE = 520;
const BLAST_R = 80;
const BLAST_DMG = 22;
const SHARD_REST_MS = 8000;
const SHARD_RECALL_SPEED = 820;
const SHARD_PAST_DIST = 110;
const SHARD_AIM_MS = 1400;
const SHARD_LOOSE_MS = 900;

// ── Bullet Builder (Q) ────────────────────────────────────────────────────────
const BUILDER_MS = 5000;
const BUILDER_R = 210;
const BUILDER_HALF = 0.42;
const BUILDER_MAX = 30;
/** Molten Lead (Q upgrade). Without it, what goes back out is worth what came in. */
const MOLTEN_MULT = 1.2;
const MOLTEN_DPS = 4;
const MOLTEN_MS = 3000;
const PUDDLE_MS = 4000;
const PUDDLE_DMG = 4;
const PUDDLE_MAX = 24;
const BUILDER_SPREAD = 0.52;
const BUILDER_SPEED = 820;
/** After the intake closes the shotgun stays loaded this long; then it goes off on its own. */
const BUILDER_LOADED_MS = 10000;
const BUILDER_OWN_PELLETS = 6;
const BUILDER_OWN_DMG = 6;

// Focuses
/** Homecoming: the slug learns its way home, and hits harder each time it gets there. */
const HOMECOMING_PER_CATCH = 3;
const HOMECOMING_CATCHES = 5;
const HOMECOMING_SPEED = 1.25;
const HOMECOMING_RELOAD_MS = 3500;
const HOMECOMING_GUNS = 0.65;
/** Arms Dealer: guns come in pairs. */
const DEALER_ARSENAL = 6;
const DEALER_SLUG = 0.6;
const DEALER_SHRAPNEL = 0.5;
/** Scrapyard: shrapnel is a minefield first and ammunition second. */
const SCRAP_REST_MS = 16000;
/** Of what the piece would deal when called back. */
const SCRAP_STEP = 0.6;
const SCRAP_RECALL = 0.65;
const SCRAP_ARSENAL = 2;
const SCRAP_MAX = 60;

// ── Lead Guide (E upgrade) ────────────────────────────────────────────────────
/** Either side of the aim: as wide as the cone starts. */
const GUIDE_HALF = 0.5;
const GUIDE_MS = 2200;
const GUIDE_SPEED = 0.5;
const GUIDE_TAKEN = 1.25;
/** Aimed guns fire at a point this far down the line, so what they fire runs along it. */
const GUIDE_FAR = 900;

// ── Dark Market Weaponry (R upgrade) ──────────────────────────────────────────
const FLAME_MS = 1200;
const FLAME_GAP_MS = 55;
const FLAME_DMG = 4;
const FLAME_HIT_MS = 150;
const FLAME_LIFE_MS = 400;
const FLAME_SPEED = 430;
const FLAME_DPS = 3;
const FLAME_BURN_MS = 2500;
const ROCKET_DMG = 42;
const ROCKET_R = 130;
const ROCKET_SPEED = 520;
const MINI_WIND_MS = 900;
const MINI_ROUNDS = 45;
const MINI_GAP_MS = 38;
const MINI_DMG = 3;
const MINI_SPREAD = 0.42;
const SNIPER_DMG = 40;
const GRENADE_DMG = 48;
const GRENADE_R = 140;
const GRENADE_FUSE_MS = 1500;
const GRENADE_SPEED = 400;
const GRENADE_LIFT = 270;
const GRENADE_G = 900;
const GRENADE_BODY = 6;

// ── Parting Shot (F upgrade) ──────────────────────────────────────────────────
const PARTING_RIFLE = 40;
const PARTING_SNIPER = 30;

// ── Mastery ───────────────────────────────────────────────────────────────────
const FLOAT_DMG = 2;
const BITE_HEAL = 50;
const BITES_MAX = 5;
const BITE_DEALT = 0.08;
const BITE_TAKEN = 0.08;
const BITE_SLOW = 0.07;
const BITE_HOLD_MS = 5000;
const PLAGUE_TICK_MS = 1500;
const PLAGUE_PCT = 0.01;
const BOOST_MS = 6000;
const BOOST_CD_MS = 16000;
const BOOST_DEALT = 1.35;
const BOOST_TAKEN = 0.8;
const BOOST_SPEED = 1.3;

/** A projectile swallowed by Bullet Builder: everything needed to fire it back out as itself. */
interface Swallowed {
  key: string;
  frame: string | number;
  damage: number;
  tint: number | null;
  sx: number;
  sy: number;
  alpha: number;
  blend: number | string | Phaser.BlendModes;
  /** Its sprite's rotation relative to its flight, so a sideways sprite comes back sideways. */
  rotOff: number;
  /** Its own flags and numbers (the tags kits read at the hit choke points), copied back on. */
  props: Record<string, number | string | boolean>;
  isPowered: boolean;
  perkBoost: number;
  ruinRusted: boolean;
}

interface Slug {
  x: number; y: number; vx: number; vy: number;
  phase: 'out' | 'back';
  born: number;
  backAt: number;
  hit: Set<Fighter>;
  trail: { x: number; y: number }[];
  /** It has hit somebody this trip. */
  landed: boolean;
  /** Which of its volley it is, the same on both machines. */
  id: number;
}

type ShardPhase = 'burst' | 'rest' | 'toUser' | 'past' | 'toAim' | 'loose';
interface Shard {
  type: GunType;
  x: number; y: number; vx: number; vy: number;
  phase: ShardPhase;
  at: number;
  until: number;
  hit: Set<Fighter>;
  spin: number;
  travelled: number;
}

interface Held { type: GunType; x: number; y: number; ang: number; flashAt: number; recoil: number; spinUntil?: number }
interface Thrown { type: GunType; x0: number; y0: number; x1: number; y1: number; born: number; dur: number }
/** One thing a gun still has to do: its next round, a burst of flame. */
interface Queued { at: number; run: () => void }
interface Tracer { x0: number; y0: number; x1: number; y1: number; born: number; big: boolean }
interface Blast { x: number; y: number; r: number; born: number; seed: number }
/** Parting Shot: a thrown gun hanging in the air, firing for the last time. */
interface Parting { th: Thrown; gun: Held; born: number; ms: number; spin: number }
interface Rocket { x: number; y: number; vx: number; vy: number; born: number; seeks: boolean; stat: Stat | null; mult: number }
interface Grenade { x: number; y: number; vx: number; vy: number; z: number; vz: number; spin: number; born: number; stat: Stat | null; mult: number }
interface Flame { x: number; y: number; vx: number; vy: number; born: number; seed: number; mult: number; stat: Stat | null }
interface Puddle { owner: Owner; x: number; y: number; r: number; born: number; until: number; seed: number; lead: boolean }
interface Timed { p: Projectile; dieAt: number; x: number; y: number; molten: { owner: Owner; r: number } | null }

interface Side {
  slugs: Slug[];
  /** > 0: the click is held, and bullets are forming since this time. */
  chargeAt: number;
  /** Online: how many the other machine said this volley is, and which bullet it is calling back. */
  netCount: number;
  netPick: number;
  /** How long the reload under way takes in all. */
  reloadTotal: number;
  /** > 0: a new slug is forming until this time. */
  reloadUntil: number;
  /** Homecoming: trips home since the slug was last lost. */
  catches: number;
  arsenal: Held[];
  selected: number;
  shards: Shard[];
  thrown: Thrown[];
  queued: Queued[];
  tracers: Tracer[];
  blasts: Blast[];
  /** Bullet Builder: the intake is open until this time (0 = closed). */
  intakeUntil: number;
  captured: Swallowed[];
  /** The tactical shotgun is loaded until this time (0 = not loaded). */
  loadedUntil: number;
  builderFlashAt: number;
  flashAt: number;
  /** Lead Guide: E is held since this time (0 = not), and the cone the next barrage goes out with. */
  guideAt: number;
  guideHalf: number | null;
  parting: Parting[];
  rockets: Rocket[];
  grenades: Grenade[];
  flames: Flame[];
  /** When each body can next be hurt by this side's flames, and by its puddles. */
  flameNext: Map<Fighter, number>;
  puddleNext: Map<Fighter, number>;
  pistols: FloatingPistol[];
  /** Bite the Bullet. */
  bites: number;
  plagued: boolean;
  holdAt: number;
  needleAt: number;
  boostUntil: number;
  boostAt: number;
  plagueNext: number;
  lastHp: number;
}

const makeSide = (): Side => ({
  slugs: [], chargeAt: 0, netCount: 0, netPick: -1, reloadTotal: RELOAD_MS, reloadUntil: 0, catches: 0, arsenal: [], selected: 0, shards: [], thrown: [], queued: [], tracers: [], blasts: [],
  intakeUntil: 0, captured: [], loadedUntil: 0, builderFlashAt: 0, flashAt: 0,
  guideAt: 0, guideHalf: null, parting: [], rockets: [], grenades: [], flames: [], flameNext: new Map(), puddleNext: new Map(), pistols: [],
  bites: 0, plagued: false, holdAt: 0, needleAt: -9999, boostUntil: 0, boostAt: 0, plagueNext: 0, lastHp: 0,
});

interface MenuCard { x: number; y: number; w: number; h: number; type: GunType }

/**
 * Lead — a shady gunman who makes magic and guns work together. See `src/elements/lead.ts`.
 *
 * - **Hand Gun** — the slug over the hand flies straight and pierces; held, more form (up to five) and leave together. Each
 *   recast arcs one of them home (piercing again). Each one lost off the screen makes the next take longer to form. The recast
 *   also calls in every bit of Disposal shrapnel lying on the field: it arcs to the gunman, flies past him and curls back onto
 *   the cursor.
 * - **Barrage of Lead** — every collected gun fires at once from where it floats.
 * - **Gun Accumulation** — pick one of three guns (up to four carried, two floating each side).
 * - **Disposal** — the selected gun (right-click cycles) is thrown to the cursor and blows into
 *   shrapnel: more rounds in its magazine, more shrapnel, each piece weaker.
 * - **Bullet Builder** — a tactical shotgun sucks in enemy shots for 5s; the next click blasts
 *   them back out as themselves (texture, tint, size and their own tags).
 *
 * Upgrades: Lead Lacing (click: `LeadAilments`), Lead Guide (E: held, `guideAt`), Dark Market Weaponry (R: five more guns, all
 * numbers in `LeadGuns.ts`), Parting Shot (F: `parting`), Molten Lead (Q: `puddles`). Mastery: two pistols (`LeadPistols.ts`) and
 * Bite the Bullet (C), which ends in lead plague. Every hit goes through `hurt`, or `onLanded` for an arena projectile.
 *
 * The slug, shrapnel, rifle shots and blasts are kit-owned and only the owner's sim deals their
 * damage. Barrage and Bullet Builder fire real arena projectiles. Online, casts replay on both
 * machines, and `replayNet` lists what else is told; `led-pk:<gun>` (a pick), `led-sel:<i>` (the selection) and `led-qx` (an intake closed
 * early) are relayed. Invasion: `api.enemies`.
 */
export class LeadKit implements KitModule, AilmentHost {
  readonly id = LEAD_ELEMENT_ID;
  readonly api: Api;
  private readonly pcol: LeadColorFn;
  private readonly ncol: LeadColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  /** Short-range shots (shotgun pellets) die after their life. */
  private timed: Timed[] = [];
  /** Boiling lead and burning fuel, both sides' (`FloorHazards` reads this). */
  private puddles: Puddle[] = [];
  private readonly ail: LeadAilments;
  t = 0;

  // Input edges and the R picker.
  private leftWasDown = false;
  private rightWasDown = false;
  /** A click that picked from the menu must be released before it can fire. */
  private clickLatched = false;
  private menuOpen = false;
  private menuCards: MenuCard[] = [];
  private menuGfx: Phaser.GameObjects.Graphics | null = null;
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private menuHover = -1;
  private numKeys: Phaser.Input.Keyboard.Key[] = [];

  constructor(api: Api) {
    this.api = api;
    this.ail = new LeadAilments(this);
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  col(owner: Owner): LeadColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'homecoming' | 'armsdealer' | 'scrapyard'): boolean {
    return this.api.hasFocus(owner, `lead-${name}`);
  }
  private arsenalMax(owner: Owner): number {
    return this.focus(owner, 'armsdealer') ? DEALER_ARSENAL : this.focus(owner, 'scrapyard') ? SCRAP_ARSENAL : ARSENAL_MAX;
  }
  private reloadMs(owner: Owner): number { return this.focus(owner, 'homecoming') ? HOMECOMING_RELOAD_MS : RELOAD_MS; }
  private slugSpeed(owner: Owner): number { return this.focus(owner, 'homecoming') ? HOMECOMING_SPEED : 1; }
  /** Lead Lacing turns everything he fires purple. */
  private shotCol(owner: Owner): LeadColorFn { return this.up(owner, 'click') ? lacedColor(this.col(owner)) : this.col(owner); }
  private up(owner: Owner, slot: 'click' | 'e' | 'r' | 'f' | 'q'): boolean { return this.api.hasUpgrade(owner, slot); }
  private mastered(owner: Owner): boolean { return this.isLead(owner) && (owner === 'player' ? this.api.masteryOn() : this.api.npcMasteryOn()); }
  private hasBite(owner: Owner): boolean {
    return this.mastered(owner) && (owner === 'player' ? this.api.masteryBind('shift') : this.api.npcMasteryBind('shift')) === LEAD_BITE_ID;
  }
  private boosted(owner: Owner): boolean { return this.side(owner).boostUntil > this.now; }
  /** What bites and the plague's boost do to everything he deals. */
  private dealt(owner: Owner): number { return this.boosted(owner) ? BOOST_DEALT : 1 - BITE_DEALT * this.side(owner).bites; }
  private stat(owner: Owner, key: Stat | null): void { if (key && owner === 'player') this.api.addMasteryStat(key, 1); }
  /** Free to start or finish a cast of the kit's own (a held charge)? */
  private canAct(f: Fighter, click = false): boolean {
    const wall = Date.now();
    return this.alive(f) && wall >= f.disarmedUntil && wall >= f.stunnedUntil && wall >= f.chickenUntil && (click || wall >= f.silencedUntil);
  }

  private slugDmg(owner: Owner, base: number): number {
    return base * (this.focus(owner, 'armsdealer') ? DEALER_SLUG : 1) + HOMECOMING_PER_CATCH * this.side(owner).catches;
  }
  private gunMult(owner: Owner): number { return this.focus(owner, 'homecoming') ? HOMECOMING_GUNS : 1; }

  private isLead(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === LEAD_ELEMENT_ID : this.api.npcElementId === LEAD_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline) this.api.broadcast(id);
  }
  relayDuel(owner: Owner, id: string): void { if (!this.api.isInvasion) this.relay(owner, id); }

  sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof LeadAvatar) av.flare = 1;
  }

  /** A bullet, blast or piece of shrapnel of the kit's own lands. */
  private hurt(owner: Owner, f: Fighter, dmg: number, x: number, y: number, stat: Stat | null = null): void {
    if (!this.simulates(owner) || !this.alive(f)) return;
    if (this.up(owner, 'click')) this.ail.struck(owner, f);
    this.stat(owner, stat);
    f.takeDamage(dmg * this.dealt(owner), { source: this.fighter(owner), sourceX: x, sourceY: y });
  }

  /** Burning, boiling lead, a headache going off: no bullet landed, so nothing is stored. */
  hurtPlain(owner: Owner, f: Fighter, dmg: number, dot: boolean): void {
    const self = this.fighter(owner);
    if (!this.simulates(owner) || !this.alive(f)) return;
    if (f === self) { f.applySelfDamage(Math.round(dmg)); return; }
    f.takeDamage(dmg * this.dealt(owner), dot ? { source: self, dot: true } : { source: self, sourceX: f.x, sourceY: f.y });
  }

  /** What one of his arena projectiles does on top of its damage. */
  private onLanded(owner: Owner, target: Phaser.GameObjects.GameObject, stat: Stat | null, molten: boolean, floating = false): void {
    if (!this.simulates(owner)) return;
    const f = target as Fighter;
    if (this.up(owner, 'click')) this.ail.struck(owner, f);
    if (molten) this.ail.burn(owner, f, MOLTEN_DPS, MOLTEN_MS);
    if (floating) this.ail.mark(owner, f, 'pistol');
    this.stat(owner, stat);
  }

  private nearest(owner: Owner, x: number, y: number): Fighter | null {
    let best: Fighter | null = null, bd = Infinity;
    for (const t of this.targetsOf(owner)) { const d = Math.hypot(t.x - x, t.y - y); if (d < bd) { bd = d; best = t; } }
    return best;
  }

  /** Where `owner` is aiming: the cursor for the local player, the nearest enemy otherwise. */
  aimPoint(owner: Owner): { x: number; y: number } {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return { x: p.worldX, y: p.worldY };
    }
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d < bd) { bd = d; best = t; }
    }
    return best ? { x: best.x, y: best.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
  }

  /** The spot over the right hand where the slug hovers. */
  private hoverSpot(owner: Owner): { x: number; y: number } {
    const av = this.avatar(owner);
    if (av) {
      const h = av.handPos(1);
      if (Number.isFinite(h.x) && (h.x !== 0 || h.y !== 0)) return { x: h.x, y: h.y - 13 };
    }
    const f = this.fighter(owner);
    const a = this.aimOf(owner);
    return { x: f.x + Math.cos(a) * 22, y: f.y + Math.sin(a) * 22 - 13 };
  }

  private outOfBounds(x: number, y: number, pad: number): boolean {
    const b = this.api.bounds;
    return x < b.left - pad || x > b.right + pad || y < b.top - pad || y > b.bottom + pad;
  }

  /** Distance from (px, py) to the segment a→b. */
  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const ex = bx - ax;
    const ey = by - ay;
    const len2 = ex * ex + ey * ey;
    const u = len2 > 0 ? Phaser.Math.Clamp(((px - ax) * ex + (py - ay) * ey) / len2, 0, 1) : 0;
    return Math.hypot(px - (ax + ex * u), py - (ay + ey * u));
  }

  /** Turn velocity (vx, vy) toward (tx, ty) by at most `turn` radians, at `speed`. */
  private steer(o: { x: number; y: number; vx: number; vy: number }, tx: number, ty: number, turn: number, speed: number): void {
    const cur = Math.atan2(o.vy, o.vx);
    const want = Math.atan2(ty - o.y, tx - o.x);
    const diff = Phaser.Math.Angle.Wrap(want - cur);
    const next = cur + Phaser.Math.Clamp(diff, -turn, turn);
    o.vx = Math.cos(next) * speed;
    o.vy = Math.sin(next) * speed;
  }

  // ── Public reads (HUD, bot) ────────────────────────────────────────────────

  arsenalOf(owner: Owner): GunType[] { return this.side(owner).arsenal.map((h) => h.type); }
  selectedOf(owner: Owner): number { return this.side(owner).selected; }
  slugInHand(owner: Owner): boolean {
    const s = this.side(owner);
    return !s.slugs.length && s.reloadUntil <= this.now;
  }
  slugsOut(owner: Owner): number { return this.side(owner).slugs.length; }
  /** Bullets formed by the click being held: 1 the moment it goes down. Homecoming only ever has the one. */
  volley(owner: Owner): number {
    const s = this.side(owner);
    if (!s.chargeAt || this.focus(owner, 'homecoming')) return 1;
    return Math.min(VOLLEY_MAX, 1 + Math.floor((this.now - s.chargeAt) / VOLLEY_STEP_MS));
  }
  headacheOn(owner: Owner, f: Fighter): { hits: number; worth: number; left: number } | null { return this.ail.acheOn(owner, f); }
  isPlagued(owner: Owner): boolean { return this.side(owner).plagued; }
  /** Lead Guide: 0 (just raised) to 1 (one straight line). */
  guideK(owner: Owner): number {
    const at = this.side(owner).guideAt;
    return at > 0 ? Math.min(1, (this.now - at) / GUIDE_MS) : 0;
  }
  intakeOpen(owner: Owner): boolean { return this.side(owner).intakeUntil > this.now; }
  shotgunLoaded(owner: Owner): boolean { return this.side(owner).loadedUntil > 0; }
  restingShards(owner: Owner): number {
    return this.side(owner).shards.filter((s) => s.phase === 'rest' || s.phase === 'burst').length;
  }

  // ── Click: Hand Gun ────────────────────────────────────────────────────────

  /**
   * Click: fire the slug, and every other one a held click has formed — or, while any are out, call one back (and every resting
   * shard). A loaded Bullet Builder fires first.
   */
  doHandgun(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (s.loadedUntil > 0) { this.blastBuilder(owner, tx, ty); return; }
    if (s.intakeUntil > this.now) return;
    // The other machine's word comes just ahead of its cast; its clock on a bullet coming home may differ from this one's.
    if (s.netCount > 0 && !this.simulates(owner)) { s.slugs = []; s.reloadUntil = 0; }
    if (this.slugInHand(owner)) { this.fireVolley(owner, tx, ty); return; }
    this.recall(owner);
  }

  private beginCharge(owner: Owner): void {
    this.side(owner).chargeAt = this.now;
    this.relay(owner, 'led-ch:0');
  }

  private fireVolley(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const n = s.netCount || this.volley(owner);
    s.chargeAt = 0;
    s.netCount = 0;
    const from = this.hoverSpot(owner);
    const base = Math.atan2(ty - from.y, tx - from.x);
    const speed = SLUG_SPEED * this.slugSpeed(owner);
    for (let i = 0; i < n; i++) {
      const o = i - (n - 1) / 2, ang = base + o * VOLLEY_FAN;
      s.slugs.push({
        x: from.x - Math.sin(base) * o * 7, y: from.y + Math.cos(base) * o * 7, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
        phase: 'out', born: this.now, backAt: 0, hit: new Set(), trail: [], landed: false, id: i,
      });
    }
    s.flashAt = this.now;
    this.avatar(owner)?.play('punch', base, 260);
    this.flare(owner);
    this.sfx(owner, 'musket', from.x, 1.5 - 0.1 * (n - 1), 0.45 + 0.07 * (n - 1));
    this.sfx(owner, 'whoosh', from.x, 1.8, 0.25);
  }

  /** The one a recast calls back: of those still flying out, whichever is about to be lost. */
  private nextRecall(owner: Owner): Slug | null {
    const s = this.side(owner), b = this.api.bounds;
    const out = s.slugs.filter((sl) => sl.phase === 'out' && this.now - sl.born >= SLUG_MIN_FLIGHT_MS);
    const told = out.find((sl) => sl.id === s.netPick);
    if (told) return told;
    const left = (sl: Slug): number => Math.min(
      sl.vx > 1 ? (b.right - sl.x) / sl.vx : sl.vx < -1 ? (b.left - sl.x) / sl.vx : Infinity,
      sl.vy > 1 ? (b.bottom - sl.y) / sl.vy : sl.vy < -1 ? (b.top - sl.y) / sl.vy : Infinity,
    );
    return out.length ? out.reduce((a, c) => (left(c) < left(a) ? c : a)) : null;
  }

  /** The recast: one slug arcs home, and every shard on the field comes in, past, and back out at the cursor. */
  private recall(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    let any = false;
    const sl = this.nextRecall(owner);
    s.netPick = -1;
    if (sl) {
      sl.phase = 'back';
      sl.backAt = this.now;
      sl.hit.clear();
      any = true;
    }
    let side = 1;
    for (const sh of s.shards) {
      if (sh.phase !== 'rest' && sh.phase !== 'burst') continue;
      // Kicked off sideways, so the whole cloud swings in on an arc instead of a straight line.
      const toUser = Math.atan2(f.y - sh.y, f.x - sh.x);
      const kick = toUser + side * (0.9 + Math.random() * 0.5);
      side = -side;
      sh.vx = Math.cos(kick) * SHARD_RECALL_SPEED * 0.75;
      sh.vy = Math.sin(kick) * SHARD_RECALL_SPEED * 0.75;
      sh.phase = 'toUser';
      sh.at = this.now;
      sh.hit.clear();
      any = true;
    }
    if (!any) return;
    this.avatar(owner)?.play('clap', this.aimOf(owner), 320);
    this.flare(owner);
    this.sfx(owner, 'magnet-pull', f.x, 1.3, 0.5);
  }

  private updateSlugs(owner: Owner, dt: number): void {
    const s = this.side(owner);
    for (const sl of [...s.slugs]) if (!this.flySlug(owner, sl, dt)) s.slugs.splice(s.slugs.indexOf(sl), 1);
  }

  /** One bullet's frame; false once it is home or gone. */
  private flySlug(owner: Owner, sl: Slug, dt: number): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const px = sl.x;
    const py = sl.y;
    if (sl.phase === 'back') {
      if (!this.alive(f)) return false;
      const k = Math.min(1, (this.now - sl.backAt) / BACK_TURN_RAMP_MS);
      this.steer(sl, f.x, f.y, (BACK_TURN_MIN + (BACK_TURN_MAX - BACK_TURN_MIN) * k) * this.slugSpeed(owner) * dt, SLUG_BACK_SPEED * this.slugSpeed(owner));
    }
    sl.x += sl.vx * dt;
    sl.y += sl.vy * dt;
    sl.trail.push({ x: sl.x, y: sl.y });
    if (sl.trail.length > 7) sl.trail.shift();

    // Pierce: every body once per leg.
    for (const t of this.targetsOf(owner)) {
      if (sl.hit.has(t)) continue;
      if (this.segDist(t.x, t.y, px, py, sl.x, sl.y) > this.bodyR(t) + SLUG_HIT_PAD) continue;
      sl.hit.add(t);
      sl.landed = true;
      this.hurt(owner, t, this.slugDmg(owner, sl.phase === 'out' ? SLUG_DMG : SLUG_BACK_DMG), sl.x, sl.y, sl.phase === 'back' ? 'recallHits' : null);
      this.sfx(owner, 'hit-medium', t.x, 1.4, 0.4);
    }

    if (sl.phase === 'out') {
      if (!this.outOfBounds(sl.x, sl.y, 10)) return true;
      // Gone off the screen: another to form, on top of any already owed.
      s.catches = 0;
      if (s.reloadUntil > this.now) { s.reloadUntil += RELOAD_EXTRA_MS; s.reloadTotal += RELOAD_EXTRA_MS; } else {
        s.reloadTotal = this.reloadMs(owner);
        s.reloadUntil = this.now + s.reloadTotal;
      }
      this.sfx(owner, 'reload', f.x, 0.8, 0.35);
      return false;
    }
    if (Math.hypot(f.x - sl.x, f.y - sl.y) >= CATCH_R && this.now - sl.backAt <= BACK_MAX_MS) return true;
    if (sl.landed && this.focus(owner, 'homecoming')) s.catches = Math.min(HOMECOMING_CATCHES, s.catches + 1);
    this.sfx(owner, 'clang', f.x, 2, 0.25);
    return false;
  }

  // ── E: Barrage of Lead ─────────────────────────────────────────────────────

  canBarrage(owner: Owner): boolean { return this.side(owner).arsenal.length > 0; }

  doBarrage(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const half = s.guideHalf;
    s.guideHalf = null;
    s.guideAt = 0;
    if (!s.arsenal.length) { f.resetCooldown(LEAD_ID.barrage); return; }
    if (half !== null) {
      // Aimed: everything runs along his own line of sight.
      const a = Math.atan2(ty - f.y, tx - f.x);
      tx = f.x + Math.cos(a) * GUIDE_FAR;
      ty = f.y + Math.sin(a) * GUIDE_FAR;
    }
    for (const gun of s.arsenal) this.fireGun(owner, gun, tx, ty, half);
    if (s.pistols.length) pistolBarrage(s.pistols, this.now);
    this.avatar(owner)?.play('flex', this.aimOf(owner), 420);
    this.flare(owner);
  }

  /** One carried gun does its thing at (tx, ty). `half` is Lead Guide's cone (null without it): at 0 nothing spreads at all. */
  private fireGun(owner: Owner, gun: Held, tx: number, ty: number, half: number | null): void {
    const s = this.side(owner), now = this.now;
    const own = half === null ? 1 : half / GUIDE_HALF;
    const wob = (): number => (half ? (Math.random() - 0.5) * 2 * half : 0);
    const at = (): number => Math.atan2(ty - gun.y, tx - gun.x);
    /** Long bursts follow the cursor, unless they were aimed. */
    const live = (): number => { const p = this.aimPoint(owner); return half === null ? Math.atan2(p.y - gun.y, p.x - gun.x) : at(); };
    const ang = at() + wob();
    gun.ang = ang;
    const shot = (a: number, dmg: number, speed: number, tex = TEX_BULLET, life = BULLET_LIFE_MS, quiet = false): void => {
      gun.ang = a;
      this.gunShot(owner, gun, a, dmg, speed, tex, life, quiet, 'barrageHits');
    };
    switch (gun.type) {
      case 'pistol': shot(ang, PISTOL_DMG, 820); break;
      case 'ar':
        shot(ang, AR_DMG, 900);
        for (let i = 1; i < 3; i++) s.queued.push({ at: now + AR_GAP_MS * i, run: () => shot(at() + wob() + (Math.random() - 0.5) * 0.05 * own, AR_DMG, 900) });
        break;
      case 'rifle': this.hitscan(owner, gun, ang, RIFLE_DMG * this.gunMult(owner), 'barrageHits'); break;
      case 'sniper': this.hitscan(owner, gun, ang, SNIPER_DMG * this.gunMult(owner), 'barrageHits', { opens: true }); break;
      case 'shotgun':
        for (let i = 0; i < SHOTGUN_PELLETS; i++) {
          const a = ang + ((i / (SHOTGUN_PELLETS - 1) - 0.5) * 2 * SHOTGUN_SPREAD + (Math.random() - 0.5) * 0.06) * own;
          shot(a, SHOTGUN_DMG, 680 + Math.random() * 80, TEX_PELLET, SHOTGUN_LIFE_MS, i > 0);
        }
        gun.ang = ang;
        this.sfx(owner, 'shotgun', gun.x, 1.1, 0.45);
        break;
      case 'mg':
        for (let i = 0; i < MG_ROUNDS; i++) {
          s.queued.push({ at: now + MG_GAP_MS * i, run: () => shot(at() + wob() + (Math.random() - 0.5) * 2 * MG_SPREAD * own, MG_DMG, 880 + Math.random() * 60) });
        }
        break;
      case 'minigun':
        this.sfx(owner, 'engine', gun.x, 1.5, 0.45);
        gun.spinUntil = now + MINI_WIND_MS + MINI_ROUNDS * MINI_GAP_MS;
        for (let i = 0; i < MINI_ROUNDS; i++) {
          s.queued.push({ at: now + MINI_WIND_MS + MINI_GAP_MS * i, run: () => shot(live() + wob() + (Math.random() - 0.5) * 2 * MINI_SPREAD * own, MINI_DMG, 820 + Math.random() * 120, TEX_PELLET, BULLET_LIFE_MS, i % 2 > 0) });
        }
        break;
      case 'flamer':
        this.sfx(owner, 'flame-burst', gun.x, 1, 0.5);
        for (let i = 0; i * FLAME_GAP_MS < FLAME_MS; i++) {
          s.queued.push({ at: now + FLAME_GAP_MS * i, run: () => { gun.ang = live(); gun.flashAt = this.now; this.flame(owner, gun, gun.ang + wob() * 0.6 + (Math.random() - 0.5) * 0.34 * own, 'barrageHits'); } });
        }
        break;
      case 'bazooka': this.launchRocket(owner, gun, ang, false, 'barrageHits'); break;
      case 'launcher': this.launchGrenade(owner, gun, ang, 'barrageHits'); break;
    }
  }

  /** One round out of a gun. `quiet` skips the flash and sound (all but the first pellet). */
  private gunShot(
    owner: Owner, gun: Held, ang: number, dmg: number, speed: number, tex: string, life = BULLET_LIFE_MS, quiet = false, stat: Stat | null = null, floating = false,
  ): void {
    const m = gunMuzzle(gun.type, gun.x, gun.y, ang, 1);
    const p = new Projectile(this.api.scene, m.x, m.y, tex, dmg * (floating ? 1 : this.gunMult(owner)) * this.dealt(owner), owner === 'player');
    this.api.projectiles.add(p);
    p.launch(Math.cos(ang) * speed, Math.sin(ang) * speed);
    p.setRotation(ang);
    if (floating || this.up(owner, 'click')) p.setTint(this.col(owner)(LACED_TINT));
    p.landed = (t) => this.onLanded(owner, t, stat, false, floating);
    this.timed.push({ p, dieAt: this.now + life, x: m.x, y: m.y, molten: null });
    if (quiet) return;
    gun.flashAt = this.now;
    gun.recoil = 1;
    const fast = gun.type === 'mg' || gun.type === 'minigun';
    if (gun.type !== 'shotgun') this.sfx(owner, 'musket', m.x, fast ? 2.1 : 1.7, floating ? 0.12 : fast ? 0.18 : 0.3);
  }

  /** The rifles: a line that stops on the first body, or (a rifle's parting shot) goes through them all. */
  private hitscan(owner: Owner, gun: Held, ang: number, dmg: number, stat: Stat | null, o: { opens?: boolean; pierce?: boolean } = {}): void {
    const m = gunMuzzle(gun.type, gun.x, gun.y, ang, 1);
    const dx = Math.cos(ang), dy = Math.sin(ang), b = this.api.bounds;
    const tx = dx > 1e-6 ? (b.right - m.x) / dx : dx < -1e-6 ? (b.left - m.x) / dx : Infinity;
    const ty = dy > 1e-6 ? (b.bottom - m.y) / dy : dy < -1e-6 ? (b.top - m.y) / dy : Infinity;
    let end = Math.max(0, Math.min(o.opens ? 2000 : RIFLE_LEN, tx, ty));
    const back = Math.hypot(m.x - gun.x, m.y - gun.y);
    const on: { t: Fighter; d: number }[] = [];
    for (const t of this.targetsOf(owner)) {
      const d = (t.x - m.x) * dx + (t.y - m.y) * dy;
      // Point blank, they stand behind the muzzle.
      if (d < -back - this.bodyR(t) || d > end || Math.abs((t.x - m.x) * dy - (t.y - m.y) * dx) > this.bodyR(t) + 4) continue;
      on.push({ t, d });
    }
    on.sort((p, q) => p.d - q.d);
    if (!o.pierce && on.length) { on.length = 1; end = Math.max(0, on[0].d); }
    this.side(owner).tracers.push({ x0: m.x, y0: m.y, x1: m.x + dx * end, y1: m.y + dy * end, born: this.now, big: !!o.opens || !!o.pierce });
    for (const { t } of on) {
      this.hurt(owner, t, dmg, t.x, t.y, stat);
      if (o.opens) this.ail.mark(owner, t, 'sniper');
      this.sfx(owner, 'hit-heavy', t.x, 1.2, 0.45);
    }
    gun.flashAt = this.now;
    gun.recoil = o.opens ? 2 : 1.4;
    this.sfx(owner, 'air-snipe', m.x, o.opens ? 0.65 : 0.9, o.opens ? 0.65 : 0.45);
  }

  private updateQueued(owner: Owner): void {
    const s = this.side(owner);
    if (!s.queued.length) return;
    const now = this.now;
    const due = s.queued.filter((q) => now >= q.at);
    if (!due.length) return;
    s.queued = s.queued.filter((q) => now < q.at);
    if (!this.alive(this.fighter(owner))) return;
    for (const q of due) q.run();
  }

  // ── Lead Guide (E upgrade) ─────────────────────────────────────────────────

  private beginGuide(owner: Owner): boolean {
    const s = this.side(owner), f = this.fighter(owner);
    if (s.guideAt > 0 || !this.up(owner, 'e') || !this.canBarrage(owner) || !this.canAct(f) || f.getCooldownRatio(LEAD_ID.barrage) < 1) return false;
    s.guideAt = this.now;
    this.sfx(owner, 'beam-charge', f.x, 0.8, 0.35);
    this.relay(owner, 'led-gd');
    return true;
  }

  /** What the cone has closed to goes with the cast that follows. */
  private aimGuide(owner: Owner): void {
    const s = this.side(owner);
    s.guideHalf = GUIDE_HALF * (1 - this.guideK(owner));
    this.relay(owner, `led-gx:${Math.round(s.guideHalf * 1000)}`);
  }

  private dropGuide(owner: Owner): void {
    const s = this.side(owner);
    if (!s.guideAt) return;
    s.guideAt = 0;
    s.guideHalf = null;
    this.relay(owner, 'led-cn');
  }

  // ── What the dark market's guns fire ───────────────────────────────────────

  private flame(owner: Owner, gun: { type: GunType; x: number; y: number }, ang: number, stat: Stat | null): void {
    const m = gunMuzzle('flamer', gun.x, gun.y, ang, 1), sp = FLAME_SPEED * (0.85 + Math.random() * 0.3);
    this.side(owner).flames.push({ x: m.x, y: m.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, born: this.now, seed: Math.random() * 6, mult: this.gunMult(owner), stat });
  }

  private updateFlames(owner: Owner, dt: number): void {
    const s = this.side(owner), now = this.now;
    if (!s.flames.length) { if (s.flameNext.size) s.flameNext.clear(); return; }
    s.flames = s.flames.filter((fl) => now - fl.born < FLAME_LIFE_MS);
    const targets = this.targetsOf(owner);
    for (const fl of s.flames) {
      fl.x += fl.vx * dt; fl.y += fl.vy * dt;
      const r = this.flameR(now - fl.born);
      for (const t of targets) {
        if (now < (s.flameNext.get(t) ?? 0) || Math.hypot(t.x - fl.x, t.y - fl.y) > r + this.bodyR(t)) continue;
        s.flameNext.set(t, now + FLAME_HIT_MS);
        this.hurt(owner, t, FLAME_DMG * fl.mult, fl.x, fl.y, fl.stat);
        this.ail.burn(owner, t, FLAME_DPS, FLAME_BURN_MS);
      }
    }
  }
  private flameR(age: number): number { return 6 + 16 * Math.min(1, age / FLAME_LIFE_MS); }

  private launchRocket(owner: Owner, gun: Held, ang: number, seeks: boolean, stat: Stat | null): void {
    const m = gunMuzzle('bazooka', gun.x, gun.y, ang, 1);
    this.side(owner).rockets.push({ x: m.x, y: m.y, vx: Math.cos(ang) * ROCKET_SPEED, vy: Math.sin(ang) * ROCKET_SPEED, born: this.now, seeks, stat, mult: this.gunMult(owner) });
    gun.flashAt = this.now;
    gun.recoil = 2;
    this.sfx(owner, 'mortar-launch', m.x, 1.1, 0.6);
  }

  private updateRockets(owner: Owner, dt: number): void {
    const s = this.side(owner);
    for (const r of [...s.rockets]) {
      const px = r.x, py = r.y, prey = r.seeks ? this.nearest(owner, r.x, r.y) : null;
      if (prey) this.steer(r, prey.x, prey.y, 5 * dt, ROCKET_SPEED * 0.9);
      r.x += r.vx * dt; r.y += r.vy * dt;
      const met = this.targetsOf(owner).some((t) => this.segDist(t.x, t.y, px, py, r.x, r.y) <= this.bodyR(t) + 7);
      if (!met && !this.outOfBounds(r.x, r.y, -6) && this.now - r.born < 2600) continue;
      s.rockets.splice(s.rockets.indexOf(r), 1);
      this.boom(owner, r.x, r.y, ROCKET_R, ROCKET_DMG * r.mult, r.stat, true);
    }
  }

  private launchGrenade(owner: Owner, gun: Held, ang: number, stat: Stat | null, speed = GRENADE_SPEED): void {
    const m = gunMuzzle('launcher', gun.x, gun.y, ang, 1);
    this.side(owner).grenades.push({ x: m.x, y: m.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, z: 12, vz: GRENADE_LIFT, spin: 0, born: this.now, stat, mult: this.gunMult(owner) });
    gun.flashAt = this.now;
    gun.recoil = 1.4;
    this.sfx(owner, 'grenade-throw', m.x, 0.9, 0.6);
  }

  private updateGrenades(owner: Owner, dt: number): void {
    const s = this.side(owner), b = this.api.bounds;
    for (const g of [...s.grenades]) {
      g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; g.vz -= GRENADE_G * dt; g.spin += (g.vx >= 0 ? 1 : -1) * dt * 9;
      if (g.z <= 0 && g.vz < 0) {
        g.z = 0; g.vx *= 0.74; g.vy *= 0.74; g.vz = g.vz < -60 ? -g.vz * 0.58 : 0;
        if (g.vz) this.sfx(owner, 'clang', g.x, 1.4, 0.16);
      }
      if (g.x < b.left + 6 || g.x > b.right - 6) { g.x = Phaser.Math.Clamp(g.x, b.left + 6, b.right - 6); g.vx = -g.vx * 0.8; }
      if (g.y < b.top + 6 || g.y > b.bottom - 6) { g.y = Phaser.Math.Clamp(g.y, b.top + 6, b.bottom - 6); g.vy = -g.vy * 0.8; }
      // Off a body like off a wall, unless it is over their head.
      for (const t of this.targetsOf(owner)) {
        const nx = g.x - t.x, ny = g.y - t.y, d = Math.hypot(nx, ny) || 1, into = (g.vx * nx + g.vy * ny) / d;
        if (g.z > 34 || d > this.bodyR(t) + GRENADE_BODY || into >= 0) continue;
        g.vx -= 1.6 * into * nx / d; g.vy -= 1.6 * into * ny / d;
      }
      if (this.now - g.born < GRENADE_FUSE_MS) continue;
      s.grenades.splice(s.grenades.indexOf(g), 1);
      this.boom(owner, g.x, g.y, GRENADE_R, GRENADE_DMG * g.mult, g.stat, true);
    }
  }

  private boom(owner: Owner, x: number, y: number, r0: number, dmg: number, stat: Stat | null, big: boolean): void {
    const r = splashOf(this.fighter(owner), r0);
    this.side(owner).blasts.push({ x, y, r, born: this.now, seed: Math.random() * 6 });
    for (const t of this.targetsOf(owner)) if (Math.hypot(t.x - x, t.y - y) <= r + this.bodyR(t) * 0.5) this.hurt(owner, t, dmg, x, y, stat);
    this.sfx(owner, big ? 'explosion-large' : 'explosion-small', x, big ? 1.1 : 1.3, big ? 0.6 : 0.4);
    if (big) this.api.scene.cameras.main.shake(150, 0.005);
  }

  private addPuddle(owner: Owner, x: number, y: number, r: number, lead: boolean): void {
    if (this.outOfBounds(x, y, 0)) return;
    const mine = this.puddles.filter((p) => p.owner === owner);
    if (mine.length >= PUDDLE_MAX) this.puddles.splice(this.puddles.indexOf(mine[0]), 1);
    this.puddles.push({ owner, x, y, r: splashOf(this.fighter(owner), r), born: this.now, until: this.now + PUDDLE_MS, seed: Math.random() * 50, lead });
    this.sfx(owner, 'sizzle', x, 0.9, 0.3);
  }

  private updatePuddles(): void {
    const now = this.now;
    this.puddles = this.puddles.filter((p) => now < p.until);
    for (const owner of BOTH) {
      const s = this.side(owner), mine = this.puddles.filter((p) => p.owner === owner);
      if (!mine.length) { if (s.puddleNext.size) s.puddleNext.clear(); continue; }
      for (const t of this.targetsOf(owner)) {
        // Standing in three at once is no worse than standing in one.
        if (now < (s.puddleNext.get(t) ?? 0) || !mine.some((p) => Math.hypot(t.x - p.x, (t.y + 8 - p.y) / 0.8) < p.r + 8)) continue;
        s.puddleNext.set(t, now + 500);
        this.hurtPlain(owner, t, PUDDLE_DMG, true);
      }
    }
  }

  /** Take `except`'s enemies' puddles and grenades off the floor (the shared purge contract). */
  purgeSummons(x: number, y: number, r: number, except?: Owner): number {
    let n = 0;
    const near = (o: { x: number; y: number }, pad: number): boolean => Math.hypot(o.x - x, o.y - y) <= r + pad;
    this.puddles = this.puddles.filter((p) => { const hit = p.owner !== except && near(p, p.r); if (hit) n++; return !hit; });
    for (const o of BOTH) if (o !== except) this.side(o).grenades = this.side(o).grenades.filter((g) => { const hit = near(g, 8); if (hit) n++; return !hit; });
    return n;
  }

  // ── R: Gun Accumulation ────────────────────────────────────────────────────

  canAccumulate(owner: Owner): boolean { return this.side(owner).arsenal.length < this.arsenalMax(owner); }

  doAccumulate(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.canAccumulate(owner)) {
      f.resetCooldown(LEAD_ID.accumulate);
      if (owner === 'player') this.sfx(owner, 'ui-denied', f.x, 1, 0.4);
      return;
    }
    const shuffled = <T>(l: readonly T[]): T[] => [...l].map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    let offers = shuffled(LEAD_GUN_TYPES).slice(0, 3);
    if (this.up(owner, 'r')) {
      // The dark market always has something under the counter.
      const [first, ...rest] = shuffled(MARKET_GUNS);
      offers = shuffled([first, ...shuffled([...rest, ...LEAD_GUN_TYPES]).slice(0, 2)]);
    }
    this.avatar(owner)?.play('raise', this.aimOf(owner), 500);
    this.sfx(owner, 'gear-turn', f.x, 1.3, 0.4);
    if (owner === 'player') { this.openMenu(offers); return; }
    // The bot picks for itself; an online opponent's pick arrives as `led-pk`.
    if (this.simulates('npc')) this.addGun('npc', this.npcPick(offers));
  }

  private addGun(owner: Owner, type: GunType): void {
    const s = this.side(owner);
    if (s.arsenal.length >= this.arsenalMax(owner)) return;
    const f = this.fighter(owner);
    // It rises out of the gunman's coat, then drifts back to its slot.
    const n = this.focus(owner, 'armsdealer') ? Math.min(2, this.arsenalMax(owner) - s.arsenal.length) : 1;
    for (let i = 0; i < n; i++) s.arsenal.push({ type, x: f.x, y: f.y, ang: this.aimOf(owner), flashAt: 0, recoil: 0 });
    s.selected = s.arsenal.length - 1;
    this.sfx(owner, 'reload', f.x, 1.2, 0.45);
    this.flare(owner);
  }

  /** The slot a carried gun drifts to: two on each side, behind the gunman. */
  private slotFor(owner: Owner, i: number): { x: number; y: number } {
    const f = this.fighter(owner);
    const a = this.aimOf(owner);
    const side = i % 2 === 0 ? -1 : 1;
    const rank = Math.floor(i / 2);
    // Under Lead Guide they close up with the cone, until they stand in one file.
    const k = this.guideK(owner);
    const back = 22 + rank * 16 + k * (side > 0 ? 8 : 0);
    const wide = (26 + rank * 10) * (1 - 0.92 * k);
    return {
      x: f.x - Math.cos(a) * back - Math.sin(a) * wide * side,
      y: f.y - Math.sin(a) * back + Math.cos(a) * wide * side,
    };
  }

  private updateArsenal(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const aim = this.aimPoint(owner);
    s.arsenal.forEach((g, i) => {
      const slot = this.slotFor(owner, i);
      // Trailing with a delay: the far pair lags further than the near one.
      const k = 1 - Math.exp(-dt * (i < 2 ? 5.5 : 3.6));
      g.x += (slot.x - g.x) * k;
      g.y += (slot.y - g.y) * k + Math.sin(this.t * 2.4 + i * 1.7) * 0.15;
      if (this.now - g.flashAt > 160) {
        const want = Math.atan2(aim.y - g.y, aim.x - g.x);
        g.ang += Phaser.Math.Angle.Wrap(want - g.ang) * Math.min(1, dt * 8);
      }
      g.recoil = Math.max(0, g.recoil - dt * 6);
    });
    if (s.selected >= s.arsenal.length) s.selected = Math.max(0, s.arsenal.length - 1);
  }

  /** Right-click: the next gun is the one Disposal throws. */
  private cycleSelected(owner: Owner): void {
    const s = this.side(owner);
    if (s.arsenal.length < 2) return;
    s.selected = (s.selected + 1) % s.arsenal.length;
    this.sfx(owner, 'ui-tab', this.fighter(owner).x, 1.2, 0.3);
    this.relay(owner, `led-sel:${s.selected}`);
  }

  // ── R picker ───────────────────────────────────────────────────────────────

  private openMenu(offers: GunType[]): void {
    this.closeMenu();
    const { scene } = this.api;
    const W = scene.scale.width;
    const cardW = 150;
    const cardH = 130;
    const gap = 14;
    const total = offers.length * cardW + (offers.length - 1) * gap;
    const x0 = (W - total) / 2;
    const y0 = 130;
    this.menuGfx = scene.add.graphics().setDepth(48).setScrollFactor(0);
    const txt = (x: number, y: number, s: string, style: Phaser.Types.GameObjects.Text.TextStyle): Phaser.GameObjects.Text => {
      const t = scene.add.text(x, y, s, style).setDepth(49).setScrollFactor(0);
      this.menuTexts.push(t);
      return t;
    };
    txt(W / 2, y0 - 32, 'GUN ACCUMULATION', {
      fontSize: '17px', fontFamily: FONT_DISPLAY, color: '#dce4ff', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5);
    txt(W / 2, y0 - 13, `Pick a gun  ·  carried ${this.side('player').arsenal.length}/${this.arsenalMax('player')}  ·  click or 1–3  ·  R picks at random`, {
      fontSize: '11px', fontFamily: FONT_UI, color: '#a9b3c9', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5);
    offers.forEach((type, i) => {
      const x = x0 + i * (cardW + gap);
      const def = LEAD_GUNS[type];
      txt(x + 10, y0 + 8, `${i + 1}`, { fontSize: '13px', fontFamily: FONT_DISPLAY, color: '#8fa8ff' });
      txt(x + cardW / 2, y0 + 64, def.name, {
        fontSize: '14px', fontFamily: FONT_DISPLAY, color: '#e8ecf3', stroke: '#000000', strokeThickness: 3,
      }).setOrigin(0.5);
      txt(x + cardW / 2, y0 + 80, `${def.desc}\nMagazine ${def.mag}`, {
        fontSize: '10px', fontFamily: FONT_UI, color: '#b8c0cc', align: 'center', wordWrap: { width: cardW - 16 },
      }).setOrigin(0.5, 0);
      this.menuCards.push({ x, y: y0, w: cardW, h: cardH, type });
    });
    this.menuOpen = true;
    this.menuHover = -1;
    this.drawMenu();
  }

  private drawMenu(): void {
    const g = this.menuGfx;
    if (!g) return;
    g.clear();
    const W = this.api.scene.scale.width;
    g.fillStyle(0x000000, 0.45);
    g.fillRect(0, 92, W, 182);
    this.menuCards.forEach((c, i) => {
      const hot = i === this.menuHover;
      const top = c.y - (hot ? 4 : 0);
      g.fillStyle(0x000000, 0.4);
      g.fillRoundedRect(c.x + 3, top + 4, c.w, c.h, 6);
      const market = isMarketGun(c.type);
      g.fillStyle(market ? (hot ? 0x3a1e5c : 0x221236) : hot ? 0x2c313a : 0x1a1d22, 0.97);
      g.fillRoundedRect(c.x, top, c.w, c.h, 6);
      g.lineStyle(hot ? 2.5 : 1.5, market ? (hot ? LX.violetLit : LX.violet) : hot ? 0xdce4ff : 0x5c6578, 1);
      g.strokeRoundedRect(c.x, top, c.w, c.h, 6);
      g.fillStyle(0x8fa8ff, hot ? 0.16 : 0.08);
      g.fillCircle(c.x + c.w / 2, top + 34, 24);
      drawGun(g, this.pcol, c.type, c.x + c.w / 2 - (c.type === 'sniper' ? 10 : 0), top + 34, 0, c.type === 'sniper' ? 1.6 : 1.9, 1, hot ? 1 : 0.4, this.t);
    });
  }

  private closeMenu(): void {
    this.menuGfx?.destroy();
    this.menuGfx = null;
    for (const t of this.menuTexts) t.destroy();
    this.menuTexts = [];
    this.menuCards = [];
    this.menuOpen = false;
    this.menuHover = -1;
  }

  private pickFromMenu(i: number): void {
    const c = this.menuCards[i];
    if (!c) return;
    this.closeMenu();
    this.addGun('player', c.type);
    this.relay('player', `led-pk:${c.type}`);
  }

  private updateMenu(pointer: Phaser.Input.Pointer, leftJust: boolean): void {
    const hover = this.menuCards.findIndex((c) => pointer.worldX >= c.x && pointer.worldX <= c.x + c.w && pointer.worldY >= c.y && pointer.worldY <= c.y + c.h);
    if (hover !== this.menuHover) { this.menuHover = hover; this.drawMenu(); }
    if (leftJust && hover >= 0) { this.clickLatched = true; this.pickFromMenu(hover); return; }
    const kb = this.api.scene.input.keyboard;
    if (!kb) return;
    if (!this.numKeys.length) {
      const K = Phaser.Input.Keyboard.KeyCodes;
      this.numKeys = [K.ONE, K.TWO, K.THREE].map((c) => kb.addKey(c, false));
    }
    for (let i = 0; i < this.numKeys.length; i++) {
      if (Phaser.Input.Keyboard.JustDown(this.numKeys[i])) { this.pickFromMenu(i); return; }
    }
  }

  // ── F: Disposal ────────────────────────────────────────────────────────────

  canDispose(owner: Owner): boolean { return this.side(owner).arsenal.length > 0; }

  doDisposal(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.arsenal.length) { f.resetCooldown(LEAD_ID.disposal); return; }
    const idx = Math.min(s.selected, s.arsenal.length - 1);
    const gun = s.arsenal.splice(idx, 1)[0];
    s.selected = Math.max(0, Math.min(s.selected, s.arsenal.length - 1));
    const b = this.api.bounds;
    let dx = tx - gun.x;
    let dy = ty - gun.y;
    const d = Math.hypot(dx, dy) || 1;
    const reach = Math.min(d, THROW_RANGE);
    dx /= d; dy /= d;
    const x1 = Phaser.Math.Clamp(gun.x + dx * reach, b.left + 8, b.right - 8);
    const y1 = Phaser.Math.Clamp(gun.y + dy * reach, b.top + 8, b.bottom - 8);
    const dur = Math.max(180, (Math.hypot(x1 - gun.x, y1 - gun.y) / THROW_SPEED) * 1000);
    s.thrown.push({ type: gun.type, x0: gun.x, y0: gun.y, x1, y1, born: this.now, dur });
    this.avatar(owner)?.play('punch', Math.atan2(dy, dx), 300);
    this.sfx(owner, 'whoosh', f.x, 0.9, 0.5);
  }

  private explode(owner: Owner, th: Thrown): void {
    const s = this.side(owner);
    const { x1: x, y1: y } = th;
    const def = LEAD_GUNS[th.type].shrapnel;
    this.boom(owner, x, y, BLAST_R, BLAST_DMG, null, true);
    if (def.burns) this.addPuddle(owner, x, y, 46, false);
    const n = Math.ceil(def.n * (this.focus(owner, 'armsdealer') ? DEALER_SHRAPNEL : 1));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const sp = 300 + Math.random() * 200;
      s.shards.push({
        type: th.type, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, phase: 'burst', at: this.now,
        until: 0, hit: new Set(), spin: Math.random() * 6, travelled: 0,
      });
    }
    if (this.focus(owner, 'scrapyard') && s.shards.length > SCRAP_MAX) s.shards.splice(0, s.shards.length - SCRAP_MAX);
    this.sfx(owner, 'clang', x, 0.7, 0.3);
  }

  // ── Parting Shot (F upgrade) ───────────────────────────────────────────────

  private beginParting(owner: Owner, th: Thrown): void {
    const s = this.side(owner), now = this.now, ms = LEAD_GUNS[th.type].parting.ms;
    const gun: Held = { type: th.type, x: th.x1, y: th.y1, ang: Math.atan2(th.y1 - th.y0, th.x1 - th.x0), flashAt: 0, recoil: 0, spinUntil: now + ms };
    const first = this.nearest(owner, gun.x, gun.y);
    if (first) gun.ang = Math.atan2(first.y - gun.y, first.x - gun.x);
    const pt: Parting = { th, gun, born: now, ms, spin: 0 };
    s.parting.push(pt);
    const aim = (): number => { const t = this.nearest(owner, gun.x, gun.y); if (t) gun.ang = Math.atan2(t.y - gun.y, t.x - gun.x); return gun.ang; };
    const later = (t: number, run: () => void): void => { s.queued.push({ at: now + t, run }); };
    const shot = (a: number, dmg: number, speed: number, tex = TEX_BULLET, life = BULLET_LIFE_MS, quiet = false): void => this.gunShot(owner, gun, a, dmg, speed, tex, life, quiet);
    switch (th.type) {
      case 'pistol': for (let i = 0; i < 3; i++) later(60 + i * 120, () => shot(aim(), PISTOL_DMG, 820)); break;
      case 'ar': for (let i = 0; i < 8; i++) later(60 + i * 58, () => shot(aim() + (Math.random() - 0.5) * 0.08, AR_DMG, 900)); break;
      case 'rifle': later(300, () => this.hitscan(owner, gun, aim(), PARTING_RIFLE * this.gunMult(owner), null, { pierce: true })); break;
      case 'shotgun':
        later(200, () => { for (let i = 0; i < 18; i++) shot(gun.ang + i * Math.PI / 9, SHOTGUN_DMG, 700, TEX_PELLET, SHOTGUN_LIFE_MS, i > 0); this.sfx(owner, 'shotgun', gun.x, 0.9, 0.6); });
        break;
      case 'mg': pt.spin = Math.PI * 2; for (let i = 0; i < 24; i++) later(60 + i * 26, () => shot(gun.ang, MG_DMG, 880, TEX_BULLET, BULLET_LIFE_MS, i % 2 > 0)); break;
      case 'minigun': pt.spin = Math.PI * 6; for (let i = 0; i < 60; i++) later(120 + i * 15, () => shot(gun.ang, MINI_DMG, 820 + Math.random() * 120, TEX_PELLET, BULLET_LIFE_MS, i % 3 > 0)); break;
      case 'flamer':
        pt.spin = Math.PI * 2;
        for (let i = 0; i < 4; i++) later(60 + i * 80, () => { for (let j = 0; j < 9; j++) this.flame(owner, { type: 'flamer', x: gun.x, y: gun.y }, gun.ang + j * Math.PI * 2 / 9, null); });
        this.sfx(owner, 'inferno', gun.x, 1.2, 0.5);
        break;
      case 'bazooka': later(280, () => this.launchRocket(owner, gun, aim(), true, null)); break;
      case 'sniper':
        later(340, () => {
          const all = this.targetsOf(owner).slice(0, 6);
          for (const t of all) { gun.ang = Math.atan2(t.y - gun.y, t.x - gun.x); this.hitscan(owner, gun, gun.ang, PARTING_SNIPER * this.gunMult(owner), null, { opens: true }); }
        });
        break;
      case 'launcher': later(200, () => { for (let i = 0; i < 4; i++) this.launchGrenade(owner, gun, gun.ang + Math.PI / 4 + i * Math.PI / 2, null, 210); }); break;
    }
  }

  private updateParting(owner: Owner, dt: number): void {
    const s = this.side(owner);
    for (const pt of [...s.parting]) {
      pt.gun.ang += (pt.spin / (pt.ms / 1000)) * dt;
      pt.gun.recoil = Math.max(0, pt.gun.recoil - dt * 6);
      if (this.now - pt.born < pt.ms) continue;
      s.parting.splice(s.parting.indexOf(pt), 1);
      this.explode(owner, pt.th);
    }
  }

  private updateThrown(owner: Owner): void {
    const s = this.side(owner);
    for (let i = s.thrown.length - 1; i >= 0; i--) {
      const th = s.thrown[i];
      if (this.now - th.born < th.dur) continue;
      s.thrown.splice(i, 1);
      if (this.up(owner, 'f')) this.beginParting(owner, th);
      else this.explode(owner, th);
    }
  }

  private updateShards(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!s.shards.length) return;
    const f = this.fighter(owner);
    const b = this.api.bounds;
    const now = this.now;
    const targets = this.targetsOf(owner);
    const aim = this.aimPoint(owner);
    const scrap = this.focus(owner, 'scrapyard');
    for (let i = s.shards.length - 1; i >= 0; i--) {
      const sh = s.shards[i];
      const px = sh.x;
      const py = sh.y;
      const def = LEAD_GUNS[sh.type].shrapnel;
      const whole = def.pop?.dmg ?? def.recall;
      const recallDmg = whole * (scrap ? SCRAP_RECALL : 1);
      let dmg = 0;
      switch (sh.phase) {
        case 'burst': {
          const drag = Math.exp(-3.4 * dt);
          sh.vx *= drag;
          sh.vy *= drag;
          if (Math.hypot(sh.vx, sh.vy) < 30) { sh.phase = 'rest'; sh.vx = 0; sh.vy = 0; sh.until = now + (scrap ? SCRAP_REST_MS : SHARD_REST_MS); sh.hit.clear(); }
          dmg = def.burst;
          break;
        }
        case 'rest':
          if (now >= sh.until) { s.shards.splice(i, 1); continue; }
          if (scrap) dmg = Math.max(2, whole * SCRAP_STEP);
          break;
        case 'toUser': {
          if (!this.alive(f)) { s.shards.splice(i, 1); continue; }
          const k = Math.min(1, (now - sh.at) / 700);
          this.steer(sh, f.x, f.y, (6 + 10 * k) * dt, SHARD_RECALL_SPEED);
          if (Math.hypot(f.x - sh.x, f.y - sh.y) < 34 || now - sh.at > 2500) {
            sh.phase = 'past'; sh.at = now; sh.travelled = 0; sh.hit.clear();
          }
          dmg = recallDmg;
          break;
        }
        case 'past':
          sh.travelled += Math.hypot(sh.vx, sh.vy) * dt;
          if (sh.travelled >= SHARD_PAST_DIST) { sh.phase = 'toAim'; sh.at = now; }
          dmg = recallDmg;
          break;
        case 'toAim': {
          this.steer(sh, aim.x, aim.y, 6.5 * dt, SHARD_RECALL_SPEED);
          if (Math.hypot(aim.x - sh.x, aim.y - sh.y) < 28 || now - sh.at > SHARD_AIM_MS) { sh.phase = 'loose'; sh.at = now; }
          dmg = recallDmg;
          break;
        }
        case 'loose':
          if (now - sh.at > SHARD_LOOSE_MS || this.outOfBounds(sh.x, sh.y, 20)) { s.shards.splice(i, 1); continue; }
          dmg = recallDmg;
          break;
      }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.spin += dt * (sh.phase === 'rest' ? 0 : 14);
      if (sh.phase === 'burst' || sh.phase === 'rest') {
        // Scattered shrapnel stays on the field: it bounces off the walls.
        if (sh.x < b.left + 3) { sh.x = b.left + 3; sh.vx = Math.abs(sh.vx) * 0.5; }
        if (sh.x > b.right - 3) { sh.x = b.right - 3; sh.vx = -Math.abs(sh.vx) * 0.5; }
        if (sh.y < b.top + 3) { sh.y = b.top + 3; sh.vy = Math.abs(sh.vy) * 0.5; }
        if (sh.y > b.bottom - 3) { sh.y = b.bottom - 3; sh.vy = -Math.abs(sh.vy) * 0.5; }
      }
      if (dmg <= 0) continue;
      if (def.pop) {
        // A live grenade or rocket: it goes off on whoever it meets, and that is the end of it.
        if (!targets.some((t) => this.segDist(t.x, t.y, px, py, sh.x, sh.y) <= this.bodyR(t) + 6)) continue;
        s.shards.splice(i, 1);
        this.boom(owner, sh.x, sh.y, def.pop.r, dmg, 'shardHits', false);
        continue;
      }
      const called = sh.phase !== 'burst' && sh.phase !== 'rest';
      for (const t of targets) {
        if (sh.hit.has(t)) continue;
        if (this.segDist(t.x, t.y, px, py, sh.x, sh.y) > this.bodyR(t) + 4) continue;
        sh.hit.add(t);
        this.hurt(owner, t, dmg, sh.x, sh.y, called ? 'shardHits' : null);
        if (def.burns) this.ail.burn(owner, t, FLAME_DPS, FLAME_BURN_MS);
        if (def.opens && called) this.ail.mark(owner, t, 'sniper');
        this.sfx(owner, 'hit-light', t.x, 1.6, 0.25);
      }
    }
  }

  // ── Q: Bullet Builder ──────────────────────────────────────────────────────

  doBuilder(owner: Owner, _tx: number, _ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.intakeUntil = this.now + BUILDER_MS;
    s.captured = [];
    s.loadedUntil = 0;
    s.builderFlashAt = this.now;
    this.avatar(owner)?.play('raise', this.aimOf(owner), 500);
    this.sfx(owner, 'reload', f.x, 0.7, 0.6);
    this.sfx(owner, 'black-hole', f.x, 1.6, 0.4);
  }

  /** Q again while the intake is open: shut it early and load the shotgun now. */
  closeIntake(owner: Owner): void {
    const s = this.side(owner);
    if (s.intakeUntil <= this.now) return;
    s.intakeUntil = this.now;
    this.relay(owner, 'led-qx');
  }

  /** Snapshot a projectile so it can be fired back out as itself. */
  private swallow(p: Projectile): Swallowed {
    const props: Record<string, number | string | boolean> = {};
    for (const k of Object.keys(p)) {
      const v = (p as unknown as Record<string, unknown>)[k];
      if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') props[k] = v;
    }
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    const vAng = body ? Math.atan2(body.velocity.y, body.velocity.x) : p.rotation;
    return {
      key: p.texture.key,
      frame: p.frame?.name ?? 0,
      damage: p.damage,
      tint: p.isTinted ? p.tintTopLeft : null,
      sx: p.scaleX,
      sy: p.scaleY,
      alpha: p.alpha,
      blend: p.blendMode,
      rotOff: Phaser.Math.Angle.Wrap(p.rotation - vAng),
      props,
      isPowered: p.isPowered,
      perkBoost: p.perkBoost,
      ruinRusted: p.ruinRusted,
    };
  }

  private updateIntake(owner: Owner): void {
    const s = this.side(owner);
    if (s.intakeUntil <= 0) return;
    const f = this.fighter(owner);
    if (this.now >= s.intakeUntil || !this.alive(f)) {
      // Closed: the shotgun is racked with whatever it swallowed.
      s.intakeUntil = 0;
      s.loadedUntil = this.alive(f) ? this.now + BUILDER_LOADED_MS : 0;
      this.sfx(owner, 'reload', f.x, 1, 0.55);
      return;
    }
    // In an Invasion every non-player shot is an ally's — there is nothing to swallow.
    if (this.api.isInvasion || s.captured.length >= BUILDER_MAX) return;
    const dir = this.aimOf(owner);
    const wantFromPlayer = owner === 'npc';
    for (const obj of this.api.projectiles.getChildren().slice()) {
      const p = obj as Projectile;
      if (!p.active || p.isHeal || p.isFromPlayer !== wantFromPlayer) continue;
      if (Math.hypot(p.x - f.x, p.y - f.y) > BUILDER_R) continue;
      if (Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(p.y - f.y, p.x - f.x) - dir)) > BUILDER_HALF) continue;
      s.captured.push(this.swallow(p));
      s.builderFlashAt = this.now;
      p.destroy();
      this.sfx(owner, 'clang', f.x, 1.8, 0.2);
      if (s.captured.length >= BUILDER_MAX) break;
    }
  }

  /** A shot out of Bullet Builder. `r`: how big a puddle it melts into, 0 for none. What hits somebody melts at their feet. */
  private moltenShot(owner: Owner, p: Projectile, dieAt: number, stat: Stat | null, r: number): Timed {
    const tp: Timed = { p, dieAt, x: p.x, y: p.y, molten: r > 0 ? { owner, r } : null };
    p.landed = (t) => {
      const f = t as Fighter;
      tp.x += (f.x - tp.x) * 0.75;
      tp.y += (f.y + 8 - tp.y) * 0.75;
      this.onLanded(owner, t, stat, r > 0);
    };
    return tp;
  }

  /** The loaded shotgun goes off: the hoard back out as itself, plus a spread of lead. */
  private blastBuilder(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const base = Math.atan2(ty - f.y, tx - f.x);
    const m = gunMuzzle('tactical', f.x, f.y, base, 1.2);
    const n = s.captured.length;
    const hot = this.up(owner, 'q'), mult = (hot ? MOLTEN_MULT : 1) * this.dealt(owner), tint = this.up(owner, 'click') ? LACED_TINT : null;
    const spread = Math.min(BUILDER_SPREAD, 0.12 * Math.max(0, n - 1));
    s.captured.forEach((c, i) => {
      const a = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
      const p = new Projectile(this.api.scene, m.x, m.y, c.key, Math.max(1, Math.round(c.damage * mult)), owner === 'player');
      if (c.frame !== 0 && c.frame !== '__BASE') p.setFrame(c.frame);
      // Its own tags back on (anything a fresh shot doesn't already have), so every rider that
      // reads them at the hit — burns, poisons, pierces — still fires.
      for (const [k, v] of Object.entries(c.props)) {
        if (!(k in p)) (p as unknown as Record<string, unknown>)[k] = v;
      }
      p.isPowered = c.isPowered;
      p.perkBoost = c.perkBoost;
      p.ruinRusted = c.ruinRusted;
      p.setScale(c.sx, c.sy);
      p.setAlpha(c.alpha);
      p.setBlendMode(c.blend as Phaser.BlendModes);
      if (c.tint !== null) p.setTint(c.tint);
      this.api.projectiles.add(p);
      p.launch(Math.cos(a) * BUILDER_SPEED, Math.sin(a) * BUILDER_SPEED);
      p.setRotation(a + c.rotOff);
      this.timed.push(this.moltenShot(owner, p, this.now + BULLET_LIFE_MS, 'builderHits', hot ? 32 : 0));
    });
    for (let i = 0; i < BUILDER_OWN_PELLETS; i++) {
      const a = base + (i / (BUILDER_OWN_PELLETS - 1) - 0.5) * 0.7 + (Math.random() - 0.5) * 0.05;
      const p = new Projectile(this.api.scene, m.x, m.y, TEX_PELLET, BUILDER_OWN_DMG * mult, owner === 'player');
      this.api.projectiles.add(p);
      p.launch(Math.cos(a) * 760, Math.sin(a) * 760);
      p.setRotation(a);
      if (hot || tint !== null) p.setTint(this.col(owner)(hot ? MOLTEN_TINT : tint!));
      this.timed.push(this.moltenShot(owner, p, this.now + 380, null, hot ? 20 : 0));
    }
    s.captured = [];
    s.loadedUntil = 0;
    s.flashAt = this.now;
    s.builderFlashAt = this.now;
    this.avatar(owner)?.play('punch', base, 320);
    this.flare(owner);
    this.sfx(owner, 'shotgun', f.x, 0.8, 0.8);
    this.sfx(owner, 'explosion-small', f.x, 1.3, 0.35);
    this.api.scene.cameras.main.shake(120 + Math.min(n, 20) * 6, 0.003 + Math.min(n, 20) * 0.0003);
  }

  // ── Mastery: Suppressing Fire and Bite the Bullet ──────────────────────────

  private updateFloating(owner: Owner, dt: number): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (!this.mastered(owner) || !this.alive(f)) { s.pistols = []; return; }
    if (!s.pistols.length) s.pistols = makePistols(f, this.now);
    updatePistols(s.pistols, f, this.targetsOf(owner), this.now, this.t, dt, (p, ang) => {
      const gun: Held = { type: 'pistol', x: p.x, y: p.y - 12, ang, flashAt: 0, recoil: 0 };
      this.gunShot(owner, gun, ang, FLOAT_DMG, 640, TEX_PELLET, 900, false, null, true);
    });
  }

  /** C: a bite, or once plagued the boost. False if there was nothing to do. */
  doBite(owner: Owner): boolean {
    const s = this.side(owner), f = this.fighter(owner);
    if (!this.hasBite(owner)) return false;
    if (s.plagued) {
      if (this.now < s.boostAt) return false;
      this.boost(owner);
      this.relay(owner, 'led-bo');
      return true;
    }
    if (this.simulates(owner)) f.heal(BITE_HEAL);
    this.setBites(owner, s.bites + 1);
    if (s.bites >= BITES_MAX) this.becomePlagued(owner);
    else this.relay(owner, `led-bt:${s.bites}`);
    return true;
  }

  private setBites(owner: Owner, n: number): void {
    const s = this.side(owner), f = this.fighter(owner);
    s.bites = n;
    s.needleAt = this.now;
    this.avatar(owner)?.play('clap', this.aimOf(owner), 300);
    this.sfx(owner, 'acid-spray', f.x, 1.5, 0.35);
    this.sfx(owner, 'heartbeat', f.x, 0.9, 0.5);
  }

  private boost(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner);
    s.boostUntil = this.now + BOOST_MS;
    s.boostAt = this.now + BOOST_CD_MS;
    s.needleAt = this.now;
    this.avatar(owner)?.play('flex', this.aimOf(owner), 500);
    this.flare(owner);
    this.sfx(owner, 'beast-transform', f.x, 0.9, 0.55);
  }

  private becomePlagued(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (s.plagued) return;
    s.plagued = true;
    s.bites = 0;
    s.holdAt = 0;
    s.boostAt = this.now;
    s.plagueNext = this.now + PLAGUE_TICK_MS;
    s.lastHp = f.hp;
    if (this.simulates(owner)) this.ail.plague(owner);
    this.relay(owner, 'led-bt:p');
    this.avatar(owner)?.play('flex', this.aimOf(owner), 700);
    this.sfx(owner, 'roar', f.x, 0.7, 0.6);
    this.sfx(owner, 'hammer-forge', f.x, 0.7, 0.5);
    this.api.scene.cameras.main.shake(220, 0.005);
  }

  /** What bites, the plague and a held aim do to the gunman himself, on the machine that owns him. */
  private updateSelf(owner: Owner): void {
    const s = this.side(owner), f = this.fighter(owner);
    if (!f || !this.simulates(owner)) return;
    f.leadSelfMult = !this.isLead(owner) ? 1
      : (s.guideAt > 0 ? GUIDE_TAKEN : 1) * (this.boosted(owner) ? BOOST_TAKEN : 1 + BITE_TAKEN * s.bites);
    if (!s.plagued || !this.isLead(owner) || !this.alive(f)) return;
    f.healStopUntil = Math.max(f.healStopUntil, Date.now() + 300);
    // Whatever hurt him since last frame feeds his own headache.
    if (f.hp < s.lastHp - 1.5) this.ail.ownHurt(owner);
    if (this.now >= s.plagueNext) {
      s.plagueNext = this.now + PLAGUE_TICK_MS;
      // It never takes the last of him: somebody else has to.
      const n = Math.min(f.hp - 1, Math.max(1, Math.round(f.maxHp * PLAGUE_PCT)));
      if (n > 0) f.applySelfDamage(n);
    }
  }

  private speedOf(owner: Owner): number {
    if (!this.isLead(owner)) return 1;
    const s = this.side(owner);
    return (s.guideAt > 0 ? GUIDE_SPEED : 1) * (this.boosted(owner) ? BOOST_SPEED : 1 - BITE_SLOW * s.bites);
  }
  getPlayerSpeedMult(): number { return this.speedOf('player'); }
  getNpcSpeedMult(): number { return this.speedOf('npc'); }

  cancelCharges(f: Fighter): string[] {
    const out: string[] = [];
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f) continue;
      const s = this.side(owner);
      if (s.guideAt) { this.dropGuide(owner); out.push('Lead Guide'); }
      if (s.chargeAt) { s.chargeAt = 0; this.relay(owner, 'led-ch:x'); out.push('Hand Gun'); }
      if (s.holdAt) { s.holdAt = 0; this.relay(owner, 'led-bt:x'); out.push('Bite the Bullet'); }
    }
    return out;
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const o of BOTH) { const f = this.fighter(o); if (f) f.leadSelfMult = 1; }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.puddles = [];
    this.ail.reset();
    this.clearStatus();
    for (const tp of this.timed) if (tp.p.active) tp.p.destroy();
    this.timed = [];
    this.t = 0;
    this.closeMenu();
    this.leftWasDown = this.rightWasDown = false;
    this.clickLatched = false;
    this.numKeys = [];
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx]) g?.destroy();
    this.groundGfx = this.airGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new LeadAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isLead('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isLead('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isLead('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isLead('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isLead('player') || this.isLead('npc')) return false;
    if (this.timed.length || this.puddles.length || this.ail.busy || this.playerAvatar || this.npcAvatar || this.menuOpen) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.slugs.length || s.shards.length || s.thrown.length || s.queued.length || s.tracers.length || s.blasts.length
        || s.parting.length || s.rockets.length || s.grenades.length || s.flames.length;
    });
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    const now = this.now;
    this.ensureLayers();
    this.ensureAvatars();
    if (this.menuOpen && (!this.isLead('player') || !this.alive(this.api.player))) this.closeMenu();
    this.api.player.setMenuGuard('lead-arsenal', this.menuOpen);

    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!this.isLead(owner)) {
        // Nobody holds these any more: no slug over a hand, no guns floating, no shotgun.
        s.arsenal = [];
        s.queued = [];
        s.intakeUntil = 0;
        s.loadedUntil = 0;
        s.captured = [];
        s.chargeAt = s.guideAt = s.holdAt = 0;
        s.guideHalf = null;
      }
      this.updateSlugs(owner, dt);
      this.updateArsenal(owner, dt);
      this.updateQueued(owner);
      this.updateThrown(owner);
      this.updateParting(owner, dt);
      this.updateFlames(owner, dt);
      this.updateRockets(owner, dt);
      this.updateGrenades(owner, dt);
      this.updateFloating(owner, dt);
      this.updateSelf(owner);
      this.updateShards(owner, dt);
      this.updateIntake(owner);
      if (s.loadedUntil > 0 && now >= s.loadedUntil && this.simulates(owner)) {
        const a = this.aimPoint(owner);
        this.blastBuilder(owner, a.x, a.y);
      }
      if (s.reloadUntil > 0 && now >= s.reloadUntil) {
        s.reloadUntil = 0;
        this.sfx(owner, 'reload', this.fighter(owner).x, 1.4, 0.3);
      }
      s.tracers = s.tracers.filter((tr) => now - tr.born < 200);
      s.blasts = s.blasts.filter((bl) => now - bl.born < 450);
    }
    this.updatePuddles();
    this.ail.update();
    for (const owner of BOTH) { const f = this.fighter(owner); if (f) this.side(owner).lastHp = f.hp; }
    for (let i = this.timed.length - 1; i >= 0; i--) {
      const tp = this.timed[i], live = tp.p.active && !!tp.p.scene;
      if (live) { tp.x = tp.p.x; tp.y = tp.p.y; }
      if (live && now < tp.dieAt) continue;
      if (live) tp.p.destroy();
      this.timed.splice(i, 1);
      // Molten: wherever it ended up, it is a puddle now.
      if (tp.molten) this.addPuddle(tp.molten.owner, tp.x, tp.y, tp.molten.r, true);
    }
    this.showStatus();
    this.draw();
    this.updateAvatars(delta);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    gg.clear();
    ag.clear();
    const now = this.now;
    const t = this.t;

    for (const p of this.puddles) drawPuddle(gg, this.col(p.owner), p.x, p.y, p.r, (now - p.born) / (p.until - p.born), p.lead, t, p.seed);
    for (const tp of this.timed) if (tp.molten) drawFlameGout(ag, this.col(tp.molten.owner), tp.x, tp.y, 9, 0.35 + 0.15 * Math.sin(t * 30 + tp.x), tp.y);

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);
      const shot = this.shotCol(owner);
      const lead = this.isLead(owner) && this.alive(f);

      // Shrapnel lying on the field, and the shrapnel coming home.
      for (const sh of s.shards) {
        const resting = sh.phase === 'rest';
        const fade = resting ? Math.min(1, (sh.until - now) / 600) : 1;
        const recalled = sh.phase !== 'burst' && sh.phase !== 'rest';
        if (isMarketGun(sh.type)) drawMarketShard(resting ? gg : ag, gg, shot, sh.type, sh.x, sh.y, Math.atan2(sh.vy, sh.vx), sh.spin, !resting, t, fade);
        else drawShard(resting ? gg : ag, shot, sh.x, sh.y, Math.atan2(sh.vy, sh.vx), sh.spin, Math.hypot(sh.vx, sh.vy), recalled, fade);
      }

      for (const bl of s.blasts) drawBlast(ag, col, bl.x, bl.y, bl.r, (now - bl.born) / 450, bl.seed);
      for (const tr of s.tracers) {
        const k = (now - tr.born) / 200;
        if (tr.big) { ag.lineStyle(12 * (1 - k), col(LX.violet), 0.35 * (1 - k)); ag.lineBetween(tr.x0, tr.y0, tr.x1, tr.y1); }
        drawTracer(ag, shot, tr.x0, tr.y0, tr.x1, tr.y1, k);
      }
      for (const fl of s.flames) drawFlameGout(ag, col, fl.x, fl.y, this.flameR(now - fl.born), (now - fl.born) / FLAME_LIFE_MS, fl.seed);
      for (const r of s.rockets) drawLeadRocket(ag, shot, r.x, r.y, Math.atan2(r.vy, r.vx), 1.25, t, true);
      for (const g of s.grenades) {
        const k = (now - g.born) / GRENADE_FUSE_MS;
        gg.lineStyle(1.5, col(LD.fire), 0.15 + 0.45 * k);
        gg.strokeCircle(g.x, g.y, splashOf(f, GRENADE_R) * (0.55 + 0.45 * k));
        drawLeadGrenade(ag, gg, shot, g.x, g.y, g.z, g.spin, 1.2, k, t);
      }

      // Parting Shot: held up by nothing but magic, emptying itself.
      for (const pt of s.parting) {
        const k = (now - pt.born) / pt.ms, { gun } = pt;
        gg.lineStyle(1.5, col(LD.fire), 0.2 + 0.5 * k); gg.strokeCircle(gun.x, gun.y, splashOf(f, BLAST_R));
        for (let i = 0; i < 3; i++) { ag.lineStyle(2, col(i ? LX.violet : LX.violetLit), 0.8 - i * 0.2); ag.beginPath(); ag.arc(gun.x, gun.y, 24 + i * 5, t * (6 - i * 9), t * (6 - i * 9) + 2.4 - k * 1.6); ag.strokePath(); }
        drawGun(ag, col, gun.type, gun.x - Math.cos(gun.ang) * gun.recoil * 4, gun.y - Math.sin(gun.ang) * gun.recoil * 4, gun.ang, 1.25, 1, 1, t);
        const fk = (now - gun.flashAt) / 90;
        if (fk < 1) { const m = gunMuzzle(gun.type, gun.x, gun.y, gun.ang, 1.25); drawMuzzleFlash(ag, col, m.x, m.y, gun.ang, fk, 1.4); }
      }
      drawPistols(s.pistols, ag, gg, col, t);

      // A thrown gun: it tumbles through a short lob.
      for (const th of s.thrown) {
        const k = Math.min(1, (now - th.born) / th.dur);
        const x = th.x0 + (th.x1 - th.x0) * k;
        const y = th.y0 + (th.y1 - th.y0) * k - Math.sin(k * Math.PI) * 26;
        gg.fillStyle(col(LD.coatDark), 0.3);
        gg.fillEllipse(th.x0 + (th.x1 - th.x0) * k, th.y0 + (th.y1 - th.y0) * k + 6, 18, 5);
        drawGun(ag, col, th.type, x, y, k * 14, 1.1, 1, 0.6);
        if (k > 0.7) {
          ag.lineStyle(1.5, col(LD.fire), (k - 0.7) * 3);
          ag.strokeCircle(th.x1, th.y1, splashOf(f, BLAST_R) * (1 - (k - 0.7) * 2));
        }
      }

      if (!lead) {
        for (const sl of s.slugs) drawFlyingSlug(ag, shot, sl.x, sl.y, Math.atan2(sl.vy, sl.vx), sl.trail, sl.phase === 'back');
        continue;
      }

      // The carried guns, floating behind.
      s.arsenal.forEach((g, i) => {
        const kick = g.recoil * 4;
        const gx = g.x - Math.cos(g.ang) * kick;
        const gy = g.y - Math.sin(g.ang) * kick;
        if (owner === 'player' && i === s.selected && s.arsenal.length > 1) drawSelectRing(ag, col, gx, gy, t);
        drawGun(ag, col, g.type, gx, gy, g.ang, 1, f.alpha, 0.6 + 0.4 * Math.sin(t * 3 + i), (g.spinUntil ?? 0) > now ? t : 0);
        const fk = (now - g.flashAt) / 90;
        if (fk < 1) {
          const m = gunMuzzle(g.type, gx, gy, g.ang, 1);
          drawMuzzleFlash(ag, col, m.x, m.y, g.ang, fk, ['rifle', 'shotgun', 'sniper', 'bazooka'].includes(g.type) ? 1.5 : 1);
        }
      });

      // Bullet Builder: the tactical shotgun in both hands, its intake open or its load racked.
      const aim = this.aimOf(owner);
      if (s.guideAt > 0) drawGuideCone(gg, col, f.x, f.y, aim, GUIDE_HALF * (1 - this.guideK(owner)), 620, this.guideK(owner), t);
      if (this.boosted(owner) && !f.forceInvisible) drawBoost(ag, col, f.x, f.y, (s.boostUntil - now) / BOOST_MS, t, f.alpha);
      const nk = (now - s.needleAt) / 320, held = s.holdAt > 0 ? Math.min(1, (now - s.holdAt) / BITE_HOLD_MS) : 0;
      if ((nk < 1 || held > 0) && !f.forceInvisible) drawNeedle(ag, col, f.x, f.y, Math.cos(aim) < 0 ? -1 : 1, Math.min(1, nk), held, t, f.alpha);
      if (s.intakeUntil > now || s.loadedUntil > 0) {
        const gx = f.x + Math.cos(aim) * 16;
        const gy = f.y + Math.sin(aim) * 16 + 4;
        if (s.intakeUntil > now) {
          const fade = Math.min(1, (s.intakeUntil - now) / 300, (now - (s.intakeUntil - BUILDER_MS)) / 200);
          const m = gunMuzzle('tactical', gx, gy, aim, 1.2);
          drawIntake(ag, col, m.x, m.y, aim, BUILDER_R, BUILDER_HALF, t, fade, s.captured.length);
        } else {
          // Loaded: the hoard glints in the tube, and the muzzle smokes a little.
          const m = gunMuzzle('tactical', gx, gy, aim, 1.2);
          ag.fillStyle(col(LD.magic), 0.2 + 0.15 * Math.sin(t * 8));
          ag.fillCircle(m.x, m.y, 5);
        }
        const pop = Math.max(0, 1 - (now - s.builderFlashAt) / 120);
        drawGun(ag, col, 'tactical', gx, gy, aim, 1.2 + 0.08 * pop, f.alpha, 0.5 + pop);
        if (this.up(owner, 'q')) drawHotBarrel(ag, col, gx, gy, aim, 1.2 + 0.08 * pop, t, f.alpha);
      }
      const bk = (now - s.flashAt) / 110;

      // The slug over the hand (or reforming there), or out in flight.
      for (const sl of s.slugs) drawFlyingSlug(ag, shot, sl.x, sl.y, Math.atan2(sl.vy, sl.vx), sl.trail, sl.phase === 'back');
      if (s.slugs.length) {
        // Still out: a clip over the hand, one light for each that has yet to be called.
        const h = this.hoverSpot(owner), out = s.slugs.filter((sl) => sl.phase === 'out').length;
        if (!f.forceInvisible) s.slugs.forEach((_, i) => { ag.fillStyle(col(i < out ? LD.fire : LD.magicLit), 0.9 * f.alpha); ag.fillCircle(h.x + (i - (s.slugs.length - 1) / 2) * 6, h.y - 8, 1.9); });
      } else if (!(s.intakeUntil > now || s.loadedUntil > 0)) {
        const h = this.hoverSpot(owner);
        const form = s.reloadUntil > now ? 1 - (s.reloadUntil - now) / s.reloadTotal : 1;
        // Homecoming: a spark circling the slug for each trip home.
        for (let i = 0; i < s.catches && !f.forceInvisible; i++) {
          const a = t * 3 + (i / s.catches) * Math.PI * 2;
          ag.fillStyle(col(LD.magicLit), 0.9 * f.alpha);
          ag.fillCircle(h.x + Math.cos(a) * 11, h.y + Math.sin(a) * 7, 2);
        }
        const n = this.volley(owner), vis = f.forceInvisible ? 0 : f.alpha;
        // Held: they line up abreast over the hand, the next one still forming.
        for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 12; drawHoverSlug(ag, shot, h.x - Math.sin(aim) * o, h.y + Math.cos(aim) * o, aim, t + i * 0.3, form, vis); }
        if (s.chargeAt > 0 && n < VOLLEY_MAX && !this.focus(owner, 'homecoming')) {
          const k = ((now - s.chargeAt) % VOLLEY_STEP_MS) / VOLLEY_STEP_MS, o = (n / 2 + 0.5) * 12;
          drawHoverSlug(ag, shot, h.x - Math.sin(aim) * o, h.y + Math.cos(aim) * o, aim, t, k, vis * 0.8);
        }
      }
      if (bk < 1 && s.loadedUntil === 0 && s.intakeUntil === 0) {
        const h = this.hoverSpot(owner);
        drawMuzzleFlash(ag, col, h.x, h.y, aim, bk, 0.9);
      }
    }
    this.ail.draw(gg, ag);
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { av.update(delta, f?.x ?? 0, f?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(this.mastered(owner));
      if (av instanceof LeadAvatar) {
        av.plagued = s.plagued;
        av.charge = Math.max(this.guideK(owner), s.holdAt > 0 ? Math.min(1, (this.now - s.holdAt) / BITE_HOLD_MS) : 0, this.boosted(owner) ? 0.8 : 0);
      }
      av.setHold(s.intakeUntil > this.now || s.loadedUntil > 0 ? 'spray' : 'gun', ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private showStatus(): void {
    const set = this.api.setStatusIndicator.bind(this.api), s = this.sides.player, on = this.isLead('player') && this.alive(this.api.player);
    this.ail.showStatus();
    const pct = (k: number): number => Math.round(k * s.bites * 100);
    set('lead-bites', on && s.bites > 0 ? {
      name: 'Lead in the Blood', emoji: '💉', color: 0x9a5cff, count: s.bites,
      description: `You deal ${pct(BITE_DEALT)}% less, take ${pct(BITE_TAKEN)}% more and move ${pct(BITE_SLOW)}% slower. ${BITES_MAX - s.bites} more and you are lead plagued.`,
    } : null);
    set('lead-plague', on && s.plagued ? {
      name: 'Lead Plagued', emoji: '☠️', color: 0xe08aff,
      description: 'You cannot heal, you lose health over time, and every hit you take builds a headache.',
    } : null);
    set('lead-boost', on && this.boosted('player') ? {
      name: 'Heavy Metal', emoji: '💪', color: 0xd9b8ff, until: s.boostUntil, description: '35% more damage, 20% less damage taken, 30% faster.',
    } : null);
  }
  private clearStatus(): void { this.ail.clearStatus(); for (const id of ['lead-bites', 'lead-plague', 'lead-boost']) this.api.setStatusIndicator(id, null); }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    const leftDown = pointer.leftButtonDown();
    const rightDown = pointer.rightButtonDown();
    const leftJust = leftDown && !this.leftWasDown;
    const rightJust = rightDown && !this.rightWasDown;
    this.leftWasDown = leftDown;
    this.rightWasDown = rightDown;
    if (!leftDown) this.clickLatched = false;
    if (!this.isLead('player')) return;
    const p = this.api.player;
    const s = this.sides.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;

    if ((s.guideAt || s.chargeAt || s.holdAt) && !this.canAct(p, !s.guideAt && !s.holdAt)) this.cancelCharges(p);

    if (this.menuOpen) {
      this.updateMenu(pointer, leftJust);
      if (this.menuOpen && just(rKey)) this.pickFromMenu(Math.floor(Math.random() * this.menuCards.length));
      return;
    }

    const gripped = this.shotgunLoaded('player') || this.intakeOpen('player');
    if (s.chargeAt) {
      // Let go: the whole volley leaves.
      if (gripped) { s.chargeAt = 0; this.relay('player', 'led-ch:x'); }
      else if (!leftDown) {
        if (p.getCooldownRatio(LEAD_ID.handgun) >= 1) this.relay('player', `led-ch:${this.volley('player')}`);
        p.castAbility(LEAD_ID.handgun, ctx());
        s.chargeAt = 0;
      }
    } else if (leftJust && !this.clickLatched && this.canAct(p, true)) {
      if (!gripped && this.slugInHand('player')) this.beginCharge('player');
      else {
        const sl = gripped || p.getCooldownRatio(LEAD_ID.handgun) < 1 ? null : this.nextRecall('player');
        if (sl) this.relay('player', `led-rs:${sl.id}`);
        p.castAbility(LEAD_ID.handgun, ctx());
      }
    }
    if (rightJust) this.cycleSelected('player');

    if (this.hasBite('player')) {
      const c = this.api.masteryKey;
      if (just(c) && this.canAct(p)) {
        const plagued = s.plagued;
        // The press is a bite; kept down, it goes all the way.
        if (this.doBite('player') && !plagued && !s.plagued) { s.holdAt = this.now; this.relay('player', 'led-bt:h'); }
      } else if (s.holdAt && !c.isDown) { s.holdAt = 0; this.relay('player', 'led-bt:x'); }
      else if (s.holdAt && this.now - s.holdAt >= BITE_HOLD_MS) this.becomePlagued('player');
    }

    if (this.up('player', 'e')) {
      const pressed = just(eKey);
      if (s.guideAt) {
        if (!this.canBarrage('player')) this.dropGuide('player');
        else if (!eKey.isDown) { this.aimGuide('player'); p.castAbility(LEAD_ID.barrage, ctx()); s.guideAt = 0; s.guideHalf = null; }
        return;
      }
      if (pressed && this.beginGuide('player')) return;
    } else if (just(eKey) && this.canBarrage('player')) p.castAbility(LEAD_ID.barrage, ctx());
    if (just(rKey) && this.canAccumulate('player')) p.castAbility(LEAD_ID.accumulate, ctx());
    if (just(fKey) && this.canDispose('player')) p.castAbility(LEAD_ID.disposal, ctx());
    if (just(qKey)) {
      if (this.intakeOpen('player')) this.closeIntake('player');
      else if (!this.shotgunLoaded('player')) p.castAbility(LEAD_ID.builder, ctx());
    }
  }

  getBarRatio(abilityId: string, time: number): number | null {
    const s = this.sides.player;
    if (abilityId === LEAD_ID.handgun) {
      if (s.reloadUntil > time) return 1 - (s.reloadUntil - time) / s.reloadTotal;
      if (s.chargeAt) return this.volley('player') / VOLLEY_MAX;
      return null;
    }
    if (abilityId === LEAD_BITE_ID && this.isLead('player')) {
      if (s.plagued) return Phaser.Math.Clamp(1 - (s.boostAt - time) / BOOST_CD_MS, 0, 1);
      return s.holdAt ? Math.min(1, (time - s.holdAt) / BITE_HOLD_MS) : 1;
    }
    if (abilityId === LEAD_ID.barrage && s.guideAt) return this.guideK('player');
    if (abilityId === LEAD_ID.builder && s.intakeUntil > time) return (s.intakeUntil - time) / BUILDER_MS;
    if (abilityId === LEAD_ID.builder && s.loadedUntil > 0) return 1;
    if ((abilityId === LEAD_ID.barrage || abilityId === LEAD_ID.disposal) && !s.arsenal.length) return 0;
    if (abilityId === LEAD_ID.accumulate && s.arsenal.length >= this.arsenalMax('player')) return 0;
    return null;
  }

  /** Online pseudo-casts: anything `led-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('led-')) return false;
    const [head, arg, ...more] = id.split(':');
    const n = this.sides.npc;
    if (head === 'led-pk') { if (isLeadGun(arg)) this.addGun('npc', arg); }
    // The click: held (0), let go of without firing (x), or how many bullets the cast that follows fires; and which it calls back.
    else if (head === 'led-ch') {
      if (arg === 'x') n.chargeAt = 0;
      else if (arg === '0') n.chargeAt = this.now;
      else n.netCount = Phaser.Math.Clamp(Math.floor(Number(arg)) || 1, 1, VOLLEY_MAX);
    } else if (head === 'led-rs') n.netPick = Number(arg);
    // Lead Guide: raised, put down, and how wide it was when it went off.
    else if (head === 'led-gd') n.guideAt = this.now;
    else if (head === 'led-cn') { n.guideAt = 0; n.guideHalf = null; }
    else if (head === 'led-gx') n.guideHalf = Phaser.Math.Clamp((Number(arg) || 0) / 1000, 0, GUIDE_HALF);
    // Bite the Bullet: how many, held (h), let go (x), plagued (p); and the boost.
    else if (head === 'led-bt') {
      if (arg === 'p') this.becomePlagued('npc');
      else if (arg === 'h') n.holdAt = this.now;
      else if (arg === 'x') n.holdAt = 0;
      else this.setBites('npc', Phaser.Math.Clamp(Number(arg) || 0, 0, BITES_MAX));
    } else if (head === 'led-bo') this.boost('npc');
    else if (head === 'led-ac' || head === 'led-hx' || head === 'led-op') { if (!this.api.isInvasion) this.ail.hear(head, [arg, ...more]); }
    else if (head === 'led-sel') {
      const s = this.sides.npc;
      const i = Number(arg);
      if (Number.isFinite(i)) s.selected = Phaser.Math.Clamp(Math.floor(i), 0, Math.max(0, s.arsenal.length - 1));
    } else if (head === 'led-qx') {
      const s = this.sides.npc;
      if (s.intakeUntil > this.now) s.intakeUntil = this.now;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Slug → recast: fire it through the target, then recall once the slug has passed them so the
  //     return arc pierces them a second time (`npcRecallWorth`), one cast for each that is out. Recall too before it
  //     leaves the arena, so it never has to sit through a reload. With room behind the target it holds the click for more,
  //     but never more than it has time to call back (`npcVolley`).
  //   Disposal → recast: shrapnel lying on the field is free damage — with enough down, fire the slug
  //     and recall at once; the shrapnel swings through the bot and finishes on the target.
  //   Accumulation → Barrage / Disposal: fill the arsenal first; pick guns for the range it fights at,
  //     throw the gun with the biggest magazine (most shrapnel).
  //   Lead Guide: raised with the guns loaded, let go once the cone is narrower than the target is (`npcGuideReady`), or at once
  //     when they come close.
  //   Lead Lacing and the sniper's mark → Barrage: with a headache running, or the target opened up, it goes off if any gun can reach.
  //   Bite the Bullet: below half health it bites its way to the plague; plagued, the boost goes up just before Barrage.
  //   Bullet Builder: open it into a volley of incoming shots, then the loaded click is a point-blank blast.

  /** Is recalling the slug worth it now (it would pierce the target again, or it is about to be lost)? Side-effect free. */
  npcRecallWorth(t: Fighter): boolean {
    const s = this.sides.npc;
    const n = this.api.npc;
    const sl = this.nextRecall('npc');
    if (sl) {
      const lookahead = 0.12 * s.slugs.filter((o) => o.phase === 'out').length;
      if (this.outOfBounds(sl.x + sl.vx * lookahead, sl.y + sl.vy * lookahead, 0)) return true;
      const passed = (sl.x - n.x) * (t.x - n.x) + (sl.y - n.y) * (t.y - n.y) > (t.x - n.x) ** 2 + (t.y - n.y) ** 2;
      if (passed && this.segDist(t.x, t.y, sl.x, sl.y, n.x, n.y) < this.bodyR(t) + 40) return true;
    }
    if (!s.slugs.some((o) => o.phase === 'out') && (s.slugs.length > 0 || s.reloadUntil > this.now) && this.restingShards('npc') >= 5) return true;
    return false;
  }

  /** Enemy shots heading at the bot right now. */
  npcIncomingShots(): number {
    const n = this.api.npc;
    let c = 0;
    for (const obj of this.api.projectiles.getChildren()) {
      const p = obj as Projectile;
      if (!p.active || !p.isFromPlayer || p.isHeal) continue;
      const d = Math.hypot(p.x - n.x, p.y - n.y);
      if (d > 340) continue;
      const v = (p.body as Phaser.Physics.Arcade.Body | null)?.velocity;
      if (!v) continue;
      if (v.x * (n.x - p.x) + v.y * (n.y - p.y) > 0) c++;
    }
    return c;
  }

  /** How many bullets the bot holds for: what it can call back before they cross the field. */
  private npcVolley(t: Fighter): number {
    const n = this.api.npc, b = this.api.bounds, a = Math.atan2(t.y - n.y, t.x - n.x);
    const room = Math.min(Math.cos(a) > 0 ? (b.right - t.x) / Math.cos(a) : (b.left - t.x) / Math.min(-1e-3, Math.cos(a)), Math.sin(a) > 0 ? (b.bottom - t.y) / Math.sin(a) : (b.top - t.y) / Math.min(-1e-3, Math.sin(a)));
    return Phaser.Math.Clamp(1 + Math.floor(room / 160), 1, 3);
  }

  /** The cone is tight enough that what it fires cannot miss a body that size at that distance. */
  private npcGuideReady(t: Fighter, dist: number): boolean {
    const k = this.guideK('npc');
    return k >= 1 || dist < 130 || GUIDE_HALF * (1 - k) * dist < this.bodyR(t) * 0.8;
  }

  private npcPick(offers: GunType[]): GunType {
    const t = this.api.player;
    const n = this.api.npc;
    const close = Math.hypot(t.x - n.x, t.y - n.y) < 240;
    const pref: GunType[] = close
      ? ['flamer', 'minigun', 'shotgun', 'sniper', 'mg', 'bazooka', 'ar', 'launcher', 'pistol', 'rifle']
      : ['sniper', 'bazooka', 'rifle', 'minigun', 'ar', 'mg', 'launcher', 'pistol', 'shotgun', 'flamer'];
    return pref.find((g) => offers.includes(g)) ?? offers[0];
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const self = b.self;
    const s = this.sides.npc;
    const bounds = this.api.bounds;

    // Bullet Builder racked: blast it from close in.
    if (s.loadedUntil > 0) {
      if (b.dist > 260) b.moveToward(t.x, t.y, 220);
      return b.dist < 340 ? cast(LEAD_ID.handgun) : null;
    }
    // Intake open: hold still facing them and drink in their shots.
    if (s.intakeUntil > this.now) { b.stop(); return null; }

    if (this.hasBite('npc')) {
      // Half-bitten is the worst of both: once started, it goes on.
      if (!s.plagued && b.hpRatio < (s.bites ? 0.85 : 0.5) && this.now - s.needleAt > 900) { if (this.doBite('npc')) return LEAD_BITE_ID; }
      if (s.plagued && !b.skipSpecials && this.canBarrage('npc') && b.dist < 420 && self.getCooldownRatio(LEAD_ID.barrage) >= 1 && this.doBite('npc')) return LEAD_BITE_ID;
    }

    // Lead Guide up: slow, aiming, and nothing else until it is tight enough.
    if (s.guideAt > 0) {
      if (!this.canBarrage('npc') || !this.canAct(self)) this.dropGuide('npc');
      else if (this.npcGuideReady(t, b.dist)) {
        this.aimGuide('npc');
        const c = cast(LEAD_ID.barrage, t.x, t.y);
        if (c) return c;
        s.guideHalf = null;
      }
      return null;
    }

    // The click is held: let it go with what it was held for.
    if (s.chargeAt > 0) {
      if (this.volley('npc') >= this.npcVolley(t) || b.dist < 120) {
        const c = cast(LEAD_ID.handgun);
        s.chargeAt = 0;
        if (c) return c;
      }
      return null;
    }

    // The recast — through the target again, or the shrapnel field home.
    if (this.npcRecallWorth(t)) {
      const c = cast(LEAD_ID.handgun);
      if (c) return c;
    }

    if (!b.skipSpecials) {
      if (self.getCooldownRatio(LEAD_ID.builder) >= 1 && this.npcIncomingShots() >= 3) {
        const c = cast(LEAD_ID.builder, t.x, t.y);
        if (c) return c;
      }
      if (this.canAccumulate('npc') && self.getCooldownRatio(LEAD_ID.accumulate) >= 1) {
        const c = cast(LEAD_ID.accumulate);
        if (c) return c;
      }
      // Fire once at least half the guns can reach, or at any range worth it while they are opened up or nursing a headache.
      const reach = s.arsenal.filter((g) => b.dist < LEAD_GUNS[g.type].reach).length;
      const ripe = (this.ail.opened(t) > 1.2 || (this.headacheOn('npc', t)?.hits ?? 0) >= 4) && reach > 0;
      if (this.canBarrage('npc') && (ripe || reach * 2 >= s.arsenal.length) && reach > 0) {
        if (this.up('npc', 'e') && b.dist > 130) { if (this.beginGuide('npc')) return null; } else {
          // Right on top of them, a tap is as good.
          if (this.up('npc', 'e')) s.guideHalf = GUIDE_HALF;
          const c = cast(LEAD_ID.barrage);
          s.guideHalf = null;
          if (c) return c;
        }
      }
      // Throw the gun whose shrapnel is worth the most.
      if (this.canDispose('npc') && b.dist < THROW_RANGE && (s.arsenal.length >= this.arsenalMax('npc') || b.dist < 260)
        && self.getCooldownRatio(LEAD_ID.disposal) >= 1) {
        let best = 0;
        const worth = (g: Held): number => { const d = LEAD_GUNS[g.type].shrapnel; return d.n * (d.pop?.dmg ?? d.recall); };
        s.arsenal.forEach((g, i) => { if (worth(g) > worth(s.arsenal[best])) best = i; });
        s.selected = best;
        const c = cast(LEAD_ID.disposal, t.x, t.y);
        if (c) return c;
      }
    }

    // A gunfighter's distance.
    const short = s.arsenal.filter((g) => LEAD_GUNS[g.type].reach < 300).length * 2 > s.arsenal.length;
    const want = short ? 190 : 280;
    if (b.dist < want - 100) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const gx = Phaser.Math.Clamp(self.x + Math.cos(away) * 150, bounds.left + 40, bounds.right - 40);
      const gy = Phaser.Math.Clamp(self.y + Math.sin(away) * 150, bounds.top + 40, bounds.bottom - 40);
      b.moveToward(gx, gy, 10);
    } else if (b.dist > want + 180) {
      b.moveToward(t.x, t.y, want);
    }

    // The slug in hand: fire it at them (shrapnel down, it doubles as the opener for the recall).
    if (this.slugInHand('npc') && self.getCooldownRatio(LEAD_ID.handgun) >= 1 && this.canAct(self, true)) this.beginCharge('npc');
    return null;
  }
}
