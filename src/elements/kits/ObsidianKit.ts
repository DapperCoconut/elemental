import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import { Projectile } from '../../combat/Projectile';
import { GRAFT_MAX_STACKS, graftBoost, graftDamageMult, graftStacks } from '../../combat/SummonGraft';
import type { CastContext } from '../Ability';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  OB, ObsidianAvatar, ObsidianColorFn, drawEagle, drawEyeMark, drawPerchBeam, drawSlash, drawSpark,
} from './ObsidianVisuals';

const BOTH: Owner[] = ['player', 'npc'];

export const OBSIDIAN_ELEMENT_ID = 'obsidian';
export const OBSIDIAN_ID = {
  arrow: 'obsidian-arrow',
  perch: 'obsidian-perch',
  molt: 'obsidian-molt',
  become: 'obsidian-become',
  watch: 'obsidian-watch',
};

export const TEX_OBS_ARROW = 'proj-obs-arrow';
export const TEX_OBS_SHARD = 'proj-obs-shard';

// ── Passive: Eagle Eyed ───────────────────────────────────────────────────────
/** How far in from the arena's edge the eagle circles. */
const EAGLE_INSET = 34;
const EAGLE_SPEED = 135;
const EAGLE_MAX_SHARDS = 3;
const CATCH_R = 32;
/** They Watch On: the eagles are easier to feed. */
const CATCH_R_WATCH = 52;
/** An enemy this close to an eagle with shards gets them thrown at it. */
const GUARD_R = 140;
const GUARD_PER_SHARD = 3;
const GUARD_DMG = 7;
const GUARD_SPEED = 520;
const GUARD_SPREAD = 0.32;
const GUARD_CD_MS = 600;
const GUARD_LIFE_MS = 900;
/** A guard shard must be this old before another eagle may catch it. */
const GUARD_CATCH_AFTER_MS = 120;

// ── Click: the bow ────────────────────────────────────────────────────────────
const DRAW_MS = 1000;
const ARROW_DMG = 9;
const ARROW_DMG_FULL = 26;
const ARROW_SPEED = 640;
const ARROW_SPEED_FULL = 1150;
const ARROW_LIFE_MS = 1500;

// ── Eye mark: homing ──────────────────────────────────────────────────────────
const EYE_MS = 6000;
/** Your shots within this range of a marked foe bend onto it. */
const HOME_R = 180;
/** Radians per second a homing shot can turn. */
const HOME_TURN = 9;

// ── E: Perch ──────────────────────────────────────────────────────────────────
const PERCH_MS = 3000;
/** Half the cone's angle: half a degree all told. */
const PERCH_HALF_ANG = (0.5 * Math.PI / 180) / 2;
const SWOOP_RANGE = 560;
const SWOOP_SPEED = 600;
const SWOOP_BACK_SPEED = 520;
const SWOOP_DMG = 8;
const SWOOP_DMG_PER_SHARD = 3;
const SWOOP_CD_MS = 1200;
const SWOOP_TIMEOUT_MS = 1600;

// ── R: Molt ───────────────────────────────────────────────────────────────────
const MOLT_MS = 2400;
const MOLT_GAP_MS = 55;
/** Blade streams per maelstrom, evenly spaced. */
const MOLT_ARMS = 3;
/** Radians per millisecond the maelstrom's arms turn. */
const MOLT_SPIN = 0.0042;
const MOLT_DMG = 3;
const MOLT_SPEED = 330;
const MOLT_LIFE_MS = 850;

// ── F: Become ─────────────────────────────────────────────────────────────────
const BOOST_MS = 2500;
const BOOST_MULT = 1.3;
const SLASH_R = 110;
const SLASH_DMG = 10;
const SLASH_DMG_PER_SHARD = 6;
const SLASH_HOLD_MS = 380;

// ── Q: They Watch On ──────────────────────────────────────────────────────────
const WATCH_MS = 15000;
const WATCH_EAGLES = 4;

// ── Focuses ───────────────────────────────────────────────────────────────────
/** Falconer: the eagle circles its archer, a little fuller. */
const FALCON_ORBIT_R = 110;
const FALCON_SHARDS = 4;
const FALCON_ARROW_MULT = 0.75;
/** Longbow: weak when hurried, and a full draw marks. */
const LONGBOW_DMG = 5;
const LONGBOW_DMG_FULL = 38;
const LONGBOW_EYE_MS = 3000;
const LONGBOW_SHARDS = 1;
/** A bot has no string to pull, so under Longbow it waits out the draw. */
const LONGBOW_BOT_GAP_MS = 1150;
/** Switchblade: slash where you land as well. */
const SWITCH_BOOST_MS = 4000;
const SWITCH_PERCH_MS = 2000;

type EagleState = 'patrol' | 'swoop' | 'return' | 'slash';

interface Eagle {
  owner: Owner;
  /** 0 is the eagle you always have; the rest come from They Watch On. */
  idx: number;
  /** Distance along the perimeter path. */
  s: number;
  x: number; y: number;
  dir: number;
  flap: number;
  shards: number;
  state: EagleState;
  target: Fighter | null;
  stateUntil: number;
  perchUntil: number;
  perchStart: number;
  perchX: number; perchY: number;
  nextSwoopAt: number;
  nextGuardAt: number;
  molt: { start: number; until: number; nextAt: number; spin: number; count: number } | null;
  slashAt: number;
  slashPower: number;
  caughtAt: number;
  born: number;
  seed: number;
}

type ShotKind = 'arrow' | 'guard' | 'molt';

interface Shot {
  p: Projectile;
  owner: Owner;
  kind: ShotKind;
  dieAt: number;
  bornAt: number;
  px: number; py: number;
  from: Eagle | null;
}

