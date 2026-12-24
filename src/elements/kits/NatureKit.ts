import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { Projectile } from '../../combat/Projectile';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { GRAFT_HP_MULT, GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  NatureAvatar, NatureColorFn, NT,
  drawBlast, drawChunkWarn, drawCow, drawDust, drawGrassTuft, drawHeart, drawHpPip, drawLavaPool, drawLightning,
  drawMagmaChunk, drawQuakeLine, drawScorch, drawStrikeWarn, drawSunbeam, drawThorn, drawVolcano, drawWolf,
} from './NatureVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const NATURE_ELEMENT_ID = 'nature';
export const NATURE_ID = {
  thorn: 'nature-thorn',
  photo: 'nature-photo',
  cows: 'nature-cows',
  wolf: 'nature-wolf',
  apoc: 'nature-apocalypse',
};

// ── Passive: Cycle of Life (the grass) ────────────────────────────────────────
const CELL = 24;
const GRASS_TICK_MS = 250;
/** Level gained per second by a growing tuft. */
const GRASS_GROW = 0.1;
/** Chance per tick that a fresh tuft sprouts somewhere at random. */
const GRASS_SEED_CHANCE = 0.55;
/** Chance per tick that a grown tuft seeds a bare neighbour. */
const GRASS_SPREAD_CHANCE = 0.035;
/** Coverage (share of the arena under grown grass) where it stops spreading. */
const GRASS_CAP = 0.6;
const GRASS_START_PATCHES = 6;
const GRASS_REDRAW_MS = 220;
const SCORCH_MS = 30000;

// ── Thorn Prod (Click, hold) ──────────────────────────────────────────────────
const THORN_SPREAD = 22;
const THORN_LIFE_MS = 5000;
const THORN_GROW_MS = 450;
const THORN_R = 13;
const THORN_R_GRASS = 21;
/** A thorn on grass keeps growing to full size over this long. */
const THORN_SWELL_MS = 2000;
const THORN_TICK_MS = 300;
const THORN_DMG = 2;
const THORN_DMG_GRASS = 4;
const THORN_GRASS_LEVEL = 0.4;
const THORN_CAP = 55;
/** A thorn younger than this still pokes (and stampedes) a cow it grows under. */
const THORN_POKE_MS = 700;

// ── Photosynthesis (E) ────────────────────────────────────────────────────────
const PHOTO_MIN = 6;
const PHOTO_MAX = 54;
const PHOTO_ANIMAL_HEAL = 0.3;
const PHOTO_BEAM_MS = 1000;

// ── Consumerism (R): the cows ─────────────────────────────────────────────────
const COW_HP = 80;
const COW_R = 16;
const COW_CAP = 10;
const COW_WALK = 55;
const COW_GRAZE = 85;
const COW_EAT_MS = 900;
const COW_BITE_FULL = 0.25;
const COW_BITE_HEAL = 12;
/** A fresh cow (cast or calf) is not hungry for this long. */
const COW_FIRST_HUNGER_MS = 4000;
/** After mating, a cow is sated this long. */
const COW_SATED_MS = 9000;
/** Hungry this long without a bite and it starts to starve. */
const COW_STARVE_GRACE_MS = 12000;
const COW_STARVE_DPS = 4;
const COW_MATE_MS = 1600;
const COW_CALF_GROW_MS = 12000;
const COW_STAMPEDE_MS = 3500;
const COW_STAMPEDE_SPEED = 340;
const COW_POKE_COOLDOWN_MS = 1200;
const COW_TRAMPLE_DMG = 12;
const COW_TRAMPLE_CD_MS = 600;
const COW_TRAMPLE_KNOCK = 50;

// ── Predation (F): the red wolf ───────────────────────────────────────────────
const WOLF_HP = 120;
const WOLF_R = 15;
const WOLF_CAP = 2;
const WOLF_SPEED = 230;
const WOLF_HUNT_SPEED = 250;
const WOLF_FLEE_SPEED = 270;
const WOLF_BITE_DMG = 16;
const WOLF_BITE_MS = 900;
const WOLF_REACH = 34;
const WOLF_FIRST_HUNGER_MS = 14000;
const WOLF_SATED_MS = 16000;
const WOLF_EAT_MS = 1000;
const WOLF_STARVE_GRACE_MS = 10000;
const WOLF_STARVE_DPS = 5;
const WOLF_FLEE_AT = 0.35;
const WOLF_BRAVE_AT = 0.6;
const WOLF_BITE_HEAL = 0.6;

// ── Natural Apocalypse (Q) ────────────────────────────────────────────────────
const APOC_MS = 7000;
const STRIKE_GAP_MS = 380;
const STRIKE_WARN_MS = 500;
const STRIKE_R = 48;
const STRIKE_DMG = 16;
const STRIKE_FLASH_MS = 320;
const QUAKE_AT = [600, 2400, 4200];
const QUAKE_OPEN_MS = 400;
const QUAKE_LIFE_MS = 5000;
const QUAKE_LEN = 560;
const QUAKE_W = 16;
const QUAKE_DMG = 3;
const HAZARD_TICK_MS = 250;
const VOLCANO_RISE_MS = 800;
const VOLCANO_SCALE = 1.3;
const CHUNK_FROM = 900;
const CHUNK_GAP_MS = 450;
const CHUNK_FLIGHT_MS = 800;
const CHUNK_R = 52;
const CHUNK_DMG = 22;
const CHUNK_POOL_R = 26;
const CHUNK_POOL_MS = 3000;
const LAVA_AT = [1000, 1800, 2600];
const LAVA_R = 40;
const LAVA_DMG = 5;
const LAVA_LINGER_MS = 1500;

// Focuses
/** Briar Patch: thorns stay up, and grow their own grass. */
const BRIAR_THORN_MS = 9000;
const BRIAR_THORN_CAP = 90;
const BRIAR_GRASS = 0.45;
const BRIAR_COW_HP = 50;
/** Cattle Drive: longer, harder stampedes that spread through the herd (each cow at most once per `DRIVE_REST_MS`). */
const DRIVE_MS = 6000;
const DRIVE_TRAMPLE_DMG = 16;
const DRIVE_REST_MS = 14000;
const DRIVE_THORN_MULT = 0.5;
/** Wolfpack: one more wolf, twice as hungry, frenzied after a kill. */
const PACK_WOLVES = 3;
const PACK_HUNGER_MULT = 0.5;
const PACK_FRENZY_MS = 6000;
const PACK_FRENZY_SPEED = 1.4;
const PACK_FRENZY_BITE_MS = 500;
const PACK_COWS = 1;

interface Thorn { owner: Owner; x: number; y: number; born: number; power: boolean; seed: number }

interface Cow {
  id: number;
  owner: Owner;
  x: number; y: number;
  dir: number;
  hp: number;
  /** Max health: COW_HP unless grafted. */
  maxHp?: number;
  fullness: number;
  hungryAt: number;
  /** When it last ate (or became hungry): starving starts COW_STARVE_GRACE_MS after. */
  fedAt: number;
  state: 'roam' | 'eat' | 'mate' | 'stampede';
  goalX: number; goalY: number;
  goalCell: number;
  retargetAt: number;
  eatUntil: number;
  mate: number;
  mateUntil: number;
  vx: number; vy: number;
  stampedeUntil: number;
  pokedAt: number;
  /** Cattle Drive: another cow can't set it off before this. */
  spookAt: number;
  trampled: Map<Fighter, number>;
  calfAt: number;
  walk: number;
  flash: number;
  seed: number;
}

interface Wolf {
  owner: Owner;
  x: number; y: number;
  dir: number;
  hp: number;
  /** Max health: WOLF_HP unless grafted. */
  maxHp?: number;
  hungryAt: number;
  fedAt: number;
  state: 'fight' | 'hunt' | 'eat' | 'flee';
  prey: number;
  eatUntil: number;
  biteAt: number;
  nextBiteAt: number;
  /** Wolfpack: frenzied until this. */
  frenzyUntil: number;
  run: number;
  flash: number;
  born: number;
}

interface Strike { owner: Owner; x: number; y: number; at: number; done: boolean; seed: number }
interface Quake { owner: Owner; ax: number; ay: number; bx: number; by: number; born: number; seed: number }
interface Chunk { owner: Owner; fx: number; fy: number; tx: number; ty: number; born: number; spin: number }
interface Pool { owner: Owner; x: number; y: number; r: number; born: number; until: number; dmg: number; seed: number }
interface Apoc { owner: Owner; born: number; nextStrikeAt: number; quakes: number; nextChunkAt: number; lava: number; vx: number; vy: number }

