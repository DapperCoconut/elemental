import Phaser from 'phaser';
import { splashOf, type Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, KitObjective, Owner } from './KitModule';
import {
  DPT, DepthsAvatar, DepthsFx, FISH_COLOR, FISH_KINDS, FISH_PROFILE, type FishKind,
  algaeBullet, algaeCling, borderTentacle, chumChunk, eyeBeam, fishBody, floorTentacle, frostPatch,
  jellyfish, krakenArm, krakenGiant, o2Bubble, oxygenBar, poisonBarb, sharkTooth, underwater, whirlpool,
} from './DepthsVisuals';

type Body = Phaser.Physics.Arcade.Body;
const BOTH: Owner[] = ['player', 'npc'];

export const DEPTHS_ELEMENT_ID = 'depths';
export const DEPTHS_ID = {
  click: 'dpt-eutrophication',
  e: 'dpt-sawtooth',
  r: 'dpt-angler',
  f: 'dpt-thrash',
  q: 'dpt-kraken',
};

// ── Passive: Lure ────────────────────────────────────────────────────────────
/** Standing still this long before the water starts taking you. */
const LURE_DELAY_MS = 600;
/** Still → fully invisible. */
const LURE_FADE_MS = 2200;
/** Moving brings you back this fast. */
const LURE_SHOW_MS = 260;
/** Your own screen never fades you past this, so you can still see yourself. */
const SELF_VEIL_MAX = 0.65;
const FAKE_MIN = 90;
const FAKE_MAX = 210;
const LURE_DMG = 22;
const LURE_DASH_MS = 200;

// ── Passive: Drown ───────────────────────────────────────────────────────────
const O2_MAX = 100;
/** A full tank lasts this long with nothing stuck to you. */
const O2_LIFE_S = 22;
/** Husks never go looking for air, so the water is gentler on them. */
const HUSK_DRAIN = 0.5;
/** Each clump of algae drains the tank this much faster (8 → twice as fast). */
const ALGAE_DRAIN = 0.125;
const ALGAE_MAX = 8;
/** Distance an algae-covered body has to travel to shake one clump off. */
const SHAKE_DIST = 240;
const DROWN_DPS0 = 2;
const DROWN_RAMP = 2;
const DROWN_DPS_MAX = 14;
const BUBBLE_R = 16;
const BUBBLE_O2 = 35;
const BUBBLE_EVERY_MS = 2600;
const BUBBLE_LIFE_MS = 11000;
const BUBBLE_MAX = 3;

// ── Click: Eutrophication ────────────────────────────────────────────────────
const ALGAE_SHOTS = 7;
const ALGAE_SPREAD = 0.38;
const ALGAE_SPEED = 520;
const ALGAE_RANGE = 440;
const ALGAE_DMG = 4;
const ALGAE_SIZE = 5;

// ── E: Sawtooth Shredder ─────────────────────────────────────────────────────
const TOOTH_SPEED = 640;
const TOOTH_RANGE = 600;
const TOOTH_LEN = 26;
const TOOTH_HIT_DMG = 8;
const TOOTH_GRIND_MS = 2600;
const TOOTH_TICK_MS = 250;
const TOOTH_TICK_DMG = 3;
/** "Slowed A TON": 80% slower while the tooth is in them. */
const TOOTH_SLOW = 0.2;

// ── R: Angler ────────────────────────────────────────────────────────────────
const FISH_MS = 3000;
const FISH_MOVE_CANCEL = 10;
const WHIRL_AHEAD = 120;
const WHIRL_R = 95;
const WHIRL_MS = 8000;
const WHIRL_SLOW = 0.6;
const WHIRL_PULL = 50;
const CAT_SPEED = 500;
const CAT_RANGE = 620;
const CAT_BASE_MS = 900;
const CAT_PER_ALGAE_MS = 300;
const CAT_BASE_DMG = 8;
const CAT_PER_ALGAE_DMG = 4;
const JELLY_COUNT = 3;
const JELLY_FAN = 0.32;
const JELLY_SPEED = 380;
const JELLY_TRAVEL = 170;
const JELLY_MS = 12000;
const JELLY_R = 20;
const JELLY_DMG = 10;
const JELLY_STUN_MS = 700;
const JELLY_IMMUNE_MS = 1600;
const LION_DIST = 260;
const LION_MS = 220;
const LION_BARBS = 5;
const BARB_MS = 9000;
const BARB_R = 16;
const BARB_REARM_MS = 1000;
const POISON_DPS = 4;
const POISON_MS = 4000;
const BARB_SLOW = 0.55;
const BARB_SLOW_MS = 2000;
const ICE_SPEED = 560;
const ICE_RANGE = 640;
const ICE_HIT_DMG = 12;
const ICE_SLOW = 0.5;
const ICE_SLOW_MS = 2000;
const FROST_STEP = 34;
const FROST_TRAIL_R = 26;
const FROST_BURST_R = 110;
const FROST_MS = 4500;
const FROST_SLOW = 0.6;
const CHUM_ARMS = 3;
const CHUM_MS = 12000;
const CHUM_REACH = 170;
const CHUM_HOLD_MS = 2000;
const CHUM_KEEP = 60;

// ── F: Tentacle Thrash ───────────────────────────────────────────────────────
/** Shadow's wall is 8; this one is three times as long. */
const WALL_COUNT = 24;
const WALL_SPACING = 30;
const WALL_FIRST = 34;
const WALL_STEP_MS = 30;
const WALL_MS = 6500;
const WALL_TENT_H = 62;
const WALL_BLOCK_R = 15;
const WALL_HIT_DMG = 6;
const WALL_REARM_MS = 900;
const SLAM_WINDUP_MS = 450;
const SLAM_FALL_MS = 180;
const SLAM_LEN = 84;
const SLAM_HIT_R = 18;
const SLAM_DMG = 5;

// ── Q: Release the Kraken ────────────────────────────────────────────────────
const KRAKEN_MS = 8000;
/** The eye's pattern, green and red in turn, starting green. Fixed so both sims agree. */
const EYE_PATTERN = [1300, 1500, 1000, 1700, 800, 1700];
/** The beat between the eye turning red and the arms starting to strike. */
const EYE_WARN_MS = 450;
const KRAKEN_MOVE_SPEED = 30;
const KRAKEN_DMG = 20;
const KRAKEN_REARM_MS = 1000;
const STRIKE_OUT_MS = 180;
const STRIKE_HOLD_MS = 200;
const STRIKE_BACK_MS = 260;

// ── Focuses ──────────────────────────────────────────────────────────────────
/** Red Tide: more algae, more of it stuck, harder to shake. */
const TIDE_SHOTS = 10;
const TIDE_ALGAE_MAX = 12;
const TIDE_SHAKE = 480;
const TIDE_GRIND_MS = 1400;
/** Trawler: quick bites, and every catch is good for two. */
const TRAWL_FISH_MS = 1500;
const TRAWL_USES = 2;
const TRAWL_SHOTS = 4;
/** A bot waits this long between the two. */
const TRAWL_GAP_MS = 800;
/** Live Bait: gone sooner, a ring of fakes, and the strike leaves a tooth behind. */
const BAIT_FADE_MS = 900;
const BAIT_LURES = 3;
const BAIT_ALGAE_DMG = 2;

interface Pt { x: number; y: number }
interface Bubble { id: number; owner: Owner; x: number; y: number; born: number; until: number; fake: boolean; seed: number }
interface Air {
  by: Owner;
  o2: number;
  /** Seconds spent at zero — the drowning ramp. */
  out: number;
  algae: number;
  moved: number;
  lastX: number;
  lastY: number;
  tick: number;
  sentAt: number;
  sentO2: number;
  sentAlgae: number;
}
interface Shot {
  owner: Owner;
  kind: 'algae' | 'tooth' | 'catfish' | 'icefish';
  x: number; y: number; vx: number; vy: number;
  dist: number; max: number; seed: number; lastFrost: number;
}
interface Stuck { owner: Owner; victim: Fighter; until: number; nextTick: number; ang: number }
interface Swallow { owner: Owner; victim: Fighter; born: number; until: number; nextTick: number; total: number; dealt: number; ang: number }
interface Whirl { owner: Owner; x: number; y: number; born: number; until: number }
interface Jelly { owner: Owner; x: number; y: number; vx: number; vy: number; travel: number; until: number; seed: number; zapAt: number }
interface Barb { owner: Owner; x: number; y: number; ang: number; until: number; rearm: Map<Fighter, number> }
interface Frost { owner: Owner; x: number; y: number; r: number; born: number; until: number; seed: number }
interface ChumArm { owner: Owner; i: number; until: number; grab: Fighter | null; grabUntil: number; spent: boolean }
interface WallTent { x: number; y: number; phase: number; born: number }
interface Wall {
  owner: Owner; sx: number; sy: number; ang: number; born: number; until: number;
  planned: Pt[]; tents: WallTent[]; rearm: Map<Fighter, number>;
  slamAt: number; slamAng: number; slammed: boolean;
}
interface Strike { owner: Owner; bx: number; by: number; victim: Fighter; born: number }
interface Kraken { owner: Owner; born: number; until: number; rearm: Map<Fighter, number>; last: Map<Fighter, Pt> }
interface Dash { fromX: number; fromY: number; born: number; ms: number; target: Fighter | null; toX: number; toY: number; lion: boolean }
interface Poison { by: Owner; until: number; tick: number }
interface Slow { mult: number; until: number }
interface Fx { kind: 'zap' | 'slash'; x: number; y: number; ang: number; born: number; ms: number }

interface Side {
  stillMs: number;
  hidden: number;
  alphaOwned: boolean;
  barHidden: boolean;
  forced: boolean;
  lureIds: number[];
  sentHidden: number;
  fishing: { until: number; sx: number; sy: number; wx: number; wy: number } | null;
  fish: FishKind | null;
  fishAt: number;
  /** Uses left in the catch, and when the last one went. */
  fishLeft: number;
  fishUsedAt: number;
  dash: Dash | null;
  nextBubbleAt: number;
  nextId: number;
}
function makeSide(): Side {
  return {
    stillMs: 0, hidden: 0, alphaOwned: false, barHidden: false, forced: false, lureIds: [], sentHidden: -1,
    fishing: null, fish: null, fishAt: 0, fishLeft: 0, fishUsedAt: 0, dash: null, nextBubbleAt: 0, nextId: 1,
  };
}

