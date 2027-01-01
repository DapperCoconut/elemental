import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  GasAvatar, GasColorFn,
  drawBlast, drawCloud, drawGasBar, drawGasPip, drawGhoul, drawHaze, drawMatch,
} from './GasVisuals';
import { GasDoomsday } from './GasDoomsday';
import { drawDoomsday, drawFissure, fissureSpine } from './GasDoomsdayVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const GAS_ELEMENT_ID = 'gas';
export const GAS_ID = {
  match: 'gas-match',
  ghouls: 'gas-ghouls',
  push: 'gas-push',
  release: 'gas-release',
};

// ── The gas bar (passive) ─────────────────────────────────────────────────────
const GAS_MAX = 100;
const REGEN_PER_S = 6;
/** Taking this much damage inside the window sets off a surge: the bar refills much faster for a while. */
const SURGE_WINDOW_MS = 2500;
const SURGE_DAMAGE = 25;
const SURGE_MS = 3500;
const SURGE_REGEN_MULT = 3;

// Focuses
/** Wildcat: chains reach further and climb higher, from a weaker start. */
const WILDCAT_LINK_PX = 60;
const WILDCAT_LINK_BONUS = 0.3;
const WILDCAT_BONUS_MAX = 3;
const WILDCAT_CAP = 150;
const WILDCAT_FIRST = 0.6;
const WILDCAT_GHOUL_COST = 40;
/** Poltergeist: five ghouls that bite and come round again. */
const POLTER_FAN = [-0.9, -0.45, 0, 0.45, 0.9];
const POLTER_BITE = 6;
const POLTER_FLY_ON_MS = 260;
const POLTER_TURN = 9;
const POLTER_BLAST = 0.7;
const POLTER_DRAIN = 2;
/** Exhaust: a faster, thriftier Full of Gas with a trail worth lighting. */
const EXHAUST_SPEED = 1.55;
const EXHAUST_DRAIN = 0.5;
const EXHAUST_TRAIL_MS = 180;
const EXHAUST_TRAIL_R = 39;
const EXHAUST_MIN_MS = 2000;
const EXHAUST_BIG_R = 75;
const EXHAUST_RELEASE = 0.5;

// ── Clouds ────────────────────────────────────────────────────────────────────
const CLOUD_MS = 9000;
const CLOUD_FADE_MS = 1500;
const CLOUD_R_MAX = 125;
const MAX_CLOUDS = 64;
/** A new cloud whose centre lands this deep inside one of yours swells that cloud instead. */
const MERGE_DEPTH = 0.6;
/** Standing in enemy gas this long fogs your screen. Leaving drains it back at EXPOSURE_DECAY×. */
const EXPOSURE_MS = 1200;
const EXPOSURE_DECAY = 0.6;
const HAZE_MS = 2500;
/** A husk breathing it (husks have no screen): its shots go this many degrees wider. */
const HUSK_HAZE_DEG = 10;

// ── Chain Reaction (Click) ────────────────────────────────────────────────────
const MATCH_RANGE = 420;
const MATCH_MIN_MS = 450;
const MATCH_MS_PER_PX = 0.75;
/** A match landing within this of a cloud's edge lights it. */
const MATCH_REACH = 10;
const EMBER_MS = 450;
/** Each link of a chain waits this long after the last cloud blew. */
const LINK_MS = 110;
/** Damage of one cloud: 4 + 20×(r/60)^1.8, ×(1 + 0.15 per link deep, up to ×2.5). */
const BLAST_BASE = 4;
const BLAST_SCALE = 20;
const BLAST_EXP = 1.8;
const LINK_BONUS = 0.15;
const LINK_BONUS_MAX = 1.5;
/** However long the chain, one body takes no more than this from it. */
const CHAIN_CAP = 110;
const BLAST_FX_MS = 650;

// ── Gas Ghouls (E) ────────────────────────────────────────────────────────────
const GHOUL_COST = 25;
const GHOUL_SPEED = 320;
const GHOUL_TURN = 4.2;
const GHOUL_LIFE_MS = 1700;
const GHOUL_FAN = [-0.55, 0, 0.55];
const GHOUL_PUFF_EVERY = 55;
const GHOUL_PUFF_R = 22;
const GHOUL_BURST_R = 48;
const GHOUL_HIT_R = 42;
const GHOUL_PUSH_PX = 70;
const GHOUL_PUSH_MS = 220;

// ── Full of Gas (R) ───────────────────────────────────────────────────────────
const PUSH_DRAIN_PER_S = 8;
const PUSH_MIN_GAS = 5;
const PUSH_SPEED = 1.33;
const PUSH_TRAIL_MS = 300;
const PUSH_TRAIL_IDLE_MS = 650;
const PUSH_TRAIL_R = 26;

// ── Rapid Release (Q) ─────────────────────────────────────────────────────────
const RELEASE_MIN_CLOUDS = 10;
/** One more cloud per this much gas let out. */
const RELEASE_GAS_PER_CLOUD = 4;
/** The barrage is all small clouds, never touching: a blast from one can't reach the next. */
const RELEASE_R_MIN = 22;
const RELEASE_R_SPAN = 6;
/**
 * Centre-to-centre gap between barrage clouds. Two clouds link when they are within
 * blastR (r×1.1+8) + 0.6r of each other — ~56px at the largest size — so 80 leaves daylight.
 * Barrage clouds don't drift either, so the gaps stay open: joining them is the player's job.
 */
const RELEASE_GAP = 80;
const RELEASE_TRIES = 30;
const RELEASE_SPREAD_MS = 1400;
const RELEASE_FLIGHT_MS = 520;
const RELEASE_NEAR_FOE = 0.35;
const RELEASE_LID_MS = 2200;

// ── Doomsday (Q upgrade) ──────────────────────────────────────────────────────
const FISSURE_MS = 12000;
const FISSURE_OPEN_MS = 400;
const FISSURE_LEN = 150;
/** How far in front of the caster its middle opens. */
const FISSURE_AHEAD = 95;
/** A match landing this close to the crack falls in. */
const FISSURE_REACH = 20;
const DOOMSDAY_R = 230;
/** Full damage inside the first third of the blast, falling to the edge value at its rim. */
const DOOMSDAY_DMG = 80;
const DOOMSDAY_EDGE_DMG = 40;
const DOOMSDAY_FX_MS = 1100;

const GAS_SYNC_MS = 500;

interface Cloud {
  owner: Owner;
  x: number;
  y: number;
  r: number;
  born: number;
  until: number;
  seed: number;
  vx: number;
  vy: number;
  /** When it blows (0 = not lit). */
  fuseAt: number;
  litAt: number;
  depth: number;
  chain: Chain | null;
}

interface Chain { owner: Owner; dealt: Map<Fighter, number> }

interface Match { owner: Owner; sx: number; sy: number; tx: number; ty: number; born: number; ms: number; h: number }