interface Knock { f: Fighter; vx: number; vy: number; until: number }
interface Puff { x: number; y: number; r: number; born: number; color: number; ms: number }
interface Love { x: number; y: number; born: number }

interface Side {
  beamAt: number;
  beamPower: number;
  thornTickAt: Map<Fighter, number>;
  hazardTickAt: number;
  lastThornSfx: number;
}

const makeSide = (): Side => ({ beamAt: -1e9, beamPower: 0, thornTickAt: new Map(), hazardTickAt: 0, lastThornSfx: 0 });

/**
 * Nature — a peaceful nature being with a lotus on their head. See `src/elements/nature.ts`.
 *
 * - **Cycle of Life** — a grass grid over the arena. Tufts sprout at random, grow and spread up
 *   to 60% coverage. Both Natures share the one field. Scalded earth (after the ultimate) grows
 *   nothing for 30s.
 * - **Thorn Prod** — hold the click: thorns grow at the cursor and tick anyone standing on them.
 *   Over grass they grow bigger and twice as strong. A thorn growing under one of your cows
 *   stampedes it: it bounces off the walls and tramples enemies.
 * - **Photosynthesis** — heal by how much of the arena is grass; your animals heal too.
 * - **Consumerism** — two cows (80 HP, block shots). Hungry cows graze; a full cow finds a full
 *   mate and they make a calf. Fresh cows are not hungry for a while; hungry ones starve.
 * - **Predation** — an angry red wolf: fights the enemy, eats a cow when hungry (or hurt), runs
 *   when low, starves without cows.
 * - **Natural Apocalypse** — lightning, quake lines, a volcano at the top pouring lava and
 *   lobbing magma. It kills your thorns and every blade of grass, and scalds the earth.
 *
 * Damage, heals and animal deaths are decided on the owner's sim; the other sim replays the casts
 * and runs the animals for show (the grass and the animals' wandering are local to each sim).
 * `ntr-kn:<dx>:<dy>` knocks the receiver when a stampede tramples them. Invasion: `api.enemies`.
 */