interface Fx { owner: Owner; kind: 'spark' | 'slash' | 'puff'; x: number; y: number; r: number; born: number; ms: number; power: number; seed: number }

interface Side {
  drawing: boolean;
  drawStart: number;
  /** Bow draw (0…1) for the next arrow: set by the input, the bot, or an online relay. */
  pendingPower: number;
  boostUntil: number;
  watchUntil: number;
  shotAt: number;
}

const makeSide = (): Side => ({ drawing: false, drawStart: 0, pendingPower: 0, boostUntil: 0, watchUntil: 0, shotAt: -1e9 });

/**
 * Obsidian — an archer of black volcanic glass. See `src/elements/obsidian.ts`.
 *
 * - **Eagle Eyed** — an eagle of obsidian circles the arena's edge. Shoot it with an arrow and it
 *   catches the arrowhead in its beak (up to 3 shards). An enemy that comes near a stocked eagle
 *   gets 3 shards thrown at it per shard stored. Every eagle attack scales with stored shards.
 * - **Bow (click)** — tap for a quick arrow, or hold to pull back for more damage and speed.
 * - **Perch** — every eagle stops and shines a half-degree cone toward the arena's centre for 3s.
 *   A foe it touches is marked with an eye: the eagle swoops on them, and your shots near them home.
 * - **Molt** — every eagle sheds a blade maelstrom: two spinning arms of shards, plus another
 *   maelstrom for every stored shard (the shards are spent).
 * - **Become** — swap places with your eagle and get a short speed boost; the eagle slashes round
 *   where you stood before flying home.
 * - **They Watch On** — four eagles for 15s. Each perches, molts and slashes on its own, and they
 *   catch each other's thrown shards. Become puts you on the eagle farthest from the enemy and sends
 *   every eagle to slash where you were.
 *
 * Damage is decided on the owner's sim (arrows and shards are real projectiles, so the arena's own
 * hit pipeline handles them); the eagles fly on both sims for show. Online relays: `obs-pw:<k>` (the
 * bow draw of the next arrow) and `obs-eye:<ms>` (the receiver was marked). Invasion: `api.enemies`.
 */
export class ObsidianKit implements KitModule {
  readonly id = OBSIDIAN_ELEMENT_ID;
  private api: KitArenaApi;
  private readonly pcol: ObsidianColorFn;
  private readonly ncol: ObsidianColorFn;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private skyGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private eagles: Eagle[] = [];
  private shots: Shot[] = [];
  private fx: Fx[] = [];
  /** Who each side has marked with the eye, and until when. */
  private marks: Record<Owner, Map<Fighter, number>> = { player: new Map(), npc: new Map() };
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
  private col(owner: Owner): ObsidianColorFn { return owner === 'player' ? this.pcol : this.ncol; }
  private avatar(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  private focus(owner: Owner, name: 'falconer' | 'longbow' | 'switchblade'): boolean {
    return this.api.hasFocus(owner, `obsidian-${name}`);
  }
  private maxShards(owner: Owner): number {
    return this.focus(owner, 'falconer') ? FALCON_SHARDS : this.focus(owner, 'longbow') ? LONGBOW_SHARDS : EAGLE_MAX_SHARDS;
  }
  private perchMs(owner: Owner): number { return this.focus(owner, 'switchblade') ? SWITCH_PERCH_MS : PERCH_MS; }
  /** Falconer: the eagle flies round its archer. They Watch On still sends all four to the edge. */
  private heeled(owner: Owner): boolean { return this.focus(owner, 'falconer') && !this.watching(owner); }

  private isObsidian(owner: Owner): boolean {
    return owner === 'player' ? this.api.elementId === OBSIDIAN_ELEMENT_ID : this.api.npcElementId === OBSIDIAN_ELEMENT_ID;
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

  private nearestTarget(owner: Owner, x: number, y: number, within = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = within;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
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
    if (av instanceof ObsidianAvatar) av.flare = 1;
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

  /** Every non-projectile Obsidian hit goes through here — and only on the sim that decides it. */
  private hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number): number {
    if (!this.simulates(owner) || !this.alive(t) || dmg <= 0) return 0;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(dmg)), { source: this.fighter(owner), sourceX: x, sourceY: y });
    return Math.max(0, t.lastIncomingDamage);
  }

  private addFx(owner: Owner, kind: Fx['kind'], x: number, y: number, r: number, ms: number, power = 0): void {
    this.fx.push({ owner, kind, x, y, r, born: this.now, ms, power, seed: Math.random() * Math.PI * 2 });
  }

  watching(owner: Owner): boolean { return this.now < this.side(owner).watchUntil; }
  boosted(owner: Owner): boolean { return this.now < this.side(owner).boostUntil; }

  // ── The perimeter path ─────────────────────────────────────────────────────

  private pathRect(): { x0: number; y0: number; w: number; h: number; len: number } {
    const b = this.api.bounds;
    const x0 = b.left + EAGLE_INSET;
    const y0 = b.top + EAGLE_INSET;
    const w = Math.max(10, b.width - EAGLE_INSET * 2);
    const h = Math.max(10, b.height - EAGLE_INSET * 2);
    return { x0, y0, w, h, len: 2 * (w + h) };
  }

  /** Where `owner`'s eagle is on its rounds: the arena's edge, or a ring round a Falconer. */
  private roundPoint(owner: Owner, s: number): { x: number; y: number; dir: number } {
    if (!this.heeled(owner)) return this.pathPoint(s);
    const f = this.fighter(owner);
    const a = s / FALCON_ORBIT_R;
    const p = this.clampToArena(f.x + Math.cos(a) * FALCON_ORBIT_R, f.y + Math.sin(a) * FALCON_ORBIT_R);
    return { ...p, dir: a + Math.PI / 2 };
  }