interface Ghoul {
  x: number; y: number; ang: number; tx: number; ty: number; born: number; seed: number; sincePuff: number;
  /** Poltergeist: who it has bitten once, and when. */
  prey: Fighter | null; bitAt: number;
}

interface Glob { sx: number; sy: number; tx: number; ty: number; r: number; at: number; seed: number }

/** The crack a Doomsday release opens. */
interface Fissure { x: number; y: number; ang: number; seed: number; born: number; until: number; spine: { x: number; y: number }[] }

interface Fx { kind: 'blast' | 'ember' | 'fizzle' | 'doom'; x: number; y: number; r: number; born: number; seed: number }

interface Push { f: Fighter; dx: number; dy: number; born: number; ms: number; done: number }

interface Side {
  gas: number;
  pushing: boolean;
  pushAt: number;
  trailAt: number;
  hits: { at: number; amount: number }[];
  surgeUntil: number;
  matches: Match[];
  ghouls: Ghoul[];
  globs: Glob[];
  fissure: Fissure | null;
  fx: Fx[];
  /** Enemy body → ms spent in this side's gas. */
  exposure: Map<Fighter, number>;
  lidUntil: number;
  emptyFlash: number;
  hooked: Fighter | null;
  onHurt: ((amount: number) => void) | null;
  syncAt: number;
  syncedGas: number;
}

const makeSide = (): Side => ({
  gas: GAS_MAX, pushing: false, pushAt: 0, trailAt: 0, hits: [], surgeUntil: 0,
  matches: [], ghouls: [], globs: [], fissure: null, fx: [], exposure: new Map(), lidUntil: 0, emptyFlash: 0,
  hooked: null, onHurt: null, syncAt: 0, syncedGas: -1,
});

/** A small seeded generator, so both machines scatter a Rapid Release the same way. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The extra the kit takes from the arena: where the gas bar sits, under the top health bar. */
export interface GasExtras {
  stripTop: () => number;
  /** Doomsday may break this floor: a plain arena, not one with a map or a boss built into it. */
  floorBreaks: () => boolean;
  playerDodging: () => boolean;
  /** Bodies on the floor besides the two duellists and the player's enemies (a 2V2 ally). */
  others: () => Fighter[];
}

/**
 * Gas — a body of glass and steel full of gas. See `src/elements/gas.ts` for the keys.
 *
 * - **Gas bar** (passive) — a glass tube under the top health bar. Ghouls and Full of Gas spend it,
 *   Rapid Release lets all of it out. It refills on its own, and three times as fast for a while
 *   after a beating (25 damage inside 2.5s).
 * - **Gas** — every cloud belongs to its side. An enemy standing in it for 1.2s has their screen
 *   fogged (`Fighter.gasHazeUntil`, mirrored online as `gas-haze`) and their aim knocked slightly off
 *   (`ArenaScene.scatterAim`). Husks have no screen: theirs is a wider aim (`aimOffsetBonusDeg`).
 *   A cloud laid inside one of yours swells it instead of stacking a second one.
 * - **Chain Reaction** — a lit match flicked up in an arc. Where it lands it lights every cloud it
 *   touches, and each one that blows lights the clouds its blast reaches. Big clouds hit far harder
 *   than small ones and every link deeper hits harder still (capped per body per chain).
 * - **Gas Ghouls** — three wisps that curve in on the cursor, laying a trail of puffs and bursting into a
 *   cloud. No damage: a body they touch is fogged at once and shoved back.
 * - **Full of Gas** — a toggle: 33% faster, small clouds left behind, the bar drains.
 * - **Rapid Release** — the lid comes off and everything held comes out as a barrage of clouds all
 *   over the arena: lots of small clouds (10, plus one per 4 gas), a third of them round the enemy,
 *   spaced so none link up and never merging or drifting. Joining them takes the other abilities.
 * - **Doomsday** (Q upgrade) — the release also cracks the floor open ahead of the caster. A match in the
 *   crack blows it up and breaks the arena for the rest of the match (`GasDoomsday.ts`).
 *
 * Online the owner's sim decides every blast, haze and shove. `gsx-q:seed:n[:x:y:ang]` scatters the barrage the
 * same way on the other machine (and opens the fissure), `gsx-d` sets it off, `gsx-kb:ang:px` shoves the victim (their machine owns their body),
 * `gsx-g:n` keeps the other side's gauge honest, `gsx-r:0` turns Full of Gas off when the gas runs out.
 */
export class GasKit implements KitModule {
  readonly id = GAS_ELEMENT_ID;
  private api: KitArenaApi & GasExtras;
  private readonly pcol: GasColorFn;
  private readonly ncol: GasColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private cloudGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private hazeGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private clouds: Cloud[] = [];
  private pushes: Push[] = [];
  private hazeShown = 0;
  private t = 0;
  private readonly doomsday: GasDoomsday;