export class NatureKit implements KitModule {
  readonly id = NATURE_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: NatureColorFn;
  private readonly ncol: NatureColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private grassGfx: Phaser.GameObjects.Graphics | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };

  // The grass grid.
  private cols = 0;
  private rows = 0;
  private gx0 = 0;
  private gy0 = 0;
  private grass = new Float32Array(0);
  private grassSeeded = false;
  private grassTickAt = 0;
  private grassDirty = true;
  private grassDrawnAt = -1e9;
  private grassDrawnScorched = false;
  private coverage = 0;
  private scorchedUntil = 0;

  private thorns: Thorn[] = [];
  private cows: Cow[] = [];
  private wolves: Wolf[] = [];
  private strikes: Strike[] = [];
  private quakes: Quake[] = [];
  private chunks: Chunk[] = [];
  private pools: Pool[] = [];
  private apocs: Apoc[] = [];
  private knocks: Knock[] = [];
  private puffs: Puff[] = [];
  private loves: Love[] = [];
  private nextCowId = 1;
  private t = 0;

  constructor(api: KitArenaApi) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private col(owner: Owner): NatureColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private other(owner: Owner): Owner { return owner === 'player' ? 'npc' : 'player'; }

  private focus(owner: Owner, name: 'briar' | 'drive' | 'pack'): boolean {
    return this.api.hasFocus(owner, `nature-${name}`);
  }
  private thornLife(owner: Owner): number { return this.focus(owner, 'briar') ? BRIAR_THORN_MS : THORN_LIFE_MS; }
  private wolfCap(owner: Owner): number { return this.focus(owner, 'pack') ? PACK_WOLVES : WOLF_CAP; }
  private wolfHunger(owner: Owner, ms: number): number { return this.focus(owner, 'pack') ? ms * PACK_HUNGER_MULT : ms; }

  private isNature(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === NATURE_ELEMENT_ID : this.api.npcElementId === NATURE_ELEMENT_ID;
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

  private nearestTarget(owner: Owner, x?: number, y?: number): Fighter | null {
    const f = this.fighter(owner);
    const px = x ?? f.x;
    const py = y ?? f.y;
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - px, t.y - py);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  private relay(owner: Owner, id: string): void {
    if (owner === 'player' && this.api.isOnline && !this.api.isInvasion) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof NatureAvatar) av.flare = 1;
  }

  private shake(ms: number, k: number): void { this.api.scene.cameras.main.shake(ms, k); }

  private aimPoint(owner: Owner): { x: number; y: number } {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return { x: p.worldX, y: p.worldY };
    }
    const t = this.nearestTarget(owner);
    return t ? { x: t.x, y: t.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
  }

  private clampToArena(x: number, y: number, pad = 24): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const ex = bx - ax;
    const ey = by - ay;
    const len2 = ex * ex + ey * ey;
    const u = len2 > 0 ? Phaser.Math.Clamp(((px - ax) * ex + (py - ay) * ey) / len2, 0, 1) : 0;
    return Math.hypot(px - (ax + ex * u), py - (ay + ey * u));
  }

  /** Every Nature hit goes through here — and only on the sim that decides it. */
  private hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return 0;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  private puff(x: number, y: number, r: number, color: number, ms = 450): void {
    this.puffs.push({ x, y, r, born: this.now, color, ms });
  }

  private knock(f: Fighter, dx: number, dy: number, by: Owner, ms = 240): void {
    if (f.netGhost) {
      if (f === this.api.npc) this.relay(by, `ntr-kn:${Math.round(dx)}:${Math.round(dy)}`);
      return;
    }
    if (f.unstoppable) return;
    const sec = ms / 1000;
    this.knocks = this.knocks.filter((k) => k.f !== f);
    this.knocks.push({ f, vx: dx / sec, vy: dy / sec, until: this.now + ms });
  }

  private updateKnocks(dt: number): void {
    const now = this.now;
    this.knocks = this.knocks.filter((k) => now < k.until && this.alive(k.f));
    for (const k of this.knocks) {
      if (k.f !== this.api.player) k.f.earthStunnedUntil = Math.max(k.f.earthStunnedUntil, now + 80);
      (k.f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
      const p = this.clampToArena(k.f.x + k.vx * dt, k.f.y + k.vy * dt);
      k.f.setPosition(p.x, p.y);
    }
  }

  // ── Passive: Cycle of Life ─────────────────────────────────────────────────

  private ensureGrid(): void {
    const b = this.api.bounds;
    const cols = Math.max(1, Math.floor(b.width / CELL));
    const rows = Math.max(1, Math.floor(b.height / CELL));
    if (cols === this.cols && rows === this.rows && this.grass.length === cols * rows) return;
    this.cols = cols;
    this.rows = rows;
    this.gx0 = b.left + (b.width - cols * CELL) / 2;
    this.gy0 = b.top + (b.height - rows * CELL) / 2;
    this.grass = new Float32Array(cols * rows);
    this.grassSeeded = false;
    this.grassDirty = true;
  }

  private cellAt(x: number, y: number): number {
    const c = Math.floor((x - this.gx0) / CELL);
    const r = Math.floor((y - this.gy0) / CELL);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1;
    return r * this.cols + c;
  }

  private cellCentre(i: number): { x: number; y: number } {
    const c = i % this.cols;
    const r = Math.floor(i / this.cols);
    return { x: this.gx0 + (c + 0.5) * CELL, y: this.gy0 + (r + 0.5) * CELL };
  }

  /** Grass level (0…1) under a point. Side-effect free. */
  grassAt(x: number, y: number): number {
    const i = this.cellAt(x, y);
    return i >= 0 ? this.grass[i] : 0;
  }

  /** Share of the arena under grown grass, 0…1. */
  grassCoverage(): number { return this.coverage; }

  /** Photosynthesis power: coverage against the cap, 0…1. Side-effect free. */
  photoPower(): number { return Math.min(1, this.coverage / GRASS_CAP); }

  scorched(): boolean { return this.now < this.scorchedUntil; }

  private recount(): void {
    let n = 0;
    for (let i = 0; i < this.grass.length; i++) if (this.grass[i] >= 0.5) n++;
    this.coverage = this.grass.length ? n / this.grass.length : 0;
  }

  private sprout(i: number, level: number): void {
    if (i < 0 || i >= this.grass.length) return;
    if (this.grass[i] < level) { this.grass[i] = level; this.grassDirty = true; }
  }

  private updateGrass(): void {
    const now = this.now;
    if (now < this.grassTickAt) return;
    this.grassTickAt = now + GRASS_TICK_MS;
    if (this.scorched()) return;
    const n = this.grass.length;
    if (!n) return;
    if (!this.grassSeeded) {
      this.grassSeeded = true;
      for (let k = 0; k < GRASS_START_PATCHES; k++) {
        const i = Math.floor(Math.random() * n);
        this.sprout(i, 0.7);
        for (const j of this.neighbours(i)) if (Math.random() < 0.6) this.sprout(j, 0.4);
      }
    }
    const step = GRASS_GROW * (GRASS_TICK_MS / 1000);
    const room = this.coverage < GRASS_CAP;
    for (let i = 0; i < n; i++) {
      const v = this.grass[i];
      if (v <= 0) continue;
      if (v < 1) {
        const before = v >= 0.5;
        this.grass[i] = Math.min(1, v + step);
        if (before !== this.grass[i] >= 0.5 || Math.floor(v * 4) !== Math.floor(this.grass[i] * 4)) this.grassDirty = true;
      }
      if (room && v >= 0.8 && Math.random() < GRASS_SPREAD_CHANCE) {
        const nb = this.neighbours(i);
        const j = nb[Math.floor(Math.random() * nb.length)];
        if (j !== undefined && this.grass[j] <= 0) this.sprout(j, 0.15);
      }
    }
    if (room && Math.random() < GRASS_SEED_CHANCE) this.sprout(Math.floor(Math.random() * n), 0.2);
    this.recount();
  }

  private neighbours(i: number): number[] {
    const c = i % this.cols;
    const r = Math.floor(i / this.cols);
    const out: number[] = [];
    if (c > 0) out.push(i - 1);
    if (c < this.cols - 1) out.push(i + 1);
    if (r > 0) out.push(i - this.cols);
    if (r < this.rows - 1) out.push(i + this.cols);
    return out;
  }

  /** Eat (clear) the tuft at cell `i`. */
  private eatCell(i: number): void {
    if (i < 0 || i >= this.grass.length) return;
    this.grass[i] = 0;
    this.grassDirty = true;
  }

  private wipeGrass(): void {
    this.grass.fill(0);
    this.coverage = 0;
    this.grassDirty = true;
  }

  // ── Click: Thorn Prod ──────────────────────────────────────────────────────

  doThorn(owner: Owner, tx: number, ty: number): void {
    const a = Math.random() * TAU;
    const d = Math.sqrt(Math.random()) * THORN_SPREAD;
    const p = this.clampToArena(tx + Math.cos(a) * d, ty + Math.sin(a) * d, 10);
    const power = this.grassAt(p.x, p.y) >= THORN_GRASS_LEVEL;
    this.thorns.push({ owner, x: p.x, y: p.y, born: this.now, power, seed: Math.random() * 10 });
    const briar = this.focus(owner, 'briar');
    if (briar && !this.scorched()) this.sprout(this.cellAt(p.x, p.y), BRIAR_GRASS);
    const mine = this.thorns.filter((th) => th.owner === owner);
    if (mine.length > (briar ? BRIAR_THORN_CAP : THORN_CAP)) this.thorns.splice(this.thorns.indexOf(mine[0]), 1);
    const s = this.side(owner);
    if (this.now - s.lastThornSfx > 220) {
      s.lastThornSfx = this.now;
      this.sfx(owner, 'thorn', p.x, 1.1 + Math.random() * 0.3, 0.22);
    }
    if (Math.random() < 0.3) this.avatar(owner)?.play('punch', this.aimOf(owner), 200);
  }

  private thornR(th: Thorn): number {
    const age = this.now - th.born;
    if (!th.power) return THORN_R;
    return THORN_R + (THORN_R_GRASS - THORN_R) * Math.min(1, age / THORN_SWELL_MS);
  }

  private updateThorns(): void {
    const now = this.now;
    this.thorns = this.thorns.filter((th) => now - th.born < this.thornLife(th.owner));
    for (const owner of BOTH) {
      const s = this.side(owner);
      const mine = this.thorns.filter((th) => th.owner === owner && now - th.born >= THORN_GROW_MS * 0.5);
      if (!mine.length) continue;
      for (const t of this.targetsOf(owner)) {
        if (now < (s.thornTickAt.get(t) ?? 0)) continue;
        let dmg = 0;
        for (const th of mine) {
          if (Math.hypot(t.x - th.x, t.y - th.y) > this.thornR(th) + this.bodyR(t) * 0.45) continue;
          dmg = Math.max(dmg, th.power ? THORN_DMG_GRASS : THORN_DMG);
          if (dmg >= THORN_DMG_GRASS) break;
        }
        if (dmg > 0) {
          s.thornTickAt.set(t, now + THORN_TICK_MS);
          this.hurt(owner, t, this.focus(owner, 'drive') ? dmg * DRIVE_THORN_MULT : dmg, t.x, t.y, true);
        }
      }
    }
    // A thorn still growing pokes any cow of its owner standing over it.
    for (const c of this.cows) {
      if (c.state === 'stampede' || now - c.pokedAt < COW_POKE_COOLDOWN_MS) continue;
      for (const th of this.thorns) {
        if (th.owner !== c.owner || now - th.born > THORN_POKE_MS) continue;
        if (Math.hypot(c.x - th.x, c.y - th.y) <= this.thornR(th) + COW_R) { this.stampede(c, th.x, th.y); break; }
      }
    }
  }

  // ── E: Photosynthesis ──────────────────────────────────────────────────────

  doPhoto(owner: Owner): void {
    const f = this.fighter(owner);
    const power = this.photoPower();
    const s = this.side(owner);
    s.beamAt = this.now;
    s.beamPower = power;
    this.avatar(owner)?.play('raise', -Math.PI / 2, 700);
    this.flare(owner);
    this.sfx(owner, 'bloom', f.x, 1, 0.55);
    this.sfx(owner, 'heal', f.x, 1.1, 0.4);
    if (!this.simulates(owner)) return;
    f.heal(Math.round(PHOTO_MIN + (PHOTO_MAX - PHOTO_MIN) * power));
    for (const c of this.cows) if (c.owner === owner) c.hp = Math.min(c.maxHp ?? COW_HP, c.hp + (c.maxHp ?? COW_HP) * PHOTO_ANIMAL_HEAL);
    for (const w of this.wolves) if (w.owner === owner) w.hp = Math.min(w.maxHp ?? WOLF_HP, w.hp + (w.maxHp ?? WOLF_HP) * PHOTO_ANIMAL_HEAL);
  }

  // ── R: Consumerism (the cows) ──────────────────────────────────────────────

  cowCount(owner: Owner): number { return this.cows.filter((c) => c.owner === owner).length; }

  doCows(owner: Owner): void {
    const f = this.fighter(owner);
    const ang = this.aimOf(owner);
    for (const side of this.focus(owner, 'pack') ? Array<number>(PACK_COWS).fill(0) : [-1, 1]) {
      const px = f.x + Math.cos(ang) * 46 - Math.sin(ang) * side * 24;
      const py = f.y + Math.sin(ang) * 46 + Math.cos(ang) * side * 24;
      const p = this.clampToArena(px, py, 30);
      this.addCow(owner, p.x, p.y, false);
      this.puff(p.x, p.y + 8, 22, this.col(owner)(NT.grassLit), 500);
    }
    this.avatar(owner)?.play('clap', ang, 380);
    this.flare(owner);
    this.sfx(owner, 'vine-grow', f.x, 0.9, 0.45);
    this.sfx(owner, 'boing', f.x, 0.6, 0.3);
  }

  private addCow(owner: Owner, x: number, y: number, calf: boolean): Cow | null {
    if (this.cowCount(owner) >= COW_CAP) return null;
    const now = this.now;
    const maxHp = this.focus(owner, 'briar') ? BRIAR_COW_HP : COW_HP;
    const c: Cow = {
      id: this.nextCowId++, owner, x, y, dir: Math.random() < 0.5 ? -1 : 1, hp: maxHp, maxHp,
      fullness: 0, hungryAt: now + COW_FIRST_HUNGER_MS, fedAt: now + COW_FIRST_HUNGER_MS,
      state: 'roam', goalX: x, goalY: y, goalCell: -1, retargetAt: 0, eatUntil: 0, mate: 0, mateUntil: 0,
      vx: 0, vy: 0, stampedeUntil: 0, pokedAt: 0, spookAt: 0, trampled: new Map(), calfAt: calf ? now : 0,
      walk: Math.random() * TAU, flash: 0, seed: Math.random() * 10,
    };
    this.cows.push(c);
    return c;
  }

  private cowScale(c: Cow): number {
    if (!c.calfAt) return 1;
    return 0.55 + 0.45 * Math.min(1, (this.now - c.calfAt) / COW_CALF_GROW_MS);
  }

  private stampede(c: Cow, fromX: number, fromY: number): void {
    const now = this.now;
    let ang = Math.atan2(c.y - fromY, c.x - fromX) + (Math.random() - 0.5) * 1.6;
    if (!Number.isFinite(ang)) ang = Math.random() * TAU;
    c.state = 'stampede';
    c.vx = Math.cos(ang) * COW_STAMPEDE_SPEED;
    c.vy = Math.sin(ang) * COW_STAMPEDE_SPEED;
    c.stampedeUntil = now + (this.focus(c.owner, 'drive') ? DRIVE_MS : COW_STAMPEDE_MS);
    c.spookAt = now + DRIVE_REST_MS;
    c.pokedAt = now;
    c.trampled.clear();
    c.mate = 0;
    this.sfx(c.owner, 'roar', c.x, 1.7, 0.35);
    this.puff(c.x, c.y + 10, 18, this.col(c.owner)(NT.thornLit), 400);
  }

  private nearestGrassCell(x: number, y: number, taken: Set<number>): number {
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < this.grass.length; i++) {
      if (this.grass[i] < 0.5 || taken.has(i)) continue;
      const p = this.cellCentre(i);
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  private cowById(id: number): Cow | undefined { return this.cows.find((c) => c.id === id); }

  private walkTo(c: Cow, x: number, y: number, speed: number, dt: number): boolean {
    const dx = x - c.x;
    const dy = y - c.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) return true;
    const step = Math.min(d, speed * dt);
    c.x += (dx / d) * step;
    c.y += (dy / d) * step;
    if (Math.abs(dx) > 2) c.dir = dx > 0 ? 1 : -1;
    c.walk += dt * speed * 0.12;
    return d - step < 4;
  }

  private updateCows(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    const taken = new Set<number>();
    for (const c of this.cows) if (c.goalCell >= 0) taken.add(c.goalCell);
    for (const c of this.cows) {
      c.flash = Math.max(0, c.flash - dt * 4);
      const hungry = now >= c.hungryAt && c.fullness < 1;
      // Starving: hungry too long without a bite.
      if (hungry && now - c.fedAt > COW_STARVE_GRACE_MS && this.simulates(c.owner)) c.hp -= COW_STARVE_DPS * dt;
      if (c.state === 'stampede') {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.walk += dt * 22;
        c.dir = c.vx >= 0 ? 1 : -1;
        const pad = COW_R + 4;
        if (c.x < b.left + pad) { c.x = b.left + pad; c.vx = Math.abs(c.vx); this.bounceJitter(c); }
        if (c.x > b.right - pad) { c.x = b.right - pad; c.vx = -Math.abs(c.vx); this.bounceJitter(c); }
        if (c.y < b.top + pad) { c.y = b.top + pad; c.vy = Math.abs(c.vy); this.bounceJitter(c); }
        if (c.y > b.bottom - pad) { c.y = b.bottom - pad; c.vy = -Math.abs(c.vy); this.bounceJitter(c); }
        if (Math.random() < dt * 14) this.puff(c.x - c.dir * 14, c.y + 12, 8, this.col(c.owner)(NT.thornLit), 350);
        if (this.focus(c.owner, 'drive')) {
          for (const o of this.cows) {
            if (o.owner !== c.owner || o.state === 'stampede' || now < o.spookAt) continue;
            if (Math.hypot(o.x - c.x, o.y - c.y) <= COW_R * 2) this.stampede(o, c.x, c.y);
          }
        }
        for (const t of this.targetsOf(c.owner)) {
          if (now < (c.trampled.get(t) ?? 0)) continue;
          if (Math.hypot(t.x - c.x, t.y - c.y) > COW_R * this.cowScale(c) + this.bodyR(t)) continue;
          c.trampled.set(t, now + COW_TRAMPLE_CD_MS);
          this.hurt(c.owner, t, (this.focus(c.owner, 'drive') ? DRIVE_TRAMPLE_DMG : COW_TRAMPLE_DMG) * graftDamageMult(c), c.x, c.y);
          if (this.simulates(c.owner)) {
            const sp = Math.hypot(c.vx, c.vy) || 1;
            this.knock(t, (c.vx / sp) * COW_TRAMPLE_KNOCK, (c.vy / sp) * COW_TRAMPLE_KNOCK, c.owner);
          }
          this.sfx(c.owner, 'hit-medium', t.x, 0.8, 0.4);
          this.shake(90, 0.004);
        }
        if (now >= c.stampedeUntil) { c.state = 'roam'; c.retargetAt = 0; }
        continue;
      }
      if (c.state === 'eat') {
        c.walk += dt * 0.8;
        if (now >= c.eatUntil) {
          c.state = 'roam';
          if (this.grass[c.goalCell] >= 0.3) {
            this.eatCell(c.goalCell);
            c.fullness = Math.min(1, c.fullness + COW_BITE_FULL);
            c.fedAt = now;
            if (this.simulates(c.owner)) c.hp = Math.min(c.maxHp ?? COW_HP, c.hp + COW_BITE_HEAL);
          }
          c.goalCell = -1;
          c.retargetAt = 0;
        }
        continue;
      }
      if (c.state === 'mate') {
        const m = this.cowById(c.mate);
        if (!m || m.state !== 'mate') { c.state = 'roam'; c.mate = 0; continue; }
        c.dir = m.x > c.x ? 1 : -1;
        if (now >= c.mateUntil) {
          // The lower id of the pair delivers the calf, once.
          if (c.id < m.id) {
            const calf = this.addCow(c.owner, (c.x + m.x) / 2, (c.y + m.y) / 2 + 10, true);
            if (calf) {
              this.puff(calf.x, calf.y + 6, 20, this.col(c.owner)(NT.lotusLit), 600);
              this.sfx(c.owner, 'sparkle', calf.x, 1.3, 0.35);
            }
          }
          c.state = 'roam';
          c.fullness = 0;
          c.hungryAt = now + COW_SATED_MS;
          c.fedAt = c.hungryAt;
          c.mate = 0;
          c.retargetAt = 0;
        }
        continue;
      }
      // Roaming: look for food when hungry, a mate when full, otherwise amble.
      if (c.fullness >= 1 && (!c.calfAt || now - c.calfAt > COW_CALF_GROW_MS)) {
        const m = this.findMate(c);
        if (m) {
          if (this.walkTo(c, m.x - (m.x > c.x ? 22 : -22), m.y, COW_GRAZE, dt) && Math.hypot(m.x - c.x, m.y - c.y) < 40) {
            c.state = 'mate';
            m.state = 'mate';
            c.mate = m.id;
            m.mate = c.id;
            c.mateUntil = m.mateUntil = now + COW_MATE_MS;
            m.goalCell = c.goalCell = -1;
            this.loves.push({ x: (c.x + m.x) / 2, y: (c.y + m.y) / 2 - 20, born: now });
            this.sfx(c.owner, 'dream-chime', c.x, 1.2, 0.3);
          }
          continue;
        }
      }
      if (hungry) {
        if (c.goalCell < 0 || this.grass[c.goalCell] < 0.5 || now >= c.retargetAt) {
          if (c.goalCell >= 0) taken.delete(c.goalCell);
          c.goalCell = this.nearestGrassCell(c.x, c.y, taken);
          if (c.goalCell >= 0) taken.add(c.goalCell);
          c.retargetAt = now + 1500;
        }
        if (c.goalCell >= 0) {
          const p = this.cellCentre(c.goalCell);
          if (this.walkTo(c, p.x, p.y - 4, COW_GRAZE, dt)) {
            c.state = 'eat';
            c.eatUntil = now + COW_EAT_MS;
          }
          continue;
        }
      }
      if (now >= c.retargetAt || this.walkTo(c, c.goalX, c.goalY, COW_WALK, dt)) {
        if (now >= c.retargetAt) {
          const a = Math.random() * TAU;
          const p = this.clampToArena(c.x + Math.cos(a) * 90, c.y + Math.sin(a) * 70, 36);
          c.goalX = p.x;
          c.goalY = p.y;
          c.retargetAt = now + 2200 + Math.random() * 1800;
        }
      }
    }
    // Deaths: starved or killed.
    for (let i = this.cows.length - 1; i >= 0; i--) {
      const c = this.cows[i];
      if (c.hp > 0) continue;
      this.puff(c.x, c.y, 24, this.col(c.owner)(NT.cowShade), 600);
      this.sfx(c.owner, 'death-npc', c.x, 1.6, 0.25);
      this.cows.splice(i, 1);
    }
  }

  private bounceJitter(c: Cow): void {
    const a = Math.atan2(c.vy, c.vx) + (Math.random() - 0.5) * 0.9;
    c.vx = Math.cos(a) * COW_STAMPEDE_SPEED;
    c.vy = Math.sin(a) * COW_STAMPEDE_SPEED;
    this.sfx(c.owner, 'land', c.x, 0.8, 0.2);
  }

  private findMate(c: Cow): Cow | null {
    let best: Cow | null = null;
    let bd = Infinity;
    for (const m of this.cows) {
      if (m === c || m.owner !== c.owner || m.state !== 'roam' || m.fullness < 1) continue;
      if (m.calfAt && this.now - m.calfAt < COW_CALF_GROW_MS) continue;
      const d = Math.hypot(m.x - c.x, m.y - c.y);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  // ── F: Predation (the red wolf) ────────────────────────────────────────────

  doWolf(owner: Owner): void {
    const f = this.fighter(owner);
    const ang = this.aimOf(owner);
    const p = this.clampToArena(f.x + Math.cos(ang) * 40, f.y + Math.sin(ang) * 40, 30);
    const mine = this.wolves.filter((w) => w.owner === owner);
    if (mine.length >= this.wolfCap(owner)) this.wolves.splice(this.wolves.indexOf(mine[0]), 1);
    const now = this.now;
    const hungryAt = now + this.wolfHunger(owner, WOLF_FIRST_HUNGER_MS);
    this.wolves.push({
      owner, x: p.x, y: p.y, dir: Math.cos(ang) >= 0 ? 1 : -1, hp: WOLF_HP,
      hungryAt, fedAt: hungryAt,
      state: 'fight', prey: 0, eatUntil: 0, biteAt: 0, nextBiteAt: now + 400, frenzyUntil: 0, run: 0, flash: 0, born: now,
    });
    this.puff(p.x, p.y + 6, 26, this.col(owner)(NT.wolfDark), 500);
    this.avatar(owner)?.play('slam', ang, 420);
    this.flare(owner);
    this.sfx(owner, 'beast-transform', p.x, 1.2, 0.45);
    this.sfx(owner, 'roar', p.x, 1.4, 0.4);
  }

  private moveWolf(w: Wolf, x: number, y: number, speed: number, dt: number, stopAt = 0): number {
    const dx = x - w.x;
    const dy = y - w.y;
    const d = Math.hypot(dx, dy);
    if (d > stopAt) {
      const step = Math.min(d - stopAt, speed * dt);
      w.x += (dx / d) * step;
      w.y += (dy / d) * step;
      w.run += dt * speed * 0.09;
    }
    if (Math.abs(dx) > 2) w.dir = dx > 0 ? 1 : -1;
    const p = this.clampToArena(w.x, w.y, 20);
    w.x = p.x;
    w.y = p.y;
    return d;
  }

  private nearestCow(x: number, y: number): Cow | null {
    let best: Cow | null = null;
    let bd = Infinity;
    for (const c of this.cows) {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  private updateWolves(dt: number): void {
    const now = this.now;
    for (const w of this.wolves) {
      w.flash = Math.max(0, w.flash - dt * 4);
      const sim = this.simulates(w.owner);
      const hungry = now >= w.hungryAt;
      if (hungry && now - w.fedAt > WOLF_STARVE_GRACE_MS && sim) w.hp -= WOLF_STARVE_DPS * dt;
      const ratio = w.hp / (w.maxHp ?? WOLF_HP);
      if (w.state === 'eat') {
        if (now >= w.eatUntil) { w.state = 'fight'; w.prey = 0; }
        continue;
      }
      if (w.state !== 'flee' && ratio < WOLF_FLEE_AT) w.state = 'flee';
      if (w.state === 'flee' && ratio >= WOLF_BRAVE_AT) w.state = 'fight';
      // Hungry, or hurt and on the run: go for a cow if there is one.
      const wantsMeat = hungry || w.state === 'flee';
      const cow = wantsMeat ? (this.cowById(w.prey) ?? this.nearestCow(w.x, w.y)) : null;
      if (cow) {
        w.prey = cow.id;
        if (this.moveWolf(w, cow.x, cow.y, WOLF_HUNT_SPEED, dt, 10) < COW_R + WOLF_R) {
          // The kill.
          cow.hp = 0;
          w.state = 'eat';
          w.eatUntil = now + WOLF_EAT_MS;
          w.biteAt = now;
          w.hungryAt = now + this.wolfHunger(w.owner, WOLF_SATED_MS);
          if (this.focus(w.owner, 'pack')) w.frenzyUntil = w.eatUntil + PACK_FRENZY_MS;
          w.fedAt = w.hungryAt;
          if (sim) w.hp = w.maxHp ?? WOLF_HP;
          this.puff(cow.x, cow.y, 22, this.col(w.owner)(NT.heart), 500);
          this.sfx(w.owner, 'claw', cow.x, 0.8, 0.5);
          this.sfx(w.owner, 'trap-snap', cow.x, 0.9, 0.35);
        }
        continue;
      }
      w.prey = 0;
      const t = this.nearestTarget(w.owner, w.x, w.y);
      if (w.state === 'flee') {
        if (t) {
          const away = Math.atan2(w.y - t.y, w.x - t.x);
          this.moveWolf(w, w.x + Math.cos(away) * 120, w.y + Math.sin(away) * 120, WOLF_FLEE_SPEED, dt);
        }
        continue;
      }
      if (!t) {
        const home = this.fighter(w.owner);
        if (this.alive(home)) this.moveWolf(w, home.x, home.y, WOLF_SPEED * 0.6, dt, 60);
        continue;
      }
      const reach = WOLF_REACH + this.bodyR(t) * 0.5;
      const frenzy = now < w.frenzyUntil;
      const d = this.moveWolf(w, t.x, t.y, WOLF_SPEED * (frenzy ? PACK_FRENZY_SPEED : 1), dt, reach * 0.7);
      if (d <= reach && now >= w.nextBiteAt) {
        w.nextBiteAt = now + (frenzy ? PACK_FRENZY_BITE_MS : WOLF_BITE_MS);
        w.biteAt = now;
        const dealt = this.hurt(w.owner, t, WOLF_BITE_DMG * graftDamageMult(w), w.x, w.y);
        if (dealt > 0) w.hp = Math.min(w.maxHp ?? WOLF_HP, w.hp + dealt * WOLF_BITE_HEAL * 0.25);
        this.sfx(w.owner, 'claw', t.x, 1.1, 0.4);
      }
    }
    for (let i = this.wolves.length - 1; i >= 0; i--) {
      const w = this.wolves[i];
      if (w.hp > 0) continue;
      this.puff(w.x, w.y, 26, this.col(w.owner)(NT.wolfDark), 600);
      this.sfx(w.owner, 'ghost-wail', w.x, 1.6, 0.25);
      this.wolves.splice(i, 1);
    }
  }

  /** Enemy shots stop on a cow or the wolf (both sims); the animal takes the hit. */
  blocksProjectile(p: Projectile): boolean {
    if (!p.active || p.isHeal) return false;
    if (!this.cows.length && !this.wolves.length) return false;
    const holder: Owner = p.isFromPlayer ? 'npc' : 'player';
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    const r = body ? Phaser.Math.Clamp(Math.min(body.halfWidth, body.halfHeight), 3, 14) : 4;
    const px = p.x - (body?.deltaX() ?? 0);
    const py = p.y - (body?.deltaY() ?? 0);
    const dmg = Math.max(1, p.damage || 0);
    for (const c of this.cows) {
      if (c.owner !== holder) continue;
      if (this.segDist(c.x, c.y, px, py, p.x, p.y) > COW_R * this.cowScale(c) + r) continue;
      c.hp -= dmg;
      c.flash = 1;
      this.sfx(holder, 'hit-light', c.x, 0.7, 0.3);
      p.setActive(false).setVisible(false);
      body?.stop();
      return true;
    }
    for (const w of this.wolves) {
      if (w.owner !== holder) continue;
      if (this.segDist(w.x, w.y, px, py, p.x, p.y) > WOLF_R + r) continue;
      w.hp -= dmg;
      w.flash = 1;
      this.sfx(holder, 'hit-light', w.x, 0.9, 0.3);
      p.setActive(false).setVisible(false);
      body?.stop();
      return true;
    }
    return false;
  }

  private sweepProjectiles(): void {
    if (!this.cows.length && !this.wolves.length) return;
    const group = this.api.projectiles;
    if (!group) return;
    for (const obj of group.getChildren()) this.blocksProjectile(obj as Projectile);
  }

  /** Ruin's spikes and Gravity's Harvest: enemy cows and wolves in the circle are gone. */
  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    const keep = (o: Cow | Wolf, r: number): boolean => {
      if (o.owner === exceptOwner || o.hp <= 0 || Math.hypot(o.x - x, o.y - y) > radius + r) return true;
      report?.(o.x, o.y);
      n++;
      return false;
    };
    this.cows = this.cows.filter((c) => keep(c, COW_R));
    this.wolves = this.wolves.filter((w) => keep(w, WOLF_R));
    return n;
  }

  /**
   * Splice's Graft: enemy cows and wolves in the circle join the caster's herd (a stampede, a
   * mating or a hunt is called off); the caster's own get tougher and hit harder.
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    const take = (o: Cow | Wolf, r: number, base: number, flip: () => void): void => {
      if (o.hp <= 0 || Math.hypot(o.x - x, o.y - y) > radius + r) return;
      if (o.owner !== caster) {
        if (!dryRun) { o.owner = caster; flip(); }
        report?.(o.x, o.y, true);
        n++;
      } else if (dryRun) {
        if (graftStacks(o) >= GRAFT_MAX_STACKS) return;
        report?.(o.x, o.y, false);
        n++;
      } else if (graftBoost(o)) {
        o.maxHp = (o.maxHp ?? base) * GRAFT_HP_MULT;
        o.hp *= GRAFT_HP_MULT;
        report?.(o.x, o.y, false);
        n++;
      }
    };
    for (const c of this.cows) {
      take(c, COW_R, COW_HP, () => {
        c.state = 'roam';
        c.mate = 0;
        c.stampedeUntil = 0;
        c.trampled = new Map();
        c.vx = 0; c.vy = 0;
        c.retargetAt = 0;
      });
    }
    for (const w of this.wolves) {
      take(w, WOLF_R, WOLF_HP, () => {
        if (w.state !== 'eat') w.state = 'fight';
        w.prey = 0;
      });
    }
    return n;
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    const victim = this.other(attacker);
    for (const c of this.cows) {
      if (c.owner === victim && Math.hypot(c.x - x, c.y - y) <= radius + COW_R) { c.hp -= damage; c.flash = 1; }
    }
    for (const w of this.wolves) {
      if (w.owner === victim && Math.hypot(w.x - x, w.y - y) <= radius + WOLF_R) { w.hp -= damage; w.flash = 1; }
    }
  }

  // ── Q: Natural Apocalypse ──────────────────────────────────────────────────

  apocalypseRaging(owner: Owner): boolean { return this.apocs.some((a) => a.owner === owner); }

  doApocalypse(owner: Owner): void {
    const b = this.api.bounds;
    const now = this.now;
    // It kills all of your plants and scalds the earth.
    this.thorns = this.thorns.filter((th) => th.owner !== owner);
    this.wipeGrass();
    this.scorchedUntil = now + SCORCH_MS;
    this.apocs.push({
      owner, born: now, nextStrikeAt: now + 250, quakes: 0, nextChunkAt: now + CHUNK_FROM, lava: 0,
      vx: b.centerX + (Math.random() - 0.5) * b.width * 0.3, vy: b.top + 30,
    });
    this.avatar(owner)?.play('raise', -Math.PI / 2, 1000);
    this.flare(owner);
    this.sfx(owner, 'quake', b.centerX, 0.7, 0.8);
    this.sfx(owner, 'thunder', b.centerX, 0.8, 0.6);
    this.shake(600, 0.01);
  }

  private apocTargetPoint(owner: Owner, jitter: number): { x: number; y: number } {
    const b = this.api.bounds;
    const foes = this.targetsOf(owner);
    if (foes.length && Math.random() < 0.65) {
      const t = foes[Math.floor(Math.random() * foes.length)];
      const a = Math.random() * TAU;
      const d = Math.random() * jitter;
      return this.clampToArena(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, 20);
    }
    return { x: b.left + 40 + Math.random() * (b.width - 80), y: b.top + 80 + Math.random() * (b.height - 120) };
  }

  private updateApocalypse(): void {
    const now = this.now;
    for (let i = this.apocs.length - 1; i >= 0; i--) {
      const ap = this.apocs[i];
      const age = now - ap.born;
      if (age >= APOC_MS) { this.apocs.splice(i, 1); continue; }
      // Lightning.
      if (now >= ap.nextStrikeAt) {
        ap.nextStrikeAt = now + STRIKE_GAP_MS;
        const p = this.apocTargetPoint(ap.owner, 60);
        this.strikes.push({ owner: ap.owner, x: p.x, y: p.y, at: now + STRIKE_WARN_MS, done: false, seed: Math.random() * 10 });
      }
      // Quake lines, each through a foe.
      while (ap.quakes < QUAKE_AT.length && age >= QUAKE_AT[ap.quakes]) {
        ap.quakes++;
        const p = this.apocTargetPoint(ap.owner, 20);
        const a = Math.random() * Math.PI;
        const h = QUAKE_LEN / 2;
        const A = this.clampToArena(p.x - Math.cos(a) * h, p.y - Math.sin(a) * h, 8);
        const B = this.clampToArena(p.x + Math.cos(a) * h, p.y + Math.sin(a) * h, 8);
        this.quakes.push({ owner: ap.owner, ax: A.x, ay: A.y, bx: B.x, by: B.y, born: now, seed: Math.random() * 10 });
        this.sfx(ap.owner, 'quake', p.x, 1, 0.6);
        this.shake(350, 0.009);
      }
      // The volcano: lava pours down from its foot, and it lobs magma chunks.
      while (ap.lava < LAVA_AT.length && age >= LAVA_AT[ap.lava]) {
        const k = ap.lava++;
        const x = ap.vx + (k - 1) * 46 + (Math.random() - 0.5) * 20;
        const y = ap.vy + 70 + k * 46;
        this.pools.push({ owner: ap.owner, x, y, r: splashOf(this.fighter(ap.owner), LAVA_R), born: now, until: ap.born + APOC_MS + LAVA_LINGER_MS, dmg: LAVA_DMG, seed: Math.random() });
        this.sfx(ap.owner, 'sizzle', x, 0.8, 0.4);
      }
      if (age >= CHUNK_FROM && now >= ap.nextChunkAt) {
        ap.nextChunkAt = now + CHUNK_GAP_MS;
        const p = this.apocTargetPoint(ap.owner, 70);
        this.chunks.push({ owner: ap.owner, fx: ap.vx, fy: ap.vy - 20, tx: p.x, ty: p.y, born: now, spin: Math.random() * TAU });
        this.sfx(ap.owner, 'mortar-launch', ap.vx, 0.8, 0.35);
      }
    }
    // Lightning lands.
    for (const s of this.strikes) {
      if (s.done || now < s.at) continue;
      s.done = true;
      this.sfx(s.owner, 'thunder', s.x, 1 + Math.random() * 0.3, 0.45);
      this.sfx(s.owner, 'zap', s.x, 1, 0.3);
      for (const t of this.targetsOf(s.owner)) {
        if (Math.hypot(t.x - s.x, t.y - s.y) <= splashOf(this.fighter(s.owner), STRIKE_R) + this.bodyR(t) * 0.5) this.hurt(s.owner, t, STRIKE_DMG, s.x, s.y);
      }
    }
    this.strikes = this.strikes.filter((s) => !s.done || now - s.at < STRIKE_FLASH_MS);
    // Magma chunks land.
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i];
      if (now - c.born < CHUNK_FLIGHT_MS) continue;
      this.chunks.splice(i, 1);
      this.puff(c.tx, c.ty, splashOf(this.fighter(c.owner), CHUNK_R), NT.lava, 500);
      this.sfx(c.owner, 'explosion-medium', c.tx, 1.1, 0.4);
      this.shake(120, 0.005);
      for (const t of this.targetsOf(c.owner)) {
        if (Math.hypot(t.x - c.tx, t.y - c.ty) <= splashOf(this.fighter(c.owner), CHUNK_R) + this.bodyR(t) * 0.5) this.hurt(c.owner, t, CHUNK_DMG, c.tx, c.ty);
      }
      this.pools.push({ owner: c.owner, x: c.tx, y: c.ty, r: splashOf(this.fighter(c.owner), CHUNK_POOL_R), born: now, until: now + CHUNK_POOL_MS, dmg: LAVA_DMG - 1, seed: Math.random() });
    }
    this.quakes = this.quakes.filter((q) => now - q.born < QUAKE_LIFE_MS);
    this.pools = this.pools.filter((p) => now < p.until);
    // Standing on a crack or in lava hurts, every tick.
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (now < s.hazardTickAt) continue;
      const quakes = this.quakes.filter((q) => q.owner === owner && now - q.born >= QUAKE_OPEN_MS);
      const pools = this.pools.filter((p) => p.owner === owner);
      if (!quakes.length && !pools.length) continue;
      s.hazardTickAt = now + HAZARD_TICK_MS;
      for (const t of this.targetsOf(owner)) {
        let dmg = 0;
        for (const q of quakes) {
          if (this.segDist(t.x, t.y, q.ax, q.ay, q.bx, q.by) <= QUAKE_W + this.bodyR(t) * 0.4) { dmg += QUAKE_DMG; break; }
        }
        let lava = 0;
        for (const p of pools) {
          if (Math.hypot(t.x - p.x, (t.y - p.y) * 1.4) <= p.r + this.bodyR(t) * 0.3) lava = Math.max(lava, p.dmg);
        }
        dmg += lava;
        if (dmg > 0) this.hurt(owner, t, dmg, t.x, t.y, true);
      }
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    this.sides = { player: makeSide(), npc: makeSide() };
    this.cols = this.rows = 0;
    this.grass = new Float32Array(0);
    this.grassSeeded = false;
    this.grassTickAt = 0;
    this.grassDirty = true;
    this.grassDrawnAt = -1e9;
    this.coverage = 0;
    this.scorchedUntil = 0;
    this.thorns = [];
    this.cows = [];
    this.wolves = [];
    this.strikes = [];
    this.quakes = [];
    this.chunks = [];
    this.pools = [];
    this.apocs = [];
    this.knocks = [];
    this.puffs = [];
    this.loves = [];
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.grassGfx, this.groundGfx, this.airGfx, this.skyGfx]) g?.destroy();
    this.grassGfx = this.groundGfx = this.airGfx = this.skyGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.grassGfx) { this.grassGfx = scene.add.graphics().setDepth(3.1); this.grassDirty = true; }
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.3);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.2);
    if (!this.skyGfx) this.skyGfx = scene.add.graphics().setDepth(9.5);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new NatureAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isNature('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isNature('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isNature('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isNature('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isNature('player') || this.isNature('npc')) return false;
    if (this.thorns.length || this.cows.length || this.wolves.length || this.apocs.length || this.strikes.length) return false;
    if (this.quakes.length || this.chunks.length || this.pools.length || this.knocks.length || this.puffs.length) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return true;
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.ensureGrid();
    const now = this.now;
    if (this.isNature('player') || this.isNature('npc')) this.updateGrass();
    this.updateThorns();
    this.updateCows(dt);
    this.updateWolves(dt);
    this.sweepProjectiles();
    this.updateApocalypse();
    this.updateKnocks(dt);
    this.puffs = this.puffs.filter((p) => now - p.born < p.ms);
    this.loves = this.loves.filter((l) => now - l.born < COW_MATE_MS);
    this.draw();
    this.updateAvatars(delta);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private drawGrass(): void {
    const g = this.grassGfx!;
    const now = this.now;
    const scorched = this.scorched();
    if (!this.grassDirty && scorched === this.grassDrawnScorched) return;
    if (now - this.grassDrawnAt < GRASS_REDRAW_MS && scorched === this.grassDrawnScorched) return;
    this.grassDirty = false;
    this.grassDrawnAt = now;
    this.grassDrawnScorched = scorched;
    g.clear();
    const col = this.col(this.isNature('player') ? 'player' : 'npc');
    for (let i = 0; i < this.grass.length; i++) {
      const v = this.grass[i];
      if (v <= 0.05) continue;
      const p = this.cellCentre(i);
      if (v >= 0.5) {
        g.fillStyle(col(NT.grassDark), 0.16 + 0.12 * v);
        g.fillEllipse(p.x, p.y + 4, CELL * 1.25, CELL * 0.8);
      }
      drawGrassTuft(g, col, p.x, p.y + 8, v, i * 0.731, false);
    }
  }

  private draw(): void {
    this.drawGrass();
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const sg = this.skyGfx!;
    gg.clear();
    ag.clear();
    sg.clear();
    const now = this.now;
    const t = this.t;
    const b = this.api.bounds;
    const pc = this.col('player');

    // Scalded earth.
    if (this.scorched()) drawScorch(gg, pc, b, Math.min(1, (this.scorchedUntil - now) / 3000), t);

    // The volcano stands at the top, behind everything on the floor.
    for (const ap of this.apocs) {
      const age = now - ap.born;
      const out = age > APOC_MS - 600 ? (APOC_MS - age) / 600 : 1;
      drawVolcano(gg, this.col(ap.owner), ap.vx, ap.vy, VOLCANO_SCALE * Math.max(0.05, out), age / VOLCANO_RISE_MS, t);
    }
    for (const q of this.quakes) {
      const age = now - q.born;
      const fade = age > QUAKE_LIFE_MS - 500 ? (QUAKE_LIFE_MS - age) / 500 : 1;
      drawQuakeLine(gg, this.col(q.owner), q.ax, q.ay, q.bx, q.by, age / QUAKE_OPEN_MS, fade, t, q.seed);
    }
    for (const p of this.pools) {
      const grow = Math.min(1, (now - p.born) / 400);
      const fade = Math.min(1, (p.until - now) / 500);
      drawLavaPool(gg, this.col(p.owner), p.x, p.y, p.r * grow, t, p.seed, fade);
    }
    for (const th of this.thorns) {
      const age = now - th.born;
      const life = this.thornLife(th.owner);
      const fade = age > life - 500 ? (life - age) / 500 : 1;
      drawThorn(gg, this.col(th.owner), th.x, th.y, this.thornR(th), age / THORN_GROW_MS, th.power, th.seed, fade);
    }
    for (const s of this.strikes) {
      if (!s.done) drawStrikeWarn(gg, s.x, s.y, splashOf(this.fighter(s.owner), STRIKE_R), 1 - (s.at - now) / STRIKE_WARN_MS);
    }
    for (const c of this.chunks) drawChunkWarn(gg, this.col(c.owner), c.tx, c.ty, splashOf(this.fighter(c.owner), CHUNK_R), (now - c.born) / CHUNK_FLIGHT_MS);

    // Animals, back to front.
    const bodies: Array<{ y: number; draw: () => void }> = [];
    for (const c of this.cows) {
      bodies.push({
        y: c.y,
        draw: () => {
          const col = this.col(c.owner);
          const sc = this.cowScale(c);
          const chew = c.state === 'eat' ? 0.6 + 0.4 * Math.sin(t * 9) : 0;
          drawCow(ag, col, c.x, c.y, c.dir, c.walk, sc, 1, chew, c.state === 'stampede', c.seed);
          if (c.flash > 0) { ag.fillStyle(0xffffff, 0.45 * c.flash); ag.fillCircle(c.x, c.y - 2 * sc, 12.5 * sc); }
          if (c.hp < (c.maxHp ?? COW_HP)) drawHpPip(ag, c.x, c.y - 22 * sc, 24 * sc, c.hp / (c.maxHp ?? COW_HP), 0.9);
          if (c.fullness >= 1 && c.state === 'roam') drawHeart(ag, col(NT.heart), c.x, c.y - 28 * sc, 3, 0.6 + 0.3 * Math.sin(t * 5));
          else if (now >= c.hungryAt && now - c.fedAt > COW_STARVE_GRACE_MS) {
            ag.fillStyle(col(NT.hpLow), 0.8);
            ag.fillCircle(c.x, c.y - 28 * sc, 2.5);
          }
        },
      });
    }
    for (const w of this.wolves) {
      bodies.push({
        y: w.y,
        draw: () => {
          const col = this.col(w.owner);
          const bite = w.biteAt ? Math.max(0, 1 - (now - w.biteAt) / 300) : 0;
          drawWolf(ag, col, w.x, w.y, w.dir, w.run, 1.05, 1, w.state === 'eat' ? 0.5 + 0.5 * Math.sin(t * 14) : bite, w.state === 'flee');
          if (now < w.frenzyUntil) { ag.lineStyle(2, 0xff5a3c, 0.55 + 0.35 * Math.sin(t * 16)); ag.strokeCircle(w.x, w.y - 3, 17); }
          if (w.flash > 0) { ag.fillStyle(0xffffff, 0.45 * w.flash); ag.fillCircle(w.x, w.y - 3, 12.6); }
          drawHpPip(ag, w.x, w.y - 22, 26, w.hp / (w.maxHp ?? WOLF_HP), 0.9);
        },
      });
    }
    bodies.sort((a, b2) => a.y - b2.y);
    for (const bd of bodies) bd.draw();
    for (const l of this.loves) {
      const k = (now - l.born) / COW_MATE_MS;
      for (let i = 0; i < 3; i++) {
        const hk = (k * 1.5 + i / 3) % 1;
        drawHeart(ag, pc(NT.heart), l.x + Math.sin(i * 2 + t * 3) * 10, l.y - hk * 26, 3 + hk * 2, (1 - hk) * 0.9);
      }
    }
    for (const p of this.puffs) {
      const k = (now - p.born) / p.ms;
      if (p.color === NT.lava) drawBlast(ag, pc, p.x, p.y, p.r, k);
      else drawDust(ag, p.color, p.x, p.y, p.r, k);
    }
    for (const c of this.chunks) {
      const k = Math.min(1, (now - c.born) / CHUNK_FLIGHT_MS);
      const x = Phaser.Math.Linear(c.fx, c.tx, k);
      const y = Phaser.Math.Linear(c.fy, c.ty, k) - Math.sin(k * Math.PI) * 180;
      drawMagmaChunk(sg, this.col(c.owner), x, y, 9, c.spin + k * 9);
    }
    for (const s of this.strikes) {
      if (s.done) drawLightning(sg, s.x, s.y, b.top - 10, splashOf(this.fighter(s.owner), STRIKE_R), (now - s.at) / STRIKE_FLASH_MS, s.seed);
    }
    // Sunbeams.
    for (const owner of BOTH) {
      const s = this.side(owner);
      const k = (now - s.beamAt) / PHOTO_BEAM_MS;
      if (k >= 0 && k < 1) {
        const f = this.fighter(owner);
        if (this.alive(f)) drawSunbeam(sg, this.col(owner), f.x, f.y, b.top - 10, k, s.beamPower);
      }
    }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { const g = f as Fighter | null; av.update(delta, g?.x ?? 0, g?.y ?? 0, 0); continue; }
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      if (av instanceof NatureAvatar) {
        const k = Math.min(1, delta / 250);
        const beam = this.now - this.side(owner).beamAt < PHOTO_BEAM_MS ? 1 : 0;
        const sunny = Math.max(beam, this.scorched() ? 0 : this.photoPower() * 0.35);
        av.sun += (sunny - av.sun) * k;
        av.wilt += ((this.apocalypseRaging(owner) ? 1 : 0) - av.wilt) * k;
      }
      av.setHold(null, ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isNature('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    // Holding the click keeps the thorns coming.
    if (pointer.leftButtonDown() && p.getCooldownRatio(NATURE_ID.thorn) >= 1) p.castAbility(NATURE_ID.thorn, ctx());
    if (just(eKey)) p.castAbility(NATURE_ID.photo, ctx());
    if (just(rKey)) p.castAbility(NATURE_ID.cows, ctx());
    if (just(fKey)) p.castAbility(NATURE_ID.wolf, ctx());
    if (just(qKey)) p.castAbility(NATURE_ID.apoc, ctx());
  }

  playerVelocity(): { vx: number; vy: number } | null {
    return this.knocks.some((k) => k.f === this.api.player) ? { vx: 0, vy: 0 } : null;
  }

  isPlayerControlLost(): boolean { return this.knocks.some((k) => k.f === this.api.player); }

  /** Online pseudo-casts: anything `ntr-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('ntr-')) return false;
    const [head, a, b] = id.split(':');
    if (head === 'ntr-kn') {
      const dx = Number(a);
      const dy = Number(b);
      if (Number.isFinite(dx) && Number.isFinite(dy)) this.knock(this.api.player, dx, dy, 'npc');
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Grass → Thorn Prod: thorns over grass are bigger and twice as strong, so a target standing
  //     on grass gets thorns straight away (`grassAt`).
  //   Thorn Prod → stampede: a thorn grown under one of its own cows sends it charging — the bot
  //     pokes a cow that stands near the target (`stampedeCow`).
  //   Grass → Photosynthesis: the heal scales with coverage (`photoPower`), so the bot waits for
  //     a green arena unless it is in real trouble.
  //   Grass → Consumerism: cows breed off grass, so the herd goes out when there is grass to eat.
  //   Consumerism → Predation: the wolf eats cows, so it comes once there is a herd (or the
  //     target is close enough to bite).
  //   Natural Apocalypse scalds the grass: thrown when the field is thin, or to finish a foe.

  /** One of `owner`'s calm cows standing near `target`, to poke into a stampede. Side-effect free. */
  stampedeCow(owner: Owner, target: Fighter, within = 200): { x: number; y: number } | null {
    const now = this.now;
    let best: Cow | null = null;
    let bd = within;
    for (const c of this.cows) {
      if (c.owner !== owner || c.state === 'stampede' || now - c.pokedAt < COW_POKE_COOLDOWN_MS) continue;
      const d = Math.hypot(c.x - target.x, c.y - target.y);
      if (d < bd) { bd = d; best = c; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  wolfCount(owner: Owner): number { return this.wolves.filter((w) => w.owner === owner).length; }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const self = b.self;
    const bounds = this.api.bounds;
    const power = this.photoPower();
    const cows = this.cowCount('npc');

    if (!b.skipSpecials) {
      const thin = power < 0.4 || this.scorched();
      if ((thin || t.hp / Math.max(1, t.maxHp) < 0.4) && b.dist < 520) {
        const c = cast(NATURE_ID.apoc, t.x, t.y);
        if (c) return c;
      }
      if (b.hpRatio < 0.35 || (b.hpRatio < 0.75 && power >= 0.55)) {
        const c = cast(NATURE_ID.photo);
        if (c) return c;
      }
      if (cows < 4 && (this.coverage >= 0.15 || cows < 2) && !this.scorched()) {
        const c = cast(NATURE_ID.cows, t.x, t.y);
        if (c) return c;
      }
      if (this.wolfCount('npc') < this.wolfCap('npc') && (cows >= (this.focus('npc', 'pack') ? 1 : 2) || b.dist < 260)) {
        const c = cast(NATURE_ID.wolf, t.x, t.y);
        if (c) return c;
      }
    }

    // Stampede first: a cow next to the target is worth a poke.
    const cow = this.stampedeCow('npc', t);
    let thornCast: string | null = null;
    if (cow) thornCast = cast(NATURE_ID.thorn, cow.x, cow.y);
    else if (b.dist < 460) {
      // Thorns where the target stands — on grass, they hit twice as hard.
      thornCast = cast(NATURE_ID.thorn, b.aimX, b.aimY);
    }

    // A gardener's distance.
    const want = 240;
    if (b.dist < want - 90) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const gx = Phaser.Math.Clamp(self.x + Math.cos(away) * 150, bounds.left + 40, bounds.right - 40);
      const gy = Phaser.Math.Clamp(self.y + Math.sin(away) * 150, bounds.top + 40, bounds.bottom - 40);
      b.moveToward(gx, gy, 10);
    } else if (b.dist > want + 160) {
      b.moveToward(t.x, t.y, want);
    }
    return thornCast;
  }
}