  /** The point `s` px clockwise round the path from its top-left corner, and the heading there. */
  private pathPoint(s: number): { x: number; y: number; dir: number } {
    const { x0, y0, w, h, len } = this.pathRect();
    let d = ((s % len) + len) % len;
    if (d < w) return { x: x0 + d, y: y0, dir: 0 };
    d -= w;
    if (d < h) return { x: x0 + w, y: y0 + d, dir: Math.PI / 2 };
    d -= h;
    if (d < w) return { x: x0 + w - d, y: y0 + h, dir: Math.PI };
    d -= w;
    return { x: x0, y: y0 + h - d, dir: -Math.PI / 2 };
  }

  private eaglesOf(owner: Owner): Eagle[] { return this.eagles.filter((e) => e.owner === owner); }

  private makeEagle(owner: Owner, idx: number, s: number): Eagle {
    const p = this.roundPoint(owner, s);
    return {
      owner, idx, s, x: p.x, y: p.y, dir: p.dir, flap: Math.random(), shards: 0,
      state: 'patrol', target: null, stateUntil: 0, perchUntil: 0, perchStart: 0, perchX: p.x, perchY: p.y,
      nextSwoopAt: 0, nextGuardAt: 0, molt: null, slashAt: -1e9, slashPower: 0, caughtAt: -1e9,
      born: this.now, seed: Math.random() * 10,
    };
  }

  private ensureEagles(): void {
    for (const owner of BOTH) {
      const has = this.eagles.some((e) => e.owner === owner);
      if (this.isObsidian(owner) && !has) {
        // The two sides start on opposite corners.
        const { len } = this.pathRect();
        this.eagles.push(this.makeEagle(owner, 0, owner === 'player' ? 0 : len / 2));
      } else if (!this.isObsidian(owner) && has) {
        this.eagles = this.eagles.filter((e) => e.owner !== owner);
      }
    }
  }

  private perched(e: Eagle): boolean { return this.now < e.perchUntil; }

  /** Where the eagle belongs when it is not off attacking. */
  private home(e: Eagle): { x: number; y: number } {
    if (this.perched(e)) return { x: e.perchX, y: e.perchY };
    return this.roundPoint(e.owner, e.s);
  }

  /** The eye mark's beam: from the perch toward the arena's centre, out to the far wall. */
  private beamOf(e: Eagle): { x: number; y: number; ang: number; len: number } {
    const b = this.api.bounds;
    const ang = Math.atan2(b.centerY - e.perchY, b.centerX - e.perchX);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const tx = dx > 1e-6 ? (b.right - e.perchX) / dx : dx < -1e-6 ? (b.left - e.perchX) / dx : Infinity;
    const ty = dy > 1e-6 ? (b.bottom - e.perchY) / dy : dy < -1e-6 ? (b.top - e.perchY) / dy : Infinity;
    return { x: e.perchX, y: e.perchY, ang, len: Math.max(0, Math.min(tx, ty)) };
  }

  private beamLive(e: Eagle): boolean {
    return this.perched(e) && e.state === 'patrol' && Math.hypot(e.x - e.perchX, e.y - e.perchY) < 4;
  }

  // ── Eye marks ──────────────────────────────────────────────────────────────

  isMarked(owner: Owner, f: Fighter): boolean { return (this.marks[owner].get(f) ?? 0) > this.now; }

  private markedTargets(owner: Owner): Fighter[] {
    const now = this.now;
    const out: Fighter[] = [];
    for (const [f, until] of this.marks[owner]) if (until > now && this.alive(f)) out.push(f);
    return out;
  }

  private mark(owner: Owner, t: Fighter, ms = EYE_MS): void {
    if (!this.simulates(owner)) return;
    const now = this.now;
    const prev = this.marks[owner].get(t) ?? 0;
    this.marks[owner].set(t, Math.max(prev, now + ms));
    if (prev <= now) this.sfx(owner, 'status-mark', t.x, 1, 0.5);
    if (t.netGhost && t === this.api.npc && prev < now + ms - 600) this.relay(owner, `obs-eye:${ms}`);
  }

  // ── Click: the bow ─────────────────────────────────────────────────────────

  /** Set the draw (0…1) the next arrow from `owner` flies with. */
  setDraw(owner: Owner, k: number): void { this.side(owner).pendingPower = Phaser.Math.Clamp(k, 0, 1); }

