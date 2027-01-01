import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import type { Projectile } from '../../combat/Projectile';
import { DEFAULT_SIGILS, equippedSigils, FISH_KINDS, FishKind, SHOAL_ROOM, SIGILS, sigil } from '../../data/VoidSigils';
import { FONT_DISPLAY } from '../../ui/Theme';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, KitObjective, Owner } from './KitModule';
import { ShoalHost, VoidShoal } from './VoidShoal';
import {
  VoidAvatar, VoidColorFn, drawCloak, drawCrystal, drawCrystalBar, drawDomain, drawHold, drawHpPip, drawProjBar, drawRemnant, drawSea,
  drawSickle, drawSigilRing, drawStream, drawTrail, drawVacuum, drawVoidPuff, sigilSlotX,
} from './VoidVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const VOID_ELEMENT_ID = 'void';
export const VOID_ID = { slash: 'void-slash', awaken: 'void-awaken', cloak: 'void-cloak', age: 'void-age', sea: 'void-sea' };

// ── Passive: the crystal and its goop ─────────────────────────────────────────
/** How far the crystal stands from its owner's side wall. */
const CRYSTAL_INSET = 92;
const CRYSTAL_R = 24;
const DOMAIN_R = 221;
/** Enemies in the goop move at this fraction of their speed… */
const DOMAIN_SLOW = 0.25;
/** …and enemy shots at this one. */
const DOMAIN_PROJ_SLOW = 0.1;
/** Invasion: the crystal rides along this far above the Void user. */
const INVASION_CRYSTAL_LIFT = 58;

// ── Passive: remnant ──────────────────────────────────────────────────────────
const REM_MAX = 100;
const REM_START = 35;
/** A killed shot pays by how hard it hit: `PAY_BASE` + `PAY_RATE` of its damage, between the two limits. */
const PAY_BASE = 1.5;
const PAY_RATE = 0.35;
const PAY_LIMITS: [number, number] = [2, 9];
/** Abyss Slash scrapes this much off whoever it hits, so an enemy with no shots still feeds you. */
const SLASH_PAY = 1.5;
/** Shots eaten by Age of Destruction pay half: it should not pay for itself. */
const AGE_PAY = 0.5;

// ── Click: Abyss Slash ────────────────────────────────────────────────────────
const SLASH_REACH = 105;
const SLASH_ARC = 1.0;
const SLASH_DMG = 6;
const SLASH_CD = 380;
const SLASH_FX_MS = 260;
/** Inner Decay (Click+): 0–1, filled standing in someone and gone fast. */
const DECAY_R = 34;
const DECAY_UP = 0.25;
const DECAY_DOWN = 0.5;
const DECAY_DMG = 0.8;
const DECAY_HASTE = 0.4;

// ── R: Void Cloak ─────────────────────────────────────────────────────────────
const CLOAK_MS = 4000;
const CLOAK_SPEED = 1.4;
const TRAIL_EVERY = 20;
const TRAIL_MS = 2500;
const TRAIL_R = 26;
const TRAIL_SLOW = 0.65;
const TRAIL_PROJ_SLOW = 0.4;
const TRAIL_DMG = 3;
const TRAIL_TICK = 500;
const TRAIL_STRIP = 4;
/** Vacuum Fill (R+). */
const VACUUM_R = 320;
const VACUUM_MS = 2500;
const VACUUM_LEASH = 30;

// ── F: Age of Destruction ─────────────────────────────────────────────────────
const AGE_COST = 14;
const AGE_MIN = 6;
const AGE_TICK = 110;
const AGE_DMG = 4;
const AGE_REACH = 330;
const AGE_HALF = 0.12;
const AGE_STRIP = 3;
const AGE_BOT_TURN = 2.6;
/** The mouth's grip (F+). */
const GRAB_R = 210;
const GRAB_AT = 54;
const GRAB_HP = 45;
const GRAB_AGAIN = 1600;
const HOLD_PULL = 640;

// ── Q: Primordial Sea ─────────────────────────────────────────────────────────
const SEA_MS = 18000;
const SEA_SLOW = 0.2;
const WAVE_MS = 1000;
const WAVE_DMG = 8;
const WAVE_INVASION_R = 420;
/** With no fish left in it the sea drains, but never before this. */
const SEA_LEAST = 6000;

const POISON_DMG = 3;

// ── Focuses ───────────────────────────────────────────────────────────────────
const UNDERTOW_SEA = 24000;
const UNDERTOW_SWIM = 1.35;
const UNDERTOW_TOWER = 0.75;
const LEASH_REACH = 165;
const LEASH_AGE = 460;
const LEASH_COST = 1.3;
const PROCESSION_ROOM = 14;
const PROCESSION_COST = 0.75;
const PROCESSION_AGE = 2;
const PROCESSION_SLASH = 4;

interface Trail { owner: Owner; x: number; y: number; r: number; born: number; until: number }
interface Age { nextTick: number; startedAt: number }
interface Sea { at: number; until: number; dark: boolean; dir: number; washed: Set<Fighter> }
interface Hold { f: Fighter; owner: Owner; kind: 'cloak' | 'mouth'; until: number; hp: number; sentAt: number }
interface Push { f: Fighter; dx: number; dy: number; born: number; ms: number; done: number }
interface Fx { kind: 'slash' | 'vacuum' | 'puff'; owner: Owner; x: number; y: number; ang: number; r: number; born: number; ms: number; dir: number; rot: number }

interface Side {
  cx: number; cy: number; crystalFlash: number; pulse: number;
  remnant: number; bump: number; sigils: FishKind[] | null; pick: number;
  decay: number; swing: number; cloakUntil: number; trailX: number; trailY: number;
  age: Age | null; aim: number; sea: Sea | null; regrab: Map<Fighter, number>;
}
const makeSide = (): Side => ({
  cx: 0, cy: 0, crystalFlash: 0, pulse: 0, remnant: 0, bump: 0, sigils: null, pick: 0, decay: 0, swing: 1, cloakUntil: 0, trailX: 0, trailY: 0,
  age: null, aim: 0, sea: null, regrab: new Map(),
});

/**
 * Void: a tower defence. Its crystal stands on its own side of the arena in a pool of goop, and it calls dark fish to
 * guard it (`VoidShoal`, `data/VoidSigils.ts`).
 *
 * - **The crystal** — the Void body is `Fighter.voidWarded`: nothing hurts it, and enemy shots pass straight through.
 *   Shots and AoE that reach the crystal hurt the Void user instead (`DamageOpts.voidCrystal`). The goop slows enemies to
 *   25% and their shots to 10%. Invasion: husks fire no Projectiles and know no crystal, so there the ward is off and
 *   the crystal, its goop and the whole shoal move along with the player.
 * - **Remnant** — paid by every enemy shot killed (`strip`), spent on fish and on Age of Destruction.
 * - **Abyss Slash / Inner Decay (Click+)** — a melee sickle; decay fills while standing inside an enemy.
 * - **Awaken** — the picked sigil's fish, where you stand, in the goop.
 * - **Void Cloak / Vacuum Fill (R+)** — speed and a trail; recast, it pulls everyone in and holds them.
 * - **Age of Destruction / the grip (F+)** — a held stream; upgraded, it holds whoever it catches in front of the mouth
 *   until they have damaged the tentacles enough. A warded body reports what would have hit it (`Fighter.voidWardHit`).
 * - **Primordial Sea / Return to Void (Q+)** — a wave that carries the enemy to the far wall, then the shoal's attack.
 *
 * Online (attacker-authoritative): the attacker's sim decides hits on the crystal, on fish and on the tentacles; the
 * Void owner's sim decides everything it deals. Everyone sees the arena turned round, so every x here is mirrored on
 * arrival. Relays, all `vd-`: `s:kind:id:x:y` (a fish called), `fb:id` (my fish bit), `fh:id:hp` / `fk:id` (I hurt or
 * killed yours), `v` (Vacuum Fill), `ae` (the stream stopped), `t:hp` (I have the tentacles down to this).
 */