/**
 * Depths (element id `depths`) — reworked 2026-12-18 onto the kit registry. The old Piranha /
 * Lungfish / Eutrophication / Angler / Megalodon kit, its upgrades and its mastery are gone.
 *
 * - Lure (passive): standing still fades you out of sight. Any attack brings you back. While you
 *   are gone a fake air bubble sits somewhere near you; an enemy who takes it gets you — you
 *   dash onto them and strike.
 * - Drown (passive): the arena is under water. Every enemy has an oxygen tank that drains; air
 *   bubbles keep surfacing round the arena and taking one refills a third of it. An empty tank
 *   drowns them, harder every second, until they reach air.
 * - Click, Eutrophication: a burst of inaccurate algae shots. Each that lands sticks (up to 8);
 *   every clump drains their air faster. Moving around a lot shakes them off one at a time.
 * - E, Sawtooth Shredder: a shark's tooth that lodges in whoever it hits and grinds — damage
 *   every quarter second, and they are slowed hard for as long as it is in them.
 * - R, Angler: a whirlpool in front of you (slows, pulls in) and 3 seconds of fishing in it,
 *   standing still (recast or moving gives up). The catch is one of catfish, jellyfish,
 *   lionfish, icefish or chum; recast to use it.
 * - F, Tentacle Thrash: a long wall of tentacles grows toward the cursor — contact damage, and
 *   it blocks bodies. Recast: every tentacle slams down toward the cursor after a beat.
 * - Q, Release the Kraken: 8 seconds of a kraken over the top of the arena, arms round the walls.
 *   Its eye goes green and red; move while it is red and an arm comes off the wall at you.
 *
 * Who decides what, online: the Depths' own sim owns its hits (shots, teeth, fish, tentacles)
 * like every attack. The *victim's* sim owns what only it can see exactly — its tank, picking up
 * bubbles, shaking algae off, and moving under a red eye — and applies that damage to itself
 * (`netApplied`). Relays, all `dpx-`: `hd:v` (the Lure fade), `bb:id:x:y:f:ms` / `bx:id` (a
 * bubble appears / goes), `bp:id` (the victim took one of ours), `o2:v:n` (the victim's tank and
 * algae, for our HUD), `ah:n` (algae we stuck on them), `fc:k` / `fx` (a catch / fishing given
 * up), `fu:k:tx:ty:sx:sy` (a catch used), `sl:ang` (Thrash slam), `ls:x:y` (a Lure strike),
 * `ks` (an arm struck us under the red eye, for their screen).
 */
export class DepthsKit implements KitModule {
  readonly id = DEPTHS_ELEMENT_ID;
  private api: KitArenaApi;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  private fxBy: Record<Owner, DepthsFx | null> = { player: null, npc: null };