  doArrow(owner: Owner, tx: number, ty: number): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const s = this.side(owner);
    const k = s.pendingPower;
    s.pendingPower = 0;
    s.shotAt = this.now;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const long = this.focus(owner, 'longbow');
    const mult = this.focus(owner, 'falconer') ? FALCON_ARROW_MULT : 1;
    const dmg = Math.round(Phaser.Math.Linear(long ? LONGBOW_DMG : ARROW_DMG, long ? LONGBOW_DMG_FULL : ARROW_DMG_FULL, k) * mult);
    const speed = Phaser.Math.Linear(ARROW_SPEED, ARROW_SPEED_FULL, k);
    const sx = f.x + Math.cos(ang) * 22;
    const sy = f.y + Math.sin(ang) * 22;
    const p = this.spawnShot(owner, 'arrow', TEX_OBS_ARROW, sx, sy, ang, speed, dmg, ARROW_LIFE_MS, null);
    p.setScale(1 + 0.25 * k);
    if (long && k >= 0.99) {
      p.hitOverride = (t) => {
        if (t instanceof Fighter && this.alive(t)) this.mark(owner, t, LONGBOW_EYE_MS);
        return false;
      };
    }
    this.sfx(owner, 'crossbow', f.x, 1.25 - 0.25 * k, 0.35 + 0.2 * k);
    this.avatar(owner)?.play('punch', ang, 260);
  }

  private spawnShot(
    owner: Owner, kind: ShotKind, tex: string, x: number, y: number, ang: number, speed: number, dmg: number,
    life: number, from: Eagle | null,
  ): Projectile {
    const p = new Projectile(this.api.scene, x, y, tex, dmg, owner === 'player');
    this.api.projectiles.add(p);
    p.launch(Math.cos(ang) * speed, Math.sin(ang) * speed);
    p.setRotation(ang);
    this.shots.push({ p, owner, kind, dieAt: this.now + life, bornAt: this.now, px: x, py: y, from });
    return p;
  }

  private updateShots(dt: number): void {
    const now = this.now;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      const p = sh.p;
      if (!p.active || !p.scene) { this.shots.splice(i, 1); continue; }
      if (now >= sh.dieAt) { p.destroy(); this.shots.splice(i, 1); continue; }
      const body = p.body as Phaser.Physics.Arcade.Body | null;
      // Caught by an eagle?
      if (this.tryCatch(sh)) { p.destroy(); this.shots.splice(i, 1); continue; }
      // Home onto a marked foe close by.
      if (body) {
        const t = this.nearestMarked(sh.owner, p.x, p.y, HOME_R);
        if (t) {
          const vx = body.velocity.x, vy = body.velocity.y;
          const sp = Math.hypot(vx, vy);
          if (sp > 1) {
            const cur = Math.atan2(vy, vx);
            const want = Math.atan2(t.y - p.y, t.x - p.x);
            const diff = Phaser.Math.Angle.Wrap(want - cur);
            const step = Phaser.Math.Clamp(diff, -HOME_TURN * dt, HOME_TURN * dt);
            const na = cur + step;
            body.setVelocity(Math.cos(na) * sp, Math.sin(na) * sp);
            p.setRotation(na);
          }
        }
      }
      sh.px = p.x;
      sh.py = p.y;
    }
  }

  private nearestMarked(owner: Owner, x: number, y: number, within: number): Fighter | null {
    let best: Fighter | null = null;
    let bd = within;
    for (const f of this.markedTargets(owner)) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  /** An arrow (or, under They Watch On, another eagle's thrown shard) flying through one of its owner's eagles. */
  private tryCatch(sh: Shot): boolean {
    if (sh.kind === 'molt') return false;
    const watch = this.watching(sh.owner);
    if (sh.kind === 'guard' && (!watch || this.now - sh.bornAt < GUARD_CATCH_AFTER_MS)) return false;
    const r = watch ? CATCH_R_WATCH : CATCH_R;
    const p = sh.p;
    for (const e of this.eagles) {
      if (e.owner !== sh.owner || e.shards >= this.maxShards(sh.owner) || e === sh.from) continue;
      if (e.state === 'slash') continue;
      if (this.segDist(e.x, e.y, sh.px, sh.py, p.x, p.y) > r) continue;
      e.shards++;
      e.caughtAt = this.now;
      this.addFx(sh.owner, 'spark', e.x, e.y, 18, 320);
      this.sfx(sh.owner, 'crystal-chime', e.x, 1 + e.shards * 0.12, 0.45);
      return true;
    }
    return false;
  }

  // ── E: Perch ───────────────────────────────────────────────────────────────

  doPerch(owner: Owner): void {
    const now = this.now;
    for (const e of this.eaglesOf(owner)) {
      const h = this.roundPoint(owner, e.s);
      // An eagle off attacking perches back on its path.
      const atHome = e.state === 'patrol';
      e.perchX = atHome ? e.x : h.x;
      e.perchY = atHome ? e.y : h.y;
      e.perchStart = now;
      e.perchUntil = now + this.perchMs(owner);
    }
    this.flare(owner);
    this.avatar(owner)?.play('raise', this.aimOf(owner), 500);
    this.sfx(owner, 'light-beam', this.fighter(owner).x, 1.5, 0.4);
    this.sfx(owner, 'screech', this.fighter(owner).x, 1.2, 0.35);
  }

  private updatePerchBeams(): void {
    for (const e of this.eagles) {
      if (!this.beamLive(e) || !this.simulates(e.owner)) continue;
      const bm = this.beamOf(e);
      const c = Math.cos(bm.ang), s = Math.sin(bm.ang);
      for (const t of this.targetsOf(e.owner)) {
        const rx = t.x - bm.x, ry = t.y - bm.y;
        const along = rx * c + ry * s;
        if (along < 0 || along > bm.len) continue;
        const off = Math.abs(rx * -s + ry * c);
        if (off <= this.bodyR(t) + Math.tan(PERCH_HALF_ANG) * along + 2) this.mark(e.owner, t);
      }
    }
  }

  // ── R: Molt ────────────────────────────────────────────────────────────────

  doMolt(owner: Owner): void {
    const now = this.now;
    for (const e of this.eaglesOf(owner)) {
      const count = 1 + e.shards;
      e.shards = 0;
      if (e.state !== 'slash') { e.state = 'patrol'; e.target = null; }
      e.molt = { start: now, until: now + MOLT_MS, nextAt: now, spin: Math.random() * Math.PI * 2, count };
      this.addFx(owner, 'spark', e.x, e.y, 26, 400);
    }
    this.flare(owner);
    this.avatar(owner)?.play('flex', this.aimOf(owner), 420);
    this.sfx(owner, 'crystal-shatter', this.fighter(owner).x, 1.1, 0.45);
  }

  private updateMolts(): void {
    const now = this.now;
    for (const e of this.eagles) {
      const m = e.molt;
      if (!m) continue;
      if (now >= m.until) { e.molt = null; continue; }
      let n = 0;
      while (now >= m.nextAt && n < 3) {
        n++;
        const age = m.nextAt - m.start;
        for (let k = 0; k < m.count; k++) {
          for (let arm = 0; arm < MOLT_ARMS; arm++) {
            const ang = m.spin + age * MOLT_SPIN + (k / m.count + arm) * (Math.PI * 2 / MOLT_ARMS);
            this.spawnShot(e.owner, 'molt', TEX_OBS_SHARD, e.x + Math.cos(ang) * 16, e.y + Math.sin(ang) * 16, ang, MOLT_SPEED, MOLT_DMG * graftDamageMult(e), MOLT_LIFE_MS, e);
          }
        }
        m.nextAt += MOLT_GAP_MS;
      }
      if (n) this.sfx(e.owner, 'ice-shard', e.x, 1.5 + Math.random() * 0.3, 0.12);
    }
  }

  // ── F: Become ──────────────────────────────────────────────────────────────

  doBecome(owner: Owner): void {
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const mine = this.eaglesOf(owner);
    if (!mine.length) return;
    const now = this.now;
    const ox = f.x, oy = f.y;
    const watch = this.watching(owner);
    // Under They Watch On: the eagle farthest from the enemy.
    let pick = mine.find((e) => e.idx === 0) ?? mine[0];
    if (watch) {
      const foe = this.nearestTarget(owner, f.x, f.y);
      let best = -1;
      for (const e of mine) {
        const d = foe ? Math.hypot(e.x - foe.x, e.y - foe.y) : Math.hypot(e.x - ox, e.y - oy);
        if (d > best) { best = d; pick = e; }
      }
    }
    const dest = this.clampToArena(pick.x, pick.y);
    this.addFx(owner, 'puff', ox, oy, 26, 420);
    if (!f.netGhost) {
      (f.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
      f.setPosition(dest.x, dest.y);
    }
    this.addFx(owner, 'puff', dest.x, dest.y, 26, 420);
    const twice = this.focus(owner, 'switchblade');
    this.side(owner).boostUntil = now + (twice ? SWITCH_BOOST_MS : BOOST_MS);
    if (twice) this.slashAt(owner, dest.x, dest.y, pick);
    const slashers = watch ? mine : [pick];
    for (const e of slashers) {
      e.x = ox + (slashers.length > 1 ? Math.cos(e.idx * 1.57) * 14 : 0);
      e.y = oy + (slashers.length > 1 ? Math.sin(e.idx * 1.57) * 14 : 0);
      e.state = 'slash';
      e.target = null;
      e.stateUntil = now + SLASH_HOLD_MS;
      e.slashAt = now;
      e.slashPower = e.shards / this.maxShards(owner);
      this.slashAt(owner, ox, oy, e);
    }
    this.flare(owner);
    this.sfx(owner, 'teleport', dest.x, 1.2, 0.45);
    this.sfx(owner, 'slash', ox, 0.9 + slashers.length * 0.05, 0.5);
  }

  private slashAt(owner: Owner, x: number, y: number, e: Eagle): void {
    this.addFx(owner, 'slash', x, y, SLASH_R, 420, e.shards / this.maxShards(owner));
    const dmg = (SLASH_DMG + SLASH_DMG_PER_SHARD * e.shards) * graftDamageMult(e);
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) <= SLASH_R + this.bodyR(t)) this.hurt(owner, t, dmg, x, y);
    }
  }

  /** Switchblade: whether Become would land its slash on `t`. Side-effect free. */
  landsOn(owner: Owner, t: Fighter): boolean {
    if (!this.focus(owner, 'switchblade') || this.watching(owner)) return false;
    const e = this.eaglesOf(owner)[0];
    return !!e && Math.hypot(e.x - t.x, e.y - t.y) < SLASH_R;
  }

  // ── Q: They Watch On ───────────────────────────────────────────────────────

  doWatch(owner: Owner): void {
    const now = this.now;
    this.ensureEagles();
    const mine = this.eaglesOf(owner);
    const first = mine.find((e) => e.idx === 0) ?? mine[0];
    if (!first) return;
    this.eagles = this.eagles.filter((e) => e.owner !== owner || e === first);
    const { len } = this.pathRect();
    for (let i = 1; i < WATCH_EAGLES; i++) {
      const e = this.makeEagle(owner, i, first.s + (len / WATCH_EAGLES) * i);
      // They split off the first eagle and fly out to their places.
      e.x = first.x;
      e.y = first.y;
      e.state = 'return';
      e.perchUntil = first.perchUntil;
      e.perchStart = first.perchStart;
      const hp = this.pathPoint(e.s);
      e.perchX = hp.x;
      e.perchY = hp.y;
      this.eagles.push(e);
    }
    this.side(owner).watchUntil = now + WATCH_MS;
    this.addFx(owner, 'spark', first.x, first.y, 30, 500);
    this.flare(owner);
    this.avatar(owner)?.play('raise', this.aimOf(owner), 900);
    this.sfx(owner, 'screech', first.x, 0.9, 0.55);
    this.sfx(owner, 'crystal-chime', this.fighter(owner).x, 0.7, 0.5);
  }

  private endWatches(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.watchUntil === 0 || this.now < s.watchUntil) continue;
      s.watchUntil = 0;
      for (const e of this.eagles) {
        if (e.owner === owner && e.idx > 0) this.addFx(owner, 'puff', e.x, e.y, 20, 420);
      }
      this.eagles = this.eagles.filter((e) => e.owner !== owner || e.idx === 0);
    }
  }

  // ── The eagles ─────────────────────────────────────────────────────────────

  private moveEagle(e: Eagle, x: number, y: number, speed: number, dt: number): number {
    const dx = x - e.x, dy = y - e.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.5) {
      const step = Math.min(d, speed * dt);
      e.x += (dx / d) * step;
      e.y += (dy / d) * step;
      e.dir = Math.atan2(dy, dx);
    }
    return d;
  }

  private updateEagles(dt: number): void {
    const now = this.now;
    for (const e of this.eagles) {
      e.flap = (e.flap + dt * (e.state === 'patrol' && !this.perched(e) ? 1.6 : 3.2)) % 1;
      switch (e.state) {
        case 'patrol': {
          if (e.molt) {
            // Molting: the eagle hangs where it is, wings spread, and sheds its blades.
          } else if (Math.hypot(e.x - this.home(e).x, e.y - this.home(e).y) > 8) {
            // Done molting off its path: fly back before patrolling on.
            e.state = 'return';
            break;
          } else if (this.perched(e)) {
            e.x = e.perchX;
            e.y = e.perchY;
            e.dir = this.beamOf(e).ang;
          } else {
            e.s += EAGLE_SPEED * dt;
            const p = this.roundPoint(e.owner, e.s);
            e.x = p.x;
            e.y = p.y;
            e.dir = p.dir;
          }
          // Swoop on a marked foe.
          if (!e.molt && now >= e.nextSwoopAt) {
            const t = this.nearestMarked(e.owner, e.x, e.y, SWOOP_RANGE);
            if (t) {
              e.state = 'swoop';
              e.target = t;
              e.stateUntil = now + SWOOP_TIMEOUT_MS;
              e.nextSwoopAt = now + SWOOP_CD_MS;
              this.sfx(e.owner, 'screech', e.x, 1.3 + Math.random() * 0.2, 0.25);
            }
          }
          break;
        }
        case 'swoop': {
          const t = e.target;
          if (!this.alive(t) || now >= e.stateUntil) { e.state = 'return'; e.target = null; break; }
          const d = this.moveEagle(e, t.x, t.y, SWOOP_SPEED, dt);
          if (d <= this.bodyR(t) + 6) {
            this.hurt(e.owner, t, (SWOOP_DMG + SWOOP_DMG_PER_SHARD * e.shards) * graftDamageMult(e), e.x, e.y);
            this.addFx(e.owner, 'slash', t.x, t.y, 30, 260, e.shards / this.maxShards(e.owner));
            this.sfx(e.owner, 'claw', t.x, 1.2, 0.4);
            e.state = 'return';
            e.target = null;
          }
          break;
        }
        case 'slash':
          // A slash that ends mid-molt hovers right there (patrol holds a molting eagle in place).
          if (now >= e.stateUntil) e.state = e.molt ? 'patrol' : 'return';
          break;
        case 'return': {
          // Molting: hang where it is — wherever that is — until the blades are spent.
          if (e.molt) break;
          const h = this.home(e);
          if (this.moveEagle(e, h.x, h.y, SWOOP_BACK_SPEED, dt) <= 6) e.state = 'patrol';
          break;
        }
      }
      this.guard(e);
    }
  }

  /** A stocked eagle throws its shards at any enemy that comes near. */
  private guard(e: Eagle): void {
    const now = this.now;
    if (e.shards <= 0 || now < e.nextGuardAt || e.state === 'slash') return;
    const t = this.nearestTarget(e.owner, e.x, e.y, GUARD_R);
    if (!t) return;
    const n = e.shards * GUARD_PER_SHARD;
    e.shards = 0;
    e.nextGuardAt = now + GUARD_CD_MS;
    const ang = Math.atan2(t.y - e.y, t.x - e.x);
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : (i / (n - 1) - 0.5) * GUARD_SPREAD * Math.min(1, n / 3);
      this.spawnShot(e.owner, 'guard', TEX_OBS_SHARD, e.x, e.y, ang + off, GUARD_SPEED + (i % 3) * 30, GUARD_DMG * graftDamageMult(e), GUARD_LIFE_MS, e);
    }
    this.addFx(e.owner, 'spark', e.x, e.y, 20, 300);
    this.sfx(e.owner, 'ice-shard', e.x, 1.2, 0.4);
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const sh of this.shots) if (sh.p.active) sh.p.destroy();
    this.shots = [];
    this.sides = { player: makeSide(), npc: makeSide() };
    this.eagles = [];
    this.fx = [];
    this.marks = { player: new Map(), npc: new Map() };
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.airGfx, this.skyGfx]) g?.destroy();
    this.groundGfx = this.airGfx = this.skyGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(3.4);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.3);
    if (!this.skyGfx) this.skyGfx = scene.add.graphics().setDepth(9.4);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new ObsidianAvatar(this.api.scene, this.col(owner));
  }

  private ensureAvatars(): void {
    if (this.isObsidian('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isObsidian('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isObsidian('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isObsidian('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private idle(): boolean {
    if (this.isObsidian('player') || this.isObsidian('npc')) return false;
    if (this.eagles.length || this.shots.length || this.fx.length) return false;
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
    this.ensureEagles();
    this.endWatches();
    this.updateEagles(dt);
    this.updatePerchBeams();
    this.updateMolts();
    this.updateShots(dt);
    const now = this.now;
    this.fx = this.fx.filter((f) => now - f.born < f.ms);
    for (const owner of BOTH) {
      const m = this.marks[owner];
      for (const [f, until] of m) if (until <= now || !f.active) m.delete(f);
    }
    this.draw();
    this.updateAvatars(delta);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx!;
    const ag = this.airGfx!;
    const sg = this.skyGfx!;
    gg.clear();
    ag.clear();
    sg.clear();
    const now = this.now;
    const t = this.t;

    for (const e of this.eagles) {
      if (!this.beamLive(e)) continue;
      const bm = this.beamOf(e);
      drawPerchBeam(gg, this.col(e.owner), bm.x, bm.y, bm.ang, bm.len, PERCH_HALF_ANG, (now - e.perchStart) / this.perchMs(e.owner), t + e.seed);
    }
    for (const f of this.fx) {
      const k = (now - f.born) / f.ms;
      const col = this.col(f.owner);
      if (f.kind === 'slash') drawSlash(ag, col, f.x, f.y, f.r, k, f.power, f.seed);
      else if (f.kind === 'spark') drawSpark(ag, col, f.x, f.y, f.r, k, f.seed);
      else {
        ag.fillStyle(col(OB.sheen), 0.35 * (1 - k));
        ag.fillCircle(f.x, f.y, f.r * (0.4 + 0.8 * k));
        drawSpark(ag, col, f.x, f.y, f.r * 1.2, k, f.seed);
      }
    }
    const order = [...this.eagles].sort((a, b) => a.y - b.y);
    for (const e of order) {
      const col = this.col(e.owner);
      const dive = e.state === 'swoop' ? 1 : e.state === 'slash' ? 0.6 : 0;
      const born = Math.min(1, (now - e.born) / 300);
      const scale = (e.idx === 0 ? 1 : 0.9) * (0.5 + 0.5 * born);
      drawEagle(ag, col, e.x, e.y, e.dir, e.flap, scale, e.shards, dive, this.perched(e) && e.state === 'patrol', 1);
      if (now - e.caughtAt < 260) {
        ag.fillStyle(col(OB.lightCore), 0.5 * (1 - (now - e.caughtAt) / 260));
        ag.fillCircle(e.x, e.y, 16);
      }
    }
    // Eye marks over the spotted.
    for (const owner of BOTH) {
      for (const [f, until] of this.marks[owner]) {
        if (!this.alive(f) || f.forceInvisible) continue;
        drawEyeMark(sg, this.col(owner), f.x, f.y - this.bodyR(f) - 22, (until - now) / EYE_MS, t);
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
      const s = this.side(owner);
      if (av instanceof ObsidianAvatar) {
        const k = Math.min(1, delta / 120);
        const pull = s.drawing ? this.drawK(owner) : 0;
        av.pull += (pull - av.pull) * (s.drawing ? 1 : k);
        av.rush += ((this.boosted(owner) ? 1 : 0) - av.rush) * Math.min(1, delta / 250);
      }
      av.setHold(s.drawing ? 'draw' : null, ang);
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : f.alpha);
    }
  }

  private drawK(owner: Owner): number {
    const s = this.side(owner);
    return s.drawing ? Math.min(1, (this.now - s.drawStart) / DRAW_MS) : 0;
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isObsidian('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    if (!this.alive(p)) { s.drawing = false; return; }
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    // The bow: press to start pulling back, release to loose.
    const down = pointer.leftButtonDown();
    if (down && !s.drawing && p.getCooldownRatio(OBSIDIAN_ID.arrow) >= 1) {
      s.drawing = true;
      s.drawStart = this.now;
    } else if (!down && s.drawing) {
      const k = this.drawK('player');
      s.drawing = false;
      this.setDraw('player', k);
      if (this.api.isOnline && !this.api.isInvasion) this.api.broadcast(`obs-pw:${k.toFixed(2)}`);
      p.castAbility(OBSIDIAN_ID.arrow, ctx());
    }
    if (just(eKey)) p.castAbility(OBSIDIAN_ID.perch, ctx());
    if (just(rKey)) p.castAbility(OBSIDIAN_ID.molt, ctx());
    if (just(fKey)) p.castAbility(OBSIDIAN_ID.become, ctx());
    if (just(qKey)) p.castAbility(OBSIDIAN_ID.watch, ctx());
  }

  getPlayerSpeedMult(): number { return this.isObsidian('player') && this.boosted('player') ? BOOST_MULT : 1; }
  getNpcSpeedMult(): number { return this.isObsidian('npc') && this.boosted('npc') ? BOOST_MULT : 1; }

  getBarRatio(abilityId: string): number | null {
    if (abilityId !== OBSIDIAN_ID.arrow || !this.side('player').drawing) return null;
    return this.drawK('player');
  }

  /**
   * Splice's Graft. The eagles are Obsidian's own passive (they only exist for an Obsidian side and
   * Become swaps the body with them), so an enemy's never changes sides; the caster's own are grafted
   * (no health: harder swoops, slashes and shards).
   */
  graftSummons(x: number, y: number, radius: number, caster: Owner,
    report?: (px: number, py: number, converted: boolean) => void, dryRun?: boolean): number {
    let n = 0;
    for (const e of this.eagles) {
      if (e.owner !== caster || Math.hypot(e.x - x, e.y - y) > radius) continue;
      if (dryRun ? graftStacks(e) >= GRAFT_MAX_STACKS : !graftBoost(e)) continue;
      n++;
      report?.(e.x, e.y, false);
    }
    return n;
  }

  /** Online pseudo-casts: anything `obs-`. */
  replayNet(id: string): boolean {
    if (!id.startsWith('obs-')) return false;
    const [head, a] = id.split(':');
    const v = Number(a);
    if (head === 'obs-pw' && Number.isFinite(v)) this.setDraw('npc', v);
    else if (head === 'obs-eye' && Number.isFinite(v)) this.marks.npc.set(this.api.player, this.now + v);
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract):
  //   Arrow → eagle: an arrow shot into an eagle stocks a shard, so a bot with a hungry eagle and
  //     no target close by feeds it (`feedShot`).
  //   Shards → guard / Molt / Become / swoops: everything scales with stored shards, so Molt waits
  //     for a stocked eagle near the target (`moltValue`) and Become fires when the target is in
  //     slash range of where the bot stands (`becomeValue`).
  //   Perch → eye mark → swoops + homing: perch when the target is near an eagle's beam line
  //     (`beamNear`); then loose arrows at a marked target, which home onto it.
  //   They Watch On multiplies all of the above: thrown when the target is close and hurt, or to
  //     escape — and Become then lands on the eagle farthest from the target.

  /** Where to shoot to feed one of `owner`'s eagles: a hungry eagle in range, led for its flight. Side-effect free. */
  feedShot(owner: Owner, from: Fighter, within = 520): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bd = within;
    for (const e of this.eagles) {
      if (e.owner !== owner || e.shards >= this.maxShards(owner) || e.state !== 'patrol') continue;
      const d = Math.hypot(e.x - from.x, e.y - from.y);
      if (d >= bd) continue;
      // Lead the eagle along its path by the arrow's flight time.
      const lead = this.perched(e) ? 0 : (d / ARROW_SPEED_FULL) * EAGLE_SPEED;
      const p = this.perched(e) ? { x: e.x, y: e.y } : this.roundPoint(owner, e.s + lead);
      bd = d;
      best = { x: p.x, y: p.y };
    }
    return best;
  }

  /** Shards stored across `owner`'s eagles within `r` of (x, y). Side-effect free. */
  moltValue(owner: Owner, x: number, y: number, r = 300): number {
    let n = 0;
    for (const e of this.eagles) if (e.owner === owner && Math.hypot(e.x - x, e.y - y) <= r) n += 1 + e.shards;
    return n;
  }

  /** Total shards stored by `owner`'s eagles. Side-effect free. */
  shardTotal(owner: Owner): number {
    return this.eagles.reduce((n, e) => n + (e.owner === owner ? e.shards : 0), 0);
  }

  /** Whether `t` stands within `slack` px of the line an eagle's perch beam would shine along. Side-effect free. */
  beamNear(owner: Owner, t: Fighter, slack = 70): boolean {
    const b = this.api.bounds;
    for (const e of this.eagles) {
      if (e.owner !== owner) continue;
      const ang = Math.atan2(b.centerY - e.y, b.centerX - e.x);
      const c = Math.cos(ang), s = Math.sin(ang);
      const rx = t.x - e.x, ry = t.y - e.y;
      if (rx * c + ry * s < 0) continue;
      if (Math.abs(rx * -s + ry * c) <= slack) return true;
    }
    return false;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const t = b.target;
    const self = b.self;
    const bounds = this.api.bounds;
    const marked = this.isMarked('npc', t);
    const watch = this.watching('npc');

    if (!b.skipSpecials) {
      // They Watch On: to press a hurt target, or to get out of trouble.
      if ((t.hp / Math.max(1, t.maxHp) < 0.55 && b.dist < 420) || (b.hpRatio < 0.3 && b.dist < 200)) {
        const c = cast(OBSIDIAN_ID.watch, t.x, t.y);
        if (c) return c;
      }
      // Perch when the target stands near a beam line.
      if (!marked && this.beamNear('npc', t, watch ? 110 : 70)) {
        const c = cast(OBSIDIAN_ID.perch);
        if (c) return c;
      }
      // Molt with stocked eagles close to the target.
      if (this.moltValue('npc', t.x, t.y) >= (watch ? 4 : 2)) {
        const c = cast(OBSIDIAN_ID.molt);
        if (c) return c;
      }
      // Become: the eagle slashes where the bot stands, so do it with the target close — or to escape.
      if (this.landsOn('npc', t) || (b.dist < SLASH_R && (this.shardTotal('npc') > 0 || watch)) || (b.hpRatio < 0.4 && b.dist < 160)) {
        const c = cast(OBSIDIAN_ID.become);
        if (c) return c;
      }
    }

    // The bow. Feed a hungry eagle when the target is far; otherwise shoot the target, pulling
    // back harder the farther it stands (a marked target gets quick homing shots).
    let shot: string | null = null;
    const long = this.focus('npc', 'longbow');
    const feed = b.dist > (this.heeled('npc') ? 160 : 300) ? this.feedShot('npc', self) : null;
    if (feed) {
      this.setDraw('npc', 0.6);
      shot = cast(OBSIDIAN_ID.arrow, feed.x, feed.y);
    } else if (long && this.now - this.side('npc').shotAt < LONGBOW_BOT_GAP_MS) {
      // Still pulling the string back.
    } else if (long && b.dist < 640) {
      this.setDraw('npc', 1);
      shot = cast(OBSIDIAN_ID.arrow, b.aimX, b.aimY);
    } else if (b.dist < 640) {
      this.setDraw('npc', marked ? 0.2 : Phaser.Math.Clamp((b.dist - 120) / 400, 0.15, 1) * (0.6 + 0.4 * (1 - this.api.npcSlack)));
      shot = cast(OBSIDIAN_ID.arrow, b.aimX, b.aimY);
    }
    if (!shot) this.setDraw('npc', 0);

    // An archer's distance.
    const want = 300;
    if (b.dist < want - 100) {
      const away = Math.atan2(self.y - t.y, self.x - t.x);
      const gx = Phaser.Math.Clamp(self.x + Math.cos(away) * 150, bounds.left + 40, bounds.right - 40);
      const gy = Phaser.Math.Clamp(self.y + Math.sin(away) * 150, bounds.top + 40, bounds.bottom - 40);
      b.moveToward(gx, gy, 10);
    } else if (b.dist > want + 180) {
      b.moveToward(t.x, t.y, want);
    }
    return shot;
  }
}
