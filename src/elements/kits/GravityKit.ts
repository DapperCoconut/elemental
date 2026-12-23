import Phaser from 'phaser';
import { type Fighter, splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import { FONT_DISPLAY } from '../../ui/Theme';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { gravityElement } from '../gravity';
import { GRAVITY, GravityAvatar, GravityFx, METEOR_TONES, NPC_TONES, VOID_TONES, type GravityTones } from './GravityVisuals';
import {
  METEOR_ENTRY, drawCataGhost, drawComet, drawCrumple, drawField, drawFlattened, drawMeteorMark, drawOrbitHalo,
  drawScorch, drawSlamGrip, drawTensionBar, drawTrail, drawWeight, meteorPos,
} from './GravityMeteorVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;

export const GRAVITY_ELEMENT_ID = 'gravity';
export const GRAVITY_ID = {
  click: 'grav-meteor',
  e: 'grav-crumple',
  r: 'grav-slam',
  f: 'grav-handicap',
  q: 'grav-cataclysm',
};

/** What `ArenaScene.registerKits()` lays on top of the shared adapter for this kit. */
export interface GravityExtras {
  /** Under the top health bar, where the tension bar sits. */
  stripTop(): number;
  /** `scene.time.now` of the player's last Space dodge. */
  lastDodgeAt(): number;
  hasPerk(owner: Owner, perkId: string): boolean;
  /** The Quake perk's ridge (EarthKit's tsunami slab, repainted). */
  spawnQuakeWave(owner: Owner, x: number, y: number): void;
}

// ── Passive: Natural Field ────────────────────────────────────────────────────
const FIELD_R0 = 130;
const FIELD_R1 = 215;
const CATCH0 = 0.25;
const CATCH1 = 0.5;
/** Movement multiplier on enemies inside the field, at zero and at full tension. */
const FIELD_SLOW0 = 0.85;
const FIELD_SLOW1 = 0.7;
const ORBIT_MAX0 = 6;
const ORBIT_MAX1 = 12;
const ORBIT_R = 46;
const ORBIT_RING_GAP = 15;
const ORBIT_SPIN = 2.2;
const CAPTURE_EASE_MS = 380;
const BLOCK_R = 14;

// ── Tension / F: Handicap ─────────────────────────────────────────────────────
const TENSION_MAX = 100;
const TENSION_PER_WEIGHT = 4;
const TENSION_DECAY = 2;
const TENSION_DECAY_GRACE_MS = 1500;
/** Tension starts paying out past this fraction of the bar. */
const BUFF_FROM = 0.3;
const BUFF_SPEED = 0.3;
const BUFF_CD = 0.3;
const WEIGHT_MAX = 3;
const WEIGHT_SPEED = 0.12;
const WEIGHT_CD = 0.15;

// ── Click: Meteor ─────────────────────────────────────────────────────────────
const METEOR_FALL_MS = 2200;
const METEOR_R = 80;
const METEOR_DMG = 24;
const METEOR_DIST = 420;
const METEOR_ROCK = 21;
const STORM_MS = 1000;
const STORM_SPREAD = 50;

// ── E: Crumple ────────────────────────────────────────────────────────────────
const CRUMPLE_R = 115;
const CRUMPLE_DMG = 8;
const FLAT_MS = 3000;
const FLAT_SLOW = 0.55;
const SHARDS = 5;
const SHARDS_UP = 8;
const SHARD_FALL_MS = 650;
const SHARD_R = 42;
const SHARD_DMG = 11;
const SHARD_DIST = 200;
const SHARD_ROCK = 8;
const POOL_CHANCE = 0.15;
const POOL_MS = 8000;
const POOL_R = 35;
const POOL_TICK_MS = 300;
const POOL_DMG = 4;

// ── R: Gravity Slam ───────────────────────────────────────────────────────────
const SLAM_ARM_MS = 2000;
const SLAM_SPEED = 1500;
const SLAM_MAX_MS = 1200;
const SLAM_WALL_DMG = 26;
const SLAM_STUN_MS = 600;
const RELEASE_SPEED = 1150;
const RELEASE_DMG_MULT = 1.5;
const RELEASE_TRAIL_MS = 1500;
const ANCHOR_MS = 3000;
const ANCHOR_REACH = 150;

// ── Q: Cataclysm ──────────────────────────────────────────────────────────────
interface CataTier { cost: number; r: number; dmg: number; rock: number }
const CATA_TIERS: CataTier[] = [
  { cost: 6, r: 42, dmg: 12, rock: 9 },
  { cost: 10, r: 60, dmg: 18, rock: 12 },
  { cost: 18, r: 85, dmg: 28, rock: 16 },
  { cost: 30, r: 120, dmg: 42, rock: 22 },
  { cost: 50, r: 170, dmg: 64, rock: 30 },
];
const CATA_DEFAULT_TIER = 2;
const CATA_PLACE_MS = 10000;
const CATA_FALL_MS = 1500;
const CATA_STAGGER_MS = 220;
const CATA_DIST = 560;
/** A remote placement that never hears its go signal drops anyway this long after the last mark. */
const CATA_GRACE_MS = 12000;

interface Pt { x: number; y: number }
type MeteorKind = 'meteor' | 'shard' | 'cata';
interface Meteor {
  owner: Owner; kind: MeteorKind;
  x: number; y: number; r: number; dmg: number; rock: number;
  born: number; fireAt: number; seed: number;
  /** Cataclysm: placed, not yet falling. */
  held: boolean;
  dist: number;
}
interface Scorch { x: number; y: number; r: number; born: number; ms: number; seed: number }
interface Pool { owner: Owner; x: number; y: number; born: number; tick: number; t: number }
interface Orbiter {
  owner: Owner; p: Projectile; ang: number; ring: number;
  fromX: number; fromY: number; born: number;
  /** The hit override the shot had before we took it, handed back if it is let go. */
  prevOverride: Projectile['hitOverride'];
}
interface Released { owner: Owner; p: Projectile; until: number; trail: Pt[] }
interface Flight { by: Owner; vx: number; vy: number; until: number; trail: Pt[]; selfApplied: boolean }
interface Anchor { owner: Owner; x: number; y: number; victim: Fighter; until: number; t: number }
interface Fx { kind: 'crumple' | 'flash'; owner: Owner; x: number; y: number; r: number; born: number; ms: number }
interface Side {
  tension: number;
  weights: number;
  lastWeightAt: number;
  lastDodge: number;
  slamArmedUntil: number;
  slamVictim: Fighter | null;
  stormAt: number;
  ptrWasDown: boolean;
  placing: boolean;
  placeUntil: number;
  tier: number;
  lastSentT: number;
  lastSentW: number;
  lastSentAt: number;
}
function makeSide(): Side {
  return {
    tension: 0, weights: 0, lastWeightAt: -99999, lastDodge: -99999, slamArmedUntil: 0, slamVictim: null,
    stormAt: 0, ptrWasDown: false, placing: false, placeUntil: 0, tier: CATA_DEFAULT_TIER,
    lastSentT: -1, lastSentW: -1, lastSentAt: -99999,
  };
}

/**
 * Gravity (element id `gravity`) — revamped 2026-12-18 onto the kit registry; the old slash /
 * Meteor Rain / Space Slam / Grav Bomb / Lunar Landing kit, Anti-Grav, Moon Rider and the mastery
 * are gone.
 *
 * - Natural Field (passive): a purple well round the caster. Every enemy shot (a shared physics
 *   `Projectile`) that enters it rolls once to be caught: the real shot stops, is turned onto the
 *   caster's side and orbits them. It hits enemies who touch it, and blocks enemy shots that hit
 *   it — either way it is spent. Enemies inside are slowed. Radius, catch chance, slow and orbit
 *   cap all grow with tension.
 * - Click, Meteor: one meteor at the cursor, 2.2s to fall in at an angle, small circle, big hit.
 *   Click+ (Meteor Storm): holding Click drops one more near the cursor every second.
 * - E, Crumple: a blast at the cursor. Enemies are flattened (slowed, `gravityFlatUntil`); the
 *   caster's own meteors still in the air there shatter into 5 fast shards (8 with E+, each with a
 *   15% chance of a magma pool).
 * - R, Gravity Slam: the next direction the caster moves in (WASD; the cursor after 2s) slams the
 *   enemy that way into the wall for damage, and fires every orbiter the same way — faster, with a
 *   purple trail, for 1.5× damage. R+ (Gravity Anchor): the wall impact pins a tether for 3s.
 * - F, Handicap: up to 3 weights — slower moves and cooldowns, but tension builds. A dodge sheds
 *   them all. Past 30% tension the caster moves and recovers faster.
 * - Q, Cataclysm: at full tension, spend it on meteors (Click places, the wheel sizes them), then
 *   they all fall at once.
 *
 * Online: the shooter's sim owns its shots, so the shooter's sim rolls the catches for the remote
 * Gravity's field and relays them (`grv-cp:x:y`); the Gravity's sim mirrors the orbiter. A caught
 * shot then hurts its old owner through a `netApplied` hit on that owner's own sim. Other relays:
 * `grv-tn:t:w` (tension and weights), `grv-ms:x:y` (a Meteor Storm rock), `grv-sd:ang` (the slam
 * direction — the victim's sim flies its own body and fires its copies of the orbiters),
 * `grv-cm:x:y:tier` / `grv-cg` (Cataclysm marks and go).
 */
export class GravityKit implements KitModule {
  readonly id = GRAVITY_ELEMENT_ID;
  private api: KitArenaApi & GravityExtras;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  private fxBy: Record<Owner, GravityFx | null> = { player: null, npc: null };

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bodyGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;
  private cataText: Phaser.GameObjects.Text | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private meteors: Meteor[] = [];
  private scorches: Scorch[] = [];
  private pools: Pool[] = [];
  private orbiters: Orbiter[] = [];
  private released: Released[] = [];
  private flights = new Map<Fighter, Flight>();
  private flats = new Map<Fighter, { by: Owner; until: number }>();
  private anchors: Anchor[] = [];
  private fx: Fx[] = [];
  /** Shots that already rolled against a field, so each one rolls once. */
  private rolled = new WeakSet<object>();
  /** Fighters whose `gravitySlowMult` / `gravityCooldownMult` we wrote, so they can be put back. */
  private slowed = new Set<Fighter>();
  private cooled = new Set<Fighter>();
  private wheelBound = false;
  private barsMode = '';
  private t = 0;

  constructor(api: KitArenaApi & GravityExtras) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private other(owner: Owner): Owner { return owner === 'player' ? 'npc' : 'player'; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private ma(a: number): number { return Math.PI - a; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }
  private tones(owner: Owner): GravityTones { return owner === 'player' ? VOID_TONES : NPC_TONES; }

  private isGrav(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === GRAVITY_ELEMENT_ID : this.api.npcElementId === GRAVITY_ELEMENT_ID;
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

  private gfx(owner: Owner): GravityFx {
    let fx = this.fxBy[owner];
    if (!fx) { fx = new GravityFx(this.api.scene, this.col(owner)); this.fxBy[owner] = fx; }
    return fx;
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private shake(owner: Owner, ms: number, k: number): void {
    if (owner === 'player' || !this.api.isInvasion) this.api.scene.cameras.main.shake(ms, k);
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

  /** Every hit the Gravity's own sim decides. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(base)), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe, dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  private blast(owner: Owner, x: number, y: number, r: number, dmg: number): Fighter[] {
    const hit: Fighter[] = [];
    if (!this.simulates(owner)) return hit;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t) * 0.5) continue;
      this.hurt(owner, t, dmg, x, y, true);
      hit.push(t);
    }
    this.api.notifyAoe(x, y, r, owner, dmg);
    return hit;
  }

  // ── Tension ────────────────────────────────────────────────────────────────

  /** 0 … 1. */
  tensionOf(owner: Owner): number { return this.side(owner).tension / TENSION_MAX; }
  weightsOf(owner: Owner): number { return this.side(owner).weights; }

  /** How far past the payout mark tension is, 0 … 1. */
  private payout(owner: Owner): number {
    return Phaser.Math.Clamp((this.tensionOf(owner) - BUFF_FROM) / (1 - BUFF_FROM), 0, 1);
  }

  private ownSpeed(owner: Owner): number {
    const s = this.side(owner);
    return Math.max(0.3, 1 - WEIGHT_SPEED * s.weights) * (1 + BUFF_SPEED * this.payout(owner));
  }

  private ownCooldown(owner: Owner): number {
    const s = this.side(owner);
    return (1 + WEIGHT_CD * s.weights) * (1 - BUFF_CD * this.payout(owner));
  }

  private fieldR(owner: Owner): number { return FIELD_R0 + (FIELD_R1 - FIELD_R0) * this.tensionOf(owner); }
  private catchChance(owner: Owner): number { return CATCH0 + (CATCH1 - CATCH0) * this.tensionOf(owner); }
  private fieldSlow(owner: Owner): number { return FIELD_SLOW0 + (FIELD_SLOW1 - FIELD_SLOW0) * this.tensionOf(owner); }
  private orbitCap(owner: Owner): number { return Math.round(ORBIT_MAX0 + (ORBIT_MAX1 - ORBIT_MAX0) * this.tensionOf(owner)); }
  private orbitCount(owner: Owner): number { return this.orbiters.filter((o) => o.owner === owner).length; }

  private shedWeights(owner: Owner): void {
    const s = this.side(owner);
    if (s.weights <= 0) return;
    const f = this.fighter(owner);
    s.weights = 0;
    this.gfx(owner).arms(f.x, f.y + 10, 8, { speed: 160, size: 2.6, life: 420, depth: 8, tones: this.tones(owner) });
    this.sfx(owner, 'ui-denied', f.x, 0.6, 0.3);
  }

  private tickTension(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!this.isGrav(owner)) { s.tension = 0; s.weights = 0; continue; }
      const f = this.fighter(owner);
      // A replica's tension arrives over the wire.
      if (f.netGhost) continue;
      if (owner === 'player') {
        const d = this.api.lastDodgeAt();
        if (d > s.lastDodge) {
          s.lastDodge = d;
          this.shedWeights(owner);
        }
      }
      if (s.placing) {
        // Tension is the Cataclysm budget while it is being spent.
      } else if (s.weights > 0) {
        s.tension = Math.min(TENSION_MAX, s.tension + TENSION_PER_WEIGHT * s.weights * dt);
      } else if (now - s.lastWeightAt > TENSION_DECAY_GRACE_MS && s.tension < TENSION_MAX) {
        // Full tension holds until it is spent; anything less slowly lets go.
        s.tension = Math.max(0, s.tension - TENSION_DECAY * dt);
      }
      if (owner === 'player' && this.online) {
        const moved = Math.abs(s.tension - s.lastSentT) >= 3 || s.weights !== s.lastSentW
          || (s.tension >= TENSION_MAX && s.lastSentT < TENSION_MAX);
        if (moved && now - s.lastSentAt > 200) {
          s.lastSentT = s.tension; s.lastSentW = s.weights; s.lastSentAt = now;
          this.send(`grv-tn:${Math.round(s.tension)}:${s.weights}`);
        }
      }
    }
  }

  /** Writes the owners' own cooldown multipliers and their victims' slows. */
  private applyMults(): void {
    for (const f of this.cooled) f.gravityCooldownMult = 1;
    this.cooled.clear();
    for (const f of this.slowed) f.gravitySlowMult = 1;
    this.slowed.clear();
    const now = this.now;
    for (const owner of BOTH) {
      if (!this.isGrav(owner)) continue;
      const g = this.fighter(owner);
      if (!this.alive(g)) continue;
      if (!g.netGhost) { g.gravityCooldownMult = this.ownCooldown(owner); this.cooled.add(g); }
      // Online the victim's sim gets this slow mirrored (`spd`), so only the owner's sim writes it.
      if (!this.simulates(owner)) continue;
      const r = this.fieldR(owner);
      const slow = this.fieldSlow(owner);
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - g.x, t.y - g.y) > r) continue;
        t.gravitySlowMult = Math.min(t.gravitySlowMult, slow);
        this.slowed.add(t);
      }
    }
    for (const [f, fl] of this.flats) {
      if (!f.active || now >= fl.until) { this.flats.delete(f); continue; }
      if (!this.simulates(fl.by)) continue;
      f.gravitySlowMult = Math.min(f.gravitySlowMult, FLAT_SLOW);
      this.slowed.add(f);
    }
  }

  // ── Passive: Natural Field ─────────────────────────────────────────────────

  private shots(): Projectile[] {
    return this.api.projectiles.getChildren() as Projectile[];
  }

  private shotOwner(p: Projectile): Owner { return p.isFromPlayer ? 'player' : 'npc'; }

  private isOrbiting(p: Projectile): boolean { return this.orbiters.some((o) => o.p === p); }

  private tickCatches(): void {
    for (const g of BOTH) {
      if (!this.isGrav(g)) continue;
      const shooter = this.other(g);
      // The shooter's sim owns its shots; online our replicas of theirs wait for its relay.
      if (!this.simulates(shooter)) continue;
      const gf = this.fighter(g);
      if (!this.alive(gf)) continue;
      const r = this.fieldR(g);
      for (const p of this.shots()) {
        if (!p.active || p.isHeal || this.shotOwner(p) !== shooter || this.rolled.has(p)) continue;
        if (Math.hypot(p.x - gf.x, p.y - gf.y) > r) continue;
        this.rolled.add(p);
        if (this.orbitCount(g) >= this.orbitCap(g)) continue;
        if (Math.random() >= this.catchChance(g)) continue;
        this.capture(g, p, false);
        if (g === 'npc') this.send(`grv-cp:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
      }
    }
  }

  /**
   * The shot stops dead and is taken: it is the Gravity's now, and eases into orbit. `mirror` is
   * the Gravity's own sim copying a catch the shooter's sim decided — a picture only.
   */
  private capture(g: Owner, p: Projectile, mirror: boolean): void {
    const f = this.fighter(g);
    const prev = p.hitOverride;
    (p as unknown as { isFromPlayer: boolean }).isFromPlayer = g === 'player';
    (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
    const victim = this.other(g);
    if (mirror) {
      p.hitOverride = () => { this.spend(p); return true; };
    } else if (this.online && g === 'npc') {
      // The shot was ours: our sim decides its hit on our own body, past the authority gate.
      p.hitOverride = (target) => {
        const me = this.api.player;
        if (victim === 'player' && (target === me || (me.bodies() as Phaser.GameObjects.GameObject[]).includes(target))) {
          me.takeDamage(Math.max(1, Math.round(p.damage)), { source: this.api.npc, sourceX: p.x, sourceY: p.y, netApplied: true });
        }
        this.spend(p);
        return true;
      };
    }
    const n = this.orbitCount(g);
    this.orbiters.push({
      owner: g, p, ang: Math.atan2(p.y - f.y, p.x - f.x), ring: n % 3,
      fromX: p.x, fromY: p.y, born: this.now, prevOverride: prev,
    });
    this.gfx(g).bloom(p.x, p.y, 20, 6, 9, this.tones(g));
    this.sfx(g, 'black-hole', p.x, 1.9, 0.25);
  }

  private spend(p: Projectile): void {
    p.setActive(false).setVisible(false);
    (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
  }

  private tickOrbit(dt: number): void {
    const now = this.now;
    for (let i = this.orbiters.length - 1; i >= 0; i--) {
      const o = this.orbiters[i];
      const f = this.fighter(o.owner);
      if (!o.p.active || !o.p.body || !this.isGrav(o.owner) || !this.alive(f)) {
        if (o.p.active && o.p.body) this.spend(o.p);
        this.orbiters.splice(i, 1);
        continue;
      }
      o.ang += ORBIT_SPIN * dt * (o.ring % 2 === 0 ? 1 : -0.8);
      const rr = ORBIT_R + o.ring * ORBIT_RING_GAP;
      let x = f.x + Math.cos(o.ang) * rr, y = f.y + Math.sin(o.ang) * rr;
      const k = Phaser.Math.Clamp((now - o.born) / CAPTURE_EASE_MS, 0, 1);
      if (k < 1) {
        const e = 1 - (1 - k) * (1 - k);
        x = o.fromX + (x - o.fromX) * e; y = o.fromY + (y - o.fromY) * e;
      }
      (o.p.body as Phaser.Physics.Arcade.Body).reset(x, y);
      o.p.setRotation(o.ang + Math.PI / 2);
      // A shot of the other side running into it: both are spent.
      const foe = this.other(o.owner);
      for (const q of this.shots()) {
        if (q === o.p || !q.active || q.isHeal || this.shotOwner(q) !== foe || this.isOrbiting(q)) continue;
        if (Math.hypot(q.x - x, q.y - y) > BLOCK_R + 4) continue;
        this.spend(q);
        this.spend(o.p);
        this.gfx(o.owner).flash(x, y, 14, 9, this.tones(o.owner));
        break;
      }
    }
  }

  /** Every orbiter of `g` is let go along `ang`, faster and harder, with a purple trail. */
  private releaseOrbit(g: Owner, ang: number): void {
    const vx = Math.cos(ang) * RELEASE_SPEED, vy = Math.sin(ang) * RELEASE_SPEED;
    for (let i = this.orbiters.length - 1; i >= 0; i--) {
      const o = this.orbiters[i];
      if (o.owner !== g) continue;
      this.orbiters.splice(i, 1);
      if (!o.p.active || !o.p.body) continue;
      o.p.damage = Math.round(o.p.damage * RELEASE_DMG_MULT);
      (o.p.body as Phaser.Physics.Arcade.Body).setVelocity(vx, vy);
      o.p.setRotation(ang);
      o.p.setTint(this.api.color(g, GRAVITY.lilac));
      this.released.push({ owner: g, p: o.p, until: this.now + RELEASE_TRAIL_MS, trail: [{ x: o.p.x, y: o.p.y }] });
    }
  }

  private tickReleased(): void {
    const now = this.now;
    this.released = this.released.filter((r) => {
      if (!r.p.active || now >= r.until) { if (r.p.active) r.p.clearTint(); return false; }
      r.trail.push({ x: r.p.x, y: r.p.y });
      if (r.trail.length > 9) r.trail.shift();
      return true;
    });
  }

  // ── Click: Meteor ──────────────────────────────────────────────────────────

  doMeteor(owner: Owner, tx: number, ty: number): void {
    if (this.side(owner).placing) return;
    const f = this.fighter(owner);
    const p = this.clamp(tx, ty, 10);
    this.addMeteor(owner, 'meteor', p.x, p.y, METEOR_R, METEOR_DMG, METEOR_ROCK, METEOR_FALL_MS, METEOR_DIST);
    this.avatarOf(owner)?.play('raise');
    void f;
  }

  private addMeteor(
    owner: Owner, kind: MeteorKind, x: number, y: number, baseR: number, dmg: number, rock: number,
    fallMs: number, dist: number, held = false,
  ): Meteor {
    const m: Meteor = {
      owner, kind, x, y, r: splashOf(this.fighter(owner), baseR), dmg, rock, born: this.now, fireAt: held ? Infinity : this.now + fallMs,
      seed: Math.random() * 100, held, dist,
    };
    this.meteors.push(m);
    return m;
  }

  /** 0 at placement → 1 at impact. */
  private fallProgress(m: Meteor): number {
    if (m.held) return 0;
    return Phaser.Math.Clamp((this.now - m.born) / Math.max(1, m.fireAt - m.born), 0, 1);
  }

  private tickMeteors(): void {
    const now = this.now;
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      if (m.held) {
        if (!this.isGrav(m.owner) || now - m.born > CATA_GRACE_MS) this.meteors.splice(i, 1);
        continue;
      }
      if (now < m.fireAt) continue;
      this.meteors.splice(i, 1);
      this.impact(m);
    }
  }

  private impact(m: Meteor): void {
    const fx = this.gfx(m.owner);
    const big = m.kind === 'cata' && m.r >= 120;
    fx.impact(m.x, m.y, m.r, {
      tones: METEOR_TONES, rocks: Math.round(6 + m.r / 7), dust: m.kind === 'shard' ? 1 : 2 + Math.round(m.r / 60),
      duration: 380 + m.r * 2.4, crater: false,
    });
    fx.ring(m.x, m.y, m.r * 0.2, m.r * 1.35, GRAVITY.fire, 340 + m.r * 2, 5, 7);
    fx.ring(m.x, m.y, m.r * 0.1, m.r * 1.7, this.tones(m.owner).lit, 460 + m.r * 2.5, 3, 7);
    this.fx.push({ kind: 'flash', owner: m.owner, x: m.x, y: m.y, r: m.r, born: this.now, ms: 180 });
    this.scorches.push({ x: m.x, y: m.y, r: m.r * 0.75, born: this.now, ms: m.kind === 'shard' ? 2500 : 5000, seed: m.seed });
    if (this.scorches.length > 40) this.scorches.shift();
    this.shake(m.owner, m.kind === 'shard' ? 90 : big ? 380 : 200, m.kind === 'shard' ? 0.003 : big ? 0.014 : 0.008);
    this.sfx(m.owner, m.kind === 'shard' ? 'explosion-medium' : 'explosion-large', m.x, m.kind === 'shard' ? 1.3 : 0.9, m.kind === 'shard' ? 0.35 : 0.65);
    this.blast(m.owner, m.x, m.y, m.r, m.dmg);
    if (m.kind === 'shard' && this.api.hasUpgrade(m.owner, 'e') && Math.random() < POOL_CHANCE) {
      this.pools.push({ owner: m.owner, x: m.x, y: m.y, born: this.now, tick: 0, t: Math.random() * 8 });
    }
    if (this.api.hasPerk(m.owner, 'quake') && this.simulates(m.owner)) this.api.spawnQuakeWave(m.owner, m.x, m.y);
  }

  private tickPools(dt: number): void {
    const now = this.now;
    this.pools = this.pools.filter((pl) => {
      if (now - pl.born > POOL_MS) return false;
      pl.t += dt;
      const r = splashOf(this.fighter(pl.owner), POOL_R);
      const inside = this.targetsOf(pl.owner).filter((t) => Math.hypot(t.x - pl.x, t.y - pl.y) <= r + this.bodyR(t) * 0.4);
      if (inside.length) {
        pl.tick += dt * 1000;
        if (pl.tick >= POOL_TICK_MS) {
          pl.tick -= POOL_TICK_MS;
          for (const t of inside) this.hurt(pl.owner, t, POOL_DMG, pl.x, pl.y, false, true);
        }
      }
      return true;
    });
  }

  /** Meteor Storm (Click+): a held button rains one more rock near the cursor every second. */
  private tickStorm(down: boolean): void {
    const s = this.side('player');
    if (!down || !this.api.hasUpgrade('player', 'click') || s.placing) { s.stormAt = this.now + STORM_MS; return; }
    if (this.now < s.stormAt) return;
    s.stormAt = this.now + STORM_MS;
    const p = this.aimPoint('player');
    const x = p.x + (Math.random() - 0.5) * 2 * STORM_SPREAD, y = p.y + (Math.random() - 0.5) * 2 * STORM_SPREAD;
    this.doMeteor('player', x, y);
    this.send(`grv-ms:${Math.round(this.mx(x))}:${Math.round(y)}`);
  }

  // ── E: Crumple ─────────────────────────────────────────────────────────────

  doCrumple(owner: Owner, tx: number, ty: number): void {
    const c = this.clamp(tx, ty, 10);
    const f = this.fighter(owner);
    const r = splashOf(f, CRUMPLE_R);
    this.fx.push({ kind: 'crumple', owner, x: c.x, y: c.y, r, born: this.now, ms: 520 });
    this.gfx(owner).well(c.x, c.y, r * 0.8, 420, undefined, 8, this.tones(owner));
    this.avatarOf(owner)?.play('slam', Math.atan2(c.y - f.y, c.x - f.x));
    this.shake(owner, 140, 0.005);
    this.sfx(owner, 'gravity-slam', c.x, 1.2, 0.55);
    // Flatten everyone caught.
    for (const t of this.blast(owner, c.x, c.y, r, CRUMPLE_DMG)) this.flatten(t, owner);
    // Our own rocks still in the air over the blast come apart.
    const n = this.api.hasUpgrade(owner, 'e') ? SHARDS_UP : SHARDS;
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      if (m.owner !== owner || m.kind === 'shard' || m.held) continue;
      const pr = this.fallProgress(m);
      const rock = meteorPos(m.x, m.y, m.dist, pr);
      const overMark = Math.hypot(m.x - c.x, m.y - c.y) <= r + m.r * 0.5;
      const overRock = Math.hypot(rock.x - c.x, rock.y - c.y) <= r + m.rock;
      if (!overMark && !overRock) continue;
      this.meteors.splice(i, 1);
      this.gfx(owner).rocks(rock.x, rock.y, 10, m.rock * 1.6, 9);
      this.gfx(owner).flash(rock.x, rock.y, m.rock * 1.5, 9, METEOR_TONES);
      const spread = m.r * 0.8 + 30;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + Math.random() * 0.6;
        const d = spread * (0.35 + Math.random() * 0.65);
        const p = this.clamp(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d * 0.8, 10);
        const sh = this.addMeteor(owner, 'shard', p.x, p.y, SHARD_R, SHARD_DMG, SHARD_ROCK, SHARD_FALL_MS + k * 45, SHARD_DIST);
        sh.seed = m.seed + k * 7;
      }
    }
  }

  private flatten(t: Fighter, by: Owner): void {
    const until = this.now + FLAT_MS;
    const cur = this.flats.get(t);
    this.flats.set(t, { by, until: Math.max(cur?.until ?? 0, until) });
    t.gravityFlatUntil = Math.max(t.gravityFlatUntil, Date.now() + FLAT_MS);
  }

  // ── R: Gravity Slam ────────────────────────────────────────────────────────

  doSlam(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.slamVictim = this.nearest(this.targetsOf(owner), f.x, f.y);
    s.slamArmedUntil = this.now + SLAM_ARM_MS;
    this.avatarOf(owner)?.play('punch', f.facingAngle);
    this.sfx(owner, 'black-hole', f.x, 1.3, 0.4);
    // A local bot picks its direction straight away; the player's comes from their next move.
    if (owner === 'npc' && this.simulates('npc')) {
      const tg = s.slamVictim;
      this.fireSlam('npc', tg ? Math.atan2(tg.y - f.y, tg.x - f.x) : f.facingAngle);
    }
  }

  /** The direction is known: the victim flies, the orbit is fired the same way. */
  private fireSlam(owner: Owner, ang: number, relay = true): void {
    const s = this.side(owner);
    const v = s.slamVictim;
    s.slamArmedUntil = 0;
    s.slamVictim = null;
    const f = this.fighter(owner);
    this.avatarOf(owner)?.play('slam', ang);
    this.gfx(owner).arms(f.x, f.y, 10, { speed: 260, angle: ang, spread: 0.5, size: 3, life: 420, depth: 8, tones: this.tones(owner) });
    this.sfx(owner, 'gravity-slam', f.x, 1, 0.7);
    this.releaseOrbit(owner, ang);
    if (relay && owner === 'player') this.send(`grv-sd:${this.ma(ang).toFixed(3)}`);
    if (!v || !this.alive(v)) return;
    if (v.netGhost) return; // the victim's own sim flies its body on `grv-sd`
    this.startFlight(v, owner, ang, false);
  }

  private startFlight(v: Fighter, by: Owner, ang: number, selfApplied: boolean): void {
    if (v.unstoppable || v.knockbackImmune) {
      // Too heavy to throw: the slam lands where they stand.
      this.wallHit(v, by, v.x, v.y, selfApplied);
      return;
    }
    this.flights.set(v, {
      by, vx: Math.cos(ang) * SLAM_SPEED, vy: Math.sin(ang) * SLAM_SPEED,
      until: this.now + SLAM_MAX_MS, trail: [{ x: v.x, y: v.y }], selfApplied,
    });
  }

  private tickFlights(dt: number): void {
    const now = this.now;
    const b = this.api.bounds;
    for (const [v, fl] of this.flights) {
      if (!this.alive(v)) { this.flights.delete(v); continue; }
      const r = this.bodyR(v);
      let hitX = NaN, hitY = NaN;
      if (v === this.api.player) {
        // The player's body is driven by `playerVelocity`; this only watches for the wall.
        const atL = fl.vx < 0 && v.x <= b.left + r + 4, atR = fl.vx > 0 && v.x >= b.right - r - 4;
        const atT = fl.vy < 0 && v.y <= b.top + r + 4, atB = fl.vy > 0 && v.y >= b.bottom - r - 4;
        if (atL || atR || atT || atB) { hitX = v.x; hitY = v.y; }
      } else {
        const nx = v.x + fl.vx * dt, ny = v.y + fl.vy * dt;
        const c = this.clamp(nx, ny, r);
        v.setPosition(c.x, c.y);
        (v.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
        if (Math.abs(c.x - nx) > 0.5 || Math.abs(c.y - ny) > 0.5) { hitX = c.x; hitY = c.y; }
      }
      fl.trail.push({ x: v.x, y: v.y });
      if (fl.trail.length > 10) fl.trail.shift();
      if (!Number.isNaN(hitX) || now >= fl.until) {
        this.flights.delete(v);
        this.wallHit(v, fl.by, Number.isNaN(hitX) ? v.x : hitX, Number.isNaN(hitY) ? v.y : hitY, fl.selfApplied);
      }
    }
  }

  private wallHit(v: Fighter, by: Owner, x: number, y: number, selfApplied: boolean): void {
    const fx = this.gfx(by);
    fx.impact(x, y, 70, { tones: this.tones(by), rocks: 10, dust: 2, duration: 420, crater: false });
    fx.ring(x, y, 10, 110, GRAVITY.violet, 380, 5, 8);
    this.shake(by, 220, 0.01);
    this.sfx(by, 'gravity-slam', x, 0.8, 0.8);
    if (selfApplied) {
      // Online: a slam the remote Gravity threw at us. Our own sim lands it on our own body.
      v.takeDamage(SLAM_WALL_DMG, { source: this.api.npc, sourceX: x, sourceY: y, netApplied: true });
    } else {
      this.hurt(by, v, SLAM_WALL_DMG, x, y);
    }
    if (selfApplied || this.simulates(by)) {
      if (!v.unstoppable) v.stunnedUntil = Math.max(v.stunnedUntil, Date.now() + SLAM_STUN_MS);
      if (this.api.hasUpgrade(by, 'r')) this.anchors.push({ owner: by, x, y, victim: v, until: this.now + ANCHOR_MS, t: 0 });
    }
  }

  private tickAnchors(dt: number): void {
    const now = this.now;
    this.anchors = this.anchors.filter((a) => {
      if (now >= a.until || !this.alive(a.victim)) return false;
      a.t += dt;
      const v = a.victim;
      const d = Math.hypot(v.x - a.x, v.y - a.y);
      if (d > ANCHOR_REACH && v !== this.api.player && !this.flights.has(v)) {
        const k = ANCHOR_REACH / d;
        v.setPosition(a.x + (v.x - a.x) * k, a.y + (v.y - a.y) * k);
      }
      return true;
    });
  }

  private anchorOf(f: Fighter): Anchor | undefined { return this.anchors.find((a) => a.victim === f); }

  /** The player's next movement direction, or null while they are not pressing one. */
  private moveDir(): number | null {
    const { wKey, aKey, sKey, dKey } = this.api;
    const dx = (dKey.isDown ? 1 : 0) - (aKey.isDown ? 1 : 0);
    const dy = (sKey.isDown ? 1 : 0) - (wKey.isDown ? 1 : 0);
    if (dx === 0 && dy === 0) return null;
    return Math.atan2(dy, dx);
  }

  private tickSlamArm(): void {
    const s = this.side('player');
    if (s.slamArmedUntil <= 0) return;
    const dir = this.moveDir();
    if (dir !== null) { this.fireSlam('player', dir); return; }
    if (this.now >= s.slamArmedUntil) {
      const p = this.aimPoint('player'), f = this.api.player;
      this.fireSlam('player', Math.atan2(p.y - f.y, p.x - f.x));
    }
  }

  // ── F: Handicap ────────────────────────────────────────────────────────────

  doHandicap(owner: Owner): void {
    const s = this.side(owner);
    if (s.weights >= WEIGHT_MAX) return;
    s.weights++;
    s.lastWeightAt = this.now;
    const f = this.fighter(owner);
    this.gfx(owner).flash(f.x, f.y + 22, 12, 8, this.tones(owner));
    this.avatarOf(owner)?.play('raise');
    this.sfx(owner, 'gravity-slam', f.x, 1.8, 0.3);
  }

  // ── Q: Cataclysm ───────────────────────────────────────────────────────────

  cataclysmReady(owner: Owner): boolean {
    const s = this.side(owner);
    return !s.placing && s.tension >= TENSION_MAX - 0.001;
  }

  doCataclysm(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    if (s.placing) return;
    s.placing = true;
    s.placeUntil = this.now + CATA_PLACE_MS;
    const f = this.fighter(owner);
    this.avatarOf(owner)?.play('raise');
    this.sfx(owner, 'moon-landing', f.x, 1.3, 0.4);
    // A local bot sets its whole sky down at once and calls it a moment later.
    if (owner === 'npc' && this.simulates('npc')) {
      this.botPlace(tx, ty);
      this.api.scene.time.delayedCall(900, () => { if (this.side('npc').placing) this.cataGo('npc'); });
    }
  }

  private placeMark(owner: Owner, x: number, y: number, tier: number, relay = true): boolean {
    const s = this.side(owner);
    const tr = CATA_TIERS[Phaser.Math.Clamp(tier, 0, CATA_TIERS.length - 1)];
    if (owner === 'player' || this.simulates(owner)) {
      if (s.tension + 0.001 < tr.cost) return false;
      s.tension -= tr.cost;
    } else {
      s.tension = Math.max(0, s.tension - tr.cost);
    }
    const p = this.clamp(x, y, 10);
    this.addMeteor(owner, 'cata', p.x, p.y, tr.r, tr.dmg, tr.rock, CATA_FALL_MS, CATA_DIST, true);
    this.gfx(owner).bloom(p.x, p.y, splashOf(this.fighter(owner), tr.r) * 0.5, 6, 3, this.tones(owner));
    this.sfx(owner, 'ui-click', p.x, 0.8, 0.3);
    if (relay && owner === 'player') this.send(`grv-cm:${Math.round(this.mx(p.x))}:${Math.round(p.y)}:${tier}`);
    return true;
  }

  private cheapest(): number { return CATA_TIERS[0].cost; }

  /** Every placed mark falls at once. */
  private cataGo(owner: Owner, relay = true): void {
    const s = this.side(owner);
    s.placing = false;
    const now = this.now;
    let i = 0;
    for (const m of this.meteors) {
      if (m.owner !== owner || !m.held) continue;
      m.held = false;
      m.born = now;
      m.fireAt = now + CATA_FALL_MS + Math.random() * CATA_STAGGER_MS;
      i++;
    }
    if (i > 0) {
      this.shake(owner, 600, 0.004);
      this.sfx(owner, 'moon-landing', this.fighter(owner).x, 1, 0.8);
    }
    if (relay && owner === 'player') this.send('grv-cg');
  }

  private tickPlacing(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.placing) continue;
      if (!this.isGrav(owner)) { s.placing = false; continue; }
      if (owner === 'npc' && !this.simulates('npc')) continue; // the remote calls its own go
      if (this.now >= s.placeUntil || s.tension + 0.001 < this.cheapest()) this.cataGo(owner);
    }
  }

  private onWheel = (_p: unknown, _o: unknown, _dx: number, dy: number): void => {
    const s = this.side('player');
    if (!s.placing || !this.isGrav('player')) return;
    s.tier = Phaser.Math.Clamp(s.tier + (dy < 0 ? 1 : -1), 0, CATA_TIERS.length - 1);
  };

  private botPlace(tx: number, ty: number): void {
    const s = this.side('npc');
    const tgt = this.nearest(this.targetsOf('npc'), tx, ty);
    const cx = tgt?.x ?? tx, cy = tgt?.y ?? ty;
    // The big one on them, then a ring on everywhere they could run.
    this.placeMark('npc', cx, cy, 4, false);
    let a = Math.random() * TAU;
    while (s.tension >= CATA_TIERS[1].cost) {
      this.placeMark('npc', cx + Math.cos(a) * 170, cy + Math.sin(a) * 140, 1, false);
      a += TAU / 5;
    }
    while (s.tension >= this.cheapest()) {
      this.placeMark('npc', cx + (Math.random() - 0.5) * 300, cy + (Math.random() - 0.5) * 240, 0, false);
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.cooled) f.gravityCooldownMult = 1;
    for (const f of this.slowed) f.gravitySlowMult = 1;
    this.cooled.clear();
    this.slowed.clear();
    for (const o of this.orbiters) o.p.hitOverride = o.prevOverride;
    this.sides = { player: makeSide(), npc: makeSide() };
    this.meteors = [];
    this.scorches = [];
    this.pools = [];
    this.orbiters = [];
    this.released = [];
    this.flights.clear();
    this.flats.clear();
    this.anchors = [];
    this.fx = [];
    this.rolled = new WeakSet();
    this.barsMode = '';
    this.t = 0;
    this.fxBy = { player: null, npc: null };
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.api.scene.input?.off('wheel', this.onWheel);
    this.wheelBound = false;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.bodyGfx, this.airGfx, this.uiGfx]) g?.destroy();
    this.groundGfx = this.bodyGfx = this.airGfx = this.uiGfx = null;
    this.cataText?.destroy(); this.cataText = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(9.6);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
    if (!this.wheelBound && this.isGrav('player')) {
      scene.input.on('wheel', this.onWheel);
      this.wheelBound = true;
    }
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new GravityAvatar(this.api.scene, this.col(owner), this.tones(owner));
  }

  private avatarOf(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }

  private updateAvatars(delta: number): void {
    if (this.isGrav('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isGrav('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isGrav('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isGrav('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    for (const owner of BOTH) {
      const av = this.avatarOf(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      const p = this.aimPoint(owner);
      av.setFacing(Math.atan2(p.y - f.y, p.x - f.x));
      av.setIntensity(1 + this.tensionOf(owner) * 0.4);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : this.alive(f) ? f.alpha : 0);
    }
  }

  private anyGrav(): boolean { return BOTH.some((o) => this.isGrav(o)); }

  private idle(): boolean {
    if (this.anyGrav() || this.playerAvatar || this.npcAvatar) return false;
    return !(this.meteors.length || this.scorches.length || this.pools.length || this.orbiters.length
      || this.released.length || this.flights.size || this.flats.size || this.anchors.length || this.fx.length
      || this.slowed.size || this.cooled.size);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.tickTension(dt);
    this.tickCatches();
    this.tickOrbit(dt);
    this.tickReleased();
    this.tickMeteors();
    this.tickPools(dt);
    this.tickPlacing();
    this.tickFlights(dt);
    this.tickAnchors(dt);
    this.applyMults();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.scorches = this.scorches.filter((s) => now - s.born < s.ms);
    this.statusTray();
    this.relabelBars();
    this.draw();
    this.updateAvatars(delta);
  }

  private statusTray(): void {
    const s = this.side('player');
    const on = this.isGrav('player') && s.weights > 0;
    this.api.setStatusIndicator('gravity-weights', on ? {
      name: 'Handicap', emoji: '⚖️', color: 0x8844cc, count: s.weights,
      description: `Wearing ${s.weights} gravity weight${s.weights === 1 ? '' : 's'}: slower moves and cooldowns, and tension builds. Dodge to drop them.`,
    } : null);
  }

  /** Tray labels: F counts the weights, Q reads the Cataclysm budget while it is being spent. */
  private relabelBars(): void {
    if (!this.isGrav('player')) { this.barsMode = ''; return; }
    const s = this.side('player');
    const mode = `${s.weights}|${s.placing ? Math.floor(s.tension) : -1}`;
    if (mode === this.barsMode) return;
    this.barsMode = mode;
    this.api.abilityBars.forEach((bar) => {
      const ab = gravityElement.abilities.find((a) => a.id === bar.abilityId);
      if (!ab) return;
      let name = ab.name;
      if (ab.id === GRAVITY_ID.f) name = `Handicap (${s.weights}/${WEIGHT_MAX})`;
      if (ab.id === GRAVITY_ID.q && s.placing) name = `Cataclysm — ${Math.floor(s.tension)} left (Q: drop)`;
      bar.lbl?.setText(`${ab.displayKey}  ${name}`);
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx, bg = this.bodyGfx, ag = this.airGfx, ug = this.uiGfx;
    if (!gg || !bg || !ag || !ug) return;
    gg.clear(); bg.clear(); ag.clear(); ug.clear();
    const now = this.now;
    const t = this.t;

    for (const sc of this.scorches) {
      drawScorch(gg, this.col('player'), sc.x, sc.y, sc.r, (now - sc.born) / sc.ms, sc.seed, t);
    }
    for (const pl of this.pools) {
      GravityFx.drawFirePool(gg, this.col(pl.owner), pl.x, pl.y, splashOf(this.fighter(pl.owner), POOL_R), pl.t,
        Phaser.Math.Clamp((POOL_MS - (now - pl.born)) / POOL_MS, 0, 1) * 0.5 + 0.5);
    }
    // The fields.
    for (const owner of BOTH) {
      if (!this.isGrav(owner)) continue;
      const f = this.fighter(owner);
      if (!this.alive(f) || f.forceInvisible) continue;
      drawField(gg, this.col(owner), this.tones(owner), f.x, f.y, this.fieldR(owner), this.tensionOf(owner), t);
    }
    // Marks on the ground.
    for (const m of this.meteors) {
      drawMeteorMark(gg, this.col(m.owner), this.tones(m.owner), m.x, m.y, m.r, this.fallProgress(m), t, m.held);
    }
    for (const a of this.anchors) {
      const v = a.victim;
      GravityFx.drawAnchor(gg, this.col(a.owner), this.tones(a.owner), a.x, a.y, v.x, v.y, a.t,
        Phaser.Math.Clamp(Math.hypot(v.x - a.x, v.y - a.y) / ANCHOR_REACH, 0, 1));
    }

    // Weights hanging off their wearers.
    for (const owner of BOTH) {
      if (!this.isGrav(owner)) continue;
      const f = this.fighter(owner);
      const n = this.side(owner).weights;
      if (!this.alive(f) || f.forceInvisible || n <= 0) continue;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * 16;
        const sway = Math.sin(t * 2.4 + i * 1.7) * 4;
        drawWeight(bg, this.col(owner), this.tones(owner), f.x + off * 0.5, f.y + 14, f.x + off + sway, f.y + 34 + Math.abs(off) * 0.2, t);
      }
    }

    // In the air: rocks, halos, trails, blasts.
    for (const m of this.meteors) {
      if (m.held) continue;
      const p = this.fallProgress(m);
      const pos = meteorPos(m.x, m.y, m.dist, p);
      drawComet(ag, this.col(m.owner), this.tones(m.owner), pos.x, pos.y, m.rock * pos.scale, METEOR_ENTRY, t, p, m.seed);
    }
    for (const o of this.orbiters) drawOrbitHalo(ag, this.col(o.owner), this.tones(o.owner), o.p.x, o.p.y, t + o.ang);
    for (const r of this.released) drawTrail(ag, this.col(r.owner), this.tones(r.owner), r.trail, 5);
    for (const [v, fl] of this.flights) {
      drawTrail(ag, this.col(fl.by), this.tones(fl.by), fl.trail, this.bodyR(v) * 0.6);
    }
    for (const [f, fl] of this.flats) {
      if (!this.alive(f) || f.forceInvisible) continue;
      drawFlattened(ag, this.col(fl.by), this.tones(fl.by), f.x, f.y, this.bodyR(f), Phaser.Math.Clamp((fl.until - now) / 300, 0, 1), t);
    }
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.slamArmedUntil > now && s.slamVictim && this.alive(s.slamVictim)) {
        drawSlamGrip(ag, this.col(owner), this.tones(owner), s.slamVictim.x, s.slamVictim.y, this.bodyR(s.slamVictim), t);
      }
    }
    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      if (e.kind === 'crumple') drawCrumple(ag, this.col(e.owner), this.tones(e.owner), e.x, e.y, e.r, k, t);
      else {
        ag.fillStyle(this.api.color(e.owner, GRAVITY.ember), 0.35 * (1 - k));
        ag.fillCircle(e.x, e.y, e.r * (0.45 + k * 0.4));
        ag.fillStyle(this.api.color(e.owner, GRAVITY.white), 0.85 * (1 - k));
        ag.fillCircle(e.x, e.y, e.r * (0.22 + k * 0.25));
      }
    }

    // Cataclysm: the ghost under the cursor and the budget beside it.
    const ps = this.side('player');
    if (ps.placing && this.isGrav('player')) {
      const p = this.aimPoint('player');
      const tr = CATA_TIERS[ps.tier];
      drawCataGhost(ag, this.col('player'), VOID_TONES, p.x, p.y, splashOf(this.fighter('player'), tr.r), t, ps.tension + 0.001 >= tr.cost);
      if (!this.cataText) {
        this.cataText = this.api.scene.add.text(0, 0, '', {
          fontFamily: FONT_DISPLAY, fontSize: '14px', color: '#e8dcff', stroke: '#1a0a2e', strokeThickness: 4,
        }).setOrigin(0.5, 1).setDepth(10.3);
      }
      this.cataText.setText(`${tr.cost} / ${Math.floor(ps.tension)}  ·  scroll to size`).setPosition(p.x, p.y - splashOf(this.fighter('player'), tr.r) * 0.7 - 6).setVisible(true);
    } else if (this.cataText) {
      this.cataText.setVisible(false);
    }

    // The tension bar, under the big health bar.
    if (this.isGrav('player')) {
      drawTensionBar(ug, this.col('player'), this.api.width / 2, this.api.stripTop() + 6, 300,
        this.tensionOf('player'), ps.weights, BUFF_FROM, t);
    }
  }

  // ── Input ──────────────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isGrav('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    const down = pointer.leftButtonDown();
    const pressed = down && !s.ptrWasDown;
    s.ptrWasDown = down;
    if (!this.alive(p)) return;
    const ctx = () => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });

    if (s.placing) {
      if (pressed && !this.placeMark('player', this.api.pointer.worldX, this.api.pointer.worldY, s.tier)) denied();
      if (just(qKey)) this.cataGo('player');
    } else {
      if (pressed) p.castAbility(GRAVITY_ID.click, ctx());
      this.tickStorm(down);
      if (just(qKey)) {
        if (!this.cataclysmReady('player') || !p.castAbility(GRAVITY_ID.q, ctx())) denied();
      }
    }
    if (just(eKey) && !p.castAbility(GRAVITY_ID.e, ctx())) denied();
    if (just(rKey) && s.slamArmedUntil <= this.now && !p.castAbility(GRAVITY_ID.r, ctx())) denied();
    if (just(fKey)) {
      if (s.weights >= WEIGHT_MAX || !p.castAbility(GRAVITY_ID.f, ctx())) denied();
    }
    this.tickSlamArm();
  }

  getPlayerSpeedMult(): number {
    const p = this.api.player;
    if (!p) return 1;
    return p.gravitySlowMult * (this.isGrav('player') ? this.ownSpeed('player') : 1);
  }

  getNpcSpeedMult(): number {
    const n = this.api.npc;
    if (!n || this.api.isInvasion) return 1;
    return n.gravitySlowMult * (this.isGrav('npc') ? this.ownSpeed('npc') : 1);
  }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const fl = this.flights.get(this.api.player);
    return fl ? { vx: fl.vx, vy: fl.vy } : null;
  }

  isPlayerControlLost(): boolean { return this.flights.has(this.api.player); }

  locksNpc(): boolean {
    const n = this.api.npc;
    return !!n && !n.netGhost && this.flights.has(n);
  }

  getBarRatio(abilityId: string): number | null {
    if (!this.isGrav('player')) return null;
    const s = this.side('player');
    switch (abilityId) {
      case GRAVITY_ID.q: return s.placing ? 1 : this.tensionOf('player');
      case GRAVITY_ID.r: return s.slamArmedUntil > this.now ? 1 : null;
      case GRAVITY_ID.f: return s.weights >= WEIGHT_MAX ? 0 : null;
    }
    return null;
  }

  cancelCharges(f: Fighter): string[] {
    const out: string[] = [];
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f) continue;
      const s = this.side(owner);
      if (s.slamArmedUntil > this.now) { s.slamArmedUntil = 0; s.slamVictim = null; out.push('Gravity Slam'); }
      if (s.placing) {
        s.placing = false;
        this.meteors = this.meteors.filter((m) => !(m.owner === owner && m.held));
        out.push('Cataclysm');
      }
    }
    return out;
  }

  /** Online pseudo-casts, all `grv-`. Coordinates arrive in the sender's frame (mirrored here). */
  replayNet(id: string): boolean {
    if (!id.startsWith('grv-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const me = this.api.player;
    switch (head) {
      case 'grv-tn': {
        const s = this.side('npc');
        s.tension = Phaser.Math.Clamp(n(0), 0, TENSION_MAX);
        s.weights = Phaser.Math.Clamp(Math.round(n(1)), 0, WEIGHT_MAX);
        break;
      }
      case 'grv-ms': this.doMeteor('npc', this.mx(n(0)), n(1)); break;
      case 'grv-cp': {
        // The shooter's sim caught one of its own shots in our field: take our copy of it.
        const x = this.mx(n(0)), y = n(1);
        let best: Projectile | null = null, bd = 90;
        for (const p of this.shots()) {
          if (!p.active || p.isFromPlayer || this.isOrbiting(p)) continue;
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bd) { bd = d; best = p; }
        }
        if (best && this.isGrav('player')) this.capture('player', best, true);
        break;
      }
      case 'grv-sd': {
        // The remote Gravity threw its slam: our body flies, our copies of its orbit fire.
        const ang = n(0);
        this.side('npc').slamArmedUntil = 0;
        this.side('npc').slamVictim = null;
        this.releaseOrbit('npc', ang);
        this.avatarOf('npc')?.play('slam', ang);
        if (this.alive(me)) this.startFlight(me, 'npc', ang, true);
        break;
      }
      case 'grv-cm': {
        const s = this.side('npc');
        s.placing = true;
        this.placeMark('npc', this.mx(n(0)), n(1), Math.round(n(2)), false);
        break;
      }
      case 'grv-cg': this.cataGo('npc', false); break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every geometry check kit-side:
  //   Meteor → Crumple: a rock of ours still in the air near the target is shattered over them,
  //     flattening them in the same blast (`npcShatterSpot`).
  //   Crumple → Meteor: a flattened (or anchored) target barely moves, so the next meteor is
  //     aimed dead on them rather than led (`npcPinned`).
  //   Field → Gravity Slam: with shots in orbit, the slam is thrown at the target so the orbit
  //     flies after them (`npcOrbitLoaded`).
  //   Handicap → tension → Cataclysm: weights go on while it is safe, come off (a dodge) when the
  //     target closes or the bar is full, and a full bar is spent on a ring of meteors.

  /** A meteor of ours in the air whose blast would also catch the target. Side-effect free. */
  npcShatterSpot(target: Fighter): Pt | null {
    for (const m of this.meteors) {
      if (m.owner !== 'npc' || m.kind === 'shard' || m.held) continue;
      const p = this.fallProgress(m);
      if (p < 0.25 || p > 0.85) continue;
      if (Math.hypot(m.x - target.x, m.y - target.y) > splashOf(this.fighter('npc'), CRUMPLE_R) + m.r) continue;
      return { x: (m.x + target.x) / 2, y: (m.y + target.y) / 2 };
    }
    return null;
  }

  npcPinned(target: Fighter): boolean {
    const fl = this.flats.get(target);
    return (!!fl && fl.until > this.now) || !!this.anchorOf(target) || target.stunnedUntil > Date.now();
  }

  npcOrbitLoaded(): boolean { return this.orbitCount('npc') >= 2; }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    if (s.placing) return null;
    const ready = (id: string): boolean => b.self.getCooldownRatio(id) >= 1;

    // The "dodge": weights come off when the bar is full or the target is on top of us.
    if (s.weights > 0 && (s.tension >= TENSION_MAX || (b.dist < 170 && b.hpRatio < 0.6))) {
      this.shedWeights('npc');
      const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x) + 0.6;
      b.moveToward(b.self.x + Math.cos(a) * 160, b.self.y + Math.sin(a) * 160, 10);
    }

    if (!b.skipSpecials) {
      if (this.cataclysmReady('npc') && b.dist < 700) { const c = cast(GRAVITY_ID.q, tgt.x, tgt.y); if (c) return c; }
      const shatter = this.npcShatterSpot(tgt);
      if (shatter && ready(GRAVITY_ID.e)) { const c = cast(GRAVITY_ID.e, shatter.x, shatter.y); if (c) return c; }
      if (this.npcOrbitLoaded() && ready(GRAVITY_ID.r) && b.dist < 600) { const c = cast(GRAVITY_ID.r); if (c) return c; }
      if (ready(GRAVITY_ID.e) && b.dist < 260) { const c = cast(GRAVITY_ID.e, tgt.x, tgt.y); if (c) return c; }
      if (ready(GRAVITY_ID.r) && b.dist < 220) { const c = cast(GRAVITY_ID.r); if (c) return c; }
      if (ready(GRAVITY_ID.f) && s.weights < WEIGHT_MAX && s.tension < TENSION_MAX && b.dist > 300 && b.hpRatio > 0.45) {
        const c = cast(GRAVITY_ID.f); if (c) return c;
      }
    }

    if (ready(GRAVITY_ID.click) && b.dist < 750) {
      if (this.npcPinned(tgt)) return cast(GRAVITY_ID.click, tgt.x, tgt.y);
      // Lead a moving target by half the fall.
      const body = tgt.body as Phaser.Physics.Arcade.Body | null;
      const lead = (METEOR_FALL_MS / 1000) * 0.5;
      const x = b.aimX + (body?.velocity.x ?? 0) * lead, y = b.aimY + (body?.velocity.y ?? 0) * lead;
      return cast(GRAVITY_ID.click, x, y);
    }
    return null;
  }
}