  private waterGfx: Phaser.GameObjects.Graphics | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bodyGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private topGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private air = new Map<Fighter, Air>();
  private bubbles: Bubble[] = [];
  private shots: Shot[] = [];
  private stuck: Stuck[] = [];
  private swallows: Swallow[] = [];
  private whirls: Whirl[] = [];
  private jellies: Jelly[] = [];
  private jellyImmune = new Map<Fighter, number>();
  private barbs: Barb[] = [];
  private frosts: Frost[] = [];
  private chum: ChumArm[] = [];
  private walls: Wall[] = [];
  private strikes: Strike[] = [];
  private krakens: Kraken[] = [];
  private poisons = new Map<Fighter, Poison>();
  private slows = new Map<Fighter, Slow>();
  /** Bodies held still by a stun (scene-clock expiry). */
  private holds = new Map<Fighter, number>();
  private slowed = new Set<Fighter>();
  private fx: Fx[] = [];
  /** The bot's reaction to the red eye: when it will stop, and whether it fumbles this one. */
  private botEye = { phase: -1, stopAt: 0, fumble: false };
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Body | null)?.halfWidth || 20; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private ma(a: number): number { return Math.PI - a; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): (c: number) => number { return (c) => this.api.color(owner, c); }

  private focus(owner: Owner, name: 'redtide' | 'trawler' | 'bait'): boolean {
    return this.api.hasFocus(owner, `depths-${name}`);
  }
  private algaeMax(owner: Owner): number { return this.focus(owner, 'redtide') ? TIDE_ALGAE_MAX : ALGAE_MAX; }
  private algaeShots(owner: Owner): number {
    return this.focus(owner, 'redtide') ? TIDE_SHOTS : this.focus(owner, 'trawler') ? TRAWL_SHOTS : ALGAE_SHOTS;
  }
  private grindMs(owner: Owner): number { return this.focus(owner, 'redtide') ? TIDE_GRIND_MS : TOOTH_GRIND_MS; }
  private fishMs(owner: Owner): number { return this.focus(owner, 'trawler') ? TRAWL_FISH_MS : FISH_MS; }

  private isDepths(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === DEPTHS_ELEMENT_ID : this.api.npcElementId === DEPTHS_ELEMENT_ID;
  }

  /** This sim decides `owner`'s hits: always our own; the npc's only when it is a local bot. */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** This sim moves `f` (and so owns its tank, its pickups and anything that drags it). */
  private ownsBody(f: Fighter): boolean { return !f.netGhost || this.api.isInvasion; }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private isDuellist(f: Fighter): boolean { return f === this.api.player || f === this.api.npc; }

  private gfx(owner: Owner): DepthsFx {
    let fx = this.fxBy[owner];
    if (!fx) { fx = new DepthsFx(this.api.scene, this.col(owner)); this.fxBy[owner] = fx; }
    return fx;
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.55): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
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

  private clamp(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private inBounds(x: number, y: number, pad = 0): boolean {
    const b = this.api.bounds;
    return x >= b.left + pad && x <= b.right - pad && y >= b.top + pad && y <= b.bottom - pad;
  }

  /** A hit the Depths' own sim decides. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false, dot = false): void {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return;
    t.lastDamageOwner = owner;
    t.takeDamage(Math.max(1, Math.round(base)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe, dot });
  }

  /** A hit the victim's own sim decides about itself (drowning, the red eye). */
  private selfHurt(by: Owner, f: Fighter, dmg: number, x: number, y: number, dot = false): void {
    if (!this.alive(f) || dmg <= 0) return;
    f.lastDamageOwner = by;
    const relayed = this.online && f === this.api.player;
    f.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(by), sourceX: x, sourceY: y, netApplied: relayed || undefined, dot });
  }

  private place(f: Fighter, x: number, y: number): void {
    const p = this.clamp(x, y, this.bodyR(f));
    const body = f.body as Body | null;
    if (!body) { f.setPosition(p.x, p.y); return; }
    const vx = body.velocity.x, vy = body.velocity.y;
    body.reset(p.x, p.y);
    body.setVelocity(vx, vy);
  }

  /** Owner-decided slow; online the victim gets it through the speed mirror. */
  private addSlow(owner: Owner, f: Fighter, mult: number, ms: number): void {
    if (!this.simulates(owner)) return;
    const cur = this.slows.get(f);
    const until = this.now + ms;
    if (!cur || cur.until < this.now) this.slows.set(f, { mult, until });
    else this.slows.set(f, { mult: Math.min(cur.mult, mult), until: Math.max(cur.until, until) });
  }

  private stun(owner: Owner, f: Fighter, ms: number): void {
    if (!this.simulates(owner) || !this.alive(f) || f.unstoppable || ms <= 0) return;
    f.applyDisarm(ms);
    f.stunnedUntil = Math.max(f.stunnedUntil, Date.now() + ms);
    if (!f.isPlayerFighter) f.earthStunnedUntil = Math.max(f.earthStunnedUntil, this.now + ms);
    this.holds.set(f, Math.max(this.holds.get(f) ?? 0, this.now + ms));
  }

  /** Held by one of *our* stuns (other kits hold their own). */
  private held(f: Fighter): boolean { return (this.holds.get(f) ?? 0) > this.now; }

  private segDist(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    if (l2 < 1) return Math.hypot(px - ax, py - ay);
    const s = Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
    return Math.hypot(px - (ax + dx * s), py - (ay + dy * s));
  }

  // ── Lure ───────────────────────────────────────────────────────────────────

  /** Any attack brings you back into view. */
  private reveal(owner: Owner): void {
    const s = this.side(owner);
    s.stillMs = 0;
    s.hidden = 0;
    this.popLure(owner);
  }

  /** 0…1 — how far the Lure has taken `owner`. */
  hiddenOf(owner: Owner): number { return this.side(owner).hidden; }

  private popLure(owner: Owner): void {
    const s = this.side(owner);
    for (const id of s.lureIds) this.removeBubble(owner, id, true);
    s.lureIds = [];
  }

  private tickLure(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.isDepths(owner) || !this.alive(f)) {
      if (f && s.alphaOwned) { f.setAlpha(1); s.alphaOwned = false; }
      if (f && s.forced) { f.forceInvisible = false; s.forced = false; }
      if (f && s.barHidden && this.alive(f)) f.setHealthBarVisible(true);
      s.barHidden = false;
      s.hidden = 0; s.stillMs = 0;
      this.popLure(owner);
      return;
    }
    if (!f.netGhost) {
      const b = f.body as Body | null;
      const still = !!b && Math.hypot(b.velocity.x, b.velocity.y) < 14 && !s.dash && !f.passivesSealed();
      s.stillMs = still ? s.stillMs + dt * 1000 : 0;
      if (s.stillMs > LURE_DELAY_MS) s.hidden = Math.min(1, s.hidden + (dt * 1000) / (this.focus(owner, 'bait') ? BAIT_FADE_MS : LURE_FADE_MS));
      else s.hidden = Math.max(0, s.hidden - (dt * 1000) / LURE_SHOW_MS);
      if (owner === 'player' && this.online) {
        const q = Math.round(s.hidden * 10);
        if (q !== s.sentHidden) { s.sentHidden = q; this.send(`dpx-hd:${q}`); }
      }
      // The bait: a fake bubble near you while you are fully gone.
      if (s.hidden >= 0.98 && !s.lureIds.length) for (let i = this.focus(owner, 'bait') ? BAIT_LURES : 1; i > 0; i--) this.spawnLure(owner);
      if (s.hidden < 0.5) this.popLure(owner);
    }
    // The fade itself, on everybody's screen.
    const veil = owner === 'player' ? Math.min(s.hidden, SELF_VEIL_MAX) : s.hidden;
    if (veil > 0.02) { f.setAlpha(1 - veil); s.alphaOwned = true; }
    else if (s.alphaOwned) { f.setAlpha(1); s.alphaOwned = false; }
    const gone = owner === 'npc' && s.hidden > 0.95;
    if (gone !== s.forced) { s.forced = gone; f.forceInvisible = gone; }
    const barOff = veil > 0.85;
    if (barOff !== s.barHidden) { s.barHidden = barOff; f.setHealthBarVisible(!barOff); }
  }

  private spawnLure(owner: Owner): void {
    const f = this.fighter(owner);
    for (let tries = 0; tries < 8; tries++) {
      const a = Math.random() * Math.PI * 2;
      const d = FAKE_MIN + Math.random() * (FAKE_MAX - FAKE_MIN);
      const x = f.x + Math.cos(a) * d, y = f.y + Math.sin(a) * d;
      if (!this.inBounds(x, y, 30)) continue;
      // Lasts as long as you stay gone; the long life is only a backstop.
      this.side(owner).lureIds.push(this.addBubble(owner, x, y, true, 60000));
      return;
    }
  }

  /** The bait was taken: dash onto whoever took it and strike. Runs on the Depths' own sim. */
  private lureStrike(owner: Owner, victim: Fighter): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    this.reveal(owner);
    if (!this.alive(f) || !this.alive(victim)) return;
    s.dash = { fromX: f.x, fromY: f.y, born: this.now, ms: LURE_DASH_MS, target: victim, toX: victim.x, toY: victim.y, lion: false };
    this.sfx(owner, 'dash', f.x, 1.1, 0.5);
    this.avatarOf(owner)?.play('dash', Math.atan2(victim.y - f.y, victim.x - f.x));
  }

  private tickDashes(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const d = s.dash;
      if (!d) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { s.dash = null; continue; }
      const k = Phaser.Math.Clamp((now - d.born) / d.ms, 0, 1);
      if (d.target && this.alive(d.target)) {
        // Home on them as you go, stopping just short.
        const a = Math.atan2(d.target.y - d.fromY, d.target.x - d.fromX);
        const stop = this.bodyR(d.target) + this.bodyR(f) * 0.6;
        d.toX = d.target.x - Math.cos(a) * stop;
        d.toY = d.target.y - Math.sin(a) * stop;
      }
      if (!f.netGhost) {
        const e = 1 - (1 - k) * (1 - k);
        this.place(f, d.fromX + (d.toX - d.fromX) * e, d.fromY + (d.toY - d.fromY) * e);
        (f.body as Body | null)?.setVelocity(0, 0);
      }
      if (k < 1) continue;
      s.dash = null;
      if (d.lion || !d.target) continue;
      const v = d.target;
      const ang = Math.atan2(v.y - f.y, v.x - f.x);
      this.hurt(owner, v, LURE_DMG, f.x, f.y);
      if (this.focus(owner, 'bait')) this.lodge(owner, v, ang);
      this.slashFx(owner, f.x, f.y, ang);
      if (owner === 'player') this.send(`dpx-ls:${Math.round(this.mx(f.x))}:${Math.round(f.y)}:${this.ma(ang).toFixed(2)}`);
    }
  }

  private slashFx(owner: Owner, x: number, y: number, ang: number): void {
    this.gfx(owner).slashArc(x, y, ang, 46, DPT.lure);
    this.gfx(owner).chomp(x + Math.cos(ang) * 30, y + Math.sin(ang) * 30, ang, 22);
    this.sfx(owner, 'claw', x, 1.1, 0.6);
    this.fx.push({ kind: 'slash', x, y, ang, born: this.now, ms: 300 });
  }

  // ── Drown: bubbles and air ────────────────────────────────────────────────

  private addBubble(owner: Owner, x: number, y: number, fake: boolean, life: number, id?: number): number {
    const s = this.side(owner);
    const bid = id ?? s.nextId++;
    this.bubbles.push({ id: bid, owner, x, y, born: this.now, until: this.now + life, fake, seed: Math.random() * 99 });
    if (owner === 'player' && id === undefined) {
      this.send(`dpx-bb:${bid}:${Math.round(this.mx(x))}:${Math.round(y)}:${fake ? 1 : 0}:${life}`);
    }
    this.gfx(owner).bubbles(x, y + 10, 5, 14, DPT.air, 500, 7);
    return bid;
  }

  private removeBubble(owner: Owner, id: number, announce: boolean): Bubble | null {
    const i = this.bubbles.findIndex((b) => b.owner === owner && b.id === id);
    if (i < 0) return null;
    const [b] = this.bubbles.splice(i, 1);
    if (announce && owner === 'player') this.send(`dpx-bx:${id}`);
    return b;
  }

  private tickBubbles(): void {
    const now = this.now;
    for (const owner of BOTH) {
      if (!this.isDepths(owner)) continue;
      const f = this.fighter(owner);
      // Only the Depths' own sim makes air; the other side hears about it.
      if (f.netGhost || !this.targetsOf(owner).length) continue;
      const s = this.side(owner);
      const real = this.bubbles.filter((b) => b.owner === owner && !b.fake).length;
      if (now >= s.nextBubbleAt && real < BUBBLE_MAX) {
        s.nextBubbleAt = now + BUBBLE_EVERY_MS;
        const b = this.api.bounds;
        const x = b.left + 50 + Math.random() * (b.width - 100);
        const y = b.top + 60 + Math.random() * (b.height - 110);
        this.addBubble(owner, x, y, false, BUBBLE_LIFE_MS);
        this.sfx(owner, 'bubble', x, 1.2, 0.25);
      }
    }
    // Expiry, and pickups by whoever this sim moves.
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (now >= b.until) { this.bubbles.splice(i, 1); continue; }
      for (const t of this.targetsOf(b.owner)) {
        if (!this.ownsBody(t)) continue;
        if (Math.hypot(t.x - b.x, t.y - b.y) > BUBBLE_R + this.bodyR(t) * 0.8) continue;
        this.bubbles.splice(i, 1);
        this.takeBubble(b, t);
        break;
      }
    }
  }

  private takeBubble(b: Bubble, t: Fighter): void {
    const remote = b.owner === 'npc' && this.api.isOnline && !this.api.isInvasion;
    if (remote) this.send(`dpx-bp:${b.id}`);
    this.gfx(b.owner).bubbles(b.x, b.y, 9, 22, DPT.air, 520, 9);
    this.sfx(b.owner, 'bubble', b.x, 0.9, 0.45);
    if (b.fake) {
      if (!remote) this.lureStrike(b.owner, t);
      else this.side('npc').lureIds = [];
      return;
    }
    const a = this.airOf(t, b.owner);
    a.o2 = Math.min(O2_MAX, a.o2 + BUBBLE_O2);
    a.out = 0;
  }

  private airOf(f: Fighter, by: Owner): Air {
    let a = this.air.get(f);
    if (!a) {
      a = { by, o2: O2_MAX, out: 0, algae: 0, moved: 0, lastX: f.x, lastY: f.y, tick: 0, sentAt: -99999, sentO2: -1, sentAlgae: -1 };
      this.air.set(f, a);
    }
    a.by = by;
    return a;
  }

  /** The tank of `f`, 0…1 (1 when nobody is drowning them). */
  o2Of(f: Fighter): number { return (this.air.get(f)?.o2 ?? O2_MAX) / O2_MAX; }
  algaeOf(f: Fighter): number { return this.air.get(f)?.algae ?? 0; }

  private addAlgae(owner: Owner, t: Fighter, n: number): void {
    if (this.online && t.netGhost) this.send(`dpx-ah:${n}`);
    const a = this.airOf(t, owner);
    a.algae = Math.min(this.algaeMax(owner), a.algae + n);
  }

  private tickAir(dt: number): void {
    const now = this.now;
    const depthsOwners = BOTH.filter((o) => this.isDepths(o));
    const live = new Set<Fighter>();
    for (const owner of depthsOwners) {
      for (const t of this.targetsOf(owner)) {
        live.add(t);
        const a = this.airOf(t, owner);
        if (!this.ownsBody(t)) continue; // a replica's tank arrives over the wire
        // Algae shakes off a body that keeps moving.
        const step = Math.hypot(t.x - a.lastX, t.y - a.lastY);
        a.lastX = t.x; a.lastY = t.y;
        if (a.algae > 0 && step < 60) {
          a.moved += step;
          if (a.moved >= (this.focus(owner, 'redtide') ? TIDE_SHAKE : SHAKE_DIST)) {
            a.moved = 0;
            a.algae--;
            this.gfx(owner).bubbles(t.x, t.y, 4, 18, DPT.algae, 420, 8);
          }
        } else if (a.algae <= 0) a.moved = 0;
        const drain = (O2_MAX / O2_LIFE_S) * (1 + ALGAE_DRAIN * a.algae) * (this.isDuellist(t) ? 1 : HUSK_DRAIN);
        a.o2 = Math.max(0, a.o2 - drain * dt);
        if (a.o2 > 0) { a.out = 0; a.tick = 0; }
        else {
          a.out += dt;
          a.tick += dt;
          if (a.tick >= 0.5) {
            a.tick -= 0.5;
            const dps = Math.min(DROWN_DPS_MAX, DROWN_DPS0 + DROWN_RAMP * a.out);
            this.selfHurt(owner, t, dps * 0.5, t.x, t.y, true);
            this.gfx(owner).bubbles(t.x, t.y - 10, 3, 10, DPT.foam, 380, 9);
          }
        }
        // The victim tells the Depths how its tank is doing, for their HUD.
        if (t === this.api.player && owner === 'npc' && this.online && now - a.sentAt > 200
          && (Math.abs(a.o2 - a.sentO2) >= 2 || a.algae !== a.sentAlgae)) {
          a.sentAt = now; a.sentO2 = a.o2; a.sentAlgae = a.algae;
          this.send(`dpx-o2:${Math.round(a.o2)}:${a.algae}`);
        }
      }
    }
    // A body that is only briefly untargetable keeps its tank; a gone one (or no Depths left) does not.
    for (const f of [...this.air.keys()]) if (!live.has(f) && (!f.active || !depthsOwners.length)) this.air.delete(f);
  }

  // ── Shots (algae, tooth, catfish, icefish) ─────────────────────────────────

  private fire(owner: Owner, kind: Shot['kind'], x: number, y: number, ang: number, speed: number, max: number): void {
    this.shots.push({
      owner, kind, x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, dist: 0, max,
      seed: Math.random() * 99, lastFrost: 0,
    });
  }

  private tickShots(dt: number): void {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      const sp = Math.hypot(s.vx, s.vy);
      s.x += s.vx * dt; s.y += s.vy * dt; s.dist += sp * dt;
      if (s.kind === 'icefish' && s.dist - s.lastFrost >= FROST_STEP) {
        s.lastFrost = s.dist;
        this.frosts.push({ owner: s.owner, x: s.x, y: s.y + 6, r: splashOf(this.fighter(s.owner), FROST_TRAIL_R), born: this.now, until: this.now + FROST_MS, seed: Math.random() * 99 });
      }
      const rad = s.kind === 'algae' ? ALGAE_SIZE : s.kind === 'tooth' ? 10 : 16;
      if (s.kind === 'tooth') this.toothPops(s.x, s.y, rad);
      let hit: Fighter | null = null;
      for (const t of this.targetsOf(s.owner)) {
        if (Math.hypot(t.x - s.x, t.y - s.y) <= rad + this.bodyR(t)) { hit = t; break; }
      }
      const out = s.dist >= s.max || !this.inBounds(s.x, s.y, -10);
      if (!hit && !out) continue;
      this.shots.splice(i, 1);
      const ang = Math.atan2(s.vy, s.vx);
      if (!hit) {
        if (s.kind === 'icefish') this.iceBurst(s.owner, s.x, s.y);
        else if (s.kind !== 'algae') this.gfx(s.owner).splash(s.x, s.y, 16, DPT.cyan);
        continue;
      }
      this.shotHit(s, hit, ang);
    }
  }

  /** The tooth flies on through any air bubble it meets — real or bait, anyone's — and pops it. */
  private toothPops(x: number, y: number, rad: number): void {
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (Math.hypot(b.x - x, b.y - y) > BUBBLE_R + rad) continue;
      // Each bubble's owner sim announces its own pop; the other side's copy of the tooth pops its own.
      this.removeBubble(b.owner, b.id, true);
      if (b.fake) this.side(b.owner).lureIds = this.side(b.owner).lureIds.filter((id) => id !== b.id);
      this.gfx(b.owner).bubbles(b.x, b.y, 7, 18, DPT.air, 420, 9);
      this.sfx(b.owner, 'bubble', b.x, 1.4, 0.35);
    }
  }

  private shotHit(s: Shot, t: Fighter, ang: number): void {
    const o = s.owner;
    switch (s.kind) {
      case 'algae':
        this.gfx(o).splash(s.x, s.y, 10, DPT.algae);
        if (this.simulates(o)) { this.hurt(o, t, this.focus(o, 'bait') ? BAIT_ALGAE_DMG : ALGAE_DMG, s.x, s.y); this.addAlgae(o, t, 1); }
        break;
      case 'tooth':
        this.hurt(o, t, TOOTH_HIT_DMG, s.x, s.y);
        this.lodge(o, t, ang);
        this.gfx(o).chomp(t.x, t.y, ang, 20);
        this.sfx(o, 'claw', t.x, 0.8, 0.55);
        break;
      case 'catfish': {
        const n = this.algaeOf(t);
        const ms = CAT_BASE_MS + CAT_PER_ALGAE_MS * n;
        const total = CAT_BASE_DMG + CAT_PER_ALGAE_DMG * n;
        this.swallows.push({ owner: o, victim: t, born: this.now, until: this.now + ms, nextTick: this.now + 300, total, dealt: 0, ang });
        this.stun(o, t, ms);
        this.gfx(o).chomp(t.x, t.y, ang, 34, DPT.cat);
        this.sfx(o, 'claw', t.x, 0.6, 0.7);
        break;
      }
      case 'icefish':
        this.hurt(o, t, ICE_HIT_DMG, s.x, s.y);
        this.addSlow(o, t, ICE_SLOW, ICE_SLOW_MS);
        this.iceBurst(o, t.x, t.y);
        break;
    }
  }

  /** A tooth goes into `t` and starts grinding. */
  private lodge(o: Owner, t: Fighter, ang: number): void {
    this.stuck = this.stuck.filter((k) => k.victim !== t || k.owner !== o);
    this.stuck.push({ owner: o, victim: t, until: this.now + Math.round(this.grindMs(o) * t.statusDurMult), nextTick: this.now + TOOTH_TICK_MS, ang });
  }

  private iceBurst(owner: Owner, x: number, y: number): void {
    const r = splashOf(this.fighter(owner), FROST_BURST_R);
    this.frosts.push({ owner, x, y, r, born: this.now, until: this.now + FROST_MS, seed: Math.random() * 99 });
    this.gfx(owner).ring(x, y, 20, r, DPT.ice, 420);
    this.sfx(owner, 'status-freeze', x, 1, 0.5);
  }

  private tickStuck(): void {
    const now = this.now;
    this.stuck = this.stuck.filter((k) => {
      if (!this.alive(k.victim) || now >= k.until) return false;
      this.addSlow(k.owner, k.victim, TOOTH_SLOW, 120);
      if (now >= k.nextTick) {
        k.nextTick += TOOTH_TICK_MS;
        this.hurt(k.owner, k.victim, TOOTH_TICK_DMG, k.victim.x, k.victim.y, false, true);
      }
      return true;
    });
    this.swallows = this.swallows.filter((w) => {
      if (!this.alive(w.victim)) return false;
      // Chewed in whole points as the hold goes on; whatever is left is paid when it spits them out.
      const done = now >= w.until;
      if (done || now >= w.nextTick) {
        w.nextTick += 300;
        const owed = done ? w.total : w.total * Math.min(1, (now - w.born) / (w.until - w.born));
        const bite = Math.floor(owed - w.dealt);
        if (bite >= 1) { w.dealt += bite; this.hurt(w.owner, w.victim, bite, w.victim.x, w.victim.y); }
      }
      if (done) { this.gfx(w.owner).splash(w.victim.x, w.victim.y, 26, DPT.cat); return false; }
      return true;
    });
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  doEutrophication(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    this.reveal(owner);
    const base = Math.atan2(ty - f.y, tx - f.x);
    for (let i = this.algaeShots(owner); i > 0; i--) {
      const a = base + (Math.random() * 2 - 1) * ALGAE_SPREAD;
      const sp = ALGAE_SPEED * (0.82 + Math.random() * 0.36);
      this.fire(owner, 'algae', f.x + Math.cos(a) * 16, f.y + Math.sin(a) * 16, a, sp, ALGAE_RANGE * (0.85 + Math.random() * 0.3));
    }
    this.avatarOf(owner)?.play('punch', base);
    this.gfx(owner).bubbles(f.x + Math.cos(base) * 20, f.y + Math.sin(base) * 20, 6, 16, DPT.algae, 380, 8);
  }

  doSawtooth(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    this.reveal(owner);
    const a = Math.atan2(ty - f.y, tx - f.x);
    this.fire(owner, 'tooth', f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 20, a, TOOTH_SPEED, TOOTH_RANGE);
    this.avatarOf(owner)?.play('punch', a);
  }

  doAngler(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    const a = Math.atan2(ty - f.y, tx - f.x);
    const w = this.clamp(f.x + Math.cos(a) * WHIRL_AHEAD, f.y + Math.sin(a) * WHIRL_AHEAD, 40);
    this.whirls.push({ owner, x: w.x, y: w.y, born: this.now, until: this.now + WHIRL_MS });
    this.gfx(owner).ring(w.x, w.y, 10, splashOf(f, WHIRL_R), DPT.cyan, 500);
    this.sfx(owner, 'splash', w.x, 0.8, 0.5);
    s.fish = null;
    s.fishing = { until: this.now + this.fishMs(owner), sx: f.x, sy: f.y, wx: w.x, wy: w.y };
    this.avatarOf(owner)?.play('sweep', a);
  }

  private cancelFishing(owner: Owner, announce: boolean): boolean {
    const s = this.side(owner);
    if (!s.fishing) return false;
    s.fishing = null;
    if (announce && owner === 'player') this.send('dpx-fx');
    return true;
  }

  private tickFishing(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const fi = s.fishing;
      if (!fi) continue;
      const f = this.fighter(owner);
      if (!this.alive(f) || !this.isDepths(owner)) { s.fishing = null; continue; }
      if (f.netGhost) continue; // the catch arrives over the wire
      if (Math.hypot(f.x - fi.sx, f.y - fi.sy) > FISH_MOVE_CANCEL) { this.cancelFishing(owner, true); continue; }
      if (this.now < fi.until) continue;
      s.fishing = null;
      this.land(owner, FISH_KINDS[Math.floor(Math.random() * FISH_KINDS.length)]);
    }
  }

  private land(owner: Owner, kind: FishKind): void {
    const s = this.side(owner);
    s.fish = kind;
    s.fishAt = this.now;
    s.fishLeft = this.focus(owner, 'trawler') ? TRAWL_USES : 1;
    s.fishing = null;
    const f = this.fighter(owner);
    this.gfx(owner).splash(f.x, f.y + 8, 22, FISH_COLOR[kind]);
    this.sfx(owner, 'splash', f.x, 1.3, 0.5);
    if (owner === 'player') this.send(`dpx-fc:${kind}`);
  }

  heldFish(owner: Owner): FishKind | null { return this.side(owner).fish; }
  isFishing(owner: Owner): boolean { return !!this.side(owner).fishing; }

  /** Recast R with a catch: use it toward (tx, ty). */
  useFish(owner: Owner, tx: number, ty: number, from?: Pt): void {
    const s = this.side(owner);
    const kind = s.fish;
    if (!kind) return;
    s.fishLeft--;
    s.fishUsedAt = this.now;
    if (s.fishLeft <= 0) s.fish = null;
    const f = this.fighter(owner);
    const sx = from?.x ?? f.x, sy = from?.y ?? f.y;
    const a = Math.atan2(ty - sy, tx - sx);
    if (owner === 'player') {
      this.send(`dpx-fu:${kind}:${Math.round(this.mx(tx))}:${Math.round(ty)}:${Math.round(this.mx(sx))}:${Math.round(sy)}`);
    }
    this.reveal(owner);
    this.avatarOf(owner)?.play('punch', a);
    switch (kind) {
      case 'catfish':
        this.fire(owner, 'catfish', sx + Math.cos(a) * 20, sy + Math.sin(a) * 20, a, CAT_SPEED, CAT_RANGE);
        break;
      case 'icefish':
        this.fire(owner, 'icefish', sx + Math.cos(a) * 20, sy + Math.sin(a) * 20, a, ICE_SPEED, ICE_RANGE);
        break;
      case 'jellyfish':
        for (let i = 0; i < JELLY_COUNT; i++) {
          const ja = a + (i - (JELLY_COUNT - 1) / 2) * JELLY_FAN;
          this.jellies.push({
            owner, x: sx, y: sy, vx: Math.cos(ja) * JELLY_SPEED, vy: Math.sin(ja) * JELLY_SPEED, travel: 0,
            until: this.now + JELLY_MS, seed: Math.random() * 99, zapAt: -99999,
          });
        }
        this.sfx(owner, 'status-shock', sx, 1.2, 0.35);
        break;
      case 'lionfish': {
        const end = this.clamp(sx + Math.cos(a) * LION_DIST, sy + Math.sin(a) * LION_DIST, 30);
        s.dash = { fromX: sx, fromY: sy, born: this.now, ms: LION_MS, target: null, toX: end.x, toY: end.y, lion: true };
        for (let i = 0; i < LION_BARBS; i++) {
          const k = (i + 0.5) / LION_BARBS;
          const jx = (Math.random() - 0.5) * 22, jy = (Math.random() - 0.5) * 22;
          this.barbs.push({
            owner, x: sx + (end.x - sx) * k + jx, y: sy + (end.y - sy) * k + jy,
            ang: a + (Math.random() - 0.5) * 1.6, until: this.now + BARB_MS, rearm: new Map(),
          });
        }
        this.sfx(owner, 'dash', sx, 1.2, 0.5);
        break;
      }
      case 'chum':
        // A second helping (Trawler) sits in the gaps of the first.
        const gap = this.chum.some((c) => c.owner === owner) ? 0.5 : 0;
        for (let i = 0; i < CHUM_ARMS; i++) {
          this.chum.push({ owner, i: i + gap, until: this.now + CHUM_MS, grab: null, grabUntil: 0, spent: false });
        }
        this.gfx(owner).splash(sx, sy, 30, DPT.chum);
        this.sfx(owner, 'splash', sx, 0.6, 0.6);
        break;
    }
  }

  doThrash(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    this.reveal(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const planned: Pt[] = [];
    for (let i = 0; i < WALL_COUNT; i++) {
      const d = WALL_FIRST + i * WALL_SPACING;
      const x = f.x + Math.cos(ang) * d, y = f.y + Math.sin(ang) * d;
      if (!this.inBounds(x, y, 12)) break;
      planned.push({ x, y });
    }
    // A new wall replaces your old one.
    this.walls = this.walls.filter((w) => w.owner !== owner);
    this.walls.push({
      owner, sx: f.x, sy: f.y, ang, born: this.now, until: this.now + WALL_MS + planned.length * WALL_STEP_MS,
      planned, tents: [], rearm: new Map(), slamAt: 0, slamAng: 0, slammed: false,
    });
    this.avatarOf(owner)?.play('slam', ang);
    this.sfx(owner, 'stone-rise', f.x, 0.8, 0.5);
  }

  /** The live wall `owner` could slam, if any. */
  private slammable(owner: Owner): Wall | null {
    return this.walls.find((w) => w.owner === owner && !w.slamAt && w.tents.length > 0) ?? null;
  }

  /** Recast F: every tentacle comes down toward `ang` after a beat. */
  slamWall(owner: Owner, ang: number): boolean {
    const w = this.slammable(owner);
    if (!w) return false;
    w.slamAt = this.now + SLAM_WINDUP_MS;
    w.slamAng = ang;
    if (owner === 'player') this.send(`dpx-sl:${this.ma(ang).toFixed(3)}`);
    this.reveal(owner);
    this.avatarOf(owner)?.play('slam', ang);
    return true;
  }

  private tickWalls(): void {
    const now = this.now;
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      while (w.tents.length < w.planned.length && now >= w.born + w.tents.length * WALL_STEP_MS) {
        const p = w.planned[w.tents.length];
        w.tents.push({ x: p.x, y: p.y, phase: Math.random() * 6.28, born: now });
        if (w.tents.length % 3 === 0) this.gfx(w.owner).bubbles(p.x, p.y, 3, 12, DPT.kraken, 360, 5);
      }
      const end = w.slamAt ? w.slamAt + SLAM_FALL_MS + 380 : w.until;
      if (now >= end) { this.walls.splice(i, 1); continue; }
      if (w.slamAt && !w.slammed && now >= w.slamAt + SLAM_FALL_MS) {
        w.slammed = true;
        this.slamHit(w);
      }
      if (w.slamAt) continue; // reared back: no longer a wall
      // Contact damage, and the wall as a wall.
      for (const t of this.targetsOf(w.owner)) {
        const r = this.bodyR(t);
        for (const tn of w.tents) {
          const d = Math.hypot(t.x - tn.x, t.y - tn.y);
          if (d > WALL_BLOCK_R + r) continue;
          if ((w.rearm.get(t) ?? 0) <= now) {
            w.rearm.set(t, now + WALL_REARM_MS);
            this.hurt(w.owner, t, WALL_HIT_DMG, tn.x, tn.y);
          }
          if (this.ownsBody(t)) {
            const a = d > 0.5 ? Math.atan2(t.y - tn.y, t.x - tn.x) : w.ang + Math.PI / 2;
            this.place(t, tn.x + Math.cos(a) * (WALL_BLOCK_R + r), tn.y + Math.sin(a) * (WALL_BLOCK_R + r));
          }
        }
      }
    }
  }

  private slamHit(w: Wall): void {
    const ca = Math.cos(w.slamAng), sa = Math.sin(w.slamAng);
    for (const tn of w.tents) {
      const ex = tn.x + ca * SLAM_LEN, ey = tn.y + sa * SLAM_LEN;
      this.gfx(w.owner).splash(ex, ey, 14, DPT.kraken);
      for (const t of this.targetsOf(w.owner)) {
        if (this.segDist(tn.x, tn.y, ex, ey, t.x, t.y) <= SLAM_HIT_R + this.bodyR(t) * 0.6) this.hurt(w.owner, t, SLAM_DMG, ex, ey);
      }
    }
    this.sfx(w.owner, 'stone-slam', w.tents[0]?.x ?? 0, 0.8, 0.7);
    if (w.owner === 'player' || !this.api.isInvasion) this.api.scene.cameras.main.shake(140, 0.006);
  }

  doKraken(owner: Owner): void {
    this.reveal(owner);
    this.krakens = this.krakens.filter((k) => k.owner !== owner);
    this.krakens.push({ owner, born: this.now, until: this.now + KRAKEN_MS, rearm: new Map(), last: new Map() });
    this.avatarOf(owner)?.play('raise');
    const b = this.api.bounds;
    this.sfx(owner, 'roar', b.centerX, 0.5, 0.8);
    this.api.scene.cameras.main.shake(400, 0.006);
  }

  /** Where the eye is in its cycle: red or not, the warning beat, and the phase index. */
  private eye(k: Kraken): { red: boolean; armed: boolean; idx: number; into: number; left: number } {
    let e = this.now - k.born;
    for (let i = 0; i < EYE_PATTERN.length; i++) {
      if (e < EYE_PATTERN[i]) {
        const red = i % 2 === 1;
        return { red, armed: red && e >= EYE_WARN_MS, idx: i, into: e, left: EYE_PATTERN[i] - e };
      }
      e -= EYE_PATTERN[i];
    }
    return { red: false, armed: false, idx: EYE_PATTERN.length, into: 0, left: 0 };
  }

  /** True while an enemy kraken's eye is red (or about to be) for `f`. */
  redFor(victimSide: Owner): { red: boolean; armed: boolean; idx: number } | null {
    const k = this.krakens.find((kk) => kk.owner !== victimSide && this.now < kk.until);
    if (!k) return null;
    const e = this.eye(k);
    return { red: e.red, armed: e.armed, idx: e.idx };
  }

  private tickKrakens(dt: number): void {
    const now = this.now;
    this.krakens = this.krakens.filter((k) => now < k.until);
    for (const k of this.krakens) {
      const e = this.eye(k);
      for (const t of this.targetsOf(k.owner)) {
        const last = k.last.get(t);
        k.last.set(t, { x: t.x, y: t.y });
        if (!e.armed || !last || !this.ownsBody(t)) continue;
        const speed = Math.hypot(t.x - last.x, t.y - last.y) / Math.max(dt, 0.001);
        if (speed < KRAKEN_MOVE_SPEED || speed > 2000) continue;
        if ((k.rearm.get(t) ?? 0) > now) continue;
        k.rearm.set(t, now + KRAKEN_REARM_MS);
        this.krakenStrike(k.owner, t, true);
      }
    }
    this.strikes = this.strikes.filter((s) => now - s.born < STRIKE_OUT_MS + STRIKE_HOLD_MS + STRIKE_BACK_MS && s.victim.active);
  }

  /** An arm comes off the nearest wall at `t`. `real`: this sim applies the damage. */
  private krakenStrike(owner: Owner, t: Fighter, real: boolean): void {
    const b = this.api.bounds;
    const dl = t.x - b.left, dr = b.right - t.x, dtp = t.y - b.top;
    let bx = b.left, by = t.y;
    if (dr < dl && dr < dtp) { bx = b.right; by = t.y; }
    else if (dtp < dl && dtp < dr) { bx = t.x; by = b.top; }
    this.strikes.push({ owner, bx, by, victim: t, born: this.now });
    this.api.scene.time.delayedCall(STRIKE_OUT_MS, () => {
      if (!this.alive(t)) return;
      if (real) this.selfHurt(owner, t, KRAKEN_DMG, bx, by);
      this.gfx(owner).splash(t.x, t.y, 30, DPT.kraken);
      this.sfx(owner, 'hit-heavy', t.x, 0.7, 0.6);
      if (t === this.api.player) this.api.scene.cameras.main.shake(160, 0.008);
    });
    if (real && t === this.api.player && owner === 'npc' && this.online) this.send('dpx-ks');
  }

  // ── Field objects: whirlpools, jellies, barbs, frost, chum arms ────────────

  private tickField(dt: number): void {
    const now = this.now;
    this.whirls = this.whirls.filter((w) => now < w.until);
    for (const w of this.whirls) {
      for (const t of this.targetsOf(w.owner)) {
        const d = Math.hypot(t.x - w.x, t.y - w.y);
        if (d > splashOf(this.fighter(w.owner), WHIRL_R) + this.bodyR(t) * 0.5) continue;
        this.addSlow(w.owner, t, WHIRL_SLOW, 150);
        if (this.ownsBody(t) && d > 6) {
          const pull = Math.min(d, WHIRL_PULL * dt);
          this.place(t, t.x - ((t.x - w.x) / d) * pull, t.y - ((t.y - w.y) / d) * pull);
        }
      }
    }

    this.jellies = this.jellies.filter((j) => now < j.until);
    for (const j of this.jellies) {
      if (j.travel < JELLY_TRAVEL) {
        const sp = Math.hypot(j.vx, j.vy);
        const k = 1 - j.travel / JELLY_TRAVEL;
        j.x += j.vx * dt * (0.3 + k); j.y += j.vy * dt * (0.3 + k);
        j.travel += sp * dt * (0.3 + k);
        const c = this.clamp(j.x, j.y, 20); j.x = c.x; j.y = c.y;
      }
      for (const t of this.targetsOf(j.owner)) {
        if (Math.hypot(t.x - j.x, t.y - j.y) > JELLY_R + this.bodyR(t)) continue;
        if ((this.jellyImmune.get(t) ?? 0) > now) continue;
        this.jellyImmune.set(t, now + JELLY_IMMUNE_MS);
        j.zapAt = now;
        this.hurt(j.owner, t, JELLY_DMG, j.x, j.y);
        this.stun(j.owner, t, JELLY_STUN_MS);
        this.fx.push({ kind: 'zap', x: j.x, y: j.y, ang: Math.atan2(t.y - j.y, t.x - j.x), born: now, ms: 260 });
        this.sfx(j.owner, 'status-shock', t.x, 1, 0.5);
      }
    }

    this.barbs = this.barbs.filter((b) => now < b.until);
    for (const b of this.barbs) {
      for (const t of this.targetsOf(b.owner)) {
        if (Math.hypot(t.x - b.x, t.y - b.y) > BARB_R + this.bodyR(t) * 0.7) continue;
        if ((b.rearm.get(t) ?? 0) > now) continue;
        b.rearm.set(t, now + BARB_REARM_MS);
        if (!this.simulates(b.owner)) continue;
        const p = this.poisons.get(t);
        this.poisons.set(t, { by: b.owner, until: now + Math.round(POISON_MS * t.statusDurMult), tick: p?.tick ?? 0 });
        this.addSlow(b.owner, t, BARB_SLOW, BARB_SLOW_MS);
        this.gfx(b.owner).bubbles(t.x, t.y, 4, 12, DPT.venom, 380, 9);
        this.sfx(b.owner, 'status-poison', t.x, 1, 0.4);
      }
    }
    for (const [t, p] of this.poisons) {
      if (!this.alive(t) || now >= p.until) { this.poisons.delete(t); continue; }
      p.tick += dt;
      if (p.tick >= 1) { p.tick -= 1; this.hurt(p.by, t, POISON_DPS, t.x, t.y, false, true); }
    }

    this.frosts = this.frosts.filter((fr) => now < fr.until);
    for (const fr of this.frosts) {
      for (const t of this.targetsOf(fr.owner)) {
        if (Math.hypot(t.x - fr.x, (t.y - fr.y) / 0.62) <= fr.r) this.addSlow(fr.owner, t, FROST_SLOW, 150);
      }
    }

    this.tickChum();
  }

  private chumBase(a: ChumArm): Pt {
    const f = this.fighter(a.owner);
    const face = f.facingAngle ?? 0;
    const off = (a.i - 1) * 0.55;
    const ang = face + Math.PI + off;
    return { x: f.x + Math.cos(ang) * 34, y: f.y + Math.sin(ang) * 30 };
  }

  private tickChum(): void {
    const now = this.now;
    this.chum = this.chum.filter((a) => now < a.until && (!a.spent || now < a.grabUntil + 300) && this.alive(this.fighter(a.owner)));
    for (const owner of BOTH) {
      const arms = this.chum.filter((a) => a.owner === owner);
      if (!arms.length) continue;
      const f = this.fighter(owner);
      const holding = arms.find((a) => a.grab && now < a.grabUntil);
      for (const a of arms) {
        if (a.grab && now >= a.grabUntil && !a.spent) { a.spent = true; a.grab = null; this.gfx(owner).bubbles(f.x, f.y, 6, 20, DPT.kraken, 420, 8); }
      }
      if (holding) {
        const v = holding.grab!;
        if (!this.alive(v)) { holding.grabUntil = now; continue; }
        if (this.ownsBody(v)) {
          const d = Math.hypot(v.x - f.x, v.y - f.y);
          if (d > CHUM_KEEP) {
            const k = CHUM_KEEP / d;
            this.place(v, f.x + (v.x - f.x) * k, f.y + (v.y - f.y) * k);
          }
        }
        continue;
      }
      const free = arms.find((a) => !a.spent && !a.grab);
      if (!free) continue;
      const tgt = this.nearest(this.targetsOf(owner), f.x, f.y, CHUM_REACH);
      if (!tgt) continue;
      free.grab = tgt;
      free.grabUntil = now + CHUM_HOLD_MS;
      this.gfx(owner).splash(tgt.x, tgt.y, 20, DPT.kraken);
      this.sfx(owner, 'whoosh', tgt.x, 0.7, 0.5);
    }
  }

  private applySlows(): void {
    for (const f of this.slowed) f.depthsSlowMult = 1;
    this.slowed.clear();
    const now = this.now;
    for (const [f, s] of this.slows) {
      if (now >= s.until || !f.active) { this.slows.delete(f); continue; }
      f.depthsSlowMult = Math.min(f.depthsSlowMult, s.mult);
      this.slowed.add(f);
    }
    for (const [f, until] of this.holds) if (now >= until) this.holds.delete(f);
  }

  // ── KitModule ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (f) {
        if (s.alphaOwned) f.setAlpha(1);
        if (s.forced) f.forceInvisible = false;
        if (s.barHidden && f.active && f.hp > 0) f.setHealthBarVisible(true);
      }
    }
    for (const f of this.slowed) f.depthsSlowMult = 1;
    this.sides = { player: makeSide(), npc: makeSide() };
    this.air.clear();
    this.bubbles = [];
    this.shots = [];
    this.stuck = [];
    this.swallows = [];
    this.whirls = [];
    this.jellies = [];
    this.jellyImmune.clear();
    this.barbs = [];
    this.frosts = [];
    this.chum = [];
    this.walls = [];
    this.strikes = [];
    this.krakens = [];
    this.poisons.clear();
    this.slows.clear();
    this.holds.clear();
    this.slowed.clear();
    this.fx = [];
    this.botEye = { phase: -1, stopAt: 0, fumble: false };
    this.t = 0;
    this.fxBy = { player: null, npc: null };
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.waterGfx, this.groundGfx, this.bodyGfx, this.airGfx, this.topGfx]) g?.destroy();
    this.waterGfx = this.groundGfx = this.bodyGfx = this.airGfx = this.topGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.waterGfx) this.waterGfx = scene.add.graphics().setDepth(0.6);
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(6.4);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(9.6);
    if (!this.topGfx) this.topGfx = scene.add.graphics().setDepth(15.5);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new DepthsAvatar(this.api.scene, this.col(owner));
  }

  private avatarOf(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }

  private updateAvatars(delta: number): void {
    if (this.isDepths('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isDepths('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isDepths('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isDepths('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    for (const owner of BOTH) {
      const av = this.avatarOf(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      const p = this.aimPoint(owner);
      av.setFacing(Math.atan2(p.y - f.y, p.x - f.x));
      if (av instanceof DepthsAvatar) {
        av.setFish(s.fish);
        const fi = s.fishing;
        av.setFishing(fi ? 1 - (fi.until - this.now) / this.fishMs(owner) : 0, fi?.wx ?? 0, fi?.wy ?? 0);
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : this.alive(f) ? f.alpha : 0);
    }
  }

  private idle(): boolean {
    if (BOTH.some((o) => this.isDepths(o)) || this.playerAvatar || this.npcAvatar) return false;
    return !(this.shots.length || this.stuck.length || this.swallows.length || this.whirls.length || this.jellies.length
      || this.barbs.length || this.frosts.length || this.chum.length || this.walls.length || this.krakens.length
      || this.strikes.length || this.bubbles.length || this.poisons.size || this.slows.size || this.slowed.size
      || this.air.size || this.fx.length);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.waterGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    for (const owner of BOTH) this.tickLure(owner, dt);
    this.tickDashes();
    this.tickBubbles();
    this.tickAir(dt);
    this.tickFishing();
    this.tickShots(dt);
    this.tickStuck();
    this.tickField(dt);
    this.tickWalls();
    this.tickKrakens(dt);
    this.tickBotEye();
    this.applySlows();
    this.holdBodies();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.statusTray();
    this.draw();
    this.updateAvatars(delta);
  }

  /** Stunned, swallowed or frozen under the eye: legs gone for bodies this sim moves. */
  private holdBodies(): void {
    const n = this.api.npc;
    if (n && !n.netGhost && !this.api.isInvasion && (this.held(n) || this.npcFrozenByEye() || this.isFishing('npc'))) {
      if (!this.side('npc').dash) (n.body as Body | null)?.setVelocity(0, 0);
    }
  }

  private statusTray(): void {
    const p = this.api.player;
    const a = p ? this.air.get(p) : undefined;
    const drowning = !!a && this.isDepths('npc');
    this.api.setStatusIndicator('depths-o2', drowning ? {
      name: a!.o2 <= 0 ? 'Drowning' : 'Oxygen', emoji: a!.o2 <= 0 ? '🫧' : '🤿', color: a!.o2 <= 0 ? DPT.blood : DPT.cyan,
      count: Math.round(a!.o2), suffix: '%', priority: 8,
      description: a!.o2 <= 0
        ? 'Out of air: you take more damage every second until you reach an air bubble.'
        : 'Your air runs out over time under water. Grab the air bubbles that surface round the arena to refill it.',
    } : null);
    this.api.setStatusIndicator('depths-algae', drowning && a!.algae > 0 ? {
      name: 'Algae', emoji: '🌿', color: DPT.algae, count: a!.algae, priority: 9,
      description: `${a!.algae} clump${a!.algae === 1 ? '' : 's'} of algae: your air drains ${Math.round(a!.algae * ALGAE_DRAIN * 100)}% faster. Keep moving to shake them off.`,
    } : null);
  }

  handleInput(time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    void time;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = () => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key) => Phaser.Input.Keyboard.JustDown(k);
    const s = this.side('player');
    if (pointer.leftButtonDown()) p.castAbility(DEPTHS_ID.click, ctx());
    if (just(this.api.eKey)) p.castAbility(DEPTHS_ID.e, ctx());
    if (just(this.api.rKey)) {
      // Recasts never go through castAbility: the cooldown was paid on the first press.
      if (s.fishing) this.cancelFishing('player', true);
      else if (s.fish) this.useFish('player', mouseX, mouseY);
      else p.castAbility(DEPTHS_ID.r, ctx());
    }
    if (just(this.api.fKey)) {
      if (!this.slamWall('player', Math.atan2(mouseY - p.y, mouseX - p.x))) p.castAbility(DEPTHS_ID.f, ctx());
    }
    if (just(this.api.qKey)) p.castAbility(DEPTHS_ID.q, ctx());
  }

  getPlayerSpeedMult(): number { return this.api.player?.depthsSlowMult ?? 1; }

  getNpcSpeedMult(): number {
    const n = this.api.npc;
    if (!n || this.api.isInvasion) return 1;
    return n.depthsSlowMult;
  }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    if (!p) return null;
    if (this.side('player').dash || this.held(p)) return { vx: 0, vy: 0 };
    return null;
  }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    return !!p && (!!this.side('player').dash || this.held(p));
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || n.netGhost || this.api.isInvasion) return false;
    return !!this.side('npc').dash || this.isFishing('npc') || this.npcFrozenByEye() || (this.holds.get(n) ?? 0) > this.now;
  }

  npcBlinded(): boolean {
    return this.isDepths('player') && !this.api.isInvasion && this.side('player').hidden > 0.95;
  }

  /** A bot short of air goes for the nearest bubble — real or the bait; it cannot tell. */
  npcObjective(): KitObjective | null {
    const n = this.api.npc;
    if (!n || n.netGhost || this.api.isInvasion || !this.isDepths('player')) return null;
    const a = this.air.get(n);
    if (!a || a.o2 > 45) return null;
    let best: Bubble | null = null;
    let bd = Infinity;
    for (const b of this.bubbles) {
      if (b.owner !== 'player') continue;
      const d = Math.hypot(b.x - n.x, b.y - n.y);
      if (d < bd) { bd = d; best = b; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  /** The bot under an enemy red eye: stops after its reaction time, unless it fumbles this one. */
  private tickBotEye(): void {
    const n = this.api.npc;
    if (!n || n.netGhost || this.api.isInvasion) return;
    const e = this.redFor('npc');
    if (!e || !e.red) { this.botEye.phase = -1; return; }
    if (this.botEye.phase !== e.idx) {
      const slack = this.api.npcSlack;
      this.botEye = {
        phase: e.idx,
        stopAt: this.now + 120 + slack * 900 + Math.random() * 120,
        fumble: Math.random() < slack * 0.6,
      };
    }
  }

  private npcFrozenByEye(): boolean {
    const e = this.redFor('npc');
    return !!e && e.red && this.botEye.phase === e.idx && !this.botEye.fumble && this.now >= this.botEye.stopAt;
  }

  getBarRatio(abilityId: string): number | null {
    if (!this.isDepths('player')) return null;
    const s = this.side('player');
    if (abilityId === DEPTHS_ID.r) {
      if (s.fishing) return 1 - (s.fishing.until - this.now) / this.fishMs('player');
      if (s.fish) return 1;
    }
    if (abilityId === DEPTHS_ID.f && this.slammable('player')) return 1;
    return null;
  }

  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) === f && this.cancelFishing(owner, true)) return ['Angler'];
    }
    return [];
  }

  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    const hit = (px: number, py: number, owner: Owner): boolean => {
      if (owner === exceptOwner || Math.hypot(px - x, py - y) > radius) return false;
      report?.(px, py);
      n++;
      return true;
    };
    this.jellies = this.jellies.filter((j) => !hit(j.x, j.y, j.owner));
    this.chum = this.chum.filter((a) => { const p = this.chumBase(a); return !hit(p.x, p.y, a.owner); });
    for (const w of this.walls) w.tents = w.tents.filter((t) => !hit(t.x, t.y, w.owner));
    return n;
  }

  /** Online pseudo-casts, all `dpx-`. Coordinates arrive in the sender's frame (mirrored here). */
  replayNet(id: string): boolean {
    if (!id.startsWith('dpx-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const me = this.api.player;
    switch (head) {
      case 'dpx-hd': this.side('npc').hidden = Phaser.Math.Clamp(n(0) / 10, 0, 1); break;
      case 'dpx-bb': this.addBubble('npc', this.mx(n(1)), n(2), n(3) === 1, n(4) || BUBBLE_LIFE_MS, n(0)); break;
      case 'dpx-bx': this.removeBubble('npc', n(0), false); break;
      case 'dpx-bp': {
        // The victim took one of ours.
        const b = this.removeBubble('player', n(0), false);
        if (b?.fake && this.alive(this.api.npc)) this.lureStrike('player', this.api.npc);
        break;
      }
      case 'dpx-o2': {
        const nn = this.api.npc;
        if (nn) { const a = this.airOf(nn, 'player'); a.o2 = Phaser.Math.Clamp(n(0), 0, O2_MAX); a.algae = n(1); }
        break;
      }
      case 'dpx-ah': if (me) { const a = this.airOf(me, 'npc'); a.algae = Math.min(this.algaeMax('npc'), a.algae + Math.max(1, n(0))); } break;
      case 'dpx-fc': if ((FISH_KINDS as string[]).includes(rest[0])) this.land('npc', rest[0] as FishKind); break;
      case 'dpx-fx': this.cancelFishing('npc', false); break;
      case 'dpx-fu': {
        const kind = rest[0] as FishKind;
        if (!(FISH_KINDS as string[]).includes(kind)) break;
        this.side('npc').fish = kind;
        this.useFish('npc', this.mx(n(1)), n(2), { x: this.mx(n(3)), y: n(4) });
        break;
      }
      case 'dpx-sl': this.slamWall('npc', this.ma(n(0))); break;
      case 'dpx-ls':
        this.slashFx('npc', this.mx(n(0)), n(1), this.ma(n(2)));
        if (me && this.focus('npc', 'bait')) this.lodge('npc', me, this.ma(n(2)));
        break;
      case 'dpx-ks': { const nn = this.api.npc; if (nn) this.krakenStrike('player', nn, false); break; }
    }
    return true;
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const wg = this.waterGfx, gg = this.groundGfx, bg = this.bodyGfx, ag = this.airGfx, tg = this.topGfx;
    if (!wg || !gg || !bg || !ag || !tg) return;
    wg.clear(); gg.clear(); bg.clear(); ag.clear(); tg.clear();
    const now = this.now;
    const t = this.t;
    const b = this.api.bounds;
    const anyDepths = BOTH.some((o) => this.isDepths(o));
    if (anyDepths) underwater(wg, (c) => c, b.left, b.top, b.width, b.height, t, 1);

    // Ground: whirlpools, frost, barbs, tentacle holes.
    for (const w of this.whirls) {
      const life = Math.min(1, (now - w.born) / 300, (w.until - now) / 400);
      whirlpool(gg, this.col(w.owner), w.x, w.y, splashOf(this.fighter(w.owner), WHIRL_R), t, Math.max(0, life));
    }
    for (const fr of this.frosts) {
      const life = Math.min(1, (now - fr.born) / 200, (fr.until - now) / 600);
      frostPatch(gg, this.col(fr.owner), fr.x, fr.y, fr.r, t, Math.max(0, life) * 0.9, fr.seed);
    }
    for (const br of this.barbs) {
      const life = Math.min(1, (br.until - now) / 600);
      poisonBarb(gg, this.col(br.owner), br.x, br.y, br.ang, 22, Math.max(0, life), t * 3 + br.x);
    }

    // Bubbles (real and fake, drawn identically).
    for (const bu of this.bubbles) {
      const life = Math.min(1, (now - bu.born) / 300, (bu.until - now) / 500);
      o2Bubble(ag, this.col(bu.owner), bu.x, bu.y, BUBBLE_R, t, Math.max(0, life), bu.seed);
    }

    // Wall tentacles.
    for (const w of this.walls) {
      const tint = this.col(w.owner);
      let slam = 0;
      if (w.slamAt) {
        const into = now - w.slamAt;
        slam = into < 0 ? -0.25 * Math.min(1, (into + SLAM_WINDUP_MS) / SLAM_WINDUP_MS) : Math.min(1, into / SLAM_FALL_MS);
      }
      const fade = w.slamAt ? Math.max(0, 1 - Math.max(0, now - w.slamAt - SLAM_FALL_MS) / 380) : Math.min(1, (w.until - now) / 400);
      for (const tn of w.tents) {
        const grow = Math.min(1, (now - tn.born) / 160);
        floorTentacle(bg, tint, tn.x, tn.y + 8, WALL_TENT_H, t, fade, tn.phase, Math.max(0, slam), w.slamAng, grow, 12);
        if (slam < 0) floorTentacle(bg, tint, tn.x, tn.y + 8, WALL_TENT_H * (1 - slam * 0.4), t, 0, tn.phase);
      }
    }

    // Chum arms, peering out from behind their owner.
    for (const a of this.chum) {
      const base = this.chumBase(a);
      const tint = this.col(a.owner);
      const life = Math.min(1, (a.until - now) / 400);
      if (a.grab && now < a.grabUntil && this.alive(a.grab)) {
        krakenArm(bg, tint, base.x, base.y, a.grab.x, a.grab.y, t, 1, 10, a.i, true);
      } else if (!a.spent) {
        floorTentacle(bg, tint, base.x, base.y + 6, 34, t, life, a.i * 2.1, 0, 0, 1, 8);
      }
    }

    // Jellies.
    for (const j of this.jellies) {
      const life = Math.min(1, (j.until - now) / 600);
      const charged = Math.max(0, 1 - (now - j.zapAt) / 300);
      jellyfish(ag, this.col(j.owner), j.x, j.y, 14, t, Math.max(0, life), j.seed, charged);
    }

    // Shots.
    for (const s of this.shots) {
      const tint = this.col(s.owner);
      const ang = Math.atan2(s.vy, s.vx);
      if (s.kind === 'algae') algaeBullet(ag, tint, s.x, s.y, ang, ALGAE_SIZE, t, 1, s.seed);
      else if (s.kind === 'tooth') sharkTooth(ag, tint, s.x, s.y, ang, TOOTH_LEN, 1, t);
      else if (s.kind === 'catfish') fishBody(ag, tint, s.x, s.y, ang, 46, DPT.cat, 1, FISH_PROFILE.catfish, t * 14);
      else fishBody(ag, tint, s.x, s.y, ang, 34, DPT.ice, 1, FISH_PROFILE.icefish, t * 14);
    }

    // Teeth lodged in people; catfish with people in their mouths.
    for (const k of this.stuck) {
      const v = k.victim;
      const r = this.bodyR(v);
      sharkTooth(ag, this.col(k.owner), v.x - Math.cos(k.ang) * r * 0.4, v.y - Math.sin(k.ang) * r * 0.4, k.ang, TOOTH_LEN, 1, t, 1);
    }
    for (const w of this.swallows) {
      const v = w.victim;
      const gulp = Math.sin((now - w.born) / 120) * 0.04;
      fishBody(ag, this.col(w.owner), v.x - Math.cos(w.ang) * 6, v.y - Math.sin(w.ang) * 6, w.ang + gulp, 78, DPT.cat, 0.95, FISH_PROFILE.catfish, t * 4);
    }

    // Algae on people, and oxygen tanks over the ones who are drowning.
    for (const [f, a] of this.air) {
      if (!this.alive(f)) continue;
      const tint = this.col(a.by);
      if (a.algae > 0) algaeCling(bg, tint, f.x, f.y, a.algae, this.bodyR(f), t, Math.max(0.35, f.alpha));
      // Your own tank always; theirs only while it is not full (it is your read on them).
      if (f === this.api.player || a.o2 < O2_MAX - 0.5) {
        oxygenBar(ag, tint, f.x, f.y - this.bodyR(f) - 44, 46, a.o2 / O2_MAX, t, 0.95);
      }
    }

    // Kraken strikes and zaps.
    for (const s of this.strikes) {
      const e = now - s.born;
      let k = 1;
      if (e < STRIKE_OUT_MS) k = e / STRIKE_OUT_MS;
      else if (e > STRIKE_OUT_MS + STRIKE_HOLD_MS) k = 1 - (e - STRIKE_OUT_MS - STRIKE_HOLD_MS) / STRIKE_BACK_MS;
      const v = s.victim;
      krakenArm(tg, this.col(s.owner), s.bx, s.by, s.bx + (v.x - s.bx) * k, s.by + (v.y - s.by) * k, t, 1, 18, s.bx * 0.01, false);
    }
    for (const e of this.fx) {
      if (e.kind !== 'zap') continue;
      const k = 1 - (now - e.born) / e.ms;
      ag.lineStyle(2, DPT.spark, k);
      let px = e.x, py = e.y;
      for (let i = 1; i <= 5; i++) {
        const nx = e.x + Math.cos(e.ang) * i * 9 + (Math.random() - 0.5) * 10;
        const ny = e.y + Math.sin(e.ang) * i * 9 + (Math.random() - 0.5) * 10;
        ag.lineBetween(px, py, nx, ny);
        px = nx; py = ny;
      }
    }

    // The kraken: beam under everything, arms round the walls, the mantle and eye on top.
    for (const k of this.krakens) this.drawKraken(wg, tg, k);
  }

  private drawKraken(beamG: Phaser.GameObjects.Graphics, g: Phaser.GameObjects.Graphics, k: Kraken): void {
    const now = this.now;
    const b = this.api.bounds;
    const tint = this.col(k.owner);
    const rise = Math.min(1, (now - k.born) / 600);
    const sink = Math.min(1, (k.until - now) / 500);
    const show = Math.max(0, Math.min(rise, sink));
    const e = this.eye(k);
    const col = e.red ? DPT.eyeRed : DPT.eyeGreen;
    // A blink across every colour change.
    const edge = Math.min(e.into, e.left);
    const blink = edge < 90 ? 1 - edge / 90 : 0;
    const warn = e.red ? Math.min(1, e.into / EYE_WARN_MS) : 0;
    const r = 78;
    const cx = b.centerX;
    const cy = b.top - r * 0.55 + r * 0.75 * show;
    eyeBeam(beamG, (c) => c, cx, cy + r * 0.2, b.height * 1.25, 0.62, col, this.t, show * (e.red && !e.armed ? 0.6 + 0.4 * Math.sin(this.t * 30) : 1),
      Math.sin(this.t * 0.7) * 0.15);
    // Arms along the left, top and right walls.
    const th = 16 * show;
    if (th > 1) {
      borderTentacle(g, tint, b.left + 6, b.top + 20, b.left + 6, b.bottom - 10, 1, 0, this.t, show, th, 0);
      borderTentacle(g, tint, b.right - 6, b.top + 20, b.right - 6, b.bottom - 10, -1, 0, this.t, show, th, 1.7);
      borderTentacle(g, tint, b.left + 20, b.top + 6, cx - r * 1.2, b.top + 6, 0, 1, this.t, show, th, 3.1);
      borderTentacle(g, tint, b.right - 20, b.top + 6, cx + r * 1.2, b.top + 6, 0, 1, this.t, show, th, 4.4);
    }
    // Red and green mean stop and go, so a focus's one hue must not reach the eye.
    const plain = this.focus(k.owner, 'redtide') || this.focus(k.owner, 'trawler') || this.focus(k.owner, 'bait');
    krakenGiant(g, plain ? (c) => (c === col ? c : tint(c)) : tint, cx, cy, r, this.t, show, col, blink, warn);
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every geometry check kit-side:
  //   Eutrophication → Drown / Catfish: algae on the target makes its air drain faster and the
  //     catfish hold longer — a held catfish waits for 3+ clumps (or a closing target).
  //   Angler whirlpool → Sawtooth / Icefish: a target in our whirlpool, or with a tooth already
  //     in it, is slowed — the tooth and the icefish are thrown dead on rather than led.
  //   Tentacle Thrash → slam: once 3+ tentacles' slam lines cover the target, recast.
  //   Lure → strike: with nothing urgent to press and the target far off, the bot stands still
  //     and lets the water take it; the bait then does the work.
  //   Kraken → the red eye: cast when the target is in the open, then keep pressing it while it
  //     stands still (a target frozen under the eye is an easy tooth).

  /** The target is slowed by something of ours (whirlpool, tooth, frost): aim straight. Side-effect free. */
  npcTargetPinned(target: Fighter): boolean {
    if (this.stuck.some((k) => k.owner === 'npc' && k.victim === target)) return true;
    if (this.held(target)) return true;
    return this.whirls.some((w) => w.owner === 'npc' && Math.hypot(target.x - w.x, target.y - w.y) < splashOf(this.api.npc, WHIRL_R));
  }

  /** How many tentacles of our wall would hit the target if it slammed toward it now. */
  npcSlamHits(target: Fighter): number {
    const w = this.slammable('npc');
    if (!w) return 0;
    let n = 0;
    for (const tn of w.tents) {
      const a = Math.atan2(target.y - w.sy, target.x - w.sx);
      const ex = tn.x + Math.cos(a) * SLAM_LEN, ey = tn.y + Math.sin(a) * SLAM_LEN;
      if (this.segDist(tn.x, tn.y, ex, ey, target.x, target.y) <= SLAM_HIT_R + this.bodyR(target) * 0.6) n++;
    }
    return n;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    const ready = (id: string): boolean => b.self.getCooldownRatio(id) >= 1;
    if (s.fishing || s.dash) return null;
    const pinned = this.npcTargetPinned(tgt);
    const lead = (speed: number): Pt => {
      if (pinned) return { x: tgt.x, y: tgt.y };
      const body = tgt.body as Body | null;
      const k = b.dist / speed;
      return { x: b.aimX + (body?.velocity.x ?? 0) * k * 0.7, y: b.aimY + (body?.velocity.y ?? 0) * k * 0.7 };
    };

    // A catch in the mouth: use it when it is worth it, or before it goes stale.
    if (s.fish && this.now - s.fishUsedAt > TRAWL_GAP_MS) {
      const stale = this.now - s.fishAt > 5000;
      const algae = this.algaeOf(tgt);
      let use: Pt | null = null;
      switch (s.fish) {
        case 'catfish': if ((algae >= 3 && b.dist < 560) || b.dist < 260 || stale) use = lead(CAT_SPEED); break;
        case 'jellyfish': if (b.dist < 320 || stale) use = { x: tgt.x, y: tgt.y }; break;
        case 'lionfish':
          if (b.hpRatio < 0.4 && b.dist < 200) use = { x: b.self.x * 2 - tgt.x, y: b.self.y * 2 - tgt.y };
          else if ((b.dist > 120 && b.dist < 330) || stale) use = { x: tgt.x, y: tgt.y };
          break;
        case 'icefish': if (b.dist < 560 || stale) use = lead(ICE_SPEED); break;
        case 'chum': if (b.dist < CHUM_REACH * 0.9 || stale) use = { x: tgt.x, y: tgt.y }; break;
      }
      if (use) { this.useFish('npc', use.x, use.y); return null; }
    }

    if (this.npcSlamHits(tgt) >= 3) {
      this.slamWall('npc', Math.atan2(tgt.y - b.self.y, tgt.x - b.self.x));
      return null;
    }

    // Live Bait: a target short of air has to come for a bubble, so let the water take us.
    if (this.focus('npc', 'bait') && this.o2Of(tgt) < 0.5 && b.dist > 220 && b.hpRatio > 0.35) { b.stop(); return null; }

    if (!b.skipSpecials) {
      if (ready(DEPTHS_ID.q) && b.dist < 700 && b.hpRatio > 0.2) { const c = cast(DEPTHS_ID.q); if (c) return c; }
      if (ready(DEPTHS_ID.e) && b.dist < TOOTH_RANGE * 0.9) {
        const p = lead(TOOTH_SPEED);
        const c = cast(DEPTHS_ID.e, p.x, p.y); if (c) return c;
      }
      if (ready(DEPTHS_ID.f) && b.dist < 360 && !this.slammable('npc')) { const c = cast(DEPTHS_ID.f, tgt.x, tgt.y); if (c) return c; }
      // Fishing wants a quiet moment: far enough off that standing still for 3s is safe.
      if (ready(DEPTHS_ID.r) && !s.fish && b.dist > 260 && b.dist < 600) { const c = cast(DEPTHS_ID.r, tgt.x, tgt.y); if (c) return c; }
    }

    if (ready(DEPTHS_ID.click) && b.dist < ALGAE_RANGE) return cast(DEPTHS_ID.click, b.aimX, b.aimY);

    // Nothing to press and the target far off: hold still and let the water take you.
    if (b.dist > 380 && b.hpRatio > 0.35) b.stop();
    return null;
  }
}