export class VoidKit implements KitModule {
  readonly id = VOID_ELEMENT_ID;
  private api: KitArenaApi & { stripTop: () => number };
  private readonly pcol: VoidColorFn;
  private readonly ncol: VoidColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bodyGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private barGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private radialGfx: Phaser.GameObjects.Graphics | null = null;
  private hudText: Phaser.GameObjects.Text[] = [];

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private readonly shoal: VoidShoal;
  /** Getters, not fields: Blast Infuse walks fields and already finds these in the shoal. */
  get fish(): VoidShoal['fish'] { return this.shoal.fish; }
  get barbs(): VoidShoal['barbs'] { return this.shoal.barbs; }
  private trails: Trail[] = [];
  private holds: Hold[] = [];
  private pushes: Push[] = [];
  private fx: Fx[] = [];
  /** What slows a foe, beyond where it is standing. */
  private slows: Array<{ f: Fighter; mult: number; until: number }> = [];
  private slowedFoes = new Set<Fighter>();
  private poisons = new Map<Fighter, { owner: Owner; until: number; nextAt: number }>();
  private trailTick = new Map<Fighter, number>();
  /** Projectile damage before any stripping, for the purple bars and the pay. */
  private origDmg = new WeakMap<Projectile, number>();
  private voided = new Set<Projectile>();
  /** Shots going slower than they were fired: their own speed, and the share of it they have now. */
  private slowed = new Map<Projectile, { v: number; m: number }>();
  private heldShots = new Map<Projectile, number>();
  private shotPoison = new Map<Projectile, { owner: Owner; dps: number; until: number }>();
  private radialOpenAt = -1;
  private radialHover = -1;
  private prevRight = false;
  private t = 0;

  constructor(api: KitArenaApi & { stripTop: () => number }) {
    this.api = api;
    this.pcol = (base) => api.color('player', base);
    this.ncol = (base) => api.color('npc', base);
    this.shoal = new VoidShoal(this.host());
  }

