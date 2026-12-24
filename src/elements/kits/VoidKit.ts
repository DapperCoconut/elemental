import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import { Projectile } from '../../combat/Projectile';
import { GRAFT_HP_MULT, GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, KitObjective, Owner } from './KitModule';
import {
  HORN_KINDS, HornKind, KinKind, VoidAvatar, VoidColorFn, drawBeam, drawCollapse, drawCrystal, drawCrystalBar,
  drawDomain, drawEmberPellet, drawHollowSlice, drawHornRadial, drawHornSummon, drawInkBullet, drawKin, drawProjBar,
  drawSaw, drawSoul, drawSoulThread, drawTracer, drawVoidPuff, drawVoidRing,
} from './VoidVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const VOID_ELEMENT_ID = 'void';
export const VOID_ID = {
  shard: 'void-shard',
  horn: 'void-horn',
  saw: 'void-saw',
  repulse: 'void-repulse',
  kin: 'void-kin',
};

// ── Passive: Dark Domain ──────────────────────────────────────────────────────
/** How far below the arena's top (or above its bottom, for the second Void of a mirror match) the crystal hovers. */
const CRYSTAL_INSET = 92;
const CRYSTAL_R = 24;
const DOMAIN_R = 221;
/** Enemies in the shadow move at this fraction of their speed… */
const DOMAIN_SLOW = 0.25;
/** …and enemy shots at this one (2.5× slower than the enemies' slow). */
const DOMAIN_PROJ_SLOW = 0.1;
/** Invasion: the crystal rides along this far above the Void user. */
const INVASION_CRYSTAL_LIFT = 58;

// ── Click: Hollow Shards ──────────────────────────────────────────────────────
const SHARD_SPEED = 720;
const SHARD_LIFE_MS = 650;
const SHARD_HOLLOW = 7;
/** What a shard does to anything that isn't a fighter (crystals, creatures, voiding). */
const SHARD_DMG = 7;
const FIELD_HOLLOW_MULT = 1.5;
/** Hollow drains into real damage at this fraction of the stack per second, never slower than the floor. */
const DRAIN_FRAC = 0.4;
const DRAIN_MIN = 3;
const SOUL_OUT_DRAIN = 0.5;
const COLLAPSE_MULT = 1.4;
const COLLAPSE_CD = 4000;
const COLLAPSE_FX_MS = 520;
const SHARD_HEAL = 3;
const HOLLOW_RELAY_MS = 100;

// ── E: Void Horn ──────────────────────────────────────────────────────────────
const HORN_LIFE_MS = 18000;
const HORN_MAX = 2;
const HORN_TAP_MS = 250;
const HORN_STATS: Record<HornKind, { range: number; void: number }> = {
  squid: { range: 230, void: 4 },
  cluster: { range: 140, void: 3 },
  wanderer: { range: 540, void: 18 },
  legion: { range: 250, void: 1.5 },
};
const SQUID_EVERY = 550;
const INK_SPEED = 520;
const CLUSTER_EVERY = 1300;
const CLUSTER_PELLETS = 6;
const CLUSTER_CONE = 0.45;
const PELLET_SPEED = 380;
const PELLET_LIFE = 450;
const WANDERER_CHARGE_S = 1.6;
const WANDERER_REST_MS = 600;
const LEGION_SPINUP_S = 1.5;
const LEGION_EVERY = 80;
const TRACER_SPEED = 760;
const SHOT_HIT_R = 10;
/** Invasion husks fire no Projectiles, so the creatures shoot husks instead, at this share of their voiding. */
const HUSK_VOID_SHARE = 0.5;

// ── R: Shadow Saw ─────────────────────────────────────────────────────────────
const SAW_MS = 6000;
const SAW_R = 14;
const SAW_LEAD = 34;
const SAW_TICK_MS = 120;
const SAW_DMG = 2;
const SAW_HOLLOW = 1;
const SAW_SPEED = 1.15;
const SAW_HASTE_R = 80;
const SAW_HASTE_MS = 1200;
const KIN_HASTE = 1.25;

// ── F: Repulse ────────────────────────────────────────────────────────────────
const REPULSE_R = 360;
const REPULSE_PUSH = 260;
const REPULSE_PUSH_MS = 420;
const REPULSE_DMG = 6;
const REPULSE_PROJ_R = 320;

// ── Q: Voided Kin ─────────────────────────────────────────────────────────────
const KIN_WARD_MS = 6000;
const KIN_BLAST_SPEED = 900;
const KIN_BLAST_DMG = 10;
const KIN_MAX_MS = 22000;
const KIN_INVASION_BLAST_R = 420;
const SOUL_INSET = 60;
const KIN_SCHEDULE: Array<{ at: number; kind: KinKind }> = [
  { at: 600, kind: 'walker' }, { at: 1400, kind: 'flyer' }, { at: 2200, kind: 'walker' }, { at: 3000, kind: 'flyer' },
  { at: 3600, kind: 'titan' }, { at: 4200, kind: 'walker' }, { at: 5000, kind: 'flyer' }, { at: 5800, kind: 'walker' },
  { at: 6600, kind: 'flyer' }, { at: 7400, kind: 'walker' },
];
const KIN_STATS: Record<KinKind, { hp: number; speed: number; dmg: number; r: number }> = {
  walker: { hp: 40, speed: 60, dmg: 4, r: 11 },
  flyer: { hp: 18, speed: 130, dmg: 2, r: 9 },
  titan: { hp: 160, speed: 36, dmg: 9, r: 20 },
};
const KIN_HIT_EVERY = 800;
/** An enemy standing on a creature brawls with it. */
const KIN_BRAWL_DPS = 14;

// ── Focuses ───────────────────────────────────────────────────────────────────
/** Undertow: Repulse drags in, from further out, and leaves its catch hollowed. */
const UNDERTOW_R = 460;
const UNDERTOW_STOP = 70;
const UNDERTOW_HOLLOW = 15;
const UNDERTOW_SAW_MS = 4000;
/** Long Leash: the saw runs out to the cursor. */
const LEASH_REACH = 170;
const LEASH_SAW_MS = 8000;
const LEASH_SHARD_HOLLOW = 4;
/** Procession: a longer march, with a second Titan. */
const PROCESSION_EXTRA: Array<{ at: number; kind: KinKind }> = [
  { at: 7800, kind: 'titan' }, { at: 8200, kind: 'flyer' }, { at: 8800, kind: 'walker' }, { at: 9400, kind: 'flyer' },
];
const PROCESSION_SPEED = 1.25;
const PROCESSION_COLLAPSE = 1.15;

interface Shot { p: Projectile; owner: Owner; dieAt: number; healed: Set<number> }
interface Summon {
  owner: Owner; kind: HornKind; x: number; y: number; born: number; until: number; aim: number;
  nextAt: number; charge: number; fire: number;
}
interface HornShot {
  owner: Owner; kind: 'ink' | 'ember' | 'tracer'; x: number; y: number; vx: number; vy: number; until: number; amt: number;
  target: Projectile | null; husk: Fighter | null;
}
interface Kin {
  id: number; owner: Owner; kind: KinKind; x: number; y: number; hp: number; maxHp: number; walk: number;
  flash: number; hasteUntil: number; nextHit: number; born: number; ang: number; wob: number;
  /** Splice's Graft took it: it hunts its new owner's foes on its own and fades at this time. */
  graftUntil?: number;
}
interface KinCast {
  at: number; wardUntil: number; endAt: number; spawnIdx: number; blastR: number; hit: Set<Fighter>;
  soulOut: boolean; soulX: number; soulY: number; soulAt: number; soulHurt: number;
}
interface Saw { until: number; x: number; y: number; spin: number; nextTick: number }
interface Push { f: Fighter; dx: number; dy: number; born: number; ms: number; done: number }
interface Fx { kind: 'ring' | 'blast' | 'collapse' | 'beam' | 'puff'; owner: Owner; x: number; y: number; x1?: number; y1?: number; born: number; ms: number; r?: number; big?: boolean }

interface Side {
  cx: number; cy: number; crystalFlash: number; collapseReadyAt: number; saw: Saw | null; kin: KinCast | null;
  hornPick: HornKind; pendingHorn: HornKind | null; lastHollowSent: number; lastHollowVal: number; kinSeq: number;
  domainPulse: number;
}
const makeSide = (): Side => ({
  cx: 0, cy: 0, crystalFlash: 0, collapseReadyAt: 0, saw: null, kin: null, hornPick: 'squid', pendingHorn: null,
  lastHollowSent: 0, lastHollowVal: -1, kinSeq: 0, domainPulse: 0,
});

