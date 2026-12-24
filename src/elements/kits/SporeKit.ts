import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { Projectile } from '../../combat/Projectile';
import { GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  MushroomLook, SP, SporeAvatar, SporeColorFn, drawBurstLine, drawChokeSwirl, drawChokeVignette, drawDecomposeAura,
  drawDrone, drawFungalMound, drawHypnoEyes, drawMine, drawMushroom, drawOwnerMark, drawShroomFog, drawSporeCloud,
  drawThread, lookTop, rollLook, seeded,
} from './SporeVisuals';

const BOTH: Owner[] = ['player', 'npc'];
/** The field, and anything hiding in it, is never recoloured by a skin: it has to match. */
const FIELD_COL: SporeColorFn = (c) => c;

export const SPORE_ELEMENT_ID = 'spore';
export const SPORE_ID = {
  burst: 'spore-burst',
  shell: 'spore-shell',
  mine: 'spore-mine',
  decompose: 'spore-decompose',
  field: 'spore-field',
};

// ── Passive: Sporefield ───────────────────────────────────────────────────────
/** Fixed, so the field is the same every match and on both online sims: learn it and you can read it. */
const FIELD_SEED = 0x5bd1e995;
/** Grid spacing of the field (each cell gets one mushroom, jittered). */
const FIELD_STEP = 26;
const FIELD_PAD = 10;
const BUCKET = 32;

// ── Passive: the spore drone ──────────────────────────────────────────────────
const DRONE_HP = 50;
const DRONE_R = 9;
const DRONE_SPEED = 170;
const SCATTER_SPEED = 230;
/** Standing still this long, the drone plants itself. */
const PLANT_AFTER_MS = 320;
const PLANT_MS = 260;
const UNPLANT_MS = 170;
const RESPAWN_MS = 12000;
/** The real drone's tell: a slow swell of the cap, every few seconds. */
const BREATH_PERIOD_MS = 3600;
const BREATH_MS = 750;
/** An enemy standing on a drone stamps on it. */
const TRAMPLE_DPS = 30;
const MV_RELAY_MS = 110;

// ── Click: Spore Burst ────────────────────────────────────────────────────────
const BURST_RANGE = 560;
const BURST_DMG = 9;
const BURST_SHROOM_MS = 2500;
const TRAIL_STEP = 40;
const TRAIL_MS = 1400;
const HIT_CLOUD_R = 46;
const HIT_CLOUD_MS = 2200;
/** Standing in a lingering cloud keeps you Shroomed this much longer, every frame. */
const CLOUD_SHROOM_MS = 900;

// ── E: Shell Game ─────────────────────────────────────────────────────────────
const DECOYS = 3;
const DECOY_MS = 15000;
const DECOY_FADE_MS = 700;
const SCATTER_MIN = 150;
const SCATTER_MAX = 260;
const POP_R = 34;
const POP_SHROOM_MS = 3000;

// ── R: Loaded Spore ───────────────────────────────────────────────────────────
const MINE_MAX = 3;
const MINE_ARM_MS = 500;
const MINE_TRIGGER_PAD = 4;
const MINE_R = 80;
const MINE_DMG = 16;
const MINE_SHROOM_MS = 3000;
const MINE_CLOUD_MS = 2200;

// ── F: Decompose ──────────────────────────────────────────────────────────────
const HEAL_PER_S = 5;

// ── Q: Shroom in a Sporefield ─────────────────────────────────────────────────
const CHOKE_DPS0 = 4;
const CHOKE_DPS_RAMP = 0.5;
const CHOKE_DPS_MAX = 12;
const CHOKE_TICK_MS = 500;

// ── Focuses ───────────────────────────────────────────────────────────────────
/** Minefield: more mines, and one sets off the next. */
const FIELD_MINES = 6;
const FIELD_CHAIN_R = 150;
/** Shell Shock: decoys are bombs, and the real one is thinner. */
const SHOCK_POP_R = 70;
const SHOCK_POP_DMG = 14;
const SHOCK_DRONE_HP = 35;
/** Mycelium: the threads hurt. */
const MYC_HEAL_PER_S = 7;
const MYC_DMG = 4;
const MYC_TICK_MS = 500;
const MYC_HALF_W = 8;
const MYC_BURST_DMG = 6;
const MYC_RESPAWN_MS = 18000;

// ── Enemy bots hunting the drone ──────────────────────────────────────────────
/** Phantom spots a bot suspects with nothing to go on, by difficulty level 0–4. */
const PHANTOMS = [7, 6, 5, 4, 3];
/** How long an Expert / Nightmare must watch a planted drone before reading its breathing. */
const TELL_MS = [Infinity, Infinity, Infinity, 5500, 3000];

interface FieldShroom { x: number; y: number; look: MushroomLook }

interface Drone {
  owner: Owner;
  /** 0 is the real drone; 1…3 are Shell Game decoys. */
  idx: number;
  decoy: boolean;
  x: number; y: number;
  tx: number; ty: number;
  ang: number;
  walk: number;
  /** 0 scuttling … 1 fully planted. */
  pop: number;
  planting: boolean;
  stillMs: number;
  look: MushroomLook;
  /** Online: the look the owner rolled for the next planting. */
  pendingSeed: number | null;
  hp: number;
  flash: number;
  /** Shell Game: running to its scatter point at speed. */
  scatter: boolean;
  until: number;
  born: number;
  breathBase: number;
  /** Field mushrooms standing in front of the planted spot — redrawn over it so it sits in the field. */
  front: FieldShroom[];
  /** Splice's Graft took this decoy from the other side: it outlives its old owner's kit. */
  grafted?: boolean;
}

interface Mine { id: number; owner: Owner; x: number; y: number; armAt: number; cap: number; grafted?: boolean }

interface Cloud {
  owner: Owner; x: number; y: number; r: number; born: number; ms: number; seed: number;
  /** Shroom refresh for non-owners standing inside (0 = just for show). */
  linger: boolean;
}

interface Fx { owner: Owner; kind: 'line'; x0: number; y0: number; x1: number; y1: number; born: number; ms: number; seed: number }

interface Side {
  respawnAt: number;
  decompose: boolean;
  decomposeAt: number;
  healAcc: number;
  threadTickAt: Map<Fighter, number>;
  field: boolean;
  fieldAt: number;
  chokeAt: number;
  mineSeq: number;
  hurtAt: number;
  lastMvAt: number;
  setInvincible: boolean;
  moundLooks: MushroomLook[];
  /** Bot: a cast queued right after Shell Game (`decompose` / `field`), and until when it holds. */
  combo: string | null;
  comboUntil: number;
}

const makeSide = (): Side => ({
  respawnAt: 0, decompose: false, decomposeAt: 0, healAcc: 0, threadTickAt: new Map(), field: false, fieldAt: 0, chokeAt: 0, mineSeq: 0,
  hurtAt: -1e9, lastMvAt: 0, setInvincible: false, moundLooks: [], combo: null, comboUntil: 0,
});

/** A bot's suspicion: somewhere it thinks the drone might be. `ref` is what is really there, if anything. */
interface Suspect { x: number; y: number; ref: Drone | null; w: number; plantedSeenMs: number }

interface Hunter {
  suspects: Suspect[];
  pick: Suspect | null;
  pickUntil: number;
  nextPickAt: number;
  /** Fight / hunt rhythm while the Spore user is only healing. */
  phaseUntil: number;
  hunting: boolean;
}

const makeHunter = (): Hunter => ({ suspects: [], pick: null, pickUntil: 0, nextPickAt: 0, phaseUntil: 0, hunting: false });

/**
 * Spore — a living mushroom warrior. See `src/elements/spore.ts`.
 *
 * - **Sporefield** — a field of big mushrooms (a fixed layout, baked once into a
 *   RenderTexture) covers the arena while anyone plays Spore.
 * - **Spore drone** — a spider-legged mushroom (50 HP). Right-click and drag to walk it; standing
 *   still it plants as a random field mushroom. Projectiles, AoE and enemies standing on it hurt
 *   it; dead, a new one walks out 12s later. Only the real drone breathes.
 * - **Spore Burst** — hitscan line, trail of clouds, a lingering hit cloud; Shrooms.
 * - **Shell Game** — 3 decoys (1 HP, 15s) scatter with the drone; a popped decoy Shrooms its killer.
 * - **Loaded Spore** — a near-invisible mine; stepping on it bursts a Shrooming, damaging cloud.
 * - **Decompose** — heal over time until the drone dies (threads run to the drone and every decoy).
 * - **Shroom in a Sporefield** — rooted, invulnerable, no attacks; a ramping choke on the enemy;
 *   ends only when the drone dies.
 *
 * Shroomed is `Fighter.shroomedUntil` (mirrored online as `shroomed`). Hits on drones are decided
 * by the attacker's sim (attacker-authoritative). Online relays, all `spr-`: about the sender's own
 * drone — `mv:x:y`, `pl:x:y:seed`, `hp:n`, `dd`, `dr:x:y`, `e:…` (decoys), `mx:id` (mine went off);
 * about the receiver's drone — `dh:dmg`, `dp:idx` (decoy popped).
 *
 * Enemy bots never read the real drone's position: they keep suspects (what they saw scuttle,
 * what they stumbled close to, and phantom spots) and guess, weighted by difficulty — see `tickHunter`.
 */