  private host(): ShoalHost {
    const kit = this;
    return {
      get api() { return kit.api; },
      get now() { return kit.now; },
      col: (o) => kit.col(o), fighter: (o) => kit.fighter(o), simulates: (o) => kit.simulates(o), canHurt: (o) => kit.canHurt(o),
      hostileShots: (o) => kit.hostileShots(o), targetsOf: (o) => kit.targetsOf(o), nearestTarget: (o, x, y, max) => kit.nearestTarget(o, x, y, max),
      bodyR: (f) => kit.bodyR(f), projR: (p) => kit.projR(p),
      strip: (p, amt, o, pay) => kit.strip(p, amt, o, pay),
      holdShot: (p, ms) => { kit.heldShots.set(p, Math.max(kit.heldShots.get(p) ?? 0, kit.now + ms)); },
      poisonShot: (p, owner, dps, ms) => { kit.shotPoison.set(p, { owner, dps, until: kit.now + ms }); },
      hurt: (o, t, d, x, y) => kit.hurt(o, t, d, x, y),
      slowFoe: (f, mult, ms) => { kit.slows.push({ f, mult, until: kit.now + ms * f.statusDurMult }); },
      poisonFoe: (o, f, ms) => kit.poisonFoe(o, f, ms),
      healCrystal: (o, n) => kit.healCrystal(o, n),
      drag: (f, x, y, px) => kit.drag(f, x, y, px),
      seaOf: (o) => kit.side(o).sea,
      towerMult: (o) => (kit.focus(o, 'undertow') ? UNDERTOW_TOWER : 1),
      swimMult: (o) => (kit.focus(o, 'undertow') ? UNDERTOW_SWIM : 1),
      send: (id) => kit.send(id),
      sfx: (o, name, x, rate, volume) => kit.sfx(o, name, x, rate, volume),
    };
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private other(owner: Owner): Owner { return owner === 'player' ? 'npc' : 'player'; }
  private col(owner: Owner): VoidColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private up(owner: Owner, slot: string): boolean { return this.api.hasUpgrade(owner, slot); }
  private focus(owner: Owner, name: 'undertow' | 'leash' | 'procession'): boolean { return this.api.hasFocus(owner, `void-${name}`); }

  private isVoid(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === VOID_ELEMENT_ID : this.api.npcElementId === VOID_ELEMENT_ID;
  }

  /** Whether this sim decides what this side's kit does (an online opponent is only drawn here). */
  private simulates(owner: Owner): boolean { return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion); }
  /** Hits on what is Void's (crystal, fish, tentacles) are decided by the attacker's sim. */
  private canHurt(owner: Owner): boolean { return !(this.online && owner === 'player'); }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }
  private nearestTarget(owner: Owner, x: number, y: number, max = Infinity): Fighter | null {
    let best: Fighter | null = null, bd = max;
    for (const t of this.targetsOf(owner)) { const d = Math.hypot(t.x - x, t.y - y); if (d < bd) { bd = d; best = t; } }
    return best;
  }

  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void { Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 }); }
  private flare(owner: Owner): void { const av = this.avatar(owner); if (av instanceof VoidAvatar) av.flare = 1; }

  private aimOf(owner: Owner): number {
    const f = this.fighter(owner);
    if (owner === 'player') { const p = this.api.pointer; return Math.atan2(p.worldY - f.y, p.worldX - f.x); }
    // An opponent's replica looks where its own player is looking; a bot looks at whoever it is fighting.
    if (!this.simulates(owner)) return f.facingAngle;
    const t = this.nearestTarget(owner, f.x, f.y);
    return t ? Math.atan2(t.y - f.y, t.x - f.x) : f.facingAngle;
  }
  /** Where the mouth points: the cursor, or a bot's aim, which swings round only so fast. */
  private mouthAim(owner: Owner): number { return this.simulates(owner) && owner === 'npc' ? this.side(owner).aim : this.aimOf(owner); }

  private clampToArena(x: number, y: number, pad = 24): { x: number; y: number } {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  /** Every Void hit on a fighter goes through here, and only on the sim that decides it. */
  private hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return 0;
    t.lastIncomingDamage = 0;
    t.lastDamageOwner = owner;
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, ...(dot ? { dot: true } : {}) });
    // A husk has no shots to pay with: it pays when it goes down.
    if (this.api.isInvasion && t.hp <= 0) this.gain(owner, Phaser.Math.Clamp(3 + t.maxHp * 0.04, 4, 10));
    return Math.max(0, t.lastIncomingDamage);
  }
  private poisonFoe(owner: Owner, f: Fighter, ms: number): void {
    const was = this.poisons.get(f), until = this.now + ms * f.statusDurMult;
    this.poisons.set(f, { owner, until: Math.max(until, was?.until ?? 0), nextAt: was?.nextAt ?? this.now + 1000 });
  }
  private healCrystal(owner: Owner, n: number): boolean {
    const f = this.fighter(owner);
    if (!this.isVoid(owner) || !this.alive(f) || f.hp >= f.maxHp) return false;
    if (this.simulates(owner)) f.heal(n);
    return true;
  }

  /** The side a projectile can hurt. */
  private victimOf(p: Projectile): Owner { return p.isFromPlayer ? 'npc' : 'player'; }
  private killProj(p: Projectile): void {
    p.setActive(false).setVisible(false);
    (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
    this.slowed.delete(p); this.voided.delete(p); this.heldShots.delete(p); this.shotPoison.delete(p);
  }
  private projR(p: Projectile): number {
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    return body ? Phaser.Math.Clamp(Math.min(body.halfWidth, body.halfHeight), 3, 12) : 4;
  }
  /** Live enemy shots `owner`'s fish may hunt. */
  private hostileShots(owner: Owner): Projectile[] {
    const out: Projectile[] = [];
    for (const obj of this.api.projectiles?.getChildren() ?? []) {
      const p = obj as Projectile;
      if (p.active && !p.isHeal && p.damage > 0 && this.victimOf(p) === owner) out.push(p);
    }
    return out;
  }

  // ── Remnant ────────────────────────────────────────────────────────────────

  /** How much `owner` has. */
  remnant(owner: Owner): number { return this.side(owner).remnant; }
  private gain(owner: Owner, n: number): void {
    if (!this.isVoid(owner)) return;
    const s = this.side(owner);
    s.remnant = Math.min(REM_MAX, s.remnant + n);
    s.bump = 1;
  }
  /** What a sigil costs this side. */
  costOf(owner: Owner, kind: FishKind): number {
    return Math.round(sigil(kind).cost * (this.focus(owner, 'leash') ? LEASH_COST : this.focus(owner, 'procession') ? PROCESSION_COST : 1));
  }
  private roomOf(owner: Owner): number { return this.focus(owner, 'procession') ? PROCESSION_ROOM : SHOAL_ROOM; }

  /** The four this side is fighting with. */
  sigilsOf(owner: Owner): FishKind[] {
    const s = this.side(owner);
    if (s.sigils) return s.sigils;
    const market = this.up(owner, 'e');
    if (owner === 'player') return (s.sigils = equippedSigils(market));
    // A bot's four: something cheap, two that earn their keep, and one to save up for.
    if (!market) return (s.sigils = [...DEFAULT_SIGILS]);
    const pick = (lo: number, hi: number, n: number): FishKind[] => Phaser.Utils.Array.Shuffle(SIGILS.filter((d) => d.cost >= lo && d.cost <= hi && d.id !== 'nurse').map((d) => d.id)).slice(0, n);
    return (s.sigils = [...pick(0, 12, 1), ...pick(13, 20, 1), ...pick(18, 30, 3), ...pick(50, 99, 1)].filter((k, i, a) => a.indexOf(k) === i).filter((_, i, a) => i < 3 || i === a.length - 1).slice(0, 4));
  }

  /** Strip a shot's damage; at nothing it is dead, and pays. */
  private strip(p: Projectile, amt: number, owner: Owner, pay = 1): boolean {
    if (!p.active) return true;
    if (!this.origDmg.has(p)) this.origDmg.set(p, Math.max(1, p.damage));
    p.damage = Math.max(0, p.damage - amt);
    this.voided.add(p);
    if (p.damage > 0.5) return false;
    p.damage = 0;
    this.gain(owner, Phaser.Math.Clamp(PAY_BASE + PAY_RATE * this.origDmg.get(p)!, ...PAY_LIMITS) * pay);
    this.puff(owner, p.x, p.y);
    this.killProj(p);
    Sfx.playAt('dark-drain', p.x, { rate: 1.8, volume: 0.16 });
    return true;
  }
  private puff(owner: Owner, x: number, y: number): void { this.fx.push({ kind: 'puff', owner, x, y, ang: 0, r: 0, born: this.now, ms: 320, dir: 1, rot: 0 }); }

  // ── The crystal and its goop ───────────────────────────────────────────────

  /** Where `owner`'s crystal stands right now. */
  crystal(owner: Owner): { x: number; y: number } { const s = this.side(owner); return { x: s.cx, y: s.cy }; }

  /** Puts the crystals where they belong, and says how far each one moved. */
  private placeCrystals(dt: number): Record<Owner, { x: number; y: number }> {
    const b = this.api.bounds, moved = { player: { x: 0, y: 0 }, npc: { x: 0, y: 0 } };
    for (const owner of BOTH) {
      if (!this.isVoid(owner)) continue;
      const s = this.side(owner), fresh = s.cx === 0 && s.cy === 0, was = { x: s.cx, y: s.cy };
      if (this.api.isInvasion) {
        const f = this.fighter(owner), tx = f.x, ty = f.y - INVASION_CRYSTAL_LIFT, far = Math.hypot(tx - s.cx, ty - s.cy) > 500;
        const k = fresh || far ? 1 : Math.min(1, dt * 3);
        s.cx += (tx - s.cx) * k; s.cy += (ty - s.cy) * k;
      } else {
        s.cx = owner === 'player' ? b.left + CRYSTAL_INSET : b.right - CRYSTAL_INSET;
        s.cy = b.centerY;
      }
      if (!fresh) moved[owner] = { x: s.cx - was.x, y: s.cy - was.y };
      else s.remnant = this.focus(owner, 'leash') ? 0 : REM_START;
      s.crystalFlash = Math.max(0, s.crystalFlash - dt * 5);
      s.pulse = Math.max(0, s.pulse - dt * 2);
      s.bump = Math.max(0, s.bump - dt * 4);
    }
    return moved;
  }

  /** Whether `f` stands in `owner`'s goop. Side-effect free. */
  inDomain(owner: Owner, f: { x: number; y: number }): boolean {
    if (!this.isVoid(owner)) return false;
    const s = this.side(owner);
    return Math.hypot(f.x - s.cx, f.y - s.cy) <= DOMAIN_R;
  }

  private hitCrystal(owner: Owner, dmg: number, by: Fighter | null, x: number, y: number): void {
    this.side(owner).crystalFlash = 1;
    if (!this.canHurt(owner) || dmg <= 0) return;
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    f.lastDamageOwner = this.other(owner);
    f.takeDamage(Math.max(1, Math.round(dmg)), { source: by ?? undefined, sourceX: x, sourceY: y, voidCrystal: true });
    Sfx.playAt('crystal-chime', x, { volume: 0.3, rate: 0.7 });
  }

  private syncWards(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f) continue;
      const want = this.isVoid(owner) && !this.api.isInvasion;
      if (want) { f.voidWarded = true; f.voidWardHit ??= (n) => this.gripHit(owner, n); }
      else if (f.voidWarded) { f.voidWarded = false; f.voidWardHit = null; }
    }
  }

  /** Enemy shots: slowed by goop, trails and what the fish do to them; stopped by a crystal, a swimming fish or a tentacle. */
  private sweepProjectiles(dt: number): void {
    const group = this.api.projectiles;
    if (!group) return;
    const now = this.now, voids = BOTH.filter((o) => this.isVoid(o));
    for (const p of [...this.slowed.keys(), ...this.heldShots.keys(), ...this.shotPoison.keys()]) if (!p.active || !p.scene) { this.slowed.delete(p); this.heldShots.delete(p); this.shotPoison.delete(p); }
    if (!voids.length && !this.trails.length && this.shoal.idle && !this.slowed.size) return;
    for (const obj of [...group.getChildren()]) {
      const p = obj as Projectile;
      if (!p.active || p.isHeal) continue;
      const victim = this.victimOf(p), r = this.projR(p), by = p.isFromPlayer ? this.api.player : this.api.isInvasion ? null : this.api.npc;
      if (voids.includes(victim)) {
        const s = this.side(victim);
        if (Math.hypot(p.x - s.cx, p.y - s.cy) <= CRYSTAL_R + r) { this.hitCrystal(victim, p.damage || 0, by, p.x, p.y); this.killProj(p); continue; }
      }
      const grip = this.holds.find((h) => h.owner === victim && h.kind === 'mouth' && this.onRope(h, p.x, p.y, r + 12));
      if (grip) { if (this.canHurt(victim)) this.hurtGrip(grip, p.damage || 0); this.killProj(p); continue; }
      if (this.shoal.stops(p, victim)) { this.killProj(p); continue; }
      const px = this.shotPoison.get(p);
      if (px) { if (now >= px.until) this.shotPoison.delete(p); else if (this.strip(p, px.dps * dt, px.owner)) continue; }
      // How slow it should be going.
      let m = 1;
      if (this.inDomain(victim, p)) m = DOMAIN_PROJ_SLOW;
      const tr = this.trails.find((q) => q.owner === victim && Math.hypot(p.x - q.x, p.y - q.y) <= q.r + r);
      if (tr) { m = Math.min(m, TRAIL_PROJ_SLOW); if (p.damage > 0 && this.strip(p, TRAIL_STRIP * dt, victim)) continue; }
      if ((this.heldShots.get(p) ?? 0) > now) m = 0.01; else this.heldShots.delete(p);
      this.pace(p, m);
    }
  }
  /** Sets a shot to `m` of the speed it was fired at, keeping any turn it has made since. */
  private pace(p: Projectile, m: number): void {
    const body = p.body as Phaser.Physics.Arcade.Body | null, was = this.slowed.get(p);
    if (!body || (!was && m === 1) || was?.m === m) return;
    const cur = Math.hypot(body.velocity.x, body.velocity.y), v = was?.v ?? cur;
    if (cur > 0.01) body.setVelocity(body.velocity.x / cur * v * m, body.velocity.y / cur * v * m);
    if (m === 1) this.slowed.delete(p); else this.slowed.set(p, { v, m });
  }

  /** Shots that reach the Void body itself pass straight through it. */
  blocksProjectile(p: Projectile): boolean {
    if (!p.active || p.isHeal || this.api.isInvasion) return false;
    const victim = this.victimOf(p), f = this.fighter(victim);
    return this.isVoid(victim) && this.alive(f) && Math.hypot(p.x - f.x, p.y - f.y) <= this.bodyR(f) + this.projR(p) + 6;
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    const victim = this.other(attacker), s = this.side(victim);
    if (this.isVoid(victim) && Math.hypot(s.cx - x, s.cy - y) <= radius + CRYSTAL_R) this.hitCrystal(victim, damage, attacker === 'player' ? this.api.player : this.api.isInvasion ? null : this.api.npc, x, y);
    this.shoal.blast(x, y, radius, victim, damage);
  }
  noteBlast(x: number, y: number, radius: number, attacker: Owner, damage: number): void { this.shoal.blast(x, y, radius, this.other(attacker), damage); }

  // ── Click: Abyss Slash ─────────────────────────────────────────────────────

  private slashReach(owner: Owner): number { return this.focus(owner, 'leash') ? LEASH_REACH : SLASH_REACH; }
  /** Inner Decay, 0–1. */
  decayOf(owner: Owner): number { return this.side(owner).decay; }

  doSlash(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner), ang = Math.atan2(ty - f.y, tx - f.x), reach = this.slashReach(owner);
    const dmg = (this.focus(owner, 'procession') ? PROCESSION_SLASH : SLASH_DMG) * (1 + DECAY_DMG * s.decay);
    s.swing = -s.swing;
    this.fx.push({ kind: 'slash', owner, x: f.x, y: f.y, ang, r: reach, born: this.now, ms: SLASH_FX_MS, dir: s.swing, rot: s.decay });
    const inArc = (x: number, y: number, pad: number): boolean => {
      const d = Math.hypot(x - f.x, y - f.y);
      return d <= reach + pad && (d < 30 || Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - f.y, x - f.x) - ang)) <= SLASH_ARC + pad / Math.max(20, d));
    };
    for (const t of this.targetsOf(owner)) {
      if (!inArc(t.x, t.y, this.bodyR(t))) continue;
      this.hurt(owner, t, dmg, f.x, f.y);
      this.gain(owner, SLASH_PAY);
      Sfx.playAt('slash', t.x, { rate: 1.3, volume: 0.25 });
    }
    for (const p of this.hostileShots(owner)) if (inArc(p.x, p.y, this.projR(p))) this.strip(p, dmg, owner);
    this.api.notifyAoe(f.x + Math.cos(ang) * reach * 0.6, f.y + Math.sin(ang) * reach * 0.6, reach * 0.5, owner, Math.round(dmg));
    if (s.decay > 0.01) f.reduceCooldown(VOID_ID.slash, SLASH_CD * DECAY_HASTE * s.decay);
    this.sfx(owner, 'whoosh', f.x, 0.75 + 0.3 * s.decay, 0.3);
    this.avatar(owner)?.play('sweep', ang, 220);
  }

  private updateDecay(dt: number): void {
    for (const owner of BOTH) {
      const s = this.side(owner), f = this.fighter(owner);
      if (!this.isVoid(owner) || !this.up(owner, 'click') || !this.alive(f)) { s.decay = 0; continue; }
      const inside = this.targetsOf(owner).some((t) => Math.hypot(t.x - f.x, t.y - f.y) <= DECAY_R + Math.max(0, this.bodyR(t) - 20));
      s.decay = Phaser.Math.Clamp(s.decay + (inside ? DECAY_UP : -DECAY_DOWN) * dt, 0, 1);
    }
  }

  // ── E: Awaken ──────────────────────────────────────────────────────────────

  /** Why the picked sigil cannot be called right now, or null. Side-effect free. */
  awakenBar(owner: Owner): 'goop' | 'remnant' | null {
    const s = this.side(owner), f = this.fighter(owner);
    if (!this.inDomain(owner, f)) return 'goop';
    return s.remnant < this.costOf(owner, this.sigilsOf(owner)[s.pick]) ? 'remnant' : null;
  }

  doAwaken(owner: Owner): void {
    // An online opponent's fish arrives with its own relay (`vd-s`).
    if (!this.simulates(owner) || this.awakenBar(owner)) return;
    const s = this.side(owner), kind = this.sigilsOf(owner)[s.pick], f = this.fighter(owner), p = this.clampToArena(f.x, f.y + 6, 26);
    s.remnant -= this.costOf(owner, kind);
    const fish = this.shoal.call(owner, kind, p.x, p.y, this.roomOf(owner));
    if (owner === 'player') this.send(`vd-s:${FISH_KINDS.indexOf(kind)}:${fish.id}:${Math.round(p.x)}:${Math.round(p.y)}`);
    s.pulse = 1;
    this.sfx(owner, 'bubble', p.x, 0.5, 0.45);
    this.sfx(owner, 'portal', p.x, 0.8, 0.3);
    this.avatar(owner)?.play('raise', -Math.PI / 2, 420);
    this.flare(owner);
  }

  // ── R: Void Cloak ──────────────────────────────────────────────────────────

  doCloak(owner: Owner): void {
    const f = this.fighter(owner), s = this.side(owner);
    if (!this.alive(f)) return;
    s.cloakUntil = this.now + CLOAK_MS;
    s.trailX = s.trailY = -9999;
    this.sfx(owner, 'ghost-wail', f.x, 1.5, 0.3);
    this.sfx(owner, 'whoosh', f.x, 0.5, 0.5);
    this.avatar(owner)?.play('clap', this.aimOf(owner), 340);
    this.flare(owner);
  }
  cloaked(owner: Owner): boolean { return this.now < this.side(owner).cloakUntil; }

  /** Vacuum Fill: spend the rest of the cloak on pulling everyone in. False if there is no cloak to spend. */
  vacuum(owner: Owner): boolean {
    if (!this.cloaked(owner) || !this.up(owner, 'r')) return false;
    const f = this.fighter(owner), r = splashOf(f, VACUUM_R), now = this.now;
    this.side(owner).cloakUntil = 0;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - f.x, t.y - f.y) > r + this.bodyR(t)) continue;
      this.holds = this.holds.filter((h) => h.f !== t);
      this.holds.push({ f: t, owner, kind: 'cloak', until: now + VACUUM_MS * t.statusDurMult, hp: 1, sentAt: 0 });
    }
    this.fx.push({ kind: 'vacuum', owner, x: f.x, y: f.y, ang: 0, r, born: now, ms: 480, dir: 1, rot: 0 });
    if (owner === 'player') this.send('vd-v');
    this.sfx(owner, 'black-hole', f.x, 1.2, 0.55);
    this.avatar(owner)?.play('clap', this.aimOf(owner), 420);
    this.flare(owner);
    return true;
  }

  private updateTrails(): void {
    const now = this.now;
    this.trails = this.trails.filter((t) => now < t.until);
    for (const owner of BOTH) {
      const s = this.side(owner), f = this.fighter(owner);
      if (!this.cloaked(owner) || !this.alive(f) || Math.hypot(f.x - s.trailX, f.y - s.trailY) < TRAIL_EVERY) continue;
      s.trailX = f.x; s.trailY = f.y;
      this.trails.push({ owner, x: f.x, y: f.y + 6, r: TRAIL_R, born: now, until: now + TRAIL_MS });
    }
    if (!this.trails.length) return;
    for (const owner of BOTH) {
      const mine = this.trails.filter((t) => t.owner === owner);
      if (!mine.length) continue;
      for (const f of this.targetsOf(owner)) {
        if (now < (this.trailTick.get(f) ?? 0) || !mine.some((t) => Math.hypot(f.x - t.x, f.y - t.y) <= t.r + this.bodyR(f) * 0.6)) continue;
        this.trailTick.set(f, now + TRAIL_TICK);
        this.hurt(owner, f, TRAIL_DMG, f.x, f.y, true);
      }
    }
  }

  // ── F: Age of Destruction ──────────────────────────────────────────────────

  private ageReach(owner: Owner): number { return this.focus(owner, 'leash') ? LEASH_AGE : AGE_REACH; }
  ageOn(owner: Owner): boolean { return !!this.side(owner).age; }

  doAge(owner: Owner): void {
    const f = this.fighter(owner), s = this.side(owner);
    if (!this.alive(f) || s.age || (this.simulates(owner) && s.remnant < AGE_MIN)) return;
    s.age = { nextTick: this.now + 120, startedAt: this.now };
    if (owner === 'npc') s.aim = this.aimOf('npc');
    this.sfx(owner, 'roar', f.x, 0.6, 0.4);
    this.sfx(owner, 'tentacle', f.x, 0.7, 0.45);
  }
  private endAge(owner: Owner): void {
    const s = this.side(owner);
    if (!s.age) return;
    s.age = null;
    this.holds = this.holds.filter((h) => h.owner !== owner || h.kind !== 'mouth');
    if (owner === 'player') this.send('vd-ae');
  }

  private updateAge(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner), f = this.fighter(owner);
      if (!s.age) continue;
      if (!this.alive(f) || !this.isVoid(owner)) { this.endAge(owner); continue; }
      if (this.simulates(owner)) {
        s.remnant -= AGE_COST * (this.focus(owner, 'procession') ? PROCESSION_AGE : 1) * dt;
        if (s.remnant <= 0 || Date.now() < f.stunnedUntil) { s.remnant = Math.max(0, s.remnant); this.endAge(owner); continue; }
      }
      if (owner === 'npc' && this.simulates('npc')) { const d = Phaser.Math.Angle.Wrap(this.aimOf('npc') - s.aim); s.aim += Phaser.Math.Clamp(d, -AGE_BOT_TURN * dt, AGE_BOT_TURN * dt); }
      if (now < s.age.nextTick) continue;
      s.age.nextTick = now + AGE_TICK;
      const ang = this.mouthAim(owner), len = this.ageReach(owner), ca = Math.cos(ang), sa = Math.sin(ang);
      const wet = (x: number, y: number, r: number): boolean => { const o = (x - f.x) * ca + (y - f.y) * sa, l = Math.abs((y - f.y) * ca - (x - f.x) * sa); return o > -r && o < len + r && l <= 9 + Math.max(0, o) * Math.tan(AGE_HALF) + r; };
      for (const t of this.targetsOf(owner)) {
        if (!wet(t.x, t.y, this.bodyR(t))) continue;
        this.hurt(owner, t, AGE_DMG, f.x, f.y);
        if (this.up(owner, 'f') && now >= (s.regrab.get(t) ?? 0) && Math.hypot(t.x - f.x, t.y - f.y) <= GRAB_R && !this.holds.some((h) => h.f === t) && this.holds.filter((h) => h.owner === owner).length < 3) {
          this.holds.push({ f: t, owner, kind: 'mouth', until: Infinity, hp: GRAB_HP, sentAt: 0 });
          this.sfx(owner, 'tentacle', t.x, 1.2, 0.6);
        }
      }
      for (const p of this.hostileShots(owner)) if (wet(p.x, p.y, this.projR(p))) this.strip(p, AGE_STRIP, owner, AGE_PAY);
      // A mirror match: the other crystal and its fish are in the way too.
      const foe = this.other(owner), c = this.side(foe);
      if (this.isVoid(foe) && wet(c.cx, c.cy, CRYSTAL_R)) this.hitCrystal(foe, AGE_DMG, f, c.cx, c.cy);
      for (const q of this.shoal.of(foe)) if (wet(q.x, q.y, 10)) this.shoal.blast(q.x, q.y, 1, foe, AGE_DMG);
      if (Math.random() < 0.6) this.sfx(owner, 'acid-spray', f.x, 0.6 + Math.random() * 0.2, 0.16);
    }
  }

  // ── Being held (R+, F+) ────────────────────────────────────────────────────

  private onRope(h: Hold, x: number, y: number, pad: number): boolean {
    const a = this.fighter(h.owner), dx = h.f.x - a.x, dy = h.f.y - a.y, l = dx * dx + dy * dy || 1, k = Phaser.Math.Clamp(((x - a.x) * dx + (y - a.y) * dy) / l, 0, 1);
    return Math.hypot(x - a.x - dx * k, y - a.y - dy * k) <= pad;
  }
  /** Something that would have hit the Void body: it goes into the tentacles it is holding someone with. */
  private gripHit(owner: Owner, dmg: number): void {
    const h = this.holds.find((q) => q.owner === owner && q.kind === 'mouth');
    if (h && this.canHurt(owner)) this.hurtGrip(h, dmg);
  }
  private hurtGrip(h: Hold, dmg: number): void {
    h.hp -= dmg;
    if (h.owner === 'npc' && (h.hp <= 0 || this.now - h.sentAt > 150)) { h.sentAt = this.now; this.send(`vd-t:${Math.max(0, Math.round(h.hp))}`); }
    if (h.hp <= 0) this.snap(h);
  }
  private snap(h: Hold): void {
    this.holds = this.holds.filter((q) => q !== h);
    this.side(h.owner).regrab.set(h.f, this.now + GRAB_AGAIN);
    for (let i = 0; i < 4; i++) this.puff(h.owner, h.f.x + (i - 1.5) * 12, h.f.y + (i % 2 ? 9 : -9));
    this.sfx(h.owner, 'snap-back', h.f.x, 0.8, 0.6);
  }

  private updateHolds(dt: number): void {
    const now = this.now;
    this.holds = this.holds.filter((h) => this.alive(h.f) && now < h.until && this.alive(this.fighter(h.owner)) && (h.kind === 'cloak' || !!this.side(h.owner).age));
    for (const h of this.holds) {
      if (!this.owns(h.f) || h.f.knockbackImmune) continue;
      const v = this.fighter(h.owner), a = this.mouthAim(h.owner), front = h.kind === 'mouth';
      const tx = v.x + (front ? Math.cos(a) * GRAB_AT : 0), ty = v.y + (front ? Math.sin(a) * GRAB_AT : 0), slack = front ? 5 : VACUUM_LEASH;
      const d = Math.hypot(h.f.x - tx, h.f.y - ty);
      if (d <= slack) continue;
      const step = Math.min(d - slack, HOLD_PULL * dt), q = this.clampToArena(h.f.x - (h.f.x - tx) / d * step, h.f.y - (h.f.y - ty) / d * step);
      h.f.setPosition(q.x, q.y);
    }
  }
  private drag(f: Fighter, x: number, y: number, px: number): void {
    if (!this.owns(f) || f.knockbackImmune) return;
    const d = Math.hypot(x - f.x, y - f.y);
    if (d > 30) f.setPosition(f.x + (x - f.x) / d * px, f.y + (y - f.y) / d * px);
  }

  private push(f: Fighter, ang: number, px: number, ms: number): void {
    if (!this.owns(f) || f.knockbackImmune) return;
    this.pushes = this.pushes.filter((p) => p.f !== f);
    this.pushes.push({ f, dx: Math.cos(ang) * px, dy: Math.sin(ang) * px, born: this.now, ms, done: 0 });
  }
  private tickPushes(): void {
    const now = this.now;
    this.pushes = this.pushes.filter((p) => {
      const k = Math.min(1, (now - p.born) / p.ms), e = Phaser.Math.Easing.Quadratic.Out(k), step = e - p.done;
      p.done = e;
      if (this.alive(p.f)) { const q = this.clampToArena(p.f.x + p.dx * step, p.f.y + p.dy * step); p.f.setPosition(q.x, q.y); }
      return k < 1;
    });
  }

  // ── Q: Primordial Sea ──────────────────────────────────────────────────────

  seaOn(owner: Owner): boolean { return !!this.side(owner).sea; }

  doSea(owner: Owner): void {
    const s = this.side(owner), now = this.now, f = this.fighter(owner);
    if (s.sea || !this.alive(f)) return;
    s.sea = { at: now, until: now + (this.focus(owner, 'undertow') ? UNDERTOW_SEA : SEA_MS), dark: this.up(owner, 'q'), dir: owner === 'player' ? 1 : -1, washed: new Set() };
    this.shoal.seaStarts(owner);
    if (this.api.isInvasion) {
      // No far wall to throw them at: outward from the crystal.
      const r = splashOf(f, WAVE_INVASION_R);
      for (const t of this.targetsOf(owner)) {
        const d = Math.hypot(t.x - s.cx, t.y - s.cy);
        if (d > r) continue;
        this.push(t, d > 1 ? Math.atan2(t.y - s.cy, t.x - s.cx) : 0, r - d + 40, 700);
        this.hurt(owner, t, WAVE_DMG, s.cx, s.cy);
      }
    }
    s.pulse = 1;
    this.sfx(owner, 'boss-phase', s.cx, 0.7, 0.5);
    this.sfx(owner, 'geyser', s.cx, 0.5, 0.6);
    this.avatar(owner)?.play('raise', -Math.PI / 2, 900);
    this.flare(owner);
  }

  /** The wave's crest while it is still crossing, else null. */
  private waveFront(s: Sea): number | null {
    const k = (this.now - s.at) / WAVE_MS, b = this.api.bounds;
    if (k >= 1 || this.api.isInvasion) return null;
    return s.dir > 0 ? b.left + b.width * k : b.right - b.width * k;
  }

  private updateSeas(): void {
    const now = this.now, b = this.api.bounds;
    for (const owner of BOTH) {
      const s = this.side(owner), sea = s.sea;
      if (!sea) continue;
      const x = this.waveFront(sea);
      if (x !== null) {
        for (const t of this.targetsOf(owner)) {
          if ((x - t.x) * sea.dir < -6) continue;
          if (!sea.washed.has(t)) { sea.washed.add(t); this.hurt(owner, t, WAVE_DMG, t.x, t.y); this.sfx(owner, 'splash', t.x, 0.7, 0.6); }
          // Carried on the crest, all the way over.
          if (this.owns(t) && !t.knockbackImmune) t.setPosition(Phaser.Math.Clamp(x + sea.dir * 12, b.left + 30, b.right - 30), t.y);
        }
      }
      const empty = !this.shoal.of(owner).length && now - sea.at > SEA_LEAST;
      if (now >= sea.until || empty || !this.alive(this.fighter(owner)) || !this.isVoid(owner)) { s.sea = null; this.shoal.seaEnds(owner); this.sfx(owner, 'water-jet', s.cx, 0.6, 0.4); }
    }
  }

  // ── What is on the enemy ───────────────────────────────────────────────────

  /** `Fighter.voidSlowMult`: the strongest of the goop, a trail, the sea and whatever a fish did. */
  private updateFoes(): void {
    const now = this.now, seen = new Set<Fighter>();
    this.slows = this.slows.filter((s) => now < s.until && this.alive(s.f));
    for (const [f, p] of this.poisons) {
      if (!this.alive(f) || now >= p.until) { this.poisons.delete(f); continue; }
      if (now >= p.nextAt) { p.nextAt += 1000; this.hurt(p.owner, f, POISON_DMG, f.x, f.y, true); }
    }
    for (const owner of BOTH) {
      for (const f of this.targetsOf(owner)) {
        let m = this.side(owner).sea ? SEA_SLOW : 1;
        if (this.inDomain(owner, f)) m = Math.min(m, DOMAIN_SLOW);
        if (this.trails.some((t) => t.owner === owner && Math.hypot(f.x - t.x, f.y - t.y) <= t.r + this.bodyR(f) * 0.6)) m = Math.min(m, TRAIL_SLOW);
        for (const s of this.slows) if (s.f === f) m = Math.min(m, s.mult);
        if (m >= 1) continue;
        f.voidSlowMult = m;
        seen.add(f);
        this.slowedFoes.add(f);
      }
    }
    for (const f of this.slowedFoes) if (!seen.has(f)) { f.voidSlowMult = 1; this.slowedFoes.delete(f); }
  }

  private updateTray(): void {
    const me = this.api.player, p = this.poisons.get(me), h = this.holds.find((q) => q.f === me), s = this.side('player');
    this.api.setStatusIndicator('void-slow', this.slowedFoes.has(me) ? { name: 'Void Goop', emoji: '🐟', color: 0x9b5cff, description: 'You are wading through the Void: you move much slower.' } : null);
    this.api.setStatusIndicator('void-poison', p ? { name: 'Fish Poison', emoji: '🐡', color: 0xd0e04a, description: `${POISON_DMG} damage a second.`, until: p.until } : null);
    this.api.setStatusIndicator('void-held', h && h.owner === 'npc' ? { name: 'Held', emoji: '🐙', color: 0x9b5cff, description: h.kind === 'mouth' ? 'Tentacles have you. Hit them, or the Void, until they snap.' : 'You cannot get away from the Void.', ...(h.kind === 'cloak' ? { until: h.until } : { count: Math.max(1, Math.ceil(h.hp)) }) } : null);
    this.api.setStatusIndicator('void-decay', this.isVoid('player') && s.decay > 0.01 ? { name: 'Inner Decay', emoji: '🦠', color: 0xb06cff, description: 'Abyss Slash hits harder and comes back faster. Stay inside an enemy to keep it.', count: Math.round(s.decay * 100), suffix: '%' } : null);
    this.api.setStatusIndicator('void-cloak', this.isVoid('player') && this.cloaked('player') ? { name: 'Void Cloak', emoji: '🌑', color: 0x6a3ab0, description: `${Math.round((CLOAK_SPEED - 1) * 100)}% faster, leaving shadow behind you.`, until: this.side('player').cloakUntil } : null);
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    const p = this.api.player, s = this.side('player'), now = this.now;
    if (!this.isVoid('player') || !this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const call = (): void => { if (this.awakenBar('player')) Sfx.play('ui-denied', { volume: 0.3 }); else p.castAbility(VOID_ID.awaken, ctx()); };

    // E tapped: the picked sigil. Held: the ring.
    if (eKey.isDown) {
      if (this.radialOpenAt < 0) { this.radialOpenAt = now; this.radialHover = -1; }
      const dx = mouseX - p.x, dy = mouseY - p.y;
      this.radialHover = Math.hypot(dx, dy) < 26 || !this.ringUp ? -1 : Math.floor(Phaser.Math.Angle.Normalize(Math.atan2(dy, dx) + Math.PI * 0.75) / (Math.PI / 2)) % 4;
    } else if (this.radialOpenAt >= 0) {
      const ring = this.ringUp, hover = this.radialHover;
      this.radialOpenAt = -1;
      this.radialHover = -1;
      if (hover >= 0) s.pick = hover;
      if (hover >= 0 || !ring) call();
    }

    const right = pointer.rightButtonDown();
    if (right && !this.prevRight) { s.pick = (s.pick + 1) % this.sigilsOf('player').length; Sfx.play('ui-tab', { volume: 0.35 }); }
    this.prevRight = right;
    if (just(fKey) && !s.age) { if (s.remnant < AGE_MIN) Sfx.play('ui-denied', { volume: 0.3 }); else p.castAbility(VOID_ID.age, ctx()); }
    if (s.age && !fKey.isDown) this.endAge('player');
    if (this.ringUp) return;
    if (pointer.leftButtonDown() && !s.age) p.castAbility(VOID_ID.slash, ctx());
    if (just(rKey) && !this.vacuum('player')) p.castAbility(VOID_ID.cloak, ctx());
    if (just(qKey) && !s.sea) p.castAbility(VOID_ID.sea, ctx());
  }
  private get ringUp(): boolean { return this.radialOpenAt >= 0 && this.now - this.radialOpenAt > 200; }

  getPlayerSpeedMult(): number {
    // Online the opponent's machine sends what it is slowing us by; counting it here as well would square it.
    return (this.online ? 1 : this.api.player.voidSlowMult) * (this.isVoid('player') && this.cloaked('player') ? CLOAK_SPEED : 1);
  }
  getNpcSpeedMult(): number { return this.api.npc.voidSlowMult * (this.isVoid('npc') && this.cloaked('npc') ? CLOAK_SPEED : 1); }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isVoid('player')) return null;
    const s = this.side('player');
    if (abilityId === VOID_ID.sea && s.sea) return Phaser.Math.Clamp((time - s.sea.at) / (s.sea.until - s.sea.at), 0, 0.99);
    if (abilityId === VOID_ID.awaken) { const c = this.costOf('player', this.sigilsOf('player')[s.pick]); return s.remnant < c ? Math.min(0.99, s.remnant / c) : null; }
    if (abilityId === VOID_ID.age && s.remnant < AGE_MIN) return s.remnant / AGE_MIN * 0.99;
    return null;
  }

  /** The bot fighting a Void user goes for the crystal; in the sea, for whichever fish is closest; held, for what is holding it. */
  npcObjective(): KitObjective | null {
    const npc = this.api.npc, c = this.side('player');
    if (!this.isVoid('player') || this.api.isInvasion || !this.simulates('npc') || !this.alive(npc)) return null;
    if (this.holds.some((h) => h.f === npc && h.kind === 'mouth')) return { x: this.api.player.x, y: this.api.player.y };
    const near = c.sea ? this.shoal.nearest('player', npc.x, npc.y) : null;
    if (near) return { x: near.x, y: near.y, standoff: 180 };
    // Ranged bots shoot it from just outside the goop; brawlers (NpcOpponent decides) walk in.
    return { x: c.cx, y: c.cy, standoff: DOMAIN_R + 40 };
  }

  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    this.shoal.purge((owner, px, py) => {
      if (owner === exceptOwner || Math.hypot(px - x, py - y) > radius) return true;
      n++; report?.(px, py);
      return false;
    });
    return n;
  }
  graftSummons(x: number, y: number, radius: number, caster: Owner, report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    return this.shoal.graft(x, y, radius, caster, report, dryRun);
  }

  /** Interrupted: the mouth shuts. */
  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) if (this.fighter(owner) === f && this.side(owner).age) { this.endAge(owner); return ['Age of Destruction']; }
    return [];
  }

  /** Online pseudo-casts: anything `vd-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('vd-')) return false;
    const [tag, ...rest] = id.split(':'), n = rest.map(Number);
    if (this.shoal.hear(tag, n, this.api.width - n[2], this.roomOf('npc'))) return true;
    if (tag === 'vd-v') { this.side('npc').cloakUntil = Math.max(this.side('npc').cloakUntil, this.now + 1); this.vacuum('npc'); }
    if (tag === 'vd-ae') this.endAge('npc');
    if (tag === 'vd-t' && Number.isFinite(n[0])) { const h = this.holds.find((q) => q.owner === 'player' && q.kind === 'mouth'); if (h) { h.hp = n[0]; if (h.hp <= 0) this.snap(h); } }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Goop → Awaken: fish can only be called in it, so with the remnant for one it walks home (`fishWanted`, `post`).
  //   Shots → remnant → fish: it stands by its crystal and cuts the shots that crowd it (`shotNear`).
  //   Shoal → Primordial Sea: the sea is only worth what swims in it (`seaWanted`).
  //   Sea → the far wall: the enemy cannot leave, so it follows with the stream while the fish close in.
  //   Vacuum Fill → Inner Decay / Age of Destruction: whoever is pulled in stays in, which is where decay fills
  //     and where the stream cannot miss (`vacuumWanted`).
  //   The grip → the stream: once it has someone it keeps spraying to the last drop.

  /** The sigil `owner` should buy next, or null: a couple of cheap ones, then save for the best. Side-effect free. */
  fishWanted(owner: Owner): { slot: number; cost: number } | null {
    const four = this.sigilsOf(owner), f = this.fighter(owner), mine = this.shoal.of(owner), room = this.roomOf(owner) - this.shoal.room(owner);
    const list = four.map((kind, slot) => ({ kind, slot, cost: this.costOf(owner, kind) })).filter((o) => sigil(o.kind).room <= room).sort((a, b) => a.cost - b.cost);
    if (!list.length) return null;
    const nurse = list.find((o) => o.kind === 'nurse');
    if (nurse && f.hp < f.maxHp * 0.6 && !mine.some((m) => m.kind === 'nurse')) return nurse;
    const guards = list.filter((o) => o.kind !== 'nurse');
    if (!guards.length) return null;
    // Outnumbered, or bare: whatever it can pay for now. Otherwise the dearest thing in the four.
    if (mine.length < 2 || this.hostileShots(owner).length > mine.length * 3) return guards[Math.min(guards.length - 1, mine.length % 2)];
    return mine.length % 4 === 3 ? guards[guards.length - 1] : guards[Math.min(guards.length - 1, 1 + mine.length % 2)];
  }
  /** Where its next fish should stand: between the crystal and the enemy, fanned out. Side-effect free. */
  private post(owner: Owner): { x: number; y: number } {
    const s = this.side(owner), n = this.shoal.of(owner).length, foe = this.nearestTarget(owner, s.cx, s.cy);
    const a = (foe ? Math.atan2(foe.y - s.cy, foe.x - s.cx) : owner === 'player' ? 0 : Math.PI) + (n % 2 ? 1 : -1) * Math.ceil((n % 7) / 2) * 0.45, r = 85 + (n % 3) * 38;
    return this.clampToArena(s.cx + Math.cos(a) * r, s.cy + Math.sin(a) * r, 40);
  }
  /** True when the sea would be worth it for `owner`. Side-effect free. */
  seaWanted(owner: Owner): boolean { return !this.side(owner).sea && this.shoal.menace(owner) >= 60; }
  /** True when recasting the cloak would catch someone and there is a use for them. Side-effect free. */
  vacuumWanted(owner: Owner): boolean {
    const f = this.fighter(owner);
    if (!this.cloaked(owner) || !this.up(owner, 'r')) return false;
    const t = this.nearestTarget(owner, f.x, f.y, VACUUM_R - 30);
    return !!t && Math.hypot(t.x - f.x, t.y - f.y) > 50;
  }
  /** An enemy shot close enough to the crystal, and to `owner`, to be worth a swing. Side-effect free. */
  private shotNear(owner: Owner): Projectile | null {
    const f = this.fighter(owner), r = this.slashReach(owner);
    return this.hostileShots(owner).find((p) => Math.hypot(p.x - f.x, p.y - f.y) < r) ?? null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc'), t = b.target, me = b.self, held = this.holds.some((h) => h.owner === 'npc');

    // The stream: kept on while it is landing, let go when it is not.
    if (s.age) {
      const poor = !s.sea && this.shoal.of('npc').length < 4 && s.remnant < 16;
      if ((b.dist > this.ageReach('npc') + 40 && !held) || poor) this.endAge('npc');
      else { if (b.dist > 150) b.moveToward(t.x, t.y, 120); return null; }
    }
    if (this.vacuumWanted('npc') && Math.random() > this.api.npcSlack) this.vacuum('npc');

    const want = this.fishWanted('npc'), rich = !!want && s.remnant >= want.cost, home = this.inDomain('npc', me);
    if (!b.skipSpecials) {
      if (this.seaWanted('npc')) { const c = cast(VOID_ID.sea); if (c) return c; }
      if (want && rich && home) {
        const p = this.post('npc');
        if (Math.hypot(p.x - me.x, p.y - me.y) < 45) { s.pick = want.slot; const c = cast(VOID_ID.awaken); if (c) return c; }
      }
      // A thin shoal comes first; after that the stream may eat into what it is saving.
      const spare = s.remnant - (want && !s.sea ? Math.min(want.cost, this.shoal.of('npc').length < 4 ? 60 : 25) : 0);
      if (b.dist < this.ageReach('npc') - 60 && (spare >= 35 || (held && s.remnant >= 30) || (!want && s.remnant >= 25))) { const c = cast(VOID_ID.age); if (c) return c; }
      if (!this.cloaked('npc') && ((!rich && b.dist > 170) || this.hostileShots('npc').length >= 5 || s.sea)) { const c = cast(VOID_ID.cloak); if (c) return c; }
    }

    let out: string | null = null;
    if (b.dist < this.slashReach('npc') + 12) out = cast(VOID_ID.slash, b.aimX, b.aimY);
    else { const p = this.shotNear('npc'); if (p) out = cast(VOID_ID.slash, p.x, p.y); }

    // Movement: home to spend, or onto them. It cannot be hurt, so it stands right inside whoever it is fighting.
    if (rich && want) { const p = this.post('npc'); b.moveToward(p.x, p.y, 20); }
    else if (this.hostileShots('npc').some((p) => Math.hypot(p.x - s.cx, p.y - s.cy) < 150) && this.shoal.of('npc').length < 2) b.moveToward(s.cx - 70, s.cy, 30);
    else b.moveToward(t.x, t.y, 6);
    return out;
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private ensureLayers(): void {
    const { scene } = this.api;
    this.groundGfx ??= scene.add.graphics().setDepth(0.8);
    this.bodyGfx ??= scene.add.graphics().setDepth(5.4);
    this.airGfx ??= scene.add.graphics().setDepth(7.5);
    this.barGfx ??= scene.add.graphics().setDepth(10.5);
    this.hudGfx ??= scene.add.graphics().setDepth(21.5).setScrollFactor(0);
    this.radialGfx ??= scene.add.graphics().setDepth(60);
  }
  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.bodyGfx, this.airGfx, this.barGfx, this.hudGfx, this.radialGfx, ...this.hudText]) g?.destroy();
    this.groundGfx = this.bodyGfx = this.airGfx = this.barGfx = this.hudGfx = this.radialGfx = null;
    this.hudText = [];
  }

  private draw(): void {
    const gg = this.groundGfx!, bg = this.bodyGfx!, ag = this.airGfx!, rg = this.barGfx!, hg = this.hudGfx!, mg = this.radialGfx!;
    for (const g of [gg, bg, ag, rg, hg, mg]) g.clear();
    const now = this.now, t = this.t;

    for (const owner of BOTH) {
      const sea = this.side(owner).sea;
      if (!sea) continue;
      const v = this.api.isInvasion ? this.api.scene.cameras.main.worldView : this.api.bounds, x = this.waveFront(sea);
      const k = Math.min(1, (now - sea.at) / 300, (sea.until - now) / 700);
      drawSea(gg, this.col(owner), v, t, Math.max(0, k), x === null ? null : { x, dir: sea.dir });
    }
    for (const q of this.trails) drawTrail(gg, this.col(q.owner), q.x, q.y, q.r, t, (now - q.born) / TRAIL_MS);
    for (const owner of BOTH) {
      if (!this.isVoid(owner)) continue;
      const s = this.side(owner), col = this.col(owner), f = this.fighter(owner), hp = this.alive(f) ? f.hp / Math.max(1, f.maxHp) : 0;
      drawDomain(gg, col, s.cx, s.cy, DOMAIN_R, t, s.pulse);
      drawCrystal(bg, col, s.cx, s.cy, t, hp, 0, s.sea ? 1 : 0, s.crystalFlash);
      if (!this.api.isInvasion && this.alive(f)) drawCrystalBar(bg, col, s.cx, s.cy + 30, hp);
      if (!this.alive(f)) continue;
      const a = f.forceInvisible ? 0 : f.alpha;
      if (this.cloaked(owner) && a > 0) {
        const bd = f.body as Phaser.Physics.Arcade.Body | null, back = bd && Math.hypot(bd.velocity.x, bd.velocity.y) > 20 ? Math.atan2(-bd.velocity.y, -bd.velocity.x) : this.aimOf(owner) + Math.PI;
        drawCloak(gg, col, f.x, f.y, back, t, a * Math.min(1, (s.cloakUntil - now) / 300));
      }
      if (s.age) { const m = this.mouthAim(owner), len = this.ageReach(owner) * Math.min(1, (now - s.age.startedAt) / 260); drawStream(ag, col, f.x + Math.cos(m) * 16, f.y + Math.sin(m) * 16, m, len, AGE_HALF, t, 1); }
    }
    this.shoal.draw(gg, bg, ag, t);
    for (const h of this.holds) {
      const v = this.fighter(h.owner), k = h.kind === 'mouth' ? h.hp / GRAB_HP : 1;
      drawHold(ag, this.col(h.owner), v.x, v.y, h.f.x, h.f.y, t, k);
      if (h.kind === 'mouth') drawHpPip(rg, this.col(h.owner), (v.x + h.f.x) / 2, Math.min(v.y, h.f.y) - 50, 44, k, 0xff5a7a);
    }
    for (const e of this.fx) {
      const k = Math.min(1, (now - e.born) / e.ms), col = this.col(e.owner), f = this.fighter(e.owner);
      if (e.kind === 'slash') drawSickle(ag, col, f?.x ?? e.x, f?.y ?? e.y, e.ang, e.r, SLASH_ARC, e.dir, k, e.rot);
      else if (e.kind === 'vacuum') drawVacuum(ag, col, e.x, e.y, e.r, k);
      else drawVoidPuff(ag, col, e.x, e.y, k);
    }
    // Stripped shots carry purple health bars.
    for (const p of [...this.voided]) {
      if (!p.active || !p.scene) { this.voided.delete(p); continue; }
      drawProjBar(rg, p.x, p.y - 12, p.damage / (this.origDmg.get(p) ?? 1));
      if (this.shotPoison.has(p)) { rg.fillStyle(0xd0e04a, 0.8); rg.fillCircle(p.x + 13, p.y - 11, 2.4); }
      if ((this.heldShots.get(p) ?? 0) > now) { rg.lineStyle(1.6, 0x9aeaff, 0.9); rg.strokeCircle(p.x, p.y, this.projR(p) + 6); }
    }
    this.drawHud(hg, mg);
  }

  private drawHud(hg: Phaser.GameObjects.Graphics, mg: Phaser.GameObjects.Graphics): void {
    const p = this.api.player, on = this.isVoid('player') && this.alive(p);
    if (!on) { for (const x of this.hudText) x.setVisible(false); return; }
    const s = this.side('player'), four = this.sigilsOf('player'), home = this.inDomain('player', p), cx = this.api.width / 2, y = this.api.stripTop() + 4;
    const list = four.map((kind) => ({ kind, can: home && s.remnant >= this.costOf('player', kind) }));
    drawRemnant(hg, this.pcol, cx, y, s.remnant / REM_MAX, this.costOf('player', four[s.pick]) / REM_MAX, this.t, s.bump, list, s.pick);
    while (this.hudText.length < 5) this.hudText.push(this.api.scene.add.text(0, 0, '', { fontFamily: FONT_DISPLAY, fontSize: '11px', color: '#ffffff', stroke: '#07030e', strokeThickness: 3 }).setOrigin(0.5).setDepth(21.6).setScrollFactor(0));
    four.forEach((kind, i) => this.hudText[i].setVisible(true).setPosition(sigilSlotX(cx, i) + 14, y + 50).setText(String(this.costOf('player', kind))).setColor(s.remnant >= this.costOf('player', kind) ? '#e8dcff' : '#ff8a96'));
    this.hudText[4].setVisible(true).setPosition(cx, y + 6).setText(String(Math.floor(s.remnant)));
    if (this.ringUp) drawSigilRing(mg, this.pcol, p.x, p.y, Math.min(1, (this.now - this.radialOpenAt - 200) / 120), this.radialHover, this.t, list);
  }

  private makeAvatar(owner: Owner): BaseAvatar { return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new VoidAvatar(this.api.scene, this.col(owner)); }
  private ensureAvatars(): void {
    if (this.isVoid('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isVoid('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isVoid('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isVoid('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }
  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner), f = this.fighter(owner), s = this.side(owner);
      if (!av) continue;
      if (!this.alive(f)) { const g = f as Fighter | null; av.update(delta, g?.x ?? 0, g?.y ?? 0, 0); continue; }
      if (av instanceof VoidAvatar) { av.mouth = Phaser.Math.Clamp(av.mouth + (s.age ? delta : -delta) / 160, 0, 1); av.decay = s.decay; }
      av.setFacing(s.age ? this.mouthAim(owner) : this.aimOf(owner));
      av.setMastered(false);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  private idle(): boolean {
    return !this.isVoid('player') && !this.isVoid('npc') && this.shoal.idle && !this.trails.length && !this.fx.length && !this.holds.length && !this.pushes.length
      && !this.slowed.size && !this.slowedFoes.size && !this.slows.length && !this.poisons.size && !this.playerAvatar && !this.npcAvatar;
  }

  update(_time: number, delta: number): void {
    this.syncWards();
    if (this.idle()) { if (this.groundGfx) { this.destroyLayers(); this.updateTray(); } return; }
    const dt = Math.min(0.05, delta / 1000), now = this.now;
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    const moved = this.placeCrystals(dt);
    this.sweepProjectiles(dt);
    this.updateSeas();
    this.shoal.update(dt, moved);
    this.updateTrails();
    this.updateAge(dt);
    this.tickPushes();
    this.updateHolds(dt);
    this.updateDecay(dt);
    this.updateFoes();
    this.updateTray();
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.draw();
    this.updateAvatars(delta);
  }

  reset(): void {
    for (const f of [this.api.player, this.api.npc, ...this.slowedFoes]) { if (!f) continue; f.voidSlowMult = 1; f.voidWarded = false; f.voidWardHit = null; }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.shoal.reset();
    this.trails = []; this.holds = []; this.pushes = []; this.fx = []; this.slows = [];
    this.slowedFoes.clear(); this.poisons.clear(); this.trailTick.clear();
    this.voided.clear(); this.slowed.clear(); this.heldShots.clear(); this.shotPoison.clear();
    this.origDmg = new WeakMap();
    this.radialOpenAt = -1; this.radialHover = -1; this.prevRight = false; this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }
}