/**
 * Void — a being of dark energy.
 *
 * - **Dark Domain** — a shadow crystal hovers at the top-middle of the arena (the second Void of a
 *   mirror match gets the bottom). The Void body is `Fighter.voidWarded`: nothing hurts it, and
 *   enemy shots pass straight through. Enemy shots and AoE that reach the crystal hurt the Void
 *   user instead (`DamageOpts.voidCrystal`). Its shadow slows enemies to 25% and enemy shots to 10%.
 *   Invasion: husks fire no Projectiles and their AI knows no crystal, so there the ward is off
 *   and the crystal (and its shadow) rides along above the player.
 * - **Hollow Shards** — `Fighter.voidHollow`: promised damage, drained at 40%/s (not inside the
 *   shadow; half as fast while the victim's soul is out), Collapse (right click) lands it ×1.4,
 *   and kills outright when hollow ≥ health. Shards heal the owner's Voided Kin they pass through.
 * - **Void Horn** — four projectile hunters (kit-owned shots that strip `Projectile.damage`).
 * - **Shadow Saw** — trailing saw: damage + hollow ticks, speed, hastes the owner's Kin.
 * - **Repulse** — shove enemies away from the crystal, turn enemy shots near it outward.
 * - **Voided Kin** — crystal warded 6s, a blast that knocks the enemy's soul to the far end of
 *   the arena, and a scheduled march of creatures to it.
 *
 * Online (attacker-authoritative): the attacker's sim decides hits on a crystal and on creatures;
 * the Void owner's sim decides hollow, drain, Collapse and creature attacks on a soul. Relays,
 * all `vd-`: `s:kind:x:y` (a horn creature, from its owner), `cl:x:y:e` (Collapse visuals), `h:n`
 * (the hollow on the receiver), `ck:id` (a creature killed by the receiver's victim… i.e. the
 * sender killed one of the receiver's creatures), `ch:id:n` (the sender healed one of its own
 * creatures). Summons and the Kin march run on both sims from the casts.
 */
export class VoidKit implements KitModule {
  readonly id = VOID_ELEMENT_ID;
  private api: KitArenaApi;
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

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private shots: Shot[] = [];
  private summons: Summon[] = [];
  private hornShots: HornShot[] = [];
  private kin: Kin[] = [];
  private pushes: Push[] = [];
  private fx: Fx[] = [];
  /** Who hollowed whom (a fighter is only ever hollowed by one side at a time). */
  private hollowBy = new Map<Fighter, Owner>();
  private drainAcc = new Map<Fighter, number>();
  /** Projectile damage before any voiding, for the purple bars. */
  private origDmg = new WeakMap<Projectile, number>();
  private voided = new Set<Projectile>();
  /** Projectiles currently slowed by a shadow: their velocity before the slow. */
  private slowed = new Map<Projectile, { vx: number; vy: number }>();
  private radialOpenAt = -1;
  private radialHover = -1;
  private prevRight = false;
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
  private col(owner: Owner): VoidColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private owns(f: Fighter): boolean { return !f.netGhost; }

  private focus(owner: Owner, name: 'undertow' | 'leash' | 'procession'): boolean {
    return this.api.hasFocus(owner, `void-${name}`);
  }
  private sawMs(owner: Owner): number {
    return this.focus(owner, 'leash') ? LEASH_SAW_MS : this.focus(owner, 'undertow') ? UNDERTOW_SAW_MS : SAW_MS;
  }
  private march(owner: Owner): Array<{ at: number; kind: KinKind }> {
    return this.focus(owner, 'procession') ? [...KIN_SCHEDULE, ...PROCESSION_EXTRA] : KIN_SCHEDULE;
  }

  private isVoid(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === VOID_ELEMENT_ID : this.api.npcElementId === VOID_ELEMENT_ID;
  }

  private mirror(): boolean { return this.isVoid('player') && this.isVoid('npc'); }

  /** Whether this sim decides what this side's kit does (an online opponent is only drawn here). */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private nearestTarget(owner: Owner, x: number, y: number, max = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = max;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  /** The one enemy whose soul Voided Kin knocks out (the duel opponent), or null in an Invasion. */
  private duelFoe(owner: Owner): Fighter | null {
    if (this.api.isInvasion) return null;
    const f = owner === 'player' ? this.api.npc : this.api.player;
    return this.alive(f) ? f : null;
  }

  private send(id: string): void {
    if (this.online) this.api.broadcast(id);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private flare(owner: Owner): void {
    const av = this.avatar(owner);
    if (av instanceof VoidAvatar) av.flare = 1;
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

  /** Every Void hit on a fighter goes through here — and only on the sim that decides it. */
  private hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, extra?: { pierce?: boolean; trueDamage?: boolean }): number {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return 0;
    t.lastIncomingDamage = 0;
    t.lastDamageOwner = owner;
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y, ...extra });
    return Math.max(0, t.lastIncomingDamage);
  }

  /** The side a projectile can hurt. */
  private victimOf(p: Projectile): Owner { return p.isFromPlayer ? 'npc' : 'player'; }

  private killProj(p: Projectile): void {
    p.setActive(false).setVisible(false);
    (p.body as Phaser.Physics.Arcade.Body | null)?.stop();
    this.slowed.delete(p);
    this.voided.delete(p);
  }

  private projR(p: Projectile): number {
    const body = p.body as Phaser.Physics.Arcade.Body | null;
    return body ? Phaser.Math.Clamp(Math.min(body.halfWidth, body.halfHeight), 3, 12) : 4;
  }

  /** Live enemy shots `owner`'s creatures may hunt. */
  private hostileShots(owner: Owner): Projectile[] {
    const group = this.api.projectiles;
    if (!group) return [];
    const out: Projectile[] = [];
    for (const obj of group.getChildren()) {
      const p = obj as Projectile;
      if (!p.active || p.isHeal || !(p.damage > 0)) continue;
      if (this.victimOf(p) !== owner) continue;
      out.push(p);
    }
    return out;
  }

  // ── The crystal and its shadow ─────────────────────────────────────────────

  /** Where `owner`'s crystal hovers right now. */
  crystal(owner: Owner): { x: number; y: number } {
    const s = this.side(owner);
    return { x: s.cx, y: s.cy };
  }

  private placeCrystals(dt: number): void {
    const b = this.api.bounds;
    for (const owner of BOTH) {
      if (!this.isVoid(owner)) continue;
      const s = this.side(owner);
      if (this.api.isInvasion) {
        const f = this.fighter(owner);
        const tx = f.x, ty = f.y - INVASION_CRYSTAL_LIFT;
        if (s.cx === 0 && s.cy === 0) { s.cx = tx; s.cy = ty; }
        const k = Math.min(1, dt * 3);
        s.cx += (tx - s.cx) * k;
        s.cy += (ty - s.cy) * k;
      } else {
        s.cx = b.centerX;
        s.cy = this.mirror() && owner === 'npc' ? b.bottom - CRYSTAL_INSET : b.top + CRYSTAL_INSET;
      }
      s.crystalFlash = Math.max(0, s.crystalFlash - dt * 5);
      s.domainPulse = Math.max(0, s.domainPulse - dt * 2);
    }
  }

  /** Whether `f` stands in `owner`'s shadow. Side-effect free. */
  inDomain(owner: Owner, f: Fighter | { x: number; y: number }): boolean {
    if (!this.isVoid(owner)) return false;
    const c = this.crystal(owner);
    return Math.hypot(f.x - c.x, f.y - c.y) <= DOMAIN_R;
  }

  private wardActive(owner: Owner): boolean {
    const k = this.side(owner).kin;
    return !!k && this.now < k.wardUntil;
  }

  /** Hits on a crystal are decided by the attacker's sim. */
  private canHurtCrystal(owner: Owner): boolean { return !(this.online && owner === 'player'); }