  constructor(api: KitArenaApi & GasExtras) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
    const kit = this;
    this.doomsday = new GasDoomsday({
      get scene() { return api.scene; },
      get now() { return kit.now; },
      get player() { return api.player; },
      get dodging() { return api.playerDodging(); },
      // Stone lives side-on: it stands on the arena's bottom wall, not on the floor.
      bodies: () => [...new Set([api.player, api.npc, ...api.enemies, ...api.others()])].filter((f) => !!f?.active
        && !(f === api.player && api.elementId === 'stone') && !(f === api.npc && api.npcElementId === 'stone')),
      speedMultOf: (f) => api.speedMultOf(f),
      hopped: (f) => Sfx.playAt('dash', f.x, { rate: 1.2, volume: 0.35 }),
    }, this.pcol);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): GasColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): boolean { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'wildcat' | 'poltergeist' | 'exhaust'): boolean {
    return this.api.hasFocus(owner, `gas-${name}`);
  }
  private ghoulCost(owner: Owner): number { return this.focus(owner, 'wildcat') ? WILDCAT_GHOUL_COST : GHOUL_COST; }
  private chainCap(owner: Owner): number { return this.focus(owner, 'wildcat') ? WILDCAT_CAP : CHAIN_CAP; }
  private pushSpeed(owner: Owner): number { return this.focus(owner, 'exhaust') ? EXHAUST_SPEED : PUSH_SPEED; }
  private drain(owner: Owner): number {
    return PUSH_DRAIN_PER_S * (this.focus(owner, 'exhaust') ? EXHAUST_DRAIN : this.focus(owner, 'poltergeist') ? POLTER_DRAIN : 1);
  }

  private isGas(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === GAS_ELEMENT_ID : this.api.npcElementId === GAS_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent or co-op ally is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private clampIn(x: number, y: number, pad: number): { x: number; y: number } {
    const b = this.api.bounds;
    return this.doomsday.clamp(Phaser.Math.Clamp(x, b.left + pad, b.right - pad), Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad));
  }

  /** Online each player sees the arena flipped left to right: their x, as we see it. */
  private mirrorX(x: number): number { return this.api.isInvasion ? x : this.api.width - x; }

  private puffAvatar(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof GasAvatar) av.puff = 1;
  }

  /** Gas held, 0…100. */
  gasOf(owner: Owner): number { return this.side(owner).gas; }
  isPushing(owner: Owner): boolean { return this.side(owner).pushing; }

  private spend(owner: Owner, amount: number): void {
    if (!this.simulates(owner)) return;
    const s = this.side(owner);
    s.gas = Math.max(0, s.gas - amount);
  }

  // ── Clouds ─────────────────────────────────────────────────────────────────

  /**
   * Lay a cloud; one landing deep inside a cloud of yours swells that one instead. `loose` (the
   * Rapid Release barrage) never merges and never drifts, so it stays a field of separate puffs.
   */
  private addCloud(owner: Owner, x: number, y: number, r: number, ms = CLOUD_MS, loose = false): void {
    const p = this.clampIn(x, y, 8);
    const now = this.now;
    for (const c of loose ? [] : this.clouds) {
      if (c.owner !== owner || c.fuseAt) continue;
      if (Math.hypot(c.x - p.x, c.y - p.y) > c.r * MERGE_DEPTH) continue;
      // Areas add: two clouds of 40 make one of ~57.
      c.r = Math.min(CLOUD_R_MAX, Math.sqrt(c.r * c.r + r * r * 0.7));
      c.until = Math.max(c.until, now + ms);
      return;
    }
    const mine = this.clouds.filter((c) => c.owner === owner && !c.fuseAt);
    if (mine.length >= MAX_CLOUDS) this.clouds.splice(this.clouds.indexOf(mine[0]), 1);
    const drift = Math.random() * Math.PI * 2;
    // Exhaust's trail has to stay linked, so it does not drift apart.
    const sp = loose || this.focus(owner, 'exhaust') ? 0 : 4;
    this.clouds.push({
      owner, x: p.x, y: p.y, r, born: now, until: now + ms, seed: Math.random() * 10,
      vx: Math.cos(drift) * sp, vy: Math.sin(drift) * sp, fuseAt: 0, litAt: 0, depth: 0, chain: null,
    });
  }

  private cloudFade(c: Cloud): number {
    const now = this.now;
    const fin = Math.min(1, (now - c.born) / 250);
    const fout = Math.min(1, (c.until - now) / CLOUD_FADE_MS);
    return Math.max(0, Math.min(fin, fout));
  }

  /** Whether `f` stands in one of `owner`'s clouds. */
  private inGas(owner: Owner, f: Fighter): boolean {
    for (const c of this.clouds) {
      if (c.owner !== owner || c.fuseAt || this.cloudFade(c) < 0.35) continue;
      if (Math.hypot(c.x - f.x, c.y - f.y) < this.cloudR(c) * 0.85 + this.bodyR(f) * 0.3) return true;
    }
    return false;
  }

  /** Fog a body: a player's screen (and a slight wobble on every cast), a husk's aim. */
  private haze(owner: Owner, t: Fighter, ms: number): void {
    if (!this.simulates(owner) || !this.alive(t)) return;
    if (t !== this.api.player && t !== this.api.npc) {
      t.aimOffsetBonusDeg = Math.max(this.now < t.aimOffsetBonusUntil ? t.aimOffsetBonusDeg : 0, HUSK_HAZE_DEG);
      t.aimOffsetBonusUntil = Math.max(t.aimOffsetBonusUntil, this.now + ms);
      return;
    }
    // The npc's replica online carries it back to them through the status mirror.
    t.gasHazeUntil = Math.max(t.gasHazeUntil, Date.now() + ms);
  }

  private tickClouds(dt: number): void {
    const now = this.now;
    for (const c of this.clouds) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
    }
    // Lit clouds blow when their fuse runs out (a blast can light more, so walk a copy).
    for (const c of [...this.clouds]) {
      if (c.fuseAt && now >= c.fuseAt && this.clouds.includes(c)) this.blow(c);
    }
    this.clouds = this.clouds.filter((c) => c.fuseAt || now < c.until);
  }

  private tickExposure(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!this.simulates(owner)) { s.exposure.clear(); return; }
    const ms = dt * 1000;
    const targets = this.targetsOf(owner);
    for (const f of [...s.exposure.keys()]) if (!targets.includes(f)) s.exposure.delete(f);
    for (const f of targets) {
      let e = s.exposure.get(f) ?? 0;
      if (this.inGas(owner, f)) {
        e = Math.min(EXPOSURE_MS * 1.5, e + ms);
        if (e >= EXPOSURE_MS) this.haze(owner, f, HAZE_MS);
      } else {
        e = Math.max(0, e - ms * EXPOSURE_DECAY);
      }
      if (e > 0) s.exposure.set(f, e); else s.exposure.delete(f);
    }
  }

  // ── Chain Reaction ─────────────────────────────────────────────────────────

  private blastDamage(c: Cloud): number {
    const size = BLAST_BASE + BLAST_SCALE * Math.pow(c.r / 60, BLAST_EXP);
    if (this.focus(c.owner, 'wildcat')) return size * (c.depth ? 1 + Math.min(WILDCAT_BONUS_MAX, WILDCAT_LINK_BONUS * c.depth) : WILDCAT_FIRST);
    return size * (1 + Math.min(LINK_BONUS_MAX, LINK_BONUS * c.depth)) * (this.focus(c.owner, 'poltergeist') ? POLTER_BLAST : 1);
  }

  /** How big the cloud really is on the floor: `c.r` is the base (damage and merging read that), this adds the owner's splash charms. */
  private cloudR(c: Cloud): number { return splashOf(this.fighter(c.owner), c.r); }

  private blastR(c: Cloud): number { return splashOf(this.fighter(c.owner), c.r * 1.1 + 8); }

  /** Whether `a` going up would light `b`. */
  private links(a: Cloud, b: Cloud): boolean {
    const far = this.focus(a.owner, 'wildcat') ? WILDCAT_LINK_PX : 0;
    return Math.hypot(b.x - a.x, b.y - a.y) < this.blastR(a) + this.cloudR(b) * 0.6 + far;
  }

  private light(c: Cloud, chain: Chain, depth: number, delay: number): void {
    if (c.fuseAt) return;
    c.fuseAt = this.now + delay;
    c.litAt = this.now;
    c.depth = depth;
    c.chain = chain;
  }

  /** One cloud goes up: its blast, and every cloud of the same side it reaches is lit next. */
  private blow(c: Cloud): void {
    const i = this.clouds.indexOf(c);
    if (i >= 0) this.clouds.splice(i, 1);
    const owner = c.owner;
    const chain = c.chain ?? { owner, dealt: new Map() };
    const R = this.blastR(c);
    const s = this.side(owner);
    s.fx.push({ kind: 'blast', x: c.x, y: c.y, r: R, born: this.now, seed: Math.random() * 10 });
    const big = c.r / CLOUD_R_MAX;
    this.sfx(owner, big > 0.55 ? 'explosion-large' : big > 0.3 ? 'explosion-medium' : 'explosion-small', c.x, 1.15 - big * 0.3, 0.35 + big * 0.35);
    this.api.scene.cameras.main.shake(90 + big * 160, 0.002 + big * 0.007);
    if (this.simulates(owner)) {
      const dmg = this.blastDamage(c);
      const src = this.fighter(owner);
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - c.x, t.y - c.y) > R + this.bodyR(t)) continue;
        const had = chain.dealt.get(t) ?? 0;
        const give = Math.min(dmg, this.chainCap(owner) - had);
        if (give < 1) continue;
        chain.dealt.set(t, had + give);
        t.takeDamage(Math.round(give), { source: src, sourceX: c.x, sourceY: c.y });
      }
    }
    for (const o of this.clouds) {
      if (o.owner !== owner || o.fuseAt) continue;
      if (this.links(c, o)) this.light(o, chain, c.depth + 1, LINK_MS);
    }
  }

  /** A match touches down: every cloud of the thrower's it touches is lit. */
  private land(m: Match): void {
    const s = this.side(m.owner);
    const chain: Chain = { owner: m.owner, dealt: new Map() };
    if (this.inFissure(m.owner, m.tx, m.ty)) {
      // Online theirs goes off when their machine says so.
      if (this.simulates(m.owner)) { this.relay(m.owner, 'gsx-d'); this.detonate(m.owner); }
      return;
    }
    let lit = 0;
    for (const c of this.clouds) {
      if (c.owner !== m.owner || c.fuseAt) continue;
      if (Math.hypot(c.x - m.tx, c.y - m.ty) > this.cloudR(c) + MATCH_REACH) continue;
      this.light(c, chain, 0, 0);
      lit++;
    }
    s.fx.push({ kind: lit ? 'ember' : 'fizzle', x: m.tx, y: m.ty, r: 10, born: this.now, seed: Math.random() * 10 });
    this.sfx(m.owner, lit ? 'flame-burst' : 'sizzle', m.tx, lit ? 1.3 : 1.6, lit ? 0.4 : 0.25);
  }

  // ── Doomsday ───────────────────────────────────────────────────────────────

  private inFissure(owner: Owner, x: number, y: number): boolean {
    const f = this.side(owner).fissure;
    if (!f) return false;
    return f.spine.slice(1).some((b, i) => {
      const line = new Phaser.Geom.Line(f.spine[i].x, f.spine[i].y, b.x, b.y);
      const n = Phaser.Geom.Line.GetNearestPoint(line, new Phaser.Geom.Point(x, y));
      const on = Phaser.Geom.Intersects.PointToLineSegment(n, line);
      return (on ? Math.hypot(n.x - x, n.y - y) : Math.min(Math.hypot(line.x1 - x, line.y1 - y), Math.hypot(line.x2 - x, line.y2 - y))) <= FISSURE_REACH;
    });
  }

  private openFissure(owner: Owner, x: number, y: number, ang: number, seed: number): void {
    const now = this.now;
    this.side(owner).fissure = { x, y, ang, seed, born: now, until: now + FISSURE_MS, spine: fissureSpine(x, y, ang, FISSURE_LEN, seed) };
    this.sfx(owner, 'rock-throw', x, 0.6, 0.8);
    this.api.scene.cameras.main.shake(220, 0.005);
  }

  private doomsdayR(owner: Owner): number { return splashOf(this.fighter(owner), DOOMSDAY_R); }

  /** A match has gone down the fissure: one huge blast, every cloud in it lit, and the floor breaks up. */
  private detonate(owner: Owner): void {
    const s = this.side(owner), f = s.fissure;
    if (!f) return;
    s.fissure = null;
    const R = this.doomsdayR(owner), src = this.fighter(owner);
    s.fx.push({ kind: 'doom', x: f.x, y: f.y, r: R, born: this.now, seed: f.seed });
    this.sfx(owner, 'explosion-large', f.x, 0.6, 1);
    this.sfx(owner, 'rock-throw', f.x, 0.45, 1);
    this.api.scene.cameras.main.shake(700, 0.016);
    const chain: Chain = { owner, dealt: new Map() };
    if (this.simulates(owner)) {
      const mult = this.focus(owner, 'poltergeist') ? POLTER_BLAST : 1;
      for (const t of this.targetsOf(owner)) {
        const d = Math.hypot(t.x - f.x, t.y - f.y) - this.bodyR(t);
        if (d > R) continue;
        const k = Phaser.Math.Clamp((d / R - 1 / 3) * 1.5, 0, 1);
        const dmg = Math.round(Phaser.Math.Linear(DOOMSDAY_DMG, DOOMSDAY_EDGE_DMG, k) * mult);
        // It is the first link of the chain it starts, and counts toward that chain's cap.
        chain.dealt.set(t, dmg);
        t.takeDamage(dmg, { source: src, sourceX: f.x, sourceY: f.y, aoe: true });
      }
      this.api.notifyAoe(f.x, f.y, R, owner, Math.round(DOOMSDAY_DMG * mult));
    }
    for (const c of this.clouds) {
      if (c.owner === owner && Math.hypot(c.x - f.x, c.y - f.y) < R + this.cloudR(c) * 0.6) this.light(c, chain, 1, LINK_MS);
    }
    if (!this.api.floorBreaks()) return;
    this.doomsday.start(this.clouds);
  }

  // ── Casts ──────────────────────────────────────────────────────────────────

  /** Click: flick a lit match up into the air toward the cursor. */
  doMatch(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const d = Math.min(MATCH_RANGE, Math.hypot(tx - f.x, ty - f.y));
    const p = this.clampIn(f.x + Math.cos(ang) * d, f.y + Math.sin(ang) * d, 6);
    this.side(owner).matches.push({
      owner, sx: f.x, sy: f.y - 10, tx: p.x, ty: p.y, born: this.now,
      ms: MATCH_MIN_MS + d * MATCH_MS_PER_PX, h: 60 + d * 0.18,
    });
    this.avatar(owner)?.play('punch', ang);
    this.sfx(owner, 'status-burn', f.x, 1.9, 0.25);
    this.sfx(owner, 'whoosh', f.x, 1.8, 0.2);
  }

  /** E: three gas ghouls curving in on the cursor. */
  doGhouls(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    this.spend(owner, this.ghoulCost(owner));
    const ang = Math.atan2(ty - f.y, tx - f.x);
    for (const off of this.focus(owner, 'poltergeist') ? POLTER_FAN : GHOUL_FAN) {
      s.ghouls.push({
        x: f.x + Math.cos(ang + off) * 16, y: f.y + Math.sin(ang + off) * 16, ang: ang + off * 1.6,
        tx, ty, born: this.now, seed: Math.random() * 10, sincePuff: 0, prey: null, bitAt: 0,
      });
    }
    this.avatar(owner)?.play('dash', ang);
    this.puffAvatar(owner);
    this.sfx(owner, 'ghost-wail', f.x, 1.5, 0.35);
    this.sfx(owner, 'smoke', f.x, 1.2, 0.4);
  }

  /** Full of Gas ends. Exhaust: after a proper run, one big cloud where it stops. */
  private endPush(owner: Owner): void {
    const s = this.side(owner);
    if (!s.pushing) return;
    s.pushing = false;
    const f = this.fighter(owner);
    if (this.focus(owner, 'exhaust') && this.now - s.pushAt >= EXHAUST_MIN_MS && this.alive(f)) this.addCloud(owner, f.x, f.y, EXHAUST_BIG_R);
  }

  /** R: toggle Full of Gas. */
  doPush(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.pushing) this.endPush(owner);
    else { s.pushing = true; s.pushAt = this.now; }
    s.trailAt = 0;
    this.puffAvatar(owner);
    this.sfx(owner, s.pushing ? 'gust' : 'smoke', f.x, s.pushing ? 1.3 : 0.9, 0.4);
  }

  /** Q: the lid comes off and everything held comes out at once. */
  doRelease(owner: Owner, tx?: number, ty?: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.lidUntil = this.now + RELEASE_LID_MS;
    s.pushing = false;
    this.avatar(owner)?.play('raise');
    this.puffAvatar(owner);
    this.sfx(owner, 'crystal-chime', f.x, 0.7, 0.5);
    this.sfx(owner, 'smoke', f.x, 0.6, 0.8);
    this.sfx(owner, 'gust', f.x, 0.7, 0.6);
    if (!this.simulates(owner)) return; // the owner sends `gsx-q` with the scatter
    const full = RELEASE_MIN_CLOUDS + Math.round(s.gas / RELEASE_GAS_PER_CLOUD);
    const count = this.focus(owner, 'exhaust') ? Math.round(full * EXHAUST_RELEASE) : full;
    const seed = Math.floor(Math.random() * 1e9);
    s.gas = 0;
    this.scatter(owner, seed, count);
    let crack = '';
    if (this.api.hasUpgrade(owner, 'q')) {
      const ang = tx === undefined || ty === undefined ? this.aimOf(owner) : Math.atan2(ty - f.y, tx - f.x);
      const p = this.clampIn(f.x + Math.cos(ang) * FISSURE_AHEAD, f.y + Math.sin(ang) * FISSURE_AHEAD, 40);
      this.openFissure(owner, p.x, p.y, ang, seed % 1000);
      crack = `:${Math.round(p.x)}:${Math.round(p.y)}:${Math.round(ang * 100)}`;
    }
    this.relay(owner, `gsx-q:${seed}:${count}${crack}`);
  }

  /**
   * Rapid Release's barrage: lots of small globs of gas thrown out of the top, all over the arena,
   * each kept RELEASE_GAP from every other so none of them link up on their own. Placement only
   * spaces against the barrage itself (not clouds already out), so both machines scatter it alike.
   * An online opponent's is worked out in their view of the arena, then flipped into ours.
   */
  private scatter(owner: Owner, seed: number, count: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const b = this.api.bounds;
    const rng = mulberry32(seed);
    const flip = (x: number): number => (this.simulates(owner) ? x : this.mirrorX(x));
    const foes = this.targetsOf(owner);
    const placed: { x: number; y: number }[] = [];
    for (let i = 0; i < count; i++) {
      let spot: { x: number; y: number } | null = null;
      for (let k = 0; k < RELEASE_TRIES && !spot; k++) {
        let x: number;
        let y: number;
        if (foes.length && rng() < RELEASE_NEAR_FOE) {
          const foe = foes[Math.floor(rng() * foes.length)];
          const a = rng() * Math.PI * 2;
          const d = 40 + rng() * 170;
          x = flip(foe.x) + Math.cos(a) * d;
          y = foe.y + Math.sin(a) * d;
        } else {
          x = b.left + 40 + rng() * (b.width - 80);
          y = b.top + 40 + rng() * (b.height - 80);
        }
        const p = this.clampIn(flip(x), y, 30);
        if (placed.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= RELEASE_GAP)) spot = p;
      }
      if (!spot) continue; // the arena is full of gaps already
      placed.push(spot);
      s.globs.push({
        sx: f.x, sy: f.y - 22, tx: spot.x, ty: spot.y, r: RELEASE_R_MIN + rng() * RELEASE_R_SPAN,
        at: this.now + (i / Math.max(1, count - 1)) * RELEASE_SPREAD_MS, seed: rng() * 10,
      });
    }
  }

  // ── Shoves ─────────────────────────────────────────────────────────────────

  private shove(owner: Owner, t: Fighter, ang: number): void {
    if (!this.simulates(owner)) return;
    if (t === this.api.npc && this.api.isOnline) {
      this.relay(owner, `gsx-kb:${Math.round(ang * 100)}:${GHOUL_PUSH_PX}`);
      return;
    }
    this.push(t, ang, GHOUL_PUSH_PX, GHOUL_PUSH_MS);
  }

  private push(f: Fighter, ang: number, px: number, ms: number): void {
    if (f.netGhost || f.knockbackImmune || f.unstoppable) return;
    this.pushes = this.pushes.filter((p) => p.f !== f);
    this.pushes.push({ f, dx: Math.cos(ang) * px, dy: Math.sin(ang) * px, born: this.now, ms, done: 0 });
  }

  private tickPushes(): void {
    const now = this.now;
    for (let i = this.pushes.length - 1; i >= 0; i--) {
      const p = this.pushes[i];
      const k = Math.min(1, (now - p.born) / p.ms);
      const e = Phaser.Math.Easing.Quadratic.Out(k);
      const step = e - p.done;
      p.done = e;
      if (this.alive(p.f)) {
        const q = this.clampIn(p.f.x + p.dx * step, p.f.y + p.dy * step, 24);
        p.f.setPosition(q.x, q.y);
      }
      if (k >= 1) this.pushes.splice(i, 1);
    }
  }

  // ── The gas bar ────────────────────────────────────────────────────────────

  private onOwnerHurt(owner: Owner, amount: number): void {
    if (amount <= 0 || !this.simulates(owner)) return;
    const s = this.side(owner);
    const now = this.now;
    s.hits.push({ at: now, amount });
    s.hits = s.hits.filter((h) => now - h.at < SURGE_WINDOW_MS);
    const sum = s.hits.reduce((a, h) => a + h.amount, 0);
    if (sum >= SURGE_DAMAGE && now >= s.surgeUntil) {
      s.surgeUntil = now + SURGE_MS;
      s.hits = [];
      this.puffAvatar(owner);
      this.sfx(owner, 'crystal-chime', this.fighter(owner).x, 1.4, 0.3);
    }
  }

  private hookOwner(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (s.hooked === f) return;
    this.unhook(owner);
    if (!f) return;
    s.hooked = f;
    s.onHurt = (amount: number) => this.onOwnerHurt(owner, amount);
    f.on('damaged', s.onHurt);
  }

  private unhook(owner: Owner): void {
    const s = this.side(owner);
    if (s.hooked && s.onHurt) s.hooked.off('damaged', s.onHurt);
    s.hooked = null;
    s.onHurt = null;
  }

  private tickGas(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.emptyFlash = Math.max(0, s.emptyFlash - dt * 2.5);
    if (!this.isGas(owner) || !this.alive(f)) { s.pushing = false; return; }
    const now = this.now;
    if (this.simulates(owner)) {
      if (s.pushing) {
        s.gas = Math.max(0, s.gas - this.drain(owner) * dt);
        if (s.gas <= 0) {
          this.endPush(owner);
          s.emptyFlash = 1;
          this.sfx(owner, 'smoke', f.x, 0.8, 0.35);
          this.relay(owner, 'gsx-r:0');
        }
      } else if (now >= s.lidUntil) {
        const mult = now < s.surgeUntil ? SURGE_REGEN_MULT : 1;
        s.gas = Math.min(GAS_MAX, s.gas + REGEN_PER_S * mult * dt);
      }
      // Online: the other side's gauge is only drawn, so keep it honest now and then.
      if (owner === 'player' && this.api.isOnline && !this.api.isInvasion && now >= s.syncAt && Math.abs(s.gas - s.syncedGas) >= 3) {
        s.syncAt = now + GAS_SYNC_MS;
        s.syncedGas = s.gas;
        this.relay(owner, `gsx-g:${Math.round(s.gas)}`);
      }
    }
    // Full of Gas: little clouds left behind.
    if (s.pushing && now >= s.trailAt) {
      const body = f.body as Phaser.Physics.Arcade.Body | null;
      const moving = !!body && Math.hypot(body.velocity.x, body.velocity.y) > 30;
      const exhaust = this.focus(owner, 'exhaust');
      s.trailAt = now + (!moving ? PUSH_TRAIL_IDLE_MS : exhaust ? EXHAUST_TRAIL_MS : PUSH_TRAIL_MS);
      this.addCloud(owner, f.x + (Math.random() - 0.5) * 8, f.y + 8, exhaust ? EXHAUST_TRAIL_R : PUSH_TRAIL_R);
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const o of BOTH) this.unhook(o);
    this.sides = { player: makeSide(), npc: makeSide() };
    this.doomsday.reset();
    this.clouds = [];
    this.pushes = [];
    this.hazeShown = 0;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.cloudGfx, this.airGfx, this.hudGfx, this.hazeGfx]) g?.destroy();
    this.cloudGfx = this.airGfx = this.hudGfx = this.hazeGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.cloudGfx) this.cloudGfx = scene.add.graphics().setDepth(6.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.6);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
    if (!this.hazeGfx) this.hazeGfx = scene.add.graphics().setDepth(21).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new GasAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isGas('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isGas('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isGas('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isGas('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private hazed(): boolean {
    const me = this.api.player;
    return !!me && Date.now() < me.gasHazeUntil;
  }

  private idle(): boolean {
    if (this.isGas('player') || this.isGas('npc')) return false;
    if (this.doomsday.on || this.clouds.length || this.pushes.length || this.playerAvatar || this.npcAvatar) return false;
    if (this.hazed() || this.hazeShown > 0.01) return false;
    return !BOTH.some((o) => {
      const s = this.side(o);
      return s.matches.length || s.ghouls.length || s.globs.length || s.fx.length || !!s.fissure;
    });
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.cloudGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    for (const owner of BOTH) {
      if (this.isGas(owner)) this.hookOwner(owner); else this.unhook(owner);
      this.tickGas(owner, dt);
      this.tickMatches(owner);
      this.tickGhouls(owner, dt);
      this.tickGlobs(owner);
      const s = this.side(owner);
      if (s.fissure && this.now >= s.fissure.until) s.fissure = null;
      s.fx = s.fx.filter((e) => this.now - e.born < this.fxMs(e.kind));
    }
    this.tickClouds(dt);
    for (const owner of BOTH) this.tickExposure(owner, dt);
    this.tickPushes();
    this.doomsday.update(dt, this.t);
    this.draw(dt);
    this.updateAvatars(delta);
  }

  private fxMs(kind: Fx['kind']): number {
    return kind === 'doom' ? DOOMSDAY_FX_MS : kind === 'blast' ? BLAST_FX_MS : kind === 'ember' ? EMBER_MS : 300;
  }

  private tickMatches(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    for (const m of [...s.matches]) {
      if (now - m.born < m.ms) continue;
      s.matches.splice(s.matches.indexOf(m), 1);
      this.land(m);
    }
  }

  private tickGhouls(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const now = this.now;
    const targets = this.targetsOf(owner);
    for (const gh of [...s.ghouls]) {
      // Curve in on the point it was sent at.
      const flyOn = !!gh.prey && now - gh.bitAt < POLTER_FLY_ON_MS;
      if (gh.prey && this.alive(gh.prey)) { gh.tx = gh.prey.x; gh.ty = gh.prey.y; }
      const want = Math.atan2(gh.ty - gh.y, gh.tx - gh.x);
      const diff = Phaser.Math.Angle.Wrap(want - gh.ang);
      const turn = flyOn ? 0 : gh.prey ? POLTER_TURN : GHOUL_TURN;
      gh.ang += Phaser.Math.Clamp(diff, -turn * dt, turn * dt);
      const step = GHOUL_SPEED * dt;
      gh.x += Math.cos(gh.ang) * step;
      gh.y += Math.sin(gh.ang) * step;
      gh.sincePuff += step;
      if (gh.sincePuff >= GHOUL_PUFF_EVERY) {
        gh.sincePuff = 0;
        this.addCloud(owner, gh.x, gh.y, GHOUL_PUFF_R);
      }
      let gone = false;
      for (const t of flyOn ? [] : targets) {
        if (Math.hypot(t.x - gh.x, t.y - gh.y) > this.bodyR(t) + 8) continue;
        if (this.focus(owner, 'poltergeist')) {
          if (this.simulates(owner)) t.takeDamage(POLTER_BITE, { source: this.fighter(owner), sourceX: gh.x, sourceY: gh.y });
          this.sfx(owner, 'hit-light', gh.x, 1.5, 0.3);
          if (!gh.prey) {
            // First bite: straight on through, then round for another.
            gh.prey = t;
            gh.bitAt = now;
            gh.born = now;
            this.haze(owner, t, HAZE_MS);
            break;
          }
        }
        // A ghoul that finds a body: no damage, a fogged screen and a shove.
        this.haze(owner, t, HAZE_MS);
        this.shove(owner, t, gh.ang);
        this.addCloud(owner, gh.x, gh.y, GHOUL_HIT_R);
        this.sfx(owner, 'ghost-wail', gh.x, 1.9, 0.25);
        gone = true;
        break;
      }
      const b = this.api.bounds;
      const out = gh.x < b.left || gh.x > b.right || gh.y < b.top || gh.y > b.bottom;
      if (!gone && !flyOn && (Math.hypot(gh.tx - gh.x, gh.ty - gh.y) < 14 || now - gh.born > GHOUL_LIFE_MS || out)) {
        this.addCloud(owner, gh.x, gh.y, GHOUL_BURST_R);
        this.sfx(owner, 'smoke', gh.x, 1.4, 0.25);
        gone = true;
      }
      if (gone) s.ghouls.splice(s.ghouls.indexOf(gh), 1);
    }
  }

  private tickGlobs(owner: Owner): void {
    const s = this.side(owner);
    const now = this.now;
    for (const gl of [...s.globs]) {
      if (now < gl.at + RELEASE_FLIGHT_MS) continue;
      s.globs.splice(s.globs.indexOf(gl), 1);
      this.addCloud(owner, gl.tx, gl.ty, gl.r, CLOUD_MS + 1500, true);
      this.sfx(owner, 'smoke', gl.tx, 0.9 + Math.random() * 0.4, 0.15);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(dt: number): void {
    const cg = this.cloudGfx!;
    const ag = this.airGfx!;
    const hg = this.hudGfx!;
    const zg = this.hazeGfx!;
    cg.clear();
    ag.clear();
    hg.clear();
    zg.clear();
    const now = this.now;
    const t = this.t;

    for (const owner of BOTH) {
      const f = this.side(owner).fissure;
      if (!f) continue;
      const open = Phaser.Math.Easing.Back.Out(Math.min(1, (now - f.born) / FISSURE_OPEN_MS));
      drawFissure(cg, this.col(owner), f.spine, open, Math.min(1, (f.until - now) / 600), t, f.seed);
    }
    for (const c of this.clouds) {
      const fuse = c.fuseAt ? Math.min(1, (now - c.litAt) / Math.max(60, c.fuseAt - c.litAt)) : 0;
      drawCloud(cg, this.col(c.owner), c.x, c.y, this.cloudR(c), t, c.seed, c.fuseAt ? 1 : this.cloudFade(c), fuse);
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const col = this.col(owner);
      for (const m of s.matches) {
        const k = Math.min(1, (now - m.born) / m.ms);
        const x = m.sx + (m.tx - m.sx) * k;
        const y = m.sy + (m.ty - m.sy) * k;
        drawMatch(ag, col, x, y, Math.sin(k * Math.PI) * m.h, k * 14, t);
      }
      for (const gh of s.ghouls) drawGhoul(ag, col, gh.x, gh.y, gh.ang, t, gh.seed);
      for (const gl of s.globs) {
        if (now < gl.at) continue;
        const k = Math.min(1, (now - gl.at) / RELEASE_FLIGHT_MS);
        const x = gl.sx + (gl.tx - gl.sx) * k;
        const y = gl.sy + (gl.ty - gl.sy) * k - Math.sin(k * Math.PI) * 90;
        drawCloud(ag, col, x, y, 6 + gl.r * 0.4 * k, t, gl.seed, 1, 0);
      }
      for (const e of s.fx) {
        const k = (now - e.born) / this.fxMs(e.kind);
        if (e.kind === 'doom') drawDoomsday(ag, col, e.x, e.y, e.r, k, e.seed);
        else if (e.kind === 'blast') drawBlast(ag, col, e.x, e.y, e.r, k, e.seed);
        else if (e.kind === 'ember') drawBlast(ag, col, e.x, e.y, 18, k, e.seed);
        else drawMatch(ag, col, e.x, e.y, 0, 0.3, t, 1 - k);
      }
      // A bot's gauge over its head.
      const f = this.fighter(owner);
      if (owner === 'npc' && this.isGas('npc') && this.alive(f) && f.visible) {
        drawGasPip(ag, col, f.x, f.y - this.bodyR(f) - 16, s.gas / GAS_MAX);
      }
    }

    // The player's glass gas bar under the top health bar.
    if (this.isGas('player') && this.alive(this.api.player)) {
      const s = this.sides.player;
      const surge = now < s.surgeUntil ? Math.min(1, (s.surgeUntil - now) / 400) : 0;
      drawGasBar(hg, this.pcol, this.api.width / 2, this.api.stripTop(), 220, s.gas / GAS_MAX, t, surge, s.pushing, s.emptyFlash);
    }

    // Our own fogged screen.
    const target = this.hazed() ? 1 : 0;
    this.hazeShown += (target - this.hazeShown) * Math.min(1, dt * (target ? 5 : 2.5));
    if (this.hazeShown > 0.01) drawHaze(zg, this.ncol, this.api.width, this.api.height, t, this.hazeShown);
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
      av.setMastered(false);
      const releasing = this.now < s.lidUntil;
      av.setHold(releasing ? 'charge' : null, ang);
      if (av instanceof GasAvatar) {
        av.fill = s.gas / GAS_MAX;
        av.pushing = s.pushing;
        av.openLid(releasing);
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return Math.atan2(p.worldY - f.y, p.worldX - f.x);
    }
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - f.x, t.y - f.y);
      if (d < bd) { bd = d; best = t; }
    }
    return best ? Math.atan2(best.y - f.y, best.x - f.x) : f.facingAngle;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isGas('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, qKey } = this.api;
    const s = this.sides.player;

    if (pointer.leftButtonDown()) p.castAbility(GAS_ID.match, ctx());
    if (just(eKey)) {
      if (s.gas >= this.ghoulCost('player')) p.castAbility(GAS_ID.ghouls, ctx());
      else s.emptyFlash = 1;
    }
    if (just(rKey)) {
      if (s.pushing || s.gas >= PUSH_MIN_GAS) p.castAbility(GAS_ID.push, ctx());
      else s.emptyFlash = 1;
    }
    if (just(qKey)) p.castAbility(GAS_ID.release, ctx());
  }

  getPlayerSpeedMult(): number {
    return this.isGas('player') && this.sides.player.pushing ? this.pushSpeed('player') : 1;
  }

  getNpcSpeedMult(): number {
    return this.isGas('npc') && this.sides.npc.pushing ? this.pushSpeed('npc') : 1;
  }

  getBarRatio(abilityId: string): number | null {
    const s = this.sides.player;
    if (!this.isGas('player')) return null;
    if (abilityId === GAS_ID.push && s.pushing) return s.gas / GAS_MAX;
    const cost = this.ghoulCost('player');
    if (abilityId === GAS_ID.ghouls && s.gas < cost && this.api.player.getCooldownRatio(GAS_ID.ghouls) >= 1) return s.gas / cost;
    return null;
  }

  /** Online pseudo-casts: anything `gsx-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('gsx-')) return false;
    const parts = id.split(':');
    const n = (i: number): number => { const v = Number(parts[i]); return Number.isFinite(v) ? v : 0; };
    const s = this.sides.npc;
    switch (parts[0]) {
      case 'gsx-q':
        s.gas = 0;
        this.scatter('npc', n(1), Math.max(0, Math.min(40, n(2))));
        if (parts.length > 5) this.openFissure('npc', this.mirrorX(n(3)), n(4), Math.PI - n(5) / 100, n(1) % 1000);
        break;
      case 'gsx-d':
        this.detonate('npc');
        break;
      case 'gsx-kb': {
        // Their ghoul found us: our machine owns our body, so the shove happens here.
        const me = this.api.player;
        if (this.alive(me)) this.push(me, Math.PI - n(1) / 100, Math.max(0, Math.min(200, n(2))), GHOUL_PUSH_MS);
        break;
      }
      case 'gsx-g':
        s.gas = Phaser.Math.Clamp(n(1), 0, GAS_MAX);
        break;
      case 'gsx-r':
        if (n(1) > 0) s.pushing = true; else this.endPush('npc');
        break;
      default:
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Clouds → Chain Reaction: only flick the match at a cloud whose chain reaches the target; aim
  //     for the cloud that sets off the most gas around them (`npcIgnitePoint`).
  //   Gas Ghouls → clouds on the target: send the ghouls at them first, then light what they leave.
  //   Full of Gas → a trail: run it while closing or kiting so the ground between is gassed, and
  //     stop before the bar runs dry for the ghouls.
  //   Rapid Release → a field to join up: its small clouds never link on their own, so after it the
  //     ghouls (sent at the target) and the Full of Gas trail fill the gaps before the match.
  //   Rapid Release → Doomsday: the match goes down its own fissure once the target is inside the
  //     blast, or before the crack closes if the floor is still whole (`npcFissureShot`).

  /** Total gas (sum of cloud areas, in r² units) a chain started at cloud `c` would set off. */
  private chainSize(c: Cloud): { area: number; reaches: (f: Fighter) => boolean } {
    const seen = new Set<Cloud>([c]);
    const queue = [c];
    while (queue.length) {
      const cur = queue.shift()!;
      for (const o of this.clouds) {
        if (seen.has(o) || o.owner !== c.owner || o.fuseAt) continue;
        if (this.links(cur, o)) { seen.add(o); queue.push(o); }
      }
    }
    let area = 0;
    for (const o of seen) area += o.r * o.r;
    const list = [...seen];
    return {
      area,
      reaches: (f) => list.some((o) => Math.hypot(f.x - o.x, f.y - o.y) < this.blastR(o) + this.bodyR(f) - 6),
    };
  }

  /**
   * Where the bot should land its match: a cloud of its own whose chain reaches the target, the one
   * that sets off the most gas, within match range. Null when no chain would touch them.
   */
  npcIgnitePoint(t: Fighter): { x: number; y: number; area: number } | null {
    const n = this.api.npc;
    let best: { x: number; y: number; area: number } | null = null;
    for (const c of this.clouds) {
      if (c.owner !== 'npc' || c.fuseAt || this.cloudFade(c) < 0.5) continue;
      // The edge of the cloud nearest us, so a short throw still lands in it.
      const d = Math.hypot(c.x - n.x, c.y - n.y);
      if (d - c.r * 0.7 > MATCH_RANGE) continue;
      const chain = this.chainSize(c);
      if (!chain.reaches(t)) continue;
      if (!best || chain.area > best.area) {
        const k = d > MATCH_RANGE ? (d - c.r * 0.6) / d : 1;
        best = { x: n.x + (c.x - n.x) * k, y: n.y + (c.y - n.y) * k, area: chain.area };
      }
    }
    return best;
  }

  /** Where to throw the match to set off the bot's own fissure, when that is worth doing now. */
  npcFissureShot(t: Fighter): { x: number; y: number } | null {
    const f = this.sides.npc.fissure, n = this.api.npc;
    if (!f || Math.hypot(f.x - n.x, f.y - n.y) > MATCH_RANGE) return null;
    const hits = Math.hypot(t.x - f.x, t.y - f.y) < this.doomsdayR('npc') * 0.85;
    const closing = f.until - this.now < 3000 && !this.doomsday.on && this.api.floorBreaks();
    return hits || closing ? f.spine[4] : null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const s = this.sides.npc;
    const self = b.self;
    const ignite = this.npcIgnitePoint(t);
    // A match in the air already will light it; don't throw a second one at the same chain.
    const matchOut = s.matches.length > 0;
    const ghoulCost = this.ghoulCost('npc');
    const polter = this.focus('npc', 'poltergeist');
    const exhaust = this.focus('npc', 'exhaust');

    const doom = matchOut ? null : this.npcFissureShot(t);
    if (doom) { const c = cast(GAS_ID.match, doom.x, doom.y); if (c) return c; }
    // Light a chain that reaches them — bigger is better, but don't wait on a lone puff forever.
    if (ignite && !matchOut && ignite.area >= 40 * 40) { const c = cast(GAS_ID.match, ignite.x, ignite.y); if (c) return c; }

    if (!b.skipSpecials) {
      // Let it all out with a full dome, then the chain above lights it next tick.
      if (s.gas >= 70 && b.dist < 520) { const c = cast(GAS_ID.release, t.x, t.y); if (c) return c; }
      // Ghouls on them: clouds where they stand, and the fog.
      if (s.gas >= ghoulCost + (s.pushing ? 10 : 0) && b.dist < 420 && (polter || !(ignite && ignite.area > 90 * 90))) {
        const c = cast(GAS_ID.ghouls, t.x, t.y);
        if (c) return c;
      }
      // Full of Gas while closing in with gas to spare; off before the ghouls can't be paid for.
      if (!s.pushing && s.gas >= (exhaust ? 40 : 65) && b.dist > (exhaust ? 130 : 180)) { const c = cast(GAS_ID.push); if (c) return c; }
      // Exhaust: run it down to the dregs, and stop on top of them so the big cloud lands there.
      const spent = exhaust ? s.gas < 5 || (b.dist < 120 && this.now - s.pushAt >= EXHAUST_MIN_MS) : s.gas < ghoulCost + 5 || b.dist < 120;
      if (s.pushing && spent) { const c = cast(GAS_ID.push); if (c) return c; }
    }

    // Stay at match range; a pushing bot circles in to lay gas between.
    const want = s.pushing ? (exhaust ? 90 : 160) : 300;
    if (b.dist > want + 40) b.moveToward(t.x, t.y, want);
    // A small chain is still worth it when nothing better is coming.
    if (ignite && !matchOut && self.getCooldownRatio(GAS_ID.match) >= 1) return cast(GAS_ID.match, ignite.x, ignite.y);
    return null;
  }
}