export class SporeKit implements KitModule {
  readonly id = SPORE_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: SporeColorFn;
  private readonly ncol: SporeColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private fieldRt: Phaser.GameObjects.RenderTexture | null = null;
  private fieldKey = '';
  private field: FieldShroom[] = [];
  private buckets = new Map<number, FieldShroom[]>();
  private droneGfx: Phaser.GameObjects.Graphics | null = null;
  private fogGfx: Phaser.GameObjects.Graphics | null = null;
  private threadGfx: Phaser.GameObjects.Graphics | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private moundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private drones: Drone[] = [];
  private mines: Mine[] = [];
  private clouds: Cloud[] = [];
  private fx: Fx[] = [];
  private hunter: Hunter = makeHunter();
  private fogShown = 0;
  private chokeShown = 0;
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
  private other(owner: Owner): Owner { return owner === 'player' ? 'npc' : 'player'; }
  private col(owner: Owner): SporeColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }

  private focus(owner: Owner, name: 'minefield' | 'shellshock' | 'mycelium'): boolean {
    return this.api.hasFocus(owner, `spore-${name}`);
  }
  private mineMax(owner: Owner): number { return this.focus(owner, 'minefield') ? FIELD_MINES : MINE_MAX; }
  private droneHp(owner: Owner): number { return this.focus(owner, 'shellshock') ? SHOCK_DRONE_HP : DRONE_HP; }
  private respawnMs(owner: Owner): number { return this.focus(owner, 'mycelium') ? MYC_RESPAWN_MS : RESPAWN_MS; }
  private burstDmg(owner: Owner): number { return this.focus(owner, 'mycelium') ? MYC_BURST_DMG : BURST_DMG; }

  private isSpore(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === SPORE_ELEMENT_ID : this.api.npcElementId === SPORE_ELEMENT_ID;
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

  private nearestTarget(owner: Owner, x: number, y: number): Fighter | null {
    let best: Fighter | null = null;
    let bd = Infinity;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  /** Online: a relay to the other sim (any side may send; see the class note for who means what). */
  private send(id: string): void {
    if (this.online) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof SporeAvatar) av.flare = 1;
  }

  private aimPoint(owner: Owner): { x: number; y: number } {
    const f = this.fighter(owner);
    if (owner === 'player' && this.simulates('player')) {
      const p = this.api.pointer;
      return { x: p.worldX, y: p.worldY };
    }
    const t = this.nearestTarget(owner, f.x, f.y);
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

  /** Every Spore hit on a fighter goes through here — and only on the sim that decides it. */
  private hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return 0;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  private shroom(f: Fighter, ms: number): void {
    if (!this.alive(f)) return;
    const prev = f.shroomedUntil;
    f.shroomedUntil = Math.max(f.shroomedUntil, Date.now() + ms);
    if (prev < Date.now()) Sfx.playAt('status-confuse', f.x, { rate: 1.2, volume: 0.35 });
  }

  private isShroomed(f: Fighter | null | undefined): boolean { return !!f && Date.now() < f.shroomedUntil; }

  private cloud(owner: Owner, x: number, y: number, r: number, ms: number, linger: boolean): void {
    this.clouds.push({ owner, x, y, r, born: this.now, ms, seed: Math.random() * 10, linger });
  }

  // ── Public reads (also the bot synergy reads) ──────────────────────────────

  /** `owner`'s real drone, alive, or null. */
  realDrone(owner: Owner): Drone | null {
    return this.drones.find((d) => d.owner === owner && !d.decoy) ?? null;
  }

  hasDrone(owner: Owner): boolean { return !!this.realDrone(owner); }
  decomposing(owner: Owner): boolean { return this.side(owner).decompose; }
  inField(owner: Owner): boolean { return this.side(owner).field; }

  private decoysOf(owner: Owner): Drone[] { return this.drones.filter((d) => d.owner === owner && d.decoy); }
  private planted(d: Drone): boolean { return d.pop >= 1 && !d.planting; }

  // ── The sporefield ─────────────────────────────────────────────────────────

  private wantField(): boolean { return this.isSpore('player') || this.isSpore('npc'); }

  private bakeField(): void {
    const b = this.api.bounds;
    const key = `${b.left}:${b.top}:${b.width}:${b.height}`;
    if (this.fieldRt && this.fieldKey === key) return;
    this.fieldRt?.destroy();
    this.fieldRt = null;
    this.fieldKey = key;
    const rand = seeded(FIELD_SEED);
    const list: FieldShroom[] = [];
    // A room much bigger than the duel arena gets a sparser grid, so the bake stays bounded.
    const step = FIELD_STEP * Math.max(1, Math.sqrt((b.width * b.height) / (900 * 600)));
    for (let y = b.top + FIELD_PAD; y < b.bottom - 2; y += step) {
      for (let x = b.left + FIELD_PAD; x < b.right - FIELD_PAD; x += step) {
        const jx = x + (rand() - 0.5) * step * 0.95;
        const jy = y + (rand() - 0.5) * step * 0.95;
        list.push({ x: jx, y: jy, look: rollLook(rand) });
      }
    }
    list.sort((a, c) => a.y - c.y);
    this.field = list;
    this.buckets.clear();
    for (const m of list) {
      const k = this.bucketKey(m.x, m.y);
      let arr = this.buckets.get(k);
      if (!arr) { arr = []; this.buckets.set(k, arr); }
      arr.push(m);
    }
    const { scene } = this.api;
    // Baked at 2× (less for a huge room) and shown scaled back down, so it stays as crisp as the
    // live-drawn drones. Covers the arena bounds, which can be larger than the screen.
    const res = Math.min(2, 4096 / Math.max(b.width, b.height, 1));
    const g = scene.make.graphics({}, false);
    g.setScale(res);
    g.setPosition(-b.left * res, -b.top * res);
    g.fillStyle(SP.soil, 1);
    g.fillRect(b.left, b.top, b.width, b.height);
    const r2 = seeded(FIELD_SEED ^ 0x9e37);
    for (let i = 0; i < 70; i++) {
      g.fillStyle(i % 3 ? SP.soilLit : SP.moss, 0.5);
      g.fillEllipse(b.left + r2() * b.width, b.top + r2() * b.height, 40 + r2() * 90, 20 + r2() * 50);
    }
    for (const m of list) drawMushroom(g, FIELD_COL, m.x, m.y, m.look, 1);
    const rt = scene.add.renderTexture(b.left, b.top, Math.ceil(b.width * res), Math.ceil(b.height * res))
      .setOrigin(0, 0).setScale(1 / res).setDepth(0.5);
    rt.draw(g);
    g.destroy();
    this.fieldRt = rt;
  }

  private bucketKey(x: number, y: number): number { return Math.floor(x / BUCKET) * 1000 + Math.floor(y / BUCKET); }

  /** Field mushrooms standing in front of (and overlapping) a mushroom planted at (x, y). */
  private frontOf(x: number, y: number, look: MushroomLook): FieldShroom[] {
    const out: FieldShroom[] = [];
    const reachX = look.capR + 10;
    const bx0 = Math.floor((x - reachX) / BUCKET), bx1 = Math.floor((x + reachX) / BUCKET);
    const by0 = Math.floor(y / BUCKET), by1 = Math.floor((y + 50) / BUCKET);
    for (let bx = bx0; bx <= bx1; bx++) {
      for (let by = by0; by <= by1; by++) {
        for (const m of this.buckets.get(bx * 1000 + by) ?? []) {
          if (m.y <= y) continue;
          if (Math.abs(m.x - x) > m.look.capR + look.capR + 2) continue;
          if (m.y - lookTop(m.look) > y + 3) continue;
          out.push(m);
        }
      }
    }
    out.sort((a, c) => a.y - c.y);
    return out;
  }

  // ── The drones ─────────────────────────────────────────────────────────────

  private makeDrone(owner: Owner, idx: number, x: number, y: number): Drone {
    const now = this.now;
    return {
      owner, idx, decoy: idx > 0, x, y, tx: x, ty: y, ang: 0, walk: Math.random(), pop: 0, planting: false, stillMs: 0,
      look: rollLook(Math.random), pendingSeed: null, hp: idx > 0 ? 1 : this.droneHp(owner), flash: 0, scatter: false, until: 0,
      born: now, breathBase: now + Math.random() * BREATH_PERIOD_MS, front: [],
    };
  }

  private spawnDrone(owner: Owner, x: number, y: number, walkTo?: { x: number; y: number }): Drone {
    this.drones = this.drones.filter((d) => !(d.owner === owner && !d.decoy));
    const p = this.clampToArena(x, y);
    const d = this.makeDrone(owner, 0, p.x, p.y);
    const to = walkTo ?? this.clampToArena(p.x + (Math.random() - 0.5) * 180, p.y + (Math.random() - 0.5) * 180);
    this.setTarget(d, to.x, to.y);
    this.drones.push(d);
    this.side(owner).respawnAt = 0;
    return d;
  }

  private setTarget(d: Drone, x: number, y: number): void {
    const p = this.clampToArena(x, y, 14);
    d.tx = p.x;
    d.ty = p.y;
    if (Math.hypot(p.x - d.x, p.y - d.y) > 4) {
      d.planting = false;
      d.stillMs = 0;
    }
  }

  /** Make sure each Spore side has its drone (or a respawn timer running). */
  private ensureDrones(): void {
    const now = this.now;
    for (const owner of BOTH) {
      if (!this.isSpore(owner)) {
        if (this.drones.some((d) => d.owner === owner && !d.grafted)) this.drones = this.drones.filter((d) => d.owner !== owner || d.grafted);
        continue;
      }
      if (this.realDrone(owner)) continue;
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.alive(f)) continue;
      if (s.respawnAt === 0) {
        // First drone of the match: it walks straight out.
        if (this.simulates(owner)) this.respawn(owner);
        else this.spawnDrone(owner, f.x, f.y, { x: f.x, y: f.y });
      } else if (now >= s.respawnAt + (this.simulates(owner) ? 0 : 2000)) {
        if (this.simulates(owner)) this.respawn(owner);
        else this.spawnDrone(owner, f.x, f.y, { x: f.x, y: f.y });
      }
    }
  }

  private respawn(owner: Owner): void {
    const f = this.fighter(owner);
    const to = owner === 'npc' ? this.hideSpot(owner) : undefined;
    const d = this.spawnDrone(owner, f.x, f.y + 8, to);
    if (owner === 'player') this.send(`spr-dr:${Math.round(d.x)}:${Math.round(d.y)}`);
    this.sfx(owner, 'burrow', f.x, 1.4, owner === 'player' ? 0.35 : 0.2);
  }

  /** A spot in the field far from `owner`'s enemy, for the bot to hide its drone. */
  private hideSpot(owner: Owner): { x: number; y: number } {
    const b = this.api.bounds;
    const foe = this.nearestTarget(owner, this.fighter(owner).x, this.fighter(owner).y);
    let best = { x: b.centerX, y: b.centerY };
    let bd = -1;
    for (let i = 0; i < 12; i++) {
      const p = { x: b.left + 40 + Math.random() * (b.width - 80), y: b.top + 40 + Math.random() * (b.height - 80) };
      const d = foe ? Math.hypot(p.x - foe.x, p.y - foe.y) : Math.random();
      if (d > bd) { bd = d; best = p; }
    }
    return best;
  }

  private updateDrones(dt: number): void {
    const now = this.now;
    for (const d of this.drones) {
      d.flash = Math.max(0, d.flash - dt * 5);
      let dist = Math.hypot(d.tx - d.x, d.ty - d.y);
      // A nudge of a few px does not uproot a planted mushroom (a jittery drag would re-roll its look).
      if (dist <= 4 && d.pop > 0) { d.tx = d.x; d.ty = d.y; dist = 0; }
      if (dist > 1.5) {
        // Scuttling: unplant first (it pops back up), then walk.
        if (d.pop > 0) {
          d.pop = Math.max(0, d.pop - (dt * 1000) / UNPLANT_MS);
          d.planting = false;
        } else {
          const sp = (d.scatter ? SCATTER_SPEED : DRONE_SPEED) * (d.owner === 'npc' && !this.simulates('npc') ? 1.25 : 1);
          const step = Math.min(dist, sp * dt);
          d.x += ((d.tx - d.x) / dist) * step;
          d.y += ((d.ty - d.y) / dist) * step;
          d.ang = Math.atan2(d.ty - d.y, d.tx - d.x);
          d.walk = (d.walk + dt * 3.2) % 1;
        }
        d.stillMs = 0;
        if (d.owner === 'player' && !d.decoy && d.pop === 0 && now - this.side('player').lastMvAt >= MV_RELAY_MS) {
          this.side('player').lastMvAt = now;
          this.send(`spr-mv:${Math.round(d.tx)}:${Math.round(d.ty)}`);
        }
        continue;
      }
      d.scatter = false;
      if (d.pop >= 1) continue;
      d.stillMs += dt * 1000;
      // A drone the other sim owns waits for its owner's planting (and the look it rolled).
      const remote = !this.simulates(d.owner) && !d.decoy;
      if (!d.planting && d.stillMs >= PLANT_AFTER_MS && (!remote || d.pendingSeed !== null || d.stillMs > 2500)) this.beginPlant(d);
      if (d.planting) {
        d.pop = Math.min(1, d.pop + (dt * 1000) / PLANT_MS);
        if (d.pop >= 1) d.planting = false;
      }
    }
  }

  private beginPlant(d: Drone): void {
    const seed = d.pendingSeed ?? Math.floor(Math.random() * 1e9);
    d.pendingSeed = null;
    d.look = rollLook(seeded(seed));
    d.front = this.frontOf(d.x, d.y, d.look);
    d.planting = true;
    d.breathBase = this.now + 400 + Math.random() * BREATH_PERIOD_MS;
    if (d.owner === 'player' && !d.decoy) {
      this.send(`spr-pl:${Math.round(d.x)}:${Math.round(d.y)}:${seed}`);
      Sfx.playAt('burrow', d.x, { rate: 1.6, volume: 0.18 });
    }
  }

  /** 0…1 swell of the real drone's cap (its only tell). Decoys never breathe. */
  private breath(d: Drone): number {
    if (d.decoy || !this.planted(d)) return 0;
    const ph = ((this.now - d.breathBase) % BREATH_PERIOD_MS + BREATH_PERIOD_MS) % BREATH_PERIOD_MS;
    return ph < BREATH_MS ? Math.sin((ph / BREATH_MS) * Math.PI) : 0;
  }

  /** Whether hits from this sim may land on `d` (attacker-authoritative: online, the attacker's sim decides). */
  private canHurt(d: Drone): boolean { return !(this.online && d.owner === 'player'); }

  /**
   * A hit on a drone or decoy. `by` is the attacking fighter when known (a popped decoy Shrooms them).
   * `relayed` hits came from the other sim and are not sent back.
   */
  private hitDrone(d: Drone, dmg: number, by: Fighter | null, relayed = false): void {
    if (!this.drones.includes(d)) return;
    if (d.decoy) {
      this.popDecoy(d, by, relayed);
      return;
    }
    d.hp -= dmg;
    d.flash = 1;
    this.side(d.owner).hurtAt = this.now;
    Sfx.playAt('hit-light', d.x, { rate: 1.4, volume: 0.3 });
    if (!relayed && d.owner === 'npc') this.send(`spr-dh:${Math.max(1, Math.round(dmg))}`);
    if (d.owner === 'player') this.send(`spr-hp:${Math.max(0, Math.round(d.hp))}`);
    if (d.hp <= 0) this.killDrone(d);
  }

  private killDrone(d: Drone): void {
    this.drones = this.drones.filter((x) => x !== d);
    const s = this.side(d.owner);
    s.respawnAt = this.now + this.respawnMs(d.owner);
    this.cloud(d.owner, d.x, d.y - 4, 30, 900, false);
    Sfx.playAt('slime-splat', d.x, { rate: 1.2, volume: 0.45 });
    if (s.decompose) this.endDecompose(d.owner);
    if (s.field) this.endField(d.owner);
    if (d.owner === 'player') this.send('spr-dd');
  }

  private popDecoy(d: Drone, by: Fighter | null, relayed: boolean): void {
    this.drones = this.drones.filter((x) => x !== d);
    const bomb = this.focus(d.owner, 'shellshock');
    const r = splashOf(this.fighter(d.owner), bomb ? SHOCK_POP_R : POP_R);
    this.cloud(d.owner, d.x, d.y - 4, r, 1200, false);
    Sfx.playAt('bubble', d.x, { rate: 0.8, volume: 0.45 });
    Sfx.playAt('spore', d.x, { rate: 1.1, volume: 0.4 });
    if (bomb) {
      Sfx.playAt('explosion-small', d.x, { rate: 1.4, volume: 0.4 });
      // Damage is the decoy's owner's to deal, so online it waits for the relay.
      const popper = relayed && this.online && d.owner === 'player' ? this.api.npc : by;
      for (const f of this.targetsOf(d.owner)) {
        if (f === popper || Math.hypot(f.x - d.x, f.y - d.y) <= r + this.bodyR(f)) this.hurt(d.owner, f, SHOCK_POP_DMG, d.x, d.y);
      }
    }
    if (!relayed) {
      // The puff Shrooms whoever popped it, and any of the owner's enemies standing in it.
      const victims = new Set<Fighter>();
      if (by && this.alive(by)) victims.add(by);
      for (const f of this.targetsOf(d.owner)) if (Math.hypot(f.x - d.x, f.y - d.y) <= r + this.bodyR(f)) victims.add(f);
      for (const f of victims) {
        // Only the sim that owns a body writes its status (a ghost's comes over the wire).
        if (f.netGhost && f !== by) continue;
        this.shroom(f, POP_SHROOM_MS);
      }
      if (d.owner === 'npc') this.send(`spr-dp:${d.idx}`);
    }
  }

  /** Enemy shots stop on a drone or decoy. Called from the shared overlap and a per-frame sweep. */
  blocksProjectile(p: Projectile): boolean {
    if (!p.active || p.isHeal || !this.drones.length) return false;
    const holder: Owner = p.isFromPlayer ? 'npc' : 'player';
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    const r = body ? Phaser.Math.Clamp(Math.min(body.halfWidth, body.halfHeight), 3, 12) : 4;
    const px = p.x - (body?.deltaX() ?? 0);
    const py = p.y - (body?.deltaY() ?? 0);
    for (const d of this.drones) {
      if (d.owner !== holder || !this.canHurt(d)) continue;
      if (this.segDist(d.x, d.y - 5, px, py, p.x, p.y) > DRONE_R + r) continue;
      const by = p.isFromPlayer ? this.api.player : (this.api.isInvasion ? null : this.api.npc);
      this.hitDrone(d, Math.max(1, p.damage || 0), by);
      p.setActive(false).setVisible(false);
      body?.stop();
      return true;
    }
    return false;
  }

  private sweepProjectiles(): void {
    if (!this.drones.length) return;
    const group = this.api.projectiles;
    if (!group) return;
    for (const obj of group.getChildren()) this.blocksProjectile(obj as Projectile);
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    const victim = this.other(attacker);
    for (const d of [...this.drones]) {
      if (d.owner !== victim || !this.canHurt(d)) continue;
      if (Math.hypot(d.x - x, d.y - y) <= radius + DRONE_R) {
        this.hitDrone(d, Math.max(1, damage), attacker === 'player' ? this.api.player : (this.api.isInvasion ? null : this.api.npc));
      }
    }
  }

  /** Enemies standing on a drone stamp on it; a decoy pops at the first step. */
  private trample(dt: number): void {
    for (const d of [...this.drones]) {
      if (!this.canHurt(d)) continue;
      for (const f of this.targetsOf(d.owner)) {
        if (Math.hypot(f.x - d.x, f.y - d.y) > this.bodyR(f) * 0.7 + DRONE_R) continue;
        this.hitDrone(d, d.decoy ? 1 : TRAMPLE_DPS * dt, f);
        break;
      }
    }
  }

  // ── Click: Spore Burst ─────────────────────────────────────────────────────

  doBurst(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f) || this.side(owner).field) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const c = Math.cos(ang), s = Math.sin(ang);
    const x0 = f.x + c * 18, y0 = f.y + s * 18;
    const b = this.api.bounds;
    // Clip the line at the arena's edge.
    const lx = c > 1e-6 ? (b.right - x0) / c : c < -1e-6 ? (b.left - x0) / c : Infinity;
    const ly = s > 1e-6 ? (b.bottom - y0) / s : s < -1e-6 ? (b.top - y0) / s : Infinity;
    let len = Math.max(0, Math.min(BURST_RANGE, lx, ly));
    // First thing on the line: an enemy, or one of the enemy's drones.
    let hitF: Fighter | null = null;
    let hitD: Drone | null = null;
    for (const t of this.targetsOf(owner)) {
      const rx = t.x - x0, ry = t.y - y0;
      const along = rx * c + ry * s;
      if (along < -this.bodyR(t) || along > len) continue;
      if (Math.abs(rx * -s + ry * c) > this.bodyR(t) + 5) continue;
      len = Math.max(0, along);
      hitF = t;
    }
    for (const d of this.drones) {
      if (d.owner === owner || !this.canHurt(d)) continue;
      const rx = d.x - x0, ry = d.y - 5 - y0;
      const along = rx * c + ry * s;
      if (along < 0 || along > len) continue;
      if (Math.abs(rx * -s + ry * c) > DRONE_R + 3) continue;
      len = along;
      hitD = d;
      hitF = null;
    }
    const x1 = x0 + c * len, y1 = y0 + s * len;
    this.fx.push({ owner, kind: 'line', x0, y0, x1, y1, born: this.now, ms: 260, seed: Math.random() * 10 });
    for (let dd = TRAIL_STEP * 0.6; dd < len; dd += TRAIL_STEP) {
      this.cloud(owner, x0 + c * dd, y0 + s * dd, 12 + Math.random() * 5, TRAIL_MS, false);
    }
    if (hitF) {
      this.cloud(owner, x1, y1, splashOf(this.fighter(owner), HIT_CLOUD_R), HIT_CLOUD_MS, true);
      this.hurt(owner, hitF, this.burstDmg(owner), x0, y0);
      if (this.simulates(owner)) this.shroom(hitF, BURST_SHROOM_MS);
      this.sfx(owner, 'spore', x1, 0.9, 0.5);
    } else if (hitD) {
      this.cloud(owner, x1, y1, 22, 900, false);
      if (this.simulates(owner)) this.hitDrone(hitD, this.burstDmg(owner), f);
    }
    this.sfx(owner, 'spore', f.x, 1.35, 0.45);
    this.avatar(owner)?.play('punch', ang, 260);
    this.flare(owner);
  }

  // ── E: Shell Game ──────────────────────────────────────────────────────────

  doShellGame(owner: Owner): void {
    const d = this.realDrone(owner);
    if (!d) return;
    // An online opponent's decoys arrive with their own relay (`spr-e`).
    if (!this.simulates(owner)) return;
    this.drones = this.drones.filter((x) => !(x.owner === owner && x.decoy && !x.grafted));
    const base = Math.random() * Math.PI * 2;
    const dirs: number[] = [];
    for (let i = 0; i < DECOYS + 1; i++) dirs.push(base + i * (Math.PI * 2 / (DECOYS + 1)) + (Math.random() - 0.5) * 0.6);
    // Shuffle which heading the real drone takes.
    Phaser.Utils.Array.Shuffle(dirs);
    const spot = (a: number) => {
      const r = SCATTER_MIN + Math.random() * (SCATTER_MAX - SCATTER_MIN);
      return this.clampToArena(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r, 30);
    };
    const parts: string[] = [String(Math.round(d.x)), String(Math.round(d.y))];
    for (let i = 1; i <= DECOYS; i++) {
      const p = spot(dirs[i]);
      const seed = Math.floor(Math.random() * 1e9);
      this.addDecoy(owner, i, d.x, d.y, p.x, p.y, seed);
      parts.push(String(Math.round(p.x)), String(Math.round(p.y)), String(seed));
    }
    // The real drone runs too: the bot steers it to the far side of the field; you steer yours.
    const realTo = owner === 'npc' ? this.farFrom(owner, d) : spot(dirs[0]);
    this.setTarget(d, realTo.x, realTo.y);
    d.scatter = true;
    if (owner === 'player') this.send(`spr-e:${parts.join(':')}`);
    this.avatar(owner)?.play('clap', this.aimOf(owner), 380);
    this.flare(owner);
    this.sfx(owner, 'card-shuffle', d.x, 0.8, owner === 'player' ? 0.45 : 0.3);
    this.sfx(owner, 'spore', d.x, 0.75, 0.3);
  }

  private addDecoy(owner: Owner, idx: number, x: number, y: number, tx: number, ty: number, seed: number): void {
    const dc = this.makeDrone(owner, idx, x, y);
    dc.pendingSeed = seed;
    dc.until = this.now + DECOY_MS;
    dc.scatter = true;
    this.setTarget(dc, tx, ty);
    this.drones.push(dc);
  }

  /** Where `owner`'s drone should run during the scatter: the part of the field farthest from the enemy. */
  private farFrom(owner: Owner, d: Drone): { x: number; y: number } {
    const foe = this.nearestTarget(owner, d.x, d.y);
    if (!foe) return this.clampToArena(d.x, d.y);
    let best = { x: d.x, y: d.y };
    let bd = -1;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = SCATTER_MIN + Math.random() * (SCATTER_MAX - SCATTER_MIN) * 1.3;
      const p = this.clampToArena(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r, 30);
      const dist = Math.hypot(p.x - foe.x, p.y - foe.y);
      if (dist > bd) { bd = dist; best = p; }
    }
    return best;
  }

  private expireDecoys(): void {
    const now = this.now;
    this.drones = this.drones.filter((d) => !d.decoy || now < d.until + DECOY_FADE_MS);
  }

  // ── R: Loaded Spore ────────────────────────────────────────────────────────

  doMine(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    s.mineSeq++;
    const mine: Mine = { id: s.mineSeq, owner, x: f.x, y: f.y + this.bodyR(f) * 0.6, armAt: this.now + MINE_ARM_MS, cap: rollLook(Math.random).cap };
    this.mines.push(mine);
    const mineList = this.mines.filter((m) => m.owner === owner && !m.grafted);
    if (mineList.length > this.mineMax(owner)) this.mines = this.mines.filter((m) => m !== mineList[0]);
    // No animation, no sound: only the owner hears a faint click.
    if (owner === 'player') Sfx.playAt('trap-set', f.x, { rate: 1.8, volume: 0.12 });
  }

  private updateMines(): void {
    const now = this.now;
    for (const m of [...this.mines]) {
      if (now < m.armAt || !this.simulates(m.owner)) continue;
      const hit = this.targetsOf(m.owner).find((t) => Math.hypot(t.x - m.x, t.y - m.y) <= this.bodyR(t) + MINE_TRIGGER_PAD);
      if (!hit) continue;
      const blown = [m];
      for (const b of blown) {
        if (!this.mines.includes(b)) continue;
        this.explodeMine(b);
        if (b.owner === 'player') this.send(`spr-mx:${b.id}`);
        if (!this.focus(b.owner, 'minefield')) continue;
        for (const o of this.mines) {
          if (o.owner === b.owner && now >= o.armAt && Math.hypot(o.x - b.x, o.y - b.y) <= FIELD_CHAIN_R) blown.push(o);
        }
      }
    }
  }

  private explodeMine(m: Mine): void {
    this.mines = this.mines.filter((x) => x !== m);
    const r = splashOf(this.fighter(m.owner), MINE_R);
    this.cloud(m.owner, m.x, m.y - 6, r * 0.85, MINE_CLOUD_MS, true);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + Math.random() * 0.4;
      this.cloud(m.owner, m.x + Math.cos(a) * r * 0.5, m.y - 6 + Math.sin(a) * r * 0.4, 20 + Math.random() * 10, 1300, false);
    }
    if (this.simulates(m.owner)) {
      for (const t of this.targetsOf(m.owner)) {
        if (Math.hypot(t.x - m.x, t.y - m.y) > r + this.bodyR(t)) continue;
        this.hurt(m.owner, t, MINE_DMG * graftDamageMult(m), m.x, m.y);
        this.shroom(t, MINE_SHROOM_MS);
      }
    }
    this.sfx(m.owner, 'explosion-small', m.x, 1.3, 0.5);
    this.sfx(m.owner, 'spore', m.x, 0.7, 0.55);
    this.api.scene.cameras.main.shake(120, 0.004);
  }

  // ── F: Decompose ───────────────────────────────────────────────────────────

  doDecompose(owner: Owner): void {
    if (!this.realDrone(owner) && this.simulates(owner)) return;
    const s = this.side(owner);
    s.decompose = true;
    s.decomposeAt = this.now;
    s.healAcc = 0;
    this.avatar(owner)?.play('flex', this.aimOf(owner), 520);
    this.flare(owner);
    this.sfx(owner, 'vine-grow', this.fighter(owner).x, 0.9, 0.45);
    this.sfx(owner, 'heal', this.fighter(owner).x, 0.8, 0.35);
  }

  private endDecompose(owner: Owner): void {
    const s = this.side(owner);
    s.decompose = false;
    this.sfx(owner, 'status-expire', this.fighter(owner).x, 0.9, 0.35);
  }

  private tickDecompose(owner: Owner, dt: number): void {
    const s = this.side(owner);
    if (!s.decompose) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { s.decompose = false; return; }
    if (!this.simulates(owner)) return;
    if (this.focus(owner, 'mycelium')) this.tickThreads(owner, f);
    s.healAcc += (this.focus(owner, 'mycelium') ? MYC_HEAL_PER_S : HEAL_PER_S) * dt;
    if (s.healAcc >= 1) {
      const n = Math.floor(s.healAcc);
      s.healAcc -= n;
      if (f.hp < f.maxHp) f.heal(n);
    }
  }

  /** Mycelium: anyone across a thread is hurt, however many cross them. */
  private tickThreads(owner: Owner, f: Fighter): void {
    const ticks = this.side(owner).threadTickAt;
    const mine = this.drones.filter((d) => d.owner === owner);
    for (const t of this.targetsOf(owner)) {
      if (this.now < (ticks.get(t) ?? 0)) continue;
      if (!mine.some((d) => this.segDist(t.x, t.y, f.x, f.y + 14, d.x, d.y - 4) <= this.bodyR(t) * 0.8 + MYC_HALF_W)) continue;
      ticks.set(t, this.now + MYC_TICK_MS);
      this.hurt(owner, t, MYC_DMG, t.x, t.y, true);
    }
  }

  // ── Q: Shroom in a Sporefield ──────────────────────────────────────────────

  doSporefield(owner: Owner): void {
    if (!this.realDrone(owner) && this.simulates(owner)) return;
    const s = this.side(owner);
    s.field = true;
    s.fieldAt = this.now;
    s.chokeAt = this.now + CHOKE_TICK_MS;
    const r = seeded(Math.floor(Math.random() * 1e9));
    s.moundLooks = Array.from({ length: 9 }, () => rollLook(r, 1));
    const f = this.fighter(owner);
    (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    this.avatar(owner)?.play('raise', -Math.PI / 2, 600);
    this.flare(owner);
    this.sfx(owner, 'mutate', f.x, 0.8, 0.55);
    this.sfx(owner, 'spore', f.x, 0.6, 0.6);
  }

  private endField(owner: Owner): void {
    const s = this.side(owner);
    s.field = false;
    const f = this.fighter(owner);
    if (s.setInvincible && f) f.isInvincible = false;
    s.setInvincible = false;
    if (f) {
      this.cloud(owner, f.x, f.y, 40, 900, false);
      this.sfx(owner, 'status-expire', f.x, 0.7, 0.45);
    }
  }

  private chokeDps(owner: Owner): number {
    const sec = (this.now - this.side(owner).fieldAt) / 1000;
    return Math.min(CHOKE_DPS_MAX, CHOKE_DPS0 + CHOKE_DPS_RAMP * sec);
  }

  private tickField(owner: Owner): void {
    const s = this.side(owner);
    if (!s.field) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) { this.endField(owner); return; }
    // Rooted and untouchable.
    if (!f.netGhost) {
      if (!f.isInvincible) { f.isInvincible = true; s.setInvincible = true; }
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    }
    const now = this.now;
    while (now >= s.chokeAt) {
      s.chokeAt += CHOKE_TICK_MS;
      const dmg = this.chokeDps(owner) * (CHOKE_TICK_MS / 1000);
      for (const t of this.targetsOf(owner)) this.hurt(owner, t, dmg, f.x, f.y, true);
    }
  }

  // ── Clouds ─────────────────────────────────────────────────────────────────

  private updateClouds(): void {
    const now = this.now;
    this.clouds = this.clouds.filter((c) => now - c.born < c.ms);
    for (const c of this.clouds) {
      if (!c.linger || !this.simulates(c.owner)) continue;
      for (const t of this.targetsOf(c.owner)) {
        if (Math.hypot(t.x - c.x, t.y - c.y) <= c.r * 0.8 + this.bodyR(t) * 0.5) this.shroom(t, CLOUD_SHROOM_MS);
      }
    }
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
  }

  // ── Enemy bots hunting the drone ───────────────────────────────────────────
  // The enemy bot (npc slot, offline) never reads the real drone's position. It keeps suspects:
  // drones it *saw* scuttle within its sight (it remembers where they planted), drones it walked
  // close enough to notice, and phantom spots it is merely guessing at. It picks one by weighted
  // chance and goes to stamp on it. Expert and Nightmare learn to read the real drone's breathing
  // after watching a suspect long enough. Shroomed bots see half as far and read nothing.

  private hunterSight(): number {
    const lvl = Phaser.Math.Clamp(this.api.npcLevel, 0, 4);
    return (200 + 45 * lvl) * (this.isShroomed(this.api.npc) ? 0.5 : 1);
  }

  private hunterNotice(): number {
    const lvl = Phaser.Math.Clamp(this.api.npcLevel, 0, 4);
    return (46 + 10 * lvl) * (this.isShroomed(this.api.npc) ? 0.6 : 1);
  }

  private hunterActive(): boolean {
    return this.simulates('npc') && this.isSpore('player') && this.alive(this.api.npc);
  }

  private tickHunter(dt: number): void {
    const h = this.hunter;
    if (!this.hunterActive()) { if (h.suspects.length) this.hunter = makeHunter(); return; }
    const npc = this.api.npc;
    const now = this.now;
    const lvl = Phaser.Math.Clamp(this.api.npcLevel, 0, 4);
    const sight = this.hunterSight();
    const notice = this.hunterNotice();
    const shroomed = this.isShroomed(npc);
    const mine = this.drones.filter((d) => d.owner === 'player');
    // Forget suspects whose drone is gone (popped, killed, faded).
    h.suspects = h.suspects.filter((s) => !s.ref || mine.includes(s.ref));
    for (const d of mine) {
      const dist = Math.hypot(d.x - npc.x, d.y - npc.y);
      let s = h.suspects.find((x) => x.ref === d);
      const moving = !this.planted(d);
      if (moving) {
        if (dist <= sight) {
          // Watching it scuttle: it knows exactly where it goes.
          if (!s) { s = { x: d.x, y: d.y, ref: d, w: 1, plantedSeenMs: 0 }; h.suspects.push(s); }
          s.x = d.x; s.y = d.y; s.plantedSeenMs = 0;
        } else if (s) {
          // It ran off out of sight: the bot only has where it last saw it.
          s.ref = null;
          s.w = 0.8;
        }
      } else if (!s && dist <= notice) {
        // Stumbled close enough to see something off about that mushroom.
        h.suspects.push({ x: d.x, y: d.y, ref: d, w: 1, plantedSeenMs: 0 });
      } else if (s && dist <= sight && !shroomed) {
        s.plantedSeenMs += dt * 1000;
      }
    }
    // Phantom guesses to fill out the list.
    const want = PHANTOMS[lvl];
    const phantoms = h.suspects.filter((s) => !s.ref).length;
    const b = this.api.bounds;
    for (let i = phantoms; i < want; i++) {
      h.suspects.push({ x: b.left + 40 + Math.random() * (b.width - 80), y: b.top + 40 + Math.random() * (b.height - 80), ref: null, w: 0.5, plantedSeenMs: 0 });
    }
    // Reached the pick: a phantom (or a stale guess) is crossed off; a real drone gets stamped on.
    if (h.pick) {
      const p = h.pick;
      if (!h.suspects.includes(p) || now >= h.pickUntil) h.pick = null;
      else if (Math.hypot(npc.x - p.x, npc.y - p.y) < 16 && !(p.ref && mine.includes(p.ref))) {
        h.suspects = h.suspects.filter((x) => x !== p);
        h.pick = null;
        h.nextPickAt = now + 250 + (4 - lvl) * 120;
      }
    }
    if (!h.pick && now >= h.nextPickAt && h.suspects.length) {
      let total = 0;
      const weights = h.suspects.map((s) => {
        let w = s.w;
        if (s.ref && !s.ref.decoy && s.plantedSeenMs >= TELL_MS[lvl]) w *= 5;
        // A little laziness: nearer guesses first.
        w *= 1 / (1 + Math.hypot(s.x - npc.x, s.y - npc.y) / 500);
        total += w;
        return w;
      });
      let roll = Math.random() * total;
      for (let i = 0; i < weights.length; i++) {
        roll -= weights[i];
        if (roll <= 0) { h.pick = h.suspects[i]; break; }
      }
      h.pick ??= h.suspects[h.suspects.length - 1];
      h.pickUntil = now + 5000;
    }
  }

  /** Where the enemy bot is going to stamp, when it is hunting the Spore user's drone. */
  npcObjective(): { x: number; y: number } | null {
    if (!this.hunterActive() || !this.hasDrone('player')) return null;
    const s = this.side('player');
    const h = this.hunter;
    const now = this.now;
    let hunt = s.field;
    if (!hunt && s.decompose) {
      // Healing only: hunt in spells, and only while healthy enough to turn its back.
      const npc = this.api.npc;
      if (now - s.decomposeAt < 900) return null;
      if (now >= h.phaseUntil) {
        h.hunting = !h.hunting;
        h.phaseUntil = now + (h.hunting ? 5000 : 3000);
      }
      hunt = h.hunting && npc.hp / Math.max(1, npc.maxHp) > 0.3;
    }
    if (!hunt || !h.pick) return null;
    return { x: h.pick.x, y: h.pick.y };
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const owner of BOTH) {
      const s = this.sides[owner];
      const f = owner === 'player' ? this.api.player : this.api.npc;
      if (s.setInvincible && f) f.isInvincible = false;
    }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.drones = [];
    this.mines = [];
    this.clouds = [];
    this.fx = [];
    this.hunter = makeHunter();
    this.fogShown = 0;
    this.chokeShown = 0;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    this.fieldRt?.destroy();
    this.fieldRt = null;
    this.field = [];
    this.buckets.clear();
    for (const g of [this.droneGfx, this.fogGfx, this.threadGfx, this.groundGfx, this.moundGfx, this.airGfx, this.hudGfx]) g?.destroy();
    this.droneGfx = this.fogGfx = this.threadGfx = this.groundGfx = this.moundGfx = this.airGfx = this.hudGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.droneGfx) this.droneGfx = scene.add.graphics().setDepth(0.6);
    if (!this.threadGfx) this.threadGfx = scene.add.graphics().setDepth(0.9);
    if (!this.fogGfx) this.fogGfx = scene.add.graphics().setDepth(1);
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(4.2);
    if (!this.moundGfx) this.moundGfx = scene.add.graphics().setDepth(5.6);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(7.5);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(14).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new SporeAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isSpore('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isSpore('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isSpore('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isSpore('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  /** Every fighter Shroomed right now (their hypno eyes are drawn whoever's kit is running). */
  private shroomedFighters(): Fighter[] {
    const out: Fighter[] = [];
    const seen = new Set<Fighter>();
    for (const f of [this.api.player, this.api.npc, ...this.api.enemies]) {
      if (!f || seen.has(f)) continue;
      seen.add(f);
      if (this.alive(f) && this.isShroomed(f)) out.push(f);
    }
    return out;
  }

  private idle(): boolean {
    if (this.wantField()) return false;
    if (this.drones.length || this.mines.length || this.clouds.length || this.fx.length) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    if (this.fogShown > 0.01 || this.chokeShown > 0.01) return false;
    return this.shroomedFighters().length === 0;
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.droneGfx || this.fieldRt) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    if (this.wantField()) this.bakeField();
    else if (this.fieldRt) { this.fieldRt.destroy(); this.fieldRt = null; this.field = []; this.buckets.clear(); }
    this.ensureAvatars();
    this.ensureDrones();
    this.tickNpcDroneBrain();
    this.updateDrones(dt);
    this.expireDecoys();
    this.sweepProjectiles();
    this.trample(dt);
    this.updateMines();
    for (const owner of BOTH) {
      this.tickDecompose(owner, dt);
      this.tickField(owner);
    }
    this.updateClouds();
    this.tickHunter(dt);
    this.draw(dt);
    this.updateAvatars(delta);
  }

  // ── The bot's own drone ────────────────────────────────────────────────────

  /** Offline npc Spore: keep the drone hidden far from the player; run it off when it is being stamped on. */
  private tickNpcDroneBrain(): void {
    if (!this.simulates('npc') || !this.isSpore('npc')) return;
    const d = this.realDrone('npc');
    if (!d || d.scatter) return;
    const foe = this.api.player;
    if (!this.alive(foe)) return;
    const hurt = this.now - this.side('npc').hurtAt < 300;
    const npc = this.api.npc;
    const eReady = npc.getCooldownRatio(SPORE_ID.shell) >= 1;
    if (hurt && !eReady && this.planted(d) && Math.hypot(foe.x - d.x, foe.y - d.y) < 120) {
      const to = this.farFrom('npc', d);
      this.setTarget(d, to.x, to.y);
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(dt: number): void {
    const dg = this.droneGfx!;
    const tg = this.threadGfx!;
    const fg = this.fogGfx!;
    const gg = this.groundGfx!;
    const mg = this.moundGfx!;
    const ag = this.airGfx!;
    const hg = this.hudGfx!;
    dg.clear(); tg.clear(); fg.clear(); gg.clear(); mg.clear(); ag.clear(); hg.clear();
    const now = this.now;
    const t = this.t;

    // Mines: tiny caps barely clearing the field.
    for (const m of this.mines) drawMine(dg, FIELD_COL, m.x, m.y, m.cap, 1, m.owner === 'player', t);

    // Drones, back to front.
    const order = [...this.drones].sort((a, c) => a.y - c.y);
    for (const d of order) {
      const col = this.col(d.owner);
      let alpha = Math.min(1, (now - d.born) / 200);
      if (d.decoy && now > d.until) alpha *= Math.max(0, 1 - (now - d.until) / DECOY_FADE_MS);
      if (alpha <= 0.01) continue;
      // Planted, it is drawn exactly as the field is (field colours, never a skin's), with the field
      // in front of it redrawn over it.
      if (d.pop < 1) {
        drawDrone(dg, col, d.x, d.y, d.ang, d.walk, alpha, d.pop, d.flash);
        if (d.pop > 0) drawMushroom(dg, FIELD_COL, d.x, d.y, d.look, alpha, 0, d.pop);
      } else {
        drawMushroom(dg, FIELD_COL, d.x, d.y, d.look, alpha, this.breath(d));
        if (d.flash > 0) {
          dg.fillStyle(0xffffff, 0.6 * d.flash);
          dg.fillCircle(d.x, d.y - d.look.h, d.look.capR + 2);
        }
        if (d.decoy && now > d.until) {
          // Fading back into ordinary spores.
          drawSporeCloud(dg, col, d.x, d.y - 6, 12, (now - d.until) / DECOY_FADE_MS, d.idx, 0.6);
        }
        for (const m of d.front) drawMushroom(dg, FIELD_COL, m.x, m.y, m.look, 1);
      }
      if (d.owner === 'player' && this.isSpore('player')) {
        drawOwnerMark(dg, col, d.x, d.y, t, d.hp / this.droneHp(d.owner), d.decoy);
      }
    }

    // Decompose: the green aura, and threads to the drone and every decoy alike.
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!s.decompose || !this.alive(f)) continue;
      const col = this.col(owner);
      if (!s.field) drawDecomposeAura(gg, col, f.x, f.y, t);
      for (const d of this.drones) {
        if (d.owner !== owner) continue;
        drawThread(tg, col, f.x, f.y + 14, d.x, d.y - 4, t, d.idx * 1.3);
        if (this.focus(owner, 'mycelium')) {
          tg.lineStyle(9, col(SP.heal), 0.16 + 0.06 * Math.sin(t * 6)).lineBetween(f.x, f.y + 14, d.x, d.y - 4);
          tg.lineStyle(3, col(SP.healLit), 0.4).lineBetween(f.x, f.y + 14, d.x, d.y - 4);
          drawThread(tg, col, f.x, f.y + 14, d.x, d.y - 4, t, d.idx * 1.3 + 2);
          drawThread(tg, col, f.x, f.y + 14, d.x, d.y - 4, t, d.idx * 1.3 + 4);
        }
      }
    }

    // Shroom in a Sporefield: the mound, and the choke on the victims.
    let chokeOnMe = false;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!s.field || !this.alive(f)) continue;
      const col = this.col(owner);
      const grow = Math.min(1, (now - s.fieldAt) / 500);
      drawFungalMound(mg, col, f.x, f.y, t, s.moundLooks, grow);
      const power = (this.chokeDps(owner) - CHOKE_DPS0) / (CHOKE_DPS_MAX - CHOKE_DPS0);
      for (const v of this.targetsOf(owner)) {
        drawChokeSwirl(gg, col, v.x, v.y, t, power);
        if (v === this.api.player) chokeOnMe = true;
      }
    }

    // Clouds and the burst lines.
    for (const c of this.clouds) {
      drawSporeCloud(gg, this.col(c.owner), c.x, c.y, c.r, (now - c.born) / c.ms, c.seed, c.linger ? 1 : 0.8);
    }
    for (const e of this.fx) drawBurstLine(ag, this.col(e.owner), e.x0, e.y0, e.x1, e.y1, (now - e.born) / e.ms, e.seed);

    // Hypno eyes on every Shroomed fighter, for everyone to see.
    for (const f of this.shroomedFighters()) {
      if (f.forceInvisible || f.alpha < 0.05) continue;
      const left = (f.shroomedUntil - Date.now()) / 400;
      drawHypnoEyes(ag, this.pcol, f.x, f.y, t, Math.min(1, left));
    }

    // Your own view: purple fog over the field while you are Shroomed, and the choke at the screen's edge.
    const me = this.api.player;
    const fogTo = this.isShroomed(me) ? 1 : 0;
    this.fogShown += (fogTo - this.fogShown) * Math.min(1, dt * 5);
    drawShroomFog(fg, this.pcol, this.api.bounds, t, this.fogShown);
    this.chokeShown += ((chokeOnMe ? 1 : 0) - this.chokeShown) * Math.min(1, dt * 3);
    drawChokeVignette(hg, this.pcol, this.api.width, this.api.height, t, this.chokeShown);
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { const g = f as Fighter | null; av.update(delta, g?.x ?? 0, g?.y ?? 0, 0); continue; }
      const s = this.side(owner);
      const ang = this.aimOf(owner);
      av.setFacing(ang);
      av.setMastered(false);
      if (av instanceof SporeAvatar) {
        av.heal += ((s.decompose ? 1 : 0) - av.heal) * Math.min(1, delta / 250);
      }
      // Gone into the field: the mound stands where the warrior was.
      const hidden = s.field && (this.now - s.fieldAt) > 350;
      av.update(delta, f.x, f.y, hidden || f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isSpore('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    // Right-click and drag: walk the drone (this still works while you are part of the field).
    const d = this.realDrone('player');
    if (d && pointer.rightButtonDown()) this.setTarget(d, mouseX, mouseY);
    if (this.side('player').field) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    if (pointer.leftButtonDown()) p.castAbility(SPORE_ID.burst, ctx());
    const needDrone = (id: string): void => {
      if (this.hasDrone('player')) p.castAbility(id, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    };
    if (just(eKey)) needDrone(SPORE_ID.shell);
    if (just(rKey)) p.castAbility(SPORE_ID.mine, ctx());
    if (just(fKey) && !this.side('player').decompose) needDrone(SPORE_ID.decompose);
    if (just(qKey)) needDrone(SPORE_ID.field);
  }

  playerVelocity(): { vx: number; vy: number } | null {
    return this.isSpore('player') && this.side('player').field ? { vx: 0, vy: 0 } : null;
  }

  isPlayerControlLost(): boolean { return this.isSpore('player') && this.side('player').field; }

  locksNpc(): boolean { return this.isSpore('npc') && this.side('npc').field; }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isSpore('player')) return null;
    if (abilityId !== SPORE_ID.shell && abilityId !== SPORE_ID.decompose && abilityId !== SPORE_ID.field) return null;
    if (this.hasDrone('player')) return null;
    const s = this.side('player');
    const k = s.respawnAt > 0 ? Phaser.Math.Clamp(1 - (s.respawnAt - time) / this.respawnMs('player'), 0, 0.99) : 0;
    return Math.min(k, this.api.player.getCooldownRatio(abilityId));
  }

  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    // Purged: decoys and mines in range go; the real drone survives (it is a passive).
    let n = 0;
    const inRange = (px: number, py: number): boolean => Math.hypot(px - x, py - y) <= radius;
    this.drones = this.drones.filter((d) => {
      if (!d.decoy || d.owner === exceptOwner || !inRange(d.x, d.y)) return true;
      n++;
      report?.(d.x, d.y);
      return false;
    });
    this.mines = this.mines.filter((m) => {
      if (m.owner === exceptOwner || !inRange(m.x, m.y)) return true;
      n++;
      report?.(m.x, m.y);
      return false;
    });
    return n;
  }

  /**
   * Splice's Graft: the same scope as {@link purgeSummons} (decoys and mines; the real drone is a
   * passive). Enemy ones change sides; converted ones get ids/idx far from any the new owner rolls,
   * which both machines do identically, so the `spr-mx` / `spr-dp` relays still find them.
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    const inRange = (px: number, py: number): boolean => Math.hypot(px - x, py - y) <= radius;
    for (const d of this.drones) {
      // Own decoys pop at the first touch and deal no damage: nothing to graft.
      if (!d.decoy || d.owner === caster || !inRange(d.x, d.y)) continue;
      if (!dryRun) { d.owner = caster; d.grafted = true; d.idx += 100; }
      n++; report?.(d.x, d.y, true);
    }
    for (const m of this.mines) {
      if (!inRange(m.x, m.y)) continue;
      if (m.owner !== caster) {
        if (!dryRun) { m.owner = caster; m.grafted = true; m.id += 100000; }
        n++; report?.(m.x, m.y, true);
      } else if (dryRun ? graftStacks(m) < GRAFT_MAX_STACKS : graftBoost(m)) {
        n++; report?.(m.x, m.y, false);
      }
    }
    return n;
  }

  /** Online pseudo-casts: anything `spr-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('spr-')) return false;
    const parts = id.split(':');
    const head = parts[0];
    const n = parts.slice(1).map(Number);
    const npcDrone = this.realDrone('npc');
    switch (head) {
      case 'spr-mv':
        if (npcDrone && Number.isFinite(n[0]) && Number.isFinite(n[1])) this.setTarget(npcDrone, n[0], n[1]);
        break;
      case 'spr-pl':
        if (npcDrone && n.length >= 3 && n.every(Number.isFinite)) {
          this.setTarget(npcDrone, n[0], n[1]);
          npcDrone.pendingSeed = n[2];
          if (Math.hypot(npcDrone.x - n[0], npcDrone.y - n[1]) > 40) { npcDrone.x = n[0]; npcDrone.y = n[1]; }
        }
        break;
      case 'spr-hp':
        if (npcDrone && Number.isFinite(n[0])) {
          npcDrone.hp = n[0];
          if (npcDrone.hp <= 0) this.killDrone(npcDrone);
        }
        break;
      case 'spr-dd':
        if (npcDrone) this.killDrone(npcDrone);
        else this.side('npc').respawnAt = this.now + this.respawnMs('npc');
        break;
      case 'spr-dr':
        if (Number.isFinite(n[0]) && Number.isFinite(n[1])) {
          const f = this.api.npc;
          this.spawnDrone('npc', f.x, f.y, { x: n[0], y: n[1] });
        }
        break;
      case 'spr-e': {
        if (n.length < 2 + DECOYS * 3 || !n.every(Number.isFinite)) break;
        this.drones = this.drones.filter((x) => !(x.owner === 'npc' && x.decoy && !x.grafted));
        for (let i = 0; i < DECOYS; i++) {
          const o = 2 + i * 3;
          this.addDecoy('npc', i + 1, n[0], n[1], n[o], n[o + 1], n[o + 2]);
        }
        if (npcDrone) npcDrone.scatter = true;
        break;
      }
      case 'spr-mx': {
        const m = this.mines.find((x) => x.owner === 'npc' && x.id === n[0]);
        if (m) this.explodeMine(m);
        break;
      }
      case 'spr-dh': {
        const d = this.realDrone('player');
        if (d && Number.isFinite(n[0])) this.hitDrone(d, n[0], null, true);
        break;
      }
      case 'spr-dp': {
        const d = this.drones.find((x) => x.owner === 'player' && x.decoy && x.idx === n[0]);
        if (d) this.popDecoy(d, null, true);
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Drone → Shell Game: decoys only exist while the drone lives, and they matter most when the
  //     drone is found — so E fires when the drone is being hurt or the enemy closes on it
  //     (`shellWanted`), and the scatter runs the real drone to the far side of the field.
  //   Shell Game → Decompose / Shroom in a Sporefield: both end the moment the drone dies, and
  //     Decompose's threads point at every drone alike — so the bot throws E right before F or Q
  //     when it can (`combo`), and casts F / Q only while the drone is hidden (`droneHidden`).
  //   Loaded Spore → the chase: the mine goes down under the bot's feet when the enemy is
  //     closing on it (`mineSpot`), so the chaser walks onto it.
  //   Spore Burst → Shroomed: a Shroomed enemy hunts the drone badly, so the burst keeps coming.

  /** True when `owner`'s drone needs decoys now: it is being hurt, or an enemy is close to it. Side-effect free. */
  shellWanted(owner: Owner, near = 200): boolean {
    const d = this.realDrone(owner);
    if (!d || this.decoysOf(owner).length) return false;
    if (this.now - this.side(owner).hurtAt < 1200) return true;
    return this.targetsOf(owner).some((f) => Math.hypot(f.x - d.x, f.y - d.y) < near);
  }

  /** True when `owner`'s drone is planted, unhurt lately, and no enemy is near it. Side-effect free. */
  droneHidden(owner: Owner, clear = 260): boolean {
    const d = this.realDrone(owner);
    if (!d || !this.planted(d)) return false;
    if (this.now - this.side(owner).hurtAt < 3000) return false;
    return !this.targetsOf(owner).some((f) => Math.hypot(f.x - d.x, f.y - d.y) < clear);
  }

  /** Where to drop a mine: under `owner`'s feet when an enemy is closing in on them. Side-effect free. */
  mineSpot(owner: Owner): { x: number; y: number } | null {
    const f = this.fighter(owner);
    const foe = this.nearestTarget(owner, f.x, f.y);
    if (!foe) return null;
    const dist = Math.hypot(foe.x - f.x, foe.y - f.y);
    if (dist > 240 || dist < 50) return null;
    // Minefield: keep the ground full, spaced to chain.
    if (this.focus(owner, 'minefield')) {
      const mine = this.mines.filter((m) => m.owner === owner);
      return mine.length < FIELD_MINES && mine.every((m) => Math.hypot(m.x - f.x, m.y - f.y) > 60) ? { x: f.x, y: f.y } : null;
    }
    const v = (foe.body as Phaser.Physics.Arcade.Body | null)?.velocity;
    const closing = v ? (v.x * (f.x - foe.x) + v.y * (f.y - foe.y)) / Math.max(1, dist) : 0;
    if (closing < 50) return null;
    if (this.mines.some((m) => m.owner === owner && Math.hypot(m.x - f.x, m.y - f.y) < 70)) return null;
    return { x: f.x, y: f.y };
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const self = b.self;
    const s = this.side('npc');
    const now = b.time;
    const bounds = this.api.bounds;

    if (!b.skipSpecials) {
      // A combo queued behind Shell Game: once the decoys are out, the payoff.
      if (s.combo && now < s.comboUntil && this.hasDrone('npc')) {
        const c = cast(s.combo);
        if (c) { s.combo = null; return c; }
      } else if (s.combo && now >= s.comboUntil) s.combo = null;
      // Shell Game when the drone is found.
      if (this.shellWanted('npc')) {
        const c = cast(SPORE_ID.shell);
        if (c) return c;
      }
      const hidden = this.droneHidden('npc');
      const eReady = self.getCooldownRatio(SPORE_ID.shell) >= 1;
      const wantQ = hidden && (b.hpRatio < 0.6 || b.dist > 320) && self.getCooldownRatio(SPORE_ID.field) >= 1;
      const wantF = hidden && !s.decompose && (b.hpRatio < 0.8 || this.focus('npc', 'mycelium')) && self.getCooldownRatio(SPORE_ID.decompose) >= 1;
      const payoff = wantQ ? SPORE_ID.field : wantF ? SPORE_ID.decompose : null;
      if (payoff) {
        // Decoys first, so the enemy has four drones to find.
        if (eReady && !this.decoysOf('npc').length) {
          const c = cast(SPORE_ID.shell);
          if (c) { s.combo = payoff; s.comboUntil = now + 1400; return c; }
        }
        const c = cast(payoff);
        if (c) return c;
      }
      // A mine on the chaser's path.
      const spot = this.mineSpot('npc');
      if (spot) {
        const c = cast(SPORE_ID.mine, spot.x, spot.y);
        if (c) return c;
      }
    }

    const shot = b.dist < BURST_RANGE - 20 ? cast(SPORE_ID.burst, b.aimX, b.aimY) : null;

    // A spore-slinger's distance.
    const want = 260;
    if (b.dist < want - 90) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const gx = Phaser.Math.Clamp(self.x + Math.cos(away) * 150, bounds.left + 40, bounds.right - 40);
      const gy = Phaser.Math.Clamp(self.y + Math.sin(away) * 150, bounds.top + 40, bounds.bottom - 40);
      b.moveToward(gx, gy, 10);
    } else if (b.dist > want + 160) {
      b.moveToward(t.x, t.y, want);
    }
    return shot;
  }
}