  private hitCrystal(owner: Owner, dmg: number, by: Fighter | null, x: number, y: number): void {
    const s = this.side(owner);
    s.crystalFlash = 1;
    if (this.wardActive(owner)) { Sfx.playAt('shield-block', x, { volume: 0.25, rate: 1.4 }); return; }
    if (!this.canHurtCrystal(owner) || dmg <= 0) return;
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
      if (want) f.voidWarded = true;
      else if (f.voidWarded && !this.isVoidAnywhere(f)) f.voidWarded = false;
    }
  }

  /** The ward belongs to whoever is Void; a body that stops being Void loses it. */
  private isVoidAnywhere(f: Fighter): boolean {
    return (f === this.api.player && this.isVoid('player') && !this.api.isInvasion)
      || (f === this.api.npc && this.isVoid('npc'));
  }

  /** Enemy shots: slowed in a shadow, stopped by a crystal or a creature. */
  private sweepProjectiles(): void {
    const group = this.api.projectiles;
    if (!group) return;
    const voids = BOTH.filter((o) => this.isVoid(o));
    for (const [p, v] of [...this.slowed]) {
      if (!p.active || !p.scene) { this.slowed.delete(p); continue; }
      const victim = this.victimOf(p);
      if (!voids.includes(victim) || !this.inDomain(victim, p)) {
        const body = p.body as Phaser.Physics.Arcade.Body | null;
        const cur = body ? Math.hypot(body.velocity.x, body.velocity.y) : 0;
        const was = Math.hypot(v.vx, v.vy);
        // Restore the speed (keeping any turn the shot made while slowed).
        if (body && cur > 1) body.setVelocity((body.velocity.x / cur) * was, (body.velocity.y / cur) * was);
        this.slowed.delete(p);
      }
    }
    if (!voids.length && !this.kin.length) return;
    for (const obj of group.getChildren()) {
      const p = obj as Projectile;
      if (!p.active || p.isHeal) continue;
      const victim = this.victimOf(p);
      const r = this.projR(p);
      const by = p.isFromPlayer ? this.api.player : (this.api.isInvasion ? null : this.api.npc);
      if (voids.includes(victim)) {
        const c = this.crystal(victim);
        const d = Math.hypot(p.x - c.x, p.y - c.y);
        if (d <= CRYSTAL_R + r) {
          this.hitCrystal(victim, p.damage || 0, by, p.x, p.y);
          this.killProj(p);
          continue;
        }
        if (d <= DOMAIN_R && !this.slowed.has(p)) {
          const body = p.body as Phaser.Physics.Arcade.Body | null;
          if (body) {
            this.slowed.set(p, { vx: body.velocity.x, vy: body.velocity.y });
            body.setVelocity(body.velocity.x * DOMAIN_PROJ_SLOW, body.velocity.y * DOMAIN_PROJ_SLOW);
          }
        }
      }
      for (const k of this.kin) {
        if (k.owner !== victim) continue;
        const ky = k.kind === 'flyer' ? k.y - 14 : k.y;
        if (Math.hypot(p.x - k.x, p.y - ky) > KIN_STATS[k.kind].r + r) continue;
        if (this.canHurtKin(k)) this.hurtKin(k, p.damage || 0);
        this.killProj(p);
        break;
      }
    }
  }

  /** Shots that reach the Void body itself pass straight through it. */
  blocksProjectile(p: Projectile): boolean {
    if (!p.active || p.isHeal || this.api.isInvasion) return false;
    const victim = this.victimOf(p);
    if (!this.isVoid(victim)) return false;
    const f = this.fighter(victim);
    if (!this.alive(f)) return false;
    return Math.hypot(p.x - f.x, p.y - f.y) <= this.bodyR(f) + this.projR(p) + 6;
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    const victim = this.other(attacker);
    const by = attacker === 'player' ? this.api.player : (this.api.isInvasion ? null : this.api.npc);
    if (this.isVoid(victim)) {
      const c = this.crystal(victim);
      if (Math.hypot(c.x - x, c.y - y) <= radius + CRYSTAL_R) this.hitCrystal(victim, damage, by, x, y);
    }
    for (const k of [...this.kin]) {
      if (k.owner !== victim || !this.canHurtKin(k)) continue;
      if (Math.hypot(k.x - x, k.y - y) <= radius + KIN_STATS[k.kind].r) this.hurtKin(k, Math.max(1, damage));
    }
  }

  // ── Hollow ─────────────────────────────────────────────────────────────────

  private addHollow(owner: Owner, t: Fighter, amt: number): void {
    if (!this.simulates(owner) || !this.alive(t) || amt <= 0) return;
    const prevBy = this.hollowBy.get(t);
    if (prevBy && prevBy !== owner) t.voidHollow = 0;
    this.hollowBy.set(t, owner);
    t.voidHollow = Math.min(t.maxHp, t.voidHollow + amt);
  }

  /** Whether Collapse would kill `t` now (hollow ≥ remaining health). Side-effect free. */
  executes(t: Fighter): boolean { return t.voidHollow >= 1 && t.voidHollow >= t.hp; }

  /** The biggest stack `owner` has on anyone, and on whom. Side-effect free. */
  bestHollow(owner: Owner): { f: Fighter; amt: number } | null {
    let best: { f: Fighter; amt: number } | null = null;
    for (const [f, by] of this.hollowBy) {
      if (by !== owner || !this.alive(f) || f.voidHollow < 1) continue;
      if (!best || f.voidHollow > best.amt) best = { f, amt: f.voidHollow };
    }
    return best;
  }

  private soulOut(owner: Owner): boolean {
    const k = this.side(owner).kin;
    return !!k && k.soulOut;
  }

  private drainHollow(dt: number): void {
    for (const [f, owner] of [...this.hollowBy]) {
      if (!this.alive(f) || f.voidHollow <= 0.01) {
        if (f) f.voidHollow = this.alive(f) ? 0 : 0;
        this.hollowBy.delete(f);
        this.drainAcc.delete(f);
        continue;
      }
      if (!this.simulates(owner)) continue;
      // Held: inside the owner's shadow, or while the body can't be hurt at all.
      if (f.isInvincible || this.inDomain(owner, f)) continue;
      let rate = Math.max(DRAIN_MIN, f.voidHollow * DRAIN_FRAC);
      if (this.soulOut(owner) && f === this.duelFoe(owner)) rate *= SOUL_OUT_DRAIN;
      let acc = (this.drainAcc.get(f) ?? 0) + rate * dt;
      const take = Math.min(Math.floor(acc), Math.ceil(f.voidHollow));
      if (take >= 1) {
        acc -= take;
        f.voidHollow = Math.max(0, f.voidHollow - take);
        this.hurt(owner, f, take, f.x, f.y, { pierce: true });
      }
      this.drainAcc.set(f, acc);
    }
  }

  /** Online: show the duel opponent the hollow our sim keeps on them. */
  private relayHollow(): void {
    if (!this.online || !this.isVoid('player')) return;
    const s = this.side('player');
    const foe = this.api.npc;
    if (!foe) return;
    const v = Math.round(foe.voidHollow);
    if (v === s.lastHollowVal || this.now - s.lastHollowSent < HOLLOW_RELAY_MS) return;
    s.lastHollowVal = v;
    s.lastHollowSent = this.now;
    this.send(`vd-h:${v}`);
  }

  /** Right click: cash in every stack at once. Returns false (and spends nothing) when there is nothing to collapse. */
  collapse(owner: Owner): boolean {
    const s = this.side(owner);
    if (this.now < s.collapseReadyAt) return false;
    const victims = [...this.hollowBy].filter(([f, by]) => by === owner && this.alive(f) && f.voidHollow >= 1).map(([f]) => f);
    if (!victims.length) return false;
    s.collapseReadyAt = this.now + COLLAPSE_CD;
    for (const f of victims) {
      const exec = this.executes(f) && !f.isInvincible;
      const amt = f.voidHollow;
      f.voidHollow = 0;
      this.hollowBy.delete(f);
      this.drainAcc.delete(f);
      if (exec) this.hurt(owner, f, Math.ceil(f.hp) + 1, f.x, f.y, { trueDamage: true });
      else this.hurt(owner, f, amt * (this.focus(owner, 'procession') ? PROCESSION_COLLAPSE : COLLAPSE_MULT), f.x, f.y, { pierce: true });
      this.fx.push({ kind: 'collapse', owner, x: f.x, y: f.y, born: this.now, ms: COLLAPSE_FX_MS, big: exec });
      if (owner === 'player') this.send(`vd-cl:${Math.round(f.x)}:${Math.round(f.y)}:${exec ? 1 : 0}`);
      this.sfx(owner, exec ? 'black-hole' : 'dark-drain', f.x, exec ? 1.2 : 1.1, 0.6);
    }
    this.avatar(owner)?.play('clap', this.aimOf(owner), 380);
    this.flare(owner);
    return true;
  }

  collapseReady(owner: Owner): boolean { return this.now >= this.side(owner).collapseReadyAt; }

  // ── Click: Hollow Shards ───────────────────────────────────────────────────

  doShard(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const sx = f.x + Math.cos(ang) * 20, sy = f.y + Math.sin(ang) * 20;
    const p = new Projectile(this.api.scene, sx, sy, 'proj-void-shard', SHARD_DMG, owner === 'player');
    this.api.projectiles.add(p);
    p.launch(Math.cos(ang) * SHARD_SPEED, Math.sin(ang) * SHARD_SPEED);
    p.setRotation(ang);
    const shot: Shot = { p, owner, dieAt: this.now + SHARD_LIFE_MS, healed: new Set() };
    p.hitOverride = (target) => {
      if (target instanceof Fighter && this.alive(target)) {
        const amt = (this.focus(owner, 'leash') ? LEASH_SHARD_HOLLOW : SHARD_HOLLOW) * (this.inDomain(owner, target) ? FIELD_HOLLOW_MULT : 1);
        this.addHollow(owner, target, amt);
        Sfx.playAt('hit-light', target.x, { rate: 1.6, volume: 0.22 });
      }
      this.killProj(p);
      return true;
    };
    this.shots.push(shot);
    this.sfx(owner, 'ice-shard', f.x, 0.6, 0.22);
    this.avatar(owner)?.play('punch', ang, 200);
  }

  private updateShots(): void {
    const now = this.now;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      const p = sh.p;
      if (!p.scene) { this.shots.splice(i, 1); continue; }
      if (!p.active || now >= sh.dieAt) { p.destroy(); this.shots.splice(i, 1); continue; }
      // Passing through the owner's own creatures heals them (the owner's sim decides).
      if (!this.simulates(sh.owner)) continue;
      for (const k of this.kin) {
        if (k.owner !== sh.owner || sh.healed.has(k.id)) continue;
        const ky = k.kind === 'flyer' ? k.y - 14 : k.y;
        if (Math.hypot(p.x - k.x, p.y - ky) > KIN_STATS[k.kind].r + 6) continue;
        sh.healed.add(k.id);
        this.healKin(k, SHARD_HEAL);
        if (sh.owner === 'player') this.send(`vd-ch:${k.id}:${SHARD_HEAL}`);
      }
    }
  }

  // ── E: Void Horn ───────────────────────────────────────────────────────────

  doHorn(owner: Owner): void {
    // An online opponent's creature arrives with its own relay (`vd-s`).
    if (!this.simulates(owner)) return;
    const s = this.side(owner);
    const kind = s.pendingHorn ?? s.hornPick;
    s.pendingHorn = null;
    s.hornPick = kind;
    const f = this.fighter(owner);
    const ang = this.aimOf(owner);
    const p = this.clampToArena(f.x + Math.cos(ang) * 26, f.y + Math.sin(ang) * 26 + 10, 30);
    this.spawnSummon(owner, kind, p.x, p.y);
    if (owner === 'player') this.send(`vd-s:${HORN_KINDS.indexOf(kind)}:${Math.round(p.x)}:${Math.round(p.y)}`);
    this.avatar(owner)?.play('raise', ang, 600);
    this.flare(owner);
  }

  private spawnSummon(owner: Owner, kind: HornKind, x: number, y: number): void {
    const mine = this.summons.filter((m) => m.owner === owner);
    if (mine.length >= HORN_MAX) this.summons = this.summons.filter((m) => m !== mine[0]);
    const now = this.now;
    this.summons.push({ owner, kind, x, y, born: now, until: now + HORN_LIFE_MS, aim: -Math.PI / 2, nextAt: now + 400, charge: 0, fire: 0 });
    this.sfx(owner, 'train-horn', x, 0.45, 0.4);
    this.sfx(owner, 'portal', x, 0.8, 0.3);
  }

  private hornTarget(m: Summon): { x: number; y: number; p: Projectile | null; f: Fighter | null } | null {
    const range = HORN_STATS[m.kind].range;
    let best: Projectile | null = null;
    let bd = range;
    for (const p of this.hostileShots(m.owner)) {
      const d = Math.hypot(p.x - m.x, p.y - m.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (best) return { x: best.x, y: best.y, p: best, f: null };
    if (this.api.isInvasion && m.owner === 'player') {
      const h = this.nearestTarget('player', m.x, m.y, range);
      if (h) return { x: h.x, y: h.y, p: null, f: h };
    }
    return null;
  }

  private updateSummons(dt: number): void {
    const now = this.now;
    this.summons = this.summons.filter((m) => now < m.until);
    for (const m of this.summons) {
      m.fire = Math.max(0, m.fire - dt * 6);
      const tg = this.hornTarget(m);
      if (tg) m.aim = Math.atan2(tg.y - m.y, tg.x - m.x);
      const amt = HORN_STATS[m.kind].void * graftDamageMult(m);
      switch (m.kind) {
        case 'squid':
          if (tg && now >= m.nextAt) {
            m.nextAt = now + SQUID_EVERY;
            m.fire = 1;
            this.hornShot(m, 'ink', m.aim, INK_SPEED, 1500, amt, tg);
            this.sfx(m.owner, 'slime-splat', m.x, 1.7, 0.15);
          }
          break;
        case 'cluster':
          m.charge = Math.min(1, Math.max(0, 1 - (m.nextAt - now) / CLUSTER_EVERY));
          if (tg && now >= m.nextAt) {
            m.nextAt = now + CLUSTER_EVERY;
            m.fire = 1;
            for (let i = 0; i < CLUSTER_PELLETS; i++) {
              const a = m.aim + (i / (CLUSTER_PELLETS - 1) - 0.5) * 2 * CLUSTER_CONE + (Math.random() - 0.5) * 0.08;
              this.hornShot(m, 'ember', a, PELLET_SPEED * (0.9 + Math.random() * 0.2), PELLET_LIFE, amt, null);
            }
            this.sfx(m.owner, 'shotgun', m.x, 1.4, 0.2);
          }
          break;
        case 'wanderer':
          if (now < m.nextAt) { m.charge = 0; break; }
          if (tg) {
            m.charge = Math.min(1, m.charge + dt / WANDERER_CHARGE_S);
            if (m.charge >= 1) {
              m.charge = 0;
              m.nextAt = now + WANDERER_REST_MS;
              m.fire = 1;
              this.fx.push({ kind: 'beam', owner: m.owner, x: m.x, y: m.y - 8, x1: tg.x, y1: tg.y, born: now, ms: 300 });
              if (tg.p) this.voidProj(tg.p, amt, m.owner);
              else if (tg.f) this.hurt(m.owner, tg.f, amt * HUSK_VOID_SHARE, m.x, m.y);
              this.sfx(m.owner, 'beam-fire', m.x, 1.2, 0.3);
            }
          } else {
            m.charge = Math.max(0, m.charge - dt);
          }
          break;
        case 'legion':
          if (tg) m.charge = Math.min(1, m.charge + dt / LEGION_SPINUP_S);
          else m.charge = Math.max(0, m.charge - dt);
          if (tg && m.charge >= 1 && now >= m.nextAt) {
            m.nextAt = now + LEGION_EVERY;
            m.fire = 1;
            this.hornShot(m, 'tracer', m.aim + (Math.random() - 0.5) * 0.06, TRACER_SPEED, 500, amt, null);
            if (Math.random() < 0.3) this.sfx(m.owner, 'musket', m.x, 2.2, 0.06);
          }
          break;
      }
    }
  }

  private hornShot(m: Summon, kind: HornShot['kind'], ang: number, speed: number, life: number, amt: number,
    tg: { p: Projectile | null; f: Fighter | null } | null): void {
    const ox = m.x + Math.cos(ang) * 14, oy = m.y - 6 + Math.sin(ang) * 14;
    this.hornShots.push({
      owner: m.owner, kind, x: ox, y: oy, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, until: this.now + life,
      amt, target: tg?.p ?? null, husk: tg?.f ?? null,
    });
  }

  private updateHornShots(dt: number): void {
    const now = this.now;
    const huntable = new Map<Owner, Projectile[]>();
    for (const o of BOTH) huntable.set(o, this.summons.some((m) => m.owner === o) || this.hornShots.some((s) => s.owner === o) ? this.hostileShots(o) : []);
    for (let i = this.hornShots.length - 1; i >= 0; i--) {
      const s = this.hornShots[i];
      if (now >= s.until) { this.hornShots.splice(i, 1); continue; }
      // Ink homes on its shot: perfect aim.
      if (s.kind === 'ink' && s.target) {
        if (s.target.active && s.target.damage > 0) {
          const sp = Math.hypot(s.vx, s.vy);
          const a = Math.atan2(s.target.y - s.y, s.target.x - s.x);
          s.vx = Math.cos(a) * sp;
          s.vy = Math.sin(a) * sp;
        } else s.target = null;
      }
      if (s.kind === 'ink' && s.husk && this.alive(s.husk)) {
        const sp = Math.hypot(s.vx, s.vy);
        const a = Math.atan2(s.husk.y - s.y, s.husk.x - s.x);
        s.vx = Math.cos(a) * sp;
        s.vy = Math.sin(a) * sp;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      let hit = false;
      for (const p of huntable.get(s.owner) ?? []) {
        if (!p.active || !(p.damage > 0)) continue;
        if (Math.hypot(p.x - s.x, p.y - s.y) > SHOT_HIT_R + this.projR(p)) continue;
        this.voidProj(p, s.amt, s.owner);
        hit = true;
        break;
      }
      if (!hit && this.api.isInvasion && s.owner === 'player') {
        for (const h of this.targetsOf('player')) {
          if (Math.hypot(h.x - s.x, h.y - s.y) > this.bodyR(h) + 4) continue;
          this.hurt('player', h, s.amt * HUSK_VOID_SHARE, s.x, s.y);
          hit = true;
          break;
        }
      }
      if (hit) this.hornShots.splice(i, 1);
    }
  }

  /** Strip a shot's damage; at nothing it is gone. */
  private voidProj(p: Projectile, amt: number, owner: Owner): void {
    if (!p.active) return;
    if (!this.origDmg.has(p)) this.origDmg.set(p, Math.max(1, p.damage));
    p.damage = Math.max(0, p.damage - amt);
    this.voided.add(p);
    if (p.damage <= 0.5) {
      p.damage = 0;
      this.fx.push({ kind: 'puff', owner, x: p.x, y: p.y, born: this.now, ms: 320 });
      this.killProj(p);
      Sfx.playAt('dark-drain', p.x, { rate: 1.8, volume: 0.18 });
    }
  }

  // ── R: Shadow Saw ──────────────────────────────────────────────────────────

  doSaw(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    this.side(owner).saw = { until: this.now + this.sawMs(owner), x: f.x, y: f.y, spin: 0, nextTick: 0 };
    this.sfx(owner, 'engine', f.x, 1.8, 0.35);
    this.avatar(owner)?.play('sweep', this.aimOf(owner), 400);
    this.flare(owner);
  }

  sawActive(owner: Owner): boolean {
    const s = this.side(owner).saw;
    return !!s && this.now < s.until;
  }

  private updateSaws(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const saw = s.saw;
      if (!saw) continue;
      const f = this.fighter(owner);
      if (now >= saw.until || !this.alive(f)) { s.saw = null; continue; }
      const ang = this.aimOf(owner);
      const aim = this.aimPoint(owner);
      const lead = this.focus(owner, 'leash') ? Phaser.Math.Clamp(Math.hypot(aim.x - f.x, aim.y - f.y), SAW_LEAD, LEASH_REACH) : SAW_LEAD;
      const tx = f.x + Math.cos(ang) * lead, ty = f.y + Math.sin(ang) * lead;
      const k = Math.min(1, dt * 10);
      saw.x += (tx - saw.x) * k;
      saw.y += (ty - saw.y) * k;
      saw.spin += dt * 25;
      if (now >= saw.nextTick) {
        saw.nextTick = now + SAW_TICK_MS;
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - saw.x, t.y - saw.y) > SAW_R + this.bodyR(t)) continue;
          this.hurt(owner, t, SAW_DMG, saw.x, saw.y);
          this.addHollow(owner, t, SAW_HOLLOW);
          if (Math.random() < 0.35) Sfx.playAt('slash', t.x, { rate: 1.8, volume: 0.15 });
        }
      }
      for (const c of this.kin) {
        if (c.owner === owner && Math.hypot(c.x - saw.x, c.y - saw.y) <= SAW_HASTE_R) c.hasteUntil = now + SAW_HASTE_MS;
      }
    }
  }

  // ── F: Repulse ─────────────────────────────────────────────────────────────

  doRepulse(owner: Owner): void {
    if (!this.isVoid(owner)) return;
    const c = this.crystal(owner);
    const now = this.now;
    this.side(owner).domainPulse = 1;
    const r = splashOf(this.fighter(owner), this.focus(owner, 'undertow') ? UNDERTOW_R : REPULSE_R);
    const projR = splashOf(this.fighter(owner), REPULSE_PROJ_R);
    this.fx.push({ kind: 'ring', owner, x: c.x, y: c.y, born: now, ms: 500, r });
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - c.x, t.y - c.y);
      if (d > r + this.bodyR(t)) continue;
      const ang = d > 1 ? Math.atan2(t.y - c.y, t.x - c.x) : Math.PI / 2;
      if (this.focus(owner, 'undertow')) {
        this.push(t, ang + Math.PI, Math.max(0, d - UNDERTOW_STOP), REPULSE_PUSH_MS);
        this.addHollow(owner, t, UNDERTOW_HOLLOW);
        this.hurt(owner, t, REPULSE_DMG, c.x, c.y);
        continue;
      }
      const px = REPULSE_PUSH * (1 - 0.5 * Math.min(1, d / r)) + 60;
      this.push(t, ang, px, REPULSE_PUSH_MS);
      this.hurt(owner, t, REPULSE_DMG, c.x, c.y);
    }
    for (const p of this.hostileShots(owner)) {
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d > projR) continue;
      const body = p.body as Phaser.Physics.Arcade.Body | null;
      if (!body) continue;
      const before = this.slowed.get(p);
      this.slowed.delete(p);
      const sp = Math.max(240, before ? Math.hypot(before.vx, before.vy) : Math.hypot(body.velocity.x, body.velocity.y)) * 1.2;
      const ang = d > 1 ? Math.atan2(p.y - c.y, p.x - c.x) : -Math.PI / 2;
      body.setVelocity(Math.cos(ang) * sp, Math.sin(ang) * sp);
      p.setRotation(ang);
    }
    this.sfx(owner, 'sonic-pulse', c.x, 0.6, 0.6);
    this.sfx(owner, 'black-hole', c.x, 1.6, 0.35);
    this.avatar(owner)?.play('slam', this.aimOf(owner), 460);
    this.flare(owner);
  }

  private push(f: Fighter, ang: number, px: number, ms: number): void {
    if (!this.owns(f) || f.knockbackImmune) return;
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
      if (this.alive(p.f) && this.owns(p.f)) {
        const q = this.clampToArena(p.f.x + p.dx * step, p.f.y + p.dy * step);
        p.f.setPosition(q.x, q.y);
      }
      if (k >= 1) this.pushes.splice(i, 1);
    }
  }

  // ── Q: Voided Kin ──────────────────────────────────────────────────────────

  doKin(owner: Owner): void {
    const s = this.side(owner);
    if (s.kin) return;
    const now = this.now;
    const b = this.api.bounds;
    const c = this.crystal(owner);
    const crystalTop = c.y < b.centerY;
    s.kin = {
      at: now, wardUntil: now + KIN_WARD_MS, endAt: now + KIN_MAX_MS, spawnIdx: 0, blastR: 0, hit: new Set(),
      soulOut: false, soulX: b.centerX, soulY: crystalTop ? b.bottom - SOUL_INSET : b.top + SOUL_INSET, soulAt: 0, soulHurt: 0,
    };
    s.kinSeq++;
    this.fx.push({ kind: 'blast', owner, x: c.x, y: c.y, born: now, ms: 1400, r: Math.hypot(b.width, b.height), big: true });
    this.sfx(owner, 'boss-phase', c.x, 0.8, 0.55);
    this.sfx(owner, 'ghost-wail', c.x, 0.7, 0.4);
    this.avatar(owner)?.play('raise', -Math.PI / 2, 900);
    this.flare(owner);
  }

  kinActive(owner: Owner): boolean { return !!this.side(owner).kin; }

  private updateKinCasts(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const k = s.kin;
      if (!k) continue;
      const c = this.crystal(owner);
      // The blast rolls out from the crystal.
      k.blastR += KIN_BLAST_SPEED * dt;
      for (const t of this.targetsOf(owner)) {
        if (k.hit.has(t)) continue;
        if (Math.hypot(t.x - c.x, t.y - c.y) > k.blastR) continue;
        if (this.api.isInvasion && Math.hypot(t.x - c.x, t.y - c.y) > splashOf(this.fighter(owner), KIN_INVASION_BLAST_R)) continue;
        k.hit.add(t);
        this.hurt(owner, t, KIN_BLAST_DMG, c.x, c.y);
        if (t === this.duelFoe(owner) && !k.soulOut) {
          k.soulOut = true;
          k.soulAt = now;
          Sfx.playAt('ghost-wail', t.x, { rate: 1.4, volume: 0.4 });
        }
      }
      // The march.
      const march = this.march(owner);
      while (k.spawnIdx < march.length && now - k.at >= march[k.spawnIdx].at) {
        const e = march[k.spawnIdx];
        this.spawnKin(owner, e.kind, k.spawnIdx + s.kinSeq * 100, c.x + (Math.random() - 0.5) * 20, c.y + 10);
        k.spawnIdx++;
      }
      k.soulHurt = Math.max(0, k.soulHurt - dt * 4);
      const done = k.spawnIdx >= march.length && !this.kin.some((x) => x.owner === owner);
      if (done || now >= k.endAt || !this.alive(this.fighter(owner))) this.endKin(owner);
    }
  }

  private endKin(owner: Owner): void {
    const s = this.side(owner);
    if (!s.kin) return;
    s.kin = null;
    for (const c of this.kin.filter((x) => x.owner === owner)) {
      this.fx.push({ kind: 'puff', owner, x: c.x, y: c.y, born: this.now, ms: 400 });
    }
    this.kin = this.kin.filter((x) => x.owner !== owner);
    const foe = this.duelFoe(owner);
    if (foe) Sfx.playAt('crystal-chime', foe.x, { rate: 1.3, volume: 0.35 });
  }

  private spawnKin(owner: Owner, kind: KinKind, id: number, x: number, y: number): void {
    const st = KIN_STATS[kind];
    this.kin.push({
      id, owner, kind, x, y, hp: st.hp, maxHp: st.hp, walk: Math.random(), flash: 0, hasteUntil: 0, nextHit: 0,
      born: this.now, ang: Math.PI / 2, wob: Math.random() * 10,
    });
    this.sfx(owner, 'portal', x, kind === 'titan' ? 0.6 : 1.2, 0.25);
  }

  /** Where a creature is headed: the soul in a duel, the nearest husk in an Invasion. */
  private kinGoal(c: Kin): { x: number; y: number; husk: Fighter | null } | null {
    if (c.graftUntil !== undefined) {
      // A grafted creature has no march of its own: it walks onto the nearest foe and claws.
      const h = this.nearestTarget(c.owner, c.x, c.y);
      return h ? { x: h.x, y: h.y, husk: h } : null;
    }
    const k = this.side(c.owner).kin;
    if (!k) return null;
    if (this.api.isInvasion) {
      const h = this.nearestTarget(c.owner, c.x, c.y);
      return h ? { x: h.x, y: h.y, husk: h } : null;
    }
    return { x: k.soulX, y: k.soulY, husk: null };
  }

  private updateKin(dt: number): void {
    const now = this.now;
    for (const c of [...this.kin]) {
      c.flash = Math.max(0, c.flash - dt * 5);
      if (c.graftUntil !== undefined && now >= c.graftUntil) { this.killKin(c, false); continue; }
      const st = KIN_STATS[c.kind];
      const goal = this.kinGoal(c);
      if (!goal) continue;
      const d = Math.hypot(goal.x - c.x, goal.y - c.y);
      const reach = goal.husk ? this.bodyR(goal.husk) + st.r : 18;
      if (d > reach) {
        const haste = now < c.hasteUntil ? KIN_HASTE : 1;
        const step = Math.min(d - reach + 0.5, st.speed * haste * (this.focus(c.owner, 'procession') ? PROCESSION_SPEED : 1) * dt);
        const a = Math.atan2(goal.y - c.y, goal.x - c.x);
        const wob = c.kind === 'flyer' ? 0 : Math.sin(now / 400 + c.wob) * 0.25;
        c.x += Math.cos(a + wob) * step;
        c.y += Math.sin(a + wob) * step;
        c.ang = a;
        c.walk = (c.walk + dt * (c.kind === 'titan' ? 1.4 : 2.6) * haste) % 1;
      } else if (now >= c.nextHit) {
        c.nextHit = now + KIN_HIT_EVERY;
        const victim = goal.husk ?? this.duelFoe(c.owner);
        if (victim) this.hurt(c.owner, victim, st.dmg * graftDamageMult(c), c.x, c.y);
        const k = this.side(c.owner).kin;
        if (k && !goal.husk) k.soulHurt = 1;
        Sfx.playAt('claw', c.x, { rate: c.kind === 'titan' ? 0.7 : 1.3, volume: 0.25 });
      }
      // Enemies brawl with a creature they stand on.
      if (this.canHurtKin(c)) {
        for (const f of this.targetsOf(c.owner)) {
          if (Math.hypot(f.x - c.x, f.y - c.y) > this.bodyR(f) + st.r) continue;
          this.hurtKin(c, KIN_BRAWL_DPS * dt, true);
          break;
        }
      }
    }
  }

  /** Hits on a creature are decided by the attacker's sim. */
  private canHurtKin(c: Kin): boolean { return !(this.online && c.owner === 'player'); }

  private hurtKin(c: Kin, dmg: number, quiet = false): void {
    if (!this.kin.includes(c)) return;
    c.hp -= dmg;
    if (!quiet) {
      c.flash = 1;
      Sfx.playAt('hit-light', c.x, { rate: 1.3, volume: 0.2 });
    }
    if (c.hp <= 0) this.killKin(c, true);
  }

  private killKin(c: Kin, decided: boolean): void {
    this.kin = this.kin.filter((x) => x !== c);
    this.fx.push({ kind: 'puff', owner: c.owner, x: c.x, y: c.y, born: this.now, ms: 400 });
    Sfx.playAt('dark-drain', c.x, { rate: 1.4, volume: 0.3 });
    if (decided && c.owner === 'npc') this.send(`vd-ck:${c.id}`);
  }

  private healKin(c: Kin, n: number): void {
    c.hp = Math.min(c.maxHp, c.hp + n);
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isVoid('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const now = this.now;

    // E held: the circle menu.
    if (eKey.isDown) {
      if (this.radialOpenAt < 0) { this.radialOpenAt = now; this.radialHover = -1; }
      const dx = mouseX - p.x, dy = mouseY - p.y;
      if (Math.hypot(dx, dy) < 26) this.radialHover = -1;
      else {
        const a = Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) + Math.PI / 2 + Math.PI / 4);
        this.radialHover = Math.floor(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2)) % 4;
      }
    } else if (this.radialOpenAt >= 0) {
      const held = now - this.radialOpenAt;
      const hover = this.radialHover;
      this.radialOpenAt = -1;
      this.radialHover = -1;
      const s = this.side('player');
      if (hover >= 0) s.pendingHorn = HORN_KINDS[hover];
      if (hover >= 0 || held < HORN_TAP_MS) {
        if (p.getCooldownRatio(VOID_ID.horn) >= 1) p.castAbility(VOID_ID.horn, ctx());
        else Sfx.play('ui-denied', { volume: 0.3 });
      }
    }
    if (this.radialOpenAt >= 0) return;

    if (pointer.leftButtonDown()) p.castAbility(VOID_ID.shard, ctx());
    const right = pointer.rightButtonDown();
    if (right && !this.prevRight && !this.collapse('player')) Sfx.play('ui-denied', { volume: 0.25 });
    this.prevRight = right;
    if (just(rKey)) p.castAbility(VOID_ID.saw, ctx());
    if (just(fKey)) p.castAbility(VOID_ID.repulse, ctx());
    if (just(qKey) && !this.kinActive('player')) p.castAbility(VOID_ID.kin, ctx());
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  private speedMult(who: Owner): number {
    const f = this.fighter(who);
    if (!this.alive(f)) return 1;
    let m = 1;
    if (this.isVoid(who) && this.sawActive(who)) m *= SAW_SPEED;
    const foe = this.other(who);
    if (this.isVoid(foe) && this.inDomain(foe, f)) m *= DOMAIN_SLOW;
    return m;
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (abilityId !== VOID_ID.kin || !this.isVoid('player')) return null;
    const k = this.side('player').kin;
    if (!k) return null;
    return Phaser.Math.Clamp((time - k.at) / KIN_MAX_MS, 0, 0.99);
  }

  /** The bot fighting a Void user goes for the crystal — or, while its soul is out, the creature closest to it. */
  npcObjective(): KitObjective | null {
    if (!this.isVoid('player') || this.api.isInvasion || !this.simulates('npc')) return null;
    const npc = this.api.npc;
    if (!this.alive(npc)) return null;
    const k = this.side('player').kin;
    if (k) {
      let lead: Kin | null = null;
      let ld = Infinity;
      for (const c of this.kin) {
        if (c.owner !== 'player') continue;
        const d = Math.hypot(c.x - k.soulX, c.y - k.soulY);
        if (d < ld) { ld = d; lead = c; }
      }
      if (lead) return { x: lead.x, y: lead.y, standoff: 160 };
    }
    if (this.wardActive('player')) return null;
    // Ranged bots shoot it from just outside the shadow; brawlers (NpcOpponent decides) walk in.
    const c = this.crystal('player');
    return { x: c.x, y: c.y, standoff: DOMAIN_R + 40 };
  }

  purgeSummons(x: number, y: number, radius: number, exceptOwner: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    const keep = (owner: Owner, px: number, py: number): boolean => {
      if (owner === exceptOwner || Math.hypot(px - x, py - y) > radius) return true;
      n++;
      report?.(px, py);
      return false;
    };
    this.summons = this.summons.filter((m) => keep(m.owner, m.x, m.y));
    this.kin = this.kin.filter((c) => keep(c.owner, c.x, c.y));
    for (const owner of BOTH) {
      const s = this.side(owner).saw;
      if (s && !keep(owner, s.x, s.y)) this.side(owner).saw = null;
    }
    return n;
  }

  /**
   * Splice's Graft: horns and Kin creatures (the saw trails its owner and stays). An enemy creature
   * leaves its march and hunts the caster's foes until its old march would have ended; its id is
   * shifted the same way on both machines so `vd-ck` still finds it.
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    const inRange = (px: number, py: number): boolean => Math.hypot(px - x, py - y) <= radius;
    const own = (o: object): boolean => (dryRun ? graftStacks(o) < GRAFT_MAX_STACKS : graftBoost(o));
    for (const m of this.summons) {
      if (!inRange(m.x, m.y)) continue;
      if (m.owner !== caster) {
        if (!dryRun) { m.owner = caster; m.charge = 0; }
        n++; report?.(m.x, m.y, true);
      } else if (own(m)) {
        n++; report?.(m.x, m.y, false);
      }
    }
    for (const c of this.kin) {
      if (!inRange(c.x, c.y)) continue;
      if (c.owner !== caster) {
        if (!dryRun) {
          const k = this.side(c.owner).kin;
          c.graftUntil = Math.max(this.now + 4000, k ? k.endAt : this.now + 8000);
          c.owner = caster;
          c.id += 100000;
          c.hasteUntil = 0;
          c.nextHit = 0;
        }
        n++; report?.(c.x, c.y, true);
      } else if (own(c)) {
        if (!dryRun) { c.hp *= GRAFT_HP_MULT; c.maxHp *= GRAFT_HP_MULT; }
        n++; report?.(c.x, c.y, false);
      }
    }
    return n;
  }

  /** Online pseudo-casts: anything `vd-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('vd-')) return false;
    const parts = id.split(':');
    const n = parts.slice(1).map(Number);
    switch (parts[0]) {
      case 'vd-s': {
        const kind = HORN_KINDS[n[0]];
        if (kind && Number.isFinite(n[1]) && Number.isFinite(n[2])) this.spawnSummon('npc', kind, n[1], n[2]);
        break;
      }
      case 'vd-cl':
        if (Number.isFinite(n[0]) && Number.isFinite(n[1])) {
          this.fx.push({ kind: 'collapse', owner: 'npc', x: n[0], y: n[1], born: this.now, ms: COLLAPSE_FX_MS, big: n[2] === 1 });
          Sfx.playAt(n[2] === 1 ? 'black-hole' : 'dark-drain', n[0], { volume: 0.45 });
        }
        break;
      case 'vd-h':
        if (Number.isFinite(n[0])) this.api.player.voidHollow = Math.max(0, n[0]);
        break;
      case 'vd-ck': {
        const c = this.kin.find((x) => x.owner === 'player' && x.id === n[0]);
        if (c) this.killKin(c, false);
        break;
      }
      case 'vd-ch': {
        const c = this.kin.find((x) => x.owner === 'npc' && x.id === n[0]);
        if (c && Number.isFinite(n[1])) this.healKin(c, n[1]);
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Dark Domain → Hollow Shards: hollow doesn't drain in the shadow and shards hollow ×1.5 there,
  //     so a foe in the shadow is shot at and the stack is banked (`collapseWanted` waits).
  //   Hollow → Collapse: Collapse fires the moment it executes (`executes`), or once the stack is big
  //     and about to bleed off at the slower drain rate outside the shadow.
  //   Shadow Saw → hollow + Kin: the saw hollows what it cuts and hastes Kin, so the bot (who can't be
  //     hurt) dives with it, and during Voided Kin rides along the march (`kinFront`).
  //   Voided Kin → shards: shards heal Kin they pass, so during the march the bot shoots from behind
  //     its creatures (`kinFront`), and the soul-out halves drain, so it keeps stacking.
  //   Repulse → crystal: fired when the foe is on the crystal or shots crowd it (`repulseWanted`).
  //   Void Horn → the foe's shots: the creature is picked to match them (`hornPick`).

  /** True when Collapse should go now for `owner`. Side-effect free. */
  collapseWanted(owner: Owner): boolean {
    if (!this.collapseReady(owner)) return false;
    const best = this.bestHollow(owner);
    if (!best) return false;
    if (this.executes(best.f)) return true;
    if (this.inDomain(owner, best.f)) return best.amt >= 45;
    return best.amt >= 26;
  }

  /** True when `owner`'s crystal needs Repulse. Side-effect free. */
  repulseWanted(owner: Owner): boolean {
    const c = this.crystal(owner);
    // Undertow drags, so it wants a foe outside the shadow and in reach.
    const drags = this.focus(owner, 'undertow');
    if (this.targetsOf(owner).some((t) => {
      const d = Math.hypot(t.x - c.x, t.y - c.y);
      return drags ? d > DOMAIN_R && d < UNDERTOW_R : d < 150;
    })) return true;
    return this.hostileShots(owner).filter((p) => Math.hypot(p.x - c.x, p.y - c.y) < 200).length >= 3;
  }

  /** The creature that fits the foe's shots best. Side-effect free. */
  hornPick(owner: Owner): HornKind {
    const shots = this.hostileShots(owner);
    const c = this.crystal(owner);
    const foe = this.duelFoe(owner);
    if (shots.length >= 4) return 'legion';
    if (foe && Math.hypot(foe.x - c.x, foe.y - c.y) < 200) return 'cluster';
    if (foe && Math.hypot(foe.x - c.x, foe.y - c.y) > 420) return 'wanderer';
    return 'squid';
  }

  /** During Voided Kin: a spot just behind `owner`'s leading creature (shots from here heal the march). Side-effect free. */
  kinFront(owner: Owner): { x: number; y: number } | null {
    const k = this.side(owner).kin;
    if (!k) return null;
    let lead: Kin | null = null;
    let ld = Infinity;
    for (const c of this.kin) {
      if (c.owner !== owner) continue;
      const d = Math.hypot(c.x - k.soulX, c.y - k.soulY);
      if (d < ld) { ld = d; lead = c; }
    }
    if (!lead) return null;
    const a = Math.atan2(k.soulY - lead.y, k.soulX - lead.x);
    return this.clampToArena(lead.x - Math.cos(a) * 60, lead.y - Math.sin(a) * 60);
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const self = b.self;
    const s = this.side('npc');

    // Collapse is a right click, not a cast: it rides along with whatever else happens.
    if (this.collapseWanted('npc') && Math.random() > this.api.npcSlack) this.collapse('npc');

    if (!b.skipSpecials) {
      if (!s.kin) {
        const c = cast(VOID_ID.kin);
        if (c) return c;
      }
      if (this.repulseWanted('npc')) {
        const c = cast(VOID_ID.repulse);
        if (c) return c;
      }
      if (this.hostileShots('npc').length >= 2 || this.summons.every((m) => m.owner !== 'npc')) {
        if (self.getCooldownRatio(VOID_ID.horn) >= 1) {
          s.pendingHorn = this.hornPick('npc');
          const c = cast(VOID_ID.horn);
          if (c) return c;
          s.pendingHorn = null;
        }
      }
      const front = this.kinFront('npc');
      if ((b.dist < (this.focus('npc', 'leash') ? LEASH_REACH + 100 : 220) || front) && !this.sawActive('npc')) {
        const c = cast(VOID_ID.saw);
        if (c) return c;
      }
    }

    const shot = b.dist < SHARD_SPEED * SHARD_LIFE_MS / 1000 - 20 ? cast(VOID_ID.shard, b.aimX, b.aimY) : null;

    // Movement: it cannot be hurt, so it presses in — onto the foe with the saw, behind the march during Kin.
    const front = this.kinFront('npc');
    if (front) b.moveToward(front.x, front.y, 12);
    else if (this.sawActive('npc')) b.moveToward(t.x, t.y, 4);
    else if (b.dist > 260) b.moveToward(t.x, t.y, 220);
    return shot;
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(0.8);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(5.4);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(7.5);
    if (!this.barGfx) this.barGfx = scene.add.graphics().setDepth(10.5);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(21.5).setScrollFactor(0);
    if (!this.radialGfx) this.radialGfx = scene.add.graphics().setDepth(60);
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.bodyGfx, this.airGfx, this.barGfx, this.hudGfx, this.radialGfx]) g?.destroy();
    this.groundGfx = this.bodyGfx = this.airGfx = this.barGfx = this.hudGfx = this.radialGfx = null;
  }

  private draw(): void {
    const gg = this.groundGfx!, bg = this.bodyGfx!, ag = this.airGfx!, rg = this.barGfx!, hg = this.hudGfx!, mg = this.radialGfx!;
    gg.clear(); bg.clear(); ag.clear(); rg.clear(); hg.clear(); mg.clear();
    const now = this.now;
    const t = this.t;

    for (const owner of BOTH) {
      if (!this.isVoid(owner)) continue;
      const s = this.side(owner);
      const col = this.col(owner);
      const f = this.fighter(owner);
      drawDomain(gg, col, s.cx, s.cy, DOMAIN_R, t, s.domainPulse);
      const k = s.kin;
      const ward = k ? Phaser.Math.Clamp((k.wardUntil - now) / 400, 0, 1) : 0;
      const portal = k ? Math.min(1, (now - k.at) / 500) : 0;
      drawCrystal(bg, col, s.cx, s.cy, t, this.alive(f) ? f.hp / Math.max(1, f.maxHp) : 0, ward, portal, s.crystalFlash);
      if (!this.api.isInvasion && this.alive(f)) drawCrystalBar(bg, col, s.cx, s.cy + 30, f.hp / Math.max(1, f.maxHp));
      if (k && k.soulOut && !this.api.isInvasion) {
        const foe = this.duelFoe(owner);
        const arrive = Math.min(1, (now - k.soulAt) / 400);
        drawSoul(bg, k.soulX, k.soulY, t, arrive, k.soulHurt);
        if (foe) drawSoulThread(gg, foe.x, foe.y, k.soulX, k.soulY, t);
      }
      if (s.saw) drawSaw(ag, col, s.saw.x, s.saw.y, s.saw.spin, Math.min(1, (s.saw.until - now) / 200));
    }

    for (const m of this.summons) {
      drawHornSummon(bg, this.col(m.owner), m.kind, m.x, m.y, m.aim, t, m.charge, m.fire,
        Phaser.Math.Clamp((m.until - now) / HORN_LIFE_MS, 0, 1), (now - m.born) / 250);
    }
    for (const c of [...this.kin].sort((a, z) => a.y - z.y)) {
      drawKin(bg, this.col(c.owner), c.kind, c.x, c.y, c.ang, c.walk, t, c.hp / c.maxHp, c.flash,
        now < c.hasteUntil ? 1 : 0, (now - c.born) / 300);
    }
    for (const s of this.hornShots) {
      const col = this.col(s.owner);
      const a = Math.atan2(s.vy, s.vx);
      if (s.kind === 'ink') drawInkBullet(ag, col, s.x, s.y, a);
      else if (s.kind === 'ember') drawEmberPellet(ag, col, s.x, s.y, a, t);
      else drawTracer(ag, col, s.x, s.y, a);
    }
    for (const e of this.fx) {
      const k = Math.min(1, (now - e.born) / e.ms);
      const col = this.col(e.owner);
      switch (e.kind) {
        case 'ring': drawVoidRing(ag, col, e.x, e.y, (e.r ?? 100) * Phaser.Math.Easing.Quadratic.Out(k), k, false); break;
        case 'blast': drawVoidRing(ag, col, e.x, e.y, (e.r ?? 400) * k, k, true); break;
        case 'collapse': drawCollapse(ag, col, e.x, e.y, k, !!e.big); break;
        case 'beam': drawBeam(ag, col, e.x, e.y, e.x1 ?? e.x, e.y1 ?? e.y, k); break;
        case 'puff': drawVoidPuff(ag, col, e.x, e.y, k); break;
      }
    }

    // Voided shots carry purple health bars.
    for (const p of [...this.voided]) {
      if (!p.active || !p.scene) { this.voided.delete(p); continue; }
      const o = this.origDmg.get(p) ?? 1;
      drawProjBar(rg, p.x, p.y - 12, p.damage / o);
    }

    // Hollow: the purple slice of every hollowed fighter's bar.
    for (const f of this.hollowedFighters()) {
      const max = Math.max(1, f.maxHp);
      const hp = Math.max(0, f.hp);
      const hol = Math.min(hp, f.voidHollow);
      const crack = f.voidHollow >= hp;
      if (!f.forceInvisible && f.alpha > 0.05) {
        const x0 = f.x - 26, y = f.y - 38 + 3.5;
        drawHollowSlice(rg, x0 + 52 * ((hp - hol) / max), x0 + 52 * (hp / max), y, 7, t, crack, x0, x0 + 52);
      }
      if (f === this.api.player) {
        const W = this.api.width;
        const left = W / 2 - 210;
        drawHollowSlice(hg, left + 420 * Math.min(1, (hp - hol) / max), left + 420 * Math.min(1, hp / max), 18, 24, t, crack, left, left + 420);
      }
    }

    // The circle menu while E is held.
    if (this.radialOpenAt >= 0 && this.alive(this.api.player)) {
      const p = this.api.player;
      const k = Math.min(1, (now - this.radialOpenAt) / 120);
      drawHornRadial(mg, this.pcol, p.x, p.y, k, this.radialHover, t);
    }
  }

  private hollowedFighters(): Fighter[] {
    const out: Fighter[] = [];
    const seen = new Set<Fighter>();
    for (const f of [this.api.player, this.api.npc, ...this.api.enemies, ...this.hollowBy.keys()]) {
      if (!f || seen.has(f)) continue;
      seen.add(f);
      if (this.alive(f) && f.voidHollow >= 0.5) out.push(f);
    }
    return out;
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new VoidAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isVoid('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isVoid('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isVoid('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isVoid('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = this.avatar(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) { const g = f as Fighter | null; av.update(delta, g?.x ?? 0, g?.y ?? 0, 0); continue; }
      av.setFacing(this.aimOf(owner));
      av.setMastered(false);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  private idle(): boolean {
    if (this.isVoid('player') || this.isVoid('npc')) return false;
    if (this.shots.length || this.summons.length || this.hornShots.length || this.kin.length || this.fx.length) return false;
    if (this.hollowBy.size || this.playerAvatar || this.npcAvatar || this.slowed.size) return false;
    return !(this.api.player?.voidHollow > 0);
  }

  update(_time: number, delta: number): void {
    this.syncWards();
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.placeCrystals(dt);
    this.sweepProjectiles();
    this.updateShots();
    this.updateSummons(dt);
    this.updateHornShots(dt);
    this.updateSaws(dt);
    this.tickPushes();
    this.updateKinCasts(dt);
    this.updateKin(dt);
    this.drainHollow(dt);
    this.relayHollow();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.draw();
    this.updateAvatars(delta);
  }

  reset(): void {
    for (const f of [this.api.player, this.api.npc]) {
      if (!f) continue;
      f.voidHollow = 0;
      f.voidWarded = false;
    }
    for (const sh of this.shots) if (sh.p.scene) sh.p.destroy();
    for (const f of this.hollowBy.keys()) f.voidHollow = 0;
    this.sides = { player: makeSide(), npc: makeSide() };
    this.shots = [];
    this.summons = [];
    this.hornShots = [];
    this.kin = [];
    this.pushes = [];
    this.fx = [];
    this.hollowBy.clear();
    this.drainAcc.clear();
    this.voided.clear();
    this.slowed.clear();
    this.origDmg = new WeakMap();
    this.radialOpenAt = -1;
    this.radialHover = -1;
    this.prevRight = false;
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }
}
